// VersoPad screenplay transition depth (wave 24 / lane 5) — a
// descriptive map of how the script gets from one piece of writing
// to the next: the explicit transition elements on the page
// ("FADE IN:", "SMASH CUT TO:", "DISSOLVE TO: FLASHBACK"), where
// each one sits (before the first scene, between scenes, inside a
// scene, at the close), what changes across the scene joints they
// mark or leave unmarked, and the transition language written
// inside action lines instead of as transition elements.
//
// This is the joint companion to the neighbouring lenses:
// formatDepth reads transition punctuation and casing as page
// geometry, coverage tallies transition labels, openingDepth reads
// fade-ins among the opening markers, and productionDepth counts
// location-to-location moves for a breakdown. This module reads
// the joins themselves:
//   1. Form — every transition element classified by head
//      (cut / smash cut / dissolve / fade / wipe / …), destination
//      ("TO: CLOSE-UP", "TO BLACK", "TO: FLASHBACK"), modifiers
//      ("SLOW DISSOLVE"), punctuation, casing, and whether the
//      written form is one of the standard forms or a variant.
//   2. Placement — before-first-scene, between-scenes,
//      within-scene, and closing positions, with the printing
//      elements on either side, page-estimate position, script
//      third, and clusters of consecutive transitions.
//   3. Scene joints — every adjacent scene pair, explicit (a
//      between-scenes transition marks it) or implicit (the next
//      heading simply follows), and what changes across it:
//      location, sublocation, time, day/night, interior/exterior,
//      qualifiers, and the cued speakers on either side. The entry
//      joint (prelude into scene 1) and exit joint (last scene to
//      the end) are read the same way.
//   4. Action mentions — transition language inside action and
//      centred lines ("we cut to", "the image dissolves to
//      white"), counted apart from transition elements, never
//      merged with them.
//   5. Spacing — gaps between transitions in elements, scenes,
//      and estimated pages; density per scene, page, and hundred
//      elements; and the longest run of implicit joints.
//
// Descriptive only, throughout: a category is a surface shape of
// the words on the page, never a claim about what a cut achieves.
// A script that marks every joint "CUT TO:" and a script with no
// transition elements at all are reported in the same neutral
// terms. Nothing here scores, grades, ranks, or advises, and no
// density or gap figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model, its
// pagination estimate, the detailed heading parser, and the
// location-name normaliser. No mutation of the input script. Word
// counts and mention matching strip inline [[notes]] and Fountain
// emphasis markers (they do not print); masking replaces them with
// spaces so mention spans still index into the original text.
// Speaker identity groups case-insensitively; the display name is
// the first form seen.

import { paginateScript } from "./fountain";
import type {
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";
import { parseSceneHeadingDetailed } from "./depth";
import type { DetailedSceneHeading } from "./depth";
import { normalizeScreenplayLocationKey } from "./locationDepth";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayTransitionDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Scan action and centred lines for transition language
   *  (default true). Mentions are reported apart from explicit
   *  transition elements either way. */
  includeActionMentions?: boolean;
  /** Implicit-joint run length at/above which the long implicit
   *  run observation is raised (default 4, clamped 2..50).
   *  Descriptive threshold only. */
  implicitRunThreshold?: number;
  /** Lines per page for the pagination estimate behind page
   *  positions and gaps (default: the Fountain default). */
  linesPerPage?: number;
}

interface ResolvedOptions {
  excerptChars: number;
  includeActionMentions: boolean;
  implicitRunThreshold: number;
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
  options: ScreenplayTransitionDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeActionMentions: options.includeActionMentions !== false,
    implicitRunThreshold: clampInt(
      options.implicitRunThreshold, 4, 2, 50),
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
export function screenplayTransitionExcerpt(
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

function speakerKeyOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ").toUpperCase();
}

function speakerDisplayOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ");
}

// ---------------------------------------------------------------------------
// Transition taxonomy
// ---------------------------------------------------------------------------

/** Head categories for a transition element, in canonical report
 *  order. Specific heads win over general ones: "SMASH CUT TO:"
 *  is a smash cut, not a plain cut; "FADE TO BLACK." is its own
 *  category, not a fade-out. */
export const SCREENPLAY_TRANSITION_CATEGORIES = [
  "fade-in",
  "fade-out",
  "fade-to-black",
  "fade-to-white",
  "dip",
  "cut",
  "smash-cut",
  "match-cut",
  "jump-cut",
  "dissolve",
  "wipe",
  "iris",
  "push-slide",
  "freeze",
  "return",
  "intercut",
  "other-to",
  "other",
] as const;
export type ScreenplayTransitionCategory =
  (typeof SCREENPLAY_TRANSITION_CATEGORIES)[number];

