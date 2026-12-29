// Verse-depth tests (wave 27, lane 6).
// Fixtures are hand-computed: a nine-section song with three varied
// verses (placement, spacing, written/played totals, wording, title,
// key/chords/voice, neighbors, shapes), a shorter later verse with a
// stated repeat and key/voice change, pre-chorus/chorus/bridge/hook/
// refrain as context only and never folded, repetition never
// promoting a section, stated kinds winning over labels, parsing,
// unstated channels staying unstated, unread input, caps, expansion,
// and comparison. No grading: labels pass the error-language gate
// and readings carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_VERSE_SECTIONS,
  MAX_VERSE_WORDS_PER_SECTION,
  NAMED_VERSE_SHAPES,
  compareVerses,
  describeVerse,
  expandVerseRepeats,
  isBridgeLabel,
  isChorusLabel,
  isHookLabel,
  isPostChorusLabel,
  isPreChorusLabel,
  isRefrainLabel,
  isVerseLabel,
  normalizeVerseWords,
  parseVerseDocument,
  parseVerseKey,
  parseVerseText,
  verseZoneOf,
  type VerseSectionObject,
} from "../src/music/verseDepth";
import { errorLanguageIn } from "../src/engine/gates";

const verseSection = (
  label: string,
  intensity: number,
  text: string,
): VerseSectionObject => ({
  label, bars: 16, intensity, bpm: 100, key: "C major",
  chords: ["C", "Am", "F", "G"], voice: "lead",
  instruments: ["piano", "guitar", "drums"], text,
});

