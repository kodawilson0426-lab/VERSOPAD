// Pre-chorus-depth tests (wave 28, lane 6).
// Fixtures are hand-computed: a nine-section song with two exact
// pre-choruses (the second labeled "Build-up to Chorus"), a varied
// return with a stated repeat and key/voice change, generic build /
// verse-before-chorus / hook / refrain never promoted, stated kinds
// winning over labels in both directions, parsing, unstated
// channels staying unstated, unread input, caps, expansion, and
// comparison. Written and played totals are kept apart throughout.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_PRECHORUS_SECTIONS,
  MAX_PRECHORUS_WORDS_PER_SECTION,
  NAMED_PRECHORUS_SHAPES,
  comparePreChoruses,
  describePreChorus,
  expandPreChorusRepeats,
  isBuildLabel,
  isBuildUpToChorusLabel,
  isChorusLabel,
  isPreChorusLabel,
  isVerseLabel,
  normalizePreChorusWords,
  parsePreChorusDocument,
  parsePreChorusKey,
  parsePreChorusText,
  preChorusZoneOf,
  type PreChorusSectionObject,
} from "../src/music/prechorusDepth";
import { errorLanguageIn } from "../src/engine/gates";

const PRE_TEXT = "and the dark is lifting";
const CHORUS_TEXT = "hold the light hold the light\nwe are coming home";

