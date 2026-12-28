// Revision color layer (M5 / S4 phase 2) — the industry draft-color
// system: each rewrite draft gets a page color (white original, then
// blue, pink, yellow, green, goldenrod, buff, salmon, cherry, tan, then
// the cycle repeats as "double blue", "double pink", ...). Writers tag
// changed material with the current draft color so a reader can see at a
// glance what changed since the last draft, filter to just the new
// pages, or highlight one color over a dimmed script.
//
// This module is the pure logic layer: color order/labels, an immutable
// tag layer keyed by element index, filter/highlight/summary views, and
// JSON serialization for document metadata. Rendering is the view lane's
// job; revisionClassName() + panels.css give it stable hooks.
//
// Known limit (honest): tags anchor to element indexes, which shift when
// elements are inserted/deleted above them. The coordinator should
// re-anchor tags on structural edits (or store them per section) — this
// layer deliberately does not guess at element identity.

import type { ScreenplayElement } from "./fountain";

export type RevisionColor =
  | "white"
  | "blue"
  | "pink"
  | "yellow"
  | "green"
  | "goldenrod"
  | "buff"
  | "salmon"
  | "cherry"
  | "tan";

export interface RevisionColorInfo {
  id: RevisionColor;
  label: string;
  /** Pastel page tint (swatch / left border). Original values chosen to
   *  read as the named paper colors on both dark and light themes. */
  swatch: string;
}

/** Draft order: index 0 is the original (white) draft. */
export const REVISION_COLORS: readonly RevisionColorInfo[] = [
  { id: "white", label: "White", swatch: "#e8e6df" },
  { id: "blue", label: "Blue", swatch: "#7bb8e8" },
  { id: "pink", label: "Pink", swatch: "#e88bb0" },
  { id: "yellow", label: "Yellow", swatch: "#e8d44b" },
  { id: "green", label: "Green", swatch: "#7bc47f" },
  { id: "goldenrod", label: "Goldenrod", swatch: "#e0a83c" },
  { id: "buff", label: "Buff", swatch: "#d9c29a" },
  { id: "salmon", label: "Salmon", swatch: "#f09a7a" },
  { id: "cherry", label: "Cherry", swatch: "#e05a6b" },
  { id: "tan", label: "Tan", swatch: "#b49a72" },
];

const COLOR_IDS = new Set<string>(REVISION_COLORS.map((c) => c.id));

export function isRevisionColor(value: unknown): value is RevisionColor {
  return typeof value === "string" && COLOR_IDS.has(value);
}

export function revisionColorInfo(color: RevisionColor): RevisionColorInfo {
  return REVISION_COLORS.find((c) => c.id === color) ?? REVISION_COLORS[0];
}

/**
 * Color for a 0-based draft number. Draft 0 = white original; drafts
 * 1..9 run blue..tan; draft 10 restarts at blue ("double blue"), etc.
 * White never repeats — a revised draft is never white again.
 */
export function revisionColorForDraft(draft: number): RevisionColor {
  if (!Number.isFinite(draft) || draft <= 0) return "white";
  const cycleLength = REVISION_COLORS.length - 1; // blue..tan
  return REVISION_COLORS[1 + ((Math.floor(draft) - 1) % cycleLength)].id;
}

/** "White", "Blue", ..., "Double Blue", "Triple Pink", ... */
export function revisionLabelForDraft(draft: number): string {
  const color = revisionColorInfo(revisionColorForDraft(draft));
  if (draft <= 0) return color.label;
  const cycle = Math.floor((Math.floor(draft) - 1) / (REVISION_COLORS.length - 1));
  if (cycle === 0) return color.label;
  const prefix =
    cycle === 1 ? "Double" : cycle === 2 ? "Triple" : `${cycle + 1}x`;
  return `${prefix} ${color.label}`;
}

/** Next color in the cycle (white -> blue -> ... -> tan -> blue). */
export function nextRevisionColor(current: RevisionColor): RevisionColor {
  const index = REVISION_COLORS.findIndex((c) => c.id === current);
  if (index === -1 || index === REVISION_COLORS.length - 1) {
    return REVISION_COLORS[1].id; // tan (or unknown) wraps to blue, not white
  }
  return REVISION_COLORS[index + 1].id;
}

// ---------------------------------------------------------------------------
// Tag layer
// ---------------------------------------------------------------------------

export interface RevisionTag {
  color: RevisionColor;
  /** Draft number the change belongs to, when known. */
  draft?: number;
  note?: string;
}

/** elementIndex -> tag. Treat as immutable; helpers return new maps. */
export type RevisionLayer = ReadonlyMap<number, RevisionTag>;

export const EMPTY_REVISION_LAYER: RevisionLayer = new Map();

function isValidIndex(index: number): boolean {
  return Number.isInteger(index) && index >= 0;
}

/** New layer with `indexes` tagged `color` (existing tags replaced). */
export function tagRevision(
  layer: RevisionLayer,
  indexes: Iterable<number>,
  color: RevisionColor,
  options: { draft?: number; note?: string } = {},
): RevisionLayer {
  const next = new Map(layer);
  for (const index of indexes) {
    if (!isValidIndex(index)) continue;
    const tag: RevisionTag = { color };
    if (options.draft !== undefined) tag.draft = options.draft;
    if (options.note !== undefined) tag.note = options.note;
    next.set(index, tag);
  }
  return next;
}

