// VersoPad wave14 lane3 — theme tracking (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like tensionMotif.ts / dialogueDepth.ts /
// pacingDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists theme
// definitions and tags and owns undo; views render these derivations.
//
// Deliberately distinct from its neighbours:
//   - tensionMotif.ts motifs are SURFACE elements (a brass key, a
//     refrain) found by matching declared forms in the text. A theme
//     here is an IDEA the writer declares ("grief", "freedom versus
//     duty") and tags section by section. Theme presence is never
//     inferred from word choice: an untagged section is untagged,
//     however many cue words it contains.
//   - design/themes.ts is the app's visual theme catalog. Nothing
//     here touches UI tokens; `colorToken` is an opaque display hint.
//   - lenses.ts structure beats and codex.ts entities/threads record
//     plot structure and story facts. This module records where an
//     idea is present, how it is presented, and where it lands.
//
// Two descriptive tools, never graded:
//   1. Writer-tagged presence. Each tag says a theme is present in a
//      section, in what MODE (stated outright, enacted in a choice,
//      symbolized, embodied by a character, questioned, echoed from
//      earlier), with what STANCE toward the writer's own statement
//      of the theme (affirms / complicates / contradicts / questions /
//      unresolved), and at what PROMINENCE (mention / present /
//      foreground). Derivations report spread, gaps, returns, runs,
//      opening/middle/closing balance, mode and stance mixes, stance
//      movement, theme co-occurrence, and how concentrated tagging
//      is across themes. No shape, mix, or concentration is presented
//      as better than another: a theme stated once and never again
//      and a theme sustained on every page are both structures.
//   2. Cue-word surface scan (optional). The writer may list cue
//      words for a theme; hits are counted whole-word/phrase and
//      cross-tabulated against the tags (tagged with cues, tagged
//      without, cues without a tag, neither). A cue hit is surface
//      evidence to look at, never theme presence — the cross-tab
//      exists precisely so the two are not confused.
//
// Heuristics, stated plainly: presence shapes use documented
// thresholds over section positions (see classifyThemePresenceShape);
// segment balance splits sections into opening/middle/closing thirds
// by count; concentration is Shannon entropy over tag shares with
// the effective theme count exp(H) beside it; word share is reported
// only when every section carries a word count, so a partial count
// never silently reweights the document. Cue matching is
// case-insensitive, whole-word/phrase bounded, longest-cue-wins
// within a theme, independent across themes (one word may cue two
// themes). English cue heuristics only.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// theme data for locked private documents.

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
const cleanCount = (v: unknown, cap: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.min(cap, Math.trunc(v)) : null;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;
const share = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;

/** Position of index i in a list of n as 0..1 (single item = 0). */
const positionOf = (index: number, count: number): number =>
  count <= 1 ? 0 : round2(index / (count - 1));

export interface ThemeDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Theme/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies: mode, stance, prominence (descriptive catalogs)       */
/* ------------------------------------------------------------------ */

/** How a theme is presented in a tagged section. Closed vocabulary
 *  so mixes are comparable; "unspecified" is a legitimate tag, not a
 *  missing one. No mode ranks above another — stating a theme
 *  outright and enacting it silently are different instruments. */
export const THEME_MODES = [
  "stated", "enacted", "symbolized", "embodied", "questioned",
  "echoed", "unspecified",
] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export interface ThemeModeDef {
  id: ThemeMode;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

export const THEME_MODE_DEFS: readonly ThemeModeDef[] = [
  { id: "stated", name: "Stated",
    description: "The idea is named outright, in dialogue, narration, or a letter — the text says it." },
  { id: "enacted", name: "Enacted",
    description: "The idea is shown through a choice, action, or consequence rather than named." },
  { id: "symbolized", name: "Symbolized",
    description: "An image, object, place, or recurring motif carries the idea in this section." },
  { id: "embodied", name: "Embodied",
    description: "A character's presence or arc embodies the idea here, whether or not they speak of it." },
  { id: "questioned", name: "Questioned",
    description: "The section poses the idea as an open question instead of settling it." },
  { id: "echoed", name: "Echoed",
    description: "The section recalls or restates an earlier appearance of the idea, changed by what has happened since." },
  { id: "unspecified", name: "Unspecified",
    description: "Present, mode not recorded. The tag still counts as presence." },
];

export function themeModeById(id: string): ThemeModeDef | null {
  return THEME_MODE_DEFS.find((d) => d.id === id) ?? null;
}

/** Where a tagged section lands relative to the writer's own
 *  statement of the theme. "Complicates" is its own landing, not a
 *  midpoint between affirming and contradicting. */
export const THEME_STANCES = [
  "affirms", "complicates", "contradicts", "questions", "unresolved",
  "unspecified",
] as const;
export type ThemeStance = (typeof THEME_STANCES)[number];

export interface ThemeStanceDef {
  id: ThemeStance;
  name: string;
  description: string;
}

export const THEME_STANCE_DEFS: readonly ThemeStanceDef[] = [
  { id: "affirms", name: "Affirms",
    description: "The section lands on the side of the writer's statement of the theme." },
  { id: "complicates", name: "Complicates",
    description: "The section adds a condition, cost, or exception to the statement without overturning it." },
  { id: "contradicts", name: "Contradicts",
    description: "The section argues or shows the opposite of the statement — counterpoint is recorded, not corrected." },
  { id: "questions", name: "Questions",
    description: "The section doubts the statement itself: whether it is true, or whether it should be." },
  { id: "unresolved", name: "Unresolved",
    description: "The section deliberately leaves the idea open at its end." },
  { id: "unspecified", name: "Unspecified",
    description: "Present, stance not recorded. The tag still counts as presence." },
];

export function themeStanceById(id: string): ThemeStanceDef | null {
  return THEME_STANCE_DEFS.find((d) => d.id === id) ?? null;
}

/** How much of the section the theme occupies, writer-judged. */
export type ThemeProminence = 1 | 2 | 3;
export const THEME_PROMINENCES: readonly ThemeProminence[] = [1, 2, 3];

export const THEME_PROMINENCE_DEFS: readonly {
  value: ThemeProminence;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Mention",
    description: "A passing touch: a line, an image, a beat." },
  { value: 2, name: "Present",
    description: "A real thread in the section, alongside others." },
  { value: 3, name: "Foreground",
    description: "The section is substantially about this theme." },
];

/** Round and clamp onto 1–3; null for non-numbers. */
export function clampThemeProminence(raw: unknown): ThemeProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.min(3, Math.max(1, Math.round(raw))) as ThemeProminence;
}

/* ------------------------------------------------------------------ */
/* Theme definitions (writer-declared)                                 */
/* ------------------------------------------------------------------ */

export const MAX_THEMES = 100;
export const MAX_THEME_CUE_WORDS = 24;
export const MAX_THEME_LINKS = 50;
/** Default absence (in whole sections) before a reappearance counts
 *  as a return rather than a continuation. */
export const DEFAULT_THEME_RETURN_ABSENT_SECTIONS = 2;

