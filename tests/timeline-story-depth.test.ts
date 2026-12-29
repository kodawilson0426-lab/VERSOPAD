// Wave22 lane3 — story timeline depth (descriptive). Pure model only:
// writer-declared strands/eras/entries read against draft order —
// concordance, excursions, coverage, dilation, causal chains, ages.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIMELINE_STORY_DAYS_PER_YEAR,
  TIMELINE_STORY_DISCLAIMER,
  TIMELINE_STORY_DURATION_BANDS,
  TIMELINE_STORY_PRESENTATIONS,
  TIMELINE_STORY_PRESENTATION_DEFS,
  TIMELINE_STORY_PRECISIONS,
  TIMELINE_STORY_PRECISION_DEFS,
  TIMELINE_STORY_ROLES,
  TIMELINE_STORY_ROLE_DEFS,
  TIMELINE_STORY_SEGMENTS,
  TIMELINE_STORY_SHAPES,
  TIMELINE_STORY_SHAPE_DEFS,
  TIMELINE_STORY_STATUSES,
  TIMELINE_STORY_STATUS_DEFS,
  TIMELINE_STORY_STRAND_KINDS,
  TIMELINE_STORY_STRAND_KIND_DEFS,
  TIMELINE_STORY_TRANSITION_KINDS,
  analyzeTimelineStory,
  buildTimelineStoryDepthReport,
  classifyTimelineStoryShape,
  classifyTimelineStoryTransition,
  compareTimelineStoryAnalyses,
  pruneTimelineStoryEntries,
  removeTimelineStoryEntry,
  removeTimelineStoryEra,
  removeTimelineStoryStrand,
  sanitizeTimelineStoryEntries,
  sanitizeTimelineStoryEntry,
  sanitizeTimelineStoryEra,
  sanitizeTimelineStoryEras,
  sanitizeTimelineStorySection,
  sanitizeTimelineStorySections,
  sanitizeTimelineStoryStrand,
  sanitizeTimelineStoryStrands,
  searchTimelineStoryEntries,
  searchTimelineStoryEras,
  searchTimelineStoryStrands,
  timelineStoryChronologicalEntries,
  timelineStoryEntriesInDayRange,
  timelineStoryEntryDurationDays,
  timelineStoryEntryEndDay,
  timelineStoryEraProfileFor,
  timelineStoryErasForDay,
  timelineStoryGroupProfiles,
  timelineStoryIntervalRelation,
  timelineStoryNameKey,
  timelineStoryPresentationById,
  timelineStoryPrecisionById,
  timelineStoryRoleById,
  timelineStorySectionsFromSections,
  timelineStorySegmentOf,
  timelineStoryShapeById,
  timelineStoryStatusById,
  timelineStoryStrandKindById,
  timelineStoryStrandTrackFor,
  upsertTimelineStoryEntry,
  upsertTimelineStoryEra,
  upsertTimelineStoryStrand,
  type TimelineStoryEntry,
  type TimelineStoryEra,
  type TimelineStorySectionRef,
  type TimelineStoryStrand,
} from "../src/story/timelineStoryDepth";

const strand = (
  partial: Partial<TimelineStoryStrand> & { id: string; name: string },
): TimelineStoryStrand =>
  sanitizeTimelineStoryStrand(partial) as TimelineStoryStrand;
const era = (
  partial: Partial<TimelineStoryEra> & { id: string; name: string },
): TimelineStoryEra => sanitizeTimelineStoryEra(partial) as TimelineStoryEra;
const entry = (
  partial: Partial<TimelineStoryEntry> & { id: string; title: string },
): TimelineStoryEntry =>
  sanitizeTimelineStoryEntry(partial) as TimelineStoryEntry;

const sections9 = (): TimelineStorySectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: "scene",
    wordCount: 1000,
  }));

const fixtureStrands = (): TimelineStoryStrand[] => [
  strand({ id: "main", name: "Main line", kind: "primary", status: "active" }),
  strand({ id: "past", name: "Founding years", kind: "flashback-line" }),
  strand({ id: "parallel", name: "Harbour line", kind: "parallel",
    linkedStrandIds: ["main"] }),
  strand({ id: "empty", name: "Unwritten line", status: "planned" }),
];

const fixtureEras = (): TimelineStoryEra[] => [
  era({ id: "founding", name: "Founding", startDay: -3650, endDay: -1,
    strandId: "past" }),
  era({ id: "present", name: "Present", startDay: 0, endDay: 100,
    strandId: "main" }),
  era({ id: "war", name: "The war", startDay: 10, endDay: 40 }),
  era({ id: "future", name: "Aftermath", startDay: 101, endDay: null }),
];

// Telling order: present opening, a two-entry founding excursion,
// a long summary the parallel line overlaps, convergence, aftermath,
// and an undated prophecy. One unplaced parallel entry, one archived.
const fixtureEntries = (): TimelineStoryEntry[] => [
  entry({ id: "e1", title: "The bell", strandId: "main", eraId: "present",
    sectionId: "s1", startDay: 0, endDay: 1, precision: "exact",
    presentation: "scene", role: "anchor", entityIds: ["mara", "jon"],
    locationIds: ["harbour"], discourseWords: 2000,
    ages: [{ entityId: "mara", ageYears: 30 },
      { entityId: "jon", ageYears: 40 }] }),
  entry({ id: "e2", title: "The letter", strandId: "main", eraId: "present",
    sectionId: "s2", startDay: 2, precision: "exact",
    presentation: "scene", entityIds: ["mara"],
    causalPredecessorIds: ["e1"],
    ages: [{ entityId: "mara", ageYears: 30 }] }),
  entry({ id: "e3", title: "Founding fire", strandId: "past",
    eraId: "founding", sectionId: "s3", startDay: -3650, endDay: -3640,
    precision: "approximate", presentation: "memory", role: "origin",
    entityIds: ["mara"], discourseWords: 5000, intentionalAnachrony: true,
    ages: [{ entityId: "mara", ageYears: 20 }] }),
  entry({ id: "e4", title: "Rebuilding", strandId: "past",
    eraId: "founding", sectionId: "s4", startDay: -3600,
    precision: "approximate", presentation: "summary",
    entityIds: ["mara"], intentionalAnachrony: true,
    ages: [{ entityId: "mara", ageYears: 20 }] }),
  entry({ id: "e5", title: "The long war", strandId: "main", eraId: "war",
    sectionId: "s5", startDay: 5, endDay: 35, precision: "approximate",
    presentation: "summary", discourseWords: 3000,
    causalPredecessorIds: ["e2"] }),
  entry({ id: "e6", title: "Harbour blockade", strandId: "parallel",
    eraId: "present", sectionId: "s6", startDay: 6, endDay: 8,
    precision: "exact", presentation: "scene", role: "convergence",
    entityIds: ["jon"], causalPredecessorIds: ["e2"] }),
  entry({ id: "e7", title: "The return", strandId: "main", eraId: "present",
    sectionId: "s7", startDay: 40, precision: "exact",
    presentation: "scene", role: "turning-point", entityIds: ["mara"],
    causalPredecessorIds: ["e5", "e6"],
    ages: [{ entityId: "mara", ageYears: 30.1 }] }),
  entry({ id: "e8", title: "Jon's confession", strandId: "main",
    eraId: "present", sectionId: "s8", startDay: 50, precision: "exact",
    presentation: "scene", entityIds: ["jon"],
    causalPredecessorIds: ["e7"],
    ages: [{ entityId: "jon", ageYears: 30 }] }),
  entry({ id: "e9", title: "What the bell foretells", strandId: "main",
    eraId: "future", sectionId: "s9", precision: "unknown",
    presentation: "prophecy", causalPredecessorIds: ["e8"] }),
  entry({ id: "e10", title: "Signal fires", strandId: "parallel",
    sectionId: null, startDay: 6, precision: "relative",
    presentation: "reference", entityIds: ["jon"] }),
  entry({ id: "e11", title: "Cut epilogue", strandId: "main",
    sectionId: "s9", startDay: 999, archived: true }),
];

