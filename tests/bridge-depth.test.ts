// Bridge-depth tests (wave 23, lane 6).
// Fixtures are hand-computed: an eight-section song with one
// eight-bar bridge between choruses (placement, length shares,
// wording novelty, key/chord contrast, intensity/tempo contrast,
// what follows), a two-bridge sequence with a middle-eight label
// and a repeated bridge, bridge wording returns, no-bridge and
// single-bridge sequences, stated-kind and unlabeled sections,
// parsing of text/documents, unread input listed with reasons,
// caps, and expansion/comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_BRIDGE_SECTIONS,
  bridgeZoneOf,
  chordIdentityOf,
  compareBridges,
  describeBridge,
  expandBridgeRepeats,
  isBridgeLabel,
  isMiddleEightLabel,
  keyRelationOf,
  normalizeBridgeWords,
  parseBridgeDocument,
  parseBridgeKey,
  parseBridgeText,
  type BridgeSectionObject,
} from "../src/music/bridgeDepth";
import { errorLanguageIn } from "../src/engine/gates";

const CHORUS_TEXT = "hold the light hold the light\nwe are coming home";

const SONG: BridgeSectionObject[] = [
  {
    label: "Intro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", text: "city lights are waking",
  },
  {
    label: "Verse 1", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead", role: "story",
    text: "we walked the river road at dawn\nwe carried every word we knew",
  },
  {
    label: "Chorus", bars: 8, intensity: 7, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group", role: "hook",
    text: CHORUS_TEXT,
  },
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead", role: "story",
    text: "we crossed the river road at dusk\nwe carried every word we knew",
  },
  {
    label: "Chorus", bars: 8, intensity: 7, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group", role: "hook",
    text: CHORUS_TEXT,
  },
  {
    label: "Bridge", bars: 8, intensity: 9, bpm: 110, key: "A minor",
    chords: ["Am", "E", "F"], voice: "lead", role: "confession",
    text: "if the river takes the road\nlet the dark teach us to swim",
  },
  {
    label: "Final Chorus", bars: 8, intensity: 8, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group", role: "hook",
    text: CHORUS_TEXT,
  },
  { label: "Outro", bars: 4, intensity: 2, voice: "lead",
    text: "city lights are sleeping" },
];

