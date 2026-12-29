// Round-trip tests for src/export (M1 lane 6).
import { describe, expect, it } from "vitest";
import {
  createImportedDocuments,
  parseImport,
  serializeJsonBackup,
  serializeMarkdown,
  serializeTxt,
} from "../src/export";
import type { VersoDocument } from "../src/contract";

type Json = Record<string, unknown>;

function textNode(text: string, marks?: string[]): Json {
  return marks
    ? { type: "text", text, marks: marks.map((type) => ({ type })) }
    : { type: "text", text };
}
function para(...inline: Json[]): Json {
  return inline.length > 0
    ? { type: "paragraph", content: inline }
    : { type: "paragraph" };
}
function section(id: string, kind: string, label: string, blocks: Json[]): Json {
  return { type: "section", attrs: { id, kind, label }, content: blocks };
}

const songBody = {
  type: "doc",
  content: [
    section("s1", "verse", "Verse 1", [
      para(textNode("write all day, "), textNode("everyday", ["strong"])),
      para(textNode("soft", ["em"]), textNode(" and "), textNode("loud", ["strong", "em"])),
      para(),
      para(textNode("[laughter] in the hall")),
      para(textNode("stars * shine _bright_ \\o/")),
    ]),
    section("s2", "chorus", "Big Singalong", [
      { type: "heading", attrs: { level: 2 }, content: [textNode("Sing it")] },
      para(textNode("push and push")),
    ]),
    section("s3", "adlibs", "Adlibs", [para(textNode("(yeah)"))]),
  ],
};

const song: VersoDocument = {
  schemaVersion: 1,
  id: "doc-1",
  title: "Push and Push",
  bodyJson: JSON.stringify(songBody),
  bodyText: "stale, must be re-derived",
  createdAt: 1000,
  updatedAt: 2000,
  docType: "song",
  metadata: {},
};

const expectedBodyText = [
  "write all day, everyday",
  "soft and loud",
  "",
  "[laughter] in the hall",
  "stars * shine _bright_ \\o/",
  "",
  "Sing it",
  "push and push",
  "",
  "(yeah)",
].join("\n");

/** Sections of an imported bodyJson, with ids stripped for comparison. */
function sectionsOf(bodyJson: string): Json[] {
  const doc = JSON.parse(bodyJson) as Json;
  return (doc.content as Json[]).map((s) => ({
    kind: (s.attrs as Json).kind,
    label: (s.attrs as Json).label,
    content: s.content,
  }));
}

describe("serializeTxt", () => {
  it("writes title, blank, [Label]/[Kind] label markers, lyric lines", () => {
    expect(serializeTxt(song)).toBe(
      [
        "Push and Push",
        "",
        "[Verse 1]",
        "write all day, everyday",
        "soft and loud",
        "",
        "[laughter] in the hall",
        "stars * shine _bright_ \\o/",
        "",
        "[Chorus] Big Singalong",
        "Sing it",
        "push and push",
        "",
        "[Adlibs]",
        "(yeah)",
        "",
      ].join("\n"),
    );
  });
});

describe("serializeMarkdown", () => {
  it("writes # title, ## [Kind] label, marks preserved, literals escaped", () => {
    const md = serializeMarkdown(song);
    expect(md).toContain("# Push and Push\n");
    expect(md).toContain("## [Verse] Verse 1\n");
    expect(md).toContain("## [Chorus] Big Singalong\n");
    expect(md).toContain("write all day, **everyday**");
    expect(md).toContain("*soft* and ***loud***");
    expect(md).toContain("stars \\* shine \\_bright\\_ \\\\o/");
    expect(md).toContain("#### Sing it"); // heading level 2 -> ####
  });
});

