/*
 * Wave 13 lane 5 tests: habit depth (habitDepth.ts).
 * Anchors: cumulative days only — the total only ever grows, there
 * is no streak/chain/reset anywhere in the result or its copy,
 * quiet stretches subtract nothing, returns after quiet stretches
 * are counted as returns, milestones and goals are permanent
 * cumulative counts with no deadline, entry text is never read,
 * and private entries count by existence but are never attributed
 * to a practice (their tags are unread), with exclusions stated.
 */
import { describe, expect, it } from "vitest";
import {
  HABIT_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  HABIT_DEPTH_DISCLAIMER,
  cumulativeMilestoneStatus,
  extractPracticeLabel,
  habitDepth,
  habitDepthChart,
  habitDepthText,
  practiceTagFor,
  type HabitEntry,
} from "../src/journal/habitDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<HabitEntry> = {}): HabitEntry => ({
  id: `habit-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: HabitEntry[], options = {}) =>
  habitDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Seven writing days, eight entries: a cluster, a 6-quiet-day gap,
 * an 18-quiet-day gap, a return, and a recent day.
 * Days: 11-01 (x2), 11-02, 11-03, 11-05, 11-12, 12-01, 12-09.
 */
const mainFixture = (): HabitEntry[] => [
  entry("2026-11-01"),
  entry("2026-11-01", { bodyText: "second sitting same day" }),
  entry("2026-11-02"),
  entry("2026-11-03"),
  entry("2026-11-05"),
  entry("2026-11-12"),
  entry("2026-12-01"),
  entry("2026-12-09"),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|chain to lose/i;

// ---------------------------------------------------------------------------
// cumulative headline
// ---------------------------------------------------------------------------

describe("habitDepth cumulative days", () => {
  it("counts distinct days, not entries, as the headline", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalDays).toBe(7);
    expect(depth.totalEntries).toBe(8);
    expect(depth.firstDay).toBe("2026-11-01");
    expect(depth.lastDay).toBe("2026-12-09");
    expect(depth.spanDays).toBe(38);
    expect(depth.calendarDaysSinceFirst).toBe(40);
    expect(depth.shareOfDaysWritten).toBe(0.175);
    expect(depth.writingDaysPer30Days).toBe(5.25);
    expect(depth.disclaimer).toBe(HABIT_DEPTH_DISCLAIMER);
  });

  it("builds a curve that only rises, one point per writing day", () => {
    const depth = depthOf(mainFixture());
    expect(depth.curve.map((p) => p.dateKey)).toEqual([
      "2026-11-01",
      "2026-11-02",
      "2026-11-03",
      "2026-11-05",
      "2026-11-12",
      "2026-12-01",
      "2026-12-09",
    ]);
    expect(depth.curve.map((p) => p.cumulativeDays)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(depth.curve[0].entries).toBe(2);
    expect(depth.curve[depth.curve.length - 1].cumulativeEntries).toBe(8);
  });

  it("is order-independent and deterministic", () => {
    const forward = depthOf(mainFixture());
    const reversed = depthOf(mainFixture().reverse());
    expect(reversed).toEqual(forward);
  });

  it("never decreases as time passes: a later today only flattens", () => {
    const entries = mainFixture();
    const now = depthOf(entries);
    const later = depthOf(entries, { today: "2027-06-01" });
    expect(later.totalDays).toBe(now.totalDays);
    expect(later.milestoneReached).toBe(now.milestoneReached);
    expect(later.curve).toEqual(now.curve);
    expect(later.gaps.daysSinceLastWritten).toBeGreaterThan(
      now.gaps.daysSinceLastWritten ?? 0,
    );
  });

  it("never decreases as entries are added, however sparse", () => {
    const sparse = depthOf([entry("2026-01-05"), entry("2026-06-05")]);
    const sparser = depthOf([entry("2026-01-05")]);
    expect(sparse.totalDays).toBe(2);
    expect(sparse.totalDays).toBeGreaterThan(sparser.totalDays);
    expect(sparse.curve.map((p) => p.cumulativeDays)).toEqual([1, 2]);
  });

  it("has no streak-shaped field anywhere in the result", () => {
    const depth = depthOf(mainFixture(), { goalDays: 30 });
    const keys = JSON.stringify(Object.keys(depth)) + JSON.stringify(depth.gaps);
    expect(keys).not.toMatch(/streak|current|chain|broken/i);
  });

  it("keeps all generated copy free of loss framing", () => {
    const fixtures = [
      depthOf(mainFixture(), { goalDays: 30 }),
      depthOf(mainFixture(), { today: "2027-06-01" }),
      depthOf([]),
      depthOf([entry("2026-12-09", { habit: "morning-pages" })], {
        practice: "morning-pages",
        goalDays: 1,
      }),
    ];
    for (const depth of fixtures) {
      const copy = [
        depth.label,
        depth.disclaimer,
        ...depth.observations,
        habitDepthText(depth),
      ].join("\n");
      expect(copy).not.toMatch(BANNED_COPY);
    }
  });

  it("handles the empty archive honestly", () => {
    const depth = depthOf([]);
    expect(depth.totalDays).toBe(0);
    expect(depth.firstDay).toBeNull();
    expect(depth.lastDay).toBeNull();
    expect(depth.spanDays).toBeNull();
    expect(depth.shareOfDaysWritten).toBeNull();
    expect(depth.curve).toEqual([]);
    expect(depth.milestones).toEqual([]);
    expect(depth.milestoneReached).toBeNull();
    expect(depth.nextMilestone).toBe(1);
    expect(depth.daysToNextMilestone).toBe(1);
    expect(depth.gaps.longestQuiet).toBeNull();
    expect(depth.gaps.medianGapDays).toBeNull();
    expect(depth.gaps.daysSinceLastWritten).toBeNull();
    expect(depth.observations[0]).toContain("first entry starts the count");
  });

  it("handles a single day", () => {
    const depth = depthOf([entry(TODAY)]);
    expect(depth.totalDays).toBe(1);
    expect(depth.spanDays).toBe(0);
    expect(depth.calendarDaysSinceFirst).toBe(1);
    expect(depth.shareOfDaysWritten).toBe(1);
    expect(depth.gaps.betweenWritingDays).toBe(0);
    expect(depth.gaps.daysSinceLastWritten).toBe(0);
    expect(depth.milestones).toEqual([{ milestone: 1, dateReached: TODAY }]);
  });

  it("excludes future-dated and unusable entries, counted and stated", () => {
    const depth = depthOf([
      entry("2026-12-09"),
      entry("2026-12-25"),
      entry("2026-12-09", { createdAt: Number.NaN }),
      entry("2026-12-09", { createdAt: Number.POSITIVE_INFINITY }),
    ]);
    expect(depth.totalDays).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.invalidEntries).toBe(2);
    expect(depth.label).toContain("future-dated");
    expect(depth.label).toContain("no usable date");
  });

  it("uses the writer's local calendar day, not UTC", () => {
    // 2026-12-10 02:00 UTC is still 2026-12-09 in New York.
    const lateNight: HabitEntry = {
      id: "tz-1",
      title: "Late",
      createdAt: Date.UTC(2026, 11, 10, 2, 0),
      updatedAt: Date.UTC(2026, 11, 10, 2, 0),
    };
    const depth = depthOf([lateNight, entry("2026-12-09")]);
    expect(depth.totalDays).toBe(1);
    expect(depth.lastDay).toBe("2026-12-09");
    expect(depth.totalEntries).toBe(2);
  });

  it("falls back to the real today when the given today is unusable", () => {
    const depth = habitDepth([entry("2020-01-01")], { today: "not-a-date", timeZone: TZ });
    expect(depth.totalDays).toBe(1);
    expect(depth.today).not.toBe("not-a-date");
  });

  it("truncates curve display points without touching cumulative truth", () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      entry(`2026-11-${String(i + 1).padStart(2, "0")}`),
    );
    const depth = depthOf(many, { maxPoints: 5 });
    expect(depth.totalDays).toBe(20);
    expect(depth.truncatedPoints).toBe(15);
    expect(depth.curve).toHaveLength(5);
    expect(depth.curve[0].cumulativeDays).toBe(16);
    expect(depth.curve[4].cumulativeDays).toBe(20);
    expect(depth.label).toContain("folded into the cumulative values");
  });
});

// ---------------------------------------------------------------------------
// milestones and goals
// ---------------------------------------------------------------------------

describe("habitDepth milestones and goals", () => {
  it("dates each cumulative milestone to the day it was reached", () => {
    const depth = depthOf(mainFixture());
    expect(depth.milestones).toEqual([
      { milestone: 1, dateReached: "2026-11-01" },
      { milestone: 3, dateReached: "2026-11-03" },
      { milestone: 7, dateReached: "2026-12-09" },
    ]);
    expect(depth.milestoneReached).toBe(7);
    expect(depth.nextMilestone).toBe(14);
    expect(depth.daysToNextMilestone).toBe(7);
  });

  it("milestone standing is pure cumulative arithmetic", () => {
    expect(cumulativeMilestoneStatus(0)).toEqual({
      milestoneReached: null,
      nextMilestone: 1,
      daysToNextMilestone: 1,
    });
    expect(cumulativeMilestoneStatus(30)).toEqual({
      milestoneReached: 30,
      nextMilestone: 50,
      daysToNextMilestone: 20,
    });
    expect(cumulativeMilestoneStatus(5000)).toEqual({
      milestoneReached: 1000,
      nextMilestone: null,
      daysToNextMilestone: null,
    });
    expect(cumulativeMilestoneStatus(Number.NaN).milestoneReached).toBeNull();
    expect(cumulativeMilestoneStatus(-4).nextMilestone).toBe(1);
  });

  it("a goal ahead is remaining arithmetic with no date attached", () => {
    const depth = depthOf(mainFixture(), { goalDays: 30 });
    expect(depth.goal).toEqual({
      goalDays: 30,
      daysCounted: 7,
      remainingDays: 23,
      reached: false,
      reachedOn: null,
    });
    expect(depth.observations.join(" ")).toContain("no date attached");
  });

  it("a reached goal is dated and stays reached", () => {
    const depth = depthOf(mainFixture(), { goalDays: 5 });
    expect(depth.goal?.reached).toBe(true);
    expect(depth.goal?.reachedOn).toBe("2026-11-12");
    expect(depth.goal?.remainingDays).toBe(0);
    const later = depthOf(mainFixture(), { goalDays: 5, today: "2027-12-31" });
    expect(later.goal?.reached).toBe(true);
    expect(later.goal?.reachedOn).toBe("2026-11-12");
  });

  it("ignores unusable goals instead of inventing one", () => {
    for (const goalDays of [0, -3, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(depthOf(mainFixture(), { goalDays }).goal).toBeNull();
    }
    expect(depthOf(mainFixture()).goal).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// quiet stretches and returns
// ---------------------------------------------------------------------------

describe("habitDepth quiet stretches and returns", () => {
  it("buckets gaps between writing days descriptively", () => {
    const { gaps } = depthOf(mainFixture());
    expect(gaps.betweenWritingDays).toBe(6);
    expect(gaps.nextDay).toBe(2);
    expect(gaps.quiet1To6).toBe(2);
    expect(gaps.quiet7To29).toBe(2);
    expect(gaps.quiet30Plus).toBe(0);
    expect(gaps.medianGapDays).toBe(4.5);
    expect(gaps.meanGapDays).toBe(6.33);
    expect(gaps.daysSinceLastWritten).toBe(1);
  });

  it("names the longest quiet stretch and the return that ended it", () => {
    const { gaps } = depthOf(mainFixture());
    expect(gaps.longestQuiet).toEqual({
      after: "2026-11-12",
      returnedOn: "2026-12-01",
      quietDays: 18,
    });
  });

  it("counts returns after the quiet threshold, oldest first", () => {
    const { gaps } = depthOf(mainFixture());
    expect(gaps.returnAfterQuietDays).toBe(HABIT_DEPTH_DEFAULT_RETURN_QUIET_DAYS);
    expect(gaps.returns).toEqual([
      { returnedOn: "2026-12-01", after: "2026-11-12", quietDays: 18 },
      { returnedOn: "2026-12-09", after: "2026-12-01", quietDays: 7 },
    ]);
  });

  it("honors a writer-chosen return threshold, clamped", () => {
    const depth = depthOf(mainFixture(), { returnAfterQuietDays: 6 });
    expect(depth.gaps.returns.map((r) => r.returnedOn)).toEqual([
      "2026-11-12",
      "2026-12-01",
      "2026-12-09",
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).gaps.returnAfterQuietDays).toBe(1);
    expect(
      depthOf(mainFixture(), { returnAfterQuietDays: 9999 }).gaps.returnAfterQuietDays,
    ).toBe(366);
  });

  it("celebrates returns in copy without judging the quiet stretch", () => {
    const depth = depthOf(mainFixture());
    const copy = depth.observations.join(" ");
    expect(copy).toContain("Coming back counts here: 2 returns");
    expect(copy).toContain("counted the whole time");
    expect(copy).not.toMatch(BANNED_COPY);
  });

  it("a long current quiet stretch leaves the total standing", () => {
    const depth = depthOf(mainFixture(), { today: "2027-03-01" });
    expect(depth.totalDays).toBe(7);
    expect(depth.gaps.daysSinceLastWritten).toBe(82);
    expect(depth.observations.join(" ")).toContain("stay counted whenever the next one comes");
  });
});

// ---------------------------------------------------------------------------
// rhythm: windows, weekdays, months, seasons
// ---------------------------------------------------------------------------

describe("habitDepth rhythm", () => {
  it("reports recent windows as plain counts", () => {
    const depth = depthOf(mainFixture());
    expect(depth.windows).toEqual([
      { key: "last-7-days", label: "Last 7 days", days: 1, entries: 1 },
      { key: "last-30-days", label: "Last 30 days", days: 3, entries: 3 },
      { key: "last-90-days", label: "Last 90 days", days: 7, entries: 8 },
      { key: "last-365-days", label: "Last 365 days", days: 7, entries: 8 },
    ]);
    expect(depth.previous30Days).toEqual({ days: 4, entries: 5 });
  });

  it("counts distinct days by weekday", () => {
    const depth = depthOf(mainFixture());
    expect(depth.byWeekday.map((d) => d.days)).toEqual([1, 1, 2, 1, 2, 0, 0]);
    expect(depth.byWeekday[0].label).toBe("Sunday");
    expect(depth.byWeekday[2].share).toBe(0.2857);
  });

  it("gives twelve months with cumulative totals at month end", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months).toHaveLength(12);
    expect(depth.months[0].month).toBe("2026-01");
    expect(depth.months[11].month).toBe("2026-12");
    const november = depth.months.find((m) => m.month === "2026-11");
    const december = depth.months.find((m) => m.month === "2026-12");
    expect(november).toEqual({ month: "2026-11", days: 5, entries: 6, cumulativeDays: 5 });
    expect(december).toEqual({ month: "2026-12", days: 2, entries: 2, cumulativeDays: 7 });
    // Cumulative month-end totals never decrease across the year.
    const cumulative = depth.months.map((m) => m.cumulativeDays);
    expect(cumulative).toEqual([...cumulative].sort((a, b) => a - b));
  });

  it("orders seasons most recent first, winter after autumn", () => {
    const depth = depthOf(mainFixture());
    expect(depth.seasons.map((s) => s.key)).toEqual(["2026-winter", "2026-autumn"]);
    expect(depth.seasons[1]).toMatchObject({ daysWritten: 5, entries: 6 });
    expect(depth.seasons[0]).toMatchObject({ daysWritten: 2, entries: 2 });
  });
});

// ---------------------------------------------------------------------------
// practices and privacy
// ---------------------------------------------------------------------------

describe("habitDepth practices", () => {
  const practiceFixture = (): HabitEntry[] => [
    entry("2026-12-01", { habit: "Morning Pages" }),
    entry("2026-12-02", { tags: ["habit:morning-pages"] }),
    entry("2026-12-03", { methodId: "gratitude" }),
    entry("2026-12-04", { tags: ["method:gratitude", "ordinary"] }),
    entry("2026-12-05"),
    entry("2026-12-06", {
      title: "habit:morning-pages",
      bodyText: "habit:morning-pages method:gratitude",
    }),
  ];

  it("reads practice from fields and namespaced tags, never from text", () => {
    expect(extractPracticeLabel(practiceFixture()[0])).toBe("morning-pages");
    expect(extractPracticeLabel(practiceFixture()[1])).toBe("morning-pages");
    expect(extractPracticeLabel(practiceFixture()[2])).toBe("gratitude");
    expect(extractPracticeLabel(practiceFixture()[5])).toBeNull();
    expect(practiceTagFor("Morning Pages")).toBe("habit:morning-pages");
    expect(practiceTagFor("!!!")).toBeNull();
  });

  it("summarizes named practices by cumulative days", () => {
    const depth = depthOf(practiceFixture());
    expect(depth.totalDays).toBe(6);
    expect(depth.practices).toEqual([
      {
        practice: "gratitude",
        days: 2,
        entries: 2,
        firstDay: "2026-12-03",
        lastDay: "2026-12-04",
      },
      {
        practice: "morning-pages",
        days: 2,
        entries: 2,
        firstDay: "2026-12-01",
        lastDay: "2026-12-02",
      },
    ]);
    expect(depth.untaggedEntries).toBe(2);
  });

  it("filters totals to one practice while listing all practices", () => {
    const depth = depthOf(practiceFixture(), { practice: "Morning Pages" });
    expect(depth.practice).toBe("morning-pages");
    expect(depth.totalDays).toBe(2);
    expect(depth.totalEntries).toBe(2);
    expect(depth.entriesOutsidePractice).toBe(4);
    expect(depth.practices).toHaveLength(2);
    expect(depth.label).toContain("practice list covers all attributable writing");
  });

  it("an unreadable practice name counts all writing, stated", () => {
    const depth = depthOf(practiceFixture(), { practice: "!!!" });
    expect(depth.practice).toBeNull();
    expect(depth.totalDays).toBe(6);
    expect(depth.label).toContain("could not be read");
  });

  it("private entries count by existence but name no practice", () => {
    const depth = depthOf([
      entry("2026-12-01", { habit: "morning-pages" }),
      entry("2026-12-02", {
        private: true,
        locked: true,
        title: "Private entry",
        bodyText: "",
        tags: ["habit:morning-pages"],
      }),
      entry("2026-12-03", { private: true, locked: false, habit: "gratitude" }),
    ]);
    expect(depth.totalDays).toBe(3);
    expect(depth.privateEntriesCounted).toBe(2);
    expect(depth.privateUnattributed).toBe(2);
    expect(depth.practices.map((p) => p.practice)).toEqual(["morning-pages"]);
    expect(depth.label).toContain("counted as writing days by existence");
  });

  it("with a practice filter, private entries sit outside the totals, stated", () => {
    const depth = depthOf(
      [
        entry("2026-12-01", { habit: "morning-pages" }),
        entry("2026-12-02", { private: true, locked: true, tags: ["habit:morning-pages"] }),
      ],
      { practice: "morning-pages" },
    );
    expect(depth.totalDays).toBe(1);
    expect(depth.privateEntriesCounted).toBe(0);
    expect(depth.privateUnattributed).toBe(1);
    expect(depth.entriesOutsidePractice).toBe(1);
    expect(depth.label).toContain("outside these totals");
  });

  it("extractPracticeLabel never reads a private entry's tags", () => {
    const locked = entry("2026-12-01", {
      private: true,
      locked: true,
      habit: "morning-pages",
      tags: ["habit:gratitude"],
    });
    expect(extractPracticeLabel(locked)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// chart and text
// ---------------------------------------------------------------------------

describe("habitDepth chart and text", () => {
  it("positions the curve across first day to today, plateau included", () => {
    const chart = habitDepthChart(depthOf(mainFixture()));
    expect(chart.start).toBe("2026-11-01");
    expect(chart.end).toBe(TODAY);
    expect(chart.yMax).toBe(7);
    expect(chart.points[0]).toEqual({
      dateKey: "2026-11-01",
      x: 0,
      y: 0.1429,
      cumulativeDays: 1,
    });
    const last = chart.points[chart.points.length - 1];
    expect(last.cumulativeDays).toBe(7);
    expect(last.y).toBe(1);
    expect(last.x).toBeLessThan(1); // plateau from last day to today
    const ys = chart.points.map((p) => p.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    expect(chart.milestones.map((m) => m.milestone)).toEqual([1, 3, 7]);
    expect(chart.goalY).toBeNull();
  });

  it("scales y to a goal that is still ahead", () => {
    const chart = habitDepthChart(depthOf(mainFixture(), { goalDays: 14 }));
    expect(chart.yMax).toBe(14);
    expect(chart.goalY).toBe(1);
    expect(chart.points[chart.points.length - 1].y).toBe(0.5);
  });

  it("empty chart is empty, single-day chart sits at today", () => {
    expect(habitDepthChart(depthOf([]))).toEqual({
      start: null,
      end: null,
      yMax: 0,
      points: [],
      milestones: [],
      goalY: null,
    });
    const single = habitDepthChart(depthOf([entry(TODAY)]));
    expect(single.points).toEqual([{ dateKey: TODAY, x: 1, y: 1, cumulativeDays: 1 }]);
  });

  it("plain text carries the cumulative story and no entry text", () => {
    const text = habitDepthText(depthOf(mainFixture(), { goalDays: 30 }));
    expect(text).toContain("7 cumulative writing days across 8 entries");
    expect(text).toContain("Milestones reached: 1 days on 2026-11-01");
    expect(text).toContain("Next cumulative milestone: 14 days");
    expect(text).toContain("Returns after at least 7 quiet days: 2");
    expect(text).toContain(HABIT_DEPTH_DISCLAIMER);
    expect(text).not.toContain("some words here");
    expect(text).not.toMatch(BANNED_COPY);
  });

  it("plain text handles the empty archive", () => {
    const text = habitDepthText(depthOf([]));
    expect(text).toContain("No writing days counted yet");
  });
});
