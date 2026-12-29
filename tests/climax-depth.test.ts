// Wave26 lane3 — climax / turning-point depth (descriptive). Pure
// model only: writer-declared peaks (stakes, choice point, cost,
// reversal, target placement, unresolved threads), writer-tagged
// pressure beats (escalation/complication/point-of-no-return/
// confrontation/choice/reversal/false-peak/peak/release/fallout/
// quiet-aftermath/echo), pressure/choice/cost state per beat,
// state/shape/build/release/spacing derivations, co-occurrence,
// concentration. Nothing inferred from manuscript text; no score.
import { describe, expect, it } from "vitest";
import {
  CLIMAX_BEAT_ROLES, CLIMAX_BEAT_ROLE_DEFS, CLIMAX_BUILD_ROLES,
  CLIMAX_BUILDS, CLIMAX_BUILD_DEFS, CLIMAX_CHOICE_STATES,
  CLIMAX_CHOICE_STATE_DEFS, CLIMAX_COST_STATES, CLIMAX_COST_STATE_DEFS,
  CLIMAX_DECLARED_FIELDS, CLIMAX_DERIVED_STATES,
  CLIMAX_DERIVED_STATE_DEFS, CLIMAX_KINDS, CLIMAX_KIND_DEFS,
  CLIMAX_PEAK_ROLES, CLIMAX_PRESSURES, CLIMAX_PRESSURE_DEFS,
  CLIMAX_RELEASES, CLIMAX_RELEASE_DEFS, CLIMAX_RELEASE_ROLES,
  CLIMAX_SCOPES, CLIMAX_SCOPE_DEFS, CLIMAX_SEGMENTS, CLIMAX_SHAPES,
  CLIMAX_SHAPE_DEFS, CLIMAX_STAKES_KINDS, CLIMAX_STAKES_KIND_DEFS,
  CLIMAX_STATUSES, CLIMAX_STATUS_DEFS, CLIMAX_TURN_ROLES,
  CLIMAX_WEIGHTS, CLIMAX_WEIGHT_DEFS,
  DEFAULT_CLIMAX_DORMANT_SECTIONS,
  DEFAULT_CLIMAX_PEAK_CLUSTER_SECTIONS,
  DEFAULT_CLIMAX_RETURN_ABSENT_SECTIONS,
  MAX_CLIMAXES, MAX_CLIMAX_LINKS,
  analyzeClimaxes, buildClimaxDepthReport, clampClimaxWeight,
  classifyClimaxBuild, classifyClimaxRelease, classifyClimaxShape,
  climaxBeatFor, climaxBeatKey, climaxBeatRoleById,
  climaxBeatsForClimax, climaxBeatsForSection, climaxBuildById,
  climaxChoiceStateById, climaxConcentration, climaxCostStateById,
  climaxDeclaredFields, climaxDefinitionById,
  climaxDerivedStateById, climaxGroupProfiles, climaxKindById,
  climaxNameKey, climaxPressureById, climaxReleaseById,
  climaxScopeById, climaxSectionsFromSections, climaxSegmentOf,
  climaxShapeById, climaxStakesKindById, climaxStatusById,
  climaxTrackFor, compareClimaxAnalyses, deriveClimaxState,
  pruneClimaxBeats, removeClimaxBeat, removeClimaxDefinition,
  sanitizeClimaxBeat, sanitizeClimaxBeats, sanitizeClimaxDefinition,
  sanitizeClimaxDefinitions, sanitizeClimaxSection,
  sanitizeClimaxSections, searchClimaxDefinitions, setClimaxStatus,
  upsertClimaxBeat, upsertClimaxDefinition,
  type ClimaxBeat, type ClimaxDefinition, type ClimaxSectionRef,
} from "../src/story/climaxDepth";

const definition = (
  partial: Partial<ClimaxDefinition> & { id: string; name: string },
): ClimaxDefinition =>
  sanitizeClimaxDefinition(partial) as ClimaxDefinition;

const sections9 = (): ClimaxSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  climaxId: string, sectionId: string,
  partial: Partial<ClimaxBeat> = {},
): ClimaxBeat =>
  sanitizeClimaxBeat({ climaxId, sectionId, ...partial }) as ClimaxBeat;

// harbour: main climax, slow build s1..s8, choice+reversal at the
// peak, abrupt release s9, ferry thread carried past the crest.
// bell: deferred subplot peak, false peak s4, never crests.
// sudden: anti-climax peaking from nowhere at s5, long release tail.
// quiet: quiet turn cresting early at s2, compact build.
// second: planned, declared choice, no beats.
// old: discarded/archived peak s3 with same-section release.
// debt: fallout + echo, no peak recorded.
// storm: building, touched early, then dormant.
const fixtureDefinitions = (): ClimaxDefinition[] => [
  definition({
    id: "harbour", name: "The harbour confrontation",
    kind: "main-climax", status: "peaked",
    stakesKind: "relationship", scope: "document",
    centralQuestion: "Will Mara take the ferry licence?",
    stakes: "The licence, and her father's name on it.",
    choicePoint: "Sign, or let the harbour take the ferry.",
    cost: "Signing means staying.",
    reversal: "The harbourmaster offers the licence himself.",
    outcome: "She signs.",
    whatChanges: "Mara is bound to the harbour.",
    targetPosition: 0.75,
    participantIds: ["mara", "tom"],
    costBearerIds: ["mara", "harbourmaster"],
    unresolvedThreadIds: ["ferry", "licence"],
    linkedConflictIds: ["harbour-dispute"],
    linkedRevealIds: ["parentage"],
  }),
  definition({
    id: "bell", name: "What the bell tolls for",
    kind: "subplot-climax", status: "deferred",
    stakesKind: "belief", scope: "storyline", scopeLabel: "The chapel",
  }),
  definition({
    id: "sudden", name: "The kettle boils over",
    kind: "anti-climax", status: "peaked",
    stakesKind: "home", scope: "document",
  }),
  definition({
    id: "quiet", name: "She does not open the letter",
    kind: "quiet-turn", status: "peaked",
    stakesKind: "identity", scope: "character", scopeLabel: "Mara",
  }),
  definition({
    id: "second", name: "The second harbour",
    kind: "turning-point", status: "planned", scope: "storyline",
    scopeLabel: "The ferry route",
    choicePoint: "Sail the uncharted channel, or stay.",
    targetPosition: 0.5,
  }),
  definition({
    id: "old", name: "The first debt", kind: "turning-point",
    status: "discarded", scope: "document", archived: true,
  }),
  definition({
    id: "debt", name: "The debt is paid", kind: "catharsis",
    status: "building", stakesKind: "livelihood",
    scope: "character", scopeLabel: "Tom",
    cost: "Tom pays with the boat.",
  }),
  definition({
    id: "storm", name: "The storm makes landfall",
    kind: "midpoint-turn", status: "building",
    stakesKind: "world", scope: "document",
  }),
];

