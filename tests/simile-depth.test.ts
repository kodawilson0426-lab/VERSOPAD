// Simile depth analyzer tests (wave 29, lane 2).
// Fixtures are hand-computed: comparison constructions from the
// authored catalog after the literal fences have had their say,
// tenor and vehicle wording by the stated span rule, and declared
// instances read at their stated wording. The descriptive rule is
// asserted mechanically: no graded keys and no error language
// anywhere in the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  SIMILE_DEPTH_FEATURES,
  SIMILE_DEPTH_FEATURE_IDS,
  SIMILE_GROUNDS,
  SIMILE_KINDS,
  SIMILE_KIND_IDS,
  SIMILE_LITERAL_FENCES,
  SIMILE_SHAPES,
  SIMILE_SHAPE_IDS,
  SIMILE_SIGNALS,
  SIMILE_SIGNAL_IDS,
  SIMILE_VEHICLE_FIELDS,
  SIMILE_VEHICLE_WORDS,
  analyzeDeclaredSimiles,
  analyzeSimileDepth,
  analyzeSimileFraming,
  analyzeSimileInstances,
  analyzeSimileInventory,
  analyzeSimileShapes,
  analyzeSimileSystem,
  analyzeSimileTenorVehicle,
  catalogSimileForWord,
  catalogSimileGroundForWord,
  catalogSimileVehicleForWord,
  getSimileDepthFeature,
  getSimileKind,
  getSimileShape,
  getSimileSignal,
  getSimileVehicleWord,
  normalizeSimileWord,
  normalizeSimileWords,
  renderSimileDepthMarkdown,
  simileIdForName,
  simileWordBases,
  simileWordsMeet,
  type SimileDepthInput,
} from "../src/engine/simileDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: SimileDepthInput = {
  lines: [
    { text: "her voice sounds like a bell over the water", section: "Verse", voice: "A" },
    { text: "grief like a stone in the pocket", section: "Verse", voice: "A" },
    { text: "the road was as patient as stone", section: "Verse", voice: "A" },
    { text: "cold as river water, she waited", section: "Hook", voice: "B" },
    { text: "as if the house were listening", section: "Hook", voice: "B" },
    { text: "nothing like the summer before", section: "Hook", voice: "B" },
    { text: "I like the rain and worked as a teacher", section: "Verse", voice: "A" },
    { text: "as I walked home, the bell rang like a heart", section: "Verse", voice: "A" },
    { text: "a key is to a lock as a word is to silence", section: "Hook", voice: "B" },
    { text: "braver than a lion, kinder than her mother", section: "Hook", voice: "B" },
    { text: "imagine a door, almost like home", section: "Verse", voice: "A" },
    { text: "her voice like a bell again", section: "Verse", voice: "A" },
  ],
  declaredInstances: [
    {
      name: "grief stone",
      forms: ["grief like a stone"],
      plainForms: ["grief was heavy"],
      tenor: "grief",
      vehicle: "stone",
      kind: "like-construction",
    },
    { name: "absent hope flame", forms: ["hope like a flame"], tenor: "hope", vehicle: "flame" },
    { name: "voice bell", forms: ["voice like a bell"], vehicle: "bell" },
  ],
};

