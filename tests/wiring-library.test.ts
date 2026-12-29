import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DOC_TYPE_OPTIONS,
  DOC_TYPE_ORDER,
  DOC_TYPE_SPINE,
  LIBRARY_INBOX_PRIVATE_WARNING,
  buildLibrarySearchIndex,
  cardEntranceDelayMs,
  libraryGridColumns,
  libraryViewportClass,
  searchLibrary,
  type LibrarySearchInput,
  binderDocumentsFromSummaries,
  buildLibraryCommands,
  defaultMetadataFor,
  defaultSectionsFor,
  defaultTitleFor,
  detectLibraryImportKind,
  helpModeOnMount,
  journalEntriesFromDocuments,
  journalTitleForDateKey,
  libraryBackAction,
  libraryCardStyle,
  metadataEditSavePayload,
  parseJsonBackupImport,
  planBinderEdits,
  readerInputForLibraryDocument,
  seedBodyFor,
  shouldPersistOnboardingDismissal,
  validatePrivateCreate,
  bulkExportEntries,
  bulkTagSavePayload,
  bytesToBase64,
  compileDocumentsFromLoaded,
  compileSkipNotice,
  defaultCompileTitle,
  planCompileSelection,
  duplicateTitle,
  parseLibraryViewPrefs,
  planBulkDelete,
  planBulkTag,
  planDuplicate,
  prunePinned,
  pruneSelection,
  selectAllVisible,
  serializeLibraryViewPrefs,
  sortLibraryDocuments,
  togglePinned,
  toggleSelection,
  type LibrarySort,
  type LibraryDocumentSummary,
  type LibraryStoredDocument,
} from "../src/screens/libraryWiring";
import { fountainImportDocument } from "../src/screens/fountainImport";
import { layoutFor, libraryColumnsFor } from "../src/responsive";
import {
  compileOrderAnnouncement,
  moveCompileDocument,
} from "../src/screens/LibraryScreen";

// Wave 15: library sheet ships as CSS; read it for the pins below.
const LIBRARY_RESPONSIVE_CSS = readFileSync(
  join(process.cwd(), "src/screens/library.css"),
  "utf8",
);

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

describe("G6 full-text library search", () => {
  const searchDoc = (
    partial: Partial<LibrarySearchInput> & { id: string },
  ): LibrarySearchInput => ({
    title: "Doc",
    docType: "song",
    updatedAt: 1_700_000_000_000,
    metadata: {},
    bodyText: "",
    ...partial,
  });

  it("ranks title phrase > title term > body frequency > metadata", () => {
    const index = buildLibrarySearchIndex([
      searchDoc({ id: "meta", title: "Alpha", metadata: { tags: ["midnight"] } }),
      searchDoc({ id: "body", title: "Beta", bodyText: "midnight midnight midnight" }),
      searchDoc({ id: "title", title: "Midnight Run", bodyText: "words" }),
      searchDoc({ id: "phrase", title: "Midnight Run Home", bodyText: "words" }),
      searchDoc({ id: "none", title: "Gamma", bodyText: "daylight" }),
    ]);
    const results = searchLibrary(index, "midnight run");
    // AND semantics: only documents matching both terms appear.
    expect(results.map((r) => r.id)).toEqual(["phrase", "title"]);
    const single = searchLibrary(index, "midnight");
    expect(single.map((r) => r.id)).toEqual(
      ["phrase", "title", "body", "meta"]);
    expect(single[0].matchedTitle).toBe(true);
    expect(single[2].matchedBody).toBe(true);
    expect(single[3].matchedMeta).toBe(true);
  });

  it("matches diacritics both ways and snippets highlight the hit", () => {
    const index = buildLibrarySearchIndex([
      searchDoc({
        id: "cafe",
        title: "Café Nights",
        bodyText: "we met at the café on the corner\nand talked all night",
      }),
    ]);
    for (const query of ["cafe", "café", "CAFÉ"]) {
      const [result] = searchLibrary(index, query);
      expect(result.id).toBe("cafe");
      expect(result.snippet).not.toBeNull();
      const { text, highlightStart, highlightEnd } = result.snippet!;
      expect(text.slice(highlightStart, highlightEnd).toLowerCase())
        .toBe("café");
    }
  });

  it("private bodies/folder/tags are never indexed, any docType", () => {
    const secret = "zqxsecretword";
    for (const docType of DOC_TYPE_ORDER) {
      const index = buildLibrarySearchIndex([
        searchDoc({
          id: "priv",
          title: "Private entry",
          docType,
          metadata: {
            private: true,
            folder: secret,
            tags: [secret],
          },
          // Even a caller mistakenly passing plaintext must not leak.
          bodyText: `my diary mentions ${secret} often`,
        }),
        searchDoc({ id: "plain", title: "Plain", docType, bodyText: secret }),
      ]);
      expect(index.indexedBodies, docType).toBe(1);
      const bySecret = searchLibrary(index, secret);
      expect(bySecret.map((r) => r.id), docType).toEqual(["plain"]);
      // Generic stored title still finds it, with no snippet ever.
      const byTitle = searchLibrary(index, "private");
      expect(byTitle.map((r) => r.id)).toEqual(["priv"]);
      expect(byTitle[0].isPrivate).toBe(true);
      expect(byTitle[0].snippet).toBeNull();
      expect(byTitle[0].matchedBody).toBe(false);
    }
  });

  it("searches every docType uniformly by title and body", () => {
    const index = buildLibrarySearchIndex(
      DOC_TYPE_ORDER.map((docType) => searchDoc({
        id: docType,
        title: `${docType} piece`,
        docType,
        bodyText: "shared lantern imagery",
      })),
    );
    expect(searchLibrary(index, "lantern").map((r) => r.id).sort())
      .toEqual([...DOC_TYPE_ORDER].sort());
    for (const docType of DOC_TYPE_ORDER) {
      expect(searchLibrary(index, docType).map((r) => r.id))
        .toContain(docType);
    }
  });

  it("empty query, limit, and deterministic tie-breaking", () => {
    const index = buildLibrarySearchIndex([
      searchDoc({ id: "b", title: "Same", updatedAt: 200 }),
      searchDoc({ id: "a", title: "Same", updatedAt: 200 }),
      searchDoc({ id: "c", title: "Same", updatedAt: 300 }),
    ]);
    expect(searchLibrary(index, "   ")).toEqual([]);
    expect(searchLibrary(index, "same", 2)).toHaveLength(2);
    expect(searchLibrary(index, "same").map((r) => r.id))
      .toEqual(["c", "a", "b"]);
  });

  it("500-document library: index + search stay fast", () => {
    const vocab = ["midnight", "river", "static", "velvet", "harbor",
      "lantern", "cipher", "meadow", "orbit", "saffron"];
    const docs = Array.from({ length: 500 }, (_, i) => searchDoc({
      id: `doc-${i}`,
      title: `Piece ${i} ${vocab[i % vocab.length]}`,
      docType: DOC_TYPE_ORDER[i % DOC_TYPE_ORDER.length],
      updatedAt: 1_700_000_000_000 + i,
      metadata: i % 17 === 0
        ? { private: true }
        : { tags: [vocab[(i + 3) % vocab.length]] },
      bodyText: Array.from({ length: 300 }, (_, j) =>
        vocab[(i + j) % vocab.length]).join(" ") +
        (i === 499 ? " needleword" : ""),
    }));
    const buildStart = performance.now();
    const index = buildLibrarySearchIndex(docs);
    const buildMs = performance.now() - buildStart;
    const searchStart = performance.now();
    const rare = searchLibrary(index, "needleword");
    const common = searchLibrary(index, "midnight river");
    const searchMs = performance.now() - searchStart;
    console.log(
      `search 500 docs: index ${buildMs.toFixed(0)}ms, ` +
      `2 queries ${searchMs.toFixed(0)}ms, bodies ${index.indexedBodies}`);
    expect(rare.map((r) => r.id)).toEqual(["doc-499"]);
    expect(common.length).toBeGreaterThan(0);
    // Private docs in the set contributed no bodies.
    expect(index.indexedBodies).toBeLessThan(500);
    expect(buildMs + searchMs).toBeLessThan(5000);
  });
});

