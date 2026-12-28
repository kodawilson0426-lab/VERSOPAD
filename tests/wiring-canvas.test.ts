/*
 * Integration lane I2: pure canvas wiring logic (src/screens/canvasWiring).
 * Covers docType kind sets (WIRING §3), full-object metadata handling
 * (§4), private gates (§1/§5), board/beat reorder guards, export
 * building (§2), and the command set.
 */

import { describe, expect, it } from "vitest";
import type { SectionInfo } from "../src/contract";
import {
  SECTION_KINDS_BY_DOC_TYPE,
  beatsPerBarFromMetadata,
  buildCanvasCommands,
  buildExport,
  bytesToBase64,
  cleanMetadata,
  defaultSectionKind,
  exportFormatsFor,
  mergeMetadata,
  parseTagsInput,
  privateGates,
  reorderBodyJsonSections,
  safeExportFilename,
  sceneReorderSectionIds,
  sectionAtLine,
} from "../src/screens/canvasWiring";
import type { ExportDocumentFields } from "../src/screens/canvasWiring";

const section = (
  id: string,
  kind: SectionInfo["kind"],
  startLine: number,
  lineCount = 2,
): SectionInfo => ({ id, kind, label: id, startLine, lineCount });

describe("docType-aware section kinds (WIRING §3)", () => {
  it("offers the binding kind set per type", () => {
    expect(SECTION_KINDS_BY_DOC_TYPE.song).toEqual([
      "verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs", "notes",
    ]);
    expect(SECTION_KINDS_BY_DOC_TYPE.novel).toEqual([
      "chapter", "scene", "part", "notes",
    ]);
    expect(SECTION_KINDS_BY_DOC_TYPE.poem).toEqual(["stanza", "notes"]);
    expect(SECTION_KINDS_BY_DOC_TYPE.screenplay).toEqual([
      "scene", "act", "part", "notes",
    ]);
    expect(SECTION_KINDS_BY_DOC_TYPE.journal).toEqual(["notes"]);
    expect(SECTION_KINDS_BY_DOC_TYPE.general).toEqual(["notes", "chapter"]);
  });

  it("default kind per type comes from the bridge contract", () => {
    expect(defaultSectionKind("song")).toBe("verse");
    expect(defaultSectionKind("novel")).toBe("chapter");
    expect(defaultSectionKind("poem")).toBe("stanza");
    expect(defaultSectionKind("screenplay")).toBe("scene");
    expect(defaultSectionKind("journal")).toBe("notes");
  });

  it("beats per bar derives from the time signature numerator", () => {
    expect(beatsPerBarFromMetadata({ timeSignature: "6/8" })).toBe(6);
    expect(beatsPerBarFromMetadata({ timeSignature: "3/4" })).toBe(3);
    expect(beatsPerBarFromMetadata({})).toBe(4);
    expect(beatsPerBarFromMetadata(undefined)).toBe(4);
    expect(beatsPerBarFromMetadata({ timeSignature: "banana" })).toBe(4);
  });

  it("sectionAtLine finds the containing section", () => {
    const sections = [section("a", "verse", 0, 3), section("b", "hook", 4, 2)];
    expect(sectionAtLine(sections, 0)?.id).toBe("a");
    expect(sectionAtLine(sections, 3)?.id).toBe("a");
    expect(sectionAtLine(sections, 4)?.id).toBe("b");
    expect(sectionAtLine(sections, 99)?.id).toBe("b");
    expect(sectionAtLine([], 0)).toBeNull();
  });
});

describe("metadata full-object handling (WIRING §4)", () => {
  it("cleanMetadata strips private/crypto/undefined but keeps extensions", () => {
    const cleaned = cleanMetadata({
      bpm: 92,
      key: undefined,
      private: true,
      crypto: { salt: "aaaaaaaa", iv: "bbbbbbbb", iterations: 210000 },
      screenplay: { titlePage: [{ key: "Author", value: "Koda" }] },
    });
    expect(cleaned).toEqual({
      bpm: 92,
      screenplay: { titlePage: [{ key: "Author", value: "Koda" }] },
    });
    expect("key" in cleaned).toBe(false);
  });

  it("cleanMetadata drops empty folder and non-positive goal", () => {
    expect(cleanMetadata({ folder: "  ", goalWords: 0 })).toEqual({});
    expect(cleanMetadata({ folder: "Albums", goalWords: 500 })).toEqual({
      folder: "Albums",
      goalWords: 500,
    });
    expect(cleanMetadata(undefined)).toEqual({});
    expect(cleanMetadata(null)).toEqual({});
  });

  it("mergeMetadata returns the full object; undefined deletes", () => {
    const current = { bpm: 90, key: "C", tags: ["a"], folder: "X" };
    expect(mergeMetadata(current, { bpm: 120 })).toEqual({
      bpm: 120, key: "C", tags: ["a"], folder: "X",
    });
    // PerformanceStrip clears the key with {key: undefined}.
    expect(mergeMetadata(current, { key: undefined })).toEqual({
      bpm: 90, tags: ["a"], folder: "X",
    });
    expect(mergeMetadata(current, { goalWords: undefined })).toEqual(current);
    // Input is never mutated.
    expect(current).toEqual({ bpm: 90, key: "C", tags: ["a"], folder: "X" });
  });

  it("parseTagsInput trims, dedupes, strips #", () => {
    expect(parseTagsInput(" album, #draft ,album,, live ")).toEqual([
      "album", "draft", "live",
    ]);
    expect(parseTagsInput("")).toEqual([]);
  });
});

