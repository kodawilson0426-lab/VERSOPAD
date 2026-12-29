// Breakdown-depth tests.
// Fixtures are hand-computed: a twelve-section song with three
// exact breakdowns (after drops and a chorus, before builds and a
// verse; placement, spacing, written/played totals, wording,
// title, key/chords/voice, neighbors, shapes), a varied return
// with a stated repeat and key/voice change, drop/build/chorus/
// hook/custom as context only, position, quietness, sparse
// layers, repetition, and cues never promoting a section, stated
// kinds winning over labels, parsing, unstated channels staying
// unstated, unread input, caps, expansion, and comparison. No
// grading: labels pass the error-language gate and readings carry
// no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_BREAKDOWN_SECTIONS,
  MAX_BREAKDOWN_WORDS_PER_SECTION,
  NAMED_BREAKDOWN_SHAPES,
  breakdownZoneOf,
  compareBreakdowns,
  describeBreakdown,
  expandBreakdownRepeats,
  isBreakdownLabel,
  isBuildLabel,
  isChorusLabel,
  isDropLabel,
  isHookLabel,
  normalizeBreakdownWords,
  parseBreakdownDocument,
  parseBreakdownKey,
  parseBreakdownText,
  type BreakdownSectionObject,
} from "../src/music/breakdownDepth";
import { errorLanguageIn } from "../src/engine/gates";

const BREAKDOWN_TEXT = "hold the light hold the light\nhold the light";
const BUILD_TEXT = "hold the light is lifting";

const buildSection = (
  label: string,
  intensity: number,
): BreakdownSectionObject => ({
  label, bars: 4, intensity, bpm: 128, key: "A minor",
  chords: ["Am", "G"], voice: "lead", role: "build-line",
  instruments: ["piano", "guitar", "drums"],
  text: BUILD_TEXT,
});

const dropSection = (label: string): BreakdownSectionObject => ({
  label, bars: 8, intensity: 9, bpm: 128, key: "A minor",
  chords: ["Am", "F", "C", "G"], voice: "group", role: "chant",
  instruments: ["piano", "guitar", "drums", "bass", "synth"],
  cues: ["bass", "sidechain"],
  text: BREAKDOWN_TEXT,
});

const breakdownSection = (
  label: string,
  intensity: number,
): BreakdownSectionObject => ({
  label, bars: 8, intensity, bpm: 128, key: "A minor",
  chords: ["Am", "F"], voice: "lead", role: "soft",
  instruments: ["piano", "guitar"],
  cues: ["half-time", "stripped"],
  text: BREAKDOWN_TEXT,
});

const SONG: BreakdownSectionObject[] = [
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
  dropSection("Drop"),
  breakdownSection("Breakdown", 5),
  buildSection("Build", 6),
  dropSection("Drop"),
  breakdownSection("Breakdown", 5),
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 128, key: "A minor",
    chords: ["Am", "F", "C", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we crossed the river road",
  },
  {
    label: "Chorus", bars: 8, intensity: 8, bpm: 128, key: "A minor",
    chords: ["Am", "F", "C", "G"], voice: "group",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: "hold the light tonight",
  },
  breakdownSection("Final Breakdown", 4),
  buildSection("Final Build", 7),
];

const OPTIONS = { beatsPerBar: 4, title: "Hold the Light" };

