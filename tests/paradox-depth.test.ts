// Paradox depth analyzer tests (wave 24, lane 2).
// Fixtures are hand-computed: pole occurrences from the authored
// contrary catalog (literal and figurative alike), both-poles
// events from same-line and neighbouring-line rules with polarity
// and connector readings, self-negation from affirmed/negated
// standings of one word, and framing from the marker lists. The
// descriptive rule is asserted mechanically: no graded keys and
// no error language.
import { describe, expect, it } from "vitest";
import {
  PARADOX_DEPTH_FEATURES,
  PARADOX_DEPTH_FEATURE_IDS,
  PARADOX_DOMAINS,
  PARADOX_PAIRS,
  PARADOX_PAIR_IDS,
  PARADOX_SHAPES,
  PARADOX_SHAPE_IDS,
  analyzeDeclaredParadoxes,
  analyzeParadoxAssertions,
  analyzeParadoxDepth,
  analyzeParadoxFraming,
  analyzeParadoxInventory,
  analyzeParadoxSelfNegation,
  analyzeParadoxShapes,
  analyzeParadoxSystem,
  catalogParadoxForWord,
  getParadoxDomain,
  getParadoxDepthFeature,
  getParadoxPair,
  getParadoxShape,
  normalizeParadoxWord,
  normalizeParadoxWords,
  paradoxIdForName,
  paradoxWordBases,
  type ParadoxDepthInput,
} from "../src/engine/paradoxDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: ParadoxDepthInput = {
  lines: [
    { text: "the door is open and the door is closed", section: "Verse", voice: "A" },
    { text: "neither free nor captive, I stay", section: "Verse", voice: "A" },
    { text: "both light and dark at once, because the lamp remembers", section: "Verse", voice: "A" },
    { text: "the silence speaks and the sound sleeps", section: "Hook", voice: "B" },
    { text: "I stay and I do not stay", section: "Hook", voice: "B" },
    { text: "by losing the road, we find it", section: "Hook", voice: "B" },
    { text: "the hunter becomes the hunted", section: "Verse", voice: "A" },
    { text: "less is more in the empty fullness", section: "Verse", voice: "A" },
    { text: "this line is not true", section: "Hook", voice: "B" },
    { text: "open in the morning, closed at night?", section: "Hook", voice: "B" },
    { text: "the house is shelter and the house is a cage", section: "Verse", voice: "A" },
    { text: "dark again, and light again", section: "Verse", voice: "A" },
  ],
  declaredParadoxes: [
    {
      name: "shelter and cage",
      poleAForms: ["shelter"],
      poleBForms: ["cage"],
      subject: "the house",
    },
    {
      name: "the locked garden",
      poleAForms: ["garden"],
      poleBForms: ["locked"],
    },
    { name: "open door", poleAForms: ["open"], poleBForms: ["sealed"] },
  ],
};

