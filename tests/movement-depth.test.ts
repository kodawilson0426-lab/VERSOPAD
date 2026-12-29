/*
 * Wave 29 lane 4 tests: movement depth (movementDepth.ts).
 * Anchors: movement exists only when the writer marked it
 * (movement:/exercise:/walk: fields or namespaced tags) — titles
 * and body text are never scanned, a bare `running` or `gym` tag is
 * not a mark, the three namespaces never imply one another, the
 * writing hour never implies a movement, labels are counted as
 * written with no category or intensity inferred, private entries
 * count by existence with exclusions stated, quiet stretches
 * subtract nothing and returns are counted as returns, and there is
 * no health claim, grading, score, schedule pressure, or preference
 * reading anywhere in the result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  MOVEMENT_DEPTH_DISCLAIMER,
  MOVEMENT_KINDS,
  MOVEMENT_PROMPTS,
  displayMovementLabel,
  exerciseTagFor,
  extractMovementMarks,
  filterExerciseEntries,
  filterMovementEntries,
  filterWalkEntries,
  isMovementMarkedEntry,
  movementDepth,
  movementDepthChart,
  movementDepthText,
  movementPromptForDate,
  movementTagFor,
  movementWeekdayOf,
  movementWritingHourBandForHour,
  normalizeMovementLabel,
  profileMovementEntry,
  profileMovementText,
  walkTagFor,
  type MovementEntry,
} from "../src/journal/movementDepth";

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
  extra: Partial<MovementEntry> = {},
): MovementEntry => ({
  id: `movement-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: MovementEntry[], options = {}) =>
  movementDepth(entries, { today: TODAY, timeZone: TZ, ...options });

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|score|ranked|best|worst|favorite|healthy|unhealthy|fitness|calories?|burns?|boosts?|heals?|improves?|causes?|stronger|endurance|sedentary|lazy|goal|target|progress|steps?|distance|duration|heart rate|intensity|workout|training/i;

/**
 * Ten marked readable entries (eight declaring a movement, one
 * exercise-and-walk only, one bare mark), one unmarked readable
 * entry full of movement words, and one private entry carrying
 * movement tags. Primary movement sequence: morning-stretch,
 * morning-stretch, gardening, morning-stretch, tai-chi, dancing,
 * gardening, morning-stretch.
 */
const mainFixture = (): MovementEntry[] => [
  entry("2026-09-01", 7, {
    movement: ["morning stretch", "dancing"],
    walk: "river loop",
    bodyText: "- stretch\n- dance",
  }),
  entry("2026-09-02", 7, {
    tags: ["movement:morning-stretch", "exercise:wall-sit", "walk:river-loop"],
  }),
  entry("2026-09-03", 9, { exercise: "wall sit", movement: "gardening" }),
  entry("2026-10-05", 9, {
    movement: ["morning stretch", "swimming"],
    exercise: "band rows",
  }),
  entry("2026-10-06", 12, { tags: ["exercise:wall-sit", "walk:hill-path"] }),
  entry("2026-11-02", 18, { movement: "tai chi", walk: "evening loop" }),
  entry("2026-12-01", 7, { movement: "dancing", tags: ["exercise:band-rows"] }),
  entry("2026-12-02", 12, { tags: ["walk:river-loop", "movement:gardening"] }),
  entry("2026-12-03", 12, { movement: "morning stretch", exercise: "wall sit" }),
  entry("2026-12-10", 12, { movement: true }),
  entry("2026-12-04", 12, {
    title: "Running at the gym",
    bodyText: "ran a marathon then walked home and lifted weights",
    tags: ["running", "gym", "walked"],
  }),
  entry("2026-12-05", 12, {
    private: true,
    movement: "secret-dance",
    tags: ["exercise:secret-sit", "walk:secret-loop"],
  }),
];

// ---------------------------------------------------------------------------
// labels + clock facts
// ---------------------------------------------------------------------------

