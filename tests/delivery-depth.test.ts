// Delivery-depth tests (wave 20, lane 7).
// Fixtures are hand-computed: a five-cue arch (whispered intro and
// outro around rapped verses and a sung chorus) with volume and
// pace moving beside the mode, a lyric document with bracketed
// directions, written emphasis, ad-libs, and a section left
// unstated, gaps that stay unstated, custom words kept verbatim,
// length shares only where lengths are complete, repeats expanded
// only on request, parsing of chunks/text/documents, unread input
// listed with reasons, and transforms/comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  DELIVERY_MODES,
  MAX_DELIVERY_CUES,
  MAX_EXPANDED_DELIVERY_CUES,
  NAMED_DELIVERY_SHAPES,
  PACE_TABLE,
  VOLUME_TABLE,
  canonicalArticulationWord,
  canonicalDeliveryMode,
  canonicalLayeringWord,
  canonicalPaceWord,
  canonicalRegisterWord,
  canonicalVolumeWord,
  compareDeliveries,
  describeDelivery,
  expandDeliveryRepeats,
  isToneWord,
  paceStepOf,
  paceWordAtStep,
  parseDeliveryChunk,
  parseDeliveryDocument,
  parseDeliveryText,
  projectDeliveryFacet,
  reverseDelivery,
  shapeOfOrdinalSteps,
  volumeStepOf,
  volumeWordAtStep,
} from "../src/music/deliveryDepth";
import { errorLanguageIn } from "../src/engine/gates";

const ARCH =
  "Intro: whispered, very soft, slow, breathy, solo, 4 bars; " +
  "Verse 1: rapped, medium, steady, crisp, raspy, solo, 8 bars; " +
  "Chorus: sung, loud, brisk, legato, doubled, 8 bars; " +
  "Verse 2: rapped, medium, steady, crisp, raspy, solo, 8 bars; " +
  "Outro: whispered, very soft, slow, breathy, solo, 4 bars";

const INTRO_SIG =
  "mode=whispered|volume=very-soft|pace=slow|layering=solo|tone=breathy";
const VERSE_SIG =
  "mode=rapped|volume=medium|pace=steady|articulation=crisp|" +
  "layering=solo|tone=raspy";

