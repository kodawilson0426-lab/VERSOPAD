// VersoPad screenplay coverage (wave 13 / lane 4) — a descriptive
// coverage sheet assembled from the script as written: header, length,
// scene-by-scene breakdown, character roster, structure, dialogue
// profile, and factual observations.
//
// Traditional coverage also carries a reader's judgement (verdict,
// grade, recommendation). This module deliberately does not: every
// figure is measured from the elements, every excerpt is labelled as
// an excerpt, and author-written Fountain synopses (`= ...`) are the
// only summaries — when a scene has none, the report says so and
// quotes its first action instead of inventing a summary. Pure
// functions, no deps, no mutation of the input script. Built on the
// depth lenses in ./depth and the Fountain engine in ./fountain.

import {
  extractScenes,
  isActSection,
  paginateScript,
  scriptTitle,
} from "./fountain";
import type {
  ScreenplayElement,
  ScreenplayScript,
  TitlePageEntry,
} from "./fountain";
import {
  formatEighths,
  parseActLabel,
  parseSceneHeadingDetailed,
  screenplayDepthReport,
} from "./depth";
import type {
  CountShare,
  DetailedSceneHeading,
  LengthDistribution,
  ScreenplayDepthOptions,
} from "./depth";

export interface CoverageOptions extends ScreenplayDepthOptions {
  /** Character budget for quoted excerpts (default 160, clamped 40..600). */
  excerptChars?: number;
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function share(part: number, whole: number): number {
  return whole > 0 ? round(part / whole, 4) : 0;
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

function excerpt(text: string, maxChars: number): string {
  const flat = cleanText(text).replace(/\s+/g, " ").trim();
  if (flat.length <= maxChars) return flat;
  const cut = flat.lastIndexOf(" ", maxChars);
  return `${flat.slice(0, cut > 0 ? cut : maxChars)}…`;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function speakerKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toUpperCase();
}

const PRINTING_TYPES: ReadonlySet<ScreenplayElement["type"]> = new Set([
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics",
]);

const SPEECH_MEMBER_TYPES: ReadonlySet<ScreenplayElement["type"]> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

// ---------------------------------------------------------------------------
// Report shape
// ---------------------------------------------------------------------------

export interface CoverageHeader {
  title: string | null;
  /** Author-ish title-page values, in title-page order, de-duplicated. */
  authors: string[];
  credit: string | null;
  /** "Draft date" / "Date" / "Revision" / "Version", first present. */
  draft: string | null;
  /** "Source" / "Based on", first present. */
  source: string | null;
  contactPresent: boolean;
  copyrightPresent: boolean;
  /** Title-page entries exactly as parsed (values may contain "\n"). */
  entries: TitlePageEntry[];
}

export interface CoverageAtAGlance {
  estimatedPages: number;
  /** "12 3/8" style label for estimatedPages. */
  estimatedPagesLabel: string;
  pageRange: { lowPages: number; highPages: number };
  pageCount: number;
  hasTitlePage: boolean;
  /** 1 page ~= 1 minute, applied to the base estimate. */
  pageRuleRuntimeMinutes: number;
  /** Spoken-words-at-pace plus non-dialogue component model (depth). */
  componentRuntimeMinutes: number;
  componentRuntimeRangeMinutes: { low: number; high: number };
  scenes: number;
  uniqueLocations: number;
  speakers: number;
  cues: number;
  speeches: number;
  spokenWords: number;
  actionWords: number;
  /** spokenWords / (spokenWords + actionWords). */
  dialogueShareOfWords: number;
  actCount: number;
  hasActSections: boolean;
}

export interface CoverageSpokenLine {
  speaker: string;
  excerpt: string;
  sceneIndex: number | null;
  elementIndex: number;
}

export interface CoverageOpeningClosing {
  firstSceneHeading: string | null;
  lastSceneHeading: string | null;
  firstPrintedExcerpt: string | null;
  lastPrintedExcerpt: string | null;
  firstSpokenLine: CoverageSpokenLine | null;
  lastSpokenLine: CoverageSpokenLine | null;
  /** A centred/action/transition "THE END"-style marker, as written. */
  closingMarker: string | null;
}

/** Printed material before the first scene heading (cold open, titles). */
export interface CoveragePrelude {
  elementRange: { start: number; endExclusive: number };
  actionBlocks: number;
  actionWords: number;
  speakers: string[];
  spokenWords: number;
  firstActionExcerpt: string | null;
  transitions: string[];
}

export interface CoverageSceneCharacter {
  name: string;
  cues: number;
  spokenWords: number;
}

export interface CoverageScene {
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
  location: string;
  sublocation: string | null;
  timeOfDay: string | null;
  dayNight: "DAY" | "NIGHT" | null;
  qualifiers: string[];
  /** Nearest preceding act section label, or null. */
  actLabel: string | null;
  /** Nearest preceding non-act section label, or null. */
  sectionLabel: string | null;
  /** Author-written Fountain synopses for this scene, in order. A
   *  synopsis in the trailing run before the heading counts here,
   *  matching the beat board's attribution. */
  authorSynopses: string[];
  /** First action block, quoted. An excerpt, never a summary. */
  firstActionExcerpt: string | null;
  lastActionExcerpt: string | null;
  firstSpokenLine: CoverageSpokenLine | null;
  /** Cued speakers in first-cue order, with per-scene totals. */
  characters: CoverageSceneCharacter[];
  /** Known speakers named in uppercase in this scene's action but not
   *  cued in it, with mention counts. Name matching is literal, so a
   *  mention is evidence of the name on the page, nothing more. */
  actionMentionedCharacters: Array<{ name: string; mentions: number }>;
  actionBlocks: number;
  actionWords: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  spokenWords: number;
  parentheticalCount: number;
  transitions: string[];
  noteCount: number;
  dialogueFree: boolean;
  singleSpeaker: boolean;
}

export interface CoverageCharacter {
  /** 1-based rank by spoken words (ties: cues, then name). */
  rank: number;
  name: string;
  cues: number;
  speeches: number;
  emptyCues: number;
  spokenWords: number;
  dialogueWords: number;
  lyricsWords: number;
  shareOfSpokenWords: number;
  shareOfCues: number;
  averageWordsPerSpeech: number | null;
  longestSpeechWords: number | null;
  monologueCount: number;
  voiceOverCues: number;
  offScreenCues: number;
  dualCues: number;
  scenes: number[];
  sceneCount: number;
  /** sceneCount / total scenes. */
  sceneShare: number;
  firstScene: number | null;
  lastScene: number | null;
  /** Scenes from first to last appearance inclusive; null if never in
   *  a numbered scene. */
  presenceSpanScenes: number | null;
  /** Uppercase name mentions in action across the script. */
  actionMentions: number;
  scenesMentionedInAction: number[];
  /** Most frequent scene partners (shared cued scenes), top three. */
  topScenePartners: Array<{ name: string; sharedScenes: number }>;
}

export interface CoverageActSummary {
  kind: "preamble" | "act" | "whole";
  index: number;
  label: string;
  actNumber: number | null;
  subtitle: string | null;
  sceneIndexes: number[];
  sceneCount: number;
  sceneShare: number;
  pageEstimate: number;
  estimatedPages: number;
  shareOfPages: number;
  startFraction: number;
  endFraction: number;
  spokenWords: number;
  actionWords: number;
  dialogueShareOfWords: number;
  newCharacters: string[];
  locations: CountShare[];
  dayScenes: number;
  nightScenes: number;
}

export interface CoverageOutlineEntry {
  label: string;
  depth: number;
  isAct: boolean;
  actNumber: number | null;
  elementIndex: number;
  /** First scene at or after the section; null past the last scene. */
  nextSceneIndex: number | null;
  /** Estimated page of the next printed element after the section. */
  pageEstimate: number | null;
}

export interface CoverageLocation {
  location: string;
  sceneCount: number;
  share: number;
  sceneIndexes: number[];
  /** Sum of the scenes' estimated lengths at this location. */
  estimatedPages: number;
  interiorExterior: string[];
  timesOfDay: string[];
  dayScenes: number;
  nightScenes: number;
}

export interface CoverageStructure {
  hasActSections: boolean;
  actCount: number;
  segments: CoverageActSummary[];
  outline: CoverageOutlineEntry[];
  longestScene: { index: number; heading: string; lengthPages: number } | null;
  shortestScene: { index: number; heading: string; lengthPages: number } | null;
  sceneLengthPages: LengthDistribution;
  locations: CoverageLocation[];
  byInteriorExterior: CountShare[];
  byDayNight: CountShare[];
  byTimeCategory: CountShare[];
  byQualifier: CountShare[];
  /** Transition lines as written (uppercased), tallied. */
  transitions: CountShare[];
  centeredLines: string[];
}

export interface CoverageDialogueProfile {
  speakers: number;
  cues: number;
  speeches: number;
  spokenWords: number;
  actionWords: number;
  dialogueShareOfWords: number;
  topSpeaker: string | null;
  topSpeakerShare: number;
  /** Herfindahl concentration of spoken-word shares (see depth). */
  concentrationIndex: number;
  medianWordsPerSpeaker: number | null;
  averageSpeakersPerScene: number | null;
  dialogueFreeScenes: number[];
  singleSpeakerScenes: number[];
  multiSpeakerScenes: number[];
  voiceOverCues: number;
  offScreenCues: number;
  dualCues: number;
  monologueCount: number;
  orphanSpokenBlocks: number;
}

export interface CoverageSourceMaterial {
  titlePagePresent: boolean;
  scenesWithAuthorSynopsis: number;
  authorSynopsisShare: number;
  synopsisCount: number;
  sectionCount: number;
  noteCount: number;
  boneyardCount: number;
  /** What the scene breakdown quotes where no synopsis exists. */
  excerptBasis: string;
}

export type CoverageObservationCode =
  | "no-title"
  | "no-scenes"
  | "no-dialogue"
  | "no-action"
  | "missing-scene-time"
  | "missing-scene-prefix"
  | "duplicate-scene-numbers"
  | "scene-numbers-out-of-order"
  | "empty-cues"
  | "orphan-dialogue"
  | "single-scene-speakers"
  | "dialogue-free-scenes"
  | "partial-author-synopses"
  | "notes-present"
  | "boneyard-present";

export interface CoverageObservation {
  code: CoverageObservationCode;
  /** Neutral statement of what was measured; no advice attached. */
  message: string;
  sceneIndexes: number[];
  characters: string[];
}

export interface CoverageReport {
  /** Always true: this sheet describes; it does not judge. */
  descriptiveOnly: true;
  header: CoverageHeader;
  atAGlance: CoverageAtAGlance;
  openingClosing: CoverageOpeningClosing;
  prelude: CoveragePrelude | null;
  scenes: CoverageScene[];
  characters: CoverageCharacter[];
  structure: CoverageStructure;
  dialogueProfile: CoverageDialogueProfile;
  sourceMaterial: CoverageSourceMaterial;
  observations: CoverageObservation[];
  /** How the figures were derived, travelling with the report. */
  method: string[];
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

function titleValues(
  script: ScreenplayScript,
  keys: readonly string[],
): string[] {
  const wanted = new Set(keys);
  const values: string[] = [];
  for (const entry of script.titlePage) {
    if (!wanted.has(entry.key.trim().toLowerCase())) continue;
    const value = entry.value.replace(/\s*\n\s*/g, " ").trim();
    if (value && !values.includes(value)) values.push(value);
  }
  return values;
}

function coverageHeader(script: ScreenplayScript): CoverageHeader {
  return {
    title: scriptTitle(script),
    authors: titleValues(script, [
      "author", "authors", "written by", "screenplay by", "story by",
    ]),
    credit: titleValues(script, ["credit"])[0] ?? null,
    draft: titleValues(script, ["draft date", "date", "revision", "version"])[0] ?? null,
    source: titleValues(script, ["source", "based on"])[0] ?? null,
    contactPresent: titleValues(script, ["contact"]).length > 0,
    copyrightPresent: titleValues(script, ["copyright"]).length > 0,
    entries: script.titlePage.map((entry) => ({ ...entry })),
  };
}

// ---------------------------------------------------------------------------
// Scene breakdown
// ---------------------------------------------------------------------------

interface SceneScan {
  characters: CoverageSceneCharacter[];
  actionBlocks: number;
  actionWords: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  spokenWords: number;
  parentheticalCount: number;
  transitions: string[];
  noteCount: number;
  firstAction: string | null;
  lastAction: string | null;
  firstSpoken: CoverageSpokenLine | null;
  actionText: string;
}

function scanRange(
  script: ScreenplayScript,
  start: number,
  endExclusive: number,
  sceneIndex: number | null,
  excerptChars: number,
): SceneScan {
  const byKey = new Map<string, CoverageSceneCharacter>();
  const scan: SceneScan = {
    characters: [], actionBlocks: 0, actionWords: 0, dialogueBlocks: 0,
    lyricsBlocks: 0, spokenWords: 0, parentheticalCount: 0,
    transitions: [], noteCount: 0, firstAction: null, lastAction: null,
    firstSpoken: null, actionText: "",
  };
  let speaker: CoverageSceneCharacter | null = null;
  let speakerName: string | null = null;
  const actionParts: string[] = [];
  for (let i = start; i < endExclusive; i += 1) {
    const element = script.elements[i];
    if (element.type === "character") {
      const key = speakerKey(element.text);
      let entry = byKey.get(key);
      if (!entry) {
        entry = {
          name: element.text.trim().replace(/\s+/g, " "),
          cues: 0, spokenWords: 0,
        };
        byKey.set(key, entry);
        scan.characters.push(entry);
      }
      entry.cues += 1;
      speaker = entry;
      speakerName = entry.name;
    } else if (element.type === "dialogue" || element.type === "lyrics") {
      const words = countWords(element.text);
      if (element.type === "dialogue") scan.dialogueBlocks += 1;
      else scan.lyricsBlocks += 1;
      scan.spokenWords += words;
      if (speaker) speaker.spokenWords += words;
      if (scan.firstSpoken === null && speakerName !== null) {
        scan.firstSpoken = {
          speaker: speakerName,
          excerpt: excerpt(element.text, excerptChars),
          sceneIndex,
          elementIndex: i,
        };
      }
    } else if (element.type === "action") {
      scan.actionBlocks += 1;
      scan.actionWords += countWords(element.text);
      actionParts.push(element.text);
      if (scan.firstAction === null) scan.firstAction = element.text;
      scan.lastAction = element.text;
      speaker = null;
      speakerName = null;
    } else if (element.type === "parenthetical") {
      scan.parentheticalCount += 1;
    } else if (element.type === "transition") {
      scan.transitions.push(element.text.trim().replace(/\s+/g, " "));
      speaker = null;
      speakerName = null;
    } else if (element.type === "note") {
      scan.noteCount += 1;
    } else if (!SPEECH_MEMBER_TYPES.has(element.type)) {
      speaker = null;
      speakerName = null;
    }
  }
  scan.actionText = actionParts.join("\n");
  return scan;
}

/** Count literal uppercase mentions of a speaker name in action text. */
function actionMentions(actionText: string, name: string): number {
  const upper = speakerKey(name);
  if (upper.length < 3) return 0;
  const pattern = new RegExp(`\\b${escapeRegExp(upper)}\\b`, "g");
  return actionText.match(pattern)?.length ?? 0;
}

// ---------------------------------------------------------------------------
// Main report
// ---------------------------------------------------------------------------

export function buildCoverageReport(
  script: ScreenplayScript,
  options: CoverageOptions = {},
): CoverageReport {
  const excerptChars = Math.round(
    options.excerptChars !== undefined && Number.isFinite(options.excerptChars)
      ? Math.min(600, Math.max(40, options.excerptChars))
      : 160,
  );
  const depth = screenplayDepthReport(script, options);
  const sceneInfos = extractScenes(script, options);
  const pagination = paginateScript(script, options);
  const elements = script.elements;
  const speakerNames = depth.dialogue.characters.map((c) => c.name);

  // Synopsis attribution: a trailing run of section/synopsis elements
  // before a heading belongs to the following scene (beat-board rule);
  // synopses inside a scene belong to that scene.
  const synopsesByScene = new Map<number, string[]>();
  const addSynopsis = (sceneIndex: number, text: string) => {
    const list = synopsesByScene.get(sceneIndex) ?? [];
    list.push(text.trim().replace(/\s+/g, " "));
    synopsesByScene.set(sceneIndex, list);
  };
  sceneInfos.forEach((info, position) => {
    const spanEnd = sceneInfos[position + 1]?.elementIndex ?? elements.length;
    // Trailing run of the previous span (or front matter) -> this scene.
    let runStart = info.elementIndex;
    while (
      runStart > 0 &&
      (elements[runStart - 1].type === "section" ||
        elements[runStart - 1].type === "synopsis")
    ) {
      runStart -= 1;
    }
    const previousHeading = position > 0 ? sceneInfos[position - 1].elementIndex : -1;
    for (let i = Math.max(runStart, previousHeading + 1); i < info.elementIndex; i += 1) {
      if (elements[i].type === "synopsis") addSynopsis(info.index, elements[i].text);
    }
    // Inside the span, excluding the trailing run that introduces the
    // next scene.
    let contentEnd = spanEnd;
    if (position + 1 < sceneInfos.length) {
      while (
        contentEnd > info.elementIndex + 1 &&
        (elements[contentEnd - 1].type === "section" ||
          elements[contentEnd - 1].type === "synopsis")
      ) {
        contentEnd -= 1;
      }
    }
    for (let i = info.elementIndex + 1; i < contentEnd; i += 1) {
      if (elements[i].type === "synopsis") addSynopsis(info.index, elements[i].text);
    }
  });

  // Section context (act / sequence) in force at each scene heading.
  const contextAt = (headingIndex: number) => {
    let actLabel: string | null = null;
    let sectionLabel: string | null = null;
    for (let i = 0; i < headingIndex; i += 1) {
      const element = elements[i];
      if (element.type !== "section") continue;
      if (isActSection(element)) {
        actLabel = element.text.trim();
        sectionLabel = null;
      } else {
        sectionLabel = element.text.trim();
      }
    }
    return { actLabel, sectionLabel };
  };

  const scenes: CoverageScene[] = sceneInfos.map((info, position) => {
    const endExclusive =
      sceneInfos[position + 1]?.elementIndex ?? elements.length;
    const headingElement = elements[info.elementIndex];
    const detailed = parseSceneHeadingDetailed(info.heading, {
      sceneNumber: headingElement.sceneNumber ?? null,
    });
    const scan = scanRange(
      script, info.elementIndex + 1, endExclusive, info.index, excerptChars);
    const cuedKeys = new Set(scan.characters.map((c) => speakerKey(c.name)));
    const mentioned = speakerNames
      .filter((name) => !cuedKeys.has(speakerKey(name)))
      .map((name) => ({ name, mentions: actionMentions(scan.actionText, name) }))
      .filter((entry) => entry.mentions > 0)
      .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name));
    const context = contextAt(info.elementIndex);
    return {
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
      location: detailed.location,
      sublocation: detailed.sublocation,
      timeOfDay: detailed.timeOfDay,
      dayNight: detailed.dayNight,
      qualifiers: detailed.qualifiers,
      actLabel: context.actLabel,
      sectionLabel: context.sectionLabel,
      authorSynopses: synopsesByScene.get(info.index) ?? [],
      firstActionExcerpt: scan.firstAction === null
        ? null
        : excerpt(scan.firstAction, excerptChars),
      lastActionExcerpt: scan.lastAction === null || scan.lastAction === scan.firstAction
        ? null
        : excerpt(scan.lastAction, excerptChars),
      firstSpokenLine: scan.firstSpoken,
      characters: scan.characters,
      actionMentionedCharacters: mentioned,
      actionBlocks: scan.actionBlocks,
      actionWords: scan.actionWords,
      dialogueBlocks: scan.dialogueBlocks,
      lyricsBlocks: scan.lyricsBlocks,
      spokenWords: scan.spokenWords,
      parentheticalCount: scan.parentheticalCount,
      transitions: scan.transitions,
      noteCount: scan.noteCount,
      dialogueFree: scan.dialogueBlocks + scan.lyricsBlocks === 0,
      singleSpeaker: scan.characters.length === 1,
    };
  });

  // Prelude: printed material before the first heading.
  const firstHeading = sceneInfos[0]?.elementIndex ?? elements.length;
  let prelude: CoveragePrelude | null = null;
  if (elements.slice(0, firstHeading).some((e) => PRINTING_TYPES.has(e.type))) {
    const scan = scanRange(script, 0, firstHeading, null, excerptChars);
    prelude = {
      elementRange: { start: 0, endExclusive: firstHeading },
      actionBlocks: scan.actionBlocks,
      actionWords: scan.actionWords,
      speakers: scan.characters.map((c) => c.name),
      spokenWords: scan.spokenWords,
      firstActionExcerpt: scan.firstAction === null
        ? null
        : excerpt(scan.firstAction, excerptChars),
      transitions: scan.transitions,
    };
  }

  // Characters, enriched with action mentions and scene partners.
  const mentionsByName = new Map<string, { total: number; scenes: number[] }>();
  for (const scene of scenes) {
    const endExclusive = scene.elementRange.endExclusive;
    const actionText = elements
      .slice(scene.elementIndex + 1, endExclusive)
      .filter((e) => e.type === "action")
      .map((e) => e.text)
      .join("\n");
    for (const name of speakerNames) {
      const mentions = actionMentions(actionText, name);
      if (mentions === 0) continue;
      const entry = mentionsByName.get(speakerKey(name)) ?? { total: 0, scenes: [] };
      entry.total += mentions;
      entry.scenes.push(scene.index);
      mentionsByName.set(speakerKey(name), entry);
    }
  }
  const characters: CoverageCharacter[] = depth.dialogue.characters.map(
    (stats, position) => {
      const partners = depth.dialogue.coAppearances
        .filter((pair) => pair.characters.includes(stats.name))
        .map((pair) => ({
          name: pair.characters[0] === stats.name
            ? pair.characters[1]
            : pair.characters[0],
          sharedScenes: pair.count,
        }))
        .sort((a, b) =>
          b.sharedScenes - a.sharedScenes || a.name.localeCompare(b.name))
        .slice(0, 3);
      const mentions = mentionsByName.get(speakerKey(stats.name));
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
        averageWordsPerSpeech: stats.averageWordsPerSpeech,
        longestSpeechWords: stats.longestSpeechWords,
        monologueCount: stats.monologueCount,
        voiceOverCues: stats.voiceOverCues,
        offScreenCues: stats.offScreenCues,
        dualCues: stats.dualCues,
        scenes: stats.scenes,
        sceneCount: stats.sceneCount,
        sceneShare: share(stats.sceneCount, scenes.length),
        firstScene: stats.firstScene,
        lastScene: stats.lastScene,
        presenceSpanScenes:
          stats.firstScene !== null && stats.lastScene !== null
            ? stats.lastScene - stats.firstScene + 1
            : null,
        actionMentions: mentions?.total ?? 0,
        scenesMentionedInAction: mentions?.scenes ?? [],
        topScenePartners: partners,
      };
    },
  );