describe("G6 import hardening (Fountain + JSON backup)", () => {
  const NUL = String.fromCharCode(0);
  const BOM = String.fromCharCode(0xfeff);

  it("Fountain: empty/binary/oversize/content-free fail cleanly", () => {
    expect(() => fountainImportDocument("a.fountain", "  \n\n", ids))
      .toThrow(/empty/);
    expect(() => fountainImportDocument(
      "a.fountain", `INT. ROOM - DAY${NUL}binary`, ids))
      .toThrow(/binary file/);
    expect(() => fountainImportDocument(
      "a.fountain", "x".repeat(2_000_001), ids)).toThrow(/too large/);
    const ok = fountainImportDocument(
      "a.fountain", BOM + "INT. ROOM - DAY\n\nA quiet room.\n", ids);
    expect(ok.bodyText).toContain("quiet room");
    const titleOnly = fountainImportDocument(
      "a.fountain", "Title: Only A Title\nAuthor: Jane\n\n", ids);
    expect(titleOnly.title).toBe("Only A Title");
  });

  it("JSON backup: BOM ok; oversize/binary rejected before parsing", () => {
    const backup = JSON.stringify({
      app: "VersoPad", schemaVersion: 1,
      documents: [{
        title: "T", bodyJson: '{"type":"doc","content":[]}',
      }],
    });
    expect(parseJsonBackupImport(BOM + backup)).toHaveLength(1);
    expect(() => parseJsonBackupImport("x".repeat(2_000_001)))
      .toThrow(/too large/);
    expect(() => parseJsonBackupImport(`{"app":"VersoPad"}${NUL}`))
      .toThrow(/binary file/);
  });

  it("private backup entries: damaged crypto rejects the whole file", () => {
    const backupWith = (metadata: unknown, bodyJson = "Y2lwaGVy") =>
      JSON.stringify({
        app: "VersoPad", schemaVersion: 1,
        documents: [
          { title: "Plain", bodyJson: '{"type":"doc","content":[]}' },
          { title: "Private entry", bodyJson, docType: "journal", metadata },
        ],
      });
    expect(() => parseJsonBackupImport(backupWith({ private: true })))
      .toThrow(/damaged encryption/);
    expect(() => parseJsonBackupImport(backupWith({
      private: true,
      crypto: { salt: "!!", iv: "aXY=", iterations: 210000 },
    }))).toThrow(/damaged encryption/);
    expect(() => parseJsonBackupImport(backupWith({
      private: true,
      crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 99999999 },
    }))).toThrow(/damaged encryption/);
    expect(() => parseJsonBackupImport(backupWith({
      private: true,
      crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
    }, "not base64!!"))).toThrow(/damaged encryption/);
  });

  it("private backup entries: plaintext title/body/metadata stripped", () => {
    const entries = parseJsonBackupImport(JSON.stringify({
      app: "VersoPad", schemaVersion: 1,
      documents: [{
        id: "old",
        title: "My Secret Diary Title",
        bodyJson: "Y2lwaGVydGV4dA==",
        bodyText: "secret plaintext",
        docType: "journal",
        metadata: {
          private: true,
          folder: "Secrets",
          tags: ["secret"],
          crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
        },
      }],
    }));
    expect(entries[0].title).toBe("Private entry");
    expect(entries[0].bodyText).toBe("");
    expect(entries[0].metadata).toEqual({
      private: true,
      crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
    });
  });

  it("plain backup entries: bad tags/folder/deep body rejected", () => {
    const backupWith = (entry: Record<string, unknown>) => JSON.stringify({
      app: "VersoPad", schemaVersion: 1, documents: [entry],
    });
    const base = { title: "T", bodyJson: '{"type":"doc","content":[]}' };
    expect(() => parseJsonBackupImport(
      backupWith({ ...base, metadata: { tags: "nope" } })))
      .toThrow(/bad tags/);
    expect(() => parseJsonBackupImport(
      backupWith({ ...base, metadata: { folder: 42 } })))
      .toThrow(/bad folder/);
    let inner = '{"type":"text","text":"deep"}';
    for (let i = 0; i < 500; i++) {
      inner = `{"type":"wrapper","content":[${inner}]}`;
    }
    expect(() => parseJsonBackupImport(backupWith({
      title: "T",
      bodyJson: `{"type":"doc","content":[${inner}]}`,
    }))).toThrow(/nested too deeply/);
  });
});

