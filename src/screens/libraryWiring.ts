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
import type {
  BundleDocument,
  ImportPlan,
  ImportPlanEntry,
} from "../sync/bundle";
import type { SyncState } from "../sync/webdav";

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

export type LibraryView = "library" | "journal" | "inbox" | "sync";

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
    {
      view: "sync",
      title: "Go to backup & sync",
      keywords: ["backup", "sync", "webdav", "cloud", "export", "encrypted"],
    },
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

/* ------------------------------------------------------------------ */
/* Cloud sync UI logic (lane C1) — pure decisions behind SyncPanel.    */
/* Effects (bridge, crypto, network, localStorage) live in the panel;  */
/* everything here is deterministic and unit-tested.                   */
/* ------------------------------------------------------------------ */

/** Backup passphrase form validation (export + WebDAV upload). */
export function validateBackupPassphrase(
  passphrase: string,
  confirm?: string,
): string | null {
  if (passphrase.length === 0) {
    return "Enter a backup passphrase. It encrypts the whole backup — without it the backup can't be opened, and there is no recovery.";
  }
  if (confirm !== undefined && passphrase !== confirm) {
    return "The passphrases do not match. Nothing was exported.";
  }
  return null;
}

export type ConflictChoice = "keep-local" | "use-incoming";
export type OverrideChoice = "keep-local" | "use-incoming";

/** Safe defaults: every conflict keeps the local copy until chosen. */
export function defaultConflictChoices(
  plan: ImportPlan,
): Record<string, ConflictChoice> {
  const choices: Record<string, ConflictChoice> = {};
  for (const entry of plan.entries) {
    if (entry.classification === "conflict") choices[entry.id] = "keep-local";
  }
  return choices;
}

export function defaultOverrideChoices(
  plan: ImportPlan,
): Record<string, OverrideChoice> {
  const choices: Record<string, OverrideChoice> = {};
  for (const conflict of plan.overrideConflicts) {
    choices[conflict.word] = "keep-local";
  }
  return choices;
}

/** Ids the user may uncheck (new + changed); default all selected. */
export function defaultSelectedIds(plan: ImportPlan): Record<string, boolean> {
  const selected: Record<string, boolean> = {};
  for (const entry of plan.entries) {
    if (entry.classification === "new" || entry.classification === "changed") {
      selected[entry.id] = true;
    }
  }
  return selected;
}

export interface ApplyDecision {
  /** New plain documents to create (new bridge id, fields preserved). */
  create: BundleDocument[];
  /**
   * New private documents. Their ciphertext is AAD-bound to the
   * bundle id and the bridge cannot create a document with a chosen
   * id, so these need their own entry passphrase and the S5
   * importPrivate re-encryption path — never a raw ciphertext copy
   * under a new id (that would be unopenable).
   */
  createPrivate: BundleDocument[];
  /** Existing documents to replace as-stored under the same id. */
  replace: BundleDocument[];
  /** Conflicts/unchanged/deselected the apply must not touch. */
  keepLocalIds: string[];
  /** Local-only ids: reported, never auto-deleted. */
  localOnlyIds: string[];
  addSavedWords: string[];
  /** Overrides to write (new ones + conflicts chosen use-incoming). */
  applyOverrides: Record<string, string>;
  counts: {
    create: number;
    createPrivate: number;
    replace: number;
    keepLocal: number;
    unchanged: number;
    localOnly: number;
  };
}

function isPrivateBundleDocument(doc: BundleDocument): boolean {
  return doc.metadata?.private === true;
}

/**
 * Turn an ImportPlan + the user's choices into the exact apply set.
 * Rules: unchanged never writes; new/changed write only when
 * selected; conflicts write only on explicit use-incoming; unknown
 * or missing choices fall back to keep-local (never guess); local-
 * only documents are never deleted.
 */
