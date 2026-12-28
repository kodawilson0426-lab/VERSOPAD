/*
 * Canvas wiring helpers (integration lane I2): pure, testable logic that
 * connects the stream modules (board/audio/screenplay/creative/export/
 * journal) to CanvasScreen. No React, no storage access here — the screen
 * owns effects; this file owns decisions.
 *
 * Binding contracts: docs/WIRING.md §1–§6.
 */

import type {
  DocumentMetadata,
  DocumentType,
  SectionInfo,
  SectionKind,
} from "../contract";
import { DEFAULT_SECTION_KIND_BY_DOC_TYPE } from "../native/bridge";
import type { DocumentMetadataV3 } from "../native/bridge";
import { serializeJsonBackup, serializeMarkdown, serializeTxt } from "../export";
import { docxFile } from "../export/docx";
import { pdfFile } from "../export/pdf";
import { epubFile } from "../export/epub";
import { fromVersoPadDocument, generateFountain } from "../screenplay";

/* ------------------------------------------------------------------ */
/* Document-type-aware structure (WIRING §3)                           */
/* ------------------------------------------------------------------ */

/** Section kinds offered per document type, in menu order (WIRING §3). */
export const SECTION_KINDS_BY_DOC_TYPE: Record<DocumentType, SectionKind[]> = {
  song: ["verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs", "notes"],
  novel: ["chapter", "scene", "part", "notes"],
  poem: ["stanza", "notes"],
  screenplay: ["scene", "act", "part", "notes"],
  journal: ["notes"],
  general: ["notes", "chapter"],
};

export const SECTION_KIND_LABELS: Record<SectionKind, string> = {
  verse: "Verse",
  hook: "Hook",
  chorus: "Chorus",
  bridge: "Bridge",
  intro: "Intro",
  outro: "Outro",
  adlibs: "Ad-libs",
  notes: "Notes",
  chapter: "Chapter",
  scene: "Scene",
  stanza: "Stanza",
  act: "Act",
  part: "Part",
};

export function sectionKindLabel(kind: string): string {
  return SECTION_KIND_LABELS[kind as SectionKind] ?? kind;
}

export const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  song: "Song",
  novel: "Novel",
  poem: "Poem",
  screenplay: "Screenplay",
  journal: "Journal entry",
  general: "Document",
};

export function defaultSectionKind(docType: DocumentType): SectionKind {
  return DEFAULT_SECTION_KIND_BY_DOC_TYPE[docType];
}

/** Editor placeholder per type; honest about what the surface is. */
export function editorPlaceholder(docType: DocumentType): string {
  switch (docType) {
    case "song":
      return "Write your first line…";
    case "novel":
      return "Begin the chapter…";
    case "poem":
      return "First line of the stanza…";
    case "screenplay":
      return "INT. SOMEWHERE - DAY";
    case "journal":
      return "Dear diary…";
    default:
      return "Start writing…";
  }
}

/** What a non-empty line is called in stats for this type. */
export function lineUnitLabel(docType: DocumentType): string {
  return docType === "song" ? "bars" : "lines";
}

/** Beats per bar from metadata.timeSignature numerator; default 4. */
export function beatsPerBarFromMetadata(
  metadata: DocumentMetadata | undefined,
): number {
  const match = /^(\d{1,2})\/(\d{1,2})$/.exec(metadata?.timeSignature ?? "");
  if (!match) return 4;
  const numerator = Number(match[1]);
  return numerator >= 1 && numerator <= 32 ? numerator : 4;
}

