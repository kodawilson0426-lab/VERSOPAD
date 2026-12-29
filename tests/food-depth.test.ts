/*
 * Wave 28 lane 4 tests: food depth (foodDepth.ts).
 * Anchors: food exists only when the writer marked it (food:/meal:/
 * ate: fields or namespaced tags) — titles and body text are never
 * scanned, a bare `pizza` tag is not a mark, food / meal-label /
 * occasion declarations never imply one another, the writing hour
 * never implies an occasion, labels are counted as written with no
 * category or ingredient inferred, private entries count by
 * existence with exclusions stated, quiet stretches subtract
 * nothing and returns are counted as returns, and there is no
 * nutrition or health claim, grading, score, schedule pressure, or
 * preference reading anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  FOOD_DEPTH_DISCLAIMER,
  FOOD_PROMPTS,
  MEAL_OCCASIONS,
  ateTagFor,
  displayFoodLabel,
  extractFoodMarks,
  filterFoodEntries,
  filterMealOccasionEntries,
  foodDepth,
  foodDepthChart,
  foodDepthText,
  foodPromptForDate,
  foodTagFor,
  foodWeekdayOf,
  foodWritingHourBandForHour,
  isFoodMarkedEntry,
  mealOccasionTagFor,
  mealTagFor,
  normalizeFoodLabel,
  normalizeMealOccasion,
  profileFoodEntry,
  profileFoodText,
  type FoodEntry,
} from "../src/journal/foodDepth";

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
  extra: Partial<FoodEntry> = {},
): FoodEntry => ({
  id: `food-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: FoodEntry[], options = {}) =>
  foodDepth(entries, { today: TODAY, timeZone: TZ, ...options });

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|score|ranked|best|worst|favorite|healthy|unhealthy|calories?|nutrition|diet|guilt|cheat meal|junk food|superfood|weight loss|burns|boosts|heals|improves|causes/i;

/**
 * Ten marked readable entries (eight declaring a food, one meal
 * label only, one bare mark), one unmarked readable entry full of
 * food words, and one private entry carrying food tags. Primary
 * food sequence: tomato-soup, tomato-soup, oatmeal, tomato-soup,
 * stew, stew, toast, tomato-soup.
 */
const mainFixture = (): FoodEntry[] => [
  entry("2026-09-01", 7, {
    food: ["tomato soup", "toast"],
    meal: "breakfast",
    bodyText: "- soup\n- toast",
  }),
  entry("2026-09-02", 7, {
    tags: ["food:tomato-soup", "meal:breakfast", "ate:toast"],
  }),
  entry("2026-09-03", 9, { ate: "oatmeal", meal: "breakfast" }),
  entry("2026-10-05", 9, {
    food: ["tomato soup", "salad"],
    meal: "lunch",
  }),
  entry("2026-10-06", 12, { tags: ["meal:tomato-soup", "meal:dinner"] }),
  entry("2026-11-02", 18, { food: "stew", mealKind: "supper" }),
  entry("2026-12-01", 7, { food: "stew", tags: ["meal:breakfast"] }),
  entry("2026-12-02", 12, { tags: ["ate:toast", "meal:snack"] }),
  entry("2026-12-03", 12, { food: "tomato soup", meal: "dinner" }),
  entry("2026-12-10", 12, { food: true }),
  entry("2026-12-04", 12, {
    title: "Pizza for breakfast",
    bodyText: "pizza pancakes feast dinner snack",
    tags: ["pizza", "breakfast"],
  }),
  entry("2026-12-05", 12, {
    private: true,
    food: "secret-stew",
    tags: ["food:secret-soup", "meal:secret-occasion"],
  }),
];

// ---------------------------------------------------------------------------
// labels + vocabulary
// ---------------------------------------------------------------------------

