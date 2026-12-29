// VersoPad M12 story engine — codex entities + continuity
// (docs/detailed/B-m12-m13.md §1.4 codex, §1.8 clue tracker).
//
// Additive over src/board/entities.ts: a CodexEntity carries everything a
// BoardEntity does (sanitize accepts the board shape, `toBoardEntity`
// converts back) plus open kind vocabulary (faction/magic/language/
// symbol/voice/…), writer fields, typed relationships, and a
// case-sensitive matching option for common-word names ("Will", "Grace").
// Mention indexing is a pure function over node texts in draft order;
// ambiguous aliases are reported, never auto-resolved. Continuity checks
// describe evidence; they never rewrite text or entities.
//
// PRIVACY: same limit as board/entities.ts — callers must not index or
// store codex data for locked private documents (§0.1.1).

import type { BoardEntity, EntityKind } from "../board/entities";
import { ENTITY_KINDS } from "../board/entities";
import { normalizeTags } from "../board/binder";
import type { StoryNode } from "./tree";

export const CODEX_KIND_SUGGESTIONS = [
  "character", "location", "world", "item", "faction", "magic",
  "language", "symbol", "voice", "organization", "creature", "custom",
] as const;

export interface CodexRelationship {
  toId: string;
  /** Open vocabulary: family/ally/rival/owns/located-in/… */
  kind: string;
  label?: string;
}

export interface CodexEntity {
  id: string;
  docId: string;
  /** Open vocabulary; CODEX_KIND_SUGGESTIONS are defaults, not a gate. */
  kind: string;
  name: string;
  aliases: string[];
  notes: string;
  tags: string[];
  /** Nodes (scenes/sections) the writer linked this entity to. */
  linkedNodeIds: string[];
  /** Writer-defined fields (age, role, rule, …); no field is mandatory. */
  fields: Record<string, string>;
  relationships: CodexRelationship[];
  /** Match name/aliases case-sensitively (common-word names). */
  caseSensitive: boolean;
  createdAt: number;
  updatedAt: number;
}

const cleanList = (raw: unknown, max: number, cap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const v = item.replace(/\s+/g, " ").trim().slice(0, cap);
    const key = v.toLowerCase();
    if (v && !seen.has(key)) { seen.add(key); out.push(v); }
    if (out.length >= max) break;
  }
  return out;
};
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;

/** Sanitize untrusted data; accepts the BoardEntity shape
 *  (`linkedSectionIds`) as well as the codex shape. Null = unusable. */
export function sanitizeCodexEntity(raw: unknown): CodexEntity | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  const docId = typeof r.docId === "string" ? r.docId.trim() : "";
  const name = typeof r.name === "string"
    ? r.name.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  if (!id || !docId || !name) return null;
  const fields: Record<string, string> = {};
  if (r.fields && typeof r.fields === "object" && !Array.isArray(r.fields)) {
    for (const [k, v] of Object.entries(r.fields as Record<string, unknown>)) {
      const key = k.replace(/\s+/g, " ").trim().slice(0, 60);
      if (key && typeof v === "string") fields[key] = v.slice(0, 2000);
      if (Object.keys(fields).length >= 40) break;
    }
  }
  const relationships: CodexRelationship[] = [];
  if (Array.isArray(r.relationships)) {
    const seen = new Set<string>();
    for (const item of r.relationships) {
      if (!item || typeof item !== "object") continue;
      const rel = item as Record<string, unknown>;
      const toId = typeof rel.toId === "string" ? rel.toId.trim() : "";
      const kind = typeof rel.kind === "string" && rel.kind.trim()
        ? rel.kind.trim().toLowerCase().slice(0, 40) : "related";
      if (!toId || seen.has(`${toId}\u0000${kind}`)) continue;
      seen.add(`${toId}\u0000${kind}`);
      const label = typeof rel.label === "string" && rel.label.trim()
        ? rel.label.trim().slice(0, 120) : undefined;
      relationships.push({ toId, kind, ...(label ? { label } : {}) });
      if (relationships.length >= 100) break;
    }
  }
  return {
    id, docId, name,
    kind: typeof r.kind === "string" && r.kind.trim()
      ? r.kind.trim().toLowerCase().slice(0, 40) : "character",
    aliases: cleanList(r.aliases, 20, 120).filter(
      (a) => a.toLowerCase() !== name.toLowerCase()),
    notes: typeof r.notes === "string" ? r.notes.slice(0, 20000) : "",
    tags: normalizeTags(r.tags),
    linkedNodeIds: cleanList(r.linkedNodeIds ?? r.linkedSectionIds, 500, 200),
    fields,
    relationships,
    caseSensitive: r.caseSensitive === true,
    createdAt: cleanTs(r.createdAt),
    updatedAt: cleanTs(r.updatedAt),
  };
}

