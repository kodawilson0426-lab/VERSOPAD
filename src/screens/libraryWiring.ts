/*
 * Library wiring logic (integration lane I1) — pure helpers behind
 * LibraryScreen: docType creation defaults, binder metadata-edit
 * planning/persistence payloads, journal entry derivation, command
 * palette commands, and import parsing (Fountain + JSON backup with
 * private entries). No bridge/storage/DOM access here; LibraryScreen
 * performs the effects. Private plaintext never enters these helpers
 * except through an explicitly unlocked session read for JournalHome.
 */

import type {
  DocumentMetadata,
  DocumentType,
  SectionKindV3,
} from "../contract";
import {
  docTypeDefaults,
  moveToFolder,
  renameFolder,
  renameTag,
  setDocumentTags,
  type BinderDocument,
  type MetadataEdit,
} from "../board";
import type { JournalEntry, PrivatePlaintext } from "../journal";
import { parseFountain, toVersoPadDocument } from "../screenplay";
import type { PaletteCommand } from "../components/CommandPalette";

/** Metadata as stored: contract fields plus bounded extension keys. */
export type WiringMetadata = DocumentMetadata & Record<string, unknown>;

/** Summary shape the library works with (bridge DocumentSummaryV3 fits). */
export interface LibraryDocumentSummary {
  id: string;
  title: string;
  wordCount: number;
  updatedAt: number;
  docType: DocumentType;
  metadata: WiringMetadata;
}

/** Full stored document shape needed for metadata-edit saves. */
export interface LibraryStoredDocument {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType: DocumentType;
  metadata: WiringMetadata;
}

export const DOC_TYPE_ORDER: readonly DocumentType[] = [
  "song",
  "novel",
  "poem",
  "screenplay",
  "journal",
  "general",
];

export function isLibraryDocType(value: unknown): value is DocumentType {
  return (
    typeof value === "string" &&
    (DOC_TYPE_ORDER as readonly string[]).includes(value)
  );
}

const DOC_TYPE_BLURBS: Record<DocumentType, string> = {
  song: "Verses, hooks and bars with flow counts",
  novel: "Chapters and scenes toward a word goal",
  poem: "Stanzas, line by line",
  screenplay: "Scenes in Fountain-friendly form",
  journal: "Dated entries, prompts and streaks",
  general: "Notes and parts for anything else",
};

export interface DocTypeOption {
  docType: DocumentType;
  label: string;
  iconText: string;
  blurb: string;
}

export const DOC_TYPE_OPTIONS: DocTypeOption[] = DOC_TYPE_ORDER.map(
  (docType) => {
    const defaults = docTypeDefaults(docType);
    return {
      docType,
      label: defaults.label,
      iconText: defaults.iconText,
      blurb: DOC_TYPE_BLURBS[docType],
    };
  },
);