const SONG: VerseSectionObject[] = [
  {
    label: "Intro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are waking",
  },
  verseSection("Verse 1", 4, "we walked the river road\nunder a paper moon"),
  {
    label: "Pre-Chorus", bars: 4, intensity: 6, bpm: 100, key: "C major",
    chords: ["Am", "G"], voice: "lead",
    instruments: ["piano", "guitar", "drums"],
    text: "and the dark is lifting",
  },
  {
    label: "Chorus", bars: 8, intensity: 7, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: "hold the light hold the light\nwe are coming home",
  },
  verseSection("Verse 2", 4, "we crossed the river road\nunder a paper moon"),
  {
    label: "Chorus", bars: 8, intensity: 7, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: "hold the light hold the light\nwe are coming home",
  },
  {
    label: "Bridge", bars: 8, intensity: 9, bpm: 110, key: "A minor",
    chords: ["Am", "E", "F"], voice: "lead",
    instruments: ["piano", "guitar"],
    text: "let the dark teach us",
  },
  verseSection("Final Verse", 5, "we walked the river home\nunder a paper moon"),
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Paper Moon" };

const VARIED: VerseSectionObject[] = [
  {
    label: "Verse 1", bars: 16, key: "C major", chords: ["C", "G"],
    voice: "lead", intensity: 4, text: "we walked the river road",
  },
  { label: "Chorus", bars: 8, text: "hold the light" },
  {
    label: "Verse 2", bars: 8, key: "D major", chords: ["D", "A"],
    voice: "group", intensity: 6, repeatCount: 2,
    text: "we walked the river road tonight",
  },
  { label: "Outro", bars: 4, text: "city lights are sleeping" },
];

describe("the nine-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeVerse(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(9);
    expect(reading.verseCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(9);
    expect(reading.expandedVerseCount).toBe(3);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "pre-chorus", "chorus", "verse", "chorus",
      "bridge", "verse", "outro",
    ]);
    expect(reading.context.chorusCount).toBe(2);
    expect(reading.context.chorusLikeCount).toBe(2);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.bridgeCount).toBe(1);
    expect(reading.context.verseLabels).toEqual([
      "Verse 1", "Verse 2", "Final Verse",
    ]);
    const first = reading.placement.verses[0];
    expect(first.sectionIndex).toBe(1);
    expect(first.variant).toBe(1);
    expect(first.sectionsBefore).toBe(1);
    expect(first.sectionsAfter).toBe(7);
    expect(first.positionShare).toBe(0.125);
    expect(first.zone).toBe("opening-third");
    expect(first.previous?.label).toBe("Intro");
    expect(first.next?.label).toBe("Pre-Chorus");
    expect(first.nearestPreChorusAfter?.sectionsBetween).toBe(0);
    expect(first.nearestChorusAfter).toEqual({
      sectionIndex: 3, label: "Chorus", sectionsBetween: 1,
    });
    expect(first.playedBarsBefore).toBe(4);
    expect(reading.placement.verses[1].positionShare).toBe(0.5);
    expect(reading.placement.verses[2].positionShare).toBe(0.875);
    expect(reading.placement.verses[2].zone).toBe("closing-third");
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 1, "middle-third": 1, "closing-third": 1,
    });
    expect(reading.placement.sectionsBeforeFirst).toBe(1);
    expect(reading.placement.sectionsAfterLast).toBe(1);
    expect(reading.placement.verseShareOfSections).toBe(0.3333);
    expect(reading.label).toContain("position 2 of 9");
    expect(reading.label).toContain("between Intro and Pre-Chorus");
    expect(reading.label).toContain("not graded");
  });

  it("spacing between verses counts the context between them", () => {
    const placement = describeVerse(SONG, OPTIONS).placement;
    expect(placement.gaps).toHaveLength(2);
    expect(placement.gaps[0].sectionsBetween).toBe(2);
    expect(placement.gaps[0].kindsBetween).toEqual(["pre-chorus", "chorus"]);
    expect(placement.gaps[0].chorusesBetween).toBe(1);
    expect(placement.gaps[0].playedBarsBetween).toBe(12); // 4 + 8
    expect(placement.gaps[1].kindsBetween).toEqual(["chorus", "bridge"]);
    expect(placement.gaps[1].playedBarsBetween).toBe(16); // 8 + 8
    expect(placement.meanGapSections).toBe(2);
    expect(placement.gapsEvenlySpaced).toBe(true);
    expect(placement.consecutivePairs).toBe(0);
    expect(placement.longestRunLength).toBe(1);
  });

  it("written totals and shares; played equals written with no repeats", () => {
    const length = describeVerse(SONG, OPTIONS).length;
    const bars = length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.verseComplete).toBe(true);
    expect(bars.total).toBe(84);
    expect(bars.verseTotal).toBe(48);
    expect(bars.playedTotal).toBe(84);
    expect(bars.playedVerseTotal).toBe(48);
    expect(bars.verseShareOfTotal).toBe(0.5714); // 48/84
    expect(bars.meanVerse).toBe(16);
    expect(bars.verseVsMeanChorus).toBe(2); // 16 against 8
    expect(bars.verseValues).toEqual([16, 16, 16]);
    const words = length.measures.words;
    expect(words.total).toBe(65);
    expect(words.verseTotal).toBe(27);
    expect(length.measures.lines.verseTotal).toBe(6);
    expect(length.sixteenBarCount).toBe(3);
    expect(length.barLengthUses).toEqual([{ bars: 16, count: 3 }]);
    expect(length.playedBarsBeforeFirstVerse).toBe(4);
    // 16 bars x 4 beats at 100 bpm = 38.4 seconds, labeled derived.
    expect(length.verseSeconds).toHaveLength(3);
    expect(length.verseSeconds[0]).toEqual({
      verseOrdinal: 0, sectionIndex: 1, seconds: 38.4,
      source: "bars-at-stated-tempo",
    });
  });

  it("wording echo, repeated phrases, and the title", () => {
    const wording = describeVerse(SONG, OPTIONS).wording;
    expect(wording.versesWithWording).toBe(3);
    expect(wording.versesWithoutStatedWording).toBe(0);
    expect(wording.totalVerseWords).toBe(27);
    expect(wording.distinctVerseWords).toBe(11);
    // Echoed from the rest of the song: home, the, we.
    expect(wording.echoedWordCount).toBe(3);
    expect(wording.verseOnlyWordCount).toBe(8);
    expect(wording.title.titleWordsInVerses).toBe(2);
    expect(wording.title.titleWordShareInVerses).toBe(1);
    expect(wording.title.titlePhraseInVerse).toBe(true);
    expect(wording.title.versesWithTitlePhrase).toBe(3);
    expect(wording.perVerse[0].openingLine).toBe("we walked the river road");
    expect(wording.perVerse[0].closingLine).toBe("under a paper moon");
  });

  it("variation between verses is read as written", () => {
    const variation = describeVerse(SONG, OPTIONS).variation;
    expect(variation.verses[0].vsFirst).toBeNull();
    const second = variation.verses[1].vsFirst;
    expect(second?.wordingRelation).toBe("shared-words");
    expect(second?.addedDistinctWords).toEqual(["crossed"]);
    expect(second?.droppedDistinctWords).toEqual(["walked"]);
    expect(second?.barsDifference).toBe(0);
    expect(second?.keyRelation).toBe("same-as-written");
    expect(second?.chordSequenceRelation).toBe("same-as-written");
    expect(second?.voiceRelation).toBe("same");
    const last = variation.verses[2].vsFirst;
    expect(last?.addedDistinctWords).toEqual(["home"]);
    expect(last?.droppedDistinctWords).toEqual(["road"]);
    expect(last?.intensityDifference).toBe(1);
    expect(variation.exactLaterVerses).toBe(0);
    expect(variation.variedLaterVerses).toBe(2);
    expect(variation.allLaterVersesExact).toBe(false);
    expect(variation.distinctNormalizedTexts).toBe(3);
    expect(variation.sameBarsAsFirstCount).toBe(2);
  });

  it("harmony, contrast, and neighbors stay beside the verse", () => {
    const reading = describeVerse(SONG, OPTIONS);
    expect(reading.harmony.versesStatingKey).toBe(3);
    expect(reading.harmony.distinctVerseChords).toBe(4);
    expect(reading.harmony.versesStatingChords).toBe(3);
    expect(reading.harmony.perVerseChords[0].chords).toEqual([
      "C", "Am", "F", "G",
    ]);
    expect(reading.contrast.voice.distinctVerseValues).toEqual(["lead"]);
    expect(reading.contrast.voice.perVerse[0].verseOnlyValue).toBe(false);
    expect(reading.contrast.intensity.verseMean).toBe(4.3333);
    expect(reading.contrast.intensity.nonVerseMean).toBe(5.5);
    expect(reading.neighbors.versesAfterIntro).toBe(1);
    expect(reading.neighbors.versesBeforePreChorus).toBe(1);
    expect(reading.neighbors.versePreChorusChorusSequences).toBe(1);
    expect(reading.neighbors.versesAfterChorus).toBe(1);
    expect(reading.neighbors.versesAfterBridge).toBe(1);
    expect(reading.neighbors.versesBeforeOutro).toBe(1);
    expect(reading.neighbors.verseToChorusDepartures).toBe(1); // Verse 2
    const shapeIds = reading.shapes.map((shape) => shape.id);
    expect(shapeIds).toContain("multiple-verses");
    expect(shapeIds).toContain("verse-after-intro");
    expect(shapeIds).toContain("verse-before-pre-chorus");
    expect(shapeIds).toContain("verse-pre-chorus-chorus-sequence");
    expect(shapeIds).toContain("sixteen-bar-verse");
    expect(shapeIds).toContain("varied-later-verse");
    expect(shapeIds).toContain("evenly-spaced-verses");
    expect(shapeIds).toContain("title-phrase-in-verse");
    expect(shapeIds).not.toContain("exact-repeat-verses");
    expect(shapeIds).not.toContain("verse-opens-song");
  });
});

