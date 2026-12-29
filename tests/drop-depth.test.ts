// Drop-depth tests (wave 30, lane 6).
// Fixtures are hand-computed: a twelve-section song with three
// exact drops after builds (placement, spacing, written/played
// totals, wording, title, key/chords/voice, neighbors, shapes),
// a varied return with a stated repeat and key/voice change,
// build/breakdown/chorus/hook/custom as context only, position,
// repetition, intensity, layers, and cues never promoting a
// section, stated kinds winning over labels, parsing, unstated
// channels staying unstated, unread input, caps, expansion, and
// comparison. No grading: labels pass the error-language gate
// and readings carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_DROP_SECTIONS,
  MAX_DROP_WORDS_PER_SECTION,
  NAMED_DROP_SHAPES,
  compareDrops,
  describeDrop,
  expandDropRepeats,
  isBreakdownLabel,
  isBuildLabel,
  isChorusLabel,
  isDropLabel,
  isHookLabel,
  normalizeDropWords,
  parseDropDocument,
  parseDropKey,
  parseDropText,
  dropZoneOf,
  type DropSectionObject,
} from "../src/music/dropDepth";
import { errorLanguageIn } from "../src/engine/gates";

const DROP_TEXT = "hold the light hold the light\nhold the light";
const BUILD_TEXT = "hold the light is lifting";

const buildSection = (
  label: string,
  intensity: number,
): DropSectionObject => ({
  label, bars: 4, intensity, bpm: 128, key: "A minor",
  chords: ["Am", "G"], voice: "lead", role: "build-line",
  instruments: ["piano", "guitar", "drums"],
  text: BUILD_TEXT,
});

const dropSection = (
  label: string,
  intensity: number,
): DropSectionObject => ({
  label, bars: 8, intensity, bpm: 128, key: "A minor",
  chords: ["Am", "F", "C", "G"], voice: "group", role: "chant",
  instruments: ["piano", "guitar", "drums", "bass", "synth"],
  cues: ["bass", "sidechain"],
  text: DROP_TEXT,
});

