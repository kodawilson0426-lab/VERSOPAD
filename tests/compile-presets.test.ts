// Compile preset tests (wave 8, lane 6): the four built-in presets
// (manuscript / songbook / screenplay / poetry collection) as data,
// untrusted-preset validation, catalog validation, selection
// pre-flight, and option/format/filename resolution — including the
// hand-off into compile.ts (poetry must not come out labelled a
// songbook, screenplay stays PDF-only).
import { describe, expect, it } from "vitest";
import { compileDocuments, planCompile } from "../src/export/compile";
import {
  COMPILE_PRESETS,
  COMPILE_PRESET_IDS,
  CompilePresetError,
  compileOptionsForPreset,
  defaultPresetForDocType,
  getCompilePreset,
  presetExportFilename,
  presetsForDocType,
  requireCompilePreset,
  resolvePresetFormat,
  validateCompilePreset,
  validateCompilePresetCatalog,
  validatePresetSelection,
  type CompilePreset,
} from "../src/export/compilePresets";
import type { VersoDocument } from "../src/contract";

type Json = Record<string, unknown>;

function section(id: string, kind: string, label: string, line: string): Json {
  return {
    type: "section",
    attrs: { id, kind, label },
    content: [{ type: "paragraph", content: [{ type: "text", text: line }] }],
  };
}

function makeDoc(
  title: string,
  docType: VersoDocument["docType"],
  sections: Json[],
): VersoDocument {
  return {
    schemaVersion: 1,
    id: `doc-${title}`,
    title,
    bodyJson: JSON.stringify({ type: "doc", content: sections }),
    bodyText: "",
    createdAt: 1000,
    updatedAt: 2000,
    docType,
    metadata: {},
  };
}

const poem = (title: string) =>
  makeDoc(title, "poem", [section("s", "stanza", "Stanza 1", `${title} first line`)]);
const song = (title: string) =>
  makeDoc(title, "song", [section("v", "verse", "Verse 1", `${title} verse`)]);
const script = () =>
  makeDoc("Night Bus", "screenplay", [
    section("sc", "scene", "INT. BUS - NIGHT", "INT. BUS - NIGHT"),
  ]);

/** A valid custom preset, mutated per-test. */
function customPreset(patch: Json = {}): Json {
  return {
    id: "chapbook",
    name: "Chapbook",
    blurb: "Chapbook — short poems, contents, fresh page each.",
    mode: "songbook",
    formats: ["pdf", "epub"],
    defaultFormat: "pdf",
    multiDocument: true,
    minDocuments: 2,
    maxDocuments: 40,
    docTypes: ["poem"],
    defaultTitle: "Chapbook",
    filenameSuffix: "-chapbook",
    unitLabel: "poem",
    unitLabelPlural: "poems",
    options: { titlePage: true, tableOfContents: true, pageBreaks: true },
    ...patch,
  };
}

const codes = (issues: readonly { code: string }[]) =>
  issues.map((entry) => entry.code);

/* ------------------------------------------------------------------ */
/* Built-in catalog                                                    */
/* ------------------------------------------------------------------ */

