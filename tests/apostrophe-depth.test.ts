// Apostrophe depth analyzer tests (wave 30, lane 2).
// Fixtures are hand-computed: signal occurrences from the authored
// catalog, candidate instances from the kinds standing in a line,
// addressee turns from addressees near turn wording, rhetorical
// candidates from their stated reasons, and declared instances
// read at their stated wording. The descriptive rule is asserted
// mechanically: no graded keys and no error language anywhere in
// the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  APOSTROPHE_ADDRESSEES,
  APOSTROPHE_DEPTH_FEATURES,
  APOSTROPHE_DEPTH_FEATURE_IDS,
  APOSTROPHE_KINDS,
  APOSTROPHE_KIND_IDS,
  APOSTROPHE_MARKERS,
  APOSTROPHE_SHAPES,
  APOSTROPHE_SHAPE_IDS,
  APOSTROPHE_SIGNALS,
  APOSTROPHE_SIGNAL_IDS,
  analyzeApostropheDepth,
  analyzeApostropheFraming,
  analyzeApostropheInstances,
  analyzeApostropheInventory,
  analyzeApostropheQuestions,
  analyzeApostropheShapes,
  analyzeApostropheSystem,
  analyzeApostropheTurns,
  analyzeDeclaredApostrophes,
  apostropheIdForName,
  apostropheWordBases,
  apostropheWordsMeet,
  catalogApostropheAddresseeForWord,
  catalogApostropheForWord,
  catalogApostropheMarkerForWord,
  getApostropheAddressee,
  getApostropheDepthFeature,
  getApostropheKind,
  getApostropheMarker,
  getApostropheShape,
  getApostropheSignal,
  normalizeApostropheWord,
  normalizeApostropheWords,
  renderApostropheDepthMarkdown,
  type ApostropheDepthInput,
  type ApostropheSignalKind,
} from "../src/engine/apostropheDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: ApostropheDepthInput = {
  lines: [
    { text: "mother, where are you tonight", section: "Verse", voice: "A" },
    { text: "o moon, you keep the empty road", section: "Verse", voice: "A" },
    { text: "i know you can't hear me, dear silence", section: "Verse", voice: "A" },
    { text: "who knows the way home?", section: "Hook", voice: "B" },
    { text: "isn't it late, o night?", section: "Hook", voice: "B" },
    { text: "dear reader, i write to you", section: "Hook", voice: "B" },
    { text: "hear my prayer, o lord", section: "Hook", voice: "B" },
    { text: "the kettle on the stove", section: "Verse", voice: "A" },
    { text: '"come back," she said to the river', section: "Verse", voice: "A" },
    { text: "do not answer me, moon", section: "Hook", voice: "B" },
    { text: "as if you were here, my heart would sing", section: "Verse", voice: "A" },
    { text: "plain words on a table", section: "Verse", voice: "A" },
  ],
  declaredInstances: [
    {
      name: "moon address",
      forms: ["o moon"],
      addressee: "moon",
      kind: "nonhuman-address",
      replyForms: ["i keep the road"],
    },
    { name: "mother song", forms: ["mother sing"], addressee: "mother" },
    { name: "silence address", forms: ["dear silence"], kind: "abstract-address" },
  ],
};

