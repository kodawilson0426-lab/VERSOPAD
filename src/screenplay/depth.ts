// VersoPad screenplay depth (wave 7 / lane 3) — original analysis layer
// on top of the Fountain engine in ./fountain. Pure functions, no deps,
// no mutation of the input script.
//
// Four descriptive lenses, none of them prescriptive:
//  1. Detailed scene-heading parsing (prefix, location/sublocation,
//     time of day, qualifiers, year, scene number, observations).
//     Superset of parseSceneHeading: simple headings agree with it;
//     "INT. CAR - MOVING - DAY" splits sublocation out of location.
//  2. Character dialogue statistics (speeches, words, share, pace
//     shape, extensions, scenes, co-appearance, turn-taking).
//  3. Act structure described as measured (shares, scenes, people,
//     places) — deliberately no ideal proportions or scoring: what
//     the script does, not what a formula says it should do.
//  4. Page-estimate refinement: the base pagination estimate plus a
//     sensitivity range, a line/word breakdown by element type, and
//     a transparent component runtime model. Still an estimate; the
//     assumptions travel with the result.
//
// Word counts strip inline [[notes]] and Fountain emphasis markers
// (they do not print or get spoken). Character identity groups
// case-insensitively ("JANE" / "@Jane" are one speaker); the display
// name is the first form seen. Lyrics count as spoken words, reported
// separately from dialogue.

