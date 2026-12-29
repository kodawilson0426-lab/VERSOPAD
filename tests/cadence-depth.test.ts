// Cadence depth analyzer tests (wave 19, lane 2).
// Fixtures are hand-computed: breath groups split at punctuation
// and line breaks (abbreviations, initials, decimals, and
// thousands commas do not split), contour steps and runs over
// known length sequences, pause kinds and relative weights,
// opening/closing ratios against surrounding medians, exact length
// periods and non-overlapping recurring patterns, per-label group
// profiles in first-appearance order, and tempo only from a
// supplied rate. The descriptive rule is asserted mechanically:
// no graded keys and no error language in the output.
import { describe, expect, it } from "vitest";
import {
  CADENCE_DEPTH_FEATURES,
  CADENCE_DEPTH_FEATURE_IDS,
  CADENCE_PAUSE_WEIGHTS,
  MAX_CADENCE_GROUPS,
  analyzeBreathGroups,
  analyzeCadenceDepth,
  analyzeCadenceGroups,
  analyzeDeliveryTempo,
  analyzeLengthContour,
  analyzeLengthPeriodicity,
  analyzeOpeningsAndCloses,
  analyzePauseArchitecture,
  getCadenceDepthFeature,
} from "../src/engine/cadenceDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

/** A line of exactly n one-syllable words. */
const words = (n: number): string => Array.from({ length: n }, () => "word").join(" ");
const linesOf = (lengths: readonly number[]): string[] => lengths.map(words);

