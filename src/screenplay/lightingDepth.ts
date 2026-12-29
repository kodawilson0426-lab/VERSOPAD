// VersoPad screenplay lighting depth (wave 28 / lane 5) —
// a descriptive map of the lighting language the page declares:
// the cues written into action and centred elements
// ("LIGHTING: cold blue from the window", "LIGHTS UP on the
// kitchen", "candlelight flickers across her face", "a neon
// sign buzzes pink", "first light through the blinds", "her
// shadow stretches down the hall", "the room goes dark"), the
// source, tone, and spatial wording around each cue, the light
// verb and modifiers it carries, the detail named after its
// colon, dash, or "of", and where the cues fall — by element,
// scene, page estimate, and script third — including which
// scenes carry no written lighting cue at all.
//
// This is the lighting companion to the neighbouring lenses,
// and reads a different thing from each: cameraDepth reads the
// camera words in action, transition, and centred elements (a
// "WHIP PAN TO:" is a pan there and nothing here), soundDepth
// reads the sound words in action and centred elements, and
// transitionDepth classifies transition elements by their join
// head (a "FADE TO BLACK:" is a join there; transitions are not
// scanned here at all, so a fade written as a transition is
// transitionDepth's reading, while "the light fades" written in
// action is this module's). Scene headings are not scanned
// either: a slugline's "- NIGHT" or "- DAWN" is a time
// qualifier, read by the format and location lenses, while
// "dawn breaks over the harbor" in action is this module's.
// This module reads the lighting words themselves, in action
// and centred elements only:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (lighting-cue / daylight /
//      dawn-dusk / moonlight / candlelight / firelight / neon /
//      electric-light / screen-light / beam-spill / glow /
//      illumination / shadow / darkness / flicker /
//      light-change / light-mention), kept exactly as written
//      with its span, casing, and whether it is written as a
//      declaration (uppercase, element- or sentence-opening, or
//      in a centred element) or as prose inside an action
//      sentence.
//   2. Cue wording — the label a declared cue is written under
//      (LIGHTING, LIGHT CUE, LIGHTS UP …), the source it names
//      (sun, candle, neon, streetlight, screen …), the tone
//      word standing with it (warm, cold, blue, amber …), the
//      spatial wording in or just after it (overhead, through
//      the window, under the door, across the floor …), the
//      light verb in lemma form ("flickers" / "flickering" →
//      "flicker", "spills" → "spill"), quality modifiers
//      standing next to it ("dim", "harsh", "dappled"), and the
//      detail named after a colon, dash, or "of" when one is
//      written, kept as written ("the figure" in "the shadow
//      of the figure").
//   3. Placement and frequency — counts and shares by category,
//      label, source, tone, spatial wording, verb, modifier,
//      element type, form, and casing; position by element,
//      scene, page estimate, and script third; gaps between
//      mentions in elements, scenes, and estimated pages;
//      density per scene, page, hundred elements, and hundred
//      action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / sources / tones, declared-vs-prose
//      split, and whether lighting language opens or closes the
//      scene; the share of scenes carrying any written lighting
//      cue and the longest run of scenes carrying none.
//
// Descriptive only, throughout: a category is a surface shape of
// the words on the page, never a claim about what a cue does or
// whether it should be there. A script that declares its
// lighting in every paragraph and a script with no lighting
// language at all are reported in the same neutral terms.
// Nothing here scores, grades, ranks, or advises, and no
// density, gap, or coverage figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model and
// its pagination estimate. No mutation of the input script.
// Dialogue, lyrics, character, parenthetical, scene-heading,
// transition, note, boneyard, section, and synopsis elements
// are never scanned: lighting words there are something a
// character says, a slugline qualifier, a join, or text that
// does not print. Phrase matching strips inline [[notes]] and
// Fountain emphasis markers (they do not print); masking
// replaces them with spaces so match spans still index into the
// original text. The lexicon is a fixed surface list, exported
// so the classification reproduces: it reads the words, not the
// intent, so ambiguous bare words are fenced (see the lexicon
// notes) while an idiom that happens to use a lexicon phrase in
// a scanned element is counted as written.

