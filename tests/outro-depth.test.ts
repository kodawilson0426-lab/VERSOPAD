// Outro-depth tests (wave 25, lane 6).
// Fixtures are hand-computed: an eight-section song closing with a
// four-bar outro carrying the title and a fade-out cue (placement,
// exit tails, length shares, wording echo, key/chord/instrument
// contrast, what precedes, shapes), early and repeated outros, a
// closing outro run, no-outro and outro-only sequences, stated-kind
// and unlabeled sections, parsing of text/documents, unread input
// listed with reasons, caps, and expansion/comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_OUTRO_SECTIONS,
  MAX_OUTRO_WORDS_PER_SECTION,
  NAMED_OUTRO_SHAPES,
  compareOutros,
  describeOutro,
  expandOutroRepeats,
  isEndingLabel,
  isFinaleLabel,
  isOutroLabel,
  normalizeOutroWords,
  outroZoneOf,
  parseOutroDocument,
  parseOutroKey,
  parseOutroText,
  type OutroSectionObject,
} from "../src/music/outroDepth";
import { errorLanguageIn } from "../src/engine/gates";

const CHORUS_TEXT = "hold the light hold the light\nwe are coming home";

const SONG: OutroSectionObject[] = [
  {
    label: "Intro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", role: "greeting",
    instruments: ["piano"], cues: ["fade-in"],
    text: "city lights are waking\nwe are coming home",
  },
  {
    label: "Verse 1", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead", role: "story",
    instruments: ["piano", "guitar", "drums"],
    text: "we walked the river road at dawn\nwe carried every word we knew",
  },
  {
    label: "Chorus", bars: 8, intensity: 7, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group", role: "hook",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: CHORUS_TEXT,
  },
  {
    label: "Verse 2", bars: 16, intensity: 4, bpm: 100, key: "C major",
    chords: ["C", "Am", "F", "G"], voice: "lead", role: "story",
    instruments: ["piano", "guitar", "drums"],
    text: "we crossed the river road at dusk\nwe carried every word we knew",
  },
  {
    label: "Chorus", bars: 8, intensity: 7, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group", role: "hook",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: CHORUS_TEXT,
  },
  {
    label: "Bridge", bars: 8, intensity: 9, bpm: 110, key: "A minor",
    chords: ["Am", "E", "F"], voice: "lead", role: "confession",
    instruments: ["piano", "guitar"],
    text: "if the river takes the road\nlet the dark teach us to swim",
  },
  {
    label: "Final Chorus", bars: 8, intensity: 8, bpm: 100, key: "C major",
    chords: ["F", "G", "C"], voice: "group", role: "hook",
    instruments: ["piano", "guitar", "drums", "bass"],
    text: CHORUS_TEXT,
  },
  {
    label: "Outro", bars: 4, intensity: 2, bpm: 100, key: "C major",
    chords: ["C", "G"], voice: "lead", role: "farewell",
    instruments: ["piano"], cues: ["fade-out"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "City Lights" };

describe("the eight-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeOutro(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(8);
    expect(reading.outroCount).toBe(1);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "chorus", "verse", "chorus", "bridge",
      "chorus", "outro",
    ]);
    expect(reading.context.chorusLikeCount).toBe(3);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.introCount).toBe(1);
    expect(reading.context.distinctKinds).toBe(5);
    expect(reading.context.distinctLabels).toBe(7);
    expect(reading.context.firstKind).toBe("intro");
    expect(reading.context.lastKind).toBe("outro");
    const at = reading.placement.outros[0];
    expect(at.sectionIndex).toBe(7);
    expect(at.sectionsBefore).toBe(7);
    expect(at.sectionsAfter).toBe(0);
    expect(at.positionShare).toBe(1);
    expect(at.zone).toBe("closing-third");
    expect(at.opensSong).toBe(false);
    expect(at.closesSong).toBe(true);
    expect(at.runLength).toBe(1);
    expect(at.previous?.label).toBe("Final Chorus");
    expect(at.next).toBeNull();
    expect(at.nearestChorusLikeBefore).toEqual({
      sectionIndex: 6, label: "Final Chorus", sectionsBetween: 0,
    });
    expect(at.nearestVerseBefore?.sectionsBetween).toBe(3);
    expect(at.kindsBefore).toEqual(["intro", "verse", "chorus", "bridge"]);
    expect(at.playedBarsAfter).toBe(0);
    expect(at.playedShareAfter).toBe(0);
    expect(reading.placement.closingRunLength).toBe(1);
    expect(reading.placement.earlierOutroCount).toBe(0);
    expect(reading.placement.outroShareOfSections).toBe(0.125);
    expect(reading.label).toContain("position 8 of 8");
    expect(reading.label).toContain("closing after Final Chorus");
    expect(reading.label).toContain("not graded");
  });

  it("exit tails after each landmark", () => {
    const reading = describeOutro(SONG, OPTIONS);
    const exit = reading.exit;
    expect(exit.lastNonOutro.section?.label).toBe("Final Chorus");
    expect(exit.lastNonOutro.sectionsAfter).toBe(1);
    expect(exit.lastNonOutro.outrosAfter).toBe(1);
    expect(exit.lastNonOutro.tail?.bars.value).toBe(4);
    // 4 bars x 4 beats at 100 bpm = 9.6 seconds, labeled derived.
    expect(exit.lastNonOutro.secondsAfter).toBe(9.6);
    expect(exit.lastNonOutro.secondsSource).toBe("derived");
    expect(exit.lastChorusLike.tail?.bars.value).toBe(4);
    expect(exit.lastVerse.section?.label).toBe("Verse 2");
    expect(exit.lastVerse.tail?.bars.value).toBe(28); // 8+8+8+4
    expect(exit.lastVerse.secondsAfter).toBe(65.4545);
    expect(exit.lastWording.section?.label).toBe("Outro");
    expect(exit.lastWording.secondsAfter).toBe(0);
    expect(exit.lastWording.secondsSource).toBe("none-after");
    expect(exit.lastNonOutroWording.section?.label).toBe("Final Chorus");
    expect(exit.lastBridge.tail?.bars.value).toBe(12);
    expect(exit.lastBridge.secondsAfter).toBe(28.8);
  });

  it("length shares and derived seconds", () => {
    const reading = describeOutro(SONG, OPTIONS);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.total).toBe(72);
    expect(bars.outroTotal).toBe(4);
    expect(bars.outroShareOfTotal).toBe(0.0556);
    expect(bars.meanSection).toBe(9);
    expect(bars.meanOutro).toBe(4);
    expect(bars.meanNonOutro).toBe(9.7143); // 68/7
    expect(bars.outroVsMeanVerse).toBe(0.25);
    expect(bars.outroVsMeanChorusLike).toBe(0.5);
    expect(bars.outroVsMeanIntro).toBe(1);
    expect(bars.lastOutroValue).toBe(4);
    const words = reading.length.measures.words;
    expect(words.total).toBe(81);
    expect(words.outroTotal).toBe(4);
    expect(words.outroShareOfTotal).toBe(0.0494);
    expect(reading.length.measures.lines.total).toBe(15);
    expect(reading.length.fourBarCount).toBe(1);
    expect(reading.length.barLengthUses).toEqual([{ bars: 4, count: 1 }]);
    expect(reading.length.closingRunPlayedBars).toBe(4);
    expect(reading.length.outroSeconds).toEqual([
      {
        outroOrdinal: 0, sectionIndex: 7, seconds: 9.6,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("wording echo and the title in the outro", () => {
    const reading = describeOutro(SONG, OPTIONS);
    const wording = reading.wording;
    expect(wording.outrosWithWording).toBe(1);
    expect(wording.outrosWithoutStatedWording).toBe(0);
    expect(wording.lastWordingIsOutro).toBe(true);
    expect(wording.totalOutroWords).toBe(4);
    expect(wording.distinctOutroWords).toBe(4);
    // Echoed from the rest: city, lights, are.
    expect(wording.echoedWordCount).toBe(3);
    expect(wording.outroOnlyWordCount).toBe(1);
    expect(wording.outroOnlyWords).toEqual([
      { word: "sleeping", count: 1 },
    ]);
    expect(wording.echoedWordShare).toBe(0.75);
    expect(wording.echoedTokenShare).toBe(0.75);
    expect(wording.repeatedWordCount).toBe(0);
    const detail = wording.perOutro[0];
    expect(detail.words).toBe(4);
    expect(detail.lines).toBe(1);
    expect(detail.openingLine).toBe("city lights are sleeping");
    expect(detail.closingLine).toBe("city lights are sleeping");
    expect(detail.commonClosingWithPrevious).toBe(0);
    expect(detail.exactEchoCount).toBe(0);
    expect(wording.title.titleWords).toEqual(["city", "lights"]);
    expect(wording.title.titleWordsInOutros).toBe(2);
    expect(wording.title.titleWordShareInOutros).toBe(1);
    expect(wording.title.titlePhraseInOutro).toBe(true);
    expect(wording.title.titlePhraseInLastOutro).toBe(true);
  });

  it("key, chords, intensity, tempo, layers, voice, role, cues", () => {
    const reading = describeOutro(SONG, OPTIONS);
    const key = reading.harmony.perOutroKey[0];
    expect(key.relationToPrevious).toBe("same-as-written");
    expect(key.tonicShiftFromPrevious).toBe(0);
    expect(reading.harmony.distinctKeys).toEqual([
      { key: "C|major", statedForms: ["C major"], count: 7, outroCount: 1 },
      { key: "A|minor", statedForms: ["A minor"], count: 1, outroCount: 0 },
    ]);
    const chords = reading.harmony.perOutroChords[0];
    expect(chords.sharedSymbols).toEqual(["C", "G"]);
    expect(chords.outroOnlySymbols).toEqual([]);
    expect(chords.openingMatchesPreviousClosing).toBe(true); // C after C
    // The intro states the outro's whole C-G sequence.
    expect(chords.sequenceEqualsEarlierCount).toBe(1);
    expect(chords.sequenceSuffixOfEarlierCount).toBe(1);
    expect(reading.materialEchoes[0].chordSequenceEchoes).toEqual([
      { sectionIndex: 0, label: "Intro", kind: "intro" },
    ]);
    expect(reading.materialEchoes[0].exactWordingEchoCount).toBe(0);

    const intensity = reading.contrast.intensity;
    expect(intensity.outroMean).toBe(2);
    expect(intensity.nonOutroMean).toBe(5.8571); // 41/7
    expect(intensity.difference).toBe(-3.8571);
    expect(intensity.ratio).toBe(0.3415);
    expect(intensity.perOutro[0].deltaFromPrevious).toBe(-6);
    expect(intensity.perOutro[0].directionFromPrevious).toBe("falling");
    const bpm = reading.contrast.bpm;
    expect(bpm.nonOutroMean).toBe(101.4286); // 710/7
    expect(bpm.difference).toBe(-1.4286);
    const layers = reading.contrast.layers;
    expect(layers.outroMean).toBe(1);
    expect(layers.nonOutroMean).toBe(3); // 21/7
    expect(layers.perOutro[0].deltaFromPrevious).toBe(-3);
    const instruments = reading.contrast.instruments.perOutro[0];
    expect(instruments.sharedNames).toEqual(["piano"]);
    expect(instruments.enteringAtOutro).toEqual([]);
    expect(instruments.leavingBeforeOutro).toEqual([
      "guitar", "drums", "bass",
    ]);
    const cues = reading.contrast.cues;
    expect(cues.outroOnlyNameCount).toBe(1);
    expect(cues.perOutro[0].outroOnlyNames).toEqual(["fade-out"]);
    expect(cues.perOutro[0].enteringAtOutro).toBeNull(); // chorus states none
    expect(reading.contrast.voice.perOutro[0].relationToPrevious).toBe(
      "different",
    );
    expect(reading.contrast.voice.perOutro[0].outroOnlyValue).toBe(false);
    expect(reading.contrast.role.perOutro[0].relationToPrevious).toBe(
      "different",
    );
    expect(reading.contrast.role.perOutro[0].outroOnlyValue).toBe(true);
  });

  it("what precedes, the last-outro echo, and the shapes", () => {
    const reading = describeOutro(SONG, OPTIONS);
    const precede = reading.precede.perOutro[0];
    expect(precede.previous?.kind).toBe("chorus");
    expect(precede.previousIsLastAppearance).toBe(true);
    expect(precede.previousKindReturnsLater).toBe(false);
    expect(precede.kindsLastAppearingBefore).toEqual([
      "intro", "verse", "bridge", "chorus",
    ]);
    expect(reading.precede.outrosPrecededByChorusLike).toBe(1);
    expect(reading.echoes[0].wordingRelation).toBe("exact");
    expect(reading.echoes[0].wordEditDistance).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-outro",
      "outro-closes-song",
      "outro-after-chorus-like",
      "intro-and-outro-bookends",
      "outro-with-wording",
      "last-wording-in-outro",
      "title-words-in-outro",
      "title-phrase-in-outro",
      "four-bar-outro",
      "outro-shorter-than-previous",
      "same-key-from-previous",
      "intensity-falls-into-outro",
      "layers-leave-before-outro",
      "outro-chords-echo-earlier",
      "fade-out-cue-stated",
    ]);
  });
});

