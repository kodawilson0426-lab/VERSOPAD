// Wave12 lane6 tests: foundation reading stats — reading-time
// estimates (pace modes, range, sections, remaining, calibration)
// and descriptive session stats (distribution, pace, weekday /
// time-of-day shapes, documents, recent window, private exclusion).
// Pure model; clocks are injected, copy is audited neutral.

import { describe, expect, it } from "vitest";
import {
  calibrateReadingPace,
  describeReadingTime,
  describeSessionStats,
  estimateReadingTime,
  formatReadingDuration,
  formatReadingDurationShort,
  readingPaceWpm,
  readingTimeForSections,
  remainingReadingTime,
  type SessionStatInput,
} from "../src/foundation/readingStats";
import type { WritingSessionRecord } from "../src/foundation/goals";
import { estimateReadingMinutes } from "../src/reader/model";
import type { DocumentType } from "../src/contract";

const BANNED_COPY = /behind|failed|missed|streak|lazy|unproductive|should have/i;

describe("readingPaceWpm", () => {
  it("silent defaults match the reader; aloud/performance differ", () => {
    expect(readingPaceWpm("novel")).toBe(200);
    expect(readingPaceWpm("screenplay")).toBe(200);
    expect(readingPaceWpm("journal")).toBe(200);
    expect(readingPaceWpm("song")).toBe(130);
    expect(readingPaceWpm("poem")).toBe(130);
    expect(readingPaceWpm("novel", "aloud")).toBe(150);
    expect(readingPaceWpm("poem", "aloud")).toBe(110);
    expect(readingPaceWpm("novel", "performance")).toBe(130);
    expect(readingPaceWpm("song", "performance")).toBe(130);
    expect(readingPaceWpm()).toBe(200);
  });

  it("override wins, clamps, and invalid values fall back", () => {
    expect(readingPaceWpm("novel", "silent", 260)).toBe(260);
    expect(readingPaceWpm("novel", "silent", 10)).toBe(40);
    expect(readingPaceWpm("novel", "silent", 5000)).toBe(600);
    expect(readingPaceWpm("novel", "silent", Number.NaN)).toBe(200);
    expect(readingPaceWpm("novel", "silent", 0)).toBe(200);
    expect(readingPaceWpm("novel", "silent", -90)).toBe(200);
  });
});

describe("formatReadingDuration", () => {
  it("formats seconds, minutes, and hours writer-facing", () => {
    expect(formatReadingDuration(0)).toBe("0 minutes");
    expect(formatReadingDuration(30)).toBe("under a minute");
    expect(formatReadingDuration(59)).toBe("under a minute");
    expect(formatReadingDuration(60)).toBe("1 minute");
    expect(formatReadingDuration(90)).toBe("2 minutes");
    expect(formatReadingDuration(720)).toBe("12 minutes");
    expect(formatReadingDuration(3600)).toBe("1 hour");
    expect(formatReadingDuration(3900)).toBe("1 hour 5 minutes");
    expect(formatReadingDuration(7200)).toBe("2 hours");
    expect(formatReadingDuration(-5)).toBe("0 minutes");
    expect(formatReadingDuration(Number.NaN)).toBe("0 minutes");
  });

  it("short form for chips", () => {
    expect(formatReadingDurationShort(0)).toBe("0 min");
    expect(formatReadingDurationShort(30)).toBe("<1 min");
    expect(formatReadingDurationShort(720)).toBe("12 min");
    expect(formatReadingDurationShort(3900)).toBe("1 hr 5 min");
    expect(formatReadingDurationShort(7200)).toBe("2 hr");
  });
});