  // Structure: outline, locations with page sums, tallies.
  const outline: CoverageOutlineEntry[] = [];
  elements.forEach((element, elementIndex) => {
    if (element.type !== "section") return;
    const nextScene = sceneInfos.find((info) => info.elementIndex > elementIndex);
    let pageEstimate: number | null = null;
    for (let i = elementIndex + 1; i < elements.length; i += 1) {
      const placement = pagination.placements[i];
      if (placement && placement.formattedLines > 0) {
        pageEstimate = 1 + Math.round(
          ((placement.page - 1) + placement.lineOffset / pagination.linesPerPage) * 8,
        ) / 8;
        break;
      }
    }
    outline.push({
      label: element.text.trim(),
      depth: element.depth ?? 1,
      isAct: isActSection(element),
      actNumber: isActSection(element)
        ? parseActLabel(element.text).number
        : null,
      elementIndex,
      nextSceneIndex: nextScene?.index ?? null,
      pageEstimate,
    });
  });

  const locationPages = new Map<string, number>();
  for (const scene of scenes) {
    if (scene.location === "") continue;
    locationPages.set(
      scene.location,
      (locationPages.get(scene.location) ?? 0) + scene.lengthPages,
    );
  }
  const locations: CoverageLocation[] = depth.headings.locations.map((loc) => {
    const atLocation = scenes.filter((s) => s.location === loc.location);
    return {
      location: loc.location,
      sceneCount: loc.count,
      share: loc.share,
      sceneIndexes: loc.sceneIndexes,
      estimatedPages: round(locationPages.get(loc.location) ?? 0, 3),
      interiorExterior: loc.interiorExterior,
      timesOfDay: loc.timesOfDay,
      dayScenes: atLocation.filter((s) => s.dayNight === "DAY").length,
      nightScenes: atLocation.filter((s) => s.dayNight === "NIGHT").length,
    };
  });

