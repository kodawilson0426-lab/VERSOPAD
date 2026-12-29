// VersoPad screenplay production depth (wave 14 / lane 5) — a
// descriptive locations-and-cast breakdown of the script as written:
// where scenes are set, who is cued in them, how locations and people
// recur, and how the two cross (cast-by-location, INT/EXT-by-day/night).
//
// A production breakdown traditionally feeds scheduling and budgeting.
// This module deliberately stops at description: it counts, groups,
// and locates what is on the page, and attaches no schedule, cost,
// difficulty, or advice. Cast means cued speakers — a character who
// is only described in action, never cued anywhere, cannot be told
// apart from any other capitalised noun, so none is invented; known
// speakers named in a scene's action without a cue there are reported
// separately as mentions, which is evidence of the name on the page
// and nothing more. Locations group by the first heading segment
// ("HOUSE" for INT. HOUSE - KITCHEN); the full INT/EXT + location +
// sublocation combination is a "setting", so one location can hold
// several settings. Pure functions, no deps, no mutation of the input
// script. Built on the depth lenses in ./depth and the Fountain
// engine in ./fountain.

import {
  extractScenes,
  isActSection,
  paginateScript,
} from "./fountain";
import type {
  PaginationOptions,
  ScreenplayElement,
  ScreenplayScript,
} from "./fountain";
import {
  characterDialogueStats,
  formatEighths,
  parseSceneHeadingDetailed,
} from "./depth";
import type { CountShare, DetailedSceneHeading } from "./depth";

export interface ProductionBreakdownOptions extends PaginationOptions {
  /** Cued-cast size at/above which a scene is listed as a large-cast
   *  scene (default 5, clamped 2..50). Descriptive label only. */
  largeCastThreshold?: number;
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

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return round(value, 2);
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, 2);
}

/** Text as printed/spoken: inline notes and emphasis markers removed. */
function cleanText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/[‘’]/g, "'");
}

function countWords(text: string): number {
  return cleanText(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g)?.length ?? 0;
}

function speakerKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toUpperCase();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Count literal uppercase mentions of a speaker name in action text.
 *  Names under three characters are skipped: "AL" matches too much
 *  ordinary capitalised text to read as a mention. */
function actionMentions(actionText: string, name: string): number {
  const upper = speakerKey(name);
  if (upper.length < 3) return 0;
  const pattern = new RegExp(`\\b${escapeRegExp(upper)}\\b`, "g");
  return actionText.match(pattern)?.length ?? 0;
}

function countShares(values: readonly string[]): CountShare[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count, share: share(count, values.length) }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** Gaps between successive appearances: scenes strictly between one
 *  appearance and the next (0 when consecutive). */
function appearanceGaps(scenes: readonly number[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < scenes.length; i += 1) {
    gaps.push(scenes[i] - scenes[i - 1] - 1);
  }
  return gaps;
}

/** Runs of consecutive scene indexes: [1,2,3,5] -> two runs, longest 3. */
function consecutiveRuns(scenes: readonly number[]): {
  runCount: number;
  longestRun: number;
} {
  if (scenes.length === 0) return { runCount: 0, longestRun: 0 };
  let runCount = 1;
  let longestRun = 1;
  let currentRun = 1;
  for (let i = 1; i < scenes.length; i += 1) {
    if (scenes[i] === scenes[i - 1] + 1) {
      currentRun += 1;
      longestRun = Math.max(longestRun, currentRun);
    } else {
      runCount += 1;
      currentRun = 1;
    }
  }
  return { runCount, longestRun };
}

const SPEECH_MEMBER_TYPES: ReadonlySet<ScreenplayElement["type"]> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

const PRINTING_TYPES: ReadonlySet<ScreenplayElement["type"]> = new Set([
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics",
]);

// ---------------------------------------------------------------------------
// Report shape
// ---------------------------------------------------------------------------

export interface ProductionSummary {
  scenes: number;
  /** Distinct first-segment locations named in headings. */
  locations: number;
  /** Distinct INT/EXT + location + sublocation combinations. */
  settings: number;
  /** Scenes whose heading names no location (excluded from locations). */
  unnamedLocationScenes: number[];
  /** Cued speakers anywhere in the script, prelude included. */
  castMembers: number;
  cues: number;
  speeches: number;
  spokenWords: number;
  actionWords: number;
  /** Whole-script pagination estimate (see method). */
  estimatedPages: number;
  /** Sum of the per-scene estimated lengths. */
  scenePages: number;
  interiorScenes: number;
  exteriorScenes: number;
  intExtScenes: number;
  establishingScenes: number;
  noPrefixScenes: number;
  dayScenes: number;
  nightScenes: number;
  /** No DAY/NIGHT reading: relative, twilight, or absent time. */
  unspecifiedDayNightScenes: number;
  /** Consecutive scene pairs that change named location. */
  locationChanges: number;
  /** Consecutive scene pairs staying at the same named location. */
  sameLocationPairs: number;
  /** Consecutive pairs where a location is unnamed on either side. */
  unknownLocationPairs: number;
  /** Blocks of consecutive scenes at one named location. */
  locationRuns: number;
  singleUseLocations: number;
  /** Locations appearing in more than one run (left and returned to). */
  returningLocations: number;
  /** Herfindahl concentration of named-location scene shares (0..1):
   *  near 1 means the script stays in one place. */
  locationSceneConcentration: number;
  /** Same, over estimated scene pages at named locations. */
  locationPageConcentration: number;
  averageCastPerScene: number | null;
  medianCastPerScene: number | null;
  maxCastPerScene: number;
  scenesWithNoCuedCast: number[];
  largeCastScenes: number[];
  largeCastThreshold: number;
  /** Herfindahl concentration of spoken-word shares (see depth). */
  castConcentration: number;
}

export interface ProductionSceneCast {
  name: string;
  cues: number;
  speeches: number;
  spokenWords: number;
}

/** One row of the scene-by-scene breakdown sheet. */
export interface ProductionSceneRow {
  /** 1-based position in the script. */
  index: number;
  /** Explicit #number# when present, else the position as string. */
  number: string;
  explicitNumber: string | null;
  heading: string;
  canonicalHeading: string;
  elementIndex: number;
  elementRange: { start: number; endExclusive: number };
  pageEstimate: number;
  lengthPages: number;
  lengthLabel: string;
  interiorExterior: DetailedSceneHeading["interiorExterior"];
  /** First location segment, or null when the heading names none. */
  location: string | null;
  sublocation: string | null;
  /** "INT. HOUSE - KITCHEN" style setting label; null if unnamed. */
  setting: string | null;
  timeOfDay: string | null;
  timeCategory: DetailedSceneHeading["timeCategory"];
  dayNight: "DAY" | "NIGHT" | null;
  qualifiers: string[];
  /** Nearest preceding act section label, or null. */
  actLabel: string | null;
  /** Cued cast in first-cue order within the scene. */
  cast: ProductionSceneCast[];
  castCount: number;
  /** Known speakers named in uppercase in this scene's action but not
   *  cued in it, with mention counts. */
  mentionedNotCued: Array<{ name: string; mentions: number }>;
  actionBlocks: number;
  actionWords: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  spokenWords: number;
  parentheticalCount: number;
}

