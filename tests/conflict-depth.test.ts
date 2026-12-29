// Wave18 lane3 — conflict tracking (descriptive). Pure model only:
// writer-declared oppositions (two sides, stakes, question), writer-
// tagged beats (phase/move/advantage/intensity/cost), presence and
// intensity shapes, co-occurrence, parties, and declared nesting.
import { describe, expect, it } from "vitest";
import {
  CONFLICT_ADVANTAGES, CONFLICT_ADVANTAGE_DEFS, CONFLICT_COST_DEFS,
  CONFLICT_INTENSITY_SHAPES, CONFLICT_KINDS, CONFLICT_KIND_DEFS,
  CONFLICT_MOVES, CONFLICT_MOVE_DEFS, CONFLICT_PHASES,
  CONFLICT_PHASE_DEFS, CONFLICT_PRESENCE_SHAPES,
  CONFLICT_PROMINENCE_DEFS, CONFLICT_SCALES, CONFLICT_SCALE_DEFS,
  CONFLICT_SEGMENTS, CONFLICT_STATUSES, CONFLICT_STATUS_DEFS,
  DEFAULT_CONFLICT_DORMANT_TRAILING_SECTIONS,
  DEFAULT_CONFLICT_RETURN_ABSENT_SECTIONS,
  DEFAULT_CONFLICT_SHAPE_EPSILON, MAX_CONFLICT_LINKS,
  analyzeStoryConflicts, buildConflictDepthReport,
  clampConflictCost, clampConflictIntensity, clampConflictProminence,
  classifyConflictIntensityShape, classifyConflictPresenceShape,
  compareConflictAnalyses, conflictAdvantageById, conflictBeatFor,
  conflictBeatKey, conflictBeatsForConflict, conflictBeatsForSection,
  conflictConcentration, conflictDeclaredFields,
  conflictDirectionChanges, conflictGroupProfiles,
  conflictIntensityShapeById, conflictKindById, conflictMoveById,
  conflictNameKey, conflictPhaseById, conflictPhaseRank,
  conflictPresenceShapeById, conflictScaleById,
  conflictSectionsFromSections, conflictSegmentOf,
  conflictSharedPartyIds, conflictStatusById, conflictTrackFor,
  pruneConflictBeats, removeConflictBeat, removeStoryConflict,
  sanitizeConflictBeat, sanitizeConflictBeats, sanitizeConflictSection,
  sanitizeConflictSections, sanitizeConflictSide,
  sanitizeStoryConflict, sanitizeStoryConflicts, searchStoryConflicts,
  storyConflictById, upsertConflictBeat, upsertStoryConflict,
  type ConflictBeat, type ConflictSectionRef, type StoryConflict,
} from "../src/story/conflictDepth";

const conflict = (
  partial: Partial<StoryConflict> & { id: string; name: string },
): StoryConflict => sanitizeStoryConflict(partial) as StoryConflict;

const sections9 = (): ConflictSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  conflictId: string, sectionId: string,
  partial: Partial<ConflictBeat> = {},
): ConflictBeat =>
  sanitizeConflictBeat({ conflictId, sectionId, ...partial }) as ConflictBeat;

// House: s1 s2 s5 s8 s9. Pride (nested in house): s2 s5 s8, inside
// house's set. Storm: s1 s2 s3, resolved. Debt: declared, untagged.
const fixtureConflicts = (): StoryConflict[] => [
  conflict({
    id: "house", name: "The inheritance fight",
    kind: "interpersonal", scale: "relational", status: "active",
    sideA: { label: "Mara", want: "Keep the house", characterIds: ["mara"] },
    sideB: { label: "Jon", want: "Sell and split", characterIds: ["jon"] },
    stakes: "The family home and the siblings' tie",
    question: "Who keeps the house?",
    costOfLosing: "Mara loses her home; Jon loses his sister",
    linkedThemeIds: ["grief"], linkedArcIds: ["mara-arc"],
  }),
  conflict({
    id: "pride", name: "Mara versus her pride",
    kind: "internal", scale: "intimate", status: "active",
    sideA: { label: "Her pride", want: "Never ask", characterIds: ["mara"] },
    sideB: { label: "Her fear", want: "Ask before it is too late", characterIds: ["mara"] },
    stakes: "Whether she asks Jon for help",
    parentConflictId: "house",
  }),
  conflict({
    id: "storm", name: "Crew versus the sea",
    kind: "environmental", scale: "communal", status: "resolved",
    sideA: { label: "The crew", want: "Reach harbour", characterIds: ["mara", "jon"] },
    sideB: { label: "The sea", want: "", characterIds: [] },
  }),
  conflict({
    id: "debt", name: "The harbour debt",
    kind: "societal", scale: "communal", status: "planned",
    sideA: { label: "Mara", want: "", characterIds: ["mara"] },
    sideB: { label: "The council", want: "", characterIds: [] },
  }),
];

