// Chiasmus depth analyzer tests.
// Fixtures are hand-computed: mirrors from term order and span,
// contrasts from the pair catalog and constructions, parallelism
// from anchors and skeletons, framing from the authored catalog
// with longer wordings standing over shorter ones, declared
// figures read at their stated wording. The descriptive rule is
// asserted mechanically: no graded keys and no error language
// anywhere in the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  CHIASMUS_DEPTH_FEATURES,
  CHIASMUS_DEPTH_FEATURE_IDS,
  CHIASMUS_FAMILY_IDS,
  CHIASMUS_FORMS,
  CHIASMUS_FORM_IDS,
  CHIASMUS_FRAMING_SIGNALS,
  CHIASMUS_FRAMING_SIGNAL_IDS,
  CHIASMUS_FRAMING_STANCES,
  CHIASMUS_SHAPES,
  CHIASMUS_SHAPE_IDS,
  CONTRAST_CONSTRUCTIONS,
  CONTRAST_PAIRS,
  CONTRAST_PAIR_IDS,
  analyzeChiasmusContrasts,
  analyzeChiasmusDepth,
  analyzeChiasmusFrames,
  analyzeChiasmusFraming,
  analyzeChiasmusInventory,
  analyzeChiasmusMirrors,
  analyzeChiasmusShapes,
  analyzeChiasmusSystem,
  analyzeDeclaredChiasmus,
  chiasmusIdForName,
  chiasmusSharedRoot,
  chiasmusSkeleton,
  chiasmusWordsShareRoot,
  getChiasmusDepthFeature,
  getChiasmusForm,
  getChiasmusFramingSignal,
  getChiasmusShape,
  getContrastConstruction,
  getContrastPair,
  isChiasmusContentWord,
  isChiasmusNegation,
  normalizeChiasmusWords,
  renderChiasmusDepthMarkdown,
  type ChiasmusDepthInput,
  type ChiasmusFormId,
} from "../src/engine/chiasmusDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: ChiasmusDepthInput = {
  lines: [
    { text: "we shape our tools", section: "Verse", voice: "A" },
    { text: "our tools shape us", section: "Verse", voice: "A" },
    { text: "we asked for light in the morning", section: "Hook", voice: "B" },
    { text: "we prayed for dark in the evening", section: "Hook", voice: "B" },
    { text: "on the other hand, turn it around", section: "Hook", voice: "B" },
    { text: "the kettle sat on the stove", section: "Verse", voice: "A" },
  ],
  declaredFigures: [
    {
      name: "tools mirror",
      forms: ["shape", "tools"],
      formId: "exact-chiasmus",
      expectedInstanceCount: 1,
    },
    { name: "buried mirror", forms: ["buried mirror"], formId: "exact-chiasmus" },
  ],
};

function instancesOf(input: ChiasmusDepthInput, formId: ChiasmusFormId) {
  return analyzeChiasmusInventory(input).instances.filter(
    (instance) => instance.formId === formId,
  );
}