describe("G6 responsive library layout", () => {
  it("viewport classes and grid columns cover phones to tablets", () => {
    const cases: Array<[number, number, string, number]> = [
      // width, height, class, columns (portrait + landscape)
      [320, 568, "compact", 1],
      [360, 640, "compact", 1],
      [412, 915, "compact", 1],
      [640, 360, "medium", 2],
      [600, 960, "medium", 2],
      [800, 1280, "medium", 2],
      [915, 412, "expanded", 3],
      [1280, 800, "expanded", 3],
      [840, 768, "expanded", 3],
    ];
    for (const [width, , viewportClass, columns] of cases) {
      expect(libraryViewportClass(width), `${width}px`).toBe(viewportClass);
      expect(libraryGridColumns(width), `${width}px`).toBe(columns);
    }
    expect(libraryViewportClass(Number.NaN)).toBe("compact");
  });

  it("CSS: breakpoints, 44px targets, safe areas, reduced motion", () => {
    const css = LIBRARY_RESPONSIVE_CSS;
    expect(css).toContain("@media (min-width:600px)");
    expect(css).toContain("@media (min-width:840px)");
    expect(css).toContain("repeat(2,minmax(0,1fr))");
    expect(css).toContain("repeat(3,minmax(0,1fr))");
    expect(css).toContain("min-height:48px"); // tabs (readability standard)
    expect(css).toContain("min-width:48px;min-height:48px"); // icon/clear
    expect(css).toContain("min-height:48px"); // search field
    expect(css).toContain("env(safe-area-inset-bottom");
    expect(css).toContain("@media (orientation:landscape) and (max-height:500px)");
    expect(css).toContain("@media (prefers-reduced-motion:reduce)");
    expect(css).toContain('html[data-vp-motion="reduced"]');
    expect(css).toContain("overflow-x:auto"); // tab row scrolls, no clip
    // Motion is transform/opacity only.
    for (const keyframes of css.matchAll(/@keyframes[^{]+\{([\s\S]*?)\}\}/g)) {
      expect(keyframes[1]).not.toMatch(
        /(width|height|top|left|margin|padding)\s*:/);
    }
  });

  it("H4: grid columns agree with the responsive contract at every width", () => {
    // G6 1/2/3 cap is now the contract (src/responsive.ts); the
    // libraryWiring mirror and scoped CSS fallback must not drift.
    for (let width = 280; width <= 1600; width += 20) {
      expect(libraryGridColumns(width), `${width}px`).toBe(
        libraryColumnsFor(width),
      );
    }
    expect(libraryGridColumns(839)).toBe(2);
    expect(libraryGridColumns(840)).toBe(3); // monotonic, no dip
    // Library measure: contract owns the G6 860/1120 numbers.
    expect(
      layoutFor({ widthPx: 800, heightPx: 1280 }).surfaces.library
        .maxContentWidthPx,
    ).toBe(800); // min(860, width)
    expect(
      layoutFor({ widthPx: 1280, heightPx: 800 }).surfaces.library
        .maxContentWidthPx,
    ).toBe(1120);
    expect(LIBRARY_RESPONSIVE_CSS).toContain(".vp-g6-inner{max-width:860px}");
    expect(LIBRARY_RESPONSIVE_CSS).toContain(".vp-g6-inner{max-width:1120px}");
  });

  it("H4: LibraryScreen is the first useViewport consumer (source pins)", () => {
    const root = new URL("..", import.meta.url).pathname;
    const screen = readFileSync(
      join(root, "src/screens/LibraryScreen.tsx"),
      "utf8",
    );
    expect(screen).toContain('import { useViewport } from "../responsive"');
    expect(screen).toContain("const viewport = useViewport()");
    expect(screen).toContain("viewport.layout.surfaces.library");
    // Columns + measure + sheet cap driven inline from the contract.
    expect(screen).toContain("gridTemplateColumns: `repeat(${libraryLayout.columns}");
    expect(screen).toContain("maxWidth: libraryLayout.maxContentWidthPx");
    expect(screen).toContain('"--vp-sheet-max-width"');
    expect(screen).toContain("data-vp-sheet-presentation");
    expect(screen).toContain("data-vp-columns={libraryLayout.columns}");
  });

  it("entrance stagger is capped; every docType has a spine", () => {
    expect(cardEntranceDelayMs(0)).toBe(0);
    expect(cardEntranceDelayMs(3)).toBe(105);
    expect(cardEntranceDelayMs(500)).toBe(385);
    expect(cardEntranceDelayMs(-1)).toBe(0);
    for (const docType of DOC_TYPE_ORDER) {
      expect(DOC_TYPE_SPINE[docType]).toContain("var(--vp-section-");
    }
  });
});

