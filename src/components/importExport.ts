/*
 * Export / import actions (lane 3 UI over lane 6 serializers in
 * src/export and lane 5 share/pick bridge functions).
 *
 * Import never overwrites: every parsed document is created new via
 * createDocument + saveDocument, per the M1 contract, and creation is
 * all-or-nothing (a failure rolls back rows this import created).
 *
 * Export guard (G6): this helper has no private-session access, so it
 * refuses private documents outright rather than risk handing stored
 * ciphertext — or worse, session plaintext — to a serializer. Private
 * export goes through the canvas flow, where prepareExport enforces
 * unlock + explicit confirmation (or ciphertext backup mode).
 */

import type { VersoDocument } from "../contract";
import { createDocument, deleteDocument, saveDocument } from "../native/bridge";
import { pickTextFileM1, shareTextM1 } from "./m1Bridge";
import {
  compileDocuments,
  compileSurfaceForDocType,
  planCompile,
  type CompileFormat,
  type CompileOptions,
  type CompilePlan,
  type CompileSurface,
} from "../export/compile";
import type { ExportFile } from "../export/docx";
import {
  createImportedDocuments,
  parseImport,
  serializeJsonBackup,
  serializeMarkdown,
  serializeTxt,
} from "../export";

export type ExportFormat = "txt" | "markdown" | "json";

const FORMAT_META: Record<
  ExportFormat,
  { extension: string; mimeType: string; label: string }
> = {
  txt: { extension: "txt", mimeType: "text/plain", label: "plain text" },
  markdown: { extension: "md", mimeType: "text/markdown", label: "Markdown" },
  json: {
    extension: "json",
    mimeType: "application/json",
    label: "JSON backup",
  },
};

export function exportFormatLabel(format: ExportFormat): string {
  return FORMAT_META[format].label;
}

function safeFilename(title: string, extension: string): string {
  const base =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "versopad-document";
  return `${base}.${extension}`;
}

/**
 * Serialize one document and hand it to the system share sheet.
 * Throws for a private document: plaintext export of a private entry
 * requires the session-guarded canvas flow (unlock + explicit
 * confirmation); this helper must never become a bypass.
 */
export async function exportDocument(
  doc: VersoDocument,
  format: ExportFormat,
): Promise<boolean> {
  if (doc.metadata?.private === true) {
    throw new Error(
      "Private entries export from the document screen, where unlock and confirmation are checked. Nothing was exported.",
    );
  }
  const text =
    format === "txt"
      ? serializeTxt(doc)
      : format === "markdown"
        ? serializeMarkdown(doc)
        : serializeJsonBackup([doc]);
  const meta = FORMAT_META[format];
  return shareTextM1({
    filename: safeFilename(doc.title, meta.extension),
    mimeType: meta.mimeType,
    text,
  });
}

export interface ImportOutcome {
  cancelled: boolean;
  /** Titles of the newly created documents (empty when cancelled). */
  importedTitles: string[];
  kind: "txt" | "markdown" | "json" | null;
}

/**
 * Pick a file, parse it, and create every document it contains as a
 * new document. Parsing is all-or-nothing and creation rolls back on
 * failure, so a malformed file or a storage error never leaves a
 * partial import behind and never touches an existing document.
 * Throws with a user-readable message on parse or storage failure.
 */
export async function importFromFile(): Promise<ImportOutcome> {
  const picked = await pickTextFileM1();
  if (picked.cancelled) {
    return { cancelled: true, importedTitles: [], kind: null };
  }
  const parsed = parseImport(picked.name, picked.text);
  if (!parsed.documents.length) {
    throw new Error(
      `“${picked.name}” didn’t contain any documents VersoPad could import.`,
    );
  }
  const entries = parsed.documents.map((incoming) => ({
    title: incoming.title.trim() || "Untitled import",
    bodyJson: incoming.bodyJson,
    bodyText: incoming.bodyText,
  }));
  await createImportedDocuments(entries, {
    create: async (entry) => (await createDocument(entry.title)).id,
    save: async (id, entry) => {
      await saveDocument({
        id,
        title: entry.title,
        bodyJson: entry.bodyJson,
        bodyText: entry.bodyText,
      });
    },
    remove: (id) => deleteDocument(id),
  });
  return {
    cancelled: false,
    importedTitles: entries.map((entry) => entry.title),
    kind: parsed.kind,
  };
}

/* ------------------------------------------------------------------ */
/* Manuscript compile (K2)                                             */
/* ------------------------------------------------------------------ */

export type { CompileFormat, CompileOptions, CompilePlan, CompileSurface };
export { compileSurfaceForDocType };

/**
 * Build a compiled manuscript/songbook/screenplay file (bytes +
 * filename + MIME) for the caller to share/save through the binary
 * bridge. Pure: no sharing happens here. Private documents are refused
 * outright — same guard as exportDocument above; private compile goes
 * through the session-guarded canvas flow. Coordinator UI: pick mode
 * and formats from compileSurfaceForDocType(doc.docType), collect
 * title/author/subtitle + document order, preview with
 * planCompiledExport, then buildCompiledExport and hand the bytes to
 * the existing binary share path.
 */
export function buildCompiledExport(
  docs: readonly VersoDocument[],
  format: CompileFormat,
  options: CompileOptions,
): ExportFile {
  return compileDocuments(docs, format, options);
}

/** Compile preview (chapter/song order, contents, breaks); no bytes. */
export function planCompiledExport(
  docs: readonly VersoDocument[],
  options: CompileOptions,
): CompilePlan {
  return planCompile(docs, options);
}
