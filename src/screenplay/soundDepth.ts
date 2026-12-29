// VersoPad screenplay sound-design depth (wave 27 / lane 5) —
// a descriptive map of the sound language the page declares:
// the cues written into action and centred elements ("SFX: a
// distant siren", "MUSIC CUE - the harbor theme", "NEEDLE DROP:
// 'Blue Suede'", "dead silence", "a voice from off-screen",
// "the music fades out", "room tone"), the category and label
// each cue carries, the source and spatial wording around it
// (diegetic / non-diegetic / source / score; off-screen /
// overhead / outside), the detail named after its colon, dash,
// or "of", and where the cues fall — by element, scene, page
// estimate, and script third — including which scenes carry no
// written sound cue at all.
//
// This is the sound companion to the neighbouring lenses, and
// reads a different thing from each: cameraDepth reads the
// camera words in action, transition, and centred elements (a
// "WHIP PAN TO:" is a pan there and nothing here), and
// transitionDepth classifies transition elements by their join
// head (a "SMASH CUT TO:" is a join there; transitions are not
// scanned here at all, so an audio fade written as a transition
// is transitionDepth's reading, while "the music fades out"
// written in action is this module's). This module reads the
// sound words themselves, in action and centred elements only:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (sfx / sound-cue / music-cue /
//      needle-drop / score / source-music / stinger / ambience /
//      off-screen-sound / silence / dropout / audio-fade /
//      swell / sound-treatment / written-sound / sound-mention),
//      kept exactly as written with its span, casing, and
//      whether it is written as a declaration (uppercase,
//      element- or sentence-opening, or in a centred element)
//      or as prose inside an action sentence.
//   2. Cue wording — the label the cue is written under (SFX,
//      MUSIC CUE, SOUND, SONG, SCORE, ambience …), the source
//      wording it names, the spatial wording in or just after
//      it, the sound verb in lemma form ("fades" / "fading" →
//      "fade"), acoustic modifiers standing next to it ("loud",
//      "muffled", "distant"), and the detail named after a
//      colon, dash, quotation, or "of" when one is written,
//      kept as written ("a distant siren").
//   3. Placement and frequency — counts and shares by category,
//      label, source, spatial wording, verb, modifier, element
//      type, form, and casing; position by element, scene, page
//      estimate, and script third; gaps between mentions in
//      elements, scenes, and estimated pages; density per scene,
//      page, hundred elements, and hundred action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / labels / sources, declared-vs-prose
//      split, and whether sound language opens or closes the
//      scene; the share of scenes carrying any written sound
//      cue and the longest run of scenes carrying none.
//
// Descriptive only, throughout: a category is a surface shape of
// the words on the page, never a claim about what a cue does or
// whether it should be there. A script that declares a cue in
// every paragraph and a script with no sound language at all
// are reported in the same neutral terms. Nothing here scores,
// grades, ranks, or advises, and no density, gap, or coverage
// figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model and
// its pagination estimate. No mutation of the input script.
// Dialogue, lyrics, character, parenthetical, scene-heading,
// transition, note, boneyard, section, and synopsis elements
// are never scanned: sound words there are something a
// character says, a slugline qualifier, a join, or text that
// does not print. Phrase matching strips inline [[notes]] and
// Fountain emphasis markers (they do not print); masking
// replaces them with spaces so match spans still index into the
// original text. The lexicon is a fixed surface list, exported
// so the classification reproduces: it reads the words, not the
// intent, so a bare "off-screen" is kept out of mid-sentence
// prose (where it usually directs a look) while an idiom that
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

export interface ScreenplaySoundDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare sound references ("we hear", "the sound of",
   *  "is heard") that name no cue kind, as the sound-mention
   *  category (default true). Turning this off reports only
   *  named cues, silence, and written sounds. */
  includeGenericSoundMentions?: boolean;
  /** Run length of consecutive scenes with no written sound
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
  includeGenericSoundMentions: boolean;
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
  options: ScreenplaySoundDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericSoundMentions:
      options.includeGenericSoundMentions !== false,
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
export function screenplaySoundExcerpt(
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

/** The element types scanned for sound language. Transitions
 *  are transitionDepth's reading and are never scanned here. */
export const SCREENPLAY_SOUND_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "centered"];

export type ScreenplaySoundScannedType = "action" | "centered";

// ---------------------------------------------------------------------------
// Sound taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Declared cue
 *  kinds first, then placement and absence wording, then the
 *  level moves a cue can be written with, then treatment,
 *  written onomatopoeia, and the generic sound reference. A
 *  mention has exactly one category — the longest phrase that
 *  matches — and carries label / source / spatial / verb /
 *  detail as separate fields, so "NEEDLE DROP: 'Blue Suede'" is
 *  one needle-drop mention with a quoted detail, not two. */
export const SCREENPLAY_SOUND_CATEGORIES = [
  "sfx",
  "sound-cue",
  "music-cue",
  "needle-drop",
  "score",
  "source-music",
  "stinger",
  "ambience",
  "off-screen-sound",
  "silence",
  "dropout",
  "audio-fade",
  "swell",
  "sound-treatment",
  "written-sound",
  "sound-mention",
] as const;
export type ScreenplaySoundCategory =
  (typeof SCREENPLAY_SOUND_CATEGORIES)[number];