describe("IA shell wiring (G-S1 / G-Pr2 / G-T1)", () => {
  const root = new URL("..", import.meta.url).pathname;
  const read = (rel: string) => readFileSync(join(root, rel), "utf8");

  it("reader input: private opens locked, stored fields never passed", () => {
    const priv = summary({
      id: "p",
      title: "Private entry",
      docType: "journal",
      metadata: {
        private: true,
        crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
      },
    });
    // Even if a caller loaded the stored row, nothing stored crosses.
    const loaded = {
      id: "p",
      title: "Private entry",
      bodyJson: "Y2lwaGVydGV4dA==",
      bodyText: "",
      docType: "journal" as const,
      metadata: priv.metadata,
    };
    for (const input of [
      readerInputForLibraryDocument(priv, null),
      readerInputForLibraryDocument(priv, loaded),
    ]) {
      expect(input).not.toBeNull();
      expect(input!.metadata).toEqual({ private: true });
      expect(input!.unlockedContent).toBeNull();
      expect(input!.bodyJson).toBeUndefined();
      expect(input!.bodyText).toBeUndefined();
      expect(JSON.stringify(input)).not.toContain("Y2lwaGVydGV4dA==");
      expect(JSON.stringify(input)).not.toContain("c2FsdA==");
    }
  });

  it("reader input: plain needs the loaded body; became-private locks", () => {
    const plain = summary({ id: "a", title: "Alpha" });
    expect(readerInputForLibraryDocument(plain, null)).toBeNull();
    const loaded = {
      id: "a",
      title: "Alpha",
      bodyJson: '{"type":"doc","content":[]}',
      bodyText: "words",
      docType: "song" as const,
      metadata: {},
    };
    expect(readerInputForLibraryDocument(plain, loaded)).toMatchObject({
      id: "a",
      title: "Alpha",
      bodyText: "words",
    });
    expect(
      readerInputForLibraryDocument(plain, { ...loaded, id: "other" }),
    ).toBeNull();
    // Race: listed plain, private by load time — locked, no body.
    const raced = readerInputForLibraryDocument(plain, {
      ...loaded,
      title: "Private entry",
      bodyJson: "Y2lwaGVydGV4dA==",
      bodyText: "",
      metadata: { private: true },
    });
    expect(raced!.metadata).toEqual({ private: true });
    expect(raced!.bodyJson).toBeUndefined();
    expect(raced!.unlockedContent).toBeNull();
  });

  it("android back closes overlays before app exit, topmost first", () => {
    const none = {
      readerOpen: false,
      settingsOpen: false,
      helpOpen: false,
      paletteOpen: false,
    };
    expect(libraryBackAction(none)).toBeNull();
    expect(libraryBackAction({ ...none, paletteOpen: true })).toBe(
      "close-palette",
    );
    expect(
      libraryBackAction({ ...none, paletteOpen: true, helpOpen: true }),
    ).toBe("close-help");
    expect(
      libraryBackAction({ ...none, helpOpen: true, settingsOpen: true }),
    ).toBe("close-settings");
    expect(
      libraryBackAction({
        readerOpen: true,
        settingsOpen: true,
        helpOpen: true,
        paletteOpen: true,
      }),
    ).toBe("close-reader");
  });

  it("onboarding shows once until dismissed; reopened help is inert", () => {
    expect(helpModeOnMount(false)).toBe("first-run");
    expect(helpModeOnMount(true)).toBeNull();
    expect(shouldPersistOnboardingDismissal("first-run")).toBe(true);
    expect(shouldPersistOnboardingDismissal("help")).toBe(false);
    expect(shouldPersistOnboardingDismissal(null)).toBe(false);
  });

  it("inbox warning states the plaintext reality (G-Pr2)", () => {
    expect(LIBRARY_INBOX_PRIVATE_WARNING).toContain("plain text");
    expect(LIBRARY_INBOX_PRIVATE_WARNING).toContain("private");
    expect(read("src/screens/LibraryScreen.tsx")).toContain(
      "privateDocumentWarning={LIBRARY_INBOX_PRIVATE_WARNING}",
    );
  });

  it("palette gains settings/help/read; private read stays generic", () => {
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
    const byId = new Map(commands.map((c) => [c.id, c]));
    expect(byId.get("settings")?.title).toBe("Open settings");
    expect(byId.get("help")?.title).toBe("Open help");
    expect(byId.get("read:a")?.category).toBe("Read");
    expect(byId.get("read:p")?.title).toBe("Private entry");
    expect(byId.get("read:p")?.hint).toContain("Locked");
  });

  it("card wrapper carries G10 stagger index and --vp-spine per type", () => {
    for (const docType of DOC_TYPE_ORDER) {
      expect(libraryCardStyle(docType, 3)).toEqual({
        "--vp-i": 3,
        "--vp-spine": DOC_TYPE_SPINE[docType],
      });
    }
    expect(libraryCardStyle("song", 500)["--vp-i"]).toBe(12);
    expect(libraryCardStyle("song", -2)["--vp-i"]).toBe(0);
    expect(libraryCardStyle("song", Number.NaN)["--vp-i"]).toBe(0);
    const screen = read("src/screens/LibraryScreen.tsx");
    expect(screen).toContain("vp-ia-card-wrap vp-anim-card-in");
    expect(screen).toContain("libraryCardStyle(doc.docType, index)");
  });

  it("CSS: view tabs and read action are >=44px both ways (G-T1)", () => {
    const tab = LIBRARY_RESPONSIVE_CSS.slice(
      LIBRARY_RESPONSIVE_CSS.indexOf(".vp-g6-tab{"),
    ).slice(0, 400);
    expect(tab).toContain("min-width:48px");
    expect(tab).toContain("min-height:48px");
    const readBtn = LIBRARY_RESPONSIVE_CSS.slice(
      LIBRARY_RESPONSIVE_CSS.indexOf(".vp-ia-read-btn{"),
    ).slice(0, 600);
    expect(readBtn).toContain("min-width:48px");
    expect(readBtn).toContain("min-height:48px");
    // --vp-spine adoption + shared stagger replaces local card anim.
    expect(LIBRARY_RESPONSIVE_CSS).toContain(
      ".vp-ia-card-wrap .vp-g6-card{flex:1 1 auto;animation:none}",
    );
    expect(LIBRARY_RESPONSIVE_CSS).toContain("var(--vp-spine,");
    expect(LIBRARY_RESPONSIVE_CSS).toContain(
      'html[data-vp-motion="reduced"] .vp-ia-read-btn',
    );
  });

  it("shell applies settings pre-paint, on change, and on OS change", () => {
    const main = read("src/main.tsx");
    expect(main).toContain("applySettings(getSharedSettingsStore().get())");
    expect(main.indexOf("applySettings")).toBeLessThan(
      main.indexOf("createRoot(rootElement).render"),
    );
    const app = read("src/App.tsx");
    expect(app).toContain("useVersoSettings(settingsStore)");
    expect(app).toContain("applySettings(settings)");
    expect(app).toContain('matchMedia("(prefers-color-scheme: light)")');
    expect(app).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(app).toContain("libraryBackRef.current?.()");
    expect(app).toContain("registerBackHandler={registerLibraryBack}");
  });

  it("library mounts panels + lazy reader with real settings", () => {
    const screen = read("src/screens/LibraryScreen.tsx");
    expect(screen).toContain("<SettingsPanel");
    expect(screen).toContain("onChange={(patch) => settingsStore.update(patch)}");
    expect(screen).toContain("<HelpPanel");
    expect(screen).toContain('firstRun={helpMode === "first-run"}');
    expect(screen).toContain("onboardingDismissed: true");
    expect(screen).toContain('import("../components/ReaderMode")');
    expect(screen).toContain("settings={settings}");
    expect(screen).toContain('registryName("settings"');
    expect(screen).toContain('registryName("help"');
    // Reader is lazy, not a static entry-chunk import.
    expect(screen).not.toMatch(
      /import \{ ReaderMode \} from "\.\.\/components\/ReaderMode"/,
    );
  });
});