describe("Markdown round trip", () => {
  it("preserves title, sections, lines, marks, headings, blank lines", () => {
    const result = parseImport("push-and-push.md", serializeMarkdown(song));
    expect(result.kind).toBe("markdown");
    expect(result.documents).toHaveLength(1);
    const doc = result.documents[0];
    expect(doc.title).toBe("Push and Push");
    expect(doc.id).not.toBe(song.id);
    expect(doc.bodyText).toBe(expectedBodyText);
    // Exact structure, ids aside.
    expect(sectionsOf(doc.bodyJson)).toEqual(
      sectionsOf(song.bodyJson).map((s) => ({
        ...s,
        content: (s.content as Json[]).map((block) => {
          // Import canonicalizes mark order strong-then-em.
          const content = (block.content as Json[] | undefined)?.map((n) =>
            n.marks
              ? {
                  ...n,
                  marks: [...(n.marks as Json[])].sort((a, b) =>
                    String(a.type) < String(b.type) ? 1 : -1,
                  ),
                }
              : n,
          );
          return content ? { ...block, content } : block;
        }),
      })),
    );
  });

  it("keeps edge spaces of marked runs outside the markers, text intact", () => {
    const spaced: VersoDocument = {
      ...song,
      bodyJson: JSON.stringify({
        type: "doc",
        content: [
          section("a", "verse", "Verse 1", [
            para(textNode("soft ", ["em"]), textNode("and "), textNode(" loud", ["strong"])),
          ]),
        ],
      }),
    };
    const md = serializeMarkdown(spaced);
    expect(md).toContain("*soft* and  **loud**");
    const doc = parseImport("s.md", md).documents[0];
    expect(doc.bodyText).toBe("soft and  loud");
    expect(doc.bodyJson).toContain('"em"');
    expect(doc.bodyJson).toContain('"strong"');
  });

  it("gives imported sections fresh ids", () => {
    const doc = parseImport("x.md", serializeMarkdown(song)).documents[0];
    const ids = (JSON.parse(doc.bodyJson).content as Json[]).map(
      (s) => (s.attrs as Json).id,
    );
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    expect(ids).not.toContain("s1");
  });
});

describe("TXT round trip", () => {
  it("preserves title, section kinds/labels, and lines (marks flatten)", () => {
    const result = parseImport("push.txt", serializeTxt(song));
    expect(result.kind).toBe("txt");
    const doc = result.documents[0];
    expect(doc.title).toBe("Push and Push");
    expect(doc.bodyText).toBe(expectedBodyText);
    expect(
      sectionsOf(doc.bodyJson).map((s) => [s.kind, s.label]),
    ).toEqual([
      ["verse", "Verse 1"],
      ["chorus", "Big Singalong"],
      ["adlibs", "Adlibs"],
    ]);
  });

  it("escapes a lyric line that looks like a marker", () => {
    const tricky: VersoDocument = {
      ...song,
      bodyJson: JSON.stringify({
        type: "doc",
        content: [
          section("a", "verse", "Verse 1", [
            para(textNode("[Hook] she whispered")),
            para(textNode("real line")),
          ]),
        ],
      }),
    };
    const doc = parseImport("t.txt", serializeTxt(tricky)).documents[0];
    expect(sectionsOf(doc.bodyJson)).toHaveLength(1);
    expect(doc.bodyText).toBe("[Hook] she whispered\nreal line");
  });
});

describe("JSON backup round trip", () => {
  it("serializes the contract shape", () => {
    const parsed = JSON.parse(serializeJsonBackup([song]));
    expect(parsed.app).toBe("VersoPad");
    expect(parsed.schemaVersion).toBe(1);
    expect(typeof parsed.exportedAt).toBe("string");
    expect(parsed.documents).toEqual([song]);
  });

  it("imports exact body, fresh document id, re-derived bodyText", () => {
    const result = parseImport("backup.json", serializeJsonBackup([song]));
    expect(result.kind).toBe("json");
    const doc = result.documents[0];
    expect(doc.title).toBe(song.title);
    expect(doc.bodyJson).toBe(song.bodyJson); // byte-for-byte
    expect(doc.bodyText).toBe(expectedBodyText);
    expect(doc.id).not.toBe(song.id);
  });

  it("imports every document, each with a distinct fresh id", () => {
    const other = { ...song, id: "doc-2", title: "Second" };
    const backup = serializeJsonBackup([song, other]);
    const first = parseImport("b.json", backup).documents;
    const second = parseImport("b.json", backup).documents;
    expect(first.map((d) => d.title)).toEqual(["Push and Push", "Second"]);
    const ids = [...first, ...second].map((d) => d.id);
    expect(new Set(ids).size).toBe(4);
    expect(ids).not.toContain("doc-1");
  });
});

