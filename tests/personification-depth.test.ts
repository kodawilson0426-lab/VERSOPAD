// Personification depth analyzer tests (wave 28, lane 2).
// Fixtures are hand-computed: signal occurrences from the authored
// catalog, candidate instances from the kinds standing in a line,
// animacy pairings from inanimate subjects near animacy verbs, and
// declared instances read at their stated wording. The descriptive
// rule is asserted mechanically: no graded keys and no error
// language anywhere in the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  PERSONIFICATION_DEPTH_FEATURES,
  PERSONIFICATION_DEPTH_FEATURE_IDS,
  PERSONIFICATION_KINDS,
  PERSONIFICATION_KIND_IDS,
  PERSONIFICATION_SHAPES,
  PERSONIFICATION_SHAPE_IDS,
  PERSONIFICATION_SIGNALS,
  PERSONIFICATION_SIGNAL_IDS,
  PERSONIFICATION_SUBJECTS,
  PERSONIFICATION_VERBS,
  analyzeDeclaredPersonifications,
  analyzePersonificationAnimacy,
  analyzePersonificationDepth,
  analyzePersonificationFraming,
  analyzePersonificationInstances,
  analyzePersonificationInventory,
  analyzePersonificationShapes,
  analyzePersonificationSystem,
  catalogPersonificationForWord,
  catalogPersonificationSubjectForWord,
  catalogPersonificationVerbForWord,
  getPersonificationDepthFeature,
  getPersonificationKind,
  getPersonificationShape,
  getPersonificationSignal,
  getPersonificationSubject,
  getPersonificationVerb,
  normalizePersonificationWord,
  normalizePersonificationWords,
  personificationIdForName,
  personificationWordBases,
  personificationWordsMeet,
  renderPersonificationDepthMarkdown,
  type PersonificationDepthInput,
  type PersonificationSignalKind,
} from "../src/engine/personificationDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: PersonificationDepthInput = {
  lines: [
    { text: "the wind whispered through the trees", section: "Verse", voice: "A" },
    { text: "the gloomy morning refused to answer", section: "Verse", voice: "A" },
    { text: "mother river wore a silver dress", section: "Verse", voice: "A" },
    { text: "the clock kept its hands folded", section: "Verse", voice: "A" },
    { text: "o moon, you watched the road", section: "Hook", voice: "B" },
    { text: "as if the house were listening", section: "Hook", voice: "B" },
    { text: "the angry sky shouted over the town", section: "Hook", voice: "B" },
    { text: "the stone did not answer", section: "Verse", voice: "A" },
    { text: '"the river sang," she said', section: "Verse", voice: "A" },
    { text: "dear road, come alive and greet us", section: "Hook", voice: "B" },
    { text: "plain words on a table", section: "Verse", voice: "A" },
    { text: "the winter punished the village, a cruel winter", section: "Verse", voice: "A" },
  ],
  declaredInstances: [
    {
      name: "speaking wind",
      forms: ["wind whispered"],
      plainForms: ["wind blew"],
      subject: "wind",
      kind: "personification",
    },
    { name: "absent moon song", forms: ["moon sang"], subject: "moon" },
    { name: "addressed road", forms: ["dear road"], kind: "framing" },
  ],
};