describe("catalog", () => {
  it("carries seven features with traditions, limits, and provenance", () => {
    expect(CHIASMUS_DEPTH_FEATURES).toHaveLength(7);
    expect(new Set(CHIASMUS_DEPTH_FEATURE_IDS).size).toBe(7);
    for (const entry of CHIASMUS_DEPTH_FEATURES) {
      expect(entry.tradition.trim().length).toBeGreaterThan(0);
      expect(entry.definition.trim().length).toBeGreaterThan(0);
      expect(entry.detection.trim().length).toBeGreaterThan(0);
      expect(entry.limits.trim().length).toBeGreaterThan(0);
      expect(entry.example.trim().length).toBeGreaterThan(0);
      expect(entry.provenance.licenseLane).toBe("original");
    }
    expect(getChiasmusDepthFeature("mirrors")?.name).toBe("Mirrors");
    expect(getChiasmusDepthFeature("nope")).toBeNull();
  });

  it("carries twelve forms, four per family, each with a counter-reading", () => {
    expect(CHIASMUS_FORMS).toHaveLength(12);
    expect(new Set(CHIASMUS_FORM_IDS).size).toBe(12);
    for (const family of CHIASMUS_FAMILY_IDS) {
      expect(CHIASMUS_FORMS.filter((entry) => entry.family === family)).toHaveLength(4);
    }
    for (const entry of CHIASMUS_FORMS) {
      expect(entry.classicalName.trim().length).toBeGreaterThan(0);
      expect(entry.tradition.trim().length).toBeGreaterThan(0);
      expect(entry.definition.trim().length).toBeGreaterThan(0);
      expect(entry.effect.trim().length).toBeGreaterThan(0);
      expect(entry.detection.trim().length).toBeGreaterThan(0);
      expect(entry.limits.trim().length).toBeGreaterThan(0);
      expect(entry.counterReading.trim().length).toBeGreaterThan(0);
      expect(entry.example.trim().length).toBeGreaterThan(0);
      expect(entry.provenance.licenseLane).toBe("original");
    }
    expect(getChiasmusForm("exact-chiasmus")?.family).toBe("chiasmus");
    expect(getChiasmusForm("balanced-antithesis")?.certainty).toBe(
      "candidate-meaning",
    );
    expect(getChiasmusForm("isocolon")?.family).toBe("parallelism");
    expect(getChiasmusForm("nope")).toBeNull();
  });

  it("carries a contrast-pair catalog with two poles each", () => {
    expect(CONTRAST_PAIRS.length).toBeGreaterThan(50);
    expect(new Set(CONTRAST_PAIR_IDS).size).toBe(CONTRAST_PAIRS.length);
    for (const pair of CONTRAST_PAIRS) {
      expect(pair.poleAForms.length).toBeGreaterThan(0);
      expect(pair.poleBForms.length).toBeGreaterThan(0);
      expect(pair.domain.trim().length).toBeGreaterThan(0);
      expect(pair.reading.trim().length).toBeGreaterThan(0);
      expect(pair.counterReading.trim().length).toBeGreaterThan(0);
      expect(pair.origin).toBe("catalog");
      expect(pair.provenance.licenseLane).toBe("original");
    }
    expect(getContrastPair("light-dark")?.name).toBe("light / dark");
    expect(getContrastPair("nope")).toBeNull();
  });

  it("carries contrast constructions with stated gaps", () => {
    expect(CONTRAST_CONSTRUCTIONS).toHaveLength(6);
    for (const entry of CONTRAST_CONSTRUCTIONS) {
      expect(entry.reading.trim().length).toBeGreaterThan(0);
      expect(entry.counterReading.trim().length).toBeGreaterThan(0);
      expect(entry.provenance.licenseLane).toBe("original");
    }
    expect(getContrastConstruction("not-but")?.second).toBe("but");
    expect(getContrastConstruction("versus")?.second).toBeNull();
    expect(getContrastConstruction("nope")).toBeNull();
  });

  it("carries framing signals across every stance", () => {
    expect(new Set(CHIASMUS_FRAMING_SIGNAL_IDS).size).toBe(
      CHIASMUS_FRAMING_SIGNALS.length,
    );
    expect(CHIASMUS_FRAMING_SIGNALS.length).toBeGreaterThanOrEqual(25);
    for (const stance of CHIASMUS_FRAMING_STANCES) {
      if (stance === "none") continue;
      expect(
        CHIASMUS_FRAMING_SIGNALS.some((signal) => signal.stance === stance),
      ).toBe(true);
    }
    for (const signal of CHIASMUS_FRAMING_SIGNALS) {
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.trim().length).toBeGreaterThan(0);
      expect(signal.counterReading.trim().length).toBeGreaterThan(0);
      expect(signal.origin).toBe("catalog");
    }
    expect(getChiasmusFramingSignal("on-the-other-hand")?.stance).toBe(
      "contrast-announced",
    );
    expect(getChiasmusFramingSignal("nope")).toBeNull();
  });

  it("carries named shapes with exact stated rules", () => {
    expect(CHIASMUS_SHAPES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(CHIASMUS_SHAPE_IDS).size).toBe(CHIASMUS_SHAPES.length);
    for (const entry of CHIASMUS_SHAPES) {
      expect(entry.definition.trim().length).toBeGreaterThan(0);
      expect(entry.tradition.trim().length).toBeGreaterThan(0);
      expect(entry.provenance.licenseLane).toBe("original");
    }
    expect(getChiasmusShape("balanced-contrast")?.name).toBe("Balanced contrast");
    expect(getChiasmusShape("nope")).toBeNull();
  });

  it("reads content words, negations, roots, and skeletons", () => {
    expect(isChiasmusContentWord("road")).toBe(true);
    expect(isChiasmusContentWord("the")).toBe(false);
    expect(isChiasmusContentWord("versus")).toBe(false);
    expect(isChiasmusNegation("never")).toBe(true);
    expect(isChiasmusNegation("didn't")).toBe(true);
    expect(isChiasmusNegation("road")).toBe(false);
    expect(chiasmusWordsShareRoot("love", "loved")).toBe(true);
    expect(chiasmusWordsShareRoot("carry", "carried")).toBe(true);
    expect(chiasmusWordsShareRoot("heart", "heartless")).toBe(false);
    expect(chiasmusWordsShareRoot("love", "love")).toBe(false);
    expect(chiasmusSharedRoot("loving", "loved")).toBe("love");
    expect(chiasmusSharedRoot("road", "river")).toBeNull();
    expect(chiasmusSkeleton(["the", "river", "remembers", "the", "road"])).toBe(
      "article content content article content",
    );
    expect(normalizeChiasmusWords("We shape, TOOLS!")).toEqual([
      "we",
      "shape",
      "tools",
    ]);
    expect(chiasmusIdForName("On the Other Hand")).toBe("on-the-other-hand");
  });
});

