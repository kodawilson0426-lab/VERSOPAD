// VersoPad S3 entities — character / location / world notes, section
// links, continuity checks, and a localStorage persistence layer.
// Pure model + injected storage; no bridge/native dependency.
//
// PRIVACY LIMIT: this store is plaintext localStorage. Do NOT attach
// entities to private/journal-encrypted documents (contract v3) until a
// native/encrypted store exists — notes would outlive the encryption.

import { normalizeTags } from "./binder";
import type { BoardCard, BoardSectionInput } from "./board";

export type EntityKind = "character" | "location" | "world" | "item";
export const ENTITY_KINDS: readonly EntityKind[] = ["character", "location", "world", "item"];
export const ENTITY_KIND_LABELS: Record<EntityKind, string> = {
  character: "Character", location: "Location", world: "World", item: "Item",
};
export const ENTITY_KIND_ICONS: Record<EntityKind, string> = {
  character: "Ch", location: "Lo", world: "Wo", item: "It",
};

export interface BoardEntity {
  id: string;
  /** Owning document; entities never leak across documents. */
  docId: string;
  kind: EntityKind;
  name: string;
  aliases: string[];
  notes: string;
  tags: string[];
  linkedSectionIds: string[];
  createdAt: number;
  updatedAt: number;
}

const MAX_NAME = 120, MAX_NOTES = 20000, MAX_ALIASES = 20;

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

/** Sanitize untrusted stored/input data. Null = not a usable entity
 *  (no id/docId/name). Never throws. */
export function sanitizeEntity(raw: unknown): BoardEntity | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  const docId = typeof r.docId === "string" ? r.docId.trim() : "";
  const name = typeof r.name === "string" ? r.name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME) : "";
  if (!id || !docId || !name) return null;
  const kind = ENTITY_KINDS.includes(r.kind as EntityKind) ? (r.kind as EntityKind) : "character";
  const ts = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0);
  return {
    id, docId, kind, name,
    aliases: cleanList(r.aliases, MAX_ALIASES, MAX_NAME).filter(
      (a) => a.toLowerCase() !== name.toLowerCase()),
    notes: typeof r.notes === "string" ? r.notes.slice(0, MAX_NOTES) : "",
    tags: normalizeTags(r.tags),
    linkedSectionIds: cleanList(r.linkedSectionIds, 500, 200),
    createdAt: ts(r.createdAt),
    updatedAt: ts(r.updatedAt),
  };
}

export interface CreateEntityInput {
  docId: string;
  kind: EntityKind;
  name: string;
  aliases?: string[];
  notes?: string;
  tags?: string[];
  linkedSectionIds?: string[];
}

/** id/now injected for determinism (coordinator passes crypto.randomUUID). */
export function createEntity(input: CreateEntityInput, id: string, now: number): BoardEntity | null {
  return sanitizeEntity({ ...input, id, createdAt: now, updatedAt: now });
}

export function updateEntity(
  entity: BoardEntity,
  patch: Partial<Omit<BoardEntity, "id" | "docId" | "createdAt">>,
  now: number,
): BoardEntity {
  return sanitizeEntity({ ...entity, ...patch, id: entity.id, docId: entity.docId,
    createdAt: entity.createdAt, updatedAt: now }) ?? entity;
}

export const linkSection = (e: BoardEntity, sectionId: string, now: number) =>
  updateEntity(e, { linkedSectionIds: [...e.linkedSectionIds, sectionId] }, now);
export const unlinkSection = (e: BoardEntity, sectionId: string, now: number) =>
  updateEntity(e, { linkedSectionIds: e.linkedSectionIds.filter((s) => s !== sectionId) }, now);