const fixtureBeats = (): ClimaxBeat[] => [
  beat("harbour", "s1", { role: "escalation", weight: 1,
    pressure: "rising", openThreadIds: ["ferry", "letter"] }),
  beat("harbour", "s3", { role: "complication", weight: 2,
    pressure: "rising" }),
  beat("harbour", "s5", { role: "point-of-no-return", weight: 2,
    pressure: "held", choiceState: "open",
    costState: "threatened" }),
  beat("harbour", "s7", { role: "confrontation", weight: 3,
    pressure: "rising", participantIds: ["mara", "tom"] }),
  beat("harbour", "s8", { role: "choice", weight: 3,
    choiceState: "made" }),
  beat("harbour", "s8", { role: "reversal", weight: 2 }),
  beat("harbour", "s8", { role: "peak", weight: 3,
    pressure: "breaking", choiceState: "forced",
    costState: "paid", participantIds: ["mara", "tom"],
    openThreadIds: ["ferry", "unsent"] }),
  beat("harbour", "s9", { role: "release", weight: 1,
    pressure: "released", openThreadIds: ["ferry"] }),
  beat("harbour", "s9", { role: "quiet-aftermath", weight: 1,
    pressure: "released" }),
  beat("bell", "s2", { role: "escalation", pressure: "rising" }),
  beat("bell", "s4", { role: "false-peak", pressure: "held" }),
  beat("bell", "s4", { role: "choice", choiceState: "deferred",
    costState: "deferred" }),
  beat("sudden", "s5", { role: "peak", weight: 2,
    pressure: "held", costState: "avoided" }),
  beat("sudden", "s9", { role: "echo", weight: 1,
    pressure: "released" }),
  beat("quiet", "s1", { role: "escalation", weight: 1,
    pressure: "rising" }),
  beat("quiet", "s2", { role: "peak", weight: 3,
    pressure: "breaking", choiceState: "refused",
    participantIds: ["mara"] }),
  beat("quiet", "s3", { role: "quiet-aftermath", weight: 1,
    pressure: "released" }),
  beat("old", "s3", { role: "peak", weight: 2 }),
  beat("old", "s3", { role: "release", weight: 1,
    pressure: "released" }),
  beat("debt", "s6", { role: "fallout", costState: "paid" }),
  beat("debt", "s8", { role: "echo", weight: 1 }),
  beat("storm", "s1", { role: "escalation", pressure: "rising" }),
  beat("storm", "s2", { role: "complication", pressure: "rising" }),
];

const fixture = () =>
  analyzeClimaxes(fixtureDefinitions(), fixtureBeats(), sections9());

describe("vocabularies", () => {
  it("every vocab id has exactly one def, in order", () => {
    const pairs = [
      [CLIMAX_KINDS, CLIMAX_KIND_DEFS],
      [CLIMAX_STATUSES, CLIMAX_STATUS_DEFS],
      [CLIMAX_STAKES_KINDS, CLIMAX_STAKES_KIND_DEFS],
      [CLIMAX_SCOPES, CLIMAX_SCOPE_DEFS],
      [CLIMAX_BEAT_ROLES, CLIMAX_BEAT_ROLE_DEFS],
      [CLIMAX_PRESSURES, CLIMAX_PRESSURE_DEFS],
      [CLIMAX_CHOICE_STATES, CLIMAX_CHOICE_STATE_DEFS],
      [CLIMAX_COST_STATES, CLIMAX_COST_STATE_DEFS],
      [CLIMAX_DERIVED_STATES, CLIMAX_DERIVED_STATE_DEFS],
      [CLIMAX_SHAPES, CLIMAX_SHAPE_DEFS],
      [CLIMAX_BUILDS, CLIMAX_BUILD_DEFS],
      [CLIMAX_RELEASES, CLIMAX_RELEASE_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id)).toEqual([...ids]);
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(CLIMAX_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...CLIMAX_WEIGHTS]);
    expect(CLIMAX_SEGMENTS).toEqual(["opening", "middle", "closing"]);
  });

  it("role groups partition the specified roles", () => {
    const grouped = [...CLIMAX_BUILD_ROLES, ...CLIMAX_TURN_ROLES,
      ...CLIMAX_PEAK_ROLES, ...CLIMAX_RELEASE_ROLES];
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual(
      CLIMAX_BEAT_ROLES.filter((r) => r !== "unspecified").sort());
  });

  it("by-id lookups resolve and miss cleanly", () => {
    expect(climaxKindById("anti-climax")?.name).toBe("Anti-climax");
    expect(climaxStatusById("deferred")?.name).toBe("Deferred");
    expect(climaxStakesKindById("belief")?.name).toBe("Belief");
    expect(climaxScopeById("song")?.name).toBe("Song");
    expect(climaxBeatRoleById("false-peak")?.name).toBe("False peak");
    expect(climaxPressureById("held")?.name).toBe("Held");
    expect(climaxChoiceStateById("refused")?.name).toBe("Refused");
    expect(climaxCostStateById("paid")?.name).toBe("Paid");
    expect(climaxDerivedStateById("turned-unpeaked")?.name)
      .toBe("Turned, unpeaked");
    expect(climaxShapeById("terminal-peak")?.name)
      .toBe("Terminal peak");
    expect(climaxBuildById("slow-build")?.name).toBe("Slow build");
    expect(climaxReleaseById("long-tail")?.name).toBe("Long tail");
    expect(climaxKindById("nope")).toBeNull();
    expect(climaxBeatRoleById("")).toBeNull();
  });

  it("clampClimaxWeight accepts only 1..3 integers", () => {
    expect(clampClimaxWeight(1)).toBe(1);
    expect(clampClimaxWeight(3.9)).toBe(3);
    expect(clampClimaxWeight(0)).toBeNull();
    expect(clampClimaxWeight(4)).toBeNull();
    expect(clampClimaxWeight("2")).toBeNull();
    expect(clampClimaxWeight(Number.NaN)).toBeNull();
  });
});

