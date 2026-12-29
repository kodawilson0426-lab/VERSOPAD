/*
 * Wave 30 lane 4 tests: work depth (workDepth.ts).
 * Anchors: work exists only when the writer marked it (fields or
 * namespaced work:/worked:/work-kind:/work-start:/work-end: tags)
 * — titles and body text are never scanned, bare ordinary tags
 * like `shift` or `busy` are not marks, duration / start / end
 * never imply one another and no duration is calculated from
 * clock times, a stated duration stays as stated (bare figures
 * and words unbanded, ranges keep both ends, approximate
 * flagged), ambiguous bare hours are not guessed, mood/energy
 * co-occurrence needs both sides declared, private entries count
 * by existence with exclusions stated, quiet stretches subtract
 * nothing and returns are counted as returns, and there is no
 * score, grading, output measure, schedule pressure, causal
 * claim, or health claim anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  WORK_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  WORK_DEPTH_DEFAULT_WINDOW_DAYS,
  WORK_DEPTH_DISCLAIMER,
  WORK_DURATION_BAND_ORDER,
  WORK_PROMPTS,
  displayWorkLabel,
  extractWorkMarks,
  filterWorkEntries,
  formatWorkClock,
  isWorkMarkedEntry,
  normalizeWorkLabel,
  parseDeclaredWorkClockTime,
  parseDeclaredWorkDuration,
  profileWorkEntry,
  workClockWindowForMinutes,
  workDepth,
  workDepthChart,
  workDepthText,
  workDescriptorTagFor,
  workDurationBandForMinutes,
  workEndTagFor,
  workHourBandForHour,
  workKindTagFor,
  workLocalHour,
  workMarkerTagFor,
  workProjectTagFor,
  workPromptForDate,
  workStartTagFor,
  workTagFor,
  workWeekdayOf,
  workedTagFor,
  type WorkEntry,
} from "../src/journal/workDepth";

const TZ = "UTC";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<WorkEntry> = {},
): WorkEntry => ({
  id: `work-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: WorkEntry[], options = {}) =>
  workDepth(entries, { today: TODAY, timeZone: TZ, ...options });

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|burnout|overworked|diagnos|healthy|unhealthy|enough work|too little|recommended|causes|improves|boosts|effective|score|ranked|best work|worst work|lazy|hustle/i;

/**
 * Ten marked readable entries, one unmarked readable entry full of
 * work words, and one private entry carrying work tags. Kind
 * sequence: drafting, admin, drafting, drafting, admin, drafting,
 * shift, drafting, admin.
 */
const mainFixture = (): WorkEntry[] => [
  entry("2026-09-01", 13, {
    workKind: "drafting",
    worked: "2h30m",
    workStart: "09:30",
    workEnd: "12:00",
    workDescriptor: "steady",
    workMarker: "desk",
    workProject: "novel",
    mood: "quiet",
    energy: 2,
  }),
  entry("2026-09-02", 10, {
    tags: [
      "work:admin",
      "worked:1h",
      "work-start:8:15am",
      "work-end:9:15am",
      "mood:quiet",
    ],
  }),
  entry("2026-09-03", 18, {
    work: "drafting",
    workHours: 5,
    workStart: "09:00",
    workEnd: "17:00",
    workDescriptor: "scattered",
    workProject: "novel",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-10-05", 12, {
    tags: [
      "work:about 45m",
      "work-start:early",
      "work-end:late",
      "work:drafting",
      "work-descriptor:steady",
      "mood:quiet",
    ],
    energy: 3,
  }),
  entry("2026-10-06", 19, {
    workKind: "admin",
    workDuration: "2-5h",
    workStart: "13:00",
    workEnd: "18:30",
  }),
  entry("2026-11-02", 13, {
    workKind: "drafting",
    worked: "150m",
    workStart: "09:30",
    workEnd: "12:30",
    workDescriptor: "steady",
    workProject: "essays",
    mood: "hushed",
  }),
  entry("2026-12-01", 17, {
    workKind: "shift",
    workHours: 9,
    workStart: "06:30",
    workEnd: "16:30",
    mood: "quiet",
  }),
  entry("2026-12-02", 12, {
    workKind: "drafting",
    worked: 2,
    workDescriptor: "scattered",
    energy: "wired",
  }),
  entry("2026-12-03", 13, {
    tags: [
      "work-kind:admin",
      "worked:3h15m",
      "work-start:09:00",
      "work-end:12:15",
      "mood:hopeful",
    ],
  }),
  entry("2026-12-10", 12, { work: true, workMarker: "note" }),
  entry("2026-12-04", 12, {
    title: "Long shift at the office",
    bodyText: "Meeting after meeting; the deadline moved and I stayed late.",
    tags: ["job", "shift", "busy", "meeting", "office"],
    mood: "quiet",
  }),
  entry("2026-12-05", 12, {
    private: true,
    tags: ["work:12h", "work-kind:secret", "mood:secret"],
    bodyText: "private words",
  }),
];