describe("J4 sort + pinned, bulk select, duplicate", () => {
  const root = new URL("..", import.meta.url).pathname;
  const read = (rel: string) => readFileSync(join(root, rel), "utf8");
  const privSummary = (id: string) =>
    summary({
      id,
      title: "Private entry",
      docType: "journal",
      metadata: {
        private: true,
        crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
      },
    });

  it("view prefs round-trip and damage reads as defaults", () => {
    const prefs = { sort: "title-asc" as const, pinnedIds: ["a", "b", "a"] };
    expect(parseLibraryViewPrefs(serializeLibraryViewPrefs(prefs))).toEqual({
      sort: "title-asc",
      pinnedIds: ["a", "b"],
    });
    for (const raw of [null, "", "nope", "{}", '{"version":2}',
      '{"version":1,"sort":"bogus","pinnedIds":[1,"",null]}']) {
      expect(parseLibraryViewPrefs(raw)).toEqual({ sort: "recent", pinnedIds: [] });
    }
    // Persisted shape carries ids + sort only — no titles/content.
    expect(Object.keys(JSON.parse(serializeLibraryViewPrefs(prefs))).sort())
      .toEqual(["pinnedIds", "sort", "version"]);
  });

  it("sorts every mode deterministically, pinned first, input unmutated", () => {
    const docs = [
      summary({ id: "b", title: "Beta", updatedAt: 200, wordCount: 5, docType: "poem" }),
      summary({ id: "a", title: "alpha", updatedAt: 300, wordCount: 50, docType: "song" }),
      summary({ id: "c", title: "Gamma", updatedAt: 100, wordCount: 500, docType: "novel" }),
    ];
    const idsOf = (sort: LibrarySort, pinned: string[] = []) =>
      sortLibraryDocuments(docs, sort, pinned).map((d) => d.id);
    expect(idsOf("recent")).toEqual(["a", "b", "c"]);
    expect(idsOf("title-asc")).toEqual(["a", "b", "c"]);
    expect(idsOf("title-desc")).toEqual(["c", "b", "a"]);
    expect(idsOf("words")).toEqual(["c", "a", "b"]);
    expect(idsOf("type")).toEqual(["a", "c", "b"]); // song < novel < poem
    expect(idsOf("recent", ["c"])).toEqual(["c", "a", "b"]);
    expect(idsOf("title-desc", ["a", "c"])).toEqual(["c", "a", "b"]);
    expect(docs.map((d) => d.id)).toEqual(["b", "a", "c"]);
    // Private wordCount is never trusted for ordering.
    const withPriv = [
      summary({ id: "x", wordCount: 10 }),
      { ...privSummary("p"), wordCount: 999_999 },
    ];
    expect(sortLibraryDocuments(withPriv, "words", []).map((d) => d.id))
      .toEqual(["x", "p"]);
  });

  it("pin toggle + prune", () => {
    expect(togglePinned([], "a")).toEqual(["a"]);
    expect(togglePinned(["a", "b"], "a")).toEqual(["b"]);
    expect(prunePinned(["a", "gone"], [{ id: "a" }])).toEqual(["a"]);
  });

  it("selection toggle / select-all-shown / prune", () => {
    let sel = toggleSelection(new Set(), "a");
    sel = selectAllVisible(sel, ["b", "c"]);
    expect([...sel].sort()).toEqual(["a", "b", "c"]);
    sel = toggleSelection(sel, "b");
    expect([...sel].sort()).toEqual(["a", "c"]);
    expect([...pruneSelection(sel, [{ id: "c" }])]).toEqual(["c"]);
  });

  it("bulk tag plan: private skipped, already/full counted, tag normalized", () => {
    const docs = [
      summary({ id: "a", metadata: { tags: ["dark"] } }),
      summary({ id: "b", metadata: {} }),
      summary({
        id: "full",
        metadata: { tags: Array.from({ length: 50 }, (_, i) => `t${i}`) },
      }),
      privSummary("p"),
      summary({ id: "unselected", metadata: {} }),
    ];
    const plan = planBulkTag(docs, new Set(["a", "b", "full", "p"]), " #Dark ");
    expect(plan.tag).toBe("dark");
    expect(plan.tagIds).toEqual(["b"]);
    expect(plan.alreadyTaggedIds).toEqual(["a"]);
    expect(plan.fullIds).toEqual(["full"]);
    expect(plan.skippedPrivateIds).toEqual(["p"]);
    expect(planBulkTag(docs, new Set(["b"]), "  #  ").tag).toBeNull();
    expect(planBulkTag(docs, new Set(["b"]), "a\u0007b").tag).toBe("a b");
  });

  it("bulk tag payload preserves body/metadata; null when unsafe", () => {
    const loaded: LibraryStoredDocument = {
      id: "b", title: "Beta", bodyJson: "{}", bodyText: "words",
      docType: "song", metadata: { bpm: 90, folder: "Albums", tags: ["Trap"] },
    };
    const payload = bulkTagSavePayload(loaded, "dark");
    expect(payload).toMatchObject({ id: "b", bodyText: "words" });
    expect(payload!.metadata).toEqual({
      bpm: 90, folder: "Albums", tags: ["dark", "trap"],
    });
    expect(bulkTagSavePayload(loaded, "trap")).toBeNull();
    expect(bulkTagSavePayload(
      { ...loaded, metadata: { private: true } }, "dark")).toBeNull();
  });

  it("bulk export: private reduced to ciphertext shape, plain sanitized", () => {
    const entries = bulkExportEntries([
      {
        id: "a", title: "Alpha", bodyJson: "{}", bodyText: "words",
        docType: "song", createdAt: 1, updatedAt: 2,
        metadata: { tags: ["dark"], private: false, crypto: { salt: "x", iv: "y", iterations: 1 } },
      },
      {
        // Crafted row: stray plaintext fields must not leave the device.
        id: "p", title: "Secret title", bodyJson: "Y2lwaGVy", bodyText: "secret",
        docType: "journal", createdAt: 3, updatedAt: 4,
        metadata: {
          private: true, folder: "Diary", tags: ["secret-tag"],
          crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
        },
      },
    ]);
    expect(entries[0].metadata).toEqual({ tags: ["dark"] });
    expect(entries[1]).toMatchObject({
      title: "Private entry", bodyText: "", bodyJson: "Y2lwaGVy",
    });
    expect(entries[1].metadata).toEqual({
      private: true,
      crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
    });
    const json = JSON.stringify(entries);
    expect(json).not.toContain("Secret title");
    expect(json).not.toContain("secret-tag");
    expect(json).not.toContain("Diary");
  });

  it("bulk delete plan counts private separately", () => {
    const plan = planBulkDelete(
      [summary({ id: "a" }), privSummary("p"), summary({ id: "z" })],
      new Set(["a", "p"]),
    );
    expect(plan).toEqual({ ids: ["a", "p"], privateCount: 1, plainCount: 1 });
  });

  it("duplicate title numbering is case-insensitive and capped", () => {
    expect(duplicateTitle("Alpha", ["Alpha"])).toBe("Alpha copy");
    expect(duplicateTitle("Alpha", ["Alpha", "alpha COPY"])).toBe("Alpha copy 2");
    expect(duplicateTitle("  ", [])).toBe("Untitled copy");
    expect(duplicateTitle("x".repeat(600), []).length).toBeLessThanOrEqual(500);
  });

  it("duplicate plan copies fields, strips crypto, refuses private", () => {
    const loaded: LibraryStoredDocument = {
      id: "a", title: "Alpha", bodyJson: "{}", bodyText: "words",
      docType: "novel", metadata: { goalWords: 50000, folder: "Books", tags: ["draft"] },
    };
    expect(planDuplicate(loaded, ["Alpha"])).toEqual({
      title: "Alpha copy", docType: "novel",
      metadata: { goalWords: 50000, folder: "Books", tags: ["draft"] },
      bodyJson: "{}", bodyText: "words",
    });
    expect(planDuplicate(
      { ...loaded, metadata: { private: true, crypto: { salt: "s", iv: "i", iterations: 1 } } },
      [],
    )).toBeNull();
  });

  it("palette offers duplicate for plain only; back exits select mode", () => {
    const commands = buildLibraryCommands({
      documents: [summary({ id: "a", title: "Alpha" }), privSummary("p")],
      view: "library", unlockedCount: 0,
    });
    const ids = commands.map((c) => c.id);
    expect(ids).toContain("duplicate:a");
    expect(ids).not.toContain("duplicate:p");
    const none = {
      readerOpen: false, settingsOpen: false,
      helpOpen: false, paletteOpen: false,
    };
    expect(libraryBackAction({ ...none, selectModeOpen: true }))
      .toBe("close-select");
    expect(libraryBackAction({ ...none, paletteOpen: true, selectModeOpen: true }))
      .toBe("close-palette");
  });

  it("screen wires sort/pin/bulk/duplicate with real effects", () => {
    const screen = read("src/screens/LibraryScreen.tsx");
    for (const needle of [
      "sortLibraryDocuments(documents, viewPrefs.sort, viewPrefs.pinnedIds)",
      "LIBRARY_VIEW_PREFS_STORAGE_KEY",
      "serializeJsonBackup(entries)",
      "bulkExportEntries(loaded)",
      "planBulkTag(documents, selectedIds, bulkTag)",
      "planDuplicate(",
      "duplicateDocument(doc)",
      'id.startsWith("duplicate:")',
      "aria-pressed={selectedIds.has(doc.id)}",
      "aria-pressed={pinnedSet.has(doc.id)}",
      "Delete {bulkDeletePlan.ids.length} for good",
      "privateSession.lock(id)",
    ]) {
      expect(screen).toContain(needle);
    }
    // Duplicate is not offered on private cards.
    expect(screen).toContain("{!priv && (");
  });

  it("CSS: J4 controls >=44px, wrap on phone, reduced-motion gated", () => {
    for (const selector of [".vp-j4-btn{", ".vp-j4-icon-btn{",
      ".vp-j4-select-btn{", ".vp-j4-sort{", ".vp-j4-tag-input{"]) {
      const block = LIBRARY_RESPONSIVE_CSS.slice(
        LIBRARY_RESPONSIVE_CSS.indexOf(selector),
      ).slice(0, 500);
      const minHeight = /min-height:(\d+)px/.exec(block);
      expect(minHeight).not.toBeNull();
      expect(Number(minHeight![1])).toBeGreaterThanOrEqual(44);
    }
    expect(LIBRARY_RESPONSIVE_CSS).toContain(".vp-j4-bulkbar__row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}");
    expect(LIBRARY_RESPONSIVE_CSS).toContain('html[data-vp-motion="reduced"] .vp-j4-btn');
    expect(LIBRARY_RESPONSIVE_CSS).toContain(".vp-j4-selected .vp-g6-card{outline:2px");
  });
});

