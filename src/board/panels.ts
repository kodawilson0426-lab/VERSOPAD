// VersoPad S3 phase 2 — pure logic behind BinderPanel / EntityPanel /
// GoalEditor / BoardView touch drag. No DOM, no React, no bridge:
// components render this, coordinators persist through callbacks.
// Everything deterministic; inputs never mutated.

import type { DocumentType } from "../contract";
import { docTypeDefaults } from "./board";
import {
  collectTags, filterDocuments, groupDocuments, normalizeBinderDocs,
  normalizeTag, normalizeTags,
} from "./binder";
import type {
  BinderDocument, BinderGroup, BinderGroupBy, BinderSort, NamedCount,
  NormalizedBinderDoc,
} from "./binder";
import { ENTITY_KINDS, consistencyIssues } from "./entities";
import type {
  BoardEntity, CreateEntityInput, EntityContinuity, EntityKind,
} from "./entities";
import type { BoardSectionInput } from "./board";
import { summarizeGoals } from "./goals";
import type { BinderGoalSummary } from "./goals";

/* ---------------- Folder tree ---------------- */

export interface FolderTreeNode {
  path: string;          // "Albums/2026"
  name: string;          // "2026"
  depth: number;         // 0 = top level
  directCount: number;   // docs filed exactly here
  subtreeCount: number;  // docs here + nested children
  children: FolderTreeNode[];
}

/** Nested folder tree incl. implicit parents ("Albums/2026" creates an
 *  "Albums" node even with no docs filed directly in it). Alpha-sorted. */
export function buildFolderTree(
  docs: readonly NormalizedBinderDoc[],
): FolderTreeNode[] {
  const roots: FolderTreeNode[] = [];
  const byPath = new Map<string, FolderTreeNode>();
  const nodeFor = (path: string): FolderTreeNode => {
    const existing = byPath.get(path);
    if (existing) return existing;
    const parts = path.split("/");
    const node: FolderTreeNode = {
      path, name: parts[parts.length - 1], depth: parts.length - 1,
      directCount: 0, subtreeCount: 0, children: [],
    };
    byPath.set(path, node);
    if (parts.length === 1) roots.push(node);
    else nodeFor(parts.slice(0, -1).join("/")).children.push(node);
    return node;
  };
  for (const doc of docs) {
    if (!doc.folder) continue;
    nodeFor(doc.folder).directCount++;
    const parts = doc.folder.split("/");
    for (let i = 1; i <= parts.length; i++) {
      nodeFor(parts.slice(0, i).join("/")).subtreeCount++;
    }
  }
  const sortTree = (nodes: FolderTreeNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    nodes.forEach((n) => sortTree(n.children));
  };
  sortTree(roots);
  return roots;
}

/** Every folder path in use incl. parents, alpha-sorted (move menus). */
export function folderPaths(docs: readonly NormalizedBinderDoc[]): string[] {
  const paths = new Set<string>();
  for (const doc of docs) {
    if (!doc.folder) continue;
    const parts = doc.folder.split("/");
    for (let i = 1; i <= parts.length; i++) paths.add(parts.slice(0, i).join("/"));
  }
  return [...paths].sort((a, b) => a.localeCompare(b));
}

