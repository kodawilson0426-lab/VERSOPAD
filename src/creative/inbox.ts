// Idea inbox (M7): quick capture for lines, concepts, and fragments
// before they have a home. An idea can be converted into a document
// payload (title + bodyText + suggested type/tags) for the coordinator
// to create through the normal bridge path; conversion marks the idea
// so it leaves the inbox without being deleted. Universal across
// document types; persisted in localStorage.

import type { DocumentType, SectionKind } from "../contract";
import {
  CreativeError,
  creativeKey,
  defaultIdGen,
  defaultStore,
  normalizeTags,
  readItems,
  requireNonEmpty,
  writeItems,
  type KeyValueStore,
  type StoreOptions,
} from "./core";

export type IdeaStatus = "inbox" | "converted" | "archived";

export interface Idea {
  id: string;
  text: string;
  tags: string[];
  status: IdeaStatus;
  createdAt: number;
  convertedAt?: number;
  /** Set by the coordinator after it creates the document. */
  convertedDocumentId?: string;
  /** How the idea left the inbox: a new document or a section added
   * to an existing document. Absent on pre-K3 records (= document). */
  convertedTo?: "document" | "section";
  /** Section kind/label used, when convertedTo is "section". */
  convertedSectionKind?: SectionKind;
  convertedSectionLabel?: string;
}

export interface IdeaDocumentPayload {
  ideaId: string;
  title: string;
  bodyText: string;
  suggestedDocType: DocumentType;
  tags: string[];
}

/**
 * Payload for adding an idea as a new section of an EXISTING
 * document (the coordinator inserts it through the editor/section
 * path; this module never edits documents). `label` is a suggestion
 * derived from the idea — the coordinator may renumber it to match
 * the document's existing sections (e.g. "Verse 3").
 */
export interface IdeaSectionPayload {
  ideaId: string;
  kind: SectionKind;
  label: string;
  bodyText: string;
  tags: string[];
}

export const SECTION_KINDS: readonly SectionKind[] = [
  "verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs",
  "notes", "chapter", "scene", "stanza", "act", "part",
];

export function isSectionKind(value: unknown): value is SectionKind {
  return typeof value === "string" && (SECTION_KINDS as readonly string[]).includes(value);
}

const MAX_SECTION_LABEL_CHARS = 60;