export interface ProductionLocationCast {
  name: string;
  /** Scenes at this location the member is cued in. */
  scenes: number[];
  cues: number;
  spokenWords: number;
}

export interface ProductionSublocation {
  /** Sublocation text, or null for scenes with none. */
  sublocation: string | null;
  sceneCount: number;
  sceneIndexes: number[];
  estimatedPages: number;
}

export interface ProductionLocation {
  location: string;
  /** 1-based rank by scene count, then pages, then name. */
  rank: number;
  sceneCount: number;
  /** sceneCount / total scenes. */
  sceneShare: number;
  sceneIndexes: number[];
  /** Sum of the scenes' estimated lengths here. */
  estimatedPages: number;
  /** estimatedPages / total scene pages. */
  pageShare: number;
  firstScene: number;
  lastScene: number;
  /** Scenes from first to last appearance inclusive. */
  spanScenes: number;
  /** Scenes inside the span set elsewhere (or unnamed). */
  absentWithinSpan: number;
  /** Scenes between successive appearances here. */
  gaps: number[];
  longestAbsenceScenes: number | null;
  /** Blocks of consecutive scenes here. */
  runCount: number;
  longestRun: number;
  /** runCount - 1: times the script returns after leaving. */
  returns: number;
  interiorScenes: number;
  exteriorScenes: number;
  intExtScenes: number;
  establishingScenes: number;
  noPrefixScenes: number;
  dayScenes: number;
  nightScenes: number;
  unspecifiedDayNightScenes: number;
  timesOfDay: CountShare[];
  qualifiers: CountShare[];
  sublocations: ProductionSublocation[];
  /** Distinct settings (INT/EXT + sublocation) at this location. */
  settingCount: number;
  /** Cued cast union across scenes here, by spoken words here. */
  cast: ProductionLocationCast[];
  castCount: number;
  averageCastPerScene: number | null;
  maxCastPerScene: number;
  /** Scenes here with no cued cast / exactly one cued speaker. */
  noCastScenes: number[];
  singleCastScenes: number[];
  cues: number;
  spokenWords: number;
  actionWords: number;
}

/** One INT/EXT + location + sublocation combination. */
export interface ProductionSetting {
  /** "INT. HOUSE - KITCHEN", "EXT. STREET", "ROOFTOP" (no prefix). */
  label: string;
  interiorExterior: DetailedSceneHeading["interiorExterior"];
  location: string;
  sublocation: string | null;
  sceneCount: number;
  sceneShare: number;
  sceneIndexes: number[];
  estimatedPages: number;
  pageShare: number;
  firstScene: number;
  lastScene: number;
  dayScenes: number;
  nightScenes: number;
  unspecifiedDayNightScenes: number;
  timesOfDay: CountShare[];
  /** Cued cast union in these scenes, by spoken words here. */
  cast: ProductionLocationCast[];
  castCount: number;
  spokenWords: number;
  actionWords: number;
}

/** A block of consecutive scenes at one named location. */
export interface ProductionLocationRun {
  location: string;
  sceneIndexes: number[];
  sceneCount: number;
  estimatedPages: number;
  dayScenes: number;
  nightScenes: number;
  /** Cued cast union across the run, first-cue order. */
  cast: string[];
}

export interface ProductionLocationTransition {
  from: string;
  to: string;
  /** Consecutive scene pairs making this move. */
  count: number;
  /** Scene index landed on, per occurrence. */
  landingScenes: number[];
}

/** One cell of the INT/EXT-by-day/night matrix. Only non-empty cells
 *  are listed, in INT, EXT, INT/EXT, EST, NONE order. */
export interface ProductionDayNightCell {
  interiorExterior: "INT" | "EXT" | "INT/EXT" | "EST" | "NONE";
  dayNight: "DAY" | "NIGHT" | "UNSPECIFIED";
  sceneCount: number;
  sceneShare: number;
  sceneIndexes: number[];
  estimatedPages: number;
}

export interface ProductionCastLocation {
  location: string;
  scenes: number[];
  sceneCount: number;
  cues: number;
  spokenWords: number;
}

export interface ProductionCastMember {
  /** 1-based rank by spoken words (ties: cues, then name). */
  rank: number;
  name: string;
  /** Cues anywhere, prelude included. */
  cues: number;
  speeches: number;
  emptyCues: number;
  spokenWords: number;
  dialogueWords: number;
  lyricsWords: number;
  shareOfSpokenWords: number;
  shareOfCues: number;
  voiceOverCues: number;
  offScreenCues: number;
  dualCues: number;
  extensionCounts: CountShare[];
  /** Cues/spoken words inside numbered scenes vs before scene 1. */
  sceneCues: number;
  preludeCues: number;
  sceneSpokenWords: number;
  preludeSpokenWords: number;
  /** 1-based scenes cued in, ascending. */
  scenes: number[];
  sceneCount: number;
  /** sceneCount / total scenes. */
  sceneShare: number;
  firstScene: number | null;
  lastScene: number | null;
  /** Scenes from first to last cued scene inclusive; null if none. */
  spanScenes: number | null;
  absentWithinSpan: number | null;
  gaps: number[];
  longestAbsenceScenes: number | null;
  runCount: number;
  longestRun: number;
  /** Scenes where this member is the only cued speaker. */
  soloScenes: number[];
  /** Locations cued at, by scene count there. */
  locations: ProductionCastLocation[];
  locationCount: number;
  /** Distinct settings cued in. */
  settingCount: number;
  interiorScenes: number;
  exteriorScenes: number;
  intExtScenes: number;
  establishingScenes: number;
  noPrefixScenes: number;
  dayScenes: number;
  nightScenes: number;
  unspecifiedDayNightScenes: number;
  /** Uppercase name mentions in action across all scenes. */
  actionMentions: number;
  scenesMentionedInAction: number[];
  /** Scenes naming the member in action without cueing them there. */
  mentionedNotCuedScenes: number[];
  /** Other cast members sharing a cued scene, most shared first. */
  partners: Array<{ name: string; sharedScenes: number }>;
  partnerCount: number;
}

/** Sparse cast-by-location matrix entry (only pairings that occur). */
export interface ProductionCastLocationCell {
  cast: string;
  location: string;
  scenes: number[];
  sceneCount: number;
  cues: number;
  spokenWords: number;
}

export interface ProductionCastPair {
  characters: [string, string];
  /** 1-based scenes both are cued in. */
  scenes: number[];
  count: number;
  /** Named locations of those shared scenes, in first-shared order. */
  sharedLocations: string[];
}

/** Printed material before the first scene heading. */
export interface ProductionPrelude {
  elementRange: { start: number; endExclusive: number };
  speakers: string[];
  cues: number;
  spokenWords: number;
  actionBlocks: number;
  actionWords: number;
}

export type ProductionObservationCode =
  | "no-scenes"
  | "no-cued-cast"
  | "unnamed-location-scenes"
  | "missing-scene-prefix"
  | "unspecified-day-night"
  | "single-use-locations"
  | "returning-locations"
  | "scenes-with-no-cued-cast"
  | "large-cast-scenes"
  | "single-scene-cast"
  | "mentioned-not-cued"
  | "empty-cues"
  | "voice-over-or-off-screen"
  | "prelude-speakers";

