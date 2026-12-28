import { describe, expect, it } from "vitest";
import {
  DOC_TYPE_OPTIONS,
  binderDocumentsFromSummaries,
  buildLibraryCommands,
  defaultMetadataFor,
  defaultSectionsFor,
  defaultTitleFor,
  detectLibraryImportKind,
  fountainImportDocument,
  journalEntriesFromDocuments,
  journalTitleForDateKey,
  metadataEditSavePayload,
  parseJsonBackupImport,
  planBinderEdits,
  seedBodyFor,
  validatePrivateCreate,
  type LibraryDocumentSummary,
  type LibraryStoredDocument,
} from "../src/screens/libraryWiring";

let counter = 0;
const ids = () => `section-${++counter}`;

function summary(
  partial: Partial<LibraryDocumentSummary> & { id: string },
): LibraryDocumentSummary {
  return {
    title: "Doc",
    wordCount: 10,
    updatedAt: 1_700_000_000_000,
    docType: "song",
    metadata: {},
    ...partial,
  };
}

describe("docType creation defaults", () => {
  it("offers all six types in order", () => {
    expect(DOC_TYPE_OPTIONS.map((o) => o.docType)).toEqual([
      "song",
      "novel",
      "poem",
      "screenplay",
      "journal",
      "general",
    ]);
  });

  it("keeps the M1 song title and dates journal titles", () => {
    const now = new Date(2026, 11, 28);
    expect(defaultTitleFor("song", now)).toBe("Untitled");
    expect(defaultTitleFor("novel", now)).toBe("Untitled novel");
    expect(defaultTitleFor("journal", now)).toBe("Journal — 28 Dec 2026");
    expect(journalTitleForDateKey("2026-12-28")).toBe("Journal — 28 Dec 2026");
    expect(journalTitleForDateKey("nonsense")).toBe("Journal entry");
  });

  it("seeds specialist sections and word goals", () => {
    expect(defaultSectionsFor("novel", ids)[0]).toMatchObject({
      kind: "chapter",
      label: "Chapter 1",
    });
    expect(defaultSectionsFor("poem", ids)[0].kind).toBe("stanza");
    expect(defaultSectionsFor("screenplay", ids)[0].kind).toBe("scene");
    expect(defaultSectionsFor("journal", ids)[0].kind).toBe("notes");
    expect(defaultMetadataFor("novel")).toEqual({ goalWords: 50000 });
    expect(defaultMetadataFor("song")).toEqual({});
  });

  it("leaves a plain song body to the M1 empty-body migration", () => {
    expect(seedBodyFor("song", undefined, ids)).toBeNull();
    expect(seedBodyFor("song", "", ids)).toBeNull();
  });

  it("writes explicit default sections for other types and seeds", () => {
    const novel = seedBodyFor("novel", undefined, ids);
    expect(novel?.bodyText).toBe("");
    expect(JSON.parse(novel!.bodyJson).content[0].attrs.kind).toBe("chapter");

    const seeded = seedBodyFor("journal", "Prompt line\n\n", ids);
    expect(seeded?.bodyText).toBe("Prompt line\n\n");
    const paragraphs = JSON.parse(seeded!.bodyJson).content[0].content;
    expect(paragraphs[0].content[0].text).toBe("Prompt line");
    expect(paragraphs[1]).toEqual({ type: "paragraph" });

    const songSeed = seedBodyFor("song", "first bar", ids);
    expect(JSON.parse(songSeed!.bodyJson).content[0].attrs.kind).toBe("verse");
  });

  it("validates private creation passphrases", () => {
    expect(validatePrivateCreate("", "")).toMatch(/Enter a passphrase/);
    expect(validatePrivateCreate("abc", "abd")).toMatch(/do not match/);
    expect(validatePrivateCreate("abc", "abc")).toBeNull();
  });
});

