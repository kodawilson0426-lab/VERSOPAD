// Wave28 lane3 — mystery depth (descriptive). Pure model only:
// writer-declared questions (central question, answer as the
// writer knows it, declared clues / suspects / possibilities /
// red herrings, filed true answer, who knows / does not /
// investigates / conceals, intended audience and answer
// target), writer-tagged investigation beats (question posed,
// clue planted/noticed/interpreted, suspect introduced /
// suspicion raised / cleared, possibility raised/eliminated,
// red herring planted/pursued/exposed, investigation, false /
// partial / full answer, consequence, echo), visibility /
// audience / reliability per beat, state/shape/investigation/
// visibility/aftermath/spacing derivations, declared-versus-
// placed apparatus, knowledge tracks, co-occurrence,
// concentration. Nothing inferred from manuscript text; no
// score, no fairness verdict.
import { describe, expect, it } from "vitest";
import {
  MYSTERY_AFTERMATHS, MYSTERY_AFTERMATH_DEFS,
  MYSTERY_ANSWER_ROLES, MYSTERY_ANSWER_SHAPES,
  MYSTERY_ANSWER_SHAPE_DEFS, MYSTERY_AUDIENCES,
  MYSTERY_AUDIENCE_DEFS, MYSTERY_BEAT_ROLES,
  MYSTERY_BEAT_ROLE_DEFS, MYSTERY_CLUE_ROLES,
  MYSTERY_DECLARED_FIELDS, MYSTERY_DERIVED_STATES,
  MYSTERY_DERIVED_STATE_DEFS, MYSTERY_FALSE_ANSWER_ROLES,
  MYSTERY_FULL_ANSWER_ROLES, MYSTERY_INQUIRY_ROLES,
  MYSTERY_INVESTIGATIONS, MYSTERY_INVESTIGATION_DEFS,
  MYSTERY_INVESTIGATION_ROLES, MYSTERY_KINDS, MYSTERY_KIND_DEFS,
  MYSTERY_PARTIAL_ANSWER_ROLES, MYSTERY_POSSIBILITY_ROLES,
  MYSTERY_PRESENT_LINK_ROLES, MYSTERY_QUESTION_ROLES,
  MYSTERY_RED_HERRING_ROLES, MYSTERY_RELIABILITIES,
  MYSTERY_RELIABILITY_DEFS, MYSTERY_SCOPES, MYSTERY_SCOPE_DEFS,
  MYSTERY_SEGMENTS, MYSTERY_STATUSES, MYSTERY_STATUS_DEFS,
  MYSTERY_SUSPECT_ROLES, MYSTERY_VISIBILITIES,
  MYSTERY_VISIBILITY_CLASSES, MYSTERY_VISIBILITY_CLASS_DEFS,
  MYSTERY_VISIBILITY_DEFS, MYSTERY_WEIGHTS, MYSTERY_WEIGHT_DEFS,
  MYSTERY_AFTERMATH_ROLES,
  DEFAULT_MYSTERY_ANSWER_CLUSTER_SECTIONS,
  DEFAULT_MYSTERY_DORMANT_SECTIONS,
  DEFAULT_MYSTERY_RETURN_ABSENT_SECTIONS,
  MAX_MYSTERIES, MAX_MYSTERY_LINKS,
  analyzeMysteries, buildMysteryDepthReport,
  clampMysteryWeight, classifyMysteryAftermath,
  classifyMysteryAnswerShape, classifyMysteryInvestigation,
  classifyMysteryVisibility, compareMysteryAnalyses,
  deriveMysteryState, mysteryAftermathById, mysteryAnswerShapeById,
  mysteryAudienceById, mysteryBeatFor, mysteryBeatKey,
  mysteryBeatRoleById, mysteryBeatsForMystery,
  mysteryBeatsForSection, mysteryConcentration,
  mysteryDeclaredFields, mysteryDefinitionById,
  mysteryDerivedStateById, mysteryGroupProfiles,
  mysteryInvestigationById, mysteryKindById, mysteryNameKey,
  mysteryReliabilityById, mysteryScopeById,
  mysterySectionsFromSections, mysterySegmentOf,
  mysteryStatusById, mysteryTrackFor, mysteryVisibilityById,
  mysteryVisibilityClassById, pruneMysteryBeats,
  removeMysteryBeat, removeMysteryDefinition,
  sanitizeMysteryBeat, sanitizeMysteryBeats,
  sanitizeMysteryDefinition, sanitizeMysteryDefinitions,
  sanitizeMysterySection, sanitizeMysterySections,
  searchMysteryDefinitions, setMysteryStatus,
  upsertMysteryBeat, upsertMysteryDefinition,
  type MysteryBeat, type MysteryDefinition,
  type MysterySectionRef,
} from "../src/story/mysteryDepth";

const definition = (
  partial: Partial<MysteryDefinition> & { id: string; name: string },
): MysteryDefinition =>
  sanitizeMysteryDefinition(partial) as MysteryDefinition;

const sections9 = (): MysterySectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  mysteryId: string, sectionId: string,
  partial: Partial<MysteryBeat> = {},
): MysteryBeat =>
  sanitizeMysteryBeat({ mysteryId, sectionId, ...partial }) as MysteryBeat;