describe("I5 wave-4 compile sheet wiring (K2 surface)", () => {
  const root = new URL("..", import.meta.url).pathname;
  const read = (rel: string) => readFileSync(join(root, rel), "utf8");
  const priv = (id: string) =>
    summary({ id, title: "Private entry", metadata: { private: true } });

  it("single doc: mode follows docType (manuscript/songbook/screenplay)", () => {
    const docs = [
      summary({ id: "n", docType: "novel", title: "Novel" }),
      summary({ id: "s", docType: "song", title: "Song" }),
      summary({ id: "p", docType: "poem", title: "Poem" }),
      summary({ id: "f", docType: "screenplay", title: "Script" }),
      summary({ id: "j", docType: "journal", title: "Entry" }),
      summary({ id: "g", docType: "general", title: "Notes" }),
    ];
    const mode = (id: string) =>
      planCompileSelection(docs, new Set([id]));
    expect(mode("n")).toMatchObject({ mode: "manuscript", surfaceDocType: "novel", single: true, refusal: null });
    expect(mode("s").mode).toBe("songbook");
    expect(mode("p").mode).toBe("songbook");
    expect(mode("f")).toMatchObject({ mode: "screenplay", surfaceDocType: "screenplay" });
    expect(mode("j").mode).toBe("manuscript");
    expect(mode("g").mode).toBe("manuscript");
    expect(mode("n").eligible.map((d) => d.id)).toEqual(["n"]);
  });

  it("bulk: all song/poem is a songbook, mixed is a manuscript, order kept", () => {
    const docs = [
      summary({ id: "b", docType: "poem", title: "B" }),
      summary({ id: "a", docType: "song", title: "A" }),
      summary({ id: "n", docType: "novel", title: "N" }),
    ];
    const songbook = planCompileSelection(docs, new Set(["a", "b"]));
    expect(songbook.mode).toBe("songbook");
    expect(songbook.surfaceDocType).toBe("song");
    // Display order, not selection-set order: b before a.
    expect(songbook.eligible.map((d) => d.id)).toEqual(["b", "a"]);
    expect(defaultCompileTitle(songbook)).toBe("Songbook");

    const mixed = planCompileSelection(docs, new Set(["a", "n"]));
    expect(mixed).toMatchObject({ mode: "manuscript", surfaceDocType: "novel", single: false });
    expect(mixed.eligible.map((d) => d.id)).toEqual(["a", "n"]);
  });

  it("bulk skips private with count; never eligible, never plaintext", () => {
    const docs = [summary({ id: "a", title: "A" }), priv("x"), priv("y")];
    const plan = planCompileSelection(docs, new Set(["a", "x", "y"]));
    expect(plan.eligible.map((d) => d.id)).toEqual(["a"]);
    expect(plan.skippedPrivateIds).toEqual(["x", "y"]);
    expect(plan.refusal).toBeNull();
    const notice = compileSkipNotice(plan);
    expect(notice).toContain("2 private entries skipped");
    expect(notice).not.toContain("Private entry");
  });

  it("single private and all-private bulk refuse honestly", () => {
    const docs = [priv("x"), priv("y")];
    for (const ids of [new Set(["x"]), new Set(["x", "y"])]) {
      const plan = planCompileSelection(docs, ids);
      expect(plan.eligible).toEqual([]);
      expect(plan.refusal).toContain("aren't compiled from the library");
      expect(plan.refusal).toContain("Nothing was compiled");
    }
    expect(planCompileSelection(docs, new Set()).refusal).toContain(
      "pick at least one document",
    );
  });

  it("bulk screenplays are skipped with count, single screenplay compiles", () => {
    const docs = [
      summary({ id: "f1", docType: "screenplay", title: "One" }),
      summary({ id: "f2", docType: "screenplay", title: "Two" }),
      summary({ id: "n", docType: "novel", title: "N" }),
    ];
    const bulk = planCompileSelection(docs, new Set(["f1", "n"]));
    expect(bulk.eligible.map((d) => d.id)).toEqual(["n"]);
    expect(bulk.skippedScreenplayIds).toEqual(["f1"]);
    expect(compileSkipNotice(bulk)).toContain("1 screenplay skipped");

    const scriptsOnly = planCompileSelection(docs, new Set(["f1", "f2"]));
    expect(scriptsOnly.eligible).toEqual([]);
    expect(scriptsOnly.refusal).toContain("one script at a time");
  });

  it("loaded rows: became-private dropped whole, plain rows stripped", () => {
    const loaded = [
      {
        id: "a", title: "A", bodyJson: "{}", bodyText: "words",
        docType: "song" as const, createdAt: 1, updatedAt: 2,
        metadata: { tags: ["x"], crypto: { salt: "s", iv: "i", iterations: 1 } },
      },
      {
        id: "x", title: "Private entry", bodyJson: "ciphertext",
        bodyText: "", docType: "journal" as const, createdAt: 1, updatedAt: 2,
        metadata: { private: true, crypto: { salt: "s", iv: "i", iterations: 1 } },
      },
    ];
    const { documents, droppedPrivateCount } =
      compileDocumentsFromLoaded(loaded);
    expect(droppedPrivateCount).toBe(1);
    expect(documents).toHaveLength(1);
    expect(documents[0].metadata).toEqual({ tags: ["x"] });
    expect(JSON.stringify(documents)).not.toContain("ciphertext");
  });

  it("bytesToBase64 round-trips binary incl. chunk boundary", () => {
    const bytes = new Uint8Array(0x8000 + 3);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = i % 251;
    const decoded = Uint8Array.from(atob(bytesToBase64(bytes)), (c) =>
      c.charCodeAt(0),
    );
    expect(decoded).toEqual(bytes);
    expect(bytesToBase64(new Uint8Array())).toBe("");
  });

  it("back closes the compile sheet before bulk-select", () => {
    const base = {
      readerOpen: false, settingsOpen: false, helpOpen: false,
      paletteOpen: false, selectModeOpen: true,
    };
    expect(libraryBackAction({ ...base, compileOpen: true }))
      .toBe("close-compile");
    expect(libraryBackAction(base)).toBe("close-select");
  });

  it("screen: sheet, dynamic compile import, binary share, trap", () => {
    const screen = read("src/screens/LibraryScreen.tsx");
    for (const needle of [
      'await import("../components/importExport")',
      "api.compileSurfaceForDocType(plan.surfaceDocType)",
      "api.planCompiledExport(compileSheet.docs, {",
      "api.buildCompiledExport(",
      "base64: bytesToBase64(file.bytes)",
      "planCompileSelection(sortedDocuments, ids)",
      "compileDocumentsFromLoaded(loaded)",
      "useDialogFocusTrap({",
      'aria-labelledby="vp-compile-title"',
      "void openCompile(selectedIds)",
      "void openCompile(new Set([doc.id]))",
      "compileSkipNotice({",
    ]) {
      expect(screen).toContain(needle);
    }
    // No static runtime import of the compile generators into library.
    expect(screen).not.toContain('from "../export/compile"');
    expect(screen).toContain('import type {\n  CompileFormat,');
  });

  it("fountainImport imports fountain/verso directly, never the barrel; library lazy-loads it", () => {
    const wiring = read("src/screens/fountainImport.ts");
    expect(wiring).toContain('from "../screenplay/fountain"');
    expect(wiring).toContain('from "../screenplay/verso"');
    expect(wiring).not.toContain('from "../screenplay"');
    // Wave 11: parser stays out of initial JS until a file is picked.
    expect(read("src/screens/libraryWiring.ts")).not.toContain("screenplay/fountain");
    expect(read("src/screens/LibraryScreen.tsx")).toContain('import("./fountainImport")');
  });

  it("CSS: compile sheet phone-fit, >=44px targets, reduced motion", () => {
    expect(LIBRARY_RESPONSIVE_CSS).toContain(".vp-j4-card-actions{flex-wrap:wrap}");
    for (const selector of [".vp-i5-compile__format{", ".vp-i5-compile__field input{"]) {
      const block = LIBRARY_RESPONSIVE_CSS.slice(
        LIBRARY_RESPONSIVE_CSS.indexOf(selector),
      ).slice(0, 500);
      const minHeight = /min-height:(\d+)px/.exec(block);
      expect(minHeight).not.toBeNull();
      expect(Number(minHeight![1])).toBeGreaterThanOrEqual(44);
    }
    expect(LIBRARY_RESPONSIVE_CSS).toContain(
      'html[data-vp-motion="reduced"] .vp-i5-compile__format',
    );
  });
});

