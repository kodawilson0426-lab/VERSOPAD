// Symbol-depth tests (wave 22, lane 2).
// Fixtures are hand-computed: a nine-line, three-stanza piece
// built on a brass key, a river, a seed, and a door, with a
// chain and ash standing opposed but never meeting — inventory,
// charged contexts, declared meanings read against the page,
// development, the symbol system, and the caps.
// No grading: copy passes the error-language gate and readings
// carry no score/rank/grade keys; associations are authored
// starting points and meaning is explicitly not measured.
import { describe, expect, it } from "vitest";
import {
  MAX_SYMBOL_LINES,
  SYMBOL_CATALOG,
  SYMBOL_CATALOG_IDS,
  SYMBOL_CUES,
  SYMBOL_CUE_IDS,
  SYMBOL_DEPTH_FEATURES,
  SYMBOL_DEPTH_FEATURE_IDS,
  SYMBOL_FAMILIES,
  SYMBOL_FAMILY_IDS,
  SYMBOL_GLOSS_MARKERS,
  SYMBOL_OPPOSITIONS,
  SYMBOL_OPPOSITION_IDS,
  SYMBOL_SHAPES,
  SYMBOL_SHAPE_IDS,
  SYMBOL_STATE_GROUPS,
  SYMBOL_STATE_GROUP_IDS,
  analyzeDeclaredSymbols,
  analyzeSymbolContexts,
  analyzeSymbolDepth,
  analyzeSymbolDevelopment,
  analyzeSymbolInventory,
  analyzeSymbolShapes,
  analyzeSymbolSystem,
  catalogSymbolForWord,
  getSymbolCatalogEntry,
  getSymbolCue,
  getSymbolDepthFeature,
  getSymbolFamily,
  getSymbolOpposition,
  getSymbolShape,
  getSymbolStateGroup,
  normalizeSymbolWord,
  normalizeSymbolWords,
  symbolIdForName,
  symbolWordBases,
} from "../src/engine/symbolDepth";
import { errorLanguageIn } from "../src/engine/gates";

const PIECE = [
  "The brass key turned in the cold lock",
  "Mara kept the key under the stair",
  "The key meant freedom, or so she said",
  "",
  "A chain held the gate against the river",
  "The river carried ash toward the sea",
  "She planted a seed beside the door",
  "",
  "The broken key lay beside the seed",
  "At last the door stood open to the river",
  "The seed, not the key, was her freedom",
].join("\n");

const DECLARED = [
  {
    name: "Brass key",
    forms: ["brass key", "key"],
    meanings: ["freedom", "home"],
  },
  { name: "Silver bell", meanings: ["warning"] },
];

