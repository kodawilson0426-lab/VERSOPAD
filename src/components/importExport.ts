/*
 * Export / import actions (lane 3 UI over lane 6 serializers in
 * src/export and lane 5 share/pick bridge functions).
 *
 * Import never overwrites: every parsed document is created new via
 * createDocument + saveDocument, per the M1 contract.
 */

import type { VersoDocument } from "../contract";
import { createDocument, saveDocument } from "../native/bridge";
import { pickTextFileM1, shareTextM1 } from "./m1Bridge";
import {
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

/** Serialize one document and hand it to the system share sheet. */
export async function exportDocument(
  doc: VersoDocument,
  format: ExportFormat,
): Promise<boolean> {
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
 * new document. Throws with a user-readable message on parse or
 * storage failure; documents created before a later failure stay
 * created (they are new copies, nothing existing is touched).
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
  const importedTitles: string[] = [];
  for (const incoming of parsed.documents) {
    const title = incoming.title.trim() || "Untitled import";
    const created = await createDocument(title);
    await saveDocument({
      id: created.id,
      title,
      bodyJson: incoming.bodyJson,
      bodyText: incoming.bodyText,
    });
    importedTitles.push(title);
  }
  return { cancelled: false, importedTitles, kind: parsed.kind };
}