export interface ScreenplayTransitionCategoryDef {
  category: ScreenplayTransitionCategory;
  label: string;
  description: string;
  /** Canonical written forms read as this category, exported so
   *  the classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_TRANSITION_CATEGORY_DEFS:
  readonly ScreenplayTransitionCategoryDef[] = [
    { category: "fade-in", label: "Fade in",
      description: "\"FADE IN:\", \"FADE UP:\", \"FADE IN ON:\".",
      examples: ["FADE IN", "FADE UP", "FADE IN ON"] },
    { category: "fade-out", label: "Fade out",
      description: "\"FADE OUT.\", \"FADE DOWN.\" with no colour named.",
      examples: ["FADE OUT", "FADE DOWN"] },
    { category: "fade-to-black", label: "Fade to black",
      description: "\"FADE TO BLACK.\", \"FADE OUT TO BLACK.\".",
      examples: ["FADE TO BLACK", "FADE OUT TO BLACK"] },
    { category: "fade-to-white", label: "Fade to white",
      description: "\"FADE TO WHITE.\", \"FADE OUT TO WHITE.\".",
      examples: ["FADE TO WHITE", "FADE OUT TO WHITE"] },
    { category: "dip", label: "Dip",
      description: "\"DIP TO BLACK:\", \"DIP TO WHITE:\", \"DIP TO RED:\".",
      examples: ["DIP TO BLACK", "DIP TO WHITE", "DIP TO RED"] },
    { category: "cut", label: "Cut",
      description: "Plain \"CUT TO:\" and \"CUT AWAY TO:\".",
      examples: ["CUT TO", "CUT AWAY TO"] },
    { category: "smash-cut", label: "Smash cut",
      description: "\"SMASH CUT TO:\", \"SMASH TO:\".",
      examples: ["SMASH CUT TO", "SMASH TO"] },
    { category: "match-cut", label: "Match cut",
      description: "\"MATCH CUT TO:\", \"MATCH TO:\".",
      examples: ["MATCH CUT TO", "MATCH TO"] },
    { category: "jump-cut", label: "Jump cut",
      description: "\"JUMP CUT TO:\".",
      examples: ["JUMP CUT TO", "JUMP CUT"] },
    { category: "dissolve", label: "Dissolve",
      description: "\"DISSOLVE TO:\", \"CROSS DISSOLVE TO:\", \"CROSSFADE TO:\".",
      examples: ["DISSOLVE TO", "CROSS DISSOLVE TO", "CROSSFADE TO"] },
    { category: "wipe", label: "Wipe",
      description: "\"WIPE TO:\", \"WIPE LEFT TO:\".",
      examples: ["WIPE TO", "WIPE LEFT TO"] },
    { category: "iris", label: "Iris",
      description: "\"IRIS IN:\", \"IRIS OUT.\".",
      examples: ["IRIS IN", "IRIS OUT"] },
    { category: "push-slide", label: "Push / slide / whip",
      description: "\"PUSH TO:\", \"SLIDE TO:\", \"WHIP PAN TO:\".",
      examples: ["PUSH TO", "SLIDE TO", "WHIP PAN TO"] },
    { category: "freeze", label: "Freeze",
      description: "\"FREEZE FRAME.\", \"FREEZE ON:\", \"HOLD ON:\".",
      examples: ["FREEZE FRAME", "FREEZE ON", "HOLD ON"] },
    { category: "return", label: "Return",
      description: "\"BACK TO:\", \"RETURN TO:\", \"CUT BACK TO:\", \"RESUME:\".",
      examples: ["BACK TO", "RETURN TO", "CUT BACK TO", "RESUME"] },
    { category: "intercut", label: "Intercut",
      description: "\"INTERCUT WITH:\", \"INTERCUT BETWEEN:\".",
      examples: ["INTERCUT WITH", "INTERCUT BETWEEN"] },
    { category: "other-to", label: "Other \"… TO:\"",
      description: "Ends in \"TO:\" with no recognised head: \"SPIN TO:\".",
      examples: ["SPIN TO", "ZOOM TO"] },
    { category: "other", label: "Other",
      description: "No recognised head and no \"TO:\": a custom forced line.",
      examples: ["LATER", "THE END"] },
  ];

/** Canonical forms (uppercase, terminal punctuation removed) read
 *  as the standard written forms. Anything else is a variant form,
 *  reported as written; neither is a verdict. */
export const SCREENPLAY_TRANSITION_STANDARD_FORMS: readonly string[] = [
  "FADE IN", "FADE OUT", "FADE TO BLACK", "FADE TO WHITE",
  "DIP TO BLACK", "DIP TO WHITE", "CUT TO", "SMASH CUT TO",
  "MATCH CUT TO", "JUMP CUT TO", "DISSOLVE TO", "CROSS DISSOLVE TO",
  "WIPE TO", "IRIS IN", "IRIS OUT", "BACK TO", "INTERCUT WITH",
];

const STANDARD_FORM_SET = new Set(SCREENPLAY_TRANSITION_STANDARD_FORMS);

/** Speed / quality / direction words read as modifiers wherever
 *  they stand in the transition ("SLOW DISSOLVE TO:", "WIPE LEFT"). */
export const SCREENPLAY_TRANSITION_MODIFIERS: readonly string[] = [
  "SLOW", "SLOWLY", "QUICK", "QUICKLY", "FAST", "LONG", "SHORT",
  "HARD", "SOFT", "SUDDEN", "SUDDENLY", "GRADUAL", "GRADUALLY",
  "SHARP", "ABRUPT", "ABRUPTLY", "GENTLE", "GENTLY", "VIOLENT",
  "LEFT", "RIGHT", "UP", "DOWN", "UPWARD", "DOWNWARD", "DIAGONAL",
  "CIRCLE", "CLOCKWISE",
];

const MODIFIER_SET = new Set(SCREENPLAY_TRANSITION_MODIFIERS);

export type ScreenplayTransitionDestinationKind =
  | "none"
  | "black"
  | "white"
  | "colour"
  | "shot"
  | "time-shift"
  | "title-credit"
  | "scene"
  | "other";

export const SCREENPLAY_TRANSITION_DESTINATION_KINDS: readonly
  ScreenplayTransitionDestinationKind[] = [
    "none", "black", "white", "colour", "shot", "time-shift",
    "title-credit", "scene", "other",
  ];

const COLOUR_WORDS = new Set([
  "RED", "BLUE", "GREEN", "YELLOW", "ORANGE", "PURPLE", "PINK",
  "GREY", "GRAY", "GOLD", "SILVER", "SEPIA",
]);

const SHOT_WORDS = new Set([
  "CLOSE-UP", "CLOSEUP", "CLOSE", "WIDE", "INSERT", "POV",
  "ANGLE", "SHOT", "AERIAL", "OVERHEAD", "DETAIL", "ECU", "CU",
  "MS", "WS", "TWO-SHOT", "OTS", "REVERSE", "TRACKING",
]);

const TIME_SHIFT_PHRASES = [
  "FLASHBACK", "FLASH-FORWARD", "FLASH FORWARD", "PRESENT DAY",
  "BACK TO PRESENT", "EARLIER", "LATER", "YEARS", "MONTHS",
  "WEEKS", "DAYS AGO", "THE PAST", "DREAM", "NIGHTMARE",
  "MEMORY", "FANTASY",
];

const TITLE_CREDIT_PHRASES = [
  "TITLE", "TITLES", "CREDIT", "CREDITS", "TITLE CARD",
  "MAIN TITLES", "OPENING TITLES",
];

function destinationKindOf(
  destination: string | null,
): ScreenplayTransitionDestinationKind {
  if (destination === null || destination === "") return "none";
  const upper = destination.toUpperCase();
  if (upper === "BLACK") return "black";
  if (upper === "WHITE") return "white";
  const tokens = upper.match(/[A-Z0-9]+(?:-[A-Z0-9]+)?/g) ?? [];
  if (tokens.length === 1 && COLOUR_WORDS.has(tokens[0])) return "colour";
  if (TIME_SHIFT_PHRASES.some((phrase) => upper.includes(phrase))) {
    return "time-shift";
  }
  if (TITLE_CREDIT_PHRASES.some(
    (phrase) => upper === phrase || upper.startsWith(`${phrase} `))) {
    return "title-credit";
  }
  if (tokens.some((token) => SHOT_WORDS.has(token))) return "shot";
  if (/^(INT|EXT|EST|I\/E)\b/.test(upper)) return "scene";
  return "other";
}

interface HeadPattern {
  category: ScreenplayTransitionCategory;
  pattern: RegExp;
  /** Destination fixed by the head itself ("FADE TO BLACK"). */
  destination?: string;
}

/** Ordered specific-first. Patterns search the canonical text, so
 *  a leading modifier ("SLOW DISSOLVE TO:") still finds its head. */
const HEAD_PATTERNS: readonly HeadPattern[] = [
  { category: "fade-to-black",
    pattern: /\bFADE(?:S|D)?\s+(?:OUT\s+)?(?:TO|INTO)\s+BLACK\b/,
    destination: "BLACK" },
  { category: "fade-to-white",
    pattern: /\bFADE(?:S|D)?\s+(?:OUT\s+)?(?:TO|INTO)\s+WHITE\b/,
    destination: "WHITE" },
  { category: "dip",
    pattern: /\bDIP\s+(?:TO|INTO)\s+([A-Z]+)\b/ },
  { category: "smash-cut",
    pattern: /\bSMASH(?:\s+CUT)?\b/ },
  { category: "match-cut",
    pattern: /\bMATCH(?:\s+CUT)?\b/ },
  { category: "jump-cut",
    pattern: /\bJUMP\s+CUT\b/ },
  { category: "dissolve",
    pattern: /\b(?:CROSS[\s-]?DISSOLVE|CROSS[\s-]?FADE|DISSOLVE)\b/ },
  { category: "fade-in",
    pattern: /\bFADE(?:S|D)?\s+(?:IN|UP)\b/ },
  { category: "fade-out",
    pattern: /\bFADE(?:S|D)?\s+(?:OUT|DOWN)\b/ },
  { category: "iris",
    pattern: /\bIRIS\s+(?:IN|OUT)\b/ },
  { category: "wipe",
    pattern: /\bWIPE\b/ },
  { category: "push-slide",
    pattern: /\b(?:WHIP\s+PAN|SWISH\s+PAN|PUSH|SLIDE)\b/ },
  { category: "freeze",
    pattern: /\b(?:FREEZE(?:\s+FRAME)?|HOLD\s+ON)\b/ },
  { category: "return",
    pattern: /\b(?:CUT\s+BACK|BACK|RETURN|RESUME)\b/ },
  { category: "intercut",
    pattern: /\bINTERCUT\b/ },
  { category: "cut",
    pattern: /\bCUT(?:\s+AWAY)?\b/ },
];

export type ScreenplayTransitionPunctuation =
  | "colon"
  | "period"
  | "ellipsis"
  | "exclamation"
  | "none"
  | "other";

export type ScreenplayTransitionCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

export interface ScreenplayTransitionClassification {
  /** Text as supplied, whitespace collapsed. */
  text: string;
  /** Uppercase form, terminal punctuation removed, notes stripped. */
  canonical: string;
  category: ScreenplayTransitionCategory;
  /** The matched head phrase in the canonical text, or null. */
  head: string | null;
  /** Every recognised head in the element, in written order. More
   *  than one means a compound element ("FADE OUT. CUT TO:"); the
   *  category is the first head's. */
  compoundCategories: ScreenplayTransitionCategory[];
  /** Text after the head ("CLOSE-UP" in "CUT TO: CLOSE-UP"), in
   *  canonical uppercase, or null when the head names nothing. */
  destination: string | null;
  destinationKind: ScreenplayTransitionDestinationKind;
  /** Modifier words present, in written order. */
  modifiers: string[];
  punctuation: ScreenplayTransitionPunctuation;
  casing: ScreenplayTransitionCasing;
  words: number;
  /** Canonical form is one of the standard written forms. */
  isStandardForm: boolean;
  /** Canonical form ends in "TO". */
  endsWithTo: boolean;
}

function punctuationOf(text: string): ScreenplayTransitionPunctuation {
  const trimmed = text.trim();
  if (trimmed.endsWith("...") || trimmed.endsWith("…")) return "ellipsis";
  if (trimmed.endsWith(":")) return "colon";
  if (trimmed.endsWith(".")) return "period";
  if (trimmed.endsWith("!")) return "exclamation";
  if (/[A-Za-z0-9]$/.test(trimmed)) return "none";
  return "other";
}

function casingOf(text: string): ScreenplayTransitionCasing {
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

/**
 * Classify one transition element's text. Pure surface reading:
 * the first recognised head sets the category, every recognised
 * head is listed, and the destination is whatever follows the
 * first head once a leading "TO / INTO / WITH / BETWEEN / ON"
 * is set aside.
 */
export function classifyScreenplayTransitionText(
  text: string,
): ScreenplayTransitionClassification {
  const collapsed = screenplayTransitionExcerpt(text, 400);
  const canonical = maskText(text)
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .replace(/[:.…!]+$/, "")
    .trim();
  interface HeadMatch {
    category: ScreenplayTransitionCategory;
    head: string;
    start: number;
    end: number;
    destination?: string;
    captured?: string;
  }
  const matches: HeadMatch[] = [];
  for (const { category, pattern, destination } of HEAD_PATTERNS) {
    const found = pattern.exec(canonical);
    if (!found) continue;
    matches.push({
      category,
      head: found[0],
      start: found.index,
      end: found.index + found[0].length,
      destination,
      captured: found[1],
    });
  }
  // Written order; at the same start the longer head wins and a
  // head overlapped by an earlier longer one is not recounted.
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const heads: HeadMatch[] = [];
  for (const match of matches) {
    if (heads.some((kept) => match.start < kept.end)) continue;
    heads.push(match);
  }
  const primary = heads[0] ?? null;
  let category: ScreenplayTransitionCategory;
  let destination: string | null = null;
  if (primary) {
    category = primary.category;
    if (primary.destination !== undefined) {
      destination = primary.destination;
    } else if (primary.captured !== undefined) {
      destination = primary.captured;
    } else {
      // Set aside leading joiners and modifiers ("WIPE LEFT TO:"
      // names no destination; "CUT TO: CLOSE-UP" names one).
      const stripLead = (raw: string): string => {
        let rest = raw.replace(/^[\s:.\-—]+/, "").trim();
        let seenJoiner = false;
        for (;;) {
          const lead = /^([A-Z]+)\b[\s:.\-—]*/.exec(rest);
          if (!lead) break;
          const word = lead[1];
          const isJoiner =
            ["TO", "INTO", "WITH", "BETWEEN", "ON"].includes(word);
          // Modifiers are set aside only before the joiner, so
          // "CUT TO: LONG SHOT" keeps its destination whole.
          if (!isJoiner && (seenJoiner || !MODIFIER_SET.has(word))) {
            break;
          }
          if (isJoiner) seenJoiner = true;
          rest = rest.slice(lead[0].length).trim();
        }
        return rest.replace(/[\s:.\-—]+$/, "").trim();
      };
      // A second head's text is not this head's destination.
      const second = heads[1];
      const bounded = stripLead(
        second
          ? canonical.slice(primary.end, second.start)
          : canonical.slice(primary.end));
      destination = bounded === "" ? null : bounded;
    }
  } else {
    category = /\bTO$/.test(canonical) ? "other-to" : "other";
  }
  const modifiers = (canonical.match(/[A-Z]+/g) ?? [])
    .filter((token) => MODIFIER_SET.has(token));
  return {
    text: collapsed,
    canonical,
    category,
    head: primary?.head ?? null,
    compoundCategories: heads.map((head) => head.category),
    destination,
    destinationKind: destinationKindOf(destination),
    modifiers,
    punctuation: punctuationOf(collapsed),
    casing: casingOf(collapsed),
    words: countWords(text),
    isStandardForm: STANDARD_FORM_SET.has(canonical),
    endsWithTo: /\bTO$/.test(canonical),
  };
}

// ---------------------------------------------------------------------------
// Transition language inside action / centred lines
// ---------------------------------------------------------------------------

/** Phrases read as transition language when they appear inside an
 *  action or centred element. Dialogue and lyrics are never
 *  scanned: there the same words are something a character says.
 *  Longer phrases win over overlapping shorter ones, so "smash
 *  cut to" counts once, as a smash cut. */
export const SCREENPLAY_TRANSITION_MENTION_PHRASES: ReadonlyArray<{
  category: ScreenplayTransitionCategory;
  phrases: readonly string[];
}> = [
  { category: "fade-to-black", phrases: [
    "fade to black", "fades to black", "faded to black",
    "fading to black",
  ] },
  { category: "fade-to-white", phrases: [
    "fade to white", "fades to white", "faded to white",
    "fading to white",
  ] },
  { category: "dip", phrases: [
    "dip to black", "dips to black", "dip to white",
    "dips to white",
  ] },
  { category: "smash-cut", phrases: [
    "smash cut to", "smash cut", "smash cuts to",
  ] },
  { category: "match-cut", phrases: [
    "match cut to", "match cut", "match cuts to",
  ] },
  { category: "jump-cut", phrases: [
    "jump cut to", "jump cut", "jump cuts to",
  ] },
  { category: "dissolve", phrases: [
    "cross dissolve to", "cross-dissolve to", "crossfade to",
    "cross-fade to", "dissolve to", "dissolves to",
    "dissolving to", "dissolved to",
  ] },
  { category: "fade-in", phrases: [
    "fade in", "fades in", "faded in", "fading in", "fade up",
    "fades up",
  ] },
  { category: "fade-out", phrases: [
    "fade out", "fades out", "faded out", "fading out",
    "fade down", "fades down",
  ] },
  { category: "iris", phrases: ["iris in", "iris out"] },
  { category: "wipe", phrases: [
    "wipe to", "wipes to", "wiping to",
  ] },
  { category: "push-slide", phrases: [
    "whip pan to", "whip pan", "swish pan to", "push in to",
    "slide to", "slides to",
  ] },
  { category: "freeze", phrases: [
    "freeze frame", "freeze-frame", "freezes on", "freeze on",
  ] },
  { category: "intercut", phrases: [
    "intercut with", "intercut between", "intercutting with",
  ] },
  { category: "cut", phrases: [
    "we cut to", "cut to", "cuts to", "cutting to", "cut away to",
  ] },
];

const MENTION_PATTERNS: ReadonlyArray<{
  category: ScreenplayTransitionCategory;
  pattern: RegExp;
}> = SCREENPLAY_TRANSITION_MENTION_PHRASES.flatMap((entry) =>
  entry.phrases.map((phrase) => ({
    category: entry.category,
    pattern: new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(phrase).replace(/ /g, "\\s+")}` +
        `(?![a-z0-9'])`,
      "g",
    ),
  })),
);

const CATEGORY_ORDER = new Map<string, number>(
  SCREENPLAY_TRANSITION_CATEGORIES.map(
    (category, index) => [category, index]),
);

export interface ScreenplayTransitionMentionMatch {
  category: ScreenplayTransitionCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
}

/**
 * Transition-language matches in one text, in span order. A match
 * overlapping a longer match is dropped: the longer phrase is the
 * one counted.
 */
export function classifyScreenplayTransitionMentionText(
  text: string,
): ScreenplayTransitionMentionMatch[] {
  const lower = maskText(text).toLowerCase();
  const all: ScreenplayTransitionMentionMatch[] = [];
  for (const { category, pattern } of MENTION_PATTERNS) {
    pattern.lastIndex = 0;
    let found: RegExpExecArray | null;
    while ((found = pattern.exec(lower)) !== null) {
      all.push({
        category,
        evidence: text.slice(found.index, found.index + found[0].length),
        start: found.index,
        end: found.index + found[0].length,
      });
      if (pattern.lastIndex === found.index) pattern.lastIndex += 1;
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
              otherIndex < index)),
      ),
  );
  return kept.sort(
    (a, b) => a.start - b.start || b.end - a.end);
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
  parsed: DetailedSceneHeading;
  speakers: string[];
  speakerKeys: string[];
  actionWords: number;
  spokenWords: number;
}

