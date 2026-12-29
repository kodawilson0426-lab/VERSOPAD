// Tests for src/screenplay (M5 / stream S4): Fountain parse/generate
// round-trip, typing detection, scene/character extraction, and the
// VersoPad section/bodyJson mapping.
import { describe, expect, it } from "vitest";
import {
  classifyLine,
  cycleElementType,
  estimatePages,
  extractCharacters,
  extractInlineNotes,
  extractScenes,
  formattedLineCount,
  generateFountain,
  isActSection,
  paginateScreenplay,
  paginateScript,
  parseFountain,
  scriptTitle,
  suggestNextElement,
} from "../src/screenplay/fountain";
import type {
  ScreenplayElement,
  ScreenplayScript,
} from "../src/screenplay/fountain";
import {
  fromVersoPadDocument as fromDoc,
  toVersoPadDocument as toDoc,
} from "../src/screenplay/verso";
import { SCREENPLAY_ELEMENT_CLASS } from "../src/screenplay/format";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  buildBeatCards,
  formatPageLength,
  moveBeatCard,
  reorderBeatCards,
  reorderScenes,
} from "../src/screenplay/beatboard";
import {
  clearRevisionTags,
  filterByRevision,
  highlightRevision,
  nextRevisionColor,
  parseRevisionLayer,
  revisionClassName,
  revisionColorForDraft,
  revisionLabelForDraft,
  revisionSummary,
  serializeRevisionLayer,
  tagRevision,
} from "../src/screenplay/revisions";
import {
  applySuggestion,
  buildSmartTypeIndex,
  suggestForLine,
  suggestSmartType,
} from "../src/screenplay/smarttype";
import {
  BeatBoard,
  CharacterList,
  RevisionLegend,
  SceneList,
} from "../src/screenplay/Panels";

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

Rain hammers the window. [[check weather continuity]]
A clock reads 3:00 AM.

JANE
(whispering)
I write all day.
Every day.

JANE (V.O.)
~Push and push, push and push~

MOTHER (O.S.) ^
Jane? Are you awake?

CUT TO:

EXT. PORCH - DAWN

> THE END <

