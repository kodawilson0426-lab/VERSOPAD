// Quest depth (descriptive). Pure model only: writer-declared
// undertakings (stated and true objective, seekers / givers /
// companions / guides / opponents / beneficiaries, declared
// stages / obstacles / helpers / rewards, who knows / does not /
// is misled about / conceals the true objective, intended
// outcome and attainment target), writer-tagged beats (call,
// refusal, commitment, departure, guide/helper, threshold,
// trial, obstacle, setback, discovery, false lead, objective
// changed, ordeal, partial/full attainment, failure,
// abandonment, return, reward, cost, transformation, echo),
// visibility / audience per beat, state/shape/journey/
// visibility/aftermath/spacing derivations, declared-versus-
// placed apparatus, knowledge tracks, co-occurrence,
// concentration. Nothing inferred from manuscript text; no
// score, no completion verdict.
import { describe, expect, it } from "vitest";
import {
  QUEST_AFTERMATHS, QUEST_AFTERMATH_DEFS,
  QUEST_AFTERMATH_ROLES, QUEST_ATTAINMENT_ROLES,
  QUEST_ATTAINMENT_SHAPES, QUEST_ATTAINMENT_SHAPE_DEFS,
  QUEST_AUDIENCES, QUEST_AUDIENCE_DEFS, QUEST_BEAT_ROLES,
  QUEST_BEAT_ROLE_DEFS, QUEST_CALL_ROLES, QUEST_DECLARED_FIELDS,
  QUEST_DERIVED_STATES, QUEST_DERIVED_STATE_DEFS,
  QUEST_FAILURE_ROLES, QUEST_ABANDONMENT_ROLES,
  QUEST_FULL_ATTAINMENT_ROLES, QUEST_INTENDED_OUTCOMES,
  QUEST_INTENDED_OUTCOME_DEFS, QUEST_JOURNEYS, QUEST_JOURNEY_DEFS,
  QUEST_JOURNEY_ROLES, QUEST_KINDS, QUEST_KIND_DEFS,
  QUEST_OBJECTIVE_KINDS, QUEST_OBJECTIVE_KIND_DEFS,
  QUEST_ORDEAL_ROLES, QUEST_OUTCOME_ROLES,
  QUEST_PARTIAL_ATTAINMENT_ROLES, QUEST_PRESENT_LINK_ROLES,
  QUEST_SCOPES, QUEST_SCOPE_DEFS, QUEST_SEGMENTS, QUEST_STATUSES,
  QUEST_STATUS_DEFS, QUEST_VISIBILITIES, QUEST_VISIBILITY_CLASSES,
  QUEST_VISIBILITY_CLASS_DEFS, QUEST_VISIBILITY_DEFS,
  QUEST_WEIGHTS, QUEST_WEIGHT_DEFS,
  DEFAULT_QUEST_ATTAINMENT_CLUSTER_SECTIONS,
  DEFAULT_QUEST_DORMANT_SECTIONS,
  DEFAULT_QUEST_RETURN_ABSENT_SECTIONS,
  MAX_QUESTS, MAX_QUEST_LINKS,
  analyzeQuests, buildQuestDepthReport, clampQuestWeight,
  classifyQuestAftermath, classifyQuestAttainmentShape,
  classifyQuestJourney, classifyQuestVisibility,
  compareQuestAnalyses, deriveQuestState, pruneQuestBeats,
  questAftermathById, questAttainmentShapeById, questAudienceById,
  questBeatFor, questBeatKey, questBeatRoleById,
  questBeatsForQuest, questBeatsForSection, questConcentration,
  questDeclaredFields, questDefinitionById, questDerivedStateById,
  questGroupProfiles, questIntendedOutcomeById, questJourneyById,
  questKindById, questNameKey, questObjectiveKindById,
  questScopeById, questSectionsFromSections, questSegmentOf,
  questStatusById, questTrackFor, questVisibilityById,
  questVisibilityClassById, removeQuestBeat, removeQuestDefinition,
  sanitizeQuestBeat, sanitizeQuestBeats, sanitizeQuestDefinition,
  sanitizeQuestDefinitions, sanitizeQuestSection,
  sanitizeQuestSections, searchQuestDefinitions, setQuestStatus,
  upsertQuestBeat, upsertQuestDefinition,
  type QuestBeat, type QuestDefinition, type QuestSectionRef,
} from "../src/story/questDepth";

const definition = (
  partial: Partial<QuestDefinition> & { id: string; name: string },
): QuestDefinition =>
  sanitizeQuestDefinition(partial) as QuestDefinition;

const sections9 = (): QuestSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  questId: string, sectionId: string,
  partial: Partial<QuestBeat> = {},
): QuestBeat =>
  sanitizeQuestBeat({ questId, sectionId, ...partial }) as QuestBeat;

// ledger: long journey, declared apparatus partly unplaced /
// unresolved, harbourmaster obstacle remaining, ferryman helper
// unused, route reward unclaimed, mara misled then learns, tom
// learns early, clerk conceals without knowing, ghost guide
// absent. bell: deliberately unresolved, obstacle remaining.
// kettle: immediate cast-only attainment, long echo tail.
// letter: shown to the reader only, stage completed.
// quiet: compact early attainment. second: planned, no beats.
// old: discarded/archived, attained at s3 with return.
// debt: false lead, partial attainments, objective changed
// after the first partial, unabsorbed. storm: underway early,
// then dormant. rumour: called only. errand: failed, helper
// never used.
const fixtureDefinitions = (): QuestDefinition[] => [
  definition({
    id: "ledger", name: "Fetch the harbour ledger",
    kind: "retrieval", status: "attained",
    scope: "character", scopeLabel: "Mara",
    objectiveKind: "object",
    statedObjective: "Bring back the harbour ledger.",
    trueObjective: "Prove the harbourmaster signed the order.",
    originLabel: "the ferry house",
    destinationLabel: "the harbour archive",
    deadlineLabel: "before the tide turns",
    stakes: "Mara's licence, and the ferry route with it.",
    cost: "The crossing she swore never to make again.",
    reward: "Her licence restored.",
    intendedOutcome: "attained-at-cost",
    intendedAudience: "reader-and-cast",
    targetAttainmentPosition: 0.75,
    seekerIds: ["mara"],
    giverIds: ["council"],
    companionIds: ["tom"],
    guideIds: ["ferryman", "ghost-guide"],
    opponentIds: ["harbourmaster"],
    beneficiaryIds: ["ferryfolk"],
    declaredStageIds: [
      "depart-harbour", "cross-marsh", "enter-archive", "return-home"],
    declaredObstacleIds: ["tide", "locked-gate", "harbourmaster"],
    declaredHelperIds: ["brass-key", "ferryman"],
    declaredRewardIds: ["licence", "route"],
    knowerIds: ["harbourmaster"],
    unawareIds: ["mara", "tom"],
    misledIds: ["mara"],
    concealerIds: ["harbourmaster", "clerk"],
    linkedPresentBeatIds: ["present-signing"],
    linkedClimaxIds: ["harbour"],
    linkedMysteryIds: ["crossing"],
  }),
  definition({
    id: "bell", name: "Reach the silenced bell",
    kind: "pilgrimage", status: "deliberately-unresolved",
    scope: "family", scopeLabel: "The chapel family",
    intendedOutcome: "left-open", intendedAudience: "nobody",
    declaredObstacleIds: ["silence"],
  }),
  definition({
    id: "kettle", name: "Return the kettle money",
    kind: "delivery", status: "attained",
    scope: "character", scopeLabel: "Tom",
  }),
  definition({
    id: "letter", name: "Find who sealed the letter",
    kind: "search", status: "underway",
    scope: "character", scopeLabel: "Mara",
    intendedAudience: "reader",
    declaredStageIds: ["find-seal"],
  }),
  definition({
    id: "quiet", name: "Walk Mara home",
    kind: "journey-home", status: "attained",
    scope: "party", scopeLabel: "Mara and Tom",
  }),
  definition({
    id: "second", name: "What the first harbour hid",
    kind: "search", status: "planned", scope: "world",
    targetAttainmentPosition: 0.5,
  }),
  definition({
    id: "old", name: "Prove the first debt",
    kind: "proof", status: "discarded", scope: "document",
    archived: true,
  }),
  definition({
    id: "debt", name: "Find the cure for the boat debt",
    kind: "cure", status: "transformed",
    scope: "storyline", scopeLabel: "The boat",
    declaredObstacleIds: ["price", "distance"],
  }),
  definition({
    id: "storm", name: "Reach the pier",
    kind: "search", status: "underway", scope: "world",
    declaredStageIds: ["reach-pier"],
  }),
  definition({
    id: "rumour", name: "Ask what the ferryman saw",
    kind: "knowledge", status: "called", scope: "storyline",
  }),
  definition({
    id: "errand", name: "Deliver the winter cart",
    kind: "delivery", status: "failed", scope: "storyline",
    declaredHelperIds: ["cart"],
  }),
];

