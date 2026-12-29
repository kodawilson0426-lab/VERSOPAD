// VersoPad manuscript compile (wave-4 lane K2) — original, no deps.
//
// Compile is the book-shaped export: instead of dumping one document's
// sections in flow, it assembles front matter + ordered body the way a
// manuscript/songbook/script leaves the app:
//
// - manuscript (novel): title page, contents, then chapters in section
//   order, every chapter starting on a fresh page (DOCX/PDF/EPUB).
//   Accepts one novel document (chapters = its chapter/act/part
//   sections, other sections keep their place) or several documents in
//   caller order (a document with no major section becomes one chapter
//   named by its title, its section labels demoted to headings).
// - songbook: several song/poem documents in caller order; each song
//   gets a title part page-break, its verse/hook/... sections formatted
//   under it, contents listing songs only.
// - screenplay: PDF only, Courier industry-geometry layout via the
//   existing PDF generator (see PdfExportOptions.layout — an explicitly
//   labelled approximation; Fountain stays exact-fidelity).
//
// Private guard: compile refuses any input whose metadata marks it
// private, exactly like components/importExport.exportDocument. The
// per-format generators stay guard-free because the canvas flow passes
// them fields prepareExport already cleared (unlocked plaintext still
// carries metadata.private); compile is a new entry point with no
// session access, so it must never become a bypass around that flow.

import {
  exportFilename,
  parseExportDocument,
  type ExportBlock,
  type ExportDocumentInput,
  type ExportFile,
  type ExportSection,
} from "./docx";
import { docxFile } from "./docx";
import { epubFile } from "./epub";
import { pdfFile } from "./pdf";

export type CompileMode = "manuscript" | "songbook" | "screenplay";
export type CompileFormat = "docx" | "pdf" | "epub";

export interface CompileOptions {
  mode: CompileMode;
  /** Book title; default: first document's title (songbook: "Songbook"). */
  title?: string;
  author?: string;
  subtitle?: string;
  /** Default true for every mode. */
  titlePage?: boolean;
  /** Default true (manuscript/songbook); screenplay PDFs have no TOC. */
  tableOfContents?: boolean;
  /**
   * Manuscript: break before chapter/act/part. Songbook: break before
   * each song. Default true; false lets everything flow.
   */
  pageBreaks?: boolean;
}

export interface CompileEntry {
  kind: string;
  label: string;
  /** Title of the source document this entry came from. */
  sourceTitle: string;
  /** Listed in the contents (chapter/song level, not every section). */
  inContents: boolean;
  pageBreakBefore: boolean;
}

/** What a compile will contain, in order — for UI preview/confirmation. */
export interface CompilePlan {
  mode: CompileMode;
  title: string;
  author?: string;
  subtitle?: string;
  documentCount: number;
  entries: CompileEntry[];
}

const MAJOR_KINDS = ["chapter", "act", "part"] as const;

function isPrivate(doc: ExportDocumentInput): boolean {
  const metadata = doc.metadata as { private?: unknown } | undefined;
  return metadata?.private === true;
}

function assertCompilable(
  docs: readonly ExportDocumentInput[], options: CompileOptions,
): void {
  if (docs.length === 0) {
    throw new Error("Nothing to compile: pick at least one document.");
  }
  if (options.mode === "screenplay" && docs.length > 1) {
    throw new Error(
      "Screenplay compile takes one script at a time; compile each script separately.",
    );
  }
  for (const doc of docs) {
    if (isPrivate(doc)) {
      throw new Error(
        "Private entries compile from the document screen, where unlock and confirmation are checked. Nothing was compiled.",
      );
    }
  }
}

function cleanOption(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned : undefined;
}

function compileTitle(
  docs: readonly ExportDocumentInput[], options: CompileOptions,
): string {
  return cleanOption(options.title) ??
    (options.mode === "songbook" && docs.length > 1
      ? "Songbook"
      : parseExportDocument(docs[0]).title);
}

/** Flatten a document's sections into chapter blocks (labels -> headings). */
function flattenedChapter(doc: ExportDocumentInput): ExportSection {
  const parsed = parseExportDocument(doc);
  const blocks: ExportBlock[] = [];
  for (const section of parsed.sections) {
    if (parsed.sections.length > 1) {
      blocks.push({
        headingLevel: 1,
        runs: [{ text: section.label, strong: false, em: false }],
      });
    }
    blocks.push(...section.blocks);
  }
  return { kind: "chapter", label: parsed.title, blocks };
}

