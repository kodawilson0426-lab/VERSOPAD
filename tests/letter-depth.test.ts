/*
 * Wave 16 lane 5 tests: letter depth (letterDepth.ts).
 * Anchors: an entry counts as a letter ONLY when the writer marked
 * it (field, named addressees, bare/namespaced tags, kind/status/
 * open-on marks, letter method or prompt id) — body text is never
 * scanned for a greeting, an explicit `letter: false` overrides
 * every mark, addressees and kinds are the writer's own words
 * (never inferred from the page or merged), a status exists only
 * when the writer recorded one (unmarked is never read as unsent
 * or sent), an arrived open-on date is ready, never late, counts
 * are descriptive only (no score/rating/rank anywhere, mood co-tags
 * claim no link), no streak or schedule framing, and private
 * entries count by existence but are never read or counted as
 * letters, with every exclusion stated.
 */
import { describe, expect, it } from "vitest";
import {
  LETTER_DEPTH_DISCLAIMER,
  LETTER_METHOD_IDS,
  LETTER_PROMPT_IDS,
  extractLetterMarks,
  isLetterEntry,
  isLetterMethodId,
  isLetterPromptId,
  letterDepth,
  letterDepthChart,
  letterDepthText,
  letterKindTagFor,
  letterOpenOnTagFor,
  letterStatusTagFor,
  letterTagFor,
  normalizeLetterStatus,
  profileLetterEntry,
  profileLetterText,
  type LetterEntry,
} from "../src/journal/letterDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<LetterEntry> = {}): LetterEntry => ({
  id: `letter-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: LetterEntry[], options = {}) =>
  letterDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Seven marked letters, one unmarked entry that opens like a
 * letter, one private entry, one future entry. Hand-counted below.
 */
const mainFixture = (): LetterEntry[] => [
  entry("2026-11-02", {
    tags: ["letter-to:mom", "letter-status:unsent", "mood:calm"],
    bodyText:
      "Dear Mom,\n\nThank you for the ride. You always showed up.\n\nLove,\nK",
  }),
  entry("2026-11-03", {
    methodId: "letter-future-self",
    letterTo: "future me",
    openOn: "2027-01-01",
    tags: ["mood:calm"],
    bodyText:
      "Dear future me,\n\nHere is where things stand. I hope you remember this.\n\nUntil then",
  }),
  entry("2026-11-09", {
    letter: true,
    letterTo: ["Mom", "Dad"],
    letterKind: "goodbye",
    letterStatus: "sent",
    bodyText:
      "Hello both,\n\nGoodbye to that chapter. What are you keeping?\n\nWarmly",
  }),
  entry("2026-11-16", {
    bodyText:
      "Dear Mom, thank you thank you this is a letter in everything but mark",
  }),
  entry("2026-11-20", {
    tags: ["letter-to:mom", "prompt:mode-letter-2", "mood:bright", "energy:steady"],
    letterStatus: "mailed",
    bodyText: "Mom, the soup. The exact moment. You knew.",
  }),
  entry("2026-12-01", { tags: ["letter"], bodyText: "" }),
  entry("2026-12-05", {
    promptId: "letter2-thanks-1",
    tags: ["letter-to:mother", "letter-status:kept", "mood:calm"],
    bodyText:
      "December 5, 2026\n\nDear Mother,\n\nThank you for staying. I remember.\n\nWith love,\nK\n\nP.S. Call soon.",
  }),
  entry("2026-12-06", {
    private: true,
    locked: true,
    tags: ["letter-to:mom"],
    bodyText: "secret letter never read",
  }),
  entry("2026-12-08", {
    tags: ["letter-to:past-me", "letter-kind:past-self", "letter-status:sealed"],
    openOn: "2026-12-01",
    bodyText: "Dear younger me, you did not know yet. I do now.",
  }),
  entry("2026-12-20", { tags: ["letter"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|overdue|at risk|behind schedule|you should|healthier|lost your|late\b/i;

// ---------------------------------------------------------------------------
// writer-marked identification
// ---------------------------------------------------------------------------

describe("extractLetterMarks", () => {
  it("marks by field, addressee, bare tag, kind, status, open-on, method, and prompt", () => {
    expect(extractLetterMarks(entry("2026-11-02", { letter: true })).sources)
      .toEqual(["field"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { letterTo: "mom" })).sources,
    ).toEqual(["addressee"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { tags: ["#letter"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { tags: ["unsent-letter"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { letterKind: "goodbye" })).sources,
    ).toEqual(["kind"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { tags: ["letter-status:draft"] }))
        .sources,
    ).toEqual(["status"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { openOn: "2027-01-01" })).sources,
    ).toEqual(["open-on"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { methodId: "unsent-letter" }))
        .sources,
    ).toEqual(["method"]);
    expect(
      extractLetterMarks(entry("2026-11-02", { tags: ["prompt:mode-letter-1"] }))
        .sources,
    ).toEqual(["prompt"]);
  });

  it("never marks from body or title text, and never takes an addressee from the page", () => {
    const unmarked = entry("2026-11-02", {
      title: "Dear Mom",
      bodyText: "Dear Mom,\n\nI never sent this. Love,\nK",
    });
    const marks = extractLetterMarks(unmarked);
    expect(marks.isLetter).toBe(false);
    expect(marks.addressees).toEqual([]);
    expect(marks.status).toBeNull();
    expect(isLetterEntry(unmarked)).toBe(false);
  });

  it("normalizes and deduplicates addressees without merging distinct words", () => {
    const marks = extractLetterMarks(
      entry("2026-11-02", {
        letterTo: ["Mom", "mom", "Mother", "my knees"],
        tags: ["letter-to:MOM"],
      }),
    );
    expect(marks.addressees).toEqual(["mom", "mother", "my-knees"]);
  });

  it("explicit letter:false overrides every other mark", () => {
    const marks = extractLetterMarks(
      entry("2026-11-02", {
        letter: false,
        letterTo: "mom",
        letterKind: "goodbye",
        letterStatus: "sent",
        openOn: "2027-01-01",
        methodId: "letter-goodbye",
        tags: ["letter", "prompt:letter-1"],
      }),
    );
    expect(marks.isLetter).toBe(false);
    expect(marks.sources).toEqual([]);
    expect(marks.addressees).toEqual([]);
    expect(marks.kind).toBeNull();
    expect(marks.status).toBeNull();
    expect(marks.openOn).toBeNull();
    // Method/prompt ids stay for diagnosis, as in the gratitude module.
    expect(marks.methodId).toBe("letter-goodbye");
    expect(marks.letterPromptIds).toEqual(["letter-1"]);
  });

  it("takes kind from the writer first, then from a tagged letter method", () => {
    const byMethod = extractLetterMarks(
      entry("2026-11-02", { methodId: "letter-thank-you" }),
    );
    expect(byMethod.kind).toBe("thank-you");
    expect(byMethod.kindSource).toBe("method");

    const byWriter = extractLetterMarks(
      entry("2026-11-02", {
        methodId: "letter-thank-you",
        letterKind: "gratitude note",
        tags: ["letter-kind:goodbye"],
      }),
    );
    expect(byWriter.kind).toBe("gratitude-note");
    expect(byWriter.kindSource).toBe("writer");
    expect(byWriter.extraKinds).toEqual(["goodbye"]);

    const noKind = extractLetterMarks(entry("2026-11-02", { tags: ["letter"] }));
    expect(noKind.kind).toBeNull();
    expect(noKind.kindSource).toBeNull();
  });

  it("records status only as the writer stated it, aliases canonicalized", () => {
    expect(normalizeLetterStatus("mailed")).toBe("sent");
    expect(normalizeLetterStatus("Not Sent")).toBe("unsent");
    expect(normalizeLetterStatus("sealed")).toBe("open-later");
    expect(normalizeLetterStatus("carrier-pigeon")).toBeNull();
    expect(normalizeLetterStatus(42)).toBeNull();

    const marks = extractLetterMarks(
      entry("2026-11-02", {
        letterStatus: "draft",
        tags: ["letter-status:sent", "letter-status:draft"],
      }),
    );
    expect(marks.status).toBe("draft");
    expect(marks.extraStatuses).toEqual(["sent"]);

    // No status mark means unrecorded — never unsent, never sent.
    expect(
      extractLetterMarks(entry("2026-11-02", { tags: ["letter"] })).status,
    ).toBeNull();
  });

  it("validates open-on dates and keeps the first, stating the rest", () => {
    const marks = extractLetterMarks(
      entry("2026-11-02", {
        openOn: "2027-02-29", // not a real date
        tags: ["open-on:2027-03-01", "open-on:2027-04-01"],
      }),
    );
    expect(marks.openOn).toBe("2027-03-01");
    expect(marks.extraOpenOnDates).toEqual(["2027-04-01"]);
    expect(marks.invalidTags).toEqual(["openOn (field)"]);
  });

  it("unknown methods and prompts do not mark, but are recorded", () => {
    const marks = extractLetterMarks(
      entry("2026-11-02", {
        methodId: "morning-pages",
        tags: ["prompt:mode-morning-1"],
      }),
    );
    expect(marks.isLetter).toBe(false);
    expect(marks.methodId).toBe("morning-pages");
    expect(marks.methodIsLetter).toBe(false);
    expect(marks.promptIds).toEqual(["mode-morning-1"]);
    expect(marks.letterPromptIds).toEqual([]);
  });

  it("gratitude methods do not mark alone; the thank-you letter does", () => {
    expect(
      extractLetterMarks(entry("2026-11-02", { methodId: "gratitude" })).isLetter,
    ).toBe(false);
    expect(
      extractLetterMarks(
        entry("2026-11-02", { methodId: "gratitude-specific-three" }),
      ).isLetter,
    ).toBe(false);
    expect(
      extractLetterMarks(entry("2026-11-02", { methodId: "letter-thank-you" }))
        .isLetter,
    ).toBe(true);
  });

  it("states unusable marks instead of dropping them silently", () => {
    const marks = extractLetterMarks(
      entry("2026-11-02", {
        letterTo: "!!!",
        tags: ["letter-status:carrier-pigeon", "open-on:next-week"],
      }),
    );
    expect(marks.isLetter).toBe(false);
    expect(marks.invalidTags).toEqual([
      "letterTo (field)",
      "letter-status:carrier-pigeon",
      "open-on:next-week",
    ]);
  });

  it("withholds private entries even when marks are passed in", () => {
    const marks = extractLetterMarks(
      entry("2026-11-02", {
        private: true,
        locked: true,
        letter: true,
        letterTo: "mom",
        tags: ["letter-status:sent"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.isLetter).toBe(false);
    expect(marks.addressees).toEqual([]);
    expect(marks.status).toBeNull();
  });

  it("derives the method and prompt banks from the authored catalogs", () => {
    expect(LETTER_METHOD_IDS).toContain("unsent-letter");
    expect(LETTER_METHOD_IDS).toContain("letter-unsent-full");
    expect(LETTER_METHOD_IDS).toContain("letter-future-self");
    expect(LETTER_METHOD_IDS).toContain("letter-thank-you");
    expect(LETTER_METHOD_IDS).toContain("letter-to-a-place");
    expect(LETTER_METHOD_IDS).not.toContain("gratitude");
    expect(LETTER_METHOD_IDS).not.toContain("gratitude-specific-three");
    expect(new Set(LETTER_METHOD_IDS).size).toBe(LETTER_METHOD_IDS.length);

    expect(LETTER_PROMPT_IDS).toContain("letter-1");
    expect(LETTER_PROMPT_IDS).toContain("letter2-future-1");
    expect(LETTER_PROMPT_IDS).toContain("mode-letter-8");
    expect(LETTER_PROMPT_IDS).not.toContain("mode-morning-1");
    expect(new Set(LETTER_PROMPT_IDS).size).toBe(LETTER_PROMPT_IDS.length);

    expect(isLetterMethodId("letter-goodbye")).toBe(true);
    expect(isLetterMethodId("gratitude")).toBe(false);
    expect(isLetterPromptId("letter2-apology-1")).toBe(true);
    expect(isLetterPromptId("gratitude-1")).toBe(false);
  });

  it("builds storable tags", () => {
    expect(letterTagFor()).toBe("letter");
    expect(letterTagFor("Future Me")).toBe("letter-to:future-me");
    expect(letterTagFor("!!!")).toBeNull();
    expect(letterKindTagFor("Past Self")).toBe("letter-kind:past-self");
    expect(letterKindTagFor("")).toBeNull();
    expect(letterStatusTagFor("mailed")).toBe("letter-status:sent");
    expect(letterStatusTagFor("carrier-pigeon")).toBeNull();
    expect(letterOpenOnTagFor("2027-01-01")).toBe("open-on:2027-01-01");
    expect(letterOpenOnTagFor("2027-02-29")).toBeNull();
    expect(letterOpenOnTagFor("next week")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// per-entry text profile
// ---------------------------------------------------------------------------

describe("profileLetterText / profileLetterEntry", () => {
  it("counts greeting, sign-off, signature place, and person tokens", () => {
    const profile = profileLetterText(
      "Dear Mom,\n\nThank you for the ride. You always showed up.\n\nLove,\nK",
    );
    expect(profile.words).toBe(13);
    expect(profile.paragraphs).toBe(3);
    expect(profile.sentences).toBe(3);
    expect(profile.hasGreeting).toBe(true);
    expect(profile.greetingForm).toBe("dear");
    expect(profile.hasSignOff).toBe(true);
    expect(profile.signOffForm).toBe("love");
    expect(profile.hasSignatureLine).toBe(true);
    expect(profile.secondPersonWords).toBe(2);
    expect(profile.firstPersonWords).toBe(0);
    expect(profile.shapes).toEqual([
      "greeting",
      "sign-off",
      "greeting-and-sign-off",
      "multi-paragraph",
    ]);
  });

  it("recognizes a date line above the greeting, postscripts, and question closings", () => {
    const dated = profileLetterText(
      "December 5, 2026\n\nDear Mother,\n\nThank you for staying. I remember.\n\nWith love,\nK\n\nP.S. Call soon.",
    );
    expect(dated.hasDateLine).toBe(true);
    expect(dated.greetingForm).toBe("dear");
    expect(dated.signOffForm).toBe("with love");
    expect(dated.postscripts).toBe(1);
    expect(dated.shapes).toContain("dated");
    expect(dated.shapes).toContain("postscript");

    const asking = profileLetterText("Dear place, you taught me. Will you keep it?");
    expect(asking.questions).toBe(1);
    expect(asking.shapes).toContain("question-closing");
    expect(asking.shapes).toContain("single-paragraph");

    // An ordinary sentence opening is not misread as a greeting.
    expect(profileLetterText("To be honest, this is just an entry.").hasGreeting)
      .toBe(false);
    expect(
      profileLetterText("To the house on the hill,\n\nYou kept us warm.")
        .greetingForm,
    ).toBe("to");
    expect(profileLetterText("").words).toBe(0);
    expect(profileLetterText(undefined).shapes).toEqual([]);
  });

  it("profiles only marked, non-private entries", () => {
    const marked = profileLetterEntry(
      entry("2026-11-02", { tags: ["letter"], bodyText: "Dear Mom, hi." }),
    );
    expect(marked.profile?.words).toBe(3);

    const unmarked = profileLetterEntry(
      entry("2026-11-02", { bodyText: "Dear Mom, hi." }),
    );
    expect(unmarked.profile).toBeNull();
    expect(unmarked.withheldPrivate).toBe(false);

    const priv = profileLetterEntry(
      entry("2026-11-02", {
        private: true,
        locked: true,
        tags: ["letter"],
        bodyText: "Dear Mom, secret.",
      }),
    );
    expect(priv.profile).toBeNull();
    expect(priv.withheldPrivate).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

describe("letterDepth aggregate", () => {
  it("counts marked entries, days, words, and exclusions exactly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.from).toBe("2026-11-02");
    expect(depth.to).toBe("2026-12-08");
    expect(depth.entriesInRange).toBe(9);
    expect(depth.countedEntries).toBe(8);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.letterEntries).toBe(7);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.letterShare).toBe(0.875);
    expect(depth.letterDays).toBe(7);
    expect(depth.firstLetterDay).toBe("2026-11-02");
    expect(depth.lastLetterDay).toBe("2026-12-08");
    expect(depth.spanDays).toBe(37);
    expect(depth.emptyEntries).toBe(1);
    expect(depth.totalWords).toBe(76);
    expect(depth.meanWords).toBe(10.86);
    expect(depth.medianWords).toBe(11);
    expect(depth.minWords).toBe(0);
    expect(depth.maxWords).toBe(18);
    expect(depth.label).toBe(
      "7 writer-marked letters on 7 days, 76 words, 5 named addressees. " +
        "1 ready to open (open-on date arrived). " +
        "1 private entry excluded unread. 1 future-dated entry excluded.",
    );
    expect(depth.disclaimer).toBe(LETTER_DEPTH_DISCLAIMER);
  });

  it("breaks down mark sources, length bands, and page shapes", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sourceCounts).toEqual([
      { source: "field", entries: 1 },
      { source: "addressee", entries: 6 },
      { source: "tag", entries: 1 },
      { source: "kind", entries: 2 },
      { source: "status", entries: 5 },
      { source: "open-on", entries: 2 },
      { source: "method", entries: 1 },
      { source: "prompt", entries: 2 },
    ]);
    expect(depth.lengthBands.map((band) => band.entries)).toEqual([
      1, 6, 0, 0, 0, 0,
    ]);
    expect(depth.greetingEntries).toBe(5);
    expect(depth.greetingShare).toBe(0.7143);
    expect(depth.signOffEntries).toBe(4);
    expect(depth.signOffShare).toBe(0.5714);
    expect(depth.greetingAndSignOffEntries).toBe(4);
    expect(depth.neitherGreetingNorSignOffEntries).toBe(2);
    expect(depth.signatureLineEntries).toBe(2);
    expect(depth.postscriptEntries).toBe(1);
    expect(depth.totalPostscripts).toBe(1);
    expect(depth.datedEntries).toBe(1);
    expect(depth.questionClosingEntries).toBe(0);
    expect(depth.entriesWithQuestions).toBe(1);
    expect(depth.totalQuestions).toBe(1);
    expect(depth.totalSecondPersonWords).toBe(7);
    expect(depth.secondPersonShare).toBe(0.0921);
    expect(depth.totalFirstPersonWords).toBe(5);
    expect(depth.firstPersonShare).toBe(0.0658);
  });

  it("traces named addressees, recurrence, and co-occurrence", () => {
    const depth = depthOf(mainFixture());
    expect(depth.addresseeTaggedEntries).toBe(6);
    expect(depth.addresseeUntaggedEntries).toBe(1);
    expect(depth.distinctAddressees).toBe(5);
    expect(depth.addresseesWrittenOnce).toBe(4);
    expect(depth.recurringAddressees).toBe(1);
    expect(depth.addressees.map((a) => a.label)).toEqual([
      "mom",
      "dad",
      "future-me",
      "mother",
      "past-me",
    ]);
    const mom = depth.addressees[0];
    expect(mom.entries).toBe(3);
    expect(mom.days).toBe(3);
    expect(mom.share).toBe(0.5);
    expect(mom.firstSeen).toBe("2026-11-02");
    expect(mom.lastSeen).toBe("2026-11-20");
    expect(mom.longestGapDays).toBe(11);
    expect(mom.returnsAfterQuiet).toBe(0);
    expect(mom.statuses).toEqual([
      { status: "unsent", entries: 1 },
      { status: "sent", entries: 2 },
    ]);
    expect(mom.statusUnmarkedEntries).toBe(0);
    expect(mom.kinds).toEqual(["goodbye"]);
    expect(depth.addresseeCoOccurrence).toEqual([
      { first: "dad", second: "mom", count: 1 },
    ]);
  });

  it("counts kinds and recorded statuses, with unmarked kept separate", () => {
    const depth = depthOf(mainFixture());
    expect(depth.kindTaggedEntries).toBe(3);
    expect(depth.kindUntaggedEntries).toBe(4);
    expect(depth.kinds).toEqual([
      {
        kind: "future-self",
        entries: 1,
        share: 0.1429,
        writerMarkedEntries: 0,
        methodNamedEntries: 1,
        firstSeen: "2026-11-03",
        lastSeen: "2026-11-03",
      },
      {
        kind: "goodbye",
        entries: 1,
        share: 0.1429,
        writerMarkedEntries: 1,
        methodNamedEntries: 0,
        firstSeen: "2026-11-09",
        lastSeen: "2026-11-09",
      },
      {
        kind: "past-self",
        entries: 1,
        share: 0.1429,
        writerMarkedEntries: 1,
        methodNamedEntries: 0,
        firstSeen: "2026-12-08",
        lastSeen: "2026-12-08",
      },
    ]);
    expect(depth.statusMarkedEntries).toBe(5);
    expect(depth.statusUnmarkedEntries).toBe(2);
    expect(depth.statuses.map((s) => [s.status, s.entries])).toEqual([
      ["draft", 0],
      ["unsent", 1],
      ["kept", 1],
      ["sent", 2],
      ["open-later", 1],
    ]);
  });

  it("reports open-on dates as ready or upcoming, never late", () => {
    const depth = depthOf(mainFixture());
    expect(depth.openOnEntries).toBe(2);
    expect(depth.openOnBeforeWrittenEntries).toBe(1);
    expect(depth.readyToOpen).toHaveLength(1);
    expect(depth.readyToOpen[0].openOn).toBe("2026-12-01");
    expect(depth.readyToOpen[0].writtenDate).toBe("2026-12-08");
    expect(depth.readyToOpen[0].daysReady).toBe(9);
    expect(depth.readyToOpen[0].addressees).toEqual(["past-me"]);
    expect(depth.readyToOpen[0].status).toBe("open-later");
    expect(depth.upcomingOpen).toHaveLength(1);
    expect(depth.upcomingOpen[0].openOn).toBe("2027-01-01");
    expect(depth.upcomingOpen[0].daysUntil).toBe(22);
    expect(depth.nextOpenOn).toBe("2027-01-01");
    const copy = depth.observations.join(" ");
    expect(copy).toContain("ready to open whenever you choose");
    expect(copy).not.toMatch(BANNED_COPY);
  });

  it("counts methods, prompts, and mood/energy co-tags descriptively", () => {
    const depth = depthOf(mainFixture());
    expect(depth.methodTaggedEntries).toBe(1);
    expect(depth.methods).toEqual([
      {
        methodId: "letter-future-self",
        name: "Letter to a future self",
        entries: 1,
        share: 0.1429,
        firstSeen: "2026-11-03",
        lastSeen: "2026-11-03",
      },
    ]);
    expect(depth.promptTaggedEntries).toBe(2);
    expect(depth.prompts.map((p) => [p.promptId, p.isLetterPrompt])).toEqual([
      ["letter2-thanks-1", true],
      ["mode-letter-2", true],
    ]);
    expect(depth.moodTaggedEntries).toBe(4);
    expect(depth.moodCoTags).toEqual([
      { label: "calm", entries: 3, share: 0.75 },
      { label: "bright", entries: 1, share: 0.25 },
    ]);
    expect(depth.energyTaggedEntries).toBe(1);
    expect(depth.energyCoTags).toEqual([
      { label: "steady", entries: 1, share: 1 },
    ]);
  });

  it("builds contiguous monthly periods with private counts stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.periods).toEqual([
      {
        key: "2026-11",
        label: "Nov 2026",
        start: "2026-11-01",
        end: "2026-11-30",
        entries: 5,
        countedEntries: 5,
        privateEntries: 0,
        letterEntries: 4,
        letterDays: 4,
        words: 47,
        meanWords: 11.75,
        greetingEntries: 3,
        addresseeTaggedEntries: 4,
        distinctAddressees: 3,
        statusMarkedEntries: 3,
      },
      {
        key: "2026-12",
        label: "Dec 2026",
        start: "2026-12-01",
        end: "2026-12-31",
        entries: 4,
        countedEntries: 3,
        privateEntries: 1,
        letterEntries: 3,
        letterDays: 3,
        words: 29,
        meanWords: 9.67,
        greetingEntries: 2,
        addresseeTaggedEntries: 2,
        distinctAddressees: 2,
        statusMarkedEntries: 2,
      },
    ]);
    expect(depth.truncatedPeriods).toBe(0);
  });

  it("compares earlier and later halves descriptively when gated in", () => {
    const depth = depthOf(mainFixture());
    expect(depth.comparison).toEqual({
      splitDate: "2026-11-20",
      earlierEntries: 3,
      laterEntries: 4,
      earlierMeanWords: 13,
      laterMeanWords: 9.25,
      earlierGreetingShare: 1,
      laterGreetingShare: 0.5,
      earlierAddresseeTaggedShare: 1,
      laterAddresseeTaggedShare: 0.75,
      earlierMeanAddressees: 1.33,
      laterMeanAddressees: 0.75,
      earlierStatusMarkedShare: 0.6667,
      laterStatusMarkedShare: 0.75,
    });
  });

  it("counts an addressee written to again after a quiet stretch as a return", () => {
    const depth = depthOf([
      entry("2026-09-01", { letterTo: "mom" }),
      entry("2026-11-15", { letterTo: "mom" }),
      entry("2026-11-16", { letterTo: "dad" }),
      entry("2026-11-17", { letterTo: "dad" }),
    ]);
    const mom = depth.addressees.find((a) => a.label === "mom");
    expect(mom?.returnsAfterQuiet).toBe(1);
    expect(mom?.longestGapDays).toBe(75);
    expect(depth.observations.join(" ")).toContain("coming back to the page");
  });

  it("caps shown profiles, addressees, and open-on lists while totals cover everything", () => {
    const depth = depthOf(mainFixture(), {
      maxProfiles: 2,
      maxAddressees: 2,
      maxOpenOn: 1,
    });
    expect(depth.letterEntries).toBe(7);
    expect(depth.profiles).toHaveLength(2);
    expect(depth.profiles[0].dateKey).toBe("2026-12-05");
    expect(depth.truncatedProfiles).toBe(5);
    expect(depth.addressees.map((a) => a.label)).toEqual(["mom", "dad"]);
    expect(depth.truncatedAddressees).toBe(3);
    expect(depth.distinctAddressees).toBe(5);
  });

  it("honors range bounds, inverted bounds, and dateless entries", () => {
    const november = depthOf(mainFixture(), {
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(november.letterEntries).toBe(4);
    expect(november.periods.map((p) => p.key)).toEqual(["2026-11"]);

    const inverted = depthOf(mainFixture(), {
      from: "2026-12-01",
      to: "2026-11-01",
    });
    expect(inverted.entriesInRange).toBe(0);
    expect(inverted.letterEntries).toBe(0);
    expect(inverted.periods).toEqual([]);

    const dateless = depthOf([
      { ...entry("2026-11-02", { tags: ["letter"] }), createdAt: Number.NaN },
    ]);
    expect(dateless.invalidEntries).toBe(1);
    expect(dateless.letterEntries).toBe(0);
    expect(dateless.label).toContain("unusable date excluded");
  });

  it("handles empty input and a range with no marks", () => {
    const empty = depthOf([]);
    expect(empty.letterEntries).toBe(0);
    expect(empty.from).toBeNull();
    expect(empty.label).toBe("No writer-marked letters in range.");
    expect(empty.statuses.every((s) => s.entries === 0)).toBe(true);
    expect(empty.readyToOpen).toEqual([]);
    expect(empty.nextOpenOn).toBeNull();
    expect(empty.observations[0]).toContain("nothing marked as a letter");

    const unmarked = depthOf([
      entry("2026-11-02", { bodyText: "Dear Mom, an unmarked letter." }),
    ]);
    expect(unmarked.letterEntries).toBe(0);
    expect(unmarked.unmarkedEntries).toBe(1);
    expect(unmarked.observations[0]).toContain("marking is the writer's call");
  });

  it("is order-independent and timezone-aware", () => {
    const fixture = mainFixture();
    const shuffled = [...fixture].reverse();
    expect(depthOf(shuffled).addressees).toEqual(depthOf(fixture).addressees);
    expect(depthOf(shuffled).label).toBe(depthOf(fixture).label);

    // 2026-11-03T02:00Z is still 2026-11-02 in New York.
    const lateNight: LetterEntry = {
      ...entry("2026-11-03", { tags: ["letter"] }),
      createdAt: Date.UTC(2026, 10, 3, 2),
      updatedAt: Date.UTC(2026, 10, 3, 2),
    };
    expect(depthOf([lateNight]).firstLetterDay).toBe("2026-11-02");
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

describe("letterDepthChart / letterDepthText", () => {
  it("builds monthly points, addressee bars, and status bars", () => {
    const chart = letterDepthChart(depthOf(mainFixture()));
    expect(chart.points).toEqual([
      {
        month: "2026-11",
        x: 0,
        letterEntries: 4,
        letterDays: 4,
        meanWords: 11.75,
        greetingEntries: 3,
      },
      {
        month: "2026-12",
        x: 1,
        letterEntries: 3,
        letterDays: 3,
        meanWords: 9.67,
        greetingEntries: 2,
      },
    ]);
    expect(chart.addressees).toEqual([
      { label: "mom", entries: 3 },
      { label: "dad", entries: 1 },
      { label: "future-me", entries: 1 },
      { label: "mother", entries: 1 },
      { label: "past-me", entries: 1 },
    ]);
    expect(chart.statuses.map((s) => s.entries)).toEqual([0, 1, 1, 2, 1]);
    expect(chart.statusUnmarkedEntries).toBe(2);
  });

  it("exports plain text with disclaimer and no entry body text", () => {
    const text = letterDepthText(depthOf(mainFixture()));
    expect(text).toContain(LETTER_DEPTH_DISCLAIMER);
    expect(text).toContain("mom: 3 letters (2026-11-02 to 2026-11-20)");
    expect(text).toContain("Sent (writer-marked): 2 letters");
    expect(text).toContain("No status recorded: 2 letters");
    expect(text).toContain("Written 2026-12-08, open-on 2026-12-01, to past-me");
    expect(text).toContain("Nov 2026: 4 letters on 4 days");
    expect(text).toContain("1 private unread");
    // Neither marked nor private body text is ever quoted back.
    expect(text).not.toContain("secret letter");
    expect(text).not.toContain("soup. The exact moment");
    expect(text).not.toMatch(BANNED_COPY);
  });

  it("exports an honest empty state", () => {
    const text = letterDepthText(depthOf([]));
    expect(text).toContain("No writer-marked letters in this range yet.");
  });
});
