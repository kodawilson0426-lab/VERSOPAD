/*
 * Wave 27 lane 4 tests: sleep depth (sleepDepth.ts).
 * Anchors: sleep exists only when the writer marked it (fields or
 * namespaced sleep:/slept:/bedtime:/wake:/dreamt: tags) — titles
 * and body text are never scanned, a bare `tired` tag is not a
 * mark, dreamt: is its own declaration distinct from dreamDepth
 * (dream: motif tags are never read), duration / bedtime / wake /
 * dreamt never imply one another and no duration is calculated
 * from clock times, a stated duration stays as stated (bare
 * figures and words unbanded, ranges keep both ends, approximate
 * flagged), ambiguous bare hours are not guessed, mood/energy
 * co-occurrence needs both sides declared, private entries count
 * by existence with exclusions stated, quiet stretches subtract
 * nothing and returns are counted as returns, and there is no
 * score, grading, diagnosis, schedule pressure, causal claim, or
 * health claim anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  SLEEP_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  SLEEP_DEPTH_DEFAULT_WINDOW_DAYS,
  SLEEP_DEPTH_DISCLAIMER,
  SLEEP_DREAMT_STATES,
  SLEEP_DURATION_BAND_ORDER,
  SLEEP_PROMPTS,
  bedtimeTagFor,
  displaySleepLabel,
  dreamtTagFor,
  extractSleepMarks,
  filterSleepEntries,
  formatSleepClock,
  isSleepMarkedEntry,
  normalizeSleepDreamtState,
  normalizeSleepLabel,
  parseDeclaredClockTime,
  parseDeclaredSleepDuration,
  profileSleepEntry,
  profileSleepText,
  sleepBedtimeWindowForMinutes,
  sleepDepth,
  sleepDepthChart,
  sleepDepthText,
  sleepDurationBandForMinutes,
  sleepHourBandForHour,
  sleepLocalHour,
  sleepMarkerTagFor,
  sleepPromptForDate,
  sleepTagFor,
  sleepWakeWindowForMinutes,
  sleepWeekdayOf,
  sleptTagFor,
  wakeTagFor,
  type SleepEntry,
} from "../src/journal/sleepDepth";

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
  extra: Partial<SleepEntry> = {},
): SleepEntry => ({
  id: `sleep-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: SleepEntry[], options = {}) =>
  sleepDepth(entries, { today: TODAY, timeZone: TZ, ...options });

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|insomnia|diagnos|healthy|unhealthy|enough sleep|too little|sleep deprived|deficit|recommended|causes|improves|boosts|effective|score|ranked|best sleep|worst sleep/i;

/**
 * Ten marked readable entries, one unmarked readable entry full of
 * sleep and dream words, and one private entry carrying sleep
 * tags. Banded sequence: 7-8, 6-7, 8-9, 5-6, 7-8, 9-10, 7-8.
 */
const mainFixture = (): SleepEntry[] => [
  entry("2026-09-01", 7, {
    slept: "7h30m",
    bedtime: "23:30",
    wake: "07:05",
    dreamt: "remembered",
    sleepDescriptor: "restless",
    sleepMarker: "alarm",
    mood: "quiet",
    energy: 2,
    bodyText: "- night\n- window",
  }),
  entry("2026-09-02", 7, {
    tags: [
      "slept:6h",
      "bedtime:11:45pm",
      "wake:6:15am",
      "dreamt:yes",
      "mood:quiet",
    ],
  }),
  entry("2026-09-03", 9, {
    sleep: "8h",
    bedtime: "22:15",
    wake: "06:15",
    dreamt: false,
    sleepDescriptor: "settled",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-10-05", 9, {
    tags: [
      "sleep:about 5h30m",
      "bedtime:late",
      "wake:early",
      "dreamt:unsure",
      "sleep:restless",
      "mood:quiet",
    ],
    energy: 3,
  }),
  entry("2026-10-06", 12, {
    sleepDuration: "6-8h",
    bedtime: "00:30",
    wake: "08:00",
  }),
  entry("2026-11-02", 8, {
    slept: "450m",
    bedtime: "23:30",
    wake: "07:00",
    dreamt: "remembered",
    sleepDescriptor: "settled",
    mood: "hushed",
  }),
  entry("2026-12-01", 7, {
    sleepHours: 9,
    bedtime: "21:30",
    wake: "06:30",
    dreamt: "half-remembered",
    mood: "quiet",
  }),
  entry("2026-12-02", 12, {
    slept: 7,
    sleepDescriptor: "restless",
    energy: "wired",
  }),
  entry("2026-12-03", 12, {
    tags: [
      "slept:7h15m",
      "bedtime:23:00",
      "wake:06:45",
      "dreamt:not-remembered",
      "mood:hopeful",
    ],
  }),
  entry("2026-12-10", 12, { sleep: true, sleepMarker: "morning-note" }),
  entry("2026-12-04", 12, {
    title: "Slept badly, dreamt of flying",
    bodyText: "I went to bed at midnight and woke at dawn, exhausted.",
    tags: ["tired", "nap", "dream:flying", "dream-log"],
    mood: "quiet",
  }),
  entry("2026-12-05", 12, {
    private: true,
    tags: ["slept:12h", "bedtime:20:00", "dreamt:yes", "mood:secret"],
    bodyText: "private words",
  }),
];