describe("catalog", () => {
  it("carries unique signals with readings and counter-readings", () => {
    expect(new Set(SIMILE_SIGNAL_IDS).size).toBe(SIMILE_SIGNALS.length);
    for (const signal of SIMILE_SIGNALS) {
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.length).toBeGreaterThan(0);
      expect(signal.counterReading.length).toBeGreaterThan(0);
      expect(SIMILE_KIND_IDS).toContain(signal.kind);
      expect(getSimileSignal(signal.id)).toBe(signal);
    }
    expect(getSimileSignal("no-such-signal")).toBeNull();
  });

  it("carries unique vehicle words and grounds with counter-readings", () => {
    const vehicleIds = SIMILE_VEHICLE_WORDS.map((word) => word.id);
    expect(new Set(vehicleIds).size).toBe(vehicleIds.length);
    for (const word of SIMILE_VEHICLE_WORDS) {
      expect(SIMILE_VEHICLE_FIELDS).toContain(word.field);
      expect(word.counterReading.length).toBeGreaterThan(0);
      expect(getSimileVehicleWord(word.id)).toBe(word);
    }
    const groundIds = SIMILE_GROUNDS.map((ground) => ground.id);
    expect(new Set(groundIds).size).toBe(groundIds.length);
    for (const ground of SIMILE_GROUNDS) {
      expect(ground.reading.length).toBeGreaterThan(0);
      expect(ground.counterReading.length).toBeGreaterThan(0);
    }
  });

  it("names features, kinds, fences, and shapes with stated rules", () => {
    expect(SIMILE_DEPTH_FEATURE_IDS).toEqual([
      "signal-inventory",
      "candidate-instances",
      "tenor-and-vehicle",
      "framing-and-voice",
      "declared-instances",
      "system-and-shapes",
    ]);
    for (const feature of SIMILE_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(getSimileDepthFeature(feature.id)).toBe(feature);
    }
    expect(SIMILE_KIND_IDS).toEqual([
      "like-construction",
      "as-construction",
      "analogy",
      "framing",
    ]);
    for (const kind of SIMILE_KINDS) {
      expect(getSimileKind(kind.id)).toBe(kind);
      expect(kind.counterReading.length).toBeGreaterThan(0);
    }
    expect(SIMILE_LITERAL_FENCES).toContain("preference-verb");
    expect(SIMILE_LITERAL_FENCES).toContain("temporal-as");
    expect(new Set(SIMILE_SHAPE_IDS).size).toBe(SIMILE_SHAPES.length);
    for (const shape of SIMILE_SHAPES) {
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(getSimileShape(shape.id)).toBe(shape);
    }
  });

  it("reads words by form family with derived-kin guards", () => {
    expect(normalizeSimileWord("  Bell’s ")).toBe("bell");
    expect(normalizeSimileWords("Cold, as ICE!")).toEqual(["cold", "as", "ice"]);
    expect(simileIdForName("Moon Door")).toBe("moon-door");
    expect(simileWordBases("resembled")).toContain("resemble");
    expect(simileWordsMeet("resembled", "resemble")).toBe(true);
    expect(simileWordsMeet("stones", "stone")).toBe(true);
    expect(simileWordsMeet("likely", "like")).toBe(false);
    expect(simileWordsMeet("likeness", "like")).toBe(false);
    expect(simileWordsMeet("as", "as")).toBe(true);
    expect(simileWordsMeet("as", "ask")).toBe(false);
    expect(catalogSimileForWord("like")?.id).toBe("like");
    expect(catalogSimileForWord("unlike")?.id).toBe("unlike");
    expect(catalogSimileVehicleForWord("stones")?.field).toBe("nature");
    expect(catalogSimileVehicleForWord("bell")?.field).toBe("object");
    expect(catalogSimileGroundForWord("cold")?.family).toBe("sensory");
    expect(catalogSimileGroundForWord("patient")?.family).toBe("motion");
  });
});