/** Back-compat view for board surfaces; non-board kinds read as the
 *  closest board kind without mutating the codex record. */
export function toBoardEntity(entity: CodexEntity): BoardEntity {
  const kind: EntityKind = ENTITY_KINDS.includes(entity.kind as EntityKind)
    ? (entity.kind as EntityKind)
    : entity.kind === "faction" || entity.kind === "organization" ? "world" : "character";
  return {
    id: entity.id, docId: entity.docId, kind, name: entity.name,
    aliases: [...entity.aliases], notes: entity.notes, tags: [...entity.tags],
    linkedSectionIds: [...entity.linkedNodeIds],
    createdAt: entity.createdAt, updatedAt: entity.updatedAt,
  };
}

export const fromBoardEntity = (entity: BoardEntity): CodexEntity =>
  sanitizeCodexEntity(entity) as CodexEntity;

/* ---------------- Mention indexing ---------------- */

export interface NodeText {
  nodeId: string;
  text: string;
}

export interface CodexMention {
  entityId: string;
  nodeId: string;
  /** Character offsets into the node text (form only, possessive excluded). */
  start: number;
  end: number;
  /** The matched surface form, as written. */
  form: string;
  /** 0-based line within the node text. */
  line: number;
}

export interface AmbiguousMention {
  nodeId: string;
  start: number;
  end: number;
  form: string;
  line: number;
  /** Entities claiming this exact span; the writer picks, we never guess. */
  entityIds: string[];
}

export interface MentionIndex {
  mentions: CodexMention[];
  ambiguous: AmbiguousMention[];
}