export interface ThemeDefinition {
  id: string;
  /** Writer's name for the idea ("Grief", "Freedom versus duty"). */
  name: string;
  /** The writer's statement of the theme, in their words. Stance
   *  tags are relative to this; empty is allowed and reported. */
  statement: string;
  /** The open question the theme asks, when the writer frames it
   *  that way instead of (or beside) a statement. */
  question: string;
  /** Optional surface cue words/phrases for the cue scan. Cues are
   *  evidence to look at, never presence. Deduped case-insensitively. */
  cueWords: string[];
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque links to tensionMotif motifs that carry this theme. */
  linkedMotifIds: string[];
  /** Opaque links to codex/character records that embody it. */
  linkedCharacterIds: string[];
  /** Retired themes stay readable and keep their tags; archiving is
   *  a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

const cleanStringList = (raw: unknown, cap: number, itemCap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const value = cleanText(item, itemCap);
    const key = value.toLowerCase();
    if (value && !seen.has(key)) { seen.add(key); out.push(value); }
    if (out.length >= cap) break;
  }
  return out;
};

const cleanIdList = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = cleanId(item);
    if (id && !seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= MAX_THEME_LINKS) break;
  }
  return out;
};

/** Normalized name key for duplicate detection ("Grief" ~ " grief "). */
export const themeNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

/** Sanitize untrusted data. Null = unusable (no id or no name). */
export function sanitizeThemeDefinition(raw: unknown): ThemeDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 120);
  if (!id || !name) return null;
  return {
    id,
    name,
    statement: cleanText(raw.statement, 500),
    question: cleanText(raw.question, 500),
    cueWords: cleanStringList(raw.cueWords, MAX_THEME_CUE_WORDS, 80),
    colorToken: cleanText(raw.colorToken, 40),
    linkedMotifIds: cleanIdList(raw.linkedMotifIds),
    linkedCharacterIds: cleanIdList(raw.linkedCharacterIds),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeThemeDefinitions(raw: unknown): ThemeDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ThemeDefinition>();
  for (const item of raw) {
    const theme = sanitizeThemeDefinition(item);
    if (theme) byId.set(theme.id, theme);
  }
  return [...byId.values()].slice(0, MAX_THEMES);
}

/** Insert or replace a theme by id. Pure; invalid input is a no-op. */
export function upsertThemeDefinition(
  themes: readonly ThemeDefinition[],
  raw: unknown,
): { ok: boolean; themes: ThemeDefinition[] } {
  const theme = sanitizeThemeDefinition(raw);
  if (!theme) return { ok: false, themes: [...themes] };
  const rest = themes.filter((t) => t.id !== theme.id);
  if (rest.length >= MAX_THEMES) return { ok: false, themes: [...themes] };
  return { ok: true, themes: [...rest, theme] };
}

/** Remove a definition. Its tags are not touched here — prune them
 *  with pruneThemeTags so the removal count stays visible. */
export function removeThemeDefinition(
  themes: readonly ThemeDefinition[],
  themeId: string,
): ThemeDefinition[] {
  return themes.filter((t) => t.id !== themeId);
}

/* ------------------------------------------------------------------ */
/* Sections in document order                                          */
/* ------------------------------------------------------------------ */

export interface ThemeSectionRef {
  id: string;
  title: string;
  /** Chapter/group the section belongs to; "" when ungrouped. */
  chapterId: string;
  /** Open kind vocabulary ("scene", "chapter", "verse", …). */
  kind: string;
  /** Word count when known; null when not supplied. Word share is
   *  reported only when every section carries one. */
  wordCount: number | null;
}

export function sanitizeThemeSection(raw: unknown): ThemeSectionRef | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    chapterId: cleanId(raw.chapterId),
    kind: cleanText(raw.kind, 60),
    wordCount: cleanCount(raw.wordCount, 10_000_000),
  };
}

export interface SanitizedThemeSections {
  sections: ThemeSectionRef[];
  /** Ids that appeared more than once; the first occurrence is kept,
   *  because document order is positional. */
  duplicateIds: string[];
  /** Entries dropped as unusable (no id). */
  dropped: number;
}

export function sanitizeThemeSections(raw: unknown): SanitizedThemeSections {
  if (!Array.isArray(raw)) return { sections: [], duplicateIds: [], dropped: 0 };
  const sections: ThemeSectionRef[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeThemeSection(item);
    if (!section) { dropped++; continue; }
    if (seen.has(section.id)) {
      if (!duplicateIds.includes(section.id)) duplicateIds.push(section.id);
      continue;
    }
    seen.add(section.id);
    sections.push(section);
  }
  return { sections, duplicateIds, dropped };
}

const sectionLabel = (
  sections: readonly ThemeSectionRef[], id: string,
): string => {
  const found = sections.find((s) => s.id === id);
  return found?.title ? found.title : id;
};

/* ------------------------------------------------------------------ */
/* Theme tags (writer-tagged presence per section)                     */
/* ------------------------------------------------------------------ */

export interface ThemeTag {
  themeId: string;
  sectionId: string;
  mode: ThemeMode;
  stance: ThemeStance;
  prominence: ThemeProminence;
  /** Writer note ("the letter scene", "she chooses the road"). */
  note: string;
  /** Optional evidence excerpt the writer pinned to the tag. Stored
   *  as given (whitespace-collapsed); never searched or scored. */
  evidence: string;
  updatedAt: number;
}

const cleanMode = (raw: unknown): ThemeMode =>
  THEME_MODES.includes(raw as ThemeMode) ? (raw as ThemeMode) : "unspecified";
const cleanStance = (raw: unknown): ThemeStance =>
  THEME_STANCES.includes(raw as ThemeStance)
    ? (raw as ThemeStance) : "unspecified";

/** Sanitize untrusted data. Null = unusable (no theme or section).
 *  Unknown mode/stance become "unspecified" and a missing prominence
 *  becomes 2 (present): the tag's existence is the writer's signal,
 *  so a partial tag is kept rather than dropped. */