describe("breath groups", () => {
  it("splits at commas and the full stop, with hand-counted lengths", () => {
    const result = analyzeBreathGroups(
      "we packed the letters, and the long winter coat, and left before the snow.",
    );
    expect(result.groupCount).toBe(3);
    expect(result.wordLengths).toEqual([4, 5, 5]);
    // Spelling estimates: we1 packed1 the1 letters2 = 5, then 6 + 6.
    expect(result.syllableLengths).toEqual([5, 6, 6]);
    expect(result.wordCount).toBe(14);
    expect(result.syllableEstimate).toBe(17);
    expect(result.groups.map((g) => g.boundaryKind)).toEqual([
      "comma",
      "comma",
      "period",
    ]);
    expect(result.groups.map((g) => g.pauseWeightAfter)).toEqual([1, 1, 3]);
    expect(result.groups[0]).toMatchObject({
      text: "we packed the letters",
      openingWord: "we",
      closingWord: "letters",
      lengthBand: "short",
      lineBreakAfter: false,
    });
    expect(result.groups[2].lineBreakAfter).toBe(true);
    expect(result.wordLengthStats).toMatchObject({
      count: 3,
      total: 14,
      mean: 4.6667,
      median: 5,
      min: 4,
      max: 5,
      standardDeviation: 0.4714,
      coefficientOfVariation: 0.101,
    });
    expect(result.bands.find((b) => b.band === "short")).toMatchObject({
      groupCount: 3,
      share: 1,
      wordCount: 14,
    });
    expect(result.longestGroupIndexes).toEqual([1, 2]);
    expect(result.shortestGroupIndexes).toEqual([0]);
    expect(result.groupsPerWrittenLine).toBe(3);
    expect(result.notes.join("\n")).toMatch(/not a measured breath/);
  });

  it("does not split at abbreviations, initials, decimals, or thousands commas", () => {
    const result = analyzeBreathGroups([
      "Dr. Hart paid 1,000 coins at 3.5 percent, then left.",
      "J. R. Hart left.",
    ]);
    expect(result.wordLengths).toEqual([8, 2, 4]);
    expect(result.groups.map((g) => g.boundaryKind)).toEqual([
      "comma",
      "period",
      "period",
    ]);
    // Number tokens count one estimated syllable each:
    // dr1 hart1 paid1 1000:1 coins1 at1 3.5:1 percent2 = 9.
    expect(result.groups[0].syllableEstimate).toBe(9);
  });

  it("reads line and stanza breaks as boundaries with their weights", () => {
    const result = analyzeBreathGroups([
      "first line here",
      "second line",
      "",
      "third stanza opens,",
      "and closes now.",
    ]);
    expect(result.writtenLineCount).toBe(4);
    expect(result.stanzaCount).toBe(2);
    expect(result.wordLengths).toEqual([3, 2, 3, 3]);
    expect(result.groups.map((g) => g.boundaryKind)).toEqual([
      "line-break",
      "stanza-break",
      "comma",
      "period",
    ]);
    // The comma group also ends its line: heavier weight wins.
    expect(result.groups.map((g) => g.pauseWeightAfter)).toEqual([2, 4, 2, 3]);
    expect(result.groups.map((g) => g.stanzaIndex)).toEqual([0, 0, 1, 1]);
    expect(result.groups[1].stanzaBreakAfter).toBe(true);
    expect(result.groups[2].lineBreakAfter).toBe(true);
    expect(result.groups[2].stanzaBreakAfter).toBe(false);
  });

  it("keeps a supplied stanza index as supplied", () => {
    const result = analyzeBreathGroups({
      lines: [
        { text: "one two", stanzaIndex: 5 },
        { text: "three four", stanzaIndex: 5 },
        { text: "five six", stanzaIndex: 9 },
      ],
    });
    expect(result.groups.map((g) => g.stanzaIndex)).toEqual([5, 5, 9]);
    expect(result.stanzaCount).toBe(2);
    expect(result.groups[1].boundaryKind).toBe("stanza-break");
  });

  it("bands lengths at the stated ceilings and honours supplied ceilings", () => {
    const text = linesOf([2, 5, 10, 16, 17]);
    const standard = analyzeBreathGroups(text);
    expect(standard.groups.map((g) => g.lengthBand)).toEqual([
      "fragment",
      "short",
      "medium",
      "long",
      "extended",
    ]);
    const custom = analyzeBreathGroups({
      lines: text,
      fragmentMaxWords: 1,
      shortGroupMaxWords: 3,
      mediumGroupMaxWords: 6,
      longGroupMaxWords: 9,
    });
    expect(custom.groups.map((g) => g.lengthBand)).toEqual([
      "short",
      "medium",
      "extended",
      "extended",
      "extended",
    ]);
    expect(custom.bandCeilings).toEqual({
      fragment: 1,
      short: 3,
      medium: 6,
      long: 9,
    });
  });

  it("sets aside non-rising ceilings and reads the defaults instead", () => {
    const result = analyzeBreathGroups({
      lines: [words(4)],
      fragmentMaxWords: 6,
      shortGroupMaxWords: 3,
    });
    expect(result.bandCeilings).toEqual({
      fragment: 2,
      short: 5,
      medium: 10,
      long: 16,
    });
    expect(result.groups[0].lengthBand).toBe("short");
    expect(result.notes.join("\n")).toMatch(/set aside/);
  });

  it("counts groups past the cap instead of dropping them silently", () => {
    const result = analyzeBreathGroups(
      Array.from({ length: MAX_CADENCE_GROUPS + 1 }, () => "word"),
    );
    expect(result.groupCount).toBe(MAX_CADENCE_GROUPS);
    expect(result.omittedGroupCount).toBe(1);
    expect(result.notes.join("\n")).toMatch(/counted here and left out/);
  });
});