describe("opposition inventory", () => {
  it("counts both-poles, single-pole, and untouched pairs", () => {
    const inventory = analyzeParadoxInventory(FIXTURE);
    expect(inventory.writtenLineCount).toBe(12);
    expect(inventory.wordCount).toBe(85);
    expect(inventory.stanzaCount).toBe(1);
    expect(inventory.pairCount).toBe(73);
    expect(inventory.bothPolesPairCount).toBe(8);
    expect(inventory.singlePolePairCount).toBe(6);
    expect(inventory.untouchedPairCount).toBe(59);
    expect(inventory.occurrenceCount).toBe(29);
    expect(inventory.eventCount).toBe(10);
    expect(
      inventory.pairs.map((pair) => [pair.pairId, pair.occurrenceCount]),
    ).toEqual([
      ["open-closed", 4],
      ["light-dark", 4],
      ["free-captive", 3],
      ["silence-sound", 2],
      ["hunter-hunted", 2],
      ["full-empty", 2],
      ["more-less", 2],
      ["day-night", 2],
    ]);
    expect(inventory.mostFrequentPairIds).toEqual([
      "open-closed",
      "light-dark",
    ]);
    expect(inventory.topPairShare).toBeCloseTo(4 / 29, 4);
    expect(inventory.listedPairCount).toBe(8);
    expect(inventory.omittedPairCount).toBe(0);
  });

  it("summarizes poles with polarity, copula, and forms", () => {
    const inventory = analyzeParadoxInventory(FIXTURE);
    const free = inventory.pairs.find((p) => p.pairId === "free-captive");
    expect(free?.poleA).toMatchObject({
      count: 1,
      affirmedCount: 0,
      negatedCount: 1,
      copularCount: 0,
      lineIndices: [1],
    });
    expect(free?.poleB).toMatchObject({
      count: 2,
      affirmedCount: 1,
      negatedCount: 1,
      lineIndices: [1, 10],
    });
    expect(free?.poleB.forms).toEqual([
      { form: "cage", count: 1 },
      { form: "captive", count: 1 },
    ]);
    const open = inventory.pairs.find((p) => p.pairId === "open-closed");
    expect(open).toMatchObject({
      eventCount: 2,
      sameLineEventCount: 2,
      neighbouringEventCount: 0,
      bothAffirmedEventCount: 2,
      poleSequence: ["a", "b", "a", "b"],
      orderTransitionCount: 3,
      poleReturnCount: 2,
      firstWrittenIndex: 0,
      lastWrittenIndex: 9,
      sections: ["Verse", "Hook"],
      voices: ["A", "B"],
    });
    expect(open?.poleA.copularCount).toBe(1);
    expect(open?.poleB.copularCount).toBe(1);
    expect(open?.occurrences.map((o) => o.form)).toEqual([
      "open",
      "closed",
      "open",
      "closed",
    ]);
  });

  it("lists single-pole pairs and domain counts", () => {
    const inventory = analyzeParadoxInventory(FIXTURE);
    expect(
      inventory.singlePolePairs.map((pair) => [
        pair.pairId,
        pair.polePresent,
        pair.count,
      ]),
    ).toEqual([
      ["stay-leave", "a", 3],
      ["remember-forget", "a", 1],
      ["awake-asleep", "b", 1],
      ["lost-found", "b", 1],
      ["win-lose", "b", 1],
      ["truth-lie", "a", 1],
    ]);
    const wholeness = inventory.domainCounts.find(
      (row) => row.domain === "wholeness",
    );
    // open-closed (4) and full-empty (2); events 2 + 1.
    expect(wholeness).toEqual({
      domain: "wholeness",
      bothPolesPairCount: 2,
      occurrenceCount: 6,
      eventCount: 3,
    });
    const light = inventory.domainCounts.find(
      (row) => row.domain === "light-and-dark",
    );
    // light-dark (4) and day-night (2); events 2 + 1.
    expect(light).toEqual({
      domain: "light-and-dark",
      bothPolesPairCount: 2,
      occurrenceCount: 6,
      eventCount: 3,
    });
  });

  it("gathers inflections by form family", () => {
    const inventory = analyzeParadoxInventory([
      "losing the chains, the hunter hunted",
      "she lives and dies in the same breath",
    ]);
    const ids = inventory.pairs.map((pair) => pair.pairId);
    expect(ids).toContain("hunter-hunted");
    expect(ids).toContain("life-death");
    const life = inventory.pairs.find((p) => p.pairId === "life-death");
    expect(life?.poleA.forms).toEqual([{ form: "lives", count: 1 }]);
    expect(life?.poleB.forms).toEqual([{ form: "dies", count: 1 }]);
    expect(
      inventory.singlePolePairs.map((pair) => pair.pairId),
    ).toContain("free-captive");
  });
});