describe("catalog", () => {
  it("carries unique signals with readings and counter-readings", () => {
    expect(new Set(PERSONIFICATION_SIGNAL_IDS).size).toBe(
      PERSONIFICATION_SIGNALS.length,
    );
    expect(PERSONIFICATION_SIGNALS.length).toBeGreaterThan(90);
    for (const signal of PERSONIFICATION_SIGNALS) {
      expect(PERSONIFICATION_KIND_IDS).toContain(signal.kind);
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.trim().length).toBeGreaterThan(0);
      expect(signal.counterReading.trim().length).toBeGreaterThan(0);
      expect(signal.provenance.licenseLane).toBe("original");
      if (signal.kind !== "framing") expect(signal.stance).toBe("none");
    }
    for (const kindId of PERSONIFICATION_KIND_IDS) {
      expect(
        PERSONIFICATION_SIGNALS.some((signal) => signal.kind === kindId),
      ).toBe(true);
    }
  });

  it("carries unique subjects and verbs with counter-readings", () => {
    expect(new Set(PERSONIFICATION_SUBJECTS.map((s) => s.id)).size).toBe(
      PERSONIFICATION_SUBJECTS.length,
    );
    expect(new Set(PERSONIFICATION_VERBS.map((v) => v.id)).size).toBe(
      PERSONIFICATION_VERBS.length,
    );
    expect(PERSONIFICATION_SUBJECTS.length).toBeGreaterThan(100);
    expect(PERSONIFICATION_VERBS.length).toBeGreaterThan(80);
    for (const subject of PERSONIFICATION_SUBJECTS) {
      expect(subject.counterReading.trim().length).toBeGreaterThan(0);
    }
    for (const verb of PERSONIFICATION_VERBS) {
      expect(verb.reading.trim().length).toBeGreaterThan(0);
      expect(verb.counterReading.trim().length).toBeGreaterThan(0);
    }
    expect(getPersonificationSubject("wind")?.category).toBe("weather");
    expect(getPersonificationSubject("nope")).toBeNull();
    expect(getPersonificationVerb("whisper")?.family).toBe("speech");
    expect(getPersonificationVerb("nope")).toBeNull();
  });

  it("names features, kinds, and shapes with stated rules", () => {
    expect(PERSONIFICATION_DEPTH_FEATURE_IDS).toEqual(
      PERSONIFICATION_DEPTH_FEATURES.map((f) => f.id),
    );
    expect(PERSONIFICATION_DEPTH_FEATURES).toHaveLength(6);
    for (const feature of PERSONIFICATION_DEPTH_FEATURES) {
      expect(feature.tradition.trim().length).toBeGreaterThan(0);
      expect(feature.detection.trim().length).toBeGreaterThan(0);
      expect(feature.limits.trim().length).toBeGreaterThan(0);
      expect(feature.example.trim().length).toBeGreaterThan(0);
    }
    expect(getPersonificationDepthFeature("animacy-verbs-and-subjects")?.name).toBe(
      "Animacy verbs and subjects",
    );
    expect(getPersonificationDepthFeature("nope")).toBeNull();
    expect(PERSONIFICATION_KINDS).toHaveLength(4);
    expect(getPersonificationKind("pathetic-fallacy")?.name).toBe(
      "Pathetic fallacy",
    );
    expect(getPersonificationKind("nope")).toBeNull();
    expect(PERSONIFICATION_SHAPE_IDS).toEqual(
      PERSONIFICATION_SHAPES.map((s) => s.id),
    );
    for (const shape of PERSONIFICATION_SHAPES) {
      expect(shape.definition.trim().length).toBeGreaterThan(0);
      expect(shape.tradition.trim().length).toBeGreaterThan(0);
    }
    expect(getPersonificationShape("no-catalogued-signal")?.name).toBe(
      "No catalogued signal",
    );
    expect(getPersonificationSignal("whispered")?.kind).toBe(
      "personification",
    );
    expect(getPersonificationSignal("nope")).toBeNull();
  });

  it("reads words by form family with derived-kin guards", () => {
    expect(normalizePersonificationWord("Whispered,")).toBe("whispered");
    expect(normalizePersonificationWords("The wind whispered!")).toEqual([
      "the",
      "wind",
      "whispered",
    ]);
    expect(personificationWordBases("whispered")).toContain("whisper");
    expect(personificationIdForName("Speaking Kettle")).toBe(
      "speaking-kettle",
    );
    expect(personificationWordsMeet("whispered", "whisper")).toBe(true);
    expect(personificationWordsMeet("sang", "sing")).toBe(true);
    expect(personificationWordsMeet("trees", "tree")).toBe(true);
    expect(personificationWordsMeet("alive", "live")).toBe(false);
    expect(personificationWordsMeet("handsome", "hand")).toBe(false);
    expect(catalogPersonificationForWord("whispered")?.id).toBe("whispered");
    expect(catalogPersonificationForWord("gloomy")?.kind).toBe(
      "pathetic-fallacy",
    );
    expect(catalogPersonificationForWord("table")).toBeNull();
    expect(catalogPersonificationSubjectForWord("table")?.category).toBe(
      "object",
    );
    expect(catalogPersonificationVerbForWord("whispered")?.id).toBe(
      "whisper",
    );
    expect(catalogPersonificationVerbForWord("table")).toBeNull();
  });
});