const preSection = (
  label: string,
  chorusIntensity: number,
): PreChorusSectionObject[] => [
  {
    label, bars: 4, intensity: 6, bpm: 100, key: "C major",
    chords: ["Am", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    cues: ["rising strings"], text: PRE_TEXT,
  },
  {
    label: "Chorus", bars: 8, intensity: chorusIntensity, bpm: 100,
    key: "C major", chords: ["F", "G", "C"], voice: "group",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: CHORUS_TEXT,
  },
];

const SONG: PreChorusSectionObject[] = [
  {
    label: "Intro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are waking",
  },
  {
    label: "Verse 1", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we walked the river road",
  },
  ...preSection("Pre-Chorus", 7),
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we crossed the river road",
  },
  ...preSection("Build-up to Chorus", 8),
  {
    label: "Bridge", bars: 8, intensity: 9, bpm: 110, key: "A minor",
    chords: ["Am", "E", "F"], voice: "lead",
    instruments: ["piano", "guitar"],
    text: "let the dark teach us",
  },
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Dark Is Lifting" };

const VARIED: PreChorusSectionObject[] = [
  { label: "Verse 1", bars: 16, text: "we walked the river road" },
  {
    label: "Pre-Chorus", bars: 4, key: "C major", chords: ["Am", "G"],
    voice: "lead", intensity: 5, text: PRE_TEXT,
  },
  { label: "Chorus", bars: 8, text: CHORUS_TEXT },
  { label: "Verse 2", bars: 16, text: "we crossed the river road" },
  {
    label: "Pre-Chorus 2", bars: 8, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 7, repeatCount: 2,
    text: "and the dark is lifting tonight",
  },
  { label: "Chorus", bars: 8, text: CHORUS_TEXT },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the nine-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describePreChorus(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(9);
    expect(reading.preChorusCount).toBe(2);
    expect(reading.expandedSectionCount).toBe(9);
    expect(reading.expandedPreChorusCount).toBe(2);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "pre-chorus", "chorus", "verse", "pre-chorus",
      "chorus", "bridge", "outro",
    ]);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.chorusCount).toBe(2);
    expect(reading.context.buildCount).toBe(0);
    expect(reading.context.buildUpToChorusLabelCount).toBe(1);
    expect(reading.context.preChorusLabels).toEqual([
      "Pre-Chorus", "Build-up to Chorus",
    ]);
    const first = reading.placement.preChoruses[0];
    expect(first.sectionIndex).toBe(2);
    expect(first.sectionsBefore).toBe(2);
    expect(first.sectionsAfter).toBe(6);
    expect(first.positionShare).toBe(0.25);
    expect(first.zone).toBe("opening-third");
    expect(first.previous?.label).toBe("Verse 1");
    expect(first.next?.label).toBe("Chorus");
    expect(first.previousIsVerse).toBe(true);
    expect(first.nextIsChorus).toBe(true);
    expect(first.versePreChorusChorus).toBe(true);
    expect(first.sectionsToNextChorus).toBe(0);
    expect(first.nearestVerseBefore).toEqual({
      sectionIndex: 1, label: "Verse 1", sectionsBetween: 0,
    });
    expect(first.playedBarsBefore).toBe(20); // 4 + 16
    expect(first.versesBefore).toBe(1);
    expect(first.chorusesAfter).toBe(2);
    const second = reading.placement.preChoruses[1];
    expect(second.positionShare).toBe(0.625);
    expect(second.zone).toBe("middle-third");
    expect(second.buildUpToChorusLabel).toBe(true);
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 1, "middle-third": 1, "closing-third": 0,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(2);
    expect(reading.placement.sectionsAfterLast).toBe(3); // chorus, bridge, outro
    expect(reading.placement.preChorusShareOfSections).toBe(0.2222);
    expect(reading.label).toContain("position 3 of 9");
    expect(reading.label).toContain("between Verse 1 and Chorus");
    expect(reading.label).toContain("2 verse–pre-chorus–chorus arrivals");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between returns", () => {
    const placement = describePreChorus(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(1);
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].kindsBetween).toEqual(["chorus", "verse"]);
    expect(placement.gaps[0].playedBarsBetween).toBe(24); // 8 + 16
    expect(placement.gaps[0].chorusesBetween).toBe(1);
    expect(placement.gaps[0].versesBetween).toBe(1);
    expect(placement.meanGapSections).toBe(2);
    expect(placement.gapsEvenlySpaced).toBe(true);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
    // One gap only: the evenly-spaced shape needs at least two.
    expect(describePreChorus(SONG, OPTIONS).shapes.map((s) => s.id))
      .not.toContain("evenly-spaced-returns");
  });

  it("written totals and shares; played equals written with no repeats", () => {
    const length = describePreChorus(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.preChorusComplete).toBe(true);
    expect(bars.total).toBe(72);
    expect(bars.preChorusTotal).toBe(8);
    expect(bars.playedTotal).toBe(72);
    expect(bars.playedPreChorusTotal).toBe(8);
    expect(bars.preChorusShareOfTotal).toBe(0.1111); // 8/72
    expect(bars.meanPreChorus).toBe(4);
    expect(bars.medianPreChorus).toBe(4);
    expect(bars.preChorusVsMeanVerse).toBe(0.25); // 4 against 16
    expect(bars.preChorusVsMeanChorus).toBe(0.5); // 4 against 8
    expect(bars.preChorusVsMeanBuild).toBeNull();
    expect(bars.preChorusValues).toEqual([4, 4]);
    expect(length.measures.words.total).toBe(53);
    expect(length.measures.words.preChorusTotal).toBe(10);
    expect(length.measures.lines.total).toBe(11);
    expect(length.measures.lines.preChorusTotal).toBe(2);
    expect(length.fourBarCount).toBe(2);
    expect(length.barLengthUses).toEqual([{ bars: 4, count: 2 }]);
    expect(length.playedBarsBeforeFirstPreChorus).toBe(20);
    expect(length.playedBarsFirstPreChorusToNextChorus).toBe(12);
    // 4 bars x 4 beats at 100 bpm = 9.6 seconds, labeled derived.
    expect(length.preChorusSeconds).toEqual([
      {
        preChorusOrdinal: 0, sectionIndex: 2, seconds: 9.6,
        source: "bars-at-stated-tempo",
      },
      {
        preChorusOrdinal: 1, sectionIndex: 5, seconds: 9.6,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("wording echo, neighbor sharing, repeated phrases, and the title", () => {
    const wording = describePreChorus(SONG, OPTIONS).wording;
    expect(wording.preChorusesWithWording).toBe(2);
    expect(wording.preChorusesWithoutStatedWording).toBe(0);
    expect(wording.totalPreChorusWords).toBe(10);
    expect(wording.distinctPreChorusWords).toBe(5);
    // Echoed from the rest: the, dark.
    expect(wording.echoedWordCount).toBe(2);
    expect(wording.preChorusOnlyWordCount).toBe(3);
    expect(wording.echoedWordShare).toBe(0.4); // 2/5
    expect(wording.echoedTokenShare).toBe(0.4); // 4/10
    expect(wording.repeatedWordCount).toBe(5);
    expect(wording.mostRepeatedWord).toEqual({ word: "and", count: 2 });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "and the dark is", words: 4, count: 2,
    });
    const detail = wording.perPreChorus[0];
    expect(detail.words).toBe(5);
    expect(detail.lines).toBe(1);
    expect(detail.openingLine).toBe(PRE_TEXT);
    expect(detail.echoedDistinctWords).toBe(2);
    expect(detail.sharedDistinctWithPreviousVerse).toBe(1); // the
    expect(detail.sharedDistinctWithNextChorus).toBe(1); // the
    expect(detail.sharedShareWithNextChorus).toBe(0.2);
    expect(detail.sharedWordsWithNextChorus).toEqual(["the"]);
    // The build-up-to-chorus return echoes the first exact text.
    expect(wording.perPreChorus[1].exactEchoCount).toBe(1);
    expect(wording.perPreChorus[1].exactNonPreChorusEchoCount).toBe(0);
    const title = wording.title;
    expect(title.titleWords).toEqual(["dark", "is", "lifting"]);
    expect(title.titleWordsInPreChoruses).toBe(3);
    expect(title.titleWordShareInPreChoruses).toBe(1);
    expect(title.titlePhraseInPreChorus).toBe(true);
    expect(title.preChorusesWithTitlePhrase).toBe(2);
  });

  it("key, chords, intensity, voice, instruments, cues", () => {
    const reading = describePreChorus(SONG, OPTIONS);
    const harmony = reading.harmony;
    expect(harmony.preChorusesStatingKey).toBe(2);
    expect(harmony.perPreChorusKey[0].stated).toBe("C major");
    expect(harmony.perPreChorusKey[0].relationToPrevious).toBe(
      "same-as-written",
    );
    expect(harmony.perPreChorusKey[0].relationToFollowingChorus).toBe(
      "same-as-written",
    );
    expect(harmony.returnsDifferentTonicFromFirst).toBe(0);
    expect(harmony.distinctPreChorusChords).toBe(2); // Am, G
    expect(harmony.perPreChorusChords[0].chords).toEqual(["Am", "G"]);
    expect(harmony.perPreChorusChords[0].sharedSymbols).toEqual(["Am", "G"]);
    expect(harmony.perPreChorusChords[0].preChorusOnlySymbols).toEqual([]);
    expect(
      harmony.perPreChorusChords[0].sharedIdentitiesWithNextChorus,
    ).toBe(1); // G
    const contrast = reading.contrast;
    expect(contrast.intensity.preChorusMean).toBe(6);
    expect(contrast.intensity.verseMean).toBe(4);
    expect(contrast.intensity.chorusMean).toBe(7.5);
    expect(contrast.intensity.perPreChorus[0].deltaFromPrevious).toBe(2);
    expect(contrast.intensity.perPreChorus[0].deltaToFollowingChorus).toBe(1);
    expect(contrast.intensity.perPreChorus[1].deltaToFollowingChorus).toBe(2);
    expect(contrast.intensity.meanDeltaToFollowingChorus).toBe(1.5);
    expect(contrast.intensity.intoChorusRising).toBe(2);
    expect(contrast.voice.distinctPreChorusValues).toEqual(["lead"]);
    expect(contrast.voice.preChorusesWithPreChorusOnlyValue).toBe(0);
    expect(contrast.voice.perPreChorus[0].relationToFollowingChorus).toBe(
      "different",
    );
    expect(contrast.layers.preChorusMean).toBe(3);
    expect(contrast.instruments.distinctPreChorusNames).toBe(3);
    expect(
      contrast.instruments.perPreChorus[0].enteringFromPrevious,
    ).toEqual([]);
    expect(
      contrast.instruments.perPreChorus[0].enteringIntoFollowingChorus,
    ).toEqual(["bass"]);
    expect(contrast.cues.nameUses).toEqual([
      { name: "rising strings", count: 2 },
    ]);
  });

  it("neighbors, exact returns, and shapes", () => {
    const reading = describePreChorus(SONG, OPTIONS);
    const neighbors = reading.neighbors;
    expect(neighbors.preChorusesAfterVerse).toBe(2);
    expect(neighbors.preChorusesBeforeChorus).toBe(2);
    expect(neighbors.versePreChorusChorusArrivals).toBe(2);
    expect(neighbors.chorusesPrecededByPreChorus).toBe(2);
    expect(neighbors.shareOfChorusesPrecededByPreChorus).toBe(1);
    expect(neighbors.versesFollowedByPreChorus).toBe(2);
    expect(neighbors.shareOfVersesFollowedByPreChorus).toBe(1);
    expect(neighbors.previousKindUses.map((u) => u.kind)).toEqual(["verse"]);
    expect(neighbors.nextKindUses.map((u) => u.kind)).toEqual(["chorus"]);
    const returns = reading.returns;
    expect(returns.exactReturns).toBe(1);
    expect(returns.variedReturns).toBe(0);
    expect(returns.allReturnsExact).toBe(true);
    expect(returns.distinctExactTexts).toBe(1);
    expect(returns.sameBarsAsFirstCount).toBe(1);
    expect(returns.returns[0].vsFirst).toBeNull();
    expect(returns.returns[1].vsFirst?.wordingRelation).toBe("exact");
    expect(returns.returns[1].vsFirst?.labelRelation).toBe(
      "different-label",
    );
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("multiple-pre-choruses");
    expect(shapeIds).toContain("verse-prechorus-chorus-arrival");
    expect(shapeIds).toContain("every-chorus-preceded-by-pre-chorus");
    expect(shapeIds).toContain("every-pre-chorus-before-chorus");
    expect(shapeIds).toContain("every-pre-chorus-after-verse");
    expect(shapeIds).toContain("build-up-to-chorus-label");
    expect(shapeIds).toContain("exact-returns");
    expect(shapeIds).toContain("four-bar-pre-chorus");
    expect(shapeIds).toContain("title-phrase-in-pre-chorus");
    expect(shapeIds).toContain("intensity-rises-into-chorus");
    expect(shapeIds).not.toContain("generic-build-beside-pre-chorus");
    expect(shapeIds).not.toContain("varied-return");
  });
});

describe("a varied return with a stated repeat", () => {
  it("variation against the first pre-chorus, as written", () => {
    const reading = describePreChorus(VARIED);
    expect(reading.preChorusCount).toBe(2);
    expect(reading.expandedPreChorusCount).toBe(3); // 1 + x2
    expect(reading.expandedSectionCount).toBe(8);
    expect(reading.preChoruses[1].variant).toBe(2);
    const vsFirst = reading.returns.returns[1].vsFirst;
    expect(vsFirst?.wordingRelation).toBe("shared-words");
    expect(vsFirst?.sharedDistinctWords).toBe(5);
    expect(vsFirst?.addedDistinctWords).toEqual(["tonight"]);
    expect(vsFirst?.droppedDistinctWords).toEqual([]);
    expect(vsFirst?.wordEditDistance).toBe(1);
    expect(vsFirst?.commonOpeningWords).toBe(5);
    expect(vsFirst?.barsDifference).toBe(4); // 8 - 4
    expect(vsFirst?.repeatCountDifference).toBe(1);
    expect(vsFirst?.keyRelation).toBe("different-tonic");
    expect(vsFirst?.tonicShiftFromReference).toBe(2); // C up to D
    expect(vsFirst?.chordSequenceRelation).toBe("no-shared-chords");
    expect(vsFirst?.voiceRelation).toBe("different");
    expect(vsFirst?.intensityDifference).toBe(2);
    expect(reading.returns.variedReturns).toBe(1);
    expect(reading.returns.allReturnsExact).toBe(false);
    expect(reading.returns.longerThanFirstCount).toBe(1);
    expect(reading.returns.distinctExactTexts).toBe(2);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("varied-return");
    expect(shapeIds).toContain("final-pre-chorus-longer");
    expect(shapeIds).toContain("pre-chorus-stated-repeat");
    expect(shapeIds).toContain("key-change-return");
    expect(shapeIds).toContain("voice-change-return");
  });

  it("written and played totals stay separate", () => {
    const bars = describePreChorus(VARIED).length.measures.bars;
    expect(bars.total).toBe(64); // 16+4+8+16+8+8+4
    expect(bars.preChorusTotal).toBe(12); // 4+8 written
    expect(bars.playedTotal).toBe(72); // second pre-chorus played twice
    expect(bars.playedPreChorusTotal).toBe(20); // 4 + 16
    expect(bars.preChorusShareOfTotal).toBe(0.1875); // 12/64
    expect(bars.playedPreChorusShareOfTotal).toBe(0.2778); // 20/72
    const placement = describePreChorus(VARIED).placement;
    expect(placement.preChorusShareOfSections).toBe(0.2857); // 2/7
    expect(placement.playedPreChorusShare).toBe(0.375); // 3/8
    expect(placement.gaps[0].kindsBetween).toEqual(["chorus", "verse"]);
    expect(placement.gaps[0].playedBarsBetween).toBe(24);
  });

  it("a normalized-equal return differs only as written", () => {
    const reading = describePreChorus([
      { label: "Pre-Chorus", text: "And the dark is lifting!" },
      { label: "Chorus", text: "hold the light" },
      { label: "Pre-Chorus", text: "and  the dark is lifting" },
    ]);
    const vsFirst = reading.returns.returns[1].vsFirst;
    expect(vsFirst?.wordingRelation).toBe("normalized-equal");
    expect(vsFirst?.wordEditDistance).toBe(0);
    expect(reading.returns.allReturnsExact).toBe(false);
    expect(reading.returns.allReturnsNormalizedEqual).toBe(true);
    expect(reading.returns.distinctExactTexts).toBe(2);
    expect(reading.returns.distinctNormalizedTexts).toBe(1);
  });
});

describe("only labeled pre-choruses count", () => {
  it("a verse before a chorus is never promoted by position", () => {
    const reading = describePreChorus([
      { label: "Verse 1", bars: 16, intensity: 4, text: PRE_TEXT },
      { label: "Chorus", bars: 8, intensity: 9, text: CHORUS_TEXT },
      { label: "Verse 2", bars: 16, intensity: 4, text: PRE_TEXT },
      { label: "Chorus", bars: 8, intensity: 9, text: CHORUS_TEXT },
    ]);
    expect(reading.preChorusCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "verse", "chorus", "verse", "chorus",
    ]);
    expect(reading.placement.preChoruses).toEqual([]);
    expect(reading.placement.firstPositionShare).toBeNull();
    expect(reading.neighbors.chorusesPrecededByPreChorus).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-pre-chorus"]);
    expect(reading.label).toContain("nothing was promoted");
  });

  it("a generic build, hook, refrain, and post-chorus keep their kinds", () => {
    const reading = describePreChorus([
      { label: "Verse", bars: 16 },
      { label: "Build", bars: 4 },
      { label: "Buildup", bars: 4 },
      { label: "Riser", bars: 2 },
      { label: "Hook", bars: 8 },
      { label: "Refrain", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Chorus", bars: 8 },
    ]);
    expect(reading.preChorusCount).toBe(0);
    expect(reading.context.buildCount).toBe(3);
    expect(reading.context.hookCount).toBe(1);
    expect(reading.context.refrainCount).toBe(1);
    expect(reading.context.postChorusCount).toBe(1);
    expect(reading.length.measures.bars.preChorusTotal).toBeNull();
    expect(reading.length.measures.bars.knownPreChorusTotal).toBe(0);
  });

  it("a generic build beside a pre-chorus is counted beside it", () => {
    const reading = describePreChorus([
      "Verse:16", "Build:4", "Pre-Chorus:4", "Chorus:8",
    ]);
    expect(reading.preChorusCount).toBe(1);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.placement.preChoruses[0].previous?.kind).toBe("build");
    expect(reading.placement.preChoruses[0].nearestBuildBefore)
      .toEqual({ sectionIndex: 1, label: "Build", sectionsBetween: 0 });
    expect(reading.neighbors.preChorusesAfterBuild).toBe(1);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "generic-build-beside-pre-chorus",
    );
  });

  it("repetition and rising intensity alone never promote a section", () => {
    const reading = describePreChorus([
      { label: "Rain Room", intensity: 6, text: PRE_TEXT },
      { label: "Chorus", intensity: 9, text: CHORUS_TEXT },
      { label: "Rain Room", intensity: 7, text: PRE_TEXT },
      { text: PRE_TEXT },
    ]);
    expect(reading.preChorusCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "custom", "chorus", "custom", "unlabeled",
    ]);
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describePreChorus([
      { label: "Verse", kind: "pre-chorus", bars: 4 },
      { label: "Pre-Chorus", kind: "chorus", bars: 8 },
      { label: "Build-up to Chorus", kind: "verse", bars: 16 },
      { label: "Rain Room", kind: "build-up-to-chorus", bars: 4 },
    ]);
    expect(reading.preChorusCount).toBe(2);
    expect(reading.preChoruses.map((s) => s.label)).toEqual([
      "Verse", "Rain Room",
    ]);
    expect(reading.preChoruses[0].verseLabel).toBe(true);
    expect(reading.preChoruses[0].kindSource).toBe("stated");
    expect(reading.sections[1].isPreChorus).toBe(false);
    expect(reading.sections[1].kind).toBe("chorus");
    expect(reading.sections[2].kind).toBe("verse");
    expect(reading.context.buildUpToChorusLabelCount).toBe(0);
    expect(reading.context.buildUpToChorusLabelOtherKindCount).toBe(1);
    expect(reading.length.measures.bars.preChorusTotal).toBe(8);
    // The pre-chorus is never folded into verse or chorus counts.
    expect(reading.context.verseCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
  });

  it("label spellings are kept verbatim and share the kind", () => {
    expect(isPreChorusLabel("Pre-Chorus")).toBe(true);
    expect(isPreChorusLabel("Prechorus")).toBe(true);
    expect(isPreChorusLabel("Pre Chorus 2")).toBe(true);
    expect(isPreChorusLabel("Final Pre-Chorus")).toBe(true);
    expect(isPreChorusLabel("Lift")).toBe(true);
    expect(isPreChorusLabel("Build-up to Chorus")).toBe(true);
    expect(isPreChorusLabel("Buildup into the Chorus")).toBe(true);
    expect(isPreChorusLabel("Chorus Build-up")).toBe(true);
    expect(isPreChorusLabel("Build")).toBe(false);
    expect(isPreChorusLabel("Buildup")).toBe(false);
    expect(isPreChorusLabel("Verse")).toBe(false);
    expect(isPreChorusLabel("Chorus")).toBe(false);
    expect(isBuildUpToChorusLabel("Final Build-up to Chorus 2")).toBe(true);
    expect(isBuildUpToChorusLabel("Build-up")).toBe(false);
    expect(isBuildLabel("Riser")).toBe(true);
    expect(isBuildLabel("Build-up to Chorus")).toBe(false);
    expect(isVerseLabel("Verse 2")).toBe(true);
    expect(isChorusLabel("Final Chorus")).toBe(true);
    const reading = describePreChorus([
      "Pre-Chorus:4", "Chorus:8", "Lift:4", "Chorus:8",
    ]);
    expect(reading.preChoruses.map((s) => s.label)).toEqual([
      "Pre-Chorus", "Lift",
    ]);
    expect(reading.context.preChorusLabels).toEqual(["Pre-Chorus", "Lift"]);
  });
});

