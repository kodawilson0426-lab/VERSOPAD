// VersoPad wave4 lane2 — global search across the whole studio.
//
// One ranked search over documents, their sections, board entities,
// creative clips, and inbox ideas, so "where did I write that line?"
// has one answer surface instead of five per-panel searches.
//
// Privacy rule, enforced at index-build time so no caller can break
// it by rendering carelessly: a private item (document metadata
// .private, or an explicit isPrivate flag) is EXCLUDED from the index
// entirely — title, body, tags, everything — unless the caller marks
// it unlocked (per-document `unlocked: true`, or its id in
// `unlockedDocumentIds`, e.g. privateSession.unlockedIds()). Locked
// private text therefore never sits in the index object, never
// matches, and never produces a snippet, even if a caller mistakenly
// passes a bodyText for it. The exclusion propagates: sections and
// entities of a locked private document, and clips/inbox ideas whose
// source/converted document is locked-private, are excluded too.
// Items whose owning document is not in the corpus cannot be checked
// this way; the caller owns those (pass isPrivate on the item).
//
// When a private document IS unlocked, the caller must pass the
// decrypted plaintext (title/bodyText/sections) — this module never
// decrypts and must never be handed ciphertext. Results from private
// documents carry isPrivate: true so the UI can badge them and must
// drop them the moment the document locks again; a result list is a
// snapshot, not a live view. Rebuild the index when unlock state
// changes.
//
// Matching: case/diacritic-insensitive ("Café" = "cafe", curly
// apostrophes fold to straight), AND across query terms (every term
// must match somewhere in the item), with an optional "quoted phrase"
// that must appear verbatim (after folding). Ranking: exact title /
// name / label phrase > primary-field terms (word-prefix bonus) >
// body phrase > body term frequency (capped) > tags/metadata terms;
// ties break by most recently updated, then kind, then id, so order
// is deterministic. A body-only document hit is suppressed when one
// of its sections also hits — the section is the more specific place
// to land — unless sections are filtered out of the search.
//
// Filters (docTypes / genres) are strict: a result must be KNOWN to
// match. Documents and sections use their own docType/genre;
// entities, clips, and inbox ideas inherit from their owning/source
// document when it is in the corpus, or from explicit docType/genre
// fields on the item. An item with no resolvable docType/genre does
// not pass a docType/genre filter. Genre comes from an explicit
// genre/genres field or metadata extension keys (genre, genres,
// genreTags, genrePackId, genrePackIds) — tags are searchable but are
// NOT treated as genre.
//
// Pure logic: no storage, no bridge, no decryption. Callers gather
// the corpus from the stores they already own.

import type { DocumentMetadata, DocumentType, SectionInfo } from "../contract";
import type { BoardEntity } from "../board/entities";
import type { Clip } from "../creative/clipboard";
import type { Idea, IdeaStatus } from "../creative/inbox";

/** Body/notes/text characters indexed per item (titles uncapped). */
export const GLOBAL_SEARCH_BODY_CHAR_CAP = 200_000;
export const GLOBAL_SEARCH_DEFAULT_LIMIT = 50;
export const GLOBAL_SEARCH_MAX_LIMIT = 200;
const MAX_QUERY_TERMS = 8;
const DEFAULT_SNIPPET_LENGTH = 180;

export type GlobalSearchKind =
  | "document"
  | "section"
  | "entity"
  | "clip"
  | "inbox";

export const GLOBAL_SEARCH_KINDS: readonly GlobalSearchKind[] = [
  "document",
  "section",
  "entity",
  "clip",
  "inbox",
];

/** Metadata as stored: contract fields plus bounded extension keys. */
export type GlobalSearchMetadata = DocumentMetadata &
  Record<string, unknown>;

/**
 * A section of a document. SectionInfo (contract) satisfies this;
 * pass `text` directly, or startLine/lineCount and the text is
 * derived from the document's bodyText lines. With neither, only the
 * label/kind are searchable for the section.
 */
export interface GlobalSearchSectionInput {
  id: string;
  label: string;
  kind?: SectionInfo["kind"] | string;
  text?: string | null;
  startLine?: number;
  lineCount?: number;
}