const analyzeFixture = () => analyzeTimelineStory(
  fixtureStrands(), fixtureEras(), fixtureEntries(), sections9());

describe("vocabularies", () => {
  it("every vocab id has exactly one def, in order", () => {
    const pairs: Array<[readonly string[], Array<{ id: string }>]> = [
      [TIMELINE_STORY_STRAND_KINDS, [...TIMELINE_STORY_STRAND_KIND_DEFS]],
      [TIMELINE_STORY_STATUSES, [...TIMELINE_STORY_STATUS_DEFS]],
      [TIMELINE_STORY_PRECISIONS, [...TIMELINE_STORY_PRECISION_DEFS]],
      [TIMELINE_STORY_PRESENTATIONS, [...TIMELINE_STORY_PRESENTATION_DEFS]],
      [TIMELINE_STORY_ROLES, [...TIMELINE_STORY_ROLE_DEFS]],
      [TIMELINE_STORY_SHAPES, [...TIMELINE_STORY_SHAPE_DEFS]],
    ];
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id)).toEqual([...ids]);
    }
    expect(TIMELINE_STORY_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(TIMELINE_STORY_TRANSITION_KINDS).toContain("backward");
    expect(TIMELINE_STORY_DURATION_BANDS.map((b) => b.id)).toContain("instant");
    expect(DEFAULT_TIMELINE_STORY_DAYS_PER_YEAR).toBe(365.25);
    expect(TIMELINE_STORY_DISCLAIMER).toContain("do not judge");
  });

  it("lookups resolve known ids and reject unknown ones", () => {
    expect(timelineStoryStrandKindById("frame")?.name).toBe("Frame");
    expect(timelineStoryStatusById("paused")?.name).toBe("Paused");
    expect(timelineStoryPrecisionById("relative")?.name).toBe("Relative");
    expect(timelineStoryPresentationById("prophecy")?.name).toBe("Prophecy");
    expect(timelineStoryRoleById("echo")?.name).toBe("Echo");
    expect(timelineStoryShapeById("braided")?.name).toBe("Braided");
    expect(timelineStoryShapeById("nope")).toBeNull();
    expect(timelineStorySegmentOf(0, 9)).toBe("opening");
    expect(timelineStorySegmentOf(4, 9)).toBe("middle");
    expect(timelineStorySegmentOf(8, 9)).toBe("closing");
    expect(timelineStorySegmentOf(0, 0)).toBe("opening");
  });
});

describe("sanitizers", () => {
  it("strand/era/entry/section require ids and fold unknown vocab", () => {
    expect(sanitizeTimelineStoryStrand({ name: "x" })).toBeNull();
    expect(sanitizeTimelineStoryStrand(null)).toBeNull();
    expect(sanitizeTimelineStoryEra({ id: "  " })).toBeNull();
    expect(sanitizeTimelineStoryEntry({ id: 7 })).toBeNull();
    expect(sanitizeTimelineStorySection([])).toBeNull();
    const s = strand({ id: " a ", name: "  Main   line ",
      kind: "bogus" as never, status: "bogus" as never,
      linkedStrandIds: ["a", "b", "b"] });
    expect(s.id).toBe("a");
    expect(s.name).toBe("Main line");
    expect(s.kind).toBe("unspecified");
    expect(s.status).toBe("unspecified");
    expect(s.linkedStrandIds).toEqual(["b"]); // self-link and dupe dropped
    expect(s.colorToken).toBe("neutral");
  });

  it("era and entry ranges clamp; undated entries read unknown", () => {
    const clampedEra = era({ id: "x", name: "X", startDay: 10, endDay: 5 });
    expect(clampedEra.endDay).toBe(10);
    const clamped = entry({ id: "x", title: "X", startDay: 10, endDay: 5 });
    expect(clamped.endDay).toBe(10);
    const endOnly = entry({ id: "y", title: "Y", endDay: 5,
      precision: "exact" });
    expect(endOnly.startDay).toBeNull();
    expect(endOnly.endDay).toBeNull();
    expect(endOnly.precision).toBe("unknown");
    const dated = entry({ id: "z", title: "Z", startDay: 1.23456 });
    expect(dated.startDay).toBe(1.2346);
  });

  it("entry links, ages, and words are cleaned and capped", () => {
    const e = entry({ id: "e", title: "E",
      causalPredecessorIds: ["e", "a", "a", "b"],
      entityIds: ["mara", "mara", ""],
      ages: [{ entityId: "mara", ageYears: 30 },
        { entityId: "mara", ageYears: 31 },
        { entityId: "jon", ageYears: -1 },
        { entityId: "", ageYears: 5 }],
      discourseWords: 123.9 });
    expect(e.causalPredecessorIds).toEqual(["a", "b"]);
    expect(e.entityIds).toEqual(["mara"]);
    expect(e.ages).toEqual([{ entityId: "mara", ageYears: 30 }]);
    expect(e.discourseWords).toBe(123);
    expect(entry({ id: "f", title: "F", discourseWords: -5 })
      .discourseWords).toBeNull();
  });

  it("list sanitizers drop invalid rows and later duplicates", () => {
    expect(sanitizeTimelineStoryStrands([
      { id: "a" }, { id: "a" }, { name: "no" },
    ])).toMatchObject({ dropped: 2 });
    expect(sanitizeTimelineStoryEras([{ id: "a" }, null]).dropped).toBe(1);
    expect(sanitizeTimelineStoryEntries([{ id: "a" }, { id: "a" }])
      .dropped).toBe(1);
    const sections = sanitizeTimelineStorySections([
      { id: "s1", words: 10 }, { id: "s1" },
    ]);
    expect(sections.dropped).toBe(1);
    expect(sections.sections[0]?.wordCount).toBeNull(); // words not read here
    const adapted = timelineStorySectionsFromSections([
      { id: "s1", title: "One", words: 250 },
      { id: "s2", wordCount: 300, words: 1 },
      "junk",
    ]);
    expect(adapted.map((s) => s.wordCount)).toEqual([250, 300]);
    expect(sanitizeTimelineStorySection({ id: "s", kind: " Chapter " })
      ?.kind).toBe("chapter");
  });
});

