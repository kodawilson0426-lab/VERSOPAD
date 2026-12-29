// Intro-depth tests (wave 24, lane 6).
// Fixtures are hand-computed: an eight-section song opening with a
// four-bar intro carrying the title (placement, entry lead-ins,
// length shares, wording return, key/chord/instrument contrast,
// what follows, shapes), delayed and repeated intros, an opening
// intro run, no-intro and intro-only sequences, stated-kind and
// unlabeled sections, parsing of text/documents, unread input
// listed with reasons, caps, and expansion/comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_INTRO_SECTIONS,
  MAX_INTRO_WORDS_PER_SECTION,
  NAMED_INTRO_SHAPES,
  compareIntros,
  describeIntro,
  expandIntroRepeats,
  introZoneOf,
  isIntroLabel,
  isIntroductionLabel,
  isOpeningLabel,
  normalizeIntroWords,
  parseIntroDocument,
  parseIntroKey,
  parseIntroText,
  type IntroSectionObject,
} from "../src/music/introDepth";
import { errorLanguageIn } from "../src/engine/gates";

const CHORUS_TEXT = "hold the light hold the light\nwe are coming home";

const SONG: IntroSectionObject[] = [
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
    label: "Outro", bars: 4, intensity: 2, key: "C major",
    chords: ["C", "G"], voice: "lead", role: "farewell",
    instruments: ["piano"],
    text: "city lights are sleeping",
  },
];

const OPTIONS = { beatsPerBar: 4, title: "Coming Home" };

