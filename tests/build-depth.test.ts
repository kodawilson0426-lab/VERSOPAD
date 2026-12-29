// Build-depth tests.
// Fixtures are hand-computed: a twelve-section song with three
// builds before drops (placement, spacing, written/played
// totals, wording, title, key/chords/voice, neighbors, shapes),
// a varied return with a stated repeat and key/voice change
// before a chorus, pre-chorus/lift/drop/chorus/hook/custom as
// context only, position, repetition, intensity, layers, and
// cues never promoting a section, stated kinds winning over
// labels, parsing, unstated channels staying unstated, unread
// input, caps, expansion, and comparison. No grading: labels
// pass the error-language gate and readings carry no
// score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_BUILD_SECTIONS,
  MAX_BUILD_WORDS_PER_SECTION,
  NAMED_BUILD_SHAPES,
  buildZoneOf,
  compareBuilds,
  describeBuild,
  expandBuildRepeats,
  isBuildLabel,
  isChorusLabel,
  isDropLabel,
  isHookLabel,
  isPreChorusLabel,
  normalizeBuildWords,
  parseBuildDocument,
  parseBuildKey,
  parseBuildText,
  type BuildSectionObject,
} from "../src/music/buildDepth";
import { errorLanguageIn } from "../src/engine/gates";

const BUILD_TEXT = "hold the light is lifting";
const DROP_TEXT = "hold the light hold the light\nhold the light";

const buildSection = (
  label: string,
  bars: number,
  intensity: number,
  instruments: string[],
): BuildSectionObject => ({
  label, bars, intensity, bpm: 128, key: "A minor",
  chords: ["Am", "G"], voice: "lead", role: "build-line",
  instruments, cues: ["riser", "snare roll"], text: BUILD_TEXT,
});

const dropSection = (intensity: number): BuildSectionObject => ({
  label: "Drop", bars: 8, intensity, bpm: 128, key: "A minor",
  chords: ["Am", "F", "C", "G"], voice: "group", role: "chant",
  instruments: ["piano", "guitar", "drums", "bass", "synth"],
  cues: ["bass", "sidechain"], text: DROP_TEXT,
});

