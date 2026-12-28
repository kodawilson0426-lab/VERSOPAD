// Pure logic behind the S6 creative panels (History / Clipboard /
// Inbox). Kept separate from the React components so grouping,
// filtering, and validation are unit-testable without a DOM, and so
// the components stay thin shells over props + local UI state.
// Universal across document types; no bridge, no storage access here —
// coordinators own the stores and pass data + callbacks as props.

import { normalizeTags } from "./core";
import type { Clip, ClipKind } from "./clipboard";
import type { Idea, IdeaStatus } from "./inbox";
import { MAIN_BRANCH, type BranchSummary, type SnapshotSummary } from "./snapshots";

/** A callback may be sync (store write) or async (bridge save). */
export type PanelActionResult = void | Promise<void>;

/**
 * Private-document warning prop shared by all three panels:
 * `true` shows the panel's default plaintext-storage warning, a
 * string shows that exact text, `false`/omitted shows nothing.
 * The warning never blocks anything by itself — to gate a private
 * document the coordinator omits the write callbacks (create / use /
 * capture …), which hides those actions.
 */
export type PrivateDocumentWarning = boolean | string;

export function privateWarningText(
  warning: PrivateDocumentWarning | undefined,
  fallback: string,
): string | null {
  if (warning === undefined || warning === false) return null;
  if (typeof warning === "string") return warning.trim().length > 0 ? warning : null;
  return fallback;
}

/** Error message for display; never leaks a stack, never empty. */
export function panelErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  if (typeof error === "string" && error.trim().length > 0) return error;
  return fallback;
}

// ---------------------------------------------------------------------
// History
// ---------------------------------------------------------------------

export interface SnapshotBranchGroup {
  name: string;
  /** Newest first. */
  snapshots: SnapshotSummary[];
  /** From the branch summary when supplied, else snapshots.length. */
  snapshotCount: number;
  updatedAt: number;
  headId: string | null;
  isMain: boolean;
}

/**
 * Group snapshots by branch for display. Order: `main` first (it is
 * the trunk writers expect at the top), then other branches by most
 * recent activity, name as the deterministic tie-break. Branches the
 * coordinator lists but that have no snapshots in the passed list
 * still appear (empty group) so branch pickers stay honest; branches
 * present only in snapshots are included too. Input order inside a
 * group is normalized to newest-first regardless of caller order.
 */
export function groupSnapshotsByBranch(
  snapshots: readonly SnapshotSummary[],
  branches: readonly BranchSummary[] = [],
): SnapshotBranchGroup[] {
  const byName = new Map<string, SnapshotBranchGroup>();
  const ensure = (name: string): SnapshotBranchGroup => {
    let group = byName.get(name);
    if (!group) {
      group = {
        name,
        snapshots: [],
        snapshotCount: 0,
        updatedAt: 0,
        headId: null,
        isMain: name === MAIN_BRANCH,
      };
      byName.set(name, group);
    }
    return group;
  };
  for (const branch of branches) {
    const group = ensure(branch.name);
    group.snapshotCount = branch.snapshotCount;
    group.updatedAt = branch.updatedAt;
    group.headId = branch.headId;
  }
  for (const snapshot of snapshots) {
    const group = ensure(snapshot.branchName);
    group.snapshots.push(snapshot);
    if (snapshot.createdAt > group.updatedAt) group.updatedAt = snapshot.createdAt;
    if (snapshot.isBranchHead) group.headId = snapshot.id;
  }
  for (const group of byName.values()) {
    group.snapshots.sort((x, y) => y.createdAt - x.createdAt || x.id.localeCompare(y.id));
    if (group.snapshotCount === 0) group.snapshotCount = group.snapshots.length;
    if (group.headId === null && group.snapshots.length > 0) {
      group.headId = group.snapshots[0].id;
    }
  }
  return [...byName.values()].sort((x, y) => {
    if (x.isMain !== y.isMain) return x.isMain ? -1 : 1;
    if (y.updatedAt !== x.updatedAt) return y.updatedAt - x.updatedAt;
    return x.name.localeCompare(y.name);
  });
}