describe("the brass key piece: inventory", () => {
  it("present symbols, candidates, singles, families", () => {
    const result = analyzeSymbolInventory(PIECE);
    expect(result.writtenLineCount).toBe(9);
    expect(result.stanzaCount).toBe(3);
    expect(result.wordCount).toBe(69);
    expect(result.minOccurrences).toBe(2);
    expect(result.contextWindowWords).toBe(4);
    expect(result.catalogSymbolCount).toBe(80);
    expect(result.customSymbolCount).toBe(0);
    expect(result.excludedSymbolCount).toBe(0);
    expect(result.presentCount).toBe(10);
    expect(result.presentSymbols.map((s) => [s.id, s.count])).toEqual([
      ["key", 5],
      ["river", 3],
      ["seed", 3],
      ["door", 2],
      ["lock", 1],
      ["stair", 1],
      ["chain", 1],
      ["gate", 1],
      ["ash", 1],
      ["sea", 1],
    ]);
    expect(result.candidateCount).toBe(4);
    expect(result.candidates.map((s) => s.id)).toEqual([
      "key",
      "river",
      "seed",
      "door",
    ]);
    expect(result.candidates.map((s) => s.candidateReason)).toEqual([
      "returning-and-glossed",
      "returning",
      "returning",
      "returning",
    ]);
    expect(result.singleCount).toBe(6);
    expect(result.singleIds).toEqual([
      "lock",
      "stair",
      "chain",
      "gate",
      "ash",
      "sea",
    ]);
    expect(result.symbolOccurrenceCount).toBe(19);
    expect(result.candidateOccurrenceCount).toBe(13);
    expect(result.linesWithSymbol).toBe(9);
    expect(result.linesWithSymbolShare).toBe(1);
    expect(result.linesWithCandidate).toBe(9);
    expect(result.mostReturns).toBe(5);
    expect(result.mostReturnedIds).toEqual(["key"]);
    expect(
      result.familyCounts.map((row) => [
        row.family,
        row.symbolCount,
        row.occurrenceCount,
        row.occurrenceShare,
        row.symbolIds,
      ]),
    ).toEqual([
      ["plant-and-earth", 1, 3, 0.1579, ["seed"]],
      ["water", 2, 4, 0.2105, ["river", "sea"]],
      ["fire-and-light", 1, 1, 0.0526, ["ash"]],
      [
        "dwelling-and-threshold",
        3,
        4,
        0.2105,
        ["door", "stair", "gate"],
      ],
      [
        "object-and-keepsake",
        3,
        7,
        0.3684,
        ["key", "lock", "chain"],
      ],
    ]);

    const key = result.candidates[0];
    expect(key.name).toBe("Key");
    expect(key.family).toBe("object-and-keepsake");
    expect(key.origin).toBe("catalog");
    expect(key.forms).toEqual(["key"]);
    expect(key.associations).toContain("freedom carried small");
    expect(key.counterReadings.length).toBeGreaterThan(0);
    expect(key.returnCount).toBe(4);
    expect(key.formCounts).toEqual([
      { form: "key", count: 5, writtenIndexes: [0, 1, 2, 6, 8] },
    ]);
    expect(key.writtenIndexes).toEqual([0, 1, 2, 6, 8]);
    expect(key.lineCount).toBe(5);
    expect(key.lineShare).toBe(0.5556);
    expect(key.stanzaIndexes).toEqual([0, 0, 0, 2, 2]);
    expect(key.stanzaCount).toBe(2);
    expect(key.stanzaShare).toBe(0.6667);
    expect(key.thirds).toEqual([
      { third: "beginning", count: 3, shareOfOccurrences: 0.6 },
      { third: "middle", count: 0, shareOfOccurrences: 0 },
      { third: "end", count: 2, shareOfOccurrences: 0.4 },
    ]);
    expect(key.firstPositionShare).toBe(0);
    expect(key.lastPositionShare).toBe(1);
    expect(key.spanLines).toBe(9);
    expect(key.perHundredWords).toBe(7.2464);
    expect(key.glossedCount).toBe(1);
    expect(key.chargedCount).toBe(3);
    expect(key.plainCount).toBe(1);
    expect(key.abstractCompanyWords).toEqual(["freedom"]);
    expect(key.stateGroupIds).toEqual(["breaking", "held-and-kept"]);
    expect(key.candidate).toBe(true);

    const river = result.candidates[1];
    expect(river.writtenIndexes).toEqual([3, 4, 7]);
    expect(river.glossedCount).toBe(0);
    expect(river.chargedCount).toBe(2);
    expect(river.plainCount).toBe(1);
    expect(river.abstractCompanyWords).toEqual([]);
    expect(river.stateGroupIds).toEqual(["opening", "held-and-kept"]);

    const seed = result.candidates[2];
    expect(seed.writtenIndexes).toEqual([5, 6, 8]);
    expect(seed.chargedCount).toBe(1);
    expect(seed.plainCount).toBe(2);
    expect(seed.stateGroupIds).toEqual(["growing"]);
  });

  it("inflections gather, exact forms stand beside the symbol", () => {
    const ashes = analyzeSymbolInventory([
      "Ashes on the stair",
      "The ash in her hand",
    ]);
    const ash = ashes.candidates.find((s) => s.id === "ash");
    expect(ash?.count).toBe(2);
    expect(ash?.formCounts).toEqual([
      { form: "ashes", count: 1, writtenIndexes: [0] },
      { form: "ash", count: 1, writtenIndexes: [1] },
    ]);

    const winter = analyzeSymbolInventory([
      "Snow on the roof",
      "Winter kept the gate",
    ]);
    const season = winter.candidates.find((s) => s.id === "winter");
    expect(season?.count).toBe(2);
    expect(season?.forms).toEqual(["winter", "snow", "frost"]);
    expect(season?.formCounts.map((row) => row.form)).toEqual([
      "snow",
      "winter",
    ]);
    expect(season?.chargedCount).toBe(1);
    expect(season?.plainCount).toBe(1);
  });

  it("a single glossed appearance reads as a candidate", () => {
    const result = analyzeSymbolInventory([
      "The bell meant warning over the harbor",
    ]);
    expect(result.presentCount).toBe(1);
    expect(result.candidateCount).toBe(1);
    expect(result.candidates[0].id).toBe("bell");
    expect(result.candidates[0].candidateReason).toBe("glossed-single");
    expect(result.singleCount).toBe(0);
    expect(result.notes.join(" ")).toContain("glossed appearance");
  });
});