const VARIED: BreakdownSectionObject[] = [
  { label: "Verse 1", bars: 16, text: "we walked the river road" },
  { label: "Drop", bars: 8, text: "hold the light" },
  {
    label: "Breakdown", bars: 4, key: "C major", chords: ["C", "G"],
    voice: "lead", intensity: 5,
    text: "we hold the light\nwe hold the light",
  },
  { label: "Verse 2", bars: 16, text: "we crossed the river road" },
  { label: "Chorus", bars: 8, text: "hold the light tonight" },
  {
    label: "Breakdown 2", bars: 8, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 4, repeatCount: 2,
    text: "we hold the light tonight",
  },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the twelve-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeBreakdown(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(12);
    expect(reading.breakdownCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(12);
    expect(reading.expandedBreakdownCount).toBe(3);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "build", "drop", "breakdown", "build",
      "drop", "breakdown", "verse", "chorus", "breakdown", "build",
    ]);
    expect(reading.context.dropCount).toBe(2);
    expect(reading.context.buildCount).toBe(3);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.breakdownLabels).toEqual([
      "Breakdown", "Final Breakdown",
    ]);
    expect(reading.context.dropLabels).toEqual(["Drop"]);
    expect(reading.context.buildLabels).toEqual(["Build", "Final Build"]);
    const first = reading.placement.breakdowns[0];
    expect(first.sectionIndex).toBe(4);
    expect(first.sectionsBefore).toBe(4);
    expect(first.sectionsAfter).toBe(7);
    expect(first.positionShare).toBe(0.3636); // 4/11
    expect(first.zone).toBe("middle-third");
    expect(first.previous?.label).toBe("Drop");
    expect(first.next?.label).toBe("Build");
    expect(first.previousIsDrop).toBe(true);
    expect(first.nextIsBuild).toBe(true);
    expect(first.dropBreakdownBuild).toBe(true);
    expect(first.sectionsSincePreviousDrop).toBe(0);
    expect(first.sectionsUntilNextBuild).toBe(0);
    expect(first.nearestDropBefore).toEqual({
      sectionIndex: 3, label: "Drop", sectionsBetween: 0,
    });
    expect(first.nearestBuildAfter).toEqual({
      sectionIndex: 5, label: "Build", sectionsBetween: 0,
    });
    expect(first.playedBarsBefore).toBe(32); // 4 + 16 + 4 + 8
    expect(reading.placement.breakdowns[1].positionShare).toBe(0.6364);
    expect(reading.placement.breakdowns[1].zone).toBe("middle-third");
    expect(reading.placement.breakdowns[1].dropBreakdownVerse).toBe(true);
    expect(reading.placement.breakdowns[2].positionShare).toBe(0.9091);
    expect(reading.placement.breakdowns[2].zone).toBe("closing-third");
    expect(reading.placement.breakdowns[2].chorusBreakdownBuild).toBe(true);
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 0, "middle-third": 2, "closing-third": 1,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(4);
    expect(reading.placement.sectionsAfterLast).toBe(1);
    expect(reading.placement.breakdownShareOfSections).toBe(0.25);
    expect(reading.placement.afterDropCount).toBe(2);
    expect(reading.placement.withoutEarlierDropCount).toBe(0);
    expect(reading.placement.beforeBuildCount).toBe(2);
    expect(reading.placement.withoutLaterBuildCount).toBe(0);
    expect(reading.label).toContain("position 5 of 12");
    expect(reading.label).toContain("between Drop and Build");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between returns", () => {
    const placement = describeBreakdown(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(2);
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].kindsBetween).toEqual(["build", "drop"]);
    expect(placement.gaps[0].playedBarsBetween).toBe(12); // 4 + 8
    expect(placement.gaps[0].dropsBetween).toBe(1);
    expect(placement.gaps[0].buildsBetween).toBe(1);
    expect(placement.gaps[1].kindsBetween).toEqual(["verse", "chorus"]);
    expect(placement.gaps[1].playedBarsBetween).toBe(24); // 16 + 8
    expect(placement.meanGapSections).toBe(2);
    expect(placement.medianGapSections).toBe(2);
    expect(placement.minGapSections).toBe(2);
    expect(placement.maxGapSections).toBe(2);
    expect(placement.gapsEvenlySpaced).toBe(true);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
  });

  it("written totals and shares; played equals written, no repeats", () => {
    const length = describeBreakdown(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.breakdownComplete).toBe(true);
    expect(bars.total).toBe(96);
    expect(bars.breakdownTotal).toBe(24);
    expect(bars.playedTotal).toBe(96);
    expect(bars.playedBreakdownTotal).toBe(24);
    expect(bars.breakdownShareOfTotal).toBe(0.25); // 24/96
    expect(bars.meanBreakdown).toBe(8);
    expect(bars.medianBreakdown).toBe(8);
    expect(bars.breakdownVsMeanDrop).toBe(1); // 8 against 8
    expect(bars.breakdownVsMeanBuild).toBe(2); // 8 against 4
    expect(bars.breakdownVsMeanChorus).toBe(1); // 8 against 8
    expect(bars.breakdownVsMeanVerse).toBe(0.5); // 8 against 16
    expect(bars.breakdownValues).toEqual([8, 8, 8]);
    expect(length.measures.words.total).toBe(78);
    expect(length.measures.words.breakdownTotal).toBe(27);
    expect(length.measures.lines.total).toBe(17);
    expect(length.measures.lines.breakdownTotal).toBe(6);
    expect(length.eightBarCount).toBe(3);
    expect(length.twoBarCount).toBe(0);
    expect(length.barLengthUses).toEqual([{ bars: 8, count: 3 }]);
    expect(length.playedBarsBeforeFirstBreakdown).toBe(32);
    expect(length.playedBarsPreviousDropThroughFirstBreakdown).toBe(16);
    // 8 bars x 4 beats at 128 bpm = 15 seconds, labeled derived.
    expect(length.breakdownSeconds).toHaveLength(3);
    expect(length.breakdownSeconds[0]).toEqual({
      breakdownOrdinal: 0, sectionIndex: 4, seconds: 15,
      source: "bars-at-stated-tempo",
    });
  });

  it("wording echo, drop/chorus/build sharing, phrases, and the title", () => {
    const wording = describeBreakdown(SONG, OPTIONS).wording;
    expect(wording.breakdownsWithWording).toBe(3);
    expect(wording.breakdownsWithoutStatedWording).toBe(0);
    expect(wording.totalBreakdownWords).toBe(27);
    expect(wording.distinctBreakdownWords).toBe(3);
    expect(wording.echoedWordCount).toBe(3); // hold, the, light
    expect(wording.breakdownOnlyWordCount).toBe(0);
    expect(wording.echoedWordShare).toBe(1);
    expect(wording.echoedTokenShare).toBe(1);
    expect(wording.dropSharedWordCount).toBe(3);
    expect(wording.chorusSharedWordCount).toBe(3);
    expect(wording.buildSharedWordCount).toBe(3);
    expect(wording.repeatedWordCount).toBe(3);
    expect(wording.mostRepeatedWord).toEqual({ word: "hold", count: 9 });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the light", words: 3, count: 9,
    });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the", words: 2, count: 9,
    });
    const detail = wording.perBreakdown[0];
    expect(detail.words).toBe(9);
    expect(detail.lines).toBe(2);
    expect(detail.wordsPerLine).toBe(4.5);
    expect(detail.openingLine).toBe("hold the light hold the light");
    expect(detail.closingLine).toBe("hold the light");
    expect(detail.dropSharedDistinctWords).toBe(3);
    expect(detail.chorusSharedDistinctWords).toBe(3);
    expect(detail.buildSharedDistinctWords).toBe(3);
    expect(wording.perBreakdown[1].exactEchoCount).toBe(1);
    expect(wording.perBreakdown[2].exactEchoCount).toBe(2);
    const title = wording.title;
    expect(title.titleWords).toEqual(["hold", "the", "light"]);
    expect(title.titleWordsInBreakdowns).toBe(3);
    expect(title.titleWordShareInBreakdowns).toBe(1);
    expect(title.titlePhraseInBreakdown).toBe(true);
    expect(title.breakdownsWithTitlePhrase).toBe(3);
  });

  it("key, chords, intensity, layers, voice, instruments, cues", () => {
    const reading = describeBreakdown(SONG, OPTIONS);
    const harmony = reading.harmony;
    expect(harmony.breakdownsStatingKey).toBe(3);
    expect(harmony.perBreakdownKey[0].stated).toBe("A minor");
    expect(harmony.perBreakdownKey[0].relationToPrevious).toBe(
      "same-as-written",
    );
    expect(harmony.perBreakdownKey[0].relationToPreviousDrop).toBe(
      "same-as-written",
    );
    expect(harmony.perBreakdownKey[2].relationToFirstBreakdown).toBe(
      "same-as-written",
    );
    expect(harmony.returnsDifferentTonicFromFirst).toBe(0);
    expect(harmony.distinctBreakdownChords).toBe(2); // Am, F
    expect(harmony.perBreakdownChords[0].chords).toEqual(["Am", "F"]);
    expect(harmony.perBreakdownChords[0].sharedSymbols).toEqual([
      "Am", "F",
    ]);
    expect(harmony.perBreakdownChords[0].breakdownOnlySymbols).toEqual([]);
    expect(
      harmony.perBreakdownChords[0].sequenceRelationToPreviousDrop,
    ).toBe("shared-chords");
    const contrast = reading.contrast;
    expect(contrast.intensity.breakdownMean).toBe(4.6667); // (5+5+4)/3
    expect(contrast.intensity.dropMean).toBe(9);
    expect(contrast.intensity.buildMean).toBe(6.3333); // (6+6+7)/3
    expect(contrast.intensity.chorusMean).toBe(8);
    expect(contrast.intensity.perBreakdown[0].deltaFromPrevious).toBe(-4);
    expect(contrast.intensity.perBreakdown[0].directionFromPrevious).toBe(
      "falling",
    );
    expect(contrast.intensity.perBreakdown[0].deltaFromPreviousDrop)
      .toBe(-4);
    expect(contrast.intensity.perBreakdown[0].deltaToNext).toBe(1); // 6-5
    expect(contrast.layers.breakdownMean).toBe(2);
    expect(contrast.layers.dropMean).toBe(5);
    expect(contrast.layers.buildMean).toBe(3);
    expect(contrast.layers.perBreakdown[0].deltaFromPreviousDrop).toBe(-3);
    expect(contrast.voice.distinctBreakdownValues).toEqual(["lead"]);
    expect(contrast.voice.perBreakdown[0].relationToPrevious).toBe(
      "different",
    );
    expect(contrast.role.distinctBreakdownValues).toEqual(["soft"]);
    expect(contrast.role.breakdownsWithBreakdownOnlyValue).toBe(3);
    expect(contrast.instruments.distinctBreakdownNames).toBe(2);
    expect(contrast.instruments.perBreakdown[0].enteringFromPrevious)
      .toEqual([]);
    expect(contrast.instruments.perBreakdown[0].leavingFromPrevious)
      .toEqual(["drums", "bass", "synth"]);
    expect(contrast.instruments.perBreakdown[0].sharedWithPreviousDrop)
      .toEqual(["piano", "guitar"]);
    expect(contrast.cues.nameUses).toEqual([
      { name: "half-time", count: 3 },
      { name: "stripped", count: 3 },
    ]);
  });

  it("neighbors, exact returns, and shapes", () => {
    const reading = describeBreakdown(SONG, OPTIONS);
    const neighbors = reading.neighbors;
    expect(neighbors.breakdownsAfterDrop).toBe(2);
    expect(neighbors.breakdownsAfterChorus).toBe(1);
    expect(neighbors.breakdownsBeforeBuild).toBe(2);
    expect(neighbors.breakdownsBeforeVerse).toBe(1);
    expect(neighbors.dropBreakdownBuildArrivals).toBe(1);
    expect(neighbors.dropBreakdownVerseArrivals).toBe(1);
    expect(neighbors.chorusBreakdownBuildArrivals).toBe(1);
    expect(neighbors.dropsFollowedByBreakdown).toBe(2);
    expect(neighbors.buildsPrecededByBreakdown).toBe(2);
    expect(neighbors.previousKindUses.map((u) => u.kind)).toEqual([
      "drop", "chorus",
    ]);
    expect(neighbors.nextKindUses.map((u) => u.kind)).toEqual([
      "build", "verse",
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
    expect(shapeIds).toContain("multiple-breakdowns");
    expect(shapeIds).toContain("exact-returns");
    expect(shapeIds).toContain("drop-breakdown-build");
    expect(shapeIds).toContain("drop-breakdown-verse");
    expect(shapeIds).toContain("chorus-breakdown-build");
    expect(shapeIds).toContain("every-drop-followed-by-breakdown");
    expect(shapeIds).toContain("build-beside-breakdown");
    expect(shapeIds).toContain("chorus-beside-breakdown");
    expect(shapeIds).toContain("drop-beside-breakdown");
    expect(shapeIds).toContain("title-phrase-in-breakdown");
    expect(shapeIds).toContain("eight-bar-breakdown");
    expect(shapeIds).toContain("evenly-spaced-returns");
    expect(shapeIds).toContain("intensity-falls-from-drop");
    expect(shapeIds).toContain("layers-fall-from-drop");
    expect(shapeIds).not.toContain("breakdown-opens-song");
    expect(shapeIds).not.toContain("varied-return");
    expect(shapeIds).not.toContain("every-breakdown-after-drop");
    expect(shapeIds).not.toContain("every-breakdown-before-build");
    expect(shapeIds).not.toContain("intensity-rises-from-drop");
    expect(shapeIds).not.toContain("intensity-rises-to-next");
    expect(shapeIds).not.toContain("breakdown-without-later-build");
  });
});

