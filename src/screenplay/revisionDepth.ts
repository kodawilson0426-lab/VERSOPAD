// VersoPad screenplay revision depth (wave 17 / lane 5) — a descriptive
// analysis of the revision-color layer (./revisions) as it sits on the
// script: which colors and drafts are present, where the tagged
// material falls (scenes, prelude, pages, speakers, element types),
// how it clusters into runs, and where the layer and the script
// disagree (orphan tags past the end of the script, a tag whose color
// is not the color its draft number implies, draft numbers with gaps).
//
// revisions.ts answers "what is tagged what"; this module answers
// "what does the tagging look like as a whole" — the shape of a
// rewrite pass, stated as counts and groupings. Descriptive only: no
// score, grade, or advice, and nothing here retags, re-anchors, or
// rewrites anything. Tags anchor to element indexes (the known limit
// documented in revisions.ts); a tag pointing outside the element
// list is reported as an orphan, never silently dropped or moved.
// Pure functions, no deps, no mutation of the script or the layer.

import {
  extractScenes,
  formattedLineCount,
  isActSection,
  paginateScript,
} from "./fountain";
import type {
  PaginationOptions,
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";
import {
  REVISION_COLORS,
  revisionColorForDraft,
  revisionColorInfo,
  revisionLabelForDraft,
} from "./revisions";
import type {
  RevisionColor,
  RevisionLayer,
  RevisionTag,
} from "./revisions";

export interface RevisionDepthOptions extends PaginationOptions {
  /** Draft number the writer is currently on, when known. Tags from
   *  later drafts and the current draft's expected color are read
   *  against it. When omitted, the highest draft number present in
   *  the layer is inferred (and labelled as inferred). */
  currentDraft?: number;
  /** Tagged share of a scene's elements at/above which the scene is
   *  listed as heavily revised (default 0.5, clamped 0.05..1).
   *  Descriptive label only. */
  heavilyRevisedSceneShare?: number;
  /** Consecutive tagged elements at/above which a run is listed as
   *  a long tagged run (default 5, clamped 2..100). */
  longTaggedRun?: number;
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

/** Herfindahl concentration of part shares (0..1); 0 when no parts. */
function concentration(parts: readonly number[]): number {
  const total = parts.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  return round(parts.reduce((sum, part) => sum + (part / total) ** 2, 0), 4);
}

/** Text as printed/spoken: inline notes and emphasis markers removed. */
function cleanText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/[‘’]/g, "'");
}

function countWords(text: string): number {
  return cleanText(text).toLowerCase()
    .match(/[a-z0-9]+(?:'[a-z]+)?/g)?.length ?? 0;
}

const PRINTING_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics",
]);

const ELEMENT_TYPE_ORDER: readonly ScreenplayElementType[] = [
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics", "note", "section", "synopsis",
  "page_break", "boneyard",
];

function speakerKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toUpperCase();
}

function previewText(text: string): string {
  const flat = cleanText(text).replace(/\s+/g, " ").trim();
  return flat.length > 80 ? `${flat.slice(0, 79)}…` : flat;
}

// ---------------------------------------------------------------------------
// Tag/draft agreement
// ---------------------------------------------------------------------------

/**
 * Whether a tag's color is the color its draft number implies
 * (draft 1 = blue, draft 10 = double blue, ...). Null when the tag
 * carries no draft number, so there is nothing to agree with.
 */
export function revisionTagMatchesDraft(tag: RevisionTag): boolean | null {
  if (tag.draft === undefined || !Number.isFinite(tag.draft)) return null;
  return tag.color === revisionColorForDraft(tag.draft);
}

/**
 * Highest draft number among tags that land inside a script of
 * `elementCount` elements (all tags when the count is omitted), or
 * null when no tag carries a draft number.
 */
export function inferCurrentDraft(
  layer: RevisionLayer,
  elementCount?: number,
): number | null {
  let highest: number | null = null;
  for (const [index, tag] of layer) {
    if (!Number.isInteger(index) || index < 0) continue;
    if (elementCount !== undefined && index >= elementCount) continue;
    if (tag.draft === undefined || !Number.isFinite(tag.draft)) continue;
    const draft = Math.floor(tag.draft);
    if (highest === null || draft > highest) highest = draft;
  }
  return highest;
}

// ---------------------------------------------------------------------------
// Report shape
// ---------------------------------------------------------------------------

export interface RevisionColorCount {
  color: RevisionColor;
  label: string;
  count: number;
}

export interface RevisionDepthSummary {
  elements: number;
  tagged: number;
  untagged: number;
  /** tagged / elements. */
  taggedShare: number;
  /** Tags pointing outside the element list (excluded everywhere else). */
  orphanTags: number;
  orphanIndexes: number[];
  printingElements: number;
  taggedPrinting: number;
  taggedNonPrinting: number;
  totalWords: number;
  taggedWords: number;
  taggedWordShare: number;
  totalFormattedLines: number;
  taggedFormattedLines: number;
  taggedLineShare: number;
  estimatedPages: number;
  /** Distinct estimated pages carrying at least one tagged element. */
  pagesTouched: number;
  touchedPages: number[];
  colorsPresent: RevisionColor[];
  colorsAbsent: RevisionColor[];
  colorCount: number;
  /** Herfindahl concentration of tagged-element shares by color. */
  colorConcentration: number;
  /** Draft numbers present, ascending (unspecified tags excluded). */
  draftsPresent: number[];
  draftCount: number;
  unspecifiedDraftTags: number;
  /** Draft numbers between the lowest and highest present that no
   *  tag carries. */
  draftGaps: number[];
  earliestDraft: number | null;
  latestDraft: number | null;
  currentDraft: number | null;
  currentDraftSource: "option" | "inferred-max-draft" | null;
  /** Color the current draft implies; null without a current draft. */
  currentColor: RevisionColor | null;
  currentColorLabel: string | null;
  tagsInCurrentColor: number;
  tagsInCurrentDraft: number;
  tagsBeforeCurrentDraft: number;
  tagsAfterCurrentDraft: number;
  /** Tags whose color disagrees with their draft number. */
  colorDraftMismatches: number;
  scenes: number;
  scenesTouched: number;
  scenesUntouched: number[];
  scenesFullyTagged: number[];
  heavilyRevisedScenes: number[];
  heavilyRevisedSceneShare: number;
  multiColorScenes: number[];
  headingTaggedScenes: number[];
  preludeElements: number;
  preludeTagged: number;
  meanSceneTaggedShare: number | null;
  medianSceneTaggedShare: number | null;
  /** Herfindahl concentration of per-scene tagged counts. */
  sceneConcentration: number;
  taggedRuns: number;
  longestTaggedRun: number;
  longTaggedRunThreshold: number;
  longTaggedRuns: number;
  untaggedStretches: number;
  longestUntaggedStretch: number;
  notesPresent: number;
  distinctNotes: number;
  speakers: number;
  speakersWithTaggedMaterial: number;
  /** Dialogue/lyrics with no cue above them (attributed to nobody). */
  unattributedSpokenElements: number;
  unattributedTaggedSpokenElements: number;
}