describe("the brass key piece: charged contexts", () => {
  it("occurrence cues, kinds, and cue counts", () => {
    const result = analyzeSymbolContexts(PIECE);
    expect(result.candidateCount).toBe(4);
    expect(result.candidateOccurrenceCount).toBe(13);
    expect(result.glossedCount).toBe(1);
    expect(result.chargedCount).toBe(7);
    expect(result.plainCount).toBe(5);
    expect(result.glossedShare).toBe(0.0769);
    expect(result.chargedShare).toBe(0.5385);
    expect(result.plainShare).toBe(0.3846);
    expect(
      result.cueCounts.map((row) => [row.cueId, row.count]),
    ).toEqual([
      ["explicit-gloss", 1],
      ["abstract-company", 2],
      ["state-company", 6],
      ["negated", 1],
      ["addressed", 0],
      ["possessive-company", 0],
      ["capitalized", 0],
      ["line-opening", 0],
      ["line-closing", 4],
      ["repeated-in-line", 0],
      ["question-line", 0],
    ]);
    expect(result.glossedOccurrences).toEqual([
      {
        symbolId: "key",
        writtenIndex: 2,
        lineText: "The key meant freedom, or so she said",
        glossMarkers: ["meant"],
        abstractWords: ["freedom"],
      },
    ]);

    const key = result.symbols[0];
    expect(key.contextKindSequence).toEqual([
      "plain-company",
      "charged-company",
      "explicitly-glossed",
      "charged-company",
      "charged-company",
    ]);
    expect(key.occurrences.map((occ) => occ.cueIds)).toEqual([
      [],
      ["state-company"],
      ["explicit-gloss", "abstract-company"],
      ["state-company"],
      ["abstract-company", "negated"],
    ]);
    expect(key.occurrences[1].stateHits).toEqual([
      { groupId: "held-and-kept", word: "kept", displayWord: "kept" },
    ]);
    expect(key.occurrences[3].stateHits).toEqual([
      { groupId: "breaking", word: "broken", displayWord: "broken" },
    ]);
    expect(key.occurrences[4].negationWords).toEqual(["not"]);
    expect(key.occurrences[4].abstractWords).toEqual(["freedom"]);

    const river = result.symbols[1];
    expect(river.occurrences.map((occ) => occ.cueIds)).toEqual([
      ["line-closing"],
      ["state-company"],
      ["state-company", "line-closing"],
    ]);
    const seed = result.symbols[2];
    expect(seed.occurrences.map((occ) => occ.contextKind)).toEqual([
      "charged-company",
      "plain-company",
      "plain-company",
    ]);
    // Freedom stands in the seed's line but outside its window:
    // company is neighbouring words, and the window is stated.
    expect(seed.occurrences[2].abstractWords).toEqual([]);
    const door = result.symbols[3];
    expect(door.occurrences.map((occ) => occ.cueIds)).toEqual([
      ["line-closing"],
      ["state-company"],
    ]);
  });

  it("address, possession, capitalization, repetition, question", () => {
    const result = analyzeSymbolContexts([
      "O Dove, my dove, why does the crow keep the light?",
      "The shadow kept the dove from the door",
    ]);
    const dove = result.symbols.find((row) => row.id === "dove");
    expect(dove?.count).toBe(3);
    expect(dove?.occurrences.map((occ) => occ.cueIds)).toEqual([
      ["addressed", "capitalized", "repeated-in-line", "question-line"],
      ["possessive-company", "repeated-in-line", "question-line"],
      ["state-company"],
    ]);
    expect(dove?.contextKindSequence).toEqual([
      "charged-company",
      "plain-company",
      "charged-company",
    ]);
    expect(dove?.occurrences[1].possessiveWords).toEqual(["my"]);

    const inventory = analyzeSymbolInventory([
      "O Dove, my dove, why does the crow keep the light?",
      "The shadow kept the dove from the door",
    ]);
    expect(inventory.candidates.map((s) => s.id)).toEqual(["dove"]);
    expect(inventory.singleIds).toEqual([
      "crow",
      "light",
      "shadow",
      "door",
    ]);
  });
});