describe("the eight-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeBridge(SONG, { beatsPerBar: 4 });
    expect(reading.sectionCount).toBe(8);
    expect(reading.bridgeCount).toBe(1);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "chorus", "verse", "chorus", "bridge",
      "chorus", "outro",
    ]);
    expect(reading.context.chorusLikeCount).toBe(3);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.distinctKinds).toBe(5);
    expect(reading.context.distinctLabels).toBe(7);
    const at = reading.placement.bridges[0];
    expect(at.sectionIndex).toBe(5);
    expect(at.sectionsBefore).toBe(5);
    expect(at.sectionsAfter).toBe(2);
    expect(at.positionShare).toBe(0.7143); // 5/7
    expect(at.zone).toBe("closing-third");
    expect(at.previous?.label).toBe("Chorus");
    expect(at.next?.label).toBe("Final Chorus");
    expect(at.nearestChorusLikeBefore).toEqual({
      sectionIndex: 4, label: "Chorus", sectionsBetween: 0,
    });
    expect(at.nearestVerseBefore?.sectionIndex).toBe(3);
    expect(at.nearestVerseAfter).toBeNull();
    expect(at.chorusLikeBefore).toBe(2);
    expect(at.chorusLikeAfter).toBe(1);
    expect(at.versesBefore).toBe(2);
    expect(at.playedBarsBefore).toBe(52); // 4+16+8+16+8
    expect(reading.placement.bridgesPerChorusLike).toBe(0.3333);
    expect(reading.label).toContain("position 6 of 8");
    expect(reading.label).toContain("between Chorus and Final Chorus");
    expect(reading.label).toContain("not graded");
  });

  it("length shares and derived seconds", () => {
    const reading = describeBridge(SONG, { beatsPerBar: 4 });
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.total).toBe(72);
    expect(bars.bridgeTotal).toBe(8);
    expect(bars.bridgeShareOfTotal).toBe(0.1111);
    expect(bars.meanSection).toBe(9);
    expect(bars.meanBridge).toBe(8);
    expect(bars.meanNonBridge).toBe(9.1429); // 64/7
    expect(bars.medianSection).toBe(8);
    expect(bars.bridgeVsMeanSection).toBe(0.8889);
    expect(bars.bridgeVsMeanChorusLike).toBe(1);
    expect(bars.bridgeVsMeanVerse).toBe(0.5);
    expect(reading.length.middleEight).toEqual({
      labeledCount: 0, eightBarCount: 1, bridgesStatingBars: 1,
      eightBarShareOfStated: 1,
    });
    // 8 bars x 4 beats at 110 bpm = 17.4545 seconds, labeled derived.
    expect(reading.length.bridgeSeconds).toEqual([
      {
        bridgeOrdinal: 0, sectionIndex: 5, seconds: 17.4545,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("wording novelty against the rest of the song", () => {
    const reading = describeBridge(SONG);
    const wording = reading.wording;
    expect(wording.totalBridgeWords).toBe(13);
    expect(wording.distinctBridgeWords).toBe(11);
    // Shared with the rest: the, river, road. The other 8 are new.
    expect(wording.bridgeOnlyWordCount).toBe(8);
    expect(wording.sharedWordCount).toBe(3);
    expect(wording.novelWordShare).toBe(0.7273); // 8/11
    expect(wording.novelTokenShare).toBe(0.6154); // 8/13, "the" x3 shared
    expect(wording.repeatedWordCount).toBe(1); // "the" three times
    expect(wording.repeatedPhraseCount).toBe(0);
    const detail = wording.perBridge[0];
    expect(detail.words).toBe(13);
    expect(detail.lines).toBe(2);
    expect(detail.wordsPerLine).toBe(6.5);
    expect(detail.longestLineWords).toBe(7);
    expect(detail.shortestLineWords).toBe(6);
    expect(detail.novelDistinctWords).toBe(8);
    expect(detail.commonOpeningWithPrevious).toBe(0);
    expect(detail.commonClosingWithNext).toBe(0);
  });

  it("key, chords, intensity, tempo, voice, and role contrast", () => {
    const reading = describeBridge(SONG);
    const key = reading.harmony.perBridgeKey[0];
    expect(key.relationToPrevious).toBe("different-tonic");
    expect(key.tonicShiftFromPrevious).toBe(9); // C up to A
    expect(key.tonicShiftToNext).toBe(3); // A up to C
    expect(reading.harmony.distinctKeys).toEqual([
      { key: "C|major", statedForms: ["C major"], count: 6, bridgeCount: 0 },
      { key: "A|minor", statedForms: ["A minor"], count: 1, bridgeCount: 1 },
    ]);
    const chords = reading.harmony.perBridgeChords[0];
    expect(chords.newSymbols).toEqual(["E"]);
    expect(chords.sharedSymbols).toEqual(["Am", "F"]);
    expect(chords.openingMatchesPreviousClosing).toBe(false); // C -> Am
    expect(chords.closingMatchesNextOpening).toBe(true); // F -> F
    expect(reading.harmony.bridgeOnlyChordCount).toBe(1);
    expect(reading.harmony.sharedChordCount).toBe(2);

    const intensity = reading.contrast.intensity;
    expect(intensity.bridgeMean).toBe(9);
    expect(intensity.nonBridgeMean).toBe(4.8571); // 34/7
    expect(intensity.difference).toBe(4.1429);
    expect(intensity.ratio).toBe(1.8529); // 63/34
    expect(intensity.perBridge[0].deltaFromPrevious).toBe(2);
    expect(intensity.perBridge[0].directionFromPrevious).toBe("rising");
    expect(intensity.perBridge[0].deltaToNext).toBe(-1);
    const bpm = reading.contrast.bpm;
    expect(bpm.difference).toBe(10);
    expect(bpm.ratio).toBe(1.1);
    const voice = reading.contrast.voice.perBridge[0];
    expect(voice.relationToPrevious).toBe("different"); // group -> lead
    expect(voice.newToSong).toBe(false);
    expect(reading.contrast.role.perBridge[0].newToSong).toBe(true);
    expect(reading.contrast.role.bridgesWithNewValue).toBe(1);
  });

  it("what follows, the first-bridge return, and the shapes", () => {
    const reading = describeBridge(SONG);
    const follow = reading.follow.perBridge[0];
    expect(follow.next?.kind).toBe("chorus");
    expect(follow.nextIsReturn).toBe(true);
    expect(follow.nextIsFirstAppearance).toBe(false);
    expect(follow.nextIsFinalChorusLike).toBe(true);
    expect(follow.kindsFirstAppearingAfter).toEqual(["outro"]);
    expect(reading.follow.bridgesFollowedByChorusLike).toBe(1);
    expect(reading.returns[0].wordingRelation).toBe("exact");
    expect(reading.returns[0].wordEditDistance).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-bridge",
      "bridge-between-chorus-like",
      "bridge-before-final-chorus-like",
      "bridge-after-two-chorus-like",
      "eight-bar-bridge",
      "every-bridge-eight-bars",
      "key-change-into-bridge",
      "intensity-peak-at-bridge",
    ]);
  });
});