interface Assembled {
  plan: CompilePlan;
  /** Synthetic single document the per-format generators render. */
  document: ExportDocumentInput;
  tocKinds: string[];
  pageBreakBeforeKinds: string[];
}

function assemble(
  docs: readonly ExportDocumentInput[], options: CompileOptions,
): Assembled {
  assertCompilable(docs, options);
  const title = compileTitle(docs, options);
  const pageBreaks = options.pageBreaks !== false;
  const sections: ExportSection[] = [];
  const entries: CompileEntry[] = [];
  const push = (
    section: ExportSection, sourceTitle: string,
    inContents: boolean, pageBreakBefore: boolean,
  ) => {
    sections.push(section);
    entries.push({
      kind: section.kind, label: section.label,
      sourceTitle, inContents, pageBreakBefore,
    });
  };

  if (options.mode === "songbook") {
    for (const doc of docs) {
      const parsed = parseExportDocument(doc);
      // Song title as a part: major heading, contents entry, page break.
      push(
        { kind: "part", label: parsed.title, blocks: [] },
        parsed.title, true, pageBreaks,
      );
      for (const section of parsed.sections) {
        push(section, parsed.title, false, false);
      }
    }
  } else if (options.mode === "manuscript") {
    for (const doc of docs) {
      const parsed = parseExportDocument(doc);
      const hasMajor = parsed.sections.some((section) =>
        (MAJOR_KINDS as readonly string[]).includes(section.kind));
      if (docs.length > 1 && !hasMajor) {
        push(flattenedChapter(doc), parsed.title, true, pageBreaks);
      } else {
        for (const section of parsed.sections) {
          const major = (MAJOR_KINDS as readonly string[])
            .includes(section.kind);
          push(section, parsed.title, major, pageBreaks && major);
        }
      }
    }
    // A manuscript with no major sections at all (general/journal doc):
    // contents lists every section rather than coming up empty.
    if (!entries.some((entry) => entry.inContents)) {
      for (const entry of entries) entry.inContents = true;
    }
  } else {
    // Screenplay: sections are scenes/acts for the plan; the PDF
    // generator re-classifies the Fountain lines itself.
    const parsed = parseExportDocument(docs[0]);
    for (const section of parsed.sections) {
      entries.push({
        kind: section.kind, label: section.label,
        sourceTitle: parsed.title, inContents: false,
        pageBreakBefore: false,
      });
    }
    sections.push(...parsed.sections);
  }

  const tocKinds = options.mode === "songbook"
    ? ["part"]
    : entries.some((entry) =>
        (MAJOR_KINDS as readonly string[]).includes(entry.kind))
      ? [...MAJOR_KINDS]
      : [...new Set(entries.map((entry) => entry.kind))];
  const pageBreakBeforeKinds = !pageBreaks
    ? []
    : options.mode === "songbook"
      ? ["part"]
      : [...MAJOR_KINDS];

  const bodyJson = JSON.stringify({
    type: "doc",
    content: sections.map((section, index) => ({
      type: "section",
      attrs: { id: `compile-${index + 1}`, kind: section.kind, label: section.label },
      content: (section.blocks.length > 0
        ? section.blocks
        : [{ headingLevel: null, runs: [] }]).map((block) => {
        const inline = block.runs
          .filter((run) => run.text !== "")
          .map((run) => {
            const marks = [
              ...(run.strong ? [{ type: "strong" }] : []),
              ...(run.em ? [{ type: "em" }] : []),
            ];
            return marks.length > 0
              ? { type: "text", text: run.text, marks }
              : { type: "text", text: run.text };
          });
        if (block.headingLevel !== null) {
          return inline.length > 0
            ? { type: "heading", attrs: { level: block.headingLevel }, content: inline }
            : { type: "heading", attrs: { level: block.headingLevel } };
        }
        return inline.length > 0
          ? { type: "paragraph", content: inline }
          : { type: "paragraph" };
      }),
    })),
  });

  return {
    plan: {
      mode: options.mode,
      title,
      author: cleanOption(options.author),
      subtitle: cleanOption(options.subtitle),
      documentCount: docs.length,
      entries,
    },
    document: {
      title,
      bodyJson,
      bodyText: "",
      id: docs.length === 1 ? docs[0].id : undefined,
      updatedAt: Math.max(...docs.map((doc) => doc.updatedAt ?? 0)) || undefined,
      docType: docs[0].docType,
      metadata: docs[0].metadata,
    },
    tocKinds,
    pageBreakBeforeKinds,
  };
}