describe("plain imports", () => {
  it("plain TXT without markers becomes one verse section, title from filename", () => {
    const result = parseImport(
      "midnight draft.txt",
      "first line\nsecond line\n\nfourth\n",
    );
    expect(result.kind).toBe("txt");
    const doc = result.documents[0];
    expect(doc.title).toBe("midnight draft");
    expect(doc.bodyText).toBe("first line\nsecond line\n\nfourth");
    expect(sectionsOf(doc.bodyJson).map((s) => [s.kind, s.label])).toEqual([
      ["verse", "Verse 1"],
    ]);
  });

  it("foreign TXT with [Chorus] markers splits sections", () => {
    const doc = parseImport(
      "song.txt",
      "[Verse 1]\nline a\n\n[Chorus]\nline b\n",
    ).documents[0];
    expect(doc.title).toBe("song");
    expect(sectionsOf(doc.bodyJson).map((s) => [s.kind, s.label])).toEqual([
      ["verse", "Verse 1"],
      ["chorus", "Chorus"],
    ]);
    expect(doc.bodyText).toBe("line a\n\nline b");
  });

  it("plain Markdown takes # title and keeps emphasis", () => {
    const doc = parseImport(
      "notes.md",
      "# My Song\n\nhello **world**\nsecond *line*\n",
    ).documents[0];
    expect(doc.title).toBe("My Song");
    expect(doc.bodyText).toBe("hello world\nsecond line");
    expect(sectionsOf(doc.bodyJson)).toHaveLength(1);
    expect(doc.bodyJson).toContain('"strong"');
    expect(doc.bodyJson).toContain('"em"');
  });

  it("detects kind from content when the name has no extension", () => {
    expect(parseImport("backup", serializeJsonBackup([song])).kind).toBe("json");
    expect(parseImport("song", "# T\n\n## [Hook] Hook\nline\n").kind).toBe(
      "markdown",
    );
    expect(parseImport("song", "just words\n").kind).toBe("txt");
  });

  it("unclosed emphasis stays literal text", () => {
    const doc = parseImport("x.md", "# T\n\n2 * 3 = 6\n").documents[0];
    expect(doc.bodyText).toBe("2 * 3 = 6");
  });
});

describe("M0 documents", () => {
  it("export as one Verse 1 section and round-trip", () => {
    const m0: VersoDocument = {
      ...song,
      bodyJson: JSON.stringify({
        type: "doc",
        content: [para(textNode("old line")), para(textNode("older"))],
      }),
    };
    expect(serializeTxt(m0)).toContain("[Verse 1]\nold line\nolder\n");
    const doc = parseImport("old.md", serializeMarkdown(m0)).documents[0];
    expect(doc.bodyText).toBe("old line\nolder");
    expect(sectionsOf(doc.bodyJson).map((s) => [s.kind, s.label])).toEqual([
      ["verse", "Verse 1"],
    ]);
  });

  it("corrupt bodyJson falls back to bodyText instead of losing words", () => {
    const corrupt: VersoDocument = {
      ...song,
      bodyJson: "{not json",
      bodyText: "kept words",
    };
    expect(serializeTxt(corrupt)).toContain("kept words");
  });
});

describe("malformed input throws a clear error", () => {
  it("invalid JSON in a .json file", () => {
    expect(() => parseImport("b.json", "{oops")).toThrow(/not valid JSON/);
  });

  it("JSON that is not a VersoPad backup", () => {
    expect(() => parseImport("b.json", '{"hello":1}')).toThrow(
      /not a VersoPad backup/,
    );
  });

  it("unsupported backup version", () => {
    const bad = JSON.stringify({
      app: "VersoPad",
      schemaVersion: 2,
      documents: [song],
    });
    expect(() => parseImport("b.json", bad)).toThrow(/Unsupported/);
  });

  it("backup with no documents", () => {
    const bad = JSON.stringify({
      app: "VersoPad",
      schemaVersion: 1,
      documents: [],
    });
    expect(() => parseImport("b.json", bad)).toThrow(/no documents/);
  });

  it("document with a malformed body rejects the whole backup", () => {
    const bad = JSON.stringify({
      app: "VersoPad",
      schemaVersion: 1,
      documents: [song, { title: "Broken", bodyJson: "{nope" }],
    });
    expect(() => parseImport("b.json", bad)).toThrow(/Document 2/);
  });

  it("empty file", () => {
    expect(() => parseImport("x.txt", "  \n\n")).toThrow(/empty/);
  });
});

