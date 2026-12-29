// VersoPad M12 story engine — outline table, plot grid, timeline
// (docs/detailed/B-m12-m13.md §1.2 outline, §1.3 grid/timeline).
// Pure derivations over the binder tree (tree.ts): grid column order is
// draft order, a scene in several plotlines is still one node, scenes in
// no plotline land in an always-visible "unassigned" row, and story-time
// ordering describes flashback structure without judging it.

import {
  draftOrder, flattenTree, rollupWords,
  type StoryNode, type StoryTime,
} from "./tree";

/* ---------------- Plotlines + membership ---------------- */

export interface Plotline {
  id: string;
  name: string;
  /** Palette token name; views pair it with a label/pattern, never color alone. */
  colorToken: string;
  rank: number;
}

export interface PlotlineMembership {
  nodeId: string;
  plotlineId: string;
}

export function sanitizePlotline(raw: unknown): Plotline | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  if (!id) return null;
  return {
    id,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 120) : "Plotline",
    colorToken: typeof r.colorToken === "string" && r.colorToken.trim()
      ? r.colorToken.trim().slice(0, 40) : "neutral",
    rank: typeof r.rank === "number" && Number.isFinite(r.rank) ? r.rank : 0,
  };
}

const membershipKey = (m: PlotlineMembership) => `${m.nodeId}\u0000${m.plotlineId}`;

export function sanitizeMemberships(
  raw: readonly unknown[],
  validNodeIds: Iterable<string>,
  validPlotlineIds: Iterable<string>,
): PlotlineMembership[] {
  const nodes = new Set(validNodeIds);
  const lines = new Set(validPlotlineIds);
  const seen = new Set<string>();
  const out: PlotlineMembership[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const nodeId = typeof r.nodeId === "string" ? r.nodeId : "";
    const plotlineId = typeof r.plotlineId === "string" ? r.plotlineId : "";
    if (!nodes.has(nodeId) || !lines.has(plotlineId)) continue;
    const m = { nodeId, plotlineId };
    if (seen.has(membershipKey(m))) continue;
    seen.add(membershipKey(m));
    out.push(m);
  }
  return out;
}

export function assignPlotline(
  memberships: readonly PlotlineMembership[], nodeId: string, plotlineId: string,
): PlotlineMembership[] {
  const m = { nodeId, plotlineId };
  return memberships.some((x) => membershipKey(x) === membershipKey(m))
    ? [...memberships]
    : [...memberships, m];
}

export function unassignPlotline(
  memberships: readonly PlotlineMembership[], nodeId: string, plotlineId: string,
): PlotlineMembership[] {
  return memberships.filter((m) => !(m.nodeId === nodeId && m.plotlineId === plotlineId));
}

export const togglePlotline = (
  memberships: readonly PlotlineMembership[], nodeId: string, plotlineId: string,
): PlotlineMembership[] =>
  memberships.some((m) => m.nodeId === nodeId && m.plotlineId === plotlineId)
    ? unassignPlotline(memberships, nodeId, plotlineId)
    : assignPlotline(memberships, nodeId, plotlineId);

/** Drop memberships pointing at deleted nodes/plotlines, with a count so
 *  the UI can report it instead of silently losing assignments. */
export function pruneMemberships(
  memberships: readonly PlotlineMembership[],
  validNodeIds: Iterable<string>,
  validPlotlineIds: Iterable<string>,
): { memberships: PlotlineMembership[]; pruned: number } {
  const kept = sanitizeMemberships(memberships, validNodeIds, validPlotlineIds);
  return { memberships: kept, pruned: memberships.length - kept.length };
}

/* ---------------- Outline table rows ---------------- */

export interface OutlineRow {
  nodeId: string;
  depth: number;
  kind: string;
  title: string;
  status: string;
  povEntityId: string | null;
  tense: string | null;
  synopsis: string;
  tags: string[];
  includeInCompile: boolean;
  /** Own words (0 when the caller supplied no counts). */
  words: number;
  /** Own + descendants. */
  subtreeWords: number;
  wordGoal: number | null;
  storyTimeLabel: string;
  plotlineIds: string[];
  hasChildren: boolean;
  descendantCount: number;
}

export interface OutlineFilter {
  status?: string;
  povEntityId?: string;
  tag?: string;
  kind?: string;
  query?: string;
  /** Keep ancestors of matching rows so hierarchy stays readable. Default true. */
  keepAncestors?: boolean;
}

