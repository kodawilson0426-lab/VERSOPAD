// Chorus-depth tests (wave 26, lane 6).
// Fixtures are hand-computed: a nine-section song with three exact
// choruses (placement, spacing, written/played totals, wording,
// title, key/chords/voice, neighbors, shapes), a varied return with
// a stated repeat and key/voice change, hook/refrain/pre/post-chorus
// as context only, repetition never promoting a section, stated
// kinds winning over labels, parsing, unstated channels staying
// unstated, unread input, caps, expansion, and comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_CHORUS_SECTIONS,
  MAX_CHORUS_WORDS_PER_SECTION,
  NAMED_CHORUS_SHAPES,
  chorusZoneOf,
  compareChoruses,
  describeChorus,
  expandChorusRepeats,
  isChorusLabel,
  isHookLabel,
  isPostChorusLabel,
  isPreChorusLabel,
  isRefrainLabel,
  normalizeChorusWords,
  parseChorusDocument,
  parseChorusKey,
  parseChorusText,
  type ChorusSectionObject,
} from "../src/music/chorusDepth";
import { errorLanguageIn } from "../src/engine/gates";

const CHORUS_TEXT = "hold the light hold the light\nwe are coming home";

const chorusSection = (
  label: string,
  intensity: number,
): ChorusSectionObject => ({
  label, bars: 8, intensity, bpm: 100, key: "C major",
  chords: ["F", "G", "C"], voice: "group", role: "refrain-line",
  instruments: ["piano", "guitar", "drums", "bass"],
  text: CHORUS_TEXT,
});

const SONG: ChorusSectionObject[] = [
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
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "we crossed the river road",
  },
  chorusSection("Chorus", 7),
  {
    label: "Bridge", bars: 8, intensity: 9, bpm: 110, key: "A minor",
    chords: ["Am", "E", "F"], voice: "lead",
    instruments: ["piano", "guitar"],
    text: "let the dark teach us",
  },
  chorusSection("Final Chorus", 8),
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Hold the Light" };

