// Wave6 lane4 tests: foundation goals/sessions — writer-chosen
// process goals, cumulative days, session intention + park note,
// no-guilt copy audit, private-plaintext guard. Pure model, injected
// clocks, in-memory store.

import { describe, expect, it } from "vitest";
import {
  activeSessionFor,
  addDaysToGoalDateKey,
  addProcessGoal,
  allGoalProgress,
  createGoalsState,
  createProcessGoal,
  cumulativeDaysSummary,
  diffGoalDateKeys,
  dismissGoalInvitation,
  endWritingSession,
  GOAL_INVITATION_COPY,
  GOALS_STORE_KEY,
  goalDateKey,
  GoalsPrivacyError,
  GoalsStateStore,
  hasPrivateSessions,
  isGoalDateKey,
  latestParkNote,
  MAX_INTENTION_LENGTH,
  normalizeGoalsState,
  parseGoalsState,
  pauseProcessGoal,
  processGoalProgress,
  processUnitLabel,
  recordWritingSession,
  resumeProcessGoal,
  retireProcessGoal,
  serializeGoalsState,
  sessionIntentionToShow,
  sessionSummaryLabel,
  setGoalPreferences,
  shouldShowGoalInvitation,
  startWritingSession,
  updateActiveSession,
  updateProcessGoal,
  weekStartGoalDateKey,
  withoutPrivateSessions,
  type GoalsState,
  type ProcessGoal,
  type WritingSessionRecord,
} from "../src/foundation/goals";
import { createMemoryFoundationStore } from "../src/foundation/migrations";

const TZ = "America/New_York";
// 2026-12-28 is a Monday; 17:00Z is noon EST.
const MON = Date.UTC(2026, 11, 28, 17);
const DAY = 86_400_000;

function makeGoal(overrides: Partial<ProcessGoal> = {}): ProcessGoal {
  const result = createProcessGoal(
    {
      id: overrides.id ?? "goal-1",
      documentId: overrides.documentId ?? null,
      kind: overrides.kind ?? "sessions",
      target: overrides.target ?? 10,
      cadence: overrides.cadence ?? "overall",
      deadlineDateKey: overrides.deadlineDateKey ?? null,
      writingDaysPerWeek: overrides.writingDaysPerWeek ?? null,
      intention: overrides.intention ?? null,
    },
    overrides.createdAt ?? MON - 30 * DAY,
  );
  if (!result.ok) throw new Error(result.errors.join("; "));
  return { ...result.goal, state: overrides.state ?? "active" };
}

function sessionRecord(
  overrides: Partial<WritingSessionRecord> = {},
): WritingSessionRecord {
  return {
    id: "s-1",
    documentId: "doc-1",
    dateKey: "2026-12-28",
    startedAt: MON,
    endedAt: MON + 25 * 60_000,
    minutes: 25,
    scenes: 0,
    bars: 0,
    words: 0,
    intention: null,
    parkNote: null,
    isPrivate: false,
    ...overrides,
  };
}

function stateWithSessions(
  sessions: WritingSessionRecord[],
  overrides: Partial<GoalsState> = {},
): GoalsState {
  let state: GoalsState = { ...createGoalsState(MON), ...overrides };
  for (const session of sessions) state = recordWritingSession(state, session, MON);
  return state;
}

/* ---------------- calendar-day helpers ---------------- */

