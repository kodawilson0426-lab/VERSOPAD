/*
 * Home depth tests (homeDepth.ts).
 * Anchors: a home exists only when the writer marked it (fields or
 * namespaced tags) — titles and body text are never scanned, bare
 * ordinary tags are not marks, no address/coordinate/household/
 * tenure field is read, relation/company are declared words with
 * custom values kept as written and nothing inferred from the home
 * label, private entries count by existence only with exclusions
 * stated, mark order describes marks rather than moves, quiet
 * stretches subtract nothing and returns are counted as returns,
 * and there is no score, ranking, schedule pressure, or efficacy
 * claim anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  HOME_COMPANIES,
  HOME_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  HOME_DEPTH_DEFAULT_WINDOW_DAYS,
  HOME_DEPTH_DISCLAIMER,
  HOME_PROMPTS,
  HOME_RELATIONS,
  displayHomeLabel,
  extractHomeMarks,
  filterHomeEntries,
  homeActivityTagFor,
  homeChangeTagFor,
  homeCompanyTagFor,
  homeCompanionTagFor,
  homeDepth,
  homeDepthChart,
  homeDepthText,
  homeDescriptorTagFor,
  homeHourBandForHour,
  homeLocalHour,
  homeMarkerTagFor,
  homePromptForDate,
  homeRelationTagFor,
  homeSpaceTagFor,
  homeTagFor,
  homeWeekdayOf,
  isHomeMarkedEntry,
  normalizeHomeCompany,
  normalizeHomeLabel,
  normalizeHomeRelation,
  profileHomeEntry,
  profileHomeText,
  type HomeEntry,
} from "../src/journal/homeDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
/** Epoch ms for a local EST wall-clock time. */
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<HomeEntry> = {},
): HomeEntry => ({
  id: `home-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: HomeEntry[], options = {}) =>
  homeDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Ten marked readable entries (nine naming a home), one unmarked
 * readable entry full of home words, and one private entry carrying
 * home tags. Primary sequence: north, north, grandmas, grandmas,
 * blue-door, north, north, blue-door, someday.
 */
const mainFixture = (): HomeEntry[] => [
  entry("2026-09-01", 7, {
    home: "north house",
    homeRelation: "current",
    homeCompany: "alone",
    homeSpace: "kitchen",
    homeActivity: "cooking",
    homeDescriptor: "quiet",
    homeMarker: "kettle singing",
    mood: "quiet",
    energy: 2,
    methodId: "freewrite",
    bodyText: "- kettle\n- window light",
  }),
  entry("2026-09-03", 7, {
    tags: [
      "home:north-house",
      "home-relation:current",
      "home-space:kitchen",
      "mood:quiet",
    ],
  }),
  entry("2026-10-05", 9, {
    home: ["grandmas", "porch house"],
    homeRelation: "visiting",
    homeCompany: "with others",
    homeSpace: "porch",
    homeActivity: "sitting",
    homeDescriptor: "breezy",
    homeCompanion: "Sam",
    homeMarker: "cold air",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-10-06", 12, {
    tags: [
      "home:grandmas",
      "home-relation:visit",
      "home-company:solo",
      "home-room:porch",
    ],
  }),
  entry("2026-11-02", 18, {
    home: "blue door flat",
    homeRelation: "remembered",
    homeCompany: "among people",
    homeSpace: "window seat",
    homeActivity: "reading",
    homeDescriptor: "lamplit",
    mood: "hopeful",
    energy: "wired",
  }),
  entry("2026-11-15", 12, { tags: ["home-space:kitchen"] }),
  entry("2026-11-20", 7, {
    home: "north-house",
    homeRelation: "current",
    homeCompany: "alone",
    homeSpace: "kitchen",
    homeActivity: "cooking",
    homeDescriptor: "quiet",
    homeChange: "rearranged",
    mood: "quiet",
  }),
  entry("2026-12-01", 7, {
    tags: [
      "home:north-house",
      "home-relation:current",
      "home-company:alone",
      "home-space:desk",
      "home-activity:writing",
      "mood:quiet",
    ],
  }),
  entry("2026-12-03", 12, {
    home: ["blue-door-flat", "north-house"],
    homeRelation: "imagined",
  }),
  entry("2026-12-10", 22, {
    home: "someday house",
    homeRelation: "hoped-for",
    homeSpace: "garden room",
    homeActivity: "planning",
    homeDescriptor: "sunlit",
    homeMarker: "seed packets",
    homeChange: "painted",
    energy: 5,
    methodId: "freewrite",
    bodyText: "the house and the kitchen in the story, heat on the page",
  }),
  entry("2026-12-10", 9, {
    title: "north house kitchen",
    bodyText: "home office park river library, no marks declared",
  }),
  entry("2026-12-02", 7, {
    private: true,
    tags: ["home:secret-home", "home-marker:secret-marker", "mood:secret"],
  }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|works|effective|heals|improves|boosts|score|ranked|best home|worst home|favorite home|tidy|messy|unsafe/i;

// ---------------------------------------------------------------------------
// labels + vocabularies
// ---------------------------------------------------------------------------

describe("home labels and vocabularies", () => {
  it("normalizes labels lightly and keeps the writer's words", () => {
    expect(normalizeHomeLabel(" North House ")).toBe("north-house");
    expect(normalizeHomeLabel("@mom's_house")).toBe("moms-house");
    expect(normalizeHomeLabel("#the  blue   door")).toBe("the-blue-door");
    expect(normalizeHomeLabel("Café Corner")).toBe("café-corner");
    expect(normalizeHomeLabel("")).toBeNull();
    expect(normalizeHomeLabel("!!!")).toBeNull();
    expect(normalizeHomeLabel("x".repeat(61))).toBeNull();
    expect(normalizeHomeLabel(42)).toBeNull();
    expect(normalizeHomeLabel(undefined)).toBeNull();
    // Near-miss labels are never merged on suspicion.
    expect(normalizeHomeLabel("moms house")).not.toBe(
      normalizeHomeLabel("mother house"),
    );
  });

  it("displays a label without pretending to recover the original", () => {
    expect(displayHomeLabel("north-house")).toBe("North house");
    expect(displayHomeLabel("the-blue-door")).toBe("The blue door");
    expect(displayHomeLabel("!!!")).toBe("");
  });

  it("folds relation aliases and leaves unknown relations custom", () => {
    expect(normalizeHomeRelation("past")).toBe("former");
    expect(normalizeHomeRelation("visit")).toBe("visiting");
    expect(normalizeHomeRelation("memory")).toBe("remembered");
    expect(normalizeHomeRelation("someday")).toBe("hoped-for");
    expect(normalizeHomeRelation("childhood")).toBeNull();
    expect(normalizeHomeRelation("borrowed")).toBeNull();
    expect(HOME_RELATIONS).toEqual([
      "current",
      "former",
      "visiting",
      "remembered",
      "imagined",
      "hoped-for",
    ]);
  });

  it("folds company aliases and leaves unknown company custom", () => {
    expect(normalizeHomeCompany("solo")).toBe("alone");
    expect(normalizeHomeCompany("together")).toBe("with-others");
    expect(normalizeHomeCompany("crowded")).toBe("among-people");
    expect(normalizeHomeCompany("with the cat")).toBeNull();
    expect(HOME_COMPANIES).toEqual(["alone", "with-others", "among-people"]);
  });

  it("builds tags the extractor reads back", () => {
    expect(homeTagFor()).toBe("home");
    expect(homeTagFor("North House")).toBe("home:north-house");
    expect(homeTagFor("!!!")).toBeNull();
    expect(homeRelationTagFor("past")).toBe("home-relation:former");
    expect(homeRelationTagFor("childhood")).toBe("home-relation:childhood");
    expect(homeCompanyTagFor("solo")).toBe("home-company:alone");
    expect(homeSpaceTagFor("window seat")).toBe("home-space:window-seat");
    expect(homeActivityTagFor("cooking")).toBe("home-activity:cooking");
    expect(homeDescriptorTagFor("lamplit")).toBe("home-descriptor:lamplit");
    expect(homeMarkerTagFor("rain on roof")).toBe("home-marker:rain-on-roof");
    expect(homeCompanionTagFor("Sam")).toBe("home-companion:sam");
    expect(homeChangeTagFor("painted")).toBe("home-change:painted");

    const marks = extractHomeMarks(
      entry("2026-12-01", 7, {
        tags: [
          homeTagFor("North House") as string,
          homeRelationTagFor("current") as string,
          homeCompanyTagFor("solo") as string,
          homeSpaceTagFor("kitchen") as string,
          homeActivityTagFor("cooking") as string,
          homeDescriptorTagFor("quiet") as string,
          homeMarkerTagFor("kettle") as string,
          homeCompanionTagFor("Sam") as string,
          homeChangeTagFor("painted") as string,
        ],
      }),
    );
    expect(marks.homes).toEqual(["north-house"]);
    expect(marks.relation).toBe("current");
    expect(marks.company).toBe("alone");
    expect(marks.spaces).toEqual(["kitchen"]);
    expect(marks.activities).toEqual(["cooking"]);
    expect(marks.descriptors).toEqual(["quiet"]);
    expect(marks.markers).toEqual(["kettle"]);
    expect(marks.companions).toEqual(["sam"]);
    expect(marks.changes).toEqual(["painted"]);
    expect(marks.source).toBe("tag");
  });
});

// ---------------------------------------------------------------------------
// mark extraction
// ---------------------------------------------------------------------------

describe("extractHomeMarks", () => {
  it("merges fields and tags, first home primary, duplicates folded", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, {
        home: ["North House", "grandmas"],
        tags: ["home:north-house", "home-name:porch-house", "home:grandmas"],
      }),
    );
    expect(marks.homes).toEqual(["north-house", "grandmas", "porch-house"]);
    expect(marks.primaryHome).toBe("north-house");
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field-and-tag");
  });

  it("accepts every field spelling for named homes and spaces", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, {
        declaredHome: "north-house",
        homeName: "grandmas",
        homeNames: ["porch-house"],
        homes: ["blue-door-flat"],
        homeRoom: "kitchen",
        homeRooms: ["porch"],
        homeSpaces: ["desk"],
      }),
    );
    expect(marks.homes).toEqual([
      "north-house",
      "grandmas",
      "porch-house",
      "blue-door-flat",
    ]);
    // Primary spelling (homeSpace/homeSpaces) reads before the
    // homeRoom/homeRooms alias spelling.
    expect(marks.spaces).toEqual(["desk", "kitchen", "porch"]);
    expect(marks.source).toBe("field");
  });

  it("keeps custom dimension words and reports extras, first wins", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, {
        home: "north-house",
        homeRelation: "childhood",
        homeCompany: "with the cat",
        tags: ["home-relation:current", "home-company:alone"],
      }),
    );
    expect(marks.relation).toBeNull();
    expect(marks.customRelation).toBe("childhood");
    expect(marks.extraRelations).toEqual(["current"]);
    expect(marks.customCompany).toBe("with-the-cat");
    expect(marks.extraCompanies).toEqual(["alone"]);
  });

  it("infers nothing from the home label itself", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, { home: "current kitchen alone house" }),
    );
    expect(marks.homes).toEqual(["current-kitchen-alone-house"]);
    expect(marks.relation).toBeNull();
    expect(marks.company).toBeNull();
    expect(marks.spaces).toEqual([]);
    expect(marks.activities).toEqual([]);
  });

  it("never scans title or body text for homes", () => {
    const e = entry("2026-12-01", 7, {
      title: "At the north house",
      bodyText: "home:north-house home-space:kitchen, moved back home",
    });
    expect(extractHomeMarks(e).isMarked).toBe(false);
    expect(isHomeMarkedEntry(e)).toBe(false);
  });

  it("treats bare ordinary tags as ordinary tags, not home marks", () => {
    const e = entry("2026-12-01", 7, {
      tags: ["house", "apartment", "family", "kitchen", "cozy", "homework"],
    });
    expect(extractHomeMarks(e).isMarked).toBe(false);
    expect(extractHomeMarks(e).source).toBe("none");
  });

  it("ignores addresses, coordinates, and household fields passed along", () => {
    const e = {
      ...entry("2026-12-01", 7, { home: "north-house" }),
      address: "123 Example Street",
      latitude: 40.123456,
      longitude: -73.654321,
      householdSize: 4,
      tenure: "rented",
    } as HomeEntry;
    expect(extractHomeMarks(e).homes).toEqual(["north-house"]);
    const serialized = JSON.stringify(depthOf([e]));
    expect(serialized).not.toContain("Example Street");
    expect(serialized).not.toContain("40.123456");
    expect(serialized).not.toContain("latitude");
    expect(serialized).not.toContain("householdSize");
    expect(serialized).not.toContain("rented");
  });

  it("bare marks count as marked without naming a home", () => {
    expect(extractHomeMarks(entry("2026-12-01", 7, { home: true })).isMarked).toBe(true);
    const tagged = extractHomeMarks(entry("2026-12-01", 7, { tags: ["home"] }));
    expect(tagged.isMarked).toBe(true);
    expect(tagged.homes).toEqual([]);
    expect(tagged.primaryHome).toBeNull();
    const spaceOnly = extractHomeMarks(
      entry("2026-12-01", 7, { tags: ["home-space:kitchen"] }),
    );
    expect(spaceOnly.isMarked).toBe(true);
    expect(spaceOnly.homes).toEqual([]);
  });

  it("explicit home:false overrides every other mark", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, {
        home: false,
        homeRelation: "current",
        tags: ["home:north-house", "home-marker:kettle"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.homes).toEqual([]);
    expect(marks.markers).toEqual([]);
  });

  it("private entries return empty marks, fields and tags unread", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, {
        private: true,
        home: "secret home",
        tags: ["home:secret-home"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.source).toBe("private");
    expect(marks.isMarked).toBe(false);
    expect(marks.homes).toEqual([]);
    const locked = extractHomeMarks(
      entry("2026-12-01", 7, { locked: true, home: "secret home" }),
    );
    expect(locked.withheldPrivate).toBe(true);
  });

  it("invalid marks are stated, and an invalid-only entry is unmarked", () => {
    const marks = extractHomeMarks(
      entry("2026-12-01", 7, { tags: ["home:!!!", "home-relation:", "home:"] }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.invalidMarks).toEqual(["home", "home-relation", "home"]);
    expect(marks.source).toBe("tag");
  });

  it("per-entry caps truncate loudly, never silently", () => {
    const many = Array.from({ length: 10 }, (_, i) => `home-${i}`);
    const marks = extractHomeMarks(entry("2026-12-01", 7, { home: many }));
    expect(marks.homes).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(2);
    const spaces = extractHomeMarks(
      entry("2026-12-01", 7, {
        homeSpaces: Array.from({ length: 10 }, (_, i) => `space-${i}`),
      }),
    );
    expect(spaces.spaces).toHaveLength(8);
    expect(spaces.truncatedMarks).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// text profile, entry profile, prompts
// ---------------------------------------------------------------------------

describe("home text and entry profiles", () => {
  it("profiles structure by counts only", () => {
    const list = profileHomeText("- kettle\n- window light");
    expect(list.shape).toBe("list");
    expect(list.words).toBe(5);
    expect(list.listLines).toBe(2);
    expect(list.lengthBand).toBe("note");
    expect(profileHomeText("").shape).toBe("empty");
    expect(profileHomeText("one line").shape).toBe("single-line");
    expect(profileHomeText("first para\n\nsecond para").shape).toBe("paragraphs");
    expect(profileHomeText("intro\n- item\nmore text").shape).toBe("mixed");
    const long = profileHomeText(Array.from({ length: 500 }, () => "word").join(" "));
    expect(long.lengthBand).toBe("long");
    expect(profileHomeText(undefined).words).toBe(0);
  });

  it("profiles clock facts in the stated time zone", () => {
    const profile = profileHomeEntry(
      entry("2026-12-01", 7, { home: "north house", mood: "quiet", energy: 2 }),
      { timeZone: TZ },
    );
    expect(profile?.dateKey).toBe("2026-12-01");
    expect(profile?.monthKey).toBe("2026-12");
    expect(profile?.year).toBe(2026);
    expect(profile?.weekday).toBe(2); // Tuesday, 2026-12-01
    expect(homeWeekdayOf("2026-09-01")).toBe(2);
    expect(profile?.hour).toBe(7);
    expect(profile?.hourBand).toBe("early-morning");
    expect(homeHourBandForHour(0)).toBe("overnight");
    expect(homeHourBandForHour(23)).toBe("late-evening");
    expect(homeHourBandForHour(25)).toBe("overnight");
    expect(homeLocalHour(at("2026-12-10", 22), TZ)).toBe(22);
    expect(profile?.moods).toEqual(["quiet"]);
    expect(profile?.energyRating).toBe(2);
  });

  it("returns null for private and bad-timestamp entries", () => {
    expect(
      profileHomeEntry(entry("2026-12-01", 7, { private: true, home: "north" })),
    ).toBeNull();
    const bad = { ...entry("2026-12-01", 7), createdAt: Number.NaN };
    expect(profileHomeEntry(bad)).toBeNull();
  });

  it("filterHomeEntries finds a home by any spelling, private excluded", () => {
    const found = filterHomeEntries(mainFixture(), "North House", { timeZone: TZ });
    expect(found.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-03",
      "2026-11-20",
      "2026-12-01",
      "2026-12-03",
    ]);
    expect(filterHomeEntries(mainFixture(), "secret-home", { timeZone: TZ })).toEqual([]);
    expect(filterHomeEntries(mainFixture(), "!!!")).toEqual([]);
  });

  it("prompts are deterministic per day and authored once each", () => {
    expect(homePromptForDate("2026-12-10")).toEqual(homePromptForDate("2026-12-10"));
    expect(homePromptForDate("not-a-date")).toBeNull();
    expect(homePromptForDate("2026-02-30")).toBeNull();
    expect(new Set(HOME_PROMPTS.map((p) => p.id)).size).toBe(HOME_PROMPTS.length);
    for (const prompt of HOME_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_COPY);
    }
  });
});

// ---------------------------------------------------------------------------
// aggregate: totals, traces, dimensions
// ---------------------------------------------------------------------------

describe("homeDepth totals and traces", () => {
  it("counts marked, named, unmarked, and private plainly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.today).toBe(TODAY);
    expect(depth.totalEntries).toBe(12);
    expect(depth.validEntries).toBe(12);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.readableEntries).toBe(11);
    expect(depth.futureEntries).toBe(0);
    expect(depth.markedEntries).toBe(10);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.namedEntries).toBe(9);
    expect(depth.unnamedMarkedEntries).toBe(1);
    expect(depth.markedShare).toBe(0.9091);
    expect(depth.distinctHomes).toBe(5);
    expect(depth.writingDays).toBe(10);
    expect(depth.markedDays).toBe(10);
    expect(depth.firstDay).toBe("2026-09-01");
    expect(depth.lastDay).toBe("2026-12-10");
    expect(depth.firstMarkedDay).toBe("2026-09-01");
    expect(depth.lastMarkedDay).toBe("2026-12-10");
    expect(depth.markedSpanDays).toBe(100);
    expect(depth.totalWords).toBe(49);
    expect(depth.markedWords).toBe(41);
    expect(depth.medianMarkedWords).toBe(3);
    expect(depth.label).toContain("10 of 11 readable entries carry a home mark");
    expect(depth.label).toContain("naming 5 homes across 9 entries");
    expect(depth.label).toContain("1 private entry is counted by existence only");
    expect(depth.disclaimer).toBe(HOME_DEPTH_DISCLAIMER);
  });

  it("never leaks the private entry's marks into any result", () => {
    const depth = depthOf(mainFixture());
    const serialized = JSON.stringify(depth) + homeDepthText(depth);
    expect(serialized).not.toContain("secret-home");
    expect(serialized).not.toContain("secret-marker");
    expect(serialized).not.toContain("secret");
  });

  it("traces the most-named home across days, words, and clock", () => {
    const depth = depthOf(mainFixture());
    expect(depth.homes.map((h) => h.label)).toEqual([
      "north-house",
      "grandmas",
      "blue-door-flat",
      "someday-house",
      "porch-house",
    ]);
    const north = depth.homes[0];
    expect(north.displayLabel).toBe("North house");
    expect(north.entries).toBe(5);
    expect(north.primaryEntries).toBe(4);
    expect(north.days).toBe(5);
    expect(north.words).toBe(17);
    expect(north.primaryWords).toBe(14);
    expect(north.medianWords).toBe(3);
    expect(north.shareOfMarked).toBe(0.5);
    expect(north.shareOfNamed).toBe(0.5556);
    expect(north.firstDay).toBe("2026-09-01");
    expect(north.lastDay).toBe("2026-12-03");
    expect(north.spanDays).toBe(93);
    expect(north.daysSinceLast).toBe(7);
    expect(north.activeMonths).toBe(3);
    expect(north.years).toEqual([2026]);
    expect(north.weekdayCounts).toEqual([0, 0, 2, 0, 2, 1, 0]);
    expect(north.relations).toEqual([
      { label: "current", entries: 4 },
      { label: "imagined", entries: 1 },
    ]);
    expect(north.companies).toEqual([{ label: "alone", entries: 3 }]);
    expect(north.spaces).toEqual([
      { label: "kitchen", entries: 3 },
      { label: "desk", entries: 1 },
    ]);
    expect(north.activities).toEqual([
      { label: "cooking", entries: 2 },
      { label: "writing", entries: 1 },
    ]);
    expect(north.descriptors).toEqual([{ label: "quiet", entries: 2 }]);
    expect(north.changes).toEqual([{ label: "rearranged", entries: 1 }]);
    expect(north.moods).toEqual([{ label: "quiet", entries: 4 }]);
    expect(north.returns).toBe(1);
    expect(north.longestQuietDays).toBe(78);
    const blue = depth.homes[2];
    expect(blue.entries).toBe(2);
    expect(blue.primaryEntries).toBe(2);
    expect(blue.spanDays).toBe(31);
    expect(blue.returns).toBe(1);
    expect(blue.longestQuietDays).toBe(31);
    const porch = depth.homes[4];
    expect(porch.entries).toBe(1);
    expect(porch.primaryEntries).toBe(0);
    expect(porch.longestQuietDays).toBeNull();
  });

  it("describes breadth without grading it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.breadth.distinctHomes).toBe(5);
    expect(depth.breadth.mentions).toBe(11);
    expect(depth.breadth.mentionsPerNamedEntry).toBe(1.22);
    expect(depth.breadth.topHome).toEqual({
      label: "north-house",
      entries: 5,
      shareOfMentions: 0.4545,
    });
    expect(depth.breadth.breadthEquivalentHomes).toBe(3.46);
    expect(depth.breadth.singleEntryHomes).toBe(2);
    expect(depth.breadth.multiDayHomes).toBe(3);
  });

  it("reports declared dimensions with zero rows visible", () => {
    const depth = depthOf(mainFixture());
    const relation = Object.fromEntries(depth.relations.map((r) => [r.value, r]));
    expect(depth.relations).toHaveLength(HOME_RELATIONS.length);
    expect(relation.current.entries).toBe(4);
    expect(relation.current.distinctHomes).toBe(1);
    expect(relation.current.share).toBe(0.4);
    expect(relation.current.label).toContain("as declared");
    expect(relation.visiting.entries).toBe(2);
    expect(relation.remembered.entries).toBe(1);
    expect(relation.imagined.entries).toBe(1);
    expect(relation["hoped-for"].entries).toBe(1);
    expect(relation.former.entries).toBe(0);
    expect(relation.former.firstDay).toBeNull();
    const company = Object.fromEntries(depth.companies.map((c) => [c.value, c]));
    expect(company.alone.entries).toBe(4);
    expect(company["with-others"].entries).toBe(1);
    expect(company["among-people"].entries).toBe(1);
  });

  it("keeps custom dimension values as their own rows", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        home: "north-house",
        homeRelation: "childhood",
        homeCompany: "with the cat",
      }),
      entry("2026-12-02", 7, { home: "north-house", homeRelation: "childhood" }),
    ]);
    const custom = depth.relations.find((r) => r.value === "childhood");
    expect(custom?.isCustom).toBe(true);
    expect(custom?.entries).toBe(2);
    expect(custom?.label).toBe("Childhood");
    // Canonical rows keep vocabulary order, customs follow.
    expect(depth.relations[0].value).toBe("current");
    expect(depth.relations[depth.relations.length - 1].value).toBe("childhood");
    expect(depth.companies.find((c) => c.value === "with-the-cat")?.isCustom).toBe(true);
  });

  it("cross-reads relation beside company only where both were declared", () => {
    const depth = depthOf(mainFixture());
    expect(depth.relationCompany.bothDeclaredEntries).toBe(6);
    expect(depth.relationCompany.relationOnlyEntries).toBe(3);
    expect(depth.relationCompany.companyOnlyEntries).toBe(0);
    expect(depth.relationCompany.neitherDeclaredEntries).toBe(1);
    expect(depth.relationCompany.matrix).toContainEqual({
      relation: "current",
      company: "alone",
      entries: 3,
      days: 3,
    });
    expect(depth.relationCompany.matrix).toContainEqual({
      relation: "visiting",
      company: "with-others",
      entries: 1,
      days: 1,
    });
    expect(depth.relationCompany.matrixOmitted).toBe(0);
  });

  it("counts spaces, activities, descriptors, and co-tags as declared", () => {
    const depth = depthOf(mainFixture());
    expect(depth.spaces[0]).toMatchObject({ label: "kitchen", entries: 4, days: 4 });
    expect(depth.spaces[1]).toMatchObject({ label: "porch", entries: 2 });
    expect(depth.activities[0]).toMatchObject({ label: "cooking", entries: 2 });
    expect(depth.descriptors[0]).toMatchObject({ label: "quiet", entries: 2 });
    expect(depth.markers.map((m) => m.label).sort()).toEqual([
      "cold-air",
      "kettle-singing",
      "seed-packets",
    ]);
    expect(depth.companions).toEqual([
      {
        label: "sam",
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
        share: 0.1,
      },
    ]);
    expect(depth.changes.map((c) => c.label).sort()).toEqual([
      "painted",
      "rearranged",
    ]);
    expect(depth.moodCoTags[0]).toMatchObject({ label: "quiet", entries: 4 });
    expect(depth.moodCoTags[1]).toMatchObject({ label: "hopeful", entries: 2 });
    expect(depth.energyLabels).toEqual([
      expect.objectContaining({ label: "wired", entries: 1 }),
    ]);
    expect(depth.energyRatings).toEqual({ entries: 3, mean: 3.67, median: 4 });
    expect(depth.methods).toEqual([
      expect.objectContaining({ label: "freewrite", entries: 2 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// sequence, pairs, returns, periods, windows
// ---------------------------------------------------------------------------

describe("homeDepth sequence and time", () => {
  it("follows the primary mark through entry order", () => {
    const depth = depthOf(mainFixture());
    const sequence = depth.sequence;
    expect(sequence.sequenceEntries).toBe(9);
    expect(sequence.steps).toBe(8);
    expect(sequence.stays).toBe(3);
    expect(sequence.changes).toBe(5);
    expect(sequence.sameDayChanges).toBe(0);
    expect(sequence.returnsAfterElsewhere).toBe(2);
    expect(sequence.distinctPrimaryHomes).toBe(4);
    expect(sequence.transitions).toHaveLength(5);
    expect(sequence.transitions).toContainEqual({
      from: "blue-door-flat",
      to: "north-house",
      steps: 1,
      sameDaySteps: 0,
      firstDay: "2026-11-20",
      lastDay: "2026-11-20",
    });
    expect(sequence.longestRun).toEqual({
      home: "north-house",
      entries: 2,
      firstDay: "2026-09-01",
      lastDay: "2026-09-03",
    });
    expect(sequence.currentRun).toEqual({
      home: "someday-house",
      entries: 1,
      firstDay: "2026-12-10",
      lastDay: "2026-12-10",
    });
  });

  it("counts homes named together as pairs", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sequence.coNamedEntries).toBe(2);
    expect(depth.sequence.pairs).toEqual([
      {
        homes: ["blue-door-flat", "north-house"],
        entries: 1,
        days: 1,
        firstDay: "2026-12-03",
        lastDay: "2026-12-03",
      },
      {
        homes: ["grandmas", "porch-house"],
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
      },
    ]);
  });

  it("counts same-day changes and runs in a small sequence", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, { home: "a-home" }),
      entry("2026-12-01", 12, { home: "b-home" }),
      entry("2026-12-01", 18, { home: "b-home" }),
      entry("2026-12-02", 7, { home: "a-home" }),
    ]);
    expect(depth.sequence.steps).toBe(3);
    expect(depth.sequence.stays).toBe(1);
    expect(depth.sequence.changes).toBe(2);
    expect(depth.sequence.sameDayChanges).toBe(1);
    expect(depth.sequence.returnsAfterElsewhere).toBe(1);
    expect(depth.sequence.transitions).toContainEqual(
      expect.objectContaining({ from: "a-home", to: "b-home", sameDaySteps: 1 }),
    );
    expect(depth.sequence.longestRun?.home).toBe("b-home");
    expect(depth.sequence.currentRun?.home).toBe("a-home");
  });

  it("counts returns after quiet stretches, threshold honored", () => {
    const depth = depthOf(mainFixture());
    expect(depth.returnAfterQuietDays).toBe(HOME_DEPTH_DEFAULT_RETURN_QUIET_DAYS);
    expect(depth.returnCount).toBe(2);
    expect(depth.returns).toEqual([
      {
        home: "blue-door-flat",
        returnedOn: "2026-12-03",
        previousDay: "2026-11-02",
        quietDays: 31,
      },
      {
        home: "north-house",
        returnedOn: "2026-11-20",
        previousDay: "2026-09-03",
        quietDays: 78,
      },
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 90 }).returnCount).toBe(0);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 31 }).returnCount).toBe(2);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).returnCount).toBe(0);
  });

  it("lays naming across months and years with first-named homes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months.map((m) => m.monthKey)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(depth.months[0]).toMatchObject({
      markedEntries: 2,
      namedEntries: 2,
      distinctHomes: 1,
      newHomes: ["north-house"],
    });
    expect(depth.months[1].newHomes).toEqual(["grandmas", "porch-house"]);
    expect(depth.months[2]).toMatchObject({
      markedEntries: 3,
      namedEntries: 2,
      newHomes: ["blue-door-flat"],
    });
    expect(depth.months[3].newHomes).toEqual(["someday-house"]);
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0]).toMatchObject({
      year: 2026,
      markedEntries: 10,
      namedEntries: 9,
      distinctHomes: 5,
    });
    expect(depth.years[0].newHomes).toEqual([
      "north-house",
      "grandmas",
      "porch-house",
      "blue-door-flat",
      "someday-house",
    ]);
  });

  it("compares the recent window with the window before it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.windowDays).toBe(HOME_DEPTH_DEFAULT_WINDOW_DAYS);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 5,
      namedEntries: 4,
      distinctHomes: 3,
      newHomes: ["someday-house"],
    });
    expect(depth.recentWindow.topHomes[0]).toEqual({
      label: "north-house",
      entries: 3,
    });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-10-12",
      endDay: "2026-11-10",
      markedEntries: 1,
      namedEntries: 1,
      distinctHomes: 1,
      newHomes: ["blue-door-flat"],
    });
    const week = depthOf(mainFixture(), { windowDays: 7 });
    expect(week.recentWindow.startDay).toBe("2026-12-04");
    expect(week.recentWindow.namedEntries).toBe(1);
    expect(week.priorWindow.startDay).toBe("2026-11-27");
    expect(week.priorWindow.namedEntries).toBe(2);
  });

  it("counts marked entries by weekday, hour band, shape, and length", () => {
    const depth = depthOf(mainFixture());
    const weekday = Object.fromEntries(depth.weekdays.map((w) => [w.label, w]));
    expect(weekday.Sunday.markedEntries).toBe(1);
    expect(weekday.Monday.markedEntries).toBe(2);
    expect(weekday.Tuesday.markedEntries).toBe(3);
    expect(weekday.Wednesday.markedEntries).toBe(0);
    expect(weekday.Thursday.markedEntries).toBe(3);
    expect(weekday.Friday.markedEntries).toBe(1);
    expect(weekday.Saturday.markedEntries).toBe(0);
    const band = Object.fromEntries(depth.hourBands.map((b) => [b.band, b]));
    // September/October fixture hours land an hour later in EDT.
    expect(band["early-morning"].markedEntries).toBe(2);
    expect(band.morning.markedEntries).toBe(3);
    expect(band.midday.markedEntries).toBe(3);
    expect(band.evening.markedEntries).toBe(1);
    expect(band["late-evening"].markedEntries).toBe(1);
    expect(band.overnight.markedEntries).toBe(0);
    const shape = Object.fromEntries(depth.shapes.map((s) => [s.shape, s]));
    expect(shape.list.entries).toBe(1);
    expect(shape["single-line"].entries).toBe(9);
    const length = Object.fromEntries(depth.lengthBands.map((l) => [l.id, l]));
    expect(length.note.entries).toBe(10);
    expect(length.long.entries).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// edges: caps, order, invalid, future, empty, copy
// ---------------------------------------------------------------------------

describe("homeDepth edges", () => {
  it("is order-independent", () => {
    const fixture = mainFixture();
    const shuffled = [...fixture].reverse();
    expect(depthOf(shuffled)).toEqual(depthOf(fixture));
  });

  it("caps homes, profiles, and labels with omissions stated", () => {
    const depth = depthOf(mainFixture(), { maxHomes: 2, maxProfiles: 3, maxLabels: 1 });
    expect(depth.homes.map((h) => h.label)).toEqual(["north-house", "grandmas"]);
    expect(depth.homesOmitted).toBe(3);
    expect(depth.profiles).toHaveLength(3);
    expect(depth.profilesOmitted).toBe(8);
    // Most recent profiles kept, still in timestamp order.
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-03",
      "2026-12-10",
      "2026-12-10",
    ]);
    expect(depth.markers).toHaveLength(1);
    expect(depth.markersOmitted).toBe(2);
    expect(depth.spaces).toHaveLength(1);
    expect(depth.spacesOmitted).toBe(4);
    expect(depthOf(mainFixture(), { maxProfiles: 0 }).profiles).toEqual([]);
  });

  it("counts invalid and future entries and states them", () => {
    const bad = { ...entry("2026-12-01", 7, { home: "north-house" }), createdAt: Number.NaN };
    const depth = depthOf([
      entry("2026-12-01", 7, { home: "north-house" }),
      entry("2027-01-15", 7, { home: "north-house" }),
      bad,
    ]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.futureEntries).toBe(1);
    expect(depth.readableEntries).toBe(2);
    expect(depth.namedEntries).toBe(2);
    // Future entries sit outside both windows.
    expect(depth.recentWindow.namedEntries).toBe(1);
    expect(depth.label).toContain("dated after today");
    expect(depth.label).toContain("unusable date");
    expect(depth.homes[0].daysSinceLast).toBeLessThan(0);
  });

  it("falls back on a bad today and a bad time zone instead of throwing", () => {
    const depth = homeDepth(mainFixture(), { today: "not-a-date", timeZone: TZ });
    expect(depth.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const zoned = homeDepth(mainFixture(), { today: TODAY, timeZone: "Not/AZone" });
    expect(zoned.readableEntries).toBe(11);
    expect(zoned.today).toBe(TODAY);
  });

  it("describes empty, private-only, and unmarked-only ranges plainly", () => {
    const empty = depthOf([]);
    expect(empty.readableEntries).toBe(0);
    expect(empty.markedEntries).toBe(0);
    expect(empty.homes).toEqual([]);
    expect(empty.breadth.topHome).toBeNull();
    expect(empty.breadth.breadthEquivalentHomes).toBeNull();
    expect(empty.sequence.steps).toBe(0);
    expect(empty.sequence.longestRun).toBeNull();
    expect(empty.observations).toEqual([]);
    expect(empty.label).toContain("No readable entries");

    const privateOnly = depthOf([
      entry("2026-12-01", 7, { private: true, home: "secret home" }),
    ]);
    expect(privateOnly.privateExcluded).toBe(1);
    expect(privateOnly.readableEntries).toBe(0);
    expect(privateOnly.label).toContain("counted by existence only");
    expect(JSON.stringify(privateOnly)).not.toContain("secret");

    const unmarked = depthOf([
      entry("2026-12-01", 7, { bodyText: "at the north house kitchen all day" }),
    ]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.label).toContain("none with a home mark yet");
    expect(unmarked.observations).toEqual([]);
  });

  it("gates observations until the sample can carry them", () => {
    const thin = depthOf([
      entry("2026-12-01", 7, { home: "north-house" }),
      entry("2026-12-02", 7, { home: "grandmas" }),
    ]);
    expect(thin.observations).toEqual([]);
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThanOrEqual(3);
    expect(depth.observations.join(" ")).toContain("most-named home");
    expect(depth.observations.join(" ")).toContain("Relation marks as declared");
    expect(depth.observations.join(" ")).toContain("Coming back counts here");
    const oneHome = depthOf(
      Array.from({ length: 6 }, (_, i) =>
        entry(`2026-12-0${i + 1}`, 7, { home: "north-house" }),
      ),
    );
    expect(oneHome.observations.join(" ")).toContain("name one home");
    expect(oneHome.breadth.breadthEquivalentHomes).toBe(1);
  });

  it("aggregates invalid, truncated, and extra marks", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        home: Array.from({ length: 10 }, (_, i) => `home-${i}`),
        homeRelation: "current",
        tags: ["home-relation:former", "home:!!!"],
      }),
    ]);
    expect(depth.truncatedMarks).toBe(2);
    expect(depth.extraMarks).toBe(1);
    expect(depth.invalidMarks).toEqual([{ mark: "home", count: 1 }]);
  });

  it("renders chart and text with the disclaimer, no banned copy", () => {
    const depth = depthOf(mainFixture());
    const chart = homeDepthChart(depth);
    expect(chart.maxEntries).toBe(5);
    expect(chart.bars[0]).toMatchObject({
      label: "north-house",
      entries: 5,
      days: 5,
      width: 1,
    });
    expect(chart.bars[1].width).toBe(0.4);
    expect(chart.label).toContain("9 named entries");
    expect(homeDepthChart(depthOf([])).bars).toEqual([]);

    const text = homeDepthText(depth);
    expect(text).toContain("North house (north-house): 5 entries on 5 days");
    expect(text).toContain(
      "Primary home mark in entry order: stayed on 3 of 8 steps",
    );
    expect(text).toContain(HOME_DEPTH_DISCLAIMER);
    expect(text).not.toMatch(BANNED_COPY);
    expect(JSON.stringify(depth)).not.toMatch(BANNED_COPY);
    expect(depth.label).not.toMatch(BANNED_COPY);
    for (const observation of depth.observations) {
      expect(observation).not.toMatch(BANNED_COPY);
    }
  });
});
