// Chord-voicing tests (wave 13, lane 6).
// Fixtures are hand-computed: degree-true spelling (Ddim = D–F–Ab),
// close rotations and figured bass, spread/drop/shell/rootless
// constructions from stated close stacks, slash-bass honesty,
// exact-set identification with ambiguity listed rather than
// resolved, omission/doubling against a supplied symbol, and motion
// between voicings. No grading: labels pass the error-language gate
// and readings carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  VOICING_KIND_INFO,
  describeVoicing,
  describeVoicingSequence,
  describeVoicingTransition,
  generateChordVoicings,
  getVoicingKindInfo,
  intervalName,
  inversionLabel,
  spellChordTones,
  type GeneratedVoicing,
  type VoicingKind,
} from "../src/music/chordVoicing";
import { CHORD_QUALITIES } from "../src/engine/music";
import { errorLanguageIn } from "../src/engine/gates";

function find(
  voicings: readonly GeneratedVoicing[],
  kind: VoicingKind,
  derivedFromInversion: number | null,
  variant: string | null = null,
): GeneratedVoicing {
  const found = voicings.find(
    (v) =>
      v.kind === kind &&
      v.derivedFromInversion === derivedFromInversion &&
      v.variant === variant,
  );
  if (!found) throw new Error(`no ${kind} voicing derived from ${derivedFromInversion}`);
  return found;
}

describe("degree-true spelling", () => {
  it("spells diminished and flat-key chords by degree letter", () => {
    expect(spellChordTones("Ddim")?.tones.map((t) => t.name)).toEqual([
      "D", "F", "Ab",
    ]);
    expect(spellChordTones("Eb7")?.tones.map((t) => t.name)).toEqual([
      "Eb", "G", "Bb", "Db",
    ]);
    expect(spellChordTones("F#maj7")?.tones.map((t) => t.name)).toEqual([
      "F#", "A#", "C#", "E#",
    ]);
    expect(spellChordTones("Bbm7b5")?.tones.map((t) => t.name)).toEqual([
      "Bb", "Db", "Fb", "Ab",
    ]);
  });

  it("extended degrees keep their numbers", () => {
    const c13 = spellChordTones("C13");
    expect(c13?.tones.map((t) => t.degree)).toEqual([1, 3, 5, 7, 9, 13]);
    expect(c13?.tones.map((t) => t.name)).toEqual([
      "C", "E", "G", "Bb", "D", "A",
    ]);
    expect(c13?.tones.map((t) => t.degreeLabel)).toEqual([
      "root", "3rd", "5th", "7th", "9th", "13th",
    ]);
    expect(spellChordTones("H7")).toBeNull();
  });

  it("every catalogue quality spells and builds on C and Eb", () => {
    for (const quality of CHORD_QUALITIES) {
      for (const root of ["C", "Eb"]) {
        const symbol = `${root}${quality.symbol}`;
        const spelled = spellChordTones(symbol);
        expect(spelled, symbol).not.toBeNull();
        expect(spelled?.tones).toHaveLength(quality.intervals.length);
        expect(spelled?.tones.map((t) => t.pitchClass)).toEqual(
          spelled?.chord.pitchClasses,
        );
        const generated = generateChordVoicings(symbol, { kinds: ["close"] });
        const rootPosition = find(generated.voicings, "close", 0);
        expect(rootPosition.noteCount, symbol).toBe(quality.intervals.length);
        expect(rootPosition.complete, symbol).toBe(true);
        expect(rootPosition.inversion, symbol).toBe(0);
      }
    }
  });
});

