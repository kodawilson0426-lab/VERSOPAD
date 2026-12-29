// Hook-reading tests (wave 17, lane 6).
// Fixtures are hand-computed: a three-occurrence hook whose second
// return keeps the wording over a transposed melody and whose third
// varies the closing line, the contour, and the onsets; title hits,
// repeated words and phrases, placement shares against a stated song
// length, and tempo-derived seconds only where the inputs are stated.
// Parsing takes only writer-labeled hook/chorus/refrain sections from
// a document, unread input is listed with reasons, and totals stay
// null where a length is unstated.
// No grading: labels pass the error-language gate and readings carry
// no score/rank/grade keys; repetition is described and memorability
// is explicitly not measured.
import { describe, expect, it } from "vitest";
import {
  MAX_HOOK_OCCURRENCES,
  MAX_HOOK_WORDS_PER_OCCURRENCE,
  commonClosingWords,
  commonOpeningWords,
  compareHooks,
  describeHook,
  expandHookRepeats,
  normalizeHookWords,
  parseHookDocument,
  parseHookNote,
  parseHookText,
  wordEditDistance,
  type HookInput,
} from "../src/music/hookDepth";
import { errorLanguageIn } from "../src/engine/gates";

const HOOK: HookInput[] = [
  {
    label: "Hook", role: "call", voice: "lead",
    text: "Rise again, rise again\nWe carry the light",
    startBar: 9, bars: 4, intensity: 3,
    notes: ["C4:1", "E4:1", "G4:2"], onsetsBeats: [0, 1, 2],
  },
  {
    label: "Hook", role: "response", voice: "group",
    text: "Rise again, rise again\nWe carry the light",
    startBar: 25, bars: 4, intensity: 5,
    notes: ["D4:1", "F#4:1", "A4:2"], onsetsBeats: [0, 1, 2],
  },
  {
    label: "Final Hook", role: "call", voice: "lead",
    text: "Rise again, rise again\nWe carry it home",
    startBar: 41, bars: 4, intensity: 7,
    notes: ["C4:1", "E4:1", "A4:2"], onsetsBeats: [0, 1, 3],
  },
];
const OPTIONS = {
  title: "Rise Again", bpm: 120, beatsPerBar: 4, songBars: 48,
};