describe("mirrors", () => {
  it("reads an exact mirror across successive clauses", () => {
    const input = ["we shape our tools", "our tools shape us"];
    const mirrors = instancesOf(input, "exact-chiasmus");
    expect(mirrors).toHaveLength(1);
    expect(mirrors[0].terms).toEqual(["shape", "tools"]);
    expect(mirrors[0].scope).toBe("successive-clauses");
    expect(mirrors[0].positions).toEqual([
      [1, 3],
      [1, 2],
    ]);
    expect(mirrors[0].spanWords).toBe(2);
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain("exact-mirror");
  });

  it("reads an exact mirror closed inside one clause", () => {
    const input = ["love conquers fear and fear conquers love"];
    const mirrors = instancesOf(input, "exact-chiasmus");
    // The outer love/fear mirror stands with its nested sub-mirrors
    // (love/conquers, conquers/fear), each named by its pair.
    expect(mirrors.length).toBeGreaterThanOrEqual(1);
    expect(mirrors.every((mirror) => mirror.scope === "within-clause")).toBe(true);
    expect(
      mirrors.some(
        (mirror) => mirror.terms[0] === "love" && mirror.terms[1] === "fear",
      ),
    ).toBe(true);
    expect(analyzeChiasmusMirrors(input).withinClauseCount).toBe(mirrors.length);
  });

  it("reads a root mirror where a form changes", () => {
    const input = ["loving the road home", "the road home loved us back"];
    const mirrors = analyzeChiasmusMirrors(input);
    expect(mirrors.rootCount).toBeGreaterThanOrEqual(1);
    expect(mirrors.exactCount).toBe(0);
    const root = mirrors.instances.find(
      (instance) =>
        instance.formId === "root-chiasmus" &&
        instance.terms.includes("loving") &&
        instance.terms.includes("loved"),
    );
    expect(root).toBeDefined();
    expect(root?.sharedRoots).toContain("love");
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain("root-mirror");
  });

  it("reads a phrase mirror of traded members", () => {
    const input = ["cold night and warm day", "warm day and cold night"];
    const phrases = instancesOf(input, "phrase-chiasmus");
    expect(phrases).toHaveLength(1);
    expect(phrases[0].terms).toEqual(["cold night", "warm day"]);
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain("phrase-mirror");
  });

  it("reads a nested mirror across four clauses", () => {
    const input = [
      "night over the water",
      "day over the field",
      "day over the road",
      "night over the gate",
    ];
    const nested = instancesOf(input, "nested-chiasmus");
    expect(nested).toHaveLength(1);
    expect(nested[0].terms).toEqual(["night", "day"]);
    expect(nested[0].scope).toBe("four-clauses");
    expect(nested[0].clauseIndexes).toEqual([0, 1, 2, 3]);
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain("nested-mirror");
  });

  it("honours the stated mirror span ruler", () => {
    const input = [
      "alpha xray yankee zulu beta",
      "beta zulu yankee xray alpha",
    ];
    const wide = instancesOf(input, "exact-chiasmus");
    expect(
      wide.some(
        (instance) =>
          instance.terms.includes("alpha") && instance.terms.includes("beta"),
      ),
    ).toBe(true);
    const narrow = instancesOf(
      { lines: input, maxMirrorSpanWords: 1 },
      "exact-chiasmus",
    );
    expect(
      narrow.some(
        (instance) =>
          instance.terms.includes("alpha") && instance.terms.includes("beta"),
      ),
    ).toBe(false);
    expect(narrow.length).toBeGreaterThan(0);
  });

  it("does not bridge a blank line for a successive mirror", () => {
    const inventory = analyzeChiasmusInventory(
      "we shape our tools\n\nour tools shape us",
    );
    expect(inventory.stanzaCount).toBe(2);
    expect(
      inventory.instances.filter((i) => i.formId === "exact-chiasmus"),
    ).toHaveLength(0);
    expect(
      analyzeChiasmusShapes("we shape our tools\n\nour tools shape us")
        .matchedShapeIds,
    ).toContain("no-catalogued-form");
  });

  it("sets an excluded form aside entirely", () => {
    const inventory = analyzeChiasmusInventory({
      lines: ["we shape our tools", "our tools shape us"],
      excludedFormIds: ["exact-chiasmus", "not-a-form"],
    });
    expect(
      inventory.instances.filter((i) => i.formId === "exact-chiasmus"),
    ).toHaveLength(0);
    expect(inventory.excludedFormIds).toEqual(["exact-chiasmus"]);
    expect(inventory.notes.join(" ")).toContain("not-a-form");
  });
});