// crossing: long investigation, declared clues/suspects/
// possibilities/red herrings partly unplaced, clerk cleared,
// storm eliminated, kettle herring unexposed, full answer at
// s8 naming the filed true suspect/possibility, sub-question
// carried past it, tom learns, clerk conceals without knowing.
// bell: deliberately unanswered, herring unexposed.
// kettle: immediate cast-only answer at s5, long echo tail.
// letter: clues shown to the reader, never answered.
// quiet: compact early answer. second: planned, no beats.
// old: discarded/archived, answered at s3 with consequence.
// debt: false answer, then partial answers, unabsorbed.
// storm: investigating early, then dormant.
// rumour: posed only. alibi: false answer standing.
const fixtureDefinitions = (): MysteryDefinition[] => [
  definition({
    id: "crossing", name: "Who signed the crossing order",
    kind: "whodunit", status: "answered",
    scope: "character", scopeLabel: "Mara",
    centralQuestion: "Who signed the crossing order?",
    answer: "The harbourmaster signed it and hid the ledger.",
    answerTimingLabel: "the harbour confrontation",
    intendedAnswer: "Clues first, then named aloud.",
    intendedAudience: "reader-and-cast",
    stakes: "Mara's licence, and the ferry route with it.",
    whatChangesWhenKnown: "Tom stops asking her to sign blind.",
    targetAnswerPosition: 0.75,
    subQuestionIds: ["order", "licence"],
    declaredClueIds: ["ink", "rope", "ledger"],
    declaredSuspectIds: ["harbourmaster", "clerk", "ferryman"],
    declaredPossibilityIds: ["storm", "order", "accident"],
    declaredRedHerringIds: ["kettle", "bell-note"],
    trueAnswerSuspectIds: ["harbourmaster"],
    trueAnswerPossibilityIds: ["order"],
    knowerIds: ["harbourmaster"],
    unawareIds: ["tom"],
    investigatorIds: ["mara", "ghost-investigator"],
    concealerIds: ["harbourmaster", "clerk"],
    linkedPresentBeatIds: ["present-signing"],
    linkedClimaxIds: ["harbour"],
    linkedRevealIds: ["parentage"],
  }),
  definition({
    id: "bell", name: "Why the bell was silenced",
    kind: "secret", status: "deliberately-unanswered",
    scope: "family", scopeLabel: "The chapel family",
    intendedAudience: "nobody",
    declaredRedHerringIds: ["bell-tone"],
  }),
  definition({
    id: "kettle", name: "What Tom did with the kettle money",
    kind: "theft-or-loss", status: "answered",
    scope: "character", scopeLabel: "Tom",
  }),
  definition({
    id: "letter", name: "Who wrote the burned letter",
    kind: "identity", status: "investigating",
    scope: "character", scopeLabel: "Mara",
    intendedAudience: "reader",
    declaredClueIds: ["letter-seal"],
  }),
  definition({
    id: "quiet", name: "The summer they did not speak",
    kind: "secret", status: "answered",
    scope: "relationship", scopeLabel: "Mara and Tom",
  }),
  definition({
    id: "second", name: "What the first harbour hid",
    kind: "puzzle", status: "planned", scope: "world",
    targetAnswerPosition: 0.5,
  }),
  definition({
    id: "old", name: "The first debt", kind: "whodunit",
    status: "discarded", scope: "document", archived: true,
  }),
  definition({
    id: "debt", name: "Who really owed the boat",
    kind: "whydunit", status: "partially-answered",
    scope: "storyline", scopeLabel: "The boat",
    declaredPossibilityIds: ["brother", "cousin"],
  }),
  definition({
    id: "storm", name: "Where the pier went",
    kind: "disappearance", status: "investigating",
    scope: "world",
    declaredClueIds: ["pier-post"],
  }),
  definition({
    id: "rumour", name: "What the ferryman saw",
    kind: "secret", status: "posed", scope: "storyline",
  }),
  definition({
    id: "alibi", name: "Where the clerk was that night",
    kind: "howdunit", status: "investigating",
    scope: "storyline",
    declaredSuspectIds: ["clerk"],
    declaredPossibilityIds: ["alibi-possibility"],
  }),
];