export interface ScreenplaySoundCategoryDef {
  category: ScreenplaySoundCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_SOUND_CATEGORY_DEFS:
  readonly ScreenplaySoundCategoryDef[] = [
    { category: "sfx", label: "SFX / sound effect",
      description: "\"SFX: a distant siren\", \"sound effect\", " +
        "\"SOUND FX\".",
      examples: ["SFX: a distant siren", "sound effect"] },
    { category: "sound-cue", label: "Sound cue",
      description: "\"SOUND CUE\", \"AUDIO CUE\", \"SOUND: rain " +
        "on tin\".",
      examples: ["SOUND CUE", "AUDIO CUE", "SOUND: rain on tin"] },
    { category: "music-cue", label: "Music cue",
      description: "\"MUSIC CUE - the harbor theme\", \"cue the " +
        "music\", \"music kicks in\".",
      examples: ["MUSIC CUE - the harbor theme", "music kicks in"] },
    { category: "needle-drop", label: "Needle drop",
      description: "\"NEEDLE DROP\", \"drops the needle\", " +
        "\"record scratch\", kept as written.",
      examples: ["NEEDLE DROP", "drops the needle", "record scratch"] },
    { category: "score", label: "Score / underscore",
      description: "\"SCORE:\", \"film score\", \"underscore\".",
      examples: ["SCORE:", "film score", "underscore"] },
    { category: "source-music", label: "Source music / song",
      description: "\"source music\", \"SONG:\", \"a song " +
        "plays\", \"music from the radio\".",
      examples: ["source music", "SONG:", "a song plays"] },
    { category: "stinger", label: "Stinger",
      description: "\"STINGER\", \"musical sting\".",
      examples: ["STINGER", "musical sting"] },
    { category: "ambience", label: "Ambience / room tone",
      description: "\"ambience\", \"room tone\", \"ambient " +
        "noise\", \"walla\".",
      examples: ["ambience", "room tone", "walla"] },
    { category: "off-screen-sound", label: "Off-screen sound",
      description: "\"off-screen sound\", \"a voice from " +
        "off-screen\", \"O.S.\".",
      examples: ["off-screen sound", "from off-screen"] },
    { category: "silence", label: "Silence",
      description: "\"dead silence\", \"silence falls\", \"beat " +
        "of silence\", \"no sound\".",
      examples: ["dead silence", "silence falls", "no sound"] },
    { category: "dropout", label: "Sound dropout",
      description: "\"the music cuts out\", \"sound drops " +
        "out\", \"audio dropout\".",
      examples: ["music cuts out", "sound drops out"] },
    { category: "audio-fade", label: "Audio fade",
      description: "\"music fades out\", \"fade in the music\", " +
        "\"music crossfades\".",
      examples: ["music fades out", "fade in the music"] },
    { category: "swell", label: "Swell / crescendo",
      description: "\"music swells\", \"swell of music\", " +
        "\"crescendo\".",
      examples: ["music swells", "crescendo"] },
    { category: "sound-treatment", label: "Sound treatment",
      description: "\"muffled voice\", \"voice echoes\", " +
        "\"distorted audio\", \"reverb\".",
      examples: ["muffled voice", "voice echoes", "reverb"] },
    { category: "written-sound", label: "Written sound",
      description: "Onomatopoeia as written: \"BANG!\", " +
        "\"CRASH\", \"thud!\".",
      examples: ["BANG!", "CRASH", "thud!"] },
    { category: "sound-mention", label: "Sound mention",
      description: "A bare sound reference naming no cue kind: " +
        "\"we hear\", \"the sound of\", \"is heard\".",
      examples: ["we hear", "the sound of", "is heard"] },
  ];

/** Source wording a mention can carry, as written. "source" is
 *  the source-music wording ("source music", a song from the
 *  radio); "score" is the composed-score wording. A mention
 *  records a source only when its phrase names one. */
export const SCREENPLAY_SOUND_SOURCES = [
  "diegetic",
  "non-diegetic",
  "source",
  "score",
] as const;
export type ScreenplaySoundSource =
  (typeof SCREENPLAY_SOUND_SOURCES)[number];

/** Spatial wording read in a mention or in the words just after
 *  it in the same clause ("SFX: a siren off-screen", "music
 *  from outside"). */
export const SCREENPLAY_SOUND_SPATIAL = [
  "off-screen",
  "on-screen",
  "overhead",
  "behind",
  "outside",
  "inside",
  "above",
  "below",
  "nearby",
] as const;
export type ScreenplaySoundSpatial =
  (typeof SCREENPLAY_SOUND_SPATIAL)[number];

/** Acoustic words read as modifiers when they stand next to a
 *  mention ("a loud SFX", "music fades slowly", "dead
 *  silence"). */
export const SCREENPLAY_SOUND_MODIFIERS: readonly string[] = [
  "loud", "loudly", "faint", "faintly", "distant", "distantly",
  "muffled", "distorted", "echoing", "reverberating", "soft",
  "softly", "quiet", "quietly", "deafening", "thunderous",
  "booming", "piercing", "shrill", "rumbling", "crackling",
  "humming", "buzzing", "wailing", "screeching", "deep", "low",
  "high", "high-pitched", "low-pitched", "sharp", "sudden",
  "suddenly", "slow", "slowly", "gradual", "gradually",
  "swelling", "rising", "fading", "tinny", "underwater",
  "crisp", "harsh", "gentle", "gently", "dead", "complete",
  "total", "absolute", "brief", "long",
];

const MODIFIER_SET = new Set(SCREENPLAY_SOUND_MODIFIERS);

/** Sound verbs by lemma, with the written forms read as each.
 *  A mention's verb is the lemma of the verb form inside its
 *  evidence, when one is there; label declarations ("MUSIC
 *  CUE", "NEEDLE DROP") carry none. */
export const SCREENPLAY_SOUND_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "fade", forms: ["fades", "faded", "fading"] },
  { lemma: "swell", forms: ["swells", "swelled", "swelling"] },
  { lemma: "build", forms: ["builds", "built", "building"] },
  { lemma: "cut", forms: ["cuts", "cutting"] },
  { lemma: "drop", forms: ["drops", "dropped", "dropping"] },
  { lemma: "kick", forms: ["kicks", "kicked", "kicking"] },
  { lemma: "play", forms: ["plays", "played", "playing"] },
  { lemma: "begin", forms: ["begins", "began", "beginning"] },
  { lemma: "start", forms: ["starts", "started", "starting"] },
  { lemma: "enter", forms: ["enters", "entered", "entering"] },
  { lemma: "stop", forms: ["stops", "stopped", "stopping"] },
  { lemma: "fall", forms: ["falls", "fell", "falling"] },
  { lemma: "descend", forms: ["descends", "descended", "descending"] },
  { lemma: "echo", forms: ["echoes", "echoed", "echoing"] },
  { lemma: "reverberate", forms: ["reverberates", "reverberated",
    "reverberating"] },
  { lemma: "ring", forms: ["rings", "rang", "ringing"] },
  { lemma: "hum", forms: ["hums", "hummed", "humming"] },
  { lemma: "buzz", forms: ["buzzes", "buzzed", "buzzing"] },
  { lemma: "blare", forms: ["blares", "blared", "blaring"] },
  { lemma: "wail", forms: ["wails", "wailed", "wailing"] },
  { lemma: "screech", forms: ["screeches", "screeched", "screeching"] },
  { lemma: "roar", forms: ["roars", "roared", "roaring"] },
  { lemma: "crossfade", forms: ["crossfades", "crossfaded",
    "crossfading"] },
  { lemma: "rise", forms: ["rises", "rose", "rising"] },
  { lemma: "vanish", forms: ["vanishes", "vanished", "vanishing"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
for (const verbEntry of SCREENPLAY_SOUND_VERBS) {
  for (const form of verbEntry.forms) {
    VERB_LEMMA_BY_FORM.set(form, verbEntry.lemma);
  }
}

/** Lemmas also read in base form inside curated phrases
 *  ("fade in the music", "swell of music"). Base "drop" and
 *  "cut" are excluded: in "NEEDLE DROP" and "sound cut" they
 *  are the declaration's noun, not a verb. */
const BASE_FORM_VERBS = new Set(["fade", "swell", "crossfade"]);

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplaySoundPhraseEntry {
  category: ScreenplaySoundCategory;
  phrases: readonly string[];
  /** Cue label the phrase is written under ("sfx", "music
   *  cue", "song"), when it is a label. */
  label?: string;
  /** Source wording the phrase itself names, when it names one. */
  source?: ScreenplaySoundSource;
  /** Spatial wording built into the phrase ("off-screen
   *  sound" → "off-screen"). */
  spatial?: ScreenplaySoundSpatial;
  /** Modifiers built into the phrase. */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (bare labels and abbreviations: "MUSIC", "SFX", "O.S.",
   *  a bare written sound: "CRASH"). */
  uppercaseOnly?: boolean;
  /** Match only when written as a declaration: uppercase, or
   *  capitalised at the start of the element or a sentence
   *  (bare "off-screen", "sting"). */
  declaredOnly?: boolean;
}

function entry(
  category: ScreenplaySoundCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplaySoundPhraseEntry> = {},
): ScreenplaySoundPhraseEntry {
  return { category, phrases, ...extra };
}

/** Subjects a level move can be written with ("music fades
 *  out", "sound drops out", "score swells"). */
const SOUND_SUBJECTS = [
  "music", "sound", "song", "score", "audio", "ambience",
] as const;

function subjectPhrases(tails: readonly string[]): string[] {
  return SOUND_SUBJECTS.flatMap((subject) =>
    tails.map((tail) => `${subject} ${tail}`));
}

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter
 *  ones, so "MUSIC CUE" counts once as a music cue (not as a
 *  bare "MUSIC"), "dead silence" once as silence, and
 *  "off-screen sound" once as off-screen sound. Ambiguous bare
 *  words are fenced: bare labels ("MUSIC", "SONG", "SCORE",
 *  "SFX") and bare written sounds ("CRASH") count only in
 *  uppercase, a bare "off-screen" only as a declaration (in
 *  mid-sentence prose it usually directs a look, which is
 *  cameraDepth's reading), and level moves need their sound
 *  subject ("music cuts out", never a bare "cuts out"). */
export const SCREENPLAY_SOUND_PHRASES:
  readonly ScreenplaySoundPhraseEntry[] = [
    // -- Declared cue kinds ----------------------------------------------------
    entry("sfx", ["sfx:", "sfx -"], { label: "sfx" }),
    entry("sfx", ["sound effect", "sound effects", "sound-effect",
      "sound-effects"], { label: "sound effect" }),
    entry("sfx", ["sound fx", "sound f/x"], { label: "sound fx" }),
    entry("sfx", ["sfx"], { label: "sfx", uppercaseOnly: true }),
    entry("sound-cue", ["sound cue:", "sound cue"],
      { label: "sound cue" }),
    entry("sound-cue", ["audio cue:", "audio cue"],
      { label: "audio cue" }),
    entry("sound-cue", ["sound design"], { label: "sound design" }),
    entry("sound-cue", ["sound:"], { label: "sound" }),
    entry("sound-cue", ["audio:"], { label: "audio" }),
    entry("music-cue", ["music cue:", "music cue", "cue the music"],
      { label: "music cue" }),
    entry("music-cue", ["music:"],
      { label: "music" }),
    entry("music-cue", [
      "music begins", "music starts", "music kicks in",
      "music enters", "music plays",
    ]),
    entry("music-cue", ["non-diegetic music", "nondiegetic music",
      "non diegetic music"], { source: "non-diegetic" }),
    entry("music-cue", ["music"],
      { label: "music", uppercaseOnly: true }),
    entry("needle-drop", [
      "needle drop", "needle-drop", "needle drops",
      "drop the needle", "drops the needle",
      "needle hits the record", "needle on the record",
      "record scratch", "needle scratch",
    ]),
    entry("score", ["score cue:", "score cue", "score:"],
      { label: "score", source: "score" }),
    entry("score", ["film score", "musical score", "the score"],
      { source: "score" }),
    entry("score", ["musical underscore", "underscore"],
      { label: "underscore", source: "score" }),
    entry("score", ["score"],
      { label: "score", source: "score", uppercaseOnly: true }),
    entry("source-music", ["source music"],
      { label: "source music", source: "source" }),
    entry("source-music", ["diegetic music", "diegetic song"],
      { source: "diegetic" }),
    entry("source-music", ["song cue:", "song cue", "song:"],
      { label: "song", source: "source" }),
    entry("source-music", [
      "a song plays", "the song plays", "song begins",
      "song kicks in", "radio plays", "jukebox plays",
      "music from the radio", "music from the jukebox",
      "music from the speakers",
    ], { source: "source" }),
    entry("source-music", ["song"],
      { label: "song", source: "source", uppercaseOnly: true }),
    entry("stinger", ["musical sting", "music sting", "sting cue",
      "stinger"], { label: "stinger" }),
    entry("stinger", ["sting"],
      { label: "sting", declaredOnly: true }),
    entry("ambience", ["ambience:", "ambience", "ambience track"],
      { label: "ambience" }),
    entry("ambience", [
      "ambient sound", "ambient sounds", "ambient noise",
      "ambient music", "ambient track",
    ], { label: "ambient" }),
    entry("ambience", ["room tone"], { label: "room tone" }),
    entry("ambience", ["soundscape"], { label: "soundscape" }),
    entry("ambience", [
      "background sound", "background sounds", "background noise",
      "background music",
    ], { label: "background" }),
    entry("ambience", ["walla"], { label: "walla" }),
    entry("ambience", ["atmosphere track", "wild track"],
      { label: "atmosphere track" }),

    // -- Placement and absence ---------------------------------------------------
    entry("off-screen-sound", [
      "off-screen sound", "offscreen sound", "off screen sound",
      "sound off-screen", "off-screen noise", "off-screen voice",
      "off-screen music", "off-screen audio", "off-screen:",
      "from off-screen", "from offscreen",
    ], { spatial: "off-screen" }),
    entry("off-screen-sound", ["o.s."],
      { label: "o.s.", spatial: "off-screen", uppercaseOnly: true }),
    entry("off-screen-sound", ["off-screen", "offscreen",
      "off screen"], { spatial: "off-screen", declaredOnly: true }),
    entry("silence", [
      "dead silence", "complete silence", "total silence",
      "absolute silence", "long silence", "brief silence",
      "sudden silence", "silence falls", "silence descends",
      "beat of silence", "moment of silence", "silence",
      "goes silent", "falls silent", "grows silent",
      "dead silent", "no sound", "soundless",
    ]),

    // -- Level moves ---------------------------------------------------------------
    entry("dropout", subjectPhrases([
      "cuts out", "drops out", "drops away", "cuts off",
    ])),
    entry("dropout", ["all sound cuts", "all sound stops",
      "audio dropout", "sound dropout"]),
    entry("audio-fade", subjectPhrases([
      "fades in", "fades out", "fades up", "fades down",
      "fades away", "crossfades",
    ])),
    entry("audio-fade", [
      "fade in the music", "fade out the music",
      "fade up the music", "fade down the music",
      "fade in the sound", "fade out the sound",
      "music fade", "sound fade", "audio crossfade",
      "crossfade",
    ]),
    entry("swell", subjectPhrases(["swells", "builds"])),
    entry("swell", [
      "swell of music", "swell of sound", "musical swell",
      "builds to a crescendo", "crescendo",
    ]),

    // -- Treatment -------------------------------------------------------------------
    entry("sound-treatment", [
      "voice echoes", "sound echoes", "music echoes",
      "echoing voice", "echoing sound", "reverberates",
      "reverberation", "reverb",
      "muffled sound", "muffled voice", "muffled music",
      "muffled audio", "distorted sound", "distorted voice",
      "distorted audio", "distorted music",
      "underwater sound", "tinny sound", "tinny music",
    ]),

    // -- Written sound ------------------------------------------------------------------
    entry("written-sound", [
      "bang!", "boom!", "crash!", "clang!", "thud!", "screech!",
      "slam!", "pop!", "hiss!", "roar!", "shriek!", "wail!",
      "buzz!", "ring!",
    ]),
    entry("written-sound", [
      "bang", "boom", "crash", "clang", "thud", "screech",
      "slam", "pop", "hiss", "roar", "shriek", "wail", "buzz",
    ], { uppercaseOnly: true }),

    // -- Generic sound reference ---------------------------------------------------------
    entry("sound-mention", [
      "we can hear", "we hear", "can be heard", "could be heard",
      "is heard", "the sound of", "a sound of", "sound of",
      "sounds of", "noise of", "the sound", "a sound", "audible",
    ]),
  ];

interface CompiledPhrase {
  entry: ScreenplaySoundPhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: readonly CompiledPhrase[] =
  SCREENPLAY_SOUND_PHRASES.flatMap((phraseEntry, entryIndex) =>
    phraseEntry.phrases.map((phrase, phraseIndex) => ({
      entry: phraseEntry,
      phrase,
      order: entryIndex * 1000 + phraseIndex,
      pattern: new RegExp(
        `(?<![a-z0-9'])` +
          escapeRegExp(phrase)
            .replace(/ /g, "\\s+")
            .replace(/-/g, "[-\\s]+") +
          `(?![a-z0-9'])`,
        "g",
      ),
    })),
  );

const CATEGORY_ORDER = new Map<string, number>(
  SCREENPLAY_SOUND_CATEGORIES.map((category, index) => [category, index]),
);

// ---------------------------------------------------------------------------
// Mention classification in one text
// ---------------------------------------------------------------------------

export type ScreenplaySoundCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

/** How the mention is written: a declaration (uppercase,
 *  element- or sentence-opening, or in a centred element) or
 *  prose inside an action sentence. A surface shape of the
 *  writing, not a verdict on either. */
export type ScreenplaySoundForm = "declared" | "prose";

export interface ScreenplaySoundMatch {
  category: ScreenplaySoundCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
  /** Cue label the mention is written under ("sfx", "music
   *  cue", "song"), or null when the phrase is not a label. */
  label: string | null;
  /** Source wording the phrase names, or null. */
  source: ScreenplaySoundSource | null;
  /** Spatial wording in the phrase or in the words just after
   *  it in the same clause, or null. */
  spatial: ScreenplaySoundSpatial | null;
  /** Sound verb in lemma form, when the evidence carries a
   *  verb form ("music fades out" → "fade", "silence falls" →
   *  "fall"). Label declarations ("MUSIC CUE") carry none. */
  verb: string | null;
  /** Acoustic modifiers standing next to the mention, in
   *  written order. */
  modifiers: string[];
  /** Detail named after the mention ("a distant siren" in
   *  "SFX: a distant siren", the quoted title in "NEEDLE DROP:
   *  'Blue Suede'"), as written, or null when none is named in
   *  the same clause. */
  detail: string | null;
  casing: ScreenplaySoundCasing;
  form: ScreenplaySoundForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

function casingOf(text: string): ScreenplaySoundCasing {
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
  // A quoted title straight after the cue ("NEEDLE DROP 'Blue
  // Suede'", "MUSIC CUE: 'Harbor Theme'") is the detail, kept
  // with its quotes as written.
  const quoted = /^\s*[:\-—]?\s*(["“][^"”\n]+["”])/.exec(rest);
  if (quoted) {
    const at = end + quoted[0].length - quoted[1].length;
    return text.slice(at, at + quoted[1].length)
      .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
      .replace(/\s+/g, " ")
      .trim() || quoted[1];
  }
  let capture: string | null = null;
  let captureOffset = 0;
  if (phrase.endsWith(":")) {
    // The label carries its colon ("SFX: a distant siren"):
    // the detail follows directly.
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
  spatial: ScreenplaySoundSpatial;
}> = [
  { pattern: /\boff[-\s]screen\b|\boffscreen\b/, spatial: "off-screen" },
  { pattern: /\bon[-\s]screen\b|\bonscreen\b/, spatial: "on-screen" },
  { pattern: /\boverhead\b/, spatial: "overhead" },
  { pattern: /\bbehind\b/, spatial: "behind" },
  { pattern: /\boutside\b/, spatial: "outside" },
  { pattern: /\binside\b/, spatial: "inside" },
  { pattern: /\babove\b/, spatial: "above" },
  { pattern: /\bbelow\b/, spatial: "below" },
  { pattern: /\bnearby\b/, spatial: "nearby" },
];

function spatialOf(
  phraseEntry: ScreenplaySoundPhraseEntry,
  maskedLower: string,
  start: number,
  end: number,
): ScreenplaySoundSpatial | null {
  if (phraseEntry.spatial) return phraseEntry.spatial;
  const evidence = maskedLower.slice(start, end);
  for (const { pattern, spatial } of SPATIAL_WORDS) {
    if (pattern.test(evidence)) return spatial;
  }
  // The words just after the mention in the same clause, up to
  // six tokens ("SFX: a siren off-screen", "music from
  // outside the door").
  const clause = maskedLower.slice(end).split(/[.,;:!?()\n]/)[0];
  const tokens = clause.match(/[a-z']+(?:-[a-z']+)?/g) ?? [];
  const window = tokens.slice(0, 6).join(" ");
  let best: { spatial: ScreenplaySoundSpatial; at: number } | null =
    null;
  for (const { pattern, spatial } of SPATIAL_WORDS) {
    const found = pattern.exec(window);
    if (found && (best === null || found.index < best.at)) {
      best = { spatial, at: found.index };
    }
  }
  return best?.spatial ?? null;
}

function sourceOf(
  phraseEntry: ScreenplaySoundPhraseEntry,
  evidence: string,
): ScreenplaySoundSource | null {
  if (phraseEntry.source) return phraseEntry.source;
  const lower = evidence.toLowerCase();
  if (/\bnon[-\s]?diegetic\b/.test(lower)) return "non-diegetic";
  if (/\bdiegetic\b/.test(lower)) return "diegetic";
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
  // Up to two tokens immediately before ("a loud, distant SFX"
  // — only tokens adjacent to the match are read).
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
  // One adverb after the mention ("music fades out slowly" is
  // read through its second token; "silence, suddenly" through
  // its first).
  const afterTokens = maskedLower.slice(end)
    .match(/^\s+([a-z']+)(?:\s+([a-z']+))?\b/);
  if (afterTokens) {
    if (MODIFIER_SET.has(afterTokens[1])) {
      add(afterTokens[1]);
    } else if (afterTokens[2] && MODIFIER_SET.has(afterTokens[2]) &&
        ["in", "out", "up", "down", "away", "off"].includes(
          afterTokens[1])) {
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

export interface ClassifyScreenplaySoundTextOptions {
  /** Count bare sound references (default true). */
  includeGenericSoundMentions?: boolean;
  /** Element the text sits in; centred elements are
   *  declarations by placement. */
  elementType?: ScreenplaySoundScannedType;
}

/**
 * Sound-language matches in one text, in span order. A match
 * overlapping a longer match is dropped: the longer phrase is
 * the one counted. Spans index into the supplied text.
 */
export function classifyScreenplaySoundText(
  text: string,
  options: ClassifyScreenplaySoundTextOptions = {},
): ScreenplaySoundMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  interface RawMatch {
    compiled: CompiledPhrase;
    start: number;
    end: number;
  }
  const all: RawMatch[] = [];
  for (const compiled of COMPILED_PHRASES) {
    if (compiled.entry.category === "sound-mention" &&
        options.includeGenericSoundMentions === false) {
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
      const fencedOut =
        (compiled.entry.uppercaseOnly && casing !== "uppercase") ||
        (compiled.entry.declaredOnly &&
          casing !== "uppercase" &&
          !(sentenceStart &&
            (casing === "capitalised" || casing === "mixed")));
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
      source: sourceOf(compiled.entry, evidence),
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

export type ScreenplaySoundPlacement =
  | "prelude"
  | "scene-opening"
  | "within-scene"
  | "scene-closing"
  | "no-scenes";

export const SCREENPLAY_SOUND_PLACEMENTS: readonly
  ScreenplaySoundPlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scenes",
  ];

export interface ScreenplaySoundMention {
  /** 1-based position among sound mentions. */
  position: number;
  elementIndex: number;
  elementType: ScreenplaySoundScannedType;
  category: ScreenplaySoundCategory;
  evidence: string;
  /** Span in the element text (start inclusive). */
  start: number;
  end: number;
  label: string | null;
  source: ScreenplaySoundSource | null;
  spatial: ScreenplaySoundSpatial | null;
  verb: string | null;
  modifiers: string[];
  detail: string | null;
  casing: ScreenplaySoundCasing;
  form: ScreenplaySoundForm;
  startsElement: boolean;
  startsSentence: boolean;
  /** Scene the element sits in, or null in the prelude. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplaySoundPlacement;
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

export interface ScreenplaySoundSceneCoverage {
  sceneIndex: number;
  sceneNumber: string;
  heading: string;
  headingElement: number;
  mentions: number;
  /** Any written sound cue in the scene. */
  hasSoundCue: boolean;
  declared: number;
  prose: number;
  /** Distinct values in first-written order. */
  categories: ScreenplaySoundCategory[];
  labels: string[];
  sources: ScreenplaySoundSource[];
  spatial: ScreenplaySoundSpatial[];
  verbs: string[];
  details: string[];
  actionWords: number;
  /** Mentions per 100 action words; null with no action words. */
  mentionsPer100ActionWords: number | null;
  firstMentionElement: number | null;
  lastMentionElement: number | null;
  /** Sound language in the scene's first / last printing
   *  element after the heading. */
  opensWithSound: boolean;
  closesWithSound: boolean;
  elementIndexes: number[];
}

export interface ScreenplaySoundCategoryRow {
  category: ScreenplaySoundCategory;
  label: string;
  count: number;
  shareOfMentions: number;
  declared: number;
  prose: number;
  scenes: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
}

export interface ScreenplaySoundCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplaySoundDetailRow {
  /** Detail as first written. */
  detail: string;
  /** Case-folded grouping key. */
  key: string;
  count: number;
  shareOfDetails: number;
  categories: ScreenplaySoundCategory[];
  firstElementIndex: number;
  lastElementIndex: number;
}

export interface ScreenplaySoundGap {
  fromElementIndex: number;
  toElementIndex: number;
  /** Elements strictly between the two mentions. */
  elementsBetween: number;
  scenesCrossed: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplaySoundThird {
  third: 1 | 2 | 3;
  mentions: number;
  declared: number;
  prose: number;
  distinctCategories: number;
  distinctLabels: number;
  scenesStarting: number;
  scenesWithSound: number;
}

export type ScreenplaySoundObservationCode =
  | "empty-script"
  | "no-sound-cues"
  | "no-scenes"
  | "all-scenes-covered"
  | "no-scene-covered"
  | "long-uncovered-run"
  | "declared-only"
  | "prose-only"
  | "single-category"
  | "labels-named"
  | "details-named"
  | "silence-written"
  | "music-written"
  | "off-screen-written"
  | "multi-mention-elements"
  | "opening-sound"
  | "closing-sound"
  | "generic-mentions-only";

export interface ScreenplaySoundObservation {
  code: ScreenplaySoundObservationCode;
  message: string;
  /** Element or scene indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplaySoundDepthSummary {
  elements: number;
  scenes: number;
  scannedElements: number;
  actionWords: number;
  mentions: number;
  distinctCategories: number;
  distinctLabels: number;
  distinctSources: number;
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
  spatialNamed: number;
  verbNamed: number;
  modifierCarrying: number;
  detailNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithSound: number;
  scenesWithoutSound: number;
  /** scenesWithSound / scenes; 0 when there are no scenes. */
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
  firstMentionCategory: ScreenplaySoundCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplaySoundCategory | null;
  lastMentionElement: number | null;
  /** Elements before the first / after the last mention. */
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplaySoundDepthReport {
  descriptiveOnly: true;
  summary: ScreenplaySoundDepthSummary;
  mentions: ScreenplaySoundMention[];
  categoryRows: ScreenplaySoundCategoryRow[];
  labelRows: Array<ScreenplaySoundCountRow<string>>;
  sourceRows: Array<ScreenplaySoundCountRow<ScreenplaySoundSource>>;
  spatialRows: Array<ScreenplaySoundCountRow<ScreenplaySoundSpatial>>;
  verbRows: Array<ScreenplaySoundCountRow<string>>;
  modifierRows: Array<ScreenplaySoundCountRow<string>>;
  elementTypeRows: Array<
    ScreenplaySoundCountRow<ScreenplaySoundScannedType>>;
  formRows: Array<ScreenplaySoundCountRow<ScreenplaySoundForm>>;
  casingRows: Array<ScreenplaySoundCountRow<ScreenplaySoundCasing>>;
  placementRows: Array<
    ScreenplaySoundCountRow<ScreenplaySoundPlacement>>;
  detailRows: ScreenplaySoundDetailRow[];
  sceneCoverage: ScreenplaySoundSceneCoverage[];
  gaps: ScreenplaySoundGap[];
  thirds: ScreenplaySoundThird[];
  observations: ScreenplaySoundObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplaySoundCountRow<T>> {
  return order.map((value) => {
    const count = values.filter((entry) => entry === value).length;
    return { value, count, share: share(count, values.length) };
  });
}

/** Count rows for open vocabularies (labels, verbs, modifiers):
 *  count descending, then name. Share is of the mentions
 *  carrying a value, stated in the method notes. */
function openCountRows(
  values: readonly string[],
): Array<ScreenplaySoundCountRow<string>> {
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

/** Categories that name written music, for the music-written
 *  observation. */
const MUSIC_CATEGORIES: ReadonlySet<ScreenplaySoundCategory> = new Set([
  "music-cue", "needle-drop", "score", "source-music", "stinger",
]);

export function buildScreenplaySoundDepthReport(
  script: ScreenplayScript,
  options: ScreenplaySoundDepthOptions = {},
): ScreenplaySoundDepthReport {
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
    elementType: ScreenplaySoundScannedType;
    match: ScreenplaySoundMatch;
    mentionsInElement: number;
    indexInElement: number;
  }> = [];
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action" && element.type !== "centered") {
      return;
    }
    const matches = classifyScreenplaySoundText(element.text, {
      includeGenericSoundMentions:
        resolved.includeGenericSoundMentions,
      elementType: element.type,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplaySoundScannedType,
        match,
        mentionsInElement: matches.length,
        indexInElement,
      });
    });
  });

  const mentions: ScreenplaySoundMention[] = rawMentions.map(
    (raw, position) => {
      const scene = scan.elementScene[raw.elementIndex];
      const isFirstPrintingInScene = scene !== null &&
        scene.printingIndexes[0] === raw.elementIndex;
      const isLastPrintingInScene = scene !== null &&
        scene.printingIndexes[scene.printingIndexes.length - 1] ===
          raw.elementIndex;
      // A centred mention with only transitions or centred
      // lines printing after it in the scene sits in the
      // scene's closing tail ("SILENCE" before "THE END").
      const isClosingTail = scene !== null &&
        raw.elementType === "centered" &&
        scene.printingIndexes
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      let placement: ScreenplaySoundPlacement;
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
        excerpt: screenplaySoundExcerpt(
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
  const sceneCoverage: ScreenplaySoundSceneCoverage[] =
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
        hasSoundCue: inScene.length > 0,
        declared: inScene.filter((m) => m.form === "declared").length,
        prose: inScene.filter((m) => m.form === "prose").length,
        categories: distinctInOrder(inScene.map((m) => m.category)),
        labels: distinctInOrder(
          inScene.flatMap((m) => (m.label ? [m.label] : []))),
        sources: distinctInOrder(
          inScene.flatMap((m) => (m.source ? [m.source] : []))),
        spatial: distinctInOrder(
          inScene.flatMap((m) => (m.spatial ? [m.spatial] : []))),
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
        opensWithSound: firstPrinting !== undefined &&
          inScene.some((m) => m.elementIndex === firstPrinting),
        closesWithSound: inScene.some(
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
    currentRun = scene.hasSoundCue ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Rows ---------------------------------------------------------------------
  const categoryRows: ScreenplaySoundCategoryRow[] =
    SCREENPLAY_SOUND_CATEGORIES.map((category) => {
      const records = mentions.filter(
        (mention) => mention.category === category);
      const def = SCREENPLAY_SOUND_CATEGORY_DEFS.find(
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

  const detailMap = new Map<string, ScreenplaySoundDetailRow>();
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

  const gaps: ScreenplaySoundGap[] = [];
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

  const thirds: ScreenplaySoundThird[] = ([1, 2, 3] as const)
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
        distinctLabels: new Set(
          records.flatMap((m) => (m.label ? [m.label] : []))).size,
        scenesStarting: scenesStarting.length,
        scenesWithSound: scenesStarting.filter((scene) =>
          sceneCoverage[scene.sceneIndex - 1]?.hasSoundCue).length,
      };
    });

  // -- Summary --------------------------------------------------------------------
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const scenesWithSound = sceneCoverage.filter(
    (scene) => scene.hasSoundCue).length;
  const elementMentionCounts = distinctInOrder(
    mentions.map((mention) => mention.elementIndex)).map(
    (elementIndex) => mentions.filter(
      (mention) => mention.elementIndex === elementIndex).length);
  const summary: ScreenplaySoundDepthSummary = {
    elements: elements.length,
    scenes: scan.scenes.length,
    scannedElements: scan.scannedElements,
    actionWords: scan.actionWords,
    mentions: mentions.length,
    distinctCategories: categoryRows.filter(
      (row) => row.count > 0).length,
    distinctLabels: new Set(
      mentions.flatMap((m) => (m.label ? [m.label] : []))).size,
    distinctSources: new Set(
      mentions.flatMap((m) => (m.source ? [m.source] : []))).size,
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
      (m) => m.category === "sound-mention").length,
    labelNamed: mentions.filter((m) => m.label !== null).length,
    sourceNamed: mentions.filter((m) => m.source !== null).length,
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
    scenesWithSound,
    scenesWithoutSound: scan.scenes.length - scenesWithSound,
    sceneCoverage: share(scenesWithSound, scan.scenes.length),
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
  const observations: ScreenplaySoundObservation[] = [];
  const observe = (
    code: ScreenplaySoundObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (mentions.length === 0) {
    observe("no-sound-cues",
      "No sound language from the lexicon appears in the action " +
        "or centred elements.");
  }
  if (elements.length > 0 && scan.scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so mentions have no scene " +
        "coverage to sit in.",
      mentions.map((m) => m.elementIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithSound === scan.scenes.length) {
    observe("all-scenes-covered",
      `All ${scan.scenes.length} scene(s) carry written sound ` +
        "cues.",
      sceneCoverage.map((scene) => scene.sceneIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithSound === 0) {
    observe("no-scene-covered",
      "Sound language appears only outside the scenes; no scene " +
        "carries any.",
      mentions.map((m) => m.elementIndex));
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scan.scenes.length > 0) {
    observe("long-uncovered-run",
      `The longest run of scenes with no written sound cue ` +
        `is ${longestUncoveredRun} scene(s).`,
      sceneCoverage.filter((scene) => !scene.hasSoundCue)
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
  if (summary.labelNamed > 0) {
    observe("labels-named",
      `Cue labels appear on ${summary.labelNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctLabels} label(s).`,
      mentions.filter((m) => m.label !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.label ? [m.label] : []))));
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
  const silenceMentions = mentions.filter(
    (m) => m.category === "silence");
  if (silenceMentions.length > 0) {
    observe("silence-written",
      `Silence wording appears ${silenceMentions.length} ` +
        "time(s) in the scanned elements.",
      silenceMentions.map((m) => m.elementIndex),
      distinctInOrder(silenceMentions.map((m) => m.evidence)));
  }
  const musicMentions = mentions.filter(
    (m) => MUSIC_CATEGORIES.has(m.category));
  if (musicMentions.length > 0) {
    observe("music-written",
      `Music wording (music cue, needle drop, score, source ` +
        `music, stinger) appears ${musicMentions.length} ` +
        "time(s) in the scanned elements.",
      musicMentions.map((m) => m.elementIndex),
      distinctInOrder(musicMentions.map((m) => m.category)));
  }
  const offScreenMentions = mentions.filter(
    (m) => m.spatial === "off-screen");
  if (offScreenMentions.length > 0) {
    observe("off-screen-written",
      `Off-screen spatial wording appears on ` +
        `${offScreenMentions.length} mention(s).`,
      offScreenMentions.map((m) => m.elementIndex),
      distinctInOrder(offScreenMentions.map((m) => m.evidence)));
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
  if (openingScene?.opensWithSound) {
    observe("opening-sound",
      "The first scene opens with sound language in its first " +
        "printing element.",
      [openingScene.firstMentionElement ?? openingScene.headingElement],
      [openingScene.heading]);
  }
  const closingScene = sceneCoverage[sceneCoverage.length - 1];
  if (closingScene?.closesWithSound) {
    observe("closing-sound",
      "The last scene closes with sound language in its last " +
        "printing element.",
      [closingScene.lastMentionElement ?? closingScene.headingElement],
      [closingScene.heading]);
  }
  if (mentions.length > 0 &&
      summary.genericMentions === mentions.length) {
    observe("generic-mentions-only",
      "Every mention is a bare sound reference; no cue kind, " +
        "silence, or written sound is named.",
      mentions.map((m) => m.elementIndex));
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    categoryRows,
    labelRows: openCountRows(
      mentions.flatMap((m) => (m.label ? [m.label] : []))),
    sourceRows: countRows(
      mentions.flatMap((m) => (m.source ? [m.source] : [])),
      SCREENPLAY_SOUND_SOURCES),
    spatialRows: countRows(
      mentions.flatMap((m) => (m.spatial ? [m.spatial] : [])),
      SCREENPLAY_SOUND_SPATIAL),
    verbRows: openCountRows(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))),
    modifierRows: openCountRows(
      mentions.flatMap((m) => m.modifiers)),
    elementTypeRows: countRows(
      mentions.map((m) => m.elementType),
      SCREENPLAY_SOUND_SCANNED_TYPES as readonly
        ScreenplaySoundScannedType[]),
    formRows: countRows(
      mentions.map((m) => m.form),
      ["declared", "prose"] as const),
    casingRows: countRows(
      mentions.map((m) => m.casing),
      ["uppercase", "lowercase", "capitalised", "mixed",
        "no-letters"] as const),
    placementRows: countRows(
      mentions.map((m) => m.placement),
      SCREENPLAY_SOUND_PLACEMENTS),
    detailRows,
    sceneCoverage,
    gaps,
    thirds,
    observations,
    method: [
      "Only action and centred elements are scanned, with the " +
        "fixed phrase lexicon exported in " +
        "SCREENPLAY_SOUND_PHRASES; dialogue, lyrics, character, " +
        "parenthetical, scene-heading, transition, note, " +
        "boneyard, section, and synopsis elements are never " +
        "scanned. A longer phrase wins over an overlapping " +
        "shorter one, so each span of sound language counts " +
        "once, in one category, with label / source / spatial / " +
        "verb / modifiers / detail as separate fields.",
      "Ambiguous bare words are fenced: bare labels (\"MUSIC\", " +
        "\"SONG\", \"SCORE\", \"SFX\") and bare written sounds " +
        "(\"CRASH\") count only in uppercase, a bare " +
        "\"off-screen\" only as a declaration, and level moves " +
        "need their sound subject (\"music cuts out\"). The " +
        "lexicon reads the words on the page, not the intent " +
        "behind them; needle-drop and written-sound wording is " +
        "kept exactly as written.",
      "Form is a surface shape: declared means uppercase, " +
        "element- or sentence-opening, or written in a centred " +
        "element; prose means the mention sits inside an action " +
        "sentence. Placement reads the scene the element sits " +
        "in: prelude before the first heading, scene-opening " +
        "for a scene's first printing element after its " +
        "heading, scene-closing for its last or for a centred " +
        "mention in its closing tail, within-scene otherwise. " +
        "Spatial wording is read in the phrase or in the six " +
        "tokens after it in the same clause; a detail is the " +
        "clause after a colon, dash, quotation, or \"of\", up " +
        "to eight words.",
      resolved.includeGenericSoundMentions
        ? "Bare sound references (\"we hear\", \"the sound " +
          "of\", \"is heard\") count as the sound-mention " +
          "category, apart from named cue kinds."
        : "Bare sound references were not counted in this " +
          "report; only named cue kinds, silence, and written " +
          "sounds.",
      "Source, spatial, casing, form, element-type, and " +
        "placement row shares are of the mentions carrying " +
        "that field where the field is optional, and of all " +
        "mentions otherwise; label, verb, and modifier row " +
        "shares are of the mentions carrying that field (a " +
        "mention can carry several modifiers). Detail shares " +
        "are of detail-naming mentions. Page positions reuse " +
        "the paginateScript estimate; thirds divide the " +
        "element list into three equal spans. Excerpts strip " +
        "inline [[notes]] and emphasis markers and truncate at " +
        `${resolved.excerptChars} characters; mention spans ` +
        "index into the original element text.",
    ],
  };
}

/** Every sound mention, classified and placed, in order. */
export function extractScreenplaySoundCues(
  script: ScreenplayScript,
  options: ScreenplaySoundDepthOptions = {},
): ScreenplaySoundMention[] {
  return buildScreenplaySoundDepthReport(script, options).mentions;
}

/** Per-scene sound coverage, in scene order. */
export function extractScreenplaySoundSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplaySoundDepthOptions = {},
): ScreenplaySoundSceneCoverage[] {
  return buildScreenplaySoundDepthReport(script, options).sceneCoverage;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplaySoundDepthOptions {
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
export function renderScreenplaySoundDepthReport(
  report: ScreenplaySoundDepthReport,
  options: RenderScreenplaySoundDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Sound depth — the sound language on the page");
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
      `${summary.inCentered} · Generic sound references: ` +
      `${summary.genericMentions}`,
  );
  lines.push(
    `Scenes with sound cues: ${summary.scenesWithSound} of ` +
      `${summary.scenes} (${percent(summary.sceneCoverage)}) · ` +
      `Longest uncovered run: ${summary.longestUncoveredRun} · ` +
      `Distinct categories: ${summary.distinctCategories} · ` +
      `Labels: ${summary.distinctLabels} · Sources: ` +
      `${summary.distinctSources} · Verbs: ${summary.distinctVerbs}`,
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
    rows: Array<ScreenplaySoundCountRow<string>>,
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
  wording("Cue labels", report.labelRows);
  wording("Source wording", report.sourceRows);
  wording("Spatial wording", report.spatialRows);
  wording("Sound verbs", report.verbRows);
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
            `${scene.opensWithSound ? "yes" : "no"} | ` +
            `${scene.closesWithSound ? "yes" : "no"} |`,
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
      lines.push("No sound language in the scanned elements.");
    } else {
      lines.push(
        "| # | Element | Evidence | Category | Label | Source | Spatial | Verb | Detail | Form | Scene | Placement | Page est. |",
      );
      lines.push(
        "| ---: | ---: | --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- | ---: |");
      const maxMentions = options.maxMentions ?? report.mentions.length;
      const shown = report.mentions.slice(0, Math.max(0, maxMentions));
      for (const mention of shown) {
        lines.push(
          `| ${mention.position} | ${mention.elementIndex} | ` +
            `${cell(mention.evidence)} | ${mention.category} | ` +
            `${mention.label ?? "—"} | ${mention.source ?? "—"} | ` +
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
    "| Third | Mentions | Declared | Prose | Categories | Labels | Scenes starting | With sound |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.mentions} | ${third.declared} | ` +
        `${third.prose} | ${third.distinctCategories} | ` +
        `${third.distinctLabels} | ${third.scenesStarting} | ` +
        `${third.scenesWithSound} |`,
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