describe("signal inventory", () => {
  it("counts present signals, kinds, and stances in the fixture", () => {
    const inventory = analyzeSimileInventory(FIXTURE);
    expect(inventory.writtenLineCount).toBe(12);
    expect(inventory.constructionCount).toBe(11);
    expect(inventory.framingOccurrenceCount).toBe(1);
    expect(inventory.occurrenceCount).toBe(12);
    expect(inventory.instanceCount).toBe(11);
    expect(inventory.literalUseCount).toBe(4);
    expect(inventory.kindCounts).toEqual([
      { kind: "like-construction", signalCount: 4, occurrenceCount: 6, instanceCount: 6 },
      { kind: "as-construction", signalCount: 3, occurrenceCount: 3, instanceCount: 3 },
      { kind: "analogy", signalCount: 2, occurrenceCount: 2, instanceCount: 2 },
      { kind: "framing", signalCount: 1, occurrenceCount: 1, instanceCount: 1 },
    ]);
    expect(inventory.stanceCounts).toEqual([
      { stance: "hedge", count: 1 },
      { stance: "intensifying", count: 0 },
      { stance: "hypothetical", count: 2 },
      { stance: "negating", count: 1 },
    ]);
    expect(inventory.fenceCounts).toEqual([
      { fence: "preference-verb", count: 1 },
      { fence: "temporal-as", count: 1 },
      { fence: "role-as", count: 1 },
      { fence: "literal-comparative", count: 1 },
    ]);
  });

  it("summarizes a single signal with its vehicles and standings", () => {
    const inventory = analyzeSimileInventory(FIXTURE);
    const like = inventory.signals.find((s) => s.signalId === "like");
    expect(like?.occurrenceCount).toBe(3);
    expect(like?.firstWrittenIndex).toBe(1);
    expect(like?.lastWrittenIndex).toBe(11);
    expect(like?.vehicleHeadWords).toEqual(["stone", "heart", "bell"]);
    expect(like?.voices).toEqual(["A"]);
    const nothing = inventory.signals.find((s) => s.signalId === "nothing-like");
    expect(nothing?.negatedCount).toBe(1);
    expect(nothing?.stance).toBe("negating");
  });

  it("reads a text block and blank-line stanzas", () => {
    const inventory = analyzeSimileInventory(
      "grief like a stone\n\ncold as ice\nplain words",
    );
    expect(inventory.writtenLineCount).toBe(3);
    expect(inventory.stanzaCount).toBe(2);
    expect(inventory.constructionCount).toBe(2);
  });

  it("describes an empty piece and a plain piece as they stand", () => {
    const empty = analyzeSimileDepth("");
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.inventory.constructionCount).toBe(0);
    expect(empty.shapes.matches).toEqual([]);
    const plain = analyzeSimileDepth(["plain words on a table", "more plain words"]);
    expect(plain.inventory.constructionCount).toBe(0);
    expect(plain.shapes.matches.map((m) => m.shapeId)).toEqual([
      "no-catalogued-signal",
    ]);
  });

  it("keeps the longer wording where signals overlap", () => {
    const analysis = analyzeSimileDepth(["grief sort of like a stone"]);
    expect(analysis.inventory.constructionCount).toBe(1);
    expect(analysis.inventory.framingOccurrenceCount).toBe(0);
    expect(analysis.tenorVehicle.constructions[0].signalId).toBe("sort-of-like");
    expect(analysis.tenorVehicle.constructions[0].stance).toBe("hedge");
    expect(analysis.tenorVehicle.constructions[0].tenorWording).toBe("grief");
  });

  it("counts negated wording without reading it as likening", () => {
    const analysis = analyzeSimileDepth(["nothing like home"]);
    expect(analysis.inventory.constructionCount).toBe(1);
    expect(analysis.inventory.negatedOccurrenceCount).toBe(1);
    expect(analysis.instances.instances[0].shape).toBe("negated-wording");
    expect(analysis.instances.instances[0].kinds).toEqual([]);
    expect(analysis.instances.negatedOnlyCount).toBe(1);
  });

  it("reads quotation and emphasis marks around a marker", () => {
    const quoted = analyzeSimileDepth(['"grief like a stone," she said']);
    expect(quoted.tenorVehicle.constructions[0].quoted).toBe(true);
    const emphasised = analyzeSimileDepth(["grief *like* a stone"]);
    expect(emphasised.tenorVehicle.constructions[0].emphasised).toBe(true);
  });
});