describe("both-poles assertion", () => {
  it("reads events with polarity and connector counts", () => {
    const assertions = analyzeParadoxAssertions(FIXTURE);
    expect(assertions.eventCount).toBe(10);
    expect(assertions.sameLineEventCount).toBe(10);
    expect(assertions.neighbouringEventCount).toBe(0);
    expect(assertions.polarityCounts).toEqual([
      { label: "both-affirmed", count: 9 },
      { label: "both-negated", count: 1 },
    ]);
    expect(assertions.connectorCounts).toEqual([
      { label: "none", count: 5 },
      { label: "and", count: 3 },
      { label: "both-and", count: 1 },
      { label: "neither-nor", count: 1 },
    ]);
    expect(assertions.sharedSubjectEventCount).toBe(1);
    expect(assertions.bothCopularEventCount).toBe(1);
    expect(assertions.questionEventCount).toBe(2);
    expect(assertions.sameVoiceEventCount).toBe(10);
    expect(assertions.differentVoiceEventCount).toBe(0);
    expect(assertions.unlabelledVoiceEventCount).toBe(0);
    expect(assertions.sameStanzaEventCount).toBe(10);
  });

  it("names the evidence beside each event", () => {
    const assertions = analyzeParadoxAssertions(FIXTURE);
    const door = assertions.events[0];
    expect(door).toMatchObject({
      pairId: "open-closed",
      kind: "same-line",
      writtenIndices: [0],
      poleOrder: "a-then-b",
      polarity: "both-affirmed",
      negatedPoles: [],
      connectorKind: "and",
      sharedContentWords: ["door"],
      sharedSubjectCandidate: true,
      copularPoles: ["a", "b"],
      question: false,
      framingKind: "plain",
      leftStanding: false,
      voices: ["A"],
      sections: ["Verse"],
      sameVoice: true,
    });
    // Explanation wording two lines later still reaches the event.
    expect(door.explanationAfterMarkers).toEqual(["because"]);
    const refusal = assertions.events.find(
      (event) => event.pairId === "free-captive",
    );
    expect(refusal).toMatchObject({
      polarity: "both-negated",
      negatedPoles: ["a", "b"],
      connectorKind: "neither-nor",
      connectors: ["neither … nor"],
    });
    const lamp = assertions.events.find(
      (event) => event.pairId === "light-dark" && event.writtenIndices[0] === 2,
    );
    expect(lamp).toMatchObject({
      connectorKind: "both-and",
      framingKind: "explained",
      heldBothMarkers: ["at once"],
      explanationMarkers: ["because"],
      leftStanding: false,
    });
    const hunter = assertions.events.find(
      (event) => event.pairId === "hunter-hunted",
    );
    expect(hunter?.transformationMarkers).toEqual(["becomes"]);
    expect(hunter?.copularPoles).toEqual(["b"]);
  });

  it("reads split poles across neighbouring lines once", () => {
    const assertions = analyzeParadoxAssertions({
      lines: [
        { text: "the door is open", voice: "A", section: "Verse" },
        { text: "the door is closed", voice: "B", section: "Hook" },
        { text: "the road runs on", voice: "B", section: "Hook" },
      ],
    });
    expect(assertions.eventCount).toBe(1);
    expect(assertions.neighbouringEventCount).toBe(1);
    expect(assertions.events[0]).toMatchObject({
      kind: "neighbouring-lines",
      writtenIndices: [0, 1],
      sharedContentWords: ["door"],
      copularPoles: ["a", "b"],
      sameVoice: false,
      sameSection: false,
      voices: ["A", "B"],
    });
    // A zero window reads same-line events only.
    const sameLineOnly = analyzeParadoxAssertions({
      lines: ["the door is open", "the door is closed"],
      lineWindow: 0,
    });
    expect(sameLineOnly.eventCount).toBe(0);
    // Unlabelled lines are never assigned a guessed voice.
    const unlabelled = analyzeParadoxAssertions([
      "the door is open",
      "the door is closed",
    ]);
    expect(unlabelled.events[0].sameVoice).toBeNull();
    expect(unlabelled.unlabelledVoiceEventCount).toBe(1);
  });

  it("distinguishes not-but denial and either-or choice", () => {
    const assertions = analyzeParadoxAssertions([
      "not dead but alive",
      "either open or closed",
      "open closed open closed",
    ]);
    expect(assertions.eventCount).toBe(3);
    expect(assertions.events[0]).toMatchObject({
      pairId: "life-death",
      poleOrder: "b-then-a",
      polarity: "one-negated",
      negatedPoles: ["b"],
      connectorKind: "not-but",
    });
    expect(assertions.events[1]).toMatchObject({
      pairId: "open-closed",
      connectorKind: "either-or",
      polarity: "both-affirmed",
    });
    expect(assertions.events[2].poleOrder).toBe("interleaved");
    expect(assertions.notes.join(" ")).toContain("one negated pole");
  });

  it("reads gain-through-loss wording between the poles", () => {
    const assertions = analyzeParadoxAssertions(["we win by losing"]);
    expect(assertions.eventCount).toBe(1);
    expect(assertions.events[0]).toMatchObject({
      pairId: "win-lose",
      throughMarkers: ["by"],
      poleOrder: "a-then-b",
    });
  });
});