describe("record upkeep", () => {
  it("upsert replaces in place or appends; remove reports", () => {
    const strands = fixtureStrands();
    const replaced = upsertTimelineStoryStrand(strands,
      strand({ id: "main", name: "Renamed" }));
    expect(replaced.replaced).toBe(true);
    expect(replaced.records[0]?.name).toBe("Renamed");
    expect(replaced.records).toHaveLength(4);
    const appended = upsertTimelineStoryEra(fixtureEras(),
      era({ id: "new", name: "New" }));
    expect(appended.replaced).toBe(false);
    expect(appended.records).toHaveLength(5);
    expect(upsertTimelineStoryEntry([], entry({ id: "x", title: "X" }))
      .records).toHaveLength(1);
    expect(removeTimelineStoryStrand(strands, "main").removed).toBe(true);
    expect(removeTimelineStoryEra(fixtureEras(), "nope").removed).toBe(false);
    expect(removeTimelineStoryEntry(fixtureEntries(), "e1").records)
      .toHaveLength(10);
  });

  it("search is case/space-insensitive; empty query returns all", () => {
    expect(timelineStoryNameKey("  The   Bell ")).toBe("the bell");
    expect(searchTimelineStoryStrands(fixtureStrands(), "harbour")
      .map((s) => s.id)).toEqual(["parallel"]);
    expect(searchTimelineStoryEras(fixtureEras(), "WAR")
      .map((e) => e.id)).toEqual(["war"]);
    expect(searchTimelineStoryEntries(fixtureEntries(), "prophecy")
      .map((e) => e.id)).toEqual(["e9"]);
    expect(searchTimelineStoryEntries(fixtureEntries(), "  "))
      .toHaveLength(11);
  });

  it("prune clears dangling refs and counts each kind", () => {
    const pruned = pruneTimelineStoryEntries(fixtureEntries(), {
      sectionIds: sections9().map((s) => s.id).filter((id) => id !== "s9"),
      strandIds: ["main", "past"],
      eraIds: ["present", "founding"],
    });
    // s9 held e9 and archived e11; parallel held e6/e10; war/future e5/e9.
    expect(pruned.clearedSectionRefs).toBe(2);
    expect(pruned.clearedStrandRefs).toBe(2);
    expect(pruned.clearedEraRefs).toBe(2);
    expect(pruned.clearedCausalRefs).toBe(0);
    const withDangling = pruneTimelineStoryEntries([
      entry({ id: "a", title: "A", causalPredecessorIds: ["ghost"] }),
    ]);
    expect(withDangling.clearedCausalRefs).toBe(1);
    expect(withDangling.entries[0]?.causalPredecessorIds).toEqual([]);
  });
});

describe("interval helpers", () => {
  it("duration/end/relation handle instants, touching, undated", () => {
    expect(timelineStoryEntryDurationDays({ startDay: 5, endDay: null }))
      .toBe(0);
    expect(timelineStoryEntryDurationDays({ startDay: null, endDay: 5 }))
      .toBeNull();
    expect(timelineStoryEntryEndDay({ startDay: 5, endDay: 3 })).toBe(5);
    expect(timelineStoryIntervalRelation(
      { startDay: 0, endDay: 10 }, { startDay: 10, endDay: 12 }))
      .toEqual({ overlapDays: 0, gapDays: 0, intersects: true });
    expect(timelineStoryIntervalRelation(
      { startDay: 0, endDay: 10 }, { startDay: 13, endDay: null }))
      .toEqual({ overlapDays: 0, gapDays: 3, intersects: false });
    expect(timelineStoryIntervalRelation(
      { startDay: 0, endDay: 10 }, { startDay: 4, endDay: 6 })
      .overlapDays).toBe(2);
    expect(timelineStoryIntervalRelation(
      { startDay: null, endDay: null }, { startDay: 4, endDay: 6 }))
      .toEqual({ overlapDays: null, gapDays: null, intersects: false });
  });

  it("range and chronological queries exclude archived by default", () => {
    const entries = fixtureEntries();
    expect(timelineStoryEntriesInDayRange(entries, 0, 10)
      .map((e) => e.id)).toEqual(["e1", "e2", "e5", "e10", "e6"]);
    expect(timelineStoryEntriesInDayRange(entries, 10, 0,
      { startsWithin: true }).map((e) => e.id))
      .toEqual(["e1", "e2", "e5", "e10", "e6"]);
    expect(timelineStoryEntriesInDayRange(entries, 20, 30)
      .map((e) => e.id)).toEqual(["e5"]); // long interval intersects
    expect(timelineStoryEntriesInDayRange(entries, 20, 30,
      { startsWithin: true })).toEqual([]);
    expect(timelineStoryChronologicalEntries(entries).map((e) => e.id))
      .toEqual(["e3", "e4", "e1", "e2", "e5", "e10", "e6", "e7", "e8"]);
    expect(timelineStoryChronologicalEntries(entries,
      { includeArchived: true, includeUndated: true }).at(-1)?.id)
      .toBe("e9");
  });

  it("eras for a day come narrowest first, open ends last", () => {
    const eras = fixtureEras();
    expect(timelineStoryErasForDay(eras, 20).map((e) => e.id))
      .toEqual(["war", "present"]);
    expect(timelineStoryErasForDay(eras, -100).map((e) => e.id))
      .toEqual(["founding"]);
    expect(timelineStoryErasForDay(eras, 500).map((e) => e.id))
      .toEqual(["future"]);
    expect(timelineStoryErasForDay(eras, 100.5)).toEqual([]);
  });

  it("transition classification follows documented precedence", () => {
    const at = (id: string, startDay: number | null, endDay?: number) =>
      entry({ id, title: id, startDay, endDay: endDay ?? null });
    expect(classifyTimelineStoryTransition(at("a", 5), at("b", 3)).kind)
      .toBe("backward");
    expect(classifyTimelineStoryTransition(at("a", 5), at("b", 5)).kind)
      .toBe("simultaneous");
    expect(classifyTimelineStoryTransition(at("a", 5, 20), at("b", 9)).kind)
      .toBe("overlap");
    expect(classifyTimelineStoryTransition(at("a", 5), at("b", 100)).kind)
      .toBe("ellipsis");
    expect(classifyTimelineStoryTransition(at("a", 5), at("b", 100), 200)
      .kind).toBe("continuation");
    const unknown = classifyTimelineStoryTransition(at("a", null), at("b", 1));
    expect(unknown).toMatchObject({ kind: "unknown", deltaStartDays: null });
  });

  it("shape classification follows documented thresholds", () => {
    const base = {
      datedPlacedCount: 10, concordance: 1, discordantPairs: 0,
      backwardShare: 0, substantialStrandCount: 1, excursionCount: 0,
      longestClosedExcursionShare: 0, prolepticSpikeCount: 0,
    };
    expect(classifyTimelineStoryShape({ ...base, datedPlacedCount: 0 }))
      .toBe("undated");
    expect(classifyTimelineStoryShape({ ...base, datedPlacedCount: 2 }))
      .toBe("sparse");
    expect(classifyTimelineStoryShape(base)).toBe("linear");
    expect(classifyTimelineStoryShape({ ...base, concordance: 0.9,
      discordantPairs: 2 })).toBe("mostly-linear");
    expect(classifyTimelineStoryShape({ ...base, concordance: 0.7,
      discordantPairs: 5, substantialStrandCount: 2 })).toBe("braided");
    expect(classifyTimelineStoryShape({ ...base, concordance: 0.1,
      discordantPairs: 9, excursionCount: 1,
      longestClosedExcursionShare: 0.6 })).toBe("framed");
    expect(classifyTimelineStoryShape({ ...base, concordance: 0.3,
      discordantPairs: 9, excursionCount: 3 })).toBe("recursive");
    expect(classifyTimelineStoryShape({ ...base, concordance: 0.1,
      discordantPairs: 9 })).toBe("fragmented");
    expect(classifyTimelineStoryShape({ ...base, concordance: 0.5,
      discordantPairs: 5 })).toBe("nonlinear");
  });
});