describe("the three-occurrence hook", () => {
  it("wording, title, repeated words and phrases", () => {
    const reading = describeHook(HOOK, OPTIONS);
    expect(reading.occurrenceCount).toBe(3);
    expect(reading.expandedOccurrenceCount).toBe(3);
    expect(reading.channelCounts).toEqual({ wording: 3, notes: 3, rhythm: 3 });
    expect(reading.wording.totalWords).toBe(24);
    expect(reading.wording.totalLines).toBe(6);
    expect(reading.wording.distinctWords).toBe(8);
    expect(reading.wording.singleUseWords).toBe(2);
    expect(reading.wording.distinctWordings).toBe(2);
    expect(reading.wording.wordsPerOccurrence).toEqual({
      count: 3, mean: 8, median: 8, min: 8, max: 8, stdev: 0,
    });
    expect(reading.wording.wordsPerLine.mean).toBe(4);
    expect(reading.wording.repeatedWordCount).toBe(6);
    expect(reading.wording.repeatedWords.map((w) => [w.word, w.count]))
      .toEqual([
        ["rise", 6], ["again", 6], ["we", 3],
        ["carry", 3], ["the", 2], ["light", 2],
      ]);
    expect(reading.wording.repeatedPhraseCount).toBe(17);
    expect(reading.wording.repeatedPhrases[0]).toEqual({
      phrase: "rise again", wordLength: 2, count: 6,
      occurrenceIndices: [0, 1, 2],
      firstPosition: { occurrenceIndex: 0, wordIndex: 0 },
    });
    expect(reading.wording.repeatedPhrases[1].phrase)
      .toBe("rise again rise again");
    expect(reading.wording.openingLine).toEqual({
      text: "Rise again, rise again", sameAcrossOccurrences: true,
    });
    expect(reading.wording.closingLine?.sameAcrossOccurrences).toBe(false);
    expect(reading.title).toMatchObject({
      stated: "Rise Again", words: ["rise", "again"], hitCount: 6,
      expandedHitCount: 6, occurrencesWithTitle: [0, 1, 2],
      shareOfOccurrences: 1, firstHit: { occurrenceIndex: 0, wordIndex: 0 },
    });
    expect(reading.label).toContain("3 stated hook occurrences");
    expect(reading.label).toContain("24 written words");
    expect(reading.label).toContain("first stated at bar 9");
    expect(reading.label).toContain("memorability is not measured");
  });

  it("returns against the first occurrence, channel by channel", () => {
    const reading = describeHook(HOOK, OPTIONS);
    expect(reading.returns[0].wording.relation).toBe("reference");
    const second = reading.returns[1];
    expect(second.wording).toMatchObject({
      relation: "exact", sharedWordShare: 1, wordEditDistance: 0,
      addedWords: [], setAsideWords: [],
      commonOpeningWords: 8, commonClosingWords: 8,
    });
    expect(second.melody).toMatchObject({
      relation: "transposed", transpositionSemitones: 2,
      intervals: [4, 3], referenceIntervals: [4, 3],
      contour: ["up", "up"],
    });
    expect(second.rhythm).toMatchObject({
      relation: "exact", onsetSource: "stated-onsets",
      onsetShiftBeats: 0, durationsMatch: true,
    });
    expect(second.channelsChanged).toEqual(["melody"]);

    const third = reading.returns[2];
    expect(third.wording).toMatchObject({
      relation: "variant", sharedWordShare: 0.75, wordEditDistance: 2,
      addedWords: ["it", "home"], setAsideWords: ["the", "light"],
      commonOpeningWords: 6, commonClosingWords: 0,
    });
    expect(third.melody).toMatchObject({
      relation: "contour-same", transpositionSemitones: null,
      intervals: [4, 5],
    });
    expect(third.rhythm).toMatchObject({
      relation: "different", onsetShiftBeats: null, durationsMatch: true,
    });
    expect(third.channelsChanged).toEqual(["wording", "melody", "rhythm"]);
  });

  it("notes, rhythm, placement, roles, intensity, shapes", () => {
    const reading = describeHook(HOOK, OPTIONS);
    expect(reading.notes).toMatchObject({
      occurrencesStatingNotes: 3, totalPitchedNotes: 9, totalRests: 0,
      lowestMidi: 60, highestMidi: 69, distinctPitchSequences: 3,
      distinctIntervalSequences: 2, distinctContours: 1,
    });
    expect(reading.rhythm.occurrencesStatingOnsets).toBe(3);
    expect(reading.rhythm.onsetSpanBeats).toEqual({
      count: 3, mean: 2.3333, median: 2, min: 2, max: 3, stdev: 0.4714,
    });
    expect(reading.rhythm.onsetGapsBeats).toMatchObject({
      count: 6, mean: 1.1667, median: 1, stdev: 0.3727,
    });
    expect(reading.rhythm.distinctOnsetPatterns).toBe(2);
    expect(reading.rhythm.statedDurationBeats).toEqual({
      known: 12, completeOccurrences: 3,
    });
    expect(reading.placement.byBar).toMatchObject({
      occurrencesStating: 3, firstStart: 9, firstStartOccurrence: 0,
      lastStart: 41, firstStartShareOfSong: 0.1667, hookShareOfSong: 0.25,
    });
    expect(reading.placement.byBar.gaps).toEqual([
      { from: 0, to: 1, gap: 16 },
      { from: 1, to: 2, gap: 16 },
    ]);
    expect(reading.placement.totals.bars).toEqual({
      known: 12, total: 12, expandedKnown: 12, expandedTotal: 12,
      complete: true, occurrencesStating: 3, occurrencesMissing: 0,
    });
    expect(reading.placement.tempo).toMatchObject({
      bpm: 120, beatsPerBar: 4, secondsPerBar: 2, derivedHookSeconds: 24,
    });
    expect(reading.placement.tempo.derivedFirstStartSeconds).toEqual({
      value: 16,
      basis: "stated startBar at the stated bpm and beats per bar",
    });
    expect(reading.roles.sequence).toEqual(["call", "response", "call"]);
    expect(reading.roles.changes).toBe(2);
    expect(reading.roles.uses.map((u) => [u.label, u.count, u.share]))
      .toEqual([["call", 2, 0.6667], ["response", 1, 0.3333]]);
    expect(reading.voices.sequence).toEqual(["lead", "group", "lead"]);
    expect(reading.labels.uses.map((u) => [u.label, u.count]))
      .toEqual([["Hook", 2], ["Final Hook", 1]]);
    expect(reading.intensity).toMatchObject({
      stated: 3, complete: true, shape: "rising", peakIndex: 2,
      directions: { rising: 2, falling: 0, same: 0 },
    });
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "exact-and-varied-returns",
      "title-in-every-occurrence",
      "opening-line-returns",
      "call-and-response-alternation",
      "transposed-return",
      "contour-preserved-return",
      "wording-held-melody-varied",
    ]);
  });
});