describe("contrasts", () => {
  it("reads a contrast pair inside one clause with pole order", () => {
    const forward = instancesOf(
      ["we asked for light and learned the dark"],
      "contrast-pair",
    );
    expect(forward).toHaveLength(1);
    expect(forward[0].contrastPairId).toBe("light-dark");
    expect(forward[0].poleOrder).toBe("a-then-b");
    expect(forward[0].scope).toBe("within-clause");
    const reversed = instancesOf(
      ["the dark came before the light"],
      "contrast-pair",
    );
    expect(reversed[0].poleOrder).toBe("b-then-a");
  });

  it("reads inflected pole forms", () => {
    const pairs = instancesOf(["loving the road, hating the gate"], "contrast-pair");
    expect(pairs.some((instance) => instance.contrastPairId === "love-hate")).toBe(
      true,
    );
    const darkness = instancesOf(
      ["light over the water, darkness over the road"],
      "contrast-pair",
    );
    expect(
      darkness.some((instance) => instance.contrastPairId === "light-dark"),
    ).toBe(true);
  });

  it("reads balanced antithesis inside a parallel frame", () => {
    const input = [
      "we asked for light in the morning",
      "we prayed for dark in the evening",
    ];
    const balanced = instancesOf(input, "balanced-antithesis");
    expect(balanced).toHaveLength(1);
    expect(balanced[0].terms).toEqual(["light", "dark"]);
    expect(balanced[0].poleOrder).toBe("a-then-b");
    expect(instancesOf(input, "contrast-pair")).toHaveLength(1);
    expect(instancesOf(input, "skeleton-parallelism")).toHaveLength(1);
    const shapes = analyzeChiasmusShapes(input).matchedShapeIds;
    expect(shapes).toContain("balanced-contrast");
    expect(shapes).toContain("contrast-inside-parallelism");
    const contrasts = analyzeChiasmusContrasts(input);
    expect(contrasts.balancedCount).toBe(1);
    expect(contrasts.pairSummaries[0].pairId).toBe("light-dark");
    expect(contrasts.pairSummaries[0].balancedCount).toBe(1);
  });

  it("reads contrast constructions over a line", () => {
    const notBut = instancesOf(
      ["not by force, but by patience, the gate gave way"],
      "contrast-construction",
    );
    expect(notBut).toHaveLength(1);
    expect(notBut[0].constructionId).toBe("not-but");
    expect(notBut[0].terms).toContain("force");
    expect(notBut[0].terms).toContain("patience");
    // The construction stands instead of a negation turn here.
    expect(
      instancesOf(
        ["not by force, but by patience, the gate gave way"],
        "negation-contrast",
      ),
    ).toHaveLength(0);
    const eitherOr = instancesOf(
      ["either the road home or the river road"],
      "contrast-construction",
    );
    expect(eitherOr[0].constructionId).toBe("either-or");
    const versus = instancesOf(["mercy versus justice tonight"], "contrast-construction");
    expect(versus[0].constructionId).toBe("versus");
    expect(versus[0].terms).toEqual(["mercy", "justice"]);
    expect(
      analyzeChiasmusShapes(["not by force, but by patience"])
        .matchedShapeIds,
    ).toContain("construction-contrast");
  });

  it("reads a negation turn across a shared opening", () => {
    const input = ["we came to listen", "we did not come to lecture"];
    const turns = instancesOf(input, "negation-contrast");
    expect(turns).toHaveLength(1);
    expect(turns[0].terms).toContain("not");
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain("negation-turn");
  });

  it("adds writer contrast pairs and sets catalog pairs aside", () => {
    const added = analyzeChiasmusContrasts({
      lines: ["the gate stood open", "the road ran on"],
      additionalContrastPairs: [{ poleAForms: ["gate"], poleBForms: ["road"] }],
    });
    expect(added.writerAddedPairCount).toBe(1);
    expect(
      added.pairSummaries.some(
        (summary) => summary.origin === "writer-added" && summary.name === "gate / road",
      ),
    ).toBe(true);
    const excluded = analyzeChiasmusContrasts({
      lines: ["we asked for light and learned the dark"],
      excludedContrastPairIds: ["light-dark", "not-a-pair"],
    });
    expect(excluded.contrastPairCount).toBe(0);
    expect(excluded.notes.join(" ")).toContain("not-a-pair");
  });
});