describe("sleep labels and stated durations", () => {
  it("normalizes labels without rewording them", () => {
    expect(normalizeSleepLabel("  Woke_Often ")).toBe("woke-often");
    expect(normalizeSleepLabel("#restless")).toBe("restless");
    expect(normalizeSleepLabel("")).toBeNull();
    expect(normalizeSleepLabel("!!!")).toBeNull();
    expect(normalizeSleepLabel(7)).toBeNull();
    expect(displaySleepLabel("woke-often")).toBe("Woke often");
  });

  it("bands stated minutes by the written thresholds only", () => {
    expect(SLEEP_DURATION_BAND_ORDER).toHaveLength(7);
    expect(sleepDurationBandForMinutes(0)).toBe("under-5h");
    expect(sleepDurationBandForMinutes(299)).toBe("under-5h");
    expect(sleepDurationBandForMinutes(300)).toBe("5-to-under-6h");
    expect(sleepDurationBandForMinutes(420)).toBe("7-to-under-8h");
    expect(sleepDurationBandForMinutes(600)).toBe("10h-or-more");
    expect(sleepDurationBandForMinutes(-1)).toBeNull();
    expect(sleepDurationBandForMinutes(Number.NaN)).toBeNull();
  });

  it("parses figures with units exactly as stated", () => {
    expect(parseDeclaredSleepDuration("7h30m")).toMatchObject({
      minutes: 450,
      band: "7-to-under-8h",
      unitDeclared: true,
      approximate: false,
    });
    expect(parseDeclaredSleepDuration("7.5 hours")?.minutes).toBe(450);
    expect(parseDeclaredSleepDuration("450m")?.minutes).toBe(450);
    expect(parseDeclaredSleepDuration("7 hours 30 minutes")?.minutes).toBe(450);
    expect(parseDeclaredSleepDuration("7:30")?.minutes).toBe(450);
    expect(parseDeclaredSleepDuration("0h")).toMatchObject({
      minutes: 0,
      band: "under-5h",
    });
  });

  it("keeps approximate flags, ranges, words, and bare figures honest", () => {
    expect(parseDeclaredSleepDuration("about 7h")).toMatchObject({
      minutes: 420,
      approximate: true,
      band: "7-to-under-8h",
    });
    expect(parseDeclaredSleepDuration("~450m")?.approximate).toBe(true);
    const spanning = parseDeclaredSleepDuration("6-8h");
    expect(spanning).toMatchObject({
      minutes: null,
      lowMinutes: 360,
      highMinutes: 480,
      band: null,
      spannedBands: ["6-to-under-7h", "7-to-under-8h", "8-to-under-9h"],
    });
    expect(parseDeclaredSleepDuration("7-7.5h")?.band).toBe("7-to-under-8h");
    expect(parseDeclaredSleepDuration("short")).toMatchObject({
      minutes: null,
      band: null,
      declaredWord: "short",
    });
    expect(parseDeclaredSleepDuration(7)).toMatchObject({
      figure: 7,
      minutes: null,
      band: null,
      unitDeclared: false,
    });
    expect(parseDeclaredSleepDuration("7")).toMatchObject({ figure: 7 });
    expect(parseDeclaredSleepDuration(7, "h")?.minutes).toBe(420);
    expect(parseDeclaredSleepDuration(450, "m")?.minutes).toBe(450);
  });

  it("rejects unusable durations instead of repairing them", () => {
    expect(parseDeclaredSleepDuration("7h90m")).toBeNull();
    expect(parseDeclaredSleepDuration("7.5h30m")).toBeNull();
    expect(parseDeclaredSleepDuration("49h")).toBeNull();
    expect(parseDeclaredSleepDuration("-2h")).toBeNull();
    expect(parseDeclaredSleepDuration("7x")).toBeNull();
    expect(parseDeclaredSleepDuration("")).toBeNull();
    expect(parseDeclaredSleepDuration(null)).toBeNull();
  });
});

