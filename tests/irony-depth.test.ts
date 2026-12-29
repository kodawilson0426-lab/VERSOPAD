// Irony depth analyzer tests (wave 25, lane 2).
// Fixtures are hand-computed: signal occurrences from the authored
// catalog (sincere and dry alike), candidate moments from anchor /
// complement pairing inside the stated window (set formulas
// completing only in their own line), echo from changed company,
// and declared gaps read at their stated wording. The descriptive
// rule is asserted mechanically: no graded keys and no error
// language.
import { describe, expect, it } from "vitest";
import {
  IRONY_COMPLEMENTS,
  IRONY_DEPTH_FEATURES,
  IRONY_DEPTH_FEATURE_IDS,
  IRONY_KINDS,
  IRONY_KIND_IDS,
  IRONY_SHAPES,
  IRONY_SHAPE_IDS,
  IRONY_SIGNALS,
  IRONY_SIGNAL_IDS,
  analyzeDeclaredIronies,
  analyzeIronyDepth,
  analyzeIronyEcho,
  analyzeIronyInventory,
  analyzeIronyMoments,
  analyzeIronyShapes,
  analyzeIronySystem,
  analyzeIronyVoiceTarget,
  catalogIronyForWord,
  getIronyDepthFeature,
  getIronyKind,
  getIronyShape,
  getIronySignal,
  ironyIdForName,
  ironyWordBases,
  normalizeIronyWord,
  normalizeIronyWords,
  type IronyDepthInput,
} from "../src/engine/ironyDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: IronyDepthInput = {
  lines: [
    { text: "the garden was lovely in the morning", section: "Verse", voice: "A" },
    { text: "we drank tea and watched the road", section: "Verse", voice: "A" },
    { text: "great, the car is broken again", section: "Verse", voice: "A" },
    { text: "thanks a lot for the flat tire", section: "Verse", voice: "A" },
    { text: "obviously we were stuck at the gate", section: "Hook", voice: "B" },
    { text: "we were supposed to arrive by noon, instead we were stranded", section: "Hook", voice: "B" },
    { text: "a bit of a disaster, really", section: "Verse", voice: "A" },
    { text: "\"perfect,\" she said, soaked to the bone", section: "Verse", voice: "A" },
    { text: "yeah right", section: "Hook", voice: "B" },
    { text: "little did he know the road was ruined", section: "Hook", voice: "B" },
    { text: "fate, of all things, turned out kind", section: "Verse", voice: "A" },
    { text: "lovely, another late train", section: "Verse", voice: "A" },
  ],
  declaredIronies: [
    {
      name: "garden praise turned",
      saidForms: ["lovely"],
      meantForms: ["miserable"],
      target: "garden",
    },
    { name: "absent aside", saidForms: ["splendid"], meantForms: ["awful"] },
    { name: "dry thanks", saidForms: ["thanks a lot"], target: "flat tire" },
  ],
};

