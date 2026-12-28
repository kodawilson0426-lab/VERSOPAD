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
  describeCleanupCounts,
  parseTagsInput,
  planPlaintextCleanup,
  planRemovePrivacy,
  removePrivacyConfirmData,
  privateGates,
  reorderBodyJsonSections,
  safeExportFilename,
  sceneReorderSectionIds,
  sectionAtLine,
  validatePassphrasePair,
} from "../src/screens/canvasWiring";
import { EditorState, TextSelection } from "prosemirror-state";
import { cursorSectionId, insertTextTransaction } from "../src/editor/operations";
import { docFromJson, versoSchema } from "../src/editor/schema";
import { docObjectToText } from "../src/editor/text";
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
    expect(ids).toContain("make-private");
    expect(ids).toContain("cleanup-plaintext");
    expect(ids).not.toContain("change-passphrase");
    expect(ids).not.toContain("remove-privacy");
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
    expect(ids).toContain("change-passphrase");
    expect(ids).toContain("cleanup-plaintext");
    expect(ids).not.toContain("make-private");
    // Remove-privacy is appended by CanvasScreen only when the entry
    // is private AND unlocked; this context has no unlocked fact, so
    // the base set must never offer it (F1).
    expect(ids).not.toContain("remove-privacy");
    expect(ids).toContain("add-section:notes");
    expect(ids).not.toContain("add-section:verse");
  });
});

describe("editor insert-at-cursor + cursor section (C3)", () => {
  const bodyJson = JSON.stringify({
    type: "doc",
    content: [
      { type: "section", attrs: { id: "a", kind: "verse", label: "Verse 1" },
        content: [{ type: "paragraph", content: [{ type: "text", text: "hello night" }] }] },
      { type: "section", attrs: { id: "b", kind: "hook", label: "Hook" },
        content: [{ type: "paragraph", content: [{ type: "text", text: "stay" }] }] },
    ],
  });
  const stateAt = (pos: number) => {
    const doc = docFromJson(bodyJson);
    return EditorState.create({
      schema: versoSchema,
      doc,
      selection: TextSelection.create(doc, pos),
    });
  };
  // Positions: 0 section-a open, 1 paragraph open, 2..12 "hello night",
  // 13 paragraph close, 14 section-a close, 15 section-b open,
  // 16 paragraph open, 17..20 "stay".
  const textOf = (state: EditorState) =>
    docObjectToText(state.doc.toJSON() as unknown);

  it("cursorSectionId follows the selection anchor", () => {
    expect(cursorSectionId(stateAt(2))).toBe("a");
    expect(cursorSectionId(stateAt(12))).toBe("a");
    expect(cursorSectionId(stateAt(17))).toBe("b");
    expect(cursorSectionId(stateAt(21))).toBe("b");
  });

  it("insertTextTransaction inserts at the cursor, cursor lands after", () => {
    const state = stateAt(7); // after "hello"
    const tr = insertTextTransaction(state, " brave");
    expect(tr).not.toBeNull();
    const next = state.apply(tr as NonNullable<typeof tr>);
    expect(textOf(next)).toBe("hello brave night\n\nstay");
    expect(next.selection.from).toBe(13);
    expect(cursorSectionId(next)).toBe("a");
  });

  it("insert replaces the selection (sheet insert over selected word)", () => {
    const doc = docFromJson(bodyJson);
    const state = EditorState.create({
      schema: versoSchema,
      doc,
      selection: TextSelection.create(doc, 17, 21), // "stay"
    });
    const tr = insertTextTransaction(state, "run");
    const next = state.apply(tr as NonNullable<typeof tr>);
    expect(textOf(next)).toBe("hello night\n\nrun");
    expect(next.selection.from).toBe(20);
  });

  it("newlines become hard breaks; empty text is a refused no-op", () => {
    const state = stateAt(21);
    const tr = insertTextTransaction(state, " now\nforever");
    const next = state.apply(tr as NonNullable<typeof tr>);
    expect(textOf(next)).toBe("hello night\n\nstay now\nforever");
    expect(insertTextTransaction(state, "")).toBeNull();
  });

  it("inserted text inherits marks at the cursor", () => {
    const boldJson = JSON.stringify({
      type: "doc",
      content: [
        { type: "section", attrs: { id: "a", kind: "verse", label: "Verse 1" },
          content: [{ type: "paragraph", content: [
            { type: "text", text: "loud", marks: [{ type: "strong" }] },
          ] }] },
      ],
    });
    const doc = docFromJson(boldJson);
    const state = EditorState.create({
      schema: versoSchema,
      doc,
      selection: TextSelection.create(doc, 5), // inside "loud", after "lou"
    });
    const tr = insertTextTransaction(state, "er");
    const next = state.apply(tr as NonNullable<typeof tr>);
    const json = JSON.stringify(next.doc.toJSON());
    expect(textOf(next)).toBe("louerd");
    expect(json).toContain('"strong"');
    // The inserted run itself carries the mark, not just the old text.
    const paragraph = (next.doc.toJSON() as {
      content: { content: { content: { text?: string; marks?: unknown[] }[] }[] }[];
    }).content[0].content[0];
    const inserted = paragraph.content.find((n) => n.text?.includes("er"));
    expect(inserted?.marks).toBeTruthy();
  });
});