interface ScriptScan {
  scenes: SceneRecord[];
  /** Scene containing each element, or null in the prelude. */
  elementScene: Array<SceneRecord | null>;
  printingIndexes: number[];
}

function scanScript(script: ScreenplayScript): ScriptScan {
  const scenes: SceneRecord[] = [];
  const elementScene: Array<SceneRecord | null> = [];
  const printingIndexes: number[] = [];
  let current: SceneRecord | null = null;
  const speakerDisplay = new Map<string, string>();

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
        parsed: parseSceneHeadingDetailed(element.text, {
          sceneNumber: element.sceneNumber ?? null,
        }),
        speakers: [],
        speakerKeys: [],
        actionWords: 0,
        spokenWords: 0,
      };
      scenes.push(current);
    }
    elementScene.push(current);
    if (PRINTING_TYPES.has(element.type)) {
      printingIndexes.push(elementIndex);
    }
    if (current) {
      if (element.type === "action") {
        current.actionWords += countWords(element.text);
      } else if (element.type === "dialogue" ||
          element.type === "lyrics") {
        current.spokenWords += countWords(element.text);
      } else if (element.type === "character") {
        const key = speakerKeyOf(element.text);
        if (key !== "" && !current.speakerKeys.includes(key)) {
          if (!speakerDisplay.has(key)) {
            speakerDisplay.set(key, speakerDisplayOf(element.text));
          }
          current.speakerKeys.push(key);
          current.speakers.push(speakerDisplay.get(key) ?? key);
        }
      }
    }
  });
  return { scenes, elementScene, printingIndexes };
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export type ScreenplayTransitionPosition =
  | "before-first-scene"
  | "between-scenes"
  | "within-scene"
  | "closing"
  | "no-scenes";