/** New layer with tags removed (all of them when indexes omitted). */
export function clearRevisionTags(
  layer: RevisionLayer,
  indexes?: Iterable<number>,
): RevisionLayer {
  if (!indexes) return new Map();
  const next = new Map(layer);
  for (const index of indexes) next.delete(index);
  return next;
}

// ---------------------------------------------------------------------------
// Views over elements + layer
// ---------------------------------------------------------------------------

export interface RevisedElement {
  element: ScreenplayElement;
  /** Index into the script's elements (stable jump-to target). */
  elementIndex: number;
  revision: RevisionTag | null;
}

export function withRevisions(
  elements: readonly ScreenplayElement[],
  layer: RevisionLayer,
): RevisedElement[] {
  return elements.map((element, elementIndex) => ({
    element,
    elementIndex,
    revision: layer.get(elementIndex) ?? null,
  }));
}

export type RevisionFilter =
  | "all"
  | "tagged"
  | "untagged"
  | readonly RevisionColor[];

/** Elements matching the filter, original indexes preserved. */
export function filterByRevision(
  elements: readonly ScreenplayElement[],
  layer: RevisionLayer,
  filter: RevisionFilter,
): RevisedElement[] {
  const all = withRevisions(elements, layer);
  if (filter === "all") return all;
  if (filter === "tagged") return all.filter((item) => item.revision !== null);
  if (filter === "untagged") return all.filter((item) => item.revision === null);
  const colors = new Set(filter);
  return all.filter(
    (item) => item.revision !== null && colors.has(item.revision.color),
  );
}

export interface HighlightedElement extends RevisedElement {
  /** Matches the active color (or everything, when no color is active). */
  highlighted: boolean;
  /** Not highlighted while a color is active: render dimmed. */
  dimmed: boolean;
}

/**
 * Highlight view: with an active color, its elements stay full-strength
 * and everything else dims; with null, nothing dims.
 */
export function highlightRevision(
  elements: readonly ScreenplayElement[],
  layer: RevisionLayer,
  activeColor: RevisionColor | null,
): HighlightedElement[] {
  return withRevisions(elements, layer).map((item) => {
    const highlighted =
      activeColor === null || item.revision?.color === activeColor;
    return { ...item, highlighted, dimmed: !highlighted };
  });
}

export interface RevisionSummaryEntry {
  color: RevisionColor;
  label: string;
  count: number;
  /** Share of all elements, 0..1. */
  share: number;
}

export interface RevisionSummary {
  total: number;
  tagged: number;
  untagged: number;
  /** Only colors actually present, in draft order. */
  byColor: RevisionSummaryEntry[];
}

export function revisionSummary(
  elements: readonly ScreenplayElement[],
  layer: RevisionLayer,
): RevisionSummary {
  const counts = new Map<RevisionColor, number>();
  let tagged = 0;
  elements.forEach((_, index) => {
    const tag = layer.get(index);
    if (!tag) return;
    tagged += 1;
    counts.set(tag.color, (counts.get(tag.color) ?? 0) + 1);
  });
  const total = elements.length;
  return {
    total,
    tagged,
    untagged: total - tagged,
    byColor: REVISION_COLORS.filter((info) => counts.has(info.id)).map(
      (info) => ({
        color: info.id,
        label: info.label,
        count: counts.get(info.id) ?? 0,
        share: total === 0 ? 0 : (counts.get(info.id) ?? 0) / total,
      }),
    ),
  };
}

// ---------------------------------------------------------------------------
// Serialization (document metadata) + CSS hook
// ---------------------------------------------------------------------------

/** JSON-safe form: [{index, color, draft?, note?}] sorted by index. */
export function serializeRevisionLayer(
  layer: RevisionLayer,
): Array<{ index: number; color: RevisionColor; draft?: number; note?: string }> {
  return [...layer.entries()]
    .filter(([index]) => isValidIndex(index))
    .sort((a, b) => a[0] - b[0])
    .map(([index, tag]) => {
      const entry: { index: number; color: RevisionColor; draft?: number; note?: string } =
        { index, color: tag.color };
      if (tag.draft !== undefined) entry.draft = tag.draft;
      if (tag.note !== undefined) entry.note = tag.note;
      return entry;
    });
}

/** Inverse of serializeRevisionLayer. Never throws; junk entries drop. */
export function parseRevisionLayer(value: unknown): RevisionLayer {
  const layer = new Map<number, RevisionTag>();
  if (!Array.isArray(value)) return layer;
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as Record<string, unknown>;
    if (!isValidIndex(record.index as number)) continue;
    if (!isRevisionColor(record.color)) continue;
    const tag: RevisionTag = { color: record.color };
    if (typeof record.draft === "number" && Number.isFinite(record.draft)) {
      tag.draft = record.draft;
    }
    if (typeof record.note === "string") tag.note = record.note;
    layer.set(record.index as number, tag);
  }
  return layer;
}

/** Stable class hook: "vp-screenplay__revision vp-screenplay__revision--blue". */
export function revisionClassName(color: RevisionColor): string {
  return `vp-screenplay__revision vp-screenplay__revision--${color}`;
}