const VARIED: ChorusSectionObject[] = [
  { label: "Verse 1", bars: 16, text: "we walked the river road" },
  {
    label: "Chorus", bars: 8, key: "C major", chords: ["C", "G"],
    voice: "lead", intensity: 7,
    text: "we hold the light\nwe hold the light",
  },
  { label: "Verse 2", bars: 16, text: "we crossed the river road" },
  {
    label: "Chorus 2", bars: 12, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 9, repeatCount: 2,
    text: "we hold the light tonight",
  },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the nine-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeChorus(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(9);
    expect(reading.chorusCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(9);
    expect(reading.expandedChorusCount).toBe(3);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "pre-chorus", "chorus", "verse", "chorus",
      "bridge", "chorus", "outro",
    ]);
    expect(reading.context.chorusLikeCount).toBe(3);
    expect(reading.context.hookCount).toBe(0);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.chorusLabels).toEqual(["Chorus", "Final Chorus"]);
    const first = reading.placement.choruses[0];
    expect(first.sectionIndex).toBe(3);
    expect(first.sectionsBefore).toBe(3);
    expect(first.sectionsAfter).toBe(5);
    expect(first.positionShare).toBe(0.375);
    expect(first.zone).toBe("middle-third");
    expect(first.previous?.label).toBe("Pre-Chorus");
    expect(first.next?.label).toBe("Verse 2");
    expect(first.nearestVerseBefore).toEqual({
      sectionIndex: 1, label: "Verse 1", sectionsBetween: 1,
    });
    expect(first.nearestPreChorusBefore?.sectionsBetween).toBe(0);
    expect(first.playedBarsBefore).toBe(24); // 4 + 16 + 4
    expect(reading.placement.choruses[2].positionShare).toBe(0.875);
    expect(reading.placement.choruses[2].zone).toBe("closing-third");
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 0, "middle-third": 2, "closing-third": 1,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(3);
    expect(reading.placement.sectionsAfterLast).toBe(1);
    expect(reading.placement.chorusShareOfSections).toBe(0.3333);
    expect(reading.label).toContain("position 4 of 9");
    expect(reading.label).toContain("between Pre-Chorus and Verse 2");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between returns", () => {
    const placement = describeChorus(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(2);
    expect(placement.gaps[0].sectionsBetween).toBe(1);
    expect(placement.gaps[0].kindsBetween).toEqual(["verse"]);
    expect(placement.gaps[0].playedBarsBetween).toBe(16);
    expect(placement.gaps[1].kindsBetween).toEqual(["bridge"]);
    expect(placement.gaps[1].playedBarsBetween).toBe(8);
    expect(placement.meanGapSections).toBe(1);
    expect(placement.medianGapSections).toBe(1);
    expect(placement.minGapSections).toBe(1);
    expect(placement.maxGapSections).toBe(1);
    expect(placement.gapsEvenlySpaced).toBe(true);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
  });

  it("written totals and shares; played equals written with no repeats", () => {
    const length = describeChorus(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.chorusComplete).toBe(true);
    expect(bars.total).toBe(76);
    expect(bars.chorusTotal).toBe(24);
    expect(bars.playedTotal).toBe(76);
    expect(bars.playedChorusTotal).toBe(24);
    expect(bars.chorusShareOfTotal).toBe(0.3158); // 24/76
    expect(bars.meanChorus).toBe(8);
    expect(bars.medianChorus).toBe(8);
    expect(bars.chorusVsMeanVerse).toBe(0.5); // 8 against 16
    expect(bars.chorusValues).toEqual([8, 8, 8]);
    expect(bars.firstChorusValue).toBe(8);
    expect(bars.lastChorusValue).toBe(8);
    const words = length.measures.words;
    expect(words.total).toBe(58);
    expect(words.chorusTotal).toBe(30);
    expect(length.measures.lines.total).toBe(12);
    expect(length.measures.lines.chorusTotal).toBe(6);
    expect(length.eightBarCount).toBe(3);
    expect(length.barLengthUses).toEqual([{ bars: 8, count: 3 }]);
    expect(length.playedBarsBeforeFirstChorus).toBe(24);
    // 8 bars x 4 beats at 100 bpm = 19.2 seconds, labeled derived.
    expect(length.chorusSeconds).toHaveLength(3);
    expect(length.chorusSeconds[0]).toEqual({
      chorusOrdinal: 0, sectionIndex: 3, seconds: 19.2,
      source: "bars-at-stated-tempo",
    });
  });

  it("wording echo, repeated phrases, and the title", () => {
    const wording = describeChorus(SONG, OPTIONS).wording;
    expect(wording.chorusesWithWording).toBe(3);
    expect(wording.chorusesWithoutStatedWording).toBe(0);
    expect(wording.totalChorusWords).toBe(30);
    expect(wording.distinctChorusWords).toBe(7);
    // Echoed from the rest: the, we, are.
    expect(wording.echoedWordCount).toBe(3);
    expect(wording.chorusOnlyWordCount).toBe(4);
    expect(wording.echoedWordShare).toBe(0.4286); // 3/7
    expect(wording.echoedTokenShare).toBe(0.4); // 12/30
    expect(wording.repeatedWordCount).toBe(7);
    expect(wording.mostRepeatedWord).toEqual({ word: "hold", count: 6 });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the light", words: 3, count: 6,
    });
    expect(wording.repeatedPhrases).toContainEqual({
      phrase: "hold the", words: 2, count: 6,
    });
    const detail = wording.perChorus[0];
    expect(detail.words).toBe(10);
    expect(detail.lines).toBe(2);
    expect(detail.wordsPerLine).toBe(5);
    expect(detail.openingLine).toBe("hold the light hold the light");
    expect(detail.closingLine).toBe("we are coming home");
    expect(detail.echoedDistinctWords).toBe(3);
    expect(detail.chorusOnlyDistinctWords).toBe(4);
    // The second chorus echoes the first chorus's exact text.
    expect(wording.perChorus[1].exactEchoCount).toBe(1);
    expect(wording.perChorus[1].exactNonChorusEchoCount).toBe(0);
    expect(wording.perChorus[2].exactEchoCount).toBe(2);
    const title = wording.title;
    expect(title.titleWords).toEqual(["hold", "the", "light"]);
    expect(title.titleWordsInChoruses).toBe(3);
    expect(title.titleWordShareInChoruses).toBe(1);
    expect(title.titlePhraseInChorus).toBe(true);
    expect(title.chorusesWithTitlePhrase).toBe(3);
  });

  it("key, chords, intensity, voice, instruments", () => {
    const reading = describeChorus(SONG, OPTIONS);
    const harmony = reading.harmony;
    expect(harmony.chorusesStatingKey).toBe(3);
    expect(harmony.perChorusKey[0].stated).toBe("C major");
    expect(harmony.perChorusKey[0].relationToPrevious).toBe(
      "same-as-written",
    );
    // Final chorus follows the A-minor bridge.
    expect(harmony.perChorusKey[2].relationToPrevious).toBe(
      "different-tonic",
    );
    expect(harmony.perChorusKey[2].relationToFirstChorus).toBe(
      "same-as-written",
    );
    expect(harmony.returnsDifferentTonicFromFirst).toBe(0);
    expect(harmony.distinctChorusChords).toBe(3); // F, G, C
    expect(harmony.perChorusChords[0].chords).toEqual(["F", "G", "C"]);
    expect(harmony.perChorusChords[0].sharedSymbols).toEqual(["F", "G", "C"]);
    expect(harmony.perChorusChords[0].chorusOnlySymbols).toEqual([]);
    expect(harmony.perChorusChords[1].sequenceRelationToFirstChorus).toBe(
      "same-as-written",
    );
    const contrast = reading.contrast;
    expect(contrast.intensity.chorusMean).toBe(7.3333); // (7+7+8)/3
    expect(contrast.intensity.perChorus[0].deltaFromPrevious).toBe(1); // 7-6
    expect(contrast.intensity.perChorus[2].deltaFromFirstChorus).toBe(1);
    expect(contrast.voice.distinctChorusValues).toEqual(["group"]);
    expect(contrast.voice.chorusesWithChorusOnlyValue).toBe(3);
    expect(contrast.voice.perChorus[0].relationToPrevious).toBe("different");
    expect(contrast.layers.chorusMean).toBe(4);
    expect(contrast.instruments.distinctChorusNames).toBe(4);
    expect(
      contrast.instruments.perChorus[0].enteringFromPrevious,
    ).toEqual(["bass"]);
    expect(contrast.instruments.perChorus[0].leavingFromPrevious).toEqual(
      [],
    );
  });

  it("neighbors, exact returns, and shapes", () => {
    const reading = describeChorus(SONG, OPTIONS);
    const neighbors = reading.neighbors;
    expect(neighbors.chorusesAfterPreChorus).toBe(1);
    expect(neighbors.chorusesAfterVerse).toBe(1);
    expect(neighbors.chorusesAfterBridge).toBe(1);
    expect(neighbors.versePreChorusToChorusArrivals).toBe(1);
    expect(neighbors.chorusesBeforeVerse).toBe(1);
    expect(neighbors.chorusesBeforeBridge).toBe(1);
    expect(neighbors.chorusesBeforeOutro).toBe(1);
    expect(neighbors.previousKindUses.map((u) => u.kind)).toEqual([
      "pre-chorus", "verse", "bridge",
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
    expect(returns.returns[1].vsFirst?.addedDistinctWords).toEqual([]);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("multiple-choruses");
    expect(shapeIds).toContain("evenly-spaced-returns");
    expect(shapeIds).toContain("exact-returns");
    expect(shapeIds).toContain("verse-prechorus-chorus-arrival");
    expect(shapeIds).toContain("title-phrase-in-chorus");
    expect(shapeIds).toContain("eight-bar-chorus");
    expect(shapeIds).not.toContain("chorus-opens-song");
    expect(shapeIds).not.toContain("varied-return");
  });
});