const SONG: BuildSectionObject[] = [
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
  buildSection("Build", 4, 6, ["piano", "guitar", "drums"]),
  dropSection(9),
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
  buildSection("Build", 4, 6, ["piano", "guitar", "drums"]),
  dropSection(9),
  {
    label: "Bridge", bars: 8, intensity: 7, bpm: 128, key: "A minor",
    chords: ["F", "G"], voice: "lead",
    instruments: ["piano", "guitar"], text: "let the dark teach us",
  },
  {
    ...buildSection(
      "Final Build", 8, 7, ["piano", "guitar", "drums", "strings"],
    ),
    cues: ["riser"],
  },
  dropSection(10),
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 128, key: "A minor",
    chords: ["Am", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Hold the Light" };

const VARIED: BuildSectionObject[] = [
  { label: "Verse 1", bars: 16, text: "we walked the river road" },
  {
    label: "Build", bars: 4, key: "C major", chords: ["C", "G"],
    voice: "lead", intensity: 5,
    text: "we hold the light\nwe are lifting",
  },
  { label: "Verse 2", bars: 16, text: "we crossed the river road" },
  {
    label: "Build-Up", bars: 8, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 7, repeatCount: 2,
    text: "we hold the light tonight",
  },
  { label: "Chorus", bars: 8, text: "hold the light tonight" },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the twelve-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeBuild(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(12);
    expect(reading.buildCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(12);
    expect(reading.expandedBuildCount).toBe(3);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "build", "drop", "breakdown", "verse",
      "build", "drop", "bridge", "build", "drop", "outro",
    ]);
    expect(reading.context.dropCount).toBe(3);
    expect(reading.context.chorusCount).toBe(0);
    expect(reading.context.preChorusCount).toBe(0);
    expect(reading.context.buildLabels).toEqual(["Build", "Final Build"]);
    expect(reading.context.dropLabels).toEqual(["Drop"]);
    const first = reading.placement.builds[0];
    expect(first.sectionIndex).toBe(2);
    expect(first.sectionsBefore).toBe(2);
    expect(first.sectionsAfter).toBe(9);
    expect(first.positionShare).toBe(0.1818); // 2/11
    expect(first.zone).toBe("opening-third");
    expect(first.previous?.label).toBe("Verse 1");
    expect(first.next?.label).toBe("Drop");
    expect(first.nextIsDrop).toBe(true);
    expect(first.verseBuildDrop).toBe(true);
    expect(first.sectionsUntilNextDrop).toBe(0);
    expect(first.sectionsUntilNextChorus).toBeNull();
    expect(first.nearestDropAfter).toEqual({
      sectionIndex: 3, label: "Drop", sectionsBetween: 0,
    });
    expect(first.playedBarsBefore).toBe(20); // 4 + 16
    expect(first.playedBarsThroughNext).toBe(12); // build 4 + drop 8
    expect(reading.placement.builds[1].positionShare).toBe(0.5455); // 6/11
    expect(reading.placement.builds[1].zone).toBe("middle-third");
    expect(reading.placement.builds[2].positionShare).toBe(0.8182); // 9/11
    expect(reading.placement.builds[2].zone).toBe("closing-third");
    expect(reading.placement.builds[2].bridgeBuildDrop).toBe(true);
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 1, "middle-third": 1, "closing-third": 1,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(2);
    expect(reading.placement.sectionsAfterLast).toBe(2); // drop, outro
    expect(reading.placement.buildShareOfSections).toBe(0.25);
    expect(reading.placement.beforeDropCount).toBe(3);
    expect(reading.placement.withoutLaterDropCount).toBe(0);
    expect(reading.placement.withoutLaterChorusCount).toBe(3);
    expect(reading.label).toContain("position 3 of 12");
    expect(reading.label).toContain("between Verse 1 and Drop");
    expect(reading.label).toContain("4 stated bars");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between returns", () => {
    const placement = describeBuild(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(2);
    expect(placement.gaps[0].sectionsBetween).toBe(3);
    expect(placement.gaps[0].kindsBetween).toEqual([
      "drop", "breakdown", "verse",
    ]);
    expect(placement.gaps[0].playedBarsBetween).toBe(32); // 8 + 8 + 16
    expect(placement.gaps[0].dropsBetween).toBe(1);
    expect(placement.gaps[1].kindsBetween).toEqual(["drop", "bridge"]);
    expect(placement.gaps[1].playedBarsBetween).toBe(16); // 8 + 8
    expect(placement.meanGapSections).toBe(2.5);
    expect(placement.medianGapSections).toBe(2.5);
    expect(placement.minGapSections).toBe(2);
    expect(placement.maxGapSections).toBe(3);
    expect(placement.gapsEvenlySpaced).toBe(false);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
  });

  it("written totals and shares; played equals written, no repeats", () => {
    const length = describeBuild(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.buildComplete).toBe(true);
    expect(bars.total).toBe(96);
    expect(bars.buildTotal).toBe(16); // 4 + 4 + 8
    expect(bars.playedTotal).toBe(96);
    expect(bars.playedBuildTotal).toBe(16);
    expect(bars.buildShareOfTotal).toBe(0.1667); // 16/96
    expect(bars.meanBuild).toBe(5.3333);
    expect(bars.medianBuild).toBe(4);
    expect(bars.minBuild).toBe(4);
    expect(bars.maxBuild).toBe(8);
    expect(bars.buildVsMeanDrop).toBe(0.6667); // 5.3333 against 8
    expect(bars.buildVsMeanVerse).toBe(0.3333); // against 16
    expect(bars.buildVsMeanBreakdown).toBe(0.6667);
    expect(bars.buildVsMeanChorus).toBeNull(); // no chorus stated
    expect(bars.buildVsMeanPreChorus).toBeNull();
    expect(bars.buildValues).toEqual([4, 4, 8]);
    expect(length.measures.words.total).toBe(69);
    expect(length.measures.words.buildTotal).toBe(15);
    expect(length.measures.lines.total).toBe(15);
    expect(length.measures.lines.buildTotal).toBe(3);
    expect(length.fourBarCount).toBe(2);
    expect(length.eightBarCount).toBe(1);
    expect(length.barLengthUses).toEqual([
      { bars: 4, count: 2 }, { bars: 8, count: 1 },
    ]);
    expect(length.playedBarsBeforeFirstBuild).toBe(20);
    expect(length.playedBarsFirstBuildThroughNext).toBe(12);
    // 4 bars x 4 beats at 128 bpm = 7.5 seconds, labeled derived.
    expect(length.buildSeconds).toEqual([
      {
        buildOrdinal: 0, sectionIndex: 2, seconds: 7.5,
        source: "bars-at-stated-tempo",
      },
      {
        buildOrdinal: 1, sectionIndex: 6, seconds: 7.5,
        source: "bars-at-stated-tempo",
      },
      {
        buildOrdinal: 2, sectionIndex: 9, seconds: 15,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("wording echo, drop sharing, repeated phrases, and the title", () => {
    const wording = describeBuild(SONG, OPTIONS).wording;
    expect(wording.buildsWithWording).toBe(3);
    expect(wording.buildsWithoutStatedWording).toBe(0);
    expect(wording.totalBuildWords).toBe(15);
    expect(wording.distinctBuildWords).toBe(5);
    expect(wording.echoedWordCount).toBe(3); // hold, the, light
    expect(wording.buildOnlyWordCount).toBe(2); // is, lifting
    expect(wording.buildOnlyWords).toEqual(["is", "lifting"]);
    expect(wording.echoedWordShare).toBe(0.6);
    expect(wording.echoedTokenShare).toBe(0.6); // 9 of 15 tokens
    expect(wording.dropSharedWordCount).toBe(3);
    expect(wording.chorusSharedWordCount).toBeNull(); // no chorus wording
    expect(wording.preChorusSharedWordCount).toBeNull();
    expect(wording.repeatedWordCount).toBe(5);
    expect(wording.mostRepeatedWord).toEqual({ word: "hold", count: 3 });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the light", words: 3, count: 3,
    });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the", words: 2, count: 3,
    });
    const detail = wording.perBuild[0];
    expect(detail.words).toBe(5);
    expect(detail.lines).toBe(1);
    expect(detail.wordsPerLine).toBe(5);
    expect(detail.openingLine).toBe(BUILD_TEXT);
    expect(detail.echoedDistinctWords).toBe(3);
    expect(detail.dropSharedDistinctWords).toBe(3);
    expect(detail.chorusSharedDistinctWords).toBeNull();
    expect(detail.nextSharedDistinctWords).toBe(3);
    expect(wording.perBuild[1].exactEchoCount).toBe(1);
    expect(wording.perBuild[2].exactEchoCount).toBe(2);
    const title = wording.title;
    expect(title.titleWords).toEqual(["hold", "the", "light"]);
    expect(title.titleWordsInBuilds).toBe(3);
    expect(title.titleWordShareInBuilds).toBe(1);
    expect(title.titlePhraseInBuild).toBe(true);
    expect(title.buildsWithTitlePhrase).toBe(3);
  });

  it("key, chords, intensity, layers, voice, instruments, cues", () => {
    const reading = describeBuild(SONG, OPTIONS);
    const harmony = reading.harmony;
    expect(harmony.buildsStatingKey).toBe(3);
    expect(harmony.perBuildKey[0].stated).toBe("A minor");
    expect(harmony.perBuildKey[0].relationToPrevious).toBe("same-as-written");
    expect(harmony.perBuildKey[0].relationToNext).toBe("same-as-written");
    expect(harmony.perBuildKey[2].relationToFirstBuild).toBe(
      "same-as-written",
    );
    expect(harmony.returnsDifferentTonicFromFirst).toBe(0);
    expect(harmony.distinctBuildChords).toBe(2); // Am, G
    expect(harmony.perBuildChords[0].chords).toEqual(["Am", "G"]);
    expect(harmony.perBuildChords[0].sharedSymbols).toEqual(["Am", "G"]);
    expect(harmony.perBuildChords[0].buildOnlySymbols).toEqual([]);
    expect(harmony.perBuildChords[0].sequenceRelationToNext).toBe(
      "shared-chords",
    );
    expect(harmony.perBuildChords[2].sequenceRelationToFirstBuild).toBe(
      "exact",
    );
    const contrast = reading.contrast;
    expect(contrast.intensity.buildMean).toBe(6.3333); // (6+6+7)/3
    expect(contrast.intensity.dropMean).toBe(9.3333); // (9+9+10)/3
    expect(contrast.intensity.chorusMean).toBeNull();
    expect(contrast.intensity.perBuild[0].deltaFromPrevious).toBe(2);
    expect(contrast.intensity.perBuild[0].deltaToNext).toBe(3);
    expect(contrast.intensity.perBuild[0].directionToNext).toBe("rising");
    expect(contrast.intensity.perBuild[2].deltaFromPrevious).toBe(0);
    expect(contrast.layers.buildMean).toBe(3.3333); // (3+3+4)/3
    expect(contrast.layers.dropMean).toBe(5);
    expect(contrast.layers.perBuild[0].deltaToNext).toBe(2);
    expect(contrast.layers.perBuild[2].deltaFromPrevious).toBe(2);
    expect(contrast.voice.distinctBuildValues).toEqual(["lead"]);
    expect(contrast.voice.perBuild[0].relationToPrevious).toBe("same");
    expect(contrast.voice.perBuild[0].relationToNext).toBe("different");
    expect(contrast.role.distinctBuildValues).toEqual(["build-line"]);
    expect(contrast.role.buildsWithBuildOnlyValue).toBe(3);
    expect(contrast.instruments.distinctBuildNames).toBe(4);
    expect(contrast.instruments.perBuild[0].enteringFromPrevious).toEqual([]);
    expect(contrast.instruments.perBuild[0].enteringAtNext).toEqual([
      "bass", "synth",
    ]);
    expect(contrast.instruments.perBuild[2].enteringFromPrevious).toEqual([
      "drums", "strings",
    ]);
    expect(contrast.cues.nameUses).toEqual([
      { name: "riser", count: 3 },
      { name: "snare roll", count: 2 },
    ]);
  });

  it("neighbors, exact returns, and shapes", () => {
    const reading = describeBuild(SONG, OPTIONS);
    const neighbors = reading.neighbors;
    expect(neighbors.buildsBeforeDrop).toBe(3);
    expect(neighbors.buildsBeforeChorus).toBe(0);
    expect(neighbors.buildsAfterVerse).toBe(2);
    expect(neighbors.verseBuildDropArrivals).toBe(2);
    expect(neighbors.bridgeBuildDropArrivals).toBe(1);
    expect(neighbors.dropsPrecededByBuild).toBe(3);
    expect(neighbors.previousKindUses).toEqual([
      { kind: "verse", count: 2 }, { kind: "bridge", count: 1 },
    ]);
    expect(neighbors.nextKindUses).toEqual([{ kind: "drop", count: 3 }]);
    const returns = reading.returns;
    expect(returns.exactReturns).toBe(2);
    expect(returns.variedReturns).toBe(0);
    expect(returns.allReturnsExact).toBe(true);
    expect(returns.allReturnsNormalizedEqual).toBe(true);
    expect(returns.distinctExactTexts).toBe(1);
    expect(returns.sameBarsAsFirstCount).toBe(1);
    expect(returns.longerThanFirstCount).toBe(1);
    expect(returns.returns[0].vsFirst).toBeNull();
    expect(returns.returns[1].vsFirst?.wordingRelation).toBe("exact");
    expect(returns.returns[1].vsFirst?.wordEditDistance).toBe(0);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("multiple-builds");
    expect(shapeIds).toContain("exact-returns");
    expect(shapeIds).toContain("verse-build-drop");
    expect(shapeIds).toContain("bridge-build-drop");
    expect(shapeIds).toContain("every-build-before-drop");
    expect(shapeIds).toContain("every-drop-after-build");
    expect(shapeIds).toContain("drop-beside-build");
    expect(shapeIds).toContain("build-without-later-chorus");
    expect(shapeIds).toContain("title-phrase-in-build");
    expect(shapeIds).toContain("four-bar-build");
    expect(shapeIds).toContain("eight-bar-build");
    expect(shapeIds).toContain("final-build-longer");
    expect(shapeIds).toContain("intensity-rises-to-next");
    expect(shapeIds).toContain("layers-rise-to-next");
    expect(shapeIds).not.toContain("build-opens-song");
    expect(shapeIds).not.toContain("varied-return");
    expect(shapeIds).not.toContain("build-without-later-drop");
    expect(shapeIds).not.toContain("evenly-spaced-returns");
    expect(shapeIds).not.toContain("chorus-beside-build");
    expect(shapeIds).not.toContain("pre-chorus-beside-build");
  });
});

describe("a varied return with a stated repeat", () => {
  it("variation against the first build, as written", () => {
    const reading = describeBuild(VARIED);
    expect(reading.buildCount).toBe(2);
    expect(reading.expandedBuildCount).toBe(3); // 1 + x2
    expect(reading.expandedSectionCount).toBe(7);
    expect(reading.context.buildLabels).toEqual(["Build", "Build-Up"]);
    const vsFirst = reading.returns.returns[1].vsFirst;
    expect(vsFirst?.wordingRelation).toBe("shared-words");
    expect(vsFirst?.sharedDistinctWords).toBe(4); // we, hold, the, light
    expect(vsFirst?.addedDistinctWords).toEqual(["tonight"]);
    expect(vsFirst?.droppedDistinctWords).toEqual(["are", "lifting"]);
    expect(vsFirst?.wordEditDistance).toBe(3);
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
    expect(reading.wording.echoedWordCount).toBe(6); // incl. "are" in the outro
    expect(reading.wording.buildOnlyWords).toEqual(["lifting"]);
    expect(reading.wording.chorusSharedWordCount).toBe(4);
    expect(reading.wording.dropSharedWordCount).toBeNull();
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("varied-return");
    expect(shapeIds).toContain("final-build-longer");
    expect(shapeIds).toContain("build-stated-repeat");
    expect(shapeIds).toContain("key-change-return");
    expect(shapeIds).toContain("voice-change-return");
    expect(shapeIds).toContain("verse-build-chorus");
    expect(shapeIds).toContain("chorus-beside-build");
    expect(shapeIds).toContain("build-without-later-drop");
    expect(shapeIds).toContain("four-bar-build");
    expect(shapeIds).toContain("eight-bar-build");
    expect(shapeIds).not.toContain("every-build-before-chorus");
  });

  it("written and played totals stay separate", () => {
    const bars = describeBuild(VARIED).length.measures.bars;
    expect(bars.total).toBe(56); // 16+4+16+8+8+4
    expect(bars.buildTotal).toBe(12); // 4+8 written
    expect(bars.playedTotal).toBe(64); // second build played twice
    expect(bars.playedBuildTotal).toBe(20); // 4 + 16
    expect(bars.buildShareOfTotal).toBe(0.2143); // 12/56
    expect(bars.playedBuildShareOfTotal).toBe(0.3125); // 20/64
    const placement = describeBuild(VARIED).placement;
    expect(placement.buildShareOfSections).toBe(0.3333); // 2/6
    expect(placement.playedBuildShare).toBe(0.4286); // 3/7
    expect(placement.gaps[0].sectionsBetween).toBe(1);
    expect(placement.gaps[0].kindsBetween).toEqual(["verse"]);
    expect(placement.gaps[0].playedBarsBetween).toBe(16);
    expect(placement.gapsEvenlySpaced).toBe(true);
    // One gap only: the evenly-spaced shape needs at least two.
    expect(describeBuild(VARIED).shapes.map((s) => s.id)).not.toContain(
      "evenly-spaced-returns",
    );
  });

  it("a normalized-equal return differs only as written", () => {
    const reading = describeBuild([
      { label: "Verse", text: "we walked" },
      { label: "Build", text: "Hold the light!" },
      { label: "Drop", text: "hold the light" },
      { label: "Verse", text: "we crossed" },
      { label: "Build", text: "hold  the light" },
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

describe("only labeled builds count", () => {
  it("position, repetition, intensity, layers, and cues never promote", () => {
    const rising = {
      bars: 4, intensity: 9, layers: 12,
      instruments: ["piano", "drums", "strings"],
      cues: ["riser", "snare roll", "noise sweep"],
      text: "hold the light is lifting",
    };
    const reading = describeBuild([
      { label: "Verse", bars: 16, intensity: 4, text: "we walked" },
      { label: "Pre-Chorus", ...rising },
      { label: "Drop", bars: 8, intensity: 10, text: "hold the light" },
      { label: "Lift", ...rising },
      { label: "Chorus", bars: 8, intensity: 10, text: "hold the light" },
      { label: "Hook", ...rising },
      { label: "Main Build", ...rising },
      { ...rising },
    ]);
    expect(reading.buildCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "verse", "pre-chorus", "drop", "pre-chorus", "chorus", "hook",
      "custom", "unlabeled",
    ]);
    expect(reading.context.preChorusCount).toBe(2);
    expect(reading.placement.builds).toEqual([]);
    expect(reading.placement.firstPositionShare).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-build"]);
    expect(reading.label).toContain("nothing was promoted");
  });

  it("pre-chorus, drop, and chorus are context only", () => {
    const reading = describeBuild([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus", bars: 8 },
      { label: "Drop", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Outro", bars: 4 },
    ]);
    expect(reading.buildCount).toBe(0);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.context.dropCount).toBe(1);
    expect(reading.context.postChorusCount).toBe(1);
    expect(reading.length.measures.bars.buildTotal).toBeNull();
    expect(reading.length.measures.bars.knownBuildTotal).toBe(0);
  });

  it("pre-chorus and chorus beside a build keep their own kinds", () => {
    const reading = describeBuild([
      "Verse:16", "Pre-Chorus:4", "Build:4", "Chorus:8", "Verse:16",
      "Build:2", "Drop:8",
    ]);
    expect(reading.buildCount).toBe(2);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.placement.gaps[0].kindsBetween).toEqual([
      "chorus", "verse",
    ]);
    expect(reading.placement.builds[0].previousIsPreChorus).toBe(true);
    expect(reading.placement.builds[0].nextIsChorus).toBe(true);
    expect(reading.placement.builds[1].nextIsDrop).toBe(true);
    expect(reading.placement.builds[1].sectionsUntilNextDrop).toBe(0);
    expect(reading.length.twoBarCount).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("pre-chorus-beside-build");
    expect(shapeIds).toContain("chorus-beside-build");
    expect(shapeIds).toContain("two-bar-build");
    expect(shapeIds).not.toContain("every-build-before-drop");
    expect(shapeIds).not.toContain("every-build-before-chorus");
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describeBuild([
      { label: "Pre-Chorus", kind: "build", bars: 4 },
      { label: "Build", kind: "pre-chorus", bars: 4 },
      { label: "Main Build", kind: "build", bars: 8 },
    ]);
    expect(reading.buildCount).toBe(2);
    expect(reading.builds.map((s) => s.label)).toEqual([
      "Pre-Chorus", "Main Build",
    ]);
    expect(reading.builds[0].preChorusLabel).toBe(true);
    expect(reading.builds[0].buildLabel).toBe(false);
    expect(reading.builds[0].kindSource).toBe("stated");
    expect(reading.sections[1].isBuild).toBe(false);
    expect(reading.sections[1].kind).toBe("pre-chorus");
    expect(reading.sections[1].buildLabel).toBe(true);
    expect(reading.length.measures.bars.buildTotal).toBe(12);
  });

  it("label spellings are kept verbatim and share the kind", () => {
    expect(isBuildLabel("Build")).toBe(true);
    expect(isBuildLabel("Build-Up")).toBe(true);
    expect(isBuildLabel("Buildup")).toBe(true);
    expect(isBuildLabel("Riser")).toBe(true);
    expect(isBuildLabel("Final Build")).toBe(true);
    expect(isBuildLabel("Double Build")).toBe(true);
    expect(isBuildLabel("Build 2")).toBe(true);
    expect(isBuildLabel("Main Build")).toBe(false);
    expect(isBuildLabel("Second Build")).toBe(false);
    expect(isBuildLabel("Pre-Chorus")).toBe(false);
    expect(isBuildLabel("Lift")).toBe(false);
    expect(isBuildLabel("Drop")).toBe(false);
    expect(isBuildLabel("Chorus")).toBe(false);
    expect(isPreChorusLabel("Lift")).toBe(true);
    expect(isDropLabel("Drop")).toBe(true);
    expect(isChorusLabel("Chorus")).toBe(true);
    expect(isHookLabel("Hook")).toBe(true);
    const reading = describeBuild([
      "Verse:16", "Build:4", "Drop:8", "Verse:16", "Riser:4",
      "Drop:8", "Final Build:8", "Drop:8",
    ]);
    expect(reading.builds.map((s) => s.label)).toEqual([
      "Build", "Riser", "Final Build",
    ]);
    expect(reading.context.buildLabels).toEqual([
      "Build", "Riser", "Final Build",
    ]);
    const numbered = describeBuild(["Build 2:4"]);
    expect(numbered.builds[0].variant).toBe(2);
    expect(numbered.builds[0].label).toBe("Build 2");
    // A "Double Build" label is one written section, one play,
    // until a repeat count states otherwise.
    const doubled = describeBuild(["Double Build:8"]);
    expect(doubled.buildCount).toBe(1);
    expect(doubled.expandedBuildCount).toBe(1);
    expect(doubled.builds[0].repeatCount).toBe(1);
  });

  it("a build with nothing after it is named as written", () => {
    const reading = describeBuild([
      "Verse:16", "Build:4", "Chorus:8", "Build:4",
    ]);
    expect(reading.placement.withoutLaterDropCount).toBe(2);
    expect(reading.placement.withoutLaterChorusCount).toBe(1);
    expect(reading.placement.builds[1].closesSong).toBe(true);
    expect(reading.placement.builds[1].next).toBeNull();
    expect(reading.placement.builds[1].playedBarsThroughNext).toBeNull();
    expect(reading.placement.builds[0].sectionsUntilNextChorus).toBe(0);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("build-closes-song");
    expect(shapeIds).toContain("build-without-later-drop");
    expect(shapeIds).not.toContain("every-build-before-chorus");
  });

  it("a build louder than what follows is described, not renamed", () => {
    const reading = describeBuild([
      { label: "Verse", bars: 16, intensity: 4, layers: 3 },
      { label: "Build", bars: 8, intensity: 9, layers: 8 },
      { label: "Drop", bars: 4, intensity: 5, layers: 2 },
    ]);
    expect(reading.buildCount).toBe(1);
    expect(reading.contrast.intensity.perBuild[0].deltaToNext).toBe(-4);
    expect(reading.contrast.intensity.perBuild[0].directionToNext).toBe(
      "falling",
    );
    expect(reading.length.measures.bars.buildVsMeanDrop).toBe(2);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).not.toContain("intensity-rises-to-next");
    expect(shapeIds).not.toContain("layers-rise-to-next");
    expect(shapeIds).toContain("every-build-before-drop");
  });
});

describe("placement shapes", () => {
  it("a build opening and closing, with runs", () => {
    const reading = describeBuild([
      "Build:4", "Build:4", "Verse:16", "Build:4", "Build:4",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.builds[0].opensSong).toBe(true);
    expect(reading.placement.builds[3].closesSong).toBe(true);
    expect(reading.placement.builds[1].runLength).toBe(2);
    expect(reading.placement.builds[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("build-opens-song");
    expect(shapeIds).toContain("build-closes-song");
    expect(shapeIds).toContain("opening-build-run");
    expect(shapeIds).toContain("closing-build-run");
    expect(shapeIds).toContain("consecutive-builds");
  });

  it("a single build as the only section", () => {
    const reading = describeBuild([{ label: "Build", bars: 4 }]);
    expect(reading.buildCount).toBe(1);
    expect(reading.placement.builds[0].positionShare).toBeNull();
    expect(reading.placement.builds[0].zone).toBeNull();
    expect(reading.placement.gaps).toEqual([]);
    expect(reading.placement.meanGapSections).toBeNull();
    expect(reading.placement.gapsEvenlySpaced).toBeNull();
    expect(reading.returns.allReturnsExact).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain("build-only-section");
    expect(reading.shapes.map((s) => s.id)).toContain("single-build");
  });

  it("empty input", () => {
    const reading = describeBuild([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.buildCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
    expect(buildZoneOf(0)).toBe("opening-third");
    expect(buildZoneOf(0.5)).toBe("middle-third");
    expect(buildZoneOf(1)).toBe("closing-third");
  });

  it("gap lengths expand stated repeats between builds", () => {
    const reading = describeBuild([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8, repeatCount: 2 },
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Drop", bars: 8 },
    ]);
    const gap = reading.placement.gaps[0];
    expect(gap.sectionsBetween).toBe(2);
    expect(gap.playedSectionsBetween).toBe(3);
    expect(gap.playedBarsBetween).toBe(32); // 8x2 + 16
    expect(reading.placement.builds[1].playedBarsBefore).toBe(52);
    expect(reading.placement.builds[1].playedSectionsBefore).toBe(5);
  });

  it("evenly spaced returns need two equal gaps", () => {
    const reading = describeBuild([
      "Verse:16", "Build:4", "Drop:8", "Verse:16", "Build:4",
      "Drop:8", "Verse:16", "Build:4", "Drop:8",
    ]);
    expect(reading.placement.gaps.map((g) => g.sectionsBetween)).toEqual([
      2, 2,
    ]);
    expect(reading.placement.gapsEvenlySpaced).toBe(true);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("evenly-spaced-returns");
    expect(shapeIds).toContain("every-build-before-drop");
    expect(shapeIds).toContain("every-drop-after-build");
  });
});

describe("parsing", () => {
  it("structure text", () => {
    const parsed = parseBuildText("Verse:16, Build:4 x2, Drop:8");
    expect(parsed).toEqual([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4, repeatCount: 2 },
      { label: "Drop", bars: 8 },
    ]);
    const reading = describeBuild(
      "Intro, Verse, Pre-Chorus, Chorus, Verse, Build, Drop",
    );
    expect(reading.buildCount).toBe(1);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "pre-chorus", "chorus", "verse", "build", "drop",
    ]);
  });

  it("a lyric document keeps pre-chorus and chorus distinct", () => {
    const document = [
      "city lights are waking",
      "",
      "[Verse 1]",
      "we walked the river road",
      "",
      "[Pre-Chorus]",
      "hold the light is near",
      "",
      "[Build]",
      "hold the light is lifting",
      "",
      "CHORUS:",
      "hold the light tonight",
      "",
      "[Final Build (8 bars)]",
      "hold the light is lifting",
    ].join("\n");
    const parsed = parseBuildDocument(document);
    expect(parsed.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Pre-Chorus", "Build", "CHORUS",
      "Final Build",
    ]);
    const reading = describeBuild(parsed);
    expect(reading.buildCount).toBe(2);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.builds[1].bars).toBe(8);
    expect(reading.returns.exactReturns).toBe(1);
    expect(normalizeBuildWords("Hold, the LIGHT!")).toEqual([
      "hold", "the", "light",
    ]);
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lengths report the known part only", () => {
    const reading = describeBuild([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Drop" },
      { label: "Verse", bars: 16 },
      { label: "Build" },
      { label: "Drop", bars: 8 },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.buildComplete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.buildTotal).toBeNull();
    expect(bars.playedBuildTotal).toBeNull();
    expect(bars.knownTotal).toBe(44);
    expect(bars.knownBuildTotal).toBe(4);
    expect(bars.buildShareOfKnown).toBe(0.0909); // 4/44
    expect(bars.buildShareOfTotal).toBeNull();
    expect(bars.statedBuilds).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
    expect(reading.returns.returns[1].vsFirst?.barsDifference).toBeNull();
  });

  it("seconds routes: stated, beats, bars, and none", () => {
    const reading = describeBuild(
      [
        { label: "Build", durationSeconds: 7.5 },
        { label: "Drop" },
        { label: "Build", beats: 16, bpm: 128 },
        { label: "Drop" },
        { label: "Build", bars: 4 },
        { label: "Drop" },
        { label: "Build", bars: 4, bpm: 128 },
      ],
      { beatsPerBar: 4 },
    );
    expect(reading.length.buildSeconds).toEqual([
      { buildOrdinal: 0, sectionIndex: 0, seconds: 7.5, source: "stated" },
      {
        buildOrdinal: 1, sectionIndex: 2, seconds: 7.5,
        source: "beats-at-stated-tempo",
      },
      {
        buildOrdinal: 3, sectionIndex: 6, seconds: 7.5,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("no non-build wording: echo is unstated, not zero", () => {
    const reading = describeBuild([
      { label: "Build", text: "hold the light" },
      { label: "Build", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.buildOnlyWordCount).toBeNull();
    expect(reading.wording.dropSharedWordCount).toBeNull();
    expect(reading.wording.chorusSharedWordCount).toBeNull();
    expect(reading.wording.echoedWords).toEqual([]);
    expect(reading.wording.perBuild[0].echoedDistinctWords).toBeNull();
    expect(
      reading.assumptions.some((a) => a.includes("No non-build")),
    ).toBe(true);
  });

  it("no drop wording: drop sharing is unstated beside echo", () => {
    const reading = describeBuild([
      { label: "Verse", text: "we hold the road" },
      { label: "Build", text: "hold the light" },
      { label: "Drop", bars: 8 },
    ]);
    expect(reading.wording.echoedWordCount).toBe(2); // hold, the
    expect(reading.wording.dropSharedWordCount).toBeNull();
    expect(reading.wording.perBuild[0].dropSharedDistinctWords).toBeNull();
    expect(reading.wording.perBuild[0].nextSharedDistinctWords).toBeNull();
  });

  it("a build with no stated wording is described that way", () => {
    const reading = describeBuild([
      { label: "Verse", text: "hold the light" },
      { label: "Build", bars: 4 },
      { label: "Drop", text: "hold the light" },
    ]);
    expect(reading.wording.buildsWithoutStatedWording).toBe(1);
    expect(reading.wording.perBuild[0].words).toBe(0);
    expect(reading.wording.perBuild[0].openingLine).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "build-without-stated-wording",
    );
    expect(reading.label).not.toContain("instrumental");
  });

  it("key spellings, enharmonic relations, and a bare tonic", () => {
    expect(parseBuildKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parseBuildKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parseBuildKey("A")?.mode).toBeNull();
    expect(parseBuildKey("not a key")).toBeNull();
    const reading = describeBuild([
      { label: "Verse", key: "Eb major" },
      { label: "Build", key: "Eb major", chords: ["Eb", "Bb"] },
      { label: "Drop", key: "Eb major" },
      { label: "Verse", key: "D# major" },
      { label: "Build", key: "D# major", chords: ["D#", "A#"] },
    ]);
    const detail = reading.harmony.perBuildKey[1];
    expect(detail.relationToFirstBuild).toBe("enharmonic-tonic");
    expect(detail.tonicShiftFromFirstBuild).toBe(0);
    expect(detail.relationToPrevious).toBe("same-as-written");
    expect(reading.returns.returns[1].vsFirst?.chordSequenceRelation).toBe(
      "same-identities",
    );
    expect(reading.harmony.returnsDifferentTonicFromFirst).toBe(0);
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describeBuild(
      [
        { label: "Verse", bars: 16, startBar: 5 },
        {
          label: "Build", bars: 4, startBar: 21, startBeat: 80,
          startSeconds: 37.5,
        },
      ],
      { songBars: 80, songBeats: 320, songDurationSeconds: 150 },
    );
    const placement = reading.placement.builds[0];
    expect(placement.startShareOfSongBars).toBe(0.25); // (21-1)/80
    expect(placement.startShareOfSongBeats).toBe(0.25);
    expect(placement.startShareOfSongSeconds).toBe(0.25);
    const unstated = describeBuild([{ label: "Build", startBar: 21 }]);
    expect(unstated.placement.builds[0].startShareOfSongBars).toBeNull();
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describeBuild(SONG, {
      ...OPTIONS,
      phraseWordLengths: [1, 2, 9],
    });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(
      reading.assumptions.some((a) => a.includes("outside 2–8")),
    ).toBe(true);
  });

  it("no stated title leaves the title reading unstated", () => {
    const title = describeBuild(SONG).wording.title;
    expect(title.title).toBeNull();
    expect(title.titleWords).toEqual([]);
    expect(title.titleWordsInBuilds).toBeNull();
    expect(title.titlePhraseInBuild).toBeNull();
    expect(title.buildsWithTitlePhrase).toBeNull();
  });

  it("build material stated earlier outside a build", () => {
    const reading = describeBuild([
      {
        label: "Pre-Chorus", text: "hold the light is lifting",
        chords: ["Am", "G"],
      },
      { label: "Verse", text: "we are coming home" },
      {
        label: "Build", text: "hold the light is lifting",
        chords: ["Am", "G"],
      },
    ]);
    const echo = reading.materialEchoes[0];
    expect(echo.exactWordingEchoCount).toBe(1);
    expect(echo.exactWordingEchoes[0].label).toBe("Pre-Chorus");
    expect(echo.exactWordingEchoes[0].kind).toBe("pre-chorus");
    expect(echo.chordSequenceEchoCount).toBe(1);
    // The pre-chorus carrying the material stays a pre-chorus.
    expect(reading.buildCount).toBe(1);
    expect(reading.context.preChorusCount).toBe(1);
  });

  it("a stated layer count beside named instruments is noted", () => {
    const reading = describeBuild([
      {
        label: "Build", bars: 4, layers: 9,
        instruments: ["piano", "drums", "strings"],
      },
    ]);
    expect(reading.builds[0].layerCount).toBe(3);
    expect(reading.builds[0].layerCountSource).toBe("instruments");
    expect(
      reading.assumptions.some((a) => a.includes("layer count")),
    ).toBe(true);
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describeBuild([
      "Build:4",
      42,
      "",
      {},
      { text: "hold the light" },
    ]);
    expect(reading.sectionCount).toBe(2);
    expect(reading.buildCount).toBe(1);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].given).toBe("42");
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.sections[1].kind).toBe("unlabeled");
    expect(reading.sections[1].isBuild).toBe(false);
  });

  it("unusable stated values read as unstated and are named", () => {
    const reading = describeBuild([
      { label: "Build", bars: -4, repeatCount: 0, key: "banana" },
    ]);
    expect(reading.builds[0].bars).toBeNull();
    expect(reading.builds[0].repeatCount).toBe(1);
    expect(reading.builds[0].key).toBe("banana");
    expect(reading.builds[0].parsedKey).toBeNull();
    expect(reading.assumptions.length).toBeGreaterThan(0);
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_BUILD_SECTIONS + 5 },
      () => "Build:4",
    );
    const reading = describeBuild(many);
    expect(reading.requestedSections).toBe(MAX_BUILD_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_BUILD_SECTIONS);
    const longText = Array.from(
      { length: MAX_BUILD_WORDS_PER_SECTION + 10 },
      () => "light",
    ).join(" ");
    const wordy = describeBuild([{ label: "Build", text: longText }]);
    expect(wordy.builds[0].words).toHaveLength(MAX_BUILD_WORDS_PER_SECTION);
    expect(wordy.builds[0].statedWordCount).toBe(
      MAX_BUILD_WORDS_PER_SECTION + 10,
    );
    expect(wordy.builds[0].wordsTruncated).toBe(true);
  });
});

describe("expansion and comparison", () => {
  it("expandBuildRepeats lists played sections, kinds unchanged", () => {
    const expanded = expandBuildRepeats([
      { label: "Pre-Chorus", bars: 4, repeatCount: 2 },
      { label: "Build", bars: 4, repeatCount: 2 },
      { label: "Drop", bars: 8 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Pre-Chorus", "Pre-Chorus", "Build", "Build", "Drop",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("5 played sections");
    expect(expanded.description).toContain("2 of them build plays");
    // The repeated pre-chorus is still not a build after expansion.
    const reread = describeBuild(expanded.sections);
    expect(reread.buildCount).toBe(2);
    expect(reread.context.preChorusCount).toBe(2);
  });

  it("compareBuilds across the two fixtures", () => {
    const comparison = compareBuilds(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([12, 6]);
    expect(comparison.buildCounts).toEqual([3, 2]);
    expect(comparison.sameBuildCount).toBe(false);
    expect(comparison.expandedBuildCounts).toEqual([3, 3]);
    expect(comparison.firstBuildPositionShares.first).toBe(0.1818);
    expect(comparison.firstBuildPositionShares.second).toBe(0.2);
    expect(comparison.firstBuildPositionShares.difference).toBe(0.0182);
    expect(comparison.knownBuildBars).toEqual({
      first: 16, second: 12, difference: -4,
    });
    expect(comparison.knownPlayedBuildBars).toEqual({
      first: 16, second: 20, difference: 4,
    });
    expect(comparison.buildsBeforeDrop).toEqual([3, 0]);
    expect(comparison.buildsBeforeChorus).toEqual([0, 1]);
    expect(comparison.exactReturns).toEqual([2, 0]);
    expect(comparison.variedReturns).toEqual([0, 1]);
    expect(comparison.previousKindBeforeFirstBuild).toEqual([
      "verse", "verse",
    ]);
    expect(comparison.nextKindAfterFirstBuild).toEqual(["drop", "verse"]);
    expect(comparison.shapesOnlyFirst).toContain("exact-returns");
    expect(comparison.shapesOnlySecond).toContain("varied-return");
    expect(comparison.label).toContain("neither graded");
  });

  it("shared build-only words across two songs", () => {
    const comparison = compareBuilds(
      [
        { label: "Verse", text: "we walked" },
        { label: "Build", text: "hold the light is lifting" },
      ],
      [
        { label: "Verse", text: "we crossed" },
        { label: "Build", text: "hold the fire is lifting" },
      ],
    );
    expect(comparison.sharedBuildOnlyWords).toEqual([
      "hold", "is", "lifting", "the",
    ]);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describeBuild(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_BUILD_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_BUILD_SHAPES.map((shape) => shape.id);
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
    expect(describeBuild(SONG, OPTIONS)).toEqual(describeBuild(SONG, OPTIONS));
    expect(describeBuild(VARIED)).toEqual(describeBuild(VARIED));
    expect(JSON.stringify(SONG)).toBe(snapshot);
  });
});