describe("length contour", () => {
  it("reads steps, runs, peaks, and thirds over a known sequence", () => {
    const result = analyzeLengthContour(linesOf([2, 4, 6, 4, 2, 2, 2, 5]));
    const contour = result.groups;
    expect(contour.lengths).toEqual([2, 4, 6, 4, 2, 2, 2, 5]);
    expect(contour.letterSignature).toBe("UUDDLLU");
    expect(contour.signature).toBe("↑ ↑ ↓ ↓ → → ↑");
    expect(contour.risingStepCount).toBe(3);
    expect(contour.fallingStepCount).toBe(2);
    expect(contour.levelStepCount).toBe(2);
    expect(contour.steps[0]).toMatchObject({
      fromIndex: 0,
      toIndex: 1,
      delta: 2,
      ratio: 2,
      direction: "rising",
      magnitude: "small",
    });
    expect(contour.runs).toEqual([
      { kind: "lengthening", startIndex: 0, endIndex: 2, unitCount: 3, lengths: [2, 4, 6] },
      { kind: "shortening", startIndex: 2, endIndex: 4, unitCount: 3, lengths: [6, 4, 2] },
      { kind: "level", startIndex: 4, endIndex: 6, unitCount: 3, lengths: [2, 2, 2] },
    ]);
    expect(contour.peakIndexes).toEqual([2]);
    expect(contour.valleyIndexes).toEqual([]);
    // Thirds of 8: [2,4]=3, [6,4,2]=4, [2,2,5]=3.
    expect(contour.thirds.means).toEqual([3, 4, 3]);
    expect(contour.thirds.unitCounts).toEqual([2, 3, 3]);
    expect(contour.thirds.shape).toBe("arched");
    expect(contour.firstLength).toBe(2);
    expect(contour.lastLength).toBe(5);
    expect(contour.netChange).toBe(3);
    expect(contour.largestRise).toMatchObject({ fromIndex: 6, delta: 3 });
    expect(contour.largestFall).toMatchObject({ fromIndex: 2, delta: -2 });
    // One group per line here, so the line contour matches.
    expect(result.lines.letterSignature).toBe("UUDDLLU");
    expect(result.notes.join("\n")).toMatch(/never loudness/);
  });

  it("reads alternation, valleys, and step magnitudes", () => {
    const alternating = analyzeLengthContour(linesOf([2, 5, 2, 5, 2]));
    expect(alternating.groups.letterSignature).toBe("UDUD");
    expect(alternating.groups.runs).toContainEqual({
      kind: "alternating",
      startIndex: 0,
      endIndex: 4,
      unitCount: 5,
      lengths: [2, 5, 2, 5, 2],
    });
    expect(alternating.groups.peakIndexes).toEqual([1, 3]);
    expect(alternating.groups.valleyIndexes).toEqual([2]);

    const magnitudes = analyzeLengthContour(linesOf([1, 3, 7, 14, 14]));
    expect(magnitudes.groups.steps.map((s) => s.magnitude)).toEqual([
      "small",
      "marked",
      "wide",
      "level",
    ]);
  });

  it("names thirds shapes and stays empty under two units", () => {
    expect(
      analyzeLengthContour(linesOf([1, 2, 3, 4, 5, 6])).groups.thirds.shape,
    ).toBe("rising");
    expect(
      analyzeLengthContour(linesOf([6, 5, 4, 3, 2, 1])).groups.thirds.shape,
    ).toBe("falling");
    expect(
      analyzeLengthContour(linesOf([5, 5, 1, 1, 5, 5])).groups.thirds.shape,
    ).toBe("valleyed");
    expect(
      analyzeLengthContour(linesOf([4, 4, 4, 4, 4, 4])).groups.thirds.shape,
    ).toBe("level");

    const single = analyzeLengthContour("one group only");
    expect(single.groups.steps).toEqual([]);
    expect(single.groups.signature).toBe("");
    expect(single.groups.netChange).toBeNull();
    expect(single.groups.thirds.shape).toBe("too-few-units");
    expect(single.notes.join("\n")).toMatch(/at least two breath groups/);
  });
});

