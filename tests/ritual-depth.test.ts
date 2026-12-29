/*
 * Wave 21 lane 4 tests: ritual depth (ritualDepth.ts).
 * Anchors: only writer-marked entries count, titles/body are never
 * scanned for marks, phase/anchor aliases fold while unknown words
 * stay as the writer's custom marks, step order and repeats are kept
 * exactly as recorded, minutes are read only as recorded (never
 * derived from timestamps), private entries count by existence with
 * their marks unread and exclusions stated, quiet stretches subtract
 * nothing and returns are counted as returns, and there is no score,
 * ranking, schedule pressure, or efficacy claim anywhere in the
 * result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  RITUAL_ANCHORS,
  RITUAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  RITUAL_DEPTH_DISCLAIMER,
  RITUAL_PHASES,
  extractRitualMarks,
  isRitualEntry,
  normalizeRitualAnchor,
  normalizeRitualLabel,
  normalizeRitualMinutes,
  normalizeRitualPhase,
  profileRitualEntry,
  profileRitualText,
  ritualAnchorTagFor,
  ritualCueTagFor,
  ritualDepth,
  ritualDepthChart,
  ritualDepthText,
  ritualHourBandForHour,
  ritualLocalHour,
  ritualMinutesTagFor,
  ritualPhaseTagFor,
  ritualPlaceTagFor,
  ritualStepTagFor,
  ritualTagFor,
  ritualWeekdayOf,
  type RitualEntry,
} from "../src/journal/ritualDepth";

const TZ = "America/New_York";
const TODAY = "2026-12-10";
/** Epoch ms for a local EST wall-clock time (fixtures avoid DST days). */
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<RitualEntry> = {},
): RitualEntry => ({
  id: `ritual-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: RitualEntry[], options = {}) =>
  ritualDepth(entries, { today: TODAY, timeZone: TZ, ...options });

/**
 * Six ritual entries across six days, plus an unmarked entry, a
 * private entry carrying ritual tags, and an explicit opt-out.
 * Days: 11-02, 11-03, 11-04, 11-08, 12-09, 12-10.
 */
const mainFixture = (): RitualEntry[] => [
  entry("2026-11-02", 7, {
    ritualName: "Morning Pages",
    ritualPhases: ["opening", "settling", "writing", "closing"],
    ritualAnchor: "morning",
    ritualPlace: "desk",
    ritualCue: "kettle",
    ritualSteps: ["make tea", "sit", "write"],
    ritualMinutes: 20,
    mood: "calm",
    energy: 4,
    methodId: "freewrite",
    bodyText: "- make tea\n- sit\n- write three pages",
  }),
  entry("2026-11-03", 7, {
    tags: [
      "ritual:morning-pages",
      "ritual-phase:begin",
      "ritual-phase:write",
      "ritual-phase:close",
      "ritual-anchor:dawn",
      "ritual-place:desk",
      "ritual-step:make-tea",
      "ritual-step:sit",
      "ritual-step:write",
      "ritual-minutes:25",
      "mood:calm",
    ],
  }),
  entry("2026-11-04", 21, {
    ritualName: "evening review",
    ritualPhases: ["reviewing", "closing"],
    ritualAnchor: "before sleep",
    ritualPlace: "bed",
    ritualCue: "lamp",
    ritualSteps: ["reread", "note tomorrow"],
    ritualMinutes: "10 min",
  }),
  entry("2026-11-08", 7, {
    ritual: "morning-pages",
    ritualAnchor: "morning",
    ritualPlace: "desk",
    ritualSteps: ["make tea", "sit", "write"],
    ritualMinutes: 20,
  }),
  entry("2026-12-09", 7, {
    ritualNames: ["morning-pages", "evening-review"],
    ritualPhases: ["opening", "writing", "closing"],
    ritualAnchor: "morning",
    ritualPlace: "desk",
    ritualCue: "kettle",
    ritualSteps: ["make tea", "write"],
    ritualMinutes: 15,
  }),
  entry("2026-12-10", 22, {
    tags: [
      "ritual",
      "ritual-phase:stargazing",
      "ritual-anchor:after-shift",
      "ritual-step:breathe",
      "ritual-step:breathe",
      "ritual-step:write",
    ],
  }),
  entry("2026-12-01", 12, { bodyText: "a long ceremony with candles and tea" }),
  entry("2026-12-02", 7, {
    private: true,
    tags: ["ritual:secret-ritual", "ritual-step:hidden-step"],
  }),
  entry("2026-12-03", 7, { ritual: false, tags: ["ritual:morning-pages"] }),
];

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|works|effective|heals|improves|boosts|score|ranked|best ritual/i;

// ---------------------------------------------------------------------------
// vocabularies + normalization
// ---------------------------------------------------------------------------

describe("ritual vocabularies", () => {
  it("folds phase aliases and keeps unknown words custom", () => {
    expect(normalizeRitualPhase("begin")).toBe("opening");
    expect(normalizeRitualPhase(" Arriving ")).toBe("opening");
    expect(normalizeRitualPhase("grounding")).toBe("settling");
    expect(normalizeRitualPhase("re-reading")).toBe("reviewing");
    expect(normalizeRitualPhase("sealing")).toBe("closing");
    expect(normalizeRitualPhase("stargazing")).toBeNull();
    expect(normalizeRitualPhase("")).toBeNull();
    expect(normalizeRitualPhase(42)).toBeNull();
    expect(RITUAL_PHASES).toEqual([
      "opening",
      "settling",
      "writing",
      "pausing",
      "reviewing",
      "closing",
    ]);
  });

  it("folds anchor aliases and keeps unknown words custom", () => {
    expect(normalizeRitualAnchor("dawn")).toBe("morning");
    expect(normalizeRitualAnchor("first thing")).toBe("waking");
    expect(normalizeRitualAnchor("bedtime")).toBe("before-sleep");
    expect(normalizeRitualAnchor("once a week")).toBe("weekly");
    expect(normalizeRitualAnchor("after-shift")).toBeNull();
    expect(RITUAL_ANCHORS).toContain("occasional");
  });

  it("normalizes labels for case and spacing only", () => {
    expect(normalizeRitualLabel("  Make Tea! ")).toBe("make-tea");
    expect(normalizeRitualLabel("#desk_corner")).toBe("desk-corner");
    expect(normalizeRitualLabel("tea")).not.toBe(normalizeRitualLabel("making tea"));
    expect(normalizeRitualLabel("!!!")).toBeNull();
    expect(normalizeRitualLabel("x".repeat(61))).toBeNull();
    expect(normalizeRitualLabel(null)).toBeNull();
  });

  it("parses recorded minutes and rejects the rest", () => {
    expect(normalizeRitualMinutes(20)).toBe(20);
    expect(normalizeRitualMinutes("20")).toBe(20);
    expect(normalizeRitualMinutes("20 min")).toBe(20);
    expect(normalizeRitualMinutes("7.6m")).toBe(8);
    expect(normalizeRitualMinutes(0)).toBeNull();
    expect(normalizeRitualMinutes(-5)).toBeNull();
    expect(normalizeRitualMinutes(1441)).toBeNull();
    expect(normalizeRitualMinutes("a while")).toBeNull();
    expect(normalizeRitualMinutes(Number.NaN)).toBeNull();
  });

  it("maps hours to bands and date keys to weekdays", () => {
    expect(ritualHourBandForHour(3)).toBe("overnight");
    expect(ritualHourBandForHour(7)).toBe("early-morning");
    expect(ritualHourBandForHour(12)).toBe("midday");
    expect(ritualHourBandForHour(22)).toBe("late-evening");
    expect(ritualHourBandForHour(24)).toBe("overnight");
    expect(ritualWeekdayOf("2026-11-02")).toBe(1); // Monday
    expect(ritualWeekdayOf("2026-11-08")).toBe(0); // Sunday
    expect(ritualLocalHour(at("2026-12-10", 22), TZ)).toBe(22);
  });
});

// ---------------------------------------------------------------------------
// mark extraction
// ---------------------------------------------------------------------------

describe("extractRitualMarks", () => {
  it("reads fields, preserving phase and step order and repeats", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        ritualName: "Morning Pages",
        ritualPhases: ["writing", "opening", "writing"],
        ritualSteps: ["sit", "sit", "write"],
        ritualAnchor: "dawn",
        ritualMinutes: 15,
      }),
    );
    expect(marks.isRitual).toBe(true);
    expect(marks.source).toBe("field");
    expect(marks.names).toEqual(["morning-pages"]);
    expect(marks.phases).toEqual(["writing", "opening", "writing"]);
    expect(marks.steps).toEqual(["sit", "sit", "write"]);
    expect(marks.anchor).toBe("morning");
    expect(marks.minutes).toBe(15);
  });

  it("reads namespaced tags and merges them after fields", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        ritualSteps: ["sit"],
        tags: [
          "#ritual:morning-pages",
          "ritual-step:write",
          "ritual-place:desk",
          "ritual-cue:kettle",
          "ordinary-tag",
        ],
      }),
    );
    expect(marks.source).toBe("field-and-tag");
    expect(marks.names).toEqual(["morning-pages"]);
    expect(marks.steps).toEqual(["sit", "write"]);
    expect(marks.places).toEqual(["desk"]);
    expect(marks.cues).toEqual(["kettle"]);
  });

  it("never scans title or body for marks", () => {
    const unmarked = entry("2026-12-01", 7, {
      title: "my morning ritual",
      bodyText: "opening phase, make tea, sit, write, closing phase",
    });
    expect(isRitualEntry(unmarked)).toBe(false);
    expect(extractRitualMarks(unmarked).source).toBe("none");
  });

  it("explicit ritual:false overrides every other mark", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        ritual: false,
        ritualName: "morning-pages",
        tags: ["ritual:morning-pages", "ritual-step:sit"],
      }),
    );
    expect(marks.isRitual).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.names).toEqual([]);
  });

  it("private entries return empty marks, unread", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        private: true,
        ritualName: "secret",
        tags: ["ritual:secret", "ritual-step:hidden"],
      }),
    );
    expect(marks.isRitual).toBe(false);
    expect(marks.source).toBe("private");
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.names).toEqual([]);
    expect(marks.steps).toEqual([]);
  });

  it("keeps custom phase and anchor words as written", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 22, {
        tags: ["ritual", "ritual-phase:stargazing", "ritual-anchor:after-shift"],
      }),
    );
    expect(marks.phases).toEqual([]);
    expect(marks.customPhases).toEqual(["stargazing"]);
    expect(marks.anchor).toBeNull();
    expect(marks.customAnchor).toBe("after-shift");
  });

  it("first anchor and minutes win; extras and invalid marks are stated", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        ritual: true,
        ritualAnchor: "morning",
        ritualMinutes: 20,
        tags: [
          "ritual-anchor:evening",
          "ritual-minutes:45",
          "ritual-minutes:soon",
          "ritual-step:!!!",
        ],
      }),
    );
    expect(marks.anchor).toBe("morning");
    expect(marks.extraAnchors).toEqual(["evening"]);
    expect(marks.minutes).toBe(20);
    expect(marks.extraMinutes).toEqual([45]);
    expect(marks.invalidMarks).toEqual(["ritual-minutes", "ritual-step"]);
  });

  it("caps marks per entry and counts the truncation", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        ritualSteps: Array.from({ length: 55 }, (_, i) => `step-${i}`),
        ritualNames: Array.from({ length: 10 }, (_, i) => `name-${i}`),
      }),
    );
    expect(marks.steps).toHaveLength(50);
    expect(marks.names).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(7);
  });

  it("deduplicates names, places, and cues but not steps", () => {
    const marks = extractRitualMarks(
      entry("2026-12-01", 7, {
        ritualNames: ["pages", "Pages"],
        ritualPlaces: ["desk", "desk"],
        ritualSteps: ["sit", "sit"],
      }),
    );
    expect(marks.names).toEqual(["pages"]);
    expect(marks.places).toEqual(["desk"]);
    expect(marks.steps).toEqual(["sit", "sit"]);
  });
});

describe("ritual tag builders", () => {
  it("builds tags that round-trip through extraction", () => {
    const tags = [
      ritualTagFor("Morning Pages"),
      ritualPhaseTagFor("begin"),
      ritualPhaseTagFor("stargazing"),
      ritualAnchorTagFor("dawn"),
      ritualAnchorTagFor("after shift"),
      ritualPlaceTagFor("Desk Corner"),
      ritualCueTagFor("kettle"),
      ritualStepTagFor("make tea"),
      ritualMinutesTagFor("20 min"),
    ].filter((t): t is string => t !== null);
    const marks = extractRitualMarks(entry("2026-12-01", 7, { tags }));
    expect(marks.names).toEqual(["morning-pages"]);
    expect(marks.phases).toEqual(["opening"]);
    expect(marks.customPhases).toEqual(["stargazing"]);
    expect(marks.anchor).toBe("morning");
    expect(marks.extraAnchors).toEqual(["after-shift"]);
    expect(marks.places).toEqual(["desk-corner"]);
    expect(marks.cues).toEqual(["kettle"]);
    expect(marks.steps).toEqual(["make-tea"]);
    expect(marks.minutes).toBe(20);
    expect(ritualTagFor()).toBe("ritual");
  });

  it("returns null for unusable tag values", () => {
    expect(ritualTagFor("!!!")).toBeNull();
    expect(ritualPhaseTagFor("")).toBeNull();
    expect(ritualAnchorTagFor("")).toBeNull();
    expect(ritualPlaceTagFor("")).toBeNull();
    expect(ritualCueTagFor("")).toBeNull();
    expect(ritualStepTagFor("")).toBeNull();
    expect(ritualMinutesTagFor(0)).toBeNull();
    expect(ritualMinutesTagFor("soon")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// text + entry profiles
// ---------------------------------------------------------------------------

describe("profileRitualText", () => {
  it("counts structure only", () => {
    const profile = profileRitualText(
      "# Morning\n\n- [x] make tea\n- [ ] sit\n\nWhat changed?\nThree pages done.",
    );
    expect(profile.headingLines).toBe(1);
    expect(profile.checklistLines).toBe(2);
    expect(profile.checkedLines).toBe(1);
    expect(profile.questionLines).toBe(1);
    expect(profile.paragraphs).toBe(3);
    expect(profile.shape).toBe("mixed");
    expect(profile.lengthBand).toBe("note");
  });

  it("classifies empty, single-line, and list shapes", () => {
    expect(profileRitualText(undefined).shape).toBe("empty");
    expect(profileRitualText("").words).toBe(0);
    expect(profileRitualText("one line only").shape).toBe("single-line");
    expect(profileRitualText("- a\n- b\n- c").shape).toBe("list");
    expect(profileRitualText("para one\n\npara two").shape).toBe("paragraphs");
    expect(profileRitualText("word ".repeat(600)).lengthBand).toBe("long");
  });
});

describe("profileRitualEntry", () => {
  it("profiles a marked entry with day, hour, moods, and method", () => {
    const profile = profileRitualEntry(
      entry("2026-11-02", 7, {
        ritualName: "morning-pages",
        mood: "calm",
        energy: 4,
        methodId: "freewrite",
      }),
      TZ,
    );
    expect(profile?.dateKey).toBe("2026-11-02");
    expect(profile?.weekday).toBe(1);
    expect(profile?.hour).toBe(7);
    expect(profile?.hourBand).toBe("early-morning");
    expect(profile?.moods).toEqual(["calm"]);
    expect(profile?.energyRating).toBe(4);
    expect(profile?.methodId).toBe("freewrite");
  });

  it("returns null for unmarked, private, off, and bad-timestamp entries", () => {
    expect(profileRitualEntry(entry("2026-12-01", 7), TZ)).toBeNull();
    expect(
      profileRitualEntry(entry("2026-12-01", 7, { private: true, ritual: true }), TZ),
    ).toBeNull();
    expect(
      profileRitualEntry(entry("2026-12-01", 7, { ritual: false }), TZ),
    ).toBeNull();
    const bad = entry("2026-12-01", 7, { ritual: true });
    bad.createdAt = Number.NaN;
    expect(profileRitualEntry(bad, TZ)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// aggregate: main fixture
// ---------------------------------------------------------------------------

describe("ritualDepth main fixture", () => {
  it("counts marked entries and states every exclusion", () => {
    const depth = depthOf(mainFixture());
    expect(depth.totalEntries).toBe(9);
    expect(depth.validEntries).toBe(9);
    expect(depth.ritualEntries).toBe(6);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.explicitOff).toBe(1);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.futureEntries).toBe(0);
    expect(depth.shareOfEntries).toBe(0.6667);
    expect(depth.ritualDays).toBe(6);
    expect(depth.firstDay).toBe("2026-11-02");
    expect(depth.lastDay).toBe("2026-12-10");
    expect(depth.spanDays).toBe(38);
    expect(depth.entriesPerRitualDay).toBe(1);
    expect(depth.disclaimer).toBe(RITUAL_DEPTH_DISCLAIMER);
    expect(depth.label).toContain("6 ritual entries across 6 days, naming 2 rituals.");
    expect(depth.label).toContain("1 private entry was counted by existence only");
    // The private ritual name never surfaces anywhere.
    expect(JSON.stringify(depth)).not.toContain("secret-ritual");
    expect(JSON.stringify(depth)).not.toContain("hidden-step");
  });

  it("traces named rituals with their phases, anchors, places, steps", () => {
    const depth = depthOf(mainFixture());
    expect(depth.namedEntries).toBe(5);
    expect(depth.unnamedEntries).toBe(1);
    expect(depth.distinctNames).toBe(2);
    const pages = depth.names[0];
    expect(pages.label).toBe("morning-pages");
    expect(pages.entries).toBe(4);
    expect(pages.days).toBe(4);
    expect(pages.firstDay).toBe("2026-11-02");
    expect(pages.lastDay).toBe("2026-12-09");
    expect(pages.share).toBe(0.6667);
    expect(pages.topAnchors).toEqual([{ label: "morning", entries: 4 }]);
    expect(pages.topPlaces).toEqual([{ label: "desk", entries: 4 }]);
    expect(pages.topCues).toEqual([{ label: "kettle", entries: 2 }]);
    expect(pages.minutes).toEqual({ entries: 4, totalMinutes: 80, medianMinutes: 20 });
    const review = depth.names[1];
    expect(review.label).toBe("evening-review");
    expect(review.entries).toBe(2);
    expect(depth.namePairs).toEqual([
      { names: ["evening-review", "morning-pages"], entries: 1, share: 0.1667 },
    ]);
  });

  it("counts phases, custom phases, and phase sequences as recorded", () => {
    const depth = depthOf(mainFixture());
    const byPhase = Object.fromEntries(depth.phases.map((p) => [p.phase, p]));
    expect(byPhase.opening.entries).toBe(3);
    expect(byPhase.settling.entries).toBe(1);
    expect(byPhase.writing.entries).toBe(3);
    expect(byPhase.pausing.entries).toBe(0);
    expect(byPhase.reviewing.entries).toBe(1);
    expect(byPhase.closing.entries).toBe(4);
    expect(depth.customPhases.map((p) => p.label)).toEqual(["stargazing"]);
    expect(depth.phaseSequence.entriesWithPhases).toBe(4);
    expect(depth.phaseSequence.entriesWithPhaseSequence).toBe(4);
    expect(depth.phaseSequence.startsWithOpening).toBe(3);
    expect(depth.phaseSequence.endsWithClosing).toBe(4);
    expect(depth.phaseSequence.transitions[0]).toEqual({
      from: "writing",
      to: "closing",
      occurrences: 3,
      entries: 3,
    });
  });

  it("counts anchors beside the hours entries were written", () => {
    const depth = depthOf(mainFixture());
    const byAnchor = Object.fromEntries(depth.anchors.map((a) => [a.anchor, a]));
    expect(byAnchor.morning.entries).toBe(4);
    expect(byAnchor["before-sleep"].entries).toBe(1);
    expect(byAnchor.evening.entries).toBe(0);
    expect(depth.customAnchors.map((a) => a.label)).toEqual(["after-shift"]);
    const morning = depth.anchorHourBands.find((a) => a.anchor === "morning");
    expect(morning?.entries).toBe(4);
    expect(
      morning?.bands.find((b) => b.band === "early-morning")?.entries,
    ).toBe(4);
    const sleep = depth.anchorHourBands.find((a) => a.anchor === "before-sleep");
    expect(sleep?.bands.find((b) => b.band === "evening")?.entries).toBe(1);
  });

  it("reads step sequences: pairs, first/last, repeats, exact sequences", () => {
    const depth = depthOf(mainFixture());
    const seqStats = depth.stepSequence;
    expect(seqStats.entriesWithSteps).toBe(6);
    expect(seqStats.entriesWithSequence).toBe(6);
    expect(seqStats.totalSteps).toBe(16);
    expect(seqStats.distinctSteps).toBe(6);
    expect(seqStats.medianStepsPerEntryWithSteps).toBe(3);
    expect(seqStats.maxStepsInOneEntry).toBe(3);
    expect(seqStats.repeatedStepEntries).toBe(1);
    expect(seqStats.totalAdjacentPairs).toBe(10);
    expect(seqStats.adjacentPairs[0]).toEqual({
      from: "make-tea",
      to: "sit",
      occurrences: 3,
      entries: 3,
      share: 0.3,
    });
    expect(seqStats.firstSteps[0].label).toBe("make-tea");
    expect(seqStats.firstSteps[0].entries).toBe(4);
    expect(seqStats.lastSteps[0].label).toBe("write");
    expect(seqStats.repeatedSequences).toEqual([
      {
        steps: ["make-tea", "sit", "write"],
        entries: 3,
        firstDay: "2026-11-02",
        lastDay: "2026-11-08",
      },
    ]);
    expect(depth.steps[0].label).toBe("write");
    expect(depth.places[0]).toMatchObject({ label: "desk", entries: 4, days: 4 });
    expect(depth.cues.map((c) => c.label)).toEqual(["kettle", "lamp"]);
  });

  it("summarizes writer-recorded minutes only", () => {
    const depth = depthOf(mainFixture());
    expect(depth.minutes.entries).toBe(5);
    expect(depth.minutes.totalMinutes).toBe(90);
    expect(depth.minutes.meanMinutes).toBe(18);
    expect(depth.minutes.medianMinutes).toBe(20);
    expect(depth.minutes.minMinutes).toBe(10);
    expect(depth.minutes.maxMinutes).toBe(25);
    const bands = Object.fromEntries(depth.minutes.bands.map((b) => [b.id, b.entries]));
    expect(bands).toEqual({
      "under-5": 0,
      "5-14": 1,
      "15-29": 4,
      "30-59": 0,
      "60-plus": 0,
    });
  });

  it("never derives minutes from timestamps", () => {
    const longOpen = entry("2026-12-01", 7, { ritual: true });
    longOpen.updatedAt = longOpen.createdAt + 3 * 3_600_000;
    const depth = depthOf([longOpen]);
    expect(depth.minutes.entries).toBe(0);
    expect(depth.minutes.totalMinutes).toBe(0);
    expect(depth.minutes.medianMinutes).toBeNull();
  });

  it("lays out weekdays, hour bands, periods, and windows", () => {
    const depth = depthOf(mainFixture());
    expect(depth.weekdays[1]).toMatchObject({ label: "Monday", entries: 1 });
    expect(depth.weekdays[3]).toMatchObject({ label: "Wednesday", entries: 2 });
    expect(depth.weekdays[0]).toMatchObject({ label: "Sunday", entries: 1 });
    const bands = Object.fromEntries(depth.hourBands.map((b) => [b.band, b.entries]));
    expect(bands["early-morning"]).toBe(4);
    expect(bands.evening).toBe(1);
    expect(bands["late-evening"]).toBe(1);
    expect(depth.periods).toEqual([
      { month: "2026-11", entries: 4, days: 4, distinctNames: 2, minutes: 75, share: 0.6667 },
      { month: "2026-12", entries: 2, days: 2, distinctNames: 2, minutes: 15, share: 0.3333 },
    ]);
    expect(depth.comparison.recent).toMatchObject({
      fromDay: "2026-11-11",
      toDay: "2026-12-10",
      ritualEntries: 2,
      ritualDays: 2,
      entriesInWindow: 5,
    });
    expect(depth.comparison.prior).toMatchObject({
      fromDay: "2026-10-12",
      toDay: "2026-11-10",
      ritualEntries: 4,
      entriesInWindow: 4,
    });
    expect(depth.comparison.entryDelta).toBe(-2);
  });

  it("counts gaps plainly and the return after a quiet stretch", () => {
    const depth = depthOf(mainFixture());
    expect(depth.gaps.betweenRitualDays).toBe(5);
    expect(depth.gaps.nextDay).toBe(3);
    expect(depth.gaps.quiet1To6).toBe(1);
    expect(depth.gaps.quiet30Plus).toBe(1);
    expect(depth.gaps.longestQuiet).toEqual({
      returnedOn: "2026-12-09",
      after: "2026-11-08",
      quietDays: 30,
    });
    expect(depth.gaps.returnAfterQuietDays).toBe(
      RITUAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    );
    expect(depth.gaps.returns).toHaveLength(1);
    expect(depth.gaps.daysSinceLastRitual).toBe(0);
    expect(depth.names[0].returnsAfterQuiet).toBe(1);
  });

  it("counts mood co-tags, energy, methods, and text shape", () => {
    const depth = depthOf(mainFixture());
    expect(depth.moodCoTags).toEqual([{ mood: "calm", entries: 2, share: 0.3333 }]);
    expect(depth.energyRatings).toEqual({ entries: 1, mean: 4, median: 4 });
    expect(depth.methods.map((m) => m.label)).toEqual(["freewrite"]);
    const shapes = Object.fromEntries(depth.shapes.map((s) => [s.shape, s.entries]));
    expect(shapes.list).toBe(1);
    expect(depth.totalWords).toBeGreaterThan(0);
    expect(depth.medianWords).not.toBeNull();
  });

  it("is order-independent and deterministic", () => {
    const fixture = mainFixture();
    const forward = depthOf(fixture);
    const reversed = depthOf([...fixture].reverse());
    expect(reversed).toEqual(forward);
    expect(depthOf(fixture)).toEqual(forward);
  });

  it("profiles are most-recent-first", () => {
    const depth = depthOf(mainFixture());
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-10",
      "2026-12-09",
      "2026-11-08",
      "2026-11-04",
      "2026-11-03",
      "2026-11-02",
    ]);
    expect(depth.profilesOmitted).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// aggregate: edges
// ---------------------------------------------------------------------------

describe("ritualDepth edges", () => {
  it("handles no entries at all", () => {
    const depth = depthOf([]);
    expect(depth.ritualEntries).toBe(0);
    expect(depth.firstDay).toBeNull();
    expect(depth.lastDay).toBeNull();
    expect(depth.spanDays).toBe(0);
    expect(depth.entriesPerRitualDay).toBeNull();
    expect(depth.names).toEqual([]);
    expect(depth.periods).toEqual([]);
    expect(depth.gaps.daysSinceLastRitual).toBeNull();
    expect(depth.gaps.longestQuiet).toBeNull();
    expect(depth.observations).toEqual([]);
    expect(depth.label).toContain("No entries are marked as ritual entries yet.");
    expect(ritualDepthText(depth)).toContain("No entries are marked");
  });

  it("handles entries with no ritual marks", () => {
    const depth = depthOf([entry("2026-12-01", 9), entry("2026-12-02", 9)]);
    expect(depth.ritualEntries).toBe(0);
    expect(depth.unmarkedEntries).toBe(2);
    expect(depth.shareOfEntries).toBe(0);
  });

  it("counts invalid timestamps and future entries, stating both", () => {
    const bad = entry("2026-12-01", 7, { ritual: true });
    bad.createdAt = Number.POSITIVE_INFINITY;
    const future = entry("2026-12-25", 7, { ritualName: "solstice" });
    const depth = depthOf([bad, future]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.validEntries).toBe(1);
    expect(depth.ritualEntries).toBe(1);
    expect(depth.futureEntries).toBe(1);
    expect(depth.gaps.daysSinceLastRitual).toBeNull();
    expect(depth.label).toContain("unusable timestamp");
    expect(depth.label).toContain("dated after today");
  });

  it("falls back on an unusable today and an unknown time zone", () => {
    const entries = [entry("2026-12-01", 7, { ritual: true })];
    const badToday = ritualDepth(entries, { today: "not-a-date", timeZone: TZ });
    expect(badToday.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(badToday.ritualEntries).toBe(1);
    const badZone = ritualDepth(entries, {
      today: TODAY,
      timeZone: "Nowhere/Special",
    });
    expect(badZone.ritualEntries).toBe(1);
    expect(badZone.today).toBe(TODAY);
  });

  it("respects caps and reports what was omitted", () => {
    const depth = depthOf(mainFixture(), {
      maxProfiles: 2,
      maxNames: 1,
      maxLabels: 1,
    });
    expect(depth.profiles).toHaveLength(2);
    expect(depth.profilesOmitted).toBe(4);
    expect(depth.names).toHaveLength(1);
    expect(depth.namesOmitted).toBe(1);
    expect(depth.distinctNames).toBe(2);
    expect(depth.places).toHaveLength(1);
    expect(depth.placesOmitted).toBe(1);
    expect(depth.stepsOmitted).toBe(5);
    const zero = depthOf(mainFixture(), { maxProfiles: 0, maxNames: -3 });
    expect(zero.profiles).toEqual([]);
    expect(zero.names).toEqual([]);
    expect(zero.namesOmitted).toBe(2);
  });

  it("honors a custom return threshold", () => {
    const depth = depthOf(mainFixture(), { returnAfterQuietDays: 3 });
    expect(depth.gaps.returns.map((r) => r.quietDays)).toEqual([3, 30]);
    const none = depthOf(mainFixture(), { returnAfterQuietDays: 31 });
    expect(none.gaps.returns).toEqual([]);
  });

  it("fills quiet months in periods with zeros", () => {
    const depth = depthOf([
      entry("2026-09-15", 7, { ritual: true }),
      entry("2026-12-15", 7, { ritual: true }),
    ]);
    expect(depth.periods.map((p) => [p.month, p.entries])).toEqual([
      ["2026-09", 1],
      ["2026-10", 0],
      ["2026-11", 0],
      ["2026-12", 1],
    ]);
    expect(depth.periodsTruncated).toBe(false);
  });

  it("aggregates invalid and extra marks across entries", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        ritual: true,
        ritualAnchor: "morning",
        tags: ["ritual-anchor:evening", "ritual-minutes:soon", "ritual-step:!!!"],
      }),
      entry("2026-12-02", 7, { ritual: true, ritualMinutes: 9999 }),
    ]);
    expect(depth.extraAnchors).toBe(1);
    expect(depth.invalidMarks).toEqual([
      { mark: "ritual-minutes", count: 2 },
      { mark: "ritual-step", count: 1 },
    ]);
    expect(depth.minutes.entries).toBe(0);
  });

  it("a later today never subtracts anything", () => {
    const entries = mainFixture();
    const now = depthOf(entries);
    const later = depthOf(entries, { today: "2027-06-01" });
    expect(later.ritualEntries).toBe(now.ritualEntries);
    expect(later.ritualDays).toBe(now.ritualDays);
    expect(later.names).toEqual(now.names);
    expect(later.gaps.daysSinceLastRitual).toBeGreaterThan(
      now.gaps.daysSinceLastRitual ?? 0,
    );
  });

  it("gates observations on sample size", () => {
    const thin = depthOf([
      entry("2026-12-01", 7, { ritualName: "pages", ritualMinutes: 20 }),
      entry("2026-12-02", 7, { ritualName: "pages", ritualMinutes: 20 }),
    ]);
    expect(thin.observations).toEqual([]);
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThanOrEqual(3);
    expect(depth.observations.join(" ")).toContain("morning-pages");
    expect(depth.observations.join(" ")).toContain("make-tea");
  });
});

// ---------------------------------------------------------------------------
// chart + text
// ---------------------------------------------------------------------------

describe("ritualDepthChart and ritualDepthText", () => {
  it("builds normalized bar series", () => {
    const chart = ritualDepthChart(depthOf(mainFixture()));
    expect(chart.names[0]).toEqual({ label: "morning-pages", value: 4, fraction: 1 });
    expect(chart.names[1].fraction).toBe(0.5);
    expect(chart.phases.map((b) => b.label)).toEqual([
      "Opening",
      "Settling",
      "Writing",
      "Pausing",
      "Reviewing",
      "Closing",
    ]);
    expect(chart.anchors.map((b) => b.label)).toEqual(["Morning", "Before sleep"]);
    expect(chart.weekdays[0].label).toBe("Monday");
    expect(chart.weekdays[6].label).toBe("Sunday");
    expect(chart.periods.map((b) => b.label)).toEqual(["2026-11", "2026-12"]);
    expect(chart.stepPairs[0]).toEqual({
      label: "make-tea → sit",
      value: 3,
      fraction: 1,
    });
  });

  it("chart of an empty depth is all zeros, never NaN", () => {
    const chart = ritualDepthChart(depthOf([]));
    expect(chart.names).toEqual([]);
    expect(chart.phases.every((b) => b.value === 0 && b.fraction === 0)).toBe(true);
    expect(JSON.stringify(chart)).not.toContain("NaN");
  });

  it("writes a plain-text summary with sample sizes", () => {
    const text = ritualDepthText(depthOf(mainFixture()));
    expect(text).toContain("Ritual entries: 6 of 9 entries (67%)");
    expect(text).toContain("morning-pages (4 entries, 4 days)");
    expect(text).toContain("Most-recorded step pair: make-tea then sit (3 of 10 pairs)");
    expect(text).toContain("Recorded minutes: 90 total across 5 entries, median 20");
    expect(text).toContain(RITUAL_DEPTH_DISCLAIMER);
  });

  it("copy carries no pressure, verdict, or efficacy language", () => {
    const depth = depthOf(mainFixture());
    const copy = [
      depth.label,
      depth.disclaimer,
      ...depth.observations,
      ritualDepthText(depth),
    ].join("\n");
    expect(copy).not.toMatch(BANNED_COPY);
    expect(JSON.stringify(depth)).not.toMatch(/"streak|"score|"rank/i);
  });
});
