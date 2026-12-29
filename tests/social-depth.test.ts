/*
 * Social depth tests (socialDepth.ts).
 * Anchors: a social mark exists only when the writer declared it
 * (fields or namespaced tags) — titles and body text are never
 * scanned for company, solo counts in the same tables as every
 * other form, custom words are kept as written and circles are
 * never merged on suspicion, private entries count by existence
 * only with exclusions stated, quiet stretches subtract nothing
 * and returns are counted as returns, and there is no ranking,
 * personality inference, or wellbeing claim anywhere in the
 * result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  SOCIAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  SOCIAL_DEPTH_DEFAULT_WINDOW_DAYS,
  SOCIAL_DEPTH_DISCLAIMER,
  SOCIAL_DURATIONS,
  SOCIAL_FORMS,
  SOCIAL_INITIATIONS,
  SOCIAL_OCCASIONS,
  SOCIAL_PROMPTS,
  SOCIAL_ROLES,
  displaySocialLabel,
  extractSocialMarks,
  filterSocialEntries,
  isSocialMarkedEntry,
  normalizeSocialDuration,
  normalizeSocialForm,
  normalizeSocialInitiation,
  normalizeSocialLabel,
  normalizeSocialOccasion,
  normalizeSocialRole,
  profileSocialEntry,
  profileSocialText,
  socialCircleTagFor,
  socialDepth,
  socialDepthChart,
  socialDepthText,
  socialDurationTagFor,
  socialFormTagFor,
  socialHourBandForHour,
  socialInitiationTagFor,
  socialLocalHour,
  socialMarkerTagFor,
  socialOccasionTagFor,
  socialPromptForDate,
  socialRoleTagFor,
  socialTagFor,
  socialWeekdayOf,
  type SocialEntry,
} from "../src/journal/socialDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<SocialEntry> = {},
): SocialEntry => ({
  id: `social-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: SocialEntry[], options = {}) =>
  socialDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Eight marked readable entries, one unmarked readable entry full
 * of company, and one private entry carrying social tags.
 * Form sequence: solo, one-to-one, small-group, small-group,
 * one-to-one, solo, large-group, (no form on the last).
 */
const mainFixture = (): SocialEntry[] => [
  entry("2026-09-01", 7, {
    socialForm: "solo",
    socialOccasion: "everyday",
    socialDuration: "an hour or so",
    socialMarker: "morning pages",
    mood: "quiet",
    energy: 2,
    methodId: "freewrite",
    bodyText: "- kettle\n- window light",
  }),
  entry("2026-09-03", 18, {
    tags: [
      "social-form:duo",
      "social-role:guest",
      "social-occasion:dinner",
      "social:book-club",
      "mood:quiet",
    ],
  }),
  entry("2026-10-05", 19, {
    socialForm: "small group",
    socialRole: "host",
    socialOccasion: "celebration",
    socialInitiation: "planned together",
    socialDuration: "a few hours",
    socialCircle: "Book Club",
    socialMarker: "birthday cake",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-10-06", 12, {
    tags: [
      "social-form:small-group",
      "social-occasion:class",
      "social-circle:book-club",
      "social-initiation:routine",
    ],
  }),
  entry("2026-11-20", 9, {
    socialForm: "one-to-one",
    socialRole: "helper",
    socialOccasion: "errand",
    socialInitiation: "they invited",
    socialCircle: "porch crew",
  }),
  entry("2026-11-21", 22, {
    socialForm: "alone",
    socialOccasion: "everyday",
    socialDuration: "brief",
  }),
  entry("2026-12-01", 20, {
    socialForm: "large-group",
    socialRole: "watching",
    socialOccasion: "performance",
    socialCircle: "porch-crew",
    socialMarker: "back row",
  }),
  entry("2026-12-02", 8, { social: true, socialMarker: "quiet table" }),
  entry("2026-12-03", 12, {
    title: "Dinner with everyone",
    bodyText: "The whole crowd came over and we talked all night together.",
  }),
  entry("2026-12-04", 12, {
    private: true,
    tags: ["social-form:crowd", "social:secret-circle"],
    bodyText: "hidden words",
  }),
];

