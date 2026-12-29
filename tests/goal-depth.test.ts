/*
 * Wave 19 lane 4 tests: goal depth (goalDepth.ts).
 * Anchors: only writer-marked goal entries count — titles/body are
 * never scanned for goal wording, status/horizon/progress/target
 * are read only as the writer recorded them (never inferred, never
 * derived from checklist boxes), revising/pausing/releasing and
 * target dates that have passed carry no verdict, quiet stretches
 * subtract nothing and returns are counted as returns, and private
 * entries count by existence with marks/text unread, exclusions
 * stated.
 */
import { describe, expect, it } from "vitest";
import {
  GOAL_DEPTH_DISCLAIMER,
  extractGoalMarks,
  goalAreaTagFor,
  goalDepth,
  goalDepthChart,
  goalDepthText,
  goalHorizonTagFor,
  goalMilestoneTagFor,
  goalProgressTagFor,
  goalStatusTagFor,
  goalTagFor,
  goalTargetTagFor,
  isGoalEntry,
  nextStepTagFor,
  normalizeGoalHorizon,
  normalizeGoalProgress,
  normalizeGoalStatus,
  profileGoalEntry,
  profileGoalText,
  type GoalEntry,
} from "../src/journal/goalDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<GoalEntry> = {}): GoalEntry => ({
  id: `goal-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: GoalEntry[], options = {}) =>
  goalDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six marked goal entries, one unmarked, one private, one future.
 * finish-novel: 09-01 set, 09-15 active, 10-02 revised, 12-01 paused
 * (a return after 59 quiet days). morning-pages: 11-20 active.
 * Bare goal tag with no words: 12-05.
 */
const mainFixture = (): GoalEntry[] => [
  entry("2026-09-01", {
    tags: [
      "goal:finish-novel",
      "goal-status:set",
      "goal-horizon:year",
      "goal-area:writing",
      "goal-target:2026-12-31",
      "next-step:outline-chapter-3",
    ],
    bodyText: "- [ ] outline the chapter\n- [x] gather notes\n\nWhere does it turn?",
  }),
  entry("2026-09-15", {
    goal: "Finish Novel",
    goalStatus: "in-progress",
    goalProgress: 25,
    mood: "focused",
    bodyText: "Two scenes drafted today.",
  }),
  entry("2026-10-02", {
    tags: [
      "goal:finish-novel",
      "goal-status:revised",
      "goal-progress:50%",
      "next-step:draft-scene",
    ],
    bodyText: "- draft the scene\n- read it aloud\n- park a note",
  }),
  entry("2026-11-20", {
    tags: [
      "goal:morning-pages",
      "goal-status:active",
      "goal-horizon:week",
      "goal-area:writing",
    ],
  }),
  entry("2026-12-01", { tags: ["goal:finish-novel", "goal-status:paused"] }),
  entry("2026-12-05", { tags: ["goal"], bodyText: "" }),
  entry("2026-12-06", {
    bodyText: "My goal is to finish everything by tomorrow, deadline and all.",
  }),
  entry("2026-12-07", {
    private: true,
    tags: ["goal:secret-goal", "goal-status:active"],
    bodyText: "secret goal words",
  }),
  entry("2026-12-20", { tags: ["goal:future-goal"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|overdue|behind schedule|at risk|lost your|completion rate|you should|lazy/i;

// ---------------------------------------------------------------------------
// marks: writer-applied only
// ---------------------------------------------------------------------------

describe("extractGoalMarks", () => {
  it("reads names, status, horizon, area, target, and step from tags", () => {
    const marks = extractGoalMarks(mainFixture()[0]);
    expect(marks.isGoal).toBe(true);
    expect(marks.names).toEqual(["finish-novel"]);
    expect(marks.status).toBe("set");
    expect(marks.horizon).toBe("year");
    expect(marks.areas).toEqual(["writing"]);
    expect(marks.targetDate).toBe("2026-12-31");
    expect(marks.nextSteps).toEqual(["outline-chapter-3"]);
    expect(marks.sources).toEqual([
      "name", "status", "horizon", "area", "target", "step",
    ]);
  });

  it("reads fields, folding status aliases and normalizing names", () => {
    const marks = extractGoalMarks(mainFixture()[1]);
    expect(marks.names).toEqual(["finish-novel"]);
    expect(marks.status).toBe("active"); // "in-progress" folds to active
    expect(marks.progress).toBe(25);
    expect(marks.sources).toEqual(["name", "status", "progress"]);
  });

  it("never scans title or body text for goal wording", () => {
    const unmarked = entry("2026-12-06", {
      title: "My goal: finish the novel",
      bodyText: "Goal: done by Friday. Status: active. Progress 90%.",
    });
    expect(isGoalEntry(unmarked)).toBe(false);
    expect(extractGoalMarks(unmarked).names).toEqual([]);
    expect(profileGoalEntry(unmarked).profile).toBeNull();
  });

  it("a method or prompt id alone never marks an entry", () => {
    const marks = extractGoalMarks(
      entry("2026-12-06", { methodId: "stoic-review", promptId: "future-1" }),
    );
    expect(marks.isGoal).toBe(false);
    expect(marks.methodId).toBe("stoic-review");
    expect(marks.promptIds).toEqual(["future-1"]);
  });

  it("goal: false overrides every other mark, keeping method/prompt", () => {
    const marks = extractGoalMarks(
      entry("2026-12-06", {
        goal: false,
        goalStatus: "active",
        methodId: "stoic-review",
        tags: ["goal:finish-novel", "goal-progress:80"],
      }),
    );
    expect(marks.isGoal).toBe(false);
    expect(marks.names).toEqual([]);
    expect(marks.status).toBeNull();
    expect(marks.progress).toBeNull();
    expect(marks.methodId).toBe("stoic-review");
  });

  it("private entries return withheld, even with marks passed in", () => {
    const marks = extractGoalMarks(mainFixture()[7]);
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.isGoal).toBe(false);
    expect(marks.names).toEqual([]);
    const profile = profileGoalEntry(mainFixture()[7]);
    expect(profile.profile).toBeNull();
    expect(profile.withheldPrivate).toBe(true);
  });

  it("first status/horizon/progress/target stands; extras are stated", () => {
    const marks = extractGoalMarks(
      entry("2026-12-06", {
        goalStatus: "active",
        goalProgress: 10,
        tags: [
          "goal-status:paused",
          "goal-horizon:week",
          "goal-horizon:year",
          "goal-progress:90",
          "goal-target:2027-01-01",
          "goal-by:2027-02-01",
        ],
      }),
    );
    expect(marks.status).toBe("active");
    expect(marks.horizon).toBe("week");
    expect(marks.progress).toBe(10);
    expect(marks.targetDate).toBe("2027-01-01");
    expect(marks.extraMarks).toHaveLength(4);
  });

  it("unusable marks are invalid, never guessed at", () => {
    const marks = extractGoalMarks(
      entry("2026-12-06", {
        tags: [
          "goal-status:crushing-it",
          "goal-horizon:soonish",
          "goal-progress:150",
          "goal-target:next-friday",
          "goal:!!!",
        ],
      }),
    );
    expect(marks.isGoal).toBe(false);
    expect(marks.invalidTags).toHaveLength(5);
  });

  it("deduplicates names/areas/steps and ignores ordinary tags", () => {
    const marks = extractGoalMarks(
      entry("2026-12-06", {
        goalNames: ["Run", "run"],
        tags: ["goal:run", "goal-area:Health", "life-area:health", "diary"],
      }),
    );
    expect(marks.names).toEqual(["run"]);
    expect(marks.areas).toEqual(["health"]);
    expect(marks.invalidTags).toEqual([]);
  });
});

describe("goal vocabularies and tag helpers", () => {
  it("folds status and horizon aliases, rejects unknown words", () => {
    expect(normalizeGoalStatus("done")).toBe("completed");
    expect(normalizeGoalStatus("Let Go")).toBe("released");
    expect(normalizeGoalStatus("on-hold")).toBe("paused");
    expect(normalizeGoalStatus("winning")).toBeNull();
    expect(normalizeGoalStatus(42)).toBeNull();
    expect(normalizeGoalHorizon("this-week")).toBe("week");
    expect(normalizeGoalHorizon("someday")).toBe("someday");
    expect(normalizeGoalHorizon("whenever")).toBeNull();
  });

  it("parses writer progress marks only in 0–100", () => {
    expect(normalizeGoalProgress(0)).toBe(0);
    expect(normalizeGoalProgress("50%")).toBe(50);
    expect(normalizeGoalProgress(33.6)).toBe(34);
    expect(normalizeGoalProgress(101)).toBeNull();
    expect(normalizeGoalProgress(-1)).toBeNull();
    expect(normalizeGoalProgress("half")).toBeNull();
  });

  it("tag helpers round-trip through extraction", () => {
    const tags = [
      goalTagFor("Finish Novel"),
      goalStatusTagFor("done"),
      goalHorizonTagFor("this month"),
      goalAreaTagFor("Writing"),
      goalProgressTagFor("40%"),
      goalTargetTagFor("2027-03-01"),
      nextStepTagFor("Draft Scene"),
      goalMilestoneTagFor("First Draft"),
    ];
    expect(tags).not.toContain(null);
    const marks = extractGoalMarks(
      entry("2026-12-06", { tags: tags as string[] }),
    );
    expect(marks.names).toEqual(["finish-novel"]);
    expect(marks.status).toBe("completed");
    expect(marks.horizon).toBe("month");
    expect(marks.areas).toEqual(["writing"]);
    expect(marks.progress).toBe(40);
    expect(marks.targetDate).toBe("2027-03-01");
    expect(marks.nextSteps).toEqual(["draft-scene"]);
    expect(marks.milestones).toEqual(["first-draft"]);
    expect(goalTagFor()).toBe("goal");
    expect(goalTagFor("!!!")).toBeNull();
    expect(goalStatusTagFor("winning")).toBeNull();
    expect(goalTargetTagFor("2027-02-30")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// text profile: structure only
// ---------------------------------------------------------------------------

describe("profileGoalText", () => {
  it("counts list and checklist lines structurally", () => {
    const profile = profileGoalText(mainFixture()[0].bodyText);
    expect(profile.listItems).toBe(2);
    expect(profile.checklistItems).toBe(2);
    expect(profile.checkedItems).toBe(1);
    expect(profile.uncheckedItems).toBe(1);
    expect(profile.questions).toBe(1);
    expect(profile.shapes).toContain("itemized");
    expect(profile.shapes).toContain("checklist");
    expect(profile.shapes).toContain("multi-paragraph");
    expect(profile.shapes).toContain("question-closing");
  });

  it("empty text profiles as empty, not as a verdict", () => {
    const profile = profileGoalText("");
    expect(profile.words).toBe(0);
    expect(profile.shapes).toEqual([]);
    expect(profileGoalText(undefined).words).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

describe("goalDepth aggregate", () => {
  it("counts only marked entries; private/future excluded and stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.entriesInRange).toBe(8);
    expect(depth.countedEntries).toBe(7);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.goalEntries).toBe(6);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.goalShare).toBe(0.8571);
    expect(depth.goalDays).toBe(6);
    expect(depth.firstGoalDay).toBe("2026-09-01");
    expect(depth.lastGoalDay).toBe("2026-12-05");
    expect(depth.spanDays).toBe(96);
    expect(depth.emptyEntries).toBe(1);
    expect(depth.disclaimer).toBe(GOAL_DEPTH_DISCLAIMER);
    expect(depth.label).toMatch(/private/);
    expect(depth.label).toMatch(/future-dated/);
  });

  it("traces named goals with returns and latest writer words", () => {
    const depth = depthOf(mainFixture());
    expect(depth.nameTaggedEntries).toBe(5);
    expect(depth.distinctNames).toBe(2);
    expect(depth.namesNamedOnce).toBe(1);
    expect(depth.recurringNames).toBe(1);
    const novel = depth.names[0];
    expect(novel.label).toBe("finish-novel");
    expect(novel.entries).toBe(4);
    expect(novel.days).toBe(4);
    expect(novel.share).toBe(0.8);
    expect(novel.statusesSeen).toEqual(["set", "active", "revised", "paused"]);
    expect(novel.latestStatus).toBe("paused");
    expect(novel.latestHorizon).toBe("year");
    expect(novel.areas).toEqual(["writing"]);
    expect(novel.progressMarks).toBe(2);
    expect(novel.firstProgress).toBe(25);
    expect(novel.latestProgress).toBe(50);
    expect(novel.latestTargetDate).toBe("2026-12-31");
    expect(novel.entriesWithNextStep).toBe(2);
    expect(novel.returnsAfterQuiet).toBe(1);
    expect(novel.longestGapDays).toBe(60);
  });

  it("counts statuses/horizons as recorded, untagged stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.statusTaggedEntries).toBe(5);
    expect(depth.statusUntaggedEntries).toBe(1);
    expect(
      Object.fromEntries(depth.statusCounts.map((r) => [r.status, r.entries])),
    ).toEqual({ set: 1, active: 2, paused: 1, revised: 1 });
    expect(
      Object.fromEntries(depth.latestStatusCounts.map((r) => [r.status, r.names])),
    ).toEqual({ active: 1, paused: 1 });
    expect(depth.horizonTaggedEntries).toBe(2);
    expect(depth.horizonUntaggedEntries).toBe(4);
    expect(depth.areas[0]).toMatchObject({ label: "writing", entries: 2 });
  });

  it("describes progress marks and target dates without verdicts", () => {
    const depth = depthOf(mainFixture());
    expect(depth.progressTaggedEntries).toBe(2);
    expect(depth.meanProgressMark).toBe(37.5);
    expect(depth.medianProgressMark).toBe(37.5);
    expect(
      depth.progressBands.filter((b) => b.entries > 0).map((b) => b.key),
    ).toEqual(["25-49", "50-74"]);
    expect(depth.targetDates).toEqual({
      entries: 1,
      namesWithTargetBeforeToday: 0,
      namesWithTargetToday: 0,
      namesWithTargetAhead: 1,
      nextTargetDate: "2026-12-31",
      mostRecentPastTargetDate: null,
    });
    expect(depth.nextStepTaggedEntries).toBe(2);
    expect(depth.distinctNextSteps).toBe(2);
  });

  it("a target date before today is a date, reported with latest status", () => {
    const depth = depthOf([
      entry("2026-10-01", {
        tags: ["goal:run-5k", "goal-target:2026-11-01", "goal-status:set"],
      }),
      entry("2026-11-15", { tags: ["goal:run-5k", "goal-status:revised"] }),
    ]);
    expect(depth.targetDates.namesWithTargetBeforeToday).toBe(1);
    expect(depth.targetDates.mostRecentPastTargetDate).toBe("2026-11-01");
    expect(depth.names[0].latestStatus).toBe("revised");
    const copy = [...depth.observations, depth.label, goalDepthText(depth)].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(copy).toMatch(/2026-11-01/);
  });

  it("counts checklist boxes as boxes, never as progress", () => {
    const depth = depthOf(mainFixture());
    expect(depth.checklistEntries).toBe(1);
    expect(depth.totalChecklistItems).toBe(2);
    expect(depth.totalCheckedItems).toBe(1);
    expect(depth.itemizedEntries).toBe(2);
    // The checklist entry carries no writer progress mark.
    const checklistProfile = depth.profiles.find((p) => p.dateKey === "2026-09-01");
    expect(checklistProfile?.progress).toBeNull();
  });

  it("mood co-tags are co-occurrence counts with sample sizes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.moodTaggedEntries).toBe(1);
    expect(depth.moodCoTags).toEqual([{ label: "focused", entries: 1, share: 1 }]);
  });

  it("name co-occurrence pairs goals named on the same entry", () => {
    const depth = depthOf([
      entry("2026-12-01", { tags: ["goal:run", "goal:write"] }),
      entry("2026-12-02", { tags: ["goal:write", "goal:run"] }),
      entry("2026-12-03", { tags: ["goal:run"] }),
    ]);
    expect(depth.nameCoOccurrence).toEqual([
      { first: "run", second: "write", count: 2 },
    ]);
  });

  it("is order-independent and deterministic", () => {
    const fixture = mainFixture();
    const forward = depthOf(fixture);
    const reversed = depthOf([...fixture].reverse());
    expect(reversed).toEqual(forward);
  });

  it("keeps all generated copy free of loss framing", () => {
    const depth = depthOf(mainFixture());
    const copy = [
      ...depth.observations,
      depth.label,
      depth.disclaimer,
      goalDepthText(depth),
    ].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(copy).not.toMatch(/secret-goal|secret goal words/);
  });

  it("handles the empty archive honestly", () => {
    const depth = depthOf([]);
    expect(depth.goalEntries).toBe(0);
    expect(depth.from).toBeNull();
    expect(depth.goalShare).toBe(0);
    expect(depth.meanProgressMark).toBeNull();
    expect(depth.comparison).toBeNull();
    expect(depth.observations[0]).toMatch(/No writer-marked goal entries/);
    expect(goalDepthText(depth)).toMatch(/No writer-marked goal entries/);
    expect(goalDepthChart(depth).points).toEqual([]);
  });

  it("excludes invalid-dated entries, counted and stated", () => {
    const depth = depthOf([
      entry("2026-12-01", { tags: ["goal:run"] }),
      { ...entry("2026-12-02", { tags: ["goal:run"] }), createdAt: Number.NaN },
    ]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.goalEntries).toBe(1);
    expect(depth.label).toMatch(/no usable date/);
  });

  it("uses the writer's local calendar day, not UTC", () => {
    // 2026-12-10T02:00Z is still 2026-12-09 in New York.
    const late = entry("2026-12-10", { tags: ["goal:run"] });
    late.createdAt = Date.UTC(2026, 11, 10, 2, 0);
    const depth = depthOf([late]);
    expect(depth.firstGoalDay).toBe("2026-12-09");
  });

  it("range bounds narrow the view; inverted range counts nothing", () => {
    const ranged = depthOf(mainFixture(), { from: "2026-10-01", to: "2026-11-30" });
    expect(ranged.goalEntries).toBe(2);
    expect(ranged.from).toBe("2026-10-01");
    expect(ranged.to).toBe("2026-11-30");
    const inverted = depthOf(mainFixture(), { from: "2026-12-01", to: "2026-11-01" });
    expect(inverted.goalEntries).toBe(0);
    expect(inverted.from).toBeNull();
    expect(inverted.label).toMatch(/backwards/);
  });

  it("monthly periods include empty months and private counts", () => {
    const depth = depthOf(mainFixture());
    expect(depth.periods.map((p) => p.key)).toEqual([
      "2026-09", "2026-10", "2026-11", "2026-12",
    ]);
    const december = depth.periods[3];
    expect(december.goalEntries).toBe(2);
    expect(december.privateEntries).toBe(1);
    expect(december.entries).toBe(4); // 12-01, 12-05, 12-06, 12-07 private
    expect(depth.periods[1].completedStatusEntries).toBe(0);
  });

  it("comparison splits the span into plain earlier/later counts", () => {
    const depth = depthOf(mainFixture());
    expect(depth.comparison).not.toBeNull();
    const comparison = depth.comparison!;
    expect(comparison.earlierEntries + comparison.laterEntries).toBe(6);
    expect(comparison.earlierEntries).toBeGreaterThan(0);
    expect(comparison.laterEntries).toBeGreaterThan(0);
  });

  it("truncation caps shown profiles/names without touching totals", () => {
    const depth = depthOf(mainFixture(), { maxProfiles: 2, maxNames: 1 });
    expect(depth.profiles).toHaveLength(2);
    expect(depth.truncatedProfiles).toBe(4);
    expect(depth.profiles[0].dateKey).toBe("2026-12-01");
    expect(depth.names).toHaveLength(1);
    expect(depth.truncatedNames).toBe(1);
    expect(depth.goalEntries).toBe(6);
    expect(depth.distinctNames).toBe(2);
    expect(depth.label).toMatch(/most recent 2 goal entries/);
  });

  it("return threshold is writer-chosen and clamped", () => {
    const strict = depthOf(mainFixture(), { returnQuietDays: 90 });
    expect(strict.names[0].returnsAfterQuiet).toBe(0);
    const loose = depthOf(mainFixture(), { returnQuietDays: 0 });
    expect(loose.names[0].returnsAfterQuiet).toBe(3); // clamped to 1 quiet day
  });

  it("invalid and extra marks are counted in the aggregate label", () => {
    const depth = depthOf([
      entry("2026-12-01", {
        goalStatus: "active",
        tags: ["goal:run", "goal-status:paused", "goal-progress:999"],
      }),
    ]);
    expect(depth.invalidTagCount).toBe(1);
    expect(depth.extraMarkCount).toBe(1);
    expect(depth.label).toMatch(/could not be read/);
    expect(depth.label).toMatch(/extra status/);
  });
});

// ---------------------------------------------------------------------------
// chart + text
// ---------------------------------------------------------------------------

describe("goalDepth chart and text", () => {
  it("chart points span the shown months; bars carry writer labels", () => {
    const chart = goalDepthChart(depthOf(mainFixture()));
    expect(chart.points).toHaveLength(4);
    expect(chart.points[0].x).toBe(0);
    expect(chart.points[3].x).toBe(1);
    expect(chart.points[0].goalEntries).toBe(2);
    expect(chart.names[0]).toEqual({
      label: "finish-novel",
      entries: 4,
      latestStatus: "paused",
    });
    expect(chart.statuses.map((s) => s.label)).toContain("Paused");
    expect(chart.progressBands).toHaveLength(6);
  });

  it("plain text carries the record and no entry body text", () => {
    const text = goalDepthText(depthOf(mainFixture()));
    expect(text).toMatch(/finish-novel: 4 entries/);
    expect(text).toMatch(/latest status you recorded: paused/);
    expect(text).toMatch(/latest target date you wrote down: 2026-12-31/);
    expect(text).not.toMatch(/outline the chapter|Two scenes drafted|secret/);
    expect(text.startsWith("Goal entries")).toBe(true);
  });
});