describe("movement labels and clock facts", () => {
  it("normalizes labels lightly and keeps the writer's words", () => {
    expect(normalizeMovementLabel(" Morning Stretch ")).toBe("morning-stretch");
    expect(normalizeMovementLabel("#river  loop")).toBe("river-loop");
    expect(normalizeMovementLabel("tai_chi")).toBe("tai-chi");
    expect(normalizeMovementLabel("café walk")).toBe("café-walk");
    expect(normalizeMovementLabel("")).toBeNull();
    expect(normalizeMovementLabel("!!!")).toBeNull();
    expect(normalizeMovementLabel("x".repeat(81))).toBeNull();
    expect(normalizeMovementLabel(42)).toBeNull();
    // Near-miss labels are never merged on suspicion, and no label
    // is folded into a canonical kind.
    expect(normalizeMovementLabel("morning stretch")).not.toBe(
      normalizeMovementLabel("stretch"),
    );
    expect(normalizeMovementLabel("jog")).not.toBe(
      normalizeMovementLabel("running"),
    );
    expect(displayMovementLabel("river-loop")).toBe("River loop");
    expect(displayMovementLabel("!!!")).toBe("");
    expect(MOVEMENT_KINDS).toEqual(["movement", "exercise", "walk"]);
  });

  it("bands writing hours and reads weekdays from date keys", () => {
    expect(movementWritingHourBandForHour(0)).toBe("overnight");
    expect(movementWritingHourBandForHour(7)).toBe("early-morning");
    expect(movementWritingHourBandForHour(12)).toBe("midday");
    expect(movementWritingHourBandForHour(18)).toBe("evening");
    expect(movementWritingHourBandForHour(23)).toBe("late-evening");
    expect(movementWritingHourBandForHour(24)).toBe("overnight");
    expect(movementWritingHourBandForHour(-1)).toBe("late-evening");
    expect(movementWeekdayOf("2026-09-01")).toBe(2); // Tuesday
    expect(movementWeekdayOf("2026-12-10")).toBe(4); // Thursday
  });
});

// ---------------------------------------------------------------------------
// extraction: writer-declared only
// ---------------------------------------------------------------------------

