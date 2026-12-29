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
  PronunciationOverrides,
  SectionInfo,
  SectionKind,
  VersoDocument,
} from "../contract";
import { DEFAULT_SECTION_KIND_BY_DOC_TYPE } from "../native/bridge";
import type { DocumentMetadataV3 } from "../native/bridge";
import { serializeJsonBackup, serializeMarkdown, serializeTxt } from "../export";
import { docxFile } from "../export/docx";
import { pdfFile } from "../export/pdf";
import { epubFile } from "../export/epub";
import { FDX_MIME, fdxFile } from "../export/fdx";
import { fromVersoPadDocument, generateFountain } from "../screenplay";
import { mergePronunciationOverrides } from "../wordlab/slang";
import {
  localDateKey,
  recordWritingDay,
  sanitizeWritingDays,
} from "../board/goals";
import type { WritingDay } from "../board/goals";
import type { ReaderDocumentInput } from "../reader/model";
import { typewriterFraction } from "../editor/camera";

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
  | "fountain"
  | "fdx";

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
  // Label + extension render as "Final Draft (.fdx)" in the export
  // menu and command palette. Binary: the .fdx file itself is shared
  // (shareFile), not its XML text, so the filename survives.
  fdx: { format: "fdx", label: "Final Draft", extension: "fdx", mimeType: FDX_MIME, binary: true },
};