describe("self-negation and reversal", () => {
  it("finds the affirmed-and-negated word and set phrases", () => {
    const reading = analyzeParadoxSelfNegation(FIXTURE);
    expect(reading.wordContradictionCount).toBe(1);
    expect(reading.wordContradictions[0]).toEqual({
      word: "stay",
      affirmedCount: 2,
      negatedCount: 1,
      affirmedLineIndices: [1, 4],
      negatedLineIndices: [4],
      closestLineDistance: 0,
      sameLine: true,
      voices: ["A", "B"],
    });
    expect(reading.selfReferenceCount).toBe(1);
    expect(reading.selfDenyingCount).toBe(1);
    expect(reading.selfReferences[0]).toMatchObject({
      lineIndex: 8,
      phrases: ["this line"],
      falsehoodMarkers: ["not true"],
      negationWords: ["not"],
      deniesItself: true,
    });
    expect(reading.setPhraseOccurrenceCount).toBe(3);
    expect(reading.setPhrasesPresent).toEqual([
      "silence speaks",
      "less is more",
      "empty fullness",
    ]);
    expect(reading.transformationEventCount).toBe(1);
    expect(reading.throughEventCount).toBe(0);
  });

  it("reads pole order, transitions, and returns per pair", () => {
    const reading = analyzeParadoxSelfNegation(FIXTURE);
    expect(reading.pairsWithReturnCount).toBe(2);
    const light = reading.pairReversals.find((r) => r.pairId === "light-dark");
    expect(light).toMatchObject({
      poleSequence: ["a", "b", "a"],
      orderTransitionCount: 2,
      poleReturnCount: 1,
      firstPole: "a",
      lastPole: "a",
      eventPoleOrders: ["a-then-b", "b-then-a"],
      eventOrderTransitionCount: 1,
    });
    const more = reading.pairReversals.find((r) => r.pairId === "more-less");
    expect(more).toMatchObject({
      poleSequence: ["b", "a"],
      firstPole: "b",
      lastPole: "a",
      poleReturnCount: 0,
    });
  });

  it("a self-reference without denial does not deny itself", () => {
    const reading = analyzeParadoxSelfNegation([
      "this song remembers the road",
      "I stay",
      "I do not stay",
    ]);
    expect(reading.selfReferences[0].deniesItself).toBe(false);
    expect(reading.wordContradictionCount).toBe(1);
    expect(reading.wordContradictions[0]).toMatchObject({
      word: "stay",
      closestLineDistance: 1,
      sameLine: false,
    });
    // Beyond the neighbouring window, the standings do not meet.
    const apart = analyzeParadoxSelfNegation([
      "I stay",
      "the road runs on",
      "I do not stay",
    ]);
    expect(apart.wordContradictionCount).toBe(0);
  });
});