describe("close position and inversions", () => {
  it("C major rotations, figured bass, spacing", () => {
    const { voicings } = generateChordVoicings("C", { kinds: ["close"] });
    expect(voicings.map((v) => v.midi)).toEqual([
      [48, 52, 55],
      [52, 55, 60],
      [55, 60, 64],
    ]);
    expect(voicings.map((v) => v.noteNames)).toEqual([
      ["C3", "E3", "G3"],
      ["E3", "G3", "C4"],
      ["G3", "C4", "E4"],
    ]);
    expect(voicings.map((v) => v.inversionLabel)).toEqual([
      "root position",
      "first inversion",
      "second inversion",
    ]);
    expect(voicings.map((v) => v.figuredBass)).toEqual(["5/3", "6/3", "6/4"]);
    expect(voicings[0].spacing).toBe("close");
    expect(voicings[0].spanSemitones).toBe(7);
    expect(voicings[0].stacking).toBe("tertian");
    expect(voicings[0].gaps.map((g) => g.semitones)).toEqual([4, 3]);
    expect(voicings[0].bass?.degreeLabel).toBe("root");
    expect(voicings[0].top?.degreeLabel).toBe("5th");
  });

  it("Cmaj7 seventh-chord figured bass runs 7, 6/5, 4/3, 4/2", () => {
    const { voicings } = generateChordVoicings("Cmaj7", { kinds: ["close"] });
    expect(voicings.map((v) => v.midi)).toEqual([
      [48, 52, 55, 59],
      [52, 55, 59, 60],
      [55, 59, 60, 64],
      [59, 60, 64, 67],
    ]);
    expect(voicings.map((v) => v.figuredBass)).toEqual([
      "7", "6/5", "4/3", "4/2",
    ]);
    expect(voicings[3].inversionLabel).toBe("third inversion");
  });

  it("bassOctave anchors the rotation bass; invalid octave is named", () => {
    const low = generateChordVoicings("C", { kinds: ["close"], bassOctave: 2 });
    expect(low.voicings[0].midi).toEqual([36, 40, 43]);
    const bad = generateChordVoicings("C", {
      kinds: ["close"],
      bassOctave: 3.5,
    });
    expect(bad.voicings[0].midi).toEqual([48, 52, 55]);
    expect(bad.notes.join(" ")).toContain("Bass octave 3.5");
  });
});

describe("spread, drop, shell, rootless constructions", () => {
  it("spread triad is root–fifth–third-up; spread seventh opens wider", () => {
    const triad = generateChordVoicings("C", { kinds: ["spread"] });
    const rootSpread = find(triad.voicings, "spread", 0);
    expect(rootSpread.noteNames).toEqual(["C3", "G3", "E4"]);
    expect(rootSpread.midi).toEqual([48, 55, 64]);
    expect(rootSpread.spacing).toBe("open"); // gaps 7 and 9
    expect(rootSpread.inversion).toBe(0);

    const seventh = generateChordVoicings("Cmaj7", { kinds: ["spread"] });
    expect(find(seventh.voicings, "spread", 0).noteNames).toEqual([
      "C3", "G3", "E4", "B4",
    ]);
  });

  it("drop family from Cmaj7 close root position, hand-computed", () => {
    const { voicings } = generateChordVoicings("Cmaj7");
    // Close C3 E3 G3 B3; drop-2 lowers G3, drop-3 lowers E3,
    // drop-2-and-4 lowers G3 and C3.
    const drop2 = find(voicings, "drop-2", 0);
    expect(drop2.noteNames).toEqual(["G2", "C3", "E3", "B3"]);
    expect(drop2.midi).toEqual([43, 48, 52, 59]);
    expect(drop2.inversion).toBe(2);
    expect(drop2.tradition).toContain("jazz");

    const drop3 = find(voicings, "drop-3", 0);
    expect(drop3.noteNames).toEqual(["E2", "C3", "G3", "B3"]);
    expect(drop3.inversion).toBe(1);

    const drop24 = find(voicings, "drop-2-and-4", 0);
    expect(drop24.noteNames).toEqual(["C2", "G2", "E3", "B3"]);
    expect(drop24.inversion).toBe(0);
    expect(drop24.spanSemitones).toBe(23);
    expect(drop24.spacing).toBe("open"); // largest gap is 9
  });

  it("full Cmaj7 catalogue: 25 voicings, unique ids, nothing unavailable", () => {
    const generated = generateChordVoicings("Cmaj7");
    // close 4 + spread 4 + drop-2 4 + drop-3 4 + drop-2-and-4 4
    // + shell 2 + rootless 3 (rotations of the three upper tones)
    expect(generated.voicings).toHaveLength(25);
    expect(new Set(generated.voicings.map((v) => v.id)).size).toBe(25);
    expect(generated.unavailable).toEqual([]);
    expect(generated.filteredOut).toBe(0);
    for (const voicing of generated.voicings) {
      expect(voicing.tradition.length).toBeGreaterThan(0);
      expect(voicing.construction.length).toBeGreaterThan(0);
      expect(errorLanguageIn(voicing.label)).toBeNull();
    }
  });

  it("shell voicings omit the fifth on purpose, both orderings", () => {
    const { voicings } = generateChordVoicings("G7", { kinds: ["shell"] });
    expect(voicings.map((v) => v.variant)).toEqual(["root-3-7", "root-7-3"]);
    expect(voicings[0].noteNames).toEqual(["G3", "B3", "F4"]);
    expect(voicings[0].midi).toEqual([55, 59, 65]);
    expect(voicings[0].complete).toBe(false);
    expect(voicings[0].omittedDegrees.map((d) => d.degreeLabel)).toEqual(["5th"]);
    expect(voicings[0].label).toContain("5th omitted");
    expect(voicings[1].noteNames).toEqual(["G3", "F4", "B4"]);
    expect(voicings[1].spacing).toBe("wide"); // G3–F4 is 10 semitones
  });

  it("rootless Dm9 keeps 3-5-7-9 and reads first inversion", () => {
    const { voicings } = generateChordVoicings("Dm9", { kinds: ["rootless"] });
    expect(voicings).toHaveLength(4);
    const first = find(voicings, "rootless", 0);
    expect(first.noteNames).toEqual(["F3", "A3", "C4", "E4"]);
    expect(first.rootPresent).toBe(false);
    expect(first.omittedDegrees.map((d) => d.degreeLabel)).toEqual(["root"]);
    expect(first.inversion).toBe(1);
    expect(first.figuredBass).toBeNull(); // five-tone chord, no figured bass here
  });

  it("unavailable kinds name their reason instead of guessing", () => {
    const triad = generateChordVoicings("C");
    expect(triad.unavailable.map((u) => u.kind)).toEqual([
      "drop-2", "drop-3", "drop-2-and-4", "shell", "rootless",
    ]);
    expect(
      triad.unavailable.find((u) => u.kind === "shell")?.reason,
    ).toContain("no seventh");
    // Close and spread still build for the triad.
    expect(triad.voicings).toHaveLength(6);

    const sus = generateChordVoicings("Csus4", { kinds: ["shell", "close"] });
    expect(sus.unavailable).toHaveLength(1);
    expect(sus.unavailable[0].reason).toContain("neither a third nor a seventh");
    expect(find(sus.voicings, "close", 0).noteNames).toEqual(["C3", "F3", "G3"]);

    const power = generateChordVoicings("C5");
    expect(find(power.voicings, "close", 0).noteNames).toEqual(["C3", "G3"]);
    expect(find(power.voicings, "spread", 0).noteNames).toEqual(["C3", "G4"]);
    expect(find(power.voicings, "spread", 0).spacing).toBe("wide");
  });
});