describe("catalog", () => {
  it("carries unique signals with readings and counter-readings", () => {
    expect(new Set(APOSTROPHE_SIGNAL_IDS).size).toBe(APOSTROPHE_SIGNALS.length);
    expect(APOSTROPHE_SIGNALS.length).toBeGreaterThan(90);
    for (const signal of APOSTROPHE_SIGNALS) {
      expect(APOSTROPHE_KIND_IDS).toContain(signal.kind);
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.trim().length).toBeGreaterThan(0);
      expect(signal.counterReading.trim().length).toBeGreaterThan(0);
      expect(signal.provenance.licenseLane).toBe("original");
      if (signal.kind !== "framing") expect(signal.stance).toBe("none");
      else expect(signal.stance).not.toBe("none");
    }
    for (const kindId of APOSTROPHE_KIND_IDS) {
      expect(APOSTROPHE_SIGNALS.some((signal) => signal.kind === kindId)).toBe(
        true,
      );
    }
  });

  it("carries unique addressees and markers with counter-readings", () => {
    expect(new Set(APOSTROPHE_ADDRESSEES.map((a) => a.id)).size).toBe(
      APOSTROPHE_ADDRESSEES.length,
    );
    expect(new Set(APOSTROPHE_MARKERS.map((m) => m.id)).size).toBe(
      APOSTROPHE_MARKERS.length,
    );
    expect(APOSTROPHE_ADDRESSEES.length).toBeGreaterThan(120);
    expect(APOSTROPHE_MARKERS.length).toBeGreaterThan(35);
    for (const addressee of APOSTROPHE_ADDRESSEES) {
      expect(addressee.counterReading.trim().length).toBeGreaterThan(0);
    }
    for (const marker of APOSTROPHE_MARKERS) {
      expect(marker.reading.trim().length).toBeGreaterThan(0);
      expect(marker.counterReading.trim().length).toBeGreaterThan(0);
    }
    expect(getApostropheAddressee("moon")?.category).toBe("nonhuman");
    expect(getApostropheAddressee("mother")?.category).toBe("person");
    expect(getApostropheAddressee("silence")?.category).toBe("abstract");
    expect(getApostropheAddressee("heart")?.category).toBe("self");
    expect(getApostropheAddressee("nope")).toBeNull();
    expect(getApostropheMarker("o")?.kind).toBe("vocative");
    expect(getApostropheMarker("you")?.kind).toBe("second-person");
    expect(getApostropheMarker("listen")?.kind).toBe("imperative");
    expect(getApostropheMarker("nope")).toBeNull();
  });

  it("names features, kinds, and shapes with stated rules", () => {
    expect(APOSTROPHE_DEPTH_FEATURE_IDS).toEqual(
      APOSTROPHE_DEPTH_FEATURES.map((f) => f.id),
    );
    expect(APOSTROPHE_DEPTH_FEATURES).toHaveLength(7);
    for (const feature of APOSTROPHE_DEPTH_FEATURES) {
      expect(feature.tradition.trim().length).toBeGreaterThan(0);
      expect(feature.detection.trim().length).toBeGreaterThan(0);
      expect(feature.limits.trim().length).toBeGreaterThan(0);
      expect(feature.example.trim().length).toBeGreaterThan(0);
    }
    expect(getApostropheDepthFeature("rhetorical-questions")?.name).toBe(
      "Rhetorical questions",
    );
    expect(getApostropheDepthFeature("nope")).toBeNull();
    expect(APOSTROPHE_KINDS).toHaveLength(5);
    expect(getApostropheKind("absent-address")?.name).toBe("Absent address");
    expect(getApostropheKind("nope")).toBeNull();
    expect(APOSTROPHE_SHAPE_IDS).toEqual(APOSTROPHE_SHAPES.map((s) => s.id));
    for (const shape of APOSTROPHE_SHAPES) {
      expect(shape.definition.trim().length).toBeGreaterThan(0);
      expect(shape.tradition.trim().length).toBeGreaterThan(0);
      expect(shape.limits.trim().length).toBeGreaterThan(0);
    }
    expect(getApostropheShape("no-catalogued-signal")?.name).toBe(
      "No catalogued signal",
    );
    expect(getApostropheSignal("o-moon")?.kind).toBe("nonhuman-address");
    expect(getApostropheSignal("nope")).toBeNull();
  });

  it("reads words by form family with derived-kin guards", () => {
    expect(normalizeApostropheWord("Mother,")).toBe("mother");
    expect(normalizeApostropheWords("O moon, tell me!")).toEqual([
      "o",
      "moon",
      "tell",
      "me",
    ]);
    expect(apostropheWordBases("answers")).toContain("answer");
    expect(apostropheIdForName("Speaking Kettle")).toBe("speaking-kettle");
    expect(apostropheWordsMeet("answers", "answer")).toBe(true);
    expect(apostropheWordsMeet("stars", "star")).toBe(true);
    expect(apostropheWordsMeet("heartless", "heart")).toBe(false);
    expect(apostropheWordsMeet("dearest", "dear")).toBe(false);
    expect(catalogApostropheForWord("dearest")?.id).toBe("dear-lover");
    expect(catalogApostropheForWord("o")?.id).toBe("vocative-o");
    expect(catalogApostropheForWord("table")).toBeNull();
    expect(catalogApostropheAddresseeForWord("moon")?.category).toBe(
      "nonhuman",
    );
    expect(catalogApostropheAddresseeForWord("table")).toBeNull();
    expect(catalogApostropheMarkerForWord("listen")?.kind).toBe("imperative");
    expect(catalogApostropheMarkerForWord("table")).toBeNull();
  });
});

