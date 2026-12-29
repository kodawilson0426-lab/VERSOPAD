// VersoPad screenplay opening depth (wave 23 / lane 5) — a
// descriptive map of how the script opens: the title page, the
// prelude before the first scene heading, the first scenes as an
// opening sequence, the first estimated pages as a second window,
// and the order in which things first appear (first printed
// element, first action, first cue, first speech, first question).
// Around those windows it reads the surface markers an opening
// carries (fade-ins, title cards, voice-over and off-screen cues,
// flashbacks, dreams, montages, establishing shots, cold-open and
// prologue labels, direct address, sound over black), who is
// introduced inside the opening and whether action names them
// before they speak, and how the opening's balance of action and
// speech compares with the rest of the script.
//
// This is the opening companion to the neighbouring lenses:
// coverage quotes the first and last lines, beatDepth reads
// declared and detected beats wherever they fall, actionDepth
// reads every action block as prose (its category lexicon is
// reused here for the opening scenes), and ensembleDepth reads
// presence across the whole company. This module reads the front
// of the script in full, as a sequence, against the remainder.
//
// Descriptive only, throughout: a marker is a surface shape (the
// words "FADE IN" on the page, a "(V.O.)" extension), never a
// claim about what an opening accomplishes. A script that opens
// on a title card and a script that opens mid-argument are
// reported in the same neutral terms. Nothing here scores,
// grades, ranks, or advises, and no window size is presented as
// the right one — the scene and page windows are caller-chosen
// measuring frames, reported with their sizes.
//
// Pure functions, no deps beyond the Fountain element model, its
// pagination estimate, the detailed heading parser, and the
// action category lexicon. No mutation of the input script. Word
// counts strip inline [[notes]] and Fountain emphasis markers
// (they do not print); masking replaces them with spaces so
// evidence spans still index into the original text. Speaker
// identity groups case-insensitively ("MARA" / "@Mara" are one
// speaker); the display name is the first form seen. Lyrics count
// as spoken words unless includeLyrics is false.

