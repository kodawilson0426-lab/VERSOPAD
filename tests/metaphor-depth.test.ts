// Metaphor depth analyzer tests (wave 13, lane 2).
// Fixtures are hand-computed: image occurrences from the authored
// lexicon (literal and figurative alike), tenor–vehicle candidates
// from observable frames with literal/classification guards, and
// sensory channels from the sensory lexicon. The descriptive rule
// is asserted mechanically: no graded keys and no error language.
import { describe, expect, it } from "vitest";
import {
  CONVENTIONAL_IMAGES,
  IMAGE_DOMAINS,
  IMAGE_DOMAIN_IDS,
  METAPHOR_DEPTH_FEATURES,
  SENSORY_CHANNELS,
  analyzeImageSystems,
  analyzeMetaphorConstructions,
  analyzeMetaphorDepth,
  analyzeSensoryChannels,
  getImageDomain,
  getMetaphorDepthFeature,
  getSensoryChannel,
  metaphorWordBases,
  normalizeMetaphorWord,
  type MetaphorDepthInput,
} from "../src/engine/metaphorDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: MetaphorDepthInput = {
  lines: [
    { text: "grief is a locked room", section: "Verse", voice: "A" },
    { text: "the room has no door", section: "Verse", voice: "A" },
    { text: "grief knocks like a bell", section: "Verse", voice: "A" },
    { text: "hope is a river", section: "Hook", voice: "B" },
    { text: "the river carries the road home", section: "Hook", voice: "B" },
    { text: "hope, a small flame, stays", section: "Hook", voice: "B" },
    { text: "a sea of grief under a paper moon", section: "Verse", voice: "A" },
    { text: "she is a storm", section: "Verse", voice: "A" },
    { text: "winter is a season", section: "Verse", voice: "A" },
    { text: "I like a river", section: "Verse", voice: "A" },
    { text: "cold as ice", section: "Hook", voice: "B" },
    { text: "the heart of stone", section: "Hook", voice: "B" },
    { text: "time flies", section: "Hook", voice: "B" },
    { text: "a loud color in a sweet sound", section: "Hook", voice: "B" },
  ],
};

