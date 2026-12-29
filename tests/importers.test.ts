// Foreign-file importers (wave 6 lane 3): Markdown / TXT / Fountain
// depth into the shared document model, with an honest loss report.
import { describe, expect, it } from "vitest";
import {
  detectImporterFormat,
  importDocument,
  importFountain,
  importMarkdown,
  importPlainText,
} from "../src/export/importers";
import type { ImportedDocModel } from "../src/export/importers";
import { isNormalizedDocObject } from "../src/editor/sections";
import { fromVersoPadDocument } from "../src/screenplay/verso";

let counter = 0;
const ids = () => `section-${++counter}`;
function resetIds() {
  counter = 0;
  return ids;
}

interface Block {
  type: string;
  attrs?: { level?: number };
  content?: { type: string; text?: string; marks?: { type: string }[] }[];
}
interface Section {
  attrs: { id: string; kind: string; label: string };
  content: Block[];
}

function sectionsOf(model: ImportedDocModel): Section[] {
  const doc = JSON.parse(model.bodyJson) as { content: Section[] };
  return doc.content;
}
function blockTexts(section: Section): string[] {
  return section.content.map((block) =>
    (block.content ?? [])
      .map((node) => (node.type === "hard_break" ? "\n" : (node.text ?? "")))
      .join(""),
  );
}
function warning(model: ImportedDocModel, code: string) {
  return model.warnings.find((w) => w.code === code);
}
function expectValidModel(model: ImportedDocModel) {
  expect(isNormalizedDocObject(JSON.parse(model.bodyJson))).toBe(true);
  expect(model.sections.length).toBeGreaterThan(0);
  expect(model.stats.sections).toBe(model.sections.length);
}

describe("importMarkdown: front matter and title", () => {
  it("maps YAML front matter to title, tags, bpm, key; unknown fields reported", () => {
    const model = importMarkdown(
      [
        "---",
        'title: "Push and Push"',
        "type: song",
        "bpm: 92",
        "key: C minor",
        "tags:",
        "  - draft",
        "  - hook-idea",
        "mood: defiant",
        "---",
        "",
        "## Verse 1",
        "",
        "write all day",
      ].join("\n"),
      { filename: "push.md", idFactory: resetIds() },
    );
    expect(model.title).toBe("Push and Push");
    expect(model.titleSource).toBe("frontmatter");
    expect(model.docType).toBe("song");
    expect(model.metadata).toMatchObject({
      bpm: 92,
      key: "C minor",
      tags: ["draft", "hook-idea"],
    });
    expect(model.frontMatter.mood).toBe("defiant");
    expect(warning(model, "frontmatter-unknown-field")?.count).toBe(1);
    expect(model.sections[0]).toMatchObject({ kind: "verse", label: "Verse 1" });
    expectValidModel(model);
  });

  it("supports TOML front matter and inline tag lists", () => {
    const model = importMarkdown(
      '+++\ntitle = "Field Notes"\ntags = ["a", "b"]\n+++\n\nBody text.\n',
      { idFactory: resetIds() },
    );
    expect(model.title).toBe("Field Notes");
    expect(model.metadata.tags).toEqual(["a", "b"]);
    expect(model.bodyText).toBe("Body text.");
  });

  it("does not treat a lone thematic break as front matter", () => {
    const model = importMarkdown("---\n\nJust a scene.\n", {
      filename: "scene.md",
      idFactory: resetIds(),
    });
    expect(model.bodyText).toContain("* * *");
    expect(model.bodyText).toContain("Just a scene.");
    expect(warning(model, "frontmatter-unclosed")).toBeUndefined();
  });

  it("reports unclosed front matter and keeps the words", () => {
    const model = importMarkdown("---\ntitle: Lost\n\nBody stays.\n", {
      filename: "lost.md",
      idFactory: resetIds(),
    });
    expect(warning(model, "frontmatter-unclosed")?.count).toBe(1);
    expect(model.bodyText).toContain("Body stays.");
  });

  it("first H1 is the title, later H1s are sections, H2 kind inferred", () => {
    const model = importMarkdown(
      "# The Long Road\n\nOpening line.\n\n# Chapter 1\n\nIt began.\n\n## Scene 2\n\nLater.\n",
      { idFactory: resetIds() },
    );
    expect(model.title).toBe("The Long Road");
    expect(model.titleSource).toBe("heading");
    expect(model.docType).toBe("novel");
    expect(model.sections.map((s) => [s.kind, s.label])).toEqual([
      ["notes", "Front matter"],
      ["chapter", "Chapter 1"],
      ["scene", "Scene 2"],
    ]);
    expectValidModel(model);
  });

  it("setext headings work for title and section", () => {
    const model = importMarkdown(
      "My Poem\n=======\n\n## Stanza 1\n\nroses are red\n",
      { idFactory: resetIds() },
    );
    expect(model.title).toBe("My Poem");
    expect(model.sections[0].kind).toBe("stanza");
    expect(model.docType).toBe("poem");
  });

  it("falls back to the filename title with a warning", () => {
    const model = importMarkdown("No heading here.\n", {
      filename: "my-great_idea.md",
      idFactory: resetIds(),
    });
    expect(model.title).toBe("my great idea");
    expect(model.titleSource).toBe("filename");
    expect(warning(model, "title-from-filename")?.count).toBe(1);
  });
});