describe("writer labels and vocabularies", () => {
  it("normalizes labels lightly and rejects unusable ones", () => {
    expect(normalizeSocialLabel("  Book Club ")).toBe("book-club");
    expect(normalizeSocialLabel("#porch_crew")).toBe("porch-crew");
    expect(normalizeSocialLabel("")).toBeNull();
    expect(normalizeSocialLabel("!!!")).toBeNull();
    expect(normalizeSocialLabel(42)).toBeNull();
    expect(normalizeSocialLabel("x".repeat(61))).toBeNull();
    expect(displaySocialLabel("book-club")).toBe("Book club");
    expect(displaySocialLabel("")).toBe("");
  });

  it("folds obvious form spellings, solo included", () => {
    expect(normalizeSocialForm("alone")).toBe("solo");
    expect(normalizeSocialForm("duo")).toBe("one-to-one");
    expect(normalizeSocialForm("Small Group")).toBe("small-group");
    expect(normalizeSocialForm("spectators")).toBe("audience");
    expect(normalizeSocialForm("group")).toBeNull(); // not guessed at
    expect(SOCIAL_FORMS).toContain("solo");
  });

  it("folds role, occasion, initiation, and duration aliases", () => {
    expect(normalizeSocialRole("hosting")).toBe("host");
    expect(normalizeSocialRole("watching")).toBe("observer");
    expect(normalizeSocialRole("first time")).toBe("newcomer");
    expect(normalizeSocialOccasion("dinner")).toBe("meal");
    expect(normalizeSocialOccasion("board game")).toBe("game");
    expect(normalizeSocialInitiation("ran into")).toBe("bumped-into");
    expect(normalizeSocialInitiation("I invited")).toBe("i-reached-out");
    expect(normalizeSocialDuration("all day")).toBe("most-of-the-day");
    expect(normalizeSocialDuration("evening")).toBeNull(); // kept custom
    expect(SOCIAL_ROLES.length).toBe(7);
    expect(SOCIAL_OCCASIONS.length).toBe(10);
    expect(SOCIAL_INITIATIONS.length).toBe(5);
    expect(SOCIAL_DURATIONS.length).toBe(5);
  });

  it("builds canonical and custom tags, null for unusable words", () => {
    expect(socialTagFor()).toBe("social");
    expect(socialTagFor("Book Club")).toBe("social:book-club");
    expect(socialTagFor("!!!")).toBeNull();
    expect(socialFormTagFor("duo")).toBe("social-form:one-to-one");
    expect(socialFormTagFor("porch sitting")).toBe("social-form:porch-sitting");
    expect(socialRoleTagFor("host")).toBe("social-role:host");
    expect(socialOccasionTagFor("dinner")).toBe("social-occasion:meal");
    expect(socialInitiationTagFor("chance")).toBe("social-initiation:bumped-into");
    expect(socialDurationTagFor("quick")).toBe("social-duration:brief");
    expect(socialCircleTagFor("Porch Crew")).toBe("social-circle:porch-crew");
    expect(socialMarkerTagFor("back row")).toBe("social-marker:back-row");
    expect(socialMarkerTagFor("")).toBeNull();
  });

  it("maps hours to bands and weekdays to date keys", () => {
    expect(socialHourBandForHour(0)).toBe("overnight");
    expect(socialHourBandForHour(7)).toBe("early-morning");
    expect(socialHourBandForHour(12)).toBe("midday");
    expect(socialHourBandForHour(23)).toBe("late-evening");
    expect(socialHourBandForHour(24)).toBe("overnight");
    expect(socialHourBandForHour(Number.NaN)).toBe("overnight");
    expect(socialLocalHour(at("2026-12-01", 18), TZ)).toBe(18);
    expect(socialWeekdayOf("2026-12-06")).toBe(0); // a Sunday
    expect(socialWeekdayOf("2026-12-07")).toBe(1);
  });
});