describe("privacy completion planning (C3)", () => {
  it("validatePassphrasePair hard-stops empty/mismatch only", () => {
    expect(validatePassphrasePair("", "")).toMatch(/Enter a passphrase/);
    expect(validatePassphrasePair("abc", "")).toMatch(/again to confirm/);
    expect(validatePassphrasePair("abc", "abd")).toMatch(/do not match/);
    // Weak but matching proceeds (strength warns, never blocks).
    expect(validatePassphrasePair("abc", "abc")).toBeNull();
  });

  it("cleanup plan includes only this document's items", () => {
    const plan = planPlaintextCleanup(
      "doc-1",
      [
        { id: "s1", documentId: "doc-1" },
        { id: "s2", documentId: "doc-2" },
        { id: "s3", documentId: "doc-1" },
      ],
      [
        { id: "c1", sourceDocumentId: "doc-1" },
        { id: "c2", sourceDocumentId: "doc-2" },
        { id: "c3" }, // sourceless: cannot be proven ours, kept
      ],
      [
        { id: "e1", docId: "doc-1" },
        { id: "e2", docId: "doc-2" },
      ],
    );
    expect(plan.snapshotIds).toEqual(["s1", "s3"]);
    expect(plan.clipIds).toEqual(["c1"]);
    expect(plan.entityIds).toEqual(["e1"]);
    expect(plan.total).toBe(4);
    expect(planPlaintextCleanup("doc-9", [], [], []).total).toBe(0);
  });

  it("describeCleanupCounts is exact and pluralizes", () => {
    expect(describeCleanupCounts({ snapshots: 0, clips: 0, entities: 0 }))
      .toBe("nothing");
    expect(describeCleanupCounts({ snapshots: 1, clips: 2, entities: 1 }))
      .toBe("1 snapshot, 2 clips, 1 person/place");
    expect(describeCleanupCounts({ snapshots: 0, clips: 0, entities: 3 }))
      .toBe("3 people/places");
  });
});