describe("importMarkdown: body constructs", () => {
  it("reflows wrapped paragraphs, keeps hard breaks and marks", () => {
    const model = importMarkdown(
      "# T\n\nA **bold** claim wraps\nacross lines with *feeling*.  \nNext line here.\n",
      { idFactory: resetIds() },
    );
    const [section] = sectionsOf(model);
    expect(blockTexts(section)).toEqual([
      "A bold claim wraps across lines with feeling.\nNext line here.",
    ]);
    const runs = section.content[0].content ?? [];
    expect(runs.find((r) => r.text === "bold")?.marks).toEqual([
      { type: "strong" },
    ]);
    expect(runs.find((r) => r.text === "feeling")?.marks).toEqual([
      { type: "em" },
    ]);
    expect(runs.some((r) => r.type === "hard_break")).toBe(true);
  });

  it("flattens links, images, wikilinks, code spans, entities; reports loss", () => {
    const model = importMarkdown(
      [
        "# T",
        "",
        "See [the guide](https://example.com \"Guide\") and [[Home Base|home]],",
        "run `npm test`, fish &amp; chips &#8212; ![a red door](door.png).",
      ].join("\n"),
      { idFactory: resetIds() },
    );
    expect(model.bodyText).toBe(
      "See the guide and home, run npm test, fish & chips — [Image: a red door].",
    );
    expect(warning(model, "link-flattened")?.count).toBe(1);
    expect(warning(model, "wikilink-flattened")?.count).toBe(1);
    expect(warning(model, "image-alt-text")?.count).toBe(1);
  });

  it("linkStyle text-url keeps the destination visible", () => {
    const model = importMarkdown("[site](https://example.com)\n", {
      linkStyle: "text-url",
      idFactory: resetIds(),
    });
    expect(model.bodyText).toBe("site (https://example.com)");
  });

  it("resolves reference links and collects footnotes into Notes", () => {
    const model = importMarkdown(
      [
        "# T",
        "",
        "A claim[^src] and [a link][ref].",
        "",
        "[ref]: https://example.com",
        "[^src]: The archive, page 4.",
      ].join("\n"),
      { idFactory: resetIds() },
    );
    expect(model.bodyText).toContain("A claim[1] and a link.");
    const last = model.sections[model.sections.length - 1];
    expect(last).toMatchObject({ kind: "notes", label: "Footnotes" });
    expect(model.bodyText).toContain("[1] The archive, page 4.");
    expect(warning(model, "footnote-collected")?.count).toBe(1);
    expectValidModel(model);
  });

  it("flattens lists, tasks, blockquotes, tables, code fences", () => {
    const model = importMarkdown(
      [
        "# Plan",
        "",
        "- first",
        "- [x] done thing",
        "  - nested",
        "1. numbered",
        "",
        "> quoted words",
        "> wrap here",
        "",
        "| Name | Role |",
        "| --- | --- |",
        "| Jane | writer |",
        "",
        "```js",
        "const x = **not bold**;",
        "```",
      ].join("\n"),
      { idFactory: resetIds() },
    );
    const texts = blockTexts(sectionsOf(model)[0]);
    expect(texts).toContain("• first");
    expect(texts).toContain("☑ done thing");
    expect(texts).toContain("  • nested");
    expect(texts).toContain("1. numbered");
    expect(texts).toContain("> quoted words wrap here");
    expect(texts).toContain("Name | Role");
    expect(texts).toContain("Jane | writer");
    expect(texts).toContain("const x = **not bold**;");
    expect(warning(model, "list-flattened")?.count).toBe(4);
    expect(warning(model, "table-flattened")?.count).toBe(1);
    expect(warning(model, "code-block-plain")?.count).toBe(1);
    expect(warning(model, "blockquote-flattened")?.count).toBe(1);
    expectValidModel(model);
  });

  it("strips HTML, drops script bodies, keeps the text", () => {
    const model = importMarkdown(
      "# T\n\n<p>Hello <em>there</em>.</p>\n\n<script>alert(1)</script>\n\nAfter.\n",
      { idFactory: resetIds() },
    );
    expect(model.bodyText).toContain("Hello there.");
    expect(model.bodyText).toContain("After.");
    expect(model.bodyText).not.toContain("alert");
    expect(warning(model, "html-dropped")?.count).toBe(1);
  });

  it("unclosed emphasis and snake_case stay literal; strikethrough reported", () => {
    const model = importMarkdown(
      "a *dangling star and snake_case_name and ~~gone~~ text\n",
      { idFactory: resetIds() },
    );
    expect(model.bodyText).toBe(
      "a *dangling star and snake_case_name and gone text",
    );
    expect(warning(model, "strikethrough-plain")?.count).toBe(1);
  });

  it("deep headings clamp to editor levels with a warning", () => {
    const model = importMarkdown("# T\n\n## Chapter 1\n\n###### Tiny\n\nBody.\n", {
      idFactory: resetIds(),
    });
    const chapter = sectionsOf(model)[0];
    expect(chapter.content[0]).toMatchObject({
      type: "heading",
      attrs: { level: 3 },
    });
    expect(warning(model, "heading-depth-clamped")?.count).toBe(1);
  });

  it("VersoPad's own Markdown export keeps lyric lines and marks", () => {
    const model = importMarkdown(
      [
        "# Push and Push",
        "",
        "## [Verse] Verse 1",
        "write **all** day",
        "",
        "[laughter] in the hall",
        "",
        "## [Chorus] Big Singalong",
        "push and push",
      ].join("\n"),
      { idFactory: resetIds() },
    );
    expect(model.docType).toBe("song");
    expect(model.sections.map((s) => [s.kind, s.label])).toEqual([
      ["verse", "Verse 1"],
      ["chorus", "Big Singalong"],
    ]);
    expect(blockTexts(sectionsOf(model)[0])).toEqual([
      "write all day",
      "",
      "[laughter] in the hall",
    ]);
    expectValidModel(model);
  });

  it("preserveLineBreaks keeps foreign lyric lines separate", () => {
    const model = importMarkdown("line one\nline two\n", {
      preserveLineBreaks: true,
      idFactory: resetIds(),
    });
    expect(blockTexts(sectionsOf(model)[0])).toEqual(["line one", "line two"]);
  });
});