import {
  extractScenes,
  formattedLineCount,
  isActSection,
  paginateScript,
} from "./fountain";
import type {
  PaginationOptions,
  SceneInfo,
  ScreenplayElement,
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";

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

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export interface LengthDistribution {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

function distribution(values: readonly number[]): LengthDistribution {
  if (values.length === 0) {
    return { count: 0, mean: null, median: null, min: null, max: null };
  }
  const m = mean(values);
  const med = median(values);
  return {
    count: values.length,
    mean: m === null ? null : round(m, 3),
    median: med === null ? null : round(med, 3),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/** Text as spoken/printed: inline notes and emphasis markers removed. */
function cleanText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/[‘’]/g, "'");
}

function wordTokens(text: string): string[] {
  return cleanText(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

function countWords(text: string): number {
  return wordTokens(text).length;
}

/** "12 3/8", "1/2", "3" — page counts in industry eighths, reduced. */
export function formatEighths(pages: number): string {
  const safe = Number.isFinite(pages) ? Math.max(0, pages) : 0;
  const eighths = Math.round(safe * 8);
  const whole = Math.floor(eighths / 8);
  const rest = eighths % 8;
  if (rest === 0) return `${whole}`;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(rest, 8);
  const fraction = `${rest / divisor}/${8 / divisor}`;
  return whole === 0 ? fraction : `${whole} ${fraction}`;
}

// ---------------------------------------------------------------------------
// 1. Detailed scene-heading parser
// ---------------------------------------------------------------------------

export type InteriorExterior = SceneInfo["interiorExterior"];

/** How the time-of-day segment reads, descriptively. */
export type SceneTimeCategory =
  | "day"
  | "night"
  | "twilight"
  | "relative"
  | "unknown"
  | null;

export interface SceneHeadingObservation {
  code:
    | "empty-heading"
    | "missing-prefix"
    | "missing-location"
    | "missing-time"
    | "not-uppercase";
  message: string;
}

export interface DetailedSceneHeading {
  /** Heading as supplied (trimmed), scene number included if present. */
  raw: string;
  /** Heading without the #scene-number# suffix. */
  heading: string;
  sceneNumber: string | null;
  interiorExterior: InteriorExterior;
  /** Canonical prefix ("INT.", "EXT.", "INT./EXT.", "EST.") or null. */
  prefix: string | null;
  /** First location segment, uppercased; "" when absent. */
  location: string;
  /** Remaining location segments joined ("KITCHEN", "MOVING"), or null. */
  sublocation: string | null;
  locationParts: string[];
  /** Time segment as written, uppercased ("NIGHT", "LATER THAT NIGHT",
   *  "3:00 AM"), or null when no time segment was recognised. A final
   *  segment that is not a known time reads as sublocation instead —
   *  the format is genuinely ambiguous there. */
  timeOfDay: string | null;
  timeCategory: SceneTimeCategory;
  /** Production day/night reading; null for relative/ambiguous times. */
  dayNight: "DAY" | "NIGHT" | null;
  /** FLASHBACK / DREAM SEQUENCE / MONTAGE style qualifiers, in order. */
  qualifiers: string[];
  /** Parenthetical groups lifted out of the heading ("MOVING"). */
  parentheticals: string[];
  /** Four-digit year segment ("1998"), when present. */
  year: string | null;
  /** Canonical uppercase reconstruction of the parsed parts. */
  canonical: string;
  observations: SceneHeadingObservation[];
}

const HEADING_PREFIX =
  /^(INT\.?\/EXT\.?|EXT\.?\/INT\.?|I\/E\.?|INT|EXT|EST)(?:\.|\s|$)\s*/i;

const QUALIFIER_SEGMENTS = new Set([
  "FLASHBACK", "FLASHFORWARD", "DREAM", "DREAM SEQUENCE", "NIGHTMARE",
  "FANTASY", "FANTASY SEQUENCE", "VISION", "MEMORY", "MONTAGE",
  "SERIES OF SHOTS", "INTERCUT", "SPLIT SCREEN", "PRESENT DAY",
  "BACK TO PRESENT", "TITLE SEQUENCE", "OPENING TITLES", "PRELUDE",
  "PROLOGUE", "EPILOGUE", "COLD OPEN", "TAG", "TEASER",
]);

const TIME_CATEGORIES: Record<string, Exclude<SceneTimeCategory, null>> = {
  "DAY": "day", "MORNING": "day", "AFTERNOON": "day", "NOON": "day",
  "MIDDAY": "day", "DAWN": "twilight", "SUNRISE": "twilight",
  "DUSK": "twilight", "SUNSET": "twilight", "EVENING": "twilight",
  "MAGIC HOUR": "twilight", "GOLDEN HOUR": "twilight",
  "TWILIGHT": "twilight", "NIGHT": "night", "MIDNIGHT": "night",
  "LATER": "relative", "CONTINUOUS": "relative", "SAME": "relative",
  "SAME TIME": "relative", "MOMENTS LATER": "relative",
  "MEANWHILE": "relative", "EARLIER": "relative",
};

const DAY_LIKE = new Set(["DAY", "MORNING", "AFTERNOON", "NOON", "MIDDAY", "DAWN", "SUNRISE"]);
const NIGHT_LIKE = new Set(["NIGHT", "MIDNIGHT", "EVENING", "DUSK", "SUNSET"]);

/** Relative-time phrases: "LATER THAT NIGHT", "THE NEXT MORNING",
 *  "A FEW MINUTES LATER", "THAT EVENING", "NEXT DAY". */
const RELATIVE_TIME =
  /^(?:(?:A FEW|SEVERAL|SOME) (?:MINUTES?|HOURS?|DAYS?|WEEKS?|MONTHS?|YEARS?) LATER|LATER(?: THAT (?:DAY|MORNING|AFTERNOON|EVENING|NIGHT))?|(?:THE )?NEXT (?:DAY|MORNING|AFTERNOON|EVENING|NIGHT|WEEK|YEAR)|THAT (?:DAY|MORNING|AFTERNOON|EVENING|NIGHT)|(?:ONE|TWO|THREE|\d+) (?:MINUTES?|HOURS?|DAYS?|WEEKS?|MONTHS?|YEARS?) (?:LATER|EARLIER)|CONTINUOUS|SAME(?: TIME)?|MOMENTS LATER|MEANWHILE|EARLIER)$/;

const CLOCK_TIME = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM|A\.M\.|P\.M\.)$/;

function classifyTime(segment: string): {
  category: Exclude<SceneTimeCategory, null>;
  dayNight: "DAY" | "NIGHT" | null;
} | null {
  const known = TIME_CATEGORIES[segment];
  if (known) {
    return {
      category: known,
      dayNight: DAY_LIKE.has(segment) ? "DAY" : NIGHT_LIKE.has(segment) ? "NIGHT" : null,
    };
  }
  const clock = CLOCK_TIME.exec(segment);
  if (clock) {
    const hour = Number(clock[1]) % 12;
    const isPm = clock[3].startsWith("P");
    const hour24 = isPm ? hour + 12 : hour;
    const dayNight = hour24 >= 6 && hour24 < 19 ? "DAY" : "NIGHT";
    return { category: dayNight === "DAY" ? "day" : "night", dayNight };
  }
  if (RELATIVE_TIME.test(segment)) {
    // "LATER THAT NIGHT" still tells production it is a night scene.
    const dayNight = /\bNIGHT\b|\bEVENING\b/.test(segment)
      ? "NIGHT"
      : /\bDAY\b|\bMORNING\b|\bAFTERNOON\b/.test(segment)
        ? "DAY"
        : null;
    return { category: "relative", dayNight };
  }
  return null;
}

/**
 * Parse one scene heading in depth. `options.sceneNumber` supplies the
 * number when it lives outside the text (a parsed Fountain element
 * keeps it in its own field); a #number# suffix in the text wins.
 */
export function parseSceneHeadingDetailed(
  heading: string,
  options: { sceneNumber?: string | null } = {},
): DetailedSceneHeading {
  const raw = heading.trim();
  const observations: SceneHeadingObservation[] = [];
  let text = raw;
  let sceneNumber: string | null = options.sceneNumber ?? null;
  const numberMatch = /\s+#([^#\s]+)#\s*$/.exec(text);
  if (numberMatch) {
    sceneNumber = numberMatch[1];
    text = text.slice(0, numberMatch.index).trim();
  }
  const headingText = text;

  if (text === "") {
    observations.push({ code: "empty-heading", message: "Heading is empty." });
  }
  if (/[a-z]/.test(text) && /[A-Za-z]/.test(text)) {
    observations.push({
      code: "not-uppercase",
      message: "Heading is not in the conventional all-uppercase form.",
    });
  }

  // Parenthetical groups: "INT. CAR (MOVING) - DAY".
  const parentheticals: string[] = [];
  text = text
    .replace(/\(([^()]*)\)/g, (_match, inner: string) => {
      const value = inner.trim().toUpperCase();
      if (value) parentheticals.push(value);
      return " ";
    })
    .replace(/\s+/g, " ")
    .trim();

  // Leading qualifier before the prefix: "FLASHBACK - INT. HOUSE - NIGHT"
  // or "DREAM SEQUENCE: EXT. FIELD - DAY".
  const qualifiers: string[] = [];
  const leading = /^([A-Za-z][A-Za-z ]*?)\s*(?:[-–—:])\s+(?=(?:INT|EXT|EST|I\/E)\b)/i.exec(text);
  if (leading && QUALIFIER_SEGMENTS.has(leading[1].trim().toUpperCase())) {
    qualifiers.push(leading[1].trim().toUpperCase());
    text = text.slice(leading[0].length).trim();
  }

  let interiorExterior: InteriorExterior = null;
  let prefix: string | null = null;
  const prefixMatch = HEADING_PREFIX.exec(text);
  if (prefixMatch) {
    const squashed = prefixMatch[1].toUpperCase().replace(/\./g, "");
    interiorExterior =
      squashed === "INT/EXT" || squashed === "EXT/INT" || squashed === "I/E"
        ? "INT/EXT"
        : (squashed as "INT" | "EXT" | "EST");
    prefix =
      interiorExterior === "INT/EXT" ? "INT./EXT." : `${interiorExterior}.`;
    text = text.slice(prefixMatch[0].length).replace(/^[-–—:]\s*/, "").trim();
  } else if (text !== "") {
    observations.push({
      code: "missing-prefix",
      message: "No INT./EXT./EST. prefix (forced or nonstandard heading).",
    });
  }

  // Segments split on spaced dashes: location parts, then trailing
  // qualifier / year / time segments peeled from the end in any order.
  const segments = text
    .split(/\s+(?:-{1,2}|–|—)\s+/)
    .map((segment) => segment.trim().toUpperCase())
    .filter((segment) => segment !== "");
  let timeOfDay: string | null = null;
  let timeCategory: SceneTimeCategory = null;
  let dayNight: "DAY" | "NIGHT" | null = null;
  let year: string | null = null;
  while (segments.length > 0) {
    const last = segments[segments.length - 1];
    if (QUALIFIER_SEGMENTS.has(last)) {
      qualifiers.unshift(last);
      segments.pop();
      continue;
    }
    if (/^(?:18|19|20)\d{2}$/.test(last) && year === null && segments.length > 1) {
      year = last;
      segments.pop();
      continue;
    }
    const time = classifyTime(last);
    if (time && segments.length > 1) {
      if (timeOfDay === null) {
        timeOfDay = last;
        timeCategory = time.category;
        dayNight = time.dayNight;
      } else {
        // A second time segment ("- DAY - LATER") reads as a qualifier.
        qualifiers.unshift(last);
      }
      segments.pop();
      continue;
    }
    break;
  }

  const locationParts = segments;
  const location = locationParts[0] ?? "";
  const sublocation =
    locationParts.length > 1 ? locationParts.slice(1).join(" - ") : null;
  if (location === "" && headingText !== "") {
    observations.push({
      code: "missing-location",
      message: "Heading names no location.",
    });
  }
  if (timeOfDay === null && location !== "") {
    observations.push({
      code: "missing-time",
      message: "No recognised time-of-day segment.",
    });
  }

  const canonicalParts: string[] = [];
  const locationText = locationParts.join(" - ");
  const head = [prefix, locationText].filter(Boolean).join(" ");
  const headWithParens = parentheticals.length > 0
    ? `${head} ${parentheticals.map((p) => `(${p})`).join(" ")}`.trim()
    : head;
  if (headWithParens) canonicalParts.push(headWithParens);
  if (timeOfDay) canonicalParts.push(timeOfDay);
  canonicalParts.push(...qualifiers);
  if (year) canonicalParts.push(year);
  const canonical =
    canonicalParts.join(" - ") + (sceneNumber ? ` #${sceneNumber}#` : "");

  return {
    raw,
    heading: headingText,
    sceneNumber,
    interiorExterior,
    prefix,
    location,
    sublocation,
    locationParts,
    timeOfDay,
    timeCategory,
    dayNight,
    qualifiers,
    parentheticals,
    year,
    canonical,
    observations,
  };
}

export interface CountShare {
  value: string;
  count: number;
  share: number;
}

function countShares(values: readonly string[]): CountShare[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count, share: share(count, values.length) }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export interface SceneLocationSummary {
  location: string;
  count: number;
  share: number;
  /** 1-based scene indexes at this location. */
  sceneIndexes: number[];
  interiorExterior: string[];
  timesOfDay: string[];
}

export interface SceneHeadingBreakdown {
  totalScenes: number;
  headings: Array<DetailedSceneHeading & { sceneIndex: number; elementIndex: number }>;
  byInteriorExterior: CountShare[];
  byTimeOfDay: CountShare[];
  byTimeCategory: CountShare[];
  byDayNight: CountShare[];
  byQualifier: CountShare[];
  locations: SceneLocationSummary[];
  uniqueLocations: number;
  /** 1-based scene indexes whose heading has no recognised time. */
  scenesMissingTime: number[];
  scenesMissingPrefix: number[];
}

/** Detailed headings for every scene, plus production-style tallies. */
export function sceneHeadingBreakdown(
  script: ScreenplayScript,
): SceneHeadingBreakdown {
  const headings: SceneHeadingBreakdown["headings"] = [];
  script.elements.forEach((element, elementIndex) => {
    if (element.type !== "scene_heading") return;
    headings.push({
      ...parseSceneHeadingDetailed(element.text, {
        sceneNumber: element.sceneNumber ?? null,
      }),
      sceneIndex: headings.length + 1,
      elementIndex,
    });
  });
  const locationMap = new Map<string, SceneLocationSummary>();
  for (const heading of headings) {
    if (heading.location === "") continue;
    let summary = locationMap.get(heading.location);
    if (!summary) {
      summary = {
        location: heading.location, count: 0, share: 0,
        sceneIndexes: [], interiorExterior: [], timesOfDay: [],
      };
      locationMap.set(heading.location, summary);
    }
    summary.count += 1;
    summary.sceneIndexes.push(heading.sceneIndex);
    if (heading.interiorExterior &&
        !summary.interiorExterior.includes(heading.interiorExterior)) {
      summary.interiorExterior.push(heading.interiorExterior);
    }
    if (heading.timeOfDay && !summary.timesOfDay.includes(heading.timeOfDay)) {
      summary.timesOfDay.push(heading.timeOfDay);
    }
  }
  const locations = [...locationMap.values()]
    .map((summary) => ({ ...summary, share: share(summary.count, headings.length) }))
    .sort((a, b) => b.count - a.count || a.location.localeCompare(b.location));
  return {
    totalScenes: headings.length,
    headings,
    byInteriorExterior: countShares(
      headings.map((h) => h.interiorExterior ?? "NONE")),
    byTimeOfDay: countShares(headings.map((h) => h.timeOfDay ?? "NONE")),
    byTimeCategory: countShares(headings.map((h) => h.timeCategory ?? "none")),
    byDayNight: countShares(headings.map((h) => h.dayNight ?? "UNSPECIFIED")),
    byQualifier: countShares(headings.flatMap((h) => h.qualifiers)),
    locations,
    uniqueLocations: locations.length,
    scenesMissingTime: headings
      .filter((h) => h.timeOfDay === null)
      .map((h) => h.sceneIndex),
    scenesMissingPrefix: headings
      .filter((h) => h.interiorExterior === null)
      .map((h) => h.sceneIndex),
  };
}

// ---------------------------------------------------------------------------
// 2. Character dialogue statistics
// ---------------------------------------------------------------------------

export interface DialogueStatsOptions {
  /** Spoken words at/above which a speech counts as a monologue
   *  (default 50). Descriptive label only. */
  monologueWordThreshold?: number;
}

export interface CharacterDialogueStats {
  /** Display name: first form seen in the script. */
  name: string;
  cues: number;
  /** Cues that actually speak (dialogue or lyrics follow). */
  speeches: number;
  emptyCues: number;
  dualCues: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  dialogueWords: number;
  lyricsWords: number;
  /** dialogueWords + lyricsWords. */
  spokenWords: number;
  /** Source lines of dialogue + lyrics. */
  spokenLines: number;
  /** Formatted (printed) lines of dialogue + lyrics, standalone width. */
  formattedSpokenLines: number;
  parentheticalCount: number;
  shareOfSpokenWords: number;
  shareOfCues: number;
  averageWordsPerSpeech: number | null;
  medianSpeechWords: number | null;
  longestSpeechWords: number | null;
  shortestSpeechWords: number | null;
  monologueCount: number;
  sentenceCount: number;
  averageSentenceWords: number | null;
  questionCount: number;
  exclamationCount: number;
  /** Spoken lines ending in "--" or "—" (cut off). */
  interruptedCount: number;
  /** Spoken lines ending in "..." or "…" (trailing off). */
  trailingOffCount: number;
  uniqueWords: number;
  /** uniqueWords / spokenWords; reads low on tiny samples. */
  vocabularyRatio: number;
  extensionCounts: CountShare[];
  voiceOverCues: number;
  offScreenCues: number;
  /** 1-based scenes the character is cued in, ascending. */
  scenes: number[];
  sceneCount: number;
  firstScene: number | null;
  lastScene: number | null;
  firstElementIndex: number;
  lastCueElementIndex: number;
}

export interface DialogueTotals {
  speakers: number;
  cues: number;
  speeches: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  dialogueWords: number;
  lyricsWords: number;
  spokenWords: number;
  actionBlocks: number;
  actionWords: number;
  parentheticalCount: number;
  /** Dialogue/lyrics with no preceding cue. */
  orphanSpokenBlocks: number;
  orphanSpokenWords: number;
  /** spokenWords / (spokenWords + actionWords). */
  dialogueShareOfWords: number;
  topSpeakerShare: number;
  /** Herfindahl concentration of spoken-word shares (0..1): near 1
   *  means one voice carries the dialogue, near 1/speakers means even. */
  concentrationIndex: number;
  medianWordsPerSpeaker: number | null;
  meanWordsPerSpeaker: number | null;
}

export interface CharacterCoAppearance {
  characters: [string, string];
  /** 1-based scenes both are cued in. */
  scenes: number[];
  count: number;
}

export interface TurnTransition {
  from: string;
  to: string;
  count: number;
}

export interface DialogueStatsReport {
  characters: CharacterDialogueStats[];
  totals: DialogueTotals;
  coAppearances: CharacterCoAppearance[];
  /** Who speaks immediately after whom (consecutive speeches by the
   *  same speaker are not transitions). */
  turnTransitions: TurnTransition[];
}

interface SpeakerAccumulator {
  name: string;
  cues: number;
  dualCues: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  dialogueWords: number;
  lyricsWords: number;
  spokenLines: number;
  formattedSpokenLines: number;
  parentheticalCount: number;
  speechWordCounts: number[];
  sentenceCount: number;
  questionCount: number;
  exclamationCount: number;
  interruptedCount: number;
  trailingOffCount: number;
  vocabulary: Set<string>;
  extensions: Map<string, number>;
  scenes: Set<number>;
  firstElementIndex: number;
  lastCueElementIndex: number;
}

const SPEECH_MEMBER_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

function speakerKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toUpperCase();
}

/** Sentence shape of one spoken block: terminal punctuation groups,
 *  at least one sentence for a non-empty block (approximation —
 *  abbreviations like "Dr." inflate the count slightly). */
function sentenceShape(text: string): {
  sentences: number; questions: number; exclamations: number;
} {
  const cleaned = cleanText(text);
  const groups = cleaned.match(/[.!?…]+/g) ?? [];
  return {
    sentences: Math.max(groups.length, countWords(text) > 0 ? 1 : 0),
    questions: groups.filter((g) => g.includes("?")).length,
    exclamations: groups.filter((g) => g.includes("!")).length,
  };
}

export function characterDialogueStats(
  script: ScreenplayScript,
  options: DialogueStatsOptions = {},
): DialogueStatsReport {
  const threshold =
    options.monologueWordThreshold !== undefined &&
    Number.isFinite(options.monologueWordThreshold) &&
    options.monologueWordThreshold > 0
      ? options.monologueWordThreshold
      : 50;
  const byKey = new Map<string, SpeakerAccumulator>();
  const sceneSpeakers = new Map<number, Set<string>>();
  const speechSequence: string[] = []; // speaker keys, speaking speeches only
  let currentScene = 0;
  let current: SpeakerAccumulator | null = null;
  let currentKey: string | null = null;
  let currentSpeechWords = 0;
  let currentSpeechSpoke = false;
  let actionBlocks = 0;
  let actionWords = 0;
  let orphanSpokenBlocks = 0;
  let orphanSpokenWords = 0;

  const closeSpeech = () => {
    if (current && currentSpeechSpoke) {
      current.speechWordCounts.push(currentSpeechWords);
      if (currentKey) speechSequence.push(currentKey);
    }
    currentSpeechWords = 0;
    currentSpeechSpoke = false;
  };

  script.elements.forEach((element, elementIndex) => {
    if (element.type === "scene_heading") {
      closeSpeech();
      current = null;
      currentKey = null;
      currentScene += 1;
      return;
    }
    if (element.type === "character") {
      closeSpeech();
      const key = speakerKey(element.text);
      let acc = byKey.get(key);
      if (!acc) {
        acc = {
          name: element.text.trim().replace(/\s+/g, " "),
          cues: 0, dualCues: 0, dialogueBlocks: 0, lyricsBlocks: 0,
          dialogueWords: 0, lyricsWords: 0, spokenLines: 0,
          formattedSpokenLines: 0, parentheticalCount: 0,
          speechWordCounts: [], sentenceCount: 0, questionCount: 0,
          exclamationCount: 0, interruptedCount: 0, trailingOffCount: 0,
          vocabulary: new Set(), extensions: new Map(), scenes: new Set(),
          firstElementIndex: elementIndex, lastCueElementIndex: elementIndex,
        };
        byKey.set(key, acc);
      }
      acc.cues += 1;
      if (element.dual) acc.dualCues += 1;
      if (element.extension) {
        const ext = element.extension.trim().toUpperCase();
        acc.extensions.set(ext, (acc.extensions.get(ext) ?? 0) + 1);
      }
      acc.lastCueElementIndex = elementIndex;
      if (currentScene > 0) {
        acc.scenes.add(currentScene);
        let inScene = sceneSpeakers.get(currentScene);
        if (!inScene) {
          inScene = new Set();
          sceneSpeakers.set(currentScene, inScene);
        }
        inScene.add(key);
      }
      current = acc;
      currentKey = key;
      return;
    }
    if (element.type === "dialogue" || element.type === "lyrics") {
      const tokens = wordTokens(element.text);
      if (!current) {
        orphanSpokenBlocks += 1;
        orphanSpokenWords += tokens.length;
        return;
      }
      if (element.type === "dialogue") {
        current.dialogueBlocks += 1;
        current.dialogueWords += tokens.length;
      } else {
        current.lyricsBlocks += 1;
        current.lyricsWords += tokens.length;
      }
      current.spokenLines += element.text.split("\n").length;
      current.formattedSpokenLines += formattedLineCount(element);
      for (const token of tokens) current.vocabulary.add(token);
      const shape = sentenceShape(element.text);
      current.sentenceCount += shape.sentences;
      current.questionCount += shape.questions;
      current.exclamationCount += shape.exclamations;
      for (const line of element.text.split("\n")) {
        const trimmed = line.trim();
        if (/(?:--|\u2014)$/.test(trimmed)) current.interruptedCount += 1;
        if (/(?:\.\.\.|\u2026)$/.test(trimmed)) current.trailingOffCount += 1;
      }
      currentSpeechWords += tokens.length;
      currentSpeechSpoke = true;
      return;
    }
    if (element.type === "parenthetical") {
      if (current) current.parentheticalCount += 1;
      return;
    }
    if (element.type === "action") {
      actionBlocks += 1;
      actionWords += countWords(element.text);
    }
    if (!SPEECH_MEMBER_TYPES.has(element.type)) {
      closeSpeech();
      current = null;
      currentKey = null;
    }
  });
  closeSpeech();

  const accumulators = [...byKey.values()];
  const totalSpoken = accumulators.reduce(
    (sum, acc) => sum + acc.dialogueWords + acc.lyricsWords, 0);
  const totalCues = accumulators.reduce((sum, acc) => sum + acc.cues, 0);

  const characters: CharacterDialogueStats[] = accumulators
    .map((acc) => {
      const spokenWords = acc.dialogueWords + acc.lyricsWords;
      const speeches = acc.speechWordCounts.length;
      const extensionCounts = [...acc.extensions.entries()]
        .map(([value, count]) => ({ value, count, share: share(count, acc.cues) }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
      const extensionTotal = (pattern: RegExp) =>
        extensionCounts
          .filter((entry) => pattern.test(entry.value))
          .reduce((sum, entry) => sum + entry.count, 0);
      const scenes = [...acc.scenes].sort((a, b) => a - b);
      const avgSpeech = mean(acc.speechWordCounts);
      const medSpeech = median(acc.speechWordCounts);
      return {
        name: acc.name,
        cues: acc.cues,
        speeches,
        emptyCues: acc.cues - speeches,
        dualCues: acc.dualCues,
        dialogueBlocks: acc.dialogueBlocks,
        lyricsBlocks: acc.lyricsBlocks,
        dialogueWords: acc.dialogueWords,
        lyricsWords: acc.lyricsWords,
        spokenWords,
        spokenLines: acc.spokenLines,
        formattedSpokenLines: acc.formattedSpokenLines,
        parentheticalCount: acc.parentheticalCount,
        shareOfSpokenWords: share(spokenWords, totalSpoken),
        shareOfCues: share(acc.cues, totalCues),
        averageWordsPerSpeech: avgSpeech === null ? null : round(avgSpeech, 2),
        medianSpeechWords: medSpeech === null ? null : round(medSpeech, 2),
        longestSpeechWords: speeches ? Math.max(...acc.speechWordCounts) : null,
        shortestSpeechWords: speeches ? Math.min(...acc.speechWordCounts) : null,
        monologueCount: acc.speechWordCounts.filter((w) => w >= threshold).length,
        sentenceCount: acc.sentenceCount,
        averageSentenceWords: acc.sentenceCount > 0
          ? round(spokenWords / acc.sentenceCount, 2)
          : null,
        questionCount: acc.questionCount,
        exclamationCount: acc.exclamationCount,
        interruptedCount: acc.interruptedCount,
        trailingOffCount: acc.trailingOffCount,
        uniqueWords: acc.vocabulary.size,
        vocabularyRatio: share(acc.vocabulary.size, spokenWords),
        extensionCounts,
        voiceOverCues: extensionTotal(/V\.?\s?O\.?/),
        offScreenCues: extensionTotal(/O\.?\s?[SC]\.?/),
        scenes,
        sceneCount: scenes.length,
        firstScene: scenes[0] ?? null,
        lastScene: scenes[scenes.length - 1] ?? null,
        firstElementIndex: acc.firstElementIndex,
        lastCueElementIndex: acc.lastCueElementIndex,
      };
    })
    .sort((a, b) =>
      b.spokenWords - a.spokenWords ||
      b.cues - a.cues ||
      a.name.localeCompare(b.name));

  const displayOf = (key: string) => byKey.get(key)?.name ?? key;
  const pairMap = new Map<string, CharacterCoAppearance>();
  for (const [scene, keys] of [...sceneSpeakers.entries()].sort((a, b) => a[0] - b[0])) {
    const sorted = [...keys].sort((a, b) =>
      displayOf(a).localeCompare(displayOf(b)));
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const id = `${sorted[i]}\u0000${sorted[j]}`;
        let pair = pairMap.get(id);
        if (!pair) {
          pair = {
            characters: [displayOf(sorted[i]), displayOf(sorted[j])],
            scenes: [], count: 0,
          };
          pairMap.set(id, pair);
        }
        pair.scenes.push(scene);
        pair.count = pair.scenes.length;
      }
    }
  }
  const turnMap = new Map<string, TurnTransition>();
  for (let i = 1; i < speechSequence.length; i++) {
    const from = speechSequence[i - 1];
    const to = speechSequence[i];
    if (from === to) continue;
    const id = `${from}\u0000${to}`;
    let turn = turnMap.get(id);
    if (!turn) {
      turn = { from: displayOf(from), to: displayOf(to), count: 0 };
      turnMap.set(id, turn);
    }
    turn.count += 1;
  }

  const spokenPerSpeaker = characters.map((c) => c.spokenWords);
  const medSpeaker = median(spokenPerSpeaker);
  const meanSpeaker = mean(spokenPerSpeaker);
  return {
    characters,
    totals: {
      speakers: characters.length,
      cues: totalCues,
      speeches: characters.reduce((sum, c) => sum + c.speeches, 0),
      dialogueBlocks: characters.reduce((sum, c) => sum + c.dialogueBlocks, 0),
      lyricsBlocks: characters.reduce((sum, c) => sum + c.lyricsBlocks, 0),
      dialogueWords: characters.reduce((sum, c) => sum + c.dialogueWords, 0),
      lyricsWords: characters.reduce((sum, c) => sum + c.lyricsWords, 0),
      spokenWords: totalSpoken,
      actionBlocks,
      actionWords,
      parentheticalCount: characters.reduce(
        (sum, c) => sum + c.parentheticalCount, 0),
      orphanSpokenBlocks,
      orphanSpokenWords,
      dialogueShareOfWords: share(totalSpoken, totalSpoken + actionWords),
      topSpeakerShare: characters.length > 0
        ? characters[0].shareOfSpokenWords
        : 0,
      concentrationIndex: round(
        characters.reduce((sum, c) => sum + c.shareOfSpokenWords ** 2, 0), 4),
      medianWordsPerSpeaker: medSpeaker === null ? null : round(medSpeaker, 2),
      meanWordsPerSpeaker: meanSpeaker === null ? null : round(meanSpeaker, 2),
    },
    coAppearances: [...pairMap.values()].sort((a, b) =>
      b.count - a.count ||
      a.characters[0].localeCompare(b.characters[0]) ||
      a.characters[1].localeCompare(b.characters[1])),
    turnTransitions: [...turnMap.values()].sort((a, b) =>
      b.count - a.count ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to)),
  };
}

// ---------------------------------------------------------------------------
// 3. Act structure, described
// ---------------------------------------------------------------------------

const ACT_WORD_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const ACT_ROMAN: Record<string, number> = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8,
  ix: 9, x: 10, xi: 11, xii: 12,
};