describe("framing and resolution", () => {
  it("gathers events as explained, questioned, or plain", () => {
    const framing = analyzeParadoxFraming(FIXTURE);
    expect(framing.eventCount).toBe(10);
    expect(framing.framingCounts).toEqual([
      { label: "plain", count: 7 },
      { label: "questioned", count: 2 },
      { label: "explained", count: 1 },
    ]);
    expect(framing.explainedInEventCount).toBe(1);
    expect(framing.explanationAfterEventCount).toBe(2);
    expect(framing.explanationBeforeEventCount).toBe(1);
    expect(framing.leftStandingEventCount).toBe(7);
    expect(framing.leftStandingShare).toBe(0.7);
    expect(framing.questionedEventCount).toBe(2);
    expect(framing.heldBothMarkerCounts).toEqual([
      { label: "at once", count: 1 },
    ]);
    expect(framing.explanationMarkerCounts).toEqual([
      { label: "because", count: 1 },
    ]);
  });

  it("reads mystery, held-both, and concession framing", () => {
    const framing = analyzeParadoxFraming([
      "somehow open and closed, a mystery",
      "both true, light and dark",
      "open and closed, yet the door stands",
      "light and dark because the lamp remembers",
    ]);
    expect(framing.events.map((event) => event.framingKind)).toEqual([
      "mystery-named",
      "held-both",
      "conceded",
      "explained",
    ]);
    expect(framing.events[0].mysteryMarkers).toEqual([
      "somehow",
      "mystery",
    ]);
    expect(framing.events[2].concessionMarkers).toEqual(["yet"]);
    // The explanation in the fourth line reaches the held-both
    // and conceded events inside the two-line window, but not
    // the mystery event three lines earlier; the explained
    // event explains itself.
    expect(
      framing.events.map((event) => event.leftStanding),
    ).toEqual([true, false, false, false]);
  });

  it("the resolution window is the writer's to state", () => {
    const lines = [
      "open and closed",
      "the road runs on",
      "because the hinge remembers",
    ];
    expect(analyzeParadoxFraming(lines).leftStandingEventCount).toBe(0);
    expect(
      analyzeParadoxFraming({ lines, resolutionWindow: 1 })
        .leftStandingEventCount,
    ).toBe(1);
    expect(
      analyzeParadoxFraming({ lines, resolutionWindow: 0 })
        .explanationAfterEventCount,
    ).toBe(0);
  });
});

describe("declared paradoxes", () => {
  it("reads declared poles, meetings, and subject against the page", () => {
    const declared = analyzeDeclaredParadoxes(FIXTURE);
    expect(declared.declaredCount).toBe(3);
    expect(declared.readings[0]).toMatchObject({
      name: "shelter and cage",
      subject: "the house",
      status: "both-poles-present",
      poleACount: 1,
      poleBCount: 1,
      meetingCount: 1,
      sameLineMeetingCount: 1,
      neighbouringMeetingCount: 0,
      meetingWrittenIndices: [10],
      subjectOccurrenceCount: 2,
      subjectNearMeetingCount: 2,
      subjectLineIndices: [10],
    });
    expect(declared.readings[1]).toMatchObject({
      status: "absent",
      poleACount: 0,
      poleBCount: 0,
      meetingCount: 0,
    });
    expect(declared.readings[2]).toMatchObject({
      status: "one-pole-only",
      poleACount: 2,
      poleBCount: 0,
    });
    expect(declared.absentDeclaredNames).toEqual(["the locked garden"]);
    expect(declared.onePoleDeclaredNames).toEqual(["open door"]);
    // open-closed meets the declared "open"; free-captive meets
    // the declared "cage"; the other six meet no declared wording.
    expect(declared.undeclaredCandidateCount).toBe(6);
    expect(declared.undeclaredCandidatePairIds).toEqual([
      "light-dark",
      "silence-sound",
      "hunter-hunted",
      "full-empty",
      "more-less",
      "day-night",
    ]);
  });

  it("declared poles can meet across neighbouring lines", () => {
    const declared = analyzeDeclaredParadoxes({
      lines: ["the house is shelter", "the house is a cage"],
      declaredParadoxes: [
        {
          name: "shelter and cage",
          poleAForms: ["shelter"],
          poleBForms: ["cage"],
          subject: "the house",
        },
      ],
    });
    expect(declared.readings[0]).toMatchObject({
      meetingCount: 1,
      neighbouringMeetingCount: 1,
      meetingWrittenIndices: [0, 1],
      subjectNearMeetingCount: 2,
    });
  });
});