describe("early and repeated outros", () => {
  const reading = describeOutro(
    "Outro:2, Verse:16, Chorus:8, Ending:2 x2, Verse:8",
  );

  it("placement, gaps, repeats, and exit", () => {
    expect(reading.sectionCount).toBe(5);
    expect(reading.outroCount).toBe(2);
    expect(reading.expandedSectionCount).toBe(6);
    expect(reading.expandedOutroCount).toBe(3);
    expect(reading.placement.outros.map((b) => b.positionShare)).toEqual([
      0, 0.75,
    ]);
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 1, "middle-third": 0, "closing-third": 1,
    });
    expect(reading.placement.closingRunLength).toBe(0);
    expect(reading.placement.earlierOutroCount).toBe(2);
    expect(reading.placement.gaps).toEqual([
      {
        fromOutroOrdinal: 0, toOutroOrdinal: 1, sectionsBetween: 2,
        playedSectionsBetween: 2, playedBarsBetween: 24,
      },
    ]);
    expect(reading.exit.lastNonOutro.section?.label).toBe("Verse");
    expect(reading.exit.lastNonOutro.tail?.bars.value).toBe(0);
    expect(reading.exit.lastNonOutro.secondsSource).toBe("none-after");
    expect(reading.exit.lastChorusLike.tail?.bars.value).toBe(12);
    expect(reading.exit.lastWording.section).toBeNull();
    expect(reading.exit.lastWording.tail).toBeNull();
    const bars = reading.length.measures.bars;
    expect(bars.total).toBe(36); // 2+16+8+2+8
    expect(bars.outroTotal).toBe(4); // written values 2 and 2
  });

  it("written and played outro totals stay separate", () => {
    const bars = reading.length.measures.bars;
    expect(bars.knownOutroTotal).toBe(4);
    expect(bars.playedKnownOutroTotal).toBe(6);
    expect(bars.outroShareOfTotal).toBe(0.1111); // 4/36 written
    expect(reading.wording.outrosWithoutStatedWording).toBe(2);
    expect(reading.wording.echoedWordCount).toBeNull();
    expect(reading.echoes[0].wordingRelation).toBe("unstated");
    expect(reading.echoes[0].barsDifference).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "multiple-outros",
      "outro-before-other-sections",
      "outro-reprise",
      "outro-opens-song",
      "outro-after-chorus-like",
      "outro-without-stated-wording",
      "two-bar-outro",
      "outro-shorter-than-previous",
      "repeated-outro",
    ]);
  });
});