/** Visible tree rows given the collapsed set (default: all expanded). */
export function flattenFolderTree(
  nodes: readonly FolderTreeNode[],
  collapsed: ReadonlySet<string> = new Set(),
): FolderTreeNode[] {
  const out: FolderTreeNode[] = [];
  const walk = (list: readonly FolderTreeNode[]) => {
    for (const node of list) {
      out.push(node);
      if (!collapsed.has(node.path)) walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

/* ---------------- Binder view derivation ---------------- */

export interface BinderViewState {
  query?: string;
  /** undefined = all folders, null = unfiled only, string = subtree. */
  folder?: string | null;
  tags?: string[];               // AND semantics (filterDocuments)
  docType?: DocumentType | string;
  untaggedOnly?: boolean;
  groupBy?: BinderGroupBy;       // default "folder"
  sort?: BinderSort;             // default "updatedDesc"
}

export interface DocTypeCount {
  docType: DocumentType;
  label: string;
  iconText: string;
  count: number;
}

export interface BinderView {
  documents: NormalizedBinderDoc[];   // all, normalized
  filtered: NormalizedBinderDoc[];    // after filter, before grouping
  groups: BinderGroup[];
  folderTree: FolderTreeNode[];
  folderPaths: string[];
  tags: NamedCount[];
  docTypes: DocTypeCount[];           // only types present, canonical order
  totalCount: number;
  filteredCount: number;
  unfiledCount: number;
  untaggedCount: number;
  goalSummary: BinderGoalSummary;
  filterActive: boolean;
}

const DOC_TYPE_ORDER: DocumentType[] =
  ["song", "novel", "poem", "screenplay", "journal", "general"];

export function isBinderFilterActive(state: BinderViewState): boolean {
  return Boolean(
    state.query?.trim() || state.folder !== undefined ||
    (state.tags && normalizeTags(state.tags).length > 0) ||
    state.docType || state.untaggedOnly,
  );
}

/** One derivation the panel renders from: tree + chips + grouped list. */
export function deriveBinderView(
  documents: readonly BinderDocument[],
  state: BinderViewState = {},
): BinderView {
  const normalized = normalizeBinderDocs(documents);
  const filtered = filterDocuments(normalized, {
    folder: state.folder,
    tags: state.tags,
    docType: state.docType,
    query: state.query,
    untaggedOnly: state.untaggedOnly,
  });
  const typeCounts = new Map<DocumentType, number>();
  for (const doc of normalized) {
    typeCounts.set(doc.docType, (typeCounts.get(doc.docType) ?? 0) + 1);
  }
  return {
    documents: normalized,
    filtered,
    groups: groupDocuments(filtered, state.groupBy ?? "folder", state.sort ?? "updatedDesc"),
    folderTree: buildFolderTree(normalized),
    folderPaths: folderPaths(normalized),
    tags: collectTags(normalized),
    docTypes: DOC_TYPE_ORDER
      .filter((t) => typeCounts.has(t))
      .map((t) => {
        const d = docTypeDefaults(t);
        return { docType: t, label: d.label, iconText: d.iconText, count: typeCounts.get(t) ?? 0 };
      }),
    totalCount: normalized.length,
    filteredCount: filtered.length,
    unfiledCount: normalized.filter((d) => d.folder === null).length,
    untaggedCount: normalized.filter((d) => d.tags.length === 0).length,
    goalSummary: summarizeGoals(normalized),
    filterActive: isBinderFilterActive(state),
  };
}

/** Toggle a tag in the AND-filter selection (normalized, sorted). */
export function toggleTagSelection(
  selected: readonly string[], tag: string,
): string[] {
  const normalized = normalizeTag(tag);
  if (!normalized) return normalizeTags([...selected]);
  const current = normalizeTags([...selected]);
  return current.includes(normalized)
    ? current.filter((t) => t !== normalized)
    : normalizeTags([...current, normalized]);
}

/** "just now" / "5m ago" / "3h ago" / "2d ago" / "Dec 28, 2026".
 *  `now` injected for determinism. Future timestamps read "just now"
 *  (clock skew must not produce negative ages). */
export function formatUpdatedAt(updatedAt: number, now: number): string {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return "—";
  const diffMs = now - updatedAt;
  if (diffMs < 60_000) return "just now";
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(updatedAt).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

/* ---------------- Comma-list inputs (tags / aliases) ---------------- */

/** Split a comma/newline list input; trim, drop empties, dedupe
 *  case-insensitively keeping first spelling. */
export function parseListInput(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of text.split(/[,\n]/)) {
    const value = part.replace(/\s+/g, " ").trim();
    const key = value.toLowerCase();
    if (value && !seen.has(key)) { seen.add(key); out.push(value); }
  }
  return out;
}

export const formatListInput = (list: readonly string[]) => list.join(", ");

/** Tag-editor input -> normalized tags (same rules as stored tags). */
export const parseTagInput = (text: string): string[] =>
  normalizeTags(parseListInput(text));

/* ---------------- Entity editor draft ---------------- */

export interface EntityDraft {
  kind: EntityKind;
  name: string;
  aliasesText: string;  // comma-separated, as typed
  notes: string;
  tagsText: string;     // comma-separated, as typed
}

export interface EntityDraftValue {
  kind: EntityKind;
  name: string;
  aliases: string[];
  notes: string;
  tags: string[];
}

export type EntityDraftResult =
  | { ok: true; value: EntityDraftValue }
  | { ok: false; errors: string[] };

export const emptyEntityDraft = (kind: EntityKind = "character"): EntityDraft =>
  ({ kind, name: "", aliasesText: "", notes: "", tagsText: "" });

export function draftFromEntity(entity: BoardEntity): EntityDraft {
  return {
    kind: entity.kind,
    name: entity.name,
    aliasesText: formatListInput(entity.aliases),
    notes: entity.notes,
    tagsText: formatListInput(entity.tags),
  };
}

/** Validate before save: errors are shown, never silently truncated
 *  (sanitizeEntity caps are the storage backstop, not the UX). */
export function validateEntityDraft(draft: EntityDraft): EntityDraftResult {
  const errors: string[] = [];
  const name = draft.name.replace(/\s+/g, " ").trim();
  if (!name) errors.push("Name is required.");
  if (name.length > 120) errors.push("Name is too long (120 characters max).");
  const aliases = parseListInput(draft.aliasesText)
    .filter((a) => a.toLowerCase() !== name.toLowerCase());
  if (aliases.length > 20) errors.push("At most 20 aliases.");
  if (aliases.some((a) => a.length > 120)) errors.push("An alias is too long (120 characters max).");
  if (draft.notes.length > 20_000) errors.push("Notes are too long (20,000 characters max).");
  if (!ENTITY_KINDS.includes(draft.kind)) errors.push("Pick a kind.");
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      kind: draft.kind, name, aliases,
      notes: draft.notes, tags: parseTagInput(draft.tagsText),
    },
  };
}

export function draftToCreateInput(
  draft: EntityDraft, docId: string,
): (CreateEntityInput & { docId: string }) | null {
  const result = validateEntityDraft(draft);
  return result.ok ? { docId, ...result.value } : null;
}

export function draftToPatch(draft: EntityDraft): EntityDraftValue | null {
  const result = validateEntityDraft(draft);
  return result.ok ? result.value : null;
}

/** True when the draft differs from the saved entity (Save enablement). */
export function isEntityDraftDirty(draft: EntityDraft, entity: BoardEntity): boolean {
  const saved = draftFromEntity(entity);
  return draft.kind !== saved.kind || draft.name !== saved.name ||
    draft.aliasesText !== saved.aliasesText || draft.notes !== saved.notes ||
    draft.tagsText !== saved.tagsText;
}

/** Suggested kinds for the doc type first, then the rest (create menu). */
export function orderedEntityKinds(
  docType: DocumentType | string | undefined,
): EntityKind[] {
  const suggested = docTypeDefaults(docType).suggestedEntityKinds
    .filter((k): k is EntityKind => ENTITY_KINDS.includes(k as EntityKind));
  return [...suggested, ...ENTITY_KINDS.filter((k) => !suggested.includes(k))];
}

/* ---------------- Continuity warnings (human-readable) ---------------- */

export type ContinuityWarningCode =
  | "mentioned-not-linked" | "linked-not-mentioned"
  | "dangling-link" | "orphan"
  | "name-collision" | "spelling-variant" | "alias-unused"
  | "name-unused" | "case-variant";

export interface ContinuityWarning {
  entityId: string;
  entityName: string;
  code: ContinuityWarningCode;
  severity: "warn" | "info";
  sectionId?: string;
  message: string;
}

/** Turn a continuityReport into display warnings. Mention-based codes
 *  need bodyText in the report; dangling/orphan are structural. */
export function continuityWarnings(
  report: readonly EntityContinuity[],
  sectionLabel: (sectionId: string) => string = (id) => id,
): ContinuityWarning[] {
  const out: ContinuityWarning[] = [];
  for (const entry of report) {
    for (const sectionId of entry.mentionedNotLinked) {
      out.push({
        entityId: entry.entityId, entityName: entry.name,
        code: "mentioned-not-linked", severity: "warn", sectionId,
        message: `${entry.name} is mentioned in ${sectionLabel(sectionId)} but not linked to it.`,
      });
    }
    for (const sectionId of entry.linkedNotMentioned) {
      out.push({
        entityId: entry.entityId, entityName: entry.name,
        code: "linked-not-mentioned", severity: "info", sectionId,
        message: `${entry.name} is linked to ${sectionLabel(sectionId)} but never mentioned there.`,
      });
    }
    for (const sectionId of entry.danglingLinks) {
      out.push({
        entityId: entry.entityId, entityName: entry.name,
        code: "dangling-link", severity: "warn", sectionId,
        message: `${entry.name} links to a section that no longer exists.`,
      });
    }
    if (entry.orphan) {
      out.push({
        entityId: entry.entityId, entityName: entry.name,
        code: "orphan", severity: "info",
        message: `${entry.name} is not mentioned or linked anywhere yet.`,
      });
    }
  }
  return out;
}

/**
 * Mention-consistency warnings (collisions, spelling variants, unused
 * aliases, case drift) as display warnings. Evidence only — these never
 * rewrite text or entities; the writer decides.
 */
export function entityConsistencyWarnings(
  entities: readonly BoardEntity[],
  sections: readonly BoardSectionInput[],
  bodyText: string,
): ContinuityWarning[] {
  return consistencyIssues(entities, sections, bodyText).map((issue) => ({
    entityId: issue.entityId,
    entityName: issue.entityName,
    code: issue.code,
    severity: issue.severity,
    sectionId: issue.sectionId,
    message: issue.message,
  }));
}

/** Dangling-link warnings only — for when sections are known but
 *  bodyText is not (mention warnings would be false positives). */
export function danglingLinkWarnings(
  entities: readonly BoardEntity[],
  validSectionIds: Iterable<string>,
): ContinuityWarning[] {
  const valid = new Set(validSectionIds);
  const out: ContinuityWarning[] = [];
  for (const entity of entities) {
    for (const sectionId of entity.linkedSectionIds) {
      if (!valid.has(sectionId)) {
        out.push({
          entityId: entity.id, entityName: entity.name,
          code: "dangling-link", severity: "warn", sectionId,
          message: `${entity.name} links to a section that no longer exists.`,
        });
      }
    }
  }
  return out;
}

/* ---------------- Goal editor input ---------------- */

export type GoalInputResult =
  | { ok: true; goal: number | null }   // empty input = clear the goal
  | { ok: false; error: string };

export const MAX_GOAL_WORDS = 10_000_000;

/** Parse a custom goal: "50,000" / "50000" ok; "" clears; junk errors. */
export function parseGoalInput(text: string): GoalInputResult {
  const cleaned = text.trim().replace(/,/g, "");
  if (cleaned === "") return { ok: true, goal: null };
  if (!/^\d+$/.test(cleaned)) {
    return { ok: false, error: "Enter a whole number of words, or leave empty to clear." };
  }
  const goal = Number(cleaned);
  if (goal <= 0) return { ok: false, error: "Goal must be at least 1 word." };
  if (goal > MAX_GOAL_WORDS) {
    return { ok: false, error: `Goal is too large (max ${MAX_GOAL_WORDS.toLocaleString("en-US")}).` };
  }
  return { ok: true, goal };
}

/* ---------------- Touch long-press drag geometry ---------------- */

export const LONG_PRESS_MS = 320;
export const PRESS_MOVE_TOLERANCE_PX = 12;

export interface PressPoint { x: number; y: number }

/** Movement before the long-press fires cancels it (that's a scroll). */
export function pressMovedTooFar(
  start: PressPoint, current: PressPoint,
  tolerancePx: number = PRESS_MOVE_TOLERANCE_PX,
): boolean {
  return Math.hypot(current.x - start.x, current.y - start.y) > tolerancePx;
}

export interface CardRect {
  id: string;
  left: number; top: number; right: number; bottom: number;
}

/** How far outside a card (px) a drop still counts as aiming at it.
 *  Beyond this the finger is outside the board: the drop cancels. */
export const DROP_OUTSIDE_TOLERANCE_PX = 28;

const isUsableRect = (rect: CardRect): boolean =>
  typeof rect.id === "string" && rect.id.length > 0 &&
  [rect.left, rect.top, rect.right, rect.bottom].every(Number.isFinite) &&
  rect.right >= rect.left && rect.bottom >= rect.top;

/**
 * Drop target for a touch point: the card under the finger, else the
 * nearest card within DROP_OUTSIDE_TOLERANCE_PX of its rect (finger in
 * a grid gap still targets sensibly). Dropping farther out returns
 * null — outside means cancel, never "nearest card wins". Dropping on
 * the dragged card itself returns its id (caller treats as no-op).
 * Malformed/duplicate rects are ignored (first rect per id wins).
 */
export function dropTargetId(
  rects: readonly CardRect[], point: PressPoint, draggedId: string,
  outsideTolerancePx: number = DROP_OUTSIDE_TOLERANCE_PX,
): string | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const seen = new Set<string>();
  const usable = rects.filter((rect) => {
    if (!isUsableRect(rect) || seen.has(rect.id)) return false;
    seen.add(rect.id);
    return true;
  });
  const contains = (rect: CardRect) =>
    point.x >= rect.left && point.x <= rect.right &&
    point.y >= rect.top && point.y <= rect.bottom;
  const self = usable.find((rect) => rect.id === draggedId);
  if (self && contains(self)) return draggedId;
  const others = usable.filter((rect) => rect.id !== draggedId);
  const containing = others.find(contains);
  if (containing) return containing.id;
  const tolerance = Math.max(0, outsideTolerancePx);
  let best: CardRect | null = null;
  let bestDistance = Infinity;
  for (const rect of others) {
    // Distance from the point to the rect (0 when inside, handled above).
    const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
    const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
    const distance = Math.hypot(dx, dy);
    if (distance <= tolerance && distance < bestDistance) {
      bestDistance = distance;
      best = rect;
    }
  }
  return best?.id ?? null;
}

