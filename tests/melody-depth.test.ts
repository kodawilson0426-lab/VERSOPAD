// Melodic-contour tests (wave 14, lane 6).
// Fixtures are hand-computed: arch/valley/undulating contours and
// turning points, spelling-true intervals (C–Eb minor third vs
// C–D# augmented second), assumed spelling for MIDI, unread input
// listed with reasons, exact and transposed motif returns, phrases
// divided by rests and breaks, rhythm only where stated, and scale
// fit as pitch-class containment with every exact fit listed.
// No grading: labels pass the error-language gate and readings carry
// no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_MELODY_EVENTS,
  compareMelodies,
  describeMelody,
  directionOf,
  invertMelody,
  parseMelodyText,
  retrogradeMelody,
  shapeOfDirections,
  sizeClassOf,
  spelledIntervalName,
  transposeMelody,
} from "../src/music/melodyDepth";
import { errorLanguageIn } from "../src/engine/gates";

describe("contour shape and turning points", () => {
  it("arch: C4 E4 G4 E4 C4 rises then falls around one peak", () => {
    const reading = describeMelody("C4 E4 G4 E4 C4");
    expect(reading.noteCount).toBe(5);
    expect(reading.intervals.map((i) => i.semitones)).toEqual([4, 3, -3, -4]);
    expect(reading.contour.code).toBe("*UUDD");
    expect(reading.contour.shape).toBe("arch");
    expect(reading.contour.runs).toEqual([
      { direction: "up", intervals: 2, semitones: 7 },
      { direction: "down", intervals: 2, semitones: -7 },
    ]);
    expect(reading.contour.directionChanges).toBe(1);
    expect(reading.contour.turningPoints).toEqual([
      {
        note: 2, name: "G4", midi: 67, kind: "peak",
        plateauNotes: 1, riseFromPrevious: 7,
      },
    ]);
    expect(reading.contour.netSemitones).toBe(0);
    expect(reading.contour.travelSemitones).toBe(14);
    expect(reading.contour.counts).toEqual({ up: 2, down: 2, same: 0 });
    expect(reading.contour.shares).toEqual({ up: 0.5, down: 0.5, same: 0 });
    expect(reading.label).toContain("arch contour");
    expect(reading.label).toContain("not graded");
  });

  it("valley and undulating shapes, plateau peak counted once", () => {
    const valley = describeMelody("G4 E4 C4 E4 G4");
    expect(valley.contour.shape).toBe("valley");
    expect(valley.contour.code).toBe("*DDUU");
    expect(valley.contour.turningPoints).toEqual([
      {
        note: 2, name: "C4", midi: 60, kind: "valley",
        plateauNotes: 1, riseFromPrevious: -7,
      },
    ]);

    const wave = describeMelody("C4 E4 D4 F4 E4");
    expect(wave.contour.shape).toBe("undulating");
    expect(wave.contour.directionChanges).toBe(3);
    expect(wave.contour.turningPoints.map((t) => [t.note, t.kind])).toEqual([
      [1, "peak"], [2, "valley"], [3, "peak"],
    ]);
    expect(wave.contour.turningPoints.map((t) => t.riseFromPrevious)).toEqual([
      4, -2, 3,
    ]);

    const plateau = describeMelody("C4 G4 G4 E4");
    expect(plateau.contour.shape).toBe("arch");
    expect(plateau.contour.code).toBe("*URD");
    expect(plateau.contour.turningPoints).toEqual([
      {
        note: 1, name: "G4", midi: 67, kind: "peak",
        plateauNotes: 2, riseFromPrevious: 7,
      },
    ]);
  });

  it("ascending, descending, static, single, and empty", () => {
    expect(describeMelody("C4 D4 E4 G4").contour.shape).toBe("ascending");
    expect(describeMelody("G4 E4 D4 C4").contour.shape).toBe("descending");
    const still = describeMelody("C4 C4 C4");
    expect(still.contour.shape).toBe("static");
    expect(still.contour.code).toBe("*RR");
    expect(still.habits.repeatedPitchRuns).toEqual([
      { note: 0, name: "C4", midi: 60, length: 3 },
    ]);
    expect(still.habits.countsBySizeClass.repeat).toBe(2);

    const single = describeMelody("Eb4");
    expect(single.contour.shape).toBe("single-note");
    expect(single.contour.code).toBe("*");
    expect(single.contour.netSemitones).toBeNull();
    expect(single.phrases[0].peakZone).toBe("only-note");
    expect(single.phrases[0].peakPosition).toBeNull();

    const empty = describeMelody("R R");
    expect(empty.noteCount).toBe(0);
    expect(empty.restCount).toBe(2);
    expect(empty.contour.shape).toBe("empty");
    expect(empty.contour.code).toBe("");
    expect(empty.range.lowest).toBeNull();
    expect(empty.range.spanSemitones).toBeNull();
    expect(empty.phraseCount).toBe(0);
    expect(empty.scaleCandidates.candidateCount).toBe(0);
    expect(empty.label).toContain("No pitched notes");
  });

  it("shape and size thresholds are the stated ones", () => {
    expect(shapeOfDirections(["up", "same", "down"], 4)).toBe("arch");
    expect(shapeOfDirections(["same", "same"], 3)).toBe("static");
    expect(directionOf(0)).toBe("same");
    expect(sizeClassOf(0)).toBe("repeat");
    expect(sizeClassOf(2)).toBe("step");
    expect(sizeClassOf(-3)).toBe("small-leap");
    expect(sizeClassOf(5)).toBe("leap");
    expect(sizeClassOf(8)).toBe("wide-leap");
    expect(sizeClassOf(12)).toBe("octave-plus");
  });
});