export function decideApplyPlan(
  plan: ImportPlan,
  choices: {
    conflictChoices?: Record<string, ConflictChoice>;
    overrideChoices?: Record<string, OverrideChoice>;
    selectedIds?: Record<string, boolean>;
  } = {},
): ApplyDecision {
  const create: BundleDocument[] = [];
  const createPrivate: BundleDocument[] = [];
  const replace: BundleDocument[] = [];
  const keepLocalIds: string[] = [];
  let unchanged = 0;
  const selected = (entry: ImportPlanEntry): boolean =>
    choices.selectedIds?.[entry.id] !== false;
  for (const entry of plan.entries) {
    switch (entry.classification) {
      case "unchanged":
        unchanged += 1;
        keepLocalIds.push(entry.id);
        break;
      case "new":
        if (!selected(entry)) keepLocalIds.push(entry.id);
        else if (isPrivateBundleDocument(entry.incoming)) {
          createPrivate.push(entry.incoming);
        } else create.push(entry.incoming);
        break;
      case "changed":
        if (selected(entry)) replace.push(entry.incoming);
        else keepLocalIds.push(entry.id);
        break;
      case "conflict":
        if (choices.conflictChoices?.[entry.id] === "use-incoming") {
          replace.push(entry.incoming);
        } else keepLocalIds.push(entry.id);
        break;
    }
  }
  const applyOverrides: Record<string, string> = { ...plan.newOverrides };
  for (const conflict of plan.overrideConflicts) {
    if (choices.overrideChoices?.[conflict.word] === "use-incoming") {
      applyOverrides[conflict.word] = conflict.incoming;
    }
  }
  return {
    create,
    createPrivate,
    replace,
    keepLocalIds,
    localOnlyIds: [...plan.localOnlyIds],
    addSavedWords: [...plan.newSavedWords],
    applyOverrides,
    counts: {
      create: create.length,
      createPrivate: createPrivate.length,
      replace: replace.length,
      keepLocal: keepLocalIds.length,
      unchanged,
      localOnly: plan.localOnlyIds.length,
    },
  };
}

/** One-line plan summary for the import review header. */
export function summarizeImportPlan(plan: ImportPlan): string {
  const parts: string[] = [];
  const add = (count: number, label: string) => {
    if (count > 0) parts.push(`${count} ${label}`);
  };
  add(plan.counts.new, "new");
  add(plan.counts.changed, "changed (backup newer)");
  add(plan.counts.conflict, "conflict");
  add(plan.counts.unchanged, "unchanged");
  add(plan.localOnlyIds.length, "only on this device (kept)");
  add(plan.newSavedWords.length, "new saved words");
  add(
    Object.keys(plan.newOverrides).length + plan.overrideConflicts.length,
    "pronunciation overrides",
  );
  return parts.length > 0 ? parts.join(" · ") : "Nothing to import.";
}

/* ---------------- Persisted sync settings (no secrets) ------------- */

export const SYNC_SETTINGS_STORAGE_KEY = "versopad.sync.webdav.v1";
export const PROVIDER_CONFIG_STORAGE_KEY = "versopad.sync.providers.v1";