const fixtureBeats = (): QuestBeat[] => [
  beat("ledger", "s1", { role: "call", weight: 1,
    visibility: "hinted", audience: "reader-and-cast",
    presentIds: ["mara", "tom"], misledIds: ["mara"] }),
  beat("ledger", "s1", { role: "departure", weight: 1,
    visibility: "shown", audience: "reader",
    stageIds: ["depart-harbour"],
    completedStageIds: ["depart-harbour"], presentIds: ["mara"] }),
  beat("ledger", "s2", { role: "guide-met", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    helperIds: ["ferryman"], presentIds: ["mara", "ferryman"] }),
  beat("ledger", "s2", { role: "obstacle-met", weight: 1,
    visibility: "misread", audience: "reader-and-cast",
    obstacleIds: ["tide"] }),
  beat("ledger", "s3", { role: "trial", weight: 2,
    visibility: "hinted", audience: "cast",
    stageIds: ["cross-marsh"], obstacleIds: ["tide"],
    overcomeObstacleIds: ["tide"], presentIds: ["tom"] }),
  beat("ledger", "s3", { role: "discovery", weight: 2,
    visibility: "hinted", audience: "cast", learnerIds: ["tom"] }),
  beat("ledger", "s4", { role: "threshold-crossed", weight: 2,
    visibility: "withheld", audience: "nobody",
    presentIds: ["mara"], stillUnawareIds: ["mara"] }),
  beat("ledger", "s5", { role: "setback", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    obstacleIds: ["locked-gate"] }),
  beat("ledger", "s5", { role: "helper-gained", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    helperIds: ["brass-key"] }),
  beat("ledger", "s6", { role: "trial", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    stageIds: ["enter-archive"], obstacleIds: ["locked-gate"],
    overcomeObstacleIds: ["locked-gate"],
    usedHelperIds: ["brass-key"] }),
  beat("ledger", "s7", { role: "ordeal", weight: 3,
    visibility: "shown", audience: "reader-and-cast",
    obstacleIds: ["harbourmaster"], presentIds: ["mara", "tom"] }),
  beat("ledger", "s8", { role: "attainment", weight: 3,
    visibility: "shown", audience: "reader-and-cast",
    rewardIds: ["licence"], claimedRewardIds: ["licence"],
    presentIds: ["mara", "tom"], learnerIds: ["mara"],
    presentBeatIds: ["present-signing"] }),
  beat("ledger", "s9", { role: "return", weight: 2,
    visibility: "ambiguous", audience: "reader-and-cast",
    stageIds: ["return-home"], completedStageIds: ["return-home"],
    presentBeatIds: ["present-staying"] }),
  beat("ledger", "s9", { role: "echo", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("bell", "s2", { role: "call", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("bell", "s4", { role: "obstacle-met", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    obstacleIds: ["silence"] }),
  beat("bell", "s6", { role: "trial", weight: 1,
    visibility: "withheld", audience: "nobody" }),
  beat("kettle", "s5", { role: "attainment", weight: 2,
    visibility: "shown", audience: "cast",
    rewardIds: ["kettle-money"], claimedRewardIds: ["kettle-money"],
    learnerIds: ["tom"] }),
  beat("kettle", "s9", { role: "echo", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("letter", "s1", { role: "call", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("letter", "s2", { role: "discovery", weight: 2,
    visibility: "shown", audience: "reader",
    stageIds: ["find-seal"] }),
  beat("letter", "s3", { role: "trial", weight: 2,
    visibility: "shown", audience: "reader",
    stageIds: ["find-seal"], completedStageIds: ["find-seal"] }),
  beat("quiet", "s1", { role: "call", weight: 1,
    visibility: "hinted", audience: "reader-and-cast" }),
  beat("quiet", "s2", { role: "attainment", weight: 3,
    visibility: "shown", audience: "reader-and-cast",
    learnerIds: ["mara", "tom"] }),
  beat("quiet", "s3", { role: "return", weight: 1,
    visibility: "ambiguous", audience: "reader-and-cast" }),
  beat("old", "s3", { role: "attainment", weight: 2,
    visibility: "shown", audience: "reader-and-cast" }),
  beat("old", "s3", { role: "return", weight: 1,
    visibility: "ambiguous", audience: "reader-and-cast" }),
  beat("debt", "s5", { role: "false-lead", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    obstacleIds: ["price"] }),
  beat("debt", "s6", { role: "partial-attainment", weight: 3,
    visibility: "shown", audience: "cast",
    obstacleIds: ["price"], overcomeObstacleIds: ["price"],
    learnerIds: ["mara"] }),
  beat("debt", "s7", { role: "objective-changed", weight: 2,
    visibility: "shown", audience: "reader-and-cast" }),
  beat("debt", "s8", { role: "partial-attainment", weight: 2,
    visibility: "shown", audience: "reader-and-cast" }),
  beat("storm", "s1", { role: "call", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("storm", "s2", { role: "trial", weight: 1,
    visibility: "hinted", audience: "reader",
    stageIds: ["reach-pier"] }),
  beat("rumour", "s3", { role: "call", weight: 1,
    visibility: "hinted", audience: "reader-and-cast" }),
  beat("errand", "s4", { role: "trial", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    helperIds: ["cart"] }),
  beat("errand", "s6", { role: "failure", weight: 2,
    visibility: "misread", audience: "reader-and-cast" }),
];

const fixture = () =>
  analyzeQuests(fixtureDefinitions(), fixtureBeats(), sections9());

describe("vocabularies", () => {
  it("every vocab id has exactly one def, in order", () => {
    const pairs = [
      [QUEST_KINDS, QUEST_KIND_DEFS],
      [QUEST_STATUSES, QUEST_STATUS_DEFS],
      [QUEST_SCOPES, QUEST_SCOPE_DEFS],
      [QUEST_OBJECTIVE_KINDS, QUEST_OBJECTIVE_KIND_DEFS],
      [QUEST_INTENDED_OUTCOMES, QUEST_INTENDED_OUTCOME_DEFS],
      [QUEST_BEAT_ROLES, QUEST_BEAT_ROLE_DEFS],
      [QUEST_VISIBILITIES, QUEST_VISIBILITY_DEFS],
      [QUEST_AUDIENCES, QUEST_AUDIENCE_DEFS],
      [QUEST_DERIVED_STATES, QUEST_DERIVED_STATE_DEFS],
      [QUEST_ATTAINMENT_SHAPES, QUEST_ATTAINMENT_SHAPE_DEFS],
      [QUEST_JOURNEYS, QUEST_JOURNEY_DEFS],
      [QUEST_VISIBILITY_CLASSES, QUEST_VISIBILITY_CLASS_DEFS],
      [QUEST_AFTERMATHS, QUEST_AFTERMATH_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id)).toEqual([...ids]);
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(QUEST_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...QUEST_WEIGHTS]);
  });

  it("role groups partition the specified roles", () => {
    const grouped = [
      ...QUEST_CALL_ROLES, ...QUEST_JOURNEY_ROLES,
      ...QUEST_ORDEAL_ROLES, ...QUEST_OUTCOME_ROLES,
      ...QUEST_AFTERMATH_ROLES,
    ];
    expect([...grouped].sort()).toEqual(
      QUEST_BEAT_ROLES.filter((r) => r !== "unspecified").sort());
    expect([...QUEST_PARTIAL_ATTAINMENT_ROLES,
      ...QUEST_FULL_ATTAINMENT_ROLES].sort())
      .toEqual([...QUEST_ATTAINMENT_ROLES].sort());
    expect([...QUEST_ATTAINMENT_ROLES, ...QUEST_FAILURE_ROLES,
      ...QUEST_ABANDONMENT_ROLES].sort())
      .toEqual([...QUEST_OUTCOME_ROLES].sort());
    for (const role of QUEST_PRESENT_LINK_ROLES) {
      expect(QUEST_AFTERMATH_ROLES).toContain(role);
    }
  });

  it("by-id lookups resolve and miss cleanly", () => {
    expect(questKindById("pilgrimage")?.name).toBe("Pilgrimage");
    expect(questStatusById("deliberately-unresolved")?.name)
      .toBe("Deliberately unresolved");
    expect(questScopeById("party")?.name).toBe("Party");
    expect(questObjectiveKindById("freedom")?.name).toBe("Freedom");
    expect(questIntendedOutcomeById("attained-at-cost")?.name)
      .toBe("Attained at cost");
    expect(questBeatRoleById("threshold-crossed")?.name)
      .toBe("Threshold crossed");
    expect(questVisibilityById("misread")?.name).toBe("Misread");
    expect(questAudienceById("nobody")?.name).toBe("Nobody");
    expect(questDerivedStateById("attained-with-aftermath")?.name)
      .toBe("Attained with aftermath");
    expect(questAttainmentShapeById("terminal-attainment")?.name)
      .toBe("Terminal attainment");
    expect(questJourneyById("long-journey")?.name).toBe("Long journey");
    expect(questVisibilityClassById("layered")?.name).toBe("Layered");
    expect(questAftermathById("unabsorbed")?.name).toBe("Unabsorbed");
    expect(questKindById("nope")).toBeNull();
    expect(clampQuestWeight(3)).toBe(3);
    expect(clampQuestWeight(0)).toBeNull();
    expect(clampQuestWeight("2")).toBeNull();
    expect(MAX_QUESTS).toBeGreaterThan(0);
    expect(MAX_QUEST_LINKS).toBeGreaterThan(0);
    expect(DEFAULT_QUEST_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_QUEST_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_QUEST_ATTAINMENT_CLUSTER_SECTIONS).toBe(1);
    expect(QUEST_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(questSegmentOf(0, 9)).toBe(0);
    expect(questSegmentOf(4, 9)).toBe(1);
    expect(questSegmentOf(8, 9)).toBe(2);
  });
});

describe("sanitize / upsert", () => {
  it("definition sanitize cleans and defaults", () => {
    const d = sanitizeQuestDefinition({
      id: " x ", name: "  The   road ", kind: "bogus",
      status: "deliberately-unresolved",
      targetAttainmentPosition: 1.5,
      declaredStageIds: ["a", "a", " ", 3], archived: "yes",
    });
    expect(d?.id).toBe("x");
    expect(d?.name).toBe("The road");
    expect(d?.kind).toBe("unspecified");
    expect(d?.status).toBe("deliberately-unresolved");
    expect(d?.targetAttainmentPosition).toBeNull();
    expect(d?.declaredStageIds).toEqual(["a"]);
    expect(d?.archived).toBe(false);
    expect(sanitizeQuestDefinition({ id: "x" })).toBeNull();
    expect(sanitizeQuestDefinition(null)).toBeNull();
    expect(sanitizeQuestDefinition({
      id: "y", name: "Y", targetAttainmentPosition: 0.456,
    })?.targetAttainmentPosition).toBe(0.46);
  });

  it("definition list dedupes by id, later wins", () => {
    const list = sanitizeQuestDefinitions([
      { id: "a", name: "A" }, { id: "b", name: "B" },
      { id: "a", name: "A2" }, "junk",
    ]);
    expect(list.map((d) => d.name)).toEqual(["B", "A2"]);
    expect(sanitizeQuestDefinitions("nope")).toEqual([]);
  });

  it("upsert/remove/status are pure", () => {
    const base = fixtureDefinitions();
    const added = upsertQuestDefinition(base,
      { id: "new", name: "New quest" });
    expect(added.ok).toBe(true);
    expect(added.definitions).toHaveLength(base.length + 1);
    expect(base).toHaveLength(11);
    expect(upsertQuestDefinition(base, { id: "x" }).ok).toBe(false);
    expect(removeQuestDefinition(base, "bell")
      .some((d) => d.id === "bell")).toBe(false);
    expect(questDefinitionById(base, "bell")?.kind).toBe("pilgrimage");
    const moved = setQuestStatus(base, "bell", "deferred");
    expect(moved.ok).toBe(true);
    expect(questDefinitionById(moved.definitions, "bell")?.status)
      .toBe("deferred");
    expect(setQuestStatus(base, "ghost", "deferred").ok).toBe(false);
  });

  it("declared fields checklist and search", () => {
    const ledger = fixtureDefinitions()[0] as QuestDefinition;
    const fields = questDeclaredFields(ledger);
    expect(fields.declared).toContain("statedObjective");
    expect(fields.declared).toContain("trueObjective");
    expect(fields.declared).toContain("stages");
    expect(fields.declared).toContain("obstacles");
    expect(fields.declared).toContain("helpers");
    expect(fields.declared).toContain("rewards");
    expect(fields.declared).toContain("seekers");
    expect(fields.declared).toContain("misled");
    expect(fields.declared).toContain("links");
    expect(fields.declared.length + fields.missing.length)
      .toBe(QUEST_DECLARED_FIELDS.length);
    const bare = definition({ id: "bare", name: "Bare" });
    expect(questDeclaredFields(bare).declared).toEqual([]);
    expect(searchQuestDefinitions(fixtureDefinitions(), "ledger")
      .map((d) => d.id)).toEqual(["ledger"]);
    expect(searchQuestDefinitions(fixtureDefinitions(), ""))
      .toHaveLength(11);
    expect(questNameKey("  The   Road ")).toBe("the road");
  });

  it("sections sanitize with duplicates reported", () => {
    const out = sanitizeQuestSections([
      { id: "s1", title: "One", wordCount: 10 },
      { id: "s1", title: "Dup" }, { title: "no id" }, "junk",
      { id: "s2", wordCount: -5 },
    ]);
    expect(out.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(out.duplicateIds).toEqual(["s1"]);
    expect(out.dropped).toBe(2);
    expect(out.sections[1]?.wordCount).toBeNull();
    expect(sanitizeQuestSection({})).toBeNull();
    expect(questSectionsFromSections([{ id: "a" }])).toHaveLength(1);
  });

  it("beats sanitize, dedupe, upsert, prune", () => {
    const b = sanitizeQuestBeat({
      questId: "ledger", sectionId: "s1", role: "bogus",
      visibility: "shown", weight: 9, stageIds: ["a", "a"],
    });
    expect(b?.role).toBe("unspecified");
    expect(b?.weight).toBe(2);
    expect(b?.stageIds).toEqual(["a"]);
    expect(sanitizeQuestBeat({ questId: "x" })).toBeNull();
    const beats = sanitizeQuestBeats([
      { questId: "a", sectionId: "s1", role: "call", weight: 1 },
      { questId: "a", sectionId: "s1", role: "call", weight: 3 },
      "junk",
    ]);
    expect(beats).toHaveLength(1);
    expect(beats[0]?.weight).toBe(3);
    expect(questBeatKey("a", "s1", "call")).toBe("a\ns1\ncall");
    const up = upsertQuestBeat(beats,
      { questId: "a", sectionId: "s2", role: "echo" });
    expect(up.ok).toBe(true);
    expect(up.beats).toHaveLength(2);
    expect(questBeatFor(up.beats, "a", "s2", "echo")?.role)
      .toBe("echo");
    expect(questBeatsForQuest(up.beats, "a")).toHaveLength(2);
    expect(questBeatsForSection(up.beats, "s1")).toHaveLength(1);
    expect(removeQuestBeat(up.beats, "a", "s2", "echo"))
      .toHaveLength(1);
    const pruned = pruneQuestBeats(
      [...fixtureBeats(), beat("ghost", "s1"), beat("bell", "s99")],
      fixtureDefinitions(), sections9());
    expect(pruned.dropped).toHaveLength(2);
    expect(pruned.beats).toHaveLength(fixtureBeats().length);
  });
});

describe("classifiers", () => {
  it("deriveQuestState precedence", () => {
    const base = {
      hasCall: false, hasRefusal: false, hasJourney: false,
      hasPartialAttainment: false, hasAttainment: false,
      hasFailure: false, hasAbandonment: false,
      hasAftermath: false, beatCount: 1,
    };
    expect(deriveQuestState({ ...base, beatCount: 0 }))
      .toBe("unplaced");
    expect(deriveQuestState(base)).toBe("touched");
    expect(deriveQuestState({ ...base, hasAftermath: true }))
      .toBe("aftermath-without-outcome");
    expect(deriveQuestState({ ...base, hasCall: true }))
      .toBe("called-only");
    expect(deriveQuestState({
      ...base, hasCall: true, hasRefusal: true,
    })).toBe("refused");
    expect(deriveQuestState({
      ...base, hasRefusal: true, hasJourney: true,
    })).toBe("underway");
    expect(deriveQuestState({
      ...base, hasJourney: true, hasPartialAttainment: true,
    })).toBe("partially-attained");
    expect(deriveQuestState({
      ...base, hasPartialAttainment: true, hasAbandonment: true,
    })).toBe("abandoned");
    expect(deriveQuestState({
      ...base, hasAbandonment: true, hasFailure: true,
    })).toBe("failed");
    expect(deriveQuestState({
      ...base, hasFailure: true, hasAttainment: true,
    })).toBe("attained");
    expect(deriveQuestState({
      ...base, hasAttainment: true, hasAftermath: true,
    })).toBe("attained-with-aftermath");
  });

  it("attainment shape thirds and terminal", () => {
    const at = (attainmentIndex: number | null, beatCount = 1) =>
      classifyQuestAttainmentShape(
        { sectionCount: 9, beatCount, attainmentIndex });
    expect(at(null, 0)).toBe("unplaced");
    expect(at(null)).toBe("unattained");
    expect(at(0)).toBe("early-attainment");
    expect(at(4)).toBe("mid-attainment");
    expect(at(7)).toBe("late-attainment");
    expect(at(8)).toBe("terminal-attainment");
  });

  it("journey span thresholds", () => {
    const span = (startIndex: number | null,
      attainmentIndex: number | null) => classifyQuestJourney({
        sectionCount: 9, beatCount: 2, startIndex, attainmentIndex });
    expect(classifyQuestJourney({
      sectionCount: 9, beatCount: 0,
      startIndex: null, attainmentIndex: null })).toBe("unplaced");
    expect(span(0, null)).toBe("unattained");
    expect(span(null, 4)).toBe("immediate");
    expect(span(6, 4)).toBe("immediate");
    expect(span(2, 4)).toBe("compact");
    expect(span(1, 4)).toBe("extended");
    expect(span(0, 7)).toBe("long-journey");
  });

  it("visibility class balance", () => {
    const cls = (shownCount: number, hintedCount: number,
      withheldCount: number, beatCount = 3) =>
      classifyQuestVisibility(
        { beatCount, shownCount, hintedCount, withheldCount });
    expect(cls(0, 0, 0, 0)).toBe("unplaced");
    expect(cls(0, 0, 0)).toBe("unrecorded");
    expect(cls(0, 0, 2)).toBe("withheld-only");
    expect(cls(0, 2, 0)).toBe("hinted-only");
    expect(cls(2, 0, 0)).toBe("shown-only");
    expect(cls(0, 1, 1)).toBe("hinted-and-withheld");
    expect(cls(1, 1, 0)).toBe("shown-and-hinted");
    expect(cls(1, 0, 1)).toBe("shown-and-withheld");
    expect(cls(1, 1, 1)).toBe("layered");
  });

  it("aftermath thresholds", () => {
    const after = (first: number | null, last: number | null) =>
      classifyQuestAftermath({
        sectionCount: 9, beatCount: 2, attainmentIndex: 2,
        firstAftermathIndex: first, lastAftermathIndex: last });
    expect(classifyQuestAftermath({
      sectionCount: 9, beatCount: 0, attainmentIndex: null,
      firstAftermathIndex: null, lastAftermathIndex: null }))
      .toBe("unplaced");
    expect(classifyQuestAftermath({
      sectionCount: 9, beatCount: 1, attainmentIndex: null,
      firstAftermathIndex: null, lastAftermathIndex: null }))
      .toBe("unattained");
    expect(after(null, null)).toBe("unabsorbed");
    expect(after(3, 3)).toBe("immediate");
    expect(after(4, 5)).toBe("gradual");
    expect(after(5, 8)).toBe("long-tail");
  });
});

describe("tracks", () => {
  it("ledger: long journey, layered, attainment timing", () => {
    const track = questTrackFor(fixture(), "ledger");
    expect(track?.state).toBe("attained-with-aftermath");
    expect(track?.attainmentShape).toBe("late-attainment");
    expect(track?.journey).toBe("long-journey");
    expect(track?.visibilityClass).toBe("layered");
    expect(track?.aftermath).toBe("immediate");
    expect(track?.statusMismatch).toBe(false);
    expect(track?.beatCount).toBe(14);
    expect(track?.callCount).toBe(1);
    expect(track?.journeyCount).toBe(9);
    expect(track?.ordealCount).toBe(1);
    expect(track?.trialCount).toBe(2);
    expect(track?.attainmentCount).toBe(1);
    expect(track?.outcomeCount).toBe(1);
    expect(track?.aftermathCount).toBe(2);
    expect(track?.firstStartIndex).toBe(0);
    expect(track?.firstAttainmentIndex).toBe(7);
    expect(track?.firstAttainmentPosition).toBe(0.88);
    expect(track?.placementDelta).toBe(0.13);
    expect(track?.startToAttainmentSections).toBe(7);
    expect(track?.startToAttainmentShare).toBe(0.875);
    expect(track?.startToAttainmentWords).toBe(700);
    expect(track?.lastTrialBeforeAttainmentIndex).toBe(5);
    expect(track?.lastTrialToAttainmentSections).toBe(2);
    expect(track?.attainmentToAftermathSections).toBe(1);
    expect(track?.aftermathTailSections).toBe(1);
    expect(track?.firstReaderShownIndex).toBe(0);
    expect(track?.firstCastShownIndex).toBe(1);
    expect(track?.readerCastKnowledgeGap).toBe(1);
    expect(track?.nobodyAudienceCount).toBe(1);
    expect(track?.attainmentVisibility).toBe("shown");
    expect(track?.attainmentAudience).toBe("reader-and-cast");
    expect(track?.heaviestBeatIndex).toBe(6);
    expect(track?.heaviestBeatIsAttainment).toBe(false);
  });

  it("ledger: declared versus placed apparatus", () => {
    const track = questTrackFor(fixture(), "ledger");
    expect(track?.declaredStageIds).toEqual([
      "cross-marsh", "depart-harbour", "enter-archive",
      "return-home"]);
    expect(track?.placedStageIds).toEqual(track?.declaredStageIds);
    expect(track?.unplacedDeclaredStageIds).toEqual([]);
    expect(track?.completedStageIds)
      .toEqual(["depart-harbour", "return-home"]);
    expect(track?.incompleteStageIds)
      .toEqual(["cross-marsh", "enter-archive"]);
    expect(track?.stagePlacementShare).toBe(1);
    const marsh = track?.stages.find(
      (s) => s.entityId === "cross-marsh");
    expect(marsh?.declared).toBe(true);
    expect(marsh?.firstTaggedIndex).toBe(2);
    expect(marsh?.beatCount).toBe(1);
    expect(marsh?.taggedBeforeAttainment).toBe(true);
    expect(marsh?.resolutionIndex).toBeNull();
    expect(track?.overcomeObstacleIds)
      .toEqual(["locked-gate", "tide"]);
    expect(track?.remainingObstacleIds).toEqual(["harbourmaster"]);
    expect(track?.usedHelperIds).toEqual(["brass-key"]);
    expect(track?.unusedHelperIds).toEqual(["ferryman"]);
    expect(track?.placedRewardIds).toEqual(["licence"]);
    expect(track?.unplacedDeclaredRewardIds).toEqual(["route"]);
    expect(track?.claimedRewardIds).toEqual(["licence"]);
    expect(track?.unclaimedRewardIds).toEqual(["route"]);
    expect(track?.rewardPlacementShare).toBe(0.5);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("obstacles-remaining-at-attainment");
    expect(codes).toContain("helpers-never-used");
    expect(codes).toContain("rewards-unclaimed");
  });

  it("ledger: knowledge and present-beat links", () => {
    const track = questTrackFor(fixture(), "ledger");
    expect(track?.declaredKnowerIds).toEqual(["harbourmaster"]);
    expect(track?.declaredUnawareIds).toEqual(["mara", "tom"]);
    expect(track?.declaredMisledIds).toEqual(["mara"]);
    expect(track?.concealersNotKnowersIds).toEqual(["clerk"]);
    expect(track?.unawareWhoLearnIds).toEqual(["mara", "tom"]);
    expect(track?.unawareNeverLearnIds).toEqual([]);
    expect(track?.misledWhoLearnIds).toEqual(["mara"]);
    expect(track?.misledNeverLearnIds).toEqual([]);
    expect(track?.undeclaredLearnerIds).toEqual([]);
    expect(track?.absentSeekerIds).toEqual([]);
    expect(track?.absentGuideIds).toEqual(["ghost-guide"]);
    const mara = track?.knowledge.find((k) => k.personId === "mara");
    expect(mara?.isSeeker).toBe(true);
    expect(mara?.declaredMisled).toBe(true);
    expect(mara?.firstLearnIndex).toBe(7);
    expect(mara?.firstMisledIndex).toBe(0);
    expect(mara?.lastStillUnawareIndex).toBe(3);
    expect(mara?.presentAtAttainment).toBe(true);
    const tom = track?.knowledge.find((k) => k.personId === "tom");
    expect(tom?.firstLearnIndex).toBe(2);
    expect(track?.declaredPresentBeatIds).toEqual(["present-signing"]);
    expect(track?.beatPresentBeatIds)
      .toEqual(["present-signing", "present-staying"]);
    expect(track?.presentLinksBeforeAttainment).toBe(0);
    expect(track?.presentLinksAtAttainment).toBe(1);
    expect(track?.presentLinksAfterAttainment).toBe(1);
    expect(track?.presentLinkRoleCount).toBe(1);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("concealer-not-knower");
    expect(codes).toContain("guide-absent");
    expect(codes).toContain("reader-cast-knowledge-gap");
  });

  it("bell: deliberately unresolved, obstacle remaining", () => {
    const track = questTrackFor(fixture(), "bell");
    expect(track?.state).toBe("underway");
    expect(track?.attainmentShape).toBe("unattained");
    expect(track?.journey).toBe("unattained");
    expect(track?.visibilityClass).toBe("hinted-and-withheld");
    expect(track?.statusMismatch).toBe(false);
    expect(track?.placedObstacleIds).toEqual(["silence"]);
    expect(track?.remainingObstacleIds).toEqual(["silence"]);
    expect(track?.firstReaderShownIndex).toBeNull();
    expect(track?.notes.map((n) => n.code))
      .not.toContain("dormant-quest");
  });

  it("kettle: immediate cast-only attainment, long tail", () => {
    const track = questTrackFor(fixture(), "kettle");
    expect(track?.state).toBe("attained-with-aftermath");
    expect(track?.attainmentShape).toBe("mid-attainment");
    expect(track?.journey).toBe("immediate");
    expect(track?.aftermath).toBe("long-tail");
    expect(track?.startToAttainmentSections).toBeNull();
    expect(track?.firstCastShownIndex).toBe(4);
    expect(track?.firstReaderShownIndex).toBeNull();
    expect(track?.readerCastKnowledgeGap).toBeNull();
    expect(track?.undeclaredPlacedRewardIds).toEqual(["kettle-money"]);
    expect(track?.claimedRewardIds).toEqual(["kettle-money"]);
    expect(track?.notes.map((n) => n.code))
      .toContain("cast-knows-reader-does-not");
  });

  it("letter reader-only; quiet compact early; rumour called", () => {
    const analysis = fixture();
    const letter = questTrackFor(analysis, "letter");
    expect(letter?.state).toBe("underway");
    expect(letter?.stagePlacementShare).toBe(1);
    expect(letter?.completedStageIds).toEqual(["find-seal"]);
    expect(letter?.firstReaderShownIndex).toBe(1);
    expect(letter?.firstCastShownIndex).toBeNull();
    const quiet = questTrackFor(analysis, "quiet");
    expect(quiet?.state).toBe("attained-with-aftermath");
    expect(quiet?.attainmentShape).toBe("early-attainment");
    expect(quiet?.journey).toBe("compact");
    expect(quiet?.startToAttainmentSections).toBe(1);
    expect(quiet?.startToAttainmentWords).toBe(100);
    expect(quiet?.undeclaredLearnerIds).toEqual(["mara", "tom"]);
    const rumour = questTrackFor(analysis, "rumour");
    expect(rumour?.state).toBe("called-only");
    expect(rumour?.notes.map((n) => n.code))
      .toContain("called-never-begun");
  });

  it("debt: false lead, partials, cast before reader, unabsorbed", () => {
    const track = questTrackFor(fixture(), "debt");
    expect(track?.state).toBe("partially-attained");
    expect(track?.falseLeadCount).toBe(1);
    expect(track?.partialAttainmentCount).toBe(2);
    expect(track?.attainmentCount).toBe(0);
    expect(track?.objectiveChangedCount).toBe(1);
    expect(track?.aftermath).toBe("unabsorbed");
    expect(track?.journeyAfterAttainmentCount).toBe(1);
    expect(track?.firstCastShownIndex).toBe(5);
    expect(track?.firstReaderShownIndex).toBe(6);
    expect(track?.readerCastKnowledgeGap).toBe(-1);
    expect(track?.overcomeObstacleIds).toEqual(["price"]);
    expect(track?.remainingObstacleIds).toEqual(["distance"]);
    expect(track?.statusMismatch).toBe(false);
  });

  it("errand failed; planned, discarded, dormant tracks", () => {
    const analysis = fixture();
    const errand = questTrackFor(analysis, "errand");
    expect(errand?.state).toBe("failed");
    expect(errand?.attainmentShape).toBe("unattained");
    expect(errand?.unusedHelperIds).toEqual(["cart"]);
    expect(errand?.notes.map((n) => n.code))
      .toContain("outcome-without-call");
    const second = questTrackFor(analysis, "second");
    expect(second?.state).toBe("unplaced");
    expect(second?.visibilityClass).toBe("unplaced");
    expect(second?.meanWeight).toBeNull();
    expect(second?.weightDirection).toBe("none");
    const old = questTrackFor(analysis, "old");
    expect(old?.state).toBe("attained-with-aftermath");
    expect(old?.archived).toBe(true);
    expect(old?.notes.map((n) => n.code))
      .toContain("discarded-but-attained");
    const storm = questTrackFor(analysis, "storm");
    expect(storm?.state).toBe("underway");
    expect(storm?.sectionsAfterLastBeat).toBe(7);
    expect(storm?.notes.map((n) => n.code))
      .toContain("dormant-quest");
    expect(questTrackFor(analysis, "ghost")).toBeNull();
  });

  it("status mismatch is described, not corrected", () => {
    const analysis = analyzeQuests(
      [definition({ id: "a", name: "A",
          status: "deliberately-unresolved" }),
        definition({ id: "b", name: "B", status: "attained" })],
      [beat("a", "s1", { role: "attainment",
        visibility: "shown", audience: "reader" })],
      sections9());
    expect(questTrackFor(analysis, "a")?.statusMismatch).toBe(true);
    expect(questTrackFor(analysis, "b")?.statusMismatch).toBe(true);
    expect(questTrackFor(analysis, "a")?.declaredStatus)
      .toBe("deliberately-unresolved");
  });

  it("refusal, abandonment, aftermath without outcome", () => {
    const analysis = analyzeQuests(
      [definition({ id: "a", name: "A" }),
        definition({ id: "b", name: "B", status: "abandoned" }),
        definition({ id: "c", name: "C" })],
      [beat("a", "s1", { role: "call" }),
        beat("a", "s2", { role: "refusal" }),
        beat("b", "s1", { role: "call" }),
        beat("b", "s3", { role: "abandonment" }),
        beat("c", "s4", { role: "return" })],
      sections9());
    expect(questTrackFor(analysis, "a")?.state).toBe("refused");
    expect(questTrackFor(analysis, "a")?.notes.map((n) => n.code))
      .toContain("refused-never-resumed");
    expect(questTrackFor(analysis, "b")?.state).toBe("abandoned");
    expect(questTrackFor(analysis, "b")?.statusMismatch).toBe(false);
    expect(questTrackFor(analysis, "c")?.state)
      .toBe("aftermath-without-outcome");
  });

  it("journey, failure, and unawareness after attainment", () => {
    const analysis = analyzeQuests(
      [definition({ id: "a", name: "A", status: "attained",
          declaredStageIds: ["late-stage"] })],
      [beat("a", "s2", { role: "attainment", visibility: "shown",
          audience: "reader-and-cast" }),
        beat("a", "s4", { role: "trial", visibility: "withheld",
          audience: "nobody", stillUnawareIds: ["tom"],
          stageIds: ["late-stage"] }),
        beat("a", "s5", { role: "failure",
          visibility: "misread", audience: "cast" })],
      sections9());
    const track = questTrackFor(analysis, "a");
    expect(track?.journeyAfterAttainmentCount).toBe(1);
    expect(track?.trialAfterAttainmentCount).toBe(1);
    expect(track?.failuresAfterAttainment).toBe(1);
    expect(track?.stillUnawareAfterAttainmentIds).toEqual(["tom"]);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("journey-after-attainment");
    expect(codes).toContain("failure-after-attainment");
    expect(codes).toContain("multiple-outcomes");
    expect(codes).toContain("still-unaware-after-attainment");
  });

  it("misled who never learn; undeclared apparatus placed", () => {
    const analysis = analyzeQuests(
      [definition({ id: "a", name: "A", misledIds: ["mara"],
          seekerIds: ["mara"] })],
      [beat("a", "s1", { role: "call", presentIds: ["mara"] }),
        beat("a", "s3", { role: "attainment", visibility: "shown",
          audience: "reader", obstacleIds: ["found-gate"],
          overcomeObstacleIds: ["found-gate"] })],
      sections9());
    const track = questTrackFor(analysis, "a");
    expect(track?.misledNeverLearnIds).toEqual(["mara"]);
    expect(track?.undeclaredPlacedObstacleIds).toEqual(["found-gate"]);
    expect(track?.overcomeObstacleIds).toEqual(["found-gate"]);
    expect(track?.obstacles[0]?.resolutionIndex).toBe(2);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("misled-never-learn");
    expect(codes).toContain("undeclared-obstacles-placed");
  });

  it("gaps, returns, runs, segments, weight direction", () => {
    const track = questTrackFor(fixture(), "ledger");
    expect(track?.longestGap).toBe(0);
    expect(track?.returns).toEqual([]);
    expect(track?.runs.map((r) => r.length)).toEqual([9]);
    expect(track?.segments.map((s) => s.beatCount)).toEqual([6, 4, 4]);
    expect(track?.coverage).toBe(1);
    expect(track?.finalVisibility).toBe("hinted");
    expect(track?.visibilityTransitions.length).toBeGreaterThan(0);
    const sparse = analyzeQuests(
      [definition({ id: "a", name: "A" })],
      [beat("a", "s1", { role: "call", weight: 1 }),
        beat("a", "s6", { role: "echo", weight: 3 })],
      sections9());
    const sparseTrack = questTrackFor(sparse, "a");
    expect(sparseTrack?.longestGap).toBe(4);
    expect(sparseTrack?.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 4 }]);
    expect(sparseTrack?.weightDirection).toBe("rising");
    expect(sparseTrack?.state).toBe("called-only");
  });

  it("word spans need every section counted", () => {
    const sections = sections9();
    (sections[4] as QuestSectionRef).wordCount = null;
    const analysis = analyzeQuests(
      fixtureDefinitions(), fixtureBeats(), sections);
    expect(questTrackFor(analysis, "ledger")
      ?.startToAttainmentWords).toBeNull();
    expect(questTrackFor(analysis, "ledger")
      ?.startToAttainmentSections).toBe(7);
  });

  it("options move dormant and cluster thresholds", () => {
    const analysis = analyzeQuests(
      fixtureDefinitions(), fixtureBeats(), sections9(),
      { dormantSections: 8, attainmentClusterSections: 0 });
    expect(questTrackFor(analysis, "storm")?.notes
      .map((n) => n.code)).not.toContain("dormant-quest");
    expect(analysis.attainmentSpacing.clusteredPairs).toEqual([]);
  });
});

describe("portfolio", () => {
  it("headline counts, coverage, id lists", () => {
    const analysis = fixture();
    expect(analysis.questCount).toBe(11);
    expect(analysis.activeQuestCount).toBe(10);
    expect(analysis.archivedQuestCount).toBe(1);
    expect(analysis.beatCount).toBe(36);
    expect(analysis.danglingBeatCount).toBe(0);
    expect(analysis.taggedSectionCount).toBe(9);
    expect(analysis.coverage).toBe(1);
    expect(analysis.attainedQuestIds)
      .toEqual(["ledger", "kettle", "quiet", "old"]);
    expect(analysis.partiallyAttainedQuestIds).toEqual(["debt"]);
    expect(analysis.failedQuestIds).toEqual(["errand"]);
    expect(analysis.underwayQuestIds)
      .toEqual(["bell", "letter", "storm"]);
    expect(analysis.calledOnlyQuestIds).toEqual(["rumour"]);
    expect(analysis.unattainedQuestIds)
      .toEqual(["bell", "letter", "storm", "rumour", "errand"]);
    expect(analysis.declaredDeliberatelyUnresolvedQuestIds)
      .toEqual(["bell"]);
    expect(analysis.immediateQuestIds)
      .toEqual(["kettle", "old", "debt"]);
    expect(analysis.longJourneyQuestIds).toEqual(["ledger"]);
    expect(analysis.unabsorbedQuestIds).toEqual(["debt"]);
    expect(analysis.readerOnlyQuestIds).toEqual(["letter"]);
    expect(analysis.castOnlyQuestIds).toEqual(["kettle"]);
    expect(analysis.remainingObstacleQuestIds)
      .toEqual(["ledger", "debt"]);
    expect(analysis.unusedHelperQuestIds).toEqual(["ledger", "errand"]);
    expect(analysis.unclaimedRewardQuestIds).toEqual(["ledger"]);
    expect(analysis.misledQuestIds).toEqual(["ledger"]);
    expect(analysis.firstAttainmentIndex).toBe(1);
    expect(analysis.lastAttainmentIndex).toBe(7);
  });

  it("mixes count definitions, beats, and tracks separately", () => {
    const analysis = fixture();
    expect(analysis.kindMix.find((m) => m.id === "search")?.count)
      .toBe(3);
    expect(analysis.kindMix.find((m) => m.id === "delivery")?.count)
      .toBe(2);
    expect(analysis.statusMix.find((m) => m.id === "attained")?.count)
      .toBe(3);
    expect(analysis.roleMix.find((m) => m.id === "call")?.count)
      .toBe(6);
    expect(analysis.roleMix.find((m) => m.id === "trial")?.count)
      .toBe(6);
    expect(analysis.roleMix.find((m) => m.id === "attainment")?.count)
      .toBe(4);
    expect(analysis.stateMix.find(
      (m) => m.id === "attained-with-aftermath")?.count).toBe(4);
    const total = analysis.roleMix.reduce((s, m) => s + m.count, 0);
    expect(total).toBe(36);
  });

  it("span stats and attainment spacing", () => {
    const analysis = fixture();
    expect(analysis.spanStats.spans).toEqual([1, 7]);
    expect(analysis.spanStats.medianSpan).toBe(4);
    expect(analysis.spanStats.meanSpan).toBe(4);
    expect(analysis.attainmentSpacing.attainmentIndices)
      .toEqual([1, 2, 4, 5, 7]);
    expect(analysis.attainmentSpacing.gaps).toEqual([1, 2, 1, 2]);
    expect(analysis.attainmentSpacing.medianGap).toBe(1.5);
    expect(analysis.attainmentSpacing.clusteredPairs).toEqual([
      { questAId: "quiet", questBId: "old", gap: 1 },
      { questAId: "kettle", questBId: "debt", gap: 1 },
    ]);
    expect(analysis.attainmentSpacing.longestAttainmentFreeRun)
      .toBe(1);
    expect(analysis.attainmentSpacing
      .sectionsBeforeFirstAttainment).toBe(1);
    expect(analysis.attainmentSpacing
      .sectionsAfterLastAttainment).toBe(1);
  });

  it("section profiles and segment totals", () => {
    const analysis = fixture();
    const s8 = analysis.sectionProfiles[7];
    expect(s8?.attainmentQuestIds).toEqual(["ledger", "debt"]);
    expect(s8?.beatCount).toBe(2);
    expect(analysis.segmentTotals.map((s) => s.beatCount))
      .toEqual([18, 11, 7]);
    expect(analysis.finalSectionQuestIds).toEqual(["ledger", "kettle"]);
  });

  it("co-occurrence and concentration", () => {
    const analysis = fixture();
    const pair = analysis.cooccurrence.find(
      (c) => c.questAId === "ledger" && c.questBId === "debt");
    expect(pair?.sharedSectionIds).toEqual(["s5", "s6", "s7", "s8"]);
    expect(pair?.attainmentSharedSectionIds).toEqual(["s8"]);
    expect(pair?.journeyAttainmentSharedSectionIds).toEqual(["s6"]);
    expect(pair?.jaccard).toBe(0.4444);
    expect(analysis.concentration.topQuestId).toBe("ledger");
    expect(analysis.concentration.topShare).toBe(0.3889);
    expect(analysis.concentration.effectiveQuestCount)
      .toBeGreaterThan(1);
    expect(questConcentration([])).toEqual({
      entropy: 0, effectiveQuestCount: 0, topQuestId: null,
      topShare: 0, beatenQuestCount: 0,
    });
  });

  it("dangling and duplicate beats, duplicate names", () => {
    const analysis = analyzeQuests(
      [definition({ id: "a", name: "Same" }),
        definition({ id: "b", name: "same" })],
      [beat("a", "s1", { role: "call" }),
        beat("a", "s1", { role: "call", weight: 3 }),
        beat("ghost", "s1", { role: "call" }),
        beat("a", "s99", { role: "echo" })],
      sections9());
    expect(analysis.beatCount).toBe(1);
    expect(analysis.danglingBeatCount).toBe(2);
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("dangling-beat");
    expect(codes).toContain("duplicate-name");
    expect(analysis.notes.find(
      (n) => n.code === "dangling-beat")?.severity).toBe("warn");
  });

  it("empty portfolio is well-formed", () => {
    const analysis = analyzeQuests([], [], []);
    expect(analysis.questCount).toBe(0);
    expect(analysis.coverage).toBe(0);
    expect(analysis.attainmentSpacing.longestAttainmentFreeRun)
      .toBe(0);
    expect(analysis.attainmentSpacing.attainedCount).toBe(0);
    expect(analysis.firstAttainmentIndex).toBeNull();
    expect(analysis.notes).toEqual([]);
  });
});

describe("groups, report, compare", () => {
  it("group profiles by kind, chapter, section kind", () => {
    const byKind = questGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "kind");
    const search = byKind.find((g) => g.key === "search");
    expect(search?.questCount).toBe(3);
    expect(search?.beatCount).toBe(5);
    expect(search?.underwayCount).toBe(2);
    expect(search?.unplacedCount).toBe(1);
    expect(search?.meanStartToAttainmentSpan).toBeNull();
    const delivery = byKind.find((g) => g.key === "delivery");
    expect(delivery?.attainedCount).toBe(1);
    expect(delivery?.failedCount).toBe(1);
    const byChapter = questGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "chapter");
    expect(byChapter.map((g) => g.key).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter.reduce((s, g) => s + g.beatCount, 0)).toBe(36);
    const bySectionKind = questGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(),
      "sectionKind");
    expect(bySectionKind.find((g) => g.key === "verse")?.beatCount)
      .toBe(3);
    const byStatus = questGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "status");
    expect(byStatus.find((g) => g.key === "deliberately-unresolved")
      ?.deliberatelyUnresolvedCount).toBe(1);
    const byScope = questGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "scope");
    expect(byScope.find((g) => g.key === "character")?.questCount)
      .toBe(3);
  });

  it("report headline mirrors the analysis", () => {
    const report = buildQuestDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline.questCount).toBe(11);
    expect(report.headline.attainedCount).toBe(4);
    expect(report.headline.partiallyAttainedCount).toBe(1);
    expect(report.headline.failedCount).toBe(1);
    expect(report.headline.unattainedCount).toBe(5);
    expect(report.headline.declaredDeliberatelyUnresolvedCount)
      .toBe(1);
    expect(report.headline.longJourneyCount).toBe(1);
    expect(report.headline.readerOnlyCount).toBe(1);
    expect(report.headline.castOnlyCount).toBe(1);
    expect(report.headline.remainingObstacleCount).toBe(2);
    expect(report.headline.unclaimedRewardCount).toBe(1);
    expect(report.headline.medianStartToAttainmentSpan).toBe(4);
    expect(report.headline.medianAttainmentGap).toBe(1.5);
    expect(report.headline.topQuestId).toBe("ledger");
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("compare snapshots", () => {
    const before = fixture();
    const after = analyzeQuests(
      [...fixtureDefinitions(),
        definition({ id: "extra", name: "Extra quest" })],
      [...fixtureBeats(),
        beat("bell", "s9", { role: "attainment",
          visibility: "shown", audience: "reader-and-cast" })],
      sections9());
    const comparison = compareQuestAnalyses(before, after);
    expect(comparison.addedQuestIds).toEqual(["extra"]);
    expect(comparison.removedQuestIds).toEqual([]);
    expect(comparison.beatCountBefore).toBe(36);
    expect(comparison.beatCountAfter).toBe(37);
    expect(comparison.attainedCountBefore).toBe(4);
    expect(comparison.attainedCountAfter).toBe(5);
    const bell = comparison.deltas.find((d) => d.questId === "bell");
    expect(bell?.stateBefore).toBe("underway");
    expect(bell?.stateAfter).toBe("attained");
    expect(bell?.stateChanged).toBe(true);
    expect(bell?.beatCountDelta).toBe(1);
    expect(bell?.firstAttainmentIndexBefore).toBeNull();
    expect(bell?.firstAttainmentIndexAfter).toBe(8);
  });

  it("no score field anywhere on tracks or headline", () => {
    const report = buildQuestDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    const keys = [
      ...Object.keys(report.headline),
      ...report.analysis.tracks.flatMap((t) => Object.keys(t)),
    ];
    expect(keys.some((key) => /score|grade|rank/i.test(key)))
      .toBe(false);
  });
});