const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** "28 Dec 2026" from local date parts (deterministic, no locale). */
export function formatDateLabel(date: Date): string {
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** Title used when the writer leaves the title blank. Song keeps M1's. */
export function defaultTitleFor(docType: DocumentType, now: Date): string {
  switch (docType) {
    case "song":
      return "Untitled";
    case "novel":
      return "Untitled novel";
    case "poem":
      return "Untitled poem";
    case "screenplay":
      return "Untitled screenplay";
    case "journal":
      return `Journal — ${formatDateLabel(now)}`;
    case "general":
      return "Untitled";
  }
}

/** Journal title for a YYYY-MM-DD date key (JournalHome new-entry). */
export function journalTitleForDateKey(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return "Journal entry";
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return `Journal — ${formatDateLabel(date)}`;
}

/** Specialist default metadata (word goal where the type has one). */
export function defaultMetadataFor(docType: DocumentType): WiringMetadata {
  const goal = docTypeDefaults(docType).defaultGoalWords;
  return goal === null ? {} : { goalWords: goal };
}

export interface SeedSection {
  id: string;
  kind: SectionKindV3;
  label: string;
  lines: string[];
}

const DEFAULT_SECTION: Record<
  DocumentType,
  { kind: SectionKindV3; label: string }
> = {
  song: { kind: "verse", label: "Verse 1" },
  novel: { kind: "chapter", label: "Chapter 1" },
  poem: { kind: "stanza", label: "Stanza 1" },
  screenplay: { kind: "scene", label: "Scene 1" },
  journal: { kind: "notes", label: "Entry" },
  general: { kind: "part", label: "Part 1" },
};

export function defaultSectionsFor(
  docType: DocumentType,
  idFactory: () => string,
): SeedSection[] {
  const seed = DEFAULT_SECTION[docType];
  return [{ id: idFactory(), kind: seed.kind, label: seed.label, lines: [] }];
}

export function bodyJsonFromSeedSections(
  sections: readonly SeedSection[],
): string {
  return JSON.stringify({
    type: "doc",
    content: sections.map((section) => ({
      type: "section",
      attrs: { id: section.id, kind: section.kind, label: section.label },
      content:
        section.lines.length === 0
          ? [{ type: "paragraph" }]
          : section.lines.map((line) =>
              line === ""
                ? { type: "paragraph" }
                : { type: "paragraph", content: [{ type: "text", text: line }] },
            ),
    })),
  });
}

export interface SeedBody {
  bodyJson: string;
  bodyText: string;
}

/**
 * Body for a freshly created document. Returns null for a plain song
 * with no seed text: M1 behavior leaves the bridge's empty body and
 * the editor migrates it to Verse 1, unchanged. Every other type (and
 * any seeded creation: prompt, inbox convert) gets its specialist
 * default section written explicitly.
 */
export function seedBodyFor(
  docType: DocumentType,
  seedText: string | undefined,
  idFactory: () => string,
): SeedBody | null {
  const seed = seedText ?? "";
  if (docType === "song" && seed === "") return null;
  const sections = defaultSectionsFor(docType, idFactory);
  if (seed !== "") sections[0].lines = seed.split("\n");
  return { bodyJson: bodyJsonFromSeedSections(sections), bodyText: seed };
}

/** Passphrase form validation; strength itself is advisory only. */
export function validatePrivateCreate(
  passphrase: string,
  confirm: string,
): string | null {
  if (passphrase.length === 0) {
    return "Enter a passphrase for this private entry.";
  }
  if (passphrase !== confirm) {
    return "The passphrases do not match. Nothing was created.";
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Binder organization                                                 */
/* ------------------------------------------------------------------ */

export function isPrivateSummary(doc: {
  metadata?: WiringMetadata | null;
}): boolean {
  return doc.metadata?.private === true;
}

/**
 * Summaries as BinderPanel documents. Stored fields only: a private
 * document contributes its stored "Private entry" title and no
 * folder/tags (those live inside its ciphertext), so binder search
 * can never see private plaintext.
 */
export function binderDocumentsFromSummaries(
  documents: readonly LibraryDocumentSummary[],
): BinderDocument[] {
  return documents.map((doc) => ({
    id: doc.id,
    title: doc.title,
    updatedAt: doc.updatedAt,
    wordCount: doc.wordCount,
    docType: doc.docType,
    metadata: doc.metadata,
  }));
}

export type BinderIntent =
  | { kind: "move"; id: string; folder: string | null }
  | { kind: "setTags"; id: string; tags: string[] }
  | { kind: "renameFolder"; from: string; to: string }
  | { kind: "renameTag"; from: string; to: string };

export interface BinderEditPlan {
  edits: MetadataEdit[];
  /**
   * Private documents the intent could not touch: their folder/tags
   * are encrypted, so binder edits never write plaintext organization
   * metadata onto a private document.
   */
  skippedPrivateIds: string[];
}

export function planBinderEdits(
  documents: readonly LibraryDocumentSummary[],
  intent: BinderIntent,
): BinderEditPlan {
  const plain = documents.filter((doc) => !isPrivateSummary(doc));
  const privateIds = documents
    .filter((doc) => isPrivateSummary(doc))
    .map((doc) => doc.id);
  const binderDocs = binderDocumentsFromSummaries(plain);
  switch (intent.kind) {
    case "move":
      if (privateIds.includes(intent.id)) {
        return { edits: [], skippedPrivateIds: [intent.id] };
      }
      return {
        edits: moveToFolder(binderDocs, [intent.id], intent.folder),
        skippedPrivateIds: [],
      };
    case "setTags":
      if (privateIds.includes(intent.id)) {
        return { edits: [], skippedPrivateIds: [intent.id] };
      }
      return {
        edits: setDocumentTags(binderDocs, intent.id, intent.tags),
        skippedPrivateIds: [],
      };
    case "renameFolder":
      return {
        edits: renameFolder(binderDocs, intent.from, intent.to),
        skippedPrivateIds: privateIds,
      };
    case "renameTag":
      return {
        edits: renameTag(binderDocs, intent.from, intent.to),
        skippedPrivateIds: privateIds,
      };
  }
}

export interface MetadataSavePayload {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  metadata: WiringMetadata;
}

/**
 * Save payload persisting one binder edit. Built from the freshly
 * loaded full document — body and title pass through untouched, and
 * only folder/tags change inside a copy of the loaded metadata, so
 * bpm/key/goal/extension keys survive the replace-wholesale save.
 * docType is omitted (bridge preserve-on-omit). Returns null for a
 * private document: never persist organization metadata in plaintext
 * on one.
 */
export function metadataEditSavePayload(
  loaded: LibraryStoredDocument,
  edit: MetadataEdit,
): MetadataSavePayload | null {
  if (isPrivateSummary(loaded)) return null;
  const metadata: WiringMetadata = { ...loaded.metadata };
  if ("folder" in edit.metadata) metadata.folder = edit.metadata.folder;
  else delete metadata.folder;
  if ("tags" in edit.metadata) metadata.tags = edit.metadata.tags;
  else delete metadata.tags;
  return {
    id: loaded.id,
    title: loaded.title,
    bodyJson: loaded.bodyJson,
    bodyText: loaded.bodyText,
    metadata,
  };
}

/* ------------------------------------------------------------------ */
/* Journal home                                                        */
/* ------------------------------------------------------------------ */

/** Structural view of the private session JournalHome derivation needs. */
export interface JournalSessionView {
  isUnlocked(id: string): boolean;
  get(id: string): PrivatePlaintext | undefined;
}

export interface JournalDocumentDetail {
  createdAt: number;
  /** Plain body text; ignored for private documents. */
  bodyText: string;
}

/**
 * Journal entries from summaries. Summaries carry no createdAt, so
 * the screen loads journal documents on demand and passes
 * `detailById` (creation day + plain body for search/snippets;
 * absent = not loaded yet, day falls back to updatedAt). Private
 * entries are locked with no body unless explicitly unlocked in the
 * session, in which case the session's plaintext title/body/tags are
 * used — JournalHome only, never the binder. A private document's
 * stored bodyText is "" and its detail body is never read.
 */
export function journalEntriesFromDocuments(
  documents: readonly LibraryDocumentSummary[],
  detailById: ReadonlyMap<string, JournalDocumentDetail>,
  session: JournalSessionView | null,
): JournalEntry[] {
  const entries: JournalEntry[] = [];
  for (const doc of documents) {
    if (doc.docType !== "journal") continue;
    const detail = detailById.get(doc.id);
    const createdAt = detail?.createdAt ?? doc.updatedAt;
    if (isPrivateSummary(doc)) {
      const held =
        session && session.isUnlocked(doc.id) ? session.get(doc.id) : undefined;
      if (held) {
        entries.push({
          id: doc.id,
          title: held.title,
          bodyText: held.bodyText,
          createdAt,
          updatedAt: doc.updatedAt,
          tags: held.metadata?.tags ?? [],
          private: true,
          locked: false,
        });
      } else {
        entries.push({
          id: doc.id,
          title: doc.title,
          bodyText: "",
          createdAt,
          updatedAt: doc.updatedAt,
          tags: [],
          private: true,
          locked: true,
        });
      }
    } else {
      entries.push({
        id: doc.id,
        title: doc.title,
        bodyText: detail?.bodyText ?? "",
        createdAt,
        updatedAt: doc.updatedAt,
        tags: doc.metadata.tags ?? [],
        private: false,
        locked: false,
      });
    }
  }
  return entries;
}

/* ------------------------------------------------------------------ */
/* Command palette                                                     */
/* ------------------------------------------------------------------ */

export type LibraryView = "library" | "journal" | "inbox";

export interface LibraryCommandContext {
  documents: readonly LibraryDocumentSummary[];
  view: LibraryView;
  /** Private documents currently unlocked in memory. */
  unlockedCount: number;
}

/**
 * Palette commands with stable ids the screen dispatches on:
 * open:<id>, new:<docType>, new-private, view:<view>, import,
 * lock-all. Private documents appear under their stored title only.
 */
export function buildLibraryCommands(
  context: LibraryCommandContext,
): PaletteCommand[] {
  const commands: PaletteCommand[] = [];
  for (const option of DOC_TYPE_OPTIONS) {
    commands.push({
      id: `new:${option.docType}`,
      title: `New ${option.label.toLowerCase()}`,
      category: "Create",
      keywords: [option.docType, "create", "document"],
    });
  }
  commands.push({
    id: "new-private",
    title: "New private entry",
    category: "Create",
    keywords: ["private", "encrypted", "passphrase", "journal"],
    hint: "Passphrase",
  });
  const views: { view: LibraryView; title: string; keywords: string[] }[] = [
    { view: "library", title: "Go to library", keywords: ["documents", "binder", "folders"] },
    { view: "journal", title: "Go to journal", keywords: ["entries", "streak", "prompt"] },
    { view: "inbox", title: "Go to idea inbox", keywords: ["capture", "ideas"] },
  ];
  for (const entry of views) {
    if (entry.view === context.view) continue;
    commands.push({
      id: `view:${entry.view}`,
      title: entry.title,
      category: "Go to",
      keywords: entry.keywords,
    });
  }
  commands.push({
    id: "import",
    title: "Import a file",
    category: "Library",
    keywords: ["txt", "markdown", "json", "fountain", "backup"],
    hint: ".txt .md .json .fountain",
  });
  if (context.unlockedCount > 0) {
    commands.push({
      id: "lock-all",
      title: "Lock all private entries",
      category: "Library",
      keywords: ["private", "lock", "encrypt"],
    });
  }
  for (const doc of context.documents) {
    const label = docTypeDefaults(doc.docType).label;
    commands.push({
      id: `open:${doc.id}`,
      title: doc.title.trim() || "Untitled",
      category: "Open",
      keywords: [doc.docType, label.toLowerCase()],
      hint: isPrivateSummary(doc) ? `${label} · Private` : label,
    });
  }
  return commands;
}

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

export type LibraryImportKind = "fountain" | "json" | "text";

/** Fountain and JSON backups need library-level handling; the rest
 *  (TXT/Markdown) go through the existing export-lane parser. */
export function detectLibraryImportKind(
  name: string,
  text: string,
): LibraryImportKind {
  const ext = (/\.([^.\\/]+)$/.exec(name)?.[1] ?? "").toLowerCase();
  if (ext === "fountain") return "fountain";
  if (ext === "json") return "json";
  if (ext === "txt" || ext === "text" || ext === "md" || ext === "markdown") {
    return "text";
  }
  const trimmed = text.trimStart();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return "json";
  return "text";
}

export interface FountainImport {
  title: string;
  bodyJson: string;
  bodyText: string;
  metadata: WiringMetadata;
}

/** .fountain text → screenplay document fields via the S4 mapping. */
export function fountainImportDocument(
  name: string,
  text: string,
  idFactory: () => string,
): FountainImport {
  const script = parseFountain(text);
  const fallback = name
    .replace(/\.[^.\\/]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();
  const doc = toVersoPadDocument(script, { idFactory });
  return {
    title:
      doc.title === "Untitled screenplay" && fallback
        ? fallback.slice(0, 500)
        : doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata as WiringMetadata,
  };
}

export interface BackupImportEntry {
  /** Id in the backup file; private ciphertext is bound to it (AAD). */
  sourceId: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType: DocumentType;
  metadata: WiringMetadata;
  isPrivate: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parse a VersoPad JSON backup, preserving docType/metadata and
 * recognizing private entries (whose bodyJson is ciphertext, not a
 * ProseMirror doc — the export-lane parser rejects those). Throws
 * with a user-readable message on malformed input, mirroring the
 * existing import errors. Private entries are returned as stored;
 * the screen re-encrypts each under a new id via importPrivate after
 * prompting for its passphrase — ciphertext is never copied as-is
 * into a new document.
 */
export function parseJsonBackupImport(text: string): BackupImportEntry[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      "That file is not valid JSON, so it can't be imported as a VersoPad backup.",
    );
  }
  if (!isRecord(parsed) || parsed.app !== "VersoPad") {
    throw new Error(
      'That JSON file is not a VersoPad backup (missing "app": "VersoPad").',
    );
  }
  if (parsed.schemaVersion !== 1) {
    throw new Error(
      `Unsupported VersoPad backup version: ${JSON.stringify(parsed.schemaVersion)}. This version of VersoPad reads schemaVersion 1 backups.`,
    );
  }
  if (!Array.isArray(parsed.documents)) {
    throw new Error('That VersoPad backup has no "documents" list.');
  }
  if (parsed.documents.length === 0) {
    throw new Error("That VersoPad backup contains no documents.");
  }
  return parsed.documents.map((entry, index) => {
    const where = `Document ${index + 1} in that backup`;
    if (!isRecord(entry)) {
      throw new Error(`${where} is malformed (not an object).`);
    }
    if (typeof entry.title !== "string") {
      throw new Error(`${where} is malformed (missing title).`);
    }
    if (typeof entry.bodyJson !== "string" || entry.bodyJson === "") {
      throw new Error(`${where} ("${entry.title}") is malformed (missing body).`);
    }
    if (entry.bodyText !== undefined && typeof entry.bodyText !== "string") {
      throw new Error(`${where} ("${entry.title}") is malformed (bad bodyText).`);
    }
    if (entry.docType !== undefined && !isLibraryDocType(entry.docType)) {
      throw new Error(`${where} ("${entry.title}") is malformed (unknown document type).`);
    }
    if (entry.metadata !== undefined && !isRecord(entry.metadata)) {
      throw new Error(`${where} ("${entry.title}") is malformed (bad metadata).`);
    }
    const metadata: WiringMetadata = isRecord(entry.metadata)
      ? { ...(entry.metadata as WiringMetadata) }
      : {};
    const isPrivate = metadata.private === true;
    if (!isPrivate) {
      // Plain entries must carry a real VersoPad body; stray crypto
      // keys on a non-private entry are dropped, never trusted.
      delete metadata.crypto;
      delete metadata.private;
      let body: unknown;
      try {
        body = JSON.parse(entry.bodyJson);
      } catch {
        throw new Error(
          `${where} ("${entry.title}") is malformed (its body is not valid JSON).`,
        );
      }
      if (!isRecord(body) || body.type !== "doc" || !Array.isArray(body.content)) {
        throw new Error(
          `${where} ("${entry.title}") is malformed (its body is not a VersoPad document).`,
        );
      }
    }
    return {
      sourceId: typeof entry.id === "string" ? entry.id : "",
      title: entry.title.trim().slice(0, 500) || "Untitled import",
      bodyJson: entry.bodyJson,
      bodyText: typeof entry.bodyText === "string" ? entry.bodyText : "",
      docType: isLibraryDocType(entry.docType) ? entry.docType : "song",
      metadata,
      isPrivate,
    };
  });
}
