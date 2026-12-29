// Tests for src/screenplay/animalDepth.ts:
// descriptive animal cues in action / centred elements,
// species / breed / name / colour / place / handler / group /
// quantity wording, fenced ambiguities, frequency and
// placement, and scene coverage. Descriptive only: no score,
// grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_ANIMAL_CATEGORIES,
  SCREENPLAY_ANIMAL_CATEGORY_DEFS,
  SCREENPLAY_ANIMAL_GROUPS,
  SCREENPLAY_ANIMAL_HANDLERS,
  SCREENPLAY_ANIMAL_LABELS,
  SCREENPLAY_ANIMAL_PHRASES,
  SCREENPLAY_ANIMAL_PLACES,
  SCREENPLAY_ANIMAL_SCANNED_TYPES,
  SCREENPLAY_ANIMAL_VERBS,
  buildScreenplayAnimalDepthReport,
  classifyScreenplayAnimalText,
  extractScreenplayAnimalCues,
  extractScreenplayAnimalSceneCoverage,
  renderScreenplayAnimalDepthReport,
  screenplayAnimalExcerpt,
} from "../src/screenplay/animalDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with animal
// language, 1 without), 18 mentions in 12 categories —
// 5 declared, 13 prose; 14 in action, 4 centred. Dialogue
// animal words, the transition, and sluglines are never
// scanned, and bare place wording ("in the stable", "by the
// pond") is place wording, not a second mention.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Gate and River" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered",
      text: "ANIMAL: black dog by the gate" }, // 1
    { type: "scene_heading", text: "INT. BARN - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "Mara feeds a hungry brown horse in the stable. " +
        "A cat sleeps on the porch." }, // 3
    { type: "action",
      text: "The handler leads two spotted dogs across the " +
        "yard. A bee circles over the garden." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "The dog and horse are outside." }, // 6 spoken
    { type: "action",
      text: "She watches a flock of white birds over the " +
        "field. Paw prints mark the mud." }, // 7
    { type: "transition", text: "CUT TO:" }, // 8 unscanned
    { type: "scene_heading", text: "EXT. RIVER - DAWN" }, // 9
    { type: "action",
      text: "First, a silver fish leaps from the river. " +
        "A frog croaks by the pond." }, // 10
    { type: "action",
      text: "A red fox slips through the trees. " +
        "An owl hoots from a branch." }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. STAIRWELL - DAY" }, // 14
    { type: "action",
      text: "Mara climbs the stairs and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. ALLEY - NIGHT" }, // 18
    { type: "action",
      text: "A wet stray cat hides under the porch. " +
        "It meows." }, // 19
    { type: "centered",
      text: "ANIMAL: grey rabbit by the fence" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplayAnimalDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 10,
      actionElements: 7,
      centeredElements: 3,
      actionWords: 88,
      scannedWords: 102,
      mentions: 18,
      distinctCategories: 12,
      distinctLabels: 1,
      distinctSpecies: 10,
      distinctBreeds: 0,
      distinctNames: 0,
      distinctColours: 6,
      distinctPlaces: 11,
      distinctHandlers: 1,
      distinctVerbs: 12,
      distinctModifiers: 4,
      distinctGroups: 1,
      distinctDetails: 2,
      declared: 5,
      prose: 13,
      inAction: 14,
      inCentered: 4,
      genericMentions: 0,
      partMentions: 0,
      signMentions: 1,
      actionMentions: 3,
      cueMentions: 2,
      labelNamed: 2,
      speciesNamed: 12,
      breedNamed: 0,
      nameNamed: 0,
      colourNamed: 6,
      placeNamed: 14,
      handlerNamed: 1,
      verbNamed: 14,
      groupNamed: 1,
      quantityNamed: 1,
      modifierCarrying: 3,
      detailNamed: 2,
      prelude: 2,
      sceneOpening: 7,
      withinScenes: 7,
      sceneClosing: 2,
      noScenes: 0,
      scenesWithAnimal: 3,
      scenesWithoutAnimal: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 4.5,
      mentionsPer100Elements: 81.8182,
      mentionsPer100ActionWords: 20.4545,
      multiMentionElements: 8,
      largestElementMentionCount: 3,
      firstMention: "ANIMAL:",
      firstMentionCategory: "animal-cue",
      firstMentionElement: 1,
      lastMention: "rabbit",
      lastMentionCategory: "small-mammal",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 1.1176,
      medianGapElements: 0,
      longestGapElements: 8,
      longestGapScenes: 2,
    });
  });

  it("places mentions by scene and scene position", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category,
      m.placement, m.sceneIndex])).toEqual([
      [1, "animal-cue", "prelude", null],
      [1, "dog", "prelude", null],
      [3, "horse-equine", "scene-opening", 1],
      [3, "cat", "scene-opening", 1],
      [4, "dog", "within-scene", 1],
      [4, "insect-arachnid", "within-scene", 1],
      [7, "bird", "within-scene", 1],
      [7, "animal-sign", "within-scene", 1],
      [10, "aquatic", "scene-opening", 2],
      [10, "reptile-amphibian", "scene-opening", 2],
      [10, "animal-action", "scene-opening", 2],
      [11, "wild-mammal", "within-scene", 2],
      [11, "bird", "within-scene", 2],
      [11, "animal-action", "within-scene", 2],
      [19, "cat", "scene-opening", 4],
      [19, "animal-action", "scene-opening", 4],
      [20, "animal-cue", "scene-closing", 4],
      [20, "small-mammal", "scene-closing", 4],
    ]);
    const closing = mentions.find((m) => m.elementIndex === 20);
    // Centred closing tail: only "THE END" prints after it.
    expect(closing?.placement).toBe("scene-closing");
    expect(closing?.isLastPrintingInScene).toBe(false);
    expect(mentions.find((m) => m.elementIndex === 7)
      ?.sceneHeading).toBe("INT. BARN - NIGHT");
    expect(mentions[0].elementsSincePrevious).toBeNull();
    expect(mentions[2].elementsSincePrevious).toBe(2);
    expect(mentions[1].elementsSincePrevious).toBe(0);
    expect(mentions[10].mentionsInElement).toBe(3);
    expect(mentions[10].indexInElement).toBe(2);
    expect(mentions.every((m) => m.pageEstimate !== null)).toBe(true);
  });

  it("reads label, species, colour, place, handler, verb, detail", () => {
    const mentions = report().mentions;
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(mentions[0]).toMatchObject({
      label: "animal", place: "gate",
      detail: "black dog by the gate",
      casing: "uppercase", form: "declared",
    });
    expect(byEvidence.get("dog")).toMatchObject({
      species: "dog", colour: "black", place: "gate",
      form: "declared",
    });
    expect(byEvidence.get("horse")).toMatchObject({
      category: "horse-equine", species: "horse",
      colour: "brown", place: "stable",
      modifiers: ["hungry"], verb: "feed", form: "prose",
    });
    expect(byEvidence.get("dogs")).toMatchObject({
      species: "dog", handler: "handler", place: "yard",
      modifiers: ["spotted"], quantity: 2, verb: "lead",
    });
    expect(byEvidence.get("bee")).toMatchObject({
      category: "insect-arachnid", place: "garden",
      verb: "circle",
    });
    expect(byEvidence.get("birds")).toMatchObject({
      category: "bird", colour: "white", place: "field",
      group: "flock", verb: "watch",
    });
    expect(byEvidence.get("Paw prints")).toMatchObject({
      category: "animal-sign", sign: "tracks", verb: "mark",
      form: "declared",
    });
    expect(byEvidence.get("fish")).toMatchObject({
      category: "aquatic", colour: "silver", place: "river",
      verb: "leap",
    });
    expect(byEvidence.get("frog")).toMatchObject({
      category: "reptile-amphibian", place: "pond",
      verb: "croak",
    });
    expect(byEvidence.get("fox")).toMatchObject({
      category: "wild-mammal", colour: "red", place: "tree",
      verb: "slip",
    });
    expect(byEvidence.get("owl")).toMatchObject({
      category: "bird", place: "branch", verb: "hoot",
    });
    expect(byEvidence.get("rabbit")).toMatchObject({
      category: "small-mammal", colour: "grey", place: "fence",
      form: "declared",
    });
  });

  it("keeps action wording free of the animal's attributes", () => {
    const croaks = report().mentions.find(
      (m) => m.evidence === "croaks");
    expect(croaks).toMatchObject({
      category: "animal-action", verb: "croak",
      species: null, colour: null, place: null,
      handler: null, modifiers: [], group: null,
      quantity: null,
    });
  });
});

