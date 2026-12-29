// Hyperbole depth analyzer tests (wave 26, lane 2).
// Fixtures are hand-computed: signal occurrences from the authored
// catalog (plain and stretched alike), candidate instances from the
// directions standing in a line, stated numbers from digit and
// spelled grammar, litotes patterns beyond the catalog phrases, and
// declared instances read at their stated wording. The descriptive
// rule is asserted mechanically: no graded keys and no error
// language anywhere in the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  HYPERBOLE_DEPTH_FEATURES,
  HYPERBOLE_DEPTH_FEATURE_IDS,
  HYPERBOLE_KINDS,
  HYPERBOLE_KIND_IDS,
  HYPERBOLE_SHAPES,
  HYPERBOLE_SHAPE_IDS,
  HYPERBOLE_SIGNALS,
  HYPERBOLE_SIGNAL_IDS,
  analyzeDeclaredHyperboles,
  analyzeHyperboleDepth,
  analyzeHyperboleFraming,
  analyzeHyperboleInstances,
  analyzeHyperboleInventory,
  analyzeHyperboleScale,
  analyzeHyperboleShapes,
  analyzeHyperboleSystem,
  analyzeHyperboleUnderstatement,
  catalogHyperboleForWord,
  getHyperboleDepthFeature,
  getHyperboleKind,
  getHyperboleShape,
  getHyperboleSignal,
  hyperboleIdForName,
  hyperboleMagnitudeBand,
  hyperboleWordBases,
  hyperboleWordsMeet,
  normalizeHyperboleWord,
  normalizeHyperboleWords,
  renderHyperboleDepthMarkdown,
  type HyperboleDepthInput,
  type HyperboleSignalKind,
} from "../src/engine/hyperboleDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: HyperboleDepthInput = {
  lines: [
    { text: "the whole world was asleep and I waited forever", section: "Verse", voice: "A" },
    { text: "a mountain of laundry by the door", section: "Verse", voice: "A" },
    { text: "I told you a thousand times, it was nothing", section: "Verse", voice: "A" },
    { text: "not a bad haul, no small thing", section: "Verse", voice: "A" },
    { text: "a mere trifle, just a speck of trouble", section: "Verse", voice: "A" },
    { text: "literally the best day, I swear", section: "Hook", voice: "B" },
    { text: "so to speak, a bit of a disaster", section: "Hook", voice: "B" },
    { text: "everyone always knows, nobody never listens", section: "Hook", voice: "B" },
    { text: "two hundred years and 1,000 miles of road", section: "Hook", voice: "B" },
    { text: "I was starving, freezing, dying of thirst", section: "Verse", voice: "A" },
    { text: "it was somewhat quiet, rather mild", section: "Verse", voice: "A" },
    { text: '"the biggest storm ever," she said', section: "Verse", voice: "A" },
  ],
  declaredInstances: [
    {
      name: "long wait",
      forms: ["forever"],
      plainForms: ["all afternoon"],
      subject: "waited",
      direction: "up",
    },
    {
      name: "absent boast",
      forms: ["a million years"],
      plainForms: ["a week"],
    },
    { name: "small haul", forms: ["no small"], direction: "down" },
  ],
};

