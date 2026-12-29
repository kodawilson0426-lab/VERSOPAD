// Tests for src/export/fdx.ts — FDX (Final Draft XML) generator.
// Round-trip-ish: a small independent XML reader below parses the
// generated document back into paragraphs (type, text runs, alignment,
// page-break flag, scene number, dual-dialogue grouping, script
// notes, title page) and the assertions compare that against the
// Fountain/screenplay elements that went in.
import { describe, expect, it } from "vitest";
import {
  FDX_MIME,
  FDX_PARAGRAPH_TYPES,
  fdxFile,
  fdxFileFromScript,
  fdxParagraphTypeFor,
  generateFdx,
  generateFdxFromDocument,
  generateFdxFromFountain,
} from "../src/export/fdx";
import { parseFountain } from "../src/screenplay/fountain";
import type {
  ScreenplayElement,
  ScreenplayScript,
} from "../src/screenplay/fountain";
import { toVersoPadDocument } from "../src/screenplay/verso";

// --- Minimal XML reader (test-only, independent of the writer) ------

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code: string) =>
      String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}

function parseXml(xml: string): XmlNode {
  const withoutDecl = xml.replace(/^<\?xml[^>]*\?>\n/, "");
  const tokens = withoutDecl.match(/<[^>]+>|[^<]+/g) ?? [];
  const root: XmlNode = { tag: "#root", attrs: {}, children: [], text: "" };
  const stack: XmlNode[] = [root];
  for (const token of tokens) {
    const top = stack[stack.length - 1];
    if (!token.startsWith("<")) {
      top.text += decodeEntities(token);
      continue;
    }
    if (token.startsWith("</")) {
      const closed = stack.pop();
      expect(closed?.tag, `unbalanced close ${token}`).toBe(
        token.slice(2, -1).trim(),
      );
      continue;
    }
    const selfClosing = token.endsWith("/>");
    const inner = token.slice(1, selfClosing ? -2 : -1).trim();
    const spaceAt = inner.indexOf(" ");
    const tag = spaceAt === -1 ? inner : inner.slice(0, spaceAt);
    const attrs: Record<string, string> = {};
    for (const match of inner.matchAll(/([\w-]+)="([^"]*)"/g)) {
      attrs[match[1]] = decodeEntities(match[2]);
    }
    const node: XmlNode = { tag, attrs, children: [], text: "" };
    top.children.push(node);
    if (!selfClosing) stack.push(node);
  }
  expect(stack).toHaveLength(1); // everything closed
  expect(root.children).toHaveLength(1);
  return root.children[0];
}

interface ExtractedParagraph {
  type: string;
  text: string;
  runs: Array<{ text: string; style?: string }>;
  alignment?: string;
  startsNewPage: boolean;
  sceneNumber?: string;
  dual: boolean;
  notes: string[];
}

function paragraphText(node: XmlNode): string {
  return node.children
    .filter((child) => child.tag === "Text")
    .map((child) => child.text)
    .join("");
}

function extractParagraph(node: XmlNode, dual: boolean): ExtractedParagraph {
  const scene = node.children.find((c) => c.tag === "SceneProperties");
  const sceneNumber = scene?.children.find((c) => c.tag === "SceneNumber");
  return {
    type: node.attrs.Type,
    text: paragraphText(node),
    runs: node.children
      .filter((child) => child.tag === "Text")
      .map((child) => ({ text: child.text, style: child.attrs.Style })),
    alignment: node.attrs.Alignment,
    startsNewPage: node.attrs.StartsNewPage === "Yes",
    sceneNumber: sceneNumber?.text,
    dual,
    notes: node.children
      .filter((child) => child.tag === "ScriptNote")
      .flatMap((note) => note.children
        .filter((child) => child.tag === "Paragraph")
        .map(paragraphText)),
  };
}

function extractFromContent(content: XmlNode): ExtractedParagraph[] {
  const out: ExtractedParagraph[] = [];
  for (const child of content.children) {
    expect(child.tag).toBe("Paragraph");
    const dual = child.children.find((c) => c.tag === "DualDialogue");
    if (dual) {
      for (const inner of dual.children) {
        out.push(extractParagraph(inner, true));
      }
    } else {
      out.push(extractParagraph(child, false));
    }
  }
  return out;
}