describe("estimateReadingTime", () => {
  it("prose at the calm silent pace, with a brisker range", () => {
    const e = estimateReadingTime(2000);
    expect(e).toMatchObject({
      wordCount: 2000,
      docType: "general",
      mode: "silent",
      wordsPerMinute: 200,
      totalSeconds: 600,
      minutes: 10,
      displayMinutes: 10,
      rangeSeconds: { low: 480, high: 600 },
      rangeWordsPerMinute: { low: 200, high: 250 },
      isEmpty: false,
      label: "About 10 minutes to read",
      shortLabel: "10 min read",
    });
  });

  it("verse, aloud, and performance paces", () => {
    expect(estimateReadingTime(1300, { docType: "song" }).totalSeconds).toBe(600);
    expect(
      estimateReadingTime(1500, { docType: "novel", mode: "aloud" }).totalSeconds,
    ).toBe(600);
    expect(
      estimateReadingTime(1300, { docType: "novel", mode: "performance" })
        .totalSeconds,
    ).toBe(600);
  });

  it("empty and short documents stay honest", () => {
    const empty = estimateReadingTime(0);
    expect(empty.isEmpty).toBe(true);
    expect(empty.displayMinutes).toBe(0);
    expect(empty.label).toBe("Nothing to read yet");
    expect(empty.shortLabel).toBe("0 min read");

    const short = estimateReadingTime(100);
    expect(short.totalSeconds).toBe(30);
    expect(short.minutes).toBe(0.5);
    expect(short.displayMinutes).toBe(1);
    expect(short.label).toBe("Under a minute to read");
    expect(short.shortLabel).toBe("<1 min read");
  });

  it("accepts text and document shapes; explicit count wins", () => {
    // creative/core counter: numbers alone are not words.
    expect(estimateReadingTime("don't stop 123 go").wordCount).toBe(3);
    expect(estimateReadingTime({ bodyText: "one two three" }).wordCount).toBe(3);
    expect(
      estimateReadingTime({ wordCount: 400, bodyText: "one two" }).wordCount,
    ).toBe(400);
    expect(
      estimateReadingTime({ wordCount: 1300, docType: "poem" }).wordsPerMinute,
    ).toBe(130);
    // Options docType beats the document's own.
    expect(
      estimateReadingTime({ wordCount: 1300, docType: "poem" }, { docType: "novel" })
        .wordsPerMinute,
    ).toBe(200);
    expect(estimateReadingTime(-50).wordCount).toBe(0);
    expect(estimateReadingTime(Number.NaN).isEmpty).toBe(true);
  });

  it("displayMinutes agrees with the Reader header for every docType", () => {
    const docTypes: DocumentType[] = [
      "song",
      "novel",
      "poem",
      "screenplay",
      "journal",
      "general",
    ];
    for (const docType of docTypes) {
      for (const words of [0, 1, 40, 100, 333, 2000, 54321]) {
        expect(estimateReadingTime(words, { docType }).displayMinutes).toBe(
          estimateReadingMinutes(words, docType),
        );
      }
    }
  });
});

describe("describeReadingTime", () => {
  it("states the pace and the brisker alternative", () => {
    const d = describeReadingTime(2400, { docType: "novel" });
    expect(d.headline).toBe("About 12 minutes to read");
    expect(d.detailLines[0]).toContain("2,400 words");
    expect(d.detailLines[0]).toContain("200 words a minute");
    expect(d.detailLines[1]).toContain("250 words a minute");
    expect(d.detailLines.join(" ")).not.toMatch(BANNED_COPY);
  });

  it("empty document copy", () => {
    const d = describeReadingTime("");
    expect(d.headline).toBe("Nothing to read yet");
    expect(d.detailLines).toHaveLength(1);
  });
});

describe("readingTimeForSections", () => {
  it("per-section time, share, and cumulative position", () => {
    const r = readingTimeForSections(
      [
        { label: "Verse 1", wordCount: 260 },
        { label: "Interlude", wordCount: 0 },
        { label: "Chorus", bodyText: "word ".repeat(130) },
      ],
      { docType: "song" },
    );
    expect(r.total.wordCount).toBe(390);
    expect(r.total.totalSeconds).toBe(180);
    expect(r.headline).toBe("About 3 minutes to read across 3 sections");
    expect(r.sections[0]).toMatchObject({
      label: "Verse 1",
      totalSeconds: 120,
      sharePercent: 66.7,
      startsAtSeconds: 0,
      endsAtSeconds: 120,
    });
    // Empty sections keep their place with zero time.
    expect(r.sections[1]).toMatchObject({
      totalSeconds: 0,
      sharePercent: 0,
      startsAtSeconds: 120,
      endsAtSeconds: 120,
    });
    expect(r.sections[2]).toMatchObject({
      totalSeconds: 60,
      sharePercent: 33.3,
      startsAtSeconds: 120,
      endsAtSeconds: 180,
      readingLabel: "About 1 minute to read",
    });
  });

  it("total comes from total words, not summed rounded minutes", () => {
    // Two 100-word sections: 30s each, 1 display-minute each, but the
    // whole is 200 words = 1 minute, not 2.
    const r = readingTimeForSections([{ wordCount: 100 }, { wordCount: 100 }]);
    expect(r.sections.map((s) => s.displayMinutes)).toEqual([1, 1]);
    expect(r.total.displayMinutes).toBe(1);
    expect(r.sections[0].label).toBe("Section 1");
  });

  it("no sections", () => {
    const r = readingTimeForSections([]);
    expect(r.sections).toEqual([]);
    expect(r.headline).toBe("Nothing to read yet");
  });
});