describe("goal date keys", () => {
  it("validates real calendar dates only", () => {
    expect(isGoalDateKey("2026-12-28")).toBe(true);
    expect(isGoalDateKey("2028-02-29")).toBe(true); // leap year
    expect(isGoalDateKey("2026-02-29")).toBe(false);
    expect(isGoalDateKey("2026-13-01")).toBe(false);
    expect(isGoalDateKey("12/28/2026")).toBe(false);
    expect(isGoalDateKey(null)).toBe(false);
  });

  it("adds/diffs calendar days across DST and year boundaries", () => {
    // US DST springs forward 2026-03-08, falls back 2026-11-01:
    // calendar math is unaffected either way.
    expect(addDaysToGoalDateKey("2026-03-07", 1)).toBe("2026-03-08");
    expect(addDaysToGoalDateKey("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDaysToGoalDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffGoalDateKeys("2026-12-28", "2027-01-03")).toBe(6);
    expect(diffGoalDateKeys("2027-01-03", "2026-12-28")).toBe(-6);
    expect(addDaysToGoalDateKey("nope", 1)).toBe("");
  });

  it("weeks run Monday to Sunday", () => {
    expect(weekStartGoalDateKey("2026-12-28")).toBe("2026-12-28"); // Mon
    expect(weekStartGoalDateKey("2027-01-03")).toBe("2026-12-28"); // Sun
    expect(weekStartGoalDateKey("2026-12-27")).toBe("2026-12-21"); // prior Sun
  });

  it("takes the local day in the writer's zone; travel changes the key, not history", () => {
    const instant = Date.UTC(2026, 11, 29, 2, 30); // Dec 28 21:30 EST, Dec 29 in Tokyo
    expect(goalDateKey(instant, TZ)).toBe("2026-12-28");
    expect(goalDateKey(instant, "Asia/Tokyo")).toBe("2026-12-29");
    // Spring-forward morning still lands on the right local day.
    expect(goalDateKey(Date.UTC(2026, 2, 8, 12), TZ)).toBe("2026-03-08");
    expect(goalDateKey(Number.NaN, TZ)).toBe("");
    expect(isGoalDateKey(goalDateKey(MON, "Not/AZone"))).toBe(true); // falls back
  });
});

/* ---------------- opt-in creation + invitation ---------------- */

describe("writer-chosen goals (opt-in, no defaults)", () => {
  it("starts empty and opted out of every motivational surface", () => {
    const state = createGoalsState(MON);
    expect(state.goals).toEqual([]);
    expect(state.showIntentionAtSessionStart).toBe(false);
    expect(state.countPrivateDocuments).toBe(false);
    expect(shouldShowGoalInvitation(state)).toBe(true);
  });

  it("dismissing the invitation is permanent and idempotent", () => {
    const dismissed = dismissGoalInvitation(createGoalsState(MON), MON);
    expect(shouldShowGoalInvitation(dismissed)).toBe(false);
    expect(dismissGoalInvitation(dismissed, MON + DAY)).toBe(dismissed);
    // Having chosen a goal also silences the invitation.
    const withGoal = addProcessGoal(createGoalsState(MON), makeGoal(), MON);
    expect(shouldShowGoalInvitation(withGoal)).toBe(false);
  });

  it("validates writer input without substituting defaults", () => {
    expect(createProcessGoal({ id: "g", kind: "bars", target: 0 }, MON).ok).toBe(false);
    expect(createProcessGoal({ id: "g", kind: "bars", target: -4 }, MON).ok).toBe(false);
    expect(
      createProcessGoal(
        { id: "g", kind: "bars", target: 4, deadlineDateKey: "2026-02-30" },
        MON,
      ).ok,
    ).toBe(false);
    expect(
      createProcessGoal(
        { id: "g", kind: "bars", target: 4, writingDaysPerWeek: 9 },
        MON,
      ).ok,
    ).toBe(false);
    const ok = createProcessGoal(
      {
        id: "g",
        kind: "bars",
        target: 4,
        cadence: "per-session",
        intention: "  after dinner, four bars  ",
      },
      MON,
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.goal.intention).toBe("after dinner, four bars");
      expect(ok.goal.state).toBe("active");
      expect(ok.goal.documentId).toBeNull();
    }
  });

  it("lifecycle: pause/resume/retire, invalid transitions are no-ops", () => {
    let state = addProcessGoal(createGoalsState(MON), makeGoal(), MON);
    state = pauseProcessGoal(state, "goal-1", MON);
    expect(state.goals[0].state).toBe("paused");
    expect(pauseProcessGoal(state, "goal-1", MON)).toBe(state);
    state = resumeProcessGoal(state, "goal-1", MON);
    expect(state.goals[0].state).toBe("active");
    state = retireProcessGoal(state, "goal-1", MON);
    expect(state.goals[0].state).toBe("retired");
    // Retired is terminal for this record.
    expect(resumeProcessGoal(state, "goal-1", MON)).toBe(state);
    expect(pauseProcessGoal(state, "missing", MON)).toBe(state);
  });

  it("add refuses duplicate ids; update edits terms, rejects unusable patches", () => {
    let state = addProcessGoal(createGoalsState(MON), makeGoal(), MON);
    expect(addProcessGoal(state, makeGoal(), MON)).toBe(state);
    state = updateProcessGoal(
      state,
      "goal-1",
      { target: 20, deadlineDateKey: "2027-01-31", writingDaysPerWeek: 3 },
      MON,
    );
    expect(state.goals[0].target).toBe(20);
    expect(state.goals[0].deadlineDateKey).toBe("2027-01-31");
    expect(updateProcessGoal(state, "goal-1", { target: 0 }, MON)).toBe(state);
    state = updateProcessGoal(state, "goal-1", { deadlineDateKey: null }, MON);
    expect(state.goals[0].deadlineDateKey).toBeNull();
  });

  it("preferences are explicit opt-ins", () => {
    const state = setGoalPreferences(
      createGoalsState(MON),
      { showIntentionAtSessionStart: true },
      MON,
    );
    expect(state.showIntentionAtSessionStart).toBe(true);
    expect(state.countPrivateDocuments).toBe(false);
  });
});

/* ---------------- sessions: intention + park note ---------------- */

describe("sessions", () => {
  it("starts with an optional intention, capped and trimmed", () => {
    const { state, session, started } = startWritingSession(
      createGoalsState(MON),
      {
        id: "s-1",
        documentId: "doc-1",
        intention: `  ${"x".repeat(MAX_INTENTION_LENGTH + 50)}  `,
        timeZone: TZ,
      },
      MON,
    );
    expect(started).toBe(true);
    expect(session.dateKey).toBe("2026-12-28");
    expect(session.intention).toHaveLength(MAX_INTENTION_LENGTH);
    expect(state.cumulativeDayKeys).toEqual(["2026-12-28"]);
  });

  it("starting again for the same document returns the live session (no double count)", () => {
    const first = startWritingSession(
      createGoalsState(MON),
      { id: "s-1", documentId: "doc-1", timeZone: TZ },
      MON,
    );
    const second = startWritingSession(
      first.state,
      { id: "s-2", documentId: "doc-1", timeZone: TZ },
      MON + 60_000,
    );
    expect(second.started).toBe(false);
    expect(second.session.id).toBe("s-1");
    expect(second.state.sessions).toHaveLength(1);
    // A different document may have its own live session.
    const other = startWritingSession(
      first.state,
      { id: "s-3", documentId: "doc-2", timeZone: TZ },
      MON,
    );
    expect(other.started).toBe(true);
    expect(activeSessionFor(other.state, "doc-2")?.id).toBe("s-3");
  });

  it("intention shows at start only when the writer opted in", () => {
    const { state, session } = startWritingSession(
      createGoalsState(MON),
      { id: "s-1", documentId: "doc-1", intention: "finish this hook", timeZone: TZ },
      MON,
    );
    expect(sessionIntentionToShow(state, session)).toBeNull();
    const optedIn = setGoalPreferences(
      state,
      { showIntentionAtSessionStart: true },
      MON,
    );
    expect(sessionIntentionToShow(optedIn, session)).toBe("finish this hook");
    const ended = endWritingSession(optedIn, "s-1", {}, MON + 10 * 60_000);
    expect(sessionIntentionToShow(ended.state, ended.session)).toBeNull();
  });

  it("ends with derived minutes, counts, park note, and a quiet summary", () => {
    const { state } = startWritingSession(
      createGoalsState(MON),
      {
        id: "s-1",
        documentId: "doc-1",
        intention: "finish this hook",
        timeZone: TZ,
      },
      MON,
    );
    const live = updateActiveSession(state, "s-1", { bars: 12 }, MON + 5 * 60_000);
    const ended = endWritingSession(
      live,
      "s-1",
      { parkNote: "  bridge next: answer the hook  " },
      MON + 25 * 60_000,
    );
    expect(ended.session?.minutes).toBe(25);
    expect(ended.session?.bars).toBe(12);
    expect(ended.session?.parkNote).toBe("bridge next: answer the hook");
    expect(ended.summary).toBe(
      "25 minutes · 12 bars explored · intention: finish this hook",
    );
    expect(latestParkNote(ended.state, "doc-1")).toEqual({
      note: "bridge next: answer the hook",
      sessionId: "s-1",
      at: MON + 25 * 60_000,
    });
    expect(latestParkNote(ended.state, "doc-2")).toBeNull();
    // Ending again is a no-op; ended sessions are history.
    const again = endWritingSession(ended.state, "s-1", { bars: 99 }, MON + DAY);
    expect(again.state).toBe(ended.state);
    expect(updateActiveSession(ended.state, "s-1", { bars: 99 }, MON)).toBe(ended.state);
    expect(endWritingSession(ended.state, "missing", {}, MON).session).toBeNull();
  });

  it("a session past midnight keeps its start day; writer minutes win over elapsed", () => {
    const lateNight = Date.UTC(2026, 11, 29, 4, 30); // Dec 28 23:30 EST
    const { state, session } = startWritingSession(
      createGoalsState(lateNight),
      { id: "s-1", documentId: "doc-1", timeZone: TZ },
      lateNight,
    );
    expect(session.dateKey).toBe("2026-12-28");
    const ended = endWritingSession(state, "s-1", { minutes: 40 }, lateNight + 90 * 60_000);
    expect(ended.session?.dateKey).toBe("2026-12-28");
    expect(ended.session?.minutes).toBe(40);
    expect(ended.state.cumulativeDayKeys).toEqual(["2026-12-28"]);
  });

  it("summary omits zeroes, names trims honestly, counts an empty session", () => {
    expect(sessionSummaryLabel(sessionRecord({ minutes: 0 }))).toBe("A session, counted");
    expect(sessionSummaryLabel(sessionRecord({ minutes: 1, words: -30 }))).toBe(
      "1 minute · 30 words trimmed",
    );
    expect(processUnitLabel("bars", 1)).toBe("1 bar explored");
  });
});

/* ---------------- cumulative days ---------------- */

describe("cumulative writing days", () => {
  const sessions = [
    sessionRecord({ id: "a", dateKey: "2025-06-15", startedAt: MON - 560 * DAY }),
    sessionRecord({ id: "b", dateKey: "2026-12-21", startedAt: MON - 7 * DAY }),
    sessionRecord({ id: "c", dateKey: "2026-12-28", startedAt: MON }),
    sessionRecord({ id: "d", dateKey: "2026-12-28", startedAt: MON + 3_600_000 }),
    sessionRecord({ id: "e", dateKey: "2027-01-05", startedAt: MON + 8 * DAY }),
  ];

  it("counts distinct days cumulatively; gaps and quiet weeks subtract nothing", () => {
    const state = stateWithSessions(sessions);
    const summary = cumulativeDaysSummary(state, { todayKey: "2026-12-28" });
    expect(summary.totalDays).toBe(3);
    expect(summary.totalSessions).toBe(4);
    expect(summary.daysThisWeek).toBe(1);
    expect(summary.daysThisMonth).toBe(2);
    expect(summary.daysThisYear).toBe(2);
    expect(summary.firstDayKey).toBe("2025-06-15");
    expect(summary.lastDayKey).toBe("2026-12-28");
    expect(summary.milestoneReached).toBe(3);
    expect(summary.nextMilestone).toBe(7);
    expect(summary.futureSessions).toBe(1);
    expect(summary.message).toMatch(/stays counted/);
    // Months later, with no new writing, the count is unchanged
    // (the future-dated session has simply arrived by then).
    const later = cumulativeDaysSummary(state, { todayKey: "2027-06-01" });
    expect(later.totalDays).toBe(4);
    expect(later.daysThisWeek).toBe(0);
  });

  it("day keys survive session-record pruning: the count cannot shrink", () => {
    const state = stateWithSessions(sessions);
    const pruned = normalizeGoalsState({ ...state, sessions: [] });
    expect(cumulativeDaysSummary(pruned, { todayKey: "2026-12-28" }).totalDays).toBe(3);
  });

  it("private days are excluded by default and counted only on opt-in", () => {
    const state = stateWithSessions([
      sessionRecord({ id: "pub", dateKey: "2026-12-28" }),
      sessionRecord({
        id: "priv",
        dateKey: "2026-12-27",
        startedAt: MON - DAY,
        isPrivate: true,
      }),
    ]);
    const byDefault = cumulativeDaysSummary(state, { todayKey: "2026-12-28" });
    expect(byDefault.totalDays).toBe(1);
    expect(byDefault.totalSessions).toBe(1);
    expect(byDefault.includesPrivate).toBe(false);
    const optedIn = cumulativeDaysSummary(
      setGoalPreferences(state, { countPrivateDocuments: true }, MON),
      { todayKey: "2026-12-28" },
    );
    expect(optedIn.totalDays).toBe(2);
    expect(optedIn.totalSessions).toBe(2);
  });

  it("empty state invites without pressure", () => {
    const summary = cumulativeDaysSummary(createGoalsState(MON), {
      todayKey: "2026-12-28",
    });
    expect(summary.totalDays).toBe(0);
    expect(summary.milestoneReached).toBeNull();
    expect(summary.message).toMatch(/whenever it comes/);
  });
});

/* ---------------- goal progress ---------------- */

describe("process goal progress", () => {
  it("overall counts from goal creation onward, in document scope", () => {
    const goal = makeGoal({ kind: "bars", target: 20, documentId: "doc-1" });
    const state = stateWithSessions(
      [
        // Before the goal existed: not retroactively claimed.
        sessionRecord({ id: "old", bars: 50, startedAt: goal.createdAt - DAY, dateKey: "2026-11-27" }),
        sessionRecord({ id: "a", bars: 8 }),
        sessionRecord({ id: "b", bars: 4, documentId: "doc-2" }), // other doc
        sessionRecord({ id: "c", bars: 6, startedAt: MON + DAY, dateKey: "2026-12-29" }),
      ],
      { goals: [goal] },
    );
    const progress = processGoalProgress(state, goal, { todayKey: "2026-12-29", now: MON + DAY });
    expect(progress.amount).toBe(14);
    expect(progress.remaining).toBe(6);
    expect(progress.percent).toBe(70);
    expect(progress.met).toBe(false);
    expect(progress.label).toMatch(/14 bars explored of 20 bars explored so far/);
    // A global goal counts every document.
    const global = makeGoal({ id: "g2", kind: "bars", target: 20 });
    expect(
      processGoalProgress(state, global, { todayKey: "2026-12-29", now: MON + DAY }).amount,
    ).toBe(18);
  });

  it("per-week uses the Mon–Sun window; future sessions are held out", () => {
    const goal = makeGoal({ kind: "sessions", target: 3, cadence: "per-week" });
    const state = stateWithSessions(
      [
        sessionRecord({ id: "sun", dateKey: "2026-12-27", startedAt: MON - DAY }),
        sessionRecord({ id: "mon", dateKey: "2026-12-28" }),
        sessionRecord({ id: "wed", dateKey: "2026-12-30", startedAt: MON + 2 * DAY }),
        sessionRecord({ id: "fri", dateKey: "2027-01-01", startedAt: MON + 4 * DAY }),
      ],
      { goals: [goal] },
    );
    const progress = processGoalProgress(state, goal, {
      todayKey: "2026-12-30",
      now: MON + 2 * DAY,
    });
    expect(progress.amount).toBe(2);
    expect(progress.windowLabel).toBe("this week");
    expect(progress.label).toMatch(/2 sessions of 3 sessions this week/);
  });

  it("per-session reads the live session, minutes included", () => {
    const goal = makeGoal({ kind: "minutes", target: 25, cadence: "per-session" });
    const { state } = startWritingSession(
      { ...createGoalsState(MON), goals: [goal] },
      { id: "s-1", documentId: "doc-1", timeZone: TZ },
      MON,
    );
    const progress = processGoalProgress(state, goal, {
      todayKey: "2026-12-28",
      now: MON + 25 * 60_000,
    });
    expect(progress.amount).toBe(25);
    expect(progress.met).toBe(true);
    expect(progress.windowLabel).toBe("this session");
    expect(progress.label).toMatch(/Goal met: 25 minutes this session/);
  });

  it("words net honestly: raw can be negative, display floors at zero", () => {
    const goal = makeGoal({ kind: "words", target: 500 });
    const state = stateWithSessions(
      [sessionRecord({ id: "a", words: -120 })],
      { goals: [goal] },
    );
    const progress = processGoalProgress(state, goal, { todayKey: "2026-12-28", now: MON });
    expect(progress.rawAmount).toBe(-120);
    expect(progress.amount).toBe(0);
    expect(progress.remaining).toBe(500);
  });

  it("paused and retired goals keep their counted progress in the label", () => {
    const sessions = [sessionRecord({ id: "a", bars: 5 })];
    const paused = makeGoal({ kind: "bars", target: 10, state: "paused" });
    const retired = makeGoal({ id: "g2", kind: "bars", target: 10, state: "retired" });
    const state = stateWithSessions(sessions, { goals: [paused, retired] });
    const [p, r] = allGoalProgress(state, { todayKey: "2026-12-28", now: MON });
    expect(p.amount).toBe(5);
    expect(p.label).toMatch(/Paused at 5 bars explored/);
    expect(p.label).toMatch(/stays counted/);
    expect(r.label).toMatch(/Retired at 5 bars explored/);
  });

  it("private sessions do not count toward a goal unless opted in", () => {
    const goal = makeGoal({ kind: "sessions", target: 2 });
    const state = stateWithSessions(
      [sessionRecord({ id: "priv", isPrivate: true })],
      { goals: [goal] },
    );
    expect(
      processGoalProgress(state, goal, { todayKey: "2026-12-28", now: MON }).amount,
    ).toBe(0);
    expect(
      processGoalProgress(state, goal, {
        todayKey: "2026-12-28",
        now: MON,
        includePrivate: true,
      }).amount,
    ).toBe(1);
  });
});

/* ---------------- pace ---------------- */

describe("honest pace math", () => {
  function paceGoal(overrides: Partial<ProcessGoal> = {}): ProcessGoal {
    return makeGoal({
      kind: "words",
      target: 90,
      deadlineDateKey: "2027-01-03", // 6 calendar days after Dec 28
      ...overrides,
    });
  }

  it("days-per-week rhythm: rest days are planned, not owed", () => {
    const goal = paceGoal({ writingDaysPerWeek: 3 });
    const state = { ...createGoalsState(MON), goals: [goal] };
    const progress = processGoalProgress(state, goal, { todayKey: "2026-12-28", now: MON });
    // Inclusive span 7 days at 3/week ≈ 3 writing days; 90/3 = 30.
    expect(progress.pace?.calendarDaysLeft).toBe(6);
    expect(progress.pace?.writingDaysLeft).toBe(3);
    expect(progress.pace?.perWritingDay).toBe(30);
    expect(progress.pace?.label).toMatch(/About 30 words per writing day/);
    expect(progress.pace?.label).toMatch(/3-day-a-week rhythm/);
  });

  it("without a rhythm, pace spreads over calendar days", () => {
    const goal = paceGoal({ target: 70 });
    const state = { ...createGoalsState(MON), goals: [goal] };
    const pace = processGoalProgress(state, goal, { todayKey: "2026-12-28", now: MON }).pace;
    expect(pace?.writingDaysLeft).toBe(7);
    expect(pace?.perWritingDay).toBe(10);
  });

  it("deadline today and deadline passed are neutral restatements", () => {
    const goal = paceGoal();
    const state = { ...createGoalsState(MON), goals: [goal] };
    const today = processGoalProgress(state, goal, { todayKey: "2027-01-03", now: MON }).pace;
    expect(today?.calendarDaysLeft).toBe(0);
    expect(today?.deadlinePassed).toBe(false);
    expect(today?.label).toMatch(/Today is the date you picked/);
    const passed = processGoalProgress(state, goal, { todayKey: "2027-01-10", now: MON }).pace;
    expect(passed?.deadlinePassed).toBe(true);
    expect(passed?.label).toMatch(/The date you picked has passed/);
    expect(passed?.label).toMatch(/choose a new date, or retire it/);
  });

  it("already met: pace is zero and quiet", () => {
    const goal = paceGoal({ target: 50 });
    const state = stateWithSessions([sessionRecord({ id: "a", words: 80 })], {
      goals: [goal],
    });
    const progress = processGoalProgress(state, goal, { todayKey: "2026-12-28", now: MON });
    expect(progress.met).toBe(true);
    expect(progress.pace?.perWritingDay).toBe(0);
    expect(progress.label).toMatch(/Goal met: 80 words so far/);
  });

  it("no deadline or non-overall cadence means no pace figure", () => {
    const weekly = makeGoal({ cadence: "per-week", deadlineDateKey: "2027-01-03" });
    const state = { ...createGoalsState(MON), goals: [weekly] };
    expect(
      processGoalProgress(state, weekly, { todayKey: "2026-12-28", now: MON }).pace,
    ).toBeNull();
  });
});

/* ---------------- normalization, store, privacy ---------------- */

describe("normalization + persistence", () => {
  it("corrupt input degrades to an empty opted-out state, never throws", () => {
    for (const raw of [null, undefined, 42, "x", [], { goals: "no" }]) {
      const state = normalizeGoalsState(raw);
      expect(state.goals).toEqual([]);
      expect(state.sessions).toEqual([]);
      expect(state.countPrivateDocuments).toBe(false);
    }
    expect(parseGoalsState("{not json").state.goals).toEqual([]);
    expect(parseGoalsState(null).state.goals).toEqual([]);
  });

  it("drops unusable records, dedupes ids, repairs impossible ends", () => {
    const state = normalizeGoalsState({
      goals: [
        { id: "g", kind: "bars", target: 4 },
        { id: "g", kind: "words", target: 9 }, // duplicate id: first wins
        { id: "bad", kind: "pages", target: 4 },
        { id: "bad2", kind: "bars", target: 0 },
      ],
      sessions: [
        sessionRecord({ id: "a", endedAt: MON - 1000 }), // end before start
        sessionRecord({ id: "a" }), // duplicate
        { id: "b", dateKey: "2026-02-30" }, // impossible day
      ],
      invitationDismissedAt: MON,
      futureField: { kept: true },
    });
    expect(state.goals).toHaveLength(1);
    expect(state.goals[0].kind).toBe("bars");
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0].endedAt).toBeNull();
    expect(state.invitationDismissedAt).toBe(MON);
    // Session days union into cumulative keys even if keys were absent.
    expect(state.cumulativeDayKeys).toEqual(["2026-12-28"]);
  });

  it("unknown top-level fields from a newer build survive a round-trip", () => {
    const store = createMemoryFoundationStore({
      [GOALS_STORE_KEY]: JSON.stringify({
        ...createGoalsState(MON),
        futureField: { kept: true },
      }),
    });
    const goals = new GoalsStateStore(store);
    goals.save(addProcessGoal(goals.load(), makeGoal(), MON));
    const raw = JSON.parse(store.snapshot()[GOALS_STORE_KEY]) as Record<string, unknown>;
    expect(raw.futureField).toEqual({ kept: true });
    expect(goals.load().goals).toHaveLength(1);
  });

  it("plaintext refuses private sessions; envelope accepts; projection strips", () => {
    const state = stateWithSessions([
      sessionRecord({ id: "pub" }),
      sessionRecord({
        id: "priv",
        dateKey: "2026-12-27",
        startedAt: MON - DAY,
        isPrivate: true,
        intention: "a private intention",
        parkNote: "a private next move",
      }),
    ]);
    expect(hasPrivateSessions(state)).toBe(true);
    expect(() => serializeGoalsState(state, "plaintext")).toThrow(GoalsPrivacyError);
    expect(serializeGoalsState(state, "private-envelope")).toContain("a private intention");

    const projected = withoutPrivateSessions(state);
    expect(hasPrivateSessions(projected)).toBe(false);
    expect(projected.privateDayKeys).toEqual([]);
    expect(projected.cumulativeDayKeys).toEqual(["2026-12-28"]);
    expect(serializeGoalsState(projected, "plaintext")).not.toContain("private intention");

    const plaintext = new GoalsStateStore(createMemoryFoundationStore());
    expect(() => plaintext.save(state)).toThrow(GoalsPrivacyError);
    const envelope = new GoalsStateStore(createMemoryFoundationStore(), "private-envelope");
    envelope.save(state);
    expect(envelope.load().sessions).toHaveLength(2);
  });

  it("plaintext load strips private sessions it somehow contains", () => {
    const state = stateWithSessions([
      sessionRecord({ id: "priv", isPrivate: true, parkNote: "secret cue" }),
    ]);
    const store = createMemoryFoundationStore({
      [GOALS_STORE_KEY]: serializeGoalsState(state, "private-envelope"),
    });
    const loaded = new GoalsStateStore(store).load();
    expect(loaded.sessions).toEqual([]);
    expect(JSON.stringify(loaded)).not.toContain("secret cue");
  });
});

