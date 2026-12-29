// Anaphora depth analyzer tests.
// Fixtures are hand-computed: successive-clause runs from shared
// openings, endings, middles, and handovers; within-line returns
// from word distances; framing from the authored catalog with
// longer wordings standing over shorter ones; declared schemes
// read at their stated wording. The descriptive rule is asserted
// mechanically: no graded keys and no error language anywhere in
// the analysis or its Markdown rendering.
import { describe, expect, it } from "vitest";
import {
  ANAPHORA_DEPTH_FEATURES,
  ANAPHORA_DEPTH_FEATURE_IDS,
  ANAPHORA_FRAMING_SIGNALS,
  ANAPHORA_FRAMING_SIGNAL_IDS,
  ANAPHORA_FRAMING_STANCES,
  ANAPHORA_SCHEMES,
  ANAPHORA_SCHEME_IDS,
  ANAPHORA_SHAPES,
  ANAPHORA_SHAPE_IDS,
  analyzeAnaphoraDepth,
  analyzeAnaphoraFraming,
  analyzeAnaphoraHandovers,
  analyzeAnaphoraInventory,
  analyzeAnaphoraOpenings,
  analyzeAnaphoraShapes,
  analyzeAnaphoraSystem,
  analyzeAnaphoraWithin,
  analyzeDeclaredAnaphora,
  anaphoraIdForName,
  anaphoraSharedRoot,
  anaphoraWordsShareRoot,
  getAnaphoraDepthFeature,
  getAnaphoraFramingSignal,
  getAnaphoraScheme,
  getAnaphoraShape,
  isAnaphoraContentWord,
  isLightAnaphoraAnchor,
  normalizeAnaphoraWords,
  renderAnaphoraDepthMarkdown,
  type AnaphoraDepthInput,
  type AnaphoraSchemeId,
} from "../src/engine/anaphoraDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: AnaphoraDepthInput = {
  lines: [
    { text: "we carried water", section: "Verse", voice: "A" },
    { text: "we carried fire", section: "Verse", voice: "A" },
    { text: "we carried home", section: "Verse", voice: "A" },
    { text: "say it again, alone alone alone", section: "Hook", voice: "B" },
    { text: "never again, home sweet home", section: "Hook", voice: "B" },
    { text: "the kettle sat on the stove", section: "Verse", voice: "A" },
  ],
  declaredInstances: [
    {
      name: "carried opening",
      forms: ["we carried"],
      schemeId: "anaphora",
      expectedRunLength: 3,
    },
    { name: "buried opening", forms: ["we buried"], schemeId: "anaphora" },
  ],
};

function instancesOf(input: AnaphoraDepthInput, schemeId: AnaphoraSchemeId) {
  return analyzeAnaphoraInventory(input).instances.filter(
    (instance) => instance.schemeId === schemeId,
  );
}

