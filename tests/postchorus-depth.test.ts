// Post-chorus-depth tests (wave 29, lane 6).
// Fixtures are hand-computed: a twelve-section song with three
// exact post-choruses after choruses (placement, spacing,
// written/played totals, wording, title, key/chords/voice,
// neighbors, shapes), a varied return with a stated repeat and
// key/voice change, chorus/hook/refrain/pre-chorus/drop/tag as
// context only, position and repetition never promoting a
// section, stated kinds winning over labels, parsing, unstated
// channels staying unstated, unread input, caps, expansion, and
// comparison. No grading: labels pass the error-language gate
// and readings carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_POSTCHORUS_SECTIONS,
  MAX_POSTCHORUS_WORDS_PER_SECTION,
  NAMED_POSTCHORUS_SHAPES,
  comparePostChoruses,
  describePostChorus,
  expandPostChorusRepeats,
  isChorusLabel,
  isHookLabel,
  isPostChorusLabel,
  isPreChorusLabel,
  isRefrainLabel,
  normalizePostChorusWords,
  parsePostChorusDocument,
  parsePostChorusKey,
  parsePostChorusText,
  postChorusZoneOf,
  type PostChorusSectionObject,
} from "../src/music/postchorusDepth";
import { errorLanguageIn } from "../src/engine/gates";

const POST_TEXT = "hold the light hold the light\nhold the light";
const CHORUS_TEXT = "hold the light\nwe are coming home";

const chorusSection = (
  label: string,
  intensity: number,
): PostChorusSectionObject => ({
  label, bars: 8, intensity, bpm: 100, key: "C major",
  chords: ["F", "G", "C"], voice: "group", role: "refrain-line",
  instruments: ["piano", "guitar", "drums", "bass"],
  text: CHORUS_TEXT,
});

const postSection = (
  label: string,
  intensity: number,
): PostChorusSectionObject => ({
  label, bars: 4, intensity, bpm: 100, key: "C major",
  chords: ["F", "G", "C"], voice: "group", role: "chant",
  instruments: ["piano", "guitar", "drums"], cues: ["chant"],
  text: POST_TEXT,
});