describe("parsing", () => {
  it("blank-line blocks are occurrences", () => {
    expect(parseHookText("Rise again\nWe rise\n\nRise again")).toEqual([
      { text: "Rise again\nWe rise" },
      { text: "Rise again" },
    ]);
    const reading = describeHook("Rise again\n\nRise again");
    expect(reading.occurrenceCount).toBe(2);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "every-return-exact-wording",
    );
  });

  it("documents: only labeled hook, chorus, refrain sections", () => {
    const document = [
      "an unlabeled opening line",
      "[Verse 1]",
      "walking through the static",
      "[Hook]",
      "Rise again, rise again",
      "## Chorus",
      "Rise again, rise again",
      "[Bridge]",
      "a quieter room",
      "**Refrain**",
      "Rise again",
    ].join("\n");
    expect(parseHookDocument(document)).toEqual([
      { label: "Hook", text: "Rise again, rise again" },
      { label: "Chorus", text: "Rise again, rise again" },
      { label: "Refrain", text: "Rise again" },
    ]);
    const reading = describeHook(parseHookDocument(document));
    expect(reading.labels.sequence).toEqual(["Hook", "Chorus", "Refrain"]);
    expect(reading.wording.totalWords).toBe(10);
  });

  it("word normalization and helpers", () => {
    expect(normalizeHookWords("Don’t stop, BELIEVING! 42nd"))
      .toEqual(["don't", "stop", "believing", "42nd"]);
    expect(wordEditDistance(["a", "b", "c"], ["a", "x", "c", "d"])).toBe(2);
    expect(wordEditDistance(
      Array.from({ length: 300 }, () => "a"),
      Array.from({ length: 300 }, () => "b"),
    )).toBeNull();
    expect(commonOpeningWords(["a", "b"], ["a", "c"])).toBe(1);
    expect(commonClosingWords(["a", "b"], ["c", "b"])).toBe(1);
  });
});