describe("declared clock times and dreamt", () => {
  it("parses 24h and 12h clock times into the same windows", () => {
    expect(parseDeclaredClockTime("23:30", "bedtime")).toMatchObject({
      minutes: 1410,
      clock: "23:30",
      window: "23-00",
    });
    expect(parseDeclaredClockTime("11:30pm", "bedtime")?.minutes).toBe(1410);
    expect(parseDeclaredClockTime("7:05am", "wake")).toMatchObject({
      minutes: 425,
      clock: "07:05",
      window: "07-08",
    });
    expect(parseDeclaredClockTime("12:00am", "bedtime")?.minutes).toBe(0);
    expect(parseDeclaredClockTime("12:00pm", "wake")?.minutes).toBe(720);
    expect(parseDeclaredClockTime("midnight", "bedtime")?.minutes).toBe(0);
    expect(parseDeclaredClockTime("noon", "wake")?.minutes).toBe(720);
    expect(parseDeclaredClockTime("23", "bedtime")?.minutes).toBe(1380);
    expect(parseDeclaredClockTime("24:00", "bedtime")?.clock).toBe("00:00");
  });

  it("never guesses an ambiguous bare hour; timing words stay words", () => {
    expect(parseDeclaredClockTime("7", "wake")).toBeNull();
    expect(parseDeclaredClockTime("11", "bedtime")).toBeNull();
    expect(parseDeclaredClockTime("25:00", "bedtime")).toBeNull();
    expect(parseDeclaredClockTime("late", "bedtime")).toMatchObject({
      minutes: null,
      window: null,
      declaredWord: "late",
    });
    expect(parseDeclaredClockTime("after midnight", "bedtime")?.declaredWord).toBe(
      "after-midnight",
    );
  });

  it("windows and clock formatting are plain clock arithmetic", () => {
    expect(sleepBedtimeWindowForMinutes(23 * 60)).toBe("23-00");
    expect(sleepBedtimeWindowForMinutes(30)).toBe("00-01");
    expect(sleepBedtimeWindowForMinutes(12 * 60)).toBe("04-18");
    expect(sleepWakeWindowForMinutes(6 * 60 + 45)).toBe("06-07");
    expect(sleepWakeWindowForMinutes(23 * 60)).toBe("10-24");
    expect(formatSleepClock(425)).toBe("07:05");
    expect(formatSleepClock(1440)).toBe("00:00");
  });

  it("folds dreamt words to canonical states, keeping custom words custom", () => {
    expect(SLEEP_DREAMT_STATES).toHaveLength(5);
    expect(normalizeSleepDreamtState(true)).toBe("yes");
    expect(normalizeSleepDreamtState(false)).toBe("no");
    expect(normalizeSleepDreamtState("recalled")).toBe("remembered");
    expect(normalizeSleepDreamtState("dont remember")).toBe("not-remembered");
    expect(normalizeSleepDreamtState("half-remembered")).toBeNull();
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, { dreamt: "half-remembered" }),
    );
    expect(marks).toMatchObject({
      isMarked: true,
      dreamtState: null,
      dreamtLabel: "half-remembered",
    });
  });
});

