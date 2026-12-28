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
