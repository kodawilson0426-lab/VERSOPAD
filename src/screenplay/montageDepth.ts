// VersoPad screenplay montage depth (wave 25 / lane 5) — a
// descriptive map of the script's compressed sequences: the
// montages, series of shots, intercuts, and split screens the
// page declares, where each one opens and closes, the shots or
// beats written inside it, and the surface language those shots
// carry (time passing, training, travel, music, memory, …).
//
// This is the sequence companion to the neighbouring lenses:
// depth.ts reads MONTAGE as a scene-heading qualifier,
// transitionDepth reads INTERCUT as a transition head, and
// openingDepth counts montage language among opening markers.
// This module reads the sequences themselves:
//   1. Markers — every explicit opening and closing declaration
//      ("BEGIN MONTAGE:", "MONTAGE - MARA TRAINS", a heading
//      qualified "- SERIES OF SHOTS", "END OF MONTAGE",
//      "BACK TO SCENE"), classified by kind, role, written form,
//      and subject, plus orphan end markers with no open
//      sequence to close.
//   2. Sequences — the span each declaration opens, how it
//      closes (an explicit end marker, the next scene heading,
//      a section, or the end of the script), whether it stays
//      inside one scene or runs across sluglines, and whether
//      it carries dialogue, lyrics, or voice-over or prints
//      without spoken lines at all.
//   3. Shots — the beats inside a sequence: lettered, numbered,
//      and dashed action lines, plain action paragraphs,
//      slugline-led scene beats, and dialogue- or lyrics-led
//      beats, each with its words, speakers, location and time
//      when a slugline states them, and its content tags.
//   4. Content tags — a fixed surface lexicon (time-passage,
//      training-practice, travel-journey, …) matched against
//      the label and shot text, with the matched phrases kept
//      as evidence. A tag says the words are on the page; it
//      never says what the sequence achieves.
//   5. Placement — sequence and shot position by element, page
//      estimate, and script third; the share of the script the
//      sequences cover; gaps between sequences; and montage
//      language mentioned inside action or dialogue, counted
//      apart from declared sequences, never merged with them.
//
// Descriptive only, throughout: a montage that runs twelve
// sluglines and a script with no declared sequence at all are
// reported in the same neutral terms. Nothing here scores,
// grades, ranks, or advises, and no shot count, span, or
// coverage figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model, its
// pagination estimate, the detailed heading parser, and the
// location-name normaliser. No mutation of the input script.
// Word counts and phrase matching strip inline [[notes]] and
// Fountain emphasis markers (they do not print); masking
// replaces them with spaces so match spans still index into the
// original text. Note and boneyard elements are never scanned:
// they do not print. Speaker identity groups case-insensitively;
// the display name is the first form seen.

import { paginateScript } from "./fountain";
import type {
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";
import { parseSceneHeadingDetailed } from "./depth";
import { normalizeScreenplayLocationKey } from "./locationDepth";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayMontageDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Scan action, centred, and dialogue lines for montage
   *  language that declares no sequence (default true).
   *  Mentions are reported apart from sequences either way. */
  includeMentions?: boolean;
  /** Lines per page for the pagination estimate behind page
   *  positions and spans (default: the Fountain default). */
  linesPerPage?: number;
}

