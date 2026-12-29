// VersoPad wave7 lane4 — novel depth: chapter/scene word-goal
// allocation + pacing, planned-vs-actual POV balance, subplot thread
// lifecycle, standalone timeline events. Pure models; fixtures go
// through the real sanitizers so shapes stay honest.
import { describe, expect, it } from "vitest";
import {
  addSubplotBeat,
  allocateWordGoal,
  analyzeSubplotThreads,
  analyzeTimelineEvents,
  buildNovelDepthReport,
  moveSubplotBeat,
  paceSchedule,
  planChapterSceneGoals,
  planWritingPace,
  reconcileSceneGoals,
  removeSubplotBeat,
  sanitizePovPlan,
  sanitizeSubplotThread,
  sanitizeSubplotThreads,
  sanitizeTimelineEvent,
  sanitizeTimelineEvents,
  sortTimelineEvents,
  timelineEventDuration,
  timelineEventsInRange,
  trackPovBalance,
  transitionSubplotStatus,
  type SubplotThread,
  type TimelineEvent,
} from "../src/story/novelDepth";
import {
  sanitizeStoryNode, type StoryNode,
} from "../src/story/tree";

let rankCounter = 0;
const node = (
  id: string,
  kind: string,
  parentId: string | null,
  extra: Partial<StoryNode> = {},
): StoryNode => sanitizeStoryNode({
  id, kind, parentId, title: id.toUpperCase(),
  rank: (rankCounter += 1024), ...extra,
}) as StoryNode;

/** c1 (s1 mara, s2), c2 (s3 tomas, s4), plus a loose scene. */
const novelNodes = (): StoryNode[] => [
  node("c1", "chapter", null, { wordGoal: 4000 }),
  node("s1", "scene", "c1", { povEntityId: "mara", wordGoal: 1500 }),
  node("s2", "scene", "c1", { wordGoal: 2500 }),
  node("c2", "chapter", null, { povEntityId: "tomas" }),
  node("s3", "scene", "c2"),
  node("s4", "scene", "c2", { povEntityId: "mara" }),
  node("loose", "scene", null),
];

const thread = (
  partial: Partial<SubplotThread> & { id: string },
): SubplotThread => sanitizeSubplotThread({
  title: partial.id, status: "active", beats: [], ...partial,
}) as SubplotThread;

const event = (
  partial: Partial<TimelineEvent> & { id: string; startDay: number },
): TimelineEvent => sanitizeTimelineEvent({
  title: partial.id, ...partial,
}) as TimelineEvent;