const SONG: DropSectionObject[] = [
  {
    label: "Intro", bars: 4, intensity: 2, bpm: 128, key: "A minor",
    chords: ["Am", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are waking",
  },
  {
    label: "Verse 1", bars: 16, intensity: 4, bpm: 128, key: "A minor",
    chords: ["Am", "F", "C", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we walked the river road",
  },
  buildSection("Build", 6),
  dropSection("Drop", 9),
  {
    label: "Breakdown", bars: 8, intensity: 5, bpm: 128, key: "A minor",
    chords: ["Am", "F"], voice: "lead", instruments: ["piano", "guitar"],
    text: "city lights are breathing",
  },
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 128, key: "A minor",
    chords: ["Am", "F", "C", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we crossed the river road",
  },
  buildSection("Build", 6),
  dropSection("Drop", 9),
  {
    label: "Bridge", bars: 8, intensity: 7, bpm: 128, key: "A minor",
    chords: ["F", "G"], voice: "lead",
    instruments: ["piano", "guitar"],
    text: "let the dark teach us",
  },
  buildSection("Final Build", 7),
  dropSection("Final Drop", 10),
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 128, key: "A minor",
    chords: ["Am", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Hold the Light" };

const VARIED: DropSectionObject[] = [
  { label: "Verse 1", bars: 16, text: "we walked the river road" },
  { label: "Build", bars: 4, text: "hold the light is lifting" },
  {
    label: "Drop", bars: 4, key: "C major", chords: ["C", "G"],
    voice: "lead", intensity: 6,
    text: "we hold the light\nwe hold the light",
  },
  { label: "Verse 2", bars: 16, text: "we crossed the river road" },
  { label: "Build", bars: 4, text: "hold the light is lifting" },
  {
    label: "Drop 2", bars: 8, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 8, repeatCount: 2,
    text: "we hold the light tonight",
  },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the twelve-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeDrop(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(12);
    expect(reading.dropCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(12);
    expect(reading.expandedDropCount).toBe(3);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "build", "drop", "breakdown", "verse",
      "build", "drop", "bridge", "build", "drop", "outro",
    ]);
    expect(reading.context.buildCount).toBe(3);
    expect(reading.context.breakdownCount).toBe(1);
    expect(reading.context.chorusCount).toBe(0);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.dropLabels).toEqual(["Drop", "Final Drop"]);
    expect(reading.context.buildLabels).toEqual(["Build", "Final Build"]);
    const first = reading.placement.drops[0];
    expect(first.sectionIndex).toBe(3);
    expect(first.sectionsBefore).toBe(3);
    expect(first.sectionsAfter).toBe(8);
    expect(first.positionShare).toBe(0.2727); // 3/11
    expect(first.zone).toBe("opening-third");
    expect(first.previous?.label).toBe("Build");
    expect(first.next?.label).toBe("Breakdown");
    expect(first.previousIsBuild).toBe(true);
    expect(first.buildDropBreakdown).toBe(true);
    expect(first.sectionsSincePreviousBuild).toBe(0);
    expect(first.nearestBuildBefore).toEqual({
      sectionIndex: 2, label: "Build", sectionsBetween: 0,
    });
    expect(first.playedBarsBefore).toBe(24); // 4 + 16 + 4
    expect(reading.placement.drops[1].positionShare).toBe(0.6364); // 7/11
    expect(reading.placement.drops[1].zone).toBe("middle-third");
    expect(reading.placement.drops[2].positionShare).toBe(0.9091); // 10/11
    expect(reading.placement.drops[2].zone).toBe("closing-third");
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 1, "middle-third": 1, "closing-third": 1,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(3);
    expect(reading.placement.sectionsAfterLast).toBe(1);
    expect(reading.placement.dropShareOfSections).toBe(0.25);
    expect(reading.placement.afterBuildCount).toBe(3);
    expect(reading.placement.withoutEarlierBuildCount).toBe(0);
    expect(reading.label).toContain("position 4 of 12");
    expect(reading.label).toContain("between Build and Breakdown");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between returns", () => {
    const placement = describeDrop(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(2);
    expect(placement.gaps[0].sectionsBetween).toBe(3);
    expect(placement.gaps[0].kindsBetween).toEqual([
      "breakdown", "verse", "build",
    ]);
    expect(placement.gaps[0].playedBarsBetween).toBe(28); // 8 + 16 + 4
    expect(placement.gaps[0].buildsBetween).toBe(1);
    expect(placement.gaps[0].breakdownsBetween).toBe(1);
    expect(placement.gaps[1].kindsBetween).toEqual(["bridge", "build"]);
    expect(placement.gaps[1].playedBarsBetween).toBe(12); // 8 + 4
    expect(placement.meanGapSections).toBe(2.5);
    expect(placement.medianGapSections).toBe(2.5);
    expect(placement.minGapSections).toBe(2);
    expect(placement.maxGapSections).toBe(3);
    expect(placement.gapsEvenlySpaced).toBe(false);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
  });

  it("written totals and shares; played equals written, no repeats", () => {
    const length = describeDrop(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.dropComplete).toBe(true);
    expect(bars.total).toBe(92);
    expect(bars.dropTotal).toBe(24);
    expect(bars.playedTotal).toBe(92);
    expect(bars.playedDropTotal).toBe(24);
    expect(bars.dropShareOfTotal).toBe(0.2609); // 24/92
    expect(bars.meanDrop).toBe(8);
    expect(bars.medianDrop).toBe(8);
    expect(bars.dropVsMeanBuild).toBe(2); // 8 against 4
    expect(bars.dropVsMeanBreakdown).toBe(1); // 8 against 8
    expect(bars.dropVsMeanVerse).toBe(0.5); // 8 against 16
    expect(bars.dropVsMeanChorus).toBeNull(); // no chorus stated
    expect(bars.dropValues).toEqual([8, 8, 8]);
    expect(length.measures.words.total).toBe(69);
    expect(length.measures.words.dropTotal).toBe(27);
    expect(length.measures.lines.total).toBe(15);
    expect(length.measures.lines.dropTotal).toBe(6);
    expect(length.eightBarCount).toBe(3);
    expect(length.barLengthUses).toEqual([{ bars: 8, count: 3 }]);
    expect(length.playedBarsBeforeFirstDrop).toBe(24);
    expect(length.playedBarsPreviousBuildThroughFirstDrop).toBe(12);
    // 8 bars x 4 beats at 128 bpm = 15 seconds, labeled derived.
    expect(length.dropSeconds).toHaveLength(3);
    expect(length.dropSeconds[0]).toEqual({
      dropOrdinal: 0, sectionIndex: 3, seconds: 15,
      source: "bars-at-stated-tempo",
    });
  });

  it("wording echo, build sharing, repeated phrases, and the title", () => {
    const wording = describeDrop(SONG, OPTIONS).wording;
    expect(wording.dropsWithWording).toBe(3);
    expect(wording.dropsWithoutStatedWording).toBe(0);
    expect(wording.totalDropWords).toBe(27);
    expect(wording.distinctDropWords).toBe(3);
    expect(wording.echoedWordCount).toBe(3); // hold, the, light
    expect(wording.dropOnlyWordCount).toBe(0);
    expect(wording.echoedWordShare).toBe(1);
    expect(wording.echoedTokenShare).toBe(1);
    expect(wording.buildSharedWordCount).toBe(3);
    expect(wording.chorusSharedWordCount).toBeNull(); // no chorus wording
    expect(wording.repeatedWordCount).toBe(3);
    expect(wording.mostRepeatedWord).toEqual({ word: "hold", count: 9 });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the light", words: 3, count: 9,
    });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the", words: 2, count: 9,
    });
    const detail = wording.perDrop[0];
    expect(detail.words).toBe(9);
    expect(detail.lines).toBe(2);
    expect(detail.wordsPerLine).toBe(4.5);
    expect(detail.openingLine).toBe("hold the light hold the light");
    expect(detail.closingLine).toBe("hold the light");
    expect(detail.buildSharedDistinctWords).toBe(3);
    expect(detail.chorusSharedDistinctWords).toBeNull();
    expect(wording.perDrop[1].exactEchoCount).toBe(1);
    expect(wording.perDrop[2].exactEchoCount).toBe(2);
    const title = wording.title;
    expect(title.titleWords).toEqual(["hold", "the", "light"]);
    expect(title.titleWordsInDrops).toBe(3);
    expect(title.titleWordShareInDrops).toBe(1);
    expect(title.titlePhraseInDrop).toBe(true);
    expect(title.dropsWithTitlePhrase).toBe(3);
  });

  it("key, chords, intensity, layers, voice, instruments, cues", () => {
    const reading = describeDrop(SONG, OPTIONS);
    const harmony = reading.harmony;
    expect(harmony.dropsStatingKey).toBe(3);
    expect(harmony.perDropKey[0].stated).toBe("A minor");
    expect(harmony.perDropKey[0].relationToPrevious).toBe("same-as-written");
    expect(harmony.perDropKey[0].relationToPreviousBuild).toBe(
      "same-as-written",
    );
    expect(harmony.perDropKey[2].relationToFirstDrop).toBe("same-as-written");
    expect(harmony.returnsDifferentTonicFromFirst).toBe(0);
    expect(harmony.distinctDropChords).toBe(4); // Am, F, C, G
    expect(harmony.perDropChords[0].chords).toEqual(["Am", "F", "C", "G"]);
    expect(harmony.perDropChords[0].sharedSymbols).toEqual([
      "Am", "F", "C", "G",
    ]);
    expect(harmony.perDropChords[0].dropOnlySymbols).toEqual([]);
    expect(harmony.perDropChords[0].sequenceRelationToPreviousBuild).toBe(
      "shared-chords",
    );
    const contrast = reading.contrast;
    expect(contrast.intensity.dropMean).toBe(9.3333); // (9+9+10)/3
    expect(contrast.intensity.buildMean).toBe(6.3333); // (6+6+7)/3
    expect(contrast.intensity.perDrop[0].deltaFromPrevious).toBe(3);
    expect(contrast.intensity.perDrop[0].directionFromPrevious).toBe(
      "rising",
    );
    expect(contrast.intensity.perDrop[0].deltaFromPreviousBuild).toBe(3);
    expect(contrast.intensity.perDrop[0].deltaToNext).toBe(-4); // 5-9
    expect(contrast.layers.dropMean).toBe(5);
    expect(contrast.layers.buildMean).toBe(3);
    expect(contrast.layers.perDrop[0].deltaFromPreviousBuild).toBe(2);
    expect(contrast.voice.distinctDropValues).toEqual(["group"]);
    expect(contrast.voice.perDrop[0].relationToPrevious).toBe("different");
    expect(contrast.role.distinctDropValues).toEqual(["chant"]);
    expect(contrast.role.dropsWithDropOnlyValue).toBe(3);
    expect(contrast.instruments.distinctDropNames).toBe(5);
    expect(contrast.instruments.perDrop[0].enteringFromPrevious).toEqual([
      "bass", "synth",
    ]);
    expect(contrast.instruments.perDrop[0].leavingFromPrevious).toEqual([]);
    expect(contrast.cues.nameUses).toEqual([
      { name: "bass", count: 3 },
      { name: "sidechain", count: 3 },
    ]);
  });

  it("neighbors, exact returns, and shapes", () => {
    const reading = describeDrop(SONG, OPTIONS);
    const neighbors = reading.neighbors;
    expect(neighbors.dropsAfterBuild).toBe(3);
    expect(neighbors.dropsBeforeBreakdown).toBe(1);
    expect(neighbors.dropsBeforeOutro).toBe(1);
    expect(neighbors.buildDropBreakdownArrivals).toBe(1);
    expect(neighbors.buildDropOutroArrivals).toBe(1);
    expect(neighbors.buildDropVerseArrivals).toBe(0);
    expect(neighbors.buildsFollowedByDrop).toBe(3);
    expect(neighbors.breakdownsFollowedByDrop).toBe(0);
    expect(neighbors.previousKindUses.map((u) => u.kind)).toEqual(["build"]);
    expect(neighbors.nextKindUses.map((u) => u.kind)).toEqual([
      "breakdown", "bridge", "outro",
    ]);
    const returns = reading.returns;
    expect(returns.exactReturns).toBe(2);
    expect(returns.variedReturns).toBe(0);
    expect(returns.allReturnsExact).toBe(true);
    expect(returns.allReturnsNormalizedEqual).toBe(true);
    expect(returns.distinctExactTexts).toBe(1);
    expect(returns.sameBarsAsFirstCount).toBe(2);
    expect(returns.returns[0].vsFirst).toBeNull();
    expect(returns.returns[1].vsFirst?.wordingRelation).toBe("exact");
    expect(returns.returns[1].vsFirst?.wordEditDistance).toBe(0);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("multiple-drops");
    expect(shapeIds).toContain("exact-returns");
    expect(shapeIds).toContain("build-drop-breakdown");
    expect(shapeIds).toContain("build-drop-outro");
    expect(shapeIds).toContain("every-drop-after-build");
    expect(shapeIds).toContain("every-build-followed-by-drop");
    expect(shapeIds).toContain("breakdown-beside-drop");
    expect(shapeIds).toContain("title-phrase-in-drop");
    expect(shapeIds).toContain("eight-bar-drop");
    expect(shapeIds).toContain("intensity-rises-from-build");
    expect(shapeIds).toContain("layers-rise-from-build");
    expect(shapeIds).not.toContain("drop-opens-song");
    expect(shapeIds).not.toContain("varied-return");
    expect(shapeIds).not.toContain("drop-without-earlier-build");
    expect(shapeIds).not.toContain("evenly-spaced-returns");
    expect(shapeIds).not.toContain("chorus-beside-drop");
  });
});