const fixtureBeats = (): ConflictBeat[] => [
  beat("house", "s1", { phase: "seeded", move: "demand", advantage: "side-a", prominence: 2, intensity: 2, cost: 0 }),
  beat("house", "s2", { phase: "surfaced", move: "refusal", advantage: "side-b", prominence: 3, intensity: 4, cost: 1 }),
  beat("house", "s5", { phase: "escalated", move: "bargain", advantage: "even", prominence: 2, intensity: 7, cost: 2 }),
  beat("house", "s8", { phase: "climax", move: "challenge", advantage: "side-a", prominence: 3, intensity: 9, cost: 3, irreversible: true }),
  beat("house", "s9", { phase: "fallout", move: "concession", advantage: "side-a", prominence: 2, intensity: 5, cost: 1 }),
  beat("pride", "s2", { phase: "surfaced", move: "refusal", advantage: "side-b", intensity: 3, cost: 1 }),
  beat("pride", "s5", { phase: "escalated", move: "challenge", advantage: "shifting", intensity: 6, cost: 1 }),
  beat("pride", "s8", { phase: "reversal", move: "revelation", advantage: "side-a", intensity: 8, cost: 2 }),
  beat("storm", "s1", { phase: "seeded", move: "challenge", advantage: "side-b", intensity: 5 }),
  beat("storm", "s2", { phase: "escalated", move: "counter", advantage: "side-b", intensity: 8, cost: 2 }),
  beat("storm", "s3", { phase: "resolved", move: "truce", advantage: "even", intensity: 2, cost: 0 }),
];

describe("vocabulary catalogs", () => {
  it("defs cover every catalog exactly, with names and descriptions", () => {
    expect(CONFLICT_KIND_DEFS.map((d) => d.id)).toEqual([...CONFLICT_KINDS]);
    expect(CONFLICT_SCALE_DEFS.map((d) => d.id)).toEqual([...CONFLICT_SCALES]);
    expect(CONFLICT_STATUS_DEFS.map((d) => d.id)).toEqual([...CONFLICT_STATUSES]);
    expect(CONFLICT_PHASE_DEFS.map((d) => d.id)).toEqual([...CONFLICT_PHASES]);
    expect(CONFLICT_MOVE_DEFS.map((d) => d.id)).toEqual([...CONFLICT_MOVES]);
    expect(CONFLICT_ADVANTAGE_DEFS.map((d) => d.id))
      .toEqual([...CONFLICT_ADVANTAGES]);
    expect(CONFLICT_PROMINENCE_DEFS.map((d) => d.value)).toEqual([1, 2, 3]);
    expect(CONFLICT_COST_DEFS.map((d) => d.value)).toEqual([0, 1, 2, 3]);
    expect(CONFLICT_PRESENCE_SHAPES.map((d) => d.id)).toEqual([
      "absent", "single", "bookended", "sustained", "early", "late",
      "clustered", "intermittent",
    ]);
    expect(CONFLICT_INTENSITY_SHAPES.map((d) => d.id)).toEqual([
      "untracked", "single-point", "flat", "escalating",
      "de-escalating", "peak", "valley", "oscillating", "returning",
    ]);
    for (const def of [
      ...CONFLICT_KIND_DEFS, ...CONFLICT_SCALE_DEFS,
      ...CONFLICT_STATUS_DEFS, ...CONFLICT_PHASE_DEFS,
      ...CONFLICT_MOVE_DEFS, ...CONFLICT_ADVANTAGE_DEFS,
      ...CONFLICT_PRESENCE_SHAPES, ...CONFLICT_INTENSITY_SHAPES,
    ]) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
    expect(conflictKindById("internal")?.name).toBe("Person versus self");
    expect(conflictKindById("nope")).toBeNull();
    expect(conflictScaleById("cosmic")?.name).toBe("Cosmic");
    expect(conflictStatusById("dormant")?.name).toBe("Dormant");
    expect(conflictPhaseById("stalemate")?.name).toBe("Stalemate");
    expect(conflictMoveById("sacrifice")?.name).toBe("Sacrifice");
    expect(conflictAdvantageById("shifting")?.name).toBe("Shifting");
    expect(conflictPresenceShapeById("bookended")?.name).toBe("Bookended");
    expect(conflictIntensityShapeById("peak")?.name).toBe("Peak");
    expect(CONFLICT_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_CONFLICT_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_CONFLICT_SHAPE_EPSILON).toBe(1);
    expect(DEFAULT_CONFLICT_DORMANT_TRAILING_SECTIONS).toBe(3);
  });

  it("phase ranks order the lifecycle; reopened/unspecified sit outside", () => {
    expect(conflictPhaseRank("seeded")).toBe(0);
    expect(conflictPhaseRank("climax")).toBe(5);
    expect(conflictPhaseRank("resolved")).toBe(7);
    expect(conflictPhaseRank("reopened")).toBeNull();
    expect(conflictPhaseRank("unspecified")).toBeNull();
  });

  it("clamps prominence, intensity, and cost; rejects non-numbers", () => {
    expect(clampConflictProminence(0)).toBe(1);
    expect(clampConflictProminence(9)).toBe(3);
    expect(clampConflictProminence(2.5)).toBe(3);
    expect(clampConflictProminence(Number.NaN)).toBeNull();
    expect(clampConflictProminence("2")).toBeNull();
    expect(clampConflictIntensity(-3)).toBe(0);
    expect(clampConflictIntensity(12)).toBe(10);
    expect(clampConflictIntensity(4.26)).toBe(4.3);
    expect(clampConflictIntensity(undefined)).toBeNull();
    expect(clampConflictCost(-1)).toBe(0);
    expect(clampConflictCost(7)).toBe(3);
    expect(clampConflictCost(1.4)).toBe(1);
    expect(clampConflictCost(null)).toBeNull();
  });
});