describe("the brass key piece: declared meanings", () => {
  it("meanings near, meanings never near, absent, undeclared", () => {
    const result = analyzeDeclaredSymbols({
      lines: PIECE.split("\n"),
      declaredSymbols: DECLARED,
    });
    expect(result.declaredCount).toBe(2);
    expect(result.presentDeclaredCount).toBe(1);
    expect(result.absentNames).toEqual(["Silver bell"]);
    expect(result.candidateCount).toBe(4);
    expect(result.declaredCandidateIds).toEqual(["key"]);
    expect(result.undeclaredCandidateIds).toEqual([
      "river",
      "seed",
      "door",
    ]);
    expect(result.undeclaredCandidateCount).toBe(3);

    const brassKey = result.declared[0];
    expect(brassKey.name).toBe("Brass key");
    expect(brassKey.catalogId).toBe("key");
    expect(brassKey.present).toBe(true);
    expect(brassKey.count).toBe(5);
    expect(brassKey.writtenIndexes).toEqual([0, 1, 2, 6, 8]);
    expect(brassKey.formCounts).toEqual([
      { form: "key", count: 4, writtenIndexes: [1, 2, 6, 8] },
      { form: "brass key", count: 1, writtenIndexes: [0] },
    ]);
    expect(brassKey.occurrences[0]).toMatchObject({
      writtenIndex: 0,
      tokenIndex: 1,
      spanWords: 2,
      form: "brass key",
      displayForm: "brass key",
      nearMeanings: [],
    });
    expect(
      brassKey.occurrences.map((occ) => occ.nearMeanings),
    ).toEqual([[], [], ["freedom"], [], ["freedom"]]);
    expect(brassKey.meaningReadings).toEqual([
      {
        meaning: "freedom",
        nearOccurrenceCount: 2,
        nearWrittenIndexes: [2, 8],
        lineCountWithMeaning: 2,
        linesWithMeaningWithoutSymbol: 0,
        firstNearWrittenIndex: 2,
        lastNearWrittenIndex: 8,
      },
      {
        meaning: "home",
        nearOccurrenceCount: 0,
        nearWrittenIndexes: [],
        lineCountWithMeaning: 0,
        linesWithMeaningWithoutSymbol: 0,
        firstNearWrittenIndex: null,
        lastNearWrittenIndex: null,
      },
    ]);
    expect(brassKey.meaningsNearCount).toBe(1);
    expect(brassKey.meaningsNeverNear).toEqual(["home"]);
    expect(brassKey.firstHalfMeanings).toEqual([]);
    expect(brassKey.secondHalfMeanings).toEqual(["freedom"]);
    expect(brassKey.addedMeanings).toEqual(["freedom"]);
    expect(brassKey.setAsideMeanings).toEqual([]);
    expect(brassKey.conventionalAssociations).toContain(
      "freedom carried small",
    );
    expect(brassKey.associationOverlapWords).toEqual(["freedom"]);

    const silverBell = result.declared[1];
    expect(silverBell.catalogId).toBe("bell");
    expect(silverBell.present).toBe(false);
    expect(silverBell.count).toBe(0);
    expect(silverBell.meaningsNeverNear).toEqual(["warning"]);
  });

  it("a meaning living elsewhere is told apart from one never near", () => {
    const result = analyzeDeclaredSymbols({
      lines: [
        "The key under the stair",
        "Freedom in the far field",
        "The key beside the door",
      ],
      declaredSymbols: [
        { name: "Key", meanings: ["freedom", "home"] },
      ],
    });
    const key = result.declared[0];
    expect(key.count).toBe(2);
    expect(key.meaningReadings[0]).toMatchObject({
      meaning: "freedom",
      nearOccurrenceCount: 0,
      lineCountWithMeaning: 1,
      linesWithMeaningWithoutSymbol: 1,
    });
    expect(key.meaningsNeverNear).toEqual(["freedom", "home"]);
  });
});