interface ResolvedOptions {
  excerptChars: number;
  includeMentions: boolean;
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
  options: ScreenplayMontageDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeMentions: options.includeMentions !== false,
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
export function screenplayMontageExcerpt(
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

/** Split a cue into name and extension, reading the extension
 *  field when present and a trailing "(V.O.)" in the text when
 *  the element was built by hand without one. */
function cueParts(element: {
  text: string;
  extension?: string;
}): { name: string; extension: string | null } {
  if (element.extension) {
    return { name: element.text, extension: element.extension };
  }
  const match = /^(.*?)\s*(\([^()]*\))\s*$/.exec(element.text.trim());
  if (match && match[1].trim() !== "") {
    return { name: match[1], extension: match[2] };
  }
  return { name: element.text, extension: null };
}

function isVoiceOverExtension(extension: string | null): boolean {
  if (!extension) return false;
  const squashed = extension.toUpperCase().replace(/[^A-Z]/g, "");
  return squashed === "VO" || squashed === "OS" ||
    squashed === "VOS" || squashed.startsWith("VOICEOVER") ||
    squashed.startsWith("OFFSCREEN") || squashed.startsWith("OFFCAMERA");
}

// ---------------------------------------------------------------------------
// Sequence kinds
// ---------------------------------------------------------------------------

/** Declared compressed-sequence kinds, in canonical report
 *  order. Intercut and split screen are read alongside montage
 *  and series of shots because the page declares and closes
 *  them the same way; the kind keeps them distinct. */
export const SCREENPLAY_MONTAGE_KINDS = [
  "montage",
  "series-of-shots",
  "intercut",
  "split-screen",
] as const;
export type ScreenplayMontageKind =
  (typeof SCREENPLAY_MONTAGE_KINDS)[number];

export interface ScreenplayMontageKindDef {
  kind: ScreenplayMontageKind;
  label: string;
  description: string;
  /** Canonical written forms read as this kind, exported so
   *  the classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_MONTAGE_KIND_DEFS:
  readonly ScreenplayMontageKindDef[] = [
    { kind: "montage", label: "Montage",
      description: "\"MONTAGE\", \"MONTAGE SEQUENCE\", \"BEGIN MONTAGE:\".",
      examples: ["MONTAGE", "MONTAGE SEQUENCE", "BEGIN MONTAGE:"] },
    { kind: "series-of-shots", label: "Series of shots",
      description: "\"SERIES OF SHOTS\", \"BEGIN SERIES OF SHOTS:\".",
      examples: ["SERIES OF SHOTS", "BEGIN SERIES OF SHOTS:"] },
    { kind: "intercut", label: "Intercut",
      description: "\"INTERCUT\", \"INTERCUT WITH: HARBOR\", \"END INTERCUT\".",
      examples: ["INTERCUT", "INTERCUT WITH: HARBOR"] },
    { kind: "split-screen", label: "Split screen",
      description: "\"SPLIT SCREEN\", \"SPLIT-SCREEN: MARA / JON\".",
      examples: ["SPLIT SCREEN", "SPLIT-SCREEN: MARA / JON"] },
  ];

const KIND_PHRASE =
  "(MONTAGE(?:\\s+SEQUENCE)?|SERIES\\s+OF\\s+SHOTS|" +
  "INTERCUT(?:TING)?(?:\\s+SEQUENCE)?|SPLIT[\\s-]SCREEN)";

function kindOfPhrase(phrase: string): ScreenplayMontageKind {
  const upper = phrase.toUpperCase();
  if (upper.startsWith("SERIES")) return "series-of-shots";
  if (upper.startsWith("INTERCUT")) return "intercut";
  if (upper.startsWith("SPLIT")) return "split-screen";
  return "montage";
}

// ---------------------------------------------------------------------------
// Marker classification
// ---------------------------------------------------------------------------

export type ScreenplayMontageMarkerRole =
  | "start"
  | "end"
  | "label"
  | "mention"
  | "none";

export type ScreenplayMontageCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

export type ScreenplayMontagePunctuation =
  | "colon"
  | "period"
  | "ellipsis"
  | "exclamation"
  | "none"
  | "other";

export interface ScreenplayMontageMarkerClassification {
  /** Text as supplied, whitespace collapsed. */
  text: string;
  /** Uppercase form, terminal punctuation removed, notes stripped. */
  canonical: string;
  kind: ScreenplayMontageKind | null;
  /** Standalone reading of the text: an explicit opening
   *  ("BEGIN MONTAGE:"), an explicit closing ("END MONTAGE",
   *  "BACK TO SCENE"), a bare label whose opening force comes
   *  from context ("MONTAGE - MARA TRAINS", a qualified scene
   *  heading), a mention inside a sentence, or none. */
  role: ScreenplayMontageMarkerRole;
  /** Text after the label separator, as written ("MARA TRAINS"
   *  in "MONTAGE - MARA TRAINS"), or null. */
  subject: string | null;
  /** The kind phrase sits in a scene-heading qualifier segment
   *  ("INT. GYM - DAY - MONTAGE") or leads a heading
   *  ("MONTAGE - INT. GYM - DAY"). */
  headingQualifier: boolean;
  /** "BACK TO SCENE" and kin: closes whichever sequence is
   *  open, naming no kind of its own. */
  genericEnd: boolean;
  casing: ScreenplayMontageCasing;
  punctuation: ScreenplayMontagePunctuation;
  words: number;
}

function punctuationOf(text: string): ScreenplayMontagePunctuation {
  const trimmed = text.trim();
  if (trimmed.endsWith("...") || trimmed.endsWith("…")) return "ellipsis";
  if (trimmed.endsWith(":")) return "colon";
  if (trimmed.endsWith(".")) return "period";
  if (trimmed.endsWith("!")) return "exclamation";
  if (/[A-Za-z0-9]$/.test(trimmed)) return "none";
  return "other";
}

function casingOf(text: string): ScreenplayMontageCasing {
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

const MENTION_PHRASES: ReadonlyArray<{
  kind: ScreenplayMontageKind;
  phrases: readonly string[];
}> = [
  { kind: "series-of-shots", phrases: ["series of shots"] },
  { kind: "split-screen", phrases: ["split screen", "split-screen"] },
  { kind: "montage", phrases: ["montage sequence", "montages", "montage"] },
  { kind: "intercut", phrases: ["intercutting", "intercut"] },
];

/** Montage language in a text, in span order, longest phrase
 *  winning overlaps ("montage sequence" counts once). */
export function classifyScreenplayMontageMentionText(text: string): Array<{
  kind: ScreenplayMontageKind;
  evidence: string;
  start: number;
  end: number;
}> {
  const lower = maskText(text).toLowerCase();
  const all: Array<{
    kind: ScreenplayMontageKind;
    evidence: string;
    start: number;
    end: number;
  }> = [];
  for (const { kind, phrases } of MENTION_PHRASES) {
    for (const phrase of phrases) {
      const pattern = new RegExp(
        `(?<![a-z0-9'])${escapeRegExp(phrase).replace(/ /g, "\\s+")}` +
          `(?![a-z0-9'])`,
        "g",
      );
      let found: RegExpExecArray | null;
      while ((found = pattern.exec(lower)) !== null) {
        all.push({
          kind,
          evidence: text.slice(found.index, found.index + found[0].length),
          start: found.index,
          end: found.index + found[0].length,
        });
        if (pattern.lastIndex === found.index) pattern.lastIndex += 1;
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
              otherIndex < index)),
      ),
  );
  return kept.sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * Classify one element's text as a montage marker. Pure surface
 * reading: a label is a kind phrase standing at the head of the
 * line with at most a short subject after a separator, or a
 * qualifier segment of a scene heading; the same words inside
 * a sentence read as a mention.
 */
export function classifyScreenplayMontageMarkerText(
  text: string,
): ScreenplayMontageMarkerClassification {
  const collapsed = screenplayMontageExcerpt(text, 400);
  const canonical = maskText(text)
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .replace(/[:.…!]+$/, "")
    .trim();
  const base = {
    text: collapsed,
    canonical,
    casing: casingOf(collapsed),
    punctuation: punctuationOf(collapsed),
    words: countWords(text),
  };
  const none: ScreenplayMontageMarkerClassification = {
    ...base, kind: null, role: "none", subject: null,
    headingQualifier: false, genericEnd: false,
  };
  if (canonical === "") return none;

  // Generic closings name no kind.
  if (/^(?:BACK TO (?:SCENE|PRESENT|REALITY)|END OF SEQUENCE)$/
    .test(canonical)) {
    return {
      ...base, kind: null, role: "end", subject: null,
      headingQualifier: false, genericEnd: true,
    };
  }

  // Explicit closings: "END MONTAGE", "END OF THE MONTAGE",
  // "MONTAGE ENDS", "END INTERCUT".
  const endMatch = new RegExp(
    `^(?:END(?:\\s+OF)?(?:\\s+THE)?\\s+${KIND_PHRASE}` +
      `|${KIND_PHRASE}\\s+ENDS?)$`,
  ).exec(canonical);
  if (endMatch) {
    return {
      ...base,
      kind: kindOfPhrase(endMatch[1] ?? endMatch[2]),
      role: "end", subject: null,
      headingQualifier: false, genericEnd: false,
    };
  }

  // Scene-heading qualifier: a kind phrase as a dash segment of
  // a heading, or leading a heading ("MONTAGE - INT. GYM").
  const segments = canonical
    .split(/\s+(?:-{1,2}|–|—)\s+/)
    .map((segment) => segment.trim())
    .filter((segment) => segment !== "");
  const kindSegment = new RegExp(`^${KIND_PHRASE}$`);
  const qualifierIndex = segments.findIndex(
    (segment) => kindSegment.test(segment));
  const looksLikeHeading =
    /^(?:INT|EXT|EST|I\/E)\b/.test(canonical) ||
    segments.some((segment) => /^(?:INT|EXT|EST|I\/E)\b/.test(segment));
  if (qualifierIndex >= 0 && segments.length > 1 && looksLikeHeading) {
    return {
      ...base,
      kind: kindOfPhrase(segments[qualifierIndex]),
      role: "label", subject: null,
      headingQualifier: true, genericEnd: false,
    };
  }

  // Explicit openings: "BEGIN MONTAGE", "START OF MONTAGE",
  // "MONTAGE BEGINS", each with an optional subject after a
  // separator in the written text.
  const subjectAfter = (headPattern: RegExp): string | null => {
    const match = headPattern.exec(collapsed);
    if (!match) return null;
    const rest = collapsed.slice(match[0].length)
      .replace(/^[\s:.\-—–]+/, "")
      .replace(/[:.…!]+$/, "")
      .trim();
    return rest === "" ? null : rest;
  };
  const startCanonical = new RegExp(
    `^(?:(?:BEGIN|START)(?:\\s+OF)?(?:\\s+THE)?\\s+${KIND_PHRASE}` +
      `|${KIND_PHRASE}\\s+(?:BEGINS|STARTS))\\b`,
  ).exec(canonical);
  if (startCanonical) {
    return {
      ...base,
      kind: kindOfPhrase(startCanonical[1] ?? startCanonical[2]),
      role: "start",
      subject: subjectAfter(new RegExp(
        `^(?:(?:BEGIN|START)(?:\\s+OF)?(?:\\s+THE)?\\s+${KIND_PHRASE}` +
          `|${KIND_PHRASE}\\s+(?:BEGINS|STARTS))`,
        "i",
      )),
      headingQualifier: false, genericEnd: false,
    };
  }

  // A transition whose destination is the sequence:
  // "CUT TO: MONTAGE", "DISSOLVE TO: SERIES OF SHOTS".
  const destinationMatch = new RegExp(
    `\\bTO:?\\s+${KIND_PHRASE}$`,
  ).exec(canonical);
  if (destinationMatch &&
      /^(?:CUT|SMASH|MATCH|DISSOLVE|FADE|WIPE)\b/.test(canonical)) {
    return {
      ...base,
      kind: kindOfPhrase(destinationMatch[1]),
      role: "label", subject: null,
      headingQualifier: false, genericEnd: false,
    };
  }

  // Bare label at the head of the line: the kind phrase, an
  // optional joiner ("INTERCUT WITH:"), and a subject that is
  // either set off by a separator or short enough to read as a
  // label rather than a sentence.
  const labelMatch = new RegExp(
    `^${KIND_PHRASE}(?:\\s+(?:WITH|BETWEEN))?\\b`,
    "i",
  ).exec(collapsed);
  if (labelMatch) {
    const rest = collapsed.slice(labelMatch[0].length).trim();
    const separator = /^[:\-—–]\s*/.exec(rest);
    const subject = separator
      ? rest.slice(separator[0].length)
          .replace(/[:.…!]+$/, "").trim() || null
      : rest === ""
        ? null
        : rest.replace(/[:.…!]+$/, "").trim();
    const subjectWords = subject === null ? 0 : countWords(subject);
    const sentenceLike = subject !== null &&
      /[.!?]\s+\S/.test(subject);
    if (separator || subject === null ||
        (subjectWords <= 6 && !sentenceLike &&
          casingOf(collapsed) === "uppercase")) {
      return {
        ...base,
        kind: kindOfPhrase(labelMatch[1]),
        role: "label",
        subject,
        headingQualifier: false, genericEnd: false,
      };
    }
  }

  const mentions = classifyScreenplayMontageMentionText(text);
  if (mentions.length > 0) {
    return {
      ...base, kind: mentions[0].kind, role: "mention",
      subject: null, headingQualifier: false, genericEnd: false,
    };
  }
  return none;
}

// ---------------------------------------------------------------------------
// Content tags
// ---------------------------------------------------------------------------

export const SCREENPLAY_MONTAGE_CONTENT_TAGS = [
  "time-passage",
  "training-practice",
  "travel-journey",
  "preparation-building",
  "work-routine",
  "performance-music",
  "celebration",
  "memory",
  "search-investigation",
] as const;
export type ScreenplayMontageContentTag =
  (typeof SCREENPLAY_MONTAGE_CONTENT_TAGS)[number];

export interface ScreenplayMontageTagDef {
  tag: ScreenplayMontageContentTag;
  label: string;
  description: string;
}

export const SCREENPLAY_MONTAGE_TAG_DEFS:
  readonly ScreenplayMontageTagDef[] = [
    { tag: "time-passage", label: "Time passage",
      description: "\"weeks pass\", \"calendar pages\", \"day after day\"." },
    { tag: "training-practice", label: "Training / practice",
      description: "\"trains\", \"runs laps\", \"rehearses\", \"drills\"." },
    { tag: "travel-journey", label: "Travel / journey",
      description: "\"road trip\", \"bus\", \"ferry\", \"miles\"." },
    { tag: "preparation-building", label: "Preparation / building",
      description: "\"builds\", \"packs\", \"assembles\", \"gets ready\"." },
    { tag: "work-routine", label: "Work / routine",
      description: "\"shift\", \"customers\", \"paperwork\", \"routine\"." },
    { tag: "performance-music", label: "Performance / music",
      description: "\"stage\", \"audience\", \"song\", \"applause\"." },
    { tag: "celebration", label: "Celebration",
      description: "\"party\", \"wedding\", \"fireworks\", \"toast\"." },
    { tag: "memory", label: "Memory",
      description: "\"remembers\", \"childhood\", \"photograph\", \"flashback\"." },
    { tag: "search-investigation", label: "Search / investigation",
      description: "\"searches\", \"clues\", \"evidence\", \"surveillance\"." },
  ];

/** Fixed surface lexicon behind the content tags, exported so
 *  the tagging reproduces. Phrases match whole words in the
 *  label and shot text; a tag records that the words appear. */
export const SCREENPLAY_MONTAGE_TAG_PHRASES: ReadonlyArray<{
  tag: ScreenplayMontageContentTag;
  phrases: readonly string[];
}> = [
  { tag: "time-passage", phrases: [
    "days pass", "weeks pass", "months pass", "years pass",
    "time passes", "calendar pages", "seasons change",
    "sun rises", "sun sets", "clock hands", "day after day",
    "night after night", "hour after hour", "grows older",
    "snow melts", "leaves fall", "hair grows",
  ] },
  { tag: "training-practice", phrases: [
    "trains", "training", "practises", "practices", "practising",
    "practicing", "rehearses", "rehearsing", "rehearsal",
    "drills", "workout", "lifts weights", "runs laps", "spars",
    "sparring", "push-ups", "pull-ups", "shadowboxes",
  ] },
  { tag: "travel-journey", phrases: [
    "road trip", "journey", "travels", "travelling", "traveling",
    "highway", "airport", "bus", "ferry", "miles", "drives",
    "sailing", "border", "city after city", "train station",
    "passport",
  ] },
  { tag: "preparation-building", phrases: [
    "builds", "building", "prepares", "preparing", "packs",
    "packing", "assembles", "repairs", "constructs", "sets up",
    "gets ready", "getting ready", "paints the", "hammering",
  ] },
  { tag: "work-routine", phrases: [
    "shift", "office", "factory", "customers", "deliveries",
    "paperwork", "routine", "alarm clock", "clock in",
    "clock out", "works the", "at work",
  ] },
  { tag: "performance-music", phrases: [
    "performs", "performing", "stage", "audience", "sings",
    "singing", "song", "music", "concert", "applause",
    "dances", "dancing", "encore",
  ] },
  { tag: "celebration", phrases: [
    "party", "wedding", "birthday", "celebration", "toast",
    "fireworks", "festival", "cheers", "celebrates",
  ] },
  { tag: "memory", phrases: [
    "remembers", "remembering", "memory", "memories",
    "childhood", "photograph", "photographs", "old photos",
    "flashback", "younger",
  ] },
  { tag: "search-investigation", phrases: [
    "searches", "searching", "investigates", "investigating",
    "clues", "evidence", "surveillance", "questions witnesses",
    "follows the trail", "case file",
  ] },
];

const TAG_PATTERNS: ReadonlyArray<{
  tag: ScreenplayMontageContentTag;
  phrase: string;
  pattern: RegExp;
}> = SCREENPLAY_MONTAGE_TAG_PHRASES.flatMap((entry) =>
  entry.phrases.map((phrase) => ({
    tag: entry.tag,
    phrase,
    pattern: new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(phrase).replace(/ /g, "\\s+")}` +
        `(?![a-z0-9'])`,
      "g",
    ),
  })),
);

export interface ScreenplayMontageTagMatch {
  tag: ScreenplayMontageContentTag;
  /** The lexicon phrase that matched. */
  phrase: string;
  /** The matched surface text, as written. */
  evidence: string;
  start: number;
  end: number;
}

/** Content-tag matches in one text, in span order. */
export function classifyScreenplayMontageTagText(
  text: string,
): ScreenplayMontageTagMatch[] {
  const lower = maskText(text).toLowerCase();
  const matches: ScreenplayMontageTagMatch[] = [];
  for (const { tag, phrase, pattern } of TAG_PATTERNS) {
    pattern.lastIndex = 0;
    let found: RegExpExecArray | null;
    while ((found = pattern.exec(lower)) !== null) {
      matches.push({
        tag,
        phrase,
        evidence: text.slice(found.index, found.index + found[0].length),
        start: found.index,
        end: found.index + found[0].length,
      });
      if (pattern.lastIndex === found.index) pattern.lastIndex += 1;
    }
  }
  return matches.sort(
    (a, b) => a.start - b.start || b.end - a.end ||
      a.tag.localeCompare(b.tag));
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export type ScreenplayMontageStartForm =
  | "heading-qualifier"
  | "action-label"
  | "centered-label"
  | "transition-label";

export type ScreenplayMontageClosure =
  | "explicit-end"
  | "next-scene"
  | "section"
  | "script-end";

export const SCREENPLAY_MONTAGE_CLOSURES: readonly
  ScreenplayMontageClosure[] = [
    "explicit-end", "next-scene", "section", "script-end",
  ];

export type ScreenplayMontageShotLabelKind =
  | "letter"
  | "number"
  | "dash"
  | "shot-label"
  | "slugline"
  | "action"
  | "label-subject"
  | "dialogue-led"
  | "lyrics-led";

export interface ScreenplayMontageShot {
  /** 1-based position among all shots, in element order. */
  position: number;
  sequenceId: number;
  /** 1-based position inside its sequence. */
  indexInSequence: number;
  startElementIndex: number;
  endElementIndex: number;
  elementIndexes: number[];
  /** Written shot label ("A", "3", "--", a slugline), or null. */
  label: string | null;
  labelKind: ScreenplayMontageShotLabelKind;
  excerpt: string;
  actionWords: number;
  spokenWords: number;
  dialogueLines: number;
  lyricsLines: number;
  speakers: string[];
  hasDialogue: boolean;
  hasLyrics: boolean;
  hasVoiceOver: boolean;
  /** Slugline fields, null when the shot carries no slugline. */
  heading: string | null;
  location: string | null;
  timeOfDay: string | null;
  dayNight: "DAY" | "NIGHT" | null;
  interiorExterior: string | null;
  tags: ScreenplayMontageContentTag[];
  pageEstimate: number | null;
  third: 1 | 2 | 3;
}

export interface ScreenplayMontageSequence {
  /** 1-based position among sequences, in opening order. */
  id: number;
  kind: ScreenplayMontageKind;
  /** Opening marker text as written. */
  label: string;
  subject: string | null;
  startForm: ScreenplayMontageStartForm;
  startElementIndex: number;
  /** Last element of the span, end marker included when present. */
  endElementIndex: number;
  closure: ScreenplayMontageClosure;
  /** Opened by a start/label marker rather than a heading. */
  explicitStart: boolean;
  explicitEnd: boolean;
  /** Kind named by the end marker, or null. */
  endKind: ScreenplayMontageKind | null;
  /** The end marker named a different kind than the opening. */
  endKindMismatch: boolean;
  /** Further opening markers merged into this sequence. */
  additionalStartMarkers: number;
  parentSequenceId: number | null;
  childSequenceIds: number[];
  /** Nesting depth; 1 is top-level. */
  depth: number;
  startSceneIndex: number | null;
  endSceneIndex: number | null;
  sceneIndexes: number[];
  headings: string[];
  /** The sequence runs across slugline shot beats. */
  multiScene: boolean;
  spanElements: number;
  /** Printing content elements inside the span, opening and
   *  closing markers excluded. */
  contentElements: number;
  shots: number;
  actionWords: number;
  spokenWords: number;
  dialogueLines: number;
  lyricsLines: number;
  speakers: string[];
  voiceOverSpeakers: string[];
  hasDialogue: boolean;
  hasLyrics: boolean;
  /** No dialogue and no lyrics inside the span. */
  isSilent: boolean;
  /** Distinct slugline / opening-heading locations, in order. */
  locations: string[];
  /** Location changes between consecutive slugline shots. */
  locationChanges: number;
  timesOfDay: string[];
  timeChanges: number;
  dayNightPattern: Array<"DAY" | "NIGHT">;
  interiorExteriorPattern: string[];
  internalTransitions: string[];
  centeredLines: number;
  tags: ScreenplayMontageContentTag[];
  /** Lexicon phrases matched, per tag, in first-match order. */
  tagEvidence: Array<{
    tag: ScreenplayMontageContentTag;
    phrases: string[];
  }>;
  shotLabelKinds: ScreenplayMontageShotLabelKind[];
  meanShotActionWords: number | null;
  longestShotActionWords: number | null;
  pageEstimateStart: number | null;
  pageEstimateEnd: number | null;
  estimatedPagesSpan: number | null;
  shareOfElements: number;
  third: 1 | 2 | 3;
}

export type ScreenplayMontageMarkerResolvedRole =
  | "start"
  | "nested-start"
  | "heading-qualifier"
  | "end"
  | "orphan-end"
  | "section-label"
  | "synopsis-label";

export interface ScreenplayMontageMarker {
  position: number;
  elementIndex: number;
  elementType: ScreenplayElementType;
  text: string;
  kind: ScreenplayMontageKind | null;
  role: ScreenplayMontageMarkerResolvedRole;
  subject: string | null;
  /** Sequence the marker opens, merges into, or closes. */
  sequenceId: number | null;
  sceneIndex: number | null;
  genericEnd: boolean;
  casing: ScreenplayMontageCasing;
  punctuation: ScreenplayMontagePunctuation;
  forced: boolean;
}

export interface ScreenplayMontageMention {
  kind: ScreenplayMontageKind;
  evidence: string;
  elementIndex: number;
  elementType: "action" | "centered" | "dialogue";
  sceneIndex: number | null;
  /** Sequence open at the mention, or null outside one. */
  sequenceId: number | null;
  start: number;
  end: number;
  excerpt: string;
}

export interface ScreenplayMontageKindRow {
  kind: ScreenplayMontageKind;
  label: string;
  sequences: number;
  shareOfSequences: number;
  shots: number;
  markers: number;
  mentions: number;
  explicitEnds: number;
  silentSequences: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
}

export interface ScreenplayMontageTagRow {
  tag: ScreenplayMontageContentTag;
  label: string;
  sequences: number;
  shots: number;
  phrases: string[];
}

export interface ScreenplayMontageCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayMontageGap {
  fromSequenceId: number;
  toSequenceId: number;
  /** Elements strictly between the two sequence spans. */
  elementsBetween: number;
  scenesBetween: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplayMontageThird {
  third: 1 | 2 | 3;
  sequencesStarting: number;
  shotsStarting: number;
  markers: number;
  mentions: number;
  scenesStarting: number;
}

export type ScreenplayMontageObservationCode =
  | "empty-script"
  | "no-sequences"
  | "no-scenes"
  | "orphan-end-markers"
  | "unclosed-explicit-sequences"
  | "all-explicit-sequences-closed"
  | "nested-sequences"
  | "silent-sequences"
  | "dialogue-sequences"
  | "voice-over-sequences"
  | "lyrics-sequences"
  | "multi-scene-sequences"
  | "multi-location-sequences"
  | "single-shot-sequences"
  | "shotless-sequences"
  | "time-passage-language"
  | "opening-third-sequence"
  | "closing-third-sequence"
  | "mentions"
  | "single-kind";

export interface ScreenplayMontageObservation {
  code: ScreenplayMontageObservationCode;
  message: string;
  /** Element or sequence indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayMontageDepthSummary {
  elements: number;
  scenes: number;
  sequences: number;
  topLevelSequences: number;
  nestedSequences: number;
  shots: number;
  markers: number;
  mentions: number;
  orphanEndMarkers: number;
  distinctKinds: number;
  headingStarts: number;
  explicitStarts: number;
  explicitEnds: number;
  /** Explicitly opened sequences with no end marker. */
  unclosedExplicit: number;
  silentSequences: number;
  dialogueSequences: number;
  lyricsSequences: number;
  voiceOverSequences: number;
  multiSceneSequences: number;
  multiLocationSequences: number;
  timePassageSequences: number;
  /** Elements covered by at least one sequence span. */
  coveredElements: number;
  coverageShare: number;
  sequencesPerScene: number | null;
  sequencesPerEstimatedPage: number | null;
  sequencesPer100Elements: number | null;
  shotsPerSequenceMean: number | null;
  shotsPerSequenceMedian: number | null;
  shotsPerSequenceMin: number | null;
  shotsPerSequenceMax: number | null;
  meanShotActionWords: number | null;
  medianShotActionWords: number | null;
  longestShotActionWords: number | null;
  estimatedPages: number;
  pageCount: number;
  firstSequence: string | null;
  firstSequenceKind: ScreenplayMontageKind | null;
  firstSequenceElement: number | null;
  lastSequence: string | null;
  lastSequenceKind: ScreenplayMontageKind | null;
  lastSequenceElement: number | null;
  meanGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplayMontageDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayMontageDepthSummary;
  sequences: ScreenplayMontageSequence[];
  shots: ScreenplayMontageShot[];
  markers: ScreenplayMontageMarker[];
  mentions: ScreenplayMontageMention[];
  kindRows: ScreenplayMontageKindRow[];
  tagRows: ScreenplayMontageTagRow[];
  closureRows: Array<ScreenplayMontageCountRow<ScreenplayMontageClosure>>;
  startFormRows: Array<
    ScreenplayMontageCountRow<ScreenplayMontageStartForm>>;
  shotLabelRows: Array<
    ScreenplayMontageCountRow<ScreenplayMontageShotLabelKind>>;
  gaps: ScreenplayMontageGap[];
  thirds: ScreenplayMontageThird[];
  observations: ScreenplayMontageObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Script scan
// ---------------------------------------------------------------------------

interface SceneRecord {
  sceneIndex: number;
  heading: string;
  headingElement: number;
}

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplayMontageCountRow<T>> {
  return order.map((value) => {
    const count = values.filter((entry) => entry === value).length;
    return { value, count, share: share(count, values.length) };
  });
}

// Mutable builders, finalised into the report records above.
interface ShotBuilder {
  sequenceId: number;
  indexInSequence: number;
  startElementIndex: number;
  endElementIndex: number;
  elementIndexes: number[];
  label: string | null;
  labelKind: ScreenplayMontageShotLabelKind;
  excerptSource: string;
  actionWords: number;
  spokenWords: number;
  dialogueLines: number;
  lyricsLines: number;
  speakerKeys: string[];
  speakers: string[];
  hasVoiceOver: boolean;
  heading: string | null;
  location: string | null;
  timeOfDay: string | null;
  dayNight: "DAY" | "NIGHT" | null;
  interiorExterior: string | null;
  tagText: string[];
}

interface SequenceBuilder {
  id: number;
  kind: ScreenplayMontageKind;
  label: string;
  subject: string | null;
  startForm: ScreenplayMontageStartForm;
  startElementIndex: number;
  endElementIndex: number;
  closure: ScreenplayMontageClosure;
  explicitEnd: boolean;
  endKind: ScreenplayMontageKind | null;
  endKindMismatch: boolean;
  additionalStartMarkers: number;
  parentSequenceId: number | null;
  childSequenceIds: number[];
  depth: number;
  headingBounded: boolean;
  multiScene: boolean;
  hasContent: boolean;
  startSceneIndex: number | null;
  sceneIndexSet: Set<number>;
  contentElementSet: Set<number>;
  shots: ShotBuilder[];
  currentShot: ShotBuilder | null;
  pendingCue: { key: string; display: string; voiceOver: boolean } | null;
  speakerKeys: string[];
  speakers: string[];
  voiceOverKeys: string[];
  voiceOverSpeakers: string[];
  dialogueLines: number;
  lyricsLines: number;
  spokenWords: number;
  internalTransitions: string[];
  centeredLines: number;
  openingLocation: string | null;
  openingTimeOfDay: string | null;
  openingDayNight: "DAY" | "NIGHT" | null;
  openingInteriorExterior: string | null;
  subjectTagText: string[];
}

const SHOT_LINE_LABEL =
  /^\s*(?:([A-Za-z])\)|([A-Za-z])\.|(\d{1,3})\)|(\d{1,3})\.|(--|—|-|•))\s+(.+)$/;
const SHOT_HEAD_LABEL =
  /^\s*(SHOT(?:\s+\d+)?|ANGLE(?:\s+ON)?|INSERT|CLOSE\s+ON|WIDE\s+ON)\s*[:\-—]\s*(.*)$/i;

interface ActionSegment {
  label: string | null;
  labelKind: ScreenplayMontageShotLabelKind;
  text: string;
}

/** Split one action element into shot segments. Labelled lines
 *  (A) / 1. / -- / SHOT 2:) each open a segment and following
 *  unlabelled lines join it; an element with no labelled line
 *  is a single segment. */
function splitActionSegments(text: string): ActionSegment[] {
  const lines = text.split("\n");
  const segments: ActionSegment[] = [];
  let current: ActionSegment | null = null;
  for (const line of lines) {
    const labelled = SHOT_LINE_LABEL.exec(line);
    const headed = labelled ? null : SHOT_HEAD_LABEL.exec(line);
    if (labelled) {
      const letter = labelled[1] ?? labelled[2];
      const number = labelled[3] ?? labelled[4];
      const dash = labelled[5];
      current = {
        label: letter
          ? letter.toUpperCase()
          : number ?? dash,
        labelKind: letter ? "letter" : number ? "number" : "dash",
        text: labelled[6].trim(),
      };
      segments.push(current);
    } else if (headed) {
      current = {
        label: headed[1].replace(/\s+/g, " ").toUpperCase(),
        labelKind: "shot-label",
        text: headed[2].trim(),
      };
      segments.push(current);
    } else if (current) {
      current.text = `${current.text} ${line.trim()}`.trim();
    } else {
      current = { label: null, labelKind: "action", text: line.trim() };
      segments.push(current);
    }
  }
  return segments.filter((segment) => segment.text !== "" ||
    segment.label !== null);
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

export function buildScreenplayMontageDepthReport(
  script: ScreenplayScript,
  options: ScreenplayMontageDepthOptions = {},
): ScreenplayMontageDepthReport {
  const resolved = resolveOptions(options);
  const elements = script.elements;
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
  const thirdOf = (elementIndex: number): 1 | 2 | 3 =>
    elements.length === 0
      ? 1
      : (Math.min(3, Math.floor(
          (elementIndex / elements.length) * 3) + 1) as 1 | 2 | 3);

  // Scene membership per element; a heading opens its scene.
  const scenes: SceneRecord[] = [];
  const elementScene: Array<number | null> = [];
  {
    let current: number | null = null;
    elements.forEach((element, elementIndex) => {
      if (element.type === "scene_heading") {
        current = scenes.length + 1;
        scenes.push({
          sceneIndex: current,
          heading: element.text,
          headingElement: elementIndex,
        });
      }
      elementScene.push(current);
    });
  }

  const builders: SequenceBuilder[] = [];
  const stack: SequenceBuilder[] = [];
  const markers: ScreenplayMontageMarker[] = [];
  const mentions: ScreenplayMontageMention[] = [];
  const speakerDisplay = new Map<string, string>();

  const top = (): SequenceBuilder | null =>
    stack[stack.length - 1] ?? null;

  const addMarker = (
    elementIndex: number,
    classified: ScreenplayMontageMarkerClassification,
    role: ScreenplayMontageMarkerResolvedRole,
    sequenceId: number | null,
  ): void => {
    const element = elements[elementIndex];
    markers.push({
      position: markers.length + 1,
      elementIndex,
      elementType: element.type,
      text: element.text.trim().replace(/\s+/g, " "),
      kind: classified.kind,
      role,
      subject: classified.subject,
      sequenceId,
      sceneIndex: elementScene[elementIndex],
      genericEnd: classified.genericEnd,
      casing: classified.casing,
      punctuation: classified.punctuation,
      forced: element.forced === true,
    });
  };

  const openSequence = (
    elementIndex: number,
    kind: ScreenplayMontageKind,
    label: string,
    subject: string | null,
    startForm: ScreenplayMontageStartForm,
  ): SequenceBuilder => {
    const parent = top();
    const builder: SequenceBuilder = {
      id: builders.length + 1,
      kind,
      label,
      subject,
      startForm,
      startElementIndex: elementIndex,
      endElementIndex: elementIndex,
      closure: "script-end",
      explicitEnd: false,
      endKind: null,
      endKindMismatch: false,
      additionalStartMarkers: 0,
      parentSequenceId: parent?.id ?? null,
      childSequenceIds: [],
      depth: stack.length + 1,
      headingBounded: startForm === "heading-qualifier",
      multiScene: false,
      hasContent: false,
      startSceneIndex: elementScene[elementIndex],
      sceneIndexSet: new Set(
        elementScene[elementIndex] === null
          ? []
          : [elementScene[elementIndex] as number]),
      contentElementSet: new Set(),
      shots: [],
      currentShot: null,
      pendingCue: null,
      speakerKeys: [],
      speakers: [],
      voiceOverKeys: [],
      voiceOverSpeakers: [],
      dialogueLines: 0,
      lyricsLines: 0,
      spokenWords: 0,
      internalTransitions: [],
      centeredLines: 0,
      openingLocation: null,
      openingTimeOfDay: null,
      openingDayNight: null,
      openingInteriorExterior: null,
      subjectTagText: subject === null ? [] : [subject],
    };
    if (parent) parent.childSequenceIds.push(builder.id);
    builders.push(builder);
    stack.push(builder);
    return builder;
  };

  const closeTop = (
    closure: ScreenplayMontageClosure,
    endElementIndex: number,
  ): SequenceBuilder | null => {
    const builder = stack.pop() ?? null;
    if (builder) {
      builder.closure = closure;
      builder.endElementIndex = Math.max(
        builder.startElementIndex, endElementIndex);
    }
    return builder;
  };

  const newShot = (
    builder: SequenceBuilder,
    elementIndex: number,
    label: string | null,
    labelKind: ScreenplayMontageShotLabelKind,
    excerptSource: string,
  ): ShotBuilder => {
    const shot: ShotBuilder = {
      sequenceId: builder.id,
      indexInSequence: builder.shots.length + 1,
      startElementIndex: elementIndex,
      endElementIndex: elementIndex,
      elementIndexes: [elementIndex],
      label,
      labelKind,
      excerptSource,
      actionWords: 0,
      spokenWords: 0,
      dialogueLines: 0,
      lyricsLines: 0,
      speakerKeys: [],
      speakers: [],
      hasVoiceOver: false,
      heading: null,
      location: null,
      timeOfDay: null,
      dayNight: null,
      interiorExterior: null,
      tagText: excerptSource === "" ? [] : [excerptSource],
    };
    builder.shots.push(shot);
    builder.currentShot = shot;
    builder.hasContent = true;
    return shot;
  };

  const touchContent = (
    builder: SequenceBuilder,
    elementIndex: number,
  ): void => {
    builder.contentElementSet.add(elementIndex);
    const sceneIndex = elementScene[elementIndex];
    if (sceneIndex !== null) builder.sceneIndexSet.add(sceneIndex);
    if (PRINTING_TYPES.has(elements[elementIndex].type)) {
      builder.hasContent = true;
    }
  };

  const recordMentions = (elementIndex: number): void => {
    if (!resolved.includeMentions) return;
    const element = elements[elementIndex];
    if (element.type !== "action" && element.type !== "centered" &&
        element.type !== "dialogue") {
      return;
    }
    for (const match of classifyScreenplayMontageMentionText(
      element.text)) {
      mentions.push({
        kind: match.kind,
        evidence: match.evidence,
        elementIndex,
        elementType: element.type,
        sceneIndex: elementScene[elementIndex],
        sequenceId: top()?.id ?? null,
        start: match.start,
        end: match.end,
        excerpt: screenplayMontageExcerpt(
          element.text, resolved.excerptChars),
      });
    }
  };

  elements.forEach((element, elementIndex) => {
    const classified = classifyScreenplayMontageMarkerText(element.text);

    // Sections close every open sequence; a montage label in a
    // section or synopsis is an outline marker, not a printing
    // declaration, so it opens nothing.
    if (element.type === "section") {
      while (stack.length > 0) {
        closeTop("section", elementIndex - 1);
      }
      if ((classified.role === "label" || classified.role === "start") &&
          classified.kind !== null) {
        addMarker(elementIndex, classified, "section-label", null);
      }
      return;
    }
    if (element.type === "synopsis") {
      if ((classified.role === "label" || classified.role === "start") &&
          classified.kind !== null) {
        addMarker(elementIndex, classified, "synopsis-label", null);
      }
      return;
    }
    if (element.type === "note" || element.type === "boneyard" ||
        element.type === "page_break") {
      return;
    }

    // Explicit closings in printing elements.
    if (classified.role === "end" &&
        (element.type === "action" || element.type === "centered" ||
          element.type === "transition")) {
      const open = top();
      if (open) {
        open.explicitEnd = true;
        open.endKind = classified.kind;
        open.endKindMismatch = classified.kind !== null &&
          classified.kind !== open.kind;
        closeTop("explicit-end", elementIndex);
        addMarker(elementIndex, classified, "end", open.id);
      } else if (!classified.genericEnd) {
        // A generic "BACK TO SCENE" with nothing open may close
        // a flashback instead; it is not counted either way.
        addMarker(elementIndex, classified, "orphan-end", null);
      }
      return;
    }

    // Scene headings: qualified headings declare a sequence;
    // plain headings close bounded sequences or become slugline
    // shot beats inside a sequence that runs across scenes.
    if (element.type === "scene_heading") {
      const parsed = parseSceneHeadingDetailed(element.text, {
        sceneNumber: element.sceneNumber ?? null,
      });
      const qualifierKind = classified.headingQualifier
        ? classified.kind
        : classified.role === "label"
          ? classified.kind
          : null;
      if (qualifierKind !== null) {
        const open = top();
        if (open && !open.hasContent && open.kind === qualifierKind &&
            !open.headingBounded) {
          // "BEGIN MONTAGE:" straight into a qualified heading
          // is one declaration written twice.
          open.additionalStartMarkers += 1;
          open.headingBounded = true;
          open.openingLocation =
            parsed.location === "" ? null : parsed.location;
          open.openingTimeOfDay = parsed.timeOfDay;
          open.openingDayNight = parsed.dayNight;
          open.openingInteriorExterior = parsed.interiorExterior;
          const sceneIndex = elementScene[elementIndex];
          if (sceneIndex !== null) open.sceneIndexSet.add(sceneIndex);
          addMarker(
            elementIndex, classified, "heading-qualifier", open.id);
          return;
        }
        while (top()?.headingBounded) {
          closeTop("next-scene", elementIndex - 1);
        }
        const builder = openSequence(
          elementIndex, qualifierKind,
          element.text.trim().replace(/\s+/g, " "),
          classified.subject, "heading-qualifier");
        builder.openingLocation =
          parsed.location === "" ? null : parsed.location;
        builder.openingTimeOfDay = parsed.timeOfDay;
        builder.openingDayNight = parsed.dayNight;
        builder.openingInteriorExterior = parsed.interiorExterior;
        addMarker(
          elementIndex, classified, "heading-qualifier", builder.id);
        return;
      }
      // Plain heading: close sequences it bounds, innermost
      // first. A heading-bounded sequence ends here; an
      // explicitly opened sequence that already holds content
      // from its starting scene and has not crossed a slugline
      // ends here too.
      for (;;) {
        const open = top();
        if (!open) break;
        if (open.headingBounded ||
            (open.hasContent && !open.multiScene)) {
          closeTop("next-scene", elementIndex - 1);
          continue;
        }
        break;
      }
      const open = top();
      if (open) {
        open.multiScene = true;
        touchContent(open, elementIndex);
        const shot = newShot(
          open, elementIndex,
          element.text.trim().replace(/\s+/g, " "),
          "slugline", element.text);
        shot.heading = element.text.trim().replace(/\s+/g, " ");
        shot.location = parsed.location === "" ? null : parsed.location;
        shot.timeOfDay = parsed.timeOfDay;
        shot.dayNight = parsed.dayNight;
        shot.interiorExterior = parsed.interiorExterior;
      }
      return;
    }

    // Opening declarations in action / centred / transition.
    if ((classified.role === "start" || classified.role === "label") &&
        classified.kind !== null &&
        (element.type === "action" || element.type === "centered" ||
          element.type === "transition")) {
      const open = top();
      if (open && !open.hasContent && open.kind === classified.kind) {
        open.additionalStartMarkers += 1;
        if (open.subject === null && classified.subject !== null) {
          open.subject = classified.subject;
          open.subjectTagText.push(classified.subject);
        }
        addMarker(elementIndex, classified, "start", open.id);
        return;
      }
      const startForm: ScreenplayMontageStartForm =
        element.type === "centered"
          ? "centered-label"
          : element.type === "transition"
            ? "transition-label"
            : "action-label";
      const builder = openSequence(
        elementIndex, classified.kind,
        element.text.trim().replace(/\s+/g, " "),
        classified.subject, startForm);
      addMarker(
        elementIndex, classified,
        builder.depth > 1 ? "nested-start" : "start", builder.id);
      // A long subject carries the first beat with it:
      // "MONTAGE: Mara lifts the bar again and again."
      if (classified.subject !== null &&
          countWords(classified.subject) >= 6) {
        touchContent(builder, elementIndex);
        const shot = newShot(
          builder, elementIndex, null, "label-subject",
          classified.subject);
        shot.actionWords = countWords(classified.subject);
      }
      return;
    }

    // Ordinary content.
    const open = top();
    if (!open) {
      recordMentions(elementIndex);
      return;
    }
    touchContent(open, elementIndex);
    if (element.type === "action") {
      const sluglineShot = open.currentShot?.labelKind === "slugline"
        ? open.currentShot
        : null;
      const segments = splitActionSegments(element.text);
      const labelled = segments.some(
        (segment) => segment.labelKind !== "action");
      if (sluglineShot && !labelled) {
        // The slugline beat collects its scene's action.
        sluglineShot.endElementIndex = elementIndex;
        if (!sluglineShot.elementIndexes.includes(elementIndex)) {
          sluglineShot.elementIndexes.push(elementIndex);
        }
        if (sluglineShot.actionWords === 0) {
          sluglineShot.excerptSource = element.text;
        }
        sluglineShot.actionWords += countWords(element.text);
        sluglineShot.tagText.push(element.text);
      } else {
        for (const segment of segments) {
          const shot = newShot(
            open, elementIndex, segment.label, segment.labelKind,
            segment.text);
          shot.actionWords = countWords(segment.text);
        }
      }
      recordMentions(elementIndex);
    } else if (element.type === "character") {
      const cue = cueParts(element);
      const key = speakerKeyOf(cue.name);
      const display = speakerDisplayOf(cue.name);
      if (key !== "") {
        if (!speakerDisplay.has(key)) speakerDisplay.set(key, display);
        const shown = speakerDisplay.get(key) ?? display;
        open.pendingCue = {
          key, display: shown,
          voiceOver: isVoiceOverExtension(cue.extension),
        };
        if (!open.speakerKeys.includes(key)) {
          open.speakerKeys.push(key);
          open.speakers.push(shown);
        }
        if (open.pendingCue.voiceOver &&
            !open.voiceOverKeys.includes(key)) {
          open.voiceOverKeys.push(key);
          open.voiceOverSpeakers.push(shown);
        }
      }
    } else if (element.type === "dialogue" ||
        element.type === "lyrics") {
      const words = countWords(element.text);
      open.spokenWords += words;
      if (element.type === "dialogue") open.dialogueLines += 1;
      else open.lyricsLines += 1;
      let shot = open.currentShot;
      if (!shot) {
        shot = newShot(
          open, elementIndex, null,
          element.type === "dialogue" ? "dialogue-led" : "lyrics-led",
          element.text);
      } else {
        shot.endElementIndex = elementIndex;
        if (!shot.elementIndexes.includes(elementIndex)) {
          shot.elementIndexes.push(elementIndex);
        }
      }
      shot.spokenWords += words;
      if (element.type === "dialogue") shot.dialogueLines += 1;
      else shot.lyricsLines += 1;
      shot.tagText.push(element.text);
      const cue = open.pendingCue;
      if (cue && !shot.speakerKeys.includes(cue.key)) {
        shot.speakerKeys.push(cue.key);
        shot.speakers.push(cue.display);
      }
      if (cue?.voiceOver) shot.hasVoiceOver = true;
      if (element.type === "dialogue") recordMentions(elementIndex);
    } else if (element.type === "parenthetical") {
      const shot = open.currentShot;
      if (shot) {
        shot.endElementIndex = elementIndex;
        if (!shot.elementIndexes.includes(elementIndex)) {
          shot.elementIndexes.push(elementIndex);
        }
      }
    } else if (element.type === "centered" ||
        element.type === "transition") {
      if (element.type === "centered") open.centeredLines += 1;
      else {
        open.internalTransitions.push(
          element.text.trim().replace(/\s+/g, " "));
      }
      const shot = open.currentShot;
      if (shot) {
        shot.endElementIndex = elementIndex;
        if (!shot.elementIndexes.includes(elementIndex)) {
          shot.elementIndexes.push(elementIndex);
        }
        shot.tagText.push(element.text);
      }
      recordMentions(elementIndex);
    }
  });

  while (stack.length > 0) {
    closeTop("script-end", elements.length - 1);
  }

  // -- Finalise shots and sequences -----------------------------------------
  const tagMatchesOf = (texts: readonly string[]) =>
    texts.flatMap((text) => classifyScreenplayMontageTagText(text));
  const tagsOf = (texts: readonly string[]):
    ScreenplayMontageContentTag[] =>
    SCREENPLAY_MONTAGE_CONTENT_TAGS.filter((tag) =>
      tagMatchesOf(texts).some((match) => match.tag === tag));

  const flatShotBuilders = builders
    .flatMap((builder) => builder.shots)
    .sort((a, b) =>
      a.startElementIndex - b.startElementIndex ||
      a.sequenceId - b.sequenceId ||
      a.indexInSequence - b.indexInSequence);
  const shots: ScreenplayMontageShot[] = flatShotBuilders.map(
    (shot, index) => ({
      position: index + 1,
      sequenceId: shot.sequenceId,
      indexInSequence: shot.indexInSequence,
      startElementIndex: shot.startElementIndex,
      endElementIndex: shot.endElementIndex,
      elementIndexes: [...shot.elementIndexes],
      label: shot.label,
      labelKind: shot.labelKind,
      excerpt: screenplayMontageExcerpt(
        shot.excerptSource, resolved.excerptChars),
      actionWords: shot.actionWords,
      spokenWords: shot.spokenWords,
      dialogueLines: shot.dialogueLines,
      lyricsLines: shot.lyricsLines,
      speakers: [...shot.speakers],
      hasDialogue: shot.dialogueLines > 0,
      hasLyrics: shot.lyricsLines > 0,
      hasVoiceOver: shot.hasVoiceOver,
      heading: shot.heading,
      location: shot.location,
      timeOfDay: shot.timeOfDay,
      dayNight: shot.dayNight,
      interiorExterior: shot.interiorExterior,
      tags: tagsOf(shot.tagText),
      pageEstimate: pageEstimateOf(shot.startElementIndex),
      third: thirdOf(shot.startElementIndex),
    }));

  const sequences: ScreenplayMontageSequence[] = builders.map(
    (builder) => {
      const sluglineShots = builder.shots.filter(
        (shot) => shot.labelKind === "slugline");
      const locations: string[] = [];
      const locationKeys = new Set<string>();
      const pushLocation = (location: string | null): void => {
        if (location === null) return;
        const key = normalizeScreenplayLocationKey(location);
        if (!locationKeys.has(key)) {
          locationKeys.add(key);
          locations.push(location);
        }
      };
      pushLocation(builder.openingLocation);
      for (const shot of sluglineShots) pushLocation(shot.location);
      let locationChanges = 0;
      let timeChanges = 0;
      for (let i = 1; i < sluglineShots.length; i += 1) {
        const from = sluglineShots[i - 1];
        const to = sluglineShots[i];
        if (from.location !== null && to.location !== null &&
            normalizeScreenplayLocationKey(from.location) !==
              normalizeScreenplayLocationKey(to.location)) {
          locationChanges += 1;
        }
        if (from.timeOfDay !== null && to.timeOfDay !== null &&
            from.timeOfDay !== to.timeOfDay) {
          timeChanges += 1;
        }
      }
      const timesOfDay: string[] = [];
      if (builder.openingTimeOfDay !== null) {
        timesOfDay.push(builder.openingTimeOfDay);
      }
      for (const shot of sluglineShots) {
        if (shot.timeOfDay !== null &&
            !timesOfDay.includes(shot.timeOfDay)) {
          timesOfDay.push(shot.timeOfDay);
        }
      }
      const dayNightPattern: Array<"DAY" | "NIGHT"> = [];
      if (builder.openingDayNight !== null) {
        dayNightPattern.push(builder.openingDayNight);
      }
      for (const shot of sluglineShots) {
        if (shot.dayNight !== null) dayNightPattern.push(shot.dayNight);
      }
      const interiorExteriorPattern: string[] = [];
      if (builder.openingInteriorExterior !== null) {
        interiorExteriorPattern.push(builder.openingInteriorExterior);
      }
      for (const shot of sluglineShots) {
        if (shot.interiorExterior !== null) {
          interiorExteriorPattern.push(shot.interiorExterior);
        }
      }
      const tagTexts = [
        ...builder.subjectTagText,
        ...builder.shots.flatMap((shot) => shot.tagText),
      ];
      const tagMatches = tagMatchesOf(tagTexts);
      const tags = SCREENPLAY_MONTAGE_CONTENT_TAGS.filter((tag) =>
        tagMatches.some((match) => match.tag === tag));
      const tagEvidence = tags.map((tag) => ({
        tag,
        phrases: [...new Set(
          tagMatches
            .filter((match) => match.tag === tag)
            .map((match) => match.phrase))],
      }));
      const shotActionWords = builder.shots.map(
        (shot) => shot.actionWords);
      const startPage = positionOf(builder.startElementIndex);
      const endPage = positionOf(builder.endElementIndex);
      const sceneIndexes = [...builder.sceneIndexSet]
        .sort((a, b) => a - b);
      return {
        id: builder.id,
        kind: builder.kind,
        label: builder.label,
        subject: builder.subject,
        startForm: builder.startForm,
        startElementIndex: builder.startElementIndex,
        endElementIndex: builder.endElementIndex,
        closure: builder.closure,
        explicitStart: builder.startForm !== "heading-qualifier",
        explicitEnd: builder.explicitEnd,
        endKind: builder.endKind,
        endKindMismatch: builder.endKindMismatch,
        additionalStartMarkers: builder.additionalStartMarkers,
        parentSequenceId: builder.parentSequenceId,
        childSequenceIds: [...builder.childSequenceIds],
        depth: builder.depth,
        startSceneIndex: builder.startSceneIndex,
        endSceneIndex: sceneIndexes[sceneIndexes.length - 1] ?? null,
        sceneIndexes,
        headings: sceneIndexes
          .map((sceneIndex) => scenes[sceneIndex - 1]?.heading)
          .filter((heading): heading is string => heading !== undefined),
        multiScene: builder.multiScene,
        spanElements:
          builder.endElementIndex - builder.startElementIndex + 1,
        contentElements: builder.contentElementSet.size,
        shots: builder.shots.length,
        actionWords: builder.shots.reduce(
          (sum, shot) => sum + shot.actionWords, 0),
        spokenWords: builder.spokenWords,
        dialogueLines: builder.dialogueLines,
        lyricsLines: builder.lyricsLines,
        speakers: [...builder.speakers],
        voiceOverSpeakers: [...builder.voiceOverSpeakers],
        hasDialogue: builder.dialogueLines > 0,
        hasLyrics: builder.lyricsLines > 0,
        isSilent: builder.dialogueLines === 0 &&
          builder.lyricsLines === 0,
        locations,
        locationChanges,
        timesOfDay,
        timeChanges,
        dayNightPattern,
        interiorExteriorPattern,
        internalTransitions: [...builder.internalTransitions],
        centeredLines: builder.centeredLines,
        tags,
        tagEvidence,
        shotLabelKinds: [...new Set(
          builder.shots.map((shot) => shot.labelKind))],
        meanShotActionWords: mean(shotActionWords),
        longestShotActionWords: shotActionWords.length === 0
          ? null
          : Math.max(...shotActionWords),
        pageEstimateStart: pageEstimateOf(builder.startElementIndex),
        pageEstimateEnd: pageEstimateOf(builder.endElementIndex),
        estimatedPagesSpan: startPage === null || endPage === null
          ? null
          : round(endPage - startPage, 4),
        shareOfElements: share(
          builder.endElementIndex - builder.startElementIndex + 1,
          elements.length),
        third: thirdOf(builder.startElementIndex),
      };
    });

  // -- Rows -------------------------------------------------------------------
  const kindRows: ScreenplayMontageKindRow[] =
    SCREENPLAY_MONTAGE_KINDS.map((kind) => {
      const ofKind = sequences.filter(
        (sequence) => sequence.kind === kind);
      const def = SCREENPLAY_MONTAGE_KIND_DEFS.find(
        (entry) => entry.kind === kind);
      return {
        kind,
        label: def?.label ?? kind,
        sequences: ofKind.length,
        shareOfSequences: share(ofKind.length, sequences.length),
        shots: ofKind.reduce(
          (sum, sequence) => sum + sequence.shots, 0),
        markers: markers.filter((marker) => marker.kind === kind).length,
        mentions: mentions.filter(
          (mention) => mention.kind === kind).length,
        explicitEnds: ofKind.filter(
          (sequence) => sequence.explicitEnd).length,
        silentSequences: ofKind.filter(
          (sequence) => sequence.isSilent).length,
        firstElementIndex: ofKind[0]?.startElementIndex ?? null,
        lastElementIndex:
          ofKind[ofKind.length - 1]?.endElementIndex ?? null,
      };
    });

  const tagRows: ScreenplayMontageTagRow[] =
    SCREENPLAY_MONTAGE_CONTENT_TAGS.map((tag) => {
      const def = SCREENPLAY_MONTAGE_TAG_DEFS.find(
        (entry) => entry.tag === tag);
      return {
        tag,
        label: def?.label ?? tag,
        sequences: sequences.filter(
          (sequence) => sequence.tags.includes(tag)).length,
        shots: shots.filter((shot) => shot.tags.includes(tag)).length,
        phrases: [...new Set(sequences.flatMap((sequence) =>
          sequence.tagEvidence
            .filter((entry) => entry.tag === tag)
            .flatMap((entry) => entry.phrases)))],
      };
    });

  const topLevel = sequences.filter(
    (sequence) => sequence.depth === 1);
  const gaps: ScreenplayMontageGap[] = [];
  for (let i = 1; i < topLevel.length; i += 1) {
    const from = topLevel[i - 1];
    const to = topLevel[i];
    const fromPage = positionOf(from.endElementIndex);
    const toPage = positionOf(to.startElementIndex);
    gaps.push({
      fromSequenceId: from.id,
      toSequenceId: to.id,
      elementsBetween: to.startElementIndex - from.endElementIndex - 1,
      scenesBetween: scenes.filter(
        (scene) =>
          scene.headingElement > from.endElementIndex &&
          scene.headingElement < to.startElementIndex).length,
      estimatedPagesBetween: fromPage === null || toPage === null
        ? null
        : round(toPage - fromPage, 4),
    });
  }

  const thirds: ScreenplayMontageThird[] = ([1, 2, 3] as const)
    .map((third) => ({
      third,
      sequencesStarting: sequences.filter(
        (sequence) => sequence.third === third).length,
      shotsStarting: shots.filter(
        (shot) => shot.third === third).length,
      markers: markers.filter(
        (marker) => thirdOf(marker.elementIndex) === third).length,
      mentions: mentions.filter(
        (mention) => thirdOf(mention.elementIndex) === third).length,
      scenesStarting: scenes.filter(
        (scene) => thirdOf(scene.headingElement) === third).length,
    }));

  // -- Summary ------------------------------------------------------------------
  const covered = new Set<number>();
  for (const sequence of sequences) {
    for (let i = sequence.startElementIndex;
        i <= sequence.endElementIndex; i += 1) {
      covered.add(i);
    }
  }
  const shotsPerSequence = sequences.map((sequence) => sequence.shots);
  const shotActionWords = shots.map((shot) => shot.actionWords);
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const explicitStarts = sequences.filter(
    (sequence) => sequence.explicitStart);
  const summary: ScreenplayMontageDepthSummary = {
    elements: elements.length,
    scenes: scenes.length,
    sequences: sequences.length,
    topLevelSequences: topLevel.length,
    nestedSequences: sequences.length - topLevel.length,
    shots: shots.length,
    markers: markers.length,
    mentions: mentions.length,
    orphanEndMarkers: markers.filter(
      (marker) => marker.role === "orphan-end").length,
    distinctKinds: kindRows.filter((row) => row.sequences > 0).length,
    headingStarts: sequences.filter(
      (sequence) => sequence.startForm === "heading-qualifier").length,
    explicitStarts: explicitStarts.length,
    explicitEnds: sequences.filter(
      (sequence) => sequence.explicitEnd).length,
    unclosedExplicit: explicitStarts.filter(
      (sequence) => !sequence.explicitEnd).length,
    silentSequences: sequences.filter(
      (sequence) => sequence.isSilent).length,
    dialogueSequences: sequences.filter(
      (sequence) => sequence.hasDialogue).length,
    lyricsSequences: sequences.filter(
      (sequence) => sequence.hasLyrics).length,
    voiceOverSequences: sequences.filter(
      (sequence) => sequence.voiceOverSpeakers.length > 0).length,
    multiSceneSequences: sequences.filter(
      (sequence) => sequence.multiScene).length,
    multiLocationSequences: sequences.filter(
      (sequence) => sequence.locations.length > 1).length,
    timePassageSequences: sequences.filter(
      (sequence) => sequence.tags.includes("time-passage")).length,
    coveredElements: covered.size,
    coverageShare: share(covered.size, elements.length),
    sequencesPerScene: scenes.length === 0
      ? null
      : round(sequences.length / scenes.length, 4),
    sequencesPerEstimatedPage: pagination.estimatedPages === 0
      ? null
      : round(sequences.length / pagination.estimatedPages, 4),
    sequencesPer100Elements: elements.length === 0
      ? null
      : round((sequences.length / elements.length) * 100, 4),
    shotsPerSequenceMean: mean(shotsPerSequence),
    shotsPerSequenceMedian: median(shotsPerSequence),
    shotsPerSequenceMin: shotsPerSequence.length === 0
      ? null
      : Math.min(...shotsPerSequence),
    shotsPerSequenceMax: shotsPerSequence.length === 0
      ? null
      : Math.max(...shotsPerSequence),
    meanShotActionWords: mean(shotActionWords),
    medianShotActionWords: median(shotActionWords),
    longestShotActionWords: shotActionWords.length === 0
      ? null
      : Math.max(...shotActionWords),
    estimatedPages: pagination.estimatedPages,
    pageCount: pagination.pageCount,
    firstSequence: sequences[0]?.label ?? null,
    firstSequenceKind: sequences[0]?.kind ?? null,
    firstSequenceElement: sequences[0]?.startElementIndex ?? null,
    lastSequence: sequences[sequences.length - 1]?.label ?? null,
    lastSequenceKind: sequences[sequences.length - 1]?.kind ?? null,
    lastSequenceElement:
      sequences[sequences.length - 1]?.startElementIndex ?? null,
    meanGapElements: mean(gapElements),
    longestGapElements: gapElements.length === 0
      ? null
      : Math.max(...gapElements),
  };

  // -- Observations ---------------------------------------------------------------
  const observations: ScreenplayMontageObservation[] = [];
  const observe = (
    code: ScreenplayMontageObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (sequences.length === 0) {
    observe("no-sequences",
      "No declared montage, series of shots, intercut, or " +
        "split-screen sequence appears in the script.");
  }
  if (elements.length > 0 && scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so sequences have no scenes " +
        "to sit in or run across.",
      sequences.map((sequence) => sequence.startElementIndex));
  }
  const orphans = markers.filter(
    (marker) => marker.role === "orphan-end");
  if (orphans.length > 0) {
    observe("orphan-end-markers",
      `${orphans.length} end marker(s) appear with no open ` +
        "sequence to close.",
      orphans.map((marker) => marker.elementIndex),
      orphans.map((marker) => marker.text));
  }
  const unclosed = explicitStarts.filter(
    (sequence) => !sequence.explicitEnd);
  if (unclosed.length > 0) {
    observe("unclosed-explicit-sequences",
      `${unclosed.length} explicitly opened sequence(s) have ` +
        "no end marker; their closure is read from the next " +
        "scene heading, a section, or the end of the script.",
      unclosed.map((sequence) => sequence.id),
      unclosed.map((sequence) => sequence.label));
  } else if (explicitStarts.length > 0) {
    observe("all-explicit-sequences-closed",
      `All ${explicitStarts.length} explicitly opened ` +
        "sequence(s) close with an end marker.",
      explicitStarts.map((sequence) => sequence.id));
  }
  if (summary.nestedSequences > 0) {
    observe("nested-sequences",
      `${summary.nestedSequences} sequence(s) open inside ` +
        "another sequence.",
      sequences
        .filter((sequence) => sequence.depth > 1)
        .map((sequence) => sequence.id));
  }
  if (summary.silentSequences > 0) {
    observe("silent-sequences",
      `${summary.silentSequences} of ${sequences.length} ` +
        "sequence(s) print with no dialogue and no lyrics.",
      sequences
        .filter((sequence) => sequence.isSilent)
        .map((sequence) => sequence.id));
  }
  if (summary.dialogueSequences > 0) {
    observe("dialogue-sequences",
      `${summary.dialogueSequences} sequence(s) carry dialogue.`,
      sequences
        .filter((sequence) => sequence.hasDialogue)
        .map((sequence) => sequence.id),
      [...new Set(sequences.flatMap(
        (sequence) => sequence.speakers))]);
  }
  if (summary.voiceOverSequences > 0) {
    observe("voice-over-sequences",
      `${summary.voiceOverSequences} sequence(s) carry a ` +
        "voice-over or off-screen cue.",
      sequences
        .filter((sequence) => sequence.voiceOverSpeakers.length > 0)
        .map((sequence) => sequence.id),
      [...new Set(sequences.flatMap(
        (sequence) => sequence.voiceOverSpeakers))]);
  }
  if (summary.lyricsSequences > 0) {
    observe("lyrics-sequences",
      `${summary.lyricsSequences} sequence(s) carry lyrics lines.`,
      sequences
        .filter((sequence) => sequence.hasLyrics)
        .map((sequence) => sequence.id));
  }
  if (summary.multiSceneSequences > 0) {
    observe("multi-scene-sequences",
      `${summary.multiSceneSequences} sequence(s) run across ` +
        "slugline shot beats.",
      sequences
        .filter((sequence) => sequence.multiScene)
        .map((sequence) => sequence.id));
  }
  if (summary.multiLocationSequences > 0) {
    observe("multi-location-sequences",
      `${summary.multiLocationSequences} sequence(s) name ` +
        "more than one slugline location.",
      sequences
        .filter((sequence) => sequence.locations.length > 1)
        .map((sequence) => sequence.id),
      [...new Set(sequences.flatMap(
        (sequence) => sequence.locations))]);
  }
  const singleShot = sequences.filter(
    (sequence) => sequence.shots === 1);
  if (singleShot.length > 0) {
    observe("single-shot-sequences",
      `${singleShot.length} sequence(s) hold a single shot beat.`,
      singleShot.map((sequence) => sequence.id));
  }
  const shotless = sequences.filter(
    (sequence) => sequence.shots === 0);
  if (shotless.length > 0) {
    observe("shotless-sequences",
      `${shotless.length} declared sequence(s) hold no shot ` +
        "beats before they close.",
      shotless.map((sequence) => sequence.id),
      shotless.map((sequence) => sequence.label));
  }
  if (summary.timePassageSequences > 0) {
    observe("time-passage-language",
      `Time-passage language appears in ` +
        `${summary.timePassageSequences} sequence(s).`,
      sequences
        .filter((sequence) => sequence.tags.includes("time-passage"))
        .map((sequence) => sequence.id),
      tagRows.find((row) => row.tag === "time-passage")?.phrases ?? []);
  }
  const openingThird = sequences.filter(
    (sequence) => sequence.third === 1);
  if (openingThird.length > 0) {
    observe("opening-third-sequence",
      `${openingThird.length} sequence(s) open in the first ` +
        "third of the element list.",
      openingThird.map((sequence) => sequence.id));
  }
  const closingThird = sequences.filter(
    (sequence) => sequence.third === 3);
  if (closingThird.length > 0) {
    observe("closing-third-sequence",
      `${closingThird.length} sequence(s) open in the last ` +
        "third of the element list.",
      closingThird.map((sequence) => sequence.id));
  }
  if (mentions.length > 0) {
    observe("mentions",
      `Montage language is mentioned ${mentions.length} ` +
        "time(s) inside action, centred, or dialogue lines, " +
        "apart from the declared sequences.",
      mentions.map((mention) => mention.elementIndex));
  }
  if (sequences.length > 1 && summary.distinctKinds === 1) {
    observe("single-kind",
      `All ${sequences.length} sequences are one kind ` +
        `(${sequences[0].kind}).`,
      [], [sequences[0].kind]);
  }

  return {
    descriptiveOnly: true,
    summary,
    sequences,
    shots,
    markers,
    mentions,
    kindRows,
    tagRows,
    closureRows: countRows(
      sequences.map((sequence) => sequence.closure),
      SCREENPLAY_MONTAGE_CLOSURES),
    startFormRows: countRows(
      sequences.map((sequence) => sequence.startForm),
      ["heading-qualifier", "action-label", "centered-label",
        "transition-label"]),
    shotLabelRows: countRows(
      shots.map((shot) => shot.labelKind),
      ["letter", "number", "dash", "shot-label", "slugline",
        "action", "label-subject", "dialogue-led", "lyrics-led"]),
    gaps,
    thirds,
    observations,
    method: [
      "A sequence opens at a declaration: a scene heading " +
        "qualified with a kind phrase (\"INT. GYM - DAY - " +
        "MONTAGE\") bounds its own scene; a start or label " +
        "marker in action, centred, or transition text " +
        "(\"BEGIN MONTAGE:\", \"MONTAGE - MARA TRAINS\", " +
        "\"INTERCUT WITH: HARBOR\") opens explicitly. A second " +
        "declaration of the same kind before any content merges " +
        "into the open sequence; a declaration after content " +
        "opens a nested sequence. Section and synopsis labels " +
        "are outline markers and open nothing.",
      "Closure: an end marker (\"END MONTAGE\", \"END OF " +
        "MONTAGE\", \"BACK TO SCENE\") closes the innermost open " +
        "sequence, whatever kind it names. Otherwise a " +
        "heading-bounded sequence closes at the next scene " +
        "heading, an explicitly opened sequence that holds " +
        "content from its starting scene closes at the next " +
        "scene heading, and a sequence that reaches a slugline " +
        "before any content runs across slugline beats until " +
        "an end marker, a section, or the end of the script. " +
        "Sections close every open sequence.",
      "Shots: labelled action lines (A) / 1. / -- / SHOT 2:) " +
        "each open a beat and unlabelled lines join it; an " +
        "unlabelled action paragraph is one beat; a slugline " +
        "inside a sequence is a beat that collects its scene's " +
        "action; dialogue and lyrics attach to the current " +
        "beat or open a dialogue- or lyrics-led beat. A label " +
        "subject of six or more words carries the first beat " +
        "with it.",
      "Content tags match a fixed surface lexicon, exported " +
        "in SCREENPLAY_MONTAGE_TAG_PHRASES, against the label " +
        "subject and shot text; the matched phrases are kept " +
        "as evidence. A tag records that the words appear on " +
        "the page.",
      resolved.includeMentions
        ? "Montage language inside action, centred, and " +
          "dialogue lines that declares no sequence is " +
          "reported as mentions, apart from sequences; note " +
          "and boneyard elements are never scanned."
        : "Action, centred, and dialogue lines were not " +
          "scanned for montage mentions in this report.",
      "Page positions reuse the paginateScript estimate; " +
        "thirds divide the element list into three equal " +
        "spans; coverage counts each covered element once, " +
        "nested spans included. Excerpts strip inline " +
        "[[notes]] and emphasis markers and truncate at " +
        `${resolved.excerptChars} characters; mention and tag ` +
        "spans index into the original element text.",
    ],
  };
}

/** Every declared sequence, in opening order. */
export function extractScreenplayMontages(
  script: ScreenplayScript,
  options: ScreenplayMontageDepthOptions = {},
): ScreenplayMontageSequence[] {
  return buildScreenplayMontageDepthReport(script, options).sequences;
}

/** Every shot beat inside a declared sequence, in element order. */
export function extractScreenplayMontageShots(
  script: ScreenplayScript,
  options: ScreenplayMontageDepthOptions = {},
): ScreenplayMontageShot[] {
  return buildScreenplayMontageDepthReport(script, options).shots;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayMontageDepthOptions {
  /** Sequence rows to print (default all). */
  maxSequences?: number;
  /** Shot rows to print (default all). */
  maxShots?: number;
  /** Marker rows to print (default all). */
  maxMarkers?: number;
  /** Mention rows to print (default all). */
  maxMentions?: number;
  includeSequences?: boolean;
  includeShots?: boolean;
  includeMarkers?: boolean;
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
export function renderScreenplayMontageDepthReport(
  report: ScreenplayMontageDepthReport,
  options: RenderScreenplayMontageDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Montage depth — compressed sequences and their shots");
  lines.push("");
  lines.push(
    `Elements: ${summary.elements} · Scenes: ${summary.scenes} · ` +
      `Sequences: ${summary.sequences} · Shots: ${summary.shots} · ` +
      `Estimated pages: ${summary.estimatedPages}`,
  );
  lines.push(
    `Coverage: ${summary.coveredElements} of ${summary.elements} ` +
      `elements (${percent(summary.coverageShare)}) · Heading ` +
      `starts: ${summary.headingStarts} · Explicit starts: ` +
      `${summary.explicitStarts} · Explicit ends: ` +
      `${summary.explicitEnds} · Unclosed explicit: ` +
      `${summary.unclosedExplicit} · Orphan end markers: ` +
      `${summary.orphanEndMarkers}`,
  );
  lines.push(
    `Silent: ${summary.silentSequences} · With dialogue: ` +
      `${summary.dialogueSequences} · With lyrics: ` +
      `${summary.lyricsSequences} · Voice-over: ` +
      `${summary.voiceOverSequences} · Multi-scene: ` +
      `${summary.multiSceneSequences} · Multi-location: ` +
      `${summary.multiLocationSequences} · Time-passage ` +
      `language: ${summary.timePassageSequences}`,
  );
  lines.push(
    `Shots per sequence: mean ${figure(summary.shotsPerSequenceMean)} ` +
      `· median ${figure(summary.shotsPerSequenceMedian)} · range ` +
      `${figure(summary.shotsPerSequenceMin)}–` +
      `${figure(summary.shotsPerSequenceMax)} · Shot action words: ` +
      `mean ${figure(summary.meanShotActionWords)} · median ` +
      `${figure(summary.medianShotActionWords)} · longest ` +
      `${figure(summary.longestShotActionWords)}`,
  );
  lines.push(
    `First sequence: ${summary.firstSequence ?? "—"} · Last ` +
      `sequence: ${summary.lastSequence ?? "—"} · Mentions: ` +
      `${summary.mentions}`,
  );
  lines.push("");

  lines.push("## Kinds");
  lines.push("");
  lines.push(
    "| Kind | Sequences | Share | Shots | Markers | Mentions | Explicit ends | Silent |",
  );
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const row of report.kindRows) {
    lines.push(
      `| ${row.label} | ${row.sequences} | ` +
        `${percent(row.shareOfSequences)} | ${row.shots} | ` +
        `${row.markers} | ${row.mentions} | ${row.explicitEnds} | ` +
        `${row.silentSequences} |`,
    );
  }
  lines.push("");

  if (options.includeSequences !== false) {
    lines.push("## Sequences");
    lines.push("");
    if (report.sequences.length === 0) {
      lines.push("No declared sequences in the script.");
    } else {
      lines.push(
        "| # | Element | Sequence | Kind | Closure | Shots | Scenes | Locations | Tags |",
      );
      lines.push(
        "| ---: | ---: | --- | --- | --- | ---: | --- | --- | --- |");
      const maxSequences =
        options.maxSequences ?? report.sequences.length;
      const shown = report.sequences.slice(
        0, Math.max(0, maxSequences));
      for (const sequence of shown) {
        lines.push(
          `| ${sequence.id} | ${sequence.startElementIndex} | ` +
            `${cell(sequence.label)} | ${sequence.kind} | ` +
            `${sequence.closure} | ${sequence.shots} | ` +
            `${sequence.sceneIndexes.join(", ") || "—"} | ` +
            `${cell(sequence.locations.join(", ") || "—")} | ` +
            `${cell(sequence.tags.join(", ") || "—")} |`,
        );
      }
      if (report.sequences.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.sequences.length - shown.length} more ` +
            "sequence(s).");
      }
    }
    lines.push("");
  }

  if (options.includeShots !== false) {
    lines.push("## Shots");
    lines.push("");
    if (report.shots.length === 0) {
      lines.push("No shot beats in the script.");
    } else {
      lines.push(
        "| # | Sequence | Element | Label | Beat | Action words | Spoken words | Tags |",
      );
      lines.push(
        "| ---: | ---: | ---: | --- | --- | ---: | ---: | --- |");
      const maxShots = options.maxShots ?? report.shots.length;
      const shown = report.shots.slice(0, Math.max(0, maxShots));
      for (const shot of shown) {
        lines.push(
          `| ${shot.position} | ${shot.sequenceId} | ` +
            `${shot.startElementIndex} | ` +
            `${cell(shot.label ?? "—")} | ${cell(shot.excerpt)} | ` +
            `${shot.actionWords} | ${shot.spokenWords} | ` +
            `${cell(shot.tags.join(", ") || "—")} |`,
        );
      }
      if (report.shots.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.shots.length - shown.length} more shot(s).`);
      }
    }
    lines.push("");
  }

  lines.push("## Content tags");
  lines.push("");
  lines.push("| Tag | Sequences | Shots | Phrases matched |");
  lines.push("| --- | ---: | ---: | --- |");
  for (const row of report.tagRows) {
    lines.push(
      `| ${row.label} | ${row.sequences} | ${row.shots} | ` +
        `${cell(row.phrases.join(", ") || "—")} |`,
    );
  }
  lines.push("");

  if (options.includeMarkers !== false) {
    lines.push("## Markers");
    lines.push("");
    if (report.markers.length === 0) {
      lines.push("No montage markers in the script.");
    } else {
      lines.push("| Element | Marker | Kind | Role | Sequence |");
      lines.push("| ---: | --- | --- | --- | ---: |");
      const maxMarkers = options.maxMarkers ?? report.markers.length;
      const shown = report.markers.slice(0, Math.max(0, maxMarkers));
      for (const marker of shown) {
        lines.push(
          `| ${marker.elementIndex} | ${cell(marker.text)} | ` +
            `${marker.kind ?? "—"} | ${marker.role} | ` +
            `${marker.sequenceId ?? "—"} |`,
        );
      }
      if (report.markers.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.markers.length - shown.length} more ` +
            "marker(s).");
      }
    }
    lines.push("");
  }

  if (options.includeMentions !== false) {
    lines.push("## Montage language mentioned");
    lines.push("");
    if (report.mentions.length === 0) {
      lines.push("No montage mentions in action, centred, or dialogue lines.");
    } else {
      lines.push("| Element | Scene | Kind | Evidence | Excerpt |");
      lines.push("| ---: | ---: | --- | --- | --- |");
      const maxMentions =
        options.maxMentions ?? report.mentions.length;
      const shown = report.mentions.slice(
        0, Math.max(0, maxMentions));
      for (const mention of shown) {
        lines.push(
          `| ${mention.elementIndex} | ` +
            `${mention.sceneIndex ?? "prelude"} | ${mention.kind} | ` +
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

  lines.push("## Placement by third");
  lines.push("");
  lines.push(
    "| Third | Sequences starting | Shots starting | Markers | Mentions | Scenes starting |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.sequencesStarting} | ` +
        `${third.shotsStarting} | ${third.markers} | ` +
        `${third.mentions} | ${third.scenesStarting} |`,
    );
  }
  lines.push("");
  lines.push(
    `Gap between top-level sequences (elements): mean ` +
      `${figure(summary.meanGapElements)} · longest ` +
      `${figure(summary.longestGapElements)}`,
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