describe("frames", () => {
  it("reads frame parallelism by anchors and varying slots", () => {
    const input = [
      "she opened the gate for the morning",
      "she closed the gate for the night",
    ];
    const frames = instancesOf(input, "frame-parallelism");
    expect(frames).toHaveLength(1);
    expect(frames[0].anchors).toContain("gate");
    expect(frames[0].varyingWords).toEqual(
      expect.arrayContaining(["opened", "closed", "morning", "night"]),
    );
    expect(frames[0].memberWordCounts).toEqual([7, 7]);
    expect(instancesOf(input, "isocolon")).toHaveLength(1);
    // The opened/closed poles also stand as balanced antithesis.
    expect(instancesOf(input, "balanced-antithesis")).toHaveLength(1);
  });

  it("reads skeleton parallelism as a candidate", () => {
    const input = [
      "the river remembers the road",
      "the lantern follows the shadow",
    ];
    const skeletons = instancesOf(input, "skeleton-parallelism");
    expect(skeletons).toHaveLength(1);
    expect(skeletons[0].certainty).toBe("candidate-meaning");
    expect(skeletons[0].skeletons[0]).toBe(skeletons[0].skeletons[1]);
    expect(instancesOf(input, "frame-parallelism")).toHaveLength(0);
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain("parallel-pair");
  });

  it("reads a parallel triad as one series", () => {
    const input = ["we carried water", "we carried bread", "we carried home"];
    const series = instancesOf(input, "parallel-series");
    expect(series).toHaveLength(1);
    expect(series[0].memberWordCounts).toEqual([3, 3, 3]);
    expect(series[0].lengthPattern).toBe("even");
    expect(series[0].anchors).toEqual(["we", "carried"]);
    expect(series[0].varyingWords).toEqual(
      expect.arrayContaining(["water", "bread", "home"]),
    );
    const frames = analyzeChiasmusFrames(input);
    expect(frames.triadCount).toBe(1);
    expect(frames.longestSeriesMembers).toBe(3);
    const shapes = analyzeChiasmusShapes(input).matchedShapeIds;
    expect(shapes).toContain("parallel-triad");
    expect(shapes).toContain("equal-members");
    expect(shapes).not.toContain("parallel-pair");
  });

  it("reads ascending and descending member lengths", () => {
    const ascending = [
      "we carried water",
      "we carried water home",
      "we carried water home tonight",
    ];
    const series = instancesOf(ascending, "parallel-series");
    expect(series[0].lengthPattern).toBe("ascending");
    expect(analyzeChiasmusShapes(ascending).matchedShapeIds).toContain(
      "ascending-members",
    );
    const descending = [...ascending].reverse();
    expect(instancesOf(descending, "parallel-series")[0].lengthPattern).toBe(
      "descending",
    );
    expect(analyzeChiasmusShapes(descending).matchedShapeIds).toContain(
      "descending-members",
    );
  });

  it("names an exact repeat inside its frame", () => {
    const input = ["carry the light home", "carry the light home"];
    const frames = instancesOf(input, "frame-parallelism");
    expect(frames).toHaveLength(1);
    expect(frames[0].exactRepeat).toBe(true);
    expect(frames[0].varyingWords).toHaveLength(0);
    expect(analyzeChiasmusInventory(input).exactRepeatInstanceCount).toBeGreaterThanOrEqual(1);
  });

  it("honours the stated member-length difference", () => {
    const input = ["we carried water", "we carried water home tonight again"];
    expect(instancesOf(input, "frame-parallelism")).toHaveLength(0);
    const wider = instancesOf(
      { lines: input, maxLengthDifference: 3 },
      "frame-parallelism",
    );
    expect(wider).toHaveLength(1);
  });
});