describe("the eight-section song", () => {
  it("context and placement are hand-computed", () => {
    const reading = describeIntro(SONG, OPTIONS);
    expect(reading.sectionCount).toBe(8);
    expect(reading.introCount).toBe(1);
    expect(reading.context.kindSequence).toEqual([
      "intro", "verse", "chorus", "verse", "chorus", "bridge",
      "chorus", "outro",
    ]);
    expect(reading.context.chorusLikeCount).toBe(3);
    expect(reading.context.verseCount).toBe(2);
    expect(reading.context.distinctKinds).toBe(5);
    expect(reading.context.distinctLabels).toBe(7);
    expect(reading.context.firstKind).toBe("intro");
    expect(reading.context.lastKind).toBe("outro");
    const at = reading.placement.intros[0];
    expect(at.sectionIndex).toBe(0);
    expect(at.sectionsBefore).toBe(0);
    expect(at.sectionsAfter).toBe(7);
    expect(at.positionShare).toBe(0);
    expect(at.zone).toBe("opening-third");
    expect(at.opensSong).toBe(true);
    expect(at.closesSong).toBe(false);
    expect(at.runLength).toBe(1);
    expect(at.previous).toBeNull();
    expect(at.next?.label).toBe("Verse 1");
    expect(at.nearestVerseAfter).toEqual({
      sectionIndex: 1, label: "Verse 1", sectionsBetween: 0,
    });
    expect(at.nearestChorusLikeAfter?.sectionsBetween).toBe(1);
    expect(at.kindsAfter).toEqual(["verse", "chorus", "bridge", "outro"]);
    expect(reading.placement.openingRunLength).toBe(1);
    expect(reading.placement.laterIntroCount).toBe(0);
    expect(reading.placement.introShareOfSections).toBe(0.125);
    expect(reading.label).toContain("position 1 of 8");
    expect(reading.label).toContain("opening before Verse 1");
    expect(reading.label).toContain("not graded");
  });

  it("entry lead-ins to each landmark", () => {
    const reading = describeIntro(SONG, OPTIONS);
    const entry = reading.entry;
    expect(entry.firstNonIntro.section?.label).toBe("Verse 1");
    expect(entry.firstNonIntro.sectionsBefore).toBe(1);
    expect(entry.firstNonIntro.introsBefore).toBe(1);
    expect(entry.firstNonIntro.leadIn?.bars.value).toBe(4);
    // 4 bars x 4 beats at 100 bpm = 9.6 seconds, labeled derived.
    expect(entry.firstNonIntro.secondsBefore).toBe(9.6);
    expect(entry.firstNonIntro.secondsSource).toBe("derived");
    expect(entry.firstVerse.leadIn?.bars.value).toBe(4);
    expect(entry.firstChorusLike.section?.sectionIndex).toBe(2);
    expect(entry.firstChorusLike.leadIn?.bars.value).toBe(20); // 4+16
    expect(entry.firstChorusLike.secondsBefore).toBe(48);
    expect(entry.firstWording.section?.label).toBe("Intro");
    expect(entry.firstWording.secondsBefore).toBe(0);
    expect(entry.firstWording.secondsSource).toBe("none-before");
    expect(entry.firstNonIntroWording.section?.label).toBe("Verse 1");
    expect(entry.firstBridge.leadIn?.bars.value).toBe(52);
    expect(entry.firstBridge.secondsBefore).toBe(124.8);
  });

  it("length shares and derived seconds", () => {
    const reading = describeIntro(SONG, OPTIONS);
    const bars = reading.length.measures.bars;
    expect(bars.complete).toBe(true);
    expect(bars.total).toBe(72);
    expect(bars.introTotal).toBe(4);
    expect(bars.introShareOfTotal).toBe(0.0556);
    expect(bars.meanSection).toBe(9);
    expect(bars.meanIntro).toBe(4);
    expect(bars.meanNonIntro).toBe(9.7143); // 68/7
    expect(bars.introVsMeanVerse).toBe(0.25);
    expect(bars.introVsMeanChorusLike).toBe(0.5);
    expect(bars.introVsMeanOutro).toBe(1);
    expect(bars.firstIntroValue).toBe(4);
    const words = reading.length.measures.words;
    expect(words.total).toBe(81);
    expect(words.introTotal).toBe(8);
    expect(words.introShareOfTotal).toBe(0.0988);
    expect(reading.length.measures.lines.total).toBe(15);
    expect(reading.length.fourBarCount).toBe(1);
    expect(reading.length.barLengthUses).toEqual([{ bars: 4, count: 1 }]);
    expect(reading.length.openingRunPlayedBars).toBe(4);
    expect(reading.length.introSeconds).toEqual([
      {
        introOrdinal: 0, sectionIndex: 0, seconds: 9.6,
        source: "bars-at-stated-tempo",
      },
    ]);
  });

  it("wording return and the title in the intro", () => {
    const reading = describeIntro(SONG, OPTIONS);
    const wording = reading.wording;
    expect(wording.introsWithWording).toBe(1);
    expect(wording.introsWithoutStatedWording).toBe(0);
    expect(wording.firstWordingIsIntro).toBe(true);
    expect(wording.totalIntroWords).toBe(8);
    expect(wording.distinctIntroWords).toBe(7);
    // Shared with the rest: city, lights, are, we, coming, home.
    expect(wording.returningWordCount).toBe(6);
    expect(wording.introOnlyWordCount).toBe(1);
    expect(wording.introOnlyWords).toEqual([{ word: "waking", count: 1 }]);
    expect(wording.returningWordShare).toBe(0.8571); // 6/7
    expect(wording.returningTokenShare).toBe(0.875); // 7/8, "are" x2
    expect(wording.repeatedWordCount).toBe(1); // "are" twice
    expect(wording.repeatedPhraseCount).toBe(0);
    const detail = wording.perIntro[0];
    expect(detail.words).toBe(8);
    expect(detail.lines).toBe(2);
    expect(detail.wordsPerLine).toBe(4);
    expect(detail.openingLine).toBe("city lights are waking");
    expect(detail.closingLine).toBe("we are coming home");
    expect(detail.commonOpeningWithNext).toBe(0);
    expect(wording.title.titleWords).toEqual(["coming", "home"]);
    expect(wording.title.titleWordsInIntros).toBe(2);
    expect(wording.title.titleWordShareInIntros).toBe(1);
    expect(wording.title.titlePhraseInIntro).toBe(true);
    expect(wording.title.titlePhraseInFirstIntro).toBe(true);
  });

  it("key, chords, intensity, tempo, layers, voice, role, cues", () => {
    const reading = describeIntro(SONG, OPTIONS);
    const key = reading.harmony.perIntroKey[0];
    expect(key.relationToNext).toBe("same-as-written");
    expect(key.tonicShiftToNext).toBe(0);
    expect(reading.harmony.distinctKeys).toEqual([
      { key: "C|major", statedForms: ["C major"], count: 7, introCount: 1 },
      { key: "A|minor", statedForms: ["A minor"], count: 1, introCount: 0 },
    ]);
    const chords = reading.harmony.perIntroChords[0];
    expect(chords.sharedSymbols).toEqual(["C", "G"]);
    expect(chords.introOnlySymbols).toEqual([]);
    expect(chords.closingMatchesNextOpening).toBe(false); // G -> C
    // The outro states the intro's whole C-G sequence.
    expect(chords.sequenceEqualsLaterCount).toBe(1);
    expect(chords.sequencePrefixOfLaterCount).toBe(1);
    expect(reading.materialReturns[0].chordSequenceReturns).toEqual([
      { sectionIndex: 7, label: "Outro", kind: "outro" },
    ]);
    expect(reading.materialReturns[0].exactWordingReturnCount).toBe(0);

    const intensity = reading.contrast.intensity;
    expect(intensity.introMean).toBe(2);
    expect(intensity.nonIntroMean).toBe(5.8571); // 41/7
    expect(intensity.difference).toBe(-3.8571);
    expect(intensity.ratio).toBe(0.3415);
    expect(intensity.perIntro[0].deltaToNext).toBe(2);
    expect(intensity.perIntro[0].directionToNext).toBe("rising");
    const bpm = reading.contrast.bpm;
    expect(bpm.nonIntroMean).toBe(101.6667); // (100x5 + 110)/6
    expect(bpm.difference).toBe(-1.6667);
    const layers = reading.contrast.layers;
    expect(layers.introMean).toBe(1);
    expect(layers.nonIntroMean).toBe(3); // 21/7
    expect(layers.perIntro[0].deltaToNext).toBe(2);
    const instruments = reading.contrast.instruments.perIntro[0];
    expect(instruments.sharedNames).toEqual(["piano"]);
    expect(instruments.enteringAtNext).toEqual(["guitar", "drums"]);
    expect(instruments.leavingAtNext).toEqual([]);
    const cues = reading.contrast.cues;
    expect(cues.introOnlyNameCount).toBe(1);
    expect(cues.perIntro[0].introOnlyNames).toEqual(["fade-in"]);
    expect(cues.perIntro[0].enteringAtNext).toBeNull(); // verse states none
    expect(reading.contrast.voice.perIntro[0].relationToNext).toBe("same");
    expect(reading.contrast.voice.perIntro[0].introOnlyValue).toBe(false);
    expect(reading.contrast.role.perIntro[0].relationToNext).toBe(
      "different",
    );
    expect(reading.contrast.role.perIntro[0].introOnlyValue).toBe(true);
  });

  it("what follows, the first-intro return, and the shapes", () => {
    const reading = describeIntro(SONG, OPTIONS);
    const follow = reading.follow.perIntro[0];
    expect(follow.next?.kind).toBe("verse");
    expect(follow.nextIsFirstAppearance).toBe(true);
    expect(follow.nextIsReturn).toBe(false);
    expect(follow.kindsFirstAppearingAfter).toEqual([
      "verse", "chorus", "bridge", "outro",
    ]);
    expect(reading.follow.introsFollowedByVerse).toBe(1);
    expect(reading.returns[0].wordingRelation).toBe("exact");
    expect(reading.returns[0].wordEditDistance).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-intro",
      "intro-opens-song",
      "intro-before-verse",
      "intro-and-outro-bookends",
      "intro-with-wording",
      "first-wording-in-intro",
      "title-words-in-intro",
      "title-phrase-in-intro",
      "four-bar-intro",
      "intro-shorter-than-next",
      "same-key-into-next",
      "intensity-rises-out-of-intro",
      "layers-enter-after-intro",
      "intro-chords-return-later",
    ]);
  });
});