describe("definitions", () => {
  it("sanitize rejects junk and defaults the rest", () => {
    expect(sanitizeClimaxDefinition(null)).toBeNull();
    expect(sanitizeClimaxDefinition({ name: "x" })).toBeNull();
    expect(sanitizeClimaxDefinition({ id: "x" })).toBeNull();
    const d = definition({ id: " x ", name: "  A   peak " });
    expect(d.id).toBe("x");
    expect(d.name).toBe("A peak");
    expect(d.kind).toBe("unspecified");
    expect(d.status).toBe("unspecified");
    expect(d.targetPosition).toBeNull();
    expect(d.participantIds).toEqual([]);
    expect(d.archived).toBe(false);
  });

  it("targetPosition is kept only inside 0..1, rounded", () => {
    expect(definition({ id: "a", name: "A", targetPosition: 0.756 })
      .targetPosition).toBe(0.76);
    expect(definition({ id: "a", name: "A", targetPosition: 0 })
      .targetPosition).toBe(0);
    expect(definition({ id: "a", name: "A", targetPosition: 1.2 })
      .targetPosition).toBeNull();
    expect(definition({ id: "a", name: "A", targetPosition: -0.1 })
      .targetPosition).toBeNull();
  });

  it("id lists dedupe, drop junk, and cap", () => {
    const d = sanitizeClimaxDefinition({
      id: "a", name: "A",
      participantIds: ["mara", "mara", "", 7, " tom "],
      unresolvedThreadIds: Array.from(
        { length: MAX_CLIMAX_LINKS + 5 }, (_, i) => `t${i}`),
    }) as ClimaxDefinition;
    expect(d.participantIds).toEqual(["mara", "tom"]);
    expect(d.unresolvedThreadIds).toHaveLength(MAX_CLIMAX_LINKS);
  });

  it("list sanitize: later duplicate id wins, capped", () => {
    const list = sanitizeClimaxDefinitions([
      { id: "a", name: "First" }, { id: "b", name: "B" },
      { id: "a", name: "Second" }, "junk", null,
    ]);
    expect(list.map((d) => d.name)).toEqual(["B", "Second"]);
    expect(sanitizeClimaxDefinitions("nope")).toEqual([]);
    const many = sanitizeClimaxDefinitions(Array.from(
      { length: MAX_CLIMAXES + 3 },
      (_, i) => ({ id: `c${i}`, name: `C${i}` })));
    expect(many).toHaveLength(MAX_CLIMAXES);
  });

  it("upsert/remove/byId/setStatus are pure", () => {
    const base = fixtureDefinitions();
    const before = base.map((d) => d.id);
    const up = upsertClimaxDefinition(base,
      { id: "bell", name: "Bell, renamed" });
    expect(up.ok).toBe(true);
    expect(up.definitions[up.definitions.length - 1]?.name)
      .toBe("Bell, renamed");
    expect(base.map((d) => d.id)).toEqual(before);
    expect(upsertClimaxDefinition(base, { name: "no id" }).ok)
      .toBe(false);
    expect(removeClimaxDefinition(base, "bell")
      .some((d) => d.id === "bell")).toBe(false);
    expect(climaxDefinitionById(base, "bell")?.kind)
      .toBe("subplot-climax");
    expect(climaxDefinitionById(base, "nope")).toBeNull();
    const set = setClimaxStatus(base, "bell", "peaked");
    expect(set.ok).toBe(true);
    expect(climaxDefinitionById(set.definitions, "bell")?.status)
      .toBe("peaked");
    // Non-exclusive: no other definition is touched.
    expect(climaxDefinitionById(set.definitions, "harbour")?.status)
      .toBe("peaked");
    expect(setClimaxStatus(base, "nope", "peaked").ok).toBe(false);
    expect(setClimaxStatus(base, "bell",
      "bogus" as ClimaxDefinition["status"]).ok).toBe(false);
  });

  it("declared-fields checklist separates declared from missing", () => {
    const harbour = fixtureDefinitions()[0] as ClimaxDefinition;
    const { declared, missing } = climaxDeclaredFields(harbour);
    expect([...declared, ...missing].sort())
      .toEqual([...CLIMAX_DECLARED_FIELDS].sort());
    expect(declared).toContain("choicePoint");
    expect(declared).toContain("unresolvedThreads");
    expect(declared).toContain("links");
    expect(missing).toEqual(["notes"]);
    const bare = climaxDeclaredFields(
      definition({ id: "x", name: "X" }));
    expect(bare.declared).toEqual([]);
    expect(bare.missing).toHaveLength(CLIMAX_DECLARED_FIELDS.length);
  });

  it("search covers stakes/choice/cost/reversal, empty returns all", () => {
    const base = fixtureDefinitions();
    expect(searchClimaxDefinitions(base, ""))
      .toHaveLength(base.length);
    expect(searchClimaxDefinitions(base, "LICENCE")
      .map((d) => d.id)).toEqual(["harbour"]);
    expect(searchClimaxDefinitions(base, "uncharted")
      .map((d) => d.id)).toEqual(["second"]);
    expect(searchClimaxDefinitions(base, "zzz")).toEqual([]);
    expect(climaxNameKey("  The   Peak ")).toBe("the peak");
  });
});