/** Stable dismissal key for one occurrence (§1.4 per-occurrence unmark). */
export const mentionKey = (m: Pick<CodexMention, "entityId" | "nodeId" | "start">): string =>
  `${m.entityId}\u0000${m.nodeId}\u0000${m.start}`;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function entityPattern(entity: CodexEntity): RegExp | null {
  const forms = [...new Set([entity.name, ...entity.aliases]
    .map((n) => n.replace(/\s+/g, " ").trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  if (forms.length === 0) return null;
  const alternatives = forms
    .map((f) => f.split(" ").map(escapeRegExp).join("[ \\t]+"))
    .join("|");
  // Whole-word: Unicode letters/digits/hyphens bind ("Maryland" never
  // matches Mary); possessives count ("Mary's coat" mentions Mary).
  return new RegExp(
    `(?<![\\p{L}\\p{N}'’-])(${alternatives})` +
      `(?![\\p{L}\\p{N}-])(?!['’](?![sS](?![\\p{L}\\p{N}])))`,
    entity.caseSensitive ? "gu" : "giu",
  );
}

interface Candidate extends CodexMention { length: number }

/** Index mentions over node texts given in draft order. Longest form wins
 *  overlaps ("Mary Jane" over "Mary"); an exact span claimed by two
 *  entities becomes an ambiguous mention attributed to neither.
 *  `dismissed` holds mentionKey()s the writer unmarked. */
export function indexMentions(
  entities: readonly CodexEntity[],
  texts: readonly NodeText[],
  options: { dismissed?: Iterable<string> } = {},
): MentionIndex {
  const dismissed = new Set(options.dismissed ?? []);
  const mentions: CodexMention[] = [];
  const ambiguous: AmbiguousMention[] = [];
  const patterns = entities
    .map((entity) => ({ entity, pattern: entityPattern(entity) }))
    .filter((p): p is { entity: CodexEntity; pattern: RegExp } => p.pattern !== null);

  for (const { nodeId, text } of texts) {
    if (!text) continue;
    const lineStarts = [0];
    for (let i = 0; i < text.length; i++) if (text[i] === "\n") lineStarts.push(i + 1);
    const lineOf = (offset: number): number => {
      let lo = 0, hi = lineStarts.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (lineStarts[mid] <= offset) lo = mid; else hi = mid - 1;
      }
      return lo;
    };
    const candidates: Candidate[] = [];
    for (const { entity, pattern } of patterns) {
      for (const match of text.matchAll(pattern)) {
        const start = match.index;
        const form = match[1];
        const candidate: Candidate = {
          entityId: entity.id, nodeId, start, end: start + form.length,
          form, line: lineOf(start), length: form.length,
        };
        if (!dismissed.has(mentionKey(candidate))) candidates.push(candidate);
      }
    }
    candidates.sort((a, b) =>
      a.start - b.start || b.length - a.length || a.entityId.localeCompare(b.entityId));
    const bySpan = new Map<string, Candidate[]>();
    for (const c of candidates) {
      const key = `${c.start}:${c.end}`;
      const list = bySpan.get(key) ?? [];
      list.push(c);
      bySpan.set(key, list);
    }
    let consumedUntil = -1;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (c.start < consumedUntil) continue;
      // Exact-span claims by other entities -> ambiguous, attributed to none.
      const rivals = (bySpan.get(`${c.start}:${c.end}`) ?? [])
        .filter((o) => o.entityId !== c.entityId);
      consumedUntil = c.end;
      if (rivals.length > 0) {
        ambiguous.push({
          nodeId, start: c.start, end: c.end, form: c.form, line: c.line,
          entityIds: [...new Set([c.entityId, ...rivals.map((r) => r.entityId)])].sort(),
        });
      } else {
        const { length: _length, ...mention } = c;
        mentions.push(mention);
      }
    }
  }
  return { mentions, ambiguous };
}

/* ---------------- Appearances + continuity checks ---------------- */

export interface EntityAppearance {
  entityId: string;
  mentionCount: number;
  /** Node ids mentioning the entity, in the order texts were supplied. */
  mentionedNodeIds: string[];
  firstNodeId: string | null;
  lastNodeId: string | null;
  linkedNodeIds: string[];
}

export function entityAppearances(
  entities: readonly CodexEntity[],
  index: MentionIndex,
): EntityAppearance[] {
  return entities.map((entity) => {
    const mine = index.mentions.filter((m) => m.entityId === entity.id);
    const mentionedNodeIds = [...new Set(mine.map((m) => m.nodeId))];
    return {
      entityId: entity.id,
      mentionCount: mine.length,
      mentionedNodeIds,
      firstNodeId: mentionedNodeIds[0] ?? null,
      lastNodeId: mentionedNodeIds[mentionedNodeIds.length - 1] ?? null,
      linkedNodeIds: [...entity.linkedNodeIds],
    };
  });
}

export type ContinuityCode =
  | "dangling-link"
  | "dangling-relationship"
  | "self-relationship"
  | "name-collision"
  | "orphan-entity"
  | "linked-not-mentioned"
  | "mentioned-not-linked"
  | "ambiguous-mention"
  | "unknown-pov-entity"
  | "unpaid-thread"
  | "payoff-before-plant";

export interface ContinuityIssue {
  code: ContinuityCode;
  severity: "warn" | "info";
  entityId: string | null;
  nodeId: string | null;
  message: string;
}

/** Continuity evidence over tree + codex + mention index. Descriptive
 *  only: every message states what was found; nothing is auto-fixed and
 *  deliberate choices (a linked-but-unmentioned presence, an orphan note)
 *  are info, not warnings. */
export function continuityChecks(
  entities: readonly CodexEntity[],
  nodes: readonly StoryNode[],
  index: MentionIndex,
): ContinuityIssue[] {
  const issues: ContinuityIssue[] = [];
  const nodeIds = new Set(nodes.map((n) => n.id));
  const entityIds = new Set(entities.map((e) => e.id));
  const appearances = new Map(entityAppearances(entities, index).map((a) => [a.entityId, a]));

  // Name/alias collisions across entities.
  const claims = new Map<string, { form: string; owners: string[] }>();
  for (const entity of entities) {
    for (const form of [entity.name, ...entity.aliases]) {
      const key = form.replace(/\s+/g, " ").trim().toLowerCase();
      const claim = claims.get(key) ?? { form, owners: [] };
      if (!claim.owners.includes(entity.id)) claim.owners.push(entity.id);
      claims.set(key, claim);
    }
  }
  for (const claim of claims.values()) {
    if (claim.owners.length < 2) continue;
    for (const ownerId of claim.owners) {
      const owner = entities.find((e) => e.id === ownerId) as CodexEntity;
      issues.push({
        code: "name-collision", severity: "warn", entityId: ownerId, nodeId: null,
        message: `"${claim.form}" is claimed by ${claim.owners.length} codex entries including ${owner.name}; mentions of it are listed as ambiguous until the writer distinguishes them.`,
      });
    }
  }

  for (const entity of entities) {
    const appearance = appearances.get(entity.id) as EntityAppearance;
    for (const nodeId of entity.linkedNodeIds) {
      if (!nodeIds.has(nodeId)) {
        issues.push({
          code: "dangling-link", severity: "warn", entityId: entity.id, nodeId,
          message: `${entity.name} is linked to node "${nodeId}", which no longer exists.`,
        });
      } else if (!appearance.mentionedNodeIds.includes(nodeId)) {
        issues.push({
          code: "linked-not-mentioned", severity: "info", entityId: entity.id, nodeId,
          message: `${entity.name} is linked to "${nodeId}" but the name and aliases do not appear there; that can be deliberate (presence without naming).`,
        });
      }
    }
    for (const nodeId of appearance.mentionedNodeIds) {
      if (!entity.linkedNodeIds.includes(nodeId)) {
        issues.push({
          code: "mentioned-not-linked", severity: "info", entityId: entity.id, nodeId,
          message: `${entity.name} is mentioned in "${nodeId}" but not linked there.`,
        });
      }
    }
    if (entity.linkedNodeIds.length === 0 && appearance.mentionCount === 0) {
      issues.push({
        code: "orphan-entity", severity: "info", entityId: entity.id, nodeId: null,
        message: `${entity.name} has no links and no mentions yet.`,
      });
    }
    for (const rel of entity.relationships) {
      if (rel.toId === entity.id) {
        issues.push({
          code: "self-relationship", severity: "warn", entityId: entity.id, nodeId: null,
          message: `${entity.name} has a "${rel.kind}" relationship to itself.`,
        });
      } else if (!entityIds.has(rel.toId)) {
        issues.push({
          code: "dangling-relationship", severity: "warn", entityId: entity.id, nodeId: null,
          message: `${entity.name}'s "${rel.kind}" relationship points at missing entry "${rel.toId}".`,
        });
      }
    }
  }

  for (const amb of index.ambiguous) {
    issues.push({
      code: "ambiguous-mention", severity: "info", entityId: null, nodeId: amb.nodeId,
      message: `"${amb.form}" in "${amb.nodeId}" could be ${amb.entityIds.length} different codex entries; left unattributed for the writer to decide.`,
    });
  }

  for (const node of nodes) {
    if (node.povEntityId !== null && !entityIds.has(node.povEntityId)) {
      issues.push({
        code: "unknown-pov-entity", severity: "warn", entityId: node.povEntityId, nodeId: node.id,
        message: `"${node.title || node.id}" names POV entity "${node.povEntityId}", which is not in the codex.`,
      });
    }
  }
  return issues;
}

/* ---------------- Setup / payoff threads (clue tracker) ---------------- */

export type StoryThreadKind = "clue" | "red-herring" | "setup" | "payoff-only";

export interface StoryThread {
  id: string;
  label: string;
  kind: StoryThreadKind;
  plantNodeId: string | null;
  payoffNodeId: string | null;
}

export function sanitizeStoryThread(raw: unknown): StoryThread | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  if (!id) return null;
  const kinds: StoryThreadKind[] = ["clue", "red-herring", "setup", "payoff-only"];
  const nodeRef = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    id,
    label: typeof r.label === "string" && r.label.trim()
      ? r.label.trim().slice(0, 200) : "Thread",
    kind: kinds.includes(r.kind as StoryThreadKind) ? (r.kind as StoryThreadKind) : "setup",
    plantNodeId: nodeRef(r.plantNodeId),
    payoffNodeId: nodeRef(r.payoffNodeId),
  };
}