describe("fixture analysis: filing and order", () => {
  const a = analyzeFixture();

  it("counts active/placed/dated and excludes archived", () => {
    expect(a.entryCount).toBe(10);
    expect(a.archivedEntryCount).toBe(1);
    expect(a.placedCount).toBe(9);
    expect(a.unplacedCount).toBe(1);
    expect(a.danglingSectionCount).toBe(0);
    expect(a.datedCount).toBe(9);
    expect(a.undatedCount).toBe(1);
    expect(a.datedPlacedCount).toBe(8);
    expect(a.strandAssignedCount).toBe(10);
    expect(a.eraDeclaredCount).toBe(9);
    expect(a.eraUndeclaredCount).toBe(1);
    expect(a.placedShare).toBe(0.9);
    expect(a.datedShare).toBe(0.9);
    expect(a.draftOrderEntryIds).toEqual(
      ["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9"]);
    expect(a.chronologicalEntryIds).toEqual(
      ["e3", "e4", "e1", "e2", "e5", "e10", "e6", "e7", "e8"]);
  });

  it("concordance, inversions, and displacement are exact", () => {
    expect(a.discordantPairs).toBe(4);
    expect(a.concordantPairs).toBe(24);
    expect(a.tiedPairs).toBe(0);
    expect(a.concordance).toBe(0.7143);
    expect(a.inversionSamples).toHaveLength(4);
    expect(a.inversionSamples[0]).toEqual(
      { earlierEntryId: "e1", laterEntryId: "e3" });
    const placed = new Map(a.placedEntries.map((e) => [e.id, e]));
    expect(placed.get("e3")?.chronoRank).toBe(0);
    expect(placed.get("e3")?.displacement).toBe(0.2857); // told later
    expect(placed.get("e1")?.displacement).toBe(-0.2857); // told earlier
    expect(placed.get("e8")?.displacement).toBe(0);
    expect(placed.get("e9")?.chronoRank).toBeNull();
    expect(placed.get("e9")?.displacement).toBeNull();
    expect(placed.get("e5")?.segment).toBe("middle");
    expect(placed.get("e5")?.durationDays).toBe(30);
  });

  it("transitions, excursion, runs, and shape describe the telling", () => {
    expect(a.transitions.map((t) => t.kind)).toEqual([
      "continuation", "backward", "ellipsis", "ellipsis", "overlap",
      "ellipsis", "continuation", "unknown",
    ]);
    expect(a.backwardSteps).toBe(1);
    expect(a.intentionalBackwardSteps).toBe(1);
    expect(a.largestBackwardJumpDays).toBe(3652);
    expect(a.largestForwardJumpDays).toBe(3605);
    expect(a.excursions).toEqual([{
      startEntryId: "e3", entryIds: ["e3", "e4"], frontierDay: 2,
      earliestDay: -3650, depthDays: 3652, returnEntryId: "e5",
      closed: true, allIntentional: true,
    }]);
    expect(a.prolepticSpikes).toEqual([]);
    expect(a.directionRuns.map((r) => r.direction)).toEqual(
      ["forward", "backward", "forward"]);
    expect(a.directionRuns[2]?.entryIds).toEqual(
      ["e3", "e4", "e5", "e6", "e7", "e8"]);
    expect(a.directionRuns[2]?.netDeltaDays).toBe(3700);
    expect(a.shape).toBe("braided");
    expect(a.shapeMetrics.substantialStrandCount).toBe(2);
    expect(a.shapeMetrics.longestClosedExcursionShare).toBe(0.25);
    // The one backward step was marked intentional: no nagging note.
    expect(a.notes.map((n) => n.code)).not.toContain("backward-steps");
    expect(a.notes.map((n) => n.code)).toContain("unplaced-entries");
  });
});