describe("signal inventory", () => {
  it("counts present signals, kinds, and stances", () => {
    const inventory = analyzePersonificationInventory(FIXTURE);
    expect(inventory.writtenLineCount).toBe(12);
    expect(inventory.stanzaCount).toBe(1);
    expect(inventory.presentSignalCount).toBe(18);
    expect(inventory.occurrenceCount).toBe(19);
    expect(inventory.instanceCount).toBe(11);
    expect(inventory.pairingCount).toBe(15);
    expect(inventory.negatedOccurrenceCount).toBe(1);
    expect(inventory.quotedOccurrenceCount).toBe(1);
    expect(inventory.listedSignalCount).toBe(18);
    expect(inventory.omittedSignalCount).toBe(0);
    expect(inventory.kindCounts).toEqual([
      { kind: "personification", signalCount: 7, occurrenceCount: 8, instanceCount: 7 },
      { kind: "anthropomorphism", signalCount: 4, occurrenceCount: 4, instanceCount: 3 },
      { kind: "pathetic-fallacy", signalCount: 3, occurrenceCount: 3, instanceCount: 3 },
      { kind: "framing", signalCount: 4, occurrenceCount: 4, instanceCount: 3 },
    ]);
    expect(inventory.stanceCounts).toEqual([
      { stance: "hedge", count: 1 },
      { stance: "literalizing", count: 1 },
      { stance: "address", count: 2 },
    ]);
  });

  it("summarizes a single signal with its subject and standings", () => {
    const inventory = analyzePersonificationInventory(FIXTURE);
    const whispered = inventory.signals.find(
      (s) => s.signalId === "whispered",
    );
    expect(whispered).toMatchObject({
      kind: "personification",
      origin: "catalog",
      occurrenceCount: 1,
      firstWrittenIndex: 0,
      lastWrittenIndex: 0,
      voices: ["A"],
      sections: ["Verse"],
      subjectIds: ["wind"],
    });
    expect(whispered?.occurrences[0]).toMatchObject({
      displayForm: "whispered",
      negated: false,
      quoted: false,
      subjectId: "wind",
      subjectCategory: "weather",
      subjectDistanceWords: 1,
    });
    expect(whispered?.counterReading.length).toBeGreaterThan(0);
  });

  it("reads a text block and blank-line stanzas", () => {
    const inventory = analyzePersonificationInventory(
      "the wind whispered\nplain words here\n\nthe gloomy morning\n",
    );
    expect(inventory.writtenLineCount).toBe(3);
    expect(inventory.stanzaCount).toBe(2);
    expect(inventory.occurrenceCount).toBe(2);
    expect(inventory.instanceCount).toBe(2);
  });

  it("describes an empty piece and a plain piece as they stand", () => {
    const empty = analyzePersonificationDepth([]);
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.summary[0]).toContain("No written lines");
    const plain = analyzePersonificationDepth([
      "the kettle on the stove",
      "we drank tea",
    ]);
    // No catalogued signal and no animacy verb stands near the
    // kettle at a catalogued wording, so the piece reads plain.
    expect(plain.inventory.occurrenceCount).toBe(0);
    expect(plain.shapes.matchedShapeIds).toContain("no-catalogued-signal");
    expect(plain.notes.join(" ")).toContain("No catalogued animacy signal");
  });

  it("keeps the longer wording where signals overlap", () => {
    const inventory = analyzePersonificationInventory([
      "the hands of the clock, an angry sky",
    ]);
    const forms = inventory.signals.flatMap((s) =>
      s.occurrences.map((o) => o.form),
    );
    expect(forms).toContain("hands of");
    expect(forms).not.toContain("hands");
    expect(forms).toContain("angry sky");
    expect(forms).not.toContain("angry");
    expect(inventory.occurrenceCount).toBe(2);
  });

  it("counts negated wording without reading it as lending", () => {
    const analysis = analyzePersonificationDepth([
      "the stone did not answer",
    ]);
    expect(analysis.inventory.occurrenceCount).toBe(1);
    expect(analysis.inventory.negatedOccurrenceCount).toBe(1);
    expect(analysis.instances.instances[0].shape).toBe("negated-wording");
    expect(analysis.instances.negatedOnlyCount).toBe(1);
    expect(analysis.animacy.negatedPairingCount).toBe(1);
    expect(analysis.shapes.matchedShapeIds).toContain("negated-lending");
    expect(analysis.shapes.matchedShapeIds).not.toContain("speaking-nature");
  });

  it("reads quotation and emphasis marks around a signal", () => {
    const inventory = analyzePersonificationInventory([
      '*whispered* and "sang" the river',
    ]);
    expect(inventory.emphasisedOccurrenceCount).toBe(1);
    expect(inventory.quotedOccurrenceCount).toBe(1);
  });
});

