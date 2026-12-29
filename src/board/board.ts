// VersoPad S3 board — pure board logic (no DOM, no React).
// Universal across DocumentType: the same section engine (contract v3)
// feeds cards for songs, novels, poems, screenplays, journals, general.
// Specialist flavour lives in DOC_TYPE_DEFAULTS / SECTION_KIND_META only.

import type { DocumentType, SectionKindV3 } from "../contract";

/** Section shape the board needs. SectionInfo (contract) satisfies this;
 *  kind is widened to SectionKindV3 | string so v3 kinds (chapter/scene/
 *  stanza/act/part) and future kinds render instead of being dropped. */
export interface BoardSectionInput {
  id: string;
  kind: SectionKindV3 | string;
  label: string;
  startLine: number;
  lineCount: number;
}

export interface BoardCard {
  id: string;
  kind: string;
  /** Display label for the kind, e.g. "Verse", "Chapter". */
  kindLabel: string;
  /** Short text mark for the card spine, e.g. "V", "Ch". Text, not an asset. */
  iconText: string;
  /** CSS color for the spine (design token with literal fallback). */
  spineColor: string;
  label: string;
  index: number;
  /** First non-empty lines of the section (preview), trimmed. */
  firstLines: string[];
  /** One-line preview (firstLines joined, truncated with …). */
  preview: string;
  wordCount: number;
  /** Non-empty lines. For songs these are bars; label via doc-type defaults. */
  barCount: number;
  lineCount: number;
  charCount: number;
  isEmpty: boolean;
}

export interface SectionKindMeta {
  label: string;
  iconText: string;
  spineColor: string;
}

const spine = (token: string, fallback: string) =>
  `var(--vp-section-${token}, ${fallback})`;

export const SECTION_KIND_META: Record<string, SectionKindMeta> = {
  verse: { label: "Verse", iconText: "V", spineColor: spine("verse", "#e8b34b") },
  hook: { label: "Hook", iconText: "Hk", spineColor: spine("hook", "#f0716b") },
  chorus: { label: "Chorus", iconText: "Ch", spineColor: spine("chorus", "#e88bb0") },
  bridge: { label: "Bridge", iconText: "Br", spineColor: spine("bridge", "#7bb8e8") },
  intro: { label: "Intro", iconText: "In", spineColor: spine("intro", "#7bc47f") },
  outro: { label: "Outro", iconText: "Out", spineColor: spine("outro", "#b49ae0") },
  adlibs: { label: "Ad-libs", iconText: "Ad", spineColor: spine("adlibs", "#e89a5b") },
  notes: { label: "Notes", iconText: "Nt", spineColor: spine("notes", "#9ba1b1") },
  // Contract v3 additions; tokens landed in J2, fallbacks are the
  // graphite token values (tokens.css) like the eight kinds above.
  chapter: { label: "Chapter", iconText: "Chp", spineColor: spine("chapter", "#c98f6d") },
  scene: { label: "Scene", iconText: "Sc", spineColor: spine("scene", "#5fc4c9") },
  stanza: { label: "Stanza", iconText: "St", spineColor: spine("stanza", "#a4c86b") },
  act: { label: "Act", iconText: "Act", spineColor: spine("act", "#9d8fe8") },
  part: { label: "Part", iconText: "Pt", spineColor: spine("part", "#e87fa8") },
};

export function sectionKindMeta(kind: string): SectionKindMeta {
  const known = SECTION_KIND_META[kind];
  if (known) return known;
  const clean = kind.trim() || "section";
  return {
    label: clean.charAt(0).toUpperCase() + clean.slice(1),
    iconText: clean.slice(0, 2),
    spineColor: spine("notes", "#9ba1b1"),
  };
}

/* ---------------- Specialist defaults per document type ---------------- */

export interface DocTypeDefaults {
  docType: DocumentType;
  label: string;
  iconText: string;
  /** Kinds offered first when adding a section, in order. */
  primaryKinds: SectionKindV3[];
  defaultKind: SectionKindV3;
  /** What a non-empty line is called on cards ("bars" only for songs). */
  lineUnitLabel: string;
  lineUnitSingular: string;
  emptyCardText: string;
  /** Entity kinds that make sense to suggest first (see entities.ts). */
  suggestedEntityKinds: string[];
  /** Sensible word-goal presets; 0 is never included. */
  goalPresets: number[];
  defaultGoalWords: number | null;
}