import {
  formattedLineCount,
  isActSection,
  paginateScript,
} from "./fountain";
import type {
  ScreenplayElement,
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";
import { parseSceneHeadingDetailed } from "./depth";
import type { DetailedSceneHeading } from "./depth";
import {
  SCREENPLAY_ACTION_DEPTH_CATEGORIES,
  classifyScreenplayActionLine,
  screenplayActionCapsTokens,
} from "./actionDepth";
import type {
  ScreenplayActionDepthCategory,
  ScreenplayActionDepthCategoryCounts,
} from "./actionDepth";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayOpeningDepthOptions {
  /** Numbered scenes in the opening-sequence window, after the
   *  prelude (default 3, clamped 1..10). A measuring frame only. */
  openingScenes?: number;
  /** Estimated pages in the opening-pages window (default 10,
   *  clamped 1..30). Elements starting on or before that page of
   *  the pagination estimate are inside the window. */
  openingPages?: number;
  /** Printed elements listed in the opening sequence readout
   *  (default 12, clamped 1..50). */
  sequenceElements?: number;
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Action words before the first speech at/above which the
   *  long-silence observation is raised (default 150, clamped
   *  10..2000). Descriptive threshold only. */
  longSilenceActionWords?: number;
  /** Count lyrics elements as spoken words (default true). */
  includeLyrics?: boolean;
  /** Lines per page for the pagination estimate behind the page
   *  window and page positions (default: the Fountain default). */
  linesPerPage?: number;
}

interface ResolvedOptions {
  openingScenes: number;
  openingPages: number;
  sequenceElements: number;
  excerptChars: number;
  longSilenceActionWords: number;
  includeLyrics: boolean;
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
  options: ScreenplayOpeningDepthOptions,
): ResolvedOptions {
  return {
    openingScenes: clampInt(options.openingScenes, 3, 1, 10),
    openingPages: clampInt(options.openingPages, 10, 1, 30),
    sequenceElements: clampInt(options.sequenceElements, 12, 1, 50),
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    longSilenceActionWords: clampInt(
      options.longSilenceActionWords, 150, 10, 2000),
    includeLyrics: options.includeLyrics !== false,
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
export function screenplayOpeningExcerpt(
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

const SPEECH_MEMBER_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

function elementWords(element: ScreenplayElement): number {
  if (!PRINTING_TYPES.has(element.type)) return 0;
  return countWords(
    element.type === "character" && element.extension
      ? `${element.text} ${element.extension}`
      : element.text);
}

// ---------------------------------------------------------------------------
// Opening marker taxonomy
// ---------------------------------------------------------------------------

/** Surface markers an opening can carry. Multi-label: one element
 *  can hold several categories. When a longer phrase contains a
 *  shorter match from another category ("opening titles" over
 *  "titles" — not a phrase here — or "fade in from black" over
 *  "fade in"), the longer phrase wins and the contained match is
 *  not counted again. Markers are read in action, centered lines,
 *  transitions, scene headings, sections, synopses, and character
 *  extensions — never in dialogue or lyrics, where the same words
 *  are something a character says. */
export const SCREENPLAY_OPENING_MARKER_CATEGORIES = [
  "fade-in",
  "title-credit",
  "voice-over",
  "off-screen",
  "time-shift",
  "dream-vision",
  "montage",
  "establishing",
  "prologue-teaser",
  "direct-address",
  "black-and-sound",
] as const;
export type ScreenplayOpeningMarkerCategory =
  (typeof SCREENPLAY_OPENING_MARKER_CATEGORIES)[number];

export interface ScreenplayOpeningMarkerCategoryDef {
  category: ScreenplayOpeningMarkerCategory;
  label: string;
  description: string;
  /** Lexicon phrases, exported so the classification reproduces. */
  phrases: readonly string[];
}

const MARKER_LEXICON: Record<
  ScreenplayOpeningMarkerCategory,
  readonly string[]
> = {
  "fade-in": [
    "fade in", "fade in from black", "fade up", "fade up from black",
    "fades in", "faded in", "open on", "opens on", "opening on",
    "we open on", "open with", "opens with",
  ],
  "title-credit": [
    "main title", "main titles", "opening titles", "opening title",
    "title card", "title sequence", "opening credits", "credits roll",
    "credits", "superimpose", "superimposed", "superimposes",
    "chyron", "lower third", "on-screen text", "onscreen text",
    "text appears", "words appear",
  ],
  "voice-over": [
    "v.o.", "voice over", "voice-over", "voiceover", "narration",
    "narrates", "narrated by", "narrator speaks",
  ],
  "off-screen": [
    "o.s.", "o.c.", "off-screen", "off screen", "off-camera",
    "off camera", "from off", "heard off",
  ],
  "time-shift": [
    "flashback", "flash-forward", "flash forward", "years earlier",
    "years later", "months earlier", "months later", "weeks earlier",
    "days earlier", "earlier that day", "earlier that night",
    "the past", "present day", "back to present", "back to the present",
    "ten years ago", "years ago", "long ago", "once upon a time",
  ],
  "dream-vision": [
    "dream sequence", "dream", "nightmare", "fantasy sequence",
    "vision", "hallucination", "daydream",
  ],
  montage: [
    "montage", "series of shots", "sequence of shots", "intercut",
    "split screen", "split-screen",
  ],
  establishing: [
    "establishing shot", "establishing", "aerial shot", "aerial view",
    "wide shot", "long shot", "extreme wide", "crane shot",
    "drone shot", "sweeping shot", "bird's eye", "birds eye",
  ],
  "prologue-teaser": [
    "prologue", "cold open", "teaser", "prelude", "pre-title",
    "pretitle", "pre-credits", "before the titles",
  ],
  "direct-address": [
    "to camera", "into camera", "into the camera", "looks at camera",
    "looks into camera", "addresses the audience",
    "direct to camera", "fourth wall", "breaks the fourth wall",
    "speaks to us", "talks to us",
  ],
  "black-and-sound": [
    "black screen", "over black", "on black", "screen is black",
    "darkness", "blackness", "we hear", "sound of", "sounds of",
    "audio only", "silence", "total silence", "complete silence",
  ],
};

const MARKER_DEFS: Record<
  ScreenplayOpeningMarkerCategory,
  { label: string; description: string }
> = {
  "fade-in": { label: "Fade-in / open-on",
    description: "\"FADE IN\", \"fade up from black\", \"we open on\"." },
  "title-credit": { label: "Title / credit",
    description: "Title cards, credits, and superimposed text: \"main titles\", \"chyron\"." },
  "voice-over": { label: "Voice-over",
    description: "\"(V.O.)\" extensions and narration language." },
  "off-screen": { label: "Off-screen",
    description: "\"(O.S.)\" / \"(O.C.)\" extensions and off-camera language." },
  "time-shift": { label: "Time shift",
    description: "\"flashback\", \"years earlier\", \"present day\", \"once upon a time\"." },
  "dream-vision": { label: "Dream / vision",
    description: "\"dream sequence\", \"nightmare\", \"vision\"." },
  montage: { label: "Montage",
    description: "\"montage\", \"series of shots\", \"intercut\", \"split screen\"." },
  establishing: { label: "Establishing",
    description: "\"establishing shot\", \"aerial\", \"wide shot\", \"crane shot\"." },
  "prologue-teaser": { label: "Prologue / teaser",
    description: "\"prologue\", \"cold open\", \"teaser\", \"pre-title\"." },
  "direct-address": { label: "Direct address",
    description: "\"to camera\", \"addresses the audience\", \"fourth wall\"." },
  "black-and-sound": { label: "Black / sound first",
    description: "\"black screen\", \"we hear\", \"silence\", \"over black\"." },
};

/** Every category definition, in canonical report order. Exported so
 *  the lexicons are reproducible from the output. */
export const SCREENPLAY_OPENING_MARKER_CATEGORY_DEFS:
  readonly ScreenplayOpeningMarkerCategoryDef[] =
  SCREENPLAY_OPENING_MARKER_CATEGORIES.map((category) => ({
    category,
    label: MARKER_DEFS[category].label,
    description: MARKER_DEFS[category].description,
    phrases: MARKER_LEXICON[category],
  }));

/** Lexicon patterns compiled once: the marker scan runs per
 *  element, and recompiling ~120 patterns each time would dominate
 *  the report cost on a feature-length script. */
const MARKER_PATTERNS: ReadonlyArray<{
  category: ScreenplayOpeningMarkerCategory;
  pattern: RegExp;
}> = SCREENPLAY_OPENING_MARKER_CATEGORIES.flatMap((category) =>
  MARKER_LEXICON[category].map((phrase) => ({
    category,
    pattern: new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(phrase).replace(/ /g, "\\s+")}(?![a-z0-9'])`,
      "g",
    ),
  })),
);

const MARKER_ORDER = new Map<string, number>(
  SCREENPLAY_OPENING_MARKER_CATEGORIES.map(
    (category, index) => [category, index]),
);

export interface ScreenplayOpeningMarkerMatch {
  category: ScreenplayOpeningMarkerCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
}

/**
 * Marker matches in one text, in canonical category order, then by
 * span. A match fully contained in a longer match (any category)
 * is dropped: the longer phrase is the one counted.
 */
export function classifyScreenplayOpeningText(
  text: string,
): ScreenplayOpeningMarkerMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  const all: ScreenplayOpeningMarkerMatch[] = [];
  for (const { category, pattern } of MARKER_PATTERNS) {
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
          other.start <= match.start &&
          other.end >= match.end &&
          other.end - other.start > match.end - match.start,
      ),
  );
  return kept.sort(
    (a, b) =>
      (MARKER_ORDER.get(a.category) ?? 0) -
        (MARKER_ORDER.get(b.category) ?? 0) ||
      a.start - b.start ||
      b.end - a.end,
  );
}

// ---------------------------------------------------------------------------
// Script scan: scenes, speakers, speeches, positions
// ---------------------------------------------------------------------------

function speakerKeyOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ").toUpperCase();
}

export type ScreenplayOpeningExtensionKind =
  | "voice-over"
  | "off-screen"
  | "other"
  | "none";

/** Surface kind of a character extension: "(V.O.)", "(O.S.)",
 *  anything else, or none. */
export function screenplayOpeningExtensionKind(
  extension: string | null | undefined,
): ScreenplayOpeningExtensionKind {
  if (!extension || extension.trim() === "") return "none";
  const text = extension.toUpperCase();
  if (/V\.?\s?O\.?/.test(text)) return "voice-over";
  if (/O\.?\s?[SC]\.?/.test(text)) return "off-screen";
  return "other";
}

interface SpeechRecord {
  speaker: string;
  speakerKey: string;
  cueElement: number;
  sceneIndex: number | null;
  extension: string | null;
  /** Counted spoken blocks under this cue, in order. */
  blockElements: number[];
  words: number;
  questions: number;
  exclamations: number;
}

interface SpeakerRecord {
  speaker: string;
  speakerKey: string;
  firstCueElement: number;
  firstSceneIndex: number | null;
  firstExtension: string | null;
  cues: number;
  speeches: SpeechRecord[];
}

interface SceneRecord {
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  headingElement: number | null;
  start: number;
  endExclusive: number;
}

interface ScriptScan {
  scenes: SceneRecord[]; // numbered scenes only
  prelude: SceneRecord;
  /** Scene record per element index. */
  elementScene: SceneRecord[];
  speakers: SpeakerRecord[];
  speeches: SpeechRecord[];
  orphanSpokenBlocks: number;
  cuesWithoutSpeech: number;
}

function scanScript(
  script: ScreenplayScript,
  resolved: ResolvedOptions,
): ScriptScan {
  const prelude: SceneRecord = {
    sceneIndex: null, sceneNumber: null, heading: null,
    headingElement: null, start: 0, endExclusive: script.elements.length,
  };
  const scenes: SceneRecord[] = [];
  const elementScene: SceneRecord[] = [];
  const speakerByKey = new Map<string, SpeakerRecord>();
  const speakers: SpeakerRecord[] = [];
  const speeches: SpeechRecord[] = [];
  let currentScene = prelude;
  let currentSpeech: SpeechRecord | null = null;
  let orphanSpokenBlocks = 0;
  let cuesWithoutSpeech = 0;

  const closeCue = (): void => {
    if (currentSpeech !== null && currentSpeech.blockElements.length === 0) {
      cuesWithoutSpeech += 1;
    }
    currentSpeech = null;
  };

  script.elements.forEach((element, elementIndex) => {
    if (element.type === "scene_heading") {
      closeCue();
      if (scenes.length === 0) prelude.endExclusive = elementIndex;
      const sceneIndex = scenes.length + 1;
      currentScene = {
        sceneIndex,
        sceneNumber: element.sceneNumber ?? String(sceneIndex),
        heading: element.text,
        headingElement: elementIndex,
        start: elementIndex,
        endExclusive: script.elements.length,
      };
      if (scenes.length > 0) {
        scenes[scenes.length - 1].endExclusive = elementIndex;
      }
      scenes.push(currentScene);
    }
    elementScene.push(currentScene);

    switch (element.type) {
      case "character": {
        closeCue();
        const key = speakerKeyOf(element.text);
        let record = speakerByKey.get(key);
        if (!record) {
          record = {
            speaker: element.text.trim().replace(/^@/, "")
              .replace(/\s+/g, " "),
            speakerKey: key,
            firstCueElement: elementIndex,
            firstSceneIndex: currentScene.sceneIndex,
            firstExtension: element.extension ?? null,
            cues: 0,
            speeches: [],
          };
          speakerByKey.set(key, record);
          speakers.push(record);
        }
        record.cues += 1;
        currentSpeech = {
          speaker: record.speaker,
          speakerKey: key,
          cueElement: elementIndex,
          sceneIndex: currentScene.sceneIndex,
          extension: element.extension ?? null,
          blockElements: [],
          words: 0,
          questions: 0,
          exclamations: 0,
        };
        record.speeches.push(currentSpeech);
        speeches.push(currentSpeech);
        break;
      }
      case "dialogue":
      case "lyrics": {
        const counted =
          element.type === "dialogue" || resolved.includeLyrics;
        if (!counted) break;
        if (currentSpeech === null) {
          orphanSpokenBlocks += 1;
          break;
        }
        currentSpeech.blockElements.push(elementIndex);
        currentSpeech.words += countWords(element.text);
        const masked = maskText(element.text);
        currentSpeech.questions += masked.match(/\?/g)?.length ?? 0;
        currentSpeech.exclamations += masked.match(/!/g)?.length ?? 0;
        break;
      }
      default:
        if (!SPEECH_MEMBER_TYPES.has(element.type)) closeCue();
        break;
    }
  });
  closeCue();
  // Speeches list keeps only cues that actually speak; empty cues
  // stay visible through cuesWithoutSpeech and the speaker record.
  const spokenSpeeches = speeches.filter(
    (speech) => speech.blockElements.length > 0);
  for (const speaker of speakers) {
    speaker.speeches = speaker.speeches.filter(
      (speech) => speech.blockElements.length > 0);
  }
  return {
    scenes,
    prelude,
    elementScene,
    speakers,
    speeches: spokenSpeeches,
    orphanSpokenBlocks,
    cuesWithoutSpeech,
  };
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export interface ScreenplayOpeningTitlePage {
  present: boolean;
  entries: Array<{ key: string; value: string }>;
  keys: string[];
  hasTitle: boolean;
  hasAuthor: boolean;
  hasDraftDate: boolean;
  hasContact: boolean;
  words: number;
}

export const SCREENPLAY_OPENING_FIRST_KINDS = [
  "printed-element",
  "scene-heading",
  "action",
  "character-cue",
  "speech",
  "dialogue",
  "lyrics",
  "parenthetical",
  "transition",
  "centered",
  "section",
  "synopsis",
  "note",
  "page-break",
  "spoken-question",
  "spoken-exclamation",
] as const;
export type ScreenplayOpeningFirstKind =
  (typeof SCREENPLAY_OPENING_FIRST_KINDS)[number];

export interface ScreenplayOpeningFirst {
  kind: ScreenplayOpeningFirstKind;
  /** Element index of the first occurrence, or null when absent. */
  elementIndex: number | null;
  /** 1-based scene index, or null in the prelude / when absent. */
  sceneIndex: number | null;
  /** Estimated page position (1-based, fractional), or null. */
  pageEstimate: number | null;
  elementsBefore: number | null;
  /** Printed words before this element (notes do not print). */
  printedWordsBefore: number | null;
  /** Formatted lines before this element, standalone widths. */
  formattedLinesBefore: number | null;
  /** elementsBefore / total elements. */
  shareOfElementsBefore: number | null;
  excerpt: string | null;
  /** Speaker for cue/speech/question/exclamation firsts. */
  speaker: string | null;
}

export interface ScreenplayOpeningSequenceElement {
  /** 1-based position among printed elements. */
  position: number;
  elementIndex: number;
  type: ScreenplayElementType;
  sceneIndex: number | null;
  words: number;
  formattedLines: number;
  pageEstimate: number | null;
  excerpt: string;
}

export interface ScreenplayOpeningTypeTransition {
  from: ScreenplayElementType;
  to: ScreenplayElementType;
  count: number;
}

export interface ScreenplayOpeningMarker {
  category: ScreenplayOpeningMarkerCategory;
  evidence: string;
  elementIndex: number;
  elementType: ScreenplayElementType;
  /** "text" or "character-extension": where the span indexes. */
  source: "text" | "character-extension";
  start: number;
  end: number;
  sceneIndex: number | null;
  inOpeningSequence: boolean;
  inOpeningPages: boolean;
}

export interface ScreenplayOpeningMarkerRow {
  category: ScreenplayOpeningMarkerCategory;
  label: string;
  openingMatches: number;
  restMatches: number;
  totalMatches: number;
  /** Distinct elements carrying the marker in the opening. */
  openingElements: number;
  firstOpeningElementIndex: number | null;
}

export interface ScreenplayOpeningFirstSpeech {
  speaker: string;
  cueElement: number;
  firstSpokenElement: number;
  sceneIndex: number | null;
  extension: string | null;
  extensionKind: ScreenplayOpeningExtensionKind;
  words: number;
  blocks: number;
  questions: number;
  exclamations: number;
  excerpt: string;
  elementsBefore: number;
  printedWordsBefore: number;
  actionWordsBefore: number;
  pageEstimate: number | null;
}

export interface ScreenplayOpeningSceneRow {
  /** 1-based scene index, or null for the prelude row. */
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  interiorExterior: DetailedSceneHeading["interiorExterior"];
  location: string | null;
  sublocation: string | null;
  timeOfDay: string | null;
  timeCategory: DetailedSceneHeading["timeCategory"];
  qualifiers: string[];
  elementRange: { start: number; endExclusive: number };
  pageEstimate: number | null;
  /** Estimated length in pages, nearest eighth. */
  lengthPages: number;
  elements: number;
  printingElements: number;
  actionBlocks: number;
  actionWords: number;
  spokenWords: number;
  /** actionWords / (actionWords + spokenWords). */
  actionWordShare: number;
  speeches: number;
  speakers: string[];
  /** Speakers whose first cue in the script falls here. */
  newSpeakers: string[];
  /** Speakers cued here whose first cue was earlier. */
  returningSpeakers: string[];
  /** True when this scene's location has not appeared before. */
  newLocation: boolean;
  openingElementType: ScreenplayElementType | null;
  closingElementType: ScreenplayElementType | null;
  firstActionExcerpt: string | null;
  firstSpeech: { speaker: string; words: number; excerpt: string } | null;
  questions: number;
  exclamations: number;
  markerCategories: ScreenplayOpeningMarkerCategory[];
  actionCategoryCounts: ScreenplayActionDepthCategoryCounts;
}

export interface ScreenplayOpeningIntroduction {
  speaker: string;
  firstCueElement: number;
  firstSceneIndex: number | null;
  firstExtension: string | null;
  firstExtensionKind: ScreenplayOpeningExtensionKind;
  speechesInOpening: number;
  spokenWordsInOpening: number;
  speechesTotal: number;
  spokenWordsTotal: number;
  shareOfSpokenWordsTotal: number;
  /** Words in the speaker's first counted speech, or null. */
  firstSpeechWords: number | null;
  /** Full name, or a unique first name token, appears in action
   *  before the first cue. */
  namedInActionBeforeFirstCue: boolean;
  /** A "NAME (30s)" caps introduction for this speaker appears in
   *  action before the first cue. */
  capsIntroductionBeforeFirstCue: boolean;
}

export interface ScreenplayOpeningWindowStats {
  elements: number;
  printingElements: number;
  /** Scene headings starting inside the window. */
  scenes: number;
  actionBlocks: number;
  actionWords: number;
  spokenWords: number;
  actionWordShare: number;
  speeches: number;
  speakers: number;
  meanActionBlockWords: number | null;
  meanSpeechWords: number | null;
  questionsPer100SpokenWords: number | null;
  exclamationsPer100SpokenWords: number | null;
  markerMatches: number;
  actionCategoryMatchesPer100ActionWords: number | null;
  interiorScenes: number;
  exteriorScenes: number;
  intExtScenes: number;
  dayScenes: number;
  nightScenes: number;
  meanSceneLengthPages: number | null;
}

export interface ScreenplayOpeningDeclaredLabel {
  elementIndex: number;
  type: "section" | "synopsis";
  depth: number | null;
  text: string;
  isActSection: boolean;
  markerCategories: ScreenplayOpeningMarkerCategory[];
}

export type ScreenplayOpeningObservationCode =
  | "empty-script"
  | "no-scene-headings"
  | "prelude-before-first-scene"
  | "speech-before-first-scene"
  | "long-silence-before-first-speech"
  | "first-speech-contains-question"
  | "first-speech-contains-exclamation"
  | "voice-over-first-speech"
  | "off-screen-first-speech"
  | "title-credit-marker-in-opening"
  | "time-shift-marker-in-opening"
  | "dream-vision-marker-in-opening"
  | "montage-marker-in-opening"
  | "prologue-teaser-label-in-opening"
  | "all-speakers-introduced-in-opening"
  | "no-speakers-introduced-in-opening"
  | "opening-covers-whole-script"
  | "no-speech-in-opening"
  | "no-speech"
  | "first-scene-dialogue-free"
  | "first-scene-action-free";

export interface ScreenplayOpeningObservation {
  code: ScreenplayOpeningObservationCode;
  message: string;
  /** Element or scene indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayOpeningDepthSummary {
  elements: number;
  scenes: number;
  speakers: number;
  speeches: number;
  estimatedPages: number;
  pageCount: number;
  hasTitlePage: boolean;
  preludeElements: number;
  preludePrintingElements: number;
  preludeActionWords: number;
  preludeSpokenWords: number;
  preludeSpeeches: number;
  openingScenesRequested: number;
  openingScenesActual: number;
  openingSequenceElements: number;
  openingSequenceEndExclusive: number;
  openingShareOfElements: number;
  /** Estimated-page share of the script inside the opening
   *  sequence window. */
  openingShareOfEstimatedPages: number;
  openingPagesWindow: number;
  elementsInOpeningPages: number;
  scenesStartingInOpeningPages: number;
  speakersIntroducedInOpening: number;
  speakersIntroducedInOpeningPages: number;
  shareOfSpeakersIntroducedInOpening: number;
  firstSceneHeading: string | null;
  firstActionExcerpt: string | null;
  firstSpeechSpeaker: string | null;
  elementsBeforeFirstSpeech: number | null;
  printedWordsBeforeFirstSpeech: number | null;
  actionWordsBeforeFirstSpeech: number | null;
  pageEstimateOfFirstSpeech: number | null;
  markerMatchesInOpening: number;
  markerCategoriesInOpening: number;
  orphanSpokenBlocks: number;
  cuesWithoutSpeech: number;
}

export interface ScreenplayOpeningDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayOpeningDepthSummary;
  titlePage: ScreenplayOpeningTitlePage;
  firsts: ScreenplayOpeningFirst[];
  sequence: ScreenplayOpeningSequenceElement[];
  sequenceTypeTransitions: ScreenplayOpeningTypeTransition[];
  /** Prelude row (when it holds elements) + opening scene rows. */
  openingScenes: ScreenplayOpeningSceneRow[];
  firstSpeech: ScreenplayOpeningFirstSpeech | null;
  /** Speakers first cued inside the opening sequence, cue order. */
  introductions: ScreenplayOpeningIntroduction[];
  /** Speakers first cued after the opening sequence, cue order. */
  laterSpeakers: string[];
  /** Markers inside the opening sequence, element order. */
  markers: ScreenplayOpeningMarker[];
  markerRows: ScreenplayOpeningMarkerRow[];
  declaredLabels: ScreenplayOpeningDeclaredLabel[];
  windows: {
    openingSequence: ScreenplayOpeningWindowStats;
    openingPages: ScreenplayOpeningWindowStats;
    rest: ScreenplayOpeningWindowStats;
    whole: ScreenplayOpeningWindowStats;
  };
  /** Opening-sequence value minus rest value; null when either
   *  side has no basis for the figure. */
  openingMinusRest: {
    actionWordShare: number | null;
    meanActionBlockWords: number | null;
    meanSpeechWords: number | null;
    questionsPer100SpokenWords: number | null;
    actionCategoryMatchesPer100ActionWords: number | null;
  };
  observations: ScreenplayOpeningObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Window boundaries
// ---------------------------------------------------------------------------

interface Windows {
  /** End (exclusive) of the opening-sequence window. */
  openingEnd: number;
  /** End (exclusive) of the opening-pages window. */
  pagesEnd: number;
  openingScenesActual: number;
}

function computeWindows(
  script: ScreenplayScript,
  scan: ScriptScan,
  resolved: ResolvedOptions,
  placements: readonly { page: number; formattedLines: number }[],
): Windows {
  const total = script.elements.length;
  const actual = Math.min(resolved.openingScenes, scan.scenes.length);
  const openingEnd = scan.scenes.length === 0
    ? total
    : actual < scan.scenes.length
      ? scan.scenes[actual].start
      : total;
  let pagesEnd = 0;
  for (let i = 0; i < total; i += 1) {
    const placement = placements[i];
    if (placement && placement.page <= resolved.openingPages) {
      pagesEnd = i + 1;
    } else if (placement && placement.formattedLines > 0) {
      break;
    }
  }
  return { openingEnd, pagesEnd, openingScenesActual: actual };
}

const MARKER_SOURCE_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "action", "centered", "transition", "scene_heading",
  "section", "synopsis",
]);