describe("catalog", () => {
  it("carries unique signals with readings and counter-readings", () => {
    expect(new Set(HYPERBOLE_SIGNAL_IDS).size).toBe(HYPERBOLE_SIGNALS.length);
    expect(HYPERBOLE_SIGNALS.length).toBeGreaterThan(100);
    for (const signal of HYPERBOLE_SIGNALS) {
      expect(HYPERBOLE_KIND_IDS).toContain(signal.kind);
      expect(["up", "down", "either"]).toContain(signal.direction);
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.trim().length).toBeGreaterThan(0);
      expect(signal.counterReading.trim().length).toBeGreaterThan(0);
      expect(signal.provenance.licenseLane).toBe("original");
    }
    for (const kindId of HYPERBOLE_KIND_IDS) {
      expect(
        HYPERBOLE_SIGNALS.some((signal) => signal.kind === kindId),
      ).toBe(true);
    }
  });

  it("names features, kinds, and shapes with stated rules", () => {
    expect(HYPERBOLE_DEPTH_FEATURE_IDS).toEqual(
      HYPERBOLE_DEPTH_FEATURES.map((f) => f.id),
    );
    expect(HYPERBOLE_DEPTH_FEATURES).toHaveLength(7);
    for (const feature of HYPERBOLE_DEPTH_FEATURES) {
      expect(feature.tradition.trim().length).toBeGreaterThan(0);
      expect(feature.detection.trim().length).toBeGreaterThan(0);
      expect(feature.limits.trim().length).toBeGreaterThan(0);
      expect(feature.example.trim().length).toBeGreaterThan(0);
    }
    expect(getHyperboleDepthFeature("scale-and-number")?.name).toBe(
      "Scale and number",
    );
    expect(getHyperboleDepthFeature("nope")).toBeNull();
    expect(getHyperboleKind("litotes")?.direction).toBe("down");
    expect(getHyperboleKind("nope")).toBeNull();
    expect(HYPERBOLE_KINDS).toHaveLength(9);
    expect(HYPERBOLE_SHAPE_IDS).toEqual(HYPERBOLE_SHAPES.map((s) => s.id));
    for (const shape of HYPERBOLE_SHAPES) {
      expect(shape.definition.trim().length).toBeGreaterThan(0);
      expect(shape.tradition.trim().length).toBeGreaterThan(0);
    }
    expect(getHyperboleShape("no-catalogued-signal")?.name).toBe(
      "No catalogued signal",
    );
    expect(getHyperboleSignal("forever")?.kind).toBe("amplification");
    expect(getHyperboleSignal("nope")).toBeNull();
  });

  it("reads words by form family with derived-kin guards", () => {
    expect(normalizeHyperboleWord("Forever,")).toBe("forever");
    expect(normalizeHyperboleWords("A thousand times!")).toEqual([
      "a",
      "thousand",
      "times",
    ]);
    expect(hyperboleWordBases("mountains")).toContain("mountain");
    expect(hyperboleIdForName("A Country Mile")).toBe("a-country-mile");
    expect(hyperboleWordsMeet("mountains", "mountain")).toBe(true);
    expect(hyperboleWordsMeet("starved", "starving")).toBe(true);
    expect(hyperboleWordsMeet("end", "endless")).toBe(false);
    expect(hyperboleWordsMeet("literal", "literally")).toBe(false);
    expect(hyperboleWordsMeet("honest", "honestly")).toBe(false);
    expect(hyperboleWordsMeet("big", "biggest")).toBe(false);
    expect(catalogHyperboleForWord("forever")?.id).toBe("forever");
    expect(catalogHyperboleForWord("literally")?.kind).toBe("framing");
    expect(catalogHyperboleForWord("end")).toBeNull();
    expect(catalogHyperboleForWord("table")).toBeNull();
  });

  it("bands stated values by size alone", () => {
    expect(hyperboleMagnitudeBand(0.5)).toBe("below-one");
    expect(hyperboleMagnitudeBand(9)).toBe("ones");
    expect(hyperboleMagnitudeBand(10)).toBe("tens");
    expect(hyperboleMagnitudeBand(999)).toBe("hundreds");
    expect(hyperboleMagnitudeBand(1_000)).toBe("thousands");
    expect(hyperboleMagnitudeBand(2_000_000)).toBe("millions");
    expect(hyperboleMagnitudeBand(3_000_000_000)).toBe("billions");
    expect(hyperboleMagnitudeBand(4_000_000_000_000)).toBe(
      "trillions-and-beyond",
    );
  });
});