describe("pause architecture", () => {
  it("classifies and weights every marked pause in sequence", () => {
    const result = analyzePauseArchitecture(
      "wait — listen: the house is settling; the rain has stopped.",
    );
    expect(result.kindSequence).toEqual([
      "dash",
      "colon",
      "semicolon",
      "period",
    ]);
    expect(result.weightSequence).toEqual([2, 2, 2, 3]);
    expect(result.totalPauseWeight).toBe(9);
    expect(result.meanPauseWeight).toBe(2.25);
    expect(result.wordCount).toBe(10);
    expect(result.pausesPer100Words).toBe(40);
    expect(result.pauseWeightPer100Words).toBe(90);
    expect(result.lightPauseCount).toBe(0);
    expect(result.mediumPauseCount).toBe(3);
    expect(result.strongPauseCount).toBe(1);
    expect(result.punctuatedEndingCount).toBe(4);
    expect(result.internalPunctuatedCount).toBe(3);
    expect(result.kindsPresent).toEqual([
      "semicolon",
      "colon",
      "period",
      "dash",
    ]);
    expect(
      result.counts.find((c) => c.kind === "period"),
    ).toMatchObject({ count: 1, share: 0.25, weight: 3 });
    // Only the closing period is strong, so the whole piece is the
    // longest stretch without one; every group is punctuated, so
    // the longest unpunctuated stretch is one 4-word group.
    expect(result.longestStretchWithoutStrongPause).toMatchObject({
      startGroupIndex: 0,
      endGroupIndex: 3,
      groupCount: 4,
      wordCount: 10,
    });
    expect(result.longestStretchWithoutPunctuatedPause).toMatchObject({
      startGroupIndex: 2,
      endGroupIndex: 2,
      groupCount: 1,
      wordCount: 4,
    });
    expect(result.notes.join("\n")).toMatch(/not measured seconds/);
  });

  it("reads combined marks as one boundary of the strongest kind", () => {
    const result = analyzeBreathGroups("really?! yes... maybe, — no");
    expect(result.groups.map((g) => g.boundaryKind)).toEqual([
      "question",
      "ellipsis",
      "dash",
      "piece-end",
    ]);
    expect(result.groups.map((g) => g.boundaryMark)).toEqual([
      "?!",
      "...",
      ", —",
      "",
    ]);
    expect(result.groups.map((g) => g.pauseWeightAfter)).toEqual([3, 3, 2, 0]);
  });

  it("describes an unmarked sweep as one piece-end group", () => {
    const result = analyzePauseArchitecture("one long unmarked sweep of words");
    expect(result.groupCount).toBe(1);
    expect(result.kindSequence).toEqual(["piece-end"]);
    expect(result.totalPauseWeight).toBe(0);
    expect(result.pausesPer100Words).toBe(0);
    expect(result.notes.join("\n")).toMatch(/one unmarked sweep/);
    expect(CADENCE_PAUSE_WEIGHTS["stanza-break"]).toBe(4);
    expect(CADENCE_PAUSE_WEIGHTS.comma).toBe(1);
  });
});

describe("openings and closes", () => {
  it("reads a short close and a long opening against surrounding medians", () => {
    const result = analyzeOpeningsAndCloses([
      "we walked the long road home through rain,",
      "past the fields and the river,",
      "home.",
    ]);
    // Groups 8, 6, 1. Opening 8 / median(6,1)=3.5; close 1 / median(8,6)=7.
    expect(result.piece).toMatchObject({
      scopeKind: "piece",
      groupCount: 3,
      wordCount: 15,
      openingWord: "we",
      openingWords: 8,
      openingRatio: 2.2857,
      openingShape: "long-opening",
      closingWord: "home",
      closingWords: 1,
      closingWordSyllableEstimate: 1,
      closingRatio: 0.1429,
      closeShape: "short-close",
      terminalKind: "period",
      terminalMark: ".",
    });
    expect(result.stanzas).toHaveLength(1);
    expect(result.shortCloseCount).toBeGreaterThanOrEqual(1);
    expect(result.notes.join("\n")).toMatch(/shapes with traditions behind both/);
  });

  it("reads a long close and a level close", () => {
    const long = analyzeOpeningsAndCloses([
      "wait,",
      "listen,",
      "and after all the roads and weather we came home.",
    ]);
    // Groups 1, 1, 10: close 10 / median(1,1)=1.
    expect(long.piece.closeShape).toBe("long-close");
    expect(long.piece.closingRatio).toBe(10);

    const level = analyzeOpeningsAndCloses(linesOf([4, 5, 4]));
    expect(level.piece.closeShape).toBe("level-close");
    expect(level.piece.closingRatio).toBe(0.8889);
    expect(level.piece.terminalKind).toBe("piece-end");
  });

  it("reads stanza, section, and voice closes and closing-word returns", () => {
    const result = analyzeOpeningsAndCloses({
      lines: [
        { text: "we walked far, and came home.", section: "Verse", voice: "lead" },
        "",
        { text: "we sang loud, and came home.", section: "Hook", voice: "lead" },
      ],
    });
    expect(result.stanzas.map((s) => s.label)).toEqual([0, 1]);
    expect(result.sections.map((s) => s.label)).toEqual(["Verse", "Hook"]);
    expect(result.voices.map((s) => s.label)).toEqual(["lead"]);
    expect(result.voices[0].groupCount).toBe(4);
    expect(result.closingWordReturns).toEqual([
      {
        word: "home",
        scopes: [
          "stanza 1",
          "stanza 2",
          'section "Verse"',
          'section "Hook"',
          'voice "lead"',
        ],
        count: 5,
      },
    ]);
    expect(result.notes.join("\n")).toMatch(/last group carrying that label/);
  });

  it("describes single-group and empty scopes without a ratio", () => {
    const single = analyzeOpeningsAndCloses("just this");
    expect(single.piece).toMatchObject({
      groupCount: 1,
      openingShape: "single-group",
      closeShape: "single-group",
      openingRatio: null,
      closingRatio: null,
      closingWord: "this",
    });
    const empty = analyzeOpeningsAndCloses(["", "   "]);
    expect(empty.piece).toMatchObject({
      groupCount: 0,
      openingShape: "no-groups",
      closeShape: "no-groups",
      closingWord: null,
      terminalKind: null,
    });
    expect(empty.stanzas).toEqual([]);
    expect(empty.closingWordReturns).toEqual([]);
  });
});