describe("system, development, and shapes", () => {
  it("reads meetings, groups, thirds, and label profiles", () => {
    const system = analyzeParadoxSystem(FIXTURE);
    expect(system.bothPolesPairCount).toBe(8);
    expect(system.consideredPairCount).toBe(8);
    expect(system.meetingCount).toBe(2);
    expect(system.neverMeetingPairCount).toBe(26);
    expect(system.meetings).toEqual([
      {
        pairIds: ["full-empty", "more-less"],
        count: 1,
        lineIndices: [7],
      },
      {
        pairIds: ["open-closed", "day-night"],
        count: 1,
        lineIndices: [9],
      },
    ]);
    expect(system.isolatedPairIds).toEqual([
      "light-dark",
      "free-captive",
      "silence-sound",
      "hunter-hunted",
    ]);
    expect(system.groups).toEqual([
      { pairIds: ["open-closed", "day-night"], size: 2 },
      { pairIds: ["full-empty", "more-less"], size: 2 },
    ]);
    expect(system.crowdedLine).toMatchObject({
      writtenIndex: 7,
      pairCount: 2,
      pairIds: ["more-less", "full-empty"],
    });
    expect(system.thirds).toEqual([
      { third: "beginning", eventCount: 4, pairCount: 7, occurrenceCount: 11 },
      { third: "middle", eventCount: 3, pairCount: 6, occurrenceCount: 10 },
      { third: "end", eventCount: 3, pairCount: 5, occurrenceCount: 8 },
    ]);
    expect(system.stanzaCount).toBe(1);
    expect(system.stanzasWithEventCount).toBe(1);
    expect(system.stanzaEventShare).toBe(1);
    expect(
      system.voiceProfiles.map((profile) => [
        profile.label,
        profile.writtenLineCount,
        profile.eventCount,
      ]),
    ).toEqual([
      ["A", 7, 7],
      ["B", 5, 3],
    ]);
    expect(system.voiceProfiles[0].pairIds).toEqual([
      "open-closed",
      "free-captive",
      "stay-leave",
      "light-dark",
      "remember-forget",
      "hunter-hunted",
      "more-less",
      "full-empty",
    ]);
    expect(
      system.sectionProfiles.map((profile) => profile.label),
    ).toEqual(["Verse", "Hook"]);
    expect(system.unlabelledVoiceLineCount).toBe(0);
  });

  it("matches the named shapes the fixture carries", () => {
    const shapes = analyzeParadoxShapes(FIXTURE);
    expect(shapes.matchedShapeIds).toEqual([
      "returning-paradox",
      "late-arriving-paradox",
      "reversal",
      "self-negating",
      "neither-nor",
      "both-and",
      "explained-paradox",
      "left-standing",
      "declared-absent",
      "undeclared-candidate",
    ]);
    const byShape = (id: string) =>
      shapes.matches.filter((match) => match.shapeId === id);
    expect(byShape("returning-paradox").map((m) => m.pairIds)).toEqual([
      ["open-closed"],
      ["light-dark"],
    ]);
    expect(byShape("late-arriving-paradox")[0].pairIds).toEqual([
      "day-night",
    ]);
    expect(byShape("reversal").map((m) => m.pairIds)).toEqual([
      ["open-closed"],
      ["light-dark"],
    ]);
    expect(byShape("left-standing")).toHaveLength(7);
    expect(byShape("declared-absent")).toHaveLength(2);
    expect(shapes.omittedMatchCount).toBe(0);
    expect(shapes.matchCount).toBe(shapes.matches.length);
  });

  it("single, frame, and crowded shapes match exactly", () => {
    const single = analyzeParadoxShapes(["the door is open and closed"]);
    expect(single.matchedShapeIds).toContain("single-both-poles");
    const frame = analyzeParadoxShapes([
      "open and closed",
      "the road runs on",
      "closed and open",
    ]);
    expect(frame.matchedShapeIds).toContain("frame-paradox");
    expect(frame.matchedShapeIds).toContain("returning-paradox");
    const crowded = analyzeParadoxShapes([
      "light and dark, open and closed, silence and sound",
    ]);
    const crowdedMatch = crowded.matches.find(
      (match) => match.shapeId === "crowded-oppositions",
    );
    expect(crowdedMatch?.pairIds).toEqual([
      "light-dark",
      "open-closed",
      "silence-sound",
    ]);
  });
});