describe("the brass key piece: development and system", () => {
  it("state careers, gaps, frame, carriers", () => {
    const result = analyzeSymbolDevelopment(PIECE);
    expect(result.candidateCount).toBe(4);
    const key = result.symbols[0];
    expect(key.gaps).toEqual([1, 1, 4, 2]);
    expect(key.gapStats).toEqual({
      count: 4,
      mean: 2,
      median: 1.5,
      min: 1,
      max: 4,
    });
    expect(key.longestAbsenceLines).toBe(3);
    expect(key.returnsAfterAbsence).toBe(1);
    expect(key.frameSymbol).toBe(true);
    expect(key.coversEveryStanza).toBe(false);
    expect(key.stateSequence.map((step) => step.stateGroupIds)).toEqual([
      [],
      ["held-and-kept"],
      [],
      ["breaking"],
      [],
    ]);
    expect(key.stateGroupCounts).toEqual([
      {
        groupId: "breaking",
        occurrenceCount: 1,
        occurrenceShare: 0.2,
        firstWrittenIndex: 6,
        lastWrittenIndex: 6,
      },
      {
        groupId: "held-and-kept",
        occurrenceCount: 1,
        occurrenceShare: 0.2,
        firstWrittenIndex: 1,
        lastWrittenIndex: 1,
      },
    ]);
    expect(key.earliestStateGroupIds).toEqual(["held-and-kept"]);
    expect(key.earliestStateWrittenIndex).toBe(1);
    expect(key.latestStateGroupIds).toEqual(["breaking"]);
    expect(key.latestStateWrittenIndex).toBe(6);
    expect(key.stateChanged).toBe(true);
    expect(key.firstAbstractWords).toEqual([]);
    expect(key.lastAbstractWords).toEqual(["freedom"]);
    expect(key.glossedWrittenIndexes).toEqual([2]);
    expect(key.voices).toEqual([{ label: null, count: 5 }]);
    expect(key.sections).toEqual([{ label: null, count: 5 }]);

    const river = result.symbols[1];
    expect(river.gaps).toEqual([1, 3]);
    expect(river.longestAbsenceLines).toBe(2);
    expect(river.returnsAfterAbsence).toBe(0);
    expect(river.thirds.map((row) => row.count)).toEqual([0, 2, 1]);
    expect(river.earliestStateGroupIds).toEqual(["held-and-kept"]);
    expect(river.latestStateGroupIds).toEqual(["opening"]);
    expect(river.stateChanged).toBe(true);

    const seed = result.symbols[2];
    expect(seed.earliestStateGroupIds).toEqual(["growing"]);
    expect(seed.latestStateGroupIds).toEqual(["growing"]);
    expect(seed.stateChanged).toBe(false);

    const door = result.symbols[3];
    expect(door.gaps).toEqual([2]);
    expect(door.stateChanged).toBe(false);
  });

  it("meetings, never-meetings, groups, oppositions, families", () => {
    const result = analyzeSymbolSystem(PIECE);
    expect(result.candidateCount).toBe(4);
    expect(result.consideredCandidateCount).toBe(4);
    expect(result.pairCount).toBe(6);
    expect(result.meetingPairCount).toBe(3);
    expect(
      result.pairs.map((pair) => [
        pair.firstId,
        pair.secondId,
        pair.lineMeetingCount,
        pair.sharedWrittenIndexes,
        pair.stanzaMeetingCount,
      ]),
    ).toEqual([
      ["key", "seed", 2, [6, 8], 1],
      ["seed", "door", 1, [5], 2],
      ["river", "door", 1, [7], 2],
    ]);
    expect(result.pairs[0].shareOfFirstLines).toBe(0.4);
    expect(result.pairs[0].shareOfSecondLines).toBe(0.6667);
    expect(result.pairs[0].oppositionId).toBeNull();
    expect(result.neverMeetingPairCount).toBe(3);
    expect(
      result.neverMeetingPairs.map((pair) => [
        pair.firstId,
        pair.secondId,
      ]),
    ).toEqual([
      ["key", "river"],
      ["key", "door"],
      ["river", "seed"],
    ]);
    expect(result.isolatedCandidateIds).toEqual([]);
    expect(result.groups).toEqual([
      {
        ids: ["key", "river", "seed", "door"],
        size: 4,
        lineCount: 9,
        meetingPairCount: 3,
      },
    ]);

    expect(result.oppositionReadings).toHaveLength(12);
    expect(result.oppositionPresentCount).toBe(2);
    expect(result.oppositionMeetingCount).toBe(0);
    const keyChain = result.oppositionReadings.find(
      (row) => row.id === "key-chain",
    );
    expect(keyChain).toMatchObject({
      firstCount: 5,
      secondCount: 1,
      bothPresent: true,
      lineMeetingCount: 0,
      sharedWrittenIndexes: [],
      balanceShare: 0.1667,
    });
    const seedAsh = result.oppositionReadings.find(
      (row) => row.id === "seed-ash",
    );
    expect(seedAsh).toMatchObject({
      firstCount: 3,
      secondCount: 1,
      bothPresent: true,
      balanceShare: 0.25,
    });
    const doorWall = result.oppositionReadings.find(
      (row) => row.id === "door-wall",
    );
    expect(doorWall).toMatchObject({
      firstCount: 2,
      secondCount: 0,
      bothPresent: false,
      balanceShare: 0,
    });
    const lightShadow = result.oppositionReadings.find(
      (row) => row.id === "light-shadow",
    );
    expect(lightShadow?.balanceShare).toBeNull();

    expect(
      result.familyMeetings.map((row) => [
        row.firstFamily,
        row.secondFamily,
        row.lineCount,
        row.sharedWrittenIndexes,
      ]),
    ).toEqual([
      ["dwelling-and-threshold", "object-and-keepsake", 2, [1, 3]],
      ["water", "dwelling-and-threshold", 2, [3, 7]],
      ["plant-and-earth", "object-and-keepsake", 2, [6, 8]],
      ["water", "object-and-keepsake", 1, [3]],
      ["water", "fire-and-light", 1, [4]],
      ["plant-and-earth", "dwelling-and-threshold", 1, [5]],
    ]);
    expect(result.familyMeetingCount).toBe(6);
  });

  it("voices, sections, and supplied stanzas are read as given", () => {
    const result = analyzeSymbolDevelopment({
      lines: [
        {
          text: "The key beside the door",
          voice: "Mara",
          section: "Verse",
          stanzaIndex: 0,
        },
        {
          text: "The river under the bridge",
          voice: "Jon",
          section: "Verse",
          stanzaIndex: 0,
        },
        {
          text: "Her key, her river, her door",
          voice: "Mara",
          section: "Hook",
          stanzaIndex: 1,
        },
      ],
    });
    expect(result.stanzaCount).toBe(2);
    const key = result.symbols.find((row) => row.id === "key");
    expect(key?.voices).toEqual([{ label: "Mara", count: 2 }]);
    expect(key?.sections).toEqual([
      { label: "Verse", count: 1 },
      { label: "Hook", count: 1 },
    ]);
    const river = result.symbols.find((row) => row.id === "river");
    expect(river?.voices).toEqual([
      { label: "Jon", count: 1 },
      { label: "Mara", count: 1 },
    ]);
    expect(river?.coversEveryStanza).toBe(true);
  });
});