export const SCREENPLAY_TRANSITION_POSITIONS: readonly
  ScreenplayTransitionPosition[] = [
    "before-first-scene", "between-scenes", "within-scene",
    "closing", "no-scenes",
  ];

export interface ScreenplayTransitionNeighbour {
  elementIndex: number;
  type: ScreenplayElementType;
  excerpt: string;
}

export interface ScreenplayTransitionRecord {
  /** 1-based position among transition elements. */
  position: number;
  elementIndex: number;
  text: string;
  canonical: string;
  category: ScreenplayTransitionCategory;
  head: string | null;
  compoundCategories: ScreenplayTransitionCategory[];
  destination: string | null;
  destinationKind: ScreenplayTransitionDestinationKind;
  modifiers: string[];
  punctuation: ScreenplayTransitionPunctuation;
  casing: ScreenplayTransitionCasing;
  words: number;
  isStandardForm: boolean;
  endsWithTo: boolean;
  /** The source used the ">" forcing marker, when recorded. */
  forced: boolean;
  placement: ScreenplayTransitionPosition;
  /** Scene the element sits in, or null in the prelude. */
  sceneIndex: number | null;
  /** Scene before the joint this transition marks or sits in. */
  fromSceneIndex: number | null;
  /** Next scene heading after the element, or null. */
  toSceneIndex: number | null;
  fromHeading: string | null;
  toHeading: string | null;
  previousPrinting: ScreenplayTransitionNeighbour | null;
  nextPrinting: ScreenplayTransitionNeighbour | null;
  /** First printing element of the script. */
  isOpeningElement: boolean;
  /** Last printing element of the script. */
  isClosingElement: boolean;
  /** Consecutive transitions separated only by non-printing
   *  elements share a cluster; size 1 is a lone transition. */
  clusterId: number;
  clusterSize: number;
  indexInCluster: number;
  pageEstimate: number | null;
  /** elementIndex / total elements. */
  shareOfElements: number;
  /** Estimated-page position as a share of the script's length. */
  shareOfEstimatedPages: number | null;
  /** Script third by element position (1..3). */
  third: 1 | 2 | 3;
  /** Elements since the previous transition, or null for the first. */
  elementsSincePrevious: number | null;
}

export interface ScreenplayTransitionMention {
  category: ScreenplayTransitionCategory;
  evidence: string;
  elementIndex: number;
  elementType: "action" | "centered";
  sceneIndex: number | null;
  start: number;
  end: number;
  excerpt: string;
}

export type ScreenplaySceneJointChangeKind =
  | "same-place-same-time"
  | "same-place-new-time"
  | "new-place-same-time"
  | "new-place-new-time"
  | "unknown";

export interface ScreenplaySceneJoint {
  /** 1-based joint index; joint i joins scene i to scene i + 1. */
  jointIndex: number;
  fromSceneIndex: number;
  toSceneIndex: number;
  fromHeading: string;
  toHeading: string;
  fromLocation: string | null;
  toLocation: string | null;
  fromTimeOfDay: string | null;
  toTimeOfDay: string | null;
  /** Null when either side names no location / time / prefix. */
  locationChanged: boolean | null;
  sublocationChanged: boolean | null;
  timeChanged: boolean | null;
  dayNightChanged: boolean | null;
  interiorExteriorChanged: boolean | null;
  qualifiersChanged: boolean;
  changeKind: ScreenplaySceneJointChangeKind;
  /** Between-scenes transition elements marking this joint. */
  explicitTransitionElements: number[];
  explicitCategories: ScreenplayTransitionCategory[];
  /** Category of the last explicit transition, or null. */
  primaryCategory: ScreenplayTransitionCategory | null;
  explicit: boolean;
  /** Cued in both scenes / first cued in the later scene / cued
   *  in the earlier scene and not the later, display names. */
  sharedSpeakers: string[];
  newSpeakers: string[];
  departingSpeakers: string[];
  fromActionWords: number;
  toActionWords: number;
  fromSpokenWords: number;
  toSpokenWords: number;
}

export interface ScreenplayTransitionBoundary {
  /** Transition elements on this boundary, in element order. */
  transitionElements: number[];
  categories: ScreenplayTransitionCategory[];
  primaryCategory: ScreenplayTransitionCategory | null;
  /** Heading on the scene side of the boundary, or null. */
  heading: string | null;
  sceneIndex: number | null;
}

export interface ScreenplayTransitionCategoryRow {
  category: ScreenplayTransitionCategory;
  label: string;
  count: number;
  shareOfTransitions: number;
  distinctForms: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
  betweenScenes: number;
  withinScenes: number;
  mentions: number;
}

export interface ScreenplayTransitionFormRow {
  canonical: string;
  category: ScreenplayTransitionCategory;
  count: number;
  shareOfTransitions: number;
  /** Written forms grouped under this canonical form. */
  variants: Array<{ form: string; count: number }>;
  isStandardForm: boolean;
  firstElementIndex: number;
  lastElementIndex: number;
}