describe("work labels and stated durations", () => {
  it("normalizes labels without rewording them", () => {
    expect(normalizeWorkLabel("  Deep_Focus ")).toBe("deep-focus");
    expect(normalizeWorkLabel("#drafting")).toBe("drafting");
    expect(normalizeWorkLabel("")).toBeNull();
    expect(normalizeWorkLabel("!!!")).toBeNull();
    expect(normalizeWorkLabel(7)).toBeNull();
    expect(displayWorkLabel("deep-focus")).toBe("Deep focus");
  });

  it("bands stated minutes by the written thresholds only", () => {
    expect(WORK_DURATION_BAND_ORDER).toHaveLength(7);
    expect(workDurationBandForMinutes(0)).toBe("under-1h");
    expect(workDurationBandForMinutes(59)).toBe("under-1h");
    expect(workDurationBandForMinutes(60)).toBe("1-to-under-2h");
    expect(workDurationBandForMinutes(120)).toBe("2-to-under-4h");
    expect(workDurationBandForMinutes(600)).toBe("10h-or-more");
    expect(workDurationBandForMinutes(-1)).toBeNull();
    expect(workDurationBandForMinutes(Number.NaN)).toBeNull();
  });

  it("parses figures with units exactly as stated", () => {
    expect(parseDeclaredWorkDuration("2h30m")).toMatchObject({
      minutes: 150,
      band: "2-to-under-4h",
      unitDeclared: true,
      approximate: false,
    });
    expect(parseDeclaredWorkDuration("2.5 hours")?.minutes).toBe(150);
    expect(parseDeclaredWorkDuration("150m")?.minutes).toBe(150);
    expect(parseDeclaredWorkDuration("2 hours 30 minutes")?.minutes).toBe(150);
    expect(parseDeclaredWorkDuration("2:30")?.minutes).toBe(150);
    expect(parseDeclaredWorkDuration("0h")).toMatchObject({
      minutes: 0,
      band: "under-1h",
    });
  });

  it("keeps approximate flags, ranges, words, and bare figures honest", () => {
    expect(parseDeclaredWorkDuration("about 2h")).toMatchObject({
      minutes: 120,
      approximate: true,
      band: "2-to-under-4h",
    });
    expect(parseDeclaredWorkDuration("~150m")?.approximate).toBe(true);
    const spanning = parseDeclaredWorkDuration("2-5h");
    expect(spanning).toMatchObject({
      minutes: null,
      lowMinutes: 120,
      highMinutes: 300,
      band: null,
      spannedBands: ["2-to-under-4h", "4-to-under-6h"],
    });
    expect(parseDeclaredWorkDuration("2-3h")?.band).toBe("2-to-under-4h");
    expect(parseDeclaredWorkDuration("all-day")).toMatchObject({
      minutes: null,
      band: null,
      declaredWord: "all-day",
    });
    expect(parseDeclaredWorkDuration(2)).toMatchObject({
      figure: 2,
      minutes: null,
      band: null,
      unitDeclared: false,
    });
    expect(parseDeclaredWorkDuration("2")).toMatchObject({ figure: 2 });
    expect(parseDeclaredWorkDuration(2, "h")?.minutes).toBe(120);
    expect(parseDeclaredWorkDuration(150, "m")?.minutes).toBe(150);
  });

  it("rejects unusable durations instead of repairing them", () => {
    expect(parseDeclaredWorkDuration("2h90m")).toBeNull();
    expect(parseDeclaredWorkDuration("2.5h30m")).toBeNull();
    expect(parseDeclaredWorkDuration("49h")).toBeNull();
    expect(parseDeclaredWorkDuration("-2h")).toBeNull();
    expect(parseDeclaredWorkDuration("2x")).toBeNull();
    expect(parseDeclaredWorkDuration("")).toBeNull();
    expect(parseDeclaredWorkDuration(null)).toBeNull();
  });
});

