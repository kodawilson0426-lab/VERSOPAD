// VersoPad M12 story engine — hierarchical binder tree (docs/detailed/
// B-m12-m13.md §1.1/§1.2). Pure model, no storage, no DOM: the coordinator
// persists nodes; every structural view (binder, board, outline grid,
// continuous draft, compile) is a rendering of this one tree.
//
// Additive over the existing flat section model: a node references its
// body by `bodyRef` (an existing section id) instead of duplicating text,
// and `fromFlatSections` migrates BoardSectionInput[] losslessly — order
// and kind preserved, nesting only where the kind order is unambiguous.
// Kind/status vocabulary is open string data (genre packs supply labels);
// unknown kinds are carried, never dropped (forward compatibility).

import type { BoardSectionInput } from "../board/board";

export const MAX_TREE_DEPTH = 6;
export const RANK_STEP = 1024;
export const DEFAULT_STORY_STATUSES = [
  "idea", "outline", "draft", "revised", "final",
] as const;

/** Story-time for the timeline view (§1.3): absolute, relative, or unset.
 *  Mixed precision is first-class; unset sorts last, never "fixed". */
export type StoryTime =
  | { kind: "absolute"; at: number; label?: string }
  | { kind: "relative"; day: number; partOfDay?: string; label?: string }
  | { kind: "unset"; label?: string };

export interface StoryNode {
  id: string;
  parentId: string | null;
  /** Fractional sibling rank; siblings sort by (rank, id). */
  rank: number;
  /** Open vocabulary: part/chapter/scene/act/stanza/beat/notes/… */
  kind: string;
  title: string;
  synopsis: string;
  status: string;
  povEntityId: string | null;
  tense: string | null;
  wordGoal: number | null;
  includeInCompile: boolean;
  tags: string[];
  storyTime: StoryTime;
  /** Existing section id holding the body text, when there is one. */
  bodyRef: string | null;
  createdAt: number;
  updatedAt: number;
}

export type StoryNodeInput = Partial<StoryNode> & { id: string };

const cleanText = (v: unknown, cap: number): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;

export function sanitizeStoryTime(raw: unknown): StoryTime {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { kind: "unset" };
  const r = raw as Record<string, unknown>;
  const label = cleanText(r.label, 80) || undefined;
  if (r.kind === "absolute" && typeof r.at === "number" && Number.isFinite(r.at)) {
    return { kind: "absolute", at: Math.trunc(r.at), ...(label ? { label } : {}) };
  }
  if (r.kind === "relative" && typeof r.day === "number" && Number.isFinite(r.day)) {
    const partOfDay = cleanText(r.partOfDay, 40) || undefined;
    return {
      kind: "relative", day: Math.trunc(r.day),
      ...(partOfDay ? { partOfDay } : {}), ...(label ? { label } : {}),
    };
  }
  return { kind: "unset", ...(label ? { label } : {}) };
}

/** Sanitize one untrusted node. Null = no usable id. Never throws. */
export function sanitizeStoryNode(raw: unknown): StoryNode | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  if (!id) return null;
  const tags = Array.isArray(r.tags)
    ? [...new Set(r.tags.map((t) => cleanText(t, 60).toLowerCase()).filter(Boolean))].sort()
    : [];
  return {
    id,
    parentId: typeof r.parentId === "string" && r.parentId.trim() ? r.parentId.trim() : null,
    rank: typeof r.rank === "number" && Number.isFinite(r.rank) ? r.rank : 0,
    kind: cleanText(r.kind, 40).toLowerCase() || "section",
    title: cleanText(r.title, 300),
    synopsis: typeof r.synopsis === "string" ? r.synopsis.slice(0, 4000) : "",
    status: cleanText(r.status, 40).toLowerCase() || "draft",
    povEntityId: typeof r.povEntityId === "string" && r.povEntityId.trim()
      ? r.povEntityId.trim() : null,
    tense: cleanText(r.tense, 40).toLowerCase() || null,
    wordGoal: typeof r.wordGoal === "number" && r.wordGoal > 0
      ? Math.trunc(r.wordGoal) : null,
    includeInCompile: r.includeInCompile !== false,
    tags,
    storyTime: sanitizeStoryTime(r.storyTime),
    bodyRef: typeof r.bodyRef === "string" && r.bodyRef.trim() ? r.bodyRef.trim() : null,
    createdAt: cleanTs(r.createdAt),
    updatedAt: cleanTs(r.updatedAt),
  };
}

