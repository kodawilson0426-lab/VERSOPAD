/*
 * Wave 12 lane 5 tests: mood arc (moodArc.ts).
 * Anchors: the arc arranges only the writer's self-reported marks
 * (mood/energy fields or mood:/energy: tags) in date order; entry
 * text is never read for mood, mood words are never scored or
 * mapped to numbers, energy words are never converted to ratings,
 * private marks are never read and the exclusion is stated, and
 * every output is descriptive — no diagnosis, no health
 * interpretation, no verdicts, sample sizes stated.
 */
import { describe, expect, it } from "vitest";
import {
  MOOD_ARC_DEFAULT_GAP_DAYS,
  MOOD_ARC_DISCLAIMER,
  moodArc,
  moodArcChart,
  moodArcSparkline,
  moodArcText,
} from "../src/journal/moodArc";
import type { JournalDepth2Entry } from "../src/journal/journalDepth2";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (
  date: string,
  extra: Partial<JournalDepth2Entry> = {},
): JournalDepth2Entry => ({
  id: `arc-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const arcOf = (entries: JournalDepth2Entry[], options = {}) =>
  moodArc(entries, { today: TODAY, timeZone: TZ, ...options });

/** Six tagged entries, two stretches separated by a 23-day gap. */
const mainFixture = (): JournalDepth2Entry[] => [
  entry("2026-11-01", { id: "p1", mood: "calm", energy: 2 }),
  entry("2026-11-03", { id: "p2", tags: ["mood:calm", "mood:focused", "energy:3"] }),
  entry("2026-11-05", { id: "p3", mood: ["focused"], energy: 3 }),
  entry("2026-11-08", { id: "p4", mood: "calm", energy: 5 }),
  entry("2026-12-01", { id: "p5", mood: ["calm", "hopeful"], energy: 4 }),
  entry("2026-12-03", { id: "p6", mood: "hopeful", energy: "steady" }),
];

// ---------------------------------------------------------------------------
// input contract: self-report only
// ---------------------------------------------------------------------------

describe("moodArc input contract", () => {
  it("reads fields and namespaced tags, in date order regardless of input order", () => {
    const entries = mainFixture().reverse();
    const arc = arcOf(entries);
    expect(arc.points.map((p) => p.entryId)).toEqual(["p1", "p2", "p3", "p4", "p5", "p6"]);
    expect(arc.points[1].moods).toEqual(["calm", "focused"]);
    expect(arc.points[1].energyRating).toBe(3);
    expect(arc.points[5].energyLabel).toBe("steady");
    expect(arc.points[5].energyRating).toBeNull();
    expect(arc.from).toBe("2026-11-01");
    expect(arc.to).toBe("2026-12-03");
    expect(arc.moodTaggedPoints).toBe(6);
    expect(arc.energyTaggedPoints).toBe(6);
    expect(arc.taggedDays).toBe(6);
    expect(arc.spanDays).toBe(32);
    expect(arc.disclaimer).toBe(MOOD_ARC_DISCLAIMER);
  });

  it("never reads title or body text for mood", () => {
    const arc = arcOf([
      entry("2026-12-01", {
        title: "so calm and hopeful today",
        bodyText: "I feel calm, focused, hopeful, steady. mood:calm energy:5",
      }),
      entry("2026-12-02", { mood: "tired" }),
    ]);
    expect(arc.points).toHaveLength(1);
    expect(arc.points[0].moods).toEqual(["tired"]);
    expect(arc.untaggedEntries).toBe(1);
    expect(arc.wordTraces.map((t) => t.label)).toEqual(["tired"]);
  });

  it("keeps the writer's words unmapped: no valence, no word-to-number conversion", () => {
    const arc = arcOf([
      entry("2026-12-01", { mood: "awful", energy: "wired" }),
      entry("2026-12-02", { mood: "great", energy: "flat" }),
    ]);
    // Energy words stay words; with no numeric marks there is no trace.
    expect(arc.energy).toBeNull();
    expect(arc.points.map((p) => p.energyLabel)).toEqual(["wired", "flat"]);
    expect(arc.wordTraces.map((t) => t.label)).toEqual(["awful", "great"]);
  });

  it("counts unusable tags honestly instead of guessing", () => {
    const arc = arcOf([
      entry("2026-12-01", { tags: ["mood:", "energy:9", "mood:calm"] }),
    ]);
    expect(arc.points).toHaveLength(1);
    expect(arc.points[0].moods).toEqual(["calm"]);
    expect(arc.invalidTagCount).toBe(2);
    expect(arc.label).toContain("could not be read");
  });

  it("breaks same-timestamp ties by entry id for determinism", () => {
    const arc = arcOf([
      entry("2026-12-01", { id: "b", mood: "second" }),
      entry("2026-12-01", { id: "a", mood: "first" }),
    ]);
    expect(arc.points.map((p) => p.entryId)).toEqual(["a", "b"]);
    expect(arc.points[1].daysSincePreviousPoint).toBe(0);
    expect(arc.taggedDays).toBe(1);
    expect(arc.spanDays).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// privacy, range, exclusions
// ---------------------------------------------------------------------------

describe("moodArc privacy and exclusions", () => {
  it("never reads private or locked marks, and states the exclusion", () => {
    const arc = arcOf([
      entry("2026-12-01", { mood: "calm" }),
      entry("2026-12-02", {
        private: true,
        locked: true,
        title: "secret title",
        bodyText: "secret body",
        mood: "hidden-word",
        tags: ["mood:also-hidden"],
      }),
      // Private but currently unlocked in memory: still never read.
      entry("2026-12-03", { private: true, locked: false, mood: "unlocked-private" }),
    ]);
    expect(arc.points.map((p) => p.moods)).toEqual([["calm"]]);
    expect(arc.privateExcluded).toBe(2);
    expect(arc.entriesInRange).toBe(3);
    expect(arc.countedEntries).toBe(1);
    expect(arc.label).toContain("2 private entries are counted as written");
    const text = moodArcText(arc);
    expect(text).not.toContain("hidden-word");
    expect(text).not.toContain("secret");
    expect(text).not.toContain("unlocked-private");
  });

  it("excludes future-dated and dateless entries, counted in the label", () => {
    const arc = arcOf([
      entry("2026-12-01", { mood: "calm" }),
      entry("2026-12-25", { mood: "future-word" }),
      { ...entry("2026-12-02", { mood: "dateless" }), createdAt: Number.NaN },
    ]);
    expect(arc.points).toHaveLength(1);
    expect(arc.futureExcluded).toBe(1);
    expect(arc.invalidEntries).toBe(1);
    expect(arc.label).toContain("future-dated");
    expect(arc.label).toContain("no usable date");
  });

  it("honours from/to bounds and reports an inverted range as empty", () => {
    const bounded = arcOf(mainFixture(), { from: "2026-11-03", to: "2026-11-08" });
    expect(bounded.points.map((p) => p.entryId)).toEqual(["p2", "p3", "p4"]);
    expect(bounded.from).toBe("2026-11-03");
    expect(bounded.to).toBe("2026-11-08");

    const inverted = arcOf(mainFixture(), { from: "2026-12-01", to: "2026-11-01" });
    expect(inverted.points).toEqual([]);
    expect(inverted.from).toBeNull();
    expect(inverted.to).toBeNull();
    expect(inverted.observations[0]).toContain("starts after it ends");

    const junk = arcOf(mainFixture(), { from: "not-a-date", to: "2026-13-40" });
    expect(junk.points).toHaveLength(6);
  });

  it("caps shown points at the most recent and states the truncation", () => {
    const arc = arcOf(mainFixture(), { maxPoints: 2 });
    expect(arc.points.map((p) => p.entryId)).toEqual(["p5", "p6"]);
    expect(arc.truncatedPoints).toBe(4);
    expect(arc.points[0].daysSincePreviousPoint).toBeNull();
    expect(arc.label).toContain("most recent 2 tagged entries");
    expect(arc.label).toContain("4 earlier ones are not shown");
  });

  it("empty input yields an empty, honest arc", () => {
    const arc = arcOf([]);
    expect(arc.points).toEqual([]);
    expect(arc.segments).toEqual([]);
    expect(arc.transitions).toEqual([]);
    expect(arc.wordTraces).toEqual([]);
    expect(arc.energy).toBeNull();
    expect(arc.opening).toBeNull();
    expect(arc.closing).toBeNull();
    expect(arc.spanDays).toBeNull();
    expect(arc.observations[0]).toContain("No tagged mood or energy marks");
    expect(moodArcSparkline(arc)).toBe("");
    expect(moodArcChart(arc)).toEqual({
      start: null,
      end: null,
      spanDays: null,
      energyPoints: [],
      moodLanes: [],
      segmentSpans: [],
    });
  });
});

// ---------------------------------------------------------------------------
// segments and transitions
// ---------------------------------------------------------------------------

describe("moodArc segments and transitions", () => {
  it("splits segments on tagging gaps over the threshold", () => {
    const arc = arcOf(mainFixture());
    expect(arc.gapThresholdDays).toBe(MOOD_ARC_DEFAULT_GAP_DAYS);
    expect(arc.segments).toHaveLength(2);
    const [first, second] = arc.segments;
    expect(first).toMatchObject({
      index: 0,
      start: "2026-11-01",
      end: "2026-11-08",
      spanDays: 7,
      pointCount: 4,
      moodTaggedPoints: 4,
      openingMoods: ["calm"],
      closingMoods: ["calm"],
      longestGapDays: 3,
    });
    expect(first.moods).toEqual([
      { label: "calm", count: 3, share: 0.75 },
      { label: "focused", count: 2, share: 0.5 },
    ]);
    expect(first.energyRating).toEqual({ count: 4, mean: 3.25, min: 2, max: 5 });
    expect(second).toMatchObject({
      index: 1,
      start: "2026-12-01",
      end: "2026-12-03",
      pointCount: 2,
      openingMoods: ["calm", "hopeful"],
      closingMoods: ["hopeful"],
    });
    expect(second.energyLabels).toEqual([{ label: "steady", count: 1, share: 0.5 }]);
    expect(arc.points.map((p) => p.segmentIndex)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(arc.points.map((p) => p.daysSincePreviousPoint)).toEqual([
      null, 2, 2, 3, 23, 2,
    ]);
  });

  it("a gap exactly at the threshold does not split; gapDays is clamped", () => {
    const entries = [
      entry("2026-11-01", { mood: "a" }),
      entry("2026-11-15", { mood: "b" }), // 14 days later
      entry("2026-11-30", { mood: "c" }), // 15 days later
    ];
    expect(arcOf(entries).segments).toHaveLength(2);
    expect(arcOf(entries, { gapDays: 30 }).segments).toHaveLength(1);
    expect(arcOf(entries, { gapDays: 0 }).gapThresholdDays).toBe(1);
    expect(arcOf(entries, { gapDays: 9999 }).gapThresholdDays).toBe(366);
    expect(arcOf(entries, { gapDays: Number.NaN }).gapThresholdDays).toBe(
      MOOD_ARC_DEFAULT_GAP_DAYS,
    );
  });

  it("describes transitions as added/removed/kept sets, flagging gap crossings", () => {
    const arc = arcOf(mainFixture());
    expect(arc.transitions).toHaveLength(5);
    expect(arc.transitions[0]).toMatchObject({
      fromEntryId: "p1",
      toEntryId: "p2",
      daysBetween: 2,
      added: ["focused"],
      removed: [],
      kept: ["calm"],
      crossesGap: false,
    });
    expect(arc.transitions[2]).toMatchObject({
      added: ["calm"],
      removed: ["focused"],
      kept: [],
    });
    expect(arc.transitions[3]).toMatchObject({
      fromDate: "2026-11-08",
      toDate: "2026-12-01",
      daysBetween: 23,
      added: ["hopeful"],
      kept: ["calm"],
      crossesGap: true,
    });
    expect(arc.unchangedTransitions).toBe(0);
    expect(arc.changedTransitions).toBe(5);
    expect(arc.gapCrossingTransitions).toBe(1);
    expect(arc.opening).toEqual({ dateKey: "2026-11-01", moods: ["calm"] });
    expect(arc.closing).toEqual({ dateKey: "2026-12-03", moods: ["hopeful"] });
  });

  it("energy-only points do not break mood transitions", () => {
    const arc = arcOf([
      entry("2026-12-01", { mood: "calm" }),
      entry("2026-12-02", { energy: 4 }),
      entry("2026-12-04", { mood: "calm" }),
    ]);
    expect(arc.points).toHaveLength(3);
    expect(arc.transitions).toHaveLength(1);
    expect(arc.transitions[0]).toMatchObject({ daysBetween: 3, kept: ["calm"] });
    expect(arc.unchangedTransitions).toBe(1);
    expect(arc.changedTransitions).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// word traces and energy trace
// ---------------------------------------------------------------------------

describe("moodArc word traces", () => {
  it("traces runs, returns, absences, and shares per word", () => {
    const arc = arcOf(mainFixture());
    expect(arc.wordTraces.map((t) => t.label)).toEqual(["calm", "focused", "hopeful"]);
    const calm = arc.wordTraces[0];
    expect(calm).toMatchObject({
      pointCount: 4,
      share: 0.6667,
      firstSeen: "2026-11-01",
      lastSeen: "2026-12-01",
      longestRunPoints: 2,
      longestRunStart: "2026-11-01",
      longestRunEnd: "2026-11-03",
      returns: 1,
      longestAbsenceDays: 23,
    });
    expect(arc.wordTraces[1]).toMatchObject({
      pointCount: 2,
      longestRunPoints: 2,
      returns: 0,
      longestAbsenceDays: 2,
    });
  });

  it("a word seen once has a run of one and no absence", () => {
    const arc = arcOf([
      entry("2026-12-01", { mood: "once" }),
      entry("2026-12-02", { mood: "twice" }),
      entry("2026-12-03", { mood: "twice" }),
      entry("2026-12-04", { mood: "twice" }),
    ]);
    const once = arc.wordTraces.find((t) => t.label === "once");
    expect(once).toMatchObject({
      pointCount: 1,
      longestRunPoints: 1,
      longestRunStart: "2026-12-01",
      longestRunEnd: "2026-12-01",
      returns: 0,
      longestAbsenceDays: null,
    });
    const twice = arc.wordTraces.find((t) => t.label === "twice");
    expect(twice?.longestRunPoints).toBe(3);
    expect(arc.observations.some((o) => o.includes("longest run of one word"))).toBe(true);
  });
});

describe("moodArc energy trace", () => {
  it("describes the writer's numeric marks in their own scale", () => {
    const arc = arcOf(mainFixture());
    expect(arc.energy).toMatchObject({
      count: 5,
      first: { dateKey: "2026-11-01", rating: 2 },
      last: { dateKey: "2026-12-01", rating: 4 },
      delta: 2,
      mean: 3.4,
      min: { dateKey: "2026-11-01", rating: 2 },
      max: { dateKey: "2026-11-08", rating: 5 },
      rises: 2,
      falls: 1,
      flats: 1,
      turningPoints: 1,
    });
    expect(arc.energy?.largestRise).toEqual({
      fromDate: "2026-11-05",
      toDate: "2026-11-08",
      fromRating: 3,
      toRating: 5,
      delta: 2,
      daysBetween: 3,
    });
    expect(arc.energy?.largestFall).toEqual({
      fromDate: "2026-11-08",
      toDate: "2026-12-01",
      fromRating: 5,
      toRating: 4,
      delta: -1,
      daysBetween: 23,
    });
  });

  it("a single rated point has no steps; flats do not create turning points", () => {
    const single = arcOf([entry("2026-12-01", { energy: 3 })]);
    expect(single.energy).toMatchObject({
      count: 1,
      delta: 0,
      rises: 0,
      falls: 0,
      flats: 0,
      turningPoints: 0,
      largestRise: null,
      largestFall: null,
    });

    const arc = arcOf([
      entry("2026-12-01", { energy: 1 }),
      entry("2026-12-02", { energy: 3 }),
      entry("2026-12-03", { energy: 3 }),
      entry("2026-12-04", { energy: 2 }),
      entry("2026-12-05", { energy: 2 }),
      entry("2026-12-06", { energy: 4 }),
    ]);
    expect(arc.energy).toMatchObject({ rises: 2, falls: 1, flats: 2, turningPoints: 2 });
  });
});

// ---------------------------------------------------------------------------
// observations: descriptive, gated, no diagnosis
// ---------------------------------------------------------------------------

describe("moodArc observations", () => {
  it("states sample sizes and describes the main fixture without verdicts", () => {
    const arc = arcOf([...mainFixture(), entry("2026-12-05", {})]);
    const joined = arc.observations.join("\n");
    expect(joined).toContain("6 tagged entries across 6 days");
    expect(joined).toContain("untagged entries say nothing either way");
    expect(joined).toContain("first mood-tagged entry");
    expect(joined).toContain("Most-used mood word: “calm”, on 4 of 6");
    expect(joined).toContain("came back after its longest absence of 23 days");
    expect(joined).toContain("2 stretches separated by gaps of more than 14 days");
    expect(joined).toContain("energy marks run from 2 on 2026-11-01 to 4 on 2026-12-01");
    // No run of 3 in this fixture, so no run claim.
    expect(joined).not.toContain("longest run");
  });

  it("small samples stay undescribed rather than dressed up", () => {
    const arc = arcOf([
      entry("2026-12-01", { mood: "calm", energy: 2 }),
      entry("2026-12-02", { mood: "calm", energy: 5 }),
    ]);
    const joined = arc.observations.join("\n");
    expect(joined).toContain("2 tagged entries across 2 days");
    expect(joined).not.toContain("Most-used mood word");
    expect(joined).not.toContain("energy marks run from");
    expect(joined).not.toContain("came back");
  });

  it("no diagnostic, clinical, or prescriptive language anywhere in the output", () => {
    const arc = arcOf(mainFixture());
    const output = [...arc.observations, arc.label, moodArcText(arc)].join("\n").toLowerCase();
    for (const banned of [
      "depress",
      "anxiety",
      "disorder",
      "symptom",
      "treatment",
      "therapy",
      "healthy",
      "unhealthy",
      "improv",
      "worsen",
      "at risk",
      "you should",
      "better",
      "worse",
    ]) {
      expect(output).not.toContain(banned);
    }
    // The one clinical word present is the disclaimer negating it.
    expect(MOOD_ARC_DISCLAIMER).toContain("does not");
    expect(MOOD_ARC_DISCLAIMER).toContain("diagnose anything");
  });
});

// ---------------------------------------------------------------------------
// chart, sparkline, text
// ---------------------------------------------------------------------------

describe("moodArc chart, sparkline, and text", () => {
  it("positions energy points, mood lanes, and segment spans on one x scale", () => {
    const chart = moodArcChart(arcOf(mainFixture()));
    expect(chart.start).toBe("2026-11-01");
    expect(chart.end).toBe("2026-12-03");
    expect(chart.spanDays).toBe(32);
    expect(chart.energyPoints.map((p) => [p.x, p.y])).toEqual([
      [0, 0.25],
      [0.0625, 0.5],
      [0.125, 0.5],
      [0.2188, 1],
      [0.9375, 0.75],
    ]);
    const calmLane = chart.moodLanes.find((l) => l.label === "calm");
    expect(calmLane?.occurrences.map((o) => o.x)).toEqual([0, 0.0625, 0.2188, 0.9375]);
    expect(chart.segmentSpans).toEqual([
      { index: 0, xStart: 0, xEnd: 0.2188 },
      { index: 1, xStart: 0.9375, xEnd: 1 },
    ]);
  });

  it("a single-day arc centres points at x=0.5", () => {
    const chart = moodArcChart(
      arcOf([
        entry("2026-12-01", { mood: "calm", energy: 1 }),
        entry("2026-12-01", { mood: "calm", energy: 5 }),
      ]),
    );
    expect(chart.spanDays).toBe(0);
    expect(chart.energyPoints.map((p) => [p.x, p.y])).toEqual([
      [0.5, 0],
      [0.5, 1],
    ]);
  });

  it("sparkline maps marks to blocks and marks segment breaks", () => {
    expect(moodArcSparkline(arcOf(mainFixture()))).toBe("▂▄▄█┆▆");
    const fractional = arcOf([
      entry("2026-12-01", { energy: 1.4 }),
      entry("2026-12-02", { energy: 4.6 }),
      entry("2026-12-03", { mood: "no-rating" }),
    ]);
    expect(moodArcSparkline(fractional)).toBe("▁█");
  });

  it("text scaffold lists the writer's marks, states gaps, and leaks no entry text", () => {
    const entries = mainFixture();
    entries[0] = { ...entries[0], title: "private-feeling title", bodyText: "dear diary body" };
    const text = moodArcText(arcOf(entries));
    expect(text).toContain(MOOD_ARC_DISCLAIMER);
    expect(text).toContain("2026-11-01 — calm · energy mark: 2/5");
    expect(text).toContain("2026-11-03 — calm, focused · energy mark: 3/5");
    expect(text).toContain("— 23 days with no tagged entry —");
    expect(text).toContain("2026-12-03 — hopeful · energy: steady");
    expect(text).not.toContain("private-feeling title");
    expect(text).not.toContain("dear diary body");
  });
});