/** Suggested section label: derived title, capped for the spine rail. */
export function deriveSectionLabel(text: string): string {
  const title = deriveIdeaTitle(text);
  if (title.length <= MAX_SECTION_LABEL_CHARS) return title;
  const cut = title.slice(0, MAX_SECTION_LABEL_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > MAX_SECTION_LABEL_CHARS / 2 ? cut.slice(0, lastSpace) : cut;
  return `${base.trimEnd()}…`;
}

export const MAX_IDEAS = 500;
export const MAX_IDEA_CHARS = 20_000;
const MAX_TITLE_CHARS = 80;

/**
 * Title from captured text: first non-empty line, trimmed, cut at a
 * word boundary near 80 chars with an ellipsis. Falls back to
 * "Untitled idea" so conversion never produces an empty title.
 */
export function deriveIdeaTitle(text: string): string {
  const firstLine = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  if (!firstLine) return "Untitled idea";
  if (firstLine.length <= MAX_TITLE_CHARS) return firstLine;
  const cut = firstLine.slice(0, MAX_TITLE_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > MAX_TITLE_CHARS / 2 ? cut.slice(0, lastSpace) : cut;
  return `${base.trimEnd()}…`;
}

export interface InboxStore {
  capture(text: string, tags?: string[]): Idea;
  /** Newest first; defaults to inbox-status ideas only. */
  list(status?: IdeaStatus | "all"): Idea[];
  search(query: string, status?: IdeaStatus | "all"): Idea[];
  get(ideaId: string): Idea;
  archive(ideaId: string): Idea;
  /** Move an archived/converted idea back to the inbox. */
  reopen(ideaId: string): Idea;
  remove(ideaId: string): boolean;
  /**
   * Build the document payload and mark the idea converted. The
   * coordinator creates the document, then calls markConverted with
   * the new document id (or the payload alone is enough).
   */
  convertToDocument(
    ideaId: string,
    options?: { docType?: DocumentType; title?: string },
  ): IdeaDocumentPayload;
  markConverted(ideaId: string, documentId: string): Idea;
  /**
   * Build the section payload and mark the idea converted (same
   * contract as convertToDocument: if inserting the section fails,
   * the coordinator reopens the idea). Throws VALIDATION for an
   * unknown section kind — never silently substitutes one.
   */
  convertToSection(
    ideaId: string,
    options?: { kind?: SectionKind; label?: string },
  ): IdeaSectionPayload;
}

export function createInboxStore(options: StoreOptions = {}): InboxStore {
  const store: KeyValueStore = options.store ?? defaultStore();
  const now = options.now ?? Date.now;
  const idGen = options.idGen ?? defaultIdGen;
  const key = creativeKey("inbox");

  const load = (): Idea[] =>
    readItems<Idea>(store, key).filter((i) => i && typeof i.id === "string");
  const save = (ideas: Idea[]): void => writeItems(store, key, ideas);

  function find(ideas: Idea[], ideaId: string): Idea {
    const idea = ideas.find((i) => i.id === ideaId);
    if (!idea) throw new CreativeError("NOT_FOUND", `No idea ${ideaId}.`);
    return idea;
  }

  function mutate(ideaId: string, change: (idea: Idea) => void): Idea {
    const ideas = load();
    const idea = find(ideas, ideaId);
    change(idea);
    save(ideas);
    return idea;
  }

  const byNewest = (ideas: Idea[]): Idea[] =>
    [...ideas].sort((x, y) => y.createdAt - x.createdAt);

  const listByStatus = (status: IdeaStatus | "all"): Idea[] =>
    byNewest(load()).filter((i) => status === "all" || i.status === status);

  return {
    capture(text, tags) {
      const trimmed = requireNonEmpty(text, "text");
      if (trimmed.length > MAX_IDEA_CHARS) {
        throw new CreativeError("TOO_LARGE", `Idea exceeds ${MAX_IDEA_CHARS} characters.`);
      }
      const idea: Idea = {
        id: idGen(),
        text: trimmed,
        tags: normalizeTags(tags),
        status: "inbox",
        createdAt: now(),
      };
      const ideas = load();
      ideas.push(idea);
      // Cap: prune oldest archived first, then oldest converted; inbox
      // ideas are only pruned when nothing else can go.
      if (ideas.length > MAX_IDEAS) {
        const rank = (i: Idea) => (i.status === "archived" ? 0 : i.status === "converted" ? 1 : 2);
        const prunable = [...ideas]
          .filter((i) => i.id !== idea.id)
          .sort((x, y) => rank(x) - rank(y) || x.createdAt - y.createdAt);
        const drop = new Set(prunable.slice(0, ideas.length - MAX_IDEAS).map((i) => i.id));
        save(ideas.filter((i) => !drop.has(i.id)));
      } else {
        save(ideas);
      }
      return idea;
    },

    list(status = "inbox") {
      return listByStatus(status);
    },

    search(query, status = "inbox") {
      const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
      return listByStatus(status).filter((idea) => {
        if (tokens.length === 0) return true;
        const haystack = `${idea.text.toLowerCase()} ${idea.tags.join(" ")}`;
        return tokens.every((token) => haystack.includes(token));
      });
    },

    get(ideaId) {
      return find(load(), ideaId);
    },

    archive(ideaId) {
      return mutate(ideaId, (idea) => {
        idea.status = "archived";
      });
    },

    reopen(ideaId) {
      return mutate(ideaId, (idea) => {
        idea.status = "inbox";
        delete idea.convertedAt;
        delete idea.convertedDocumentId;
        delete idea.convertedTo;
        delete idea.convertedSectionKind;
        delete idea.convertedSectionLabel;
      });
    },

    remove(ideaId) {
      const ideas = load();
      const next = ideas.filter((i) => i.id !== ideaId);
      if (next.length === ideas.length) return false;
      save(next);
      return true;
    },

    convertToDocument(ideaId, convertOptions = {}) {
      const ideas = load();
      const idea = find(ideas, ideaId);
      const title =
        convertOptions.title !== undefined && convertOptions.title.trim().length > 0
          ? convertOptions.title.trim().slice(0, 500)
          : deriveIdeaTitle(idea.text);
      idea.status = "converted";
      idea.convertedAt = now();
      idea.convertedTo = "document";
      delete idea.convertedSectionKind;
      delete idea.convertedSectionLabel;
      save(ideas);
      return {
        ideaId: idea.id,
        title,
        bodyText: idea.text,
        suggestedDocType: convertOptions.docType ?? "general",
        tags: [...idea.tags],
      };
    },

    markConverted(ideaId, documentId) {
      return mutate(ideaId, (idea) => {
        idea.status = "converted";
        idea.convertedDocumentId = requireNonEmpty(documentId, "documentId");
        if (idea.convertedTo === undefined) idea.convertedTo = "document";
        if (idea.convertedAt === undefined) idea.convertedAt = now();
      });
    },

    convertToSection(ideaId, sectionOptions = {}) {
      const kind = sectionOptions.kind ?? "notes";
      if (!isSectionKind(kind)) {
        throw new CreativeError("VALIDATION", `Unknown section kind: ${String(kind)}.`);
      }
      const ideas = load();
      const idea = find(ideas, ideaId);
      const label =
        sectionOptions.label !== undefined && sectionOptions.label.trim().length > 0
          ? sectionOptions.label.trim().slice(0, MAX_SECTION_LABEL_CHARS)
          : deriveSectionLabel(idea.text);
      idea.status = "converted";
      idea.convertedAt = now();
      idea.convertedTo = "section";
      idea.convertedSectionKind = kind;
      idea.convertedSectionLabel = label;
      delete idea.convertedDocumentId;
      save(ideas);
      return {
        ideaId: idea.id,
        kind,
        label,
        bodyText: idea.text,
        tags: [...idea.tags],
      };
    },
  };
}
