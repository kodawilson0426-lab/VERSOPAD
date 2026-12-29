// VersoPad wave 5, lane 5 — novel continuity depth.
//
// Pure derivations over the binder tree (tree.ts), the codex mention
// index (codex.ts), and per-node word counts. No storage, no DOM, no
// clock, no randomness: the coordinator persists nodes/entities/texts
// and owns undo; views render these reports.
//
// What this adds over codex.ts `continuityChecks` / grid.ts
// `storyOrderReport` (which stay the shallow, always-on checks):
//   1. Entity mention tracking — where each entity actually appears
//      across the scene sequence: forms used, chapter spread, longest
//      absence, co-occurrence, POV presence, mention density.
//   2. Timeline consistency — draft order vs story-time per scale
//      (absolute and relative times are never compared across scales),
//      backward steps, inversions, simultaneous appearances, jumps.
//   3. POV/tense consistency, descriptively — effective POV/tense per
//      scene (inherited from ancestors when a scene leaves them
//      unset), distributions, runs, switches, single-scene islands,
//      deviations from a writer-stated expectation, and an English
//      text-signal estimate that is always labeled an estimate and
//      never overrides the manual fields.
//   4. Chapter goal progress — subtree words vs the chapter goal
//      (or the sum of scene goals, or a writer default), scene
//      breakdown, manuscript totals without double-counting nested
//      chapters, and pace arithmetic.
//
// Descriptive rule (same as the rest of the story engine): nothing
// here scores, ranks, or rewrites. A flashback, a POV island, an
// absent character, and a chapter over its goal are all legitimate
// choices; reports state the evidence and let the writer decide.
// Shifts the writer marks intentional stop producing notes.
//
// PRIVACY: same limit as codex.ts — callers must not pass texts or
// mention indexes for locked private documents.

import {
  indexMentions,
  type AmbiguousMention,
  type CodexEntity,
  type CodexMention,
  type MentionIndex,
  type NodeText,
} from "./codex";
import { flattenTree, type StoryNode, type StoryTime } from "./tree";
import { goalProgress, type GoalProgress } from "../board/goals";

export const DEFAULT_CONTINUITY_UNIT_KINDS = ["scene", "beat"] as const;
export const DEFAULT_CONTINUITY_CHAPTER_KINDS = ["chapter"] as const;
/** Kinds whose own words never count toward chapter goals. */
export const CONTINUITY_RESEARCH_KINDS = ["notes", "research", "shelf"] as const;

export type WordsByNode = ReadonlyMap<string, number> | Record<string, number>;

export type NovelContinuityCategory =
  | "entity" | "timeline" | "pov-tense" | "chapter-goal";

export type NovelContinuityNoteCode =
  | "long-absence"
  | "unknown-entity-mention"
  | "mixed-story-time-scales"
  | "unset-story-time"
  | "invalid-story-time"
  | "unknown-part-of-day"
  | "backward-story-time-step"
  | "large-story-time-jump"
  | "simultaneous-entity-mentions"
  | "scene-before-container-time"
  | "unknown-pov-entity"
  | "pov-differs-from-expectation"
  | "tense-differs-from-expectation"
  | "tense-signals-differ-from-field"
  | "final-chapter-below-goal";

export interface NovelContinuityNote {
  code: NovelContinuityNoteCode;
  /** "warn" is reserved for evidence that cannot be read as stated
   *  (mixed time scales, dangling ids); craft choices are "info". */
  severity: "warn" | "info";
  category: NovelContinuityCategory;
  nodeId: string | null;
  entityId: string | null;
  relatedNodeId: string | null;
  message: string;
}

const note = (
  code: NovelContinuityNoteCode,
  severity: "warn" | "info",
  category: NovelContinuityCategory,
  message: string,
  ids: { nodeId?: string | null; entityId?: string | null; relatedNodeId?: string | null } = {},
): NovelContinuityNote => ({
  code, severity, category, message,
  nodeId: ids.nodeId ?? null,
  entityId: ids.entityId ?? null,
  relatedNodeId: ids.relatedNodeId ?? null,
});

/* ------------------------------------------------------------------ */
/* Shared structure helpers                                            */
/* ------------------------------------------------------------------ */

interface DraftContext {
  /** Nodes in draft (preorder) order, de-duplicated by flattenTree. */
  ordered: StoryNode[];
  byId: Map<string, StoryNode>;
  draftIndex: Map<string, number>;
  depth: Map<string, number>;
  /** The scene sequence continuity is measured over. */
  sequence: StoryNode[];
  sequenceIndex: Map<string, number>;
  chapterKinds: Set<string>;
}

const kindSet = (
  kinds: readonly string[] | undefined,
  fallback: readonly string[],
): Set<string> => new Set(
  (kinds && kinds.length > 0 ? kinds : fallback)
    .map((k) => k.trim().toLowerCase()).filter(Boolean),
);

function draftContext(
  nodes: readonly StoryNode[],
  unitKinds: readonly string[] | undefined,
  chapterKinds: readonly string[] | undefined,
): DraftContext {
  const rows = flattenTree(nodes);
  const ordered = rows.map((r) => r.node);
  const units = kindSet(unitKinds, DEFAULT_CONTINUITY_UNIT_KINDS);
  const research = new Set<string>(CONTINUITY_RESEARCH_KINDS);
  let sequence = ordered.filter((n) => units.has(n.kind));
  // A chapter-only outline still gets a sequence: every non-research
  // node, in draft order, rather than an empty report.
  if (sequence.length === 0) {
    sequence = ordered.filter((n) => !research.has(n.kind));
  }
  return {
    ordered,
    byId: new Map(ordered.map((n) => [n.id, n])),
    draftIndex: new Map(ordered.map((n, i) => [n.id, i])),
    depth: new Map(rows.map((r) => [r.node.id, r.depth])),
    sequence,
    sequenceIndex: new Map(sequence.map((n, i) => [n.id, i])),
    chapterKinds: kindSet(chapterKinds, DEFAULT_CONTINUITY_CHAPTER_KINDS),
  };
}

/** Self-first ancestor chain, cycle-safe on unsanitized input. */
function selfAndAncestors(ctx: DraftContext, node: StoryNode): StoryNode[] {
  const chain: StoryNode[] = [];
  const seen = new Set<string>();
  let cur: StoryNode | undefined = node;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.push(cur);
    cur = cur.parentId !== null ? ctx.byId.get(cur.parentId) : undefined;
  }
  return chain;
}

/** Nearest chapter ancestor-or-self, or null for unchaptered material. */
function chapterIdOf(ctx: DraftContext, nodeId: string): string | null {
  const node = ctx.byId.get(nodeId);
  if (!node) return null;
  for (const ancestor of selfAndAncestors(ctx, node)) {
    if (ctx.chapterKinds.has(ancestor.kind)) return ancestor.id;
  }
  return null;
}

/** Sequence position a node belongs to: itself, or the nearest
 *  sequence ancestor (a beat under a scene counts with its scene).
 *  A container above the sequence (a chapter body) maps to null. */
function sequenceIndexOf(ctx: DraftContext, nodeId: string): number | null {
  const node = ctx.byId.get(nodeId);
  if (!node) return null;
  for (const ancestor of selfAndAncestors(ctx, node)) {
    const at = ctx.sequenceIndex.get(ancestor.id);
    if (at !== undefined) return at;
  }
  return null;
}

const titleOf = (ctx: DraftContext, nodeId: string): string => {
  const node = ctx.byId.get(nodeId);
  return node ? node.title || node.id : nodeId;
};

const cleanWords = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0;

function wordsAccessor(wordsByNode: WordsByNode | undefined): (id: string) => number {
  if (!wordsByNode) return () => 0;
  if (wordsByNode instanceof Map) return (id) => cleanWords(wordsByNode.get(id));
  return (id) => cleanWords((wordsByNode as Record<string, number>)[id]);
}

const share = (part: number, whole: number): number =>
  whole > 0 ? part / whole : 0;

const round2 = (v: number): number => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ */
/* 1. Entity mention tracking                                          */
/* ------------------------------------------------------------------ */

export interface EntityMentionTrackOptions {
  unitKinds?: readonly string[];
  chapterKinds?: readonly string[];
  wordsByNode?: WordsByNode;
  /** Cap each entity's co-occurrence list (default: no cap). */
  coOccurrenceLimit?: number;
  /** When set, an absence of at least this many sequence units
   *  between mentions produces a "long-absence" note. */
  longAbsenceUnits?: number;
}

export interface MentionFormUsage {
  /** Canonical codex form when the surface matches one, else as written. */
  form: string;
  count: number;
  share: number;
}

export interface EntityNodePresence {
  nodeId: string;
  chapterId: string | null;
  draftIndex: number | null;
  sequenceIndex: number | null;
  count: number;
  forms: string[];
}

export interface EntityChapterPresence {
  chapterId: string | null;
  count: number;
  nodeIds: string[];
}

export interface EntityCoOccurrence {
  entityId: string;
  /** Distinct nodes mentioning both entities. */
  sharedNodeCount: number;
  nodeIds: string[];
}

export interface EntityMentionPoint {
  nodeId: string;
  chapterId: string | null;
  draftIndex: number | null;
  sequenceIndex: number | null;
  form: string;
  line: number;
  start: number;
}

export interface EntityAbsence {
  fromNodeId: string;
  toNodeId: string;
  /** Sequence units between the two mentions that do not mention
   *  the entity (0 = consecutive units). */
  unitsBetween: number;
}