describe("candidate instances", () => {
  it("shapes each fixture line by its kinds and pairings", () => {
    const result = analyzePersonificationInstances(FIXTURE);
    expect(result.instanceCount).toBe(11);
    expect(result.plainLineCount).toBe(1);
    expect(result.instances.map((i) => i.shape)).toEqual([
      "speaking-nonhuman",
      "mixed-kinds",
      "anthropomorphic-figure",
      "anthropomorphic-figure",
      "addressed-nonhuman",
      "framed-lending",
      "pathetic-fallacy",
      "negated-wording",
      "speaking-nonhuman",
      "anthropomorphic-figure",
      "mixed-kinds",
    ]);
    expect(result.mixedKindCount).toBe(2);
    expect(result.framedCount).toBe(3);
    expect(result.quotedInstanceCount).toBe(1);
    expect(result.negatedOnlyCount).toBe(1);
    const first = result.instances[0];
    expect(first.subjectIds).toContain("wind");
    expect(first.verbIds).toEqual(["whisper"]);
    expect(first.evidence).toContain('"whispered"');
    expect(first.counterReadings.length).toBeGreaterThan(0);
  });

  it("names a pairing with no catalogued signal as its own shape", () => {
    const result = analyzePersonificationInstances([
      "the river remembered the road",
    ]);
    // "remembered" is a signal, so use a verb-only pairing instead.
    expect(result.instances[0].pairingCount).toBeGreaterThan(0);
    const verbOnly = analyzePersonificationInstances([
      "the river begged the road",
    ]);
    expect(verbOnly.instances[0].shape).toBe("animacy-pairing");
    expect(verbOnly.instances[0].verbIds).toEqual(["beg"]);
  });

  it("caps listed instances while keeping the count exact", () => {
    const lines = Array.from({ length: 30 }, () => "the wind whispered");
    const result = analyzePersonificationInstances(lines);
    expect(result.instanceCount).toBe(30);
    expect(result.listedInstanceCount).toBe(24);
    expect(result.omittedInstanceCount).toBe(6);
  });
});

