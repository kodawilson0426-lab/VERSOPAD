// VersoPad compile presets (wave-8 lane 6) — original, no deps.
//
// A preset is the named, UI-facing bundle of compile defaults: which
// compile mode assembles the book, which formats it may leave in, how
// many documents it takes, and the title-page / contents / page-break
// defaults. Four built-ins:
//
// - manuscript:        novel chapters (compile mode "manuscript").
// - songbook:          songs, one fresh page each (mode "songbook").
// - screenplay:        one script, PDF only (mode "screenplay").
// - poetry-collection: poems, one fresh page each. Assembly is the
//   songbook assembly (each document a titled part, contents listing
//   documents only), so the mode is "songbook"; the preset exists so
//   poems get their own name, copy, and default title instead of
//   being labelled a songbook.
//
// This module is data + validation only. It never generates bytes and
// never bypasses compile.ts: compileOptionsForPreset resolves a preset
// (plus caller overrides) into the CompileOptions compileDocuments /
// planCompile already accept, and the private-document guard in
// compile.ts still has the final say. validatePresetSelection is a
// pre-flight for the picker UI — it reports the same refusals compile
// would make (plus docType-mismatch warnings compile does not make),
// so the UI can explain before the user taps Compile.
//
// validateCompilePreset judges untrusted preset-shaped data (a future
// custom/imported preset) the way pluginManifest judges manifests:
// collect every issue, reject unknown fields instead of ignoring them,
// and return a normalized frozen preset only when there are no errors.
// Cross-field rules mirror compile.ts exactly — e.g. a screenplay-mode
// preset may not promise DOCX, a table of contents, or page breaks,
// because screenplay compile is PDF-only and ignores both.

import type { DocumentType } from "../contract";
import type {
  CompileFormat,
  CompileMode,
  CompileOptions,
} from "./compile";

export const COMPILE_PRESET_IDS = [
  "manuscript",
  "songbook",
  "screenplay",
  "poetry-collection",
] as const;
export type BuiltInCompilePresetId = (typeof COMPILE_PRESET_IDS)[number];

export interface CompilePresetOptions {
  titlePage: boolean;
  tableOfContents: boolean;
  pageBreaks: boolean;
}

export interface CompilePreset {
  /** Kebab-case id. Built-ins use BuiltInCompilePresetId values. */
  id: string;
  name: string;
  /** One-line description for the export sheet. */
  blurb: string;
  /** Assembly mode handed to compile.ts. */
  mode: CompileMode;
  /** Formats this preset may compile to; never empty. */
  formats: readonly CompileFormat[];
  /** Preselected format; always one of `formats`. */
  defaultFormat: CompileFormat;
  multiDocument: boolean;
  minDocuments: number;
  /** Null = no preset-imposed cap. */
  maxDocuments: number | null;
  /**
   * Document types the preset is meant for. Advisory only: compiling
   * another type is allowed (a journal as a manuscript is legitimate),
   * so a mismatch is a selection warning, never a refusal.
   */
  docTypes: readonly DocumentType[];
  /**
   * Book title used when several documents compile and the caller gave
   * none. Absent = compile.ts fallback (first document's title).
   * Single-document compiles always keep the document's own title.
   */
  defaultTitle?: string;
  /** Appended to the export filename, e.g. "-poetry-collection". */
  filenameSuffix: string;
  /** What one contents entry is called, for UI copy ("chapter"). */
  unitLabel: string;
  unitLabelPlural: string;
  options: CompilePresetOptions;
}

function freezePreset(preset: CompilePreset): CompilePreset {
  Object.freeze(preset.formats);
  Object.freeze(preset.docTypes);
  Object.freeze(preset.options);
  return Object.freeze(preset);
}