describe("allocateWordGoal", () => {
  it("splits by weight with an exact integer sum", () => {
    const result = allocateWordGoal(10000, [
      { id: "a", weight: 2 }, { id: "b", weight: 1 }, { id: "c", weight: 1 },
    ]);
    expect(result.feasible).toBe(true);
    expect(result.allocations.map((a) => [a.id, a.words])).toEqual([
      ["a", 5000], ["b", 2500], ["c", 2500],
    ]);
    expect(result.totalAllocated).toBe(10000);
    expect(result.unallocated).toBe(0);
    expect(result.allocations[0].share).toBe(0.5);
  });

  it("largest-remainder rounding is deterministic and exact", () => {
    const result = allocateWordGoal(100, [
      { id: "a" }, { id: "b" }, { id: "c" },
    ]);
    // 33.33… each; the leftover word goes to the first entry.
    expect(result.allocations.map((a) => a.words)).toEqual([34, 33, 33]);
    expect(result.totalAllocated).toBe(100);
  });

  it("honours minimums, caps, and zero weight (minimum only)", () => {
    const result = allocateWordGoal(10000, [
      { id: "a", weight: 10, maxWords: 3000 },
      { id: "b", weight: 1 },
      { id: "c", weight: 0, minWords: 1000 },
    ]);
    const byId = new Map(result.allocations.map((a) => [a.id, a.words]));
    expect(byId.get("a")).toBe(3000); // capped, surplus redistributed
    expect(byId.get("c")).toBe(1000); // minimum only
    expect(byId.get("b")).toBe(6000);
    expect(result.totalAllocated).toBe(10000);
  });

  it("scales minimums down and flags infeasibility", () => {
    const result = allocateWordGoal(1000, [
      { id: "a", minWords: 900 }, { id: "b", minWords: 900 },
    ]);
    expect(result.feasible).toBe(false);
    expect(result.allocations.map((a) => a.words)).toEqual([500, 500]);
    expect(result.totalAllocated).toBe(1000);
    expect(result.issues.map((i) => i.code))
      .toContain("goal-minimums-exceed-total");
  });

  it("leaves words unallocated when caps cannot absorb the total", () => {
    const result = allocateWordGoal(10000, [
      { id: "a", maxWords: 1000 }, { id: "b", maxWords: 2000 },
    ]);
    expect(result.feasible).toBe(false);
    expect(result.totalAllocated).toBe(3000);
    expect(result.unallocated).toBe(7000);
    expect(result.issues.map((i) => i.code)).toContain("goal-caps-below-total");
  });

  it("strands words rather than violating caps or zero weights", () => {
    const result = allocateWordGoal(10000, [
      { id: "a", weight: 1, maxWords: 1000 },
      { id: "b", weight: 0 },
    ]);
    expect(result.allocations.map((a) => a.words)).toEqual([1000, 0]);
    expect(result.unallocated).toBe(9000);
    expect(result.feasible).toBe(false);
    expect(result.issues.map((i) => i.code))
      .toContain("goal-stranded-by-caps-and-zero-weights");
  });

  it("dedupes entries, repairs cap<minimum, survives empty input", () => {
    const result = allocateWordGoal(500, [
      { id: "a", minWords: 400, maxWords: 100 },
      { id: "a", weight: 99 },
      { id: "  " },
    ]);
    expect(result.allocations).toHaveLength(1);
    // Cap repaired to the 400 minimum still caps: 100 words unallocated.
    expect(result.allocations[0]).toMatchObject({ words: 400, maxWords: 400 });
    expect(result.unallocated).toBe(100);
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain("goal-entry-duplicate");
    expect(codes).toContain("goal-cap-below-minimum");
    expect(allocateWordGoal(500, [])).toMatchObject({
      feasible: false, unallocated: 500, allocations: [],
    });
    expect(allocateWordGoal(0, [{ id: "a" }]).allocations[0].words).toBe(0);
  });
});

describe("chapter/scene goal plan + reconciliation", () => {
  it("allocates novel -> chapters -> scenes, scene sums exact", () => {
    const plan = planChapterSceneGoals(novelNodes(), { totalGoal: 12000 });
    expect(plan.feasible).toBe(true);
    expect(plan.totalAllocated).toBe(12000);
    expect(plan.unchapteredSceneIds).toEqual(["loose"]);
    const [c1, c2] = plan.chapters;
    // c1 weighted by its 4000 goal; c2 has none, so it weighs the
    // average goaled chapter (4000) -> an even 6000/6000 split.
    expect([c1.goal, c2.goal]).toEqual([6000, 6000]);
    expect(c1.existingGoal).toBe(4000);
    // s1:s2 weighted 1500:2500 of 6000; s3:s4 even.
    expect(c1.scenes.map((s) => s.goal)).toEqual([2250, 3750]);
    expect(c2.scenes.map((s) => s.goal)).toEqual([3000, 3000]);
    for (const chapter of plan.chapters) {
      expect(chapter.sceneGoalTotal).toBe(chapter.goal);
    }
  });

  it("falls back to existing chapter goals, then to zero with a note", () => {
    const plan = planChapterSceneGoals(novelNodes());
    expect(plan.totalGoal).toBe(4000);
    // Target is the sum of existing goals, so those goals are the
    // allocation: c1 keeps its 4000, un-goaled c2 stays at 0.
    expect(plan.chapters.map((c) => c.goal)).toEqual([4000, 0]);
    const bare = planChapterSceneGoals([
      node("c1", "chapter", null), node("s1", "scene", "c1"),
    ]);
    expect(bare.feasible).toBe(false);
    expect(bare.issues.map((i) => i.code)).toContain("goal-no-total");
  });

  it("reconciles scene progress and unassigned chapter words", () => {
    const report = reconcileSceneGoals(novelNodes(), {
      wordsByNode: { s1: 1500, s2: 1000, s3: 300 },
    });
    const byId = new Map(report.scenes.map((s) => [s.sceneId, s]));
    expect(byId.get("s1")).toMatchObject({ state: "met", ratio: 1, remaining: 0 });
    expect(byId.get("s2")).toMatchObject({
      state: "in-progress", remaining: 1500, chapterId: "c1",
    });
    expect(byId.get("s3")).toMatchObject({ state: "no-goal", words: 300 });
    expect(byId.get("loose")?.chapterId).toBeNull();
    const c1 = report.chapters.find((c) => c.chapterId === "c1");
    expect(c1).toMatchObject({
      chapterGoal: 4000, sceneGoalTotal: 4000, unassignedWords: 0,
      scenesWithGoals: 2, sceneCount: 2,
    });
    const c2 = report.chapters.find((c) => c.chapterId === "c2");
    expect(c2?.unassignedWords).toBeNull(); // no chapter goal set
    expect(report).toMatchObject({
      totalSceneGoal: 4000, totalSceneWords: 2800,
      scenesMet: 1, scenesWithGoals: 2,
    });
  });
});