describe("L3 compile-order reorder (library sheet)", () => {
  const docs = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("moves up/down and returns a new array, input untouched", () => {
    expect(moveCompileDocument(docs, 1, -1).map((d) => d.id)).toEqual([
      "b", "a", "c",
    ]);
    expect(moveCompileDocument(docs, 1, 1).map((d) => d.id)).toEqual([
      "a", "c", "b",
    ]);
    expect(moveCompileDocument(docs, 0, 1).map((d) => d.id)).toEqual([
      "b", "a", "c",
    ]);
    expect(docs.map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(moveCompileDocument(docs, 1, -1)).not.toBe(docs);
  });

  it("edge and stale moves are no-ops returning the same array", () => {
    expect(moveCompileDocument(docs, 0, -1)).toBe(docs);
    expect(moveCompileDocument(docs, 2, 1)).toBe(docs);
    expect(moveCompileDocument(docs, 3, -1)).toBe(docs);
    expect(moveCompileDocument(docs, -1, 1)).toBe(docs);
    expect(moveCompileDocument([], 0, 1)).toEqual([]);
  });

  it("repeated moves compose into the compiled order", () => {
    let order = docs;
    order = moveCompileDocument(order, 2, -1);
    order = moveCompileDocument(order, 1, -1);
    expect(order.map((d) => d.id)).toEqual(["c", "a", "b"]);
  });

  it("announcement names the document and its new position", () => {
    expect(compileOrderAnnouncement("Chapter one", 1, 3)).toBe(
      "“Chapter one” is now 2 of 3 in compile order.",
    );
    expect(compileOrderAnnouncement("  ", 0, 2)).toContain("“Untitled”");
  });

  it("screen: 48px keyboard buttons (CSS class), focus follows, order feeds build", () => {
    const root = new URL("..", import.meta.url).pathname;
    const screen = readFileSync(
      join(root, "src/screens/LibraryScreen.tsx"),
      "utf8",
    );
    for (const needle of [
      "moveCompileDocument(compileSheet.docs, index, direction)",
      'aria-label="Compile order"',
      "up in compile order",
      "down in compile order",
      "moveCompileDoc(index, -1)",
      "moveCompileDoc(index, 1)",
      "compileMoveButtonRefs.current",
      "compileOrderAnnouncement(",
      'aria-live="polite"',
      // Preview + build read the same reordered docs array.
      "api.planCompiledExport(compileSheet.docs, {",
      "compileSheet.docs,",
      // 48px targets via .vp-l5-btn in library.css (asserted below),
      // phone-fit title shrink via .vp-l5-compile-order__title.
      'className="vp-l5-btn"',
      "vp-l5-compile-order__title",
      // Focus trap preserved around the sheet.
      "useDialogFocusTrap({",
    ]) {
      expect(screen).toContain(needle);
    }
    const libraryCss = readFileSync(
      join(root, "src/screens/library.css"),
      "utf8",
    );
    expect(libraryCss).toMatch(/\.vp-l5-btn,[^{]*\{[^}]*min-width:48px;min-height:48px/);
    expect(libraryCss).toMatch(/\.vp-l5-compile-order__title\{[^}]*overflow-wrap:anywhere/);
    // Reorder only offered when there is an order to change.
    expect(screen).toContain("compileSheet.docs.length > 1 && (");
    // Edge buttons disabled, not hidden (stable tab order).
    expect(screen).toContain("disabled={compileBusy || index === 0}");
  });
});