describe("declared clock times", () => {
  it("parses 24h and 12h clock times into the same windows", () => {
    expect(parseDeclaredWorkClockTime("09:30", "start")).toMatchObject({
      minutes: 570,
      clock: "09:30",
      window: "09-12",
    });
    expect(parseDeclaredWorkClockTime("9:30am", "start")?.minutes).toBe(570);
    expect(parseDeclaredWorkClockTime("5:05pm", "end")).toMatchObject({
      minutes: 1025,
      clock: "17:05",
      window: "15-18",
    });
    expect(parseDeclaredWorkClockTime("12:00am", "start")?.minutes).toBe(0);
    expect(parseDeclaredWorkClockTime("12:00pm", "end")?.minutes).toBe(720);
    expect(parseDeclaredWorkClockTime("midnight", "start")?.minutes).toBe(0);
    expect(parseDeclaredWorkClockTime("noon", "end")?.minutes).toBe(720);
    expect(parseDeclaredWorkClockTime("17", "end")?.minutes).toBe(1020);
    expect(parseDeclaredWorkClockTime("24:00", "end")?.clock).toBe("00:00");
  });

  it("never guesses an ambiguous bare hour; timing words stay words", () => {
    expect(parseDeclaredWorkClockTime("9", "start")).toBeNull();
    expect(parseDeclaredWorkClockTime("5", "end")).toBeNull();
    expect(parseDeclaredWorkClockTime("25:00", "end")).toBeNull();
    expect(parseDeclaredWorkClockTime("early", "start")).toMatchObject({
      minutes: null,
      window: null,
      declaredWord: "early",
    });
    expect(
      parseDeclaredWorkClockTime("after lunch", "start")?.declaredWord,
    ).toBe("after-lunch");
  });

  it("windows and clock formatting are plain clock arithmetic", () => {
    expect(workClockWindowForMinutes(9 * 60)).toBe("09-12");
    expect(workClockWindowForMinutes(30)).toBe("00-03");
    expect(workClockWindowForMinutes(21 * 60)).toBe("21-24");
    expect(formatWorkClock(570)).toBe("09:30");
    expect(formatWorkClock(1440)).toBe("00:00");
  });
});