describe("delayed and repeated intros", () => {
  const reading = describeIntro(
    "Verse:16, Intro:2, Chorus:8, Introduction:2 x2, Outro:4",
  );

  it("placement, gaps, repeats, and entry", () => {
    expect(reading.sectionCount).toBe(5);
    expect(reading.introCount).toBe(2);
    expect(reading.expandedSectionCount).toBe(6);
    expect(reading.expandedIntroCount).toBe(3);
    expect(reading.placement.intros.map((b) => b.positionShare)).toEqual([
      0.25, 0.75,
    ]);
    expect(reading.placement.zoneCounts).toEqual({
      "opening-third": 1, "middle-third": 0, "closing-third": 1,
    });
    expect(reading.placement.openingRunLength).toBe(0);
    expect(reading.placement.laterIntroCount).toBe(2);
    expect(reading.placement.gaps).toEqual([
      {
        fromIntroOrdinal: 0, toIntroOrdinal: 1, sectionsBetween: 1,
        playedSectionsBetween: 1, playedBarsBetween: 8,
      },
    ]);
    expect(reading.entry.firstNonIntro.section?.label).toBe("Verse");
    expect(reading.entry.firstNonIntro.leadIn?.bars.value).toBe(0);
    expect(reading.entry.firstChorusLike.leadIn?.bars.value).toBe(18);
    expect(reading.entry.firstWording.section).toBeNull();
    expect(reading.entry.firstWording.leadIn).toBeNull();
    const bars = reading.length.measures.bars;
    expect(bars.total).toBe(32);
    expect(bars.introTotal).toBe(4); // written values 2 and 2
  });

  it("written and played intro totals stay separate", () => {
    const bars = reading.length.measures.bars;
    // Written intro values are 2 and 2; played, the second counts twice.
    expect(bars.knownIntroTotal).toBe(4);
    expect(bars.playedKnownIntroTotal).toBe(6);
    expect(bars.introShareOfTotal).toBe(0.125); // 4/32 written
    expect(reading.wording.introsWithoutStatedWording).toBe(2);
    expect(reading.wording.returningWordCount).toBeNull();
    expect(reading.returns[1].wordingRelation).toBe("unstated");
    expect(reading.returns[1].barsDifference).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "multiple-intros",
      "intro-after-other-sections",
      "intro-reprise",
      "intro-before-chorus-like",
      "intro-without-stated-wording",
      "two-bar-intro",
      "intro-shorter-than-next",
      "repeated-intro",
    ]);
  });
});