export interface ActLabel {
  label: string;
  /** Number as written ("2", "Two", "II"), or null for titled acts. */
  numeral: string | null;
  number: number | null;
  /** Text after the dash/colon ("The Turn"), or null. */
  subtitle: string | null;
}

/** "Act II - The Turn" -> number 2, subtitle "The Turn". */
export function parseActLabel(label: string): ActLabel {
  const trimmed = label.trim();
  const match =
    /^act\s+(?:(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|i{1,3}|iv|vi{0,3}|ix|xi{0,2})\b\s*)?(?:[-–—:]\s*(.+))?$/i
      .exec(trimmed);
  if (!match) return { label: trimmed, numeral: null, number: null, subtitle: null };
  const numeral = match[1] ?? null;
  let number: number | null = null;
  if (numeral !== null) {
    const lower = numeral.toLowerCase();
    number = /^\d+$/.test(lower)
      ? Number(lower)
      : (ACT_WORD_NUMBERS[lower] ?? ACT_ROMAN[lower] ?? null);
  }
  return {
    label: trimmed,
    numeral,
    number,
    subtitle: match[2]?.trim() || null,
  };
}

export interface ActSegmentCharacter {
  name: string;
  cues: number;
  spokenWords: number;
}

export interface ActSegment {
  kind: "preamble" | "act" | "whole";
  /** 1-based position among acts; 0 for preamble / whole script. */
  index: number;
  label: string;
  actNumber: number | null;
  subtitle: string | null;
  /** Index of the act section element; null for preamble / whole. */
  elementIndex: number | null;
  elementRange: { start: number; endExclusive: number };
  sceneIndexes: number[];
  sceneCount: number;
  sceneShare: number;
  /** Estimated start page (1-based, eighth precision). */
  pageEstimate: number;
  estimatedPages: number;
  shareOfPages: number;
  /** 1 page ~= 1 minute, eighth precision. */
  estimatedRuntimeMinutes: number;
  /** Where the segment starts/ends as a fraction of the script's
   *  estimated length (0..1) — position, not a target. */
  startFraction: number;
  endFraction: number;
  spokenWords: number;
  actionWords: number;
  dialogueShareOfWords: number;
  characters: ActSegmentCharacter[];
  /** Speakers whose first cue in the script falls in this segment. */
  newCharacters: string[];
  locations: CountShare[];
  interiorScenes: number;
  exteriorScenes: number;
  intExtScenes: number;
  dayScenes: number;
  nightScenes: number;
  unspecifiedTimeScenes: number;
  /** Non-act sections (sequences etc.) inside the segment. */
  sections: Array<{ label: string; depth: number; elementIndex: number }>;
  /** Scene lengths in estimated pages within the segment. */
  sceneLengthPages: LengthDistribution;
}

