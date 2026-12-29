// VersoPad screenplay vehicle depth —
// a descriptive map of the vehicle language the page declares:
// the cues written into action and centred elements
// ("VEHICLE: red sedan at the curb", "PICTURE CAR: battered
// pickup", "Mara drives a rusty diesel truck", "the train
// pulls into the station", "a ferry by the dock", "she grips
// the steering wheel"), the colour, power, condition, place,
// occupant, and driving-verb wording around each cue, the
// detail named after its colon, dash, parenthesis, or "of",
// and where the cues fall — by element, scene, page estimate,
// and script third — including which scenes carry no written
// vehicle cue at all.
//
// This is the vehicle companion to the neighbouring lenses,
// and reads a different thing from each: locationDepth reads
// where a scene is set (a train station, bus stop, car park,
// airport, or driveway is a place there and is fenced out
// here), propDepth reads carried objects (car keys are a prop
// there and name no vehicle here), soundDepth reads the sound
// words (a honking horn is a sound there; the car is the
// vehicle here), actionDepth reads movement as an action beat,
// and productionDepth the production wording a page declares
// (a transportation department is production wording, fenced
// out below). A slugline such as "INT. CAR - DAY" is a scene
// heading and is never scanned: the vehicle a scene is set
// inside is location wording, while "a car waits at the curb"
// written in action is this module's. Character elements are
// not scanned either. This module reads the vehicle words
// themselves, in action and centred elements only:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (vehicle-cue / road-car /
//      motorcycle / bicycle / truck-bus-work / emergency /
//      rail / watercraft / aircraft / carriage-sled /
//      personal-mobility / vehicle-part / vehicle-action /
//      generic-vehicle), kept exactly as written with its
//      span, casing, and whether it is written as a declaration
//      (uppercase, element- or sentence-opening, or in a
//      centred element) or as prose inside an action sentence.
//   2. Cue wording — the label a declared cue is written
//      under (VEHICLE, PICTURE CAR, HERO CAR …), the colour
//      word standing with it (red, black, crimson …), the
//      power wording it names (electric, diesel, steam …),
//      the place wording in or just after it (at the curb, in
//      the garage, on the runway, by the dock …), the occupant
//      word in its sentence (driver, passenger, pilot …), the
//      driving verb in lemma form ("drives" / "drove" →
//      "drive", "parks" → "park"), condition, size, and state
//      modifiers standing next to it ("rusty", "dented",
//      "vintage"), and the detail named after a colon, dash,
//      parenthesis, or "of" when one is written, kept as
//      written ("red sedan at the curb" in "VEHICLE: red
//      sedan at the curb").
//   3. Placement and frequency — counts and shares by
//      category, label, colour, power, place, occupant, verb,
//      modifier, element type, form, and casing; position by
//      element, scene, page estimate, and script third; gaps
//      between mentions in elements, scenes, and estimated
//      pages; density per scene, page, hundred elements, and
//      hundred action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / colours / powers / places /
//      verbs, declared-vs-prose split, and whether vehicle
//      language opens or closes the scene; the share of scenes
//      carrying any written vehicle cue and the longest run of
//      scenes carrying none.
//
// Descriptive only, throughout: a category is a surface shape
// of the words on the page, never a claim about what a cue
// does or whether it should be there. A script that names a
// vehicle in every paragraph and a script with no vehicle
// language at all are reported in the same neutral terms.
// Nothing here scores, grades, ranks, or advises, and no
// density, gap, or coverage figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model
// and its pagination estimate. No mutation of the input
// script. Dialogue, lyrics, character, parenthetical,
// scene-heading, transition, note, boneyard, section, and
// synopsis elements are never scanned: vehicle words there
// are something a character says, a place a scene is set, or
// text that does not print. Phrase matching strips inline
// [[notes]] and Fountain emphasis markers (they do not
// print); masking replaces them with spaces so match spans
// still index into the original text. The lexicon is a fixed
// surface list, exported so the classification reproduces: it
// reads the words, not the intent, so ambiguous bare words
// are fenced (see the lexicon notes) while an idiom that
// happens to use a lexicon phrase in a scanned element is
// counted as written.

import { paginateScript } from "./fountain";
import type {
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayVehicleDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare vehicle references ("the vehicle", "a vehicle",
   *  "vehicles") that name no specific vehicle, as the
   *  generic-vehicle category (default true). Turning this off
   *  reports only named vehicles, parts, driving wording, and
   *  declared cues. */
  includeGenericVehicleMentions?: boolean;
  /** Count vehicle parts ("the steering wheel", "headlights",
   *  "a flat tire") as the vehicle-part category (default
   *  true). Turning this off reports only whole vehicles,
   *  driving wording, and declared cues. */
  includeVehicleParts?: boolean;
  /** Run length of consecutive scenes with no written vehicle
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
  includeGenericVehicleMentions: boolean;
  includeVehicleParts: boolean;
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
  options: ScreenplayVehicleDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericVehicleMentions:
      options.includeGenericVehicleMentions !== false,
    includeVehicleParts: options.includeVehicleParts !== false,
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
export function screenplayVehicleExcerpt(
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

/** The element types scanned for vehicle language. Dialogue
 *  vehicle words are something a character says and are never
 *  scanned here; a scene heading naming a vehicle interior is
 *  location wording and is never scanned either. */
export const SCREENPLAY_VEHICLE_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "centered"];

export type ScreenplayVehicleScannedType = "action" | "centered";

// ---------------------------------------------------------------------------
// Vehicle taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Declared cue
 *  wording first, then whole vehicles by the ground, water, or
 *  air the page writes them moving through — cars, motorcycles,
 *  bicycles, trucks / buses / work vehicles, emergency
 *  vehicles, rail, watercraft, aircraft, carriages and sleds,
 *  and personal mobility — then the parts of a vehicle, the
 *  written acts of driving and travelling, and the generic
 *  vehicle reference. A mention has exactly one category — the
 *  longest phrase that matches — and carries label / colour /
 *  power / place / occupant / verb / detail as separate
 *  fields, so "a rusty red diesel truck" is one
 *  truck-bus-work mention with a red colour, a diesel power,
 *  and a rusty modifier, not four mentions. Driving written
 *  with its vehicle ("drives the sedan") is two mentions, the
 *  driving wording and the vehicle named, because both are
 *  written and neither contains the other. */
export const SCREENPLAY_VEHICLE_CATEGORIES = [
  "vehicle-cue", "road-car", "motorcycle", "bicycle",
  "truck-bus-work", "emergency", "rail", "watercraft",
  "aircraft", "carriage-sled", "personal-mobility",
  "vehicle-part", "vehicle-action", "generic-vehicle",
] as const;
export type ScreenplayVehicleCategory =
  (typeof SCREENPLAY_VEHICLE_CATEGORIES)[number];