describe("literal fences", () => {
  it("fences literal like and as uses by their stated rules", () => {
    const lines = [
      "I like tea",
      "she likes tea",
      "would you like tea",
      "I would like to leave",
      "I feel like running",
      "Like, we left early",
      "like-minded neighbours",
      "as soon as the bell rang",
      "as long as you stay",
      "as well as the road",
      "as much as a stone",
      "such as bells and keys",
      "the same as before",
      "worked as a teacher",
      "as of monday",
      "as it was late, we left",
      "as she walked, rain fell",
      "taller than her mother",
      "more than 3 bells",
      "the way home",
    ];
    const inventory = analyzeSimileInventory(lines);
    expect(inventory.constructionCount).toBe(0);
    expect(inventory.literalUseCount).toBe(lines.length);
    expect(inventory.literalUses.map((use) => use.fence)).toEqual([
      "preference-verb",
      "preference-verb",
      "preference-verb",
      "preference-verb",
      "inclination",
      "discourse-like",
      "compound-like",
      "temporal-as",
      "temporal-as",
      "addition",
      "quantity",
      "exemplification",
      "identity",
      "role-as",
      "formulaic-as",
      "causal-as",
      "temporal-as",
      "literal-comparative",
      "quantity",
      "manner-noun",
    ]);
    for (const use of inventory.literalUses) {
      expect(use.counterReading.length).toBeGreaterThan(0);
      expect(use.evidence).toContain(use.fence);
    }
    const shapes = analyzeSimileShapes(lines);
    expect(shapes.matches.map((m) => m.shapeId)).toContain("literal-fences-only");
  });

  it("does not fence a stated likeness that shares the wording", () => {
    const analysis = analyzeSimileDepth([
      "she looks like her mother",
      "it feels like a stone",
      "grief as a stone",
    ]);
    expect(analysis.inventory.constructionCount).toBe(3);
    expect(analysis.inventory.literalUseCount).toBe(0);
    expect(
      analysis.tenorVehicle.constructions.map((c) => c.signalId),
    ).toEqual(["sense-verb-like", "sense-verb-like", "as-vehicle"]);
  });
});

describe("candidate instances", () => {
  it("shapes each fixture line by its constructions", () => {
    const instances = analyzeSimileInstances(FIXTURE);
    expect(instances.instanceCount).toBe(11);
    expect(instances.plainLineCount).toBe(1);
    expect(instances.instances.map((i) => i.shape)).toEqual([
      "like-simile",
      "like-simile",
      "as-simile",
      "as-simile",
      "hypothetical-analogy",
      "negated-wording",
      "like-simile",
      "proportional-analogy",
      "comparative-analogy",
      "like-simile",
      "like-simile",
    ]);
    expect(instances.negatedOnlyCount).toBe(1);
  });

  it("names a mixed-construction line by both kinds", () => {
    const instances = analyzeSimileInstances(["grief like a stone, cold as ice"]);
    expect(instances.instances[0].shape).toBe("mixed-constructions");
    expect(instances.instances[0].kinds).toEqual([
      "like-construction",
      "as-construction",
    ]);
    expect(instances.mixedKindCount).toBe(1);
  });

  it("caps listed instances while keeping the count exact", () => {
    const lines = Array.from({ length: 30 }, () => "grief like a stone");
    const instances = analyzeSimileInstances(lines);
    expect(instances.instanceCount).toBe(30);
    expect(instances.listedInstanceCount).toBe(24);
    expect(instances.omittedInstanceCount).toBe(6);
    const inventory = analyzeSimileInventory(lines);
    const like = inventory.signals.find((s) => s.signalId === "like");
    expect(like?.occurrenceCount).toBe(30);
    expect(like?.listedOccurrenceCount).toBe(24);
    expect(like?.omittedOccurrenceCount).toBe(6);
  });
});