function collectMarkers(
  script: ScreenplayScript,
  scan: ScriptScan,
  windows: Windows,
): ScreenplayOpeningMarker[] {
  const markers: ScreenplayOpeningMarker[] = [];
  script.elements.forEach((element, elementIndex) => {
    const base = {
      elementIndex,
      elementType: element.type,
      sceneIndex: scan.elementScene[elementIndex].sceneIndex,
      inOpeningSequence: elementIndex < windows.openingEnd,
      inOpeningPages: elementIndex < windows.pagesEnd,
    };
    if (MARKER_SOURCE_TYPES.has(element.type)) {
      for (const match of classifyScreenplayOpeningText(element.text)) {
        markers.push({ ...match, ...base, source: "text" });
      }
    }
    if (element.type === "character" && element.extension) {
      for (const match of classifyScreenplayOpeningText(element.extension)) {
        markers.push({
          ...match, ...base, source: "character-extension",
        });
      }
    }
  });
  return markers.sort(
    (a, b) =>
      a.elementIndex - b.elementIndex ||
      (MARKER_ORDER.get(a.category) ?? 0) -
        (MARKER_ORDER.get(b.category) ?? 0) ||
      a.start - b.start,
  );
}

/** Markers inside the opening-sequence window (prelude + the first
 *  openingScenes scenes), in element order. */