describe("a varied return with a stated repeat", () => {
  it("variation against the first breakdown, as written", () => {
    const reading = describeBreakdown(VARIED);
    expect(reading.breakdownCount).toBe(2);
    expect(reading.expandedBreakdownCount).toBe(3); // 1 + x2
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
    expect(vsFirst?.intensityDifference).toBe(-1);
    expect(reading.returns.variedReturns).toBe(1);
    expect(reading.returns.allReturnsExact).toBe(false);
    expect(reading.returns.longerThanFirstCount).toBe(1);
    expect(reading.returns.distinctExactTexts).toBe(2);
    expect(reading.breakdowns[1].variant).toBe(2);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("varied-return");
    expect(shapeIds).toContain("final-breakdown-longer");
    expect(shapeIds).toContain("breakdown-stated-repeat");
    expect(shapeIds).toContain("key-change-return");
    expect(shapeIds).toContain("voice-change-return");
    expect(shapeIds).toContain("four-bar-breakdown");
    expect(shapeIds).toContain("eight-bar-breakdown");
    expect(shapeIds).toContain("breakdown-without-later-build");
    expect(shapeIds).not.toContain("build-beside-breakdown");
  });

  it("written and played totals stay separate", () => {
    const bars = describeBreakdown(VARIED).length.measures.bars;
    expect(bars.total).toBe(64); // 16+8+4+16+8+8+4
    expect(bars.breakdownTotal).toBe(12); // 4+8 written
    expect(bars.playedTotal).toBe(72); // final breakdown played twice
    expect(bars.playedBreakdownTotal).toBe(20); // 4 + 16
    expect(bars.breakdownShareOfTotal).toBe(0.1875); // 12/64
    expect(bars.playedBreakdownShareOfTotal).toBe(0.2778); // 20/72
    const placement = describeBreakdown(VARIED).placement;
    expect(placement.breakdownShareOfSections).toBe(0.2857); // 2/7
    expect(placement.playedBreakdownShare).toBe(0.375); // 3/8
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].playedBarsBetween).toBe(24); // 16 + 8
    expect(placement.gapsEvenlySpaced).toBe(true);
    // One gap only: the evenly-spaced shape needs at least two.
    expect(describeBreakdown(VARIED).shapes.map((s) => s.id)).not.toContain(
      "evenly-spaced-returns",
    );
  });

  it("a normalized-equal return differs only as written", () => {
    const reading = describeBreakdown([
      { label: "Drop", text: "hold the light" },
      { label: "Breakdown", text: "Hold the light!" },
      { label: "Verse", text: "we walked" },
      { label: "Chorus", text: "hold the light" },
      { label: "Breakdown", text: "hold  the light" },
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

describe("only labeled breakdowns count", () => {
  it("position, quietness, sparse layers, and cues never promote", () => {
    const quiet = {
      bars: 8, intensity: 1, layers: 1,
      instruments: ["piano"],
      cues: ["half-time", "stripped"],
      text: "hold the light",
    };
    const reading = describeBreakdown([
      { label: "Drop", bars: 8, intensity: 9, text: "hold the light" },
      { label: "Chorus", ...quiet },
      { label: "Drop", bars: 8, intensity: 9, text: "hold the light" },
      { label: "Bridge", ...quiet },
      { label: "Drop", bars: 8, intensity: 9, text: "hold the light" },
      { label: "Interlude", ...quiet },
      { label: "Main Breakdown", ...quiet },
      { ...quiet },
    ]);
    expect(reading.breakdownCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "drop", "chorus", "drop", "bridge", "drop", "interlude",
      "custom", "unlabeled",
    ]);
    expect(reading.placement.breakdowns).toEqual([]);
    expect(reading.placement.firstPositionShare).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-breakdown"]);
    expect(reading.label).toContain("nothing was promoted");
  });

  it("drop, build, and chorus are context only", () => {
    const reading = describeBreakdown([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8 },
      { label: "Chorus", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Outro", bars: 4 },
    ]);
    expect(reading.breakdownCount).toBe(0);
    expect(reading.context.dropCount).toBe(1);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.context.postChorusCount).toBe(1);
    expect(reading.length.measures.bars.breakdownTotal).toBeNull();
    expect(reading.length.measures.bars.knownBreakdownTotal).toBe(0);
  });

  it("drop and build beside a breakdown keep their own kinds", () => {
    const reading = describeBreakdown([
      "Verse:16", "Build:4", "Drop:8", "Breakdown:8", "Verse:16",
      "Chorus:8", "Breakdown:8",
    ]);
    expect(reading.breakdownCount).toBe(2);
    expect(reading.context.dropCount).toBe(1);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.placement.gaps[0].kindsBetween).toEqual([
      "verse", "chorus",
    ]);
    expect(reading.placement.breakdowns[1].previousIsDrop).toBe(false);
    expect(reading.placement.breakdowns[1].previousIsChorus).toBe(true);
    expect(reading.placement.breakdowns[1].sectionsSincePreviousDrop)
      .toBe(3);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("drop-beside-breakdown");
    expect(shapeIds).toContain("build-beside-breakdown");
    expect(shapeIds).toContain("chorus-beside-breakdown");
    expect(shapeIds).not.toContain("every-breakdown-after-drop");
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describeBreakdown([
      { label: "Drop", kind: "breakdown", bars: 8 },
      { label: "Breakdown", kind: "drop", bars: 8 },
      { label: "Main Breakdown", kind: "breakdown", bars: 8 },
    ]);
    expect(reading.breakdownCount).toBe(2);
    expect(reading.breakdowns.map((s) => s.label)).toEqual([
      "Drop", "Main Breakdown",
    ]);
    expect(reading.breakdowns[0].dropLabel).toBe(true);
    expect(reading.breakdowns[0].breakdownLabel).toBe(false);
    expect(reading.breakdowns[0].kindSource).toBe("stated");
    expect(reading.sections[1].isBreakdown).toBe(false);
    expect(reading.sections[1].kind).toBe("drop");
    expect(reading.sections[1].breakdownLabel).toBe(true);
    expect(reading.length.measures.bars.breakdownTotal).toBe(16);
  });

  it("label spellings are kept verbatim and share the kind", () => {
    expect(isBreakdownLabel("Breakdown")).toBe(true);
    expect(isBreakdownLabel("Break")).toBe(true);
    expect(isBreakdownLabel("Final Breakdown")).toBe(true);
    expect(isBreakdownLabel("Double Breakdown")).toBe(true);
    expect(isBreakdownLabel("Stripped Breakdown")).toBe(true);
    expect(isBreakdownLabel("Breakdown 2")).toBe(true);
    expect(isBreakdownLabel("Main Breakdown")).toBe(false);
    expect(isBreakdownLabel("Second Breakdown")).toBe(false);
    expect(isBreakdownLabel("Drop")).toBe(false);
    expect(isBreakdownLabel("Build")).toBe(false);
    expect(isBreakdownLabel("Chorus")).toBe(false);
    expect(isDropLabel("Drop")).toBe(true);
    expect(isBuildLabel("Build-Up")).toBe(true);
    expect(isBuildLabel("Riser")).toBe(true);
    expect(isChorusLabel("Chorus")).toBe(true);
    expect(isHookLabel("Hook")).toBe(true);
    const reading = describeBreakdown([
      "Drop:8", "Breakdown:8", "Verse:16", "Chorus:8",
      "Final Breakdown:8",
    ]);
    expect(reading.breakdowns.map((s) => s.label)).toEqual([
      "Breakdown", "Final Breakdown",
    ]);
    expect(reading.context.breakdownLabels).toEqual([
      "Breakdown", "Final Breakdown",
    ]);
    const numbered = describeBreakdown(["Break 2:8"]);
    expect(numbered.breakdowns[0].variant).toBe(2);
    expect(numbered.breakdowns[0].label).toBe("Break 2");
    // A "Double Breakdown" label is one written section, one play,
    // until a repeat count states otherwise.
    const doubled = describeBreakdown(["Double Breakdown:8"]);
    expect(doubled.breakdownCount).toBe(1);
    expect(doubled.expandedBreakdownCount).toBe(1);
    expect(doubled.breakdowns[0].repeatCount).toBe(1);
  });

  it("a breakdown without an earlier drop or later build, as written", () => {
    const reading = describeBreakdown([
      "Verse:16", "Breakdown:8", "Drop:8", "Breakdown:8",
    ]);
    expect(reading.placement.withoutEarlierDropCount).toBe(1);
    expect(reading.placement.withoutLaterBuildCount).toBe(2);
    expect(reading.placement.breakdowns[0].nearestDropBefore).toBeNull();
    expect(reading.placement.breakdowns[0].sectionsSincePreviousDrop)
      .toBeNull();
    expect(reading.placement.breakdowns[0].nearestDropAfter).toEqual({
      sectionIndex: 2, label: "Drop", sectionsBetween: 0,
    });
    expect(reading.placement.breakdowns[0].sectionsUntilNextBuild)
      .toBeNull();
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("breakdown-without-earlier-drop");
    expect(shapeIds).toContain("breakdown-without-later-build");
    expect(shapeIds).not.toContain("every-breakdown-after-drop");
    expect(shapeIds).not.toContain("every-breakdown-before-build");
  });

  it("a breakdown louder than its drop is described, not renamed", () => {
    const reading = describeBreakdown([
      { label: "Drop", bars: 8, intensity: 4, layers: 2 },
      { label: "Breakdown", bars: 8, intensity: 9, layers: 8 },
      { label: "Build", bars: 4, intensity: 10, layers: 10 },
    ]);
    expect(reading.breakdownCount).toBe(1);
    expect(reading.contrast.intensity.perBreakdown[0].deltaFromPreviousDrop)
      .toBe(5);
    expect(
      reading.contrast.intensity.perBreakdown[0].directionFromPreviousDrop,
    ).toBe("rising");
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("intensity-rises-from-drop");
    expect(shapeIds).toContain("layers-rise-from-drop");
    expect(shapeIds).toContain("intensity-rises-to-next");
    expect(shapeIds).toContain("layers-rise-to-next");
    expect(shapeIds).not.toContain("intensity-falls-from-drop");
    expect(shapeIds).toContain("every-breakdown-after-drop");
    expect(shapeIds).toContain("every-breakdown-before-build");
    expect(shapeIds).toContain("every-build-after-breakdown");
  });
});

describe("placement shapes", () => {
  it("a breakdown opening and closing, with runs", () => {
    const reading = describeBreakdown([
      "Breakdown:8", "Breakdown:8", "Verse:16", "Breakdown:8",
      "Breakdown:8",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.breakdowns[0].opensSong).toBe(true);
    expect(reading.placement.breakdowns[3].closesSong).toBe(true);
    expect(reading.placement.breakdowns[1].runLength).toBe(2);
    expect(reading.placement.breakdowns[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("breakdown-opens-song");
    expect(shapeIds).toContain("breakdown-closes-song");
    expect(shapeIds).toContain("opening-breakdown-run");
    expect(shapeIds).toContain("closing-breakdown-run");
    expect(shapeIds).toContain("consecutive-breakdowns");
  });

  it("a single breakdown as the only section", () => {
    const reading = describeBreakdown([{ label: "Breakdown", bars: 8 }]);
    expect(reading.breakdownCount).toBe(1);
    expect(reading.placement.breakdowns[0].positionShare).toBeNull();
    expect(reading.placement.breakdowns[0].zone).toBeNull();
    expect(reading.placement.gaps).toEqual([]);
    expect(reading.placement.meanGapSections).toBeNull();
    expect(reading.placement.gapsEvenlySpaced).toBeNull();
    expect(reading.returns.allReturnsExact).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "breakdown-only-section",
    );
    expect(reading.shapes.map((s) => s.id)).toContain("single-breakdown");
  });

  it("empty input", () => {
    const reading = describeBreakdown([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.breakdownCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
    expect(breakdownZoneOf(0)).toBe("opening-third");
    expect(breakdownZoneOf(0.5)).toBe("middle-third");
    expect(breakdownZoneOf(1)).toBe("closing-third");
  });

  it("gap lengths expand stated repeats between breakdowns", () => {
    const reading = describeBreakdown([
      { label: "Drop", bars: 8 },
      { label: "Breakdown", bars: 8 },
      { label: "Verse", bars: 16, repeatCount: 2 },
      { label: "Build", bars: 4 },
      { label: "Breakdown", bars: 8 },
    ]);
    const gap = reading.placement.gaps[0];
    expect(gap.sectionsBetween).toBe(2);
    expect(gap.playedSectionsBetween).toBe(3);
    expect(gap.playedBarsBetween).toBe(36); // 16x2 + 4
    expect(reading.placement.breakdowns[1].playedBarsBefore).toBe(52);
    expect(reading.placement.breakdowns[1].playedSectionsBefore).toBe(5);
  });

  it("two-bar breakdowns and every-breakdown-before-build", () => {
    const reading = describeBreakdown([
      "Drop:8", "Breakdown:2", "Build:4", "Drop:8", "Breakdown:2",
      "Build:4",
    ]);
    expect(reading.length.twoBarCount).toBe(2);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("two-bar-breakdown");
    expect(shapeIds).toContain("every-breakdown-after-drop");
    expect(shapeIds).toContain("every-breakdown-before-build");
    expect(shapeIds).toContain("every-build-after-breakdown");
    expect(shapeIds).toContain("drop-breakdown-build");
  });
});

describe("parsing", () => {
  it("structure text", () => {
    const parsed = parseBreakdownText("Drop:8, Breakdown:8 x2, Build:4");
    expect(parsed).toEqual([
      { label: "Drop", bars: 8 },
      { label: "Breakdown", bars: 8, repeatCount: 2 },
      { label: "Build", bars: 4 },
    ]);
    const reading = describeBreakdown(
      "Intro, Verse, Build, Drop, Breakdown, Build, Drop, Breakdown",
    );
    expect(reading.breakdownCount).toBe(2);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "build", "drop", "breakdown", "build",
      "drop", "breakdown",
    ]);
  });

  it("a lyric document keeps drop and build distinct", () => {
    const document = [
      "city lights are waking",
      "",
      "[Verse 1]",
      "we walked the river road",
      "",
      "[Drop]",
      "hold the light hold the light",
      "",
      "[Breakdown]",
      "hold the light hold the light",
      "",
      "BUILD:",
      "hold the light is lifting",
      "",
      "[Final Breakdown (8 bars)]",
      "hold the light hold the light",
    ].join("\n");
    const parsed = parseBreakdownDocument(document);
    expect(parsed.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Drop", "Breakdown", "BUILD",
      "Final Breakdown",
    ]);
    const reading = describeBreakdown(parsed);
    expect(reading.breakdownCount).toBe(2);
    expect(reading.context.dropCount).toBe(1);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.breakdowns[1].bars).toBe(8);
    expect(reading.returns.exactReturns).toBe(1);
    expect(normalizeBreakdownWords("Hold, the LIGHT!")).toEqual([
      "hold", "the", "light",
    ]);
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lengths report the known part only", () => {
    const reading = describeBreakdown([
      { label: "Drop", bars: 8 },
      { label: "Breakdown", bars: 8 },
      { label: "Verse" },
      { label: "Chorus", bars: 8 },
      { label: "Breakdown" },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.breakdownComplete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.breakdownTotal).toBeNull();
    expect(bars.playedBreakdownTotal).toBeNull();
    expect(bars.knownTotal).toBe(24);
    expect(bars.knownBreakdownTotal).toBe(8);
    expect(bars.breakdownShareOfKnown).toBe(0.3333);
    expect(bars.breakdownShareOfTotal).toBeNull();
    expect(bars.statedBreakdowns).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
    expect(reading.returns.returns[1].vsFirst?.barsDifference).toBeNull();
  });

  it("seconds routes: stated, beats, bars, and none", () => {
    const reading = describeBreakdown(
      [
        { label: "Breakdown", durationSeconds: 15 },
        { label: "Verse" },
        { label: "Breakdown", beats: 32, bpm: 128 },
        { label: "Verse" },
        { label: "Breakdown", bars: 8 },
        { label: "Verse" },
        { label: "Breakdown", bars: 8, bpm: 128 },
      ],
      { beatsPerBar: 4 },
    );
    expect(reading.length.breakdownSeconds).toEqual([
      {
        breakdownOrdinal: 0, sectionIndex: 0, seconds: 15,
        source: "stated",
      },
      {
        breakdownOrdinal: 1, sectionIndex: 2, seconds: 15,
        source: "beats-at-stated-tempo",
      },
      {
        breakdownOrdinal: 3, sectionIndex: 6, seconds: 15,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("no non-breakdown wording: echo is unstated, not zero", () => {
    const reading = describeBreakdown([
      { label: "Breakdown", text: "hold the light" },
      { label: "Breakdown", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.breakdownOnlyWordCount).toBeNull();
    expect(reading.wording.dropSharedWordCount).toBeNull();
    expect(reading.wording.chorusSharedWordCount).toBeNull();
    expect(reading.wording.buildSharedWordCount).toBeNull();
    expect(reading.wording.echoedWords).toEqual([]);
    expect(reading.wording.perBreakdown[0].echoedDistinctWords).toBeNull();
    expect(
      reading.assumptions.some((a) => a.includes("No non-breakdown")),
    ).toBe(true);
  });

  it("no drop wording: drop sharing is unstated beside echo", () => {
    const reading = describeBreakdown([
      { label: "Verse", text: "we hold the road" },
      { label: "Breakdown", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBe(2); // hold, the
    expect(reading.wording.dropSharedWordCount).toBeNull();
    expect(reading.wording.buildSharedWordCount).toBeNull();
    expect(reading.wording.perBreakdown[0].dropSharedDistinctWords)
      .toBeNull();
  });

  it("a breakdown with no stated wording is described that way", () => {
    const reading = describeBreakdown([
      { label: "Drop", text: "hold the light" },
      { label: "Breakdown", bars: 8 },
    ]);
    expect(reading.wording.breakdownsWithoutStatedWording).toBe(1);
    expect(reading.wording.perBreakdown[0].words).toBe(0);
    expect(reading.wording.perBreakdown[0].openingLine).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "breakdown-without-stated-wording",
    );
    expect(reading.label).not.toContain("instrumental");
  });

  it("key spellings, enharmonic relations, and a bare tonic", () => {
    expect(parseBreakdownKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parseBreakdownKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parseBreakdownKey("A")?.mode).toBeNull();
    expect(parseBreakdownKey("not a key")).toBeNull();
    const reading = describeBreakdown([
      { label: "Drop", key: "Eb major" },
      { label: "Breakdown", key: "Eb major", chords: ["Eb", "Bb"] },
      { label: "Verse", key: "Eb major" },
      { label: "Drop", key: "D# major" },
      { label: "Breakdown", key: "D# major", chords: ["D#", "A#"] },
    ]);
    const detail = reading.harmony.perBreakdownKey[1];
    expect(detail.relationToFirstBreakdown).toBe("enharmonic-tonic");
    expect(detail.tonicShiftFromFirstBreakdown).toBe(0);
    expect(detail.relationToPreviousDrop).toBe("same-as-written");
    expect(reading.returns.returns[1].vsFirst?.chordSequenceRelation).toBe(
      "same-identities",
    );
    expect(reading.harmony.returnsDifferentTonicFromFirst).toBe(0);
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describeBreakdown(
      [
        { label: "Drop", bars: 8, startBar: 17 },
        {
          label: "Breakdown", bars: 8, startBar: 25, startBeat: 96,
          startSeconds: 45,
        },
      ],
      { songBars: 64, songBeats: 256, songDurationSeconds: 120 },
    );
    const placement = reading.placement.breakdowns[0];
    expect(placement.startShareOfSongBars).toBe(0.375); // (25-1)/64
    expect(placement.startShareOfSongBeats).toBe(0.375);
    expect(placement.startShareOfSongSeconds).toBe(0.375);
    const unstated = describeBreakdown([{ label: "Breakdown", startBar: 25 }]);
    expect(unstated.placement.breakdowns[0].startShareOfSongBars).toBeNull();
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describeBreakdown(SONG, {
      ...OPTIONS,
      phraseWordLengths: [1, 2, 9],
    });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(
      reading.assumptions.some((a) => a.includes("outside 2–8")),
    ).toBe(true);
  });

  it("no stated title leaves the title reading unstated", () => {
    const title = describeBreakdown(SONG).wording.title;
    expect(title.title).toBeNull();
    expect(title.titleWords).toEqual([]);
    expect(title.titleWordsInBreakdowns).toBeNull();
    expect(title.titlePhraseInBreakdown).toBeNull();
    expect(title.breakdownsWithTitlePhrase).toBeNull();
  });

  it("breakdown material stated earlier outside a breakdown", () => {
    const reading = describeBreakdown([
      { label: "Verse", text: "hold the light", chords: ["Am", "F"] },
      { label: "Drop", text: "we are coming home" },
      { label: "Breakdown", text: "hold the light", chords: ["Am", "F"] },
    ]);
    const echo = reading.materialEchoes[0];
    expect(echo.exactWordingEchoCount).toBe(1);
    expect(echo.exactWordingEchoes[0].label).toBe("Verse");
    expect(echo.chordSequenceEchoCount).toBe(1);
    // The verse carrying the material stays a verse.
    expect(reading.breakdownCount).toBe(1);
    expect(reading.context.verseCount).toBe(1);
  });

  it("a stated layer count beside named instruments is noted", () => {
    const reading = describeBreakdown([
      {
        label: "Breakdown", bars: 8, layers: 9,
        instruments: ["piano", "guitar"],
      },
    ]);
    expect(reading.breakdowns[0].layerCount).toBe(2);
    expect(reading.breakdowns[0].layerCountSource).toBe("instruments");
    expect(
      reading.assumptions.some((a) => a.includes("layer count")),
    ).toBe(true);
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describeBreakdown([
      "Breakdown:8",
      42,
      "",
      {},
      { text: "hold the light" },
    ]);
    expect(reading.sectionCount).toBe(2);
    expect(reading.breakdownCount).toBe(1);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].given).toBe("42");
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.sections[1].kind).toBe("unlabeled");
    expect(reading.sections[1].isBreakdown).toBe(false);
  });

  it("unusable stated values read as unstated and are named", () => {
    const reading = describeBreakdown([
      { label: "Breakdown", bars: -8, repeatCount: 0, key: "banana" },
    ]);
    expect(reading.breakdowns[0].bars).toBeNull();
    expect(reading.breakdowns[0].repeatCount).toBe(1);
    expect(reading.breakdowns[0].key).toBe("banana");
    expect(reading.breakdowns[0].parsedKey).toBeNull();
    expect(reading.assumptions.length).toBeGreaterThan(0);
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_BREAKDOWN_SECTIONS + 5 },
      () => "Breakdown:8",
    );
    const reading = describeBreakdown(many);
    expect(reading.requestedSections).toBe(MAX_BREAKDOWN_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_BREAKDOWN_SECTIONS);
    const longText = Array.from(
      { length: MAX_BREAKDOWN_WORDS_PER_SECTION + 10 },
      () => "light",
    ).join(" ");
    const wordy = describeBreakdown([{ label: "Breakdown", text: longText }]);
    expect(wordy.breakdowns[0].words).toHaveLength(
      MAX_BREAKDOWN_WORDS_PER_SECTION,
    );
    expect(wordy.breakdowns[0].statedWordCount).toBe(
      MAX_BREAKDOWN_WORDS_PER_SECTION + 10,
    );
    expect(wordy.breakdowns[0].wordsTruncated).toBe(true);
  });
});

describe("expansion and comparison", () => {
  it("expandBreakdownRepeats lists played sections, kinds unchanged", () => {
    const expanded = expandBreakdownRepeats([
      { label: "Drop", bars: 8, repeatCount: 2 },
      { label: "Breakdown", bars: 8, repeatCount: 2 },
      { label: "Build", bars: 4 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Drop", "Drop", "Breakdown", "Breakdown", "Build",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("5 played sections");
    expect(expanded.description).toContain("2 of them breakdown plays");
    // The repeated drop is still not a breakdown after expansion.
    const reread = describeBreakdown(expanded.sections);
    expect(reread.breakdownCount).toBe(2);
    expect(reread.context.dropCount).toBe(2);
  });

  it("compareBreakdowns across the two fixtures", () => {
    const comparison = compareBreakdowns(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([12, 7]);
    expect(comparison.breakdownCounts).toEqual([3, 2]);
    expect(comparison.sameBreakdownCount).toBe(false);
    expect(comparison.expandedBreakdownCounts).toEqual([3, 3]);
    expect(comparison.firstBreakdownPositionShares.first).toBe(0.3636);
    expect(comparison.firstBreakdownPositionShares.second).toBe(0.3333);
    expect(comparison.firstBreakdownPositionShares.difference).toBe(-0.0303);
    expect(comparison.knownBreakdownBars).toEqual({
      first: 24, second: 12, difference: -12,
    });
    expect(comparison.knownPlayedBreakdownBars).toEqual({
      first: 24, second: 20, difference: -4,
    });
    expect(comparison.breakdownsAfterDrop).toEqual([2, 1]);
    expect(comparison.breakdownsBeforeBuild).toEqual([2, 0]);
    expect(comparison.exactReturns).toEqual([2, 0]);
    expect(comparison.variedReturns).toEqual([0, 1]);
    expect(comparison.previousKindBeforeFirstBreakdown).toEqual([
      "drop", "drop",
    ]);
    expect(comparison.nextKindAfterFirstBreakdown).toEqual([
      "build", "verse",
    ]);
    expect(comparison.shapesOnlyFirst).toContain("exact-returns");
    expect(comparison.shapesOnlySecond).toContain("varied-return");
    expect(comparison.label).toContain("not graded");
  });

  it("shared breakdown-only words across two songs", () => {
    const comparison = compareBreakdowns(
      [
        { label: "Verse", text: "we walked" },
        { label: "Breakdown", text: "hold the light" },
      ],
      [
        { label: "Verse", text: "we crossed" },
        { label: "Breakdown", text: "hold the fire" },
      ],
    );
    expect(comparison.sharedBreakdownOnlyWords).toEqual(["hold", "the"]);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describeBreakdown(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_BREAKDOWN_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_BREAKDOWN_SHAPES.map((shape) => shape.id);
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
    expect(describeBreakdown(SONG, OPTIONS)).toEqual(
      describeBreakdown(SONG, OPTIONS),
    );
    expect(describeBreakdown(VARIED)).toEqual(describeBreakdown(VARIED));
    expect(JSON.stringify(SONG)).toBe(snapshot);
  });
});