describe("private gates (WIRING §1/§5)", () => {
  it("plain documents get everything", () => {
    expect(privateGates(false, false)).toEqual({
      canAnalyze: true,
      canSnapshot: true,
      canCaptureClip: true,
      canEditEntities: true,
      canShowEntityBadges: true,
    });
  });

  it("private documents: no plaintext stores, analysis only on opt-in", () => {
    const locked = privateGates(true, false);
    expect(locked.canAnalyze).toBe(false);
    expect(locked.canSnapshot).toBe(false);
    expect(locked.canCaptureClip).toBe(false);
    expect(locked.canEditEntities).toBe(false);
    expect(locked.canShowEntityBadges).toBe(false);
    const optedIn = privateGates(true, true);
    expect(optedIn.canAnalyze).toBe(true);
    // Opting into analysis never unlocks the plaintext stores.
    expect(optedIn.canSnapshot).toBe(false);
    expect(optedIn.canCaptureClip).toBe(false);
    expect(optedIn.canEditEntities).toBe(false);
  });
});

describe("section reorder guards", () => {
  const bodyJson = JSON.stringify({
    type: "doc",
    content: [
      { type: "section", attrs: { id: "a", kind: "verse", label: "Verse 1" },
        content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] },
      { type: "section", attrs: { id: "b", kind: "hook", label: "Hook" },
        content: [{ type: "paragraph", content: [{ type: "text", text: "two" }] }] },
    ],
  });

  it("reorders an exact permutation", () => {
    const next = reorderBodyJsonSections(bodyJson, ["b", "a"]);
    expect(next).not.toBeNull();
    const parsed = JSON.parse(next as string) as {
      content: { attrs: { id: string } }[];
    };
    expect(parsed.content.map((node) => node.attrs.id)).toEqual(["b", "a"]);
  });

  it("refuses stale/non-permutation orders and non-sectioned docs", () => {
    expect(reorderBodyJsonSections(bodyJson, ["a"])).toBeNull();
    expect(reorderBodyJsonSections(bodyJson, ["a", "a"])).toBeNull();
    expect(reorderBodyJsonSections(bodyJson, ["a", "zzz"])).toBeNull();
    expect(reorderBodyJsonSections("not json", ["a"])).toBeNull();
    expect(
      reorderBodyJsonSections(
        JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] }),
        ["a"],
      ),
    ).toBeNull();
  });

  it("scene reorder moves scenes among scene slots only", () => {
    const sections = [
      section("front", "notes", 0),
      section("s1", "scene", 2),
      section("act2", "act", 5),
      section("s2", "scene", 6),
      section("s3", "scene", 9),
    ];
    expect(sceneReorderSectionIds(sections, [3, 1, 2])).toEqual([
      "front", "s3", "act2", "s1", "s2",
    ]);
    expect(sceneReorderSectionIds(sections, [1, 2])).toBeNull();
    expect(sceneReorderSectionIds(sections, [1, 1, 2])).toBeNull();
    expect(sceneReorderSectionIds(sections, [1, 2, 4])).toBeNull();
  });
});