describe("relations at each depth", () => {
  it("normalized-exact wording, same pitches respelled", () => {
    const reading = describeHook([
      { text: "Rise again!", notes: ["Eb4", "G4"] },
      { text: "rise again", notes: ["D#4", "G4"] },
    ]);
    expect(reading.returns[1].wording.relation).toBe("normalized-exact");
    expect(reading.returns[1].melody.relation).toBe("same-pitches");
    expect(reading.returns[1].channelsChanged).toEqual([]);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "every-return-exact-wording",
    );
  });

  it("different wording, unstated channels, shifted rhythm", () => {
    const reading = describeHook([
      { text: "rise again", onsetsBeats: [0, 1] },
      { text: "falling slowly", onsetsBeats: [0.5, 1.5] },
      { notes: ["C4", "E4"] },
    ]);
    expect(reading.returns[1].wording.relation).toBe("different-wording");
    expect(reading.returns[1].wording.sharedWordShare).toBe(0);
    expect(reading.returns[1].rhythm).toMatchObject({
      relation: "shifted", onsetShiftBeats: 0.5,
    });
    expect(reading.returns[2].wording.relation).toBe("unstated");
    expect(reading.returns[2].wording.sharedWordShare).toBeNull();
    expect(reading.returns[2].melody.relation).toBe("unstated");
    expect(reading.channelCounts).toEqual({ wording: 2, notes: 1, rhythm: 2 });
  });

  it("rhythm held while wording varies; opening and close stated", () => {
    const reading = describeHook(
      [
        { text: "rise again now", startBar: 1, bars: 4, onsetsBeats: [0, 2] },
        { text: "rise again home", startBar: 29, bars: 4, onsetsBeats: [0, 2] },
      ],
      { songBars: 32 },
    );
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "every-return-varies-wording",
      "rhythm-held-wording-varied",
      "stated-at-the-opening",
      "stated-to-the-close",
    ]);
    // Opening line identity is the whole line, so it does not match.
    expect(reading.wording.openingLine?.sameAcrossOccurrences).toBe(false);
  });

  it("onsets read from note starts where every note states one", () => {
    const reading = describeHook([
      { notes: [{ name: "C4", startBeat: 0 }, { name: "E4", startBeat: 1 }] },
      { notes: [{ name: "C4", startBeat: 0 }, { name: "E4", startBeat: 1 }] },
    ]);
    expect(reading.returns[1].rhythm).toMatchObject({
      relation: "exact", onsetSource: "note-starts",
    });
    expect(reading.returns[1].melody.relation).toBe("exact");
  });

  it("a line repeated inside one occurrence", () => {
    const reading = describeHook([
      { text: "We rise\nWe rise\nThrough the smoke" },
      { text: "We rise\nThrough the smoke" },
    ]);
    expect(reading.wording.occurrencesRepeatingALine).toEqual([0]);
    expect(reading.wording.closingLine?.sameAcrossOccurrences).toBe(true);
  });
});

describe("notes as stated", () => {
  it("MIDI spelling assumed, pitch class unread, rests kept", () => {
    expect(parseHookNote(63).note).toMatchObject({
      name: "D#4", midi: 63, spellingAssumed: true,
    });
    expect(parseHookNote(63, "flat").note?.name).toBe("Eb4");
    expect(parseHookNote("Eb").note).toBeNull();
    expect(parseHookNote("Eb").reason).toContain("pitch class");
    expect(parseHookNote(200).note).toBeNull();
    expect(parseHookNote("R:2").note).toMatchObject({
      rest: true, durationBeats: 2,
    });
    const reading = describeHook([
      { text: "rise", notes: ["C4", "Eb", "R", 64] },
    ]);
    expect(reading.occurrences[0].unreadNotes).toHaveLength(1);
    expect(reading.notes).toMatchObject({
      totalPitchedNotes: 2, totalRests: 1, unreadNoteCount: 1,
    });
    expect(reading.assumptions.join(" ")).toContain("listed unread");
    expect(reading.shapes.map((s) => s.id)).toEqual([
      "single-stated-occurrence",
    ]);
  });
});

describe("title reading", () => {
  it("overlapping hits and title in some occurrences", () => {
    const reading = describeHook(
      [{ text: "rise rise rise" }, { text: "falling" }],
      { title: "rise rise" },
    );
    expect(reading.title.hitCount).toBe(2);
    expect(reading.title.occurrencesWithTitle).toEqual([0]);
    expect(reading.title.shareOfOccurrences).toBe(0.5);
    expect(reading.shapes.map((s) => s.id)).toContain(
      "title-in-some-occurrences",
    );
  });

  it("no title stated, and a title that never appears", () => {
    const unstated = describeHook(["rise again"]);
    expect(unstated.title.stated).toBeNull();
    expect(unstated.title.shareOfOccurrences).toBeNull();
    expect(unstated.assumptions.join(" ")).toContain("No title phrase");
    const absent = describeHook(["rise again"], { title: "quiet harbor" });
    expect(absent.title.hitCount).toBe(0);
    expect(absent.title.firstHit).toBeNull();
    expect(absent.shapes.map((s) => s.id)).not.toContain(
      "title-in-some-occurrences",
    );
  });
});