  const transitionCounts = new Map<string, number>();
  let transitionTotal = 0;
  for (const element of elements) {
    if (element.type !== "transition") continue;
    const label = element.text.trim().replace(/\s+/g, " ").toUpperCase();
    transitionCounts.set(label, (transitionCounts.get(label) ?? 0) + 1);
    transitionTotal += 1;
  }
  const byLength = [...scenes].sort((a, b) =>
    b.lengthPages - a.lengthPages || a.index - b.index);
  const sceneRef = (scene: CoverageScene | undefined) => scene
    ? { index: scene.index, heading: scene.heading, lengthPages: scene.lengthPages }
    : null;

  const structure: CoverageStructure = {
    hasActSections: depth.acts.hasActSections,
    actCount: depth.acts.actCount,
    segments: depth.acts.segments.map((segment) => ({
      kind: segment.kind,
      index: segment.index,
      label: segment.label,
      actNumber: segment.actNumber,
      subtitle: segment.subtitle,
      sceneIndexes: segment.sceneIndexes,
      sceneCount: segment.sceneCount,
      sceneShare: segment.sceneShare,
      pageEstimate: segment.pageEstimate,
      estimatedPages: segment.estimatedPages,
      shareOfPages: segment.shareOfPages,
      startFraction: segment.startFraction,
      endFraction: segment.endFraction,
      spokenWords: segment.spokenWords,
      actionWords: segment.actionWords,
      dialogueShareOfWords: segment.dialogueShareOfWords,
      newCharacters: segment.newCharacters,
      locations: segment.locations,
      dayScenes: segment.dayScenes,
      nightScenes: segment.nightScenes,
    })),
    outline,
    longestScene: sceneRef(byLength[0]),
    shortestScene: sceneRef(byLength[byLength.length - 1]),
    sceneLengthPages: depth.acts.sceneLengthPages,
    locations,
    byInteriorExterior: depth.headings.byInteriorExterior,
    byDayNight: depth.headings.byDayNight,
    byTimeCategory: depth.headings.byTimeCategory,
    byQualifier: depth.headings.byQualifier,
    transitions: [...transitionCounts.entries()]
      .map(([value, count]) => ({ value, count, share: share(count, transitionTotal) }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    centeredLines: elements
      .filter((e) => e.type === "centered")
      .map((e) => e.text.trim().replace(/\s+/g, " ")),
  };

  // Opening / closing, from the printed elements themselves.
  const printed = elements
    .map((element, elementIndex) => ({ element, elementIndex }))
    .filter(({ element }) => PRINTING_TYPES.has(element.type));
  const spokenLines: CoverageSpokenLine[] = [];
  {
    let speakerName: string | null = null;
    let sceneIndex: number | null = null;
    elements.forEach((element, elementIndex) => {
      if (element.type === "scene_heading") {
        sceneIndex = (sceneIndex ?? 0) + 1;
        speakerName = null;
      } else if (element.type === "character") {
        speakerName = element.text.trim().replace(/\s+/g, " ");
      } else if (
        (element.type === "dialogue" || element.type === "lyrics") &&
        speakerName !== null
      ) {
        spokenLines.push({
          speaker: speakerName,
          excerpt: excerpt(element.text, excerptChars),
          sceneIndex,
          elementIndex,
        });
      } else if (!SPEECH_MEMBER_TYPES.has(element.type)) {
        speakerName = null;
      }
    });
  }
  const closing = [...elements].reverse().find((element) =>
    (element.type === "centered" ||
      element.type === "action" ||
      element.type === "transition") &&
    /^(?:THE END|END|FIN)\.?$/i.test(element.text.trim()));
  const openingClosing: CoverageOpeningClosing = {
    firstSceneHeading: scenes[0]?.heading ?? null,
    lastSceneHeading: scenes[scenes.length - 1]?.heading ?? null,
    firstPrintedExcerpt: printed[0]
      ? excerpt(printed[0].element.text, excerptChars)
      : null,
    lastPrintedExcerpt: printed[printed.length - 1]
      ? excerpt(printed[printed.length - 1].element.text, excerptChars)
      : null,
    firstSpokenLine: spokenLines[0] ?? null,
    lastSpokenLine: spokenLines[spokenLines.length - 1] ?? null,
    closingMarker: closing ? closing.text.trim() : null,
  };

  const totals = depth.dialogue.totals;
  const dialogueProfile: CoverageDialogueProfile = {
    speakers: totals.speakers,
    cues: totals.cues,
    speeches: totals.speeches,
    spokenWords: totals.spokenWords,
    actionWords: totals.actionWords,
    dialogueShareOfWords: totals.dialogueShareOfWords,
    topSpeaker: characters[0]?.name ?? null,
    topSpeakerShare: totals.topSpeakerShare,
    concentrationIndex: totals.concentrationIndex,
    medianWordsPerSpeaker: totals.medianWordsPerSpeaker,
    averageSpeakersPerScene: scenes.length > 0
      ? round(
          scenes.reduce((sum, s) => sum + s.characters.length, 0) / scenes.length,
          2,
        )
      : null,
    dialogueFreeScenes: scenes.filter((s) => s.dialogueFree).map((s) => s.index),
    singleSpeakerScenes: scenes.filter((s) => s.singleSpeaker).map((s) => s.index),
    multiSpeakerScenes: scenes
      .filter((s) => s.characters.length > 1)
      .map((s) => s.index),
    voiceOverCues: characters.reduce((sum, c) => sum + c.voiceOverCues, 0),
    offScreenCues: characters.reduce((sum, c) => sum + c.offScreenCues, 0),
    dualCues: characters.reduce((sum, c) => sum + c.dualCues, 0),
    monologueCount: characters.reduce((sum, c) => sum + c.monologueCount, 0),
    orphanSpokenBlocks: totals.orphanSpokenBlocks,
  };

  const scenesWithSynopsis = scenes.filter(
    (s) => s.authorSynopses.length > 0).length;
  const sourceMaterial: CoverageSourceMaterial = {
    titlePagePresent: script.titlePage.length > 0,
    scenesWithAuthorSynopsis: scenesWithSynopsis,
    authorSynopsisShare: share(scenesWithSynopsis, scenes.length),
    synopsisCount: elements.filter((e) => e.type === "synopsis").length,
    sectionCount: elements.filter((e) => e.type === "section").length,
    noteCount: elements.filter((e) => e.type === "note").length,
    boneyardCount: elements.filter((e) => e.type === "boneyard").length,
    excerptBasis:
      "Scenes without an author synopsis quote their first action block; " +
      "excerpts are the script's own words, not a summary.",
  };

  // Observations: measured facts, stated neutrally, with evidence.
  const observations: CoverageObservation[] = [];
  const observe = (
    code: CoverageObservationCode,
    message: string,
    sceneIndexes: number[] = [],
    characterNames: string[] = [],
  ) => observations.push({ code, message, sceneIndexes, characters: characterNames });
  const header = coverageHeader(script);
  if (header.title === null) {
    observe("no-title", "The title page carries no Title entry.");
  }
  if (scenes.length === 0) {
    observe("no-scenes", "The script contains no scene headings.");
  }
  if (totals.spokenWords === 0) {
    observe("no-dialogue", "No dialogue or lyrics are spoken in the script.");
  }
  if (totals.actionWords === 0) {
    observe("no-action", "The script contains no action description.");
  }
  if (depth.headings.scenesMissingTime.length > 0) {
    observe(
      "missing-scene-time",
      `${depth.headings.scenesMissingTime.length} scene heading(s) carry no recognised time of day.`,
      depth.headings.scenesMissingTime,
    );
  }
  if (depth.headings.scenesMissingPrefix.length > 0) {
    observe(
      "missing-scene-prefix",
      `${depth.headings.scenesMissingPrefix.length} scene heading(s) carry no INT./EXT./EST. prefix.`,
      depth.headings.scenesMissingPrefix,
    );
  }
  const explicitNumbers = scenes
    .filter((s) => s.explicitNumber !== null)
    .map((s) => ({ index: s.index, value: s.explicitNumber as string }));
  const seenNumbers = new Map<string, number[]>();
  for (const entry of explicitNumbers) {
    const list = seenNumbers.get(entry.value) ?? [];
    list.push(entry.index);
    seenNumbers.set(entry.value, list);
  }
  const duplicateScenes = [...seenNumbers.values()]
    .filter((list) => list.length > 1)
    .flat()
    .sort((a, b) => a - b);
  if (duplicateScenes.length > 0) {
    observe(
      "duplicate-scene-numbers",
      "Explicit scene numbers repeat on more than one heading.",
      duplicateScenes,
    );
  }
  const numericSequence = explicitNumbers
    .map((entry) => ({ index: entry.index, value: Number.parseInt(entry.value, 10) }))
    .filter((entry) => Number.isFinite(entry.value));
  const outOfOrder = numericSequence
    .filter((entry, i) => i > 0 && entry.value < numericSequence[i - 1].value)
    .map((entry) => entry.index);
  if (outOfOrder.length > 0) {
    observe(
      "scene-numbers-out-of-order",
      "Explicit scene numbers decrease at these headings.",
      outOfOrder,
    );
  }
  const emptyCueNames = characters.filter((c) => c.emptyCues > 0).map((c) => c.name);
  if (emptyCueNames.length > 0) {
    observe(
      "empty-cues",
      "These speakers have cues with no dialogue or lyrics following.",
      [],
      emptyCueNames,
    );
  }
  if (totals.orphanSpokenBlocks > 0) {
    observe(
      "orphan-dialogue",
      `${totals.orphanSpokenBlocks} dialogue/lyrics block(s) have no preceding character cue.`,
    );
  }
  const singleSceneNames = characters
    .filter((c) => c.sceneCount === 1)
    .map((c) => c.name);
  if (singleSceneNames.length > 0 && scenes.length > 1) {
    observe(
      "single-scene-speakers",
      "These speakers are cued in exactly one scene.",
      [],
      singleSceneNames,
    );
  }
  if (dialogueProfile.dialogueFreeScenes.length > 0 && totals.spokenWords > 0) {
    observe(
      "dialogue-free-scenes",
      `${dialogueProfile.dialogueFreeScenes.length} scene(s) contain no dialogue or lyrics.`,
      dialogueProfile.dialogueFreeScenes,
    );
  }
  if (scenesWithSynopsis > 0 && scenesWithSynopsis < scenes.length) {
    observe(
      "partial-author-synopses",
      `${scenesWithSynopsis} of ${scenes.length} scenes carry an author synopsis; the rest are quoted by excerpt.`,
    );
  }
  if (sourceMaterial.noteCount > 0) {
    observe(
      "notes-present",
      `${sourceMaterial.noteCount} note element(s) are present; notes do not print.`,
    );
  }
  if (sourceMaterial.boneyardCount > 0) {
    observe(
      "boneyard-present",
      `${sourceMaterial.boneyardCount} boneyard element(s) are present; boneyard does not print.`,
    );
  }

  return {
    descriptiveOnly: true,
    header,
    atAGlance: {
      estimatedPages: depth.pages.estimatedPages,
      estimatedPagesLabel: formatEighths(depth.pages.estimatedPages),
      pageRange: {
        lowPages: depth.pages.range.lowPages,
        highPages: depth.pages.range.highPages,
      },
      pageCount: depth.pages.pageCount,
      hasTitlePage: depth.pages.hasTitlePage,
      pageRuleRuntimeMinutes: depth.pages.runtime.pageRuleMinutes,
      componentRuntimeMinutes: depth.pages.runtime.componentMinutes,
      componentRuntimeRangeMinutes: depth.pages.runtime.componentRangeMinutes,
      scenes: scenes.length,
      uniqueLocations: depth.headings.uniqueLocations,
      speakers: totals.speakers,
      cues: totals.cues,
      speeches: totals.speeches,
      spokenWords: totals.spokenWords,
      actionWords: totals.actionWords,
      dialogueShareOfWords: totals.dialogueShareOfWords,
      actCount: depth.acts.actCount,
      hasActSections: depth.acts.hasActSections,
    },
    openingClosing,
    prelude,
    scenes,
    characters,
    structure,
    dialogueProfile,
    sourceMaterial,
    observations,
    method: [
      "Descriptive coverage: counts, shares, positions, and quoted excerpts measured from the script elements; no grade or judgement is attached.",
      `Page figures are the pagination estimate (${depth.pages.linesPerPage} lines/page) with its sensitivity range; runtime uses the 1 page ~= 1 minute rule plus the component model from the depth report.`,
      sourceMaterial.excerptBasis,
      "Character identity groups case-insensitively; action mentions match the speaker's full name in uppercase, literally.",
      ...depth.pages.assumptions,
    ],
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderCoverageOptions {
  /** Scene rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  /** Character rows to print (default all); the remainder is counted. */
  maxCharacters?: number;
  includeSceneBreakdown?: boolean;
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

/** Render the report as a plain Markdown coverage sheet. */
export function renderCoverageReport(
  report: CoverageReport,
  options: RenderCoverageOptions = {},
): string {
  const lines: string[] = [];
  const glance = report.atAGlance;
  lines.push(`# Coverage — ${report.header.title ?? "Untitled"}`);
  if (report.header.authors.length > 0) {
    lines.push(`Written by: ${report.header.authors.join(", ")}`);
  }
  if (report.header.credit) lines.push(`Credit: ${report.header.credit}`);
  if (report.header.draft) lines.push(`Draft: ${report.header.draft}`);
  if (report.header.source) lines.push(`Source: ${report.header.source}`);
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Estimated length: ${glance.estimatedPagesLabel} pages ` +
      `(range ${formatEighths(glance.pageRange.lowPages)}–` +
      `${formatEighths(glance.pageRange.highPages)})` +
      (glance.hasTitlePage ? " + unnumbered title page" : ""),
  );
  lines.push(
    `- Estimated runtime: ~${formatEighths(glance.pageRuleRuntimeMinutes)} min ` +
      `by the page rule; ${glance.componentRuntimeMinutes} min by the component model ` +
      `(${glance.componentRuntimeRangeMinutes.low}–${glance.componentRuntimeRangeMinutes.high})`,
  );
  lines.push(
    `- Scenes: ${glance.scenes} · Locations: ${glance.uniqueLocations} · ` +
      `Speakers: ${glance.speakers} · Acts: ${glance.hasActSections ? glance.actCount : "none marked"}`,
  );
  lines.push(
    `- Words: ${glance.spokenWords} spoken / ${glance.actionWords} action ` +
      `(${percent(glance.dialogueShareOfWords)} dialogue share)`,
  );
  if (report.openingClosing.firstSpokenLine) {
    const first = report.openingClosing.firstSpokenLine;
    lines.push(`- First spoken line (${first.speaker}): "${first.excerpt}"`);
  }
  if (report.openingClosing.lastSpokenLine) {
    const last = report.openingClosing.lastSpokenLine;
    lines.push(`- Last spoken line (${last.speaker}): "${last.excerpt}"`);
  }
  if (report.openingClosing.closingMarker) {
    lines.push(`- Closing marker: ${report.openingClosing.closingMarker}`);
  }

  lines.push("");
  lines.push("## Characters");
  if (report.characters.length === 0) {
    lines.push("No character cues in the script.");
  } else {
    lines.push("| # | Character | Cues | Spoken words | Share | Scenes | First–last |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | --- |");
    const shown = capped(report.characters, options.maxCharacters);
    for (const character of shown) {
      const span = character.firstScene === null
        ? "—"
        : character.firstScene === character.lastScene
          ? `${character.firstScene}`
          : `${character.firstScene}–${character.lastScene}`;
      lines.push(
        `| ${character.rank} | ${cell(character.name)} | ${character.cues} | ` +
          `${character.spokenWords} | ${percent(character.shareOfSpokenWords)} | ` +
          `${character.sceneCount} | ${span} |`,
      );
    }
    if (shown.length < report.characters.length) {
      lines.push(`…and ${report.characters.length - shown.length} more speaker(s).`);
    }
  }

  lines.push("");
  lines.push("## Structure");
  for (const segment of report.structure.segments) {
    lines.push(
      `- ${segment.label}: scenes ${segment.sceneIndexes[0] ?? "—"}` +
        `${segment.sceneCount > 1 ? `–${segment.sceneIndexes[segment.sceneIndexes.length - 1]}` : ""}, ` +
        `${formatEighths(segment.estimatedPages)} pages ` +
        `(${percent(segment.shareOfPages)} of the script), ` +
        `starting at ${percent(segment.startFraction)}`,
    );
  }
  if (report.structure.longestScene) {
    const longest = report.structure.longestScene;
    lines.push(
      `- Longest scene: ${longest.index} (${longest.heading}), ` +
        `${formatEighths(longest.lengthPages)} pages`,
    );
  }
  const locationLine = report.structure.locations
    .slice(0, 5)
    .map((loc) => `${loc.location} ×${loc.sceneCount}`)
    .join(", ");
  if (locationLine) lines.push(`- Most-used locations: ${locationLine}`);
  const dayNight = report.structure.byDayNight
    .map((entry) => `${entry.value} ×${entry.count}`)
    .join(", ");
  if (dayNight) lines.push(`- Day/night: ${dayNight}`);

  if (options.includeSceneBreakdown !== false) {
    lines.push("");
    lines.push("## Scene breakdown");
    if (report.prelude) {
      lines.push(
        `- Before scene 1: ${report.prelude.actionWords} action words` +
          (report.prelude.speakers.length > 0
            ? `, speakers ${report.prelude.speakers.join(", ")}`
            : ""),
      );
    }
    const shownScenes = capped(report.scenes, options.maxScenes);
    for (const scene of shownScenes) {
      const who = scene.characters.map((c) => c.name).join(", ");
      lines.push(
        `${scene.index}. ${scene.canonicalHeading} — p. ${formatEighths(scene.pageEstimate)}, ` +
          `${scene.lengthLabel}${who ? ` · ${who}` : ""}`,
      );
      for (const synopsis of scene.authorSynopses) {
        lines.push(`   Synopsis (author): ${synopsis}`);
      }
      if (scene.authorSynopses.length === 0 && scene.firstActionExcerpt) {
        lines.push(`   Opens (excerpt): ${scene.firstActionExcerpt}`);
      }
    }
    if (shownScenes.length < report.scenes.length) {
      lines.push(`…and ${report.scenes.length - shownScenes.length} more scene(s).`);
    }
    if (report.scenes.length === 0) lines.push("No scenes in the script.");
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
      lines.push(`- ${observation.message}${where}${who}`);
    }
  }

  lines.push("");
  lines.push("## Method");
  for (const note of report.method) lines.push(`- ${note}`);
  return `${lines.join("\n")}\n`;
}