describe("an opening intro run", () => {
  const reading = describeIntro([
    { label: "Intro", bars: 2, text: "hold on hold on tonight" },
    { label: "Intro 2", bars: 2 },
    { label: "Verse", bars: 8, text: "we walked the road" },
    { label: "Chorus", bars: 8, text: "hold on tonight" },
  ]);

  it("run, entry, and repeated phrases", () => {
    expect(reading.placement.openingRunLength).toBe(2);
    expect(reading.placement.consecutivePairs).toBe(1);
    expect(reading.placement.intros.map((b) => b.runLength)).toEqual([2, 2]);
    expect(reading.placement.intros.map((b) => b.positionInRun)).toEqual([
      0, 1,
    ]);
    expect(reading.placement.intros[1].variant).toBe(2);
    expect(reading.entry.firstNonIntro.leadIn?.bars.value).toBe(4);
    expect(reading.entry.firstNonIntro.introsBefore).toBe(2);
    expect(reading.length.openingRunPlayedBars).toBe(4);
    expect(reading.wording.repeatedWordCount).toBe(2); // hold, on
    expect(reading.wording.repeatedPhrases).toEqual([
      { phrase: "hold on", words: 2, count: 2 },
    ]);
    expect(reading.follow.introsFollowedByIntro).toBe(1);
    expect(reading.follow.introsFollowedByVerse).toBe(1);
    expect(reading.shapes.map((s) => s.id)).toContain("opening-intro-run");
    expect(reading.shapes.map((s) => s.id)).toContain("consecutive-intros");
  });
});