const fixtureBeats = (): MysteryBeat[] => [
  beat("crossing", "s1", { role: "question-posed", weight: 1,
    visibility: "hinted", audience: "reader-and-cast",
    presentIds: ["mara", "tom"],
    openSubQuestionIds: ["order", "licence"] }),
  beat("crossing", "s1", { role: "clue-planted", weight: 1,
    visibility: "shown", audience: "reader", clueIds: ["ink"] }),
  beat("crossing", "s2", { role: "suspect-introduced", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    suspectIds: ["harbourmaster", "clerk"] }),
  beat("crossing", "s2", { role: "red-herring-planted", weight: 1,
    visibility: "misread", audience: "reader-and-cast",
    redHerringIds: ["kettle"] }),
  beat("crossing", "s3", { role: "clue-noticed", weight: 2,
    visibility: "hinted", audience: "cast",
    clueIds: ["rope"], presentIds: ["tom"] }),
  beat("crossing", "s3", { role: "possibility-raised", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    possibilityIds: ["storm", "order"] }),
  beat("crossing", "s4", { role: "investigation", weight: 2,
    visibility: "withheld", audience: "nobody",
    presentIds: ["mara"], stillUnawareIds: ["tom"],
    openSubQuestionIds: ["licence"] }),
  beat("crossing", "s5", { role: "suspicion-raised", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    suspectIds: ["clerk"] }),
  beat("crossing", "s5", { role: "red-herring-pursued", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    redHerringIds: ["kettle"] }),
  beat("crossing", "s6", { role: "suspect-cleared", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    suspectIds: ["clerk"], clearedSuspectIds: ["clerk"] }),
  beat("crossing", "s6", { role: "possibility-eliminated",
    weight: 2, visibility: "shown", audience: "reader-and-cast",
    possibilityIds: ["storm"],
    eliminatedPossibilityIds: ["storm"] }),
  beat("crossing", "s7", { role: "clue-interpreted", weight: 3,
    visibility: "shown", audience: "reader-and-cast",
    reliability: "corroborated", clueIds: ["ink", "rope"] }),
  beat("crossing", "s8", { role: "full-answer", weight: 3,
    visibility: "shown", audience: "reader-and-cast",
    reliability: "corroborated",
    suspectIds: ["harbourmaster"], possibilityIds: ["order"],
    presentIds: ["mara", "tom"], learnerIds: ["tom"],
    presentBeatIds: ["present-signing"],
    openSubQuestionIds: ["order", "unsent-sub"] }),
  beat("crossing", "s9", { role: "answer-consequence", weight: 2,
    visibility: "ambiguous", audience: "reader-and-cast",
    presentBeatIds: ["present-staying"],
    openSubQuestionIds: ["order"] }),
  beat("crossing", "s9", { role: "echo", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("bell", "s2", { role: "question-posed", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("bell", "s4", { role: "red-herring-planted", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    redHerringIds: ["bell-tone"] }),
  beat("bell", "s6", { role: "investigation", weight: 1,
    visibility: "withheld", audience: "nobody" }),
  beat("kettle", "s5", { role: "full-answer", weight: 2,
    visibility: "shown", audience: "cast",
    suspectIds: ["tom"], learnerIds: ["tom"] }),
  beat("kettle", "s9", { role: "echo", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("letter", "s1", { role: "question-posed", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("letter", "s2", { role: "clue-planted", weight: 2,
    visibility: "shown", audience: "reader",
    clueIds: ["letter-seal"] }),
  beat("letter", "s3", { role: "clue-interpreted", weight: 2,
    visibility: "shown", audience: "reader",
    clueIds: ["letter-seal"] }),
  beat("quiet", "s1", { role: "question-posed", weight: 1,
    visibility: "hinted", audience: "reader-and-cast" }),
  beat("quiet", "s2", { role: "full-answer", weight: 3,
    visibility: "shown", audience: "reader-and-cast",
    learnerIds: ["mara", "tom"] }),
  beat("quiet", "s3", { role: "answer-consequence", weight: 1,
    visibility: "ambiguous", audience: "reader-and-cast" }),
  beat("old", "s3", { role: "full-answer", weight: 2,
    visibility: "shown", audience: "reader-and-cast" }),
  beat("old", "s3", { role: "answer-consequence", weight: 1,
    visibility: "ambiguous", audience: "reader-and-cast" }),
  beat("debt", "s5", { role: "false-answer", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    possibilityIds: ["brother"] }),
  beat("debt", "s6", { role: "partial-answer", weight: 3,
    visibility: "shown", audience: "cast",
    reliability: "partial", learnerIds: ["mara"],
    openSubQuestionIds: ["debt-sub"] }),
  beat("debt", "s8", { role: "partial-answer", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    reliability: "contested" }),
  beat("storm", "s1", { role: "question-posed", weight: 1,
    visibility: "hinted", audience: "reader" }),
  beat("storm", "s2", { role: "clue-planted", weight: 1,
    visibility: "hinted", audience: "reader",
    clueIds: ["pier-post"] }),
  beat("rumour", "s3", { role: "question-posed", weight: 1,
    visibility: "hinted", audience: "reader-and-cast" }),
  beat("alibi", "s4", { role: "possibility-raised", weight: 2,
    visibility: "shown", audience: "reader-and-cast",
    possibilityIds: ["alibi-possibility"] }),
  beat("alibi", "s6", { role: "false-answer", weight: 2,
    visibility: "misread", audience: "reader-and-cast",
    suspectIds: ["clerk"] }),
];

const fixture = () =>
  analyzeMysteries(fixtureDefinitions(), fixtureBeats(), sections9());

describe("vocabularies", () => {
  it("every vocab id has exactly one def, in order", () => {
    const pairs = [
      [MYSTERY_KINDS, MYSTERY_KIND_DEFS],
      [MYSTERY_STATUSES, MYSTERY_STATUS_DEFS],
      [MYSTERY_SCOPES, MYSTERY_SCOPE_DEFS],
      [MYSTERY_BEAT_ROLES, MYSTERY_BEAT_ROLE_DEFS],
      [MYSTERY_VISIBILITIES, MYSTERY_VISIBILITY_DEFS],
      [MYSTERY_AUDIENCES, MYSTERY_AUDIENCE_DEFS],
      [MYSTERY_RELIABILITIES, MYSTERY_RELIABILITY_DEFS],
      [MYSTERY_DERIVED_STATES, MYSTERY_DERIVED_STATE_DEFS],
      [MYSTERY_ANSWER_SHAPES, MYSTERY_ANSWER_SHAPE_DEFS],
      [MYSTERY_INVESTIGATIONS, MYSTERY_INVESTIGATION_DEFS],
      [MYSTERY_VISIBILITY_CLASSES, MYSTERY_VISIBILITY_CLASS_DEFS],
      [MYSTERY_AFTERMATHS, MYSTERY_AFTERMATH_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id)).toEqual([...ids]);
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(MYSTERY_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...MYSTERY_WEIGHTS]);
  });

  it("role groups partition the specified roles", () => {
    const grouped = [
      ...MYSTERY_QUESTION_ROLES, ...MYSTERY_CLUE_ROLES,
      ...MYSTERY_SUSPECT_ROLES, ...MYSTERY_POSSIBILITY_ROLES,
      ...MYSTERY_RED_HERRING_ROLES,
      ...MYSTERY_INVESTIGATION_ROLES,
      ...MYSTERY_FALSE_ANSWER_ROLES, ...MYSTERY_ANSWER_ROLES,
      ...MYSTERY_AFTERMATH_ROLES,
    ];
    expect([...grouped].sort()).toEqual(
      MYSTERY_BEAT_ROLES.filter((r) => r !== "unspecified").sort());
    expect([...MYSTERY_PARTIAL_ANSWER_ROLES,
      ...MYSTERY_FULL_ANSWER_ROLES].sort())
      .toEqual([...MYSTERY_ANSWER_ROLES].sort());
    expect([...MYSTERY_INQUIRY_ROLES].sort()).toEqual([
      ...MYSTERY_CLUE_ROLES, ...MYSTERY_SUSPECT_ROLES,
      ...MYSTERY_POSSIBILITY_ROLES, ...MYSTERY_RED_HERRING_ROLES,
      ...MYSTERY_INVESTIGATION_ROLES,
    ].sort());
    for (const role of MYSTERY_PRESENT_LINK_ROLES) {
      expect(MYSTERY_AFTERMATH_ROLES).toContain(role);
    }
  });

  it("by-id lookups resolve and miss cleanly", () => {
    expect(mysteryKindById("whodunit")?.name).toBe("Whodunit");
    expect(mysteryStatusById("deliberately-unanswered")?.name)
      .toBe("Deliberately unanswered");
    expect(mysteryScopeById("family")?.name).toBe("Family");
    expect(mysteryBeatRoleById("red-herring-exposed")?.name)
      .toBe("Red herring exposed");
    expect(mysteryVisibilityById("misread")?.name).toBe("Misread");
    expect(mysteryAudienceById("nobody")?.name).toBe("Nobody");
    expect(mysteryReliabilityById("contested")?.name).toBe("Contested");
    expect(mysteryDerivedStateById("false-answer-standing")?.name)
      .toBe("False answer standing");
    expect(mysteryAnswerShapeById("terminal-answer")?.name)
      .toBe("Terminal answer");
    expect(mysteryInvestigationById("long-investigation")?.name)
      .toBe("Long investigation");
    expect(mysteryVisibilityClassById("layered")?.name).toBe("Layered");
    expect(mysteryAftermathById("unabsorbed")?.name).toBe("Unabsorbed");
    expect(mysteryKindById("nope")).toBeNull();
    expect(clampMysteryWeight(3)).toBe(3);
    expect(clampMysteryWeight(0)).toBeNull();
    expect(clampMysteryWeight("2")).toBeNull();
    expect(MAX_MYSTERIES).toBeGreaterThan(0);
    expect(MAX_MYSTERY_LINKS).toBeGreaterThan(0);
    expect(DEFAULT_MYSTERY_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_MYSTERY_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_MYSTERY_ANSWER_CLUSTER_SECTIONS).toBe(1);
    expect(MYSTERY_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(mysterySegmentOf(0, 9)).toBe(0);
    expect(mysterySegmentOf(4, 9)).toBe(1);
    expect(mysterySegmentOf(8, 9)).toBe(2);
  });
});

describe("sanitize / upsert", () => {
  it("definition sanitize cleans and defaults", () => {
    const d = sanitizeMysteryDefinition({
      id: " x ", name: "  The   question ", kind: "bogus",
      status: "deliberately-unanswered", targetAnswerPosition: 1.5,
      declaredClueIds: ["a", "a", " ", 3], archived: "yes",
    });
    expect(d?.id).toBe("x");
    expect(d?.name).toBe("The question");
    expect(d?.kind).toBe("unspecified");
    expect(d?.status).toBe("deliberately-unanswered");
    expect(d?.targetAnswerPosition).toBeNull();
    expect(d?.declaredClueIds).toEqual(["a"]);
    expect(d?.archived).toBe(false);
    expect(sanitizeMysteryDefinition({ id: "x" })).toBeNull();
    expect(sanitizeMysteryDefinition(null)).toBeNull();
    expect(sanitizeMysteryDefinition({
      id: "y", name: "Y", targetAnswerPosition: 0.456,
    })?.targetAnswerPosition).toBe(0.46);
  });

  it("definition list dedupes by id, later wins", () => {
    const list = sanitizeMysteryDefinitions([
      { id: "a", name: "A" }, { id: "b", name: "B" },
      { id: "a", name: "A2" }, "junk",
    ]);
    expect(list.map((d) => d.name)).toEqual(["B", "A2"]);
    expect(sanitizeMysteryDefinitions("nope")).toEqual([]);
  });

  it("upsert/remove/status are pure", () => {
    const base = fixtureDefinitions();
    const added = upsertMysteryDefinition(base,
      { id: "new", name: "New question" });
    expect(added.ok).toBe(true);
    expect(added.definitions).toHaveLength(base.length + 1);
    expect(base).toHaveLength(11);
    expect(upsertMysteryDefinition(base, { id: "x" }).ok).toBe(false);
    expect(removeMysteryDefinition(base, "bell")
      .some((d) => d.id === "bell")).toBe(false);
    expect(mysteryDefinitionById(base, "bell")?.kind).toBe("secret");
    const moved = setMysteryStatus(base, "bell", "deferred");
    expect(moved.ok).toBe(true);
    expect(mysteryDefinitionById(moved.definitions, "bell")?.status)
      .toBe("deferred");
    expect(setMysteryStatus(base, "ghost", "deferred").ok).toBe(false);
  });

  it("declared fields checklist and search", () => {
    const crossing = fixtureDefinitions()[0] as MysteryDefinition;
    const fields = mysteryDeclaredFields(crossing);
    expect(fields.declared).toContain("centralQuestion");
    expect(fields.declared).toContain("clues");
    expect(fields.declared).toContain("suspects");
    expect(fields.declared).toContain("possibilities");
    expect(fields.declared).toContain("redHerrings");
    expect(fields.declared).toContain("trueAnswer");
    expect(fields.declared).toContain("knowers");
    expect(fields.declared).toContain("links");
    expect(fields.declared.length + fields.missing.length)
      .toBe(MYSTERY_DECLARED_FIELDS.length);
    const bare = definition({ id: "bare", name: "Bare" });
    expect(mysteryDeclaredFields(bare).declared).toEqual([]);
    expect(searchMysteryDefinitions(fixtureDefinitions(), "crossing")
      .map((d) => d.id)).toEqual(["crossing"]);
    expect(searchMysteryDefinitions(fixtureDefinitions(), ""))
      .toHaveLength(11);
    expect(mysteryNameKey("  The   Question ")).toBe("the question");
  });

  it("sections sanitize with duplicates reported", () => {
    const out = sanitizeMysterySections([
      { id: "s1", title: "One", wordCount: 10 },
      { id: "s1", title: "Dup" }, { title: "no id" }, "junk",
      { id: "s2", wordCount: -5 },
    ]);
    expect(out.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(out.duplicateIds).toEqual(["s1"]);
    expect(out.dropped).toBe(2);
    expect(out.sections[1]?.wordCount).toBeNull();
    expect(sanitizeMysterySection({})).toBeNull();
    expect(mysterySectionsFromSections([{ id: "a" }])).toHaveLength(1);
  });

  it("beats sanitize, dedupe, upsert, prune", () => {
    const b = sanitizeMysteryBeat({
      mysteryId: "crossing", sectionId: "s1", role: "bogus",
      visibility: "shown", weight: 9, clueIds: ["ink", "ink"],
    });
    expect(b?.role).toBe("unspecified");
    expect(b?.weight).toBe(2);
    expect(b?.clueIds).toEqual(["ink"]);
    expect(sanitizeMysteryBeat({ mysteryId: "x" })).toBeNull();
    const beats = sanitizeMysteryBeats([
      { mysteryId: "a", sectionId: "s1", role: "question-posed",
        weight: 1 },
      { mysteryId: "a", sectionId: "s1", role: "question-posed",
        weight: 3 },
      "junk",
    ]);
    expect(beats).toHaveLength(1);
    expect(beats[0]?.weight).toBe(3);
    expect(mysteryBeatKey("a", "s1", "question-posed"))
      .toBe("a\ns1\nquestion-posed");
    const up = upsertMysteryBeat(beats,
      { mysteryId: "a", sectionId: "s2", role: "echo" });
    expect(up.ok).toBe(true);
    expect(up.beats).toHaveLength(2);
    expect(mysteryBeatFor(up.beats, "a", "s2", "echo")?.role)
      .toBe("echo");
    expect(mysteryBeatsForMystery(up.beats, "a")).toHaveLength(2);
    expect(mysteryBeatsForSection(up.beats, "s1")).toHaveLength(1);
    expect(removeMysteryBeat(up.beats, "a", "s2", "echo"))
      .toHaveLength(1);
    const pruned = pruneMysteryBeats(
      [...fixtureBeats(), beat("ghost", "s1"), beat("bell", "s99")],
      fixtureDefinitions(), sections9());
    expect(pruned.dropped).toHaveLength(2);
    expect(pruned.beats).toHaveLength(fixtureBeats().length);
  });
});

describe("classifiers", () => {
  it("deriveMysteryState precedence", () => {
    const base = {
      hasQuestion: false, hasInquiry: false,
      hasFalseAnswer: false, hasPartialAnswer: false,
      hasFullAnswer: false, hasAftermath: false, beatCount: 1,
    };
    expect(deriveMysteryState({ ...base, beatCount: 0 }))
      .toBe("unplaced");
    expect(deriveMysteryState(base)).toBe("touched");
    expect(deriveMysteryState({ ...base, hasQuestion: true }))
      .toBe("posed-only");
    expect(deriveMysteryState({
      ...base, hasQuestion: true, hasAftermath: true,
    })).toBe("consequence-without-answer");
    expect(deriveMysteryState({
      ...base, hasAftermath: true, hasInquiry: true,
    })).toBe("investigating");
    expect(deriveMysteryState({
      ...base, hasInquiry: true, hasFalseAnswer: true,
    })).toBe("false-answer-standing");
    expect(deriveMysteryState({
      ...base, hasFalseAnswer: true, hasPartialAnswer: true,
    })).toBe("partially-answered");
    expect(deriveMysteryState({
      ...base, hasPartialAnswer: true, hasFullAnswer: true,
    })).toBe("answered");
    expect(deriveMysteryState({
      ...base, hasFullAnswer: true, hasAftermath: true,
    })).toBe("answered-with-aftermath");
  });

  it("answer shape thirds and terminal", () => {
    const at = (answerIndex: number | null, beatCount = 1) =>
      classifyMysteryAnswerShape(
        { sectionCount: 9, beatCount, answerIndex });
    expect(at(null, 0)).toBe("unplaced");
    expect(at(null)).toBe("unanswered");
    expect(at(0)).toBe("early-answer");
    expect(at(4)).toBe("mid-answer");
    expect(at(7)).toBe("late-answer");
    expect(at(8)).toBe("terminal-answer");
  });

  it("investigation span thresholds", () => {
    const span = (firstInquiryIndex: number | null,
      answerIndex: number | null) => classifyMysteryInvestigation({
        sectionCount: 9, beatCount: 2, firstInquiryIndex, answerIndex });
    expect(classifyMysteryInvestigation({
      sectionCount: 9, beatCount: 0,
      firstInquiryIndex: null, answerIndex: null })).toBe("unplaced");
    expect(span(0, null)).toBe("unanswered");
    expect(span(null, 4)).toBe("immediate");
    expect(span(6, 4)).toBe("immediate");
    expect(span(2, 4)).toBe("compact");
    expect(span(1, 4)).toBe("extended");
    expect(span(0, 7)).toBe("long-investigation");
  });

  it("visibility class balance", () => {
    const cls = (shownCount: number, hintedCount: number,
      withheldCount: number, beatCount = 3) =>
      classifyMysteryVisibility(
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
      classifyMysteryAftermath({
        sectionCount: 9, beatCount: 2, answerIndex: 2,
        firstAftermathIndex: first, lastAftermathIndex: last });
    expect(classifyMysteryAftermath({
      sectionCount: 9, beatCount: 0, answerIndex: null,
      firstAftermathIndex: null, lastAftermathIndex: null }))
      .toBe("unplaced");
    expect(classifyMysteryAftermath({
      sectionCount: 9, beatCount: 1, answerIndex: null,
      firstAftermathIndex: null, lastAftermathIndex: null }))
      .toBe("unanswered");
    expect(after(null, null)).toBe("unabsorbed");
    expect(after(3, 3)).toBe("immediate");
    expect(after(4, 5)).toBe("gradual");
    expect(after(5, 8)).toBe("long-tail");
  });
});

describe("tracks", () => {
  it("crossing: long investigation, layered, answer timing", () => {
    const track = mysteryTrackFor(fixture(), "crossing");
    expect(track?.state).toBe("answered-with-aftermath");
    expect(track?.answerShape).toBe("late-answer");
    expect(track?.investigation).toBe("long-investigation");
    expect(track?.visibilityClass).toBe("layered");
    expect(track?.aftermath).toBe("immediate");
    expect(track?.statusMismatch).toBe(false);
    expect(track?.beatCount).toBe(15);
    expect(track?.questionCount).toBe(1);
    expect(track?.clueCount).toBe(3);
    expect(track?.suspectCount).toBe(3);
    expect(track?.possibilityCount).toBe(2);
    expect(track?.redHerringCount).toBe(2);
    expect(track?.investigationCount).toBe(1);
    expect(track?.answerCount).toBe(1);
    expect(track?.aftermathCount).toBe(2);
    expect(track?.firstAnswerIndex).toBe(7);
    expect(track?.firstAnswerPosition).toBe(0.88);
    expect(track?.placementDelta).toBe(0.13);
    expect(track?.questionToAnswerSections).toBe(7);
    expect(track?.questionToAnswerShare).toBe(0.875);
    expect(track?.questionToAnswerWords).toBe(700);
    expect(track?.firstClueToAnswerSections).toBe(7);
    expect(track?.lastClueBeforeAnswerIndex).toBe(6);
    expect(track?.lastClueToAnswerSections).toBe(1);
    expect(track?.answerToAftermathSections).toBe(1);
    expect(track?.aftermathTailSections).toBe(1);
    expect(track?.firstReaderShownIndex).toBe(0);
    expect(track?.firstCastShownIndex).toBe(1);
    expect(track?.readerCastKnowledgeGap).toBe(1);
    expect(track?.nobodyAudienceCount).toBe(1);
    expect(track?.answerVisibility).toBe("shown");
    expect(track?.answerAudience).toBe("reader-and-cast");
    expect(track?.answerReliability).toBe("corroborated");
    expect(track?.heaviestBeatIndex).toBe(6);
    expect(track?.heaviestBeatIsAnswer).toBe(false);
  });

  it("crossing: declared versus placed apparatus", () => {
    const track = mysteryTrackFor(fixture(), "crossing");
    expect(track?.declaredClueIds).toEqual(["ink", "ledger", "rope"]);
    expect(track?.placedClueIds).toEqual(["ink", "rope"]);
    expect(track?.unplacedDeclaredClueIds).toEqual(["ledger"]);
    expect(track?.undeclaredPlacedClueIds).toEqual([]);
    expect(track?.cluePlacementShare).toBe(0.6667);
    const ink = track?.clues.find((c) => c.entityId === "ink");
    expect(ink?.declared).toBe(true);
    expect(ink?.firstTaggedIndex).toBe(0);
    expect(ink?.lastTaggedIndex).toBe(6);
    expect(ink?.beatCount).toBe(2);
    expect(ink?.taggedBeforeAnswer).toBe(true);
    expect(ink?.resolutionIndex).toBeNull();
    const ledger = track?.clues.find((c) => c.entityId === "ledger");
    expect(ledger?.beatCount).toBe(0);
    expect(ledger?.firstTaggedIndex).toBeNull();
    expect(track?.introducedSuspectIds)
      .toEqual(["clerk", "harbourmaster"]);
    expect(track?.suspectedIds).toEqual(["clerk"]);
    expect(track?.clearedSuspectIds).toEqual(["clerk"]);
    expect(track?.unclearedSuspectIds)
      .toEqual(["ferryman", "harbourmaster"]);
    expect(track?.unplacedDeclaredSuspectIds).toEqual(["ferryman"]);
    const clerk = track?.suspects.find((s) => s.entityId === "clerk");
    expect(clerk?.resolutionIndex).toBe(5);
    expect(clerk?.resolutionCount).toBe(1);
    expect(track?.raisedPossibilityIds).toEqual(["order", "storm"]);
    expect(track?.eliminatedPossibilityIds).toEqual(["storm"]);
    expect(track?.remainingPossibilityIds)
      .toEqual(["accident", "order"]);
    expect(track?.plantedRedHerringIds).toEqual(["kettle"]);
    expect(track?.pursuedRedHerringIds).toEqual(["kettle"]);
    expect(track?.exposedRedHerringIds).toEqual([]);
    expect(track?.unexposedRedHerringIds)
      .toEqual(["bell-note", "kettle"]);
    expect(track?.trueSuspectsAtFullAnswerIds)
      .toEqual(["harbourmaster"]);
    expect(track?.truePossibilitiesAtFullAnswerIds).toEqual(["order"]);
    expect(track?.trueSuspectsClearedIds).toEqual([]);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("declared-clues-unplaced");
    expect(codes).toContain("red-herrings-unexposed");
    expect(codes).toContain("suspects-uncleared-at-answer");
  });

  it("crossing: knowledge, sub-questions, present-beat links", () => {
    const track = mysteryTrackFor(fixture(), "crossing");
    expect(track?.declaredKnowerIds).toEqual(["harbourmaster"]);
    expect(track?.declaredUnawareIds).toEqual(["tom"]);
    expect(track?.investigatorIds)
      .toEqual(["ghost-investigator", "mara"]);
    expect(track?.concealersNotKnowersIds).toEqual(["clerk"]);
    expect(track?.unawareWhoLearnIds).toEqual(["tom"]);
    expect(track?.unawareNeverLearnIds).toEqual([]);
    expect(track?.undeclaredLearnerIds).toEqual([]);
    expect(track?.absentInvestigatorIds).toEqual(["ghost-investigator"]);
    const tom = track?.knowledge.find((k) => k.personId === "tom");
    expect(tom?.firstLearnIndex).toBe(7);
    expect(tom?.presentAtAnswer).toBe(true);
    expect(tom?.lastStillUnawareIndex).toBe(3);
    const mara = track?.knowledge.find((k) => k.personId === "mara");
    expect(mara?.isInvestigator).toBe(true);
    expect(track?.openAtAnswerSubQuestionIds)
      .toEqual(["order", "unsent-sub"]);
    expect(track?.subQuestionsCarriedPastAnswerIds).toEqual(["order"]);
    expect(track?.declaredSubQuestionsAbsentAtAnswerIds)
      .toEqual(["licence"]);
    expect(track?.undeclaredSubQuestionsAtAnswerIds)
      .toEqual(["unsent-sub"]);
    expect(track?.declaredPresentBeatIds).toEqual(["present-signing"]);
    expect(track?.beatPresentBeatIds)
      .toEqual(["present-signing", "present-staying"]);
    expect(track?.presentLinksBeforeAnswer).toBe(0);
    expect(track?.presentLinksAtAnswer).toBe(1);
    expect(track?.presentLinksAfterAnswer).toBe(1);
    expect(track?.presentLinkRoleCount).toBe(1);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("sub-questions-carried-past-answer");
    expect(codes).toContain("concealer-not-knower");
    expect(codes).toContain("investigator-absent");
    expect(codes).toContain("reader-cast-knowledge-gap");
  });

  it("bell: deliberately unanswered, herring unexposed", () => {
    const track = mysteryTrackFor(fixture(), "bell");
    expect(track?.state).toBe("investigating");
    expect(track?.answerShape).toBe("unanswered");
    expect(track?.investigation).toBe("unanswered");
    expect(track?.visibilityClass).toBe("hinted-and-withheld");
    expect(track?.statusMismatch).toBe(false);
    expect(track?.placedRedHerringIds).toEqual(["bell-tone"]);
    expect(track?.unexposedRedHerringIds).toEqual(["bell-tone"]);
    expect(track?.firstReaderShownIndex).toBeNull();
    expect(track?.notes.map((n) => n.code))
      .not.toContain("investigating-unanswered");
  });

  it("kettle: immediate cast-only answer, long tail", () => {
    const track = mysteryTrackFor(fixture(), "kettle");
    expect(track?.state).toBe("answered-with-aftermath");
    expect(track?.answerShape).toBe("mid-answer");
    expect(track?.investigation).toBe("immediate");
    expect(track?.aftermath).toBe("long-tail");
    expect(track?.questionToAnswerSections).toBeNull();
    expect(track?.firstCastShownIndex).toBe(4);
    expect(track?.firstReaderShownIndex).toBeNull();
    expect(track?.readerCastKnowledgeGap).toBeNull();
    expect(track?.undeclaredPlacedSuspectIds).toEqual(["tom"]);
    expect(track?.notes.map((n) => n.code))
      .toContain("cast-knows-reader-does-not");
  });

  it("letter reader-only; quiet compact early; rumour posed", () => {
    const analysis = fixture();
    const letter = mysteryTrackFor(analysis, "letter");
    expect(letter?.state).toBe("investigating");
    expect(letter?.cluePlacementShare).toBe(1);
    expect(letter?.firstReaderShownIndex).toBe(1);
    expect(letter?.firstCastShownIndex).toBeNull();
    const quiet = mysteryTrackFor(analysis, "quiet");
    expect(quiet?.state).toBe("answered-with-aftermath");
    expect(quiet?.answerShape).toBe("early-answer");
    expect(quiet?.investigation).toBe("compact");
    expect(quiet?.questionToAnswerSections).toBe(1);
    expect(quiet?.questionToAnswerWords).toBe(100);
    expect(quiet?.undeclaredLearnerIds).toEqual(["mara", "tom"]);
    const rumour = mysteryTrackFor(analysis, "rumour");
    expect(rumour?.state).toBe("posed-only");
    expect(rumour?.notes.map((n) => n.code))
      .toContain("posed-never-investigated");
  });

  it("debt: false then partial, cast before reader, unabsorbed", () => {
    const track = mysteryTrackFor(fixture(), "debt");
    expect(track?.state).toBe("partially-answered");
    expect(track?.falseAnswerCount).toBe(1);
    expect(track?.partialAnswerCount).toBe(2);
    expect(track?.fullAnswerCount).toBe(0);
    expect(track?.aftermath).toBe("unabsorbed");
    expect(track?.falseAnswersBeforeAnswer).toBe(1);
    expect(track?.firstCastShownIndex).toBe(5);
    expect(track?.firstReaderShownIndex).toBe(7);
    expect(track?.readerCastKnowledgeGap).toBe(-2);
    expect(track?.openAtAnswerSubQuestionIds).toEqual(["debt-sub"]);
    expect(track?.subQuestionsCarriedPastAnswerIds).toEqual([]);
    expect(track?.remainingPossibilityIds)
      .toEqual(["brother", "cousin"]);
  });

  it("alibi false standing; planned, discarded, dormant tracks", () => {
    const analysis = fixture();
    const alibi = mysteryTrackFor(analysis, "alibi");
    expect(alibi?.state).toBe("false-answer-standing");
    expect(alibi?.answerShape).toBe("unanswered");
    expect(alibi?.notes.map((n) => n.code))
      .toContain("false-answer-standing");
    const second = mysteryTrackFor(analysis, "second");
    expect(second?.state).toBe("unplaced");
    expect(second?.visibilityClass).toBe("unplaced");
    expect(second?.meanWeight).toBeNull();
    expect(second?.weightDirection).toBe("none");
    const old = mysteryTrackFor(analysis, "old");
    expect(old?.state).toBe("answered-with-aftermath");
    expect(old?.archived).toBe(true);
    expect(old?.notes.map((n) => n.code))
      .toContain("discarded-but-answered");
    const storm = mysteryTrackFor(analysis, "storm");
    expect(storm?.state).toBe("investigating");
    expect(storm?.sectionsAfterLastBeat).toBe(7);
    expect(storm?.notes.map((n) => n.code))
      .toContain("dormant-mystery");
    expect(mysteryTrackFor(analysis, "ghost")).toBeNull();
  });

  it("status mismatch is described, not corrected", () => {
    const analysis = analyzeMysteries(
      [definition({ id: "a", name: "A",
          status: "deliberately-unanswered" }),
        definition({ id: "b", name: "B", status: "answered" })],
      [beat("a", "s1", { role: "full-answer",
        visibility: "shown", audience: "reader" })],
      sections9());
    expect(mysteryTrackFor(analysis, "a")?.statusMismatch).toBe(true);
    expect(mysteryTrackFor(analysis, "b")?.statusMismatch).toBe(true);
    expect(mysteryTrackFor(analysis, "a")?.declaredStatus)
      .toBe("deliberately-unanswered");
  });

  it("inquiry, clues, and false answers after the answer", () => {
    const analysis = analyzeMysteries(
      [definition({ id: "a", name: "A", status: "answered",
          declaredClueIds: ["late-clue"] })],
      [beat("a", "s2", { role: "full-answer", visibility: "shown",
          audience: "reader-and-cast" }),
        beat("a", "s4", { role: "investigation",
          visibility: "withheld", audience: "nobody",
          stillUnawareIds: ["tom"] }),
        beat("a", "s5", { role: "false-answer",
          visibility: "misread", audience: "cast" }),
        beat("a", "s6", { role: "clue-planted",
          visibility: "shown", audience: "reader",
          clueIds: ["late-clue"] })],
      sections9());
    const track = mysteryTrackFor(analysis, "a");
    expect(track?.inquiryAfterAnswerCount).toBe(2);
    expect(track?.clueAfterAnswerCount).toBe(1);
    expect(track?.falseAnswersAfterAnswer).toBe(1);
    expect(track?.stillUnawareAfterAnswerIds).toEqual(["tom"]);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("inquiry-after-answer");
    expect(codes).toContain("clue-after-answer");
    expect(codes).toContain("false-answer-after-answer");
    expect(codes).toContain("still-unaware-after-answer");
  });

  it("true answer cleared or eliminated is reported", () => {
    const analysis = analyzeMysteries(
      [definition({ id: "a", name: "A",
          declaredSuspectIds: ["mara"],
          declaredPossibilityIds: ["accident"],
          trueAnswerSuspectIds: ["mara"],
          trueAnswerPossibilityIds: ["accident"] })],
      [beat("a", "s2", { role: "clue-interpreted",
          visibility: "shown", audience: "reader-and-cast",
          clearedSuspectIds: ["mara"],
          eliminatedPossibilityIds: ["accident"] })],
      sections9());
    const track = mysteryTrackFor(analysis, "a");
    expect(track?.clearedSuspectIds).toEqual(["mara"]);
    expect(track?.eliminatedPossibilityIds).toEqual(["accident"]);
    expect(track?.trueSuspectsClearedIds).toEqual(["mara"]);
    expect(track?.truePossibilitiesEliminatedIds).toEqual(["accident"]);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("true-suspect-cleared");
    expect(codes).toContain("true-possibility-eliminated");
  });

  it("red herring exposed by role; undeclared apparatus placed", () => {
    const analysis = analyzeMysteries(
      [definition({ id: "a", name: "A" })],
      [beat("a", "s1", { role: "red-herring-planted",
          redHerringIds: ["trail"] }),
        beat("a", "s3", { role: "red-herring-exposed",
          redHerringIds: ["trail"] }),
        beat("a", "s3", { role: "clue-planted",
          clueIds: ["found-clue"] })],
      sections9());
    const track = mysteryTrackFor(analysis, "a");
    expect(track?.exposedRedHerringIds).toEqual(["trail"]);
    expect(track?.unexposedRedHerringIds).toEqual([]);
    expect(track?.undeclaredPlacedRedHerringIds).toEqual(["trail"]);
    expect(track?.undeclaredPlacedClueIds).toEqual(["found-clue"]);
    expect(track?.redHerrings[0]?.resolutionIndex).toBe(2);
    expect(track?.notes.map((n) => n.code))
      .toContain("undeclared-clues-placed");
  });

  it("gaps, returns, runs, segments, weight direction", () => {
    const track = mysteryTrackFor(fixture(), "crossing");
    expect(track?.longestGap).toBe(0);
    expect(track?.returns).toEqual([]);
    expect(track?.runs.map((r) => r.length)).toEqual([9]);
    expect(track?.segments.map((s) => s.beatCount)).toEqual([6, 5, 4]);
    expect(track?.coverage).toBe(1);
    expect(track?.finalVisibility).toBe("hinted");
    expect(track?.visibilityTransitions.length).toBeGreaterThan(0);
    const sparse = analyzeMysteries(
      [definition({ id: "a", name: "A" })],
      [beat("a", "s1", { role: "question-posed", weight: 1 }),
        beat("a", "s6", { role: "echo", weight: 3 })],
      sections9());
    const sparseTrack = mysteryTrackFor(sparse, "a");
    expect(sparseTrack?.longestGap).toBe(4);
    expect(sparseTrack?.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 4 }]);
    expect(sparseTrack?.weightDirection).toBe("rising");
    expect(sparseTrack?.state).toBe("consequence-without-answer");
  });

  it("word spans need every section counted", () => {
    const sections = sections9();
    (sections[4] as MysterySectionRef).wordCount = null;
    const analysis = analyzeMysteries(
      fixtureDefinitions(), fixtureBeats(), sections);
    expect(mysteryTrackFor(analysis, "crossing")
      ?.questionToAnswerWords).toBeNull();
    expect(mysteryTrackFor(analysis, "crossing")
      ?.questionToAnswerSections).toBe(7);
  });
});

describe("portfolio", () => {
  it("headline counts, coverage, id lists", () => {
    const analysis = fixture();
    expect(analysis.mysteryCount).toBe(11);
    expect(analysis.activeMysteryCount).toBe(10);
    expect(analysis.archivedMysteryCount).toBe(1);
    expect(analysis.beatCount).toBe(36);
    expect(analysis.danglingBeatCount).toBe(0);
    expect(analysis.taggedSectionCount).toBe(9);
    expect(analysis.coverage).toBe(1);
    expect(analysis.answeredMysteryIds)
      .toEqual(["crossing", "kettle", "quiet", "old"]);
    expect(analysis.partiallyAnsweredMysteryIds).toEqual(["debt"]);
    expect(analysis.falseAnswerStandingMysteryIds).toEqual(["alibi"]);
    expect(analysis.investigatingMysteryIds)
      .toEqual(["bell", "letter", "storm"]);
    expect(analysis.posedOnlyMysteryIds).toEqual(["rumour"]);
    expect(analysis.unansweredMysteryIds)
      .toEqual(["bell", "letter", "storm", "rumour", "alibi"]);
    expect(analysis.declaredDeliberatelyUnansweredMysteryIds)
      .toEqual(["bell"]);
    expect(analysis.immediateMysteryIds)
      .toEqual(["kettle", "old", "debt"]);
    expect(analysis.longInvestigationMysteryIds).toEqual(["crossing"]);
    expect(analysis.unabsorbedMysteryIds).toEqual(["debt"]);
    expect(analysis.readerOnlyMysteryIds).toEqual(["letter"]);
    expect(analysis.castOnlyMysteryIds).toEqual(["kettle"]);
    expect(analysis.redHerringMysteryIds).toEqual(["crossing", "bell"]);
    expect(analysis.unexposedRedHerringMysteryIds)
      .toEqual(["crossing", "bell"]);
    expect(analysis.clearedSuspectMysteryIds).toEqual(["crossing"]);
    expect(analysis.openSubQuestionAtAnswerMysteryIds)
      .toEqual(["crossing", "debt"]);
    expect(analysis.firstAnswerIndex).toBe(1);
    expect(analysis.lastAnswerIndex).toBe(7);
  });

  it("mixes count definitions, beats, and tracks separately", () => {
    const analysis = fixture();
    expect(analysis.kindMix.find((m) => m.id === "whodunit")?.count)
      .toBe(2);
    expect(analysis.statusMix.find((m) => m.id === "answered")?.count)
      .toBe(3);
    expect(analysis.roleMix.find(
      (m) => m.id === "question-posed")?.count).toBe(6);
    expect(analysis.roleMix.find(
      (m) => m.id === "clue-planted")?.count).toBe(3);
    expect(analysis.stateMix.find(
      (m) => m.id === "answered-with-aftermath")?.count).toBe(4);
    const total = analysis.roleMix.reduce((s, m) => s + m.count, 0);
    expect(total).toBe(36);
  });

  it("span stats and answer spacing", () => {
    const analysis = fixture();
    expect(analysis.spanStats.spans).toEqual([1, 7]);
    expect(analysis.spanStats.medianSpan).toBe(4);
    expect(analysis.spanStats.meanSpan).toBe(4);
    expect(analysis.answerSpacing.answerIndices).toEqual([1, 2, 4, 5, 7]);
    expect(analysis.answerSpacing.gaps).toEqual([1, 2, 1, 2]);
    expect(analysis.answerSpacing.medianGap).toBe(1.5);
    expect(analysis.answerSpacing.clusteredPairs).toEqual([
      { mysteryAId: "quiet", mysteryBId: "old", gap: 1 },
      { mysteryAId: "kettle", mysteryBId: "debt", gap: 1 },
    ]);
    expect(analysis.answerSpacing.longestAnswerFreeRun).toBe(1);
    expect(analysis.answerSpacing.sectionsBeforeFirstAnswer).toBe(1);
    expect(analysis.answerSpacing.sectionsAfterLastAnswer).toBe(1);
  });

  it("section profiles and segment totals", () => {
    const analysis = fixture();
    const s8 = analysis.sectionProfiles[7];
    expect(s8?.answerMysteryIds).toEqual(["crossing", "debt"]);
    expect(s8?.beatCount).toBe(2);
    expect(analysis.segmentTotals.map((s) => s.beatCount))
      .toEqual([18, 12, 6]);
    expect(analysis.finalSectionMysteryIds).toEqual(["crossing", "kettle"]);
  });

  it("co-occurrence and concentration", () => {
    const analysis = fixture();
    const pair = analysis.cooccurrence.find(
      (c) => c.mysteryAId === "crossing" && c.mysteryBId === "debt");
    expect(pair?.sharedSectionIds).toEqual(["s5", "s6", "s8"]);
    expect(pair?.answerSharedSectionIds).toEqual(["s8"]);
    expect(pair?.inquiryAnswerSharedSectionIds).toEqual(["s6"]);
    expect(pair?.jaccard).toBeGreaterThan(0);
    expect(analysis.concentration.topMysteryId).toBe("crossing");
    expect(analysis.concentration.topShare).toBe(0.4167);
    expect(analysis.concentration.effectiveMysteryCount)
      .toBeGreaterThan(1);
    expect(mysteryConcentration([])).toEqual({
      entropy: 0, effectiveMysteryCount: 0, topMysteryId: null,
      topShare: 0, beatenMysteryCount: 0,
    });
  });

  it("dangling and duplicate beats, duplicate names", () => {
    const analysis = analyzeMysteries(
      [definition({ id: "a", name: "Same" }),
        definition({ id: "b", name: "same" })],
      [beat("a", "s1", { role: "question-posed" }),
        beat("a", "s1", { role: "question-posed", weight: 3 }),
        beat("ghost", "s1", { role: "question-posed" }),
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
    const analysis = analyzeMysteries([], [], []);
    expect(analysis.mysteryCount).toBe(0);
    expect(analysis.coverage).toBe(0);
    expect(analysis.answerSpacing.longestAnswerFreeRun).toBe(0);
    expect(analysis.answerSpacing.answeredCount).toBe(0);
    expect(analysis.firstAnswerIndex).toBeNull();
    expect(analysis.notes).toEqual([]);
  });
});

describe("groups, report, compare", () => {
  it("group profiles by kind, chapter, section kind", () => {
    const byKind = mysteryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "kind");
    const whodunit = byKind.find((g) => g.key === "whodunit");
    expect(whodunit?.mysteryCount).toBe(2);
    expect(whodunit?.beatCount).toBe(17);
    expect(whodunit?.answeredCount).toBe(2);
    expect(whodunit?.meanQuestionToAnswerSpan).toBe(7);
    const byChapter = mysteryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "chapter");
    expect(byChapter.map((g) => g.key).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter.reduce((s, g) => s + g.beatCount, 0)).toBe(36);
    const bySectionKind = mysteryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "sectionKind");
    expect(bySectionKind.find((g) => g.key === "verse")?.beatCount)
      .toBe(3);
    const byStatus = mysteryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "status");
    expect(byStatus.find((g) => g.key === "deliberately-unanswered")
      ?.deliberatelyUnansweredCount).toBe(1);
    const byScope = mysteryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "scope");
    expect(byScope.find((g) => g.key === "character")?.mysteryCount)
      .toBe(3);
  });

  it("report headline mirrors the analysis", () => {
    const report = buildMysteryDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline.mysteryCount).toBe(11);
    expect(report.headline.answeredCount).toBe(4);
    expect(report.headline.partiallyAnsweredCount).toBe(1);
    expect(report.headline.falseAnswerStandingCount).toBe(1);
    expect(report.headline.unansweredCount).toBe(5);
    expect(report.headline.declaredDeliberatelyUnansweredCount).toBe(1);
    expect(report.headline.longInvestigationCount).toBe(1);
    expect(report.headline.readerOnlyCount).toBe(1);
    expect(report.headline.castOnlyCount).toBe(1);
    expect(report.headline.redHerringCount).toBe(2);
    expect(report.headline.unexposedRedHerringCount).toBe(2);
    expect(report.headline.medianQuestionToAnswerSpan).toBe(4);
    expect(report.headline.medianAnswerGap).toBe(1.5);
    expect(report.headline.topMysteryId).toBe("crossing");
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("compare snapshots", () => {
    const before = fixture();
    const after = analyzeMysteries(
      [...fixtureDefinitions(),
        definition({ id: "extra", name: "Extra question" })],
      [...fixtureBeats(),
        beat("bell", "s9", { role: "full-answer",
          visibility: "shown", audience: "reader-and-cast" })],
      sections9());
    const comparison = compareMysteryAnalyses(before, after);
    expect(comparison.addedMysteryIds).toEqual(["extra"]);
    expect(comparison.removedMysteryIds).toEqual([]);
    expect(comparison.beatCountBefore).toBe(36);
    expect(comparison.beatCountAfter).toBe(37);
    expect(comparison.answeredCountBefore).toBe(4);
    expect(comparison.answeredCountAfter).toBe(5);
    const bell = comparison.deltas.find((d) => d.mysteryId === "bell");
    expect(bell?.stateBefore).toBe("investigating");
    expect(bell?.stateAfter).toBe("answered");
    expect(bell?.stateChanged).toBe(true);
    expect(bell?.answerShapeAfter).toBe("terminal-answer");
    expect(bell?.beatCountDelta).toBe(1);
    expect(comparison.deltas[0]?.mysteryId).toBe("bell");
  });

  it("options thresholds are honoured and cleaned", () => {
    const analysis = analyzeMysteries(
      fixtureDefinitions(), fixtureBeats(), sections9(),
      { answerClusterSections: 0, dormantSections: 99,
        returnAbsentSections: Number.NaN });
    expect(analysis.answerSpacing.clusteredPairs).toEqual([]);
    expect(mysteryTrackFor(analysis, "storm")?.notes
      .map((n) => n.code)).not.toContain("dormant-mystery");
  });
});