describe("two bridges, one of them a middle eight", () => {
  const reading = describeBridge(
    "Verse:16, Chorus:8, Middle 8:8, Chorus:8, Bridge 2:4 x2, Outro:4",
  );

  it("placement, gaps, repeats, and length", () => {
    expect(reading.sectionCount).toBe(6);
    expect(reading.bridgeCount).toBe(2);
    expect(reading.expandedSectionCount).toBe(7);
    expect(reading.expandedBridgeCount).toBe(3);
    expect(reading.placement.bridges.map((b) => b.positionShare)).toEqual([
      0.4, 0.8,
    ]);
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 0, "middle-third": 1, "closing-third": 1,
    });
    expect(reading.placement.gaps).toEqual([
      {
        fromBridgeOrdinal: 0, toBridgeOrdinal: 1, sectionsBetween: 1,
        playedSectionsBetween: 1, playedBarsBetween: 8,
      },
    ]);
    const bars = reading.length.measures.bars;
    expect(bars.total).toBe(48);
    expect(bars.bridgeTotal).toBe(12);
    expect(bars.playedBridgeTotal).toBe(16); // 8 + 4x2
    expect(bars.bridgeShareOfTotal).toBe(0.25);
    expect(bars.meanBridge).toBe(6);
    expect(bars.minBridge).toBe(4);
    expect(bars.maxBridge).toBe(8);
    expect(reading.length.middleEight).toEqual({
      labeledCount: 1, eightBarCount: 1, bridgesStatingBars: 2,
      eightBarShareOfStated: 0.5,
    });
    expect(reading.bridges[1].variant).toBe(2);
    expect(reading.bridges[0].middleEightLabel).toBe(true);
  });

  it("shapes and what follows each bridge", () => {
    expect(reading.follow.perBridge[1].next?.kind).toBe("outro");
    expect(reading.follow.perBridge[1].nextIsFirstAppearance).toBe(true);
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "multiple-bridges",
      "bridge-in-middle-third",
      "bridge-between-chorus-like",
      "bridge-before-final-chorus-like",
      "bridge-after-two-chorus-like",
      "bridge-followed-by-first-appearance",
      "eight-bar-bridge",
      "middle-eight-label",
    ]);
  });
});