export interface TreeRepair {
  code: "invalid-node" | "duplicate-id" | "missing-parent" | "cycle-broken" | "depth-flattened";
  nodeId: string | null;
  detail: string;
}

/** Sanitize a stored/imported node list and repair structure (§1.1):
 *  corrupt parent references and cycles are repaired to root, depth past
 *  the cap is flattened to the deepest allowed ancestor — always with a
 *  repair report, never a crash, never a silently dropped node (only
 *  id-less rows and later duplicates are dropped, and both are reported). */
export function sanitizeStoryNodes(
  raw: readonly unknown[],
): { nodes: StoryNode[]; repairs: TreeRepair[] } {
  const repairs: TreeRepair[] = [];
  const byId = new Map<string, StoryNode>();
  for (const item of raw) {
    const node = sanitizeStoryNode(item);
    if (!node) {
      repairs.push({ code: "invalid-node", nodeId: null, detail: "Row without a usable id dropped." });
      continue;
    }
    if (byId.has(node.id)) {
      repairs.push({ code: "duplicate-id", nodeId: node.id, detail: `Duplicate node "${node.id}" dropped; first copy kept.` });
      continue;
    }
    byId.set(node.id, node);
  }
  for (const node of byId.values()) {
    if (node.parentId !== null && !byId.has(node.parentId)) {
      repairs.push({ code: "missing-parent", nodeId: node.id, detail: `"${node.id}" pointed at missing parent "${node.parentId}"; moved to root.` });
      node.parentId = null;
    }
    if (node.parentId === node.id) {
      repairs.push({ code: "cycle-broken", nodeId: node.id, detail: `"${node.id}" was its own parent; moved to root.` });
      node.parentId = null;
    }
  }
  // Break remaining cycles: walk each chain; on revisiting a node in the
  // current chain, detach the revisited node to root.
  for (const node of byId.values()) {
    const chain = new Set<string>();
    let cur: StoryNode | undefined = node;
    while (cur && cur.parentId !== null) {
      if (chain.has(cur.id)) {
        repairs.push({ code: "cycle-broken", nodeId: cur.id, detail: `Parent cycle through "${cur.id}" broken at root.` });
        cur.parentId = null;
        break;
      }
      chain.add(cur.id);
      cur = byId.get(cur.parentId);
    }
  }
  // Enforce the depth cap by reparenting to the ancestor at depth cap-1.
  const depthOf = (n: StoryNode): number => {
    let d = 1;
    let cur = n;
    while (cur.parentId !== null) { d++; cur = byId.get(cur.parentId) as StoryNode; }
    return d;
  };
  for (const node of byId.values()) {
    if (depthOf(node) <= MAX_TREE_DEPTH) continue;
    let ancestor = node;
    while (depthOf(ancestor) > MAX_TREE_DEPTH - 1 && ancestor.parentId !== null) {
      ancestor = byId.get(ancestor.parentId) as StoryNode;
    }
    repairs.push({ code: "depth-flattened", nodeId: node.id, detail: `"${node.id}" nested past ${MAX_TREE_DEPTH} levels; reparented under "${ancestor.id}".` });
    node.parentId = ancestor.id === node.id ? null : ancestor.id;
  }
  return { nodes: [...byId.values()], repairs };
}

/* ---------------- Queries ---------------- */