describe("extractSleepMarks: writer-declared only", () => {
  it("reads fields and namespaced tags, fields first", () => {
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, {
        slept: "7h",
        bedtime: "23:00",
        tags: ["slept:9h", "wake:06:30", "dreamt:yes", "sleep-marker:alarm"],
      }),
    );
    expect(marks.source).toBe("field-and-tag");
    expect(marks.duration?.minutes).toBe(420);
    expect(marks.extraDurations.map((d) => d.minutes)).toEqual([540]);
    expect(marks.bedtime?.clock).toBe("23:00");
    expect(marks.wake?.clock).toBe("06:30");
    expect(marks.dreamtState).toBe("yes");
    expect(marks.markers).toEqual(["alarm"]);
  });

  it("never scans title or body, and bare ordinary tags do not mark", () => {
    const e = entry("2026-12-01", 7, {
      title: "Slept 9 hours, dreamt all night",
      bodyText: "Went to bed at 10pm, woke at 6am, slept deeply.",
      tags: ["tired", "nap", "restless", "exhausted"],
    });
    expect(extractSleepMarks(e).isMarked).toBe(false);
    expect(isSleepMarkedEntry(e)).toBe(false);
    expect(profileSleepEntry(e, { timeZone: TZ })?.isMarked).toBe(false);
  });

  it("dream-log marks are distinct: dream: tags never mark sleep", () => {
    const e = entry("2026-12-01", 7, {
      tags: ["dream:flying", "dream", "dream-log", "motif:ocean", "nightmare"],
    });
    const marks = extractSleepMarks(e);
    expect(marks.isMarked).toBe(false);
    expect(marks.dreamtLabel).toBeNull();
    // And a dreamt: mark names no motif and implies no duration/timing.
    const dreamtOnly = extractSleepMarks(
      entry("2026-12-01", 7, { tags: ["dreamt:remembered"] }),
    );
    expect(dreamtOnly).toMatchObject({
      isMarked: true,
      dreamtState: "remembered",
      duration: null,
      bedtime: null,
      wake: null,
    });
  });

  it("duration, bedtime, wake, and dreamt never imply one another", () => {
    const timingOnly = extractSleepMarks(
      entry("2026-12-01", 7, { bedtime: "23:00", wake: "07:00" }),
    );
    // No elapsed duration is calculated from the stated clock times.
    expect(timingOnly.duration).toBeNull();
    const durationOnly = extractSleepMarks(
      entry("2026-12-01", 7, { slept: "8h" }),
    );
    expect(durationOnly.bedtime).toBeNull();
    expect(durationOnly.wake).toBeNull();
    expect(durationOnly.dreamtLabel).toBeNull();
  });

  it("extra durations are reported, never summed", () => {
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, {
        slept: "7h",
        tags: ["slept:1h", "sleep-marker:nap"],
      }),
    );
    expect(marks.duration?.minutes).toBe(420);
    expect(marks.extraDurations.map((d) => d.minutes)).toEqual([60]);
  });

  it("sleep: words split into duration words and descriptors", () => {
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, {
        tags: ["sleep:restless", "sleep:short"],
      }),
    );
    expect(marks.descriptors).toEqual(["restless"]);
    expect(marks.duration?.declaredWord).toBe("short");
    const fieldWord = extractSleepMarks(
      entry("2026-12-01", 7, { sleepDuration: "restless" }),
    );
    expect(fieldWord.duration?.declaredWord).toBe("restless");
    expect(fieldWord.descriptors).toEqual([]);
  });

  it("sleep:false overrides everything; dreamt:false is a declaration", () => {
    const off = extractSleepMarks(
      entry("2026-12-01", 7, {
        sleep: false,
        slept: "8h",
        tags: ["slept:8h", "dreamt:yes"],
      }),
    );
    expect(off).toMatchObject({ isMarked: false, source: "explicit-off" });
    const dreamtNo = extractSleepMarks(
      entry("2026-12-01", 7, { dreamt: false }),
    );
    expect(dreamtNo).toMatchObject({ isMarked: true, dreamtState: "no" });
  });

  it("private entries withhold everything, even passed-in marks", () => {
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, {
        private: true,
        slept: "8h",
        tags: ["dreamt:yes", "mood:secret"],
      }),
    );
    expect(marks).toMatchObject({
      isMarked: false,
      source: "private",
      withheldPrivate: true,
      duration: null,
      dreamtLabel: null,
    });
    expect(
      profileSleepEntry(
        entry("2026-12-01", 7, { locked: true, slept: "8h" }),
        { timeZone: TZ },
      ),
    ).toBeNull();
  });

  it("unusable and ambiguous marks are stated, not silently dropped", () => {
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, {
        tags: ["slept:", "bedtime:", "wake:7", "slept:7x", "dreamt:"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.invalidMarks).toEqual([
      "slept",
      "bedtime",
      "wake",
      "slept",
      "dreamt",
    ]);
  });

  it("bare sleep and dreamt tags mark; tag helpers round-trip", () => {
    expect(
      extractSleepMarks(entry("2026-12-01", 7, { tags: ["sleep"] })).isMarked,
    ).toBe(true);
    expect(
      extractSleepMarks(entry("2026-12-01", 7, { tags: ["dreamt"] }))
        .dreamtState,
    ).toBe("yes");
    expect(sleepTagFor()).toBe("sleep");
    expect(sleepTagFor("7h30m")).toBe("sleep:7h30m");
    expect(sleptTagFor("about 7h")).toBe("slept:about7h");
    expect(bedtimeTagFor("11:30pm")).toBe("bedtime:11:30pm");
    expect(wakeTagFor("early")).toBe("wake:early");
    expect(wakeTagFor("7")).toBeNull();
    expect(dreamtTagFor(false)).toBe("dreamt:no");
    expect(dreamtTagFor("half-remembered")).toBe("dreamt:half-remembered");
    expect(sleepMarkerTagFor("woke once")).toBe("sleep-marker:woke-once");
  });

  it("caps descriptors and markers, counting the truncated rest", () => {
    const marks = extractSleepMarks(
      entry("2026-12-01", 7, {
        sleepDescriptors: Array.from({ length: 10 }, (_, i) => `word-${i}`),
        sleepMarkers: Array.from({ length: 14 }, (_, i) => `mark-${i}`),
      }),
    );
    expect(marks.descriptors).toHaveLength(8);
    expect(marks.markers).toHaveLength(12);
    expect(marks.truncatedMarks).toBe(4);
  });
});