describe("signal inventory", () => {
  it("counts present signals, kinds, and stances", () => {
    const inventory = analyzeApostropheInventory(FIXTURE);
    expect(inventory.writtenLineCount).toBe(12);
    expect(inventory.stanzaCount).toBe(1);
    expect(inventory.presentSignalCount).toBe(15);
    expect(inventory.occurrenceCount).toBe(15);
    expect(inventory.instanceCount).toBe(10);
    expect(inventory.turnCount).toBe(9);
    expect(inventory.questionLineCount).toBe(2);
    expect(inventory.negatedOccurrenceCount).toBe(1);
    expect(inventory.quotedOccurrenceCount).toBe(1);
    expect(inventory.listedSignalCount).toBe(15);
    expect(inventory.omittedSignalCount).toBe(0);
    expect(inventory.kindCounts).toEqual([
      { kind: "absent-address", signalCount: 3, occurrenceCount: 3, instanceCount: 3 },
      { kind: "abstract-address", signalCount: 1, occurrenceCount: 1, instanceCount: 1 },
      { kind: "nonhuman-address", signalCount: 2, occurrenceCount: 2, instanceCount: 2 },
      { kind: "rhetorical-question", signalCount: 2, occurrenceCount: 2, instanceCount: 2 },
      { kind: "framing", signalCount: 7, occurrenceCount: 7, instanceCount: 4 },
    ]);
    expect(inventory.stanceCounts).toEqual([
      { stance: "acknowledged-absence", count: 1 },
      { stance: "imagined-presence", count: 1 },
      { stance: "direct-turn", count: 2 },
      { stance: "letter", count: 2 },
      { stance: "invocation", count: 1 },
    ]);
  });

  it("summarizes a single signal with its addressee and standings", () => {
    const inventory = analyzeApostropheInventory(FIXTURE);
    const moon = inventory.signals.find((s) => s.signalId === "o-moon");
    expect(moon).toMatchObject({
      kind: "nonhuman-address",
      origin: "catalog",
      occurrenceCount: 1,
      firstWrittenIndex: 1,
      lastWrittenIndex: 1,
      voices: ["A"],
      sections: ["Verse"],
      addresseeIds: ["moon"],
    });
    expect(moon?.occurrences[0]).toMatchObject({
      displayForm: "o moon",
      negated: false,
      quoted: false,
      addresseeId: "moon",
      addresseeCategory: "nonhuman",
      addresseeDistanceWords: 0,
    });
    expect(moon?.counterReading.length).toBeGreaterThan(0);
  });

  it("reads a text block and blank-line stanzas", () => {
    const inventory = analyzeApostropheInventory(
      "o moon, tell me\nplain words here\n\ndear silence\n",
    );
    expect(inventory.writtenLineCount).toBe(3);
    expect(inventory.stanzaCount).toBe(2);
    expect(inventory.occurrenceCount).toBe(2);
    expect(inventory.instanceCount).toBe(2);
  });

  it("describes an empty piece and a plain piece as they stand", () => {
    const empty = analyzeApostropheDepth([]);
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.summary[0]).toContain("No written lines");
    const plain = analyzeApostropheDepth([
      "the kettle on the stove",
      "we drank tea",
    ]);
    expect(plain.inventory.occurrenceCount).toBe(0);
    expect(plain.shapes.matchedShapeIds).toContain("no-catalogued-signal");
    expect(plain.notes.join(" ")).toContain("No catalogued address signal");
  });

  it("keeps the longer wording where signals overlap", () => {
    const inventory = analyzeApostropheInventory([
      "dear moon, can you hear me",
    ]);
    const forms = inventory.signals.flatMap((s) =>
      s.occurrences.map((o) => o.form),
    );
    expect(forms).toContain("dear moon");
    expect(forms).not.toContain("dear");
    expect(forms).toContain("can you hear me");
    expect(forms).not.toContain("can you hear");
    expect(inventory.occurrenceCount).toBe(2);
  });

  it("counts negated wording without reading it as turning", () => {
    const analysis = analyzeApostropheDepth(["do not answer me, moon"]);
    expect(analysis.inventory.occurrenceCount).toBe(1);
    expect(analysis.inventory.negatedOccurrenceCount).toBe(1);
    expect(analysis.instances.instances[0].shape).toBe("negated-wording");
    expect(analysis.instances.negatedOnlyCount).toBe(1);
    expect(analysis.turns.negatedTurnCount).toBe(1);
    expect(analysis.shapes.matchedShapeIds).toContain("negated-address");
    expect(analysis.shapes.matchedShapeIds).not.toContain("returning-addressee");
  });

  it("does not let a negative question poison the address after it", () => {
    const analysis = analyzeApostropheDepth([
      "isn't it late, o night?",
      "i know you can't hear me, dear silence",
    ]);
    expect(analysis.inventory.negatedOccurrenceCount).toBe(0);
    expect(analysis.instances.instances[0].kinds).toContain(
      "nonhuman-address",
    );
    expect(analysis.instances.instances[1].kinds).toContain(
      "abstract-address",
    );
  });

  it("reads quotation and emphasis marks around a signal", () => {
    const inventory = analyzeApostropheInventory([
      '*o moon* and "come back" she said',
    ]);
    expect(inventory.emphasisedOccurrenceCount).toBe(1);
    expect(inventory.quotedOccurrenceCount).toBe(1);
  });
});