describe("writing pace", () => {
  it("computes required pace, projection, and on-track", () => {
    // 10,000 words left, today=100, deadline=109 (10 inclusive days).
    const plan = planWritingPace({
      currentWords: 20000, targetWords: 30000,
      todayDay: 100, deadlineDay: 109, dailyPaceWords: 800,
      writingDaysPerWeek: 5,
    });
    expect(plan).toMatchObject({
      remainingWords: 10000, state: "in-progress", ratio: 0.6667,
      availableDays: 10, requiredPerDay: 1000,
      estimatedWritingDays: 7, requiredPerWritingDay: 1429,
      projectedFinishDay: 112, onTrack: false,
    });
  });

  it("handles met, overdue, and no-target states", () => {
    expect(planWritingPace({
      currentWords: 30000, targetWords: 30000, todayDay: 100, deadlineDay: 90,
    })).toMatchObject({ state: "met", remainingWords: 0, onTrack: false });
    expect(planWritingPace({
      currentWords: 0, targetWords: 30000, todayDay: 100, deadlineDay: 99,
    })).toMatchObject({
      state: "overdue", availableDays: 0, requiredPerDay: null,
    });
    expect(planWritingPace({
      currentWords: 500, targetWords: 0, todayDay: 100,
    })).toMatchObject({ state: "no-target", ratio: null, onTrack: null });
  });

  it("builds an exact day-by-day schedule over writing weekdays", () => {
    // Epoch day 0 = Thursday. Days 0..6, weekdays Mon-Fri (1-5):
    // Thu 0, Fri 1, Mon 4, Tue 5, Wed 6 -> 5 writing days.
    const { entries, issues } = paceSchedule({
      currentWords: 0, targetWords: 1002, todayDay: 0, deadlineDay: 6,
      writingWeekdays: [1, 2, 3, 4, 5],
    });
    expect(issues).toEqual([]);
    expect(entries.map((e) => e.day)).toEqual([0, 1, 4, 5, 6]);
    expect(entries.map((e) => e.weekday)).toEqual([4, 5, 1, 2, 3]);
    expect(entries.map((e) => e.words)).toEqual([201, 201, 200, 200, 200]);
    expect(entries[entries.length - 1].cumulativeWords).toBe(1002);
  });

  it("refuses passed deadlines and unbounded ranges", () => {
    expect(paceSchedule({
      currentWords: 0, targetWords: 100, todayDay: 10, deadlineDay: 9,
    }).issues[0].code).toBe("pace-deadline-passed");
    expect(paceSchedule({
      currentWords: 0, targetWords: 100, todayDay: 0, deadlineDay: 5000,
    }).issues[0].code).toBe("pace-range-too-long");
  });
});