const byRank = (a: StoryNode, b: StoryNode) =>
  a.rank - b.rank || a.id.localeCompare(b.id);

export function childrenMap(nodes: readonly StoryNode[]): Map<string | null, StoryNode[]> {
  const ids = new Set(nodes.map((n) => n.id));
  const map = new Map<string | null, StoryNode[]>();
  for (const node of nodes) {
    // Orphans in unsanitized input render as roots rather than vanishing.
    const key = node.parentId !== null && ids.has(node.parentId) ? node.parentId : null;
    const list = map.get(key) ?? [];
    list.push(node);
    map.set(key, list);
  }
  for (const list of map.values()) list.sort(byRank);
  return map;
}

export const rootNodes = (nodes: readonly StoryNode[]): StoryNode[] =>
  childrenMap(nodes).get(null) ?? [];

export const childrenOf = (nodes: readonly StoryNode[], parentId: string | null): StoryNode[] =>
  childrenMap(nodes).get(parentId) ?? [];

export interface FlatRow {
  node: StoryNode;
  depth: number; // 1-based
  hasChildren: boolean;
  childCount: number;
  /** Descendants at any depth (for "Chapter 4 with 6 scenes" announcements). */
  descendantCount: number;
}

/** Preorder flattening — the draft/compile/binder order. Cycle-safe even
 *  on unsanitized input (visited set), so a corrupt tree cannot hang a view. */
export function flattenTree(nodes: readonly StoryNode[]): FlatRow[] {
  const map = childrenMap(nodes);
  const rows: FlatRow[] = [];
  const visited = new Set<string>();
  const walk = (list: StoryNode[], depth: number): number => {
    let count = 0;
    for (const node of list) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);
      const kids = map.get(node.id) ?? [];
      const row: FlatRow = {
        node, depth, hasChildren: kids.length > 0,
        childCount: kids.length, descendantCount: 0,
      };
      rows.push(row);
      row.descendantCount = walk(kids, depth + 1);
      count += 1 + row.descendantCount;
    }
    return count;
  };
  walk(map.get(null) ?? [], 1);
  return rows;
}

/** Rows a binder shows given collapsed node ids (collapsed subtrees hidden,
 *  the collapsed node itself still shown). */
export function visibleRows(
  nodes: readonly StoryNode[], collapsedIds: Iterable<string>,
): FlatRow[] {
  const collapsed = new Set(collapsedIds);
  const out: FlatRow[] = [];
  let hideBelowDepth = Infinity;
  for (const row of flattenTree(nodes)) {
    if (row.depth > hideBelowDepth) continue;
    hideBelowDepth = Infinity;
    out.push(row);
    if (collapsed.has(row.node.id)) hideBelowDepth = row.depth;
  }
  return out;
}

export function subtreeIds(nodes: readonly StoryNode[], id: string): string[] {
  const map = childrenMap(nodes);
  const out: string[] = [];
  const visited = new Set<string>();
  const walk = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    out.push(nodeId);
    for (const kid of map.get(nodeId) ?? []) walk(kid.id);
  };
  if (nodes.some((n) => n.id === id)) walk(id);
  return out;
}

/** Ancestors root-first, excluding the node itself. */
export function ancestorsOf(nodes: readonly StoryNode[], id: string): StoryNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const chain: StoryNode[] = [];
  const seen = new Set<string>([id]);
  let cur = byId.get(id);
  while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.parentId)) {
    cur = byId.get(cur.parentId) as StoryNode;
    seen.add(cur.id);
    chain.unshift(cur);
  }
  return chain;
}

export const depthOfNode = (nodes: readonly StoryNode[], id: string): number =>
  nodes.some((n) => n.id === id) ? ancestorsOf(nodes, id).length + 1 : 0;

