/*
 * Wave 7 lane 6 tests: journal depth 2 (journalDepth2.ts).
 * Anchors: mood/energy come only from writer-tagged marks (entry
 * text is never read for them), trends are descriptive counts with
 * sample sizes, private tags/titles/words are never read and the
 * exclusion is stated, gratitude/letter prompts are original, and
 * the yearly review assembles recorded facts without inventing a
 * narrative.
 */
import { describe, expect, it } from "vitest";
import {
  GRATITUDE_LETTER_METHODS,
  YEARLY_REVIEW_PROMPTS,
  buildYearlyReview,
  energyTagFor,
  extractWriterMoodEnergy,
  gratitudeLetterMethodById,
  gratitudeLetterPromptForDate,
  listGratitudeLetterMethods,
  moodEnergyTrends,
  moodTagFor,
  normalizeMoodLabel,
  scaffoldForGratitudeLetter,
  yearlyReviewScaffold,
  type JournalDepth2Entry,
} from "../src/journal/journalDepth2";
import { JOURNAL_METHODS } from "../src/journal/journalDepth";
import { REFLECTION_PROMPTS } from "../src/journal/prompts";

const TZ = "America/New_York";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (
  date: string,
  extra: Partial<JournalDepth2Entry> = {},
): JournalDepth2Entry => ({
  id: `d2-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});

// ---------------------------------------------------------------------------
// writer-tagged extraction
// ---------------------------------------------------------------------------

describe("extractWriterMoodEnergy", () => {
  it("reads fields and namespaced tags, unions moods, normalizes words", () => {
    const marks = extractWriterMoodEnergy(
      entry("2026-12-01", {
        mood: ["Calm", "quietly hopeful"],
        tags: ["mood:calm", "mood=Focused", "energy:Steady", "home", "#travel"],
      }),
    );
    expect(marks.moods).toEqual(["calm", "quietly-hopeful", "focused"]);
    expect(marks.energyLabel).toBe("steady");
    expect(marks.energyRating).toBeNull();
    expect(marks.withheldPrivate).toBe(false);
    expect(marks.invalidTags).toEqual([]);
  });

  it("energy field wins over tags; extras and invalid marks are stated", () => {
    const marks = extractWriterMoodEnergy(
      entry("2026-12-01", {
        energy: 4,
        tags: ["energy:low", "energy:9", "mood:", `mood:${"x".repeat(50)}`],
      }),
    );
    expect(marks.energyRating).toBe(4);
    expect(marks.energyLabel).toBeNull();
    expect(marks.extraEnergyTags).toEqual(["energy:low"]);
    expect(marks.invalidTags).toHaveLength(3);
    expect(marks.moods).toEqual([]);
  });

  it("never infers mood from title or body text", () => {
    const marks = extractWriterMoodEnergy(
      entry("2026-12-01", {
        title: "Sad and anxious",
        bodyText: "I felt exhausted, joyful, furious and calm all day. #mood-happy",
        tags: ["feelings", "mood-board"],
      }),
    );
    expect(marks.moods).toEqual([]);
    expect(marks.energyLabel).toBeNull();
    expect(marks.energyRating).toBeNull();
  });

  it("private and locked entries are withheld even with fields and tags", () => {
    for (const extra of [
      { private: true, locked: false },
      { private: true, locked: true },
      { private: true },
    ]) {
      const marks = extractWriterMoodEnergy(
        entry("2026-12-01", { mood: "secret-mood", energy: 5, tags: ["mood:hidden"], ...extra }),
      );
      expect(marks.withheldPrivate).toBe(true);
      expect(marks.moods).toEqual([]);
      expect(marks.energyRating).toBeNull();
    }
  });

  it("tag helpers round-trip and reject unusable values", () => {
    expect(moodTagFor("Quietly Hopeful")).toBe("mood:quietly-hopeful");
    expect(energyTagFor("steady")).toBe("energy:steady");
    expect(energyTagFor(3)).toBe("energy:3");
    expect(energyTagFor(6)).toBeNull();
    expect(energyTagFor(0)).toBeNull();
    expect(moodTagFor("!!!")).toBeNull();
    expect(normalizeMoodLabel("  ")).toBeNull();
    expect(normalizeMoodLabel(42)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// descriptive trends
// ---------------------------------------------------------------------------

describe("moodEnergyTrends", () => {
  const entries = [
    entry("2026-11-02", { tags: ["mood:calm", "energy:steady"] }),
    entry("2026-11-09", { tags: ["mood:calm", "mood:focused", "energy:4"] }),
    entry("2026-11-16", { tags: ["mood:tired", "energy:low"] }),
    entry("2026-12-01", { tags: ["mood:calm", "energy:steady"] }),
    entry("2026-12-08", { bodyText: "sad anxious exhausted, but untagged" }),
    entry("2026-12-15", { tags: ["mood:focused", "energy:2"] }),
    entry("2026-12-20", {
      private: true, locked: false, title: "Secret",
      tags: ["mood:secret-mood", "energy:5"],
    }),
    entry("2027-01-10", { tags: ["mood:future"] }),
  ];
  const trends = moodEnergyTrends(entries, { today: "2026-12-28", timeZone: TZ });

  it("counts only writer-tagged marks, with exclusions stated", () => {
    expect(trends.entriesInRange).toBe(7);
    expect(trends.countedEntries).toBe(6);
    expect(trends.privateExcluded).toBe(1);
    expect(trends.futureExcluded).toBe(1);
    expect(trends.moodTaggedEntries).toBe(5);
    expect(trends.energyTaggedEntries).toBe(5);
    expect(trends.untaggedEntries).toBe(1);
    expect(trends.moodVocabularySize).toBe(3);
    expect(trends.moods).toEqual([
      { label: "calm", count: 3, share: 0.6 },
      { label: "focused", count: 2, share: 0.4 },
      { label: "tired", count: 1, share: 0.2 },
    ]);
    expect(trends.moods.map((m) => m.label)).not.toContain("secret-mood");
    expect(trends.energyLabels).toEqual([
      { label: "steady", count: 2, share: 0.4 },
      { label: "low", count: 1, share: 0.2 },
    ]);
    expect(trends.energyRating).toEqual({ count: 2, mean: 3, min: 2, max: 4 });
    expect(trends.coOccurrence[0]).toEqual({ mood: "calm", energyLabel: "steady", count: 2 });
    expect(trends.label).toMatch(/only from marks you tagged/);
    expect(trends.label).toMatch(/private entry is counted/);
    expect(trends.label).toMatch(/future-dated entry is not included/);
  });

  it("periods are contiguous months; weekday view is descriptive", () => {
    expect(trends.periods.map((p) => p.key)).toEqual(["2026-11", "2026-12"]);
    expect(trends.periods[0]).toMatchObject({ entries: 3, moodTaggedEntries: 3 });
    expect(trends.periods[1]).toMatchObject({ entries: 3, moodTaggedEntries: 2 });
    expect(trends.periods[1].energyRating).toEqual({ count: 1, mean: 2, min: 2, max: 2 });
    // 2026-11-02 is a Monday; the December entries fall on Tuesdays.
    expect(trends.byWeekday[1]).toMatchObject({
      label: "Monday", moodTaggedEntries: 3, topMood: { label: "calm", count: 2 },
    });
    expect(trends.byWeekday[2].moodTaggedEntries).toBe(2);
  });

  it("observations describe counts; no diagnosis, cause, or guilt language", () => {
    const text = [...trends.observations, trends.label].join(" ");
    expect(text).toMatch(/tagged a mood on 5 of 6/);
    expect(text).toMatch(/Most-used mood word: “calm”/);
    expect(text).toMatch(/average 3 across 2 entries/);
    expect(text).toMatch(/not a cause/);
    expect(text).not.toMatch(
      /\b(diagnos\w*|disorder|depression|causes|because|should|broken|missed|behind|streak|score|grade|failed)\b/i,
    );
  });

  it("earlier/later comparison needs a real sample and span", () => {
    const weekly: JournalDepth2Entry[] = [];
    const plan: Array<[string, string, number]> = [
      ["2026-01-05", "heavy", 2], ["2026-01-12", "heavy", 2],
      ["2026-01-19", "heavy", 3], ["2026-01-26", "calm", 2],
      ["2026-03-02", "calm", 4], ["2026-03-09", "calm", 4],
      ["2026-03-16", "calm", 5], ["2026-03-23", "heavy", 4],
    ];
    for (const [date, mood, energy] of plan) {
      weekly.push(entry(date, { mood, energy }));
    }
    const result = moodEnergyTrends(weekly, {
      bucket: "week", today: "2026-03-31", timeZone: TZ,
    });
    expect(result.comparison).not.toBeNull();
    expect(result.comparison!.earlierMoodTaggedEntries).toBe(4);
    expect(result.comparison!.laterMoodTaggedEntries).toBe(4);
    const calm = result.comparison!.moodShifts.find((shift) => shift.label === "calm")!;
    expect(calm).toMatchObject({ earlierShare: 0.25, laterShare: 0.75, delta: 0.5 });
    expect(result.comparison!.energyRatingDelta).toBe(2);
    // Weekly periods include the empty February weeks, oldest first.
    expect(result.periods[0].key).toBe("2026-01-05");
    expect(result.periods.some((p) => p.entries === 0)).toBe(true);
    expect(result.periods.reduce((sum, p) => sum + p.entries, 0)).toBe(8);

    const small = moodEnergyTrends(weekly.slice(0, 3), {
      today: "2026-03-31", timeZone: TZ,
    });
    expect(small.comparison).toBeNull();
  });

  it("explicit range shows empty periods; inverted and invalid bounds behave", () => {
    const ranged = moodEnergyTrends(entries, {
      from: "2026-10-01", to: "2027-01-31", today: "2026-12-28", timeZone: TZ,
    });
    expect(ranged.periods.map((p) => p.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(ranged.periods[0].entries).toBe(0);
    expect(ranged.to).toBe("2026-12-28"); // clamped to today

    const inverted = moodEnergyTrends(entries, {
      from: "2026-12-31", to: "2026-12-01", today: "2026-12-28", timeZone: TZ,
    });
    expect(inverted.periods).toEqual([]);
    expect(inverted.countedEntries).toBe(0);
    expect(inverted.observations.join(" ")).toMatch(/starts after it ends/);

    const invalid = moodEnergyTrends(entries, {
      from: "not-a-date", today: "2026-12-28", timeZone: TZ,
    });
    expect(invalid.countedEntries).toBe(6);
  });

  it("over-long spans keep the most recent periods and say so", () => {
    const long = moodEnergyTrends([], {
      from: "1990-01-01", to: "2026-12-31", today: "2026-12-28", timeZone: TZ,
    });
    expect(long.periods).toHaveLength(366);
    expect(long.truncatedPeriods).toBe(78);
    expect(long.periods[long.periods.length - 1].key).toBe("2026-12");
    expect(long.label).toMatch(/most recent 366 periods/);
    expect(long.observations.join(" ")).toMatch(/No counted entries/);
  });

  it("invalid tags are counted in the label, not silently dropped", () => {
    const result = moodEnergyTrends(
      [entry("2026-12-01", { tags: ["energy:9", "mood:calm"] })],
      { today: "2026-12-28", timeZone: TZ },
    );
    expect(result.invalidTagCount).toBe(1);
    expect(result.label).toMatch(/could not be read/);
    expect(result.moods).toEqual([{ label: "calm", count: 1, share: 1 }]);
  });
});

// ---------------------------------------------------------------------------
// gratitude & letter methods
// ---------------------------------------------------------------------------

describe("gratitude and letter methods", () => {
  it("covers gratitude and letter variants with original prompts", () => {
    const ids = GRATITUDE_LETTER_METHODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(listGratitudeLetterMethods("gratitude")).toHaveLength(4);
    expect(listGratitudeLetterMethods("letter")).toHaveLength(7);
    expect(listGratitudeLetterMethods()).toHaveLength(11);

    const promptIds = GRATITUDE_LETTER_METHODS.flatMap((m) => m.prompts.map((p) => p.id));
    expect(new Set(promptIds).size).toBe(promptIds.length);
    // Originality: no prompt id or text reused from depth 1 or prompts.ts.
    const earlierIds = new Set([
      ...JOURNAL_METHODS.flatMap((m) => m.prompts.map((p) => p.id)),
      ...REFLECTION_PROMPTS.map((p) => p.id),
    ]);
    const earlierTexts = new Set([
      ...JOURNAL_METHODS.flatMap((m) => m.prompts.map((p) => p.text)),
      ...REFLECTION_PROMPTS.map((p) => p.text),
    ]);
    for (const method of GRATITUDE_LETTER_METHODS) {
      expect(method.prompts.length).toBeGreaterThanOrEqual(4);
      expect(method.template.length).toBeGreaterThanOrEqual(2);
      expect(method.caution.length).toBeGreaterThan(20);
      expect(method.evidenceNote.length).toBeGreaterThan(20);
      for (const prompt of method.prompts) {
        expect(earlierIds.has(prompt.id), prompt.id).toBe(false);
        expect(earlierTexts.has(prompt.text), prompt.id).toBe(false);
      }
      if (method.kind === "letter") {
        expect(method.delivery, method.id).toBeTruthy();
      } else {
        expect(method.delivery, method.id).toBeUndefined();
      }
    }
  });

  it("no clinical claims, no guilt framing; hard-day variant refuses forced positivity", () => {
    const claim = /\b(cures|treats|heals|clinically proven|proven to help|diagnos\w*)\b/i;
    const guilt = /\b(broken|missed|behind|streak|failed|you should)\b/i;
    for (const method of GRATITUDE_LETTER_METHODS) {
      const text = [
        method.summary, method.whenItFits, method.caution, method.evidenceNote,
        method.delivery ?? "", ...method.howItWorks,
        ...method.prompts.map((p) => p.text),
      ].join(" ");
      expect(text, method.id).not.toMatch(claim);
      expect(text, method.id).not.toMatch(guilt);
    }
    const hardDay = gratitudeLetterMethodById("gratitude-hard-day")!;
    expect(hardDay.caution).toMatch(/No forced silver lining/);
    expect(gratitudeLetterMethodById("letter-unsent-full")!.delivery).toMatch(/Not sent/);
    expect(gratitudeLetterMethodById("nope")).toBeNull();
  });

  it("daily prompt is deterministic and cycles without repeats", () => {
    const method = gratitudeLetterMethodById("letter-future-self")!;
    const first = gratitudeLetterPromptForDate(method.id, "2026-12-28");
    expect(gratitudeLetterPromptForDate(method.id, "2026-12-28")).toEqual(first);
    const cycle = [28, 29, 30, 31].map((day) =>
      gratitudeLetterPromptForDate(method.id, `2026-12-${day}`)!.id,
    );
    expect(new Set(cycle).size).toBe(method.prompts.length);
    expect(gratitudeLetterPromptForDate("nope", "2026-12-28")).toBeNull();
    expect(gratitudeLetterPromptForDate(method.id, "2026-13-01")).toBeNull();
  });

  it("scaffold carries the prompt and template; bad ids are null", () => {
    const method = gratitudeLetterMethodById("gratitude-specific-three")!;
    const scaffold = scaffoldForGratitudeLetter(method.id, method.prompts[0].id)!;
    expect(scaffold).toContain(method.prompts[0].text);
    expect(scaffold).toContain("One");
    expect(scaffoldForGratitudeLetter(method.id)).toContain("Three");
    expect(scaffoldForGratitudeLetter(method.id, "letter2-unsent-1")).toBeNull();
    expect(scaffoldForGratitudeLetter("nope")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// yearly review
// ---------------------------------------------------------------------------

describe("buildYearlyReview", () => {
  const longBody = Array.from({ length: 20 }, () => "word").join(" ");
  const entries = [
    entry("2026-01-10", {
      id: "yr-first", title: "First steps",
      bodyText: "five words in this entry",
      tags: ["home", "mood:calm", "method:gratitude-specific-three"],
    }),
    entry("2026-03-15", {
      id: "yr-long", title: "The long one", bodyText: longBody,
      tags: ["craft", "home", "mood:focused", "energy:steady", "method:letter-unsent-full"],
    }),
    entry("2026-03-20", {
      id: "yr-private", title: "Secret title", private: true, locked: false,
      bodyText: Array.from({ length: 500 }, () => "secret").join(" "),
      tags: ["hidden-tag", "mood:secret-mood"],
    }),
    entry("2026-12-20", {
      id: "yr-last", title: "Year end", bodyText: "three words only",
      tags: ["home", "mood:calm"],
    }),
    entry("2025-12-31", { id: "yr-other", title: "Other year" }),
    entry("2026-12-30", { id: "yr-future", title: "Not yet" }),
  ];
  const review = buildYearlyReview(entries, 2026, {
    today: "2026-12-28", timeZone: TZ,
  })!;

  it("counts the year honestly; private content is never read", () => {
    expect(review.totalEntries).toBe(4);
    expect(review.daysWritten).toBe(4);
    expect(review.countedEntries).toBe(3);
    expect(review.privateExcluded).toBe(1);
    expect(review.futureExcluded).toBe(1);
    expect(review.totalWords).toBe(28);
    expect(review.averageWordsPerCountedEntry).toBe(9);
    expect(review.months).toHaveLength(12);
    expect(review.months[0]).toMatchObject({
      month: "2026-01", entries: 1, topMood: { label: "calm", count: 1 },
    });
    expect(review.months[2]).toMatchObject({
      month: "2026-03", entries: 2, privateEntries: 1, words: 20,
    });
    expect(review.months[2].topTags.map((t) => t.tag)).not.toContain("hidden-tag");
    expect(review.seasons.map((season) => season.label)).toEqual([
      "Winter 2025", "Spring 2026", "Winter 2026",
    ]);
    expect(review.label).toMatch(/private entry is counted/);
    expect(review.label).toMatch(/future-dated entry is not included/);
  });

  it("tags, methods, and mood exclude namespaced marks and private entries", () => {
    expect(review.topTags).toEqual([
      { tag: "home", count: 3 },
      { tag: "craft", count: 1 },
    ]);
    expect(review.methodCounts).toEqual([
      { methodId: "gratitude-specific-three", count: 1 },
      { methodId: "letter-unsent-full", count: 1 },
    ]);
    expect(review.moodEnergy.moods).toEqual([
      { label: "calm", count: 2, share: 0.6667 },
      { label: "focused", count: 1, share: 0.3333 },
    ]);
    expect(review.moodEnergy.privateExcluded).toBe(1);
    expect(review.observations.join(" ")).toMatch(/Most-used mood word of the year: “calm”/);
    expect(review.observations.join(" ")).not.toMatch(
      /\b(broken|missed|behind|streak|failed|diagnos\w*)\b/i,
    );
  });

  it("highlights are deterministic picks with stated reasons", () => {
    expect(review.highlights.map((h) => [h.id, h.reason])).toEqual([
      ["yr-first", "First entry of the year"],
      ["yr-long", "Longest counted entry"],
      ["yr-last", "Last entry of the year"],
    ]);
    const reversed = buildYearlyReview([...entries].reverse(), 2026, {
      today: "2026-12-28", timeZone: TZ,
    })!;
    expect(reversed.highlights).toEqual(review.highlights);
    expect(reversed.topTags).toEqual(review.topTags);
  });

  it("a private first entry is a highlight by existence only", () => {
    const result = buildYearlyReview(
      [
        entry("2026-02-01", {
          id: "priv-first", title: "Secret title", private: true, locked: false,
        }),
        entry("2026-02-02", { id: "open", title: "Open entry" }),
      ],
      2026,
      { today: "2026-12-28", timeZone: TZ },
    )!;
    expect(result.highlights[0]).toMatchObject({
      id: "priv-first", title: null, words: null, private: true,
    });
    expect(yearlyReviewScaffold(result)).not.toContain("Secret title");
    expect(yearlyReviewScaffold(result)).toContain("(private entry)");
  });

  it("scaffold assembles facts and prompts without private content", () => {
    const scaffold = yearlyReviewScaffold(review);
    expect(scaffold).toContain("2026 in review");
    expect(scaffold).toContain("Entries: 4 across 4 writing days");
    expect(scaffold).toContain("Mood words you tagged: calm (2), focused (1)");
    expect(scaffold).toContain("Jan 2026: 1 entry, 1 writing day");
    expect(scaffold).toContain("First steps");
    for (const prompt of YEARLY_REVIEW_PROMPTS) {
      expect(scaffold).toContain(prompt.text);
    }
    expect(scaffold).not.toContain("Secret title");
    expect(scaffold).not.toContain("hidden-tag");
    expect(scaffold).not.toContain("secret-mood");
  });

  it("empty and invalid years behave", () => {
    const empty = buildYearlyReview(entries, 2024, {
      today: "2026-12-28", timeZone: TZ,
    })!;
    expect(empty.totalEntries).toBe(0);
    expect(empty.months).toHaveLength(12);
    expect(empty.highlights).toEqual([]);
    expect(empty.observations.join(" ")).toMatch(/No entries dated in 2024/);
    expect(yearlyReviewScaffold(empty)).toContain("2024 in review");

    const futureYear = buildYearlyReview(
      [entry("2027-06-01", { id: "f1" })],
      2027,
      { today: "2026-12-28", timeZone: TZ },
    )!;
    expect(futureYear.totalEntries).toBe(0);
    expect(futureYear.futureExcluded).toBe(1);
    expect(futureYear.moodEnergy.periods).toEqual([]);

    expect(buildYearlyReview(entries, 2026.5)).toBeNull();
    expect(buildYearlyReview(entries, 0)).toBeNull();
    expect(buildYearlyReview(entries, Number.NaN)).toBeNull();
  });
});
