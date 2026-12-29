/*
 * Wave 24 lane 4 tests: place depth (placeDepth.ts).
 * Anchors: a place exists only when the writer marked it (fields or
 * namespaced tags) — titles and body text are never scanned, no
 * coordinates or addresses are read, kind/setting/company/relation
 * are declared words with custom values kept as written and nothing
 * inferred from the place name, private entries count by existence
 * and sit in no place with exclusions stated, movement describes
 * the order of marks rather than travel, quiet stretches subtract
 * nothing and returns are counted as returns, and there is no
 * score, ranking, schedule pressure, or efficacy claim anywhere in
 * the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  PLACE_COMPANIES,
  PLACE_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  PLACE_DEPTH_DEFAULT_WINDOW_DAYS,
  PLACE_DEPTH_DISCLAIMER,
  PLACE_KINDS,
  PLACE_PROMPTS,
  PLACE_RELATIONS,
  PLACE_SETTINGS,
  displayPlaceLabel,
  extractPlaceMarks,
  filterPlaceEntries,
  isPlaceMarkedEntry,
  normalizePlaceCompany,
  normalizePlaceKind,
  normalizePlaceLabel,
  normalizePlaceRelation,
  normalizePlaceSetting,
  placeCompanyTagFor,
  placeDepth,
  placeDepthChart,
  placeDepthText,
  placeHourBandForHour,
  placeKindTagFor,
  placeLocalHour,
  placeMarkerTagFor,
  placeCompanionTagFor,
  placePromptForDate,
  placeRelationTagFor,
  placeSettingTagFor,
  placeTagFor,
  placeWeekdayOf,
  profilePlaceEntry,
  profilePlaceText,
  type PlaceEntry,
} from "../src/journal/placeDepth";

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
  extra: Partial<PlaceEntry> = {},
): PlaceEntry => ({
  id: `place-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: PlaceEntry[], options = {}) =>
  placeDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Ten marked readable entries (nine naming a place), one unmarked
 * readable entry full of place words, and one private entry carrying
 * place tags. Primary sequence: kitchen, kitchen, riverside,
 * riverside, cafe, kitchen, kitchen, cafe, platform.
 */