describe("signal inventory", () => {
  it("counts present signals, directions, and kinds", () => {
    const inventory = analyzeHyperboleInventory(FIXTURE);
    expect(inventory.writtenLineCount).toBe(12);
    expect(inventory.stanzaCount).toBe(1);
    expect(inventory.presentSignalCount).toBe(27);
    expect(inventory.occurrenceCount).toBe(27);
    expect(inventory.instanceCount).toBe(12);
    expect(inventory.numericReadingCount).toBe(3);
    expect(inventory.directionCounts).toEqual({ up: 12, down: 10, either: 5 });
    expect(inventory.quotedOccurrenceCount).toBe(1);
    expect(inventory.negatedOccurrenceCount).toBe(0);
    expect(inventory.listedSignalCount).toBe(24);
    expect(inventory.omittedSignalCount).toBe(3);
    expect(inventory.topSignalShare).toBeCloseTo(1 / 27, 4);
    expect(inventory.kindCounts).toEqual([
      { kind: "amplification", direction: "up", signalCount: 3, occurrenceCount: 3, instanceCount: 2 },
      { kind: "superlative", direction: "up", signalCount: 2, occurrenceCount: 2, instanceCount: 2 },
      { kind: "absolute", direction: "either", signalCount: 5, occurrenceCount: 5, instanceCount: 2 },
      { kind: "numeric", direction: "up", signalCount: 2, occurrenceCount: 2, instanceCount: 2 },
      { kind: "extremity", direction: "up", signalCount: 3, occurrenceCount: 3, instanceCount: 1 },
      { kind: "understatement", direction: "down", signalCount: 4, occurrenceCount: 4, instanceCount: 2 },
      { kind: "litotes", direction: "down", signalCount: 1, occurrenceCount: 1, instanceCount: 1 },
      { kind: "meiosis", direction: "down", signalCount: 4, occurrenceCount: 4, instanceCount: 1 },
      { kind: "framing", direction: "either", signalCount: 3, occurrenceCount: 3, instanceCount: 2 },
    ]);
  });

  it("summarizes a single signal with its standings", () => {
    const inventory = analyzeHyperboleInventory(FIXTURE);
    const forever = inventory.signals.find((s) => s.signalId === "forever");
    expect(forever).toMatchObject({
      kind: "amplification",
      direction: "up",
      origin: "catalog",
      occurrenceCount: 1,
      firstWrittenIndex: 0,
      lastWrittenIndex: 0,
      voices: ["A"],
      sections: ["Verse"],
    });
    expect(forever?.occurrences[0]).toMatchObject({
      displayForm: "forever",
      form: "forever",
      negated: false,
      quoted: false,
      subjectKind: "self",
      subjectWord: "I",
    });
    expect(forever?.counterReading.length).toBeGreaterThan(0);
  });

  it("reads a text block and blank-line stanzas", () => {
    const inventory = analyzeHyperboleInventory(
      "forever and always\nplain words here\n\na bit quiet\n",
    );
    expect(inventory.writtenLineCount).toBe(3);
    expect(inventory.stanzaCount).toBe(2);
    expect(inventory.occurrenceCount).toBe(3);
    expect(inventory.instanceCount).toBe(2);
  });

  it("describes an empty piece and a plain piece as they stand", () => {
    const empty = analyzeHyperboleDepth([]);
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.summary[0]).toContain("No written lines");
    const plain = analyzeHyperboleDepth(["the kettle sang", "we drank tea"]);
    expect(plain.inventory.occurrenceCount).toBe(0);
    expect(plain.shapes.matchedShapeIds).toContain("no-catalogued-signal");
    expect(plain.notes.join(" ")).toContain("No catalogued scale signal");
  });

  it("keeps the longer wording where signals overlap", () => {
    const inventory = analyzeHyperboleInventory([
      "not half bad, second to none",
      "a thousand times over",
    ]);
    const forms = inventory.signals.flatMap((s) =>
      s.occurrences.map((o) => o.form),
    );
    expect(forms).toContain("not half bad");
    expect(forms).not.toContain("not bad");
    expect(forms).toContain("second to none");
    expect(forms).not.toContain("none");
    expect(forms).toContain("thousand times");
    expect(inventory.occurrenceCount).toBe(3);
  });

  it("counts negated wording without reading its direction", () => {
    const analysis = analyzeHyperboleDepth(["it was not enormous at all"]);
    expect(analysis.inventory.occurrenceCount).toBe(1);
    expect(analysis.inventory.negatedOccurrenceCount).toBe(1);
    expect(analysis.inventory.directionCounts).toEqual({
      up: 0,
      down: 0,
      either: 0,
    });
    expect(analysis.instances.instances[0].shape).toBe("negated-wording");
    expect(analysis.instances.negatedOnlyCount).toBe(1);
  });

  it("does not negate litotes by its own wording", () => {
    const inventory = analyzeHyperboleInventory(["not bad, no small feat"]);
    expect(inventory.negatedOccurrenceCount).toBe(0);
    expect(inventory.directionCounts.down).toBe(2);
  });

  it("reads quotation and emphasis marks around a signal", () => {
    const inventory = analyzeHyperboleInventory([
      '*forever* and "always" yours',
    ]);
    expect(inventory.emphasisedOccurrenceCount).toBe(1);
    expect(inventory.quotedOccurrenceCount).toBe(1);
  });
});