describe("named shapes and the aggregate", () => {
  it("the brass key piece matches its shapes in catalog order", () => {
    const shapes = analyzeSymbolShapes({
      lines: PIECE.split("\n"),
      declaredSymbols: DECLARED,
    });
    expect(shapes.matchedShapeIds).toEqual([
      "frame-symbol",
      "glossed-symbol",
      "unglossed-returning-symbol",
      "transforming-symbol",
      "opposed-pair",
      "crowded-symbol-field",
      "declared-symbol-absent",
      "candidate-nobody-declared",
    ]);
    const unglossed = shapes.matches.find(
      (match) => match.id === "unglossed-returning-symbol",
    );
    expect(unglossed?.symbolIds).toEqual(["river", "seed"]);
    const transforming = shapes.matches.find(
      (match) => match.id === "transforming-symbol",
    );
    expect(transforming?.symbolIds).toEqual(["key", "river"]);
    const opposed = shapes.matches.find(
      (match) => match.id === "opposed-pair",
    );
    expect(opposed?.symbolIds).toEqual([
      "key",
      "chain",
      "seed",
      "ash",
    ]);
  });

  it("meeting opposites and a single sustained symbol", () => {
    const shapes = analyzeSymbolShapes([
      "O Dove, my dove, why does the crow keep the light?",
      "The shadow kept the dove from the door",
    ]);
    expect(shapes.matchedShapeIds).toEqual([
      "single-sustained-symbol",
      "unglossed-returning-symbol",
      "opposed-pair",
      "meeting-opposites",
    ]);
    const meeting = shapes.matches.find(
      (match) => match.id === "meeting-opposites",
    );
    expect(meeting?.symbolIds).toEqual(["dove", "crow"]);
    expect(meeting?.writtenIndexes).toEqual([0]);
  });

  it("empty, no-symbol, and lone-appearance pieces", () => {
    const empty = analyzeSymbolDepth("");
    expect(empty.inventory.writtenLineCount).toBe(0);
    expect(empty.inventory.presentCount).toBe(0);
    expect(empty.shapes.matches).toEqual([]);
    expect(empty.summary[0]).toContain("No written lines yet");

    const plain = analyzeSymbolDepth(["A plain table by the chair"]);
    expect(plain.inventory.presentCount).toBe(0);
    expect(plain.shapes.matchedShapeIds).toEqual([]);
    expect(plain.notes.join(" ")).toContain("starting vocabulary");

    const lone = analyzeSymbolDepth(["The dove over the field"]);
    expect(lone.inventory.presentCount).toBe(1);
    expect(lone.inventory.candidateCount).toBe(0);
    expect(lone.shapes.matchedShapeIds).toEqual(["lone-appearance"]);

    const glossed = analyzeSymbolDepth([
      "The bell meant warning over the harbor",
    ]);
    expect(glossed.shapes.matchedShapeIds).toEqual(["glossed-symbol"]);
  });

  it("the aggregate summary describes, and states its limits", () => {
    const analysis = analyzeSymbolDepth({
      lines: PIECE.split("\n"),
      declaredSymbols: DECLARED,
    });
    expect(analysis.version).toBe("symbol-depth-1");
    expect(analysis.summary[0]).toContain("9 written lines");
    expect(analysis.summary[0]).toContain("10 catalog symbols present");
    expect(analysis.summary.join(" ")).toContain(
      "glossed outright 1 time",
    );
    expect(analysis.summary.join(" ")).toContain(
      "key and chain (never in one line)",
    );
    expect(analysis.summary[analysis.summary.length - 1]).toContain(
      "not measured here",
    );
    expect(analysis.assumptions.join(" ")).toContain(
      "not a universal dictionary",
    );
  });
});

