/*
 * Wave 14 lane 4 tests: reflection depth (reflectionDepth.ts).
 * Anchors: patterns are descriptive counts only — entry shape,
 * questions, fixed transparent word lists, writer-tagged
 * focus/prompt/method marks, verbatim recurring questions, edit-date
 * lags. There is no depth/quality score, no sentiment or health
 * inference, focuses/prompts are never inferred from text, private
 * entries are existence-only and the exclusion is stated, and
 * sample sizes ride along with every observation.
 */
import { describe, expect, it } from "vitest";
import {
  REFLECTION_DEPTH_DISCLAIMER,
  REFLECTION_LENGTH_BANDS,
  REFLECTION_SHAPE_LABELS,
  REFLECTION_WORD_CATEGORY_LABELS,
  REFLECTION_WORD_LISTS,
  extractReflectionMarks,
  profileReflectionEntry,
  profileReflectionText,
  promptTagFor,
  reflectionChartData,
  reflectionPatterns,
  reflectionPatternsText,
  reflectionTagFor,
  resolveReflectionPromptId,
  type ReflectionEntry,
} from "../src/journal/reflectionDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (
  date: string,
  extra: Partial<ReflectionEntry> = {},
): ReflectionEntry => ({
  id: `refl-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const patternsOf = (entries: ReflectionEntry[], options = {}) =>
  reflectionPatterns(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six counted entries, Oct–Dec 2026. Hand-counted:
 * words 19+16+7+14+0+14=70, sentences 12, questions 4 in 3 entries.
 */
const mainFixture = (): ReflectionEntry[] => [
  entry("2026-10-05", {
    id: "e1",
    bodyText:
      "What do I keep avoiding? Yesterday I noticed my hands shaking. Tomorrow I will write again because it helps.",
    tags: ["reflect:avoidance", "prompt:today-4", "method:daily-log"],
    updatedAt: at("2026-10-15"),
  }),
  entry("2026-10-12", {
    id: "e2",
    bodyText:
      "Dear future me,\n\nToday I walked and thought about you. What do I keep avoiding?\n\nLove",
    tags: ["focus:avoidance", "focus:body", "prompt:mode-letter-1"],
    updatedAt: at("2026-10-13"),
  }),
  entry("2026-11-02", {
    id: "e3",
    bodyText: "- call the clinic\n- write one page\n- rest",
    tags: ["reflect:body", "prompt:custom-thing-1"],
    methodId: "bullet-rapid-log",
  }),
  entry("2026-11-20", {
    id: "e4",
    bodyText: "I am here now. She said they will call soon, but I can wait.",
  }),
  entry("2026-12-01", { id: "e5", bodyText: "", tags: ["reflect:avoidance"] }),
  entry("2026-12-03", {
    id: "e6",
    bodyText:
      "# Morning\n\nWhat changed? I think I changed, although slowly.\n\nWhat do I keep avoiding?!",
    tags: ["reflect:change", "reflect:avoidance", "prompt:grat-1"],
  }),
];

// ---------------------------------------------------------------------------
// word lists and text profile
// ---------------------------------------------------------------------------

describe("reflection word lists", () => {
  it("are disjoint, frozen, and labelled, so counting is auditable", () => {
    const seen = new Set<string>();
    for (const [category, words] of Object.entries(REFLECTION_WORD_LISTS)) {
      expect(REFLECTION_WORD_CATEGORY_LABELS[category as keyof typeof REFLECTION_WORD_LISTS]).toBeTruthy();
      expect(Object.isFrozen(words)).toBe(true);
      for (const word of words) {
        expect(seen.has(word)).toBe(false);
        seen.add(word);
        expect(word).toBe(word.toLowerCase());
      }
    }
    expect(Object.isFrozen(REFLECTION_WORD_LISTS)).toBe(true);
  });

  it("length bands tile the word counts without gaps", () => {
    expect(REFLECTION_LENGTH_BANDS[0].minWords).toBe(0);
    for (let i = 1; i < REFLECTION_LENGTH_BANDS.length; i++) {
      expect(REFLECTION_LENGTH_BANDS[i].minWords).toBe(
        (REFLECTION_LENGTH_BANDS[i - 1].maxWords ?? 0) + 1,
      );
    }
    expect(REFLECTION_LENGTH_BANDS.at(-1)?.maxWords).toBeNull();
  });
});

describe("profileReflectionText", () => {
  it("counts structure, questions, and listed words", () => {
    const profile = profileReflectionText(
      "What do I keep avoiding? Yesterday I noticed my hands shaking. Tomorrow I will write again because it helps.",
    );
    expect(profile.words).toBe(19);
    expect(profile.sentences).toBe(3);
    expect(profile.questions).toBe(1);
    expect(profile.questionMarks).toBe(1);
    expect(profile.exclamations).toBe(0);
    expect(profile.averageSentenceWords).toBe(6.33);
    expect(profile.longestSentenceWords).toBe(8);
    expect(profile.categoryCounts["first-person"]).toBe(4);
    expect(profile.categoryCounts["past-time"]).toBe(1);
    expect(profile.categoryCounts["future-time"]).toBe(2);
    expect(profile.categoryCounts.connectives).toBe(1);
    expect(profile.categoryPer100Words["first-person"]).toBe(21.05);
    expect(profile.shapes).toEqual(["single-line", "question-led"]);
  });

  it("detects list, heading, letter, and dialogue shapes structurally", () => {
    const list = profileReflectionText("- one\n- two\n- three");
    expect(list.listLines).toBe(3);
    expect(list.shapes).toContain("list-shaped");

    const letter = profileReflectionText("Dear Sam,\n\nNews from here.\n\nSincerely");
    expect(letter.shapes).toContain("letter-shaped");
    expect(letter.shapes).toContain("multi-paragraph");
    expect(letter.paragraphs).toBe(3);

    const headed = profileReflectionText("# Title\n\nBody text here.");
    expect(headed.headingLines).toBe(1);

    const dialogue = profileReflectionText("“Are you coming?”\n— Maybe tomorrow.");
    expect(dialogue.quotedLines).toBe(2);
    expect(dialogue.shapes).toContain("dialogue-shaped");
    expect(dialogue.questions).toBe(1);
  });

  it("handles contractions, unicode, and empty text without inventing counts", () => {
    const profile = profileReflectionText("I’m here, café open. We’ll see — naïve hope!");
    expect(profile.categoryCounts["first-person"]).toBe(2); // i'm, we'll
    expect(profile.exclamations).toBe(1);
    expect(profile.words).toBe(8);

    for (const empty of [undefined, "", "  \n\n  "]) {
      const blank = profileReflectionText(empty);
      expect(blank.words).toBe(0);
      expect(blank.sentences).toBe(0);
      expect(blank.shapes).toEqual([]);
      expect(blank.categoryPer100Words["first-person"]).toBe(0);
    }
  });

  it("counts ?! as both a question and an exclamation sentence", () => {
    const profile = profileReflectionText("Really?! Yes. Why??");
    expect(profile.questions).toBe(2);
    expect(profile.exclamations).toBe(1);
    expect(profile.questionMarks).toBe(3);
    expect(profile.shapes).toContain("question-led");
    expect(profile.shapes).toContain("question-closing");
  });
});

// ---------------------------------------------------------------------------
// writer-tagged marks
// ---------------------------------------------------------------------------

describe("extractReflectionMarks", () => {
  it("reads fields and namespaced tags, deduplicated, field method first", () => {
    const marks = extractReflectionMarks(
      entry("2026-12-01", {
        reflectionFocus: ["Work", "work"],
        promptId: "today-1",
        methodId: "gratitude",
        tags: ["reflect:Family", "focus:work", "prompt:today-1", "method:daily-log", "ordinary"],
      }),
    );
    expect(marks.focuses).toEqual(["work", "family"]);
    expect(marks.promptIds).toEqual(["today-1"]);
    expect(marks.methodId).toBe("gratitude");
    expect(marks.invalidTags).toEqual([]);
    expect(marks.withheldPrivate).toBe(false);
  });

  it("never infers a focus, prompt, or method from body text", () => {
    const marks = extractReflectionMarks(
      entry("2026-12-01", {
        title: "reflect:work prompt:today-1",
        bodyText: "My focus is work. reflect:work prompt:today-1 method:gratitude",
      }),
    );
    expect(marks.focuses).toEqual([]);
    expect(marks.promptIds).toEqual([]);
    expect(marks.methodId).toBeNull();
  });

  it("counts unusable marks honestly instead of guessing", () => {
    const marks = extractReflectionMarks(
      entry("2026-12-01", { tags: ["reflect:", "prompt:!!!", "reflect:ok"] }),
    );
    expect(marks.focuses).toEqual(["ok"]);
    expect(marks.invalidTags).toHaveLength(2);
  });

  it("tag helpers round-trip through extraction and reject junk", () => {
    expect(reflectionTagFor("My Work")).toBe("reflect:my-work");
    expect(promptTagFor("today-1")).toBe("prompt:today-1");
    expect(reflectionTagFor("!!!")).toBeNull();
    expect(promptTagFor("")).toBeNull();
  });

  it("withholds private marks entirely, locked or unlocked", () => {
    for (const extra of [
      { private: true, locked: true },
      { private: true, locked: false },
    ]) {
      const guarded = profileReflectionEntry(
        entry("2026-12-01", {
          ...extra,
          bodyText: "secret words here?",
          reflectionFocus: "hidden-focus",
          tags: ["reflect:also-hidden"],
        }),
      );
      expect(guarded.withheldPrivate).toBe(true);
      expect(guarded.profile).toBeNull();
      expect(guarded.marks.focuses).toEqual([]);
    }
  });
});

describe("resolveReflectionPromptId", () => {
  it("resolves ids from each authored bank and leaves others unknown", () => {
    expect(resolveReflectionPromptId("today-4")).toEqual({
      source: "reflection",
      group: "today",
    });
    expect(resolveReflectionPromptId("mode-letter-1")).toEqual({
      source: "mode",
      group: "letter",
    });
    expect(resolveReflectionPromptId("grat-1")).toEqual({
      source: "method",
      group: "gratitude",
    });
    expect(resolveReflectionPromptId("my-own-prompt")).toEqual({
      source: "unknown",
      group: null,
    });
    expect(resolveReflectionPromptId("!!!")).toEqual({
      source: "unknown",
      group: null,
    });
  });
});

// ---------------------------------------------------------------------------
// aggregate patterns over the main fixture
// ---------------------------------------------------------------------------

describe("reflectionPatterns main fixture", () => {
  const patterns = patternsOf(mainFixture().reverse());

  it("counts length, sentences, and questions with sample sizes", () => {
    expect(patterns.from).toBe("2026-10-05");
    expect(patterns.to).toBe("2026-12-03");
    expect(patterns.entriesInRange).toBe(6);
    expect(patterns.countedEntries).toBe(6);
    expect(patterns.privateExcluded).toBe(0);
    expect(patterns.emptyEntries).toBe(1);
    expect(patterns.totalWords).toBe(70);
    expect(patterns.meanWords).toBe(11.67);
    expect(patterns.medianWords).toBe(14);
    expect(patterns.minWords).toBe(0);
    expect(patterns.maxWords).toBe(19);
    expect(patterns.totalSentences).toBe(12);
    expect(patterns.totalQuestions).toBe(4);
    expect(patterns.entriesWithQuestion).toBe(3);
    expect(patterns.questionEntryShare).toBe(0.5);
    expect(patterns.questionSentenceShare).toBe(0.3333);
    expect(patterns.lengthBands.map((b) => [b.key, b.entries])).toEqual([
      ["empty", 1],
      ["1-49", 5],
      ["50-149", 0],
      ["150-299", 0],
      ["300-599", 0],
      ["600-plus", 0],
    ]);
    expect(patterns.disclaimer).toBe(REFLECTION_DEPTH_DISCLAIMER);
  });

  it("totals listed-word categories as occurrences and rates", () => {
    const byCategory = new Map(patterns.categories.map((c) => [c.category, c]));
    expect(byCategory.get("first-person")).toMatchObject({
      occurrences: 12,
      entriesContaining: 4,
      per100Words: 17.14,
    });
    expect(byCategory.get("future-time")?.occurrences).toBe(5);
    expect(byCategory.get("connectives")?.occurrences).toBe(3);
    expect(byCategory.get("past-time")?.occurrences).toBe(1);
    expect(byCategory.get("second-person")?.occurrences).toBe(1);
    expect(byCategory.get("third-person")?.occurrences).toBe(2);
    expect(byCategory.get("present-time")?.occurrences).toBe(2);
    // Sorted most-occurring first.
    expect(patterns.categories[0].category).toBe("first-person");
  });

  it("totals structural shapes without ranking them", () => {
    const byShape = new Map(patterns.shapes.map((s) => [s.shape, s.entries]));
    expect(byShape.get("single-line")).toBe(2);
    expect(byShape.get("multi-paragraph")).toBe(2);
    expect(byShape.get("list-shaped")).toBe(1);
    expect(byShape.get("question-led")).toBe(2);
    expect(byShape.get("question-closing")).toBe(1);
    expect(byShape.get("letter-shaped")).toBe(1);
    expect(byShape.has("dialogue-shaped")).toBe(false);
    for (const shape of patterns.shapes) {
      expect(shape.label).toBe(REFLECTION_SHAPE_LABELS[shape.shape]);
    }
  });

  it("traces writer-tagged focuses, returns, and co-occurrence", () => {
    expect(patterns.focusTaggedEntries).toBe(5);
    expect(patterns.focusUntaggedEntries).toBe(1);
    const avoidance = patterns.focuses.find((f) => f.label === "avoidance");
    expect(avoidance).toMatchObject({
      entries: 4,
      share: 0.8,
      firstSeen: "2026-10-05",
      lastSeen: "2026-12-03",
      returns: 1,
      longestAbsenceDays: 50,
    });
    const body = patterns.focuses.find((f) => f.label === "body");
    expect(body).toMatchObject({ entries: 2, returns: 0, longestAbsenceDays: 21 });
    expect(patterns.focusCoOccurrence).toEqual([
      { first: "avoidance", second: "body", count: 1 },
      { first: "avoidance", second: "change", count: 1 },
    ]);
  });

  it("resolves tagged prompts and methods, unknown ids stated", () => {
    expect(patterns.promptTaggedEntries).toBe(4);
    expect(patterns.unknownPromptEntries).toBe(1);
    const byId = new Map(patterns.prompts.map((p) => [p.promptId, p]));
    expect(byId.get("today-4")).toMatchObject({ source: "reflection", group: "today" });
    expect(byId.get("mode-letter-1")).toMatchObject({ source: "mode", group: "letter" });
    expect(byId.get("grat-1")).toMatchObject({ source: "method", group: "gratitude" });
    expect(byId.get("custom-thing-1")).toMatchObject({ source: "unknown", group: null });
    expect(patterns.methodCounts).toEqual([
      { methodId: "bullet-rapid-log", entries: 1 },
      { methodId: "daily-log", entries: 1 },
    ]);
  });

  it("finds the verbatim recurring question across three entries", () => {
    expect(patterns.repeatedQuestions).toEqual([
      {
        question: "What do I keep avoiding?",
        normalized: "what do i keep avoiding",
        entries: 3,
        occurrences: 3,
        firstSeen: "2026-10-05",
        lastSeen: "2026-12-03",
      },
    ]);
  });

  it("counts edit-date lags as dates only", () => {
    expect(patterns.revisits.usableEntries).toBe(6);
    expect(patterns.revisits.editedAfterCreation).toBe(2);
    expect(patterns.revisits.unedited).toBe(4);
    expect(patterns.revisits.invalidUpdatedAt).toBe(0);
    expect(patterns.revisits.medianLagDays).toBe(5.5);
    expect(patterns.revisits.longestLag).toEqual({
      entryId: "e1",
      createdDate: "2026-10-05",
      updatedDate: "2026-10-15",
      lagDays: 10,
    });
    const bands = new Map(patterns.revisits.bands.map((b) => [b.key, b.entries]));
    expect(bands.get("next-day")).toBe(1);
    expect(bands.get("7-29-days")).toBe(1);
  });

  it("builds contiguous monthly periods and a gated comparison", () => {
    expect(patterns.periods.map((p) => p.key)).toEqual([
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    const october = patterns.periods[0];
    expect(october).toMatchObject({
      label: "Oct 2026",
      countedEntries: 2,
      words: 35,
      meanWords: 17.5,
      questions: 2,
      questionsPer100Words: 5.71,
      entriesWithQuestion: 2,
      focusTaggedEntries: 2,
    });
    expect(october.categoryPer100Words["first-person"]).toBe(20);
    expect(patterns.periods[1]).toMatchObject({ countedEntries: 2, words: 21, questions: 0 });
    expect(patterns.periods[2]).toMatchObject({ countedEntries: 2, words: 14, questions: 2 });

    expect(patterns.comparison).toMatchObject({
      splitDate: "2026-11-04",
      earlierEntries: 3,
      laterEntries: 3,
      earlierMeanWords: 14,
      laterMeanWords: 9.33,
      earlierQuestionShare: 0.6667,
      laterQuestionShare: 0.3333,
    });
  });

  it("keeps profiles chronological and observations descriptive", () => {
    expect(patterns.profiles.map((p) => p.entryId)).toEqual([
      "e1", "e2", "e3", "e4", "e5", "e6",
    ]);
    expect(patterns.truncatedProfiles).toBe(0);
    const joined = patterns.observations.join("\n");
    expect(joined).toContain("6 counted entries");
    expect(joined).toContain("Most-tagged reflection focus: “avoidance”");
    expect(joined).toContain("What do I keep avoiding?");
    expect(joined).toContain("description of entry length");
    // No verdict, clinical, or sentiment language in observations/label.
    expect(`${joined}\n${patterns.label}`).not.toMatch(
      /\b(deeper|shallower|healthier|better|worse|improv\w*|sentiment|diagnos\w*|anxious|depressed|growth)\b/i,
    );
  });

  it("has no score-like field anywhere in the result", () => {
    const keys: string[] = [];
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) {
          keys.push(key);
          walk(child);
        }
      }
    };
    walk(patterns);
    expect(keys.join(" ")).not.toMatch(/score|rating|valence|sentiment|grade/i);
  });
});

// ---------------------------------------------------------------------------
// privacy, range, exclusions
// ---------------------------------------------------------------------------

describe("reflectionPatterns privacy and exclusions", () => {
  it("never reads private text, marks, or edit times, and states it", () => {
    const patterns = patternsOf([
      entry("2026-12-01", { bodyText: "What do I keep avoiding? I write today." }),
      entry("2026-12-02", {
        private: true,
        locked: true,
        title: "secret title",
        bodyText: "What do I keep avoiding? hidden words here",
        reflectionFocus: "hidden-focus",
        tags: ["reflect:also-hidden", "prompt:today-1"],
        updatedAt: at("2026-12-09"),
      }),
      entry("2026-12-03", {
        private: true,
        locked: false,
        bodyText: "unlocked private words",
        tags: ["reflect:unlocked-private"],
      }),
    ]);
    expect(patterns.entriesInRange).toBe(3);
    expect(patterns.countedEntries).toBe(1);
    expect(patterns.privateExcluded).toBe(2);
    expect(patterns.focuses).toEqual([]);
    expect(patterns.repeatedQuestions).toEqual([]);
    expect(patterns.revisits.usableEntries).toBe(1);
    expect(patterns.label).toContain("2 private entries are counted as written");
    const december = patterns.periods.find((p) => p.key === "2026-12");
    expect(december).toMatchObject({ entries: 3, countedEntries: 1, privateEntries: 2 });
    const text = reflectionPatternsText(patterns);
    expect(text).not.toContain("hidden");
    expect(text).not.toContain("secret");
    expect(text).not.toContain("unlocked-private");
    expect(JSON.stringify(patterns)).not.toContain("hidden-focus");
  });

  it("excludes future-dated and dateless entries, counted in the label", () => {
    const patterns = patternsOf([
      entry("2026-12-01", { bodyText: "Here today." }),
      entry("2026-12-25", { bodyText: "Future words." }),
      { ...entry("2026-12-02"), createdAt: Number.NaN },
    ]);
    expect(patterns.countedEntries).toBe(1);
    expect(patterns.futureExcluded).toBe(1);
    expect(patterns.invalidEntries).toBe(1);
    expect(patterns.label).toContain("future-dated");
    expect(patterns.label).toContain("no usable date");
  });

  it("honours from/to bounds and reports an inverted range as empty", () => {
    const bounded = patternsOf(mainFixture(), { from: "2026-11-01", to: "2026-11-30" });
    expect(bounded.profiles.map((p) => p.entryId)).toEqual(["e3", "e4"]);
    expect(bounded.from).toBe("2026-11-01");
    expect(bounded.to).toBe("2026-11-30");
    expect(bounded.periods.map((p) => p.key)).toEqual(["2026-11"]);

    const inverted = patternsOf(mainFixture(), { from: "2026-12-01", to: "2026-11-01" });
    expect(inverted.countedEntries).toBe(0);
    expect(inverted.from).toBeNull();
    expect(inverted.to).toBeNull();
    expect(inverted.observations[0]).toContain("starts after it ends");

    const junk = patternsOf(mainFixture(), { from: "not-a-date", to: "2026-13-40" });
    expect(junk.countedEntries).toBe(6);
  });

  it("shows empty months inside explicit bounds", () => {
    const patterns = patternsOf([entry("2026-10-15", { bodyText: "October words." })], {
      from: "2026-09-01",
      to: "2026-12-31",
    });
    expect(patterns.periods.map((p) => [p.key, p.countedEntries])).toEqual([
      ["2026-09", 0],
      ["2026-10", 1],
      ["2026-11", 0],
      ["2026-12", 0],
    ]);
    // Bounds are clamped at today.
    expect(patterns.to).toBe(TODAY);
  });

  it("caps shown profiles at the most recent; aggregates are unaffected", () => {
    const patterns = patternsOf(mainFixture(), { maxProfiles: 2 });
    expect(patterns.profiles.map((p) => p.entryId)).toEqual(["e5", "e6"]);
    expect(patterns.truncatedProfiles).toBe(4);
    expect(patterns.countedEntries).toBe(6);
    expect(patterns.totalWords).toBe(70);
    expect(patterns.label).toContain("most recent 2 counted entries");
  });

  it("empty input yields empty, honest patterns", () => {
    const patterns = patternsOf([]);
    expect(patterns.countedEntries).toBe(0);
    expect(patterns.from).toBeNull();
    expect(patterns.periods).toEqual([]);
    expect(patterns.comparison).toBeNull();
    expect(patterns.revisits.medianLagDays).toBeNull();
    expect(patterns.revisits.longestLag).toBeNull();
    expect(patterns.observations[0]).toContain("No counted (non-private) entries");
    expect(reflectionPatternsText(patterns)).toContain(REFLECTION_DEPTH_DISCLAIMER);
  });

  it("uses the writer's timezone for the entry day", () => {
    // 2026-12-01T02:00Z is still Nov 30 in New York.
    const patterns = patternsOf([
      {
        ...entry("2026-12-01", { bodyText: "Late night words." }),
        createdAt: Date.UTC(2026, 11, 1, 2),
        updatedAt: Date.UTC(2026, 11, 1, 2),
      },
    ]);
    expect(patterns.profiles[0].dateKey).toBe("2026-11-30");
    expect(patterns.periods.map((p) => p.key)).toEqual(["2026-11"]);
  });

  it("breaks same-timestamp ties by entry id for determinism", () => {
    const patterns = patternsOf([
      entry("2026-12-01", { id: "b", bodyText: "Second written." }),
      entry("2026-12-01", { id: "a", bodyText: "First written." }),
    ]);
    expect(patterns.profiles.map((p) => p.entryId)).toEqual(["a", "b"]);
  });
});

// ---------------------------------------------------------------------------
// repeated questions and revisits, edge cases
// ---------------------------------------------------------------------------

describe("repeated questions", () => {
  it("needs distinct entries, at least three words, and honours the minimum", () => {
    const twiceInOne = patternsOf([
      entry("2026-12-01", {
        bodyText: "What am I missing here? Truly, what am I missing here?",
      }),
      entry("2026-12-02", { bodyText: "Why me? Why me?" }),
    ]);
    // Same entry twice is not a recurrence; "Why me?" is under 3 words.
    expect(twiceInOne.repeatedQuestions).toEqual([]);

    const twoEntries = [
      entry("2026-12-01", { bodyText: "What am I missing here?" }),
      entry("2026-12-03", { bodyText: "what am i missing here?!" }),
    ];
    expect(patternsOf(twoEntries).repeatedQuestions).toHaveLength(1);
    expect(
      patternsOf(twoEntries, { minRepeatedQuestionEntries: 3 }).repeatedQuestions,
    ).toEqual([]);
    // A minimum below 2 is clamped, never a single-entry "recurrence".
    expect(
      patternsOf(twoEntries.slice(0, 1), { minRepeatedQuestionEntries: 1 })
        .repeatedQuestions,
    ).toEqual([]);
  });
});

describe("revisits edge cases", () => {
  it("states unusable edit times and bands long lags", () => {
    const base = entry("2026-10-01", { id: "r1", bodyText: "Created here." });
    const patterns = patternsOf([
      { ...base, updatedAt: at("2026-12-05") }, // 65 days later
      { ...entry("2026-10-02", { id: "r2" }), updatedAt: at("2026-10-01") },
      { ...entry("2026-10-03", { id: "r3" }), updatedAt: Number.NaN },
      entry("2026-10-04", { id: "r4" }),
    ]);
    expect(patterns.revisits.usableEntries).toBe(2);
    expect(patterns.revisits.invalidUpdatedAt).toBe(2);
    expect(patterns.revisits.editedAfterCreation).toBe(1);
    expect(patterns.revisits.unedited).toBe(1);
    expect(patterns.revisits.longestLag?.lagDays).toBe(65);
    const bands = new Map(patterns.revisits.bands.map((b) => [b.key, b.entries]));
    expect(bands.get("30-plus-days")).toBe(1);
  });

  it("does not build a comparison from a small or short sample", () => {
    const few = patternsOf(mainFixture().slice(0, 4));
    expect(few.comparison).toBeNull();
    const shortSpan = patternsOf(
      Array.from({ length: 6 }, (_, i) =>
        entry(`2026-12-0${i + 1}`, { bodyText: "Short span entry words." }),
      ),
    );
    expect(shortSpan.comparison).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// chart data and plain text
// ---------------------------------------------------------------------------

describe("reflection chart and text", () => {
  const patterns = patternsOf(mainFixture());

  it("positions monthly points across the shown span", () => {
    const chart = reflectionChartData(patterns);
    expect(chart.points.map((p) => p.month)).toEqual([
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(chart.points[0].x).toBe(0);
    expect(chart.points[1].x).toBe(0.5);
    expect(chart.points[2].x).toBe(1);
    expect(chart.points[0]).toMatchObject({ meanWords: 17.5, questionsPer100Words: 5.71 });
    expect(reflectionChartData(patternsOf([])).points).toEqual([]);
  });

  it("renders a disclaimer-first scaffold with counts and the recurring question", () => {
    const text = reflectionPatternsText(patterns);
    expect(text.startsWith("Reflection patterns")).toBe(true);
    expect(text).toContain(REFLECTION_DEPTH_DISCLAIMER);
    expect(text).toContain("avoidance: 4 entries");
    expect(text).toContain("today-4 (reflection, today): 1 entry");
    expect(text).toContain("“What do I keep avoiding?” — 3 entries");
    expect(text).toContain("Oct 2026: 2 counted entries");
    // No entry body beyond the recurring question is quoted.
    expect(text).not.toContain("hands shaking");
    expect(text).not.toContain("call the clinic");
  });
});