describe("placement honesty", () => {
  it("unstated lengths keep totals and shares null", () => {
    const reading = describeHook(
      [
        { text: "rise", startBar: 9, bars: 4 },
        { text: "rise", startBar: 25 },
      ],
      { songBars: 48 },
    );
    expect(reading.placement.totals.bars).toEqual({
      known: 4, total: null, expandedKnown: 4, expandedTotal: null,
      complete: false, occurrencesStating: 1, occurrencesMissing: 1,
    });
    expect(reading.placement.byBar.firstStartShareOfSong).toBe(0.1667);
    expect(reading.placement.byBar.hookShareOfSong).toBeNull();
    expect(reading.placement.tempo.derivedFirstStartSeconds).toBeNull();
    expect(reading.placement.tempo.derivedHookSeconds).toBeNull();
  });

  it("time signature supplies beats per bar; stated seconds win", () => {
    const reading = describeHook(
      [{ text: "rise", startBeat: 32, startSeconds: 15 }],
      { bpm: 120, timeSignature: "4/4" },
    );
    expect(reading.placement.tempo.beatsPerBar).toBe(4);
    expect(reading.placement.tempo.derivedFirstStartSeconds).toEqual({
      value: 15, basis: "stated startSeconds",
    });
    expect(reading.assumptions.join(" ")).toContain("time signature");
    const fromBeats = describeHook(
      [{ text: "rise", startBeat: 32 }],
      { bpm: 120 },
    );
    expect(fromBeats.placement.tempo.derivedFirstStartSeconds?.value)
      .toBe(16);
  });

  it("out-of-order starts report the gap as stated", () => {
    const reading = describeHook([
      { text: "rise", startBar: 25 },
      { text: "rise", startBar: 9 },
    ]);
    expect(reading.placement.byBar.gaps).toEqual([
      { from: 0, to: 1, gap: -16 },
    ]);
    expect(reading.placement.byBar.firstStart).toBe(25);
  });

  it("unusable values are set aside and named", () => {
    const reading = describeHook(
      [{ text: "rise", startBar: 0, bars: -1, onsetsBeats: [0, -2] }],
      { bpm: -3, songBars: 0, phraseWordLengths: [99, 2] },
    );
    expect(reading.occurrences[0].startBar).toBeNull();
    expect(reading.occurrences[0].bars).toBeNull();
    expect(reading.occurrences[0].onsetsBeats).toEqual([0]);
    expect(reading.wording.searchedPhraseLengths).toEqual([2]);
    const assumptions = reading.assumptions.join(" ");
    expect(assumptions).toContain("startBar");
    expect(assumptions).toContain("bpm");
    expect(assumptions).toContain("99");
  });
});

describe("repeats, unread input, caps", () => {
  it("repeat counts expand on request, written counts stay subject", () => {
    const input: HookInput[] = [
      { text: "rise again", bars: 4, repeatCount: 2 },
      { text: "rise again", bars: 4 },
    ];
    const reading = describeHook(input, { title: "rise again" });
    expect(reading.occurrenceCount).toBe(2);
    expect(reading.expandedOccurrenceCount).toBe(3);
    expect(reading.wording.totalWords).toBe(4);
    expect(reading.wording.expandedWords).toBe(6);
    expect(reading.title.hitCount).toBe(2);
    expect(reading.title.expandedHitCount).toBe(3);
    expect(reading.placement.totals.bars).toMatchObject({
      total: 8, expandedTotal: 12,
    });
    const expanded = expandHookRepeats(input);
    expect(expanded.occurrences).toHaveLength(3);
    expect(expanded.occurrences[0].repeatCount).toBeUndefined();
    expect(expanded.description).toContain("expand to 3");
    const unusable = describeHook([
      { text: "rise", repeatCount: 0 },
    ]);
    expect(unusable.occurrences[0].repeatCount).toBe(1);
    expect(unusable.assumptions.join(" ")).toContain("repeatCount");
  });

  it("unread input is counted and named", () => {
    const reading = describeHook([7, "", {}, { label: "Hook" }, "rise"]);
    expect(reading.requestedOccurrences).toBe(5);
    expect(reading.occurrenceCount).toBe(1);
    expect(reading.unread.map((u) => u.index)).toEqual([0, 1, 2, 3]);
    expect(reading.unread[0].reason).toContain("bare number");
    expect(reading.occurrences[0].index).toBe(4);
  });

  it("empty input reads as empty", () => {
    const reading = describeHook([]);
    expect(reading.occurrenceCount).toBe(0);
    expect(reading.shapes).toEqual([]);
    expect(reading.wording.wordsPerOccurrence.mean).toBeNull();
    expect(reading.intensity.shape).toBe("none");
    expect(reading.label).toContain("No hook occurrences");
  });

  it("input past the caps is counted, not read", () => {
    const reading = describeHook(
      Array.from({ length: MAX_HOOK_OCCURRENCES + 1 }, () => "rise"),
    );
    expect(reading.requestedOccurrences).toBe(MAX_HOOK_OCCURRENCES + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.occurrenceCount).toBe(MAX_HOOK_OCCURRENCES);
    const long = describeHook([
      Array.from(
        { length: MAX_HOOK_WORDS_PER_OCCURRENCE + 1 }, () => "rise",
      ).join(" "),
    ]);
    expect(long.occurrences[0].statedWordCount)
      .toBe(MAX_HOOK_WORDS_PER_OCCURRENCE + 1);
    expect(long.occurrences[0].wordsTruncated).toBe(true);
    expect(long.assumptions.join(" ")).toContain("words");
  });

  it("intensity shapes read stated values only", () => {
    const arch = describeHook([
      { text: "a", intensity: 1 },
      { text: "b" },
      { text: "c", intensity: 5 },
      { text: "d", intensity: 2 },
    ]);
    expect(arch.intensity).toMatchObject({
      stated: 3, complete: false, shape: "arch", peakIndex: 2,
    });
    expect(arch.assumptions.join(" ")).toContain("some occurrences only");
    const valley = describeHook([
      { text: "a", intensity: 5 },
      { text: "b", intensity: 1 },
      { text: "c", intensity: 4 },
    ]);
    expect(valley.intensity.shape).toBe("valley");
    const flat = describeHook([
      { text: "a", intensity: 2 },
      { text: "b", intensity: 2 },
    ]);
    expect(flat.intensity.shape).toBe("static");
  });
});