describe("catalog", () => {
  it("carries seven features with traditions, limits, and provenance", () => {
    expect(ANAPHORA_DEPTH_FEATURES).toHaveLength(7);
    expect(new Set(ANAPHORA_DEPTH_FEATURE_IDS).size).toBe(7);
    for (const entry of ANAPHORA_DEPTH_FEATURES) {
      expect(entry.tradition.trim().length).toBeGreaterThan(0);
      expect(entry.definition.trim().length).toBeGreaterThan(0);
      expect(entry.detection.trim().length).toBeGreaterThan(0);
      expect(entry.limits.trim().length).toBeGreaterThan(0);
      expect(entry.example.trim().length).toBeGreaterThan(0);
      expect(entry.provenance.licenseLane).toBe("original");
    }
    expect(getAnaphoraDepthFeature("framing-and-voice")?.name).toContain(
      "Framing",
    );
    expect(getAnaphoraDepthFeature("nope")).toBeNull();
  });

  it("carries twelve schemes, each with a counter-reading", () => {
    expect(ANAPHORA_SCHEMES).toHaveLength(12);
    expect(new Set(ANAPHORA_SCHEME_IDS).size).toBe(12);
    for (const entry of ANAPHORA_SCHEMES) {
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
    expect(getAnaphoraScheme("anaphora")?.position).toBe("opening");
    expect(getAnaphoraScheme("epistrophe")?.position).toBe("ending");
    expect(getAnaphoraScheme("anadiplosis")?.position).toBe("handover");
    expect(getAnaphoraScheme("nope")).toBeNull();
  });

  it("carries framing signals across every stance", () => {
    expect(new Set(ANAPHORA_FRAMING_SIGNAL_IDS).size).toBe(
      ANAPHORA_FRAMING_SIGNALS.length,
    );
    expect(ANAPHORA_FRAMING_SIGNALS.length).toBeGreaterThan(25);
    for (const stance of ANAPHORA_FRAMING_STANCES) {
      if (stance === "none") continue;
      expect(
        ANAPHORA_FRAMING_SIGNALS.some((signal) => signal.stance === stance),
      ).toBe(true);
    }
    for (const signal of ANAPHORA_FRAMING_SIGNALS) {
      expect(signal.forms.length).toBeGreaterThan(0);
      expect(signal.reading.trim().length).toBeGreaterThan(0);
      expect(signal.counterReading.trim().length).toBeGreaterThan(0);
      expect(signal.origin).toBe("catalog");
    }
    expect(getAnaphoraFramingSignal("never-again")?.stance).toBe("refusal");
    expect(getAnaphoraFramingSignal("nope")).toBeNull();
  });

  it("carries named shapes with exact stated rules", () => {
    expect(ANAPHORA_SHAPES.length).toBeGreaterThanOrEqual(18);
    expect(new Set(ANAPHORA_SHAPE_IDS).size).toBe(ANAPHORA_SHAPES.length);
    for (const entry of ANAPHORA_SHAPES) {
      expect(entry.definition.trim().length).toBeGreaterThan(0);
      expect(entry.tradition.trim().length).toBeGreaterThan(0);
      expect(entry.provenance.licenseLane).toBe("original");
    }
    expect(getAnaphoraShape("handover-chain")?.name).toBe("Handover chain");
    expect(getAnaphoraShape("nope")).toBeNull();
  });

  it("reads content words, light anchors, and roots", () => {
    expect(isAnaphoraContentWord("road")).toBe(true);
    expect(isAnaphoraContentWord("the")).toBe(false);
    expect(isAnaphoraContentWord("we")).toBe(false);
    expect(isLightAnaphoraAnchor(["the"])).toBe(true);
    expect(isLightAnaphoraAnchor(["we", "carried"])).toBe(false);
    expect(isLightAnaphoraAnchor([])).toBe(false);
    expect(anaphoraWordsShareRoot("love", "loved")).toBe(true);
    expect(anaphoraWordsShareRoot("heart", "heartless")).toBe(false);
    expect(anaphoraWordsShareRoot("love", "love")).toBe(false);
    expect(anaphoraSharedRoot("loving", "loved")).not.toBeNull();
    expect(anaphoraSharedRoot("road", "river")).toBeNull();
    expect(normalizeAnaphoraWords("We carried, WATER!")).toEqual([
      "we",
      "carried",
      "water",
    ]);
    expect(anaphoraIdForName("Say It Again")).toBe("say-it-again");
  });
});

describe("successive runs", () => {
  it("reads a threefold anaphora with its anchor and varying tails", () => {
    const runs = instancesOf(
      ["we carried water", "we carried fire", "we carried home"],
      "anaphora",
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].anchorText).toBe("we carried");
    expect(runs[0].runLength).toBe(3);
    expect(runs[0].writtenIndexes).toEqual([0, 1, 2]);
    expect(runs[0].varyingWords).toEqual(["water", "fire", "home"]);
    expect(runs[0].lightAnchor).toBe(false);
    expect(runs[0].exactRepeat).toBe(false);
    expect(
      analyzeAnaphoraShapes([
        "we carried water",
        "we carried fire",
        "we carried home",
      ]).matchedShapeIds,
    ).toContain("threefold-opening");
  });

  it("sets a light two-clause opening aside and counts it", () => {
    const inventory = analyzeAnaphoraInventory([
      "the road was empty",
      "the gate was open",
    ]);
    expect(
      inventory.instances.filter((i) => i.schemeId === "anaphora"),
    ).toHaveLength(0);
    expect(inventory.suppressedLightRunCount).toBeGreaterThanOrEqual(1);
    expect(inventory.notes.join(" ")).toContain("light anchor");
  });

  it("keeps a light opening once a third clause stands", () => {
    const runs = instancesOf(
      ["the road was empty", "the gate was open", "the bell was silent"],
      "anaphora",
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].anchorText).toBe("the");
    expect(runs[0].lightAnchor).toBe(true);
    expect(runs[0].runLength).toBe(3);
  });

  it("reads an epistrophe landing series", () => {
    const input = [
      "we carried water home",
      "we carried fire home",
      "we carried bread home",
    ];
    const runs = instancesOf(input, "epistrophe");
    expect(runs).toHaveLength(1);
    expect(runs[0].anchorText).toBe("home");
    expect(runs[0].runLength).toBe(3);
    expect(analyzeAnaphoraShapes(input).matchedShapeIds).toContain(
      "landing-series",
    );
  });

  it("reads symploce beside its anaphora and epistrophe", () => {
    const input = ["sing for the road tonight", "sing for the river tonight"];
    const woven = instancesOf(input, "symploce");
    expect(woven).toHaveLength(1);
    expect(woven[0].anchorText).toContain("…");
    expect(woven[0].anchorText).toContain("tonight");
    expect(woven[0].varyingWords).toEqual(
      expect.arrayContaining(["road", "river"]),
    );
    expect(instancesOf(input, "anaphora")).toHaveLength(1);
    expect(instancesOf(input, "epistrophe")).toHaveLength(1);
    expect(analyzeAnaphoraShapes(input).matchedShapeIds).toContain(
      "woven-frame",
    );
  });

  it("reads mesodiplosis holding a middle word", () => {
    const runs = instancesOf(
      ["the winter road was empty", "the summer road was full"],
      "mesodiplosis",
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].anchorText).toBe("road");
    expect(runs[0].runLength).toBe(2);
  });

  it("reads conduplicatio carrying a word to a changed position", () => {
    const runs = instancesOf(
      ["bell over the water", "we heard the bell at dusk"],
      "conduplicatio",
    );
    expect(runs.some((run) => run.anchorText === "bell")).toBe(true);
  });

  it("names an exact repeat inside its run", () => {
    const runs = instancesOf(
      ["carry the light home", "carry the light home"],
      "anaphora",
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].exactRepeat).toBe(true);
    expect(
      analyzeAnaphoraInventory(["carry the light home", "carry the light home"])
        .exactRepeatInstanceCount,
    ).toBeGreaterThanOrEqual(1);
  });

  it("honours a stated minimum run and anchor maximum", () => {
    const pair = ["we carried water", "we carried fire"];
    expect(
      instancesOf({ lines: pair, minRunLength: 3 }, "anaphora"),
    ).toHaveLength(0);
    const capped = instancesOf(
      { lines: [...pair, "we carried home"], maxAnchorWords: 1 },
      "anaphora",
    );
    expect(capped[0].anchorWords).toHaveLength(1);
    expect(capped[0].anchorText).toBe("we");
  });
});