function extractFdx(xml: string): {
  root: XmlNode;
  paragraphs: ExtractedParagraph[];
  titlePage: ExtractedParagraph[];
} {
  const root = parseXml(xml);
  expect(root.tag).toBe("FinalDraft");
  const content = root.children.find((c) => c.tag === "Content");
  expect(content, "missing <Content>").toBeDefined();
  const titlePageNode = root.children.find((c) => c.tag === "TitlePage");
  const titleContent = titlePageNode?.children.find(
    (c) => c.tag === "Content",
  );
  return {
    root,
    paragraphs: extractFromContent(content!),
    titlePage: titleContent ? extractFromContent(titleContent) : [],
  };
}

function scriptOf(
  elements: ScreenplayElement[],
  titlePage: ScreenplayScript["titlePage"] = [],
): ScreenplayScript {
  return { titlePage, elements };
}

const SAMPLE = `Title: The Long Night
Credit: written by
Author: Jane
Draft date: 2026-12-28
Contact:
   Koda Wilson
   Carson City, Michigan

# Act One
= Our hero cannot sleep.

INT. BEDROOM - NIGHT #1#

Rain [[check weather continuity]] falls. **Hard.**
A clock reads 3:00 AM.

JANE (V.O.)
(whispering)
I *can't* sleep.

CUT TO:

EXT. ROOF - DAWN

> THE CITY SLEEPS <

~sing a line

BRICK
We go now.

STEVE ^
No, we stay.

===

INT. KITCHEN - MORNING

Coffee. Finally.
`;

describe("FDX structure", () => {
  it("emits declaration, FinalDraft root, Content then TitlePage", () => {
    const xml = generateFdxFromFountain(SAMPLE);
    expect(xml.startsWith(
      `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n`,
    )).toBe(true);
    expect(xml.endsWith("</FinalDraft>\n")).toBe(true);
    expect(xml.indexOf("<Content>")).toBeLessThan(xml.indexOf("<TitlePage>"));
    const { root } = extractFdx(xml);
    expect(root.attrs).toEqual({
      DocumentType: "Script",
      Template: "No",
      Version: "1",
    });
    expect(root.children.map((c) => c.tag)).toEqual(["Content", "TitlePage"]);
  });

  it("is deterministic and does not mutate the input script", () => {
    const script = parseFountain(SAMPLE);
    const frozen = JSON.parse(JSON.stringify(script)) as ScreenplayScript;
    Object.freeze(frozen);
    Object.freeze(frozen.elements);
    frozen.elements.forEach((element) => Object.freeze(element));
    Object.freeze(frozen.titlePage);
    const first = generateFdx(frozen);
    expect(generateFdx(frozen)).toBe(first);
    expect(frozen).toEqual(script);
  });

  it("exposes the mapping table and act-section special case", () => {
    expect(FDX_PARAGRAPH_TYPES.scene_heading).toBe("Scene Heading");
    expect(FDX_PARAGRAPH_TYPES.centered).toBe("Action");
    expect(FDX_PARAGRAPH_TYPES.note).toBeNull();
    expect(FDX_PARAGRAPH_TYPES.page_break).toBeNull();
    expect(fdxParagraphTypeFor(
      { type: "section", text: "Act Two", depth: 1 },
    )).toBe("New Act");
    expect(fdxParagraphTypeFor(
      { type: "section", text: "Sequence A", depth: 2 },
    )).toBe("General");
    expect(fdxParagraphTypeFor({ type: "note", text: "x" })).toBeNull();
  });
});

