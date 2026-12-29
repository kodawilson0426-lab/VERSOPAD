// VersoPad screenplay camera-direction depth (wave 26 / lane 5) —
// a descriptive map of the camera language the page declares:
// the moves and shots written into action, transition, and
// centred elements ("PAN LEFT TO:", "CLOSE ON MARA'S HANDS",
// "INSERT - THE KEY", "MARA'S POV", "an aerial tracking shot",
// "the camera drifts toward the door"), the shot-scale and angle
// wording that frames them, the movement verbs and directions
// they carry, and where they fall — by element, scene, page
// estimate, and script third — including which scenes carry no
// written camera direction at all.
//
// This is the camera companion to the neighbouring lenses, and
// reads a different thing from each: transitionDepth classifies
// transition elements by their join head (a "WHIP PAN TO:" is a
// push-slide join there and a pan here), montageDepth reads the
// compressed sequences a script declares and the shots inside
// them, and formatDepth reads casing and punctuation as page
// geometry. This module reads the camera words themselves,
// wherever in the three scanned element types they are written:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (pan / tilt / dolly / tracking /
//      crane / zoom / push-pull / follow / orbit / handheld /
//      steadicam / static / aerial / pov / insert / close-on /
//      cutaway / angle / shot-scale / shot-type / focus /
//      camera-move / camera-mention), kept exactly as written
//      with its span, casing, and whether it is written as a
//      declaration (uppercase, element- or sentence-opening, or
//      in a transition / centred element) or as prose inside an
//      action sentence.
//   2. Framing wording — the shot scale each mention names
//      (extreme wide … extreme close-up, two-shot,
//      over-the-shoulder), the angle wording (high, low,
//      overhead, dutch, eye-level, aerial), the movement verb
//      in lemma form ("pans" / "panning" → "pan"), the direction
//      word that follows or is built in ("push in", "tilt up"),
//      speed / quality modifiers around it ("slow", "whip",
//      "sweeping"), and the subject named after ON / OF / TO /
//      WITH when one is written.
//   3. Placement and frequency — counts and shares by category,
//      scale, angle, verb, direction, modifier, element type,
//      form, and casing; position by element, scene, page
//      estimate, and script third; gaps between mentions in
//      elements, scenes, and estimated pages; density per scene,
//      page, hundred elements, and hundred action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / scales / angles, declared-vs-prose
//      split, and whether camera language opens or closes the
//      scene; the share of scenes carrying any written camera
//      direction and the longest run of scenes carrying none.
//
// Descriptive only, throughout: a category is a surface shape of
// the words on the page, never a claim about what a shot does or
// whether it should be there. A script that declares a camera
// move in every paragraph and a script with no camera language
// at all are reported in the same neutral terms. Nothing here
// scores, grades, ranks, or advises, and no density, gap, or
// coverage figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model and
// its pagination estimate. No mutation of the input script.
// Dialogue, lyrics, character, parenthetical, scene-heading,
// note, boneyard, section, and synopsis elements are never
// scanned: camera words there are something a character says, a
// slugline qualifier, or text that does not print. Phrase
// matching strips inline [[notes]] and Fountain emphasis markers
// (they do not print); masking replaces them with spaces so
// match spans still index into the original text. The lexicon is
// a fixed surface list, exported so the classification
// reproduces: it reads the words, not the intent, so a cooking
// "pan" is kept out by requiring a direction or camera subject,
// while an idiom that happens to use a lexicon phrase in a
// scanned element is counted as written.

import { paginateScript } from "./fountain";
import type {
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayCameraDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare camera references ("the camera", "we see",
   *  "into camera") that name no move or shot, as the
   *  camera-mention category (default true). Turning this off
   *  reports only named moves, shots, scales, and angles. */
  includeGenericCameraMentions?: boolean;
  /** Run length of consecutive scenes with no written camera
   *  direction at/above which the uncovered-run observation is
   *  raised (default 4, clamped 2..50). Descriptive threshold
   *  only. */
  uncoveredRunThreshold?: number;
  /** Lines per page for the pagination estimate behind page
   *  positions and gaps (default: the Fountain default). */
  linesPerPage?: number;
}