describe("fixture analysis: span, coverage, dilation", () => {
  const a = analyzeFixture();

  it("span/coverage/gaps merge intervals exactly", () => {
    expect(a.spanStartDay).toBe(-3650);
    expect(a.spanEndDay).toBe(50);
    expect(a.spanDays).toBe(3700);
    expect(a.coveredDays).toBe(41);
    expect(a.coverageShare).toBe(0.0111);
    expect(a.coverageGaps).toEqual([
      { afterEntryId: "e3", beforeEntryId: "e4",
        startDay: -3640, endDay: -3600, days: 40 },
      { afterEntryId: "e4", beforeEntryId: "e1",
        startDay: -3600, endDay: 0, days: 3600 },
    ]);
    expect(a.largestCoverageGapDays).toBe(3600);
    expect(a.entriesPer30StoryDays).toBe(0.073);
  });

  it("duration bands and totals count instants honestly", () => {
    const bands = new Map(a.durationBands.map((b) => [b.id, b.count]));
    expect(bands.get("instant")).toBe(5);
    expect(bands.get("part-day")).toBe(0);
    expect(bands.get("1-7-days")).toBe(2);
    expect(bands.get("8-30-days")).toBe(2);
    expect(a.medianDurationDays).toBe(0);
    expect(a.meanDurationDays).toBe(4.7778);
    expect(a.maxDurationDays).toBe(30);
    expect(a.totalEntryDays).toBe(43);
  });

  it("dilation only measures entries with recorded words", () => {
    const d = a.dilation;
    expect(d.measuredEntries).toBe(3);
    expect(d.totalDiscourseWords).toBe(10000);
    expect(d.totalStoryDays).toBe(41);
    expect(d.aggregateWordsPerStoryDay).toBe(243.9024);
    expect(d.medianWordsPerStoryDay).toBe(500);
    expect(d.minWordsPerStoryDay).toBe(100);
    expect(d.maxWordsPerStoryDay).toBe(2000);
    expect(d.instantEntriesWithWords).toBe(0);
    expect(d.undatedEntriesWithWords).toBe(0);
    const bands = new Map(d.bands.map((b) => [b.id, b.count]));
    expect(bands.get("100-999")).toBe(2);
    expect(bands.get("1000-plus")).toBe(1);
    expect(d.byPresentation).toEqual([
      { presentation: "scene", measuredEntries: 1,
        medianWordsPerStoryDay: 2000 },
      { presentation: "summary", measuredEntries: 1,
        medianWordsPerStoryDay: 100 },
      { presentation: "memory", measuredEntries: 1,
        medianWordsPerStoryDay: 500 },
    ]);
  });

  it("mixes count active entries; strand kinds count strands", () => {
    const mix = (rows: Array<{ id: string; count: number }>) =>
      new Map(rows.map((r) => [r.id, r.count]));
    expect(mix(a.precisionMix).get("exact")).toBe(5);
    expect(mix(a.precisionMix).get("approximate")).toBe(3);
    expect(mix(a.presentationMix).get("scene")).toBe(5);
    expect(mix(a.presentationMix).get("summary")).toBe(2);
    expect(mix(a.roleMix).get("unspecified")).toBe(6);
    expect(mix(a.strandKindMix).get("primary")).toBe(1);
    expect(mix(a.transitionMix).get("ellipsis")).toBe(3);
  });
});

describe("fixture analysis: strands, eras, parallels", () => {
  const a = analyzeFixture();

  it("strand tracks carry span, coverage, and parallel pairs", () => {
    const main = timelineStoryStrandTrackFor(a, "main");
    expect(main).toMatchObject({
      entryCount: 6, share: 0.6, placedCount: 6, datedCount: 5,
      spanStartDay: 0, spanEndDay: 50, spanDays: 50, coveredDays: 31,
      coverageGapCount: 0, backwardSteps: 0, parallelOverlapPairs: 2,
    });
    const past = timelineStoryStrandTrackFor(a, "past");
    expect(past).toMatchObject({
      entryCount: 2, spanDays: 50, coveredDays: 10,
      coverageGapCount: 1, largestCoverageGapDays: 40,
      firstDraftSectionIndex: 2, lastDraftSectionIndex: 3,
    });
    expect(timelineStoryStrandTrackFor(a, "parallel"))
      .toMatchObject({ entryCount: 2, placedCount: 1, spanDays: 2,
        convergenceEntryIds: ["e6"], parallelOverlapPairs: 2 });
    expect(timelineStoryStrandTrackFor(a, "empty"))
      .toMatchObject({ entryCount: 0, spanDays: null });
    expect(timelineStoryStrandTrackFor(a, "nope")).toBeNull();
    expect(a.parallelOverlapCount).toBe(2);
    expect(a.parallelOverlaps.map((p) =>
      `${p.firstEntryId}-${p.secondEntryId}`)).toEqual(["e5-e10", "e5-e6"]);
    expect(a.simultaneousGroups).toEqual([
      { startDay: 6, entryIds: ["e10", "e6"] },
    ]);
    expect(a.concentration.topStrandId).toBe("main");
    expect(a.concentration.topShare).toBe(0.6);
    expect(a.concentration.entropy).toBeCloseTo(0.9503, 3);
    expect(a.concentration.effectiveStrandCount).toBeCloseTo(2.586, 2);
  });

  it("era profiles separate declared from merely in-range", () => {
    const war = timelineStoryEraProfileFor(a, "war");
    expect(war).toMatchObject({
      spanDays: 30,
      declaredEntryIds: ["e5"],
      inRangeEntryIds: ["e7"],
      declaredOutsideEntryIds: ["e5"],
      insideUndeclaredEntryIds: ["e7"],
    });
    const present = timelineStoryEraProfileFor(a, "present");
    expect(present?.inRangeEntryIds).toEqual(
      ["e1", "e2", "e5", "e10", "e6", "e7", "e8"]);
    expect(present?.insideUndeclaredEntryIds).toEqual(["e5", "e10"]);
    expect(timelineStoryEraProfileFor(a, "future"))
      .toMatchObject({ spanDays: null, declaredEntryIds: ["e9"],
        inRangeEntryIds: [] });
    expect(a.notes.map((n) => n.code)).toContain("era-day-outside-range");
    const relations = new Map(a.eraRelations.map((r) =>
      [`${r.firstEraId}-${r.secondEraId}`, r]));
    expect(relations.get("present-war")).toMatchObject(
      { relation: "nested", overlapDays: 30 });
    expect(relations.get("founding-present")).toMatchObject(
      { relation: "disjoint", gapDays: 1 });
    expect(relations.get("present-future")).toMatchObject(
      { relation: "disjoint", gapDays: 1 });
    expect(a.truncatedEraRelations).toBe(0);
  });
});