describe("extractMovementMarks", () => {
  it("merges movement fields in marked order and deduplicates", () => {
    const marks = extractMovementMarks(
      entry("2026-12-01", 12, {
        movement: ["Morning Stretch", "dancing"],
        movements: ["gardening", "morning-stretch"],
        declaredMovement: "dancing",
        exercise: "wall sit",
        walk: "river loop",
      }),
    );
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field");
    expect(marks.movements).toEqual(["morning-stretch", "dancing", "gardening"]);
    expect(marks.primaryMovement).toBe("morning-stretch");
    expect(marks.exercises).toEqual(["wall-sit"]);
    expect(marks.walks).toEqual(["river-loop"]);
    expect(marks.declaredKinds).toEqual(["movement", "exercise", "walk"]);
  });

  it("honors namespaced tags and ignores bare movement-word tags", () => {
    const marks = extractMovementMarks(
      entry("2026-12-01", 12, {
        tags: [
          "#Movement:Morning Stretch",
          "exercise=wall-sit",
          "WALK: river loop",
          "running",
          "gym",
          "walked",
          "movement-prep",
          "exercised",
        ],
      }),
    );
    expect(marks.source).toBe("tag");
    expect(marks.movements).toEqual(["morning-stretch"]);
    expect(marks.exercises).toEqual(["wall-sit"]);
    expect(marks.walks).toEqual(["river-loop"]);
  });

  it("keeps the three namespaces separate, same spelling included", () => {
    const walkOnly = extractMovementMarks(
      entry("2026-12-01", 12, { tags: ["walk:river-loop"] }),
    );
    expect(walkOnly.walks).toEqual(["river-loop"]);
    expect(walkOnly.movements).toEqual([]);
    expect(walkOnly.exercises).toEqual([]);
    expect(walkOnly.declaredKinds).toEqual(["walk"]);

    const exerciseOnly = extractMovementMarks(
      entry("2026-12-01", 12, { exercise: "wall sit" }),
    );
    expect(exerciseOnly.exercises).toEqual(["wall-sit"]);
    expect(exerciseOnly.movements).toEqual([]);
    expect(exerciseOnly.walks).toEqual([]);

    // The namespace decides: movement:walking is a movement label,
    // and one spelling can live in all three namespaces at once.
    const allThree = extractMovementMarks(
      entry("2026-12-01", 12, {
        tags: ["movement:river-loop", "exercise:river-loop", "walk:river-loop"],
      }),
    );
    expect(allThree.movements).toEqual(["river-loop"]);
    expect(allThree.exercises).toEqual(["river-loop"]);
    expect(allThree.walks).toEqual(["river-loop"]);
    expect(
      extractMovementMarks(entry("2026-12-01", 12, { movement: "walking" }))
        .walks,
    ).toEqual([]);
  });

  it("counts bare marks by kind, and unusable marks by kind", () => {
    const bare = extractMovementMarks(
      entry("2026-12-01", 12, { movement: true, exercise: "wall sit" }),
    );
    expect(bare).toMatchObject({
      isMarked: true,
      bareMark: true,
      bareKinds: ["movement"],
      declaredKinds: ["movement", "exercise"],
      movements: [],
    });
    expect(
      extractMovementMarks(entry("2026-12-01", 12, { tags: ["walk", "exercise"] })),
    ).toMatchObject({
      isMarked: true,
      bareMark: true,
      bareKinds: ["exercise", "walk"],
      source: "tag",
    });
    // A bare mark beside a label in the same namespace is not bare-only.
    const mixed = extractMovementMarks(
      entry("2026-12-01", 12, { tags: ["walk", "walk:river-loop"] }),
    );
    expect(mixed.bareMark).toBe(true);
    expect(mixed.bareKinds).toEqual([]);
    expect(mixed.walks).toEqual(["river-loop"]);

    const unusable = extractMovementMarks(
      entry("2026-12-01", 12, { tags: ["movement:", "exercise:!!!", "walk:"] }),
    );
    expect(unusable.isMarked).toBe(false);
    expect(unusable.invalidMarks).toEqual(["movement", "exercise", "walk"]);
  });

  it("lets an explicit false turn every movement mark off", () => {
    for (const off of [{ movement: false }, { exercise: false }, { walk: false }]) {
      const marks = extractMovementMarks(
        entry("2026-12-01", 12, {
          ...off,
          movements: ["dancing"],
          tags: ["exercise:wall-sit", "walk:river-loop"],
        }),
      );
      expect(marks).toMatchObject({
        isMarked: false,
        source: "explicit-off",
        movements: [],
        exercises: [],
        walks: [],
      });
    }
  });

  it("reads nothing from a private or locked entry", () => {
    for (const extra of [{ private: true }, { locked: true }]) {
      const marks = extractMovementMarks(
        entry("2026-12-01", 12, {
          ...extra,
          movement: "secret-dance",
          tags: ["walk:river-loop"],
        }),
      );
      expect(marks).toMatchObject({
        isMarked: false,
        source: "private",
        withheldPrivate: true,
        movements: [],
      });
    }
  });

  it("never scans title or body, and ignores extra fields", () => {
    const described = entry("2026-12-01", 12, {
      title: "Morning stretch then a river walk",
      bodyText: "danced, gardened, and did wall sits all afternoon",
    }) as MovementEntry & Record<string, unknown>;
    described.durationMinutes = 45;
    described.distanceKm = 5;
    described.steps = 8000;
    described.calories = 300;
    described.heartRate = 120;
    described.intensity = "high";
    expect(isMovementMarkedEntry(described)).toBe(false);
    expect(extractMovementMarks(described).source).toBe("none");

    const marked = entry("2026-12-01", 12, {
      movement: "dancing",
      bodyText: "ran a marathon afterwards",
    }) as MovementEntry & Record<string, unknown>;
    marked.durationMinutes = 45;
    marked.heartRate = 120;
    expect(extractMovementMarks(marked).movements).toEqual(["dancing"]);
    const rendered = JSON.stringify(depthOf([marked]));
    expect(rendered).not.toContain("durationMinutes");
    expect(rendered).not.toContain("heartRate");
    expect(rendered).not.toContain("marathon");
  });

  it("caps per-entry labels in each namespace and counts the extras", () => {
    const marks = extractMovementMarks(
      entry("2026-12-01", 12, {
        movements: Array.from({ length: 20 }, (_, i) => `move-${i}`),
        exercises: Array.from({ length: 14 }, (_, i) => `exercise-${i}`),
        walks: Array.from({ length: 10 }, (_, i) => `walk-${i}`),
      }),
    );
    expect(marks.movements).toHaveLength(16);
    expect(marks.exercises).toHaveLength(12);
    expect(marks.walks).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(8);
  });

  it("builds tags that round-trip through extraction", () => {
    expect(movementTagFor()).toBe("movement");
    expect(movementTagFor("Morning Stretch")).toBe("movement:morning-stretch");
    expect(movementTagFor("!!!")).toBeNull();
    expect(exerciseTagFor("wall sit")).toBe("exercise:wall-sit");
    expect(walkTagFor()).toBe("walk");
    expect(walkTagFor("river loop")).toBe("walk:river-loop");

    const marks = extractMovementMarks(
      entry("2026-12-01", 12, {
        tags: [
          movementTagFor("morning stretch") as string,
          exerciseTagFor("wall sit") as string,
          walkTagFor("river loop") as string,
        ],
      }),
    );
    expect(marks.movements).toEqual(["morning-stretch"]);
    expect(marks.exercises).toEqual(["wall-sit"]);
    expect(marks.walks).toEqual(["river-loop"]);
  });
});