describe("a varied return with a stated repeat", () => {
  it("variation against the first drop, as written", () => {
    const reading = describeDrop(VARIED);
    expect(reading.dropCount).toBe(2);
    expect(reading.expandedDropCount).toBe(3); // 1 + x2
    expect(reading.expandedSectionCount).toBe(8);
    const vsFirst = reading.returns.returns[1].vsFirst;
    expect(vsFirst?.wordingRelation).toBe("shared-words");
    expect(vsFirst?.sharedDistinctWords).toBe(4); // we, hold, the, light
    expect(vsFirst?.addedDistinctWords).toEqual(["tonight"]);
    expect(vsFirst?.droppedDistinctWords).toEqual([]);
    expect(vsFirst?.wordEditDistance).toBe(4);
    expect(vsFirst?.commonOpeningWords).toBe(4);
    expect(vsFirst?.commonClosingWords).toBe(0);
    expect(vsFirst?.barsDifference).toBe(4); // 8 - 4
    expect(vsFirst?.repeatCountDifference).toBe(1);
    expect(vsFirst?.keyRelation).toBe("different-tonic");
    expect(vsFirst?.tonicShiftFromReference).toBe(2); // C up to D
    expect(vsFirst?.chordSequenceRelation).toBe("no-shared-chords");
    expect(vsFirst?.sharedChordCount).toBe(0);
    expect(vsFirst?.newChordCount).toBe(2);
    expect(vsFirst?.voiceRelation).toBe("different");
    expect(vsFirst?.intensityDifference).toBe(2);
    expect(reading.returns.variedReturns).toBe(1);
    expect(reading.returns.allReturnsExact).toBe(false);
    expect(reading.returns.longerThanFirstCount).toBe(1);
    expect(reading.returns.distinctExactTexts).toBe(2);
    expect(reading.drops[1].variant).toBe(2);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("varied-return");
    expect(shapeIds).toContain("final-drop-longer");
    expect(shapeIds).toContain("drop-stated-repeat");
    expect(shapeIds).toContain("key-change-return");
    expect(shapeIds).toContain("voice-change-return");
    expect(shapeIds).toContain("four-bar-drop");
    expect(shapeIds).toContain("eight-bar-drop");
  });

  it("written and played totals stay separate", () => {
    const bars = describeDrop(VARIED).length.measures.bars;
    expect(bars.total).toBe(56); // 16+4+4+16+4+8+4
    expect(bars.dropTotal).toBe(12); // 4+8 written
    expect(bars.playedTotal).toBe(64); // final drop played twice
    expect(bars.playedDropTotal).toBe(20); // 4 + 16
    expect(bars.dropShareOfTotal).toBe(0.2143); // 12/56
    expect(bars.playedDropShareOfTotal).toBe(0.3125); // 20/64
    const placement = describeDrop(VARIED).placement;
    expect(placement.dropShareOfSections).toBe(0.2857); // 2/7
    expect(placement.playedDropShare).toBe(0.375); // 3/8
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].playedBarsBetween).toBe(20); // 16 + 4
    expect(placement.gapsEvenlySpaced).toBe(true);
    // One gap only: the evenly-spaced shape needs at least two.
    expect(describeDrop(VARIED).shapes.map((s) => s.id)).not.toContain(
      "evenly-spaced-returns",
    );
  });

  it("a normalized-equal return differs only as written", () => {
    const reading = describeDrop([
      { label: "Build", text: "hold the light" },
      { label: "Drop", text: "Hold the light!" },
      { label: "Verse", text: "we walked" },
      { label: "Build", text: "hold the light" },
      { label: "Drop", text: "hold  the light" },
    ]);
    const vsFirst = reading.returns.returns[1].vsFirst;
    expect(vsFirst?.wordingRelation).toBe("normalized-equal");
    expect(vsFirst?.wordEditDistance).toBe(0);
    expect(reading.returns.normalizedEqualReturns).toBe(1);
    expect(reading.returns.allReturnsExact).toBe(false);
    expect(reading.returns.allReturnsNormalizedEqual).toBe(true);
    expect(reading.returns.distinctExactTexts).toBe(2);
    expect(reading.returns.distinctNormalizedTexts).toBe(1);
  });
});