describe("extractWorkMarks: writer-declared only", () => {
  it("reads fields and namespaced tags, fields first", () => {
    const marks = extractWorkMarks(
      entry("2026-12-01", 12, {
        workKind: "drafting",
        worked: "2h",
        workStart: "09:00",
        tags: [
          "worked:5h",
          "work-end:17:00",
          "work-marker:desk",
          "work-project:novel",
        ],
      }),
    );
    expect(marks.source).toBe("field-and-tag");
    expect(marks.kinds).toEqual(["drafting"]);
    expect(marks.duration?.minutes).toBe(120);
    expect(marks.extraDurations.map((d) => d.minutes)).toEqual([300]);
    expect(marks.start?.clock).toBe("09:00");
    expect(marks.end?.clock).toBe("17:00");
    expect(marks.markers).toEqual(["desk"]);
    expect(marks.projects).toEqual(["novel"]);
  });

  it("never scans title or body, and bare ordinary tags do not mark", () => {
    const e = entry("2026-12-01", 12, {
      title: "Worked a long shift",
      bodyText: "Started at nine, ended at five, meetings all day.",
      tags: ["job", "shift", "busy", "meeting", "office", "deadline"],
    });
    expect(extractWorkMarks(e).isMarked).toBe(false);
    expect(isWorkMarkedEntry(e)).toBe(false);
    expect(profileWorkEntry(e, { timeZone: TZ })?.isMarked).toBe(false);
  });

  it("duration, start, and end never imply one another", () => {
    const timingOnly = extractWorkMarks(
      entry("2026-12-01", 12, { workStart: "09:00", workEnd: "17:00" }),
    );
    // No elapsed duration is calculated from the stated clock times.
    expect(timingOnly.duration).toBeNull();
    const durationOnly = extractWorkMarks(
      entry("2026-12-01", 12, { worked: "8h" }),
    );
    expect(durationOnly.start).toBeNull();
    expect(durationOnly.end).toBeNull();
    expect(durationOnly.kinds).toEqual([]);
  });

  it("extra durations are reported, never summed", () => {
    const marks = extractWorkMarks(
      entry("2026-12-01", 12, {
        worked: "2h",
        tags: ["worked:1h", "work-marker:call"],
      }),
    );
    expect(marks.duration?.minutes).toBe(120);
    expect(marks.extraDurations.map((d) => d.minutes)).toEqual([60]);
  });

  it("work: words split into kinds and duration words", () => {
    const marks = extractWorkMarks(
      entry("2026-12-01", 12, {
        tags: ["work:drafting", "work:all-day"],
      }),
    );
    expect(marks.kinds).toEqual(["drafting"]);
    expect(marks.duration?.declaredWord).toBe("all-day");
    const fieldWord = extractWorkMarks(
      entry("2026-12-01", 12, { workDuration: "drafting" }),
    );
    expect(fieldWord.duration?.declaredWord).toBe("drafting");
    expect(fieldWord.kinds).toEqual([]);
    const workedWord = extractWorkMarks(
      entry("2026-12-01", 12, { tags: ["worked:brief"] }),
    );
    expect(workedWord.duration?.declaredWord).toBe("brief");
    expect(workedWord.kinds).toEqual([]);
  });

  it("work:false overrides everything else", () => {
    const off = extractWorkMarks(
      entry("2026-12-01", 12, {
        work: false,
        worked: "8h",
        tags: ["work:drafting", "worked:8h"],
      }),
    );
    expect(off).toMatchObject({ isMarked: false, source: "explicit-off" });
  });

  it("private entries withhold everything, even passed-in marks", () => {
    const marks = extractWorkMarks(
      entry("2026-12-01", 12, {
        private: true,
        worked: "8h",
        workKind: "secret",
        tags: ["work:drafting", "mood:secret"],
      }),
    );
    expect(marks).toMatchObject({
      isMarked: false,
      source: "private",
      withheldPrivate: true,
      duration: null,
      kinds: [],
    });
    expect(
      profileWorkEntry(
        entry("2026-12-01", 12, { locked: true, worked: "8h" }),
        { timeZone: TZ },
      ),
    ).toBeNull();
  });

  it("unusable and ambiguous marks are stated, not silently dropped", () => {
    const marks = extractWorkMarks(
      entry("2026-12-01", 12, {
        tags: ["worked:", "work-start:", "work-end:5", "worked:2x", "work-kind:"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.invalidMarks).toEqual([
      "worked",
      "work-start",
      "work-end",
      "worked",
      "work-kind",
    ]);
  });

  it("bare work tag marks; tag helpers round-trip", () => {
    expect(
      extractWorkMarks(entry("2026-12-01", 12, { tags: ["work"] })).isMarked,
    ).toBe(true);
    expect(workTagFor()).toBe("work");
    expect(workTagFor("drafting")).toBe("work:drafting");
    expect(workTagFor("2h30m")).toBe("work:2h30m");
    expect(workedTagFor("about 2h")).toBe("worked:about2h");
    expect(workKindTagFor("deep focus")).toBe("work-kind:deep-focus");
    expect(workDescriptorTagFor("steady")).toBe("work-descriptor:steady");
    expect(workMarkerTagFor("paired up")).toBe("work-marker:paired-up");
    expect(workProjectTagFor("novel")).toBe("work-project:novel");
    expect(workStartTagFor("9:30am")).toBe("work-start:9:30am");
    expect(workEndTagFor("late")).toBe("work-end:late");
    expect(workEndTagFor("5")).toBeNull();
  });

  it("caps kinds, descriptors, markers, projects, counting the rest", () => {
    const marks = extractWorkMarks(
      entry("2026-12-01", 12, {
        workKinds: Array.from({ length: 10 }, (_, i) => `kind-${i}`),
        workDescriptors: Array.from({ length: 10 }, (_, i) => `word-${i}`),
        workMarkers: Array.from({ length: 14 }, (_, i) => `mark-${i}`),
        workProjects: Array.from({ length: 10 }, (_, i) => `proj-${i}`),
      }),
    );
    expect(marks.kinds).toHaveLength(8);
    expect(marks.descriptors).toHaveLength(8);
    expect(marks.markers).toHaveLength(12);
    expect(marks.projects).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(8);
  });
});

describe("profiles, filter, prompts", () => {
  it("profiles writing time separately from declared work timing", () => {
    const profile = profileWorkEntry(
      entry("2026-12-01", 20, {
        workStart: "09:30",
        workEnd: "17:00",
        worked: "2h",
      }),
      { timeZone: TZ },
    );
    expect(profile).toMatchObject({
      dateKey: "2026-12-01",
      hour: 20,
      hourBand: "evening",
    });
    expect(profile?.start?.clock).toBe("09:30");
    expect(workHourBandForHour(23)).toBe("late-evening");
    expect(workLocalHour(at("2026-12-01", 20), TZ)).toBe(20);
    expect(workWeekdayOf("2026-12-01")).toBe(2);
  });

  it("filter matches kind, band, window, and project; never private", () => {
    const entries = mainFixture();
    expect(filterWorkEntries(entries, "drafting", { timeZone: TZ })).toHaveLength(5);
    expect(
      filterWorkEntries(entries, "2-to-under-4h", { timeZone: TZ }),
    ).toHaveLength(3);
    expect(filterWorkEntries(entries, "09-12", { timeZone: TZ })).toHaveLength(5);
    expect(filterWorkEntries(entries, "novel", { timeZone: TZ })).toHaveLength(2);
    expect(filterWorkEntries(entries, "secret", { timeZone: TZ })).toHaveLength(0);
    expect(filterWorkEntries(entries, "shift", { timeZone: TZ })).toHaveLength(1);
  });

  it("prompts are deterministic per day and invite, never demand", () => {
    expect(WORK_PROMPTS.length).toBeGreaterThanOrEqual(10);
    expect(workPromptForDate("2026-12-10")).toEqual(
      workPromptForDate("2026-12-10"),
    );
    expect(workPromptForDate("not-a-date")).toBeNull();
    for (const prompt of WORK_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_COPY);
    }
  });
});

describe("workDepth aggregate", () => {
  it("counts marked, unmarked, and private-by-existence plainly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalEntries).toBe(12);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.readableEntries).toBe(11);
    expect(depth.markedEntries).toBe(10);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.markedShare).toBe(0.9091);
    expect(depth.markedDays).toBe(10);
    expect(depth.label).toContain("10 of 11 readable entries carry a work mark");
    expect(depth.label).toContain("1 private entry is counted by existence only");
    expect(depth.disclaimer).toBe(WORK_DEPTH_DISCLAIMER);
  });

  it("summarizes stated durations as stated, bands and all", () => {
    const depth = depthOf(mainFixture());
    expect(depth.durationEntries).toBe(9);
    expect(depth.duration.figureEntries).toBe(7);
    expect(depth.duration.rangeEntries).toBe(1);
    expect(depth.duration.unitUndeclaredEntries).toBe(1);
    expect(depth.duration.approximateEntries).toBe(1);
    expect(depth.duration.minutes).toEqual({
      entries: 7,
      min: 45,
      max: 540,
      mean: 205.71,
      median: 150,
    });
    const band = (id: string) =>
      depth.duration.bands.find((row) => row.band === id);
    expect(band("2-to-under-4h")).toMatchObject({ entries: 3, days: 3 });
    expect(band("under-1h")).toMatchObject({
      entries: 1,
      approximateEntries: 1,
    });
    expect(band("spanning-bands")?.entries).toBe(1);
    expect(band("unit-undeclared")?.entries).toBe(1);
    expect(band("stated-word")?.entries).toBe(0);
    expect(depth.duration.bands).toHaveLength(10);
  });

  it("summarizes start and end windows without deriving a duration", () => {
    const depth = depthOf(mainFixture());
    expect(depth.startEntries).toBe(8);
    expect(depth.start.clockEntries).toBe(7);
    expect(depth.start.wordEntries).toBe(1);
    expect(depth.start.words[0]).toMatchObject({ label: "early", entries: 1 });
    expect(
      depth.start.windows.find((row) => row.window === "09-12"),
    ).toMatchObject({ entries: 4, days: 4 });
    expect(depth.start.topClockTimes[0]).toEqual({
      label: "09:00",
      entries: 2,
    });
    expect(depth.end.clockEntries).toBe(7);
    expect(
      depth.end.windows.find((row) => row.window === "12-15")?.entries,
    ).toBe(3);
    expect(depth.bothTimingEntries).toBe(8);
    expect(depth.timingCrossRead.bothClockEntries).toBe(7);
    // Timing words (entry 4) and no timing at all (entries 8, 10).
    expect(depth.timingCrossRead.neitherClockEntries).toBe(3);
    expect(depth.timingCrossRead.matrix).toContainEqual({
      startWindow: "09-12",
      endWindow: "12-15",
      entries: 3,
      days: 3,
    });
  });

  it("traces kinds, descriptors, and projects in the writer's words", () => {
    const depth = depthOf(mainFixture());
    expect(depth.kindEntries).toBe(9);
    expect(depth.distinctKinds).toBe(3);
    expect(depth.kinds[0]).toMatchObject({
      label: "drafting",
      entries: 5,
      days: 5,
      share: 0.5,
    });
    expect(depth.descriptors[0]).toMatchObject({ label: "steady", entries: 3 });
    expect(depth.projects[0]).toMatchObject({ label: "novel", entries: 2 });
    expect(depth.breadth).toMatchObject({
      mentions: 9,
      breadthEquivalentKinds: 2.31,
      multiDayKinds: 2,
    });
    expect(depth.breadth.topKind).toMatchObject({
      kind: "drafting",
      shareOfMentions: 0.5556,
    });
  });

  it("describes the order of kind marks as marks only", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sequence.sequenceEntries).toBe(9);
    expect(depth.sequence.steps).toBe(8);
    expect(depth.sequence.stays).toBe(1);
    expect(depth.sequence.changes).toBe(7);
    expect(depth.sequence.returnsAfterElsewhere).toBe(5);
    expect(depth.sequence.distinctKinds).toBe(3);
    expect(depth.sequence.currentRun).toMatchObject({
      kind: "admin",
      entries: 1,
    });
    expect(depth.sequence.routes[0]).toEqual({
      from: "drafting",
      to: "admin",
      entries: 3,
    });
  });

  it("runs, gaps, and returns subtract nothing for quiet stretches", () => {
    const depth = depthOf(mainFixture());
    expect(depth.declaredDays.days).toBe(10);
    expect(depth.declaredDays.longestRun).toMatchObject({
      firstDay: "2026-09-01",
      lastDay: "2026-09-03",
      days: 3,
    });
    expect(depth.declaredDays.gaps).toBe(9);
    expect(depth.declaredDays.nextDay).toBe(5);
    expect(depth.declaredDays.quiet1To6).toBe(1);
    expect(depth.declaredDays.quiet7To29).toBe(2);
    expect(depth.declaredDays.quiet30Plus).toBe(1);
    expect(depth.declaredDays.medianGapDays).toBe(1);
    expect(depth.declaredDays.meanGapDays).toBe(11.11);
    expect(depth.declaredDays.longestQuiet).toEqual({
      afterDay: "2026-09-03",
      beforeDay: "2026-10-05",
      quietDays: 31,
    });
    expect(depth.returnAfterQuietDays).toBe(
      WORK_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    );
    expect(depth.returnCount).toBe(3);
    expect(depth.returns[0]).toMatchObject({
      kind: "drafting",
      returnedOn: "2026-10-05",
    });
  });

  it("months, years, and recent-vs-prior windows count declared marks", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months.map((m) => m.monthKey)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(depth.months[0]).toMatchObject({
      markedEntries: 3,
      durationEntries: 3,
      newKinds: ["drafting", "admin"],
    });
    expect(depth.months[3]).toMatchObject({
      markedEntries: 4,
      durationEntries: 3,
      startEntries: 2,
      endEntries: 2,
    });
    expect(depth.years).toHaveLength(1);
    expect(depth.windowDays).toBe(WORK_DEPTH_DEFAULT_WINDOW_DAYS);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 4,
      durationEntries: 3,
    });
    expect(depth.priorWindow).toMatchObject({
      markedEntries: 1,
      durationEntries: 1,
    });
  });

  it("mood/energy co-occurrence needs both sides declared", () => {
    const depth = depthOf(mainFixture());
    const cross = depth.moodEnergyCrossRead;
    expect(cross.workAndMoodEntries).toBe(7);
    expect(cross.workWithoutMoodEntries).toBe(3);
    expect(cross.moodWithoutWorkEntries).toBe(1);
    expect(cross.moods[0]).toMatchObject({ label: "quiet", entries: 4 });
    expect(cross.kindAndMoodEntries).toBe(7);
    expect(cross.kindMoodMatrix).toContainEqual({
      kind: "drafting",
      mood: "quiet",
      entries: 2,
      days: 2,
    });
    expect(cross.workAndEnergyEntries).toBe(4);
    expect(cross.energyLabels[0]).toMatchObject({ label: "wired", entries: 1 });
    expect(cross.energyRatings).toEqual({ entries: 3, mean: 3, median: 3, min: 2, max: 4 });
    expect(cross.energyWithoutWorkEntries).toBe(0);
  });

  it("observations are gated, descriptive, and carry sample sizes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThan(0);
    expect(depth.observations.length).toBeLessThanOrEqual(6);
    expect(depth.observations.join("\n")).toContain("of 9 declared durations");
    expect(depth.observations.join("\n")).toContain("co-occurrence");
    const thin = depthOf([
      entry("2026-12-01", 12, { workKind: "drafting", mood: "quiet" }),
      entry("2026-12-02", 12, { workKind: "drafting", mood: "quiet" }),
    ]);
    expect(thin.observations).toEqual([]);
  });

  it("chart and text render stated bands with the disclaimer", () => {
    const depth = depthOf(mainFixture());
    const chart = workDepthChart(depth);
    expect(chart.maxEntries).toBe(3);
    expect(chart.bars.map((bar) => bar.band)).toEqual([
      "under-1h",
      "1-to-under-2h",
      "2-to-under-4h",
      "4-to-under-6h",
      "8-to-under-10h",
    ]);
    expect(chart.bars[2].width).toBe(1);
    const text = workDepthText(depth);
    expect(text).toContain("2-to-under-4h 3");
    expect(text).toContain("no duration is calculated from them");
    expect(text).toContain(WORK_DEPTH_DISCLAIMER);
    expect(text.replace(WORK_DEPTH_DISCLAIMER, "")).not.toMatch(BANNED_COPY);
  });

  it("no grading, output, causal, or health copy anywhere in the result", () => {
    const depth = depthOf(mainFixture());
    const { disclaimer: _disclaimer, ...rest } = depth;
    expect(JSON.stringify(rest)).not.toMatch(BANNED_COPY);
    expect(WORK_DEPTH_DISCLAIMER).toContain("health claim");
  });

  it("is order-independent and caps profiles keeping the most recent", () => {
    const entries = mainFixture();
    const forward = depthOf(entries);
    const shuffled = depthOf([...entries].reverse());
    expect(shuffled.markedEntries).toBe(forward.markedEntries);
    expect(shuffled.duration.minutes).toEqual(forward.duration.minutes);
    expect(shuffled.sequence).toEqual(forward.sequence);
    expect(shuffled.label).toBe(forward.label);
    const capped = depthOf(entries, { maxProfiles: 3 });
    expect(capped.profiles).toHaveLength(3);
    expect(capped.profilesOmitted).toBe(8);
    expect(capped.profiles[2].dateKey).toBe("2026-12-10");
  });

  it("invalid dates, future entries, and explicit-off are stated", () => {
    const depth = depthOf([
      entry("2026-12-01", 12, { worked: "2h" }),
      entry("2026-12-20", 12, { worked: "3h" }),
      entry("2026-12-02", 12, { work: false, tags: ["worked:9h"] }),
      {
        id: "bad-date",
        title: "Entry",
        createdAt: Number.NaN,
        updatedAt: Number.NaN,
        worked: "2h",
      },
    ]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.futureEntries).toBe(1);
    expect(depth.explicitOffEntries).toBe(1);
    expect(depth.markedEntries).toBe(2);
    expect(depth.label).toContain("an unusable date");
    expect(depth.label).toContain("dated after today");
  });

  it("empty and unmarked inputs describe themselves plainly", () => {
    const empty = depthOf([]);
    expect(empty.label).toContain("No readable entries yet");
    expect(empty.markedEntries).toBe(0);
    expect(empty.duration.bands.every((row) => row.entries === 0)).toBe(true);
    expect(empty.observations).toEqual([]);
    const unmarked = depthOf([
      entry("2026-12-01", 12, {
        bodyText: "worked all day on the shift, meeting after meeting",
      }),
    ]);
    expect(unmarked.label).toContain("none with a work mark yet");
    expect(unmarked.durationEntries).toBe(0);
  });

  it("options clamp: window, return threshold, label caps", () => {
    const depth = depthOf(mainFixture(), {
      windowDays: 7,
      returnAfterQuietDays: 40,
      maxLabels: 1,
    });
    expect(depth.windowDays).toBe(7);
    expect(depth.recentWindow.startDay).toBe("2026-12-04");
    expect(depth.returnCount).toBe(1);
    expect(depth.kinds).toHaveLength(1);
    expect(depth.kindsOmitted).toBe(2);
  });
});