describe("handovers, frames, and mirrors", () => {
  it("chains anadiplosis links clause to clause", () => {
    const input = [
      "fear leads to silence",
      "silence leads to surrender",
      "surrender leads home",
    ];
    const chains = instancesOf(input, "anadiplosis");
    expect(chains).toHaveLength(1);
    expect(chains[0].links.map((link) => link.phrase)).toEqual([
      "silence",
      "surrender",
    ]);
    expect(chains[0].runLength).toBe(3);
    const handovers = analyzeAnaphoraHandovers(input);
    expect(handovers.handoverLinkCount).toBe(2);
    expect(handovers.longestChainLinks).toBe(2);
    const shapes = analyzeAnaphoraShapes(input).matchedShapeIds;
    expect(shapes).toContain("handover");
    expect(shapes).toContain("handover-chain");
  });

  it("reads an epanalepsis bookend", () => {
    const input = ["home is wherever the road remembers home"];
    const bookends = instancesOf(input, "epanalepsis");
    expect(bookends).toHaveLength(1);
    expect(bookends[0].anchorText).toBe("home");
    expect(bookends[0].occurrenceCount).toBe(2);
    expect(analyzeAnaphoraShapes(input).matchedShapeIds).toContain(
      "bookend-unit",
    );
  });

  it("reads an antimetabole mirror with its pair named", () => {
    const input = ["we shape our tools, and our tools shape us"];
    const mirrors = instancesOf(input, "antimetabole");
    expect(
      mirrors.some(
        (mirror) =>
          mirror.forms.includes("shape") && mirror.forms.includes("tools"),
      ),
    ).toBe(true);
    expect(analyzeAnaphoraShapes(input).matchedShapeIds).toContain(
      "mirrored-pair",
    );
  });
});