describe("spelling-true intervals", () => {
  it("Eb and D# are different intervals from C", () => {
    expect(spelledIntervalName("C4", "Eb4")).toBe("minor third up");
    expect(spelledIntervalName("C4", "D#4")).toBe("augmented second up");
    expect(spelledIntervalName("C4", "F#4")).toBe("augmented fourth up");
    expect(spelledIntervalName("C4", "Gb4")).toBe("diminished fifth up");
    expect(spelledIntervalName("B3", "C4")).toBe("minor second up");
    expect(spelledIntervalName("C4", "B3")).toBe("minor second down");
    expect(spelledIntervalName("F#4", "E#5")).toBe("major seventh up");
    expect(spelledIntervalName("C4", "Cb4")).toBe("diminished unison down");
    expect(spelledIntervalName("C4", "C4")).toBe("unison");
    expect(spelledIntervalName("C", "E4")).toBeNull();

    const flat = describeMelody("C4 Eb4");
    const sharp = describeMelody("C4 D#4");
    expect(flat.intervals[0].genericName).toBe("minor 3rd");
    expect(sharp.intervals[0].genericName).toBe("minor 3rd");
    expect(flat.intervals[0].spelledName).toBe("minor third up");
    expect(sharp.intervals[0].spelledName).toBe("augmented second up");
    expect(flat.range.pitchClassUse.map((u) => u.spellings)).toEqual([
      ["C"], ["Eb"],
    ]);
    expect(sharp.range.pitchClassUse.map((u) => u.spellings)).toEqual([
      ["C"], ["D#"],
    ]);
  });

  it("MIDI spelling is assumed, labeled, and withholds spelled names", () => {
    const sharp = describeMelody([60, 63]);
    expect(sharp.events.map((e) => e.name)).toEqual(["C4", "D#4"]);
    expect(sharp.events.every((e) => e.spellingAssumed)).toBe(true);
    expect(sharp.intervals[0].spelledName).toBeNull();
    expect(sharp.assumptions.join(" ")).toContain("assumed sharp spelling");

    const flat = describeMelody([60, 63], { prefer: "flat" });
    expect(flat.events.map((e) => e.name)).toEqual(["C4", "Eb4"]);
    expect(flat.assumptions.join(" ")).toContain("assumed flat spelling");
  });

  it("unread input is listed with reasons, never dropped quietly", () => {
    const reading = describeMelody(["C", "H4", "C4", 200, {}]);
    expect(reading.noteCount).toBe(1);
    expect(reading.unread.map((u) => u.given)).toEqual([
      "C", "H4", "200", "(empty object)",
    ]);
    expect(reading.unread[0].reason).toContain("no octave stated");
    expect(reading.unread[2].reason).toContain("0 to 127");
    expect(reading.assumptions.join(" ")).toContain("listed unread");
  });
});