describe("only labeled drops count", () => {
  it("position, repetition, intensity, layers, and cues never promote", () => {
    const loud = {
      bars: 8, intensity: 10, layers: 12,
      instruments: ["bass", "synth", "drums"],
      cues: ["bass", "sidechain"],
      text: "hold the light",
    };
    const reading = describeDrop([
      { label: "Build", bars: 4, intensity: 6, text: "hold the light" },
      { label: "Chorus", ...loud },
      { label: "Build", bars: 4, intensity: 6, text: "hold the light" },
      { label: "Breakdown", ...loud },
      { label: "Build", bars: 4, intensity: 6, text: "hold the light" },
      { label: "Hook", ...loud },
      { label: "Main Drop", ...loud },
      { ...loud },
    ]);
    expect(reading.dropCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "build", "chorus", "build", "breakdown", "build", "hook",
      "custom", "unlabeled",
    ]);
    expect(reading.placement.drops).toEqual([]);
    expect(reading.placement.firstPositionShare).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-drop"]);
    expect(reading.label).toContain("nothing was promoted");
  });

  it("build, breakdown, and chorus are context only", () => {
    const reading = describeDrop([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Chorus", bars: 8 },
      { label: "Breakdown", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Outro", bars: 4 },
    ]);
    expect(reading.dropCount).toBe(0);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.context.breakdownCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.context.postChorusCount).toBe(1);
    expect(reading.length.measures.bars.dropTotal).toBeNull();
    expect(reading.length.measures.bars.knownDropTotal).toBe(0);
  });

  it("breakdown and chorus beside a drop keep their own kinds", () => {
    const reading = describeDrop([
      "Verse:16", "Build:4", "Drop:8", "Breakdown:8", "Verse:16",
      "Chorus:8", "Drop:8",
    ]);
    expect(reading.dropCount).toBe(2);
    expect(reading.context.breakdownCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.placement.gaps[0].kindsBetween).toEqual([
      "breakdown", "verse", "chorus",
    ]);
    expect(reading.placement.drops[1].previousIsBuild).toBe(false);
    expect(reading.placement.drops[1].previousIsChorus).toBe(true);
    expect(reading.placement.drops[1].sectionsSincePreviousBuild).toBe(4);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("breakdown-beside-drop");
    expect(shapeIds).toContain("chorus-beside-drop");
    expect(shapeIds).not.toContain("every-drop-after-build");
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describeDrop([
      { label: "Breakdown", kind: "drop", bars: 8 },
      { label: "Drop", kind: "chorus", bars: 8 },
      { label: "Main Drop", kind: "drop", bars: 8 },
    ]);
    expect(reading.dropCount).toBe(2);
    expect(reading.drops.map((s) => s.label)).toEqual([
      "Breakdown", "Main Drop",
    ]);
    expect(reading.drops[0].breakdownLabel).toBe(true);
    expect(reading.drops[0].dropLabel).toBe(false);
    expect(reading.drops[0].kindSource).toBe("stated");
    expect(reading.sections[1].isDrop).toBe(false);
    expect(reading.sections[1].kind).toBe("chorus");
    expect(reading.sections[1].dropLabel).toBe(true);
    expect(reading.length.measures.bars.dropTotal).toBe(16);
  });

  it("label spellings are kept verbatim and share the kind", () => {
    expect(isDropLabel("Drop")).toBe(true);
    expect(isDropLabel("Final Drop")).toBe(true);
    expect(isDropLabel("Double Drop")).toBe(true);
    expect(isDropLabel("Drop 2")).toBe(true);
    expect(isDropLabel("Main Drop")).toBe(false);
    expect(isDropLabel("Second Drop")).toBe(false);
    expect(isDropLabel("Build")).toBe(false);
    expect(isDropLabel("Breakdown")).toBe(false);
    expect(isDropLabel("Chorus")).toBe(false);
    expect(isBuildLabel("Build-Up")).toBe(true);
    expect(isBuildLabel("Riser")).toBe(true);
    expect(isBreakdownLabel("Break")).toBe(true);
    expect(isChorusLabel("Chorus")).toBe(true);
    expect(isHookLabel("Hook")).toBe(true);
    const reading = describeDrop([
      "Build:4", "Drop:8", "Verse:16", "Build:4", "Final Drop:8",
    ]);
    expect(reading.drops.map((s) => s.label)).toEqual([
      "Drop", "Final Drop",
    ]);
    expect(reading.context.dropLabels).toEqual(["Drop", "Final Drop"]);
    const numbered = describeDrop(["Drop 2:8"]);
    expect(numbered.drops[0].variant).toBe(2);
    expect(numbered.drops[0].label).toBe("Drop 2");
    // A "Double Drop" label is one written section, one play,
    // until a repeat count states otherwise.
    const doubled = describeDrop(["Double Drop:8"]);
    expect(doubled.dropCount).toBe(1);
    expect(doubled.expandedDropCount).toBe(1);
    expect(doubled.drops[0].repeatCount).toBe(1);
  });

  it("a drop without an earlier build is named as written", () => {
    const reading = describeDrop([
      "Verse:16", "Drop:8", "Build:4", "Drop:8",
    ]);
    expect(reading.placement.withoutEarlierBuildCount).toBe(1);
    expect(reading.placement.drops[0].nearestBuildBefore).toBeNull();
    expect(reading.placement.drops[0].sectionsSincePreviousBuild).toBeNull();
    expect(reading.placement.drops[0].nearestBuildAfter).toEqual({
      sectionIndex: 2, label: "Build", sectionsBetween: 0,
    });
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("drop-without-earlier-build");
    expect(shapeIds).not.toContain("every-drop-after-build");
    // The one build written is followed by a drop.
    expect(shapeIds).toContain("every-build-followed-by-drop");
  });

  it("a drop quieter than its build is described, not renamed", () => {
    const reading = describeDrop([
      { label: "Build", bars: 4, intensity: 9, layers: 8 },
      { label: "Drop", bars: 8, intensity: 4, layers: 2 },
    ]);
    expect(reading.dropCount).toBe(1);
    expect(reading.contrast.intensity.perDrop[0].deltaFromPreviousBuild)
      .toBe(-5);
    expect(reading.contrast.intensity.perDrop[0].directionFromPreviousBuild)
      .toBe("falling");
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).not.toContain("intensity-rises-from-build");
    expect(shapeIds).not.toContain("layers-rise-from-build");
    expect(shapeIds).toContain("every-drop-after-build");
  });
});