/** The four built-in presets, in export-sheet order. Deeply frozen. */
export const COMPILE_PRESETS: readonly CompilePreset[] = Object.freeze([
  freezePreset({
    id: "manuscript",
    name: "Manuscript",
    blurb: "Manuscript — title page, contents, each chapter on a fresh page.",
    mode: "manuscript",
    formats: ["docx", "pdf", "epub"],
    defaultFormat: "docx",
    multiDocument: true,
    minDocuments: 1,
    maxDocuments: null,
    docTypes: ["novel", "general", "journal"],
    filenameSuffix: "-manuscript",
    unitLabel: "chapter",
    unitLabelPlural: "chapters",
    options: { titlePage: true, tableOfContents: true, pageBreaks: true },
  }),
  freezePreset({
    id: "songbook",
    name: "Songbook",
    blurb: "Songbook — title page, contents, each song on a fresh page.",
    mode: "songbook",
    formats: ["docx", "pdf", "epub"],
    defaultFormat: "pdf",
    multiDocument: true,
    minDocuments: 1,
    maxDocuments: null,
    docTypes: ["song"],
    defaultTitle: "Songbook",
    filenameSuffix: "-songbook",
    unitLabel: "song",
    unitLabelPlural: "songs",
    options: { titlePage: true, tableOfContents: true, pageBreaks: true },
  }),
  freezePreset({
    id: "screenplay",
    name: "Screenplay",
    blurb: "Screenplay PDF — Courier layout (approximation; Fountain is exact).",
    mode: "screenplay",
    formats: ["pdf"],
    defaultFormat: "pdf",
    multiDocument: false,
    minDocuments: 1,
    maxDocuments: 1,
    docTypes: ["screenplay"],
    filenameSuffix: "-screenplay",
    unitLabel: "scene",
    unitLabelPlural: "scenes",
    // Screenplay PDFs have no contents page and page breaks are the
    // layout's business, not an option (see compile.ts).
    options: { titlePage: true, tableOfContents: false, pageBreaks: false },
  }),
  freezePreset({
    id: "poetry-collection",
    name: "Poetry collection",
    blurb: "Poetry collection — title page, contents, each poem on a fresh page.",
    mode: "songbook",
    formats: ["docx", "pdf", "epub"],
    defaultFormat: "pdf",
    multiDocument: true,
    minDocuments: 1,
    maxDocuments: null,
    docTypes: ["poem"],
    defaultTitle: "Poetry Collection",
    filenameSuffix: "-poetry-collection",
    unitLabel: "poem",
    unitLabelPlural: "poems",
    options: { titlePage: true, tableOfContents: true, pageBreaks: true },
  }),
]);

export class CompilePresetError extends Error {}

export function getCompilePreset(id: string): CompilePreset | undefined {
  return COMPILE_PRESETS.find((preset) => preset.id === id);
}

/** Built-in preset by id; throws CompilePresetError on an unknown id. */
export function requireCompilePreset(id: string): CompilePreset {
  const preset = getCompilePreset(id);
  if (!preset) {
    throw new CompilePresetError(
      `Unknown compile preset "${id}". Known presets: ${COMPILE_PRESET_IDS.join(", ")}.`,
    );
  }
  return preset;
}

function resolvePreset(
  presetOrId: CompilePreset | string,
): CompilePreset {
  return typeof presetOrId === "string"
    ? requireCompilePreset(presetOrId)
    : presetOrId;
}

/** Built-in presets meant for a document type, in catalog order. */
export function presetsForDocType(docType: string): CompilePreset[] {
  return COMPILE_PRESETS.filter((preset) =>
    (preset.docTypes as readonly string[]).includes(docType));
}

/**
 * Preset preselected for a document type. Aligns with
 * compileSurfaceForDocType, except poems preselect the poetry
 * collection rather than the songbook. Unknown types fall back to
 * manuscript, the general book-shaped compile.
 */