describe("framing and voice", () => {
  it("reads framing stances beside instances", () => {
    const framing = analyzeChiasmusFraming(FIXTURE);
    expect(framing.contrastAnnouncedCount).toBeGreaterThanOrEqual(1);
    expect(framing.reversalAnnouncedCount).toBeGreaterThanOrEqual(1);
    const hookLine = framing.occurrences.filter(
      (occurrence) => occurrence.writtenIndex === 4,
    );
    expect(hookLine.map((o) => o.signalId)).toEqual([
      "on-the-other-hand",
      "turn-it-around",
    ]);
    expect(hookLine.every((o) => o.nearInstance)).toBe(true);
    const shapes = analyzeChiasmusShapes(FIXTURE).matchedShapeIds;
    expect(shapes).toContain("announced-contrast");
    expect(shapes).toContain("announced-reversal");
  });

  it("reads balance, choice, refusal, and named-form framing", () => {
    const framing = analyzeChiasmusFraming([
      "side by side they stood",
      "choose the road home",
      "all or nothing, she said",
      "the mirror held the room",
    ]);
    expect(framing.balanceAnnouncedCount).toBeGreaterThanOrEqual(1);
    expect(framing.choiceFramingCount).toBeGreaterThanOrEqual(1);
    expect(framing.refusalOfBalanceCount).toBe(1);
    expect(framing.namedFormCount).toBeGreaterThanOrEqual(1);
  });

  it("names negated, quoted, and emphasised framing", () => {
    const framing = analyzeChiasmusFraming([
      "do not turn it around tonight",
      '"side by side," she sang!',
    ]);
    const negated = framing.occurrences.find(
      (occurrence) => occurrence.signalId === "turn-it-around",
    );
    expect(negated?.negated).toBe(true);
    expect(framing.quotedCount).toBeGreaterThanOrEqual(1);
    expect(framing.emphasisedCount).toBeGreaterThanOrEqual(1);
  });

  it("carries voices and sections without guessing labels", () => {
    const framing = analyzeChiasmusFraming(FIXTURE);
    const voiceA = framing.voices.find((voice) => voice.label === "A");
    const voiceB = framing.voices.find((voice) => voice.label === "B");
    expect(voiceA?.writtenLineCount).toBe(3);
    expect(voiceB?.writtenLineCount).toBe(3);
    expect(
      voiceA?.familyCounts.some((row) => row.family === "chiasmus"),
    ).toBe(true);
    expect(
      voiceB?.familyCounts.some((row) => row.family === "antithesis"),
    ).toBe(true);
    expect(framing.sections.map((section) => section.label)).toEqual([
      "Verse",
      "Hook",
    ]);
    expect(framing.unlabelledVoiceLineCount).toBe(0);
    const bare = analyzeChiasmusFraming(["we carried water", "we carried bread"]);
    expect(bare.voices).toHaveLength(0);
    expect(bare.unlabelledVoiceLineCount).toBe(2);
  });

  it("reads a header line as the section the writer wrote", () => {
    const framing = analyzeChiasmusFraming(
      "[Hook]\nwe carried water\nwe carried bread",
    );
    expect(framing.sections.map((section) => section.label)).toEqual(["Hook"]);
    expect(framing.unlabelledSectionLineCount).toBe(0);
  });

  it("adds writer framing signals and sets catalog signals aside", () => {
    const framing = analyzeChiasmusFraming({
      lines: ["ring the bell twice", "the opposite stood waiting"],
      additionalFramingSignals: [
        { name: "bell call", forms: ["ring the bell"], stance: "balance-announced" },
      ],
      excludedFramingSignalIds: ["opposite"],
    });
    expect(framing.writerAddedSignalCount).toBe(1);
    expect(
      framing.occurrences.some((occurrence) => occurrence.origin === "writer-added"),
    ).toBe(true);
    expect(
      framing.occurrences.some((occurrence) => occurrence.signalId === "opposite"),
    ).toBe(false);
  });
});