export function sanitizeThemeTag(raw: unknown): ThemeTag | null {
  if (!isRecord(raw)) return null;
  const themeId = cleanId(raw.themeId);
  const sectionId = cleanId(raw.sectionId);
  if (!themeId || !sectionId) return null;
  return {
    themeId,
    sectionId,
    mode: cleanMode(raw.mode),
    stance: cleanStance(raw.stance),
    prominence: clampThemeProminence(raw.prominence) ?? 2,
    note: cleanText(raw.note, 280),
    evidence: cleanText(raw.evidence, 500),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const themeTagKey = (
  tag: Pick<ThemeTag, "themeId" | "sectionId">,
): string => `${tag.themeId}|${tag.sectionId}`;

/** Sanitize a list; one tag per theme+section, later record wins
 *  (it is the more recent edit). Order follows first appearance. */
export function sanitizeThemeTags(raw: unknown): ThemeTag[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ThemeTag>();
  for (const item of raw) {
    const tag = sanitizeThemeTag(item);
    if (tag) byKey.set(themeTagKey(tag), tag);
  }
  return [...byKey.values()];
}

/** Insert or replace one tag. Pure; invalid input is a no-op. */
export function upsertThemeTag(
  tags: readonly ThemeTag[],
  raw: unknown,
): { ok: boolean; tags: ThemeTag[] } {
  const tag = sanitizeThemeTag(raw);
  if (!tag) return { ok: false, tags: [...tags] };
  const rest = tags.filter((t) => themeTagKey(t) !== themeTagKey(tag));
  return { ok: true, tags: [...rest, tag] };
}

export function removeThemeTag(
  tags: readonly ThemeTag[],
  themeId: string,
  sectionId: string,
): ThemeTag[] {
  return tags.filter((t) => !(t.themeId === themeId && t.sectionId === sectionId));
}

/** The writer's tag for one theme in one section, or null. */
export function themeTagFor(
  tags: readonly ThemeTag[],
  themeId: string,
  sectionId: string,
): ThemeTag | null {
  return tags.find(
    (t) => t.themeId === themeId && t.sectionId === sectionId) ?? null;
}

export interface PrunedThemeTags {
  tags: ThemeTag[];
  pruned: number;
  /** Pruned because the theme no longer exists. */
  orphanThemeCount: number;
  /** Pruned because the section no longer exists. A tag missing
   *  both counts once, under orphanThemeCount. */
  orphanSectionCount: number;
}

/** Drop tags pointing at deleted themes/sections; reports counts. */
export function pruneThemeTags(
  tags: readonly ThemeTag[],
  themeIds: readonly string[],
  sectionIds: readonly string[],
): PrunedThemeTags {
  const themes = new Set(themeIds);
  const sections = new Set(sectionIds);
  const kept: ThemeTag[] = [];
  let orphanThemeCount = 0;
  let orphanSectionCount = 0;
  for (const tag of tags) {
    if (!themes.has(tag.themeId)) { orphanThemeCount++; continue; }
    if (!sections.has(tag.sectionId)) { orphanSectionCount++; continue; }
    kept.push(tag);
  }
  return {
    tags: kept,
    pruned: tags.length - kept.length,
    orphanThemeCount,
    orphanSectionCount,
  };
}

/* ------------------------------------------------------------------ */
/* Presence shapes (descriptive catalog)                               */
/* ------------------------------------------------------------------ */

export type ThemePresenceShape =
  | "absent"
  | "single"
  | "bookended"
  | "sustained"
  | "early"
  | "late"
  | "clustered"
  | "intermittent";

export interface ThemePresenceShapeDef {
  id: ThemePresenceShape;
  name: string;
  description: string;
}

/** Every shape a theme's tagged presence can take. No shape ranks
 *  above another; a bookended theme and a sustained one are
 *  different designs, not better and worse executions. */
export const THEME_PRESENCE_SHAPES: readonly ThemePresenceShapeDef[] = [
  { id: "absent", name: "Absent",
    description: "Declared but not tagged in any section yet." },
  { id: "single", name: "Single appearance",
    description: "Tagged in exactly one section — a lone statement, image, or turn." },
  { id: "bookended", name: "Bookended",
    description: "Present in the opening and closing thirds with the middle third untagged: planted, left, and returned to." },
  { id: "sustained", name: "Sustained",
    description: "Tagged in at least 70% of sections: a continuous thread rather than a recurring one." },
  { id: "early", name: "Early",
    description: "All tagged sections fall in the first third of the document." },
  { id: "late", name: "Late-emerging",
    description: "All tagged sections fall in the final third of the document." },
  { id: "clustered", name: "Clustered",
    description: "Tagged sections form one dense stretch (at least 75% of its span) covering at most half the document." },
  { id: "intermittent", name: "Intermittent",
    description: "Tagged sections recur across the document with gaps, without settling into one stretch." },
];

export function themePresenceShapeById(
  id: string,
): ThemePresenceShapeDef | null {
  return THEME_PRESENCE_SHAPES.find((s) => s.id === id) ?? null;
}

/** Segment (0 opening, 1 middle, 2 closing) of a section index,
 *  splitting the document into thirds by section count. */
export const themeSegmentOf = (index: number, sectionCount: number): 0 | 1 | 2 =>
  sectionCount <= 0
    ? 0
    : (Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2);

/** Name the shape of tagged presence. Rules apply in this order, so
 *  classification is deterministic and reproducible:
 *  absent (none) → single (one) → bookended (opening + closing
 *  thirds, middle empty) → sustained (spread ≥ 0.7) → early (last
 *  tagged position ≤ 1/3) → late (first tagged position ≥ 2/3) →
 *  clustered (density within first–last span ≥ 0.75 and span ≤ half
 *  the document) → intermittent. Positions are index/(n−1). */
export function classifyThemePresenceShape(
  presentIndexes: readonly number[],
  sectionCount: number,
): ThemePresenceShape {
  const present = [...new Set(presentIndexes)]
    .filter((i) => i >= 0 && i < sectionCount)
    .sort((a, b) => a - b);
  if (present.length === 0 || sectionCount <= 0) return "absent";
  if (present.length === 1) return "single";
  const segments = new Set(present.map((i) => themeSegmentOf(i, sectionCount)));
  if (segments.has(0) && segments.has(2) && !segments.has(1)) {
    return "bookended";
  }
  if (present.length / sectionCount >= 0.7) return "sustained";
  const firstPos = positionOf(present[0], sectionCount);
  const lastPos = positionOf(present[present.length - 1], sectionCount);
  if (lastPos <= 1 / 3) return "early";
  if (firstPos >= 2 / 3) return "late";
  const span = present[present.length - 1] - present[0] + 1;
  if (present.length / span >= 0.75 && span <= sectionCount / 2) {
    return "clustered";
  }
  return "intermittent";
}

/* ------------------------------------------------------------------ */
/* Per-theme track                                                     */
/* ------------------------------------------------------------------ */

export interface ThemeReturn {
  themeId: string;
  sectionId: string;
  sectionIndex: number;
  /** 0..1 through the document. */
  position: number;
  previousSectionId: string;
  /** Whole sections with no tag between the two appearances. */
  absentSections: number;
}

export interface ThemeRun {
  startSectionId: string;
  endSectionId: string;
  startIndex: number;
  endIndex: number;
  /** Consecutive tagged sections in the run. */
  length: number;
}

export type ThemeSegmentId = "opening" | "middle" | "closing";
export const THEME_SEGMENTS: readonly ThemeSegmentId[] = [
  "opening", "middle", "closing",
];

export interface ThemeSegmentProfile {
  segment: ThemeSegmentId;
  sectionCount: number;
  taggedCount: number;
  /** taggedCount / theme's total tags: where its presence sits. */
  shareOfTheme: number;
  /** taggedCount / sectionCount: how much of the segment it covers. */
  coverage: number;
}

export interface ThemeStanceTransition {
  from: ThemeStance;
  to: ThemeStance;
  count: number;
}

export interface ThemeTrack {
  themeId: string;
  name: string;
  archived: boolean;
  /** Sections tagged with this theme, document order. */
  taggedSectionIds: string[];
  tagCount: number;
  /** tagCount / sectionCount, 0..1. */
  spread: number;
  /** Share of document words in tagged sections. Null unless every
   *  section carries a word count and the total is positive. */
  wordShare: number | null;
  first: { sectionId: string; sectionIndex: number; position: number } | null;
  last: { sectionId: string; sectionIndex: number; position: number } | null;
  /** Longest run of whole untagged sections between first and last
   *  appearance. Null when tagged in fewer than two sections. */
  longestAbsence: number | null;
  /** Reappearances after at least the configured absence. */
  returns: ThemeReturn[];
  endsWithReturn: boolean;
  runs: ThemeRun[];
  longestRun: ThemeRun | null;
  segments: ThemeSegmentProfile[];
  modeCounts: Record<ThemeMode, number>;
  stanceCounts: Record<ThemeStance, number>;
  prominenceCounts: Record<ThemeProminence, number>;
  meanProminence: number | null;
  foregroundCount: number;
  /** foregroundCount / tagCount. */
  foregroundShare: number;
  distinctModes: number;
  distinctStances: number;
  /** Stance of the first / last tagged section in document order. */
  firstStance: ThemeStance | null;
  lastStance: ThemeStance | null;
  /** Adjacent tagged-section stance changes, most frequent first. */
  stanceTransitions: ThemeStanceTransition[];
  /** Adjacent affirms↔contradicts flips, either direction. */
  stanceReversals: number;
  shape: ThemePresenceShape;
  shapeName: string;
  summary: string;
}

export interface AnalyzeThemesOptions {
  /** Absence (whole sections) required for a return. Default 2,
   *  minimum 1. */
  returnAfterAbsentSections?: number;
}

const emptyModeCounts = (): Record<ThemeMode, number> => ({
  stated: 0, enacted: 0, symbolized: 0, embodied: 0, questioned: 0,
  echoed: 0, unspecified: 0,
});
const emptyStanceCounts = (): Record<ThemeStance, number> => ({
  affirms: 0, complicates: 0, contradicts: 0, questions: 0,
  unresolved: 0, unspecified: 0,
});

function buildTrack(
  theme: ThemeDefinition,
  tagsBySection: ReadonlyMap<string, ThemeTag>,
  sections: readonly ThemeSectionRef[],
  returnAfter: number,
  wordTotal: number | null,
): ThemeTrack {
  const presentIndexes: number[] = [];
  const orderedTags: ThemeTag[] = [];
  sections.forEach((section, index) => {
    const tag = tagsBySection.get(section.id);
    if (tag) { presentIndexes.push(index); orderedTags.push(tag); }
  });
  const taggedSectionIds = presentIndexes.map((i) => sections[i].id);
  const tagCount = presentIndexes.length;

  const returns: ThemeReturn[] = [];
  let longestAbsence: number | null = null;
  for (let i = 1; i < presentIndexes.length; i++) {
    const absent = presentIndexes[i] - presentIndexes[i - 1] - 1;
    longestAbsence = longestAbsence === null
      ? absent : Math.max(longestAbsence, absent);
    if (absent >= returnAfter) {
      returns.push({
        themeId: theme.id,
        sectionId: sections[presentIndexes[i]].id,
        sectionIndex: presentIndexes[i],
        position: positionOf(presentIndexes[i], sections.length),
        previousSectionId: sections[presentIndexes[i - 1]].id,
        absentSections: absent,
      });
    }
  }

  const runs: ThemeRun[] = [];
  for (const index of presentIndexes) {
    const current = runs[runs.length - 1];
    if (current && index === current.endIndex + 1) {
      current.endIndex = index;
      current.endSectionId = sections[index].id;
      current.length++;
    } else {
      runs.push({
        startSectionId: sections[index].id,
        endSectionId: sections[index].id,
        startIndex: index,
        endIndex: index,
        length: 1,
      });
    }
  }
  const longestRun = runs.length
    ? runs.reduce((a, b) => (b.length > a.length ? b : a))
    : null;

  const segmentSectionCounts = [0, 0, 0];
  sections.forEach((_, index) => {
    segmentSectionCounts[themeSegmentOf(index, sections.length)]++;
  });
  const segmentTaggedCounts = [0, 0, 0];
  for (const index of presentIndexes) {
    segmentTaggedCounts[themeSegmentOf(index, sections.length)]++;
  }
  const segments: ThemeSegmentProfile[] = THEME_SEGMENTS.map((segment, i) => ({
    segment,
    sectionCount: segmentSectionCounts[i],
    taggedCount: segmentTaggedCounts[i],
    shareOfTheme: share(segmentTaggedCounts[i], tagCount),
    coverage: share(segmentTaggedCounts[i], segmentSectionCounts[i]),
  }));

  const modeCounts = emptyModeCounts();
  const stanceCounts = emptyStanceCounts();
  const prominenceCounts: Record<ThemeProminence, number> = { 1: 0, 2: 0, 3: 0 };
  let prominenceSum = 0;
  for (const tag of orderedTags) {
    modeCounts[tag.mode]++;
    stanceCounts[tag.stance]++;
    prominenceCounts[tag.prominence]++;
    prominenceSum += tag.prominence;
  }

  const transitionCounts = new Map<string, ThemeStanceTransition>();
  let stanceReversals = 0;
  for (let i = 1; i < orderedTags.length; i++) {
    const from = orderedTags[i - 1].stance;
    const to = orderedTags[i].stance;
    if (from === to) continue;
    const key = `${from}|${to}`;
    const entry = transitionCounts.get(key);
    if (entry) entry.count++;
    else transitionCounts.set(key, { from, to, count: 1 });
    if ((from === "affirms" && to === "contradicts") ||
        (from === "contradicts" && to === "affirms")) {
      stanceReversals++;
    }
  }
  const stanceTransitions = [...transitionCounts.values()].sort((a, b) =>
    b.count - a.count ||
    a.from.localeCompare(b.from) || a.to.localeCompare(b.to));

  const firstIndex = presentIndexes[0];
  const lastIndex = presentIndexes[presentIndexes.length - 1];
  const first = tagCount ? {
    sectionId: sections[firstIndex].id,
    sectionIndex: firstIndex,
    position: positionOf(firstIndex, sections.length),
  } : null;
  const last = tagCount ? {
    sectionId: sections[lastIndex].id,
    sectionIndex: lastIndex,
    position: positionOf(lastIndex, sections.length),
  } : null;
  const shape = classifyThemePresenceShape(presentIndexes, sections.length);
  const shapeName = themePresenceShapeById(shape)?.name ?? shape;

  let summary: string;
  if (tagCount === 0) {
    summary = `“${theme.name}” is declared but not tagged in any section yet.`;
  } else if (tagCount === 1) {
    summary = `“${theme.name}” is tagged once, in ` +
      `“${sectionLabel(sections, taggedSectionIds[0])}” ` +
      `(${Math.round((first?.position ?? 0) * 100)}% through the document).`;
  } else {
    summary = `“${theme.name}” is tagged in ${tagCount} of ` +
      `${sections.length} sections (${shapeName.toLowerCase()}), first in ` +
      `“${sectionLabel(sections, taggedSectionIds[0])}”, last in ` +
      `“${sectionLabel(sections, taggedSectionIds[tagCount - 1])}”` +
      (returns.length
        ? `; it returns ${returns.length} time${returns.length === 1 ? "" : "s"} ` +
          `after an absence (longest ${longestAbsence} sections).`
        : ".");
  }

  return {
    themeId: theme.id,
    name: theme.name,
    archived: theme.archived,
    taggedSectionIds,
    tagCount,
    spread: share(tagCount, sections.length),
    wordShare: wordTotal === null
      ? null
      : share(
          presentIndexes.reduce(
            (sum, i) => sum + (sections[i].wordCount ?? 0), 0),
          wordTotal),
    first,
    last,
    longestAbsence,
    returns,
    endsWithReturn: returns.length > 0 &&
      returns[returns.length - 1].sectionIndex === lastIndex,
    runs,
    longestRun,
    segments,
    modeCounts,
    stanceCounts,
    prominenceCounts,
    meanProminence: tagCount ? round2(prominenceSum / tagCount) : null,
    foregroundCount: prominenceCounts[3],
    foregroundShare: share(prominenceCounts[3], tagCount),
    distinctModes: THEME_MODES.filter((m) => modeCounts[m] > 0).length,
    distinctStances: THEME_STANCES.filter((s) => stanceCounts[s] > 0).length,
    firstStance: orderedTags[0]?.stance ?? null,
    lastStance: orderedTags[orderedTags.length - 1]?.stance ?? null,
    stanceTransitions,
    stanceReversals,
    shape,
    shapeName,
    summary,
  };
}

/* ------------------------------------------------------------------ */
/* Section profiles, co-occurrence, concentration                      */
/* ------------------------------------------------------------------ */

export interface ThemeSectionProfile {
  sectionId: string;
  index: number;
  title: string;
  /** Themes tagged here, in theme-definition order. */
  themeIds: string[];
  tagCount: number;
  foregroundThemeIds: string[];
  /** Modes present here, in catalog order. */
  modes: ThemeMode[];
}

export type ThemeCooccurrenceRelation =
  | "never-together"
  | "always-together"
  | "a-within-b"
  | "b-within-a"
  | "overlapping";

export interface ThemeCooccurrence {
  themeAId: string;
  themeBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  unionCount: number;
  /** shared / union, 0..1. */
  jaccard: number;
  onlyACount: number;
  onlyBCount: number;
  relation: ThemeCooccurrenceRelation;
}

export interface ThemeConcentration {
  totalTags: number;
  /** Themes with at least one tag. */
  taggedThemeCount: number;
  topThemeId: string | null;
  /** Largest theme's share of all tags, 0..1. */
  topShare: number;
  /** Shannon entropy of tag shares, in nats. 0 when one theme (or
   *  none) carries every tag; ln(k) when k themes share evenly. */
  entropy: number;
  /** exp(entropy): the number of evenly-tagged themes that would
   *  give the same concentration. A ruler, not a target. */
  effectiveThemeCount: number;
  shares: { themeId: string; tagCount: number; share: number }[];
}

/** Concentration of tagging across themes, from per-theme counts. */
export function themeConcentration(
  counts: readonly { themeId: string; tagCount: number }[],
): ThemeConcentration {
  const positive = counts.filter((c) => c.tagCount > 0);
  const totalTags = positive.reduce((sum, c) => sum + c.tagCount, 0);
  const shares = counts
    .map((c) => ({
      themeId: c.themeId,
      tagCount: c.tagCount,
      share: share(c.tagCount, totalTags),
    }))
    .sort((a, b) => b.tagCount - a.tagCount ||
      a.themeId.localeCompare(b.themeId));
  let entropy = 0;
  for (const c of positive) {
    const p = c.tagCount / totalTags;
    entropy -= p * Math.log(p);
  }
  return {
    totalTags,
    taggedThemeCount: positive.length,
    topThemeId: totalTags ? shares[0].themeId : null,
    topShare: totalTags ? shares[0].share : 0,
    entropy: round4(entropy),
    effectiveThemeCount: totalTags ? round2(Math.exp(entropy)) : 0,
    shares,
  };
}

/* ------------------------------------------------------------------ */
/* Whole-document analysis                                             */
/* ------------------------------------------------------------------ */

export interface ThemeAnalysis {
  tracks: ThemeTrack[];
  sectionProfiles: ThemeSectionProfile[];
  /** Every pair of themes where at least one is tagged, most-shared
   *  first. Pairs of two untagged themes are omitted (no union). */
  cooccurrence: ThemeCooccurrence[];
  concentration: ThemeConcentration;
  sectionCount: number;
  themeCount: number;
  activeThemeCount: number;
  /** Tags that landed on a known theme and section. */
  tagCount: number;
  /** Sections carrying at least one theme tag. */
  taggedSectionCount: number;
  untaggedSectionIds: string[];
  /** taggedSectionCount / sectionCount, 0..1. */
  coverage: number;
  orphanThemeTagCount: number;
  orphanSectionTagCount: number;
  duplicateThemeNames: { key: string; themeIds: string[] }[];
  notes: ThemeDepthNote[];
  /** Plain descriptive sentences about the tagged presence. */
  observations: string[];
}

/** Analyze writer-tagged theme presence across a document. Tags
 *  pointing at unknown themes/sections are counted as orphans and
 *  excluded; duplicate tags for one theme+section keep the later. */
export function analyzeThemes(
  themes: readonly ThemeDefinition[],
  tags: readonly ThemeTag[],
  sections: readonly ThemeSectionRef[],
  options: AnalyzeThemesOptions = {},
): ThemeAnalysis {
  const requested = options.returnAfterAbsentSections;
  const returnAfter = requested !== undefined && Number.isFinite(requested)
    ? Math.max(1, Math.trunc(requested))
    : DEFAULT_THEME_RETURN_ABSENT_SECTIONS;

  const themeIds = new Set(themes.map((t) => t.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const tagsByTheme = new Map<string, Map<string, ThemeTag>>();
  let orphanThemeTagCount = 0;
  let orphanSectionTagCount = 0;
  for (const tag of tags) {
    if (!themeIds.has(tag.themeId)) { orphanThemeTagCount++; continue; }
    if (!sectionIds.has(tag.sectionId)) { orphanSectionTagCount++; continue; }
    let bySection = tagsByTheme.get(tag.themeId);
    if (!bySection) { bySection = new Map(); tagsByTheme.set(tag.themeId, bySection); }
    bySection.set(tag.sectionId, tag); // later tag wins, as sanitize
  }

  const wordTotal = sections.length > 0 &&
      sections.every((s) => s.wordCount !== null)
    ? sections.reduce((sum, s) => sum + (s.wordCount ?? 0), 0)
    : null;

  const tracks = themes.map((theme) => buildTrack(
    theme,
    tagsByTheme.get(theme.id) ?? new Map(),
    sections,
    returnAfter,
    wordTotal !== null && wordTotal > 0 ? wordTotal : null,
  ));
  const tagCount = tracks.reduce((sum, t) => sum + t.tagCount, 0);

  const sectionProfiles: ThemeSectionProfile[] = sections.map((section, index) => {
    const themeIdsHere: string[] = [];
    const foregroundThemeIds: string[] = [];
    const modesHere = new Set<ThemeMode>();
    for (const theme of themes) {
      const tag = tagsByTheme.get(theme.id)?.get(section.id);
      if (!tag) continue;
      themeIdsHere.push(theme.id);
      if (tag.prominence === 3) foregroundThemeIds.push(theme.id);
      modesHere.add(tag.mode);
    }
    return {
      sectionId: section.id,
      index,
      title: section.title,
      themeIds: themeIdsHere,
      tagCount: themeIdsHere.length,
      foregroundThemeIds,
      modes: THEME_MODES.filter((m) => modesHere.has(m)),
    };
  });
  const untaggedSectionIds = sectionProfiles
    .filter((p) => p.tagCount === 0).map((p) => p.sectionId);

  const cooccurrence: ThemeCooccurrence[] = [];
  for (let a = 0; a < tracks.length; a++) {
    for (let b = a + 1; b < tracks.length; b++) {
      const setA = new Set(tracks[a].taggedSectionIds);
      const setB = new Set(tracks[b].taggedSectionIds);
      const sharedSectionIds = tracks[a].taggedSectionIds
        .filter((id) => setB.has(id));
      const unionCount = setA.size + setB.size - sharedSectionIds.length;
      if (unionCount === 0) continue;
      const onlyACount = setA.size - sharedSectionIds.length;
      const onlyBCount = setB.size - sharedSectionIds.length;
      const relation: ThemeCooccurrenceRelation =
        sharedSectionIds.length === 0 ? "never-together"
        : onlyACount === 0 && onlyBCount === 0 ? "always-together"
        : onlyACount === 0 ? "a-within-b"
        : onlyBCount === 0 ? "b-within-a"
        : "overlapping";
      cooccurrence.push({
        themeAId: tracks[a].themeId,
        themeBId: tracks[b].themeId,
        sharedSectionIds,
        sharedCount: sharedSectionIds.length,
        unionCount,
        jaccard: share(sharedSectionIds.length, unionCount),
        onlyACount,
        onlyBCount,
        relation,
      });
    }
  }
  cooccurrence.sort((x, y) =>
    y.sharedCount - x.sharedCount ||
    y.jaccard - x.jaccard ||
    x.themeAId.localeCompare(y.themeAId) ||
    x.themeBId.localeCompare(y.themeBId));

  const byNameKey = new Map<string, string[]>();
  for (const theme of themes) {
    const key = themeNameKey(theme.name);
    const group = byNameKey.get(key);
    if (group) group.push(theme.id); else byNameKey.set(key, [theme.id]);
  }
  const duplicateThemeNames = [...byNameKey.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([key, ids]) => ({ key, themeIds: ids }))
    .sort((x, y) => x.key.localeCompare(y.key));

  const notes: ThemeDepthNote[] = [];
  if (orphanThemeTagCount > 0) {
    notes.push({
      code: "orphan-theme-tag", severity: "warn", refId: null,
      message: `${orphanThemeTagCount} tag${orphanThemeTagCount === 1 ? "" : "s"} ` +
        "point at a theme that no longer exists and were excluded.",
    });
  }
  if (orphanSectionTagCount > 0) {
    notes.push({
      code: "orphan-section-tag", severity: "warn", refId: null,
      message: `${orphanSectionTagCount} tag${orphanSectionTagCount === 1 ? "" : "s"} ` +
        "point at a section that no longer exists and were excluded.",
    });
  }
  for (const dup of duplicateThemeNames) {
    notes.push({
      code: "duplicate-theme-name", severity: "warn", refId: dup.themeIds[0],
      message: `${dup.themeIds.length} themes share the name “${dup.key}”; ` +
        "their tags are tracked separately by id.",
    });
  }
  for (const theme of themes) {
    const track = tracks.find((t) => t.themeId === theme.id);
    if (track && track.tagCount === 0 && !theme.archived) {
      notes.push({
        code: "theme-never-tagged", severity: "info", refId: theme.id,
        message: `“${theme.name}” is declared but not tagged in any section yet.`,
      });
    }
    if (!theme.statement && !theme.question) {
      notes.push({
        code: "theme-without-statement", severity: "info", refId: theme.id,
        message: `“${theme.name}” has no statement or question recorded; ` +
          "stance tags have nothing written to be relative to.",
      });
    }
    if (theme.archived && track && track.tagCount > 0) {
      notes.push({
        code: "archived-theme-tagged", severity: "info", refId: theme.id,
        message: `“${theme.name}” is archived and still tagged in ` +
          `${track.tagCount} section${track.tagCount === 1 ? "" : "s"}; ` +
          "it is included in every count.",
      });
    }
  }
  if (sections.length > 0 && untaggedSectionIds.length > 0 && tagCount > 0) {
    notes.push({
      code: "sections-untagged", severity: "info", refId: null,
      message: `${untaggedSectionIds.length} of ${sections.length} sections ` +
        "carry no theme tag; presence describes tagged sections only.",
    });
  }

  const observations: string[] = [];
  if (themes.length === 0) {
    observations.push("No themes are declared yet.");
  } else if (sections.length === 0) {
    observations.push("The document has no sections yet.");
  } else if (tagCount === 0) {
    observations.push(
      `${themes.length} theme${themes.length === 1 ? " is" : "s are"} declared ` +
      "and none is tagged yet; tag presence section by section to see the tracks.");
  } else {
    const taggedSections = sections.length - untaggedSectionIds.length;
    observations.push(
      `${tagCount} theme tag${tagCount === 1 ? "" : "s"} across ` +
      `${taggedSections} of ${sections.length} sections.`);
    const bySpread = [...tracks].filter((t) => t.tagCount > 0)
      .sort((a, b) => b.tagCount - a.tagCount ||
        a.themeId.localeCompare(b.themeId));
    const widest = bySpread[0];
    observations.push(
      `Widest presence is “${widest.name}” in ${widest.tagCount} sections ` +
      `(${widest.shapeName.toLowerCase()}).`);
    const bookended = tracks.filter((t) => t.shape === "bookended");
    if (bookended.length) {
      observations.push(
        `Bookended: ${bookended.map((t) => `“${t.name}”`).join(", ")} — ` +
        "present at both ends, untagged through the middle.");
    }
    const together = cooccurrence.find((c) => c.relation === "always-together");
    if (together) {
      const nameOf = (id: string) =>
        themes.find((t) => t.id === id)?.name ?? id;
      observations.push(
        `“${nameOf(together.themeAId)}” and “${nameOf(together.themeBId)}” ` +
        `are tagged in exactly the same ${together.sharedCount} sections.`);
    }
    const reversals = tracks.reduce((sum, t) => sum + t.stanceReversals, 0);
    if (reversals > 0) {
      observations.push(
        `${reversals} stance reversal${reversals === 1 ? "" : "s"} ` +
        "(affirms directly to contradicts, or back) between adjacent tagged sections.");
    }
  }

  return {
    tracks,
    sectionProfiles,
    cooccurrence,
    concentration: themeConcentration(
      tracks.map((t) => ({ themeId: t.themeId, tagCount: t.tagCount }))),
    sectionCount: sections.length,
    themeCount: themes.length,
    activeThemeCount: themes.filter((t) => !t.archived).length,
    tagCount,
    taggedSectionCount: sections.length - untaggedSectionIds.length,
    untaggedSectionIds,
    coverage: share(sections.length - untaggedSectionIds.length, sections.length),
    orphanThemeTagCount,
    orphanSectionTagCount,
    duplicateThemeNames,
    notes,
    observations,
  };
}

/** One theme's track from an analysis, or null. */
export function themeTrackFor(
  analysis: ThemeAnalysis,
  themeId: string,
): ThemeTrack | null {
  return analysis.tracks.find((t) => t.themeId === themeId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Cue-word surface scan (evidence, never presence)                    */
/* ------------------------------------------------------------------ */

export interface ThemeSectionText {
  sectionId: string;
  text: string;
}

export interface ThemeCueHit {
  themeId: string;
  sectionId: string;
  /** Index of the section in the supplied text order. */
  sectionIndex: number;
  /** Character offsets within the section text, [start, end). */
  start: number;
  end: number;
  /** 0-based line within the section text. */
  line: number;
  /** The text as written in the document. */
  matchedText: string;
  /** The declared cue word/phrase that matched. */
  cueWord: string;
}

export interface ThemeCueThemeTotal {
  themeId: string;
  hitCount: number;
  /** Sections with at least one hit, in supplied text order. */
  sectionIds: string[];
  /** Hit count per section, aligned with the supplied texts. */
  countsBySection: number[];
}

export interface ThemeCueScan {
  /** All hits, text order then offset then theme id. */
  hits: ThemeCueHit[];
  byTheme: ThemeCueThemeTotal[];
  sectionCount: number;
}

const WORD_CHAR = /[\p{L}\p{N}_]/u;
const escapeRegExp = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface CueCandidate extends ThemeCueHit {
  cueLength: number;
}

/** All raw matches of one cue in one section, whole-word/phrase
 *  bounded, case-insensitive. A trailing possessive ("grief's") is
 *  allowed and excluded from the span. */
function findCueMatches(
  themeId: string,
  cueWord: string,
  section: ThemeSectionText,
  sectionIndex: number,
): CueCandidate[] {
  const text = section.text ?? "";
  if (!text || !cueWord) return [];
  // Flexible whitespace inside phrases ("letting   go", line breaks).
  const pattern = cueWord.split(/\s+/).map(escapeRegExp).join("\\s+");
  const regex = new RegExp(pattern, "giu");
  const firstIsWord = WORD_CHAR.test(cueWord[0]);
  const lastIsWord = WORD_CHAR.test(cueWord[cueWord.length - 1]);
  const newlines: number[] = [];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") newlines.push(i);
  const lineAt = (offset: number): number => {
    let lo = 0, hi = newlines.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (newlines[mid] < offset) lo = mid + 1; else hi = mid;
    }
    return lo;
  };
  const out: CueCandidate[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[0].length === 0) { regex.lastIndex++; continue; }
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";
    const beforeOk = !firstIsWord || !WORD_CHAR.test(before);
    const possessive = lastIsWord &&
      /^['’](?:s(?![\p{L}\p{N}_])|(?![\p{L}\p{N}_]))/u
        .test(text.slice(end, end + 3));
    const afterOk = !lastIsWord || !WORD_CHAR.test(after) || possessive;
    if (!beforeOk || !afterOk) continue;
    out.push({
      themeId,
      sectionId: section.sectionId,
      sectionIndex,
      start,
      end,
      line: lineAt(start),
      matchedText: match[0],
      cueWord,
      cueLength: cueWord.length,
    });
  }
  return out;
}

/** Count cue-word hits per theme. Overlaps resolve longest-cue-wins
 *  WITHIN a theme; themes are scanned independently, so one word may
 *  cue two themes and is counted for both. Themes without cue words
 *  report zero hits — that is "no cues declared", not "absent". */
export function scanThemeCues(
  themes: readonly ThemeDefinition[],
  texts: readonly ThemeSectionText[],
): ThemeCueScan {
  const hits: ThemeCueHit[] = [];
  const byTheme: ThemeCueThemeTotal[] = [];

  for (const theme of themes) {
    const candidates: CueCandidate[] = [];
    texts.forEach((section, sectionIndex) => {
      for (const cueWord of theme.cueWords) {
        candidates.push(...findCueMatches(theme.id, cueWord, section, sectionIndex));
      }
    });
    const ranked = candidates.sort((a, b) =>
      a.sectionIndex - b.sectionIndex ||
      b.cueLength - a.cueLength ||
      a.start - b.start ||
      a.cueWord.localeCompare(b.cueWord));
    const accepted: CueCandidate[] = [];
    const takenBySection = new Map<number, { start: number; end: number }[]>();
    for (const c of ranked) {
      const taken = takenBySection.get(c.sectionIndex) ?? [];
      if (taken.some((t) => c.start < t.end && t.start < c.end)) continue;
      taken.push({ start: c.start, end: c.end });
      takenBySection.set(c.sectionIndex, taken);
      accepted.push(c);
    }
    const mine = accepted
      .sort((a, b) => a.sectionIndex - b.sectionIndex || a.start - b.start)
      .map(({ cueLength: _cueLength, ...hit }) => hit);
    hits.push(...mine);
    const countsBySection = texts.map(() => 0);
    for (const hit of mine) countsBySection[hit.sectionIndex]++;
    byTheme.push({
      themeId: theme.id,
      hitCount: mine.length,
      sectionIds: texts
        .filter((_, i) => countsBySection[i] > 0)
        .map((s) => s.sectionId),
      countsBySection,
    });
  }

  hits.sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    a.start - b.start ||
    a.themeId.localeCompare(b.themeId));
  return { hits, byTheme, sectionCount: texts.length };
}

/** Cue hits for one section (for highlighting), optionally one theme. */
export function themeCueHitsInSection(
  scan: ThemeCueScan,
  sectionId: string,
  themeId?: string,
): ThemeCueHit[] {
  return scan.hits.filter((h) =>
    h.sectionId === sectionId &&
    (themeId === undefined || h.themeId === themeId));
}

export interface ThemeCueCoverageEntry {
  themeId: string;
  hasCueWords: boolean;
  cueHitCount: number;
  /** Tagged sections that also contain a cue hit. */
  taggedWithCueSectionIds: string[];
  /** Tagged with no cue hit: presence carried without the surface
   *  words — enacted or symbolized themes often look like this. */
  taggedWithoutCueSectionIds: string[];
  /** Cue hits in untagged sections: places to look, not proof the
   *  theme is present there. */
  cueWithoutTagSectionIds: string[];
  neitherCount: number;
}

export interface ThemeCueCoverage {
  entries: ThemeCueCoverageEntry[];
  notes: ThemeDepthNote[];
}

/** Cross-tabulate writer tags against cue hits, per theme, over the
 *  given sections. Sections are the document order; the scan's texts
 *  are matched by section id, so a section missing from the scan
 *  simply has no hits. */
export function themeCueCoverage(
  themes: readonly ThemeDefinition[],
  tags: readonly ThemeTag[],
  sections: readonly ThemeSectionRef[],
  scan: ThemeCueScan,
): ThemeCueCoverage {
  const sectionIds = new Set(sections.map((s) => s.id));
  const entries: ThemeCueCoverageEntry[] = [];
  const notes: ThemeDepthNote[] = [];

  for (const theme of themes) {
    const tagged = new Set(
      tags
        .filter((t) => t.themeId === theme.id && sectionIds.has(t.sectionId))
        .map((t) => t.sectionId));
    const total = scan.byTheme.find((t) => t.themeId === theme.id);
    const cued = new Set(
      (total?.sectionIds ?? []).filter((id) => sectionIds.has(id)));
    const taggedWithCueSectionIds: string[] = [];
    const taggedWithoutCueSectionIds: string[] = [];
    const cueWithoutTagSectionIds: string[] = [];
    let neitherCount = 0;
    for (const section of sections) {
      const isTagged = tagged.has(section.id);
      const hasCue = cued.has(section.id);
      if (isTagged && hasCue) taggedWithCueSectionIds.push(section.id);
      else if (isTagged) taggedWithoutCueSectionIds.push(section.id);
      else if (hasCue) cueWithoutTagSectionIds.push(section.id);
      else neitherCount++;
    }
    entries.push({
      themeId: theme.id,
      hasCueWords: theme.cueWords.length > 0,
      cueHitCount: total?.hitCount ?? 0,
      taggedWithCueSectionIds,
      taggedWithoutCueSectionIds,
      cueWithoutTagSectionIds,
      neitherCount,
    });
    if (theme.cueWords.length > 0 && cueWithoutTagSectionIds.length > 0) {
      notes.push({
        code: "cue-without-tag", severity: "info", refId: theme.id,
        message: `Cue words for “${theme.name}” appear in ` +
          `${cueWithoutTagSectionIds.length} untagged ` +
          `section${cueWithoutTagSectionIds.length === 1 ? "" : "s"}; ` +
          "a cue hit is a place to look, not theme presence.",
      });
    }
    if (theme.cueWords.length > 0 && taggedWithoutCueSectionIds.length > 0) {
      notes.push({
        code: "tag-without-cue", severity: "info", refId: theme.id,
        message: `“${theme.name}” is tagged in ` +
          `${taggedWithoutCueSectionIds.length} ` +
          `section${taggedWithoutCueSectionIds.length === 1 ? "" : "s"} ` +
          "with no cue word present; the theme is carried without its surface words there.",
      });
    }
  }
  return { entries, notes };
}

/* ------------------------------------------------------------------ */
/* Chapter / kind group profiles                                       */
/* ------------------------------------------------------------------ */

export interface ThemeGroupProfile {
  /** Chapter id or kind; "" is the ungrouped bucket. */
  groupId: string;
  sectionCount: number;
  taggedSectionCount: number;
  /** Tag count per theme id (only themes tagged in this group). */
  themeCounts: Record<string, number>;
  /** Themes tied for the highest count here; empty when untagged. */
  dominantThemeIds: string[];
}

/** Theme presence grouped by chapter or by section kind, in first-
 *  appearance order of the groups. */
export function themeGroupProfiles(
  themes: readonly ThemeDefinition[],
  tags: readonly ThemeTag[],
  sections: readonly ThemeSectionRef[],
  groupBy: "chapter" | "kind",
): ThemeGroupProfile[] {
  const themeIds = new Set(themes.map((t) => t.id));
  const tagsBySection = new Map<string, Set<string>>();
  for (const tag of tags) {
    if (!themeIds.has(tag.themeId)) continue;
    let set = tagsBySection.get(tag.sectionId);
    if (!set) { set = new Set(); tagsBySection.set(tag.sectionId, set); }
    set.add(tag.themeId);
  }
  const groups = new Map<string, ThemeGroupProfile>();
  for (const section of sections) {
    const groupId = groupBy === "chapter" ? section.chapterId : section.kind;
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupId, sectionCount: 0, taggedSectionCount: 0,
        themeCounts: {}, dominantThemeIds: [],
      };
      groups.set(groupId, group);
    }
    group.sectionCount++;
    const here = tagsBySection.get(section.id);
    if (here && here.size > 0) {
      group.taggedSectionCount++;
      for (const themeId of here) {
        group.themeCounts[themeId] = (group.themeCounts[themeId] ?? 0) + 1;
      }
    }
  }
  for (const group of groups.values()) {
    const counts = Object.entries(group.themeCounts);
    if (counts.length) {
      const max = Math.max(...counts.map(([, n]) => n));
      group.dominantThemeIds = themes
        .map((t) => t.id)
        .filter((id) => group.themeCounts[id] === max);
    }
  }
  return [...groups.values()];
}

/* ------------------------------------------------------------------ */
/* Combined report                                                     */
/* ------------------------------------------------------------------ */

export interface ThemeDepthInput {
  themes: readonly ThemeDefinition[];
  tags: readonly ThemeTag[];
  sections: readonly ThemeSectionRef[];
  /** Section texts for the cue scan; omit to skip cue derivations. */
  texts?: readonly ThemeSectionText[];
  options?: AnalyzeThemesOptions;
}

export interface ThemeDepthReport {
  headline: {
    themeCount: number;
    activeThemeCount: number;
    sectionCount: number;
    tagCount: number;
    taggedSectionCount: number;
    coverage: number;
    topThemeId: string | null;
    topShare: number;
    effectiveThemeCount: number;
    cueHitCount: number | null;
  };
  analysis: ThemeAnalysis;
  cueScan: ThemeCueScan | null;
  cueCoverage: ThemeCueCoverage | null;
  byChapter: ThemeGroupProfile[];
  byKind: ThemeGroupProfile[];
  notes: ThemeDepthNote[];
}

export function buildThemeDepthReport(
  input: ThemeDepthInput,
): ThemeDepthReport {
  const analysis = analyzeThemes(
    input.themes, input.tags, input.sections, input.options ?? {});
  const cueScan = input.texts
    ? scanThemeCues(input.themes, input.texts) : null;
  const cueCoverage = cueScan
    ? themeCueCoverage(input.themes, input.tags, input.sections, cueScan)
    : null;
  return {
    headline: {
      themeCount: analysis.themeCount,
      activeThemeCount: analysis.activeThemeCount,
      sectionCount: analysis.sectionCount,
      tagCount: analysis.tagCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      topThemeId: analysis.concentration.topThemeId,
      topShare: analysis.concentration.topShare,
      effectiveThemeCount: analysis.concentration.effectiveThemeCount,
      cueHitCount: cueScan ? cueScan.hits.length : null,
    },
    analysis,
    cueScan,
    cueCoverage,
    byChapter: themeGroupProfiles(
      input.themes, input.tags, input.sections, "chapter"),
    byKind: themeGroupProfiles(
      input.themes, input.tags, input.sections, "kind"),
    notes: [...analysis.notes, ...(cueCoverage?.notes ?? [])],
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface ThemeTrackDelta {
  themeId: string;
  name: string;
  tagCountBefore: number;
  tagCountAfter: number;
  tagCountDelta: number;
  spreadBefore: number;
  spreadAfter: number;
  shapeBefore: ThemePresenceShape;
  shapeAfter: ThemePresenceShape;
  shapeChanged: boolean;
}

export interface ThemeAnalysisComparison {
  /** Themes present in both snapshots, largest absolute change first. */
  deltas: ThemeTrackDelta[];
  addedThemeIds: string[];
  removedThemeIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  tagCountBefore: number;
  tagCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareThemeAnalyses(
  before: ThemeAnalysis,
  after: ThemeAnalysis,
): ThemeAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.themeId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.themeId, t]));
  const deltas: ThemeTrackDelta[] = [];
  for (const [themeId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(themeId);
    if (!beforeTrack) continue;
    deltas.push({
      themeId,
      name: afterTrack.name,
      tagCountBefore: beforeTrack.tagCount,
      tagCountAfter: afterTrack.tagCount,
      tagCountDelta: afterTrack.tagCount - beforeTrack.tagCount,
      spreadBefore: beforeTrack.spread,
      spreadAfter: afterTrack.spread,
      shapeBefore: beforeTrack.shape,
      shapeAfter: afterTrack.shape,
      shapeChanged: beforeTrack.shape !== afterTrack.shape,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.tagCountDelta) - Math.abs(a.tagCountDelta) ||
    a.themeId.localeCompare(b.themeId));
  return {
    deltas,
    addedThemeIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedThemeIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    tagCountBefore: before.tagCount,
    tagCountAfter: after.tagCount,
  };
}