describe("food labels and meal occasions", () => {
  it("normalizes labels lightly and keeps the writer's words", () => {
    expect(normalizeFoodLabel(" Tomato Soup ")).toBe("tomato-soup");
    expect(normalizeFoodLabel("#grandmas  pie")).toBe("grandmas-pie");
    expect(normalizeFoodLabel("7-layer dip")).toBe("7-layer-dip");
    expect(normalizeFoodLabel("crème brûlée")).toBe("crème-brûlée");
    expect(normalizeFoodLabel("")).toBeNull();
    expect(normalizeFoodLabel("!!!")).toBeNull();
    expect(normalizeFoodLabel("x".repeat(81))).toBeNull();
    expect(normalizeFoodLabel(42)).toBeNull();
    // Near-miss labels are never merged on suspicion.
    expect(normalizeFoodLabel("tomato soup")).not.toBe(
      normalizeFoodLabel("soup"),
    );
    expect(displayFoodLabel("tomato-soup")).toBe("Tomato soup");
    expect(displayFoodLabel("!!!")).toBe("");
  });

  it("folds occasion aliases, keeps supper distinct, leaves unknowns null", () => {
    expect(normalizeMealOccasion("brekkie")).toBe("breakfast");
    expect(normalizeMealOccasion("Afternoon Tea")).toBe("afternoon-tea");
    expect(normalizeMealOccasion("luncheon")).toBe("lunch");
    expect(normalizeMealOccasion("supper")).toBe("supper");
    expect(normalizeMealOccasion("supper")).not.toBe(
      normalizeMealOccasion("dinner"),
    );
    // A bare "tea" is ambiguous and is not folded into an occasion.
    expect(normalizeMealOccasion("tea")).toBeNull();
    expect(normalizeMealOccasion("tomato-soup")).toBeNull();
    expect(new Set(MEAL_OCCASIONS).size).toBe(MEAL_OCCASIONS.length);
  });

  it("bands writing hours and reads weekdays from date keys", () => {
    expect(foodWritingHourBandForHour(0)).toBe("overnight");
    expect(foodWritingHourBandForHour(7)).toBe("early-morning");
    expect(foodWritingHourBandForHour(12)).toBe("midday");
    expect(foodWritingHourBandForHour(18)).toBe("evening");
    expect(foodWritingHourBandForHour(23)).toBe("late-evening");
    expect(foodWritingHourBandForHour(24)).toBe("overnight");
    expect(foodWritingHourBandForHour(-1)).toBe("late-evening");
    expect(foodWeekdayOf("2026-09-01")).toBe(2); // Tuesday
    expect(foodWeekdayOf("2026-12-10")).toBe(4); // Thursday
  });
});

// ---------------------------------------------------------------------------
// extraction: writer-declared only
// ---------------------------------------------------------------------------