FADE OUT.
`;

describe("parseFountain", () => {
  it("parses the title page with continuation lines", () => {
    const script = parseFountain(SAMPLE);
    expect(scriptTitle(script)).toBe("The Long Night");
    expect(script.titlePage).toContainEqual({ key: "Author", value: "Jane" });
    expect(script.titlePage).toContainEqual({
      key: "Contact",
      value: "Koda Wilson\nCarson City, Michigan",
    });
  });

  it("parses every element type in the sample", () => {
    const script = parseFountain(SAMPLE);
    const types = script.elements.map((e) => e.type);
    expect(types).toEqual([
      "section",
      "synopsis",
      "scene_heading",
      "action",
      "character",
      "parenthetical",
      "dialogue",
      "character",
      "lyrics",
      "character",
      "dialogue",
      "transition",
      "scene_heading",
      "centered",
      "transition",
    ]);
    const scene = script.elements[2];
    expect(scene.text).toBe("INT. BEDROOM - NIGHT");
    expect(scene.sceneNumber).toBe("1");
    const vo = script.elements[7];
    expect(vo).toMatchObject({ text: "JANE", extension: "(V.O.)" });
    const dual = script.elements[9];
    expect(dual).toMatchObject({ text: "MOTHER", extension: "(O.S.)", dual: true });
    // Multi-line dialogue and action merge into one element each.
    expect(script.elements[6].text).toBe("I write all day.\nEvery day.");
    expect(script.elements[3].text).toContain("\nA clock reads");
    expect(extractInlineNotes(script.elements[3].text)).toEqual([
      "check weather continuity",
    ]);
  });

  it("handles forced elements, notes, boneyard, and page breaks", () => {
    const script = parseFountain(
      [
        ".A ROOFTOP SOMEWHERE",
        "",
        "!SILENCE",
        "fills the room.",
        "",
        "@McClane",
        "Yippee.",
        "",
        "> Smash cut to the past",
        "",
        "[[a standalone note]]",
        "",
        "/* cut scene",
        "spanning lines */",
        "",
        "===",
        "",
        "INT. HALL - DAY",
      ].join("\n"),
    );
    expect(script.elements.map((e) => e.type)).toEqual([
      "scene_heading",
      "action",
      "character",
      "dialogue",
      "transition",
      "note",
      "boneyard",
      "page_break",
      "scene_heading",
    ]);
    expect(script.elements[0].text).toBe("A ROOFTOP SOMEWHERE");
    expect(script.elements[1].text).toBe("SILENCE\nfills the room.");
    expect(script.elements[2].text).toBe("McClane");
    expect(script.elements[5].text).toBe("a standalone note");
    expect(script.elements[6].text).toBe("cut scene\nspanning lines");
  });

  it("does not swallow action that merely looks uppercase", () => {
    const script = parseFountain(
      "INT. ROOM - DAY\n\nTHE DOOR SLAMS SHUT.\n\nNobody moves.\n",
    );
    expect(script.elements.map((e) => e.type)).toEqual([
      "scene_heading",
      "action",
      "action",
    ]);
  });

  it("treats a leading FADE IN: as transition, not a title page", () => {
    const script = parseFountain("FADE IN:\n\nINT. ROOM - DAY\n");
    expect(script.titlePage).toEqual([]);
    expect(script.elements[0]).toMatchObject({ type: "transition", text: "FADE IN:" });
  });

  it("keeps dialogue-block notes from ending the block", () => {
    const script = parseFountain(
      "JANE\nFirst line.\n[[beat]]\nSecond line.\n",
    );
    expect(script.elements.map((e) => e.type)).toEqual([
      "character",
      "dialogue",
      "note",
      "dialogue",
    ]);
  });

  it("parses EST. and INT./EXT. headings and section depth", () => {
    const script = parseFountain(
      "## Sequence A\n\nEST. CITY SKYLINE - DUSK\n\nINT./EXT. CAR - MOVING - DAY\n",
    );
    expect(script.elements[0]).toMatchObject({ type: "section", depth: 2 });
    expect(script.elements[1].type).toBe("scene_heading");
    expect(script.elements[2].type).toBe("scene_heading");
  });

  it("is empty-safe", () => {
    expect(parseFountain("")).toEqual({ titlePage: [], elements: [] });
    expect(parseFountain("\n\n\n")).toEqual({ titlePage: [], elements: [] });
    expect(generateFountain({ titlePage: [], elements: [] })).toBe("");
  });
});

describe("Fountain round-trip", () => {
  it("parse -> generate -> parse is element-stable on the sample", () => {
    const first = parseFountain(SAMPLE);
    const generated = generateFountain(first);
    const second = parseFountain(generated);
    // `forced` is informational and may normalize away; everything else
    // must survive exactly.
    const strip = (script: ScreenplayScript) => ({
      titlePage: script.titlePage,
      elements: script.elements.map(({ forced: _forced, ...rest }) => rest),
    });
    expect(strip(second)).toEqual(strip(first));
    // Generation is a fixed point.
    expect(generateFountain(second)).toBe(generated);
  });

  it("generates canonical Fountain for a hand-built script", () => {
    const script: ScreenplayScript = {
      titlePage: [{ key: "Title", value: "Test" }],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY", sceneNumber: "2A" },
        { type: "action", text: "SILENCE" },
        { type: "character", text: "McClane" },
        { type: "dialogue", text: "Hello." },
        { type: "transition", text: "Smash cut to the past" },
        { type: "scene_heading", text: "A ROOFTOP SOMEWHERE" },
        { type: "centered", text: "THE END" },
        { type: "lyrics", text: "la la\nla la" },
        { type: "note", text: "fix this" },
        { type: "page_break", text: "" },
      ],
    };
    const text = generateFountain(script);
    expect(text).toContain("INT. ROOM - DAY #2A#");
    expect(text).toContain("@McClane"); // mixed case needs forcing
    expect(text).toContain("> Smash cut to the past");
    expect(text).toContain(".A ROOFTOP SOMEWHERE");
    expect(text).toContain("> THE END <");
    expect(text).toContain("~la la\n~la la");
    expect(text).toContain("[[fix this]]");
    expect(text).toContain("\n===\n");
    const reparsed = parseFountain(text);
    expect(reparsed.elements.map((e) => e.type)).toEqual(
      script.elements.map((e) => e.type),
    );
    expect(reparsed.elements.map((e) => e.text)).toEqual(
      script.elements.map((e) => e.text),
    );
  });

  it("forces action that would be misread as another element", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "INT. NOT A SCENE - REALLY" },
        { type: "action", text: "#not a section" },
      ],
    };
    const text = generateFountain(script);
    expect(text).toContain("!INT. NOT A SCENE - REALLY");
    const reparsed = parseFountain(text);
    expect(reparsed.elements.map((e) => e.type)).toEqual(["action", "action"]);
    expect(reparsed.elements[0].text).toBe("INT. NOT A SCENE - REALLY");
  });
});

describe("classifyLine (typing detection)", () => {
  it("detects scene headings, transitions, and forced markers", () => {
    expect(classifyLine("INT. KITCHEN - DAY").type).toBe("scene_heading");
    expect(classifyLine("EXT. FIELD - NIGHT").type).toBe("scene_heading");
    expect(classifyLine("CUT TO:").type).toBe("transition");
    expect(classifyLine("> THE END <").type).toBe("centered");
    expect(classifyLine("~singing").type).toBe("lyrics");
    expect(classifyLine("[[note]]").type).toBe("note");
    expect(classifyLine("# Act Two").type).toBe("section");
    expect(classifyLine("= synopsis").type).toBe("synopsis");
    expect(classifyLine("===").type).toBe("page_break");
    expect(classifyLine("@McClane").type).toBe("character");
    expect(classifyLine("!BANG").type).toBe("action");
    expect(classifyLine("   ").type).toBe("blank");
  });

  it("uses context: dialogue block, known characters, blank neighbours", () => {
    expect(
      classifyLine("(beat)", { previousType: "character" }).type,
    ).toBe("parenthetical");
    expect(
      classifyLine("Hello there.", { previousType: "character" }).type,
    ).toBe("dialogue");
    // Uppercase inside a dialogue block is shouted dialogue, not a cue.
    expect(
      classifyLine("GET OUT!", { inDialogue: true }).type,
    ).toBe("dialogue");
    const known = classifyLine("JANE", {
      previousBlank: true,
      knownCharacters: ["JANE"],
    });
    expect(known).toMatchObject({ type: "character", confidence: "high" });
    const unknown = classifyLine("STRANGER", { previousBlank: true });
    expect(unknown).toMatchObject({ type: "character", confidence: "medium" });
    // Uppercase with a blank after it is action, not a cue.
    expect(
      classifyLine("SILENCE", { previousBlank: true, nextBlank: true }).type,
    ).toBe("action");
    // No blank before it: still action (block rule).
    expect(
      classifyLine("JANE", { previousBlank: false, previousType: "action" }).type,
    ).toBe("action");
    expect(classifyLine("Just some action.").type).toBe("action");
  });

  it("suggests and cycles element types for the typing surface", () => {
    expect(suggestNextElement("character")).toBe("dialogue");
    expect(suggestNextElement("parenthetical")).toBe("dialogue");
    expect(suggestNextElement("transition")).toBe("scene_heading");
    expect(suggestNextElement("scene_heading")).toBe("action");
    expect(suggestNextElement(null)).toBe("action");
    expect(cycleElementType("action")).toBe("character");
    expect(cycleElementType("action", -1)).toBe("scene_heading");
    expect(cycleElementType("section")).toBe("scene_heading");
  });
});

describe("scene and character extraction", () => {
  it("extracts scenes with heading parts and page estimates", () => {
    const scenes = extractScenes(parseFountain(SAMPLE));
    expect(scenes).toHaveLength(2);
    expect(scenes[0]).toMatchObject({
      index: 1,
      number: "1",
      heading: "INT. BEDROOM - NIGHT",
      interiorExterior: "INT",
      location: "BEDROOM",
      timeOfDay: "NIGHT",
      pageEstimate: 1,
      characters: ["JANE", "MOTHER"],
    });
    expect(scenes[0].lengthPages).toBeGreaterThanOrEqual(0.125);
    expect(scenes[1]).toMatchObject({
      index: 2,
      number: "2",
      interiorExterior: "EXT",
      location: "PORCH",
      timeOfDay: "DAWN",
    });
    expect(scenes[1].pageEstimate).toBeGreaterThanOrEqual(1);
  });

  it("extracts characters with dialogue counts, sorted by words", () => {
    const characters = extractCharacters(parseFountain(SAMPLE));
    const jane = characters.find((c) => c.name === "JANE");
    expect(jane).toMatchObject({
      cues: 2,
      dialogueBlocks: 1,
      dialogueLines: 2,
      extensions: ["(V.O.)"],
      firstScene: 1,
      scenes: [1],
    });
    expect(jane!.dialogueWords).toBe(6);
    const mother = characters.find((c) => c.name === "MOTHER");
    expect(mother).toMatchObject({ cues: 1, dialogueBlocks: 1, dialogueWords: 4 });
    expect(characters[0].name).toBe("JANE");
  });

  it("estimates pages in eighths and grows with length", () => {
    const short = parseFountain("INT. ROOM - DAY\n\nA beat.\n");
    expect(estimatePages(short.elements)).toBe(0.125);
    const longAction = Array.from({ length: 120 }, (_, i) => `Action line ${i}.`).join("\n\n");
    const long = parseFountain(`INT. ROOM - DAY\n\n${longAction}\n`);
    expect(estimatePages(long.elements)).toBeGreaterThan(2);
    expect(estimatePages([])).toBe(0);
  });
});

describe("VersoPad document mapping", () => {
  it("maps scenes/acts to v3 sections with bodyJson + bodyText", () => {
    const doc = toDoc(parseFountain(SAMPLE), { idFactory: () => "fixed-id" });
    expect(doc.docType).toBe("screenplay");
    expect(doc.title).toBe("The Long Night");
    expect(doc.sections.map((s) => s.kind)).toEqual(["act", "scene", "scene"]);
    expect(doc.sections[1].label).toBe("INT. BEDROOM - NIGHT");
    const body = JSON.parse(doc.bodyJson) as {
      type: string;
      content: Array<{ type: string; attrs: Record<string, string> }>;
    };
    expect(body.type).toBe("doc");
    expect(body.content[1].attrs).toMatchObject({
      kind: "scene",
      label: "INT. BEDROOM - NIGHT",
    });
    // bodyText: Fountain lines, sections blank-separated, labels excluded
    // (the heading line itself is content, the label is not duplicated).
    expect(doc.bodyText).toContain("INT. BEDROOM - NIGHT #1#");
    expect(doc.bodyText).toContain("# Act One");
    expect(doc.metadata.screenplay?.titlePage).toContainEqual({
      key: "Author",
      value: "Jane",
    });
  });

  it("round-trips script -> document -> script", () => {
    const original = parseFountain(SAMPLE);
    const doc = toDoc(original);
    const restored = fromDoc(doc);
    const strip = (script: ScreenplayScript) =>
      script.elements.map(({ forced: _forced, ...rest }) => rest);
    expect(strip(restored)).toEqual(strip(original));
    expect(restored.titlePage).toEqual(original.titlePage);
  });

  it("restores a scene heading from the label if the line was edited away", () => {
    const doc = toDoc(parseFountain("INT. ROOM - DAY\n\nA beat.\n"));
    const body = JSON.parse(doc.bodyJson) as {
      content: Array<{ content: unknown[] }>;
    };
    body.content[0].content = [
      { type: "paragraph", content: [{ type: "text", text: "A beat." }] },
    ];
    const restored = fromDoc({ ...doc, bodyJson: JSON.stringify(body) });
    expect(restored.elements.map((e) => e.type)).toEqual(["scene_heading", "action"]);
    expect(restored.elements[0].text).toBe("INT. ROOM - DAY");
  });

  it("falls back to bodyText on corrupt bodyJson and never throws", () => {
    const restored = fromDoc({
      title: "Fallback",
      bodyJson: "{not json",
      bodyText: "INT. ROOM - DAY\n\nA beat.",
    });
    expect(restored.elements.map((e) => e.type)).toEqual(["scene_heading", "action"]);
    expect(scriptTitle(restored)).toBe("Fallback");
    expect(fromDoc({}).elements).toEqual([]);
  });

  it("front matter before the first scene becomes a notes section", () => {
    const doc = toDoc(parseFountain("FADE IN:\n\nINT. ROOM - DAY\n\nA beat.\n"));
    expect(doc.sections.map((s) => s.kind)).toEqual(["notes", "scene"]);
    expect(doc.sections[0].label).toBe("Front matter");
  });
});

describe("formatting class names", () => {
  it("covers every element type with the vp-screenplay prefix", () => {
    for (const classes of Object.values(SCREENPLAY_ELEMENT_CLASS)) {
      expect(classes).toContain("vp-screenplay__element");
      expect(classes).toContain("vp-screenplay__element--");
    }
    expect(SCREENPLAY_ELEMENT_CLASS.scene_heading).toContain("--scene-heading");
    expect(SCREENPLAY_ELEMENT_CLASS.dialogue).toContain("--dialogue");
  });
});

// ---------------------------------------------------------------------------
// Phase 2: beat board, revision colors, SmartType, panels
// ---------------------------------------------------------------------------

const BEATS = `FADE IN:

# Act One

INT. BEDROOM - NIGHT
= Jane cannot sleep.

Rain hammers the window.

JANE
I write all day.

EXT. PORCH - DAWN

Jane steps out with coffee.

MOTHER
You never slept, did you?

# Act Two

INT. KITCHEN - MORNING

MOTHER
Sit. Eat.

JANE
I have to write.
`;

describe("beat board data", () => {
  it("builds cards with heading parts, length, description, act", () => {
    const cards = buildBeatCards(parseFountain(BEATS));
    expect(cards).toHaveLength(3);
    expect(cards[0]).toMatchObject({
      id: "scene-1",
      sceneIndex: 1,
      number: "1",
      heading: "INT. BEDROOM - NIGHT",
      interiorExterior: "INT",
      location: "BEDROOM",
      timeOfDay: "NIGHT",
      description: "Jane cannot sleep.",
      descriptionSource: "synopsis",
      actLabel: "Act One",
      characters: ["JANE"],
    });
    expect(cards[0].lengthLabel).toBe(formatPageLength(cards[0].lengthPages));
    // No synopsis: first action line becomes the description.
    expect(cards[1]).toMatchObject({
      location: "PORCH",
      timeOfDay: "DAWN",
      description: "Jane steps out with coffee.",
      descriptionSource: "action",
      actLabel: "Act One",
      characters: ["MOTHER"],
    });
    expect(cards[2].actLabel).toBe("Act Two");
    expect(cards[2].characters).toEqual(["MOTHER", "JANE"]);
    expect(buildBeatCards(parseFountain(""))).toEqual([]);
  });

  it("formats page lengths in industry eighths", () => {
    expect(formatPageLength(0)).toBe("0 pp.");
    expect(formatPageLength(0.125)).toBe("1/8 p.");
    expect(formatPageLength(0.5)).toBe("1/2 p.");
    expect(formatPageLength(1)).toBe("1 p.");
    expect(formatPageLength(1.375)).toBe("1 3/8 pp.");
    expect(formatPageLength(2.5)).toBe("2 1/2 pp.");
    expect(formatPageLength(3)).toBe("3 pp.");
  });

  it("moves and reorders cards without mutating the input", () => {
    const cards = buildBeatCards(parseFountain(BEATS));
    const moved = moveBeatCard(cards, 2, 0);
    expect(moved.map((c) => c.sceneIndex)).toEqual([3, 1, 2]);
    expect(cards.map((c) => c.sceneIndex)).toEqual([1, 2, 3]);
    expect(moveBeatCard(cards, 0, 99).map((c) => c.sceneIndex)).toEqual([2, 3, 1]);
    expect(moveBeatCard(cards, -1, 0).map((c) => c.sceneIndex)).toEqual([1, 2, 3]);
    expect(reorderBeatCards(cards, [2, 3, 1]).map((c) => c.sceneIndex)).toEqual([2, 3, 1]);
    // Not a permutation: unchanged copy, nothing dropped or duplicated.
    expect(reorderBeatCards(cards, [1, 1, 2]).map((c) => c.sceneIndex)).toEqual([1, 2, 3]);
    expect(reorderBeatCards(cards, [1, 2]).map((c) => c.sceneIndex)).toEqual([1, 2, 3]);
  });

  it("reorderScenes moves scene blocks; act headings stay with what follows", () => {
    const script = parseFountain(BEATS);
    const reordered = reorderScenes(script, [2, 1, 3]);
    const headings = reordered.elements
      .filter((e) => e.type === "scene_heading")
      .map((e) => e.text);
    expect(headings).toEqual([
      "EXT. PORCH - DAWN",
      "INT. BEDROOM - NIGHT",
      "INT. KITCHEN - MORNING",
    ]);
    // Front matter (FADE IN:) and Act One stay at the front; Act Two
    // still directly introduces the kitchen scene.
    expect(reordered.elements[0]).toMatchObject({ type: "transition", text: "FADE IN:" });
    const actTwo = reordered.elements.findIndex(
      (e) => e.type === "section" && e.text === "Act Two",
    );
    expect(reordered.elements[actTwo + 1].text).toBe("INT. KITCHEN - MORNING");
    // Moving scene 3 first carries its act heading with it.
    const kitchenFirst = reorderScenes(script, [3, 1, 2]);
    const firstSection = kitchenFirst.elements.findIndex((e) => e.type === "section");
    expect(kitchenFirst.elements[firstSection].text).toBe("Act One");
    const actTwoFirst = kitchenFirst.elements.findIndex(
      (e) => e.type === "section" && e.text === "Act Two",
    );
    expect(kitchenFirst.elements[actTwoFirst + 1].text).toBe("INT. KITCHEN - MORNING");
    // Round-trips through Fountain; input untouched; bad order is a no-op.
    expect(parseFountain(generateFountain(reordered)).elements).toHaveLength(
      reordered.elements.length,
    );
    expect(script.elements[2].text).toBe("INT. BEDROOM - NIGHT");
    expect(reorderScenes(script, [1, 3]).elements).toEqual(script.elements);
  });
});

describe("revision color layer", () => {
  it("follows the industry draft-color cycle", () => {
    expect(revisionColorForDraft(0)).toBe("white");
    expect(revisionColorForDraft(1)).toBe("blue");
    expect(revisionColorForDraft(2)).toBe("pink");
    expect(revisionColorForDraft(9)).toBe("tan");
    expect(revisionColorForDraft(10)).toBe("blue"); // double blue, never white
    expect(revisionLabelForDraft(0)).toBe("White");
    expect(revisionLabelForDraft(10)).toBe("Double Blue");
    expect(revisionLabelForDraft(20)).toBe("Triple Pink");
    expect(nextRevisionColor("white")).toBe("blue");
    expect(nextRevisionColor("tan")).toBe("blue");
  });

  it("tags immutably, filters, highlights, and summarizes", () => {
    const script = parseFountain(BEATS);
    const empty = new Map();
    const layer = tagRevision(
      tagRevision(empty, [3, 4], "blue", { draft: 1 }),
      [8],
      "pink",
      { draft: 2, note: "new beat" },
    );
    expect(empty.size).toBe(0);
    expect(layer.get(3)).toEqual({ color: "blue", draft: 1 });
    expect(tagRevision(layer, [-1, 1.5], "green").size).toBe(3);

    const blue = filterByRevision(script.elements, layer, ["blue"]);
    expect(blue.map((item) => item.elementIndex)).toEqual([3, 4]);
    expect(filterByRevision(script.elements, layer, "tagged")).toHaveLength(3);
    expect(filterByRevision(script.elements, layer, "untagged")).toHaveLength(
      script.elements.length - 3,
    );
    expect(filterByRevision(script.elements, layer, "all")).toHaveLength(
      script.elements.length,
    );

    const highlighted = highlightRevision(script.elements, layer, "pink");
    expect(highlighted[8]).toMatchObject({ highlighted: true, dimmed: false });
    expect(highlighted[3]).toMatchObject({ highlighted: false, dimmed: true });
    expect(
      highlightRevision(script.elements, layer, null).every((i) => !i.dimmed),
    ).toBe(true);

    const summary = revisionSummary(script.elements, layer);
    expect(summary).toMatchObject({ total: script.elements.length, tagged: 3 });
    expect(summary.byColor.map((e) => [e.color, e.count])).toEqual([
      ["blue", 2],
      ["pink", 1],
    ]);
    expect(clearRevisionTags(layer, [3]).has(3)).toBe(false);
    expect(clearRevisionTags(layer).size).toBe(0);
  });

  it("serializes for metadata and parses defensively", () => {
    const layer = tagRevision(new Map(), [5, 2], "goldenrod", { draft: 5 });
    const serialized = serializeRevisionLayer(layer);
    expect(serialized.map((e) => e.index)).toEqual([2, 5]);
    expect(parseRevisionLayer(serialized).get(5)).toEqual({
      color: "goldenrod",
      draft: 5,
    });
    expect(parseRevisionLayer("junk").size).toBe(0);
    expect(
      parseRevisionLayer([
        { index: 1, color: "blue" },
        { index: -2, color: "blue" },
        { index: 3, color: "chartreuse" },
        null,
      ]).size,
    ).toBe(1);
    expect(revisionClassName("blue")).toBe(
      "vp-screenplay__revision vp-screenplay__revision--blue",
    );
  });
});

describe("SmartType autocomplete", () => {
  const index = buildSmartTypeIndex(parseFountain(BEATS + `