describe("POV tracker", () => {
  it("sanitizes plans: dedupe, clamp, drop junk", () => {
    expect(sanitizePovPlan([
      { entityId: "mara", targetShare: 0.6, label: " Mara " },
      { entityId: "mara", targetShare: 0.9 },
      { entityId: "tomas", targetShare: 7 },
      { entityId: "", targetShare: 0.1 },
      "junk",
    ])).toEqual([
      { entityId: "mara", targetShare: 0.6, label: "Mara" },
      { entityId: "tomas", targetShare: 1 },
    ]);
  });

  it("measures planned vs actual share with chapter inheritance", () => {
    // s1 mara, s2 unset, s3 inherits tomas from c2, s4 mara, loose unset.
    const report = trackPovBalance(novelNodes(), {
      plan: [
        { entityId: "mara", targetShare: 0.5 },
        { entityId: "tomas", targetShare: 0.5 },
      ],
      wordsByNode: { s1: 1000, s2: 500, s3: 1000, s4: 1000, loose: 500 },
    });
    expect(report.basis).toBe("words");
    expect(report.sceneCount).toBe(5);
    expect(report.totalWords).toBe(4000);
    expect(report.unsetSceneIds).toEqual(["s2", "loose"]);
    const mara = report.entries.find((e) => e.entityId === "mara");
    expect(mara).toMatchObject({
      planned: true, targetShare: 0.5, sceneCount: 2, words: 2000,
      wordShare: 0.5, shareDelta: 0, expectedWords: 2000, wordDelta: 0,
      firstSceneIndex: 0, lastSceneIndex: 3, scenesSinceLast: 1,
      longestAbsenceScenes: 2, chapterIds: ["c1", "c2"],
    });
    const tomas = report.entries.find((e) => e.entityId === "tomas");
    expect(tomas).toMatchObject({
      sceneCount: 1, words: 1000, shareDelta: -0.25, wordDelta: -1000,
      scenesSinceLast: 2,
    });
    expect(report.nextPovDue).toEqual({
      entityId: "tomas", wordDelta: -1000, shareDelta: -0.25,
    });
    expect(report.dominantEntityId).toBe("mara");
    expect(report.entries[report.entries.length - 1].entityId).toBeNull();
    expect(report.chapterPov).toEqual([
      {
        chapterId: "c1", title: "C1", sceneCount: 2,
        counts: { mara: 1, "": 1 }, dominantEntityId: "mara",
      },
      {
        chapterId: "c2", title: "C2", sceneCount: 2,
        counts: { tomas: 1, mara: 1 }, dominantEntityId: "mara",
      },
    ]);
    expect(report.issues.map((i) => i.code)).toContain("pov-unset-scenes");
  });

  it("normalizes plan shares and falls back to scene basis", () => {
    const report = trackPovBalance(novelNodes(), {
      plan: [
        { entityId: "mara", targetShare: 0.75 },
        { entityId: "tomas", targetShare: 0.75 },
        { entityId: "ghost", targetShare: 0 },
      ],
    });
    expect(report.basis).toBe("scenes"); // no words supplied
    const mara = report.entries.find((e) => e.entityId === "mara");
    expect(mara?.targetShare).toBe(0.5); // 0.75 / 1.5
    expect(mara?.wordShare).toBeNull();
    const ghost = report.entries.find((e) => e.entityId === "ghost");
    expect(ghost).toMatchObject({ sceneCount: 0, scenesSinceLast: 5 });
    expect(report.issues.map((i) => i.code))
      .toContain("pov-planned-never-appears");
  });

  it("flags unplanned narrators", () => {
    const report = trackPovBalance(novelNodes(), {
      plan: [{ entityId: "mara", targetShare: 1 }],
    });
    const tomas = report.entries.find((e) => e.entityId === "tomas");
    expect(tomas?.planned).toBe(false);
    expect(report.issues.map((i) => i.code))
      .toContain("pov-unplanned-appears");
  });
});