describe("fixture analysis: causal, ages, entities, sections", () => {
  const a = analyzeFixture();

  it("causal chain resolves with spans, roots, and leaves", () => {
    const c = a.causal;
    expect(c.declaredLinks).toBe(7);
    expect(c.resolvedLinks).toBe(7);
    expect(c.danglingLinks).toBe(0);
    expect(c.medianSpanDays).toBe(7);
    expect(c.maxSpanDays).toBe(35);
    expect(c.causeStartsAfterEffectPairs).toBe(0);
    expect(c.rootEntryIds).toEqual(["e1", "e3", "e4", "e10"]);
    expect(c.leafEntryIds).toEqual(["e3", "e4", "e9", "e10"]);
    expect(c.longestChainLength).toBe(6);
    expect(c.longestChainEntryIds).toEqual(
      ["e1", "e2", "e5", "e7", "e8", "e9"]);
    expect(c.unresolvedCycleEntryIds).toEqual([]);
  });

  it("ages imply birth days; integer-age spread is tolerated", () => {
    const mara = a.ageTracks.find((t) => t.entityId === "mara");
    expect(mara?.observations).toHaveLength(5);
    expect(mara?.impliedBirthSpreadDays).toBe(52.5);
    expect(mara?.inconsistent).toBe(false);
    expect(mara?.ageRegressions).toBe(0);
    expect(mara?.firstAgeYears).toBe(20);
    expect(mara?.lastAgeYears).toBe(30.1);
    const jon = a.ageTracks.find((t) => t.entityId === "jon");
    expect(jon?.impliedBirthSpreadDays).toBe(3702.5);
    expect(jon?.inconsistent).toBe(true);
    expect(jon?.ageRegressions).toBe(1);
    expect(a.inconsistentAgeEntityIds).toEqual(["jon"]);
    expect(a.notes.map((n) => n.code)).toContain("age-spread");
  });

  it("entity tracks span strands and measure absence", () => {
    const mara = a.entityTracks.find((t) => t.entityId === "mara");
    expect(mara).toMatchObject({
      entryCount: 5, datedCount: 5, strandIds: ["main", "past"],
      firstStoryDay: -3650, lastStoryDay: 40, storySpanDays: 3690,
      longestAbsenceDays: 3600, firstDraftSectionIndex: 0,
      lastDraftSectionIndex: 6,
    });
    expect(a.entityTracks.find((t) => t.entityId === "jon"))
      .toMatchObject({ entryCount: 4, placedCount: 3 });
  });

  it("section and segment profiles follow telling order", () => {
    expect(a.sectionsWithEntries).toBe(9);
    expect(a.sectionCoverage).toBe(1);
    expect(a.multiStrandSectionIds).toEqual([]);
    expect(a.sectionProfiles[2]).toMatchObject({
      sectionId: "s3", entryIds: ["e3"], backwardArrivals: 1,
      earliestDay: -3650, internalSpanDays: 0,
    });
    const segments = new Map(a.segmentProfiles.map((s) => [s.segment, s]));
    expect(segments.get("opening")).toMatchObject({
      placedEntries: 3, datedEntries: 3, meanStoryDay: -1216,
      backwardArrivals: 1,
    });
    expect(segments.get("middle")?.meanStoryDay).toBe(-1196.3333);
    expect(segments.get("closing")).toMatchObject({
      placedEntries: 3, datedEntries: 2, meanStoryDay: 45,
    });
  });
});

describe("shapes from telling order", () => {
  const sectionsN = (n: number): TimelineStorySectionRef[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `s${i + 1}`, title: `S${i + 1}`, chapterId: null,
      kind: "scene", wordCount: null,
    }));
  const daysAnalysis = (days: Array<number | null>) => analyzeTimelineStory(
    [strand({ id: "main", name: "Main", kind: "primary" })],
    [],
    days.map((day, i) => entry({
      id: `d${i + 1}`, title: `Day ${day}`, strandId: "main",
      sectionId: `s${i + 1}`, startDay: day,
    })),
    sectionsN(days.length));

  it("linear, framed, recursive, sparse, undated", () => {
    expect(daysAnalysis([0, 1, 2, 3])).toMatchObject({
      shape: "linear", concordance: 1, discordantPairs: 0,
      backwardSteps: 0,
    });
    const framed = daysAnalysis([100, 0, 10, 20, 30, 110]);
    expect(framed.shape).toBe("framed");
    expect(framed.excursions).toHaveLength(1);
    expect(framed.excursions[0]).toMatchObject({
      entryIds: ["d2", "d3", "d4", "d5"], depthDays: 100, closed: true,
      returnEntryId: "d6", allIntentional: false,
    });
    expect(framed.notes.map((n) => n.code)).toContain("backward-steps");
    const recursive = daysAnalysis([10, 0, 20, 5, 30, 15]);
    expect(recursive.excursions).toHaveLength(3);
    expect(recursive.excursions[2]?.closed).toBe(false);
    expect(recursive.shape).toBe("recursive");
    expect(daysAnalysis([0, 5]).shape).toBe("sparse");
    const undated = daysAnalysis([null, null, null]);
    expect(undated.shape).toBe("undated");
    expect(undated.transitions.map((t) => t.kind))
      .toEqual(["unknown", "unknown"]);
    expect(undated.notes.map((n) => n.code)).toContain("no-dated-entries");
    expect(undated.spanDays).toBeNull();
    expect(undated.coverageShare).toBeNull();
  });

  it("a proleptic spike is an isolated forward jump that returns", () => {
    const a = daysAnalysis([0, 1000, 10, 20]);
    expect(a.prolepticSpikes).toEqual([{
      entryId: "d2", previousEntryId: "d1", nextEntryId: "d3",
      reachDays: 1000, returnDropDays: 990,
    }]);
    expect(a.excursions[0]).toMatchObject({
      entryIds: ["d3", "d4"], frontierDay: 1000, closed: false,
    });
    expect(a.shape).toBe("nonlinear");
    // A higher spike threshold reads the same telling as no spike.
    const calm = analyzeTimelineStory(
      [strand({ id: "main", name: "Main" })], [],
      [0, 1000, 10, 20].map((day, i) => entry({
        id: `d${i + 1}`, title: `D${i}`, strandId: "main",
        sectionId: `s${i + 1}`, startDay: day,
      })),
      sectionsN(4), { prolepticSpikeDays: 2000 });
    expect(calm.prolepticSpikes).toEqual([]);
  });

  it("simultaneous entries tie; concordance is null without signal", () => {
    const a = daysAnalysis([5, 5, 5]);
    expect(a.tiedPairs).toBe(3);
    expect(a.concordantPairs).toBe(0);
    expect(a.concordance).toBeNull();
    expect(a.simultaneousGroups).toEqual([
      { startDay: 5, entryIds: ["d1", "d2", "d3"] },
    ]);
    expect(a.transitions.map((t) => t.kind))
      .toEqual(["simultaneous", "simultaneous"]);
  });

  it("empty input is a clean zero report", () => {
    const report = buildTimelineStoryDepthReport({
      strands: [], eras: [], entries: [], sections: [],
    });
    expect(report.headline).toMatchObject({
      entryCount: 0, shape: "undated", concordance: null, spanDays: null,
      topStrandId: null, effectiveStrandCount: 0,
    });
    expect(report.observations).toEqual([]);
    expect(report.label).toContain("No timeline entries");
    expect(report.analysis.causal.longestChainLength).toBeNull();
    expect(report.analysis.causal.rootEntryIds).toEqual([]);
    expect(report.disclaimer).toBe(TIMELINE_STORY_DISCLAIMER);
  });
});