const SONG: PostChorusSectionObject[] = [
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
  {
    label: "Pre-Chorus", bars: 4, intensity: 6, bpm: 100, key: "C major",
    chords: ["Am", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "and the dark is lifting",
  },
  chorusSection("Chorus", 7),
  postSection("Post-Chorus", 6),
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we crossed the river road",
  },
  chorusSection("Chorus", 7),
  postSection("Post-Chorus", 6),
  {
    label: "Bridge", bars: 8, intensity: 9, bpm: 110, key: "A minor",
    chords: ["Am", "E", "F"], voice: "lead",
    instruments: ["piano", "guitar"],
    text: "let the dark teach us",
  },
  chorusSection("Final Chorus", 8),
  postSection("Final Post-Chorus", 7),
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Hold the Light" };

const VARIED: PostChorusSectionObject[] = [
  { label: "Verse 1", bars: 16, text: "we walked the river road" },
  { label: "Chorus", bars: 8, text: "hold the light" },
  {
    label: "Post-Chorus", bars: 4, key: "C major", chords: ["C", "G"],
    voice: "lead", intensity: 6,
    text: "we hold the light\nwe hold the light",
  },
  { label: "Verse 2", bars: 16, text: "we crossed the river road" },
  { label: "Chorus", bars: 8, text: "hold the light" },
  {
    label: "Post-Chorus 2", bars: 8, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 8, repeatCount: 2,
    text: "we hold the light tonight",
  },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the twelve-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describePostChorus(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(12);
    expect(reading.postChorusCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(12);
    expect(reading.expandedPostChorusCount).toBe(3);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "pre-chorus", "chorus", "post-chorus", "verse",
      "chorus", "post-chorus", "bridge", "chorus", "post-chorus", "outro",
    ]);
    expect(reading.context.chorusCount).toBe(3);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.postChorusLabels).toEqual([
      "Post-Chorus", "Final Post-Chorus",
    ]);
    const first = reading.placement.postChoruses[0];
    expect(first.sectionIndex).toBe(4);
    expect(first.sectionsBefore).toBe(4);
    expect(first.sectionsAfter).toBe(7);
    expect(first.positionShare).toBe(0.3636); // 4/11
    expect(first.zone).toBe("middle-third");
    expect(first.previous?.label).toBe("Chorus");
    expect(first.next?.label).toBe("Verse 2");
    expect(first.previousIsChorus).toBe(true);
    expect(first.chorusPostChorusVerse).toBe(true);
    expect(first.sectionsSincePreviousChorus).toBe(0);
    expect(first.nearestChorusBefore).toEqual({
      sectionIndex: 3, label: "Chorus", sectionsBetween: 0,
    });
    expect(first.playedBarsBefore).toBe(32); // 4 + 16 + 4 + 8
    expect(reading.placement.postChoruses[2].positionShare).toBe(0.9091);
    expect(reading.placement.postChoruses[2].zone).toBe("closing-third");
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 0, "middle-third": 2, "closing-third": 1,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(4);
    expect(reading.placement.sectionsAfterLast).toBe(1);
    expect(reading.placement.postChorusShareOfSections).toBe(0.25);
    expect(reading.placement.afterChorusCount).toBe(3);
    expect(reading.placement.withoutEarlierChorusCount).toBe(0);
    expect(reading.label).toContain("position 5 of 12");
    expect(reading.label).toContain("between Chorus and Verse 2");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between returns", () => {
    const placement = describePostChorus(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(2);
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].kindsBetween).toEqual(["verse", "chorus"]);
    expect(placement.gaps[0].playedBarsBetween).toBe(24); // 16 + 8
    expect(placement.gaps[0].chorusesBetween).toBe(1);
    expect(placement.gaps[1].kindsBetween).toEqual(["bridge", "chorus"]);
    expect(placement.gaps[1].playedBarsBetween).toBe(16); // 8 + 8
    expect(placement.meanGapSections).toBe(2);
    expect(placement.medianGapSections).toBe(2);
    expect(placement.minGapSections).toBe(2);
    expect(placement.maxGapSections).toBe(2);
    expect(placement.gapsEvenlySpaced).toBe(true);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
  });

  it("written totals and shares; played equals written, no repeats", () => {
    const length = describePostChorus(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.postChorusComplete).toBe(true);
    expect(bars.total).toBe(88);
    expect(bars.postChorusTotal).toBe(12);
    expect(bars.playedTotal).toBe(88);
    expect(bars.playedPostChorusTotal).toBe(12);
    expect(bars.postChorusShareOfTotal).toBe(0.1364); // 12/88
    expect(bars.meanPostChorus).toBe(4);
    expect(bars.medianPostChorus).toBe(4);
    expect(bars.postChorusVsMeanChorus).toBe(0.5); // 4 against 8
    expect(bars.postChorusVsMeanVerse).toBe(0.25); // 4 against 16
    expect(bars.postChorusVsMeanPreChorus).toBe(1); // 4 against 4
    expect(bars.postChorusValues).toEqual([4, 4, 4]);
    expect(length.measures.words.total).toBe(76);
    expect(length.measures.words.postChorusTotal).toBe(27);
    expect(length.measures.lines.total).toBe(18);
    expect(length.measures.lines.postChorusTotal).toBe(6);
    expect(length.fourBarCount).toBe(3);
    expect(length.barLengthUses).toEqual([{ bars: 4, count: 3 }]);
    expect(length.playedBarsBeforeFirstPostChorus).toBe(32);
    expect(length.playedBarsPreviousChorusThroughFirstPostChorus).toBe(12);
    // 4 bars x 4 beats at 100 bpm = 9.6 seconds, labeled derived.
    expect(length.postChorusSeconds).toHaveLength(3);
    expect(length.postChorusSeconds[0]).toEqual({
      postChorusOrdinal: 0, sectionIndex: 4, seconds: 9.6,
      source: "bars-at-stated-tempo",
    });
  });

  it("wording echo, chorus sharing, repeated phrases, and the title", () => {
    const wording = describePostChorus(SONG, OPTIONS).wording;
    expect(wording.postChorusesWithWording).toBe(3);
    expect(wording.postChorusesWithoutStatedWording).toBe(0);
    expect(wording.totalPostChorusWords).toBe(27);
    expect(wording.distinctPostChorusWords).toBe(3);
    expect(wording.echoedWordCount).toBe(3); // hold, the, light
    expect(wording.postChorusOnlyWordCount).toBe(0);
    expect(wording.echoedWordShare).toBe(1);
    expect(wording.echoedTokenShare).toBe(1);
    expect(wording.chorusSharedWordCount).toBe(3);
    expect(wording.repeatedWordCount).toBe(3);
    expect(wording.mostRepeatedWord).toEqual({ word: "hold", count: 9 });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the light", words: 3, count: 9,
    });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the", words: 2, count: 9,
    });
    const detail = wording.perPostChorus[0];
    expect(detail.words).toBe(9);
    expect(detail.lines).toBe(2);
    expect(detail.wordsPerLine).toBe(4.5);
    expect(detail.openingLine).toBe("hold the light hold the light");
    expect(detail.closingLine).toBe("hold the light");
    expect(detail.chorusSharedDistinctWords).toBe(3);
    expect(wording.perPostChorus[1].exactEchoCount).toBe(1);
    expect(wording.perPostChorus[2].exactEchoCount).toBe(2);
    const title = wording.title;
    expect(title.titleWords).toEqual(["hold", "the", "light"]);
    expect(title.titleWordsInPostChoruses).toBe(3);
    expect(title.titleWordShareInPostChoruses).toBe(1);
    expect(title.titlePhraseInPostChorus).toBe(true);
    expect(title.postChorusesWithTitlePhrase).toBe(3);
  });

  it("key, chords, intensity, voice, instruments, cues", () => {
    const reading = describePostChorus(SONG, OPTIONS);
    const harmony = reading.harmony;
    expect(harmony.postChorusesStatingKey).toBe(3);
    expect(harmony.perPostChorusKey[0].stated).toBe("C major");
    expect(harmony.perPostChorusKey[0].relationToPrevious).toBe(
      "same-as-written",
    );
    expect(harmony.perPostChorusKey[0].relationToPreviousChorus).toBe(
      "same-as-written",
    );
    expect(harmony.perPostChorusKey[2].relationToFirstPostChorus).toBe(
      "same-as-written",
    );
    expect(harmony.returnsDifferentTonicFromFirst).toBe(0);
    expect(harmony.distinctPostChorusChords).toBe(3); // F, G, C
    expect(harmony.perPostChorusChords[0].chords).toEqual(["F", "G", "C"]);
    expect(harmony.perPostChorusChords[0].sharedSymbols).toEqual([
      "F", "G", "C",
    ]);
    expect(harmony.perPostChorusChords[0].postChorusOnlySymbols).toEqual([]);
    expect(
      harmony.perPostChorusChords[0].sequenceRelationToPreviousChorus,
    ).toBe("same-as-written");
    const contrast = reading.contrast;
    expect(contrast.intensity.postChorusMean).toBe(6.3333); // (6+6+7)/3
    expect(contrast.intensity.chorusMean).toBe(7.3333); // (7+7+8)/3
    expect(contrast.intensity.perPostChorus[0].deltaFromPrevious).toBe(-1);
    expect(contrast.intensity.perPostChorus[0].directionFromPrevious).toBe(
      "falling",
    );
    expect(
      contrast.intensity.perPostChorus[0].deltaFromPreviousChorus,
    ).toBe(-1);
    expect(contrast.intensity.perPostChorus[0].deltaToNext).toBe(-2); // 4-6
    expect(contrast.voice.distinctPostChorusValues).toEqual(["group"]);
    expect(contrast.voice.perPostChorus[0].relationToPrevious).toBe("same");
    expect(contrast.role.distinctPostChorusValues).toEqual(["chant"]);
    expect(contrast.role.postChorusesWithPostChorusOnlyValue).toBe(3);
    expect(contrast.layers.postChorusMean).toBe(3);
    expect(contrast.instruments.distinctPostChorusNames).toBe(3);
    expect(
      contrast.instruments.perPostChorus[0].enteringFromPrevious,
    ).toEqual([]);
    expect(
      contrast.instruments.perPostChorus[0].leavingFromPrevious,
    ).toEqual(["bass"]);
    expect(contrast.cues.nameUses).toEqual([{ name: "chant", count: 3 }]);
  });

  it("neighbors, exact returns, and shapes", () => {
    const reading = describePostChorus(SONG, OPTIONS);
    const neighbors = reading.neighbors;
    expect(neighbors.postChorusesAfterChorus).toBe(3);
    expect(neighbors.postChorusesBeforeVerse).toBe(1);
    expect(neighbors.postChorusesBeforeBridge).toBe(1);
    expect(neighbors.postChorusesBeforeOutro).toBe(1);
    expect(neighbors.chorusPostChorusVerseArrivals).toBe(1);
    expect(neighbors.chorusPostChorusOutroArrivals).toBe(1);
    expect(neighbors.previousKindUses.map((u) => u.kind)).toEqual(["chorus"]);
    expect(neighbors.nextKindUses.map((u) => u.kind)).toEqual([
      "verse", "bridge", "outro",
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
    expect(shapeIds).toContain("multiple-post-choruses");
    expect(shapeIds).toContain("evenly-spaced-returns");
    expect(shapeIds).toContain("exact-returns");
    expect(shapeIds).toContain("chorus-post-chorus-verse");
    expect(shapeIds).toContain("chorus-post-chorus-outro");
    expect(shapeIds).toContain("every-post-chorus-after-chorus");
    expect(shapeIds).toContain("every-chorus-followed-by-post-chorus");
    expect(shapeIds).toContain("pre-chorus-and-post-chorus");
    expect(shapeIds).toContain("title-phrase-in-post-chorus");
    expect(shapeIds).toContain("four-bar-post-chorus");
    expect(shapeIds).toContain("intensity-falls-from-chorus");
    expect(shapeIds).not.toContain("post-chorus-opens-song");
    expect(shapeIds).not.toContain("varied-return");
    expect(shapeIds).not.toContain("post-chorus-without-earlier-chorus");
  });
});