describe("slash chords", () => {
  it("chord-tone bass stays in the bass; drop/shell/rootless unavailable", () => {
    const generated = generateChordVoicings("C/E");
    expect(find(generated.voicings, "close", 1).noteNames).toEqual([
      "E3", "G3", "C4",
    ]);
    expect(find(generated.voicings, "spread", 1).noteNames).toEqual([
      "E3", "C4", "G4",
    ]);
    expect(generated.voicings).toHaveLength(2);
    expect(generated.unavailable.map((u) => u.kind)).toEqual([
      "drop-2", "drop-3", "drop-2-and-4", "shell", "rootless",
    ]);
    expect(generated.unavailable[0].reason).toContain("named bass E");
    expect(generated.voicings[0].bassMatchesNamedBass).toBe(true);
    expect(generated.voicings[0].inversion).toBe(1);
  });

  it("non-chord bass is described as such, inversion unread", () => {
    const generated = generateChordVoicings("C/D", { kinds: ["close"] });
    const voicing = generated.voicings[0];
    expect(voicing.noteNames).toEqual(["D3", "C4", "E4", "G4"]);
    expect(voicing.inversion).toBeNull();
    expect(voicing.nonChordTones).toEqual(["D3"]);
    expect(voicing.complete).toBe(true);
    expect(voicing.bassMatchesNamedBass).toBe(true);
    expect(voicing.label).toContain("non-chord bass D3");
  });
});