describe("tenor and vehicle as wording", () => {
  it("reads tenor, vehicle, ground, and fields in the fixture", () => {
    const reading = analyzeSimileTenorVehicle(FIXTURE);
    expect(reading.constructionCount).toBe(11);
    const [sense, grief, road, cold, asIf] = reading.constructions;
    expect(sense.tenorWording).toBe("her voice");
    expect(sense.tenorHeadWord).toBe("voice");
    expect(sense.tenorField).toBe("body");
    expect(sense.vehicleHeadWord).toBe("bell");
    expect(sense.vehicleField).toBe("object");
    expect(sense.groundWording).toBe("sounds");
    expect(sense.fieldRelation).toBe("different-fields");
    expect(grief.tenorHeadWord).toBe("grief");
    expect(grief.tenorField).toBe("abstraction");
    expect(grief.vehicleWording).toBe("a stone in the pocket");
    expect(grief.vehicleHeadWord).toBe("stone");
    expect(road.groundWording).toBe("patient");
    expect(road.groundId).toBe("patient");
    expect(road.groundFamily).toBe("motion");
    expect(road.tenorHeadWord).toBe("road");
    expect(cold.signalId).toBe("adjective-as");
    expect(cold.groundId).toBe("cold");
    expect(cold.vehicleHeadWord).toBe("river");
    expect(asIf.tenorWording).toBeNull();
    expect(asIf.vehicleHeadWord).toBe("house");
    expect(reading.withGroundCount).toBe(4);
  });

  it("reads proportional and comparative wording with its ground", () => {
    const reading = analyzeSimileTenorVehicle(FIXTURE);
    const proportional = reading.constructions.find(
      (c) => c.signalId === "proportional",
    );
    expect(proportional?.tenorWording).toBe("a key");
    expect(proportional?.tenorHeadWord).toBe("key");
    expect(proportional?.vehicleHeadWord).toBe("word");
    const comparative = reading.constructions.find(
      (c) => c.signalId === "comparative-than",
    );
    expect(comparative?.groundWording).toBe("braver");
    expect(comparative?.groundId).toBe("brave");
    expect(comparative?.vehicleHeadWord).toBe("lion");
    expect(comparative?.vehicleField).toBe("animal");
  });

  it("honours a stated span window", () => {
    const reading = analyzeSimileTenorVehicle({
      lines: ["her voice sounds like a bell over the water"],
      spanWindowWords: 2,
    });
    expect(reading.spanWindowWords).toBe(2);
    expect(reading.constructions[0].vehicleWording).toBe("a bell");
    expect(reading.constructions[0].tenorWording).toBe("her voice");
  });

  it("counts fields, relations, pairs, and grounds as wording", () => {
    const reading = analyzeSimileTenorVehicle(FIXTURE);
    expect(
      reading.vehicleFieldCounts.find((row) => row.field === "nature")?.count,
    ).toBe(3);
    expect(
      reading.relationCounts.find((row) => row.relation === "different-fields")
        ?.count,
    ).toBeGreaterThan(0);
    const bell = reading.vehicles.find((row) => row.headWord === "bell");
    expect(bell?.constructionCount).toBe(2);
    expect(bell?.counterpartHeadWords).toEqual(["voice"]);
    const pair = reading.pairs.find(
      (row) => row.tenorHeadWord === "voice" && row.vehicleHeadWord === "bell",
    );
    expect(pair?.constructionCount).toBe(2);
    expect(pair?.writtenIndices).toEqual([0, 11]);
    expect(reading.grounds.map((row) => row.groundId)).toContain("patient");
  });

  it("reads analogy phrases and manner clauses as constructions", () => {
    const reading = analyzeSimileTenorVehicle([
      "it resembles a bell",
      "grief similar to winter",
      "hope akin to a river",
      "the room reminiscent of rain",
      "compared to a stone, grief stayed",
      "she moved in the manner of a river",
      "she left just as rain began",
      "grief the way you left",
      "think of grief as a stone",
    ]);
    expect(reading.constructions.map((c) => c.signalId)).toEqual([
      "resembles",
      "similar-to",
      "akin-to",
      "reminiscent-of",
      "compared-to",
      "in-the-manner-of",
      "just-as",
      "the-way",
      "think-of-as",
    ]);
    const think = reading.constructions[8];
    expect(think.tenorWording).toBe("grief");
    expect(think.vehicleHeadWord).toBe("stone");
    expect(think.stance).toBe("hypothetical");
  });
});

