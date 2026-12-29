/*
 * Wave 17 lane 4 tests: memory depth (memoryDepth.ts).
 * Anchors: an entry counts as memory writing ONLY when the writer
 * marked it (field, named anchors, bare tag, memory prompt id) —
 * body text is never scanned for remembering, era/person/place
 * tags alone do not mark, an explicit `memory: false` overrides
 * every mark, names are the writer's own tag words (never inferred
 * or merged), remembered year/age are only what the writer stated
 * (never combined into a birth year), wording counts are
 * descriptive only (no score/accuracy/vividness verdict anywhere),
 * no streak or schedule framing, and private entries count by
 * existence but are never read or counted as memory, with every
 * exclusion stated.
 */
import { describe, expect, it } from "vitest";
import {
  MEMORY_DEPTH_DISCLAIMER,
  MEMORY_PROMPT_IDS,
  extractMemoryMarks,
  isMemoryEntry,
  isMemoryPromptId,
  memoryAgeTagFor,
  memoryDepth,
  memoryDepthChart,
  memoryDepthText,
  memoryEraTagFor,
  memoryPersonTagFor,
  memoryPlaceTagFor,
  memoryTagFor,
  memoryWhenTagFor,
  parseMemoryWhen,
  profileMemoryEntry,
  profileMemoryText,
  type MemoryEntry,
} from "../src/journal/memoryDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<MemoryEntry> = {}): MemoryEntry => ({
  id: `mem-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: MemoryEntry[], options = {}) =>
  memoryDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six marked memory entries, two unmarked (one explicitly
 * unmarked, one full of remembering words with era/person tags),
 * one private, one future. Hand-counted in the assertions below.
 */
const mainFixture = (): MemoryEntry[] => [
  entry("2026-06-02", {
    tags: [
      "memory:lake-house",
      "era:childhood",
      "person:mom",
      "place:lake",
      "memory-when:2016",
      "memory-age:11",
      "mood:warm",
    ],
    bodyText:
      'Back then the lake was cold and the light was golden. I think Mom laughed. "Jump in," she said. Now I hear that laugh clearly.',
  }),
  entry("2026-09-06", {
    memoryOf: ["Lake House", "first bike"],
    memoryEra: "childhood",
    tags: ["person:dad", "place:driveway", "memory-when:2018-06", "mood:warm"],
    bodyText:
      "Maybe the bike was red. Perhaps it was blue? I don't remember the bell, but I remember the warm driveway.",
  }),
  entry("2026-10-11", {
    memory: true,
    tags: ["era:college", "place:dorm", "memory-when:2024", "memory-age:19"],
    bodyText: "Coffee and cinnamon in the dorm kitchen. Sweet tea. The radio sang all night.",
  }),
  entry("2026-12-01", {
    promptId: "memory-2",
    tags: ["memory:lake-house", "person:mom", "memory-when:2016-07-04"],
    bodyText:
      "I still remember the smell of smoke and the sound of rain on the roof. Growing up, that room was ours.",
  }),
  entry("2026-11-20", { tags: ["remembering"], bodyText: "" }),
  entry("2026-12-08", {
    tags: ["memory:next-summer", "memory-when:2027"],
    bodyText: "A trip we have not taken yet.",
  }),
  entry("2026-12-01", {
    memory: false,
    tags: ["memory:lake-house"],
    bodyText: "I remember everything clearly",
  }),
  entry("2026-12-03", {
    tags: ["era:childhood", "person:mom"],
    bodyText: "I remember when we were kids, back then it was perfect",
  }),
  entry("2026-12-05", {
    private: true,
    locked: true,
    tags: ["memory:secret-anchor"],
    bodyText: "secret remembering never read",
  }),
  entry("2026-12-20", { tags: ["memory"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|overdue|at risk|behind schedule|you should|healthier|lost your/i;

// ---------------------------------------------------------------------------
// writer-marked identification
// ---------------------------------------------------------------------------

describe("extractMemoryMarks", () => {
  it("marks by field, anchor, bare tag, and prompt", () => {
    expect(extractMemoryMarks(entry("2026-11-02", { memory: true })).sources)
      .toEqual(["field"]);
    expect(
      extractMemoryMarks(entry("2026-11-02", { memoryOf: "lake house" })).sources,
    ).toEqual(["anchor"]);
    expect(
      extractMemoryMarks(entry("2026-11-02", { tags: ["#remembering"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractMemoryMarks(entry("2026-11-02", { tags: ["prompt:memory-1"] }))
        .sources,
    ).toEqual(["prompt"]);
    expect(
      extractMemoryMarks(
        entry("2026-11-02", { promptId: "mode-look-back-3" }),
      ).sources,
    ).toEqual(["prompt"]);
  });

  it("never marks from body or title text", () => {
    const unmarked = entry("2026-11-02", {
      title: "Memory",
      bodyText: "I remember when I was a kid, back then everything glowed.",
    });
    expect(isMemoryEntry(unmarked)).toBe(false);
    expect(extractMemoryMarks(unmarked).sources).toEqual([]);
  });

  it("era, person, place, when, and age enrich but do not mark", () => {
    const marks = extractMemoryMarks(
      entry("2026-11-02", {
        tags: ["era:childhood", "person:mom", "place:lake", "memory-when:2016"],
        memoryAge: 11,
      }),
    );
    expect(marks.isMemory).toBe(false);
    expect(marks.eras).toEqual(["childhood"]);
    expect(marks.people).toEqual(["mom"]);
    expect(marks.places).toEqual(["lake"]);
    expect(marks.when?.year).toBe(2016);
    expect(marks.ageThen).toBe(11);
  });

  it("normalizes and deduplicates names without merging distinct words", () => {
    const marks = extractMemoryMarks(
      entry("2026-11-02", {
        memoryOf: ["Lake House", "lake-house"],
        memoryPeople: ["Mom", "mother"],
        tags: ["person:mom", "place=Grandma's Porch"],
      }),
    );
    expect(marks.anchors).toEqual(["lake-house"]);
    expect(marks.people).toEqual(["mom", "mother"]);
    expect(marks.places).toEqual(["grandmas-porch"]);
  });

  it("explicit memory:false overrides every other mark", () => {
    const marks = extractMemoryMarks(
      entry("2026-11-02", {
        memory: false,
        memoryOf: ["lake-house"],
        memoryEra: "childhood",
        tags: ["memory", "prompt:memory-1"],
      }),
    );
    expect(marks.isMemory).toBe(false);
    expect(marks.sources).toEqual([]);
    expect(marks.anchors).toEqual([]);
    // Descriptive labels still reported; the entry is just not counted.
    expect(marks.eras).toEqual(["childhood"]);
  });

  it("private entries are withheld even when fields/tags are passed", () => {
    const marks = extractMemoryMarks(
      entry("2026-11-02", {
        private: true,
        memory: true,
        tags: ["memory:lake-house", "person:mom"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.isMemory).toBe(false);
    expect(marks.anchors).toEqual([]);
    expect(marks.people).toEqual([]);
  });

  it("first when/age wins; extras and invalid marks are stated", () => {
    const marks = extractMemoryMarks(
      entry("2026-11-02", {
        memory: true,
        memoryWhen: "2016",
        memoryAge: 11,
        tags: ["memory-when:2018", "memory-age:13", "memory-when:that-summer", "era:"],
      }),
    );
    expect(marks.when?.value).toBe("2016");
    expect(marks.ageThen).toBe(11);
    expect(marks.extraTags).toEqual(["memory-when:2018", "memory-age:13"]);
    expect(marks.invalidTags).toEqual(["memory-when:that-summer", "era:"]);
  });

  it("rejects unusable ages", () => {
    for (const memoryAge of [-1, 131, 11.5, Number.NaN]) {
      const marks = extractMemoryMarks(entry("2026-11-02", { memoryAge }));
      expect(marks.ageThen).toBeNull();
      expect(marks.invalidTags).toEqual(["memoryAge (field)"]);
    }
    expect(
      extractMemoryMarks(entry("2026-11-02", { tags: ["memory-age:0"] })).ageThen,
    ).toBe(0);
  });
});

describe("parseMemoryWhen and tag builders", () => {
  it("parses year, month, and day precision", () => {
    expect(parseMemoryWhen("2016")).toEqual({
      value: "2016", year: 2016, month: null, day: null, precision: "year",
    });
    expect(parseMemoryWhen("2016-07")?.precision).toBe("month");
    expect(parseMemoryWhen("2016-07-04")).toEqual({
      value: "2016-07-04", year: 2016, month: 7, day: 4, precision: "day",
    });
  });

  it("rejects impossible or free-text dates instead of guessing", () => {
    for (const raw of ["2016-13", "2016-02-30", "that summer", "999", "16", "2016/07", ""]) {
      expect(parseMemoryWhen(raw)).toBeNull();
    }
    expect(parseMemoryWhen(2016)).toBeNull();
  });

  it("builds round-trippable tags and refuses unusable labels", () => {
    expect(memoryTagFor()).toBe("memory");
    expect(memoryTagFor("Lake House")).toBe("memory:lake-house");
    expect(memoryTagFor("!!!")).toBeNull();
    expect(memoryEraTagFor("Childhood")).toBe("era:childhood");
    expect(memoryPersonTagFor("Mom")).toBe("person:mom");
    expect(memoryPlaceTagFor("The Lake")).toBe("place:the-lake");
    expect(memoryWhenTagFor("2016-07")).toBe("memory-when:2016-07");
    expect(memoryWhenTagFor("someday")).toBeNull();
    expect(memoryAgeTagFor(11)).toBe("memory-age:11");
    expect(memoryAgeTagFor(200)).toBeNull();

    const marks = extractMemoryMarks(
      entry("2026-11-02", {
        tags: [
          memoryTagFor("lake house")!,
          memoryEraTagFor("childhood")!,
          memoryPersonTagFor("mom")!,
          memoryPlaceTagFor("lake")!,
          memoryWhenTagFor("2016")!,
          memoryAgeTagFor(11)!,
        ],
      }),
    );
    expect(marks.isMemory).toBe(true);
    expect(marks.anchors).toEqual(["lake-house"]);
    expect(marks.when?.year).toBe(2016);
    expect(marks.ageThen).toBe(11);
  });

  it("prompt bank is derived from the memory and look-back banks", () => {
    for (const id of ["memory-1", "memory-6", "mode-look-back-1", "mode-look-back-8"]) {
      expect(isMemoryPromptId(id)).toBe(true);
    }
    expect(isMemoryPromptId("gratitude-1")).toBe(false);
    expect(MEMORY_PROMPT_IDS.length).toBe(14);
  });
});

// ---------------------------------------------------------------------------
// text profile
// ---------------------------------------------------------------------------

describe("profileMemoryText", () => {
  it("counts structure, senses, and wording on the fixture opener", () => {
    const profile = profileMemoryText(
      'Back then the lake was cold and the light was golden. I think Mom laughed. "Jump in," she said. Now I hear that laugh clearly.',
    );
    expect(profile.words).toBe(25);
    expect(profile.sentences).toBe(4);
    expect(profile.quotedSpans).toBe(1);
    expect(profile.senses.find((s) => s.sense === "sight")).toMatchObject({
      hits: 2, distinctWords: 2,
    });
    expect(profile.senses.find((s) => s.sense === "sound")?.hits).toBe(3);
    expect(profile.senses.find((s) => s.sense === "touch")?.hits).toBe(1);
    expect(profile.sensesPresent).toBe(3);
    expect(profile.uncertaintyPhrases).toBe(1);
    expect(profile.certaintyPhrases).toBe(1);
    expect(profile.pastFramePhrases).toBe(1);
    expect(profile.presentFramePhrases).toBe(1);
    expect(profile.shapes).toContain("then-and-now");
    expect(profile.shapes).toContain("dialogue-bearing");
  });

  it("longest phrase wins: 'I still remember' counts once", () => {
    const profile = profileMemoryText("I still remember it. I remember it too.");
    expect(profile.certaintyPhrases).toBe(2);
  });

  it("counts uncertainty phrases including contractions", () => {
    const profile = profileMemoryText(
      "Maybe it was June. I don't remember, or was it July? Not sure.",
    );
    expect(profile.uncertaintyPhrases).toBe(4);
    expect(profile.questions).toBe(1);
  });

  it("shapes: itemized, multi-paragraph, question-closing, curly quotes", () => {
    const profile = profileMemoryText(
      "- the porch light\n- “come inside,” she called\n\nWhat else was there?",
    );
    expect(profile.listItems).toBe(2);
    expect(profile.quotedSpans).toBe(1);
    expect(profile.shapes).toEqual(
      expect.arrayContaining(["itemized", "multi-paragraph", "dialogue-bearing", "question-closing"]),
    );
  });

  it("empty text profiles as zeros, no shapes", () => {
    const profile = profileMemoryText("");
    expect(profile.words).toBe(0);
    expect(profile.sensesPresent).toBe(0);
    expect(profile.shapes).toEqual([]);
    expect(profileMemoryText(undefined).words).toBe(0);
  });

  it("guarded entry profile never reads private or unmarked text", () => {
    const priv = profileMemoryEntry(
      entry("2026-11-02", { private: true, locked: true, tags: ["memory:x"], bodyText: "secret" }),
    );
    expect(priv.profile).toBeNull();
    expect(priv.withheldPrivate).toBe(true);
    const unmarked = profileMemoryEntry(
      entry("2026-11-02", { bodyText: "I remember everything clearly" }),
    );
    expect(unmarked.profile).toBeNull();
    expect(unmarked.withheldPrivate).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

describe("memoryDepth main fixture", () => {
  const depth = depthOf(mainFixture());

  it("counts marked, unmarked, private, and future entries honestly", () => {
    expect(depth.entriesInRange).toBe(9);
    expect(depth.countedEntries).toBe(8);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.memoryEntries).toBe(6);
    expect(depth.unmarkedEntries).toBe(2);
    expect(depth.memoryShare).toBe(0.75);
    expect(depth.memoryDays).toBe(6);
    expect(depth.firstMemoryDay).toBe("2026-06-02");
    expect(depth.lastMemoryDay).toBe("2026-12-08");
    expect(depth.spanDays).toBe(190);
    expect(depth.from).toBe("2026-06-02");
    expect(depth.to).toBe("2026-12-08");
    expect(depth.sourceCounts).toEqual([
      { source: "field", entries: 1 },
      { source: "anchor", entries: 4 },
      { source: "tag", entries: 1 },
      { source: "prompt", entries: 1 },
    ]);
    expect(depth.label).toBe(
      "6 writer-marked memory entries on 6 days, 87 words, 3 named anchors. " +
        "1 private entry excluded unread. 1 future-dated entry excluded.",
    );
    expect(depth.disclaimer).toBe(MEMORY_DEPTH_DISCLAIMER);
  });

  it("word and shape totals", () => {
    expect(depth.totalWords).toBe(87);
    expect(depth.meanWords).toBe(14.5);
    expect(depth.medianWords).toBe(17);
    expect(depth.minWords).toBe(0);
    expect(depth.maxWords).toBe(25);
    expect(depth.emptyEntries).toBe(1);
    expect(depth.lengthBands.map((b) => b.entries)).toEqual([1, 5, 0, 0, 0, 0]);
    expect(depth.dialogueEntries).toBe(1);
    expect(depth.totalQuotedSpans).toBe(1);
    expect(depth.shapes).toEqual([
      { shape: "single-line", label: "Single line", entries: 5, share: 0.8333 },
      {
        shape: "dialogue-bearing",
        label: "Contains quoted speech",
        entries: 1,
        share: 0.1667,
      },
      {
        shape: "then-and-now",
        label: "Then-and-now framing (both phrase sets)",
        entries: 1,
        share: 0.1667,
      },
    ]);
  });

  it("anchor, era, person, and place traces", () => {
    expect(depth.anchorTaggedEntries).toBe(4);
    expect(depth.anchorUntaggedEntries).toBe(2);
    expect(depth.distinctAnchors).toBe(3);
    expect(depth.anchorsNamedOnce).toBe(2);
    expect(depth.recurringAnchors).toBe(1);
    expect(depth.anchors[0]).toEqual({
      label: "lake-house",
      entries: 3,
      days: 3,
      share: 0.75,
      firstSeen: "2026-06-02",
      lastSeen: "2026-12-01",
      returnsAfterQuiet: 1,
      longestGapDays: 96,
    });
    expect(depth.anchorCoOccurrence).toEqual([
      { first: "first-bike", second: "lake-house", count: 1 },
    ]);
    expect(depth.eraTaggedEntries).toBe(3);
    expect(depth.eras.map((t) => [t.label, t.entries])).toEqual([
      ["childhood", 2],
      ["college", 1],
    ]);
    expect(depth.people.map((t) => [t.label, t.entries])).toEqual([
      ["mom", 2],
      ["dad", 1],
    ]);
    expect(depth.distinctPlaces).toBe(3);
    expect(depth.placeTaggedEntries).toBe(3);
  });

  it("remembered year and age-then, stated only, never combined", () => {
    expect(depth.datedEntries).toBe(4);
    expect(depth.futureWhenEntries).toBe(1);
    expect(depth.earliestRememberedYear).toBe(2016);
    expect(depth.latestRememberedYear).toBe(2024);
    expect(depth.medianDistanceYears).toBe(9);
    expect(depth.meanDistanceYears).toBe(7.5);
    expect(depth.maxDistanceYears).toBe(10);
    expect(depth.distanceBands.map((b) => b.entries)).toEqual([0, 1, 1, 2, 0]);
    expect(depth.ageTaggedEntries).toBe(2);
    expect(depth.minAgeThen).toBe(11);
    expect(depth.maxAgeThen).toBe(19);
    expect(depth.medianAgeThen).toBe(15);
    expect(depth.ageBands.map((b) => b.entries)).toEqual([0, 1, 0, 1, 0, 0]);
    // No derived birth year anywhere in the result.
    expect(JSON.stringify(depth)).not.toMatch(/birth/i);
  });

  it("sensory and wording totals", () => {
    expect(
      depth.senses.map((s) => [s.sense, s.entries, s.hits]),
    ).toEqual([
      ["sight", 2, 4],
      ["sound", 3, 5],
      ["smell", 1, 1],
      ["taste", 1, 4],
      ["touch", 3, 3],
    ]);
    expect(depth.sensoryEntries).toBe(4);
    expect(depth.sensoryShare).toBe(0.6667);
    expect(depth.meanSensesPresent).toBe(1.67);
    expect(depth.uncertaintyEntries).toBe(2);
    expect(depth.totalUncertaintyPhrases).toBe(4);
    expect(depth.certaintyEntries).toBe(3);
    expect(depth.totalCertaintyPhrases).toBe(3);
    expect(depth.bothWordingEntries).toBe(2);
    expect(depth.pastFrameEntries).toBe(2);
    expect(depth.presentFrameEntries).toBe(1);
    expect(depth.thenAndNowEntries).toBe(1);
  });

  it("prompts, methods, and mood co-tags", () => {
    expect(depth.promptTaggedEntries).toBe(1);
    expect(depth.prompts).toEqual([
      {
        promptId: "memory-2",
        isMemoryPrompt: true,
        entries: 1,
        firstSeen: "2026-12-01",
        lastSeen: "2026-12-01",
      },
    ]);
    expect(depth.methodTaggedEntries).toBe(0);
    expect(depth.moodTaggedEntries).toBe(2);
    expect(depth.moodCoTags).toEqual([{ label: "warm", entries: 2, share: 1 }]);
  });

  it("monthly periods keep empty months and private counts", () => {
    expect(depth.periods.map((p) => p.key)).toEqual([
      "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12",
    ]);
    expect(depth.periods[0]).toMatchObject({
      entries: 1, memoryEntries: 1, words: 25, anchorTaggedEntries: 1,
      datedEntries: 1, sensoryEntries: 1, uncertaintyEntries: 1,
    });
    expect(depth.periods[1]).toMatchObject({ entries: 0, memoryEntries: 0, words: 0 });
    expect(depth.periods[6]).toMatchObject({
      entries: 5, countedEntries: 4, privateEntries: 1,
      memoryEntries: 2, memoryDays: 2, words: 28, meanWords: 14,
      anchorTaggedEntries: 2, distinctAnchors: 2, datedEntries: 1,
    });
    expect(depth.truncatedPeriods).toBe(0);
  });

  it("comparison is sample-gated off when a side is too small", () => {
    expect(depth.comparison).toBeNull();
  });

  it("observations are gated, descriptive, and carry no banned framing", () => {
    const joined = depth.observations.join("\n");
    expect(joined).toContain("6 of 8 counted entries (75%) carry a memory mark");
    expect(joined).toContain('"lake-house" was named again after a quiet stretch');
    expect(joined).toContain("median calendar-year distance");
    expect(joined).toContain("hedging can be the honest move");
    expect(joined).toContain("remembered time after the entry's own day");
    expect(joined).toContain("1 private entry was counted by existence only");
    expect(joined).not.toMatch(BANNED_COPY);
    expect(depth.label).not.toMatch(BANNED_COPY);
    // No score/rating/rank/accuracy field anywhere in the result.
    const keys = JSON.stringify(depth, (key, value) => {
      expect(key).not.toMatch(/score|rating|rank|accuracy|vividness|grade/i);
      return value;
    });
    expect(keys).not.toContain("secret-anchor");
    expect(keys).not.toContain("secret remembering");
  });

  it("profiles carry marks and distance, most recent last", () => {
    expect(depth.profiles).toHaveLength(6);
    expect(depth.profiles[0]).toMatchObject({
      dateKey: "2026-06-02",
      anchors: ["lake-house"],
      distanceYears: 10,
      ageThen: 11,
    });
    expect(depth.profiles[5]).toMatchObject({
      dateKey: "2026-12-08",
      anchors: ["next-summer"],
      distanceYears: null,
    });
    expect(depth.truncatedProfiles).toBe(0);
  });

  it("is deterministic for the same input", () => {
    const fixture = mainFixture();
    expect(depthOf(fixture)).toEqual(depthOf(fixture));
  });
});

describe("memoryDepth edges", () => {
  it("empty input", () => {
    const depth = depthOf([]);
    expect(depth.memoryEntries).toBe(0);
    expect(depth.from).toBeNull();
    expect(depth.periods).toEqual([]);
    expect(depth.label).toBe("No writer-marked memory entries in range.");
    expect(depth.observations[0]).toContain("nothing marked as memory writing");
  });

  it("unmarked-only input says marking is the writer's call", () => {
    const depth = depthOf([entry("2026-11-02", { bodyText: "I remember it all" })]);
    expect(depth.memoryEntries).toBe(0);
    expect(depth.observations[0]).toContain("marking is the writer's call");
  });

  it("range narrowing and inverted range", () => {
    const narrowed = depthOf(mainFixture(), { from: "2026-09-01", to: "2026-10-31" });
    expect(narrowed.memoryEntries).toBe(2);
    expect(narrowed.periods.map((p) => p.key)).toEqual(["2026-09", "2026-10"]);
    const inverted = depthOf(mainFixture(), { from: "2026-12-01", to: "2026-01-01" });
    expect(inverted.entriesInRange).toBe(0);
    expect(inverted.memoryEntries).toBe(0);
    expect(inverted.periods).toEqual([]);
  });

  it("invalid createdAt is excluded and stated in the label", () => {
    const bad = entry("2026-11-02", { tags: ["memory"] });
    bad.createdAt = Number.NaN;
    const depth = depthOf([bad, entry("2026-11-03", { tags: ["memory"] })]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.memoryEntries).toBe(1);
    expect(depth.label).toContain("1 entry with an unusable date excluded.");
  });

  it("caps truncate shown profiles/labels, never the totals", () => {
    const depth = depthOf(mainFixture(), { maxProfiles: 2, maxLabels: 1 });
    expect(depth.profiles).toHaveLength(2);
    expect(depth.profiles[0].dateKey).toBe("2026-12-01");
    expect(depth.profiles[1].dateKey).toBe("2026-12-08");
    expect(depth.truncatedProfiles).toBe(4);
    expect(depth.anchors).toHaveLength(1);
    expect(depth.truncatedAnchors).toBe(2);
    expect(depth.memoryEntries).toBe(6);
    expect(depth.distinctAnchors).toBe(3);
    expect(depth.observations.join("\n")).toContain("totals cover all 6 memory entries");
  });

  it("comparison over a gated span", () => {
    const entries: MemoryEntry[] = [];
    for (const date of ["2026-01-05", "2026-01-12", "2026-01-19", "2026-01-26"]) {
      entries.push(
        entry(date, { tags: ["memory:old-house", "memory-when:2016"], bodyText: "one two" }),
      );
    }
    for (const date of ["2026-03-02", "2026-03-09", "2026-03-16", "2026-03-20"]) {
      entries.push(entry(date, { memory: true, bodyText: "one two three four" }));
    }
    const depth = depthOf(entries);
    expect(depth.comparison).toMatchObject({
      earlierEntries: 4,
      laterEntries: 4,
      earlierMeanWords: 2,
      laterMeanWords: 4,
      earlierAnchorTaggedShare: 1,
      laterAnchorTaggedShare: 0,
      earlierMeanDistanceYears: 10,
      laterMeanDistanceYears: null,
    });
  });

  it("chart and text export carry counts and labels, never body text", () => {
    const depth = depthOf(mainFixture());
    const chart = memoryDepthChart(depth);
    expect(chart.points).toHaveLength(7);
    expect(chart.points[0]).toMatchObject({ month: "2026-06", x: 0, memoryEntries: 1 });
    expect(chart.points[6].x).toBe(1);
    expect(chart.anchors[0]).toEqual({ label: "lake-house", entries: 3 });
    expect(chart.senses).toHaveLength(5);
    expect(chart.distanceBands.map((b) => b.entries)).toEqual([0, 1, 1, 2, 0]);

    const text = memoryDepthText(depth);
    expect(text.startsWith("Memory entries — what you marked, counted plainly")).toBe(true);
    expect(text).toContain(MEMORY_DEPTH_DISCLAIMER);
    expect(text).toContain("- lake-house: 3 entries (2026-06-02 to 2026-12-01)");
    expect(text).toContain("Remembered years stated: 2016 to 2024");
    expect(text).not.toContain("Jump in");
    expect(text).not.toContain("secret");
    expect(text).not.toMatch(BANNED_COPY);
  });

  it("text export for an empty range", () => {
    const text = memoryDepthText(depthOf([]));
    expect(text).toContain("No writer-marked memory entries in this range yet.");
  });
});