describe("a varied return with a stated repeat", () => {
  it("variation against the first chorus, as written", () => {
    const reading = describeChorus(VARIED);
    expect(reading.chorusCount).toBe(2);
    expect(reading.expandedChorusCount).toBe(3); // 1 + x2
    expect(reading.expandedSectionCount).toBe(6);
    const vsFirst = reading.returns.returns[1].vsFirst;
    expect(vsFirst?.wordingRelation).toBe("shared-words");
    expect(vsFirst?.sharedDistinctWords).toBe(4); // we, hold, the, light
    expect(vsFirst?.addedDistinctWords).toEqual(["tonight"]);
    expect(vsFirst?.droppedDistinctWords).toEqual([]);
    expect(vsFirst?.wordEditDistance).toBe(4);
    expect(vsFirst?.commonOpeningWords).toBe(4);
    expect(vsFirst?.barsDifference).toBe(4); // 12 - 8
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
    expect(shapeIds).toContain("final-chorus-longer");
    expect(shapeIds).toContain("chorus-stated-repeat");
    expect(shapeIds).toContain("key-change-return");
    expect(shapeIds).toContain("voice-change-return");
  });

  it("written and played totals stay separate", () => {
    const bars = describeChorus(VARIED).length.measures.bars;
    expect(bars.total).toBe(56); // 16+8+16+12+4
    expect(bars.chorusTotal).toBe(20); // 8+12 written
    expect(bars.playedTotal).toBe(68); // final chorus played twice
    expect(bars.playedChorusTotal).toBe(32); // 8 + 24
    expect(bars.chorusShareOfTotal).toBe(0.3571); // 20/56
    expect(bars.playedChorusShareOfTotal).toBe(0.4706); // 32/68
    const placement = describeChorus(VARIED).placement;
    expect(placement.chorusShareOfSections).toBe(0.4); // 2/5
    expect(placement.playedChorusShare).toBe(0.5); // 3/6
    expect(placement.gaps[0].sectionsBetween).toBe(1);
    expect(placement.gaps[0].playedBarsBetween).toBe(16);
    expect(placement.gapsEvenlySpaced).toBe(true);
    // One gap only: the evenly-spaced shape needs at least two.
    expect(
      describeChorus(VARIED).shapes.map((s) => s.id),
    ).not.toContain("evenly-spaced-returns");
  });

  it("a normalized-equal return differs only as written", () => {
    const reading = describeChorus([
      { label: "Chorus", text: "Hold the light!" },
      { label: "Verse", text: "we walked" },
      { label: "Chorus", text: "hold  the light" },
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

describe("only labeled choruses count", () => {
  it("repetition alone never promotes a section", () => {
    const reading = describeChorus([
      { label: "Verse 1", text: "hold the light hold the light" },
      { label: "Rain Room", text: "hold the light hold the light" },
      { label: "Verse 2", text: "hold the light hold the light" },
      { text: "hold the light hold the light" },
    ]);
    expect(reading.chorusCount).toBe(0);
    expect(reading.context.kindSequence).toEqual([
      "verse", "custom", "verse", "unlabeled",
    ]);
    expect(reading.placement.choruses).toEqual([]);
    expect(reading.placement.firstPositionShare).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-chorus"]);
    expect(reading.label).toContain("nothing was promoted");
  });

  it("hook, refrain, pre-chorus, and post-chorus are context only", () => {
    const reading = describeChorus([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Hook", bars: 8 },
      { label: "Refrain", bars: 8 },
      { label: "Post-Chorus", bars: 4 },
      { label: "Outro", bars: 4 },
    ]);
    expect(reading.chorusCount).toBe(0);
    expect(reading.context.chorusLikeCount).toBe(2); // hook + refrain
    expect(reading.context.hookCount).toBe(1);
    expect(reading.context.refrainCount).toBe(1);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.postChorusCount).toBe(1);
    expect(reading.length.measures.bars.chorusTotal).toBeNull();
    expect(reading.length.measures.bars.knownChorusTotal).toBe(0);
  });

  it("hook and refrain beside a chorus keep their own kinds", () => {
    const reading = describeChorus([
      "Verse:16", "Chorus:8", "Hook:4", "Verse:16", "Refrain:4",
      "Chorus:8",
    ]);
    expect(reading.chorusCount).toBe(2);
    expect(reading.context.chorusLikeCount).toBe(4);
    expect(reading.placement.gaps[0].kindsBetween).toEqual([
      "hook", "verse", "refrain",
    ]);
    expect(reading.placement.choruses[1].hookRefrainBefore).toBe(2);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "hook-or-refrain-beside-chorus",
    );
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describeChorus([
      { label: "Hook", kind: "chorus", bars: 8 },
      { label: "Chorus", kind: "verse", bars: 16 },
      { label: "Rain Room", kind: "chorus", bars: 8 },
    ]);
    expect(reading.chorusCount).toBe(2);
    expect(reading.choruses.map((s) => s.label)).toEqual([
      "Hook", "Rain Room",
    ]);
    expect(reading.choruses[0].hookLabel).toBe(true);
    expect(reading.choruses[0].kindSource).toBe("stated");
    expect(reading.sections[1].isChorus).toBe(false);
    expect(reading.sections[1].kind).toBe("verse");
    expect(reading.length.measures.bars.chorusTotal).toBe(16);
  });

  it("label spellings are kept verbatim and share the kind", () => {
    expect(isChorusLabel("Chorus")).toBe(true);
    expect(isChorusLabel("Final Chorus")).toBe(true);
    expect(isChorusLabel("Chorus 2")).toBe(true);
    expect(isChorusLabel("Cho")).toBe(true);
    expect(isChorusLabel("Pre-Chorus")).toBe(false);
    expect(isChorusLabel("Hook")).toBe(false);
    expect(isHookLabel("Hook")).toBe(true);
    expect(isRefrainLabel("Refrain")).toBe(true);
    expect(isPreChorusLabel("Pre Chorus")).toBe(true);
    expect(isPostChorusLabel("Post-Chorus")).toBe(true);
    const reading = describeChorus(["Chorus:8", "Verse:16", "Final Chorus:8"]);
    expect(reading.choruses.map((s) => s.label)).toEqual([
      "Chorus", "Final Chorus",
    ]);
    expect(reading.context.chorusLabels).toEqual(["Chorus", "Final Chorus"]);
    const numbered = describeChorus(["Chorus 2:8"]);
    expect(numbered.choruses[0].variant).toBe(2);
    expect(numbered.choruses[0].label).toBe("Chorus 2");
  });
});

describe("placement shapes", () => {
  it("a chorus opening and closing, with runs", () => {
    const reading = describeChorus([
      "Chorus:8", "Chorus:8", "Verse:16", "Chorus:8", "Chorus:8",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.choruses[0].opensSong).toBe(true);
    expect(reading.placement.choruses[3].closesSong).toBe(true);
    expect(reading.placement.choruses[1].runLength).toBe(2);
    expect(reading.placement.choruses[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("chorus-opens-song");
    expect(shapeIds).toContain("chorus-closes-song");
    expect(shapeIds).toContain("opening-chorus-run");
    expect(shapeIds).toContain("closing-chorus-run");
    expect(shapeIds).toContain("consecutive-choruses");
  });

  it("a single chorus as the only section", () => {
    const reading = describeChorus([{ label: "Chorus", bars: 8 }]);
    expect(reading.chorusCount).toBe(1);
    expect(reading.placement.choruses[0].positionShare).toBeNull();
    expect(reading.placement.choruses[0].zone).toBeNull();
    expect(reading.placement.gaps).toEqual([]);
    expect(reading.placement.meanGapSections).toBeNull();
    expect(reading.placement.gapsEvenlySpaced).toBeNull();
    expect(reading.returns.allReturnsExact).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain("chorus-only-section");
    expect(reading.shapes.map((s) => s.id)).toContain("single-chorus");
  });

  it("empty input", () => {
    const reading = describeChorus([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.chorusCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
    expect(chorusZoneOf(0)).toBe("opening-third");
    expect(chorusZoneOf(0.5)).toBe("middle-third");
    expect(chorusZoneOf(1)).toBe("closing-third");
  });

  it("gap lengths expand stated repeats between choruses", () => {
    const reading = describeChorus([
      { label: "Chorus", bars: 8 },
      { label: "Verse", bars: 16, repeatCount: 2 },
      { label: "Chorus", bars: 8 },
    ]);
    const gap = reading.placement.gaps[0];
    expect(gap.sectionsBetween).toBe(1);
    expect(gap.playedSectionsBetween).toBe(2);
    expect(gap.playedBarsBetween).toBe(32);
    expect(reading.placement.choruses[1].playedBarsBefore).toBe(40);
    expect(reading.placement.choruses[1].playedSectionsBefore).toBe(3);
  });
});

describe("parsing", () => {
  it("structure text", () => {
    const parsed = parseChorusText("Verse:16, Pre-Chorus:4, Chorus:8 x2");
    expect(parsed).toEqual([
      { label: "Verse", bars: 16 },
      { label: "Pre-Chorus", bars: 4 },
      { label: "Chorus", bars: 8, repeatCount: 2 },
    ]);
    const reading = describeChorus("Intro, Verse, Chorus, Verse, Chorus");
    expect(reading.chorusCount).toBe(2);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "chorus", "verse", "chorus",
    ]);
  });

  it("a lyric document keeps hook and refrain distinct", () => {
    const document = [
      "city lights are waking",
      "",
      "[Verse 1]",
      "we walked the river road",
      "",
      "[Chorus]",
      "hold the light",
      "we are coming home",
      "",
      "HOOK:",
      "hold the light",
      "",
      "[Final Chorus (8 bars)]",
      "hold the light",
      "we are coming home",
    ].join("\n");
    const parsed = parseChorusDocument(document);
    expect(parsed.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Chorus", "HOOK", "Final Chorus",
    ]);
    const reading = describeChorus(parsed);
    expect(reading.chorusCount).toBe(2);
    expect(reading.context.hookCount).toBe(1);
    expect(reading.choruses[1].bars).toBe(8);
    expect(reading.returns.exactReturns).toBe(1);
    expect(normalizeChorusWords("Hold, the LIGHT!")).toEqual([
      "hold", "the", "light",
    ]);
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lengths report the known part only", () => {
    const reading = describeChorus([
      { label: "Verse", bars: 16 },
      { label: "Chorus", bars: 8 },
      { label: "Verse 2" },
      { label: "Chorus" },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.chorusComplete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.chorusTotal).toBeNull();
    expect(bars.playedChorusTotal).toBeNull();
    expect(bars.knownTotal).toBe(24);
    expect(bars.knownChorusTotal).toBe(8);
    expect(bars.chorusShareOfKnown).toBe(0.3333);
    expect(bars.chorusShareOfTotal).toBeNull();
    expect(bars.statedChoruses).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
    expect(reading.returns.returns[1].vsFirst?.barsDifference).toBeNull();
  });

  it("seconds routes: stated, beats, bars, and none", () => {
    const reading = describeChorus(
      [
        { label: "Chorus", durationSeconds: 20 },
        { label: "Verse" },
        { label: "Chorus", beats: 32, bpm: 120 },
        { label: "Verse" },
        { label: "Chorus", bars: 8 },
        { label: "Verse" },
        { label: "Chorus", bars: 8, bpm: 100 },
      ],
      { beatsPerBar: 4 },
    );
    expect(reading.length.chorusSeconds).toEqual([
      {
        chorusOrdinal: 0, sectionIndex: 0, seconds: 20, source: "stated",
      },
      {
        chorusOrdinal: 1, sectionIndex: 2, seconds: 16,
        source: "beats-at-stated-tempo",
      },
      {
        chorusOrdinal: 3, sectionIndex: 6, seconds: 19.2,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("no non-chorus wording: echo is unstated, not zero", () => {
    const reading = describeChorus([
      { label: "Chorus", text: "hold the light" },
      { label: "Chorus", text: "hold the light" },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.chorusOnlyWordCount).toBeNull();
    expect(reading.wording.echoedWords).toEqual([]);
    expect(reading.wording.perChorus[0].echoedDistinctWords).toBeNull();
    expect(
      reading.assumptions.some((a) => a.includes("No non-chorus wording")),
    ).toBe(true);
  });

  it("a chorus with no stated wording is described that way", () => {
    const reading = describeChorus([
      { label: "Verse", text: "we walked the river road" },
      { label: "Chorus", bars: 8 },
    ]);
    expect(reading.wording.chorusesWithoutStatedWording).toBe(1);
    expect(reading.wording.perChorus[0].words).toBe(0);
    expect(reading.wording.perChorus[0].openingLine).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain(
      "chorus-without-stated-wording",
    );
    expect(reading.label).not.toContain("instrumental");
  });

  it("key spellings, enharmonic relations, and a bare tonic", () => {
    expect(parseChorusKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parseChorusKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parseChorusKey("A")?.mode).toBeNull();
    expect(parseChorusKey("not a key")).toBeNull();
    const reading = describeChorus([
      { label: "Chorus", key: "Eb major", chords: ["Eb", "Bb"] },
      { label: "Verse", key: "Eb major" },
      { label: "Chorus", key: "D# major", chords: ["D#", "A#"] },
    ]);
    const detail = reading.harmony.perChorusKey[1];
    expect(detail.relationToFirstChorus).toBe("enharmonic-tonic");
    expect(detail.tonicShiftFromFirstChorus).toBe(0);
    expect(
      reading.returns.returns[1].vsFirst?.chordSequenceRelation,
    ).toBe("same-identities");
    expect(reading.harmony.returnsDifferentTonicFromFirst).toBe(0);
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describeChorus(
      [
        { label: "Verse", bars: 16, startBar: 1 },
        {
          label: "Chorus", bars: 8, startBar: 17, startBeat: 64,
          startSeconds: 38.4,
        },
      ],
      { songBars: 64, songBeats: 256, songDurationSeconds: 153.6 },
    );
    const placement = reading.placement.choruses[0];
    expect(placement.startShareOfSongBars).toBe(0.25); // (17-1)/64
    expect(placement.startShareOfSongBeats).toBe(0.25);
    expect(placement.startShareOfSongSeconds).toBe(0.25);
    const unstated = describeChorus([{ label: "Chorus", startBar: 17 }]);
    expect(unstated.placement.choruses[0].startShareOfSongBars).toBeNull();
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describeChorus(SONG, {
      ...OPTIONS,
      phraseWordLengths: [1, 2, 9],
    });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(
      reading.assumptions.some((a) => a.includes("outside 2–8")),
    ).toBe(true);
  });

  it("chorus material stated earlier outside a chorus", () => {
    const reading = describeChorus([
      {
        label: "Verse", text: "hold the light", chords: ["F", "G", "C"],
      },
      {
        label: "Chorus", text: "hold the light", chords: ["F", "G", "C"],
      },
    ]);
    const echo = reading.materialEchoes[0];
    expect(echo.exactWordingEchoCount).toBe(1);
    expect(echo.exactWordingEchoes[0].label).toBe("Verse");
    expect(echo.chordSequenceEchoCount).toBe(1);
    // The verse carrying the material stays a verse.
    expect(reading.chorusCount).toBe(1);
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describeChorus([
      "Chorus:8",
      42,
      "",
      {},
      { text: "hold the light" },
    ]);
    expect(reading.sectionCount).toBe(2);
    expect(reading.chorusCount).toBe(1);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].given).toBe("42");
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.sections[1].kind).toBe("unlabeled");
    expect(reading.sections[1].isChorus).toBe(false);
  });

  it("unusable stated values read as unstated and are named", () => {
    const reading = describeChorus([
      { label: "Chorus", bars: -8, repeatCount: 0, key: "banana" },
    ]);
    expect(reading.choruses[0].bars).toBeNull();
    expect(reading.choruses[0].repeatCount).toBe(1);
    expect(reading.choruses[0].key).toBe("banana");
    expect(reading.choruses[0].parsedKey).toBeNull();
    expect(reading.assumptions.length).toBeGreaterThan(0);
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_CHORUS_SECTIONS + 5 },
      () => "Chorus:8",
    );
    const reading = describeChorus(many);
    expect(reading.requestedSections).toBe(MAX_CHORUS_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_CHORUS_SECTIONS);
    const longText = Array.from(
      { length: MAX_CHORUS_WORDS_PER_SECTION + 10 },
      () => "light",
    ).join(" ");
    const wordy = describeChorus([{ label: "Chorus", text: longText }]);
    expect(wordy.choruses[0].words).toHaveLength(
      MAX_CHORUS_WORDS_PER_SECTION,
    );
    expect(wordy.choruses[0].statedWordCount).toBe(
      MAX_CHORUS_WORDS_PER_SECTION + 10,
    );
    expect(wordy.choruses[0].wordsTruncated).toBe(true);
  });
});

describe("expansion and comparison", () => {
  it("expandChorusRepeats lists played sections, kinds unchanged", () => {
    const expanded = expandChorusRepeats([
      { label: "Verse", bars: 16, repeatCount: 2 },
      { label: "Chorus", bars: 8, repeatCount: 2 },
      { label: "Outro", bars: 4 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Verse", "Verse", "Chorus", "Chorus", "Outro",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("5 played sections");
    expect(expanded.description).toContain("2 of them chorus plays");
    // The repeated verse is still not a chorus after expansion.
    expect(describeChorus(expanded.sections).chorusCount).toBe(2);
  });

  it("compareChoruses across the two fixtures", () => {
    const comparison = compareChoruses(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([9, 5]);
    expect(comparison.chorusCounts).toEqual([3, 2]);
    expect(comparison.sameChorusCount).toBe(false);
    expect(comparison.firstChorusPositionShares.first).toBe(0.375);
    expect(comparison.firstChorusPositionShares.second).toBe(0.25);
    expect(comparison.firstChorusPositionShares.difference).toBe(-0.125);
    expect(comparison.knownChorusBars).toEqual({
      first: 24, second: 20, difference: -4,
    });
    expect(comparison.knownPlayedChorusBars).toEqual({
      first: 24, second: 32, difference: 8,
    });
    expect(comparison.exactReturns).toEqual([2, 0]);
    expect(comparison.variedReturns).toEqual([0, 1]);
    expect(comparison.previousKindBeforeFirstChorus).toEqual([
      "pre-chorus", "verse",
    ]);
    expect(comparison.shapesOnlyFirst).toContain("exact-returns");
    expect(comparison.shapesOnlySecond).toContain("varied-return");
    expect(comparison.label).toContain("not graded");
  });

  it("shared chorus-only words across two songs", () => {
    const comparison = compareChoruses(
      [
        { label: "Verse", text: "we walked" },
        { label: "Chorus", text: "hold the light" },
      ],
      [
        { label: "Verse", text: "we crossed" },
        { label: "Chorus", text: "hold the fire" },
      ],
    );
    expect(comparison.sharedChorusOnlyWords).toEqual(["hold", "the"]);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describeChorus(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_CHORUS_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_CHORUS_SHAPES.map((shape) => shape.id);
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

  it("the reading is deterministic", () => {
    expect(describeChorus(SONG, OPTIONS)).toEqual(
      describeChorus(SONG, OPTIONS),
    );
    expect(describeChorus(VARIED)).toEqual(describeChorus(VARIED));
  });
});