describe("profiles, text structure, prompts", () => {
  it("profiles writing time separately from declared sleep timing", () => {
    const profile = profileSleepEntry(
      entry("2026-12-01", 7, { bedtime: "23:30", wake: "06:30", slept: "7h" }),
      { timeZone: TZ },
    );
    expect(profile).toMatchObject({
      dateKey: "2026-12-01",
      hour: 7,
      hourBand: "early-morning",
    });
    expect(profile?.bedtime?.clock).toBe("23:30");
    expect(sleepHourBandForHour(23)).toBe("late-evening");
    expect(sleepLocalHour(at("2026-12-01", 7), TZ)).toBe(7);
    expect(sleepWeekdayOf("2026-12-01")).toBe(2);
  });

  it("text profile counts structure only", () => {
    const profile = profileSleepText("- one\n- two\n\nA question?");
    expect(profile).toMatchObject({
      words: 6,
      listLines: 2,
      questionLines: 1,
      shape: "mixed",
      lengthBand: "note",
    });
    expect(profileSleepText("").shape).toBe("empty");
    expect(profileSleepText(undefined).words).toBe(0);
  });

  it("filter matches descriptor, band, window, and dreamt; never private", () => {
    const entries = mainFixture();
    expect(filterSleepEntries(entries, "restless", { timeZone: TZ })).toHaveLength(3);
    expect(
      filterSleepEntries(entries, "7-to-under-8h", { timeZone: TZ }),
    ).toHaveLength(3);
    expect(filterSleepEntries(entries, "23-00", { timeZone: TZ })).toHaveLength(4);
    expect(
      filterSleepEntries(entries, "remembered", { timeZone: TZ }),
    ).toHaveLength(2);
    expect(filterSleepEntries(entries, "flying", { timeZone: TZ })).toHaveLength(0);
  });

  it("prompts are deterministic per day and invite, never demand", () => {
    expect(SLEEP_PROMPTS.length).toBeGreaterThanOrEqual(10);
    expect(sleepPromptForDate("2026-12-10")).toEqual(
      sleepPromptForDate("2026-12-10"),
    );
    expect(sleepPromptForDate("not-a-date")).toBeNull();
    for (const prompt of SLEEP_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_COPY);
    }
  });
});