export interface ScreenplayTransitionCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayTransitionGap {
  fromElementIndex: number;
  toElementIndex: number;
  /** Elements strictly between the two transitions. */
  elementsBetween: number;
  scenesCrossed: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplayTransitionCluster {
  clusterId: number;
  size: number;
  elementIndexes: number[];
  categories: ScreenplayTransitionCategory[];
  sceneIndex: number | null;
  placement: ScreenplayTransitionPosition;
}

export interface ScreenplayTransitionThird {
  third: 1 | 2 | 3;
  transitions: number;
  distinctCategories: number;
  scenesStarting: number;
  explicitJoints: number;
  implicitJoints: number;
  mentions: number;
}

export type ScreenplayTransitionObservationCode =
  | "empty-script"
  | "no-transitions"
  | "no-scenes"
  | "opening-transition"
  | "closing-transition"
  | "no-opening-transition"
  | "no-closing-transition"
  | "all-joints-explicit"
  | "all-joints-implicit"
  | "long-implicit-run"
  | "transition-clusters"
  | "compound-transitions"
  | "custom-forms"
  | "action-mentions"
  | "within-scene-transitions"
  | "single-category"
  | "destination-named";

export interface ScreenplayTransitionObservation {
  code: ScreenplayTransitionObservationCode;
  message: string;
  /** Element or joint indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayTransitionDepthSummary {
  elements: number;
  scenes: number;
  joints: number;
  transitions: number;
  distinctForms: number;
  distinctCategories: number;
  standardFormTransitions: number;
  variantFormTransitions: number;
  compoundTransitions: number;
  forcedTransitions: number;
  beforeFirstScene: number;
  betweenScenes: number;
  withinScenes: number;
  closing: number;
  noScenes: number;
  explicitJoints: number;
  implicitJoints: number;
  /** explicitJoints / joints; 0 when there are no joints. */
  jointCoverage: number;
  longestImplicitRun: number;
  transitionsPerScene: number | null;
  transitionsPerEstimatedPage: number | null;
  transitionsPer100Elements: number | null;
  clusters: number;
  clusteredTransitions: number;
  largestCluster: number;
  mentions: number;
  mentionCategories: number;
  destinationNamed: number;
  estimatedPages: number;
  pageCount: number;
  firstTransition: string | null;
  firstTransitionCategory: ScreenplayTransitionCategory | null;
  firstTransitionElement: number | null;
  lastTransition: string | null;
  lastTransitionCategory: ScreenplayTransitionCategory | null;
  lastTransitionElement: number | null;
  /** Elements before the first / after the last transition. */
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplayTransitionDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayTransitionDepthSummary;
  transitions: ScreenplayTransitionRecord[];
  categoryRows: ScreenplayTransitionCategoryRow[];
  formRows: ScreenplayTransitionFormRow[];
  placementRows: Array<
    ScreenplayTransitionCountRow<ScreenplayTransitionPosition>>;
  punctuationRows: Array<
    ScreenplayTransitionCountRow<ScreenplayTransitionPunctuation>>;
  casingRows: Array<
    ScreenplayTransitionCountRow<ScreenplayTransitionCasing>>;
  destinationRows: Array<
    ScreenplayTransitionCountRow<ScreenplayTransitionDestinationKind>>;
  joints: ScreenplaySceneJoint[];
  boundaries: {
    entry: ScreenplayTransitionBoundary;
    exit: ScreenplayTransitionBoundary;
  };
  clusters: ScreenplayTransitionCluster[];
  gaps: ScreenplayTransitionGap[];
  mentions: ScreenplayTransitionMention[];
  thirds: ScreenplayTransitionThird[];
  observations: ScreenplayTransitionObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplayTransitionCountRow<T>> {
  return order.map((value) => {
    const count = values.filter((entry) => entry === value).length;
    return { value, count, share: share(count, values.length) };
  });
}

export function buildScreenplayTransitionDepthReport(
  script: ScreenplayScript,
  options: ScreenplayTransitionDepthOptions = {},
): ScreenplayTransitionDepthReport {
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

  const neighbour = (
    elementIndex: number | undefined,
  ): ScreenplayTransitionNeighbour | null =>
    elementIndex === undefined
      ? null
      : {
          elementIndex,
          type: elements[elementIndex].type,
          excerpt: screenplayTransitionExcerpt(
            elements[elementIndex].text, resolved.excerptChars),
        };

  const transitionIndexes = elements
    .map((element, index) => ({ element, index }))
    .filter(({ element }) => element.type === "transition")
    .map(({ index }) => index);

  // Clusters: consecutive transitions with only non-printing
  // elements between them.
  const clusterOf = new Map<number, { id: number; indexInCluster: number }>();
  const clusterMembers: number[][] = [];
  for (const elementIndex of transitionIndexes) {
    const previous = clusterMembers[clusterMembers.length - 1];
    const previousLast = previous?.[previous.length - 1];
    const joinsPrevious = previousLast !== undefined &&
      elements
        .slice(previousLast + 1, elementIndex)
        .every((element) => !PRINTING_TYPES.has(element.type));
    if (joinsPrevious && previous) {
      clusterOf.set(elementIndex, {
        id: clusterMembers.length,
        indexInCluster: previous.length,
      });
      previous.push(elementIndex);
    } else {
      clusterMembers.push([elementIndex]);
      clusterOf.set(elementIndex, {
        id: clusterMembers.length, indexInCluster: 0,
      });
    }
  }

  const firstPrinting = scan.printingIndexes[0];
  const lastPrinting =
    scan.printingIndexes[scan.printingIndexes.length - 1];

  const transitions: ScreenplayTransitionRecord[] =
    transitionIndexes.map((elementIndex, position) => {
      const element = elements[elementIndex];
      const classified = classifyScreenplayTransitionText(element.text);
      const scene = scan.elementScene[elementIndex];
      const printingPos = scan.printingIndexes.indexOf(elementIndex);
      const previousPrintingIndex = printingPos > 0
        ? scan.printingIndexes[printingPos - 1]
        : undefined;
      const nextPrintingIndex = printingPos >= 0 &&
          printingPos < scan.printingIndexes.length - 1
        ? scan.printingIndexes[printingPos + 1]
        : undefined;
      const nextScene = scan.scenes.find(
        (candidate) => candidate.headingElement > elementIndex) ?? null;
      // Closing: no scene heading follows, and everything printing
      // after this element is a transition or centred line (the
      // "FADE OUT." / "THE END" tail), or nothing follows at all.
      const printingAfter = scan.printingIndexes
        .filter((index) => index > elementIndex);
      const isClosingTail = scene !== null && nextScene === null &&
        printingAfter.every((index) =>
          elements[index].type === "transition" ||
          elements[index].type === "centered");
      // A cluster of transitions at a joint marks it together:
      // look through following transitions to the next content.
      const nextContentIndex = scan.printingIndexes.find(
        (index) =>
          index > elementIndex &&
          elements[index].type !== "transition");
      let placement: ScreenplayTransitionPosition;
      if (scan.scenes.length === 0) {
        placement = "no-scenes";
      } else if (scene === null) {
        placement = "before-first-scene";
      } else if (isClosingTail) {
        placement = "closing";
      } else if (nextContentIndex !== undefined &&
          elements[nextContentIndex].type === "scene_heading") {
        placement = "between-scenes";
      } else {
        placement = "within-scene";
      }
      const cluster = clusterOf.get(elementIndex) ??
        { id: position + 1, indexInCluster: 0 };
      const pagePosition = positionOf(elementIndex);
      const previousTransition = transitionIndexes[position - 1];
      return {
        position: position + 1,
        elementIndex,
        text: element.text.trim().replace(/\s+/g, " "),
        canonical: classified.canonical,
        category: classified.category,
        head: classified.head,
        compoundCategories: classified.compoundCategories,
        destination: classified.destination,
        destinationKind: classified.destinationKind,
        modifiers: classified.modifiers,
        punctuation: classified.punctuation,
        casing: classified.casing,
        words: classified.words,
        isStandardForm: classified.isStandardForm,
        endsWithTo: classified.endsWithTo,
        forced: element.forced === true,
        placement,
        sceneIndex: scene?.sceneIndex ?? null,
        fromSceneIndex: scene?.sceneIndex ?? null,
        toSceneIndex: nextScene?.sceneIndex ?? null,
        fromHeading: scene?.heading ?? null,
        toHeading: nextScene?.heading ?? null,
        previousPrinting: neighbour(previousPrintingIndex),
        nextPrinting: neighbour(nextPrintingIndex),
        isOpeningElement: elementIndex === firstPrinting,
        isClosingElement: elementIndex === lastPrinting,
        clusterId: cluster.id,
        clusterSize: clusterMembers[cluster.id - 1]?.length ?? 1,
        indexInCluster: cluster.indexInCluster,
        pageEstimate: pageEstimateOf(elementIndex),
        shareOfElements: share(elementIndex, elements.length),
        shareOfEstimatedPages: pagePosition === null || scriptEnd === 0
          ? null
          : round(pagePosition / scriptEnd, 4),
        third: (elements.length === 0
          ? 1
          : Math.min(3, Math.floor(
              (elementIndex / elements.length) * 3) + 1)) as 1 | 2 | 3,
        elementsSincePrevious: previousTransition === undefined
          ? null
          : elementIndex - previousTransition - 1,
      };
    });

  // -- Mentions -------------------------------------------------------------
  const mentions: ScreenplayTransitionMention[] = [];
  if (resolved.includeActionMentions) {
    elements.forEach((element, elementIndex) => {
      if (element.type !== "action" && element.type !== "centered") {
        return;
      }
      for (const match of classifyScreenplayTransitionMentionText(
        element.text)) {
        mentions.push({
          category: match.category,
          evidence: match.evidence,
          elementIndex,
          elementType: element.type,
          sceneIndex:
            scan.elementScene[elementIndex]?.sceneIndex ?? null,
          start: match.start,
          end: match.end,
          excerpt: screenplayTransitionExcerpt(
            element.text, resolved.excerptChars),
        });
      }
    });
  }

  // -- Scene joints -----------------------------------------------------------
  const locationKeyOf = (scene: SceneRecord): string | null =>
    scene.parsed.location === ""
      ? null
      : normalizeScreenplayLocationKey(scene.parsed.location);
  const joints: ScreenplaySceneJoint[] = [];
  for (let i = 0; i + 1 < scan.scenes.length; i += 1) {
    const from = scan.scenes[i];
    const to = scan.scenes[i + 1];
    const explicit = transitions.filter(
      (record) =>
        record.placement === "between-scenes" &&
        record.fromSceneIndex === from.sceneIndex &&
        record.toSceneIndex === to.sceneIndex);
    const fromKey = locationKeyOf(from);
    const toKey = locationKeyOf(to);
    const locationChanged = fromKey === null || toKey === null
      ? null
      : fromKey !== toKey;
    const timeChanged = from.parsed.timeOfDay === null ||
        to.parsed.timeOfDay === null
      ? null
      : from.parsed.timeOfDay !== to.parsed.timeOfDay;
    const changeKind: ScreenplaySceneJointChangeKind =
      locationChanged === null || timeChanged === null
        ? "unknown"
        : locationChanged && timeChanged
          ? "new-place-new-time"
          : locationChanged
            ? "new-place-same-time"
            : timeChanged
              ? "same-place-new-time"
              : "same-place-same-time";
    const sharedSpeakers = from.speakers.filter(
      (_speaker, index) => to.speakerKeys.includes(from.speakerKeys[index]));
    const newSpeakers = to.speakers.filter(
      (_speaker, index) => !from.speakerKeys.includes(to.speakerKeys[index]));
    const departingSpeakers = from.speakers.filter(
      (_speaker, index) => !to.speakerKeys.includes(from.speakerKeys[index]));
    joints.push({
      jointIndex: i + 1,
      fromSceneIndex: from.sceneIndex,
      toSceneIndex: to.sceneIndex,
      fromHeading: from.heading,
      toHeading: to.heading,
      fromLocation: from.parsed.location === ""
        ? null
        : from.parsed.location,
      toLocation: to.parsed.location === "" ? null : to.parsed.location,
      fromTimeOfDay: from.parsed.timeOfDay,
      toTimeOfDay: to.parsed.timeOfDay,
      locationChanged,
      sublocationChanged:
        (from.parsed.sublocation ?? null) ===
          (to.parsed.sublocation ?? null)
          ? false
          : true,
      timeChanged,
      dayNightChanged: from.parsed.dayNight === null ||
          to.parsed.dayNight === null
        ? null
        : from.parsed.dayNight !== to.parsed.dayNight,
      interiorExteriorChanged:
        from.parsed.interiorExterior === null ||
          to.parsed.interiorExterior === null
          ? null
          : from.parsed.interiorExterior !== to.parsed.interiorExterior,
      qualifiersChanged:
        from.parsed.qualifiers.join("\u0000") !==
          to.parsed.qualifiers.join("\u0000"),
      changeKind,
      explicitTransitionElements: explicit.map(
        (record) => record.elementIndex),
      explicitCategories: explicit.map((record) => record.category),
      primaryCategory: explicit[explicit.length - 1]?.category ?? null,
      explicit: explicit.length > 0,
      sharedSpeakers,
      newSpeakers,
      departingSpeakers,
      fromActionWords: from.actionWords,
      toActionWords: to.actionWords,
      fromSpokenWords: from.spokenWords,
      toSpokenWords: to.spokenWords,
    });
  }

  const boundary = (
    records: ScreenplayTransitionRecord[],
    scene: SceneRecord | null,
  ): ScreenplayTransitionBoundary => ({
    transitionElements: records.map((record) => record.elementIndex),
    categories: records.map((record) => record.category),
    primaryCategory: records[records.length - 1]?.category ?? null,
    heading: scene?.heading ?? null,
    sceneIndex: scene?.sceneIndex ?? null,
  });
  const boundaries = {
    entry: boundary(
      transitions.filter(
        (record) => record.placement === "before-first-scene"),
      scan.scenes[0] ?? null),
    exit: boundary(
      transitions.filter((record) => record.placement === "closing"),
      scan.scenes[scan.scenes.length - 1] ?? null),
  };

  // Longest run of consecutive implicit joints.
  let longestImplicitRun = 0;
  let currentRun = 0;
  for (const joint of joints) {
    currentRun = joint.explicit ? 0 : currentRun + 1;
    longestImplicitRun = Math.max(longestImplicitRun, currentRun);
  }

  // -- Rows -------------------------------------------------------------------
  const categoryRows: ScreenplayTransitionCategoryRow[] =
    SCREENPLAY_TRANSITION_CATEGORIES.map((category) => {
      const records = transitions.filter(
        (record) => record.category === category);
      const def = SCREENPLAY_TRANSITION_CATEGORY_DEFS.find(
        (entry) => entry.category === category);
      return {
        category,
        label: def?.label ?? category,
        count: records.length,
        shareOfTransitions: share(records.length, transitions.length),
        distinctForms: new Set(records.map((r) => r.canonical)).size,
        firstElementIndex: records[0]?.elementIndex ?? null,
        lastElementIndex:
          records[records.length - 1]?.elementIndex ?? null,
        betweenScenes: records.filter(
          (r) => r.placement === "between-scenes").length,
        withinScenes: records.filter(
          (r) => r.placement === "within-scene").length,
        mentions: mentions.filter(
          (mention) => mention.category === category).length,
      };
    });

  const formMap = new Map<string, ScreenplayTransitionFormRow>();
  for (const record of transitions) {
    let row = formMap.get(record.canonical);
    if (!row) {
      row = {
        canonical: record.canonical,
        category: record.category,
        count: 0,
        shareOfTransitions: 0,
        variants: [],
        isStandardForm: record.isStandardForm,
        firstElementIndex: record.elementIndex,
        lastElementIndex: record.elementIndex,
      };
      formMap.set(record.canonical, row);
    }
    row.count += 1;
    row.lastElementIndex = record.elementIndex;
    const variant = row.variants.find((entry) => entry.form === record.text);
    if (variant) variant.count += 1;
    else row.variants.push({ form: record.text, count: 1 });
  }
  const formRows = [...formMap.values()]
    .map((row) => ({
      ...row,
      shareOfTransitions: share(row.count, transitions.length),
      variants: [...row.variants].sort(
        (a, b) => b.count - a.count || a.form.localeCompare(b.form)),
    }))
    .sort((a, b) =>
      b.count - a.count ||
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.canonical.localeCompare(b.canonical));

  const clusters: ScreenplayTransitionCluster[] = clusterMembers
    .filter((members) => members.length > 1)
    .map((members) => {
      const first = transitions.find(
        (record) => record.elementIndex === members[0]);
      return {
        clusterId: first?.clusterId ?? 0,
        size: members.length,
        elementIndexes: [...members],
        categories: members.map((elementIndex) =>
          transitions.find((r) => r.elementIndex === elementIndex)
            ?.category ?? "other"),
        sceneIndex: first?.sceneIndex ?? null,
        placement: first?.placement ?? "no-scenes",
      };
    });

  const gaps: ScreenplayTransitionGap[] = [];
  for (let i = 1; i < transitions.length; i += 1) {
    const from = transitions[i - 1];
    const to = transitions[i];
    const fromPage = positionOf(from.elementIndex);
    const toPage = positionOf(to.elementIndex);
    gaps.push({
      fromElementIndex: from.elementIndex,
      toElementIndex: to.elementIndex,
      elementsBetween: to.elementIndex - from.elementIndex - 1,
      scenesCrossed: scan.scenes.filter(
        (scene) =>
          scene.headingElement > from.elementIndex &&
          scene.headingElement < to.elementIndex).length,
      estimatedPagesBetween: fromPage === null || toPage === null
        ? null
        : round(toPage - fromPage, 4),
    });
  }

  const thirds: ScreenplayTransitionThird[] = ([1, 2, 3] as const)
    .map((third) => {
      const inThird = (elementIndex: number): boolean =>
        elements.length > 0 &&
        Math.min(3, Math.floor((elementIndex / elements.length) * 3) + 1) ===
          third;
      const records = transitions.filter((r) => r.third === third);
      const jointsInThird = joints.filter((joint) =>
        inThird(scan.scenes[joint.toSceneIndex - 1].headingElement));
      return {
        third,
        transitions: records.length,
        distinctCategories: new Set(records.map((r) => r.category)).size,
        scenesStarting: scan.scenes.filter(
          (scene) => inThird(scene.headingElement)).length,
        explicitJoints: jointsInThird.filter((j) => j.explicit).length,
        implicitJoints: jointsInThird.filter((j) => !j.explicit).length,
        mentions: mentions.filter((m) => inThird(m.elementIndex)).length,
      };
    });

  // -- Summary ------------------------------------------------------------------
  const explicitJoints = joints.filter((joint) => joint.explicit).length;
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const summary: ScreenplayTransitionDepthSummary = {
    elements: elements.length,
    scenes: scan.scenes.length,
    joints: joints.length,
    transitions: transitions.length,
    distinctForms: formRows.length,
    distinctCategories: categoryRows.filter((row) => row.count > 0).length,
    standardFormTransitions: transitions.filter(
      (r) => r.isStandardForm).length,
    variantFormTransitions: transitions.filter(
      (r) => !r.isStandardForm).length,
    compoundTransitions: transitions.filter(
      (r) => r.compoundCategories.length > 1).length,
    forcedTransitions: transitions.filter((r) => r.forced).length,
    beforeFirstScene: transitions.filter(
      (r) => r.placement === "before-first-scene").length,
    betweenScenes: transitions.filter(
      (r) => r.placement === "between-scenes").length,
    withinScenes: transitions.filter(
      (r) => r.placement === "within-scene").length,
    closing: transitions.filter((r) => r.placement === "closing").length,
    noScenes: transitions.filter((r) => r.placement === "no-scenes").length,
    explicitJoints,
    implicitJoints: joints.length - explicitJoints,
    jointCoverage: share(explicitJoints, joints.length),
    longestImplicitRun,
    transitionsPerScene: scan.scenes.length === 0
      ? null
      : round(transitions.length / scan.scenes.length, 4),
    transitionsPerEstimatedPage: pagination.estimatedPages === 0
      ? null
      : round(transitions.length / pagination.estimatedPages, 4),
    transitionsPer100Elements: elements.length === 0
      ? null
      : round((transitions.length / elements.length) * 100, 4),
    clusters: clusters.length,
    clusteredTransitions: clusters.reduce(
      (sum, cluster) => sum + cluster.size, 0),
    largestCluster: clusters.reduce(
      (max, cluster) => Math.max(max, cluster.size), 0),
    mentions: mentions.length,
    mentionCategories: new Set(mentions.map((m) => m.category)).size,
    destinationNamed: transitions.filter(
      (r) => r.destination !== null).length,
    estimatedPages: pagination.estimatedPages,
    pageCount: pagination.pageCount,
    firstTransition: transitions[0]?.text ?? null,
    firstTransitionCategory: transitions[0]?.category ?? null,
    firstTransitionElement: transitions[0]?.elementIndex ?? null,
    lastTransition: transitions[transitions.length - 1]?.text ?? null,
    lastTransitionCategory:
      transitions[transitions.length - 1]?.category ?? null,
    lastTransitionElement:
      transitions[transitions.length - 1]?.elementIndex ?? null,
    leadingElements: transitions[0]?.elementIndex ?? null,
    trailingElements: transitions.length === 0
      ? null
      : elements.length - 1 -
        transitions[transitions.length - 1].elementIndex,
    meanGapElements: mean(gapElements),
    medianGapElements: median(gapElements),
    longestGapElements: gapElements.length === 0
      ? null
      : Math.max(...gapElements),
  };

  // -- Observations ---------------------------------------------------------------
  const observations: ScreenplayTransitionObservation[] = [];
  const observe = (
    code: ScreenplayTransitionObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (transitions.length === 0) {
    observe("no-transitions",
      "No transition elements appear in the script; every scene " +
        "joint is implicit.");
  }
  if (elements.length > 0 && scan.scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so transitions have no scene " +
        "joints to mark.",
      transitions.map((r) => r.elementIndex));
  }
  const opening = transitions.find((r) => r.isOpeningElement);
  if (opening) {
    observe("opening-transition",
      `The first printing element is a transition (${opening.text}).`,
      [opening.elementIndex], [opening.text]);
  } else if (transitions.length > 0) {
    observe("no-opening-transition",
      "The first printing element is not a transition.");
  }
  const closingElement = transitions.find((r) => r.isClosingElement);
  if (closingElement) {
    observe("closing-transition",
      `The last printing element is a transition ` +
        `(${closingElement.text}).`,
      [closingElement.elementIndex], [closingElement.text]);
  } else if (transitions.length > 0 && summary.closing === 0) {
    observe("no-closing-transition",
      "No transition sits in the closing tail after the last scene.");
  }
  if (joints.length > 0 && explicitJoints === joints.length) {
    observe("all-joints-explicit",
      `All ${joints.length} scene joint(s) are marked by a ` +
        "between-scenes transition.",
      joints.map((joint) => joint.jointIndex));
  }
  if (joints.length > 0 && explicitJoints === 0) {
    observe("all-joints-implicit",
      `None of the ${joints.length} scene joint(s) is marked by a ` +
        "between-scenes transition.",
      joints.map((joint) => joint.jointIndex));
  }
  if (longestImplicitRun >= resolved.implicitRunThreshold &&
      joints.length > 0) {
    observe("long-implicit-run",
      `The longest run of implicit scene joints is ` +
        `${longestImplicitRun} joint(s).`,
      [longestImplicitRun]);
  }
  if (clusters.length > 0) {
    observe("transition-clusters",
      `${clusters.length} cluster(s) of consecutive transitions ` +
        `cover ${summary.clusteredTransitions} transition(s); the ` +
        `largest holds ${summary.largestCluster}.`,
      clusters.flatMap((cluster) => cluster.elementIndexes));
  }
  if (summary.compoundTransitions > 0) {
    observe("compound-transitions",
      `${summary.compoundTransitions} transition element(s) carry ` +
        "more than one recognised head.",
      transitions
        .filter((r) => r.compoundCategories.length > 1)
        .map((r) => r.elementIndex),
      transitions
        .filter((r) => r.compoundCategories.length > 1)
        .map((r) => r.text));
  }
  if (summary.variantFormTransitions > 0) {
    observe("custom-forms",
      `${summary.variantFormTransitions} of ${transitions.length} ` +
        "transition(s) are written in a form outside the standard " +
        "form list.",
      transitions.filter((r) => !r.isStandardForm)
        .map((r) => r.elementIndex),
      formRows.filter((row) => !row.isStandardForm)
        .map((row) => row.canonical));
  }
  if (mentions.length > 0) {
    observe("action-mentions",
      `Transition language appears ${mentions.length} time(s) ` +
        `inside action or centred lines, across ` +
        `${summary.mentionCategories} categor` +
        `${summary.mentionCategories === 1 ? "y" : "ies"}, apart ` +
        "from the transition elements.",
      mentions.map((mention) => mention.elementIndex));
  }
  if (summary.withinScenes > 0) {
    observe("within-scene-transitions",
      `${summary.withinScenes} transition(s) sit inside a scene ` +
        "rather than at a scene joint.",
      transitions.filter((r) => r.placement === "within-scene")
        .map((r) => r.elementIndex));
  }
  if (transitions.length > 1 && summary.distinctCategories === 1) {
    observe("single-category",
      `All ${transitions.length} transitions are in one category ` +
        `(${transitions[0].category}).`,
      [], [transitions[0].category]);
  }
  if (summary.destinationNamed > 0) {
    observe("destination-named",
      `${summary.destinationNamed} transition(s) name a destination ` +
        "after the head.",
      transitions.filter((r) => r.destination !== null)
        .map((r) => r.elementIndex),
      transitions.filter((r) => r.destination !== null)
        .map((r) => r.destination ?? ""));
  }

  return {
    descriptiveOnly: true,
    summary,
    transitions,
    categoryRows,
    formRows,
    placementRows: countRows(
      transitions.map((r) => r.placement),
      SCREENPLAY_TRANSITION_POSITIONS),
    punctuationRows: countRows(
      transitions.map((r) => r.punctuation),
      ["colon", "period", "ellipsis", "exclamation", "none", "other"]),
    casingRows: countRows(
      transitions.map((r) => r.casing),
      ["uppercase", "lowercase", "capitalised", "mixed", "no-letters"]),
    destinationRows: countRows(
      transitions.map((r) => r.destinationKind),
      SCREENPLAY_TRANSITION_DESTINATION_KINDS),
    joints,
    boundaries,
    clusters,
    gaps,
    mentions,
    thirds,
    observations,
    method: [
      "A transition's category is the first recognised head in " +
        "its text, specific heads before general ones (smash / " +
        "match / jump cut before plain cut; fade to black / " +
        "white before fade out); every recognised head is listed, " +
        "so a compound element reads as more than one head. The " +
        "destination is the text after the head with a leading " +
        "\"TO / INTO / WITH / BETWEEN / ON\" set aside.",
      "Placement: before-first-scene sits in the prelude; " +
        "between-scenes prints before the next scene heading " +
        "with only transitions in between, so a cluster at a " +
        "joint marks it together; closing sits after the last scene " +
        "with only transitions or centred lines printing after " +
        "it; within-scene is everything else inside a scene. A " +
        "transition directly after a scene heading is " +
        "within-scene, not a joint marker.",
      "A scene joint is explicit when a between-scenes " +
        "transition marks it; otherwise the next heading follows " +
        "implicitly. Location comparison drops a leading article " +
        "and folds case; time, day/night, and interior/exterior " +
        "compare the detailed heading parse, with null when " +
        "either side does not state the field.",
      resolved.includeActionMentions
        ? "Transition language inside action and centred lines " +
          "is scanned with a fixed phrase lexicon, exported in " +
          "SCREENPLAY_TRANSITION_MENTION_PHRASES, and reported " +
          "apart from transition elements; dialogue and lyrics " +
          "are never scanned."
        : "Action and centred lines were not scanned for " +
          "transition language in this report.",
      "Page positions reuse the paginateScript estimate; " +
        "thirds divide the element list into three equal spans. " +
        "Excerpts strip inline [[notes]] and emphasis markers " +
        `and truncate at ${resolved.excerptChars} characters; ` +
        "mention spans index into the original element text.",
    ],
  };
}

/** Every transition element, classified and placed, in order. */
export function extractScreenplayTransitions(
  script: ScreenplayScript,
  options: ScreenplayTransitionDepthOptions = {},
): ScreenplayTransitionRecord[] {
  return buildScreenplayTransitionDepthReport(script, options).transitions;
}

/** Every adjacent scene joint, explicit or implicit, in order. */
export function extractScreenplaySceneJoints(
  script: ScreenplayScript,
  options: ScreenplayTransitionDepthOptions = {},
): ScreenplaySceneJoint[] {
  return buildScreenplayTransitionDepthReport(script, options).joints;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayTransitionDepthOptions {
  /** Transition rows to print (default all). */
  maxTransitions?: number;
  /** Joint rows to print (default all). */
  maxJoints?: number;
  /** Mention rows to print (default all). */
  maxMentions?: number;
  includeTransitions?: boolean;
  includeJoints?: boolean;
  includeMentions?: boolean;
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
export function renderScreenplayTransitionDepthReport(
  report: ScreenplayTransitionDepthReport,
  options: RenderScreenplayTransitionDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Transition depth — how the script joins its scenes");
  lines.push("");
  lines.push(
    `Elements: ${summary.elements} · Scenes: ${summary.scenes} · ` +
      `Joints: ${summary.joints} · Transitions: ` +
      `${summary.transitions} · Estimated pages: ` +
      `${summary.estimatedPages}`,
  );
  lines.push(
    `Explicit joints: ${summary.explicitJoints} of ` +
      `${summary.joints} (${percent(summary.jointCoverage)}) · ` +
      `Longest implicit run: ${summary.longestImplicitRun} · ` +
      `Before first scene: ${summary.beforeFirstScene} · Between ` +
      `scenes: ${summary.betweenScenes} · Within scenes: ` +
      `${summary.withinScenes} · Closing: ${summary.closing}`,
  );
  lines.push(
    `Distinct forms: ${summary.distinctForms} across ` +
      `${summary.distinctCategories} categories · Standard forms: ` +
      `${summary.standardFormTransitions} · Variant forms: ` +
      `${summary.variantFormTransitions} · Compound: ` +
      `${summary.compoundTransitions} · Destinations named: ` +
      `${summary.destinationNamed}`,
  );
  lines.push(
    `First transition: ${summary.firstTransition ?? "—"} · Last ` +
      `transition: ${summary.lastTransition ?? "—"} · Action ` +
      `mentions: ${summary.mentions} across ` +
      `${summary.mentionCategories} categories`,
  );
  lines.push("");

  lines.push("## Categories");
  lines.push("");
  lines.push(
    "| Category | Transitions | Share | Forms | Between | Within | Mentions |",
  );
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const row of report.categoryRows) {
    lines.push(
      `| ${row.label} | ${row.count} | ` +
        `${percent(row.shareOfTransitions)} | ${row.distinctForms} | ` +
        `${row.betweenScenes} | ${row.withinScenes} | ${row.mentions} |`,
    );
  }
  lines.push("");

  if (options.includeJoints !== false) {
    lines.push("## Scene joints");
    lines.push("");
    if (report.joints.length === 0) {
      lines.push("No scene joints in the script.");
    } else {
      lines.push(
        "| Joint | From | To | Marking | Change | Shared speakers |",
      );
      lines.push("| ---: | --- | --- | --- | --- | --- |");
      const maxJoints = options.maxJoints ?? report.joints.length;
      const shown = report.joints.slice(0, Math.max(0, maxJoints));
      for (const joint of shown) {
        lines.push(
          `| ${joint.jointIndex} | ${cell(joint.fromHeading)} | ` +
            `${cell(joint.toHeading)} | ` +
            `${joint.explicit ? joint.primaryCategory ?? "explicit" : "implicit"} | ` +
            `${joint.changeKind} | ` +
            `${cell(joint.sharedSpeakers.join(", ") || "—")} |`,
        );
      }
      if (report.joints.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.joints.length - shown.length} more joint(s).`);
      }
    }
    lines.push("");
    lines.push(
      `Entry boundary: ` +
        `${report.boundaries.entry.categories.join(", ") || "—"} ` +
        `into ${report.boundaries.entry.heading ?? "—"} · Exit ` +
        `boundary: ` +
        `${report.boundaries.exit.categories.join(", ") || "—"} ` +
        `after ${report.boundaries.exit.heading ?? "—"}`,
    );
    lines.push("");
  }

  if (options.includeTransitions !== false) {
    lines.push("## Transitions");
    lines.push("");
    if (report.transitions.length === 0) {
      lines.push("No transition elements in the script.");
    } else {
      lines.push(
        "| # | Element | Transition | Category | Placement | Scene | Destination | Page est. |",
      );
      lines.push(
        "| ---: | ---: | --- | --- | --- | ---: | --- | ---: |");
      const maxTransitions =
        options.maxTransitions ?? report.transitions.length;
      const shown = report.transitions.slice(
        0, Math.max(0, maxTransitions));
      for (const record of shown) {
        lines.push(
          `| ${record.position} | ${record.elementIndex} | ` +
            `${cell(record.text)} | ${record.category} | ` +
            `${record.placement} | ${record.sceneIndex ?? "prelude"} | ` +
            `${cell(record.destination ?? "—")} | ` +
            `${figure(record.pageEstimate)} |`,
        );
      }
      if (report.transitions.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.transitions.length - shown.length} more ` +
            "transition(s).");
      }
    }
    lines.push("");
  }