describe("bridge wording returns", () => {
  it("variant and normalized-exact returns against the first bridge", () => {
    const reading = describeBridge([
      { label: "Verse", text: "alpha beta gamma" },
      { label: "Bridge", bars: 8, text: "we fall we rise again" },
      { label: "Chorus", text: "alpha beta" },
      { label: "Bridge", bars: 6, text: "we fall we rise higher" },
      { label: "Chorus", text: "alpha beta" },
      { label: "Bridge", bars: 8, text: "We fall, we rise again!" },
    ]);
    expect(reading.returns.map((r) => r.wordingRelation)).toEqual([
      "exact", "variant", "normalized-exact",
    ]);
    const variant = reading.returns[1];
    expect(variant.wordEditDistance).toBe(1);
    expect(variant.sharedDistinctWords).toBe(3); // we, fall, rise
    expect(variant.distinctWordJaccard).toBe(0.6); // 3/5
    expect(variant.commonOpeningWords).toBe(4);
    expect(variant.commonClosingWords).toBe(0);
    expect(variant.barsDelta).toBe(-2);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "bridge-returns-exact-wording",
    );
    expect(reading.shapes.map((s) => s.id)).not.toContain(
      "every-bridge-varies-wording",
    );
  });

  it("repeated phrases inside bridge wording", () => {
    const reading = describeBridge([
      { label: "Verse", text: "alpha" },
      { label: "Bridge", text: "hold on hold on hold on" },
    ]);
    expect(reading.wording.searchedPhraseLengths).toEqual([2, 3, 4]);
    expect(reading.wording.repeatedPhraseCount).toBe(5);
    expect(reading.wording.repeatedPhrases[0]).toEqual({
      phrase: "hold on", wordLength: 2, count: 3, sections: [1],
    });
  });

  it("all-new and all-shared bridge words", () => {
    const allNew = describeBridge([
      { label: "Verse", text: "alpha beta" },
      { label: "Bridge", text: "gamma delta" },
    ]);
    expect(allNew.wording.novelWordShare).toBe(1);
    expect(allNew.shapes.map((s) => s.id)).toContain("bridge-words-all-new");

    const allShared = describeBridge([
      { label: "Verse", key: "C major", intensity: 5, text: "hold the light" },
      { label: "Bridge", key: "C major", intensity: 1, text: "hold the light" },
      { label: "Chorus", key: "C major", intensity: 6, text: "hold the light" },
    ]);
    expect(allShared.wording.novelWordShare).toBe(0);
    expect(allShared.shapes.map((s) => s.id)).toEqual(
      expect.arrayContaining([
        "bridge-words-all-shared",
        "same-key-through-bridge",
        "intensity-valley-at-bridge",
      ]),
    );
  });

  it("no non-bridge wording means novelty is unstated, not total", () => {
    const reading = describeBridge([
      { label: "Verse" },
      { label: "Bridge", text: "gamma delta" },
    ]);
    expect(reading.wording.novelWordShare).toBeNull();
    expect(reading.wording.bridgeOnlyWordCount).toBe(0);
    expect(reading.wording.perBridge[0].novelDistinctWords).toBeNull();
    expect(reading.assumptions.join(" ")).toContain(
      "No non-bridge wording was stated",
    );
  });
});