describe("filters and invalid input", () => {
  it("range, span, bass-degree, and top-degree filters count removals", () => {
    const bySpan = generateChordVoicings("Cmaj7", {
      kinds: ["close"],
      maxSpanSemitones: 8,
    });
    // Spans: root 11, first 8, second 9, third 8.
    expect(bySpan.voicings.map((v) => v.inversion)).toEqual([1, 3]);
    expect(bySpan.filteredOut).toBe(2);
    expect(bySpan.notes.join(" ")).toContain("2 built voicing(s)");

    const byBass = generateChordVoicings("Cmaj7", {
      kinds: ["close"],
      bassDegree: 5,
    });
    expect(byBass.voicings.map((v) => v.noteNames)).toEqual([
      ["G3", "B3", "C4", "E4"],
    ]);

    const byTop = generateChordVoicings("Cmaj7", {
      kinds: ["close"],
      topDegree: 1,
    });
    expect(byTop.voicings.map((v) => v.inversion)).toEqual([1]);

    const byRange = generateChordVoicings("Cmaj7", {
      kinds: ["close"],
      minMidi: 52,
    });
    expect(byRange.voicings.map((v) => v.inversion)).toEqual([1, 2, 3]);

    const none = generateChordVoicings("Cmaj7", {
      kinds: ["close"],
      maxMidi: 40,
    });
    expect(none.voicings).toEqual([]);
    expect(none.notes.join(" ")).toContain("No built voicing fits");
  });

  it("unreadable symbol and unknown kind are named, not guessed", () => {
    const bad = generateChordVoicings("H7");
    expect(bad.chord).toBeNull();
    expect(bad.voicings).toEqual([]);
    expect(bad.notes.join(" ")).toContain("no voicings are guessed");

    const unknownKind = generateChordVoicings("C", {
      kinds: ["close", "block" as VoicingKind],
    });
    expect(unknownKind.voicings).toHaveLength(3);
    expect(unknownKind.notes.join(" ")).toContain('"block"');
  });

  it("voicings past the MIDI range are counted, not listed", () => {
    // Bass octave 9: close C9–E9–G9 fits (120/124/127); spread
    // raises E to E10 (136), past MIDI 127.
    const generated = generateChordVoicings("C", {
      kinds: ["close", "spread"],
      bassOctave: 9,
    });
    expect(generated.voicings.every((v) => v.midi.every((m) => m <= 127))).toBe(true);
    expect(generated.filteredOut).toBeGreaterThan(0);
    expect(
      generated.voicings.some(
        (v) => v.kind === "close" && v.derivedFromInversion === 0,
      ),
    ).toBe(true);
  });

  it("kind catalogue names a tradition and construction for every kind", () => {
    expect(VOICING_KIND_INFO).toHaveLength(7);
    for (const info of VOICING_KIND_INFO) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.construction.length).toBeGreaterThan(0);
      expect(getVoicingKindInfo(info.kind)).toBe(info);
      expect(errorLanguageIn(info.description)).toBeNull();
    }
  });
});