describe("declared figures", () => {
  it("reads a declared figure present at its wording and count", () => {
    const declared = analyzeDeclaredChiasmus(FIXTURE);
    const tools = declared.readings.find((reading) => reading.name === "tools mirror");
    expect(tools?.status).toBe("present");
    expect(tools?.figureStatus).toBe("present");
    expect(tools?.matchingInstanceCount).toBe(1);
    expect(tools?.reachesStatedCount).toBe(true);
  });

  it("reads a declared figure absent and names undeclared instances", () => {
    const declared = analyzeDeclaredChiasmus(FIXTURE);
    const buried = declared.readings.find(
      (reading) => reading.name === "buried mirror",
    );
    expect(buried?.status).toBe("absent");
    expect(buried?.figureStatus).toBe("absent");
    expect(declared.absentCount).toBe(1);
    expect(declared.undeclaredInstanceCount).toBeGreaterThanOrEqual(1);
    const shapes = analyzeChiasmusShapes(FIXTURE).matchedShapeIds;
    expect(shapes).toContain("declared-absent");
    expect(shapes).toContain("undeclared-instance");
  });

  it("separates wording standing from the stated figure standing", () => {
    const declared = analyzeDeclaredChiasmus({
      lines: ["we shape our tools", "our tools shape us"],
      declaredFigures: [
        { name: "shape contrast", forms: ["shape"], formId: "contrast-pair" },
        { name: "shape words", forms: ["shape"] },
        { name: "shape family", forms: ["tools"], family: "chiasmus" },
      ],
    });
    expect(declared.readings[0].status).toBe("present");
    expect(declared.readings[0].figureStatus).toBe("absent");
    expect(declared.readings[1].figureStatus).toBe("not-stated");
    expect(declared.readings[2].figureStatus).toBe("present");
  });

  it("counts declared figures past the stated cap", () => {
    const declared = analyzeDeclaredChiasmus({
      lines: ["we shape our tools"],
      declaredFigures: Array.from({ length: 65 }, (_, i) => ({
        name: `declared ${i}`,
        forms: [`phrase ${i}`],
      })),
    });
    expect(declared.declaredCount).toBe(64);
    expect(declared.omittedDeclaredCount).toBe(1);
  });
});