describe("candidate instances", () => {
  it("shapes each fixture line by its directions and kinds", () => {
    const result = analyzeHyperboleInstances(FIXTURE);
    expect(result.instanceCount).toBe(12);
    expect(result.plainLineCount).toBe(0);
    expect(result.instances.map((i) => i.shape)).toEqual([
      "amplified",
      "amplified",
      "amplified",
      "understated",
      "understated",
      "framed-amplification",
      "framed-understatement",
      "absolute-claim",
      "amplified",
      "amplified",
      "understated",
      "amplified",
    ]);
    expect(result.mixedDirectionCount).toBe(0);
    expect(result.framedCount).toBe(2);
    expect(result.absoluteCount).toBe(1);
    expect(result.quotedInstanceCount).toBe(1);
    const first = result.instances[0];
    expect(first.displayForms).toEqual(["whole world", "forever"]);
    expect(first.directions).toEqual(["up"]);
    expect(first.evidence).toContain('"whole world"');
    expect(first.counterReadings.length).toBeGreaterThan(0);
  });

  it("names a line that stretches and shrinks together", () => {
    const result = analyzeHyperboleInstances([
      "a mountain of work, a mere trifle really",
    ]);
    expect(result.instances[0].shape).toBe("mixed-direction");
    expect(result.instances[0].directions).toEqual(["up", "down"]);
    expect(result.mixedDirectionCount).toBe(1);
    expect(result.notes.join(" ")).toContain("same breath");
  });

  it("caps listed instances while keeping the count exact", () => {
    const lines = Array.from({ length: 30 }, () => "forever yours");
    const result = analyzeHyperboleInstances(lines);
    expect(result.instanceCount).toBe(30);
    expect(result.listedInstanceCount).toBe(24);
    expect(result.omittedInstanceCount).toBe(6);
  });
});

describe("scale and number", () => {
  it("reads the fixture numbers by value, band, and unit", () => {
    const scale = analyzeHyperboleScale(FIXTURE);
    expect(scale.numericReadingCount).toBe(3);
    expect(scale.digitCount).toBe(1);
    expect(scale.spelledCount).toBe(2);
    expect(scale.roundShapeCount).toBe(3);
    expect(scale.largestStatedValue).toBe(1000);
    expect(scale.largestDisplayForms).toEqual(["a thousand", "1,000"]);
    expect(scale.smallestStatedValue).toBe(200);
    expect(scale.riseCount).toBe(1);
    expect(scale.fallCount).toBe(1);
    expect(scale.holdCount).toBe(0);
    expect(scale.bandCounts).toEqual([
      { band: "hundreds", count: 1 },
      { band: "thousands", count: 2 },
    ]);
    expect(scale.readings.map((r) => [r.displayForm, r.value, r.unit])).toEqual([
      ["a thousand", 1000, "times"],
      ["two hundred", 200, "years"],
      ["1,000", 1000, "miles"],
    ]);
    expect(scale.multiplierSignalIds).toEqual(["a-thousand-times"]);
  });

  it("reads spelled grammar, fractions, percents, and decimals", () => {
    const scale = analyzeHyperboleScale([
      "two thousand five hundred songs",
      "a million stars",
      "half a heart",
      "110 percent sure",
      "3.5 miles home",
      "twenty-one days",
      "two dozen eggs",
    ]);
    expect(scale.readings.map((r) => r.value)).toEqual([
      2500,
      1_000_000,
      0.5,
      110,
      3.5,
      21,
      24,
    ]);
    expect(scale.readings[2].band).toBe("below-one");
    expect(scale.readings[3].percent).toBe(true);
    expect(scale.readings[4].unit).toBe("miles");
    expect(scale.percentCount).toBe(1);
  });

  it("does not state a value for the article alone", () => {
    const scale = analyzeHyperboleScale(["a day, an hour, a song"]);
    expect(scale.numericReadingCount).toBe(0);
    expect(scale.largestStatedValue).toBeNull();
  });
});