describe("sections and beats", () => {
  it("section sanitize keeps first duplicate, counts dropped", () => {
    const { sections, duplicateIds, dropped } =
      sanitizeClimaxSections([
        { id: "s1", title: "One", wordCount: 50 },
        { id: "s1", title: "Dupe" }, { title: "no id" }, 42,
        { id: "s2", wordCount: -5 },
      ]);
    expect(sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(sections[0]?.title).toBe("One");
    expect(sections[1]?.wordCount).toBeNull();
    expect(duplicateIds).toEqual(["s1"]);
    expect(dropped).toBe(2);
    expect(sanitizeClimaxSection(null)).toBeNull();
    expect(climaxSectionsFromSections([{ id: "a" }, { id: "a" }]))
      .toHaveLength(1);
  });

  it("beat sanitize defaults vocab and weight", () => {
    expect(sanitizeClimaxBeat({ climaxId: "a" })).toBeNull();
    const b = sanitizeClimaxBeat({
      climaxId: "a", sectionId: "s1", role: "bogus",
      pressure: "loud", weight: 9,
      openThreadIds: ["ferry", "ferry"],
    }) as ClimaxBeat;
    expect(b.role).toBe("unspecified");
    expect(b.pressure).toBe("unspecified");
    expect(b.choiceState).toBe("unspecified");
    expect(b.costState).toBe("unspecified");
    expect(b.weight).toBe(2);
    expect(b.openThreadIds).toEqual(["ferry"]);
  });

  it("beat list/upsert/remove/lookup/prune", () => {
    const beats = sanitizeClimaxBeats([
      { climaxId: "a", sectionId: "s1", role: "peak", weight: 1 },
      { climaxId: "a", sectionId: "s1", role: "peak", weight: 3 },
      { climaxId: "a", sectionId: "s2", role: "release" },
      "junk",
    ]);
    expect(beats).toHaveLength(2);
    expect(beats[0]?.weight).toBe(3);
    expect(climaxBeatKey("a", "s1", "peak")).toBe("a\ns1\npeak");
    const up = upsertClimaxBeat(beats,
      { climaxId: "a", sectionId: "s1", role: "peak", weight: 2 });
    expect(up.ok).toBe(true);
    expect(climaxBeatFor(up.beats, "a", "s1", "peak")?.weight).toBe(2);
    expect(upsertClimaxBeat(beats, { climaxId: "a" }).ok).toBe(false);
    expect(removeClimaxBeat(beats, "a", "s1", "peak"))
      .toHaveLength(1);
    expect(climaxBeatsForClimax(beats, "a")).toHaveLength(2);
    expect(climaxBeatsForSection(beats, "s2")).toHaveLength(1);
    const pruned = pruneClimaxBeats(
      [...beats, beat("ghost", "s1", { role: "peak" }),
        beat("a", "nowhere", { role: "peak" })],
      [definition({ id: "a", name: "A" })],
      sections9());
    expect(pruned.beats).toHaveLength(2);
    expect(pruned.dropped).toHaveLength(2);
  });
});

describe("classifiers", () => {
  it("deriveClimaxState precedence", () => {
    const base = { hasBuild: false, hasTurn: false, hasPeak: false,
      hasRelease: false, beatCount: 1 };
    expect(deriveClimaxState({ ...base, beatCount: 0 }))
      .toBe("unplaced");
    expect(deriveClimaxState(base)).toBe("touched");
    expect(deriveClimaxState({ ...base, hasBuild: true }))
      .toBe("building");
    expect(deriveClimaxState(
      { ...base, hasBuild: true, hasRelease: true }))
      .toBe("release-without-peak");
    expect(deriveClimaxState(
      { ...base, hasTurn: true, hasRelease: true }))
      .toBe("turned-unpeaked");
    expect(deriveClimaxState({ ...base, hasPeak: true }))
      .toBe("peaked");
    expect(deriveClimaxState(
      { ...base, hasPeak: true, hasRelease: true }))
      .toBe("peaked-with-release");
  });

  it("classifyClimaxShape by peak third, terminal last", () => {
    const at = (peakIndex: number | null, beatCount = 1) =>
      classifyClimaxShape({ sectionCount: 9, beatCount, peakIndex });
    expect(at(null, 0)).toBe("unplaced");
    expect(at(null)).toBe("unpeaked");
    expect(at(0)).toBe("early-peak");
    expect(at(2)).toBe("early-peak");
    expect(at(3)).toBe("mid-peak");
    expect(at(6)).toBe("late-peak");
    expect(at(8)).toBe("terminal-peak");
    expect(classifyClimaxShape(
      { sectionCount: 0, beatCount: 1, peakIndex: 0 })).toBe("unplaced");
  });

  it("classifyClimaxBuild thresholds", () => {
    const at = (firstBuildIndex: number | null,
      peakIndex: number | null, beatCount = 1) =>
      classifyClimaxBuild(
        { sectionCount: 9, beatCount, firstBuildIndex, peakIndex });
    expect(at(0, null, 0)).toBe("unplaced");
    expect(at(0, null)).toBe("unpeaked");
    expect(at(null, 4)).toBe("sudden");
    expect(at(6, 4)).toBe("sudden"); // build only after the peak
    expect(at(4, 4)).toBe("compact");
    expect(at(2, 4)).toBe("compact");
    expect(at(1, 4)).toBe("extended"); // span 3, share 3/8
    expect(at(0, 4)).toBe("slow-build"); // span 4, share 1/2
    expect(at(0, 7)).toBe("slow-build");
  });

  it("classifyClimaxRelease thresholds", () => {
    const at = (first: number | null, last: number | null,
      peakIndex: number | null = 4, beatCount = 1) =>
      classifyClimaxRelease({ sectionCount: 9, beatCount, peakIndex,
        firstReleaseIndex: first, lastReleaseIndex: last });
    expect(at(null, null, null, 0)).toBe("unplaced");
    expect(at(5, 5, null)).toBe("unpeaked");
    expect(at(null, null)).toBe("held");
    expect(at(4, 8)).toBe("abrupt"); // same section
    expect(at(5, 8)).toBe("abrupt"); // next section
    expect(at(7, 8)).toBe("long-tail"); // tail 4 = half the range
    expect(at(6, 7)).toBe("gradual");
  });

  it("climaxSegmentOf splits by count into thirds", () => {
    expect([0, 2, 3, 5, 6, 8].map((i) => climaxSegmentOf(i, 9)))
      .toEqual([0, 0, 1, 1, 2, 2]);
    expect(climaxSegmentOf(0, 0)).toBe(0);
  });
});

describe("track derivations", () => {
  it("harbour: slow build, late peak, abrupt release", () => {
    const t = climaxTrackFor(fixture(), "harbour") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.state).toBe("peaked-with-release");
    expect(t.shape).toBe("late-peak");
    expect(t.build).toBe("slow-build");
    expect(t.release).toBe("abrupt");
    expect(t.statusMismatch).toBe(false);
    expect(t.beatCount).toBe(9);
    expect(t.sectionCount).toBe(6);
    expect(t.buildCount).toBe(4);
    expect(t.turnCount).toBe(2);
    expect(t.peakCount).toBe(1);
    expect(t.releaseCount).toBe(2);
    expect(t.firstPeakIndex).toBe(7);
    expect(t.firstPeakPosition).toBe(0.88);
    expect(t.targetPosition).toBe(0.75);
    expect(t.placementDelta).toBe(0.13);
    expect(t.buildToPeakSections).toBe(7);
    expect(t.buildToPeakShare).toBe(0.875);
    expect(t.buildToPeakWords).toBe(700);
    expect(t.peakToReleaseSections).toBe(1);
    expect(t.releaseTailSections).toBe(1);
    expect(t.sectionsAfterPeak).toBe(1);
    expect(t.peakPressure).toBe("breaking");
    expect(t.peakChoiceState).toBe("forced");
    expect(t.peakCostState).toBe("paid");
    expect(t.peakWeight).toBe(3);
    expect(t.finalPressure).toBe("released");
    expect(t.finalBeatRole).toBe("quiet-aftermath");
  });

  it("harbour: choice, reversal, and cost around the peak", () => {
    const t = climaxTrackFor(fixture(), "harbour") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.choiceCount).toBe(1);
    expect(t.choicesBeforePeak).toBe(0);
    expect(t.choicesAtPeak).toBe(1);
    expect(t.choicesAfterPeak).toBe(0);
    expect(t.choiceToPeakSections).toBe(0);
    expect(t.choicesMadeCount).toBe(1);
    expect(t.firstChoiceMadeIndex).toBe(7);
    expect(t.reversalsAtPeak).toBe(1);
    expect(t.falsePeakCount).toBe(0);
    expect(t.costPaidCount).toBe(1);
    expect(t.firstCostPaidIndex).toBe(7);
    expect(t.costPaidAtOrBeforePeak).toBe(true);
    expect(t.buildBeforePeakCount).toBe(4);
    expect(t.buildAfterPeakCount).toBe(0);
    expect(t.beatsBeforePeak).toBe(4);
    expect(t.beatsAfterPeak).toBe(2);
    expect(t.pressureTransitions.map((x) => `${x.from}>${x.to}`))
      .toEqual(["rising>held", "held>rising", "rising>breaking",
        "breaking>released"]);
  });

  it("harbour: unresolved threads at and past the peak", () => {
    const t = climaxTrackFor(fixture(), "harbour") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.unresolvedAtPeakThreadIds).toEqual(["ferry", "unsent"]);
    expect(t.threadsCarriedPastPeakIds).toEqual(["ferry"]);
    expect(t.declaredThreadsAbsentAtPeakIds).toEqual(["licence"]);
    expect(t.undeclaredThreadsAtPeakIds).toEqual(["unsent"]);
    const ferry = t.threads.find((x) => x.threadId === "ferry");
    expect(ferry).toMatchObject({ firstOpenIndex: 0,
      lastOpenIndex: 8, beatCount: 3, openAtPeak: true,
      openAfterPeak: true, declaredUnresolved: true });
    expect(t.threadCount).toBe(3); // ferry, letter, unsent
    expect(t.costBearersOutsideRoomIds).toEqual(["harbourmaster"]);
    const mara = t.participants.find(
      (p) => p.participantId === "mara");
    expect(mara).toMatchObject({ presentAtPeak: true,
      declaredParticipant: true, isCostBearer: true, beatCount: 2 });
    expect(t.notes.map((n) => n.code)).toContain(
      "threads-carried-past-peak");
    expect(t.notes.map((n) => n.code)).toContain(
      "declared-threads-absent-at-peak");
    expect(t.notes.map((n) => n.code)).toContain(
      "cost-bearer-outside-room");
  });

  it("harbour: weight movement, segments, gaps, runs", () => {
    const t = climaxTrackFor(fixture(), "harbour") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.heaviestBeatIndex).toBe(6); // confrontation s7, first w3
    expect(t.heaviestBeatIsPeak).toBe(false);
    expect(t.meanWeightBeforePeak).toBe(2); // 1,2,2,3
    expect(t.meanWeightAfterPeak).toBe(1);
    expect(t.weightDirection).toBe("mixed");
    expect(t.segments.map((s) => s.beatCount)).toEqual([2, 1, 6]);
    expect(t.segments[2]?.peakCount).toBe(1);
    expect(t.longestGap).toBe(1);
    expect(t.returns).toEqual([]); // gaps of 1 < default 2
    expect(t.runs).toEqual([
      { startIndex: 0, endIndex: 0, length: 1 },
      { startIndex: 2, endIndex: 2, length: 1 },
      { startIndex: 4, endIndex: 4, length: 1 },
      { startIndex: 6, endIndex: 8, length: 3 },
    ]);
    expect(t.coverage).toBe(0.6667);
  });

  it("bell: deferred false peak, turned but unpeaked", () => {
    const t = climaxTrackFor(fixture(), "bell") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.state).toBe("turned-unpeaked");
    expect(t.shape).toBe("unpeaked");
    expect(t.build).toBe("unpeaked");
    expect(t.release).toBe("unpeaked");
    expect(t.statusMismatch).toBe(false); // deferred agrees
    expect(t.falsePeakCount).toBe(1);
    expect(t.firstFalsePeakIndex).toBe(3);
    expect(t.costDeferredCount).toBe(1);
    expect(t.firstPeakIndex).toBeNull();
    expect(t.placementDelta).toBeNull();
    // Deferred: no turned-without-peak note.
    expect(t.notes.map((n) => n.code)).not.toContain(
      "turned-without-peak");
  });

  it("sudden: sudden build, held pressure, long-tail release", () => {
    const t = climaxTrackFor(fixture(), "sudden") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.state).toBe("peaked-with-release");
    expect(t.build).toBe("sudden");
    expect(t.shape).toBe("mid-peak");
    expect(t.release).toBe("long-tail");
    expect(t.buildToPeakSections).toBeNull();
    expect(t.peakPressure).toBe("held");
    expect(t.costAvoidedCount).toBe(1);
    expect(t.costPaidAtOrBeforePeak).toBeNull();
    expect(t.notes.map((n) => n.code)).toContain("peak-without-build");
  });

  it("quiet: early compact peak, refused choice", () => {
    const t = climaxTrackFor(fixture(), "quiet") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.shape).toBe("early-peak");
    expect(t.build).toBe("compact");
    expect(t.buildToPeakSections).toBe(1);
    expect(t.buildToPeakWords).toBe(100);
    expect(t.release).toBe("abrupt");
    expect(t.peakChoiceState).toBe("refused");
    expect(t.heaviestBeatIsPeak).toBe(true);
    expect(t.weightDirection).toBe("mixed"); // 1,3,1
  });

  it("second/debt/storm/old states and notes", () => {
    const a = fixture();
    const second = climaxTrackFor(a, "second") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(second.state).toBe("unplaced");
    expect(second.shape).toBe("unplaced");
    expect(second.notes).toEqual([]); // planned: no unplaced note
    const debt = climaxTrackFor(a, "debt") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(debt.state).toBe("release-without-peak");
    expect(debt.costPaidCount).toBe(1);
    expect(debt.notes.map((n) => n.code))
      .toContain("release-without-peak");
    const storm = climaxTrackFor(a, "storm") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(storm.state).toBe("building");
    expect(storm.sectionsAfterLastBeat).toBe(7);
    expect(storm.notes.map((n) => n.code))
      .toContain("dormant-climax");
    const old = climaxTrackFor(a, "old") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(old.state).toBe("peaked-with-release");
    expect(old.release).toBe("abrupt");
    expect(old.notes.map((n) => n.code))
      .toContain("discarded-but-peaked");
  });

  it("status mismatch: peaked-but-unpeaked and deferred-but-peaked", () => {
    const defs = [
      definition({ id: "a", name: "A", status: "peaked" }),
      definition({ id: "b", name: "B", status: "deferred" }),
      definition({ id: "c", name: "C", status: "planned" }),
    ];
    const a = analyzeClimaxes(defs, [
      beat("a", "s1", { role: "escalation" }),
      beat("b", "s2", { role: "peak" }),
      beat("c", "s3", { role: "peak" }),
    ], sections9());
    expect(a.tracks.map((t) => t.statusMismatch))
      .toEqual([true, true, true]);
    expect(a.notes.filter((n) => n.code === "status-mismatch"))
      .toHaveLength(3);
    const held = climaxTrackFor(a, "b") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(held.release).toBe("held");
    // Deferred exempts the held note; planned c does not get one
    // either way it is described via status-mismatch.
    expect(held.notes.map((n) => n.code)).not.toContain(
      "peak-held-unreleased");
  });

  it("multiple peaks, false peak after, build/release out of order", () => {
    const a = analyzeClimaxes(
      [definition({ id: "x", name: "X", status: "peaked",
        choicePoint: "Stay or go.", cost: "The boat." })],
      [
        beat("x", "s1", { role: "release" }),
        beat("x", "s3", { role: "peak" }),
        beat("x", "s5", { role: "peak" }),
        beat("x", "s6", { role: "false-peak" }),
        beat("x", "s7", { role: "escalation" }),
      ], sections9());
    const t = a.tracks[0] as NonNullable<typeof a.tracks[0]>;
    expect(t.peakCount).toBe(2);
    expect(t.firstPeakIndex).toBe(2);
    expect(t.lastPeakIndex).toBe(4);
    expect(t.falsePeaksAfterPeak).toBe(1);
    expect(t.buildAfterPeakCount).toBe(1);
    expect(t.releaseBeforePeakCount).toBe(1);
    // Release only before the peak does not release it.
    expect(t.release).toBe("held");
    const codes = t.notes.map((n) => n.code);
    expect(codes).toContain("multiple-peaks");
    expect(codes).toContain("false-peak-after-peak");
    expect(codes).toContain("build-after-peak");
    expect(codes).toContain("release-before-peak");
    expect(codes).toContain("choice-declared-unplaced");
    expect(codes).toContain("cost-declared-unpaid");
  });

  it("returns respect the absence threshold option", () => {
    const defs = [definition({ id: "x", name: "X" })];
    const beats = [beat("x", "s1", { role: "escalation" }),
      beat("x", "s6", { role: "peak" })];
    const a = analyzeClimaxes(defs, beats, sections9());
    expect(a.tracks[0]?.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 4 }]);
    expect(a.tracks[0]?.longestGap).toBe(4);
    const b = analyzeClimaxes(defs, beats, sections9(),
      { returnAbsentSections: 5 });
    expect(b.tracks[0]?.returns).toEqual([]);
    expect(DEFAULT_CLIMAX_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_CLIMAX_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_CLIMAX_PEAK_CLUSTER_SECTIONS).toBe(1);
  });

  it("word spans need every section counted", () => {
    const sections = sections9();
    (sections[4] as ClimaxSectionRef).wordCount = null;
    const a = analyzeClimaxes(fixtureDefinitions(),
      fixtureBeats(), sections);
    const t = climaxTrackFor(a, "harbour") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.buildToPeakSections).toBe(7);
    expect(t.buildToPeakWords).toBeNull();
  });

  it("peak drifted far from declared target is noted", () => {
    const a = analyzeClimaxes(
      [definition({ id: "x", name: "X", status: "peaked",
        targetPosition: 0.9 })],
      [beat("x", "s1", { role: "escalation" }),
        beat("x", "s2", { role: "peak" }),
        beat("x", "s3", { role: "release" })],
      sections9());
    const t = a.tracks[0] as NonNullable<typeof a.tracks[0]>;
    expect(t.firstPeakPosition).toBe(0.13);
    expect(t.placementDelta).toBe(-0.77);
    expect(t.notes.map((n) => n.code))
      .toContain("peak-drifted-from-target");
  });
});