INT. MASTER BEDROOM - NIGHT

JANE (V.O.)
Again.

INT. BEDROOM - DAY

MOTHER
Up.
`));

  it("indexes characters, locations, times, extensions from the script", () => {
    expect(index.characters.map((e) => [e.value, e.count])).toEqual([
      ["JANE", 3],
      ["MOTHER", 3],
    ]);
    const bedroom = index.locations.find((e) => e.value === "BEDROOM");
    expect(bedroom?.count).toBe(2);
    expect(index.locations.map((e) => e.value)).toContain("MASTER BEDROOM");
    expect(index.timesOfDay.find((e) => e.value === "NIGHT")?.count).toBe(2);
    expect(index.characterExtensions[0]).toMatchObject({ value: "(V.O.)", count: 1 });
    // Seeded vocabulary exists even when unused.
    expect(index.scenePrefixes.map((e) => e.value)).toContain("EXT.");
    expect(index.transitions.map((e) => e.value)).toContain("CUT TO:");
  });

  it("suggests by prefix, then word-prefix, ranked by use", () => {
    expect(suggestSmartType(index, "character", "ja").map((s) => s.value)).toEqual(["JANE"]);
    expect(suggestSmartType(index, "character", "M").map((s) => s.value)).toEqual(["MOTHER"]);
    const locations = suggestSmartType(index, "location", "BED");
    expect(locations.map((s) => [s.value, s.match])).toEqual([
      ["BEDROOM", "prefix"],
      ["MASTER BEDROOM", "word-prefix"],
    ]);
    // Exact match is excluded by default, kept on request.
    expect(suggestSmartType(index, "character", "JANE")).toEqual([]);
    expect(
      suggestSmartType(index, "character", "JANE", { excludeExact: false }),
    ).toHaveLength(1);
    // Empty prefix: most-used first (dropdown on focus), limit respected.
    expect(suggestSmartType(index, "time_of_day", "", { limit: 2 }).map((s) => s.value))
      .toEqual(["NIGHT", "DAWN"]);
    expect(suggestSmartType(index, "character", "ZZZ")).toEqual([]);
  });

  it("walks scene-heading stages: prefix -> location -> time", () => {
    const prefix = suggestForLine(index, "scene_heading", "IN");
    expect(prefix?.kind).toBe("scene_prefix");
    expect(prefix?.suggestions.map((s) => s.value)).toContain("INT.");
    expect(applySuggestion("IN", prefix!, prefix!.suggestions[0])).toBe("INT. ");

    const location = suggestForLine(index, "scene_heading", "INT. BED");
    expect(location).toMatchObject({ kind: "location", typed: "BED", replaceFrom: 5 });
    expect(location?.suggestions[0].value).toBe("BEDROOM");
    expect(applySuggestion("INT. BED", location!, location!.suggestions[0]))
      .toBe("INT. BEDROOM - ");

    const time = suggestForLine(index, "scene_heading", "INT. BEDROOM - NI");
    expect(time).toMatchObject({ kind: "time_of_day", typed: "NI" });
    expect(applySuggestion("INT. BEDROOM - NI", time!, time!.suggestions[0]))
      .toBe("INT. BEDROOM - NIGHT");

    // Forced heading marker is preserved; free text completes as location.
    const forced = suggestForLine(index, "scene_heading", ".BED");
    expect(forced).toMatchObject({ kind: "location", replaceFrom: 1 });
    expect(applySuggestion(".BED", forced!, forced!.suggestions[0]))
      .toBe(".BEDROOM - ");
  });

  it("completes character names, extensions, transitions; null elsewhere", () => {
    expect(suggestForLine(index, "character", "JA")?.suggestions[0].value).toBe("JANE");
    const ext = suggestForLine(index, "character", "JANE (V");
    expect(ext).toMatchObject({ kind: "character_extension", typed: "(V" });
    expect(ext?.suggestions[0].value).toBe("(V.O.)");
    expect(suggestForLine(index, "transition", "CUT")?.suggestions[0].value)
      .toBe("CUT TO:");
    expect(suggestForLine(index, "action", "The door")).toBeNull();
    expect(suggestForLine(index, "dialogue", "Hello")).toBeNull();
    // A brand-new script still completes seeded vocabulary.
    const fresh = buildSmartTypeIndex({ titlePage: [], elements: [] });
    expect(suggestForLine(fresh, "scene_heading", "")?.suggestions.length)
      .toBeGreaterThan(0);
    expect(suggestSmartType(fresh, "character", "JA")).toEqual([]);
  });
});

describe("screenplay panels (SSR smoke)", () => {
  const script = parseFountain(BEATS);

  it("SceneList renders tappable scenes with page meta and selection", () => {
    const html = renderToString(
      createElement(SceneList, {
        script,
        selectedIndex: 2,
        onSelectScene: () => {},
      }),
    );
    expect(html).toContain("INT. BEDROOM - NIGHT");
    expect(html).toContain("EXT. PORCH - DAWN");
    expect(html).toContain("vp-sp-scene--selected");
    expect(html).toContain("aria-current=\"true\"");
    expect(renderToString(createElement(SceneList, { scenes: [] })))
      .toContain("No scenes yet");
  });

  it("CharacterList renders cues, words, scene counts", () => {
    const html = renderToString(
      createElement(CharacterList, { script, onSelectCharacter: () => {} }),
    );
    expect(html).toContain("JANE");
    expect(html).toContain("MOTHER");
    expect(html).toContain("cues");
    expect(html).toContain("words");
    expect(renderToString(createElement(CharacterList, { characters: [] })))
      .toContain("No speaking characters");
  });

  it("BeatBoard renders cards with chips and move buttons; readOnly hides them", () => {
    const cards = buildBeatCards(script);
    const html = renderToString(
      createElement(BeatBoard, { cards, onReorder: () => {} }),
    );
    expect(html).toContain("Jane cannot sleep.");
    expect(html).toContain("Act One");
    expect(html).toContain("NIGHT");
    expect(html).toContain("Move scene 1 later");
    expect(html).toContain("Move scene 3 earlier");
    const readOnly = renderToString(
      createElement(BeatBoard, { cards, readOnly: true }),
    );
    expect(readOnly).not.toContain("Move scene");
    expect(renderToString(createElement(BeatBoard, { cards: [] })))
      .toContain("No scene cards yet");
  });

  it("RevisionLegend renders color chips with counts and active state", () => {
    const layer = tagRevision(new Map(), [3, 4], "blue", { draft: 1 });
    const summary = revisionSummary(script.elements, layer);
    const html = renderToString(
      createElement(RevisionLegend, {
        summary,
        activeColor: "blue",
        onSelectColor: () => {},
      }),
    );
    expect(html).toContain("Blue · 2");
    expect(html).toContain("aria-pressed=\"true\"");
    expect(html).toContain("untagged");
  });
});


describe("G5 pagination estimate", () => {
  it("is a labelled estimate with pages, eighths, runtime, placements", () => {
    const script = parseFountain(SAMPLE);
    const result = paginateScreenplay(script.elements);
    expect(result.isEstimate).toBe(true);
    expect(result.label).toContain("Estimated");
    expect(result.label).toContain("55 lines/page estimate");
    expect(result.pageCount).toBe(1);
    expect(result.estimatedPages).toBeGreaterThanOrEqual(0.125);
    expect(result.placements).toHaveLength(script.elements.length);
    expect(result.placements[2]).toMatchObject({ type: "scene_heading", page: 1 });
    expect(paginateScreenplay([])).toMatchObject({
      pageCount: 0, estimatedPages: 0, pages: [],
    });
    // Notes/boneyard/sections/synopses do not print.
    expect(paginateScreenplay(parseFountain(
      "# Act\n= synopsis\n\n[[note]]\n\n/* cut */\n").elements).pageCount).toBe(0);
  });

  it("word-wraps by column width; inline notes/emphasis do not print", () => {
    // Dialogue column is 33 chars: 17 one-letter words per line.
    expect(formattedLineCount({ type: "dialogue", text: "a ".repeat(40).trim() })).toBe(3);
    // A word longer than the column hard-wraps.
    expect(formattedLineCount({ type: "action", text: "x".repeat(121) })).toBe(3);
    expect(formattedLineCount({
      type: "action",
      text: "Hello [[a long note that must not consume printed lines at all]] world",
    })).toBe(1);
    expect(formattedLineCount({ type: "action", text: "**Bold** move." })).toBe(1);
    // Cue extension and scene number occupy printed width.
    expect(formattedLineCount({
      type: "character", text: "A".repeat(38), extension: "(V.O.)",
    })).toBe(2);
  });

  it("dual dialogue prints side by side (taller column, not the sum)", () => {
    const speech = "word ".repeat(30).trim();
    const dual = parseFountain(`JANE\n${speech}\n\nMOTHER ^\n${speech}\n`);
    const single = parseFountain(`JANE\n${speech}\n\nMOTHER\n${speech}\n`);
    const dualLines = paginateScreenplay(dual.elements).totalFormattedLines;
    const singleLines = paginateScreenplay(single.elements).totalFormattedLines;
    expect(dualLines).toBeLessThan(singleLines);
    expect(singleLines - dualLines).toBeGreaterThanOrEqual(5);
  });

  it("page breaks: exact-full page adds no blank page; leading break does", () => {
    const full = {
      type: "action" as const,
      text: Array.from({ length: 55 }, () => "x").join("\n"),
    };
    const exact = paginateScreenplay([
      full, { type: "page_break", text: "" }, { type: "action", text: "y" },
    ]);
    expect(exact.pageCount).toBe(2);
    expect(exact.pages.map((page) => page.formattedLines)).toEqual([55, 1]);
    const leading = paginateScreenplay([
      { type: "page_break", text: "" }, { type: "action", text: "y" },
    ]);
    expect(leading.pages.map((page) => page.formattedLines)).toEqual([0, 1]);
    const trailing = paginateScreenplay([
      { type: "action", text: "y" }, { type: "page_break", text: "" },
    ]);
    expect(trailing.pageCount).toBe(1);
  });

  it("widow control moves a scene heading off the page foot; prose splits", () => {
    const filler = {
      type: "action" as const,
      text: Array.from({ length: 53 }, () => "x").join("\n"),
    };
    const result = paginateScreenplay([
      filler,
      { type: "scene_heading", text: "INT. ROOM - DAY" },
      { type: "action", text: "Beat." },
    ]);
    expect(result.placements[1].page).toBe(2);
    const split = paginateScreenplay([{
      type: "action",
      text: Array.from({ length: 120 }, () => "x").join("\n"),
    }]);
    expect(split.pageCount).toBe(3);
    expect(split.placements[0].splitAcrossPages).toBe(true);
    expect(split.pages.map((page) => page.formattedLines)).toEqual([55, 55, 10]);
  });

  it("long speeches split across pages instead of leaving a gap", () => {
    const filler = {
      type: "action" as const,
      text: Array.from({ length: 45 }, () => "x").join("\n"),
    };
    const speech = parseFountain(
      `JANE\n${"word ".repeat(200).trim()}\n`).elements;
    const result = paginateScreenplay([filler, ...speech]);
    expect(result.pageCount).toBe(2);
    expect(result.pages[0].formattedLines).toBe(55); // page filled, no gap
    expect(result.placements[1].page).toBe(1); // cue starts on page 1
  });

  it("scene page estimates come from pagination positions", () => {
    const filler = Array.from({ length: 60 }, (_, i) => `Beat ${i}.`).join("\n\n");
    const script = parseFountain(
      `INT. ONE - DAY\n\n${filler}\n\nINT. TWO - NIGHT\n\nEnd.\n`);
    const scenes = extractScenes(script);
    expect(scenes[0].pageEstimate).toBe(1);
    expect(scenes[1].pageEstimate).toBeGreaterThan(2);
    expect(scenes[0].lengthPages).toBeGreaterThan(1);
    // Fountain round-trip is untouched by pagination.
    const generated = generateFountain(script);
    expect(generateFountain(parseFountain(generated))).toBe(generated);
  });

  it("SceneList surfaces the labelled estimate when given a script", () => {
    const html = renderToString(createElement(SceneList, {
      script: parseFountain(SAMPLE),
    }));
    expect(html).toContain("Estimated");
    expect(html).toContain("lines/page estimate");
  });
});

describe("G5 Fountain edge cases", () => {
  const roundTripTypes = (source: string) => {
    const first = parseFountain(source);
    const generated = generateFountain(first);
    const second = parseFountain(generated);
    const strip = (script: ScreenplayScript) =>
      script.elements.map(({ forced: _forced, ...rest }) => rest);
    expect(strip(second)).toEqual(strip(first));
    expect(generateFountain(second)).toBe(generated);
    return first;
  };

  it("notes/boneyard inside dialogue do not break the block on round-trip", () => {
    const noted = roundTripTypes("JANE\nHello.\n[[beat]]\nMore.\n\nAction.\n");
    expect(noted.elements.map((e) => e.type)).toEqual([
      "character", "dialogue", "note", "dialogue", "action",
    ]);
    roundTripTypes("JANE\nHello.\n/* alt line */\nMore.\n");
  });

  it("text after a note/boneyard closer is kept, not dropped", () => {
    const script = roundTripTypes(
      "[[note]] trailing words\n\n/* cut */ kept words\n");
    expect(script.elements.map((e) => `${e.type}:${e.text}`)).toEqual([
      "note:note", "action:trailing words",
      "boneyard:cut", "action:kept words",
    ]);
    const inDialogue = roundTripTypes("JANE\n[[beat]] spoken after\n");
    expect(inDialogue.elements.map((e) => e.type)).toEqual([
      "character", "note", "dialogue",
    ]);
  });

  it("forced uppercase action lines stay action", () => {
    const script = roundTripTypes("!BANG\n!CRASH\n");
    expect(script.elements).toEqual([
      { type: "action", text: "BANG\nCRASH", forced: true },
    ]);
    roundTripTypes("first line\n> not a transition\n# not a section\n");
  });

  it("dual dialogue, centered, transitions round-trip", () => {
    const script = roundTripTypes(
      "JANE\nHello there.\n\nMOTHER (O.S.) ^\nJane? Awake?\n\n" +
      "> THE END <\n\n> Smash cut to the past\n\nCUT TO:\n");
    expect(script.elements.find((e) => e.dual)).toMatchObject({
      text: "MOTHER", extension: "(O.S.)",
    });
    expect(script.elements.map((e) => e.type)).toContain("centered");
    // Bare cue interrupted by a transition/heading keeps its cue.
    roundTripTypes("JANE\n> CUT TO:\n");
    roundTripTypes("JANE\nHello.\n.INT. ROOM - DAY\n");
    // Completed speech takes the normal blank line before a transition.
    expect(generateFountain(parseFountain("JANE\nHello.\n\nCUT TO:\n")))
      .toBe("JANE\nHello.\n\nCUT TO:\n");
  });

  it("unclosed note/boneyard consume to EOF and round-trip", () => {
    roundTripTypes("/* cut scene\nINT. ROOM - DAY\n");
    roundTripTypes("[[fix this\nINT. ROOM - DAY\n");
  });
});

describe("K1 pagination depth (MORE/CONT'D, scenes, title, acts)", () => {
  // Known-case builders: each "\n" line is exactly one formatted line.
  const lines = (
    type: ScreenplayElement["type"], count: number, text = "x",
  ): ScreenplayElement => ({
    type, text: Array.from({ length: count }, () => text).join("\n"),
  });
  const speech = (
    dialogueLines: number, name = "JANE",
    extra: Partial<ScreenplayElement> = {},
  ): ScreenplayElement[] => [
    { type: "character", text: name, ...extra },
    lines("dialogue", dialogueLines, "Line."),
  ];
  const pageLines = (result: ReturnType<typeof paginateScreenplay>) =>
    result.pages.map((page) => page.formattedLines);

  it("split speech charges (MORE) + (CONT'D) to the line budget", () => {
    // 45 action + 1 blank leaves 9 lines: cue + 7 dialogue + (MORE).
    // Page 2: JANE (CONT'D) + the remaining 13 dialogue lines.
    const result = paginateScreenplay([lines("action", 45), ...speech(20)]);
    expect(pageLines(result)).toEqual([55, 14]);
    expect(result.pages.map((page) => page.continuationLines)).toEqual([1, 1]);
    expect(result.pages[0].continuationMarkers).toEqual([{
      kind: "more", elementIndex: 1, speaker: "JANE", label: "(MORE)",
    }]);
    expect(result.pages[1].continuationMarkers).toEqual([{
      kind: "contd", elementIndex: 1, speaker: "JANE",
      label: "JANE (CONT'D)",
    }]);
    expect(result.continuations).toEqual([{
      elementIndex: 1, speaker: "JANE", fromPage: 1, toPage: 2,
      moreLabel: "(MORE)", contdLabel: "JANE (CONT'D)", reservedLines: 2,
    }]);
    expect(result.totalFormattedLines).toBe(69); // 45 + blank + 21 + 2
    expect(result.estimatedPages).toBe(1.25);
    // The cue itself does not split; the dialogue element does.
    expect(result.placements[1]).toMatchObject({
      page: 1, lineOffset: 46, splitAcrossPages: false,
    });
    expect(result.placements[2].splitAcrossPages).toBe(true);
    // Opting out reproduces the pre-K1 estimate exactly.
    const off = paginateScreenplay(
      [lines("action", 45), ...speech(20)], { moreContd: false });
    expect(pageLines(off)).toEqual([55, 12]);
    expect(off.continuations).toEqual([]);
    expect(off.totalFormattedLines).toBe(67);
    // Extensions ride along on the repeated cue.
    const vo = paginateScreenplay([
      lines("action", 45), ...speech(20, "JANE", { extension: "(V.O.)" }),
    ]);
    expect(vo.continuations[0].contdLabel).toBe("JANE (V.O.) (CONT'D)");
  });

  it("no continuation when the speech fits, moves whole, or lacks room", () => {
    // Exactly full page: 33 + blank + cue/20 dialogue = 55, no (MORE).
    const exact = paginateScreenplay([lines("action", 33), ...speech(20)]);
    expect(pageLines(exact)).toEqual([55]);
    expect(exact.continuations).toEqual([]);
    // Short speech (cue + 3) moves whole instead of splitting.
    const short = paginateScreenplay([lines("action", 51), ...speech(3)]);
    expect(pageLines(short)).toEqual([51, 4]);
    expect(short.continuations).toEqual([]);
    expect(short.placements[1].page).toBe(2);
    // Only 2 lines free: cue + (MORE) with no dialogue is never stranded;
    // the whole speech moves to page 2.
    const cramped = paginateScreenplay([lines("action", 52), ...speech(20)]);
    expect(pageLines(cramped)).toEqual([52, 21]);
    expect(cramped.continuations).toEqual([]);
    // Cue + 2 dialogue lines is enough to split.
    const enough = paginateScreenplay([lines("action", 50), ...speech(20)]);
    expect(pageLines(enough)).toEqual([55, 19]);
    expect(enough.continuations).toHaveLength(1);
  });

  it("multi-page speech repeats MORE/CONT'D and avoids stranded lines", () => {
    // Cue + 120 dialogue: 54 + (MORE) | (CONT'D) + 53 + (MORE) |
    // (CONT'D) + 14.
    const multi = paginateScreenplay(speech(120));
    expect(pageLines(multi)).toEqual([55, 55, 15]);
    expect(multi.pages.map((page) => page.continuationLines))
      .toEqual([1, 2, 1]);
    expect(multi.continuations.map((c) => [c.fromPage, c.toPage]))
      .toEqual([[1, 2], [2, 3]]);
    expect(multi.totalFormattedLines).toBe(125); // 121 content + 4 markers
    // Cue + 55 dialogue leaves 2 lines after the break, never 1.
    const widow = paginateScreenplay(speech(55));
    expect(pageLines(widow)).toEqual([55, 3]);
    // Long prose likewise: 111 lines paginate 55 / 54 / 2, not 55/55/1.
    expect(pageLines(paginateScreenplay([lines("action", 111)])))
      .toEqual([55, 54, 2]);
  });

  it("a parenthetical is not stranded at the page foot", () => {
    // Boundary would fall right after "(beat)"; it moves to page 2,
    // leaving one slack line on page 1.
    const result = paginateScreenplay([
      lines("action", 45),
      { type: "character", text: "JANE" },
      lines("dialogue", 6, "Line."),
      { type: "parenthetical", text: "(beat)" },
      lines("dialogue", 10, "Line."),
    ]);
    expect(pageLines(result)).toEqual([54, 12]);
    expect(result.placements[3]).toMatchObject({ page: 2, lineOffset: 1 });
    expect(result.continuations).toHaveLength(1);
  });

  it("dual dialogue splits with per-column continuations, shared height", () => {
    const dual = paginateScreenplay([
      ...speech(60),
      { type: "character", text: "MOTHER", dual: true },
      lines("dialogue", 60, "Line."),
    ]);
    expect(pageLines(dual)).toEqual([55, 8]);
    expect(dual.pages.map((page) => page.continuationLines)).toEqual([1, 1]);
    expect(dual.continuations.map((c) => c.speaker))
      .toEqual(["JANE", "MOTHER"]);
    // A column that finished before the break gets no (MORE)/(CONT'D).
    const uneven = paginateScreenplay([
      ...speech(10),
      { type: "character", text: "MOTHER", dual: true },
      lines("dialogue", 60, "Line."),
    ]);
    expect(pageLines(uneven)).toEqual([55, 8]);
    expect(uneven.continuations.map((c) => c.speaker)).toEqual(["MOTHER"]);
    expect(uneven.placements[1].splitAcrossPages).toBe(false);
    expect(uneven.placements[3].splitAcrossPages).toBe(true);
  });

  it("scene page-break rule: flow packs, new-page breaks without blanks", () => {
    const scenes: ScreenplayElement[] = [
      { type: "scene_heading", text: "INT. ONE - DAY" },
      { type: "action", text: "Beat." },
      { type: "scene_heading", text: "INT. TWO - NIGHT" },
      { type: "action", text: "Beat." },
    ];
    expect(pageLines(paginateScreenplay(scenes))).toEqual([7]);
    const broken = paginateScreenplay(scenes, { scenePageBreak: "new-page" });
    expect(pageLines(broken)).toEqual([3, 3]);
    expect(broken.placements[2]).toMatchObject({ page: 2, lineOffset: 0 });
    expect(broken.scenePageBreak).toBe("new-page");
    // Explicit break before a scene: no double blank page.
    const explicit = paginateScreenplay(
      [scenes[0], scenes[1], { type: "page_break", text: "" },
        scenes[2], scenes[3]],
      { scenePageBreak: "new-page" });
    expect(pageLines(explicit)).toEqual([3, 3]);
    // Exactly-full page before a scene: no blank page either.
    const full = paginateScreenplay(
      [lines("action", 55), scenes[2], scenes[3]],
      { scenePageBreak: "new-page" });
    expect(pageLines(full)).toEqual([55, 3]);
    // Scene estimates honour the rule.
    const script: ScreenplayScript = { titlePage: [], elements: scenes };
    expect(extractScenes(script, { scenePageBreak: "new-page" })
      .map((scene) => scene.pageEstimate)).toEqual([1, 2]);
    // Flow: scene two's heading sits 4 lines into page 1 (1 1/8).
    expect(extractScenes(script).map((scene) => scene.pageEstimate))
      .toEqual([1, 1.125]);
  });

  it("title page is one unnumbered page outside script pages/runtime", () => {
    const script = parseFountain(
      "Title: The Long Night\nAuthor: Jane\n\nINT. ROOM - DAY\n\nBeat.\n");
    const result = paginateScript(script);
    expect(result.titlePage).toMatchObject({
      entryCount: 2, pages: 1, countedInScriptPages: false,
    });
    expect(result.pageCount).toBe(1);
    expect(result.estimatedPages).toBe(0.125);
    expect(result.totalPagesIncludingTitlePage).toBe(1.125);
    expect(result.label).toContain("+ unnumbered title page");
    // Runtime and scene positions ignore the title page.
    expect(result.estimatedRuntimeMinutes)
      .toBe(paginateScreenplay(script.elements).estimatedRuntimeMinutes);
    expect(extractScenes(script)[0].pageEstimate).toBe(1);
    // Title page alone: zero script pages, one total page.
    const titleOnly = paginateScript(
      parseFountain("Title: X\nAuthor: Jane\n"));
    expect(titleOnly).toMatchObject({
      pageCount: 0, estimatedPages: 0, totalPagesIncludingTitlePage: 1,
    });
    expect(titleOnly.label).toContain("Estimated 0 pages");
    // No title page: null, totals identical, label unchanged.
    const bare = paginateScreenplay(script.elements);
    expect(bare.titlePage).toBeNull();
    expect(bare.totalPagesIncludingTitlePage).toBe(bare.estimatedPages);
    expect(bare.label).not.toContain("title page");
    // Blank entries do not invent a title page.
    expect(paginateScreenplay([], { titlePage: [{ key: "", value: " " }] })
      .titlePage).toBeNull();
  });

  it("per-act runtime from act sections, preamble included honestly", () => {
    const acts: ScreenplayElement[] = [
      { type: "section", text: "Act One", depth: 1 },
      lines("action", 20),
      { type: "section", text: "Act Two", depth: 1 },
      lines("action", 10),
    ];
    const result = paginateScreenplay(acts, { linesPerPage: 20 });
    expect(result.acts.map((act) => [
      act.kind, act.label, act.pageEstimate,
      act.estimatedPages, act.estimatedRuntimeMinutes,
    ])).toEqual([
      ["act", "Act One", 1, 1, 1],
      ["act", "Act Two", 2, 0.5, 0.5],
    ]);
    expect(result.acts[1].runtimeLabel).toBe("~4/8 min");
    // Act pages sum to the script estimate.
    expect(result.acts.reduce((sum, act) => sum + act.estimatedPages, 0))
      .toBe(result.estimatedPages);
    // Material before Act One is a preamble segment, not hidden.
    const preamble = paginateScreenplay([
      lines("action", 10),
      { type: "section", text: "Act One", depth: 1 },
      lines("action", 9),
    ], { linesPerPage: 20 });
    expect(preamble.acts.map((act) => [act.kind, act.index, act.label]))
      .toEqual([
        ["preamble", 0, "Before Act One"],
        ["act", 1, "Act One"],
      ]);
    expect(preamble.acts.reduce((sum, act) => sum + act.estimatedPages, 0))
      .toBe(preamble.estimatedPages);
    // Scene counts ride along; empty acts report zero, not a phantom.
    const withScenes = paginateScreenplay([
      { type: "section", text: "ACT 1", depth: 1 },
      { type: "scene_heading", text: "INT. ONE - DAY" },
      { type: "action", text: "Beat." },
      { type: "section", text: "Act II - The Turn", depth: 2 },
      { type: "section", text: "Act Three", depth: 1 },
      { type: "scene_heading", text: "INT. TWO - NIGHT" },
      { type: "action", text: "Beat." },
    ]);
    expect(withScenes.acts.map((act) => [act.label, act.scenes]))
      .toEqual([["ACT 1", 1], ["Act II - The Turn", 0], ["Act Three", 1]]);
    expect(withScenes.acts[1].estimatedPages).toBe(0);
    expect(withScenes.acts[1].runtimeLabel).toBe("0 min");
    // No act sections: empty, and lookalikes do not count.
    expect(paginateScreenplay([lines("action", 3)]).acts).toEqual([]);
    const section = (text: string): ScreenplayElement =>
      ({ type: "section", text, depth: 1 });
    expect(isActSection(section("Act One"))).toBe(true);
    expect(isActSection(section("ACT 2"))).toBe(true);
    expect(isActSection(section("Act Break"))).toBe(false);
    expect(isActSection(section("Sequence One"))).toBe(false);
    expect(isActSection({ type: "action", text: "Act One" })).toBe(false);
  });

  it("act page-break option starts acts fresh without a leading blank", () => {
    const elements: ScreenplayElement[] = [
      { type: "section", text: "Act One", depth: 1 },
      lines("action", 10),
      { type: "section", text: "Act Two", depth: 1 },
      { type: "scene_heading", text: "INT. TWO - NIGHT" },
      { type: "action", text: "Beat." },
    ];
    expect(paginateScreenplay(elements).pageCount).toBe(1);
    const broken = paginateScreenplay(elements, { actPageBreak: true });
    expect(broken.pageCount).toBe(2);
    expect(broken.placements[3]).toMatchObject({ page: 2, lineOffset: 0 });
    expect(broken.acts[1].pageEstimate).toBe(2);
  });

  it("invariants hold on a mixed script; input and round-trip untouched", () => {
    const script = parseFountain(
      "Title: Mixed\nAuthor: Jane\n\n# Act One\n\nINT. ROOM - DAY\n\n" +
      `${"Beat. ".repeat(400)}\n\nJANE\n${"word ".repeat(300)}\n\n` +
      "# Act Two\n\nINT. HALL - NIGHT\n\nEnd.\n");
    const before = JSON.stringify(script);
    const generated = generateFountain(script);
    const result = paginateScript(script, {
      scenePageBreak: "new-page", actPageBreak: true,
    });
    expect(result.isEstimate).toBe(true);
    expect(result.label).toContain("lines/page estimate");
    for (const page of result.pages) {
      expect(page.formattedLines).toBeLessThanOrEqual(result.linesPerPage);
      expect(page.remainingLines)
        .toBe(result.linesPerPage - page.formattedLines);
    }
    expect(result.pages.reduce((sum, page) => sum + page.formattedLines, 0))
      .toBe(result.totalFormattedLines);
    expect(result.continuations.length).toBeGreaterThan(0);
    for (const continuation of result.continuations) {
      expect(continuation.toPage).toBe(continuation.fromPage + 1);
    }
    expect(result.acts.map((act) => act.label))
      .toEqual(["Act One", "Act Two"]);
    expect(JSON.stringify(script)).toBe(before);
    expect(generateFountain(parseFountain(generated))).toBe(generated);
  });
});