/** Height of the subtree rooted at id (1 = leaf). */
export function subtreeHeight(nodes: readonly StoryNode[], id: string): number {
  const map = childrenMap(nodes);
  const visited = new Set<string>();
  const height = (nodeId: string): number => {
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);
    const kids = map.get(nodeId) ?? [];
    return kids.length === 0 ? 1 : 1 + Math.max(...kids.map((k) => height(k.id)));
  };
  return nodes.some((n) => n.id === id) ? height(id) : 0;
}

export interface TreeIssue {
  code: "missing-parent" | "cycle" | "too-deep" | "duplicate-id" | "rank-collision";
  nodeId: string;
  detail: string;
}

/** Read-only validation for importers/diagnostics; sanitizeStoryNodes is
 *  the repairing counterpart. */
export function validateTree(nodes: readonly StoryNode[]): TreeIssue[] {
  const issues: TreeIssue[] = [];
  const ids = new Set<string>();
  for (const node of nodes) {
    if (ids.has(node.id)) {
      issues.push({ code: "duplicate-id", nodeId: node.id, detail: `Duplicate id "${node.id}".` });
    }
    ids.add(node.id);
  }
  for (const node of nodes) {
    if (node.parentId !== null && !ids.has(node.parentId)) {
      issues.push({ code: "missing-parent", nodeId: node.id, detail: `Parent "${node.parentId}" does not exist.` });
    }
    const ancestors = ancestorsOf(nodes, node.id);
    if (ancestors.some((a) => a.id === node.id)) {
      issues.push({ code: "cycle", nodeId: node.id, detail: "Node is its own ancestor." });
    } else if (ancestors.length + 1 > MAX_TREE_DEPTH) {
      issues.push({ code: "too-deep", nodeId: node.id, detail: `Depth ${ancestors.length + 1} exceeds cap ${MAX_TREE_DEPTH}.` });
    }
  }
  for (const [parentId, siblings] of childrenMap(nodes)) {
    for (let i = 1; i < siblings.length; i++) {
      if (siblings[i].rank === siblings[i - 1].rank) {
        issues.push({
          code: "rank-collision", nodeId: siblings[i].id,
          detail: `Rank ${siblings[i].rank} shared under ${parentId ?? "root"}; id order breaks the tie.`,
        });
      }
    }
  }
  return issues;
}

/* ---------------- Edits (pure; coordinator persists + owns undo) ---------------- */

export type MoveResult =
  | { ok: true; nodes: StoryNode[] }
  | { ok: false; reason: "unknown-node" | "unknown-parent" | "own-subtree" | "too-deep"; nodes: StoryNode[] };

/** Rank for inserting at `index` among sorted siblings; renormalizes the
 *  sibling list (returned alongside) when fractional gaps get too small. */
function rankAt(
  siblings: StoryNode[], index: number,
): { rank: number; renormalized: Map<string, number> | null } {
  const before = siblings[index - 1];
  const after = siblings[index];
  if (!before && !after) return { rank: RANK_STEP, renormalized: null };
  if (!before) return { rank: (after as StoryNode).rank - RANK_STEP, renormalized: null };
  if (!after) return { rank: before.rank + RANK_STEP, renormalized: null };
  if (after.rank - before.rank > 1e-6) {
    return { rank: before.rank + (after.rank - before.rank) / 2, renormalized: null };
  }
  const renormalized = new Map(siblings.map((s, i) => [s.id, (i + 1) * RANK_STEP]));
  const b = renormalized.get(before.id) as number;
  const a = renormalized.get(after.id) as number;
  return { rank: b + (a - b) / 2, renormalized };
}

const clampIndex = (index: number | undefined, length: number): number =>
  index === undefined || !Number.isFinite(index)
    ? length
    : Math.max(0, Math.min(length, Math.trunc(index)));

/** Move a node (with its subtree) under a new parent at a sibling index
 *  (default: end). Rejects drops into the node's own subtree and moves
 *  that would pass the depth cap, with a typed reason for the UI to show. */