export interface RevisionColorRow {
  color: RevisionColor;
  label: string;
  swatch: string;
  /** Position in the draft-color order (0 = white original). */
  order: number;
  count: number;
  shareOfElements: number;
  shareOfTagged: number;
  words: number;
  shareOfTaggedWords: number;
  formattedLines: number;
  elementTypes: Array<{ type: ScreenplayElementType; count: number }>;
  /** 1-based scenes carrying this color, ascending. */
  scenes: number[];
  sceneCount: number;
  preludeCount: number;
  firstElementIndex: number;
  lastElementIndex: number;
  firstScene: number | null;
  lastScene: number | null;
  /** Draft numbers carried by tags of this color, ascending. */
  drafts: number[];
  unspecifiedDraftTags: number;
  /** Tags of this color whose draft implies a different color. */
  mismatchedDraftTags: number;
  notes: number;
  /** Maximal consecutive runs of this color alone. */
  runs: number;
  longestRun: number;
}

export interface RevisionDraftRow {
  /** Draft number, or null for tags carrying none. */
  draft: number | null;
  /** "Blue", "Double Pink", ..., or "Unspecified". */
  label: string;
  /** Color this draft implies; null when unspecified. */
  expectedColor: RevisionColor | null;
  count: number;
  shareOfTagged: number;
  words: number;
  formattedLines: number;
  colors: RevisionColorCount[];
  /** Tags agreeing / disagreeing with the expected color. */
  matchingColorTags: number;
  mismatchedColorTags: number;
  scenes: number[];
  sceneCount: number;
  preludeCount: number;
  firstElementIndex: number;
  lastElementIndex: number;
  notes: number;
  isCurrentDraft: boolean;
}

export interface RevisionElementTypeRow {
  type: ScreenplayElementType;
  prints: boolean;
  total: number;
  tagged: number;
  untagged: number;
  /** tagged / total for this type. */
  taggedShare: number;
  shareOfTagged: number;
  words: number;
  taggedWords: number;
  colors: RevisionColorCount[];
}

export interface RevisionSceneRow {
  /** 1-based position in the script. */
  index: number;
  number: string;
  heading: string;
  elementIndex: number;
  elementRange: { start: number; endExclusive: number };
  pageEstimate: number;
  lengthPages: number;
  actLabel: string | null;
  totalElements: number;
  tagged: number;
  untagged: number;
  taggedShare: number;
  headingTagged: boolean;
  fullyTagged: boolean;
  untouched: boolean;
  heavilyRevised: boolean;
  colors: Array<RevisionColorCount & { shareOfSceneTagged: number }>;
  /** Most-used color here (ties: earlier in draft order); null if none. */
  dominantColor: RevisionColor | null;
  drafts: number[];
  unspecifiedDraftTags: number;
  words: number;
  taggedWords: number;
  formattedLines: number;
  taggedFormattedLines: number;
  /** Cued speakers in the scene, first-cue order. */
  speakers: string[];
  /** Speakers with a tagged cue or tagged spoken element here. */
  taggedSpeakers: string[];
  notes: number;
}

export interface RevisionPreludeRow {
  elementRange: { start: number; endExclusive: number };
  totalElements: number;
  tagged: number;
  taggedShare: number;
  colors: RevisionColorCount[];
  drafts: number[];
  unspecifiedDraftTags: number;
  words: number;
  taggedWords: number;
}

export interface RevisionTaggedRun {
  startElementIndex: number;
  endElementIndex: number;
  length: number;
  colors: RevisionColorCount[];
  drafts: number[];
  unspecifiedDraftTags: number;
  /** 1-based scenes the run touches, ascending. */
  scenes: number[];
  includesPrelude: boolean;
  elementTypes: Array<{ type: ScreenplayElementType; count: number }>;
  words: number;
  formattedLines: number;
  /** First element's text, flattened and truncated; a locating aid. */
  preview: string;
  long: boolean;
}

export interface RevisionUntaggedStretch {
  startElementIndex: number;
  endElementIndex: number;
  length: number;
  scenes: number[];
  includesPrelude: boolean;
}

export interface RevisionCharacterRow {
  name: string;
  cues: number;
  taggedCues: number;
  spokenElements: number;
  taggedSpokenElements: number;
  spokenWords: number;
  taggedSpokenWords: number;
  taggedSpokenWordShare: number;
  parentheticals: number;
  taggedParentheticals: number;
  /** Any tagged cue/spoken/parenthetical element for this speaker. */
  taggedElements: number;
  colors: RevisionColorCount[];
  /** Scenes where this speaker has tagged material. */
  taggedScenes: number[];
  firstTaggedElementIndex: number | null;
  lastTaggedElementIndex: number | null;
}

export interface RevisionColorTransition {
  from: RevisionColor;
  to: RevisionColor;
  /** Adjacent element pairs, both tagged, making this step. */
  count: number;
  /** Element index landed on, per occurrence. */
  landingElementIndexes: number[];
}

export interface RevisionNoteEntry {
  elementIndex: number;
  sceneIndex: number | null;
  color: RevisionColor;
  draft: number | null;
  note: string;
}

export type RevisionObservationCode =
  | "no-elements"
  | "no-tags"
  | "all-tagged"
  | "orphan-tags"
  | "white-tags"
  | "color-draft-mismatch"
  | "unspecified-draft-tags"
  | "draft-gaps"
  | "future-draft-tags"
  | "current-color-absent"
  | "untouched-scenes"
  | "fully-tagged-scenes"
  | "heavily-revised-scenes"
  | "multi-color-scenes"
  | "heading-tagged-scenes"
  | "prelude-tags"
  | "non-printing-tags"
  | "long-tagged-runs"
  | "notes-present";

export interface RevisionObservation {
  code: RevisionObservationCode;
  /** Neutral statement of what was measured; no advice attached. */
  message: string;
  elementIndexes: number[];
  sceneIndexes: number[];
  colors: RevisionColor[];
  drafts: number[];
}

export interface RevisionDepthReport {
  /** Always true: this report describes; it does not judge. */
  descriptiveOnly: true;
  summary: RevisionDepthSummary;
  /** Colors present, in draft order. */
  byColor: RevisionColorRow[];
  /** Drafts ascending, unspecified last. */
  byDraft: RevisionDraftRow[];
  /** Every element type, canonical order. */
  byElementType: RevisionElementTypeRow[];
  scenes: RevisionSceneRow[];
  prelude: RevisionPreludeRow | null;
  taggedRuns: RevisionTaggedRun[];
  untaggedStretches: RevisionUntaggedStretch[];
  /** Speakers by tagged spoken words, then tagged elements, then name. */
  characters: RevisionCharacterRow[];
  colorTransitions: RevisionColorTransition[];
  notes: RevisionNoteEntry[];
  observations: RevisionObservation[];
  /** How the figures were derived, travelling with the report. */
  method: string[];
}