describe("image systems", () => {
  it("counts image words literal and figurative alike, by field", () => {
    const systems = analyzeImageSystems(FIXTURE);
    expect(systems.writtenLineCount).toBe(14);
    expect(systems.wordCount).toBe(66);
    expect(systems.occurrenceCount).toBe(26);
    expect(systems.domainAssignmentCount).toBe(26);
    expect(systems.imageBearingLineCount).toBe(14);
    expect(systems.imageBearingShare).toBe(1);
    expect(systems.occurrencesPer100Words).toBeCloseTo((26 / 66) * 100);
    expect(
      systems.domains.map((summary) => [summary.domain, summary.count]),
    ).toEqual([
      ["weather-and-sky", 5],
      ["dwelling", 5],
      ["water", 4],
      ["fire-and-light", 2],
      ["road-and-journey", 2],
      ["music", 2],
      ["earth-and-garden", 1],
      ["body", 1],
      ["animal", 1],
      ["confinement", 1],
      ["food-and-hunger", 1],
      ["book-and-writing", 1],
    ]);
    expect(systems.mostFrequentDomains).toEqual([
      "weather-and-sky",
      "dwelling",
    ]);
    expect(systems.topDomainShare).toBeCloseTo(5 / 26);
    expect(systems.topThreeDomainShare).toBeCloseTo(14 / 26);
  });

  it("summarizes a field's words, lines, vehicles, runs, and returns", () => {
    const systems = analyzeImageSystems(FIXTURE);
    const water = systems.domains.find((s) => s.domain === "water");
    expect(water).toMatchObject({
      count: 4,
      distinctWordCount: 2,
      lineIndices: [3, 4, 6, 9],
      sections: ["Hook", "Verse"],
      firstLineIndex: 3,
      lastLineIndex: 9,
      vehicleCount: 2,
      longestRun: 2,
      returnCount: 1,
      longestAbsence: 2,
    });
    expect(water?.words).toEqual([
      { word: "river", count: 3 },
      { word: "sea", count: 1 },
    ]);
    const dwelling = systems.domains.find((s) => s.domain === "dwelling");
    expect(dwelling).toMatchObject({
      count: 5,
      distinctWordCount: 4,
      vehicleCount: 2,
      longestRun: 3,
    });
  });

  it("reads the leading field per line, transitions, and extended runs", () => {
    const systems = analyzeImageSystems(FIXTURE);
    expect(systems.domainSequence).toEqual([
      "dwelling",
      "dwelling",
      "dwelling",
      "water",
      "road-and-journey",
      "fire-and-light",
      "water",
      "weather-and-sky",
      "weather-and-sky",
      "water",
      "weather-and-sky",
      "earth-and-garden",
      "animal",
      "music",
    ]);
    expect(systems.transitions).toHaveLength(10);
    expect(systems.transitions[0]).toEqual({
      fromLineIndex: 2,
      toLineIndex: 3,
      fromDomain: "dwelling",
      toDomain: "water",
    });
    expect(
      systems.runs.map((run) => [run.domain, run.length, run.lineIndices]),
    ).toEqual([
      ["dwelling", 3, [0, 1, 2]],
      ["water", 2, [3, 4]],
      ["fire-and-light", 2, [5, 6]],
      ["weather-and-sky", 2, [7, 8]],
    ]);
    // A tie for the lead is reported as a tie on the line profile.
    expect(systems.lines[11].primaryDomains).toEqual([
      "earth-and-garden",
      "body",
    ]);
  });

  it("reports fields meeting inside one line", () => {
    const systems = analyzeImageSystems(FIXTURE);
    expect(systems.cooccurrences).toHaveLength(10);
    expect(systems.cooccurrences[0]).toEqual({
      domains: ["dwelling", "confinement"],
      count: 1,
      lineIndices: [0],
    });
    expect(
      systems.cooccurrences.find(
        (entry) =>
          entry.domains[0] === "water" &&
          entry.domains[1] === "fire-and-light",
      )?.lineIndices,
    ).toEqual([6]);
  });

  it("profiles sections and voices separately", () => {
    const systems = analyzeImageSystems(FIXTURE);
    expect(
      systems.sectionProfiles.map((profile) => [
        profile.label,
        profile.writtenLineCount,
        profile.occurrenceCount,
        profile.primaryDomains,
      ]),
    ).toEqual([
      ["Verse", 7, 13, ["dwelling"]],
      ["Hook", 7, 13, ["water", "weather-and-sky", "road-and-journey"]],
    ]);
    expect(systems.voiceProfiles.map((profile) => profile.label)).toEqual([
      "A",
      "B",
    ]);
    expect(systems.voiceProfiles[0].occurrenceCount).toBe(13);
  });

  it("marks vehicle heads among the occurrences", () => {
    const systems = analyzeImageSystems(FIXTURE);
    const vehicles = systems.occurrences.filter((o) => o.asVehicle);
    expect(vehicles.map((o) => o.baseWord)).toEqual([
      "room",
      "knock",
      "bell",
      "river",
      "flame",
      "sea",
      "storm",
      "ice",
      "stone",
      "fly",
    ]);
  });

  it("counts returns after an absence and runs across blank lines", () => {
    const systems = analyzeImageSystems([
      "the river runs",
      "",
      "the road runs",
      "the road again",
      "the river again",
    ]);
    const water = systems.domains.find((s) => s.domain === "water");
    // Written positions 0 and 3: two written lines absent between.
    expect(water).toMatchObject({ returnCount: 1, longestAbsence: 2 });
    expect(systems.runs).toEqual([
      {
        domain: "road-and-journey",
        startLineIndex: 2,
        endLineIndex: 3,
        length: 2,
        lineIndices: [2, 3],
      },
    ]);
    expect(systems.domainSequence).toEqual([
      "water",
      "road-and-journey",
      "road-and-journey",
      "water",
    ]);
  });

  it("says plainly when no lexicon words appear", () => {
    const systems = analyzeImageSystems(["the committee adjourned early"]);
    expect(systems.occurrenceCount).toBe(0);
    expect(systems.domains).toEqual([]);
    expect(systems.mostFrequentDomains).toEqual([]);
    expect(systems.notes.join("\n")).toMatch(/additionalDomainWords/);
  });
});