export function storyTimeLabel(time: StoryTime): string {
  if (time.label) return time.label;
  switch (time.kind) {
    case "absolute": return new Date(time.at).toISOString().slice(0, 10);
    case "relative": return `Day ${time.day}${time.partOfDay ? `, ${time.partOfDay}` : ""}`;
    default: return "Unset";
  }
}

export function outlineRows(
  nodes: readonly StoryNode[],
  options: {
    wordsByNode?: ReadonlyMap<string, number> | Record<string, number>;
    memberships?: readonly PlotlineMembership[];
    filter?: OutlineFilter;
  } = {},
): OutlineRow[] {
  const words = options.wordsByNode ?? {};
  const own = (id: string): number => {
    const v = words instanceof Map ? words.get(id) : (words as Record<string, number>)[id];
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0;
  };
  const totals = rollupWords(nodes, words);
  const linesByNode = new Map<string, string[]>();
  for (const m of options.memberships ?? []) {
    const list = linesByNode.get(m.nodeId) ?? [];
    list.push(m.plotlineId);
    linesByNode.set(m.nodeId, list);
  }
  const flat = flattenTree(nodes);
  const rows: OutlineRow[] = flat.map(({ node, depth, hasChildren, descendantCount }) => ({
    nodeId: node.id,
    depth,
    kind: node.kind,
    title: node.title,
    status: node.status,
    povEntityId: node.povEntityId,
    tense: node.tense,
    synopsis: node.synopsis,
    tags: [...node.tags],
    includeInCompile: node.includeInCompile,
    words: own(node.id),
    subtreeWords: totals.get(node.id) ?? own(node.id),
    wordGoal: node.wordGoal,
    storyTimeLabel: storyTimeLabel(node.storyTime),
    plotlineIds: linesByNode.get(node.id) ?? [],
    hasChildren,
    descendantCount,
  }));
  const filter = options.filter;
  if (!filter) return rows;
  const query = filter.query?.trim().toLowerCase() ?? "";
  const matches = (row: OutlineRow): boolean =>
    (!filter.status || row.status === filter.status) &&
    (!filter.povEntityId || row.povEntityId === filter.povEntityId) &&
    (!filter.tag || row.tags.includes(filter.tag.toLowerCase())) &&
    (!filter.kind || row.kind === filter.kind) &&
    (!query || `${row.title}\n${row.synopsis}`.toLowerCase().includes(query));
  if (filter.keepAncestors === false) return rows.filter(matches);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const keep = new Set<string>();
  for (const row of rows) {
    if (!matches(row)) continue;
    keep.add(row.nodeId);
    let cur = byId.get(row.nodeId);
    while (cur?.parentId && byId.has(cur.parentId)) {
      keep.add(cur.parentId);
      cur = byId.get(cur.parentId);
    }
  }
  return rows.filter((r) => keep.has(r.nodeId));
}

/* ---------------- Plot grid ---------------- */

export interface GridCell {
  nodeId: string;
  columnIndex: number;
  present: boolean;
}

export interface GridRow {
  /** Null = the unassigned row (always present, always last). */
  plotlineId: string | null;
  name: string;
  colorToken: string;
  cells: GridCell[];
  sceneCount: number;
}

export interface OutlineGrid {
  /** Scene node ids in draft order — the grid's columns. */
  columns: string[];
  rows: GridRow[];
  /** Memberships that referenced unknown nodes/plotlines (ignored, counted). */
  ignoredMemberships: number;
}

/** Plotlines × scenes matrix. Columns are nodes of `sceneKinds` (default
 *  scene/beat) in draft order, so reordering columns is a tree move and
 *  every other view follows. A scene in multiple plotlines appears in
 *  each row but remains a single node. */