describe("animacy verbs and subjects", () => {
  it("pairs fixture subjects with their nearest animacy verbs", () => {
    const animacy = analyzePersonificationAnimacy(FIXTURE);
    expect(animacy.subjectWindowWords).toBe(6);
    expect(animacy.pairingCount).toBe(15);
    expect(animacy.negatedPairingCount).toBe(1);
    expect(animacy.subjectBeforeVerbCount).toBe(10);
    expect(animacy.verbBeforeSubjectCount).toBe(5);
    const wind = animacy.pairings.find((p) => p.subjectId === "wind");
    expect(wind).toMatchObject({
      subjectCategory: "weather",
      verbId: "whisper",
      verbFamily: "speech",
      distanceWords: 1,
      order: "subject-before-verb",
      negated: false,
    });
    expect(wind?.evidence).toContain('"wind"');
    expect(wind?.counterReading.length).toBeGreaterThan(0);
    const road = animacy.subjects.find((s) => s.subjectId === "road");
    expect(road?.pairingCount).toBe(2);
    expect(road?.addressedCount).toBe(2);
  });

  it("reads verb-before-subject order and address pronouns", () => {
    const animacy = analyzePersonificationAnimacy([
      "whispered the wind, and she listened",
      "o road, you wait for us",
    ]);
    const wind = animacy.pairings.find((p) => p.subjectId === "wind");
    expect(wind?.order).toBe("verb-before-subject");
    expect(wind?.pronounsNear).toContain("she");
    const road = animacy.pairings.find((p) => p.subjectId === "road");
    expect(road).toMatchObject({ verbId: "wait", addressed: true });
    expect(road?.pronounsNear).toContain("you");
    expect(animacy.addressedSubjectCount).toBe(1);
    expect(animacy.pronounCounts).toContainEqual({ pronoun: "you", count: 1 });
  });

  it("honours a stated subject window", () => {
    const narrow = analyzePersonificationAnimacy({
      lines: ["the wind through the long dark trees whispered"],
      subjectWindowWords: 2,
    });
    expect(
      narrow.pairings.some((p) => p.subjectId === "wind"),
    ).toBe(false);
    const wide = analyzePersonificationAnimacy({
      lines: ["the wind through the long dark trees whispered"],
      subjectWindowWords: 10,
    });
    expect(wide.pairings.some((p) => p.subjectId === "wind")).toBe(true);
  });

  it("counts categories and families as wording observations", () => {
    const animacy = analyzePersonificationAnimacy(FIXTURE);
    const weather = animacy.categoryCounts.find(
      (row) => row.category === "weather",
    );
    expect(weather?.pairingCount).toBeGreaterThan(0);
    const speech = animacy.familyCounts.find((row) => row.family === "speech");
    expect(speech?.pairingCount).toBeGreaterThan(0);
    expect(animacy.notes.join(" ")).toContain("wording observation");
  });
});

describe("framing and voice", () => {
  it("reads framing stance and company", () => {
    const result = analyzePersonificationFraming(FIXTURE);
    expect(result.framingOccurrenceCount).toBe(4);
    expect(result.hedgeCount).toBe(1);
    expect(result.literalizingCount).toBe(1);
    expect(result.addressCount).toBe(2);
    expect(result.framingNearLendingCount).toBe(4);
    expect(result.framingAloneCount).toBe(0);
    expect(result.quotedLendingCount).toBe(1);
  });

  it("profiles voices and sections by kind", () => {
    const result = analyzePersonificationFraming(FIXTURE);
    expect(result.voices.map((v) => v.label)).toEqual(["A", "B"]);
    expect(result.sections.map((s) => s.label)).toEqual(["Verse", "Hook"]);
    const voiceB = result.voices.find((v) => v.label === "B");
    expect(voiceB?.kindCounts).toContainEqual({ kind: "framing", count: 4 });
    expect(result.unlabelledOccurrenceCount).toBe(0);
  });

  it("keeps unlabelled lines unlabelled", () => {
    const result = analyzePersonificationFraming(["the wind whispered"]);
    expect(result.voices).toEqual([]);
    expect(result.unlabelledOccurrenceCount).toBe(1);
  });
});

describe("declared instances", () => {
  it("reads declarations against the page", () => {
    const result = analyzeDeclaredPersonifications(FIXTURE);
    expect(result.declaredCount).toBe(3);
    expect(result.presentCount).toBe(2);
    expect(result.absentCount).toBe(1);
    const [wind, moonSong, road] = result.readings;
    expect(wind).toMatchObject({
      status: "present",
      writtenIndices: [0],
      plainStatus: "absent",
      subjectStatus: "nearby",
      statedKind: "personification",
      statedKindPresent: true,
    });
    expect(wind.nearbySignalIds).toContain("whispered");
    expect(wind.nearbySubjectIds).toContain("wind");
    expect(moonSong).toMatchObject({
      status: "absent",
      plainStatus: "not-stated",
      subjectStatus: "elsewhere",
      statedKind: null,
      statedKindPresent: null,
    });
    expect(road).toMatchObject({
      status: "present",
      writtenIndices: [9],
      statedKindPresent: true,
    });
    expect(result.undeclaredWrittenIndices).toEqual([1, 2, 3, 5, 6, 7, 11]);
    expect(result.undeclaredInstanceCount).toBe(7);
  });

  it("names no declarations plainly", () => {
    const result = analyzeDeclaredPersonifications(["the wind whispered"]);
    expect(result.declaredCount).toBe(0);
    expect(result.undeclaredInstanceCount).toBe(0);
    expect(result.notes.join(" ")).toContain("No lending was declared");
  });
});