describe("range, usage, and interval habits", () => {
  it("arch fixture statistics are hand-computed", () => {
    const { range, habits } = describeMelody("C4 E4 G4 E4 C4");
    expect(range.lowest).toEqual({ name: "C4", midi: 60, note: 0 });
    expect(range.highest).toEqual({ name: "G4", midi: 67, note: 2 });
    expect(range.spanSemitones).toBe(7);
    expect(range.spanName).toBe("perfect 5th");
    expect(range.highestNotes).toEqual([2]);
    expect(range.lowestNotes).toEqual([0, 4]);
    expect(range.meanMidi).toBe(63);
    expect(range.medianMidi).toBe(64);
    expect(range.lowerQuartileMidi).toBe(60);
    expect(range.upperQuartileMidi).toBe(64);
    expect(range.spreadSemitones).toBe(2.68);
    expect(range.distinctPitches).toBe(3);
    expect(range.distinctPitchClasses).toBe(3);
    expect(range.pitchUse.map((u) => [u.name, u.count, u.share])).toEqual([
      ["C4", 2, 0.4], ["E4", 2, 0.4], ["G4", 1, 0.2],
    ]);
    // Every tie for most-heard is listed, in pitch order.
    expect(range.mostHeardPitches.map((u) => u.name)).toEqual(["C4", "E4"]);
    expect(range.durationWeightedMeanMidi).toBeNull();

    expect(habits.countsBySizeClass["small-leap"]).toBe(4);
    expect(habits.sharesBySizeClass["small-leap"]).toBe(1);
    expect(habits.meanAbsSemitones).toBe(3.5);
    expect(habits.largestAbsSemitones).toBe(4);
    expect(habits.largestIntervals).toEqual([0, 3]);
    expect(habits.afterLeap.leapsWithNext).toBe(0);
  });

  it("what follows a leap is counted as observation", () => {
    expect(describeMelody("C4 G4 F4").habits.afterLeap).toEqual({
      leapsWithNext: 1, reversed: 1, continued: 0,
      repeatedPitch: 0, steppedBack: 1,
    });
    expect(describeMelody("C4 G4 A4").habits.afterLeap.continued).toBe(1);
    expect(describeMelody("C4 G4 G4").habits.afterLeap.repeatedPitch).toBe(1);
    // A leap at the end has no next interval and is not counted.
    expect(describeMelody("C4 D4 G4").habits.afterLeap.leapsWithNext).toBe(0);
  });

  it("duration-weighted mean only where every duration is stated", () => {
    const held = describeMelody("C4:3 G4:1");
    expect(held.range.meanMidi).toBe(63.5);
    expect(held.range.durationWeightedMeanMidi).toBe(61.75);
    expect(describeMelody("C4:3 G4").range.durationWeightedMeanMidi).toBeNull();
  });
});