// ---------------------------------------------------------------------------
// profiles, filters, prompts
// ---------------------------------------------------------------------------

describe("movement profiles, filters, and prompts", () => {
  it("profiles writing time without implying a movement", () => {
    const profile = profileMovementEntry(
      entry("2026-12-01", 7, { walk: "river loop" }),
      { timeZone: TZ },
    );
    expect(profile).toMatchObject({
      dateKey: "2026-12-01",
      monthKey: "2026-12",
      year: 2026,
      writingHour: 7,
      writingHourBand: "early-morning",
      isMarked: true,
      movements: [],
      walks: ["river-loop"],
      declaredKinds: ["walk"],
    });
    expect(
      profileMovementEntry(entry("2026-12-01", 7, { private: true, movement: "x" })),
    ).toBeNull();
    const bad = entry("2026-12-01", 7, { movement: "dancing" });
    bad.createdAt = Number.NaN;
    expect(profileMovementEntry(bad)).toBeNull();
  });

  it("profiles text structure with counts only", () => {
    expect(profileMovementText("")).toMatchObject({
      words: 0,
      shape: "empty",
      lengthBand: "empty",
    });
    expect(profileMovementText("one line")).toMatchObject({
      words: 2,
      shape: "single-line",
      lengthBand: "note",
    });
    const list = profileMovementText("- stretch\n- [x] dance\n- [ ] garden");
    expect(list).toMatchObject({
      listLines: 3,
      checklistLines: 2,
      checkedLines: 1,
      shape: "list",
    });
    expect(profileMovementText("word ".repeat(500))).toMatchObject({
      words: 500,
      lengthBand: "long",
    });
  });

  it("filters by declared label per namespace, never private entries", () => {
    const entries = mainFixture();
    const stretch = filterMovementEntries(entries, "Morning Stretch", {
      timeZone: TZ,
    });
    expect(stretch.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-10-05",
      "2026-12-03",
    ]);
    const wallSits = filterExerciseEntries(entries, "wall-sit", { timeZone: TZ });
    expect(wallSits.map((p) => p.dateKey)).toEqual([
      "2026-09-02",
      "2026-09-03",
      "2026-10-06",
      "2026-12-03",
    ]);
    const river = filterWalkEntries(entries, "River Loop", { timeZone: TZ });
    expect(river.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-12-02",
    ]);
    // The same spelling in another namespace does not match.
    expect(filterMovementEntries(entries, "river-loop", { timeZone: TZ })).toEqual([]);
    expect(filterWalkEntries(entries, "wall-sit", { timeZone: TZ })).toEqual([]);
    expect(filterMovementEntries(entries, "secret-dance")).toEqual([]);
    expect(filterMovementEntries(entries, "!!!")).toEqual([]);
  });

  it("chooses prompts deterministically, with plain copy", () => {
    const prompt = movementPromptForDate("2026-12-10");
    expect(prompt).not.toBeNull();
    expect(movementPromptForDate("2026-12-10")).toEqual(prompt);
    expect(movementPromptForDate("2026-13-40")).toBeNull();
    expect(movementPromptForDate("not-a-date")).toBeNull();
    expect(new Set(MOVEMENT_PROMPTS.map((p) => p.id)).size).toBe(
      MOVEMENT_PROMPTS.length,
    );
    for (const p of MOVEMENT_PROMPTS) expect(p.text).not.toMatch(BANNED_COPY);
  });
});

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