describe("the five-cue arch", () => {
  it("cues carry their stated facets, kinds, and signatures", () => {
    const reading = describeDelivery(ARCH);
    expect(reading.cueCount).toBe(5);
    expect(reading.statedCueCount).toBe(5);
    expect(reading.coverage).toBe(1);
    expect(reading.cues.map((cue) => cue.label)).toEqual([
      "Intro", "Verse 1", "Chorus", "Verse 2", "Outro",
    ]);
    expect(reading.cues.map((cue) => cue.kind)).toEqual([
      "intro", "verse", "chorus", "verse", "outro",
    ]);
    expect(reading.cues.map((cue) => cue.mode)).toEqual([
      "whispered", "rapped", "sung", "rapped", "whispered",
    ]);
    expect(reading.cues[0].signature).toBe(INTRO_SIG);
    expect(reading.cues[1].signature).toBe(VERSE_SIG);
    expect(reading.cues[0].statedFacets).toEqual([
      "mode", "volume", "pace", "layering",
    ]);
    expect(reading.distinctLabels).toBe(5);
    expect(reading.distinctKinds).toBe(4);
    expect(reading.label).toContain("delivery stated at 5 of 5");
    expect(reading.label).toContain("not graded");
  });

  it("mode uses, switches, transitions, and returns are exact", () => {
    const mode = describeDelivery(ARCH).facets.mode;
    expect(mode.stated).toBe(5);
    expect(mode.complete).toBe(true);
    expect(mode.distinct).toBe(3);
    expect(mode.uses).toEqual([
      { value: "whispered", count: 2, share: 0.4, firstCue: 0, lastCue: 4 },
      { value: "rapped", count: 2, share: 0.4, firstCue: 1, lastCue: 3 },
      { value: "sung", count: 1, share: 0.2, firstCue: 2, lastCue: 2 },
    ]);
    expect(mode.dominant).toEqual(["whispered", "rapped"]);
    expect(mode.first).toBe("whispered");
    expect(mode.last).toBe("whispered");
    expect(mode.openingClosingSame).toBe(true);
    expect(mode.comparableSteps).toBe(4);
    expect(mode.stays).toBe(0);
    expect(mode.switches).toBe(4);
    expect(mode.switchShare).toBe(1);
    expect(mode.transitions).toEqual([
      { from: "rapped", to: "sung", count: 1 },
      { from: "rapped", to: "whispered", count: 1 },
      { from: "sung", to: "rapped", count: 1 },
      { from: "whispered", to: "rapped", count: 1 },
    ]);
    expect(mode.runs).toHaveLength(5);
    expect(mode.longestRun).toBe(1);
    expect(mode.returns).toEqual(["rapped", "whispered"]);
  });

  it("volume and pace read as ordinal arches beside the mode", () => {
    const reading = describeDelivery(ARCH);
    const volume = reading.volume;
    expect(volume.steps).toEqual([1, 4, 6, 4, 1]);
    expect(volume.minWord).toBe("very-soft");
    expect(volume.maxWord).toBe("loud");
    expect(volume.range).toBe(5);
    expect(volume.meanStep).toBe(3.2);
    expect(volume.medianStep).toBe(4);
    expect(volume.net).toBe(0);
    expect(volume.travel).toBe(10);
    expect(volume.shape).toBe("arch");
    expect(volume.directions).toEqual({ rising: 2, falling: 2, same: 0 });
    expect(volume.largestRise).toEqual({
      fromCue: 0, toCue: 1,
      fromWord: "very-soft", toWord: "medium", delta: 3,
    });
    expect(volume.largestFall).toEqual({
      fromCue: 3, toCue: 4,
      fromWord: "medium", toWord: "very-soft", delta: -3,
    });

    const pace = reading.pace;
    expect(pace.steps).toEqual([2, 3, 4, 3, 2]);
    expect(pace.meanStep).toBe(2.8);
    expect(pace.medianStep).toBe(3);
    expect(pace.travel).toBe(4);
    expect(pace.shape).toBe("arch");
  });

  it("signatures repeat, return, and switch at every step", () => {
    const signatures = describeDelivery(ARCH).signatures;
    expect(signatures.stated).toBe(5);
    expect(signatures.distinct).toBe(3);
    expect(signatures.repeated).toBe(2);
    expect(signatures.dominant).toEqual([INTRO_SIG, VERSE_SIG]);
    expect(signatures.comparableSteps).toBe(4);
    expect(signatures.stays).toBe(0);
    expect(signatures.switches).toBe(4);
    expect(signatures.returns).toEqual([VERSE_SIG, INTRO_SIG]);
    expect(signatures.longestRun).toBe(1);
  });

  it("contrast steps count changed facets, not a magnitude", () => {
    const contrast = describeDelivery(ARCH).contrast;
    expect(contrast.comparableSteps).toBe(4);
    expect(contrast.unchangedSteps).toBe(0);
    expect(contrast.singleFacetSteps).toBe(0);
    expect(contrast.multiFacetSteps).toBe(4);
    expect(contrast.meanChangedFacets).toBe(4);
    expect(contrast.largestChange).toBe(5);
    expect(
      contrast.largestChangeSteps.map((step) => [step.fromCue, step.toCue]),
    ).toEqual([[1, 2], [2, 3]]);
    expect(contrast.steps[0].comparedFacets).toEqual([
      "mode", "volume", "pace", "layering",
    ]);
    expect(contrast.steps[0].changedFacets).toEqual([
      "mode", "volume", "pace",
    ]);
    expect(contrast.steps[0].volumeDelta).toBe(3);
    expect(contrast.steps[0].paceDelta).toBe(1);
  });

  it("bar shares are length-weighted where lengths are complete", () => {
    const bars = describeDelivery(ARCH).lengths.find(
      (entry) => entry.unit === "bars",
    );
    expect(bars).toEqual({
      unit: "bars",
      cuesStating: 5,
      knownLength: 32,
      complete: true,
      totalLength: 32,
      statedDeliveryShare: 1,
      modeShares: [
        { mode: "rapped", length: 16, share: 0.5 },
        { mode: "sung", length: 8, share: 0.25 },
        { mode: "whispered", length: 8, share: 0.25 },
      ],
      unstatedModeLength: 0,
    });
    const seconds = describeDelivery(ARCH).lengths.find(
      (entry) => entry.unit === "seconds",
    );
    expect(seconds?.complete).toBe(false);
    expect(seconds?.totalLength).toBeNull();
    expect(seconds?.statedDeliveryShare).toBeNull();
    expect(seconds?.modeShares).toEqual([]);
  });

  it("named shapes are the exact matches, all of them", () => {
    const reading = describeDelivery(ARCH);
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "mode-switches-every-cue",
      "return-to-opening-mode",
      "opening-mode-returns",
      "volume-arch",
      "signature-returns",
      "multi-facet-contrast",
    ]);
    for (const shape of reading.namedShapes) {
      expect(shape.evidence.length).toBeGreaterThan(0);
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
      expect(errorLanguageIn(shape.evidence)).toBeNull();
    }
  });

  it("facet pairs and kind groups read the same cues", () => {
    const reading = describeDelivery(ARCH);
    const pair = reading.pairs.find(
      (entry) => entry.a === "mode" && entry.b === "volume",
    );
    expect(pair?.coStated).toBe(5);
    expect(pair?.distinctPairs).toBe(3);
    expect(pair?.uses[0]).toEqual({
      aValue: "rapped", bValue: "medium", count: 2, share: 0.4,
    });
    expect(reading.pairs).toHaveLength(15);

    const verse = reading.byKind.groups.find(
      (group) => group.name === "verse",
    );
    expect(verse?.cueCount).toBe(2);
    expect(verse?.statedCues).toBe(2);
    expect(verse?.dominantModes).toEqual(["rapped"]);
    expect(verse?.distinctSignatures).toBe(1);
    expect(verse?.modeSwitchesWithin).toBe(0);
    expect(verse?.comparableModeStepsWithin).toBe(1);
    expect(reading.toneUses.uses).toEqual([
      { word: "breathy", count: 2, share: 0.5, firstCue: 0, lastCue: 4 },
      { word: "raspy", count: 2, share: 0.5, firstCue: 1, lastCue: 3 },
    ]);
  });
});