describe("identification honesty", () => {
  it("no bridge stated: nothing is promoted by position", () => {
    const reading = describeBridge(
      "Verse:16, Chorus:8, Breakdown:8, Chorus:8",
    );
    expect(reading.bridgeCount).toBe(0);
    expect(reading.placement.bridges).toEqual([]);
    expect(reading.placement.bridgesPerChorusLike).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-bridge-stated"]);
    expect(reading.label).toContain("no section labeled bridge");
  });

  it("a stated kind wins over the label, both ways", () => {
    const reading = describeBridge([
      { label: "Rain Room", kind: "bridge", bars: 6 },
      { label: "Bridge", kind: "breakdown", bars: 4 },
      { text: "la la la" },
    ]);
    expect(reading.bridgeCount).toBe(1);
    expect(reading.bridges[0].label).toBe("Rain Room");
    expect(reading.bridges[0].kindSource).toBe("stated");
    expect(reading.sections[1].isBridge).toBe(false);
    expect(reading.sections[2].kind).toBe("unlabeled");
    expect(reading.sections[2].isBridge).toBe(false);
  });

  it("a lone bridge opens and closes; position share is null", () => {
    const reading = describeBridge(["Bridge:8"]);
    expect(reading.placement.bridges[0].positionShare).toBeNull();
    expect(reading.placement.bridges[0].zone).toBeNull();
    expect(reading.placement.bridgesPerChorusLike).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-bridge", "bridge-opens", "bridge-closes",
      "eight-bar-bridge", "every-bridge-eight-bars",
    ]);
  });

  it("consecutive bridges", () => {
    const reading = describeBridge("Verse, Bridge, Bridge 2, Chorus");
    expect(reading.placement.consecutivePairs).toBe(1);
    expect(reading.placement.gaps[0].sectionsBetween).toBe(0);
    expect(reading.follow.bridgesFollowedByBridge).toBe(1);
    expect(reading.shapes.map((s) => s.id)).toContain("consecutive-bridges");
  });

  it("empty input reads as empty", () => {
    const reading = describeBridge([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections to read");
  });
});

describe("keys and chords as spelled", () => {
  it("key parsing and relations", () => {
    expect(parseBridgeKey("Eb major")).toMatchObject({
      tonic: "Eb", tonicPitchClass: 3, mode: "major",
    });
    expect(parseBridgeKey("Am")).toMatchObject({
      tonic: "A", tonicPitchClass: 9, mode: "minor",
    });
    expect(parseBridgeKey("A")?.mode).toBeNull();
    expect(parseBridgeKey("F# dorian")?.mode).toBe("dorian");
    expect(parseBridgeKey("banana")).toBeNull();
    expect(parseBridgeKey("H major")).toBeNull();
    expect(
      keyRelationOf(parseBridgeKey("Eb major"), parseBridgeKey("D# major")),
    ).toBe("enharmonic-tonic");
    expect(
      keyRelationOf(parseBridgeKey("C major"), parseBridgeKey("C minor")),
    ).toBe("same-tonic-mode-differs");
    expect(keyRelationOf(null, parseBridgeKey("C major"))).toBe("unstated");
  });

  it("chord identity is enharmonic; unreadable symbols stay verbatim", () => {
    expect(chordIdentityOf("Eb")).toBe(chordIdentityOf("D#"));
    expect(chordIdentityOf("Am7")).not.toBe(chordIdentityOf("A7"));
    expect(chordIdentityOf("Q7")).toBe("Q7");
    const reading = describeBridge([
      { label: "Verse", chords: ["C", "G"] },
      { label: "Bridge", chords: ["Eb", "Q7"] },
      { label: "Chorus", chords: ["D#", "C"] },
    ]);
    // Eb in the bridge is the D# of the chorus: shared, not new.
    expect(reading.harmony.perBridgeChords[0].sharedSymbols).toEqual(["Eb"]);
    expect(reading.harmony.perBridgeChords[0].newSymbols).toEqual(["Q7"]);
    expect(reading.harmony.unparsedChords).toEqual([
      { symbol: "Q7", count: 1 },
    ]);
  });

  it("label helpers", () => {
    expect(isBridgeLabel("Middle 8")).toBe(true);
    expect(isBridgeLabel("Breakdown")).toBe(false);
    expect(isMiddleEightLabel("Middle Eight")).toBe(true);
    expect(isMiddleEightLabel("Bridge")).toBe(false);
    expect(normalizeBridgeWords("Don't stop, BELIEVING!")).toEqual([
      "don't", "stop", "believing",
    ]);
    expect(bridgeZoneOf(0)).toBe("opening-third");
    expect(bridgeZoneOf(0.5)).toBe("middle-third");
    expect(bridgeZoneOf(0.9)).toBe("closing-third");
  });
});