describe("movementDepth aggregate", () => {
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
      movementEntries: 8,
      exerciseEntries: 6,
      walkEntries: 5,
      bareOnlyEntries: 1,
      multiKindEntries: 9,
      markedShare: 0.9091,
      markedDays: 10,
      firstMarkedDay: "2026-09-01",
      lastMarkedDay: "2026-12-10",
      markedSpanDays: 100,
      distinctMovements: 5,
      distinctExercises: 2,
      distinctWalks: 3,
    });
    expect(depth.label).toContain("10 of 11 readable entries");
    expect(depth.label).toContain("counted by existence only");
    expect(depth.disclaimer).toBe(MOVEMENT_DEPTH_DISCLAIMER);
    // Nothing private leaks anywhere in the result.
    expect(JSON.stringify(depth)).not.toContain("secret");
  });

  it("traces each movement with shares, pairings, and returns", () => {
    const depth = depthOf(mainFixture());
    expect(depth.movements.map((t) => t.movement)).toEqual([
      "morning-stretch",
      "dancing",
      "gardening",
      "swimming",
      "tai-chi",
    ]);
    const stretch = depth.movements[0];
    expect(stretch).toMatchObject({
      label: "Morning stretch",
      entries: 4,
      primaryEntries: 4,
      days: 4,
      shareOfMarked: 0.4,
      shareOfMovementEntries: 0.5,
      firstDay: "2026-09-01",
      lastDay: "2026-12-03",
      spanDays: 93,
      daysSinceLast: 7,
      activeMonths: 3,
      years: [2026],
      returns: 2,
      longestQuietDays: 58,
    });
    expect(stretch.exercises).toEqual([
      { label: "wall-sit", entries: 2 },
      { label: "band-rows", entries: 1 },
    ]);
    expect(stretch.walks).toEqual([{ label: "river-loop", entries: 2 }]);
    expect(stretch.pairedMovements).toEqual([
      { label: "dancing", entries: 1 },
      { label: "swimming", entries: 1 },
    ]);
    expect(stretch.weekdayCounts.reduce((a, b) => a + b, 0)).toBe(4);
    expect(
      stretch.writingHourBands.reduce((sum, band) => sum + band.entries, 0),
    ).toBe(4);

    const dancing = depth.movements[1];
    expect(dancing).toMatchObject({ entries: 2, primaryEntries: 1, days: 2 });
  });

  it("describes breadth as spread of marks, not a grade", () => {
    const depth = depthOf(mainFixture());
    expect(depth.breadth).toEqual({
      distinctMovements: 5,
      mentions: 10,
      mentionsPerMovementEntry: 1.25,
      mostDeclaredMovement: {
        movement: "morning-stretch",
        entries: 4,
        shareOfMentions: 0.4,
      },
      breadthEquivalentMovements: 3.85,
      singleEntryMovements: 2,
      multiDayMovements: 3,
    });
  });

  it("traces exercises and walks in their own namespaces", () => {
    const depth = depthOf(mainFixture());
    expect(depth.exercises.map((t) => t.exercise)).toEqual([
      "wall-sit",
      "band-rows",
    ]);
    expect(depth.exercises[0]).toMatchObject({
      label: "Wall sit",
      entries: 4,
      primaryEntries: 4,
      days: 4,
      shareOfExerciseEntries: 0.6667,
      movements: [
        { label: "morning-stretch", entries: 2 },
        { label: "gardening", entries: 1 },
      ],
      walks: [
        { label: "hill-path", entries: 1 },
        { label: "river-loop", entries: 1 },
      ],
    });
    expect(depth.walks.map((t) => t.walk)).toEqual([
      "river-loop",
      "hill-path",
      "evening-loop",
    ]);
    expect(depth.walks[0]).toMatchObject({
      label: "River loop",
      entries: 3,
      primaryEntries: 3,
      days: 3,
      shareOfWalkEntries: 0.6,
      movements: [
        { label: "morning-stretch", entries: 2 },
        { label: "dancing", entries: 1 },
        { label: "gardening", entries: 1 },
      ],
      exercises: [{ label: "wall-sit", entries: 1 }],
    });
  });

  it("counts which namespaces were declared together", () => {
    const depth = depthOf(mainFixture());
    expect(depth.kindCombinations).toEqual([
      { kinds: ["movement", "exercise"], entries: 4, share: 0.4 },
      { kinds: ["movement", "walk"], entries: 3, share: 0.3 },
      { kinds: ["exercise", "walk"], entries: 1, share: 0.1 },
      { kinds: ["movement"], entries: 1, share: 0.1 },
      { kinds: ["movement", "exercise", "walk"], entries: 1, share: 0.1 },
    ]);
    expect(
      depth.kindCombinations.reduce((sum, row) => sum + row.entries, 0),
    ).toBe(depth.markedEntries);
  });

  it("describes the primary-movement sequence, routes, pairs, and runs", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sequence).toMatchObject({
      sequenceEntries: 8,
      transitions: 7,
      stays: 1,
      changes: 6,
      sameDayChanges: 0,
      returnsAfterElsewhere: 3,
      distinctPrimaryMovements: 4,
      coDeclaredEntries: 2,
      pairsOmitted: 0,
      routesOmitted: 0,
    });
    expect(depth.sequence.pairs).toEqual([
      {
        movements: ["dancing", "morning-stretch"],
        entries: 1,
        days: 1,
        firstDay: "2026-09-01",
        lastDay: "2026-09-01",
      },
      {
        movements: ["morning-stretch", "swimming"],
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
      },
    ]);
    expect(depth.sequence.longestRun).toEqual({
      movement: "morning-stretch",
      entries: 2,
      firstDay: "2026-09-01",
      lastDay: "2026-09-02",
    });
    expect(depth.sequence.currentRun).toEqual({
      movement: "morning-stretch",
      entries: 1,
      firstDay: "2026-12-03",
      lastDay: "2026-12-03",
    });
    expect(
      depth.sequence.routes.find(
        (r) => r.from === "gardening" && r.to === "morning-stretch",
      ),
    ).toMatchObject({ transitions: 2, sameDayTransitions: 0 });
  });

  it("counts same-day primary changes as same-day transitions", () => {
    const depth = depthOf([
      entry("2026-12-01", 8, { movement: "dancing" }),
      entry("2026-12-01", 13, { movement: "gardening" }),
      entry("2026-12-02", 13, { movement: "gardening" }),
    ]);
    expect(depth.sequence).toMatchObject({
      transitions: 2,
      stays: 1,
      changes: 1,
      sameDayChanges: 1,
    });
    expect(
      depth.sequence.routes.find((r) => r.from === "dancing"),
    ).toMatchObject({ transitions: 1, sameDayTransitions: 1 });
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
      movementEntries: 3,
      exerciseEntries: 2,
      walkEntries: 2,
      days: 3,
      distinctMovements: 3,
      distinctExercises: 1,
      distinctWalks: 1,
      newMovements: ["morning-stretch", "dancing", "gardening"],
      newMovementsOmitted: 0,
    });
    expect(depth.months[1]).toMatchObject({
      markedEntries: 2,
      movementEntries: 1,
      newMovements: ["swimming"],
    });
    expect(depth.months[3]).toMatchObject({
      markedEntries: 4,
      movementEntries: 3,
      distinctMovements: 3,
      newMovements: [],
    });
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0]).toMatchObject({
      year: 2026,
      markedEntries: 10,
      distinctMovements: 5,
      distinctExercises: 2,
      distinctWalks: 3,
    });

    expect(depth.windowDays).toBe(30);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 4,
      movementEntries: 3,
      exerciseEntries: 2,
      walkEntries: 1,
      days: 4,
      distinctMovements: 3,
      newMovements: [],
    });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-10-12",
      endDay: "2026-11-10",
      markedEntries: 1,
      movementEntries: 1,
      distinctMovements: 1,
      newMovements: ["tai-chi"],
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
    expect(depth.returnCount).toBe(4);
    expect(depth.returns).toEqual([
      {
        movement: "morning-stretch",
        returnedOn: "2026-12-03",
        previousDay: "2026-10-05",
        quietDays: 58,
      },
      {
        movement: "gardening",
        returnedOn: "2026-12-02",
        previousDay: "2026-09-03",
        quietDays: 89,
      },
      {
        movement: "dancing",
        returnedOn: "2026-12-01",
        previousDay: "2026-09-01",
        quietDays: 90,
      },
      {
        movement: "morning-stretch",
        returnedOn: "2026-10-05",
        previousDay: "2026-09-02",
        quietDays: 32,
      },
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 60 }).returnCount).toBe(2);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).returnCount).toBe(0);
  });

  it("gates observations on sample size and keeps copy plain", () => {
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThan(0);
    expect(depth.observations.length).toBeLessThanOrEqual(6);
    expect(depth.observations.join(" ")).toContain(
      "most frequently declared movement label",
    );
    expect(depth.observations.join(" ")).toContain(
      "most frequently declared exercise label",
    );
    expect(depth.observations.join(" ")).toContain(
      "most frequently declared walk label",
    );
    expect(depth.observations.join(" ")).toContain("not a preference");
    for (const observation of depth.observations) {
      expect(observation).not.toMatch(BANNED_COPY);
    }
    expect(depth.label).not.toMatch(BANNED_COPY);
    expect(depth.disclaimer).not.toMatch(BANNED_COPY);

    const thin = depthOf([
      entry("2026-12-01", 12, { movement: "dancing", walk: "river loop" }),
      entry("2026-12-02", 12, { movement: "dancing", walk: "river loop" }),
    ]);
    expect(thin.observations).toEqual([]);
  });

  it("caps shown traces and profiles, counting what is omitted", () => {
    const depth = depthOf(mainFixture(), {
      maxMovements: 2,
      maxLabels: 1,
      maxProfiles: 3,
    });
    expect(depth.movements.map((t) => t.movement)).toEqual([
      "morning-stretch",
      "dancing",
    ]);
    expect(depth.movementsOmitted).toBe(3);
    expect(depth.exercises).toHaveLength(1);
    expect(depth.exercisesOmitted).toBe(1);
    expect(depth.walks).toHaveLength(1);
    expect(depth.walksOmitted).toBe(2);
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-03",
      "2026-12-04",
      "2026-12-10",
    ]);
    expect(depth.profilesOmitted).toBe(8);

    const none = depthOf(mainFixture(), { maxProfiles: 0, maxMovements: 0 });
    expect(none.profiles).toEqual([]);
    expect(none.profilesOmitted).toBe(11);
    expect(none.movements).toEqual([]);
    expect(none.movementsOmitted).toBe(5);
    expect(none.distinctMovements).toBe(5);
  });

  it("handles empty and unmarked input plainly", () => {
    const empty = depthOf([]);
    expect(empty).toMatchObject({
      totalEntries: 0,
      readableEntries: 0,
      markedEntries: 0,
      distinctMovements: 0,
      distinctExercises: 0,
      distinctWalks: 0,
      firstMarkedDay: null,
      markedSpanDays: 0,
      medianMarkedWords: null,
      observations: [],
      kindCombinations: [],
    });
    expect(empty.label).toContain("No movement, exercise, or walk marks declared");
    expect(empty.breadth.mostDeclaredMovement).toBeNull();
    expect(empty.breadth.breadthEquivalentMovements).toBeNull();
    expect(empty.sequence.longestRun).toBeNull();

    const unmarked = depthOf([
      entry("2026-12-01", 12, { bodyText: "ran walked danced at the gym" }),
    ]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.unmarkedEntries).toBe(1);
    expect(unmarked.label).toContain("No movement, exercise, or walk marks declared");
  });

  it("counts invalid, future, and explicit-off entries in the label", () => {
    const bad = entry("2026-12-01", 12, { movement: "dancing" });
    bad.createdAt = Number.NaN;
    const depth = depthOf([
      bad,
      entry("2026-12-20", 12, { movement: "dancing" }),
      entry("2026-12-02", 12, { walk: false, tags: ["movement:dancing"] }),
      entry("2026-12-03", 12, { tags: ["movement:", "exercise:!!!"] }),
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
      { mark: "exercise", count: 1 },
      { mark: "movement", count: 1 },
    ]);
    expect(depth.label).toContain("unusable timestamp");
    expect(depth.label).toContain("dated after today");
    expect(depth.movements[0].daysSinceLast).toBe(-10);
  });

  it("counts duplicate declarations on one entry once", () => {
    const depth = depthOf([
      entry("2026-12-01", 12, {
        movement: ["dancing", "Dancing"],
        declaredMovements: ["dancing"],
        tags: ["movement:dancing", "walk:river-loop", "walk:river-loop"],
      }),
    ]);
    expect(depth.movementEntries).toBe(1);
    expect(depth.breadth.mentions).toBe(1);
    expect(depth.movements[0].entries).toBe(1);
    expect(depth.walkEntries).toBe(1);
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
    const lateUtc = entry("2026-12-10", 2, { walk: "river loop" });
    const depth = movementDepth([lateUtc], {
      today: TODAY,
      timeZone: "America/New_York",
    });
    expect(depth.firstMarkedDay).toBe("2026-12-09");
    expect(depth.profiles[0]).toMatchObject({
      dateKey: "2026-12-09",
      writingHour: 21,
      writingHourBand: "evening",
      movements: [],
      walks: ["river-loop"],
    });
  });

  it("falls back plainly for a bad today or time zone", () => {
    const depth = movementDepth(mainFixture(), {
      today: "2026-13-99",
      timeZone: "Not/AZone",
    });
    expect(depth.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(depth.markedEntries).toBe(10);

    const keptToday = movementDepth(mainFixture(), {
      today: TODAY,
      timeZone: "Not/AZone",
    });
    expect(keptToday.today).toBe(TODAY);
    expect(keptToday.markedEntries).toBe(10);
  });

  it("renders a chart and text with descriptive copy only", () => {
    const depth = depthOf(mainFixture());
    const chart = movementDepthChart(depth);
    expect(chart.label).toContain("8 entries declaring a movement");
    expect(chart.maxEntries).toBe(4);
    expect(chart.bars[0]).toEqual({
      movement: "morning-stretch",
      label: "Morning stretch",
      entries: 4,
      days: 4,
      width: 1,
    });
    expect(chart.bars[1].width).toBe(0.5);
    expect(chart.label).not.toMatch(BANNED_COPY);

    const text = movementDepthText(depth);
    expect(text).toContain(
      "Morning stretch (morning-stretch): 4 entries on 4 days",
    );
    expect(text).toContain("Declared exercise labels: wall-sit 4");
    expect(text).toContain("Declared walk labels: river-loop 3");
    expect(text).toContain("Primary movement label in entry order");
    expect(text.endsWith(MOVEMENT_DEPTH_DISCLAIMER)).toBe(true);
    expect(text).not.toMatch(BANNED_COPY);

    const emptyChart = movementDepthChart(depthOf([]));
    expect(emptyChart).toEqual({
      label: "No declared movement labels.",
      maxEntries: 0,
      bars: [],
    });
  });
});