describe("framing and voice", () => {
  it("reads framing stance and company in the fixture", () => {
    const framing = analyzeSimileFraming(FIXTURE);
    expect(framing.framingOccurrenceCount).toBe(1);
    expect(framing.hedgeCount).toBe(1);
    expect(framing.hypotheticalCount).toBe(2);
    expect(framing.negatingCount).toBe(1);
    expect(framing.framingNearConstructionCount).toBe(1);
    expect(framing.framingAloneCount).toBe(0);
  });

  it("profiles voices and sections by kind", () => {
    const framing = analyzeSimileFraming(FIXTURE);
    const voiceA = framing.voices.find((row) => row.label === "A");
    const voiceB = framing.voices.find((row) => row.label === "B");
    expect(voiceA?.constructionCount).toBe(6);
    expect(voiceB?.constructionCount).toBe(5);
    expect(
      voiceA?.kindCounts.find((row) => row.kind === "like-construction")?.count,
    ).toBe(5);
    expect(framing.sections.map((row) => row.label)).toEqual(["Verse", "Hook"]);
    expect(framing.unlabelledOccurrenceCount).toBe(0);
  });

  it("keeps unlabelled lines unlabelled and honours the line window", () => {
    const lines = ["imagine a door", "plain words", "grief like a stone"];
    const near = analyzeSimileFraming(lines);
    expect(near.framingNearConstructionCount).toBe(0);
    expect(near.framingAloneCount).toBe(1);
    expect(near.voices).toEqual([]);
    expect(near.unlabelledOccurrenceCount).toBe(2);
    const wide = analyzeSimileFraming({ lines, lineWindow: 2 });
    expect(wide.framingNearConstructionCount).toBe(1);
  });
});

describe("declared instances", () => {
  it("reads declarations against the page", () => {
    const declared = analyzeDeclaredSimiles(FIXTURE);
    expect(declared.declaredCount).toBe(3);
    expect(declared.presentCount).toBe(2);
    expect(declared.absentCount).toBe(1);
    const [grief, hope, bell] = declared.readings;
    expect(grief.status).toBe("present");
    expect(grief.writtenIndices).toEqual([1]);
    expect(grief.plainStatus).toBe("absent");
    expect(grief.tenorStatus).toBe("nearby");
    expect(grief.vehicleStatus).toBe("nearby");
    expect(grief.statedKind).toBe("like-construction");
    expect(grief.statedKindPresent).toBe(true);
    expect(hope.status).toBe("absent");
    expect(hope.tenorStatus).toBe("absent");
    expect(bell.status).toBe("present");
    expect(bell.writtenIndices).toEqual([11]);
    expect(bell.plainStatus).toBe("not-stated");
    expect(declared.undeclaredInstanceCount).toBe(9);
  });

  it("names no declarations plainly", () => {
    const declared = analyzeDeclaredSimiles(["grief like a stone"]);
    expect(declared.declaredCount).toBe(0);
    expect(declared.undeclaredInstanceCount).toBe(1);
    expect(declared.notes.join(" ")).toContain("No comparison was declared");
  });
});