describe("length periodicity", () => {
  it("finds an exact cycle, recurring patterns, and tied modal lengths", () => {
    const result = analyzeLengthPeriodicity(linesOf([5, 7, 5, 7, 5, 7]));
    expect(result.wordPeriod).toEqual({
      period: 2,
      cycle: [5, 7],
      cyclesRun: 3,
    });
    expect(result.recurringPatterns).toEqual([
      { lengths: [5, 7], occurrenceCount: 3, startIndexes: [0, 2, 4] },
      { lengths: [7, 5], occurrenceCount: 2, startIndexes: [1, 3] },
    ]);
    expect(result.recurringPatternCount).toBe(2);
    expect(result.modalLengths).toEqual([5, 7]);
    expect(result.modalLength).toBe(5);
    expect(result.modalLengthCount).toBe(3);
    expect(result.modalShare).toBe(0.5);
    expect(result.equalMemberRuns).toEqual([]);
  });

  it("reads equal members and refuses a near-cycle as an exact period", () => {
    const equal = analyzeLengthPeriodicity(linesOf([4, 4, 4, 2]));
    expect(equal.wordPeriod.period).toBeNull();
    expect(equal.equalMemberRuns).toEqual([
      { kind: "level", startIndex: 0, endIndex: 2, unitCount: 3, lengths: [4, 4, 4] },
    ]);
    expect(equal.modalLength).toBe(4);
    expect(equal.modalShare).toBe(0.75);

    const near = analyzeLengthPeriodicity(linesOf([5, 7, 5, 7, 5, 8]));
    expect(near.wordPeriod).toEqual({ period: null, cycle: [], cyclesRun: null });
    expect(near.notes.join("\n")).toMatch(/near-cycle/);

    // One and a half cycles is not yet a repeating cycle.
    expect(analyzeLengthPeriodicity(linesOf([5, 7, 5])).wordPeriod.period).toBeNull();
    // A partial final cycle still counts once two cycles have run.
    expect(analyzeLengthPeriodicity(linesOf([5, 7, 5, 7, 5])).wordPeriod).toEqual({
      period: 2,
      cycle: [5, 7],
      cyclesRun: 2.5,
    });
  });
});

