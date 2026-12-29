/*
 * Wave 15 lane 7 tests: gratitude depth (gratitudeDepth.ts).
 * Anchors: an entry counts as gratitude ONLY when the writer marked
 * it (field, named subjects, bare/namespaced tags, gratitude method
 * or prompt id) — body text is never scanned for thanks, an explicit
 * `gratitude: false` overrides every mark, subjects are the writer's
 * own tag words (never inferred or merged), counts are descriptive
 * only (no score/rating/rank anywhere, mood co-tags claim no link),
 * no streak or schedule framing, and private entries count by
 * existence but are never read or counted as gratitude, with every
 * exclusion stated.
 */
import { describe, expect, it } from "vitest";
import {
  GRATITUDE_DEPTH_DISCLAIMER,
  GRATITUDE_METHOD_IDS,
  GRATITUDE_PROMPT_IDS,
  extractGratitudeMarks,
  gratitudeDepth,
  gratitudeDepthChart,
  gratitudeDepthText,
  gratitudeTagFor,
  isGratitudeEntry,
  isGratitudeMethodId,
  isGratitudePromptId,
  profileGratitudeEntry,
  profileGratitudeText,
  type GratitudeEntry,
} from "../src/journal/gratitudeDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<GratitudeEntry> = {}): GratitudeEntry => ({
  id: `grat-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: GratitudeEntry[], options = {}) =>
  gratitudeDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six marked gratitude entries, one unmarked entry full of thank-you
 * words, one private entry, one future entry. Hand-counted below.
 */
const mainFixture = (): GratitudeEntry[] => [
  entry("2026-11-02", {
    tags: ["gratitude:mom", "gratitude:coffee"],
    bodyText:
      "- Mom called just to talk\n- Coffee was hot and strong\n- The bus came on time",
  }),
  entry("2026-11-03", {
    methodId: "gratitude-specific-three",
    tags: ["mood:calm"],
    bodyText: "Sunlight on the kitchen floor this morning. It stayed a while.",
  }),
  entry("2026-11-09", {
    gratitude: true,
    gratitudeFor: ["Mom", "my knees"],
    bodyText: "Dear Mom,\n\nThank you for the ride and the soup.\n\nWith gratitude",
  }),
  entry("2026-11-16", {
    bodyText: "Thank you thank you I am so grateful for everything today",
  }),
  entry("2026-11-20", {
    tags: ["thanks:coffee", "prompt:gratitude-1", "mood:calm", "energy:steady"],
    bodyText: "- Coffee again, still good\n- Quiet house",
  }),
  entry("2026-12-01", { tags: ["gratitude"], bodyText: "" }),
  entry("2026-12-05", {
    promptId: "grat2-person-1",
    tags: ["gratitude:mom", "gratitude:coffee", "mood:bright"],
    bodyText:
      "Mom fixed the sink without being asked. Coffee after. What else could a day hold?",
  }),
  entry("2026-12-06", {
    private: true,
    locked: true,
    tags: ["gratitude:mom"],
    bodyText: "secret thanks never read",
  }),
  entry("2026-12-20", { tags: ["gratitude"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|overdue|at risk|behind schedule|you should|healthier|lost your/i;

// ---------------------------------------------------------------------------
// writer-marked identification
// ---------------------------------------------------------------------------

describe("extractGratitudeMarks", () => {
  it("marks by field, subjects, bare tag, method, and prompt", () => {
    expect(extractGratitudeMarks(entry("2026-11-02", { gratitude: true })).sources)
      .toEqual(["field"]);
    expect(
      extractGratitudeMarks(entry("2026-11-02", { gratitudeFor: "mom" })).sources,
    ).toEqual(["subject"]);
    expect(
      extractGratitudeMarks(entry("2026-11-02", { tags: ["#thankful"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractGratitudeMarks(entry("2026-11-02", { tags: ["thanks"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractGratitudeMarks(entry("2026-11-02", { methodId: "gratitude" })).sources,
    ).toEqual(["method"]);
    expect(
      extractGratitudeMarks(entry("2026-11-02", { tags: ["prompt:grat-1"] }))
        .sources,
    ).toEqual(["prompt"]);
  });

  it("never marks from body or title text", () => {
    const unmarked = entry("2026-11-02", {
      title: "Gratitude",
      bodyText: "Thank you, I am grateful and thankful for everything.",
    });
    expect(isGratitudeEntry(unmarked)).toBe(false);
    expect(extractGratitudeMarks(unmarked).sources).toEqual([]);
  });

  it("normalizes and deduplicates subjects without merging distinct words", () => {
    const marks = extractGratitudeMarks(
      entry("2026-11-02", {
        gratitudeFor: ["Mom", "mom", "mother"],
        tags: ["thankful-for:My Knees", "gratitude=coffee"],
      }),
    );
    expect(marks.subjects).toEqual(["mom", "mother", "my-knees", "coffee"]);
  });

  it("explicit gratitude:false overrides every other mark", () => {
    const marks = extractGratitudeMarks(
      entry("2026-11-02", {
        gratitude: false,
        gratitudeFor: ["mom"],
        tags: ["gratitude", "gratitude:coffee"],
        methodId: "gratitude",
      }),
    );
    expect(marks.isGratitude).toBe(false);
    expect(marks.sources).toEqual([]);
    expect(marks.subjects).toEqual([]);
  });

  it("unknown methods and prompts do not mark, but are recorded", () => {
    const marks = extractGratitudeMarks(
      entry("2026-11-02", {
        methodId: "morning-free-writing",
        promptId: "today-1",
      }),
    );
    expect(marks.isGratitude).toBe(false);
    expect(marks.methodId).toBe("morning-free-writing");
    expect(marks.methodIsGratitude).toBe(false);
    expect(marks.promptIds).toEqual(["today-1"]);
    expect(marks.gratitudePromptIds).toEqual([]);
  });

  it("letter methods, including the thank-you letter, do not mark alone", () => {
    expect(isGratitudeMethodId("letter-thank-you")).toBe(false);
    expect(
      isGratitudeEntry(entry("2026-11-02", { methodId: "letter-thank-you" })),
    ).toBe(false);
    // The writer's own mark can still count such an entry.
    expect(
      isGratitudeEntry(
        entry("2026-11-02", { methodId: "letter-thank-you", tags: ["gratitude"] }),
      ),
    ).toBe(true);
  });

  it("states unusable marks instead of dropping them silently", () => {
    const marks = extractGratitudeMarks(
      entry("2026-11-02", {
        gratitudeFor: ["!!!"],
        tags: ["gratitude:", "method:"],
      }),
    );
    expect(marks.isGratitude).toBe(false);
    expect(marks.invalidTags).toEqual([
      "gratitudeFor (field)",
      "gratitude:",
      "method:",
    ]);
  });

  it("withholds private entries even when marks are passed in", () => {
    const marks = extractGratitudeMarks(
      entry("2026-11-02", {
        private: true,
        gratitude: true,
        tags: ["gratitude:mom"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.isGratitude).toBe(false);
    expect(marks.subjects).toEqual([]);
  });

  it("derives the method and prompt banks from the authored catalogs", () => {
    expect(GRATITUDE_METHOD_IDS).toEqual([
      "gratitude",
      "gratitude-specific-three",
      "gratitude-person-exact-help",
      "gratitude-then-and-now",
      "gratitude-hard-day",
    ]);
    for (const id of ["grat-1", "grat2-hard-1", "gratitude-5"]) {
      expect(GRATITUDE_PROMPT_IDS).toContain(id);
      expect(isGratitudePromptId(id)).toBe(true);
    }
    expect(isGratitudePromptId("today-1")).toBe(false);
  });

  it("builds storable tags", () => {
    expect(gratitudeTagFor()).toBe("gratitude");
    expect(gratitudeTagFor("My Mom")).toBe("gratitude:my-mom");
    expect(gratitudeTagFor("!!!")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// per-entry profile
// ---------------------------------------------------------------------------

describe("profileGratitudeText / profileGratitudeEntry", () => {
  it("counts list items and their lengths", () => {
    const profile = profileGratitudeText(
      "- Mom called just to talk\n- Coffee was hot and strong\n- The bus came on time",
    );
    expect(profile.words).toBe(15);
    expect(profile.listItems).toBe(3);
    expect(profile.itemWords).toEqual([5, 5, 5]);
    expect(profile.meanItemWords).toBe(5);
    expect(profile.shapes).toEqual(["itemized"]);
  });

  it("recognizes letter and question-closing shapes structurally", () => {
    expect(
      profileGratitudeText("Dear Mom,\n\nThank you for the soup.\n\nWith gratitude")
        .shapes,
    ).toEqual(["multi-paragraph", "letter-shaped"]);
    const closing = profileGratitudeText("Coffee after. What else could a day hold?");
    expect(closing.questions).toBe(1);
    expect(closing.shapes).toEqual(["single-line", "question-closing"]);
  });

  it("profiles only marked, non-private entries", () => {
    expect(
      profileGratitudeEntry(entry("2026-11-02", { tags: ["gratitude"] })).profile,
    ).not.toBeNull();
    expect(profileGratitudeEntry(entry("2026-11-02")).profile).toBeNull();
    const priv = profileGratitudeEntry(
      entry("2026-11-02", { private: true, tags: ["gratitude"] }),
    );
    expect(priv.profile).toBeNull();
    expect(priv.withheldPrivate).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

describe("gratitudeDepth aggregate", () => {
  it("counts marked entries, days, words, and exclusions exactly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.entriesInRange).toBe(8);
    expect(depth.countedEntries).toBe(7);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.gratitudeEntries).toBe(6);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.gratitudeShare).toBe(0.8571);
    expect(depth.gratitudeDays).toBe(6);
    expect(depth.firstGratitudeDay).toBe("2026-11-02");
    expect(depth.lastGratitudeDay).toBe("2026-12-05");
    expect(depth.spanDays).toBe(34);
    expect(depth.totalWords).toBe(59);
    expect(depth.meanWords).toBe(9.83);
    expect(depth.medianWords).toBe(11.5);
    expect(depth.minWords).toBe(0);
    expect(depth.maxWords).toBe(15);
    expect(depth.emptyEntries).toBe(1);
    expect(depth.disclaimer).toBe(GRATITUDE_DEPTH_DISCLAIMER);
    expect(depth.label).toBe(
      "6 writer-marked gratitude entries on 6 days, 59 words, 3 named subjects. " +
        "1 private entry excluded unread. 1 future-dated entry excluded.",
    );
  });

  it("breaks down mark sources, length bands, items, and shapes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sourceCounts).toEqual([
      { source: "field", entries: 1 },
      { source: "subject", entries: 4 },
      { source: "tag", entries: 1 },
      { source: "method", entries: 1 },
      { source: "prompt", entries: 2 },
    ]);
    expect(depth.lengthBands.map((b) => [b.key, b.entries])).toEqual([
      ["empty", 1],
      ["1-25", 5],
      ["26-75", 0],
      ["76-150", 0],
      ["151-300", 0],
      ["301+", 0],
    ]);
    expect(depth.itemizedEntries).toBe(2);
    expect(depth.itemizedShare).toBe(0.3333);
    expect(depth.totalListItems).toBe(5);
    expect(depth.meanItemsPerItemizedEntry).toBe(2.5);
    expect(depth.itemCountDistribution).toEqual([
      { items: "0", entries: 4, share: 0.6667 },
      { items: "1", entries: 0, share: 0 },
      { items: "2", entries: 1, share: 0.1667 },
      { items: "3", entries: 1, share: 0.1667 },
      { items: "4+", entries: 0, share: 0 },
    ]);
    expect(depth.shapes.map((s) => [s.shape, s.entries])).toEqual([
      ["itemized", 2],
      ["single-line", 2],
      ["letter-shaped", 1],
      ["multi-paragraph", 1],
      ["question-closing", 1],
    ]);
  });

  it("traces named subjects, recurrence, and co-occurrence", () => {
    const depth = depthOf(mainFixture());
    expect(depth.subjectTaggedEntries).toBe(4);
    expect(depth.subjectUntaggedEntries).toBe(2);
    expect(depth.distinctSubjects).toBe(3);
    expect(depth.subjectsNamedOnce).toBe(1);
    expect(depth.recurringSubjects).toBe(2);
    expect(depth.subjects.map((s) => s.label)).toEqual([
      "coffee",
      "mom",
      "my-knees",
    ]);
    const mom = depth.subjects[1];
    expect(mom.entries).toBe(3);
    expect(mom.days).toBe(3);
    expect(mom.share).toBe(0.75);
    expect(mom.firstSeen).toBe("2026-11-02");
    expect(mom.lastSeen).toBe("2026-12-05");
    expect(mom.longestGapDays).toBe(26);
    expect(mom.returnsAfterQuiet).toBe(0);
    expect(depth.subjectCoOccurrence).toEqual([
      { first: "coffee", second: "mom", count: 2 },
      { first: "mom", second: "my-knees", count: 1 },
    ]);
  });

  it("counts methods, prompts, and mood/energy co-tags descriptively", () => {
    const depth = depthOf(mainFixture());
    expect(depth.methodTaggedEntries).toBe(1);
    expect(depth.methods).toEqual([
      {
        methodId: "gratitude-specific-three",
        name: "Three specific things",
        entries: 1,
        share: 0.1667,
        firstSeen: "2026-11-03",
        lastSeen: "2026-11-03",
      },
    ]);
    expect(depth.promptTaggedEntries).toBe(2);
    expect(depth.prompts.map((p) => [p.promptId, p.isGratitudePrompt])).toEqual([
      ["grat2-person-1", true],
      ["gratitude-1", true],
    ]);
    expect(depth.moodTaggedEntries).toBe(3);
    expect(depth.moodCoTags).toEqual([
      { label: "calm", entries: 2, share: 0.6667 },
      { label: "bright", entries: 1, share: 0.3333 },
    ]);
    expect(depth.energyCoTags).toEqual([
      { label: "steady", entries: 1, share: 1 },
    ]);
  });

  it("builds contiguous monthly periods with private counts stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.periods.map((p) => p.key)).toEqual(["2026-11", "2026-12"]);
    const [nov, dec] = depth.periods;
    expect(nov).toMatchObject({
      entries: 5,
      countedEntries: 5,
      privateEntries: 0,
      gratitudeEntries: 4,
      gratitudeDays: 4,
      words: 44,
      meanWords: 11,
      itemizedEntries: 2,
      subjectTaggedEntries: 3,
      distinctSubjects: 3,
    });
    expect(dec).toMatchObject({
      entries: 3,
      countedEntries: 2,
      privateEntries: 1,
      gratitudeEntries: 2,
      gratitudeDays: 2,
      words: 15,
      meanWords: 7.5,
      itemizedEntries: 0,
      subjectTaggedEntries: 1,
      distinctSubjects: 2,
    });
  });

  it("compares earlier and later halves descriptively when gated in", () => {
    const depth = depthOf(mainFixture());
    expect(depth.comparison).toEqual({
      splitDate: "2026-11-19",
      earlierEntries: 3,
      laterEntries: 3,
      earlierMeanWords: 12.67,
      laterMeanWords: 7,
      earlierItemizedShare: 0.3333,
      laterItemizedShare: 0.3333,
      earlierSubjectTaggedShare: 0.6667,
      laterSubjectTaggedShare: 0.6667,
      earlierMeanSubjects: 1.33,
      laterMeanSubjects: 1,
    });
  });

  it("counts a subject named again after a quiet stretch as a return", () => {
    const entries = [
      entry("2026-01-05", { tags: ["gratitude:river"] }),
      entry("2026-03-01", { tags: ["gratitude:river"] }),
    ];
    const depth = depthOf(entries);
    expect(depth.subjects[0].longestGapDays).toBe(55);
    expect(depth.subjects[0].returnsAfterQuiet).toBe(1);
    const wide = depthOf(entries, { subjectReturnQuietDays: 90 });
    expect(wide.subjects[0].returnsAfterQuiet).toBe(0);
  });

  it("gates the mood co-tag observation and claims no link", () => {
    const entries = Array.from({ length: 5 }, (_, i) =>
      entry(`2026-11-0${i + 1}`, { tags: ["gratitude", "mood:calm"] }),
    );
    const depth = depthOf(entries);
    const moodObs = depth.observations.find((o) => o.includes("mood word"));
    expect(moodObs).toContain("no link between the practice and the word is claimed");
    // Below the gate, no mood observation is dressed up as a pattern.
    const small = depthOf(mainFixture());
    expect(small.observations.some((o) => o.includes("mood word"))).toBe(false);
  });

  it("caps shown profiles and subjects while totals cover everything", () => {
    const depth = depthOf(mainFixture(), { maxProfiles: 2, maxSubjects: 1 });
    expect(depth.profiles).toHaveLength(2);
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-01",
      "2026-12-05",
    ]);
    expect(depth.truncatedProfiles).toBe(4);
    expect(depth.subjects).toHaveLength(1);
    expect(depth.truncatedSubjects).toBe(2);
    expect(depth.gratitudeEntries).toBe(6);
    expect(depth.distinctSubjects).toBe(3);
  });

  it("honors range bounds, inverted bounds, and dateless entries", () => {
    const ranged = depthOf(mainFixture(), {
      from: "2026-11-15",
      to: "2026-11-30",
    });
    expect(ranged.entriesInRange).toBe(2);
    expect(ranged.gratitudeEntries).toBe(1);
    expect(ranged.periods.map((p) => p.key)).toEqual(["2026-11"]);

    const inverted = depthOf(mainFixture(), {
      from: "2026-12-01",
      to: "2026-11-01",
    });
    expect(inverted.entriesInRange).toBe(0);
    expect(inverted.gratitudeEntries).toBe(0);
    expect(inverted.periods).toEqual([]);

    const dateless = depthOf([
      { ...entry("2026-11-02", { tags: ["gratitude"] }), createdAt: Number.NaN },
    ]);
    expect(dateless.invalidEntries).toBe(1);
    expect(dateless.gratitudeEntries).toBe(0);
    expect(dateless.label).toContain("unusable date excluded");
  });

  it("handles empty input and a range with no marks", () => {
    const empty = depthOf([]);
    expect(empty.from).toBeNull();
    expect(empty.gratitudeEntries).toBe(0);
    expect(empty.gratitudeShare).toBe(0);
    expect(empty.periods).toEqual([]);
    expect(empty.comparison).toBeNull();
    expect(empty.observations[0]).toContain("nothing marked as gratitude");

    const unmarked = depthOf([entry("2026-11-02"), entry("2026-11-03")]);
    expect(unmarked.gratitudeEntries).toBe(0);
    expect(unmarked.unmarkedEntries).toBe(2);
    expect(unmarked.observations[0]).toContain("say nothing either way");
  });

  it("is order-independent and timezone-aware", () => {
    const fixture = mainFixture();
    const shuffled = [...fixture].reverse();
    expect(depthOf(shuffled).subjects).toEqual(depthOf(fixture).subjects);
    expect(depthOf(shuffled).label).toBe(depthOf(fixture).label);

    // 2026-11-03T02:00Z is still 2026-11-02 in New York.
    const lateNight: GratitudeEntry = {
      ...entry("2026-11-03", { tags: ["gratitude"] }),
      createdAt: Date.UTC(2026, 10, 3, 2),
      updatedAt: Date.UTC(2026, 10, 3, 2),
    };
    expect(depthOf([lateNight]).firstGratitudeDay).toBe("2026-11-02");
  });

  it("contains no score, rating, or rank anywhere in the result", () => {
    const depth = depthOf(mainFixture());
    const keys: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) {
          keys.push(key);
          walk(child);
        }
      }
    };
    walk(depth);
    expect(keys.filter((k) => /score|rating|rank|grade|level/i.test(k))).toEqual([]);
    const copy = [depth.label, depth.disclaimer, ...depth.observations].join(" ");
    expect(copy).not.toMatch(BANNED_COPY);
  });
});

// ---------------------------------------------------------------------------
// chart + text
// ---------------------------------------------------------------------------

describe("gratitudeDepthChart / gratitudeDepthText", () => {
  it("builds monthly points, subject bars, and item bars", () => {
    const chart = gratitudeDepthChart(depthOf(mainFixture()));
    expect(chart.points).toEqual([
      {
        month: "2026-11",
        x: 0,
        gratitudeEntries: 4,
        gratitudeDays: 4,
        meanWords: 11,
        itemizedEntries: 2,
      },
      {
        month: "2026-12",
        x: 1,
        gratitudeEntries: 2,
        gratitudeDays: 2,
        meanWords: 7.5,
        itemizedEntries: 0,
      },
    ]);
    expect(chart.subjects).toEqual([
      { label: "coffee", entries: 3 },
      { label: "mom", entries: 3 },
      { label: "my-knees", entries: 1 },
    ]);
    expect(chart.itemCounts.map((b) => b.entries)).toEqual([4, 0, 1, 1, 0]);
  });

  it("exports plain text with disclaimer and no entry body text", () => {
    const text = gratitudeDepthText(depthOf(mainFixture()));
    expect(text).toContain(GRATITUDE_DEPTH_DISCLAIMER);
    expect(text).toContain("coffee: 3 entries (2026-11-02 to 2026-12-05)");
    expect(text).toContain("Nov 2026: 4 gratitude entries on 4 days");
    expect(text).toContain("1 private unread");
    // Neither marked nor private body text is ever quoted back.
    expect(text).not.toContain("secret thanks");
    expect(text).not.toContain("bus came on time");
    expect(text).not.toMatch(BANNED_COPY);
  });

  it("exports an honest empty state", () => {
    const text = gratitudeDepthText(depthOf([]));
    expect(text).toContain("No writer-marked gratitude entries in this range yet.");
  });
});