describe("subplot threads", () => {
  const manyScenes = (): StoryNode[] => [
    node("c1", "chapter", null),
    ...Array.from({ length: 12 }, (_, i) =>
      node(`s${i + 1}`, "scene", "c1")),
  ];

  it("sanitizes threads/beats and dedupes", () => {
    const { threads, dropped } = sanitizeSubplotThreads([
      {
        id: "t1", title: "  The   debt ", status: "bogus",
        beats: [
          { id: "b1", nodeId: "s1", role: "Introduce", intensity: 42 },
          { id: "b1", nodeId: "s2" },
          { nodeId: "s3" },
          { id: "b2", nodeId: null },
        ],
      },
      { id: "t1" },
      { title: "no id" },
    ]);
    expect(dropped).toBe(2);
    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({ title: "The debt", status: "seeded" });
    expect(threads[0].beats).toEqual([
      { id: "b1", nodeId: "s1", role: "introduce", note: "", intensity: 10 },
      { id: "b2", nodeId: null, role: "beat", note: "", intensity: null },
    ]);
  });

  it("pure beat edits and lifecycle transitions", () => {
    const base = thread({
      id: "t1",
      beats: [
        { id: "b1", nodeId: "s1", role: "introduce", note: "", intensity: null },
        { id: "b2", nodeId: "s2", role: "escalate", note: "", intensity: null },
      ],
    });
    const added = addSubplotBeat(base, {
      id: "b3", nodeId: null, role: "resolve", note: "", intensity: 9,
    }, 1, 5000);
    expect(added.ok).toBe(true);
    if (added.ok) {
      expect(added.thread.beats.map((b) => b.id)).toEqual(["b1", "b3", "b2"]);
      expect(added.thread.updatedAt).toBe(5000);
    }
    expect(addSubplotBeat(base, base.beats[0])).toMatchObject({
      ok: false, reason: "duplicate-beat",
    });
    const moved = moveSubplotBeat(base, "b2", 0);
    expect(moved.ok && moved.thread.beats.map((b) => b.id))
      .toEqual(["b2", "b1"]);
    expect(removeSubplotBeat(base, "nope")).toMatchObject({
      ok: false, reason: "unknown-beat",
    });
    expect(transitionSubplotStatus(base, "resolved").ok).toBe(true);
    const resolved = { ...base, status: "resolved" as const };
    expect(transitionSubplotStatus(resolved, "seeded")).toMatchObject({
      ok: false, reason: "invalid-transition",
    });
    expect(transitionSubplotStatus(resolved, "active").ok).toBe(true);
    expect(transitionSubplotStatus(base, "active")).toMatchObject({
      ok: false, reason: "same-status",
    });
    // Originals are untouched.
    expect(base.beats.map((b) => b.id)).toEqual(["b1", "b2"]);
  });

  it("derives dormancy, span, gaps, and arc issues", () => {
    const nodes = manyScenes();
    const report = analyzeSubplotThreads([
      thread({
        id: "debt", status: "active", targetResolveNodeId: "s4",
        beats: [
          { id: "b1", nodeId: "s1", role: "introduce", note: "", intensity: 4 },
          { id: "b2", nodeId: "s3", role: "escalate", note: "", intensity: 8 },
          { id: "b3", nodeId: null, role: "resolve", note: "", intensity: null },
          { id: "b4", nodeId: "gone", role: "echo", note: "", intensity: null },
        ],
      }),
      thread({
        id: "romance", status: "resolved",
        beats: [
          { id: "b1", nodeId: "s10", role: "introduce", note: "", intensity: null },
          { id: "b2", nodeId: "s12", role: "resolve", note: "", intensity: null },
        ],
      }),
      thread({ id: "seed", status: "seeded", beats: [] }),
    ], nodes);
    const debt = report.threads.find((t) => t.threadId === "debt");
    expect(debt).toMatchObject({
      derivedState: "dormant-by-gap", // last beat s3, 9 scenes since
      beatCount: 4, placedBeatCount: 2, plannedBeatCount: 1,
      placedNodeIds: ["s1", "s3"], danglingNodeIds: ["gone"],
      firstSceneIndex: 0, lastSceneIndex: 2, spanScenes: 3,
      maxGapScenes: 1, scenesSinceLastBeat: 9, chapterIds: ["c1"],
      averageIntensity: 6, peakIntensity: 8,
    });
    const debtCodes = debt?.issues.map((i) => i.code) ?? [];
    expect(debtCodes).toContain("subplot-dangling-beat");
    expect(debtCodes).toContain("subplot-target-passed");
    expect(debtCodes).toContain("subplot-dormant-by-gap");
    const romance = report.threads.find((t) => t.threadId === "romance");
    expect(romance?.derivedState).toBe("resolved");
    expect(romance?.issues).toEqual([]);
    expect(report.countsByStatus).toMatchObject({
      active: 1, resolved: 1, seeded: 1, dormant: 0, abandoned: 0,
    });
    expect(report.dormantThreadIds).toEqual(["debt"]);
    expect(report.unresolvedThreadIds).toEqual(["debt", "seed"]);
    expect(report.openThreadIds).toEqual([]);
    expect(report.threadsByNode).toContainEqual(
      { nodeId: "s1", threadIds: ["debt"] });
  });

  it("flags resolve-before-introduce and resolved-without-beat", () => {
    const report = analyzeSubplotThreads([
      thread({
        id: "twist", status: "resolved",
        beats: [
          { id: "b1", nodeId: "s1", role: "resolve", note: "", intensity: null },
          { id: "b2", nodeId: "s2", role: "introduce", note: "", intensity: null },
        ],
      }),
      thread({ id: "quiet", status: "resolved", beats: [] }),
    ], novelNodes());
    expect(report.threads[0].issues.map((i) => i.code))
      .toContain("subplot-resolve-before-introduce");
    expect(report.threads[1].issues.map((i) => i.code))
      .toContain("subplot-resolved-without-resolve-beat");
  });
});