export interface EntityMentionTrack {
  entityId: string;
  name: string;
  kind: string;
  mentionCount: number;
  /** Ambiguous mentions naming this entity as a candidate; never
   *  counted in mentionCount (the writer decides, we do not guess). */
  ambiguousMentionCount: number;
  /** Distinct nodes / chapters mentioning the entity. */
  nodeCount: number;
  chapterCount: number;
  firstMention: EntityMentionPoint | null;
  lastMention: EntityMentionPoint | null;
  forms: MentionFormUsage[];
  nodes: EntityNodePresence[];
  chapters: EntityChapterPresence[];
  /** Sequence units mentioning the entity / sequence length. */
  presenceShare: number;
  presentSequenceIndexes: number[];
  /** Units before the first / after the last mention in the sequence. */
  leadingAbsenceUnits: number;
  trailingAbsenceUnits: number;
  longestAbsence: EntityAbsence | null;
  /** Mentions in nodes outside the scene sequence (chapter bodies…). */
  outsideSequenceNodeIds: string[];
  linkedNodeIds: string[];
  linkedMentionedNodeIds: string[];
  linkedUnmentionedNodeIds: string[];
  mentionedUnlinkedNodeIds: string[];
  danglingLinkedNodeIds: string[];
  /** Nodes whose POV field names this entity, in draft order. */
  povNodeIds: string[];
  coOccurring: EntityCoOccurrence[];
  /** Null unless word counts were supplied and total above zero. */
  mentionsPer1000Words: number | null;
}

export interface EntityMentionTracking {
  /** One track per entity, in the order entities were supplied. */
  tracks: EntityMentionTrack[];
  sequenceNodeIds: string[];
  totalMentions: number;
  totalAmbiguousMentions: number;
  /** Mentions whose entity is no longer in the codex. */
  unknownEntityMentions: { entityId: string; count: number; nodeIds: string[] }[];
  unmentionedEntityIds: string[];
  /** Entities tied for the highest mention count (empty when none). */
  mostMentionedEntityIds: string[];
  notes: NovelContinuityNote[];
}