describe("placement shapes", () => {
  it("a pre-chorus opening and closing, with runs", () => {
    const reading = describePreChorus([
      "Pre-Chorus:4", "Pre-Chorus:4", "Verse:16",
      "Pre-Chorus:4", "Pre-Chorus:4",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.preChoruses[0].opensSong).toBe(true);
    expect(reading.placement.preChoruses[3].closesSong).toBe(true);
    expect(reading.placement.preChoruses[1].runLength).toBe(2);
    expect(reading.placement.preChoruses[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("pre-chorus-opens-song");
    expect(shapeIds).toContain("pre-chorus-closes-song");
    expect(shapeIds).toContain("consecutive-pre-choruses");
    expect(shapeIds).not.toContain("every-pre-chorus-before-chorus");
  });

  it("a single pre-chorus as the only section", () => {
    const reading = describePreChorus([{ label: "Pre-Chorus", bars: 4 }]);
    expect(reading.preChorusCount).toBe(1);
    expect(reading.placement.preChoruses[0].positionShare).toBeNull();
    expect(reading.placement.preChoruses[0].zone).toBeNull();
    expect(reading.placement.preChoruses[0].sectionsToNextChorus).toBeNull();
    expect(reading.placement.gaps).toEqual([]);
    expect(reading.placement.meanGapSections).toBeNull();
    expect(reading.placement.gapsEvenlySpaced).toBeNull();
    expect(reading.returns.allReturnsExact).toBeNull();
    expect(reading.neighbors.shareOfChorusesPrecededByPreChorus).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "pre-chorus-only-section",
    );
    expect(reading.shapes.map((s) => s.id)).toContain("single-pre-chorus");
  });

  it("empty input", () => {
    const reading = describePreChorus([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.preChorusCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
    expect(preChorusZoneOf(0)).toBe("opening-third");
    expect(preChorusZoneOf(0.5)).toBe("middle-third");
    expect(preChorusZoneOf(1)).toBe("closing-third");
  });

  it("gap lengths expand stated repeats between pre-choruses", () => {
    const reading = describePreChorus([
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus", bars: 8, repeatCount: 2 },
      { label: "Pre-Chorus", bars: 4 },
    ]);
    const gap = reading.placement.gaps[0];
    expect(gap.sectionsBetween).toBe(1);
    expect(gap.playedSectionsBetween).toBe(2);
    expect(gap.playedBarsBetween).toBe(16);
    expect(reading.placement.preChoruses[1].playedBarsBefore).toBe(20);
    expect(reading.placement.preChoruses[1].playedSectionsBefore).toBe(3);
  });

  it("a pre-chorus leading somewhere other than a chorus", () => {
    const reading = describePreChorus([
      "Verse:16", "Pre-Chorus:4", "Bridge:8", "Chorus:8",
    ]);
    const placement = reading.placement.preChoruses[0];
    expect(placement.nextIsChorus).toBe(false);
    expect(placement.versePreChorusChorus).toBe(false);
    expect(placement.sectionsToNextChorus).toBe(1);
    expect(reading.neighbors.preChorusesBeforeBridge).toBe(1);
    expect(reading.neighbors.shareOfChorusesPrecededByPreChorus).toBe(0);
    expect(reading.shapes.map((s) => s.id)).not.toContain(
      "verse-prechorus-chorus-arrival",
    );
  });
});

describe("parsing", () => {
  it("structure text", () => {
    const parsed = parsePreChorusText(
      "Verse:16, Pre-Chorus:4, Chorus:8 x2",
    );
    expect(parsed).toEqual([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus", bars: 8, repeatCount: 2 },
    ]);
    const reading = describePreChorus(
      "[Verse 1] [Build-up to Chorus:4] [Chorus]",
    );
    expect(reading.preChorusCount).toBe(1);
    expect(reading.context.kindSequence).toEqual([
      "verse", "pre-chorus", "chorus",
    ]);
    expect(reading.preChoruses[0].label).toBe("Build-up to Chorus");
    expect(reading.preChoruses[0].bars).toBe(4);
  });

  it("a lyric document keeps verse, build, and pre-chorus distinct", () => {
    const document = [
      "city lights are waking",
      "",
      "[Verse 1]",
      "we walked the river road",
      "",
      "[Build]",
      "rising rising",
      "",
      "[Pre-Chorus]",
      PRE_TEXT,
      "",
      "CHORUS:",
      "hold the light",
      "",
      "**Build-up to Chorus (4 bars)**",
      PRE_TEXT,
      "",
      "[Final Chorus]",
      "hold the light",
    ].join("\n");
    const parsed = parsePreChorusDocument(document);
    expect(parsed.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Build", "Pre-Chorus",
      "CHORUS", "Build-up to Chorus", "Final Chorus",
    ]);
    const reading = describePreChorus(parsed);
    expect(reading.preChorusCount).toBe(2);
    expect(reading.context.buildCount).toBe(1);
    expect(reading.context.chorusCount).toBe(2);
    expect(reading.preChoruses[1].bars).toBe(4);
    expect(reading.returns.exactReturns).toBe(1);
    expect(normalizePreChorusWords("And, the DARK!")).toEqual([
      "and", "the", "dark",
    ]);
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lengths report the known part only", () => {
    const reading = describePreChorus([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus" },
      { label: "Pre-Chorus" },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.preChorusComplete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.preChorusTotal).toBeNull();
    expect(bars.playedPreChorusTotal).toBeNull();
    expect(bars.knownTotal).toBe(20);
    expect(bars.knownPreChorusTotal).toBe(4);
    expect(bars.preChorusShareOfKnown).toBe(0.2);
    expect(bars.preChorusShareOfTotal).toBeNull();
    expect(bars.statedPreChoruses).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
    expect(reading.returns.returns[1].vsFirst?.barsDifference).toBeNull();
    expect(reading.length.playedBarsFirstPreChorusToNextChorus).toBeNull();
  });

  it("seconds routes: stated, beats, bars, and none", () => {
    const reading = describePreChorus(
      [
        { label: "Pre-Chorus", durationSeconds: 10 },
        { label: "Chorus" },
        { label: "Pre-Chorus", beats: 16, bpm: 120 },
        { label: "Chorus" },
        { label: "Pre-Chorus", bars: 4 },
        { label: "Chorus" },
        { label: "Pre-Chorus", bars: 4, bpm: 100 },
      ],
      { beatsPerBar: 4 },
    );
    expect(reading.length.preChorusSeconds).toEqual([
      {
        preChorusOrdinal: 0, sectionIndex: 0, seconds: 10,
        source: "stated",
      },
      {
        preChorusOrdinal: 1, sectionIndex: 2, seconds: 8,
        source: "beats-at-stated-tempo",
      },
      {
        preChorusOrdinal: 3, sectionIndex: 6, seconds: 9.6,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("no non-pre-chorus wording: echo is unstated, not zero", () => {
    const reading = describePreChorus([
      { label: "Pre-Chorus", text: PRE_TEXT },
      { label: "Pre-Chorus", text: PRE_TEXT },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.preChorusOnlyWordCount).toBeNull();
    expect(reading.wording.echoedWords).toEqual([]);
    expect(reading.wording.perPreChorus[0].echoedDistinctWords).toBeNull();
    expect(
      reading.assumptions.some((a) => a.includes("No non-pre-chorus wording")),
    ).toBe(true);
  });

  it("neighbor sharing is unstated where a side states no wording", () => {
    const reading = describePreChorus([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4, text: PRE_TEXT },
      { label: "Chorus", bars: 8 },
    ]);
    const detail = reading.wording.perPreChorus[0];
    expect(detail.sharedDistinctWithPreviousVerse).toBeNull();
    expect(detail.sharedDistinctWithNextChorus).toBeNull();
    expect(detail.sharedWordsWithNextChorus).toBeNull();
    expect(
      reading.harmony.perPreChorusChords[0].sharedIdentitiesWithNextChorus,
    ).toBeNull();
    expect(
      reading.contrast.intensity.perPreChorus[0].directionToFollowingChorus,
    ).toBe("unstated");
  });

  it("a pre-chorus with no stated wording is described that way", () => {
    const reading = describePreChorus([
      { label: "Verse", text: "we walked the river road" },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus", text: CHORUS_TEXT },
    ]);
    expect(reading.wording.preChorusesWithoutStatedWording).toBe(1);
    expect(reading.wording.perPreChorus[0].words).toBe(0);
    expect(reading.wording.perPreChorus[0].openingLine).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "pre-chorus-without-stated-wording",
    );
    expect(reading.label).not.toContain("instrumental");
  });

  it("key spellings, enharmonic relations, and a bare tonic", () => {
    expect(parsePreChorusKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parsePreChorusKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parsePreChorusKey("A")?.mode).toBeNull();
    expect(parsePreChorusKey("not a key")).toBeNull();
    const reading = describePreChorus([
      { label: "Pre-Chorus", key: "Eb major", chords: ["Eb", "Bb"] },
      { label: "Chorus", key: "Eb major" },
      { label: "Pre-Chorus", key: "D# major", chords: ["D#", "A#"] },
    ]);
    const detail = reading.harmony.perPreChorusKey[1];
    expect(detail.relationToFirstPreChorus).toBe("enharmonic-tonic");
    expect(detail.tonicShiftFromFirstPreChorus).toBe(0);
    expect(
      reading.returns.returns[1].vsFirst?.chordSequenceRelation,
    ).toBe("same-identities");
    expect(reading.harmony.returnsDifferentTonicFromFirst).toBe(0);
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describePreChorus(
      [
        { label: "Verse", bars: 16, startBar: 1 },
        {
          label: "Pre-Chorus", bars: 4, startBar: 17, startBeat: 64,
          startSeconds: 38.4,
        },
      ],
      { songBars: 64, songBeats: 256, songDurationSeconds: 153.6 },
    );
    const placement = reading.placement.preChoruses[0];
    expect(placement.startShareOfSongBars).toBe(0.25); // (17-1)/64
    expect(placement.startShareOfSongBeats).toBe(0.25);
    expect(placement.startShareOfSongSeconds).toBe(0.25);
    const unstated = describePreChorus([
      { label: "Pre-Chorus", startBar: 17 },
    ]);
    expect(unstated.placement.preChoruses[0].startShareOfSongBars).toBeNull();
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describePreChorus(SONG, {
      ...OPTIONS,
      phraseWordLengths: [1, 2, 9],
    });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(
      reading.assumptions.some((a) => a.includes("outside 2–8")),
    ).toBe(true);
  });

  it("pre-chorus material stated earlier outside a pre-chorus", () => {
    const reading = describePreChorus([
      { label: "Verse", text: PRE_TEXT, chords: ["Am", "G"] },
      { label: "Pre-Chorus", text: PRE_TEXT, chords: ["Am", "G"] },
      { label: "Chorus", text: CHORUS_TEXT },
    ]);
    const echo = reading.materialEchoes[0];
    expect(echo.exactWordingEchoCount).toBe(1);
    expect(echo.exactWordingEchoes[0].label).toBe("Verse");
    expect(echo.chordSequenceEchoCount).toBe(1);
    // The verse carrying the material stays a verse.
    expect(reading.preChorusCount).toBe(1);
    expect(reading.context.verseCount).toBe(1);
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describePreChorus([
      "Pre-Chorus:4",
      42,
      "",
      {},
      { text: PRE_TEXT },
    ]);
    expect(reading.sectionCount).toBe(2);
    expect(reading.preChorusCount).toBe(1);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].given).toBe("42");
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.sections[1].kind).toBe("unlabeled");
    expect(reading.sections[1].isPreChorus).toBe(false);
  });

  it("unusable stated values read as unstated and are named", () => {
    const reading = describePreChorus([
      { label: "Pre-Chorus", bars: -4, repeatCount: 0, key: "banana" },
    ]);
    expect(reading.preChoruses[0].bars).toBeNull();
    expect(reading.preChoruses[0].repeatCount).toBe(1);
    expect(reading.preChoruses[0].key).toBe("banana");
    expect(reading.preChoruses[0].parsedKey).toBeNull();
    expect(reading.assumptions.length).toBeGreaterThan(0);
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_PRECHORUS_SECTIONS + 5 },
      () => "Pre-Chorus:4",
    );
    const reading = describePreChorus(many);
    expect(reading.requestedSections).toBe(MAX_PRECHORUS_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_PRECHORUS_SECTIONS);
    const longText = Array.from(
      { length: MAX_PRECHORUS_WORDS_PER_SECTION + 10 },
      () => "lifting",
    ).join(" ");
    const wordy = describePreChorus([
      { label: "Pre-Chorus", text: longText },
    ]);
    expect(wordy.preChoruses[0].words).toHaveLength(
      MAX_PRECHORUS_WORDS_PER_SECTION,
    );
    expect(wordy.preChoruses[0].statedWordCount).toBe(
      MAX_PRECHORUS_WORDS_PER_SECTION + 10,
    );
    expect(wordy.preChoruses[0].wordsTruncated).toBe(true);
  });
});

describe("expansion and comparison", () => {
  it("expandPreChorusRepeats lists played sections, kinds unchanged", () => {
    const expanded = expandPreChorusRepeats([
      { label: "Verse", bars: 16, repeatCount: 2 },
      { label: "Build-up to Chorus", bars: 4, repeatCount: 2 },
      { label: "Chorus", bars: 8 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Verse", "Verse", "Build-up to Chorus", "Build-up to Chorus",
      "Chorus",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("5 played sections");
    expect(expanded.description).toContain("2 of them pre-chorus plays");
    // The repeated verse is still not a pre-chorus after expansion.
    const reread = describePreChorus(expanded.sections);
    expect(reread.preChorusCount).toBe(2);
    expect(reread.context.verseCount).toBe(2);
  });

  it("comparePreChoruses across the two fixtures", () => {
    const comparison = comparePreChoruses(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([9, 7]);
    expect(comparison.preChorusCounts).toEqual([2, 2]);
    expect(comparison.samePreChorusCount).toBe(true);
    expect(comparison.expandedPreChorusCounts).toEqual([2, 3]);
    expect(comparison.firstPreChorusPositionShares.first).toBe(0.25);
    expect(comparison.firstPreChorusPositionShares.second).toBe(0.1667);
    expect(comparison.firstPreChorusPositionShares.difference).toBe(-0.0833);
    expect(comparison.knownPreChorusBars).toEqual({
      first: 8, second: 12, difference: 4,
    });
    expect(comparison.knownPlayedPreChorusBars).toEqual({
      first: 8, second: 20, difference: 12,
    });
    expect(comparison.versePreChorusChorusArrivals).toEqual([2, 2]);
    expect(comparison.exactReturns).toEqual([1, 0]);
    expect(comparison.variedReturns).toEqual([0, 1]);
    expect(comparison.previousKindBeforeFirstPreChorus).toEqual([
      "verse", "verse",
    ]);
    expect(comparison.nextKindAfterFirstPreChorus).toEqual([
      "chorus", "chorus",
    ]);
    expect(comparison.shapesOnlyFirst).toContain("exact-returns");
    expect(comparison.shapesOnlySecond).toContain("varied-return");
    expect(comparison.label).toContain("not graded");
  });

  it("shared pre-chorus-only words across two songs", () => {
    const comparison = comparePreChoruses(
      [
        { label: "Verse", text: "we walked" },
        { label: "Pre-Chorus", text: "and the dark is lifting" },
        { label: "Chorus", text: "hold the light" },
      ],
      [
        { label: "Verse", text: "we crossed" },
        { label: "Pre-Chorus", text: "and the dark is rising" },
        { label: "Chorus", text: "hold the fire" },
      ],
    );
    expect(comparison.sharedPreChorusOnlyWords).toEqual([
      "and", "dark", "is",
    ]);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describePreChorus(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_PRECHORUS_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_PRECHORUS_SHAPES.map((shape) => shape.id);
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
    const input: PreChorusSectionObject[] = SONG.map((section) => ({
      ...section,
      chords: section.chords ? [...section.chords] : undefined,
      instruments: section.instruments
        ? [...section.instruments]
        : undefined,
    }));
    const snapshot = JSON.stringify(input);
    expect(describePreChorus(input, OPTIONS)).toEqual(
      describePreChorus(input, OPTIONS),
    );
    expect(describePreChorus(VARIED)).toEqual(describePreChorus(VARIED));
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