describe("binder organization planning", () => {
  const docs = [
    summary({ id: "a", metadata: { folder: "Albums", tags: ["draft"], bpm: 90 } }),
    summary({ id: "b", metadata: { folder: "Albums/2026", tags: ["draft"] } }),
    summary({
      id: "p",
      title: "Private entry",
      docType: "journal",
      metadata: { private: true, crypto: { salt: "s", iv: "i", iterations: 210000 } },
    }),
  ];

  it("never exposes private plaintext to the binder", () => {
    const binder = binderDocumentsFromSummaries(docs);
    const priv = binder.find((d) => d.id === "p")!;
    expect(priv.title).toBe("Private entry");
    expect(priv.metadata?.folder).toBeUndefined();
    expect(priv.metadata?.tags).toBeUndefined();
  });

  it("refuses move/tags edits on private documents", () => {
    expect(planBinderEdits(docs, { kind: "move", id: "p", folder: "X" })).toEqual({
      edits: [],
      skippedPrivateIds: ["p"],
    });
    expect(
      planBinderEdits(docs, { kind: "setTags", id: "p", tags: ["x"] }).edits,
    ).toEqual([]);
  });

  it("plans folder renames across plain docs and reports private skips", () => {
    const plan = planBinderEdits(docs, {
      kind: "renameFolder",
      from: "Albums",
      to: "Records",
    });
    expect(plan.edits.map((e) => e.id).sort()).toEqual(["a", "b"]);
    expect(plan.edits.find((e) => e.id === "b")?.metadata.folder).toBe(
      "Records/2026",
    );
    expect(plan.skippedPrivateIds).toEqual(["p"]);
  });

  it("builds save payloads preserving body, title and other metadata", () => {
    const loaded: LibraryStoredDocument = {
      id: "a",
      title: "Real title",
      bodyJson: '{"type":"doc","content":[]}',
      bodyText: "the words",
      docType: "song",
      metadata: { folder: "Albums", tags: ["draft"], bpm: 90, custom: { x: 1 } },
    };
    const payload = metadataEditSavePayload(loaded, {
      id: "a",
      metadata: { tags: ["final"] },
    })!;
    expect(payload.title).toBe("Real title");
    expect(payload.bodyJson).toBe(loaded.bodyJson);
    expect(payload.bodyText).toBe("the words");
    // folder deleted (absent in edit), bpm + extension preserved.
    expect(payload.metadata).toEqual({
      tags: ["final"],
      bpm: 90,
      custom: { x: 1 },
    });
    expect("docType" in payload).toBe(false);
  });

  it("returns no payload for a private document", () => {
    const loaded: LibraryStoredDocument = {
      id: "p",
      title: "Private entry",
      bodyJson: "ciphertext",
      bodyText: "",
      docType: "journal",
      metadata: { private: true, crypto: { salt: "s", iv: "i", iterations: 1 } },
    };
    expect(
      metadataEditSavePayload(loaded, { id: "p", metadata: { folder: "X" } }),
    ).toBeNull();
  });
});

describe("journal entry derivation", () => {
  const docs = [
    summary({ id: "j1", title: "Morning", docType: "journal", metadata: { tags: ["a"] } }),
    summary({
      id: "j2",
      title: "Private entry",
      docType: "journal",
      metadata: { private: true, crypto: { salt: "s", iv: "i", iterations: 1 } },
    }),
    summary({ id: "s1", title: "Song", docType: "song" }),
  ];
  const details = new Map([
    ["j1", { createdAt: 1000, bodyText: "dear diary" }],
    ["j2", { createdAt: 2000, bodyText: "" }],
  ]);

  it("includes only journal docs; private locked with no body", () => {
    const entries = journalEntriesFromDocuments(docs, details, null);
    expect(entries.map((e) => e.id)).toEqual(["j1", "j2"]);
    expect(entries[0]).toMatchObject({
      title: "Morning",
      bodyText: "dear diary",
      createdAt: 1000,
      tags: ["a"],
      locked: false,
    });
    expect(entries[1]).toMatchObject({
      title: "Private entry",
      bodyText: "",
      createdAt: 2000,
      private: true,
      locked: true,
    });
  });

  it("shows session plaintext only when explicitly unlocked", () => {
    const session = {
      isUnlocked: (id: string) => id === "j2",
      get: (id: string) =>
        id === "j2"
          ? {
              title: "Secret title",
              bodyJson: "{}",
              bodyText: "secret body",
              metadata: { tags: ["hidden"] },
            }
          : undefined,
    };
    const entries = journalEntriesFromDocuments(docs, details, session);
    expect(entries[1]).toMatchObject({
      title: "Secret title",
      bodyText: "secret body",
      tags: ["hidden"],
      locked: false,
    });
  });
});

describe("command palette commands", () => {
  it("builds create/view/import/open commands; private by stored title", () => {
    const commands = buildLibraryCommands({
      documents: [
        summary({ id: "a", title: "Alpha" }),
        summary({
          id: "p",
          title: "Private entry",
          docType: "journal",
          metadata: { private: true },
        }),
      ],
      view: "library",
      unlockedCount: 0,
    });
    const idsList = commands.map((c) => c.id);
    expect(idsList).toContain("new:song");
    expect(idsList).toContain("new:screenplay");
    expect(idsList).toContain("new-private");
    expect(idsList).toContain("view:journal");
    expect(idsList).toContain("view:inbox");
    expect(idsList).not.toContain("view:library");
    expect(idsList).toContain("import");
    expect(idsList).not.toContain("lock-all");
    expect(commands.find((c) => c.id === "open:p")?.title).toBe("Private entry");
    expect(commands.find((c) => c.id === "open:a")?.title).toBe("Alpha");
  });

  it("offers lock-all only while something is unlocked", () => {
    const commands = buildLibraryCommands({
      documents: [],
      view: "journal",
      unlockedCount: 2,
    });
    expect(commands.map((c) => c.id)).toContain("lock-all");
    expect(commands.map((c) => c.id)).toContain("view:library");
  });
});