describe("remainingReadingTime", () => {
  it("words read: remaining time and percent through", () => {
    const r = remainingReadingTime({ wordCount: 1000, wordsRead: 620 });
    expect(r.wordsRemaining).toBe(380);
    expect(r.percentRead).toBe(62);
    expect(r.remaining.totalSeconds).toBe(114);
    expect(r.elapsed.totalSeconds).toBe(186);
    expect(r.isFinished).toBe(false);
    expect(r.label).toBe("About 2 minutes left · 62% through");
  });

  it("fraction read, wordsRead precedence, and clamping", () => {
    expect(
      remainingReadingTime({ wordCount: 1000, fractionRead: 0.5 }).wordsRead,
    ).toBe(500);
    expect(
      remainingReadingTime({ wordCount: 1000, wordsRead: 100, fractionRead: 0.9 })
        .wordsRead,
    ).toBe(100);
    expect(
      remainingReadingTime({ wordCount: 1000, fractionRead: 4 }).wordsRead,
    ).toBe(1000);
    expect(
      remainingReadingTime({ wordCount: 1000, wordsRead: -20 }).wordsRead,
    ).toBe(0);
  });

  it("finished and empty", () => {
    const done = remainingReadingTime({ wordCount: 500, wordsRead: 500 });
    expect(done.isFinished).toBe(true);
    expect(done.label).toBe("Finished");
    const empty = remainingReadingTime({ wordCount: 0 });
    expect(empty.percentRead).toBe(100);
    expect(empty.isFinished).toBe(false);
    expect(empty.label).toBe("Nothing to read yet");
  });
});

describe("calibrateReadingPace", () => {
  it("median of usable samples; tiny samples ignored", () => {
    const c = calibrateReadingPace([
      { wordsRead: 200, elapsedSeconds: 60 }, // 200 wpm
      { wordsRead: 150, elapsedSeconds: 60 }, // 150 wpm
      { wordsRead: 300, elapsedSeconds: 60 }, // 300 wpm
      { wordsRead: 20, elapsedSeconds: 60 }, // too few words
      { wordsRead: 200, elapsedSeconds: 10 }, // too brief
    ]);
    expect(c.wordsPerMinute).toBe(200);
    expect(c.sampleCount).toBe(3);
    expect(c.ignoredCount).toBe(2);
    expect(c.totalWordsRead).toBe(650);
    expect(c.reliable).toBe(true);
    expect(c.label).toContain("200 words a minute");
  });

  it("one long sample is reliable; one short one is an early estimate", () => {
    const long = calibrateReadingPace([{ wordsRead: 600, elapsedSeconds: 180 }]);
    expect(long.wordsPerMinute).toBe(200);
    expect(long.reliable).toBe(true);
    const early = calibrateReadingPace([{ wordsRead: 100, elapsedSeconds: 30 }]);
    expect(early.wordsPerMinute).toBe(200);
    expect(early.reliable).toBe(false);
    expect(early.label).toContain("Early estimate");
  });

  it("no usable samples: null pace, honest label", () => {
    const c = calibrateReadingPace([]);
    expect(c.wordsPerMinute).toBeNull();
    expect(c.reliable).toBe(false);
    expect(c.label).toContain("Not enough reading observed");
  });
});

/* ------------------------------------------------------------------ */
/* Session stats                                                       */
/* ------------------------------------------------------------------ */

// 2026-12-07 is a Monday, 2026-12-09 a Wednesday, 2026-12-10 Thursday.
const utc = (day: number, hour: number, minute = 0) =>
  Date.UTC(2026, 11, day, hour, minute);

const SESSIONS: SessionStatInput[] = [
  {
    id: "a",
    documentId: "doc-1",
    dateKey: "2026-12-07",
    startedAt: utc(7, 9),
    endedAt: utc(7, 9, 30),
    minutes: 30,
    words: 300,
    scenes: 1,
    bars: 4,
  },
  {
    id: "b",
    documentId: "doc-1",
    dateKey: "2026-12-07",
    startedAt: utc(7, 19),
    endedAt: utc(7, 19, 10),
    minutes: 10,
    words: 50,
  },
  {
    id: "c",
    documentId: "doc-2",
    dateKey: "2026-12-09",
    startedAt: utc(9, 14),
    endedAt: utc(9, 14, 20),
    minutes: 20,
    words: 100,
    scenes: 2,
  },
  {
    id: "d",
    documentId: "doc-2",
    dateKey: "2026-12-09",
    startedAt: utc(9, 23),
    endedAt: utc(9, 23, 40),
    minutes: 40,
    words: -20,
  },
  {
    id: "e",
    documentId: "doc-3",
    dateKey: "2026-12-09",
    startedAt: utc(9, 10),
    endedAt: utc(9, 11),
    minutes: 999,
    words: 5000,
    isPrivate: true,
  },
  {
    id: "f",
    documentId: "doc-1",
    dateKey: "2026-12-10",
    startedAt: utc(10, 8),
    endedAt: null,
    words: 0,
  },
];