describe("timeline events", () => {
  const events = (): TimelineEvent[] => [
    event({
      id: "war", startDay: 0, endDay: 10, kind: "war",
      entityIds: ["mara"], nodeIds: ["s1"],
    }),
    event({
      id: "journey", startDay: 5, endDay: 7, kind: "journey",
      entityIds: ["mara", "tomas"], nodeIds: ["s2"],
    }),
    event({ id: "feast", startDay: 20, kind: "festival" }),
    event({
      id: "omen", startDay: -30, kind: "omen", certainty: "rumored",
    }),
  ];

  it("sanitizes events: clamp inverted end, defaults, dedupe", () => {
    const { events: clean, dropped } = sanitizeTimelineEvents([
      { id: "a", startDay: 5, endDay: 2, certainty: "bogus" },
      { id: "a", startDay: 9 },
      { id: "b" },
      { id: "c", startDay: "soon" },
    ]);
    expect(dropped).toBe(3);
    expect(clean).toHaveLength(1);
    expect(clean[0]).toMatchObject({
      id: "a", startDay: 5, endDay: 5, kind: "event",
      certainty: "confirmed", title: "Event",
    });
    expect(timelineEventDuration(clean[0])).toBe(0);
    expect(timelineEventDuration(events()[0])).toBe(10);
  });

  it("sorts deterministically and filters by range", () => {
    expect(sortTimelineEvents(events()).map((e) => e.id))
      .toEqual(["omen", "war", "journey", "feast"]);
    expect(timelineEventsInRange(events(), 6, 6).map((e) => e.id))
      .toEqual(["war", "journey"]);
    expect(timelineEventsInRange(events(), 6, 6, { startsWithin: true }))
      .toEqual([]);
    expect(timelineEventsInRange(events(), 20, -30).map((e) => e.id))
      .toEqual(["omen", "war", "journey", "feast"]);
  });

  it("reports span, overlaps, entity double-booking, gaps, lanes", () => {
    const report = analyzeTimelineEvents(events(), { nodes: novelNodes() });
    expect(report.span).toEqual({ startDay: -30, endDay: 20, days: 50 });
    expect(report.overlapCount).toBe(1);
    expect(report.overlaps[0]).toMatchObject({
      aId: "war", bId: "journey", overlapDays: 2,
      sharedEntityIds: ["mara"],
    });
    expect(report.entityOverlapCount).toBe(1);
    expect(report.issues.map((i) => i.code))
      .toContain("timeline-entity-overlap");
    expect(report.gaps).toEqual([
      {
        afterEventId: "omen", beforeEventId: "war",
        startDay: -30, endDay: 0, days: 30,
      },
      {
        afterEventId: "war", beforeEventId: "feast",
        startDay: 10, endDay: 20, days: 10,
      },
    ]);
    expect(report.laneCount).toBe(2);
    const laneOf = new Map(report.lanes.map((l) => [l.eventId, l.lane]));
    expect(laneOf.get("war")).not.toBe(laneOf.get("journey"));
    expect(laneOf.get("feast")).toBe(laneOf.get("omen"));
    expect(report.countsByKind).toMatchObject({ war: 1, journey: 1 });
    expect(report.countsByCertainty).toMatchObject({
      confirmed: 3, rumored: 1,
    });
    expect(report.unlinkedEventIds).toEqual(["omen", "feast"]);
    expect(report.danglingNodeIds).toEqual([]);
  });

  it("caps overlap pairs, honours gap threshold, flags dangling links", () => {
    const crowded = Array.from({ length: 6 }, (_, i) =>
      event({ id: `e${i}`, startDay: 0, endDay: 5, nodeIds: ["missing"] }));
    const report = analyzeTimelineEvents(crowded, {
      nodes: novelNodes(), maxPairs: 3, gapThresholdDays: 100,
    });
    expect(report.overlapCount).toBe(15);
    expect(report.overlaps).toHaveLength(3);
    expect(report.laneCount).toBe(6);
    expect(report.danglingNodeIds).toEqual(["missing"]);
    expect(report.issues.map((i) => i.code))
      .toContain("timeline-dangling-node");
    const gappy = analyzeTimelineEvents(events(), { gapThresholdDays: 15 });
    expect(gappy.gaps.map((g) => g.days)).toEqual([30]);
    expect(analyzeTimelineEvents([]).span).toBeNull();
  });

  it("flags hand-built inverted ranges instead of crashing", () => {
    const inverted: TimelineEvent = {
      ...event({ id: "x", startDay: 5 }), endDay: 1,
    };
    const report = analyzeTimelineEvents([inverted]);
    expect(report.issues.map((i) => i.code))
      .toContain("timeline-inverted-range");
    expect(report.span).toEqual({ startDay: 5, endDay: 5, days: 0 });
  });
});