describe("tenor and vehicle", () => {
  it("reads the fixture's pairings across frames", () => {
    const pairings = analyzeMetaphorConstructions(FIXTURE);
    expect(pairings.constructionCount).toBe(10);
    expect(pairings.countsByKind).toEqual([
      { kind: "copular", count: 3 },
      { kind: "simile", count: 2 },
      { kind: "appositive", count: 1 },
      { kind: "of-phrase", count: 1 },
      { kind: "animated-abstract", count: 1 },
      { kind: "conventional-image", count: 2 },
    ]);
    expect(pairings.distinctTenorCount).toBe(6);
    expect(pairings.distinctVehicleCount).toBe(10);
    expect(pairings.abstractTenorCount).toBe(7);
    expect(pairings.pronounTenorCount).toBe(1);
    expect(pairings.concreteTenorCount).toBe(2);
    expect(pairings.unknownTenorCount).toBe(0);
    expect(pairings.negatedCount).toBe(0);
    for (const construction of pairings.constructions) {
      expect(construction.certainty).toBe("candidate");
      expect(construction.reasons.length).toBeGreaterThan(0);
      expect(construction.reading.length).toBeGreaterThan(10);
    }
  });

  it("tracks which vehicles a tenor returns to", () => {
    const pairings = analyzeMetaphorConstructions(FIXTURE);
    expect(pairings.tenorMappings[0]).toMatchObject({
      tenorWord: "grief",
      tenorKind: "abstract",
      constructionCount: 4,
      vehicleWords: ["room", "knock", "bell", "sea"],
      lineIndices: [0, 2, 6],
    });
    expect(pairings.tenorMappings[1]).toMatchObject({
      tenorWord: "hope",
      constructionCount: 2,
      vehicleWords: ["river", "flame"],
    });
    const river = pairings.vehicleMappings.find(
      (mapping) => mapping.vehicleWord === "river",
    );
    expect(river).toMatchObject({
      constructionCount: 1,
      tenorWords: ["hope"],
      domains: ["water"],
    });
  });

  it("reads copular frames: negated, question, contraction, turning", () => {
    const cases: [string, string, string, boolean][] = [
      ["grief is not a river", "grief", "river", true],
      ["grief isn't a room", "grief", "room", true],
      ["is grief a river?", "grief", "river", false],
      ["is grief not a river?", "grief", "river", true],
      ["love's a river", "love", "river", false],
      ["it's a storm tonight", "it", "storm", false],
      ["grief turns into a stone", "grief", "stone", false],
      ["time is money", "time", "money", false],
      ["the river is a road", "river", "road", false],
      ["she is lightning", "she", "lightning", false],
    ];
    for (const [line, tenor, vehicle, negated] of cases) {
      const result = analyzeMetaphorConstructions([line]);
      expect(result.constructions, line).toHaveLength(1);
      expect(result.constructions[0], line).toMatchObject({
        kind: "copular",
        tenorWord: tenor,
        vehicleWord: vehicle,
        negated,
      });
    }
  });

  it("reads simile, appositive, of-phrase, modifier, and animated frames", () => {
    const cases: [string, string, string | null, string][] = [
      ["she is as brave as a lion", "simile", "she", "lion"],
      ["cold as ice", "simile", "cold", "ice"],
      ["she, like a storm, came home", "simile", "she", "storm"],
      ["my heart, a drum, keeps time", "appositive", "heart", "drum"],
      ["hope — a small flame — stays", "appositive", "hope", "flame"],
      ["the teeth of the wind", "of-phrase", "wind", "tooth"],
      ["a sea of grief", "of-phrase", "grief", "sea"],
      ["a glass jaw", "image-modifier", "jaw", "glass"],
      ["a stone heart", "image-modifier", "heart", "stone"],
      ["hope blooms", "animated-abstract", "hope", "bloom"],
      ["grief is knocking", "animated-abstract", "grief", "knock"],
      ["time is flying", "animated-abstract", "time", "fly"],
    ];
    for (const [line, kind, tenor, vehicle] of cases) {
      const result = analyzeMetaphorConstructions([line]);
      expect(result.constructions, line).toHaveLength(1);
      expect(result.constructions[0], line).toMatchObject({
        kind,
        tenorWord: tenor,
        vehicleWord: vehicle,
      });
    }
  });

  it("keeps two distinct pairings in one line", () => {
    const result = analyzeMetaphorConstructions([
      "grief knocks like a bell",
    ]);
    expect(result.constructions.map((c) => c.kind)).toEqual([
      "animated-abstract",
      "simile",
    ]);
  });

  it("does not report classification, literal, or verb-like frames", () => {
    const lines = [
      "winter is a season",
      "she is a teacher",
      "she is cold",
      "she is locked",
      "there is a river",
      "I like a river",
      "I would like a river",
      "as the river rose, we left",
      "as soon as the bell rang",
      "a cup of coffee",
      "the house of cards",
      "the road home",
    ];
    for (const line of lines) {
      expect(analyzeMetaphorConstructions([line]).constructions, line).toEqual(
        [],
      );
    }
  });

  it("reads conventional images with inflection and possessives", () => {
    const cases: [string, string][] = [
      ["we broke the ice", "ice"],
      ["butterflies in my stomach", "butterfly"],
      ["burning my bridges", "bridge"],
      ["the heart of stone", "stone"],
      ["an iron will", "iron"],
      ["time flies", "fly"],
    ];
    for (const [line, vehicle] of cases) {
      const result = analyzeMetaphorConstructions([line]);
      // One reading only: the conventional phrase stands over the
      // of-phrase or modifier inside it.
      expect(result.constructions, line).toHaveLength(1);
      expect(result.constructions[0], line).toMatchObject({
        kind: "conventional-image",
        vehicleWord: vehicle,
      });
    }
    const heart = analyzeMetaphorConstructions(["the heart of stone"]);
    expect(heart.constructions[0].tenorKind).toBe("concrete");
  });
});