describe("word tables", () => {
  it("aliases canonicalise; custom words stay custom", () => {
    expect(canonicalDeliveryMode("Singing")).toBe("sung");
    expect(canonicalDeliveryMode("melodic rap")).toBe("sung-rap");
    expect(canonicalDeliveryMode("half-sung")).toBe("sung-rap");
    expect(canonicalDeliveryMode("yelling")).toBe("shouted");
    expect(canonicalDeliveryMode("crooned")).toBeNull();
    expect(canonicalVolumeWord("quiet")).toBe("soft");
    expect(canonicalVolumeWord("full voice")).toBe("full-voice");
    expect(volumeStepOf("very loud")).toBe(7);
    expect(volumeWordAtStep(0)).toBe("barely-audible");
    expect(volumeWordAtStep(9)).toBeNull();
    expect(canonicalPaceWord("double time")).toBe("double-time");
    expect(paceStepOf("half-time")).toBe(0);
    expect(paceWordAtStep(7)).toBe("triple-time");
    expect(canonicalRegisterWord("chest voice")).toBe("chest");
    expect(canonicalArticulationWord("detached")).toBe("staccato");
    expect(canonicalLayeringWord("gang vocals")).toBe("group");
    expect(canonicalLayeringWord("call and response")).toBe(
      "call-and-response",
    );
    expect(isToneWord("raspy")).toBe(true);
    expect(isToneWord("purple")).toBe(false);
    expect(DELIVERY_MODES.map((entry) => entry.word)).toContain("sung-rap");
    expect(VOLUME_TABLE.map((entry) => entry.step)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    expect(PACE_TABLE.map((entry) => entry.step)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  it("ordinal shapes are operational", () => {
    expect(shapeOfOrdinalSteps([])).toBe("empty");
    expect(shapeOfOrdinalSteps([3])).toBe("single");
    expect(shapeOfOrdinalSteps([3, 3, 3])).toBe("static");
    expect(shapeOfOrdinalSteps([1, 2, 2, 5])).toBe("rising");
    expect(shapeOfOrdinalSteps([5, 2, 2, 1])).toBe("falling");
    expect(shapeOfOrdinalSteps([1, 5, 2])).toBe("arch");
    expect(shapeOfOrdinalSteps([5, 1, 4])).toBe("valley");
    expect(shapeOfOrdinalSteps([1, 5, 1, 5])).toBe("undulating");
    expect(shapeOfOrdinalSteps([1, 5, 6, 2, 4, 3])).toBe("mixed");
  });
});

describe("parsing chunks and text", () => {
  it("labels, bare words, and lengths", () => {
    expect(parseDeliveryChunk("Verse 1: whispered, slow")).toEqual({
      label: "Verse 1",
      mode: "whispered",
      pace: "slow",
    });
    expect(parseDeliveryChunk("Rain Room whispered slow")).toEqual({
      label: "Rain Room",
      mode: "whispered",
      pace: "slow",
    });
    expect(parseDeliveryChunk("Chorus sung loud doubled 8 bars x2")).toEqual({
      label: "Chorus",
      mode: "sung",
      volume: "loud",
      layering: "doubled",
      bars: 8,
      repeatCount: 2,
    });
    expect(parseDeliveryChunk("call and response, very loud")).toEqual({
      layering: "call and response",
      volume: "very loud",
    });
    expect(parseDeliveryChunk("")).toBeNull();
    expect(parseDeliveryChunk("   ")).toBeNull();
  });

  it("fields, quoted direction, unknown fields, duplicate facets", () => {
    expect(
      parseDeliveryChunk(
        'Chorus mode=melodic rap, tone=raspy+breathy, fx=delay+plate, ' +
          'direction="like a confession", bogus=3, voice=lead, x2',
      ),
    ).toEqual({
      label: "Chorus",
      mode: "melodic rap",
      tones: ["raspy", "breathy"],
      effects: ["delay", "plate"],
      direction: "like a confession",
      unreadFields: ["bogus"],
      voice: "lead",
      repeatCount: 2,
    });
    // A second mode word is kept in the direction, not overwritten.
    expect(parseDeliveryChunk("rapped, sung")).toEqual({
      mode: "rapped",
      direction: "sung",
    });
    // Words outside every table are direction, verbatim.
    expect(parseDeliveryChunk("like a confession")).toEqual({
      direction: "like a confession",
    });
    expect(parseDeliveryChunk("mode: spoken, pace: half-time")).toEqual({
      mode: "spoken",
      pace: "half-time",
    });
  });

  it("text splits on semicolons and newlines", () => {
    expect(parseDeliveryText("whispered; sung, loud\nrapped")).toEqual([
      { mode: "whispered" },
      { mode: "sung", volume: "loud" },
      { mode: "rapped" },
    ]);
  });
});

describe("lyric documents", () => {
  const DOCUMENT = [
    "[Verse 1]",
    "[whispered, slow] hold the *light* (yeah)",
    "plain line SHOUTING here",
    "[Chorus]",
    "[sung, loud] we rise (oh)",
    "[Bridge]",
  ].join("\n");

  it("headers set sections; bracketed directions state delivery", () => {
    const cues = parseDeliveryDocument(DOCUMENT);
    expect(cues).toHaveLength(4);
    expect(cues[0]).toEqual({
      section: "Verse 1",
      mode: "whispered",
      pace: "slow",
      adlibs: ["yeah"],
      emphasizedWords: ["light"],
      text: "hold the light",
    });
    expect(cues[1]).toEqual({
      section: "Verse 1",
      capsWords: ["SHOUTING"],
      text: "plain line SHOUTING here",
    });
    expect(cues[2]).toEqual({
      section: "Chorus",
      mode: "sung",
      volume: "loud",
      adlibs: ["oh"],
      text: "we rise",
    });
    // A header with no lines stays as a label-only cue.
    expect(cues[3]).toEqual({ label: "Bridge", section: "Bridge" });
  });

  it("unstated lines stay visible and break mode comparability", () => {
    const reading = describeDelivery(DOCUMENT);
    expect(reading.cueCount).toBe(4);
    expect(reading.statedCueCount).toBe(2);
    expect(reading.unstatedCueCount).toBe(2);
    expect(reading.coverage).toBe(0.5);
    expect(reading.cues.map((cue) => cue.kind)).toEqual([
      "verse", "verse", "chorus", "bridge",
    ]);
    // Lyric wording and caps state no mode.
    expect(reading.cues[1].mode).toBeNull();
    expect(reading.cues[1].deliveryStated).toBe(false);
    const mode = reading.facets.mode;
    expect(mode.stated).toBe(2);
    expect(mode.comparableSteps).toBe(0);
    expect(mode.switchShare).toBeNull();
    expect(reading.marks.emphasisTotal).toBe(2);
    expect(reading.marks.cuesWithEmphasis).toBe(2);
    expect(reading.marks.adlibTotal).toBe(2);
    expect(reading.marks.capsWordUses.uses).toEqual([
      { word: "SHOUTING", count: 1, share: 1, firstCue: 1, lastCue: 1 },
    ]);
    expect(
      reading.bySection.groups.map((group) => [
        group.name, group.cueCount, group.statedCues,
      ]),
    ).toEqual([
      ["Verse 1", 2, 1],
      ["Chorus", 1, 1],
      ["Bridge", 1, 0],
    ]);
    expect(
      reading.assumptions.some((note) => note.includes("lyric document")),
    ).toBe(true);
  });

  it("header forms and field lines", () => {
    const cues = parseDeliveryDocument(
      [
        "# Intro",
        "mode=whispered pace=slow",
        "CHORUS",
        "sung loud",
        "**Bridge**",
        "a plain lyric",
        "Outro:",
        "[Rain Room]",
        "another lyric",
      ].join("\n"),
    );
    expect(cues.map((cue) => cue.section)).toEqual([
      "Intro", "CHORUS", "Bridge", "Outro", "Rain Room",
    ]);
    expect(cues[0].mode).toBe("whispered");
    expect(cues[0].text).toBeUndefined();
    expect(cues[1].mode).toBe("sung");
    expect(cues[1].volume).toBe("loud");
    expect(cues[2].text).toBe("a plain lyric");
    // Outro had no lines before the next header.
    expect(cues[3]).toEqual({ label: "Outro", section: "Outro" });
    expect(cues[4].text).toBe("another lyric");
  });

  it("inputForm forces the reading form", () => {
    const asText = describeDelivery("whispered\nsung, loud", {
      inputForm: "text",
    });
    expect(asText.cueCount).toBe(2);
    expect(asText.cues.map((cue) => cue.mode)).toEqual([
      "whispered", "sung",
    ]);
    const asDocument = describeDelivery("whispered; sung", {
      inputForm: "document",
    });
    expect(asDocument.cueCount).toBe(1);
    expect(asDocument.cues[0].text).toBe("whispered; sung");
  });
});

describe("gaps, custom words, and unread input", () => {
  it("a chorus label states no delivery on its own", () => {
    const reading = describeDelivery([
      { label: "Verse 1", mode: "rapped" },
      { label: "Chorus" },
      { label: "Verse 2", mode: "rapped" },
    ]);
    expect(reading.cueCount).toBe(3);
    expect(reading.statedCueCount).toBe(2);
    expect(reading.coverage).toBe(0.6667);
    expect(reading.cues[1].kind).toBe("chorus");
    expect(reading.cues[1].deliveryStated).toBe(false);
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "one-mode-where-stated",
    ]);
    expect(
      reading.assumptions.some((note) =>
        note.includes("mode facet is stated for 2 of 3"),
      ),
    ).toBe(true);
  });

  it("custom facet words keep their identity and no table step", () => {
    const reading = describeDelivery([
      { mode: "crooned", volume: "hushed-ish", pace: "floating" },
      { mode: "crooned", volume: "soft", pace: "slow" },
    ]);
    expect(reading.cues[0].mode).toBe("crooned");
    expect(reading.cues[0].modeRecognized).toBe(false);
    expect(reading.cues[0].volumeStep).toBeNull();
    expect(reading.volume.customStated).toBe(1);
    expect(reading.volume.stated).toBe(1);
    expect(reading.volume.steps).toEqual([null, 2]);
    expect(reading.facets.volume.uses.map((use) => use.value)).toEqual([
      "hushed-ish", "soft",
    ]);
    expect(reading.namedShapes.map((shape) => shape.id)).toContain(
      "one-mode-throughout",
    );
  });

  it("empty and unusable input is counted with reasons", () => {
    const reading = describeDelivery([
      "",
      {},
      { bogus: 1 } as never,
      { mode: "sung", bars: -4, repeatCount: 0, kind: "banana" },
      { mode: "  ", tones: ["raspy", 7] as never },
    ]);
    expect(reading.requestedCues).toBe(5);
    expect(reading.cueCount).toBe(2);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].reason).toContain("states no delivery cue");
    expect(reading.unread[1].reason).toBe("states nothing");
    expect(reading.cues[0].bars).toBeNull();
    expect(reading.cues[0].repeatCount).toBe(1);
    expect(reading.cues[0].unusableFields).toEqual([
      "kind", "bars", "repeatCount",
    ]);
    expect(reading.cues[1].mode).toBeNull();
    expect(reading.cues[1].tones).toEqual(["raspy"]);
    expect(reading.unusableFieldCounts).toContainEqual({
      field: "kind",
      count: 1,
    });
    expect(describeDelivery("").cueCount).toBe(0);
    expect(describeDelivery([]).label).toContain("No delivery cues");
  });

  it("the reading cap counts what it does not read", () => {
    const many = Array.from({ length: MAX_DELIVERY_CUES + 5 }, (_, i) => ({
      label: `Cue ${i}`,
      mode: "sung",
    }));
    const reading = describeDelivery(many);
    expect(reading.requestedCues).toBe(MAX_DELIVERY_CUES + 5);
    expect(reading.cueCount).toBe(MAX_DELIVERY_CUES);
    expect(reading.truncated).toBe(5);
  });
});