describe("portfolio", () => {
  it("counts, mixes, and id lists", () => {
    const a = fixture();
    expect(a.climaxCount).toBe(8);
    expect(a.activeClimaxCount).toBe(7);
    expect(a.archivedClimaxCount).toBe(1);
    expect(a.beatCount).toBe(23);
    expect(a.danglingBeatCount).toBe(0);
    expect(a.taggedSectionCount).toBe(9);
    expect(a.coverage).toBe(1);
    expect(a.peakedClimaxIds)
      .toEqual(["harbour", "sudden", "quiet", "old"]);
    expect(a.turnedUnpeakedClimaxIds).toEqual(["bell"]);
    expect(a.buildingClimaxIds).toEqual(["storm"]);
    expect(a.unpeakedClimaxIds).toEqual(["bell", "debt", "storm"]);
    expect(a.deferredClimaxIds).toEqual(["bell"]);
    expect(a.suddenClimaxIds).toEqual(["sudden", "old"]);
    expect(a.slowBuildClimaxIds).toEqual(["harbour"]);
    expect(a.terminalClimaxIds).toEqual([]);
    expect(a.heldClimaxIds).toEqual([]);
    expect(a.choiceAtPeakClimaxIds).toEqual(["harbour"]);
    expect(a.reversalAtPeakClimaxIds).toEqual(["harbour"]);
    expect(a.unresolvedAtPeakClimaxIds).toEqual(["harbour"]);
    expect(a.finalSectionClimaxIds).toEqual(["harbour", "sudden"]);
    expect(a.firstPeakIndex).toBe(1);
    expect(a.lastPeakIndex).toBe(7);
    expect(a.kindMix[0]).toMatchObject(
      { id: "turning-point", count: 2 });
    expect(a.roleMix.find((m) => m.id === "peak")?.count).toBe(4);
    expect(a.pressureMix.find((m) => m.id === "rising")?.count)
      .toBe(7);
    expect(a.stateMix.find((m) => m.id === "peaked-with-release")
      ?.count).toBe(4);
    expect(a.segmentTotals.map((s) => s.peakCount))
      .toEqual([2, 1, 1]);
  });

  it("peak spacing: gaps, clusters, peak-free runs", () => {
    const a = fixture();
    // First peaks: quiet s2, old s3, sudden s5, harbour s8.
    expect(a.peakSpacing.peakedCount).toBe(4);
    expect(a.peakSpacing.peakIndices).toEqual([1, 2, 4, 7]);
    expect(a.peakSpacing.gaps).toEqual([1, 2, 3]);
    expect(a.peakSpacing.minGap).toBe(1);
    expect(a.peakSpacing.medianGap).toBe(2);
    expect(a.peakSpacing.maxGap).toBe(3);
    expect(a.peakSpacing.meanGap).toBe(2);
    expect(a.peakSpacing.clusteredPairs).toEqual([
      { climaxAId: "quiet", climaxBId: "old", gap: 1 }]);
    expect(a.peakSpacing.longestPeakFreeRun).toBe(2);
    expect(a.peakSpacing.sectionsBeforeFirstPeak).toBe(1);
    expect(a.peakSpacing.sectionsAfterLastPeak).toBe(1);
    const wide = analyzeClimaxes(fixtureDefinitions(),
      fixtureBeats(), sections9(), { peakClusterSections: 3 });
    expect(wide.peakSpacing.clusteredPairs).toHaveLength(4);
  });

  it("span stats over build-to-peak spans", () => {
    const a = fixture();
    // harbour 7, quiet 1; sudden/old have no build span.
    expect(a.spanStats.spannedCount).toBe(2);
    expect(a.spanStats.spans).toEqual([1, 7]);
    expect(a.spanStats.medianSpan).toBe(4);
    expect(a.spanStats.meanSpan).toBe(4);
    expect(a.spanStats.minSpan).toBe(1);
    expect(a.spanStats.maxSpan).toBe(7);
  });

  it("section profiles and co-occurrence", () => {
    const a = fixture();
    const s8 = a.sectionProfiles[7] as
      NonNullable<typeof a.sectionProfiles[7]>;
    expect(s8.sectionId).toBe("s8");
    expect(s8.peakClimaxIds).toEqual(["harbour"]);
    expect(s8.releaseClimaxIds).toEqual(["debt"]);
    const pair = a.cooccurrence.find((c) =>
      c.climaxAId === "harbour" && c.climaxBId === "debt");
    expect(pair?.sharedSectionIds).toEqual(["s8"]);
    expect(pair?.peakSharedSectionIds).toEqual([]);
    expect(pair?.buildPeakSharedSectionIds).toEqual([]);
    const harbourQuiet = a.cooccurrence.find((c) =>
      c.climaxAId === "harbour" && c.climaxBId === "quiet");
    expect(harbourQuiet?.sharedSectionIds).toEqual(["s1", "s3"]);
    // quiet peaks nowhere harbour builds... s3: harbour
    // complication, quiet aftermath — no build/peak hand-off.
    expect(harbourQuiet?.buildPeakSharedSectionIds).toEqual([]);
    for (const c of a.cooccurrence) {
      expect(c.jaccard).toBeGreaterThan(0);
      expect(c.jaccard).toBeLessThanOrEqual(1);
    }
  });

  it("concentration: entropy, effective count, top", () => {
    const a = fixture();
    expect(a.concentration.topClimaxId).toBe("harbour");
    expect(a.concentration.topShare).toBe(0.3913); // 9/23
    expect(a.concentration.beatenClimaxCount).toBe(7);
    expect(a.concentration.effectiveClimaxCount)
      .toBeGreaterThan(1);
    expect(a.concentration.effectiveClimaxCount)
      .toBeLessThanOrEqual(7);
    expect(climaxConcentration([])).toEqual({
      entropy: 0, effectiveClimaxCount: 0, topClimaxId: null,
      topShare: 0, beatenClimaxCount: 0,
    });
  });

  it("dangling and duplicate beats are reported, not counted", () => {
    const a = analyzeClimaxes(fixtureDefinitions(), [
      ...fixtureBeats(),
      beat("ghost", "s1", { role: "peak" }),
      beat("harbour", "nowhere", { role: "peak" }),
      beat("harbour", "s8", { role: "peak", weight: 1 }), // dup key
    ], sections9());
    expect(a.danglingBeatCount).toBe(2);
    expect(a.beatCount).toBe(23);
    expect(a.notes.filter((n) => n.code === "dangling-beat"))
      .toHaveLength(2);
    const t = climaxTrackFor(a, "harbour") as
      NonNullable<ReturnType<typeof climaxTrackFor>>;
    expect(t.peakWeight).toBe(3); // first of the duplicate key wins
  });

  it("duplicate names and peak pile-ups are noted", () => {
    const defs = ["a", "b", "c"].map((id) =>
      definition({ id, name: "Same peak", status: "peaked" }));
    const a = analyzeClimaxes(defs,
      defs.map((d) => beat(d.id, "s5", { role: "peak" })),
      sections9());
    expect(a.notes.map((n) => n.code)).toContain("duplicate-name");
    expect(a.notes.map((n) => n.code)).toContain("peaks-cluster");
    expect(a.peakSpacing.gaps).toEqual([0, 0]);
    expect(a.peakSpacing.clusteredPairs).toHaveLength(3);
  });

  it("empty input analyzes cleanly", () => {
    const a = analyzeClimaxes([], [], []);
    expect(a.climaxCount).toBe(0);
    expect(a.coverage).toBe(0);
    expect(a.firstPeakIndex).toBeNull();
    expect(a.peakSpacing.longestPeakFreeRun).toBe(0);
    expect(a.peakSpacing.medianGap).toBeNull();
    expect(a.spanStats.medianSpan).toBeNull();
    expect(a.notes).toEqual([]);
    expect(climaxTrackFor(a, "nope")).toBeNull();
  });
});