export function trackEntityMentions(
  entities: readonly CodexEntity[],
  nodes: readonly StoryNode[],
  index: MentionIndex,
  options: EntityMentionTrackOptions = {},
): EntityMentionTracking {
  const ctx = draftContext(nodes, options.unitKinds, options.chapterKinds);
  const notes: NovelContinuityNote[] = [];

  // First copy of a duplicated entity id wins; later copies are the
  // same record arriving twice, not two entities.
  const uniqueEntities: CodexEntity[] = [];
  const entityById = new Map<string, CodexEntity>();
  for (const entity of entities) {
    if (entityById.has(entity.id)) continue;
    entityById.set(entity.id, entity);
    uniqueEntities.push(entity);
  }

  const mentionsByEntity = new Map<string, CodexMention[]>();
  const unknown = new Map<string, CodexMention[]>();
  for (const mention of index.mentions) {
    const bucket = entityById.has(mention.entityId)
      ? mentionsByEntity : unknown;
    const list = bucket.get(mention.entityId) ?? [];
    list.push(mention);
    bucket.set(mention.entityId, list);
  }
  const ambiguousByEntity = new Map<string, AmbiguousMention[]>();
  for (const amb of index.ambiguous) {
    for (const entityId of amb.entityIds) {
      const list = ambiguousByEntity.get(entityId) ?? [];
      list.push(amb);
      ambiguousByEntity.set(entityId, list);
    }
  }

  // Co-occurrence is computed over distinct nodes, once, for all pairs.
  const entitiesByNode = new Map<string, Set<string>>();
  for (const mention of index.mentions) {
    if (!entityById.has(mention.entityId)) continue;
    const set = entitiesByNode.get(mention.nodeId) ?? new Set<string>();
    set.add(mention.entityId);
    entitiesByNode.set(mention.nodeId, set);
  }
  const sharedNodes = new Map<string, Map<string, string[]>>();
  for (const [nodeId, present] of entitiesByNode) {
    for (const a of present) {
      for (const b of present) {
        if (a === b) continue;
        const byOther = sharedNodes.get(a) ?? new Map<string, string[]>();
        const list = byOther.get(b) ?? [];
        list.push(nodeId);
        byOther.set(b, list);
        sharedNodes.set(a, byOther);
      }
    }
  }
  const byDraft = (a: string, b: string): number =>
    (ctx.draftIndex.get(a) ?? Number.MAX_SAFE_INTEGER) -
      (ctx.draftIndex.get(b) ?? Number.MAX_SAFE_INTEGER) ||
    a.localeCompare(b);

  const ownWords = wordsAccessor(options.wordsByNode);
  const totalKnownWords = options.wordsByNode
    ? ctx.ordered.reduce((sum, n) => sum + ownWords(n.id), 0)
    : 0;

  const tracks = uniqueEntities.map((entity): EntityMentionTrack => {
    const canonicalForm = new Map<string, string>();
    for (const form of [entity.name, ...entity.aliases]) {
      const key = form.replace(/\s+/g, " ").trim().toLowerCase();
      if (key && !canonicalForm.has(key)) canonicalForm.set(key, form);
    }
    const formOf = (surface: string): string =>
      canonicalForm.get(surface.replace(/\s+/g, " ").trim().toLowerCase()) ?? surface;

    const mentions = [...(mentionsByEntity.get(entity.id) ?? [])].sort((a, b) =>
      byDraft(a.nodeId, b.nodeId) || a.start - b.start || a.end - b.end);

    const formCounts = new Map<string, number>();
    const nodePresence = new Map<string, EntityNodePresence>();
    const chapterPresence = new Map<string | null, EntityChapterPresence>();
    for (const mention of mentions) {
      const form = formOf(mention.form);
      formCounts.set(form, (formCounts.get(form) ?? 0) + 1);
      let presence = nodePresence.get(mention.nodeId);
      if (!presence) {
        presence = {
          nodeId: mention.nodeId,
          chapterId: chapterIdOf(ctx, mention.nodeId),
          draftIndex: ctx.draftIndex.get(mention.nodeId) ?? null,
          sequenceIndex: sequenceIndexOf(ctx, mention.nodeId),
          count: 0,
          forms: [],
        };
        nodePresence.set(mention.nodeId, presence);
      }
      presence.count += 1;
      if (!presence.forms.includes(form)) presence.forms.push(form);
      const chapterId = presence.chapterId;
      let chapter = chapterPresence.get(chapterId);
      if (!chapter) {
        chapter = { chapterId, count: 0, nodeIds: [] };
        chapterPresence.set(chapterId, chapter);
      }
      chapter.count += 1;
      if (!chapter.nodeIds.includes(mention.nodeId)) {
        chapter.nodeIds.push(mention.nodeId);
      }
    }

    const presentSequenceIndexes = [...new Set(
      [...nodePresence.values()]
        .map((p) => p.sequenceIndex)
        .filter((i): i is number => i !== null),
    )].sort((a, b) => a - b);

    let longestAbsence: EntityAbsence | null = null;
    for (let i = 1; i < presentSequenceIndexes.length; i++) {
      const from = presentSequenceIndexes[i - 1];
      const to = presentSequenceIndexes[i];
      const candidate: EntityAbsence = {
        fromNodeId: ctx.sequence[from].id,
        toNodeId: ctx.sequence[to].id,
        unitsBetween: to - from - 1,
      };
      if (!longestAbsence || candidate.unitsBetween > longestAbsence.unitsBetween) {
        longestAbsence = candidate;
      }
    }
    if (
      options.longAbsenceUnits !== undefined &&
      longestAbsence &&
      longestAbsence.unitsBetween >= options.longAbsenceUnits
    ) {
      notes.push(note(
        "long-absence", "info", "entity",
        `${entity.name} is not mentioned for ${longestAbsence.unitsBetween} ` +
          `scene${longestAbsence.unitsBetween === 1 ? "" : "s"} between ` +
          `"${titleOf(ctx, longestAbsence.fromNodeId)}" and ` +
          `"${titleOf(ctx, longestAbsence.toNodeId)}"; an absence that long ` +
          `can be deliberate, or a thread to re-seed.`,
        { entityId: entity.id, nodeId: longestAbsence.toNodeId, relatedNodeId: longestAbsence.fromNodeId },
      ));
    }

    const point = (mention: CodexMention | undefined): EntityMentionPoint | null =>
      mention
        ? {
            nodeId: mention.nodeId,
            chapterId: chapterIdOf(ctx, mention.nodeId),
            draftIndex: ctx.draftIndex.get(mention.nodeId) ?? null,
            sequenceIndex: sequenceIndexOf(ctx, mention.nodeId),
            form: formOf(mention.form),
            line: mention.line,
            start: mention.start,
          }
        : null;

    const mentionedNodeIds = [...nodePresence.keys()];
    const linked = [...new Set(entity.linkedNodeIds)];
    const coOccurring = [...(sharedNodes.get(entity.id) ?? new Map())]
      .map(([entityId, nodeIds]) => ({
        entityId,
        sharedNodeCount: nodeIds.length,
        nodeIds: [...nodeIds].sort(byDraft),
      }))
      .sort((a, b) =>
        b.sharedNodeCount - a.sharedNodeCount || a.entityId.localeCompare(b.entityId));
    const limit = options.coOccurrenceLimit;

    return {
      entityId: entity.id,
      name: entity.name,
      kind: entity.kind,
      mentionCount: mentions.length,
      ambiguousMentionCount: (ambiguousByEntity.get(entity.id) ?? []).length,
      nodeCount: mentionedNodeIds.length,
      chapterCount: [...chapterPresence.keys()].filter((c) => c !== null).length,
      firstMention: point(mentions[0]),
      lastMention: point(mentions[mentions.length - 1]),
      forms: [...formCounts.entries()]
        .map(([form, count]) => ({ form, count, share: share(count, mentions.length) }))
        .sort((a, b) => b.count - a.count || a.form.localeCompare(b.form)),
      nodes: [...nodePresence.values()].sort((a, b) => byDraft(a.nodeId, b.nodeId)),
      chapters: [...chapterPresence.values()].sort((a, b) =>
        byDraft(a.chapterId ?? "", b.chapterId ?? "")),
      presenceShare: share(presentSequenceIndexes.length, ctx.sequence.length),
      presentSequenceIndexes,
      leadingAbsenceUnits: presentSequenceIndexes.length > 0
        ? presentSequenceIndexes[0] : ctx.sequence.length,
      trailingAbsenceUnits: presentSequenceIndexes.length > 0
        ? ctx.sequence.length - 1 - presentSequenceIndexes[presentSequenceIndexes.length - 1]
        : ctx.sequence.length,
      longestAbsence,
      outsideSequenceNodeIds: [...nodePresence.values()]
        .filter((p) => p.sequenceIndex === null)
        .map((p) => p.nodeId)
        .sort(byDraft),
      linkedNodeIds: linked,
      linkedMentionedNodeIds: linked.filter((id) => nodePresence.has(id)),
      linkedUnmentionedNodeIds: linked.filter(
        (id) => ctx.byId.has(id) && !nodePresence.has(id)),
      mentionedUnlinkedNodeIds: mentionedNodeIds.filter((id) => !linked.includes(id)),
      danglingLinkedNodeIds: linked.filter((id) => !ctx.byId.has(id)),
      povNodeIds: ctx.ordered
        .filter((n) => n.povEntityId === entity.id)
        .map((n) => n.id),
      coOccurring: limit !== undefined && limit >= 0
        ? coOccurring.slice(0, Math.trunc(limit)) : coOccurring,
      mentionsPer1000Words: totalKnownWords > 0
        ? round2((mentions.length / totalKnownWords) * 1000) : null,
    };
  });

  const unknownEntityMentions = [...unknown.entries()]
    .map(([entityId, mentions]) => ({
      entityId,
      count: mentions.length,
      nodeIds: [...new Set(mentions.map((m) => m.nodeId))].sort(byDraft),
    }))
    .sort((a, b) => a.entityId.localeCompare(b.entityId));
  for (const unknownEntity of unknownEntityMentions) {
    notes.push(note(
      "unknown-entity-mention", "warn", "entity",
      `${unknownEntity.count} mention${unknownEntity.count === 1 ? "" : "s"} ` +
        `point at codex entry "${unknownEntity.entityId}", which no longer ` +
        `exists; the index is stale or the entry was deleted.`,
      { entityId: unknownEntity.entityId, nodeId: unknownEntity.nodeIds[0] ?? null },
    ));
  }

  const highest = tracks.reduce((max, t) => Math.max(max, t.mentionCount), 0);
  return {
    tracks,
    sequenceNodeIds: ctx.sequence.map((n) => n.id),
    totalMentions: index.mentions.length,
    totalAmbiguousMentions: index.ambiguous.length,
    unknownEntityMentions,
    unmentionedEntityIds: tracks.filter((t) => t.mentionCount === 0).map((t) => t.entityId),
    mostMentionedEntityIds: highest > 0
      ? tracks.filter((t) => t.mentionCount === highest).map((t) => t.entityId)
      : [],
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* 2. Timeline consistency                                             */
/* ------------------------------------------------------------------ */

const PART_OF_DAY_ORDER: Record<string, number> = {
  "pre-dawn": 0, dawn: 1, morning: 2, midday: 3, noon: 3,
  afternoon: 4, evening: 5, dusk: 6, night: 7, midnight: 8,
};

export type StoryTimeScale = "absolute" | "relative" | "unset";

export interface ComparableStoryTime {
  scale: StoryTimeScale;
  /** Days on the scale named by `scale`; null when unset/invalid.
   *  Values are only comparable within one scale. */
  days: number | null;
  label: string;
  /** Set when the stored value cannot be read as stated. */
  problem: "invalid" | "unknown-part-of-day" | null;
}

/** Read a StoryTime as a comparable day value. Absolute times are
 *  epoch days, relative times are writer days plus a part-of-day
 *  fraction; the two scales are deliberately never merged. */
export function comparableStoryTime(time: StoryTime): ComparableStoryTime {
  const label = time.label?.trim() ? time.label.trim() : null;
  if (time.kind === "absolute") {
    // Beyond the JS Date range the value cannot be a real timestamp.
    if (!Number.isFinite(time.at) || Math.abs(time.at) > 8.64e15) {
      return { scale: "absolute", days: null, label: label ?? "Invalid date", problem: "invalid" };
    }
    return {
      scale: "absolute",
      days: time.at / 86_400_000,
      label: label ?? new Date(time.at).toISOString().slice(0, 10),
      problem: null,
    };
  }
  if (time.kind === "relative") {
    if (!Number.isFinite(time.day)) {
      return { scale: "relative", days: null, label: label ?? "Invalid day", problem: "invalid" };
    }
    const partKey = time.partOfDay?.trim().toLowerCase() ?? "";
    const known = partKey === "" || partKey in PART_OF_DAY_ORDER;
    const part = partKey === "" ? 3 : (PART_OF_DAY_ORDER[partKey] ?? 3);
    return {
      scale: "relative",
      days: Math.trunc(time.day) + part / 10,
      label: label ?? `Day ${Math.trunc(time.day)}${time.partOfDay ? `, ${time.partOfDay}` : ""}`,
      problem: known ? null : "unknown-part-of-day",
    };
  }
  return { scale: "unset", days: null, label: label ?? "Unset", problem: null };
}

export interface TimelineUnit {
  nodeId: string;
  title: string;
  kind: string;
  chapterId: string | null;
  draftIndex: number;
  sequenceIndex: number;
  storyTime: StoryTime;
  scale: StoryTimeScale;
  comparableDays: number | null;
  label: string;
}

export interface TimelineTransition {
  fromNodeId: string;
  toNodeId: string;
  direction: "forward" | "backward" | "same" | "unknown";
  /** Signed days on the shared scale; null when not comparable. */
  deltaDays: number | null;
  /** Why the step cannot be read, when direction is "unknown". */
  reason: "unset" | "mixed-scale" | "invalid" | null;
}

export interface TimelineConsistencyOptions {
  unitKinds?: readonly string[];
  chapterKinds?: readonly string[];
  entities?: readonly CodexEntity[];
  mentionIndex?: MentionIndex;
  /** Forward jumps at least this many days produce a note (default 30). */
  largeJumpDays?: number;
  /** Nodes whose backward step is a deliberate flashback/frame move. */
  intentionalBackwardNodeIds?: Iterable<string>;
  maxInversions?: number;
}

export interface TimelineConsistency {
  units: TimelineUnit[];
  timedCount: number;
  unsetNodeIds: string[];
  scaleCounts: Record<StoryTimeScale, number>;
  mixedScales: boolean;
  transitions: TimelineTransition[];
  backwardSteps: TimelineTransition[];
  /** Backward steps the writer marked intentional (notes suppressed). */
  intentionalBackwardCount: number;
  /** Draft-order pairs whose story-time runs backwards, same scale only. */
  inversions: { earlierNodeId: string; laterNodeId: string }[];
  inversionCount: number;
  /** Groups of units sharing one exact story-time on one scale. */
  simultaneousGroups: { scale: StoryTimeScale; label: string; nodeIds: string[] }[];
  spanDaysByScale: { absolute: number | null; relative: number | null };
  largestForwardJump: TimelineTransition | null;
  largestBackwardJump: TimelineTransition | null;
  notes: NovelContinuityNote[];
}

export function checkTimelineConsistency(
  nodes: readonly StoryNode[],
  options: TimelineConsistencyOptions = {},
): TimelineConsistency {
  const ctx = draftContext(nodes, options.unitKinds, options.chapterKinds);
  const notes: NovelContinuityNote[] = [];
  const intentional = new Set(options.intentionalBackwardNodeIds ?? []);
  const largeJumpDays = options.largeJumpDays !== undefined &&
      Number.isFinite(options.largeJumpDays) && options.largeJumpDays > 0
    ? options.largeJumpDays : 30;

  const units: TimelineUnit[] = ctx.sequence.map((node, sequenceIndex) => {
    const comparable = comparableStoryTime(node.storyTime);
    if (comparable.problem === "invalid") {
      notes.push(note(
        "invalid-story-time", "warn", "timeline",
        `"${node.title || node.id}" carries a story-time that cannot be ` +
          `read as a date/day; it is left out of timeline comparisons.`,
        { nodeId: node.id },
      ));
    } else if (comparable.problem === "unknown-part-of-day") {
      notes.push(note(
        "unknown-part-of-day", "info", "timeline",
        `"${node.title || node.id}" uses part of day ` +
          `"${node.storyTime.kind === "relative" ? node.storyTime.partOfDay : ""}", ` +
          `which has no known order; it is placed at midday for sorting. ` +
          `Known parts: ${Object.keys(PART_OF_DAY_ORDER).join(", ")}.`,
        { nodeId: node.id },
      ));
    }
    return {
      nodeId: node.id,
      title: node.title || node.id,
      kind: node.kind,
      chapterId: chapterIdOf(ctx, node.id),
      draftIndex: ctx.draftIndex.get(node.id) ?? sequenceIndex,
      sequenceIndex,
      storyTime: node.storyTime,
      scale: comparable.scale,
      comparableDays: comparable.days,
      label: comparable.label,
    };
  });

  const scaleCounts: Record<StoryTimeScale, number> = {
    absolute: 0, relative: 0, unset: 0,
  };
  for (const unit of units) scaleCounts[unit.scale] += 1;
  const mixedScales = scaleCounts.absolute > 0 && scaleCounts.relative > 0;
  if (mixedScales) {
    notes.push(note(
      "mixed-story-time-scales", "warn", "timeline",
      `${scaleCounts.absolute} scene${scaleCounts.absolute === 1 ? "" : "s"} use ` +
        `calendar dates and ${scaleCounts.relative} use writer days; the two ` +
        `scales cannot be compared, so cross-scale steps are reported as ` +
        `unknown rather than guessed. Picking one scale per document makes ` +
        `the whole timeline readable.`,
    ));
  }
  const unsetNodeIds = units.filter((u) => u.scale === "unset").map((u) => u.nodeId);
  if (units.length > 0 && unsetNodeIds.length > 0) {
    notes.push(note(
      "unset-story-time", "info", "timeline",
      unsetNodeIds.length === units.length
        ? `No scene has a story-time yet, so draft order is the only order available.`
        : `${unsetNodeIds.length} of ${units.length} scenes have no story-time; ` +
          `they keep their draft position and are skipped by timeline comparisons.`,
      { nodeId: unsetNodeIds[0] },
    ));
  }

  // Steps run between consecutive *timed* scenes: an unset scene in
  // between does not hide a backward step or a large jump (unset
  // scenes are reported on their own above).
  const transitions: TimelineTransition[] = [];
  const timedUnits = units.filter((u) => u.scale !== "unset");
  for (let i = 1; i < timedUnits.length; i++) {
    const from = timedUnits[i - 1];
    const to = timedUnits[i];
    let transition: TimelineTransition;
    if (from.comparableDays === null || to.comparableDays === null) {
      const invalid = (from.scale !== "unset" && from.comparableDays === null) ||
        (to.scale !== "unset" && to.comparableDays === null);
      transition = {
        fromNodeId: from.nodeId, toNodeId: to.nodeId,
        direction: "unknown", deltaDays: null,
        reason: invalid ? "invalid" : "unset",
      };
    } else if (from.scale !== to.scale) {
      transition = {
        fromNodeId: from.nodeId, toNodeId: to.nodeId,
        direction: "unknown", deltaDays: null, reason: "mixed-scale",
      };
    } else {
      const delta = round2(to.comparableDays - from.comparableDays);
      transition = {
        fromNodeId: from.nodeId, toNodeId: to.nodeId,
        direction: delta > 0 ? "forward" : delta < 0 ? "backward" : "same",
        deltaDays: delta, reason: null,
      };
    }
    transitions.push(transition);
  }

  const backwardSteps = transitions.filter((t) => t.direction === "backward");
  let intentionalBackwardCount = 0;
  for (const step of backwardSteps) {
    if (intentional.has(step.toNodeId)) {
      intentionalBackwardCount += 1;
      continue;
    }
    notes.push(note(
      "backward-story-time-step", "info", "timeline",
      `Story-time moves back ${Math.abs(step.deltaDays ?? 0)} day` +
        `${Math.abs(step.deltaDays ?? 0) === 1 ? "" : "s"} from ` +
        `"${titleOf(ctx, step.fromNodeId)}" to "${titleOf(ctx, step.toNodeId)}"; ` +
        `that reads as a flashback or frame shift — mark it intentional if ` +
        `it is one, and this note stops.`,
      { nodeId: step.toNodeId, relatedNodeId: step.fromNodeId },
    ));
  }
  for (const step of transitions) {
    if (step.direction === "forward" && (step.deltaDays ?? 0) >= largeJumpDays) {
      notes.push(note(
        "large-story-time-jump", "info", "timeline",
        `Story-time jumps forward ${step.deltaDays} days from ` +
          `"${titleOf(ctx, step.fromNodeId)}" to "${titleOf(ctx, step.toNodeId)}"; ` +
          `a gap that size usually wants a signpost for the reader.`,
        { nodeId: step.toNodeId, relatedNodeId: step.fromNodeId },
      ));
    }
  }

  const timed = units.filter((u) => u.comparableDays !== null);
  const inversions: TimelineConsistency["inversions"] = [];
  let inversionCount = 0;
  const cap = options.maxInversions !== undefined &&
      Number.isFinite(options.maxInversions) && options.maxInversions >= 0
    ? Math.trunc(options.maxInversions) : 50;
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      if (timed[i].scale !== timed[j].scale) continue;
      if ((timed[i].comparableDays as number) > (timed[j].comparableDays as number)) {
        inversionCount += 1;
        if (inversions.length < cap) {
          inversions.push({ earlierNodeId: timed[i].nodeId, laterNodeId: timed[j].nodeId });
        }
      }
    }
  }

  const simultaneous = new Map<string, TimelineUnit[]>();
  for (const unit of timed) {
    const key = `${unit.scale}\u0000${unit.comparableDays}`;
    const list = simultaneous.get(key) ?? [];
    list.push(unit);
    simultaneous.set(key, list);
  }
  const simultaneousGroups = [...simultaneous.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({
      scale: group[0].scale,
      label: group[0].label,
      nodeIds: group.map((u) => u.nodeId),
    }));

  const span = (scale: "absolute" | "relative"): number | null => {
    const values = timed.filter((u) => u.scale === scale)
      .map((u) => u.comparableDays as number);
    return values.length === 0
      ? null : round2(Math.max(...values) - Math.min(...values));
  };
  const byDelta = (list: TimelineTransition[]): TimelineTransition | null =>
    list.length === 0 ? null
      : [...list].sort((a, b) =>
          Math.abs(b.deltaDays ?? 0) - Math.abs(a.deltaDays ?? 0))[0];

  // A scene timed before its own chapter/part container: the container
  // time usually reads as "this chapter happens around…", so a scene
  // predating it is worth a look (a flashback chapter is the exception
  // the writer can mark intentional).
  const unitById = new Map(units.map((u) => [u.nodeId, u]));
  for (const unit of units) {
    if (unit.comparableDays === null || intentional.has(unit.nodeId)) continue;
    const node = ctx.byId.get(unit.nodeId) as StoryNode;
    for (const ancestor of selfAndAncestors(ctx, node).slice(1)) {
      const ancestorTime = comparableStoryTime(ancestor.storyTime);
      if (ancestorTime.days === null || ancestorTime.scale !== unit.scale) continue;
      if (unit.comparableDays < ancestorTime.days) {
        notes.push(note(
          "scene-before-container-time", "info", "timeline",
          `"${unit.title}" is set at ${unit.label}, before its container ` +
            `"${ancestor.title || ancestor.id}" (${ancestorTime.label}); ` +
            `that can be a flashback inside the chapter, or a container ` +
            `time that wants updating.`,
          { nodeId: unit.nodeId, relatedNodeId: ancestor.id },
        ));
      }
      break; // only the nearest timed container speaks for the scene
    }
  }

  // Same entity mentioned in two scenes at one exact story-time.
  if (options.mentionIndex) {
    const nameOf = new Map((options.entities ?? []).map((e) => [e.id, e.name]));
    const byEntityTime = new Map<string, Set<string>>();
    for (const mention of options.mentionIndex.mentions) {
      const seqAt = sequenceIndexOf(ctx, mention.nodeId);
      if (seqAt === null) continue;
      const unit = units[seqAt];
      if (!unit || unit.comparableDays === null) continue;
      const key = `${mention.entityId}\u0000${unit.scale}\u0000${unit.comparableDays}`;
      const set = byEntityTime.get(key) ?? new Set<string>();
      set.add(unit.nodeId);
      byEntityTime.set(key, set);
    }
    for (const [key, nodeIds] of [...byEntityTime.entries()].sort()) {
      if (nodeIds.size < 2) continue;
      const entityId = key.split("\u0000")[0];
      const orderedIds = [...nodeIds].sort((a, b) =>
        (unitById.get(a)?.sequenceIndex ?? 0) - (unitById.get(b)?.sequenceIndex ?? 0));
      const label = unitById.get(orderedIds[0])?.label ?? "";
      notes.push(note(
        "simultaneous-entity-mentions", "info", "timeline",
        `${nameOf.get(entityId) ?? entityId} is mentioned in ` +
          `${orderedIds.length} scenes set at the same story-time (${label}): ` +
          `${orderedIds.map((id) => `"${titleOf(ctx, id)}"`).join(", ")}. ` +
          `Parallel scenes, a memory, or one scene split in two all read ` +
          `this way; it is only a problem if the entity must be in one place.`,
        { entityId, nodeId: orderedIds[0], relatedNodeId: orderedIds[1] },
      ));
    }
  }

  return {
    units,
    timedCount: timed.length,
    unsetNodeIds,
    scaleCounts,
    mixedScales,
    transitions,
    backwardSteps,
    intentionalBackwardCount,
    inversions,
    inversionCount,
    simultaneousGroups,
    spanDaysByScale: { absolute: span("absolute"), relative: span("relative") },
    largestForwardJump: byDelta(transitions.filter((t) => t.direction === "forward")),
    largestBackwardJump: byDelta(backwardSteps),
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* 3. POV / tense consistency (descriptive)                            */
/* ------------------------------------------------------------------ */

/** Tense spellings that mean the same choice; unknown tenses are
 *  carried as written (lowercased), never dropped. */
export const TENSE_ALIASES: Record<string, string> = {
  "past": "past", "simple past": "past", "past tense": "past",
  "preterite": "past", "past simple": "past",
  "present": "present", "simple present": "present",
  "present tense": "present", "historical present": "present",
  "present simple": "present",
  "future": "future", "future tense": "future",
  "past perfect": "past perfect", "pluperfect": "past perfect",
  "present perfect": "present perfect",
  "past continuous": "past continuous", "past progressive": "past continuous",
  "present continuous": "present continuous",
  "present progressive": "present continuous",
  "mixed": "mixed", "varies": "mixed", "shifting": "mixed",
};

export function canonicalTense(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/\s+/g, " ").trim().toLowerCase();
  if (!cleaned) return null;
  return TENSE_ALIASES[cleaned] ?? cleaned;
}

/* ----- English text signals (estimate only) ----- */

export type NarrativePersonEstimate =
  | "first" | "second" | "third" | "mixed" | "inconclusive";
export type NarrativeTenseEstimate =
  | "past" | "present" | "future" | "mixed" | "inconclusive";

export interface NarrativeSignals {
  person: NarrativePersonEstimate;
  personCounts: { first: number; second: number; third: number };
  personSignalCount: number;
  /** 0..1; low counts and close margins both pull this down. */
  personConfidence: number;
  tense: NarrativeTenseEstimate;
  tenseCounts: { past: number; present: number; future: number };
  tenseSignalCount: number;
  tenseConfidence: number;
  /** Words outside quoted dialogue (the words actually read). */
  narrationWordCount: number;
  /** Words inside quotes, excluded so dialogue cannot flip the read. */
  dialogueWordCount: number;
  note: string;
}

const FIRST_PERSON = new Set([
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours", "ourselves",
]);
const SECOND_PERSON = new Set([
  "you", "your", "yours", "yourself", "yourselves", "thou", "thee", "thy",
]);
const THIRD_PERSON = new Set([
  "he", "him", "his", "himself", "she", "her", "hers", "herself",
  "they", "them", "their", "theirs", "themselves", "it", "its", "itself",
]);
const PAST_MARKERS = new Set([
  "was", "were", "had", "did", "said", "went", "came", "saw", "took",
  "gave", "found", "thought", "knew", "felt", "left", "stood", "sat",
  "ran", "brought", "began", "spoke", "wrote", "grew", "kept", "held",
  "told", "became", "heard", "meant", "met", "paid", "sent", "built",
]);
const PRESENT_MARKERS = new Set([
  "is", "are", "am", "has", "have", "do", "does", "seems", "looks",
  "feels", "sounds",
]);
const FUTURE_MARKERS = new Set(["will", "shall"]);
/** -ed words that are not past-tense verbs. */
const NOT_PAST_ED = new Set([
  "indeed", "naked", "wicked", "sacred", "crooked", "rugged", "jagged",
  "beloved", "hundred", "kindred", "hatred", "seed", "weed", "deed",
  "speed", "breed", "greed", "red", "bed", "shed", "need", "feed",
  "bleed", "heed", "proceed", "succeed", "exceed", "embed",
]);

const wordTokens = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g) ?? [])
    .map((t) => t.replace(/’/g, "'"));