describe("placement shapes", () => {
  it("a drop opening and closing, with runs", () => {
    const reading = describeDrop([
      "Drop:8", "Drop:8", "Verse:16", "Drop:8", "Drop:8",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.drops[0].opensSong).toBe(true);
    expect(reading.placement.drops[3].closesSong).toBe(true);
    expect(reading.placement.drops[1].runLength).toBe(2);
    expect(reading.placement.drops[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("drop-opens-song");
    expect(shapeIds).toContain("drop-closes-song");
    expect(shapeIds).toContain("opening-drop-run");
    expect(shapeIds).toContain("closing-drop-run");
    expect(shapeIds).toContain("consecutive-drops");
  });

  it("a single drop as the only section", () => {
    const reading = describeDrop([{ label: "Drop", bars: 8 }]);
    expect(reading.dropCount).toBe(1);
    expect(reading.placement.drops[0].positionShare).toBeNull();
    expect(reading.placement.drops[0].zone).toBeNull();
    expect(reading.placement.gaps).toEqual([]);
    expect(reading.placement.meanGapSections).toBeNull();
    expect(reading.placement.gapsEvenlySpaced).toBeNull();
    expect(reading.returns.allReturnsExact).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain("drop-only-section");
    expect(reading.shapes.map((s) => s.id)).toContain("single-drop");
  });

  it("empty input", () => {
    const reading = describeDrop([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.dropCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
    expect(dropZoneOf(0)).toBe("opening-third");
    expect(dropZoneOf(0.5)).toBe("middle-third");
    expect(dropZoneOf(1)).toBe("closing-third");
  });

  it("gap lengths expand stated repeats between drops", () => {
    const reading = describeDrop([
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8 },
      { label: "Verse", bars: 16, repeatCount: 2 },
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8 },
    ]);
    const gap = reading.placement.gaps[0];
    expect(gap.sectionsBetween).toBe(2);
    expect(gap.playedSectionsBetween).toBe(3);
    expect(gap.playedBarsBetween).toBe(36); // 16x2 + 4
    expect(reading.placement.drops[1].playedBarsBefore).toBe(48);
    expect(reading.placement.drops[1].playedSectionsBefore).toBe(5);
  });

  it("evenly spaced returns need two equal gaps", () => {
    const reading = describeDrop([
      "Build:4", "Drop:8", "Verse:16", "Build:4", "Drop:8",
      "Verse:16", "Build:4", "Drop:8", "Outro:4",
    ]);
    expect(reading.placement.gaps.map((g) => g.sectionsBetween)).toEqual([
      2, 2,
    ]);
    expect(reading.placement.gapsEvenlySpaced).toBe(true);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "evenly-spaced-returns",
    );
  });
});

describe("parsing", () => {
  it("structure text", () => {
    const parsed = parseDropText("Verse:16, Build:4, Drop:8 x2");
    expect(parsed).toEqual([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8, repeatCount: 2 },
    ]);
    const reading = describeDrop(
      "Intro, Verse, Build, Drop, Breakdown, Verse, Build, Drop",
    );
    expect(reading.dropCount).toBe(2);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "build", "drop", "breakdown", "verse",
      "build", "drop",
    ]);
  });

  it("a lyric document keeps breakdown and chorus distinct", () => {
    const document = [
      "city lights are waking",
      "",
      "[Verse 1]",
      "we walked the river road",
      "",
      "[Build]",
      "hold the light is lifting",
      "",
      "[Drop]",
      "hold the light hold the light",
      "",
      "BREAKDOWN:",
      "city lights are breathing",
      "",
      "[Final Drop (8 bars)]",
      "hold the light hold the light",
    ].join("\n");
    const parsed = parseDropDocument(document);
    expect(parsed.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Build", "Drop", "BREAKDOWN",
      "Final Drop",
    ]);
    const reading = describeDrop(parsed);
    expect(reading.dropCount).toBe(2);
    expect(reading.context.breakdownCount).toBe(1);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.drops[1].bars).toBe(8);
    expect(reading.returns.exactReturns).toBe(1);
    expect(normalizeDropWords("Hold, the LIGHT!")).toEqual([
      "hold", "the", "light",
    ]);
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lengths report the known part only", () => {
    const reading = describeDrop([
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8 },
      { label: "Verse" },
      { label: "Build", bars: 4 },
      { label: "Drop" },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.dropComplete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.dropTotal).toBeNull();
    expect(bars.playedDropTotal).toBeNull();
    expect(bars.knownTotal).toBe(16);
    expect(bars.knownDropTotal).toBe(8);
    expect(bars.dropShareOfKnown).toBe(0.5);
    expect(bars.dropShareOfTotal).toBeNull();
    expect(bars.statedDrops).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
    expect(reading.returns.returns[1].vsFirst?.barsDifference).toBeNull();
  });

  it("seconds routes: stated, beats, bars, and none", () => {
    const reading = describeDrop(
      [
        { label: "Drop", durationSeconds: 15 },
        { label: "Verse" },
        { label: "Drop", beats: 32, bpm: 128 },
        { label: "Verse" },
        { label: "Drop", bars: 8 },
        { label: "Verse" },
        { label: "Drop", bars: 8, bpm: 128 },
      ],
      { beatsPerBar: 4 },
    );
    expect(reading.length.dropSeconds).toEqual([
      { dropOrdinal: 0, sectionIndex: 0, seconds: 15, source: "stated" },
      {
        dropOrdinal: 1, sectionIndex: 2, seconds: 15,
        source: "beats-at-stated-tempo",
      },
      {
        dropOrdinal: 3, sectionIndex: 6, seconds: 15,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("no non-drop wording: echo is unstated, not zero", () => {
    const reading = describeDrop([
      { label: "Drop", text: "hold the light" },
      { label: "Drop", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.dropOnlyWordCount).toBeNull();
    expect(reading.wording.buildSharedWordCount).toBeNull();
    expect(reading.wording.chorusSharedWordCount).toBeNull();
    expect(reading.wording.echoedWords).toEqual([]);
    expect(reading.wording.perDrop[0].echoedDistinctWords).toBeNull();
    expect(
      reading.assumptions.some((a) => a.includes("No non-drop")),
    ).toBe(true);
  });

  it("no build wording: build sharing is unstated beside echo", () => {
    const reading = describeDrop([
      { label: "Verse", text: "we hold the road" },
      { label: "Drop", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBe(2); // hold, the
    expect(reading.wording.buildSharedWordCount).toBeNull();
    expect(reading.wording.perDrop[0].buildSharedDistinctWords).toBeNull();
  });

  it("a drop with no stated wording is described that way", () => {
    const reading = describeDrop([
      { label: "Build", text: "hold the light" },
      { label: "Drop", bars: 8 },
    ]);
    expect(reading.wording.dropsWithoutStatedWording).toBe(1);
    expect(reading.wording.perDrop[0].words).toBe(0);
    expect(reading.wording.perDrop[0].openingLine).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "drop-without-stated-wording",
    );
    expect(reading.label).not.toContain("instrumental");
  });

  it("key spellings, enharmonic relations, and a bare tonic", () => {
    expect(parseDropKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parseDropKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parseDropKey("A")?.mode).toBeNull();
    expect(parseDropKey("not a key")).toBeNull();
    const reading = describeDrop([
      { label: "Build", key: "Eb major" },
      { label: "Drop", key: "Eb major", chords: ["Eb", "Bb"] },
      { label: "Verse", key: "Eb major" },
      { label: "Build", key: "D# major" },
      { label: "Drop", key: "D# major", chords: ["D#", "A#"] },
    ]);
    const detail = reading.harmony.perDropKey[1];
    expect(detail.relationToFirstDrop).toBe("enharmonic-tonic");
    expect(detail.tonicShiftFromFirstDrop).toBe(0);
    expect(detail.relationToPreviousBuild).toBe("same-as-written");
    expect(reading.returns.returns[1].vsFirst?.chordSequenceRelation).toBe(
      "same-identities",
    );
    expect(reading.harmony.returnsDifferentTonicFromFirst).toBe(0);
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describeDrop(
      [
        { label: "Build", bars: 4, startBar: 21 },
        {
          label: "Drop", bars: 8, startBar: 25, startBeat: 96,
          startSeconds: 45,
        },
      ],
      { songBars: 64, songBeats: 256, songDurationSeconds: 120 },
    );
    const placement = reading.placement.drops[0];
    expect(placement.startShareOfSongBars).toBe(0.375); // (25-1)/64
    expect(placement.startShareOfSongBeats).toBe(0.375);
    expect(placement.startShareOfSongSeconds).toBe(0.375);
    const unstated = describeDrop([{ label: "Drop", startBar: 25 }]);
    expect(unstated.placement.drops[0].startShareOfSongBars).toBeNull();
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describeDrop(SONG, {
      ...OPTIONS,
      phraseWordLengths: [1, 2, 9],
    });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(
      reading.assumptions.some((a) => a.includes("outside 2–8")),
    ).toBe(true);
  });

  it("no stated title leaves the title reading unstated", () => {
    const title = describeDrop(SONG).wording.title;
    expect(title.title).toBeNull();
    expect(title.titleWords).toEqual([]);
    expect(title.titleWordsInDrops).toBeNull();
    expect(title.titlePhraseInDrop).toBeNull();
    expect(title.dropsWithTitlePhrase).toBeNull();
  });

  it("drop material stated earlier outside a drop", () => {
    const reading = describeDrop([
      { label: "Verse", text: "hold the light", chords: ["Am", "F"] },
      { label: "Build", text: "we are coming home" },
      { label: "Drop", text: "hold the light", chords: ["Am", "F"] },
    ]);
    const echo = reading.materialEchoes[0];
    expect(echo.exactWordingEchoCount).toBe(1);
    expect(echo.exactWordingEchoes[0].label).toBe("Verse");
    expect(echo.chordSequenceEchoCount).toBe(1);
    // The verse carrying the material stays a verse.
    expect(reading.dropCount).toBe(1);
    expect(reading.context.verseCount).toBe(1);
  });

  it("a stated layer count beside named instruments is noted", () => {
    const reading = describeDrop([
      {
        label: "Drop", bars: 8, layers: 9,
        instruments: ["bass", "synth", "drums"],
      },
    ]);
    expect(reading.drops[0].layerCount).toBe(3);
    expect(reading.drops[0].layerCountSource).toBe("instruments");
    expect(
      reading.assumptions.some((a) => a.includes("layer count")),
    ).toBe(true);
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describeDrop([
      "Drop:8",
      42,
      "",
      {},
      { text: "hold the light" },
    ]);
    expect(reading.sectionCount).toBe(2);
    expect(reading.dropCount).toBe(1);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].given).toBe("42");
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.sections[1].kind).toBe("unlabeled");
    expect(reading.sections[1].isDrop).toBe(false);
  });

  it("unusable stated values read as unstated and are named", () => {
    const reading = describeDrop([
      { label: "Drop", bars: -8, repeatCount: 0, key: "banana" },
    ]);
    expect(reading.drops[0].bars).toBeNull();
    expect(reading.drops[0].repeatCount).toBe(1);
    expect(reading.drops[0].key).toBe("banana");
    expect(reading.drops[0].parsedKey).toBeNull();
    expect(reading.assumptions.length).toBeGreaterThan(0);
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_DROP_SECTIONS + 5 },
      () => "Drop:8",
    );
    const reading = describeDrop(many);
    expect(reading.requestedSections).toBe(MAX_DROP_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_DROP_SECTIONS);
    const longText = Array.from(
      { length: MAX_DROP_WORDS_PER_SECTION + 10 },
      () => "light",
    ).join(" ");
    const wordy = describeDrop([{ label: "Drop", text: longText }]);
    expect(wordy.drops[0].words).toHaveLength(MAX_DROP_WORDS_PER_SECTION);
    expect(wordy.drops[0].statedWordCount).toBe(
      MAX_DROP_WORDS_PER_SECTION + 10,
    );
    expect(wordy.drops[0].wordsTruncated).toBe(true);
  });
});

describe("expansion and comparison", () => {
  it("expandDropRepeats lists played sections, kinds unchanged", () => {
    const expanded = expandDropRepeats([
      { label: "Build", bars: 4, repeatCount: 2 },
      { label: "Drop", bars: 8, repeatCount: 2 },
      { label: "Outro", bars: 4 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Build", "Build", "Drop", "Drop", "Outro",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("5 played sections");
    expect(expanded.description).toContain("2 of them drop plays");
    // The repeated build is still not a drop after expansion.
    const reread = describeDrop(expanded.sections);
    expect(reread.dropCount).toBe(2);
    expect(reread.context.buildCount).toBe(2);
  });

  it("compareDrops across the two fixtures", () => {
    const comparison = compareDrops(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([12, 7]);
    expect(comparison.dropCounts).toEqual([3, 2]);
    expect(comparison.sameDropCount).toBe(false);
    expect(comparison.expandedDropCounts).toEqual([3, 3]);
    expect(comparison.firstDropPositionShares.first).toBe(0.2727);
    expect(comparison.firstDropPositionShares.second).toBe(0.3333);
    expect(comparison.firstDropPositionShares.difference).toBe(0.0606);
    expect(comparison.knownDropBars).toEqual({
      first: 24, second: 12, difference: -12,
    });
    expect(comparison.knownPlayedDropBars).toEqual({
      first: 24, second: 20, difference: -4,
    });
    expect(comparison.dropsAfterBuild).toEqual([3, 2]);
    expect(comparison.exactReturns).toEqual([2, 0]);
    expect(comparison.variedReturns).toEqual([0, 1]);
    expect(comparison.previousKindBeforeFirstDrop).toEqual([
      "build", "build",
    ]);
    expect(comparison.nextKindAfterFirstDrop).toEqual([
      "breakdown", "verse",
    ]);
    expect(comparison.shapesOnlyFirst).toContain("exact-returns");
    expect(comparison.shapesOnlySecond).toContain("varied-return");
    expect(comparison.label).toContain("not graded");
  });

  it("shared drop-only words across two songs", () => {
    const comparison = compareDrops(
      [
        { label: "Verse", text: "we walked" },
        { label: "Drop", text: "hold the light" },
      ],
      [
        { label: "Verse", text: "we crossed" },
        { label: "Drop", text: "hold the fire" },
      ],
    );
    expect(comparison.sharedDropOnlyWords).toEqual(["hold", "the"]);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describeDrop(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_DROP_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_DROP_SHAPES.map((shape) => shape.id);
    expect(new Set(ids).size).toBe(ids.length);
    const forbidden = new Set(["score", "rank", "grade", "severity"]);
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          expect(forbidden.has(key)).toBe(false);
          walk(entry);
        }
      }
    };
    walk(reading);
  });

  it("the reading is deterministic and does not mutate its input", () => {
    const snapshot = JSON.stringify(SONG);
    expect(describeDrop(SONG, OPTIONS)).toEqual(describeDrop(SONG, OPTIONS));
    expect(describeDrop(VARIED)).toEqual(describeDrop(VARIED));
    expect(JSON.stringify(SONG)).toBe(snapshot);
  });
});