describe("sensory channels", () => {
  it("profiles the fixture's channels", () => {
    const sensory = analyzeSensoryChannels(FIXTURE);
    expect(sensory.hitCount).toBe(11);
    expect(sensory.channelAssignmentCount).toBe(12);
    expect(
      sensory.channels.map((entry) => [entry.channel, entry.count]),
    ).toEqual([
      ["temperature", 5],
      ["sound", 3],
      ["sight", 1],
      ["taste", 1],
      ["smell", 1],
      ["motion", 1],
    ]);
    expect(sensory.mostFrequentChannels).toEqual(["temperature"]);
    expect(sensory.multiChannelLineCount).toBe(1);
    expect(
      sensory.synestheticCandidates.map((candidate) => candidate.text),
    ).toEqual(["loud color", "sweet sound"]);
    for (const candidate of sensory.synestheticCandidates) {
      expect(candidate.certainty).toBe("candidate");
    }
  });

  it("a word can carry two channels; same-channel pairs do not cross", () => {
    const sensory = analyzeSensoryChannels([
      "a loud color and a sweet sound",
      "cold ice",
    ]);
    expect(sensory.hitCount).toBe(6);
    expect(sensory.channelAssignmentCount).toBe(7);
    expect(sensory.multiChannelLineCount).toBe(1);
    expect(sensory.synestheticCandidates).toHaveLength(2);
    const sweet = sensory.hits.find((hit) => hit.baseWord === "sweet");
    expect(sweet?.channels).toEqual(["taste", "smell"]);
  });
});