describe("repeated figures", () => {
  it("exact return: C E G stated twice", () => {
    const { motifs } = describeMelody("C4 E4 G4 C4 E4 G4");
    expect(motifs.searchedNoteLengths).toEqual([3, 4, 5]);
    expect(motifs.patternCount).toBe(1);
    expect(motifs.longestRepeatedNoteLength).toBe(3);
    expect(motifs.motifs[0].intervals).toEqual([4, 3]);
    expect(motifs.motifs[0].contourCode).toBe("UU");
    expect(motifs.motifs[0].occurrences.map((o) => o.note)).toEqual([0, 3]);
    expect(motifs.motifs[0].exactPitchOccurrences).toBe(2);
    expect(motifs.motifs[0].transposedOccurrences).toBe(0);
    expect(motifs.motifs[0].containedInLonger).toBe(false);
  });

  it("transposed return: whole-step figure climbing the scale", () => {
    const { motifs } = describeMelody("C4 D4 E4 F#4 G#4 A#4");
    expect(motifs.longestRepeatedNoteLength).toBe(5);
    const three = motifs.motifs.find((m) => m.noteLength === 3);
    expect(three?.intervals).toEqual([2, 2]);
    expect(three?.occurrences.map((o) => o.note)).toEqual([0, 1, 2, 3]);
    expect(three?.occurrences.map((o) => o.transpositionFromFirst)).toEqual([
      0, 2, 4, 6,
    ]);
    expect(three?.exactPitchOccurrences).toBe(1);
    expect(three?.transposedOccurrences).toBe(3);
    // The 3-note figure only ever appears inside the longer returns.
    expect(three?.containedInLonger).toBe(true);
    const five = motifs.motifs.find((m) => m.noteLength === 5);
    expect(five?.occurrences.map((o) => o.note)).toEqual([0, 1]);
    expect(five?.containedInLonger).toBe(false);
  });

  it("figures do not cross rests; invalid lengths are set aside", () => {
    const reading = describeMelody("C4 D4 E4 R C4 D4 E4", {
      motifNoteLengths: [1, 13, 3],
    });
    expect(reading.motifs.searchedNoteLengths).toEqual([3]);
    expect(reading.assumptions.join(" ")).toContain("set aside");
    expect(reading.motifs.patternCount).toBe(1);
    expect(reading.motifs.motifs[0].occurrences.map((o) => o.note)).toEqual([
      0, 3,
    ]);
    expect(reading.intervals[2].restsBetween).toBe(1);
  });
});

describe("phrases and rhythm", () => {
  it("rests divide phrases; peak placement is described", () => {
    const reading = describeMelody("C4 D4 E4 G4 R R G4 E4 D4 C4");
    expect(reading.phraseCount).toBe(2);
    expect(reading.phrases[0]).toMatchObject({
      fromNote: 0, toNote: 3, noteCount: 4, shape: "ascending",
      startName: "C4", endName: "G4", netSemitones: 7,
      peakNote: 3, peakPosition: 1, peakZone: "late",
      endingDirection: "up", restsAfter: 2,
    });
    expect(reading.phrases[1]).toMatchObject({
      fromNote: 4, toNote: 7, shape: "descending",
      peakZone: "early", peakPosition: 0, restsAfter: 0,
    });
  });

  it("breaks-only keeps rests inside a phrase; none reads one phrase", () => {
    const breaksOnly = describeMelody("C4 R D4 | E4", {
      phraseSplit: "breaks-only",
    });
    expect(breaksOnly.phraseCount).toBe(2);
    expect(breaksOnly.phrases[0].noteCount).toBe(2);
    const byRests = describeMelody("C4 R D4 | E4");
    expect(byRests.phraseCount).toBe(3);
    const whole = describeMelody("C4 R D4 | E4", { phraseSplit: "none" });
    expect(whole.phraseCount).toBe(1);
    expect(whole.phrases[0].noteCount).toBe(3);
  });

  it("rhythm totals only where durations are stated", () => {
    const stated = describeMelody("C4:2 D4:1 R:1 E4:2");
    expect(stated.rhythm).toMatchObject({
      statedDurations: 4, unstatedDurations: 0, totalBeats: 6,
      statedBeats: 6, restBeats: 1, restShare: 0.17, notesPerBeat: 0.5,
      meanNoteBeats: 1.67, longestNoteBeats: 2, shortestNoteBeats: 1,
    });
    expect(stated.rhythm.durationUse).toEqual([
      { beats: 1, count: 1 }, { beats: 2, count: 2 },
    ]);
    expect(stated.rhythm.onsetPlacement).toEqual({
      onBeat: 3, halfBeat: 0, otherFraction: 0,
      source: "cumulative-durations",
    });

    const partial = describeMelody("C4:2 D4 R:1 E4");
    expect(partial.rhythm.totalBeats).toBeNull();
    expect(partial.rhythm.statedBeats).toBe(3);
    expect(partial.rhythm.restShare).toBeNull();
    expect(partial.rhythm.onsetPlacement).toBeNull();
    expect(partial.phrases[0].statedBeats).toBeNull();
  });

  it("half-beat onsets and stated start beats", () => {
    const halves = describeMelody("C4:0.5 D4:0.5 E4:1");
    expect(halves.rhythm.onsetPlacement).toMatchObject({
      onBeat: 2, halfBeat: 1, otherFraction: 0,
    });
    const started = describeMelody([
      { name: "C4", startBeat: 0 },
      { name: "D4", startBeat: 0.5 },
      { name: "E4", startBeat: 1.25 },
    ]);
    expect(started.rhythm.onsetPlacement).toEqual({
      onBeat: 1, halfBeat: 1, otherFraction: 1, source: "stated-starts",
    });
  });

  it("text parsing: durations, commas, breaks, kept unread tokens", () => {
    expect(parseMelodyText("C4:2, D4 | R:1")).toEqual([
      { name: "C4", durationBeats: 2 },
      { name: "D4", phraseBreakAfter: true },
      { rest: true, durationBeats: 1 },
    ]);
    expect(parseMelodyText("| C4")).toEqual([{ name: "C4" }]);
    const reading = describeMelody("C4:abc D4");
    expect(reading.unread.map((u) => u.given)).toEqual(["C4:abc"]);
    expect(reading.noteCount).toBe(1);
  });
});