export interface ActStructureReport {
  hasActSections: boolean;
  actCount: number;
  totalScenes: number;
  totalEstimatedPages: number;
  /** Preamble (when material precedes Act One) + acts, or a single
   *  "whole" segment when the script has no act sections. */
  segments: ActSegment[];
  longestSegmentLabel: string | null;
  shortestSegmentLabel: string | null;
  sceneLengthPages: LengthDistribution;
}

/**
 * Describe the act structure as measured. Page figures come from the
 * same pagination estimate as paginateScript (options pass through);
 * shares and fractions state where material sits, with no judgement
 * against any structural formula.
 */
export function actStructure(
  script: ScreenplayScript,
  options: PaginationOptions = {},
): ActStructureReport {
  const elements = script.elements;
  const pagination = paginateScript(script, options);
  const scenes = extractScenes(script, options);
  const dialogue = characterDialogueStats(script);
  const displayByKey = new Map(
    dialogue.characters.map((c) => [speakerKey(c.name), c.name]));
  const firstCueAt = new Map(
    dialogue.characters.map((c) => [speakerKey(c.name), c.firstElementIndex]));
  const actIndexes = elements
    .map((element, index) => (isActSection(element) ? index : -1))
    .filter((index) => index >= 0);

  const linesPerPage = pagination.linesPerPage;
  const scriptEnd = pagination.pageCount === 0
    ? 0
    : (pagination.pageCount - 1) +
      pagination.pages[pagination.pages.length - 1].formattedLines / linesPerPage;
  const positionOf = (elementIndex: number): number => {
    const placement = pagination.placements[elementIndex];
    return placement
      ? (placement.page - 1) + placement.lineOffset / linesPerPage
      : 0;
  };
  const firstPrintedFrom = (from: number): number | null => {
    for (let i = from; i < elements.length; i++) {
      if (pagination.placements[i].formattedLines > 0) return i;
    }
    return null;
  };
  // Segment boundaries in estimated-page coordinates, matching the
  // act spans paginateScript charges (first printed element onward).
  const actStarts = actIndexes.map((elementIndex) => {
    const first = firstPrintedFrom(elementIndex + 1);
    return first === null ? scriptEnd : positionOf(first);
  });

  interface SegmentSpec {
    kind: ActSegment["kind"];
    index: number;
    label: string;
    elementIndex: number | null;
    start: number;
    endExclusive: number;
    startPosition: number;
    endPosition: number;
    estimatedPages: number;
  }
  const specs: SegmentSpec[] = [];
  if (actIndexes.length === 0) {
    specs.push({
      kind: "whole", index: 0, label: "Whole script", elementIndex: null,
      start: 0, endExclusive: elements.length,
      startPosition: 0, endPosition: scriptEnd,
      estimatedPages: pagination.estimatedPages,
    });
  } else {
    if (actIndexes[0] > 0) {
      const firstPrinted = firstPrintedFrom(0);
      const preambleEstimate = pagination.acts.find(
        (act) => act.kind === "preamble");
      specs.push({
        kind: "preamble", index: 0,
        label: `Before ${elements[actIndexes[0]].text.trim()}`,
        elementIndex: null,
        start: 0, endExclusive: actIndexes[0],
        startPosition: firstPrinted !== null && firstPrinted < actIndexes[0]
          ? positionOf(firstPrinted)
          : actStarts[0],
        endPosition: actStarts[0],
        estimatedPages: preambleEstimate?.estimatedPages ?? 0,
      });
    }
    actIndexes.forEach((elementIndex, position) => {
      const estimate = pagination.acts.find(
        (act) => act.elementIndex === elementIndex);
      specs.push({
        kind: "act", index: position + 1,
        label: elements[elementIndex].text.trim(),
        elementIndex,
        start: elementIndex,
        endExclusive: actIndexes[position + 1] ?? elements.length,
        startPosition: actStarts[position],
        endPosition: actStarts[position + 1] ?? scriptEnd,
        estimatedPages: estimate?.estimatedPages ?? 0,
      });
    });
  }

  const segments: ActSegment[] = specs.map((spec) => {
    const slice = elements.slice(spec.start, spec.endExclusive);
    const segmentScenes = scenes.filter(
      (scene) => scene.elementIndex >= spec.start &&
        scene.elementIndex < spec.endExclusive);
    const headings = segmentScenes.map((scene) =>
      parseSceneHeadingDetailed(scene.heading, {
        sceneNumber: elements[scene.elementIndex].sceneNumber ?? null,
      }));
    // Speakers and words inside the segment.
    const perCharacter = new Map<string, ActSegmentCharacter>();
    let spokenWords = 0;
    let actionWords = 0;
    let speakerKeyNow: string | null = null;
    slice.forEach((element) => {
      if (element.type === "character") {
        speakerKeyNow = speakerKey(element.text);
        let entry = perCharacter.get(speakerKeyNow);
        if (!entry) {
          entry = {
            name: displayByKey.get(speakerKeyNow) ?? element.text.trim(),
            cues: 0, spokenWords: 0,
          };
          perCharacter.set(speakerKeyNow, entry);
        }
        entry.cues += 1;
      } else if (element.type === "dialogue" || element.type === "lyrics") {
        const words = countWords(element.text);
        spokenWords += words;
        if (speakerKeyNow) {
          const entry = perCharacter.get(speakerKeyNow);
          if (entry) entry.spokenWords += words;
        }
      } else if (element.type === "action") {
        actionWords += countWords(element.text);
        speakerKeyNow = null;
      } else if (!SPEECH_MEMBER_TYPES.has(element.type)) {
        speakerKeyNow = null;
      }
    });
    const parsedLabel = spec.kind === "act"
      ? parseActLabel(spec.label)
      : { number: null, subtitle: null };
    return {
      kind: spec.kind,
      index: spec.index,
      label: spec.label,
      actNumber: parsedLabel.number,
      subtitle: parsedLabel.subtitle,
      elementIndex: spec.elementIndex,
      elementRange: { start: spec.start, endExclusive: spec.endExclusive },
      sceneIndexes: segmentScenes.map((scene) => scene.index),
      sceneCount: segmentScenes.length,
      sceneShare: share(segmentScenes.length, scenes.length),
      pageEstimate: 1 + Math.round(spec.startPosition * 8) / 8,
      estimatedPages: spec.estimatedPages,
      shareOfPages: share(spec.estimatedPages, pagination.estimatedPages),
      estimatedRuntimeMinutes: spec.estimatedPages,
      startFraction: scriptEnd > 0 ? round(spec.startPosition / scriptEnd, 4) : 0,
      endFraction: scriptEnd > 0
        ? round(Math.min(1, spec.endPosition / scriptEnd), 4)
        : 0,
      spokenWords,
      actionWords,
      dialogueShareOfWords: share(spokenWords, spokenWords + actionWords),
      characters: [...perCharacter.values()].sort((a, b) =>
        b.spokenWords - a.spokenWords || a.name.localeCompare(b.name)),
      newCharacters: dialogue.characters
        .filter((c) => {
          const at = firstCueAt.get(speakerKey(c.name)) ?? -1;
          return at >= spec.start && at < spec.endExclusive;
        })
        .map((c) => c.name),
      locations: countShares(
        headings.map((h) => h.location).filter((location) => location !== "")),
      interiorScenes: headings.filter((h) => h.interiorExterior === "INT").length,
      exteriorScenes: headings.filter((h) => h.interiorExterior === "EXT").length,
      intExtScenes: headings.filter((h) => h.interiorExterior === "INT/EXT").length,
      dayScenes: headings.filter((h) => h.dayNight === "DAY").length,
      nightScenes: headings.filter((h) => h.dayNight === "NIGHT").length,
      unspecifiedTimeScenes: headings.filter((h) => h.dayNight === null).length,
      sections: slice
        .map((element, offset) => ({ element, elementIndex: spec.start + offset }))
        .filter(({ element }) =>
          element.type === "section" && !isActSection(element))
        .map(({ element, elementIndex }) => ({
          label: element.text.trim(),
          depth: element.depth ?? 1,
          elementIndex,
        })),
      sceneLengthPages: distribution(
        segmentScenes.map((scene) => scene.lengthPages)),
    };
  });

  const byPages = [...segments].sort((a, b) => b.estimatedPages - a.estimatedPages);
  return {
    hasActSections: actIndexes.length > 0,
    actCount: actIndexes.length,
    totalScenes: scenes.length,
    totalEstimatedPages: pagination.estimatedPages,
    segments,
    longestSegmentLabel: byPages[0]?.label ?? null,
    shortestSegmentLabel: byPages[byPages.length - 1]?.label ?? null,
    sceneLengthPages: distribution(scenes.map((scene) => scene.lengthPages)),
  };
}