describe("export building (WIRING §2)", () => {
  const fields: ExportDocumentFields = {
    id: "doc-1",
    title: "My Song!",
    bodyJson: JSON.stringify({
      type: "doc",
      content: [
        { type: "section", attrs: { id: "a", kind: "verse", label: "Verse 1" },
          content: [{ type: "paragraph", content: [{ type: "text", text: "hello night" }] }] },
      ],
    }),
    bodyText: "hello night",
    docType: "song",
    metadata: { bpm: 92 },
    createdAt: 1000,
    updatedAt: 2000,
  };

  it("formats per type: Fountain only for screenplays", () => {
    expect(exportFormatsFor("song").map((f) => f.format)).toEqual([
      "txt", "markdown", "docx", "pdf", "epub", "json",
    ]);
    expect(exportFormatsFor("screenplay").map((f) => f.format)).toContain(
      "fountain",
    );
    expect(exportFormatsFor("novel").map((f) => f.format)).not.toContain(
      "fountain",
    );
  });

  it("text formats carry filename/mime/text", () => {
    const txt = buildExport("txt", fields);
    expect(txt.kind).toBe("text");
    if (txt.kind === "text") {
      expect(txt.filename).toBe("my-song.txt");
      expect(txt.text).toContain("hello night");
    }
    const json = buildExport("json", fields);
    if (json.kind === "text") {
      const backup = JSON.parse(json.text) as {
        documents: { docType: string; metadata: { bpm: number } }[];
      };
      expect(backup.documents[0].docType).toBe("song");
      expect(backup.documents[0].metadata.bpm).toBe(92);
    } else {
      throw new Error("json export must be text");
    }
  });

  it("binary formats carry real file bytes", () => {
    const docx = buildExport("docx", fields);
    expect(docx.kind).toBe("binary");
    if (docx.kind === "binary") {
      // ZIP local-file magic.
      expect([...docx.bytes.subarray(0, 2)]).toEqual([0x50, 0x4b]);
      expect(docx.filename.endsWith(".docx")).toBe(true);
    }
    const pdf = buildExport("pdf", fields);
    if (pdf.kind === "binary") {
      expect(new TextDecoder().decode(pdf.bytes.subarray(0, 4))).toBe("%PDF");
    } else {
      throw new Error("pdf export must be binary");
    }
    const epub = buildExport("epub", fields);
    expect(epub.kind).toBe("binary");
  });

  it("fountain export round-trips scene headings", () => {
    const scriptFields: ExportDocumentFields = {
      ...fields,
      title: "Night Drive",
      docType: "screenplay",
      bodyJson: JSON.stringify({
        type: "doc",
        content: [
          { type: "section",
            attrs: { id: "s1", kind: "scene", label: "INT. CAR - NIGHT" },
            content: [
              { type: "paragraph", content: [{ type: "text", text: "INT. CAR - NIGHT" }] },
              { type: "paragraph", content: [{ type: "text", text: "Rain on the windshield." }] },
            ] },
        ],
      }),
      bodyText: "INT. CAR - NIGHT\nRain on the windshield.",
      metadata: {},
    };
    const fountain = buildExport("fountain", scriptFields);
    expect(fountain.kind).toBe("text");
    if (fountain.kind === "text") {
      expect(fountain.filename).toBe("night-drive.fountain");
      expect(fountain.text).toContain("INT. CAR - NIGHT");
      expect(fountain.text).toContain("Rain on the windshield.");
    }
  });

  it("safeExportFilename and bytesToBase64", () => {
    expect(safeExportFilename("  ", "txt")).toBe("versopad-document.txt");
    expect(safeExportFilename("A/B: C?", "md")).toBe("a-b-c.md");
    expect(bytesToBase64(new Uint8Array([]))).toBe("");
    expect(bytesToBase64(new Uint8Array([104, 105]))).toBe("aGk=");
    const big = new Uint8Array(100_000).fill(65);
    expect(atob(bytesToBase64(big)).length).toBe(100_000);
  });
});

describe("canvas commands", () => {
  const sections = [section("a", "verse", 0), section("b", "hook", 3)];

  it("song commands include perform, add-section kinds, jumps, exports", () => {
    const commands = buildCanvasCommands({
      docType: "song",
      isPrivate: false,
      gates: privateGates(false, false),
      focusMode: false,
      sections,
    });
    const ids = commands.map((c) => c.id);
    expect(ids).toContain("tool:perform");
    expect(ids).toContain("tool:flow");
    expect(ids).toContain("add-section:hook");
    expect(ids).toContain("jump:b");
    expect(ids).toContain("export:docx");
    expect(ids).not.toContain("export:fountain");
    expect(ids).toContain("snapshot-now");
    expect(ids).toContain("capture-clip");
    expect(ids).not.toContain("lock-now");
  });

  it("screenplay commands include screenplay tools + fountain, no perform", () => {
    const commands = buildCanvasCommands({
      docType: "screenplay",
      isPrivate: false,
      gates: privateGates(false, false),
      focusMode: true,
      sections: [section("s1", "scene", 0)],
    });
    const ids = commands.map((c) => c.id);
    expect(ids).toContain("tool:screenplay");
    expect(ids).toContain("export:fountain");
    expect(ids).toContain("add-section:scene");
    expect(ids).not.toContain("tool:perform");
    expect(commands.find((c) => c.id === "focus")?.title).toBe(
      "Leave focus mode",
    );
  });

  it("private commands omit plaintext-store actions, offer lock/analyze", () => {
    const commands = buildCanvasCommands({
      docType: "journal",
      isPrivate: true,
      gates: privateGates(true, false),
      focusMode: false,
      sections: [section("n", "notes", 0)],
    });
    const ids = commands.map((c) => c.id);
    expect(ids).not.toContain("snapshot-now");
    expect(ids).not.toContain("capture-clip");
    expect(ids).toContain("lock-now");
    expect(ids).toContain("analyze-private");
    expect(ids).toContain("add-section:notes");
    expect(ids).not.toContain("add-section:verse");
  });
});