describe("a shorter later verse with a stated repeat", () => {
  it("written and played totals are kept apart", () => {
    const reading = describeVerse(VARIED);
    expect(reading.verseCount).toBe(2);
    expect(reading.expandedSectionCount).toBe(5);
    expect(reading.expandedVerseCount).toBe(3);
    const bars = reading.length.measures.bars;
    expect(bars.verseTotal).toBe(24); // 16 + 8, written
    expect(bars.playedVerseTotal).toBe(32); // 16 + 8 x2, played
    expect(bars.total).toBe(36);
    expect(bars.playedTotal).toBe(44);
    expect(reading.placement.playedVerseShare).toBe(0.6); // 3 of 5
    expect(reading.placement.verseShareOfSections).toBe(0.5);
  });

  it("key, voice, length, and wording change as stated", () => {
    const reading = describeVerse(VARIED);
    const vsFirst = reading.variation.verses[1].vsFirst;
    expect(vsFirst?.barsDifference).toBe(-8);
    expect(vsFirst?.keyRelation).toBe("different-tonic");
    expect(vsFirst?.tonicShiftFromReference).toBe(2); // C up to D
    expect(vsFirst?.voiceRelation).toBe("different");
    expect(vsFirst?.addedDistinctWords).toEqual(["tonight"]);
    expect(vsFirst?.repeatCountDifference).toBe(1);
    expect(reading.harmony.laterVersesDifferentTonicFromFirst).toBe(1);
    expect(reading.variation.shorterThanFirstCount).toBe(1);
    const shapeIds = reading.shapes.map((shape) => shape.id);
    expect(shapeIds).toContain("final-verse-shorter");
    expect(shapeIds).toContain("key-change-later-verse");
    expect(shapeIds).toContain("voice-change-later-verse");
    expect(shapeIds).toContain("verse-stated-repeat");
    expect(shapeIds).toContain("eight-bar-verse");
    expect(shapeIds).toContain("verse-opens-song");
  });
});