describe("lengths only where stated", () => {
  it("incomplete lengths keep totals null and known parts labeled", () => {
    const reading = describeBridge("Verse, Bridge:8, Chorus:8");
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(false);
    expect(bars.total).toBeNull();
    expect(bars.knownTotal).toBe(16);
    expect(bars.knownBridgeTotal).toBe(8);
    expect(bars.bridgeShareOfKnown).toBe(0.5);
    expect(bars.bridgeShareOfTotal).toBeNull();
    expect(reading.placement.bridges[0].playedBarsBefore).toBeNull();
  });

  it("stated starts as shares of stated song lengths", () => {
    const reading = describeBridge(
      [
        { label: "Verse", bars: 32 },
        {
          label: "Bridge", bars: 8, startBar: 33, startBeat: 128,
          startSeconds: 90,
        },
        { label: "Chorus", bars: 24 },
      ],
      { songBars: 64, songBeats: 256, songDurationSeconds: 180 },
    );
    const at = reading.placement.bridges[0];
    expect(at.startShareOfSongBars).toBe(0.5); // (33-1)/64
    expect(at.startShareOfSongBeats).toBe(0.5);
    expect(at.startShareOfSongSeconds).toBe(0.5);
  });

  it("derived seconds: stated wins, beats at a stated tempo next", () => {
    const reading = describeBridge([
      { label: "Verse" },
      { label: "Bridge", beats: 32, bpm: 120 },
      { label: "Bridge 2", durationSeconds: 20, beats: 32, bpm: 120 },
      { label: "Bridge 3", bars: 8 },
    ]);
    expect(reading.length.bridgeSeconds).toEqual([
      {
        bridgeOrdinal: 0, sectionIndex: 1, seconds: 16,
        source: "beats-at-stated-tempo",
      },
      {
        bridgeOrdinal: 1, sectionIndex: 2, seconds: 20, source: "stated",
      },
    ]);
  });

  it("stated line/word counts without wording; mismatch is named", () => {
    const reading = describeBridge([
      { label: "Verse", lines: 8, words: 40 },
      { label: "Bridge", lines: 4, words: 20 },
    ]);
    expect(reading.bridges[0].lineCountSource).toBe("stated");
    expect(reading.length.measures.lines.bridgeValues).toEqual([4]);
    expect(reading.length.measures.words.bridgeShareOfTotal).toBe(0.3333);

    const mismatch = describeBridge([
      { label: "Bridge", text: "one two", lines: 5 },
    ]);
    expect(mismatch.bridges[0].lineCount).toBe(1);
    expect(mismatch.assumptions.join(" ")).toContain("counts differently");
  });

  it("options outside their ranges are set aside and named", () => {
    const reading = describeBridge(SONG, {
      bpm: -5,
      timeSignature: "banana",
      phraseWordLengths: [1, 9, 2],
    });
    const assumptions = reading.assumptions.join(" ");
    expect(assumptions).toContain("bpm option");
    expect(assumptions).toContain("time signature");
    expect(assumptions).toContain("Phrase lengths 1, 9");
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
  });
});

describe("parsing", () => {
  it("structure text", () => {
    expect(parseBridgeText("Intro, Verse:16, Chorus x2, Middle 8:8")).toEqual([
      { label: "Intro" },
      { label: "Verse", bars: 16 },
      { label: "Chorus", repeatCount: 2 },
      { label: "Middle 8", bars: 8 },
    ]);
  });

  it("a lyric document keeps wording and header bar counts", () => {
    const document = [
      "opening words here",
      "[Verse 1]",
      "we walked home",
      "# Chorus",
      "hold the light",
      "**Bridge (8 bars)**",
      "if the river takes the road",
      "let the dark teach us",
      "[Final Chorus]",
      "hold the light",
    ].join("\n");
    const sections = parseBridgeDocument(document);
    expect(sections.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Verse 1", "Chorus", "Bridge", "Final Chorus",
    ]);
    const reading = describeBridge(sections);
    expect(reading.bridgeCount).toBe(1);
    expect(reading.bridges[0].bars).toBe(8);
    expect(reading.bridges[0].lines).toHaveLength(2);
    expect(reading.placement.bridges[0].previous?.label).toBe("Chorus");
    expect(reading.placement.bridges[0].next?.label).toBe("Final Chorus");
    expect(reading.wording.perBridge[0].openingLine).toBe(
      "if the river takes the road",
    );
  });

  it("a document with no headers is one unlabeled section", () => {
    const reading = describeBridge(
      parseBridgeDocument("just some words\nmore words"),
    );
    expect(reading.sectionCount).toBe(1);
    expect(reading.bridgeCount).toBe(0);
  });
});