/** Section containing a bodyText line index, or null. */
export function sectionAtLine(
  sections: readonly SectionInfo[],
  lineIndex: number,
): SectionInfo | null {
  let found: SectionInfo | null = null;
  for (const section of sections) {
    if (lineIndex >= section.startLine) found = section;
    else break;
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Metadata (WIRING §4: full object or omit, never partial merge)      */
/* ------------------------------------------------------------------ */

/**
 * Inner (plaintext) metadata as the canvas holds it: extension keys
 * preserved, private/crypto stripped (those live only in the stored
 * envelope), undefined values dropped (the bridge validator rejects a
 * present-but-undefined known field, and PerformanceStrip emits
 * `{key: undefined}` when the key is cleared).
 */
export function cleanMetadata(
  metadata: DocumentMetadataV3 | DocumentMetadata | undefined | null,
): DocumentMetadataV3 {
  const out: DocumentMetadataV3 = {};
  if (!metadata) return out;
  for (const [key, value] of Object.entries(metadata)) {
    if (value === undefined) continue;
    if (key === "private" || key === "crypto") continue;
    out[key] = value;
  }
  if (typeof out.folder === "string" && out.folder.trim() === "") {
    delete out.folder;
  }
  if (out.goalWords !== undefined && !(out.goalWords > 0)) {
    delete out.goalWords;
  }
  return out;
}

/**
 * Apply a patch to inner metadata, returning the FULL next object to
 * persist (WIRING §4). A patch value of undefined deletes the key.
 */
export function mergeMetadata(
  current: DocumentMetadataV3,
  patch: Partial<DocumentMetadata> & Record<string, unknown>,
): DocumentMetadataV3 {
  const next: DocumentMetadataV3 = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  return cleanMetadata(next);
}

/** Parse a comma-separated tag input into a clean tag list. */
export function parseTagsInput(input: string): string[] {
  const tags: string[] = [];
  for (const raw of input.split(",")) {
    const tag = raw.trim().replace(/^#+/, "").trim();
    if (tag && !tags.includes(tag)) tags.push(tag.slice(0, 64));
    if (tags.length >= 50) break;
  }
  return tags;
}

/* ------------------------------------------------------------------ */
/* Private-document gates (WIRING §1, §5)                              */
/* ------------------------------------------------------------------ */

export interface PrivateGates {
  /** Plaintext may go to bridge analysis (explicit opt-in when private). */
  canAnalyze: boolean;
  /** Snapshot write callbacks may be offered (plaintext localStorage). */
  canSnapshot: boolean;
  /** Selection may be captured into the global clip store. */
  canCaptureClip: boolean;
  /** Entity write callbacks may be offered (plaintext localStorage). */
  canEditEntities: boolean;
  /** Board cards may show entity badges / previews of body text. */
  canShowEntityBadges: boolean;
}

/**
 * For private documents, plaintext never reaches analysis, snapshots,
 * clips, or entities unless unlocked + explicit. Snapshots/clips/
 * entities persist plaintext outside the envelope, so their write
 * callbacks are omitted for private docs even while unlocked
 * (WIRING §5); analysis is allowed only after an explicit opt-in.
 */
export function privateGates(
  isPrivate: boolean,
  analysisOptedIn: boolean,
): PrivateGates {
  if (!isPrivate) {
    return {
      canAnalyze: true,
      canSnapshot: true,
      canCaptureClip: true,
      canEditEntities: true,
      canShowEntityBadges: true,
    };
  }
  return {
    canAnalyze: analysisOptedIn,
    canSnapshot: false,
    canCaptureClip: false,
    canEditEntities: false,
    canShowEntityBadges: false,
  };
}

/* ------------------------------------------------------------------ */
/* Section reorder over bodyJson (board + beat board)                  */
/* ------------------------------------------------------------------ */

interface SectionNodeJson {
  type?: unknown;
  attrs?: { id?: unknown; kind?: unknown; label?: unknown };
  [key: string]: unknown;
}

/**
 * Reorder the section nodes of a serialized document. Returns the new
 * bodyJson, or null when the input is not a sectioned document or
 * `orderedIds` is not an exact permutation of its section ids (a stale
 * drag must never drop or duplicate sections).
 */
export function reorderBodyJsonSections(
  bodyJson: string,
  orderedIds: readonly string[],
): string | null {
  let doc: { type?: unknown; content?: unknown };
  try {
    doc = JSON.parse(bodyJson) as typeof doc;
  } catch {
    return null;
  }
  if (!doc || doc.type !== "doc" || !Array.isArray(doc.content)) return null;
  const nodes = doc.content as SectionNodeJson[];
  if (nodes.length === 0 || nodes.some((n) => n?.type !== "section")) {
    return null;
  }
  const ids = nodes.map((n) =>
    typeof n.attrs?.id === "string" ? n.attrs.id : "",
  );
  if (ids.some((id) => id === "")) return null;
  if (orderedIds.length !== ids.length) return null;
  const idSet = new Set(ids);
  if (idSet.size !== ids.length) return null;
  if (new Set(orderedIds).size !== orderedIds.length) return null;
  if (!orderedIds.every((id) => idSet.has(id))) return null;
  const byId = new Map(nodes.map((node, i) => [ids[i], node]));
  const reordered = orderedIds.map((id) => byId.get(id) as SectionNodeJson);
  return JSON.stringify({ ...doc, content: reordered });
}

/**
 * Beat-board reorder currency is scene indexes (1-based, script order).
 * Map it onto section ids: scene sections move among the slots scene
 * sections already occupy; act/part/notes sections stay where they are
 * (front matter never moves). Returns the full ordered section id list,
 * or null when the scene count does not match the document.
 */
export function sceneReorderSectionIds(
  sections: readonly SectionInfo[],
  orderedSceneIndexes: readonly number[],
): string[] | null {
  const sceneSections = sections.filter((s) => s.kind === "scene");
  if (orderedSceneIndexes.length !== sceneSections.length) return null;
  const seen = new Set(orderedSceneIndexes);
  if (seen.size !== orderedSceneIndexes.length) return null;
  if (
    orderedSceneIndexes.some(
      (index) => index < 1 || index > sceneSections.length,
    )
  ) {
    return null;
  }
  const queue = orderedSceneIndexes.map(
    (index) => sceneSections[index - 1].id,
  );
  return sections.map((section) =>
    section.kind === "scene" ? (queue.shift() as string) : section.id,
  );
}

/* ------------------------------------------------------------------ */
/* Export (WIRING §2: binary via shareFile base64, text via shareText) */
/* ------------------------------------------------------------------ */

export type CanvasExportFormat =
  | "txt"
  | "markdown"
  | "json"
  | "docx"
  | "pdf"
  | "epub"
  | "fountain";

export interface ExportFormatInfo {
  format: CanvasExportFormat;
  label: string;
  extension: string;
  mimeType: string;
  binary: boolean;
}

const EXPORT_FORMATS: Record<CanvasExportFormat, ExportFormatInfo> = {
  txt: { format: "txt", label: "Plain text", extension: "txt", mimeType: "text/plain", binary: false },
  markdown: { format: "markdown", label: "Markdown", extension: "md", mimeType: "text/markdown", binary: false },
  json: { format: "json", label: "JSON backup", extension: "json", mimeType: "application/json", binary: false },
  docx: {
    format: "docx",
    label: "Word document",
    extension: "docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    binary: true,
  },
  pdf: { format: "pdf", label: "PDF", extension: "pdf", mimeType: "application/pdf", binary: true },
  epub: { format: "epub", label: "EPUB ebook", extension: "epub", mimeType: "application/epub+zip", binary: true },
  fountain: { format: "fountain", label: "Fountain screenplay", extension: "fountain", mimeType: "text/plain", binary: false },
};

/** Formats offered for a document type (Fountain is screenplay-only). */
export function exportFormatsFor(docType: DocumentType): ExportFormatInfo[] {
  const order: CanvasExportFormat[] = [
    "txt",
    "markdown",
    "docx",
    "pdf",
    "epub",
    ...(docType === "screenplay" ? (["fountain"] as const) : []),
    "json",
  ];
  return order.map((format) => EXPORT_FORMATS[format]);
}

export function safeExportFilename(title: string, extension: string): string {
  const base =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "versopad-document";
  return `${base}.${extension}`;
}

export interface ExportDocumentFields {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType: DocumentType;
  metadata: DocumentMetadataV3 | DocumentMetadata;
  createdAt: number;
  updatedAt: number;
}

export type BuiltExport =
  | { kind: "text"; filename: string; mimeType: string; text: string }
  | { kind: "binary"; filename: string; mimeType: string; bytes: Uint8Array };

/**
 * Serialize one document for export. The caller is responsible for the
 * private guard (prepareExport) — `fields` must already be the fields
 * that are allowed to leave the device (plaintext only when unlocked +
 * explicit; stored ciphertext fields for a ciphertext JSON backup).
 */
export function buildExport(
  format: CanvasExportFormat,
  fields: ExportDocumentFields,
): BuiltExport {
  const info = EXPORT_FORMATS[format];
  const doc = {
    schemaVersion: 1 as const,
    id: fields.id,
    title: fields.title,
    bodyJson: fields.bodyJson,
    bodyText: fields.bodyText,
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
    docType: fields.docType,
    metadata: fields.metadata,
  };
  switch (format) {
    case "txt":
      return {
        kind: "text",
        filename: safeExportFilename(fields.title, info.extension),
        mimeType: info.mimeType,
        text: serializeTxt(doc),
      };
    case "markdown":
      return {
        kind: "text",
        filename: safeExportFilename(fields.title, info.extension),
        mimeType: info.mimeType,
        text: serializeMarkdown(doc),
      };
    case "json":
      return {
        kind: "text",
        filename: safeExportFilename(fields.title, info.extension),
        mimeType: info.mimeType,
        text: serializeJsonBackup([doc]),
      };
    case "fountain": {
      const script = fromVersoPadDocument({
        title: fields.title,
        bodyJson: fields.bodyJson,
        bodyText: fields.bodyText,
        metadata: fields.metadata,
      });
      return {
        kind: "text",
        filename: safeExportFilename(fields.title, info.extension),
        mimeType: info.mimeType,
        text: generateFountain(script),
      };
    }
    case "docx": {
      const file = docxFile(doc);
      return { kind: "binary", filename: file.filename, mimeType: file.mimeType, bytes: file.bytes };
    }
    case "pdf": {
      const file = pdfFile(doc);
      return { kind: "binary", filename: file.filename, mimeType: file.mimeType, bytes: file.bytes };
    }
    case "epub": {
      const file = epubFile(doc);
      return { kind: "binary", filename: file.filename, mimeType: file.mimeType, bytes: file.bytes };
    }
  }
}

/** Chunked base64 (String.fromCharCode on a whole file would overflow). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

/* ------------------------------------------------------------------ */
/* Command palette (canvas actions)                                    */
/* ------------------------------------------------------------------ */

export interface CanvasCommandContext {
  docType: DocumentType;
  isPrivate: boolean;
  gates: PrivateGates;
  focusMode: boolean;
  sections: readonly SectionInfo[];
}

export interface CanvasCommand {
  id: string;
  title: string;
  category: string;
  keywords?: string[];
  hint?: string;
}

/**
 * The canvas command set. Ids are stable strings CanvasScreen maps to
 * actions: tool:<tab>, export:<format>, add-section:<kind>,
 * jump:<sectionId>, plus fixed verbs. Private-gated actions are
 * omitted, never shown disabled-and-leaky.
 */
export function buildCanvasCommands(
  context: CanvasCommandContext,
): CanvasCommand[] {
  const { docType, isPrivate, gates, focusMode, sections } = context;
  const commands: CanvasCommand[] = [
    { id: "word-lab", title: "Open Word Lab", category: "Tools", keywords: ["rhyme synonym thesaurus"] },
    { id: "search", title: "Search and replace", category: "Tools", keywords: ["find"] },
    { id: "focus", title: focusMode ? "Leave focus mode" : "Focus mode", category: "View" },
    { id: "present", title: "Present document", category: "View", keywords: ["slides reading"] },
    { id: "tool:flow", title: "Flow view", category: "Tools", keywords: ["rhythm bars stress rhyme scheme"] },
    { id: "tool:board", title: "Board and word goal", category: "Tools", keywords: ["cards reorder goal"] },
    { id: "tool:entities", title: "Characters and places", category: "Tools", keywords: ["entities continuity"] },
    { id: "tool:history", title: "History and snapshots", category: "Tools", keywords: ["versions restore branch"] },
    { id: "tool:clips", title: "Creative clipboard", category: "Tools", keywords: ["bars phrases stash"] },
    { id: "tool:details", title: "Document details", category: "Tools", keywords: ["tags folder goal bpm key metadata"] },
  ];
  if (docType === "song" || docType === "poem") {
    commands.push({
      id: "tool:perform",
      title: "Performance: metronome, beat, takes",
      category: "Tools",
      keywords: ["bpm record mic beat tempo"],
    });
  }
  if (docType === "screenplay") {
    commands.push({
      id: "tool:screenplay",
      title: "Screenplay: scenes, characters, beats",
      category: "Tools",
      keywords: ["fountain scene character beat board"],
    });
  }
  if (gates.canSnapshot) {
    commands.push({
      id: "snapshot-now",
      title: "Take snapshot now",
      category: "History",
      keywords: ["save version"],
    });
  }
  if (gates.canCaptureClip) {
    commands.push({
      id: "capture-clip",
      title: "Save selection to clipboard",
      category: "Clipboard",
      keywords: ["stash bar phrase"],
    });
  }
  if (isPrivate) {
    commands.push({
      id: "change-passphrase",
      title: "Change this entry's passphrase",
      category: "Private",
      keywords: ["password encrypt rekey"],
    });
    commands.push({
      id: "lock-now",
      title: "Lock this private entry",
      category: "Private",
      keywords: ["encrypt passphrase"],
    });
    if (!gates.canAnalyze) {
      commands.push({
        id: "analyze-private",
        title: "Analyze this entry (sends text to the analyzer)",
        category: "Private",
        keywords: ["rhyme syllables flow"],
      });
    }
  }
  if (!isPrivate) {
    commands.push({
      id: "make-private",
      title: "Make this document private (encrypt it)",
      category: "Private",
      keywords: ["lock passphrase encrypt journal"],
    });
  }
  commands.push({
    id: "cleanup-plaintext",
    title: "Delete this document's snapshots, clips and people/places",
    category: "Private",
    keywords: ["cleanup plaintext snapshots clips entities pre-privatization"],
  });
  for (const kind of SECTION_KINDS_BY_DOC_TYPE[docType]) {
    commands.push({
      id: `add-section:${kind}`,
      title: `Add ${sectionKindLabel(kind).toLowerCase()} section`,
      category: "Structure",
      keywords: [kind],
    });
  }
  for (const section of sections) {
    commands.push({
      id: `jump:${section.id}`,
      title: `Jump to ${section.label}`,
      category: "Structure",
      keywords: [section.kind],
      hint: sectionKindLabel(section.kind),
    });
  }
  for (const info of exportFormatsFor(docType)) {
    commands.push({
      id: `export:${info.format}`,
      title: `Export ${info.label} (.${info.extension})`,
      category: "Export",
      keywords: [info.format],
    });
  }
  commands.push({ id: "back", title: "Back to library", category: "Navigate" });
  return commands;
}

/* ------------------------------------------------------------------ */
/* Privacy completion (C3: make-private / change / cleanup planning)  */
/* ------------------------------------------------------------------ */

/**
 * Validate a new-passphrase + confirmation pair before any crypto.
 * Returns a user-readable error, or null when the pair may proceed.
 * Strength itself is advisory (assessPassphrase warns, never blocks —
 * Jane's document, Jane's call); empty and mismatched are hard stops
 * because both are almost certainly typos with no recovery.
 */
export function validatePassphrasePair(
  passphrase: string,
  confirmation: string,
): string | null {
  if (!passphrase) return "Enter a passphrase.";
  if (!confirmation) return "Enter the passphrase again to confirm it.";
  if (passphrase !== confirmation) {
    return "The passphrases do not match. Nothing was changed.";
  }
  return null;
}

export interface PlaintextCleanupPlan {
  /** Snapshot ids belonging to this document only. */
  snapshotIds: string[];
  /** Clip ids whose sourceDocumentId is this document only. */
  clipIds: string[];
  /** Entity ids belonging to this document only. */
  entityIds: string[];
  total: number;
}

/**
 * Plan the explicit "delete pre-privatization plaintext" action:
 * exactly this document's snapshots, clips captured from it, and
 * people/places. Items from other documents — and clips with no
 * recorded source — are never included; deleting another document's
 * history because this one went private would be data loss, and a
 * sourceless clip cannot be proven to belong to this document.
 * Pure: the screen executes the plan against the stores and reports
 * what actually deleted.
 */
export function planPlaintextCleanup(
  documentId: string,
  snapshots: readonly { id: string; documentId: string }[],
  clips: readonly { id: string; sourceDocumentId?: string }[],
  entities: readonly { id: string; docId: string }[],
): PlaintextCleanupPlan {
  const snapshotIds = snapshots
    .filter((snapshot) => snapshot.documentId === documentId)
    .map((snapshot) => snapshot.id);
  const clipIds = clips
    .filter((clip) => clip.sourceDocumentId === documentId)
    .map((clip) => clip.id);
  const entityIds = entities
    .filter((entity) => entity.docId === documentId)
    .map((entity) => entity.id);
  return {
    snapshotIds,
    clipIds,
    entityIds,
    total: snapshotIds.length + clipIds.length + entityIds.length,
  };
}

/** One-line honest summary of a cleanup plan/result for confirm + toast. */
export function describeCleanupCounts(counts: {
  snapshots: number;
  clips: number;
  entities: number;
}): string {
  const parts: string[] = [];
  if (counts.snapshots > 0) {
    parts.push(
      `${counts.snapshots} snapshot${counts.snapshots === 1 ? "" : "s"}`,
    );
  }
  if (counts.clips > 0) {
    parts.push(`${counts.clips} clip${counts.clips === 1 ? "" : "s"}`);
  }
  if (counts.entities > 0) {
    parts.push(
      `${counts.entities} ${counts.entities === 1 ? "person/place" : "people/places"}`,
    );
  }
  return parts.length > 0 ? parts.join(", ") : "nothing";
}

/* ------------------------------------------------------------------ */
/* Remove privacy (E2: pure planning, explicit-action only)           */
/* ------------------------------------------------------------------ */

/**
 * Current on-screen plaintext fields of a private document (the shape
 * CanvasScreen's currentFields() returns while unlocked: real title /
 * body, inner metadata, `private: true`, and NO crypto envelope).
 * Stored ciphertext fields must never be passed here — see the
 * stored-fields refusal in planRemovePrivacy.
 */
export interface RemovePrivacyDocument {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  metadata?: DocumentMetadataV3 | DocumentMetadata;
}

/** Session facts the planner needs; read from PrivateDocumentSession. */
export interface RemovePrivacySessionState {
  isPrivate: boolean;
  isUnlocked: boolean;
}

export interface RemovePrivacyConfirm {
  heading: string;
  body: string;
  warnings: string[];
  confirmLabel: string;
  cancelLabel: string;
  /** The confirm control must be a deliberate tap, never a default. */
  requiresExplicitUserAction: true;
}

export interface RemovePrivacyPayload {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  /** Full inner metadata with private/crypto stripped. */
  metadata: DocumentMetadataV3;
}

export type RemovePrivacyPlan =
  | {
      status: "refused";
      reason:
        | "not-private"
        | "locked"
        | "stored-ciphertext-fields"
        | "empty-body";
      message: string;
      confirm: null;
      payload: null;
    }
  | {
      status: "needs-confirmation";
      reason: "explicit-confirmation-required";
      message: string;
      confirm: RemovePrivacyConfirm;
      payload: null;
    }
  | {
      status: "ready";
      confirm: RemovePrivacyConfirm;
      payload: RemovePrivacyPayload;
    };

/**
 * The exact warnings shown before privacy is removed. Removing
 * privacy is the one deliberate decrypt-to-disk path, so the copy
 * names every consequence: plaintext at rest, library/search
 * visibility, and the plaintext stores (snapshots/clips/entities/
 * analysis) becoming possible again.
 */
export function removePrivacyConfirmData(
  title: string,
): RemovePrivacyConfirm {
  const name = title.trim() ? `“${title.trim()}”` : "this entry";
  const warnings = [
    `${name} will be stored as readable plain text on this device. Anyone who can open the app, a device backup, or an exported file can read it — no passphrase will be asked.`,
    "Its real title and text will show in the library and in search, instead of “Private entry”.",
    "Snapshots, clips, people/places, and text analysis become possible for this document again, and anything captured that way is stored as plain text outside the document.",
    "Old encrypted backups still need the old passphrase; removing privacy here does not decrypt them.",
    "You can make it private again later, but plain-text copies made in the meantime (snapshots, clips, exports, backups) stay readable until you delete them.",
  ];
  return {
    heading: "Remove privacy?",
    body: warnings.join("\n\n"),
    warnings,
    confirmLabel: "Remove privacy — store as plain text",
    cancelLabel: "Keep it private",
    requiresExplicitUserAction: true,
  };
}

/**
 * Plan removing privacy. Pure: no storage, no session mutation, no
 * locking. A payload is produced ONLY when all of these hold:
 *   1. the document is private,
 *   2. it is unlocked in the session (plaintext legitimately on
 *      screen — a locked entry can never be decrypted to disk), and
 *   3. `explicitUserAction` is exactly true (the user tapped the
 *      confirm control carrying removePrivacyConfirmData's warnings).
 * Without (3) the plan is needs-confirmation with payload null, so
 * there is no silent or accidental decrypt-to-disk path: callers
 * cannot obtain a plaintext payload by omission.
 *
 * Why not session.prepareRemovePrivacy()? It exists, but it locks
 * the session entry as a side effect of preparing, before the caller
 * has saved. If that save then fails, the stored entry is still
 * private while the session is locked — and the canvas lock listener
 * clears the on-screen plaintext. This planner instead returns the
 * equivalent payload (inner metadata via cleanMetadata, which strips
 * private/crypto) and leaves ordering to the caller: save first
 * while still private + unlocked; only after the save succeeds flip
 * the screen to non-private and lock the session entry (the lock
 * listener then ignores it, exactly like make-private's rollback).
 * On save failure nothing has changed and the user can retry.
 * Exact Canvas wiring: docs/lanes/E2-hardening.md.
 */
export function planRemovePrivacy(
  doc: RemovePrivacyDocument,
  sessionState: RemovePrivacySessionState,
  options: { explicitUserAction?: boolean } = {},
): RemovePrivacyPlan {
  if (!sessionState.isPrivate) {
    return {
      status: "refused",
      reason: "not-private",
      message: "This document is not private, so there is no privacy to remove.",
      confirm: null,
      payload: null,
    };
  }
  if (!sessionState.isUnlocked) {
    return {
      status: "refused",
      reason: "locked",
      message:
        "Unlock this private entry before removing its privacy. Nothing was changed.",
      confirm: null,
      payload: null,
    };
  }
  const metadata = (doc.metadata ?? {}) as Record<string, unknown>;
  if (metadata.crypto !== undefined) {
    // Stored envelope fields: bodyJson is ciphertext and the title is
    // "Private entry". Persisting those as a plain document would
    // destroy the entry. The caller must pass the unlocked on-screen
    // plaintext fields instead.
    return {
      status: "refused",
      reason: "stored-ciphertext-fields",
      message:
        "These are the stored encrypted fields, not the unlocked text. Reopen the entry and try again — nothing was changed.",
      confirm: null,
      payload: null,
    };
  }
  if (!doc.bodyJson) {
    return {
      status: "refused",
      reason: "empty-body",
      message:
        "The unlocked text is unavailable, so privacy was not removed. Reopen the entry and try again.",
      confirm: null,
      payload: null,
    };
  }
  const confirm = removePrivacyConfirmData(doc.title);
  if (options.explicitUserAction !== true) {
    return {
      status: "needs-confirmation",
      reason: "explicit-confirmation-required",
      message:
        "Removing privacy stores this entry as readable plain text. Confirm explicitly to continue.",
      confirm,
      payload: null,
    };
  }
  return {
    status: "ready",
    confirm,
    payload: {
      id: doc.id,
      title: doc.title,
      bodyJson: doc.bodyJson,
      bodyText: doc.bodyText,
      ...(doc.docType ? { docType: doc.docType } : {}),
      metadata: cleanMetadata(doc.metadata),
    },
  };
}