export interface GlobalSearchDocumentInput {
  id: string;
  title: string;
  /** Plain body text; omit/null when not loaded (title/meta only). */
  bodyText?: string | null;
  docType?: DocumentType | string;
  metadata?: GlobalSearchMetadata | null;
  sections?: readonly GlobalSearchSectionInput[];
  updatedAt?: number;
  /** Explicit genre(s); also read from metadata extension keys. */
  genre?: string;
  genres?: readonly string[];
  /** Overrides metadata.private when set. */
  isPrivate?: boolean;
  /**
   * True only while the writer has this private document unlocked
   * AND title/bodyText/sections hold decrypted plaintext. Ignored
   * for non-private documents.
   */
  unlocked?: boolean;
}

/** BoardEntity plus optional search-only annotations. */
export type GlobalSearchEntityInput = BoardEntity & {
  docType?: DocumentType | string;
  genre?: string;
  genres?: readonly string[];
  isPrivate?: boolean;
  unlocked?: boolean;
};

/** Clip plus optional search-only annotations. */
export type GlobalSearchClipInput = Clip & {
  docType?: DocumentType | string;
  genre?: string;
  genres?: readonly string[];
  isPrivate?: boolean;
  unlocked?: boolean;
};

/** Idea plus optional search-only annotations. */
export type GlobalSearchInboxInput = Idea & {
  docType?: DocumentType | string;
  genre?: string;
  genres?: readonly string[];
  isPrivate?: boolean;
  unlocked?: boolean;
};

export interface GlobalSearchCorpus {
  documents?: readonly GlobalSearchDocumentInput[];
  entities?: readonly GlobalSearchEntityInput[];
  clips?: readonly GlobalSearchClipInput[];
  inbox?: readonly GlobalSearchInboxInput[];
}

export interface GlobalSearchIndexOptions {
  /** Ids of private documents currently unlocked (plaintext passed). */
  unlockedDocumentIds?: Iterable<string>;
  /**
   * Inbox statuses to index. Default ["inbox"]: converted ideas
   * already live as documents/sections, archived ones are put away.
   */
  inboxStatuses?: readonly IdeaStatus[];
}

export interface GlobalSearchOptions {
  /** Restrict to these result kinds. Default: all. */
  kinds?: readonly GlobalSearchKind[];
  /** Strict docType filter (see header). Empty/absent = no filter. */
  docTypes?: readonly (DocumentType | string)[];
  /** Strict genre filter, folded ("Hip-Hop" = "hip hop"). */
  genres?: readonly string[];
  /** Max results, clamped to 0..200. Default 50. */
  limit?: number;
  /** Snippet window size, clamped to 60..400. Default 180. */
  snippetLength?: number;
}

export type GlobalSearchMatchedField =
  | "title"
  | "label"
  | "name"
  | "aliases"
  | "tags"
  | "metadata"
  | "body"
  | "text"
  | "notes";

export interface GlobalSearchSnippet {
  text: string;
  /** Highlight ranges within `text`, sorted, non-overlapping. */
  highlights: Array<{ start: number; end: number }>;
}

export interface GlobalSearchResult {
  kind: GlobalSearchKind;
  /** Item id within its kind (section id for sections). */
  id: string;
  /** Stable list key: `${kind}:${id}` (sections add the document). */
  key: string;
  /** Owning/source document when known, else null. */
  documentId: string | null;
  /** Display title: doc title, section label, entity name, or the
   *  first line of a clip/idea. Never empty. */
  title: string;
  /** Readable provenance, e.g. "Song · Verse 1", "Character in
   *  Harbor Lights", "Clip · bar", "Inbox idea". */
  contextLabel: string;
  snippet: GlobalSearchSnippet | null;
  score: number;
  matchedFields: GlobalSearchMatchedField[];
  /** Resolved docType, or null when unknown (see strict filters). */
  docType: string | null;
  /** Resolved genres, as supplied (display form). */
  genres: string[];
  /** True when this result came from an unlocked private document;
   *  drop it from the UI as soon as that document locks. */
  isPrivate: boolean;
  updatedAt: number;
}

export interface GlobalSearchIndexStats {
  documents: number;
  sections: number;
  entities: number;
  clips: number;
  inbox: number;
  /** Private items kept out of the index (locked). Count only. */
  excludedPrivate: number;
  /** Malformed/duplicate items skipped (no usable id, dup id). */
  skipped: number;
}