  lines.push("## Written forms");
  lines.push("");
  if (report.formRows.length === 0) {
    lines.push("No written forms to list.");
  } else {
    lines.push("| Form | Category | Count | Share | Standard | Variants |");
    lines.push("| --- | --- | ---: | ---: | --- | --- |");
    for (const row of report.formRows) {
      lines.push(
        `| ${cell(row.canonical)} | ${row.category} | ${row.count} | ` +
          `${percent(row.shareOfTransitions)} | ` +
          `${row.isStandardForm ? "yes" : "no"} | ` +
          `${cell(row.variants.map((v) => `${v.form} ×${v.count}`).join(", "))} |`,
      );
    }
  }
  lines.push("");

  if (options.includeMentions !== false) {
    lines.push("## Transition language in action");
    lines.push("");
    if (report.mentions.length === 0) {
      lines.push("No transition language in action or centred lines.");
    } else {
      lines.push("| Element | Scene | Category | Evidence | Excerpt |");
      lines.push("| ---: | ---: | --- | --- | --- |");
      const maxMentions = options.maxMentions ?? report.mentions.length;
      const shown = report.mentions.slice(0, Math.max(0, maxMentions));
      for (const mention of shown) {
        lines.push(
          `| ${mention.elementIndex} | ` +
            `${mention.sceneIndex ?? "prelude"} | ${mention.category} | ` +
            `${cell(mention.evidence)} | ${cell(mention.excerpt)} |`,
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

  lines.push("## Spacing by third");
  lines.push("");
  lines.push(
    "| Third | Transitions | Categories | Scenes starting | Explicit joints | Implicit joints | Mentions |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.transitions} | ` +
        `${third.distinctCategories} | ${third.scenesStarting} | ` +
        `${third.explicitJoints} | ${third.implicitJoints} | ` +
        `${third.mentions} |`,
    );
  }
  lines.push("");
  lines.push(
    `Gap between transitions (elements): mean ` +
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