describe("group comparison", () => {
  it("profiles voices and sections in first-appearance order", () => {
    const result = analyzeCadenceGroups({
      lines: [
        { text: "one two three, four five.", voice: "lead", section: "Verse" },
        { text: "six.", voice: "backing", section: "Verse" },
        { text: "seven eight, nine ten eleven twelve.", voice: "lead", section: "Hook" },
      ],
    });
    expect(result.voices.map((v) => v.label)).toEqual(["lead", "backing"]);
    // Lead groups: 3, 2, 2, 4.
    expect(result.voices[0]).toMatchObject({
      scopeKind: "voice",
      lineCount: 2,
      groupCount: 4,
      wordCount: 11,
      meanGroupWords: 2.75,
      medianGroupWords: 2.5,
    });
    expect(result.voices[1]).toMatchObject({
      lineCount: 1,
      groupCount: 1,
      wordCount: 1,
      closeShape: "single-group",
      terminalKind: "period",
    });
    expect(result.sections.map((s) => s.label)).toEqual(["Verse", "Hook"]);
    expect(result.sections[0]).toMatchObject({ groupCount: 3, wordCount: 6 });
    expect(result.sections[1]).toMatchObject({ groupCount: 2, wordCount: 6 });
    expect(result.stanzas).toHaveLength(1);
    expect(result.notes.join("\n")).toMatch(/first appearance, not size/);
  });

  it("keeps unlabelled lines in their own bucket", () => {
    const result = analyzeCadenceGroups({
      lines: [{ text: "labelled line here", voice: "lead" }, "plain line here"],
    });
    expect(result.voices.map((v) => v.label)).toEqual(["lead", null]);
    expect(result.voices[1].groupCount).toBe(1);
  });
});

describe("delivery tempo", () => {
  const text = "the night is dark, the road is long.";

  it("times a steady reading from a supplied syllable rate and timed pauses", () => {
    const result = analyzeDeliveryTempo({
      lines: [text],
      syllablesPerMinute: 240,
      pauseSecondsPerWeight: 0.25,
    });
    // 8 estimated syllables; pause weight comma 1 + period 3 = 4.
    expect(result).toMatchObject({
      rateKind: "syllables-per-minute",
      ratePerMinute: 240,
      wordCount: 8,
      syllableEstimate: 8,
      totalPauseWeight: 4,
      speakingSeconds: 2,
      pauseSeconds: 1,
      totalSeconds: 3,
      totalIncludesPauses: true,
    });
    expect(result.groupSpeakingSeconds).toEqual([1, 1]);
  });

  it("leaves pauses untimed without a seconds-per-weight figure", () => {
    const result = analyzeDeliveryTempo({
      lines: [text],
      wordsPerMinute: 120,
    });
    expect(result.rateKind).toBe("words-per-minute");
    expect(result.speakingSeconds).toBe(4);
    expect(result.pauseSeconds).toBeNull();
    expect(result.totalSeconds).toBe(4);
    expect(result.totalIncludesPauses).toBe(false);
    expect(result.notes.join("\n")).toMatch(/pauses untimed|Pause seconds are untimed/);
  });

  it("reads no duration without a rate, and sets unusable rates aside", () => {
    const noRate = analyzeDeliveryTempo(text);
    expect(noRate.rateKind).toBeNull();
    expect(noRate.speakingSeconds).toBeNull();
    expect(noRate.totalSeconds).toBeNull();
    expect(noRate.groupSpeakingSeconds).toEqual([]);
    expect(noRate.notes.join("\n")).toMatch(/never assumed/);

    const unusable = analyzeDeliveryTempo({
      lines: [text],
      syllablesPerMinute: 0,
      wordsPerMinute: 5000,
    });
    expect(unusable.ratePerMinute).toBeNull();
    expect(unusable.totalSeconds).toBeNull();
    expect(unusable.notes.join("\n")).toMatch(/set aside/);
  });

  it("prefers the syllable rate and reads a target back as an implied rate", () => {
    const both = analyzeDeliveryTempo({
      lines: [text],
      syllablesPerMinute: 240,
      wordsPerMinute: 120,
    });
    expect(both.rateKind).toBe("syllables-per-minute");
    expect(both.notes.join("\n")).toMatch(/syllable rate was read/);

    const target = analyzeDeliveryTempo({
      lines: [text],
      pauseSecondsPerWeight: 0.25,
      targetSeconds: 4,
    });
    // 8 syllables in 4s − 1s of timed pauses = 160 a minute.
    expect(target.targetSeconds).toBe(4);
    expect(target.impliedRateKind).toBe("syllables-per-minute");
    expect(target.impliedRatePerMinute).toBe(160);

    const squeezed = analyzeDeliveryTempo({
      lines: [text],
      pauseSecondsPerWeight: 0.25,
      targetSeconds: 0.5,
    });
    expect(squeezed.impliedRatePerMinute).toBeNull();
    expect(squeezed.notes.join("\n")).toMatch(/leaves no speaking time/);
  });
});