describe("extractSocialMarks", () => {
  it("reads fields, folding aliases and keeping the source", () => {
    const marks = extractSocialMarks(
      entry("2026-09-01", 12, {
        socialForm: "duo",
        socialRole: "guest",
        socialCircle: "Book Club",
        socialMarkers: ["quiet table", "Quiet Table"],
      }),
    );
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field");
    expect(marks.form).toBe("one-to-one");
    expect(marks.circles).toEqual(["book-club"]);
    expect(marks.markers).toEqual(["quiet-table"]);
    expect(marks.withheldPrivate).toBe(false);
  });

  it("reads tags, including social:<circle> and the bare mark", () => {
    const marks = extractSocialMarks(
      entry("2026-09-01", 12, {
        tags: ["#social:porch-crew", "social-form=crowd", "ordinary-tag"],
      }),
    );
    expect(marks.source).toBe("tag");
    expect(marks.form).toBe("crowd");
    expect(marks.circles).toEqual(["porch-crew"]);
    expect(extractSocialMarks(entry("2026-09-01", 12, { tags: ["social"] })).isMarked).toBe(true);
    expect(extractSocialMarks(entry("2026-09-01", 12, { social: true })).isMarked).toBe(true);
  });

  it("never scans title or body text for company", () => {
    const unmarked = entry("2026-09-01", 12, {
      title: "Party with the whole crowd",
      bodyText: "Everyone came, we hosted dinner for twelve friends together.",
    });
    expect(extractSocialMarks(unmarked).isMarked).toBe(false);
    expect(isSocialMarkedEntry(unmarked)).toBe(false);
  });

  it("lets an explicit social:false override every other mark", () => {
    const marks = extractSocialMarks(
      entry("2026-09-01", 12, {
        social: false,
        socialForm: "crowd",
        tags: ["social:book-club"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.circles).toEqual([]);
  });

  it("withholds private and locked entries entirely", () => {
    for (const extra of [{ private: true }, { locked: true }, { private: true, locked: false }]) {
      const marks = extractSocialMarks(
        entry("2026-09-01", 12, { ...extra, tags: ["social-form:crowd"] }),
      );
      expect(marks.withheldPrivate).toBe(true);
      expect(marks.isMarked).toBe(false);
      expect(marks.form).toBeNull();
    }
  });

  it("keeps custom dimension words as written, first one wins", () => {
    const marks = extractSocialMarks(
      entry("2026-09-01", 12, {
        socialForm: "porch sitting",
        tags: ["social-form:crowd", "social-duration:evening"],
      }),
    );
    expect(marks.form).toBeNull();
    expect(marks.customForm).toBe("porch-sitting");
    expect(marks.extraForms).toEqual(["crowd"]);
    expect(marks.customDuration).toBe("evening");
    expect(marks.source).toBe("field-and-tag");
  });

  it("reports invalid marks and counts truncated ones", () => {
    const marks = extractSocialMarks(
      entry("2026-09-01", 12, {
        socialForm: "!!!",
        socialCircles: Array.from({ length: 10 }, (_, i) => `circle-${i}`),
      }),
    );
    expect(marks.invalidMarks).toContain("social-form");
    expect(marks.circles).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(2);
    expect(marks.isMarked).toBe(true);
  });

  it("does not merge similar circle labels on suspicion", () => {
    const marks = extractSocialMarks(
      entry("2026-09-01", 12, { socialCircles: ["book-club", "book-group"] }),
    );
    expect(marks.circles).toEqual(["book-club", "book-group"]);
  });
});

describe("profiles and text shape", () => {
  it("profiles structure only, with declared values resolved", () => {
    const profile = profileSocialEntry(
      entry("2026-12-01", 18, {
        socialForm: "duo",
        socialOccasion: "dinner",
        bodyText: "- one\n- two\n\nA line?",
      }),
      { timeZone: TZ },
    );
    expect(profile?.dateKey).toBe("2026-12-01");
    expect(profile?.hour).toBe(18);
    expect(profile?.hourBand).toBe("evening");
    expect(profile?.formValue).toBe("one-to-one");
    expect(profile?.occasionValue).toBe("meal");
    expect(profile?.text.listLines).toBe(2);
    expect(profile?.text.questionLines).toBe(1);
  });

  it("returns null for private or dateless entries", () => {
    expect(profileSocialEntry(entry("2026-09-01", 12, { private: true }))).toBeNull();
    const bad = entry("2026-09-01", 12);
    bad.createdAt = Number.NaN;
    expect(profileSocialEntry(bad)).toBeNull();
  });

  it("classifies text shapes by counts alone", () => {
    expect(profileSocialText("").shape).toBe("empty");
    expect(profileSocialText("one line").shape).toBe("single-line");
    expect(profileSocialText("- a\n- b").shape).toBe("list");
    expect(profileSocialText("para one\n\npara two").shape).toBe("paragraphs");
    expect(profileSocialText("intro\n\n- a\n- b").shape).toBe("mixed");
    expect(profileSocialText("word ".repeat(600)).lengthBand).toBe("long");
  });

  it("filters readable entries by circle, private never included", () => {
    const found = filterSocialEntries(mainFixture(), "Book Club", { timeZone: TZ });
    expect(found.map((p) => p.dateKey)).toEqual([
      "2026-09-03",
      "2026-10-05",
      "2026-10-06",
    ]);
    expect(filterSocialEntries(mainFixture(), "secret-circle")).toEqual([]);
    expect(filterSocialEntries(mainFixture(), "!!!")).toEqual([]);
  });

  it("picks a deterministic prompt per day, null for bad keys", () => {
    const prompt = socialPromptForDate("2026-12-10");
    expect(prompt).not.toBeNull();
    expect(socialPromptForDate("2026-12-10")).toEqual(prompt);
    expect(SOCIAL_PROMPTS).toContainEqual(prompt);
    expect(socialPromptForDate("2026-13-40")).toBeNull();
    expect(socialPromptForDate("nope")).toBeNull();
  });
});

describe("socialDepth aggregate", () => {
  it("counts marked, unmarked, and private-by-existence plainly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalEntries).toBe(10);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.readableEntries).toBe(9);
    expect(depth.analyzedEntries).toBe(9);
    expect(depth.markedEntries).toBe(8);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.markedShare).toBeCloseTo(8 / 9, 4);
    expect(depth.label).toContain("1 private entry excluded unread");
    expect(depth.disclaimer).toBe(SOCIAL_DEPTH_DISCLAIMER);
  });

  it("keeps private marks and words out of every trace", () => {
    const depth = depthOf(mainFixture());
    expect(depth.circles.map((c) => c.label)).not.toContain("secret-circle");
    expect(depth.forms.map((f) => f.value)).not.toContain("crowd");
    expect(JSON.stringify(depth)).not.toContain("hidden words");
    expect(JSON.stringify(depth)).not.toContain("secret-circle");
  });

  it("traces each declared dimension with sample sizes", () => {
    const depth = depthOf(mainFixture());
    const solo = depth.forms.find((f) => f.value === "solo");
    expect(solo?.entries).toBe(2);
    expect(solo?.label).toBe("Solo");
    expect(solo?.isCustom).toBe(false);
    expect(depth.forms.find((f) => f.value === "small-group")?.entries).toBe(2);
    expect(depth.occasions.find((o) => o.value === "everyday")?.entries).toBe(2);
    expect(depth.roles.find((r) => r.value === "observer")?.entries).toBe(1);
    expect(depth.initiations.find((i) => i.value === "routine")?.entries).toBe(1);
    expect(depth.durations.find((d) => d.value === "brief")?.entries).toBe(1);
    const coverage = Object.fromEntries(
      depth.dimensionCoverage.map((c) => [c.dimension, c.entries]),
    );
    expect(coverage).toEqual({
      form: 7,
      role: 4,
      occasion: 7,
      initiation: 3,
      duration: 3,
    });
  });

  it("traces circles with returns after a quiet stretch", () => {
    const depth = depthOf(mainFixture());
    const bookClub = depth.circles.find((c) => c.label === "book-club");
    expect(bookClub?.entries).toBe(3);
    expect(bookClub?.days).toBe(3);
    expect(bookClub?.firstDay).toBe("2026-09-03");
    expect(bookClub?.lastDay).toBe("2026-10-06");
    expect(bookClub?.returns).toBe(1); // Sep 3 -> Oct 5 is 32 quiet days
    expect(bookClub?.longestQuietDays).toBe(32);
    expect(depth.returnAfterQuietDays).toBe(SOCIAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS);
    expect(depth.returns[0]).toMatchObject({
      circle: "book-club",
      returnedOn: "2026-10-05",
      previousDay: "2026-09-03",
      quietDays: 32,
    });
    expect(depth.distinctCircles).toBe(2);
  });

  it("counts form-by-occasion pairings declared together", () => {
    const depth = depthOf(mainFixture());
    expect(depth.formOccasionPairs).toContainEqual({
      first: "solo",
      second: "everyday",
      entries: 2,
    });
    expect(depth.formOccasionPairs).toContainEqual({
      first: "one-to-one",
      second: "meal",
      entries: 1,
    });
  });

  it("describes the declared-form sequence as an order of marks", () => {
    const depth = depthOf(mainFixture());
    const sequence = depth.formSequence;
    expect(sequence.sequenceEntries).toBe(7);
    expect(sequence.steps).toBe(6);
    expect(sequence.stays).toBe(1); // small-group twice in a row
    expect(sequence.turns).toBe(5);
    expect(sequence.distinctForms).toBe(4);
    expect(sequence.longestRun).toMatchObject({ form: "small-group", entries: 2 });
    expect(sequence.currentRun).toMatchObject({ form: "large-group", entries: 1 });
    expect(sequence.turnsTaken).toContainEqual(
      expect.objectContaining({ from: "solo", to: "one-to-one", steps: 1 }),
    );
  });

  it("breaks marked entries down by month, year, weekday, and hour", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months.map((m) => m.monthKey)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(depth.months[0].newCircles).toEqual(["book-club"]);
    expect(depth.months[2].newCircles).toEqual(["porch-crew"]);
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0].markedEntries).toBe(8);
    expect(depth.weekdays.reduce((sum, d) => sum + d.markedEntries, 0)).toBe(8);
    expect(depth.hourBands.reduce((sum, b) => sum + b.markedEntries, 0)).toBe(8);
    expect(depth.markedDays).toBe(8);
    expect(depth.markedSpanDays).toBe(93); // Sep 1 .. Dec 2 inclusive
  });

  it("compares the recent window with the one before it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.windowDays).toBe(SOCIAL_DEPTH_DEFAULT_WINDOW_DAYS);
    expect(depth.recentWindow.endDay).toBe(TODAY);
    expect(depth.recentWindow.markedEntries).toBe(4); // Nov 20, 21, Dec 1, 2
    expect(depth.priorWindow.markedEntries).toBe(0); // Oct 12 .. Nov 10
    expect(depth.recentWindow.topForms[0].entries).toBeGreaterThan(0);
  });

  it("counts mood, energy, and method tags as co-occurrence only", () => {
    const depth = depthOf(mainFixture());
    expect(depth.moodCoTags.find((m) => m.label === "quiet")?.entries).toBe(2);
    expect(depth.energyRatings).toEqual({ entries: 2, mean: 3, median: 3 });
    expect(depth.methods.find((m) => m.label === "freewrite")?.entries).toBe(1);
    expect(depth.markers.find((m) => m.label === "quiet-table")?.entries).toBe(1);
  });

  it("excludes and states future-dated and dateless entries", () => {
    const bad = entry("2026-09-01", 12, { socialForm: "solo" });
    bad.createdAt = Number.POSITIVE_INFINITY;
    const depth = depthOf([
      entry("2026-09-01", 12, { socialForm: "solo" }),
      entry("2027-01-05", 12, { socialForm: "crowd" }),
      bad,
    ]);
    expect(depth.futureEntries).toBe(1);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.markedEntries).toBe(1);
    expect(depth.forms.map((f) => f.value)).toEqual(["solo"]);
    expect(depth.label).toContain("future-dated");
    expect(depth.label).toContain("unusable date");
  });

  it("handles an empty range and a range with no marks", () => {
    const empty = depthOf([]);
    expect(empty.markedEntries).toBe(0);
    expect(empty.firstMarkedDay).toBeNull();
    expect(empty.observations[0]).toContain("No readable entries");
    const unmarked = depthOf([entry("2026-09-01", 12)]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.observations[0]).toContain("say nothing either way");
    expect(unmarked.formSequence.sequenceEntries).toBe(0);
    expect(unmarked.formSequence.longestRun).toBeNull();
  });

  it("gates observations on sample size", () => {
    const few = depthOf([
      entry("2026-09-01", 12, { socialForm: "solo" }),
      entry("2026-09-02", 12, { socialForm: "solo" }),
    ]);
    expect(few.observations.join(" ")).not.toContain("Declared forms");
    const many = depthOf(mainFixture());
    expect(many.observations.join(" ")).toContain("Declared forms");
    expect(many.observations.join(" ")).toContain("solo included");
  });

  it("caps shown profiles and labels while totals cover everything", () => {
    const depth = depthOf(mainFixture(), { maxProfiles: 3, maxLabels: 1 });
    expect(depth.profiles).toHaveLength(3);
    expect(depth.profilesOmitted).toBe(5);
    expect(depth.profiles[2].dateKey).toBe("2026-12-02"); // most recent kept
    expect(depth.circles).toHaveLength(1);
    expect(depth.circlesOmitted).toBe(1);
    expect(depth.distinctCircles).toBe(2);
    expect(depth.markedEntries).toBe(8);
  });

  it("honors custom return and window settings", () => {
    const depth = depthOf(mainFixture(), {
      returnAfterQuietDays: 40,
      windowDays: 7,
    });
    expect(depth.returnCount).toBe(0);
    expect(depth.windowDays).toBe(7);
    expect(depth.recentWindow.startDay).toBe("2026-12-04");
  });

  it("counts invalid, truncated, and extra marks in the aggregate", () => {
    const depth = depthOf([
      entry("2026-09-01", 12, {
        socialForm: "solo",
        tags: ["social-form:crowd", "social-role:!!!"],
        socialCircles: Array.from({ length: 9 }, (_, i) => `circle-${i}`),
      }),
    ]);
    expect(depth.extraMarks).toBe(1);
    expect(depth.truncatedMarks).toBe(1);
    expect(depth.invalidMarks).toContainEqual({ mark: "social-role", count: 1 });
  });

  it("keeps custom values visible in traces, marked as custom", () => {
    const depth = depthOf([
      entry("2026-09-01", 12, { socialForm: "porch sitting" }),
    ]);
    expect(depth.forms[0]).toMatchObject({
      value: "porch-sitting",
      label: "Porch sitting",
      isCustom: true,
      entries: 1,
    });
    expect(depth.formSequence.distinctForms).toBe(1);
  });
});

