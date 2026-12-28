// Round-trip tests for src/export (M1 lane 6).
import { describe, expect, it } from "vitest";
import {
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