describe("a closing outro run", () => {
  const reading = describeOutro([
    { label: "Verse", bars: 8, text: "we walked the road" },
    { label: "Chorus", bars: 8, text: "hold on tonight" },
    { label: "Outro", bars: 2, text: "hold on hold on tonight" },
    { label: "Finale", bars: 2 },
  ]);

  it("run, exit, and repeated phrases", () => {
    expect(reading.placement.closingRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(1);
    expect(reading.placement.outros.map((b) => b.runLength)).toEqual([2, 2]);
    expect(reading.placement.outros.map((b) => b.positionInRun)).toEqual([
      0, 1,
    ]);
    expect(reading.outros[1].finaleLabel).toBe(true);
    expect(reading.exit.lastNonOutro.section?.label).toBe("Chorus");
    expect(reading.exit.lastNonOutro.tail?.bars.value).toBe(4);
    expect(reading.exit.lastNonOutro.outrosAfter).toBe(2);
    expect(reading.length.closingRunPlayedBars).toBe(4);
    expect(reading.wording.repeatedWordCount).toBe(2); // hold, on
    expect(reading.wording.repeatedPhrases).toEqual([
      { phrase: "hold on", words: 2, count: 2 },
    ]);
    expect(reading.precede.outrosPrecededByChorusLike).toBe(1);
    expect(reading.precede.outrosPrecededByOutro).toBe(1);
    expect(reading.shapes.map((s) => s.id)).toContain("closing-outro-run");
    expect(reading.shapes.map((s) => s.id)).toContain("consecutive-outros");
  });
});

describe("no outro, outro only, outro at the opening", () => {
  it("a coda is context, never promoted", () => {
    const reading = describeOutro("Verse:16, Chorus:8, Coda:4");
    expect(reading.outroCount).toBe(0);
    expect(reading.context.lastKind).toBe("coda");
    expect(reading.placement.lastOutroSectionIndex).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-outro"]);
    expect(reading.label).toContain("no section labeled outro");
    expect(reading.exit.lastNonOutro.section?.label).toBe("Coda");
  });

  it("a single outro section", () => {
    const reading = describeOutro("Outro:4");
    expect(reading.outroCount).toBe(1);
    expect(reading.placement.outros[0].positionShare).toBeNull();
    expect(reading.placement.outros[0].zone).toBeNull();
    expect(reading.exit.lastNonOutro.section).toBeNull();
    expect(reading.exit.lastVerse.section).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-outro",
      "outro-closes-song",
      "outro-only-section",
      "outro-opens-song",
      "outro-without-stated-wording",
      "four-bar-outro",
    ]);
  });

  it("an outro opening the song", () => {
    const reading = describeOutro("Outro:4, Verse:16, Chorus:8");
    expect(reading.placement.outros[0].opensSong).toBe(true);
    expect(reading.placement.outros[0].positionShare).toBe(0);
    expect(reading.precede.outrosOpeningSong).toBe(1);
    expect(reading.precede.perOutro[0].previous).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain("outro-opens-song");
    expect(reading.shapes.map((s) => s.id)).toContain(
      "outro-before-other-sections",
    );
  });

  it("empty input", () => {
    const reading = describeOutro([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.outroCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections");
  });
});

describe("labels, stated kinds, and parsing", () => {
  it("label spellings", () => {
    expect(isOutroLabel("Outro")).toBe(true);
    expect(isOutroLabel("Ending 2")).toBe(true);
    expect(isOutroLabel("Finale")).toBe(true);
    expect(isOutroLabel("Coda")).toBe(false);
    expect(isOutroLabel("Tag")).toBe(false);
    expect(isEndingLabel("Ending 2")).toBe(true);
    expect(isEndingLabel("Outro")).toBe(false);
    expect(isFinaleLabel("Finale")).toBe(true);
    expect(isFinaleLabel("Ending")).toBe(false);
    expect(outroZoneOf(0)).toBe("opening-third");
    expect(outroZoneOf(0.5)).toBe("middle-third");
    expect(outroZoneOf(1)).toBe("closing-third");
    expect(normalizeOutroWords("Don't stop, BELIEVING!")).toEqual([
      "don't", "stop", "believing",
    ]);
  });

  it("a stated kind wins over the label", () => {
    const reading = describeOutro([
      { label: "Verse", bars: 16 },
      { label: "Rain Room", kind: "outro", bars: 2 },
      { label: "Outro", kind: "chorus", bars: 8 },
    ]);
    expect(reading.outroCount).toBe(1);
    expect(reading.outros[0].label).toBe("Rain Room");
    expect(reading.outros[0].kindSource).toBe("stated");
    expect(reading.sections[2].kind).toBe("chorus");
    expect(reading.exit.lastChorusLike.section?.label).toBe("Outro");
  });

  it("structure text and documents", () => {
    expect(parseOutroText("Verse:16, Outro:4")).toEqual([
      { label: "Verse", bars: 16 },
      { label: "Outro", bars: 4 },
    ]);
    const document = parseOutroDocument(
      "[Verse 1]\nwe walked\nCHORUS\nhold the light\n[Outro]\ncity lights",
    );
    expect(document.map((s) => s.label)).toEqual([
      "Verse 1", "CHORUS", "Outro",
    ]);
    const reading = describeOutro(document);
    expect(reading.outroCount).toBe(1);
    expect(reading.placement.outros[0].sectionIndex).toBe(2);
    expect(reading.wording.lastWordingIsOutro).toBe(true);
    const headed = parseOutroDocument("**Outro (4 bars)**\ncity lights");
    expect(headed[0]).toEqual({
      label: "Outro", bars: 4, text: "city lights",
    });
    const trailing = parseOutroDocument("cold open line\n[Verse]\nwe walked");
    expect(trailing[0].label).toBe("(unlabeled opening)");
    expect(describeOutro(trailing).outroCount).toBe(0);
  });
});

describe("keys, chords, and contrast edges", () => {
  it("key spellings and enharmonic relations", () => {
    expect(parseOutroKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parseOutroKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parseOutroKey("A")?.mode).toBeNull();
    expect(parseOutroKey("Am")?.mode).toBe("minor");
    expect(parseOutroKey("F# dorian")?.mode).toBe("dorian");
    expect(parseOutroKey("H major")).toBeNull();
    const reading = describeOutro([
      { label: "Verse", key: "Eb major", chords: ["Eb"] },
      { label: "Outro", key: "D# major", chords: ["D#"] },
    ]);
    expect(reading.harmony.perOutroKey[0].relationToPrevious).toBe(
      "enharmonic-tonic",
    );
    expect(reading.harmony.perOutroKey[0].tonicShiftFromPrevious).toBe(0);
    // Eb and D# are one chord identity under two spellings.
    expect(reading.harmony.perOutroChords[0].sharedSymbols).toEqual(["D#"]);
    expect(reading.harmony.distinctOutroChords).toBe(1);
  });

  it("key change, rising intensity, longer outro", () => {
    const reading = describeOutro([
      { label: "Verse", bars: 4, intensity: 4, key: "A minor" },
      { label: "Outro", bars: 8, intensity: 9, key: "C major" },
    ]);
    expect(reading.harmony.perOutroKey[0].relationToPrevious).toBe(
      "different-tonic",
    );
    expect(reading.harmony.perOutroKey[0].tonicShiftFromPrevious).toBe(3);
    const ids = reading.shapes.map((s) => s.id);
    expect(ids).toContain("eight-bar-outro");
    expect(ids).toContain("outro-longer-than-previous");
    expect(ids).toContain("key-change-into-outro");
    expect(ids).toContain("intensity-rises-into-outro");
  });

  it("instruments entering and leaving; stated layers alone", () => {
    const reading = describeOutro([
      { label: "Chorus", instruments: ["piano", "guitar"] },
      { label: "Outro", instruments: ["piano", "vinyl"] },
    ]);
    const detail = reading.contrast.instruments.perOutro[0];
    expect(detail.sharedNames).toEqual(["piano"]);
    expect(detail.outroOnlyNames).toEqual(["vinyl"]);
    expect(detail.enteringAtOutro).toEqual(["vinyl"]);
    expect(detail.leavingBeforeOutro).toEqual(["guitar"]);
    const layered = describeOutro([
      { label: "Chorus", layers: 5 },
      { label: "Outro", layers: 2 },
    ]);
    expect(layered.outros[0].layerCount).toBe(2);
    expect(layered.outros[0].layerCountSource).toBe("stated");
    expect(layered.contrast.layers.perOutro[0].deltaFromPrevious).toBe(-3);
  });

  it("outro wording echoing an earlier section and an earlier outro", () => {
    const reading = describeOutro([
      { label: "Outro", text: "city lights" },
      { label: "Verse", text: "City lights!" },
      { label: "Chorus", text: "we walked" },
      { label: "Outro 2", text: "city lights" },
    ]);
    const last = reading.materialEchoes[1];
    expect(last.exactWordingEchoCount).toBe(0);
    expect(last.normalizedWordingEchoCount).toBe(1);
    expect(last.exactWordingEchoes).toEqual([]);
    expect(reading.echoes[0].wordingRelation).toBe("exact");
    expect(reading.echoes[0].sharedDistinctWords).toBe(2);
    expect(reading.echoes[0].wordEditDistance).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "outro-wording-echoes-earlier",
    );
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete tails report the known part only", () => {
    const reading = describeOutro("Verse:16, Chorus:8, Outro");
    const tail = reading.exit.lastNonOutro.tail?.bars;
    expect(tail?.complete).toBe(false);
    expect(tail?.value).toBeNull();
    expect(tail?.knownValue).toBe(0);
    expect(reading.exit.lastNonOutro.secondsAfter).toBeNull();
    const partial = describeOutro("Verse:16, Chorus, Outro:4");
    const verseTail = partial.exit.lastVerse.tail?.bars;
    expect(verseTail?.knownValue).toBe(4);
    expect(verseTail?.value).toBeNull();
    expect(verseTail?.statedSections).toBe(1);
    expect(verseTail?.sectionsAfter).toBe(2);
  });

  it("seconds routes: stated, beats, and none", () => {
    const stated = describeOutro([
      { label: "Verse", bars: 16 },
      { label: "Outro", durationSeconds: 12, bars: 4, bpm: 100 },
    ], { beatsPerBar: 4 });
    expect(stated.length.outroSeconds[0]).toEqual({
      outroOrdinal: 0, sectionIndex: 1, seconds: 12, source: "stated",
    });
    expect(stated.exit.lastNonOutro.secondsAfter).toBe(12);
    expect(stated.exit.lastNonOutro.secondsSource).toBe("stated");
    const beats = describeOutro([
      { label: "Verse" },
      { label: "Outro", beats: 8, bpm: 120 },
    ]);
    expect(beats.length.outroSeconds[0].seconds).toBe(4);
    expect(beats.length.outroSeconds[0].source).toBe(
      "beats-at-stated-tempo",
    );
    const none = describeOutro("Verse:16, Outro:4");
    expect(none.length.outroSeconds).toEqual([]);
    expect(none.exit.lastNonOutro.secondsAfter).toBeNull();
  });

  it("no title option, and a title outside the outro", () => {
    const bare = describeOutro(SONG);
    expect(bare.wording.title.title).toBeNull();
    expect(bare.wording.title.titleWordsInOutros).toBeNull();
    expect(bare.wording.title.titlePhraseInOutro).toBeNull();
    const elsewhere = describeOutro(SONG, { title: "River Road" });
    expect(elsewhere.wording.title.titleWordsInOutros).toBe(0);
    expect(elsewhere.wording.title.titlePhraseInOutro).toBe(false);
    expect(elsewhere.shapes.map((s) => s.id)).not.toContain(
      "title-words-in-outro",
    );
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describeOutro(
      [
        { label: "Outro", startBar: 1, startSeconds: 0 },
        { label: "Verse" },
        { label: "Outro 2", startBar: 37, startSeconds: 90 },
      ],
      { songBars: 72, songDurationSeconds: 120 },
    );
    expect(reading.placement.outros[0].startShareOfSongBars).toBe(0);
    expect(reading.placement.outros[1].startShareOfSongBars).toBe(0.5);
    expect(reading.placement.outros[1].startShareOfSongSeconds).toBe(0.75);
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describeOutro(SONG, { phraseWordLengths: [1, 2, 9] });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(reading.assumptions.join(" ")).toContain("set aside");
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describeOutro([
      42,
      "",
      {},
      { label: "Verse", bars: 8, text: "we go" },
      {
        label: "Outro", bars: -2, intensity: Number.NaN, repeatCount: 0,
        key: "H major", chords: ["C", ""],
        instruments: ["Piano", "piano", ""], layers: 3,
        cues: ["Fade-Out", "fade-out"],
      },
    ]);
    expect(reading.unread.map((entry) => entry.index)).toEqual([0, 1, 2]);
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.outroCount).toBe(1);
    const outro = reading.outros[0];
    expect(outro.bars).toBeNull();
    expect(outro.intensity).toBeNull();
    expect(outro.repeatCount).toBe(1);
    expect(outro.key).toBe("H major");
    expect(outro.parsedKey).toBeNull();
    expect(outro.instruments).toEqual(["Piano"]);
    expect(outro.layerCount).toBe(1);
    expect(outro.layerCountSource).toBe("instruments");
    expect(outro.cues).toEqual(["Fade-Out"]);
    expect(reading.shapes.map((s) => s.id)).toContain("fade-out-cue-stated");
    const notes = reading.assumptions.join(" ");
    expect(notes).toContain("bars");
    expect(notes).toContain("intensity");
    expect(notes).toContain("repeatCount");
    expect(notes).toContain("could not be read as a tonic");
    expect(notes).toContain("named instruments are the count read");
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_OUTRO_SECTIONS + 5 }, () => "Outro",
    );
    const reading = describeOutro(many);
    expect(reading.requestedSections).toBe(MAX_OUTRO_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_OUTRO_SECTIONS);
    expect(reading.assumptions.join(" ")).toContain("counted, not read");
    const wordy = describeOutro([
      { label: "Verse", text: "city" },
      { label: "Outro", text: Array(600).fill("city").join(" ") },
    ]);
    expect(wordy.outros[0].words.length).toBe(MAX_OUTRO_WORDS_PER_SECTION);
    expect(wordy.outros[0].statedWordCount).toBe(600);
    expect(wordy.outros[0].wordsTruncated).toBe(true);
    expect(wordy.assumptions.join(" ")).toContain("words kept");
  });
});