describe("sleepDepth aggregate", () => {
  it("counts marked, unmarked, and private-by-existence plainly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalEntries).toBe(12);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.readableEntries).toBe(11);
    expect(depth.markedEntries).toBe(10);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.markedShare).toBe(0.9091);
    expect(depth.markedDays).toBe(10);
    expect(depth.label).toContain("10 of 11 readable entries carry a sleep mark");
    expect(depth.label).toContain("1 private entry is counted by existence only");
    expect(depth.disclaimer).toBe(SLEEP_DEPTH_DISCLAIMER);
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
      min: 330,
      max: 540,
      mean: 435,
      median: 450,
    });
    const band = (id: string) =>
      depth.duration.bands.find((row) => row.band === id);
    expect(band("7-to-under-8h")).toMatchObject({ entries: 3, days: 3 });
    expect(band("5-to-under-6h")).toMatchObject({
      entries: 1,
      approximateEntries: 1,
    });
    expect(band("spanning-bands")?.entries).toBe(1);
    expect(band("unit-undeclared")?.entries).toBe(1);
    expect(band("under-5h")?.entries).toBe(0);
    expect(depth.duration.bands).toHaveLength(10);
  });

  it("summarizes bedtime and wake windows without deriving a duration", () => {
    const depth = depthOf(mainFixture());
    expect(depth.bedtimeEntries).toBe(8);
    expect(depth.bedtime.clockEntries).toBe(7);
    expect(depth.bedtime.wordEntries).toBe(1);
    expect(depth.bedtime.words[0]).toMatchObject({ label: "late", entries: 1 });
    expect(
      depth.bedtime.windows.find((row) => row.window === "23-00"),
    ).toMatchObject({ entries: 4, days: 4 });
    expect(depth.bedtime.topClockTimes[0]).toEqual({
      label: "23:30",
      entries: 2,
    });
    expect(depth.wake.clockEntries).toBe(7);
    expect(
      depth.wake.windows.find((row) => row.window === "06-07")?.entries,
    ).toBe(4);
    expect(depth.bothTimingEntries).toBe(8);
    expect(depth.timingCrossRead.bothClockEntries).toBe(7);
    expect(depth.timingCrossRead.neitherEntries).toBe(2);
    expect(depth.timingCrossRead.matrix).toContainEqual({
      bedtimeWindow: "23-00",
      wakeWindow: "07-08",
      entries: 2,
      days: 2,
    });
    expect(depth.timingCrossRead.matrix).toContainEqual({
      bedtimeWindow: "23-00",
      wakeWindow: "06-07",
      entries: 2,
      days: 2,
    });
  });

  it("traces dreamt declarations, canonical and custom, zero rows visible", () => {
    const depth = depthOf(mainFixture());
    expect(depth.dreamtEntries).toBe(7);
    const row = (value: string) =>
      depth.dreamt.find((trace) => trace.value === value);
    expect(row("remembered")).toMatchObject({ entries: 2, isCustom: false });
    expect(row("yes")?.entries).toBe(1);
    expect(row("no")?.entries).toBe(1);
    expect(row("not-remembered")?.entries).toBe(1);
    expect(row("half-remembered")).toMatchObject({ entries: 1, isCustom: true });
  });

  it("traces descriptors with breadth in the writer's own words", () => {
    const depth = depthOf(mainFixture());
    expect(depth.descriptorEntries).toBe(5);
    expect(depth.distinctDescriptors).toBe(2);
    expect(depth.descriptors[0]).toMatchObject({
      label: "restless",
      entries: 3,
      days: 3,
      share: 0.3,
    });
    expect(depth.breadth).toMatchObject({
      mentions: 5,
      breadthEquivalentDescriptors: 1.92,
      multiDayDescriptors: 2,
    });
    expect(depth.breadth.topDescriptor).toMatchObject({
      descriptor: "restless",
      shareOfMentions: 0.6,
    });
  });

  it("describes the order of stated bands as marks only", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sequence.sequenceEntries).toBe(7);
    expect(depth.sequence.steps).toBe(6);
    expect(depth.sequence.stays).toBe(0);
    expect(depth.sequence.changes).toBe(6);
    expect(depth.sequence.returnsAfterElsewhere).toBe(2);
    expect(depth.sequence.distinctBands).toBe(5);
    expect(depth.sequence.currentRun).toMatchObject({
      band: "7-to-under-8h",
      entries: 1,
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
      SLEEP_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    );
    expect(depth.returnCount).toBe(3);
    expect(depth.returns[0]).toMatchObject({
      descriptor: "restless",
      returnedOn: "2026-12-02",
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
      dreamtEntries: 3,
      newDescriptors: ["restless", "settled"],
    });
    expect(depth.months[3]).toMatchObject({
      markedEntries: 4,
      durationEntries: 3,
      bedtimeEntries: 2,
      wakeEntries: 2,
    });
    expect(depth.years).toHaveLength(1);
    expect(depth.windowDays).toBe(SLEEP_DEPTH_DEFAULT_WINDOW_DAYS);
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
    expect(cross.sleepAndMoodEntries).toBe(7);
    expect(cross.sleepWithoutMoodEntries).toBe(3);
    expect(cross.moodWithoutSleepEntries).toBe(1);
    expect(cross.moods[0]).toMatchObject({ label: "quiet", entries: 4 });
    expect(cross.bandAndMoodEntries).toBe(7);
    expect(cross.bandMoodMatrix).toContainEqual({
      band: "7-to-under-8h",
      mood: "quiet",
      entries: 1,
      days: 1,
    });
    expect(cross.sleepAndEnergyEntries).toBe(4);
    expect(cross.energyLabels[0]).toMatchObject({ label: "wired", entries: 1 });
    expect(cross.energyRatings).toEqual({ entries: 3, mean: 3, median: 3 });
    expect(cross.energyWithoutSleepEntries).toBe(0);
  });

  it("observations are gated, descriptive, and carry sample sizes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThan(0);
    expect(depth.observations.length).toBeLessThanOrEqual(7);
    expect(depth.observations.join("\n")).toContain("of 9 declared durations");
    expect(depth.observations.join("\n")).toContain("co-occurrence");
    const thin = depthOf([
      entry("2026-12-01", 7, { slept: "7h", mood: "quiet" }),
      entry("2026-12-02", 7, { slept: "7h", mood: "quiet" }),
    ]);
    expect(thin.observations).toEqual([]);
  });

  it("chart and text render stated bands with the disclaimer", () => {
    const depth = depthOf(mainFixture());
    const chart = sleepDepthChart(depth);
    expect(chart.maxEntries).toBe(3);
    expect(chart.bars.map((bar) => bar.band)).toEqual([
      "5-to-under-6h",
      "6-to-under-7h",
      "7-to-under-8h",
      "8-to-under-9h",
      "9-to-under-10h",
    ]);
    expect(chart.bars[2].width).toBe(1);
    const text = sleepDepthText(depth);
    expect(text).toContain("7-to-under-8h 3");
    expect(text).toContain("no duration is calculated from them");
    expect(text).toContain(SLEEP_DEPTH_DISCLAIMER);
    expect(text).not.toMatch(BANNED_COPY);
  });

  it("no grading, diagnosis, causal, or health copy anywhere in the result", () => {
    const depth = depthOf(mainFixture());
    const { disclaimer: _disclaimer, ...rest } = depth;
    expect(JSON.stringify(rest)).not.toMatch(BANNED_COPY);
    expect(SLEEP_DEPTH_DISCLAIMER).toContain("health claim");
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
      entry("2026-12-01", 7, { slept: "7h" }),
      entry("2026-12-20", 7, { slept: "8h" }),
      entry("2026-12-02", 7, { sleep: false, tags: ["slept:9h"] }),
      {
        id: "bad-date",
        title: "Entry",
        createdAt: Number.NaN,
        updatedAt: Number.NaN,
        slept: "7h",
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
      entry("2026-12-01", 7, { bodyText: "slept like a log, dreamt of seas" }),
    ]);
    expect(unmarked.label).toContain("none with a sleep mark yet");
    expect(unmarked.durationEntries).toBe(0);
  });

  it("options clamp: window, return threshold, label caps", () => {
    const depth = depthOf(mainFixture(), {
      windowDays: 7,
      returnAfterQuietDays: 59,
      maxLabels: 1,
    });
    expect(depth.windowDays).toBe(7);
    expect(depth.recentWindow.startDay).toBe("2026-12-04");
    expect(depth.returnCount).toBe(1);
    expect(depth.descriptors).toHaveLength(1);
    expect(depth.descriptorsOmitted).toBe(1);
  });
});