describe("chart, text, and copy guardrails", () => {
  it("builds chart points from months, forms, and circles", () => {
    const chart = socialDepthChart(depthOf(mainFixture()));
    expect(chart.points).toHaveLength(4);
    expect(chart.points[0].x).toBe(0);
    expect(chart.points[3].x).toBe(1);
    expect(chart.forms.map((f) => f.label)).toContain("Solo");
    expect(chart.circles[0]).toEqual({ label: "book-club", entries: 3 });
  });

  it("renders plain text with the disclaimer and no body text", () => {
    const text = socialDepthText(depthOf(mainFixture()));
    expect(text).toContain(SOCIAL_DEPTH_DISCLAIMER);
    expect(text).toContain("Declared forms");
    expect(text).toContain("book-club");
    expect(text).not.toContain("window light");
    expect(text).not.toContain("hidden words");
    expect(socialDepthText(depthOf([]))).toContain(
      "No writer-marked social entries",
    );
  });

  it("carries no ranking, personality, or wellbeing language", () => {
    const depth = depthOf(mainFixture());
    const everything = `${JSON.stringify(depth)}\n${socialDepthText(depth)}`.toLowerCase();
    for (const forbidden of [
      "score",
      "grade",
      "lonely",
      "loneliness",
      "popular",
      "extrovert",
      "introvert",
      "social health",
      "healthier",
      "better than",
      "streak",
      "should socialize",
      "at risk",
    ]) {
      expect(everything).not.toContain(forbidden);
    }
  });

  it("is deterministic for the same input", () => {
    const fixture = mainFixture();
    expect(depthOf(fixture)).toEqual(depthOf(fixture));
  });
});
