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
  generateFountain,
  parseFountain,
  scriptTitle,
  suggestNextElement,
} from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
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