describe("system and shapes", () => {
  it("reads meetings, groups, thirds, and the crowded clause", () => {
    const system = analyzeChiasmusSystem(FIXTURE);
    expect(system.presentFamilyCount).toBe(3);
    expect(system.meetingCount).toBeGreaterThanOrEqual(1);
    expect(system.linkedGroups.length).toBeGreaterThanOrEqual(1);
    expect(system.thirds).toHaveLength(3);
    expect(system.thirds.reduce((sum, third) => sum + third.clauseCount, 0)).toBe(7);
    expect(system.crowdedClause).not.toBeNull();
    expect(system.crowdedClause?.instanceCount).toBeGreaterThanOrEqual(3);
    expect(system.succession.length).toBe(
      analyzeChiasmusInventory(FIXTURE).instanceCount,
    );
    expect(analyzeChiasmusShapes(FIXTURE).matchedShapeIds).toContain(
      "all-three-families",
    );
  });

  it("reads returning terms across separate instances", () => {
    const system = analyzeChiasmusSystem(FIXTURE);
    const light = system.returningTerms.find(
      (row) => row.term === "light" && row.family === "antithesis",
    );
    expect(light?.instanceCount).toBeGreaterThanOrEqual(2);
  });

  it("names a piece with no catalogued form as its own shape", () => {
    const input = [
      "the kettle sat on the stove",
      "a letter waited",
      "winter crossed the long floor slowly",
    ];
    expect(analyzeChiasmusInventory(input).instanceCount).toBe(0);
    expect(analyzeChiasmusShapes(input).matchedShapeIds).toContain(
      "no-catalogued-form",
    );
  });

  it("names voices split by family", () => {
    const shapes = analyzeChiasmusShapes({
      lines: [
        { text: "we shape our tools", voice: "A" },
        { text: "our tools shape us", voice: "A" },
        { text: "we asked for light and learned the dark", voice: "B" },
      ],
    });
    expect(shapes.matchedShapeIds).toContain("voices-split-by-family");
  });

  it("names a single family and a single contrast", () => {
    const shapes = analyzeChiasmusShapes([
      "we asked for light and learned the dark",
    ]);
    expect(shapes.matchedShapeIds).toContain("single-family");
    expect(shapes.matchedShapeIds).toContain("single-contrast");
  });
});

describe("inputs, options, and aggregate", () => {
  it("reads string, array, and object inputs alike", () => {
    const asText = analyzeChiasmusInventory(
      "we shape our tools\nour tools shape us",
    );
    const asArray = analyzeChiasmusInventory([
      "we shape our tools",
      "our tools shape us",
    ]);
    expect(asText.instanceCount).toBe(asArray.instanceCount);
    expect(asText.writtenLineCount).toBe(2);
    const stanzaed = analyzeChiasmusInventory(
      "we carried water\nwe carried bread\n\nwe carried home",
    );
    expect(stanzaed.stanzaCount).toBe(2);
  });

  it("sets invalid options aside with a note and reads the default", () => {
    const inventory = analyzeChiasmusInventory({
      lines: ["we shape our tools", "our tools shape us"],
      maxMirrorSpanWords: 0,
      maxLengthDifference: 99,
    });
    expect(inventory.maxMirrorSpanWords).toBe(8);
    expect(inventory.maxLengthDifference).toBe(2);
    expect(inventory.notes.join(" ")).toContain("set aside");
    expect(
      inventory.instances.filter((i) => i.formId === "exact-chiasmus"),
    ).toHaveLength(1);
  });

  it("describes an empty piece as it stands", () => {
    const analysis = analyzeChiasmusDepth("");
    expect(analysis.inventory.writtenLineCount).toBe(0);
    expect(analysis.inventory.instanceCount).toBe(0);
    expect(analysis.summary.join(" ")).toContain("No written lines");
    expect(analysis.shapes.matchedShapeIds).toHaveLength(0);
  });

  it("is deterministic and renders Markdown", () => {
    const first = analyzeChiasmusDepth(FIXTURE);
    const second = analyzeChiasmusDepth(FIXTURE);
    expect(second).toEqual(first);
    const markdown = renderChiasmusDepthMarkdown(first, {
      title: "Tools | reading",
    });
    expect(markdown).toContain("# Tools | reading");
    expect(markdown).toContain("## Form inventory");
    expect(markdown).toContain("exact-chiasmus");
    expect(markdown).toContain("## Named shapes");
    expect(markdown).toContain("all-three-families");
    expect(markdown).toContain("## Assumptions");
  });

  it("carries no graded keys and no error language", () => {
    const analysis = analyzeChiasmusDepth(FIXTURE);
    const seenKeys = new Set<string>();
    const walk = (value: unknown) => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          seenKeys.add(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(seenKeys.has(forbidden)).toBe(false);
    }
    const text =
      JSON.stringify(analysis) + renderChiasmusDepthMarkdown(analysis);
    expect(errorLanguageIn(text)).toBeNull();
  });
});