export interface ThreadReport {
  threadId: string;
  state: "planted-and-paid" | "planted-unpaid" | "paid-without-plant" | "unplaced";
  /** Draft-order distance plant -> payoff in nodes; null unless both placed. */
  spanNodes: number | null;
  issues: ContinuityIssue[];
}

/** Plant/payoff state against draft order. An unpaid red herring is a
 *  legitimate device, so only clue/setup threads report it (as info);
 *  a payoff that precedes its plant is described, since non-linear
 *  telling may intend exactly that. */
export function checkStoryThreads(
  threads: readonly StoryThread[],
  orderedNodeIds: readonly string[],
): ThreadReport[] {
  const position = new Map(orderedNodeIds.map((id, i) => [id, i]));
  return threads.map((thread) => {
    const issues: ContinuityIssue[] = [];
    const plantAt = thread.plantNodeId !== null ? position.get(thread.plantNodeId) : undefined;
    const payoffAt = thread.payoffNodeId !== null ? position.get(thread.payoffNodeId) : undefined;
    if (thread.plantNodeId !== null && plantAt === undefined) {
      issues.push({
        code: "dangling-link", severity: "warn", entityId: null, nodeId: thread.plantNodeId,
        message: `"${thread.label}" is planted in missing node "${thread.plantNodeId}".`,
      });
    }
    if (thread.payoffNodeId !== null && payoffAt === undefined) {
      issues.push({
        code: "dangling-link", severity: "warn", entityId: null, nodeId: thread.payoffNodeId,
        message: `"${thread.label}" pays off in missing node "${thread.payoffNodeId}".`,
      });
    }
    const planted = plantAt !== undefined;
    const paid = payoffAt !== undefined;
    const state: ThreadReport["state"] = planted && paid
      ? "planted-and-paid"
      : planted ? "planted-unpaid"
      : paid ? "paid-without-plant"
      : "unplaced";
    if (state === "planted-unpaid" && (thread.kind === "clue" || thread.kind === "setup")) {
      issues.push({
        code: "unpaid-thread", severity: "info", entityId: null,
        nodeId: thread.plantNodeId,
        message: `"${thread.label}" is planted but has no payoff yet; open threads can be intentional, especially in serial work.`,
      });
    }
    if (planted && paid && (payoffAt as number) < (plantAt as number)) {
      issues.push({
        code: "payoff-before-plant", severity: "info", entityId: null,
        nodeId: thread.payoffNodeId,
        message: `"${thread.label}" pays off before its plant in draft order; in non-linear telling that ordering may be the point.`,
      });
    }
    return {
      threadId: thread.id,
      state,
      spanNodes: planted && paid ? (payoffAt as number) - (plantAt as number) : null,
      issues,
    };
  });
}