export interface ScreenplayVehicleCategoryDef {
  category: ScreenplayVehicleCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_VEHICLE_CATEGORY_DEFS:
  readonly ScreenplayVehicleCategoryDef[] = [
    { category: "vehicle-cue", label: "Vehicle cue / label",
      description: "\"VEHICLE: red sedan\", \"PICTURE CAR: " +
        "battered pickup\", a bare uppercase \"VEHICLE\".",
      examples: ["VEHICLE: red sedan", "PICTURE CAR: pickup",
        "VEHICLE"] },
    { category: "road-car", label: "Car",
      description: "\"a red sedan\", \"the taxi\", \"a " +
        "convertible\", \"her hatchback\".",
      examples: ["a red sedan", "the taxi", "a convertible"] },
    { category: "motorcycle", label: "Motorcycle / small motor",
      description: "\"a motorcycle\", \"the dirt bike\", \"a " +
        "snowmobile\", \"an ATV\".",
      examples: ["a motorcycle", "the dirt bike", "a snowmobile"] },
    { category: "bicycle", label: "Bicycle",
      description: "\"a bicycle\", \"her mountain bike\", \"a " +
        "tricycle\".",
      examples: ["a bicycle", "her mountain bike", "a tricycle"] },
    { category: "truck-bus-work", label: "Truck / bus / work vehicle",
      description: "\"a pickup truck\", \"the bus\", \"a " +
        "forklift\", \"the tractor\".",
      examples: ["a pickup truck", "the bus", "a forklift"] },
    { category: "emergency", label: "Emergency vehicle",
      description: "\"a police car\", \"the ambulance\", \"a " +
        "fire truck\".",
      examples: ["a police car", "the ambulance", "a fire truck"] },
    { category: "rail", label: "Rail",
      description: "\"the freight train\", \"a tram\", \"the " +
        "locomotive\", \"a cable car\".",
      examples: ["the freight train", "a tram", "the locomotive"] },
    { category: "watercraft", label: "Watercraft",
      description: "\"a fishing boat\", \"the ferry\", \"a " +
        "canoe\", \"the submarine\".",
      examples: ["a fishing boat", "the ferry", "a canoe"] },
    { category: "aircraft", label: "Aircraft / spacecraft",
      description: "\"a private jet\", \"the helicopter\", \"a " +
        "hot-air balloon\", \"the spaceship\".",
      examples: ["a private jet", "the helicopter",
        "a hot-air balloon"] },
    { category: "carriage-sled", label: "Carriage / sled",
      description: "\"a horse-drawn carriage\", \"the covered " +
        "wagon\", \"a dog sled\".",
      examples: ["a horse-drawn carriage", "the covered wagon",
        "a dog sled"] },
    { category: "personal-mobility", label: "Personal mobility",
      description: "\"a wheelchair\", \"the skateboard\", \"a " +
        "golf cart\", \"her scooter\".",
      examples: ["a wheelchair", "the skateboard", "a golf cart"] },
    { category: "vehicle-part", label: "Vehicle part",
      description: "\"the steering wheel\", \"headlights\", " +
        "\"a flat tire\", \"the windshield\".",
      examples: ["the steering wheel", "headlights",
        "a flat tire"] },
    { category: "vehicle-action", label: "Driving / travel action",
      description: "\"drives away\", \"behind the wheel\", " +
        "\"starts the engine\", \"pulls over\", \"a car chase\".",
      examples: ["drives away", "behind the wheel",
        "starts the engine"] },
    { category: "generic-vehicle", label: "Generic vehicle",
      description: "A bare vehicle reference naming no specific " +
        "vehicle: \"the vehicle\", \"a vehicle\", \"vehicles\".",
      examples: ["the vehicle", "a vehicle", "vehicles"] },
  ];

/** Cue labels a mention can be written under, in canonical
 *  form. A label is recorded only when the page writes one —
 *  a declared cue ("VEHICLE:", "PICTURE CAR:") or production
 *  wording for the vehicle itself ("hero car", "stunt car") —
 *  never inferred from the vehicle named. */
export const SCREENPLAY_VEHICLE_LABELS = [
  "vehicle", "vehicles", "vehicle cue", "picture car",
  "picture cars", "picture vehicle", "hero car", "stunt car",
  "transport",
] as const;
export type ScreenplayVehicleLabel =
  (typeof SCREENPLAY_VEHICLE_LABELS)[number];

/** Colour wording read inside a mention or standing next to it
 *  ("a red sedan", "the yellow cab", "painted crimson").
 *  Colour words only; condition and state words ("rusty",
 *  "dented") are modifiers, and metal words that name a finish
 *  (silver, gold, bronze) are colours here, because the page
 *  writes them in the colour slot for vehicles. */
export const SCREENPLAY_VEHICLE_COLOURS: readonly string[] = [
  "black", "white", "red", "blue", "green", "yellow", "orange",
  "pink", "purple", "violet", "brown", "grey", "gray", "beige",
  "cream", "crimson", "scarlet", "burgundy", "maroon", "navy",
  "teal", "turquoise", "emerald", "olive", "khaki", "tan",
  "mustard", "lilac", "lavender", "magenta", "coral", "peach",
  "mint", "charcoal", "silver", "gold", "bronze", "copper",
  "neon",
];

const COLOUR_SET = new Set(SCREENPLAY_VEHICLE_COLOURS);

/** Power / propulsion wording read inside a mention or
 *  standing next to it ("an electric car", "a diesel truck",
 *  "a steam train", "a horse-drawn carriage"). Recorded in
 *  canonical form; "petrol" and "gasoline" stay as written. */
export const SCREENPLAY_VEHICLE_POWERS = [
  "electric", "diesel", "petrol", "gasoline", "hybrid",
  "steam", "solar", "nuclear", "horse-drawn", "wind-powered",
  "battery-powered", "jet-powered", "rocket-powered",
] as const;
export type ScreenplayVehiclePower =
  (typeof SCREENPLAY_VEHICLE_POWERS)[number];

const POWER_SET: ReadonlySet<string> =
  new Set(SCREENPLAY_VEHICLE_POWERS);

/** Place wording read in a mention or in the prepositional
 *  words just after it in the same clause ("a sedan at the
 *  curb", "a truck in the garage", "a ferry by the dock",
 *  "a helicopter over the runway"). The place is recorded in
 *  singular canonical form (tracks to track, kerb to curb,
 *  harbour to harbor). A bare place noun with no preposition
 *  does not attach, and a place that is itself the fenced
 *  compound ("train station", "bus stop") names no vehicle. */
export const SCREENPLAY_VEHICLE_PLACES = [
  "curb", "driveway", "garage", "street", "road", "highway",
  "freeway", "motorway", "parking lot", "bridge",
  "intersection", "traffic", "dock", "pier", "harbor",
  "marina", "runway", "tarmac", "platform", "station",
  "track", "river", "lake", "ocean", "sea", "water", "sky",
  "air", "field", "yard", "alley", "hill", "mountain",
  "desert", "forest", "beach", "shore", "canal", "tunnel",
] as const;
export type ScreenplayVehiclePlace =
  (typeof SCREENPLAY_VEHICLE_PLACES)[number];

const PLACE_CANONICAL: ReadonlyMap<string, ScreenplayVehiclePlace> =
  new Map<string, ScreenplayVehiclePlace>([
    ...SCREENPLAY_VEHICLE_PLACES.map(
      (place) => [place, place] as const),
    ["kerb", "curb"], ["tracks", "track"], ["rails", "track"],
    ["harbour", "harbor"], ["roads", "road"],
    ["streets", "street"], ["docks", "dock"],
    ["platforms", "platform"], ["waves", "water"],
  ]);

/** Occupant wording read in the sentence a mention stands in
 *  ("the driver waits by the sedan", "a passenger boards the
 *  train", "the pilot climbs into the helicopter"). The
 *  nearest occupant word in the same sentence is recorded; an
 *  occupant word inside the mention itself does not count. */
export const SCREENPLAY_VEHICLE_OCCUPANTS = [
  "driver", "passenger", "pilot", "co-pilot", "captain",
  "conductor", "rider", "cyclist", "motorist", "chauffeur",
  "trucker", "sailor", "crew",
] as const;
export type ScreenplayVehicleOccupant =
  (typeof SCREENPLAY_VEHICLE_OCCUPANTS)[number];

const OCCUPANT_SET: ReadonlySet<string> =
  new Set(SCREENPLAY_VEHICLE_OCCUPANTS);

/** Condition, size, and state words read as modifiers when
 *  they stand next to a mention ("a rusty truck", "the
 *  battered sedan", "a vintage convertible", "the truck,
 *  muddy and dented,"). */
export const SCREENPLAY_VEHICLE_MODIFIERS: readonly string[] = [
  "rusty", "rusted", "dented", "battered", "wrecked",
  "abandoned", "gleaming", "shiny", "polished", "muddy", "dusty",
  "dirty", "clean", "vintage", "antique", "old", "new",
  "sleek", "tiny", "small", "large", "massive", "huge",
  "long", "short", "bullet-riddled", "burnt", "burned",
  "charred", "smoking", "steaming", "overheated", "stolen",
  "parked", "waiting", "idling", "speeding", "racing",
  "loaded", "empty", "full", "open", "closed", "locked",
  "unlocked", "flat", "spare", "broken", "cracked",
  "shattered", "tinted", "convertible-top", "armored",
  "armoured", "camouflaged", "unmarked", "marked",
  "souped-up", "souped", "lowered", "lifted",
];

const MODIFIER_SET = new Set(SCREENPLAY_VEHICLE_MODIFIERS);

/** Driving and travel verbs by lemma, with the written forms
 *  read as each. A mention's verb is the lemma of the verb
 *  form inside its evidence ("drives away" to "drive"),
 *  standing just before it across articles, possessives,
 *  colour, power, and modifier words ("drives a rusty diesel
 *  truck" to "drive" for the truck, "boards the ferry" to
 *  "board"), or standing just after it ("the train arrives"
 *  to "arrive", "the helicopter lands" to "land"). Label
 *  declarations ("VEHICLE:") carry none. Base forms that are
 *  also vehicle nouns ("park", "ride", "sail", "fly") are read
 *  as verbs only inside curated action phrases or standing
 *  before a vehicle mention, never from the vehicle's own
 *  evidence. */
export const SCREENPLAY_VEHICLE_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "drive", forms: ["drives", "drove", "driving", "driven"] },
  { lemma: "park", forms: ["parks", "parked", "parking"] },
  { lemma: "start", forms: ["starts", "started", "starting"] },
  { lemma: "stop", forms: ["stops", "stopped", "stopping"] },
  { lemma: "board", forms: ["boards", "boarded", "boarding"] },
  { lemma: "ride", forms: ["rides", "rode", "riding", "ridden"] },
  { lemma: "steal", forms: ["steals", "stole", "stealing"] },
  { lemma: "chase", forms: ["chases", "chased", "chasing"] },
  { lemma: "crash", forms: ["crashes", "crashed", "crashing"] },
  { lemma: "reverse", forms: ["reverses", "reversed", "reversing"] },
  { lemma: "accelerate",
    forms: ["accelerates", "accelerated", "accelerating"] },
  { lemma: "brake", forms: ["brakes", "braked", "braking"] },
  { lemma: "speed", forms: ["speeds", "sped", "speeding"] },
  { lemma: "race", forms: ["races", "raced", "racing"] },
  { lemma: "sail", forms: ["sails", "sailed", "sailing"] },
  { lemma: "fly", forms: ["flies", "flew", "flying", "flown"] },
  { lemma: "land", forms: ["lands", "landed", "landing"] },
  { lemma: "dock", forms: ["docks", "docked", "docking"] },
  { lemma: "anchor", forms: ["anchors", "anchored", "anchoring"] },
  { lemma: "arrive", forms: ["arrives", "arrived", "arriving"] },
  { lemma: "depart", forms: ["departs", "departed", "departing"] },
  { lemma: "pull", forms: ["pulls", "pulled", "pulling"] },
  { lemma: "roll", forms: ["rolls", "rolled", "rolling"] },
  { lemma: "swerve", forms: ["swerves", "swerved", "swerving"] },
  { lemma: "skid", forms: ["skids", "skidded", "skidding"] },
  { lemma: "derail", forms: ["derails", "derailed", "derailing"] },
  { lemma: "sink", forms: ["sinks", "sank", "sinking"] },
  { lemma: "float", forms: ["floats", "floated", "floating"] },
  { lemma: "hover", forms: ["hovers", "hovered", "hovering"] },
  { lemma: "pedal", forms: ["pedals", "pedaled", "pedalling",
    "pedaling"] },
  { lemma: "row", forms: ["rows", "rowed", "rowing"] },
  { lemma: "tow", forms: ["tows", "towed", "towing"] },
  { lemma: "haul", forms: ["hauls", "hauled", "hauling"] },
  { lemma: "load", forms: ["loads", "loaded", "loading"] },
  { lemma: "unload", forms: ["unloads", "unloaded", "unloading"] },
  { lemma: "wait", forms: ["waits", "waited", "waiting"] },
  { lemma: "idle", forms: ["idles", "idled", "idling"] },
  { lemma: "enter", forms: ["enters", "entered", "entering"] },
  { lemma: "exit", forms: ["exits", "exited", "exiting"] },
  { lemma: "climb", forms: ["climbs", "climbed", "climbing"] },
  { lemma: "jump", forms: ["jumps", "jumped", "jumping"] },
  { lemma: "take", forms: ["takes", "took", "taking"] },
  { lemma: "turn", forms: ["turns", "turned", "turning"] },
  { lemma: "grip", forms: ["grips", "gripped", "gripping"] },
  { lemma: "grab", forms: ["grabs", "grabbed", "grabbing"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
for (const verbEntry of SCREENPLAY_VEHICLE_VERBS) {
  for (const form of verbEntry.forms) {
    VERB_LEMMA_BY_FORM.set(form, verbEntry.lemma);
  }
}

/** Lemmas also read in base form inside curated action phrases
 *  ("drive away", "pull over", "take off") and standing before
 *  a vehicle mention ("park the truck", "board the ferry").
 *  They are never read from a vehicle's own evidence, so "a
 *  sailboat" and "a parking lot" carry no verb from their
 *  names. */
const BASE_FORM_VERBS = new Set([
  "drive", "park", "start", "stop", "board", "ride", "steal",
  "chase", "crash", "reverse", "brake", "speed", "race",
  "sail", "fly", "land", "dock", "anchor", "pull", "roll",
  "swerve", "skid", "derail", "sink", "float", "hover",
  "pedal", "row", "tow", "haul", "load", "unload", "enter",
  "exit", "climb", "jump", "take", "turn", "grip", "grab",
]);

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplayVehiclePhraseEntry {
  category: ScreenplayVehicleCategory;
  phrases: readonly string[];
  /** Cue label the phrase is written under ("vehicle",
   *  "picture car", "hero car"), when it is a label. */
  label?: ScreenplayVehicleLabel;
  /** Power wording the phrase itself names, when it names one
   *  ("steam train", "horse-drawn carriage"). */
  power?: ScreenplayVehiclePower;
  /** Place wording built into the phrase. */
  place?: ScreenplayVehiclePlace;
  /** Modifiers built into the phrase ("flat tire"). */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (the bare label "VEHICLE", a declared "PICTURE CAR"). */
  uppercaseOnly?: boolean;
  /** Words that, written immediately after the phrase, fence
   *  the match out ("car" before "park", "key", or "insurance"
   *  names no vehicle; "bus" before "stop" or "driver" is a
   *  place or a person; "train" before "station" is a place). */
  notFollowedBy?: readonly string[];
  /** Words that, written immediately before the phrase, fence
   *  the match out ("she trains" is the verb, "a toy car" and
   *  "a paper plane" are not vehicles on the road or in the
   *  air, "a shopping cart" is a prop). */
  notPrecededBy?: readonly string[];
}

function entry(
  category: ScreenplayVehicleCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplayVehiclePhraseEntry> = {},
): ScreenplayVehiclePhraseEntry {
  return { category, phrases, ...extra };
}

/** Pronouns a travel verb takes as its object; a bare vehicle
 *  noun before one of these is the verb ("ship it", "ferry
 *  them across"), and "drives her crazy" is no driving. */
const VERB_OBJECTS = [
  "him", "her", "them", "me", "us", "you", "it",
] as const;

/** Words before a bare noun that make it the verb ("to ship",
 *  "she trains", "will ferry"). */
const VERB_PRECEDERS = [
  "to", "will", "would", "can", "could", "shall", "should",
  "must", "please", "he", "she", "they", "we", "you", "i",
] as const;

/** Words before a vehicle noun that make it a toy, model, or
 *  picture of a vehicle rather than a vehicle ("a toy car",
 *  "a model train", "a paper plane", "a miniature truck").
 *  Applied to every whole-vehicle and part phrase. */
const TOY_PRECEDERS = [
  "toy", "model", "paper", "miniature", "cardboard",
  "wooden-toy",
] as const;

/** Person and place words a vehicle noun stands before as a
 *  compound naming a person or a place, not the vehicle
 *  ("bus driver", "train station", "car park", "boat
 *  captain", "helicopter parent"). */
const PERSON_PLACE_FOLLOWERS = [
  "driver", "drivers", "station", "stop", "park", "parking",
  "captain", "pilot", "parent", "conductor", "lane", "route",
  "schedule", "pass", "ticket", "tickets", "helmet",
  "insurance", "payment", "loan", "rental", "dealer",
  "dealership", "wash", "key", "keys", "alarm", "shoes",
  "gang", "club", "shop", "rack", "path",
] as const;

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter
 *  ones, so "police car" counts once as emergency, "pickup
 *  truck" once as truck-bus-work, "horse-drawn carriage" once
 *  as carriage-sled carrying its power, "steering wheel" once
 *  as a part, and "starts the engine" once as vehicle-action
 *  rather than a part. Ambiguous bare words are fenced:
 *  "vehicle" counts as a cue only with its colon or in
 *  uppercase and otherwise as the generic reference, a "car"
 *  before "park", "key", "alarm", "insurance", "rental", or
 *  "wash" names no vehicle, "bus" and "train" before "stop",
 *  "station", or "driver" are a place or a person, "she
 *  trains" and "to ship it" are verbs, a bare "plane", "jet",
 *  "coach", "cart", and "subway" name nothing here (only
 *  "jet plane", "private jet", "tour coach", "golf cart",
 *  "subway train" and their kin count), a "toy car", "model
 *  train", and "paper plane" are not vehicles, a "shopping
 *  cart" and "baby carriage" are props, "car keys" are
 *  propDepth's, a "helicopter parent" is an idiom, and bare
 *  "drive", "park", "ride", "sail", and "fly" count only in
 *  curated action phrases or verb forms, never as the noun
 *  place or the abstract drive. Places a vehicle stands
 *  ("driveway", "garage", "runway", "dock", "platform") are
 *  place wording for the vehicle standing there, not a second
 *  mention. The lexicon reads the words on the page, not the
 *  intent behind them, so an idiom that uses a lexicon phrase
 *  ("a train wreck" of a meeting, written in action) is
 *  counted as written. */
export const SCREENPLAY_VEHICLE_PHRASES:
  readonly ScreenplayVehiclePhraseEntry[] = [
    // -- Declared cue wording ------------------------------------------------
    entry("vehicle-cue", ["vehicle cue:", "vehicle cue"],
      { label: "vehicle cue" }),
    entry("vehicle-cue", ["vehicles:"], { label: "vehicles" }),
    entry("vehicle-cue", ["vehicle:"], { label: "vehicle" }),
    entry("vehicle-cue", ["picture cars:"],
      { label: "picture cars" }),
    entry("vehicle-cue", ["picture car:"],
      { label: "picture car" }),
    entry("vehicle-cue", ["picture vehicle:"],
      { label: "picture vehicle" }),
    entry("vehicle-cue", ["hero car:"], { label: "hero car" }),
    entry("vehicle-cue", ["stunt car:"], { label: "stunt car" }),
    entry("vehicle-cue", ["transport:"], { label: "transport" }),
    entry("vehicle-cue", ["picture car", "picture cars"],
      { label: "picture car", uppercaseOnly: true }),
    entry("vehicle-cue", ["vehicle", "vehicles"],
      { label: "vehicle", uppercaseOnly: true,
        notFollowedBy: ["department", "coordinator"] }),
    entry("road-car", ["hero car"], { label: "hero car" }),
    entry("road-car", ["stunt car"], { label: "stunt car" }),
    entry("road-car", ["picture car", "picture cars"],
      { label: "picture car" }),

    // -- Cars ------------------------------------------------------------------
    entry("road-car", [
      "sedan", "sedans", "coupe", "coupes", "convertible",
      "convertibles", "hatchback", "hatchbacks", "station wagon",
      "station wagons", "sports car", "sports cars", "race car",
      "race cars", "taxi", "taxis", "taxicab", "taxicabs",
      "taxi cab", "yellow cab", "limousine", "limousines",
      "limo", "limos", "suv", "suvs", "minivan", "minivans",
      "rental car", "getaway car", "muscle car", "compact car",
      "electric car", "hybrid car", "self-driving car",
      "driverless car", "vintage car", "classic car",
    ], { notPrecededBy: TOY_PRECEDERS }),
    entry("road-car", ["car", "cars"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: [...PERSON_PLACE_FOLLOWERS,
          "seat", "door", "chase", "crash", "accident", "wreck",
          "pool", "salesman", "saleswoman", "sick", "sickness"] }),
    entry("road-car", ["cab", "cabs"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["driver", "drivers"] }),
    entry("road-car", ["automobile", "automobiles", "auto"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["shop", "repair", "parts", "industry"] }),

    // -- Motorcycles, bicycles, personal mobility ------------------------------
    entry("motorcycle", [
      "motorcycle", "motorcycles", "motorbike", "motorbikes",
      "dirt bike", "dirt bikes", "moped", "mopeds",
      "motor scooter", "snowmobile", "snowmobiles", "atv",
      "atvs", "quad bike", "go-kart", "go-karts", "go kart",
      "three-wheeler", "chopper motorcycle",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["helmet", "gang", "club"] }),
    entry("bicycle", [
      "bicycle", "bicycles", "mountain bike", "mountain bikes",
      "road bike", "racing bike", "tandem bicycle", "tricycle",
      "tricycles", "unicycle", "e-bike", "e-bikes",
      "electric bicycle",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["lane", "rack", "path", "shop", "helmet",
        "lock", "pump"] }),
    entry("bicycle", ["bike", "bikes"],
      { notPrecededBy: [...TOY_PRECEDERS, "exercise"],
        notFollowedBy: ["lane", "rack", "path", "shop", "helmet",
          "lock", "pump"] }),
    entry("personal-mobility", [
      "wheelchair", "wheelchairs", "motorized wheelchair",
      "skateboard", "skateboards", "roller skates",
      "roller skate", "golf cart", "golf carts", "kick scooter",
      "e-scooter", "hoverboard", "hoverboards", "segway",
    ], { notPrecededBy: TOY_PRECEDERS }),
    entry("personal-mobility", ["scooter", "scooters"],
      { notPrecededBy: TOY_PRECEDERS }),

    // -- Trucks, buses, work and emergency vehicles -----------------------------
    entry("truck-bus-work", [
      "pickup truck", "pickup trucks", "pick-up truck",
      "delivery truck", "garbage truck", "dump truck",
      "tow truck", "cement mixer", "semi truck", "semi-truck",
      "box truck", "flatbed truck", "moving truck",
      "school bus", "school buses", "tour bus", "tour coach",
      "coach bus", "motorcoach", "double-decker bus",
      "city bus", "shuttle bus", "minibus", "camper van",
      "campervan", "rv", "rvs", "motorhome", "motorhomes",
      "forklift", "forklifts", "bulldozer", "bulldozers",
      "excavator", "excavators", "tractor", "tractors",
      "combine harvester", "snowplow", "snowplough",
      "street sweeper", "crane truck", "food truck",
      "ice cream truck", "prison bus", "armored truck",
      "armoured truck", "tanker truck",
    ], { notPrecededBy: TOY_PRECEDERS }),
    entry("truck-bus-work", ["truck", "trucks", "lorry", "lorries"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["driver", "drivers", "stop", "bed",
          "route"] }),
    entry("truck-bus-work", ["pickup", "pickups"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["line", "game", "artist"] }),
    entry("truck-bus-work", ["bus", "buses", "busses"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: [...PERSON_PLACE_FOLLOWERS] }),
    entry("truck-bus-work", ["van", "vans"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["driver", "drivers"] }),
    entry("emergency", [
      "police car", "police cars", "patrol car", "patrol cars",
      "squad car", "squad cars", "police cruiser",
      "police van", "swat van", "ambulance", "ambulances",
      "fire engine", "fire engines", "ladder truck",
      "firetruck", "firetrucks", "rescue vehicle",
      "emergency vehicle", "coast guard boat",
    ], { notPrecededBy: TOY_PRECEDERS }),
    entry("emergency", ["fire truck", "fire trucks",
      "police motorcycle",
      "police helicopter", "police boat"],
      { notPrecededBy: TOY_PRECEDERS }),

    // -- Rail --------------------------------------------------------------------
    entry("rail", [
      "freight train", "passenger train", "subway train",
      "elevated train", "bullet train", "express train",
      "night train", "cargo train", "commuter train",
      "light rail train", "steam locomotive", "locomotive",
      "locomotives", "tram", "trams", "streetcar",
      "streetcars", "trolley car", "trolley cars", "monorail",
      "monorails", "cable car", "cable cars", "funicular",
      "gondola lift", "railcar", "railcars", "boxcar",
      "boxcars", "caboose", "dining car", "sleeping car",
      "baggage car",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["station", "driver", "conductor",
        "tracks", "track", "yard", "wreck"] }),
    entry("rail", ["steam train", "steam trains"],
      { power: "steam", notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["station", "driver", "conductor"] }),
    entry("rail", ["train", "trains"],
      { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
        notFollowedBy: ["station", "driver", "conductor",
          "tracks", "track", "yard", "wreck", "ticket",
          "tickets", "hard", "daily", "together"] }),

    // -- Watercraft ----------------------------------------------------------------
    entry("watercraft", [
      "fishing boat", "sailboat", "sailboats", "motorboat",
      "motorboats", "speedboat", "speedboats", "rowboat",
      "rowboats", "tugboat", "tugboats", "lifeboat",
      "lifeboats", "houseboat", "houseboats", "cargo ship",
      "cruise ship", "container ship", "pirate ship",
      "sailing ship", "steamship", "steamboat", "paddle steamer",
      "battleship", "aircraft carrier", "yacht", "yachts",
      "canoe", "canoes", "kayak", "kayaks", "catamaran",
      "dinghy", "dinghies", "barge", "barges", "tanker",
      "tankers", "submarine", "submarines", "narrowboat",
      "gondola", "gondolas", "raft", "rafts", "life raft",
      "inflatable boat", "patrol boat", "rescue boat",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["captain", "shoes", "race", "dock"] }),
    entry("watercraft", ["boat", "boats", "ship", "ships"],
      { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
        notFollowedBy: ["captain", "shoes", "race", "dock",
          ...VERB_OBJECTS, "the", "a", "an", "packages",
          "package", "boxes", "orders", "out"] }),
    entry("watercraft", ["ferry", "ferries"],
      { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
        notFollowedBy: [...VERB_OBJECTS, "passengers", "cars",
          "terminal", "dock", "crossing"] }),
    entry("watercraft", ["vessel", "vessels"],
      { notPrecededBy: ["blood", "pressure"],
        notFollowedBy: ["of"] }),

    // -- Aircraft and spacecraft -----------------------------------------------------
    entry("aircraft", [
      "airplane", "airplanes", "aeroplane", "aeroplanes",
      "jet plane", "private jet", "fighter jet", "jumbo jet",
      "passenger jet", "cargo plane", "propeller plane",
      "seaplane", "seaplanes", "biplane", "biplanes",
      "fighter plane", "bomber plane", "helicopter",
      "helicopters", "glider", "gliders", "hang glider",
      "hot-air balloon", "hot air balloon", "blimp", "blimps",
      "airship", "airships", "zeppelin", "drone", "drones",
      "rocket ship", "spaceship", "spaceships", "spacecraft",
      "flying saucer", "rocket", "rockets", "space shuttle",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["pilot", "parent", "crash", "ticket",
        "tickets", "science", "fuel"] }),

    // -- Carriages and sleds ------------------------------------------------------------
    entry("carriage-sled", [
      "horse-drawn carriage", "horse drawn carriage",
      "covered wagon", "covered wagons", "horse cart",
      "ox cart", "dog sled", "dogsled", "sleigh", "sleighs",
      "sled", "sleds", "toboggan", "toboggans", "rickshaw",
      "rickshaws", "stagecoach", "stagecoaches", "chariot",
      "chariots", "carriage", "carriages",
    ], { notPrecededBy: [...TOY_PRECEDERS, "baby"],
      notFollowedBy: ["house", "driver"] }),
    entry("carriage-sled", ["wagon", "wagons"],
      { notPrecededBy: [...TOY_PRECEDERS, "red", "station"],
        notFollowedBy: ["wheel", "wheels"] }),

    // -- Vehicle parts ---------------------------------------------------------------------
    entry("vehicle-part", [
      "steering wheel", "steering wheels", "windshield",
      "windshields", "windscreen", "rearview mirror",
      "rear-view mirror", "side mirror", "side mirrors",
      "headlight", "headlights", "taillight", "taillights",
      "tail light", "tail lights", "brake light", "brake lights",
      "brake pedal", "gas pedal", "accelerator pedal",
      "seat belt", "seat belts", "seatbelt", "seatbelts",
      "dashboard", "dashboards", "glove compartment",
      "glove box", "car door", "car doors", "car seat",
      "car seats", "driver's seat", "passenger seat",
      "back seat", "front seat", "car trunk", "trunk of the car",
      "hood of the car", "car engine", "truck engine",
      "boat engine", "engine block", "spare tire", "spare tyre",
      "front wheel", "rear wheel", "bicycle wheel",
      "the brakes", "brake pads", "exhaust pipe", "muffler",
      "license plate", "licence plate", "number plate",
      "windshield wiper", "windshield wipers", "gear shift",
      "gearshift", "ignition", "fuel tank", "gas tank",
    ], { notPrecededBy: TOY_PRECEDERS }),
    entry("vehicle-part", ["flat tire", "flat tyre"],
      { modifiers: ["flat"], notPrecededBy: TOY_PRECEDERS }),
    entry("vehicle-part", ["tire", "tires", "tyre", "tyres"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["iron", "swing", "pressure", "shop"] }),
    entry("vehicle-part", ["the engine"],
      { notFollowedBy: ["room", "driver"] }),

    // -- Driving and travel action -------------------------------------------------------------
    entry("vehicle-action", [
      "behind the wheel", "takes the wheel", "take the wheel",
      "took the wheel", "grabs the wheel", "grab the wheel",
      "turns the ignition", "turn the ignition",
      "starts the engine", "start the engine",
      "started the engine", "hits the brakes",
      "hit the brakes", "slams on the brakes",
      "slam on the brakes", "floors it", "floor it",
      "floored it", "pulls over", "pull over", "pulled over",
      "pulls up", "pull up", "pulled up", "drives away",
      "drive away", "drove away", "drives off", "drive off",
      "drove off", "speeds away", "speed away", "sped away",
      "races away", "race away", "raced away", "car chase",
      "car chases", "car crash", "car crashes", "car accident",
      "car wreck", "head-on collision", "rear-ends",
      "rear-ended", "sideswipes", "sideswiped", "takes off",
      "take off", "took off", "taking off",
    ]),
    entry("vehicle-action", [
      "drives", "drove", "driving", "parks", "parked",
      "parking", "boards", "boarded", "boarding", "rides",
      "rode", "riding", "sails", "sailed", "sailing", "flies",
      "flew", "flying", "lands", "landed", "landing", "docks",
      "docked", "docking", "anchors", "anchored", "derails",
      "derailed", "crashes", "crashed", "reverses", "reversed",
      "accelerates", "accelerated", "brakes", "braked",
      "speeds", "sped", "races", "raced", "swerves", "swerved",
      "skids", "skidded", "pedals", "pedaled", "rows", "rowed",
    ], { notFollowedBy: ["crazy", "mad", "insane", "lot",
      "space", "garage", "of"] }),

    // -- Generic vehicle reference ------------------------------------------------------------------
    entry("generic-vehicle", [
      "the vehicle", "a vehicle", "vehicles",
      "vehicle",
    ], { notFollowedBy: ["department", "coordinator", "cue",
      ":"] }),
  ];

// ---------------------------------------------------------------------------
// Text classification
// ---------------------------------------------------------------------------

export type ScreenplayVehicleCasing =
  "uppercase" | "lowercase" | "capitalised" | "mixed";
export type ScreenplayVehicleForm = "declared" | "prose";

export interface ScreenplayVehicleMatch {
  category: ScreenplayVehicleCategory;
  /** Canonical lexicon phrase that matched. */
  phrase: string;
  /** Evidence exactly as written. */
  evidence: string;
  /** Span in the element text (start inclusive, end exclusive). */
  start: number;
  end: number;
  label: ScreenplayVehicleLabel | null;
  colour: string | null;
  power: ScreenplayVehiclePower | null;
  place: ScreenplayVehiclePlace | null;
  occupant: ScreenplayVehicleOccupant | null;
  /** Driving / travel verb in lemma form, or null. */
  verb: string | null;
  /** Condition, size, and state modifiers standing next to
   *  the mention, in written order. */
  modifiers: string[];
  /** Detail named after the mention ("red sedan at the curb"
   *  in "VEHICLE: red sedan at the curb", "1972" in "a sedan
   *  (1972)"), as written, or null when none is named in the
   *  same clause. */
  detail: string | null;
  casing: ScreenplayVehicleCasing;
  form: ScreenplayVehicleForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

export interface ClassifyScreenplayVehicleTextOptions {
  /** Element the text sits in. A type outside action / centred
   *  is never scanned and returns no matches; centred text is
   *  written as a declaration. */
  elementType?: ScreenplayElementType;
  includeGenericVehicleMentions?: boolean;
  includeVehicleParts?: boolean;
}

interface CompiledPhrase {
  entry: ScreenplayVehiclePhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: CompiledPhrase[] = (() => {
  const compiled: CompiledPhrase[] = [];
  let order = 0;
  for (const phraseEntry of SCREENPLAY_VEHICLE_PHRASES) {
    for (const phrase of phraseEntry.phrases) {
      const body = phrase.split(" ")
        .map((part) => escapeRegExp(part))
        .join("[\\s-]+");
      compiled.push({
        entry: phraseEntry,
        phrase,
        pattern: new RegExp(
          `(?<![a-z0-9])${body}(?![a-z0-9])`, "g"),
        order: order++,
      });
    }
  }
  return compiled;
})();

/** Idiom spans that fence out any match overlapping them:
 *  "drives her crazy" is no driving, a transportation or
 *  vehicle department is production wording, and a "car pool"
 *  lane or "train of thought" names no vehicle. */
const FENCED_CONTEXTS: readonly RegExp[] = [
  /\bdriv(?:e|es|ing)\s+(?:him|her|them|me|us|you)\s+(?:crazy|mad|insane)\b/g,
  /\b(?:transportation|vehicle|picture car)\s+(?:department|coordinator|captain)\b/g,
  /\btrain of thought\b/g,
  /\bcar pool lane\b/g,
];

function casingOf(text: string): ScreenplayVehicleCasing {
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

/** Words that may stand between a modifier and its vehicle
 *  without breaking the attachment ("a very rusty truck",
 *  "her battered old sedan", "a red and dented car"). Any
 *  other word breaks it, so "Mara in red drives a car" gives
 *  the car no colour. */
const ATTACHMENT_SKIP = new Set([
  "a", "an", "the", "her", "his", "their", "its", "this",
  "that", "these", "those", "one", "two", "three", "very",
  "quite", "badly", "and", "own", "same", "other",
]);

interface Wording {
  colour: string | null;
  power: ScreenplayVehiclePower | null;
  modifiers: string[];
}

function wordingAround(
  entryWording: ScreenplayVehiclePhraseEntry,
  evidence: string,
  tokens: readonly Token[],
  start: number,
  end: number,
  masked: string,
): Wording {
  const modifiers: string[] = [...(entryWording.modifiers ?? [])];
  let colour: string | null = null;
  let power: ScreenplayVehiclePower | null =
    entryWording.power ?? null;
  const note = (word: string) => {
    if (colour === null && COLOUR_SET.has(word)) colour = word;
    if (power === null && POWER_SET.has(word)) {
      power = word as ScreenplayVehiclePower;
    }
    if (MODIFIER_SET.has(word) && !modifiers.includes(word)) {
      modifiers.push(word);
    }
  };
  // Wording inside the evidence itself ("electric car",
  // "yellow cab", "flat tire", "horse-drawn carriage").
  for (const word of wordTokens(evidence)) {
    note(word);
    if (word === "horse" && /horse[\s-]+drawn/i.test(evidence)) {
      power = "horse-drawn";
    }
  }
  const bounds = sentenceBounds(masked, start, end);
  // Backwards window: colour / power / modifier words standing
  // next to the mention, in written order once reversed.
  const before = tokens.filter(
    (token) => token.end <= start && token.start >= bounds.from);
  const collected: string[] = [];
  for (let i = before.length - 1; i >= 0 && before.length - i <= 7; i--) {
    const word = before[i].word;
    if (COLOUR_SET.has(word) || POWER_SET.has(word) ||
        MODIFIER_SET.has(word)) {
      collected.unshift(word);
    } else if (ATTACHMENT_SKIP.has(word)) {
      continue;
    } else {
      break;
    }
  }
  for (const word of collected) note(word);
  // "horse-drawn" written before the mention tokenises apart.
  const beforeText = masked.slice(bounds.from, start).toLowerCase();
  if (power === null && /horse[\s-]+drawn\s*$/.test(
      beforeText.trimEnd().slice(-24))) {
    power = "horse-drawn";
  }
  // Forwards wording: "the sedan is red", "painted crimson",
  // "the truck, muddy and dented, waits".
  const after = tokens.filter(
    (token) => token.start >= end && token.end <= bounds.to);
  if (after.length > 0) {
    const gap = masked.slice(end, after[0].start);
    if ((after[0].word === "is" || after[0].word === "was" ||
         after[0].word === "painted") && after[1] !== undefined) {
      note(after[1].word);
    } else if (gap.includes(",")) {
      for (const token of after.slice(0, 5)) {
        if (COLOUR_SET.has(token.word) ||
            MODIFIER_SET.has(token.word) ||
            POWER_SET.has(token.word)) {
          note(token.word);
        } else if (token.word !== "and") {
          break;
        }
      }
    }
  }
  return { colour, power, modifiers };
}

const PLACE_PATTERN = (() => {
  const names = [...PLACE_CANONICAL.keys()]
    .sort((a, b) => b.length - a.length)
    .map((name) => escapeRegExp(name).replace(/ /g, "[\\s-]+"))
    .join("|");
  return new RegExp(
    "\\b(?:in|on|at|by|beside|near|along|across|over|under|" +
    "into|onto|from|through)\\s+(?:the\\s+|a\\s+|an\\s+|her\\s+|" +
    `his\\s+|their\\s+)?(${names})(?![a-z0-9])`, "g");
})();

function placeOf(
  phraseEntry: ScreenplayVehiclePhraseEntry,
  lower: string,
  masked: string,
  start: number,
  end: number,
): ScreenplayVehiclePlace | null {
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

function occupantOf(
  tokens: readonly Token[],
  masked: string,
  start: number,
  end: number,
): ScreenplayVehicleOccupant | null {
  const bounds = sentenceBounds(masked, start, end);
  let best: ScreenplayVehicleOccupant | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const token of tokens) {
    if (token.start < bounds.from || token.end > bounds.to) continue;
    if (token.start >= start && token.end <= end) continue;
    if (!OCCUPANT_SET.has(token.word)) continue;
    const distance = token.end <= start
      ? start - token.end
      : token.start - end;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = token.word as ScreenplayVehicleOccupant;
    }
  }
  return best;
}

function verbOf(
  phraseEntry: ScreenplayVehiclePhraseEntry,
  evidence: string,
  tokens: readonly Token[],
  masked: string,
  start: number,
  end: number,
): string | null {
  if (phraseEntry.category === "vehicle-cue") return null;
  for (const word of wordTokens(evidence)) {
    const lemma = VERB_LEMMA_BY_FORM.get(word);
    if (lemma !== undefined) return lemma;
    if (phraseEntry.category === "vehicle-action" &&
        BASE_FORM_VERBS.has(word)) {
      return word;
    }
  }
  const bounds = sentenceBounds(masked, start, end);
  const before = tokens.filter(
    (token) => token.end <= start && token.start >= bounds.from);
  for (let i = before.length - 1; i >= 0 && before.length - i <= 6; i--) {
    const word = before[i].word;
    const lemma = VERB_LEMMA_BY_FORM.get(word) ??
      (BASE_FORM_VERBS.has(word) ? word : undefined);
    if (lemma !== undefined) return lemma;
    if (ATTACHMENT_SKIP.has(word) || COLOUR_SET.has(word) ||
        POWER_SET.has(word) || MODIFIER_SET.has(word)) {
      continue;
    }
    break;
  }
  const after = tokens.filter(
    (token) => token.start >= end && token.end <= bounds.to);
  for (const token of after.slice(0, 3)) {
    const lemma = VERB_LEMMA_BY_FORM.get(token.word);
    if (lemma !== undefined) return lemma;
    if (!["slowly", "quickly", "then", "now", "away", "off",
      "past", "by"].includes(token.word)) {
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
    const detail = screenplayVehicleExcerpt(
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
             BASE_FORM_VERBS.has(lowerWord)))) {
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

/** Classify the vehicle language in one element's text.
 *  Pure: the same text and options always give the same
 *  matches, in written order, with spans indexing into the
 *  original text. */
export function classifyScreenplayVehicleText(
  text: string,
  options: ClassifyScreenplayVehicleTextOptions = {},
): ScreenplayVehicleMatch[] {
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
    if (compiled.entry.category === "generic-vehicle" &&
        options.includeGenericVehicleMentions === false) {
      continue;
    }
    if (compiled.entry.category === "vehicle-part" &&
        options.includeVehicleParts === false) {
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
      // a sentence boundary ("A car. Park the truck.") never
      // fences the match before it.
      const preceding = /([a-z']+)[ \t-]+$/
        .exec(lower.slice(0, start))?.[1];
      const following = /^(?:[ \t]+|-)([a-z']+)/
        .exec(lower.slice(end))?.[1];
      const fencedOut =
        (compiled.entry.uppercaseOnly && casing !== "uppercase") ||
        (preceding !== undefined &&
          (compiled.entry.notPrecededBy?.includes(preceding) ??
            false)) ||
        (following !== undefined &&
          (compiled.entry.notFollowedBy?.includes(following) ??
            false)) ||
        fencedSpans.some(
          (span) => start < span.end && span.start < end);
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
    // Action wording carries the verb only: the vehicle's
    // colour, power, place, occupant, and modifiers belong to
    // the vehicle mention that follows it ("drives the rusty
    // red truck at the curb" — rusty, red, and curb are the
    // truck's, not the driving's).
    const isAction = compiled.entry.category === "vehicle-action";
    const wording = isAction
      ? { colour: null, power: null, modifiers: [] as string[] }
      : wordingAround(compiled.entry, evidence, tokens, start,
          end, masked);
    return {
      category: compiled.entry.category,
      phrase: compiled.phrase,
      evidence,
      start,
      end,
      label: compiled.entry.label ?? null,
      colour: wording.colour,
      power: wording.power,
      place: isAction
        ? null
        : placeOf(compiled.entry, lower, masked, start, end),
      occupant: isAction
        ? null
        : occupantOf(tokens, masked, start, end),
      verb: verbOf(compiled.entry, evidence, tokens, masked,
        start, end),
      modifiers: wording.modifiers,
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

export type ScreenplayVehiclePlacement =
  | "prelude"
  | "no-scene"
  | "scene-opening"
  | "within-scene"
  | "scene-closing";

export const SCREENPLAY_VEHICLE_PLACEMENTS: readonly
  ScreenplayVehiclePlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scene",
  ];

export interface ScreenplayVehicleMention
  extends ScreenplayVehicleMatch {
  elementIndex: number;
  elementType: ScreenplayVehicleScannedType;
  /** 1-based scene the element sits in, or null before the
   *  first scene heading / when the script has no scenes. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplayVehiclePlacement;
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

export interface ScreenplayVehicleSceneCoverage {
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
  categories: ScreenplayVehicleCategory[];
  distinctColours: number;
  distinctPowers: number;
  distinctPlaces: number;
  distinctVerbs: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  hasVehicle: boolean;
  opensWithVehicle: boolean;
  closesWithVehicle: boolean;
  firstEvidence: string | null;
  lastEvidence: string | null;
  shareOfMentions: number;
  mentionsPer100ActionWords: number;
}

export interface ScreenplayVehicleCategoryRow {
  category: ScreenplayVehicleCategory;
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

export interface ScreenplayVehicleCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayVehicleDetailRow {
  detail: string;
  count: number;
  share: number;
}

export interface ScreenplayVehicleGap {
  fromElement: number;
  toElement: number;
  elements: number;
  scenes: number | null;
  estimatedPages: number | null;
}

export interface ScreenplayVehicleThird {
  third: "first" | "middle" | "final";
  mentions: number;
  share: number;
  distinctCategories: number;
  categories: ScreenplayVehicleCategory[];
}

export type ScreenplayVehicleObservationCode =
  | "no-vehicle-language"
  | "no-scenes"
  | "scenes-without-vehicle"
  | "uncovered-run"
  | "centered-only"
  | "generic-only"
  | "parts-only"
  | "single-category"
  | "all-declared"
  | "all-prose";

export interface ScreenplayVehicleObservation {
  code: ScreenplayVehicleObservationCode;
  message: string;
}

export interface ScreenplayVehicleDepthSummary {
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
  distinctColours: number;
  distinctPowers: number;
  distinctPlaces: number;
  distinctOccupants: number;
  distinctVerbs: number;
  distinctModifiers: number;
  distinctDetails: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  genericMentions: number;
  partMentions: number;
  actionMentions: number;
  cueMentions: number;
  labelNamed: number;
  colourNamed: number;
  powerNamed: number;
  placeNamed: number;
  occupantNamed: number;
  verbNamed: number;
  modifierCarrying: number;
  detailNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithVehicle: number;
  scenesWithoutVehicle: number;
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
  firstMentionCategory: ScreenplayVehicleCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplayVehicleCategory | null;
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

export interface ScreenplayVehicleDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayVehicleDepthSummary;
  mentions: ScreenplayVehicleMention[];
  byCategory: ScreenplayVehicleCategoryRow[];
  byLabel: Array<ScreenplayVehicleCountRow<ScreenplayVehicleLabel>>;
  byColour: Array<ScreenplayVehicleCountRow<string>>;
  byPower: Array<ScreenplayVehicleCountRow<ScreenplayVehiclePower>>;
  byPlace: Array<ScreenplayVehicleCountRow<ScreenplayVehiclePlace>>;
  byOccupant:
    Array<ScreenplayVehicleCountRow<ScreenplayVehicleOccupant>>;
  byVerb: Array<ScreenplayVehicleCountRow<string>>;
  byModifier: Array<ScreenplayVehicleCountRow<string>>;
  byElementType:
    Array<ScreenplayVehicleCountRow<ScreenplayVehicleScannedType>>;
  byForm: Array<ScreenplayVehicleCountRow<ScreenplayVehicleForm>>;
  byCasing:
    Array<ScreenplayVehicleCountRow<ScreenplayVehicleCasing>>;
  byPlacement:
    Array<ScreenplayVehicleCountRow<ScreenplayVehiclePlacement>>;
  byDetail: ScreenplayVehicleDetailRow[];
  thirds: ScreenplayVehicleThird[];
  gaps: ScreenplayVehicleGap[];
  scenes: ScreenplayVehicleSceneCoverage[];
  observations: ScreenplayVehicleObservation[];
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
): Array<ScreenplayVehicleCountRow<T>> {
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

/** Build the full descriptive vehicle report for a script.
 *  Pure: the input script is read, never mutated. */
export function buildScreenplayVehicleDepthReport(
  script: ScreenplayScript,
  options: ScreenplayVehicleDepthOptions = {},
): ScreenplayVehicleDepthReport {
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
    elementType: ScreenplayVehicleScannedType;
    match: ScreenplayVehicleMatch;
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
    const matches = classifyScreenplayVehicleText(element.text, {
      elementType: element.type,
      includeGenericVehicleMentions:
        resolved.includeGenericVehicleMentions,
      includeVehicleParts: resolved.includeVehicleParts,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplayVehicleScannedType,
        match,
        indexInElement,
        mentionsInElement: matches.length,
      });
    });
  });

  const mentions: ScreenplayVehicleMention[] = rawMentions.map(
    (raw, index) => {
      const scene = sceneOfElement.get(raw.elementIndex) ?? null;
      const isFirst = scene !== null &&
        scene.printing[0] === raw.elementIndex;
      const isLast = scene !== null &&
        scene.printing[scene.printing.length - 1] ===
          raw.elementIndex;
      // A centred mention with only transitions or centred
      // lines printing after it in the scene sits in the
      // scene's closing tail (a centred "PICTURE CAR" before
      // "THE END").
      const isClosingTail = scene !== null &&
        raw.elementType === "centered" &&
        scene.printing
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      const placement: ScreenplayVehiclePlacement =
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
        excerpt: screenplayVehicleExcerpt(
          elements[raw.elementIndex].text, resolved.excerptChars),
      };
    });

  // -- Scene coverage -----------------------------------------------------------
  const sceneRows: ScreenplayVehicleSceneCoverage[] = scenes.map(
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
      const categories = SCREENPLAY_VEHICLE_CATEGORIES.filter(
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
        distinctColours: distinctCount(own.map((m) => m.colour)),
        distinctPowers: distinctCount(own.map((m) => m.power)),
        distinctPlaces: distinctCount(own.map((m) => m.place)),
        distinctVerbs: distinctCount(own.map((m) => m.verb)),
        declared: own.filter((m) => m.form === "declared").length,
        prose: own.filter((m) => m.form === "prose").length,
        inAction: own.filter((m) => m.elementType === "action").length,
        inCentered:
          own.filter((m) => m.elementType === "centered").length,
        hasVehicle: own.length > 0,
        opensWithVehicle:
          own.some((m) => m.placement === "scene-opening"),
        closesWithVehicle:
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
    currentRun = row.hasVehicle ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Frequency rows --------------------------------------------------------------
  const total = mentions.length;
  const byCategory: ScreenplayVehicleCategoryRow[] =
    SCREENPLAY_VEHICLE_CATEGORIES.map((category) => {
      const own = mentions.filter((m) => m.category === category);
      const def = SCREENPLAY_VEHICLE_CATEGORY_DEFS.find(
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
  const byDetail: ScreenplayVehicleDetailRow[] =
    [...detailCounts.entries()]
      .map(([detail, count]) => ({
        detail, count, share: share(count, total),
      }))
      .sort((a, b) => b.count - a.count ||
        a.detail.localeCompare(b.detail));

  const thirds: ScreenplayVehicleThird[] =
    (["first", "middle", "final"] as const).map((third, index) => {
      const own = mentions.filter((mention) => {
        if (elements.length === 0) return false;
        const bucket = Math.min(
          2, Math.floor((mention.elementIndex / elements.length) * 3));
        return bucket === index;
      });
      const categories = SCREENPLAY_VEHICLE_CATEGORIES.filter(
        (category) => own.some((m) => m.category === category));
      return {
        third,
        mentions: own.length,
        share: share(own.length, total),
        distinctCategories: categories.length,
        categories,
      };
    });

  const gaps: ScreenplayVehicleGap[] = mentions.slice(1).map(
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
  const scenesWithVehicle =
    sceneRows.filter((row) => row.hasVehicle).length;
  const first = mentions[0] ?? null;
  const last = mentions[mentions.length - 1] ?? null;

  const summary: ScreenplayVehicleDepthSummary = {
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
    distinctColours: distinctCount(mentions.map((m) => m.colour)),
    distinctPowers: distinctCount(mentions.map((m) => m.power)),
    distinctPlaces: distinctCount(mentions.map((m) => m.place)),
    distinctOccupants: distinctCount(mentions.map((m) => m.occupant)),
    distinctVerbs: distinctCount(mentions.map((m) => m.verb)),
    distinctModifiers: new Set(
      mentions.flatMap((m) => m.modifiers)).size,
    distinctDetails: detailCounts.size,
    declared: mentions.filter((m) => m.form === "declared").length,
    prose: mentions.filter((m) => m.form === "prose").length,
    inAction: mentions.filter((m) => m.elementType === "action").length,
    inCentered:
      mentions.filter((m) => m.elementType === "centered").length,
    genericMentions:
      mentions.filter((m) => m.category === "generic-vehicle").length,
    partMentions:
      mentions.filter((m) => m.category === "vehicle-part").length,
    actionMentions:
      mentions.filter((m) => m.category === "vehicle-action").length,
    cueMentions:
      mentions.filter((m) => m.category === "vehicle-cue").length,
    labelNamed: mentions.filter((m) => m.label !== null).length,
    colourNamed: mentions.filter((m) => m.colour !== null).length,
    powerNamed: mentions.filter((m) => m.power !== null).length,
    placeNamed: mentions.filter((m) => m.place !== null).length,
    occupantNamed: mentions.filter((m) => m.occupant !== null).length,
    verbNamed: mentions.filter((m) => m.verb !== null).length,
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
    scenesWithVehicle,
    scenesWithoutVehicle: scenes.length - scenesWithVehicle,
    sceneCoverage: share(scenesWithVehicle, scenes.length),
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
  const observations: ScreenplayVehicleObservation[] = [];
  if (total === 0) {
    observations.push({
      code: "no-vehicle-language",
      message: "No vehicle language is written in action or " +
        "centred elements.",
    });
  }
  if (scenes.length === 0 && elements.length > 0) {
    observations.push({
      code: "no-scenes",
      message: "The script has no scene headings, so vehicle " +
        "mentions carry no scene placement.",
    });
  }
  if (scenes.length > 0 && summary.scenesWithoutVehicle > 0) {
    observations.push({
      code: "scenes-without-vehicle",
      message: `${summary.scenesWithoutVehicle} of ` +
        `${scenes.length} scenes carry no written vehicle cue.`,
    });
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scenes.length > 0) {
    observations.push({
      code: "uncovered-run",
      message: `The longest run of scenes with no written ` +
        `vehicle cue is ${longestUncoveredRun} scenes.`,
    });
  }
  if (total > 0 && summary.inAction === 0) {
    observations.push({
      code: "centered-only",
      message: "Every vehicle mention is written in a centred " +
        "element; none is written in action.",
    });
  }
  if (total > 0 && summary.genericMentions === total) {
    observations.push({
      code: "generic-only",
      message: "Every vehicle mention is a generic vehicle " +
        "reference naming no specific vehicle.",
    });
  }
  if (total > 0 && summary.partMentions === total) {
    observations.push({
      code: "parts-only",
      message: "Every vehicle mention names a vehicle part; " +
        "no whole vehicle is named.",
    });
  }
  if (total > 1 && summary.distinctCategories === 1) {
    observations.push({
      code: "single-category",
      message: `Every vehicle mention is written in one ` +
        `category: ${first?.category ?? ""}.`,
    });
  }
  if (total > 0 && summary.prose === 0) {
    observations.push({
      code: "all-declared",
      message: "Every vehicle mention is written as a " +
        "declaration; none is written as prose.",
    });
  }
  if (total > 0 && summary.declared === 0) {
    observations.push({
      code: "all-prose",
      message: "Every vehicle mention is written as prose; " +
        "none is written as a declaration.",
    });
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    byCategory,
    byLabel: countRows(
      mentions.map((m) => m.label), total, SCREENPLAY_VEHICLE_LABELS),
    byColour: countRows(mentions.map((m) => m.colour), total),
    byPower: countRows(
      mentions.map((m) => m.power), total, SCREENPLAY_VEHICLE_POWERS),
    byPlace: countRows(
      mentions.map((m) => m.place), total, SCREENPLAY_VEHICLE_PLACES),
    byOccupant: countRows(
      mentions.map((m) => m.occupant), total,
      SCREENPLAY_VEHICLE_OCCUPANTS),
    byVerb: countRows(mentions.map((m) => m.verb), total),
    byModifier: countRows(
      mentions.flatMap((m) => m.modifiers), total),
    byElementType: countRows(
      mentions.map((m) => m.elementType), total,
      ["action", "centered"] as const),
    byForm: countRows(
      mentions.map((m) => m.form), total,
      ["declared", "prose"] as const),
    byCasing: countRows(mentions.map((m) => m.casing), total),
    byPlacement: countRows(
      mentions.map((m) => m.placement), total,
      SCREENPLAY_VEHICLE_PLACEMENTS),
    byDetail,
    thirds,
    gaps,
    scenes: sceneRows,
    observations,
  };
}

/** The vehicle mentions of a script, in written order. */
export function extractScreenplayVehicleCues(
  script: ScreenplayScript,
  options: ScreenplayVehicleDepthOptions = {},
): ScreenplayVehicleMention[] {
  return buildScreenplayVehicleDepthReport(script, options).mentions;
}

/** Per-scene vehicle coverage rows, in scene order. */
export function extractScreenplayVehicleSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplayVehicleDepthOptions = {},
): ScreenplayVehicleSceneCoverage[] {
  return buildScreenplayVehicleDepthReport(script, options).scenes;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayVehicleDepthOptions {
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
export function renderScreenplayVehicleDepthReport(
  report: ScreenplayVehicleDepthReport,
  options: RenderScreenplayVehicleDepthOptions = {},
): string {
  const maxMentions = clampInt(options.maxMentions, 50, 0, 500);
  const maxScenes = clampInt(options.maxScenes, 50, 0, 500);
  const summary = report.summary;
  const lines: string[] = [
    "# Screenplay vehicle depth",
    "",
    "Descriptive map of the vehicle language written in " +
      "action and centred elements.",
    "",
    `- Elements: ${summary.elements} ` +
      `(${summary.scannedElements} scanned)`,
    `- Scenes: ${summary.scenes} ` +
      `(${summary.scenesWithVehicle} with a written vehicle cue, ` +
      `coverage ${summary.sceneCoverage})`,
    `- Mentions: ${summary.mentions} ` +
      `(${summary.declared} declared, ${summary.prose} prose; ` +
      `${summary.inAction} in action, ` +
      `${summary.inCentered} centred)`,
    `- Categories written: ${summary.distinctCategories}; ` +
      `colours ${summary.distinctColours}; ` +
      `powers ${summary.distinctPowers}; ` +
      `places ${summary.distinctPlaces}; ` +
      `occupants ${summary.distinctOccupants}; ` +
      `verbs ${summary.distinctVerbs}`,
    `- Density: ${summary.mentionsPerScene} per scene, ` +
      `${summary.mentionsPerEstimatedPage} per estimated page, ` +
      `${summary.mentionsPer100ActionWords} per 100 action words`,
    `- Longest run of scenes with no written vehicle cue: ` +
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
    "| Scene | Heading | Mentions | Categories | Opens | Closes |",
    "| ---: | --- | ---: | ---: | --- | --- |");
  for (const scene of report.scenes.slice(0, maxScenes)) {
    lines.push(
      `| ${scene.sceneIndex} | ${escapeCell(scene.heading)} | ` +
      `${scene.mentions} | ${scene.distinctCategories} | ` +
      `${scene.opensWithVehicle ? "yes" : "no"} | ` +
      `${scene.closesWithVehicle ? "yes" : "no"} |`);
  }
  if (report.scenes.length > maxScenes) {
    lines.push(
      `| … | ${report.scenes.length - maxScenes} more scenes | ` +
      "| | | |");
  }
  lines.push(
    "",
    "## Mentions",
    "",
    "| Element | Scene | Placement | Page | Category | Evidence |" +
      " Colour | Power | Place | Occupant | Verb |",
    "| ---: | ---: | --- | ---: | --- | --- | --- | --- | --- |" +
      " --- | --- |");
  for (const mention of report.mentions.slice(0, maxMentions)) {
    lines.push(
      `| ${mention.elementIndex} | ` +
      `${figure(mention.sceneIndex)} | ${mention.placement} | ` +
      `${figure(mention.pageEstimate)} | ${mention.category} | ` +
      `${escapeCell(mention.evidence)} | ` +
      `${mention.colour ?? "—"} | ${mention.power ?? "—"} | ` +
      `${mention.place ?? "—"} | ${mention.occupant ?? "—"} | ` +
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