export interface SyncSettings {
  version: 1;
  deviceId: string;
  webdav: {
    baseUrl: string;
    username: string;
    remotePath: string;
  };
  /** S9 sync bookkeeping (etag/last-sync), or null before first sync. */
  state: SyncState | null;
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function parseStoredSyncState(value: unknown): SyncState | null {
  if (!isRecord(value)) return null;
  if (
    value.version !== 1 ||
    typeof value.deviceId !== "string" ||
    value.deviceId.length === 0 ||
    value.deviceId.length > 128 ||
    !(value.lastSyncAt === null ||
      (typeof value.lastSyncAt === "number" && Number.isFinite(value.lastSyncAt))) ||
    !(value.remoteEtag === null || typeof value.remoteEtag === "string") ||
    !(value.remoteLastModified === null ||
      typeof value.remoteLastModified === "string")
  ) {
    return null;
  }
  return {
    version: 1,
    deviceId: value.deviceId,
    lastSyncAt: value.lastSyncAt as number | null,
    remoteEtag: value.remoteEtag as string | null,
    remoteLastModified: value.remoteLastModified as string | null,
  };
}

/**
 * Parse persisted sync settings defensively. Anything malformed
 * falls back to empty settings (the panel then asks again) rather
 * than throwing. A `password` field, if some other build ever wrote
 * one, is deliberately dropped — passwords are session-only until
 * the Keystore lane lands and must never round-trip through storage.
 */
export function parseSyncSettings(
  raw: string | null,
  fallbackDeviceId: string,
): SyncSettings {
  const empty: SyncSettings = {
    version: 1,
    deviceId: fallbackDeviceId,
    webdav: { baseUrl: "", username: "", remotePath: "" },
    state: null,
  };
  if (!raw) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (!isRecord(parsed) || parsed.version !== 1) return empty;
  const webdav = isRecord(parsed.webdav) ? parsed.webdav : {};
  const deviceId = cleanString(parsed.deviceId, 128) || fallbackDeviceId;
  const state = parseStoredSyncState(parsed.state);
  return {
    version: 1,
    deviceId,
    webdav: {
      baseUrl: cleanString(webdav.baseUrl, 2048),
      username: cleanString(webdav.username, 512),
      remotePath: cleanString(webdav.remotePath, 1024),
    },
    // State bound to another device id is stale bookkeeping; drop it.
    state: state && state.deviceId === deviceId ? state : null,
  };
}

/** Serialize settings for localStorage. Contains no password, ever. */
export function serializeSyncSettings(settings: SyncSettings): string {
  return JSON.stringify({
    version: 1,
    deviceId: settings.deviceId,
    webdav: {
      baseUrl: settings.webdav.baseUrl,
      username: settings.webdav.username,
      remotePath: settings.webdav.remotePath,
    },
    state: settings.state,
  });
}

/* ---------------- Provider config (Drive/Dropbox/Firebase) --------- */

/**
 * Local provider config shape (docs/REGISTRATION-CLOUD.md): values
 * Jane registers himself, stored on-device only, never in source or
 * git. Client secrets / API keys are intentionally not part of the
 * persisted shape — a secret in localStorage would not be secret.
 */
export interface ProviderLocalConfig {
  googleDrive: { clientId: string; redirectUri: string };
  dropbox: { clientId: string; redirectUri: string };
  firebase: { storageBucket: string };
}

export const EMPTY_PROVIDER_CONFIG: ProviderLocalConfig = {
  googleDrive: { clientId: "", redirectUri: "" },
  dropbox: { clientId: "", redirectUri: "" },
  firebase: { storageBucket: "" },
};

export function parseProviderConfig(raw: string | null): ProviderLocalConfig {
  if (!raw) return structuredCloneSafe(EMPTY_PROVIDER_CONFIG);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return structuredCloneSafe(EMPTY_PROVIDER_CONFIG);
  }
  if (!isRecord(parsed)) return structuredCloneSafe(EMPTY_PROVIDER_CONFIG);
  const drive = isRecord(parsed.googleDrive) ? parsed.googleDrive : {};
  const dropbox = isRecord(parsed.dropbox) ? parsed.dropbox : {};
  const firebase = isRecord(parsed.firebase) ? parsed.firebase : {};
  return {
    googleDrive: {
      clientId: cleanString(drive.clientId, 512),
      redirectUri: cleanString(drive.redirectUri, 2048),
    },
    dropbox: {
      clientId: cleanString(dropbox.clientId, 512),
      redirectUri: cleanString(dropbox.redirectUri, 2048),
    },
    firebase: { storageBucket: cleanString(firebase.storageBucket, 512) },
  };
}

function structuredCloneSafe(config: ProviderLocalConfig): ProviderLocalConfig {
  return {
    googleDrive: { ...config.googleDrive },
    dropbox: { ...config.dropbox },
    firebase: { ...config.firebase },
  };
}

export function serializeProviderConfig(config: ProviderLocalConfig): string {
  return JSON.stringify(parseProviderConfig(JSON.stringify(config)));
}

export type ProviderId = "google-drive" | "dropbox" | "firebase" | "pocketbase";

export interface ProviderConfigStatus {
  id: ProviderId;
  displayName: string;
  /** True when every config field the adapter needs is present. */
  configured: boolean;
  missing: string[];
}

/** Which providers have complete local config (adapter status is the
 *  authority when the providers module loads; this is the fallback). */
export function providerConfigStatuses(
  config: ProviderLocalConfig,
): ProviderConfigStatus[] {
  const oauth = (
    id: ProviderId,
    displayName: string,
    value: { clientId: string; redirectUri: string },
    clientLabel: string,
  ): ProviderConfigStatus => {
    const missing: string[] = [];
    if (!value.clientId) missing.push(clientLabel);
    if (!value.redirectUri) missing.push("redirect URI");
    return { id, displayName, configured: missing.length === 0, missing };
  };
  return [
    oauth("google-drive", "Google Drive", config.googleDrive, "OAuth client ID"),
    oauth("dropbox", "Dropbox", config.dropbox, "app key"),
    {
      id: "firebase",
      displayName: "Firebase",
      configured: config.firebase.storageBucket.length > 0,
      missing: config.firebase.storageBucket ? [] : ["storage bucket"],
    },
  ];
}