describe("remove privacy planning (E2)", () => {
  const doc = {
    id: "doc-1",
    title: "Night entry",
    bodyJson: JSON.stringify({ type: "doc", content: [] }),
    bodyText: "dear diary",
    docType: "journal" as const,
    metadata: { private: true, tags: ["night"], folder: "Diary" },
  };
  const unlocked = { isPrivate: true, isUnlocked: true };

  it("refuses a non-private document", () => {
    const plan = planRemovePrivacy(
      doc,
      { isPrivate: false, isUnlocked: false },
      { explicitUserAction: true },
    );
    expect(plan.status).toBe("refused");
    expect(plan.payload).toBeNull();
    if (plan.status === "refused") expect(plan.reason).toBe("not-private");
  });

  it("refuses while locked, even with explicit action (no decrypt-to-disk)", () => {
    const plan = planRemovePrivacy(
      doc,
      { isPrivate: true, isUnlocked: false },
      { explicitUserAction: true },
    );
    expect(plan.status).toBe("refused");
    expect(plan.payload).toBeNull();
    if (plan.status === "refused") expect(plan.reason).toBe("locked");
  });

  it("without explicit user action: needs-confirmation, payload null", () => {
    for (const options of [{}, { explicitUserAction: false }]) {
      const plan = planRemovePrivacy(doc, unlocked, options);
      expect(plan.status).toBe("needs-confirmation");
      expect(plan.payload).toBeNull();
      if (plan.status === "needs-confirmation") {
        expect(plan.confirm.requiresExplicitUserAction).toBe(true);
        expect(plan.confirm.confirmLabel).toMatch(/plain text/);
      }
    }
    // Omitted options entirely must also never yield a payload.
    expect(planRemovePrivacy(doc, unlocked).payload).toBeNull();
  });

  it("confirm data warns about plaintext, visibility, and plaintext stores", () => {
    const confirm = removePrivacyConfirmData("Night entry");
    const text = confirm.warnings.join(" ");
    expect(text).toMatch(/readable plain text/);
    expect(text).toMatch(/library and in search/);
    expect(text).toMatch(/Snapshots, clips, people\/places/);
    expect(text).toMatch(/analysis become possible/);
    expect(text).toMatch(/Old encrypted backups still need the old passphrase/);
    expect(confirm.body).toContain(confirm.warnings[0]);
    expect(removePrivacyConfirmData("  ").warnings[0]).toMatch(/this entry/);
  });

  it("unlocked + explicit: ready payload strips private/crypto, keeps inner metadata", () => {
    const plan = planRemovePrivacy(doc, unlocked, {
      explicitUserAction: true,
    });
    expect(plan.status).toBe("ready");
    if (plan.status === "ready") {
      expect(plan.payload).toEqual({
        id: "doc-1",
        title: "Night entry",
        bodyJson: doc.bodyJson,
        bodyText: "dear diary",
        docType: "journal",
        metadata: { tags: ["night"], folder: "Diary" },
      });
      expect("private" in plan.payload.metadata).toBe(false);
      expect("crypto" in plan.payload.metadata).toBe(false);
    }
    // Input document is never mutated.
    expect(doc.metadata.private).toBe(true);
  });

  it("refuses stored ciphertext fields (crypto envelope present)", () => {
    const stored = {
      ...doc,
      title: "Private entry",
      bodyJson: "ciphertext-blob",
      bodyText: "",
      metadata: {
        private: true,
        crypto: { salt: "aaaaaaaa", iv: "bbbbbbbb", iterations: 210000 },
      },
    };
    const plan = planRemovePrivacy(stored, unlocked, {
      explicitUserAction: true,
    });
    expect(plan.status).toBe("refused");
    expect(plan.payload).toBeNull();
    if (plan.status === "refused") {
      expect(plan.reason).toBe("stored-ciphertext-fields");
    }
  });

  it("refuses an empty body (locked/redacted fields)", () => {
    const plan = planRemovePrivacy(
      { ...doc, bodyJson: "", bodyText: "" },
      unlocked,
      { explicitUserAction: true },
    );
    expect(plan.status).toBe("refused");
    expect(plan.payload).toBeNull();
    if (plan.status === "refused") expect(plan.reason).toBe("empty-body");
  });

  it("after removal the private gates lift (snapshots/clips/entities possible)", () => {
    // The warning copy promises this; pin it to the gate logic.
    expect(privateGates(true, false).canSnapshot).toBe(false);
    const lifted = privateGates(false, false);
    expect(lifted.canSnapshot).toBe(true);
    expect(lifted.canCaptureClip).toBe(true);
    expect(lifted.canEditEntities).toBe(true);
    expect(lifted.canAnalyze).toBe(true);
  });
});
