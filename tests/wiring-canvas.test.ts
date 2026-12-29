/*
 * Integration lane I2: pure canvas wiring logic (src/screens/canvasWiring).
 * Covers docType kind sets (WIRING §3), full-object metadata handling
 * (§4), private gates (§1/§5), board/beat reorder guards, export
 * building (§2), and the command set.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { SectionInfo } from "../src/contract";
import {
  EMPTY_WRITING_GOALS,
  SECTION_KINDS_BY_DOC_TYPE,
  analysisDebounceMs,
  appendIdeaSectionToBodyJson,
  convertIdeaToSectionWithReopen,
  defaultIdeaSectionKind,
  ideaSectionKindOptions,
  analysisOverrides,
  audioVariantForDocType,
  buildReaderInput,
  clearWritingGoals,
  loadWritingGoals,
  parseWritingGoalInput,
  parseWritingGoals,
  privateTakeAccessFor,
  recordDisabledReasonFor,
  runBeatEncryption,
  runLegacyTakeEncryption,
  runPassphraseChangeBeatMigration,
  runPassphraseChangeTakeMigration,
  runRemovePrivacyBeatDecryption,
  runRemovePrivacyTakeDecryption,
  recordWritingGoalsDelta,
  saveWritingGoals,
  serializeWritingGoals,
  toolbarScrollAffordance,
  writingGoalsStorageKey,
  beatsPerBarFromMetadata,
  cancelDeferredLock,
  editorTextColumnWidth,
  formatSessionTime,
  buildCanvasCommands,
  buildExport,
  canvasCompileLabel,
  canvasCompilePrivateNotice,
  canvasCompileRefusal,
  compileDocumentFromCanvasPayload,
  bytesToBase64,
  cleanMetadata,
  defaultSectionKind,
  exportFormatsFor,
  isRetryableSaveError,
  lastWordOfText,
  mergeMetadata,
  describeCleanupCounts,
  parseTagsInput,
  planPlaintextCleanup,
  pureFocusHud,
  planRemovePrivacy,
  removePrivacyConfirmData,
  privateGates,
  reorderBodyJsonSections,
  rhymeGroupsEqual,
  safeExportFilename,
  saveRetryDelayMs,
  scheduleDeferredLock,
  sectionsEqual,
  typewriterFraction,
  typewriterScrollTop,
  sceneReorderSectionIds,
  sectionAtLine,
  validatePassphrasePair,
} from "../src/screens/canvasWiring";
import { EditorState, TextSelection } from "prosemirror-state";
import { cursorSectionId, insertTextTransaction } from "../src/editor/operations";
import { docFromJson, versoSchema } from "../src/editor/schema";
import { docObjectToText } from "../src/editor/text";
import type {
  BeatMigrationStoreLike,
  BeatMigrationSummary,
  ExportDocumentFields,
  PrivateTakeAccessLike,
  TakeMigrationStoreLike,
  TakeMigrationSummary,
  WritingGoalsStorage,
} from "../src/screens/canvasWiring";
import {
  micPermissionState,
  openAppSettings,
  secureStoreGet,
  secureStoreReset,
  secureStoreSet,
} from "../src/native/bridge";
import { isReaderLocked } from "../src/reader/model";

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

describe("autosave retry + doc-switch lock (lane G3)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("save retry backoff is bounded", () => {
    expect(saveRetryDelayMs(0)).toBe(1_000);
    expect(saveRetryDelayMs(1)).toBe(2_000);
    expect(saveRetryDelayMs(4)).toBe(30_000);
    expect(saveRetryDelayMs(5)).toBeNull();
    expect(saveRetryDelayMs(-1)).toBeNull();
    expect(saveRetryDelayMs(1.5)).toBeNull();
  });

  it("locked-private save refusals are never auto-retried", () => {
    expect(isRetryableSaveError({ code: "PRIVATE_LOCKED_SAVE" })).toBe(false);
    expect(isRetryableSaveError({ code: "LOCKED" })).toBe(false);
    expect(isRetryableSaveError({ code: "STALE_SESSION" })).toBe(true);
    expect(isRetryableSaveError(new Error("disk full"))).toBe(true);
    expect(isRetryableSaveError(null)).toBe(true);
  });

  it("deferred lock fires on leave, and same-doc reopen cancels it", () => {
    vi.useFakeTimers();
    const session = {};
    const lock = vi.fn();
    scheduleDeferredLock(session, "doc-1", lock);
    // Reopen same document before the macrotask: cancelled.
    expect(cancelDeferredLock(session, "doc-1")).toBe(true);
    vi.advanceTimersByTime(10);
    expect(lock).not.toHaveBeenCalled();
    // Leave for real: fires once.
    scheduleDeferredLock(session, "doc-1", lock);
    vi.advanceTimersByTime(0);
    expect(lock).toHaveBeenCalledTimes(1);
    expect(cancelDeferredLock(session, "doc-1")).toBe(false);
  });

  it("switching documents does not cancel the previous doc's lock", () => {
    vi.useFakeTimers();
    const session = {};
    const lockA = vi.fn();
    const lockB = vi.fn();
    scheduleDeferredLock(session, "doc-a", lockA);
    // Canvas for doc-b mounts and cancels only its own pending lock.
    expect(cancelDeferredLock(session, "doc-b")).toBe(false);
    scheduleDeferredLock(session, "doc-b", lockB);
    vi.advanceTimersByTime(0);
    expect(lockA).toHaveBeenCalledTimes(1);
    expect(lockB).toHaveBeenCalledTimes(1);
  });

  it("rescheduling a deferred lock replaces the pending one", () => {
    vi.useFakeTimers();
    const session = {};
    const first = vi.fn();
    const second = vi.fn();
    scheduleDeferredLock(session, "doc-1", first);
    scheduleDeferredLock(session, "doc-1", second);
    vi.advanceTimersByTime(0);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe("large-document render economy helpers (lane G3)", () => {
  it("rhymeGroupsEqual / sectionsEqual detect identity-preserving reuse", () => {
    expect(rhymeGroupsEqual([0, null, 2], [0, null, 2])).toBe(true);
    expect(rhymeGroupsEqual([0, null], [0, 1])).toBe(false);
    expect(rhymeGroupsEqual([0], [0, null])).toBe(false);
    const a = [section("s1", "verse", 0, 4), section("s2", "hook", 5, 2)];
    const b = [section("s1", "verse", 0, 4), section("s2", "hook", 5, 2)];
    expect(sectionsEqual(a, b)).toBe(true);
    expect(sectionsEqual(a, [b[0], { ...b[1], lineCount: 3 }])).toBe(false);
    expect(sectionsEqual(a, [b[1], b[0]])).toBe(false);
  });

  it("lastWordOfText scans only the tail, with apostrophe semantics", () => {
    expect(lastWordOfText("")).toBe("");
    expect(lastWordOfText("   \n  ")).toBe("");
    expect(lastWordOfText("write all day everyday")).toBe("everyday");
    expect(lastWordOfText("write all day everyday\n\n")).toBe("everyday");
    expect(lastWordOfText("don't stop believin'!")).toBe("believin");
    expect(lastWordOfText("rock'n'roll tonight")).toBe("tonight");
    expect(lastWordOfText("it was rock'n'roll")).toBe("rock'n'roll");
    expect(lastWordOfText("word...")).toBe("word");
    expect(lastWordOfText("123 456")).toBe("");
  });

  it("analysis debounce scales with document size, capped", () => {
    expect(analysisDebounceMs(0)).toBe(400);
    expect(analysisDebounceMs(2_000)).toBe(402);
    expect(analysisDebounceMs(400_000)).toBe(800);
    expect(analysisDebounceMs(5_000_000)).toBe(1_200);
    expect(analysisDebounceMs(NaN)).toBe(400);
  });
});

describe("Pure Focus Mode logic (lane G3, all docTypes)", () => {
  it("typewriter fraction adapts to container height", () => {
    expect(typewriterFraction(915)).toBe(0.42);
    expect(typewriterFraction(640)).toBe(0.42);
    // Short landscape: 42% of 360 still leaves >96px context.
    expect(typewriterFraction(360)).toBe(0.42);
    // Keyboard-up tiny container: fraction grows to keep ~96px above.
    expect(typewriterFraction(200)).toBeCloseTo(96 / 200, 5);
    expect(typewriterFraction(120)).toBe(0.55); // capped
    expect(typewriterFraction(0)).toBe(0.42);
    expect(typewriterFraction(NaN)).toBe(0.42);
  });

  it("typewriter scroll places the line and skips no-ops", () => {
    // Cursor at viewport y=600, container top 100, height 800,
    // fraction 0.42 -> line should sit at 100+336=436; scroll +164.
    expect(
      typewriterScrollTop({
        scrollTop: 1000,
        cursorTop: 600,
        containerTop: 100,
        containerHeight: 800,
      }),
    ).toBe(1164);
    // Already there: null (no jitter).
    expect(
      typewriterScrollTop({
        scrollTop: 1164,
        cursorTop: 436,
        containerTop: 100,
        containerHeight: 800,
      }),
    ).toBeNull();
    // Near document start: clamped at 0.
    expect(
      typewriterScrollTop({
        scrollTop: 10,
        cursorTop: 150,
        containerTop: 100,
        containerHeight: 800,
      }),
    ).toBe(0);
    expect(
      typewriterScrollTop({
        scrollTop: 0,
        cursorTop: NaN,
        containerTop: 0,
        containerHeight: 800,
      }),
    ).toBeNull();
  });

  it("session timer formats m:ss and h:mm:ss", () => {
    expect(formatSessionTime(0)).toBe("0:00");
    expect(formatSessionTime(65_000)).toBe("1:05");
    expect(formatSessionTime(3_725_000)).toBe("1:02:05");
    expect(formatSessionTime(-5)).toBe("0:00");
  });

  it("HUD reports session words and goal honestly", () => {
    expect(
      pureFocusHud({
        elapsedMs: 125_000,
        wordsAtStart: 1000,
        wordCount: 1120,
        goalWords: 2000,
      }),
    ).toEqual({
      timerLabel: "2:05",
      sessionWordsLabel: "+120 words this session",
      goalLabel: "1,120 / 2,000 words · 56%",
    });
    // Deleting words shows a negative delta, never a fake gain.
    expect(
      pureFocusHud({ elapsedMs: 0, wordsAtStart: 100, wordCount: 99 })
        .sessionWordsLabel,
    ).toBe("−1 word this session");
    expect(
      pureFocusHud({ elapsedMs: 0, wordsAtStart: 5, wordCount: 5 }).goalLabel,
    ).toBeNull();
    // Goal percent caps at 100.
    expect(
      pureFocusHud({
        elapsedMs: 0,
        wordsAtStart: 0,
        wordCount: 3000,
        goalWords: 2000,
      }).goalLabel,
    ).toContain("100%");
  });

  it("pure-focus command is offered for every docType", () => {
    for (const docType of [
      "song",
      "novel",
      "poem",
      "screenplay",
      "journal",
      "general",
    ] as const) {
      const commands = buildCanvasCommands({
        docType,
        isPrivate: docType === "journal",
        gates: privateGates(docType === "journal", false),
        focusMode: false,
        sections: [],
      });
      expect(commands.map((c) => c.id)).toContain("pure-focus");
    }
  });
});

describe("phone-fit editor column per viewport class (lane G3)", () => {
  // [label, width, height, expected text column px]
  const viewports: Array<[string, number, number, number]> = [
    ["small phone 320x568", 320, 568, 251],
    ["phone 360x640", 360, 640, 288],
    ["Note10+ 412x915", 412, 915, 331],
    ["foldable/tablet 600x960", 600, 960, 503],
    ["tablet 800x1280", 800, 1280, 575],
    ["landscape 915x412", 915, 412, 575],
    ["landscape 640x360", 640, 360, 543],
  ];

  for (const [label, width, , expected] of viewports) {
    it(label, () => {
      const column = editorTextColumnWidth(width);
      expect(Math.abs(column - expected)).toBeLessThanOrEqual(1);
      // Readable minimum even on the narrowest phone, and never
      // wider than the viewport itself.
      expect(column).toBeGreaterThan(240);
      expect(column).toBeLessThan(width);
    });
  }

  it("tablet column caps and centers instead of stretching", () => {
    expect(editorTextColumnWidth(800)).toBe(editorTextColumnWidth(1280));
    expect(editorTextColumnWidth(600)).toBeLessThan(
      editorTextColumnWidth(800),
    );
  });
});

describe("canvas integration (lane IB)", () => {
  const allDocTypes = [
    "song",
    "novel",
    "poem",
    "screenplay",
    "journal",
    "general",
  ] as const;

  it("P0 G-Pr1/I2: wired private docs record encrypted; unwired stay disabled honestly", () => {
    for (const docType of allDocTypes) {
      // Encrypted access wired (I2): no blanket reason — the strip
      // derives the locked-state reason itself.
      expect(recordDisabledReasonFor(true, docType, true)).toBeUndefined();
      // Defensive private-but-not-wired state keeps the hard-off gate.
      const reason = recordDisabledReasonFor(true, docType);
      expect(reason, docType).toBeTruthy();
      expect(reason).toContain("unencrypted");
      expect(reason).toContain("outside");
      expect(reason).toContain("encryption");
      // Existing takes are not pretended-protected.
      expect(reason).toContain("not encrypted either");
      expect(recordDisabledReasonFor(true, docType, false)).toBe(reason);
      // Non-private documents record normally either way.
      expect(recordDisabledReasonFor(false, docType)).toBeUndefined();
      expect(recordDisabledReasonFor(false, docType, true)).toBeUndefined();
    }
    expect(recordDisabledReasonFor(true, "journal")).toContain(
      "private entry's encryption",
    );
  });

  it("G-D1: perform variant stays song/poem, voice-notes for the prose types", () => {
    expect(audioVariantForDocType("song")).toBe("performance");
    expect(audioVariantForDocType("poem")).toBe("performance");
    for (const docType of ["novel", "screenplay", "journal", "general"] as const) {
      expect(audioVariantForDocType(docType)).toBe("voice-notes");
    }
    // Commands mirror the tabs: voice for prose, perform song/poem.
    for (const docType of allDocTypes) {
      const ids = buildCanvasCommands({
        docType,
        isPrivate: false,
        gates: privateGates(false, false),
        focusMode: false,
        sections: [],
      }).map((c) => c.id);
      expect(ids).toContain("reader");
      if (docType === "song" || docType === "poem") {
        expect(ids).toContain("tool:perform");
        expect(ids).not.toContain("tool:voice");
      } else {
        expect(ids).toContain("tool:voice");
        expect(ids).not.toContain("tool:perform");
      }
    }
  });

  it("reader input: locked private carries no title/body/metadata; unlocked only via unlockedContent", () => {
    const base = {
      id: "doc-1",
      title: "Secret title",
      docType: "journal" as const,
      metadata: { tags: ["diary"], goalWords: 500 },
      bodyJson: '{"type":"doc"}',
      bodyText: "secret body",
    };
    const locked = buildReaderInput({ ...base, isPrivate: true, unlocked: false });
    expect(isReaderLocked(locked)).toBe(true);
    expect(locked.title).toBe("");
    expect(locked.bodyJson).toBeUndefined();
    expect(locked.bodyText).toBeUndefined();
    expect(locked.unlockedContent).toBeNull();
    expect(locked.metadata).toEqual({ private: true });
    expect(JSON.stringify(locked)).not.toContain("secret");
    expect(JSON.stringify(locked)).not.toContain("Secret");

    const unlocked = buildReaderInput({ ...base, isPrivate: true, unlocked: true });
    expect(isReaderLocked(unlocked)).toBe(false);
    expect(unlocked.bodyJson).toBeUndefined();
    expect(unlocked.bodyText).toBeUndefined();
    expect(unlocked.unlockedContent).toEqual({
      title: "Secret title",
      bodyJson: base.bodyJson,
      bodyText: "secret body",
    });
    expect(unlocked.metadata?.private).toBe(true);

    const plain = buildReaderInput({
      ...base,
      docType: "novel",
      metadata: {
        private: true,
        crypto: { salt: "x", iv: "y", iterations: 210000 },
        tags: ["a"],
      },
      isPrivate: false,
      unlocked: false,
    });
    expect(isReaderLocked(plain)).toBe(false);
    expect(plain.bodyText).toBe("secret body");
    expect(plain.metadata?.private).toBeUndefined();
    expect(
      (plain.metadata as Record<string, unknown>).crypto,
    ).toBeUndefined();
  });

  it("G-D2: analysis overrides merge the slang seed under user overrides", () => {
    const merged = analysisOverrides({ finna: "F IH1 N AH1" });
    // User wins for a seed word.
    expect(merged.finna).toBe("F IH1 N AH1");
    // Other seed words are known without being taught.
    expect(merged.bruh).toBeTruthy();
    expect(Object.keys(merged).length).toBeGreaterThan(100);
    const seedOnly = analysisOverrides({});
    expect(seedOnly.finna).toBe("F IH1 N AH0");
  });

  it("toolbar affordance shows exactly when tools hide off an edge", () => {
    // 412px phone, toolbar content wider than the box, at start.
    expect(
      toolbarScrollAffordance({ scrollLeft: 0, scrollWidth: 640, clientWidth: 412 }),
    ).toEqual({ canScrollLeft: false, canScrollRight: true });
    // Scrolled to the end: left cue only.
    expect(
      toolbarScrollAffordance({ scrollLeft: 228, scrollWidth: 640, clientWidth: 412 }),
    ).toEqual({ canScrollLeft: true, canScrollRight: false });
    // Middle: both.
    expect(
      toolbarScrollAffordance({ scrollLeft: 100, scrollWidth: 640, clientWidth: 412 }),
    ).toEqual({ canScrollLeft: true, canScrollRight: true });
    // Everything fits (tablet): no cue.
    expect(
      toolbarScrollAffordance({ scrollLeft: 0, scrollWidth: 800, clientWidth: 800 }),
    ).toEqual({ canScrollLeft: false, canScrollRight: false });
    // Degenerate metrics never fake a cue.
    expect(
      toolbarScrollAffordance({ scrollLeft: NaN, scrollWidth: 640, clientWidth: 412 }),
    ).toEqual({ canScrollLeft: false, canScrollRight: false });
    expect(
      toolbarScrollAffordance({ scrollLeft: 0, scrollWidth: 640, clientWidth: 0 }),
    ).toEqual({ canScrollLeft: false, canScrollRight: false });
  });

  describe("writing goals persistence (G-D3)", () => {
    function fakeStorage(initial: Record<string, string> = {}) {
      const map = new Map(Object.entries(initial));
      const storage: WritingGoalsStorage = {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value) => void map.set(key, value),
        removeItem: (key) => void map.delete(key),
      };
      return { map, storage };
    }

    it("round-trips per document id, keyed and additive", () => {
      const { map, storage } = fakeStorage();
      const goals = {
        dailyGoalWords: 500,
        sessionGoalWords: 250,
        writingDays: [{ dateKey: "2026-12-28", words: 320 }],
      };
      expect(saveWritingGoals(storage, "doc/a b", goals)).toBe(true);
      expect([...map.keys()]).toEqual([writingGoalsStorageKey("doc/a b")]);
      expect(loadWritingGoals(storage, "doc/a b")).toEqual(goals);
      // A different document has its own (empty) goals.
      expect(loadWritingGoals(storage, "other")).toEqual(EMPTY_WRITING_GOALS);
      clearWritingGoals(storage, "doc/a b");
      expect(loadWritingGoals(storage, "doc/a b")).toEqual(EMPTY_WRITING_GOALS);
    });

    it("corrupt or malformed storage reads empty, never crashes", () => {
      expect(parseWritingGoals(null)).toEqual(EMPTY_WRITING_GOALS);
      expect(parseWritingGoals("{broken")).toEqual(EMPTY_WRITING_GOALS);
      expect(parseWritingGoals('"text"')).toEqual(EMPTY_WRITING_GOALS);
      expect(parseWritingGoals("[1,2]")).toEqual(EMPTY_WRITING_GOALS);
      const mixed = parseWritingGoals(
        JSON.stringify({
          dailyGoalWords: -5,
          sessionGoalWords: 300.9,
          writingDays: [
            { dateKey: "2026-12-28", words: 100 },
            { dateKey: "not-a-date", words: 999 },
            { dateKey: "2026-12-28", words: 50 },
            { dateKey: "2026-12-27", words: -20 },
            "junk",
          ],
          futureField: { anything: true },
        }),
      );
      expect(mixed.dailyGoalWords).toBeNull();
      expect(mixed.sessionGoalWords).toBe(300);
      expect(mixed.writingDays).toEqual([
        { dateKey: "2026-12-27", words: 0 },
        { dateKey: "2026-12-28", words: 150 },
      ]);
      // Throwing storage is survivable on every path.
      const throwing: WritingGoalsStorage = {
        getItem: () => { throw new Error("denied"); },
        setItem: () => { throw new Error("full"); },
        removeItem: () => { throw new Error("denied"); },
      };
      expect(loadWritingGoals(throwing, "x")).toEqual(EMPTY_WRITING_GOALS);
      expect(saveWritingGoals(throwing, "x", EMPTY_WRITING_GOALS)).toBe(false);
      expect(() => clearWritingGoals(throwing, "x")).not.toThrow();
      expect(loadWritingGoals(null, "x")).toEqual(EMPTY_WRITING_GOALS);
      expect(saveWritingGoals(null, "x", EMPTY_WRITING_GOALS)).toBe(false);
    });

    it("goal input parsing: blank clears, junk is an honest error", () => {
      expect(parseWritingGoalInput("")).toEqual({ ok: true, goal: null });
      expect(parseWritingGoalInput(" 500 ")).toEqual({ ok: true, goal: 500 });
      expect(parseWritingGoalInput("0").ok).toBe(false);
      expect(parseWritingGoalInput("-3").ok).toBe(false);
      expect(parseWritingGoalInput("12.5").ok).toBe(false);
      expect(parseWritingGoalInput("many").ok).toBe(false);
      expect(parseWritingGoalInput("99999999").ok).toBe(false);
    });

    it("records net deltas on the local day, clamped, zero is a no-op", () => {
      const noon = new Date(2026, 11, 28, 12, 0, 0).getTime();
      const start = { ...EMPTY_WRITING_GOALS, dailyGoalWords: 500 };
      const after = recordWritingGoalsDelta(start, 320, noon);
      expect(after.writingDays).toEqual([
        { dateKey: "2026-12-28", words: 320 },
      ]);
      const deleted = recordWritingGoalsDelta(after, -400, noon);
      expect(deleted.writingDays).toEqual([
        { dateKey: "2026-12-28", words: 0 },
      ]);
      expect(recordWritingGoalsDelta(after, 0, noon)).toBe(after);
      expect(recordWritingGoalsDelta(after, NaN, noon)).toBe(after);
      // Serialized form stays bounded/sanitized.
      expect(parseWritingGoals(serializeWritingGoals(after))).toEqual(after);
    });
  });

  describe("bridge fallbacks (G1 methods, browser path)", () => {
    it("secureStoreReset clears the in-memory store, honestly non-persistent", async () => {
      await secureStoreSet({ key: "ib.test", value: "secret" });
      await expect(secureStoreReset()).resolves.toEqual({
        reset: true,
        persistent: false,
      });
      await expect(secureStoreGet({ key: "ib.test" })).resolves.toEqual({
        value: null,
        persistent: false,
      });
    });

    it("micPermissionState never invents permanently_denied off-native", async () => {
      const result = await micPermissionState();
      expect(["granted", "not_asked", "denied", "unknown"]).toContain(
        result.state,
      );
      expect(typeof result.canAskAgain).toBe("boolean");
    });

    it("openAppSettings reports opened:false where no settings page exists", async () => {
      await expect(openAppSettings()).resolves.toEqual({ opened: false });
    });
  });
});

describe("encrypted private takes wiring (lane I2)", () => {
  const summary = (
    partial: Partial<TakeMigrationSummary> = {},
  ): TakeMigrationSummary => ({
    converted: 0,
    reencrypted: 0,
    decrypted: 0,
    alreadyCurrent: 0,
    failed: [],
    ...partial,
  });

  const access: PrivateTakeAccessLike = {
    documentId: "doc-1",
    passphraseFor: () => "passphrase",
    subscribeLock: () => () => undefined,
    touch: () => undefined,
  };

  function fakeStore(
    overrides: Partial<TakeMigrationStoreLike> = {},
  ): TakeMigrationStoreLike {
    return {
      encryptLegacyTakes: async () => summary(),
      reencryptTakes: async () => summary(),
      decryptTakesToPlaintext: async () => summary(),
      ...overrides,
    };
  }

  it("adapter pulls the passphrase live, maps lock events, touches, and is absent when not private", () => {
    let passphrase: string | undefined = "live passphrase";
    const listeners = new Set<(event: { id: string }) => void>();
    const touched: string[] = [];
    const session = {
      passphraseFor: (id: string) =>
        id === "doc-1" ? passphrase : undefined,
      subscribe: (listener: (event: { id: string }) => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      touch: (id: string) => {
        touched.push(id);
        return true;
      },
    };
    expect(privateTakeAccessFor(session, "doc-1", false)).toBeUndefined();
    const adapter = privateTakeAccessFor(session, "doc-1", true)!;
    expect(adapter.documentId).toBe("doc-1");
    expect(adapter.passphraseFor("doc-1")).toBe("live passphrase");
    // Never a snapshot: a later lock is visible on the next call.
    passphrase = undefined;
    expect(adapter.passphraseFor("doc-1")).toBeUndefined();
    const locked: string[] = [];
    const unsubscribe = adapter.subscribeLock((id) => locked.push(id));
    for (const listener of listeners) listener({ id: "doc-1" });
    expect(locked).toEqual(["doc-1"]);
    unsubscribe();
    expect(listeners.size).toBe(0);
    adapter.touch("doc-1");
    expect(touched).toEqual(["doc-1"]);
  });

  it("make-private legacy encryption: complete, partial, and thrown outcomes are honest", async () => {
    const complete = await runLegacyTakeEncryption({
      store: fakeStore({
        encryptLegacyTakes: async (_id, _access, options) => {
          options?.onProgress?.({ done: 2, total: 2, failed: 0 });
          return summary({ converted: 2 });
        },
      }),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(complete.status).toBe("complete");
    expect(complete.message).toContain("2 voice takes");
    expect(complete.message).toContain("now encrypted");

    const none = await runLegacyTakeEncryption({
      store: fakeStore(),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(none).toMatchObject({ status: "complete", message: null });

    const partial = await runLegacyTakeEncryption({
      store: fakeStore({
        encryptLegacyTakes: async () =>
          summary({ converted: 1, failed: ["take-bad"] }),
      }),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(partial.status).toBe("partial");
    // Never claims the failed take is encrypted.
    expect(partial.message).toContain("1 of 2 voice takes");
    expect(partial.message).toContain("still stored unencrypted");
    expect(partial.message).toContain("do not assume they are protected");

    const thrown = await runLegacyTakeEncryption({
      store: fakeStore({
        encryptLegacyTakes: async () => {
          throw new Error("idb gone");
        },
      }),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(thrown.status).toBe("failed");
    expect(thrown.message).toContain("still stored unencrypted");
  });

  it("remove-privacy confirm names the exact encrypted-take count", () => {
    expect(removePrivacyConfirmData("Night", 3).warnings.join(" ")).toContain(
      "3 encrypted voice takes will be decrypted to readable plain text",
    );
    expect(removePrivacyConfirmData("Night", 1).warnings.join(" ")).toContain(
      "1 encrypted voice take will be decrypted",
    );
    expect(removePrivacyConfirmData("Night", 0).warnings.join(" ")).toContain(
      "no encrypted voice takes",
    );
    // Unknown count (planner path) still warns, without inventing one.
    const unknown = removePrivacyConfirmData("Night").warnings.join(" ");
    expect(unknown).toContain("Any encrypted voice takes");
    expect(unknown).toContain("privacy removal stops");
  });

  it("remove-privacy decryption: complete proceeds, partial/thrown abort with honest state", async () => {
    const complete = await runRemovePrivacyTakeDecryption({
      store: fakeStore({
        decryptTakesToPlaintext: async () => summary({ decrypted: 2 }),
      }),
      documentId: "doc-1",
      access,
    });
    expect(complete.status).toBe("complete");
    expect(complete.message).toContain("2 voice takes decrypted");

    const partial = await runRemovePrivacyTakeDecryption({
      store: fakeStore({
        decryptTakesToPlaintext: async () =>
          summary({ decrypted: 1, failed: ["take-bad"] }),
      }),
      documentId: "doc-1",
      access,
    });
    expect(partial.status).toBe("partial");
    expect(partial.message).toContain("Privacy was not removed");
    expect(partial.message).toContain("strand it unplayable");
    expect(partial.message).toContain("still-private document");

    const thrown = await runRemovePrivacyTakeDecryption({
      store: fakeStore({
        decryptTakesToPlaintext: async () => {
          throw new Error("locked");
        },
      }),
      documentId: "doc-1",
      access,
    });
    expect(thrown.status).toBe("failed");
    expect(thrown.message).toContain("document stays private");
  });

  it("passphrase change: complete move reports counts and never rolls back", async () => {
    const calls: string[] = [];
    const outcome = await runPassphraseChangeTakeMigration({
      store: fakeStore({
        reencryptTakes: async (_id, oldPass, newPass) => {
          calls.push(`${oldPass}->${newPass}`);
          return summary({ reencrypted: 2, converted: 1 });
        },
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => {
        calls.push("rollback");
        return "rolled-back";
      },
    });
    expect(outcome.status).toBe("complete");
    expect(outcome.message).toContain("3 voice takes re-encrypted");
    expect(calls).toEqual(["old->new"]);
  });

  it("passphrase change: a failed take rolls document and takes back to the old passphrase", async () => {
    const calls: string[] = [];
    const outcome = await runPassphraseChangeTakeMigration({
      store: fakeStore({
        reencryptTakes: async (_id, oldPass, newPass) => {
          calls.push(`${oldPass}->${newPass}`);
          return oldPass === "old"
            ? summary({ reencrypted: 1, failed: ["take-bad"] })
            : summary({ reencrypted: 1, alreadyCurrent: 1 });
        },
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => {
        calls.push("rollback-document");
        return "rolled-back";
      },
    });
    expect(outcome.status).toBe("rolled-back");
    expect(outcome.message).toContain("old passphrase still opens");
    // Document rolls back before takes move new -> old.
    expect(calls).toEqual(["old->new", "rollback-document", "new->old"]);
  });

  it("passphrase change: thrown migration also rolls back; failed rollback is honest partial", async () => {
    const rolledBack = await runPassphraseChangeTakeMigration({
      store: fakeStore({
        reencryptTakes: async (_id, oldPass) => {
          if (oldPass === "old") throw new Error("idb gone");
          return summary({ alreadyCurrent: 2 });
        },
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => "rolled-back",
    });
    expect(rolledBack.status).toBe("rolled-back");
    expect(rolledBack.message).toContain("could not be re-encrypted");

    const partial = await runPassphraseChangeTakeMigration({
      store: fakeStore({
        reencryptTakes: async (_id, oldPass) =>
          oldPass === "old"
            ? summary({ reencrypted: 1, failed: ["take-bad"] })
            : summary({ failed: ["take-stuck"] }),
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => "save-pending",
    });
    expect(partial.status).toBe("partial");
    expect(partial.message).toContain("did not fully finish");
    expect(partial.message).toContain("Keep the app open and save again");
    expect(partial.message).toContain("locked placeholder");
    expect(partial.message).toContain("again will retry");

    const docFailed = await runPassphraseChangeTakeMigration({
      store: fakeStore({
        reencryptTakes: async (_id, oldPass) =>
          oldPass === "old"
            ? summary({ failed: ["take-bad"] })
            : summary({ alreadyCurrent: 1 }),
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => "failed",
    });
    expect(docFailed.status).toBe("partial");
    expect(docFailed.message).toContain("still opens with the new one");
  });
});

describe("encrypted imported beat wiring (lane I4, J3 contract)", () => {
  const access: PrivateTakeAccessLike = {
    documentId: "doc-1",
    passphraseFor: () => "passphrase",
    subscribeLock: () => () => undefined,
    touch: () => undefined,
  };
  const beat = (
    status: BeatMigrationSummary["status"],
  ): BeatMigrationSummary => ({ status });

  function fakeBeatStore(
    overrides: Partial<BeatMigrationStoreLike> = {},
  ): BeatMigrationStoreLike {
    return {
      encryptBeat: async () => beat("absent"),
      reencryptBeat: async () => beat("absent"),
      decryptBeatToPlaintext: async () => beat("absent"),
      ...overrides,
    };
  }
  const takeSummary = (
    partial: Partial<TakeMigrationSummary> = {},
  ): TakeMigrationSummary => ({
    converted: 0,
    reencrypted: 0,
    decrypted: 0,
    alreadyCurrent: 0,
    failed: [],
    ...partial,
  });
  function fakeTakeStore(
    overrides: Partial<TakeMigrationStoreLike> = {},
  ): TakeMigrationStoreLike {
    return {
      encryptLegacyTakes: async () => takeSummary(),
      reencryptTakes: async () => takeSummary(),
      decryptTakesToPlaintext: async () => takeSummary(),
      ...overrides,
    };
  }

  it("beat encryption: converted/already-current/absent messages, thrown is honest", async () => {
    const converted = await runBeatEncryption({
      store: fakeBeatStore({ encryptBeat: async () => beat("converted") }),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(converted).toMatchObject({ status: "complete" });
    expect(converted.message).toContain("beat is now encrypted");

    const already = await runBeatEncryption({
      store: fakeBeatStore({
        encryptBeat: async () => beat("already-current"),
      }),
      documentId: "doc-1",
      access,
      context: "passphrase-change",
    });
    expect(already.message).toContain("already encrypted under this passphrase");

    const absent = await runBeatEncryption({
      store: fakeBeatStore(),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(absent).toMatchObject({ status: "complete", message: null });

    const thrown = await runBeatEncryption({
      store: fakeBeatStore({
        encryptBeat: async () => {
          throw new Error("locked");
        },
      }),
      documentId: "doc-1",
      access,
      context: "make-private",
    });
    expect(thrown.status).toBe("failed");
    expect(thrown.message).toContain("This document is private now");
    expect(thrown.message).toContain("may still be stored unencrypted");
    expect(thrown.message).toContain("do not assume it is protected");
  });

  it("remove-privacy confirm names the exact beat state", () => {
    expect(
      removePrivacyConfirmData("Night", 0, "encrypted").warnings.join(" "),
    ).toContain("encrypted imported beat will be decrypted");
    expect(
      removePrivacyConfirmData("Night", 0, "plaintext").warnings.join(" "),
    ).toContain("beat is already stored unencrypted");
    expect(
      removePrivacyConfirmData("Night", 0, "absent").warnings.join(" "),
    ).toContain("no imported beat");
    const unknown = removePrivacyConfirmData("Night", 0).warnings.join(" ");
    expect(unknown).toContain("If this document has an encrypted imported beat");
    expect(unknown).toContain("privacy removal stops");
  });

  it("remove-privacy beat decryption: complete proceeds, thrown aborts with honest partial state", async () => {
    const decrypted = await runRemovePrivacyBeatDecryption({
      store: fakeBeatStore({
        decryptBeatToPlaintext: async () => beat("decrypted"),
      }),
      documentId: "doc-1",
      access,
    });
    expect(decrypted.status).toBe("complete");
    expect(decrypted.message).toContain("beat was decrypted to plain text");

    const absent = await runRemovePrivacyBeatDecryption({
      store: fakeBeatStore(),
      documentId: "doc-1",
      access,
    });
    expect(absent).toMatchObject({ status: "complete", message: null });

    const thrown = await runRemovePrivacyBeatDecryption({
      store: fakeBeatStore({
        decryptBeatToPlaintext: async () => {
          throw new Error("damaged");
        },
      }),
      documentId: "doc-1",
      access,
      takesDecrypted: true,
    });
    expect(thrown.status).toBe("failed");
    expect(thrown.message).toContain("Privacy was not removed");
    expect(thrown.message).toContain("strand it unplayable");
    expect(thrown.message).toContain("still-private document");
    expect(thrown.message).toContain("Remove the beat in Performance");

    const thrownNoTakes = await runRemovePrivacyBeatDecryption({
      store: fakeBeatStore({
        decryptBeatToPlaintext: async () => {
          throw new Error("damaged");
        },
      }),
      documentId: "doc-1",
      access,
    });
    expect(thrownNoTakes.message).not.toContain("Voice takes already");
  });

  it("passphrase change: beat moves after takes and never rolls back on success", async () => {
    const calls: string[] = [];
    const outcome = await runPassphraseChangeBeatMigration({
      beatStore: fakeBeatStore({
        reencryptBeat: async (_id, oldPass, newPass) => {
          calls.push(`beat ${oldPass}->${newPass}`);
          return beat("reencrypted");
        },
      }),
      takeStore: fakeTakeStore(),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => {
        calls.push("rollback");
        return "rolled-back";
      },
    });
    expect(outcome.status).toBe("complete");
    expect(outcome.message).toContain("beat was re-encrypted");
    expect(calls).toEqual(["beat old->new"]);

    const converted = await runPassphraseChangeBeatMigration({
      beatStore: fakeBeatStore({
        reencryptBeat: async () => beat("converted"),
      }),
      takeStore: fakeTakeStore(),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => "rolled-back",
    });
    expect(converted.message).toContain("now encrypted under the new passphrase");
  });

  it("passphrase change: a beat that cannot move rolls document, takes and beat back in order", async () => {
    const calls: string[] = [];
    const outcome = await runPassphraseChangeBeatMigration({
      beatStore: fakeBeatStore({
        reencryptBeat: async (_id, oldPass, newPass) => {
          calls.push(`beat ${oldPass}->${newPass}`);
          if (oldPass === "old") throw new Error("neither passphrase");
          return beat("already-current");
        },
      }),
      takeStore: fakeTakeStore({
        reencryptTakes: async (_id, oldPass, newPass) => {
          calls.push(`takes ${oldPass}->${newPass}`);
          return takeSummary({ reencrypted: 2 });
        },
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => {
        calls.push("rollback-document");
        return "rolled-back";
      },
    });
    expect(outcome.status).toBe("rolled-back");
    expect(outcome.message).toContain("old passphrase still opens");
    expect(calls).toEqual([
      "beat old->new",
      "rollback-document",
      "takes new->old",
      "beat new->old",
    ]);
  });

  it("passphrase change: failed beat rollback is honest partial, never rolled-back", async () => {
    const outcome = await runPassphraseChangeBeatMigration({
      beatStore: fakeBeatStore({
        reencryptBeat: async () => {
          throw new Error("idb gone");
        },
      }),
      takeStore: fakeTakeStore({
        reencryptTakes: async () => takeSummary({ failed: ["take-stuck"] }),
      }),
      documentId: "doc-1",
      oldPassphrase: "old",
      newPassphrase: "new",
      rollbackDocument: async () => "save-pending",
    });
    expect(outcome.status).toBe("partial");
    expect(outcome.message).toContain("did not fully finish");
    expect(outcome.message).toContain("Keep the app open and save again");
    expect(outcome.message).toContain("locked placeholder");
    expect(outcome.message).toContain("beat could not be moved back");
    expect(outcome.message).toContain("again will retry");
  });

  it("canvas, asset and contract wiring pins (I4)", () => {
    const canvas = readFileSync(
      new URL("../src/screens/CanvasScreen.tsx", import.meta.url),
      "utf8",
    );
    // Beat migrations run beside the take calls in all three flows.
    expect(canvas).toContain("runBeatEncryption({");
    expect(canvas).toContain("runPassphraseChangeBeatMigration({");
    expect(canvas).toContain("runRemovePrivacyBeatDecryption({");
    expect(canvas).toContain('await import("../audio/beatStore")');
    // J2 sheet-host trap contract wired for both sheet panels.
    expect(
      canvas.match(/onRequestClose=\{\(\) => setToolTab\(null\)\}/g),
    ).toHaveLength(2);

    // The dictionary web asset is emitted from the canonical Android
    // asset at build time — no second public/ copy to drift.
    const vite = readFileSync(
      new URL("../vite.config.ts", import.meta.url),
      "utf8",
    );
    expect(vite).toContain("android/app/src/main/assets");
    expect(vite).toContain("cmudict.tsv");
    expect(vite).toContain("cmudict-LICENSE.txt");
    expect(vite).toContain("emitFile");
    expect(vite).toContain("configureServer");

    // CONTRACT documents the J1 rhyme sort order.
    const contract = readFileSync(
      new URL("../docs/CONTRACT.md", import.meta.url),
      "utf8",
    );
    expect(contract).toContain("kind rank desc");
    expect(contract).toContain("shared-tail strength desc");
    expect(contract).not.toContain("sort score desc");
  });
});

describe("I5 wave-4 inbox idea -> section + word diffs (K3)", () => {
  const body = JSON.stringify({
    type: "doc",
    content: [
      {
        type: "section",
        attrs: { id: "s1", kind: "verse", label: "Verse 1" },
        content: [{ type: "paragraph", content: [{ type: "text", text: "line" }] }],
      },
    ],
  });

  it("appendIdeaSectionToBodyJson appends a labelled final section", () => {
    const next = appendIdeaSectionToBodyJson(
      body,
      { kind: "hook", label: "Big hook idea", bodyText: "sing it\n\nlouder" },
      () => "s2",
    );
    expect(next).not.toBeNull();
    const doc = JSON.parse(next as string);
    expect(doc.content).toHaveLength(2);
    expect(doc.content[0].attrs.id).toBe("s1");
    expect(doc.content[1].attrs).toEqual({
      id: "s2", kind: "hook", label: "Big hook idea",
    });
    expect(doc.content[1].content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "sing it" }] },
      { type: "paragraph" },
      { type: "paragraph", content: [{ type: "text", text: "louder" }] },
    ]);
  });

  it("append refuses non-sectioned bodies and id collisions", () => {
    const section = { kind: "notes" as const, label: "N", bodyText: "x" };
    expect(appendIdeaSectionToBodyJson("not json", section, () => "s2")).toBeNull();
    expect(appendIdeaSectionToBodyJson('{"type":"doc","content":[]}', section, () => "s2")).toBeNull();
    expect(
      appendIdeaSectionToBodyJson(
        '{"type":"doc","content":[{"type":"paragraph"}]}', section, () => "s2",
      ),
    ).toBeNull();
    expect(appendIdeaSectionToBodyJson(body, section, () => "s1")).toBeNull();
    expect(appendIdeaSectionToBodyJson(body, section, () => "")).toBeNull();
    // Empty idea body still yields one paragraph; blank label falls back.
    const next = appendIdeaSectionToBodyJson(
      body, { kind: "notes", label: "  ", bodyText: "" }, () => "s9",
    );
    const doc = JSON.parse(next as string);
    expect(doc.content[1].attrs.label).toBe("Notes");
    expect(doc.content[1].content).toEqual([{ type: "paragraph" }]);
  });

  function fakeStore() {
    const calls: string[] = [];
    return {
      calls,
      convertToSection(ideaId: string, options: { kind: "hook" }) {
        calls.push(`convert:${ideaId}:${options.kind}`);
        return {
          ideaId, kind: options.kind, label: "Hook idea",
          bodyText: "text", tags: [] as string[],
        };
      },
      reopen(ideaId: string) {
        calls.push(`reopen:${ideaId}`);
        return null;
      },
    };
  }

  it("convert inserts and leaves the idea converted on success", () => {
    const store = fakeStore();
    const payload = convertIdeaToSectionWithReopen(
      store, "i1", "hook", { isPrivate: false }, () => true,
    );
    expect(payload.label).toBe("Hook idea");
    expect(store.calls).toEqual(["convert:i1:hook"]);
  });

  it("insert failure (false or throw) reopens the idea", () => {
    const storeA = fakeStore();
    expect(() =>
      convertIdeaToSectionWithReopen(
        storeA, "i1", "hook", { isPrivate: false }, () => false,
      ),
    ).toThrow("back in your inbox");
    expect(storeA.calls).toEqual(["convert:i1:hook", "reopen:i1"]);

    const storeB = fakeStore();
    expect(() =>
      convertIdeaToSectionWithReopen(
        storeB, "i2", "hook", { isPrivate: false },
        () => { throw new Error("editor gone"); },
      ),
    ).toThrow("editor gone");
    expect(storeB.calls).toEqual(["convert:i2:hook", "reopen:i2"]);
  });

  it("private target refuses before conversion; idea untouched", () => {
    const store = fakeStore();
    expect(() =>
      convertIdeaToSectionWithReopen(
        store, "i1", "hook", { isPrivate: true }, () => true,
      ),
    ).toThrow("private entry");
    expect(store.calls).toEqual([]);
  });

  it("kind options follow the open document type", () => {
    expect(ideaSectionKindOptions("song").map((o) => o.value)).toContain("hook");
    expect(ideaSectionKindOptions("novel").map((o) => o.value)).toEqual([
      "chapter", "scene", "part", "notes",
    ]);
    expect(defaultIdeaSectionKind("song")).toBe("notes");
    expect(defaultIdeaSectionKind("poem")).toBe("notes");
    expect(ideaSectionKindOptions("screenplay")[0]).toEqual({
      value: "scene", label: "Scene",
    });
  });

  it("screen wires wordDiffs (private-gated) and the Ideas tab", () => {
    const screen = readFileSync(
      new URL("../src/screens/CanvasScreen.tsx", import.meta.url),
      "utf8",
    );
    for (const needle of [
      "snapshotStoreRef.current.wordDiffAgainst(",
      "wordDiffs={snapshotWordDiffs}",
      'if (!gates.canSnapshot || toolTab !== "history") return undefined;',
      '{ id: "inbox", label: "Ideas", Icon: IdeasIcon }',
      "onConvertIdeaToSection: convertIdeaToSection",
      "convertIdeaToSectionWithReopen(",
      "appendIdeaSectionToBodyJson(",
      "sectionKindOptions={ideaSectionKindOptions(docType)}",
      "defaultSectionKind={defaultIdeaSectionKind(docType)}",
    ]) {
      expect(screen).toContain(needle);
    }
    // Private target: convert action omitted, honest note shown.
    expect(screen).toContain("...(isPrivate\n                        ? {}");
    expect(screen).toContain(
      "Ideas can't be added as sections of a private",
    );
  });
});

describe("L3 canvas compile (open document, incl. private-unlocked)", () => {
  it("gate: plain always passes; private only while unlocked", () => {
    expect(
      canvasCompileRefusal({ isPrivate: false, locked: false, unlocked: false }),
    ).toBeNull();
    expect(
      canvasCompileRefusal({ isPrivate: true, locked: false, unlocked: true }),
    ).toBeNull();
    for (const input of [
      { isPrivate: true, locked: true, unlocked: false },
      { isPrivate: true, locked: true, unlocked: true },
      // Session expired without the locked screen rendering yet.
      { isPrivate: true, locked: false, unlocked: false },
    ]) {
      const refusal = canvasCompileRefusal(input);
      expect(refusal).toContain("locked");
      expect(refusal).toContain("nothing was compiled");
    }
  });

  it("label mirrors the compile surface mode per docType", () => {
    expect(canvasCompileLabel("song")).toBe("Compile songbook");
    expect(canvasCompileLabel("poem")).toBe("Compile songbook");
    expect(canvasCompileLabel("screenplay")).toBe("Compile screenplay");
    expect(canvasCompileLabel("novel")).toBe("Compile manuscript");
    expect(canvasCompileLabel("journal")).toBe("Compile manuscript");
    expect(canvasCompileLabel("general")).toBe("Compile manuscript");
  });

  it("private notice is honest; plain docs get none", () => {
    expect(canvasCompilePrivateNotice(false)).toBeNull();
    const notice = canvasCompilePrivateNotice(true) ?? "";
    expect(notice).toContain("in memory only");
    expect(notice).toContain("not encrypted");
    expect(notice).toContain("Nothing is exported until you tap Compile");
    expect(notice).toContain("locking clears this sheet");
  });

  it("payload document strips private/crypto, keeps the rest", () => {
    const doc = compileDocumentFromCanvasPayload(
      {
        id: "d1",
        title: "Secret novel",
        bodyJson: "{}",
        bodyText: "words",
        metadata: {
          private: true,
          crypto: { salt: "s", iv: "i", iterations: 1 },
          tags: ["x"],
          author: "Jane",
        } as never,
      },
      "novel",
      10,
      20,
    );
    expect(doc).toMatchObject({
      schemaVersion: 1,
      id: "d1",
      title: "Secret novel",
      docType: "novel",
      createdAt: 10,
      updatedAt: 20,
    });
    expect(doc.metadata).toEqual({ tags: ["x"], author: "Jane" });
    expect(JSON.stringify(doc)).not.toContain("crypto");
  });

  it("palette offers compile for plain and private documents", () => {
    for (const isPrivate of [false, true]) {
      const commands = buildCanvasCommands({
        docType: "novel",
        isPrivate,
        gates: privateGates(isPrivate, false),
        focusMode: false,
        sections: [],
      });
      const compile = commands.find((c) => c.id === "compile");
      expect(compile?.title).toBe("Compile manuscript");
      expect(compile?.category).toBe("Export");
    }
  });

  it("screen: session-guarded sheet, explicit build, lock clears it", () => {
    const screen = readFileSync(
      new URL("../src/screens/CanvasScreen.tsx", import.meta.url),
      "utf8",
    );
    for (const needle of [
      "canvasCompileRefusal({",
      "locked: lockedPrivateRef.current",
      "unlocked: privateSession.isUnlocked(documentId)",
      "compileSurfaceForDocType(docTypeRef.current)",
      "planCompiledExport([compileSheet.doc], {",
      "buildCompiledExport([freshDoc], compileFormat, {",
      "compileDocumentFromCanvasPayload(",
      "canvasCompilePrivateNotice(compileSheet.isPrivate)",
      'aria-labelledby="vp-canvas-compile-title"',
      "useDialogFocusTrap({",
      "void openCompile()",
      'id === "compile"',
      "minHeight: 48",
      // Lock drops the sheet + inputs; back closes it before leaving.
      "setCompileSheet(null);",
      "if (compileSheet !== null) {",
    ]) {
      expect(screen).toContain(needle);
    }
    // Plaintext only via prepareExport with explicit opt-in, at both
    // open (in-memory preview) and build (the export action).
    expect(
      screen.match(/explicitPlaintextExport: true/g)?.length,
    ).toBeGreaterThanOrEqual(2);
    // No stored-fields compile path: the compiler never sees storedRef.
    expect(screen).not.toContain("buildCompiledExport([stored");
    expect(screen).not.toContain("planCompiledExport([stored");
  });
});