const OPTIONS = {
  timeZone: "UTC",
  todayKey: "2026-12-10",
  recentDays: 7,
  now: utc(10, 8, 15),
};

describe("describeSessionStats", () => {
  it("totals, days, and private exclusion by default", () => {
    const s = describeSessionStats(SESSIONS, OPTIONS);
    expect(s.sessionCount).toBe(5);
    expect(s.completedCount).toBe(4);
    expect(s.inProgressCount).toBe(1);
    expect(s.excludedPrivateCount).toBe(1);
    expect(s.includesPrivate).toBe(false);
    // In-progress session accrues 15 elapsed minutes from `now`.
    expect(s.totalMinutes).toBe(115);
    expect(s.totalWords).toBe(430);
    expect(s.totalScenes).toBe(3);
    expect(s.totalBars).toBe(4);
    expect(s.activeDays).toBe(3);
    expect(s.firstDateKey).toBe("2026-12-07");
    expect(s.lastDateKey).toBe("2026-12-10");
    expect(s.spanDays).toBe(4);
    expect(s.sessionsPerActiveDay).toBe(1.7);
    expect(s.minutesPerActiveDay).toBe(38.3);
    expect(s.headline).toBe("5 sessions · 1 hour 55 minutes · 3 active days");
  });

  it("includePrivate counts private sessions when opted in", () => {
    const s = describeSessionStats(SESSIONS, { ...OPTIONS, includePrivate: true });
    expect(s.sessionCount).toBe(6);
    expect(s.excludedPrivateCount).toBe(0);
    expect(s.totalMinutes).toBe(1114);
    expect(s.includesPrivate).toBe(true);
  });

  it("duration distribution and net pace over timed sessions", () => {
    const s = describeSessionStats(SESSIONS, OPTIONS);
    expect(s.duration).toEqual({
      timedSessions: 5,
      meanMinutes: 23,
      medianMinutes: 20,
      typicalRangeMinutes: { low: 15, high: 30 },
      longestMinutes: 40,
      shortestMinutes: 10,
    });
    // 430 net words / 115 timed minutes.
    expect(s.wordsPerMinute).toBe(3.7);
    expect(s.wordsPerHour).toBe(224);
  });

  it("weekday and time-of-day shapes", () => {
    const s = describeSessionStats(SESSIONS, OPTIONS);
    expect(s.byWeekday).toHaveLength(7);
    expect(s.byWeekday[0]).toMatchObject({
      label: "Monday",
      sessions: 2,
      minutes: 40,
      words: 350,
    });
    expect(s.byWeekday[2]).toMatchObject({
      label: "Wednesday",
      sessions: 2,
      minutes: 60,
      words: 80,
    });
    expect(s.byWeekday[3]).toMatchObject({ label: "Thursday", sessions: 1 });
    expect(s.byWeekday[6]).toMatchObject({ label: "Sunday", sessions: 0 });

    const bucket = (name: string) =>
      s.byTimeOfDay.find((b) => b.bucket === name);
    expect(bucket("morning")).toMatchObject({ sessions: 2, minutes: 45 });
    expect(bucket("afternoon")).toMatchObject({ sessions: 1, minutes: 20 });
    expect(bucket("evening")).toMatchObject({ sessions: 1, minutes: 10 });
    expect(bucket("night")).toMatchObject({ sessions: 1, minutes: 40 });
    expect(s.unknownTimeCount).toBe(0);
  });

  it("per-document totals sorted by minutes, with a cap", () => {
    const s = describeSessionStats(SESSIONS, OPTIONS);
    expect(s.byDocument).toEqual([
      {
        documentId: "doc-2",
        sessions: 2,
        minutes: 60,
        words: 80,
        lastDateKey: "2026-12-09",
      },
      {
        documentId: "doc-1",
        sessions: 3,
        minutes: 55,
        words: 350,
        lastDateKey: "2026-12-10",
      },
    ]);
    const capped = describeSessionStats(SESSIONS, { ...OPTIONS, maxDocuments: 1 });
    expect(capped.byDocument).toHaveLength(1);
    expect(capped.omittedDocumentCount).toBe(1);
  });

  it("recent window restated beside the window before it", () => {
    const s = describeSessionStats(SESSIONS, OPTIONS);
    expect(s.recent).toMatchObject({
      fromDateKey: "2026-12-04",
      toDateKey: "2026-12-10",
      days: 7,
      sessions: 5,
      minutes: 115,
      words: 430,
      activeDays: 3,
    });
    expect(s.previous).toMatchObject({
      fromDateKey: "2026-11-27",
      toDateKey: "2026-12-03",
      sessions: 0,
    });
    expect(s.detailLines).toContain(
      "1 hour 55 minutes across 5 sessions in the last 7 days.",
    );
    expect(s.detailLines).toContain("No sessions in the 7 days before that.");
  });

  it("detail copy is descriptive and neutral", () => {
    const s = describeSessionStats(SESSIONS, OPTIONS);
    const copy = [s.headline, ...s.detailLines].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(copy).toContain("typical session runs about 20 minutes");
    expect(copy).toContain("224 words an hour");
    expect(copy).toContain("Mornings hold the most sessions (2 of 5");
    expect(copy).toContain("1 session is still in progress.");
    expect(copy).toContain("1 private session is not counted here.");
  });

  it("accepts WritingSessionRecord values structurally", () => {
    const records: WritingSessionRecord[] = [
      {
        id: "s1",
        documentId: null,
        dateKey: "2026-12-07",
        startedAt: utc(7, 9),
        endedAt: utc(7, 9, 25),
        minutes: 25,
        scenes: 0,
        bars: 8,
        words: 120,
        intention: null,
        parkNote: null,
        isPrivate: false,
      },
    ];
    const s = describeSessionStats(records, { timeZone: "UTC" });
    expect(s.sessionCount).toBe(1);
    expect(s.totalBars).toBe(8);
    expect(s.byDocument[0].documentId).toBeNull();
    // No clock given: the window anchors on the latest session day.
    expect(s.recent?.toDateKey).toBe("2026-12-07");
  });

  it("empty and unreadable input", () => {
    const empty = describeSessionStats([]);
    expect(empty.sessionCount).toBe(0);
    expect(empty.headline).toBe("No sessions recorded yet");
    expect(empty.duration.medianMinutes).toBeNull();
    expect(empty.wordsPerMinute).toBeNull();
    expect(empty.recent).toBeNull();
    expect(empty.detailLines.join(" ")).not.toMatch(BANNED_COPY);

    const messy = describeSessionStats(
      [null, undefined, 42, { minutes: 15, words: 90 }] as unknown as SessionStatInput[],
    );
    expect(messy.unreadableCount).toBe(3);
    expect(messy.sessionCount).toBe(1);
    expect(messy.totalMinutes).toBe(15);
    expect(messy.unknownTimeCount).toBe(1);
    expect(messy.activeDays).toBe(0);
    expect(messy.sessionsPerActiveDay).toBeNull();
  });

  it("minutes derive from timestamps; explicit minutes win; junk clamps", () => {
    const derived = describeSessionStats(
      [{ startedAt: utc(7, 9), endedAt: utc(7, 9, 45), words: 90 }],
      { timeZone: "UTC" },
    );
    expect(derived.totalMinutes).toBe(45);
    expect(derived.firstDateKey).toBe("2026-12-07");

    const explicit = describeSessionStats(
      [{ startedAt: utc(7, 9), endedAt: utc(7, 10), minutes: 12 }],
      { timeZone: "UTC" },
    );
    expect(explicit.totalMinutes).toBe(12);

    const junk = describeSessionStats([
      { minutes: -30, words: Number.NaN, scenes: -2, dateKey: "not-a-date" },
    ]);
    expect(junk.totalMinutes).toBe(0);
    expect(junk.totalWords).toBe(0);
    expect(junk.totalScenes).toBe(0);
    expect(junk.activeDays).toBe(0);
    expect(junk.duration.timedSessions).toBe(0);
  });

  it("in-progress without a clock invents no minutes", () => {
    const s = describeSessionStats(
      [{ startedAt: utc(10, 8), endedAt: null, dateKey: "2026-12-10" }],
      { timeZone: "UTC" },
    );
    expect(s.inProgressCount).toBe(1);
    expect(s.totalMinutes).toBe(0);
    expect(s.duration.timedSessions).toBe(0);
  });

  it("net-trimming pace is stated plainly, not as a failure", () => {
    const s = describeSessionStats([{ minutes: 60, words: -120 }]);
    expect(s.wordsPerHour).toBe(-120);
    const copy = s.detailLines.join(" ");
    expect(copy).toContain("trimmed more than they added");
    expect(copy).not.toMatch(BANNED_COPY);
  });
});
