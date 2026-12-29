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

/** Mention pattern for a set of names/aliases: whole-word (Unicode
 *  letters/digits and hyphens bind), case-insensitive, multi-word names
 *  match across any run of spaces/tabs, and possessives count
 *  ("Mary's coat", "Marys' coats" mention Mary; "Maryland" does not). */
export function mentionPattern(names: readonly string[]): RegExp | null {
  const clean = [...new Set(names.map((n) => n.replace(/\s+/g, " ").trim())
    .filter((n) => n.length > 0))];
  if (clean.length === 0) return null;
  // Longest first so "Mary Jane" wins over "Mary" in one pass.
  const alternatives = clean
    .sort((a, b) => b.length - a.length)
    .map((name) => name.split(" ").map(escapeRegExp).join("[ \\t]+"))
    .join("|");
  return new RegExp(
    `(?<![\\p{L}\\p{N}'’-])(${alternatives})` +
      `(?!(?:(?![sS]['’](?![\\p{L}\\p{N}]))[\\p{L}\\p{N}-])` +
      `|['’](?![sS](?![\\p{L}\\p{N}])|(?![\\p{L}\\p{N}])))`,
    "giu",
  );
}

/** Whole-word, case-insensitive mentions of name+aliases per section.
 *  Sections are located in bodyText via startLine/lineCount (contract). */
export function findMentions(
  entity: Pick<BoardEntity, "name" | "aliases">,
  sections: readonly BoardSectionInput[],
  bodyText: string,
): EntityMention[] {
  const pattern = mentionPattern([entity.name, ...entity.aliases]);
  if (!pattern) return [];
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

/* ------------- Continuity: mention consistency (warn only) -------------
 *
 * These checks NEVER rewrite text or entities. They surface evidence a
 * writer may want to fix by hand: two entities claiming the same
 * name/alias, a capitalized near-spelling of a known name (likely typo
 * variant), an alias that is never used while the name is (or the
 * reverse), and a name form whose capitalization drifts from the
 * entity's own spelling mid-sentence. */

export type ConsistencyCode =
  | "name-collision"
  | "spelling-variant"
  | "alias-unused"
  | "name-unused"
  | "case-variant";

export interface ConsistencyIssue {
  entityId: string;
  entityName: string;
  code: ConsistencyCode;
  severity: "warn" | "info";
  /** What was found in the text / other entity, when applicable. */
  found?: string;
  /** The entity's canonical form it may conflict with. */
  expected?: string;
  sectionId?: string;
  /** 0-based bodyText line of first evidence. */
  line?: number;
  occurrences: number;
  message: string;
}

const normalizeNameKey = (name: string) =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

/** Bounded edit distance: returns >1 early when it cannot be 1.
 *  Adjacent transposition counts as 1 (the classic typo). */
function isEditDistanceOne(a: string, b: string): boolean {
  if (a === b) return false;
  const la = [...a], lb = [...b];
  if (Math.abs(la.length - lb.length) > 1) return false;
  if (la.length === lb.length) {
    const diffs = la.map((ch, i) => (ch === lb[i] ? -1 : i)).filter((i) => i >= 0);
    if (diffs.length === 1) return true;
    if (diffs.length === 2) {
      const [i, j] = diffs;
      return j === i + 1 && la[i] === lb[j] && la[j] === lb[i];
    }
    return false;
  }
  const [shorter, longer] = la.length < lb.length ? [la, lb] : [lb, la];
  let i = 0, j = 0, skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) { i++; j++; }
    else if (!skipped) { skipped = true; j++; }
    else return false;
  }
  return true;
}

interface SectionLine { sectionId: string; line: number; text: string }

function sectionLines(
  sections: readonly BoardSectionInput[], bodyText: string,
): SectionLine[] {
  const lines = bodyText ? bodyText.split("\n") : [];
  const out: SectionLine[] = [];
  for (const section of sections) {
    const start = Math.max(0, Math.trunc(section.startLine) || 0);
    const count = Math.max(0, Math.trunc(section.lineCount) || 0);
    for (let i = 0; i < count && start + i < lines.length; i++) {
      out.push({ sectionId: section.id, line: start + i, text: lines[start + i] });
    }
  }
  return out;
}