describe("lexicon and word forms", () => {
  it("folds ordinary inflections back to base forms", () => {
    expect(metaphorWordBases("rivers")).toContain("river");
    expect(metaphorWordBases("burning")).toContain("burn");
    expect(metaphorWordBases("butterflies")).toContain("butterfly");
    expect(metaphorWordBases("wolves")).toContain("wolf");
    expect(metaphorWordBases("teeth")).toContain("tooth");
    expect(metaphorWordBases("locked")).toContain("lock");
    expect(metaphorWordBases("stormy")).toContain("storm");
    expect(normalizeMetaphorWord("River's")).toBe("river");
    // Endings that only look like suffixes stay literal.
    expect(metaphorWordBases("early")).not.toContain("ear");
    expect(metaphorWordBases("story")).not.toContain("store");
    expect(metaphorWordBases("belly")).not.toContain("bell");
    expect(metaphorWordBases("muddy")).toContain("mud");
    expect(metaphorWordBases("sunny")).toContain("sun");
  });

  it("catalogs are complete, unique within a field, and provenanced", () => {
    expect(IMAGE_DOMAINS).toHaveLength(18);
    expect(new Set(IMAGE_DOMAIN_IDS).size).toBe(18);
    for (const imageDomain of IMAGE_DOMAINS) {
      expect(imageDomain.words.length).toBeGreaterThanOrEqual(20);
      expect(new Set(imageDomain.words).size).toBe(imageDomain.words.length);
      expect(imageDomain.provenance.licenseLane).toBe("original");
      expect(imageDomain.provenance.version).toBe("metaphor-depth-1");
      expect(getImageDomain(imageDomain.id)).toBe(imageDomain);
    }
    expect(getImageDomain("nope")).toBeNull();
    expect(SENSORY_CHANNELS).toHaveLength(8);
    for (const sensoryChannel of SENSORY_CHANNELS) {
      expect(new Set(sensoryChannel.words).size).toBe(
        sensoryChannel.words.length,
      );
      expect(getSensoryChannel(sensoryChannel.id)).toBe(sensoryChannel);
    }
    expect(getSensoryChannel("nope")).toBeNull();
    expect(CONVENTIONAL_IMAGES.length).toBeGreaterThanOrEqual(40);
    for (const entry of CONVENTIONAL_IMAGES) {
      expect(entry.domains.length).toBeGreaterThan(0);
      expect(entry.gloss.length).toBeGreaterThan(10);
      expect(entry.provenance.licenseLane).toBe("original");
    }
  });

  it("writer-added words join the lexicon; excluded words leave it", () => {
    const custom = analyzeMetaphorDepth({
      lines: ["longing is an undertow", "the undertow pulls"],
      additionalDomainWords: { water: ["undertow"] },
      additionalTenorWords: ["longing"],
    });
    expect(custom.tenorVehicle.constructions[0]).toMatchObject({
      kind: "copular",
      tenorWord: "longing",
      tenorKind: "abstract",
      vehicleWord: "undertow",
    });
    expect(custom.imageSystems.domains).toEqual([
      expect.objectContaining({ domain: "water", count: 2 }),
    ]);

    const excluded = analyzeMetaphorDepth({
      lines: ["grief is a river"],
      excludedWords: ["river"],
    });
    expect(excluded.tenorVehicle.constructionCount).toBe(0);
    expect(excluded.imageSystems.occurrenceCount).toBe(0);
  });

  it("unknown fields and multi-word entries are noted, not guessed", () => {
    const analysis = analyzeMetaphorDepth({
      lines: ["grief is a river"],
      additionalDomainWords: {
        nope: ["undertow"],
        water: ["two words"],
      } as MetaphorDepthInput["additionalDomainWords"],
    });
    expect(analysis.notes.join("\n")).toMatch(/unknown field "nope"/);
    expect(analysis.notes.join("\n")).toMatch(/contains a space/);
    expect(analysis.tenorVehicle.constructionCount).toBe(1);
  });
});