describe("shapes beyond the arch", () => {
  it("alternating modes, soft to full, layered close, personas", () => {
    const reading = describeDelivery([
      {
        mode: "spoken", volume: "soft", pace: "slow",
        layering: "solo", persona: "narrator",
      },
      {
        mode: "sung", volume: "medium", pace: "steady",
        layering: "call-and-response", persona: "choir lead",
      },
      {
        mode: "spoken", volume: "loud", pace: "brisk",
        layering: "group", persona: "narrator",
      },
      {
        mode: "sung", volume: "full-voice", pace: "fast",
        layering: "stacked", persona: "choir lead",
      },
    ]);
    const ids = reading.namedShapes.map((shape) => shape.id);
    expect(ids).toContain("alternating-modes");
    expect(ids).toContain("mode-switches-every-cue");
    expect(ids).toContain("volume-rises-throughout");
    expect(ids).toContain("soft-opening-full-close");
    expect(ids).toContain("pace-rises-throughout");
    expect(ids).toContain("solo-to-layered");
    expect(ids).toContain("call-and-response-present");
    expect(ids).toContain("persona-change");
    expect(reading.byPersona.groupCount).toBe(2);
  });

  it("volume and pace countermove; full opening, soft close", () => {
    const reading = describeDelivery([
      { mode: "shouted", volume: "very-loud", pace: "slow" },
      { mode: "rapped", volume: "medium", pace: "fast" },
      { mode: "whispered", volume: "soft", pace: "double-time" },
    ]);
    const ids = reading.namedShapes.map((shape) => shape.id);
    expect(ids).toContain("volume-falls-throughout");
    expect(ids).toContain("full-opening-soft-close");
    expect(ids).toContain("pace-rises-throughout");
    expect(ids).toContain("volume-pace-countermove");
  });

  it("one signature throughout; tone order does not split it", () => {
    const reading = describeDelivery([
      { mode: "rapped", tones: ["raspy", "breathy"] },
      { mode: "rapped", tones: ["breathy", "raspy"] },
    ]);
    expect(reading.signatures.distinct).toBe(1);
    expect(reading.signatures.longestRun).toBe(2);
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "one-mode-throughout",
      "one-signature-throughout",
    ]);
  });

  it("the multi-facet threshold is stated and set aside when unusable", () => {
    const twoFacetChange = [
      { mode: "rapped", volume: "soft" },
      { mode: "sung", volume: "loud" },
    ];
    expect(
      describeDelivery(twoFacetChange).namedShapes.map((s) => s.id),
    ).not.toContain("multi-facet-contrast");
    expect(
      describeDelivery(twoFacetChange, { multiFacetChangeAtLeast: 2 })
        .namedShapes.map((s) => s.id),
    ).toContain("multi-facet-contrast");
    const setAside = describeDelivery(twoFacetChange, {
      multiFacetChangeAtLeast: 9,
    });
    expect(
      setAside.assumptions.some((note) => note.includes("set aside")),
    ).toBe(true);
    expect(setAside.namedShapes.map((s) => s.id)).not.toContain(
      "multi-facet-contrast",
    );
  });
});