const mainFixture = (): PlaceEntry[] => [
  entry("2026-09-01", 7, {
    place: "kitchen table",
    placeKind: "home",
    placeSetting: "indoor",
    placeCompany: "alone",
    placeRelation: "familiar",
    placeMarker: "kettle singing",
    mood: "quiet",
    energy: 2,
    methodId: "freewrite",
    bodyText: "- kettle\n- window light",
  }),
  entry("2026-09-03", 7, {
    tags: [
      "written-at:kitchen-table",
      "place-kind:home",
      "place-setting:indoor",
      "mood:quiet",
    ],
  }),
  entry("2026-10-05", 9, {
    place: ["riverside path", "old bridge"],
    placeKind: "nature",
    placeSetting: "outdoor",
    placeCompany: "with others",
    placeCompanion: "Sam",
    placeMarker: "cold air",
    mood: "hopeful",
    energy: 4,
  }),
  entry("2026-10-06", 12, {
    tags: ["place:riverside-path", "place-setting:outside", "place-company:solo"],
  }),
  entry("2026-11-02", 18, {
    place: "corner cafe",
    placeKind: "cafe",
    placeSetting: "indoor",
    placeCompany: "among people",
    placeRelation: "new",
    mood: "hopeful",
    energy: "wired",
  }),
  entry("2026-11-15", 12, { tags: ["place-setting:indoor"] }),
  entry("2026-11-20", 7, {
    place: "kitchen-table",
    placeKind: "home",
    placeCompany: "alone",
    placeRelation: "familiar",
    mood: "quiet",
  }),
  entry("2026-12-01", 7, {
    tags: [
      "written-at:kitchen-table",
      "place-kind:home",
      "place-company:alone",
      "place-relation:familiar",
      "mood:quiet",
    ],
  }),
  entry("2026-12-03", 12, { place: ["corner-cafe", "kitchen-table"] }),
  entry("2026-12-10", 22, {
    place: "the long platform",
    placeKind: "transit",
    placeSetting: "transit",
    placeRelation: "returning",
    placeMarker: "departure board",
    energy: 5,
    methodId: "freewrite",
    bodyText: "the beach and the cafe in the story, heat on the page",
  }),
  entry("2026-12-10", 9, {
    title: "kitchen table at the beach cafe",
    bodyText: "home office park river library, no marks declared",
  }),
  entry("2026-12-02", 7, {
    private: true,
    tags: ["written-at:secret-place", "place-marker:secret-marker", "mood:secret"],
  }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|works|effective|heals|improves|boosts|score|ranked|best place|worst place|favorite place/i;

// ---------------------------------------------------------------------------
// labels + vocabularies
// ---------------------------------------------------------------------------

describe("place labels and vocabularies", () => {
  it("normalizes labels lightly and keeps the writer's words", () => {
    expect(normalizePlaceLabel(" Kitchen Table ")).toBe("kitchen-table");
    expect(normalizePlaceLabel("@mom's_house")).toBe("moms-house");
    expect(normalizePlaceLabel("#the  long   platform")).toBe("the-long-platform");
    expect(normalizePlaceLabel("Café Corner")).toBe("café-corner");
    expect(normalizePlaceLabel("")).toBeNull();
    expect(normalizePlaceLabel("!!!")).toBeNull();
    expect(normalizePlaceLabel("x".repeat(61))).toBeNull();
    expect(normalizePlaceLabel(42)).toBeNull();
    expect(normalizePlaceLabel(undefined)).toBeNull();
    // Near-miss labels are never merged on suspicion.
    expect(normalizePlaceLabel("moms house")).not.toBe(
      normalizePlaceLabel("mother house"),
    );
  });

  it("displays a label without pretending to recover the original", () => {
    expect(displayPlaceLabel("kitchen-table")).toBe("Kitchen table");
    expect(displayPlaceLabel("the-long-platform")).toBe("The long platform");
    expect(displayPlaceLabel("!!!")).toBe("");
  });

  it("folds kind aliases and leaves unknown kinds custom", () => {
    expect(normalizePlaceKind("office")).toBe("work");
    expect(normalizePlaceKind("Coffee Shop")).toBe("cafe");
    expect(normalizePlaceKind("train")).toBe("transit");
    expect(normalizePlaceKind("clinic")).toBe("care");
    expect(normalizePlaceKind("treehouse")).toBeNull();
    expect(PLACE_KINDS).toContain("home");
    expect(new Set(PLACE_KINDS).size).toBe(PLACE_KINDS.length);
  });

  it("folds setting, company, and relation aliases", () => {
    expect(normalizePlaceSetting("outside")).toBe("outdoor");
    expect(normalizePlaceSetting("on the move")).toBe("transit");
    expect(normalizePlaceSetting("greenhouse")).toBeNull();
    expect(normalizePlaceCompany("solo")).toBe("alone");
    expect(normalizePlaceCompany("crowded")).toBe("among-people");
    expect(normalizePlaceCompany("with the cat")).toBeNull();
    expect(normalizePlaceRelation("first-time")).toBe("new");
    expect(normalizePlaceRelation("back")).toBe("returning");
    expect(normalizePlaceRelation("borrowed")).toBeNull();
    expect(PLACE_SETTINGS).toEqual(["indoor", "outdoor", "transit", "mixed"]);
    expect(PLACE_COMPANIES).toEqual(["alone", "with-others", "among-people"]);
    expect(PLACE_RELATIONS).toContain("familiar");
  });

  it("builds tags the extractor reads back", () => {
    expect(placeTagFor()).toBe("place");
    expect(placeTagFor("Kitchen Table")).toBe("written-at:kitchen-table");
    expect(placeTagFor("!!!")).toBeNull();
    expect(placeKindTagFor("office")).toBe("place-kind:work");
    expect(placeKindTagFor("treehouse")).toBe("place-kind:treehouse");
    expect(placeSettingTagFor("outside")).toBe("place-setting:outdoor");
    expect(placeCompanyTagFor("solo")).toBe("place-company:alone");
    expect(placeRelationTagFor("first time")).toBe("place-relation:new");
    expect(placeCompanionTagFor("Sam")).toBe("place-companion:sam");
    expect(placeMarkerTagFor("rain on roof")).toBe("place-marker:rain-on-roof");

    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, {
        tags: [
          placeTagFor("Kitchen Table") as string,
          placeKindTagFor("office") as string,
          placeSettingTagFor("inside") as string,
          placeCompanyTagFor("solo") as string,
          placeRelationTagFor("familiar") as string,
          placeCompanionTagFor("Sam") as string,
          placeMarkerTagFor("rain on roof") as string,
        ],
      }),
    );
    expect(marks.places).toEqual(["kitchen-table"]);
    expect(marks.kind).toBe("work");
    expect(marks.setting).toBe("indoor");
    expect(marks.company).toBe("alone");
    expect(marks.relation).toBe("familiar");
    expect(marks.companions).toEqual(["sam"]);
    expect(marks.markers).toEqual(["rain-on-roof"]);
    expect(marks.source).toBe("tag");
  });
});

