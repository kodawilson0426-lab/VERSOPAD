/*
 * Wave 14 lane 8 tests: focus session stats (focusDepth.ts).
 * Anchors: descriptive only — no scores/streaks/verdict copy,
 * unknown data is never read as zero (no word data ≠ 0 words, no
 * pause data ≠ 0 pauses), private sessions excluded by default
 * with the exclusion stated, duplicate ids counted once,
 * overlapping records reported rather than merged, writer-set
 * targets restated as reached counts and shares, and pace figures
 * always name their sample.
 */
import { describe, expect, it } from "vitest";
import {
  FOCUS_DEPTH_DISCLAIMER,
  describeFocusDepth,
  describeFocusSession,
  focusLengthBand,
  formatFocusDuration,
  normalizeFocusMode,
  normalizeFocusSession,
  type FocusSessionInput,
} from "../src/foundation/focusDepth";

const TODAY = "2026-12-10";

/**
 * Six sessions, four active days.
 * 12-01 pure        30m wall / 25 active, 2 pauses, +500w, target 25m
 * 12-01 pure        10m, 0 pauses, +100w, target 20m
 * 12-03 stage-light 45m, 1 pause, −90w (trimming)
 * 12-08 stage-light 70m wall / 60 active, 3 pauses, +600w, targets 60m/500w
 * 12-08 unspecified  3m, no word or pause data recorded
 * 12-09 pure        90m, 0 pauses, +450w, word target 600w
 */
