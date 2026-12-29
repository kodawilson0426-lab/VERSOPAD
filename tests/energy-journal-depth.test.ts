/*
 * Wave 23 lane 4 tests: energy journal depth (energyJournalDepth.ts).
 * Anchors: energy exists only where the writer tagged it (field or
 * `energy:` tag), entry text is never read, energy words are never
 * converted to numbers, the 1–5 distribution is described in the
 * writer's own scale with sample sizes, clock bands say only when
 * entries were written, untagged entries say nothing either way,
 * and private entries count by existence with their marks unread
 * and every exclusion stated.
 */
import { describe, expect, it } from "vitest";
import {
  ENERGY_DAYPARTS,
  ENERGY_JOURNAL_DISCLAIMER,
  ENERGY_JOURNAL_PROMPTS,
  ENERGY_RATING_BANDS,
  energyDaypartForHour,
  energyJournalChart,
  energyJournalDepth,
  energyJournalPromptForDate,
  energyJournalSparkline,
  energyJournalText,
  energyLocalHour,
  energyRatingBandFor,
  extractEnergyMark,
  summarizeEnergyRatings,
  type EnergyJournalEntry,
} from "../src/journal/energyJournalDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
/** Local wall-clock time in New York winter (EST, UTC−5). */
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<EnergyJournalEntry> = {},
): EnergyJournalEntry => ({
  id: `energy-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: EnergyJournalEntry[], options = {}) =>
  energyJournalDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Nine energy-tagged entries (seven rated 2,4,3,5,3,4,4 and two
 * word-tagged "steady"), one mood-only entry, one untagged entry
 * whose body is full of feeling words that must not be read.
 */
const mainFixture = (): EnergyJournalEntry[] => [
  entry("2026-11-10", 8, { energy: 2, mood: "calm", methodId: "morning-pages" }),
  entry("2026-11-10", 20, { energy: 4, mood: "focused" }),
  entry("2026-11-12", 9, { energy: "steady", mood: "calm" }),
  entry("2026-11-15", 7, { energy: 3 }),
  entry("2026-11-20", 22, { energy: 5, mood: "bright" }),
  entry("2026-11-25", 13, { energy: 3, mood: "calm" }),
  entry("2026-12-01", 8, { tags: ["energy:steady"] }),
  entry("2026-12-05", 19, { energy: 4 }),
  entry("2026-12-08", 10, { mood: "calm" }),
  entry("2026-12-09", 8, { energy: 4, mood: "focused", methodId: "morning-pages" }),
  entry("2026-12-09", 21, {
    title: "Exhausted and wired",
    bodyText: "so tired, no energy at all, then suddenly buzzing with energy",
  }),
];

const BANNED_OBSERVATION_COPY =
  /\bbetter\b|\bworse\b|\bhealthier\b|\bshould\b|recommend|improve|boost|drain|sleep more|target mark is/i;

// ---------------------------------------------------------------------------
// the input contract
// ---------------------------------------------------------------------------

describe("extractEnergyMark", () => {
  it("reads the field, the tag, and co-tags; never the text", () => {
    const fromField = extractEnergyMark(
      entry("2026-12-01", 9, { energy: "Wired Up", mood: ["Calm"], methodId: "Pages" }),
    );
    expect(fromField.label).toBe("wired-up");
    expect(fromField.rating).toBeNull();
    expect(fromField.moods).toEqual(["calm"]);
    expect(fromField.methodId).toBe("pages");

    const fromTags = extractEnergyMark(
      entry("2026-12-01", 9, { tags: ["#energy:4", "mood:focused", "method:evening-review"] }),
    );
    expect(fromTags.rating).toBe(4);
    expect(fromTags.label).toBeNull();
    expect(fromTags.moods).toEqual(["focused"]);
    expect(fromTags.methodId).toBe("evening-review");

    const textOnly = extractEnergyMark(
      entry("2026-12-01", 9, { bodyText: "energy:5 mood:calm, feeling so energetic" }),
    );
    expect(textOnly.label).toBeNull();
    expect(textOnly.rating).toBeNull();
    expect(textOnly.moods).toEqual([]);
  });

  it("first mark wins; extras and unreadable marks are stated, not dropped", () => {
    const mark = extractEnergyMark(
      entry("2026-12-01", 9, { energy: 3, tags: ["energy:5", "energy:9", "mood:"] }),
    );
    expect(mark.rating).toBe(3);
    expect(mark.extraEnergyTags).toEqual(["energy:5"]);
    expect(mark.invalidEnergyTags).toEqual(["energy:9"]);
  });

  it("private entries return empty even when marks are passed", () => {
    const mark = extractEnergyMark(
      entry("2026-12-01", 9, {
        private: true,
        energy: 5,
        mood: "secret-mood",
        tags: ["energy:wired", "method:hidden"],
      }),
    );
    expect(mark).toEqual({
      label: null,
      rating: null,
      moods: [],
      methodId: null,
      withheldPrivate: true,
      invalidEnergyTags: [],
      extraEnergyTags: [],
    });
  });
});

// ---------------------------------------------------------------------------
// scale helpers
// ---------------------------------------------------------------------------

describe("energy scale helpers", () => {
  it("bands are numeric and cover 1–5 exactly once", () => {
    expect(ENERGY_RATING_BANDS.map((b) => b.label)).toEqual([
      "1 to under 2",
      "2 to under 3",
      "3 to under 4",
      "4 to under 5",
      "5",
    ]);
    expect(energyRatingBandFor(1)?.id).toBe("1-to-under-2");
    expect(energyRatingBandFor(2.5)?.id).toBe("2-to-under-3");
    expect(energyRatingBandFor(4.999)?.id).toBe("4-to-under-5");
    expect(energyRatingBandFor(5)?.id).toBe("5");
    expect(energyRatingBandFor(0.5)).toBeNull();
    expect(energyRatingBandFor(5.5)).toBeNull();
    expect(energyRatingBandFor(Number.NaN)).toBeNull();
  });

  it("dayparts partition the clock and reject non-hours", () => {
    expect(ENERGY_DAYPARTS.map((b) => [b.fromHour, b.toHour])).toEqual([
      [0, 5],
      [6, 11],
      [12, 17],
      [18, 23],
    ]);
    expect(energyDaypartForHour(0)).toBe("overnight");
    expect(energyDaypartForHour(5)).toBe("overnight");
    expect(energyDaypartForHour(6)).toBe("morning");
    expect(energyDaypartForHour(12)).toBe("afternoon");
    expect(energyDaypartForHour(18)).toBe("evening");
    expect(energyDaypartForHour(23)).toBe("evening");
    expect(energyDaypartForHour(24)).toBeNull();
    expect(energyDaypartForHour(-1)).toBeNull();
    expect(energyDaypartForHour(7.5)).toBeNull();
  });

  it("local hour respects the zone and DST", () => {
    // 2026-07-15 12:00 UTC is 08:00 EDT; 2026-12-15 12:00 UTC is 07:00 EST.
    expect(energyLocalHour(Date.UTC(2026, 6, 15, 12), TZ)).toBe(8);
    expect(energyLocalHour(Date.UTC(2026, 11, 15, 12), TZ)).toBe(7);
    expect(energyLocalHour(Date.UTC(2026, 11, 15, 12), "UTC")).toBe(12);
    expect(energyLocalHour(Number.NaN, TZ)).toBeNull();
    expect(energyLocalHour(9e15, TZ)).toBeNull();
  });

  it("summarizeEnergyRatings describes the distribution, ignoring off-scale values", () => {
    expect(summarizeEnergyRatings([])).toBeNull();
    expect(summarizeEnergyRatings([0, 6, Number.NaN])).toBeNull();
    const stats = summarizeEnergyRatings([2, 4, 3, 5, 3, 4, 4, 99]);
    expect(stats).toEqual({
      count: 7,
      mean: 3.57,
      median: 4,
      q1: 3,
      q3: 4,
      interquartileRange: 1,
      min: 2,
      max: 5,
      range: 3,
      mode: 4,
      modeCount: 3,
      distinctValues: 4,
      stdDev: 0.9,
    });
    const single = summarizeEnergyRatings([2.5]);
    expect(single?.median).toBe(2.5);
    expect(single?.stdDev).toBe(0);
    expect(single?.range).toBe(0);
    // Mode tie breaks to the smallest mark.
    expect(summarizeEnergyRatings([5, 5, 1, 1])?.mode).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// the depth view over the main fixture
// ---------------------------------------------------------------------------

describe("energyJournalDepth", () => {
  it("counts tagged, untagged, and mood-only entries with coverage shares", () => {
    const depth = depthOf(mainFixture());
    expect(depth.disclaimer).toBe(ENERGY_JOURNAL_DISCLAIMER);
    expect(depth.entriesInRange).toBe(11);
    expect(depth.countedEntries).toBe(11);
    expect(depth.energyTaggedEntries).toBe(9);
    expect(depth.ratingTaggedEntries).toBe(7);
    expect(depth.labelTaggedEntries).toBe(2);
    expect(depth.energyUntaggedEntries).toBe(2);
    expect(depth.moodOnlyEntries).toBe(1);
    expect(depth.taggedShare).toBe(0.8182);
    expect(depth.countedDays).toBe(9);
    expect(depth.taggedDays).toBe(8);
    expect(depth.taggedDayShare).toBe(0.8889);
    expect(depth.firstTaggedDay).toBe("2026-11-10");
    expect(depth.lastTaggedDay).toBe("2026-12-09");
    expect(depth.spanDays).toBe(29);
    expect(depth.from).toBe("2026-11-10");
    expect(depth.to).toBe("2026-12-09");
  });

  it("is order-independent and deterministic", () => {
    const forward = depthOf(mainFixture());
    const reversed = depthOf(mainFixture().reverse());
    expect(reversed).toEqual(forward);
  });

  it("describes the rating distribution, exact values, bands, and extremes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.ratingStats?.count).toBe(7);
    expect(depth.ratingStats?.mean).toBe(3.57);
    expect(depth.ratingStats?.median).toBe(4);
    expect(depth.ratingValues).toEqual([
      { rating: 2, count: 1, share: 0.1429 },
      { rating: 3, count: 2, share: 0.2857 },
      { rating: 4, count: 3, share: 0.4286 },
      { rating: 5, count: 1, share: 0.1429 },
    ]);
    expect(depth.ratingBands.map((b) => b.count)).toEqual([0, 1, 2, 3, 1]);
    expect(depth.lowestMark).toEqual({
      rating: 2,
      count: 1,
      firstDate: "2026-11-10",
      lastDate: "2026-11-10",
    });
    expect(depth.highestMark).toEqual({
      rating: 5,
      count: 1,
      firstDate: "2026-11-20",
      lastDate: "2026-11-20",
    });
  });

  it("traces energy words without converting them to numbers", () => {
    const depth = depthOf(mainFixture());
    expect(depth.vocabularySize).toBe(1);
    expect(depth.truncatedWords).toBe(0);
    expect(depth.wordTraces).toEqual([
      {
        label: "steady",
        count: 2,
        share: 1,
        days: 2,
        firstSeen: "2026-11-12",
        lastSeen: "2026-12-01",
        longestRunEntries: 2,
        longestRunStart: "2026-11-12",
        longestRunEnd: "2026-12-01",
        returns: 0,
        longestAbsenceDays: 19,
        moods: [{ label: "calm", count: 1, share: 0.5 }],
      },
    ]);
  });

  it("summarizes days and within-day ranges", () => {
    const depth = depthOf(mainFixture());
    expect(depth.days).toHaveLength(8);
    expect(depth.days[0]).toEqual({
      dateKey: "2026-11-10",
      taggedEntries: 2,
      ratingCount: 2,
      labelCount: 0,
      meanRating: 3,
      minRating: 2,
      maxRating: 4,
      ratingRange: 2,
      openingRating: 2,
      closingRating: 4,
      labels: [],
    });
    const wordDay = depth.days.find((d) => d.dateKey === "2026-11-12");
    expect(wordDay?.meanRating).toBeNull();
    expect(wordDay?.labels).toEqual([{ label: "steady", count: 1, share: 1 }]);
    expect(depth.withinDay).toEqual({
      multiRatedDays: 1,
      meanRange: 2,
      widestDay: { dateKey: "2026-11-10", minRating: 2, maxRating: 4, range: 2 },
      daysRangeAtLeast2: 1,
    });
  });

  it("describes successive steps in writing order", () => {
    const depth = depthOf(mainFixture());
    expect(depth.steps.steps).toBe(6);
    expect(depth.steps.rises).toBe(3);
    expect(depth.steps.falls).toBe(2);
    expect(depth.steps.flats).toBe(1);
    expect(depth.steps.meanAbsDelta).toBe(1.33);
    expect(depth.steps.sizeBands).toEqual({
      unchanged: 1,
      upTo1: 2,
      over1To2: 3,
      over2: 0,
    });
    // Largest step ties at 2 keep the earliest.
    expect(depth.steps.largestStep).toEqual({
      fromDate: "2026-11-10",
      toDate: "2026-11-10",
      fromRating: 2,
      toRating: 4,
      delta: 2,
      daysBetween: 0,
    });
  });

  it("lays marks out by local hour, daypart, and weekday", () => {
    const depth = depthOf(mainFixture());
    expect(depth.byHour).toHaveLength(24);
    expect(depth.byHour[8]).toEqual({
      hour: 8,
      label: "08:00",
      taggedEntries: 3,
      ratingCount: 2,
      labelCount: 1,
      meanRating: 3,
      share: 0.3333,
    });
    expect(depth.byHour[3].taggedEntries).toBe(0);
    expect(depth.byHour[3].meanRating).toBeNull();

    const parts = Object.fromEntries(depth.byDaypart.map((d) => [d.id, d]));
    expect(parts.overnight.taggedEntries).toBe(0);
    expect(parts.morning.taggedEntries).toBe(5);
    expect(parts.morning.meanRating).toBe(3);
    expect(parts.afternoon.taggedEntries).toBe(1);
    expect(parts.afternoon.meanRating).toBe(3);
    expect(parts.evening.taggedEntries).toBe(3);
    expect(parts.evening.meanRating).toBe(4.33);

    const weekdays = Object.fromEntries(depth.byWeekday.map((d) => [d.label, d]));
    expect(weekdays.Tuesday.taggedEntries).toBe(3); // 11-10 x2, 12-01
    expect(weekdays.Sunday.taggedEntries).toBe(1); // 11-15
    expect(weekdays.Wednesday.taggedEntries).toBe(2); // 11-25, 12-09
    expect(weekdays.Monday.taggedEntries).toBe(0);
  });

  it("builds months and recent windows against the window before", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months).toHaveLength(12);
    expect(depth.months[0].month).toBe("2026-01");
    expect(depth.months[11].month).toBe("2026-12");
    const november = depth.months.find((m) => m.month === "2026-11");
    expect(november).toEqual({
      month: "2026-11",
      taggedEntries: 6,
      ratingCount: 5,
      meanRating: 3.4,
    });
    const december = depth.months.find((m) => m.month === "2026-12");
    expect(december).toEqual({
      month: "2026-12",
      taggedEntries: 3,
      ratingCount: 2,
      meanRating: 4,
    });

    const [last7, last30] = depth.windows;
    expect(last7.taggedEntries).toBe(2);
    expect(last7.meanRating).toBe(4);
    expect(last7.previous.taggedEntries).toBe(1); // the 12-01 word mark
    expect(last7.previous.meanRating).toBeNull();
    expect(last7.meanDelta).toBeNull();
    expect(last30.taggedEntries).toBe(7);
    expect(last30.ratingCount).toBe(5);
    expect(last30.meanRating).toBe(3.8);
    expect(last30.previous.taggedEntries).toBe(2);
    expect(last30.previous.meanRating).toBe(3);
    expect(last30.meanDelta).toBe(0.8);
  });

  it("counts mood and method co-tags as co-occurrence only", () => {
    const depth = depthOf(mainFixture());
    expect(depth.moodAssociations).toEqual([
      {
        mood: "calm",
        ratedEntries: 2,
        meanRating: 2.5,
        minRating: 2,
        maxRating: 3,
        labelEntries: 1,
      },
      {
        mood: "focused",
        ratedEntries: 2,
        meanRating: 4,
        minRating: 4,
        maxRating: 4,
        labelEntries: 0,
      },
      {
        mood: "bright",
        ratedEntries: 1,
        meanRating: 5,
        minRating: 5,
        maxRating: 5,
        labelEntries: 0,
      },
    ]);
    expect(depth.methodAssociations).toEqual([
      {
        methodId: "morning-pages",
        taggedEntries: 2,
        ratingCount: 2,
        meanRating: 3,
        firstDay: "2026-11-10",
        lastDay: "2026-12-09",
      },
    ]);
  });

  it("observations are gated, sample-sized, and verdict-free", () => {
    const depth = depthOf(mainFixture());
    const joined = depth.observations.join("\n");
    expect(joined).toContain("9 energy-tagged entries across 8 days");
    expect(joined).toContain("untagged entries say nothing either way");
    expect(joined).toContain("average 3.57");
    expect(joined).toContain("The mark you have left most often is 4");
    // Only 2 word-tagged entries: no most-used-word pattern claim.
    expect(joined).not.toContain("Most-used energy word");
    // Previous-30 window has only 2 rated marks: no window comparison.
    expect(joined).not.toContain("In the last 30 days your rated marks average");
    expect(joined).not.toMatch(BANNED_OBSERVATION_COPY);
    expect(depth.label).toContain("entry text is never read");
    expect(depth.label).toContain("never turned into numbers");
  });
});

// ---------------------------------------------------------------------------
// word traces: runs and returns
// ---------------------------------------------------------------------------

describe("energy word traces", () => {
  it("counts runs, returns, and longest absences", () => {
    const depth = depthOf([
      entry("2026-11-01", 9, { energy: "steady" }),
      entry("2026-11-03", 9, { energy: "flat" }),
      entry("2026-11-20", 9, { energy: "steady" }),
      entry("2026-11-21", 9, { energy: "steady" }),
      entry("2026-12-09", 9, { energy: "wired" }),
    ]);
    const steady = depth.wordTraces.find((w) => w.label === "steady");
    expect(steady?.count).toBe(3);
    expect(steady?.share).toBe(0.6);
    expect(steady?.days).toBe(3);
    expect(steady?.longestRunEntries).toBe(2);
    expect(steady?.longestRunStart).toBe("2026-11-20");
    expect(steady?.longestRunEnd).toBe("2026-11-21");
    expect(steady?.returns).toBe(1);
    expect(steady?.longestAbsenceDays).toBe(19);
    expect(depth.ratingStats).toBeNull();
    expect(depth.ratingBands.every((b) => b.count === 0)).toBe(true);
    expect(depth.observations.join("\n")).toContain("Most-used energy word: “steady”");
    expect(depth.observations.join("\n")).toContain("came back after its longest absence of 19 days");
  });

  it("caps word traces to the most-used and states the fold", () => {
    const depth = depthOf(
      [
        entry("2026-12-01", 9, { energy: "steady" }),
        entry("2026-12-02", 9, { energy: "steady" }),
        entry("2026-12-03", 9, { energy: "flat" }),
        entry("2026-12-04", 9, { energy: "wired" }),
      ],
      { maxWords: 2 },
    );
    expect(depth.vocabularySize).toBe(3);
    expect(depth.truncatedWords).toBe(1);
    expect(depth.wordTraces.map((w) => w.label)).toEqual(["steady", "flat"]);
    expect(depth.label).toContain("folded into the vocabulary count");
  });
});

// ---------------------------------------------------------------------------
// range, privacy, and unusable entries
// ---------------------------------------------------------------------------

describe("energyJournalDepth exclusions", () => {
  it("private, future, invalid, and unreadable marks are counted and stated", () => {
    const depth = depthOf([
      entry("2026-12-01", 9, { energy: 4 }),
      entry("2026-12-02", 9, { private: true, energy: 1, mood: "secret-mood" }),
      entry("2026-12-20", 9, { energy: 5 }),
      { ...entry("2026-12-03", 9, { energy: 5 }), createdAt: Number.NaN },
      entry("2026-12-04", 9, { tags: ["energy:9", "energy:steady", "energy:flat"] }),
    ]);
    expect(depth.energyTaggedEntries).toBe(2);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.invalidEnergyTagCount).toBe(1);
    expect(depth.extraEnergyTagCount).toBe(1);
    expect(depth.ratingStats?.mean).toBe(4);
    expect(JSON.stringify(depth)).not.toContain("secret-mood");
    expect(depth.label).toContain("1 private entry is counted as written");
    expect(depth.label).toContain("1 future-dated entry is not included yet");
    expect(depth.label).toContain("no usable date");
    expect(depth.label).toContain("could not be read");
    expect(depth.label).toContain("first mark on an entry is the one counted");
  });

  it("honors an explicit range and reports an inverted one honestly", () => {
    const ranged = depthOf(mainFixture(), { from: "2026-11-15", to: "2026-11-25" });
    expect(ranged.energyTaggedEntries).toBe(3);
    expect(ranged.from).toBe("2026-11-15");
    expect(ranged.to).toBe("2026-11-25");
    expect(ranged.months[11].month).toBe("2026-11");

    const inverted = depthOf(mainFixture(), { from: "2026-12-01", to: "2026-11-01" });
    expect(inverted.energyTaggedEntries).toBe(0);
    expect(inverted.from).toBeNull();
    expect(inverted.to).toBeNull();
    expect(inverted.observations[0]).toContain("starts after it ends");
  });

  it("caps day summaries to the most recent days, aggregates intact", () => {
    const depth = depthOf(mainFixture(), { maxDays: 3 });
    expect(depth.days.map((d) => d.dateKey)).toEqual([
      "2026-12-01",
      "2026-12-05",
      "2026-12-09",
    ]);
    expect(depth.truncatedDays).toBe(5);
    expect(depth.energyTaggedEntries).toBe(9);
    expect(depth.ratingStats?.count).toBe(7);
    expect(depth.label).toContain("folded into the totals");
  });

  it("empty and untagged-only inputs stay honest and null-shaped", () => {
    const empty = depthOf([]);
    expect(empty.energyTaggedEntries).toBe(0);
    expect(empty.from).toBeNull();
    expect(empty.ratingStats).toBeNull();
    expect(empty.taggedShare).toBeNull();
    expect(empty.days).toEqual([]);
    expect(empty.byHour).toHaveLength(24);
    expect(empty.observations[0]).toContain("No tagged energy marks");

    const untagged = depthOf([entry("2026-12-01", 9, { bodyText: "full of energy" })]);
    expect(untagged.countedEntries).toBe(1);
    expect(untagged.energyUntaggedEntries).toBe(1);
    expect(untagged.taggedShare).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// chart, sparkline, text, prompts
// ---------------------------------------------------------------------------

describe("energy chart, sparkline, and text", () => {
  it("positions daily means, band bars, and daypart bars on 0–1 scales", () => {
    const chart = energyJournalChart(depthOf(mainFixture()));
    expect(chart.start).toBe("2026-11-10");
    expect(chart.end).toBe("2026-12-09");
    expect(chart.spanDays).toBe(29);
    expect(chart.dailyMeans[0]).toEqual({
      dateKey: "2026-11-10",
      x: 0,
      y: 0.5,
      meanRating: 3,
    });
    expect(chart.dailyMeans[chart.dailyMeans.length - 1].x).toBe(1);
    expect(chart.bandBars.map((b) => b.height)).toEqual([0, 0.3333, 0.6667, 1, 0.3333]);
    expect(chart.daypartBars.map((b) => b.height)).toEqual([0, 1, 0.2, 0.6]);

    const empty = energyJournalChart(depthOf([]));
    expect(empty.start).toBeNull();
    expect(empty.dailyMeans).toEqual([]);
    expect(empty.bandBars.every((b) => b.height === 0)).toBe(true);
  });

  it("sparkline is one block per rated day with gap markers", () => {
    // Rated-day means: 3, 3, 5, 3, 4, 4 — no gap over 14 days.
    expect(energyJournalSparkline(depthOf(mainFixture()))).toBe("▄▄█▄▆▆");
    const gapped = depthOf([
      entry("2026-11-01", 9, { energy: 1 }),
      entry("2026-12-09", 9, { energy: 5 }),
    ]);
    expect(energyJournalSparkline(gapped)).toBe("▁┆█");
    expect(
      energyJournalSparkline(depthOf([entry("2026-12-01", 9, { energy: "steady" })])),
    ).toBe("");
  });

  it("plain text carries disclaimer, distribution, words, and no entry text", () => {
    const text = energyJournalText(depthOf(mainFixture()));
    expect(text).toContain(ENERGY_JOURNAL_DISCLAIMER);
    expect(text).toContain("9 energy-tagged entries across 8 days");
    expect(text).toContain("average 3.57");
    expect(text).toContain("steady 2 times");
    expect(text).toContain("Daily mean marks: ▄▄█▄▆▆");
    expect(text).not.toContain("Exhausted and wired");
    expect(text).not.toContain("some words here");
    expect(energyJournalText(depthOf([]))).toContain("No tagged energy marks");
  });

  it("prompts are deterministic per date and ask for description only", () => {
    expect(ENERGY_JOURNAL_PROMPTS.length).toBeGreaterThanOrEqual(6);
    const ids = new Set(ENERGY_JOURNAL_PROMPTS.map((p) => p.id));
    expect(ids.size).toBe(ENERGY_JOURNAL_PROMPTS.length);
    expect(energyJournalPromptForDate("2026-12-10")).toEqual(
      energyJournalPromptForDate("2026-12-10"),
    );
    expect(energyJournalPromptForDate("not-a-date")).toBeNull();
    expect(energyJournalPromptForDate("2026-02-30")).toBeNull();
    for (const prompt of ENERGY_JOURNAL_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_OBSERVATION_COPY);
    }
  });
});