describe("combined analysis", () => {
  it("summary describes distribution and pairings without grading", () => {
    const analysis = analyzeMetaphorDepth(FIXTURE);
    expect(analysis.version).toBe("metaphor-depth-1");
    const summary = analysis.summary.join("\n");
    expect(summary).toMatch(/14 written lines, 26 image words/);
    expect(summary).toMatch(/weather and sky \(5 occurrences/);
    expect(summary).toMatch(/dwelling across 3 consecutive written lines/);
    expect(summary).toMatch(/10 tenor–vehicle candidates across 6 tenors/);
    expect(summary).toMatch(/“grief” is set in terms of 4 vehicles/);
    expect(analysis.assumptions.join("\n")).toMatch(/candidate/);
    // The standalone readings agree with the combined ones.
    expect(analyzeImageSystems(FIXTURE)).toEqual(analysis.imageSystems);
    expect(analyzeMetaphorConstructions(FIXTURE)).toEqual(
      analysis.tenorVehicle,
    );
    expect(analyzeSensoryChannels(FIXTURE)).toEqual(analysis.sensory);
  });

  it("accepts a text block and a bare line list alike", () => {
    const text = "grief is a river\nhope is a flame";
    const fromText = analyzeMetaphorDepth(text);
    const fromList = analyzeMetaphorDepth(text.split("\n"));
    expect(fromText).toEqual(fromList);
    expect(fromText.tenorVehicle.constructionCount).toBe(2);
  });

  it("is deterministic", () => {
    expect(analyzeMetaphorDepth(FIXTURE)).toEqual(
      analyzeMetaphorDepth(FIXTURE),
    );
  });

  it("empty and blank-only input read as empty, with no NaN anywhere", () => {
    for (const lines of [[], ["", "  "]] as const) {
      const analysis = analyzeMetaphorDepth({ lines: [...lines] });
      expect(analysis.imageSystems.writtenLineCount).toBe(0);
      expect(analysis.imageSystems.occurrenceCount).toBe(0);
      expect(analysis.imageSystems.imageBearingShare).toBe(0);
      expect(analysis.imageSystems.occurrencesPer100Words).toBe(0);
      expect(analysis.imageSystems.topDomainShare).toBe(0);
      expect(analysis.tenorVehicle.constructionCount).toBe(0);
      expect(analysis.sensory.hitCount).toBe(0);
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) =>
      i % 2 === 0 ? "grief is a locked room" : "hope is a river",
    );
    const analysis = analyzeMetaphorDepth({ lines });
    expect(analysis.tenorVehicle.constructionCount).toBe(2000);
    expect(analysis.imageSystems.occurrenceCount).toBe(3000);
    expect(
      analysis.imageSystems.domains.map((s) => [s.domain, s.count]),
    ).toEqual([
      ["water", 1000],
      ["dwelling", 1000],
      ["confinement", 1000],
    ]);
    expect(analysis.imageSystems.runs).toEqual([]);
    expect(analysis.tenorVehicle.tenorMappings).toHaveLength(2);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeMetaphorDepth(FIXTURE);
    const keys: string[] = [];
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          keys.push(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(METAPHOR_DEPTH_FEATURES);
    walk(IMAGE_DOMAINS);
    walk(SENSORY_CHANNELS);
    walk(CONVENTIONAL_IMAGES);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
  });

  it("feature catalog names traditions, detection, and limits", () => {
    expect(METAPHOR_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "image-systems",
      "tenor-vehicle",
      "extended-image",
      "sensory-channels",
      "conventional-images",
    ]);
    for (const info of METAPHOR_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("metaphor-depth-1");
      expect(getMetaphorDepthFeature(info.id)).toBe(info);
    }
    expect(getMetaphorDepthFeature("nope")).toBeNull();
  });
});