describe("system and shapes", () => {
  it("reads meetings, groups, thirds, and the crowded line", () => {
    const system = analyzePersonificationSystem(FIXTURE);
    expect(system.presentKindCount).toBe(4);
    expect(system.meetings).toContainEqual({
      kinds: ["personification", "framing"],
      lineCount: 2,
      writtenIndices: [4, 5],
    });
    expect(system.meetings).toContainEqual({
      kinds: ["anthropomorphism", "framing"],
      lineCount: 1,
      writtenIndices: [9],
    });
    expect(system.meetings).toContainEqual({
      kinds: ["personification", "pathetic-fallacy"],
      lineCount: 2,
      writtenIndices: [1, 11],
    });
    expect(system.isolatedKinds).toEqual([]);
    expect(system.groups).toEqual([
      [
        "personification",
        "anthropomorphism",
        "pathetic-fallacy",
        "framing",
      ],
    ]);
    expect(system.thirds.map((t) => t.occurrenceCount)).toEqual([7, 5, 6]);
    expect(system.thirds.map((t) => t.pairingCount)).toEqual([4, 5, 5]);
    expect(system.crowdedLine).toMatchObject({
      writtenIndex: 11,
      occurrenceCount: 2,
      pairingCount: 3,
    });
    expect(system.returningSubjects.map((s) => s.subjectId)).toContain(
      "road",
    );
  });

  it("names returns, repeats, and transitions", () => {
    const system = analyzePersonificationSystem([
      "the wind whispered",
      "the gloomy morning",
      "the wind whispered",
    ]);
    expect(system.returningSignals.map((s) => s.signalId)).toContain(
      "whispered",
    );
    expect(system.returningSubjects.map((s) => s.subjectId)).toContain(
      "wind",
    );
    expect(system.repeatedLines).toHaveLength(1);
    expect(system.repeatedLines[0].count).toBe(2);
    expect(system.transitions).toContainEqual({
      from: "personification",
      to: "pathetic-fallacy",
      count: 1,
    });
  });

  it("matches the fixture shapes by their stated rules", () => {
    const shapes = analyzePersonificationShapes(FIXTURE);
    expect(shapes.matchedShapeIds).toEqual([
      "speaking-nature",
      "pathetic-fallacy-weather",
      "anthropomorphic-figure",
      "addressed-nonhuman",
      "framed-lending",
      "mixed-kinds-one-line",
      "returning-subject",
      "opening-personification",
      "closing-personification",
      "crowded-line",
      "quoted-personification",
      "negated-lending",
      "declared-instance-absent",
      "candidate-nobody-declared",
    ]);
    for (const match of shapes.matches) {
      expect(match.reasons.length).toBeGreaterThan(0);
      expect(match.definition.trim().length).toBeGreaterThan(0);
    }
  });

  it("matches single, late, and refrain shapes", () => {
    expect(
      analyzePersonificationShapes(["plain words", "the wind whispered"])
        .matchedShapeIds,
    ).toContain("single-personified-line");
    const late = analyzePersonificationShapes([
      "plain one",
      "plain two",
      "plain three",
      "plain four",
      "plain five",
      "the wind whispered",
    ]);
    expect(late.matchedShapeIds).toContain("late-personification");
    const refrain = analyzePersonificationShapes([
      "the moon watched",
      "the moon listened",
      "the moon waited",
    ]);
    expect(refrain.matchedShapeIds).toContain("subject-refrain");
    expect(refrain.matchedShapeIds).toContain("returning-subject");
  });

  it("matches voices split by kind", () => {
    const split = analyzePersonificationShapes({
      lines: [
        { text: "the wind whispered and sang", voice: "Fable" },
        { text: "a gloomy morning, an angry sky", voice: "Weather" },
      ],
    });
    expect(split.matchedShapeIds).toContain("voices-split-by-kind");
  });
});