describe("extractFoodMarks", () => {
  it("merges food fields in marked order and deduplicates", () => {
    const marks = extractFoodMarks(
      entry("2026-12-01", 12, {
        food: ["Tomato Soup", "toast"],
        foods: ["salad", "tomato-soup"],
        ate: "toast",
        meal: "breakfast",
      }),
    );
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field");
    expect(marks.foods).toEqual(["tomato-soup", "toast", "salad"]);
    expect(marks.primaryFood).toBe("tomato-soup");
    expect(marks.occasions).toEqual(["breakfast"]);
    expect(marks.canonicalOccasions).toEqual(["breakfast"]);
    expect(marks.mealLabels).toEqual([]);
  });

  it("honors namespaced tags and ignores bare food-word tags", () => {
    const marks = extractFoodMarks(
      entry("2026-12-01", 12, {
        tags: [
          "#Food:Tomato Soup",
          "ate=toast",
          "MEAL: breakfast",
          "pizza",
          "breakfast",
          "meal-prep",
          "foodie",
        ],
      }),
    );
    expect(marks.source).toBe("tag");
    expect(marks.foods).toEqual(["tomato-soup", "toast"]);
    expect(marks.occasions).toEqual(["breakfast"]);
    expect(marks.mealLabels).toEqual([]);
  });

  it("keeps food, meal-label, and occasion declarations separate", () => {
    const mealOnly = extractFoodMarks(
      entry("2026-12-01", 12, { tags: ["meal:tomato-soup"] }),
    );
    expect(mealOnly.mealLabels).toEqual(["tomato-soup"]);
    expect(mealOnly.primaryMealLabel).toBe("tomato-soup");
    expect(mealOnly.foods).toEqual([]);
    expect(mealOnly.occasions).toEqual([]);

    const occasionOnly = extractFoodMarks(
      entry("2026-12-01", 12, { meal: "breakfast" }),
    );
    expect(occasionOnly.occasions).toEqual(["breakfast"]);
    expect(occasionOnly.foods).toEqual([]);
    expect(occasionOnly.mealLabels).toEqual([]);

    // The namespace decides: food:breakfast is a food label.
    const foodNamedBreakfast = extractFoodMarks(
      entry("2026-12-01", 12, { tags: ["food:breakfast"] }),
    );
    expect(foodNamedBreakfast.foods).toEqual(["breakfast"]);
    expect(foodNamedBreakfast.occasions).toEqual([]);
  });

  it("keeps custom occasions only from occasion fields", () => {
    const fromField = extractFoodMarks(
      entry("2026-12-01", 12, { mealKind: "garden picnic", mealType: "lunch" }),
    );
    expect(fromField.occasions).toEqual(["garden-picnic", "lunch"]);
    expect(fromField.customOccasions).toEqual(["garden-picnic"]);
    expect(fromField.canonicalOccasions).toEqual(["lunch"]);
    expect(fromField.primaryOccasion).toBe("garden-picnic");

    // The same words through meal: name a meal, not an occasion.
    const fromMeal = extractFoodMarks(
      entry("2026-12-01", 12, { meal: "garden picnic" }),
    );
    expect(fromMeal.mealLabels).toEqual(["garden-picnic"]);
    expect(fromMeal.customOccasions).toEqual([]);
  });

  it("counts bare marks, and unusable marks by kind", () => {
    expect(extractFoodMarks(entry("2026-12-01", 12, { food: true }))).toMatchObject({
      isMarked: true,
      bareMark: true,
      foods: [],
    });
    expect(
      extractFoodMarks(entry("2026-12-01", 12, { tags: ["meal", "ate"] })),
    ).toMatchObject({ isMarked: true, bareMark: true, source: "tag" });

    const unusable = extractFoodMarks(
      entry("2026-12-01", 12, {
        tags: ["food:", "meal:!!!"],
        mealKind: "",
      }),
    );
    expect(unusable.isMarked).toBe(false);
    expect(unusable.invalidMarks).toEqual(["meal-occasion", "food", "meal"]);
  });

  it("lets an explicit false turn every food mark off", () => {
    for (const off of [{ food: false }, { meal: false }, { ate: false }]) {
      const marks = extractFoodMarks(
        entry("2026-12-01", 12, {
          ...off,
          foods: ["soup"],
          tags: ["food:toast", "meal:breakfast"],
        }),
      );
      expect(marks).toMatchObject({
        isMarked: false,
        source: "explicit-off",
        foods: [],
        occasions: [],
      });
    }
  });

  it("reads nothing from a private or locked entry", () => {
    for (const extra of [{ private: true }, { locked: true }]) {
      const marks = extractFoodMarks(
        entry("2026-12-01", 12, {
          ...extra,
          food: "secret-soup",
          tags: ["meal:breakfast"],
        }),
      );
      expect(marks).toMatchObject({
        isMarked: false,
        source: "private",
        withheldPrivate: true,
        foods: [],
      });
    }
  });

  it("never scans title or body, and ignores extra fields", () => {
    const described = entry("2026-12-01", 12, {
      title: "Tomato soup for breakfast",
      bodyText: "ate pizza, then pancakes, then a feast",
    }) as FoodEntry & Record<string, unknown>;
    described.calories = 900;
    described.weight = 70;
    expect(isFoodMarkedEntry(described)).toBe(false);
    expect(extractFoodMarks(described).source).toBe("none");

    const marked = entry("2026-12-01", 12, {
      food: "toast",
      bodyText: "pizza pancakes feast",
    });
    expect(extractFoodMarks(marked).foods).toEqual(["toast"]);
  });

  it("caps per-entry labels and counts the extras", () => {
    const many = Array.from({ length: 20 }, (_, i) => `dish-${i}`);
    const marks = extractFoodMarks(entry("2026-12-01", 12, { foods: many }));
    expect(marks.foods).toHaveLength(16);
    expect(marks.truncatedMarks).toBe(4);
  });

  it("builds tags that round-trip through extraction", () => {
    expect(foodTagFor()).toBe("food");
    expect(foodTagFor("Tomato Soup")).toBe("food:tomato-soup");
    expect(foodTagFor("!!!")).toBeNull();
    expect(ateTagFor("toast")).toBe("ate:toast");
    expect(mealTagFor()).toBe("meal");
    expect(mealTagFor("brekkie")).toBe("meal:breakfast");
    expect(mealTagFor("tomato soup")).toBe("meal:tomato-soup");
    expect(mealOccasionTagFor("garden picnic")).toBe("meal:garden-picnic");

    const marks = extractFoodMarks(
      entry("2026-12-01", 12, {
        tags: [
          foodTagFor("tomato soup") as string,
          mealTagFor("breakfast") as string,
          ateTagFor("toast") as string,
        ],
      }),
    );
    expect(marks.foods).toEqual(["tomato-soup", "toast"]);
    expect(marks.occasions).toEqual(["breakfast"]);
  });
});