function classifySignals<T extends string>(
  counts: Record<T, number>,
): { value: T | "mixed" | "inconclusive"; total: number; confidence: number } {
  const entries = (Object.entries(counts) as [T, number][])
    .sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  if (total < 4 || entries[0][1] === 0) {
    return { value: "inconclusive", total, confidence: 0 };
  }
  const leadShare = entries[0][1] / total;
  const confidence = round2(leadShare * Math.min(1, total / 8));
  const margin = entries[0][1] - (entries[1]?.[1] ?? 0);
  if (leadShare < 0.6 || margin < 2) {
    return { value: "mixed", total, confidence };
  }
  return { value: entries[0][0], total, confidence };
}

/** Estimate narrative person/tense from English text signals.
 *  Quoted dialogue is excluded first. This is a heuristic read for
 *  the writer to compare against their manual POV/tense fields —
 *  the fields always win, and free-indirect or epistolary passages
 *  legitimately read as "mixed". */
export function estimateNarrativeSignals(text: string): NarrativeSignals {
  const dialogueSpans: string[] = [];
  const narration = (text ?? "").replace(
    /“[^”\n]*”|"[^"\n]*"/g,
    (span) => { dialogueSpans.push(span); return " "; },
  );
  const tokens = wordTokens(narration);
  const personCounts = { first: 0, second: 0, third: 0 };
  const tenseCounts = { past: 0, present: 0, future: 0 };
  for (const token of tokens) {
    const base = token.split("'")[0];
    if (FIRST_PERSON.has(token) || FIRST_PERSON.has(base)) personCounts.first += 1;
    else if (SECOND_PERSON.has(token) || SECOND_PERSON.has(base)) personCounts.second += 1;
    else if (THIRD_PERSON.has(token) || THIRD_PERSON.has(base)) personCounts.third += 1;

    if (token.endsWith("'ll") || token === "won't") tenseCounts.future += 1;
    else if (FUTURE_MARKERS.has(token)) tenseCounts.future += 1;
    else if (PAST_MARKERS.has(token)) tenseCounts.past += 1;
    else if (PRESENT_MARKERS.has(token)) tenseCounts.present += 1;
    else if (
      token.length > 3 && token.endsWith("ed") && !NOT_PAST_ED.has(token)
    ) tenseCounts.past += 1;
  }
  const person = classifySignals(personCounts);
  const tense = classifySignals(tenseCounts);
  return {
    person: person.value,
    personCounts,
    personSignalCount: person.total,
    personConfidence: person.confidence,
    tense: tense.value,
    tenseCounts,
    tenseSignalCount: tense.total,
    tenseConfidence: tense.confidence,
    narrationWordCount: tokens.length,
    dialogueWordCount: dialogueSpans
      .reduce((sum, span) => sum + wordTokens(span).length, 0),
    note: "English pronoun/verb-signal estimate with quoted dialogue " +
      "excluded; the manual POV/tense fields always win over this read.",
  };
}