export function defaultPresetForDocType(docType: string): CompilePreset {
  switch (docType) {
    case "screenplay":
      return requireCompilePreset("screenplay");
    case "song":
      return requireCompilePreset("songbook");
    case "poem":
      return requireCompilePreset("poetry-collection");
    default:
      return requireCompilePreset("manuscript");
  }
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export interface CompilePresetIssue {
  code: string;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export type CompilePresetValidation =
  | { ok: true; preset: CompilePreset; issues: CompilePresetIssue[] }
  | { ok: false; issues: CompilePresetIssue[] };

export const MAX_COMPILE_PRESET_ID_CHARS = 64;
export const MAX_COMPILE_PRESET_NAME_CHARS = 80;
export const MAX_COMPILE_PRESET_BLURB_CHARS = 240;
/** Matches the contract title cap (500 chars). */
export const MAX_COMPILE_PRESET_TITLE_CHARS = 500;
export const MAX_COMPILE_PRESET_UNIT_CHARS = 40;

const COMPILE_MODES: readonly CompileMode[] = [
  "manuscript", "songbook", "screenplay",
];
const COMPILE_FORMATS: readonly CompileFormat[] = ["docx", "pdf", "epub"];
const DOCUMENT_TYPES: readonly DocumentType[] = [
  "song", "novel", "poem", "screenplay", "journal", "general",
];
const PRESET_FIELDS: readonly string[] = [
  "id", "name", "blurb", "mode", "formats", "defaultFormat",
  "multiDocument", "minDocuments", "maxDocuments", "docTypes",
  "defaultTitle", "filenameSuffix", "unitLabel", "unitLabelPlural",
  "options",
];
const OPTION_FIELDS: readonly string[] = [
  "titlePage", "tableOfContents", "pageBreaks",
];
const KEBAB_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const FILENAME_SUFFIX = /^-[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Single-line display strings: no C0/C1 controls or DEL.
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function issue(
  issues: CompilePresetIssue[], code: string, field: string, message: string,
): void {
  issues.push({ code, field, message, severity: "error" });
}

function cleanString(
  issues: CompilePresetIssue[],
  raw: Record<string, unknown>,
  field: string,
  maxChars: number,
  required: boolean,
): string | undefined {
  const value = raw[field];
  if (value === undefined && !required) return undefined;
  if (typeof value !== "string" || value.trim() === "") {
    issue(issues, "bad-string", field,
      `"${field}" must be a non-empty string.`);
    return undefined;
  }
  if (CONTROL_CHARS.test(value)) {
    issue(issues, "control-chars", field,
      `"${field}" must be a single line without control characters.`);
    return undefined;
  }
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (cleaned.length > maxChars) {
    issue(issues, "too-long", field,
      `"${field}" must be at most ${maxChars} characters.`);
    return undefined;
  }
  return cleaned;
}

function cleanEnumList<T extends string>(
  issues: CompilePresetIssue[],
  raw: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
): T[] | undefined {
  const value = raw[field];
  if (!Array.isArray(value) || value.length === 0) {
    issue(issues, "bad-list", field,
      `"${field}" must be a non-empty list (${allowed.join(", ")}).`);
    return undefined;
  }
  const out: T[] = [];
  let valid = true;
  for (const entry of value) {
    if (typeof entry !== "string" ||
        !(allowed as readonly string[]).includes(entry)) {
      issue(issues, "bad-list-entry", field,
        `"${field}" entry ${JSON.stringify(entry)} is not one of: ${allowed.join(", ")}.`);
      valid = false;
    } else if (out.includes(entry as T)) {
      issue(issues, "duplicate-entry", field,
        `"${field}" lists "${entry}" more than once.`);
      valid = false;
    } else {
      out.push(entry as T);
    }
  }
  return valid ? out : undefined;
}

/**
 * Validate untrusted preset-shaped data. Collects every issue; on
 * success returns a normalized (trimmed, copied, frozen) preset.
 * Unknown fields are rejected, never silently ignored — a preset must
 * not promise behavior compile.ts does not have.
 */
export function validateCompilePreset(
  input: unknown,
): CompilePresetValidation {
  const issues: CompilePresetIssue[] = [];
  if (!isRecord(input)) {
    issue(issues, "not-object", "", "A compile preset must be an object.");
    return { ok: false, issues };
  }
  for (const key of Object.keys(input)) {
    if (!PRESET_FIELDS.includes(key)) {
      issue(issues, "unknown-field", key,
        `"${key}" is not a compile preset field.`);
    }
  }

  const id = cleanString(issues, input, "id", MAX_COMPILE_PRESET_ID_CHARS, true);
  if (id !== undefined && !KEBAB_ID.test(id)) {
    issue(issues, "bad-id", "id",
      `"id" must be kebab-case (lowercase letters, digits, hyphens), e.g. "poetry-collection".`);
  }
  const name = cleanString(
    issues, input, "name", MAX_COMPILE_PRESET_NAME_CHARS, true);
  const blurb = cleanString(
    issues, input, "blurb", MAX_COMPILE_PRESET_BLURB_CHARS, true);
  const defaultTitle = cleanString(
    issues, input, "defaultTitle", MAX_COMPILE_PRESET_TITLE_CHARS, false);
  const unitLabel = cleanString(
    issues, input, "unitLabel", MAX_COMPILE_PRESET_UNIT_CHARS, true);
  const unitLabelPlural = cleanString(
    issues, input, "unitLabelPlural", MAX_COMPILE_PRESET_UNIT_CHARS, true);

  let mode: CompileMode | undefined;
  if (typeof input.mode === "string" &&
      (COMPILE_MODES as readonly string[]).includes(input.mode)) {
    mode = input.mode as CompileMode;
  } else {
    issue(issues, "bad-mode", "mode",
      `"mode" must be one of: ${COMPILE_MODES.join(", ")}.`);
  }

  const formats = cleanEnumList(issues, input, "formats", COMPILE_FORMATS);
  let defaultFormat: CompileFormat | undefined;
  if (typeof input.defaultFormat === "string" &&
      (COMPILE_FORMATS as readonly string[]).includes(input.defaultFormat)) {
    defaultFormat = input.defaultFormat as CompileFormat;
    if (formats !== undefined && !formats.includes(defaultFormat)) {
      issue(issues, "default-format-not-offered", "defaultFormat",
        `"defaultFormat" ("${defaultFormat}") must be one of "formats".`);
    }
  } else {
    issue(issues, "bad-default-format", "defaultFormat",
      `"defaultFormat" must be one of: ${COMPILE_FORMATS.join(", ")}.`);
  }

  const docTypes = cleanEnumList(issues, input, "docTypes", DOCUMENT_TYPES);

  let multiDocument: boolean | undefined;
  if (typeof input.multiDocument === "boolean") {
    multiDocument = input.multiDocument;
  } else {
    issue(issues, "bad-boolean", "multiDocument",
      `"multiDocument" must be true or false.`);
  }

  let minDocuments: number | undefined;
  if (typeof input.minDocuments === "number" &&
      Number.isInteger(input.minDocuments) && input.minDocuments >= 1) {
    minDocuments = input.minDocuments;
  } else {
    issue(issues, "bad-min-documents", "minDocuments",
      `"minDocuments" must be a whole number of at least 1.`);
  }

  let maxDocuments: number | null | undefined;
  if (input.maxDocuments === null) {
    maxDocuments = null;
  } else if (typeof input.maxDocuments === "number" &&
      Number.isInteger(input.maxDocuments) && input.maxDocuments >= 1) {
    maxDocuments = input.maxDocuments;
  } else {
    issue(issues, "bad-max-documents", "maxDocuments",
      `"maxDocuments" must be null (no cap) or a whole number of at least 1.`);
  }
  if (minDocuments !== undefined && typeof maxDocuments === "number" &&
      maxDocuments < minDocuments) {
    issue(issues, "max-below-min", "maxDocuments",
      `"maxDocuments" (${maxDocuments}) is below "minDocuments" (${minDocuments}); nothing could ever compile.`);
  }
  if (multiDocument === false && maxDocuments !== undefined &&
      maxDocuments !== 1) {
    issue(issues, "multi-document-mismatch", "maxDocuments",
      `A single-document preset ("multiDocument": false) must cap "maxDocuments" at 1.`);
  }
  if (multiDocument === true && maxDocuments === 1) {
    issue(issues, "multi-document-mismatch", "multiDocument",
      `A preset capped at one document must set "multiDocument": false.`);
  }

  let filenameSuffix: string | undefined;
  if (typeof input.filenameSuffix === "string" &&
      FILENAME_SUFFIX.test(input.filenameSuffix)) {
    filenameSuffix = input.filenameSuffix;
  } else {
    issue(issues, "bad-filename-suffix", "filenameSuffix",
      `"filenameSuffix" must look like "-manuscript" (hyphen, then lowercase letters, digits, hyphens).`);
  }

  let options: CompilePresetOptions | undefined;
  if (!isRecord(input.options)) {
    issue(issues, "bad-options", "options",
      `"options" must be an object with titlePage, tableOfContents, and pageBreaks.`);
  } else {
    for (const key of Object.keys(input.options)) {
      if (!OPTION_FIELDS.includes(key)) {
        issue(issues, "unknown-field", `options.${key}`,
          `"options.${key}" is not a compile preset option.`);
      }
    }
    const parsed = {} as Record<string, boolean>;
    let valid = true;
    for (const field of OPTION_FIELDS) {
      if (typeof input.options[field] === "boolean") {
        parsed[field] = input.options[field] as boolean;
      } else {
        issue(issues, "bad-boolean", `options.${field}`,
          `"options.${field}" must be true or false.`);
        valid = false;
      }
    }
    if (valid) {
      options = {
        titlePage: parsed.titlePage,
        tableOfContents: parsed.tableOfContents,
        pageBreaks: parsed.pageBreaks,
      };
    }
  }

  // Cross-field rules compile.ts enforces; a preset must not promise
  // what the compiler will refuse or silently ignore.
  if (mode === "screenplay") {
    if (formats !== undefined &&
        !(formats.length === 1 && formats[0] === "pdf")) {
      issue(issues, "screenplay-pdf-only", "formats",
        `Screenplay compile is PDF-only (Courier layout); "formats" must be ["pdf"].`);
    }
    if (multiDocument === true ||
        (maxDocuments !== undefined && maxDocuments !== 1) ||
        (minDocuments !== undefined && minDocuments !== 1)) {
      issue(issues, "screenplay-single-document", "multiDocument",
        `Screenplay compile takes one script at a time; the preset must be single-document (min and max 1).`);
    }
    if (options !== undefined && options.tableOfContents) {
      issue(issues, "screenplay-no-contents", "options.tableOfContents",
        `Screenplay PDFs have no contents page; "options.tableOfContents" must be false.`);
    }
    if (options !== undefined && options.pageBreaks) {
      issue(issues, "screenplay-no-page-breaks", "options.pageBreaks",
        `Screenplay page breaks belong to the Courier layout; "options.pageBreaks" must be false.`);
    }
  }

  if (issues.length > 0 ||
      id === undefined || name === undefined || blurb === undefined ||
      mode === undefined || formats === undefined ||
      defaultFormat === undefined || docTypes === undefined ||
      multiDocument === undefined || minDocuments === undefined ||
      maxDocuments === undefined || filenameSuffix === undefined ||
      unitLabel === undefined || unitLabelPlural === undefined ||
      options === undefined) {
    return { ok: false, issues };
  }
  return {
    ok: true,
    issues,
    preset: freezePreset({
      id, name, blurb, mode, formats, defaultFormat, multiDocument,
      minDocuments, maxDocuments, docTypes,
      ...(defaultTitle !== undefined ? { defaultTitle } : {}),
      filenameSuffix, unitLabel, unitLabelPlural, options,
    }),
  };
}

/**
 * Validate a whole catalog: every entry a valid preset, ids unique,
 * and optionally every built-in id present (the built-in catalog's
 * self-check). Returns all issues; empty means the catalog is sound.
 */
export function validateCompilePresetCatalog(
  input: unknown,
  options: { requireBuiltInIds?: boolean } = {},
): CompilePresetIssue[] {
  const issues: CompilePresetIssue[] = [];
  if (!Array.isArray(input)) {
    issue(issues, "not-array", "", "A compile preset catalog must be a list.");
    return issues;
  }
  const seen = new Set<string>();
  input.forEach((entry, index) => {
    const result = validateCompilePreset(entry);
    for (const entryIssue of result.issues) {
      issues.push({
        ...entryIssue,
        field: entryIssue.field
          ? `[${index}].${entryIssue.field}`
          : `[${index}]`,
      });
    }
    if (result.ok) {
      if (seen.has(result.preset.id)) {
        issue(issues, "duplicate-id", `[${index}].id`,
          `Preset id "${result.preset.id}" appears more than once in the catalog.`);
      }
      seen.add(result.preset.id);
    }
  });
  if (options.requireBuiltInIds) {
    for (const id of COMPILE_PRESET_IDS) {
      if (!seen.has(id)) {
        issue(issues, "missing-built-in", "",
          `The catalog is missing the built-in "${id}" preset.`);
      }
    }
  }
  return issues;
}

/* ------------------------------------------------------------------ */
/* Selection pre-flight + option resolution                            */
/* ------------------------------------------------------------------ */

/** Structural minimum of a document the picker needs to judge. */
export interface CompilePresetSelectionDocument {
  docType?: string;
  metadata?: { private?: unknown } | object;
}

export interface CompilePresetSelection {
  documents: readonly CompilePresetSelectionDocument[];
  format?: string;
}

export interface CompilePresetSelectionResult {
  /** True when there are no error-severity issues (warnings may remain). */
  ok: boolean;
  issues: CompilePresetIssue[];
}

/**
 * Pre-flight a picker selection against a preset. Errors mirror what
 * compile.ts would refuse (nothing picked, screenplay count/format,
 * a private document in the set); docType mismatches are warnings
 * because compile itself allows them. An unknown preset id throws
 * CompilePresetError — that is a caller bug, not user input.
 */
export function validatePresetSelection(
  presetOrId: CompilePreset | string,
  selection: CompilePresetSelection,
): CompilePresetSelectionResult {
  const preset = resolvePreset(presetOrId);
  const issues: CompilePresetIssue[] = [];
  const documents = selection.documents ?? [];

  if (documents.length < preset.minDocuments) {
    issue(issues, "too-few-documents", "documents",
      documents.length === 0
        ? `Nothing to compile: pick at least one document for the ${preset.name} preset.`
        : `The ${preset.name} preset needs at least ${preset.minDocuments} documents; ${documents.length} picked.`);
  }
  if (preset.maxDocuments !== null &&
      documents.length > preset.maxDocuments) {
    issue(issues, "too-many-documents", "documents",
      preset.mode === "screenplay"
        ? "Screenplay compile takes one script at a time; compile each script separately."
        : `The ${preset.name} preset takes at most ${preset.maxDocuments} ` +
          `${preset.maxDocuments === 1 ? "document" : "documents"}; ${documents.length} picked.`);
  }

  if (selection.format !== undefined &&
      !(preset.formats as readonly string[]).includes(selection.format)) {
    issue(issues, "format-not-offered", "format",
      preset.mode === "screenplay"
        ? "Screenplay compile is PDF-only (Courier layout). For DOCX/EPUB use manuscript compile, or export Fountain for exact screenplay fidelity."
        : `The ${preset.name} preset compiles to ${preset.formats.join(", ").toUpperCase()}, not "${selection.format}".`);
  }

  if (documents.some((doc) =>
    (doc.metadata as { private?: unknown } | undefined)?.private === true)) {
    issue(issues, "private-document", "documents",
      "Private entries compile from the document screen, where unlock and confirmation are checked. Nothing was compiled.");
  }

  const mismatched = new Set<string>();
  for (const doc of documents) {
    if (doc.docType !== undefined &&
        !(preset.docTypes as readonly string[]).includes(doc.docType)) {
      mismatched.add(doc.docType);
    }
  }
  for (const docType of mismatched) {
    issues.push({
      code: "doc-type-mismatch",
      field: "documents",
      severity: "warning",
      message:
        `The ${preset.name} preset is meant for ` +
        `${preset.docTypes.join("/")} documents; a "${docType}" document ` +
        `will still compile, assembled as ${preset.unitLabelPlural}.`,
    });
  }

  return {
    ok: !issues.some((entry) => entry.severity === "error"),
    issues,
  };
}

export interface CompilePresetOverrides {
  title?: string;
  author?: string;
  subtitle?: string;
  titlePage?: boolean;
  tableOfContents?: boolean;
  pageBreaks?: boolean;
}

function cleanOverride(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned : undefined;
}

/**
 * Resolve a preset + caller overrides into CompileOptions for
 * planCompile / compileDocuments. The preset owns the mode. Title:
 * an explicit override wins; otherwise the preset's defaultTitle
 * applies only to multi-document compiles (pass documentCount — a
 * single document keeps its own title, matching compile.ts). For
 * screenplay, tableOfContents and pageBreaks are forced off because
 * screenplay compile ignores both; the preset data already says so.
 */
export function compileOptionsForPreset(
  presetOrId: CompilePreset | string,
  overrides: CompilePresetOverrides = {},
  context: { documentCount?: number } = {},
): CompileOptions {
  const preset = resolvePreset(presetOrId);
  const title = cleanOverride(overrides.title) ??
    (preset.defaultTitle !== undefined &&
     context.documentCount !== undefined && context.documentCount > 1
      ? preset.defaultTitle
      : undefined);
  const screenplay = preset.mode === "screenplay";
  return {
    mode: preset.mode,
    ...(title !== undefined ? { title } : {}),
    ...(cleanOverride(overrides.author) !== undefined
      ? { author: cleanOverride(overrides.author) }
      : {}),
    ...(cleanOverride(overrides.subtitle) !== undefined
      ? { subtitle: cleanOverride(overrides.subtitle) }
      : {}),
    titlePage: overrides.titlePage ?? preset.options.titlePage,
    tableOfContents: screenplay
      ? false
      : overrides.tableOfContents ?? preset.options.tableOfContents,
    pageBreaks: screenplay
      ? false
      : overrides.pageBreaks ?? preset.options.pageBreaks,
  };
}

/**
 * Format to compile in: the requested one when the preset offers it,
 * else the preset default. Throws CompilePresetError when a requested
 * format is not offered (screenplay DOCX being the classic case).
 */
export function resolvePresetFormat(
  presetOrId: CompilePreset | string,
  requested?: string,
): CompileFormat {
  const preset = resolvePreset(presetOrId);
  if (requested === undefined) return preset.defaultFormat;
  if ((preset.formats as readonly string[]).includes(requested)) {
    return requested as CompileFormat;
  }
  throw new CompilePresetError(
    preset.mode === "screenplay"
      ? "Screenplay compile is PDF-only (Courier layout). For DOCX/EPUB use manuscript compile, or export Fountain for exact screenplay fidelity."
      : `The ${preset.name} preset compiles to ${preset.formats.join(", ").toUpperCase()}, not "${requested}".`,
  );
}

const KNOWN_FILENAME_SUFFIXES: readonly string[] = [
  "-manuscript", "-songbook", "-screenplay", "-poetry-collection",
];

/**
 * Rename a compiled file for its preset. compile.ts suffixes by mode,
 * so a poetry collection comes back "-songbook"; this swaps any known
 * compile suffix for the preset's own ("…-poetry-collection.pdf").
 * A filename without the format extension gains suffix + extension.
 */
export function presetExportFilename(
  filename: string,
  presetOrId: CompilePreset | string,
  format: CompileFormat,
): string {
  const preset = resolvePreset(presetOrId);
  resolvePresetFormat(preset, format);
  const extension = `.${format}`;
  const base = filename.toLowerCase().endsWith(extension)
    ? filename.slice(0, -extension.length)
    : filename;
  const known = KNOWN_FILENAME_SUFFIXES.find((suffix) =>
    base.toLowerCase().endsWith(suffix));
  const stem = known ? base.slice(0, -known.length) : base;
  return `${stem}${preset.filenameSuffix}${extension}`;
}