/* ---------------- Provider sync state + Firebase auth (D1) --------- */

/**
 * Default redirect URIs (docs/REGISTRATION-CLOUD.md) — prefilled in
 * the config form so Jane only pastes his client ID / app key. The
 * saved config must still match the provider console exactly.
 */
export const DEFAULT_PROVIDER_REDIRECT_URIS = {
  googleDrive: "com.coldakoda.versopad://oauth/google",
  dropbox: "com.coldakoda.versopad://oauth/dropbox",
} as const;

export const PROVIDER_STATE_STORAGE_KEY = "versopad.sync.provider-state.v1";

/**
 * Per-provider sync bookkeeping (structural twin of the adapters'
 * ProviderSyncState; type-only shape here so this module never pulls
 * the code-split providers chunk into the main bundle). Persisted in
 * localStorage: version tokens/file ids only, never tokens/secrets.
 */
export interface ProviderSyncStateRecord {
  version: 1;
  providerId: ProviderId;
  deviceId: string;
  lastSyncAt: number | null;
  remoteVersionToken: string | null;
  remoteFileId: string | null;
}

export type ProviderSyncStates = Partial<
  Record<ProviderId, ProviderSyncStateRecord>
>;

function parseProviderSyncStateRecord(
  providerId: ProviderId,
  value: unknown,
): ProviderSyncStateRecord | null {
  if (!isRecord(value)) return null;
  if (
    value.version !== 1 ||
    value.providerId !== providerId ||
    typeof value.deviceId !== "string" ||
    value.deviceId.length === 0 ||
    value.deviceId.length > 128 ||
    !(
      value.lastSyncAt === null ||
      (typeof value.lastSyncAt === "number" &&
        Number.isFinite(value.lastSyncAt))
    ) ||
    !(
      value.remoteVersionToken === null ||
      (typeof value.remoteVersionToken === "string" &&
        value.remoteVersionToken.length <= 1024)
    ) ||
    !(
      value.remoteFileId === null ||
      (typeof value.remoteFileId === "string" &&
        value.remoteFileId.length <= 1024)
    )
  ) {
    return null;
  }
  return {
    version: 1,
    providerId,
    deviceId: value.deviceId,
    lastSyncAt: value.lastSyncAt as number | null,
    remoteVersionToken: value.remoteVersionToken as string | null,
    remoteFileId: value.remoteFileId as string | null,
  };
}

/** Defensive parse: damaged entries drop, never throw into the panel. */
export function parseProviderSyncStates(
  raw: string | null,
): ProviderSyncStates {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(parsed)) return {};
  const states: ProviderSyncStates = {};
  for (const id of ["google-drive", "dropbox", "firebase"] as ProviderId[]) {
    const record = parseProviderSyncStateRecord(id, parsed[id]);
    if (record) states[id] = record;
  }
  return states;
}

export function serializeProviderSyncStates(
  states: ProviderSyncStates,
): string {
  return JSON.stringify(parseProviderSyncStates(JSON.stringify(states)));
}

/** Fresh state for a provider that has never synced from this device. */
export function newProviderSyncState(
  providerId: ProviderId,
  deviceId: string,
): ProviderSyncStateRecord {
  return {
    version: 1,
    providerId,
    deviceId,
    lastSyncAt: null,
    remoteVersionToken: null,
    remoteFileId: null,
  };
}

/* Firebase email/password auth (Identity Toolkit REST, no SDK). The
 * session (ID token + refresh token + uid) lives in the Keystore
 * secure store via the bridge; these helpers only validate shapes and
 * build the per-user object path the Storage rules must match. */

export interface FirebaseSession {
  uid: string;
  email: string | null;
  idToken: string;
  refreshToken: string;
  /** Epoch ms when the ID token expires. */
  expiresAt: number;
}

export const FIREBASE_SESSION_SECURE_KEY = "firebase.session";