describe("frequency, thirds, gaps, and scene coverage", () => {
  it("rows categories in canonical order with splits", () => {
    const rows = report().byCategory;
    expect(rows.map((row) => row.category))
      .toEqual([...SCREENPLAY_ANIMAL_CATEGORIES]);
    const byCategory = new Map(rows.map((row) => [row.category, row]));
    expect(byCategory.get("animal-action")).toMatchObject({
      count: 3, share: 0.1667, prose: 3, inAction: 3, scenes: 2,
    });
    expect(byCategory.get("dog")).toMatchObject({
      count: 2, declared: 1, prose: 1, inCentered: 1, scenes: 1,
    });
    expect(byCategory.get("generic-animal")).toMatchObject({
      count: 0, share: 0, firstElement: null, lastElement: null,
    });
    expect(report().byLabel).toEqual([
      { value: "animal", count: 2, share: 0.1111 },
    ]);
    const species = new Map(
      report().bySpecies.map((row) => [row.value, row.count]));
    expect(species.get("dog")).toBe(2);
    expect(species.get("cat")).toBe(2);
    expect(species.get("owl")).toBe(1);
    expect(report().byGroup).toEqual([
      { value: "flock", count: 1, share: 0.0556 },
    ]);
  });

  it("splits mentions by script third", () => {
    expect(report().thirds.map((third) => [
      third.third, third.mentions, third.share,
    ])).toEqual([
      ["first", 8, 0.4444],
      ["middle", 6, 0.3333],
      ["final", 4, 0.2222],
    ]);
  });

  it("records gaps between successive mentions", () => {
    const gaps = report().gaps;
    expect(gaps).toHaveLength(17);
    expect(gaps[0]).toMatchObject({
      fromElement: 1, toElement: 1, elements: 0,
    });
    expect(Math.max(...gaps.map((gap) => gap.elements))).toBe(8);
    expect(report().summary.longestGapScenes).toBe(2);
  });

  it("covers every scene, including the uncovered one", () => {
    const scenes = report().scenes;
    expect(scenes).toHaveLength(4);
    expect(scenes[0]).toMatchObject({
      sceneIndex: 1, heading: "INT. BARN - NIGHT",
      sceneNumber: "1", mentions: 6, hasAnimal: true,
      distinctCategories: 6, distinctSpecies: 5,
      opensWithAnimal: true, closesWithAnimal: false,
      firstEvidence: "horse", lastEvidence: "Paw prints",
    });
    expect(scenes[1]).toMatchObject({
      sceneIndex: 2, mentions: 6, distinctSpecies: 4,
      opensWithAnimal: true, closesWithAnimal: false,
    });
    expect(scenes[2]).toMatchObject({
      sceneIndex: 3, mentions: 0, hasAnimal: false,
      distinctCategories: 0, firstEvidence: null,
      shareOfMentions: 0,
    });
    expect(scenes[3]).toMatchObject({
      sceneIndex: 4, mentions: 4, inCentered: 2,
      distinctSpecies: 2, closesWithAnimal: true,
    });
    expect(report().observations.map((o) => o.code))
      .toContain("scenes-without-animal");
  });

  it("extract helpers agree with the report", () => {
    expect(extractScreenplayAnimalCues(SCRIPT))
      .toEqual(report().mentions);
    expect(extractScreenplayAnimalSceneCoverage(SCRIPT))
      .toEqual(report().scenes);
  });

  it("renders descriptive markdown with no advice language", () => {
    const rendered = renderScreenplayAnimalDepthReport(report());
    expect(rendered).toContain("# Screenplay animal depth");
    expect(rendered).toContain("ANIMAL:");
    expect(rendered).toContain("INT. STAIRWELL - DAY");
    expect(rendered).not.toMatch(
      /\b(score|grade|recommend|should|target|rank)\b/i);
    const capped = renderScreenplayAnimalDepthReport(report(), {
      maxMentions: 2, maxScenes: 1,
    });
    expect(capped).toContain("16 more mentions");
    expect(capped).toContain("3 more scenes");
  });
});