describe("scale fit", () => {
  it("stated tonic and scale: degrees heard, unheard, outside", () => {
    const reading = describeMelody("C4 D4 E4 G4 A4", {
      tonic: "C", scaleId: "major",
    });
    expect(reading.scaleFit).toMatchObject({
      tonic: "C", scaleId: "major", insideNotes: 5, outsideNotes: 0,
      insideShare: 1, unheardDegrees: [4, 7],
      outsidePitchClasses: [], firstNoteDegree: 1, lastNoteDegree: 6,
      mostHeardDegrees: [1, 2, 3, 5, 6],
    });
    expect(reading.scaleFit?.degreeUse.map((d) => [d.degree, d.name])).toEqual([
      [1, "C"], [2, "D"], [3, "E"], [5, "G"], [6, "A"],
    ]);

    const outside = describeMelody("C4 D4 E4 G4 A4 F#4", {
      tonic: "C", scaleId: "major",
    });
    expect(outside.scaleFit?.insideShare).toBe(0.83);
    expect(outside.scaleFit?.outsidePitchClasses).toEqual(["F#"]);
    expect(outside.scaleFit?.lastNoteDegree).toBeNull();
  });

  it("every exact fit is listed; none is called the key", () => {
    const reading = describeMelody("C4 D4 E4");
    const fits = reading.scaleCandidates.candidates.map(
      (c) => `${c.tonicName} ${c.scaleId}`,
    );
    expect(fits).toContain("C major");
    expect(fits).toContain("A natural-minor");
    expect(fits).toContain("G major");
    expect(reading.scaleCandidates.candidateCount).toBe(
      reading.scaleCandidates.candidates.length,
    );
    for (const candidate of reading.scaleCandidates.candidates) {
      expect(candidate.degreesUsed).toHaveLength(3);
    }
    // All twelve pitch classes fit inside no catalogue scale.
    const chromatic = describeMelody(
      "C4 C#4 D4 D#4 E4 F4 F#4 G4 G#4 A4 A#4 B4",
    );
    expect(chromatic.scaleCandidates.candidateCount).toBe(0);
  });

  it("cents frameworks and half-stated scale requests report no fit", () => {
    const cents = describeMelody("C4 D4 E4", {
      tonic: "C", scaleId: "maqam-rast",
    });
    expect(cents.scaleFit).toBeNull();
    expect(cents.assumptions.join(" ")).toContain("cents frameworks");
    const half = describeMelody("C4 D4", { tonic: "C" });
    expect(half.scaleFit).toBeNull();
    expect(half.assumptions.join(" ")).toContain("both a tonic and a scale id");
  });
});