describe("import detection and parsing", () => {
  it("detects fountain/json/text", () => {
    expect(detectLibraryImportKind("script.fountain", "INT. X")).toBe("fountain");
    expect(detectLibraryImportKind("backup.json", "{}")).toBe("json");
    expect(detectLibraryImportKind("notes.md", "# hi")).toBe("text");
    expect(detectLibraryImportKind("noext", '{"app":"VersoPad"}')).toBe("json");
    expect(detectLibraryImportKind("noext", "plain words")).toBe("text");
  });

  it("maps Fountain to a screenplay document via the S4 mapping", () => {
    const doc = fountainImportDocument(
      "my-script.fountain",
      "Title: Night Drive\n\nINT. CAR - NIGHT\n\nShe drives.\n",
      ids,
    );
    expect(doc.title).toBe("Night Drive");
    expect(doc.bodyText).toContain("INT. CAR - NIGHT");
    const sections = JSON.parse(doc.bodyJson).content;
    expect(sections[0].attrs.kind).toBe("scene");
    expect(sections[0].attrs.label).toContain("INT. CAR");
  });

  it("falls back to the filename when a Fountain file has no title", () => {
    const doc = fountainImportDocument(
      "night-drive.fountain",
      "EXT. ROAD - DAWN\n\nEmpty.\n",
      ids,
    );
    expect(doc.title).toBe("night drive");
  });

  it("parses backups preserving docType/metadata and private entries", () => {
    const backup = JSON.stringify({
      app: "VersoPad",
      schemaVersion: 1,
      exportedAt: "2026-12-28T00:00:00.000Z",
      documents: [
        {
          id: "old-1",
          title: "Novel draft",
          bodyJson: '{"type":"doc","content":[]}',
          bodyText: "chapter words",
          docType: "novel",
          metadata: { folder: "Books", goalWords: 50000 },
        },
        {
          id: "old-2",
          title: "Private entry",
          bodyJson: "base64ciphertext",
          bodyText: "",
          docType: "journal",
          metadata: {
            private: true,
            crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
          },
        },
        {
          id: "old-3",
          title: "Legacy song",
          bodyJson: '{"type":"doc","content":[]}',
          bodyText: "bars",
        },
      ],
    });
    const entries = parseJsonBackupImport(backup);
    expect(entries[0]).toMatchObject({
      sourceId: "old-1",
      docType: "novel",
      isPrivate: false,
      metadata: { folder: "Books", goalWords: 50000 },
    });
    expect(entries[1]).toMatchObject({
      sourceId: "old-2",
      docType: "journal",
      isPrivate: true,
    });
    expect(entries[2]).toMatchObject({ docType: "song", isPrivate: false });
  });

  it("rejects malformed backups with readable errors", () => {
    expect(() => parseJsonBackupImport("not json")).toThrow(/not valid JSON/);
    expect(() => parseJsonBackupImport('{"app":"Other"}')).toThrow(
      /not a VersoPad backup/,
    );
    expect(() =>
      parseJsonBackupImport(
        JSON.stringify({
          app: "VersoPad",
          schemaVersion: 1,
          documents: [{ title: "X", bodyJson: "not-a-doc" }],
        }),
      ),
    ).toThrow(/malformed/);
    expect(() =>
      parseJsonBackupImport(
        JSON.stringify({
          app: "VersoPad",
          schemaVersion: 1,
          documents: [
            {
              title: "X",
              bodyJson: '{"type":"doc","content":[]}',
              docType: "haiku",
            },
          ],
        }),
      ),
    ).toThrow(/unknown document type/);
  });

  it("strips stray crypto keys from non-private entries", () => {
    const entries = parseJsonBackupImport(
      JSON.stringify({
        app: "VersoPad",
        schemaVersion: 1,
        documents: [
          {
            title: "Plain",
            bodyJson: '{"type":"doc","content":[]}',
            metadata: { crypto: { salt: "s", iv: "i", iterations: 1 }, tags: ["t"] },
          },
        ],
      }),
    );
    expect(entries[0].isPrivate).toBe(false);
    expect(entries[0].metadata).toEqual({ tags: ["t"] });
  });
});
