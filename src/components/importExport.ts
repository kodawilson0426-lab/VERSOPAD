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
import {
  COMPILE_PRESETS,
  compileOptionsForPreset,
  defaultPresetForDocType,
  presetExportFilename,
  requireCompilePreset,
  resolvePresetFormat,
  type BuiltInCompilePresetId,
  type CompilePreset,
  type CompilePresetOverrides,
} from "../export/compilePresets";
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
  txt: { extension: "txt", mimeType: "text/plain", label: "Plain text (.txt) — not encrypted, anyone can read it" },
  markdown: { extension: "md", mimeType: "text/markdown", label: "Markdown (.md) — not encrypted, anyone can read it" },
  json: {
    extension: "json",
    mimeType: "application/json",
    label: "JSON backup (.json) — not encrypted, anyone can read it",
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

/* ------------------------------------------------------------------ */
/* Compile preset picker (wave-11 lane 2, export menu)                 */
/* ------------------------------------------------------------------ */

/*
 * The export menu's preset picker as a render-ready model: the menu
 * (Library/Canvas compile sheet) maps `options` to buttons and keeps
 * only the chosen id + format in its own state, re-calling
 * compilePresetPicker on every change so selection, the recommended
 * pick, disabled reasons, and the offered file formats can never
 * drift apart. Labels are plain words for writers — no "compile" or
 * "preset" in anything shown on screen; those words stay in code.
 * Building/planning go through the *WithPreset helpers below so the
 * pick the user sees is the assembly that actually runs (a poetry
 * collection is never labelled a songbook, screenplay stays PDF).
 */

export type { BuiltInCompilePresetId, CompilePreset, CompilePresetOverrides };

/** Heading shown above the picker in the export menu. */
export const COMPILE_PRESET_PICKER_LABEL = "What are you making?";

/** Plain on-screen name + one-line explanation per built-in preset. */
const PRESET_COPY: Record<
  BuiltInCompilePresetId,
  { label: string; description: string }
> = {
  manuscript: {
    label: "Manuscript",
    description:
      "A book with a title page and contents. Each chapter starts on a new page.",
  },
  songbook: {
    label: "Songbook",
    description:
      "A book of songs with a title page and contents. Each song starts on a new page.",
  },
  screenplay: {
    label: "Screenplay",
    description: "One script as a PDF, laid out like a screenplay.",
  },
  "poetry-collection": {
    label: "Poetry collection",
    description:
      "A book of poems with a title page and contents. Each poem starts on a new page.",
  },
};

/** Plain on-screen name for a compiled file format. */
const COMPILE_FORMAT_LABELS: Record<CompileFormat, string> = {
  docx: "Word document (.docx)",
  pdf: "PDF (.pdf)",
  epub: "Ebook (.epub)",
};

export function compilePresetLabel(id: BuiltInCompilePresetId): string {
  return PRESET_COPY[requireCompilePreset(id).id as BuiltInCompilePresetId]
    .label;
}

export function compileFormatLabel(format: CompileFormat): string {
  return COMPILE_FORMAT_LABELS[format];
}

export interface CompilePresetPickerOption {
  id: BuiltInCompilePresetId;
  /** Plain name for the button, e.g. "Poetry collection". */
  label: string;
  /** One plain sentence under the name. */
  description: string;
  selected: boolean;
  /** The pick that matches the document type being exported. */
  recommended: boolean;
  disabled: boolean;
  /** Why it cannot be picked right now; null when it can. */
  disabledReason: string | null;
  /** File formats this pick can be made in, in menu order. */
  formats: readonly CompileFormat[];
  defaultFormat: CompileFormat;
}

export interface CompilePresetFormatOption {
  format: CompileFormat;
  label: string;
  selected: boolean;
}

export interface CompilePresetPickerInput {
  /** Type of the document being exported; drives the recommended pick. */
  docType?: string;
  /** Documents being exported; count + shared type when docType is absent. */
  documents?: readonly { docType?: string }[];
  /** Overrides documents.length when the menu only knows the count. */
  documentCount?: number;
  /** Current pick; defaults to the recommended one. Unknown ids throw. */
  selectedPresetId?: string;
  /** Current format; kept when the pick offers it, else its default. */
  selectedFormat?: string;
}

export interface CompilePresetPicker {
  /** Heading for the picker group. */
  label: string;
  options: CompilePresetPickerOption[];
  selectedId: BuiltInCompilePresetId;
  selected: CompilePresetPickerOption;
  /** Formats for the selected pick, ready to render as buttons. */
  formatOptions: CompilePresetFormatOption[];
  /** Format to build in: the requested one, or the pick's default. */
  format: CompileFormat;
  /** False when the selected pick is disabled (see its reason). */
  canMakeFile: boolean;
}

function presetDisabledReason(
  preset: CompilePreset,
  documentCount: number,
): string | null {
  if (documentCount < 1) return "Pick at least one document first.";
  if (preset.maxDocuments !== null && documentCount > preset.maxDocuments) {
    return preset.id === "screenplay"
      ? "One script at a time. Pick just one document for a screenplay."
      : `This takes at most ${preset.maxDocuments} ` +
          `${preset.maxDocuments === 1 ? "document" : "documents"}.`;
  }
  return null;
}

/**
 * Build the export menu's preset picker: manuscript, songbook,
 * screenplay, and poetry collection, in that order, with the pick
 * matching the document type preselected (poems get the poetry
 * collection, not the songbook) and anything the current selection
 * cannot do disabled with a plain reason instead of failing later.
 */
export function compilePresetPicker(
  input: CompilePresetPickerInput = {},
): CompilePresetPicker {
  const documents = input.documents ?? [];
  // No count and no documents means the menu has not said yet; assume
  // the usual single-document export rather than disabling everything.
  const documentCount =
    input.documentCount ?? (input.documents ? documents.length : 1);
  if (!Number.isInteger(documentCount) || documentCount < 0) {
    throw new RangeError(
      `documentCount must be a whole number of 0 or more; got ${documentCount}.`,
    );
  }
  const sharedDocType =
    documents.length > 0 &&
    documents.every((doc) => doc.docType === documents[0].docType)
      ? documents[0].docType
      : undefined;
  const recommendedId = defaultPresetForDocType(
    input.docType ?? sharedDocType ?? "",
  ).id as BuiltInCompilePresetId;
  const selectedId = (
    input.selectedPresetId === undefined
      ? recommendedId
      : requireCompilePreset(input.selectedPresetId).id
  ) as BuiltInCompilePresetId;

  const options = COMPILE_PRESETS.map((preset): CompilePresetPickerOption => {
    const id = preset.id as BuiltInCompilePresetId;
    const disabledReason = presetDisabledReason(preset, documentCount);
    return {
      id,
      label: PRESET_COPY[id].label,
      description: PRESET_COPY[id].description,
      selected: id === selectedId,
      recommended: id === recommendedId,
      disabled: disabledReason !== null,
      disabledReason,
      formats: preset.formats,
      defaultFormat: preset.defaultFormat,
    };
  });
  const selected = options.find((option) => option.selected) ?? options[0];
  const format =
    input.selectedFormat !== undefined &&
    (selected.formats as readonly string[]).includes(input.selectedFormat)
      ? (input.selectedFormat as CompileFormat)
      : selected.defaultFormat;
  return {
    label: COMPILE_PRESET_PICKER_LABEL,
    options,
    selectedId,
    selected,
    formatOptions: selected.formats.map((candidate) => ({
      format: candidate,
      label: COMPILE_FORMAT_LABELS[candidate],
      selected: candidate === format,
    })),
    format,
    canMakeFile: !selected.disabled,
  };
}

/** Preview for the picked preset (order, contents, page breaks). */
export function planCompiledExportWithPreset(
  docs: readonly VersoDocument[],
  presetId: BuiltInCompilePresetId,
  overrides: CompilePresetOverrides = {},
): CompilePlan {
  return planCompile(
    docs,
    compileOptionsForPreset(presetId, overrides, {
      documentCount: docs.length,
    }),
  );
}

/**
 * Build the file for the picked preset. The format defaults to the
 * preset's own (screenplay is PDF-only and refuses anything else),
 * and the filename carries the preset's name — a poetry collection
 * leaves as "-poetry-collection", never "-songbook". The private
 * guard in compileDocuments still applies unchanged.
 */
export function buildCompiledExportWithPreset(
  docs: readonly VersoDocument[],
  presetId: BuiltInCompilePresetId,
  format?: CompileFormat,
  overrides: CompilePresetOverrides = {},
): ExportFile {
  const resolvedFormat = resolvePresetFormat(presetId, format);
  const file = compileDocuments(
    docs,
    resolvedFormat,
    compileOptionsForPreset(presetId, overrides, {
      documentCount: docs.length,
    }),
  );
  return {
    ...file,
    filename: presetExportFilename(file.filename, presetId, resolvedFormat),
  };
}