describe("G6 import robustness", () => {
  const BOM = String.fromCharCode(0xfeff);
  const NUL = String.fromCharCode(0);

  it("accepts a UTF-8 BOM in TXT, Markdown, and JSON backups", () => {
    const txt = parseImport("song.txt",
      BOM + "My Song\n\n[Verse 1]\nfirst line\n");
    expect(txt.documents[0].title).toBe("My Song");
    expect(txt.documents[0].bodyText).toBe("first line");
    const md = parseImport("song.md",
      BOM + "# My Song\n\n## [Verse] Verse 1\nline\n");
    expect(md.documents[0].title).toBe("My Song");
    const backup = serializeJsonBackup([{
      schemaVersion: 1, id: "x", title: "T",
      bodyJson: '{"type":"doc","content":[]}', bodyText: "",
      createdAt: 0, updatedAt: 0, docType: "song", metadata: {},
    }]);
    expect(parseImport("backup.json", BOM + backup).documents[0].title)
      .toBe("T");
  });

  it("rejects binary and wrong-encoding files cleanly, every format", () => {
    for (const name of ["a.txt", "a.md", "a.json", "a"]) {
      expect(
        () => parseImport(name, `hello${NUL}world binary`),
        name,
      ).toThrow(/binary file/);
    }
    const controlRun = Array.from({ length: 8 }, (_, i) =>
      String.fromCharCode(i + 1)).join("");
    const controls = "word ".repeat(50) + controlRun.repeat(10);
    expect(() => parseImport("a.txt", controls)).toThrow(/binary file/);
    const mojibake = String.fromCharCode(0xfffd).repeat(100) +
      " some words here";
    expect(() => parseImport("a.txt", mojibake)).toThrow(/UTF-8/);
    // Tabs, form feeds, and CRLF are legitimate text.
    expect(parseImport("a.txt", "one\ttwo\r\nthree\fFour\n")
      .documents[0].bodyText).toContain("one\ttwo");
  });

  it("rejects absurdly nested backup bodies, accepts normal depth", () => {
    const nested = (depth: number) => {
      let inner = '{"type":"text","text":"deep"}';
      for (let i = 0; i < depth; i++) {
        inner = `{"type":"wrapper","content":[${inner}]}`;
      }
      return `{"type":"doc","content":[{"type":"section","attrs":` +
        `{"id":"s","kind":"verse","label":"Verse 1"},"content":` +
        `[{"type":"paragraph","content":[${inner}]}]}]}`;
    };
    const backup = (bodyJson: string) => JSON.stringify({
      app: "VersoPad", schemaVersion: 1,
      documents: [{ title: "D", bodyJson, bodyText: "deep" }],
    });
    expect(parseImport("b.json", backup(nested(10))).documents[0].bodyText)
      .toBe("deep");
    expect(() => parseImport("b.json", backup(nested(5000))))
      .toThrow(/nested too deeply/);
  });

  it("section labels with newlines round-trip as one-line headings", () => {
    const doc: VersoDocument = {
      schemaVersion: 1, id: "x", title: "T",
      bodyJson: JSON.stringify({
        type: "doc",
        content: [
          section("s", "verse", "Verse\n1 [Hook]", [para(textNode("line"))]),
        ],
      }),
      bodyText: "line", createdAt: 0, updatedAt: 0,
      docType: "song", metadata: {},
    };
    for (const [name, text] of [
      ["t.txt", serializeTxt(doc)],
      ["t.md", serializeMarkdown(doc)],
    ] as const) {
      const back = parseImport(name, text).documents[0];
      expect(back.bodyText).toBe("line");
      expect(back.bodyJson).toContain("Verse 1 [Hook]");
    }
  });

  it("title truncation never splits a surrogate pair", () => {
    const title = "a".repeat(499) + "🎤🎤";
    const imported = parseImport("t.md", `# ${title}\n\nline\n`)
      .documents[0];
    expect([...imported.title]).toHaveLength(500);
    expect(imported.title.endsWith("🎤")).toBe(true);
  });

  it("marker-only and heading-only files import without phantom loss", () => {
    const txt = parseImport("t.txt", "[Verse 1]\n[Hook]\n");
    expect(txt.documents[0].bodyJson).toContain("Hook");
    const md = parseImport("t.md", "# Only A Title\n");
    expect(md.documents[0].title).toBe("Only A Title");
  });
});