export function extractScreenplayOpeningMarkers(
  script: ScreenplayScript,
  options: ScreenplayOpeningDepthOptions = {},
): ScreenplayOpeningMarker[] {
  const resolved = resolveOptions(options);
  const scan = scanScript(script, resolved);
  const pagination = paginateScript(script, {
    linesPerPage: resolved.linesPerPage,
  });
  const windows = computeWindows(
    script, scan, resolved, pagination.placements);
  return collectMarkers(script, scan, windows).filter(
    (marker) => marker.inOpeningSequence);
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function zeroActionCategoryCounts(): ScreenplayActionDepthCategoryCounts {
  return Object.fromEntries(
    SCREENPLAY_ACTION_DEPTH_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplayActionDepthCategoryCounts;
}

export function buildScreenplayOpeningDepthReport(
  script: ScreenplayScript,
  options: ScreenplayOpeningDepthOptions = {},
): ScreenplayOpeningDepthReport {
  const resolved = resolveOptions(options);
  const elements = script.elements;
  const scan = scanScript(script, resolved);
  const pagination = paginateScript(script, {
    linesPerPage: resolved.linesPerPage,
  });
  const windows = computeWindows(
    script, scan, resolved, pagination.placements);
  const allMarkers = collectMarkers(script, scan, windows);
  // Action-category classification is the expensive lexicon pass;
  // compute it once per action element and reuse it in the scene
  // rows and every window instead of reclassifying per window.
  const actionCategoryByElement = new Map<
    number,
    { counts: ScreenplayActionDepthCategoryCounts; total: number }
  >();
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action") return;
    const counts = zeroActionCategoryCounts();
    let total = 0;
    for (const match of classifyScreenplayActionLine(element.text)) {
      counts[match.category] += 1;
      total += 1;
    }
    actionCategoryByElement.set(elementIndex, { counts, total });
  });
  const openingMarkers = allMarkers.filter(
    (marker) => marker.inOpeningSequence);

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
  const sceneLengthPages = (scene: SceneRecord): number => {
    const start = positionOf(scene.start);
    if (start === null) return 0;
    const end = scene.endExclusive < elements.length
      ? positionOf(scene.endExclusive) ?? scriptEnd
      : scriptEnd;
    const pages = Math.round(Math.max(0, end - start) * 8) / 8;
    return scene.sceneIndex === null ? pages : Math.max(0.125, pages);
  };

  // Prefix sums for "before" figures.
  const printedWordsBefore: number[] = [0];
  const formattedLinesBefore: number[] = [0];
  const actionWordsBefore: number[] = [0];
  elements.forEach((element, index) => {
    printedWordsBefore.push(
      printedWordsBefore[index] + elementWords(element));
    formattedLinesBefore.push(
      formattedLinesBefore[index] + formattedLineCount(element));
    actionWordsBefore.push(
      actionWordsBefore[index] +
        (element.type === "action" ? countWords(element.text) : 0));
  });

  // -- Title page -----------------------------------------------------------
  const titleEntries = script.titlePage.map((entry) => ({
    key: entry.key,
    value: screenplayOpeningExcerpt(entry.value, resolved.excerptChars),
  }));
  const titleKeys = titleEntries.map((entry) => entry.key);
  const hasKey = (pattern: RegExp): boolean =>
    titleKeys.some((key) => pattern.test(key.trim().toLowerCase()));
  const titlePage: ScreenplayOpeningTitlePage = {
    present: script.titlePage.length > 0,
    entries: titleEntries,
    keys: titleKeys,
    hasTitle: hasKey(/^title$/),
    hasAuthor: hasKey(/^(author|authors|written by|screenplay by)$/),
    hasDraftDate: hasKey(/^(draft date|date)$/),
    hasContact: hasKey(/^contact$/),
    words: script.titlePage.reduce(
      (sum, entry) => sum + countWords(`${entry.key} ${entry.value}`), 0),
  };

  // -- Firsts ---------------------------------------------------------------
  const firstIndexOfType = (
    type: ScreenplayElementType,
  ): number | null => {
    const index = elements.findIndex((element) => element.type === type);
    return index === -1 ? null : index;
  };
  const firstPrinted = elements.findIndex(
    (element) => PRINTING_TYPES.has(element.type));
  const firstSpeechRecord = scan.speeches[0] ?? null;
  const firstSpokenBlock = firstSpeechRecord?.blockElements[0] ?? null;
  const firstQuestionSpeech = scan.speeches.find(
    (speech) => speech.questions > 0) ?? null;
  const firstExclamationSpeech = scan.speeches.find(
    (speech) => speech.exclamations > 0) ?? null;
  const speakerAt = (elementIndex: number | null): string | null => {
    if (elementIndex === null) return null;
    const speech = scan.speeches.find(
      (candidate) =>
        candidate.cueElement === elementIndex ||
        candidate.blockElements.includes(elementIndex));
    if (speech) return speech.speaker;
    const element = elements[elementIndex];
    return element?.type === "character"
      ? element.text.trim().replace(/^@/, "").replace(/\s+/g, " ")
      : null;
  };
  const firstTargets: Record<ScreenplayOpeningFirstKind, number | null> = {
    "printed-element": firstPrinted === -1 ? null : firstPrinted,
    "scene-heading": firstIndexOfType("scene_heading"),
    action: firstIndexOfType("action"),
    "character-cue": firstIndexOfType("character"),
    speech: firstSpokenBlock,
    dialogue: firstIndexOfType("dialogue"),
    lyrics: firstIndexOfType("lyrics"),
    parenthetical: firstIndexOfType("parenthetical"),
    transition: firstIndexOfType("transition"),
    centered: firstIndexOfType("centered"),
    section: firstIndexOfType("section"),
    synopsis: firstIndexOfType("synopsis"),
    note: firstIndexOfType("note"),
    "page-break": firstIndexOfType("page_break"),
    "spoken-question": firstQuestionSpeech?.blockElements.find(
      (index) => maskText(elements[index].text).includes("?")) ?? null,
    "spoken-exclamation": firstExclamationSpeech?.blockElements.find(
      (index) => maskText(elements[index].text).includes("!")) ?? null,
  };
  const firsts: ScreenplayOpeningFirst[] =
    SCREENPLAY_OPENING_FIRST_KINDS.map((kind) => {
      const elementIndex = firstTargets[kind];
      if (elementIndex === null) {
        return {
          kind, elementIndex: null, sceneIndex: null,
          pageEstimate: null, elementsBefore: null,
          printedWordsBefore: null, formattedLinesBefore: null,
          shareOfElementsBefore: null, excerpt: null, speaker: null,
        };
      }
      return {
        kind,
        elementIndex,
        sceneIndex: scan.elementScene[elementIndex].sceneIndex,
        pageEstimate: pageEstimateOf(elementIndex),
        elementsBefore: elementIndex,
        printedWordsBefore: printedWordsBefore[elementIndex],
        formattedLinesBefore: formattedLinesBefore[elementIndex],
        shareOfElementsBefore: share(elementIndex, elements.length),
        excerpt: screenplayOpeningExcerpt(
          elements[elementIndex].text, resolved.excerptChars),
        speaker: speakerAt(elementIndex),
      };
    });

  // -- Opening sequence readout ---------------------------------------------
  const sequence: ScreenplayOpeningSequenceElement[] = [];
  elements.forEach((element, elementIndex) => {
    if (!PRINTING_TYPES.has(element.type)) return;
    if (sequence.length >= resolved.sequenceElements) return;
    sequence.push({
      position: sequence.length + 1,
      elementIndex,
      type: element.type,
      sceneIndex: scan.elementScene[elementIndex].sceneIndex,
      words: elementWords(element),
      formattedLines: formattedLineCount(element),
      pageEstimate: pageEstimateOf(elementIndex),
      excerpt: screenplayOpeningExcerpt(
        element.type === "character" && element.extension
          ? `${element.text} ${element.extension}`
          : element.text,
        resolved.excerptChars),
    });
  });
  const transitionMap = new Map<string, ScreenplayOpeningTypeTransition>();
  for (let i = 1; i < sequence.length; i += 1) {
    const from = sequence[i - 1].type;
    const to = sequence[i].type;
    const id = `${from}\u0000${to}`;
    let entry = transitionMap.get(id);
    if (!entry) {
      entry = { from, to, count: 0 };
      transitionMap.set(id, entry);
    }
    entry.count += 1;
  }
  const sequenceTypeTransitions = [...transitionMap.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to));

  // -- Scene rows (prelude + opening scenes) --------------------------------
  const seenLocations = new Set<string>();
  const sceneRow = (scene: SceneRecord): ScreenplayOpeningSceneRow => {
    const slice = elements.slice(scene.start, scene.endExclusive);
    const parsed = scene.heading !== null
      ? parseSceneHeadingDetailed(scene.heading, {
          sceneNumber: scene.headingElement !== null
            ? elements[scene.headingElement].sceneNumber ?? null
            : null,
        })
      : null;
    const locationKey = parsed?.location.toUpperCase() ?? "";
    const newLocation =
      locationKey !== "" && !seenLocations.has(locationKey);
    if (locationKey !== "") seenLocations.add(locationKey);

    let actionBlocks = 0;
    let actionWords = 0;
    let spokenWords = 0;
    let printingElements = 0;
    let firstActionExcerpt: string | null = null;
    const actionCategoryCounts = zeroActionCategoryCounts();
    slice.forEach((element, offset) => {
      if (PRINTING_TYPES.has(element.type)) printingElements += 1;
      if (element.type === "action") {
        actionBlocks += 1;
        actionWords += countWords(element.text);
        if (firstActionExcerpt === null) {
          firstActionExcerpt = screenplayOpeningExcerpt(
            element.text, resolved.excerptChars);
        }
        const cached = actionCategoryByElement.get(scene.start + offset);
        if (cached) {
          for (const category of SCREENPLAY_ACTION_DEPTH_CATEGORIES) {
            actionCategoryCounts[category] += cached.counts[category];
          }
        }
      }
      if (element.type === "dialogue" ||
          (element.type === "lyrics" && resolved.includeLyrics)) {
        spokenWords += countWords(element.text);
      }
    });
    const sceneSpeeches = scan.speeches.filter(
      (speech) =>
        speech.cueElement >= scene.start &&
        speech.cueElement < scene.endExclusive);
    const speakersHere: string[] = [];
    for (const speech of sceneSpeeches) {
      if (!speakersHere.includes(speech.speaker)) {
        speakersHere.push(speech.speaker);
      }
    }
    const newSpeakers = scan.speakers
      .filter(
        (speaker) =>
          speaker.firstCueElement >= scene.start &&
          speaker.firstCueElement < scene.endExclusive)
      .map((speaker) => speaker.speaker);
    const printing = slice.filter(
      (element) => PRINTING_TYPES.has(element.type) &&
        element.type !== "scene_heading");
    const first = sceneSpeeches[0] ?? null;
    return {
      sceneIndex: scene.sceneIndex,
      sceneNumber: scene.sceneNumber,
      heading: scene.heading,
      interiorExterior: parsed?.interiorExterior ?? null,
      location: parsed && parsed.location !== "" ? parsed.location : null,
      sublocation: parsed?.sublocation ?? null,
      timeOfDay: parsed?.timeOfDay ?? null,
      timeCategory: parsed?.timeCategory ?? null,
      qualifiers: parsed?.qualifiers ?? [],
      elementRange: { start: scene.start, endExclusive: scene.endExclusive },
      pageEstimate: pageEstimateOf(scene.start),
      lengthPages: sceneLengthPages(scene),
      elements: slice.length,
      printingElements,
      actionBlocks,
      actionWords,
      spokenWords,
      actionWordShare: share(actionWords, actionWords + spokenWords),
      speeches: sceneSpeeches.length,
      speakers: speakersHere,
      newSpeakers,
      returningSpeakers: speakersHere.filter(
        (speaker) => !newSpeakers.includes(speaker)),
      newLocation,
      openingElementType: printing[0]?.type ?? null,
      closingElementType: printing[printing.length - 1]?.type ?? null,
      firstActionExcerpt,
      firstSpeech: first
        ? {
            speaker: first.speaker,
            words: first.words,
            excerpt: screenplayOpeningExcerpt(
              elements[first.blockElements[0]].text,
              resolved.excerptChars),
          }
        : null,
      questions: sceneSpeeches.reduce(
        (sum, speech) => sum + speech.questions, 0),
      exclamations: sceneSpeeches.reduce(
        (sum, speech) => sum + speech.exclamations, 0),
      markerCategories: SCREENPLAY_OPENING_MARKER_CATEGORIES.filter(
        (category) =>
          allMarkers.some(
            (marker) =>
              marker.category === category &&
              marker.elementIndex >= scene.start &&
              marker.elementIndex < scene.endExclusive)),
      actionCategoryCounts,
    };
  };
  const openingSceneRows: ScreenplayOpeningSceneRow[] = [];
  if (scan.prelude.endExclusive > scan.prelude.start) {
    openingSceneRows.push(sceneRow(scan.prelude));
  }
  for (const scene of scan.scenes.slice(0, windows.openingScenesActual)) {
    openingSceneRows.push(sceneRow(scene));
  }
  // Locations seen only in later scenes do not affect the rows
  // above; newLocation is judged against earlier rows in order.

  // -- First speech ---------------------------------------------------------
  const firstSpeech: ScreenplayOpeningFirstSpeech | null =
    firstSpeechRecord && firstSpokenBlock !== null
      ? {
          speaker: firstSpeechRecord.speaker,
          cueElement: firstSpeechRecord.cueElement,
          firstSpokenElement: firstSpokenBlock,
          sceneIndex: firstSpeechRecord.sceneIndex,
          extension: firstSpeechRecord.extension,
          extensionKind: screenplayOpeningExtensionKind(
            firstSpeechRecord.extension),
          words: firstSpeechRecord.words,
          blocks: firstSpeechRecord.blockElements.length,
          questions: firstSpeechRecord.questions,
          exclamations: firstSpeechRecord.exclamations,
          excerpt: screenplayOpeningExcerpt(
            elements[firstSpokenBlock].text, resolved.excerptChars),
          elementsBefore: firstSpokenBlock,
          printedWordsBefore: printedWordsBefore[firstSpokenBlock],
          actionWordsBefore: actionWordsBefore[firstSpokenBlock],
          pageEstimate: pageEstimateOf(firstSpokenBlock),
        }
      : null;

  // -- Introductions --------------------------------------------------------
  const totalSpokenWords = scan.speeches.reduce(
    (sum, speech) => sum + speech.words, 0);
  const firstTokenCounts = new Map<string, number>();
  for (const speaker of scan.speakers) {
    const token = wordTokens(speaker.speaker)[0];
    if (token) {
      firstTokenCounts.set(token, (firstTokenCounts.get(token) ?? 0) + 1);
    }
  }
  const namedBeforeCue = (speaker: SpeakerRecord): {
    named: boolean; capsIntroduction: boolean;
  } => {
    const fullName = speaker.speaker.toLowerCase();
    const firstToken = wordTokens(speaker.speaker)[0] ?? "";
    const uniqueFirst =
      firstToken.length >= 2 && firstTokenCounts.get(firstToken) === 1;
    let named = false;
    let capsIntroduction = false;
    for (let i = 0; i < speaker.firstCueElement; i += 1) {
      const element = elements[i];
      if (element.type !== "action") continue;
      const lower = maskText(element.text).toLowerCase();
      const phrase = (text: string): boolean =>
        new RegExp(
          `(?<![a-z0-9'])${escapeRegExp(text).replace(/ /g, "\\s+")}(?![a-z0-9'])`,
        ).test(lower);
      if (phrase(fullName) || (uniqueFirst && phrase(firstToken))) {
        named = true;
      }
      for (const token of screenplayActionCapsTokens(element.text)) {
        if (token.introductionForm &&
            (token.token === speaker.speakerKey ||
              token.token === firstToken.toUpperCase())) {
          capsIntroduction = true;
        }
      }
    }
    return { named, capsIntroduction };
  };
  const introductions: ScreenplayOpeningIntroduction[] = scan.speakers
    .filter((speaker) => speaker.firstCueElement < windows.openingEnd)
    .map((speaker) => {
      const inOpening = speaker.speeches.filter(
        (speech) => speech.cueElement < windows.openingEnd);
      const spokenTotal = speaker.speeches.reduce(
        (sum, speech) => sum + speech.words, 0);
      const { named, capsIntroduction } = namedBeforeCue(speaker);
      return {
        speaker: speaker.speaker,
        firstCueElement: speaker.firstCueElement,
        firstSceneIndex: speaker.firstSceneIndex,
        firstExtension: speaker.firstExtension,
        firstExtensionKind: screenplayOpeningExtensionKind(
          speaker.firstExtension),
        speechesInOpening: inOpening.length,
        spokenWordsInOpening: inOpening.reduce(
          (sum, speech) => sum + speech.words, 0),
        speechesTotal: speaker.speeches.length,
        spokenWordsTotal: spokenTotal,
        shareOfSpokenWordsTotal: share(spokenTotal, totalSpokenWords),
        firstSpeechWords: speaker.speeches[0]?.words ?? null,
        namedInActionBeforeFirstCue: named,
        capsIntroductionBeforeFirstCue: capsIntroduction,
      };
    });
  const laterSpeakers = scan.speakers
    .filter((speaker) => speaker.firstCueElement >= windows.openingEnd)
    .map((speaker) => speaker.speaker);

  // -- Marker rows ----------------------------------------------------------
  const markerRows: ScreenplayOpeningMarkerRow[] =
    SCREENPLAY_OPENING_MARKER_CATEGORIES.map((category) => {
      const inOpening = openingMarkers.filter(
        (marker) => marker.category === category);
      const total = allMarkers.filter(
        (marker) => marker.category === category).length;
      return {
        category,
        label: MARKER_DEFS[category].label,
        openingMatches: inOpening.length,
        restMatches: total - inOpening.length,
        totalMatches: total,
        openingElements: new Set(
          inOpening.map((marker) => marker.elementIndex)).size,
        firstOpeningElementIndex: inOpening[0]?.elementIndex ?? null,
      };
    });

  // -- Declared labels ------------------------------------------------------
  const declaredLabels: ScreenplayOpeningDeclaredLabel[] = [];
  elements.forEach((element, elementIndex) => {
    if (elementIndex >= windows.openingEnd) return;
    if (element.type !== "section" && element.type !== "synopsis") return;
    declaredLabels.push({
      elementIndex,
      type: element.type,
      depth: element.type === "section" ? element.depth ?? 1 : null,
      text: screenplayOpeningExcerpt(element.text, resolved.excerptChars),
      isActSection: isActSection(element),
      markerCategories: SCREENPLAY_OPENING_MARKER_CATEGORIES.filter(
        (category) =>
          allMarkers.some(
            (marker) =>
              marker.elementIndex === elementIndex &&
              marker.category === category)),
    });
  });

  // -- Window stats ---------------------------------------------------------
  const windowStats = (
    start: number,
    endExclusive: number,
  ): ScreenplayOpeningWindowStats => {
    const slice = elements.slice(start, endExclusive);
    let printingElements = 0;
    let actionBlocks = 0;
    let actionWords = 0;
    let spokenWords = 0;
    let actionCategoryMatches = 0;
    const actionBlockWords: number[] = [];
    slice.forEach((element, offset) => {
      if (PRINTING_TYPES.has(element.type)) printingElements += 1;
      if (element.type === "action") {
        const words = countWords(element.text);
        actionBlocks += 1;
        actionWords += words;
        actionBlockWords.push(words);
        actionCategoryMatches +=
          actionCategoryByElement.get(start + offset)?.total ?? 0;
      }
      if (element.type === "dialogue" ||
          (element.type === "lyrics" && resolved.includeLyrics)) {
        spokenWords += countWords(element.text);
      }
    });
    const windowSpeeches = scan.speeches.filter(
      (speech) =>
        speech.cueElement >= start && speech.cueElement < endExclusive);
    const questions = windowSpeeches.reduce(
      (sum, speech) => sum + speech.questions, 0);
    const exclamations = windowSpeeches.reduce(
      (sum, speech) => sum + speech.exclamations, 0);
    const scenesHere = scan.scenes.filter(
      (scene) => scene.start >= start && scene.start < endExclusive);
    const headings = scenesHere.map((scene) =>
      parseSceneHeadingDetailed(scene.heading ?? ""));
    const per100 = (count: number, whole: number): number | null =>
      whole > 0 ? round((count / whole) * 100, 4) : null;
    return {
      elements: slice.length,
      printingElements,
      scenes: scenesHere.length,
      actionBlocks,
      actionWords,
      spokenWords,
      actionWordShare: share(actionWords, actionWords + spokenWords),
      speeches: windowSpeeches.length,
      speakers: new Set(windowSpeeches.map((speech) => speech.speakerKey))
        .size,
      meanActionBlockWords: mean(actionBlockWords),
      meanSpeechWords: mean(windowSpeeches.map((speech) => speech.words)),
      questionsPer100SpokenWords: per100(questions, spokenWords),
      exclamationsPer100SpokenWords: per100(exclamations, spokenWords),
      markerMatches: allMarkers.filter(
        (marker) =>
          marker.elementIndex >= start &&
          marker.elementIndex < endExclusive).length,
      actionCategoryMatchesPer100ActionWords: per100(
        actionCategoryMatches, actionWords),
      interiorScenes: headings.filter(
        (heading) => heading.interiorExterior === "INT").length,
      exteriorScenes: headings.filter(
        (heading) => heading.interiorExterior === "EXT").length,
      intExtScenes: headings.filter(
        (heading) => heading.interiorExterior === "INT/EXT").length,
      dayScenes: headings.filter(
        (heading) => heading.dayNight === "DAY").length,
      nightScenes: headings.filter(
        (heading) => heading.dayNight === "NIGHT").length,
      meanSceneLengthPages: mean(
        scenesHere.map((scene) => sceneLengthPages(scene))),
    };
  };
  const windowsStats = {
    openingSequence: windowStats(0, windows.openingEnd),
    openingPages: windowStats(0, windows.pagesEnd),
    rest: windowStats(windows.openingEnd, elements.length),
    whole: windowStats(0, elements.length),
  };
  const delta = (
    opening: number | null,
    rest: number | null,
  ): number | null =>
    opening === null || rest === null ? null : round(opening - rest, 4);

  // -- Summary --------------------------------------------------------------
  const preludeRow = openingSceneRows.find(
    (row) => row.sceneIndex === null) ?? null;
  const openingEndPosition = windows.openingEnd < elements.length
    ? positionOf(windows.openingEnd) ?? scriptEnd
    : scriptEnd;
  const summary: ScreenplayOpeningDepthSummary = {
    elements: elements.length,
    scenes: scan.scenes.length,
    speakers: scan.speakers.length,
    speeches: scan.speeches.length,
    estimatedPages: pagination.estimatedPages,
    pageCount: pagination.pageCount,
    hasTitlePage: titlePage.present,
    preludeElements: scan.prelude.endExclusive - scan.prelude.start,
    preludePrintingElements: preludeRow?.printingElements ?? 0,
    preludeActionWords: preludeRow?.actionWords ?? 0,
    preludeSpokenWords: preludeRow?.spokenWords ?? 0,
    preludeSpeeches: preludeRow?.speeches ?? 0,
    openingScenesRequested: resolved.openingScenes,
    openingScenesActual: windows.openingScenesActual,
    openingSequenceElements: windows.openingEnd,
    openingSequenceEndExclusive: windows.openingEnd,
    openingShareOfElements: share(windows.openingEnd, elements.length),
    openingShareOfEstimatedPages:
      scriptEnd > 0 ? round(openingEndPosition / scriptEnd, 4) : 0,
    openingPagesWindow: resolved.openingPages,
    elementsInOpeningPages: windows.pagesEnd,
    scenesStartingInOpeningPages: scan.scenes.filter(
      (scene) => scene.start < windows.pagesEnd).length,
    speakersIntroducedInOpening: introductions.length,
    speakersIntroducedInOpeningPages: scan.speakers.filter(
      (speaker) => speaker.firstCueElement < windows.pagesEnd).length,
    shareOfSpeakersIntroducedInOpening: share(
      introductions.length, scan.speakers.length),
    firstSceneHeading: scan.scenes[0]?.heading ?? null,
    firstActionExcerpt:
      firstTargets.action !== null
        ? screenplayOpeningExcerpt(
            elements[firstTargets.action].text, resolved.excerptChars)
        : null,
    firstSpeechSpeaker: firstSpeech?.speaker ?? null,
    elementsBeforeFirstSpeech: firstSpeech?.elementsBefore ?? null,
    printedWordsBeforeFirstSpeech:
      firstSpeech?.printedWordsBefore ?? null,
    actionWordsBeforeFirstSpeech: firstSpeech?.actionWordsBefore ?? null,
    pageEstimateOfFirstSpeech: firstSpeech?.pageEstimate ?? null,
    markerMatchesInOpening: openingMarkers.length,
    markerCategoriesInOpening: markerRows.filter(
      (row) => row.openingMatches > 0).length,
    orphanSpokenBlocks: scan.orphanSpokenBlocks,
    cuesWithoutSpeech: scan.cuesWithoutSpeech,
  };

  // -- Observations ---------------------------------------------------------
  const observations: ScreenplayOpeningObservation[] = [];
  const observe = (
    code: ScreenplayOpeningObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  const markerCount = (
    category: ScreenplayOpeningMarkerCategory,
  ): number =>
    markerRows.find((row) => row.category === category)
      ?.openingMatches ?? 0;

  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (scan.scenes.length === 0) {
    observe("no-scene-headings",
      "The script has no scene headings; the opening window is " +
        "the whole script.");
  }
  if (summary.preludeElements > 0 && scan.scenes.length > 0) {
    observe("prelude-before-first-scene",
      `${summary.preludeElements} element(s) sit before the first ` +
        "scene heading.",
      [scan.scenes[0].start]);
  }
  if (firstSpeech && firstSpeech.sceneIndex === null &&
      scan.scenes.length > 0) {
    observe("speech-before-first-scene",
      `The first speech (${firstSpeech.speaker}) falls before the ` +
        "first scene heading.",
      [firstSpeech.firstSpokenElement],
      [firstSpeech.speaker]);
  }
  if (firstSpeech &&
      firstSpeech.actionWordsBefore >= resolved.longSilenceActionWords) {
    observe("long-silence-before-first-speech",
      `${firstSpeech.actionWordsBefore} action words precede the ` +
        "first speech.",
      [firstSpeech.firstSpokenElement]);
  }
  if (firstSpeech && firstSpeech.questions > 0) {
    observe("first-speech-contains-question",
      `The first speech (${firstSpeech.speaker}) contains a question.`,
      [firstSpeech.firstSpokenElement],
      [firstSpeech.speaker]);
  }
  if (firstSpeech && firstSpeech.exclamations > 0) {
    observe("first-speech-contains-exclamation",
      `The first speech (${firstSpeech.speaker}) contains an ` +
        "exclamation.",
      [firstSpeech.firstSpokenElement],
      [firstSpeech.speaker]);
  }
  if (firstSpeech?.extensionKind === "voice-over") {
    observe("voice-over-first-speech",
      `The first speech is cued as voice-over (${firstSpeech.speaker}).`,
      [firstSpeech.cueElement],
      [firstSpeech.speaker]);
  }
  if (firstSpeech?.extensionKind === "off-screen") {
    observe("off-screen-first-speech",
      `The first speech is cued off-screen (${firstSpeech.speaker}).`,
      [firstSpeech.cueElement],
      [firstSpeech.speaker]);
  }
  if (markerCount("title-credit") > 0) {
    observe("title-credit-marker-in-opening",
      `Title/credit language appears ${markerCount("title-credit")} ` +
        "time(s) in the opening window.",
      [markerCount("title-credit")]);
  }
  if (markerCount("time-shift") > 0) {
    observe("time-shift-marker-in-opening",
      `Time-shift language appears ${markerCount("time-shift")} ` +
        "time(s) in the opening window.",
      [markerCount("time-shift")]);
  }
  if (markerCount("dream-vision") > 0) {
    observe("dream-vision-marker-in-opening",
      `Dream/vision language appears ${markerCount("dream-vision")} ` +
        "time(s) in the opening window.",
      [markerCount("dream-vision")]);
  }
  if (markerCount("montage") > 0) {
    observe("montage-marker-in-opening",
      `Montage language appears ${markerCount("montage")} time(s) ` +
        "in the opening window.",
      [markerCount("montage")]);
  }
  if (markerCount("prologue-teaser") > 0) {
    observe("prologue-teaser-label-in-opening",
      `Prologue/teaser language appears ` +
        `${markerCount("prologue-teaser")} time(s) in the opening ` +
        "window.",
      [markerCount("prologue-teaser")]);
  }
  if (scan.speakers.length > 0 &&
      introductions.length === scan.speakers.length &&
      windows.openingEnd < elements.length) {
    observe("all-speakers-introduced-in-opening",
      `All ${scan.speakers.length} speaker(s) are first cued inside ` +
        "the opening window.",
      [scan.speakers.length],
      introductions.map((entry) => entry.speaker));
  }
  if (scan.speakers.length > 0 && introductions.length === 0) {
    observe("no-speakers-introduced-in-opening",
      "No speaker is first cued inside the opening window.",
      [],
      laterSpeakers);
  }
  if (elements.length > 0 && windows.openingEnd >= elements.length &&
      scan.scenes.length > 0) {
    observe("opening-covers-whole-script",
      "The opening window covers the whole script, so the rest " +
        "window is empty.",
      [elements.length]);
  }
  if (scan.speeches.length === 0 && elements.length > 0) {
    observe("no-speech", "No speech is counted in the script.");
  } else if (windowsStats.openingSequence.speeches === 0 &&
      scan.speeches.length > 0) {
    observe("no-speech-in-opening",
      "No speech is counted inside the opening window.");
  }
  const firstSceneRow = openingSceneRows.find(
    (row) => row.sceneIndex === 1) ?? null;
  if (firstSceneRow && firstSceneRow.speeches === 0 &&
      firstSceneRow.actionBlocks > 0) {
    observe("first-scene-dialogue-free",
      "The first scene contains action and no counted speech.",
      [1]);
  }
  if (firstSceneRow && firstSceneRow.actionBlocks === 0 &&
      firstSceneRow.speeches > 0) {
    observe("first-scene-action-free",
      "The first scene contains speech and no action element.",
      [1]);
  }

  return {
    descriptiveOnly: true,
    summary,
    titlePage,
    firsts,
    sequence,
    sequenceTypeTransitions,
    openingScenes: openingSceneRows,
    firstSpeech,
    introductions,
    laterSpeakers,
    markers: openingMarkers,
    markerRows,
    declaredLabels,
    windows: windowsStats,
    openingMinusRest: {
      actionWordShare: windowsStats.rest.elements > 0
        ? delta(
            windowsStats.openingSequence.actionWordShare,
            windowsStats.rest.actionWordShare)
        : null,
      meanActionBlockWords: delta(
        windowsStats.openingSequence.meanActionBlockWords,
        windowsStats.rest.meanActionBlockWords),
      meanSpeechWords: delta(
        windowsStats.openingSequence.meanSpeechWords,
        windowsStats.rest.meanSpeechWords),
      questionsPer100SpokenWords: delta(
        windowsStats.openingSequence.questionsPer100SpokenWords,
        windowsStats.rest.questionsPer100SpokenWords),
      actionCategoryMatchesPer100ActionWords: delta(
        windowsStats.openingSequence
          .actionCategoryMatchesPer100ActionWords,
        windowsStats.rest.actionCategoryMatchesPer100ActionWords),
    },
    observations,
    method: [
      "The opening sequence is the prelude plus the first " +
        `${resolved.openingScenes} numbered scene(s); the opening ` +
        `pages window is every element starting on or before ` +
        `estimated page ${resolved.openingPages}. Both are ` +
        "measuring frames chosen by the caller, reported with " +
        "their sizes, not targets.",
      "Markers are fixed phrase lexicons, exported in " +
        "SCREENPLAY_OPENING_MARKER_CATEGORY_DEFS, read in action, " +
        "centered lines, transitions, scene headings, sections, " +
        "synopses, and character extensions — never in dialogue " +
        "or lyrics. A match contained in a longer match is " +
        "counted once, under the longer phrase.",
      "Action category counts in scene rows reuse the " +
        "actionDepth lexicon (classifyScreenplayActionLine); " +
        "heading fields reuse parseSceneHeadingDetailed; page " +
        "positions reuse the paginateScript estimate.",
      "A speaker is introduced where their first cue falls, " +
        "whether or not that cue speaks. Named-in-action checks " +
        "the full cue name, or a unique first name token, in " +
        "action before the first cue; the caps introduction is " +
        "the \"NAME (30s)\" form in that same action.",
      resolved.includeLyrics
        ? "Lyrics count as spoken words."
        : "Lyrics are not counted as spoken words.",
      "Excerpts strip inline [[notes]] and emphasis markers and " +
        `truncate at ${resolved.excerptChars} characters; marker ` +
        "spans index into the original element text (or the " +
        "character extension, when source says so).",
    ],
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayOpeningDepthOptions {
  /** Opening scene rows to print (default all). */
  maxScenes?: number;
  /** Introduction rows to print (default all). */
  maxIntroductions?: number;
  /** Firsts rows to print (default: those present). */
  maxFirsts?: number;
  includeFirsts?: boolean;
  includeScenes?: boolean;
  includeIntroductions?: boolean;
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
export function renderScreenplayOpeningDepthReport(
  report: ScreenplayOpeningDepthReport,
  options: RenderScreenplayOpeningDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Opening depth — how the script begins");
  lines.push("");
  lines.push(
    `Elements: ${summary.elements} · Scenes: ${summary.scenes} · ` +
      `Speakers: ${summary.speakers} · Speeches: ${summary.speeches} · ` +
      `Estimated pages: ${summary.estimatedPages}`,
  );
  lines.push(
    `Opening window: prelude + ${summary.openingScenesActual} ` +
      `scene(s), ${summary.openingSequenceElements} element(s) ` +
      `(${percent(summary.openingShareOfElements)} of elements, ` +
      `${percent(summary.openingShareOfEstimatedPages)} of ` +
      `estimated pages) · First ${summary.openingPagesWindow} ` +
      `estimated page(s) hold ${summary.elementsInOpeningPages} ` +
      "element(s)",
  );
  lines.push(
    `Prelude: ${summary.preludeElements} element(s), ` +
      `${summary.preludeActionWords} action words, ` +
      `${summary.preludeSpokenWords} spoken words · ` +
      `First scene: ${summary.firstSceneHeading ?? "—"}`,
  );
  lines.push(
    `First speech: ${summary.firstSpeechSpeaker ?? "—"} after ` +
      `${figure(summary.elementsBeforeFirstSpeech)} element(s), ` +
      `${figure(summary.printedWordsBeforeFirstSpeech)} printed ` +
      `words (${figure(summary.actionWordsBeforeFirstSpeech)} ` +
      "action words)",
  );
  lines.push(
    `Speakers introduced in the opening: ` +
      `${summary.speakersIntroducedInOpening} of ${summary.speakers} ` +
      `(${percent(summary.shareOfSpeakersIntroducedInOpening)}) · ` +
      `Marker matches in the opening: ` +
      `${summary.markerMatchesInOpening} across ` +
      `${summary.markerCategoriesInOpening} categories`,
  );
  if (report.titlePage.present) {
    lines.push(
      `Title page: ${report.titlePage.entries.length} entr` +
        `${report.titlePage.entries.length === 1 ? "y" : "ies"} ` +
        `(${report.titlePage.keys.join(", ")})`,
    );
  }
  lines.push("");

  if (options.includeFirsts !== false) {
    lines.push("## First appearances");
    lines.push("");
    const present = report.firsts.filter(
      (first) => first.elementIndex !== null);
    if (present.length === 0) {
      lines.push("Nothing appears: the script is empty.");
    } else {
      lines.push(
        "| First | Element | Scene | Page est. | Printed words before | Excerpt |",
      );
      lines.push("| --- | ---: | ---: | ---: | ---: | --- |");
      const maxFirsts = options.maxFirsts ?? present.length;
      const shown = present.slice(0, Math.max(0, maxFirsts));
      for (const first of shown) {
        lines.push(
          `| ${first.kind} | ${first.elementIndex} | ` +
            `${first.sceneIndex ?? "prelude"} | ` +
            `${figure(first.pageEstimate)} | ` +
            `${figure(first.printedWordsBefore)} | ` +
            `${cell(first.excerpt ?? "")} |`,
        );
      }
      if (present.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${present.length - shown.length} more first(s).`);
      }
    }
    lines.push("");
  }

  if (options.includeScenes !== false) {
    lines.push("## Opening scenes");
    lines.push("");
    if (report.openingScenes.length === 0) {
      lines.push("No scenes in the script.");
    } else {
      lines.push(
        "| Scene | Action words | Spoken words | Action share | " +
          "Speeches | New speakers | Opens | Closes |",
      );
      lines.push("| --- | ---: | ---: | ---: | ---: | --- | --- | --- |");
      const maxScenes = options.maxScenes ?? report.openingScenes.length;
      const shown = report.openingScenes.slice(
        0, Math.max(0, maxScenes));
      for (const row of shown) {
        const label = row.sceneIndex === null
          ? "Prelude"
          : `${row.sceneNumber} — ${cell(row.heading ?? "")}`;
        lines.push(
          `| ${label} | ${row.actionWords} | ${row.spokenWords} | ` +
            `${percent(row.actionWordShare)} | ${row.speeches} | ` +
            `${cell(row.newSpeakers.join(", ") || "—")} | ` +
            `${row.openingElementType ?? "—"} | ` +
            `${row.closingElementType ?? "—"} |`,
        );
      }
      if (report.openingScenes.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.openingScenes.length - shown.length} ` +
            "more scene row(s).");
      }
    }
    lines.push("");
  }

  if (options.includeIntroductions !== false) {
    lines.push("## Introductions in the opening");
    lines.push("");
    if (report.introductions.length === 0) {
      lines.push("No speaker is first cued inside the opening window.");
    } else {
      lines.push(
        "| Speaker | First cue | Scene | Extension | Speeches " +
          "(opening / total) | Spoken words (opening / total) | " +
          "Named in action first | Caps introduction |",
      );
      lines.push(
        "| --- | ---: | ---: | --- | ---: | ---: | --- | --- |");
      const maxIntroductions =
        options.maxIntroductions ?? report.introductions.length;
      const shown = report.introductions.slice(
        0, Math.max(0, maxIntroductions));
      for (const entry of shown) {
        lines.push(
          `| ${cell(entry.speaker)} | ${entry.firstCueElement} | ` +
            `${entry.firstSceneIndex ?? "prelude"} | ` +
            `${cell(entry.firstExtension ?? "—")} | ` +
            `${entry.speechesInOpening} / ${entry.speechesTotal} | ` +
            `${entry.spokenWordsInOpening} / ` +
            `${entry.spokenWordsTotal} | ` +
            `${entry.namedInActionBeforeFirstCue ? "yes" : "no"} | ` +
            `${entry.capsIntroductionBeforeFirstCue ? "yes" : "no"} |`,
        );
      }
      if (report.introductions.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.introductions.length - shown.length} ` +
            "more introduction(s).");
      }
    }
    if (report.laterSpeakers.length > 0) {
      lines.push("");
      lines.push(
        `First cued after the opening: ` +
          `${report.laterSpeakers.join(", ")}.`,
      );
    }
    lines.push("");
  }

  lines.push("## Opening markers");
  lines.push("");
  lines.push("| Marker | Opening | Rest | Total | First opening element |");
  lines.push("| --- | ---: | ---: | ---: | ---: |");
  for (const row of report.markerRows) {
    lines.push(
      `| ${row.label} | ${row.openingMatches} | ${row.restMatches} | ` +
        `${row.totalMatches} | ` +
        `${figure(row.firstOpeningElementIndex)} |`,
    );
  }
  lines.push("");

  lines.push("## Opening against the rest");
  lines.push("");
  lines.push(
    "| Window | Elements | Scenes | Action words | Spoken words | " +
      "Action share | Speeches | Speakers |",
  );
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  const windowRow = (
    label: string,
    stats: ScreenplayOpeningWindowStats,
  ): string =>
    `| ${label} | ${stats.elements} | ${stats.scenes} | ` +
    `${stats.actionWords} | ${stats.spokenWords} | ` +
    `${percent(stats.actionWordShare)} | ${stats.speeches} | ` +
    `${stats.speakers} |`;
  lines.push(windowRow("Opening sequence", report.windows.openingSequence));
  lines.push(windowRow(
    `First ${summary.openingPagesWindow} estimated page(s)`,
    report.windows.openingPages));
  lines.push(windowRow("Rest", report.windows.rest));
  lines.push(windowRow("Whole script", report.windows.whole));
  lines.push("");
  const deltaText = (
    label: string,
    value: number | null,
  ): string => `${label} ${value === null ? "—" : (value > 0 ? `+${value}` : String(value))}`;
  lines.push(
    "Opening minus rest: " +
      [
        deltaText("action share", report.openingMinusRest.actionWordShare),
        deltaText("mean action block",
          report.openingMinusRest.meanActionBlockWords),
        deltaText("mean speech", report.openingMinusRest.meanSpeechWords),
        deltaText("questions per 100 spoken words",
          report.openingMinusRest.questionsPer100SpokenWords),
      ].join(" · "),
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

// Re-exported for callers that want the category union without
// importing actionDepth directly.
export type { ScreenplayActionDepthCategory };