export function entitiesForDocument(entities: readonly BoardEntity[], docId: string) {
  return entities.filter((e) => e.docId === docId);
}
export function entitiesForSection(entities: readonly BoardEntity[], sectionId: string) {
  return entities.filter((e) => e.linkedSectionIds.includes(sectionId));
}
export function searchEntities(entities: readonly BoardEntity[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [...entities];
  return entities.filter((e) =>
    [e.name, e.aliases.join(" "), e.notes, e.tags.join(" "), ENTITY_KIND_LABELS[e.kind]]
      .join("\n").toLowerCase().includes(q));
}
export function groupEntitiesByKind(entities: readonly BoardEntity[]) {
  return ENTITY_KINDS
    .map((kind) => ({ kind, label: ENTITY_KIND_LABELS[kind],
      entities: entities.filter((e) => e.kind === kind)
        .sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((g) => g.entities.length > 0);
}

/** Drop links to sections that no longer exist. Returns new list +
 *  how many links were pruned (so UI can say so honestly). */
export function pruneDanglingLinks(
  entities: readonly BoardEntity[], validSectionIds: Iterable<string>,
): { entities: BoardEntity[]; pruned: number } {
  const valid = new Set(validSectionIds);
  let pruned = 0;
  const out = entities.map((e) => {
    const kept = e.linkedSectionIds.filter((id) => valid.has(id));
    pruned += e.linkedSectionIds.length - kept.length;
    return kept.length === e.linkedSectionIds.length ? e : { ...e, linkedSectionIds: kept };
  });
  return { entities: out, pruned };
}

/* ---------------- Continuity: mentions vs links ---------------- */

export interface EntityMention { sectionId: string; count: number; lines: number[] }
export interface EntityContinuity {
  entityId: string;
  name: string;
  mentions: EntityMention[];
  totalMentions: number;
  /** Linked sections where the name/aliases never appear. */
  linkedNotMentioned: string[];
  /** Sections mentioning it that are not linked yet. */
  mentionedNotLinked: string[];
  danglingLinks: string[];
  orphan: boolean; // no links and no mentions
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whole-word, case-insensitive mentions of name+aliases per section.
 *  Sections are located in bodyText via startLine/lineCount (contract).
 *  Multi-word names match across single spaces; apostrophes in names ok. */
export function findMentions(
  entity: Pick<BoardEntity, "name" | "aliases">,
  sections: readonly BoardSectionInput[],
  bodyText: string,
): EntityMention[] {
  const names = [entity.name, ...entity.aliases].filter((n) => n.trim().length > 0);
  if (names.length === 0) return [];
  // Longest first so "Mary Jane" wins over "Mary" in one pass.
  const pattern = new RegExp(
    `(?<![A-Za-z'])(${names.sort((a, b) => b.length - a.length).map(escapeRegExp).join("|")})(?![A-Za-z'])`,
    "gi",
  );
  const lines = bodyText ? bodyText.split("\n") : [];
  const out: EntityMention[] = [];
  for (const section of sections) {
    const start = Math.max(0, Math.trunc(section.startLine) || 0);
    const slice = lines.slice(start, start + Math.max(0, Math.trunc(section.lineCount) || 0));
    let count = 0;
    const hitLines: number[] = [];
    slice.forEach((line, i) => {
      const matches = line.match(pattern);
      if (matches) { count += matches.length; hitLines.push(start + i); }
    });
    if (count > 0) out.push({ sectionId: section.id, count, lines: hitLines });
  }
  return out;
}

export function continuityReport(
  entities: readonly BoardEntity[],
  sections: readonly BoardSectionInput[],
  bodyText: string,
): EntityContinuity[] {
  const valid = new Set(sections.map((s) => s.id));
  return entities.map((entity) => {
    const mentions = findMentions(entity, sections, bodyText);
    const mentioned = new Set(mentions.map((m) => m.sectionId));
    const linked = new Set(entity.linkedSectionIds);
    const danglingLinks = entity.linkedSectionIds.filter((id) => !valid.has(id));
    const totalMentions = mentions.reduce((s, m) => s + m.count, 0);
    return {
      entityId: entity.id, name: entity.name, mentions, totalMentions,
      linkedNotMentioned: entity.linkedSectionIds.filter((id) => valid.has(id) && !mentioned.has(id)),
      mentionedNotLinked: [...mentioned].filter((id) => !linked.has(id)),
      danglingLinks,
      orphan: entity.linkedSectionIds.length === 0 && totalMentions === 0,
    };
  });
}

/** Card decoration: which entities are linked to / mention each card. */
export function entitiesByCard(
  entities: readonly BoardEntity[],
  cards: readonly BoardCard[],
  sections: readonly BoardSectionInput[],
  bodyText: string,
): Map<string, { linked: BoardEntity[]; mentioned: BoardEntity[] }> {
  const report = new Map(continuityReport(entities, sections, bodyText).map((r) => [r.entityId, r]));
  const out = new Map<string, { linked: BoardEntity[]; mentioned: BoardEntity[] }>();
  for (const card of cards) {
    out.set(card.id, {
      linked: entities.filter((e) => e.linkedSectionIds.includes(card.id)),
      mentioned: entities.filter((e) =>
        report.get(e.id)?.mentions.some((m) => m.sectionId === card.id)),
    });
  }
  return out;
}

/* ---------------- Persistence (localStorage layer) ---------------- */

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const ENTITY_STORE_KEY = "versopad.board.entities.v1";
const STORE_VERSION = 1;

export function serializeEntities(entities: readonly BoardEntity[]): string {
  return JSON.stringify({ version: STORE_VERSION, entities });
}

/** Corrupt/foreign data -> [] (never throws, never invents entities). */
export function deserializeEntities(text: string | null | undefined): BoardEntity[] {
  if (!text) return [];
  try {
    const parsed = JSON.parse(text) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : (parsed as { entities?: unknown })?.entities;
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    const out: BoardEntity[] = [];
    for (const raw of list) {
      const entity = sanitizeEntity(raw);
      if (entity && !seen.has(entity.id)) { seen.add(entity.id); out.push(entity); }
    }
    return out;
  } catch {
    return [];
  }
}

export interface EntityStore {
  loadAll(): BoardEntity[];
  loadForDocument(docId: string): BoardEntity[];
  /** False when storage is unavailable/full — caller must surface it. */
  saveAll(entities: readonly BoardEntity[]): boolean;
  /** Replace one document's entities, preserving other documents'. */
  saveForDocument(docId: string, entities: readonly BoardEntity[]): boolean;
  removeForDocument(docId: string): boolean;
}

function defaultStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null; // blocked storage (private mode etc.)
  }
}

/** Real localStorage-backed store (inject a fake in tests). With no
 *  storage available, loads return [] and saves return false. */
export function createEntityStore(
  storage: KeyValueStorage | null = defaultStorage(),
  key: string = ENTITY_STORE_KEY,
): EntityStore {
  const loadAll = (): BoardEntity[] => {
    if (!storage) return [];
    try { return deserializeEntities(storage.getItem(key)); } catch { return []; }
  };
  const saveAll = (entities: readonly BoardEntity[]): boolean => {
    if (!storage) return false;
    try { storage.setItem(key, serializeEntities(entities)); return true; }
    catch { return false; }
  };
  return {
    loadAll,
    loadForDocument: (docId) => entitiesForDocument(loadAll(), docId),
    saveAll,
    saveForDocument: (docId, entities) =>
      saveAll([...loadAll().filter((e) => e.docId !== docId),
        ...entities.filter((e) => e.docId === docId)]),
    removeForDocument: (docId) => saveAll(loadAll().filter((e) => e.docId !== docId)),
  };
}