export function consistencyIssues(
  entities: readonly BoardEntity[],
  sections: readonly BoardSectionInput[],
  bodyText: string,
): ConsistencyIssue[] {
  const issues: ConsistencyIssue[] = [];
  const lines = sectionLines(sections, bodyText);

  // 1. Name/alias collisions across entities: mentions become ambiguous.
  const claims = new Map<string, { form: string; owners: BoardEntity[] }>();
  for (const entity of entities) {
    for (const form of [entity.name, ...entity.aliases]) {
      const key = normalizeNameKey(form);
      if (!key) continue;
      const claim = claims.get(key) ?? { form, owners: [] };
      if (!claim.owners.some((owner) => owner.id === entity.id)) {
        claim.owners.push(entity);
      }
      claims.set(key, claim);
    }
  }
  for (const claim of claims.values()) {
    if (claim.owners.length < 2) continue;
    for (const owner of claim.owners) {
      const others = claim.owners.filter((o) => o.id !== owner.id)
        .map((o) => o.name).join(", ");
      issues.push({
        entityId: owner.id, entityName: owner.name,
        code: "name-collision", severity: "warn",
        found: claim.form, occurrences: 1,
        message: `"${claim.form}" is claimed by both ${owner.name} and ${others} — mentions cannot tell them apart. Not changed; rename or drop the alias if that is wrong.`,
      });
    }
  }

  // Known capitalized tokens (for spelling-variant exclusion).
  const knownTokens = new Set<string>();
  for (const entity of entities) {
    for (const form of [entity.name, ...entity.aliases]) {
      for (const token of form.split(/[\s-]+/)) {
        if (token) knownTokens.add(token.toLowerCase());
      }
    }
  }
  // Capitalized tokens in the text with first evidence + count.
  const tokenEvidence = new Map<string, {
    form: string; sectionId: string; line: number; occurrences: number;
  }>();
  const tokenPattern = /(?<![\p{L}\p{N}'’-])(\p{Lu}[\p{Ll}'’]+)(?![\p{L}\p{N}-])/gu;
  for (const { sectionId, line, text } of lines) {
    for (const match of text.matchAll(tokenPattern)) {
      const form = match[1].replace(/['’]s$/i, "");
      const key = form.toLowerCase();
      const existing = tokenEvidence.get(key);
      if (existing) existing.occurrences += 1;
      else tokenEvidence.set(key, { form, sectionId, line, occurrences: 1 });
    }
  }

  for (const entity of entities) {
    // 2. Spelling variants: capitalized token one edit from a name token.
    const nameTokens = [...new Set(
      [entity.name, ...entity.aliases]
        .flatMap((form) => form.split(/[\s-]+/))
        .filter((token) => [...token].length >= 4),
    )];
    let variantCount = 0;
    for (const token of nameTokens) {
      for (const evidence of tokenEvidence.values()) {
        if (variantCount >= 5) break;
        const foundKey = evidence.form.toLowerCase();
        if (knownTokens.has(foundKey)) continue;
        if (!isEditDistanceOne(foundKey, token.toLowerCase())) continue;
        variantCount += 1;
        issues.push({
          entityId: entity.id, entityName: entity.name,
          code: "spelling-variant", severity: "warn",
          found: evidence.form, expected: token,
          sectionId: evidence.sectionId, line: evidence.line,
          occurrences: evidence.occurrences,
          message: `"${evidence.form}" looks like a spelling variant of ${entity.name} ("${token}") — check it; nothing was changed.`,
        });
      }
    }

    // 3/4. Name vs alias usage, counted in one pass (longest form wins,
    // so "Mary Jane" does not also count for alias "Mary").
    const forms = [entity.name, ...entity.aliases];
    const formCounts = new Map(forms.map((form) => [normalizeNameKey(form), 0]));
    const formsPattern = mentionPattern(forms);
    if (formsPattern) {
      for (const { text } of lines) {
        for (const match of text.matchAll(formsPattern)) {
          const key = normalizeNameKey(match[1]);
          if (formCounts.has(key)) formCounts.set(key, (formCounts.get(key) ?? 0) + 1);
        }
      }
    }
    const nameUses = formCounts.get(normalizeNameKey(entity.name)) ?? 0;
    const aliasUses = entity.aliases.map((alias) => ({
      alias, uses: formCounts.get(normalizeNameKey(alias)) ?? 0,
    }));
    const anyAliasUsed = aliasUses.some(({ uses }) => uses > 0);
    if (nameUses > 0) {
      for (const { alias, uses } of aliasUses) {
        if (uses === 0) {
          issues.push({
            entityId: entity.id, entityName: entity.name,
            code: "alias-unused", severity: "info",
            found: alias, expected: entity.name, occurrences: 0,
            message: `Alias "${alias}" for ${entity.name} is never used in the text.`,
          });
        }
      }
    } else if (anyAliasUsed) {
      issues.push({
        entityId: entity.id, entityName: entity.name,
        code: "name-unused", severity: "info",
        expected: entity.name, occurrences: 0,
        message: `${entity.name} is only ever mentioned by alias, never by that name.`,
      });
    }

    // 5. Case drift: the name appears mid-sentence in a different case
    // form than the entity's spelling (sentence starts are exempt, and
    // ALL-CAPS screenplay cues are a format, not drift).
    const pattern = mentionPattern([entity.name]);
    if (pattern && /[\p{Ll}]/u.test(entity.name)) {
      let drift: { form: string; sectionId: string; line: number } | null = null;
      let occurrences = 0;
      for (const { sectionId, line, text } of lines) {
        for (const match of text.matchAll(pattern)) {
          const form = match[1];
          if (form === entity.name) continue;
          if (form === form.toUpperCase() && /[\p{L}]/u.test(form)) continue;
          const before = text.slice(0, match.index).trimEnd();
          const sentenceStart = before === "" || /[.!?…]["'’”)]?$/.test(before);
          if (sentenceStart && form === entity.name.toLowerCase()
              .replace(/^./, (ch) => ch.toUpperCase())) continue;
          occurrences += 1;
          drift ??= { form, sectionId, line };
        }
      }
      if (drift) {
        issues.push({
          entityId: entity.id, entityName: entity.name,
          code: "case-variant", severity: "info",
          found: drift.form, expected: entity.name,
          sectionId: drift.sectionId, line: drift.line, occurrences,
          message: `"${drift.form}" differs in capitalization from ${entity.name} — check it; nothing was changed.`,
        });
      }
    }
  }
  return issues;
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