// ---------------------------------------------------------------------------
// 4. Page-estimate refinement
// ---------------------------------------------------------------------------

export interface PageRefinementOptions extends PaginationOptions {
  /** Lines-per-page spread for the sensitivity range (default 3,
   *  clamped 0..10): the range re-paginates at linesPerPage ± spread. */
  sensitivityLinesPerPage?: number;
  /** Spoken delivery pace for the component runtime model
   *  (default 160 words/minute, clamped 60..300). */
  dialogueWordsPerMinute?: number;
  /** Slow/fast paces bounding the component runtime (defaults
   *  130 / 190 wpm). */
  slowDialogueWordsPerMinute?: number;
  fastDialogueWordsPerMinute?: number;
  /** Minutes charged per page-equivalent of non-dialogue printed
   *  lines in the component model (default 0.5, clamped 0..2):
   *  action reads slower on the page than it plays on screen. */
  nonDialogueMinutesPerPage?: number;
}

export interface ElementTypeBreakdown {
  type: ScreenplayElementType;
  count: number;
  /** Formatted lines at standalone column width. Dual-dialogue
   *  columns are measured separately here, so these sum to more
   *  than the paginated total when dual dialogue is present. */
  formattedLines: number;
  shareOfStandaloneLines: number;
  /** Words in printing elements; 0 for notes/boneyard/sections. */
  words: number;
}