/* ---------------- no-guilt copy audit ---------------- */

describe("no-guilt copy audit", () => {
  it("no loss framing in any label this module produces", () => {
    const banned =
      /\b(failed|failure|missed|behind|broken|break|lost|lose|streak|overdue|lazy|guilt|shame|should have|falling short|catch up)\b/i;
    const copy: string[] = [
      GOAL_INVITATION_COPY.title,
      GOAL_INVITATION_COPY.body,
      GOAL_INVITATION_COPY.acceptLabel,
      GOAL_INVITATION_COPY.dismissLabel,
    ];

    const goalStates: ProcessGoal[] = [
      makeGoal({ id: "a", kind: "bars", target: 10 }),
      makeGoal({ id: "b", kind: "minutes", target: 25, cadence: "per-session" }),
      makeGoal({ id: "c", kind: "sessions", target: 3, cadence: "per-week" }),
      makeGoal({ id: "d", kind: "words", target: 90, deadlineDateKey: "2027-01-03", writingDaysPerWeek: 3 }),
      makeGoal({ id: "e", kind: "scenes", target: 2, state: "paused" }),
      makeGoal({ id: "f", kind: "scenes", target: 2, state: "retired" }),
    ];
    // Empty, partial, met, deadline-today, and deadline-passed views.
    for (const todayKey of ["2026-12-28", "2027-01-03", "2027-02-01"]) {
      const empty = { ...createGoalsState(MON), goals: goalStates };
      for (const p of allGoalProgress(empty, { todayKey, now: MON })) {
        copy.push(p.label, p.pace?.label ?? "");
      }
      const busy = stateWithSessions(
        [sessionRecord({ id: "s", bars: 12, scenes: 2, words: 200, minutes: 30 })],
        { goals: goalStates },
      );
      for (const p of allGoalProgress(busy, { todayKey, now: MON })) {
        copy.push(p.label, p.pace?.label ?? "");
      }
      copy.push(cumulativeDaysSummary(empty, { todayKey }).message);
      copy.push(cumulativeDaysSummary(busy, { todayKey }).message);
    }
    copy.push(sessionSummaryLabel(sessionRecord({ minutes: 0 })));
    copy.push(sessionSummaryLabel(sessionRecord({ words: -50 })));
    copy.push(new GoalsPrivacyError().message);

    for (const line of copy) {
      expect(line, line).not.toMatch(banned);
      expect(line, line).not.toContain("!");
    }
    expect(copy.length).toBeGreaterThan(40);
  });
});