describe("FDX paragraph round trip", () => {
  it("maps every element type to its paragraph, in order", () => {
    const { paragraphs } = extractFdx(generateFdxFromFountain(SAMPLE));
    expect(paragraphs.map((p) => [p.type, p.text])).toEqual([
      ["New Act", "Act One"],
      ["General", "Our hero cannot sleep."],
      ["Scene Heading", "INT. BEDROOM - NIGHT"],
      ["Action", "Rain falls. Hard.\nA clock reads 3:00 AM."],
      ["Character", "JANE (V.O.)"],
      ["Parenthetical", "(whispering)"],
      ["Dialogue", "I can't sleep."],
      ["Transition", "CUT TO:"],
      ["Scene Heading", "EXT. ROOF - DAWN"],
      ["Action", "THE CITY SLEEPS"],
      ["Lyrics", "sing a line"],
      ["Character", "BRICK"],
      ["Dialogue", "We go now."],
      ["Character", "STEVE"],
      ["Dialogue", "No, we stay."],
      ["Scene Heading", "INT. KITCHEN - MORNING"],
      ["Action", "Coffee. Finally."],
    ]);
  });

  it("carries scene number, centered alignment, and page break", () => {
    const { paragraphs } = extractFdx(generateFdxFromFountain(SAMPLE));
    expect(paragraphs[2].sceneNumber).toBe("1");
    expect(paragraphs[8].sceneNumber).toBeUndefined();
    expect(paragraphs[9].alignment).toBe("Center");
    expect(paragraphs[15].startsNewPage).toBe(true);
    expect(paragraphs.filter((p) => p.startsNewPage)).toHaveLength(1);
  });

  it("groups dual dialogue columns inside one DualDialogue wrapper", () => {
    const xml = generateFdxFromFountain(SAMPLE);
    expect(xml).toContain("<DualDialogue>");
    const { paragraphs } = extractFdx(xml);
    expect(paragraphs.map((p) => p.dual)).toEqual([
      false, false, false, false, false, false, false, false, false,
      false, false, true, true, true, true, false, false,
    ]);
  });

  it("exports an orphan dual cue as a normal cue", () => {
    const { paragraphs } = extractFdx(generateFdx(scriptOf([
      { type: "action", text: "Silence." },
      { type: "character", text: "STEVE", dual: true },
      { type: "dialogue", text: "Alone." },
    ])));
    expect(paragraphs.map((p) => [p.type, p.text, p.dual])).toEqual([
      ["Action", "Silence.", false],
      ["Character", "STEVE", false],
      ["Dialogue", "Alone.", false],
    ]);
  });

  it("puts a page break before dual dialogue on the wrapper", () => {
    const xml = generateFdx(scriptOf([
      { type: "page_break", text: "" },
      { type: "character", text: "BRICK" },
      { type: "dialogue", text: "We go now." },
      { type: "character", text: "STEVE", dual: true },
      { type: "dialogue", text: "No, we stay." },
    ]));
    expect(xml).toContain(
      `<Paragraph Type="Character" StartsNewPage="Yes">\n` +
      `      <DualDialogue>`,
    );
    const { paragraphs } = extractFdx(xml);
    expect(paragraphs.every((p) => p.dual && !p.startsNewPage)).toBe(true);
  });

  it("keeps multi-line action and dialogue in single paragraphs", () => {
    const { paragraphs } = extractFdx(generateFdx(scriptOf([
      { type: "action", text: "Line one.\nLine two." },
      { type: "character", text: "JANE" },
      { type: "dialogue", text: "First.\nSecond." },
    ])));
    expect(paragraphs.map((p) => p.text)).toEqual([
      "Line one.\nLine two.",
      "JANE",
      "First.\nSecond.",
    ]);
  });

  it("preserves unknown element types as Action instead of dropping", () => {
    const weird = {
      type: "shot",
      text: "CLOSE ON the key.",
    } as unknown as ScreenplayElement;
    const { paragraphs } = extractFdx(generateFdx(scriptOf([weird])));
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0].type).toBe("Action");
    expect(paragraphs[0].text).toBe("CLOSE ON the key.");
  });

  it("can omit outline material for a production copy", () => {
    const { paragraphs } = extractFdx(
      generateFdxFromFountain(SAMPLE, { includeOutline: false }),
    );
    expect(paragraphs.some((p) => p.type === "New Act")).toBe(false);
    expect(paragraphs.some((p) => p.type === "General")).toBe(false);
    expect(paragraphs[0].type).toBe("Scene Heading");
  });
});