export interface PageEstimateRefinement {
  isEstimate: true;
  label: string;
  /** Base estimate (paginateScript) at the chosen lines-per-page. */
  estimatedPages: number;
  pageCount: number;
  linesPerPage: number;
  totalPagesIncludingTitlePage: number;
  hasTitlePage: boolean;
  /** Sensitivity range from re-paginating at ±spread lines/page. */
  range: {
    lowPages: number;
    highPages: number;
    lowLinesPerPage: number;
    highLinesPerPage: number;
    lowRuntimeMinutes: number;
    highRuntimeMinutes: number;
  };
  breakdown: ElementTypeBreakdown[];
  standaloneFormattedLines: number;
  totalFormattedLines: number;
  spokenFormattedLines: number;
  actionFormattedLines: number;
  continuationCount: number;
  continuationLines: number;
  explicitPageBreaks: number;
  blankPages: number;
  /** Printed lines on the last page / linesPerPage (0 when empty). */
  lastPageFill: number;
  averagePageFill: number;
  density: {
    printedWords: number;
    wordsPerPage: number | null;
    spokenWordsPerPage: number | null;
    scenesPerPage: number | null;
    speechesPerPage: number | null;
    sceneLengthPages: LengthDistribution;
  };
  runtime: {
    /** The 1 page ~= 1 minute rule applied to the base estimate. */
    pageRuleMinutes: number;
    /** Spoken words at the delivery pace. */
    dialogueSpeechMinutes: number;
    /** Non-dialogue printed lines at the page-equivalent factor. */
    nonDialogueMinutes: number;
    /** dialogueSpeechMinutes + nonDialogueMinutes. */
    componentMinutes: number;
    /** Component minutes at the fast/slow delivery paces. */
    componentRangeMinutes: { low: number; high: number };
    dialogueWordsPerMinute: number;
  };
  /** Descriptive factors present in this script that move the estimate. */
  notes: string[];
  assumptions: string[];
}