export function moveNode(
  nodes: readonly StoryNode[],
  id: string,
  newParentId: string | null,
  index?: number,
  now = 0,
): MoveResult {
  const node = nodes.find((n) => n.id === id);
  if (!node) return { ok: false, reason: "unknown-node", nodes: [...nodes] };
  if (newParentId !== null && !nodes.some((n) => n.id === newParentId)) {
    return { ok: false, reason: "unknown-parent", nodes: [...nodes] };
  }
  if (newParentId !== null && subtreeIds(nodes, id).includes(newParentId)) {
    return { ok: false, reason: "own-subtree", nodes: [...nodes] };
  }
  const parentDepth = newParentId === null ? 0 : depthOfNode(nodes, newParentId);
  if (parentDepth + subtreeHeight(nodes, id) > MAX_TREE_DEPTH) {
    return { ok: false, reason: "too-deep", nodes: [...nodes] };
  }
  const siblings = childrenOf(nodes, newParentId).filter((n) => n.id !== id);
  const at = clampIndex(index, siblings.length);
  const { rank, renormalized } = rankAt(siblings, at);
  return {
    ok: true,
    nodes: nodes.map((n) => {
      if (n.id === id) return { ...n, parentId: newParentId, rank, updatedAt: now || n.updatedAt };
      const re = renormalized?.get(n.id);
      return re !== undefined && n.parentId === newParentId ? { ...n, rank: re } : n;
    }),
  };
}

/** Button twin for drag reorder: swap with the previous/next sibling. */
export function moveSibling(
  nodes: readonly StoryNode[], id: string, dir: -1 | 1, now = 0,
): MoveResult {
  const node = nodes.find((n) => n.id === id);
  if (!node) return { ok: false, reason: "unknown-node", nodes: [...nodes] };
  const siblings = childrenOf(nodes, node.parentId);
  const from = siblings.findIndex((n) => n.id === id);
  const to = from + dir;
  if (to < 0 || to >= siblings.length) return { ok: true, nodes: [...nodes] };
  // moveNode's index is in the list without the moving node.
  return moveNode(nodes, id, node.parentId, to, now);
}

/** Indent: become the last child of the previous sibling. */
export function indentNode(nodes: readonly StoryNode[], id: string, now = 0): MoveResult {
  const node = nodes.find((n) => n.id === id);
  if (!node) return { ok: false, reason: "unknown-node", nodes: [...nodes] };
  const siblings = childrenOf(nodes, node.parentId);
  const from = siblings.findIndex((n) => n.id === id);
  if (from <= 0) return { ok: true, nodes: [...nodes] };
  return moveNode(nodes, id, siblings[from - 1].id, undefined, now);
}

/** Outdent: become the sibling after the current parent. */
export function outdentNode(nodes: readonly StoryNode[], id: string, now = 0): MoveResult {
  const node = nodes.find((n) => n.id === id);
  if (!node) return { ok: false, reason: "unknown-node", nodes: [...nodes] };
  if (node.parentId === null) return { ok: true, nodes: [...nodes] };
  const parent = nodes.find((n) => n.id === node.parentId) as StoryNode;
  const parentSiblings = childrenOf(nodes, parent.parentId);
  const parentIndex = parentSiblings.findIndex((n) => n.id === parent.id);
  return moveNode(nodes, id, parent.parentId, parentIndex + 1, now);
}

export type InsertResult =
  | { ok: true; nodes: StoryNode[]; node: StoryNode }
  | { ok: false; reason: "duplicate-id" | "unknown-parent" | "too-deep" | "invalid-node"; nodes: StoryNode[] };