/* ----- Effective POV/tense over the scene sequence ----- */

export interface PovTenseUnit {
  nodeId: string;
  title: string;
  chapterId: string | null;
  draftIndex: number;
  sequenceIndex: number;
  /** Effective POV: the scene's own, else the nearest ancestor's. */
  povEntityId: string | null;
  povSourceNodeId: string | null;
  povInherited: boolean;
  /** Canonical effective tense (see canonicalTense). */
  tense: string | null;
  rawTense: string | null;
  tenseSourceNodeId: string | null;
  tenseInherited: boolean;
  /** Whether the POV entity is named in this scene; null when there
   *  is no POV or no mention index. A first-person narrator is often
   *  never named, so false is evidence, not an error. */
  povMentioned: boolean | null;
  signals: NarrativeSignals | null;
}

export interface ValueDistribution {
  value: string | null;
  count: number;
  share: number;
  nodeIds: string[];
}

export interface ValueRun {
  value: string | null;
  nodeIds: string[];
  startNodeId: string;
  endNodeId: string;
}

export interface PovTenseTransition {
  fromNodeId: string;
  toNodeId: string;
  changed: ("pov" | "tense")[];
  fromPovEntityId: string | null;
  toPovEntityId: string | null;
  fromTense: string | null;
  toTense: string | null;
  /** The writer marked the arriving scene's shift intentional. */
  intentional: boolean;
}

export interface ValueIsland {
  nodeId: string;
  value: string;
  surroundingValue: string;
}

export interface PovTenseChapterSummary {
  chapterId: string | null;
  unitNodeIds: string[];
  povValues: string[];
  tenseValues: string[];
  dominantPovEntityId: string | null;
  dominantTense: string | null;
  povSwitches: number;
  tenseSwitches: number;
}

export interface PovTenseConsistencyOptions {
  unitKinds?: readonly string[];
  chapterKinds?: readonly string[];
  entities?: readonly CodexEntity[];
  mentionIndex?: MentionIndex;
  /** Writer-stated expectation; scenes differing from it are listed
   *  descriptively (rotating POV is a structure, not a mistake). */
  expectedPovEntityId?: string | null;
  expectedTense?: string | null;
  /** Scenes whose POV/tense shift is deliberate (frame, letter…). */
  intentionalNodeIds?: Iterable<string>;
  /** Body text per node, for the labeled signal estimate. */
  textsByNode?: ReadonlyMap<string, string> | Record<string, string>;
}

export interface PovTenseConsistency {
  units: PovTenseUnit[];
  povDistribution: ValueDistribution[];
  tenseDistribution: ValueDistribution[];
  /** Most frequent stated value; ties list every tied value. */
  dominantPov: { value: string; count: number; share: number; tiedValues: string[] } | null;
  dominantTense: { value: string; count: number; share: number; tiedValues: string[] } | null;
  unsetPovNodeIds: string[];
  unsetTenseNodeIds: string[];
  povRuns: ValueRun[];
  tenseRuns: ValueRun[];
  transitions: PovTenseTransition[];
  povSwitchCount: number;
  tenseSwitchCount: number;
  /** Single-scene runs flanked by the same other value (A B A). */
  povIslands: ValueIsland[];
  tenseIslands: ValueIsland[];
  chapters: PovTenseChapterSummary[];
  /** Scenes where the POV entity is / is not named (index permitting). */
  povMentionedCount: number;
  povUnmentionedNodeIds: string[];
  notes: NovelContinuityNote[];
}