describe("describing a given voicing", () => {
  it("unique identification reads degrees against the match", () => {
    const reading = describeVoicing(["E3", "G3", "C4"]);
    expect(reading.candidates.map((c) => c.symbol)).toEqual(["C"]);
    expect(reading.chordSymbol).toBe("C");
    expect(reading.inversion).toBe(1);
    expect(reading.figuredBass).toBe("6/3");
    expect(reading.complete).toBe(true);
    expect(reading.spacing).toBe("close"); // gaps 3 and 5
    expect(reading.stacking).toBe("mixed");
    expect(reading.wasSortedLowToHigh).toBe(true);
  });

  it("ambiguous C6 / Am7 lists both readings, chooses neither", () => {
    const reading = describeVoicing(["C3", "E3", "G3", "A3"]);
    expect(reading.candidates.map((c) => c.symbol)).toEqual(["C6", "Am7"]);
    expect(reading.candidates[0].inversionLabel).toBe("root position");
    expect(reading.candidates[1].inversionLabel).toBe("first inversion");
    expect(reading.chordSymbol).toBeNull();
    expect(reading.inversion).toBeNull();
    expect(reading.complete).toBeNull();
    expect(reading.readingNotes.join(" ")).toContain("none is chosen");

    // Supplying the symbol settles the reference by the caller's word.
    const asAm7 = describeVoicing(["C3", "E3", "G3", "A3"], {
      chordSymbol: "Am7",
    });
    expect(asAm7.chordSymbol).toBe("Am7");
    expect(asAm7.inversion).toBe(1);
    expect(asAm7.bass?.degreeLabel).toBe("3rd");
  });

  it("diminished seventh lists all four roots", () => {
    const reading = describeVoicing(["C3", "Eb3", "Gb3", "A3"]);
    expect(reading.candidates.map((c) => c.symbol)).toEqual([
      "Cdim7", "Ebdim7", "Gbdim7", "Adim7",
    ]);
  });

  it("omission, doubling, and non-chord tones against a supplied symbol", () => {
    const shellLike = describeVoicing(["G2", "B2", "F3"], { chordSymbol: "G7" });
    expect(shellLike.omittedDegrees.map((d) => d.degreeLabel)).toEqual(["5th"]);
    expect(shellLike.complete).toBe(false);
    expect(shellLike.rootPresent).toBe(true);

    const doubled = describeVoicing(["C3", "C3", "E3", "G3"], {
      chordSymbol: "C",
    });
    expect(doubled.noteCount).toBe(4); // unison doubling kept
    expect(doubled.doubledDegrees).toEqual([
      { degree: 1, degreeLabel: "root", count: 2 },
    ]);
    expect(doubled.gaps.map((g) => g.semitones)).toEqual([0, 4, 3]);
    expect(doubled.gaps[0].name).toBe("unison");

    const color = describeVoicing(["C3", "E3", "A3"], { chordSymbol: "C" });
    expect(color.nonChordTones).toEqual(["A3"]);
    expect(color.omittedDegrees.map((d) => d.degreeLabel)).toEqual(["5th"]);
    expect(color.readingNotes.join(" ")).toContain("not repairs to make");
  });

  it("enharmonic spelling is flagged against the chord-tone spelling", () => {
    const reading = describeVoicing(["C3", "Fb3", "G3"], { chordSymbol: "C" });
    expect(reading.notes[1].name).toBe("Fb3");
    expect(reading.notes[1].degree).toBe(3);
    expect(reading.notes[1].spellingMatchesChordTone).toBe(false);
    expect(reading.notes[0].spellingMatchesChordTone).toBe(true);
  });

  it("MIDI input labels spelling as assumed; flat preference respells", () => {
    const sharp = describeVoicing([51, 55, 58]);
    expect(sharp.noteNames).toEqual(["D#3", "G3", "A#3"]);
    expect(sharp.notes.every((n) => n.spellingAssumed)).toBe(true);
    expect(sharp.candidates.map((c) => c.symbol)).toEqual(["D#"]);
    expect(sharp.readingNotes.join(" ")).toContain("assume sharp spelling");

    const flat = describeVoicing([51, 55, 58], { prefer: "flat" });
    expect(flat.noteNames).toEqual(["Eb3", "G3", "Bb3"]);
    expect(flat.candidates.map((c) => c.symbol)).toEqual(["Eb"]);
    expect(flat.chordSymbol).toBe("Eb");
  });

  it("quartal stack is named by semitone count; exact set may not identify", () => {
    const reading = describeVoicing(["D3", "G3", "C4", "F4"]);
    expect(reading.stacking).toBe("quartal");
    expect(reading.gaps.map((g) => g.name)).toEqual([
      "perfect 4th", "perfect 4th", "perfect 4th",
    ]);
    expect(reading.candidates).toEqual([]);
    expect(reading.label).toContain("stacked in fourths");
    expect(reading.readingNotes.join(" ")).toContain("supplied chord symbol");
  });

  it("cluster adjacency and unsorted input are described, order kept", () => {
    const cluster = describeVoicing(["D3", "C3", "C#3"]);
    expect(cluster.noteNames).toEqual(["C3", "C#3", "D3"]);
    expect(cluster.inputOrder).toEqual(["D3", "C3", "C#3"]);
    expect(cluster.wasSortedLowToHigh).toBe(false);
    expect(cluster.adjacentSemitonePairs).toBe(2);
    expect(cluster.spanSemitones).toBe(2);
  });

  it("unreadable inputs are dropped and counted; empty stays honest", () => {
    const reading = describeVoicing(["H4", "C", 128, 60.5, "E4"]);
    expect(reading.droppedInputs).toEqual(["H4", "C", "128", "60.5"]);
    expect(reading.noteNames).toEqual(["E4"]);
    expect(reading.spacing).toBe("single-note");
    expect(reading.spanSemitones).toBe(0);
    expect(reading.candidates).toEqual([]);

    const capped = describeVoicing(
      Array.from({ length: 25 }, (_, i) => 48 + i),
    );
    expect(capped.noteCount).toBe(24);
    expect(capped.readingNotes.join(" ")).toContain("capped at 24 notes");

    const empty = describeVoicing([]);
    expect(empty.noteCount).toBe(0);
    expect(empty.bass).toBeNull();
    expect(empty.spanSemitones).toBeNull();
    expect(empty.label).toContain("No usable notes");
  });
});