describe("understatement and litotes", () => {
  it("divides the downward wording and finds the pattern", () => {
    const result = analyzeHyperboleUnderstatement(FIXTURE);
    expect(result.downwardOccurrenceCount).toBe(10);
    expect(result.upwardOccurrenceCount).toBe(12);
    expect(result.downwardShare).toBeCloseTo(10 / 22, 4);
    expect(result.understatementCount).toBe(4);
    expect(result.litotesCount).toBe(1);
    expect(result.meiosisCount).toBe(4);
    expect(result.downwardInstanceCount).toBe(4);
    expect(result.downwardNearUpwardCount).toBe(10);
    expect(result.litotesPatternCount).toBe(1);
    expect(result.litotesPatterns[0]).toMatchObject({
      displayForm: "not a bad",
      negationWord: "not",
      negatedWord: "bad",
      writtenIndex: 3,
    });
  });

  it("finds negated opposites beyond the catalog phrases", () => {
    const result = analyzeHyperboleUnderstatement([
      "a not ungrateful guest, not inconsiderable at all",
      "not bad at all",
      "not under the bridge, not inside the house",
    ]);
    expect(result.litotesPatternCount).toBe(2);
    expect(result.litotesPatterns.map((p) => p.displayForm)).toEqual([
      "not ungrateful",
      "not inconsiderable",
    ]);
    // "not bad" stands as a catalog litotes, not a pattern.
    expect(result.litotesCount).toBe(1);
  });
});

describe("framing and voice", () => {
  it("reads framing direction and company", () => {
    const result = analyzeHyperboleFraming(FIXTURE);
    expect(result.framingOccurrenceCount).toBe(3);
    expect(result.towardLiteralCount).toBe(2);
    expect(result.hedgingCount).toBe(1);
    expect(result.eitherDirectionFramingCount).toBe(0);
    expect(result.framingNearUpwardCount).toBe(3);
    expect(result.framingNearDownwardCount).toBe(3);
    expect(result.framingAloneCount).toBe(0);
    expect(result.quotedUpwardCount).toBe(1);
  });

  it("profiles voices and sections by direction", () => {
    const result = analyzeHyperboleFraming(FIXTURE);
    const voiceA = result.voices.find((v) => v.label === "A");
    const voiceB = result.voices.find((v) => v.label === "B");
    expect(voiceA).toMatchObject({ occurrenceCount: 17, upCount: 8, downCount: 8 });
    expect(voiceB).toMatchObject({ occurrenceCount: 10, upCount: 4, downCount: 2 });
    expect(result.sections.map((s) => s.label)).toEqual(["Verse", "Hook"]);
    expect(result.unlabelledOccurrenceCount).toBe(0);
    expect(result.subjectCounts).toContainEqual({
      subjectKind: "self",
      count: 7,
    });
  });

  it("reads either-direction framing and subject proximity", () => {
    const analysis = analyzeHyperboleDepth([
      "frankly, a bit much",
      "you are the best",
      "we saw Maria, the best singer",
    ]);
    expect(analysis.framing.eitherDirectionFramingCount).toBe(1);
    expect(analysis.instances.instances[0].shape).toBe(
      "framed-understatement",
    );
    const best = analysis.inventory.signals.find(
      (s) => s.signalId === "best",
    );
    expect(best?.occurrences.map((o) => o.subjectKind)).toEqual([
      "addressed",
      "named-candidate",
    ]);
    expect(best?.occurrences[1].subjectWord).toBe("Maria");
  });
});