export function insertNode(
  nodes: readonly StoryNode[],
  input: StoryNodeInput,
  index?: number,
): InsertResult {
  const node = sanitizeStoryNode(input);
  if (!node) return { ok: false, reason: "invalid-node", nodes: [...nodes] };
  if (nodes.some((n) => n.id === node.id)) {
    return { ok: false, reason: "duplicate-id", nodes: [...nodes] };
  }
  if (node.parentId !== null && !nodes.some((n) => n.id === node.parentId)) {
    return { ok: false, reason: "unknown-parent", nodes: [...nodes] };
  }
  const parentDepth = node.parentId === null ? 0 : depthOfNode(nodes, node.parentId);
  if (parentDepth + 1 > MAX_TREE_DEPTH) {
    return { ok: false, reason: "too-deep", nodes: [...nodes] };
  }
  const siblings = childrenOf(nodes, node.parentId);
  const { rank, renormalized } = rankAt(siblings, clampIndex(index, siblings.length));
  const placed = { ...node, rank };
  return {
    ok: true,
    node: placed,
    nodes: [
      ...nodes.map((n) => {
        const re = renormalized?.get(n.id);
        return re !== undefined && n.parentId === node.parentId ? { ...n, rank: re } : n;
      }),
      placed,
    ],
  };
}

/** Remove a node. "promote-children" (default) lifts children into the
 *  node's place, preserving their relative order; "subtree" removes the
 *  whole branch. Returns removed ids so links/codex can be pruned. */
export function removeNode(
  nodes: readonly StoryNode[],
  id: string,
  mode: "promote-children" | "subtree" = "promote-children",
): { nodes: StoryNode[]; removedIds: string[] } {
  const node = nodes.find((n) => n.id === id);
  if (!node) return { nodes: [...nodes], removedIds: [] };
  if (mode === "subtree") {
    const removed = new Set(subtreeIds(nodes, id));
    return { nodes: nodes.filter((n) => !removed.has(n.id)), removedIds: [...removed] };
  }
  const siblings = childrenOf(nodes, node.parentId);
  const at = siblings.findIndex((n) => n.id === id);
  const kids = childrenOf(nodes, id);
  // Re-rank the merged sibling list so promoted children sit where the
  // removed node sat, in their previous order.
  const merged = [...siblings.slice(0, at), ...kids, ...siblings.slice(at + 1)];
  const rankById = new Map(merged.map((n, i) => [n.id, (i + 1) * RANK_STEP]));
  return {
    removedIds: [id],
    nodes: nodes
      .filter((n) => n.id !== id)
      .map((n) => {
        const rank = rankById.get(n.id);
        if (rank === undefined) return n;
        return n.parentId === id
          ? { ...n, parentId: node.parentId, rank }
          : { ...n, rank };
      }),
  };
}

/** Patch metadata fields. Structure changes go through move/insert/remove;
 *  id/parentId/rank in the patch are ignored by construction. */
export function updateNode(
  nodes: readonly StoryNode[],
  id: string,
  patch: Partial<Omit<StoryNode, "id" | "parentId" | "rank">>,
  now = 0,
): StoryNode[] {
  return nodes.map((n) => {
    if (n.id !== id) return n;
    const merged = sanitizeStoryNode({ ...n, ...patch, id: n.id, parentId: n.parentId, rank: n.rank });
    return merged ? { ...merged, updatedAt: now || merged.updatedAt } : n;
  });
}

/* ---------------- Migration from the flat section model ---------------- */

/** Kinds that may parent each kind during migration. Anything not listed
 *  stays a root sibling — migration never guesses structure (§1.1). */
export const MIGRATION_PARENTS: Record<string, readonly string[]> = {
  chapter: ["part"],
  scene: ["chapter", "act", "part"],
  beat: ["scene", "chapter"],
  stanza: ["part"],
  notes: ["part", "chapter", "act"],
  movement: ["part"],
};

/** Flat sections -> tree. Ids, kinds, titles, and document order are
 *  preserved (preorder flattening returns the input order); a scene nests
 *  under the preceding chapter/act, a chapter under the preceding part.
 *  Ambiguous sequences (scene before any chapter, mixed song kinds) stay
 *  siblings. Running the result's preorder back through this function is
 *  a fixed point. */