describe("candidate instances", () => {
  it("shapes each fixture line by its kinds, turns, and questions", () => {
    const result = analyzeApostropheInstances(FIXTURE);
    expect(result.instanceCount).toBe(10);
    expect(result.plainLineCount).toBe(2);
    expect(result.instances.map((i) => i.shape)).toEqual([
      "absent-address",
      "nonhuman-address",
      "abstract-address",
      "rhetorical-question",
      "mixed-kinds",
      "framed-address",
      "framed-address",
      "absent-address",
      "negated-wording",
      "framed-address",
    ]);
    expect(result.mixedKindCount).toBe(1);
    expect(result.framedCount).toBe(4);
    expect(result.quotedInstanceCount).toBe(1);
    expect(result.negatedOnlyCount).toBe(1);
    expect(result.questionInstanceCount).toBe(2);
    const first = result.instances[0];
    expect(first.addresseeIds).toContain("mother");
    expect(first.evidence).toContain("mother");
    expect(first.counterReadings.length).toBeGreaterThan(0);
  });

  it("names a question to an addressee and a bare turn as their own shapes", () => {
    const questioned = analyzeApostropheInstances([
      "moon, will you keep the road?",
    ]);
    expect(questioned.instances[0].shape).toBe("question-to-addressee");
    const bareTurn = analyzeApostropheInstances(["moon, you keep the road"]);
    expect(bareTurn.instances[0].shape).toBe("addressee-turn");
    expect(bareTurn.instances[0].markerIds).toContain("you");
  });

  it("caps listed instances while keeping the count exact", () => {
    const lines = Array.from({ length: 30 }, () => "o moon, tell me");
    const result = analyzeApostropheInstances(lines);
    expect(result.instanceCount).toBe(30);
    expect(result.listedInstanceCount).toBe(24);
    expect(result.omittedInstanceCount).toBe(6);
  });
});