interface ResolvedOptions {
  excerptChars: number;
  includeGenericCameraMentions: boolean;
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
  options: ScreenplayCameraDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericCameraMentions:
      options.includeGenericCameraMentions !== false,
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
export function screenplayCameraExcerpt(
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

/** The element types scanned for camera language. */
export const SCREENPLAY_CAMERA_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "transition", "centered"];

export type ScreenplayCameraScannedType =
  "action" | "transition" | "centered";

// ---------------------------------------------------------------------------
// Camera taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Moves first,
 *  then support / stillness, then viewpoint and shot kinds, then
 *  framing wording, then the generic camera reference. A mention
 *  has exactly one category — the longest phrase that matches —
 *  and carries scale / angle / verb / direction as separate
 *  fields, so "aerial tracking shot" is one tracking mention
 *  with an aerial angle, not two mentions. */
export const SCREENPLAY_CAMERA_CATEGORIES = [
  "pan",
  "tilt",
  "dolly",
  "tracking",
  "crane",
  "zoom",
  "push-pull",
  "follow",
  "orbit",
  "camera-move",
  "handheld",
  "steadicam",
  "static",
  "aerial",
  "pov",
  "insert",
  "close-on",
  "cutaway",
  "angle",
  "shot-scale",
  "shot-type",
  "focus",
  "camera-mention",
] as const;
export type ScreenplayCameraCategory =
  (typeof SCREENPLAY_CAMERA_CATEGORIES)[number];

export interface ScreenplayCameraCategoryDef {
  category: ScreenplayCameraCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_CAMERA_CATEGORY_DEFS:
  readonly ScreenplayCameraCategoryDef[] = [
    { category: "pan", label: "Pan",
      description: "\"PAN LEFT\", \"camera pans across\", \"WHIP PAN\".",
      examples: ["PAN LEFT", "camera pans across", "WHIP PAN"] },
    { category: "tilt", label: "Tilt",
      description: "\"TILT UP\", \"camera tilts down\", \"tilt shot\".",
      examples: ["TILT UP", "camera tilts down", "tilt shot"] },
    { category: "dolly", label: "Dolly",
      description: "\"DOLLY IN\", \"camera dollies back\", \"dolly shot\".",
      examples: ["DOLLY IN", "camera dollies back", "dolly shot"] },
    { category: "tracking", label: "Tracking",
      description: "\"TRACKING SHOT\", \"camera tracks with\", " +
        "\"travelling shot\".",
      examples: ["TRACKING SHOT", "camera tracks with"] },
    { category: "crane", label: "Crane / jib",
      description: "\"CRANE UP\", \"crane shot\", \"camera cranes over\".",
      examples: ["CRANE UP", "crane shot"] },
    { category: "zoom", label: "Zoom",
      description: "\"ZOOM IN\", \"camera zooms out\", \"crash zoom\".",
      examples: ["ZOOM IN", "camera zooms out", "crash zoom"] },
    { category: "push-pull", label: "Push in / pull back",
      description: "\"PUSH IN ON\", \"camera pulls back\", \"WE PUSH IN\".",
      examples: ["PUSH IN ON", "camera pulls back"] },
    { category: "follow", label: "Follow",
      description: "\"camera follows\", \"FOLLOW SHOT\", \"WE FOLLOW\".",
      examples: ["camera follows", "FOLLOW SHOT"] },
    { category: "orbit", label: "Orbit / arc",
      description: "\"camera circles\", \"orbit shot\", \"arcs around\".",
      examples: ["camera circles", "orbit shot"] },
    { category: "camera-move", label: "Camera move (verb-led)",
      description: "A movement verb with a camera / \"we\" subject " +
        "and no named technique: \"camera drifts\", \"we rise\".",
      examples: ["camera drifts", "we rise", "camera swoops"] },
    { category: "handheld", label: "Handheld",
      description: "\"HANDHELD\", \"hand-held camera\".",
      examples: ["HANDHELD", "hand-held camera"] },
    { category: "steadicam", label: "Steadicam / gimbal",
      description: "\"STEADICAM\", \"gimbal shot\".",
      examples: ["STEADICAM", "gimbal shot"] },
    { category: "static", label: "Static / locked off",
      description: "\"LOCKED-OFF\", \"static shot\", \"fixed camera\".",
      examples: ["LOCKED-OFF", "static shot"] },
    { category: "aerial", label: "Aerial",
      description: "\"AERIAL SHOT\", \"aerial view\", \"drone shot\".",
      examples: ["AERIAL SHOT", "aerial view", "drone shot"] },
    { category: "pov", label: "POV",
      description: "\"MARA'S POV\", \"POV SHOT\", \"point of view\".",
      examples: ["MARA'S POV", "POV SHOT", "point of view"] },
    { category: "insert", label: "Insert",
      description: "\"INSERT - THE KEY\", \"insert shot\", \"INSERT ON\".",
      examples: ["INSERT - THE KEY", "insert shot"] },
    { category: "close-on", label: "Close on",
      description: "\"CLOSE ON MARA\", \"CLOSER ON\", \"TIGHT ON\".",
      examples: ["CLOSE ON MARA", "CLOSER ON", "TIGHT ON"] },
    { category: "cutaway", label: "Cutaway",
      description: "\"CUTAWAY TO\", \"cutaway shot\".",
      examples: ["CUTAWAY TO", "cutaway shot"] },
    { category: "angle", label: "Angle",
      description: "\"ANGLE ON\", \"HIGH ANGLE\", \"REVERSE ANGLE\", " +
        "\"dutch tilt\".",
      examples: ["ANGLE ON", "HIGH ANGLE", "REVERSE ANGLE"] },
    { category: "shot-scale", label: "Shot scale",
      description: "Scale wording alone: \"WIDE SHOT\", \"CLOSE-UP\", " +
        "\"TWO-SHOT\", \"ECU\".",
      examples: ["WIDE SHOT", "CLOSE-UP", "TWO-SHOT", "ECU"] },
    { category: "shot-type", label: "Shot type",
      description: "\"MASTER SHOT\", \"ESTABLISHING SHOT\", " +
        "\"reaction shot\".",
      examples: ["MASTER SHOT", "ESTABLISHING SHOT"] },
    { category: "focus", label: "Focus",
      description: "\"RACK FOCUS\", \"pull focus\", \"deep focus\".",
      examples: ["RACK FOCUS", "pull focus", "deep focus"] },
    { category: "camera-mention", label: "Camera mention",
      description: "A bare camera reference naming no move or " +
        "shot: \"the camera\", \"WE SEE\", \"into camera\".",
      examples: ["the camera", "WE SEE", "into camera"] },
  ];

/** Shot-scale wording, widest to tightest as written, with the
 *  framing kinds (two-shot, over-the-shoulder, group) after the
 *  size scale. A scale is recorded only when the words name it;
 *  "CLOSE ON" records close-up because the declaration names
 *  that framing, while "PAN LEFT" records no scale. */
export const SCREENPLAY_CAMERA_SCALES = [
  "extreme-wide",
  "wide",
  "full",
  "long",
  "medium-long",
  "medium-wide",
  "medium",
  "medium-close-up",
  "close-up",
  "big-close-up",
  "extreme-close-up",
  "two-shot",
  "three-shot",
  "group",
  "over-the-shoulder",
] as const;
export type ScreenplayCameraScale =
  (typeof SCREENPLAY_CAMERA_SCALES)[number];

/** Angle wording a mention can carry. "aerial" doubles as a
 *  category when it stands alone and as an angle when it
 *  qualifies a move ("aerial tracking shot"). */
export const SCREENPLAY_CAMERA_ANGLES = [
  "high",
  "low",
  "overhead",
  "dutch",
  "eye-level",
  "aerial",
  "birds-eye",
  "worms-eye",
  "profile",
  "reverse",
] as const;
export type ScreenplayCameraAngle =
  (typeof SCREENPLAY_CAMERA_ANGLES)[number];

/** Direction words read immediately after a mention (or built
 *  into its phrase: "push in", "tilt up", "pull back"). */
export const SCREENPLAY_CAMERA_DIRECTIONS: readonly string[] = [
  "left", "right", "up", "down", "in", "out", "across", "around",
  "forward", "back", "backward", "backwards", "over", "along",
  "toward", "towards", "away", "closer", "wider",
];

const DIRECTION_SET = new Set(SCREENPLAY_CAMERA_DIRECTIONS);

/** Speed / quality words read as modifiers when they stand next
 *  to a mention ("SLOW DOLLY IN", "camera pans slowly",
 *  "sweeping aerial"). */
export const SCREENPLAY_CAMERA_MODIFIERS: readonly string[] = [
  "slow", "slowly", "quick", "quickly", "fast", "sudden",
  "suddenly", "gentle", "gently", "gradual", "gradually", "long",
  "short", "smooth", "smoothly", "shaky", "sweeping", "creeping",
  "whip", "swish", "crash", "snap", "violent", "violently",
  "steady", "steadily", "erratic", "floating", "gliding",
];

const MODIFIER_SET = new Set(SCREENPLAY_CAMERA_MODIFIERS);

/** Movement verbs by lemma, with the written forms read as each.
 *  A mention's verb is the lemma of the verb form inside its
 *  evidence, when one is there; noun declarations ("PAN LEFT")
 *  and gerunds naming the shot ("TRACKING SHOT") carry none. */
export const SCREENPLAY_CAMERA_MOVEMENT_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "pan", forms: ["pans", "panned", "panning"] },
  { lemma: "tilt", forms: ["tilts", "tilted", "tilting"] },
  { lemma: "dolly", forms: ["dollies", "dollied", "dollying"] },
  { lemma: "track", forms: ["tracks", "tracked", "tracking"] },
  { lemma: "crane", forms: ["cranes", "craned", "craning"] },
  { lemma: "zoom", forms: ["zooms", "zoomed", "zooming"] },
  { lemma: "push", forms: ["pushes", "pushed", "pushing"] },
  { lemma: "pull", forms: ["pulls", "pulled", "pulling"] },
  { lemma: "follow", forms: ["follows", "followed", "following"] },
  { lemma: "circle", forms: ["circles", "circled", "circling"] },
  { lemma: "orbit", forms: ["orbits", "orbited", "orbiting"] },
  { lemma: "arc", forms: ["arcs", "arced", "arcing"] },
  { lemma: "drift", forms: ["drifts", "drifted", "drifting"] },
  { lemma: "glide", forms: ["glides", "glided", "gliding"] },
  { lemma: "slide", forms: ["slides", "slid", "sliding"] },
  { lemma: "rise", forms: ["rises", "rose", "rising"] },
  { lemma: "descend", forms: ["descends", "descended", "descending"] },
  { lemma: "swoop", forms: ["swoops", "swooped", "swooping"] },
  { lemma: "move", forms: ["moves", "moved", "moving"] },
  { lemma: "travel", forms: ["travels", "travelled", "traveled",
    "travelling", "traveling"] },
  { lemma: "advance", forms: ["advances", "advanced", "advancing"] },
  { lemma: "retreat", forms: ["retreats", "retreated", "retreating"] },
  { lemma: "approach", forms: ["approaches", "approached",
    "approaching"] },
  { lemma: "recede", forms: ["recedes", "receded", "receding"] },
  { lemma: "lift", forms: ["lifts", "lifted", "lifting"] },
  { lemma: "lower", forms: ["lowers", "lowered", "lowering"] },
  { lemma: "drop", forms: ["drops", "dropped", "dropping"] },
  { lemma: "swing", forms: ["swings", "swung", "swinging"] },
  { lemma: "spin", forms: ["spins", "spun", "spinning"] },
  { lemma: "rotate", forms: ["rotates", "rotated", "rotating"] },
  { lemma: "roll", forms: ["rolls", "rolled", "rolling"] },
  { lemma: "shake", forms: ["shakes", "shook", "shaking"] },
  { lemma: "hold", forms: ["holds", "held", "holding"] },
  { lemma: "linger", forms: ["lingers", "lingered", "lingering"] },
  { lemma: "settle", forms: ["settles", "settled", "settling"] },
  { lemma: "find", forms: ["finds", "found", "finding"] },
  { lemma: "reveal", forms: ["reveals", "revealed", "revealing"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
for (const entry of SCREENPLAY_CAMERA_MOVEMENT_VERBS) {
  for (const form of entry.forms) VERB_LEMMA_BY_FORM.set(form, entry.lemma);
}

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplayCameraPhraseEntry {
  category: ScreenplayCameraCategory;
  phrases: readonly string[];
  /** Scale / angle the phrase itself names, when it names one. */
  scale?: ScreenplayCameraScale;
  angle?: ScreenplayCameraAngle;
  /** Direction built into the phrase ("push in" → "in"). */
  direction?: string;
  /** Modifiers built into the phrase ("handheld tracking shot"). */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (abbreviations, bare "INSERT", "SHOT OF"). */
  uppercaseOnly?: boolean;
  /** Match only when written as a declaration: uppercase, or
   *  capitalised at the start of the element or a sentence
   *  (bare "PAN", "PUSH IN", gerund declarations). */
  declaredOnly?: boolean;
}

function entry(
  category: ScreenplayCameraCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplayCameraPhraseEntry> = {},
): ScreenplayCameraPhraseEntry {
  return { category, phrases, ...extra };
}

/** "pan left", "pans left", "panning left" for each direction. */
function directedForms(
  base: string,
  third: string,
  gerund: string,
  directions: readonly string[],
): string[] {
  return directions.flatMap((direction) => [
    `${base} ${direction}`,
    `${third} ${direction}`,
    `${gerund} ${direction}`,
  ]);
}

/** Verb lemma → category for subject-led phrases ("camera
 *  drifts", "we rise"). Lemmas with a named technique keep it;
 *  the rest are verb-led camera moves. */
const SUBJECT_VERB_CATEGORY: Readonly<Record<string, ScreenplayCameraCategory>> = {
  pan: "pan", tilt: "tilt", dolly: "dolly", track: "tracking",
  crane: "crane", zoom: "zoom", follow: "follow",
  circle: "orbit", orbit: "orbit", arc: "orbit",
  drift: "camera-move", glide: "camera-move", slide: "camera-move",
  rise: "camera-move", descend: "camera-move", swoop: "camera-move",
  move: "camera-move", travel: "camera-move", advance: "camera-move",
  retreat: "camera-move", approach: "camera-move",
  recede: "camera-move", lift: "camera-move", lower: "camera-move",
  drop: "camera-move", swing: "camera-move", spin: "camera-move",
  rotate: "camera-move", roll: "camera-move", shake: "camera-move",
  hold: "camera-move", linger: "camera-move", settle: "camera-move",
  find: "camera-move", reveal: "camera-move",
};

const SUBJECT_ADVERBS = [
  "slowly", "quickly", "gently", "gradually", "smoothly", "suddenly",
] as const;

/** "camera pans", "camera slowly pans", "we pan" per verb lemma.
 *  Push / pull are excluded here: they need their direction word
 *  ("we push in"), so they are listed explicitly below. */
function subjectVerbEntries(): ScreenplayCameraPhraseEntry[] {
  const entries: ScreenplayCameraPhraseEntry[] = [];
  for (const { lemma, forms } of SCREENPLAY_CAMERA_MOVEMENT_VERBS) {
    const category = SUBJECT_VERB_CATEGORY[lemma];
    if (!category) continue;
    const third = forms[0];
    const phrases = [
      `camera ${third}`,
      ...SUBJECT_ADVERBS.map((adverb) => `camera ${adverb} ${third}`),
      `we ${lemma}`,
    ];
    entries.push(entry(category, phrases));
  }
  return entries;
}

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter ones,
 *  so "extreme close-up" counts once at its own scale and
 *  "aerial tracking shot" once as tracking with an aerial angle.
 *  Ambiguous bare words are fenced: a cooking "pan" needs a
 *  direction or a camera subject, "insert" as a verb is kept out
 *  by the uppercase fence, and scale abbreviations ("MS", "CU")
 *  count only in uppercase. */
export const SCREENPLAY_CAMERA_PHRASES:
  readonly ScreenplayCameraPhraseEntry[] = [
    // -- Moves ---------------------------------------------------------------
    entry("pan", [
      "whip pan", "swish pan", "pan shot",
      ...directedForms("pan", "pans", "panning",
        ["left", "right", "across", "to", "over", "up", "down",
          "around", "away"]),
    ]),
    entry("pan", ["pan"], { declaredOnly: true }),
    entry("tilt", [
      "tilt shot",
      ...directedForms("tilt", "tilts", "tilting",
        ["up", "down", "to", "over"]),
    ]),
    entry("tilt", ["tilt"], { declaredOnly: true }),
    entry("dolly", [
      "dolly shot", "dolly track", "tracking dolly",
      ...directedForms("dolly", "dollies", "dollying",
        ["in", "out", "across", "along", "back", "forward", "to"]),
    ]),
    entry("dolly", ["dolly"], { declaredOnly: true }),
    entry("tracking", [
      "tracking shot", "travelling shot", "traveling shot",
      "lateral tracking", "tracking with", "tracking along",
      "tracks with", "tracks along", "tracks beside",
    ]),
    entry("tracking", ["aerial tracking shot"], { angle: "aerial" }),
    entry("tracking", ["handheld tracking shot", "hand-held tracking shot"],
      { modifiers: ["handheld"] }),
    entry("tracking", ["steadicam tracking shot"],
      { modifiers: ["steadicam"] }),
    entry("tracking", ["track with", "track along", "tracking"],
      { declaredOnly: true }),
    entry("crane", [
      "crane shot", "jib shot", "jib arm",
      ...directedForms("crane", "cranes", "craning",
        ["up", "down", "over", "across", "to"]),
    ]),
    entry("crane", ["crane", "jib"], { declaredOnly: true }),
    entry("zoom", [
      "zoom shot", "crash zoom", "snap zoom", "zoom lens",
      ...directedForms("zoom", "zooms", "zooming",
        ["in", "out", "on", "to", "across"]),
    ]),
    entry("zoom", ["zoom"], { declaredOnly: true }),
    entry("push-pull", [
      "push in on", "push in to", "pushes in on", "pushes in to",
      "camera pushes in", "camera push in", "we push in",
      "pull back to", "pull back from", "pulls back to",
      "pulls back from", "camera pulls back", "camera pull back",
      "we pull back", "camera pulls out", "we pull out",
      "push-in shot", "pull-back shot",
    ]),
    entry("push-pull", [
      "push in", "pushes in", "pushing in", "pull back", "pulls back",
      "pulling back", "pull out", "pulls out", "pulling out",
    ], { declaredOnly: true }),
    entry("follow", ["follow shot", "following shot", "follow cam"]),
    entry("orbit", [
      "orbit shot", "circling shot", "arc shot", "360 shot",
      "360-degree shot", "360 degree shot",
    ]),
    ...subjectVerbEntries(),

    // -- Support / stillness ---------------------------------------------------
    entry("handheld", [
      "handheld", "hand-held", "hand held camera", "hand held shot",
    ]),
    entry("steadicam", [
      "steadicam", "steadicam shot", "gimbal shot", "gimbal camera",
    ]),
    entry("static", [
      "locked-off", "locked off", "static shot", "static camera",
      "static frame", "fixed camera", "fixed shot", "fixed frame",
      "tripod shot",
    ]),

    // -- Viewpoint and shot kinds ---------------------------------------------
    entry("aerial", [
      "aerial shot", "aerial view", "aerial footage", "aerial of",
      "aerial over", "drone shot", "drone view", "helicopter shot",
    ], { angle: "aerial" }),
    entry("aerial", ["aerial"], { angle: "aerial", uppercaseOnly: true }),
    entry("pov", [
      "pov shot", "pov", "p.o.v", "point of view", "point-of-view",
      "subjective camera", "subjective shot",
    ]),
    entry("insert", ["insert shot", "insert of", "insert on"]),
    entry("insert", ["insert"], { uppercaseOnly: true }),
    entry("close-on", ["close-up on", "close up on", "close on",
      "closer on"], { scale: "close-up" }),
    entry("close-on", ["tight on", "tighter on"], { scale: "close-up" }),
    entry("cutaway", ["cutaway shot", "cutaway to", "cutaway"]),
    entry("angle", [
      "angle on", "new angle", "another angle", "camera angle",
    ]),
    entry("angle", ["reverse angle", "reverse shot"], { angle: "reverse" }),
    entry("angle", ["high angle", "high-angle"], { angle: "high" }),
    entry("angle", ["low angle", "low-angle"], { angle: "low" }),
    entry("angle", ["overhead shot", "overhead angle", "overhead view",
      "top shot"], { angle: "overhead" }),
    entry("angle", ["dutch angle", "dutch tilt", "canted angle",
      "canted frame"], { angle: "dutch" }),
    entry("angle", ["eye-level shot", "eye level shot", "eye-level angle",
      "eye level angle", "eye-level", "eye level"], { angle: "eye-level" }),
    entry("angle", ["bird's-eye view", "bird's-eye shot", "birds-eye view",
      "bird's eye view", "bird's eye shot"], { angle: "birds-eye" }),
    entry("angle", ["worm's-eye view", "worm's-eye shot",
      "worm's eye view", "worm's eye shot"], { angle: "worms-eye" }),
    entry("angle", ["profile shot", "profile angle"], { angle: "profile" }),
    entry("angle", ["angle"], { uppercaseOnly: true }),

    // -- Shot scale wording -----------------------------------------------------
    entry("shot-scale", ["extreme wide shot", "extreme-wide shot"],
      { scale: "extreme-wide" }),
    entry("shot-scale", ["very wide shot", "wide shot", "wide angle shot",
      "wide-angle shot"], { scale: "wide" }),
    entry("shot-scale", ["wide on"], { scale: "wide", uppercaseOnly: true }),
    entry("shot-scale", ["full shot"], { scale: "full" }),
    entry("shot-scale", ["long shot"], { scale: "long" }),
    entry("shot-scale", ["medium long shot", "medium-long shot",
      "cowboy shot", "american shot"], { scale: "medium-long" }),
    entry("shot-scale", ["medium wide shot", "medium-wide shot"],
      { scale: "medium-wide" }),
    entry("shot-scale", ["medium shot"], { scale: "medium" }),
    entry("shot-scale", ["medium close-up", "medium close up",
      "medium closeup"], { scale: "medium-close-up" }),
    entry("shot-scale", ["close-up", "close up", "closeup", "close shot",
      "tight shot", "tight close-up", "tight close up"],
      { scale: "close-up" }),
    entry("shot-scale", ["big close-up", "big close up"],
      { scale: "big-close-up" }),
    entry("shot-scale", ["extreme close-up", "extreme close up",
      "extreme closeup"], { scale: "extreme-close-up" }),
    entry("shot-scale", ["two-shot", "two shot"], { scale: "two-shot" }),
    entry("shot-scale", ["three-shot", "three shot"],
      { scale: "three-shot" }),
    entry("shot-scale", ["group shot"], { scale: "group" }),
    entry("shot-scale", ["over-the-shoulder", "over the shoulder",
      "over-shoulder shot"], { scale: "over-the-shoulder" }),
    entry("shot-scale", ["ews"], { scale: "extreme-wide", uppercaseOnly: true }),
    entry("shot-scale", ["ws"], { scale: "wide", uppercaseOnly: true }),
    entry("shot-scale", ["ms"], { scale: "medium", uppercaseOnly: true }),
    entry("shot-scale", ["mcu"], { scale: "medium-close-up", uppercaseOnly: true }),
    entry("shot-scale", ["cu"], { scale: "close-up", uppercaseOnly: true }),
    entry("shot-scale", ["ecu"], { scale: "extreme-close-up", uppercaseOnly: true }),
    entry("shot-scale", ["ots"], { scale: "over-the-shoulder", uppercaseOnly: true }),

    // -- Shot type and focus ----------------------------------------------------
    entry("shot-type", [
      "master shot", "establishing shot", "re-establishing shot",
      "reaction shot", "coverage shot",
    ]),
    entry("shot-type", ["shot of", "shot on"], { uppercaseOnly: true }),
    entry("focus", [
      "rack focus", "racks focus", "pull focus", "pulls focus",
      "focus pull", "focus shifts", "shifts focus", "deep focus",
      "shallow focus", "soft focus", "out of focus",
    ]),

    // -- Generic camera reference ------------------------------------------------
    entry("camera-mention", [
      "the camera", "into camera", "to camera", "into the lens",
      "to the lens", "we see",
    ]),
  ];

interface CompiledPhrase {
  entry: ScreenplayCameraPhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: readonly CompiledPhrase[] =
  SCREENPLAY_CAMERA_PHRASES.flatMap((phraseEntry, entryIndex) =>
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
  SCREENPLAY_CAMERA_CATEGORIES.map((category, index) => [category, index]),
);
const SCALE_ORDER = new Map<string, number>(
  SCREENPLAY_CAMERA_SCALES.map((scale, index) => [scale, index]),
);
const ANGLE_ORDER = new Map<string, number>(
  SCREENPLAY_CAMERA_ANGLES.map((angle, index) => [angle, index]),
);

// ---------------------------------------------------------------------------
// Mention classification in one text
// ---------------------------------------------------------------------------

export type ScreenplayCameraCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

/** How the mention is written: a declaration (uppercase,
 *  element- or sentence-opening, or in a transition / centred
 *  element) or prose inside an action sentence. A surface shape
 *  of the writing, not a verdict on either. */
export type ScreenplayCameraForm = "declared" | "prose";

export interface ScreenplayCameraMatch {
  category: ScreenplayCameraCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
  scale: ScreenplayCameraScale | null;
  angle: ScreenplayCameraAngle | null;
  /** Movement verb in lemma form, when the evidence carries a
   *  verb form ("camera pans" → "pan", "we push in" → "push").
   *  Noun declarations ("PAN LEFT", "TRACKING SHOT") carry none. */
  verb: string | null;
  /** Direction word built into or immediately following the
   *  mention, lowercased, or null. */
  direction: string | null;
  /** Speed / quality modifiers standing next to the mention, in
   *  written order. */
  modifiers: string[];
  /** Subject named after the mention ("MARA'S HANDS" in "CLOSE
   *  ON MARA'S HANDS", "MARA" in "MARA'S POV"), as written, or
   *  null when none is named in the same clause. */
  subject: string | null;
  casing: ScreenplayCameraCasing;
  form: ScreenplayCameraForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

function casingOf(text: string): ScreenplayCameraCasing {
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

const SUBJECT_STOP_WORDS = new Set([
  "as", "while", "when", "then", "before", "after", "until",
  "who", "which", "that",
]);
const SUBJECT_TRAILING = new Set([
  "the", "a", "an", "and", "of", "to", "with", "into", "on",
]);
/** Categories whose subject may be set off by a dash or colon
 *  instead of a preposition ("INSERT - THE KEY"). */
const DASH_SUBJECT_CATEGORIES: ReadonlySet<ScreenplayCameraCategory> =
  new Set(["insert", "close-on", "angle", "pov", "shot-scale",
    "shot-type", "aerial", "cutaway"]);

const SUBJECT_PREPOSITION_TAIL = new Set([
  "on", "of", "to", "with", "into", "toward", "towards", "across",
  "over", "along", "beside", "from", "at",
]);

function subjectAfter(
  text: string,
  masked: string,
  end: number,
  category: ScreenplayCameraCategory,
  phrase: string,
): string | null {
  const rest = masked.slice(end);
  // Skip a direction / modifier tail the phrase did not include
  // ("camera pans left slowly to MARA" names MARA).
  let offset = 0;
  let skippedPreposition = false;
  for (;;) {
    const tail = /^\s+([A-Za-z']+)\b/.exec(rest.slice(offset));
    if (!tail) break;
    const word = tail[1].toLowerCase();
    if (DIRECTION_SET.has(word) || MODIFIER_SET.has(word)) {
      if (SUBJECT_PREPOSITION_TAIL.has(word)) {
        skippedPreposition = true;
      }
      offset += tail[0].length;
      continue;
    }
    break;
  }
  const after = rest.slice(offset);
  let capture: string | null = null;
  const phraseTokens = phrase.split(/[\s-]+/);
  const phraseTail = phraseTokens[phraseTokens.length - 1];
  if (SUBJECT_PREPOSITION_TAIL.has(phraseTail) ||
      skippedPreposition) {
    // The phrase itself ends in the preposition ("close on",
    // "tracking with", "pan to"): the subject follows directly.
    const direct = /^\s+([^.,;:!?()\n]+)/
      .exec(skippedPreposition ? after : rest);
    if (direct) capture = direct[1];
  }
  const prep = capture === null ? /^\s+(?:on|of|to|with|into|towards?|across|over|along|beside|from|at)\s+([^.,;:!?()\n]+)/i
    .exec(after) : null;
  if (prep) {
    capture = prep[1];
  } else if (DASH_SUBJECT_CATEGORIES.has(category)) {
    const dash = /^\s*[-—:]\s*([^.,;:!?()\n]+)/.exec(after);
    if (dash) capture = dash[1];
  }
  if (capture === null) return null;
  const words = capture.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  for (const word of words) {
    if (kept.length >= 8) break;
    if (kept.length > 0 &&
        SUBJECT_STOP_WORDS.has(word.toLowerCase())) break;
    kept.push(word);
  }
  while (kept.length > 0 &&
      SUBJECT_TRAILING.has(kept[kept.length - 1].toLowerCase())) {
    kept.pop();
  }
  if (kept.length === 0) return null;
  // The capture indexes into the masked text, whose length
  // matches the original; re-read the kept words from the
  // original so emphasis and casing print as written.
  const joined = kept.join(" ");
  const at = masked.toLowerCase().indexOf(
    kept[0].toLowerCase(), end + offset);
  return at === -1 ? joined : text.slice(at, at + joined.length)
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/\s+/g, " ")
    .trim() || joined;
}

function subjectBeforePov(
  text: string,
  masked: string,
  start: number,
): string | null {
  const before = masked.slice(0, start).trimEnd();
  const possessive = /([A-Za-z][A-Za-z']*)'s$/i.exec(before);
  if (!possessive) return null;
  const at = before.length - possessive[0].length;
  return text.slice(at, at + possessive[1].length);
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
  // Up to two tokens immediately before ("a slow, sweeping pan
  // shot" — only tokens adjacent to the match are read).
  const adjacent = /([a-z']+)[^a-z']*$/.exec(
    maskedLower.slice(0, start).trimEnd());
  if (adjacent && MODIFIER_SET.has(adjacent[1])) {
    const earlier = /([a-z']+)[^a-z']+[a-z']+$/.exec(
      maskedLower.slice(0, start).trimEnd());
    if (earlier && MODIFIER_SET.has(earlier[1])) add(earlier[1]);
    add(adjacent[1]);
  }
  for (const word of entryModifiers ?? []) add(word);
  for (const token of evidence.toLowerCase()
    .match(/[a-z']+/g) ?? []) {
    if (MODIFIER_SET.has(token)) add(token);
  }
  // One adverb after an optional direction word ("pans left
  // slowly", "dolly in gently").
  const after = /^\s+(?:([a-z']+)\s+)?([a-z']+)\b/
    .exec(maskedLower.slice(end));
  if (after) {
    if (after[1] && MODIFIER_SET.has(after[1]) &&
        !DIRECTION_SET.has(after[1])) {
      add(after[1]);
    } else if (after[1] && DIRECTION_SET.has(after[1]) &&
        MODIFIER_SET.has(after[2])) {
      add(after[2]);
    }
  }
  return found;
}

function verbOf(evidence: string): string | null {
  const tokens = evidence.toLowerCase().match(/[a-z']+/g) ?? [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const lemma = VERB_LEMMA_BY_FORM.get(token);
    if (lemma) {
      // A gerund naming the shot ("tracking shot", "following
      // shot") is the declaration's noun, not a verb.
      const next = tokens[i + 1];
      if (token.endsWith("ing") &&
          (next === "shot" || next === "view" || next === "angle")) {
        continue;
      }
      return lemma;
    }
    // Base form with a written subject ("we pan", "we push in").
    if ((tokens[i - 1] === "we" || tokens[i - 1] === "camera") &&
        SCREENPLAY_CAMERA_MOVEMENT_VERBS.some(
          (verbEntry) => verbEntry.lemma === token)) {
      return token;
    }
  }
  return null;
}

const MOVE_CATEGORIES: ReadonlySet<ScreenplayCameraCategory> = new Set([
  "pan", "tilt", "dolly", "tracking", "crane", "zoom", "push-pull",
  "follow", "orbit", "camera-move",
]);

function directionOf(
  phraseEntry: ScreenplayCameraPhraseEntry,
  phrase: string,
  maskedLower: string,
  end: number,
): string | null {
  if (phraseEntry.direction) return phraseEntry.direction;
  const phraseTokens = phrase.split(/[\s-]+/);
  const last = phraseTokens[phraseTokens.length - 1];
  // A direction word built into the phrase ("push in", "pull
  // back to", "tilt up"); framing words like "over" in
  // "over-the-shoulder" are not directions.
  const builtIn = !MOVE_CATEGORIES.has(phraseEntry.category)
    ? undefined
    : phraseTokens.slice(1).find((token) =>
    ["left", "right", "up", "down", "in", "out", "back",
      "forward", "across", "around", "away"].includes(token));
  if (builtIn) return builtIn;
  const tail = maskedLower.slice(end);
  const toThe = /^\s+(?:to\s+)?the\s+(left|right)\b/.exec(tail);
  if (toThe && (last === "to" || tail.trimStart().startsWith("to "))) {
    return toThe[1];
  }
  const tokens = tail.match(/^\s+([a-z']+)(?:\s+([a-z']+))?\b/);
  if (tokens) {
    if (DIRECTION_SET.has(tokens[1])) return tokens[1];
    if (MODIFIER_SET.has(tokens[1]) && tokens[2] &&
        DIRECTION_SET.has(tokens[2])) {
      return tokens[2];
    }
  }
  return null;
}

export interface ClassifyScreenplayCameraTextOptions {
  /** Count bare camera references (default true). */
  includeGenericCameraMentions?: boolean;
  /** Element the text sits in; transition and centred elements
   *  are declarations by placement. */
  elementType?: ScreenplayCameraScannedType;
}

/**
 * Camera-language matches in one text, in span order. A match
 * overlapping a longer match is dropped: the longer phrase is
 * the one counted. Spans index into the supplied text.
 */
export function classifyScreenplayCameraText(
  text: string,
  options: ClassifyScreenplayCameraTextOptions = {},
): ScreenplayCameraMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  interface RawMatch {
    compiled: CompiledPhrase;
    start: number;
    end: number;
  }
  const all: RawMatch[] = [];
  for (const compiled of COMPILED_PHRASES) {
    if (compiled.entry.category === "camera-mention" &&
        options.includeGenericCameraMentions === false) {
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
      options.elementType === "transition" ||
      options.elementType === "centered";
    const subject =
      (compiled.entry.category === "pov"
        ? subjectBeforePov(text, masked, start)
        : null) ??
      subjectAfter(text, masked, end, compiled.entry.category,
        compiled.phrase);
    return {
      category: compiled.entry.category,
      evidence,
      start,
      end,
      scale: compiled.entry.scale ?? null,
      angle: compiled.entry.angle ?? null,
      verb: verbOf(evidence),
      direction: directionOf(compiled.entry, compiled.phrase, lower, end),
      modifiers: modifiersAround(
        lower, start, end, evidence, compiled.entry.modifiers),
      subject,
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
    if (element.type === "action" || element.type === "transition" ||
        element.type === "centered") {
      scannedElements += 1;
    }
  });
  return { scenes, elementScene, printingIndexes, actionWords,
    scannedElements };
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export type ScreenplayCameraPlacement =
  | "prelude"
  | "scene-opening"
  | "within-scene"
  | "scene-closing"
  | "no-scenes";

export const SCREENPLAY_CAMERA_PLACEMENTS: readonly
  ScreenplayCameraPlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scenes",
  ];

export interface ScreenplayCameraMention {
  /** 1-based position among camera mentions. */
  position: number;
  elementIndex: number;
  elementType: ScreenplayCameraScannedType;
  category: ScreenplayCameraCategory;
  evidence: string;
  /** Span in the element text (start inclusive). */
  start: number;
  end: number;
  scale: ScreenplayCameraScale | null;
  angle: ScreenplayCameraAngle | null;
  verb: string | null;
  direction: string | null;
  modifiers: string[];
  subject: string | null;
  casing: ScreenplayCameraCasing;
  form: ScreenplayCameraForm;
  startsElement: boolean;
  startsSentence: boolean;
  /** Scene the element sits in, or null in the prelude. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplayCameraPlacement;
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

export interface ScreenplayCameraSceneCoverage {
  sceneIndex: number;
  sceneNumber: string;
  heading: string;
  headingElement: number;
  mentions: number;
  /** Any written camera direction in the scene. */
  hasCameraDirection: boolean;
  declared: number;
  prose: number;
  /** Distinct values in first-written order. */
  categories: ScreenplayCameraCategory[];
  scales: ScreenplayCameraScale[];
  angles: ScreenplayCameraAngle[];
  verbs: string[];
  subjects: string[];
  actionWords: number;
  /** Mentions per 100 action words; null with no action words. */
  mentionsPer100ActionWords: number | null;
  firstMentionElement: number | null;
  lastMentionElement: number | null;
  /** Camera language in the scene's first / last printing
   *  element after the heading. */
  opensWithCamera: boolean;
  closesWithCamera: boolean;
  elementIndexes: number[];
}

export interface ScreenplayCameraCategoryRow {
  category: ScreenplayCameraCategory;
  label: string;
  count: number;
  shareOfMentions: number;
  declared: number;
  prose: number;
  scenes: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
}

export interface ScreenplayCameraCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayCameraSubjectRow {
  /** Subject as first written. */
  subject: string;
  /** Case-folded grouping key. */
  key: string;
  count: number;
  shareOfSubjects: number;
  categories: ScreenplayCameraCategory[];
  firstElementIndex: number;
  lastElementIndex: number;
}

export interface ScreenplayCameraGap {
  fromElementIndex: number;
  toElementIndex: number;
  /** Elements strictly between the two mentions. */
  elementsBetween: number;
  scenesCrossed: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplayCameraThird {
  third: 1 | 2 | 3;
  mentions: number;
  declared: number;
  prose: number;
  distinctCategories: number;
  distinctScales: number;
  scenesStarting: number;
  scenesWithCamera: number;
}

export type ScreenplayCameraObservationCode =
  | "empty-script"
  | "no-camera-language"
  | "no-scenes"
  | "all-scenes-covered"
  | "no-scene-covered"
  | "long-uncovered-run"
  | "declared-only"
  | "prose-only"
  | "single-category"
  | "scale-wording"
  | "angle-wording"
  | "subjects-named"
  | "multi-mention-elements"
  | "opening-camera"
  | "closing-camera"
  | "generic-mentions-only";

export interface ScreenplayCameraObservation {
  code: ScreenplayCameraObservationCode;
  message: string;
  /** Element or scene indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayCameraDepthSummary {
  elements: number;
  scenes: number;
  scannedElements: number;
  actionWords: number;
  mentions: number;
  distinctCategories: number;
  distinctScales: number;
  distinctAngles: number;
  distinctVerbs: number;
  distinctSubjects: number;
  declared: number;
  prose: number;
  inAction: number;
  inTransitions: number;
  inCentered: number;
  genericMentions: number;
  scaleNamed: number;
  angleNamed: number;
  verbNamed: number;
  directionNamed: number;
  modifierCarrying: number;
  subjectNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithCamera: number;
  scenesWithoutCamera: number;
  /** scenesWithCamera / scenes; 0 when there are no scenes. */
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
  firstMentionCategory: ScreenplayCameraCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplayCameraCategory | null;
  lastMentionElement: number | null;
  /** Elements before the first / after the last mention. */
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplayCameraDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayCameraDepthSummary;
  mentions: ScreenplayCameraMention[];
  categoryRows: ScreenplayCameraCategoryRow[];
  scaleRows: Array<ScreenplayCameraCountRow<ScreenplayCameraScale>>;
  angleRows: Array<ScreenplayCameraCountRow<ScreenplayCameraAngle>>;
  verbRows: Array<ScreenplayCameraCountRow<string>>;
  directionRows: Array<ScreenplayCameraCountRow<string>>;
  modifierRows: Array<ScreenplayCameraCountRow<string>>;
  elementTypeRows: Array<
    ScreenplayCameraCountRow<ScreenplayCameraScannedType>>;
  formRows: Array<ScreenplayCameraCountRow<ScreenplayCameraForm>>;
  casingRows: Array<ScreenplayCameraCountRow<ScreenplayCameraCasing>>;
  placementRows: Array<
    ScreenplayCameraCountRow<ScreenplayCameraPlacement>>;
  subjectRows: ScreenplayCameraSubjectRow[];
  sceneCoverage: ScreenplayCameraSceneCoverage[];
  gaps: ScreenplayCameraGap[];
  thirds: ScreenplayCameraThird[];
  observations: ScreenplayCameraObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplayCameraCountRow<T>> {
  return order.map((value) => {
    const count = values.filter((entry) => entry === value).length;
    return { value, count, share: share(count, values.length) };
  });
}

/** Count rows for open vocabularies (verbs, directions,
 *  modifiers): count descending, then name. Share is of the
 *  mentions carrying a value, stated in the method notes. */
function openCountRows(
  values: readonly string[],
): Array<ScreenplayCameraCountRow<string>> {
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

export function buildScreenplayCameraDepthReport(
  script: ScreenplayScript,
  options: ScreenplayCameraDepthOptions = {},
): ScreenplayCameraDepthReport {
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
    elementType: ScreenplayCameraScannedType;
    match: ScreenplayCameraMatch;
    mentionsInElement: number;
    indexInElement: number;
  }> = [];
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action" && element.type !== "transition" &&
        element.type !== "centered") {
      return;
    }
    const matches = classifyScreenplayCameraText(element.text, {
      includeGenericCameraMentions:
        resolved.includeGenericCameraMentions,
      elementType: element.type,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplayCameraScannedType,
        match,
        mentionsInElement: matches.length,
        indexInElement,
      });
    });
  });

  const mentions: ScreenplayCameraMention[] = rawMentions.map(
    (raw, position) => {
      const scene = scan.elementScene[raw.elementIndex];
      const isFirstPrintingInScene = scene !== null &&
        scene.printingIndexes[0] === raw.elementIndex;
      const isLastPrintingInScene = scene !== null &&
        scene.printingIndexes[scene.printingIndexes.length - 1] ===
          raw.elementIndex;
      // A transition / centred mention with only transitions or
      // centred lines printing after it in the scene sits in the
      // scene's closing tail ("CUT TO: ECU" before "THE END").
      const isClosingTail = scene !== null &&
        (raw.elementType === "transition" ||
          raw.elementType === "centered") &&
        scene.printingIndexes
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      let placement: ScreenplayCameraPlacement;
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
        scale: raw.match.scale,
        angle: raw.match.angle,
        verb: raw.match.verb,
        direction: raw.match.direction,
        modifiers: raw.match.modifiers,
        subject: raw.match.subject,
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
        excerpt: screenplayCameraExcerpt(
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
  const sceneCoverage: ScreenplayCameraSceneCoverage[] =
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
        hasCameraDirection: inScene.length > 0,
        declared: inScene.filter((m) => m.form === "declared").length,
        prose: inScene.filter((m) => m.form === "prose").length,
        categories: distinctInOrder(inScene.map((m) => m.category)),
        scales: distinctInOrder(
          inScene.flatMap((m) => (m.scale ? [m.scale] : []))),
        angles: distinctInOrder(
          inScene.flatMap((m) => (m.angle ? [m.angle] : []))),
        verbs: distinctInOrder(
          inScene.flatMap((m) => (m.verb ? [m.verb] : []))),
        subjects: distinctInOrder(
          inScene.flatMap((m) => (m.subject ? [m.subject] : []))),
        actionWords: scene.actionWords,
        mentionsPer100ActionWords: scene.actionWords === 0
          ? null
          : round((inScene.length / scene.actionWords) * 100, 4),
        firstMentionElement: inScene[0]?.elementIndex ?? null,
        lastMentionElement:
          inScene[inScene.length - 1]?.elementIndex ?? null,
        opensWithCamera: firstPrinting !== undefined &&
          inScene.some((m) => m.elementIndex === firstPrinting),
        closesWithCamera: inScene.some(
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
    currentRun = scene.hasCameraDirection ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Rows ---------------------------------------------------------------------
  const categoryRows: ScreenplayCameraCategoryRow[] =
    SCREENPLAY_CAMERA_CATEGORIES.map((category) => {
      const records = mentions.filter(
        (mention) => mention.category === category);
      const def = SCREENPLAY_CAMERA_CATEGORY_DEFS.find(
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

  const subjectMap = new Map<string, ScreenplayCameraSubjectRow>();
  for (const mention of mentions) {
    if (mention.subject === null) continue;
    const key = mention.subject.toUpperCase().replace(/\s+/g, " ");
    let row = subjectMap.get(key);
    if (!row) {
      row = {
        subject: mention.subject,
        key,
        count: 0,
        shareOfSubjects: 0,
        categories: [],
        firstElementIndex: mention.elementIndex,
        lastElementIndex: mention.elementIndex,
      };
      subjectMap.set(key, row);
    }
    row.count += 1;
    row.lastElementIndex = mention.elementIndex;
    if (!row.categories.includes(mention.category)) {
      row.categories.push(mention.category);
    }
  }
  const subjectNamedCount = mentions.filter(
    (mention) => mention.subject !== null).length;
  const subjectRows = [...subjectMap.values()]
    .map((row) => ({
      ...row,
      shareOfSubjects: share(row.count, subjectNamedCount),
      categories: [...row.categories].sort(
        (a, b) => (CATEGORY_ORDER.get(a) ?? 0) -
          (CATEGORY_ORDER.get(b) ?? 0)),
    }))
    .sort((a, b) => b.count - a.count ||
      a.subject.localeCompare(b.subject));

  const gaps: ScreenplayCameraGap[] = [];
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

  const thirds: ScreenplayCameraThird[] = ([1, 2, 3] as const)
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
        distinctScales: new Set(
          records.flatMap((m) => (m.scale ? [m.scale] : []))).size,
        scenesStarting: scenesStarting.length,
        scenesWithCamera: scenesStarting.filter((scene) =>
          sceneCoverage[scene.sceneIndex - 1]?.hasCameraDirection).length,
      };
    });

  // -- Summary --------------------------------------------------------------------
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const scenesWithCamera = sceneCoverage.filter(
    (scene) => scene.hasCameraDirection).length;
  const elementMentionCounts = distinctInOrder(
    mentions.map((mention) => mention.elementIndex)).map(
    (elementIndex) => mentions.filter(
      (mention) => mention.elementIndex === elementIndex).length);
  const summary: ScreenplayCameraDepthSummary = {
    elements: elements.length,
    scenes: scan.scenes.length,
    scannedElements: scan.scannedElements,
    actionWords: scan.actionWords,
    mentions: mentions.length,
    distinctCategories: categoryRows.filter(
      (row) => row.count > 0).length,
    distinctScales: new Set(
      mentions.flatMap((m) => (m.scale ? [m.scale] : []))).size,
    distinctAngles: new Set(
      mentions.flatMap((m) => (m.angle ? [m.angle] : []))).size,
    distinctVerbs: new Set(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))).size,
    distinctSubjects: subjectRows.length,
    declared: mentions.filter((m) => m.form === "declared").length,
    prose: mentions.filter((m) => m.form === "prose").length,
    inAction: mentions.filter((m) => m.elementType === "action").length,
    inTransitions: mentions.filter(
      (m) => m.elementType === "transition").length,
    inCentered: mentions.filter(
      (m) => m.elementType === "centered").length,
    genericMentions: mentions.filter(
      (m) => m.category === "camera-mention").length,
    scaleNamed: mentions.filter((m) => m.scale !== null).length,
    angleNamed: mentions.filter((m) => m.angle !== null).length,
    verbNamed: mentions.filter((m) => m.verb !== null).length,
    directionNamed: mentions.filter(
      (m) => m.direction !== null).length,
    modifierCarrying: mentions.filter(
      (m) => m.modifiers.length > 0).length,
    subjectNamed: subjectNamedCount,
    prelude: mentions.filter((m) => m.placement === "prelude").length,
    sceneOpening: mentions.filter(
      (m) => m.placement === "scene-opening").length,
    withinScenes: mentions.filter(
      (m) => m.placement === "within-scene").length,
    sceneClosing: mentions.filter(
      (m) => m.placement === "scene-closing").length,
    noScenes: mentions.filter((m) => m.placement === "no-scenes").length,
    scenesWithCamera,
    scenesWithoutCamera: scan.scenes.length - scenesWithCamera,
    sceneCoverage: share(scenesWithCamera, scan.scenes.length),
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
  const observations: ScreenplayCameraObservation[] = [];
  const observe = (
    code: ScreenplayCameraObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (mentions.length === 0) {
    observe("no-camera-language",
      "No camera language from the lexicon appears in the action, " +
        "transition, or centred elements.");
  }
  if (elements.length > 0 && scan.scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so mentions have no scene " +
        "coverage to sit in.",
      mentions.map((m) => m.elementIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithCamera === scan.scenes.length) {
    observe("all-scenes-covered",
      `All ${scan.scenes.length} scene(s) carry written camera ` +
        "direction.",
      sceneCoverage.map((scene) => scene.sceneIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithCamera === 0) {
    observe("no-scene-covered",
      "Camera language appears only outside the scenes; no scene " +
        "carries any.",
      mentions.map((m) => m.elementIndex));
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scan.scenes.length > 0) {
    observe("long-uncovered-run",
      `The longest run of scenes with no written camera ` +
        `direction is ${longestUncoveredRun} scene(s).`,
      sceneCoverage.filter((scene) => !scene.hasCameraDirection)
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
  if (summary.scaleNamed > 0) {
    observe("scale-wording",
      `Shot-scale wording appears on ${summary.scaleNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctScales} scale(s).`,
      mentions.filter((m) => m.scale !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.scale ? [m.scale] : [])))
        .sort((a, b) => (SCALE_ORDER.get(a) ?? 0) -
          (SCALE_ORDER.get(b) ?? 0)));
  }
  if (summary.angleNamed > 0) {
    observe("angle-wording",
      `Angle wording appears on ${summary.angleNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctAngles} angle(s).`,
      mentions.filter((m) => m.angle !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.angle ? [m.angle] : [])))
        .sort((a, b) => (ANGLE_ORDER.get(a) ?? 0) -
          (ANGLE_ORDER.get(b) ?? 0)));
  }
  if (summary.subjectNamed > 0) {
    observe("subjects-named",
      `${summary.subjectNamed} of ${mentions.length} mention(s) ` +
        `name a subject, ${summary.distinctSubjects} distinct ` +
        "subject(s) in all.",
      mentions.filter((m) => m.subject !== null)
        .map((m) => m.elementIndex),
      subjectRows.map((row) => row.subject));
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
  if (openingScene?.opensWithCamera) {
    observe("opening-camera",
      "The first scene opens with camera language in its first " +
        "printing element.",
      [openingScene.firstMentionElement ?? openingScene.headingElement],
      [openingScene.heading]);
  }
  const closingScene = sceneCoverage[sceneCoverage.length - 1];
  if (closingScene?.closesWithCamera) {
    observe("closing-camera",
      "The last scene closes with camera language in its last " +
        "printing element.",
      [closingScene.lastMentionElement ?? closingScene.headingElement],
      [closingScene.heading]);
  }
  if (mentions.length > 0 &&
      summary.genericMentions === mentions.length) {
    observe("generic-mentions-only",
      "Every mention is a bare camera reference; no move, shot, " +
        "scale, or angle is named.",
      mentions.map((m) => m.elementIndex));
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    categoryRows,
    scaleRows: countRows(
      mentions.flatMap((m) => (m.scale ? [m.scale] : [])),
      SCREENPLAY_CAMERA_SCALES),
    angleRows: countRows(
      mentions.flatMap((m) => (m.angle ? [m.angle] : [])),
      SCREENPLAY_CAMERA_ANGLES),
    verbRows: openCountRows(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))),
    directionRows: openCountRows(
      mentions.flatMap((m) => (m.direction ? [m.direction] : []))),
    modifierRows: openCountRows(
      mentions.flatMap((m) => m.modifiers)),
    elementTypeRows: countRows(
      mentions.map((m) => m.elementType),
      SCREENPLAY_CAMERA_SCANNED_TYPES as readonly
        ScreenplayCameraScannedType[]),
    formRows: countRows(
      mentions.map((m) => m.form),
      ["declared", "prose"] as const),
    casingRows: countRows(
      mentions.map((m) => m.casing),
      ["uppercase", "lowercase", "capitalised", "mixed",
        "no-letters"] as const),
    placementRows: countRows(
      mentions.map((m) => m.placement),
      SCREENPLAY_CAMERA_PLACEMENTS),
    subjectRows,
    sceneCoverage,
    gaps,
    thirds,
    observations,
    method: [
      "Only action, transition, and centred elements are scanned, " +
        "with the fixed phrase lexicon exported in " +
        "SCREENPLAY_CAMERA_PHRASES; dialogue, lyrics, character, " +
        "parenthetical, scene-heading, note, boneyard, section, " +
        "and synopsis elements are never scanned. A longer phrase " +
        "wins over an overlapping shorter one, so each span of " +
        "camera language counts once, in one category, with " +
        "scale / angle / verb / direction / modifiers / subject " +
        "as separate fields.",
      "Ambiguous bare words are fenced: \"pan\" and \"tilt\" need " +
        "a direction, a camera / \"we\" subject, or declaration " +
        "form; bare \"INSERT\" and the scale abbreviations count " +
        "only in uppercase; movement verbs count with a camera " +
        "or \"we\" subject or in a named phrase. The lexicon " +
        "reads the words on the page, not the intent behind them.",
      "Form is a surface shape: declared means uppercase, " +
        "element- or sentence-opening, or written in a transition " +
        "/ centred element; prose means the mention sits inside " +
        "an action sentence. Placement reads the scene the " +
        "element sits in: prelude before the first heading, " +
        "scene-opening for a scene's first printing element " +
        "after its heading, scene-closing for its last or for a " +
        "transition / centred mention in its closing tail, " +
        "within-scene otherwise.",
      resolved.includeGenericCameraMentions
        ? "Bare camera references (\"the camera\", \"we see\", " +
          "\"into camera\") count as the camera-mention category, " +
          "apart from named moves and shots."
        : "Bare camera references were not counted in this " +
          "report; only named moves, shots, scales, and angles.",
      "Scale, angle, casing, form, element-type, and placement " +
        "row shares are of all mentions; verb, direction, and " +
        "modifier row shares are of the mentions carrying that " +
        "field (a mention can carry several modifiers). Subject " +
        "shares are of subject-naming mentions. Page positions " +
        "reuse the paginateScript estimate; thirds divide the " +
        "element list into three equal spans. Excerpts strip " +
        "inline [[notes]] and emphasis markers and truncate at " +
        `${resolved.excerptChars} characters; mention spans ` +
        "index into the original element text.",
    ],
  };
}

/** Every camera mention, classified and placed, in order. */
export function extractScreenplayCameraDirections(
  script: ScreenplayScript,
  options: ScreenplayCameraDepthOptions = {},
): ScreenplayCameraMention[] {
  return buildScreenplayCameraDepthReport(script, options).mentions;
}

/** Per-scene camera coverage, in scene order. */
export function extractScreenplayCameraSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplayCameraDepthOptions = {},
): ScreenplayCameraSceneCoverage[] {
  return buildScreenplayCameraDepthReport(script, options).sceneCoverage;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayCameraDepthOptions {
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
export function renderScreenplayCameraDepthReport(
  report: ScreenplayCameraDepthReport,
  options: RenderScreenplayCameraDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Camera depth — the camera language on the page");
  lines.push("");
  lines.push(
    `Elements: ${summary.elements} · Scenes: ${summary.scenes} · ` +
      `Scanned elements: ${summary.scannedElements} · Mentions: ` +
      `${summary.mentions} · Estimated pages: ` +
      `${summary.estimatedPages}`,
  );
  lines.push(
    `Declared: ${summary.declared} · Prose: ${summary.prose} · ` +
      `In action: ${summary.inAction} · In transitions: ` +
      `${summary.inTransitions} · In centred: ${summary.inCentered} · ` +
      `Generic camera references: ${summary.genericMentions}`,
  );
  lines.push(
    `Scenes with camera direction: ${summary.scenesWithCamera} of ` +
      `${summary.scenes} (${percent(summary.sceneCoverage)}) · ` +
      `Longest uncovered run: ${summary.longestUncoveredRun} · ` +
      `Distinct categories: ${summary.distinctCategories} · ` +
      `Scales: ${summary.distinctScales} · Angles: ` +
      `${summary.distinctAngles} · Verbs: ${summary.distinctVerbs}`,
  );
  lines.push(
    `First mention: ${summary.firstMention ?? "—"} · Last ` +
      `mention: ${summary.lastMention ?? "—"} · Subjects named: ` +
      `${summary.subjectNamed} (${summary.distinctSubjects} distinct)`,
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
    rows: Array<ScreenplayCameraCountRow<string>>,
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
  wording("Shot scale wording", report.scaleRows);
  wording("Angle wording", report.angleRows);
  wording("Movement verbs", report.verbRows);
  wording("Directions", report.directionRows);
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
            `${scene.opensWithCamera ? "yes" : "no"} | ` +
            `${scene.closesWithCamera ? "yes" : "no"} |`,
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
      lines.push("No camera language in the scanned elements.");
    } else {
      lines.push(
        "| # | Element | Evidence | Category | Scale | Angle | Verb | Direction | Subject | Form | Scene | Placement | Page est. |",
      );
      lines.push(
        "| ---: | ---: | --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- | ---: |");
      const maxMentions = options.maxMentions ?? report.mentions.length;
      const shown = report.mentions.slice(0, Math.max(0, maxMentions));
      for (const mention of shown) {
        lines.push(
          `| ${mention.position} | ${mention.elementIndex} | ` +
            `${cell(mention.evidence)} | ${mention.category} | ` +
            `${mention.scale ?? "—"} | ${mention.angle ?? "—"} | ` +
            `${mention.verb ?? "—"} | ${mention.direction ?? "—"} | ` +
            `${cell(mention.subject ?? "—")} | ${mention.form} | ` +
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

  lines.push("## Subjects named");
  lines.push("");
  if (report.subjectRows.length === 0) {
    lines.push("No subjects named.");
  } else {
    lines.push("| Subject | Count | Share | Categories |");
    lines.push("| --- | ---: | ---: | --- |");
    for (const row of report.subjectRows) {
      lines.push(
        `| ${cell(row.subject)} | ${row.count} | ` +
          `${percent(row.shareOfSubjects)} | ` +
          `${cell(row.categories.join(", "))} |`);
    }
  }
  lines.push("");

  lines.push("## Spacing by third");
  lines.push("");
  lines.push(
    "| Third | Mentions | Declared | Prose | Categories | Scales | Scenes starting | With camera |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.mentions} | ${third.declared} | ` +
        `${third.prose} | ${third.distinctCategories} | ` +
        `${third.distinctScales} | ${third.scenesStarting} | ` +
        `${third.scenesWithCamera} |`,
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