describe("built-in compile presets", () => {
  it("ships exactly manuscript, songbook, screenplay, poetry collection", () => {
    expect(COMPILE_PRESETS.map((preset) => preset.id)).toEqual([
      "manuscript", "songbook", "screenplay", "poetry-collection",
    ]);
    expect([...COMPILE_PRESET_IDS]).toEqual(
      COMPILE_PRESETS.map((preset) => preset.id));
  });

  it("manuscript: chapters, every format, DOCX preselected", () => {
    const preset = requireCompilePreset("manuscript");
    expect(preset.mode).toBe("manuscript");
    expect(preset.formats).toEqual(["docx", "pdf", "epub"]);
    expect(preset.defaultFormat).toBe("docx");
    expect(preset.multiDocument).toBe(true);
    expect(preset.maxDocuments).toBeNull();
    expect(preset.docTypes).toContain("novel");
    expect(preset.unitLabel).toBe("chapter");
    expect(preset.options).toEqual({
      titlePage: true, tableOfContents: true, pageBreaks: true,
    });
    // No generic default title: compile keeps the book's own title.
    expect(preset.defaultTitle).toBeUndefined();
  });

  it("songbook and poetry collection share assembly, not identity", () => {
    const songbook = requireCompilePreset("songbook");
    const poetry = requireCompilePreset("poetry-collection");
    expect(songbook.mode).toBe("songbook");
    expect(poetry.mode).toBe("songbook"); // same assembly in compile.ts
    expect(songbook.docTypes).toEqual(["song"]);
    expect(poetry.docTypes).toEqual(["poem"]);
    expect(songbook.defaultTitle).toBe("Songbook");
    expect(poetry.defaultTitle).toBe("Poetry Collection");
    expect(poetry.filenameSuffix).toBe("-poetry-collection");
    expect(poetry.unitLabelPlural).toBe("poems");
    expect(poetry.blurb).not.toContain("song");
  });

  it("screenplay: one script, PDF only, no contents or page breaks", () => {
    const preset = requireCompilePreset("screenplay");
    expect(preset.mode).toBe("screenplay");
    expect(preset.formats).toEqual(["pdf"]);
    expect(preset.defaultFormat).toBe("pdf");
    expect(preset.multiDocument).toBe(false);
    expect(preset.minDocuments).toBe(1);
    expect(preset.maxDocuments).toBe(1);
    expect(preset.options.tableOfContents).toBe(false);
    expect(preset.options.pageBreaks).toBe(false);
  });

  it("every built-in passes validation and the catalog self-check", () => {
    for (const preset of COMPILE_PRESETS) {
      const result = validateCompilePreset(preset);
      expect(result.ok, preset.id).toBe(true);
      if (result.ok) expect(result.preset).toEqual(preset);
    }
    expect(validateCompilePresetCatalog(COMPILE_PRESETS, {
      requireBuiltInIds: true,
    })).toEqual([]);
  });

  it("catalog and presets are deeply frozen", () => {
    expect(Object.isFrozen(COMPILE_PRESETS)).toBe(true);
    for (const preset of COMPILE_PRESETS) {
      expect(Object.isFrozen(preset)).toBe(true);
      expect(Object.isFrozen(preset.formats)).toBe(true);
      expect(Object.isFrozen(preset.docTypes)).toBe(true);
      expect(Object.isFrozen(preset.options)).toBe(true);
    }
  });

  it("lookup: get returns undefined, require throws with the known ids", () => {
    expect(getCompilePreset("poetry-collection")?.name)
      .toBe("Poetry collection");
    expect(getCompilePreset("nope")).toBeUndefined();
    expect(() => requireCompilePreset("nope")).toThrow(CompilePresetError);
    expect(() => requireCompilePreset("nope")).toThrow(/poetry-collection/);
  });

  it("docType preselects: poem gets poetry, unknown gets manuscript", () => {
    expect(defaultPresetForDocType("novel").id).toBe("manuscript");
    expect(defaultPresetForDocType("journal").id).toBe("manuscript");
    expect(defaultPresetForDocType("general").id).toBe("manuscript");
    expect(defaultPresetForDocType("song").id).toBe("songbook");
    expect(defaultPresetForDocType("poem").id).toBe("poetry-collection");
    expect(defaultPresetForDocType("screenplay").id).toBe("screenplay");
    expect(defaultPresetForDocType("something-else").id).toBe("manuscript");
    expect(presetsForDocType("poem").map((p) => p.id))
      .toEqual(["poetry-collection"]);
    expect(presetsForDocType("song").map((p) => p.id)).toEqual(["songbook"]);
    expect(presetsForDocType("novel").map((p) => p.id))
      .toEqual(["manuscript"]);
    expect(presetsForDocType("something-else")).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Untrusted preset validation                                         */
/* ------------------------------------------------------------------ */

describe("validateCompilePreset", () => {
  it("accepts a custom preset and returns a normalized frozen copy", () => {
    const input = customPreset({ name: "  Chapbook  ", blurb: "Short   poems." });
    const result = validateCompilePreset(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.preset.name).toBe("Chapbook");
    expect(result.preset.blurb).toBe("Short poems.");
    expect(result.preset).not.toBe(input);
    expect(Object.isFrozen(result.preset)).toBe(true);
    expect(Object.isFrozen(result.preset.formats)).toBe(true);
    // Mutating the input afterwards cannot reach the validated copy.
    (input.formats as string[]).push("docx");
    expect(result.preset.formats).toEqual(["pdf", "epub"]);
  });

  it("rejects non-objects and collects issues instead of stopping early", () => {
    expect(codes(validateCompilePreset(null).issues)).toEqual(["not-object"]);
    expect(codes(validateCompilePreset("manuscript").issues))
      .toEqual(["not-object"]);
    expect(codes(validateCompilePreset([]).issues)).toEqual(["not-object"]);
    const result = validateCompilePreset({});
    expect(result.ok).toBe(false);
    // id, name, blurb, units, mode, formats, defaultFormat, docTypes,
    // multiDocument, min/max, suffix, options — all reported at once.
    expect(result.issues.length).toBeGreaterThanOrEqual(10);
    expect(result.issues.every((entry) => entry.severity === "error"))
      .toBe(true);
  });

  it("rejects unknown fields at top level and inside options", () => {
    const result = validateCompilePreset(customPreset({
      trimSize: "6x9",
      options: {
        titlePage: true, tableOfContents: true, pageBreaks: true,
        dropCaps: true,
      },
    }));
    expect(result.ok).toBe(false);
    expect(codes(result.issues)).toEqual(["unknown-field", "unknown-field"]);
    expect(result.issues.map((entry) => entry.field))
      .toEqual(["trimSize", "options.dropCaps"]);
  });

  it("rejects bad ids, control characters, and overlong strings", () => {
    for (const id of ["Chapbook", "chap book", "-chapbook", "chapbook-", ""]) {
      const result = validateCompilePreset(customPreset({ id }));
      expect(result.ok, id).toBe(false);
    }
    expect(codes(validateCompilePreset(
      customPreset({ name: "Chap\nbook" })).issues))
      .toContain("control-chars");
    expect(codes(validateCompilePreset(
      customPreset({ blurb: "x".repeat(241) })).issues))
      .toContain("too-long");
    expect(codes(validateCompilePreset(
      customPreset({ defaultTitle: "x".repeat(501) })).issues))
      .toContain("too-long");
  });

  it("rejects unknown/duplicate formats and docTypes, bad default format", () => {
    expect(codes(validateCompilePreset(
      customPreset({ formats: ["pdf", "pdf"] })).issues))
      .toContain("duplicate-entry");
    expect(codes(validateCompilePreset(
      customPreset({ formats: ["mobi"] })).issues))
      .toContain("bad-list-entry");
    expect(codes(validateCompilePreset(
      customPreset({ formats: [] })).issues)).toContain("bad-list");
    expect(codes(validateCompilePreset(
      customPreset({ docTypes: ["poem", "poem"] })).issues))
      .toContain("duplicate-entry");
    expect(codes(validateCompilePreset(
      customPreset({ docTypes: ["comic"] })).issues))
      .toContain("bad-list-entry");
    // Default format must be one the preset actually offers.
    expect(codes(validateCompilePreset(
      customPreset({ defaultFormat: "docx" })).issues))
      .toContain("default-format-not-offered");
    expect(codes(validateCompilePreset(
      customPreset({ mode: "chapbook" })).issues)).toContain("bad-mode");
  });

  it("rejects incoherent document counts", () => {
    expect(codes(validateCompilePreset(
      customPreset({ minDocuments: 0 })).issues))
      .toContain("bad-min-documents");
    expect(codes(validateCompilePreset(
      customPreset({ minDocuments: 1.5 })).issues))
      .toContain("bad-min-documents");
    expect(codes(validateCompilePreset(
      customPreset({ maxDocuments: "many" })).issues))
      .toContain("bad-max-documents");
    expect(codes(validateCompilePreset(
      customPreset({ minDocuments: 5, maxDocuments: 2 })).issues))
      .toContain("max-below-min");
    expect(codes(validateCompilePreset(customPreset({
      multiDocument: false, minDocuments: 1, maxDocuments: null,
    })).issues)).toContain("multi-document-mismatch");
    expect(codes(validateCompilePreset(customPreset({
      multiDocument: true, minDocuments: 1, maxDocuments: 1,
    })).issues)).toContain("multi-document-mismatch");
  });

  it("rejects bad filename suffixes", () => {
    for (const filenameSuffix of ["chapbook", "-Chapbook", "-", "-chap book"]) {
      const result = validateCompilePreset(customPreset({ filenameSuffix }));
      expect(codes(result.issues), filenameSuffix)
        .toContain("bad-filename-suffix");
    }
  });

  it("screenplay-mode presets may not promise what compile refuses", () => {
    const screenplay = (patch: Json) => customPreset({
      id: "stage-play",
      mode: "screenplay",
      formats: ["pdf"],
      defaultFormat: "pdf",
      multiDocument: false,
      minDocuments: 1,
      maxDocuments: 1,
      docTypes: ["screenplay"],
      options: { titlePage: true, tableOfContents: false, pageBreaks: false },
      ...patch,
    });
    expect(validateCompilePreset(screenplay({})).ok).toBe(true);
    expect(codes(validateCompilePreset(
      screenplay({ formats: ["pdf", "docx"] })).issues))
      .toContain("screenplay-pdf-only");
    expect(codes(validateCompilePreset(screenplay({
      multiDocument: true, maxDocuments: null,
    })).issues)).toContain("screenplay-single-document");
    expect(codes(validateCompilePreset(screenplay({
      options: { titlePage: true, tableOfContents: true, pageBreaks: false },
    })).issues)).toContain("screenplay-no-contents");
    expect(codes(validateCompilePreset(screenplay({
      options: { titlePage: true, tableOfContents: false, pageBreaks: true },
    })).issues)).toContain("screenplay-no-page-breaks");
  });

  it("catalog validation: duplicates, bad entries, missing built-ins", () => {
    expect(codes(validateCompilePresetCatalog("nope")))
      .toEqual(["not-array"]);
    const duplicated = validateCompilePresetCatalog(
      [customPreset(), customPreset()]);
    expect(codes(duplicated)).toEqual(["duplicate-id"]);
    const partial = validateCompilePresetCatalog([customPreset()], {
      requireBuiltInIds: true,
    });
    expect(codes(partial)).toEqual([
      "missing-built-in", "missing-built-in",
      "missing-built-in", "missing-built-in",
    ]);
    const badEntry = validateCompilePresetCatalog([{ id: "x" }]);
    expect(badEntry.length).toBeGreaterThan(0);
    expect(badEntry.every((entry) => entry.field.startsWith("[0]")))
      .toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Selection pre-flight                                                */
/* ------------------------------------------------------------------ */

describe("validatePresetSelection", () => {
  it("accepts a matching selection with no issues", () => {
    const result = validatePresetSelection("poetry-collection", {
      documents: [poem("First"), poem("Second")],
      format: "epub",
    });
    expect(result).toEqual({ ok: true, issues: [] });
  });

  it("empty and over-cap selections are errors", () => {
    const empty = validatePresetSelection("manuscript", { documents: [] });
    expect(empty.ok).toBe(false);
    expect(codes(empty.issues)).toEqual(["too-few-documents"]);
    expect(empty.issues[0].message).toMatch(/Nothing to compile/);

    const twoScripts = validatePresetSelection("screenplay", {
      documents: [script(), script()],
    });
    expect(twoScripts.ok).toBe(false);
    expect(codes(twoScripts.issues)).toEqual(["too-many-documents"]);
    expect(twoScripts.issues[0].message)
      .toMatch(/one script at a time/);
  });

  it("unoffered format is an error; screenplay explains PDF-only", () => {
    const result = validatePresetSelection("screenplay", {
      documents: [script()],
      format: "docx",
    });
    expect(result.ok).toBe(false);
    expect(codes(result.issues)).toEqual(["format-not-offered"]);
    expect(result.issues[0].message).toMatch(/PDF-only/);
    expect(result.issues[0].message).toMatch(/Fountain/);
  });

  it("a private document in the set is an error, like compile itself", () => {
    const priv = { ...poem("Secret"), metadata: { private: true } };
    const result = validatePresetSelection("poetry-collection", {
      documents: [poem("Open"), priv],
    });
    expect(result.ok).toBe(false);
    expect(codes(result.issues)).toEqual(["private-document"]);
    expect(result.issues[0].message).toMatch(/Nothing was compiled/);
  });

  it("docType mismatch warns once per type but still allows compile", () => {
    const result = validatePresetSelection("poetry-collection", {
      documents: [song("A"), song("B"), poem("C")],
    });
    expect(result.ok).toBe(true);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].severity).toBe("warning");
    expect(result.issues[0].code).toBe("doc-type-mismatch");
    expect(result.issues[0].message).toContain('"song"');
    expect(result.issues[0].message).toContain("poems");
    // A journal compiled as a manuscript is not even a warning.
    expect(validatePresetSelection("manuscript", {
      documents: [{ docType: "journal" }],
    }).issues).toEqual([]);
    // Missing docType is not judged (compile does not require it).
    expect(validatePresetSelection("songbook", {
      documents: [{}],
    }).issues).toEqual([]);
  });

  it("unknown preset id throws (caller bug, not user input)", () => {
    expect(() => validatePresetSelection("nope", { documents: [] }))
      .toThrow(CompilePresetError);
  });
});

/* ------------------------------------------------------------------ */
/* Resolution into compile.ts                                          */
/* ------------------------------------------------------------------ */

describe("compileOptionsForPreset", () => {
  it("preset owns mode and option defaults; overrides win", () => {
    expect(compileOptionsForPreset("manuscript")).toEqual({
      mode: "manuscript",
      titlePage: true,
      tableOfContents: true,
      pageBreaks: true,
    });
    expect(compileOptionsForPreset("manuscript", {
      title: "  The   Book ",
      author: " Koda Wilson ",
      subtitle: "   ",
      tableOfContents: false,
      pageBreaks: false,
    })).toEqual({
      mode: "manuscript",
      title: "The Book",
      author: "Koda Wilson",
      titlePage: true,
      tableOfContents: false,
      pageBreaks: false,
    });
  });

  it("defaultTitle applies only to multi-document compiles", () => {
    expect(compileOptionsForPreset("poetry-collection", {}, {
      documentCount: 3,
    }).title).toBe("Poetry Collection");
    expect(compileOptionsForPreset("poetry-collection", {}, {
      documentCount: 1,
    }).title).toBeUndefined(); // the poem keeps its own title
    expect(compileOptionsForPreset("poetry-collection").title)
      .toBeUndefined();
    expect(compileOptionsForPreset("poetry-collection", {
      title: "Night Poems",
    }, { documentCount: 3 }).title).toBe("Night Poems");
    expect(compileOptionsForPreset("songbook", {}, {
      documentCount: 2,
    }).title).toBe("Songbook");
  });

  it("screenplay forces contents and page breaks off", () => {
    expect(compileOptionsForPreset("screenplay", {
      tableOfContents: true,
      pageBreaks: true,
    })).toEqual({
      mode: "screenplay",
      titlePage: true,
      tableOfContents: false,
      pageBreaks: false,
    });
  });

  it("accepts a validated custom preset object", () => {
    const result = validateCompilePreset(customPreset());
    if (!result.ok) throw new Error("custom preset should validate");
    const preset: CompilePreset = result.preset;
    expect(compileOptionsForPreset(preset, {}, { documentCount: 5 }))
      .toMatchObject({ mode: "songbook", title: "Chapbook" });
    expect(resolvePresetFormat(preset)).toBe("pdf");
    expect(() => resolvePresetFormat(preset, "docx"))
      .toThrow(/Chapbook preset compiles to PDF, EPUB/);
  });
});

describe("resolvePresetFormat and presetExportFilename", () => {
  it("defaults per preset and honors offered requests", () => {
    expect(resolvePresetFormat("manuscript")).toBe("docx");
    expect(resolvePresetFormat("manuscript", "epub")).toBe("epub");
    expect(resolvePresetFormat("screenplay")).toBe("pdf");
    expect(() => resolvePresetFormat("screenplay", "epub"))
      .toThrow(CompilePresetError);
    expect(() => resolvePresetFormat("screenplay", "epub"))
      .toThrow(/PDF-only/);
  });

  it("renames the mode suffix to the preset suffix", () => {
    // compile.ts suffixes poetry by its songbook mode; the preset fixes it.
    expect(presetExportFilename(
      "Poetry-Collection-songbook.pdf", "poetry-collection", "pdf"))
      .toBe("Poetry-Collection-poetry-collection.pdf");
    expect(presetExportFilename(
      "The-Book-manuscript.docx", "manuscript", "docx"))
      .toBe("The-Book-manuscript.docx");
    expect(presetExportFilename("Night-Bus-screenplay.pdf", "screenplay", "pdf"))
      .toBe("Night-Bus-screenplay.pdf");
    expect(presetExportFilename("Untitled", "songbook", "epub"))
      .toBe("Untitled-songbook.epub");
    expect(() => presetExportFilename("x.docx", "screenplay", "docx"))
      .toThrow(/PDF-only/);
  });
});

describe("preset hand-off into compile.ts", () => {
  it("poetry collection plans as poems, titled Poetry Collection", () => {
    const docs = [poem("First Light"), poem("Second Wind")];
    const plan = planCompile(docs, compileOptionsForPreset(
      "poetry-collection", {}, { documentCount: docs.length }));
    expect(plan.mode).toBe("songbook");
    expect(plan.title).toBe("Poetry Collection"); // never "Songbook"
    expect(plan.entries.filter((entry) => entry.inContents)
      .map((entry) => entry.label)).toEqual(["First Light", "Second Wind"]);
    expect(plan.entries.filter((entry) => entry.pageBreakBefore)
      .map((entry) => entry.label)).toEqual(["First Light", "Second Wind"]);
  });

  it("a single poem keeps its own title through the preset", () => {
    const docs = [poem("Only Poem")];
    const plan = planCompile(docs, compileOptionsForPreset(
      "poetry-collection", {}, { documentCount: docs.length }));
    expect(plan.title).toBe("Only Poem");
  });

  it("compiled poetry file renames from -songbook to -poetry-collection", () => {
    const docs = [poem("First Light"), poem("Second Wind")];
    const format = resolvePresetFormat("poetry-collection");
    const file = compileDocuments(docs, format, compileOptionsForPreset(
      "poetry-collection", {}, { documentCount: docs.length }));
    expect(file.filename).toBe("Poetry-Collection-songbook.pdf");
    expect(presetExportFilename(file.filename, "poetry-collection", format))
      .toBe("Poetry-Collection-poetry-collection.pdf");
    expect(file.bytes.length).toBeGreaterThan(0);
  });

  it("screenplay preset compiles a PDF and refuses DOCX up front", () => {
    const file = compileDocuments(
      [script()],
      resolvePresetFormat("screenplay"),
      compileOptionsForPreset("screenplay"),
    );
    expect(file.filename).toBe("Night-Bus-screenplay.pdf");
    expect(file.mimeType).toBe("application/pdf");
    expect(() => resolvePresetFormat("screenplay", "docx"))
      .toThrow(/PDF-only/);
  });
});