describe("a varied return with a stated repeat", () => {
  it("variation against the first post-chorus, as written", () => {
    const reading = describePostChorus(VARIED);
    expect(reading.postChorusCount).toBe(2);
    expect(reading.expandedPostChorusCount).toBe(3); // 1 + x2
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
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("varied-return");
    expect(shapeIds).toContain("final-post-chorus-longer");
    expect(shapeIds).toContain("post-chorus-stated-repeat");
    expect(shapeIds).toContain("key-change-return");
    expect(shapeIds).toContain("voice-change-return");
    expect(shapeIds).toContain("four-bar-post-chorus");
    expect(shapeIds).toContain("eight-bar-post-chorus");
  });

  it("written and played totals stay separate", () => {
    const bars = describePostChorus(VARIED).length.measures.bars;
    expect(bars.total).toBe(64); // 16+8+4+16+8+8+4
    expect(bars.postChorusTotal).toBe(12); // 4+8 written
    expect(bars.playedTotal).toBe(72); // final post-chorus played twice
    expect(bars.playedPostChorusTotal).toBe(20); // 4 + 16
    expect(bars.postChorusShareOfTotal).toBe(0.1875); // 12/64
    expect(bars.playedPostChorusShareOfTotal).toBe(0.2778); // 20/72
    const placement = describePostChorus(VARIED).placement;
    expect(placement.postChorusShareOfSections).toBe(0.2857); // 2/7
    expect(placement.playedPostChorusShare).toBe(0.375); // 3/8
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].playedBarsBetween).toBe(24);
    expect(placement.gapsEvenlySpaced).toBe(true);
    // One gap only: the evenly-spaced shape needs at least two.
    expect(
      describePostChorus(VARIED).shapes.map((s) => s.id),
    ).not.toContain("evenly-spaced-returns");
  });

  it("a normalized-equal return differs only as written", () => {
    const reading = describePostChorus([
      { label: "Chorus", text: "hold the light" },
      { label: "Post-Chorus", text: "Hold the light!" },
      { label: "Verse", text: "we walked" },
      { label: "Chorus", text: "hold the light" },
      { label: "Post-Chorus", text: "hold  the light" },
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

describe("only labeled post-choruses count", () => {
  it("position and repetition alone never promote a section", () => {
    const reading = describePostChorus([
      { label: "Chorus", text: "hold the light" },
      { label: "Hook", text: "hold the light" },
      { label: "Chorus", text: "hold the light" },
      { label: "Drop", text: "hold the light" },
      { label: "Chorus", text: "hold the light" },
      { label: "Tag", text: "hold the light" },
      { text: "hold the light" },
    ]);
    expect(reading.postChorusCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "chorus", "hook", "chorus", "drop", "chorus", "tag", "unlabeled",
    ]);
    expect(reading.placement.postChoruses).toEqual([]);
    expect(reading.placement.firstPositionShare).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-post-chorus"]);
    expect(reading.label).toContain("nothing was promoted");
  });

  it("chorus, hook, refrain, and pre-chorus are context only", () => {
    const reading = describePostChorus([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus", bars: 8 },
      { label: "Hook", bars: 4 },
      { label: "Refrain", bars: 4 },
      { label: "Outro", bars: 4 },
    ]);
    expect(reading.postChorusCount).toBe(0);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.context.hookCount).toBe(1);
    expect(reading.context.refrainCount).toBe(1);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.length.measures.bars.postChorusTotal).toBeNull();
    expect(reading.length.measures.bars.knownPostChorusTotal).toBe(0);
  });

  it("hook and refrain beside a post-chorus keep their own kinds", () => {
    const reading = describePostChorus([
      "Verse:16", "Chorus:8", "Post-Chorus:4", "Hook:4", "Verse:16",
      "Chorus:8", "Refrain:4", "Post-Chorus:4",
    ]);
    expect(reading.postChorusCount).toBe(2);
    expect(reading.context.hookCount).toBe(1);
    expect(reading.context.refrainCount).toBe(1);
    expect(reading.placement.gaps[0].kindsBetween).toEqual([
      "hook", "verse", "chorus", "refrain",
    ]);
    expect(reading.placement.postChoruses[1].hookRefrainBefore).toBe(2);
    expect(reading.placement.postChoruses[1].previousIsChorus).toBe(false);
    expect(reading.placement.postChoruses[1].sectionsSincePreviousChorus)
      .toBe(1);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "hook-or-refrain-beside-post-chorus",
    );
    expect(reading.shapes.map((s) => s.id)).not.toContain(
      "every-post-chorus-after-chorus",
    );
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describePostChorus([
      { label: "Hook", kind: "post-chorus", bars: 4 },
      { label: "Post-Chorus", kind: "chorus", bars: 8 },
      { label: "Rain Room", kind: "post-chorus", bars: 4 },
    ]);
    expect(reading.postChorusCount).toBe(2);
    expect(reading.postChoruses.map((s) => s.label)).toEqual([
      "Hook", "Rain Room",
    ]);
    expect(reading.postChoruses[0].hookLabel).toBe(true);
    expect(reading.postChoruses[0].postChorusLabel).toBe(false);
    expect(reading.postChoruses[0].kindSource).toBe("stated");
    expect(reading.sections[1].isPostChorus).toBe(false);
    expect(reading.sections[1].kind).toBe("chorus");
    expect(reading.sections[1].postChorusLabel).toBe(true);
    expect(reading.length.measures.bars.postChorusTotal).toBe(8);
  });

  it("label spellings are kept verbatim and share the kind", () => {
    expect(isPostChorusLabel("Post-Chorus")).toBe(true);
    expect(isPostChorusLabel("Postchorus")).toBe(true);
    expect(isPostChorusLabel("Post")).toBe(true);
    expect(isPostChorusLabel("Final Post-Chorus")).toBe(true);
    expect(isPostChorusLabel("Post-Chorus 2")).toBe(true);
    expect(isPostChorusLabel("Chorus")).toBe(false);
    expect(isPostChorusLabel("Pre-Chorus")).toBe(false);
    expect(isPostChorusLabel("Hook")).toBe(false);
    expect(isPostChorusLabel("Drop")).toBe(false);
    expect(isChorusLabel("Chorus")).toBe(true);
    expect(isPreChorusLabel("Pre Chorus")).toBe(true);
    expect(isHookLabel("Hook")).toBe(true);
    expect(isRefrainLabel("Refrain")).toBe(true);
    const reading = describePostChorus([
      "Chorus:8", "Post:4", "Verse:16", "Chorus:8", "Final Post-Chorus:4",
    ]);
    expect(reading.postChoruses.map((s) => s.label)).toEqual([
      "Post", "Final Post-Chorus",
    ]);
    expect(reading.context.postChorusLabels).toEqual([
      "Post", "Final Post-Chorus",
    ]);
    const numbered = describePostChorus(["Post-Chorus 2:4"]);
    expect(numbered.postChoruses[0].variant).toBe(2);
    expect(numbered.postChoruses[0].label).toBe("Post-Chorus 2");
  });

  it("a post-chorus without an earlier chorus is named as written", () => {
    const reading = describePostChorus([
      "Verse:16", "Post-Chorus:4", "Chorus:8", "Post-Chorus:4",
    ]);
    expect(reading.placement.withoutEarlierChorusCount).toBe(1);
    expect(reading.placement.postChoruses[0].nearestChorusBefore).toBeNull();
    expect(reading.placement.postChoruses[0].sectionsSincePreviousChorus)
      .toBeNull();
    expect(reading.placement.postChoruses[0].nearestChorusAfter)
      .toEqual({ sectionIndex: 2, label: "Chorus", sectionsBetween: 0 });
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("post-chorus-without-earlier-chorus");
    expect(shapeIds).not.toContain("every-post-chorus-after-chorus");
    // The one chorus written is followed by a post-chorus.
    expect(shapeIds).toContain("every-chorus-followed-by-post-chorus");
  });
});