describe("unread input, caps, transforms, comparison", () => {
  it("unread input is listed with reasons, never dropped quietly", () => {
    const reading = describeBridge([
      42,
      "",
      {},
      { label: "Bridge", bars: -3, repeatCount: 0, intensity: Number.NaN },
    ]);
    expect(reading.unread).toHaveLength(3);
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.bridgeCount).toBe(1);
    expect(reading.bridges[0].bars).toBeNull();
    expect(reading.bridges[0].repeatCount).toBe(1);
    const assumptions = reading.assumptions.join(" ");
    expect(assumptions).toContain("bars");
    expect(assumptions).toContain("repeatCount");
    expect(assumptions).toContain("intensity");
  });

  it("input past the cap is counted, not read", () => {
    const reading = describeBridge(
      Array.from({ length: MAX_BRIDGE_SECTIONS + 5 }, () => "Verse"),
    );
    expect(reading.truncated).toBe(true);
    expect(reading.requestedSections).toBe(MAX_BRIDGE_SECTIONS + 5);
    expect(reading.sectionCount).toBe(MAX_BRIDGE_SECTIONS);
  });

  it("expansion carries the other channels", () => {
    const expanded = expandBridgeRepeats(
      "Verse:16, Bridge:8 x2, Chorus:8",
    );
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Verse", "Bridge", "Bridge", "Chorus",
    ]);
    expect(expanded.sections[1]).toEqual({ label: "Bridge", bars: 8 });
    expect(expanded.description).toContain("4 played sections");
    expect(expanded.description).toContain("2 of them bridge plays");
  });

  it("comparison pairs counts, placement, and shapes", () => {
    const comparison = compareBridges(
      SONG,
      "Verse:16, Chorus:8, Breakdown:8, Chorus:8",
    );
    expect(comparison.bridgeCounts).toEqual([1, 0]);
    expect(comparison.sameBridgeCount).toBe(false);
    expect(comparison.firstBridgePositionShares.first).toBe(0.7143);
    expect(comparison.firstBridgePositionShares.second).toBeNull();
    expect(comparison.knownBridgeBars).toEqual({
      first: 8, second: 0, difference: -8,
    });
    expect(comparison.nextKindAfterFirstBridge).toEqual(["chorus", null]);
    expect(comparison.shapesOnlySecond).toEqual(["no-bridge-stated"]);
    expect(comparison.label).toContain("nothing was promoted");
  });
});

describe("descriptive contract", () => {
  it("no grading keys anywhere in the reading or comparison", () => {
    const forbidden = new Set([
      "score", "rank", "grade", "level", "error", "correct", "fix",
      "severity",
    ]);
    const keys = new Set<string>();
    const collect = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value !== null && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) {
          keys.add(key);
          collect(inner);
        }
      }
    };
    collect(describeBridge(SONG, { beatsPerBar: 4 }));
    collect(compareBridges(SONG, "Verse, Bridge, Chorus"));
    collect(expandBridgeRepeats(SONG));
    for (const key of keys) expect(forbidden.has(key)).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeBridge(SONG, { beatsPerBar: 4 });
    const texts = [
      reading.label,
      ...reading.assumptions,
      ...reading.shapes.map((s) => `${s.name} ${s.description}`),
      compareBridges(SONG, "Verse, Chorus").label,
      expandBridgeRepeats(SONG).description,
    ];
    for (const text of texts) expect(errorLanguageIn(text)).toBeNull();
  });
});
