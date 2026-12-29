// VersoPad S3 binder — pure folder/tag/grouping logic over document
// summaries + contract v3 metadata. No storage, no DOM: the coordinator
// persists metadata through the bridge; this module only decides.

import type { DocumentMetadata, DocumentType } from "../contract";
import { countWords, docTypeDefaults } from "./board";

/** Loose input: summary fields plus v3 metadata (nested or flattened). */
export interface BinderDocument {
  id: string;
  title: string;
  updatedAt: number;
  wordCount?: number;
  docType?: DocumentType | string;
  metadata?: DocumentMetadata;
  folder?: string;
  tags?: string[];
}

export interface NormalizedBinderDoc {
  id: string;
  title: string;
  updatedAt: number;
  wordCount: number;
  docType: DocumentType;
  folder: string | null; // null = unfiled
  tags: string[]; // normalized, deduped, sorted
  goalWords: number | null;
  isPrivate: boolean;
}

const DOC_TYPES: DocumentType[] = ["song", "novel", "poem", "screenplay", "journal", "general"];

/** "#Dark  Trap " -> "dark trap". Empty/invalid -> null. */
export function normalizeTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const tag = raw.trim().replace(/^#+/, "").replace(/\s+/g, " ").toLowerCase().slice(0, 60);
  return tag.length > 0 ? tag : null;
}

export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const item of raw) {
    const tag = normalizeTag(item);
    if (tag) out.add(tag);
  }
  return [...out].sort((a, b) => a.localeCompare(b));
}

/** "  Albums / 2026 " -> "Albums/2026" (nested folders via "/").
 *  Empty, "." or all-slashes -> null (unfiled). Case preserved. */
export function normalizeFolder(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const parts = raw.split("/").map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (parts.length === 0) return null;
  return parts.join("/").slice(0, 120);
}

export function normalizeDocType(raw: unknown): DocumentType {
  return DOC_TYPES.includes(raw as DocumentType) ? (raw as DocumentType) : "song";
  // Default "song" matches contract v3: pre-v3 docs are songs.
}

export function normalizeBinderDoc(doc: BinderDocument): NormalizedBinderDoc {
  const meta = doc.metadata ?? {};
  const goal = meta.goalWords;
  return {
    id: doc.id,
    title: doc.title?.trim() || "Untitled",
    updatedAt: Number.isFinite(doc.updatedAt) ? doc.updatedAt : 0,
    wordCount: Math.max(0, Math.trunc(doc.wordCount ?? 0) || 0),
    docType: normalizeDocType(doc.docType),
    folder: normalizeFolder(doc.folder ?? meta.folder),
    tags: normalizeTags(doc.tags ?? meta.tags),
    goalWords: typeof goal === "number" && goal > 0 ? Math.trunc(goal) : null,
    isPrivate: meta.private === true,
  };
}

export const normalizeBinderDocs = (docs: readonly BinderDocument[]) =>
  docs.map(normalizeBinderDoc);

/* ---------------- Collections with counts ---------------- */

export interface NamedCount { name: string; count: number }