export interface ProductionObservation {
  code: ProductionObservationCode;
  /** Neutral statement of what was measured; no advice attached. */
  message: string;
  sceneIndexes: number[];
  characters: string[];
  locations: string[];
}

export interface ProductionBreakdown {
  /** Always true: this breakdown describes; it does not schedule,
   *  cost, or judge. */
  descriptiveOnly: true;
  summary: ProductionSummary;
  /** Scene-by-scene breakdown sheet, in script order. */
  scenes: ProductionSceneRow[];
  /** Locations ranked by scene count, then pages, then name. */
  locations: ProductionLocation[];
  /** Settings ranked by scene count, then pages, then label. */
  settings: ProductionSetting[];
  /** Consecutive same-location blocks, in script order. */
  locationRuns: ProductionLocationRun[];
  /** Location-to-location moves between consecutive scenes. */
  locationTransitions: ProductionLocationTransition[];
  dayNightMatrix: ProductionDayNightCell[];
  /** Cast ranked by spoken words. */
  cast: ProductionCastMember[];
  castByLocation: ProductionCastLocationCell[];
  castPairs: ProductionCastPair[];
  /** Cued-cast size distribution across scenes. */
  castSizeDistribution: Array<{ castSize: number; count: number; share: number }>;
  prelude: ProductionPrelude | null;
  observations: ProductionObservation[];
  /** How the figures were derived, travelling with the report. */
  method: string[];
}

// ---------------------------------------------------------------------------
// Element scanning
// ---------------------------------------------------------------------------

interface CastScanEntry {
  key: string;
  name: string;
  cues: number;
  speeches: number;
  spokenWords: number;
}

interface RangeScan {
  /** Cued cast in first-cue order within the range. */
  cast: CastScanEntry[];
  cues: number;
  spokenWords: number;
  actionBlocks: number;
  actionWords: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  parentheticalCount: number;
  actionText: string;
}

/** Scan one element range (a scene body, or the prelude) for cast,
 *  spoken/action words, and the raw action text for mention counts.
 *  A speech is a cue followed by dialogue/lyrics before the next cue
 *  or a non-speech element; orphan dialogue counts as spoken words
 *  with no cast member attached. */
function scanRange(
  script: ScreenplayScript,
  start: number,
  endExclusive: number,
): RangeScan {
  const byKey = new Map<string, CastScanEntry>();
  const scan: RangeScan = {
    cast: [], cues: 0, spokenWords: 0, actionBlocks: 0, actionWords: 0,
    dialogueBlocks: 0, lyricsBlocks: 0, parentheticalCount: 0,
    actionText: "",
  };
  const actionParts: string[] = [];
  let current: CastScanEntry | null = null;
  let currentSpoke = false;
  const closeSpeech = () => {
    if (current && currentSpoke) current.speeches += 1;
    currentSpoke = false;
  };
  for (let i = start; i < endExclusive; i += 1) {
    const element = script.elements[i];
    if (element.type === "character") {
      closeSpeech();
      const key = speakerKey(element.text);
      let entry = byKey.get(key);
      if (!entry) {
        entry = {
          key,
          name: element.text.trim().replace(/\s+/g, " "),
          cues: 0, speeches: 0, spokenWords: 0,
        };
        byKey.set(key, entry);
        scan.cast.push(entry);
      }
      entry.cues += 1;
      scan.cues += 1;
      current = entry;
    } else if (element.type === "dialogue" || element.type === "lyrics") {
      const words = countWords(element.text);
      if (element.type === "dialogue") scan.dialogueBlocks += 1;
      else scan.lyricsBlocks += 1;
      scan.spokenWords += words;
      if (current) {
        current.spokenWords += words;
        currentSpoke = true;
      }
    } else if (element.type === "action") {
      scan.actionBlocks += 1;
      scan.actionWords += countWords(element.text);
      actionParts.push(element.text);
      closeSpeech();
      current = null;
    } else if (element.type === "parenthetical") {
      scan.parentheticalCount += 1;
    } else if (!SPEECH_MEMBER_TYPES.has(element.type)) {
      closeSpeech();
      current = null;
    }
  }
  closeSpeech();
  scan.actionText = actionParts.join("\n");
  return scan;
}

function settingLabel(
  detailed: DetailedSceneHeading,
): string | null {
  if (detailed.location === "") return null;
  const head = [detailed.prefix, detailed.location].filter(Boolean).join(" ");
  return detailed.sublocation ? `${head} - ${detailed.sublocation}` : head;
}

// ---------------------------------------------------------------------------
// Main report
// ---------------------------------------------------------------------------