describe("conflict definitions", () => {
  it("sanitizes sides, dedupes parties/links, applies defaults", () => {
    const c = sanitizeStoryConflict({
      id: " house ", name: "  The   fight ",
      kind: "bogus", scale: "huge", status: "sleeping",
      sideA: { label: " Mara ", want: " Keep  it ", characterIds: ["mara", "mara", " jon "] },
      sideB: "nope",
      linkedThemeIds: ["grief", "grief", " duty "],
      parentConflictId: "house",
      createdAt: 12.9, updatedAt: -5,
    });
    expect(c).toEqual({
      id: "house", name: "The fight",
      kind: "unspecified", scale: "unspecified", status: "active",
      sideA: { label: "Mara", want: "Keep it", characterIds: ["mara", "jon"] },
      sideB: { label: "", want: "", characterIds: [] },
      stakes: "", question: "", costOfLosing: "",
      parentConflictId: "", colorToken: "",
      linkedThemeIds: ["grief", "duty"], linkedArcIds: [],
      createdAt: 12, updatedAt: 0,
    });
    expect(sanitizeStoryConflict({ name: "No id" })).toBeNull();
    expect(sanitizeStoryConflict({ id: "x" })).toBeNull();
    expect(sanitizeStoryConflict(null)).toBeNull();
    expect(sanitizeStoryConflict([])).toBeNull();
    // Name falls back to the sides when only they are declared.
    expect(sanitizeStoryConflict({
      id: "x",
      sideA: { label: "Mara" }, sideB: { label: "the sea" },
    })?.name).toBe("Mara vs the sea");
    expect(sanitizeConflictSide(null))
      .toEqual({ label: "", want: "", characterIds: [] });
  });

  it("caps links and keeps the later duplicate id", () => {
    const many = sanitizeStoryConflict({
      id: "x", name: "X",
      linkedArcIds: Array.from({ length: 80 }, (_, i) => `arc${i}`),
    });
    expect(many?.linkedArcIds).toHaveLength(MAX_CONFLICT_LINKS);
    const list = sanitizeStoryConflicts([
      { id: "a", name: "First" }, { id: "b", name: "Bee" },
      { id: "a", name: "Second" }, "junk",
    ]);
    expect(list.map((c) => [c.id, c.name]))
      .toEqual([["a", "Second"], ["b", "Bee"]]);
    expect(sanitizeStoryConflicts("nope")).toEqual([]);
  });

  it("upsert/remove/search are pure; invalid upsert is a no-op", () => {
    const start = fixtureConflicts();
    const added = upsertStoryConflict(start, { id: "new", name: "New" });
    expect(added.ok).toBe(true);
    expect(added.conflicts.map((c) => c.id))
      .toEqual(["house", "pride", "storm", "debt", "new"]);
    expect(start).toHaveLength(4);
    const replaced = upsertStoryConflict(added.conflicts,
      { id: "house", name: "Renamed" });
    expect(replaced.conflicts.map((c) => c.id))
      .toEqual(["pride", "storm", "debt", "new", "house"]);
    expect(upsertStoryConflict(start, { id: "x" }).ok).toBe(false);
    expect(removeStoryConflict(start, "pride").map((c) => c.id))
      .toEqual(["house", "storm", "debt"]);
    expect(storyConflictById(start, "storm")?.name)
      .toBe("Crew versus the sea");
    expect(storyConflictById(start, "nope")).toBeNull();
    expect(conflictNameKey("  The   Fight ")).toBe("the fight");
    expect(searchStoryConflicts(start, "HARBOUR").map((c) => c.id))
      .toEqual(["storm", "debt"]);
    expect(searchStoryConflicts(start, "never ask").map((c) => c.id))
      .toEqual(["pride"]);
    expect(searchStoryConflicts(start, "  ")).toHaveLength(4);
  });

  it("declared checklist and shared parties read the sides", () => {
    const [house, pride, storm] = fixtureConflicts();
    expect(conflictDeclaredFields(house)).toEqual({
      present: [
        "sideALabel", "sideAWant", "sideBLabel", "sideBWant",
        "stakes", "question", "costOfLosing",
      ],
      missing: [],
      completeness: 1,
    });
    expect(conflictDeclaredFields(storm).missing)
      .toEqual(["sideBWant", "stakes", "question", "costOfLosing"]);
    expect(conflictDeclaredFields(storm).completeness).toBe(0.4286);
    expect(conflictSharedPartyIds(pride)).toEqual(["mara"]);
    expect(conflictSharedPartyIds(house)).toEqual([]);
  });
});