export function fromFlatSections(
  sections: readonly BoardSectionInput[],
  options: { now?: number; parents?: Record<string, readonly string[]> } = {},
): StoryNode[] {
  const parents = options.parents ?? MIGRATION_PARENTS;
  const now = options.now ?? 0;
  const nodes: StoryNode[] = [];
  const stack: StoryNode[] = []; // current chain, root-first
  const siblingCount = new Map<string | null, number>();
  const seen = new Set<string>();
  for (const section of sections) {
    if (!section.id || seen.has(section.id)) continue;
    seen.add(section.id);
    const kind = (section.kind || "section").toLowerCase();
    const allowed = parents[kind] ?? [];
    let parent: StoryNode | null = null;
    for (let i = stack.length - 1; i >= 0; i--) {
      if (allowed.includes(stack[i].kind)) { parent = stack[i]; break; }
    }
    const parentId = parent?.id ?? null;
    const order = siblingCount.get(parentId) ?? 0;
    siblingCount.set(parentId, order + 1);
    const node = sanitizeStoryNode({
      id: section.id,
      parentId,
      rank: (order + 1) * RANK_STEP,
      kind,
      title: section.label ?? "",
      bodyRef: section.id,
      createdAt: now,
      updatedAt: now,
    }) as StoryNode;
    nodes.push(node);
    // Truncate the chain to the parent, then extend it with this node.
    const parentIndex = parent ? stack.indexOf(parent) : -1;
    stack.length = parentIndex + 1;
    stack.push(node);
  }
  return nodes;
}

/* ---------------- Rollups + compile order ---------------- */

/** Subtree word totals from per-node counts (missing = 0). */
export function rollupWords(
  nodes: readonly StoryNode[],
  wordsByNode: ReadonlyMap<string, number> | Record<string, number>,
): Map<string, number> {
  const own = (id: string): number => {
    const v = wordsByNode instanceof Map
      ? wordsByNode.get(id)
      : (wordsByNode as Record<string, number>)[id];
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0;
  };
  const totals = new Map<string, number>();
  const rows = flattenTree(nodes);
  for (let i = rows.length - 1; i >= 0; i--) {
    const { node } = rows[i];
    totals.set(node.id, own(node.id) + (totals.get(node.id) ?? 0));
    if (node.parentId !== null && totals.has(node.parentId) === false) {
      // Parent row comes earlier in preorder; accumulate into a pending sum.
      totals.set(node.parentId, 0);
    }
    if (node.parentId !== null) {
      totals.set(node.parentId, (totals.get(node.parentId) ?? 0) + (totals.get(node.id) ?? 0));
    }
  }
  const ids = new Set(nodes.map((n) => n.id));
  for (const key of [...totals.keys()]) if (!ids.has(key)) totals.delete(key);
  for (const node of nodes) if (!totals.has(node.id)) totals.set(node.id, own(node.id));
  return totals;
}

const RESEARCH_KINDS = new Set(["notes", "research", "shelf"]);

/** Nodes in compile order: preorder, honoring each node's own
 *  includeInCompile flag. Research/shelf kinds are excluded by
 *  construction (§1.7/§1.11) unless `includeResearch` is set. An excluded
 *  parent does not silently exclude its children — the binder's subtree
 *  toggle writes the flag to descendants explicitly. */
export function compileOrder(
  nodes: readonly StoryNode[],
  options: { includeResearch?: boolean } = {},
): StoryNode[] {
  return flattenTree(nodes)
    .map((r) => r.node)
    .filter((n) => n.includeInCompile)
    .filter((n) => options.includeResearch || !RESEARCH_KINDS.has(n.kind));
}

/** Continuous-draft order: every node, preorder (research included,
 *  labeled by kind in the view). */
export const draftOrder = (nodes: readonly StoryNode[]): StoryNode[] =>
  flattenTree(nodes).map((r) => r.node);