describe("writer-added pairs, exclusions, and options", () => {
  it("reads a writer-added pair beside the catalog", () => {
    const inventory = analyzeParadoxInventory({
      lines: ["the house is shelter and the house is a cage"],
      additionalPairs: [
        {
          name: "shelter / cage",
          poleAForms: ["shelter"],
          poleBForms: ["cage"],
        },
      ],
    });
    const added = inventory.pairs.find(
      (pair) => pair.pairId === "shelter-cage",
    );
    expect(added).toMatchObject({
      origin: "writer-added",
      domain: "writer-added",
      occurrenceCount: 2,
      eventCount: 1,
    });
    expect(inventory.pairCount).toBe(74);
  });

  it("excluded pairs leave the reading and are named", () => {
    const inventory = analyzeParadoxInventory({
      lines: ["open and closed, light and dark"],
      excludedPairs: ["open-closed"],
    });
    expect(inventory.pairs.map((pair) => pair.pairId)).toEqual([
      "light-dark",
    ]);
    expect(inventory.pairCount).toBe(72);
    expect(inventory.notes.join(" ")).toContain("left out of this reading");
    // Exclusion by pole wording works too.
    const byWording = analyzeParadoxInventory({
      lines: ["open and closed, light and dark"],
      excludedPairs: ["dark"],
    });
    expect(byWording.pairs.map((pair) => pair.pairId)).toEqual([
      "open-closed",
    ]);
  });

  it("invalid options are set aside with a note, defaults read", () => {
    const assertions = analyzeParadoxAssertions({
      lines: ["the door is open", "the door is closed"],
      lineWindow: 99,
      resolutionWindow: -1,
    });
    expect(assertions.eventCount).toBe(1);
    expect(assertions.notes.join(" ")).toContain("line window (99)");
    expect(assertions.notes.join(" ")).toContain("resolution window (-1)");
  });

  it("caps list counts while totals stay exact", () => {
    const lines = Array.from({ length: 30 }, () => "open and closed");
    const assertions = analyzeParadoxAssertions(lines);
    expect(assertions.eventCount).toBe(30);
    expect(assertions.events).toHaveLength(24);
    expect(assertions.omittedEventCount).toBe(6);
    const inventory = analyzeParadoxInventory(lines);
    expect(inventory.pairs[0].occurrenceCount).toBe(60);
    expect(inventory.pairs[0].occurrences).toHaveLength(24);
    expect(inventory.pairs[0].omittedOccurrenceCount).toBe(36);
  });

  it("empty, string, and bare-array inputs read honestly", () => {
    const empty = analyzeParadoxDepth([]);
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.inventory.bothPolesPairCount).toBe(0);
    expect(empty.summary[0]).toContain("No written lines");
    const fromString = analyzeParadoxDepth(
      "open and closed\n\nlight and dark",
    );
    expect(fromString.inventory.writtenLineCount).toBe(2);
    expect(fromString.inventory.stanzaCount).toBe(2);
    expect(fromString.assertions.eventCount).toBe(2);
    const plain = analyzeParadoxDepth(["the road runs on"]);
    expect(plain.inventory.bothPolesPairCount).toBe(0);
    expect(plain.notes.join(" ")).toContain(
      "No catalogued pair stands with both poles present",
    );
  });
});