describe("addressees and turns", () => {
  it("pairs fixture addressees with their nearest turn wording", () => {
    const turns = analyzeApostropheTurns(FIXTURE);
    expect(turns.addresseeWindowWords).toBe(4);
    expect(turns.addresseeOccurrenceCount).toBe(11);
    expect(turns.turnCount).toBe(9);
    expect(turns.negatedTurnCount).toBe(1);
    expect(turns.markerBeforeCount).toBe(8);
    expect(turns.addresseeBeforeCount).toBe(1);
    expect(turns.questionTurnCount).toBe(1);
    const moon = turns.turns.find(
      (t) => t.addresseeId === "moon" && t.writtenIndex === 1,
    );
    expect(moon).toMatchObject({
      addresseeCategory: "nonhuman",
      markerId: "o",
      markerKind: "vocative",
      distanceWords: 1,
      order: "marker-before-addressee",
      negated: false,
    });
    expect(moon?.evidence).toContain('"moon"');
    expect(moon?.counterReading.length).toBeGreaterThan(0);
    const moonRow = turns.addressees.find((a) => a.addresseeId === "moon");
    expect(moonRow?.turnCount).toBe(2);
    expect(moonRow?.addressedLineCount).toBe(2);
  });

  it("reads vocative commas, possessives, and second-person company", () => {
    const turns = analyzeApostropheTurns([
      "river, the road is long",
      "my heart, keep time",
      "o road, you wait for us",
    ]);
    const river = turns.turns.find((t) => t.addresseeId === "river");
    expect(river).toMatchObject({
      markerKind: "vocative-comma",
      order: "vocative-comma",
      distanceWords: 0,
    });
    const heart = turns.turns.find((t) => t.addresseeId === "heart");
    expect(heart).toMatchObject({ markerId: "my", markerKind: "possessive" });
    const road = turns.turns.find((t) => t.addresseeId === "road");
    expect(road?.secondPersonNear).toContain("you");
    expect(turns.pronounCounts).toContainEqual({ pronoun: "you", count: 1 });
  });

  it("does not turn a plain possessive into an address", () => {
    const turns = analyzeApostropheTurns(["my mother cooked supper"]);
    expect(
      turns.turns.some((t) => t.addresseeId === "mother"),
    ).toBe(false);
  });

  it("honours a stated addressee window", () => {
    const narrow = analyzeApostropheTurns({
      lines: ["moon over the long dark water, you wait"],
      addresseeWindowWords: 2,
    });
    expect(narrow.turns.some((t) => t.addresseeId === "moon")).toBe(false);
    const wide = analyzeApostropheTurns({
      lines: ["moon over the long dark water, you wait"],
      addresseeWindowWords: 10,
    });
    expect(wide.turns.some((t) => t.addresseeId === "moon")).toBe(true);
  });

  it("counts categories and marker kinds as wording observations", () => {
    const turns = analyzeApostropheTurns(FIXTURE);
    const nonhuman = turns.categoryCounts.find(
      (row) => row.category === "nonhuman",
    );
    expect(nonhuman).toEqual({
      category: "nonhuman",
      turnCount: 4,
      addresseeCount: 3,
    });
    const vocative = turns.markerKindCounts.find(
      (row) => row.markerKind === "vocative",
    );
    expect(vocative?.count).toBe(5);
    expect(turns.notes.join(" ")).toContain("wording observation");
  });
});

describe("rhetorical questions", () => {
  it("reads fixture question forms, reasons, and followings", () => {
    const result = analyzeApostropheQuestions(FIXTURE);
    expect(result.questionLineCount).toBe(2);
    expect(result.questionMarkCount).toBe(2);
    expect(result.rhetoricalCandidateCount).toBe(2);
    expect(result.chainCount).toBe(1);
    expect(result.longestChain).toBe(2);
    expect(result.followedByDeclarativeCount).toBe(1);
    expect(result.leftOpenCount).toBe(1);
    const [first, second] = result.questions;
    expect(first.forms).toEqual(["wh-question"]);
    expect(first.reasons).toEqual(["catalogued-signal", "question-chain"]);
    expect(first.followedByDeclarative).toBe(false);
    expect(second.forms).toEqual(["yes-no", "negative"]);
    expect(second.reasons).toEqual([
      "catalogued-signal",
      "addressed-question",
      "tag-or-negative-form",
      "question-chain",
    ]);
    expect(second.followedByDeclarative).toBe(true);
    expect(second.counterReading).toContain("genuine");
  });

  it("keeps a plain question plain, with its counter-reading", () => {
    const result = analyzeApostropheQuestions([
      "what time is the train?",
      "the train leaves at six",
    ]);
    expect(result.questionLineCount).toBe(1);
    expect(result.rhetoricalCandidateCount).toBe(0);
    expect(result.questions[0].rhetoricalCandidate).toBe(false);
    expect(result.questions[0].reasons).toEqual([]);
    expect(result.questions[0].followedByDeclarative).toBe(true);
  });

  it("reads tag and exclamatory forms", () => {
    const result = analyzeApostropheQuestions([
      "we are late, aren't we?",
      "how could you?!",
    ]);
    expect(result.questions[0].forms).toContain("tag");
    expect(result.questions[0].rhetoricalCandidate).toBe(true);
    expect(result.questions[1].forms).toContain("exclamatory");
    expect(result.questions[1].forms).toContain("wh-question");
  });
});