describe("writer-added and excluded signals", () => {
  it("reads a writer-added signal at its stated wording", () => {
    const inventory = analyzePersonificationInventory({
      lines: ["the kettle muttered on the stove, the wind whispered"],
      additionalSignals: [
        {
          name: "muttering kettle",
          kind: "personification",
          forms: ["kettle muttered"],
          reading: "The kettle given a complaint under its breath.",
        },
      ],
    });
    expect(inventory.customSignalCount).toBe(1);
    const added = inventory.signals.find(
      (s) => s.signalId === "muttering-kettle",
    );
    expect(added).toMatchObject({ origin: "writer-added", occurrenceCount: 1 });
    expect(added?.reading).toContain("complaint under its breath");
    expect(added?.occurrences[0].subjectId).toBe("kettle");
  });

  it("leaves excluded signals out and names the leaving", () => {
    const inventory = analyzePersonificationInventory({
      lines: ["the wind whispered and sang"],
      excludedSignals: ["whispered"],
    });
    expect(inventory.excludedSignalCount).toBe(1);
    expect(inventory.occurrenceCount).toBe(1);
    expect(inventory.notes.join(" ")).toContain("left out of this reading");
  });

  it("sets aside duplicate names, unknown kinds, and bad windows", () => {
    const inventory = analyzePersonificationInventory({
      lines: ["the wind whispered"],
      lineWindow: 99,
      subjectWindowWords: 0,
      additionalSignals: [
        { name: "whispered", kind: "personification", forms: ["whispered"] },
        {
          name: "mystery",
          kind: "mystery" as unknown as PersonificationSignalKind,
          forms: ["mystery"],
        },
      ],
    });
    expect(inventory.customSignalCount).toBe(0);
    expect(inventory.notes.join(" ")).toContain("already in the catalog");
    expect(inventory.notes.join(" ")).toContain(
      "names a kind this reading does not know",
    );
    expect(inventory.notes.join(" ")).toContain("line window");
    expect(inventory.notes.join(" ")).toContain("subject window");
  });
});

describe("aggregate and Markdown", () => {
  it("summarizes the fixture without graded language", () => {
    const analysis = analyzePersonificationDepth(FIXTURE);
    expect(analysis.version).toBe("personification-depth-1");
    expect(analysis.summary[0]).toContain("19 catalogued signal");
    expect(analysis.summary.join(" ")).toContain("11 candidate instance");
    expect(analysis.summary.join(" ")).toContain("speaking-nature");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.notes.length).toBeGreaterThan(0);
  });

  it("carries no graded keys and no error language", () => {
    const analysis = analyzePersonificationDepth(FIXTURE);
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
    const analysis = analyzePersonificationDepth({
      lines: ["the wind | whispered", "a gloomy morning"],
      declaredInstances: [{ name: "wind voice", forms: ["whispered"] }],
    });
    const markdown = renderPersonificationDepthMarkdown(analysis, {
      title: "Animacy reading",
    });
    expect(markdown).toContain("# Animacy reading");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("## Signal inventory");
    expect(markdown).toContain("| Signal | Kind | Stance |");
    expect(markdown).toContain("the wind \\| whispered");
    expect(markdown).toContain("## Animacy pairings");
    expect(markdown).toContain("## Declared instances");
    expect(markdown).toContain("## Named shapes");
    expect(markdown).toContain("## Assumptions");
    expect(errorLanguageIn(markdown)).toBeNull();
  });

  it("renders the fixture reading with pairings and shapes", () => {
    const markdown = renderPersonificationDepthMarkdown(
      analyzePersonificationDepth(FIXTURE),
    );
    expect(markdown).toContain("# Personification depth reading");
    expect(markdown).toContain("| wind | weather | whispered | speech |");
    expect(markdown).toContain("speaking-nature");
    expect(markdown).toContain("candidate-nobody-declared");
  });

  it("is deterministic and leaves its input untouched", () => {
    const input: PersonificationDepthInput = {
      lines: [{ text: "the wind whispered", voice: "A" }, "a gloomy morning"],
      declaredInstances: [{ name: "wind voice", forms: ["whispered"] }],
    };
    const snapshot = JSON.stringify(input);
    const first = analyzePersonificationDepth(input);
    const second = analyzePersonificationDepth(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