/** Formats offered for a document type (Fountain/FDX are screenplay-only). */
export function exportFormatsFor(docType: DocumentType): ExportFormatInfo[] {
  const order: CanvasExportFormat[] = [
    "txt",
    "markdown",
    "docx",
    "pdf",
    "epub",
    ...(docType === "screenplay" ? (["fountain", "fdx"] as const) : []),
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
    case "fdx": {
      const file = fdxFile(doc);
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
/* Canvas compile (L3: book-shaped compile of the open document)       */
/* ------------------------------------------------------------------ */

/**
 * Menu/palette label for compiling one open document. Mirrors
 * compileSurfaceForDocType's mode mapping (song/poem → songbook,
 * screenplay → screenplay, everything else → manuscript); the surface
 * itself stays the source of truth for mode/formats/blurb in the sheet.
 */
export function canvasCompileLabel(docType: DocumentType): string {
  if (docType === "screenplay") return "Compile screenplay";
  if (docType === "song" || docType === "poem") return "Compile songbook";
  return "Compile manuscript";
}

export interface CanvasCompileGateInput {
  isPrivate: boolean;
  /** Canvas is showing the locked screen for this entry. */
  locked: boolean;
  /** Session currently holds this entry unlocked (lazy expiry counts). */
  unlocked: boolean;
}

/**
 * Compile gate for the open document. A private entry compiles only
 * while unlocked in the session; locked (or expired) refuses honestly
 * and nothing is compiled. Plain documents always pass. The caller
 * still routes plaintext through prepareExport — this gate is the
 * early, user-readable refusal, not a replacement for that guard.
 */
export function canvasCompileRefusal(
  input: CanvasCompileGateInput,
): string | null {
  if (!input.isPrivate) return null;
  if (input.locked || !input.unlocked) {
    return "This private entry is locked, so it can't be compiled. Unlock it here first — nothing was compiled.";
  }
  return null;
}

/**
 * Honest private-compile copy for the sheet, or null for plain docs.
 * The sheet is the explicit-confirmation surface: preview plaintext
 * lives in memory only, and nothing leaves the device until the
 * Compile tap shares the built file.
 */
export function canvasCompilePrivateNotice(
  isPrivate: boolean,
): string | null {
  if (!isPrivate) return null;
  return "Private entry: this compile uses the unlocked text in memory only. The compiled file is readable and not encrypted — anyone with the file can read it. Nothing is exported until you tap Compile, and locking clears this sheet.";
}

/** Structural prepareExport payload (session plaintext or plain fields). */
export interface CanvasCompilePayloadLike {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  metadata?: DocumentMetadata | DocumentMetadataV3 | null;
}

/**
 * The single document handed to plan/buildCompiledExport. MUST only be
 * called with a payload prepareExport already cleared (unlocked +
 * explicit for private): cleanMetadata strips private/crypto so the
 * compiler's own private refusal is not tripped by cleared plaintext,
 * exactly like the library compile path strips loaded plain rows.
 * Never call this on stored fields — that would bypass the guard.
 */
export function compileDocumentFromCanvasPayload(
  payload: CanvasCompilePayloadLike,
  docType: DocumentType,
  createdAt: number,
  updatedAt: number,
): VersoDocument {
  return {
    schemaVersion: 1,
    id: payload.id,
    title: payload.title,
    bodyJson: payload.bodyJson,
    bodyText: payload.bodyText,
    docType,
    metadata: cleanMetadata(payload.metadata),
    createdAt,
    updatedAt,
  };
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
    { id: "pure-focus", title: "Pure focus mode", category: "View", keywords: ["distraction free typewriter timer goal zen"] },
    { id: "present", title: "Present document", category: "View", keywords: ["slides reading"] },
    { id: "reader", title: "Reader mode", category: "View", keywords: ["read reading teleprompter scroll"] },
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
  } else {
    // Voice notes (G2 variant) for the prose types: spoken notes
    // pinned to a section, without forcing metronome/beat controls.
    // Private entries still get the tab — takes record encrypted
    // under the session passphrase while unlocked (lane I2), and the
    // strip itself disables recording with the reason shown while
    // locked.
    commands.push({
      id: "tool:voice",
      title: "Voice notes: record spoken notes",
      category: "Tools",
      keywords: ["record mic voice note audio dictate"],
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
  // Book-shaped compile of the open document (L3). Offered for private
  // entries too: the palette only exists on the unlocked canvas, and
  // opening/building re-checks the session gate before any plaintext
  // is compiled or shared.
  commands.push({
    id: "compile",
    title: canvasCompileLabel(docType),
    category: "Export",
    keywords: ["compile manuscript songbook screenplay book contents"],
  });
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
/** Imported-beat state the armed remove-privacy confirm names (I4). */
export type RemovePrivacyBeatState = "encrypted" | "plaintext" | "absent";

export function removePrivacyConfirmData(
  title: string,
  encryptedTakeCount?: number | null,
  beatState?: RemovePrivacyBeatState | null,
): RemovePrivacyConfirm {
  const name = title.trim() ? `“${title.trim()}”` : "this entry";
  // Encrypted voice takes are decrypted to plain text as part of
  // removing privacy (lane I2) — the confirm names the exact count
  // when the canvas has checked, and never implies they stay
  // encrypted under a passphrase the plain document no longer asks
  // for (that would strand them unplayable).
  const takeWarning =
    encryptedTakeCount === undefined || encryptedTakeCount === null
      ? "Any encrypted voice takes for this document will be decrypted to readable plain text too, so they stay playable. If a take cannot be decrypted, privacy removal stops and the document stays private."
      : encryptedTakeCount === 0
        ? "This document has no encrypted voice takes, so no take audio changes."
        : `${encryptedTakeCount} encrypted voice take${encryptedTakeCount === 1 ? "" : "s"} will be decrypted to readable plain text too, so ${encryptedTakeCount === 1 ? "it stays" : "they stay"} playable. If a take cannot be decrypted, privacy removal stops and the document stays private.`;
  // Same honesty for the imported beat (J3/I4): an encrypted beat is
  // decrypted to plain text as part of removing privacy, never left
  // stranded under a passphrase the plain document no longer asks for.
  const beatWarning =
    beatState === undefined || beatState === null
      ? "If this document has an encrypted imported beat, it will be decrypted to readable plain text too, so it stays playable. If the beat cannot be decrypted, privacy removal stops and the document stays private."
      : beatState === "absent"
        ? "This document has no imported beat, so no beat audio changes."
        : beatState === "plaintext"
          ? "Its imported beat is already stored unencrypted, so no beat audio changes."
          : "Its encrypted imported beat will be decrypted to readable plain text too, so it stays playable. If the beat cannot be decrypted, privacy removal stops and the document stays private.";
  const warnings = [
    `${name} will be stored as readable plain text on this device. Anyone who can open the app, a device backup, or an exported file can read it — no passphrase will be asked.`,
    "Its real title and text will show in the library and in search, instead of “Private entry”.",
    "Snapshots, clips, people/places, and text analysis become possible for this document again, and anything captured that way is stored as plain text outside the document.",
    takeWarning,
    beatWarning,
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

/* ------------------------------------------------------------------ */
/* Autosave retry + doc-switch lock (lane G3 hardening)                */
/* ------------------------------------------------------------------ */

/**
 * Backoff before automatically retrying a failed autosave, by
 * consecutive-failure count (0 = first failure). Bounded: after the
 * last delay the screen stops retrying on its own and the manual
 * retry / leave prompt owns it — a permanently failing store (full
 * disk, revoked permission) must not spin forever, and a transient
 * failure (bridge hiccup, momentary lock contention) should heal
 * without Jane noticing. Any new edit or manual flush resets the
 * count in the screen.
 */
const SAVE_RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000] as const;

export function saveRetryDelayMs(consecutiveFailures: number): number | null {
  if (!Number.isInteger(consecutiveFailures) || consecutiveFailures < 0) {
    return null;
  }
  return SAVE_RETRY_DELAYS_MS[consecutiveFailures] ?? null;
}

/**
 * Whether a failed save is worth an automatic retry. A locked private
 * document will still be locked in a second — retrying would just
 * re-refuse (and the lock handler has already dropped the plaintext);
 * everything else (storage/bridge errors, stale-session passphrase
 * races) may succeed on the next attempt.
 */
export function isRetryableSaveError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code !== "PRIVATE_LOCKED_SAVE" && code !== "LOCKED";
}

/**
 * Deferred lock-on-leave registry, keyed by session object + document
 * id. Leaving the canvas (back to library, rapid doc switch — the
 * canvas is keyed by documentId, so a switch unmounts it) must lock a
 * private document: previously it stayed unlocked in the app session
 * until the 5-minute idle timeout, readable via the journal home.
 * The lock is deferred one macrotask so a same-document remount
 * (React StrictMode's dev double-effect, or an immediate reopen)
 * cancels it instead of locking the document Jane just reopened;
 * opening a different document does not cancel the previous lock.
 * The screen flushes the pending save before scheduling this, and
 * prepareSave captures the passphrase synchronously, so the deferred
 * lock cannot strand an in-flight encrypted save.
 */
const deferredLocks = new WeakMap<
  object,
  Map<string, ReturnType<typeof setTimeout>>
>();

export function scheduleDeferredLock(
  owner: object,
  documentId: string,
  lock: () => void,
  delayMs = 0,
): void {
  cancelDeferredLock(owner, documentId);
  let byId = deferredLocks.get(owner);
  if (!byId) {
    byId = new Map();
    deferredLocks.set(owner, byId);
  }
  const timer = setTimeout(() => {
    byId.delete(documentId);
    lock();
  }, delayMs);
  byId.set(documentId, timer);
}

/** Cancel a pending deferred lock; true when one was pending. */
export function cancelDeferredLock(owner: object, documentId: string): boolean {
  const byId = deferredLocks.get(owner);
  const timer = byId?.get(documentId);
  if (!byId || timer === undefined) return false;
  clearTimeout(timer);
  byId.delete(documentId);
  return true;
}

/* ------------------------------------------------------------------ */
/* Large-document render economy (lane G3)                              */
/* ------------------------------------------------------------------ */

/** Element-wise equality so unchanged rhyme groups keep identity. */
export function rhymeGroupsEqual(
  a: readonly (number | null)[],
  b: readonly (number | null)[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Section-list equality: typing inside a section produces a fresh
 * SectionInfo[] per keystroke with identical contents; reusing the
 * previous array keeps the structure rail from re-rendering.
 */
export function sectionsEqual(
  a: readonly SectionInfo[],
  b: readonly SectionInfo[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.kind !== y.kind ||
      x.label !== y.label ||
      x.startLine !== y.startLine ||
      x.lineCount !== y.lineCount
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Last word of a document, for the Word Lab seed. Scans backwards
 * from the end (word + trailing whitespace only) instead of trimming
 * and regex-matching a copy of the whole bodyText — opening Word Lab
 * on a 100k-word document previously copied ~700KB to find one word,
 * and did so even when a selection already supplied the seed.
 */
export function lastWordOfText(text: string): string {
  const isLetter = (code: number) =>
    (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  let end = text.length;
  while (end > 0 && !isLetter(text.charCodeAt(end - 1))) end--;
  if (end === 0) return "";
  let start = end;
  for (;;) {
    while (start > 0 && isLetter(text.charCodeAt(start - 1))) start--;
    const apostrophe = text[start - 1];
    if (
      start >= 2 &&
      (apostrophe === "'" || apostrophe === "’") &&
      isLetter(text.charCodeAt(start - 2))
    ) {
      start -= 1;
      continue;
    }
    break;
  }
  return text.slice(start, end);
}

/**
 * Analysis debounce by document size. Analysis ships the whole text
 * to the bridge and returns per-line results, then re-decorates;
 * on a book-length document that round trip should not fire on every
 * 400ms typing pause. Small documents keep the snappy 400ms.
 */
export function analysisDebounceMs(textLength: number): number {
  if (!Number.isFinite(textLength) || textLength <= 0) return 400;
  return 400 + Math.min(800, Math.floor(textLength / 1000));
}

/* ------------------------------------------------------------------ */
/* Pure Focus Mode (lane G3, Jane 2026-12-28)                          */
/*                                                                     */
/* Universal across docTypes: song/novel/poem/screenplay/journal/      */
/* general all get chrome-free writing, stage-light dimming and        */
/* typewriter scrolling; only the stats vocabulary differs per type.  */
/* Pure math here so enter/exit/timer/goal/typewriter behavior is      */
/* unit-tested without a DOM.                                          */
/* ------------------------------------------------------------------ */

/**
 * Where the current line sits in the visible editor, as a fraction of
 * container height. Tall portrait: 42% (comfortable, context above
 * and below). Short landscape (360-412px tall, keyboard up): keep at
 * least ~96px of context above the line without pushing it into the
 * keyboard, so the fraction grows as height shrinks, capped at 55%.
 */
export { typewriterFraction } from "../editor/camera";

/**
 * Chrome auto-hide gate (1.2.1 device bug): hiding every control
 * 1.2s after typing in the normal canvas looked exactly like Pure
 * Focus forcing itself open, and re-hid chrome after exit so exit
 * never stuck. Auto-hide belongs to stage-light Focus Mode only —
 * never normal canvas, never Pure Focus (its own class hides
 * chrome), never with tools open or reduced motion.
 */
export function shouldAutoHideChrome(input: {
  focusMode: boolean;
  pureFocus: boolean;
  toolsOpen: boolean;
  reducedMotion: boolean;
}): boolean {
  return (
    input.focusMode &&
    !input.pureFocus &&
    !input.toolsOpen &&
    !input.reducedMotion
  );
}

/**
 * ScrollTop that places the cursor line at `fraction` of the visible
 * container. Inputs are viewport coordinates (getBoundingClientRect /
 * coordsAtPos); result is clamped at 0 (never scrolls above the
 * document start — the surface's bottom padding provides the room to
 * lift the last line). Returns null when already within 2px, so the
 * caller can skip a no-op scroll (no jitter while typing mid-line).
 */
export function typewriterScrollTop(input: {
  scrollTop: number;
  cursorTop: number;
  containerTop: number;
  containerHeight: number;
  fraction?: number;
}): number | null {
  const { scrollTop, cursorTop, containerTop, containerHeight } = input;
  if (
    ![scrollTop, cursorTop, containerTop, containerHeight].every(
      Number.isFinite,
    ) ||
    containerHeight <= 0
  ) {
    return null;
  }
  const fraction = input.fraction ?? typewriterFraction(containerHeight);
  const target =
    scrollTop + (cursorTop - containerTop) - containerHeight * fraction;
  const clamped = Math.max(0, target);
  return Math.abs(clamped - scrollTop) < 2 ? null : clamped;
}

/** Session timer label: m:ss, or h:mm:ss past an hour. */
export function formatSessionTime(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const ss = String(seconds).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${ss}`
    : `${minutes}:${ss}`;
}

export interface PureFocusHud {
  timerLabel: string;
  /** e.g. "+120 words this session" (negative edits shown honestly). */
  sessionWordsLabel: string;
  /** e.g. "1,240 / 2,000 words · 62%" or null without a goal. */
  goalLabel: string | null;
}

export function pureFocusHud(input: {
  elapsedMs: number;
  wordsAtStart: number;
  wordCount: number;
  goalWords?: number | null;
}): PureFocusHud {
  const delta = input.wordCount - input.wordsAtStart;
  const sessionWordsLabel =
    delta === 0
      ? "0 words this session"
      : `${delta > 0 ? "+" : "−"}${Math.abs(delta).toLocaleString()} ${
          Math.abs(delta) === 1 ? "word" : "words"
        } this session`;
  let goalLabel: string | null = null;
  if (input.goalWords && input.goalWords > 0) {
    const percent = Math.min(
      100,
      Math.floor((input.wordCount / input.goalWords) * 100),
    );
    goalLabel = `${input.wordCount.toLocaleString()} / ${input.goalWords.toLocaleString()} words · ${percent}%`;
  }
  return {
    timerLabel: formatSessionTime(input.elapsedMs),
    sessionWordsLabel,
    goalLabel,
  };
}

/**
 * Editor text-column width for a viewport, mirroring editor.css
 * (surface max-width 42rem = 672px at the default root size, inline
 * padding clamp(12px, 4vw, 20px) per side, section gutter
 * clamp(40px, 11vw, 54px)). Exists so the per-viewport phone-fit
 * audit is a test, not a vibe: every Android class from 320px phones
 * to 800px tablets keeps a readable column, and tablets center the
 * capped column instead of stretching lines edge to edge.
 */
export function editorTextColumnWidth(viewportWidth: number): number {
  const surface = Math.min(viewportWidth, 672);
  const padding = Math.min(20, Math.max(12, viewportWidth * 0.04));
  const gutter = Math.min(54, Math.max(40, viewportWidth * 0.11));
  return Math.max(0, surface - padding * 2 - gutter - 3);
}

/* ------------------------------------------------------------------ */
/* Canvas integration (lane IB: audio privacy, reader, slang, goals)  */
/* ------------------------------------------------------------------ */

/**
 * Which PerformanceStrip variant a document type gets. Song/poem keep
 * the full performance strip (metronome/beat/takes); novel,
 * screenplay, journal, and general get voice notes (recorder + takes
 * only, no music controls forced) — G2/G-D1.
 */
export function audioVariantForDocType(
  docType: DocumentType,
): "performance" | "voice-notes" {
  return docType === "song" || docType === "poem"
    ? "performance"
    : "voice-notes";
}

/**
 * P0 privacy gate (G-Pr1), resolved by encrypted take storage (H1)
 * + canvas wiring (lane I2): a private document WITH privateTakes
 * wired records AES-GCM ciphertext under the session passphrase, so
 * there is no blanket disabled reason — the strip derives the
 * locked-state reason itself and refuses every encrypted operation
 * while locked. The blanket reason remains only for the defensive
 * "private but encrypted access not wired" state, where recording
 * would store plaintext audio outside the document's encryption.
 * Returns undefined when recording may proceed.
 */
export function recordDisabledReasonFor(
  isPrivate: boolean,
  docType: DocumentType,
  privateTakesWired = false,
): string | undefined {
  if (!isPrivate || privateTakesWired) return undefined;
  const subject =
    docType === "journal" ? "this private entry's encryption" : "this private document's encryption";
  return (
    `Recording is off for private documents until encrypted take ` +
    `storage is available here: voice takes would be stored ` +
    `unencrypted on this device, outside ${subject}. ` +
    `Existing takes can still be played, exported, or deleted — ` +
    `they are not encrypted either.`
  );
}

/* ------------------------------------------------------------------ */
/* Encrypted private takes wiring (lane I2, H1 contract)              */
/* ------------------------------------------------------------------ */

/** Structural slice of PrivateDocumentSession the take adapter needs. */
export interface PrivateTakeSessionLike {
  passphraseFor: (documentId: string) => string | undefined;
  subscribe: (
    listener: (event: { id: string }) => void,
  ) => () => void;
  touch: (documentId: string) => boolean;
}

/**
 * Live encrypted-take access for PerformanceStrip (structurally the
 * audio layer's PrivateTakeAccess). The passphrase is pulled from
 * the session on every call — never snapshotted into React state or
 * props — so lazy auto-lock expiry fails closed, and lock events
 * reach the strip promptly so it drops cached keys and stops
 * decrypted playback.
 */
export interface PrivateTakeAccessLike {
  documentId: string;
  passphraseFor: (documentId: string) => string | undefined;
  subscribeLock: (listener: (documentId: string) => void) => () => void;
  touch: (documentId: string) => void;
}

/**
 * Adapter for a private document, or undefined for a non-private one
 * (its takes stay plaintext like the document, honestly labeled by
 * the strip). Memoize the result in the screen: a fresh object per
 * render would resubscribe/relist the strip on every keystroke.
 */
export function privateTakeAccessFor(
  session: PrivateTakeSessionLike,
  documentId: string,
  isPrivate: boolean,
): PrivateTakeAccessLike | undefined {
  if (!isPrivate) return undefined;
  return {
    documentId,
    passphraseFor: (id) => session.passphraseFor(id),
    subscribeLock: (listener) =>
      session.subscribe((event) => listener(event.id)),
    touch: (id) => {
      session.touch(id);
    },
  };
}

/** Structural take-migration result (audio layer's TakeMigrationResult). */
export interface TakeMigrationSummary {
  converted: number;
  reencrypted: number;
  decrypted: number;
  alreadyCurrent: number;
  failed: readonly string[];
}

export interface TakeMigrationProgressLike {
  done: number;
  total: number;
  failed: number;
}

/** Structural slice of the take store the privacy flows migrate with. */
export interface TakeMigrationStoreLike {
  encryptLegacyTakes: (
    documentId: string,
    access: PrivateTakeAccessLike,
    options?: {
      onProgress?: (progress: TakeMigrationProgressLike) => void;
    },
  ) => Promise<TakeMigrationSummary>;
  reencryptTakes: (
    documentId: string,
    oldPassphrase: string,
    newPassphrase: string,
    options?: {
      onProgress?: (progress: TakeMigrationProgressLike) => void;
    },
  ) => Promise<TakeMigrationSummary>;
  decryptTakesToPlaintext: (
    documentId: string,
    access: PrivateTakeAccessLike,
    options?: {
      onProgress?: (progress: TakeMigrationProgressLike) => void;
    },
  ) => Promise<TakeMigrationSummary>;
}

function takeCount(count: number): string {
  return `${count} voice take${count === 1 ? "" : "s"}`;
}

function migrationTotal(result: TakeMigrationSummary): number {
  return (
    result.converted +
    result.reencrypted +
    result.decrypted +
    result.alreadyCurrent +
    result.failed.length
  );
}

export type LegacyTakeEncryptionOutcome =
  | {
      status: "complete";
      result: TakeMigrationSummary;
      /** Honest summary, or null when there were no takes at all. */
      message: string | null;
    }
  | {
      status: "partial" | "failed";
      result: TakeMigrationSummary | null;
      message: string;
    };

/**
 * Encrypt pre-privatization (legacy plaintext) takes after a document
 * goes private — or after a same-passphrase "change", which is the
 * other moment legacy takes can be swept under the live passphrase.
 * Failure honesty is the contract: a non-empty failed[] (or a thrown
 * migration) is reported as takes still stored unencrypted, never
 * folded into a blanket "encrypted" claim.
 */
export async function runLegacyTakeEncryption(input: {
  store: TakeMigrationStoreLike;
  documentId: string;
  access: PrivateTakeAccessLike;
  context: "make-private" | "passphrase-change";
  onProgress?: (progress: TakeMigrationProgressLike) => void;
}): Promise<LegacyTakeEncryptionOutcome> {
  const lead =
    input.context === "make-private"
      ? "This document is private now"
      : "The passphrase is unchanged";
  let result: TakeMigrationSummary;
  try {
    result = await input.store.encryptLegacyTakes(
      input.documentId,
      input.access,
      { onProgress: input.onProgress },
    );
  } catch {
    return {
      status: "failed",
      result: null,
      message:
        `${lead}, but its existing voice takes could not be checked ` +
        `or encrypted, so any takes recorded before it went private ` +
        `are still stored unencrypted. Open the takes list and use ` +
        `Encrypt on each “Not encrypted” take, or delete them.`,
    };
  }
  const total = migrationTotal(result);
  if (result.failed.length > 0) {
    return {
      status: "partial",
      result,
      message:
        `${lead}, but ${result.failed.length} of ${takeCount(total)} ` +
        `could not be encrypted and ${result.failed.length === 1 ? "is" : "are"} ` +
        `still stored unencrypted on this device. Open the takes list ` +
        `and use Encrypt on each “Not encrypted” take, or delete them — ` +
        `do not assume they are protected.`,
    };
  }
  if (total === 0) return { status: "complete", result, message: null };
  const parts: string[] = [];
  if (result.converted > 0) {
    parts.push(
      `${takeCount(result.converted)} recorded before privatizing ` +
        `${result.converted === 1 ? "is" : "are"} now encrypted too`,
    );
  }
  if (result.alreadyCurrent > 0) {
    parts.push(
      `${takeCount(result.alreadyCurrent)} ${result.alreadyCurrent === 1 ? "was" : "were"} already encrypted under this passphrase`,
    );
  }
  return {
    status: "complete",
    result,
    message: `${parts.join("; ")}.`,
  };
}

export type RemovePrivacyTakeOutcome =
  | {
      status: "complete";
      result: TakeMigrationSummary;
      message: string | null;
    }
  | {
      status: "partial" | "failed";
      result: TakeMigrationSummary | null;
      message: string;
    };

/**
 * Decrypt a document's encrypted takes to plaintext BEFORE its
 * privacy is removed (explicit confirm already given, document
 * unlocked). The caller must abort the removal unless this returns
 * "complete": a failed take stays encrypted under the old
 * passphrase, and a plain document would never ask for that
 * passphrase again — the take would be stranded unplayable.
 * Takes decrypted before a failure are plaintext inside a still-
 * private document; the message says so (the strip badges them
 * “Not encrypted” with an Encrypt action).
 */
export async function runRemovePrivacyTakeDecryption(input: {
  store: TakeMigrationStoreLike;
  documentId: string;
  access: PrivateTakeAccessLike;
  onProgress?: (progress: TakeMigrationProgressLike) => void;
}): Promise<RemovePrivacyTakeOutcome> {
  let result: TakeMigrationSummary;
  try {
    result = await input.store.decryptTakesToPlaintext(
      input.documentId,
      input.access,
      { onProgress: input.onProgress },
    );
  } catch {
    return {
      status: "failed",
      result: null,
      message:
        "Privacy was not removed: the encrypted voice takes could " +
        "not be checked or decrypted, so the document stays private " +
        "and its takes stay encrypted. Try again while it is unlocked.",
    };
  }
  if (result.failed.length > 0) {
    const decryptedNote =
      result.decrypted > 0
        ? ` ${takeCount(result.decrypted)} ${result.decrypted === 1 ? "was" : "were"} already decrypted and ${result.decrypted === 1 ? "is" : "are"} now stored unencrypted inside this still-private document (badged “Not encrypted” in the takes list, where Encrypt can re-protect ${result.decrypted === 1 ? "it" : "them"}).`
        : "";
    return {
      status: "partial",
      result,
      message:
        `Privacy was not removed: ${result.failed.length} encrypted ` +
        `${result.failed.length === 1 ? "voice take" : "voice takes"} could not be ` +
        `decrypted, and removing privacy would strand ` +
        `${result.failed.length === 1 ? "it" : "them"} unplayable. The document ` +
        `stays private.${decryptedNote} Delete the damaged ` +
        `${result.failed.length === 1 ? "take" : "takes"} in the takes list, then try again.`,
    };
  }
  if (result.decrypted === 0) {
    return { status: "complete", result, message: null };
  }
  return {
    status: "complete",
    result,
    message:
      `${takeCount(result.decrypted)} decrypted to plain text with ` +
      `the document, so ${result.decrypted === 1 ? "it stays" : "they stay"} playable.`,
  };
}

export type PassphraseChangeTakeOutcome =
  | {
      status: "complete";
      result: TakeMigrationSummary;
      message: string | null;
    }
  | {
      /** Takes could not all move; document + takes are back on the old passphrase. */
      status: "rolled-back";
      result: TakeMigrationSummary | null;
      rollbackResult: TakeMigrationSummary | null;
      message: string;
    }
  | {
      /** Rollback itself could not finish: honest mixed state. */
      status: "partial";
      result: TakeMigrationSummary | null;
      rollbackResult: TakeMigrationSummary | null;
      message: string;
    };

/**
 * Re-encrypt takes for a passphrase change, after the document
 * itself has been saved under the new passphrase and while BOTH
 * passphrases are still known. If any take cannot move (failed[]
 * non-empty or the migration throws), the change is rolled back:
 * `rollbackDocument` re-encrypts + saves the document under the old
 * passphrase, reporting "rolled-back" only when session and stored
 * document are both back on it, "save-pending" when the session is
 * back on the old passphrase but the stored save still has to land
 * (autosave finishes it), and "failed" otherwise. Then takes are
 * re-encrypted new → old —
 * takes that never moved read as already-current under the old
 * passphrase, so the rollback is exact. Only when the rollback
 * itself cannot finish is the result an honest partial state, with
 * the retry that can complete it named. The old passphrase is
 * never silently stranded.
 */
export async function runPassphraseChangeTakeMigration(input: {
  store: TakeMigrationStoreLike;
  documentId: string;
  oldPassphrase: string;
  newPassphrase: string;
  rollbackDocument: () => Promise<
    "rolled-back" | "save-pending" | "failed"
  >;
  onProgress?: (progress: TakeMigrationProgressLike) => void;
}): Promise<PassphraseChangeTakeOutcome> {
  let result: TakeMigrationSummary | null = null;
  try {
    result = await input.store.reencryptTakes(
      input.documentId,
      input.oldPassphrase,
      input.newPassphrase,
      { onProgress: input.onProgress },
    );
  } catch {
    result = null;
  }
  if (result !== null && result.failed.length === 0) {
    const moved = result.reencrypted + result.converted;
    return {
      status: "complete",
      result,
      message:
        moved > 0
          ? `${takeCount(moved)} re-encrypted under the new passphrase.`
          : null,
    };
  }
  const failedCount = result?.failed.length ?? null;
  const documentRollback = await input
    .rollbackDocument()
    .catch((): "failed" => "failed");
  const documentRolledBack = documentRollback === "rolled-back";
  let rollbackResult: TakeMigrationSummary | null = null;
  try {
    rollbackResult = await input.store.reencryptTakes(
      input.documentId,
      input.newPassphrase,
      input.oldPassphrase,
      { onProgress: input.onProgress },
    );
  } catch {
    rollbackResult = null;
  }
  const takesRolledBack =
    rollbackResult !== null && rollbackResult.failed.length === 0;
  const failureLead =
    failedCount === null
      ? "The voice takes could not be re-encrypted"
      : `${failedCount} ${failedCount === 1 ? "voice take" : "voice takes"} could not be re-encrypted under the new passphrase`;
  if (documentRolledBack && takesRolledBack) {
    return {
      status: "rolled-back",
      result,
      rollbackResult,
      message:
        `${failureLead}, so the passphrase change was rolled back: ` +
        `the old passphrase still opens this document and its takes. ` +
        `Free up storage or delete any damaged takes in the takes ` +
        `list, then change the passphrase again.`,
    };
  }
  const stuckCount = rollbackResult?.failed.length ?? 0;
  const stuck =
    stuckCount > 0 && documentRollback !== "failed"
      ? ` ${stuckCount} ${stuckCount === 1 ? "take is" : "takes are"} still encrypted under the new passphrase while the document is back on the old one, so ${stuckCount === 1 ? "it shows" : "they show"} as a locked placeholder until the change is retried.`
      : stuckCount > 0
        ? ` ${stuckCount} ${stuckCount === 1 ? "take" : "takes"} could not be moved either way and may show as a locked placeholder.`
        : "";
  const documentNote =
    documentRollback === "rolled-back"
      ? "The document is back on the old passphrase."
      : documentRollback === "save-pending"
        ? "Keep the app open and save again so the document finishes returning to the old passphrase."
        : "The document itself could not be returned to the old passphrase, so it still opens with the new one.";
  return {
    status: "partial",
    result,
    rollbackResult,
    message:
      `${failureLead}, and rolling the change back did not fully ` +
      `finish. ${documentNote}${stuck} Changing the passphrase to ` +
      `the new one again will retry moving every take.`,
  };
}

/* ------------------------------------------------------------------ */
/* Encrypted imported beat wiring (lane I4, J3 contract)              */
/*                                                                     */
/* The beat is a single record whose migration ops throw on failure   */
/* (beatStore.ts), so these helpers turn each throw into the same     */
/* honest outcome shape the take migrations report. They run beside   */
/* the take calls in CanvasScreen's three privacy flows, in the same  */
/* order relative to the document save: encrypt only after the        */
/* private save lands, re-encrypt while both passphrases are known,   */
/* decrypt before the document goes plain (abort on failure).         */
/* ------------------------------------------------------------------ */

/** Structural beat-migration result (audio layer's BeatMigrationOutcome). */
export interface BeatMigrationSummary {
  status:
    | "absent"
    | "converted"
    | "reencrypted"
    | "decrypted"
    | "already-current";
}

/** Structural slice of the beat store the privacy flows migrate with. */
export interface BeatMigrationStoreLike {
  encryptBeat: (
    documentId: string,
    access: PrivateTakeAccessLike,
  ) => Promise<BeatMigrationSummary>;
  reencryptBeat: (
    documentId: string,
    oldPassphrase: string,
    newPassphrase: string,
  ) => Promise<BeatMigrationSummary>;
  decryptBeatToPlaintext: (
    documentId: string,
    access: PrivateTakeAccessLike,
  ) => Promise<BeatMigrationSummary>;
}

export type BeatEncryptionOutcome =
  | {
      status: "complete";
      result: BeatMigrationSummary;
      /** Honest summary, or null when there is no beat at all. */
      message: string | null;
    }
  | { status: "failed"; result: null; message: string };

/**
 * Encrypt a pre-privatization (legacy plaintext) beat after a
 * document goes private — or after a same-passphrase "change", the
 * other moment a legacy beat can be swept under the live passphrase.
 * A throw is reported as a beat that may still be stored
 * unencrypted, never folded into a blanket "encrypted" claim.
 */
export async function runBeatEncryption(input: {
  store: BeatMigrationStoreLike;
  documentId: string;
  access: PrivateTakeAccessLike;
  context: "make-private" | "passphrase-change";
}): Promise<BeatEncryptionOutcome> {
  const lead =
    input.context === "make-private"
      ? "This document is private now"
      : "The passphrase is unchanged";
  let result: BeatMigrationSummary;
  try {
    result = await input.store.encryptBeat(input.documentId, input.access);
  } catch {
    return {
      status: "failed",
      result: null,
      message:
        `${lead}, but its imported beat could not be encrypted, so ` +
        `if one is saved it may still be stored unencrypted on this ` +
        `device. Open Performance and use Encrypt beat if it shows ` +
        `“Not encrypted”, or remove the beat — do not assume it is ` +
        `protected.`,
    };
  }
  switch (result.status) {
    case "absent":
      return { status: "complete", result, message: null };
    case "converted":
      return {
        status: "complete",
        result,
        message: "Its imported beat is now encrypted too.",
      };
    case "already-current":
      return {
        status: "complete",
        result,
        message:
          "Its imported beat was already encrypted under this passphrase.",
      };
    default:
      // reencrypted/decrypted cannot come from encryptBeat; treat any
      // surprise status as complete-with-no-claim rather than
      // inventing copy for a state the store does not produce.
      return { status: "complete", result, message: null };
  }
}

export type RemovePrivacyBeatOutcome =
  | {
      status: "complete";
      result: BeatMigrationSummary;
      message: string | null;
    }
  | { status: "failed"; result: null; message: string };

/**
 * Decrypt an encrypted beat to plaintext BEFORE its document's
 * privacy is removed (explicit confirm already given, document
 * unlocked). The caller must abort the removal unless this returns
 * "complete": a beat still encrypted under the old passphrase would
 * be stranded unplayable by a plain document that never asks for
 * that passphrase again. `takesDecrypted` names the partial state
 * honestly when voice takes were already decrypted before the beat
 * failed — they sit unencrypted inside the still-private document.
 */
export async function runRemovePrivacyBeatDecryption(input: {
  store: BeatMigrationStoreLike;
  documentId: string;
  access: PrivateTakeAccessLike;
  takesDecrypted?: boolean;
}): Promise<RemovePrivacyBeatOutcome> {
  let result: BeatMigrationSummary;
  try {
    result = await input.store.decryptBeatToPlaintext(
      input.documentId,
      input.access,
    );
  } catch {
    const takesNote = input.takesDecrypted
      ? " Voice takes already decrypted are now stored unencrypted inside this still-private document (badged “Not encrypted” in the takes list, where Encrypt can re-protect them)."
      : "";
    return {
      status: "failed",
      result: null,
      message:
        "Privacy was not removed: the imported beat could not be " +
        "decrypted, and removing privacy would strand it unplayable " +
        `under the old passphrase. The document stays private.${takesNote} ` +
        "Remove the beat in Performance, then try again.",
    };
  }
  return {
    status: "complete",
    result,
    message:
      result.status === "decrypted"
        ? "Its imported beat was decrypted to plain text with the document, so it stays playable."
        : null,
  };
}

export type PassphraseChangeBeatOutcome =
  | {
      status: "complete";
      result: BeatMigrationSummary;
      message: string | null;
    }
  | {
      /** Beat could not move; document, takes and beat are back on the old passphrase. */
      status: "rolled-back";
      result: null;
      rollbackResult: BeatMigrationSummary | null;
      message: string;
    }
  | {
      /** Rollback itself could not finish: honest mixed state. */
      status: "partial";
      result: null;
      rollbackResult: BeatMigrationSummary | null;
      message: string;
    };

/**
 * Re-encrypt the beat for a passphrase change, after the document
 * and its takes have moved to the new passphrase and while BOTH
 * passphrases are still known. If the beat cannot move, the whole
 * change rolls back — document first, then takes new → old, then
 * the beat new → old (a beat that never moved reads as
 * already-current under the old passphrase, so the rollback is
 * exact). Only when the rollback itself cannot finish is the result
 * an honest partial state, with the retry that can complete it
 * named. The old passphrase is never silently stranded.
 */
export async function runPassphraseChangeBeatMigration(input: {
  beatStore: BeatMigrationStoreLike;
  takeStore: TakeMigrationStoreLike;
  documentId: string;
  oldPassphrase: string;
  newPassphrase: string;
  rollbackDocument: () => Promise<
    "rolled-back" | "save-pending" | "failed"
  >;
  onProgress?: (progress: TakeMigrationProgressLike) => void;
}): Promise<PassphraseChangeBeatOutcome> {
  let result: BeatMigrationSummary;
  try {
    result = await input.beatStore.reencryptBeat(
      input.documentId,
      input.oldPassphrase,
      input.newPassphrase,
    );
  } catch {
    const documentRollback = await input
      .rollbackDocument()
      .catch((): "failed" => "failed");
    let takeRollback: TakeMigrationSummary | null = null;
    try {
      takeRollback = await input.takeStore.reencryptTakes(
        input.documentId,
        input.newPassphrase,
        input.oldPassphrase,
        { onProgress: input.onProgress },
      );
    } catch {
      takeRollback = null;
    }
    let rollbackResult: BeatMigrationSummary | null = null;
    try {
      rollbackResult = await input.beatStore.reencryptBeat(
        input.documentId,
        input.newPassphrase,
        input.oldPassphrase,
      );
    } catch {
      rollbackResult = null;
    }
    const takesRolledBack =
      takeRollback !== null && takeRollback.failed.length === 0;
    if (
      documentRollback === "rolled-back" &&
      takesRolledBack &&
      rollbackResult !== null
    ) {
      return {
        status: "rolled-back",
        result: null,
        rollbackResult,
        message:
          "The imported beat could not be re-encrypted under the " +
          "new passphrase, so the passphrase change was rolled " +
          "back: the old passphrase still opens this document, its " +
          "voice takes, and its beat. Remove the beat in " +
          "Performance or free up storage, then change the " +
          "passphrase again.",
      };
    }
    const stuckTakes = takeRollback?.failed.length ?? 0;
    const stuck =
      (stuckTakes > 0
        ? ` ${stuckTakes} ${stuckTakes === 1 ? "take is" : "takes are"} still encrypted under the new passphrase and may show as a locked placeholder until the change is retried.`
        : "") +
      (rollbackResult === null
        ? " The beat could not be moved back either, so it may show as locked until the change is retried or the beat is removed in Performance."
        : "");
    const documentNote =
      documentRollback === "rolled-back"
        ? "The document is back on the old passphrase."
        : documentRollback === "save-pending"
          ? "Keep the app open and save again so the document finishes returning to the old passphrase."
          : "The document itself could not be returned to the old passphrase, so it still opens with the new one.";
    return {
      status: "partial",
      result: null,
      rollbackResult,
      message:
        "The imported beat could not be re-encrypted under the new " +
        `passphrase, and rolling the change back did not fully finish. ${documentNote}${stuck} ` +
        "Changing the passphrase to the new one again will retry moving the beat and every take.",
    };
  }
  return {
    status: "complete",
    result,
    message:
      result.status === "reencrypted"
        ? "Its imported beat was re-encrypted under the new passphrase."
        : result.status === "converted"
          ? "Its imported beat is now encrypted under the new passphrase."
          : null,
  };
}

/**
 * Overrides handed to text analysis: the built-in slang seed merged
 * UNDER the writer's taught pronunciations (user always wins), so
 * slang lines stop reading "estimated" in canvas stats/flow (G-D2).
 * WordLab search already merged this way; analysis now matches.
 * FlowView receives the raw user overrides instead — it seed-merges
 * internally for its internal-rhyme coverage.
 */
export function analysisOverrides(
  userOverrides: PronunciationOverrides,
): PronunciationOverrides {
  return mergePronunciationOverrides(userOverrides);
}

/**
 * Build the ReaderMode input without ever leaking private plaintext
 * (G9 contract):
 * - non-private: the current readable fields, with any stray
 *   private/crypto keys stripped so the reader cannot mistake it
 *   for a locked document;
 * - private + unlocked in the session: plaintext ONLY inside
 *   `unlockedContent`, top-level stored fields omitted entirely;
 * - private + locked (or unlock state unknown): no title, no body,
 *   no inner metadata — just `{ private: true }`, so the reader
 *   renders its locked state and has nothing stored to read.
 * `unlocked` must be the session's live fact, never assumed from
 * the screen merely showing text.
 */
export function buildReaderInput(input: {
  id: string;
  title: string;
  docType: DocumentType;
  metadata: DocumentMetadataV3 | DocumentMetadata;
  isPrivate: boolean;
  unlocked: boolean;
  bodyJson: string;
  bodyText: string;
}): ReaderDocumentInput {
  if (!input.isPrivate) {
    return {
      id: input.id,
      title: input.title,
      docType: input.docType,
      metadata: cleanMetadata(input.metadata),
      bodyJson: input.bodyJson,
      bodyText: input.bodyText,
    };
  }
  if (!input.unlocked) {
    return {
      id: input.id,
      title: "",
      docType: input.docType,
      metadata: { private: true },
      unlockedContent: null,
    };
  }
  return {
    id: input.id,
    title: input.title,
    docType: input.docType,
    metadata: { ...cleanMetadata(input.metadata), private: true },
    unlockedContent: {
      title: input.title,
      bodyJson: input.bodyJson,
      bodyText: input.bodyText,
    },
  };
}

/**
 * Toolbar scroll affordance (G-P1): whether more tools hide off
 * either edge of the horizontally scrolling toolbar. A 1px epsilon
 * absorbs sub-pixel scroll positions so the fade/chevron does not
 * stick at the end. Non-finite/degenerate metrics report no
 * affordance rather than a permanent fake cue.
 */
export function toolbarScrollAffordance(metrics: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}): { canScrollLeft: boolean; canScrollRight: boolean } {
  const { scrollLeft, scrollWidth, clientWidth } = metrics;
  if (
    ![scrollLeft, scrollWidth, clientWidth].every(Number.isFinite) ||
    clientWidth <= 0 ||
    scrollWidth <= clientWidth
  ) {
    return { canScrollLeft: false, canScrollRight: false };
  }
  return {
    canScrollLeft: scrollLeft > 1,
    canScrollRight: scrollLeft + clientWidth < scrollWidth - 1,
  };
}

/* ---------------- Daily / session writing goals (G-D3) ----------------
 *
 * Persistence decision: per-document localStorage, NOT document
 * metadata. Metadata is capped (16,384 JSON chars / 32 keys in the
 * bridge validator) and travels in exports/backups/sync; a
 * WritingDay history (up to 3,660 sanitized days, ~128 KB worst
 * case) would blow the cap and bloat every save. Daily/session
 * goals + history are device-local writing stats, so they live
 * under one key per document id, additive and corrupt-safe: any
 * unparseable or malformed value reads back as empty goals, never
 * a crash, and unknown fields are dropped on the next save.
 *
 * Privacy: this store is plaintext, so it is never written for a
 * private document (word-count history would leak activity outside
 * the encryption) and any pre-privatization entry is deleted when
 * the document is opened private or made private. The total word
 * goal stays in metadata, inside the encryption for private docs.
 */

export interface WritingGoals {
  dailyGoalWords: number | null;
  sessionGoalWords: number | null;
  writingDays: WritingDay[];
}

export const EMPTY_WRITING_GOALS: WritingGoals = {
  dailyGoalWords: null,
  sessionGoalWords: null,
  writingDays: [],
};

/** Structural subset of Storage so tests can pass a fake. */
export interface WritingGoalsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function writingGoalsStorageKey(documentId: string): string {
  return `versopad.writingGoals.v1.${encodeURIComponent(documentId)}`;
}

const MAX_WRITING_GOAL_WORDS = 10_000_000;

function cleanGoalWords(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const words = Math.trunc(value);
  return words >= 1 && words <= MAX_WRITING_GOAL_WORDS ? words : null;
}

/** Parse a goal input field: "" clears, a positive count sets. */
export function parseWritingGoalInput(
  raw: string,
): { ok: true; goal: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, goal: null };
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "Enter a whole number of words, or leave it blank to clear the goal." };
  }
  const goal = cleanGoalWords(Number(trimmed));
  if (goal === null) {
    return {
      ok: false,
      error: `Goals must be between 1 and ${MAX_WRITING_GOAL_WORDS.toLocaleString("en-US")} words.`,
    };
  }
  return { ok: true, goal };
}

/** Corrupt-safe parse of the stored JSON; anything off reads empty. */
export function parseWritingGoals(raw: string | null): WritingGoals {
  if (!raw) return { ...EMPTY_WRITING_GOALS, writingDays: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...EMPTY_WRITING_GOALS, writingDays: [] };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ...EMPTY_WRITING_GOALS, writingDays: [] };
  }
  const record = parsed as Record<string, unknown>;
  return {
    dailyGoalWords: cleanGoalWords(record.dailyGoalWords),
    sessionGoalWords: cleanGoalWords(record.sessionGoalWords),
    writingDays: sanitizeWritingDays(record.writingDays),
  };
}

export function serializeWritingGoals(goals: WritingGoals): string {
  return JSON.stringify({
    v: 1,
    dailyGoalWords: cleanGoalWords(goals.dailyGoalWords),
    sessionGoalWords: cleanGoalWords(goals.sessionGoalWords),
    writingDays: sanitizeWritingDays(goals.writingDays),
  });
}

export function loadWritingGoals(
  storage: WritingGoalsStorage | null,
  documentId: string,
): WritingGoals {
  if (!storage) return { ...EMPTY_WRITING_GOALS, writingDays: [] };
  try {
    return parseWritingGoals(storage.getItem(writingGoalsStorageKey(documentId)));
  } catch {
    return { ...EMPTY_WRITING_GOALS, writingDays: [] };
  }
}

/** Persist; false when storage is unavailable/full (goals stay in memory). */
export function saveWritingGoals(
  storage: WritingGoalsStorage | null,
  documentId: string,
  goals: WritingGoals,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(writingGoalsStorageKey(documentId), serializeWritingGoals(goals));
    return true;
  } catch {
    return false;
  }
}

export function clearWritingGoals(
  storage: WritingGoalsStorage | null,
  documentId: string,
): void {
  if (!storage) return;
  try {
    storage.removeItem(writingGoalsStorageKey(documentId));
  } catch {
    // Storage unavailable; nothing else can be done here.
  }
}

/**
 * Record a net word-count delta from editing against the writer's
 * local today. Zero/non-finite deltas are no-ops (same object back,
 * so callers can skip persistence); deletions clamp the day at 0
 * via recordWritingDay.
 */
export function recordWritingGoalsDelta(
  goals: WritingGoals,
  deltaWords: number,
  nowMs: number,
): WritingGoals {
  if (!Number.isFinite(deltaWords) || Math.trunc(deltaWords) === 0) {
    return goals;
  }
  const dateKey = localDateKey(nowMs);
  if (!dateKey) return goals;
  return {
    ...goals,
    writingDays: recordWritingDay(goals.writingDays, dateKey, deltaWords),
  };
}

/* ------------------------------------------------------------------ */
/* I5 wave-4: inbox idea -> section of the open document (K3).         */
/*                                                                     */
/* Ideas are plaintext local storage. Converting one into a private    */
/* document would copy plaintext across the encryption boundary in     */
/* the wrong direction and the section insert would have to run on     */
/* session plaintext, so private targets are gated off entirely —      */
/* the panel hides the action and this helper refuses before the       */
/* idea is marked converted.                                           */
/* ------------------------------------------------------------------ */

/** Structural shape of creative/inbox IdeaSectionPayload. */
export interface IdeaSectionInsert {
  kind: SectionKind;
  label: string;
  bodyText: string;
}

/**
 * Append an idea as a new final section of a serialized document.
 * Returns the new bodyJson, or null when the input is not a sectioned
 * document (stale/corrupt body — caller reopens the idea). Existing
 * section nodes pass through untouched; the new section's lines are
 * plain paragraphs, exactly the seed-body shape. An empty idea body
 * still yields one empty paragraph (editor section invariant).
 */
export function appendIdeaSectionToBodyJson(
  bodyJson: string,
  section: IdeaSectionInsert,
  idFactory: () => string,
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
  const id = idFactory();
  if (!id || nodes.some((n) => n.attrs?.id === id)) return null;
  const lines = section.bodyText.split("\n");
  const node = {
    type: "section",
    attrs: {
      id,
      kind: section.kind,
      label: section.label.trim() || sectionKindLabel(section.kind),
    },
    content: lines.map((line) =>
      line === ""
        ? { type: "paragraph" }
        : { type: "paragraph", content: [{ type: "text", text: line }] },
    ),
  };
  return JSON.stringify({ ...doc, content: [...nodes, node] });
}

/** Structural slice of creative InboxStore the conversion needs. */
export interface IdeaSectionStore {
  convertToSection(
    ideaId: string,
    options: { kind: SectionKind },
  ): IdeaSectionInsert & { ideaId: string };
  reopen(ideaId: string): unknown;
}

export const IDEA_SECTION_PRIVATE_REFUSAL =
  "Ideas can't be added as sections of a private entry — ideas are " +
  "stored as plain text, outside the entry's encryption. The idea " +
  "stays in your inbox.";

/**
 * Convert an idea to a section of the open document, mirroring the
 * library's convertIdea contract: convertToSection marks the idea
 * converted first, so any insert failure reopens it before the error
 * surfaces — an idea is never lost to a failed insert. Private
 * targets refuse before conversion, leaving the idea untouched.
 * `insert` returns false (or throws) when the section could not be
 * applied to the current body.
 */
export function convertIdeaToSectionWithReopen(
  store: IdeaSectionStore,
  ideaId: string,
  kind: SectionKind,
  target: { isPrivate: boolean },
  insert: (payload: IdeaSectionInsert & { ideaId: string }) => boolean,
): IdeaSectionInsert & { ideaId: string } {
  if (target.isPrivate) {
    throw new Error(IDEA_SECTION_PRIVATE_REFUSAL);
  }
  const payload = store.convertToSection(ideaId, { kind });
  let inserted = false;
  try {
    inserted = insert(payload);
  } catch (error) {
    try {
      store.reopen(ideaId);
    } catch {
      // Surface the original insert error either way.
    }
    throw error;
  }
  if (!inserted) {
    try {
      store.reopen(ideaId);
    } catch {
      // The refusal below is the honest surface either way.
    }
    throw new Error(
      "That idea couldn't be added as a section — the document may " +
        "have changed. The idea is back in your inbox.",
    );
  }
  return payload;
}

/**
 * Section-kind options for the inbox convert picker: the open
 * document's own kinds (WIRING §3), labelled. Default kind is the
 * first of those that reads as a capture bucket ("notes" when the
 * type offers it, else its first kind).
 */
export function ideaSectionKindOptions(
  docType: DocumentType,
): { value: SectionKind; label: string }[] {
  return SECTION_KINDS_BY_DOC_TYPE[docType].map((kind) => ({
    value: kind,
    label: sectionKindLabel(kind),
  }));
}

export function defaultIdeaSectionKind(docType: DocumentType): SectionKind {
  const kinds = SECTION_KINDS_BY_DOC_TYPE[docType];
  return kinds.includes("notes") ? "notes" : kinds[0];
}