/**
 * Resolve a finished drag to the new id order, or null when nothing
 * should be emitted: cancelled/outside drop (target null), drop on
 * itself, a stale drag whose card or target no longer exists, or a
 * result identical to the current order. The returned order is always
 * an exact permutation of `ids`, so persisting it can never drop or
 * duplicate a section.
 */
export function resolveDragDrop(
  ids: readonly string[],
  draggedId: string | null | undefined,
  targetId: string | null | undefined,
): string[] | null {
  if (!draggedId || !targetId || draggedId === targetId) return null;
  const from = ids.indexOf(draggedId);
  const to = ids.indexOf(targetId);
  if (from < 0 || to < 0) return null;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, draggedId);
  return next.some((id, index) => id !== ids[index]) ? next : null;
}

/** Edge auto-scroll while touch-dragging: px to scroll per move event
 *  when the finger is near the viewport top/bottom, else 0. Without
 *  this, cards below the fold are unreachable in one drag. */
export function dragAutoScrollDelta(
  clientY: number, viewportHeight: number, edgePx: number = 72,
): number {
  if (!Number.isFinite(clientY) || !Number.isFinite(viewportHeight) ||
      viewportHeight <= 0) return 0;
  const edge = Math.max(0, Math.min(edgePx, viewportHeight / 3));
  if (edge === 0) return 0;
  if (clientY < edge) return -Math.ceil(((edge - clientY) / edge) * 16);
  if (clientY > viewportHeight - edge) {
    return Math.ceil(((clientY - (viewportHeight - edge)) / edge) * 16);
  }
  return 0;
}

/** A touch drop is followed by a synthetic click that must not also
 *  select the card — but only briefly. An unbounded suppress flag eats
 *  the next genuine tap when no click ever fires (pointer capture on
 *  the grip), so suppression expires. */
export const DROP_CLICK_SUPPRESS_MS = 400;
export function isDropClickSuppressed(
  suppressUntilMs: number, nowMs: number,
): boolean {
  return Number.isFinite(suppressUntilMs) && nowMs <= suppressUntilMs;
}