// ---------------------------------------------------------------------------
// Main report
// ---------------------------------------------------------------------------

interface TaggedElement {
  index: number;
  tag: RevisionTag;
  type: ScreenplayElementType;
  sceneIndex: number | null;
  words: number;
  formattedLines: number;
}

export function buildRevisionDepthReport(
  script: ScreenplayScript,
  layer: RevisionLayer,
  options: RevisionDepthOptions = {},
): RevisionDepthReport {
  const elements = script.elements;
  const heavilyRevisedSceneShare = round(
    options.heavilyRevisedSceneShare !== undefined &&
    Number.isFinite(options.heavilyRevisedSceneShare)
      ? Math.min(1, Math.max(0.05, options.heavilyRevisedSceneShare))
      : 0.5,
    4,
  );
  const longTaggedRunThreshold = Math.round(
    options.longTaggedRun !== undefined &&
    Number.isFinite(options.longTaggedRun)
      ? Math.min(100, Math.max(2, options.longTaggedRun))
      : 5,
  );

  const sceneInfos = extractScenes(script, options);
  const pagination = paginateScript(script, options);

  // Scene membership per element (heading belongs to its scene).
  const sceneOf: Array<number | null> = elements.map(() => null);
  sceneInfos.forEach((info, position) => {
    const end = sceneInfos[position + 1]?.elementIndex ?? elements.length;
    for (let i = info.elementIndex; i < end; i += 1) sceneOf[i] = info.index;
  });
  const firstHeading = sceneInfos[0]?.elementIndex ?? elements.length;

  const actLabelAt = (headingIndex: number): string | null => {
    let label: string | null = null;
    for (let i = 0; i < headingIndex; i += 1) {
      if (isActSection(elements[i])) label = elements[i].text.trim();
    }
    return label;
  };

  // Valid tags, in element order; orphans kept aside, never dropped.
  const orphanIndexes: number[] = [];
  const taggedByIndex = new Map<number, TaggedElement>();
  for (const [index, tag] of layer) {
    if (!Number.isInteger(index) || index < 0 || index >= elements.length) {
      orphanIndexes.push(index);
      continue;
    }
    taggedByIndex.set(index, {
      index,
      tag,
      type: elements[index].type,
      sceneIndex: sceneOf[index],
      words: countWords(elements[index].text),
      formattedLines: formattedLineCount(elements[index]),
    });
  }
  orphanIndexes.sort((a, b) => a - b);
  const tagged = [...taggedByIndex.values()].sort((a, b) => a.index - b.index);

  const elementWords = elements.map((element) => countWords(element.text));
  const elementLines = elements.map((element) => formattedLineCount(element));
  const totalWords = elementWords.reduce((a, b) => a + b, 0);
  const totalFormattedLines = elementLines.reduce((a, b) => a + b, 0);
  const taggedWords = tagged.reduce((sum, item) => sum + item.words, 0);
  const taggedFormattedLines =
    tagged.reduce((sum, item) => sum + item.formattedLines, 0);

  // Current draft: caller's word, else the highest draft present.
  let currentDraft: number | null = null;
  let currentDraftSource: RevisionDepthSummary["currentDraftSource"] = null;
  if (
    options.currentDraft !== undefined &&
    Number.isFinite(options.currentDraft) &&
    options.currentDraft >= 0
  ) {
    currentDraft = Math.floor(options.currentDraft);
    currentDraftSource = "option";
  } else {
    currentDraft = inferCurrentDraft(layer, elements.length);
    if (currentDraft !== null) currentDraftSource = "inferred-max-draft";
  }
  const currentColor = currentDraft === null
    ? null
    : revisionColorForDraft(currentDraft);

  const draftsOf = (items: readonly TaggedElement[]): number[] =>
    [...new Set(
      items
        .map((item) => item.tag.draft)
        .filter((draft): draft is number =>
          draft !== undefined && Number.isFinite(draft))
        .map((draft) => Math.floor(draft)),
    )].sort((a, b) => a - b);
  const unspecifiedOf = (items: readonly TaggedElement[]): number =>
    items.filter(
      (item) => item.tag.draft === undefined || !Number.isFinite(item.tag.draft),
    ).length;
  const colorCountsOf = (
    items: readonly TaggedElement[],
  ): RevisionColorCount[] =>
    REVISION_COLORS
      .map((info) => ({
        color: info.id,
        label: info.label,
        count: items.filter((item) => item.tag.color === info.id).length,
      }))
      .filter((entry) => entry.count > 0);
  const scenesOf = (items: readonly TaggedElement[]): number[] =>
    [...new Set(
      items
        .map((item) => item.sceneIndex)
        .filter((scene): scene is number => scene !== null),
    )].sort((a, b) => a - b);
  const typeCountsOf = (
    items: readonly TaggedElement[],
  ): Array<{ type: ScreenplayElementType; count: number }> =>
    ELEMENT_TYPE_ORDER
      .map((type) => ({
        type,
        count: items.filter((item) => item.type === type).length,
      }))
      .filter((entry) => entry.count > 0);

  // --- Speaker scan (cue attribution for the character lens) ------------
  interface CharacterInternal {
    name: string;
    cues: number;
    taggedCues: number;
    spokenElements: number;
    taggedSpokenElements: number;
    spokenWords: number;
    taggedSpokenWords: number;
    parentheticals: number;
    taggedParentheticals: number;
    taggedItems: TaggedElement[];
  }
  const characterInternals = new Map<string, CharacterInternal>();
  let unattributedSpokenElements = 0;
  let unattributedTaggedSpokenElements = 0;
  const sceneSpeakers = new Map<number, string[]>();
  const sceneTaggedSpeakers = new Map<number, string[]>();
  {
    let current: CharacterInternal | null = null;
    elements.forEach((element, index) => {
      const sceneIndex = sceneOf[index];
      const isTagged = taggedByIndex.has(index);
      const noteSpeaker = (
        map: Map<number, string[]>,
        name: string,
      ) => {
        if (sceneIndex === null) return;
        const list = map.get(sceneIndex) ?? [];
        if (!list.includes(name)) list.push(name);
        map.set(sceneIndex, list);
      };
      if (element.type === "character") {
        const key = speakerKey(element.text);
        let internal = characterInternals.get(key);
        if (!internal) {
          internal = {
            name: element.text.trim().replace(/\s+/g, " "),
            cues: 0, taggedCues: 0,
            spokenElements: 0, taggedSpokenElements: 0,
            spokenWords: 0, taggedSpokenWords: 0,
            parentheticals: 0, taggedParentheticals: 0,
            taggedItems: [],
          };
          characterInternals.set(key, internal);
        }
        internal.cues += 1;
        noteSpeaker(sceneSpeakers, internal.name);
        if (isTagged) {
          internal.taggedCues += 1;
          internal.taggedItems.push(taggedByIndex.get(index) as TaggedElement);
          noteSpeaker(sceneTaggedSpeakers, internal.name);
        }
        current = internal;
      } else if (element.type === "dialogue" || element.type === "lyrics") {
        if (current === null) {
          unattributedSpokenElements += 1;
          if (isTagged) unattributedTaggedSpokenElements += 1;
        } else {
          current.spokenElements += 1;
          current.spokenWords += elementWords[index];
          if (isTagged) {
            current.taggedSpokenElements += 1;
            current.taggedSpokenWords += elementWords[index];
            current.taggedItems.push(
              taggedByIndex.get(index) as TaggedElement);
            noteSpeaker(sceneTaggedSpeakers, current.name);
          }
        }
      } else if (element.type === "parenthetical") {
        if (current !== null) {
          current.parentheticals += 1;
          if (isTagged) {
            current.taggedParentheticals += 1;
            current.taggedItems.push(
              taggedByIndex.get(index) as TaggedElement);
          }
        }
      } else if (
        element.type !== "note" && element.type !== "boneyard"
      ) {
        current = null;
      }
    });
  }
  const characters: RevisionCharacterRow[] = [...characterInternals.values()]
    .map((internal) => ({
      name: internal.name,
      cues: internal.cues,
      taggedCues: internal.taggedCues,
      spokenElements: internal.spokenElements,
      taggedSpokenElements: internal.taggedSpokenElements,
      spokenWords: internal.spokenWords,
      taggedSpokenWords: internal.taggedSpokenWords,
      taggedSpokenWordShare: share(
        internal.taggedSpokenWords, internal.spokenWords),
      parentheticals: internal.parentheticals,
      taggedParentheticals: internal.taggedParentheticals,
      taggedElements: internal.taggedItems.length,
      colors: colorCountsOf(internal.taggedItems),
      taggedScenes: scenesOf(internal.taggedItems),
      firstTaggedElementIndex: internal.taggedItems.length > 0
        ? Math.min(...internal.taggedItems.map((item) => item.index))
        : null,
      lastTaggedElementIndex: internal.taggedItems.length > 0
        ? Math.max(...internal.taggedItems.map((item) => item.index))
        : null,
    }))
    .sort((a, b) =>
      b.taggedSpokenWords - a.taggedSpokenWords ||
      b.taggedElements - a.taggedElements ||
      a.name.localeCompare(b.name));

  // --- By color ---------------------------------------------------------
  const byColor: RevisionColorRow[] = REVISION_COLORS
    .map((info, order) => {
      const items = tagged.filter((item) => item.tag.color === info.id);
      if (items.length === 0) return null;
      // Maximal consecutive runs of this color alone.
      let runs = 1;
      let longestRun = 1;
      let currentRun = 1;
      for (let i = 1; i < items.length; i += 1) {
        if (items[i].index === items[i - 1].index + 1) {
          currentRun += 1;
          longestRun = Math.max(longestRun, currentRun);
        } else {
          runs += 1;
          currentRun = 1;
        }
      }
      const scenes = scenesOf(items);
      const words = items.reduce((sum, item) => sum + item.words, 0);
      const row: RevisionColorRow = {
        color: info.id,
        label: info.label,
        swatch: info.swatch,
        order,
        count: items.length,
        shareOfElements: share(items.length, elements.length),
        shareOfTagged: share(items.length, tagged.length),
        words,
        shareOfTaggedWords: share(words, taggedWords),
        formattedLines:
          items.reduce((sum, item) => sum + item.formattedLines, 0),
        elementTypes: typeCountsOf(items),
        scenes,
        sceneCount: scenes.length,
        preludeCount: items.filter((item) => item.sceneIndex === null).length,
        firstElementIndex: items[0].index,
        lastElementIndex: items[items.length - 1].index,
        firstScene: scenes[0] ?? null,
        lastScene: scenes[scenes.length - 1] ?? null,
        drafts: draftsOf(items),
        unspecifiedDraftTags: unspecifiedOf(items),
        mismatchedDraftTags:
          items.filter((item) => revisionTagMatchesDraft(item.tag) === false)
            .length,
        notes: items.filter((item) => item.tag.note !== undefined).length,
        runs,
        longestRun,
      };
      return row;
    })
    .filter((row): row is RevisionColorRow => row !== null);

  // --- By draft ---------------------------------------------------------
  const draftGroups = new Map<number | null, TaggedElement[]>();
  for (const item of tagged) {
    const draft = item.tag.draft !== undefined &&
        Number.isFinite(item.tag.draft)
      ? Math.floor(item.tag.draft)
      : null;
    const list = draftGroups.get(draft) ?? [];
    list.push(item);
    draftGroups.set(draft, list);
  }
  const byDraft: RevisionDraftRow[] = [...draftGroups.entries()]
    .sort((a, b) => {
      if (a[0] === null) return 1;
      if (b[0] === null) return -1;
      return a[0] - b[0];
    })
    .map(([draft, items]) => {
      const scenes = scenesOf(items);
      return {
        draft,
        label: draft === null ? "Unspecified" : revisionLabelForDraft(draft),
        expectedColor: draft === null ? null : revisionColorForDraft(draft),
        count: items.length,
        shareOfTagged: share(items.length, tagged.length),
        words: items.reduce((sum, item) => sum + item.words, 0),
        formattedLines:
          items.reduce((sum, item) => sum + item.formattedLines, 0),
        colors: colorCountsOf(items),
        matchingColorTags:
          items.filter((item) => revisionTagMatchesDraft(item.tag) === true)
            .length,
        mismatchedColorTags:
          items.filter((item) => revisionTagMatchesDraft(item.tag) === false)
            .length,
        scenes,
        sceneCount: scenes.length,
        preludeCount: items.filter((item) => item.sceneIndex === null).length,
        firstElementIndex: items[0].index,
        lastElementIndex: items[items.length - 1].index,
        notes: items.filter((item) => item.tag.note !== undefined).length,
        isCurrentDraft: draft !== null && draft === currentDraft,
      };
    });

  // --- By element type ----------------------------------------------------
  const byElementType: RevisionElementTypeRow[] = ELEMENT_TYPE_ORDER.map(
    (type) => {
      const indexes = elements
        .map((element, index) => (element.type === type ? index : -1))
        .filter((index) => index >= 0);
      const items = tagged.filter((item) => item.type === type);
      return {
        type,
        prints: PRINTING_TYPES.has(type),
        total: indexes.length,
        tagged: items.length,
        untagged: indexes.length - items.length,
        taggedShare: share(items.length, indexes.length),
        shareOfTagged: share(items.length, tagged.length),
        words: indexes.reduce((sum, index) => sum + elementWords[index], 0),
        taggedWords: items.reduce((sum, item) => sum + item.words, 0),
        colors: colorCountsOf(items),
      };
    },
  );

  // --- Scenes and prelude -------------------------------------------------
  const scenes: RevisionSceneRow[] = sceneInfos.map((info, position) => {
    const endExclusive =
      sceneInfos[position + 1]?.elementIndex ?? elements.length;
    const items = tagged.filter((item) => item.sceneIndex === info.index);
    const totalElements = endExclusive - info.elementIndex;
    const taggedShare = share(items.length, totalElements);
    const colors = colorCountsOf(items).map((entry) => ({
      ...entry,
      shareOfSceneTagged: share(entry.count, items.length),
    }));
    const dominant = [...colors].sort((a, b) =>
      b.count - a.count ||
      REVISION_COLORS.findIndex((c) => c.id === a.color) -
        REVISION_COLORS.findIndex((c) => c.id === b.color))[0];
    let words = 0;
    let formattedLines = 0;
    for (let i = info.elementIndex; i < endExclusive; i += 1) {
      words += elementWords[i];
      formattedLines += elementLines[i];
    }
    return {
      index: info.index,
      number: info.number,
      heading: info.heading,
      elementIndex: info.elementIndex,
      elementRange: { start: info.elementIndex, endExclusive },
      pageEstimate: info.pageEstimate,
      lengthPages: info.lengthPages,
      actLabel: actLabelAt(info.elementIndex),
      totalElements,
      tagged: items.length,
      untagged: totalElements - items.length,
      taggedShare,
      headingTagged: taggedByIndex.has(info.elementIndex),
      fullyTagged: totalElements > 0 && items.length === totalElements,
      untouched: items.length === 0,
      heavilyRevised: items.length > 0 &&
        taggedShare >= heavilyRevisedSceneShare,
      colors,
      dominantColor: dominant?.color ?? null,
      drafts: draftsOf(items),
      unspecifiedDraftTags: unspecifiedOf(items),
      words,
      taggedWords: items.reduce((sum, item) => sum + item.words, 0),
      formattedLines,
      taggedFormattedLines:
        items.reduce((sum, item) => sum + item.formattedLines, 0),
      speakers: sceneSpeakers.get(info.index) ?? [],
      taggedSpeakers: sceneTaggedSpeakers.get(info.index) ?? [],
      notes: items.filter((item) => item.tag.note !== undefined).length,
    };
  });

  let prelude: RevisionPreludeRow | null = null;
  if (firstHeading > 0) {
    const items = tagged.filter((item) => item.sceneIndex === null);
    let words = 0;
    for (let i = 0; i < firstHeading; i += 1) words += elementWords[i];
    prelude = {
      elementRange: { start: 0, endExclusive: firstHeading },
      totalElements: firstHeading,
      tagged: items.length,
      taggedShare: share(items.length, firstHeading),
      colors: colorCountsOf(items),
      drafts: draftsOf(items),
      unspecifiedDraftTags: unspecifiedOf(items),
      words,
      taggedWords: items.reduce((sum, item) => sum + item.words, 0),
    };
  }

  // --- Runs and stretches -------------------------------------------------
  const taggedRuns: RevisionTaggedRun[] = [];
  const untaggedStretches: RevisionUntaggedStretch[] = [];
  {
    let i = 0;
    while (i < elements.length) {
      const isTagged = taggedByIndex.has(i);
      let j = i;
      while (j + 1 < elements.length &&
        taggedByIndex.has(j + 1) === isTagged) {
        j += 1;
      }
      const rangeScenes = [...new Set(
        Array.from({ length: j - i + 1 }, (_, k) => sceneOf[i + k])
          .filter((scene): scene is number => scene !== null),
      )].sort((a, b) => a - b);
      const includesPrelude = sceneOf[i] === null;
      if (isTagged) {
        const items = Array.from(
          { length: j - i + 1 },
          (_, k) => taggedByIndex.get(i + k) as TaggedElement,
        );
        taggedRuns.push({
          startElementIndex: i,
          endElementIndex: j,
          length: j - i + 1,
          colors: colorCountsOf(items),
          drafts: draftsOf(items),
          unspecifiedDraftTags: unspecifiedOf(items),
          scenes: rangeScenes,
          includesPrelude,
          elementTypes: typeCountsOf(items),
          words: items.reduce((sum, item) => sum + item.words, 0),
          formattedLines:
            items.reduce((sum, item) => sum + item.formattedLines, 0),
          preview: previewText(elements[i].text),
          long: j - i + 1 >= longTaggedRunThreshold,
        });
      } else {
        untaggedStretches.push({
          startElementIndex: i,
          endElementIndex: j,
          length: j - i + 1,
          scenes: rangeScenes,
          includesPrelude,
        });
      }
      i = j + 1;
    }
  }

  // --- Adjacent color transitions -----------------------------------------
  const transitionMap = new Map<string, RevisionColorTransition>();
  for (let i = 1; i < elements.length; i += 1) {
    const from = taggedByIndex.get(i - 1);
    const to = taggedByIndex.get(i);
    if (!from || !to) continue;
    const id = `${from.tag.color} ${to.tag.color}`;
    let transition = transitionMap.get(id);
    if (!transition) {
      transition = {
        from: from.tag.color, to: to.tag.color,
        count: 0, landingElementIndexes: [],
      };
      transitionMap.set(id, transition);
    }
    transition.count += 1;
    transition.landingElementIndexes.push(i);
  }
  const colorTransitions = [...transitionMap.values()].sort((a, b) =>
    b.count - a.count ||
    REVISION_COLORS.findIndex((c) => c.id === a.from) -
      REVISION_COLORS.findIndex((c) => c.id === b.from) ||
    REVISION_COLORS.findIndex((c) => c.id === a.to) -
      REVISION_COLORS.findIndex((c) => c.id === b.to));

  // --- Notes ----------------------------------------------------------------
  const notes: RevisionNoteEntry[] = tagged
    .filter((item) => item.tag.note !== undefined)
    .map((item) => ({
      elementIndex: item.index,
      sceneIndex: item.sceneIndex,
      color: item.tag.color,
      draft: item.tag.draft !== undefined && Number.isFinite(item.tag.draft)
        ? Math.floor(item.tag.draft)
        : null,
      note: item.tag.note as string,
    }));

  // --- Summary ---------------------------------------------------------------
  const draftsPresent = draftsOf(tagged);
  const draftGaps: number[] = [];
  if (draftsPresent.length > 1) {
    const present = new Set(draftsPresent);
    for (let draft = draftsPresent[0]; draft <= draftsPresent[draftsPresent.length - 1]; draft += 1) {
      if (!present.has(draft)) draftGaps.push(draft);
    }
  }
  const touchedPages = [...new Set(
    tagged
      .filter((item) => item.formattedLines > 0)
      .map((item) => pagination.placements[item.index]?.page)
      .filter((page): page is number => page !== undefined),
  )].sort((a, b) => a - b);
  const sceneTaggedShares = scenes.map((scene) => scene.taggedShare);
  const summary: RevisionDepthSummary = {
    elements: elements.length,
    tagged: tagged.length,
    untagged: elements.length - tagged.length,
    taggedShare: share(tagged.length, elements.length),
    orphanTags: orphanIndexes.length,
    orphanIndexes,
    printingElements:
      elements.filter((element) => PRINTING_TYPES.has(element.type)).length,
    taggedPrinting:
      tagged.filter((item) => PRINTING_TYPES.has(item.type)).length,
    taggedNonPrinting:
      tagged.filter((item) => !PRINTING_TYPES.has(item.type)).length,
    totalWords,
    taggedWords,
    taggedWordShare: share(taggedWords, totalWords),
    totalFormattedLines,
    taggedFormattedLines,
    taggedLineShare: share(taggedFormattedLines, totalFormattedLines),
    estimatedPages: pagination.estimatedPages,
    pagesTouched: touchedPages.length,
    touchedPages,
    colorsPresent: byColor.map((row) => row.color),
    colorsAbsent: REVISION_COLORS
      .map((info) => info.id)
      .filter((id) => !byColor.some((row) => row.color === id)),
    colorCount: byColor.length,
    colorConcentration: concentration(byColor.map((row) => row.count)),
    draftsPresent,
    draftCount: draftsPresent.length,
    unspecifiedDraftTags: unspecifiedOf(tagged),
    draftGaps,
    earliestDraft: draftsPresent[0] ?? null,
    latestDraft: draftsPresent[draftsPresent.length - 1] ?? null,
    currentDraft,
    currentDraftSource,
    currentColor,
    currentColorLabel: currentDraft === null
      ? null
      : revisionLabelForDraft(currentDraft),
    tagsInCurrentColor: currentColor === null
      ? 0
      : tagged.filter((item) => item.tag.color === currentColor).length,
    tagsInCurrentDraft: currentDraft === null
      ? 0
      : tagged.filter((item) =>
          item.tag.draft !== undefined &&
          Math.floor(item.tag.draft) === currentDraft).length,
    tagsBeforeCurrentDraft: currentDraft === null
      ? 0
      : tagged.filter((item) =>
          item.tag.draft !== undefined &&
          Number.isFinite(item.tag.draft) &&
          Math.floor(item.tag.draft) < currentDraft).length,
    tagsAfterCurrentDraft: currentDraft === null
      ? 0
      : tagged.filter((item) =>
          item.tag.draft !== undefined &&
          Number.isFinite(item.tag.draft) &&
          Math.floor(item.tag.draft) > currentDraft).length,
    colorDraftMismatches:
      tagged.filter((item) => revisionTagMatchesDraft(item.tag) === false)
        .length,
    scenes: scenes.length,
    scenesTouched: scenes.filter((scene) => scene.tagged > 0).length,
    scenesUntouched:
      scenes.filter((scene) => scene.untouched).map((scene) => scene.index),
    scenesFullyTagged:
      scenes.filter((scene) => scene.fullyTagged).map((scene) => scene.index),
    heavilyRevisedScenes:
      scenes.filter((scene) => scene.heavilyRevised)
        .map((scene) => scene.index),
    heavilyRevisedSceneShare,
    multiColorScenes:
      scenes.filter((scene) => scene.colors.length > 1)
        .map((scene) => scene.index),
    headingTaggedScenes:
      scenes.filter((scene) => scene.headingTagged)
        .map((scene) => scene.index),
    preludeElements: firstHeading,
    preludeTagged: tagged.filter((item) => item.sceneIndex === null).length,
    meanSceneTaggedShare: mean(sceneTaggedShares),
    medianSceneTaggedShare: median(sceneTaggedShares),
    sceneConcentration: concentration(scenes.map((scene) => scene.tagged)),
    taggedRuns: taggedRuns.length,
    longestTaggedRun: taggedRuns.length > 0
      ? Math.max(...taggedRuns.map((run) => run.length))
      : 0,
    longTaggedRunThreshold,
    longTaggedRuns: taggedRuns.filter((run) => run.long).length,
    untaggedStretches: untaggedStretches.length,
    longestUntaggedStretch: untaggedStretches.length > 0
      ? Math.max(...untaggedStretches.map((stretch) => stretch.length))
      : 0,
    notesPresent: notes.length,
    distinctNotes: new Set(notes.map((entry) => entry.note)).size,
    speakers: characters.length,
    speakersWithTaggedMaterial:
      characters.filter((row) => row.taggedElements > 0).length,
    unattributedSpokenElements,
    unattributedTaggedSpokenElements,
  };

  // --- Observations: measured facts, stated neutrally ---------------------
  const observations: RevisionObservation[] = [];
  const observe = (
    code: RevisionObservationCode,
    message: string,
    elementIndexes: number[] = [],
    sceneIndexes: number[] = [],
    colors: RevisionColor[] = [],
    drafts: number[] = [],
  ) => observations.push({
    code, message, elementIndexes, sceneIndexes, colors, drafts,
  });
  if (elements.length === 0) {
    observe("no-elements", "The script contains no elements.");
  }
  if (elements.length > 0 && tagged.length === 0) {
    observe("no-tags", "No element carries a revision tag.");
  }
  if (elements.length > 0 && tagged.length === elements.length) {
    observe("all-tagged", "Every element carries a revision tag.");
  }
  if (orphanIndexes.length > 0) {
    observe(
      "orphan-tags",
      `${orphanIndexes.length} tag(s) point outside the element list and sit outside every count in this report.`,
      [...orphanIndexes],
    );
  }
  const whiteTags = tagged.filter((item) => item.tag.color === "white");
  if (whiteTags.length > 0) {
    observe(
      "white-tags",
      `${whiteTags.length} element(s) are tagged white, the original-draft color.`,
      whiteTags.map((item) => item.index),
      scenesOf(whiteTags),
      ["white"],
    );
  }
  const mismatches = tagged.filter(
    (item) => revisionTagMatchesDraft(item.tag) === false);
  if (mismatches.length > 0) {
    observe(
      "color-draft-mismatch",
      `${mismatches.length} tag(s) carry a color other than the one their draft number implies.`,
      mismatches.map((item) => item.index),
      scenesOf(mismatches),
      [...new Set(mismatches.map((item) => item.tag.color))],
      draftsOf(mismatches),
    );
  }
  if (summary.unspecifiedDraftTags > 0 && draftsPresent.length > 0) {
    const unspecified = tagged.filter(
      (item) => item.tag.draft === undefined ||
        !Number.isFinite(item.tag.draft));
    observe(
      "unspecified-draft-tags",
      `${summary.unspecifiedDraftTags} tag(s) carry a color but no draft number, beside tags that carry both.`,
      unspecified.map((item) => item.index),
      scenesOf(unspecified),
    );
  }
  if (draftGaps.length > 0) {
    observe(
      "draft-gaps",
      `No tag carries draft number(s) ${draftGaps.join(", ")}, between the earliest and latest drafts present.`,
      [],
      [],
      [],
      [...draftGaps],
    );
  }
  if (currentDraftSource === "option" && summary.tagsAfterCurrentDraft > 0) {
    const future = tagged.filter((item) =>
      item.tag.draft !== undefined &&
      Number.isFinite(item.tag.draft) &&
      Math.floor(item.tag.draft) > (currentDraft as number));
    observe(
      "future-draft-tags",
      `${future.length} tag(s) carry a draft number later than the current draft (${currentDraft}).`,
      future.map((item) => item.index),
      scenesOf(future),
      [],
      draftsOf(future),
    );
  }
  if (
    currentDraft !== null && currentDraft > 0 &&
    summary.tagsInCurrentColor === 0 && tagged.length > 0
  ) {
    observe(
      "current-color-absent",
      `No element is tagged ${revisionColorInfo(currentColor as RevisionColor).label.toLowerCase()}, the color draft ${currentDraft} implies.`,
      [],
      [],
      [currentColor as RevisionColor],
      [currentDraft],
    );
  }
  if (summary.scenesUntouched.length > 0 && tagged.length > 0) {
    observe(
      "untouched-scenes",
      `${summary.scenesUntouched.length} scene(s) carry no revision tags.`,
      [],
      [...summary.scenesUntouched],
    );
  }
  if (summary.scenesFullyTagged.length > 0) {
    observe(
      "fully-tagged-scenes",
      `${summary.scenesFullyTagged.length} scene(s) are tagged element for element.`,
      [],
      [...summary.scenesFullyTagged],
    );
  }
  if (summary.heavilyRevisedScenes.length > 0) {
    observe(
      "heavily-revised-scenes",
      `${summary.heavilyRevisedScenes.length} scene(s) are tagged at or above ${Math.round(heavilyRevisedSceneShare * 100)}% of their elements.`,
      [],
      [...summary.heavilyRevisedScenes],
    );
  }
  if (summary.multiColorScenes.length > 0) {
    observe(
      "multi-color-scenes",
      `${summary.multiColorScenes.length} scene(s) carry tags of more than one color.`,
      [],
      [...summary.multiColorScenes],
    );
  }
  if (summary.headingTaggedScenes.length > 0) {
    observe(
      "heading-tagged-scenes",
      `${summary.headingTaggedScenes.length} scene heading(s) carry a revision tag.`,
      scenes
        .filter((scene) => scene.headingTagged)
        .map((scene) => scene.elementIndex),
      [...summary.headingTaggedScenes],
    );
  }
  if (summary.preludeTagged > 0) {
    const preludeItems = tagged.filter((item) => item.sceneIndex === null);
    observe(
      "prelude-tags",
      `${summary.preludeTagged} tagged element(s) sit before the first scene heading.`,
      preludeItems.map((item) => item.index),
    );
  }
  const nonPrinting = tagged.filter(
    (item) => !PRINTING_TYPES.has(item.type));
  if (nonPrinting.length > 0) {
    observe(
      "non-printing-tags",
      `${nonPrinting.length} tag(s) sit on elements that do not print (notes, sections, synopses, boneyard, page breaks).`,
      nonPrinting.map((item) => item.index),
      scenesOf(nonPrinting),
    );
  }
  const longRuns = taggedRuns.filter((run) => run.long);
  if (longRuns.length > 0) {
    observe(
      "long-tagged-runs",
      `${longRuns.length} run(s) of at least ${longTaggedRunThreshold} consecutive tagged elements.`,
      longRuns.map((run) => run.startElementIndex),
      [...new Set(longRuns.flatMap((run) => run.scenes))]
        .sort((a, b) => a - b),
    );
  }
  if (notes.length > 0) {
    observe(
      "notes-present",
      `${notes.length} tag(s) carry a note (${summary.distinctNotes} distinct).`,
      notes.map((entry) => entry.elementIndex),
      [...new Set(
        notes
          .map((entry) => entry.sceneIndex)
          .filter((scene): scene is number => scene !== null),
      )].sort((a, b) => a - b),
    );
  }

  return {
    descriptiveOnly: true,
    summary,
    byColor,
    byDraft,
    byElementType,
    scenes,
    prelude,
    taggedRuns,
    untaggedStretches,
    characters,
    colorTransitions,
    notes,
    observations,
    method: [
      "Descriptive revision analysis: the tag layer counted and grouped against the script as written; no score or judgement is attached, and nothing is retagged or re-anchored.",
      "Tags anchor to element indexes. A tag pointing outside the element list is an orphan: counted in the summary and observations, excluded from every other figure.",
      "A tag agrees with its draft when its color is the color that draft number implies (white original, then blue through tan, then double blue onward). Tags without a draft number neither agree nor disagree.",
      currentDraftSource === "option"
        ? `The current draft (${currentDraft}) was supplied by the caller.`
        : currentDraftSource === "inferred-max-draft"
          ? `The current draft (${currentDraft}) is inferred as the highest draft number present in the layer.`
          : "No current draft was supplied and no tag carries a draft number, so no current color is read.",
      `Page figures are the pagination estimate (${pagination.linesPerPage} lines/page); a page is touched when a tagged element with printed lines starts on it. Word counts strip inline notes and emphasis markers.`,
      `A heavily revised scene is tagged at or above ${Math.round(heavilyRevisedSceneShare * 100)}% of its elements; a long tagged run is at least ${longTaggedRunThreshold} consecutive tagged elements (the thresholds in force for this report).`,
      "Speaker material is attributed by cue: dialogue and lyrics belong to the most recent cue above them; spoken elements with no cue above them are unattributed.",
    ],
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderRevisionDepthOptions {
  /** Scene rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  /** Character rows to print (default all); the remainder is counted. */
  maxCharacters?: number;
  /** Tagged-run rows to print (default all); the remainder is counted. */
  maxRuns?: number;
  includeScenes?: boolean;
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

function colorList(colors: readonly RevisionColorCount[]): string {
  return colors
    .map((entry) => `${entry.label} ×${entry.count}`)
    .join(", ");
}

/** Render the report as a plain Markdown sheet. */
export function renderRevisionDepthReport(
  report: RevisionDepthReport,
  options: RenderRevisionDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Revision depth — colors, drafts, and where they fall");
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Elements: ${summary.elements} · Tagged: ${summary.tagged} ` +
      `(${percent(summary.taggedShare)}) · Untagged: ${summary.untagged}`,
  );
  lines.push(
    `- Words tagged: ${summary.taggedWords} of ${summary.totalWords} ` +
      `(${percent(summary.taggedWordShare)}) · Formatted lines tagged: ` +
      `${summary.taggedFormattedLines} of ${summary.totalFormattedLines} ` +
      `(${percent(summary.taggedLineShare)})`,
  );
  lines.push(
    `- Colors present: ${summary.colorCount} · Drafts present: ` +
      `${summary.draftCount}` +
      (summary.currentDraft === null
        ? ""
        : ` · Current draft: ${summary.currentDraft} ` +
          `(${summary.currentColorLabel}, ${summary.currentDraftSource})`),
  );
  lines.push(
    `- Scenes: ${summary.scenes} · Touched: ${summary.scenesTouched} · ` +
      `Untouched: ${summary.scenesUntouched.length} · Fully tagged: ` +
      `${summary.scenesFullyTagged.length}`,
  );
  lines.push(
    `- Estimated pages: ${summary.estimatedPages} · Pages carrying ` +
      `tagged material: ${summary.pagesTouched}`,
  );
  if (summary.orphanTags > 0) {
    lines.push(
      `- Orphan tags outside the element list: ${summary.orphanTags}`,
    );
  }

  lines.push("");
  lines.push("## Colors");
  if (report.byColor.length === 0) {
    lines.push("No revision tags in the layer.");
  } else {
    lines.push("| Color | Tags | Share of tagged | Words | Scenes | First–last scene | Runs |");
    lines.push("| --- | ---: | ---: | ---: | ---: | --- | ---: |");
    for (const row of report.byColor) {
      const span = row.firstScene === null
        ? "—"
        : row.firstScene === row.lastScene
          ? `${row.firstScene}`
          : `${row.firstScene}–${row.lastScene}`;
      lines.push(
        `| ${row.label} | ${row.count} | ${percent(row.shareOfTagged)} | ` +
          `${row.words} | ${row.sceneCount} | ${span} | ${row.runs} |`,
      );
    }
  }

  lines.push("");
  lines.push("## Drafts");
  if (report.byDraft.length === 0) {
    lines.push("No revision tags in the layer.");
  } else {
    lines.push("| Draft | Label | Tags | Colors | Scenes |");
    lines.push("| ---: | --- | ---: | --- | ---: |");
    for (const row of report.byDraft) {
      lines.push(
        `| ${row.draft ?? "—"} | ${row.label} | ${row.count} | ` +
          `${cell(colorList(row.colors))} | ${row.sceneCount} |`,
      );
    }
    if (summary.draftGaps.length > 0) {
      lines.push(
        `- Draft numbers with no tags: ${summary.draftGaps.join(", ")}`,
      );
    }
  }

  if (options.includeScenes !== false) {
    lines.push("");
    lines.push("## Scenes");
    if (report.scenes.length === 0) {
      lines.push("No scenes in the script.");
    } else {
      lines.push("| Scene | Heading | Tagged | Share | Colors | Dominant |");
      lines.push("| ---: | --- | ---: | ---: | --- | --- |");
      const shown = capped(report.scenes, options.maxScenes);
      for (const scene of shown) {
        lines.push(
          `| ${scene.number} | ${cell(scene.heading)} | ` +
            `${scene.tagged}/${scene.totalElements} | ` +
            `${percent(scene.taggedShare)} | ` +
            `${cell(colorList(scene.colors) || "—")} | ` +
            `${scene.dominantColor === null
              ? "—"
              : revisionColorInfo(scene.dominantColor).label} |`,
        );
      }
      if (shown.length < report.scenes.length) {
        lines.push(
          `…and ${report.scenes.length - shown.length} more scene(s).`);
      }
    }
    if (report.prelude && report.prelude.tagged > 0) {
      lines.push(
        `- Before scene 1: ${report.prelude.tagged}/` +
          `${report.prelude.totalElements} element(s) tagged ` +
          `(${colorList(report.prelude.colors)}).`,
      );
    }
  }

  lines.push("");
  lines.push("## Speakers");
  if (report.characters.length === 0) {
    lines.push("No character cues in the script.");
  } else {
    lines.push("| Speaker | Cues tagged | Spoken words tagged | Share | Tagged scenes |");
    lines.push("| --- | ---: | ---: | ---: | --- |");
    const shown = capped(report.characters, options.maxCharacters);
    for (const row of shown) {
      lines.push(
        `| ${cell(row.name)} | ${row.taggedCues}/${row.cues} | ` +
          `${row.taggedSpokenWords}/${row.spokenWords} | ` +
          `${percent(row.taggedSpokenWordShare)} | ` +
          `${row.taggedScenes.join(", ") || "—"} |`,
      );
    }
    if (shown.length < report.characters.length) {
      lines.push(
        `…and ${report.characters.length - shown.length} more speaker(s).`);
    }
  }

  lines.push("");
  lines.push("## Tagged runs");
  if (report.taggedRuns.length === 0) {
    lines.push("No tagged runs.");
  } else {
    const shown = capped(report.taggedRuns, options.maxRuns);
    for (const run of shown) {
      lines.push(
        `- Elements ${run.startElementIndex}–${run.endElementIndex} ` +
          `(${run.length} tagged, ${colorList(run.colors)}` +
          `${run.scenes.length > 0
            ? `, scene(s) ${run.scenes.join(", ")}`
            : ", before scene 1"}): ${cell(run.preview)}`,
      );
    }
    if (shown.length < report.taggedRuns.length) {
      lines.push(
        `…and ${report.taggedRuns.length - shown.length} more run(s).`);
    }
    lines.push(
      `- Longest untagged stretch: ${summary.longestUntaggedStretch} ` +
        `element(s) across ${summary.untaggedStretches} stretch(es).`,
    );
  }

  if (options.includeObservations !== false &&
    report.observations.length > 0) {
    lines.push("");
    lines.push("## Observations");
    for (const observation of report.observations) {
      const where = observation.sceneIndexes.length > 0
        ? ` (scenes ${observation.sceneIndexes.join(", ")})`
        : "";
      lines.push(`- ${observation.message}${where}`);
    }
  }

  lines.push("");
  lines.push("## Method");
  for (const note of report.method) lines.push(`- ${note}`);
  return `${lines.join("\n")}\n`;
}