// ---------------------------------------------------------------------------
// mark extraction
// ---------------------------------------------------------------------------

describe("extractPlaceMarks", () => {
  it("merges fields and tags, first place primary, duplicates folded", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, {
        place: ["Kitchen Table", "window seat"],
        tags: ["written-at:kitchen-table", "place:porch", "place-name:window-seat"],
      }),
    );
    expect(marks.places).toEqual(["kitchen-table", "window-seat", "porch"]);
    expect(marks.primaryPlace).toBe("kitchen-table");
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field-and-tag");
  });

  it("accepts every field spelling for named places", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, {
        declaredPlace: "porch",
        placeName: "desk",
        placeNames: ["nook"],
        places: ["steps"],
      }),
    );
    expect(marks.places).toEqual(["porch", "desk", "nook", "steps"]);
    expect(marks.source).toBe("field");
  });

  it("keeps custom dimension words and reports extras, first wins", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, {
        place: "treehouse",
        placeKind: "treehouse",
        placeSetting: "greenhouse",
        tags: ["place-kind:home", "place-setting:indoor", "place-company:with-the-cat"],
      }),
    );
    expect(marks.kind).toBeNull();
    expect(marks.customKind).toBe("treehouse");
    expect(marks.extraKinds).toEqual(["home"]);
    expect(marks.customSetting).toBe("greenhouse");
    expect(marks.extraSettings).toEqual(["indoor"]);
    expect(marks.customCompany).toBe("with-the-cat");
  });

  it("infers nothing from the place name itself", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, { place: "kitchen table at home indoors alone" }),
    );
    expect(marks.places).toEqual(["kitchen-table-at-home-indoors-alone"]);
    expect(marks.kind).toBeNull();
    expect(marks.setting).toBeNull();
    expect(marks.company).toBeNull();
    expect(marks.relation).toBeNull();
  });

  it("never scans title or body text for places", () => {
    const e = entry("2026-12-01", 7, {
      title: "At the beach cafe",
      bodyText: "written-at:kitchen-table place:porch, home office park",
    });
    expect(extractPlaceMarks(e).isMarked).toBe(false);
    expect(isPlaceMarkedEntry(e)).toBe(false);
  });

  it("ignores coordinates and addresses a caller passes along", () => {
    const e = {
      ...entry("2026-12-01", 7, { place: "porch" }),
      latitude: 40.123456,
      longitude: -73.654321,
      address: "123 Example Street",
    } as PlaceEntry;
    const marks = extractPlaceMarks(e);
    expect(marks.places).toEqual(["porch"]);
    const depth = depthOf([e]);
    const serialized = JSON.stringify(depth);
    expect(serialized).not.toContain("40.123456");
    expect(serialized).not.toContain("Example Street");
    expect(serialized).not.toContain("latitude");
  });

  it("bare marks count as marked without naming a place", () => {
    expect(extractPlaceMarks(entry("2026-12-01", 7, { place: true })).isMarked).toBe(true);
    const tagged = extractPlaceMarks(entry("2026-12-01", 7, { tags: ["place"] }));
    expect(tagged.isMarked).toBe(true);
    expect(tagged.places).toEqual([]);
    expect(tagged.primaryPlace).toBeNull();
  });

  it("explicit place:false overrides every other mark", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, {
        place: false,
        placeKind: "home",
        tags: ["written-at:porch", "place-marker:rain"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.places).toEqual([]);
    expect(marks.markers).toEqual([]);
  });

  it("private entries return empty marks, fields and tags unread", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, {
        private: true,
        place: "secret porch",
        tags: ["written-at:secret-place"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.source).toBe("private");
    expect(marks.isMarked).toBe(false);
    expect(marks.places).toEqual([]);
    const locked = extractPlaceMarks(
      entry("2026-12-01", 7, { locked: true, place: "secret porch" }),
    );
    expect(locked.withheldPrivate).toBe(true);
  });

  it("invalid marks are stated, and an invalid-only entry is unmarked", () => {
    const marks = extractPlaceMarks(
      entry("2026-12-01", 7, { tags: ["written-at:!!!", "place-kind:"] }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.invalidMarks).toEqual(["place", "place-kind"]);
    expect(marks.source).toBe("tag");
  });

  it("per-entry caps truncate loudly, never silently", () => {
    const many = Array.from({ length: 10 }, (_, i) => `place-${i}`);
    const marks = extractPlaceMarks(entry("2026-12-01", 7, { place: many }));
    expect(marks.places).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(2);
    const companions = extractPlaceMarks(
      entry("2026-12-01", 7, {
        placeCompanions: Array.from({ length: 14 }, (_, i) => `person-${i}`),
      }),
    );
    expect(companions.companions).toHaveLength(12);
    expect(companions.truncatedMarks).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// text profile, entry profile, prompts
// ---------------------------------------------------------------------------

describe("place text and entry profiles", () => {
  it("profiles structure by counts only", () => {
    const list = profilePlaceText("- kettle\n- window light");
    expect(list.shape).toBe("list");
    expect(list.words).toBe(5);
    expect(list.listLines).toBe(2);
    expect(list.lengthBand).toBe("note");
    expect(profilePlaceText("").shape).toBe("empty");
    expect(profilePlaceText("one line").shape).toBe("single-line");
    expect(profilePlaceText("first para\n\nsecond para").shape).toBe("paragraphs");
    expect(profilePlaceText("intro\n- item\nmore text").shape).toBe("mixed");
    const long = profilePlaceText(Array.from({ length: 500 }, () => "word").join(" "));
    expect(long.lengthBand).toBe("long");
    expect(profilePlaceText(undefined).words).toBe(0);
  });

  it("profiles clock facts in the stated time zone", () => {
    const profile = profilePlaceEntry(
      entry("2026-12-01", 7, { place: "kitchen table", mood: "quiet", energy: 2 }),
      { timeZone: TZ },
    );
    expect(profile?.dateKey).toBe("2026-12-01");
    expect(profile?.monthKey).toBe("2026-12");
    expect(profile?.year).toBe(2026);
    expect(profile?.weekday).toBe(2); // Tuesday, 2026-12-01
    expect(placeWeekdayOf("2026-09-01")).toBe(2);
    expect(profile?.hour).toBe(7);
    expect(profile?.hourBand).toBe("early-morning");
    expect(placeHourBandForHour(0)).toBe("overnight");
    expect(placeHourBandForHour(23)).toBe("late-evening");
    expect(placeHourBandForHour(25)).toBe("overnight");
    expect(placeLocalHour(at("2026-12-10", 22), TZ)).toBe(22);
    expect(profile?.moods).toEqual(["quiet"]);
    expect(profile?.energyRating).toBe(2);
  });

  it("returns null for private and bad-timestamp entries", () => {
    expect(
      profilePlaceEntry(entry("2026-12-01", 7, { private: true, place: "porch" })),
    ).toBeNull();
    const bad = { ...entry("2026-12-01", 7), createdAt: Number.NaN };
    expect(profilePlaceEntry(bad)).toBeNull();
  });

  it("filterPlaceEntries finds a place by any spelling, private excluded", () => {
    const found = filterPlaceEntries(mainFixture(), "Kitchen Table", { timeZone: TZ });
    expect(found.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-03",
      "2026-11-20",
      "2026-12-01",
      "2026-12-03",
    ]);
    expect(filterPlaceEntries(mainFixture(), "secret-place", { timeZone: TZ })).toEqual([]);
    expect(filterPlaceEntries(mainFixture(), "!!!")).toEqual([]);
  });

  it("prompts are deterministic per day and authored once each", () => {
    expect(placePromptForDate("2026-12-10")).toEqual(placePromptForDate("2026-12-10"));
    expect(placePromptForDate("not-a-date")).toBeNull();
    expect(placePromptForDate("2026-02-30")).toBeNull();
    expect(new Set(PLACE_PROMPTS.map((p) => p.id)).size).toBe(PLACE_PROMPTS.length);
    for (const prompt of PLACE_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_COPY);
    }
  });
});

// ---------------------------------------------------------------------------
// aggregate: totals, traces, dimensions
// ---------------------------------------------------------------------------

describe("placeDepth totals and traces", () => {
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
    expect(depth.distinctPlaces).toBe(5);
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
    expect(depth.label).toContain("10 of 11 readable entries carry a place mark");
    expect(depth.label).toContain("naming 5 places across 9 entries");
    expect(depth.label).toContain("1 private entry is counted by existence only");
    expect(depth.disclaimer).toBe(PLACE_DEPTH_DISCLAIMER);
  });

  it("never leaks the private entry's marks into any result", () => {
    const depth = depthOf(mainFixture());
    const serialized = JSON.stringify(depth) + placeDepthText(depth);
    expect(serialized).not.toContain("secret-place");
    expect(serialized).not.toContain("secret-marker");
    expect(serialized).not.toContain("secret");
  });

  it("traces the most-named place across days, words, and clock", () => {
    const depth = depthOf(mainFixture());
    expect(depth.places.map((p) => p.label)).toEqual([
      "kitchen-table",
      "riverside-path",
      "corner-cafe",
      "the-long-platform",
      "old-bridge",
    ]);
    const kitchen = depth.places[0];
    expect(kitchen.displayLabel).toBe("Kitchen table");
    expect(kitchen.entries).toBe(5);
    expect(kitchen.primaryEntries).toBe(4);
    expect(kitchen.days).toBe(5);
    expect(kitchen.words).toBe(17);
    expect(kitchen.primaryWords).toBe(14);
    expect(kitchen.medianWords).toBe(3);
    expect(kitchen.shareOfMarked).toBe(0.5);
    expect(kitchen.shareOfNamed).toBe(0.5556);
    expect(kitchen.firstDay).toBe("2026-09-01");
    expect(kitchen.lastDay).toBe("2026-12-03");
    expect(kitchen.spanDays).toBe(93);
    expect(kitchen.daysSinceLast).toBe(7);
    expect(kitchen.activeMonths).toBe(3);
    expect(kitchen.years).toEqual([2026]);
    expect(kitchen.weekdayCounts).toEqual([0, 0, 2, 0, 2, 1, 0]);
    expect(kitchen.kinds).toEqual([{ label: "home", entries: 4 }]);
    expect(kitchen.companies).toEqual([{ label: "alone", entries: 3 }]);
    expect(kitchen.relations).toEqual([{ label: "familiar", entries: 3 }]);
    expect(kitchen.moods).toEqual([{ label: "quiet", entries: 4 }]);
    expect(kitchen.returns).toBe(1);
    expect(kitchen.longestQuietDays).toBe(78);
    const cafe = depth.places[2];
    expect(cafe.entries).toBe(2);
    expect(cafe.primaryEntries).toBe(2);
    expect(cafe.spanDays).toBe(31);
    expect(cafe.returns).toBe(1);
    expect(cafe.longestQuietDays).toBe(31);
    const bridge = depth.places[4];
    expect(bridge.entries).toBe(1);
    expect(bridge.primaryEntries).toBe(0);
    expect(bridge.longestQuietDays).toBeNull();
  });

  it("describes breadth without grading it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.breadth.distinctPlaces).toBe(5);
    expect(depth.breadth.mentions).toBe(11);
    expect(depth.breadth.mentionsPerNamedEntry).toBe(1.22);
    expect(depth.breadth.topPlace).toEqual({
      label: "kitchen-table",
      entries: 5,
      shareOfMentions: 0.4545,
    });
    expect(depth.breadth.breadthEquivalentPlaces).toBe(3.46);
    expect(depth.breadth.singleEntryPlaces).toBe(2);
    expect(depth.breadth.multiDayPlaces).toBe(3);
  });

  it("reports declared dimensions with zero rows visible", () => {
    const depth = depthOf(mainFixture());
    const kind = Object.fromEntries(depth.kinds.map((k) => [k.value, k]));
    expect(depth.kinds).toHaveLength(PLACE_KINDS.length);
    expect(kind.home.entries).toBe(4);
    expect(kind.home.distinctPlaces).toBe(1);
    expect(kind.home.share).toBe(0.4);
    expect(kind.nature.entries).toBe(1);
    expect(kind.cafe.entries).toBe(1);
    expect(kind.transit.entries).toBe(1);
    expect(kind.library.entries).toBe(0);
    expect(kind.library.firstDay).toBeNull();
    const setting = Object.fromEntries(depth.settings.map((s) => [s.value, s]));
    expect(setting.indoor.entries).toBe(4);
    expect(setting.outdoor.entries).toBe(2);
    expect(setting.transit.entries).toBe(1);
    expect(setting.mixed.entries).toBe(0);
    const company = Object.fromEntries(depth.companies.map((c) => [c.value, c]));
    expect(company.alone.entries).toBe(4);
    expect(company["with-others"].entries).toBe(1);
    expect(company["among-people"].entries).toBe(1);
    const relation = Object.fromEntries(depth.relations.map((r) => [r.value, r]));
    expect(relation.familiar.entries).toBe(3);
    expect(relation.new.entries).toBe(1);
    expect(relation.returning.entries).toBe(1);
    expect(relation.away.entries).toBe(0);
  });

  it("keeps custom dimension values as their own rows", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        place: "treehouse",
        placeKind: "treehouse",
        placeSetting: "greenhouse",
        placeCompany: "with the cat",
        placeRelation: "borrowed",
      }),
      entry("2026-12-02", 7, { place: "treehouse", placeKind: "treehouse" }),
    ]);
    const customKind = depth.kinds.find((k) => k.value === "treehouse");
    expect(customKind?.isCustom).toBe(true);
    expect(customKind?.entries).toBe(2);
    expect(customKind?.label).toBe("Treehouse");
    // Canonical rows keep vocabulary order, customs follow.
    expect(depth.kinds[0].value).toBe("home");
    expect(depth.kinds[depth.kinds.length - 1].value).toBe("treehouse");
    expect(depth.settings.find((s) => s.value === "greenhouse")?.entries).toBe(1);
    expect(depth.companies.find((c) => c.value === "with-the-cat")?.isCustom).toBe(true);
    expect(depth.relations.find((r) => r.value === "borrowed")?.entries).toBe(1);
  });

  it("counts companions, markers, moods, energy, and methods as co-tags", () => {
    const depth = depthOf(mainFixture());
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
    expect(depth.markers.map((m) => m.label).sort()).toEqual([
      "cold-air",
      "departure-board",
      "kettle-singing",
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
// movement, pairs, returns, periods, windows
// ---------------------------------------------------------------------------

describe("placeDepth movement and time", () => {
  it("follows the primary mark through entry order", () => {
    const depth = depthOf(mainFixture());
    const movement = depth.movement;
    expect(movement.sequenceEntries).toBe(9);
    expect(movement.steps).toBe(8);
    expect(movement.stays).toBe(3);
    expect(movement.moves).toBe(5);
    expect(movement.sameDayMoves).toBe(0);
    expect(movement.returnsAfterElsewhere).toBe(2);
    expect(movement.distinctPrimaryPlaces).toBe(4);
    expect(movement.routes).toHaveLength(5);
    expect(movement.routes).toContainEqual({
      from: "corner-cafe",
      to: "kitchen-table",
      steps: 1,
      sameDaySteps: 0,
      firstDay: "2026-11-20",
      lastDay: "2026-11-20",
    });
    expect(movement.longestRun).toEqual({
      place: "kitchen-table",
      entries: 2,
      firstDay: "2026-09-01",
      lastDay: "2026-09-03",
    });
    expect(movement.currentRun).toEqual({
      place: "the-long-platform",
      entries: 1,
      firstDay: "2026-12-10",
      lastDay: "2026-12-10",
    });
  });

  it("counts places named together as pairs", () => {
    const depth = depthOf(mainFixture());
    expect(depth.movement.coNamedEntries).toBe(2);
    expect(depth.movement.pairs).toEqual([
      {
        places: ["corner-cafe", "kitchen-table"],
        entries: 1,
        days: 1,
        firstDay: "2026-12-03",
        lastDay: "2026-12-03",
      },
      {
        places: ["old-bridge", "riverside-path"],
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
      },
    ]);
  });

  it("counts same-day moves and runs in a small sequence", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, { place: "porch" }),
      entry("2026-12-01", 12, { place: "desk" }),
      entry("2026-12-01", 18, { place: "desk" }),
      entry("2026-12-02", 7, { place: "porch" }),
    ]);
    expect(depth.movement.steps).toBe(3);
    expect(depth.movement.stays).toBe(1);
    expect(depth.movement.moves).toBe(2);
    expect(depth.movement.sameDayMoves).toBe(1);
    expect(depth.movement.returnsAfterElsewhere).toBe(1);
    expect(depth.movement.routes).toContainEqual(
      expect.objectContaining({ from: "porch", to: "desk", sameDaySteps: 1 }),
    );
    expect(depth.movement.longestRun?.place).toBe("desk");
    expect(depth.movement.currentRun?.place).toBe("porch");
  });

  it("counts returns after quiet stretches, threshold honored", () => {
    const depth = depthOf(mainFixture());
    expect(depth.returnAfterQuietDays).toBe(PLACE_DEPTH_DEFAULT_RETURN_QUIET_DAYS);
    expect(depth.returnCount).toBe(2);
    expect(depth.returns).toEqual([
      {
        place: "corner-cafe",
        returnedOn: "2026-12-03",
        previousDay: "2026-11-02",
        quietDays: 31,
      },
      {
        place: "kitchen-table",
        returnedOn: "2026-11-20",
        previousDay: "2026-09-03",
        quietDays: 78,
      },
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 90 }).returnCount).toBe(0);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 31 }).returnCount).toBe(2);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).returnCount).toBe(0);
  });

  it("lays naming across months and years with first-named places", () => {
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
      distinctPlaces: 1,
      newPlaces: ["kitchen-table"],
    });
    expect(depth.months[1].newPlaces).toEqual(["old-bridge", "riverside-path"]);
    expect(depth.months[2]).toMatchObject({
      markedEntries: 3,
      namedEntries: 2,
      newPlaces: ["corner-cafe"],
    });
    expect(depth.months[3].newPlaces).toEqual(["the-long-platform"]);
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0]).toMatchObject({
      year: 2026,
      markedEntries: 10,
      namedEntries: 9,
      distinctPlaces: 5,
    });
    expect(depth.years[0].newPlaces).toEqual([
      "kitchen-table",
      "old-bridge",
      "riverside-path",
      "corner-cafe",
      "the-long-platform",
    ]);
  });

  it("compares the recent window with the window before it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.windowDays).toBe(PLACE_DEPTH_DEFAULT_WINDOW_DAYS);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 5,
      namedEntries: 4,
      distinctPlaces: 3,
      newPlaces: ["the-long-platform"],
    });
    expect(depth.recentWindow.topPlaces[0]).toEqual({
      label: "kitchen-table",
      entries: 3,
    });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-10-12",
      endDay: "2026-11-10",
      markedEntries: 1,
      namedEntries: 1,
      distinctPlaces: 1,
      newPlaces: ["corner-cafe"],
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