/**
 * Validate a proposed branch name against existing branches.
 * Returns an error message, or null when the name is usable.
 * Duplicate check is case-insensitive (stricter than the store) so
 * "Alt" and "alt" cannot become two confusing near-identical branches.
 */
export function validateBranchName(
  rawName: string,
  existingBranchNames: readonly string[],
): string | null {
  const name = rawName.trim();
  if (name.length === 0) return "Give the branch a name.";
  if (name.length > 60) return "Branch names are limited to 60 characters.";
  const clash = existingBranchNames.some(
    (existing) => existing.trim().toLowerCase() === name.toLowerCase(),
  );
  if (clash) return `A branch named “${name}” already exists.`;
  return null;
}

// ---------------------------------------------------------------------
// Clipboard + inbox filtering (mirrors the stores' token-AND search,
// but over props so panels never touch storage)
// ---------------------------------------------------------------------

function tokenMatch(query: string, haystack: string): boolean {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const lower = haystack.toLowerCase();
  return tokens.every((token) => lower.includes(token));
}

export interface ClipFilter {
  query?: string;
  /** Single exact tag (normalized before matching), or null for all. */
  tag?: string | null;
  kind?: ClipKind | null;
}

/** Filter clips, preserving the caller's order (store: recently used first). */
export function filterClips(clips: readonly Clip[], filter: ClipFilter): Clip[] {
  const tag = filter.tag ? normalizeTags([filter.tag])[0] ?? null : null;
  return clips.filter((clip) => {
    if (filter.kind && clip.kind !== filter.kind) return false;
    if (tag && !clip.tags.includes(tag)) return false;
    return tokenMatch(
      filter.query ?? "",
      `${clip.text} ${clip.tags.join(" ")} ${clip.kind} ${clip.sourceTitle ?? ""}`,
    );
  });
}

export function clipTagCounts(clips: readonly Clip[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const clip of clips) {
    for (const tag of clip.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((x, y) => y.count - x.count || x.tag.localeCompare(y.tag));
}

export type IdeaStatusFilter = IdeaStatus | "all";

export interface IdeaFilter {
  query?: string;
  status?: IdeaStatusFilter;
}

/** Filter ideas, preserving the caller's order (store: newest first). */
export function filterIdeas(ideas: readonly Idea[], filter: IdeaFilter): Idea[] {
  const status = filter.status ?? "inbox";
  return ideas.filter((idea) => {
    if (status !== "all" && idea.status !== status) return false;
    return tokenMatch(filter.query ?? "", `${idea.text} ${idea.tags.join(" ")}`);
  });
}

export function ideaStatusCounts(
  ideas: readonly Idea[],
): Record<IdeaStatusFilter, number> {
  const counts: Record<IdeaStatusFilter, number> = {
    inbox: 0,
    converted: 0,
    archived: 0,
    all: ideas.length,
  };
  for (const idea of ideas) counts[idea.status] += 1;
  return counts;
}

/** Parse a free-typed tag field ("hook, #dark bridge") into normalized tags. */
export function parseTagInput(input: string): string[] {
  return normalizeTags(input.split(/[\s,]+/).filter(Boolean));
}

// ---------------------------------------------------------------------
// Display formatting
// ---------------------------------------------------------------------

/**
 * Compact relative time for panel rows. Deterministic given `now`
 * (panels accept a `now` prop; tests pin it). Older than a week falls
 * back to an ISO calendar date so rows stay unambiguous.
 */
export function formatPanelTime(timestamp: number, now: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
  const diffMs = now - timestamp;
  if (diffMs < 60_000) return "just now"; // includes clock skew / future
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? "1d ago" : `${days}d ago`;
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Full timestamp for a title/tooltip attribute. */
export function formatPanelTimeTitle(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
  return new Date(timestamp).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

/**
 * Truncate long clip/idea text for a card, cutting at a word boundary
 * when one is nearby. Line breaks are preserved (panels render with
 * pre-wrap); only the tail is elided.
 */
export function previewText(text: string, maxChars = 280): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const cut = trimmed.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf(" "), cut.lastIndexOf("\n"));
  const base = lastBreak > maxChars / 2 ? cut.slice(0, lastBreak) : cut;
  return `${base.trimEnd()}…`;
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${count === 1 ? singular : (pluralForm ?? `${singular}s`)}`;
}