describe("framing and voice", () => {
  it("reads framing stance and company", () => {
    const result = analyzeApostropheFraming(FIXTURE);
    expect(result.framingOccurrenceCount).toBe(7);
    expect(result.acknowledgedAbsenceCount).toBe(1);
    expect(result.imaginedPresenceCount).toBe(1);
    expect(result.directTurnCount).toBe(2);
    expect(result.letterCount).toBe(2);
    expect(result.invocationCount).toBe(1);
    expect(result.framingNearAddressCount).toBe(7);
    expect(result.framingAloneCount).toBe(0);
    expect(result.quotedAddressCount).toBe(1);
  });

  it("profiles voices and sections by kind", () => {
    const result = analyzeApostropheFraming(FIXTURE);
    expect(result.voices.map((v) => v.label)).toEqual(["A", "B"]);
    expect(result.sections.map((s) => s.label)).toEqual(["Verse", "Hook"]);
    const voiceB = result.voices.find((v) => v.label === "B");
    expect(voiceB?.kindCounts).toContainEqual({
      kind: "rhetorical-question",
      count: 2,
    });
    expect(result.unlabelledOccurrenceCount).toBe(0);
  });

  it("keeps unlabelled lines unlabelled", () => {
    const result = analyzeApostropheFraming(["o moon, tell me"]);
    expect(result.voices).toEqual([]);
    expect(result.unlabelledOccurrenceCount).toBe(1);
  });
});

describe("declared instances", () => {
  it("reads declarations against the page", () => {
    const result = analyzeDeclaredApostrophes(FIXTURE);
    expect(result.declaredCount).toBe(3);
    expect(result.presentCount).toBe(2);
    expect(result.absentCount).toBe(1);
    expect(result.replyPresentCount).toBe(0);
    const [moon, motherSong, silence] = result.readings;
    expect(moon).toMatchObject({
      status: "present",
      writtenIndices: [1],
      replyStatus: "absent",
      addresseeStatus: "nearby",
      statedKind: "nonhuman-address",
      statedKindPresent: true,
    });
    expect(moon.nearbySignalIds).toContain("o-moon");
    expect(moon.nearbyAddresseeIds).toContain("moon");
    expect(motherSong).toMatchObject({
      status: "absent",
      replyStatus: "not-stated",
      addresseeStatus: "elsewhere",
      statedKind: null,
      statedKindPresent: null,
    });
    expect(silence).toMatchObject({
      status: "present",
      writtenIndices: [2],
      statedKindPresent: true,
    });
    expect(result.undeclaredWrittenIndices).toEqual([0, 3, 4, 5, 6, 8, 9, 10]);
    expect(result.undeclaredInstanceCount).toBe(8);
  });

  it("names no declarations plainly", () => {
    const result = analyzeDeclaredApostrophes(["o moon, tell me"]);
    expect(result.declaredCount).toBe(0);
    expect(result.undeclaredInstanceCount).toBe(0);
    expect(result.notes.join(" ")).toContain("No address was declared");
  });

  it("reads a present imagined reply where one stands", () => {
    const result = analyzeDeclaredApostrophes({
      lines: ["o moon, tell me", "i keep the road, she answers"],
      declaredInstances: [
        { name: "moon address", forms: ["o moon"], replyForms: ["i keep the road"] },
      ],
    });
    expect(result.readings[0].replyStatus).toBe("present");
    expect(result.readings[0].replyWrittenIndices).toEqual([1]);
    expect(result.replyPresentCount).toBe(1);
  });
});