describe("placeDepth edges", () => {
  it("is order-independent", () => {
    const fixture = mainFixture();
    const shuffled = [...fixture].reverse();
    expect(depthOf(shuffled)).toEqual(depthOf(fixture));
  });

  it("caps places, profiles, and labels with omissions stated", () => {
    const depth = depthOf(mainFixture(), { maxPlaces: 2, maxProfiles: 3, maxLabels: 1 });
    expect(depth.places.map((p) => p.label)).toEqual(["kitchen-table", "riverside-path"]);
    expect(depth.placesOmitted).toBe(3);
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
    expect(depthOf(mainFixture(), { maxProfiles: 0 }).profiles).toEqual([]);
  });

  it("counts invalid and future entries and states them", () => {
    const bad = { ...entry("2026-12-01", 7, { place: "porch" }), createdAt: Number.NaN };
    const depth = depthOf([
      entry("2026-12-01", 7, { place: "porch" }),
      entry("2027-01-15", 7, { place: "porch" }),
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
    const porch = depth.places[0];
    expect(porch.daysSinceLast).toBeLessThan(0);
  });

  it("falls back on a bad today and a bad time zone instead of throwing", () => {
    const depth = placeDepth(mainFixture(), { today: "not-a-date", timeZone: TZ });
    expect(depth.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const zoned = placeDepth(mainFixture(), { today: TODAY, timeZone: "Not/AZone" });
    expect(zoned.readableEntries).toBe(11);
    expect(zoned.today).toBe(TODAY);
  });

  it("describes empty, private-only, and unmarked-only ranges plainly", () => {
    const empty = depthOf([]);
    expect(empty.readableEntries).toBe(0);
    expect(empty.markedEntries).toBe(0);
    expect(empty.places).toEqual([]);
    expect(empty.breadth.topPlace).toBeNull();
    expect(empty.breadth.breadthEquivalentPlaces).toBeNull();
    expect(empty.movement.steps).toBe(0);
    expect(empty.movement.longestRun).toBeNull();
    expect(empty.observations).toEqual([]);
    expect(empty.label).toContain("No readable entries");

    const privateOnly = depthOf([
      entry("2026-12-01", 7, { private: true, place: "secret porch" }),
    ]);
    expect(privateOnly.privateExcluded).toBe(1);
    expect(privateOnly.label).toContain("counted by existence only");
    expect(JSON.stringify(privateOnly)).not.toContain("secret");

    const unmarked = depthOf([
      entry("2026-12-01", 7, { bodyText: "at the beach cafe all day" }),
    ]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.label).toContain("none with a place mark yet");
    expect(unmarked.observations).toEqual([]);
  });

  it("gates observations until the sample can carry them", () => {
    const thin = depthOf([
      entry("2026-12-01", 7, { place: "porch" }),
      entry("2026-12-02", 7, { place: "desk" }),
    ]);
    expect(thin.observations).toEqual([]);
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThanOrEqual(3);
    expect(depth.observations.join(" ")).toContain("most-named place");
    expect(depth.observations.join(" ")).toContain("Coming back counts here");
    const onePlace = depthOf(
      Array.from({ length: 6 }, (_, i) =>
        entry(`2026-12-0${i + 1}`, 7, { place: "porch" }),
      ),
    );
    expect(onePlace.observations.join(" ")).toContain("name one place");
    expect(onePlace.breadth.breadthEquivalentPlaces).toBe(1);
  });

  it("aggregates invalid, truncated, and extra marks", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        place: Array.from({ length: 10 }, (_, i) => `place-${i}`),
        placeKind: "home",
        tags: ["place-kind:work", "written-at:!!!"],
      }),
    ]);
    expect(depth.truncatedMarks).toBe(2);
    expect(depth.extraMarks).toBe(1);
    expect(depth.invalidMarks).toEqual([{ mark: "place", count: 1 }]);
  });

  it("renders chart and text with the disclaimer, no banned copy", () => {
    const depth = depthOf(mainFixture());
    const chart = placeDepthChart(depth);
    expect(chart.maxEntries).toBe(5);
    expect(chart.bars[0]).toMatchObject({
      label: "kitchen-table",
      entries: 5,
      days: 5,
      width: 1,
    });
    expect(chart.bars[1].width).toBe(0.4);
    expect(chart.label).toContain("9 named entries");
    expect(placeDepthChart(depthOf([])).bars).toEqual([]);

    const text = placeDepthText(depth);
    expect(text).toContain("Kitchen table (kitchen-table): 5 entries on 5 days");
    expect(text).toContain("Primary place in entry order: stayed on 3 of 8 steps");
    expect(text).toContain(PLACE_DEPTH_DISCLAIMER);
    expect(text).not.toMatch(BANNED_COPY);
    expect(JSON.stringify(depth)).not.toMatch(BANNED_COPY);
    expect(depth.label).not.toMatch(BANNED_COPY);
    for (const observation of depth.observations) {
      expect(observation).not.toMatch(BANNED_COPY);
    }
  });
});