describe("within-unit repetition", () => {
  it("reads immediate word and phrase repetition", () => {
    const within = analyzeAnaphoraWithin([
      "alone, alone, alone, the house kept counsel",
      "hold on, hold on, the gate",
    ]);
    const immediate = within.instances.filter(
      (instance) => instance.schemeId === "epizeuxis",
    );
    expect(immediate).toHaveLength(2);
    expect(within.mostImmediateRepetitions).toBe(3);
    expect(
      immediate.some((instance) => instance.anchorText === "hold on"),
    ).toBe(true);
  });

  it("sets a bare function-word double aside and counts it", () => {
    const within = analyzeAnaphoraWithin(["the the gate stood open"]);
    expect(
      within.instances.filter((i) => i.schemeId === "epizeuxis"),
    ).toHaveLength(0);
    expect(within.suppressedDoubleCount).toBe(1);
  });

  it("keeps a negation double as the classical shape", () => {
    const doubles = instancesOf(["no, no, no, the gate stayed shut"], "epizeuxis");
    expect(doubles).toHaveLength(1);
    expect(doubles[0].occurrenceCount).toBe(3);
  });

  it("splits diacope from ploce at the stated distance", () => {
    const input = [
      "home, sweet home, the gate still open",
      "the road in spring was not the road back",
    ];
    const within = analyzeAnaphoraWithin(input);
    expect(within.diacopeGapWords).toContain(1);
    expect(within.ploceGapWords.length).toBeGreaterThanOrEqual(1);
    expect(
      within.instances.some(
        (i) => i.schemeId === "diacope" && i.anchorText === "home",
      ),
    ).toBe(true);
    expect(
      within.instances.some(
        (i) => i.schemeId === "ploce" && i.anchorText === "road",
      ),
    ).toBe(true);
    // A wider stated distance re-reads the far return as diacope.
    const wider = analyzeAnaphoraWithin({
      lines: input,
      diacopeMaxGapWords: 6,
    });
    expect(
      wider.instances.some(
        (i) => i.schemeId === "diacope" && i.anchorText === "road",
      ),
    ).toBe(true);
  });

  it("reads polyptoton inside a line and across lines", () => {
    const within = analyzeAnaphoraWithin([
      "loving the loved thing loosely",
      "the lover learns slowly",
    ]);
    const roots = within.instances.filter(
      (instance) => instance.schemeId === "polyptoton",
    );
    expect(roots.length).toBeGreaterThanOrEqual(1);
    expect(
      roots.some(
        (instance) =>
          instance.forms.includes("loving") &&
          instance.forms.includes("loved"),
      ),
    ).toBe(true);
    expect(roots.every((instance) => instance.sharedRoot !== null)).toBe(true);
    expect(
      analyzeAnaphoraShapes(["loving the loved thing loosely"])
        .matchedShapeIds,
    ).toContain("root-turn");
  });
});