describe("G6 atomic imported-document creation", () => {
  it("creates all entries in order on success", async () => {
    const events: string[] = [];
    const ids = await createImportedDocuments(["a", "b"], {
      create: async (entry) => {
        events.push(`create:${entry}`);
        return `id-${entry}`;
      },
      save: async (id) => { events.push(`save:${id}`); },
      remove: async (id) => { events.push(`remove:${id}`); },
    });
    expect(ids).toEqual(["id-a", "id-b"]);
    expect(events).toEqual(
      ["create:a", "save:id-a", "create:b", "save:id-b"]);
  });

  it("rolls back every created row when a later save fails", async () => {
    const removed: string[] = [];
    await expect(createImportedDocuments(["a", "b", "c"], {
      create: async (entry) => `id-${entry}`,
      save: async (id) => {
        if (id === "id-b") throw new Error("storage full");
      },
      remove: async (id) => { removed.push(id); },
    })).rejects.toThrow("storage full");
    // Reverse order, including the half-saved placeholder; "c" was
    // never created and nothing pre-existing was touched.
    expect(removed).toEqual(["id-b", "id-a"]);
  });

  it("reports rollback failures instead of hiding them", async () => {
    await expect(createImportedDocuments(["a"], {
      create: async () => "id-a",
      save: async () => { throw new Error("save failed"); },
      remove: async () => { throw new Error("delete failed"); },
    })).rejects.toThrow(/save failed.*could not be removed/);
  });
});

describe("G6 private export guard (importExport helper)", () => {
  it("refuses private documents for every docType and format", async () => {
    const { exportDocument } = await import(
      "../src/components/importExport");
    for (const docType of
      ["song", "novel", "poem", "screenplay", "journal", "general"] as const) {
      const doc: VersoDocument = {
        schemaVersion: 1, id: "x", title: "Private entry",
        bodyJson: "Y2lwaGVydGV4dA==", bodyText: "",
        createdAt: 0, updatedAt: 0, docType,
        metadata: {
          private: true,
          crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
        },
      };
      for (const format of ["txt", "markdown", "json"] as const) {
        await expect(exportDocument(doc, format), `${docType}/${format}`)
          .rejects.toThrow(/Private entries export from the document screen/);
      }
    }
  });
});

describe("K2 private compile guard", () => {
  it("refuses private documents in every compile mode and format", async () => {
    const { buildCompiledExport, planCompiledExport } = await import(
      "../src/components/importExport");
    const priv: VersoDocument = {
      schemaVersion: 1, id: "x", title: "Private entry",
      bodyJson: "Y2lwaGVydGV4dA==", bodyText: "",
      createdAt: 0, updatedAt: 0, docType: "novel",
      metadata: {
        private: true,
        crypto: { salt: "c2FsdA==", iv: "aXY=", iterations: 210000 },
      },
    };
    for (const mode of ["manuscript", "songbook", "screenplay"] as const) {
      for (const format of ["docx", "pdf", "epub"] as const) {
        expect(() => buildCompiledExport([priv], format, { mode }),
          `${mode}/${format}`).toThrow(/Private entries compile/);
      }
      expect(() => planCompiledExport([priv], { mode }))
        .toThrow(/Private entries compile/);
    }
    // One private document poisons a multi-document compile whole.
    const open: VersoDocument = { ...priv, id: "y", metadata: {} };
    expect(() => buildCompiledExport([open, priv], "pdf",
      { mode: "songbook" })).toThrow(/Nothing was compiled/);
  });
});