describe("honesty contract", () => {
  it("pre-chorus, chorus, bridge, hook, and refrain are never folded", () => {
    const reading = describeVerse([
      "Pre-Chorus", "Chorus", "Post-Chorus", "Hook", "Refrain",
      "Bridge", "Verse 1",
    ]);
    expect(reading.verseCount).toBe(1);
    expect(reading.context.preChorusCount).toBe(1);
    expect(reading.context.postChorusCount).toBe(1);
    expect(reading.context.chorusCount).toBe(1);
    expect(reading.context.bridgeCount).toBe(1);
    expect(reading.context.hookCount).toBe(1);
    expect(reading.context.refrainCount).toBe(1);
    expect(reading.context.chorusLikeCount).toBe(3);
    expect(reading.context.nonVerseCount).toBe(6);
  });

  it("repetition and placement never promote a section to a verse", () => {
    const reading = describeVerse([
      { label: "Rain Room", text: "we walked the river road" },
      { label: "Chorus", text: "we walked the river road" },
      { text: "we walked the river road" },
    ]);
    expect(reading.verseCount).toBe(0);
    expect(reading.sections.map((s) => s.kind)).toEqual([
      "custom", "chorus", "unlabeled",
    ]);
    expect(reading.shapes.map((s) => s.id)).toContain("no-verse");
    expect(reading.label).toContain("no section labeled verse");
    expect(reading.placement.sectionsBeforeFirst).toBeNull();
  });

  it("a stated kind wins over the label in both directions", () => {
    const reading = describeVerse([
      { label: "Chorus", kind: "verse", bars: 16 },
      { label: "Verse 2", kind: "chorus", bars: 8 },
    ]);
    expect(reading.verseCount).toBe(1);
    expect(reading.sections[0].isVerse).toBe(true);
    expect(reading.sections[0].label).toBe("Chorus");
    expect(reading.sections[0].chorusLabel).toBe(true);
    expect(reading.sections[1].isVerse).toBe(false);
    expect(reading.sections[1].kind).toBe("chorus");
    expect(reading.sections[1].label).toBe("Verse 2");
    expect(reading.context.verseLabels).toEqual(["Chorus"]);
  });

  it("labels and variants are kept verbatim", () => {
    const reading = describeVerse(["Verse", "Verse 2", "Final Verse", "V"]);
    expect(reading.verseCount).toBe(4);
    expect(reading.context.verseLabels).toEqual([
      "Verse", "Verse 2", "Final Verse", "V",
    ]);
    expect(reading.sections.map((s) => s.variant)).toEqual([
      null, 2, null, null,
    ]);
    expect(reading.context.distinctLabels).toBe(4);
    expect(isVerseLabel("Verse 3")).toBe(true);
    expect(isVerseLabel("Pre-Chorus")).toBe(false);
    expect(isChorusLabel("Final Chorus")).toBe(true);
    expect(isBridgeLabel("Middle 8")).toBe(true);
    expect(isHookLabel("Hook")).toBe(true);
    expect(isRefrainLabel("Refrain")).toBe(true);
    expect(isPreChorusLabel("Pre-Chorus")).toBe(true);
    expect(isPostChorusLabel("Post-Chorus")).toBe(true);
  });

  it("unstated lengths make totals null and keep the known part labeled", () => {
    const reading = describeVerse([
      { label: "Verse 1", bars: 16 },
      { label: "Chorus" },
      { label: "Verse 2" },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.total).toBeNull();
    expect(bars.verseTotal).toBeNull();
    expect(bars.knownTotal).toBe(16);
    expect(bars.knownVerseTotal).toBe(16);
    expect(bars.verseShareOfKnown).toBe(1);
    expect(bars.verseShareOfTotal).toBeNull();
    expect(bars.meanVerse).toBe(16);
    expect(bars.statedVerses).toBe(1);
    expect(reading.placement.gaps[0].playedBarsBetween).toBeNull();
  });

  it("a verse with no stated wording is never called instrumental", () => {
    const reading = describeVerse([
      { label: "Verse 1", bars: 16 },
      { label: "Chorus", bars: 8, text: "hold the light" },
      { label: "Verse 2", bars: 16 },
    ]);
    expect(reading.wording.versesWithWording).toBe(0);
    expect(reading.wording.versesWithoutStatedWording).toBe(2);
    expect(reading.variation.unstatedWordingLaterVerses).toBe(1);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "verse-without-stated-wording",
    );
    expect(JSON.stringify(reading)).not.toContain("instrumental");
  });

  it("echo comparison is unstated where the rest states no wording", () => {
    const reading = describeVerse([
      { label: "Verse 1", text: "we walked the river road" },
      { label: "Chorus", bars: 8 },
    ]);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.wording.verseOnlyWordCount).toBeNull();
    expect(reading.assumptions.join(" ")).toContain(
      "No non-verse wording was stated",
    );
  });

  it("unstated channels compare as unstated, not same or changed", () => {
    const reading = describeVerse([
      {
        label: "Verse 1", bars: 16, key: "C major", chords: ["C"],
        voice: "lead", text: "we walked",
      },
      { label: "Verse 2", text: "we crossed" },
    ]);
    const vsFirst = reading.variation.verses[1].vsFirst;
    expect(vsFirst?.barsDifference).toBeNull();
    expect(vsFirst?.keyRelation).toBe("unstated");
    expect(vsFirst?.chordSequenceRelation).toBe("unstated");
    expect(vsFirst?.voiceRelation).toBe("unstated");
    expect(vsFirst?.sharedChordCount).toBeNull();
  });

  it("keys are read as spelled; a bare tonic states no mode", () => {
    expect(parseVerseKey("A")?.mode).toBeNull();
    expect(parseVerseKey("Eb major")?.tonicPitchClass).toBe(
      parseVerseKey("D# major")?.tonicPitchClass,
    );
    const reading = describeVerse([
      { label: "Verse 1", key: "Eb major" },
      { label: "Verse 2", key: "D# major" },
      { label: "Verse 3", key: "somewhere bright" },
    ]);
    expect(reading.variation.verses[1].vsFirst?.keyRelation).toBe(
      "enharmonic-tonic",
    );
    expect(reading.sections[2].key).toBe("somewhere bright");
    expect(reading.sections[2].parsedKey).toBeNull();
    expect(reading.assumptions.join(" ")).toContain("kept verbatim");
  });

  it("exact and normalized-equal later verses are told apart", () => {
    const exact = describeVerse([
      { label: "Verse 1", text: "We walked, the river road." },
      { label: "Chorus", text: "hold the light" },
      { label: "Verse 2", text: "We walked, the river road." },
    ]);
    expect(exact.variation.exactLaterVerses).toBe(1);
    expect(exact.variation.allLaterVersesExact).toBe(true);
    expect(exact.shapes.map((s) => s.id)).toContain("exact-repeat-verses");
    const normalized = describeVerse([
      { label: "Verse 1", text: "We walked, the river road." },
      { label: "Verse 2", text: "we walked the river road" },
    ]);
    expect(normalized.variation.exactLaterVerses).toBe(0);
    expect(normalized.variation.normalizedEqualLaterVerses).toBe(1);
    expect(normalized.variation.allLaterVersesNormalizedEqual).toBe(true);
    expect(normalized.shapes.map((s) => s.id)).toContain(
      "normalized-equal-verses",
    );
  });

  it("material stated earlier outside verses is an echo, not a verse", () => {
    const reading = describeVerse([
      { label: "Intro", text: "we walked the river road", chords: ["C", "G"] },
      {
        label: "Verse 1", text: "we walked the river road",
        chords: ["C", "G"],
      },
    ]);
    expect(reading.materialEchoes[0].exactWordingEchoCount).toBe(1);
    expect(reading.materialEchoes[0].exactWordingEchoes[0].label).toBe(
      "Intro",
    );
    expect(reading.materialEchoes[0].chordSequenceEchoCount).toBe(1);
    expect(reading.verseCount).toBe(1);
  });
});