export function buildProductionBreakdown(
  script: ScreenplayScript,
  options: ProductionBreakdownOptions = {},
): ProductionBreakdown {
  const largeCastThreshold = Math.round(
    options.largeCastThreshold !== undefined &&
    Number.isFinite(options.largeCastThreshold)
      ? Math.min(50, Math.max(2, options.largeCastThreshold))
      : 5,
  );
  const elements = script.elements;
  const sceneInfos = extractScenes(script, options);
  const pagination = paginateScript(script, options);
  const dialogue = characterDialogueStats(script);
  const speakerNames = dialogue.characters.map((c) => c.name);
  // Display name per speaker key: first form seen anywhere (depth rule).
  const displayByKey = new Map(
    dialogue.characters.map((c) => [speakerKey(c.name), c.name]),
  );

  // Act label in force at each scene heading.
  const actLabelAt = (headingIndex: number): string | null => {
    let label: string | null = null;
    for (let i = 0; i < headingIndex; i += 1) {
      if (isActSection(elements[i])) label = elements[i].text.trim();
    }
    return label;
  };

  // --- Scene rows -------------------------------------------------------
  interface SceneInternal {
    row: ProductionSceneRow;
    detailed: DetailedSceneHeading;
    scan: RangeScan;
    /** Uppercase action mentions per known speaker key, this scene. */
    mentionsByKey: Map<string, number>;
  }
  const internals: SceneInternal[] = sceneInfos.map((info, position) => {
    const endExclusive =
      sceneInfos[position + 1]?.elementIndex ?? elements.length;
    const headingElement = elements[info.elementIndex];
    const detailed = parseSceneHeadingDetailed(info.heading, {
      sceneNumber: headingElement.sceneNumber ?? null,
    });
    const scan = scanRange(script, info.elementIndex + 1, endExclusive);
    const cuedKeys = new Set(scan.cast.map((entry) => entry.key));
    const mentionsByKey = new Map<string, number>();
    for (const name of speakerNames) {
      const mentions = actionMentions(scan.actionText, name);
      if (mentions > 0) mentionsByKey.set(speakerKey(name), mentions);
    }
    const mentionedNotCued = [...mentionsByKey.entries()]
      .filter(([key]) => !cuedKeys.has(key))
      .map(([key, mentions]) => ({
        name: displayByKey.get(key) ?? key,
        mentions,
      }))
      .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name));
    const row: ProductionSceneRow = {
      index: info.index,
      number: info.number,
      explicitNumber: headingElement.sceneNumber ?? null,
      heading: info.heading,
      canonicalHeading: detailed.canonical,
      elementIndex: info.elementIndex,
      elementRange: { start: info.elementIndex, endExclusive },
      pageEstimate: info.pageEstimate,
      lengthPages: info.lengthPages,
      lengthLabel: `${formatEighths(info.lengthPages)} pp.`,
      interiorExterior: detailed.interiorExterior,
      location: detailed.location === "" ? null : detailed.location,
      sublocation: detailed.sublocation,
      setting: settingLabel(detailed),
      timeOfDay: detailed.timeOfDay,
      timeCategory: detailed.timeCategory,
      dayNight: detailed.dayNight,
      qualifiers: [...detailed.qualifiers],
      actLabel: actLabelAt(info.elementIndex),
      cast: scan.cast.map((entry) => ({
        name: displayByKey.get(entry.key) ?? entry.name,
        cues: entry.cues,
        speeches: entry.speeches,
        spokenWords: entry.spokenWords,
      })),
      castCount: scan.cast.length,
      mentionedNotCued,
      actionBlocks: scan.actionBlocks,
      actionWords: scan.actionWords,
      dialogueBlocks: scan.dialogueBlocks,
      lyricsBlocks: scan.lyricsBlocks,
      spokenWords: scan.spokenWords,
      parentheticalCount: scan.parentheticalCount,
    };
    return { row, detailed, scan, mentionsByKey };
  });
  const scenes = internals.map((internal) => internal.row);
  const totalScenes = scenes.length;
  const scenePages = round(
    scenes.reduce((sum, scene) => sum + scene.lengthPages, 0), 3);

  // --- Prelude ----------------------------------------------------------
  const firstHeading = sceneInfos[0]?.elementIndex ?? elements.length;
  let prelude: ProductionPrelude | null = null;
  if (elements.slice(0, firstHeading).some((e) => PRINTING_TYPES.has(e.type))) {
    const scan = scanRange(script, 0, firstHeading);
    prelude = {
      elementRange: { start: 0, endExclusive: firstHeading },
      speakers: scan.cast.map(
        (entry) => displayByKey.get(entry.key) ?? entry.name),
      cues: scan.cues,
      spokenWords: scan.spokenWords,
      actionBlocks: scan.actionBlocks,
      actionWords: scan.actionWords,
    };
  }

  // --- Shared aggregation helpers --------------------------------------
  /** Cast union over a set of scenes, by spoken words within them. */
  const castUnion = (
    members: readonly SceneInternal[],
  ): ProductionLocationCast[] => {
    const byKey = new Map<string, ProductionLocationCast & { key: string }>();
    for (const internal of members) {
      for (const entry of internal.scan.cast) {
        let aggregate = byKey.get(entry.key);
        if (!aggregate) {
          aggregate = {
            key: entry.key,
            name: displayByKey.get(entry.key) ?? entry.name,
            scenes: [], cues: 0, spokenWords: 0,
          };
          byKey.set(entry.key, aggregate);
        }
        aggregate.scenes.push(internal.row.index);
        aggregate.cues += entry.cues;
        aggregate.spokenWords += entry.spokenWords;
      }
    }
    return [...byKey.values()]
      .map(({ key: _key, ...rest }) => rest)
      .sort((a, b) =>
        b.spokenWords - a.spokenWords ||
        b.cues - a.cues ||
        a.name.localeCompare(b.name));
  };

  const dayNightCounts = (members: readonly SceneInternal[]) => ({
    dayScenes: members.filter((m) => m.row.dayNight === "DAY").length,
    nightScenes: members.filter((m) => m.row.dayNight === "NIGHT").length,
    unspecifiedDayNightScenes:
      members.filter((m) => m.row.dayNight === null).length,
  });

  // --- Locations --------------------------------------------------------
  const byLocation = new Map<string, SceneInternal[]>();
  for (const internal of internals) {
    if (internal.row.location === null) continue;
    const list = byLocation.get(internal.row.location) ?? [];
    list.push(internal);
    byLocation.set(internal.row.location, list);
  }
  const locationsUnranked: Array<Omit<ProductionLocation, "rank">> =
    [...byLocation.entries()].map(([location, members]) => {
      const sceneIndexes = members.map((m) => m.row.index);
      const estimatedPages = round(
        members.reduce((sum, m) => sum + m.row.lengthPages, 0), 3);
      const gaps = appearanceGaps(sceneIndexes);
      const runs = consecutiveRuns(sceneIndexes);
      const sublocationMap = new Map<string | null, SceneInternal[]>();
      for (const member of members) {
        const list = sublocationMap.get(member.row.sublocation) ?? [];
        list.push(member);
        sublocationMap.set(member.row.sublocation, list);
      }
      const cast = castUnion(members);
      const castSizes = members.map((m) => m.row.castCount);
      return {
        location,
        sceneCount: members.length,
        sceneShare: share(members.length, totalScenes),
        sceneIndexes,
        estimatedPages,
        pageShare: share(estimatedPages, scenePages),
        firstScene: sceneIndexes[0],
        lastScene: sceneIndexes[sceneIndexes.length - 1],
        spanScenes:
          sceneIndexes[sceneIndexes.length - 1] - sceneIndexes[0] + 1,
        absentWithinSpan:
          sceneIndexes[sceneIndexes.length - 1] - sceneIndexes[0] + 1 -
          members.length,
        gaps,
        longestAbsenceScenes: gaps.length > 0 ? Math.max(...gaps) : null,
        runCount: runs.runCount,
        longestRun: runs.longestRun,
        returns: runs.runCount - 1,
        interiorScenes:
          members.filter((m) => m.row.interiorExterior === "INT").length,
        exteriorScenes:
          members.filter((m) => m.row.interiorExterior === "EXT").length,
        intExtScenes:
          members.filter((m) => m.row.interiorExterior === "INT/EXT").length,
        establishingScenes:
          members.filter((m) => m.row.interiorExterior === "EST").length,
        noPrefixScenes:
          members.filter((m) => m.row.interiorExterior === null).length,
        ...dayNightCounts(members),
        timesOfDay: countShares(
          members.map((m) => m.row.timeOfDay ?? "NONE")),
        qualifiers: countShares(members.flatMap((m) => m.row.qualifiers)),
        sublocations: [...sublocationMap.entries()]
          .map(([sublocation, subMembers]) => ({
            sublocation,
            sceneCount: subMembers.length,
            sceneIndexes: subMembers.map((m) => m.row.index),
            estimatedPages: round(
              subMembers.reduce((sum, m) => sum + m.row.lengthPages, 0), 3),
          }))
          .sort((a, b) =>
            b.sceneCount - a.sceneCount ||
            (a.sublocation ?? "").localeCompare(b.sublocation ?? "")),
        settingCount: new Set(members.map((m) => m.row.setting)).size,
        cast,
        castCount: cast.length,
        averageCastPerScene: mean(castSizes),
        maxCastPerScene: castSizes.length > 0 ? Math.max(...castSizes) : 0,
        noCastScenes: members
          .filter((m) => m.row.castCount === 0)
          .map((m) => m.row.index),
        singleCastScenes: members
          .filter((m) => m.row.castCount === 1)
          .map((m) => m.row.index),
        cues: members.reduce((sum, m) => sum + m.scan.cues, 0),
        spokenWords: members.reduce((sum, m) => sum + m.row.spokenWords, 0),
        actionWords: members.reduce((sum, m) => sum + m.row.actionWords, 0),
      };
    });
  const locations: ProductionLocation[] = locationsUnranked
    .sort((a, b) =>
      b.sceneCount - a.sceneCount ||
      b.estimatedPages - a.estimatedPages ||
      a.location.localeCompare(b.location))
    .map((location, position) => ({ ...location, rank: position + 1 }));

  // --- Settings ---------------------------------------------------------
  const bySetting = new Map<string, SceneInternal[]>();
  for (const internal of internals) {
    if (internal.row.setting === null) continue;
    const list = bySetting.get(internal.row.setting) ?? [];
    list.push(internal);
    bySetting.set(internal.row.setting, list);
  }
  const settings: ProductionSetting[] = [...bySetting.entries()]
    .map(([label, members]) => {
      const estimatedPages = round(
        members.reduce((sum, m) => sum + m.row.lengthPages, 0), 3);
      const cast = castUnion(members);
      return {
        label,
        interiorExterior: members[0].row.interiorExterior,
        // Setting labels are only built for named locations.
        location: members[0].row.location as string,
        sublocation: members[0].row.sublocation,
        sceneCount: members.length,
        sceneShare: share(members.length, totalScenes),
        sceneIndexes: members.map((m) => m.row.index),
        estimatedPages,
        pageShare: share(estimatedPages, scenePages),
        firstScene: members[0].row.index,
        lastScene: members[members.length - 1].row.index,
        ...dayNightCounts(members),
        timesOfDay: countShares(
          members.map((m) => m.row.timeOfDay ?? "NONE")),
        cast,
        castCount: cast.length,
        spokenWords: members.reduce((sum, m) => sum + m.row.spokenWords, 0),
        actionWords: members.reduce((sum, m) => sum + m.row.actionWords, 0),
      };
    })
    .sort((a, b) =>
      b.sceneCount - a.sceneCount ||
      b.estimatedPages - a.estimatedPages ||
      a.label.localeCompare(b.label));

  // --- Location runs and transitions ------------------------------------
  const locationRuns: ProductionLocationRun[] = [];
  for (const internal of internals) {
    const { row } = internal;
    if (row.location === null) continue;
    const previous = locationRuns[locationRuns.length - 1];
    const previousScene = scenes[row.index - 2];
    if (
      previous &&
      previous.location === row.location &&
      previousScene !== undefined &&
      previousScene.location === row.location &&
      previous.sceneIndexes[previous.sceneIndexes.length - 1] ===
        row.index - 1
    ) {
      previous.sceneIndexes.push(row.index);
      previous.sceneCount += 1;
      previous.estimatedPages = round(
        previous.estimatedPages + row.lengthPages, 3);
      if (row.dayNight === "DAY") previous.dayScenes += 1;
      if (row.dayNight === "NIGHT") previous.nightScenes += 1;
      for (const member of row.cast) {
        if (!previous.cast.includes(member.name)) previous.cast.push(member.name);
      }
    } else {
      locationRuns.push({
        location: row.location,
        sceneIndexes: [row.index],
        sceneCount: 1,
        estimatedPages: row.lengthPages,
        dayScenes: row.dayNight === "DAY" ? 1 : 0,
        nightScenes: row.dayNight === "NIGHT" ? 1 : 0,
        cast: row.cast.map((member) => member.name),
      });
    }
  }

  let locationChanges = 0;
  let sameLocationPairs = 0;
  let unknownLocationPairs = 0;
  const transitionMap = new Map<string, ProductionLocationTransition>();
  for (let i = 1; i < scenes.length; i += 1) {
    const from = scenes[i - 1].location;
    const to = scenes[i].location;
    if (from === null || to === null) {
      unknownLocationPairs += 1;
    } else if (from === to) {
      sameLocationPairs += 1;
    } else {
      locationChanges += 1;
      const id = `${from}\u0000${to}`;
      let transition = transitionMap.get(id);
      if (!transition) {
        transition = { from, to, count: 0, landingScenes: [] };
        transitionMap.set(id, transition);
      }
      transition.count += 1;
      transition.landingScenes.push(scenes[i].index);
    }
  }
  const locationTransitions = [...transitionMap.values()].sort((a, b) =>
    b.count - a.count ||
    a.from.localeCompare(b.from) ||
    a.to.localeCompare(b.to));

  // --- INT/EXT by day/night matrix --------------------------------------
  const prefixOrder = ["INT", "EXT", "INT/EXT", "EST", "NONE"] as const;
  const dayNightOrder = ["DAY", "NIGHT", "UNSPECIFIED"] as const;
  const dayNightMatrix: ProductionDayNightCell[] = [];
  for (const prefix of prefixOrder) {
    for (const dayNight of dayNightOrder) {
      const members = internals.filter((internal) =>
        (internal.row.interiorExterior ?? "NONE") === prefix &&
        (internal.row.dayNight ?? "UNSPECIFIED") === dayNight);
      if (members.length === 0) continue;
      dayNightMatrix.push({
        interiorExterior: prefix,
        dayNight,
        sceneCount: members.length,
        sceneShare: share(members.length, totalScenes),
        sceneIndexes: members.map((m) => m.row.index),
        estimatedPages: round(
          members.reduce((sum, m) => sum + m.row.lengthPages, 0), 3),
      });
    }
  }

  // --- Cast -------------------------------------------------------------
  interface CastInternal {
    scenes: number[];
    sceneCues: number;
    sceneSpokenWords: number;
    soloScenes: number[];
    locations: Map<string, ProductionCastLocation>;
    settings: Set<string>;
    interiorScenes: number;
    exteriorScenes: number;
    intExtScenes: number;
    establishingScenes: number;
    noPrefixScenes: number;
    dayScenes: number;
    nightScenes: number;
    unspecifiedDayNightScenes: number;
    actionMentions: number;
    scenesMentionedInAction: number[];
    mentionedNotCuedScenes: number[];
  }
  const castInternals = new Map<string, CastInternal>();
  const ensureCast = (key: string): CastInternal => {
    let internal = castInternals.get(key);
    if (!internal) {
      internal = {
        scenes: [], sceneCues: 0, sceneSpokenWords: 0, soloScenes: [],
        locations: new Map(), settings: new Set(),
        interiorScenes: 0, exteriorScenes: 0, intExtScenes: 0,
        establishingScenes: 0, noPrefixScenes: 0,
        dayScenes: 0, nightScenes: 0, unspecifiedDayNightScenes: 0,
        actionMentions: 0, scenesMentionedInAction: [],
        mentionedNotCuedScenes: [],
      };
      castInternals.set(key, internal);
    }
    return internal;
  };
  for (const internal of internals) {
    const { row } = internal;
    for (const entry of internal.scan.cast) {
      const member = ensureCast(entry.key);
      member.scenes.push(row.index);
      member.sceneCues += entry.cues;
      member.sceneSpokenWords += entry.spokenWords;
      if (row.castCount === 1) member.soloScenes.push(row.index);
      if (row.location !== null) {
        let atLocation = member.locations.get(row.location);
        if (!atLocation) {
          atLocation = {
            location: row.location, scenes: [], sceneCount: 0,
            cues: 0, spokenWords: 0,
          };
          member.locations.set(row.location, atLocation);
        }
        atLocation.scenes.push(row.index);
        atLocation.sceneCount = atLocation.scenes.length;
        atLocation.cues += entry.cues;
        atLocation.spokenWords += entry.spokenWords;
      }
      if (row.setting !== null) member.settings.add(row.setting);
      if (row.interiorExterior === "INT") member.interiorScenes += 1;
      else if (row.interiorExterior === "EXT") member.exteriorScenes += 1;
      else if (row.interiorExterior === "INT/EXT") member.intExtScenes += 1;
      else if (row.interiorExterior === "EST") member.establishingScenes += 1;
      else member.noPrefixScenes += 1;
      if (row.dayNight === "DAY") member.dayScenes += 1;
      else if (row.dayNight === "NIGHT") member.nightScenes += 1;
      else member.unspecifiedDayNightScenes += 1;
    }
    const cuedKeys = new Set(internal.scan.cast.map((entry) => entry.key));
    for (const [key, mentions] of internal.mentionsByKey) {
      const member = ensureCast(key);
      member.actionMentions += mentions;
      member.scenesMentionedInAction.push(row.index);
      if (!cuedKeys.has(key)) member.mentionedNotCuedScenes.push(row.index);
    }
  }

  // Pairs sharing a cued scene, with the locations of the shared scenes.
  const pairMap = new Map<string, ProductionCastPair>();
  for (const internal of internals) {
    const keys = internal.scan.cast
      .map((entry) => entry.key)
      .sort((a, b) =>
        (displayByKey.get(a) ?? a).localeCompare(displayByKey.get(b) ?? b));
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        const id = `${keys[i]}\u0000${keys[j]}`;
        let pair = pairMap.get(id);
        if (!pair) {
          pair = {
            characters: [
              displayByKey.get(keys[i]) ?? keys[i],
              displayByKey.get(keys[j]) ?? keys[j],
            ],
            scenes: [], count: 0, sharedLocations: [],
          };
          pairMap.set(id, pair);
        }
        pair.scenes.push(internal.row.index);
        pair.count = pair.scenes.length;
        if (
          internal.row.location !== null &&
          !pair.sharedLocations.includes(internal.row.location)
        ) {
          pair.sharedLocations.push(internal.row.location);
        }
      }
    }
  }
  const castPairs = [...pairMap.values()].sort((a, b) =>
    b.count - a.count ||
    a.characters[0].localeCompare(b.characters[0]) ||
    a.characters[1].localeCompare(b.characters[1]));

  const cast: ProductionCastMember[] = dialogue.characters.map(
    (stats, position) => {
      const internal = ensureCast(speakerKey(stats.name));
      const gaps = appearanceGaps(internal.scenes);
      const runs = consecutiveRuns(internal.scenes);
      const partners = castPairs
        .filter((pair) => pair.characters.includes(stats.name))
        .map((pair) => ({
          name: pair.characters[0] === stats.name
            ? pair.characters[1]
            : pair.characters[0],
          sharedScenes: pair.count,
        }))
        .sort((a, b) =>
          b.sharedScenes - a.sharedScenes || a.name.localeCompare(b.name));
      return {
        rank: position + 1,
        name: stats.name,
        cues: stats.cues,
        speeches: stats.speeches,
        emptyCues: stats.emptyCues,
        spokenWords: stats.spokenWords,
        dialogueWords: stats.dialogueWords,
        lyricsWords: stats.lyricsWords,
        shareOfSpokenWords: stats.shareOfSpokenWords,
        shareOfCues: stats.shareOfCues,
        voiceOverCues: stats.voiceOverCues,
        offScreenCues: stats.offScreenCues,
        dualCues: stats.dualCues,
        extensionCounts: stats.extensionCounts,
        sceneCues: internal.sceneCues,
        preludeCues: stats.cues - internal.sceneCues,
        sceneSpokenWords: internal.sceneSpokenWords,
        preludeSpokenWords: stats.spokenWords - internal.sceneSpokenWords,
        scenes: [...internal.scenes],
        sceneCount: internal.scenes.length,
        sceneShare: share(internal.scenes.length, totalScenes),
        firstScene: internal.scenes[0] ?? null,
        lastScene: internal.scenes[internal.scenes.length - 1] ?? null,
        spanScenes: internal.scenes.length > 0
          ? internal.scenes[internal.scenes.length - 1] - internal.scenes[0] + 1
          : null,
        absentWithinSpan: internal.scenes.length > 0
          ? internal.scenes[internal.scenes.length - 1] - internal.scenes[0] +
            1 - internal.scenes.length
          : null,
        gaps,
        longestAbsenceScenes: gaps.length > 0 ? Math.max(...gaps) : null,
        runCount: runs.runCount,
        longestRun: runs.longestRun,
        soloScenes: [...internal.soloScenes],
        locations: [...internal.locations.values()].sort((a, b) =>
          b.sceneCount - a.sceneCount ||
          b.spokenWords - a.spokenWords ||
          a.location.localeCompare(b.location)),
        locationCount: internal.locations.size,
        settingCount: internal.settings.size,
        interiorScenes: internal.interiorScenes,
        exteriorScenes: internal.exteriorScenes,
        intExtScenes: internal.intExtScenes,
        establishingScenes: internal.establishingScenes,
        noPrefixScenes: internal.noPrefixScenes,
        dayScenes: internal.dayScenes,
        nightScenes: internal.nightScenes,
        unspecifiedDayNightScenes: internal.unspecifiedDayNightScenes,
        actionMentions: internal.actionMentions,
        scenesMentionedInAction: [...internal.scenesMentionedInAction],
        mentionedNotCuedScenes: [...internal.mentionedNotCuedScenes],
        partners,
        partnerCount: partners.length,
      };
    },
  );

  const castByLocation: ProductionCastLocationCell[] = cast.flatMap((member) =>
    member.locations.map((atLocation) => ({
      cast: member.name,
      location: atLocation.location,
      scenes: [...atLocation.scenes],
      sceneCount: atLocation.sceneCount,
      cues: atLocation.cues,
      spokenWords: atLocation.spokenWords,
    })),
  );

  const castSizes = scenes.map((scene) => scene.castCount);
  const castSizeCounts = new Map<number, number>();
  for (const size of castSizes) {
    castSizeCounts.set(size, (castSizeCounts.get(size) ?? 0) + 1);
  }
  const castSizeDistribution = [...castSizeCounts.entries()]
    .map(([castSize, count]) => ({
      castSize, count, share: share(count, totalScenes),
    }))
    .sort((a, b) => a.castSize - b.castSize);

  // --- Summary ----------------------------------------------------------
  const namedScenes = scenes.filter((scene) => scene.location !== null);
  const namedScenePages = locations.reduce(
    (sum, location) => sum + location.estimatedPages, 0);
  const summary: ProductionSummary = {
    scenes: totalScenes,
    locations: locations.length,
    settings: settings.length,
    unnamedLocationScenes: scenes
      .filter((scene) => scene.location === null)
      .map((scene) => scene.index),
    castMembers: cast.length,
    cues: dialogue.totals.cues,
    speeches: dialogue.totals.speeches,
    spokenWords: dialogue.totals.spokenWords,
    actionWords: dialogue.totals.actionWords,
    estimatedPages: pagination.estimatedPages,
    scenePages,
    interiorScenes:
      scenes.filter((s) => s.interiorExterior === "INT").length,
    exteriorScenes:
      scenes.filter((s) => s.interiorExterior === "EXT").length,
    intExtScenes:
      scenes.filter((s) => s.interiorExterior === "INT/EXT").length,
    establishingScenes:
      scenes.filter((s) => s.interiorExterior === "EST").length,
    noPrefixScenes:
      scenes.filter((s) => s.interiorExterior === null).length,
    dayScenes: scenes.filter((s) => s.dayNight === "DAY").length,
    nightScenes: scenes.filter((s) => s.dayNight === "NIGHT").length,
    unspecifiedDayNightScenes:
      scenes.filter((s) => s.dayNight === null).length,
    locationChanges,
    sameLocationPairs,
    unknownLocationPairs,
    locationRuns: locationRuns.length,
    singleUseLocations:
      locations.filter((location) => location.sceneCount === 1).length,
    returningLocations:
      locations.filter((location) => location.returns > 0).length,
    locationSceneConcentration: round(
      locations.reduce(
        (sum, location) =>
          sum + (namedScenes.length > 0
            ? (location.sceneCount / namedScenes.length) ** 2
            : 0),
        0),
      4),
    locationPageConcentration: round(
      locations.reduce(
        (sum, location) =>
          sum + (namedScenePages > 0
            ? (location.estimatedPages / namedScenePages) ** 2
            : 0),
        0),
      4),
    averageCastPerScene: mean(castSizes),
    medianCastPerScene: median(castSizes),
    maxCastPerScene: castSizes.length > 0 ? Math.max(...castSizes) : 0,
    scenesWithNoCuedCast: scenes
      .filter((scene) => scene.castCount === 0)
      .map((scene) => scene.index),
    largeCastScenes: scenes
      .filter((scene) => scene.castCount >= largeCastThreshold)
      .map((scene) => scene.index),
    largeCastThreshold,
    castConcentration: dialogue.totals.concentrationIndex,
  };

  // --- Observations: measured facts, stated neutrally -------------------
  const observations: ProductionObservation[] = [];
  const observe = (
    code: ProductionObservationCode,
    message: string,
    sceneIndexes: number[] = [],
    characterNames: string[] = [],
    locationNames: string[] = [],
  ) => observations.push({
    code, message, sceneIndexes,
    characters: characterNames, locations: locationNames,
  });
  if (totalScenes === 0) {
    observe("no-scenes", "The script contains no scene headings.");
  }
  if (cast.length === 0) {
    observe("no-cued-cast", "The script contains no character cues.");
  }
  if (summary.unnamedLocationScenes.length > 0) {
    observe(
      "unnamed-location-scenes",
      `${summary.unnamedLocationScenes.length} scene heading(s) name no location; those scenes sit outside the location grouping.`,
      summary.unnamedLocationScenes,
    );
  }
  const noPrefixScenes = scenes
    .filter((scene) => scene.interiorExterior === null)
    .map((scene) => scene.index);
  if (noPrefixScenes.length > 0) {
    observe(
      "missing-scene-prefix",
      `${noPrefixScenes.length} scene heading(s) carry no INT./EXT./EST. prefix.`,
      noPrefixScenes,
    );
  }
  const unspecifiedScenes = scenes
    .filter((scene) => scene.dayNight === null)
    .map((scene) => scene.index);
  if (unspecifiedScenes.length > 0) {
    observe(
      "unspecified-day-night",
      `${unspecifiedScenes.length} scene(s) carry no DAY/NIGHT reading (relative, twilight, or absent time).`,
      unspecifiedScenes,
    );
  }
  const singleUse = locations.filter((location) => location.sceneCount === 1);
  if (singleUse.length > 0) {
    observe(
      "single-use-locations",
      `${singleUse.length} location(s) are used in exactly one scene.`,
      singleUse.map((location) => location.sceneIndexes[0]),
      [],
      singleUse.map((location) => location.location),
    );
  }
  const returning = locations.filter((location) => location.returns > 0);
  if (returning.length > 0) {
    observe(
      "returning-locations",
      `${returning.length} location(s) are left and returned to in a later run of scenes.`,
      [],
      [],
      returning.map((location) => location.location),
    );
  }
  if (summary.scenesWithNoCuedCast.length > 0 && cast.length > 0) {
    observe(
      "scenes-with-no-cued-cast",
      `${summary.scenesWithNoCuedCast.length} scene(s) cue no cast member.`,
      summary.scenesWithNoCuedCast,
    );
  }
  if (summary.largeCastScenes.length > 0) {
    observe(
      "large-cast-scenes",
      `${summary.largeCastScenes.length} scene(s) cue at least ${largeCastThreshold} cast members.`,
      summary.largeCastScenes,
    );
  }
  const singleSceneCast = cast.filter((member) => member.sceneCount === 1);
  if (singleSceneCast.length > 0 && totalScenes > 1) {
    observe(
      "single-scene-cast",
      "These cast members are cued in exactly one scene.",
      singleSceneCast.map((member) => member.scenes[0]),
      singleSceneCast.map((member) => member.name),
    );
  }
  const mentionedNotCued = cast.filter(
    (member) => member.mentionedNotCuedScenes.length > 0);
  if (mentionedNotCued.length > 0) {
    observe(
      "mentioned-not-cued",
      "These cast members are named in a scene's action without a cue in that scene.",
      [...new Set(
        mentionedNotCued.flatMap((member) => member.mentionedNotCuedScenes),
      )].sort((a, b) => a - b),
      mentionedNotCued.map((member) => member.name),
    );
  }
  const emptyCueNames = cast
    .filter((member) => member.emptyCues > 0)
    .map((member) => member.name);
  if (emptyCueNames.length > 0) {
    observe(
      "empty-cues",
      "These cast members have cues with no dialogue or lyrics following.",
      [],
      emptyCueNames,
    );
  }
  const extensionNames = cast
    .filter((member) => member.voiceOverCues + member.offScreenCues > 0)
    .map((member) => member.name);
  if (extensionNames.length > 0) {
    observe(
      "voice-over-or-off-screen",
      "These cast members have voice-over or off-screen cues.",
      [],
      extensionNames,
    );
  }
  if (prelude !== null && prelude.speakers.length > 0) {
    observe(
      "prelude-speakers",
      "These cast members are cued before the first scene heading.",
      [],
      [...prelude.speakers],
    );
  }

  return {
    descriptiveOnly: true,
    summary,
    scenes,
    locations,
    settings,
    locationRuns,
    locationTransitions,
    dayNightMatrix,
    cast,
    castByLocation,
    castPairs,
    castSizeDistribution,
    prelude,
    observations,
    method: [
      "Descriptive breakdown: locations, settings, and cast counted and grouped from the script elements; no schedule, cost, or judgement is attached.",
      "A location is the first heading segment; a setting is the full INT/EXT + location + sublocation combination. Headings naming no location sit outside both groupings.",
      "Cast means cued speakers, grouped case-insensitively with the first form seen as the display name. Action mentions match a known speaker's full name in uppercase, literally; nobody is inferred from action alone.",
      `Page figures are the pagination estimate (${pagination.linesPerPage} lines/page); per-scene lengths are eighth-precision estimates and location page shares use the summed scene lengths.`,
      `A large-cast scene cues at least ${largeCastThreshold} cast members (the threshold in force for this report).`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderProductionBreakdownOptions {
  /** Location rows to print (default all); the remainder is counted. */
  maxLocations?: number;
  /** Cast rows to print (default all); the remainder is counted. */
  maxCast?: number;
  /** Scene-sheet rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  includeSceneSheet?: boolean;
  includeObservations?: boolean;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function capped<T>(items: readonly T[], max: number | undefined): T[] {
  if (max === undefined || !Number.isFinite(max)) return [...items];
  return items.slice(0, Math.max(0, Math.floor(max)));
}

/** Render the breakdown as a plain Markdown sheet. */
export function renderProductionBreakdown(
  report: ProductionBreakdown,
  options: RenderProductionBreakdownOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Production breakdown — locations and cast");
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Scenes: ${summary.scenes} · Locations: ${summary.locations} · ` +
      `Settings: ${summary.settings} · Cast: ${summary.castMembers}`,
  );
  lines.push(
    `- Estimated length: ${formatEighths(summary.estimatedPages)} pages ` +
      `(${formatEighths(summary.scenePages)} pages across scenes)`,
  );
  lines.push(
    `- Interior/exterior: INT ×${summary.interiorScenes}, ` +
      `EXT ×${summary.exteriorScenes}, INT/EXT ×${summary.intExtScenes}, ` +
      `EST ×${summary.establishingScenes}, no prefix ×${summary.noPrefixScenes}`,
  );
  lines.push(
    `- Day/night: DAY ×${summary.dayScenes}, NIGHT ×${summary.nightScenes}, ` +
      `unspecified ×${summary.unspecifiedDayNightScenes}`,
  );
  lines.push(
    `- Location moves between consecutive scenes: ${summary.locationChanges} ` +
      `change(s), ${summary.sameLocationPairs} stay(s), ` +
      `${summary.locationRuns} run(s)`,
  );
  lines.push(
    `- Cast per scene: average ${summary.averageCastPerScene ?? "—"}, ` +
      `median ${summary.medianCastPerScene ?? "—"}, ` +
      `largest ${summary.maxCastPerScene}`,
  );
  if (report.prelude && report.prelude.speakers.length > 0) {
    lines.push(
      `- Before scene 1: speakers ${report.prelude.speakers.join(", ")} ` +
        `(${report.prelude.spokenWords} spoken words)`,
    );
  }

  lines.push("");
  lines.push("## Locations");
  if (report.locations.length === 0) {
    lines.push("No named locations in the script.");
  } else {
    lines.push("| # | Location | Scenes | Pages | Day | Night | Cast | First–last |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |");
    const shown = capped(report.locations, options.maxLocations);
    for (const location of shown) {
      const span = location.firstScene === location.lastScene
        ? `${location.firstScene}`
        : `${location.firstScene}–${location.lastScene}`;
      lines.push(
        `| ${location.rank} | ${cell(location.location)} | ` +
          `${location.sceneCount} (${percent(location.sceneShare)}) | ` +
          `${formatEighths(location.estimatedPages)} | ${location.dayScenes} | ` +
          `${location.nightScenes} | ${location.castCount} | ${span} |`,
      );
    }
    if (shown.length < report.locations.length) {
      lines.push(
        `…and ${report.locations.length - shown.length} more location(s).`);
    }
    const settingLine = report.settings
      .slice(0, 5)
      .map((setting) => `${setting.label} ×${setting.sceneCount}`)
      .join(", ");
    if (settingLine) lines.push(`- Most-used settings: ${settingLine}`);
    const matrixLine = report.dayNightMatrix
      .map((entry) =>
        `${entry.interiorExterior}/${entry.dayNight} ×${entry.sceneCount}`)
      .join(", ");
    if (matrixLine) lines.push(`- INT/EXT by day/night: ${matrixLine}`);
  }

  lines.push("");
  lines.push("## Cast");
  if (report.cast.length === 0) {
    lines.push("No character cues in the script.");
  } else {
    lines.push("| # | Cast | Cues | Spoken words | Share | Scenes | Locations | First–last |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |");
    const shown = capped(report.cast, options.maxCast);
    for (const member of shown) {
      const span = member.firstScene === null
        ? "—"
        : member.firstScene === member.lastScene
          ? `${member.firstScene}`
          : `${member.firstScene}–${member.lastScene}`;
      lines.push(
        `| ${member.rank} | ${cell(member.name)} | ${member.cues} | ` +
          `${member.spokenWords} | ${percent(member.shareOfSpokenWords)} | ` +
          `${member.sceneCount} | ${member.locationCount} | ${span} |`,
      );
    }
    if (shown.length < report.cast.length) {
      lines.push(`…and ${report.cast.length - shown.length} more cast member(s).`);
    }
    const pairLine = report.castPairs
      .slice(0, 5)
      .map((pair) =>
        `${pair.characters[0]} + ${pair.characters[1]} ×${pair.count}`)
      .join(", ");
    if (pairLine) lines.push(`- Most-shared scenes: ${pairLine}`);
  }

  if (options.includeSceneSheet !== false) {
    lines.push("");
    lines.push("## Scene sheet");
    if (report.scenes.length === 0) {
      lines.push("No scenes in the script.");
    } else {
      lines.push("| Scene | Setting | Time | Pages | Cast |");
      lines.push("| ---: | --- | --- | ---: | --- |");
      const shownScenes = capped(report.scenes, options.maxScenes);
      for (const scene of shownScenes) {
        const who = scene.cast.map((member) => member.name).join(", ");
        const mentioned = scene.mentionedNotCued.length > 0
          ? ` (named in action: ${
              scene.mentionedNotCued.map((entry) => entry.name).join(", ")})`
          : "";
        lines.push(
          `| ${scene.number} | ${cell(scene.setting ?? scene.heading)} | ` +
            `${scene.timeOfDay ?? "—"} | ${formatEighths(scene.lengthPages)} | ` +
            `${cell(who || "—")}${mentioned} |`,
        );
      }
      if (shownScenes.length < report.scenes.length) {
        lines.push(
          `…and ${report.scenes.length - shownScenes.length} more scene(s).`);
      }
    }
  }

  if (options.includeObservations !== false && report.observations.length > 0) {
    lines.push("");
    lines.push("## Observations");
    for (const observation of report.observations) {
      const where = observation.sceneIndexes.length > 0
        ? ` (scenes ${observation.sceneIndexes.join(", ")})`
        : "";
      const who = observation.characters.length > 0
        ? ` (${observation.characters.join(", ")})`
        : "";
      const places = observation.locations.length > 0
        ? ` (${observation.locations.join(", ")})`
        : "";
      lines.push(`- ${observation.message}${where}${who}${places}`);
    }
  }

  lines.push("");
  lines.push("## Method");
  for (const note of report.method) lines.push(`- ${note}`);
  return `${lines.join("\n")}\n`;
}