describe("anchor families", () => {
  it("gathers a returning opening that never stands successive", () => {
    const openings = analyzeAnaphoraOpenings([
      "we carried water",
      "the kettle sat on the stove",
      "we carried fire",
      "a letter waited by the door",
      "we carried home",
    ]);
    const family = openings.openingFamilies.find(
      (entry) => entry.word === "we",
    );
    expect(family).toBeDefined();
    expect(family?.clauseCount).toBe(3);
    expect(family?.sharedPhrase).toBe("we carried");
    expect(family?.successiveCount).toBe(0);
    expect(family?.gaps).toEqual([2, 2]);
    expect(openings.returningOnlyFamilyCount).toBeGreaterThanOrEqual(1);
    // And no successive anaphora run is claimed for it.
    expect(
      openings.runs.filter((run) => run.schemeId === "anaphora"),
    ).toHaveLength(0);
  });

  it("gathers a returning landing with its successive stretch", () => {
    const openings = analyzeAnaphoraOpenings([
      "we carried water home",
      "we carried fire home",
      "the kettle sat on the stove",
      "she carried bread home",
    ]);
    const family = openings.endingFamilies.find(
      (entry) => entry.word === "home",
    );
    expect(family?.clauseCount).toBe(3);
    expect(family?.successiveCount).toBe(1);
    expect(family?.longestSuccessiveStretch).toBe(2);
  });
});

describe("framing and voice", () => {
  it("reads framing stances beside instances, longer wording standing", () => {
    const framing = analyzeAnaphoraFraming(FIXTURE);
    expect(framing.announcedReturnCount).toBeGreaterThanOrEqual(1);
    expect(framing.refusalCount).toBe(1);
    // "never again" stands; the bare "again" inside it is not
    // counted a second time on that line.
    const hookLine = framing.occurrences.filter(
      (occurrence) => occurrence.writtenIndex === 4,
    );
    expect(hookLine.map((o) => o.signalId)).toEqual(["never-again"]);
    expect(hookLine[0].nearInstance).toBe(true);
    const shapes = analyzeAnaphoraShapes(FIXTURE).matchedShapeIds;
    expect(shapes).toContain("announced-repetition");
    expect(shapes).toContain("refused-repetition");
  });

  it("reads cyclical, call-and-response, and named-form framing", () => {
    const framing = analyzeAnaphoraFraming([
      "day after day the bell returns",
      "say it with me, carry the light",
      "the refrain comes back",
    ]);
    expect(framing.cyclicalReturnCount).toBeGreaterThanOrEqual(1);
    expect(framing.callAndResponseCount).toBeGreaterThanOrEqual(1);
    expect(framing.namedFormCount).toBeGreaterThanOrEqual(1);
  });

  it("names negated, quoted, and emphasised framing", () => {
    const framing = analyzeAnaphoraFraming([
      "do not say it again tonight",
      '"again and again," she sang!',
    ]);
    const negated = framing.occurrences.find(
      (occurrence) => occurrence.signalId === "say-it-again",
    );
    expect(negated?.negated).toBe(true);
    expect(framing.quotedFramingCount).toBeGreaterThanOrEqual(1);
    expect(framing.emphasisedFramingCount).toBeGreaterThanOrEqual(1);
  });

  it("carries voices and sections without guessing labels", () => {
    const framing = analyzeAnaphoraFraming(FIXTURE);
    const voiceA = framing.voices.find((voice) => voice.label === "A");
    const voiceB = framing.voices.find((voice) => voice.label === "B");
    expect(voiceA?.writtenLineCount).toBe(4);
    expect(voiceB?.writtenLineCount).toBe(2);
    expect(
      voiceA?.schemeCounts.some((row) => row.schemeId === "anaphora"),
    ).toBe(true);
    expect(framing.unlabelledVoiceLineCount).toBe(0);
    const bare = analyzeAnaphoraFraming(["we carried water", "we carried fire"]);
    expect(bare.voices).toHaveLength(0);
    expect(bare.unlabelledVoiceLineCount).toBe(2);
  });

  it("adds writer framing signals and sets catalog signals aside", () => {
    const framing = analyzeAnaphoraFraming({
      lines: ["ring the bell twice, ring the bell"],
      additionalFramingSignals: [
        { name: "bell call", forms: ["ring the bell"], stance: "call-and-response" },
      ],
      excludedFramingSignalIds: ["again"],
    });
    expect(framing.writerAddedSignalCount).toBe(1);
    expect(
      framing.occurrences.some(
        (occurrence) => occurrence.origin === "writer-added",
      ),
    ).toBe(true);
    expect(
      framing.occurrences.some((occurrence) => occurrence.signalId === "again"),
    ).toBe(false);
  });

  it("sets an excluded scheme aside entirely", () => {
    const inventory = analyzeAnaphoraInventory({
      lines: ["we carried water", "we carried fire", "we carried home"],
      excludedSchemeIds: ["anaphora", "not-a-scheme"],
    });
    expect(
      inventory.instances.filter((i) => i.schemeId === "anaphora"),
    ).toHaveLength(0);
    expect(inventory.excludedSchemeIds).toEqual(["anaphora"]);
    expect(inventory.notes.join(" ")).toContain("not-a-scheme");
  });
});