/** Preview a compile (order, contents, breaks) without generating bytes. */
export function planCompile(
  docs: readonly ExportDocumentInput[], options: CompileOptions,
): CompilePlan {
  return assemble(docs, options).plan;
}

/**
 * Compile documents into one book-shaped file. Chapter/song order is
 * exactly the order given (sections keep document order inside each
 * document) — reordering is the caller's/UI's job, never guessed here.
 */
export function compileDocuments(
  docs: readonly ExportDocumentInput[],
  format: CompileFormat,
  options: CompileOptions,
): ExportFile {
  const assembled = assemble(docs, options);
  const { plan } = assembled;
  const shared = {
    author: plan.author,
    subtitle: plan.subtitle,
    tableOfContents: options.tableOfContents !== false,
    tocKinds: assembled.tocKinds,
    pageBreakBeforeKinds: assembled.pageBreakBeforeKinds,
  };
  let file: ExportFile;
  if (options.mode === "screenplay") {
    if (format !== "pdf") {
      throw new Error(
        "Screenplay compile is PDF-only (Courier layout). For DOCX/EPUB use manuscript compile, or export Fountain for exact screenplay fidelity.",
      );
    }
    // Render the original document, not the synthetic one: the PDF
    // generator classifies its Fountain lines and title-page metadata.
    file = pdfFile(
      { ...docs[0], title: plan.title },
      {
        layout: "screenplay",
        titlePage: options.titlePage !== false,
        author: plan.author,
        subtitle: plan.subtitle,
        tableOfContents: false,
      },
    );
  } else if (format === "docx") {
    file = docxFile(assembled.document, {
      ...shared, titlePage: options.titlePage !== false,
    });
  } else if (format === "pdf") {
    file = pdfFile(assembled.document, {
      ...shared, titlePage: options.titlePage !== false,
    });
  } else {
    file = epubFile(assembled.document, shared);
  }
  const suffix = options.mode === "manuscript"
    ? "-manuscript"
    : options.mode === "songbook"
      ? "-songbook"
      : "-screenplay";
  return {
    ...file,
    filename: exportFilename(plan.title, format).replace(
      new RegExp(`\\.${format}$`), `${suffix}.${format}`,
    ),
  };
}

export function compileManuscript(
  docs: readonly ExportDocumentInput[],
  format: CompileFormat,
  options: Omit<CompileOptions, "mode"> = {},
): ExportFile {
  return compileDocuments(docs, format, { ...options, mode: "manuscript" });
}

export function compileSongbook(
  docs: readonly ExportDocumentInput[],
  format: CompileFormat,
  options: Omit<CompileOptions, "mode"> = {},
): ExportFile {
  return compileDocuments(docs, format, { ...options, mode: "songbook" });
}

/**
 * Screenplay PDF (Courier metrics approximation — see
 * PdfExportOptions.layout for exactly what is and is not modelled).
 */
export function compileScreenplayPdf(
  doc: ExportDocumentInput,
  options: Omit<CompileOptions, "mode"> = {},
): ExportFile {
  return compileDocuments([doc], "pdf", { ...options, mode: "screenplay" });
}

/** Export-options surface for coordinator UI wiring, per docType. */
export interface CompileSurface {
  mode: CompileMode;
  formats: CompileFormat[];
  multiDocument: boolean;
  /** One-line description for the export sheet. */
  blurb: string;
}

export function compileSurfaceForDocType(docType: string): CompileSurface {
  switch (docType) {
    case "screenplay":
      return {
        mode: "screenplay",
        formats: ["pdf"],
        multiDocument: false,
        blurb: "Screenplay PDF — Courier layout (approximation; Fountain is exact).",
      };
    case "song":
    case "poem":
      return {
        mode: "songbook",
        formats: ["docx", "pdf", "epub"],
        multiDocument: true,
        blurb: "Songbook — title page, contents, each song on a fresh page.",
      };
    default:
      return {
        mode: "manuscript",
        formats: ["docx", "pdf", "epub"],
        multiDocument: true,
        blurb: "Manuscript — title page, contents, each chapter on a fresh page.",
      };
  }
}