describe("writer-added symbols, exclusions, and options", () => {
  it("a writer-added symbol joins; an excluded one stands aside", () => {
    const result = analyzeSymbolInventory({
      lines: [
        "The brass token meant belonging",
        "Her token kept the harbor bell",
        "The bell, the bell, the bell",
      ],
      additionalSymbols: [
        {
          name: "Harbor token",
          forms: ["brass token", "token"],
          associations: ["belonging", "a wage kept"],
          family: "object-and-keepsake",
        },
      ],
      excludedSymbols: ["bell"],
    });
    expect(result.customSymbolCount).toBe(1);
    expect(result.excludedSymbolCount).toBe(1);
    expect(result.catalogSymbolCount).toBe(80);
    expect(result.presentSymbols.map((s) => s.id)).toEqual([
      "harbor-token",
    ]);
    const token = result.candidates[0];
    expect(token.origin).toBe("writer-added");
    expect(token.count).toBe(2);
    expect(token.candidateReason).toBe("returning-and-glossed");
    expect(token.associations).toEqual(["belonging", "a wage kept"]);
    expect(token.formCounts.map((row) => row.form)).toEqual([
      "brass token",
      "token",
    ]);
    expect(result.notes.join(" ")).toContain("left out of this reading");
  });

  it("set-aside options fall back to stated defaults, named", () => {
    const setAside = analyzeSymbolDepth({
      lines: PIECE.split("\n"),
      minOccurrences: 1,
      contextWindowWords: 0,
    });
    expect(setAside.inventory.minOccurrences).toBe(2);
    expect(setAside.contexts.contextWindowWords).toBe(4);
    expect(
      setAside.notes.filter((note) => note.includes("was set aside")),
    ).toHaveLength(2);
  });

  it("a raised minimum leaves returning symbols as singles", () => {
    const result = analyzeSymbolInventory({
      lines: PIECE.split("\n"),
      minOccurrences: 4,
    });
    // The key returns five times and is glossed; river, seed,
    // and door fall under the raised minimum and stand as singles.
    expect(result.candidates.map((s) => s.id)).toEqual(["key"]);
    expect(result.singleIds).toContain("river");
    expect(result.singleIds).toContain("door");
  });
});