describe("declared instances", () => {
  it("reads a declared scheme present at its wording and length", () => {
    const declared = analyzeDeclaredAnaphora(FIXTURE);
    const carried = declared.readings.find(
      (reading) => reading.name === "carried opening",
    );
    expect(carried?.status).toBe("present");
    expect(carried?.schemeStatus).toBe("present");
    expect(carried?.matchingInstanceCount).toBeGreaterThanOrEqual(1);
    expect(carried?.longestMatchingRun).toBe(3);
    expect(carried?.reachesStatedRunLength).toBe(true);
  });

  it("reads a declared scheme absent and names undeclared instances", () => {
    const declared = analyzeDeclaredAnaphora(FIXTURE);
    const buried = declared.readings.find(
      (reading) => reading.name === "buried opening",
    );
    expect(buried?.status).toBe("absent");
    expect(buried?.schemeStatus).toBe("absent");
    expect(declared.absentCount).toBe(1);
    expect(declared.undeclaredInstanceCount).toBeGreaterThanOrEqual(1);
    const shapes = analyzeAnaphoraShapes(FIXTURE).matchedShapeIds;
    expect(shapes).toContain("declared-absent");
    expect(shapes).toContain("undeclared-instance");
  });

  it("separates wording standing from the stated scheme standing", () => {
    const declared = analyzeDeclaredAnaphora({
      lines: ["we carried water", "the kettle sat on the stove"],
      declaredInstances: [
        { name: "carried landing", forms: ["we carried"], schemeId: "epistrophe" },
        { name: "carried words", forms: ["we carried"] },
      ],
    });
    expect(declared.readings[0].status).toBe("present");
    expect(declared.readings[0].schemeStatus).toBe("absent");
    expect(declared.readings[1].schemeStatus).toBe("not-stated");
  });

  it("counts declared instances past the stated cap", () => {
    const declared = analyzeDeclaredAnaphora({
      lines: ["we carried water"],
      declaredInstances: Array.from({ length: 65 }, (_, i) => ({
        name: `declared ${i}`,
        forms: [`phrase ${i}`],
      })),
    });
    expect(declared.declaredCount).toBe(64);
    expect(declared.omittedDeclaredCount).toBe(1);
  });
});