describe("problems are reported, never silently fixed", () => {
  it("dangling refs, inverted ranges, and end-without-start", () => {
    const bad = entry({ id: "bad", title: "Bad", sectionId: "s1",
      startDay: 10, endDay: 20 });
    bad.sectionId = "ghost-section";
    bad.strandId = "ghost-strand";
    bad.eraId = "ghost-era";
    bad.endDay = 5; // hand-built inversion
    const endOnly = entry({ id: "end", title: "End only", sectionId: "s1" });
    endOnly.endDay = 9;
    const a = analyzeTimelineStory(
      [strand({ id: "main", name: "Main",
        linkedStrandIds: ["ghost-link"] })],
      [era({ id: "era1", name: "Era", startDay: 50, endDay: 60,
        strandId: "ghost-strand" })],
      [bad, endOnly],
      sections9());
    expect(a.danglingSectionCount).toBe(1);
    expect(a.danglingStrandCount).toBe(1);
    expect(a.danglingEraCount).toBe(1);
    expect(a.placedCount).toBe(1);
    const codes = a.notes.map((n) => n.code);
    expect(codes).toContain("dangling-section");
    expect(codes).toContain("dangling-strand");
    expect(codes).toContain("dangling-era");
    expect(codes).toContain("inverted-entry-range");
    expect(codes).toContain("end-without-start");
    expect(codes).toContain("dangling-linked-strand");
    expect(codes).toContain("dangling-era-strand");
    // Inverted era built by hand is flagged too.
    const invertedEra = era({ id: "e", name: "E", startDay: 10, endDay: 20 });
    invertedEra.endDay = 5;
    expect(analyzeTimelineStory([], [invertedEra], [], [])
      .notes.map((n) => n.code)).toContain("inverted-era-range");
  });

  it("causal self/dangling/after/overlap/cycle are distinguished", () => {
    const long = entry({ id: "long", title: "Long cause", sectionId: "s1",
      startDay: 0, endDay: 50 });
    const late = entry({ id: "late", title: "Late cause", sectionId: "s2",
      startDay: 100 });
    const effect = entry({ id: "effect", title: "Effect", sectionId: "s3",
      startDay: 10, causalPredecessorIds: ["long", "late", "ghost"] });
    effect.causalPredecessorIds.push("effect");
    const a = analyzeTimelineStory([], [], [long, late, effect], sections9());
    expect(a.causal).toMatchObject({
      declaredLinks: 4, resolvedLinks: 2, danglingLinks: 1, selfLinks: 1,
      causeStartsAfterEffectPairs: 1, causeOverlapsEffectPairs: 1,
    });
    expect(a.causal.pairs.map((p) => p.timing))
      .toEqual(["overlapping", "after"]);
    const codes = a.notes.map((n) => n.code);
    expect(codes).toContain("causal-self-link");
    expect(codes).toContain("dangling-causal-link");
    expect(codes).toContain("cause-starts-after-effect");

    const cycleA = entry({ id: "ca", title: "A", sectionId: "s1",
      startDay: 0, causalPredecessorIds: ["cb"] });
    const cycleB = entry({ id: "cb", title: "B", sectionId: "s2",
      startDay: 1, causalPredecessorIds: ["ca"] });
    const downstream = entry({ id: "down", title: "Down", sectionId: "s3",
      startDay: 2, causalPredecessorIds: ["ca"] });
    const cyclic = analyzeTimelineStory(
      [], [], [cycleA, cycleB, downstream], sections9());
    expect(cyclic.causal.longestChainLength).toBeNull();
    expect(cyclic.causal.longestChainEntryIds).toEqual([]);
    expect(cyclic.causal.unresolvedCycleEntryIds)
      .toEqual(["ca", "cb", "down"]);
    expect(cyclic.notes.map((n) => n.code)).toContain("causal-cycle");
  });

  it("duplicates keep the first record and are counted", () => {
    const a = analyzeTimelineStory(
      [strand({ id: "main", name: "First" }),
        strand({ id: "main", name: "Second" })],
      [],
      [entry({ id: "e", title: "First", strandId: "main",
          sectionId: "s1", startDay: 0 }),
        entry({ id: "e", title: "Second", strandId: "main",
          sectionId: "s1", startDay: 99 })],
      [sections9()[0] as TimelineStorySectionRef,
        sections9()[0] as TimelineStorySectionRef]);
    expect(a.duplicateRecordsIgnored).toBe(3);
    expect(a.entryCount).toBe(1);
    expect(a.spanStartDay).toBe(0);
    expect(a.strandTracks[0]?.name).toBe("First");
  });

  it("caps truncate samples, never totals", () => {
    const a = analyzeTimelineStory(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(),
      { maxPairs: 1, maxNotes: 1, maxEntityProfiles: 1 });
    expect(a.inversionSamples).toHaveLength(1);
    expect(a.inversionSamplesTruncated).toBe(true);
    expect(a.discordantPairs).toBe(4);
    expect(a.parallelOverlaps).toHaveLength(1);
    expect(a.parallelOverlapCount).toBe(2);
    expect(a.eraRelations).toHaveLength(1);
    expect(a.truncatedEraRelations).toBe(5);
    expect(a.causal.pairs).toHaveLength(1);
    expect(a.causal.truncatedPairs).toBe(6);
    expect(a.notes).toHaveLength(1);
    expect(a.truncatedNotes).toBeGreaterThan(0);
    expect(a.entityTracks).toHaveLength(1);
    expect(a.truncatedEntityTracks).toBe(1);
    expect(a.ageTracks).toHaveLength(1);
    expect(a.truncatedAgeTracks).toBe(1);
    expect(a.inconsistentAgeEntityIds).toEqual(["jon"]); // total survives cap
  });

  it("options move thresholds and the age calendar", () => {
    const relaxed = analyzeTimelineStory(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(),
      { ellipsisThresholdDays: 100, gapThresholdDays: 100,
        ageToleranceDays: 4000 });
    expect(relaxed.transitions.map((t) => t.kind)).toEqual([
      "continuation", "backward", "continuation", "ellipsis", "overlap",
      "continuation", "continuation", "unknown",
    ]);
    expect(relaxed.coverageGaps.map((g) => g.days)).toEqual([3600]);
    expect(relaxed.inconsistentAgeEntityIds).toEqual([]);
    // A 100-day year: age 10 on day 0 and 11 on day 100 agree exactly.
    const fictional = analyzeTimelineStory([], [], [
      entry({ id: "a", title: "A", sectionId: "s1", startDay: 0,
        ages: [{ entityId: "mara", ageYears: 10 }] }),
      entry({ id: "b", title: "B", sectionId: "s2", startDay: 100,
        ages: [{ entityId: "mara", ageYears: 11 }] }),
    ], sections9(), { daysPerYear: 100 });
    expect(fictional.ageTracks[0]?.impliedBirthSpreadDays).toBe(0);
    expect(fictional.ageTracks[0]?.medianImpliedBirthDay).toBe(-1000);
  });

  it("multi-strand sections and internal span are visible", () => {
    const a = analyzeTimelineStory(
      fixtureStrands(), [], [
        entry({ id: "x", title: "X", strandId: "main", sectionId: "s1",
          startDay: 10 }),
        entry({ id: "y", title: "Y", strandId: "parallel", sectionId: "s1",
          startDay: 0 }),
      ], sections9());
    expect(a.multiStrandSectionIds).toEqual(["s1"]);
    expect(a.sectionProfiles[0]).toMatchObject({
      entryIds: ["x", "y"], strandIds: ["main", "parallel"],
      earliestDay: 0, latestDay: 10, internalSpanDays: 10,
      backwardArrivals: 1,
    });
    expect(a.sectionCoverage).toBe(0.1111);
  });
});