describe("expansion and comparison", () => {
  it("expandOutroRepeats lists played sections", () => {
    const expanded = expandOutroRepeats("Verse:16, Outro:2 x2");
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Verse", "Outro", "Outro",
    ]);
    expect(expanded.sections[1].repeatCount).toBeUndefined();
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("3 played sections");
    expect(expanded.description).toContain("2 of them outro plays");
  });

  it("compareOutros across the two fixtures", () => {
    const comparison = compareOutros(
      SONG,
      "Outro:2, Verse:16, Chorus:8, Ending:2 x2, Verse:8",
      OPTIONS,
    );
    expect(comparison.sectionCounts).toEqual([8, 5]);
    expect(comparison.outroCounts).toEqual([1, 2]);
    expect(comparison.sameOutroCount).toBe(false);
    expect(comparison.lastOutroPositionShares).toEqual({
      first: 1, second: 0.75, difference: -0.25,
    });
    expect(comparison.knownOutroBars).toEqual({
      first: 4, second: 4, difference: 0,
    });
    expect(comparison.knownTailBars).toEqual({
      first: 4, second: 0, difference: -4,
    });
    expect(comparison.previousKindBeforeLastOutro).toEqual([
      "chorus", "chorus",
    ]);
    expect(comparison.sharedOutroOnlyWords).toEqual([]);
    expect(comparison.shapesOnlyFirst).toContain("outro-closes-song");
    expect(comparison.shapesOnlySecond).toContain("outro-reprise");
    expect(comparison.label).toContain("not graded");
  });

  it("shared outro-only words across two songs", () => {
    const comparison = compareOutros(
      [
        { label: "Verse", text: "city road" },
        { label: "Outro", text: "sleeping city" },
      ],
      [
        { label: "Verse", text: "harbor road" },
        { label: "Outro", text: "sleeping harbor" },
      ],
    );
    expect(comparison.sharedOutroOnlyWords).toEqual(["sleeping"]);
    expect(comparison.sameOutroCount).toBe(true);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describeOutro(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_OUTRO_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_OUTRO_SHAPES.map((shape) => shape.id);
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
    expect(describeOutro(SONG, OPTIONS)).toEqual(
      describeOutro(SONG, OPTIONS),
    );
  });
});