// ---------------------------------------------------------------------------
// profiles, filters, prompts
// ---------------------------------------------------------------------------

describe("food profiles, filters, and prompts", () => {
  it("profiles writing time without implying a meal occasion", () => {
    const profile = profileFoodEntry(
      entry("2026-12-01", 7, { food: "toast" }),
      { timeZone: TZ },
    );
    expect(profile).toMatchObject({
      dateKey: "2026-12-01",
      monthKey: "2026-12",
      year: 2026,
      writingHour: 7,
      writingHourBand: "early-morning",
      isMarked: true,
      foods: ["toast"],
      occasions: [],
      primaryOccasion: null,
    });
    expect(
      profileFoodEntry(entry("2026-12-01", 7, { private: true, food: "x" })),
    ).toBeNull();
    const bad = entry("2026-12-01", 7, { food: "toast" });
    bad.createdAt = Number.NaN;
    expect(profileFoodEntry(bad)).toBeNull();
  });

  it("profiles text structure with counts only", () => {
    expect(profileFoodText("")).toMatchObject({
      words: 0,
      shape: "empty",
      lengthBand: "empty",
    });
    expect(profileFoodText("one line")).toMatchObject({
      words: 2,
      shape: "single-line",
      lengthBand: "note",
    });
    const list = profileFoodText("- soup\n- [x] toast\n- [ ] salad");
    expect(list).toMatchObject({
      listLines: 3,
      checklistLines: 2,
      checkedLines: 1,
      shape: "list",
    });
    expect(profileFoodText("word ".repeat(500))).toMatchObject({
      words: 500,
      lengthBand: "long",
    });
  });

  it("filters by declared food and occasion, never private entries", () => {
    const entries = mainFixture();
    const soup = filterFoodEntries(entries, "Tomato Soup", { timeZone: TZ });
    expect(soup.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-10-05",
      "2026-12-03",
    ]);
    const breakfasts = filterMealOccasionEntries(entries, "brekkie", {
      timeZone: TZ,
    });
    expect(breakfasts.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-12-01",
    ]);
    // The meal label "tomato-soup" is not an occasion match.
    expect(
      filterMealOccasionEntries(entries, "tomato-soup", { timeZone: TZ }),
    ).toEqual([]);
    expect(filterFoodEntries(entries, "secret-soup")).toEqual([]);
    expect(filterFoodEntries(entries, "!!!")).toEqual([]);
  });

  it("chooses prompts deterministically, with plain copy", () => {
    const prompt = foodPromptForDate("2026-12-10");
    expect(prompt).not.toBeNull();
    expect(foodPromptForDate("2026-12-10")).toEqual(prompt);
    expect(foodPromptForDate("2026-13-40")).toBeNull();
    expect(foodPromptForDate("not-a-date")).toBeNull();
    expect(new Set(FOOD_PROMPTS.map((p) => p.id)).size).toBe(
      FOOD_PROMPTS.length,
    );
    for (const p of FOOD_PROMPTS) expect(p.text).not.toMatch(BANNED_COPY);
  });
});

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