describe("transforms and comparison", () => {
  it("transpose, invert, retrograde carry rests and durations", () => {
    const moved = transposeMelody("C4 Eb4 R:1", 2, { prefer: "flat" });
    expect(moved.events).toEqual([
      { midi: 62 }, { midi: 65 }, { rest: true, durationBeats: 1 },
    ]);
    expect(describeMelody(moved.events, { prefer: "flat" }).events.map(
      (e) => e.name,
    )).toEqual(["D4", "F4", null]);
    expect(moved.description).toContain("assumed flat");

    const mirrored = invertMelody("C4 E4 G4");
    expect(mirrored.events.map((e) => e.midi)).toEqual([60, 56, 53]);
    expect(describeMelody(mirrored.events).contour.shape).toBe("descending");
    expect(invertMelody("C4 E4", "G4").events.map((e) => e.midi)).toEqual([
      74, 70,
    ]);
    expect(invertMelody([], undefined).unread[0].reason).toContain("no pivot");

    const backwards = retrogradeMelody("C4 Eb4 R:1");
    expect(backwards.events).toEqual([
      { rest: true, durationBeats: 1 }, { name: "Eb4" }, { name: "C4" },
    ]);

    const outOfRange = transposeMelody("G9", 1);
    expect(outOfRange.events).toEqual([]);
    expect(outOfRange.unread[0].reason).toContain("outside the MIDI range");
  });

  it("comparison: transposition, contour agreement, unpaired counts", () => {
    const transposed = compareMelodies("C4 D4 E4", "D4 E4 F#4");
    expect(transposed.identicalPitches).toBe(false);
    expect(transposed.identicalIntervals).toBe(true);
    expect(transposed.transpositionSemitones).toBe(2);
    expect(transposed.identicalContour).toBe(true);
    expect(transposed.pitchDifferences).toEqual([2, 2, 2]);
    expect(transposed.label).toContain("2 semitones");

    const same = compareMelodies("C4:1 D4:2", "C4:1 D4:2");
    expect(same.identicalPitches).toBe(true);
    expect(same.identicalStatedDurations).toBe(true);
    expect(compareMelodies("C4 D4", "C4 D4").identicalStatedDurations).toBeNull();

    const uneven = compareMelodies("C4 D4 E4", "C4 D4");
    expect(uneven.sameNoteCount).toBe(false);
    expect(uneven.pitchDifferences).toBeNull();
    expect(uneven.contourAgreement).toEqual({
      compared: 1, agreed: 1, share: 1,
    });
    expect(uneven.label).toContain("not paired");
  });
});

describe("bounds and descriptive contract", () => {
  it("input past the cap is counted, not read", () => {
    const reading = describeMelody(
      Array.from({ length: MAX_MELODY_EVENTS + 1 }, () => "C4"),
    );
    expect(reading.requestedEvents).toBe(MAX_MELODY_EVENTS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.noteCount).toBe(MAX_MELODY_EVENTS);
    expect(reading.assumptions.join(" ")).toContain("capped");
  });

  it("no grading keys anywhere in the reading or comparison", () => {
    const forbidden = [
      "score", "rank", "grade", "severity", "error", "correct", "fix", "level",
    ];
    const collectKeys = (value: unknown, into: Set<string>) => {
      if (Array.isArray(value)) {
        for (const entry of value) collectKeys(entry, into);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          into.add(key);
          collectKeys(entry, into);
        }
      }
    };
    const keys = new Set<string>();
    collectKeys(
      describeMelody("C4 E4 G4 R Eb4:2", { tonic: "C", scaleId: "major" }),
      keys,
    );
    collectKeys(compareMelodies("C4 D4", "D4 E4"), keys);
    collectKeys(transposeMelody("C4", 2), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeMelody("C H4 C4 Eb4 R:1", {
      tonic: "C", scaleId: "maqam-rast", motifNoteLengths: [99],
    });
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      compareMelodies("C4", "D4 E4").label,
      transposeMelody("C4", 2).description,
      invertMelody("C4 E4").description,
      retrogradeMelody("C4").description,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