describe("placement shapes", () => {
  it("a post-chorus opening and closing, with runs", () => {
    const reading = describePostChorus([
      "Post-Chorus:4", "Post-Chorus:4", "Verse:16",
      "Post-Chorus:4", "Post-Chorus:4",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.postChoruses[0].opensSong).toBe(true);
    expect(reading.placement.postChoruses[3].closesSong).toBe(true);
    expect(reading.placement.postChoruses[1].runLength).toBe(2);
    expect(reading.placement.postChoruses[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("post-chorus-opens-song");
    expect(shapeIds).toContain("post-chorus-closes-song");
    expect(shapeIds).toContain("opening-post-chorus-run");
    expect(shapeIds).toContain("closing-post-chorus-run");
    expect(shapeIds).toContain("consecutive-post-choruses");
  });

  it("a single post-chorus as the only section", () => {
    const reading = describePostChorus([{ label: "Post-Chorus", bars: 4 }]);
    expect(reading.postChorusCount).toBe(1);
    expect(reading.placement.postChoruses[0].positionShare).toBeNull();
    expect(reading.placement.postChoruses[0].zone).toBeNull();
    expect(reading.placement.gaps).toEqual([]);
    expect(reading.placement.meanGapSections).toBeNull();
    expect(reading.placement.gapsEvenlySpaced).toBeNull();
    expect(reading.returns.allReturnsExact).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "post-chorus-only-section",
    );
    expect(reading.shapes.map((s) => s.id)).toContain("single-post-chorus");
  });

  it("empty input", () => {
    const reading = describePostChorus([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.postChorusCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
    expect(postChorusZoneOf(0)).toBe("opening-third");
    expect(postChorusZoneOf(0.5)).toBe("middle-third");
    expect(postChorusZoneOf(1)).toBe("closing-third");
  });

  it("gap lengths expand stated repeats between post-choruses", () => {
    const reading = describePostChorus([
      { label: "Chorus", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Verse", bars: 16, repeatCount: 2 },
      { label: "Chorus", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
    ]);
    const gap = reading.placement.gaps[0];
    expect(gap.sectionsBetween).toBe(2);
    expect(gap.playedSectionsBetween).toBe(3);
    expect(gap.playedBarsBetween).toBe(40); // 16x2 + 8
    expect(reading.placement.postChoruses[1].playedBarsBefore).toBe(52);
    expect(reading.placement.postChoruses[1].playedSectionsBefore).toBe(5);
  });
});

describe("parsing", () => {
  it("structure text", () => {
    const parsed = parsePostChorusText(
      "Verse:16, Chorus:8, Post-Chorus:4 x2",
    );
    expect(parsed).toEqual([
      { label: "Verse", bars: 16 },
      { label: "Chorus", bars: 8 },
      { label: "Post-Chorus", bars: 4, repeatCount: 2 },
    ]);
    const reading = describePostChorus(
      "Intro, Verse, Chorus, Post-Chorus, Verse, Chorus, Post-Chorus",
    );
    expect(reading.postChorusCount).toBe(2);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "chorus", "post-chorus", "verse", "chorus",
      "post-chorus",
    ]);
  });

  it("a lyric document keeps hook and chorus distinct", () => {
    const document = [
      "city lights are waking",
      "",
      "[Verse 1]",
      "we walked the river road",
      "",
      "[Chorus]",
      "hold the light",
      "",
      "[Post-Chorus]",
      "hold the light hold the light",
      "",
      "HOOK:",
      "hold the light",
      "",
      "[Final Post-Chorus (4 bars)]",
      "hold the light hold the light",
    ].join("\n");
    const parsed = parsePostChorusDocument(document);
    expect(parsed.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Chorus", "Post-Chorus", "HOOK",
      "Final Post-Chorus",
    ]);
    const reading = describePostChorus(parsed);
    expect(reading.postChorusCount).toBe(2);
    expect(reading.context.hookCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.postChoruses[1].bars).toBe(4);
    expect(reading.returns.exactReturns).toBe(1);
    expect(normalizePostChorusWords("Hold, the LIGHT!")).toEqual([
      "hold", "the", "light",
    ]);
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lengths report the known part only", () => {
    const reading = describePostChorus([
      { label: "Chorus", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Verse" },
      { label: "Chorus", bars: 8 },
      { label: "Post-Chorus" },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.postChorusComplete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.postChorusTotal).toBeNull();
    expect(bars.playedPostChorusTotal).toBeNull();
    expect(bars.knownTotal).toBe(20);
    expect(bars.knownPostChorusTotal).toBe(4);
    expect(bars.postChorusShareOfKnown).toBe(0.2);
    expect(bars.postChorusShareOfTotal).toBeNull();
    expect(bars.statedPostChoruses).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
    expect(reading.returns.returns[1].vsFirst?.barsDifference).toBeNull();
  });

  it("seconds routes: stated, beats, bars, and none", () => {
    const reading = describePostChorus(
      [
        { label: "Post-Chorus", durationSeconds: 10 },
        { label: "Verse" },
        { label: "Post-Chorus", beats: 16, bpm: 120 },
        { label: "Verse" },
        { label: "Post-Chorus", bars: 4 },
        { label: "Verse" },
        { label: "Post-Chorus", bars: 4, bpm: 100 },
      ],
      { beatsPerBar: 4 },
    );
    expect(reading.length.postChorusSeconds).toEqual([
      {
        postChorusOrdinal: 0, sectionIndex: 0, seconds: 10,
        source: "stated",
      },
      {
        postChorusOrdinal: 1, sectionIndex: 2, seconds: 8,
        source: "beats-at-stated-tempo",
      },
      {
        postChorusOrdinal: 3, sectionIndex: 6, seconds: 9.6,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("no non-post-chorus wording: echo is unstated, not zero", () => {
    const reading = describePostChorus([
      { label: "Post-Chorus", text: "hold the light" },
      { label: "Post-Chorus", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.postChorusOnlyWordCount).toBeNull();
    expect(reading.wording.chorusSharedWordCount).toBeNull();
    expect(reading.wording.echoedWords).toEqual([]);
    expect(reading.wording.perPostChorus[0].echoedDistinctWords).toBeNull();
    expect(
      reading.assumptions.some((a) => a.includes("No non-post-chorus")),
    ).toBe(true);
  });

  it("no chorus wording: chorus sharing is unstated beside echo", () => {
    const reading = describePostChorus([
      { label: "Verse", text: "we hold the road" },
      { label: "Post-Chorus", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBe(2); // hold, the
    expect(reading.wording.chorusSharedWordCount).toBeNull();
    expect(
      reading.wording.perPostChorus[0].chorusSharedDistinctWords,
    ).toBeNull();
  });

  it("a post-chorus with no stated wording is described that way", () => {
    const reading = describePostChorus([
      { label: "Chorus", text: "hold the light" },
      { label: "Post-Chorus", bars: 4 },
    ]);
    expect(reading.wording.postChorusesWithoutStatedWording).toBe(1);
    expect(reading.wording.perPostChorus[0].words).toBe(0);
    expect(reading.wording.perPostChorus[0].openingLine).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "post-chorus-without-stated-wording",
    );
    expect(reading.label).not.toContain("instrumental");
  });

  it("key spellings, enharmonic relations, and a bare tonic", () => {
    expect(parsePostChorusKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parsePostChorusKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parsePostChorusKey("A")?.mode).toBeNull();
    expect(parsePostChorusKey("not a key")).toBeNull();
    const reading = describePostChorus([
      { label: "Chorus", key: "Eb major" },
      { label: "Post-Chorus", key: "Eb major", chords: ["Eb", "Bb"] },
      { label: "Verse", key: "Eb major" },
      { label: "Chorus", key: "D# major" },
      { label: "Post-Chorus", key: "D# major", chords: ["D#", "A#"] },
    ]);
    const detail = reading.harmony.perPostChorusKey[1];
    expect(detail.relationToFirstPostChorus).toBe("enharmonic-tonic");
    expect(detail.tonicShiftFromFirstPostChorus).toBe(0);
    expect(detail.relationToPreviousChorus).toBe("same-as-written");
    expect(
      reading.returns.returns[1].vsFirst?.chordSequenceRelation,
    ).toBe("same-identities");
    expect(reading.harmony.returnsDifferentTonicFromFirst).toBe(0);
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describePostChorus(
      [
        { label: "Chorus", bars: 8, startBar: 17 },
        {
          label: "Post-Chorus", bars: 4, startBar: 25, startBeat: 96,
          startSeconds: 57.6,
        },
      ],
      { songBars: 64, songBeats: 256, songDurationSeconds: 153.6 },
    );
    const placement = reading.placement.postChoruses[0];
    expect(placement.startShareOfSongBars).toBe(0.375); // (25-1)/64
    expect(placement.startShareOfSongBeats).toBe(0.375);
    expect(placement.startShareOfSongSeconds).toBe(0.375);
    const unstated = describePostChorus([
      { label: "Post-Chorus", startBar: 25 },
    ]);
    expect(unstated.placement.postChoruses[0].startShareOfSongBars)
      .toBeNull();
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describePostChorus(SONG, {
      ...OPTIONS,
      phraseWordLengths: [1, 2, 9],
    });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(
      reading.assumptions.some((a) => a.includes("outside 2–8")),
    ).toBe(true);
  });

  it("no stated title leaves the title reading unstated", () => {
    const title = describePostChorus(SONG).wording.title;
    expect(title.title).toBeNull();
    expect(title.titleWords).toEqual([]);
    expect(title.titleWordsInPostChoruses).toBeNull();
    expect(title.titlePhraseInPostChorus).toBeNull();
    expect(title.postChorusesWithTitlePhrase).toBeNull();
  });

  it("post-chorus material stated earlier outside a post-chorus", () => {
    const reading = describePostChorus([
      {
        label: "Verse", text: "hold the light", chords: ["F", "G", "C"],
      },
      { label: "Chorus", text: "we are coming home" },
      {
        label: "Post-Chorus", text: "hold the light",
        chords: ["F", "G", "C"],
      },
    ]);
    const echo = reading.materialEchoes[0];
    expect(echo.exactWordingEchoCount).toBe(1);
    expect(echo.exactWordingEchoes[0].label).toBe("Verse");
    expect(echo.chordSequenceEchoCount).toBe(1);
    // The verse carrying the material stays a verse.
    expect(reading.postChorusCount).toBe(1);
    expect(reading.context.verseCount).toBe(1);
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describePostChorus([
      "Post-Chorus:4",
      42,
      "",
      {},
      { text: "hold the light" },
    ]);
    expect(reading.sectionCount).toBe(2);
    expect(reading.postChorusCount).toBe(1);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].given).toBe("42");
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.sections[1].kind).toBe("unlabeled");
    expect(reading.sections[1].isPostChorus).toBe(false);
  });

  it("unusable stated values read as unstated and are named", () => {
    const reading = describePostChorus([
      { label: "Post-Chorus", bars: -4, repeatCount: 0, key: "banana" },
    ]);
    expect(reading.postChoruses[0].bars).toBeNull();
    expect(reading.postChoruses[0].repeatCount).toBe(1);
    expect(reading.postChoruses[0].key).toBe("banana");
    expect(reading.postChoruses[0].parsedKey).toBeNull();
    expect(reading.assumptions.length).toBeGreaterThan(0);
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_POSTCHORUS_SECTIONS + 5 },
      () => "Post-Chorus:4",
    );
    const reading = describePostChorus(many);
    expect(reading.requestedSections).toBe(MAX_POSTCHORUS_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_POSTCHORUS_SECTIONS);
    const longText = Array.from(
      { length: MAX_POSTCHORUS_WORDS_PER_SECTION + 10 },
      () => "light",
    ).join(" ");
    const wordy = describePostChorus([
      { label: "Post-Chorus", text: longText },
    ]);
    expect(wordy.postChoruses[0].words).toHaveLength(
      MAX_POSTCHORUS_WORDS_PER_SECTION,
    );
    expect(wordy.postChoruses[0].statedWordCount).toBe(
      MAX_POSTCHORUS_WORDS_PER_SECTION + 10,
    );
    expect(wordy.postChoruses[0].wordsTruncated).toBe(true);
  });
});

describe("expansion and comparison", () => {
  it("expandPostChorusRepeats lists played sections, kinds unchanged", () => {
    const expanded = expandPostChorusRepeats([
      { label: "Chorus", bars: 8, repeatCount: 2 },
      { label: "Post-Chorus", bars: 4, repeatCount: 2 },
      { label: "Outro", bars: 4 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Chorus", "Chorus", "Post-Chorus", "Post-Chorus", "Outro",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("5 played sections");
    expect(expanded.description).toContain("2 of them post-chorus plays");
    // The repeated chorus is still not a post-chorus after expansion.
    const reread = describePostChorus(expanded.sections);
    expect(reread.postChorusCount).toBe(2);
    expect(reread.context.chorusCount).toBe(2);
  });

  it("comparePostChoruses across the two fixtures", () => {
    const comparison = comparePostChoruses(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([12, 7]);
    expect(comparison.postChorusCounts).toEqual([3, 2]);
    expect(comparison.samePostChorusCount).toBe(false);
    expect(comparison.firstPostChorusPositionShares.first).toBe(0.3636);
    expect(comparison.firstPostChorusPositionShares.second).toBe(0.3333);
    expect(comparison.firstPostChorusPositionShares.difference).toBe(-0.0303);
    expect(comparison.knownPostChorusBars).toEqual({
      first: 12, second: 12, difference: 0,
    });
    expect(comparison.knownPlayedPostChorusBars).toEqual({
      first: 12, second: 20, difference: 8,
    });
    expect(comparison.chorusPostChorusVerseArrivals).toEqual([1, 1]);
    expect(comparison.exactReturns).toEqual([2, 0]);
    expect(comparison.variedReturns).toEqual([0, 1]);
    expect(comparison.previousKindBeforeFirstPostChorus).toEqual([
      "chorus", "chorus",
    ]);
    expect(comparison.nextKindAfterFirstPostChorus).toEqual([
      "verse", "verse",
    ]);
    expect(comparison.shapesOnlyFirst).toContain("exact-returns");
    expect(comparison.shapesOnlySecond).toContain("varied-return");
    expect(comparison.label).toContain("not graded");
  });

  it("shared post-chorus-only words across two songs", () => {
    const comparison = comparePostChoruses(
      [
        { label: "Verse", text: "we walked" },
        { label: "Post-Chorus", text: "hold the light" },
      ],
      [
        { label: "Verse", text: "we crossed" },
        { label: "Post-Chorus", text: "hold the fire" },
      ],
    );
    expect(comparison.sharedPostChorusOnlyWords).toEqual(["hold", "the"]);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describePostChorus(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_POSTCHORUS_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_POSTCHORUS_SHAPES.map((shape) => shape.id);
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
    expect(describePostChorus(SONG, OPTIONS)).toEqual(
      describePostChorus(SONG, OPTIONS),
    );
    expect(describePostChorus(VARIED)).toEqual(describePostChorus(VARIED));
    expect(JSON.stringify(SONG)).toBe(snapshot);
  });
});