describe("buildNovelDepthReport", () => {
  it("aggregates every section with a headline and merged issues", () => {
    const report = buildNovelDepthReport({
      nodes: novelNodes(),
      wordsByNode: { s1: 1500, s2: 2500, s3: 1000, s4: 1000 },
      totalGoal: 12000,
      povPlan: [
        { entityId: "mara", targetShare: 0.5 },
        { entityId: "tomas", targetShare: 0.5 },
      ],
      subplots: [thread({
        id: "debt",
        beats: [{
          id: "b1", nodeId: "s1", role: "introduce", note: "", intensity: null,
        }],
      })],
      timelineEvents: [
        event({ id: "war", startDay: 0, endDay: 3, nodeIds: ["s1"] }),
      ],
      pace: { todayDay: 100, deadlineDay: 109, dailyPaceWords: 1000 },
    });
    expect(report.headline).toMatchObject({
      chapterCount: 2, sceneCount: 5, totalSceneWords: 6000,
      totalGoal: 12000, scenesMet: 2, scenesWithGoals: 2,
      unsetPovScenes: 2, nextPovDueEntityId: "tomas",
      openSubplots: 1, unresolvedSubplots: 1,
      timelineEventCount: 1, timelineSpanDays: 3, entityOverlapCount: 0,
    });
    expect(report.pace).toMatchObject({
      remainingWords: 6000, requiredPerDay: 600, onTrack: true,
    });
    expect(report.issues.map((i) => i.code)).toContain("pov-unset-scenes");
  });

  it("works with only nodes (all planning inputs optional)", () => {
    const report = buildNovelDepthReport({ nodes: novelNodes() });
    expect(report.pace).toBeNull();
    expect(report.subplots.threads).toEqual([]);
    expect(report.timeline.events).toEqual([]);
    expect(report.headline.totalGoal).toBe(4000); // c1's existing goal
  });
});