function distribution(
  units: readonly PovTenseUnit[],
  valueOf: (u: PovTenseUnit) => string | null,
): ValueDistribution[] {
  const byValue = new Map<string | null, string[]>();
  for (const unit of units) {
    const value = valueOf(unit);
    const list = byValue.get(value) ?? [];
    list.push(unit.nodeId);
    byValue.set(value, list);
  }
  return [...byValue.entries()]
    .map(([value, nodeIds]) => ({
      value, count: nodeIds.length,
      share: share(nodeIds.length, units.length), nodeIds,
    }))
    .sort((a, b) =>
      b.count - a.count ||
      String(a.value ?? "").localeCompare(String(b.value ?? "")));
}

function dominantOf(
  dist: readonly ValueDistribution[],
  totalUnits: number,
): PovTenseConsistency["dominantPov"] {
  const stated = dist.filter((d) => d.value !== null);
  if (stated.length === 0) return null;
  const top = stated[0].count;
  const tied = stated.filter((d) => d.count === top)
    .map((d) => d.value as string).sort();
  return {
    value: tied[0], count: top,
    share: share(top, totalUnits), tiedValues: tied,
  };
}

function runsOf(
  units: readonly PovTenseUnit[],
  valueOf: (u: PovTenseUnit) => string | null,
): ValueRun[] {
  const runs: ValueRun[] = [];
  for (const unit of units) {
    const value = valueOf(unit);
    const last = runs[runs.length - 1];
    if (last && last.value === value) {
      last.nodeIds.push(unit.nodeId);
      last.endNodeId = unit.nodeId;
    } else {
      runs.push({
        value, nodeIds: [unit.nodeId],
        startNodeId: unit.nodeId, endNodeId: unit.nodeId,
      });
    }
  }
  return runs;
}

function islandsOf(runs: readonly ValueRun[]): ValueIsland[] {
  const islands: ValueIsland[] = [];
  for (let i = 1; i < runs.length - 1; i++) {
    const run = runs[i];
    const before = runs[i - 1];
    const after = runs[i + 1];
    if (
      run.nodeIds.length === 1 && run.value !== null &&
      before.value !== null && before.value === after.value &&
      before.value !== run.value
    ) {
      islands.push({
        nodeId: run.nodeIds[0], value: run.value,
        surroundingValue: before.value,
      });
    }
  }
  return islands;
}