describe("voices, personas, marks, and verbatim words", () => {
  it("groups by voice and persona with their own mode sequences", () => {
    const reading = describeDelivery([
      { voice: "lead", persona: "kid", mode: "rapped" },
      { voice: "guest", persona: "elder", mode: "spoken" },
      { voice: "lead", persona: "kid", mode: "sung" },
      { voice: "lead", persona: "kid", mode: "sung" },
    ]);
    const lead = reading.byVoice.groups.find(
      (group) => group.name === "lead",
    );
    expect(lead?.cueCount).toBe(3);
    expect(lead?.firstCue).toBe(0);
    expect(lead?.lastCue).toBe(3);
    expect(lead?.dominantModes).toEqual(["sung"]);
    expect(lead?.modeSwitchesWithin).toBe(1);
    expect(lead?.comparableModeStepsWithin).toBe(2);
    expect(lead?.modeUses[0]).toEqual({
      value: "sung", count: 2, share: 0.6667, firstCue: 2, lastCue: 3,
    });
    expect(reading.byPersona.groupCount).toBe(2);
  });

  it("also-modes, effects, directions, and breath cues are counted", () => {
    const reading = describeDelivery([
      {
        mode: "rapped",
        alsoModes: ["hummed"],
        effects: ["delay", "plate"],
        direction: "like a confession",
        breathCues: ["audible breath"],
        emphasis: 2,
        adlibCount: 1,
      },
      {
        mode: "sung",
        alsoModes: ["hummed", "whispered"],
        effects: ["delay"],
        direction: "like a confession",
        breathCues: ["gasp"],
      },
    ]);
    expect(reading.alsoModeUses.uses[0]).toEqual({
      word: "hummed", count: 2, share: 0.6667, firstCue: 0, lastCue: 1,
    });
    expect(reading.effectUses.distinct).toBe(2);
    expect(reading.effectUses.total).toBe(3);
    expect(reading.directionUses.uses).toEqual([
      {
        word: "like a confession",
        count: 2, share: 1, firstCue: 0, lastCue: 1,
      },
    ]);
    expect(reading.marks.breathCueTotal).toBe(2);
    expect(reading.marks.emphasisTotal).toBe(2);
    expect(reading.marks.adlibTotal).toBe(1);
    // Effects and direction state a delivery even without a facet.
    const directionOnly = describeDelivery([
      { direction: "through a doorway" },
      { label: "Chorus" },
    ]);
    expect(directionOnly.statedCueCount).toBe(1);
    expect(directionOnly.signatures.stated).toBe(0);
  });
});