const mainFixture = (): FocusSessionInput[] => [
  {
    id: "s1", documentId: "doc-a", docType: "song", mode: "pure",
    dateKey: "2026-12-01", durationMinutes: 30, activeMinutes: 25,
    pauseCount: 2, longestStretchMinutes: 15, wordsDelta: 500,
    targetMinutes: 25,
  },
  {
    id: "s2", documentId: "doc-a", docType: "song", mode: "pure-focus",
    dateKey: "2026-12-01", durationMinutes: 10, pauseCount: 0,
    longestStretchMinutes: 10, wordsDelta: 100, targetMinutes: 20,
  },
  {
    id: "s3", documentId: "doc-b", docType: "novel", mode: "focus",
    dateKey: "2026-12-03", durationMinutes: 45, pauseCount: 1,
    longestStretchMinutes: 30, wordsDelta: -90,
  },
  {
    id: "s4", documentId: "doc-b", docType: "novel", mode: "stage-light",
    dateKey: "2026-12-08", durationMinutes: 70, pausedMinutes: 10,
    pauseCount: 3, longestStretchMinutes: 25, wordsDelta: 600,
    targetMinutes: 60, targetWords: 500,
  },
  {
    id: "s5", dateKey: "2026-12-08", durationMinutes: 3,
  },
  {
    id: "s6", documentId: "doc-c", docType: "poem", mode: "pure",
    dateKey: "2026-12-09", durationMinutes: 90, pauseCount: 0,
    wordsDelta: 450, targetWords: 600,
  },
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|behind schedule|lazy|unproductive|overdue/i;

// ---------------------------------------------------------------------------
// aggregate headline + totals
// ---------------------------------------------------------------------------

describe("describeFocusDepth totals", () => {
  it("counts sessions, active time, and active days", () => {
    const stats = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    expect(stats.sessionCount).toBe(6);
    expect(stats.completedCount).toBe(6);
    expect(stats.inProgressCount).toBe(0);
    expect(stats.totalDurationMinutes).toBe(248);
    expect(stats.totalActiveMinutes).toBe(233);
    expect(stats.totalPausedMinutes).toBe(15);
    expect(stats.activeDays).toBe(4);
    expect(stats.firstDateKey).toBe("2026-12-01");
    expect(stats.lastDateKey).toBe("2026-12-09");
    expect(stats.spanDays).toBe(9);
    expect(stats.sessionsPerActiveDay).toBe(1.5);
    expect(stats.activeMinutesPerActiveDay).toBe(58.3);
    expect(stats.headline).toBe(
      "6 focus sessions · 3 hours 53 minutes of focus · 4 active days",
    );
    expect(stats.disclaimer).toBe(FOCUS_DEPTH_DISCLAIMER);
  });

  it("describes the duration distribution over timed sessions", () => {
    const { duration } = describeFocusDepth(mainFixture(), {
      todayKey: TODAY,
    });
    expect(duration.timedSessions).toBe(6);
    expect(duration.meanMinutes).toBe(38.8);
    expect(duration.medianMinutes).toBe(35);
    expect(duration.typicalRangeMinutes).toEqual({ low: 13.8, high: 56.3 });
    expect(duration.longestMinutes).toBe(90);
    expect(duration.shortestMinutes).toBe(3);
  });

  it("bands sessions by active length with per-band pace samples", () => {
    const { bands } = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    expect(bands.map((b) => [b.band, b.sessions])).toEqual([
      ["under-5", 1],
      ["5-to-15", 1],
      ["15-to-30", 1],
      ["30-to-60", 1],
      ["over-60", 2],
    ]);
    const overHour = bands[4];
    expect(overHour.sharePercent).toBe(33.3);
    expect(overHour.activeMinutes).toBe(150);
    expect(overHour.paceSampleSessions).toBe(2);
    expect(overHour.medianWordsPerHour).toBe(450);
    // The 3-minute session recorded no words: no pace is invented.
    expect(bands[0].paceSampleSessions).toBe(0);
    expect(bands[0].medianWordsPerHour).toBeNull();
    // A trimming band reports its pace honestly, sign included.
    expect(bands[3].medianWordsPerHour).toBe(-120);
  });

  it("splits Pure Focus from stage-light focus mode", () => {
    const { byMode } = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    const pure = byMode.find((m) => m.mode === "pure")!;
    const stage = byMode.find((m) => m.mode === "stage-light")!;
    const unspecified = byMode.find((m) => m.mode === "unspecified")!;
    expect(pure.sessions).toBe(3);
    expect(pure.activeMinutes).toBe(125);
    expect(pure.medianMinutes).toBe(25);
    expect(stage.sessions).toBe(2);
    expect(stage.activeMinutes).toBe(105);
    expect(stage.medianMinutes).toBe(52.5);
    expect(unspecified.sessions).toBe(1);
    expect(unspecified.sharePercent).toBe(16.7);
  });

  it("keeps unknown pause data out of pause figures", () => {
    const { pauses } = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    expect(pauses.sessionsWithPauseData).toBe(5);
    expect(pauses.sessionsWithPauses).toBe(3);
    expect(pauses.sessionsWithoutPauses).toBe(2);
    expect(pauses.totalPauses).toBe(6);
    expect(pauses.pausesPerActiveHour).toBe(1.6);
    expect(pauses.sessionsWithPauseTime).toBe(2);
    expect(pauses.totalPausedMinutes).toBe(15);
    expect(pauses.pausedSharePercent).toBe(15);
    expect(pauses.sessionsWithStretchData).toBe(4);
    expect(pauses.medianLongestStretchMinutes).toBe(20);
    expect(pauses.longestStretchMinutes).toBe(30);
  });

  it("keeps unknown word data out of word figures", () => {
    const { words } = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    expect(words.sessionsWithWordData).toBe(5);
    expect(words.netWords).toBe(1560);
    expect(words.sessionsNetGain).toBe(4);
    expect(words.sessionsNetTrim).toBe(1);
    expect(words.sessionsUnchanged).toBe(0);
    expect(words.paceSampleSessions).toBe(5);
    expect(words.wordsPerActiveHour).toBe(407);
    expect(words.medianWordsPerHour).toBe(600);
  });

  it("restates writer-set targets as reached counts and shares", () => {
    const { targets } = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    expect(targets.sessionsWithTimeTarget).toBe(3);
    expect(targets.reachedTimeTarget).toBe(2);
    expect(targets.medianTimeTargetSharePercent).toBe(100);
    expect(targets.sessionsWithWordTarget).toBe(2);
    expect(targets.reachedWordTarget).toBe(1);
  });

  it("totals per document and per document type", () => {
    const stats = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    expect(stats.byDocument.map((d) => d.documentId)).toEqual([
      "doc-b",
      "doc-c",
      "doc-a",
      null,
    ]);
    expect(stats.byDocument[0]).toMatchObject({
      sessions: 2, activeMinutes: 105, netWords: 510,
      sessionsWithWordData: 2, lastDateKey: "2026-12-08",
    });
    expect(stats.byDocument[3]).toMatchObject({
      sessions: 1, activeMinutes: 3, netWords: 0, sessionsWithWordData: 0,
    });
    expect(stats.omittedDocumentCount).toBe(0);
    expect(stats.byDocType.map((d) => [d.docType, d.activeMinutes])).toEqual([
      ["novel", 105],
      ["poem", 90],
      ["song", 35],
      [null, 3],
    ]);
  });

  it("caps per-document rows and reports the omission", () => {
    const stats = describeFocusDepth(mainFixture(), {
      todayKey: TODAY,
      maxDocuments: 2,
    });
    expect(stats.byDocument).toHaveLength(2);
    expect(stats.omittedDocumentCount).toBe(2);
  });

  it("restates a recent window beside the equal window before it", () => {
    const stats = describeFocusDepth(mainFixture(), {
      todayKey: TODAY,
      recentDays: 7,
    });
    expect(stats.recent).toMatchObject({
      fromDateKey: "2026-12-04", toDateKey: "2026-12-10",
      sessions: 3, activeMinutes: 153, netWords: 1050, activeDays: 2,
    });
    expect(stats.previous).toMatchObject({
      fromDateKey: "2026-11-27", toDateKey: "2026-12-03",
      sessions: 3, activeMinutes: 80, netWords: 510, activeDays: 2,
    });
    expect(stats.detailLines.join("\n")).toContain(
      "in the last 7 days",
    );
    expect(stats.detailLines.join("\n")).toContain("before that");
  });

  it("anchors the window on the latest session day without a clock", () => {
    const stats = describeFocusDepth(mainFixture(), { recentDays: 7 });
    expect(stats.recent?.toDateKey).toBe("2026-12-09");
  });

  it("writes neutral copy throughout", () => {
    const stats = describeFocusDepth(mainFixture(), { todayKey: TODAY });
    const copy = [stats.headline, ...stats.detailLines, stats.disclaimer].join(
      "\n",
    );
    expect(copy).not.toMatch(BANNED_COPY);
    expect(copy).toContain("A typical session runs about 35 minutes");
    expect(copy).toContain("3 sessions in Pure Focus, 2 sessions in focus mode.");
    expect(copy).toContain(
      "Sessions reached the length you set in 2 of 3 sessions that had one.",
    );
  });

  it("does not mutate its input", () => {
    const input = mainFixture();
    const snapshot = JSON.parse(JSON.stringify(input)) as unknown;
    describeFocusDepth(input, { todayKey: TODAY });
    expect(input).toEqual(snapshot);
  });
});

// ---------------------------------------------------------------------------
// empty + exclusion handling
// ---------------------------------------------------------------------------

describe("describeFocusDepth exclusions", () => {
  it("describes an empty record without inventing figures", () => {
    const stats = describeFocusDepth([], { todayKey: TODAY });
    expect(stats.sessionCount).toBe(0);
    expect(stats.headline).toBe("No focus sessions recorded yet");
    expect(stats.duration.medianMinutes).toBeNull();
    expect(stats.words.medianWordsPerHour).toBeNull();
    expect(stats.bands.every((b) => b.sessions === 0)).toBe(true);
    expect(stats.byMode.every((m) => m.sessions === 0)).toBe(true);
    expect(stats.detailLines[0]).toContain("first focus session");
  });

  it("excludes private sessions by default and says so", () => {
    const input: FocusSessionInput[] = [
      ...mainFixture(),
      {
        id: "priv", documentId: "doc-secret", mode: "pure",
        dateKey: "2026-12-09", durationMinutes: 120, wordsDelta: 9999,
        isPrivate: true,
      },
    ];
    const stats = describeFocusDepth(input, { todayKey: TODAY });
    expect(stats.sessionCount).toBe(6);
    expect(stats.excludedPrivateCount).toBe(1);
    expect(stats.includesPrivate).toBe(false);
    expect(stats.totalActiveMinutes).toBe(233);
    expect(stats.byDocument.some((d) => d.documentId === "doc-secret")).toBe(
      false,
    );
    expect(stats.detailLines.join("\n")).toContain(
      "1 private session is not counted here.",
    );

    const included = describeFocusDepth(input, {
      todayKey: TODAY,
      includePrivate: true,
    });
    expect(included.sessionCount).toBe(7);
    expect(included.excludedPrivateCount).toBe(0);
    expect(included.totalActiveMinutes).toBe(353);
  });

  it("counts duplicate ids once and unreadable entries not at all", () => {
    const input = [
      ...mainFixture(),
      { ...mainFixture()[0] },
      null,
      "not a session",
      42,
    ] as unknown as FocusSessionInput[];
    const stats = describeFocusDepth(input, { todayKey: TODAY });
    expect(stats.sessionCount).toBe(6);
    expect(stats.duplicateCount).toBe(1);
    expect(stats.unreadableCount).toBe(3);
    expect(stats.totalActiveMinutes).toBe(233);
  });

  it("reports overlapping records instead of merging them", () => {
    const base = Date.UTC(2026, 11, 9, 12, 0, 0);
    const stats = describeFocusDepth(
      [
        { id: "a", startedAt: base, endedAt: base + 60 * 60_000 },
        { id: "b", startedAt: base + 30 * 60_000, endedAt: base + 90 * 60_000 },
        { id: "c", startedAt: base + 120 * 60_000, endedAt: base + 150 * 60_000 },
      ],
      { todayKey: TODAY, timeZone: "UTC" },
    );
    expect(stats.overlap.overlappingSessions).toBe(2);
    expect(stats.overlap.overlappedSeconds).toBe(1800);
    // Totals still count recorded session time, stated in copy.
    expect(stats.totalActiveMinutes).toBe(150);
    expect(stats.detailLines.join("\n")).toContain("overlap in time");
  });

  it("does not call back-to-back sessions overlapping", () => {
    const base = Date.UTC(2026, 11, 9, 12, 0, 0);
    const stats = describeFocusDepth(
      [
        { id: "a", startedAt: base, endedAt: base + 30 * 60_000 },
        { id: "b", startedAt: base + 30 * 60_000, endedAt: base + 60 * 60_000 },
      ],
      { todayKey: TODAY, timeZone: "UTC" },
    );
    expect(stats.overlap).toEqual({
      overlappingSessions: 0,
      overlappedSeconds: 0,
    });
  });
});

// ---------------------------------------------------------------------------
// normalization
// ---------------------------------------------------------------------------

describe("normalizeFocusSession", () => {
  it("normalizes mode spellings and never guesses", () => {
    expect(normalizeFocusMode("pure")).toBe("pure");
    expect(normalizeFocusMode("Pure Focus")).toBe("pure");
    expect(normalizeFocusMode("pureFocus")).toBe("pure");
    expect(normalizeFocusMode("focus")).toBe("stage-light");
    expect(normalizeFocusMode("stageLight")).toBe("stage-light");
    expect(normalizeFocusMode("zen")).toBe("unspecified");
    expect(normalizeFocusMode(undefined)).toBe("unspecified");
    expect(normalizeFocusMode(7)).toBe("unspecified");
  });

  it("accepts ms/seconds/minutes spellings, first finite wins", () => {
    const session = normalizeFocusSession({
      durationMs: 90_000, durationMinutes: 99,
      activeSeconds: 60, pauseCount: 1,
    })!;
    expect(session.durationSeconds).toBe(90);
    expect(session.activeSeconds).toBe(60);
    expect(session.pausedSeconds).toBe(30);
    expect(session.pauseTimeKnown).toBe(true);
  });

  it("derives active time from measured paused time", () => {
    const session = normalizeFocusSession({
      durationMinutes: 30, pausedMinutes: 5,
    })!;
    expect(session.activeSeconds).toBe(25 * 60);
    expect(session.pausedSeconds).toBe(5 * 60);
  });

  it("clamps active time to the session length", () => {
    const session = normalizeFocusSession({
      durationMinutes: 10, activeMinutes: 45,
      longestStretchMinutes: 45,
    })!;
    expect(session.activeSeconds).toBe(600);
    expect(session.pausedSeconds).toBe(0);
    expect(session.longestStretchSeconds).toBe(600);
  });

  it("reads word movement from deltas, counts, and HUD spellings", () => {
    expect(normalizeFocusSession({ wordsDelta: -12 })!.wordsDelta).toBe(-12);
    expect(normalizeFocusSession({ words: 40 })!.wordsDelta).toBe(40);
    expect(
      normalizeFocusSession({ wordsAtStart: 100, wordsAtEnd: 260 })!
        .wordsDelta,
    ).toBe(160);
    expect(
      normalizeFocusSession({ wordsAtStart: 100, wordCount: 90 })!.wordsDelta,
    ).toBe(-10);
    expect(normalizeFocusSession({ durationMinutes: 5 })!.wordsDelta).toBeNull();
    expect(normalizeFocusSession({ wordsDelta: 0 })!.wordsDelta).toBe(0);
  });

  it("does not mistake the document goal for a session word target", () => {
    const session = normalizeFocusSession({
      durationMinutes: 10,
      goalWords: 2000,
    } as FocusSessionInput)!;
    expect(session.targetWords).toBeNull();
    expect(
      normalizeFocusSession({ targetWords: 300 })!.targetWords,
    ).toBe(300);
  });

  it("degrades corrupt fields instead of throwing", () => {
    expect(normalizeFocusSession(null)).toBeNull();
    expect(normalizeFocusSession("x")).toBeNull();
    expect(normalizeFocusSession([1, 2])).toBeNull();
    const session = normalizeFocusSession({
      id: "  ", documentId: "", docType: "screenplay-ish",
      dateKey: "2026-02-30", durationMinutes: Number.NaN,
      pauseCount: -3, wordsDelta: Number.POSITIVE_INFINITY,
      targetMinutes: 0,
    })!;
    expect(session.id).toBeNull();
    expect(session.documentId).toBeNull();
    expect(session.docType).toBeNull();
    expect(session.dateKey).toBeNull();
    expect(session.durationSeconds).toBe(0);
    expect(session.pauseCount).toBe(0);
    expect(session.wordsDelta).toBeNull();
    expect(session.targetSeconds).toBeNull();
  });

  it("caps a session left open over a holiday at a week", () => {
    const session = normalizeFocusSession({
      durationMinutes: 30 * 24 * 60,
    })!;
    expect(session.durationSeconds).toBe(7 * 24 * 60 * 60);
  });

  it("drops an impossible end and derives the day from the start", () => {
    const startedAt = Date.UTC(2026, 11, 9, 23, 30, 0);
    const session = normalizeFocusSession(
      { startedAt, endedAt: startedAt - 60_000 },
      { timeZone: "UTC" },
    )!;
    expect(session.endedAt).toBeNull();
    expect(session.dateKey).toBe("2026-12-09");
  });

  it("accrues in-progress time only when a clock is supplied", () => {
    const startedAt = Date.UTC(2026, 11, 10, 12, 0, 0);
    const noClock = normalizeFocusSession({ startedAt, endedAt: null })!;
    expect(noClock.inProgress).toBe(true);
    expect(noClock.durationSeconds).toBe(0);

    const withClock = normalizeFocusSession(
      { startedAt, endedAt: null },
      { now: startedAt + 25 * 60_000 },
    )!;
    expect(withClock.durationSeconds).toBe(25 * 60);

    const completed = normalizeFocusSession(
      { startedAt, endedAt: null, completed: true, durationMinutes: 12 },
      { now: startedAt + 25 * 60_000 },
    )!;
    expect(completed.inProgress).toBe(false);
    expect(completed.durationSeconds).toBe(12 * 60);
  });
});

// ---------------------------------------------------------------------------
// one session + formatting
// ---------------------------------------------------------------------------

describe("describeFocusSession", () => {
  it("describes a Pure Focus session against its own target", () => {
    const described = describeFocusSession(mainFixture()[0])!;
    expect(described.headline).toBe("25 minutes in Pure Focus");
    expect(described.band).toBe("15-to-30");
    expect(described.wordsPerHour).toBe(1200);
    expect(described.targetSharePercent).toBe(100);
    expect(described.reachedTimeTarget).toBe(true);
    const copy = described.detailLines.join("\n");
    expect(copy).toContain("500 words added, net.");
    expect(copy).toContain("2 pauses along the way (5 minutes paused).");
    expect(copy).toContain("Longest uninterrupted stretch: 15 minutes.");
    expect(copy).toContain("That reached the 25 minutes you set.");
    expect(copy).not.toMatch(BANNED_COPY);
  });

  it("restates a shorter session as a share, never a shortfall", () => {
    const described = describeFocusSession(mainFixture()[1])!;
    expect(described.reachedTimeTarget).toBe(false);
    expect(described.targetSharePercent).toBe(50);
    expect(described.detailLines.join("\n")).toContain(
      "That was 50% of the 20 minutes you set.",
    );
  });

  it("describes trimming honestly", () => {
    const described = describeFocusSession(mainFixture()[2])!;
    expect(described.headline).toBe("45 minutes in focus mode");
    expect(described.wordsPerHour).toBe(-120);
    const copy = described.detailLines.join("\n");
    expect(copy).toContain("90 words trimmed, net.");
    expect(copy).toContain("120 words an hour trimmed");
    expect(copy).not.toMatch(BANNED_COPY);
  });

  it("withholds pace under a minute of active time", () => {
    const described = describeFocusSession({
      mode: "pure", durationSeconds: 30, wordsDelta: 100,
    })!;
    expect(described.wordsPerHour).toBeNull();
    expect(described.band).toBe("under-5");
    expect(described.headline).toBe("30 seconds in Pure Focus");
  });

  it("returns null only for unreadable entries", () => {
    expect(describeFocusSession(null)).toBeNull();
    expect(describeFocusSession({})!.headline).toBe("A focus session");
  });
});

describe("bands and duration formatting", () => {
  it("bands at exact boundaries and leaves untimed sessions unbanded", () => {
    expect(focusLengthBand(0)).toBeNull();
    expect(focusLengthBand(-5)).toBeNull();
    expect(focusLengthBand(299)).toBe("under-5");
    expect(focusLengthBand(300)).toBe("5-to-15");
    expect(focusLengthBand(900)).toBe("15-to-30");
    expect(focusLengthBand(1800)).toBe("30-to-60");
    expect(focusLengthBand(3599)).toBe("30-to-60");
    expect(focusLengthBand(3600)).toBe("over-60");
  });

  it("formats durations with second precision where it matters", () => {
    expect(formatFocusDuration(0)).toBe("0 minutes");
    expect(formatFocusDuration(Number.NaN)).toBe("0 minutes");
    expect(formatFocusDuration(1)).toBe("1 second");
    expect(formatFocusDuration(45)).toBe("45 seconds");
    expect(formatFocusDuration(60)).toBe("1 minute");
    expect(formatFocusDuration(90)).toBe("2 minutes");
    expect(formatFocusDuration(3600)).toBe("1 hour");
    expect(formatFocusDuration(3900)).toBe("1 hour 5 minutes");
    expect(formatFocusDuration(7200)).toBe("2 hours");
  });
});