describe("sections and beats", () => {
  it("sanitizes sections; first duplicate wins, junk dropped", () => {
    expect(sanitizeConflictSection({ id: "s1", wordCount: 250.8 }))
      .toEqual({
        id: "s1", title: "", chapterId: "", kind: "", wordCount: 250,
      });
    expect(sanitizeConflictSection({ title: "No id" })).toBeNull();
    const result = sanitizeConflictSections([
      { id: "s1", title: "One" }, { id: "s2" },
      { id: "s1", title: "Again" }, { title: "junk" },
    ]);
    expect(result.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(result.sections[0].title).toBe("One");
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(1);
    expect(sanitizeConflictSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
    expect(conflictSectionsFromSections(
      [{ id: "a", chapterId: null }, { id: "b", kind: "verse" }],
      { a: 120 },
    )).toEqual([
      { id: "a", title: "", chapterId: "", kind: "", wordCount: 120 },
      { id: "b", title: "", chapterId: "", kind: "verse", wordCount: null },
    ]);
    expect(conflictSegmentOf(0, 9)).toBe(0);
    expect(conflictSegmentOf(4, 9)).toBe(1);
    expect(conflictSegmentOf(8, 9)).toBe(2);
    expect(conflictSegmentOf(0, 0)).toBe(0);
  });

  it("sanitizes beats; unknown vocabularies become unspecified", () => {
    expect(sanitizeConflictBeat({
      conflictId: "house", sectionId: "s1", phase: "bogus",
      move: "demand", advantage: "nobody", intensity: 99,
      irreversible: "yes", note: "  she   signs ",
    })).toEqual({
      conflictId: "house", sectionId: "s1", phase: "unspecified",
      move: "demand", advantage: "unspecified", prominence: 2,
      intensity: 10, cost: null, irreversible: false,
      note: "she signs", evidence: "", updatedAt: 0,
    });
    expect(sanitizeConflictBeat({ conflictId: "house" })).toBeNull();
    expect(sanitizeConflictBeat(null)).toBeNull();
    const list = sanitizeConflictBeats([
      { conflictId: "a", sectionId: "s1", intensity: 1 },
      { conflictId: "a", sectionId: "s2" },
      { conflictId: "a", sectionId: "s1", intensity: 9 },
    ]);
    expect(list).toHaveLength(2);
    expect(list[0].intensity).toBe(9);
    expect(conflictBeatKey(list[0])).toBe("a|s1");
  });

  it("upsert/remove/lookup/prune beats", () => {
    const start = fixtureBeats();
    const added = upsertConflictBeat(start,
      { conflictId: "debt", sectionId: "s4", phase: "seeded" });
    expect(added.ok).toBe(true);
    expect(added.beats).toHaveLength(start.length + 1);
    expect(start).toHaveLength(11);
    expect(upsertConflictBeat(start, { conflictId: "debt" }).ok).toBe(false);
    expect(removeConflictBeat(start, "house", "s1")).toHaveLength(10);
    expect(conflictBeatFor(start, "house", "s8")?.phase).toBe("climax");
    expect(conflictBeatFor(start, "house", "s3")).toBeNull();
    expect(conflictBeatsForConflict(start, "pride")).toHaveLength(3);
    expect(conflictBeatsForSection(start, "s2").map((b) => b.conflictId))
      .toEqual(["house", "pride", "storm"]);
    const pruned = pruneConflictBeats(
      [...start, beat("ghost", "s1"), beat("house", "nowhere"),
        beat("ghost", "nowhere")],
      ["house", "pride", "storm", "debt"],
      sections9().map((s) => s.id),
    );
    expect(pruned.beats).toHaveLength(11);
    expect(pruned.pruned).toBe(3);
    expect(pruned.orphanConflictCount).toBe(2);
    expect(pruned.orphanSectionCount).toBe(1);
  });
});

describe("shape classifiers", () => {
  it("presence shapes follow the documented thresholds", () => {
    expect(classifyConflictPresenceShape([], 9)).toBe("absent");
    expect(classifyConflictPresenceShape([4], 9)).toBe("single");
    expect(classifyConflictPresenceShape([0, 8], 9)).toBe("bookended");
    expect(classifyConflictPresenceShape([0, 1, 2, 3, 4, 5, 6], 9))
      .toBe("sustained");
    expect(classifyConflictPresenceShape([0, 1, 2], 9)).toBe("early");
    expect(classifyConflictPresenceShape([6, 7, 8], 9)).toBe("late");
    expect(classifyConflictPresenceShape([3, 4, 5], 12)).toBe("clustered");
    expect(classifyConflictPresenceShape([0, 4, 8], 9))
      .toBe("intermittent");
    // Out-of-range and duplicate indexes are ignored.
    expect(classifyConflictPresenceShape([-1, 0, 0, 99], 9)).toBe("single");
    expect(classifyConflictPresenceShape([0], 0)).toBe("absent");
  });

  it("intensity shapes and direction changes", () => {
    expect(classifyConflictIntensityShape([])).toBe("untracked");
    expect(classifyConflictIntensityShape([5])).toBe("single-point");
    expect(classifyConflictIntensityShape([5, 5.5, 4.8])).toBe("flat");
    expect(classifyConflictIntensityShape([2, 4, 7, 9])).toBe("escalating");
    expect(classifyConflictIntensityShape([9, 6, 3])).toBe("de-escalating");
    expect(classifyConflictIntensityShape([2, 9, 5])).toBe("peak");
    expect(classifyConflictIntensityShape([8, 2, 7])).toBe("valley");
    expect(classifyConflictIntensityShape([2, 8, 3, 9, 4]))
      .toBe("oscillating");
    expect(classifyConflictIntensityShape([5, 7, 4, 6])).toBe("returning");
    expect(conflictDirectionChanges([2, 8, 3, 9, 4])).toBe(3);
    expect(conflictDirectionChanges([2, 2.2, 8])).toBe(0);
    expect(conflictDirectionChanges([], Number.NaN)).toBe(0);
  });
});

describe("analysis of the fixture", () => {
  const analysis = () => analyzeStoryConflicts(
    fixtureConflicts(), fixtureBeats(), sections9());

  it("house track: presence, returns, runs, segments", () => {
    const house = conflictTrackFor(analysis(), "house");
    expect(house).not.toBeNull();
    expect(house?.beatCount).toBe(5);
    expect(house?.taggedSectionIds).toEqual(["s1", "s2", "s5", "s8", "s9"]);
    expect(house?.taggedIndexes).toEqual([0, 1, 4, 7, 8]);
    expect(house?.spread).toBe(0.5556);
    expect(house?.wordShare).toBe(0.5556);
    expect(house?.presenceShape).toBe("intermittent");
    expect(house?.firstSectionId).toBe("s1");
    expect(house?.lastSectionId).toBe("s9");
    expect(house?.firstPosition).toBe(0);
    expect(house?.lastPosition).toBe(1);
    expect(house?.leadingAbsence).toBe(0);
    expect(house?.trailingAbsence).toBe(0);
    expect(house?.longestGap).toBe(2);
    expect(house?.returns).toEqual([
      { sectionId: "s5", sectionIndex: 4, absentSections: 2 },
      { sectionId: "s8", sectionIndex: 7, absentSections: 2 },
    ]);
    expect(house?.runs.map((r) => [r.startSectionId, r.endSectionId, r.length]))
      .toEqual([["s1", "s2", 2], ["s5", "s5", 1], ["s8", "s9", 2]]);
    expect(house?.longestRun).toBe(2);
    expect(house?.segments).toEqual([
      { segment: "opening", sectionCount: 3, taggedCount: 2, density: 0.6667, meanIntensity: 3, maxIntensity: 4 },
      { segment: "middle", sectionCount: 3, taggedCount: 1, density: 0.3333, meanIntensity: 7, maxIntensity: 7 },
      { segment: "closing", sectionCount: 3, taggedCount: 2, density: 0.6667, meanIntensity: 7, maxIntensity: 9 },
    ]);
    expect(house?.declaredCompleteness).toBe(1);
    expect(house?.sharedPartyIds).toEqual([]);
  });

  it("house track: phases, advantage, intensity, cost", () => {
    const house = conflictTrackFor(analysis(), "house");
    expect(house?.phaseMix.map((m) => [m.id, m.count])).toEqual([
      ["seeded", 1], ["surfaced", 1], ["escalated", 1],
      ["climax", 1], ["fallout", 1],
    ]);
    expect(house?.moveMix.map((m) => m.id)).toEqual([
      "demand", "refusal", "challenge", "bargain", "concession",
    ]);
    expect(house?.advantageMix).toEqual([
      { id: "side-a", count: 3, share: 0.6 },
      { id: "side-b", count: 1, share: 0.2 },
      { id: "even", count: 1, share: 0.2 },
    ]);
    expect(house?.prominenceMix).toEqual([
      { value: 2, count: 3, share: 0.6 },
      { value: 3, count: 2, share: 0.4 },
    ]);
    expect(house?.foregroundCount).toBe(2);
    expect(house?.highestPhase).toBe("fallout");
    expect(house?.phaseRegressions).toEqual([]);
    expect(house?.climaxSectionIds).toEqual(["s8"]);
    expect(house?.firstClimaxPosition).toBe(0.88);
    expect(house?.resolvedSectionIds).toEqual([]);
    expect(house?.reopenedAfterResolved).toBe(false);
    expect(house?.settledAfterClimax).toBe(true);
    expect(house?.lastPhase).toBe("fallout");
    expect(house?.ending).toBe("fallout");
    expect(house?.advantageSwitches).toBe(2);
    expect(house?.longestAdvantageStreak).toBe(2);
    expect(house?.finalAdvantage).toBe("side-a");
    expect(house?.intensityShape).toBe("peak");
    expect(house?.meanIntensity).toBe(5.4);
    expect(house?.minIntensity).toBe(2);
    expect(house?.maxIntensity).toBe(9);
    expect(house?.firstIntensity).toBe(2);
    expect(house?.lastIntensity).toBe(5);
    expect(house?.intensityDelta).toBe(3);
    expect(house?.peakSectionIds).toEqual(["s8"]);
    expect(house?.directionChanges).toBe(1);
    expect(house?.rises).toBe(3);
    expect(house?.falls).toBe(1);
    expect(house?.levelSteps).toBe(0);
    expect(house?.largestRise)
      .toEqual({ fromSectionId: "s2", toSectionId: "s5", delta: 3 });
    expect(house?.largestFall)
      .toEqual({ fromSectionId: "s8", toSectionId: "s9", delta: -4 });
    expect(house?.irreversibleCount).toBe(1);
    expect(house?.costTaggedCount).toBe(5);
    expect(house?.totalCost).toBe(7);
    expect(house?.meanCost).toBe(1.4);
    expect(house?.maxCost).toBe(3);
  });

  it("pride, storm, and debt tracks", () => {
    const a = analysis();
    const pride = conflictTrackFor(a, "pride");
    expect(pride?.taggedIndexes).toEqual([1, 4, 7]);
    expect(pride?.spread).toBe(0.3333);
    expect(pride?.returns.map((r) => r.sectionId)).toEqual(["s5", "s8"]);
    expect(pride?.intensityShape).toBe("escalating");
    expect(pride?.meanIntensity).toBe(5.67);
    expect(pride?.intensityDelta).toBe(5);
    expect(pride?.advantageSwitches).toBe(1);
    expect(pride?.longestAdvantageStreak).toBe(1);
    expect(pride?.finalAdvantage).toBe("side-a");
    expect(pride?.ending).toBe("open");
    expect(pride?.sharedPartyIds).toEqual(["mara"]);
    expect(pride?.trailingAbsence).toBe(1);

    const storm = conflictTrackFor(a, "storm");
    expect(storm?.presenceShape).toBe("early");
    expect(storm?.ending).toBe("resolved");
    expect(storm?.highestPhase).toBe("resolved");
    expect(storm?.intensityShape).toBe("peak");
    expect(storm?.trailingAbsence).toBe(6);

    const debt = conflictTrackFor(a, "debt");
    expect(debt?.beatCount).toBe(0);
    expect(debt?.presenceShape).toBe("absent");
    expect(debt?.ending).toBe("untagged");
    expect(debt?.firstSectionId).toBeNull();
    expect(debt?.meanIntensity).toBeNull();
    expect(debt?.intensityShape).toBe("untracked");
    expect(debt?.leadingAbsence).toBe(9);
    expect(debt?.trailingAbsence).toBe(9);
    expect(debt?.wordShare).toBe(0);
    expect(conflictTrackFor(a, "nope")).toBeNull();
  });

  it("totals, section profiles, mixes, and end-state lists", () => {
    const a = analysis();
    expect(a.conflictCount).toBe(4);
    expect(a.activeConflictCount).toBe(2);
    expect(a.sectionCount).toBe(9);
    expect(a.beatCount).toBe(11);
    expect(a.orphanBeatCount).toBe(0);
    expect(a.taggedSectionCount).toBe(6);
    expect(a.coverage).toBe(0.6667);
    expect(a.openAtEndIds).toEqual(["house", "pride"]);
    expect(a.dormantAtEndIds).toEqual([]);
    expect(a.resolvedEndingIds).toEqual(["storm"]);
    expect(a.climaxConflictCount).toBe(1);
    expect(a.kindMix.map((m) => [m.id, m.count])).toEqual([
      ["interpersonal", 1], ["internal", 1],
      ["societal", 1], ["environmental", 1],
    ]);
    expect(a.statusMix.map((m) => [m.id, m.count])).toEqual([
      ["planned", 1], ["active", 2], ["resolved", 1],
    ]);
    expect(a.phaseMix.find((m) => m.id === "escalated")?.count).toBe(3);

    const s2 = a.sectionProfiles[1];
    expect(s2.conflictIds).toEqual(["house", "pride", "storm"]);
    expect(s2.beatCount).toBe(3);
    expect(s2.foregroundCount).toBe(1);
    expect(s2.meanIntensity).toBe(5);
    expect(s2.maxIntensity).toBe(8);
    expect(s2.totalCost).toBe(4);
    expect(s2.phasesPresent).toEqual(["surfaced", "escalated"]);
    expect(s2.kindsPresent)
      .toEqual(["interpersonal", "internal", "environmental"]);
    expect(a.sectionProfiles[3].beatCount).toBe(0);
    expect(a.sectionProfiles[3].meanIntensity).toBeNull();
  });

  it("co-occurrence, concentration, parties, hierarchy, notes", () => {
    const a = analysis();
    expect(a.cooccurrence.map((c) => [
      c.conflictAId, c.conflictBId, c.sharedCount, c.jaccard, c.relation,
    ])).toEqual([
      ["house", "pride", 3, 0.6, "a-contains-b"],
      ["house", "storm", 2, 0.3333, "overlapping"],
      ["pride", "storm", 1, 0.2, "overlapping"],
    ]);
    expect(a.cooccurrence[0].sharedSectionIds).toEqual(["s2", "s5", "s8"]);
    expect(a.cooccurrence[0].firstSharedSectionId).toBe("s2");
    expect(a.cooccurrence[0].unionCount).toBe(5);

    expect(a.concentration.topConflictId).toBe("house");
    expect(a.concentration.topShare).toBe(0.4545);
    expect(a.concentration.taggedConflictCount).toBe(3);
    expect(a.concentration.effectiveConflictCount).toBeGreaterThan(2.8);
    expect(a.concentration.effectiveConflictCount).toBeLessThan(3);
    expect(conflictConcentration([])).toEqual({
      entropy: 0, effectiveConflictCount: 0, topConflictId: null,
      topShare: 0, taggedConflictCount: 0,
    });

    expect(a.parties.map((p) => p.characterId)).toEqual(["mara", "jon"]);
    expect(a.parties[0]).toEqual({
      characterId: "mara",
      conflictIds: ["house", "pride", "storm", "debt"],
      sideACount: 4, sideBCount: 1,
      bothSidesConflictIds: ["pride"],
      beatCount: 11,
    });
    expect(a.parties[1].sideACount).toBe(1);
    expect(a.parties[1].sideBCount).toBe(1);
    expect(a.parties[1].beatCount).toBe(8);

    expect(a.hierarchy.rootIds).toEqual(["house", "storm", "debt"]);
    expect(a.hierarchy.orphanIds).toEqual([]);
    expect(a.hierarchy.cycleIds).toEqual([]);
    expect(a.hierarchy.childrenByParent).toEqual({ house: ["pride"] });
    expect(a.hierarchy.depthById)
      .toEqual({ house: 0, pride: 1, storm: 0, debt: 0 });
    expect(a.hierarchy.nesting).toEqual([{
      conflictId: "pride", parentConflictId: "house",
      spanInsideParent: true, containment: 1,
    }]);

    expect(a.notes.map((n) => [n.code, n.severity, n.refId])).toEqual([
      ["conflict-shared-party", "info", "pride"],
      ["conflict-untagged", "info", "debt"],
    ]);
  });

  it("options move returns, epsilon steps, and dormancy", () => {
    const wide = analyzeStoryConflicts(
      fixtureConflicts(), fixtureBeats(), sections9(),
      { returnAbsentSections: 3, dormantTrailingSections: 1 });
    expect(conflictTrackFor(wide, "house")?.returns).toEqual([]);
    expect(wide.dormantAtEndIds).toEqual(["pride"]);

    const coarse = analyzeStoryConflicts(
      fixtureConflicts(), fixtureBeats(), sections9(),
      { shapeEpsilon: 3 });
    const house = conflictTrackFor(coarse, "house");
    expect(house?.rises).toBe(0);
    expect(house?.falls).toBe(1);
    expect(house?.levelSteps).toBe(3);
    expect(house?.largestRise).toBeNull();
  });

  it("word share is null unless every section carries a count", () => {
    const sections = sections9();
    sections[4] = { ...sections[4], wordCount: null };
    const a = analyzeStoryConflicts(
      fixtureConflicts(), fixtureBeats(), sections);
    expect(conflictTrackFor(a, "house")?.wordShare).toBeNull();
  });
});

describe("analysis edge cases", () => {
  it("empty input analyzes to zeroes, not errors", () => {
    const a = analyzeStoryConflicts([], [], []);
    expect(a.conflictCount).toBe(0);
    expect(a.sectionCount).toBe(0);
    expect(a.coverage).toBe(0);
    expect(a.tracks).toEqual([]);
    expect(a.notes).toEqual([]);
    expect(a.concentration.topConflictId).toBeNull();
  });

  it("orphan beats, duplicate sections, and duplicate names warn", () => {
    const a = analyzeStoryConflicts(
      [conflict({ id: "a", name: "The Fight" }),
        conflict({ id: "b", name: "the  fight" })],
      [beat("a", "s1"), beat("ghost", "s1"), beat("a", "nowhere")],
      [...sections9(), sections9()[0]],
    );
    expect(a.beatCount).toBe(1);
    expect(a.orphanBeatCount).toBe(2);
    expect(a.sectionCount).toBe(9);
    expect(a.notes.map((n) => n.code)).toContain("duplicate-section-ids");
    expect(a.notes.map((n) => n.code)).toContain("orphan-beats-pruned");
    expect(a.notes.map((n) => n.code)).toContain("duplicate-conflict-name");
  });

  it("reopening resets phase regression; a drop after climax regresses", () => {
    const conflicts = [
      conflict({ id: "x", name: "X", status: "active" }),
      conflict({ id: "y", name: "Y", status: "active" }),
    ];
    const beats = [
      beat("x", "s1", { phase: "resolved", advantage: "side-a" }),
      beat("x", "s2", { phase: "reopened", advantage: "unspecified" }),
      beat("x", "s3", { phase: "seeded", advantage: "side-a" }),
      beat("y", "s1", { phase: "climax", advantage: "side-b" }),
      beat("y", "s2", { phase: "surfaced", advantage: "side-b" }),
    ];
    const a = analyzeStoryConflicts(conflicts, beats, sections9());
    const x = conflictTrackFor(a, "x");
    expect(x?.phaseRegressions).toEqual([]);
    expect(x?.reopenedAfterResolved).toBe(true);
    expect(x?.ending).toBe("open");
    expect(x?.longestAdvantageStreak).toBe(1);
    expect(a.notes.map((n) => n.code))
      .toContain("conflict-reopened-after-resolved");
    const y = conflictTrackFor(a, "y");
    expect(y?.phaseRegressions).toEqual([{
      sectionId: "s2", sectionIndex: 1,
      fromPhase: "climax", toPhase: "surfaced",
    }]);
    expect(y?.settledAfterClimax).toBe(false);
    expect(a.notes.map((n) => n.code))
      .toContain("conflict-climax-unsettled");
  });

  it("status/ending disagreements and undeclared sides are noted", () => {
    const conflicts = [
      conflict({
        id: "a", name: "A", status: "resolved",
        sideA: { label: "Mara", want: "", characterIds: [] },
      }),
      conflict({
        id: "b", name: "B", status: "active",
        sideA: { label: "Mara", want: "", characterIds: [] },
        sideB: { label: "Jon", want: "", characterIds: [] },
      }),
    ];
    const beats = [
      beat("a", "s1", { phase: "escalated" }),
      beat("b", "s1", { phase: "resolved" }),
    ];
    const a = analyzeStoryConflicts(conflicts, beats, sections9());
    const codes = a.notes.map((n) => [n.code, n.refId]);
    expect(codes).toContainEqual(["conflict-side-undeclared", "a"]);
    expect(codes).toContainEqual(["conflict-resolved-without-beat", "a"]);
    expect(codes).toContainEqual(
      ["conflict-ending-resolved-status-open", "b"]);
    expect(a.openAtEndIds).toEqual([]);
    expect(a.resolvedEndingIds).toEqual(["b"]);
  });

  it("hierarchy reports orphans, cycles, and partial containment", () => {
    const conflicts = [
      conflict({ id: "parent", name: "Parent" }),
      conflict({ id: "child", name: "Child", parentConflictId: "parent" }),
      conflict({ id: "orphan", name: "Orphan", parentConflictId: "ghost" }),
      conflict({ id: "loop-a", name: "Loop A", parentConflictId: "loop-b" }),
      conflict({ id: "loop-b", name: "Loop B", parentConflictId: "loop-a" }),
      conflict({ id: "below", name: "Below", parentConflictId: "loop-a" }),
    ];
    const beats = [
      beat("parent", "s3"), beat("parent", "s6"),
      beat("child", "s4"), beat("child", "s9"),
    ];
    const a = analyzeStoryConflicts(conflicts, beats, sections9());
    expect(a.hierarchy.rootIds).toEqual(["parent"]);
    expect(a.hierarchy.orphanIds).toEqual(["orphan"]);
    expect([...a.hierarchy.cycleIds].sort()).toEqual(["loop-a", "loop-b"]);
    expect(a.hierarchy.depthById.parent).toBe(0);
    expect(a.hierarchy.depthById.child).toBe(1);
    expect(a.hierarchy.depthById.orphan).toBeNull();
    expect(a.hierarchy.depthById["loop-a"]).toBeNull();
    expect(a.hierarchy.depthById.below).toBeNull();
    expect(a.hierarchy.nesting).toContainEqual({
      conflictId: "child", parentConflictId: "parent",
      spanInsideParent: false, containment: 0.5,
    });
    expect(a.hierarchy.nesting).toContainEqual({
      conflictId: "loop-a", parentConflictId: "loop-b",
      spanInsideParent: null, containment: null,
    });
    const codes = a.notes.map((n) => n.code);
    expect(codes).toContain("conflict-parent-missing");
    expect(codes).toContain("conflict-parent-cycle");
  });
});

describe("groups, report, and comparison", () => {
  it("group profiles by chapter and kind", () => {
    const byChapter = conflictGroupProfiles(
      fixtureConflicts(), fixtureBeats(), sections9(), "chapter");
    expect(byChapter.map((g) => g.groupId)).toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter[0].sectionCount).toBe(3);
    expect(byChapter[0].taggedSectionCount).toBe(3);
    expect(byChapter[0].conflictCounts)
      .toEqual({ house: 2, pride: 1, storm: 3 });
    expect(byChapter[0].dominantConflictIds).toEqual(["storm"]);
    expect(byChapter[1].conflictCounts).toEqual({ house: 1, pride: 1 });
    expect(byChapter[1].dominantConflictIds).toEqual(["house", "pride"]);
    expect(byChapter[2].maxIntensity).toBe(9);

    const byKind = conflictGroupProfiles(
      fixtureConflicts(), fixtureBeats(), sections9(), "kind");
    expect(byKind.map((g) => [g.groupId, g.sectionCount]))
      .toEqual([["scene", 8], ["verse", 1]]);
    expect(byKind[1].conflictCounts).toEqual({ house: 1 });
    expect(byKind[1].meanIntensity).toBe(5);
  });

  it("report headline mirrors the analysis", () => {
    const report = buildConflictDepthReport({
      conflicts: fixtureConflicts(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline).toEqual({
      conflictCount: 4,
      activeConflictCount: 2,
      partyCount: 2,
      sectionCount: 9,
      beatCount: 11,
      taggedSectionCount: 6,
      coverage: 0.6667,
      topConflictId: "house",
      topShare: 0.4545,
      effectiveConflictCount: report.analysis.concentration
        .effectiveConflictCount,
      resolvedEndingCount: 1,
      openAtEndCount: 2,
      climaxConflictCount: 1,
    });
    expect(report.byChapter).toHaveLength(3);
    expect(report.byKind).toHaveLength(2);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("comparison reports deltas, additions, and ending changes", () => {
    const before = analyzeStoryConflicts(
      fixtureConflicts(), fixtureBeats(), sections9());
    const afterConflicts = [
      ...fixtureConflicts().filter((c) => c.id !== "debt"),
      conflict({ id: "new", name: "New feud" }),
    ];
    const afterBeats = [
      ...fixtureBeats(),
      beat("house", "s9", { phase: "resolved", intensity: 3 }),
      beat("storm", "s9", { phase: "reopened", intensity: 6 }),
      beat("new", "s9", { phase: "seeded", intensity: 1 }),
    ];
    const after = analyzeStoryConflicts(
      afterConflicts, afterBeats, sections9());
    const comparison = compareConflictAnalyses(before, after);
    expect(comparison.addedConflictIds).toEqual(["new"]);
    expect(comparison.removedConflictIds).toEqual(["debt"]);
    expect(comparison.newlyResolvedIds).toEqual(["house"]);
    expect(comparison.reopenedEndingIds).toEqual(["storm"]);
    expect(comparison.beatCountBefore).toBe(11);
    expect(comparison.beatCountAfter).toBe(13);
    expect(comparison.deltas[0].conflictId).toBe("storm");
    expect(comparison.deltas[0].beatCountDelta).toBe(1);
    const house = comparison.deltas.find((d) => d.conflictId === "house");
    expect(house?.beatCountDelta).toBe(0);
    expect(house?.endingBefore).toBe("fallout");
    expect(house?.endingAfter).toBe("resolved");
    expect(house?.meanIntensityBefore).toBe(5.4);
    expect(house?.meanIntensityAfter).toBe(5);
  });
});