describe("system and shapes", () => {
  it("reads meetings, groups, thirds, and the crowded line", () => {
    const system = analyzeApostropheSystem(FIXTURE);
    expect(system.presentKindCount).toBe(5);
    expect(system.meetings).toContainEqual({
      kinds: ["abstract-address", "framing"],
      lineCount: 1,
      writtenIndices: [2],
    });
    expect(system.meetings).toContainEqual({
      kinds: ["nonhuman-address", "rhetorical-question"],
      lineCount: 1,
      writtenIndices: [4],
    });
    expect(system.isolatedKinds).toEqual(["absent-address"]);
    expect(system.groups).toEqual([
      ["absent-address"],
      ["abstract-address", "framing"],
      ["nonhuman-address", "rhetorical-question"],
    ]);
    expect(system.thirds.map((t) => t.occurrenceCount)).toEqual([5, 6, 4]);
    expect(system.thirds.map((t) => t.instanceCount)).toEqual([4, 3, 3]);
    expect(system.thirds.map((t) => t.questionCount)).toEqual([1, 1, 0]);
    expect(system.crowdedLine).toMatchObject({
      writtenIndex: 4,
      occurrenceCount: 2,
      turnCount: 1,
      questionMarkCount: 1,
    });
    expect(system.returningAddressees.map((a) => a.addresseeId)).toContain(
      "moon",
    );
  });

  it("names returns, repeats, and transitions", () => {
    const system = analyzeApostropheSystem([
      "o moon, tell me",
      "dear silence",
      "o moon, tell me",
    ]);
    expect(system.returningSignals.map((s) => s.signalId)).toContain("o-moon");
    expect(system.returningAddressees.map((a) => a.addresseeId)).toContain(
      "moon",
    );
    expect(system.repeatedLines).toHaveLength(1);
    expect(system.repeatedLines[0].count).toBe(2);
    expect(system.transitions).toContainEqual({
      from: "nonhuman-address",
      to: "abstract-address",
      count: 1,
    });
  });

  it("matches the fixture shapes by their stated rules", () => {
    const shapes = analyzeApostropheShapes(FIXTURE);
    expect(shapes.matchedShapeIds).toEqual([
      "sustained-address",
      "opening-address",
      "returning-addressee",
      "question-chain",
      "question-left-open",
      "question-followed-by-declarative",
      "mixed-kinds-one-line",
      "acknowledged-absence",
      "imagined-presence",
      "letter-frame",
      "invocation",
      "self-address",
      "crowded-line",
      "quoted-address",
      "negated-address",
      "declared-instance-absent",
      "candidate-nobody-declared",
    ]);
    for (const match of shapes.matches) {
      expect(match.reasons.length).toBeGreaterThan(0);
      expect(match.definition.trim().length).toBeGreaterThan(0);
    }
  });

  it("matches single, late, closing, and refrain shapes", () => {
    expect(
      analyzeApostropheShapes(["plain words", "o moon, tell me"])
        .matchedShapeIds,
    ).toContain("single-apostrophe");
    const late = analyzeApostropheShapes([
      "plain one",
      "plain two",
      "plain three",
      "plain four",
      "plain five",
      "o moon, tell me",
    ]);
    expect(late.matchedShapeIds).toContain("late-address");
    expect(late.matchedShapeIds).toContain("closing-address");
    const refrain = analyzeApostropheShapes([
      "o moon, tell me",
      "o moon, keep the road",
      "o moon, wait for us",
    ]);
    expect(refrain.matchedShapeIds).toContain("addressee-refrain");
    expect(refrain.matchedShapeIds).toContain("returning-addressee");
  });

  it("matches voices split by kind", () => {
    const split = analyzeApostropheShapes({
      lines: [
        { text: "o moon, o river", voice: "Nature" },
        { text: "who knows, what is time?", voice: "Questioner" },
      ],
    });
    expect(split.matchedShapeIds).toContain("voices-split-by-kind");
  });
});