describe("declared instances", () => {
  it("reads declarations against the page", () => {
    const result = analyzeDeclaredHyperboles(FIXTURE);
    expect(result.declaredCount).toBe(3);
    expect(result.presentCount).toBe(2);
    expect(result.absentCount).toBe(1);
    const [longWait, absentBoast, smallHaul] = result.readings;
    expect(longWait).toMatchObject({
      status: "present",
      writtenIndices: [0],
      plainStatus: "absent",
      subjectStatus: "nearby",
      statedDirection: "up",
      statedDirectionPresent: true,
    });
    expect(longWait.nearbySignalIds).toContain("whole-world");
    expect(absentBoast).toMatchObject({
      status: "absent",
      plainStatus: "absent",
      subjectStatus: "not-stated",
      statedDirectionPresent: null,
    });
    expect(smallHaul).toMatchObject({
      status: "present",
      writtenIndices: [3],
      plainStatus: "not-stated",
      statedDirectionPresent: true,
    });
    expect(result.undeclaredInstanceCount).toBe(10);
    expect(result.undeclaredWrittenIndices).toEqual([
      1, 2, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });

  it("names a subject standing elsewhere in the piece", () => {
    const result = analyzeDeclaredHyperboles({
      lines: ["forever yours", "plain line", "the garden gate"],
      declaredInstances: [
        { name: "vow", forms: ["forever"], subject: "garden" },
      ],
    });
    expect(result.readings[0].subjectStatus).toBe("elsewhere");
  });
});

describe("system and shapes", () => {
  it("reads meetings, thirds, and the crowded line", () => {
    const system = analyzeHyperboleSystem(FIXTURE);
    expect(system.presentKindCount).toBe(9);
    expect(system.crowdedLine).toMatchObject({
      writtenIndex: 4,
      occurrenceCount: 4,
    });
    expect(system.thirds.map((t) => t.occurrenceCount)).toEqual([6, 13, 8]);
    expect(system.thirds.map((t) => t.upCount)).toEqual([4, 3, 5]);
    expect(system.thirds.map((t) => t.downCount)).toEqual([1, 6, 3]);
    expect(system.directionCounts).toEqual({ up: 12, down: 10, either: 5 });
    expect(system.meetings.length).toBeGreaterThan(0);
    expect(system.groups.length).toBeGreaterThan(0);
  });

  it("names meetings, isolated kinds, returns, and repeats", () => {
    const system = analyzeHyperboleSystem([
      "forever and a bit",
      "not bad",
      "forever and a bit",
    ]);
    expect(system.meetings).toContainEqual({
      kinds: ["amplification", "understatement"],
      lineCount: 2,
      writtenIndices: [0, 2],
    });
    expect(system.isolatedKinds).toContain("litotes");
    expect(system.returningSignals.map((s) => s.signalId)).toContain(
      "forever",
    );
    expect(system.repeatedLines).toHaveLength(1);
    expect(system.repeatedLines[0].count).toBe(2);
    expect(system.transitions).toContainEqual({
      from: "understatement",
      to: "litotes",
      count: 1,
    });
  });

  it("matches the fixture shapes by their stated rules", () => {
    const shapes = analyzeHyperboleShapes(FIXTURE);
    expect(shapes.matchedShapeIds).toEqual([
      "framed-amplification",
      "opening-amplification",
      "quoted-amplification",
      "crowded-line",
      "declared-instance-absent",
      "candidate-nobody-declared",
    ]);
    for (const match of shapes.matches) {
      expect(match.reasons.length).toBeGreaterThan(0);
    }
  });

  it("matches single, understated, and late shapes", () => {
    expect(
      analyzeHyperboleShapes(["plain words", "forever yours"])
        .matchedShapeIds,
    ).toContain("single-amplified-line");
    expect(
      analyzeHyperboleShapes(["a bit quiet", "not bad, a mere trifle"])
        .matchedShapeIds,
    ).toContain("understated-piece");
    const late = analyzeHyperboleShapes([
      "plain one",
      "plain two",
      "plain three",
      "plain four",
      "plain five",
      "forever yours",
    ]);
    expect(late.matchedShapeIds).toContain("late-amplification");
  });

  it("matches absolute frame, number sequences, and refrains", () => {
    const framed = analyzeHyperboleShapes([
      "always yours",
      "plain middle",
      "never apart",
    ]);
    expect(framed.matchedShapeIds).toContain("absolute-frame");
    const rising = analyzeHyperboleShapes([
      "ten miles",
      "a hundred miles",
      "a thousand miles",
    ]);
    expect(rising.matchedShapeIds).toContain("rising-stated-numbers");
    const falling = analyzeHyperboleShapes([
      "a thousand miles",
      "a hundred miles",
      "ten miles",
    ]);
    expect(falling.matchedShapeIds).toContain("falling-stated-numbers");
    const refrain = analyzeHyperboleShapes([
      "forever yours",
      "forever mine",
      "forever ours",
      "a bit quiet",
      "a bit still",
      "a bit calm",
    ]);
    expect(refrain.matchedShapeIds).toContain("amplification-refrain");
    expect(refrain.matchedShapeIds).toContain("shrinking-refrain");
  });

  it("matches voices split by direction and returning litotes", () => {
    const split = analyzeHyperboleShapes({
      lines: [
        { text: "forever and a mountain of it", voice: "Boaster" },
        { text: "a bit much, a mere trifle", voice: "Deadpan" },
      ],
    });
    expect(split.matchedShapeIds).toContain("voices-split-by-direction");
    const litotes = analyzeHyperboleShapes([
      "not bad at all",
      "no small feat, forever yours",
    ]);
    expect(litotes.matchedShapeIds).toContain("returning-litotes");
    expect(litotes.matchedShapeIds).toContain("both-directions-one-line");
  });
});

describe("writer-added and excluded signals", () => {
  it("reads a writer-added signal at its stated wording", () => {
    const inventory = analyzeHyperboleInventory({
      lines: ["a country mile from home, forever"],
      additionalSignals: [
        {
          name: "country mile",
          kind: "amplification",
          forms: ["country mile"],
          reading: "Distance stretched by the teller's own measure.",
        },
      ],
    });
    expect(inventory.customSignalCount).toBe(1);
    expect(inventory.occurrenceCount).toBe(2);
    const added = inventory.signals.find((s) => s.signalId === "country-mile");
    expect(added).toMatchObject({ origin: "writer-added", direction: "up" });
    expect(added?.reading).toContain("teller's own measure");
  });

  it("leaves excluded signals out and names the leaving", () => {
    const inventory = analyzeHyperboleInventory({
      lines: ["forever and always"],
      excludedSignals: ["forever"],
    });
    expect(inventory.excludedSignalCount).toBe(1);
    expect(inventory.occurrenceCount).toBe(1);
    expect(inventory.notes.join(" ")).toContain("left out of this reading");
  });

  it("sets aside duplicate names, unknown kinds, and bad windows", () => {
    const inventory = analyzeHyperboleInventory({
      lines: ["forever yours"],
      lineWindow: 99,
      additionalSignals: [
        { name: "forever", kind: "amplification", forms: ["forever"] },
        {
          name: "mystery",
          kind: "mystery" as unknown as HyperboleSignalKind,
          forms: ["mystery"],
        },
      ],
    });
    expect(inventory.customSignalCount).toBe(0);
    expect(inventory.notes.join(" ")).toContain("already in the catalog");
    expect(inventory.notes.join(" ")).toContain("not a kind this reading knows");
    expect(inventory.notes.join(" ")).toContain("line window");
  });
});

describe("aggregate and Markdown", () => {
  it("summarizes the fixture without graded language", () => {
    const analysis = analyzeHyperboleDepth(FIXTURE);
    expect(analysis.version).toBe("hyperbole-depth-1");
    expect(analysis.summary[0]).toContain("27 catalogued signals");
    expect(analysis.summary.join(" ")).toContain("12 candidate instances");
    expect(analysis.summary.join(" ")).toContain("largest stated value 1000");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.notes.length).toBeGreaterThan(0);
  });

  it("carries no graded keys and no error language", () => {
    const analysis = analyzeHyperboleDepth(FIXTURE);
    const keys = new Set<string>();
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) {
          keys.add(key);
          walk(inner);
        }
      }
    };
    walk(analysis);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys.has(forbidden)).toBe(false);
    }
    expect(errorLanguageIn(JSON.stringify(analysis))).toBeNull();
    expect(
      /\b(score|rank|grade|severity)\b/i.test(
        [...analysis.summary, ...analysis.notes].join(" "),
      ),
    ).toBe(false);
  });

  it("renders Markdown with tables and escaped cells", () => {
    const analysis = analyzeHyperboleDepth({
      lines: ["forever | always yours", "a bit quiet"],
      declaredInstances: [{ name: "vow", forms: ["forever"] }],
    });
    const markdown = renderHyperboleDepthMarkdown(analysis, {
      title: "Scale reading",
    });
    expect(markdown).toContain("# Scale reading");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("## Signal inventory");
    expect(markdown).toContain("| Signal | Kind | Direction |");
    expect(markdown).toContain("forever \\| always yours");
    expect(markdown).toContain("## Declared instances");
    expect(markdown).toContain("## Named shapes");
    expect(markdown).toContain("## Assumptions");
    expect(errorLanguageIn(markdown)).toBeNull();
  });

  it("renders the fixture reading with numbers and shapes", () => {
    const markdown = renderHyperboleDepthMarkdown(
      analyzeHyperboleDepth(FIXTURE),
    );
    expect(markdown).toContain("# Hyperbole depth reading");
    expect(markdown).toContain("## Stated numbers");
    expect(markdown).toContain("| a thousand | 1000 | thousands |");
    expect(markdown).toContain("framed-amplification");
    expect(markdown).toContain("further present signals");
  });

  it("is deterministic and leaves its input untouched", () => {
    const input: HyperboleDepthInput = {
      lines: [{ text: "forever yours", voice: "A" }, "a bit quiet"],
      declaredInstances: [{ name: "vow", forms: ["forever"] }],
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeHyperboleDepth(input);
    const second = analyzeHyperboleDepth(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