describe("system and shapes", () => {
  it("reads meetings, groups, thirds, and the crowded line", () => {
    const system = analyzeSimileSystem(FIXTURE);
    expect(system.presentKinds).toEqual([
      "like-construction",
      "as-construction",
      "analogy",
    ]);
    expect(system.meetingCount).toBe(0);
    expect(system.isolatedKinds).toEqual([
      "like-construction",
      "as-construction",
      "analogy",
    ]);
    expect(system.thirds.map((third) => third.instanceCount)).toEqual([4, 3, 4]);
    expect(system.crowdedLine).toEqual({ writtenIndex: 0, constructionCount: 1 });
    const mixed = analyzeSimileSystem(["grief like a stone, cold as ice"]);
    expect(mixed.meetingCount).toBe(1);
    expect(mixed.groups).toEqual([["like-construction", "as-construction"]]);
    expect(mixed.isolatedKinds).toEqual([]);
  });

  it("names returns, repeats, and transitions", () => {
    const system = analyzeSimileSystem(FIXTURE);
    const bell = system.returningVehicles.find((entry) => entry.id === "bell");
    expect(bell?.occurrenceCount).toBe(2);
    expect(bell?.firstWrittenIndex).toBe(0);
    expect(bell?.lastWrittenIndex).toBe(11);
    expect(bell?.longestAbsenceLines).toBe(10);
    expect(system.returningSignals.map((entry) => entry.id)).toContain("like");
    expect(system.kindSuccession.length).toBeGreaterThan(0);
    expect(
      system.kindSuccession.reduce((sum, row) => sum + row.count, 0),
    ).toBe(9);
  });

  it("matches the fixture shapes by their stated rules", () => {
    const shapes = analyzeSimileShapes(FIXTURE);
    expect(shapes.matches.map((m) => m.shapeId)).toEqual([
      "returning-vehicle",
      "vehicle-field-system",
      "mixed-constructions",
      "hypothetical-analogy",
      "proportional-analogy",
      "negative-simile",
      "framed-comparison",
      "declared-instance-absent",
      "candidate-nobody-declared",
    ]);
    for (const match of shapes.matches) {
      expect(match.reasons.length).toBeGreaterThan(0);
      expect(match.definition).toBe(getSimileShape(match.shapeId)?.definition);
    }
  });

  it("matches single, late, refrain, and led-piece shapes", () => {
    expect(
      analyzeSimileShapes(["grief like a stone"]).matches.map((m) => m.shapeId),
    ).toContain("single-simile");
    const late = analyzeSimileShapes([
      "plain one",
      "plain two",
      "plain three",
      "plain four",
      "grief like a stone",
      "hope like a flame",
    ]);
    expect(late.matches.map((m) => m.shapeId)).toContain("late-simile");
    expect(late.matches.map((m) => m.shapeId)).toContain("like-led-piece");
    const refrain = analyzeSimileShapes([
      "grief like a stone",
      "hope like a stone",
      "fear like a stone",
    ]);
    expect(refrain.matches.map((m) => m.shapeId)).toContain("refrain-simile");
    expect(refrain.matches.map((m) => m.shapeId)).toContain("returning-vehicle");
    const asLed = analyzeSimileShapes(["cold as ice", "as patient as stone"]);
    expect(asLed.matches.map((m) => m.shapeId)).toContain("as-led-piece");
  });

  it("matches voices split by kind", () => {
    const shapes = analyzeSimileShapes({
      lines: [
        { text: "grief like a stone", voice: "A" },
        { text: "cold as ice", voice: "B" },
      ],
    });
    expect(shapes.matches.map((m) => m.shapeId)).toContain("voices-split-by-kind");
    expect(shapes.matches.map((m) => m.shapeId)).toContain("mixed-constructions");
  });
});

