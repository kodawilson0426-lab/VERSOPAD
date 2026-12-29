/*
 * Session health (wave 19, lane 8): descriptive layer over session
 * records — open-session liveness and honest recovery, record
 * consistency, duplicates, wall-clock overlap, completeness. The
 * properties under test are the ones a panel would rely on:
 *
 *   - An open session is only "left behind" on a quiet activity
 *     stamp; duration alone never proves it, and the suggested end
 *     is the last recorded activity, never an invented "now".
 *   - Absent is not open and unknown is not zero: a record with no
 *     end and no in-progress flag has an unknown end.
 *   - Duplicate copies and unreadable intervals never enter
 *     duration totals; overlap is reported, not merged away.
 *   - Private sessions count in aggregate but are never listed,
 *     and writer text / document ids never come back.
 *   - Copy describes records, never the writer: no score, streak,
 *     or overdue/failed/at-risk framing.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SESSION_DURATION_TOLERANCE_MS,
  DEFAULT_SESSION_LONG_MS,
  DEFAULT_SESSION_QUIET_AFTER_MS,
  DEFAULT_SESSION_STALE_OPEN_AFTER_MS,
  SESSION_CLOCK_SKEW_TOLERANCE_MS,
  SESSION_HEALTH_KINDS,
  SESSION_ISSUE_CODES,
  describeSessionHealth,
  describeSessionRecord,
  formatSessionAge,
  formatSessionAgeShort,
  formatSessionDuration,
  normalizeSessionKind,
  normalizeSessionRecord,
  parseSessionTime,
  resolveSessionHealthThresholds,
  sessionIssueLabel,
  sessionKindLabel,
  summarizeSessionHistory,
  type SessionRecordInput,
} from "../src/foundation/sessionHealth";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function closed(
  overrides: Partial<SessionRecordInput> = {},
): SessionRecordInput {
  return {
    id: "s-1",
    documentId: "doc-1",
    kind: "writing",
    dateKey: "2026-12-29",
    startedAt: NOW - 2 * HOUR,
    endedAt: NOW - HOUR,
    minutes: 60,
    words: 300,
    scenes: 1,
    bars: 0,
    intention: "finish the bridge",
    parkNote: null,
    isPrivate: false,
    ...overrides,
  };
}

function open(overrides: Partial<SessionRecordInput> = {}): SessionRecordInput {
  return {
    id: "s-open",
    documentId: "doc-1",
    kind: "writing",
    dateKey: "2026-12-29",
    startedAt: NOW - HOUR,
    endedAt: null,
    minutes: 0,
    words: 0,
    isPrivate: false,
    ...overrides,
  };
}

function codes(record: { issues: { code: string }[] }): string[] {
  return record.issues.map((entry) => entry.code);
}

describe("time and duration formatting", () => {
  it("parses the app's time spellings and rejects non-dates", () => {
    expect(parseSessionTime(NOW)).toBe(NOW);
    expect(parseSessionTime(new Date(NOW).toISOString())).toBe(NOW);
    expect(parseSessionTime(new Date(NOW))).toBe(NOW);
    expect(parseSessionTime(0)).toBeNull();
    expect(parseSessionTime("1234567890")).toBeNull();
    expect(parseSessionTime("last tuesday")).toBeNull();
    expect(parseSessionTime(null)).toBeNull();
  });

  it("formats ages and durations in writer terms", () => {
    expect(formatSessionAge(2 * HOUR)).toBe("2 hours ago");
    expect(formatSessionAge(-2 * HOUR)).toBe("in 2 hours");
    expect(formatSessionAge(null)).toBe("never");
    expect(formatSessionAgeShort(3 * DAY)).toBe("3d ago");
    expect(formatSessionDuration(null)).toBe("unknown duration");
    expect(formatSessionDuration(-5)).toBe("unknown duration");
    expect(formatSessionDuration(500)).toBe("under a second");
    expect(formatSessionDuration(45_000)).toBe("45 seconds");
    expect(formatSessionDuration(25 * MIN)).toBe("25 minutes");
    expect(formatSessionDuration(80 * MIN)).toBe("1 hour 20 minutes");
    expect(formatSessionDuration(60 * MIN)).toBe("1 hour");
    expect(formatSessionDuration(2 * DAY + 3 * HOUR)).toBe("2 days 3 hours");
    expect(formatSessionDuration(2 * DAY)).toBe("2 days");
  });
});

describe("kinds and thresholds", () => {
  it("folds surface words onto kinds, unknown stays unknown", () => {
    expect(normalizeSessionKind("writing")).toBe("writing");
    expect(normalizeSessionKind("pure-focus")).toBe("focus");
    expect(normalizeSessionKind("Stage Light")).toBe("focus");
    expect(normalizeSessionKind("diary")).toBe("journal");
    expect(normalizeSessionKind("performance")).toBe("rehearsal");
    expect(normalizeSessionKind("nap")).toBe("unknown");
    expect(normalizeSessionKind(42)).toBe("unknown");
    for (const kind of SESSION_HEALTH_KINDS) {
      expect(sessionKindLabel(kind)).toContain("sessions");
    }
  });

  it("resolves thresholds defensively and monotonically", () => {
    expect(resolveSessionHealthThresholds()).toEqual({
      quietAfterMs: DEFAULT_SESSION_QUIET_AFTER_MS,
      staleOpenAfterMs: DEFAULT_SESSION_STALE_OPEN_AFTER_MS,
      longSessionMs: DEFAULT_SESSION_LONG_MS,
      durationToleranceMs: DEFAULT_SESSION_DURATION_TOLERANCE_MS,
    });
    const widened = resolveSessionHealthThresholds({
      quietAfterMs: 6 * HOUR,
      staleOpenAfterMs: HOUR,
      longSessionMs: Number.NaN,
      durationToleranceMs: -1,
    });
    expect(widened.quietAfterMs).toBe(6 * HOUR);
    expect(widened.staleOpenAfterMs).toBe(6 * HOUR);
    expect(widened.longSessionMs).toBe(DEFAULT_SESSION_LONG_MS);
    expect(widened.durationToleranceMs).toBe(
      DEFAULT_SESSION_DURATION_TOLERANCE_MS,
    );
  });

  it("labels every issue code", () => {
    for (const code of SESSION_ISSUE_CODES) {
      expect(sessionIssueLabel(code).length).toBeGreaterThan(3);
    }
  });
});

describe("one closed session", () => {
  it("reads a sound WritingSessionRecord cleanly", () => {
    const record = describeSessionRecord(closed(), { now: NOW });
    expect(record.state).toBe("closed");
    expect(record.liveness).toBe("closed");
    expect(record.standing).toBe("sound");
    expect(record.issues).toEqual([]);
    expect(record.wallDurationMs).toBe(HOUR);
    expect(record.recordedDurationMs).toBe(HOUR);
    expect(record.headline).toBe("Session of 1 hour");
    expect(record.suggestion).toBeNull();
    expect(record.suggestedEndAt).toBeNull();
    expect(record.hasIntention).toBe(true);
    expect(record.hasParkNote).toBe(false);
  });

  it("never returns writer text, titles, or document ids", () => {
    const record = describeSessionRecord(
      closed({ documentTitle: "Secret Title", parkNote: "park this thought" }),
      { now: NOW },
    );
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("Secret Title");
    expect(serialized).not.toContain("park this thought");
    expect(serialized).not.toContain("finish the bridge");
    expect(serialized).not.toContain("doc-1");
    expect(record.hasParkNote).toBe(true);
    expect(record.hasDocument).toBe(true);
  });

  it("notes a recorded length that differs, without calling it wrong", () => {
    const record = describeSessionRecord(closed({ minutes: 25 }), {
      now: NOW,
    });
    expect(codes(record)).toEqual(["duration-mismatch"]);
    expect(record.standing).toBe("notes");
    expect(record.issues[0]?.detail).toContain("Either figure");
  });

  it("tolerates minute rounding inside the tolerance", () => {
    const record = describeSessionRecord(
      closed({ endedAt: NOW - HOUR + 40_000, minutes: 60 }),
      { now: NOW },
    );
    expect(codes(record)).not.toContain("duration-mismatch");
  });

  it("flags times that cannot be read as written", () => {
    const backwards = describeSessionRecord(
      closed({ startedAt: NOW - HOUR, endedAt: NOW - 2 * HOUR }),
      { now: NOW },
    );
    expect(codes(backwards)).toContain("end-before-start");
    expect(backwards.wallDurationMs).toBeNull();
    expect(backwards.standing).toBe("needs-review");

    const future = describeSessionRecord(
      closed({
        startedAt: NOW + 2 * HOUR,
        endedAt: NOW + 3 * HOUR,
        minutes: 60,
      }),
      { now: NOW },
    );
    expect(codes(future)).toContain("future-start");
    expect(codes(future)).toContain("future-end");

    const skew = describeSessionRecord(
      closed({
        startedAt: NOW - HOUR,
        endedAt: NOW + SESSION_CLOCK_SKEW_TOLERANCE_MS - MIN,
        minutes: 64,
      }),
      { now: NOW },
    );
    expect(codes(skew)).not.toContain("future-end");

    const noStart = describeSessionRecord(
      closed({ startedAt: undefined }),
      { now: NOW },
    );
    expect(codes(noStart)).toContain("missing-start");
    expect(noStart.wallDurationMs).toBeNull();
  });

  it("checks active/paused/stretch fit inside the wall", () => {
    const record = describeSessionRecord(
      closed({
        activeMinutes: 50,
        pausedMinutes: 30,
        longestStretchMinutes: 55,
      }),
      { now: NOW },
    );
    expect(codes(record)).toContain("active-plus-paused-exceeds-wall");
    expect(codes(record)).toContain("stretch-exceeds-active");
    expect(codes(record)).not.toContain("active-exceeds-wall");

    const overflowing = describeSessionRecord(
      closed({ activeMinutes: 90, pausedMinutes: 90 }),
      { now: NOW },
    );
    expect(codes(overflowing)).toContain("active-exceeds-wall");
    expect(codes(overflowing)).toContain("paused-exceeds-wall");
    // The sum issue would triple-report the same overflow.
    expect(codes(overflowing)).not.toContain(
      "active-plus-paused-exceeds-wall",
    );
  });

  it("checks word arithmetic and below-zero counts, net words exempt", () => {
    const record = describeSessionRecord(
      closed({
        words: -120,
        wordsAtStart: 1000,
        wordsAtEnd: 880,
        scenes: -1,
      }),
      { now: NOW },
    );
    expect(codes(record)).not.toContain("words-mismatch");
    expect(codes(record)).toContain("negative-count");
    expect(record.detail).toContain("after deletions");

    const mismatched = describeSessionRecord(
      closed({ words: 300, wordsAtStart: 1000, wordsAtEnd: 1100 }),
      { now: NOW },
    );
    expect(codes(mismatched)).toContain("words-mismatch");
  });

  it("judges a dateKey only with a time zone to judge it in", () => {
    // 2026-12-29T02:00Z is still 2026-12-28 in New York.
    const earlyUtc = Date.UTC(2026, 11, 29, 2, 0, 0);
    const input = closed({
      startedAt: earlyUtc,
      endedAt: earlyUtc + HOUR,
      dateKey: "2026-12-29",
    });
    const noZone = describeSessionRecord(input, { now: NOW });
    expect(codes(noZone)).not.toContain("date-key-mismatch");
    const zoned = describeSessionRecord(input, {
      now: NOW,
      timeZone: "America/New_York",
    });
    expect(codes(zoned)).toContain("date-key-mismatch");

    const invalid = describeSessionRecord(closed({ dateKey: "2026-02-30" }), {
      now: NOW,
    });
    expect(codes(invalid)).toContain("invalid-date-key");
    expect(invalid.dateKey).toBeNull();
  });

  it("notes an unusually long closed session as a note only", () => {
    const record = describeSessionRecord(
      closed({
        startedAt: NOW - 30 * HOUR,
        endedAt: NOW - HOUR,
        minutes: 29 * 60,
        dateKey: "2026-12-28",
      }),
      { now: NOW },
    );
    expect(codes(record)).toEqual(["closed-very-long"]);
    expect(record.standing).toBe("notes");
  });
});

describe("open sessions and honest recovery", () => {
  it("reads a recently active open session as in progress", () => {
    const record = describeSessionRecord(
      open({ lastActivityAt: NOW - 5 * MIN }),
      { now: NOW },
    );
    expect(record.state).toBe("open");
    expect(record.liveness).toBe("recent-activity");
    expect(record.standing).toBe("sound");
    expect(record.wallDurationMs).toBe(HOUR);
    expect(record.headline).toContain("in progress");
    expect(record.suggestedEndAt).toBeNull();
  });

  it("offers last activity as the end of a long-quiet session", () => {
    const lastActivity = NOW - 9 * HOUR;
    const record = describeSessionRecord(
      open({
        startedAt: NOW - 12 * HOUR,
        lastActivityAt: lastActivity,
      }),
      { now: NOW },
    );
    expect(record.liveness).toBe("long-quiet");
    expect(codes(record)).toContain("open-stale");
    expect(codes(record)).not.toContain("open-quiet");
    expect(record.suggestedEndAt).toBe(lastActivity);
    expect(record.canRecoverEnd).toBe(true);
    expect(record.suggestion).toContain("last recorded activity");
    expect(record.suggestion).toContain("without guessing");
  });

  it("never invents an end when no activity was recorded", () => {
    const record = describeSessionRecord(
      open({ startedAt: NOW - 3 * DAY }),
      { now: NOW },
    );
    expect(record.liveness).toBe("open-unknown-activity");
    expect(codes(record)).toContain("open-without-activity");
    expect(codes(record)).toContain("open-overlong");
    expect(record.suggestedEndAt).toBeNull();
    expect(record.canRecoverEnd).toBe(false);
    expect(record.suggestion).toContain("time the writer chooses");
  });

  it("duration alone does not make an active session long-quiet", () => {
    const record = describeSessionRecord(
      open({
        startedAt: NOW - 30 * HOUR,
        heartbeatAt: NOW - 2 * MIN,
      }),
      { now: NOW },
    );
    expect(record.liveness).toBe("recent-activity");
    expect(codes(record)).toContain("open-overlong");
    expect(codes(record)).not.toContain("open-stale");
    // Overlong with a fresh heartbeat still offers the heartbeat
    // as an end, but the headline stays "in progress".
    expect(record.suggestedEndAt).toBe(NOW - 2 * MIN);
    expect(record.headline).toContain("in progress");
  });

  it("bands quiet between the quiet and long-quiet marks", () => {
    const record = describeSessionRecord(
      open({ startedAt: NOW - 3 * HOUR, lastActivityAt: NOW - HOUR }),
      { now: NOW },
    );
    expect(record.liveness).toBe("quiet");
    expect(codes(record)).toEqual(["open-quiet"]);
    expect(record.standing).toBe("notes");
    expect(record.suggestedEndAt).toBeNull();

    const custom = describeSessionRecord(
      open({ startedAt: NOW - 3 * HOUR, lastActivityAt: NOW - HOUR }),
      { now: NOW, quietAfterMs: 2 * HOUR, staleOpenAfterMs: 3 * HOUR },
    );
    expect(custom.liveness).toBe("recent-activity");
    expect(custom.issues).toEqual([]);
  });

  it("flags activity stamps that cannot be read as written", () => {
    const record = describeSessionRecord(
      closed({ lastActivityAt: NOW - 30 * MIN }),
      { now: NOW },
    );
    expect(codes(record)).toContain("activity-after-end");

    const future = describeSessionRecord(
      open({ lastActivityAt: NOW + 2 * HOUR }),
      { now: NOW },
    );
    expect(codes(future)).toContain("future-activity");
    expect(future.suggestedEndAt).toBeNull();
  });

  it("absent end is unknown, explicit null end is open", () => {
    const absent = describeSessionRecord(
      { id: "s-x", startedAt: NOW - HOUR, minutes: 45 },
      { now: NOW },
    );
    expect(absent.state).toBe("unknown");
    expect(absent.wallDurationMs).toBeNull();
    expect(absent.headline).toBe("Session with no recorded end");

    const flagged = describeSessionRecord(
      { id: "s-y", startedAt: NOW - HOUR, inProgress: true },
      { now: NOW },
    );
    expect(flagged.state).toBe("open");
  });

  it("marked complete without an end can recover at last activity", () => {
    const record = describeSessionRecord(
      {
        id: "s-z",
        startedAt: NOW - 3 * HOUR,
        completed: true,
        lastActivityAt: NOW - 2 * HOUR,
      },
      { now: NOW },
    );
    expect(record.state).toBe("unknown");
    expect(codes(record)).toContain("completed-without-end");
    expect(record.suggestedEndAt).toBe(NOW - 2 * HOUR);
    expect(record.suggestion).toContain("without guessing");
  });

  it("an end time wins over an in-progress flag, as a note", () => {
    const record = describeSessionRecord(closed({ inProgress: true }), {
      now: NOW,
    });
    expect(record.state).toBe("closed");
    expect(codes(record)).toEqual(["marked-open-but-ended"]);
  });
});

describe("corrupt records degrade, never throw", () => {
  it("handles null, arrays, and junk fields", () => {
    for (const junk of [null, undefined, [], "session", 42]) {
      const record = describeSessionRecord(
        junk as unknown as SessionRecordInput,
        { now: NOW },
      );
      expect(record.standing).toBe("unknown");
      expect(codes(record)).toEqual(["unreadable-record"]);
    }
    const record = normalizeSessionRecord(
      {
        id: 7,
        startedAt: "yesterday-ish",
        endedAt: Number.NaN,
        minutes: -30,
        words: "many",
        isPrivate: "yes",
      } as unknown as SessionRecordInput,
      { now: NOW },
    );
    expect(record.id).toBeNull();
    expect(record.startedAt).toBeNull();
    expect(record.recordedDurationMs).toBeNull();
    expect(record.wordsDelta).toBeNull();
    expect(record.isPrivate).toBe(false);
    expect(codes(record)).toContain("missing-id");
    expect(codes(record)).toContain("missing-start");
  });

  it("accepts focus-session spellings", () => {
    const record = describeSessionRecord(
      {
        id: "f-1",
        mode: "pure-focus",
        startedAt: NOW - HOUR,
        endedAt: NOW - 30 * MIN,
        durationSeconds: 1800,
        activeSeconds: 1500,
        pausedSeconds: 300,
        pauseCount: 2,
        wordsDelta: 140,
      },
      { now: NOW },
    );
    expect(record.kind).toBe("focus");
    expect(record.standing).toBe("sound");
    expect(record.recordedDurationMs).toBe(30 * MIN);
  });
});

describe("history summary", () => {
  it("summarizes an empty history plainly", () => {
    const summary = summarizeSessionHistory([], { now: NOW });
    expect(summary.standing).toBe("no-records");
    expect(summary.headline).toBe("No session records yet");
    expect(summary.suggestion).toBeNull();
    expect(summary.cleanShare).toBeNull();
    expect(summary.duration.medianMs).toBeNull();
    expect(summarizeSessionHistory(null, { now: NOW }).totalRecords).toBe(0);
  });

  it("counts states, kinds, completeness, and trustworthy totals", () => {
    const summary = summarizeSessionHistory(
      [
        closed({ id: "a" }),
        closed({
          id: "b",
          kind: "focus",
          startedAt: NOW - 5 * HOUR,
          endedAt: NOW - 4 * HOUR,
          minutes: 60,
          words: undefined,
          documentId: null,
        }),
        open({ id: "c", lastActivityAt: NOW - MIN }),
        { id: "d", startedAt: NOW - DAY, minutes: 20 },
      ],
      { now: NOW },
    );
    expect(summary.totalRecords).toBe(4);
    expect(summary.countedSessions).toBe(4);
    expect(summary.closedSessions).toBe(2);
    expect(summary.openSessions).toBe(1);
    expect(summary.unknownEndSessions).toBe(1);
    expect(summary.standing).toBe("sound");
    expect(summary.cleanSessions).toBe(4);
    expect(summary.cleanShare).toBe(1);
    expect(summary.duration.basisSessions).toBe(2);
    expect(summary.duration.totalMs).toBe(2 * HOUR);
    expect(summary.duration.medianMs).toBe(HOUR);
    expect(summary.completeness.withWords).toBe(2);
    expect(summary.completeness.withDocument).toBe(2);
    expect(summary.completeness.openWithActivity).toBe(1);
    expect(summary.kinds.map((entry) => entry.kind)).toEqual([
      "writing",
      "focus",
      "unknown",
    ]);
    expect(summary.distinctDateKeys).toBe(1);
    expect(summary.headline).toContain("still open");
  });

  it("leaves duplicate copies out of every total", () => {
    const summary = summarizeSessionHistory(
      [closed({ id: "dup" }), closed({ id: "dup" }), closed({ id: "dup" })],
      { now: NOW },
    );
    expect(summary.totalRecords).toBe(3);
    expect(summary.countedSessions).toBe(1);
    expect(summary.duplicateIds).toBe(1);
    expect(summary.duplicateCopies).toBe(2);
    expect(summary.duration.totalMs).toBe(HOUR);
    expect(summary.standing).toBe("needs-review");
    expect(
      summary.issueCounts.find((entry) => entry.code === "duplicate-id")
        ?.sessions,
    ).toBe(2);
    expect(summary.suggestion).toContain("duplicate");
    // The same interval three times is one session, not overlap.
    expect(summary.overlap.overlappingSessions).toBe(0);
  });

  it("reports overlap without merging it away", () => {
    const summary = summarizeSessionHistory(
      [
        closed({ id: "a", startedAt: NOW - 3 * HOUR, endedAt: NOW - 2 * HOUR }),
        closed({
          id: "b",
          startedAt: NOW - 150 * MIN,
          endedAt: NOW - 90 * MIN,
        }),
        // Touches the second session's end exactly: no overlap.
        closed({ id: "c", startedAt: NOW - 90 * MIN, endedAt: NOW - 30 * MIN }),
      ],
      { now: NOW },
    );
    expect(summary.overlap.basisSessions).toBe(3);
    expect(summary.overlap.overlappingSessions).toBe(2);
    expect(summary.overlap.overlapPairs).toBe(1);
    expect(summary.overlap.maxConcurrent).toBe(2);
    expect(summary.overlap.summedMs).toBe(3 * HOUR);
    expect(summary.overlap.unionMs).toBe(150 * MIN);
    expect(summary.overlap.doubleCoveredMs).toBe(30 * MIN);
    expect(summary.standing).toBe("notes");
    expect(
      summary.issueCounts.find(
        (entry) => entry.code === "overlapping-session",
      )?.sessions,
    ).toBe(2);
    expect(summary.suggestion).toContain("parallel");
  });

  it("private sessions count in aggregate and are never listed", () => {
    const summary = summarizeSessionHistory(
      [
        closed({
          id: "private-1",
          isPrivate: true,
          documentId: "private-doc",
          intention: "private intention",
          startedAt: NOW - HOUR,
          endedAt: NOW - 2 * HOUR,
        }),
        closed({ id: "public-1", minutes: 10 }),
      ],
      { now: NOW },
    );
    expect(summary.privateSessions).toBe(1);
    expect(summary.privateIssueSessions).toBe(1);
    expect(summary.sessionsNeedingReview).toBe(1);
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain("private-1");
    expect(serialized).not.toContain("private-doc");
    expect(serialized).not.toContain("private intention");
    expect(summary.listedIssues.every((entry) => entry.sessionId !== null)).toBe(
      true,
    );
    expect(summary.detail).toContain("aggregate only");
    // The private record's issue is still counted, not hidden.
    expect(
      summary.issueCounts.find((entry) => entry.code === "end-before-start")
        ?.sessions,
    ).toBe(1);
  });

  it("caps listed issues while counts stay complete", () => {
    const records = Array.from({ length: 6 }, (_, index) =>
      closed({ id: `m-${index}`, minutes: 5 }),
    );
    // Stagger them so overlap notes do not join the list.
    records.forEach((record, index) => {
      record.startedAt = NOW - (index + 2) * 2 * HOUR;
      record.endedAt = (record.startedAt as number) + HOUR;
    });
    const summary = summarizeSessionHistory(records, {
      now: NOW,
      maxListedIssues: 2,
    });
    expect(summary.listedIssues).toHaveLength(2);
    expect(
      summary.issueCounts.find((entry) => entry.code === "duration-mismatch")
        ?.sessions,
    ).toBe(6);
    expect(summary.duration.mismatchSessions).toBe(6);
    const none = summarizeSessionHistory(records, {
      now: NOW,
      maxListedIssues: 0,
    });
    expect(none.listedIssues).toEqual([]);
  });

  it("unreadable entries count without poisoning the rest", () => {
    const summary = summarizeSessionHistory(
      [closed({ id: "ok" }), null, "junk"] as unknown as SessionRecordInput[],
      { now: NOW },
    );
    expect(summary.totalRecords).toBe(3);
    expect(summary.readableRecords).toBe(1);
    expect(summary.unreadableRecords).toBe(2);
    expect(summary.countedSessions).toBe(1);
    expect(summary.standing).toBe("needs-review");
    expect(summary.headline).toContain("need a look");
  });

  it("a long-quiet open session leads the headline and suggestion", () => {
    const summary = summarizeSessionHistory(
      [
        closed({ id: "a" }),
        open({
          id: "left-open",
          startedAt: NOW - DAY,
          lastActivityAt: NOW - 20 * HOUR,
          dateKey: "2026-12-28",
        }),
      ],
      { now: NOW },
    );
    expect(summary.open.longQuiet).toBe(1);
    expect(summary.open.recoverable).toBe(1);
    expect(summary.open.longestOpenMs).toBe(DAY);
    expect(summary.headline).toContain("quiet for a long time");
    expect(summary.suggestion).toContain("last recorded activity");
    expect(summary.standing).toBe("needs-review");
  });
});

describe("whole picture", () => {
  it("describes history plus a separately tracked current session", () => {
    const health = describeSessionHealth(
      {
        records: [closed({ id: "a" })],
        currentSession: open({
          id: "now-1",
          startedAt: NOW - 10 * HOUR,
          lastActivityAt: NOW - 8 * HOUR,
        }),
      },
      { now: NOW },
    );
    expect(health.current?.liveness).toBe("long-quiet");
    expect(health.headline).toContain("quiet for");
    expect(health.suggestion).toContain("last recorded activity");
    expect(health.standing).toBe("needs-review");
    expect(health.history.countedSessions).toBe(1);
    expect(health.detail).toContain("Current session:");
  });

  it("does not double-count a current session already in records", () => {
    const current = open({ id: "same", lastActivityAt: NOW - MIN });
    const health = describeSessionHealth(
      { sessions: [closed({ id: "a" }), current], openSession: current },
      { now: NOW },
    );
    expect(health.history.countedSessions).toBe(2);
    expect(health.current?.id).toBe("same");
    expect(health.detail).not.toContain("Current session:");
    expect(health.standing).toBe("sound");
  });

  it("accepts a bare record array and an empty input", () => {
    const health = describeSessionHealth([closed({ id: "a" })], { now: NOW });
    expect(health.current).toBeNull();
    expect(health.standing).toBe("sound");
    expect(health.thresholds.quietAfterMs).toBe(
      DEFAULT_SESSION_QUIET_AFTER_MS,
    );

    const empty = describeSessionHealth(null, { now: NOW });
    expect(empty.standing).toBe("no-records");
    expect(empty.suggestion).toBeNull();

    const onlyCurrent = describeSessionHealth(
      { currentSession: open({ lastActivityAt: NOW - MIN }) },
      { now: NOW },
    );
    expect(onlyCurrent.standing).toBe("sound");
    expect(onlyCurrent.headline).toContain("in progress");
  });

  it("copy never grades the writer", () => {
    const health = describeSessionHealth(
      {
        records: [
          closed({ id: "a", minutes: 5 }),
          open({
            id: "b",
            startedAt: NOW - 2 * DAY,
            lastActivityAt: NOW - DAY,
          }),
        ],
      },
      { now: NOW },
    );
    const copy = [
      health.headline,
      health.detail,
      health.suggestion ?? "",
      health.disclaimer,
      health.current?.detail ?? "",
      ...health.history.listedIssues.map((entry) => entry.detail),
    ]
      .join(" ")
      .toLowerCase();
    for (const banned of [
      "overdue",
      "failed",
      "at risk",
      "behind",
      "streak",
      "score",
      "lazy",
      "missed",
    ]) {
      expect(copy).not.toContain(banned);
    }
  });
});