describe("catalog, helpers, and descriptive gates", () => {
  it("catalog pairs and domains are complete and unique", () => {
    expect(PARADOX_PAIRS).toHaveLength(73);
    expect(new Set(PARADOX_PAIR_IDS).size).toBe(73);
    for (const pair of PARADOX_PAIRS) {
      expect(pair.poleAForms.length).toBeGreaterThan(0);
      expect(pair.poleBForms.length).toBeGreaterThan(0);
      expect(pair.tension.length).toBeGreaterThan(0);
      expect(pair.counterReading.length).toBeGreaterThan(0);
      expect(pair.provenance.licenseLane).toBe("original");
      expect(pair.provenance.version).toBe("paradox-depth-1");
      expect(getParadoxPair(pair.id)).toBe(pair);
    }
    expect(getParadoxPair("nope")).toBeNull();
    expect(PARADOX_DOMAINS).toHaveLength(17);
    for (const domainEntry of PARADOX_DOMAINS) {
      expect(getParadoxDomain(domainEntry.id)).toBe(domainEntry);
      if (domainEntry.id !== "writer-added") {
        expect(
          PARADOX_PAIRS.some((pair) => pair.domain === domainEntry.id),
        ).toBe(true);
      }
    }
  });

  it("word helpers gather by form family", () => {
    expect(normalizeParadoxWord("Door's")).toBe("door");
    expect(normalizeParadoxWords("Open, and CLOSED!")).toEqual([
      "open",
      "and",
      "closed",
    ]);
    expect(paradoxWordBases("losing")).toContain("lose");
    expect(paradoxIdForName("Shelter / Cage")).toBe("shelter-cage");
    expect(catalogParadoxForWord("losing")).toMatchObject({
      pole: "b",
    });
    expect(catalogParadoxForWord("losing")?.pair.id).toBe("win-lose");
    expect(catalogParadoxForWord("chains")?.pair.id).toBe("free-captive");
    expect(catalogParadoxForWord("chains")?.pole).toBe("b");
    expect(catalogParadoxForWord("unobtainium")).toBeNull();
    // "inner" folds to the base "in", but the word "in" is not
    // a pole standing; "go" is a pole wording in its own right.
    expect(catalogParadoxForWord("in")).toBeNull();
    expect(catalogParadoxForWord("go")?.pair.id).toBe("come-go");
    expect(
      analyzeParadoxInventory(["open in the morning"]).singlePolePairs.map(
        (pair) => pair.pairId,
      ),
    ).not.toContain("inside-outside");
  });

  it("features and shapes carry tradition, limits, provenance", () => {
    expect(PARADOX_DEPTH_FEATURE_IDS).toEqual([
      "opposition-inventory",
      "both-poles-assertion",
      "self-negation-and-reversal",
      "framing-and-resolution",
      "declared-paradoxes",
      "system-and-shapes",
    ]);
    for (const feature of PARADOX_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.definition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(feature.example.length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(getParadoxDepthFeature(feature.id)).toBe(feature);
    }
    expect(getParadoxDepthFeature("nope")).toBeNull();
    expect(PARADOX_SHAPE_IDS).toHaveLength(13);
    for (const shape of PARADOX_SHAPES) {
      expect(shape.tradition.length).toBeGreaterThan(0);
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(shape.limits.length).toBeGreaterThan(0);
      expect(shape.provenance.licenseLane).toBe("original");
      expect(getParadoxShape(shape.id)).toBe(shape);
    }
    expect(getParadoxShape("leitmotif")).toBeNull();
  });

  it("aggregate summary describes the fixture", () => {
    const analysis = analyzeParadoxDepth(FIXTURE);
    expect(analysis.version).toBe("paradox-depth-1");
    expect(analysis.summary[0]).toContain(
      "8 contrary pairs stand with both poles present",
    );
    expect(analysis.summary[1]).toContain("10 both-poles events");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
  });

  it("no error language and no grading keys anywhere", () => {
    const analysis = analyzeParadoxDepth(FIXTURE);
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...analysis.shapes.matches.map((match) => match.evidence),
      ...PARADOX_DEPTH_FEATURES.flatMap((f) => [
        f.name, f.tradition, f.definition, f.detection, f.limits, f.example,
      ]),
      ...PARADOX_SHAPES.flatMap((s) => [
        s.name, s.tradition, s.definition, s.limits,
      ]),
      ...PARADOX_PAIRS.flatMap((pair) => [
        pair.name, pair.tension, pair.counterReading,
      ]),
      ...PARADOX_DOMAINS.flatMap((d) => [
        d.name, d.description, d.counterReading,
      ]),
    ];
    for (const text of copy) {
      expect(errorLanguageIn(text), text).toBeNull();
    }
    const forbidden = new Set(FORBIDDEN_FLAG_KEYS);
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          expect(forbidden.has(key), key).toBe(false);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(PARADOX_DEPTH_FEATURES);
    walk(PARADOX_SHAPES);
    walk(PARADOX_PAIRS);
    walk(PARADOX_DOMAINS);
  });
});