describe("no intro, intro only, intro at the close", () => {
  it("a prelude is context, never promoted", () => {
    const reading = describeIntro("Prelude:4, Verse:16, Chorus:8");
    expect(reading.introCount).toBe(0);
    expect(reading.context.firstKind).toBe("custom");
    expect(reading.placement.firstIntroSectionIndex).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual(["no-intro"]);
    expect(reading.label).toContain("no section labeled intro");
    expect(reading.entry.firstNonIntro.section?.label).toBe("Prelude");
  });

  it("a single intro section", () => {
    const reading = describeIntro("Intro:4");
    expect(reading.introCount).toBe(1);
    expect(reading.placement.intros[0].positionShare).toBeNull();
    expect(reading.placement.intros[0].zone).toBeNull();
    expect(reading.entry.firstNonIntro.section).toBeNull();
    expect(reading.entry.firstVerse.section).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-intro",
      "intro-opens-song",
      "intro-only-section",
      "intro-closes-song",
      "intro-without-stated-wording",
      "four-bar-intro",
    ]);
  });

  it("an intro closing the song", () => {
    const reading = describeIntro("Verse:16, Chorus:8, Intro:4");
    expect(reading.placement.intros[0].closesSong).toBe(true);
    expect(reading.placement.intros[0].positionShare).toBe(1);
    expect(reading.follow.introsClosingSong).toBe(1);
    expect(reading.follow.perIntro[0].next).toBeNull();
    expect(reading.shapes.map((s) => s.id)).toContain("intro-closes-song");
    expect(reading.shapes.map((s) => s.id)).toContain(
      "intro-after-other-sections",
    );
  });

  it("empty input", () => {
    const reading = describeIntro([]);
    expect(reading.sectionCount).toBe(0);
    expect(reading.introCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.label).toContain("No sections");
  });
});

describe("labels, stated kinds, and parsing", () => {
  it("label spellings", () => {
    expect(isIntroLabel("Intro")).toBe(true);
    expect(isIntroLabel("Introduction 2")).toBe(true);
    expect(isIntroLabel("Opening")).toBe(true);
    expect(isIntroLabel("Prelude")).toBe(false);
    expect(isIntroLabel("Verse")).toBe(false);
    expect(isOpeningLabel("Opening 2")).toBe(true);
    expect(isOpeningLabel("Intro")).toBe(false);
    expect(isIntroductionLabel("Introduction")).toBe(true);
    expect(isIntroductionLabel("Opening")).toBe(false);
    expect(introZoneOf(0)).toBe("opening-third");
    expect(introZoneOf(0.5)).toBe("middle-third");
    expect(introZoneOf(1)).toBe("closing-third");
    expect(normalizeIntroWords("Don't stop, BELIEVING!")).toEqual([
      "don't", "stop", "believing",
    ]);
  });

  it("a stated kind wins over the label", () => {
    const reading = describeIntro([
      { label: "Rain Room", kind: "intro", bars: 2 },
      { label: "Intro", kind: "verse", bars: 16 },
    ]);
    expect(reading.introCount).toBe(1);
    expect(reading.intros[0].label).toBe("Rain Room");
    expect(reading.intros[0].kindSource).toBe("stated");
    expect(reading.sections[1].kind).toBe("verse");
    expect(reading.entry.firstVerse.section?.label).toBe("Intro");
  });

  it("structure text and documents", () => {
    expect(parseIntroText("Intro:4, Verse:16")).toEqual([
      { label: "Intro", bars: 4 },
      { label: "Verse", bars: 16 },
    ]);
    const document = parseIntroDocument(
      "cold open line\n[Intro]\ncity lights\n[Verse 1]\nwe walked\n" +
        "CHORUS\nhold the light",
    );
    expect(document.map((s) => s.label)).toEqual([
      "(unlabeled opening)", "Intro", "Verse 1", "CHORUS",
    ]);
    const reading = describeIntro(document);
    expect(reading.introCount).toBe(1);
    expect(reading.placement.intros[0].sectionIndex).toBe(1);
    // The unlabeled opening states the first wording, not the intro.
    expect(reading.wording.firstWordingIsIntro).toBe(false);
    expect(reading.entry.firstWording.section?.label).toBe(
      "(unlabeled opening)",
    );
    const headed = parseIntroDocument("**Intro (4 bars)**\ncity lights");
    expect(headed[0]).toEqual({
      label: "Intro", bars: 4, text: "city lights",
    });
  });
});