import { paginateScript } from "./fountain";
import type {
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayLightingDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare light references ("the light", "a light in the
   *  window", "light falls") that name no source or kind, as
   *  the light-mention category (default true). Turning this
   *  off reports only named sources, shadow, darkness, and
   *  declared cues. */
  includeGenericLightMentions?: boolean;
  /** Run length of consecutive scenes with no written lighting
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
  includeGenericLightMentions: boolean;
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
  options: ScreenplayLightingDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericLightMentions:
      options.includeGenericLightMentions !== false,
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
export function screenplayLightingExcerpt(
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

/** The element types scanned for lighting language. Transitions
 *  are transitionDepth's reading and are never scanned here. */
export const SCREENPLAY_LIGHTING_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "centered"];

export type ScreenplayLightingScannedType = "action" | "centered";

// ---------------------------------------------------------------------------
// Lighting taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Declared cue
 *  wording first, then natural sources by time of day, flame
 *  sources, electric and screen sources, the shapes light is
 *  written taking (beam, glow, illumination), its written
 *  absence (shadow, darkness), its behaviour (flicker, change),
 *  and the generic light reference. A mention has exactly one
 *  category — the longest phrase that matches — and carries
 *  label / source / tone / spatial / verb / detail as separate
 *  fields, so "blue neon glow" is one neon mention with a blue
 *  tone, not two mentions. */
export const SCREENPLAY_LIGHTING_CATEGORIES = [
  "lighting-cue",
  "daylight",
  "dawn-dusk",
  "moonlight",
  "candlelight",
  "firelight",
  "neon",
  "electric-light",
  "screen-light",
  "beam-spill",
  "glow",
  "illumination",
  "shadow",
  "darkness",
  "flicker",
  "light-change",
  "light-mention",
] as const;
export type ScreenplayLightingCategory =
  (typeof SCREENPLAY_LIGHTING_CATEGORIES)[number];

export interface ScreenplayLightingCategoryDef {
  category: ScreenplayLightingCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_LIGHTING_CATEGORY_DEFS:
  readonly ScreenplayLightingCategoryDef[] = [
    { category: "lighting-cue", label: "Lighting cue / label",
      description: "\"LIGHTING: cold blue\", \"LIGHT CUE\", " +
        "\"LIGHTS UP\", \"key light\", \"low-key lighting\".",
      examples: ["LIGHTING: cold blue", "LIGHTS UP", "key light"] },
    { category: "daylight", label: "Daylight / sun",
      description: "\"sunlight\", \"daylight\", \"sunbeams\", " +
        "\"the sun rises\", \"in the sun\".",
      examples: ["sunlight", "daylight", "in the sun"] },
    { category: "dawn-dusk", label: "Dawn / dusk",
      description: "\"first light\", \"dawn breaks\", \"at dusk\", " +
        "\"sunset\", \"golden hour\", \"twilight\".",
      examples: ["first light", "dawn breaks", "at dusk"] },
    { category: "moonlight", label: "Moonlight / starlight",
      description: "\"moonlight\", \"moonlit\", \"full moon\", " +
        "\"starlight\".",
      examples: ["moonlight", "full moon", "starlight"] },
    { category: "candlelight", label: "Candlelight",
      description: "\"candlelight\", \"candlelit\", \"a candle " +
        "burns\", \"by candlelight\".",
      examples: ["candlelight", "by candlelight"] },
    { category: "firelight", label: "Firelight",
      description: "\"firelight\", \"fireplace\", \"campfire\", " +
        "\"torchlight\", \"lantern light\".",
      examples: ["firelight", "campfire", "torchlight"] },
    { category: "neon", label: "Neon",
      description: "\"neon sign\", \"neon glow\", \"neon light\", " +
        "kept as written.",
      examples: ["neon sign", "neon glow"] },
    { category: "electric-light", label: "Electric light",
      description: "\"streetlight\", \"fluorescent light\", " +
        "\"bare bulb\", \"headlights\", \"porch light\".",
      examples: ["streetlight", "fluorescent light", "headlights"] },
    { category: "screen-light", label: "Screen light",
      description: "\"TV glow\", \"phone screen\", \"monitor " +
        "glow\", \"projector light\".",
      examples: ["TV glow", "phone screen", "monitor glow"] },
    { category: "beam-spill", label: "Beam / spill",
      description: "\"beam of light\", \"shaft of light\", " +
        "\"pool of light\", \"light spills under the door\".",
      examples: ["beam of light", "pool of light",
        "light spills under the door"] },
    { category: "glow", label: "Glow",
      description: "\"a warm glow\", \"glows\", \"gleam\", " +
        "\"shimmer\", \"halo of light\".",
      examples: ["a warm glow", "gleam", "halo of light"] },
    { category: "illumination", label: "Illumination / lit",
      description: "\"dimly lit\", \"lit by\", \"illuminated\", " +
        "\"bathed in light\", \"washed in light\".",
      examples: ["dimly lit", "bathed in light", "illuminated"] },
    { category: "shadow", label: "Shadow / silhouette",
      description: "\"her shadow\", \"long shadows\", \"in " +
        "shadow\", \"silhouette\", \"in the shade\".",
      examples: ["her shadow", "in shadow", "silhouette"] },
    { category: "darkness", label: "Darkness",
      description: "\"darkness falls\", \"pitch black\", \"in the " +
        "dark\", \"the room goes dark\", \"gloom\".",
      examples: ["darkness falls", "pitch black", "in the dark"] },
    { category: "flicker", label: "Flicker",
      description: "\"flickers\", \"flickering light\", \"the " +
        "flame gutters\", \"strobe light\".",
      examples: ["flickers", "flickering light", "strobe light"] },
    { category: "light-change", label: "Light change",
      description: "\"the lights go out\", \"light fades\", " +
        "\"dims the lights\", \"fade to black\" in action.",
      examples: ["the lights go out", "light fades",
        "dims the lights"] },
    { category: "light-mention", label: "Light mention",
      description: "A bare light reference naming no source: " +
        "\"the light\", \"a light in the window\", \"light " +
        "falls\".",
      examples: ["the light", "a light in the window",
        "light falls"] },
  ];

/** Source wording a mention can carry, as written. A mention
 *  records a source only when its phrase names one; "window" is
 *  the aperture wording ("window light"), recorded as written
 *  rather than as a claim about where light originates. */
export const SCREENPLAY_LIGHTING_SOURCES = [
  "sun",
  "moon",
  "star",
  "candle",
  "fire",
  "torch",
  "lantern",
  "neon",
  "streetlight",
  "fluorescent",
  "bulb",
  "lamp",
  "headlight",
  "flashlight",
  "spotlight",
  "floodlight",
  "screen",
  "window",
  "practical",
  "electric",
] as const;
export type ScreenplayLightingSource =
  (typeof SCREENPLAY_LIGHTING_SOURCES)[number];

/** Tone wording read inside a mention or standing next to it
 *  ("blue neon", "warm candlelight", "the sign glows pink").
 *  Colour and temperature words only; quality words ("dim",
 *  "harsh") are modifiers. */
export const SCREENPLAY_LIGHTING_TONES: readonly string[] = [
  "warm", "cold", "cool", "blue", "amber", "golden", "red",
  "pink", "green", "white", "pale", "orange", "yellow", "purple",
  "violet", "silver", "grey", "gray", "crimson", "scarlet",
  "turquoise", "magenta", "lilac", "rose", "icy", "fiery",
];

const TONE_SET = new Set(SCREENPLAY_LIGHTING_TONES);

/** Spatial wording read in a mention or in the words just after
 *  it in the same clause ("light through the window", "shadow
 *  across the floor", "a bulb overhead"). */
export const SCREENPLAY_LIGHTING_SPATIAL = [
  "overhead",
  "above",
  "below",
  "behind",
  "outside",
  "inside",
  "through-window",
  "under-door",
  "through",
  "under",
  "across",
  "nearby",
] as const;
export type ScreenplayLightingSpatial =
  (typeof SCREENPLAY_LIGHTING_SPATIAL)[number];

/** Quality words read as modifiers when they stand next to a
 *  mention ("dim candlelight", "harsh fluorescent light",
 *  "darkness falls slowly", "pitch black"). */
export const SCREENPLAY_LIGHTING_MODIFIERS: readonly string[] = [
  "dim", "dimly", "bright", "brightly", "harsh", "soft",
  "softly", "faint", "faintly", "low", "strong", "weak", "thin",
  "sharp", "diffuse", "diffused", "dappled", "mottled", "striped",
  "sudden", "suddenly", "slow", "slowly", "gradual", "gradually",
  "complete", "total", "absolute", "pitch", "deep", "long",
  "brief", "steady", "steadily", "erratic", "buzzing", "humming",
  "bare", "naked", "single", "lone", "last", "first",
];

const MODIFIER_SET = new Set(SCREENPLAY_LIGHTING_MODIFIERS);

/** Light verbs by lemma, with the written forms read as each.
 *  A mention's verb is the lemma of the verb form inside its
 *  evidence, when one is there; label declarations ("LIGHTING:",
 *  "LIGHTS UP") and noun forms ("flickering light" is read as
 *  the flicker category's adjective, verb "flicker") are stated
 *  in the method notes. */
export const SCREENPLAY_LIGHTING_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "flicker", forms: ["flickers", "flickered", "flickering"] },
  { lemma: "glow", forms: ["glows", "glowed", "glowing"] },
  { lemma: "fade", forms: ["fades", "faded", "fading"] },
  { lemma: "dim", forms: ["dims", "dimmed", "dimming"] },
  { lemma: "brighten", forms: ["brightens", "brightened",
    "brightening"] },
  { lemma: "spill", forms: ["spills", "spilled", "spilt", "spilling"] },
  { lemma: "fall", forms: ["falls", "fell", "falling"] },
  { lemma: "cast", forms: ["casts", "casting"] },
  { lemma: "shine", forms: ["shines", "shone", "shining"] },
  { lemma: "gleam", forms: ["gleams", "gleamed", "gleaming"] },
  { lemma: "shimmer", forms: ["shimmers", "shimmered", "shimmering"] },
  { lemma: "pulse", forms: ["pulses", "pulsed", "pulsing"] },
  { lemma: "strobe", forms: ["strobes", "strobed", "strobing"] },
  { lemma: "gutter", forms: ["gutters", "guttered", "guttering"] },
  { lemma: "sputter", forms: ["sputters", "sputtered", "sputtering"] },
  { lemma: "break", forms: ["breaks", "broke", "breaking"] },
  { lemma: "rise", forms: ["rises", "rose", "rising"] },
  { lemma: "set", forms: ["sets", "setting"] },
  { lemma: "burn", forms: ["burns", "burned", "burnt", "burning"] },
  { lemma: "stretch", forms: ["stretches", "stretched", "stretching"] },
  { lemma: "lengthen", forms: ["lengthens", "lengthened",
    "lengthening"] },
  { lemma: "gather", forms: ["gathers", "gathered", "gathering"] },
  { lemma: "descend", forms: ["descends", "descended", "descending"] },
  { lemma: "go", forms: ["goes", "went", "going"] },
  { lemma: "come", forms: ["comes", "came", "coming"] },
  { lemma: "switch", forms: ["switches", "switched", "switching"] },
  { lemma: "turn", forms: ["turns", "turned", "turning"] },
  { lemma: "illuminate", forms: ["illuminates", "illuminated",
    "illuminating"] },
  { lemma: "wash", forms: ["washes", "washed", "washing"] },
  { lemma: "bathe", forms: ["bathes", "bathed", "bathing"] },
  { lemma: "pool", forms: ["pools", "pooled", "pooling"] },
  { lemma: "stream", forms: ["streams", "streamed", "streaming"] },
  { lemma: "pour", forms: ["pours", "poured", "pouring"] },
  { lemma: "dance", forms: ["dances", "danced", "dancing"] },
  { lemma: "buzz", forms: ["buzzes", "buzzed", "buzzing"] },
  { lemma: "hum", forms: ["hums", "hummed", "humming"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
for (const verbEntry of SCREENPLAY_LIGHTING_VERBS) {
  for (const form of verbEntry.forms) {
    VERB_LEMMA_BY_FORM.set(form, verbEntry.lemma);
  }
}

/** Lemmas also read in base form inside curated phrases
 *  ("fade to black", "lights go out" carries "go" in base form
 *  after its subject). Base "set" and "cast" are excluded: in
 *  "sunset" and a cast list they are not verbs here. */
const BASE_FORM_VERBS = new Set(["fade", "go", "come", "dim"]);

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplayLightingPhraseEntry {
  category: ScreenplayLightingCategory;
  phrases: readonly string[];
  /** Cue label the phrase is written under ("lighting",
   *  "light cue", "lights up"), when it is a label. */
  label?: string;
  /** Source wording the phrase itself names, when it names one. */
  source?: ScreenplayLightingSource;
  /** Spatial wording built into the phrase ("light under the
   *  door" → "under-door"). */
  spatial?: ScreenplayLightingSpatial;
  /** Modifiers built into the phrase. */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (bare labels: "LIGHTING", a declared "BLACKOUT" is
   *  declaredOnly below). */
  uppercaseOnly?: boolean;
  /** Match only when written as a declaration: uppercase, or
   *  capitalised at the start of the element or a sentence
   *  (a declared "BLACKOUT" cue, as against a prose blackout). */
  declaredOnly?: boolean;
  /** Match only when written in lowercase (bare "dawn": the
   *  time of day in prose, kept apart from a character named
   *  Dawn written capitalised or in uppercase in action). */
  lowercaseOnly?: boolean;
  /** Words that, written immediately after the phrase, fence
   *  the match out ("a light" before "rain" is the adjective,
   *  "neon" before "jacket" is a colour, "shadow" before "him"
   *  is the verb). */
  notFollowedBy?: readonly string[];
  /** Words that, written immediately before the phrase, fence
   *  the match out ("eyes flicker" is not a lighting flicker,
   *  "tulip bulb" is not a lamp). */
  notPrecededBy?: readonly string[];
}

function entry(
  category: ScreenplayLightingCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplayLightingPhraseEntry> = {},
): ScreenplayLightingPhraseEntry {
  return { category, phrases, ...extra };
}

/** Nouns the adjective "light" stands before; a generic light
 *  reference followed by one of these is fenced out. */
const LIGHT_ADJECTIVE_NOUNS = [
  "rain", "bag", "breeze", "wind", "snow", "meal", "lunch",
  "dinner", "breakfast", "jacket", "coat", "dress", "shirt",
  "touch", "sleep", "sleeper", "traffic", "work", "reading",
  "music", "entertainment", "exercise", "jog", "run", "walk",
  "blue", "green", "pink", "grey", "gray", "brown", "weight",
] as const;

/** Clothing and colour nouns a bare "neon" stands before as a
 *  colour adjective rather than a sign or tube. */
const NEON_COLOUR_NOUNS = [
  "jacket", "shirt", "dress", "paint", "colour", "color",
  "green", "pink", "yellow", "orange", "blue", "purple",
  "sneakers", "shoes", "hat", "nails", "makeup",
] as const;

/** Pronouns the verb "shadow(s)" takes as its object. */
const SHADOW_VERB_OBJECTS = [
  "him", "her", "them", "me", "us", "you", "it",
] as const;

/** Subjects whose flicker is not written lighting. */
const FLICKER_NON_LIGHT_SUBJECTS = [
  "eyes", "eye", "eyelids", "eyelid", "gaze", "smile",
  "expression", "lips", "hope",
] as const;

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter ones,
 *  so "neon glow" counts once as neon with its glow wording
 *  inside the evidence, "first light" once as dawn-dusk, and
 *  "flickering candlelight" once as candlelight carrying the
 *  verb "flicker". Ambiguous bare words are fenced: "light" as
 *  an adjective or verb ("light rain", "she lights a
 *  cigarette") names no generic mention, "dark" counts only in
 *  darkness wording ("dark hair" is not darkness), bare "dawn"
 *  counts only in lowercase prose (a character named Dawn is
 *  capitalised), a bare "neon" before clothing or colour nouns
 *  is a colour, "shadow" before a pronoun object is the verb,
 *  "eyes flicker" is not a lighting flicker, a window "shade"
 *  counts only in shade wording ("in the shade"), "screen"
 *  counts only in screen-light wording ("screen door" is not
 *  screen light), and bare labels ("LIGHTING") count only in
 *  uppercase, a declared "BLACKOUT" only as a declaration. */
export const SCREENPLAY_LIGHTING_PHRASES:
  readonly ScreenplayLightingPhraseEntry[] = [
    // -- Declared cue wording --------------------------------------------------
    entry("lighting-cue", ["lighting cue:", "lighting cue"],
      { label: "lighting cue" }),
    entry("lighting-cue", ["light cue:", "light cue"],
      { label: "light cue" }),
    entry("lighting-cue", ["lighting:"], { label: "lighting" }),
    entry("lighting-cue", ["lighting"],
      { label: "lighting", uppercaseOnly: true }),
    entry("lighting-cue", ["lights up"], { label: "lights up" }),
    entry("lighting-cue", ["lights down"], { label: "lights down" }),
    entry("lighting-cue", ["blackout"],
      { label: "blackout", declaredOnly: true }),
    entry("lighting-cue", [
      "key light", "fill light", "backlight", "back light",
      "rim light", "edge light", "practical light",
      "practical lights", "motivated light", "available light",
      "three-point lighting", "three point lighting",
      "low-key lighting", "low key lighting",
      "high-key lighting", "high key lighting", "chiaroscuro",
    ], { label: "lighting technique" }),
    entry("lighting-cue", ["practical"],
      { label: "practical", source: "practical",
        declaredOnly: true }),

    // -- Natural sources ---------------------------------------------------------
    entry("daylight", [
      "sunlight", "daylight", "sunshine", "sunbeam", "sunbeams",
      "sunlit", "sun-drenched", "sun drenched", "natural light",
      "morning light", "afternoon light", "midday light",
      "morning sun", "afternoon sun", "midday sun", "bright sun",
      "the sun", "in the sun", "sun shines", "sun shone",
      "rays of sun", "sun's rays",
    ], { source: "sun" }),
    entry("daylight", ["window light"], { source: "window" }),
    entry("daylight", [
      "sunlight through the window", "sunlight through the blinds",
      "daylight through the window",
    ], { source: "sun", spatial: "through-window" }),
    entry("dawn-dusk", [
      "first light", "last light", "dawn breaks", "dawn broke",
      "dawn light", "dawn sky", "light of dawn", "at dawn",
      "sunrise", "sun rises", "sun rose", "daybreak",
      "at dusk", "dusk falls", "dusk light", "light of dusk",
      "sunset", "sun sets", "sun set", "twilight", "nightfall",
      "golden hour", "blue hour", "magic hour", "evening light",
      "fading light",
    ], { source: "sun" }),
    entry("dawn-dusk", [
      "first light through the window",
      "first light through the blinds",
      "last light through the window",
      "last light through the blinds",
    ], { source: "sun", spatial: "through-window" }),
    entry("dawn-dusk", ["dusk"], { source: "sun" }),
    entry("dawn-dusk", ["dawn"],
      { source: "sun", lowercaseOnly: true,
        notFollowedBy: ["enters", "walks", "smiles", "laughs",
          "says", "looks", "turns", "stands", "sits", "runs",
          "nods", "shrugs"] }),
    entry("moonlight", [
      "moonlight", "moonlit", "by moonlight", "full moon",
      "crescent moon", "the moon", "moon rises", "moon rose",
      "moon shines", "moon shone", "moonbeam", "moonbeams",
    ], { source: "moon" }),
    entry("moonlight", [
      "moonlight through the window",
      "moonlight through the blinds",
    ], { source: "moon", spatial: "through-window" }),
    entry("moonlight", [
      "starlight", "starlit", "under the stars", "stars shine",
      "stars shone",
    ], { source: "star" }),

    // -- Flame sources -------------------------------------------------------------
    entry("candlelight", [
      "candlelight", "candlelit", "by candlelight",
      "candle flame", "candle glows", "candle flickers",
      "candle burns", "candles burn", "flickering candlelight",
      "candlelight flickers", "candlelight flickered",
      "tea light", "tealight", "tea lights",
    ], { source: "candle" }),
    entry("candlelight", ["candle", "candles"], { source: "candle" }),
    entry("firelight", [
      "firelight", "fireplace", "hearth", "campfire", "bonfire",
      "fire burns", "fire glows", "fire crackles", "the fire",
      "flames", "match flame", "match flares", "lighter flame",
      "oil lamp", "gas lamp",
    ], { source: "fire" }),
    entry("firelight", ["flame"], { source: "fire",
      notFollowedBy: ["war", "wars"] }),
    entry("firelight", ["torchlight", "torch"], { source: "torch" }),
    entry("firelight", ["lantern light", "lantern", "lanterns"],
      { source: "lantern" }),

    // -- Neon, electric, and screen sources -----------------------------------------
    entry("neon", [
      "neon sign", "neon light", "neon lights", "neon glow",
      "neon tube", "neon tubes",
    ], { source: "neon" }),
    entry("neon", ["neon"],
      { source: "neon", notFollowedBy: NEON_COLOUR_NOUNS }),
    entry("electric-light", [
      "streetlight", "streetlights", "street light",
      "street lights", "street lamp", "street lamps",
      "streetlight flickers", "streetlight flickered",
    ], { source: "streetlight" }),
    entry("electric-light", [
      "fluorescent light", "fluorescent lights",
      "fluorescent tube", "fluorescent tubes", "fluorescent",
    ], { source: "fluorescent" }),
    entry("electric-light", [
      "bare bulb", "naked bulb", "light bulb", "light bulbs",
      "the bulb", "a bulb", "bulb glows", "bulb flickers",
      "bulb burns",
    ], { source: "bulb" }),
    entry("electric-light", [
      "table lamp", "desk lamp", "floor lamp", "bedside lamp",
      "lamplight", "lamp light", "lamp glows", "the lamp",
      "a lamp",
    ], { source: "lamp" }),
    entry("electric-light", ["headlights", "headlight"],
      { source: "headlight" }),
    entry("electric-light", ["flashlight", "flashlights"],
      { source: "flashlight" }),
    entry("electric-light", ["spotlight", "spotlights"],
      { source: "spotlight" }),
    entry("electric-light", ["floodlight", "floodlights"],
      { source: "floodlight" }),
    entry("electric-light", [
      "porch light", "overhead light", "overhead lights",
      "ceiling light", "emergency light", "warning light",
      "traffic light", "traffic lights", "string lights",
      "fairy lights", "christmas lights", "taillight",
      "taillights", "searchlight", "stage light", "stage lights",
      "work light", "night light", "nightlight", "reading light",
      "dome light", "sconce", "chandelier", "glow stick",
      "electric light", "electric lights",
    ], { source: "electric" }),
    entry("screen-light", [
      "tv glow", "tv light", "television glow", "phone screen",
      "phone glow", "phone light", "screen glow", "screen light",
      "monitor glow", "monitor light", "computer screen",
      "projector light", "projector beam", "cinema screen",
    ], { source: "screen" }),

    // -- Shapes light is written taking ----------------------------------------------
    entry("beam-spill", [
      "beam of light", "light beam", "shaft of light",
      "shafts of light", "ray of light", "rays of light",
      "pool of light", "pools of light", "spill of light",
      "sliver of light", "stripe of light", "stripes of light",
      "band of light", "wedge of light", "light spills",
      "light spilled", "light streams", "light streamed",
      "light pours", "light poured", "light pools",
    ]),
    entry("beam-spill", [
      "light through the window", "light through the blinds",
      "light from the window",
    ], { source: "window", spatial: "through-window" }),
    entry("beam-spill", ["light under the door"],
      { spatial: "under-door" }),
    entry("beam-spill", [
      "light across the floor", "light across the room",
      "light from the doorway", "light from under the door",
    ]),
    entry("glow", [
      "glow of", "a glow", "the glow", "halo of light",
      "aura of light", "radiance", "radiant light",
      "glows", "glowed", "glowing", "gleam", "gleams",
      "gleamed", "gleaming", "shimmer", "shimmers", "shimmered",
      "shimmering",
    ]),
    entry("glow", ["glow"]),
    entry("illumination", [
      "dimly lit", "brightly lit", "poorly lit", "well lit",
      "well-lit", "badly lit", "softly lit", "lit by", "lit from",
      "is lit", "are lit", "was lit", "were lit", "illuminated",
      "illuminates", "illuminating", "bathed in light",
      "washed in light", "flooded with light", "filled with light",
      "awash in light",
    ]),

    // -- Written absence --------------------------------------------------------------
    entry("shadow", [
      "in shadow", "in the shadows", "in the shadow",
      "shadow of", "shadows of", "a shadow", "the shadow",
      "her shadow", "his shadow", "their shadow", "its shadow",
      "long shadows", "long shadow", "shadows fall",
      "shadows stretch", "shadows lengthen", "shadows gather",
      "shadow falls", "shadow stretches", "shadow lengthens",
      "silhouette", "silhouettes", "silhouetted", "shadowy",
      "shadowed", "in the shade", "deep shade",
    ]),
    entry("shadow", ["shadow", "shadows"],
      { notFollowedBy: SHADOW_VERB_OBJECTS }),
    entry("darkness", [
      "darkness falls", "darkness fell", "darkness descends",
      "pitch black", "pitch dark", "in the dark", "goes dark",
      "grows dark", "gets dark", "went dark", "dark inside",
      "dark outside", "no light", "without light", "lightless",
      "unlit", "total darkness", "complete darkness",
      "absolute darkness", "gloom", "gloomy room",
      "gloomy corridor", "gloomy light", "blacked out",
    ]),
    entry("darkness", ["darkness", "blackout"]),

    // -- Behaviour ---------------------------------------------------------------------
    entry("flicker", [
      "flickering light", "flickering candle", "flickering flame",
      "flickering neon", "flickering bulb", "light flickers",
      "light flickered", "flame flickers", "flame gutters",
      "candle gutters", "strobe light", "strobe lights",
      "strobing light", "pulsing light", "light pulses",
      "sputtering light", "flicker of light",
    ], { source: "electric" }),
    entry("flicker", [
      "flicker", "flickers", "flickered", "flickering",
      "guttering", "sputtering",
    ], { notPrecededBy: FLICKER_NON_LIGHT_SUBJECTS }),
    entry("light-change", [
      "lights go out", "lights went out", "light goes out",
      "lights go off", "lights come on", "lights came on",
      "light comes on", "lights come up", "lights out",
      "light fades", "light faded", "lights fade",
      "light dims", "lights dim", "light brightens",
      "lights brighten", "fade to black", "fades to black",
      "fade to white", "fades to white", "dims the lights",
      "dims the light", "dim the lights", "dim the light",
      "brightens the lights", "plunged into darkness",
      "falls into darkness", "switches on the light",
      "switches off the light", "switched on the light",
      "switched off the light", "switch on the light",
      "switch off the light", "turns on the light",
      "turns off the light", "turned on the light",
      "turned off the light", "turn on the light",
      "turn off the light", "turns on the lamp",
      "turns off the lamp", "light returns", "lights return",
    ]),

    // -- Generic light reference ---------------------------------------------------------
    entry("light-mention", [
      "bright light", "dim light", "soft light", "harsh light",
      "faint light", "warm light", "cold light", "cool light",
      "blue light", "red light", "golden light", "amber light",
      "pale light", "white light", "light falls", "light fell",
      "light shines", "light shone", "light in the window",
      "light in her eyes", "light in his eyes",
      "a light in", "a light on", "a light from", "a light above",
      "a light below", "a light behind", "a light under",
      "a light shines", "a light glows", "a light flickers",
      "a light burns",
    ]),
    entry("light-mention", ["the light", "a light"],
      { notFollowedBy: LIGHT_ADJECTIVE_NOUNS }),
  ];

interface CompiledPhrase {
  entry: ScreenplayLightingPhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: readonly CompiledPhrase[] =
  SCREENPLAY_LIGHTING_PHRASES.flatMap((phraseEntry, entryIndex) =>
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
  SCREENPLAY_LIGHTING_CATEGORIES.map((category, index) => [category, index]),
);
const SOURCE_ORDER = new Map<string, number>(
  SCREENPLAY_LIGHTING_SOURCES.map((source, index) => [source, index]),
);

// ---------------------------------------------------------------------------
// Mention classification in one text
// ---------------------------------------------------------------------------

export type ScreenplayLightingCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

/** How the mention is written: a declaration (uppercase,
 *  element- or sentence-opening, or in a centred element) or
 *  prose inside an action sentence. A surface shape of the
 *  writing, not a verdict on either. */
export type ScreenplayLightingForm = "declared" | "prose";

export interface ScreenplayLightingMatch {
  category: ScreenplayLightingCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
  /** Cue label the mention is written under ("lighting",
   *  "light cue", "lights up"), or null when the phrase is not
   *  a label. */
  label: string | null;
  /** Source wording the phrase names, or null. */
  source: ScreenplayLightingSource | null;
  /** Tone word inside the mention or standing next to it
   *  ("blue neon", "warm candlelight", "sign glows pink"),
   *  lowercased, or null. */
  tone: string | null;
  /** Spatial wording in the phrase or in the words just after
   *  it in the same clause, or null. */
  spatial: ScreenplayLightingSpatial | null;
  /** Light verb in lemma form, when the evidence carries a
   *  verb form ("candle flickers" → "flicker", "light spills"
   *  → "spill"). Label declarations ("LIGHTING:", "LIGHTS UP")
   *  carry none. */
  verb: string | null;
  /** Quality modifiers standing next to the mention, in
   *  written order. */
  modifiers: string[];
  /** Detail named after the mention ("the figure" in "the
   *  shadow of the figure", "cold blue from the window" in
   *  "LIGHTING: cold blue from the window"), as written, or
   *  null when none is named in the same clause. */
  detail: string | null;
  casing: ScreenplayLightingCasing;
  form: ScreenplayLightingForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

function casingOf(text: string): ScreenplayLightingCasing {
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
    // The label carries its colon ("LIGHTING: cold blue"): the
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

const SPATIAL_WORDS: ReadonlyArray<{
  pattern: RegExp;
  spatial: ScreenplayLightingSpatial;
}> = [
  { pattern: /\bthrough\s+(?:the\s+)?(?:window|blinds|curtains?)\b/,
    spatial: "through-window" },
  { pattern: /\bunder\s+(?:the\s+)?door\b/, spatial: "under-door" },
  { pattern: /\boverhead\b/, spatial: "overhead" },
  { pattern: /\babove\b/, spatial: "above" },
  { pattern: /\bbelow\b/, spatial: "below" },
  { pattern: /\bbehind\b/, spatial: "behind" },
  { pattern: /\boutside\b/, spatial: "outside" },
  { pattern: /\binside\b/, spatial: "inside" },
  { pattern: /\bthrough\b/, spatial: "through" },
  { pattern: /\bunder\b/, spatial: "under" },
  { pattern: /\bacross\b/, spatial: "across" },
  { pattern: /\bnearby\b/, spatial: "nearby" },
];

function spatialOf(
  phraseEntry: ScreenplayLightingPhraseEntry,
  maskedLower: string,
  start: number,
  end: number,
): ScreenplayLightingSpatial | null {
  if (phraseEntry.spatial) return phraseEntry.spatial;
  const evidence = maskedLower.slice(start, end);
  for (const { pattern, spatial } of SPATIAL_WORDS) {
    if (pattern.test(evidence)) return spatial;
  }
  // The words just after the mention in the same clause, up to
  // eight tokens ("candlelight flickers across her face",
  // "a bulb overhead", "shadow under the door").
  const clause = maskedLower.slice(end).split(/[.,;:!?()\n]/)[0];
  const tokens = clause.match(/[a-z']+(?:-[a-z']+)?/g) ?? [];
  const window = tokens.slice(0, 8).join(" ");
  let best: { spatial: ScreenplayLightingSpatial; at: number } | null =
    null;
  for (const { pattern, spatial } of SPATIAL_WORDS) {
    const found = pattern.exec(window);
    if (found && (best === null || found.index < best.at)) {
      best = { spatial, at: found.index };
    }
  }
  return best?.spatial ?? null;
}

function toneOf(
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
  phrase: string,
): string | null {
  // A tone word inside the evidence ("blue light", "golden
  // hour") is the mention's own tone wording.
  for (const token of evidence.toLowerCase()
    .match(/[a-z']+/g) ?? []) {
    if (TONE_SET.has(token)) return token;
  }
  // The nearest tone word standing just before it ("blue neon
  // sign", "warm candlelight"), within two tokens.
  const before = maskedLower.slice(0, start).trimEnd()
    .match(/([a-z']+)(?:[^a-z']+([a-z']+))?$/);
  if (before) {
    const adjacent = before[2] ?? before[1];
    if (TONE_SET.has(adjacent)) return adjacent;
    if (before[2] && TONE_SET.has(before[1]) &&
        MODIFIER_SET.has(before[2])) {
      return before[1];
    }
  }
  // A tone named by the verb right after it ("the sign glows
  // pink", "candlelight burns amber").
  const after = /^\s+([a-z']+)\s+([a-z']+)\b/
    .exec(maskedLower.slice(end));
  if (after && VERB_LEMMA_BY_FORM.has(after[1]) &&
      TONE_SET.has(after[2])) {
    return after[2];
  }
  // A tone opening a label's detail ("LIGHTING: cold blue
  // from the window") is the cue's written tone.
  if (phrase.endsWith(":") && after) {
    if (TONE_SET.has(after[1])) return after[1];
    if (TONE_SET.has(after[2])) return after[2];
  }
  return null;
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
  // Up to two tokens immediately before ("a dim, flickering
  // candlelight" — only tokens adjacent to the match are read,
  // and a tone word in between does not break adjacency).
  const adjacent = /([a-z']+(?:-[a-z']+)?)[^a-z']*$/.exec(
    maskedLower.slice(0, start).trimEnd());
  if (adjacent && MODIFIER_SET.has(adjacent[1])) {
    const earlier = /([a-z']+(?:-[a-z']+)?)[^a-z']+[a-z']+$/.exec(
      maskedLower.slice(0, start).trimEnd());
    if (earlier && MODIFIER_SET.has(earlier[1])) add(earlier[1]);
    add(adjacent[1]);
  }
  for (const word of entryModifiers ?? []) add(word);
  for (const token of evidence.toLowerCase()
    .match(/[a-z']+(?:-[a-z']+)?/g) ?? []) {
    if (MODIFIER_SET.has(token)) add(token);
  }
  // One adverb after the mention ("darkness falls slowly" is
  // read through its second token; "the light, suddenly,"
  // through its first).
  const afterTokens = maskedLower.slice(end)
    .match(/^\s+([a-z']+)(?:\s+([a-z']+))?\b/);
  if (afterTokens) {
    if (MODIFIER_SET.has(afterTokens[1])) {
      add(afterTokens[1]);
    } else if (afterTokens[2] && MODIFIER_SET.has(afterTokens[2]) &&
        VERB_LEMMA_BY_FORM.has(afterTokens[1])) {
      add(afterTokens[2]);
    }
  }
  return found;
}

function verbOf(evidence: string): string | null {
  const tokens = evidence.toLowerCase().match(/[a-z']+/g) ?? [];
  for (const token of tokens) {
    const lemma = VERB_LEMMA_BY_FORM.get(token);
    if (lemma) return lemma;
    if (BASE_FORM_VERBS.has(token)) return token;
  }
  return null;
}

export interface ClassifyScreenplayLightingTextOptions {
  /** Count bare light references (default true). */
  includeGenericLightMentions?: boolean;
  /** Element the text sits in; centred elements are
   *  declarations by placement. */
  elementType?: ScreenplayLightingScannedType;
}

/**
 * Lighting-language matches in one text, in span order. A match
 * overlapping a longer match is dropped: the longer phrase is
 * the one counted. Spans index into the supplied text.
 */
export function classifyScreenplayLightingText(
  text: string,
  options: ClassifyScreenplayLightingTextOptions = {},
): ScreenplayLightingMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  interface RawMatch {
    compiled: CompiledPhrase;
    start: number;
    end: number;
  }
  const all: RawMatch[] = [];
  for (const compiled of COMPILED_PHRASES) {
    if (compiled.entry.category === "light-mention" &&
        options.includeGenericLightMentions === false) {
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
      source: compiled.entry.source ?? null,
      tone: toneOf(lower, start, end, evidence, compiled.phrase),
      spatial: spatialOf(compiled.entry, lower, start, end),
      verb: verbOf(evidence),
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

export type ScreenplayLightingPlacement =
  | "prelude"
  | "scene-opening"
  | "within-scene"
  | "scene-closing"
  | "no-scenes";

export const SCREENPLAY_LIGHTING_PLACEMENTS: readonly
  ScreenplayLightingPlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scenes",
  ];

export interface ScreenplayLightingMention {
  /** 1-based position among lighting mentions. */
  position: number;
  elementIndex: number;
  elementType: ScreenplayLightingScannedType;
  category: ScreenplayLightingCategory;
  evidence: string;
  /** Span in the element text (start inclusive). */
  start: number;
  end: number;
  label: string | null;
  source: ScreenplayLightingSource | null;
  tone: string | null;
  spatial: ScreenplayLightingSpatial | null;
  verb: string | null;
  modifiers: string[];
  detail: string | null;
  casing: ScreenplayLightingCasing;
  form: ScreenplayLightingForm;
  startsElement: boolean;
  startsSentence: boolean;
  /** Scene the element sits in, or null in the prelude. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplayLightingPlacement;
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

export interface ScreenplayLightingSceneCoverage {
  sceneIndex: number;
  sceneNumber: string;
  heading: string;
  headingElement: number;
  mentions: number;
  /** Any written lighting cue in the scene. */
  hasLighting: boolean;
  declared: number;
  prose: number;
  /** Distinct values in first-written order. */
  categories: ScreenplayLightingCategory[];
  sources: ScreenplayLightingSource[];
  tones: string[];
  verbs: string[];
  details: string[];
  actionWords: number;
  /** Mentions per 100 action words; null with no action words. */
  mentionsPer100ActionWords: number | null;
  firstMentionElement: number | null;
  lastMentionElement: number | null;
  /** Lighting language in the scene's first / last printing
   *  element after the heading. */
  opensWithLighting: boolean;
  closesWithLighting: boolean;
  elementIndexes: number[];
}

export interface ScreenplayLightingCategoryRow {
  category: ScreenplayLightingCategory;
  label: string;
  count: number;
  shareOfMentions: number;
  declared: number;
  prose: number;
  scenes: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
}

export interface ScreenplayLightingCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayLightingDetailRow {
  /** Detail as first written. */
  detail: string;
  /** Case-folded grouping key. */
  key: string;
  count: number;
  shareOfDetails: number;
  categories: ScreenplayLightingCategory[];
  firstElementIndex: number;
  lastElementIndex: number;
}

export interface ScreenplayLightingGap {
  fromElementIndex: number;
  toElementIndex: number;
  /** Elements strictly between the two mentions. */
  elementsBetween: number;
  scenesCrossed: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplayLightingThird {
  third: 1 | 2 | 3;
  mentions: number;
  declared: number;
  prose: number;
  distinctCategories: number;
  distinctSources: number;
  scenesStarting: number;
  scenesWithLighting: number;
}

export type ScreenplayLightingObservationCode =
  | "empty-script"
  | "no-lighting-language"
  | "no-scenes"
  | "all-scenes-covered"
  | "no-scene-covered"
  | "long-uncovered-run"
  | "declared-only"
  | "prose-only"
  | "single-category"
  | "source-wording"
  | "tone-wording"
  | "details-named"
  | "multi-mention-elements"
  | "opening-lighting"
  | "closing-lighting"
  | "generic-mentions-only";

export interface ScreenplayLightingObservation {
  code: ScreenplayLightingObservationCode;
  message: string;
  /** Element or scene indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayLightingDepthSummary {
  elements: number;
  scenes: number;
  scannedElements: number;
  actionWords: number;
  mentions: number;
  distinctCategories: number;
  distinctSources: number;
  distinctTones: number;
  distinctSpatial: number;
  distinctVerbs: number;
  distinctDetails: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  genericMentions: number;
  labelNamed: number;
  sourceNamed: number;
  toneNamed: number;
  spatialNamed: number;
  verbNamed: number;
  modifierCarrying: number;
  detailNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithLighting: number;
  scenesWithoutLighting: number;
  /** scenesWithLighting / scenes; 0 when there are no scenes. */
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
  firstMentionCategory: ScreenplayLightingCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplayLightingCategory | null;
  lastMentionElement: number | null;
  /** Elements before the first / after the last mention. */
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplayLightingDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayLightingDepthSummary;
  mentions: ScreenplayLightingMention[];
  categoryRows: ScreenplayLightingCategoryRow[];
  sourceRows: Array<
    ScreenplayLightingCountRow<ScreenplayLightingSource>>;
  spatialRows: Array<
    ScreenplayLightingCountRow<ScreenplayLightingSpatial>>;
  toneRows: Array<ScreenplayLightingCountRow<string>>;
  labelRows: Array<ScreenplayLightingCountRow<string>>;
  verbRows: Array<ScreenplayLightingCountRow<string>>;
  modifierRows: Array<ScreenplayLightingCountRow<string>>;
  elementTypeRows: Array<
    ScreenplayLightingCountRow<ScreenplayLightingScannedType>>;
  formRows: Array<ScreenplayLightingCountRow<ScreenplayLightingForm>>;
  casingRows: Array<
    ScreenplayLightingCountRow<ScreenplayLightingCasing>>;
  placementRows: Array<
    ScreenplayLightingCountRow<ScreenplayLightingPlacement>>;
  detailRows: ScreenplayLightingDetailRow[];
  sceneCoverage: ScreenplayLightingSceneCoverage[];
  gaps: ScreenplayLightingGap[];
  thirds: ScreenplayLightingThird[];
  observations: ScreenplayLightingObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplayLightingCountRow<T>> {
  return order.map((value) => {
    const count = values.filter((entry) => entry === value).length;
    return { value, count, share: share(count, values.length) };
  });
}

/** Count rows for open vocabularies (labels, tones, verbs,
 *  modifiers): count descending, then name. Share is of the
 *  mentions carrying a value, stated in the method notes. */
function openCountRows(
  values: readonly string[],
): Array<ScreenplayLightingCountRow<string>> {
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

export function buildScreenplayLightingDepthReport(
  script: ScreenplayScript,
  options: ScreenplayLightingDepthOptions = {},
): ScreenplayLightingDepthReport {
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
    elementType: ScreenplayLightingScannedType;
    match: ScreenplayLightingMatch;
    mentionsInElement: number;
    indexInElement: number;
  }> = [];
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action" && element.type !== "centered") {
      return;
    }
    const matches = classifyScreenplayLightingText(element.text, {
      includeGenericLightMentions:
        resolved.includeGenericLightMentions,
      elementType: element.type,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplayLightingScannedType,
        match,
        mentionsInElement: matches.length,
        indexInElement,
      });
    });
  });

  const mentions: ScreenplayLightingMention[] = rawMentions.map(
    (raw, position) => {
      const scene = scan.elementScene[raw.elementIndex];
      const isFirstPrintingInScene = scene !== null &&
        scene.printingIndexes[0] === raw.elementIndex;
      const isLastPrintingInScene = scene !== null &&
        scene.printingIndexes[scene.printingIndexes.length - 1] ===
          raw.elementIndex;
      // A centred mention with only transitions or centred lines
      // printing after it in the scene sits in the scene's
      // closing tail ("BLACKOUT" before "THE END").
      const isClosingTail = scene !== null &&
        raw.elementType === "centered" &&
        scene.printingIndexes
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      let placement: ScreenplayLightingPlacement;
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
        source: raw.match.source,
        tone: raw.match.tone,
        spatial: raw.match.spatial,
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
        excerpt: screenplayLightingExcerpt(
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
  const sceneCoverage: ScreenplayLightingSceneCoverage[] =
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
        hasLighting: inScene.length > 0,
        declared: inScene.filter((m) => m.form === "declared").length,
        prose: inScene.filter((m) => m.form === "prose").length,
        categories: distinctInOrder(inScene.map((m) => m.category)),
        sources: distinctInOrder(
          inScene.flatMap((m) => (m.source ? [m.source] : []))),
        tones: distinctInOrder(
          inScene.flatMap((m) => (m.tone ? [m.tone] : []))),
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
        opensWithLighting: firstPrinting !== undefined &&
          inScene.some((m) => m.elementIndex === firstPrinting),
        closesWithLighting: inScene.some(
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
    currentRun = scene.hasLighting ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Rows ---------------------------------------------------------------------
  const categoryRows: ScreenplayLightingCategoryRow[] =
    SCREENPLAY_LIGHTING_CATEGORIES.map((category) => {
      const records = mentions.filter(
        (mention) => mention.category === category);
      const def = SCREENPLAY_LIGHTING_CATEGORY_DEFS.find(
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

  const detailMap = new Map<string, ScreenplayLightingDetailRow>();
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

  const gaps: ScreenplayLightingGap[] = [];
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

  const thirds: ScreenplayLightingThird[] = ([1, 2, 3] as const)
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
        distinctSources: new Set(
          records.flatMap((m) => (m.source ? [m.source] : []))).size,
        scenesStarting: scenesStarting.length,
        scenesWithLighting: scenesStarting.filter((scene) =>
          sceneCoverage[scene.sceneIndex - 1]?.hasLighting).length,
      };
    });

  // -- Summary --------------------------------------------------------------------
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const scenesWithLighting = sceneCoverage.filter(
    (scene) => scene.hasLighting).length;
  const elementMentionCounts = distinctInOrder(
    mentions.map((mention) => mention.elementIndex)).map(
    (elementIndex) => mentions.filter(
      (mention) => mention.elementIndex === elementIndex).length);
  const summary: ScreenplayLightingDepthSummary = {
    elements: elements.length,
    scenes: scan.scenes.length,
    scannedElements: scan.scannedElements,
    actionWords: scan.actionWords,
    mentions: mentions.length,
    distinctCategories: categoryRows.filter(
      (row) => row.count > 0).length,
    distinctSources: new Set(
      mentions.flatMap((m) => (m.source ? [m.source] : []))).size,
    distinctTones: new Set(
      mentions.flatMap((m) => (m.tone ? [m.tone] : []))).size,
    distinctSpatial: new Set(
      mentions.flatMap((m) => (m.spatial ? [m.spatial] : []))).size,
    distinctVerbs: new Set(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))).size,
    distinctDetails: detailRows.length,
    declared: mentions.filter((m) => m.form === "declared").length,
    prose: mentions.filter((m) => m.form === "prose").length,
    inAction: mentions.filter((m) => m.elementType === "action").length,
    inCentered: mentions.filter(
      (m) => m.elementType === "centered").length,
    genericMentions: mentions.filter(
      (m) => m.category === "light-mention").length,
    labelNamed: mentions.filter((m) => m.label !== null).length,
    sourceNamed: mentions.filter((m) => m.source !== null).length,
    toneNamed: mentions.filter((m) => m.tone !== null).length,
    spatialNamed: mentions.filter((m) => m.spatial !== null).length,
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
    scenesWithLighting,
    scenesWithoutLighting: scan.scenes.length - scenesWithLighting,
    sceneCoverage: share(scenesWithLighting, scan.scenes.length),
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
  const observations: ScreenplayLightingObservation[] = [];
  const observe = (
    code: ScreenplayLightingObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (mentions.length === 0) {
    observe("no-lighting-language",
      "No lighting language from the lexicon appears in the " +
        "action or centred elements.");
  }
  if (elements.length > 0 && scan.scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so mentions have no scene " +
        "coverage to sit in.",
      mentions.map((m) => m.elementIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithLighting === scan.scenes.length) {
    observe("all-scenes-covered",
      `All ${scan.scenes.length} scene(s) carry written ` +
        "lighting language.",
      sceneCoverage.map((scene) => scene.sceneIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithLighting === 0) {
    observe("no-scene-covered",
      "Lighting language appears only outside the scenes; no " +
        "scene carries any.",
      mentions.map((m) => m.elementIndex));
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scan.scenes.length > 0) {
    observe("long-uncovered-run",
      `The longest run of scenes with no written lighting ` +
        `language is ${longestUncoveredRun} scene(s).`,
      sceneCoverage.filter((scene) => !scene.hasLighting)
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
  if (summary.sourceNamed > 0) {
    observe("source-wording",
      `Source wording appears on ${summary.sourceNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctSources} source(s).`,
      mentions.filter((m) => m.source !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.source ? [m.source] : [])))
        .sort((a, b) => (SOURCE_ORDER.get(a) ?? 0) -
          (SOURCE_ORDER.get(b) ?? 0)));
  }
  if (summary.toneNamed > 0) {
    observe("tone-wording",
      `Tone wording appears on ${summary.toneNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctTones} tone(s).`,
      mentions.filter((m) => m.tone !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.tone ? [m.tone] : []))));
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
  if (openingScene?.opensWithLighting) {
    observe("opening-lighting",
      "The first scene opens with lighting language in its " +
        "first printing element.",
      [openingScene.firstMentionElement ?? openingScene.headingElement],
      [openingScene.heading]);
  }
  const closingScene = sceneCoverage[sceneCoverage.length - 1];
  if (closingScene?.closesWithLighting) {
    observe("closing-lighting",
      "The last scene closes with lighting language in its " +
        "last printing element.",
      [closingScene.lastMentionElement ?? closingScene.headingElement],
      [closingScene.heading]);
  }
  if (mentions.length > 0 &&
      summary.genericMentions === mentions.length) {
    observe("generic-mentions-only",
      "Every mention is a bare light reference; no source, " +
        "shadow, darkness, or cue is named.",
      mentions.map((m) => m.elementIndex));
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    categoryRows,
    sourceRows: countRows(
      mentions.flatMap((m) => (m.source ? [m.source] : [])),
      SCREENPLAY_LIGHTING_SOURCES),
    spatialRows: countRows(
      mentions.flatMap((m) => (m.spatial ? [m.spatial] : [])),
      SCREENPLAY_LIGHTING_SPATIAL),
    toneRows: openCountRows(
      mentions.flatMap((m) => (m.tone ? [m.tone] : []))),
    labelRows: openCountRows(
      mentions.flatMap((m) => (m.label ? [m.label] : []))),
    verbRows: openCountRows(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))),
    modifierRows: openCountRows(
      mentions.flatMap((m) => m.modifiers)),
    elementTypeRows: countRows(
      mentions.map((m) => m.elementType),
      SCREENPLAY_LIGHTING_SCANNED_TYPES as readonly
        ScreenplayLightingScannedType[]),
    formRows: countRows(
      mentions.map((m) => m.form),
      ["declared", "prose"] as const),
    casingRows: countRows(
      mentions.map((m) => m.casing),
      ["uppercase", "lowercase", "capitalised", "mixed",
        "no-letters"] as const),
    placementRows: countRows(
      mentions.map((m) => m.placement),
      SCREENPLAY_LIGHTING_PLACEMENTS),
    detailRows,
    sceneCoverage,
    gaps,
    thirds,
    observations,
    method: [
      "Only action and centred elements are scanned, with the " +
        "fixed phrase lexicon exported in " +
        "SCREENPLAY_LIGHTING_PHRASES; dialogue, lyrics, " +
        "character, parenthetical, scene-heading, transition, " +
        "note, boneyard, section, and synopsis elements are " +
        "never scanned, so a slugline time qualifier and a " +
        "fade written as a transition are not lighting mentions " +
        "here. A longer phrase wins over an overlapping shorter " +
        "one, so each span of lighting language counts once, in " +
        "one category, with label / source / tone / spatial / " +
        "verb / modifiers / detail as separate fields.",
      "Ambiguous bare words are fenced: \"light\" as an " +
        "adjective or verb (\"light rain\", \"she lights a " +
        "cigarette\") names no generic mention, \"dark\" counts " +
        "only in darkness wording (\"dark hair\" is not " +
        "darkness), bare \"dawn\" counts only in lowercase prose " +
        "(a character named Dawn is capitalised), a bare " +
        "\"neon\" before clothing or colour nouns is a colour, " +
        "\"shadow\" before a pronoun object is the verb, \"eyes " +
        "flicker\" is not a lighting flicker, a window \"shade\" " +
        "counts only in shade wording, \"screen\" counts only " +
        "in screen-light wording, and bare labels count only " +
        "in uppercase, a declared \"BLACKOUT\" only as a " +
        "declaration. The lexicon reads the words on the page, " +
        "not the intent behind them.",
      "Form is a surface shape: declared means uppercase, " +
        "element- or sentence-opening, or written in a centred " +
        "element; prose means the mention sits inside an action " +
        "sentence. Placement reads the scene the element sits " +
        "in: prelude before the first heading, scene-opening " +
        "for a scene's first printing element after its " +
        "heading, scene-closing for its last or for a centred " +
        "mention in its closing tail, within-scene otherwise.",
      resolved.includeGenericLightMentions
        ? "Bare light references (\"the light\", \"a light in " +
          "the window\", \"light falls\") count as the " +
          "light-mention category, apart from named sources, " +
          "shadow, and darkness."
        : "Bare light references were not counted in this " +
          "report; only named sources, shadow, darkness, and " +
          "declared cues.",
      "Source, spatial, casing, form, element-type, and " +
        "placement row shares are of the mentions carrying that " +
        "field where the field is optional, and of all mentions " +
        "where it is not; label, tone, verb, and modifier row " +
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

/** Every lighting mention, classified and placed, in order. */
export function extractScreenplayLightingCues(
  script: ScreenplayScript,
  options: ScreenplayLightingDepthOptions = {},
): ScreenplayLightingMention[] {
  return buildScreenplayLightingDepthReport(script, options).mentions;
}

/** Per-scene lighting coverage, in scene order. */
export function extractScreenplayLightingSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplayLightingDepthOptions = {},
): ScreenplayLightingSceneCoverage[] {
  return buildScreenplayLightingDepthReport(script, options).sceneCoverage;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayLightingDepthOptions {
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
export function renderScreenplayLightingDepthReport(
  report: ScreenplayLightingDepthReport,
  options: RenderScreenplayLightingDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Lighting depth — the lighting language on the page");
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
      `${summary.inCentered} · Generic light references: ` +
      `${summary.genericMentions}`,
  );
  lines.push(
    `Scenes with lighting language: ` +
      `${summary.scenesWithLighting} of ${summary.scenes} ` +
      `(${percent(summary.sceneCoverage)}) · Longest uncovered ` +
      `run: ${summary.longestUncoveredRun} · Distinct ` +
      `categories: ${summary.distinctCategories} · Sources: ` +
      `${summary.distinctSources} · Tones: ` +
      `${summary.distinctTones} · Verbs: ${summary.distinctVerbs}`,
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
    rows: Array<ScreenplayLightingCountRow<string>>,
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
  wording("Source wording", report.sourceRows);
  wording("Tone wording", report.toneRows);
  wording("Spatial wording", report.spatialRows);
  wording("Cue labels", report.labelRows);
  wording("Light verbs", report.verbRows);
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
            `${scene.opensWithLighting ? "yes" : "no"} | ` +
            `${scene.closesWithLighting ? "yes" : "no"} |`,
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
      lines.push("No lighting language in the scanned elements.");
    } else {
      lines.push(
        "| # | Element | Evidence | Category | Source | Tone | Spatial | Verb | Detail | Form | Scene | Placement | Page est. |",
      );
      lines.push(
        "| ---: | ---: | --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- | ---: |");
      const maxMentions = options.maxMentions ?? report.mentions.length;
      const shown = report.mentions.slice(0, Math.max(0, maxMentions));
      for (const mention of shown) {
        lines.push(
          `| ${mention.position} | ${mention.elementIndex} | ` +
            `${cell(mention.evidence)} | ${mention.category} | ` +
            `${mention.source ?? "—"} | ${mention.tone ?? "—"} | ` +
            `${mention.spatial ?? "—"} | ${mention.verb ?? "—"} | ` +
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
    "| Third | Mentions | Declared | Prose | Categories | Sources | Scenes starting | With lighting |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.mentions} | ${third.declared} | ` +
        `${third.prose} | ${third.distinctCategories} | ` +
        `${third.distinctSources} | ${third.scenesStarting} | ` +
        `${third.scenesWithLighting} |`,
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