describe("FDX title page", () => {
  it("renders entries in order with alignment and blank separators", () => {
    const { titlePage } = extractFdx(generateFdxFromFountain(SAMPLE));
    expect(titlePage.map((p) => [p.type, p.text, p.alignment])).toEqual([
      ["Title", "The Long Night", "Center"],
      ["Title", "", undefined],
      ["Title", "written by", "Center"],
      ["Title", "", undefined],
      ["Title", "Jane", "Center"],
      ["Title", "", undefined],
      ["Title", "2026-12-28", "Left"],
      ["Title", "", undefined],
      ["Title", "Koda Wilson", "Left"],
      ["Title", "Carson City, Michigan", "Left"],
    ]);
    // The title line itself prints underlined.
    expect(titlePage[0].runs).toEqual([
      { text: "The Long Night", style: "Underline" },
    ]);
  });

  it("omits TitlePage with no entries or when disabled", () => {
    const bare = generateFdx(scriptOf([{ type: "action", text: "Hi." }]));
    expect(bare).not.toContain("<TitlePage>");
    const disabled = generateFdxFromFountain(SAMPLE, { titlePage: false });
    expect(disabled).not.toContain("<TitlePage>");
    expect(extractFdx(disabled).paragraphs.length).toBeGreaterThan(0);
  });

  it("applies title/author overrides without duplicating entries", () => {
    const script = scriptOf(
      [{ type: "action", text: "Hi." }],
      [
        { key: "Contact", value: "someone@example.com" },
        { key: "Written by", value: "Old Name" },
        { key: "Author", value: "Also Old" },
      ],
    );
    const { titlePage } = extractFdx(generateFdx(script, {
      title: "New Title",
      author: "Jane",
    }));
    const texts = titlePage.map((p) => p.text);
    expect(texts).toEqual([
      "New Title", "", "someone@example.com", "", "Jane",
    ]);
  });

  it("keeps unknown keys labelled and empty known keys visible", () => {
    const { titlePage } = extractFdx(generateFdx(scriptOf([], [
      { key: "Logline", value: "A hero cannot sleep." },
      { key: "Contact", value: "" },
    ])));
    expect(titlePage.map((p) => p.text)).toEqual([
      "Logline: A hero cannot sleep.",
      "",
      "Contact:",
    ]);
  });
});

describe("FDX escaping and inline emphasis", () => {
  it("escapes XML specials and round-trips them exactly", () => {
    const tricky = `Fish & chips <tag> "quoted" 'apos' ]]> 5 > 3`;
    const xml = generateFdx(scriptOf([
      { type: "scene_heading", text: "INT. A & B - DAY", sceneNumber: `1 & "A"` },
      { type: "action", text: tricky },
    ]));
    expect(xml).toContain("Fish &amp; chips &lt;tag&gt;");
    expect(xml).not.toContain("<tag>");
    const { paragraphs } = extractFdx(xml);
    expect(paragraphs[0].sceneNumber).toBe(`1 & "A"`);
    expect(paragraphs[1].text).toBe(tricky);
  });

  it("strips XML-forbidden controls, keeps Unicode, fixes surrogates", () => {
    const { paragraphs } = extractFdx(generateFdx(scriptOf([
      { type: "action", text: "café — 日本語 🎬\u0001\u0007 end\uD800" },
    ])));
    expect(paragraphs[0].text).toBe("café — 日本語 🎬 end\uFFFD");
  });

  it("preserves leading/trailing spaces in element text", () => {
    const { paragraphs } = extractFdx(generateFdx(scriptOf([
      { type: "action", text: "  indented  " },
    ])));
    expect(paragraphs[0].text).toBe("  indented  ");
  });

  it("turns Fountain emphasis into Style runs", () => {
    const { paragraphs } = extractFdx(generateFdx(scriptOf([
      {
        type: "action",
        text: "plain **bold** *italic* ***both*** _under_ **_bold under_**",
      },
    ])));
    expect(paragraphs[0].text).toBe(
      "plain bold italic both under bold under",
    );
    expect(paragraphs[0].runs).toEqual([
      { text: "plain ", style: undefined },
      { text: "bold", style: "Bold" },
      { text: " ", style: undefined },
      { text: "italic", style: "Italic" },
      { text: " ", style: undefined },
      { text: "both", style: "Bold+Italic" },
      { text: " ", style: undefined },
      { text: "under", style: "Underline" },
      { text: " ", style: undefined },
      { text: "bold under", style: "Bold+Underline" },
    ]);
  });

  it("leaves unclosed, spaced, escaped, and snake_case markers literal", () => {
    const cases = [
      "an *unclosed span",
      "2 * 3 * 4 = 24",
      "\\*not italic\\*",
      "the snake_case_name stays",
      "a _under_score_ word",
    ];
    const { paragraphs } = extractFdx(generateFdx(scriptOf(
      cases.map((text) => ({ type: "action" as const, text })),
    )));
    expect(paragraphs.map((p) => p.text)).toEqual([
      "an *unclosed span",
      "2 * 3 * 4 = 24",
      "*not italic*",
      "the snake_case_name stays",
      "a under_score word",
    ]);
    expect(paragraphs[4].runs).toContainEqual(
      { text: "under_score", style: "Underline" },
    );
    for (const index of [0, 1, 2, 3]) {
      expect(paragraphs[index].runs.every((r) => r.style === undefined))
        .toBe(true);
    }
  });
});