describe("keys, chords, and contrast edges", () => {
  it("key spellings and enharmonic relations", () => {
    expect(parseIntroKey("Eb major")?.tonicPitchClass).toBe(3);
    expect(parseIntroKey("D# major")?.tonicPitchClass).toBe(3);
    expect(parseIntroKey("A")?.mode).toBeNull();
    expect(parseIntroKey("Am")?.mode).toBe("minor");
    expect(parseIntroKey("F# dorian")?.mode).toBe("dorian");
    expect(parseIntroKey("H major")).toBeNull();
    const reading = describeIntro([
      { label: "Intro", key: "Eb major", chords: ["Eb"] },
      { label: "Verse", key: "D# major", chords: ["D#"] },
    ]);
    expect(reading.harmony.perIntroKey[0].relationToNext).toBe(
      "enharmonic-tonic",
    );
    expect(reading.harmony.perIntroKey[0].tonicShiftToNext).toBe(0);
    // Eb and D# are one chord identity under two spellings.
    expect(reading.harmony.perIntroChords[0].sharedSymbols).toEqual(["Eb"]);
    expect(reading.harmony.distinctIntroChords).toBe(1);
  });

  it("key change, falling intensity, longer intro", () => {
    const reading = describeIntro([
      { label: "Intro", bars: 8, intensity: 9, key: "A minor" },
      { label: "Verse", bars: 4, intensity: 4, key: "C major" },
    ]);
    expect(reading.harmony.perIntroKey[0].relationToNext).toBe(
      "different-tonic",
    );
    expect(reading.harmony.perIntroKey[0].tonicShiftToNext).toBe(3);
    const ids = reading.shapes.map((s) => s.id);
    expect(ids).toContain("eight-bar-intro");
    expect(ids).toContain("intro-longer-than-next");
    expect(ids).toContain("key-change-out-of-intro");
    expect(ids).toContain("intensity-falls-out-of-intro");
  });

  it("instruments entering and leaving; stated layers alone", () => {
    const reading = describeIntro([
      { label: "Intro", instruments: ["piano", "vinyl"] },
      { label: "Verse", instruments: ["piano", "guitar"] },
    ]);
    const detail = reading.contrast.instruments.perIntro[0];
    expect(detail.sharedNames).toEqual(["piano"]);
    expect(detail.introOnlyNames).toEqual(["vinyl"]);
    expect(detail.enteringAtNext).toEqual(["guitar"]);
    expect(detail.leavingAtNext).toEqual(["vinyl"]);
    const layered = describeIntro([
      { label: "Intro", layers: 2 },
      { label: "Verse", layers: 5 },
    ]);
    expect(layered.intros[0].layerCount).toBe(2);
    expect(layered.intros[0].layerCountSource).toBe("stated");
    expect(layered.contrast.layers.perIntro[0].deltaToNext).toBe(3);
  });

  it("intro wording returning in a later section and a later intro", () => {
    const reading = describeIntro([
      { label: "Intro", text: "City lights!" },
      { label: "Verse", text: "we walked" },
      { label: "Outro", text: "city lights" },
      { label: "Intro 2", text: "city lights" },
    ]);
    expect(reading.materialReturns[0].exactWordingReturnCount).toBe(0);
    expect(reading.materialReturns[0].normalizedWordingReturnCount).toBe(1);
    expect(reading.returns[1].wordingRelation).toBe("normalized-equal");
    expect(reading.returns[1].sharedDistinctWords).toBe(2);
    expect(reading.returns[1].wordEditDistance).toBe(0);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "intro-wording-returns-later",
    );
  });
});