interface IndexEntry {
  kind: GlobalSearchKind;
  id: string;
  documentId: string | null;
  title: string;
  contextLabel: string;
  docType: string | null;
  genres: string[];
  genreFolds: string[];
  isPrivate: boolean;
  updatedAt: number;
  /** Primary field (title/label/name), folded; "" when none. */
  primaryFold: string;
  primaryField: GlobalSearchMatchedField | null;
  /** Secondary fields (aliases/tags/metadata), folded, per field. */
  secondary: Array<{ field: GlobalSearchMatchedField; fold: string }>;
  /** Body/text/notes, original (for snippets) + folded (matching). */
  bodyText: string | null;
  bodyFold: string | null;
  bodyField: GlobalSearchMatchedField;
}

export interface GlobalSearchIndex {
  entries: readonly IndexEntry[];
  stats: GlobalSearchIndexStats;
}

/* ------------------------------------------------------------------ */
/* Folding / normalization                                             */
/* ------------------------------------------------------------------ */

/**
 * Case/diacritic folding for search: "Café" and "cafe" match each
 * other; curly apostrophes/quotes and dashes fold to ASCII so a
 * query typed either way matches text written the other way.
 */
export function foldGlobalSearchText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .toLowerCase();
}

/** Genre comparison key: folded, separators unified ("hip-hop" =
 *  "Hip Hop" = "hip_hop"). */