describe("system and shapes", () => {
  it("reads meetings, groups, thirds, and the crowded line", () => {
    const system = analyzeAnaphoraSystem(FIXTURE);
    expect(system.presentSchemeCount).toBeGreaterThanOrEqual(3);
    expect(system.meetingCount).toBeGreaterThanOrEqual(1);
    expect(system.linkedGroups.length).toBeGreaterThanOrEqual(1);
    expect(system.thirds).toHaveLength(3);
    expect(
      system.thirds.reduce((sum, third) => sum + third.writtenLineCount, 0),
    ).toBe(6);
    expect(system.crowdedLine).not.toBeNull();
    expect(system.succession.length).toBe(
      analyzeAnaphoraInventory(FIXTURE).instanceCount,
    );
    expect(analyzeAnaphoraShapes(FIXTURE).matchedShapeIds).toContain(
      "mixed-schemes",
    );
  });

  it("reads a returning anchor in separate instances", () => {
    const system = analyzeAnaphoraSystem([
      "we carried water",
      "we carried fire",
      "the kettle sat on the stove",
      "we carried bread",
      "we carried home",
    ]);
    const returning = system.returningAnchors.find(
      (anchor) =>
        anchor.schemeId === "anaphora" && anchor.anchorText === "we carried",
    );
    expect(returning?.instanceCount).toBe(2);
  });

  it("names a piece with no catalogued scheme as its own shape", () => {
    const input = [
      "the kettle sat on the stove",
      "a letter waited by the door",
      "winter light crossed the floor",
    ];
    const shapes = analyzeAnaphoraShapes(input);
    expect(shapes.matchedShapeIds).toContain("no-catalogued-scheme");
    expect(analyzeAnaphoraInventory(input).instanceCount).toBe(0);
  });

  it("names voices split by scheme", () => {
    const shapes = analyzeAnaphoraShapes({
      lines: [
        { text: "we carried water", voice: "A" },
        { text: "we carried fire", voice: "A" },
        { text: "alone alone alone tonight", voice: "B" },
      ],
      excludedSchemeIds: [
        "epistrophe",
        "symploce",
        "mesodiplosis",
        "conduplicatio",
        "anadiplosis",
        "epanalepsis",
        "diacope",
        "ploce",
        "polyptoton",
        "antimetabole",
      ],
    });
    expect(shapes.matchedShapeIds).toContain("voices-split-by-scheme");
  });
});

describe("inputs, options, and aggregate", () => {
  it("reads string, array, and object inputs alike", () => {
    const asText = analyzeAnaphoraInventory(
      "we carried water\nwe carried fire\nwe carried home",
    );
    const asArray = analyzeAnaphoraInventory([
      "we carried water",
      "we carried fire",
      "we carried home",
    ]);
    expect(asText.instanceCount).toBe(asArray.instanceCount);
    expect(asText.writtenLineCount).toBe(3);
    const stanzaed = analyzeAnaphoraInventory(
      "we carried water\nwe carried fire\n\nwe carried home",
    );
    expect(stanzaed.stanzaCount).toBe(2);
  });

  it("sets invalid options aside with a note and reads the default", () => {
    const inventory = analyzeAnaphoraInventory({
      lines: ["we carried water", "we carried fire"],
      minRunLength: 1,
      maxAnchorWords: 99,
    });
    expect(inventory.minRunLength).toBe(2);
    expect(inventory.maxAnchorWords).toBe(3);
    expect(inventory.notes.join(" ")).toContain("set aside");
    expect(
      inventory.instances.filter((i) => i.schemeId === "anaphora"),
    ).toHaveLength(1);
  });

  it("describes an empty piece as it stands", () => {
    const analysis = analyzeAnaphoraDepth("");
    expect(analysis.inventory.writtenLineCount).toBe(0);
    expect(analysis.inventory.instanceCount).toBe(0);
    expect(analysis.summary.join(" ")).toContain("No written lines");
    expect(analysis.shapes.matchedShapeIds).toHaveLength(0);
  });

  it("is deterministic and renders Markdown", () => {
    const first = analyzeAnaphoraDepth(FIXTURE);
    const second = analyzeAnaphoraDepth(FIXTURE);
    expect(second).toEqual(first);
    const markdown = renderAnaphoraDepthMarkdown(first, {
      title: "Carried | reading",
    });
    expect(markdown).toContain("# Carried | reading");
    expect(markdown).toContain("## Scheme inventory");
    expect(markdown).toContain("anaphora");
    expect(markdown).toContain("## Named shapes");
    expect(markdown).toContain("threefold-opening");
    expect(markdown).toContain("## Assumptions");
  });

  it("carries no graded keys and no error language", () => {
    const analysis = analyzeAnaphoraDepth(FIXTURE);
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
    const text = JSON.stringify(analysis) + renderAnaphoraDepthMarkdown(analysis);
    expect(errorLanguageIn(text)).toBeNull();
  });
});