const FIREBASE_UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/** Per-user Storage object path; null for a malformed uid. */
export function firebaseObjectPath(uid: string): string | null {
  if (typeof uid !== "string" || !FIREBASE_UID_PATTERN.test(uid)) return null;
  return `users/${uid}/versopad-library.versopad-backup`;
}

function boundedString(value: unknown, maxLength: number): string | null {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength
    ? value
    : null;
}

/**
 * Parse an Identity Toolkit signInWithPassword/signUp response body.
 * Returns null on any malformed shape (caller shows a generic error;
 * provider error bodies are never echoed with credentials attached).
 */
export function parseFirebaseAuthResponse(
  bodyText: string,
  now: number = Date.now(),
): FirebaseSession | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const uid = boundedString(parsed.localId, 128);
  const idToken = boundedString(parsed.idToken, 8192);
  const refreshToken = boundedString(parsed.refreshToken, 8192);
  const expiresIn =
    typeof parsed.expiresIn === "string" && /^\d+$/.test(parsed.expiresIn)
      ? Number(parsed.expiresIn)
      : typeof parsed.expiresIn === "number" &&
          Number.isFinite(parsed.expiresIn)
        ? parsed.expiresIn
        : null;
  if (!uid || !FIREBASE_UID_PATTERN.test(uid) || !idToken || !refreshToken) {
    return null;
  }
  return {
    uid,
    email: boundedString(parsed.email, 512),
    idToken,
    refreshToken,
    expiresAt: now + (expiresIn !== null && expiresIn > 0 ? expiresIn : 3600) * 1000,
  };
}

/** Parse a securetoken refresh response, keeping uid/email/refresh. */
export function parseFirebaseRefreshResponse(
  bodyText: string,
  previous: FirebaseSession,
  now: number = Date.now(),
): FirebaseSession | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const idToken = boundedString(parsed.id_token, 8192);
  if (!idToken) return null;
  const expiresIn =
    typeof parsed.expires_in === "string" && /^\d+$/.test(parsed.expires_in)
      ? Number(parsed.expires_in)
      : null;
  return {
    uid: previous.uid,
    email: previous.email,
    idToken,
    refreshToken:
      boundedString(parsed.refresh_token, 8192) ?? previous.refreshToken,
    expiresAt: now + (expiresIn !== null && expiresIn > 0 ? expiresIn : 3600) * 1000,
  };
}

/** Validate a stored Firebase session; damage reads as signed out. */
export function parseStoredFirebaseSession(
  raw: string | null,
): FirebaseSession | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const uid = boundedString(parsed.uid, 128);
  const idToken = boundedString(parsed.idToken, 8192);
  const refreshToken = boundedString(parsed.refreshToken, 8192);
  if (
    !uid ||
    !FIREBASE_UID_PATTERN.test(uid) ||
    !idToken ||
    !refreshToken ||
    typeof parsed.expiresAt !== "number" ||
    !Number.isFinite(parsed.expiresAt)
  ) {
    return null;
  }
  return {
    uid,
    email: boundedString(parsed.email, 512),
    idToken,
    refreshToken,
    expiresAt: parsed.expiresAt,
  };
}

/* ---------------- Base64 for shareFile ----------------------------- */

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** UTF-8 text → canonical padded base64 (shareFile input shape). */
export function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += BASE64_ALPHABET[a >> 2];
    out += BASE64_ALPHABET[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? BASE64_ALPHABET[((b & 15) << 2) | (c >> 6)] : "=";
    out += i + 2 < bytes.length ? BASE64_ALPHABET[c & 63] : "=";
  }
  return out;
}

/** Base64 → UTF-8 text; throws on malformed input. */
export function base64ToText(base64: string): string {
  const clean = base64.replace(/\s+/g, "");
  if (clean.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(clean)) {
    throw new Error("Malformed base64 data.");
  }
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const values = [0, 1, 2, 3].map((offset) => {
      const ch = clean[i + offset];
      return ch === "=" ? 0 : BASE64_ALPHABET.indexOf(ch);
    });
    bytes.push((values[0] << 2) | (values[1] >> 4));
    if (clean[i + 2] !== "=") bytes.push(((values[1] & 15) << 4) | (values[2] >> 2));
    if (clean[i + 3] !== "=") bytes.push(((values[2] & 3) << 6) | values[3]);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** Human size for bundle/probe lines. */
export function formatByteSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return "unknown size";
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