describe("combined analysis and catalog", () => {
  it("reads all seven views over one parse, from text, lines, or an object", () => {
    const block = "we packed the letters, and left.\n\nhome again, home.";
    const fromText = analyzeCadenceDepth(block);
    const fromLines = analyzeCadenceDepth(block.split("\n"));
    const fromObject = analyzeCadenceDepth({ lines: block.split("\n") });
    expect(fromText.version).toBe("cadence-depth-1");
    expect(fromText.breathGroups.wordLengths).toEqual([4, 2, 2, 1]);
    expect(fromLines.breathGroups.wordLengths).toEqual(
      fromText.breathGroups.wordLengths,
    );
    expect(fromObject.breathGroups.wordLengths).toEqual(
      fromText.breathGroups.wordLengths,
    );
    expect(fromText.summary.join("\n")).toMatch(/4 breath groups/);
    expect(fromText.summary.join("\n")).toMatch(/lands on "home"/);
    expect(fromText.assumptions.length).toBeGreaterThanOrEqual(5);
    expect(fromText.notes.length).toBeGreaterThan(0);
  });

  it("describes an empty piece without inventing a shape", () => {
    const result = analyzeCadenceDepth("");
    expect(result.breathGroups.groupCount).toBe(0);
    expect(result.breathGroups.wordLengthStats.mean).toBeNull();
    expect(result.contour.groups.lengths).toEqual([]);
    expect(result.pauses.longestStretchWithoutStrongPause).toBeNull();
    expect(result.periodicity.modalLength).toBeNull();
    expect(result.tempo.totalSeconds).toBeNull();
    expect(result.summary.join("\n")).toMatch(/No written lines yet/);
  });

  it("catalogues six features with tradition, limits, and provenance", () => {
    expect(CADENCE_DEPTH_FEATURE_IDS).toEqual([
      "breath-groups",
      "length-contour",
      "pause-architecture",
      "openings-and-closes",
      "length-periodicity",
      "delivery-tempo",
    ]);
    for (const feature of CADENCE_DEPTH_FEATURES) {
      expect(feature.tradition.trim().length).toBeGreaterThan(0);
      expect(feature.definition.trim().length).toBeGreaterThan(0);
      expect(feature.detection.trim().length).toBeGreaterThan(0);
      expect(feature.limits.trim().length).toBeGreaterThan(0);
      expect(feature.example.trim().length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(feature.provenance.version).toBe("cadence-depth-1");
      expect(getCadenceDepthFeature(feature.id)).toBe(feature);
    }
    expect(getCadenceDepthFeature("not-a-feature")).toBeNull();
  });

  it("carries no graded keys and no error language anywhere", () => {
    const analysis = analyzeCadenceDepth({
      lines: [
        { text: "we walked far, and came home.", section: "Verse", voice: "lead" },
        "",
        { text: "wait — listen: the rain has stopped.", section: "Hook", voice: "backing" },
      ],
      syllablesPerMinute: 240,
      pauseSecondsPerWeight: 0.25,
    });
    const keys = new Set<string>();
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          keys.add(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys.has(forbidden)).toBe(false);
    }
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...CADENCE_DEPTH_FEATURES.flatMap((f) => [
        f.name,
        f.tradition,
        f.definition,
        f.detection,
        f.limits,
        f.example,
      ]),
    ];
    for (const line of copy) {
      expect(errorLanguageIn(line)).toBeNull();
    }
  });
});