describe("writer-added and excluded signals", () => {
  it("reads a writer-added signal at its stated wording", () => {
    const inventory = analyzeApostropheInventory({
      lines: ["dear kettle, mutter for me, o moon"],
      additionalSignals: [
        {
          name: "kettle address",
          kind: "nonhuman-address",
          forms: ["dear kettle"],
          reading: "The kettle seated as a correspondent.",
        },
      ],
    });
    expect(inventory.customSignalCount).toBe(1);
    const added = inventory.signals.find(
      (s) => s.signalId === "kettle-address",
    );
    expect(added).toMatchObject({ origin: "writer-added", occurrenceCount: 1 });
    expect(added?.reading).toContain("seated as a correspondent");
  });

  it("leaves excluded signals out and names the leaving", () => {
    const inventory = analyzeApostropheInventory({
      lines: ["o moon, o river"],
      excludedSignals: ["o-moon"],
    });
    expect(inventory.excludedSignalCount).toBe(1);
    // With "o moon" left out, the bare vocative "o" beneath it
    // stands in its place beside "o river".
    expect(inventory.occurrenceCount).toBe(2);
    expect(inventory.signals.map((s) => s.signalId)).not.toContain("o-moon");
    expect(inventory.signals.map((s) => s.signalId)).toContain("vocative-o");
    expect(inventory.notes.join(" ")).toContain("left out of this reading");
  });

  it("sets aside duplicate names, unknown kinds, and bad windows", () => {
    const inventory = analyzeApostropheInventory({
      lines: ["o moon, tell me"],
      lineWindow: 99,
      addresseeWindowWords: 0,
      additionalSignals: [
        { name: "o-moon", kind: "nonhuman-address", forms: ["o moon"] },
        {
          name: "mystery",
          kind: "mystery" as unknown as ApostropheSignalKind,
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
    expect(inventory.notes.join(" ")).toContain("addressee window");
  });
});

describe("aggregate and Markdown", () => {
  it("summarizes the fixture without graded language", () => {
    const analysis = analyzeApostropheDepth(FIXTURE);
    expect(analysis.version).toBe("apostrophe-depth-1");
    expect(analysis.summary[0]).toContain("15 catalogued signal");
    expect(analysis.summary.join(" ")).toContain("10 candidate instance");
    expect(analysis.summary.join(" ")).toContain("sustained-address");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.notes.length).toBeGreaterThan(0);
  });

  it("carries no graded keys and no error language", () => {
    const analysis = analyzeApostropheDepth(FIXTURE);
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
    const analysis = analyzeApostropheDepth({
      lines: ["o moon | tell me?", "dear silence"],
      declaredInstances: [{ name: "moon address", forms: ["o moon"] }],
    });
    const markdown = renderApostropheDepthMarkdown(analysis, {
      title: "Address reading",
    });
    expect(markdown).toContain("# Address reading");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("## Signal inventory");
    expect(markdown).toContain("| Signal | Kind | Stance |");
    expect(markdown).toContain("o moon \\| tell me?");
    expect(markdown).toContain("## Addressee turns");
    expect(markdown).toContain("## Rhetorical questions");
    expect(markdown).toContain("## Declared instances");
    expect(markdown).toContain("## Named shapes");
    expect(markdown).toContain("## Assumptions");
    expect(errorLanguageIn(markdown)).toBeNull();
  });

  it("renders the fixture reading with turns, questions, and shapes", () => {
    const markdown = renderApostropheDepthMarkdown(
      analyzeApostropheDepth(FIXTURE),
    );
    expect(markdown).toContain("# Apostrophe depth reading");
    expect(markdown).toContain("| moon | nonhuman | o | vocative |");
    expect(markdown).toContain("who knows the way home?");
    expect(markdown).toContain("sustained-address");
    expect(markdown).toContain("candidate-nobody-declared");
    expect(markdown).toContain("Counter-reading:");
  });

  it("is deterministic and leaves its input untouched", () => {
    const input: ApostropheDepthInput = {
      lines: [{ text: "o moon, tell me", voice: "A" }, "dear silence"],
      declaredInstances: [{ name: "moon address", forms: ["o moon"] }],
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeApostropheDepth(input);
    const second = analyzeApostropheDepth(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