describe("importPlainText", () => {
  it("imports VersoPad's own TXT format exactly", () => {
    const model = importPlainText(
      "Push and Push\n\n[Verse 1]\nwrite all day\n\n[laughter] echo\n\n[Hook]\npush push\n",
      { filename: "push.txt", idFactory: resetIds() },
    );
    expect(model.title).toBe("Push and Push");
    expect(model.docType).toBe("song");
    expect(model.sections.map((s) => s.label)).toEqual(["Verse 1", "Hook"]);
    expect(blockTexts(sectionsOf(model)[0])).toEqual([
      "write all day",
      "",
      "[laughter] echo",
    ]);
    expectValidModel(model);
  });

  it("foreign lyric sheets: unbracketed section lines, lines preserved", () => {
    const model = importPlainText(
      "Verse 1\nfirst line here\nsecond line here\n\nChorus\nsing it loud\n",
      { filename: "lyrics.txt", idFactory: resetIds() },
    );
    expect(model.docType).toBe("song");
    expect(model.sections.map((s) => [s.kind, s.label])).toEqual([
      ["verse", "Verse 1"],
      ["chorus", "Chorus"],
    ]);
    expect(blockTexts(sectionsOf(model)[0])).toEqual([
      "first line here",
      "second line here",
    ]);
  });

  it("wrapped prose reflows, hyphenation rejoins, chapters split", () => {
    const model = importPlainText(
      [
        "CHAPTER ONE",
        "",
        "    It was a bright cold day in April, and the clocks were",
        "striking thirteen. Winston Smith, his chin nuzzled into",
        "his breast in an effort to escape the vile wind, slipped",
        "quickly through the glass doors.",
        "",
        "***",
        "",
        "The hallway smelled of boiled cabbage and old rag mats,",
        "and a won-",
        "derful poster watched from the wall above the stairs.",
        "",
        "CHAPTER TWO: Arrival",
        "",
        "Short.",
      ].join("\n"),
      { filename: "novel.txt", idFactory: resetIds() },
    );
    expect(model.docType).toBe("novel");
    expect(model.sections.map((s) => s.label)).toEqual([
      "CHAPTER ONE",
      "CHAPTER TWO: Arrival",
    ]);
    const first = blockTexts(sectionsOf(model)[0]);
    expect(first[0]).toBe(
      "It was a bright cold day in April, and the clocks were striking thirteen. Winston Smith, his chin nuzzled into his breast in an effort to escape the vile wind, slipped quickly through the glass doors.",
    );
    expect(first).toContain("* * *");
    expect(first[first.length - 1]).toContain("wonderful poster");
    expect(warning(model, "hard-wrap-joined")?.count).toBeGreaterThanOrEqual(1);
    expect(warning(model, "scene-break")?.count).toBe(1);
    expectValidModel(model);
  });

  it("scene breaks can become scene sections on request", () => {
    const model = importPlainText("Opening.\n\n***\n\nNext scene.\n", {
      sceneBreaksAsSections: true,
      idFactory: resetIds(),
    });
    expect(model.sections.map((s) => s.kind)).toEqual(["part", "scene"]);
  });

  it("short poetry lines are not reflowed; _emphasis_ becomes em", () => {
    const model = importPlainText(
      "roses are _red_\nviolets are blue\nsugar is sweet\n",
      { filename: "poem.txt", idFactory: resetIds() },
    );
    expect(blockTexts(sectionsOf(model)[0])).toEqual([
      "roses are red",
      "violets are blue",
      "sugar is sweet",
    ]);
    const runs = sectionsOf(model)[0].content[0].content ?? [];
    expect(runs.find((r) => r.text === "red")?.marks).toEqual([
      { type: "em" },
    ]);
    expect(warning(model, "hard-wrap-joined")).toBeUndefined();
  });

  it("caps headings and underlined headings become heading blocks", () => {
    const model = importPlainText(
      "THE BEGINNING\n\nIt started quietly.\n\nA Subtitle\n----------\n\nMore text.\n",
      { filename: "story.txt", idFactory: resetIds() },
    );
    const blocks = sectionsOf(model)[0].content;
    expect(blocks[0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
    expect(blockTexts(sectionsOf(model)[0])).toContain("A Subtitle");
    expect(
      blocks.find((b) => blockTexts({ attrs: sectionsOf(model)[0].attrs, content: [b] })[0] === "A Subtitle"),
    ).toMatchObject({ type: "heading", attrs: { level: 2 } });
  });

  it("ordinary lines starting with structural words stay prose", () => {
    const model = importPlainText(
      "Chapter and verse, she said, were quoted at length in the letter.\n\nVerse was her favorite form of writing, always.\n",
      { filename: "letter.txt", idFactory: resetIds() },
    );
    expect(model.sections).toHaveLength(1);
    expect(model.bodyText).toContain("Chapter and verse, she said");
  });
});

describe("importFountain", () => {
  const script = [
    "Title: The Long Night",
    "Author: Jane",
    "Draft date: 2026-12-28",
    "",
    "# Act One",
    "",
    "INT. STUDIO - NIGHT",
    "",
    "A single lamp burns. [[check the lamp]]",
    "",
    "JANE",
    "(quietly)",
    "Write all day.",
    "",
    "EXT. STREET - DAWN",
    "",
    "Rain. Neon.",
    "",
    "CUT TO:",
    "",
    "/* an old ending, kept */",
    "",
  ].join("\n");

  it("title page, act/scene sections, metadata, element counts", () => {
    const model = importFountain(script, {
      filename: "night.fountain",
      idFactory: resetIds(),
    });
    expect(model.title).toBe("The Long Night");
    expect(model.titleSource).toBe("title-page");
    expect(model.docType).toBe("screenplay");
    expect(model.sections.map((s) => [s.kind, s.label])).toEqual([
      ["act", "Act One"],
      ["scene", "INT. STUDIO - NIGHT"],
      ["scene", "EXT. STREET - DAWN"],
    ]);
    expect(model.frontMatter.author).toBe("Jane");
    expect(model.metadata.screenplay?.titlePage).toHaveLength(3);
    expect(model.fountainElements).toMatchObject({
      scene_heading: 2,
      character: 1,
      dialogue: 1,
      transition: 1,
    });
    expect(warning(model, "fountain-note-kept")?.count).toBe(1);
    expect(warning(model, "fountain-boneyard-kept")?.count).toBe(1);
    expectValidModel(model);
  });

  it("stored body round-trips back to the same screenplay elements", () => {
    const model = importFountain(script, { idFactory: resetIds() });
    const recovered = fromVersoPadDocument({
      title: model.title,
      bodyJson: model.bodyJson,
      bodyText: model.bodyText,
      metadata: model.metadata,
    });
    expect(recovered.titlePage.map((e) => e.key)).toEqual([
      "Title",
      "Author",
      "Draft date",
    ]);
    expect(recovered.elements.map((e) => e.type)).toContain("character");
    expect(
      recovered.elements.find((e) => e.type === "dialogue")?.text,
    ).toBe("Write all day.");
  });

  it("filename title fallback and title-page-only warning", () => {
    const model = importFountain("Title: Only This\n", {
      filename: "only.fountain",
      idFactory: resetIds(),
    });
    expect(model.title).toBe("Only This");
    expect(warning(model, "fountain-no-body")?.count).toBe(1);
    expectValidModel(model);

    const bare = importFountain("INT. ROOM - DAY\n\nEmpty.\n", {
      filename: "bare-room.fountain",
      idFactory: resetIds(),
    });
    expect(bare.title).toBe("bare room");
    expect(bare.titleSource).toBe("filename");
  });
});

describe("importDocument detection and gates", () => {
  it("detects by extension first", () => {
    expect(detectImporterFormat("a.md", "plain")).toBe("markdown");
    expect(detectImporterFormat("a.txt", "# heading")).toBe("txt");
    expect(detectImporterFormat("a.fountain", "plain")).toBe("fountain");
    expect(detectImporterFormat("a.docx", "plain")).toBeNull();
  });

  it("sniffs content when the extension is unknown or absent", () => {
    expect(
      detectImporterFormat("notes", "# Title\n\n[link](https://x.example)\n"),
    ).toBe("markdown");
    expect(
      detectImporterFormat(
        "script",
        "INT. ROOM - DAY\n\nJANE\nHello.\n\nEXT. STREET - NIGHT\n\nRain.\n",
      ),
    ).toBe("fountain");
    expect(detectImporterFormat("notes", "just some words\nmore words\n")).toBe(
      "txt",
    );
  });

  it("importDocument routes and honors a forced format", () => {
    const model = importDocument("song.txt", "# Not a heading\n", {
      format: "markdown",
      idFactory: resetIds(),
    });
    expect(model.format).toBe("markdown");
    expect(model.title).toBe("Not a heading");
  });

  it("rejects binary extensions, empty files, and NUL bytes readably", () => {
    expect(() => importDocument("book.docx", "words")).toThrow(/\.md, \.txt, or \.fountain/);
    expect(() => importDocument("empty.md", "  \n\n")).toThrow(/empty/);
    expect(() => importMarkdown("a\u0000b", {})).toThrow(/binary/);
  });

  it("strips a BOM and normalizes CRLF", () => {
    const model = importMarkdown("\uFEFF# Title\r\n\r\nBody line.\r\n", {
      idFactory: resetIds(),
    });
    expect(model.title).toBe("Title");
    expect(model.bodyText).toBe("Body line.");
  });

  it("deterministic ids from the injected factory, collisions repaired", () => {
    const model = importMarkdown("# T\n\n## Chapter 1\n\nA.\n\n## Chapter 2\n\nB.\n", {
      idFactory: () => "same",
    });
    const idsSeen = model.sections.map((s) => s.id);
    expect(new Set(idsSeen).size).toBe(idsSeen.length);
    expectValidModel(model);
  });

  it("handles a large Markdown file without pathological slowdown", () => {
    const parts: string[] = ["# Big Book", ""];
    for (let chapter = 1; chapter <= 100; chapter++) {
      parts.push(`## Chapter ${chapter}`, "");
      for (let para = 0; para < 50; para++) {
        parts.push(
          `Paragraph ${para} with **bold**, a [link](https://example.com/${para}), and enough ordinary words to wrap onto a second source line for realism.`,
          "",
        );
      }
    }
    const model = importMarkdown(parts.join("\n"), {
      filename: "big.md",
      idFactory: resetIds(),
    });
    expect(model.sections).toHaveLength(100);
    expect(model.stats.blocks).toBe(5000);
    expect(warning(model, "link-flattened")?.count).toBe(5000);
    expectValidModel(model);
  });
});

describe("importers: adversarial edges", () => {
  it("nested emphasis keeps both marks where they belong", () => {
    const model = importMarkdown("*soft **loud** soft* and ***both***\n", {
      idFactory: resetIds(),
    });
    const runs = sectionsOf(model)[0].content[0].content ?? [];
    expect(runs.find((r) => r.text === "loud")?.marks).toEqual([
      { type: "strong" },
      { type: "em" },
    ]);
    expect(runs.find((r) => r.text === "both")?.marks).toEqual([
      { type: "strong" },
      { type: "em" },
    ]);
    expect(model.bodyText).toBe("soft loud soft and both");
  });

  it("escaped pipes stay inside table cells; heading markup flattens to label", () => {
    const model = importMarkdown(
      "## Chapter **One**\n\n| A \\| B | C |\n| --- | --- |\n| 1 | 2 |\n",
      { idFactory: resetIds() },
    );
    expect(model.sections[0].label).toBe("Chapter One");
    expect(model.bodyText).toContain("A | B | C");
  });

  it("front-matter title repeated as H1 is not duplicated as a section", () => {
    const model = importMarkdown(
      "---\ntitle: Same Name\n---\n\n# Same Name\n\nBody.\n",
      { idFactory: resetIds() },
    );
    expect(model.sections).toHaveLength(1);
    expect(model.bodyText).toBe("Body.");
  });

  it("dual dialogue is reported; .spmd detects as Fountain", () => {
    const source =
      "INT. ROOM - DAY\n\nJANE\nTogether now.\n\nKO ^\nTogether now.\n";
    expect(detectImporterFormat("duo.spmd", source)).toBe("fountain");
    const model = importFountain(source, { idFactory: resetIds() });
    expect(warning(model, "fountain-dual-dialogue")?.count).toBe(1);
    expectValidModel(model);
  });

  it("a marker-looking lyric mid-song does not split a section", () => {
    const model = importPlainText(
      "[Verse 1]\n[laughter] then silence\n[applause] fades\n",
      { filename: "song.txt", idFactory: resetIds() },
    );
    expect(model.sections).toHaveLength(1);
    expect(model.bodyText).toContain("[laughter] then silence");
  });
});