describe("writer-added and excluded signals", () => {
  it("reads a writer-added signal at its stated wording", () => {
    const analysis = analyzeSimileDepth({
      lines: ["the moon door opened over the road"],
      additionalSignals: [
        { name: "moon door", kind: "analogy", forms: ["moon door"] },
      ],
    });
    expect(analysis.inventory.customSignalCount).toBe(1);
    expect(analysis.inventory.constructionCount).toBe(1);
    expect(analysis.tenorVehicle.constructions[0].signalId).toBe("moon-door");
    expect(analysis.tenorVehicle.constructions[0].origin).toBe("writer-added");
  });

  it("leaves excluded signals out and names the leaving", () => {
    const analysis = analyzeSimileDepth({
      lines: ["grief like a stone"],
      excludedSignals: ["like"],
    });
    expect(analysis.inventory.excludedSignalCount).toBe(1);
    expect(analysis.inventory.constructionCount).toBe(0);
    expect(analysis.inventory.literalUseCount).toBe(0);
    expect(analysis.notes.join(" ")).toContain("left out of this reading");
  });

  it("sets aside duplicate names, unknown kinds, and bad windows", () => {
    const analysis = analyzeSimileDepth({
      lines: ["grief like a stone"],
      additionalSignals: [
        { name: "like", kind: "analogy", forms: ["like"] },
        {
          name: "odd signal",
          kind: "nope" as never,
          forms: ["odd"],
        },
        { name: "empty signal", kind: "analogy", forms: [] },
      ],
      lineWindow: 99,
      spanWindowWords: 0,
    });
    expect(analysis.inventory.customSignalCount).toBe(0);
    const notes = analysis.notes.join(" ");
    expect(notes).toContain("already in the catalog");
    expect(notes).toContain("does not know");
    expect(notes).toContain("no readable wording");
    expect(notes).toContain("line window (99)");
    expect(notes).toContain("span window (0)");
    expect(analysis.framing.lineWindow).toBe(1);
    expect(analysis.tenorVehicle.spanWindowWords).toBe(7);
  });
});

describe("aggregate and Markdown", () => {
  it("summarizes the fixture without graded language", () => {
    const analysis = analyzeSimileDepth(FIXTURE);
    expect(analysis.version).toBe("simile-depth-1");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.notes.length).toBeGreaterThan(0);
    const text = JSON.stringify(analysis);
    expect(/\b(score|rank|grade|severity)\b/i.test(text)).toBe(false);
    expect(errorLanguageIn(text)).toBeNull();
  });

  it("carries no graded keys anywhere in the analysis", () => {
    const analysis = analyzeSimileDepth(FIXTURE);
    const keys = new Set<string>();
    const walk = (value: unknown) => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          keys.add(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys.has(forbidden)).toBe(false);
    }
  });

  it("renders Markdown with tables and escaped cells", () => {
    const analysis = analyzeSimileDepth({
      lines: [{ text: "grief like a stone", voice: "A|B", section: "Verse" }],
    });
    const markdown = renderSimileDepthMarkdown(analysis, {
      title: "Similes | draft",
    });
    expect(markdown).toContain("# Similes \\| draft");
    expect(markdown).toContain("## Signal inventory");
    expect(markdown).toContain("## Literal uses fenced off");
    expect(markdown).toContain("## Tenor and vehicle as wording");
    expect(markdown).toContain('Voice "A\\|B"');
    expect(/\b(score|rank|grade|severity)\b/i.test(markdown)).toBe(false);
    expect(errorLanguageIn(markdown)).toBeNull();
  });

  it("renders the fixture reading with fences and shapes", () => {
    const markdown = renderSimileDepthMarkdown(analyzeSimileDepth(FIXTURE));
    expect(markdown).toContain("11 comparison construction(s)");
    expect(markdown).toContain("| preference-verb |");
    expect(markdown).toContain("**returning-vehicle**");
    expect(markdown).toContain("## Assumptions");
    expect(markdown).toContain("## Notes");
  });

  it("is deterministic and leaves its input untouched", () => {
    const input: SimileDepthInput = {
      lines: [{ text: "grief like a stone", voice: "A" }],
      declaredInstances: [{ name: "grief stone", forms: ["grief like a stone"] }],
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeSimileDepth(input);
    const second = analyzeSimileDepth(input);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