describe("lengths and repeats", () => {
  it("incomplete lengths report the known part and null shares", () => {
    const reading = describeDelivery([
      { mode: "rapped", bars: 8, durationSeconds: 20 },
      { label: "Chorus", bars: 8 },
      { mode: "sung", durationSeconds: 10 },
    ]);
    const bars = reading.lengths.find((entry) => entry.unit === "bars");
    expect(bars?.cuesStating).toBe(2);
    expect(bars?.knownLength).toBe(16);
    expect(bars?.complete).toBe(false);
    expect(bars?.totalLength).toBeNull();
    expect(bars?.statedDeliveryShare).toBeNull();
    const seconds = reading.lengths.find(
      (entry) => entry.unit === "seconds",
    );
    expect(seconds?.knownLength).toBe(30);
    expect(seconds?.complete).toBe(false);
  });

  it("repeats weight mode uses; expansion is explicit and capped", () => {
    const reading = describeDelivery([
      { label: "Verse", mode: "rapped", repeatCount: 2 },
      { label: "Chorus", mode: "sung", repeatCount: 4 },
      { label: "Outro", mode: "whispered" },
    ]);
    expect(reading.cueCount).toBe(3);
    expect(reading.expandedCueCount).toBe(7);
    expect(reading.repeatModeUses).toEqual([
      { mode: "sung", plays: 4, share: 0.5714 },
      { mode: "rapped", plays: 2, share: 0.2857 },
      { mode: "whispered", plays: 1, share: 0.1429 },
    ]);
    const expanded = expandDeliveryRepeats([
      { label: "Verse", mode: "rapped", repeatCount: 2 },
      { label: "Chorus", mode: "sung", repeatCount: 4 },
    ]);
    expect(expanded.cues).toHaveLength(6);
    expect(expanded.cues.map((cue) => cue.mode)).toEqual([
      "rapped", "rapped", "sung", "sung", "sung", "sung",
    ]);
    expect(expanded.cues[0].repeatCount).toBeUndefined();
    expect(expanded.truncated).toBe(false);

    const huge = expandDeliveryRepeats([
      { mode: "sung", repeatCount: MAX_EXPANDED_DELIVERY_CUES + 10 },
    ]);
    expect(huge.cues).toHaveLength(MAX_EXPANDED_DELIVERY_CUES);
    expect(huge.truncated).toBe(true);
    expect(huge.description).toContain("are listed");
  });
});

