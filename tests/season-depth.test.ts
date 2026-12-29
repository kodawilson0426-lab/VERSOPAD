/*
 * Wave 22 lane 4 tests: season depth (seasonDepth.ts).
 * Anchors: calendar seasons are arithmetic on the local date (body
 * text is never scanned), meteorological is the default and matches
 * journalDepth's seasonOf, astronomical dates are fixed approximations,
 * hemisphere flips kinds and is never guessed, writer-declared marks
 * are read beside the calendar with neither treated as correct,
 * custom season words stay as written, private entries count by
 * existence and sit in no season with exclusions stated, quiet
 * seasons subtract nothing and returns are counted as returns, and
 * there is no score, ranking, schedule pressure, or efficacy claim
 * anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  SEASON_DEPTH_DEFAULT_BOUNDARY_WINDOW_DAYS,
  SEASON_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  SEASON_DEPTH_DISCLAIMER,
  SEASON_KINDS,
  extractSeasonMarks,
  isSeasonMarkedEntry,
  nextSeasonWindow,
  normalizeSeasonKind,
  normalizeSeasonLabel,
  normalizeSeasonPhase,
  previousSeasonWindow,
  profileSeasonEntry,
  profileSeasonText,
  seasonDepth,
  seasonDepthChart,
  seasonDepthText,
  seasonForDateKey,
  seasonHourBandForHour,
  seasonLocalHour,
  seasonMarkerTagFor,
  seasonNameTagFor,
  seasonPhaseTagFor,
  seasonTagFor,
  seasonWeekdayOf,
  seasonWindowFor,
  type SeasonEntry,
} from "../src/journal/seasonDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
/** Epoch ms for a local EST wall-clock time (fixtures avoid DST days
 *  for hour assertions; dates hold in EDT too at these hours). */
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<SeasonEntry> = {},
): SeasonEntry => ({
  id: `season-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: SeasonEntry[], options = {}) =>
  seasonDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Ten readable entries across five season instances, plus a private
 * entry carrying season tags. Days: 2025-12-10, 2026-01-15,
 * 03-10, 04-20, 07-04, 09-15, 10-31, 12-01, 12-03, 12-10.
 */
const mainFixture = (): SeasonEntry[] => [
  entry("2025-12-10", 7, {
    declaredSeason: "winter",
    seasonMarker: "first snow",
    mood: "quiet",
    energy: 2,
    methodId: "freewrite",
    bodyText: "- first snow\n- short light",
  }),
  entry("2026-01-15", 7, {
    tags: ["season:winter", "season-marker:deep-cold", "mood:quiet"],
  }),
  entry("2026-03-10", 9, {
    declaredSeason: "spring",
    seasonPhase: "beginning",
    seasonMarker: "first buds",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-04-20", 9, { tags: ["season:spring", "mood:hopeful"] }),
  entry("2026-07-04", 12, {
    season: "summer",
    bodyText: "snow in the story, heat on the page",
  }),
  entry("2026-09-15", 18, {
    declaredSeason: "fall",
    seasonPhase: "turning",
    seasonMarker: "first frost",
  }),
  entry("2026-10-31", 21, {
    title: "autumn turning",
    bodyText: "leaves and early dark, no marks declared",
  }),
  entry("2026-12-01", 7, {
    declaredSeason: "winter",
    seasonMarker: "first snow",
    mood: "quiet",
  }),
  entry("2026-12-03", 12, {}),
  entry("2026-12-10", 22, {
    season: "long dark",
    seasonName: "the long dark",
    seasonPhase: "deep",
  }),
  entry("2026-12-02", 7, {
    private: true,
    tags: ["season:winter", "season-marker:secret-marker"],
  }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|works|effective|heals|improves|boosts|score|ranked|best season|worst season/i;

// ---------------------------------------------------------------------------
// calendar windows + vocabularies
// ---------------------------------------------------------------------------

describe("season calendar windows", () => {
  it("places dates in meteorological seasons, Dec starting winter", () => {
    expect(seasonForDateKey("2026-12-01")?.key).toBe("2026-winter");
    expect(seasonForDateKey("2026-12-10")?.label).toBe("Winter 2026");
    expect(seasonForDateKey("2027-01-15")?.key).toBe("2026-winter");
    expect(seasonForDateKey("2027-02-28")?.key).toBe("2026-winter");
    expect(seasonForDateKey("2027-03-01")?.key).toBe("2027-spring");
    expect(seasonForDateKey("2026-07-04")?.key).toBe("2026-summer");
    expect(seasonForDateKey("2026-09-15")?.key).toBe("2026-autumn");
    expect(seasonForDateKey("2026-11-30")?.key).toBe("2026-autumn");
    expect(seasonForDateKey("not-a-date")).toBeNull();
    expect(seasonForDateKey("2026-02-30")).toBeNull();
  });

  it("gives exact window bounds and lengths, leap years included", () => {
    const winter = seasonWindowFor("winter", 2026);
    expect(winter.startDay).toBe("2026-12-01");
    expect(winter.endDay).toBe("2027-02-28");
    expect(winter.totalDays).toBe(90);
    // Winter starting Dec 2027 runs into leap February 2028.
    expect(seasonWindowFor("winter", 2027).endDay).toBe("2028-02-29");
    expect(seasonWindowFor("winter", 2027).totalDays).toBe(91);
    expect(seasonWindowFor("spring", 2026).totalDays).toBe(92);
    expect(seasonWindowFor("autumn", 2026).totalDays).toBe(91);
  });

  it("astronomical starts are the fixed approximate solstice/equinox dates", () => {
    const astro = { system: "astronomical" } as const;
    expect(seasonForDateKey("2026-03-19", astro)?.key).toBe("2025-winter");
    expect(seasonForDateKey("2026-03-20", astro)?.key).toBe("2026-spring");
    expect(seasonForDateKey("2026-06-20", astro)?.key).toBe("2026-spring");
    expect(seasonForDateKey("2026-06-21", astro)?.key).toBe("2026-summer");
    expect(seasonForDateKey("2026-09-22", astro)?.key).toBe("2026-autumn");
    expect(seasonForDateKey("2026-12-20", astro)?.key).toBe("2026-autumn");
    expect(seasonForDateKey("2026-12-21", astro)?.key).toBe("2026-winter");
    expect(seasonWindowFor("winter", 2026, astro).startDay).toBe("2026-12-21");
  });

  it("southern hemisphere flips the kinds", () => {
    const south = { hemisphere: "southern" } as const;
    expect(seasonForDateKey("2026-12-10", south)?.key).toBe("2026-summer");
    expect(seasonForDateKey("2027-01-15", south)?.key).toBe("2026-summer");
    expect(seasonForDateKey("2026-06-15", south)?.key).toBe("2026-winter");
    expect(seasonForDateKey("2026-09-15", south)?.key).toBe("2026-spring");
    expect(seasonForDateKey("2026-03-15", south)?.key).toBe("2026-autumn");
    expect(seasonWindowFor("winter", 2026, south).startDay).toBe("2026-06-01");
    expect(seasonWindowFor("winter", 2026, south).endDay).toBe("2026-08-31");
  });

  it("walks the cycle with next and previous windows", () => {
    const winter = seasonWindowFor("winter", 2026);
    expect(nextSeasonWindow(winter).key).toBe("2027-spring");
    expect(previousSeasonWindow(winter).key).toBe("2026-autumn");
    const spring = seasonWindowFor("spring", 2026);
    expect(nextSeasonWindow(spring).key).toBe("2026-summer");
    expect(previousSeasonWindow(spring).key).toBe("2025-winter");
    const southWinter = seasonWindowFor("winter", 2026, {
      hemisphere: "southern",
    });
    expect(
      nextSeasonWindow(southWinter, { hemisphere: "southern" }).key,
    ).toBe("2026-spring");
    expect(
      previousSeasonWindow(southWinter, { hemisphere: "southern" }).key,
    ).toBe("2026-autumn");
  });

  it("folds kind and phase aliases, keeps unknown words custom", () => {
    expect(normalizeSeasonKind("fall")).toBe("autumn");
    expect(normalizeSeasonKind(" Winter ")).toBe("winter");
    expect(normalizeSeasonKind("long dark")).toBeNull();
    expect(normalizeSeasonKind(42)).toBeNull();
    expect(SEASON_KINDS).toEqual(["winter", "spring", "summer", "autumn"]);
    expect(normalizeSeasonPhase("beginning")).toBe("early");
    expect(normalizeSeasonPhase("deep")).toBe("middle");
    expect(normalizeSeasonPhase("transition")).toBe("turning");
    expect(normalizeSeasonPhase("last")).toBe("late");
    expect(normalizeSeasonPhase("first-thaw")).toBeNull();
  });

  it("normalizes labels for case and spacing only", () => {
    expect(normalizeSeasonLabel("  First Snow! ")).toBe("first-snow");
    expect(normalizeSeasonLabel("#deep_cold")).toBe("deep-cold");
    expect(normalizeSeasonLabel("snow")).not.toBe(
      normalizeSeasonLabel("first snow"),
    );
    expect(normalizeSeasonLabel("!!!")).toBeNull();
    expect(normalizeSeasonLabel("x".repeat(61))).toBeNull();
    expect(normalizeSeasonLabel(null)).toBeNull();
  });

  it("maps hours to bands and date keys to weekdays", () => {
    expect(seasonHourBandForHour(3)).toBe("overnight");
    expect(seasonHourBandForHour(7)).toBe("early-morning");
    expect(seasonHourBandForHour(22)).toBe("late-evening");
    expect(seasonHourBandForHour(24)).toBe("overnight");
    expect(seasonWeekdayOf("2026-12-10")).toBe(4); // Thursday
    expect(seasonWeekdayOf("2025-12-10")).toBe(3); // Wednesday
    expect(seasonLocalHour(at("2026-12-10", 22), TZ)).toBe(22);
  });
});

// ---------------------------------------------------------------------------
// declared-mark extraction
// ---------------------------------------------------------------------------

describe("extractSeasonMarks", () => {
  it("reads fields, folding fall and keeping custom words", () => {
    const marks = extractSeasonMarks(
      entry("2026-09-15", 18, {
        declaredSeason: "fall",
        seasonPhase: "turning",
        seasonMarkers: ["first frost", "woodpile"],
        seasonName: "the turning",
      }),
    );
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field");
    expect(marks.declaredKind).toBe("autumn");
    expect(marks.customDeclared).toBeNull();
    expect(marks.phase).toBe("turning");
    expect(marks.markers).toEqual(["first-frost", "woodpile"]);
    expect(marks.names).toEqual(["the-turning"]);

    const custom = extractSeasonMarks(
      entry("2026-12-10", 22, { season: "long dark", seasonPhase: "deep" }),
    );
    expect(custom.declaredKind).toBeNull();
    expect(custom.customDeclared).toBe("long-dark");
    expect(custom.phase).toBe("middle");
  });

  it("reads namespaced tags and merges them after fields", () => {
    const marks = extractSeasonMarks(
      entry("2026-12-01", 7, {
        seasonMarker: "first snow",
        tags: [
          "#season:winter",
          "season-phase:early",
          "season-marker:short-light",
          "season-name:long-dark",
          "ordinary-tag",
        ],
      }),
    );
    expect(marks.source).toBe("field-and-tag");
    expect(marks.declaredKind).toBe("winter");
    expect(marks.phase).toBe("early");
    expect(marks.markers).toEqual(["first-snow", "short-light"]);
    expect(marks.names).toEqual(["long-dark"]);
  });

  it("never scans title or body for marks", () => {
    const unmarked = entry("2026-07-04", 12, {
      title: "deep winter",
      bodyText: "snow, first frost, the long dark of winter",
    });
    expect(isSeasonMarkedEntry(unmarked)).toBe(false);
    expect(extractSeasonMarks(unmarked).source).toBe("none");
  });

  it("explicit season:false turns declared marks off", () => {
    const marks = extractSeasonMarks(
      entry("2026-12-01", 7, {
        season: false,
        declaredSeason: "winter",
        tags: ["season:winter", "season-marker:first-snow"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.declaredKind).toBeNull();
    expect(marks.markers).toEqual([]);
  });

  it("private entries return empty marks, unread", () => {
    const marks = extractSeasonMarks(
      entry("2026-12-01", 7, {
        private: true,
        declaredSeason: "winter",
        tags: ["season:winter", "season-marker:hidden"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("private");
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.markers).toEqual([]);
  });

  it("first declared and phase win; extras and invalid marks are stated", () => {
    const marks = extractSeasonMarks(
      entry("2026-12-01", 7, {
        declaredSeason: "winter",
        seasonPhase: "early",
        tags: ["season:summer", "season-phase:late", "season-marker:!!!"],
      }),
    );
    expect(marks.declaredKind).toBe("winter");
    expect(marks.extraDeclared).toEqual(["summer"]);
    expect(marks.phase).toBe("early");
    expect(marks.extraPhases).toEqual(["late"]);
    expect(marks.invalidMarks).toEqual(["season-marker"]);
  });

  it("caps marks per entry and counts the truncation", () => {
    const marks = extractSeasonMarks(
      entry("2026-12-01", 7, {
        seasonMarkers: Array.from({ length: 15 }, (_, i) => `marker-${i}`),
        seasonNames: Array.from({ length: 10 }, (_, i) => `name-${i}`),
      }),
    );
    expect(marks.markers).toHaveLength(12);
    expect(marks.names).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(5);
  });

  it("deduplicates names and markers", () => {
    const marks = extractSeasonMarks(
      entry("2026-12-01", 7, {
        seasonMarkers: ["first snow", "First Snow"],
        seasonNames: ["long dark", "long-dark"],
      }),
    );
    expect(marks.markers).toEqual(["first-snow"]);
    expect(marks.names).toEqual(["long-dark"]);
  });
});

describe("season tag builders", () => {
  it("builds tags that round-trip through extraction", () => {
    const tags = [
      seasonTagFor("fall"),
      seasonTagFor("long dark"),
      seasonNameTagFor("The Long Dark"),
      seasonPhaseTagFor("beginning"),
      seasonPhaseTagFor("first thaw"),
      seasonMarkerTagFor("first snow"),
    ].filter((t): t is string => t !== null);
    const marks = extractSeasonMarks(entry("2026-12-01", 7, { tags }));
    expect(marks.declaredKind).toBe("autumn");
    expect(marks.extraDeclared).toEqual(["long-dark"]);
    expect(marks.names).toEqual(["the-long-dark"]);
    expect(marks.phase).toBe("early");
    expect(marks.extraPhases).toEqual(["first-thaw"]);
    expect(marks.markers).toEqual(["first-snow"]);
    expect(seasonTagFor()).toBe("season");
  });

  it("returns null for unusable tag values", () => {
    expect(seasonTagFor("!!!")).toBeNull();
    expect(seasonNameTagFor("")).toBeNull();
    expect(seasonPhaseTagFor("")).toBeNull();
    expect(seasonMarkerTagFor("")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// text + entry profiles
// ---------------------------------------------------------------------------

describe("profileSeasonText", () => {
  it("counts structure only", () => {
    const profile = profileSeasonText(
      "# December\n\n- [x] first snow\n- [ ] woodpile\n\nWhat changed?\nShort light.",
    );
    expect(profile.headingLines).toBe(1);
    expect(profile.checklistLines).toBe(2);
    expect(profile.checkedLines).toBe(1);
    expect(profile.questionLines).toBe(1);
    expect(profile.paragraphs).toBe(3);
    expect(profile.shape).toBe("mixed");
    expect(profile.lengthBand).toBe("note");
  });

  it("classifies empty, single-line, and list shapes", () => {
    expect(profileSeasonText(undefined).shape).toBe("empty");
    expect(profileSeasonText("").words).toBe(0);
    expect(profileSeasonText("one line only").shape).toBe("single-line");
    expect(profileSeasonText("- a\n- b\n- c").shape).toBe("list");
    expect(profileSeasonText("para one\n\npara two").shape).toBe("paragraphs");
    expect(profileSeasonText("word ".repeat(600)).lengthBand).toBe("long");
  });
});

describe("profileSeasonEntry", () => {
  it("profiles a readable entry with its calendar season and marks", () => {
    const profile = profileSeasonEntry(
      entry("2026-12-10", 22, {
        declaredSeason: "winter",
        seasonMarker: "first snow",
        mood: "quiet",
        energy: 3,
        methodId: "freewrite",
      }),
      { timeZone: TZ },
    );
    expect(profile?.dateKey).toBe("2026-12-10");
    expect(profile?.weekday).toBe(4);
    expect(profile?.hour).toBe(22);
    expect(profile?.hourBand).toBe("late-evening");
    expect(profile?.season.key).toBe("2026-winter");
    expect(profile?.dayOfSeason).toBe(10);
    expect(profile?.daysLeftInSeason).toBe(80);
    expect(profile?.declarationFit).toBe("matches-calendar");
    expect(profile?.markers).toEqual(["first-snow"]);
    expect(profile?.moods).toEqual(["quiet"]);
    expect(profile?.energyRating).toBe(3);
    expect(profile?.methodId).toBe("freewrite");
  });

  it("a July entry full of snow is a summer entry, undeclared", () => {
    const profile = profileSeasonEntry(
      entry("2026-07-04", 12, { bodyText: "snow snow snow, deep winter" }),
      { timeZone: TZ },
    );
    expect(profile?.season.kind).toBe("summer");
    expect(profile?.declarationFit).toBe("undeclared");
  });

  it("declared beside calendar: differs and custom are plain facts", () => {
    const differs = profileSeasonEntry(
      entry("2026-07-04", 12, { declaredSeason: "winter" }),
      { timeZone: TZ },
    );
    expect(differs?.season.kind).toBe("summer");
    expect(differs?.declarationFit).toBe("differs-from-calendar");
    const custom = profileSeasonEntry(
      entry("2026-12-10", 22, { season: "long dark" }),
      { timeZone: TZ },
    );
    expect(custom?.declarationFit).toBe("custom-word");
    expect(custom?.customDeclared).toBe("long-dark");
  });

  it("explicit-off entries still sit in their calendar season", () => {
    const profile = profileSeasonEntry(
      entry("2026-12-01", 7, { season: false, tags: ["season:winter"] }),
      { timeZone: TZ },
    );
    expect(profile?.season.key).toBe("2026-winter");
    expect(profile?.source).toBe("explicit-off");
    expect(profile?.declarationFit).toBe("undeclared");
  });

  it("returns null for private and bad-timestamp entries", () => {
    expect(
      profileSeasonEntry(entry("2026-12-01", 7, { private: true }), {
        timeZone: TZ,
      }),
    ).toBeNull();
    const bad = entry("2026-12-01", 7, {});
    bad.createdAt = Number.NaN;
    expect(profileSeasonEntry(bad, { timeZone: TZ })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// aggregate: main fixture
// ---------------------------------------------------------------------------

describe("seasonDepth main fixture", () => {
  it("counts readable entries and states every exclusion", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalEntries).toBe(11);
    expect(depth.validEntries).toBe(11);
    expect(depth.readableEntries).toBe(10);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.futureEntries).toBe(0);
    expect(depth.writingDays).toBe(10);
    expect(depth.firstDay).toBe("2025-12-10");
    expect(depth.lastDay).toBe("2026-12-10");
    expect(depth.spanDays).toBe(365);
    expect(depth.entriesPerWritingDay).toBe(1);
    expect(depth.hemisphere).toBe("northern");
    expect(depth.system).toBe("meteorological");
    expect(depth.disclaimer).toBe(SEASON_DEPTH_DISCLAIMER);
    expect(depth.label).toContain(
      "10 readable entries across 10 writing days and 5 seasons, noting 4 seasonal markers.",
    );
    expect(depth.label).toContain("1 private entry was counted by existence only");
    // The private marker never surfaces, and the private entry sits
    // in no season: winter 2026 holds 3 entries, not 4.
    expect(JSON.stringify(depth)).not.toContain("secret-marker");
    expect(depth.seasons.find((s) => s.key === "2026-winter")?.entries).toBe(3);
  });

  it("traces each season instance with days, share, and markers", () => {
    const depth = depthOf(mainFixture());
    expect(depth.seasons.map((s) => [s.key, s.entries, s.days])).toEqual([
      ["2025-winter", 2, 2],
      ["2026-spring", 2, 2],
      ["2026-summer", 1, 1],
      ["2026-autumn", 2, 2],
      ["2026-winter", 3, 3],
    ]);
    const winter25 = depth.seasons[0];
    expect(winter25.startDay).toBe("2025-12-01");
    expect(winter25.endDay).toBe("2026-02-28");
    expect(winter25.totalDays).toBe(90);
    expect(winter25.dayShare).toBe(0.0222);
    expect(winter25.firstWritingDay).toBe("2025-12-10");
    expect(winter25.lastWritingDay).toBe("2026-01-15");
    expect(winter25.declaredMatches).toBe(2);
    expect(winter25.topMoods).toEqual([{ label: "quiet", entries: 2 }]);
    const winter26 = depth.seasons[4];
    expect(winter26.share).toBe(0.3);
    expect(winter26.dayShare).toBe(0.0333);
    expect(winter26.topMarkers).toEqual([{ label: "first-snow", entries: 1 }]);
    expect(depth.seasonsOmitted).toBe(0);
    expect(depth.seasonsTruncated).toBe(false);
  });

  it("adds kinds up across years with moods and energy beside them", () => {
    const depth = depthOf(mainFixture());
    const byKind = Object.fromEntries(depth.kinds.map((k) => [k.kind, k]));
    expect(byKind.winter.entries).toBe(5);
    expect(byKind.winter.days).toBe(5);
    expect(byKind.winter.share).toBe(0.5);
    expect(byKind.winter.instancesWithWriting).toBe(2);
    expect(byKind.winter.years).toEqual([2025, 2026]);
    expect(byKind.winter.topMoods).toEqual([{ label: "quiet", entries: 3 }]);
    expect(byKind.spring.entries).toBe(2);
    expect(byKind.spring.topMoods).toEqual([{ label: "hopeful", entries: 2 }]);
    expect(byKind.summer.entries).toBe(1);
    expect(byKind.autumn.entries).toBe(2);
    expect(depth.energyRatings).toEqual({ entries: 2, mean: 3, median: 3 });
    expect(depth.moodCoTags).toEqual([
      { mood: "quiet", entries: 3, share: 0.3 },
      { mood: "hopeful", entries: 2, share: 0.2 },
    ]);
    expect(depth.methods.map((m) => m.label)).toEqual(["freewrite"]);
  });

  it("lays out months and years", () => {
    const depth = depthOf(mainFixture());
    const byMonth = Object.fromEntries(depth.months.map((m) => [m.month, m]));
    expect(byMonth[12].entries).toBe(4);
    expect(byMonth[12].kinds).toEqual([{ kind: "winter", entries: 4 }]);
    expect(byMonth[1].entries).toBe(1);
    expect(byMonth[3].entries).toBe(1);
    expect(byMonth[7].entries).toBe(1);
    expect(byMonth[2].entries).toBe(0);
    expect(depth.years).toEqual([
      expect.objectContaining({ year: 2025, entries: 1, days: 1, seasonsWithWriting: 1 }),
      expect.objectContaining({ year: 2026, entries: 9, days: 9, seasonsWithWriting: 5 }),
    ]);
  });

  it("describes the current season and elapsed comparisons", () => {
    const depth = depthOf(mainFixture());
    expect(depth.current.window.key).toBe("2026-winter");
    expect(depth.current.elapsedDays).toBe(10);
    expect(depth.current.remainingDays).toBe(80);
    expect(depth.current.elapsedShare).toBe(0.1111);
    expect(depth.current.entries).toBe(3);
    expect(depth.current.days).toBe(3);
    expect(depth.vsPreviousSeason).toMatchObject({
      otherLabel: "Autumn 2026",
      comparedDays: 10,
      currentEntries: 3,
      otherEntries: 0,
      entryDelta: 3,
    });
    expect(depth.vsSameSeasonLastYear).toMatchObject({
      otherLabel: "Winter 2025",
      comparedDays: 10,
      otherEntries: 1,
      entryDelta: 2,
    });
    expect(depth.kindComparisons).toEqual([
      expect.objectContaining({
        kind: "winter",
        latestLabel: "Winter 2026",
        previousLabel: "Winter 2025",
        latestEntries: 3,
        previousEntries: 2,
        entryDelta: 1,
      }),
    ]);
  });

  it("counts writing around season boundaries", () => {
    const depth = depthOf(mainFixture());
    expect(depth.boundaries.windowDays).toBe(
      SEASON_DEPTH_DEFAULT_BOUNDARY_WINDOW_DAYS,
    );
    expect(
      depth.boundaries.boundaries.map((b) => [
        b.boundaryDay,
        b.entriesBefore,
        b.entriesAfter,
      ]),
    ).toEqual([
      ["2026-03-01", 0, 1],
      ["2026-06-01", 0, 0],
      ["2026-09-01", 0, 0],
      ["2026-12-01", 0, 3],
    ]);
    expect(depth.boundaries.totalEntriesBefore).toBe(0);
    expect(depth.boundaries.totalEntriesAfter).toBe(4);
    expect(depth.boundaries.boundariesWithWritingBothSides).toBe(0);
    expect(depth.boundaries.boundaries[3].fromLabel).toBe("Autumn 2026");
    expect(depth.boundaries.boundaries[3].toLabel).toBe("Winter 2026");
  });

  it("counts gaps plainly, boundary crossings, and returns", () => {
    const depth = depthOf(mainFixture());
    expect(depth.gaps.betweenWritingDays).toBe(9);
    expect(depth.gaps.nextDay).toBe(0);
    expect(depth.gaps.quiet1To6).toBe(2);
    expect(depth.gaps.quiet7To29).toBe(0);
    expect(depth.gaps.quiet30Plus).toBe(7);
    expect(depth.gaps.medianGapDays).toBe(41);
    expect(depth.gaps.meanGapDays).toBe(40.56);
    expect(depth.gaps.longestQuiet).toEqual({
      returnedOn: "2026-07-04",
      after: "2026-04-20",
      quietDays: 74,
      crossedBoundary: true,
    });
    expect(depth.gaps.returnAfterQuietDays).toBe(
      SEASON_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    );
    expect(depth.gaps.returns).toHaveLength(7);
    expect(depth.gaps.boundaryCrossingGaps).toBe(4);
    expect(depth.gaps.daysSinceLastWriting).toBe(0);
  });

  it("finds anniversaries on today's month and day", () => {
    const depth = depthOf(mainFixture());
    expect(depth.anniversaryEntries).toBe(1);
    expect(depth.anniversaries).toHaveLength(1);
    expect(depth.anniversaries[0]).toMatchObject({
      dateKey: "2025-12-10",
      seasonLabel: "Winter 2025",
      yearsAgo: 1,
    });
  });

  it("reads declared marks beside the calendar", () => {
    const depth = depthOf(mainFixture());
    expect(depth.declared.markedEntries).toBe(8);
    expect(depth.declared.unmarkedEntries).toBe(2);
    expect(depth.declared.explicitOff).toBe(0);
    expect(depth.declared.matchesCalendar).toBe(7);
    expect(depth.declared.differsFromCalendar).toBe(0);
    expect(depth.declared.customWord).toBe(1);
    const kinds = Object.fromEntries(
      depth.declared.declaredKinds.map((k) => [k.kind, k.entries]),
    );
    expect(kinds).toEqual({ winter: 3, spring: 2, summer: 1, autumn: 1 });
    expect(depth.declared.customDeclared.map((c) => c.label)).toEqual(["long-dark"]);
    const phases = Object.fromEntries(
      depth.declared.phases.map((p) => [p.phase, p.entries]),
    );
    expect(phases).toEqual({ early: 1, middle: 1, late: 0, turning: 1 });
    expect(depth.declared.names.map((n) => n.label)).toEqual(["the-long-dark"]);
    expect(depth.declared.distinctMarkers).toBe(4);
    expect(depth.declared.markers[0]).toMatchObject({
      label: "first-snow",
      entries: 2,
      days: 2,
      firstDay: "2025-12-10",
      lastDay: "2026-12-01",
    });
  });

  it("is order-independent and deterministic", () => {
    const fixture = mainFixture();
    const forward = depthOf(fixture);
    const reversed = depthOf([...fixture].reverse());
    expect(reversed).toEqual(forward);
    expect(depthOf(fixture)).toEqual(forward);
  });

  it("profiles are most-recent-first, private absent", () => {
    const depth = depthOf(mainFixture());
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-10",
      "2026-12-03",
      "2026-12-01",
      "2026-10-31",
      "2026-09-15",
      "2026-07-04",
      "2026-04-20",
      "2026-03-10",
      "2026-01-15",
      "2025-12-10",
    ]);
    expect(depth.profilesOmitted).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// aggregate: edges
// ---------------------------------------------------------------------------

describe("seasonDepth edges", () => {
  it("handles no entries at all, current season still described", () => {
    const depth = depthOf([]);
    expect(depth.readableEntries).toBe(0);
    expect(depth.firstDay).toBeNull();
    expect(depth.lastDay).toBeNull();
    expect(depth.spanDays).toBe(0);
    expect(depth.entriesPerWritingDay).toBeNull();
    expect(depth.seasons).toEqual([]);
    expect(depth.kinds.every((k) => k.entries === 0)).toBe(true);
    expect(depth.current.window.key).toBe("2026-winter");
    expect(depth.current.elapsedDays).toBe(10);
    expect(depth.current.entries).toBe(0);
    expect(depth.gaps.daysSinceLastWriting).toBeNull();
    expect(depth.gaps.longestQuiet).toBeNull();
    expect(depth.observations).toEqual([]);
    expect(depth.label).toContain("No readable entries to place in a season yet.");
    expect(seasonDepthText(depth)).toContain("Current season: Winter 2026");
  });

  it("includes quiet season instances with zeros, plainly", () => {
    const depth = depthOf([
      entry("2026-01-15", 9, {}),
      entry("2026-07-15", 9, {}),
    ]);
    expect(depth.seasons.map((s) => [s.key, s.entries])).toEqual([
      ["2025-winter", 1],
      ["2026-spring", 0],
      ["2026-summer", 1],
    ]);
    expect(depth.seasons[1].firstWritingDay).toBeNull();
    expect(depth.seasons[1].medianWords).toBeNull();
    expect(depth.boundaries.boundaries).toHaveLength(2);
  });

  it("counts invalid timestamps and future entries, stating both", () => {
    const bad = entry("2026-12-01", 7, {});
    bad.createdAt = Number.POSITIVE_INFINITY;
    const future = entry("2026-12-25", 7, { declaredSeason: "winter" });
    const depth = depthOf([bad, future]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.validEntries).toBe(1);
    expect(depth.readableEntries).toBe(1);
    expect(depth.futureEntries).toBe(1);
    expect(depth.gaps.daysSinceLastWriting).toBeNull();
    // Future entries in the current season are not "so far" counts.
    expect(depth.current.entries).toBe(0);
    expect(depth.label).toContain("unusable timestamp");
    expect(depth.label).toContain("dated after today");
  });

  it("falls back on an unusable today and an unknown time zone", () => {
    const entries = [entry("2026-12-01", 7, {})];
    const badToday = seasonDepth(entries, { today: "not-a-date", timeZone: TZ });
    expect(badToday.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(badToday.readableEntries).toBe(1);
    const badZone = seasonDepth(entries, {
      today: TODAY,
      timeZone: "Nowhere/Special",
    });
    expect(badZone.readableEntries).toBe(1);
    expect(badZone.today).toBe(TODAY);
  });

  it("southern and astronomical options reshape the calendar", () => {
    const south = depthOf(mainFixture(), { hemisphere: "southern" });
    expect(south.hemisphere).toBe("southern");
    expect(south.current.window.key).toBe("2026-summer");
    const byKind = Object.fromEntries(south.kinds.map((k) => [k.kind, k.entries]));
    expect(byKind.summer).toBe(5);
    expect(byKind.winter).toBe(1);

    const astro = depthOf(
      [entry("2026-03-19", 9, {}), entry("2026-03-20", 9, {})],
      { system: "astronomical" },
    );
    expect(astro.system).toBe("astronomical");
    expect(astro.seasons.map((s) => [s.key, s.entries])).toEqual([
      ["2025-winter", 1],
      ["2026-spring", 1],
    ]);
    // The same two days are both spring meteorologically.
    const met = depthOf([entry("2026-03-19", 9, {}), entry("2026-03-20", 9, {})]);
    expect(met.seasons.map((s) => [s.key, s.entries])).toEqual([
      ["2026-spring", 2],
    ]);
  });

  it("respects caps and reports what was omitted", () => {
    const depth = depthOf(mainFixture(), { maxProfiles: 2, maxLabels: 1 });
    expect(depth.profiles).toHaveLength(2);
    expect(depth.profilesOmitted).toBe(8);
    expect(depth.declared.markers).toHaveLength(1);
    expect(depth.declared.markersOmitted).toBe(3);
    expect(depth.declared.distinctMarkers).toBe(4);
    const zero = depthOf(mainFixture(), { maxProfiles: 0, maxLabels: -3 });
    expect(zero.profiles).toEqual([]);
    expect(zero.declared.markers).toEqual([]);
    expect(zero.declared.markersOmitted).toBe(4);
  });

  it("honors custom return threshold and boundary window", () => {
    const depth = depthOf(mainFixture(), { returnAfterQuietDays: 70 });
    expect(depth.gaps.returns.map((r) => r.quietDays)).toEqual([74, 72]);
    const none = depthOf(mainFixture(), { returnAfterQuietDays: 75 });
    expect(none.gaps.returns).toEqual([]);
    const wide = depthOf(mainFixture(), { boundaryWindowDays: 45 });
    expect(wide.boundaries.windowDays).toBe(45);
    // 45 days before Dec 1 reaches the Oct 31 entry.
    const december = wide.boundaries.boundaries[3];
    expect(december.entriesBefore).toBe(1);
    const clamped = depthOf(mainFixture(), { boundaryWindowDays: 999 });
    expect(clamped.boundaries.windowDays).toBe(45);
  });

  it("aggregates invalid and extra marks across entries", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        declaredSeason: "winter",
        seasonPhase: "early",
        tags: ["season:summer", "season-phase:late", "season-marker:!!!"],
      }),
      entry("2026-12-02", 7, { season: false, tags: ["season:winter"] }),
    ]);
    expect(depth.extraDeclared).toBe(1);
    expect(depth.extraPhases).toBe(1);
    expect(depth.invalidMarks).toEqual([{ mark: "season-marker", count: 1 }]);
    expect(depth.declared.explicitOff).toBe(1);
    expect(depth.declared.markedEntries).toBe(1);
    expect(depth.declared.unmarkedEntries).toBe(0);
    // The explicit-off entry still counts in Winter 2026.
    expect(depth.seasons.find((s) => s.key === "2026-winter")?.entries).toBe(2);
  });

  it("declared seasons differing from the calendar are counted plainly", () => {
    const depth = depthOf([
      entry("2026-07-04", 12, { declaredSeason: "winter" }),
      entry("2026-07-05", 12, { declaredSeason: "summer" }),
    ]);
    expect(depth.declared.matchesCalendar).toBe(1);
    expect(depth.declared.differsFromCalendar).toBe(1);
    const summer = depth.seasons.find((s) => s.key === "2026-summer");
    expect(summer?.declaredMatches).toBe(1);
    expect(summer?.declaredDiffers).toBe(1);
  });

  it("a later today never subtracts anything", () => {
    const entries = mainFixture();
    const now = depthOf(entries);
    const later = depthOf(entries, { today: "2027-06-01" });
    expect(later.readableEntries).toBe(now.readableEntries);
    expect(later.writingDays).toBe(now.writingDays);
    expect(later.kinds).toEqual(now.kinds);
    expect(later.seasons).toEqual(now.seasons);
    expect(later.gaps.daysSinceLastWriting).toBeGreaterThan(
      now.gaps.daysSinceLastWriting ?? 0,
    );
    expect(later.current.window.key).toBe("2027-summer");
  });

  it("gates observations on sample size", () => {
    const thin = depthOf([
      entry("2026-12-01", 7, { declaredSeason: "winter" }),
      entry("2026-12-02", 7, { declaredSeason: "winter" }),
    ]);
    expect(thin.observations).toEqual([]);
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThanOrEqual(4);
    expect(depth.observations.join(" ")).toContain("Winter holds the most entries");
    expect(depth.observations.join(" ")).toContain("first-snow");
  });
});

// ---------------------------------------------------------------------------
// chart + text
// ---------------------------------------------------------------------------

describe("seasonDepthChart and seasonDepthText", () => {
  it("builds normalized bar series", () => {
    const chart = seasonDepthChart(depthOf(mainFixture()));
    expect(chart.kinds[0]).toEqual({ label: "Winter", value: 5, fraction: 1 });
    expect(chart.kinds[1].fraction).toBe(0.4);
    expect(chart.seasons.map((b) => b.label)).toEqual([
      "Winter 2025",
      "Spring 2026",
      "Summer 2026",
      "Autumn 2026",
      "Winter 2026",
    ]);
    expect(chart.months[11]).toEqual({ label: "Dec", value: 4, fraction: 1 });
    expect(chart.weekdays[0].label).toBe("Monday");
    expect(chart.weekdays[6].label).toBe("Sunday");
    expect(chart.markers[0]).toEqual({ label: "first-snow", value: 2, fraction: 1 });
    expect(chart.declaredPhases.map((b) => b.label)).toEqual([
      "Early",
      "Middle",
      "Late",
      "Turning",
    ]);
  });

  it("chart of an empty depth is all zeros, never NaN", () => {
    const chart = seasonDepthChart(depthOf([]));
    expect(chart.seasons).toEqual([]);
    expect(chart.kinds.every((b) => b.value === 0 && b.fraction === 0)).toBe(true);
    expect(JSON.stringify(chart)).not.toContain("NaN");
  });

  it("writes a plain-text summary with sample sizes", () => {
    const text = seasonDepthText(depthOf(mainFixture()));
    expect(text).toContain(
      "Current season: Winter 2026 (2026-12-01 to 2027-02-28), day 10 of 90",
    );
    expect(text).toContain("winter (5 entries, 5 days)");
    expect(text).toContain("Winter 2026 (3 entries, 3 days)");
    expect(text).toContain("Declared season marks: 8 entries");
    expect(text).toContain("first-snow (2 entries, 2 days)");
    expect(text).toContain(SEASON_DEPTH_DISCLAIMER);
  });

  it("copy carries no pressure, verdict, or efficacy language", () => {
    const depth = depthOf(mainFixture());
    const copy = [
      depth.label,
      depth.disclaimer,
      ...depth.observations,
      seasonDepthText(depth),
    ].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(JSON.stringify(depth)).not.toMatch(/"streak|"score|"rank/i);
  });
});