describe("parsing, placement edges, and transforms", () => {
  it("structure text parses bars and kinds as written", () => {
    const sections = parseVerseText(
      "Intro:4, Verse 1:16, Pre-Chorus:4, Chorus:8, Verse 2 x2",
    );
    expect(sections.map((s) => s.label)).toEqual([
      "Intro", "Verse 1", "Pre-Chorus", "Chorus", "Verse 2",
    ]);
    const reading = describeVerse(sections);
    expect(reading.verseCount).toBe(2);
    expect(reading.expandedVerseCount).toBe(3);
    expect(reading.length.measures.bars.knownVerseTotal).toBe(16);
  });

  it("a lyric document keeps wording under its headers", () => {
    const sections = parseVerseDocument([
      "an opening line",
      "[Verse 1]",
      "we walked the river road",
      "under a paper moon",
      "Pre-Chorus:",
      "and the dark is lifting",
      "[Chorus]",
      "hold the light",
      "VERSE 2",
      "we crossed the river road",
    ].join("\n"));
    const reading = describeVerse(sections);
    expect(reading.sections.map((s) => s.kind)).toEqual([
      "unlabeled", "verse", "pre-chorus", "chorus", "verse",
    ]);
    expect(reading.verseCount).toBe(2);
    expect(reading.verses[0].text).toContain("paper moon");
    expect(reading.wording.totalVerseWords).toBe(14);
  });

  it("a single verse as the only section has no position share", () => {
    const reading = describeVerse(["Verse 1"]);
    expect(reading.placement.verses[0].positionShare).toBeNull();
    expect(reading.placement.verses[0].zone).toBeNull();
    expect(reading.placement.verses[0].opensSong).toBe(true);
    expect(reading.placement.verses[0].closesSong).toBe(true);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("single-verse");
    expect(shapeIds).toContain("verse-only-section");
    expect(verseZoneOf(0)).toBe("opening-third");
    expect(verseZoneOf(0.5)).toBe("middle-third");
    expect(verseZoneOf(1)).toBe("closing-third");
  });

  it("consecutive verses form runs at the opening and close", () => {
    const reading = describeVerse([
      "Verse 1", "Verse 2", "Chorus", "Verse 3", "Final Verse",
    ]);
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(2);
    expect(reading.placement.longestRunLength).toBe(2);
    expect(reading.placement.verses[1].positionInRun).toBe(1);
    const shapeIds = reading.shapes.map((s) => s.id);
    expect(shapeIds).toContain("opening-verse-run");
    expect(shapeIds).toContain("closing-verse-run");
    expect(shapeIds).toContain("consecutive-verses");
  });

  it("played gaps expand stated repeats; written gaps do not", () => {
    const reading = describeVerse([
      { label: "Verse 1" },
      { label: "Chorus", repeatCount: 3 },
      { label: "Verse 2" },
    ]);
    expect(reading.placement.gaps[0].sectionsBetween).toBe(1);
    expect(reading.placement.gaps[0].playedSectionsBetween).toBe(3);
    expect(reading.placement.verseShareOfSections).toBe(0.6667);
    expect(reading.placement.playedVerseShare).toBe(0.4); // 2 of 5
  });

  it("stated starts share against stated song lengths only", () => {
    const reading = describeVerse(
      [{ label: "Intro", bars: 4 }, { label: "Verse 1", startBar: 5 }],
      { songBars: 84 },
    );
    expect(reading.placement.verses[0].startShareOfSongBars).toBe(0.0476);
    const unstated = describeVerse([{ label: "Verse 1", startBar: 5 }]);
    expect(unstated.placement.verses[0].startShareOfSongBars).toBeNull();
  });

  it("seconds are stated, derived at a stated tempo, or absent", () => {
    const reading = describeVerse([
      { label: "Verse 1", durationSeconds: 30 },
      { label: "Verse 2", beats: 64, bpm: 120 },
      { label: "Verse 3", bars: 16 },
    ]);
    expect(reading.length.verseSeconds).toEqual([
      {
        verseOrdinal: 0, sectionIndex: 0, seconds: 30, source: "stated",
      },
      {
        verseOrdinal: 1, sectionIndex: 1, seconds: 32,
        source: "beats-at-stated-tempo",
      },
    ]);
  });

  it("expansion lists plays and never reclassifies a section", () => {
    const expanded = expandVerseRepeats([
      { label: "Verse 1", repeatCount: 2, bars: 16 },
      { label: "Chorus", repeatCount: 2, bars: 8 },
    ]);
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Verse 1", "Verse 1", "Chorus", "Chorus",
    ]);
    expect(expanded.sections.every((s) => s.repeatCount === undefined))
      .toBe(true);
    expect(expanded.description).toContain("2 of them verse plays");
    const reread = describeVerse(expanded.sections);
    expect(reread.verseCount).toBe(2);
    expect(reread.context.chorusCount).toBe(2);
  });

  it("comparison counts both sides without grading either", () => {
    const comparison = compareVerses(SONG, VARIED, OPTIONS);
    expect(comparison.sectionCounts).toEqual([9, 4]);
    expect(comparison.verseCounts).toEqual([3, 2]);
    expect(comparison.sameVerseCount).toBe(false);
    expect(comparison.knownVerseBars).toEqual({
      first: 48, second: 24, difference: -24,
    });
    expect(comparison.knownPlayedVerseBars.second).toBe(32);
    expect(comparison.variedLaterVerses).toEqual([2, 1]);
    expect(comparison.previousKindBeforeFirstVerse).toEqual(["intro", null]);
    expect(comparison.label).toContain("not graded");
  });

  it("empty and unread input are counted as given", () => {
    const empty = describeVerse([]);
    expect(empty.sectionCount).toBe(0);
    expect(empty.verseCount).toBe(0);
    expect(empty.label).toContain("No sections to read");
    const unread = describeVerse([42, {}, "Verse 1"]);
    expect(unread.unread).toHaveLength(2);
    expect(unread.sectionCount).toBe(1);
    expect(unread.verses[0].index).toBe(2);
  });

  it("caps count what they do not read", () => {
    const many = Array.from(
      { length: MAX_VERSE_SECTIONS + 5 },
      () => "Verse",
    );
    const reading = describeVerse(many);
    expect(reading.requestedSections).toBe(MAX_VERSE_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_VERSE_SECTIONS);
    const wordy = describeVerse([{
      label: "Verse 1",
      text: Array.from(
        { length: MAX_VERSE_WORDS_PER_SECTION + 10 },
        () => "moon",
      ).join(" "),
    }]);
    expect(wordy.verses[0].statedWordCount).toBe(
      MAX_VERSE_WORDS_PER_SECTION + 10,
    );
    expect(wordy.verses[0].words).toHaveLength(MAX_VERSE_WORDS_PER_SECTION);
    expect(wordy.verses[0].wordsTruncated).toBe(true);
  });

  it("word normalization matches the hook reading", () => {
    expect(normalizeVerseWords("Don't stop, BELIEVING!")).toEqual([
      "don't", "stop", "believing",
    ]);
    const reading = describeVerse([{
      label: "Verse 1", text: "paper moon paper moon over the river",
    }]);
    expect(reading.wording.repeatedPhrases).toContainEqual({
      phrase: "paper moon", words: 2, count: 2,
    });
    expect(reading.wording.title.title).toBeNull();
    expect(reading.wording.title.titleWordsInVerses).toBeNull();
  });

  it("no grading keys or error language anywhere in the reading", () => {
    const reading = describeVerse(SONG, OPTIONS);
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
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_VERSE_SHAPES) {
      expect(errorLanguageIn(`${shape.name} ${shape.definition}`)).toBeNull();
    }
  });
});