describe("transforms and comparison", () => {
  it("reverse keeps every stated field", () => {
    const reversed = reverseDelivery(ARCH);
    expect(reversed.cues.map((cue) => cue.label)).toEqual([
      "Outro", "Verse 2", "Chorus", "Verse 1", "Intro",
    ]);
    expect(reversed.cues[0].mode).toBe("whispered");
    expect(reversed.cues[0].tones).toEqual(["breathy"]);
    expect(reversed.cues[0].bars).toBe(4);
    const reread = describeDelivery(reversed.cues);
    expect(reread.facets.mode.uses).toEqual(
      describeDelivery(ARCH).facets.mode.uses.map((use) => ({
        ...use,
        firstCue: 4 - use.lastCue,
        lastCue: 4 - use.firstCue,
      })).sort((a, b) => b.count - a.count || a.firstCue - b.firstCue),
    );
  });

  it("projection keeps one facet and counts what it sets aside", () => {
    const projected = projectDeliveryFacet(
      [
        { label: "Verse", mode: "rapped", volume: "loud" },
        { mode: "sung", volume: "soft" },
        { volume: "medium" },
      ],
      "mode",
    );
    expect(projected.cues).toEqual([
      { label: "Verse", mode: "rapped" },
      { mode: "sung" },
    ]);
    expect(projected.unread).toHaveLength(1);
    expect(projected.unread[0].reason).toContain("states no mode");
    expect(projected.description).toContain("projected onto the mode facet");
  });

  it("comparison describes differences without preferring a side", () => {
    const comparison = compareDeliveries(
      "whispered, breathy; whispered, breathy",
      "whispered, breathy; sung, loud, raspy; sung, loud, raspy",
    );
    expect(comparison.cueCountDelta).toBe(1);
    expect(comparison.coverageDelta).toBe(0);
    expect(comparison.facetDeltas.mode).toContainEqual({
      value: "whispered",
      firstShare: 1,
      secondShare: 0.3333,
      delta: -0.6667,
    });
    expect(comparison.facetDeltas.mode).toContainEqual({
      value: "sung",
      firstShare: 0,
      secondShare: 0.6667,
      delta: 0.6667,
    });
    expect(comparison.facetSwitchDeltas.mode).toBe(1);
    expect(comparison.sharedSignatures).toEqual([
      "mode=whispered|tone=breathy",
    ]);
    expect(comparison.signatureOverlap).toBe(0.5);
    expect(comparison.sharedTones).toEqual(["breathy"]);
    expect(comparison.toneOverlap).toBe(0.5);
    expect(comparison.label).toContain("not graded");
    expect(errorLanguageIn(comparison.label)).toBeNull();
  });
});

describe("no grading anywhere in the reading", () => {
  it("labels and assumptions pass the error-language gate", () => {
    const reading = describeDelivery(ARCH);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const note of reading.assumptions) {
      expect(errorLanguageIn(note)).toBeNull();
    }
    for (const shape of NAMED_DELIVERY_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
  });

  it("no score/rank/grade/severity keys at any depth", () => {
    const forbidden = new Set(["score", "rank", "grade", "severity"]);
    const seen: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          if (forbidden.has(key)) seen.push(key);
          walk(entry);
        }
      }
    };
    walk(describeDelivery(ARCH));
    walk(compareDeliveries(ARCH, "whispered; sung"));
    expect(seen).toEqual([]);
  });
});