describe("unstated channels stay unstated", () => {
  it("incomplete lead-ins report the known part only", () => {
    const reading = describeIntro("Intro, Verse:16, Chorus:8");
    const lead = reading.entry.firstNonIntro.leadIn?.bars;
    expect(lead?.complete).toBe(false);
    expect(lead?.value).toBeNull();
    expect(lead?.knownValue).toBe(0);
    expect(reading.entry.firstNonIntro.secondsBefore).toBeNull();
    const partial = describeIntro("Intro:4, Verse, Chorus:8");
    const chorusLead = partial.entry.firstChorusLike.leadIn?.bars;
    expect(chorusLead?.knownValue).toBe(4);
    expect(chorusLead?.value).toBeNull();
    expect(chorusLead?.statedSections).toBe(1);
    expect(chorusLead?.sectionsBefore).toBe(2);
  });

  it("seconds routes: stated, beats, and none", () => {
    const stated = describeIntro([
      { label: "Intro", durationSeconds: 12, bars: 4, bpm: 100 },
      { label: "Verse", bars: 16 },
    ], { beatsPerBar: 4 });
    expect(stated.length.introSeconds[0]).toEqual({
      introOrdinal: 0, sectionIndex: 0, seconds: 12, source: "stated",
    });
    expect(stated.entry.firstNonIntro.secondsBefore).toBe(12);
    expect(stated.entry.firstNonIntro.secondsSource).toBe("stated");
    const beats = describeIntro([
      { label: "Intro", beats: 8, bpm: 120 },
      { label: "Verse" },
    ]);
    expect(beats.length.introSeconds[0].seconds).toBe(4);
    expect(beats.length.introSeconds[0].source).toBe(
      "beats-at-stated-tempo",
    );
    const none = describeIntro("Intro:4, Verse:16");
    expect(none.length.introSeconds).toEqual([]);
    expect(none.entry.firstNonIntro.secondsBefore).toBeNull();
  });

  it("no title option, and a title outside the intro", () => {
    const bare = describeIntro(SONG);
    expect(bare.wording.title.title).toBeNull();
    expect(bare.wording.title.titleWordsInIntros).toBeNull();
    expect(bare.wording.title.titlePhraseInIntro).toBeNull();
    const elsewhere = describeIntro(SONG, { title: "River Road" });
    expect(elsewhere.wording.title.titleWordsInIntros).toBe(0);
    expect(elsewhere.wording.title.titlePhraseInIntro).toBe(false);
    expect(elsewhere.shapes.map((s) => s.id)).not.toContain(
      "title-words-in-intro",
    );
  });

  it("stated starts as shares of a stated song length", () => {
    const reading = describeIntro(
      [
        { label: "Intro", startBar: 1, startSeconds: 0 },
        { label: "Verse" },
        { label: "Intro 2", startBar: 37, startSeconds: 30 },
      ],
      { songBars: 72, songDurationSeconds: 120 },
    );
    expect(reading.placement.intros[0].startShareOfSongBars).toBe(0);
    expect(reading.placement.intros[1].startShareOfSongBars).toBe(0.5);
    expect(reading.placement.intros[1].startShareOfSongSeconds).toBe(0.25);
  });

  it("phrase lengths outside 2-8 are set aside and named", () => {
    const reading = describeIntro(SONG, { phraseWordLengths: [1, 2, 9] });
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    expect(reading.assumptions.join(" ")).toContain("set aside");
  });
});