export function buildOutlineGrid(
  nodes: readonly StoryNode[],
  plotlines: readonly Plotline[],
  memberships: readonly PlotlineMembership[],
  options: { sceneKinds?: readonly string[] } = {},
): OutlineGrid {
  const kinds = new Set(options.sceneKinds ?? ["scene", "beat"]);
  const columns = draftOrder(nodes).filter((n) => kinds.has(n.kind)).map((n) => n.id);
  const columnSet = new Set(columns);
  const sortedLines = [...plotlines].sort(
    (a, b) => a.rank - b.rank || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  const lineIds = new Set(sortedLines.map((p) => p.id));
  const present = new Map<string, Set<string>>(); // plotlineId -> nodeIds
  const assigned = new Set<string>();
  let ignored = 0;
  for (const m of memberships) {
    if (!columnSet.has(m.nodeId) || !lineIds.has(m.plotlineId)) { ignored++; continue; }
    const set = present.get(m.plotlineId) ?? new Set<string>();
    set.add(m.nodeId);
    present.set(m.plotlineId, set);
    assigned.add(m.nodeId);
  }
  const row = (plotlineId: string | null, name: string, colorToken: string, set: Set<string>): GridRow => ({
    plotlineId, name, colorToken,
    cells: columns.map((nodeId, columnIndex) => ({
      nodeId, columnIndex, present: set.has(nodeId),
    })),
    sceneCount: set.size,
  });
  const rows = sortedLines.map((p) =>
    row(p.id, p.name, p.colorToken, present.get(p.id) ?? new Set()));
  rows.push(row(null, "Unassigned", "neutral",
    new Set(columns.filter((id) => !assigned.has(id)))));
  return { columns, rows, ignoredMemberships: ignored };
}

/** Per-plotline scene ids in draft order (compact single-plotline view,
 *  thread filter). Unknown plotline -> []. */
export function plotlineScenes(
  grid: OutlineGrid, plotlineId: string | null,
): string[] {
  const row = grid.rows.find((r) => r.plotlineId === plotlineId);
  return row ? row.cells.filter((c) => c.present).map((c) => c.nodeId) : [];
}

/* ---------------- Timeline / story-time ordering ---------------- */

const PART_OF_DAY_ORDER: Record<string, number> = {
  "pre-dawn": 0, dawn: 1, morning: 2, midday: 3, noon: 3,
  afternoon: 4, evening: 5, dusk: 6, night: 7, midnight: 8,
};

/** Sort value for story-time; unset is +Infinity (sorts last). Absolute
 *  times convert to epoch days and relative times are writer days — the
 *  two scales are only comparable within one kind, so a document should
 *  pick one; mixing is preserved stably, not reinterpreted. */
export function storyTimeSortValue(time: StoryTime): number {
  switch (time.kind) {
    case "absolute": return time.at / 86_400_000;
    case "relative": {
      const part = time.partOfDay
        ? (PART_OF_DAY_ORDER[time.partOfDay.toLowerCase()] ?? 3) / 10
        : 0.3;
      return time.day + part / 10;
    }
    default: return Infinity;
  }
}

/** Nodes in story order (stable: equal/unset times keep draft order). */
export function sortByStoryTime(nodes: readonly StoryNode[]): StoryNode[] {
  return draftOrder(nodes)
    .map((node, draftIndex) => ({ node, draftIndex }))
    .sort((a, b) =>
      storyTimeSortValue(a.node.storyTime) - storyTimeSortValue(b.node.storyTime) ||
      a.draftIndex - b.draftIndex)
    .map(({ node }) => node);
}

export interface StoryOrderReport {
  /** Node ids with a set story-time, in draft order. */
  timedNodeIds: string[];
  /** Pairs (earlier-in-draft, later-in-draft) whose story-time runs
   *  backwards — flashbacks/frame structure, described not judged.
   *  Capped; `inversionCount` is the true total. */
  inversions: { earlierNodeId: string; laterNodeId: string }[];
  inversionCount: number;
  unsetCount: number;
}

export function storyOrderReport(
  nodes: readonly StoryNode[],
  options: { sceneKinds?: readonly string[]; maxInversions?: number } = {},
): StoryOrderReport {
  const kinds = options.sceneKinds ? new Set(options.sceneKinds) : null;
  const ordered = draftOrder(nodes).filter((n) => !kinds || kinds.has(n.kind));
  const timed = ordered.filter((n) => n.storyTime.kind !== "unset");
  const inversions: StoryOrderReport["inversions"] = [];
  let inversionCount = 0;
  const cap = options.maxInversions ?? 50;
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      if (storyTimeSortValue(timed[i].storyTime) > storyTimeSortValue(timed[j].storyTime)) {
        inversionCount++;
        if (inversions.length < cap) {
          inversions.push({ earlierNodeId: timed[i].id, laterNodeId: timed[j].id });
        }
      }
    }
  }
  return {
    timedNodeIds: timed.map((n) => n.id),
    inversions,
    inversionCount,
    unsetCount: ordered.length - timed.length,
  };
}