export function describePovTenseConsistency(
  nodes: readonly StoryNode[],
  options: PovTenseConsistencyOptions = {},
): PovTenseConsistency {
  const ctx = draftContext(nodes, options.unitKinds, options.chapterKinds);
  const notes: NovelContinuityNote[] = [];
  const intentional = new Set(options.intentionalNodeIds ?? []);
  const entityName = new Map((options.entities ?? []).map((e) => [e.id, e.name]));
  const mentionedInNode = new Map<string, Set<string>>();
  if (options.mentionIndex) {
    for (const mention of options.mentionIndex.mentions) {
      const set = mentionedInNode.get(mention.nodeId) ?? new Set<string>();
      set.add(mention.entityId);
      mentionedInNode.set(mention.nodeId, set);
    }
  }
  const textOf = (id: string): string | undefined => {
    if (!options.textsByNode) return undefined;
    return options.textsByNode instanceof Map
      ? options.textsByNode.get(id)
      : (options.textsByNode as Record<string, string>)[id];
  };

  const units: PovTenseUnit[] = ctx.sequence.map((node, sequenceIndex) => {
    const chain = selfAndAncestors(ctx, node);
    const povSource = chain.find((n) => n.povEntityId !== null) ?? null;
    const tenseSource = chain.find((n) => canonicalTense(n.tense) !== null) ?? null;
    const povEntityId = povSource?.povEntityId ?? null;
    const text = textOf(node.id);
    return {
      nodeId: node.id,
      title: node.title || node.id,
      chapterId: chapterIdOf(ctx, node.id),
      draftIndex: ctx.draftIndex.get(node.id) ?? sequenceIndex,
      sequenceIndex,
      povEntityId,
      povSourceNodeId: povSource?.id ?? null,
      povInherited: povSource !== null && povSource.id !== node.id,
      tense: canonicalTense(tenseSource?.tense),
      rawTense: tenseSource?.tense ?? null,
      tenseSourceNodeId: tenseSource?.id ?? null,
      tenseInherited: tenseSource !== null && tenseSource.id !== node.id,
      povMentioned: povEntityId === null || !options.mentionIndex
        ? null
        : (mentionedInNode.get(node.id)?.has(povEntityId) ?? false),
      signals: text !== undefined ? estimateNarrativeSignals(text) : null,
    };
  });

  if (options.entities) {
    const known = new Set(options.entities.map((e) => e.id));
    for (const unit of units) {
      if (unit.povEntityId !== null && !known.has(unit.povEntityId)) {
        notes.push(note(
          "unknown-pov-entity", "warn", "pov-tense",
          `"${unit.title}" names POV entity "${unit.povEntityId}", which is ` +
            `not in the codex${unit.povInherited ? ` (inherited from "${titleOf(ctx, unit.povSourceNodeId ?? "")}")` : ""}.`,
          { nodeId: unit.nodeId, entityId: unit.povEntityId },
        ));
      }
    }
  }

  const expectedPov = options.expectedPovEntityId ?? null;
  const expectedTense = canonicalTense(options.expectedTense);
  for (const unit of units) {
    if (intentional.has(unit.nodeId)) continue;
    if (expectedPov !== null && unit.povEntityId !== null &&
        unit.povEntityId !== expectedPov) {
      notes.push(note(
        "pov-differs-from-expectation", "info", "pov-tense",
        `"${unit.title}" is told from ${entityName.get(unit.povEntityId) ?? unit.povEntityId}'s ` +
          `point of view rather than ${entityName.get(expectedPov) ?? expectedPov}'s; ` +
          `rotating POV is a structure, listed here so the pattern is visible.`,
        { nodeId: unit.nodeId, entityId: unit.povEntityId },
      ));
    }
    if (expectedTense !== null && unit.tense !== null &&
        unit.tense !== expectedTense) {
      notes.push(note(
        "tense-differs-from-expectation", "info", "pov-tense",
        `"${unit.title}" is marked ${unit.tense} tense rather than ${expectedTense}; ` +
          `a deliberate shift (frame, letter, historical present) can be ` +
          `marked intentional to stop this note.`,
        { nodeId: unit.nodeId },
      ));
    }
    // Signal estimate vs the manual field: only a confident, plain
    // past/present/future disagreement is worth surfacing.
    const signals = unit.signals;
    if (
      signals && unit.tense !== null &&
      ["past", "present", "future"].includes(unit.tense) &&
      ["past", "present", "future"].includes(signals.tense) &&
      signals.tense !== unit.tense && signals.tenseConfidence >= 0.5
    ) {
      notes.push(note(
        "tense-signals-differ-from-field", "info", "pov-tense",
        `"${unit.title}" is marked ${unit.tense} tense, but its narration ` +
          `signals lean ${signals.tense} (estimate, dialogue excluded, ` +
          `confidence ${signals.tenseConfidence}); the field stands unless ` +
          `you change it.`,
        { nodeId: unit.nodeId },
      ));
    }
  }

  const transitions: PovTenseTransition[] = [];
  for (let i = 1; i < units.length; i++) {
    const from = units[i - 1];
    const to = units[i];
    const changed: ("pov" | "tense")[] = [];
    if (from.povEntityId !== to.povEntityId) changed.push("pov");
    if (from.tense !== to.tense) changed.push("tense");
    if (changed.length === 0) continue;
    transitions.push({
      fromNodeId: from.nodeId, toNodeId: to.nodeId, changed,
      fromPovEntityId: from.povEntityId, toPovEntityId: to.povEntityId,
      fromTense: from.tense, toTense: to.tense,
      intentional: intentional.has(to.nodeId),
    });
  }

  const povDistribution = distribution(units, (u) => u.povEntityId);
  const tenseDistribution = distribution(units, (u) => u.tense);
  const povRuns = runsOf(units, (u) => u.povEntityId);
  const tenseRuns = runsOf(units, (u) => u.tense);

  const chapterBuckets = new Map<string | null, PovTenseUnit[]>();
  for (const unit of units) {
    const list = chapterBuckets.get(unit.chapterId) ?? [];
    list.push(unit);
    chapterBuckets.set(unit.chapterId, list);
  }
  const switches = (
    list: readonly PovTenseUnit[],
    valueOf: (u: PovTenseUnit) => string | null,
  ): number => list.reduce(
    (count, unit, i) => count + (i > 0 && valueOf(unit) !== valueOf(list[i - 1]) ? 1 : 0),
    0,
  );
  const chapters: PovTenseChapterSummary[] = [...chapterBuckets.entries()]
    .sort((a, b) =>
      (a[1][0]?.sequenceIndex ?? 0) - (b[1][0]?.sequenceIndex ?? 0))
    .map(([chapterId, list]) => ({
      chapterId,
      unitNodeIds: list.map((u) => u.nodeId),
      povValues: [...new Set(list.map((u) => u.povEntityId)
        .filter((v): v is string => v !== null))],
      tenseValues: [...new Set(list.map((u) => u.tense)
        .filter((v): v is string => v !== null))],
      dominantPovEntityId: dominantOf(
        distribution(list, (u) => u.povEntityId), list.length)?.value ?? null,
      dominantTense: dominantOf(
        distribution(list, (u) => u.tense), list.length)?.value ?? null,
      povSwitches: switches(list, (u) => u.povEntityId),
      tenseSwitches: switches(list, (u) => u.tense),
    }));

  return {
    units,
    povDistribution,
    tenseDistribution,
    dominantPov: dominantOf(povDistribution, units.length),
    dominantTense: dominantOf(tenseDistribution, units.length),
    unsetPovNodeIds: units.filter((u) => u.povEntityId === null).map((u) => u.nodeId),
    unsetTenseNodeIds: units.filter((u) => u.tense === null).map((u) => u.nodeId),
    povRuns,
    tenseRuns,
    transitions,
    povSwitchCount: transitions.filter((t) => t.changed.includes("pov")).length,
    tenseSwitchCount: transitions.filter((t) => t.changed.includes("tense")).length,
    povIslands: islandsOf(povRuns),
    tenseIslands: islandsOf(tenseRuns),
    chapters,
    povMentionedCount: units.filter((u) => u.povMentioned === true).length,
    povUnmentionedNodeIds: units
      .filter((u) => u.povMentioned === false).map((u) => u.nodeId),
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* 4. Chapter goal progress                                            */
/* ------------------------------------------------------------------ */

export type ChapterGoalState =
  | "no-goal" | "not-started" | "in-progress" | "near-goal" | "met" | "over-goal";

export interface ChapterGoalProgressOptions {
  chapterKinds?: readonly string[];
  unitKinds?: readonly string[];
  wordsByNode?: WordsByNode;
  /** Goal applied to chapters with neither their own goal nor scene goals. */
  defaultChapterGoal?: number | null;
  /** Ratio at which a chapter reads as near its goal (default 0.9). */
  nearRatio?: number;
  /** Writer pace, for an estimated days-to-goal per chapter. */
  dailyPaceWords?: number | null;
}

export interface ChapterGoalEntry {
  chapterId: string;
  title: string;
  status: string;
  draftIndex: number;
  depth: number;
  /** Nested inside another chapter; listed, but excluded from totals
   *  so its words are never counted twice. */
  nested: boolean;
  countedInTotals: boolean;
  /** Subtree words, research kinds excluded. */
  words: number;
  ownWords: number;
  descendantWords: number;
  goal: number | null;
  goalSource: "chapter" | "descendant-goals" | "default" | "none";
  progress: GoalProgress | null;
  remaining: number;
  overBy: number;
  /** Uncapped ratio; null without a goal. */
  ratio: number | null;
  percent: number | null;
  state: ChapterGoalState;
  sceneCount: number;
  scenesWithWords: number;
  emptySceneNodeIds: string[];
  averageSceneWords: number | null;
  longestScene: { nodeId: string; words: number } | null;
  shortestScene: { nodeId: string; words: number } | null;
  sceneStatusCounts: Record<string, number>;
  /** Sum of word goals on non-chapter descendants (scene goals). */
  descendantGoalTotal: number;
  descendantGoalsMet: number;
  descendantGoalCount: number;
  /** Ceil(remaining / pace); null without a goal or a usable pace. */
  estimatedDaysAtPace: number | null;
}

export interface ChapterGoalProgress {
  chapters: ChapterGoalEntry[];
  chapterCount: number;
  topLevelChapterCount: number;
  /** Top-level chapters only — nested chapters ride inside these. */
  totalChapterWords: number;
  totalGoal: number;
  combinedProgress: GoalProgress | null;
  chaptersWithGoals: number;
  chaptersMet: number;
  chaptersNear: number;
  chaptersOver: number;
  /** Non-research words outside any chapter (front matter, loose scenes). */
  unchapteredWords: number;
  /** Every non-research word in the tree; chapter + unchaptered. */
  totalWords: number;
  medianChapterWords: number | null;
  longestChapter: { chapterId: string; words: number } | null;
  shortestChapter: { chapterId: string; words: number } | null;
  notes: NovelContinuityNote[];
}

export function chapterGoalProgress(
  nodes: readonly StoryNode[],
  options: ChapterGoalProgressOptions = {},
): ChapterGoalProgress {
  const ctx = draftContext(nodes, options.unitKinds, options.chapterKinds);
  const notes: NovelContinuityNote[] = [];
  const ownWords = wordsAccessor(options.wordsByNode);
  const research = new Set<string>(CONTINUITY_RESEARCH_KINDS);
  const unitKinds = kindSet(options.unitKinds, DEFAULT_CONTINUITY_UNIT_KINDS);
  const nearRatio = options.nearRatio !== undefined &&
      Number.isFinite(options.nearRatio) && options.nearRatio > 0 &&
      options.nearRatio <= 1
    ? options.nearRatio : 0.9;
  const pace = options.dailyPaceWords !== undefined &&
      options.dailyPaceWords !== null &&
      Number.isFinite(options.dailyPaceWords) && options.dailyPaceWords > 0
    ? options.dailyPaceWords : null;
  const defaultGoal = options.defaultChapterGoal !== undefined &&
      options.defaultChapterGoal !== null &&
      Number.isFinite(options.defaultChapterGoal) && options.defaultChapterGoal > 0
    ? Math.trunc(options.defaultChapterGoal) : null;

  // Subtree word totals with research kinds contributing zero of
  // their own (their descendants still count on their own merits).
  const subtreeWords = new Map<string, number>();
  for (let i = ctx.ordered.length - 1; i >= 0; i--) {
    const node = ctx.ordered[i];
    const own = research.has(node.kind) ? 0 : ownWords(node.id);
    subtreeWords.set(node.id, own + (subtreeWords.get(node.id) ?? 0));
    if (node.parentId !== null && ctx.byId.has(node.parentId)) {
      subtreeWords.set(
        node.parentId,
        (subtreeWords.get(node.parentId) ?? 0) + (subtreeWords.get(node.id) ?? 0),
      );
    }
  }
  const childrenByParent = new Map<string, StoryNode[]>();
  for (const node of ctx.ordered) {
    if (node.parentId === null) continue;
    const list = childrenByParent.get(node.parentId) ?? [];
    list.push(node);
    childrenByParent.set(node.parentId, list);
  }
  const descendantsOf = (id: string): StoryNode[] => {
    const out: StoryNode[] = [];
    const seen = new Set<string>([id]);
    const walk = (parentId: string) => {
      for (const node of childrenByParent.get(parentId) ?? []) {
        if (seen.has(node.id)) continue;
        seen.add(node.id);
        out.push(node);
        walk(node.id);
      }
    };
    walk(id);
    return out;
  };

  const chapterNodes = ctx.ordered.filter((n) => ctx.chapterKinds.has(n.kind));
  const chapters: ChapterGoalEntry[] = chapterNodes.map((chapter) => {
    const ancestors = selfAndAncestors(ctx, chapter).slice(1);
    const nested = ancestors.some((a) => ctx.chapterKinds.has(a.kind));
    const descendants = descendantsOf(chapter.id);
    const scenes = descendants.filter((n) => unitKinds.has(n.kind));
    const words = subtreeWords.get(chapter.id) ?? 0;
    const own = research.has(chapter.kind) ? 0 : ownWords(chapter.id);

    // Outermost goal-bearing descendants only: a scene goal and the
    // beat goals inside it describe the same words, so counting both
    // would double the derived chapter goal.
    const goalBearers: StoryNode[] = [];
    for (const candidate of descendants) {
      if (ctx.chapterKinds.has(candidate.kind) ||
          candidate.wordGoal === null || candidate.wordGoal <= 0) continue;
      const covered = selfAndAncestors(ctx, candidate).slice(1)
        .some((a) => a.id !== chapter.id &&
          goalBearers.some((b) => b.id === a.id));
      if (!covered) goalBearers.push(candidate);
    }
    const descendantGoalTotal = goalBearers
      .reduce((sum, n) => sum + (n.wordGoal as number), 0);
    let goal: number | null = null;
    let goalSource: ChapterGoalEntry["goalSource"] = "none";
    if (chapter.wordGoal !== null && chapter.wordGoal > 0) {
      goal = Math.trunc(chapter.wordGoal);
      goalSource = "chapter";
    } else if (descendantGoalTotal > 0) {
      goal = descendantGoalTotal;
      goalSource = "descendant-goals";
    } else if (defaultGoal !== null) {
      goal = defaultGoal;
      goalSource = "default";
    }

    const progress = goalProgress(words, goal);
    const ratio = progress?.ratio ?? null;
    const state: ChapterGoalState = goal === null
      ? "no-goal"
      : words === 0 ? "not-started"
      : words > goal ? "over-goal"
      : words === goal ? "met"
      : (ratio as number) >= nearRatio ? "near-goal"
      : "in-progress";

    const sceneWords = scenes.map((scene) => ({
      nodeId: scene.id,
      words: subtreeWords.get(scene.id) ?? 0,
    }));
    const sceneStatusCounts: Record<string, number> = {};
    for (const scene of scenes) {
      sceneStatusCounts[scene.status] = (sceneStatusCounts[scene.status] ?? 0) + 1;
    }
    const byWords = [...sceneWords].sort((a, b) =>
      a.words - b.words ||
      (ctx.draftIndex.get(a.nodeId) ?? 0) - (ctx.draftIndex.get(b.nodeId) ?? 0));

    if (chapter.status === "final" && goal !== null && words < goal) {
      notes.push(note(
        "final-chapter-below-goal", "info", "chapter-goal",
        `"${chapter.title || chapter.id}" is marked final at ${words} of ` +
          `${goal} goal words; a short final chapter can be the right ` +
          `length — this only records the gap.`,
        { nodeId: chapter.id },
      ));
    }

    return {
      chapterId: chapter.id,
      title: chapter.title || chapter.id,
      status: chapter.status,
      draftIndex: ctx.draftIndex.get(chapter.id) ?? 0,
      depth: ctx.depth.get(chapter.id) ?? 1,
      nested,
      countedInTotals: !nested,
      words,
      ownWords: own,
      descendantWords: words - own,
      goal,
      goalSource,
      progress,
      remaining: progress?.remaining ?? 0,
      overBy: progress?.overBy ?? 0,
      ratio,
      percent: progress?.percent ?? null,
      state,
      sceneCount: scenes.length,
      scenesWithWords: sceneWords.filter((s) => s.words > 0).length,
      emptySceneNodeIds: sceneWords.filter((s) => s.words === 0).map((s) => s.nodeId),
      averageSceneWords: scenes.length > 0
        ? round2(sceneWords.reduce((sum, s) => sum + s.words, 0) / scenes.length)
        : null,
      longestScene: byWords.length > 0 ? byWords[byWords.length - 1] : null,
      shortestScene: byWords.length > 0 ? byWords[0] : null,
      sceneStatusCounts,
      descendantGoalTotal,
      descendantGoalsMet: goalBearers.filter(
        (n) => (subtreeWords.get(n.id) ?? 0) >= (n.wordGoal as number)).length,
      descendantGoalCount: goalBearers.length,
      estimatedDaysAtPace: goal === null || pace === null
        ? null
        : Math.ceil((progress?.remaining ?? 0) / pace),
    };
  });

  const counted = chapters.filter((c) => c.countedInTotals);
  const totalChapterWords = counted.reduce((sum, c) => sum + c.words, 0);
  const withGoals = counted.filter((c) => c.goal !== null);
  const totalGoal = withGoals.reduce((sum, c) => sum + (c.goal as number), 0);
  const goalWords = withGoals.reduce((sum, c) => sum + c.words, 0);
  const unchapteredWords = ctx.ordered
    .filter((n) => !research.has(n.kind) && chapterIdOf(ctx, n.id) === null)
    .reduce((sum, n) => sum + ownWords(n.id), 0);
  const totalWords = ctx.ordered
    .filter((n) => !research.has(n.kind))
    .reduce((sum, n) => sum + ownWords(n.id), 0);

  const sortedWords = counted.map((c) => c.words).sort((a, b) => a - b);
  const median = sortedWords.length === 0
    ? null
    : sortedWords.length % 2 === 1
      ? sortedWords[(sortedWords.length - 1) / 2]
      : round2((sortedWords[sortedWords.length / 2 - 1] +
          sortedWords[sortedWords.length / 2]) / 2);
  const byChapterWords = [...counted].sort((a, b) =>
    a.words - b.words || a.draftIndex - b.draftIndex);

  return {
    chapters,
    chapterCount: chapters.length,
    topLevelChapterCount: counted.length,
    totalChapterWords,
    totalGoal,
    combinedProgress: totalGoal > 0 ? goalProgress(goalWords, totalGoal) : null,
    chaptersWithGoals: withGoals.length,
    chaptersMet: counted.filter(
      (c) => c.state === "met" || c.state === "over-goal").length,
    chaptersNear: counted.filter((c) => c.state === "near-goal").length,
    chaptersOver: counted.filter((c) => c.state === "over-goal").length,
    unchapteredWords,
    totalWords,
    medianChapterWords: median,
    longestChapter: byChapterWords.length > 0
      ? { chapterId: byChapterWords[byChapterWords.length - 1].chapterId,
          words: byChapterWords[byChapterWords.length - 1].words }
      : null,
    shortestChapter: byChapterWords.length > 0
      ? { chapterId: byChapterWords[0].chapterId, words: byChapterWords[0].words }
      : null,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Combined report                                                     */
/* ------------------------------------------------------------------ */

export interface NovelContinuityOptions {
  unitKinds?: readonly string[];
  chapterKinds?: readonly string[];
  coOccurrenceLimit?: number;
  /** Default: a third of the sequence, once it has 12+ units. */
  longAbsenceUnits?: number;
  largeJumpDays?: number;
  intentionalBackwardNodeIds?: Iterable<string>;
  maxInversions?: number;
  expectedPovEntityId?: string | null;
  expectedTense?: string | null;
  intentionalNodeIds?: Iterable<string>;
  defaultChapterGoal?: number | null;
  nearRatio?: number;
  dailyPaceWords?: number | null;
}

export interface NovelContinuityInput {
  nodes: readonly StoryNode[];
  entities?: readonly CodexEntity[];
  /** Prebuilt mention index; wins over `texts` for mention data. */
  mentionIndex?: MentionIndex;
  /** Node body texts. Indexed for mentions when no index is given
   *  (reordered into draft order first), and always used for the
   *  labeled POV/tense signal estimate. */
  texts?: readonly NodeText[];
  wordsByNode?: WordsByNode;
  options?: NovelContinuityOptions;
}

export interface NovelContinuityReport {
  entityTracking: EntityMentionTracking;
  timeline: TimelineConsistency;
  povTense: PovTenseConsistency;
  chapterGoals: ChapterGoalProgress;
  /** Every note from the four sections, warnings first. */
  notes: NovelContinuityNote[];
  summary: {
    unitCount: number;
    chapterCount: number;
    entityCount: number;
    mentionCount: number;
    ambiguousMentionCount: number;
    timedUnitCount: number;
    povSwitchCount: number;
    tenseSwitchCount: number;
    chaptersWithGoals: number;
    chaptersMet: number;
    totalWords: number;
    noteCounts: { warn: number; info: number };
    noteCountsByCategory: Record<NovelContinuityCategory, number>;
  };
}

export function buildNovelContinuityReport(
  input: NovelContinuityInput,
): NovelContinuityReport {
  const options = input.options ?? {};
  const entities = input.entities ?? [];
  const ctx = draftContext(input.nodes, options.unitKinds, options.chapterKinds);

  // Texts in draft order (unknown nodes last, stable), merged per node
  // for signal estimation.
  const orderedTexts = [...(input.texts ?? [])]
    .map((text, i) => ({ text, i }))
    .sort((a, b) =>
      (ctx.draftIndex.get(a.text.nodeId) ?? Number.MAX_SAFE_INTEGER) -
        (ctx.draftIndex.get(b.text.nodeId) ?? Number.MAX_SAFE_INTEGER) ||
      a.i - b.i)
    .map(({ text }) => text);
  const textsByNode = new Map<string, string>();
  for (const { nodeId, text } of orderedTexts) {
    const existing = textsByNode.get(nodeId);
    textsByNode.set(nodeId, existing === undefined ? text : `${existing}\n${text}`);
  }
  const mentionIndex = input.mentionIndex ??
    indexMentions(entities, orderedTexts);

  const longAbsenceUnits = options.longAbsenceUnits ??
    (ctx.sequence.length >= 12 ? Math.ceil(ctx.sequence.length / 3) : undefined);

  const entityTracking = trackEntityMentions(entities, input.nodes, mentionIndex, {
    unitKinds: options.unitKinds,
    chapterKinds: options.chapterKinds,
    wordsByNode: input.wordsByNode,
    coOccurrenceLimit: options.coOccurrenceLimit,
    longAbsenceUnits,
  });
  const timeline = checkTimelineConsistency(input.nodes, {
    unitKinds: options.unitKinds,
    chapterKinds: options.chapterKinds,
    entities,
    mentionIndex,
    largeJumpDays: options.largeJumpDays,
    intentionalBackwardNodeIds: options.intentionalBackwardNodeIds,
    maxInversions: options.maxInversions,
  });
  const povTense = describePovTenseConsistency(input.nodes, {
    unitKinds: options.unitKinds,
    chapterKinds: options.chapterKinds,
    entities,
    mentionIndex,
    expectedPovEntityId: options.expectedPovEntityId,
    expectedTense: options.expectedTense,
    intentionalNodeIds: options.intentionalNodeIds,
    textsByNode: textsByNode.size > 0 ? textsByNode : undefined,
  });
  const chapterGoals = chapterGoalProgress(input.nodes, {
    chapterKinds: options.chapterKinds,
    unitKinds: options.unitKinds,
    wordsByNode: input.wordsByNode,
    defaultChapterGoal: options.defaultChapterGoal,
    nearRatio: options.nearRatio,
    dailyPaceWords: options.dailyPaceWords,
  });

  const categoryOrder: NovelContinuityCategory[] = [
    "entity", "timeline", "pov-tense", "chapter-goal",
  ];
  const notes = [
    ...entityTracking.notes, ...timeline.notes,
    ...povTense.notes, ...chapterGoals.notes,
  ].sort((a, b) =>
    (a.severity === b.severity ? 0 : a.severity === "warn" ? -1 : 1) ||
    categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category));

  const noteCountsByCategory: Record<NovelContinuityCategory, number> = {
    entity: 0, timeline: 0, "pov-tense": 0, "chapter-goal": 0,
  };
  for (const entry of notes) noteCountsByCategory[entry.category] += 1;

  return {
    entityTracking,
    timeline,
    povTense,
    chapterGoals,
    notes,
    summary: {
      unitCount: ctx.sequence.length,
      chapterCount: chapterGoals.chapterCount,
      entityCount: entityTracking.tracks.length,
      mentionCount: entityTracking.totalMentions,
      ambiguousMentionCount: entityTracking.totalAmbiguousMentions,
      timedUnitCount: timeline.timedCount,
      povSwitchCount: povTense.povSwitchCount,
      tenseSwitchCount: povTense.tenseSwitchCount,
      chaptersWithGoals: chapterGoals.chaptersWithGoals,
      chaptersMet: chapterGoals.chaptersMet,
      totalWords: chapterGoals.totalWords,
      noteCounts: {
        warn: notes.filter((n) => n.severity === "warn").length,
        info: notes.filter((n) => n.severity === "info").length,
      },
      noteCountsByCategory,
    },
  };
}