describe("options, caps, catalog, and no-grading gates", () => {
  it("caps keep counts exact", () => {
    const many = Array.from(
      { length: MAX_SYMBOL_LINES + 1 },
      (_, i) => `Line ${i} walking`,
    );
    const capped = analyzeSymbolInventory(many);
    expect(capped.writtenLineCount).toBe(MAX_SYMBOL_LINES);
    expect(capped.omittedWrittenLineCount).toBe(1);
    expect(capped.notes.join(" ")).toContain("left out of the readings");

    const customs = analyzeSymbolInventory({
      lines: Array.from(
        { length: 30 },
        (_, i) => `marker${i} marker${i}`,
      ),
      additionalSymbols: Array.from({ length: 30 }, (_, i) => ({
        name: `Marker ${i}`,
        forms: [`marker${i}`],
      })),
    });
    expect(customs.candidateCount).toBe(30);
    expect(customs.candidates).toHaveLength(24);
    expect(customs.omittedCandidateCount).toBe(6);

    const occurrences = analyzeSymbolContexts(
      Array.from({ length: 30 }, () => "The bell over the harbor"),
    );
    const bell = occurrences.symbols.find((row) => row.id === "bell");
    expect(bell?.count).toBe(30);
    expect(bell?.occurrences).toHaveLength(24);
    expect(bell?.omittedOccurrenceCount).toBe(6);
  });

  it("catalog, families, oppositions, states, and cues are sound", () => {
    expect(SYMBOL_CATALOG).toHaveLength(80);
    expect(new Set(SYMBOL_CATALOG_IDS).size).toBe(80);
    for (const entry of SYMBOL_CATALOG) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(SYMBOL_FAMILY_IDS).toContain(entry.family);
      expect(entry.forms.length).toBeGreaterThan(0);
      expect(entry.associations.length).toBeGreaterThanOrEqual(2);
      expect(entry.counterReadings.length).toBeGreaterThanOrEqual(1);
      expect(entry.provenance.licenseLane).toBe("original");
      expect(entry.provenance.version).toBe("symbol-depth-1");
      expect(getSymbolCatalogEntry(entry.id)).toBe(entry);
    }
    expect(getSymbolCatalogEntry("unobtainium")).toBeNull();

    expect(SYMBOL_FAMILIES).toHaveLength(12);
    for (const family of SYMBOL_FAMILIES) {
      expect(getSymbolFamily(family.id)).toBe(family);
      expect(
        SYMBOL_CATALOG.some((entry) => entry.family === family.id),
      ).toBe(true);
    }

    expect(SYMBOL_OPPOSITIONS).toHaveLength(12);
    expect(new Set(SYMBOL_OPPOSITION_IDS).size).toBe(12);
    for (const pair of SYMBOL_OPPOSITIONS) {
      expect(getSymbolCatalogEntry(pair.firstId)).not.toBeNull();
      expect(getSymbolCatalogEntry(pair.secondId)).not.toBeNull();
      expect(pair.firstId).not.toBe(pair.secondId);
      expect(pair.axis.length).toBeGreaterThan(0);
      expect(getSymbolOpposition(pair.id)).toBe(pair);
    }

    expect(SYMBOL_STATE_GROUPS).toHaveLength(9);
    for (const group of SYMBOL_STATE_GROUPS) {
      expect(group.words.length).toBeGreaterThan(0);
      expect(getSymbolStateGroup(group.id)).toBe(group);
    }
    expect(SYMBOL_STATE_GROUP_IDS).toContain("held-and-kept");

    expect(SYMBOL_CUES).toHaveLength(11);
    expect(new Set(SYMBOL_CUE_IDS).size).toBe(11);
    for (const entry of SYMBOL_CUES) {
      expect(entry.definition.length).toBeGreaterThan(0);
      expect(entry.limits.length).toBeGreaterThan(0);
      expect(getSymbolCue(entry.id)).toBe(entry);
    }
    expect(SYMBOL_GLOSS_MARKERS).toContain("stood for");
    expect(SYMBOL_GLOSS_MARKERS).toContain("meant");
  });

  it("word helpers gather by form family", () => {
    expect(normalizeSymbolWord("Key's")).toBe("key");
    expect(normalizeSymbolWords("The brass key!")).toEqual([
      "the",
      "brass",
      "key",
    ]);
    expect(symbolWordBases("ashes")).toContain("ash");
    expect(symbolIdForName("Brass Key")).toBe("brass-key");
    expect(catalogSymbolForWord("keys")?.id).toBe("key");
    expect(catalogSymbolForWord("wolves")?.id).toBe("wolf");
    expect(catalogSymbolForWord("crows")?.id).toBe("crow");
    expect(catalogSymbolForWord("crown")?.id).toBe("crown");
    expect(catalogSymbolForWord("unobtainium")).toBeNull();
  });

  it("features and shapes carry tradition, limits, provenance", () => {
    expect(SYMBOL_DEPTH_FEATURE_IDS).toEqual([
      "symbol-inventory",
      "charged-contexts",
      "declared-meanings",
      "development-and-placement",
      "symbol-system",
      "named-shapes",
    ]);
    for (const feature of SYMBOL_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.definition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(feature.example.length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(feature.provenance.version).toBe("symbol-depth-1");
      expect(getSymbolDepthFeature(feature.id)).toBe(feature);
    }
    expect(getSymbolDepthFeature("nope")).toBeNull();

    expect(SYMBOL_SHAPE_IDS).toHaveLength(12);
    for (const shape of SYMBOL_SHAPES) {
      expect(shape.tradition.length).toBeGreaterThan(0);
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(shape.limits.length).toBeGreaterThan(0);
      expect(shape.provenance.licenseLane).toBe("original");
      expect(getSymbolShape(shape.id)).toBe(shape);
    }
    expect(getSymbolShape("leitmotif")).toBeNull();
  });

  it("no error language and no grading keys anywhere", () => {
    const analysis = analyzeSymbolDepth({
      lines: PIECE.split("\n"),
      declaredSymbols: DECLARED,
    });
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...analysis.shapes.matches.map((match) => match.evidence),
      ...SYMBOL_DEPTH_FEATURES.flatMap((f) => [
        f.name, f.tradition, f.definition, f.detection, f.limits, f.example,
      ]),
      ...SYMBOL_SHAPES.flatMap((s) => [
        s.name, s.tradition, s.definition, s.limits,
      ]),
      ...SYMBOL_CUES.flatMap((c) => [c.name, c.definition, c.limits]),
      ...SYMBOL_CATALOG.flatMap((entry) => [
        entry.name,
        ...entry.associations,
        ...entry.counterReadings,
      ]),
      ...SYMBOL_OPPOSITIONS.flatMap((pair) => [
        pair.name, pair.axis, pair.definition, pair.limits,
      ]),
    ];
    for (const text of copy) {
      expect(errorLanguageIn(text), text).toBeNull();
    }
    const forbidden = new Set([
      "error", "severity", "score", "rank", "grade", "level",
      "correct", "fix",
    ]);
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
    walk(SYMBOL_DEPTH_FEATURES);
    walk(SYMBOL_SHAPES);
    walk(SYMBOL_CATALOG);
    walk(SYMBOL_CUES);
  });
});