function counted(names: Iterable<string>): NamedCount[] {
  const map = new Map<string, number>();
  for (const n of names) map.set(n, (map.get(n) ?? 0) + 1);
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every folder in use, including parent folders of nested ones
 *  ("Albums/2026" also counts toward "Albums"). */
export function collectFolders(docs: readonly NormalizedBinderDoc[]): NamedCount[] {
  const all: string[] = [];
  for (const doc of docs) {
    if (!doc.folder) continue;
    const parts = doc.folder.split("/");
    for (let i = 1; i <= parts.length; i++) all.push(parts.slice(0, i).join("/"));
  }
  return counted(all);
}

export function collectTags(docs: readonly NormalizedBinderDoc[]): NamedCount[] {
  return counted(docs.flatMap((d) => d.tags));
}

export function collectDocTypes(docs: readonly NormalizedBinderDoc[]): NamedCount[] {
  return counted(docs.map((d) => docTypeDefaults(d.docType).label));
}

/* ---------------- Filtering ---------------- */

export interface BinderFilter {
  /** Exact folder, or a parent folder (matches nested children too).
   *  `null` = only unfiled. Undefined = any. */
  folder?: string | null;
  /** All listed tags must be present (AND). */
  tags?: string[];
  docType?: DocumentType | string;
  /** Case-insensitive substring over title, folder, tags, type label. */
  query?: string;
  untaggedOnly?: boolean;
}

export function filterDocuments(
  docs: readonly NormalizedBinderDoc[],
  filter: BinderFilter = {},
): NormalizedBinderDoc[] {
  const wantedTags = normalizeTags(filter.tags ?? []);
  const query = filter.query?.trim().toLowerCase() ?? "";
  const folder = filter.folder === undefined ? undefined : normalizeFolder(filter.folder);
  return docs.filter((doc) => {
    if (filter.folder !== undefined) {
      if (folder === null) { if (doc.folder !== null) return false; }
      else if (!doc.folder || (doc.folder !== folder && !doc.folder.startsWith(folder + "/"))) return false;
    }
    if (filter.docType && doc.docType !== filter.docType) return false;
    if (filter.untaggedOnly && doc.tags.length > 0) return false;
    for (const tag of wantedTags) if (!doc.tags.includes(tag)) return false;
    if (query) {
      const hay = [doc.title, doc.folder ?? "", doc.tags.join(" "),
        docTypeDefaults(doc.docType).label].join("\n").toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

/* ---------------- Grouping + sorting ---------------- */

export type BinderGroupBy = "folder" | "tag" | "docType" | "none";
export interface BinderGroup {
  key: string;        // stable key ("__unfiled__", tag name, docType…)
  label: string;
  documents: NormalizedBinderDoc[];
}

export type BinderSort = "updatedDesc" | "updatedAsc" | "titleAsc" | "wordsDesc";

export function sortDocuments(
  docs: readonly NormalizedBinderDoc[],
  sort: BinderSort = "updatedDesc",
): NormalizedBinderDoc[] {
  const out = [...docs];
  switch (sort) {
    case "updatedAsc": out.sort((a, b) => a.updatedAt - b.updatedAt || a.title.localeCompare(b.title)); break;
    case "titleAsc": out.sort((a, b) => a.title.localeCompare(b.title) || b.updatedAt - a.updatedAt); break;
    case "wordsDesc": out.sort((a, b) => b.wordCount - a.wordCount || a.title.localeCompare(b.title)); break;
    default: out.sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title));
  }
  return out;
}

/** Group for binder display. Tag grouping lists a document under each of
 *  its tags (binder, not partition). Catch-all groups sort last. */
export function groupDocuments(
  docs: readonly NormalizedBinderDoc[],
  groupBy: BinderGroupBy,
  sort: BinderSort = "updatedDesc",
): BinderGroup[] {
  const sorted = sortDocuments(docs, sort);
  if (groupBy === "none") {
    return sorted.length ? [{ key: "__all__", label: "All documents", documents: sorted }] : [];
  }
  const groups = new Map<string, BinderGroup>();
  const push = (key: string, label: string, doc: NormalizedBinderDoc) => {
    let g = groups.get(key);
    if (!g) { g = { key, label, documents: [] }; groups.set(key, g); }
    g.documents.push(doc);
  };
  for (const doc of sorted) {
    if (groupBy === "folder") {
      if (doc.folder) push(doc.folder, doc.folder, doc);
      else push("__unfiled__", "Unfiled (not in a folder)", doc);
    } else if (groupBy === "tag") {
      if (doc.tags.length === 0) push("__untagged__", "Untagged (no tags)", doc);
      else for (const tag of doc.tags) push(tag, `#${tag}`, doc);
    } else {
      push(doc.docType, docTypeDefaults(doc.docType).label, doc);
    }
  }
  const catchAll = (k: string) => k.startsWith("__");
  return [...groups.values()].sort((a, b) =>
    Number(catchAll(a.key)) - Number(catchAll(b.key)) || a.label.localeCompare(b.label));
}

/* ---------------- Pure metadata edits (coordinator persists) ---------------- */

export interface MetadataEdit { id: string; metadata: DocumentMetadata }

function editMeta(
  docs: readonly BinderDocument[],
  fn: (doc: NormalizedBinderDoc, meta: DocumentMetadata) => DocumentMetadata | null,
): MetadataEdit[] {
  const edits: MetadataEdit[] = [];
  for (const raw of docs) {
    const doc = normalizeBinderDoc(raw);
    const next = fn(doc, { ...(raw.metadata ?? {}) });
    if (next) edits.push({ id: doc.id, metadata: next });
  }
  return edits;
}

/** Rename a folder (and its nested children). Returns only changed docs. */
export function renameFolder(
  docs: readonly BinderDocument[], from: string, to: string,
): MetadataEdit[] {
  const src = normalizeFolder(from);
  const dst = normalizeFolder(to);
  if (!src || !dst || src === dst) return [];
  return editMeta(docs, (doc, meta) => {
    if (!doc.folder || (doc.folder !== src && !doc.folder.startsWith(src + "/"))) return null;
    meta.folder = dst + doc.folder.slice(src.length);
    return meta;
  });
}

/** Move docs to a folder (null = unfile). Returns edits for all given ids present. */
export function moveToFolder(
  docs: readonly BinderDocument[], ids: readonly string[], folder: string | null,
): MetadataEdit[] {
  const wanted = new Set(ids);
  const dst = normalizeFolder(folder);
  return editMeta(docs, (doc, meta) => {
    if (!wanted.has(doc.id) || doc.folder === dst) return null;
    if (dst) meta.folder = dst; else delete meta.folder;
    return meta;
  });
}

export function renameTag(
  docs: readonly BinderDocument[], from: string, to: string,
): MetadataEdit[] {
  const src = normalizeTag(from);
  const dst = normalizeTag(to);
  if (!src || !dst || src === dst) return [];
  return editMeta(docs, (doc, meta) => {
    if (!doc.tags.includes(src)) return null;
    meta.tags = normalizeTags(doc.tags.map((t) => (t === src ? dst : t)));
    return meta;
  });
}

export function setDocumentTags(
  docs: readonly BinderDocument[], id: string, tags: string[],
): MetadataEdit[] {
  const next = normalizeTags(tags);
  return editMeta(docs, (doc, meta) => {
    if (doc.id !== id) return null;
    if (next.length) meta.tags = next; else delete meta.tags;
    return meta;
  });
}

/** Convenience: word count for binder rows when only bodyText is known. */
export const binderWordCount = (bodyText: string) => countWords(bodyText);