const PRINTING_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics",
]);

function clampedOption(
  value: number | undefined, fallback: number, min: number, max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/**
 * Refine the pagination estimate: sensitivity range, element-type
 * breakdown, density, and a component runtime model whose parameters
 * are explicit and tunable. The base figure is paginateScript's —
 * refinement adds context around it, never a different silent number.
 */
export function refinePageEstimate(
  script: ScreenplayScript,
  options: PageRefinementOptions = {},
): PageEstimateRefinement {
  const base = paginateScript(script, options);
  const spread = Math.round(
    clampedOption(options.sensitivityLinesPerPage, 3, 0, 10));
  const lowLinesPerPage = Math.max(20, base.linesPerPage - spread);
  const highLinesPerPage = Math.min(80, base.linesPerPage + spread);
  // Fewer lines per page -> more pages (the high end), and vice versa.
  const atFewerLines = paginateScript(script, {
    ...options, linesPerPage: lowLinesPerPage,
  });
  const atMoreLines = paginateScript(script, {
    ...options, linesPerPage: highLinesPerPage,
  });
  const lowPages = Math.min(base.estimatedPages, atMoreLines.estimatedPages);
  const highPages = Math.max(base.estimatedPages, atFewerLines.estimatedPages);

  const breakdownMap = new Map<ScreenplayElementType, ElementTypeBreakdown>();
  for (const element of script.elements) {
    let entry = breakdownMap.get(element.type);
    if (!entry) {
      entry = {
        type: element.type, count: 0, formattedLines: 0,
        shareOfStandaloneLines: 0, words: 0,
      };
      breakdownMap.set(element.type, entry);
    }
    entry.count += 1;
    entry.formattedLines += formattedLineCount(element);
    if (PRINTING_TYPES.has(element.type)) {
      entry.words += countWords(
        element.type === "character" && element.extension
          ? `${element.text} ${element.extension}`
          : element.text);
    }
  }
  const standaloneFormattedLines = [...breakdownMap.values()]
    .reduce((sum, entry) => sum + entry.formattedLines, 0);
  const breakdown = [...breakdownMap.values()]
    .map((entry) => ({
      ...entry,
      shareOfStandaloneLines: share(entry.formattedLines, standaloneFormattedLines),
    }))
    .sort((a, b) =>
      b.formattedLines - a.formattedLines || a.type.localeCompare(b.type));
  const linesOf = (type: ScreenplayElementType) =>
    breakdownMap.get(type)?.formattedLines ?? 0;
  const spokenFormattedLines = linesOf("dialogue") + linesOf("lyrics");
  const printedWords = breakdown.reduce((sum, entry) => sum + entry.words, 0);

  const dialogue = characterDialogueStats(script);
  const scenes = extractScenes(script, options);
  const perPage = (value: number): number | null =>
    base.estimatedPages > 0 ? round(value / base.estimatedPages, 2) : null;

  const wpm = clampedOption(options.dialogueWordsPerMinute, 160, 60, 300);
  const slowWpm = Math.min(wpm,
    clampedOption(options.slowDialogueWordsPerMinute, 130, 60, 300));
  const fastWpm = Math.max(wpm,
    clampedOption(options.fastDialogueWordsPerMinute, 190, 60, 300));
  const nonDialogueFactor = clampedOption(
    options.nonDialogueMinutesPerPage, 0.5, 0, 2);
  const nonDialogueLines = Math.max(
    0, base.totalFormattedLines - spokenFormattedLines);
  const nonDialogueMinutes =
    (nonDialogueLines / base.linesPerPage) * nonDialogueFactor;
  const speechMinutes = (pace: number) => dialogue.totals.spokenWords / pace;

  const continuationLines = base.pages
    .reduce((sum, page) => sum + page.continuationLines, 0);
  const explicitPageBreaks = script.elements
    .filter((element) => element.type === "page_break").length;
  const blankPages = base.pages
    .filter((page) => page.formattedLines === 0).length;
  const lastPage = base.pages[base.pages.length - 1];

  const notes: string[] = [];
  if (base.titlePage) {
    notes.push("Title page is one unnumbered page, excluded from script pages and runtime.");
  }
  if (script.elements.some((e) => e.type === "character" && e.dual)) {
    notes.push("Dual dialogue prints side by side in the base estimate; the breakdown measures its columns separately.");
  }
  if (base.continuations.length > 0) {
    notes.push(`${base.continuations.length} speech split(s) across pages charge (MORE)/(CONT'D) lines.`);
  }
  if (explicitPageBreaks > 0) {
    notes.push(`${explicitPageBreaks} explicit page break(s) shape the page count.`);
  }
  if (base.scenePageBreak === "new-page") {
    notes.push("Every scene starts on a fresh page under the chosen rule.");
  }
  if (scenes.length === 0 && base.pageCount > 0) {
    notes.push("No scene headings: density per scene is undefined.");
  }
  if (base.pageCount === 0) {
    notes.push("Nothing prints yet, so the estimate is zero pages.");
  }

  return {
    isEstimate: true,
    label: base.pageCount === 0
      ? base.label
      : `Estimated ${formatEighths(base.estimatedPages)} pages ` +
        `(range ${formatEighths(lowPages)}-${formatEighths(highPages)} ` +
        `at ${lowLinesPerPage}-${highLinesPerPage} lines/page) · ` +
        `~${formatEighths(base.estimatedPages)} min by the page rule` +
        (base.titlePage ? " · + unnumbered title page" : ""),
    estimatedPages: base.estimatedPages,
    pageCount: base.pageCount,
    linesPerPage: base.linesPerPage,
    totalPagesIncludingTitlePage: base.totalPagesIncludingTitlePage,
    hasTitlePage: base.titlePage !== null,
    range: {
      lowPages,
      highPages,
      lowLinesPerPage,
      highLinesPerPage,
      lowRuntimeMinutes: lowPages,
      highRuntimeMinutes: highPages,
    },
    breakdown,
    standaloneFormattedLines,
    totalFormattedLines: base.totalFormattedLines,
    spokenFormattedLines,
    actionFormattedLines: linesOf("action"),
    continuationCount: base.continuations.length,
    continuationLines,
    explicitPageBreaks,
    blankPages,
    lastPageFill: lastPage
      ? round(lastPage.formattedLines / base.linesPerPage, 4)
      : 0,
    averagePageFill: base.pageCount > 0
      ? round(base.totalFormattedLines / (base.pageCount * base.linesPerPage), 4)
      : 0,
    density: {
      printedWords,
      wordsPerPage: perPage(printedWords),
      spokenWordsPerPage: perPage(dialogue.totals.spokenWords),
      scenesPerPage: perPage(scenes.length),
      speechesPerPage: perPage(dialogue.totals.speeches),
      sceneLengthPages: distribution(scenes.map((scene) => scene.lengthPages)),
    },
    runtime: {
      pageRuleMinutes: base.estimatedPages,
      dialogueSpeechMinutes: round(speechMinutes(wpm), 2),
      nonDialogueMinutes: round(nonDialogueMinutes, 2),
      componentMinutes: round(speechMinutes(wpm) + nonDialogueMinutes, 2),
      componentRangeMinutes: {
        low: round(speechMinutes(fastWpm) + nonDialogueMinutes, 2),
        high: round(speechMinutes(slowWpm) + nonDialogueMinutes, 2),
      },
      dialogueWordsPerMinute: wpm,
    },
    notes,
    assumptions: [
      `Base pagination: ${base.linesPerPage} formatted lines/page, industry column widths, (MORE)/(CONT'D) ${base.moreContd ? "charged" : "not charged"}.`,
      `Sensitivity range re-paginates at ${lowLinesPerPage} and ${highLinesPerPage} lines/page; real renderers vary with margins and widow control.`,
      `Component runtime: spoken words at ${wpm} wpm (range ${slowWpm}-${fastWpm}) plus non-dialogue lines at ${nonDialogueFactor} min per page-equivalent.`,
      "Page-rule runtime uses 1 page ~= 1 minute; neither model knows performance pauses, action complexity, or editing pace.",
    ],
  };
}

/** refinePageEstimate for a bare element list (no title page). */
export function refineElementPageEstimate(
  elements: readonly ScreenplayElement[],
  options: PageRefinementOptions = {},
): PageEstimateRefinement {
  return refinePageEstimate({ titlePage: [], elements: [...elements] }, options);
}

// ---------------------------------------------------------------------------
// Combined report
// ---------------------------------------------------------------------------

export type ScreenplayDepthOptions = PageRefinementOptions & DialogueStatsOptions;

export interface ScreenplayDepthReport {
  headings: SceneHeadingBreakdown;
  dialogue: DialogueStatsReport;
  acts: ActStructureReport;
  pages: PageEstimateRefinement;
}

/** All four depth lenses in one call. */
export function screenplayDepthReport(
  script: ScreenplayScript,
  options: ScreenplayDepthOptions = {},
): ScreenplayDepthReport {
  return {
    headings: sceneHeadingBreakdown(script),
    dialogue: characterDialogueStats(script, options),
    acts: actStructure(script, options),
    pages: refinePageEstimate(script, options),
  };
}