describe("signal inventory", () => {
  it("counts present, untouched, and kind spread", () => {
    const inventory = analyzeIronyInventory(FIXTURE);
    expect(inventory.writtenLineCount).toBe(12);
    expect(inventory.wordCount).toBe(79);
    expect(inventory.stanzaCount).toBe(1);
    expect(inventory.signalCount).toBe(119);
    expect(inventory.presentSignalCount).toBe(21);
    expect(inventory.untouchedSignalCount).toBe(98);
    expect(inventory.occurrenceCount).toBe(22);
    expect(inventory.momentCount).toBe(10);
    expect(inventory.quotedOccurrenceCount).toBe(1);
    expect(inventory.negatedOccurrenceCount).toBe(0);
    expect(inventory.mostFrequentSignalIds).toEqual(["lovely"]);
    expect(inventory.topSignalShare).toBeCloseTo(2 / 22, 4);
    expect(inventory.listedSignalCount).toBe(21);
    expect(inventory.omittedSignalCount).toBe(0);
    expect(
      inventory.signals.map((signal) => [
        signal.signalId,
        signal.occurrenceCount,
      ]),
    ).toEqual([
      ["lovely", 2],
      ["broken", 1],
      ["great", 1],
      ["flat-tire", 1],
      ["thanks-a-lot", 1],
      ["obviously", 1],
      ["stuck", 1],
      ["instead", 1],
      ["stranded", 1],
      ["supposed-to", 1],
      ["a-bit", 1],
      ["disaster", 1],
      ["perfect", 1],
      ["soaked", 1],
      ["yeah-right", 1],
      ["little-did", 1],
      ["ruined", 1],
      ["fate", 1],
      ["of-all", 1],
      ["turned-out", 1],
      ["late", 1],
    ]);
  });

  it("summarizes kinds and single signals", () => {
    const inventory = analyzeIronyInventory(FIXTURE);
    expect(inventory.kindCounts).toEqual([
      { kind: "praise", signalCount: 3, occurrenceCount: 4, momentCount: 3 },
      { kind: "gratitude", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
      { kind: "certainty", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
      { kind: "expectation", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
      { kind: "adverse", signalCount: 8, occurrenceCount: 8, momentCount: 7 },
      { kind: "reversal", signalCount: 3, occurrenceCount: 3, momentCount: 2 },
      { kind: "understatement", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
      { kind: "fate", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
      { kind: "knowledge-gap", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
      { kind: "formula", signalCount: 1, occurrenceCount: 1, momentCount: 1 },
    ]);
    const lovely = inventory.signals[0];
    expect(lovely).toMatchObject({
      signalId: "lovely",
      kind: "praise",
      momentCount: 1,
      anchorMomentCount: 1,
      complementMomentCount: 0,
      firstWrittenIndex: 0,
      lastWrittenIndex: 11,
      lineIndices: [0, 11],
      voices: ["A"],
      sections: ["Verse"],
    });
    expect(lovely.forms).toEqual([{ form: "lovely", count: 2 }]);
    const stranded = inventory.signals.find(
      (signal) => signal.signalId === "stranded",
    );
    // Stranded stands in the expectation line, but the nearest
    // complement to "supposed to" is "instead", so stranded
    // completes no moment.
    expect(stranded?.momentCount).toBe(0);
  });

  it("longer wording stands over the shorter it contains", () => {
    const inventory = analyzeIronyInventory([
      "just great, another flat tire",
      "thanks a lot",
    ]);
    expect(inventory.signals.map((signal) => signal.signalId)).toEqual([
      "flat-tire",
      "just-great",
      "thanks-a-lot",
    ]);
    expect(inventory.occurrenceCount).toBe(3);
    const moments = analyzeIronyMoments(["just great, another flat tire"]);
    expect(moments.momentCount).toBe(1);
    expect(moments.moments[0]).toMatchObject({
      shape: "formula-with-complement",
      anchorSignalId: "just-great",
      complementSignalId: "flat-tire",
    });
  });

  it("gathers inflections by form family", () => {
    const inventory = analyzeIronyInventory([
      "stranded by the cancelled train, obviously",
    ]);
    expect(
      inventory.signals.map((signal) => signal.signalId),
    ).toEqual(["cancelled", "obviously", "stranded"]);
  });
});

describe("candidate moments", () => {
  it("reads moments with shape, order, and voice counts", () => {
    const moments = analyzeIronyMoments(FIXTURE);
    expect(moments.momentCount).toBe(10);
    expect(moments.soloFormulaCount).toBe(1);
    expect(moments.sameLineMomentCount).toBe(10);
    expect(moments.neighbouringMomentCount).toBe(0);
    expect(moments.anchorFirstCount).toBe(9);
    expect(moments.complementFirstCount).toBe(0);
    expect(moments.shapeCounts).toEqual([
      { label: "praise-beside-mishap", count: 3 },
      { label: "gratitude-beside-harm", count: 1 },
      { label: "certainty-undercut", count: 1 },
      { label: "expectation-reversed", count: 1 },
      { label: "understatement-of-mishap", count: 1 },
      { label: "formula-alone", count: 1 },
      { label: "knowledge-gap", count: 1 },
      { label: "fate-reversal", count: 1 },
    ]);
    expect(moments.quotedAnchorCount).toBe(1);
    expect(moments.sameVoiceMomentCount).toBe(10);
    expect(moments.differentVoiceMomentCount).toBe(0);
    expect(moments.unlabelledVoiceMomentCount).toBe(0);
    expect(moments.sameStanzaMomentCount).toBe(10);
    expect(moments.cueCounts).toEqual([{ label: "quoted", count: 1 }]);
  });

  it("names the evidence and counter-reading beside each moment", () => {
    const moments = analyzeIronyMoments(FIXTURE);
    expect(moments.moments[0]).toMatchObject({
      shape: "praise-beside-mishap",
      anchorSignalId: "great",
      complementSignalId: "broken",
      order: "anchor-first",
      lineDistance: 0,
      writtenIndices: [2],
      voices: ["A"],
      sections: ["Verse"],
      sameVoice: true,
    });
    expect(moments.moments[0].evidence).toContain(
      '"great" (praise) stands in the same line as "broken" (adverse)',
    );
    expect(moments.moments[0].counterReading.length).toBeGreaterThan(0);
    const solo = moments.moments.find(
      (moment) => moment.shape === "formula-alone",
    );
    expect(solo).toMatchObject({
      anchorSignalId: "yeah-right",
      complementSignalId: null,
      order: "solo",
    });
    const expectation = moments.moments.find(
      (moment) => moment.shape === "expectation-reversed",
    );
    // Nearest complement to "supposed to" is "instead", not
    // the farther "stranded".
    expect(expectation?.complementSignalId).toBe("instead");
    expect(expectation?.contextKinds).toEqual([
      "expectation",
      "reversal",
      "adverse",
    ]);
  });

  it("reads split anchor and complement across neighbouring lines", () => {
    const moments = analyzeIronyMoments({
      lines: [
        { text: "great news from the depot", voice: "A", section: "Verse" },
        { text: "the car is broken", voice: "B", section: "Hook" },
      ],
    });
    expect(moments.momentCount).toBe(1);
    expect(moments.neighbouringMomentCount).toBe(1);
    expect(moments.moments[0]).toMatchObject({
      lineDistance: 1,
      writtenIndices: [0, 1],
      order: "anchor-first",
      sameVoice: false,
      sameSection: false,
      voices: ["A", "B"],
    });
    // A zero window reads same-line moments only.
    expect(
      analyzeIronyMoments({
        lines: ["great news", "the car is broken"],
        lineWindow: 0,
      }).momentCount,
    ).toBe(0);
    // Unlabelled lines are never assigned a guessed voice.
    const unlabelled = analyzeIronyMoments([
      "great news",
      "the car is broken",
    ]);
    expect(unlabelled.moments[0].sameVoice).toBeNull();
    expect(unlabelled.unlabelledVoiceMomentCount).toBe(1);
    // Complement first, in one line.
    const reversed = analyzeIronyMoments(["the car is broken, great"]);
    expect(reversed.moments[0].order).toBe("complement-first");
    expect(reversed.complementFirstCount).toBe(1);
  });

  it("a set formula completes only in its own line", () => {
    const moments = analyzeIronyMoments([
      "the car is broken",
      "yeah right",
      "the road was ruined",
    ]);
    expect(moments.momentCount).toBe(1);
    expect(moments.moments[0].shape).toBe("formula-alone");
    expect(moments.notes.join(" ")).toContain("formula wording alone");
  });

  it("negated praise and negated mishap never make a moment", () => {
    const negatedPraise = analyzeIronyMoments([
      "not great, the car is broken",
    ]);
    expect(negatedPraise.momentCount).toBe(0);
    expect(negatedPraise.notes.join(" ")).toContain("negated anchor");
    const inventory = analyzeIronyInventory([
      "not great, the car is broken",
    ]);
    expect(inventory.negatedOccurrenceCount).toBe(1);
    expect(
      analyzeIronyMoments(["great, the car is not broken"]).momentCount,
    ).toBe(0);
    // Negation inside a signal is part of the signal.
    const understatement = analyzeIronyMoments([
      "not exactly a disaster",
    ]);
    expect(understatement.momentCount).toBe(1);
    expect(understatement.moments[0].shape).toBe(
      "understatement-of-mishap",
    );
  });

  it("reads punctuation, quotation, and emphasis cues", () => {
    const loud = analyzeIronyMoments(["GREAT... the car is broken?!"]);
    expect(loud.moments[0].cues).toEqual([
      "exclamation",
      "question",
      "ellipsis",
      "capitalised-word",
    ]);
    const emphasised = analyzeIronyMoments([
      "*great*, the car is broken",
    ]);
    expect(emphasised.moments[0].cues).toContain("emphasised");
    const scare = analyzeIronyMoments(["'perfect', she said, soaked"]);
    expect(scare.moments[0].anchorQuoted).toBe(true);
    expect(scare.moments[0].cues).toContain("quoted");
  });
});

describe("voice and target", () => {
  it("profiles voices and sections as carriers", () => {
    const reading = analyzeIronyVoiceTarget(FIXTURE);
    expect(
      reading.voiceProfiles.map((profile) => [
        profile.label,
        profile.writtenLineCount,
        profile.occurrenceCount,
        profile.momentCount,
      ]),
    ).toEqual([
      ["A", 8, 14, 6],
      ["B", 4, 8, 4],
    ]);
    expect(
      reading.sectionProfiles.map((profile) => profile.label),
    ).toEqual(["Verse", "Hook"]);
    expect(reading.unlabelledVoiceLineCount).toBe(0);
    expect(reading.targetCounts).toEqual([
      { label: "none-nearby", count: 11 },
      { label: "self", count: 5 },
      { label: "third-person", count: 4 },
      { label: "fate-or-universe", count: 2 },
    ]);
    expect(reading.momentTargetCounts).toEqual([
      { label: "none-nearby", count: 6 },
      { label: "self", count: 2 },
      { label: "third-person", count: 2 },
    ]);
    expect(reading.selfDirectedMomentCount).toBe(2);
    expect(reading.quotedAnchorMomentCount).toBe(1);
  });

  it("reads addressed, named, and fate target wording", () => {
    const addressed = analyzeIronyMoments([
      "thanks a lot, you locked us out",
    ]);
    expect(addressed.moments[0]).toMatchObject({
      shape: "gratitude-beside-harm",
      complementSignalId: "locked-out",
      anchorTargetKind: "addressed",
      anchorTargetWord: "you",
    });
    const named = analyzeIronyMoments([
      "great work, Marcus, the bridge collapsed",
    ]);
    expect(named.moments[0]).toMatchObject({
      anchorTargetKind: "named-candidate",
      anchorTargetWord: "Marcus",
    });
    const fate = analyzeIronyMoments([
      "obviously the universe left us stuck",
    ]);
    // Both the certainty anchor and the fate anchor complete
    // against "stuck"; the certainty anchor's nearest target
    // wording is the universe.
    expect(fate.momentCount).toBe(2);
    expect(fate.moments[0]).toMatchObject({
      shape: "certainty-undercut",
      anchorTargetKind: "fate-or-universe",
      anchorTargetWord: "universe",
    });
    expect(fate.moments[1].shape).toBe("fate-reversal");
    // The target window is the writer's to state.
    const narrow = analyzeIronyMoments({
      lines: ["great work, Marcus, the bridge collapsed"],
      targetWindowWords: 1,
    });
    expect(narrow.moments[0].anchorTargetKind).toBe("none-nearby");
  });
});

describe("echo and return", () => {
  it("finds the turned echo and kind succession", () => {
    const echo = analyzeIronyEcho(FIXTURE);
    expect(echo.returningSignalCount).toBe(1);
    expect(echo.returningSignals[0]).toEqual({
      signalId: "lovely",
      kind: "praise",
      occurrenceCount: 2,
      firstWrittenIndex: 0,
      lastWrittenIndex: 11,
      spanLines: 11,
      withMishapNearCount: 1,
      withoutMishapNearCount: 1,
      firstWithMishapNear: false,
      lastWithMishapNear: true,
      turnedEcho: "gained-mishap",
      lineIndices: [0, 11],
    });
    expect(echo.turnedEchoCount).toBe(1);
    expect(echo.turnedEchoSignalIds).toEqual(["lovely"]);
    expect(echo.repeatedLineCount).toBe(0);
    expect(echo.kindSequenceLength).toBe(20);
    expect(echo.kindSequence.slice(0, 4)).toEqual([
      "praise",
      "adverse",
      "gratitude",
      "adverse",
    ]);
    expect(echo.kindTransitions[0]).toEqual({
      from: "praise",
      to: "adverse",
      count: 3,
    });
    expect(echo.anchorFirstMomentCount).toBe(9);
    expect(echo.complementFirstMomentCount).toBe(0);
  });

  it("reads a lost-mishap echo and repeated lines", () => {
    const echo = analyzeIronyEcho([
      "lovely, another late train",
      "we drank tea and watched the road",
      "the garden was lovely in the morning",
    ]);
    expect(echo.returningSignals[0].turnedEcho).toBe("lost-mishap");
    const repeated = analyzeIronyEcho([
      "yeah right",
      "the road runs on",
      "yeah right",
    ]);
    expect(repeated.repeatedLineCount).toBe(1);
    expect(repeated.repeatedLines[0]).toEqual({
      text: "yeah right",
      count: 2,
      lineIndices: [0, 2],
      signalIds: ["yeah-right"],
    });
  });
});

describe("declared irony", () => {
  it("reads said, meant, and target against the page", () => {
    const declared = analyzeDeclaredIronies(FIXTURE);
    expect(declared.declaredCount).toBe(3);
    expect(declared.readings[0]).toMatchObject({
      name: "garden praise turned",
      status: "said-present",
      meantStatus: "absent",
      saidCount: 2,
      saidLineIndices: [0, 11],
      meantCount: 0,
      saidWithComplementCount: 1,
      targetOccurrenceCount: 1,
      targetNearSaidCount: 1,
      targetLineIndices: [0],
    });
    expect(declared.readings[1]).toMatchObject({
      status: "absent",
      meantStatus: "absent",
      saidCount: 0,
    });
    expect(declared.readings[2]).toMatchObject({
      status: "said-present",
      meantStatus: "not-stated",
      saidCount: 1,
      saidWithComplementCount: 1,
      targetNearSaidCount: 1,
    });
    expect(declared.absentDeclaredNames).toEqual(["absent aside"]);
    expect(declared.saidPresentDeclaredNames).toEqual([
      "garden praise turned",
      "dry thanks",
    ]);
    expect(declared.meantAbsentDeclaredNames).toEqual([
      "garden praise turned",
      "absent aside",
    ]);
    // Lovely and thanks-a-lot moments meet declared wording;
    // the other eight meet none.
    expect(declared.undeclaredCandidateCount).toBe(8);
  });

  it("a meant wording on the page reads as present", () => {
    const declared = analyzeDeclaredIronies({
      lines: ["lovely, another late train", "miserable weather all day"],
      declaredIronies: [
        {
          name: "garden praise turned",
          saidForms: ["lovely"],
          meantForms: ["miserable"],
          target: "train",
        },
      ],
    });
    expect(declared.readings[0]).toMatchObject({
      status: "said-present",
      meantStatus: "present",
      meantCount: 1,
      meantLineIndices: [1],
      targetNearSaidCount: 1,
    });
    expect(declared.undeclaredCandidateCount).toBe(0);
  });
});

describe("system and shapes", () => {
  it("reads kind meetings, groups, thirds, and the crowded line", () => {
    const system = analyzeIronySystem(FIXTURE);
    expect(system.presentKindCount).toBe(10);
    expect(system.presentSignalCount).toBe(21);
    expect(system.meetingCount).toBe(9);
    expect(system.neverMeetingKindPairCount).toBe(36);
    expect(system.meetings[0]).toEqual({
      kinds: ["praise", "adverse"],
      count: 3,
      lineIndices: [2, 7, 11],
    });
    expect(system.isolatedKinds).toEqual(["formula"]);
    expect(system.groups).toHaveLength(1);
    expect(system.groups[0].size).toBe(9);
    expect(system.crowdedLine).toMatchObject({
      writtenIndex: 5,
      occurrenceCount: 3,
      kindCount: 3,
      kinds: ["expectation", "reversal", "adverse"],
      signalIds: ["supposed-to", "instead", "stranded"],
    });
    expect(system.thirds).toEqual([
      { third: "beginning", momentCount: 2, signalCount: 5, occurrenceCount: 5 },
      { third: "middle", momentCount: 4, signalCount: 9, occurrenceCount: 9 },
      { third: "end", momentCount: 4, signalCount: 8, occurrenceCount: 8 },
    ]);
    expect(system.stanzaCount).toBe(1);
    expect(system.stanzasWithMomentCount).toBe(1);
    expect(system.stanzaMomentShare).toBe(1);
  });

  it("matches the named shapes the fixture carries", () => {
    const shapes = analyzeIronyShapes(FIXTURE);
    expect(shapes.matchedShapeIds).toEqual([
      "turned-echo",
      "crowded-signals",
      "expectation-arc",
      "knowledge-gap",
      "fate-reversal",
      "self-directed",
      "quoted-moment",
      "understatement",
      "declared-absent",
      "undeclared-candidate",
    ]);
    expect(shapes.matchCount).toBe(11);
    expect(shapes.omittedMatchCount).toBe(0);
    const selfDirected = shapes.matches.filter(
      (match) => match.shapeId === "self-directed",
    );
    expect(selfDirected.map((match) => match.signalIds)).toEqual([
      ["obviously"],
      ["supposed-to"],
    ]);
  });

  it("single, late, frame, refrain, and returning shapes match exactly", () => {
    const late = analyzeIronyShapes([
      "the road runs on",
      "we drank tea",
      "great, the car is broken",
    ]);
    expect(late.matchedShapeIds).toContain("single-dry-aside");
    expect(late.matchedShapeIds).toContain("late-turn");
    const refrain = analyzeIronyShapes([
      "yeah right",
      "the road runs on",
      "yeah right",
    ]);
    expect(refrain.matchedShapeIds).toContain("formula-refrain");
    expect(refrain.matchedShapeIds).toContain("returning-signal");
    expect(refrain.matchedShapeIds).toContain("frame-of-moments");
    expect(refrain.matchedShapeIds).not.toContain("single-dry-aside");
  });
});

describe("writer-added signals, exclusions, and options", () => {
  it("reads a writer-added signal beside the catalog", () => {
    const inventory = analyzeIronyInventory({
      lines: ["bless his heart, the car is broken"],
      additionalSignals: [
        {
          name: "bless his heart",
          kind: "formula",
          forms: ["bless his heart"],
        },
      ],
    });
    const added = inventory.signals.find(
      (signal) => signal.signalId === "bless-his-heart",
    );
    expect(added).toMatchObject({
      origin: "writer-added",
      kind: "formula",
      occurrenceCount: 1,
      momentCount: 1,
    });
    expect(inventory.signalCount).toBe(120);
    expect(inventory.customSignalCount).toBe(1);
  });

  it("excluded signals leave the reading and are named", () => {
    const inventory = analyzeIronyInventory({
      lines: ["great, the car is broken"],
      excludedSignals: ["great"],
    });
    expect(inventory.signals.map((signal) => signal.signalId)).toEqual([
      "broken",
    ]);
    expect(inventory.signalCount).toBe(118);
    expect(inventory.momentCount).toBe(0);
    expect(inventory.notes.join(" ")).toContain(
      "left out of this reading",
    );
    // Exclusion by wording works too.
    const byWording = analyzeIronyInventory({
      lines: ["thanks a lot for the flat tire"],
      excludedSignals: ["flat tire"],
    });
    expect(byWording.signals.map((signal) => signal.signalId)).toEqual([
      "thanks-a-lot",
    ]);
  });

  it("invalid options are set aside with a note, defaults read", () => {
    const moments = analyzeIronyMoments({
      lines: ["great news", "the car is broken"],
      lineWindow: 99,
      targetWindowWords: -1,
    });
    expect(moments.momentCount).toBe(1);
    expect(moments.notes.join(" ")).toContain("line window (99)");
    expect(moments.notes.join(" ")).toContain("target window (-1)");
  });

  it("caps list counts while totals stay exact", () => {
    const lines = Array.from(
      { length: 30 },
      () => "great, the car is broken",
    );
    const moments = analyzeIronyMoments(lines);
    expect(moments.momentCount).toBe(30);
    expect(moments.moments).toHaveLength(24);
    expect(moments.omittedMomentCount).toBe(6);
    const inventory = analyzeIronyInventory(lines);
    const great = inventory.signals.find(
      (signal) => signal.signalId === "great",
    );
    expect(great?.occurrenceCount).toBe(30);
    expect(great?.occurrences).toHaveLength(24);
    expect(great?.omittedOccurrenceCount).toBe(6);
  });

  it("empty, string, and bare-array inputs read honestly", () => {
    const empty = analyzeIronyDepth([]);
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.inventory.presentSignalCount).toBe(0);
    expect(empty.summary[0]).toContain("No written lines");
    const fromString = analyzeIronyDepth(
      "great, the car is broken\n\nlovely, another late train",
    );
    expect(fromString.inventory.writtenLineCount).toBe(2);
    expect(fromString.inventory.stanzaCount).toBe(2);
    expect(fromString.moments.momentCount).toBe(2);
    const plain = analyzeIronyDepth(["the road runs on"]);
    expect(plain.inventory.presentSignalCount).toBe(0);
    expect(plain.notes.join(" ")).toContain(
      "No catalogued irony signal stands",
    );
    const sincere = analyzeIronyDepth([
      "the garden was lovely in the morning",
    ]);
    expect(sincere.moments.momentCount).toBe(0);
    expect(sincere.notes.join(" ")).toContain(
      "no anchor stands within the stated line window",
    );
  });
});

describe("catalog, helpers, and descriptive gates", () => {
  it("catalog signals and kinds are complete and unique", () => {
    expect(IRONY_SIGNALS).toHaveLength(119);
    expect(new Set(IRONY_SIGNAL_IDS).size).toBe(119);
    for (const signal of IRONY_SIGNALS) {
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.length).toBeGreaterThan(0);
      expect(signal.counterReading.length).toBeGreaterThan(0);
      expect(signal.provenance.licenseLane).toBe("original");
      expect(signal.provenance.version).toBe("irony-depth-1");
      expect(getIronySignal(signal.id)).toBe(signal);
    }
    expect(getIronySignal("nope")).toBeNull();
    expect(IRONY_KINDS).toHaveLength(11);
    for (const kindEntry of IRONY_KINDS) {
      expect(getIronyKind(kindEntry.id)).toBe(kindEntry);
      expect(
        IRONY_SIGNALS.some((signal) => signal.kind === kindEntry.id),
      ).toBe(true);
      for (const complement of IRONY_COMPLEMENTS[kindEntry.id]) {
        expect(IRONY_KIND_IDS).toContain(complement);
      }
    }
    expect(IRONY_COMPLEMENTS.adverse).toEqual([]);
    expect(IRONY_COMPLEMENTS.reversal).toEqual([]);
    expect(getIronyKind("nope")).toBeNull();
  });

  it("word helpers gather by form family", () => {
    expect(normalizeIronyWord("Garden's")).toBe("garden");
    expect(normalizeIronyWords("Great, and BROKEN!")).toEqual([
      "great",
      "and",
      "broken",
    ]);
    expect(ironyWordBases("stranded")).toContain("strand");
    expect(ironyIdForName("Bless His Heart")).toBe("bless-his-heart");
    expect(catalogIronyForWord("stranded")?.id).toBe("stranded");
    expect(catalogIronyForWord("thanks")?.id).toBe("thanks");
    expect(catalogIronyForWord("obviously")?.kind).toBe("certainty");
    expect(catalogIronyForWord("unobtainium")).toBeNull();
  });

  it("features and shapes carry tradition, limits, provenance", () => {
    expect(IRONY_DEPTH_FEATURE_IDS).toEqual([
      "signal-inventory",
      "candidate-moments",
      "voice-and-target",
      "echo-and-return",
      "declared-irony",
      "system-and-shapes",
    ]);
    for (const feature of IRONY_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.definition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(feature.example.length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(getIronyDepthFeature(feature.id)).toBe(feature);
    }
    expect(getIronyDepthFeature("nope")).toBeNull();
    expect(IRONY_SHAPE_IDS).toHaveLength(15);
    for (const shape of IRONY_SHAPES) {
      expect(shape.tradition.length).toBeGreaterThan(0);
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(shape.limits.length).toBeGreaterThan(0);
      expect(shape.provenance.licenseLane).toBe("original");
      expect(getIronyShape(shape.id)).toBe(shape);
    }
    expect(getIronyShape("leitmotif")).toBeNull();
  });

  it("aggregate summary describes the fixture", () => {
    const analysis = analyzeIronyDepth(FIXTURE);
    expect(analysis.version).toBe("irony-depth-1");
    expect(analysis.summary[0]).toContain(
      "21 catalogued signals stand in 12 written lines",
    );
    expect(analysis.summary[1]).toContain("10 candidate moments");
    expect(analysis.summary.join(" ")).toContain("3 declared ironies");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
  });

  it("no error language and no grading keys anywhere", () => {
    const analysis = analyzeIronyDepth(FIXTURE);
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...analysis.moments.moments.flatMap((moment) => [
        moment.evidence,
        moment.counterReading,
      ]),
      ...analysis.shapes.matches.map((match) => match.evidence),
      ...IRONY_DEPTH_FEATURES.flatMap((f) => [
        f.name, f.tradition, f.definition, f.detection, f.limits, f.example,
      ]),
      ...IRONY_SHAPES.flatMap((s) => [
        s.name, s.tradition, s.definition, s.limits,
      ]),
      ...IRONY_SIGNALS.flatMap((signal) => [
        signal.name, signal.reading, signal.counterReading,
      ]),
      ...IRONY_KINDS.flatMap((kindEntry) => [
        kindEntry.name, kindEntry.description, kindEntry.counterReading,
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
    walk(IRONY_DEPTH_FEATURES);
    walk(IRONY_SHAPES);
    walk(IRONY_SIGNALS);
    walk(IRONY_KINDS);
  });
});