describe("comparison", () => {
  it("same wording sequence under different placement", () => {
    const comparison = compareHooks(
      [{ text: "rise again rise again", startBar: 9 }],
      [{ text: "rise again rise again", startBar: 17 }],
      { title: "rise again" },
    );
    expect(comparison.sameWordingSequence).toBe(true);
    expect(comparison.titleHits).toEqual([2, 2]);
    expect(comparison.firstStartBars).toEqual({
      first: 9, second: 17, difference: 8,
    });
    expect(comparison.sharedRepeatedPhrases).toContain("rise again");
    expect(comparison.label).toContain("not graded");
  });

  it("varied first occurrences name the changed channels", () => {
    const comparison = compareHooks(
      [{ text: "rise again", notes: ["C4", "E4"], onsetsBeats: [0, 1] }],
      [{ text: "rise home", notes: ["D4", "F#4"], onsetsBeats: [0, 2] }],
    );
    expect(comparison.sameWordingSequence).toBe(false);
    expect(comparison.firstOccurrences?.wording.relation).toBe("variant");
    expect(comparison.firstOccurrences?.melody.relation).toBe("transposed");
    expect(comparison.firstOccurrences?.channelsChanged)
      .toEqual(["wording", "melody", "rhythm"]);
    expect(comparison.titleHits).toBeNull();
    expect(compareHooks([], ["rise"]).label).toContain("no hook");
  });
});

describe("descriptive contract", () => {
  it("no grading keys anywhere in the reading or comparison", () => {
    const forbidden = [
      "score", "rank", "grade", "severity", "error", "correct", "fix",
      "level",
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
    collectKeys(describeHook(HOOK, OPTIONS), keys);
    collectKeys(compareHooks(HOOK, ["rise"], OPTIONS), keys);
    collectKeys(expandHookRepeats(HOOK), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeHook(
      [{ label: "Hook", text: "rise", startBar: 0, notes: ["Eb"] }, 7],
      { bpm: -3, timeSignature: "waltz", phraseWordLengths: [99] },
    );
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      ...reading.occurrences.flatMap((o) =>
        o.unreadNotes.map((n) => n.reason),
      ),
      ...reading.shapes.map((s) => `${s.name} ${s.description}`),
      compareHooks(["rise"], ["fall"]).label,
      expandHookRepeats(["rise"]).description,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