describe("groups, report, comparison", () => {
  it("group profiles by kind/status/stakes/scope/chapter/kind", () => {
    const defs = fixtureDefinitions();
    const beats = fixtureBeats();
    const sections = sections9();
    const byKind = climaxGroupProfiles(defs, beats, sections, "kind");
    const main = byKind.find((g) => g.key === "main-climax");
    expect(main).toMatchObject({ climaxCount: 1, beatCount: 9,
      peakCount: 1, peakedCount: 1, meanBuildToPeakSpan: 7 });
    const byStatus = climaxGroupProfiles(
      defs, beats, sections, "status");
    expect(byStatus.find((g) => g.key === "deferred"))
      .toMatchObject({ climaxCount: 1, deferredCount: 1,
        peakedCount: 0 });
    const byStakes = climaxGroupProfiles(
      defs, beats, sections, "stakesKind");
    expect(byStakes.find((g) => g.key === "relationship")
      ?.climaxCount).toBe(1);
    const byScope = climaxGroupProfiles(defs, beats, sections, "scope");
    expect(byScope.find((g) => g.key === "character")
      ?.climaxCount).toBe(2);
    const byChapter = climaxGroupProfiles(
      defs, beats, sections, "chapter");
    expect(byChapter.map((g) => g.key).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter.find((g) => g.key === "ch3")?.peakCount).toBe(1);
    const bySectionKind = climaxGroupProfiles(
      defs, beats, sections, "sectionKind");
    expect(bySectionKind.find((g) => g.key === "verse"))
      .toMatchObject({ sectionCount: 1, releaseCount: 3 });
  });

  it("report headline mirrors the analysis", () => {
    const report = buildClimaxDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline).toMatchObject({
      climaxCount: 8, activeClimaxCount: 7, sectionCount: 9,
      beatCount: 23, peakedCount: 4, unpeakedCount: 3,
      deferredCount: 1, suddenCount: 2, slowBuildCount: 1,
      terminalCount: 0, heldCount: 0, unresolvedAtPeakCount: 1,
      medianBuildToPeakSpan: 4, medianPeakGap: 2,
      longestPeakFreeRun: 2, sectionsAfterLastPeak: 1,
      topClimaxId: "harbour",
    });
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byStatus.length).toBeGreaterThan(0);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toBe(report.analysis.notes);
  });

  it("comparison tracks deltas, additions, removals", () => {
    const before = fixture();
    const defsAfter = fixtureDefinitions()
      .filter((d) => d.id !== "old")
      .concat(definition({ id: "finale", name: "Finale",
        kind: "main-climax", status: "peaked" }));
    const beatsAfter = fixtureBeats()
      .filter((b) => b.climaxId !== "old")
      .concat([
        beat("bell", "s9", { role: "peak" }),
        beat("bell", "s9", { role: "release" }),
        beat("finale", "s9", { role: "peak" }),
      ]);
    const after = analyzeClimaxes(defsAfter, beatsAfter, sections9());
    const cmp = compareClimaxAnalyses(before, after);
    expect(cmp.addedClimaxIds).toEqual(["finale"]);
    expect(cmp.removedClimaxIds).toEqual(["old"]);
    const bell = cmp.deltas.find((d) => d.climaxId === "bell");
    expect(bell).toMatchObject({
      beatCountBefore: 3, beatCountAfter: 5, beatCountDelta: 2,
      stateBefore: "turned-unpeaked",
      stateAfter: "peaked-with-release", stateChanged: true,
      shapeBefore: "unpeaked", shapeAfter: "terminal-peak",
      firstPeakBefore: null, firstPeakAfter: 8,
    });
    expect(cmp.deltas[0]?.climaxId).toBe("bell"); // largest change
    expect(cmp.peakedCountBefore).toBe(4);
    expect(cmp.peakedCountAfter).toBe(5);
    expect(cmp.unpeakedCountBefore).toBe(3);
    expect(cmp.unpeakedCountAfter).toBe(2);
  });
});