export function normalizeGenre(value: string): string {
  return foldGlobalSearchText(value)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function cleanString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function cleanId(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanTimestamp(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

/** Genres from explicit fields + metadata extension keys. */
function resolveGenres(
  explicit: { genre?: string; genres?: readonly string[] },
  metadata: GlobalSearchMetadata | null | undefined,
): string[] {
  const collected: string[] = [];
  const push = (value: unknown) => {
    if (typeof value === "string" && value.trim()) collected.push(value.trim());
  };
  push(explicit.genre);
  for (const genre of explicit.genres ?? []) push(genre);
  if (metadata) {
    push(metadata.genre);
    for (const genre of cleanStringList(metadata.genres)) push(genre);
    for (const genre of cleanStringList(metadata.genreTags)) push(genre);
    push(metadata.genrePackId);
    for (const genre of cleanStringList(metadata.genrePackIds)) push(genre);
  }
  const seen = new Set<string>();
  return collected.filter((genre) => {
    const key = normalizeGenre(genre);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function docTypeLabel(docType: string | null): string {
  if (!docType) return "Document";
  return docType.charAt(0).toUpperCase() + docType.slice(1);
}

/** First non-empty line, cut at a word boundary — clip/idea titles. */
function deriveTitle(text: string, fallback: string): string {
  const firstLine = text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstLine) return fallback;
  if (firstLine.length <= 80) return firstLine;
  const cut = firstLine.slice(0, 80);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > 40 ? cut.slice(0, lastSpace) : cut;
  return `${base.trimEnd()}…`;
}

/* ------------------------------------------------------------------ */
/* Index build                                                         */
/* ------------------------------------------------------------------ */

interface DocumentContext {
  title: string;
  docType: string | null;
  genres: string[];
  isPrivate: boolean;
  /** Private and not unlocked: nothing derived may be indexed. */
  lockedPrivate: boolean;
}

export function buildGlobalSearchIndex(
  corpus: GlobalSearchCorpus,
  options: GlobalSearchIndexOptions = {},
): GlobalSearchIndex {
  const unlockedIds = new Set(options.unlockedDocumentIds ?? []);
  const inboxStatuses = new Set<IdeaStatus>(options.inboxStatuses ?? ["inbox"]);
  const entries: IndexEntry[] = [];
  const stats: GlobalSearchIndexStats = {
    documents: 0,
    sections: 0,
    entities: 0,
    clips: 0,
    inbox: 0,
    excludedPrivate: 0,
    skipped: 0,
  };
  const seenKeys = new Set<string>();

  const addEntry = (entry: IndexEntry): boolean => {
    const key =
      entry.kind === "section"
        ? `section:${entry.documentId ?? ""}:${entry.id}`
        : `${entry.kind}:${entry.id}`;
    if (seenKeys.has(key)) {
      stats.skipped += 1;
      return false;
    }
    seenKeys.add(key);
    entries.push(entry);
    return true;
  };

  const cappedBody = (text: string | null | undefined): string | null =>
    typeof text === "string" && text.length > 0
      ? text.slice(0, GLOBAL_SEARCH_BODY_CHAR_CAP)
      : null;

  /* Documents + sections first: other kinds inherit their context. */
  const docContextById = new Map<string, DocumentContext>();

  for (const doc of corpus.documents ?? []) {
    const id = cleanId(doc?.id);
    if (!id) {
      stats.skipped += 1;
      continue;
    }
    const metadata = doc.metadata ?? null;
    const isPrivate = doc.isPrivate ?? metadata?.private === true;
    const unlocked = doc.unlocked === true || unlockedIds.has(id);
    const lockedPrivate = isPrivate && !unlocked;
    const docType =
      typeof doc.docType === "string" && doc.docType.trim()
        ? doc.docType.trim().toLowerCase()
        : null;
    const genres = resolveGenres(doc, metadata);
    const title = cleanString(doc.title).trim() || "Untitled";
    // Context is recorded even for locked-private documents so
    // derived items (entities/clips/ideas) can be excluded; the
    // context itself holds no body text and is never returned.
    docContextById.set(id, { title, docType, genres, isPrivate, lockedPrivate });

    if (lockedPrivate) {
      stats.excludedPrivate += 1;
      continue;
    }

    const bodyText = cappedBody(doc.bodyText);
    const metaParts = [
      docType ?? "",
      docTypeLabel(docType),
      cleanString(metadata?.folder),
      ...genres,
    ].filter(Boolean);
    const tags = cleanStringList(metadata?.tags);
    if (
      addEntry({
        kind: "document",
        id,
        documentId: id,
        title,
        contextLabel: docTypeLabel(docType),
        docType,
        genres,
        genreFolds: genres.map(normalizeGenre),
        isPrivate,
        updatedAt: cleanTimestamp(doc.updatedAt),
        primaryFold: foldGlobalSearchText(title),
        primaryField: "title",
        secondary: [
          ...(tags.length
            ? [{ field: "tags" as const, fold: foldGlobalSearchText(tags.join(" ")) }]
            : []),
          {
            field: "metadata" as const,
            fold: foldGlobalSearchText(metaParts.join(" ")),
          },
        ],
        bodyText,
        bodyFold: bodyText === null ? null : foldGlobalSearchText(bodyText),
        bodyField: "body",
      })
    ) {
      stats.documents += 1;
    }

    const bodyLines =
      typeof doc.bodyText === "string" ? doc.bodyText.split("\n") : null;
    for (const section of doc.sections ?? []) {
      const sectionId = cleanId(section?.id);
      if (!sectionId) {
        stats.skipped += 1;
        continue;
      }
      let sectionText = cappedBody(section.text);
      if (
        sectionText === null &&
        bodyLines !== null &&
        typeof section.startLine === "number" &&
        typeof section.lineCount === "number"
      ) {
        const start = Math.max(0, Math.floor(section.startLine));
        const count = Math.max(0, Math.floor(section.lineCount));
        sectionText = cappedBody(bodyLines.slice(start, start + count).join("\n"));
      }
      const label = cleanString(section.label).trim() || "Section";
      const kindLabel = cleanString(section.kind).trim();
      if (
        addEntry({
          kind: "section",
          id: sectionId,
          documentId: id,
          title: label,
          contextLabel: `${title} · ${label}`,
          docType,
          genres,
          genreFolds: genres.map(normalizeGenre),
          isPrivate,
          updatedAt: cleanTimestamp(doc.updatedAt),
          primaryFold: foldGlobalSearchText(label),
          primaryField: "label",
          secondary: kindLabel
            ? [{ field: "metadata" as const, fold: foldGlobalSearchText(kindLabel) }]
            : [],
          bodyText: sectionText,
          bodyFold:
            sectionText === null ? null : foldGlobalSearchText(sectionText),
          bodyField: "body",
        })
      ) {
        stats.sections += 1;
      }
    }
  }

  /** Shared gate for entity/clip/inbox: own private flag, or an
   *  owning/source document that is locked-private. */
  const isExcludedPrivate = (
    item: { isPrivate?: boolean; unlocked?: boolean },
    ownerDocumentId: string | null,
  ): boolean => {
    if (item.isPrivate === true && item.unlocked !== true) return true;
    if (ownerDocumentId) {
      const owner = docContextById.get(ownerDocumentId);
      if (owner?.lockedPrivate) return true;
    }
    return false;
  };

  const inherited = (
    item: {
      docType?: DocumentType | string;
      genre?: string;
      genres?: readonly string[];
    },
    ownerDocumentId: string | null,
  ): { docType: string | null; genres: string[]; isPrivate: boolean } => {
    const owner = ownerDocumentId
      ? docContextById.get(ownerDocumentId)
      : undefined;
    const ownDocType =
      typeof item.docType === "string" && item.docType.trim()
        ? item.docType.trim().toLowerCase()
        : null;
    const ownGenres = resolveGenres(item, null);
    return {
      docType: ownDocType ?? owner?.docType ?? null,
      genres: ownGenres.length > 0 ? ownGenres : (owner?.genres ?? []),
      isPrivate: owner?.isPrivate ?? false,
    };
  };

  for (const entity of corpus.entities ?? []) {
    const id = cleanId(entity?.id);
    const ownerId = cleanId(entity?.docId) || null;
    if (!id || !cleanString(entity?.name).trim()) {
      stats.skipped += 1;
      continue;
    }
    if (isExcludedPrivate(entity, ownerId)) {
      stats.excludedPrivate += 1;
      continue;
    }
    const { docType, genres, isPrivate } = inherited(entity, ownerId);
    const owner = ownerId ? docContextById.get(ownerId) : undefined;
    const kindLabel = cleanString(entity.kind).trim();
    const aliases = cleanStringList(entity.aliases);
    const tags = cleanStringList(entity.tags);
    const notes = cappedBody(entity.notes);
    if (
      addEntry({
        kind: "entity",
        id,
        documentId: ownerId,
        title: entity.name.trim(),
        contextLabel: owner
          ? `${docTypeLabel(kindLabel || null)} in ${owner.title}`
          : docTypeLabel(kindLabel || null),
        docType,
        genres,
        genreFolds: genres.map(normalizeGenre),
        isPrivate: entity.isPrivate === true || isPrivate,
        updatedAt: cleanTimestamp(entity.updatedAt),
        primaryFold: foldGlobalSearchText(entity.name),
        primaryField: "name",
        secondary: [
          ...(aliases.length
            ? [
                {
                  field: "aliases" as const,
                  fold: foldGlobalSearchText(aliases.join(" ")),
                },
              ]
            : []),
          ...(tags.length
            ? [{ field: "tags" as const, fold: foldGlobalSearchText(tags.join(" ")) }]
            : []),
          ...(kindLabel
            ? [{ field: "metadata" as const, fold: foldGlobalSearchText(kindLabel) }]
            : []),
        ],
        bodyText: notes,
        bodyFold: notes === null ? null : foldGlobalSearchText(notes),
        bodyField: "notes",
      })
    ) {
      stats.entities += 1;
    }
  }

  for (const clip of corpus.clips ?? []) {
    const id = cleanId(clip?.id);
    if (!id || !cleanString(clip?.text).trim()) {
      stats.skipped += 1;
      continue;
    }
    const ownerId = cleanId(clip.sourceDocumentId) || null;
    if (isExcludedPrivate(clip, ownerId)) {
      stats.excludedPrivate += 1;
      continue;
    }
    const { docType, genres, isPrivate } = inherited(clip, ownerId);
    const tags = cleanStringList(clip.tags);
    const kindLabel = cleanString(clip.kind).trim();
    const text = cappedBody(clip.text);
    if (
      addEntry({
        kind: "clip",
        id,
        documentId: ownerId,
        title: deriveTitle(clip.text, "Clip"),
        contextLabel: kindLabel ? `Clip · ${kindLabel}` : "Clip",
        docType,
        genres,
        genreFolds: genres.map(normalizeGenre),
        isPrivate: clip.isPrivate === true || isPrivate,
        updatedAt: cleanTimestamp(clip.lastUsedAt ?? clip.createdAt),
        primaryFold: "",
        primaryField: null,
        secondary: [
          ...(tags.length
            ? [{ field: "tags" as const, fold: foldGlobalSearchText(tags.join(" ")) }]
            : []),
          {
            field: "metadata" as const,
            fold: foldGlobalSearchText(
              [kindLabel, cleanString(clip.sourceTitle)].filter(Boolean).join(" "),
            ),
          },
        ],
        bodyText: text,
        bodyFold: text === null ? null : foldGlobalSearchText(text),
        bodyField: "text",
      })
    ) {
      stats.clips += 1;
    }
  }

  for (const idea of corpus.inbox ?? []) {
    const id = cleanId(idea?.id);
    if (!id || !cleanString(idea?.text).trim()) {
      stats.skipped += 1;
      continue;
    }
    if (!inboxStatuses.has(idea.status ?? "inbox")) continue;
    const ownerId = cleanId(idea.convertedDocumentId) || null;
    if (isExcludedPrivate(idea, ownerId)) {
      stats.excludedPrivate += 1;
      continue;
    }
    const { docType, genres, isPrivate } = inherited(idea, ownerId);
    const tags = cleanStringList(idea.tags);
    const text = cappedBody(idea.text);
    if (
      addEntry({
        kind: "inbox",
        id,
        documentId: ownerId,
        title: deriveTitle(idea.text, "Inbox idea"),
        contextLabel: "Inbox idea",
        docType,
        genres,
        genreFolds: genres.map(normalizeGenre),
        isPrivate: idea.isPrivate === true || isPrivate,
        updatedAt: cleanTimestamp(idea.createdAt),
        primaryFold: "",
        primaryField: null,
        secondary: tags.length
          ? [{ field: "tags" as const, fold: foldGlobalSearchText(tags.join(" ")) }]
          : [],
        bodyText: text,
        bodyFold: text === null ? null : foldGlobalSearchText(text),
        bodyField: "text",
      })
    ) {
      stats.inbox += 1;
    }
  }

  return { entries, stats };
}

/* ------------------------------------------------------------------ */
/* Query parsing                                                       */
/* ------------------------------------------------------------------ */

export interface ParsedGlobalSearchQuery {
  /** Folded AND terms (deduped, capped). */
  terms: string[];
  /** Folded quoted phrase that must appear verbatim, or null. */
  phrase: string | null;
}

/**
 * Parse a query: an optional "quoted phrase" (required verbatim,
 * after folding) plus AND terms. An unterminated quote is treated
 * as a phrase running to the end. Punctuation-only queries parse to
 * no terms and match nothing.
 */
export function parseGlobalSearchQuery(query: string): ParsedGlobalSearchQuery {
  const folded = foldGlobalSearchText(cleanString(query));
  let phrase: string | null = null;
  let rest = folded;
  const quoteAt = folded.indexOf('"');
  if (quoteAt !== -1) {
    const closeAt = folded.indexOf('"', quoteAt + 1);
    const rawPhrase =
      closeAt === -1
        ? folded.slice(quoteAt + 1)
        : folded.slice(quoteAt + 1, closeAt);
    const cleaned = rawPhrase.replace(/\s+/g, " ").trim();
    if (cleaned) phrase = cleaned;
    rest =
      folded.slice(0, quoteAt) +
      " " +
      (closeAt === -1 ? "" : folded.slice(closeAt + 1));
  }
  const termSource = phrase ? `${rest} ${phrase}` : rest;
  const terms = [
    ...new Set(
      termSource.split(/[^\p{L}\p{N}'-]+/u).filter((term) => /[\p{L}\p{N}]/u.test(term)),
    ),
  ].slice(0, MAX_QUERY_TERMS);
  return { terms, phrase };
}

/* ------------------------------------------------------------------ */
/* Snippets                                                            */
/* ------------------------------------------------------------------ */

/**
 * Fold `text` while remembering, for each folded character, the
 * original index it came from — so highlight ranges stay honest
 * even where folding changes length (accents, ligatures).
 */
function foldWithIndexMap(text: string): { folded: string; map: number[] } {
  let folded = "";
  const map: number[] = [];
  let originalIndex = 0;
  for (const char of text) {
    const piece = foldGlobalSearchText(char);
    for (let i = 0; i < piece.length; i += 1) map.push(originalIndex);
    folded += piece;
    originalIndex += char.length;
  }
  map.push(text.length);
  return { folded, map };
}

/**
 * Readable snippet: whitespace collapsed, windowed around the
 * earliest match, trimmed to word boundaries, ellipses where cut,
 * with highlight ranges for every term/phrase occurrence inside.
 * When nothing matches in the body (title-only hit), returns the
 * opening of the body as context with no highlights.
 */
function makeSnippet(
  bodyText: string,
  terms: readonly string[],
  phrase: string | null,
  windowLength: number,
): GlobalSearchSnippet | null {
  const collapsed = bodyText.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  const { folded, map } = foldWithIndexMap(collapsed);
  const needles = phrase ? [phrase, ...terms] : [...terms];

  let matchFoldStart = -1;
  let matchFoldEnd = -1;
  for (const needle of needles) {
    const at = folded.indexOf(needle);
    if (at !== -1 && (matchFoldStart === -1 || at < matchFoldStart)) {
      matchFoldStart = at;
      matchFoldEnd = at + needle.length;
    }
  }

  let start = 0;
  let end = Math.min(collapsed.length, windowLength);
  if (matchFoldStart !== -1) {
    const matchStart = map[matchFoldStart];
    const matchEnd = map[matchFoldEnd];
    start = Math.max(0, matchStart - Math.floor(windowLength / 3));
    end = Math.min(collapsed.length, start + windowLength);
    if (end - start < windowLength) start = Math.max(0, end - windowLength);
    if (start > 0) {
      const space = collapsed.indexOf(" ", start);
      if (space !== -1 && space < matchStart) start = space + 1;
    }
    if (end < collapsed.length) {
      const space = collapsed.lastIndexOf(" ", end);
      if (space > matchEnd) end = space;
    }
  } else if (end < collapsed.length) {
    const space = collapsed.lastIndexOf(" ", end);
    if (space > windowLength / 2) end = space;
  }

  const prefix = start > 0 ? "…" : "";
  const suffix = end < collapsed.length ? "…" : "";
  const text = prefix + collapsed.slice(start, end) + suffix;

  const highlights: Array<{ start: number; end: number }> = [];
  if (matchFoldStart !== -1) {
    for (const needle of needles) {
      let from = 0;
      for (;;) {
        const at = folded.indexOf(needle, from);
        if (at === -1) break;
        const origStart = map[at];
        const origEnd = map[at + needle.length];
        if (origStart >= start && origEnd <= end && origEnd > origStart) {
          highlights.push({
            start: prefix.length + (origStart - start),
            end: prefix.length + (origEnd - start),
          });
        }
        from = at + Math.max(1, needle.length);
      }
    }
    highlights.sort((a, b) => a.start - b.start || b.end - a.end);
    // Merge overlaps (phrase contains its terms).
    for (let i = highlights.length - 1; i > 0; i -= 1) {
      const prev = highlights[i - 1];
      const current = highlights[i];
      if (current.start < prev.end) {
        prev.end = Math.max(prev.end, current.end);
        highlights.splice(i, 1);
      }
    }
  }
  return { text, highlights };
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

function countOccurrences(haystack: string, needle: string, cap: number): number {
  let count = 0;
  let from = 0;
  while (count < cap) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) break;
    count += 1;
    from = at + Math.max(1, needle.length);
  }
  return count;
}

const KIND_ORDER: Record<GlobalSearchKind, number> = {
  document: 0,
  section: 1,
  entity: 2,
  clip: 3,
  inbox: 4,
};

export function searchGlobal(
  index: GlobalSearchIndex,
  query: string,
  options: GlobalSearchOptions = {},
): GlobalSearchResult[] {
  const { terms, phrase } = parseGlobalSearchQuery(query);
  if (terms.length === 0) return [];

  const kinds =
    options.kinds && options.kinds.length > 0 ? new Set(options.kinds) : null;
  const docTypes =
    options.docTypes && options.docTypes.length > 0
      ? new Set(
          options.docTypes.map((type) => String(type).trim().toLowerCase()),
        )
      : null;
  const genreFolds =
    options.genres && options.genres.length > 0
      ? new Set(options.genres.map(normalizeGenre).filter(Boolean))
      : null;
  const limit = Math.max(
    0,
    Math.min(
      GLOBAL_SEARCH_MAX_LIMIT,
      Math.floor(options.limit ?? GLOBAL_SEARCH_DEFAULT_LIMIT),
    ),
  );
  if (limit === 0) return [];
  const snippetLength = Math.max(
    60,
    Math.min(400, Math.floor(options.snippetLength ?? DEFAULT_SNIPPET_LENGTH)),
  );

  interface Scored {
    entry: IndexEntry;
    score: number;
    matchedFields: GlobalSearchMatchedField[];
    primaryOrSecondaryMatched: boolean;
  }
  const scored: Scored[] = [];

  for (const entry of index.entries) {
    if (kinds && !kinds.has(entry.kind)) continue;
    if (docTypes && (entry.docType === null || !docTypes.has(entry.docType))) {
      continue;
    }
    if (
      genreFolds &&
      !entry.genreFolds.some((genre) => genreFolds.has(genre))
    ) {
      continue;
    }

    let score = 0;
    const matched = new Set<GlobalSearchMatchedField>();
    let allTermsMatched = true;

    for (const term of terms) {
      let termMatched = false;
      if (entry.primaryFold && entry.primaryFold.includes(term)) {
        termMatched = true;
        score += 40;
        if (entry.primaryField) matched.add(entry.primaryField);
        const wordPrefix = entry.primaryFold
          .split(/[^\p{L}\p{N}'-]+/u)
          .some((word) => word.startsWith(term));
        if (wordPrefix) score += 15;
      }
      for (const field of entry.secondary) {
        if (field.fold.includes(term)) {
          termMatched = true;
          score += 12;
          matched.add(field.field);
        }
      }
      if (entry.bodyFold !== null) {
        const hits = countOccurrences(entry.bodyFold, term, 10);
        if (hits > 0) {
          termMatched = true;
          score += hits * 3;
          matched.add(entry.bodyField);
        }
      }
      if (!termMatched) {
        allTermsMatched = false;
        break;
      }
    }
    if (!allTermsMatched) continue;

    if (phrase) {
      const inPrimary = entry.primaryFold.includes(phrase);
      const inSecondary = entry.secondary.some((field) =>
        field.fold.includes(phrase),
      );
      const inBody =
        entry.bodyFold !== null && entry.bodyFold.includes(phrase);
      if (!inPrimary && !inSecondary && !inBody) continue;
      if (inPrimary) score += 120;
      if (inBody) score += 35;
      if (inSecondary) score += 20;
    } else if (terms.length > 1) {
      // Unquoted multi-term query: reward the words appearing
      // together, without requiring it.
      const joined = terms.join(" ");
      if (entry.primaryFold.includes(joined)) score += 60;
      if (entry.bodyFold !== null && entry.bodyFold.includes(joined)) {
        score += 20;
      }
    }
    // An exact title/name/label is the strongest signal there is:
    // "Ember" the piece outranks "Ember Verse" the section.
    const exactPrimary = phrase ?? terms.join(" ");
    if (entry.primaryFold !== "" && entry.primaryFold === exactPrimary) {
      score += phrase ? 80 : 30;
    }
    if (phrase && entry.primaryFold.startsWith(phrase)) score += 40;

    scored.push({
      entry,
      score,
      matchedFields: [...matched],
      primaryOrSecondaryMatched: [...matched].some(
        (field) => field !== entry.bodyField,
      ),
    });
  }

  // Body-only document hits yield to a hitting section of the same
  // document (more specific landing place), unless sections are
  // filtered out of this search.
  const sectionsInScope = !kinds || kinds.has("section");
  const docsWithSectionHit = new Set<string>();
  if (sectionsInScope) {
    for (const hit of scored) {
      if (hit.entry.kind === "section" && hit.entry.documentId) {
        docsWithSectionHit.add(hit.entry.documentId);
      }
    }
  }
  const kept = scored.filter(
    (hit) =>
      !(
        hit.entry.kind === "document" &&
        !hit.primaryOrSecondaryMatched &&
        docsWithSectionHit.has(hit.entry.id)
      ),
  );

  kept.sort(
    (a, b) =>
      b.score - a.score ||
      b.entry.updatedAt - a.entry.updatedAt ||
      KIND_ORDER[a.entry.kind] - KIND_ORDER[b.entry.kind] ||
      (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0),
  );

  return kept.slice(0, limit).map((hit) => ({
    kind: hit.entry.kind,
    id: hit.entry.id,
    key:
      hit.entry.kind === "section"
        ? `section:${hit.entry.documentId ?? ""}:${hit.entry.id}`
        : `${hit.entry.kind}:${hit.entry.id}`,
    documentId: hit.entry.documentId,
    title: hit.entry.title,
    contextLabel: hit.entry.contextLabel,
    snippet:
      hit.entry.bodyText === null
        ? null
        : makeSnippet(hit.entry.bodyText, terms, phrase, snippetLength),
    score: hit.score,
    matchedFields: hit.matchedFields,
    docType: hit.entry.docType,
    genres: [...hit.entry.genres],
    isPrivate: hit.entry.isPrivate,
    updatedAt: hit.entry.updatedAt,
  }));
}

/** One-shot convenience: build an index and search it. Prefer
 *  buildGlobalSearchIndex + searchGlobal when searching repeatedly
 *  (e.g. per keystroke) over the same corpus. */
export function globalSearch(
  corpus: GlobalSearchCorpus,
  query: string,
  options: GlobalSearchIndexOptions & GlobalSearchOptions = {},
): GlobalSearchResult[] {
  return searchGlobal(buildGlobalSearchIndex(corpus, options), query, options);
}