describe("foodDepth aggregate", () => {
  it("counts totals and states the private exclusion", () => {
    const depth = depthOf(mainFixture());
    expect(depth).toMatchObject({
      today: TODAY,
      totalEntries: 12,
      validEntries: 12,
      invalidEntries: 0,
      privateExcluded: 1,
      readableEntries: 11,
      futureEntries: 0,
      markedEntries: 10,
      unmarkedEntries: 1,
      explicitOffEntries: 0,
      foodEntries: 8,
      mealLabelEntries: 1,
      occasionEntries: 9,
      bareOnlyEntries: 1,
      markedShare: 0.9091,
      markedDays: 10,
      firstMarkedDay: "2026-09-01",
      lastMarkedDay: "2026-12-10",
      markedSpanDays: 100,
      distinctFoods: 5,
      distinctMealLabels: 1,
      distinctOccasions: 5,
    });
    expect(depth.label).toContain("10 of 11 readable entries");
    expect(depth.label).toContain("counted by existence only");
    expect(depth.disclaimer).toBe(FOOD_DEPTH_DISCLAIMER);
    // Nothing private leaks anywhere in the result.
    expect(JSON.stringify(depth)).not.toContain("secret");
  });

  it("traces each food with shares, pairings, and returns", () => {
    const depth = depthOf(mainFixture());
    expect(depth.foods.map((t) => t.food)).toEqual([
      "tomato-soup",
      "toast",
      "stew",
      "oatmeal",
      "salad",
    ]);
    const soup = depth.foods[0];
    expect(soup).toMatchObject({
      label: "Tomato soup",
      entries: 4,
      primaryEntries: 4,
      days: 4,
      shareOfMarked: 0.4,
      shareOfFoodEntries: 0.5,
      firstDay: "2026-09-01",
      lastDay: "2026-12-03",
      spanDays: 93,
      daysSinceLast: 7,
      activeMonths: 3,
      years: [2026],
      returns: 2,
      longestQuietDays: 58,
    });
    expect(soup.occasions).toEqual([
      { label: "breakfast", entries: 2 },
      { label: "dinner", entries: 1 },
      { label: "lunch", entries: 1 },
    ]);
    expect(soup.pairedFoods).toEqual([
      { label: "toast", entries: 2 },
      { label: "salad", entries: 1 },
    ]);
    expect(soup.weekdayCounts.reduce((a, b) => a + b, 0)).toBe(4);
    expect(
      soup.writingHourBands.reduce((sum, band) => sum + band.entries, 0),
    ).toBe(4);

    const toast = depth.foods[1];
    expect(toast).toMatchObject({ entries: 3, primaryEntries: 1, days: 3 });
  });

  it("describes breadth as spread of marks, not a grade", () => {
    const depth = depthOf(mainFixture());
    expect(depth.breadth).toEqual({
      distinctFoods: 5,
      mentions: 11,
      mentionsPerFoodEntry: 1.38,
      mostDeclaredFood: {
        food: "tomato-soup",
        entries: 4,
        shareOfMentions: 0.3636,
      },
      breadthEquivalentFoods: 3.9,
      singleEntryFoods: 2,
      multiDayFoods: 3,
    });
  });

  it("traces meal labels and occasions, canonical zero rows visible", () => {
    const depth = depthOf(mainFixture());
    expect(depth.mealLabels).toHaveLength(1);
    expect(depth.mealLabels[0]).toMatchObject({
      mealLabel: "tomato-soup",
      entries: 1,
      days: 1,
      shareOfMealLabelEntries: 1,
      foods: [],
      occasions: [{ label: "dinner", entries: 1 }],
    });

    const breakfast = depth.occasions.find((t) => t.occasion === "breakfast");
    expect(breakfast).toMatchObject({
      label: "Breakfast",
      isCustom: false,
      entries: 4,
      primaryEntries: 4,
      days: 4,
      distinctFoods: 4,
      shareOfOccasionEntries: 0.4444,
    });
    expect(breakfast?.foods[0]).toEqual({ label: "toast", entries: 2 });
    // Declared occasions come first; undeclared canonical rows stay.
    expect(depth.occasions[0].occasion).toBe("breakfast");
    const brunch = depth.occasions.find((t) => t.occasion === "brunch");
    expect(brunch).toMatchObject({ entries: 0, firstDay: null, days: 0 });
    expect(depth.occasions).toHaveLength(MEAL_OCCASIONS.length);
  });

  it("traces custom occasions beside canonical ones", () => {
    const depth = depthOf([
      entry("2026-12-01", 12, { food: "sandwiches", mealKind: "garden picnic" }),
      entry("2026-12-02", 12, { food: "sandwiches", meal: "lunch" }),
    ]);
    expect(depth.distinctOccasions).toBe(2);
    const custom = depth.occasions.find((t) => t.occasion === "garden-picnic");
    expect(custom).toMatchObject({
      label: "Garden picnic",
      isCustom: true,
      entries: 1,
      distinctFoods: 1,
    });
    expect(depth.occasions[0].entries).toBe(1);
  });

  it("describes the primary-food sequence, routes, pairs, and runs", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sequence).toMatchObject({
      sequenceEntries: 8,
      steps: 7,
      stays: 2,
      changes: 5,
      sameDayChanges: 0,
      returnsAfterElsewhere: 2,
      distinctPrimaryFoods: 4,
      coDeclaredEntries: 3,
      pairsOmitted: 0,
      routesOmitted: 0,
    });
    expect(depth.sequence.pairs).toEqual([
      {
        foods: ["salad", "tomato-soup"],
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
      },
      {
        foods: ["toast", "tomato-soup"],
        entries: 2,
        days: 2,
        firstDay: "2026-09-01",
        lastDay: "2026-09-02",
      },
    ].sort((a, b) => b.entries - a.entries));
    expect(depth.sequence.longestRun).toEqual({
      food: "tomato-soup",
      entries: 2,
      firstDay: "2026-09-01",
      lastDay: "2026-09-02",
    });
    expect(depth.sequence.currentRun).toEqual({
      food: "tomato-soup",
      entries: 1,
      firstDay: "2026-12-03",
      lastDay: "2026-12-03",
    });
    expect(
      depth.sequence.routes.find(
        (r) => r.from === "oatmeal" && r.to === "tomato-soup",
      ),
    ).toMatchObject({ steps: 1, sameDaySteps: 0 });
  });

  it("counts same-day primary changes as same-day steps", () => {
    const depth = depthOf([
      entry("2026-12-01", 8, { food: "soup" }),
      entry("2026-12-01", 13, { food: "salad" }),
      entry("2026-12-02", 13, { food: "salad" }),
    ]);
    expect(depth.sequence).toMatchObject({
      steps: 2,
      stays: 1,
      changes: 1,
      sameDayChanges: 1,
    });
    expect(
      depth.sequence.routes.find((r) => r.from === "soup"),
    ).toMatchObject({ steps: 1, sameDaySteps: 1 });
  });

  it("describes declared-day runs and quiet gaps without subtraction", () => {
    const depth = depthOf(mainFixture());
    expect(depth.declaredDays).toMatchObject({
      days: 10,
      gaps: 9,
      nextDay: 5,
      quiet1To6: 1,
      quiet7To29: 2,
      quiet30Plus: 1,
      medianGapDays: 1,
      meanGapDays: 11.11,
      longestQuiet: {
        afterDay: "2026-09-03",
        beforeDay: "2026-10-05",
        quietDays: 31,
      },
      daysSinceLastDeclared: 0,
    });
    expect(depth.declaredDays.runs).toHaveLength(5);
    expect(depth.declaredDays.longestRun).toEqual({
      firstDay: "2026-09-01",
      lastDay: "2026-09-03",
      days: 3,
      entries: 3,
    });
    expect(depth.declaredDays.latestRun).toEqual({
      firstDay: "2026-12-10",
      lastDay: "2026-12-10",
      days: 1,
      entries: 1,
    });
  });

  it("breaks marks down by month, year, and window", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months.map((m) => m.monthKey)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(depth.months[0]).toMatchObject({
      markedEntries: 3,
      foodEntries: 3,
      days: 3,
      distinctFoods: 3,
      distinctOccasions: 1,
      newFoods: ["tomato-soup", "toast", "oatmeal"],
      newFoodsOmitted: 0,
    });
    expect(depth.months[1].newFoods).toEqual(["salad"]);
    expect(depth.months[3]).toMatchObject({
      markedEntries: 4,
      foodEntries: 3,
      distinctFoods: 3,
      newFoods: [],
    });
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0]).toMatchObject({
      year: 2026,
      markedEntries: 10,
      distinctFoods: 5,
    });

    expect(depth.windowDays).toBe(30);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 4,
      foodEntries: 3,
      days: 4,
      distinctFoods: 3,
      newFoods: [],
    });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-10-12",
      endDay: "2026-11-10",
      markedEntries: 1,
      foodEntries: 1,
      distinctFoods: 1,
      newFoods: ["stew"],
    });
  });

  it("honors a custom window length", () => {
    const depth = depthOf(mainFixture(), { windowDays: 7 });
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-12-04",
      endDay: "2026-12-10",
      markedEntries: 1,
    });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-11-27",
      endDay: "2026-12-03",
      markedEntries: 3,
    });
  });

  it("sums weekday, writing-hour, shape, and length rows to marked", () => {
    const depth = depthOf(mainFixture());
    expect(
      depth.weekdays.reduce((total, row) => total + row.markedEntries, 0),
    ).toBe(10);
    expect(
      depth.writingHourBands.reduce(
        (total, row) => total + row.markedEntries,
        0,
      ),
    ).toBe(10);
    expect(depth.shapes.reduce((total, row) => total + row.entries, 0)).toBe(10);
    expect(
      depth.lengthBands.reduce((total, row) => total + row.entries, 0),
    ).toBe(10);
    const band = (id: string) =>
      depth.writingHourBands.find((b) => b.band === id)?.markedEntries;
    expect(band("early-morning")).toBe(3);
    expect(band("morning")).toBe(2);
    expect(band("midday")).toBe(4);
    expect(band("evening")).toBe(1);
    expect(depth.shapes.find((s) => s.shape === "list")?.entries).toBe(1);
  });

  it("lists returns after quiet stretches, threshold configurable", () => {
    const depth = depthOf(mainFixture());
    expect(depth.returnCount).toBe(3);
    expect(depth.returns).toEqual([
      {
        food: "tomato-soup",
        returnedOn: "2026-12-03",
        previousDay: "2026-10-05",
        quietDays: 58,
      },
      {
        food: "toast",
        returnedOn: "2026-12-02",
        previousDay: "2026-09-02",
        quietDays: 90,
      },
      {
        food: "tomato-soup",
        returnedOn: "2026-10-05",
        previousDay: "2026-09-02",
        quietDays: 32,
      },
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 60 }).returnCount).toBe(1);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).returnCount).toBe(0);
  });

  it("gates observations on sample size and keeps copy plain", () => {
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThan(0);
    expect(depth.observations.length).toBeLessThanOrEqual(6);
    expect(depth.observations.join(" ")).toContain(
      "most frequently declared food label",
    );
    expect(depth.observations.join(" ")).toContain("not a preference");
    for (const observation of depth.observations) {
      expect(observation).not.toMatch(BANNED_COPY);
    }
    expect(depth.label).not.toMatch(BANNED_COPY);

    const thin = depthOf([
      entry("2026-12-01", 12, { food: "soup", meal: "lunch" }),
      entry("2026-12-02", 12, { food: "soup", meal: "lunch" }),
    ]);
    expect(thin.observations).toEqual([]);
  });

  it("caps shown traces and profiles, counting what is omitted", () => {
    const depth = depthOf(mainFixture(), {
      maxFoods: 2,
      maxLabels: 2,
      maxProfiles: 3,
    });
    expect(depth.foods.map((t) => t.food)).toEqual(["tomato-soup", "toast"]);
    expect(depth.foodsOmitted).toBe(3);
    expect(depth.occasions).toHaveLength(2);
    expect(depth.occasionsOmitted).toBe(MEAL_OCCASIONS.length - 2);
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-03",
      "2026-12-04",
      "2026-12-10",
    ]);
    expect(depth.profilesOmitted).toBe(8);

    const none = depthOf(mainFixture(), { maxProfiles: 0, maxFoods: 0 });
    expect(none.profiles).toEqual([]);
    expect(none.profilesOmitted).toBe(11);
    expect(none.foods).toEqual([]);
    expect(none.foodsOmitted).toBe(5);
    expect(none.distinctFoods).toBe(5);
  });

  it("handles empty and unmarked input plainly", () => {
    const empty = depthOf([]);
    expect(empty).toMatchObject({
      totalEntries: 0,
      readableEntries: 0,
      markedEntries: 0,
      distinctFoods: 0,
      firstMarkedDay: null,
      markedSpanDays: 0,
      medianMarkedWords: null,
      observations: [],
    });
    expect(empty.label).toContain("No food or meal marks declared");
    expect(empty.breadth.mostDeclaredFood).toBeNull();
    expect(empty.breadth.breadthEquivalentFoods).toBeNull();
    expect(empty.sequence.longestRun).toBeNull();
    expect(empty.occasions.every((t) => t.entries === 0)).toBe(true);

    const unmarked = depthOf([
      entry("2026-12-01", 12, { bodyText: "pizza feast breakfast" }),
    ]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.unmarkedEntries).toBe(1);
    expect(unmarked.label).toContain("No food or meal marks declared");
  });

  it("counts invalid, future, and explicit-off entries in the label", () => {
    const bad = entry("2026-12-01", 12, { food: "soup" });
    bad.createdAt = Number.NaN;
    const depth = depthOf([
      bad,
      entry("2026-12-20", 12, { food: "soup" }),
      entry("2026-12-02", 12, { food: false, tags: ["food:toast"] }),
      entry("2026-12-03", 12, { tags: ["food:", "meal:!!!"] }),
    ]);
    expect(depth).toMatchObject({
      totalEntries: 4,
      invalidEntries: 1,
      futureEntries: 1,
      explicitOffEntries: 1,
      readableEntries: 3,
      markedEntries: 1,
    });
    expect(depth.invalidMarks).toEqual([
      { mark: "food", count: 1 },
      { mark: "meal", count: 1 },
    ]);
    expect(depth.label).toContain("unusable timestamp");
    expect(depth.label).toContain("dated after today");
    expect(depth.foods[0].daysSinceLast).toBe(-10);
  });

  it("counts duplicate declarations on one entry once", () => {
    const depth = depthOf([
      entry("2026-12-01", 12, {
        food: ["soup", "Soup"],
        ate: "soup",
        tags: ["food:soup", "meal:lunch", "meal:lunch"],
      }),
    ]);
    expect(depth.foodEntries).toBe(1);
    expect(depth.breadth.mentions).toBe(1);
    expect(depth.foods[0].entries).toBe(1);
    expect(depth.occasionEntries).toBe(1);
  });

  it("is order-independent and does not mutate its input", () => {
    const entries = mainFixture();
    const snapshot = JSON.stringify(entries);
    const forward = depthOf(entries);
    const reversed = depthOf([...entries].reverse());
    expect(reversed).toEqual(forward);
    expect(JSON.stringify(entries)).toBe(snapshot);
  });

  it("places entries on local days in the given time zone", () => {
    const lateUtc = entry("2026-12-10", 2, { food: "toast" });
    const depth = foodDepth([lateUtc], {
      today: TODAY,
      timeZone: "America/New_York",
    });
    expect(depth.firstMarkedDay).toBe("2026-12-09");
    expect(depth.profiles[0]).toMatchObject({
      dateKey: "2026-12-09",
      writingHour: 21,
      writingHourBand: "evening",
      occasions: [],
    });
  });

  it("falls back plainly for a bad today or time zone", () => {
    const depth = foodDepth(mainFixture(), {
      today: "2026-13-99",
      timeZone: "Not/AZone",
    });
    expect(depth.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(depth.markedEntries).toBe(10);

    const keptToday = foodDepth(mainFixture(), {
      today: TODAY,
      timeZone: "Not/AZone",
    });
    expect(keptToday.today).toBe(TODAY);
    expect(keptToday.markedEntries).toBe(10);
  });

  it("renders a chart and text with descriptive copy only", () => {
    const depth = depthOf(mainFixture());
    const chart = foodDepthChart(depth);
    expect(chart.label).toContain("8 entries declaring a food");
    expect(chart.maxEntries).toBe(4);
    expect(chart.bars[0]).toEqual({
      food: "tomato-soup",
      label: "Tomato soup",
      entries: 4,
      days: 4,
      width: 1,
    });
    expect(chart.bars[1].width).toBe(0.75);
    expect(chart.label).not.toMatch(BANNED_COPY);

    const text = foodDepthText(depth);
    expect(text).toContain("Tomato soup (tomato-soup): 4 entries on 4 days");
    expect(text).toContain("Declared meal occasions: breakfast 4");
    expect(text).toContain("Primary food label in entry order");
    expect(text.endsWith(FOOD_DEPTH_DISCLAIMER)).toBe(true);
    expect(text).not.toMatch(BANNED_COPY);

    const emptyChart = foodDepthChart(depthOf([]));
    expect(emptyChart).toEqual({
      label: "No declared food labels.",
      maxEntries: 0,
      bars: [],
    });
  });
});