describe("classification and fences", () => {
  const categories = (text: string) =>
    classifyScreenplayAnimalText(text, { elementType: "action" })
      .map((m) => [m.evidence, m.category]);

  it("scans action and centred only", () => {
    expect(SCREENPLAY_ANIMAL_SCANNED_TYPES)
      .toEqual(["action", "centered"]);
    for (const type of ["dialogue", "scene_heading", "character",
      "parenthetical", "transition", "lyrics", "note", "section",
      "synopsis", "boneyard", "page_break"] as const) {
      expect(classifyScreenplayAnimalText(
        "A black dog waits.", { elementType: type })).toEqual([]);
    }
    expect(categories("A black dog waits."))
      .toEqual([["dog", "dog"]]);
    const centred = classifyScreenplayAnimalText(
      "a black dog waits", { elementType: "centered" });
    expect(centred[0].form).toBe("declared");
  });

  it("never scans sluglines, speakers, or dialogue in a parsed script", () => {
    const parsed = parseFountain([
      "EXT. DOG PARK - DAY",
      "",
      "Mara waits.",
      "",
      "DOG",
      "The horse is outside.",
      "",
      "A cat sleeps on the porch.",
    ].join("\n"));
    const result = buildScreenplayAnimalDepthReport(parsed);
    expect(result.mentions.map((m) => m.evidence))
      .toEqual(["cat"]);
  });

  it("fences places, people, props, and events named with animal words", () => {
    expect(categories(
      "Mara waits at the dog park by the bird cage."))
      .toEqual([]);
    expect(categories(
      "The dog walker, cat lady, and horse trainer argue."))
      .toEqual([]);
    expect(categories(
      "A dog collar, cat carrier, and horse trailer."))
      .toEqual([]);
    expect(categories("The dog show and animal shelter."))
      .toEqual([]);
    expect(categories("A dog waits by the gate."))
      .toEqual([["dog", "dog"]]);
    expect(categories(
      "The dog's toy and the cat's bowl sit by the door."))
      .toEqual([]);
    expect(categories(
      "A dog-friendly cafe. A scaredy-cat hides.")).toEqual([]);
  });

  it("fences toys, models, and representations of animals", () => {
    expect(categories(
      "A toy dog, a stuffed black bear, and a paper crane."))
      .toEqual([]);
    expect(categories(
      "A statue of a lion and a painting of a brown horse."))
      .toEqual([]);
    expect(categories("A rubber duck and a chocolate bunny."))
      .toEqual([]);
    expect(categories("A real duck swims."))
      .toEqual([["duck", "bird"]]);
  });

  it("fences animals written as food, keeps live animals", () => {
    expect(categories(
      "A hot dog, a chicken sandwich, and roast chicken."))
      .toEqual([]);
    expect(categories("Fish and chips and a tuna sandwich."))
      .toEqual([]);
    expect(categories(
      "A chicken pecks in the yard. A fish leaps from the river."))
      .toEqual([["chicken", "farm-animal"],
        ["pecks", "animal-action"], ["fish", "aquatic"]]);
  });

  it("fences verb readings of animal nouns", () => {
    expect(categories(
      "She ducks under the fence and will fish at dawn."))
      .toEqual([]);
    expect(categories("They bear witness and bug him."))
      .toEqual([]);
    expect(categories("She trains the dog."))
      .toEqual([["dog", "dog"]]);
    expect(categories("The duck swims. The fish leaps."))
      .toEqual([["duck", "bird"], ["fish", "aquatic"]]);
  });

  it("fences bare ambiguous nouns, keeps qualified forms", () => {
    expect(categories(
      "The kid, calf muscle, baseball bat, and computer mouse."))
      .toEqual([]);
    expect(categories(
      "A goat kid, a bat flies, and a mouse runs."))
      .toEqual([["goat kid", "farm-animal"],
        ["a bat", "small-mammal"], ["mouse", "small-mammal"]]);
    expect(categories("A seal swims. She seals the envelope."))
      .toEqual([["A seal", "aquatic"]]);
    expect(categories(
      "A tower crane lifts steel. A crane flies over the marsh."))
      .toEqual([["A crane", "bird"]]);
  });

  it("fences idiom compounds, keeps literal-looking animals", () => {
    expect(categories(
      "The cat burglar, dog days, bear market, loan shark, " +
      "snake oil, and rat race.")).toEqual([]);
    expect(categories(
      "A black sheep grazes. A dark horse waits. " +
      "The elephant in the room trumpets."))
      .toEqual([["sheep", "farm-animal"],
        ["grazes", "animal-action"], ["horse", "horse-equine"],
        ["elephant", "wild-mammal"]]);
  });

  it("does not let a fence word cross a sentence boundary", () => {
    expect(categories("A dog. Park the horse by the gate."))
      .toEqual([["dog", "dog"], ["horse", "horse-equine"]]);
  });

  it("reads declared labels and working wording", () => {
    const cue = classifyScreenplayAnimalText(
      "PET: grey rabbit", { elementType: "centered" });
    expect(cue[0]).toMatchObject({
      category: "animal-cue", label: "pet",
      detail: "grey rabbit",
    });
    const working = classifyScreenplayAnimalText(
      "The service dog and the police horse wait.",
      { elementType: "action" });
    expect(working.map((m) => [m.evidence, m.label])).toEqual([
      ["service dog", "service dog"],
      ["police horse", "police horse"],
    ]);
    const barnCat = classifyScreenplayAnimalText(
      "A barn cat sleeps.", { elementType: "action" });
    expect(barnCat[0]).toMatchObject({
      category: "cat", species: "cat", label: "barn cat",
      verb: "sleep",
    });
  });

  it("reads bare ANIMAL as a cue only in uppercase", () => {
    expect(categories("ANIMAL waits by the gate."))
      .toEqual([["ANIMAL", "animal-cue"]]);
    expect(categories("The animal waits. A pet sleeps."))
      .toEqual([["The animal", "generic-animal"],
        ["A pet", "generic-animal"]]);
    expect(categories("Mara pets the dog."))
      .toEqual([["dog", "dog"]]);
    expect(categories("ANIMAL HANDLER waits.")).toEqual([]);
  });

  it("longest phrase wins and species / breed read from the phrase", () => {
    const breeds = classifyScreenplayAnimalText(
      "A German shepherd and a tabby cat wait.",
      { elementType: "action" });
    expect(breeds.map((m) => [m.evidence, m.category,
      m.species, m.breed])).toEqual([
      ["German shepherd", "dog", "dog", "german shepherd"],
      ["tabby cat", "cat", "cat", "tabby cat"],
    ]);
    expect(categories("A sea lion and a lion rest."))
      .toEqual([["sea lion", "aquatic"], ["lion", "wild-mammal"]]);
    expect(categories("Paw prints and a wagging tail."))
      .toEqual([["Paw prints", "animal-sign"],
        ["wagging tail", "animal-part"]]);
    expect(categories("A seal pup rests on the ice."))
      .toEqual([["seal pup", "aquatic"]]);
    const grouped = classifyScreenplayAnimalText(
      "A robin and a tiger wait.", { elementType: "action" });
    expect(grouped.map((m) => m.species)).toEqual(["robin", "tiger"]);
  });

  it("reads colour and modifiers before, inside, and after", () => {
    const [horse] = classifyScreenplayAnimalText(
      "A hungry old brown horse waits.", { elementType: "action" });
    expect(horse).toMatchObject({
      colour: "brown", modifiers: ["hungry", "old"],
    });
    const [cat] = classifyScreenplayAnimalText(
      "The cat is ginger.", { elementType: "action" });
    expect(cat.colour).toBe("ginger");
    const [dog] = classifyScreenplayAnimalText(
      "The dog, wet and muddy, waits.", { elementType: "action" });
    expect(dog.modifiers).toEqual(["wet", "muddy"]);
    const plain = classifyScreenplayAnimalText(
      "Mara in black feeds a dog.", { elementType: "action" });
    expect(plain).toHaveLength(1);
    expect(plain[0].colour).toBeNull();
    expect(plain[0].verb).toBe("feed");
  });

  it("reads place before and after, and the nearest handler", () => {
    const [dog] = classifyScreenplayAnimalText(
      "By the gate, the handler waits with a dog.",
      { elementType: "action" });
    expect(dog).toMatchObject({
      evidence: "dog", place: "gate", handler: "handler",
    });
    const [cow] = classifyScreenplayAnimalText(
      "A farmer feeds the cow in the pasture.",
      { elementType: "action" });
    expect(cow).toMatchObject({
      place: "pasture", handler: "farmer", verb: "feed",
    });
    const [cat] = classifyScreenplayAnimalText(
      "A veterinarian examines the cat on the table.",
      { elementType: "action" });
    expect(cat).toMatchObject({
      place: "table", handler: "veterinarian", verb: "examine",
    });
  });

  it("lemmatises animal verbs before and after the animal", () => {
    const mentions = classifyScreenplayAnimalText(
      "Jon fed the horse. The birds flew. Dogs bark. " +
      "Feed the cat.",
      { elementType: "action" });
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("horse")?.verb).toBe("feed");
    expect(byEvidence.get("birds")?.verb).toBe("fly");
    expect(byEvidence.get("Dogs")?.verb).toBe("bark");
    expect(byEvidence.get("bark")?.verb).toBe("bark");
    expect(byEvidence.get("cat")?.verb).toBe("feed");
  });

  it("reads written names, groups, and explicit quantities", () => {
    const named = classifyScreenplayAnimalText(
      "Biscuit the black dog waits. A cat named Miso sleeps. " +
      "A dog (Rex) rests.",
      { elementType: "action" });
    expect(named.map((m) => [m.evidence, m.name])).toEqual([
      ["dog", "Biscuit"], ["cat", "Miso"], ["dog", "Rex"],
    ]);
    expect(named[0].colour).toBe("black");
    const grouped = classifyScreenplayAnimalText(
      "A flock of white birds crosses over the field. " +
      "Two spotted dogs wait. A pair of horses stands. " +
      "A dozen bees circle.",
      { elementType: "action" });
    expect(grouped.map((m) => [m.evidence, m.group,
      m.quantity])).toEqual([
      ["birds", "flock", null],
      ["dogs", null, 2],
      ["horses", "pair", 2],
      ["bees", "dozen", 12],
    ]);
    expect(grouped[0]).toMatchObject({
      colour: "white", place: "field",
    });
  });

  it("reads detail after colon, dash, parenthesis, and of", () => {
    const detailOf = (text: string) =>
      classifyScreenplayAnimalText(text,
        { elementType: "action" })[0]?.detail;
    expect(detailOf("A dog: black, wet, waiting."))
      .toBe("black, wet, waiting");
    expect(detailOf("A cat — grey and shy."))
      .toBe("grey and shy");
    expect(detailOf("A rabbit (Biscuit) waits.")).toBe("Biscuit");
    expect(detailOf("A dog waits.")).toBeNull();
    const prey = classifyScreenplayAnimalText(
      "A bird of prey circles.", { elementType: "action" });
    expect(prey[0]).toMatchObject({
      evidence: "bird of prey", species: "bird", detail: null,
      verb: "circle",
    });
  });

  it("masks notes and emphasis while keeping spans exact", () => {
    const text = "A **black** dog [[check the cat]] waits.";
    const mentions = classifyScreenplayAnimalText(text,
      { elementType: "action" });
    expect(mentions).toHaveLength(1);
    expect(mentions[0].evidence).toBe("dog");
    expect(text.slice(mentions[0].start, mentions[0].end))
      .toBe("dog");
    expect(mentions[0].colour).toBe("black");
  });

  it("marks sentence-opening and uppercase forms declared", () => {
    const mentions = classifyScreenplayAnimalText(
      "Dogs bark. A BLACK HORSE waits. Mara sees a cat.",
      { elementType: "action" });
    expect(mentions.map((m) => [m.evidence, m.form, m.casing]))
      .toEqual([
        ["Dogs", "declared", "capitalised"],
        ["bark", "prose", "lowercase"],
        ["HORSE", "declared", "uppercase"],
        ["cat", "prose", "lowercase"],
      ]);
  });

  it("reads parts, signs, and actions, and fences their lookalikes", () => {
    const parts = classifyScreenplayAnimalText(
      "The horse's mane and the cat's whiskers.",
      { elementType: "action" });
    expect(parts.map((m) => [m.evidence, m.category, m.part]))
      .toEqual([
        ["horse's mane", "animal-part", "mane"],
        ["cat's whiskers", "animal-part", "whisker"],
      ]);
    const signs = classifyScreenplayAnimalText(
      "Paw prints mark the mud. A nest sits in the tree.",
      { elementType: "action" });
    expect(signs.map((m) => [m.evidence, m.sign])).toEqual([
      ["Paw prints", "tracks"], ["A nest", "nest"],
    ]);
    expect(signs[1].place).toBe("tree");
    const actions = classifyScreenplayAnimalText(
      "The dog barks and wags its tail.",
      { elementType: "action" });
    expect(actions.map((m) => [m.evidence, m.category, m.verb]))
      .toEqual([
        ["dog", "dog", "bark"],
        ["barks", "animal-action", "bark"],
        ["wags its tail", "animal-action", "wag"],
      ]);
    expect(categories("A fur coat and tail lights.")).toEqual([]);
    expect(categories("The engine purrs. The cat purrs."))
      .toEqual([["cat", "cat"], ["purrs", "animal-action"]]);
  });
});

