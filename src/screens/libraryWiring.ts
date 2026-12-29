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
  VersoDocument,
} from "../contract";
import {
  docTypeDefaults,
  moveToFolder,
  normalizeTag,
  normalizeTags,
  renameFolder,
  renameTag,
  setDocumentTags,
  type BinderDocument,
  type MetadataEdit,
} from "../board";
import type { JournalEntry, PrivatePlaintext } from "../journal";
// Direct module imports, never the ../screenplay barrel: the barrel
// re-exports ScreenplayView, which would pull the component (+ its CSS)
// into the library's initial graph (K4 leak). Fountain parsing and the
// Verso mapping are all the library needs.
import { parseFountain } from "../screenplay/fountain";
import { toVersoPadDocument } from "../screenplay/verso";
import {
  assertImportableText,
  bodyExceedsMaxDepth,
} from "../export";
import type { PaletteCommand } from "../components/CommandPalette";
import type { ReaderDocumentInput } from "../reader/model";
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
 * open:<id>, read:<id>, new:<docType>, new-private, view:<view>,
 * import, lock-all, settings, help. Private documents appear under
 * their stored title only, and their read command opens the reader's
 * locked state (see readerInputForLibraryDocument).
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
  commands.push({
    id: "settings",
    title: "Open settings",
    category: "Library",
    keywords: ["settings", "theme", "appearance", "font", "motion", "accessibility"],
  });
  commands.push({
    id: "help",
    title: "Open help",
    category: "Library",
    keywords: ["help", "guide", "welcome", "onboarding", "how"],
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
    if (!isPrivateSummary(doc)) {
      // Private documents are never duplicated from the library: their
      // ciphertext is bound to the document id, so a copy would be
      // unopenable. No command is offered rather than a fake one.
      commands.push({
        id: `duplicate:${doc.id}`,
        title: doc.title.trim() || "Untitled",
        category: "Duplicate",
        keywords: [doc.docType, label.toLowerCase(), "duplicate", "copy"],
        hint: label,
      });
    }
    commands.push({
      id: `read:${doc.id}`,
      title: doc.title.trim() || "Untitled",
      category: "Read",
      keywords: [doc.docType, label.toLowerCase(), "read", "reader"],
      hint: isPrivateSummary(doc) ? `${label} · Private · Locked` : label,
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

/**
 * .fountain text → screenplay document fields via the S4 mapping.
 * Malformed input (empty, binary, wrong encoding, oversize, or no
 * screenplay content at all) throws a user-readable error before any
 * document is created — the same gate every other import path uses.
 */
export function fountainImportDocument(
  name: string,
  text: string,
  idFactory: () => string,
): FountainImport {
  const clean = assertImportableText(name, text);
  if (clean.trim() === "") {
    throw new Error("That file is empty, so there is nothing to import.");
  }
  const script = parseFountain(clean);
  const hasContent = script.titlePage.length > 0 ||
    script.elements.some((element) => element.text.trim() !== "");
  if (!hasContent) {
    throw new Error(
      "That Fountain file contains no screenplay content VersoPad can import.",
    );
  }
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
  // Same size/binary/BOM gate as TXT/MD/Fountain: this path used to
  // bypass the import cap entirely (G6 audit).
  const clean = assertImportableText("That backup", text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(clean);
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
    if (isPrivate) {
      // A private entry is ciphertext + {private, crypto} and nothing
      // else. Validate the crypto shape now so a malformed entry
      // fails the whole import before anything is created, strip any
      // other stored metadata keys (folder/tags belong inside the
      // ciphertext), and never propagate a plaintext title/bodyText a
      // crafted backup might carry alongside the ciphertext.
      const crypto = metadata.crypto;
      const base64 = (value: unknown): value is string =>
        typeof value === "string" && value.length > 0 &&
        value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
      if (!isRecord(crypto) || !base64(crypto.salt) || !base64(crypto.iv) ||
          typeof crypto.iterations !== "number" ||
          !Number.isInteger(crypto.iterations) ||
          crypto.iterations < 1 || crypto.iterations > 2_000_000 ||
          !base64(entry.bodyJson)) {
        throw new Error(
          `${where} is malformed (private entry with damaged encryption data). Nothing was imported.`,
        );
      }
      return {
        sourceId: typeof entry.id === "string" ? entry.id : "",
        title: "Private entry",
        bodyJson: entry.bodyJson,
        bodyText: "",
        docType: isLibraryDocType(entry.docType) ? entry.docType : "journal",
        metadata: {
          private: true,
          crypto: {
            salt: crypto.salt,
            iv: crypto.iv,
            iterations: crypto.iterations,
          },
        },
        isPrivate: true,
      };
    }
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
      if (bodyExceedsMaxDepth(body)) {
        throw new Error(
          `${where} ("${entry.title}") is malformed (its body is nested too deeply to be a VersoPad document). Nothing was imported.`,
        );
      }
      if (metadata.tags !== undefined &&
          (!Array.isArray(metadata.tags) ||
           metadata.tags.some((tag) => typeof tag !== "string"))) {
        throw new Error(
          `${where} ("${entry.title}") is malformed (bad tags). Nothing was imported.`,
        );
      }
      if (metadata.folder !== undefined &&
          typeof metadata.folder !== "string") {
        throw new Error(
          `${where} ("${entry.title}") is malformed (bad folder). Nothing was imported.`,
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

/* ------------------------------------------------------------------ */
/* Full-text library search (G6)                                       */
/*                                                                     */
/* Uniform across every docType. Privacy rule, enforced here at index */
/* build time so no caller can break it: a private document's body,   */
/* folder, and tags are NEVER indexed — even if a caller passes a     */
/* bodyText for one, and even while it is unlocked in the session.    */
/* Private entries match only their stored generic title and type     */
/* label, and never produce a snippet. Unlocking stays a JournalHome  */
/* / canvas act; library search is not a decryption surface.          */
/* ------------------------------------------------------------------ */

/** Body characters indexed per document (titles/metadata uncapped). */
export const SEARCH_BODY_CHAR_CAP = 200_000;

export interface LibrarySearchInput {
  id: string;
  title: string;
  docType: DocumentType;
  updatedAt: number;
  metadata: WiringMetadata;
  /**
   * Plain body text when the caller has loaded it; null/undefined =
   * not loaded yet (title/metadata still searchable). Ignored for
   * private documents by construction.
   */
  bodyText?: string | null;
}

interface LibrarySearchEntry {
  id: string;
  docType: DocumentType;
  updatedAt: number;
  isPrivate: boolean;
  titleFold: string;
  metaFold: string;
  bodyFold: string | null;
  bodyText: string | null;
}

export interface LibrarySearchIndex {
  entries: LibrarySearchEntry[];
  /** Documents whose body is indexed (private bodies never count). */
  indexedBodies: number;
}

export interface LibrarySearchSnippet {
  text: string;
  /** Highlight range within `text` (start inclusive, end exclusive). */
  highlightStart: number;
  highlightEnd: number;
}

export interface LibrarySearchResult {
  id: string;
  score: number;
  isPrivate: boolean;
  matchedTitle: boolean;
  matchedBody: boolean;
  matchedMeta: boolean;
  /** Body context for plain documents; always null for private. */
  snippet: LibrarySearchSnippet | null;
}

/**
 * Case/diacritic folding for search: "Café" and "cafe" match each
 * other. NFKD + combining-mark strip; length is preserved for the
 * common Latin cases, which keeps snippet offsets honest.
 */
export function foldSearchText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function buildLibrarySearchIndex(
  documents: readonly LibrarySearchInput[],
): LibrarySearchIndex {
  let indexedBodies = 0;
  const entries = documents.map((doc) => {
    const priv = isPrivateSummary(doc);
    const typeLabel = docTypeDefaults(doc.docType).label;
    const metaParts = priv
      ? [typeLabel]
      : [
          typeLabel,
          doc.docType,
          typeof doc.metadata.folder === "string" ? doc.metadata.folder : "",
          ...(Array.isArray(doc.metadata.tags) ? doc.metadata.tags : []),
        ];
    const bodyText = !priv && typeof doc.bodyText === "string"
      ? doc.bodyText.slice(0, SEARCH_BODY_CHAR_CAP)
      : null;
    if (bodyText !== null) indexedBodies += 1;
    return {
      id: doc.id,
      docType: doc.docType,
      updatedAt: doc.updatedAt,
      isPrivate: priv,
      titleFold: foldSearchText(doc.title),
      metaFold: foldSearchText(metaParts.join(" ")),
      bodyFold: bodyText === null ? null : foldSearchText(bodyText),
      bodyText,
    };
  });
  return { entries, indexedBodies };
}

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

function makeSnippet(
  bodyText: string,
  terms: readonly string[],
): LibrarySearchSnippet | null {
  const collapsed = bodyText.replace(/\s+/g, " ").trim();
  if (collapsed === "") return null;
  const folded = foldSearchText(collapsed);
  let matchAt = -1;
  let matchTerm = "";
  for (const term of terms) {
    const at = folded.indexOf(term);
    if (at !== -1 && (matchAt === -1 || at < matchAt)) {
      matchAt = at;
      matchTerm = term;
    }
  }
  if (matchAt === -1) return null;
  const WINDOW = 160;
  let start = Math.max(0, matchAt - 56);
  let end = Math.min(collapsed.length, start + WINDOW);
  if (end - start < WINDOW) start = Math.max(0, end - WINDOW);
  // Trim to word boundaries where possible.
  if (start > 0) {
    const space = collapsed.indexOf(" ", start);
    if (space !== -1 && space < matchAt) start = space + 1;
  }
  if (end < collapsed.length) {
    const space = collapsed.lastIndexOf(" ", end);
    if (space > matchAt + matchTerm.length) end = space;
  }
  const prefix = start > 0 ? "…" : "";
  const suffix = end < collapsed.length ? "…" : "";
  const text = prefix + collapsed.slice(start, end) + suffix;
  const highlightStart = prefix.length + (matchAt - start);
  return {
    text,
    highlightStart,
    highlightEnd: Math.min(
      text.length - suffix.length,
      highlightStart + matchTerm.length,
    ),
  };
}

/**
 * Ranked AND search over titles, folder/tags/type, and bodies.
 * Ranking: exact title phrase > title terms (word-prefix bonus) >
 * body phrase > body term frequency (capped) > metadata terms;
 * ties break by most recently updated, then id for determinism.
 * Every query term must match somewhere for a document to appear.
 */
export function searchLibrary(
  index: LibrarySearchIndex,
  query: string,
  limit = 50,
): LibrarySearchResult[] {
  const phrase = foldSearchText(query).replace(/\s+/g, " ").trim();
  if (phrase === "") return [];
  const terms = [...new Set(
    phrase.split(/[^\p{L}\p{N}'-]+/u).filter((term) => term !== ""),
  )].slice(0, 8);
  if (terms.length === 0) return [];

  const results: LibrarySearchResult[] = [];
  for (const entry of index.entries) {
    let score = 0;
    let matchedTitle = false;
    let matchedBody = false;
    let matchedMeta = false;
    let allTermsMatched = true;
    for (const term of terms) {
      const inTitle = entry.titleFold.includes(term);
      const inMeta = entry.metaFold.includes(term);
      const bodyHits = entry.bodyFold === null
        ? 0
        : countOccurrences(entry.bodyFold, term, 10);
      if (!inTitle && !inMeta && bodyHits === 0) {
        allTermsMatched = false;
        break;
      }
      if (inTitle) {
        matchedTitle = true;
        score += 25;
        const wordPrefix = entry.titleFold
          .split(/[^\p{L}\p{N}'-]+/u)
          .some((word) => word.startsWith(term));
        if (wordPrefix) score += 10;
      }
      if (inMeta) {
        matchedMeta = true;
        score += 8;
      }
      if (bodyHits > 0) {
        matchedBody = true;
        score += bodyHits * 2;
      }
    }
    if (!allTermsMatched) continue;
    if (terms.length > 1 || phrase.length > 2) {
      if (entry.titleFold.includes(phrase)) score += 100;
      if (entry.titleFold.startsWith(phrase)) score += 40;
      if (entry.bodyFold !== null && entry.bodyFold.includes(phrase)) {
        score += 30;
        matchedBody = true;
      }
    }
    results.push({
      id: entry.id,
      score,
      isPrivate: entry.isPrivate,
      matchedTitle,
      matchedBody,
      matchedMeta,
      snippet: !entry.isPrivate && matchedBody && entry.bodyText !== null
        ? makeSnippet(entry.bodyText, terms)
        : null,
    });
  }
  const updatedAtById = new Map(
    index.entries.map((entry) => [entry.id, entry.updatedAt]),
  );
  results.sort((a, b) =>
    b.score - a.score ||
    (updatedAtById.get(b.id) ?? 0) - (updatedAtById.get(a.id) ?? 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return results.slice(0, Math.max(0, limit));
}

/* ------------------------------------------------------------------ */
/* Shell wiring: settings/help/reader/inbox (lane IA, gaps G-S1,        */
/* G-Pr2, G-T1). Pure decisions; LibraryScreen/App perform effects.    */
/* ------------------------------------------------------------------ */

/**
 * G-Pr2: ideas are plaintext local storage, outside any private
 * entry's encryption. The library inbox always shows this — the
 * capture surface itself is plaintext whether or not a private
 * document exists yet, so the warning is not conditional on one.
 */
export const LIBRARY_INBOX_PRIVATE_WARNING =
  "Ideas are stored as plain text on this device, outside any " +
  "private entry's encryption. Anything captured or pasted here " +
  "stays readable in the inbox.";

/** How the Help sheet is showing: first-run welcome or reopened help. */
export type LibraryHelpMode = "first-run" | "help";

/**
 * First-run onboarding shows once, on library mount, only while the
 * dismissal has never been recorded. It is a dismissible sheet, never
 * a gate: closing it (any route) records the dismissal and writing is
 * never blocked behind it.
 */
export function helpModeOnMount(
  onboardingDismissed: boolean,
): LibraryHelpMode | null {
  return onboardingDismissed ? null : "first-run";
}

/**
 * Leaving the first-run sheet — closing it or jumping to Settings
 * from it — records the dismissal so it never nags. Reopened help
 * changes nothing.
 */
export function shouldPersistOnboardingDismissal(
  mode: LibraryHelpMode | null,
): boolean {
  return mode === "first-run";
}

export interface LibraryOverlayState {
  readerOpen: boolean;
  settingsOpen: boolean;
  helpOpen: boolean;
  paletteOpen: boolean;
  /** Bulk-select mode (J4); optional for older callers. */
  selectModeOpen?: boolean;
  /** Compile export sheet (I5); optional for older callers. */
  compileOpen?: boolean;
}

export type LibraryBackAction =
  | "close-reader"
  | "close-settings"
  | "close-help"
  | "close-palette"
  | "close-compile"
  | "close-select";

/**
 * Android hardware back in the library: the topmost overlay closes
 * first and the app exits only when nothing is open (null). Reader
 * outranks the sheets in this decision even though sheets paint above
 * it — the two never co-open from the library, and if they ever did,
 * exiting the full-screen reader is the safer first step.
 */
export function libraryBackAction(
  state: LibraryOverlayState,
): LibraryBackAction | null {
  if (state.readerOpen) return "close-reader";
  if (state.settingsOpen) return "close-settings";
  if (state.helpOpen) return "close-help";
  if (state.paletteOpen) return "close-palette";
  // The compile sheet sits over bulk-select; back closes the sheet
  // first and leaves the selection intact underneath.
  if (state.compileOpen) return "close-compile";
  if (state.selectModeOpen) return "close-select";
  return null;
}

/**
 * Reader input for a library document, with the private contract
 * enforced here so no caller can break it:
 *
 * - Private (summary or freshly loaded): locked input only. No stored
 *   bodyJson/bodyText is passed, no crypto metadata is passed, and no
 *   unlockedContent is fabricated — unlocked plaintext is not
 *   available in library context, so the reader shows its locked
 *   state honestly and never touches ciphertext.
 * - Plain: the freshly loaded stored fields are the readable body.
 *   Returns null when the body has not been loaded yet (caller loads
 *   first) or when the loaded document is not the requested one.
 */
export function readerInputForLibraryDocument(
  summary: LibraryDocumentSummary,
  loaded: LibraryStoredDocument | null,
): ReaderDocumentInput | null {
  if (isPrivateSummary(summary) || (loaded && isPrivateSummary(loaded))) {
    return {
      id: summary.id,
      // Stored title is the generic "Private entry"; the locked
      // reader replaces it with its own generic title regardless.
      title: summary.title,
      docType: summary.docType,
      metadata: { private: true },
      unlockedContent: null,
    };
  }
  if (!loaded || loaded.id !== summary.id) return null;
  return {
    id: loaded.id,
    title: loaded.title,
    docType: loaded.docType,
    metadata: loaded.metadata,
    bodyJson: loaded.bodyJson,
    bodyText: loaded.bodyText,
  };
}

/**
 * G10 adoption for the library grid: the shared card-stagger utility
 * (.vp-anim-card-in, reduced-motion gated in global.css) keys off
 * --vp-i, and the identity spine keys off --vp-spine. The wrapper
 * carries both; the card inside keeps its own layout.
 */
export function libraryCardStyle(
  docType: DocumentType,
  index: number,
): Record<string, string | number> {
  const i = Number.isFinite(index)
    ? Math.min(12, Math.max(0, Math.trunc(index)))
    : 0;
  return { "--vp-i": i, "--vp-spine": DOC_TYPE_SPINE[docType] };
}

/* ------------------------------------------------------------------ */
/* J4 tools depth: sort + pinned (persisted), bulk select, duplicate. */
/* Pure decisions; LibraryScreen performs bridge/share effects.       */
/* Privacy rules, enforced here so no caller can break them:          */
/* - Pinning persists document ids only — never titles or content.    */
/* - Bulk tag never writes plaintext metadata onto a private doc.     */
/* - Bulk export carries a private doc as ciphertext + {private,     */
/*   crypto} only (the re-importable backup shape), generic title,    */
/*   empty bodyText — even if the loaded row carried stray fields.    */
/* - Duplicate refuses private docs: ciphertext is AAD-bound to the   */
/*   document id, so a copied row would be unopenable.                */
/* ------------------------------------------------------------------ */

export type LibrarySort = "recent" | "title-asc" | "title-desc" | "words" | "type";

export const LIBRARY_SORT_OPTIONS: readonly { sort: LibrarySort; label: string }[] = [
  { sort: "recent", label: "Recently edited" },
  { sort: "title-asc", label: "Title A–Z" },
  { sort: "title-desc", label: "Title Z–A" },
  { sort: "words", label: "Most words" },
  { sort: "type", label: "Document type" },
];

export const LIBRARY_VIEW_PREFS_STORAGE_KEY = "versopad.library.view.v1";
const MAX_PINNED_IDS = 500;

export interface LibraryViewPrefs {
  sort: LibrarySort;
  pinnedIds: string[];
}

export const DEFAULT_LIBRARY_VIEW_PREFS: LibraryViewPrefs = {
  sort: "recent",
  pinnedIds: [],
};

function sanitizePinnedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || item.length === 0 || item.length > 256) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= MAX_PINNED_IDS) break;
  }
  return out;
}

/** Defensive parse: damage reads as defaults, never throws. */
export function parseLibraryViewPrefs(raw: string | null): LibraryViewPrefs {
  if (!raw) return { ...DEFAULT_LIBRARY_VIEW_PREFS, pinnedIds: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_LIBRARY_VIEW_PREFS, pinnedIds: [] };
  }
  if (!isRecord(parsed) || parsed.version !== 1) {
    return { ...DEFAULT_LIBRARY_VIEW_PREFS, pinnedIds: [] };
  }
  const sort = LIBRARY_SORT_OPTIONS.some((o) => o.sort === parsed.sort)
    ? (parsed.sort as LibrarySort)
    : "recent";
  return { sort, pinnedIds: sanitizePinnedIds(parsed.pinnedIds) };
}

export function serializeLibraryViewPrefs(prefs: LibraryViewPrefs): string {
  return JSON.stringify({
    version: 1,
    sort: LIBRARY_SORT_OPTIONS.some((o) => o.sort === prefs.sort)
      ? prefs.sort
      : "recent",
    pinnedIds: sanitizePinnedIds(prefs.pinnedIds),
  });
}

export function togglePinned(pinnedIds: readonly string[], id: string): string[] {
  return pinnedIds.includes(id)
    ? pinnedIds.filter((pinned) => pinned !== id)
    : sanitizePinnedIds([...pinnedIds, id]);
}

/** Drop pins for documents that no longer exist (after a real load). */
export function prunePinned(
  pinnedIds: readonly string[],
  documents: readonly { id: string }[],
): string[] {
  const existing = new Set(documents.map((doc) => doc.id));
  return pinnedIds.filter((id) => existing.has(id));
}

function compareBySort(
  a: LibraryDocumentSummary,
  b: LibraryDocumentSummary,
  sort: LibrarySort,
): number {
  const byRecent = b.updatedAt - a.updatedAt;
  const byId = a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  switch (sort) {
    case "title-asc":
    case "title-desc": {
      const titleA = foldSearchText(a.title.trim() || "Untitled");
      const titleB = foldSearchText(b.title.trim() || "Untitled");
      const byTitle = titleA < titleB ? -1 : titleA > titleB ? 1 : 0;
      return (sort === "title-asc" ? byTitle : -byTitle) || byRecent || byId;
    }
    case "words": {
      // A private summary's wordCount is never trusted for ordering.
      const wordsA = isPrivateSummary(a) ? 0 : Math.max(0, a.wordCount || 0);
      const wordsB = isPrivateSummary(b) ? 0 : Math.max(0, b.wordCount || 0);
      return wordsB - wordsA || byRecent || byId;
    }
    case "type": {
      const byType =
        DOC_TYPE_ORDER.indexOf(a.docType) - DOC_TYPE_ORDER.indexOf(b.docType);
      return byType || byRecent || byId;
    }
    case "recent":
      return byRecent || byId;
  }
}

/**
 * Display order for the (non-search) grid: pinned documents first,
 * the chosen sort within each group. Search keeps relevance ranking
 * and does not use this. Input is never mutated.
 */
export function sortLibraryDocuments(
  documents: readonly LibraryDocumentSummary[],
  sort: LibrarySort,
  pinnedIds: readonly string[],
): LibraryDocumentSummary[] {
  const pinned = new Set(pinnedIds);
  return [...documents].sort((a, b) => {
    const pinDelta = Number(pinned.has(b.id)) - Number(pinned.has(a.id));
    return pinDelta || compareBySort(a, b, sort);
  });
}

/* ---------------- Bulk select ---------------- */

export function toggleSelection(
  selected: ReadonlySet<string>,
  id: string,
): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function selectAllVisible(
  selected: ReadonlySet<string>,
  visibleIds: readonly string[],
): Set<string> {
  return new Set([...selected, ...visibleIds]);
}

/** Selection only ever holds ids that still exist. */
export function pruneSelection(
  selected: ReadonlySet<string>,
  documents: readonly { id: string }[],
): Set<string> {
  const existing = new Set(documents.map((doc) => doc.id));
  return new Set([...selected].filter((id) => existing.has(id)));
}

/** Bridge metadata cap (mirrors MAX_TAGS in bridge/Kotlin). */
export const LIBRARY_MAX_TAGS = 50;

export interface BulkTagPlan {
  /** Normalized tag, or null when the input has no usable tag. */
  tag: string | null;
  tagIds: string[];
  alreadyTaggedIds: string[];
  /** At the tag cap; left untouched rather than failing the batch. */
  fullIds: string[];
  skippedPrivateIds: string[];
}

export function planBulkTag(
  documents: readonly LibraryDocumentSummary[],
  selectedIds: ReadonlySet<string>,
  rawTag: string,
): BulkTagPlan {
  // Control characters would be rejected by the bridge; fold to space.
  const tag = normalizeTag(rawTag.replace(/[\u0000-\u001f\u007f]/g, " "));
  const plan: BulkTagPlan = {
    tag,
    tagIds: [],
    alreadyTaggedIds: [],
    fullIds: [],
    skippedPrivateIds: [],
  };
  if (!tag) return plan;
  for (const doc of documents) {
    if (!selectedIds.has(doc.id)) continue;
    if (isPrivateSummary(doc)) {
      plan.skippedPrivateIds.push(doc.id);
      continue;
    }
    const existing = normalizeTags(doc.metadata.tags ?? []);
    if (existing.includes(tag)) plan.alreadyTaggedIds.push(doc.id);
    else if (existing.length >= LIBRARY_MAX_TAGS) plan.fullIds.push(doc.id);
    else plan.tagIds.push(doc.id);
  }
  return plan;
}

/**
 * Save payload adding one tag to a freshly loaded plain document.
 * Null for private (never plaintext organization metadata), already
 * tagged, or at-cap — the caller counts it as skipped, not failed.
 */
export function bulkTagSavePayload(
  loaded: LibraryStoredDocument,
  tag: string,
): MetadataSavePayload | null {
  if (isPrivateSummary(loaded)) return null;
  const existing = normalizeTags(loaded.metadata.tags ?? []);
  if (existing.includes(tag) || existing.length >= LIBRARY_MAX_TAGS) return null;
  return {
    id: loaded.id,
    title: loaded.title,
    bodyJson: loaded.bodyJson,
    bodyText: loaded.bodyText,
    metadata: { ...loaded.metadata, tags: normalizeTags([...existing, tag]) },
  };
}

export interface BulkExportSource extends LibraryStoredDocument {
  createdAt: number;
  updatedAt: number;
}

/**
 * Entries for serializeJsonBackup. Plain documents pass through;
 * private documents are reduced to the stored ciphertext shape
 * (generic title, empty bodyText, {private, crypto} only) so the
 * export re-imports through the passphrase path and can never carry
 * stray plaintext fields a crafted row might hold.
 */
export function bulkExportEntries(
  loaded: readonly BulkExportSource[],
): VersoDocument[] {
  return loaded.map((doc) => {
    if (isPrivateSummary(doc)) {
      const crypto = doc.metadata.crypto;
      return {
        schemaVersion: 1 as const,
        id: doc.id,
        title: "Private entry",
        bodyJson: doc.bodyJson,
        bodyText: "",
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        docType: doc.docType,
        metadata: {
          private: true,
          ...(crypto ? { crypto: { ...crypto } } : {}),
        },
      };
    }
    const metadata: WiringMetadata = { ...doc.metadata };
    delete metadata.private;
    delete metadata.crypto;
    return {
      schemaVersion: 1 as const,
      id: doc.id,
      title: doc.title,
      bodyJson: doc.bodyJson,
      bodyText: doc.bodyText,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      docType: doc.docType,
      metadata,
    };
  });
}

export interface BulkDeletePlan {
  ids: string[];
  privateCount: number;
  plainCount: number;
}

export function planBulkDelete(
  documents: readonly LibraryDocumentSummary[],
  selectedIds: ReadonlySet<string>,
): BulkDeletePlan {
  const ids: string[] = [];
  let privateCount = 0;
  for (const doc of documents) {
    if (!selectedIds.has(doc.id)) continue;
    ids.push(doc.id);
    if (isPrivateSummary(doc)) privateCount += 1;
  }
  return { ids, privateCount, plainCount: ids.length - privateCount };
}

/* ---------------- Duplicate ---------------- */

const MAX_DUPLICATE_TITLE = 500;

/** "Alpha" -> "Alpha copy" -> "Alpha copy 2" …, case-insensitive. */
export function duplicateTitle(
  title: string,
  existingTitles: readonly string[],
): string {
  const base = title.trim() || "Untitled";
  const taken = new Set(existingTitles.map((t) => foldSearchText(t.trim())));
  for (let n = 1; ; n += 1) {
    const suffix = n === 1 ? " copy" : ` copy ${n}`;
    const candidate =
      base.slice(0, MAX_DUPLICATE_TITLE - suffix.length).trimEnd() + suffix;
    if (!taken.has(foldSearchText(candidate))) return candidate;
  }
}

export interface DuplicatePlan {
  title: string;
  docType: DocumentType;
  metadata: WiringMetadata;
  bodyJson: string;
  bodyText: string;
}

/**
 * Duplicate fields from a freshly loaded document, or null for a
 * private document (ciphertext is id-bound; see section header).
 * Metadata is copied wholesale minus any private/crypto keys, so
 * folder/tags/bpm/goal/extension keys carry over.
 */
export function planDuplicate(
  loaded: LibraryStoredDocument,
  existingTitles: readonly string[],
): DuplicatePlan | null {
  if (isPrivateSummary(loaded)) return null;
  const metadata: WiringMetadata = { ...loaded.metadata };
  delete metadata.private;
  delete metadata.crypto;
  return {
    title: duplicateTitle(loaded.title, existingTitles),
    docType: loaded.docType,
    metadata,
    bodyJson: loaded.bodyJson,
    bodyText: loaded.bodyText,
  };
}

/* ------------------------------------------------------------------ */
/* Phone/tablet/foldable fit + library identity (G6)                   */
/*                                                                     */
/* One layout system for every Android form factor, driven by window  */
/* width (split-screen and foldable posture change the window, and    */
/* media queries follow it):                                          */
/*   compact  < 600px   320x568, 360x640, 412x915 portrait,           */
/*                      640x360 / 915x412 landscape (short-height      */
/*                      rules also apply) — 1 column                   */
/*   medium   600-839   600x960 small tablet, foldable unfolded,      */
/*                      800x1280 tablet portrait — 2 columns          */
/*   expanded >= 840    tablet landscape, desktop-class windows,     */
/*                      915x412 phone landscape — 3 columns           */
/* Breakpoints match the shared responsive contract (src/responsive.ts*/
/* lane G12: compact <600, medium <840, expanded >=840, short <=500).  */
/* Column counts are capped at 3 here (task direction) so search      */
/* snippets stay readable; G12's auto-fill contract would go wider.   */
/* The CSS below is the implementation; libraryViewportClass /        */
/* libraryGridColumns mirror its breakpoints for tests and logic.     */
/* ------------------------------------------------------------------ */

export type LibraryViewportClass = "compact" | "medium" | "expanded";

export function libraryViewportClass(widthPx: number): LibraryViewportClass {
  if (!Number.isFinite(widthPx) || widthPx < 600) return "compact";
  if (widthPx < 840) return "medium";
  return "expanded";
}

export function libraryGridColumns(widthPx: number): 1 | 2 | 3 {
  const viewportClass = libraryViewportClass(widthPx);
  return viewportClass === "compact" ? 1 : viewportClass === "medium" ? 2 : 3;
}

/** Card entrance stagger: capped so long lists never feel slow. */
export function cardEntranceDelayMs(index: number): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  return Math.min(Math.trunc(index), 11) * 35;
}

/**
 * Type spine colors: the section-spine token family, one hue per
 * docType, uniform across the library (graphite/amber identity).
 */
export const DOC_TYPE_SPINE: Record<DocumentType, string> = {
  song: "var(--vp-section-verse, #e8b34b)",
  novel: "var(--vp-section-bridge, #7bb8e8)",
  poem: "var(--vp-section-chorus, #e88bb0)",
  screenplay: "var(--vp-section-outro, #b49ae0)",
  journal: "var(--vp-section-notes, #9ba1b1)",
  general: "var(--vp-section-adlibs, #e89a5b)",
};

/**
 * Scoped library CSS (rendered by LibraryScreen in a <style> tag;
 * global.css is another lane's file). Transform/opacity motion only,
 * reduced-motion respected via both the OS media query and the
 * in-app html[data-vp-motion="reduced"] switch, touch targets
 * >= 44px, safe-area insets on the floating action bar, rem-based
 * type so Android font-scale settings grow text without clipping
 * (cards wrap/ellipsis instead of overflowing).
 */
export const LIBRARY_RESPONSIVE_CSS = `
.vp-g6-header{display:flex;align-items:center;gap:12px;min-width:0}
.vp-g6-header__titles{flex:1 1 auto;min-width:0}
.vp-g6-header__titles .vp-library__tagline,.vp-g6-header__titles .vp-library__wordmark{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vp-g6-search input::-webkit-search-cancel-button{display:none}
.vp-g6-header__actions{display:flex;align-items:center;gap:8px;flex:0 0 auto;margin-left:auto}
.vp-g6-count{color:var(--vp-color-faint,#868da3);font-size:.82rem;white-space:nowrap}
.vp-g6-icon-action{width:44px;height:44px;min-width:44px;border-radius:999px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.vp-g6-icon-action:active{color:var(--vp-color-accent,#e8b34b);border-color:var(--vp-color-accent,#e8b34b)}
@media (max-width:380px){.vp-g6-count{display:none}}
.vp-g6-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;padding:2px 0 4px;margin:0 -2px}
.vp-g6-tabs::-webkit-scrollbar{display:none}
.vp-g6-tab{flex:0 0 auto;scroll-snap-align:start;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:8px 16px;border-radius:999px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);font:inherit;font-size:.9rem;cursor:pointer;white-space:nowrap}
.vp-g6-tab[aria-pressed="true"]{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));border-color:var(--vp-color-accent,#e8b34b);color:var(--vp-color-accent,#e8b34b);font-weight:600}
.vp-g6-search{position:relative;display:flex;align-items:center}
.vp-g6-search__icon{position:absolute;left:14px;display:flex;color:var(--vp-color-faint,#868da3);pointer-events:none}
.vp-g6-search input{width:100%;min-width:0;min-height:48px;padding:0 48px 0 44px;border-radius:14px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-text,#eceef4);font:inherit;font-size:1rem}
.vp-g6-search input:focus{outline:none;border-color:var(--vp-color-accent,#e8b34b);box-shadow:0 0 0 2px var(--vp-color-accent-soft,rgba(232,179,75,.14))}
.vp-g6-search__clear{position:absolute;right:2px;width:44px;height:44px;min-width:44px;border:none;background:transparent;color:var(--vp-color-muted,#9ba1b1);font-size:1.15rem;cursor:pointer;border-radius:999px;display:inline-flex;align-items:center;justify-content:center}
.vp-g6-search-status{margin:0;font-size:.85rem;color:var(--vp-color-muted,#9ba1b1);overflow-wrap:anywhere}
.vp-g6-actionbar{display:flex;gap:12px;padding:10px;border:1px solid var(--vp-color-border,#2b2e38);border-radius:20px;background:var(--vp-color-surface-overlay,#262933);box-shadow:0 12px 32px var(--vp-color-shadow,rgba(0,0,0,.45))}
.vp-g6-actionbar .vp-create-btn{flex:1 1 auto;min-width:0}
.vp-g6-actionbar .vp-import-btn{flex:0 0 auto}
@media (min-height:501px){
.vp-g6-actionbar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom,0px));width:min(728px,calc(100% - 32px));z-index:20;animation:vp-g6-bar-in 340ms cubic-bezier(.2,.7,.3,1) backwards}
.vp-g6-actionbar-spacer{height:76px}
}
@media (min-width:840px) and (min-height:501px){
.vp-g6-actionbar{width:min(1088px,calc(100% - 32px))}
}
@keyframes vp-g6-bar-in{from{opacity:0;transform:translate(-50%,14px)}to{opacity:1;transform:translate(-50%,0)}}
.vp-g6-doc-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;list-style:none;margin:0;padding:0}
@media (min-width:600px){
.vp-g6-doc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.vp-g6-inner{max-width:860px}
}
@media (min-width:840px){
.vp-g6-doc-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.vp-g6-inner{max-width:1120px}
}
@keyframes vp-g6-card-in{from{opacity:0;transform:translateY(10px) scale(.99)}to{opacity:1;transform:none}}
.vp-g6-card{position:relative;box-shadow:0 2px 10px var(--vp-color-shadow,rgba(0,0,0,.45));animation:vp-g6-card-in 320ms cubic-bezier(.2,.7,.3,1) backwards;transition:transform 140ms ease,border-color 140ms ease}
.vp-g6-card:active{transform:scale(.995)}
.vp-g6-spine{position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--vp-g6-spine,var(--vp-color-accent,#e8b34b));border-radius:16px 0 0 16px;pointer-events:none}
.vp-g6-type-mark{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:18px;padding:0 4px;border-radius:5px;font-size:.68rem;font-weight:700;color:var(--vp-g6-spine,var(--vp-color-accent,#e8b34b));border:1px solid var(--vp-g6-spine,var(--vp-color-accent,#e8b34b))}
.vp-g6-snippet{display:block;margin-top:5px;color:var(--vp-color-muted,#9ba1b1);font-size:.82rem;line-height:1.4;overflow-wrap:anywhere}
.vp-g6-snippet mark{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));color:var(--vp-color-accent-strong,#f2c66d);border-radius:3px;padding:0 1px}
@media (orientation:landscape) and (max-height:500px){
.vp-g6-header .vp-library__wordmark{font-size:1.25rem}
.vp-g6-header .vp-library__tagline{display:none}
.vp-g6-actionbar{padding:8px}
.vp-g6-actionbar .vp-create-btn,.vp-g6-actionbar .vp-import-btn{min-height:48px}
}
@media (prefers-reduced-motion:reduce){
.vp-g6-card,.vp-g6-actionbar{animation:none!important;transition:none!important}
.vp-g6-card:active{transform:none}
}
html[data-vp-motion="reduced"] .vp-g6-card,
html[data-vp-motion="reduced"] .vp-g6-actionbar{animation:none!important;transition:none!important}
.vp-ia-card-wrap{display:flex;flex-direction:column;gap:6px;min-width:0;list-style:none}
.vp-ia-card-wrap .vp-g6-card{flex:1 1 auto;animation:none}
.vp-ia-card-wrap .vp-g6-spine{background:linear-gradient(180deg,var(--vp-spine,var(--vp-color-accent,#e8b34b)),color-mix(in srgb,var(--vp-spine,var(--vp-color-accent,#e8b34b)) 45%,transparent))}
.vp-ia-card-wrap .vp-g6-type-mark{color:var(--vp-spine,var(--vp-color-accent,#e8b34b));border-color:var(--vp-spine,var(--vp-color-accent,#e8b34b))}
.vp-ia-read-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:44px;min-height:44px;padding:8px 16px;border-radius:14px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);font:inherit;font-size:.9rem;font-weight:600;cursor:pointer;box-shadow:inset 3px 0 0 var(--vp-spine,var(--vp-color-accent,#e8b34b));transition:transform 140ms ease,border-color 140ms ease,color 140ms ease}
.vp-ia-read-btn:active{transform:scale(.99);color:var(--vp-color-accent,#e8b34b);border-color:var(--vp-color-accent,#e8b34b)}
.vp-ia-read-btn:disabled{opacity:.6;cursor:default}
.vp-ia-reader-loading{position:fixed;inset:0;z-index:45;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;background:var(--vp-color-bg,#101114);color:var(--vp-color-muted,#9ba1b1)}
@media (max-width:380px){.vp-g6-header{gap:8px}.vp-g6-header__actions{gap:6px}}
@media (prefers-reduced-motion:reduce){
.vp-ia-read-btn{animation:none!important;transition:none!important}
.vp-ia-read-btn:active{transform:none}
}
html[data-vp-motion="reduced"] .vp-ia-read-btn{animation:none!important;transition:none!important}
html[data-vp-motion="reduced"] .vp-ia-read-btn:active{transform:none}

.vp-j4-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-j4-toolbar__label{font-size:.85rem;color:var(--vp-color-muted,#9ba1b1)}
.vp-j4-sort{min-height:44px;max-width:100%;padding:8px 10px;border-radius:12px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-text,#eceef4);font:inherit;font-size:.9rem}
.vp-j4-sort:disabled{opacity:.55}
.vp-j4-toolbar__spacer{flex:1 1 auto}
.vp-j4-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:8px 14px;border-radius:12px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);font:inherit;font-size:.9rem;font-weight:600;cursor:pointer}
.vp-j4-btn:active{color:var(--vp-color-accent,#e8b34b);border-color:var(--vp-color-accent,#e8b34b)}
.vp-j4-btn:disabled{opacity:.55;cursor:default}
.vp-j4-btn--danger{color:var(--vp-color-danger,#f0716b)}
.vp-j4-btn--primary{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));border-color:var(--vp-color-accent,#e8b34b);color:var(--vp-color-accent,#e8b34b)}
.vp-j4-bulkbar{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--vp-color-accent,#e8b34b);border-radius:16px;background:var(--vp-color-surface-overlay,#262933)}
.vp-j4-bulkbar__row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vp-j4-bulkbar__count{font-weight:700;color:var(--vp-color-text,#eceef4)}
.vp-j4-bulkbar__hint{margin:0;font-size:.82rem;color:var(--vp-color-muted,#9ba1b1);overflow-wrap:anywhere}
.vp-j4-tag-input{flex:1 1 140px;min-width:0;min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-text,#eceef4);font:inherit;font-size:.95rem}
.vp-j4-card-actions{display:flex;gap:6px;min-width:0}
.vp-j4-card-actions .vp-ia-read-btn{flex:1 1 auto;min-width:0}
.vp-j4-icon-btn{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:8px;border-radius:14px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);font:inherit;font-size:.85rem;font-weight:600;cursor:pointer}
.vp-j4-icon-btn:active{color:var(--vp-color-accent,#e8b34b);border-color:var(--vp-color-accent,#e8b34b)}
.vp-j4-icon-btn:disabled{opacity:.55;cursor:default}
.vp-j4-icon-btn[aria-pressed="true"]{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));border-color:var(--vp-color-accent,#e8b34b);color:var(--vp-color-accent,#e8b34b)}
.vp-j4-select-btn{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:8px 14px;border-radius:14px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);font:inherit;font-size:.9rem;font-weight:600;cursor:pointer;text-align:left}
.vp-j4-select-btn[aria-pressed="true"]{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));border-color:var(--vp-color-accent,#e8b34b);color:var(--vp-color-accent,#e8b34b)}
.vp-j4-check{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;flex:0 0 auto;border-radius:7px;border:2px solid currentColor;font-size:.85rem;line-height:1}
.vp-j4-selected .vp-g6-card{outline:2px solid var(--vp-color-accent,#e8b34b);outline-offset:2px}
@media (prefers-reduced-motion:reduce){
.vp-j4-btn,.vp-j4-icon-btn,.vp-j4-select-btn{animation:none!important;transition:none!important}
}
html[data-vp-motion="reduced"] .vp-j4-btn,
html[data-vp-motion="reduced"] .vp-j4-icon-btn,
html[data-vp-motion="reduced"] .vp-j4-select-btn{animation:none!important;transition:none!important}
.vp-j4-card-actions{flex-wrap:wrap}
.vp-i5-compile{display:flex;flex-direction:column;gap:12px;min-width:0}
.vp-i5-compile__blurb,.vp-i5-compile__skip,.vp-i5-compile__hint{margin:0;font-size:.88rem;color:var(--vp-color-muted,#9ba1b1);overflow-wrap:anywhere}
.vp-i5-compile__skip{color:var(--vp-color-accent,#e8b34b)}
.vp-i5-compile__field{display:flex;flex-direction:column;gap:5px;min-width:0;font-size:.85rem;font-weight:600;color:var(--vp-color-muted,#9ba1b1)}
.vp-i5-compile__field input{width:100%;min-width:0;min-height:48px;padding:10px 12px;border-radius:12px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-text,#eceef4);font:inherit;font-size:1rem;font-weight:400;box-sizing:border-box}
.vp-i5-compile__field input:focus{outline:none;border-color:var(--vp-color-accent,#e8b34b);box-shadow:0 0 0 2px var(--vp-color-accent-soft,rgba(232,179,75,.14))}
.vp-i5-compile__formats{display:flex;gap:6px;flex-wrap:wrap}
.vp-i5-compile__format{flex:1 1 88px;min-width:0;min-height:48px;padding:8px 10px;border-radius:12px;border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);color:var(--vp-color-muted,#9ba1b1);font:inherit;font-size:.92rem;font-weight:600;cursor:pointer}
.vp-i5-compile__format[aria-pressed="true"]{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));border-color:var(--vp-color-accent,#e8b34b);color:var(--vp-color-accent,#e8b34b)}
.vp-i5-compile__preview{border:1px solid var(--vp-color-border,#2b2e38);border-radius:14px;padding:10px 12px;min-width:0}
.vp-i5-compile__preview h3{margin:0 0 6px;font-size:.92rem;color:var(--vp-color-text,#eceef4);overflow-wrap:anywhere}
.vp-i5-compile__preview ol{margin:0;padding-left:22px;display:flex;flex-direction:column;gap:3px;font-size:.88rem;color:var(--vp-color-muted,#9ba1b1)}
.vp-i5-compile__preview li{overflow-wrap:anywhere}
.vp-i5-compile__actions{display:flex;gap:8px;flex-wrap:wrap}
.vp-i5-compile__actions .vp-btn{flex:1 1 140px;min-height:48px}
@media (prefers-reduced-motion:reduce){.vp-i5-compile__format{animation:none!important;transition:none!important}}
html[data-vp-motion="reduced"] .vp-i5-compile__format{animation:none!important;transition:none!important}
`;

/* ------------------------------------------------------------------ */
/* I5 wave-4: compile export sheet planning (K2 surface).              */
/*                                                                     */
/* Pure decisions only — LibraryScreen loads bodies, dynamically       */
/* imports components/importExport (compile generators stay out of     */
/* the initial graph), previews via planCompiledExport, builds via     */
/* buildCompiledExport, and shares bytes through shareFile.            */
/*                                                                     */
/* Privacy rules, enforced here so no caller can break them:           */
/* - Private documents are never eligible and their bodies are never   */
/*   loaded for compile; they are counted as skipped, honestly.        */
/* - Loaded rows are re-checked: a document that became private        */
/*   between listing and loading is dropped, never compiled.           */
/* - Plain rows handed to the compiler carry no private/crypto keys.   */
/* ------------------------------------------------------------------ */

/** Compile modes, mirroring export/compile CompileMode (type-only). */
export type LibraryCompileMode = "manuscript" | "songbook" | "screenplay";

export interface CompileSelectionPlan {
  mode: LibraryCompileMode;
  /**
   * docType whose compileSurfaceForDocType describes this compile:
   * the single document's type, "song" for an all-song/poem bulk
   * songbook, "novel" for a mixed bulk manuscript.
   */
  surfaceDocType: DocumentType;
  /** Eligible documents, in the caller's display order (compile order). */
  eligible: LibraryDocumentSummary[];
  /** Selected private documents, skipped (never loaded, never plaintext). */
  skippedPrivateIds: string[];
  /**
   * Selected screenplays skipped from a multi-document compile:
   * screenplay compile is one script at a time, and silently flattening
   * a script into manuscript chapters would lose its format.
   */
  skippedScreenplayIds: string[];
  /** True when the selection was exactly one document. */
  single: boolean;
  /** Honest refusal when nothing is eligible; null when compilable. */
  refusal: string | null;
}

export const COMPILE_PRIVATE_REFUSAL =
  "Private entries aren't compiled from the library — that would need " +
  "their plaintext outside the unlock check. Open the entry, unlock " +
  "it, and export from the document screen instead. Nothing was compiled.";

/**
 * Plan a compile from a selection (bulk) or a one-id set (single doc).
 * `documents` must be in display order; eligible order is that order,
 * which is the order chapters/songs appear in the compiled file.
 */
export function planCompileSelection(
  documents: readonly LibraryDocumentSummary[],
  selectedIds: ReadonlySet<string>,
): CompileSelectionPlan {
  const selected = documents.filter((doc) => selectedIds.has(doc.id));
  const single = selected.length === 1;
  const skippedPrivateIds: string[] = [];
  const skippedScreenplayIds: string[] = [];
  const eligible: LibraryDocumentSummary[] = [];
  for (const doc of selected) {
    if (isPrivateSummary(doc)) {
      skippedPrivateIds.push(doc.id);
    } else if (!single && doc.docType === "screenplay") {
      skippedScreenplayIds.push(doc.id);
    } else {
      eligible.push(doc);
    }
  }

  let mode: LibraryCompileMode;
  let surfaceDocType: DocumentType;
  if (single && eligible.length === 1) {
    surfaceDocType = eligible[0].docType;
    mode =
      surfaceDocType === "screenplay"
        ? "screenplay"
        : surfaceDocType === "song" || surfaceDocType === "poem"
          ? "songbook"
          : "manuscript";
  } else if (
    eligible.length > 0 &&
    eligible.every((doc) => doc.docType === "song" || doc.docType === "poem")
  ) {
    mode = "songbook";
    surfaceDocType = "song";
  } else {
    mode = "manuscript";
    surfaceDocType = "novel";
  }

  let refusal: string | null = null;
  if (eligible.length === 0) {
    if (selected.length === 0) {
      refusal = "Nothing to compile: pick at least one document.";
    } else if (skippedPrivateIds.length === selected.length) {
      refusal = COMPILE_PRIVATE_REFUSAL;
    } else if (skippedScreenplayIds.length > 0 && skippedPrivateIds.length === 0) {
      refusal =
        "Screenplays compile one script at a time — select a single " +
        "screenplay to compile it as a screenplay PDF. Nothing was compiled.";
    } else {
      refusal =
        "Nothing in that selection can be compiled from the library: " +
        "private entries stay encrypted, and screenplays compile one " +
        "at a time. Nothing was compiled.";
    }
  }

  return {
    mode,
    surfaceDocType,
    eligible,
    skippedPrivateIds,
    skippedScreenplayIds,
    single,
    refusal,
  };
}

/**
 * Skip-count line for the compile sheet / result notice, or null when
 * nothing was skipped. Counts only — never private titles or content.
 */
export function compileSkipNotice(plan: {
  skippedPrivateIds: readonly string[];
  skippedScreenplayIds: readonly string[];
}): string | null {
  const parts: string[] = [];
  const priv = plan.skippedPrivateIds.length;
  if (priv > 0) {
    parts.push(
      `${priv} private ${priv === 1 ? "entry" : "entries"} skipped — ` +
        "private plaintext never leaves the unlock check.",
    );
  }
  const scripts = plan.skippedScreenplayIds.length;
  if (scripts > 0) {
    parts.push(
      `${scripts} ${scripts === 1 ? "screenplay" : "screenplays"} skipped — ` +
        "screenplays compile one script at a time.",
    );
  }
  return parts.length > 0 ? parts.join(" ") : null;
}

export interface CompileLoadedDocuments {
  documents: VersoDocument[];
  /** Loaded rows dropped because they are (now) private. */
  droppedPrivateCount: number;
}

/**
 * Freshly loaded rows -> compiler inputs. A row that is private at
 * load time (race with make-private, crafted row) is dropped whole —
 * its stored ciphertext body never reaches the compiler, which would
 * refuse it anyway; dropping keeps a bulk compile usable and honest.
 * Plain rows are copied with private/crypto keys stripped.
 */
export function compileDocumentsFromLoaded(
  loaded: readonly BulkExportSource[],
): CompileLoadedDocuments {
  const documents: VersoDocument[] = [];
  let droppedPrivateCount = 0;
  for (const doc of loaded) {
    if (isPrivateSummary(doc)) {
      droppedPrivateCount += 1;
      continue;
    }
    const metadata: WiringMetadata = { ...doc.metadata };
    delete metadata.private;
    delete metadata.crypto;
    documents.push({
      schemaVersion: 1 as const,
      id: doc.id,
      title: doc.title,
      bodyJson: doc.bodyJson,
      bodyText: doc.bodyText,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      docType: doc.docType,
      metadata,
    });
  }
  return { documents, droppedPrivateCount };
}

/** Default compile title shown in the sheet (user-editable). */
export function defaultCompileTitle(plan: CompileSelectionPlan): string {
  if (plan.mode === "songbook" && plan.eligible.length > 1) return "Songbook";
  return plan.eligible[0]?.title.trim() || "Untitled";
}

/** Bytes -> canonical padded base64 (shareFile input shape). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
