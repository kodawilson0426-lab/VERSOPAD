/*
 * Wave 20 lane 5 tests: timeline depth (timelineDepth.ts).
 * Anchors: an entry is a timeline anchor ONLY when the writer
 * marked it (field, named milestone / turning point / era /
 * chapter / anniversary, bare tag) — body text is never scanned
 * for temporal wording, kind/person/place/event-date marks alone
 * do not anchor, an explicit `timeline: false` overrides every
 * mark, names are the writer's own tag words (never inferred or
 * merged), the event date is only what the writer stated, wording
 * counts are descriptive only (no life narration, importance
 * ranking, or era boundary drawn anywhere), no streak or schedule
 * framing, and private entries count by existence but are never
 * read or counted as anchors, with every exclusion stated.
 */
import { describe, expect, it } from "vitest";
import {
  TIMELINE_DEPTH_DISCLAIMER,
  extractTimelineMarks,
  isTimelineAnchor,
  isTimelineMonthDay,
  normalizeTimelineKind,
  profileTimelineEntry,
  profileTimelineText,
  timelineAnniversaryTagFor,
  timelineChapterTagFor,
  timelineDepth,
  timelineDepthChart,
  timelineDepthText,
  timelineEraTagFor,
  timelineEventDateTagFor,
  timelineKindTagFor,
  timelineLocalHour,
  timelineMilestoneTagFor,
  timelinePersonTagFor,
  timelinePlaceTagFor,
  timelineSameDayEntries,
  timelineTagFor,
  timelineTimeBandForHour,
  timelineTurningPointTagFor,
  timelineWeekdayOf,
  type TimelineEntry,
} from "../src/journal/timelineDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<TimelineEntry> = {}): TimelineEntry => ({
  id: `tl-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: TimelineEntry[], options = {}) =>
  timelineDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six anchored entries, two unanchored (one explicitly unmarked,
 * one full of temporal words with kind/person/event-date marks),
 * one private, one future. Hand-counted in the assertions below.
 */
const mainFixture = (): TimelineEntry[] => [
  entry("2025-01-15", {
    createdAt: at("2025-01-15", 9),
    tags: [
      "era:new-city",
      "chapter:arrival",
      "milestone:first-apartment",
      "timeline-kind:beginning",
      "person:mom",
      "place:station",
      "happened-on:2025-01-10",
      "mood:hopeful",
    ],
    bodyText:
      "Back then I carried one bag. Right now the rooms echo. Someday this will feel like home?",
  }),
  entry("2025-06-15", {
    createdAt: at("2025-06-15", 8), // 09:00 EDT
    tags: [
      "era:new-city",
      "chapter:settling",
      "turning-point:job-change",
      "happened-on:2025-06-20",
      "mood:hopeful",
    ],
    bodyText:
      'The office was quiet. "We start Monday," she said. These days I walk home slowly.',
  }),
  entry("2026-01-15", {
    createdAt: at("2026-01-15", 18),
    tags: [
      "anniversary:first-apartment",
      "era:new-city",
      "timeline-kind:anniversary",
      "happened-on:2025-01-15",
    ],
    bodyText:
      "A year ago the rooms echoed. Looking back, the bag is unpacked. For now, tea by the window.",
  }),
  entry("2026-03-02", {
    createdAt: at("2026-03-02", 6),
    timeline: true,
    tags: ["era:quiet-season", "chapter:rest", "timeline-kind:return"],
    bodyText: "- slow mornings\n- long walks\n- early nights",
  }),
  entry("2026-11-20", {
    createdAt: at("2026-11-20", 22),
    tags: ["milestone"],
    bodyText: "",
  }),
  entry("2026-12-01", {
    createdAt: at("2026-12-01", 13),
    tags: [
      "era:quiet-season",
      "milestone:finished-draft",
      "happened-on:2026-10-01",
    ],
    bodyText:
      "Next year I hope to print it. Going forward, one page at a time.\n\nThe next chapter can wait.",
  }),
  entry("2026-12-02", {
    timeline: false,
    tags: ["era:new-city", "person:dad"],
    bodyText: "Back then, someday, right now",
  }),
  entry("2026-12-03", {
    tags: ["timeline-kind:turning-point", "person:mom", "happened-on:2026-01-01"],
    bodyText: "Back then I used to wait. Someday, next year, right now.",
  }),
  entry("2026-12-05", {
    private: true,
    locked: true,
    tags: ["era:secret-era", "milestone:secret"],
    bodyText: "secret timeline never read",
  }),
  entry("2026-12-20", { tags: ["timeline"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|overdue|at risk|behind schedule|you should|healthier|lost your/i;
const NARRATION_COPY =
  /\bmost important|defining moment|your life story|chapter of your life|meant to be|destiny/i;

// ---------------------------------------------------------------------------
// writer-marked identification
// ---------------------------------------------------------------------------

describe("extractTimelineMarks", () => {
  it("marks by field, named marks, and bare tags", () => {
    expect(extractTimelineMarks(entry("2026-11-02", { timeline: true })).sources)
      .toEqual(["field"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { milestone: "first job" })).sources,
    ).toEqual(["milestone"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { turningPoints: ["the move"] }))
        .sources,
    ).toEqual(["turning-point"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { era: "new city" })).sources,
    ).toEqual(["era"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { chapters: ["arrival"] })).sources,
    ).toEqual(["chapter"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { anniversary: "the move" }))
        .sources,
    ).toEqual(["anniversary"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { tags: ["#timeline"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractTimelineMarks(entry("2026-11-02", { milestone: true })).sources,
    ).toEqual(["milestone"]);
  });

  it("bare turning-point / anniversary tags mark and name their kind", () => {
    const turning = extractTimelineMarks(
      entry("2026-11-02", { tags: ["turning-point"] }),
    );
    expect(turning.isAnchor).toBe(true);
    expect(turning.kinds).toEqual(["turning-point"]);
    const anniversary = extractTimelineMarks(
      entry("2026-11-02", { tags: ["anniversary"] }),
    );
    expect(anniversary.isAnchor).toBe(true);
    expect(anniversary.kinds).toEqual(["anniversary"]);
  });

  it("never scans title or body text to decide", () => {
    const unmarked = entry("2026-11-02", {
      title: "Era: the turning point, back then",
      bodyText:
        "Back then I used to wait. Right now, someday, next year, the next chapter.",
    });
    expect(extractTimelineMarks(unmarked).isAnchor).toBe(false);
    expect(isTimelineAnchor(unmarked)).toBe(false);
    expect(profileTimelineEntry(unmarked).profile).toBeNull();
  });

  it("kind/person/place/event-date enrich but do not anchor", () => {
    const marks = extractTimelineMarks(
      entry("2026-11-02", {
        timelineKind: "beginning",
        timelinePeople: "mom",
        timelinePlaces: "station",
        eventDate: "2026-10-01",
      }),
    );
    expect(marks.isAnchor).toBe(false);
    expect(marks.kinds).toEqual(["beginning"]);
    expect(marks.people).toEqual(["mom"]);
    expect(marks.places).toEqual(["station"]);
    expect(marks.eventDate).toBe("2026-10-01");
  });

  it("explicit timeline:false overrides every other mark", () => {
    const marks = extractTimelineMarks(
      entry("2026-11-02", {
        timeline: false,
        era: "new-city",
        milestone: "first job",
        tags: ["timeline", "person:mom"],
      }),
    );
    expect(marks.isAnchor).toBe(false);
    expect(marks.sources).toEqual([]);
    expect(marks.eras).toEqual([]);
    expect(marks.milestones).toEqual([]);
    // Enriching marks still describe the entry.
    expect(marks.people).toEqual(["mom"]);
  });

  it("keeps writer names unmerged, normalized only for case/spacing", () => {
    const marks = extractTimelineMarks(
      entry("2026-11-02", {
        eras: ["New City", "city years", "new-city", "Quiet  Season"],
      }),
    );
    expect(marks.eras).toEqual(["new-city", "city-years", "quiet-season"]);
  });

  it("reads namespaced tag aliases and = separators", () => {
    const marks = extractTimelineMarks(
      entry("2026-11-02", {
        tags: [
          "era=new-city",
          "turningpoint:the-move",
          "kind:start",
          "timeline-person:dad",
          "timeline-place:hallway",
          "event-date:2026-10-01",
        ],
      }),
    );
    expect(marks.eras).toEqual(["new-city"]);
    expect(marks.turningPoints).toEqual(["the-move"]);
    expect(marks.kinds).toEqual(["beginning"]); // alias folded
    expect(marks.people).toEqual(["dad"]);
    expect(marks.places).toEqual(["hallway"]);
    expect(marks.eventDate).toBe("2026-10-01");
    expect(normalizeTimelineKind("pivot")).toBe("turning-point");
    expect(normalizeTimelineKind("whatever")).toBeNull();
  });

  it("states invalid and extra single-value marks honestly", () => {
    const marks = extractTimelineMarks(
      entry("2026-11-02", {
        timeline: true,
        eventDate: "last Tuesday",
        timelineKind: "whatever",
        tags: [
          "happened-on:2026-11-01",
          "happened-on:2026-10-31",
          "era:",
        ],
      }),
    );
    expect(marks.eventDate).toBe("2026-11-01");
    expect(marks.invalidTags).toContain("eventDate (field)");
    expect(marks.invalidTags).toContain("timelineKind (field)");
    expect(marks.invalidTags).toContain("era:");
    expect(marks.extraTags).toEqual(["happened-on:2026-10-31"]);
  });

  it("rejects impossible event dates", () => {
    for (const date of ["2026-02-30", "2026-13-01", "26-11-01", ""]) {
      const marks = extractTimelineMarks(
        entry("2026-11-02", { timeline: true, eventDate: date }),
      );
      expect(marks.eventDate).toBeNull();
      expect(marks.invalidTags).toContain("eventDate (field)");
    }
  });

  it("private entries return empty, unread, even with marks passed", () => {
    const marks = extractTimelineMarks(
      entry("2026-11-02", {
        private: true,
        locked: true,
        timeline: true,
        era: "secret",
        tags: ["era:secret"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.isAnchor).toBe(false);
    expect(marks.eras).toEqual([]);
    expect(
      extractTimelineMarks(
        entry("2026-11-02", { private: true, locked: false, timeline: true }),
      ).withheldPrivate,
    ).toBe(true);
  });

  it("builds storable tags, null for unusable values", () => {
    expect(timelineTagFor()).toBe("timeline");
    expect(timelineTagFor("First Job")).toBe("milestone:first-job");
    expect(timelineTagFor("  ")).toBeNull();
    expect(timelineMilestoneTagFor("first job")).toBe("milestone:first-job");
    expect(timelineTurningPointTagFor("the move")).toBe("turning-point:the-move");
    expect(timelineEraTagFor("new city")).toBe("era:new-city");
    expect(timelineChapterTagFor("arrival")).toBe("chapter:arrival");
    expect(timelineAnniversaryTagFor("the move")).toBe("anniversary:the-move");
    expect(timelineKindTagFor("start")).toBe("timeline-kind:beginning");
    expect(timelineKindTagFor("whatever")).toBeNull();
    expect(timelinePersonTagFor("Mom")).toBe("person:mom");
    expect(timelinePlaceTagFor("lake house")).toBe("place:lake-house");
    expect(timelineEventDateTagFor("2026-11-01")).toBe("happened-on:2026-11-01");
    expect(timelineEventDateTagFor("2026-02-30")).toBeNull();
    // Round-trip: a built tag marks the way it claims to.
    expect(
      extractTimelineMarks(entry("2026-11-02", { tags: [timelineEraTagFor("new city")!] }))
        .eras,
    ).toEqual(["new-city"]);
  });

  it("weekday, hour, and time-band calendar facts", () => {
    expect(timelineWeekdayOf("2026-12-07")).toBe(0); // Monday
    expect(timelineWeekdayOf("2026-12-13")).toBe(6); // Sunday
    expect(timelineLocalHour(at("2026-01-15", 9), TZ)).toBe(9);
    expect(timelineLocalHour(at("2026-06-15", 8), TZ)).toBe(9); // EDT
    expect(timelineTimeBandForHour(0)).toBe("night");
    expect(timelineTimeBandForHour(5)).toBe("early");
    expect(timelineTimeBandForHour(11)).toBe("morning");
    expect(timelineTimeBandForHour(16)).toBe("afternoon");
    expect(timelineTimeBandForHour(20)).toBe("evening");
    expect(timelineTimeBandForHour(23)).toBe("late");
    expect(isTimelineMonthDay("02-29")).toBe(true);
    expect(isTimelineMonthDay("02-30")).toBe(false);
    expect(isTimelineMonthDay("13-01")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// text profile: wording counts only
// ---------------------------------------------------------------------------

describe("profileTimelineText", () => {
  it("counts structure and temporal phrase sets on anchored text", () => {
    const profile = profileTimelineText(
      'Back then the hall was cold. "Stay," she said. Right now it is warm. Someday it will be ours?',
    );
    expect(profile.sentences).toBe(4);
    expect(profile.quotedSpans).toBe(1);
    expect(profile.pastFramePhrases).toBe(1);
    expect(profile.presentFramePhrases).toBe(1);
    expect(profile.forwardPhrases).toBe(1);
    expect(profile.shapes).toContain("dialogue-bearing");
    expect(profile.shapes).toContain("question-closing");
    expect(profile.shapes).toContain("then-and-now");
  });

  it("counts overlapping phrases once, longest first", () => {
    // "a year ago" contains no shorter listed phrase; "years ago"
    // and "when i was" are separate hits.
    expect(
      profileTimelineText("Years ago, when I was small, a year ago felt far.")
        .pastFramePhrases,
    ).toBe(3);
    expect(profileTimelineText("The next chapter, going forward.").forwardPhrases)
      .toBe(2);
  });

  it("temporal wording never classifies an entry's kind", () => {
    const e = entry("2026-11-02", {
      timeline: true,
      bodyText: "Back then I used to wait. Someday, next year.",
    });
    const { marks, profile } = profileTimelineEntry(e);
    expect(profile!.pastFramePhrases).toBe(2);
    expect(marks.kinds).toEqual([]); // no writer kind mark, no kind
    const depth = depthOf([e]);
    expect(depth.pastFrameEntries).toBe(1);
    expect(depth.kindTaggedEntries).toBe(0);
    expect(depth.kinds).toEqual([]);
  });

  it("shapes: single-line, itemized, paragraphs", () => {
    expect(profileTimelineText("one line only").shapes).toContain("single-line");
    expect(
      profileTimelineText("- slow mornings\n- long walks").shapes,
    ).toContain("itemized");
    expect(profileTimelineText("First part.\n\nSecond part.").shapes).toContain(
      "multi-paragraph",
    );
    expect(profileTimelineText("").words).toBe(0);
    expect(profileTimelineText(undefined).shapes).toEqual([]);
  });

  it("guarded profile withholds private text entirely", () => {
    const result = profileTimelineEntry(
      entry("2026-11-02", {
        private: true,
        locked: true,
        timeline: true,
        bodyText: "secret back then",
      }),
    );
    expect(result.withheldPrivate).toBe(true);
    expect(result.profile).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// aggregate over the hand-counted fixture
// ---------------------------------------------------------------------------

describe("timelineDepth aggregate", () => {
  it("counts only writer-marked anchors, exclusions stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.entriesInRange).toBe(9);
    expect(depth.countedEntries).toBe(8);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.anchorEntries).toBe(6);
    expect(depth.unanchoredEntries).toBe(2);
    expect(depth.anchorShare).toBe(0.75);
    expect(depth.writingDays).toBe(8);
    expect(depth.anchorDays).toBe(6);
    expect(depth.firstDay).toBe("2025-01-15");
    expect(depth.lastDay).toBe("2026-12-03");
    expect(depth.firstAnchorDay).toBe("2025-01-15");
    expect(depth.lastAnchorDay).toBe("2026-12-01");
    expect(depth.spanDays).toBe(687);
    expect(depth.writingDayShare).toBe(0.01);
    expect(depth.entriesPer30Days).toBe(0.35);
    expect(depth.sourceCounts).toEqual([
      { source: "field", entries: 1 },
      { source: "milestone", entries: 2 },
      { source: "turning-point", entries: 1 },
      { source: "era", entries: 5 },
      { source: "chapter", entries: 3 },
      { source: "anniversary", entries: 1 },
      { source: "tag", entries: 1 },
    ]);
    expect(depth.label).toContain("6 writer-marked timeline entries");
    expect(depth.label).toContain("1 private entry excluded unread");
    expect(depth.label).toContain("1 future-dated entry excluded");
    expect(depth.disclaimer).toBe(TIMELINE_DEPTH_DISCLAIMER);
  });

  it("word counts, bands, shapes, and wording totals", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalWords).toBe(78);
    expect(depth.meanWords).toBe(13);
    expect(depth.medianWords).toBe(16);
    expect(depth.minWords).toBe(0);
    expect(depth.maxWords).toBe(19);
    expect(depth.emptyEntries).toBe(1);
    expect(depth.lengthBands.map((b) => [b.key, b.entries])).toEqual([
      ["empty", 1],
      ["1-50", 5],
      ["51-150", 0],
      ["151-300", 0],
      ["301-600", 0],
      ["601+", 0],
    ]);
    const shape = (key: string) =>
      depth.shapes.find((s) => s.shape === key)?.entries ?? 0;
    expect(shape("single-line")).toBe(3);
    expect(shape("itemized")).toBe(1);
    expect(shape("multi-paragraph")).toBe(1);
    expect(shape("dialogue-bearing")).toBe(1);
    expect(shape("question-closing")).toBe(1);
    expect(shape("past-frame-wording")).toBe(2);
    expect(shape("present-frame-wording")).toBe(3);
    expect(shape("forward-wording")).toBe(2);
    expect(shape("then-and-now")).toBe(2);
    expect(depth.dialogueEntries).toBe(1);
    expect(depth.totalQuotedSpans).toBe(1);
    expect(depth.pastFrameEntries).toBe(2);
    expect(depth.totalPastFramePhrases).toBe(3);
    expect(depth.presentFrameEntries).toBe(3);
    expect(depth.totalPresentFramePhrases).toBe(3);
    expect(depth.forwardEntries).toBe(2);
    expect(depth.totalForwardPhrases).toBe(5);
    expect(depth.thenAndNowEntries).toBe(2);
  });

  it("gaps and quiet stretches between writing days", () => {
    const depth = depthOf(mainFixture());
    expect(depth.gapBands.map((b) => [b.key, b.gaps])).toEqual([
      ["next-day", 2],
      ["2-3", 0],
      ["4-7", 0],
      ["8-30", 1],
      ["31-90", 1],
      ["91+", 3],
    ]);
    expect(depth.medianGapDays).toBe(46);
    expect(depth.longestGapDays).toBe(263);
    expect(depth.longestQuietDays).toBe(262);
    expect(depth.longestQuietFrom).toBe("2026-03-02");
    expect(depth.longestQuietTo).toBe("2026-11-20");
    expect(depth.returnsAfterQuiet).toBe(3);
  });

  it("weekday and hour distributions are calendar counts", () => {
    const depth = depthOf(mainFixture());
    expect(depth.weekdays.map((d) => [d.label, d.entries])).toEqual([
      ["Monday", 1],
      ["Tuesday", 1],
      ["Wednesday", 2],
      ["Thursday", 2],
      ["Friday", 1],
      ["Saturday", 0],
      ["Sunday", 1],
    ]);
    expect(depth.weekendEntries).toBe(1);
    expect(depth.weekendShare).toBe(0.13);
    expect(depth.timeBands.map((b) => [b.key, b.entries])).toEqual([
      ["night", 0],
      ["early", 1],
      ["morning", 2],
      ["afternoon", 3],
      ["evening", 1],
      ["late", 1],
    ]);
    const morning = depth.timeBands.find((b) => b.key === "morning")!;
    expect(morning.anchorEntries).toBe(2);
  });

  it("era traces, recurrence, returns, and overlap", () => {
    const depth = depthOf(mainFixture());
    expect(depth.eraTaggedEntries).toBe(5);
    expect(depth.eraUntaggedEntries).toBe(1);
    expect(depth.distinctEras).toBe(2);
    expect(depth.recurringEras).toBe(2);
    const newCity = depth.eras.find((e) => e.label === "new-city")!;
    expect(newCity.entries).toBe(3);
    expect(newCity.days).toBe(3);
    expect(newCity.share).toBe(0.5);
    expect(newCity.firstSeen).toBe("2025-01-15");
    expect(newCity.lastSeen).toBe("2026-01-15");
    expect(newCity.spanDays).toBe(365);
    expect(newCity.returnsAfterQuiet).toBe(2);
    expect(newCity.longestGapDays).toBe(214);
    const quiet = depth.eras.find((e) => e.label === "quiet-season")!;
    expect(quiet.entries).toBe(2);
    expect(quiet.spanDays).toBe(274);
    expect(quiet.returnsAfterQuiet).toBe(1);
    expect(depth.eraCoOccurrence).toEqual([]);
    expect(depth.eraOverlaps).toEqual([]); // spans do not intersect
    // The private era and the explicitly unmarked era never appear.
    expect(depth.eras.map((e) => e.label)).not.toContain("secret-era");
  });

  it("chapters, milestones, turning points, anniversaries, kinds", () => {
    const depth = depthOf(mainFixture());
    expect(depth.chapterSequence).toEqual(["arrival", "settling", "rest"]);
    expect(depth.distinctChapters).toBe(3);
    expect(depth.milestones.map((m) => m.label).sort()).toEqual([
      "finished-draft",
      "first-apartment",
    ]);
    expect(depth.turningPoints.map((t) => [t.label, t.entries])).toEqual([
      ["job-change", 1],
    ]);
    expect(depth.anniversaries.map((a) => [a.label, a.entries])).toEqual([
      ["first-apartment", 1],
    ]);
    expect(depth.kinds.map((k) => k.kind).sort()).toEqual([
      "anniversary",
      "beginning",
      "return",
    ]);
    expect(depth.kindTaggedEntries).toBe(3);
    // The unanchored entry's turning-point kind does not leak in.
    expect(depth.kinds.map((k) => k.kind)).not.toContain("turning-point");
    expect(depth.people.map((p) => [p.label, p.entries])).toEqual([["mom", 1]]);
    expect(depth.places.map((p) => [p.label, p.entries])).toEqual([
      ["station", 1],
    ]);
  });

  it("stated event dates and calendar-day offsets, both directions", () => {
    const depth = depthOf(mainFixture());
    expect(depth.eventDatedEntries).toBe(4);
    expect(depth.earliestEventDate).toBe("2025-01-10");
    expect(depth.latestEventDate).toBe("2026-10-01");
    expect(depth.medianOffsetDays).toBe(33);
    expect(depth.meanOffsetDays).toBe(106.5);
    expect(depth.offsetBands.map((b) => [b.key, b.entries])).toEqual([
      ["ahead-8+", 0],
      ["ahead-1-7", 1],
      ["same-day", 0],
      ["after-1-7", 1],
      ["after-8-30", 0],
      ["after-31-365", 2],
      ["after-366+", 0],
    ]);
    const ahead = depth.profiles.find((p) => p.eventDate === "2025-06-20")!;
    expect(ahead.eventOffsetDays).toBe(-5);
  });

  it("same calendar day across years, mood co-tags", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sameCalendarDays).toEqual([
      {
        monthDay: "01-15",
        entries: 2,
        years: [2025, 2026],
        firstSeen: "2025-01-15",
        lastSeen: "2026-01-15",
      },
    ]);
    expect(depth.moodTaggedEntries).toBe(2);
    expect(depth.moodCoTags).toEqual([
      { label: "hopeful", entries: 2, share: 1 },
    ]);
  });

  it("monthly periods keep empty months and private counts; yearly rollup", () => {
    const depth = depthOf(mainFixture());
    expect(depth.periods).toHaveLength(24); // 2025-01 .. 2026-12
    expect(depth.periods[0].key).toBe("2025-01");
    expect(depth.periods[1].entries).toBe(0); // 2025-02, kept empty
    const dec = depth.periods[depth.periods.length - 1];
    expect(dec.key).toBe("2026-12");
    expect(dec.anchorEntries).toBe(1);
    expect(dec.privateEntries).toBe(1);
    expect(dec.entries).toBe(4); // 1 anchor + 2 unanchored + 1 private
    expect(dec.writingDays).toBe(3);
    expect(dec.meanWords).toBe(19);
    expect(depth.truncatedPeriods).toBe(0);
    expect(depth.years).toEqual([
      {
        year: 2025,
        entries: 2,
        anchorEntries: 2,
        writingDays: 2,
        privateEntries: 0,
        totalWords: 32,
      },
      {
        year: 2026,
        entries: 7,
        anchorEntries: 4,
        writingDays: 6,
        privateEntries: 1,
        totalWords: 46,
      },
    ]);
  });

  it("observations are gated, descriptive, and narration-free", () => {
    const depth = depthOf(mainFixture());
    const copy = [
      depth.label,
      depth.disclaimer,
      ...depth.observations,
      timelineDepthText(depth),
    ].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(copy).not.toMatch(NARRATION_COPY);
    expect(depth.observations[0]).toContain("6 of 8 counted entries");
    expect(depth.observations.join(" ")).toContain(
      "no boundary is drawn for you",
    );
    expect(depth.observations.join(" ")).toContain(
      "quiet stretches subtract nothing",
    );
    // No body text leaks into the plain-text scaffold.
    expect(timelineDepthText(depth)).not.toContain("carried one bag");
    expect(timelineDepthText(depth)).not.toContain("secret");
    expect(timelineDepthText(depth)).toContain("Eras (your tag words):");
  });

  it("chart data mirrors periods, eras, weekdays, and bands", () => {
    const depth = depthOf(mainFixture());
    const chart = timelineDepthChart(depth);
    expect(chart.points).toHaveLength(24);
    expect(chart.points[0].x).toBe(0);
    expect(chart.points[23].x).toBe(1);
    expect(chart.eras[0]).toEqual({ label: "new-city", entries: 3 });
    expect(chart.weekdays).toHaveLength(7);
    expect(chart.timeBands).toHaveLength(6);
    expect(chart.gapBands.map((b) => b.gaps)).toEqual([2, 0, 0, 1, 1, 3]);
    expect(chart.offsetBands.map((b) => b.entries)).toEqual([
      0, 1, 0, 1, 0, 2, 0,
    ]);
  });

  it("is deterministic regardless of input order", () => {
    const forward = depthOf(mainFixture());
    const reversed = depthOf([...mainFixture()].reverse());
    expect(reversed.anchorEntries).toBe(forward.anchorEntries);
    expect(reversed.totalWords).toBe(forward.totalWords);
    expect(reversed.eras).toEqual(forward.eras);
    expect(reversed.periods).toEqual(forward.periods);
    expect(reversed.label).toBe(forward.label);
  });
});

// ---------------------------------------------------------------------------
// same-day lookup, ranges, truncation, comparison, empty states
// ---------------------------------------------------------------------------

describe("timelineSameDayEntries", () => {
  it("finds counted entries on a month-day, most recent first", () => {
    const result = timelineSameDayEntries(mainFixture(), {
      monthDay: "01-15",
      today: TODAY,
      timeZone: TZ,
    });
    expect(result.monthDay).toBe("01-15");
    expect(result.entries.map((e) => [e.dateKey, e.yearsAgo])).toEqual([
      ["2026-01-15", 0],
      ["2025-01-15", 1],
    ]);
    expect(result.entries[0].isAnchor).toBe(true);
    expect(result.entries[0].eras).toEqual(["new-city"]);
  });

  it("private and future same-day entries are excluded and counted", () => {
    const entries = [
      entry("2025-12-20", { era: "old" }),
      entry("2026-12-20", { era: "future" }),
      entry("2024-12-20", { private: true, locked: true, era: "secret" }),
      entry("2026-12-10", { era: "today-era" }),
    ];
    const result = timelineSameDayEntries(entries, {
      monthDay: "12-20",
      today: TODAY,
      timeZone: TZ,
    });
    expect(result.entries.map((e) => e.dateKey)).toEqual(["2025-12-20"]);
    expect(result.privateExcluded).toBe(1);
    expect(result.futureExcluded).toBe(1);
    // Default month-day is today's.
    const todayResult = timelineSameDayEntries(entries, {
      today: TODAY,
      timeZone: TZ,
    });
    expect(todayResult.monthDay).toBe("12-10");
    expect(todayResult.entries).toHaveLength(1);
    // Unusable month-day is stated, not guessed.
    expect(
      timelineSameDayEntries(entries, { monthDay: "02-30", today: TODAY })
        .monthDay,
    ).toBeNull();
    expect(
      timelineSameDayEntries(entries, { monthDay: "02-29", today: TODAY })
        .entries,
    ).toEqual([]);
  });
});

describe("timelineDepth ranges and caps", () => {
  it("empty input and unanchored-only input say so plainly", () => {
    const empty = depthOf([]);
    expect(empty.anchorEntries).toBe(0);
    expect(empty.from).toBeNull();
    expect(empty.periods).toEqual([]);
    expect(empty.label).toBe("No writer-marked timeline entries in range.");
    expect(empty.observations[0]).toContain("no timeline shape");
    const unanchored = depthOf([entry("2026-11-02"), entry("2026-11-03")]);
    expect(unanchored.anchorEntries).toBe(0);
    expect(unanchored.observations[0]).toContain("carries a timeline mark");
    expect(unanchored.observations[0]).toContain(
      "says nothing about whether the day mattered",
    );
    expect(timelineDepthText(unanchored)).toContain(
      "No writer-marked timeline entries in this range yet.",
    );
  });

  it("from/to narrow the range; inverted range counts nothing", () => {
    const narrowed = depthOf(mainFixture(), {
      from: "2026-01-01",
      to: "2026-03-31",
    });
    expect(narrowed.anchorEntries).toBe(2);
    expect(narrowed.periods.map((p) => p.key)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
    const inverted = depthOf(mainFixture(), {
      from: "2026-10-01",
      to: "2026-09-01",
    });
    expect(inverted.entriesInRange).toBe(0);
    expect(inverted.anchorEntries).toBe(0);
    expect(inverted.periods).toEqual([]);
  });

  it("invalid timestamps are excluded and counted, never thrown on", () => {
    const bad = entry("2026-11-02", { timeline: true });
    bad.createdAt = NaN;
    const depth = depthOf([bad, entry("2026-11-02", { timeline: true })]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.anchorEntries).toBe(1);
    expect(depth.label).toContain("1 entry with an unusable date excluded");
  });

  it("caps truncate shown profiles/labels, never the totals", () => {
    const many: TimelineEntry[] = [];
    for (let i = 0; i < 10; i++) {
      many.push(
        entry(`2026-11-${String(i + 1).padStart(2, "0")}`, {
          tags: [`era:era-${i}`],
          bodyText: "a day",
        }),
      );
    }
    const depth = depthOf(many, { maxProfiles: 3, maxLabels: 4 });
    expect(depth.anchorEntries).toBe(10);
    expect(depth.profiles).toHaveLength(3);
    expect(depth.truncatedProfiles).toBe(7);
    // Most recent profiles are the ones shown.
    expect(depth.profiles[0].dateKey).toBe("2026-11-08");
    expect(depth.distinctEras).toBe(10);
    expect(depth.eras).toHaveLength(4);
    expect(depth.truncatedEras).toBe(6);
    expect(depth.observations.join(" ")).toContain(
      "totals cover all 10 anchored entries",
    );
  });

  it("period cap keeps the most recent months, stated", () => {
    const depth = depthOf([
      entry("1990-01-15", { timeline: true }),
      entry("2026-11-02", { timeline: true }),
    ]);
    expect(depth.periods).toHaveLength(366);
    expect(depth.truncatedPeriods).toBeGreaterThan(0);
    expect(depth.periods[depth.periods.length - 1].key).toBe("2026-11");
    expect(depth.anchorEntries).toBe(2); // totals still cover both
  });

  it("era co-occurrence and overlap are counted as named", () => {
    const depth = depthOf([
      entry("2026-01-10", { tags: ["era:city", "era:study"] }),
      entry("2026-02-10", { tags: ["era:city"] }),
      entry("2026-03-10", { tags: ["era:study"] }),
    ]);
    expect(depth.eraCoOccurrence).toEqual([
      { first: "city", second: "study", count: 1 },
    ]);
    // city spans Jan 10–Feb 10, study Jan 10–Mar 10: overlap Jan 10–Feb 10.
    expect(depth.eraOverlaps).toEqual([
      { first: "city", second: "study", overlapDays: 32 },
    ]);
  });

  it("earlier/later comparison is sample-gated and descriptive", () => {
    const entries: TimelineEntry[] = [];
    for (let i = 0; i < 4; i++) {
      entries.push(
        entry(`2026-09-0${i + 1}`, {
          tags: ["era:early", `happened-on:2026-09-0${i + 1}`],
          bodyText: "a day",
        }),
      );
      entries.push(
        entry(`2026-11-0${i + 1}`, {
          timeline: true,
          bodyText:
            "a long entry about the rooms and the street and the people who passed through them slowly",
        }),
      );
    }
    const depth = depthOf(entries);
    expect(depth.comparison).not.toBeNull();
    expect(depth.comparison!.earlierEntries).toBe(4);
    expect(depth.comparison!.laterEntries).toBe(4);
    expect(depth.comparison!.earlierMeanWords).toBe(2);
    expect(depth.comparison!.laterMeanWords).toBeGreaterThan(10);
    expect(depth.comparison!.earlierEraTaggedShare).toBe(1);
    expect(depth.comparison!.laterEraTaggedShare).toBe(0);
    expect(depth.comparison!.earlierMeanOffsetDays).toBe(0);
    expect(depth.comparison!.laterMeanOffsetDays).toBeNull();
    // A handful of entries gets no comparison dressed as a pattern.
    expect(depthOf(entries.slice(0, 4)).comparison).toBeNull();
    expect(depthOf(mainFixture()).comparison).toBeNull();
  });

  it("return window is configurable and never lapse-framed", () => {
    const entries = [
      entry("2026-09-01", { tags: ["era:city"] }),
      entry("2026-10-15", { tags: ["era:city"] }),
    ];
    const wide = depthOf(entries);
    expect(wide.eras[0].returnsAfterQuiet).toBe(0); // 43 quiet < 90
    expect(wide.eras[0].longestGapDays).toBe(44);
    expect(wide.returnsAfterQuiet).toBe(0);
    const narrow = depthOf(entries, { returnQuietDays: 30 });
    expect(narrow.eras[0].returnsAfterQuiet).toBe(1);
    expect(narrow.returnsAfterQuiet).toBe(1);
    expect(narrow.observations.join(" ")).not.toMatch(BANNED_COPY);
  });
});