describe("FDX notes, boneyard, and page breaks", () => {
  const withWriterMaterial = scriptOf([
    { type: "action", text: "Rain [[check continuity]] falls." },
    { type: "note", text: "standalone note" },
    { type: "boneyard", text: "cut scene" },
    { type: "action", text: "Sun /*old draft*/ rises." },
  ]);

  it("omits notes and boneyard by default", () => {
    const xml = generateFdx(withWriterMaterial);
    expect(xml).not.toContain("check continuity");
    expect(xml).not.toContain("standalone note");
    expect(xml).not.toContain("cut scene");
    expect(xml).not.toContain("old draft");
    const { paragraphs } = extractFdx(xml);
    expect(paragraphs.map((p) => p.text)).toEqual([
      "Rain falls.",
      "Sun rises.",
    ]);
  });

  it("preserves notes as ScriptNotes when opted in", () => {
    const { paragraphs } = extractFdx(
      generateFdx(withWriterMaterial, { includeNotes: true }),
    );
    expect(paragraphs[0].text).toBe("Rain falls.");
    expect(paragraphs[0].notes).toEqual([
      "check continuity",
      "standalone note",
    ]);
    expect(paragraphs[1].notes).toEqual([]);
  });

  it("preserves boneyard as General paragraphs when opted in", () => {
    const { paragraphs } = extractFdx(
      generateFdx(withWriterMaterial, { includeBoneyard: true }),
    );
    expect(paragraphs.map((p) => [p.type, p.text])).toEqual([
      ["Action", "Rain falls."],
      ["General", "cut scene"],
      ["Action", "Sun rises."],
      ["General", "old draft"],
    ]);
  });

  it("anchors a leading note to the first paragraph", () => {
    const { paragraphs } = extractFdx(generateFdx(scriptOf([
      { type: "note", text: "before anything" },
      { type: "action", text: "Opening." },
    ]), { includeNotes: true }));
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0].notes).toEqual(["before anything"]);
  });

  it("handles empty scripts and leading/trailing/repeated breaks", () => {
    const empty = extractFdx(generateFdx(scriptOf([]))).paragraphs;
    expect(empty.map((p) => [p.type, p.text, p.startsNewPage])).toEqual([
      ["Action", "", false],
    ]);

    const breaks = extractFdx(generateFdx(scriptOf([
      { type: "page_break", text: "" },
      { type: "page_break", text: "" },
      { type: "action", text: "Page two." },
      { type: "page_break", text: "" },
    ]))).paragraphs;
    expect(breaks.map((p) => [p.text, p.startsNewPage])).toEqual([
      ["Page two.", true],
      ["", true],
    ]);
  });
});

describe("FDX file helpers", () => {
  it("builds an ExportFile from a script with title-page filename", () => {
    const file = fdxFileFromScript(parseFountain(SAMPLE));
    expect(file.mimeType).toBe(FDX_MIME);
    expect(file.filename).toBe("The-Long-Night.fdx");
    const xml = new TextDecoder().decode(file.bytes);
    expect(extractFdx(xml).paragraphs[2].text).toBe("INT. BEDROOM - NIGHT");
  });

  it("exports a stored screenplay document, title page included", () => {
    const doc = toVersoPadDocument(parseFountain(SAMPLE));
    const file = fdxFile(doc);
    expect(file.filename).toBe("The-Long-Night.fdx");
    const { paragraphs, titlePage } = extractFdx(
      new TextDecoder().decode(file.bytes),
    );
    expect(paragraphs.some((p) => p.type === "Character" && p.text === "JANE (V.O.)"))
      .toBe(true);
    expect(titlePage.map((p) => p.text)).toContain("The Long Night");
    expect(generateFdxFromDocument(doc)).toBe(
      new TextDecoder().decode(file.bytes),
    );
  });

  it("falls back to the document title for filename and title page", () => {
    const file = fdxFile({
      title: "My Script!",
      bodyJson: "",
      bodyText: "INT. ROOM - DAY\n\nA desk.",
      docType: "screenplay",
      metadata: {},
    });
    expect(file.filename).toBe("My-Script.fdx");
    const { paragraphs, titlePage } = extractFdx(
      new TextDecoder().decode(file.bytes),
    );
    expect(paragraphs[0].text).toBe("INT. ROOM - DAY");
    expect(titlePage.map((p) => p.text)).toContain("My Script!");
  });
});