describe("unread input, unusable values, and caps", () => {
  it("unread input is listed with reasons", () => {
    const reading = describeIntro([
      42,
      "",
      {},
      {
        label: "Intro", bars: -2, intensity: Number.NaN, repeatCount: 0,
        key: "H major", chords: ["C", ""],
        instruments: ["Piano", "piano", ""], layers: 3,
        cues: ["Fade-In", "fade-in"],
      },
      { label: "Verse", bars: 8, text: "we go" },
    ]);
    expect(reading.unread.map((entry) => entry.index)).toEqual([0, 1, 2]);
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.introCount).toBe(1);
    const intro = reading.intros[0];
    expect(intro.bars).toBeNull();
    expect(intro.intensity).toBeNull();
    expect(intro.repeatCount).toBe(1);
    expect(intro.key).toBe("H major");
    expect(intro.parsedKey).toBeNull();
    expect(intro.instruments).toEqual(["Piano"]);
    expect(intro.layerCount).toBe(1);
    expect(intro.layerCountSource).toBe("instruments");
    expect(intro.cues).toEqual(["Fade-In"]);
    const notes = reading.assumptions.join(" ");
    expect(notes).toContain("bars");
    expect(notes).toContain("intensity");
    expect(notes).toContain("repeatCount");
    expect(notes).toContain("could not be read as a tonic");
    expect(notes).toContain("named instruments are the count read");
  });

  it("section and word caps are counted, not read past", () => {
    const many = Array.from(
      { length: MAX_INTRO_SECTIONS + 5 }, () => "Intro",
    );
    const reading = describeIntro(many);
    expect(reading.requestedSections).toBe(MAX_INTRO_SECTIONS + 5);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_INTRO_SECTIONS);
    expect(reading.assumptions.join(" ")).toContain("counted, not read");
    const wordy = describeIntro([
      { label: "Intro", text: Array(600).fill("city").join(" ") },
      { label: "Verse", text: "city" },
    ]);
    expect(wordy.intros[0].words.length).toBe(MAX_INTRO_WORDS_PER_SECTION);
    expect(wordy.intros[0].statedWordCount).toBe(600);
    expect(wordy.intros[0].wordsTruncated).toBe(true);
    expect(wordy.assumptions.join(" ")).toContain("words kept");
  });
});

describe("expansion and comparison", () => {
  it("expandIntroRepeats lists played sections", () => {
    const expanded = expandIntroRepeats("Intro:2 x2, Verse:16");
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Intro", "Intro", "Verse",
    ]);
    expect(expanded.sections[0].repeatCount).toBeUndefined();
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("3 played sections");
    expect(expanded.description).toContain("2 of them intro plays");
  });

  it("compareIntros across the two fixtures", () => {
    const comparison = compareIntros(
      SONG,
      "Verse:16, Intro:2, Chorus:8, Introduction:2 x2, Outro:4",
      OPTIONS,
    );
    expect(comparison.sectionCounts).toEqual([8, 5]);
    expect(comparison.introCounts).toEqual([1, 2]);
    expect(comparison.sameIntroCount).toBe(false);
    expect(comparison.firstIntroPositionShares).toEqual({
      first: 0, second: 0.25, difference: 0.25,
    });
    expect(comparison.knownIntroBars).toEqual({
      first: 4, second: 4, difference: 0,
    });
    expect(comparison.knownLeadInBars).toEqual({
      first: 4, second: 0, difference: -4,
    });
    expect(comparison.nextKindAfterFirstIntro).toEqual(["verse", "chorus"]);
    expect(comparison.sharedIntroOnlyWords).toEqual([]);
    expect(comparison.shapesOnlyFirst).toContain("intro-opens-song");
    expect(comparison.shapesOnlySecond).toContain("intro-reprise");
    expect(comparison.label).toContain("not graded");
  });

  it("shared intro-only words across two songs", () => {
    const comparison = compareIntros(
      [
        { label: "Intro", text: "waking city" },
        { label: "Verse", text: "city road" },
      ],
      [
        { label: "Intro", text: "waking harbor" },
        { label: "Verse", text: "harbor road" },
      ],
    );
    expect(comparison.sharedIntroOnlyWords).toEqual(["waking"]);
    expect(comparison.sameIntroCount).toBe(true);
  });
});

describe("honesty gates", () => {
  it("no error language and no grading keys anywhere", () => {
    const reading = describeIntro(SONG, OPTIONS);
    expect(errorLanguageIn(reading.label)).toBeNull();
    for (const shape of NAMED_INTRO_SHAPES) {
      expect(errorLanguageIn(shape.name)).toBeNull();
      expect(errorLanguageIn(shape.definition)).toBeNull();
    }
    const ids = NAMED_INTRO_SHAPES.map((shape) => shape.id);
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
    expect(describeIntro(SONG, OPTIONS)).toEqual(
      describeIntro(SONG, OPTIONS),
    );
  });
});
