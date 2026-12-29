/*
 * Wave 18 lane 4 tests: dream depth (dreamDepth.ts).
 * Anchors: an entry counts as dream writing ONLY when the writer
 * marked it (field, named motifs, bare tag, dream-log method,
 * dream prompt id) — body text is never scanned for dreaming,
 * kind/person/place/feeling/recall/clarity marks alone do not
 * mark, an explicit `dream: false` overrides every mark, names
 * are the writer's own tag words (never inferred or merged), the
 * dream night / recall / clarity are only what the writer stated,
 * wording counts are descriptive only (no interpretation, symbol
 * meaning, vividness grade, or sleep-health claim anywhere, and
 * lucidity wording never classifies an entry as lucid), no streak
 * or schedule framing, and private entries count by existence but
 * are never read or counted as dream entries, with every
 * exclusion stated.
 */
import { describe, expect, it } from "vitest";
import {
  DREAM_DEPTH_DISCLAIMER,
  DREAM_METHOD_ID,
  DREAM_PROMPT_IDS,
  dreamClarityTagFor,
  dreamDepth,
  dreamDepthChart,
  dreamDepthText,
  dreamKindTagFor,
  dreamMotifTagFor,
  dreamNightTagFor,
  dreamPersonTagFor,
  dreamPlaceTagFor,
  dreamTagFor,
  extractDreamMarks,
  isDreamEntry,
  isDreamPromptId,
  profileDreamEntry,
  profileDreamText,
  recallTagFor,
  recordedAfterTagFor,
  wakingFeelingTagFor,
  type DreamEntry,
} from "../src/journal/dreamDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, extra: Partial<DreamEntry> = {}): DreamEntry => ({
  id: `drm-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});
const depthOf = (entries: DreamEntry[], options = {}) =>
  dreamDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six marked dream entries, two unmarked (one explicitly unmarked,
 * one full of dreaming words with kind/person/clarity marks), one
 * private, one future. Hand-counted in the assertions below.
 */
const mainFixture = (): DreamEntry[] => [
  entry("2026-06-02", {
    tags: [
      "dream:flying",
      "person:mom",
      "place:lake-house",
      "dream-kind:recurring",
      "waking-feeling:calm",
      "dream-night:2026-06-01",
      "recorded-after:on-waking",
      "recall:most",
      "clarity:4",
      "mood:calm",
    ],
    bodyText:
      "I was flying over the cold lake. The light was golden and Mom laughed below. Suddenly the lake turned into stairs. Then I woke up.",
  }),
  entry("2026-09-06", {
    dreamMotifs: ["Flying", "locked door"],
    tags: [
      "person:dad",
      "place:hallway",
      "dream-kind:recurring",
      "dream-night:2026-09-05",
      "recorded-after:later-that-day",
      "recall:fragment",
      "clarity:2",
      "mood:calm",
    ],
    bodyText:
      'A locked door in a dark hallway. I knew I was dreaming, but the handle was warm and somehow the door became a window. Only a fragment is left, I don\'t remember the rest. "Open," Dad said.',
  }),
  entry("2026-10-11", {
    dream: true,
    tags: [
      "place:train",
      "waking-feeling:uneasy",
      "dream-night:2026-10-08",
      "clarity:5",
    ],
    bodyText:
      "Coffee and cinnamon on a night train. Sweet tea, rain on the window, a voice humming somewhere.",
  }),
  entry("2026-12-01", {
    promptId: "dream-1",
    tags: [
      "dream:flying",
      "person:mom",
      "dream-night:2026-11-30",
      "recorded-after:on-waking",
      "recall:most",
      "clarity:4",
    ],
    bodyText:
      "Flying again over blue water. The wind was cold and the sky was bright. When I woke, the image stayed.",
  }),
  entry("2026-11-20", { tags: ["nightmare"], bodyText: "" }),
  entry("2026-12-08", {
    tags: ["dream:tomorrow-house", "dream-night:2027-01-01"],
    bodyText: "A house I have not seen yet.",
  }),
  entry("2026-12-01", {
    dream: false,
    tags: ["dream:flying"],
    bodyText: "I knew I was dreaming and woke up flying",
  }),
  entry("2026-12-03", {
    tags: ["person:mom", "dream-kind:lucid", "clarity:5"],
    bodyText: "Last night I dreamed I knew I was dreaming, then I woke up",
  }),
  entry("2026-12-05", {
    private: true,
    locked: true,
    tags: ["dream:secret-motif"],
    bodyText: "secret dreaming never read",
  }),
  entry("2026-12-20", { tags: ["dream"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|overdue|at risk|behind schedule|you should|healthier|lost your/i;
const INTERPRETATION_COPY =
  /\bmeans you|symboli[sz]es|signifies|foretells|prophecy|your subconscious|unresolved|repressed/i;

// ---------------------------------------------------------------------------
// writer-marked identification
// ---------------------------------------------------------------------------

describe("extractDreamMarks", () => {
  it("marks by field, motif, bare tag, method, and prompt", () => {
    expect(extractDreamMarks(entry("2026-11-02", { dream: true })).sources)
      .toEqual(["field"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { dreamMotifs: "flying" })).sources,
    ).toEqual(["motif"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { dreamOf: ["teeth"] })).sources,
    ).toEqual(["motif"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { tags: ["#dream-log"] })).sources,
    ).toEqual(["tag"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { methodId: DREAM_METHOD_ID }))
        .sources,
    ).toEqual(["method"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { tags: ["method:dream-log"] }))
        .sources,
    ).toEqual(["method"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { tags: ["prompt:dream-2"] }))
        .sources,
    ).toEqual(["prompt"]);
    expect(
      extractDreamMarks(entry("2026-11-02", { promptId: "dream-3" })).sources,
    ).toEqual(["prompt"]);
  });

  it("derives the dream prompt bank from the dream-log method only", () => {
    expect([...DREAM_PROMPT_IDS]).toEqual(["dream-1", "dream-2", "dream-3"]);
    expect(isDreamPromptId("dream-1")).toBe(true);
    // The morning prompt that mentions dreaming is its own practice.
    expect(isDreamPromptId("morn-3")).toBe(false);
    expect(
      extractDreamMarks(entry("2026-11-02", { promptId: "morn-3" })).isDream,
    ).toBe(false);
    expect(
      extractDreamMarks(
        entry("2026-11-02", { methodId: "morning-free-writing" }),
      ).isDream,
    ).toBe(false);
  });

  it("bare nightmare / lucid-dream tags mark and name their kind", () => {
    const nightmare = extractDreamMarks(
      entry("2026-11-02", { tags: ["nightmare"] }),
    );
    expect(nightmare.isDream).toBe(true);
    expect(nightmare.kinds).toEqual(["nightmare"]);
    const lucid = extractDreamMarks(
      entry("2026-11-02", { tags: ["lucid-dream"] }),
    );
    expect(lucid.isDream).toBe(true);
    expect(lucid.kinds).toEqual(["lucid"]);
  });

  it("never scans title or body text to decide", () => {
    const unmarked = entry("2026-11-02", {
      title: "Dream: flying lucid nightmare",
      bodyText:
        "Last night I dreamed I knew I was dreaming. Suddenly I was flying, then I woke up.",
    });
    expect(extractDreamMarks(unmarked).isDream).toBe(false);
    expect(isDreamEntry(unmarked)).toBe(false);
    expect(profileDreamEntry(unmarked).profile).toBeNull();
  });

  it("kind/person/place/feeling/recall/clarity enrich but do not mark", () => {
    const marks = extractDreamMarks(
      entry("2026-11-02", {
        dreamKinds: "lucid",
        dreamPeople: "mom",
        dreamPlaces: "lake house",
        wakingFeelings: "calm",
        dreamNight: "2026-11-01",
        recordedAfter: "on waking",
        recall: "most",
        clarity: 5,
      }),
    );
    expect(marks.isDream).toBe(false);
    expect(marks.kinds).toEqual(["lucid"]);
    expect(marks.people).toEqual(["mom"]);
    expect(marks.places).toEqual(["lake-house"]);
    expect(marks.wakingFeelings).toEqual(["calm"]);
    expect(marks.night).toBe("2026-11-01");
    expect(marks.recordedAfter).toBe("on-waking");
    expect(marks.recall).toBe("most");
    expect(marks.clarity).toBe(5);
  });

  it("explicit dream:false overrides every other mark", () => {
    const marks = extractDreamMarks(
      entry("2026-11-02", {
        dream: false,
        dreamMotifs: ["flying"],
        methodId: DREAM_METHOD_ID,
        promptId: "dream-1",
        tags: ["dream", "person:mom"],
      }),
    );
    expect(marks.isDream).toBe(false);
    expect(marks.sources).toEqual([]);
    expect(marks.motifs).toEqual([]);
    // Enriching marks still describe the entry.
    expect(marks.people).toEqual(["mom"]);
  });

  it("keeps writer names unmerged, normalized only for case/spacing", () => {
    const marks = extractDreamMarks(
      entry("2026-11-02", {
        dreamMotifs: ["Flying", "flight", "flying", "Locked  Door"],
      }),
    );
    expect(marks.motifs).toEqual(["flying", "flight", "locked-door"]);
  });

  it("reads namespaced tag aliases and = separators", () => {
    const marks = extractDreamMarks(
      entry("2026-11-02", {
        tags: [
          "motif=teeth",
          "dream-person:dad",
          "dream-place:hallway",
          "kind:recurring",
          "feeling-on-waking:uneasy",
          "recorded:days-later",
        ],
      }),
    );
    expect(marks.motifs).toEqual(["teeth"]);
    expect(marks.people).toEqual(["dad"]);
    expect(marks.places).toEqual(["hallway"]);
    expect(marks.kinds).toEqual(["recurring"]);
    expect(marks.wakingFeelings).toEqual(["uneasy"]);
    expect(marks.recordedAfter).toBe("days-later");
  });

  it("states invalid and extra single-value marks honestly", () => {
    const marks = extractDreamMarks(
      entry("2026-11-02", {
        dream: true,
        dreamNight: "last Tuesday",
        clarity: 9,
        tags: [
          "dream-night:2026-11-01",
          "dream-night:2026-10-31",
          "clarity:3",
          "clarity:4",
          "recall:most",
          "recall:fragment",
          "dream:",
        ],
      }),
    );
    expect(marks.night).toBe("2026-11-01");
    expect(marks.clarity).toBe(3);
    expect(marks.recall).toBe("most");
    expect(marks.invalidTags).toContain("dreamNight (field)");
    expect(marks.invalidTags).toContain("clarity (field)");
    expect(marks.invalidTags).toContain("dream:");
    expect(marks.extraTags).toEqual([
      "dream-night:2026-10-31",
      "clarity:4",
      "recall:fragment",
    ]);
  });

  it("rejects impossible nights and out-of-scale clarity", () => {
    for (const night of ["2026-02-30", "2026-13-01", "26-11-01", ""]) {
      const marks = extractDreamMarks(
        entry("2026-11-02", { dream: true, dreamNight: night }),
      );
      expect(marks.night).toBeNull();
      expect(marks.invalidTags).toContain("dreamNight (field)");
    }
    for (const clarity of [0, 6, 2.5, NaN]) {
      expect(
        extractDreamMarks(entry("2026-11-02", { dream: true, clarity }))
          .clarity,
      ).toBeNull();
    }
  });

  it("private entries return empty, unread, even with marks passed", () => {
    const marks = extractDreamMarks(
      entry("2026-11-02", {
        private: true,
        locked: true,
        dream: true,
        dreamMotifs: ["secret"],
        tags: ["dream:secret"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.isDream).toBe(false);
    expect(marks.motifs).toEqual([]);
    // Private-but-unlocked is still private for analytics.
    expect(
      extractDreamMarks(
        entry("2026-11-02", { private: true, locked: false, dream: true }),
      ).withheldPrivate,
    ).toBe(true);
  });

  it("builds storable tags, null for unusable values", () => {
    expect(dreamTagFor()).toBe("dream");
    expect(dreamTagFor("Locked Door")).toBe("dream:locked-door");
    expect(dreamTagFor("  ")).toBeNull();
    expect(dreamMotifTagFor("teeth")).toBe("motif:teeth");
    expect(dreamPersonTagFor("Mom")).toBe("person:mom");
    expect(dreamPlaceTagFor("lake house")).toBe("place:lake-house");
    expect(dreamKindTagFor("lucid")).toBe("dream-kind:lucid");
    expect(wakingFeelingTagFor("calm")).toBe("waking-feeling:calm");
    expect(dreamNightTagFor("2026-11-01")).toBe("dream-night:2026-11-01");
    expect(dreamNightTagFor("2026-02-30")).toBeNull();
    expect(recordedAfterTagFor("on waking")).toBe("recorded-after:on-waking");
    expect(recallTagFor("most")).toBe("recall:most");
    expect(dreamClarityTagFor(4)).toBe("clarity:4");
    expect(dreamClarityTagFor(7)).toBeNull();
    // Round-trip: a built tag marks the way it claims to.
    expect(
      extractDreamMarks(entry("2026-11-02", { tags: [dreamTagFor("teeth")!] }))
        .motifs,
    ).toEqual(["teeth"]);
  });
});

// ---------------------------------------------------------------------------
// text profile: wording counts only
// ---------------------------------------------------------------------------

describe("profileDreamText", () => {
  it("counts structure, senses, and phrase sets on marked text", () => {
    const profile = profileDreamText(
      'The cold wind, a bright sky. "Fly," she whispered. Suddenly the stairs turned into water. Then I woke up.',
    );
    expect(profile.sentences).toBe(4);
    expect(profile.quotedSpans).toBe(1);
    expect(profile.transitionPhrases).toBe(2); // suddenly + turned into
    expect(profile.wakingPhrases).toBe(1); // then i woke (longest match)
    expect(profile.shapes).toContain("dialogue-bearing");
    expect(profile.shapes).toContain("transition-bearing");
    expect(profile.shapes).toContain("waking-close");
    const sight = profile.senses.find((s) => s.sense === "sight")!;
    expect(sight.hits).toBeGreaterThan(0);
    expect(profile.sensesPresent).toBeGreaterThanOrEqual(3);
  });

  it("counts overlapping phrases once, longest first", () => {
    expect(profileDreamText("Then suddenly it shifted.").transitionPhrases)
      .toBe(2); // then suddenly + shifted, not suddenly again
    expect(profileDreamText("I knew I was dreaming.").lucidityPhrases).toBe(1);
    expect(
      profileDreamText("That's all I remember, a fragment.").recallGapPhrases,
    ).toBe(2);
  });

  it("lucidity wording never classifies an entry as lucid", () => {
    const e = entry("2026-11-02", {
      dream: true,
      bodyText: "I knew I was dreaming and became lucid.",
    });
    const { marks, profile } = profileDreamEntry(e);
    expect(profile!.lucidityPhrases).toBe(2);
    expect(marks.kinds).toEqual([]); // no writer kind mark, no kind
    const depth = depthOf([e]);
    expect(depth.lucidityWordingEntries).toBe(1);
    expect(depth.kindTaggedEntries).toBe(0);
    expect(depth.kinds).toEqual([]);
  });

  it("shapes: single-line, itemized, paragraphs, question close", () => {
    expect(profileDreamText("one line only").shapes).toContain("single-line");
    expect(
      profileDreamText("- a door\n- a staircase\n- cold water").shapes,
    ).toContain("itemized");
    expect(profileDreamText("First part.\n\nSecond part.").shapes).toContain(
      "multi-paragraph",
    );
    const q = profileDreamText("I was flying. Why was the lake below me?");
    expect(q.questions).toBe(1);
    expect(q.shapes).toContain("question-closing");
    expect(profileDreamText("").words).toBe(0);
    expect(profileDreamText(undefined).shapes).toEqual([]);
  });

  it("waking-close requires waking wording in the closing sentence", () => {
    const early = profileDreamText(
      "Then I woke up. Wait, before that there was a long hallway and a door.",
    );
    expect(early.wakingPhrases).toBe(1);
    expect(early.shapes).not.toContain("waking-close");
  });

  it("guarded profile withholds private text entirely", () => {
    const result = profileDreamEntry(
      entry("2026-11-02", {
        private: true,
        locked: true,
        dream: true,
        bodyText: "secret flying",
      }),
    );
    expect(result.withheldPrivate).toBe(true);
    expect(result.profile).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// aggregate over the hand-counted fixture
// ---------------------------------------------------------------------------

describe("dreamDepth aggregate", () => {
  it("counts only writer-marked entries, exclusions stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.entriesInRange).toBe(9);
    expect(depth.countedEntries).toBe(8);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.futureExcluded).toBe(1);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.dreamEntries).toBe(6);
    expect(depth.unmarkedEntries).toBe(2);
    expect(depth.dreamShare).toBe(0.75);
    expect(depth.dreamDays).toBe(6);
    expect(depth.firstDreamDay).toBe("2026-06-02");
    expect(depth.lastDreamDay).toBe("2026-12-08");
    expect(depth.spanDays).toBe(190);
    expect(depth.sourceCounts).toEqual([
      { source: "field", entries: 1 },
      { source: "motif", entries: 4 },
      { source: "tag", entries: 1 },
      { source: "method", entries: 0 },
      { source: "prompt", entries: 1 },
    ]);
    expect(depth.label).toContain("6 writer-marked dream entries");
    expect(depth.label).toContain("1 private entry excluded unread");
    expect(depth.label).toContain("1 future-dated entry excluded");
    expect(depth.disclaimer).toBe(DREAM_DEPTH_DISCLAIMER);
  });

  it("word counts, bands, shapes, and wording totals", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalWords).toBe(106);
    expect(depth.meanWords).toBe(17.67);
    expect(depth.medianWords).toBe(18.5);
    expect(depth.minWords).toBe(0);
    expect(depth.maxWords).toBe(37);
    expect(depth.emptyEntries).toBe(1);
    expect(
      depth.lengthBands.map((b) => [b.key, b.entries]),
    ).toEqual([
      ["empty", 1],
      ["1-50", 5],
      ["51-150", 0],
      ["151-300", 0],
      ["301-600", 0],
      ["601+", 0],
    ]);
    const shape = (key: string) =>
      depth.shapes.find((s) => s.shape === key)?.entries ?? 0;
    expect(shape("single-line")).toBe(5);
    expect(shape("dialogue-bearing")).toBe(1);
    expect(shape("fragmentary-wording")).toBe(1);
    expect(shape("transition-bearing")).toBe(2);
    expect(shape("waking-close")).toBe(2);
    expect(depth.dialogueEntries).toBe(1);
    expect(depth.totalQuotedSpans).toBe(1);
    expect(depth.sensoryEntries).toBe(5);
    expect(depth.meanSensesPresent).toBe(2);
    expect(depth.recallGapEntries).toBe(1);
    expect(depth.totalRecallGapPhrases).toBe(2);
    expect(depth.transitionEntries).toBe(2);
    expect(depth.totalTransitionPhrases).toBe(4);
    expect(depth.wakingEntries).toBe(2);
    expect(depth.totalWakingPhrases).toBe(2);
    expect(depth.lucidityWordingEntries).toBe(1);
    expect(depth.totalLucidityPhrases).toBe(1);
  });

  it("motif traces, recurrence, returns, and co-occurrence", () => {
    const depth = depthOf(mainFixture());
    expect(depth.motifTaggedEntries).toBe(4);
    expect(depth.motifUntaggedEntries).toBe(2);
    expect(depth.distinctMotifs).toBe(3);
    expect(depth.motifsNamedOnce).toBe(2);
    expect(depth.recurringMotifs).toBe(1);
    const flying = depth.motifs.find((m) => m.label === "flying")!;
    expect(flying.entries).toBe(3);
    expect(flying.days).toBe(3);
    expect(flying.share).toBe(0.75);
    expect(flying.firstSeen).toBe("2026-06-02");
    expect(flying.lastSeen).toBe("2026-12-01");
    // Jun 2 -> Sep 6 is 96 quiet days (a return); Sep 6 -> Dec 1 is 86.
    expect(flying.returnsAfterQuiet).toBe(1);
    expect(flying.longestGapDays).toBe(96);
    expect(depth.motifCoOccurrence).toEqual([
      { first: "flying", second: "locked-door", count: 1 },
    ]);
    // The private motif and the unmarked entries never appear.
    expect(depth.motifs.map((m) => m.label)).not.toContain("secret-motif");
  });

  it("people, places, kinds, and waking feelings as named", () => {
    const depth = depthOf(mainFixture());
    expect(depth.people.map((p) => [p.label, p.entries])).toEqual([
      ["mom", 2],
      ["dad", 1],
    ]);
    expect(depth.distinctPlaces).toBe(3);
    expect(depth.kinds.map((k) => [k.label, k.entries])).toEqual([
      ["recurring", 2],
      ["nightmare", 1],
    ]);
    // The unmarked entry's lucid kind does not leak in.
    expect(depth.kinds.map((k) => k.label)).not.toContain("lucid");
    expect(depth.wakingFeelings.map((f) => f.label).sort()).toEqual([
      "calm",
      "uneasy",
    ]);
  });

  it("stated nights, lag bands, and the future night set aside", () => {
    const depth = depthOf(mainFixture());
    expect(depth.nightDatedEntries).toBe(4);
    expect(depth.futureNightEntries).toBe(1);
    expect(depth.earliestNight).toBe("2026-06-01");
    expect(depth.latestNight).toBe("2026-11-30");
    expect(depth.medianLagDays).toBe(1);
    expect(depth.meanLagDays).toBe(1.5);
    expect(depth.maxLagDays).toBe(3);
    expect(depth.lagBands.map((b) => [b.key, b.entries])).toEqual([
      ["same-day", 0],
      ["next-day", 3],
      ["2-3", 1],
      ["4-7", 0],
      ["8+", 0],
    ]);
    const future = depth.profiles.find((p) => p.night === "2027-01-01")!;
    expect(future.lagDays).toBeNull();
    expect(depth.observations.join(" ")).toContain(
      "dream night after the entry's own day",
    );
  });

  it("writer-stated delay, recall, and clarity distributed as stated", () => {
    const depth = depthOf(mainFixture());
    expect(depth.recordedAfterTaggedEntries).toBe(3);
    expect(depth.recordedAfterUses.map((u) => [u.label, u.entries])).toEqual([
      ["on-waking", 2],
      ["later-that-day", 1],
    ]);
    expect(depth.recallUses.map((u) => [u.label, u.entries])).toEqual([
      ["most", 2],
      ["fragment", 1],
    ]);
    expect(depth.clarityTaggedEntries).toBe(4);
    expect(depth.clarityUses).toEqual([
      { clarity: 2, entries: 1, share: 0.25 },
      { clarity: 4, entries: 2, share: 0.5 },
      { clarity: 5, entries: 1, share: 0.25 },
    ]);
    expect(depth.meanClarity).toBe(3.75);
    expect(depth.medianClarity).toBe(4);
  });

  it("methods, prompts, and mood co-tags are counts only", () => {
    const depth = depthOf(mainFixture());
    expect(depth.promptTaggedEntries).toBe(1);
    expect(depth.prompts).toEqual([
      {
        promptId: "dream-1",
        isDreamPrompt: true,
        entries: 1,
        firstSeen: "2026-12-01",
        lastSeen: "2026-12-01",
      },
    ]);
    expect(depth.moodTaggedEntries).toBe(2);
    expect(depth.moodCoTags).toEqual([
      { label: "calm", entries: 2, share: 1 },
    ]);
  });

  it("monthly periods keep empty months and private counts", () => {
    const depth = depthOf(mainFixture());
    expect(depth.periods.map((p) => p.key)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    const dec = depth.periods[depth.periods.length - 1];
    expect(dec.dreamEntries).toBe(2);
    expect(dec.privateEntries).toBe(1);
    expect(dec.entries).toBe(5); // 2 dream + 2 unmarked + 1 private
    const jul = depth.periods[1];
    expect(jul.dreamEntries).toBe(0);
    expect(jul.meanWords).toBe(0);
    expect(depth.truncatedPeriods).toBe(0);
  });

  it("observations are gated, descriptive, and interpretation-free", () => {
    const depth = depthOf(mainFixture());
    const copy = [
      depth.label,
      depth.disclaimer,
      ...depth.observations,
      dreamDepthText(depth),
    ].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(copy).not.toMatch(INTERPRETATION_COPY);
    expect(depth.observations[0]).toContain("6 of 8 counted entries");
    expect(depth.observations.join(" ")).toContain(
      "no meaning is assigned to any motif",
    );
    // No body text leaks into the plain-text scaffold.
    expect(dreamDepthText(depth)).not.toContain("golden");
    expect(dreamDepthText(depth)).not.toContain("secret");
    expect(dreamDepthText(depth)).toContain("Named motifs (your tag words):");
  });

  it("chart data mirrors periods, motifs, senses, and lag bands", () => {
    const depth = depthOf(mainFixture());
    const chart = dreamDepthChart(depth);
    expect(chart.points).toHaveLength(7);
    expect(chart.points[0].x).toBe(0);
    expect(chart.points[6].x).toBe(1);
    expect(chart.motifs[0]).toEqual({ label: "flying", entries: 3 });
    expect(chart.senses).toHaveLength(5);
    expect(chart.lagBands.map((b) => b.entries)).toEqual([0, 3, 1, 0, 0]);
  });

  it("is deterministic regardless of input order", () => {
    const forward = depthOf(mainFixture());
    const reversed = depthOf([...mainFixture()].reverse());
    expect(reversed.dreamEntries).toBe(forward.dreamEntries);
    expect(reversed.totalWords).toBe(forward.totalWords);
    expect(reversed.motifs).toEqual(forward.motifs);
    expect(reversed.periods).toEqual(forward.periods);
    expect(reversed.label).toBe(forward.label);
  });
});

// ---------------------------------------------------------------------------
// ranges, truncation, comparison, empty states
// ---------------------------------------------------------------------------

describe("dreamDepth ranges and caps", () => {
  it("empty input and unmarked-only input say so plainly", () => {
    const empty = depthOf([]);
    expect(empty.dreamEntries).toBe(0);
    expect(empty.from).toBeNull();
    expect(empty.periods).toEqual([]);
    expect(empty.label).toBe("No writer-marked dream entries in range.");
    expect(empty.observations[0]).toContain("nothing marked as dream");
    const unmarked = depthOf([entry("2026-11-02"), entry("2026-11-03")]);
    expect(unmarked.dreamEntries).toBe(0);
    expect(unmarked.observations[0]).toContain("carries a dream mark");
    expect(unmarked.observations[0]).toContain(
      "says nothing about whether you dreamed",
    );
    expect(dreamDepthText(unmarked)).toContain(
      "No writer-marked dream entries in this range yet.",
    );
  });

  it("from/to narrow the range; inverted range counts nothing", () => {
    const narrowed = depthOf(mainFixture(), {
      from: "2026-09-01",
      to: "2026-10-31",
    });
    expect(narrowed.dreamEntries).toBe(2);
    expect(narrowed.periods.map((p) => p.key)).toEqual(["2026-09", "2026-10"]);
    const inverted = depthOf(mainFixture(), {
      from: "2026-10-01",
      to: "2026-09-01",
    });
    expect(inverted.entriesInRange).toBe(0);
    expect(inverted.dreamEntries).toBe(0);
    expect(inverted.periods).toEqual([]);
  });

  it("invalid timestamps are excluded and counted, never thrown on", () => {
    const bad = entry("2026-11-02", { dream: true });
    bad.createdAt = NaN;
    const depth = depthOf([bad, entry("2026-11-02", { dream: true })]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.dreamEntries).toBe(1);
    expect(depth.label).toContain("1 entry with an unusable date excluded");
  });

  it("caps truncate shown profiles/labels, never the totals", () => {
    const many: DreamEntry[] = [];
    for (let i = 0; i < 10; i++) {
      many.push(
        entry(`2026-11-${String(i + 1).padStart(2, "0")}`, {
          tags: [`dream:motif-${i}`],
          bodyText: "a door",
        }),
      );
    }
    const depth = depthOf(many, { maxProfiles: 3, maxLabels: 4 });
    expect(depth.dreamEntries).toBe(10);
    expect(depth.profiles).toHaveLength(3);
    expect(depth.truncatedProfiles).toBe(7);
    // Most recent profiles are the ones shown.
    expect(depth.profiles[0].dateKey).toBe("2026-11-08");
    expect(depth.distinctMotifs).toBe(10);
    expect(depth.motifs).toHaveLength(4);
    expect(depth.truncatedMotifs).toBe(6);
    expect(depth.observations.join(" ")).toContain(
      "totals cover all 10 dream entries",
    );
  });

  it("period cap keeps the most recent months, stated", () => {
    const depth = depthOf(
      [
        entry("1990-01-15", { dream: true }),
        entry("2026-11-02", { dream: true }),
      ],
      { today: TODAY },
    );
    expect(depth.periods).toHaveLength(366);
    expect(depth.truncatedPeriods).toBeGreaterThan(0);
    expect(depth.periods[depth.periods.length - 1].key).toBe("2026-11");
    expect(depth.dreamEntries).toBe(2); // totals still cover both
  });

  it("earlier/later comparison is sample-gated and descriptive", () => {
    const entries: DreamEntry[] = [];
    // 4 earlier short entries, 4 later longer ones, over ~2 months.
    for (let i = 0; i < 4; i++) {
      entries.push(
        entry(`2026-09-0${i + 1}`, {
          tags: ["dream:door", `dream-night:2026-09-0${i + 1}`],
          bodyText: "a door",
        }),
      );
      entries.push(
        entry(`2026-11-0${i + 1}`, {
          dream: true,
          bodyText:
            "a long hallway with cold rain on the window and a voice humming somewhere far below the bright stairs",
        }),
      );
    }
    const depth = depthOf(entries);
    expect(depth.comparison).not.toBeNull();
    expect(depth.comparison!.earlierEntries).toBe(4);
    expect(depth.comparison!.laterEntries).toBe(4);
    expect(depth.comparison!.earlierMeanWords).toBe(2);
    expect(depth.comparison!.laterMeanWords).toBeGreaterThan(10);
    expect(depth.comparison!.earlierMotifTaggedShare).toBe(1);
    expect(depth.comparison!.laterMotifTaggedShare).toBe(0);
    expect(depth.comparison!.earlierMeanLagDays).toBe(0);
    expect(depth.comparison!.laterMeanLagDays).toBeNull();
    // A handful of entries gets no comparison dressed as a pattern.
    expect(depthOf(entries.slice(0, 4)).comparison).toBeNull();
  });

  it("return window is configurable and never lapse-framed", () => {
    const entries = [
      entry("2026-09-01", { tags: ["dream:flying"] }),
      entry("2026-10-15", { tags: ["dream:flying"] }),
    ];
    const wide = depthOf(entries);
    expect(wide.motifs[0].returnsAfterQuiet).toBe(0); // 44 < 90
    expect(wide.motifs[0].longestGapDays).toBe(44);
    const narrow = depthOf(entries, { motifReturnQuietDays: 30 });
    expect(narrow.motifs[0].returnsAfterQuiet).toBe(1);
    expect(narrow.observations.join(" ")).not.toMatch(BANNED_COPY);
  });
});