export const DOC_TYPE_DEFAULTS: Record<DocumentType, DocTypeDefaults> = {
  song: {
    docType: "song", label: "Song", iconText: "♪",
    primaryKinds: ["verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs", "notes"],
    defaultKind: "verse", lineUnitLabel: "bars", lineUnitSingular: "bar",
    emptyCardText: "No bars yet — this section is empty",
    suggestedEntityKinds: ["character", "location", "world"],
    goalPresets: [100, 250, 500, 1000], defaultGoalWords: null,
  },
  novel: {
    docType: "novel", label: "Novel", iconText: "Nv",
    primaryKinds: ["chapter", "scene", "part", "notes"],
    defaultKind: "chapter", lineUnitLabel: "lines", lineUnitSingular: "line",
    emptyCardText: "Nothing written yet — this section is empty",
    suggestedEntityKinds: ["character", "location", "world", "item"],
    goalPresets: [10000, 30000, 50000, 80000, 100000], defaultGoalWords: 50000,
  },
  poem: {
    docType: "poem", label: "Poem", iconText: "Po",
    primaryKinds: ["stanza", "part", "notes"],
    defaultKind: "stanza", lineUnitLabel: "lines", lineUnitSingular: "line",
    emptyCardText: "No lines yet — this section is empty",
    suggestedEntityKinds: ["character", "location", "world"],
    goalPresets: [50, 100, 250, 500], defaultGoalWords: null,
  },
  screenplay: {
    docType: "screenplay", label: "Screenplay", iconText: "Sc",
    primaryKinds: ["act", "scene", "notes"],
    defaultKind: "scene", lineUnitLabel: "lines", lineUnitSingular: "line",
    emptyCardText: "This scene is empty — nothing written yet",
    suggestedEntityKinds: ["character", "location", "item"],
    goalPresets: [5000, 15000, 25000, 40000], defaultGoalWords: 25000,
  },
  journal: {
    docType: "journal", label: "Journal", iconText: "Jr",
    // Contract v3: a journal entry is a notes section.
    primaryKinds: ["notes", "part"],
    defaultKind: "notes", lineUnitLabel: "lines", lineUnitSingular: "line",
    emptyCardText: "This entry is blank — nothing written yet",
    suggestedEntityKinds: ["character", "location"],
    goalPresets: [100, 250, 500, 750], defaultGoalWords: 250,
  },
  general: {
    docType: "general", label: "General", iconText: "Gn",
    primaryKinds: ["part", "notes", "chapter", "scene"],
    defaultKind: "part", lineUnitLabel: "lines", lineUnitSingular: "line",
    emptyCardText: "Nothing here yet — this section is empty",
    suggestedEntityKinds: ["character", "location", "world", "item"],
    goalPresets: [250, 500, 1000, 5000], defaultGoalWords: null,
  },
};

export function docTypeDefaults(docType: DocumentType | string | undefined): DocTypeDefaults {
  return (docType && DOC_TYPE_DEFAULTS[docType as DocumentType]) || DOC_TYPE_DEFAULTS.general;
}

/* ---------------- Counting (contract word definition) ---------------- */

/** Words = maximal runs of [A-Za-z'] containing at least one letter. */
export function countWords(text: string): number {
  if (!text) return 0;
  const runs = text.match(/[A-Za-z']+/g);
  if (!runs) return 0;
  let n = 0;
  for (const run of runs) if (/[A-Za-z]/.test(run)) n++;
  return n;
}

/* ---------------- Card derivation ---------------- */

export interface BuildCardsOptions {
  previewLines?: number; // default 3
  previewMaxChars?: number; // default 140
}

export function buildBoardCards(
  sections: readonly BoardSectionInput[],
  bodyText: string,
  options: BuildCardsOptions = {},
): BoardCard[] {
  const previewLines = Math.max(0, Math.trunc(options.previewLines ?? 3));
  const previewMax = Math.max(10, Math.trunc(options.previewMaxChars ?? 140));
  const lines = bodyText ? bodyText.split("\n") : [];
  return sections.map((section, index) => {
    const start = Math.max(0, Math.trunc(section.startLine) || 0);
    const count = Math.max(0, Math.trunc(section.lineCount) || 0);
    const slice = lines.slice(start, start + count);
    const text = slice.join("\n");
    const nonEmpty = slice.map((l) => l.trim()).filter((l) => l.length > 0);
    const firstLines = nonEmpty.slice(0, previewLines);
    let preview = firstLines.join(" / ");
    if (preview.length > previewMax) preview = preview.slice(0, previewMax - 1).trimEnd() + "…";
    const meta = sectionKindMeta(section.kind);
    const wordCount = countWords(text);
    return {
      id: section.id,
      kind: section.kind,
      kindLabel: meta.label,
      iconText: meta.iconText,
      spineColor: meta.spineColor,
      label: section.label?.trim() || meta.label,
      index,
      firstLines,
      preview,
      wordCount,
      barCount: nonEmpty.length,
      lineCount: count,
      charCount: [...text].length,
      isEmpty: wordCount === 0,
    };
  });
}

export function totalWords(cards: readonly BoardCard[]): number {
  return cards.reduce((sum, c) => sum + c.wordCount, 0);
}
export function totalBars(cards: readonly BoardCard[]): number {
  return cards.reduce((sum, c) => sum + c.barCount, 0);
}

/* ---------------- Reorder (drag + touch buttons share this) ---------------- */

/** Move id one step. Returns a new array, or the same order at the edges /
 *  for an unknown id. Never mutates the input. */
export function moveId(ids: readonly string[], id: string, dir: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= ids.length) return [...ids];
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Drag semantics: place draggedId at targetId's position (before it when
 *  moving down the list is handled by splice order — result is the order
 *  the user sees after dropping on that card). Unknown/equal ids: no-op. */
export function reorderIds(
  ids: readonly string[],
  draggedId: string,
  targetId: string,
): string[] {
  const from = ids.indexOf(draggedId);
  const to = ids.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return [...ids];
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, draggedId);
  return next;
}

export function isPermutation(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const seen = new Set(a);
  if (seen.size !== a.length || new Set(b).size !== b.length) return false;
  return b.every((id) => seen.has(id));
}

/** Apply an ordered id list to items. If orderedIds is not an exact
 *  permutation of the item ids, returns items unchanged (new array) —
 *  a stale drag can never drop or duplicate a section. */
export function applyReorder<T extends { id: string }>(
  items: readonly T[],
  orderedIds: readonly string[],
): T[] {
  if (!isPermutation(items.map((i) => i.id), orderedIds)) return [...items];
  const byId = new Map(items.map((i) => [i.id, i]));
  return orderedIds.map((id) => byId.get(id) as T);
}