describe("groups, report, comparison", () => {
  it("group profiles keep unassigned/unplaced entries visible", () => {
    const byStrand = timelineStoryGroupProfiles(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(),
      "strand");
    expect(byStrand.map((g) => [g.key, g.entryCount])).toEqual([
      ["main", 6], ["parallel", 2], ["past", 2],
    ]);
    const byEra = timelineStoryGroupProfiles(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(), "era");
    expect(byEra[0]).toMatchObject({ key: "present", entryCount: 5 });
    expect(byEra.find((g) => g.key === "unassigned")?.entryCount).toBe(1);
    const byChapter = timelineStoryGroupProfiles(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(),
      "chapter");
    expect(byChapter.map((g) => [g.key, g.entryCount])).toEqual([
      ["ch1", 3], ["ch2", 3], ["ch3", 3], ["unplaced", 1],
    ]);
    const byPresentation = timelineStoryGroupProfiles(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(),
      "presentation");
    expect(byPresentation[0]).toMatchObject(
      { key: "scene", label: "Scene", entryCount: 5 });
    const byPrecision = timelineStoryGroupProfiles(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(),
      "precision");
    expect(byPrecision.find((g) => g.key === "unknown")?.entryCount).toBe(1);
    const byRole = timelineStoryGroupProfiles(
      fixtureStrands(), fixtureEras(), fixtureEntries(), sections9(), "role");
    expect(byRole.find((g) => g.key === "convergence")?.entryCount).toBe(1);
  });

  it("report headline and observations are sample-gated", () => {
    const report = buildTimelineStoryDepthReport({
      strands: fixtureStrands(), eras: fixtureEras(),
      entries: fixtureEntries(), sections: sections9(),
    });
    expect(report.headline).toMatchObject({
      entryCount: 10, datedPlacedCount: 8, shape: "braided",
      concordance: 0.7143, spanDays: 3700, backwardSteps: 1,
      excursionCount: 1, topStrandId: "main",
    });
    expect(report.observations.length).toBeGreaterThanOrEqual(3);
    expect(report.observations[0]).toContain("braided");
    expect(report.observations.join(" ")).toContain("3652");
    expect(report.label).toContain("Braided");
    expect(report.byChapter).toHaveLength(4);
    const small = buildTimelineStoryDepthReport({
      strands: [], eras: [], sections: sections9(),
      entries: [entry({ id: "only", title: "Only", sectionId: "s1",
        startDay: 0 })],
    });
    expect(small.observations).toEqual([]);
  });

  it("comparison reports strand and headline deltas", () => {
    const before = analyzeFixture();
    const after = analyzeTimelineStory(
      [...fixtureStrands(), strand({ id: "new-line", name: "New line" })],
      fixtureEras(),
      [...fixtureEntries(),
        entry({ id: "e12", title: "Coda", strandId: "main",
          sectionId: "s9", startDay: 60 })],
      sections9());
    const comparison = compareTimelineStoryAnalyses(before, after);
    expect(comparison.addedStrandIds).toEqual(["new-line"]);
    expect(comparison.removedStrandIds).toEqual([]);
    expect(comparison.strandDeltas[0]).toMatchObject({
      strandId: "main", entryCountBefore: 6, entryCountAfter: 7,
      entryCountDelta: 1, spanDaysBefore: 50, spanDaysAfter: 60,
    });
    expect(comparison.entryCountBefore).toBe(10);
    expect(comparison.entryCountAfter).toBe(11);
    expect(comparison.datedPlacedAfter).toBe(9);
    expect(comparison.shapeBefore).toBe("braided");
  });

  it("analysis is deterministic and does not mutate inputs", () => {
    const strands = fixtureStrands();
    const eras = fixtureEras();
    const entries = fixtureEntries();
    const sections = sections9();
    const snapshot = JSON.stringify({ strands, eras, entries, sections });
    const first = analyzeTimelineStory(strands, eras, entries, sections);
    const second = analyzeTimelineStory(strands, eras, entries, sections);
    expect(second).toEqual(first);
    expect(JSON.stringify({ strands, eras, entries, sections }))
      .toBe(snapshot);
  });
});