describe("motion between voicings", () => {
  it("common pitches, bass/top motion, sorted voice movement", () => {
    const transition = describeVoicingTransition(
      ["C3", "E3", "G3"],
      ["A2", "C3", "E3"],
    );
    expect(transition.bassMotionSemitones).toBe(-3);
    expect(transition.topMotionSemitones).toBe(-3);
    expect(transition.commonPitches).toEqual(["C3", "E3"]);
    expect(transition.commonPitchClasses).toEqual(["C", "E"]);
    expect(transition.voiceMotionsSemitones).toEqual([-3, -4, -3]);
    expect(transition.totalVoiceMovementSemitones).toBe(10);
    expect(transition.largestVoiceMovementSemitones).toBe(4);
    expect(transition.label).toContain("do not grade it");
  });

  it("parallel shift holds pitch classes but no exact pitches", () => {
    const transition = describeVoicingTransition(
      ["C3", "E3", "G3", "B3"],
      ["F3", "A3", "C4", "E4"],
      { fromChordSymbol: "Cmaj7", toChordSymbol: "Fmaj7" },
    );
    expect(transition.bassMotionSemitones).toBe(5);
    expect(transition.topMotionSemitones).toBe(5);
    expect(transition.commonPitches).toEqual([]);
    expect(transition.commonPitchClasses).toEqual(["C", "E"]);
    expect(transition.totalVoiceMovementSemitones).toBe(20);
    expect(transition.from.chordSymbol).toBe("Cmaj7");
    expect(transition.to.chordSymbol).toBe("Fmaj7");
  });

  it("unequal note counts leave voice pairing unread", () => {
    const transition = describeVoicingTransition(
      ["C3", "E3", "G3"],
      ["F3", "A3", "C4", "E4"],
    );
    expect(transition.voiceMotionsSemitones).toBeNull();
    expect(transition.totalVoiceMovementSemitones).toBeNull();
    expect(transition.noteCountChange).toBe(1);
    expect(transition.bassMotionSemitones).toBe(5);
    expect(transition.notes.join(" ")).toContain("not paired or guessed");
  });

  it("sequence reads each voicing against its chord and counts holds", () => {
    const sequence = describeVoicingSequence(
      [
        ["D3", "F3", "A3", "C4"],
        ["G2", "B2", "F3"],
        ["C3", "E3", "G3", "B3"],
      ],
      { chordSymbols: ["Dm7", "G7", "Cmaj7"] },
    );
    expect(sequence.voicings.map((v) => v.chordSymbol)).toEqual([
      "Dm7", "G7", "Cmaj7",
    ]);
    expect(sequence.transitions).toHaveLength(2);
    expect(sequence.summary.bassMotionsSemitones).toEqual([-7, 5]); // D3→G2, G2→C3
    // Dm7→G7 holds F3; G7→Cmaj7 holds B2? No: B2 vs B3, G2 vs G3 —
    // pitch classes only. So one transition holds an exact pitch.
    expect(sequence.summary.transitionsHoldingAPitch).toBe(1);
    expect(sequence.summary.totalCommonPitches).toBe(1);
    expect(sequence.summary.label).toContain("do not grade it");
  });
});

describe("descriptive contract", () => {
  it("no grading keys anywhere in generated or described readings", () => {
    const forbidden = ["score", "rank", "grade", "severity", "error", "correct", "fix", "level"];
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
    collectKeys(generateChordVoicings("Cmaj7"), keys);
    collectKeys(describeVoicing(["C3", "E3", "G3", "A3"]), keys);
    collectKeys(
      describeVoicingTransition(["C3", "E3", "G3"], ["A2", "C3", "E3"]),
      keys,
    );
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and notes carry no error language", () => {
    const generated = generateChordVoicings("Eb13");
    const copy = [
      ...generated.assumptions,
      ...generated.notes,
      ...generated.voicings.map((v) => v.label),
      ...generated.unavailable.map((u) => u.reason),
      describeVoicing(["C3", "E3", "A3"], { chordSymbol: "C" }).label,
      describeVoicing(["D3", "G3", "C4", "F4"]).label,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });

  it("interval and inversion names", () => {
    expect(intervalName(0)).toBe("unison");
    expect(intervalName(6)).toBe("tritone");
    expect(intervalName(12)).toBe("octave");
    expect(intervalName(19)).toBe("perfect 12th");
    expect(intervalName(31)).toBe("31 semitones");
    expect(inversionLabel(0)).toBe("root position");
    expect(inversionLabel(3)).toBe("third inversion");
  });
});