describe("options, empty scripts, and purity", () => {
  it("can drop generic mentions, parts, signs, and actions", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "EXT. YARD - DAY" },
        { type: "action",
          text: "The animal waits. A wagging tail thumps. " +
            "Paw prints mark the mud. It barks. A dog waits." },
      ],
    };
    expect(buildScreenplayAnimalDepthReport(script)
      .mentions.map((m) => m.category))
      .toEqual(["generic-animal", "animal-part", "animal-sign",
        "animal-action", "dog"]);
    expect(buildScreenplayAnimalDepthReport(script, {
      includeGenericAnimalMentions: false,
      includeAnimalParts: false,
      includeAnimalSigns: false,
      includeAnimalActions: false,
    }).mentions.map((m) => m.category)).toEqual(["dog"]);
    expect(classifyScreenplayAnimalText("The animal waits.", {
      elementType: "action",
      includeGenericAnimalMentions: false,
    })).toEqual([]);
    // The verb stays on the named animal either way.
    const dog = classifyScreenplayAnimalText("The dog barks.", {
      elementType: "action",
      includeAnimalActions: false,
    });
    expect(dog).toHaveLength(1);
    expect(dog[0].verb).toBe("bark");
  });

  it("reports an empty script in the same neutral terms", () => {
    const result = buildScreenplayAnimalDepthReport({
      titlePage: [], elements: [],
    });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, mentions: 0, sceneCoverage: 0,
      firstMention: null, meanGapElements: null,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("no-animal-language");
    expect(renderScreenplayAnimalDepthReport(result))
      .toContain("Mentions: 0");
  });

  it("places mentions as no-scene when there are no headings", () => {
    const result = buildScreenplayAnimalDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "A black dog waits." },
        { type: "centered", text: "ANIMAL: grey cat" },
      ],
    });
    expect(result.summary.noScenes).toBe(3);
    expect(result.mentions.every(
      (m) => m.placement === "no-scene" && m.sceneIndex === null))
      .toBe(true);
    expect(result.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("raises the uncovered-run observation at the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "EXT. YARD - DAY" },
      { type: "action", text: "A dog waits." },
    ];
    for (let i = 0; i < 4; i++) {
      elements.push(
        { type: "scene_heading", text: `INT. ROOM ${i} - DAY` },
        { type: "action", text: "Mara hums." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayAnimalDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.observations.map((o) => o.code))
      .toContain("uncovered-run");
    const raised = buildScreenplayAnimalDepthReport(script, {
      uncoveredRunThreshold: 5,
    });
    expect(raised.observations.map((o) => o.code))
      .not.toContain("uncovered-run");
  });

  it("clamps excerpt length and keeps excerpts one line", () => {
    expect(screenplayAnimalExcerpt("A  black\ndog   waits."))
      .toBe("A black dog waits.");
    const long = screenplayAnimalExcerpt(
      "word ".repeat(100), 20);
    expect(long.length).toBeLessThanOrEqual(20);
    expect(long.endsWith("…")).toBe(true);
    const result = buildScreenplayAnimalDepthReport(SCRIPT, {
      excerptChars: 20,
    });
    expect(result.mentions.every(
      (m) => m.excerpt.length <= 20)).toBe(true);
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayAnimalDepthReport(SCRIPT);
    classifyScreenplayAnimalText("A black dog waits.",
      { elementType: "action" });
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("exports a consistent lexicon and taxonomy", () => {
    expect(SCREENPLAY_ANIMAL_CATEGORY_DEFS.map((d) => d.category))
      .toEqual([...SCREENPLAY_ANIMAL_CATEGORIES]);
    for (const phraseEntry of SCREENPLAY_ANIMAL_PHRASES) {
      expect(SCREENPLAY_ANIMAL_CATEGORIES)
        .toContain(phraseEntry.category);
      expect(phraseEntry.phrases.length).toBeGreaterThan(0);
      if (phraseEntry.label !== undefined) {
        expect(SCREENPLAY_ANIMAL_LABELS).toContain(phraseEntry.label);
      }
      if (phraseEntry.place !== undefined) {
        expect(SCREENPLAY_ANIMAL_PLACES).toContain(phraseEntry.place);
      }
    }
    const lemmas = SCREENPLAY_ANIMAL_VERBS.map((v) => v.lemma);
    expect(new Set(lemmas).size).toBe(lemmas.length);
    expect(lemmas).toContain("bark");
    expect(new Set(SCREENPLAY_ANIMAL_GROUPS).size)
      .toBe(SCREENPLAY_ANIMAL_GROUPS.length);
    expect(new Set(SCREENPLAY_ANIMAL_HANDLERS).size)
      .toBe(SCREENPLAY_ANIMAL_HANDLERS.length);
  });
});
