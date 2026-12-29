// Comedy depth (descriptive). Pure model only: writer-declared
// comic threads (kind, status, scope, premise/setup/payoff/rule/
// refrain/escalation/target labels, declared setups, payoffs,
// callbacks, props, phrases, performers / targets / knowers /
// unaware / witnesses, intended audience and payoff target),
// writer-tagged beats (setup, plant, misunderstanding,
// escalation, repetition, variation, misdirection, reversal,
// punchline, payoff, callback, tag, reaction, aftermath, echo),
// visibility / audience / recognition per beat, state/shape/
// balance/spacing/visibility/aftermath derivations,
// declared-versus-placed apparatus, knowledge tracks,
// co-occurrence, concentration. Nothing inferred from manuscript
// text; no funniness measure, no verdict on whether a joke
// should be explained, repeated, paid off, or cut.
import { describe, expect, it } from "vitest";
import * as comedyModule from "../src/story/comedyDepth";
import {
  COMEDY_AFTERMATHS, COMEDY_AFTERMATH_DEFS, COMEDY_AFTERMATH_ROLES,
  COMEDY_AUDIENCES, COMEDY_AUDIENCE_DEFS, COMEDY_BALANCES,
  COMEDY_BALANCE_DEFS, COMEDY_BEAT_ROLES, COMEDY_BEAT_ROLE_DEFS,
  COMEDY_CALLBACK_ROLES, COMEDY_DECLARED_FIELDS,
  COMEDY_DERIVED_STATES, COMEDY_DERIVED_STATE_DEFS,
  COMEDY_DEVELOPMENT_ROLES, COMEDY_KINDS, COMEDY_KIND_DEFS,
  COMEDY_KNOWLEDGE_ROLES, COMEDY_PAYOFF_ROLES, COMEDY_PAYOFF_SHAPES,
  COMEDY_PAYOFF_SHAPE_DEFS, COMEDY_PRESENT_LINK_ROLES,
  COMEDY_PUNCHLINE_ROLES, COMEDY_RECOGNITIONS,
  COMEDY_RECOGNITION_DEFS, COMEDY_SCOPES, COMEDY_SCOPE_DEFS,
  COMEDY_SEGMENTS, COMEDY_SETUP_ROLES, COMEDY_SPACING_CLASSES,
  COMEDY_SPACING_CLASS_DEFS, COMEDY_STATUSES, COMEDY_STATUS_DEFS,
  COMEDY_VISIBILITIES, COMEDY_VISIBILITY_CLASSES,
  COMEDY_VISIBILITY_CLASS_DEFS, COMEDY_VISIBILITY_DEFS,
  COMEDY_WEIGHTS, COMEDY_WEIGHT_DEFS,
  DEFAULT_COMEDY_DORMANT_SECTIONS,
  DEFAULT_COMEDY_PAYOFF_CLUSTER_SECTIONS,
  DEFAULT_COMEDY_RETURN_ABSENT_SECTIONS,
  MAX_COMEDIES, MAX_COMEDY_LINKS,
  analyzeComedy, buildComedyDepthReport, clampComedyWeight,
  classifyComedyAftermath, classifyComedyBalance,
  classifyComedyPayoffShape, classifyComedySpacing,
  classifyComedyVisibility, comedyAftermathById, comedyAudienceById,
  comedyBalanceById, comedyBeatFor, comedyBeatKey,
  comedyBeatRoleById, comedyBeatsForComedy, comedyBeatsForSection,
  comedyConcentration, comedyDeclaredFields, comedyDefinitionById,
  comedyDerivedStateById, comedyGroupProfiles, comedyKindById,
  comedyNameKey, comedyPayoffShapeById, comedyRecognitionById,
  comedyScopeById, comedySectionsFromSections, comedySegmentOf,
  comedySpacingClassById, comedyStatusById, comedyTrackFor,
  comedyVisibilityById, comedyVisibilityClassById,
  compareComedyAnalyses, deriveComedyState, pruneComedyBeats,
  removeComedyBeat, removeComedyDefinition, sanitizeComedyBeat,
  sanitizeComedyBeats, sanitizeComedyDefinition,
  sanitizeComedyDefinitions, sanitizeComedySection,
  sanitizeComedySections, searchComedyDefinitions, setComedyStatus,
  upsertComedyBeat, upsertComedyDefinition,
  type ComedyBeat, type ComedyDefinition, type ComedySectionRef,
} from "../src/story/comedyDepth";

const definition = (
  partial: Partial<ComedyDefinition> & { id: string; name: string },
): ComedyDefinition =>
  sanitizeComedyDefinition(partial) as ComedyDefinition;

const sections9 = (): ComedySectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  partial: Partial<ComedyBeat> & { comedyId: string; sectionId: string },
): ComedyBeat => sanitizeComedyBeat(partial) as ComedyBeat;

const mainDefinition = (): ComedyDefinition => definition({
  id: "c1",
  name: "The ladder",
  kind: "running-gag",
  status: "active",
  scope: "duo",
  scopeLabel: "Mara and Tom",
  premiseLabel: "A ladder that only appears when nobody mentions it",
  setupLabel: "Mara hides the ladder; Tom keeps saying everything is fine",
  payoffLabel: "The ladder is finally needed, in front of everyone",
  ruleLabel: "Mentioning the ladder makes it vanish",
  refrainLabel: "Everything is fine",
  escalationLabel: "Each return, the hiding place is worse",
  targetLabel: "Tom's refusal to admit a problem",
  intendedPayoff: "Mara produces the ladder without a word",
  payoffTimingLabel: "the last night",
  intendedAudience: "reader-and-cast",
  stakes: "Tom has to admit he needed help",
  whatChangesWhenPaid: "Fine stops meaning fine",
  targetPayoffPosition: 0.75,
  declaredSetupIds: ["setup-ladder", "setup-fine"],
  declaredPayoffIds: ["payoff-ladder"],
  declaredCallbackIds: ["callback-fine"],
  declaredPropIds: ["prop-ladder"],
  declaredPhraseIds: ["phrase-fine"],
  performerIds: ["mara"],
  targetIds: ["tom"],
  knowerIds: ["mara"],
  unawareIds: ["tom", "gran"],
  witnessIds: ["gran"],
  linkedPresentBeatIds: ["climax-1"],
  linkedForeshadowIds: ["foreshadow-1"],
});

const mainBeats = (): ComedyBeat[] => [
  beat({ comedyId: "c1", sectionId: "s1", role: "setup",
    visibility: "shown", audience: "reader", recognition: "recognized",
    setupIds: ["setup-ladder"], openSetupIds: ["setup-ladder"],
    propIds: ["prop-ladder"], presentIds: ["mara"],
    performerIds: ["mara"], targetIds: ["tom"],
    stillUnawareIds: ["tom", "gran"] }),
  beat({ comedyId: "c1", sectionId: "s2", role: "misunderstanding",
    visibility: "shown", audience: "reader-and-cast",
    recognition: "misrecognized",
    setupIds: ["setup-fine"],
    openSetupIds: ["setup-ladder", "setup-fine"],
    phraseIds: ["phrase-fine"], presentIds: ["mara", "tom"],
    performerIds: ["mara"], targetIds: ["tom"],
    stillUnawareIds: ["tom"] }),
  beat({ comedyId: "c1", sectionId: "s3", role: "repetition",
    visibility: "hinted", audience: "reader",
    recognition: "unrecognized",
    phraseIds: ["phrase-fine"], presentIds: ["mara"] }),
  beat({ comedyId: "c1", sectionId: "s5", role: "escalation",
    visibility: "shown", audience: "reader-and-cast",
    recognition: "recognized",
    setupIds: ["setup-ladder"], openSetupIds: ["setup-ladder"],
    presentIds: ["mara", "tom"], targetIds: ["tom"] }),
  beat({ comedyId: "c1", sectionId: "s6", role: "variation",
    visibility: "shown", audience: "reader-and-cast",
    recognition: "recognized",
    phraseIds: ["phrase-fine"], presentIds: ["tom"],
    performerIds: ["tom"] }),
  beat({ comedyId: "c1", sectionId: "s7", role: "reversal",
    visibility: "shown", audience: "reader-and-cast",
    recognition: "recognized",
    presentIds: ["mara", "tom"], learnerIds: ["tom"] }),
  beat({ comedyId: "c1", sectionId: "s8", role: "reaction",
    visibility: "shown", audience: "reader-and-cast",
    recognition: "recognized",
    presentIds: ["gran", "tom"] }),
  beat({ comedyId: "c1", sectionId: "s9", role: "payoff",
    visibility: "shown", audience: "reader-and-cast",
    recognition: "recognized", weight: 3,
    setupIds: ["setup-ladder"], payoffIds: ["payoff-ladder"],
    callbackIds: ["callback-fine"], propIds: ["prop-ladder"],
    phraseIds: ["phrase-fine"],
    resolvedSetupIds: ["setup-ladder"],
    paidPayoffIds: ["payoff-ladder"],
    openSetupIds: ["setup-fine"],
    presentIds: ["mara", "tom", "gran"],
    performerIds: ["mara"], targetIds: ["tom"],
    learnerIds: ["gran"], presentBeatIds: ["climax-1"] }),
];

describe("comedy vocabularies", () => {
  it("defines every vocabulary entry exactly once, with lookups", () => {
    const check = <T extends string>(
      vocab: readonly T[],
      defs: readonly { id: T; name: string; description: string }[],
      byId: (id: string) => unknown,
    ) => {
      expect(defs.map((d) => d.id)).toEqual([...vocab]);
      expect(new Set(vocab).size).toBe(vocab.length);
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
        expect(byId(def.id)).toBe(def);
      }
      expect(byId("no-such-id")).toBeNull();
    };
    check(COMEDY_KINDS, COMEDY_KIND_DEFS, comedyKindById);
    check(COMEDY_STATUSES, COMEDY_STATUS_DEFS, comedyStatusById);
    check(COMEDY_SCOPES, COMEDY_SCOPE_DEFS, comedyScopeById);
    check(COMEDY_BEAT_ROLES, COMEDY_BEAT_ROLE_DEFS, comedyBeatRoleById);
    check(COMEDY_VISIBILITIES, COMEDY_VISIBILITY_DEFS, comedyVisibilityById);
    check(COMEDY_AUDIENCES, COMEDY_AUDIENCE_DEFS, comedyAudienceById);
    check(COMEDY_RECOGNITIONS, COMEDY_RECOGNITION_DEFS, comedyRecognitionById);
    check(COMEDY_DERIVED_STATES, COMEDY_DERIVED_STATE_DEFS,
      comedyDerivedStateById);
    check(COMEDY_PAYOFF_SHAPES, COMEDY_PAYOFF_SHAPE_DEFS,
      comedyPayoffShapeById);
    check(COMEDY_BALANCES, COMEDY_BALANCE_DEFS, comedyBalanceById);
    check(COMEDY_SPACING_CLASSES, COMEDY_SPACING_CLASS_DEFS,
      comedySpacingClassById);
    check(COMEDY_VISIBILITY_CLASSES, COMEDY_VISIBILITY_CLASS_DEFS,
      comedyVisibilityClassById);
    check(COMEDY_AFTERMATHS, COMEDY_AFTERMATH_DEFS, comedyAftermathById);
    expect(COMEDY_WEIGHTS).toEqual([1, 2, 3]);
    expect(COMEDY_WEIGHT_DEFS.map((d) => d.weight)).toEqual([1, 2, 3]);
    expect(COMEDY_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_COMEDY_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_COMEDY_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_COMEDY_PAYOFF_CLUSTER_SECTIONS).toBe(1);
  });

  it("keeps role groups consistent with the role vocabulary", () => {
    for (const group of [
      COMEDY_SETUP_ROLES, COMEDY_DEVELOPMENT_ROLES,
      COMEDY_PAYOFF_ROLES, COMEDY_PUNCHLINE_ROLES,
      COMEDY_CALLBACK_ROLES, COMEDY_AFTERMATH_ROLES,
      COMEDY_KNOWLEDGE_ROLES, COMEDY_PRESENT_LINK_ROLES,
    ]) {
      for (const role of group) expect(COMEDY_BEAT_ROLES).toContain(role);
    }
    // Setup + development + payoff + aftermath partition every
    // role except unspecified.
    const partitioned = [
      ...COMEDY_SETUP_ROLES, ...COMEDY_DEVELOPMENT_ROLES,
      ...COMEDY_PAYOFF_ROLES, ...COMEDY_AFTERMATH_ROLES,
    ];
    expect([...partitioned].sort()).toEqual(
      COMEDY_BEAT_ROLES.filter((r) => r !== "unspecified").sort());
    expect(COMEDY_CALLBACK_ROLES).toEqual(["callback"]);
    expect(clampComedyWeight(1)).toBe(1);
    expect(clampComedyWeight(2.9)).toBe(2);
    expect(clampComedyWeight(0)).toBeNull();
    expect(clampComedyWeight(4)).toBeNull();
    expect(clampComedyWeight("3")).toBeNull();
    expect(clampComedyWeight(Number.NaN)).toBeNull();
  });
});

describe("comedy definitions", () => {
  it("sanitizes with defaults, whitespace collapse, and junk rejection", () => {
    expect(sanitizeComedyDefinition(null)).toBeNull();
    expect(sanitizeComedyDefinition("x")).toBeNull();
    expect(sanitizeComedyDefinition({ id: "c1" })).toBeNull();
    expect(sanitizeComedyDefinition({ name: "Nameless" })).toBeNull();
    const def = sanitizeComedyDefinition({
      id: " c1 ", name: "  The   Ladder ",
      kind: "hilarious", status: "active", scope: "duo",
      setupLabel: "  she   hides it ",
      targetPayoffPosition: 1.5,
      declaredSetupIds: ["a", "a", " b ", "", 7],
      knowerIds: "mara",
      archived: "yes", createdAt: -5, updatedAt: 12.9,
    }) as ComedyDefinition;
    expect(def.id).toBe("c1");
    expect(def.name).toBe("The Ladder");
    expect(def.kind).toBe("unspecified");
    expect(def.status).toBe("active");
    expect(def.setupLabel).toBe("she hides it");
    expect(def.targetPayoffPosition).toBeNull();
    expect(def.declaredSetupIds).toEqual(["a", "b"]);
    expect(def.knowerIds).toEqual([]);
    expect(def.archived).toBe(false);
    expect(def.createdAt).toBe(0);
    expect(def.updatedAt).toBe(12);
    expect(sanitizeComedyDefinition({
      id: "c2", name: "Two", targetPayoffPosition: 0.756,
    })?.targetPayoffPosition).toBe(0.76);
  });

  it("caps link lists and definition lists; later duplicate id wins", () => {
    const many = Array.from({ length: MAX_COMEDY_LINKS + 10 },
      (_, i) => `id-${i}`);
    const def = definition({ id: "c1", name: "One", declaredSetupIds: many });
    expect(def.declaredSetupIds).toHaveLength(MAX_COMEDY_LINKS);
    const list = sanitizeComedyDefinitions([
      { id: "a", name: "First" }, { id: "b", name: "Bee" },
      { id: "a", name: "Second" }, { junk: true }, null,
    ]);
    expect(list.map((d) => d.id)).toEqual(["b", "a"]);
    expect(list[1]?.name).toBe("Second");
    expect(sanitizeComedyDefinitions("nope")).toEqual([]);
    const capped = sanitizeComedyDefinitions(
      Array.from({ length: MAX_COMEDIES + 5 },
        (_, i) => ({ id: `c${i}`, name: `C${i}` })));
    expect(capped).toHaveLength(MAX_COMEDIES);
  });

  it("upserts, removes, looks up, and sets status without mutating input", () => {
    const a = definition({ id: "a", name: "A" });
    const b = definition({ id: "b", name: "B" });
    const start = [a, b];
    const replaced = upsertComedyDefinition(start, { id: "a", name: "A2" });
    expect(replaced.ok).toBe(true);
    expect(replaced.definitions.map((d) => d.id)).toEqual(["b", "a"]);
    expect(replaced.definitions[1]?.name).toBe("A2");
    expect(start.map((d) => d.name)).toEqual(["A", "B"]);
    const invalid = upsertComedyDefinition(start, { id: "x" });
    expect(invalid.ok).toBe(false);
    expect(invalid.definitions).toEqual(start);
    expect(removeComedyDefinition(start, "a")).toEqual([b]);
    expect(comedyDefinitionById(start, "b")).toBe(b);
    expect(comedyDefinitionById(start, "zz")).toBeNull();
    const status = setComedyStatus(start, "a", "building");
    expect(status.ok).toBe(true);
    expect(status.definitions[0]?.status).toBe("building");
    expect(status.definitions[1]).toBe(b);
    expect(setComedyStatus(start, "zz", "building").ok).toBe(false);
    expect(setComedyStatus(start, "a", "bogus" as never).ok).toBe(false);
  });

  it("reports declared fields as a checklist and searches declared text", () => {
    const full = comedyDeclaredFields(mainDefinition());
    expect(full.missing).toEqual(["notes"]);
    expect(full.declared).toHaveLength(COMEDY_DECLARED_FIELDS.length - 1);
    const bare = comedyDeclaredFields(definition({ id: "x", name: "Bare" }));
    expect(bare.declared).toEqual([]);
    expect(bare.missing).toEqual([...COMEDY_DECLARED_FIELDS]);
    const defs = [mainDefinition(), definition({ id: "c2", name: "The Road" })];
    expect(searchComedyDefinitions(defs, "")).toHaveLength(2);
    expect(searchComedyDefinitions(defs, "LADDER").map((d) => d.id))
      .toEqual(["c1"]);
    expect(searchComedyDefinitions(defs, "everything is fine")
      .map((d) => d.id)).toEqual(["c1"]);
    expect(searchComedyDefinitions(defs, "absent")).toEqual([]);
    expect(comedyNameKey("  The   Ladder ")).toBe("the ladder");
  });
});

describe("comedy sections and beats", () => {
  it("sanitizes sections, first duplicate wins, drops junk", () => {
    const result = sanitizeComedySections([
      { id: "s1", title: " One ", chapterId: "ch1", kind: "scene", wordCount: 50 },
      { id: "s1", title: "Duplicate" },
      { title: "no id" }, null,
      { id: "s2", wordCount: -3 },
    ]);
    expect(result.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(result.sections[0]?.title).toBe("One");
    expect(result.sections[1]?.wordCount).toBeNull();
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(2);
    expect(sanitizeComedySection({ id: " " })).toBeNull();
    expect(sanitizeComedySections(42)).toEqual(
      { sections: [], duplicateIds: [], dropped: 0 });
    expect(comedySectionsFromSections([{ id: "a", extra: 1 }]))
      .toEqual([{ id: "a", title: "", chapterId: "", kind: "", wordCount: null }]);
    expect(comedySegmentOf(0, 9)).toBe("opening");
    expect(comedySegmentOf(4, 9)).toBe("middle");
    expect(comedySegmentOf(8, 9)).toBe("closing");
    expect(comedySegmentOf(0, 0)).toBe("opening");
  });

  it("sanitizes beats with writer-judged defaults", () => {
    expect(sanitizeComedyBeat(null)).toBeNull();
    expect(sanitizeComedyBeat({ comedyId: "c1" })).toBeNull();
    expect(sanitizeComedyBeat({ sectionId: "s1" })).toBeNull();
    const b = sanitizeComedyBeat({
      comedyId: "c1", sectionId: "s1", role: "zinger",
      visibility: "shown", audience: "everyone",
      recognition: "misrecognized",
      weight: 9, setupIds: ["a", "a"], evidence: "  the   ladder ",
    }) as ComedyBeat;
    expect(b.role).toBe("unspecified");
    expect(b.visibility).toBe("shown");
    expect(b.audience).toBe("unspecified");
    expect(b.recognition).toBe("misrecognized");
    expect(b.weight).toBe(2);
    expect(b.setupIds).toEqual(["a"]);
    expect(b.evidence).toBe("the ladder");
  });

  it("keys, dedupes, upserts, removes, finds, and prunes beats", () => {
    const b1 = beat({ comedyId: "c1", sectionId: "s1", role: "setup", note: "old" });
    const b2 = beat({ comedyId: "c1", sectionId: "s1", role: "setup", note: "new" });
    const b3 = beat({ comedyId: "c2", sectionId: "s2", role: "echo" });
    expect(comedyBeatKey("c1", "s1", "setup")).toBe("c1\ns1\nsetup");
    const deduped = sanitizeComedyBeats([b1, b3, b2, { junk: 1 }]);
    expect(deduped.map((b) => b.note)).toEqual(["", "new"]);
    expect(sanitizeComedyBeats("nope")).toEqual([]);
    const upserted = upsertComedyBeat([b1, b3],
      { comedyId: "c1", sectionId: "s1", role: "setup", note: "newer" });
    expect(upserted.ok).toBe(true);
    expect(upserted.beats).toHaveLength(2);
    expect(upsertComedyBeat([b1], { comedyId: "c1" }).ok).toBe(false);
    expect(removeComedyBeat([b1, b3], "c1", "s1", "setup")).toEqual([b3]);
    expect(comedyBeatFor([b1, b3], "c2", "s2", "echo")).toBe(b3);
    expect(comedyBeatFor([b1], "c2", "s2", "echo")).toBeNull();
    expect(comedyBeatsForComedy([b1, b3], "c1")).toEqual([b1]);
    expect(comedyBeatsForSection([b1, b3], "s2")).toEqual([b3]);
    const pruned = pruneComedyBeats(
      [b1, b3, beat({ comedyId: "c1", sectionId: "gone", role: "setup" })],
      [mainDefinition()], sections9());
    expect(pruned.beats).toEqual([b1]);
    expect(pruned.dropped).toHaveLength(2);
  });
});

describe("comedy classifiers", () => {
  const stateInput = {
    hasSetup: false, hasDevelopment: false, hasPayoff: false,
    hasBeatAfterPayoff: false, beatCount: 1,
  };

  it("derives state from role groups present", () => {
    expect(deriveComedyState({ ...stateInput, beatCount: 0 })).toBe("unplaced");
    expect(deriveComedyState({ ...stateInput, hasSetup: true }))
      .toBe("setup-only");
    expect(deriveComedyState({
      ...stateInput, hasSetup: true, hasDevelopment: true,
    })).toBe("building");
    expect(deriveComedyState({ ...stateInput, hasDevelopment: true }))
      .toBe("development-without-setup");
    expect(deriveComedyState({ ...stateInput, hasPayoff: true }))
      .toBe("payoff-without-setup");
    expect(deriveComedyState({
      ...stateInput, hasSetup: true, hasPayoff: true,
    })).toBe("paid-off");
    expect(deriveComedyState({
      ...stateInput, hasDevelopment: true, hasPayoff: true,
      hasBeatAfterPayoff: true,
    })).toBe("paid-off-with-aftermath");
    expect(deriveComedyState(stateInput)).toBe("echo-only");
  });

  it("classifies payoff shape by document third, terminal last", () => {
    const shape = (beatCount: number, payoffIndex: number | null) =>
      classifyComedyPayoffShape({ sectionCount: 9, beatCount, payoffIndex });
    expect(shape(0, null)).toBe("unplaced");
    expect(shape(3, null)).toBe("no-payoff");
    expect(shape(3, 0)).toBe("opening");
    expect(shape(3, 4)).toBe("middle");
    expect(shape(3, 7)).toBe("closing");
    expect(shape(3, 8)).toBe("terminal");
  });

  it("classifies balance by which side outnumbers the rest", () => {
    const balance = (s: number, d: number, p: number, a: number) =>
      classifyComedyBalance({
        beatCount: s + d + p + a, setupCount: s,
        developmentCount: d, payoffCount: p, aftermathCount: a,
      });
    expect(classifyComedyBalance({
      beatCount: 0, setupCount: 0, developmentCount: 0,
      payoffCount: 0, aftermathCount: 0,
    })).toBe("unplaced");
    expect(balance(2, 0, 0, 0)).toBe("setup-only");
    expect(balance(5, 1, 1, 1)).toBe("setup-led");
    expect(balance(1, 5, 1, 1)).toBe("development-led");
    expect(balance(1, 1, 5, 1)).toBe("payoff-led");
    expect(balance(1, 1, 1, 5)).toBe("aftermath-led");
    expect(balance(2, 4, 1, 1)).toBe("evenly-mixed");
  });

  it("classifies spacing from marked-section distances", () => {
    const spacing = (markedIndices: number[]) =>
      classifyComedySpacing({ markedIndices });
    expect(spacing([])).toBe("unplaced");
    expect(spacing([3])).toBe("single-beat");
    expect(spacing([2, 0, 1, 1])).toBe("clustered");
    expect(spacing([0, 2, 4])).toBe("even");
    expect(spacing([0, 4, 8])).toBe("sparse");
    expect(spacing([0, 3])).toBe("even");
  });

  it("classifies visibility balance", () => {
    const vis = (s: number, h: number, w: number) =>
      classifyComedyVisibility({
        beatCount: s + h + w, shownCount: s, hintedCount: h, withheldCount: w,
      });
    expect(classifyComedyVisibility({
      beatCount: 0, shownCount: 0, hintedCount: 0, withheldCount: 0,
    })).toBe("unplaced");
    expect(vis(3, 1, 1)).toBe("shown-led");
    expect(vis(1, 3, 1)).toBe("hinted-led");
    expect(vis(1, 1, 3)).toBe("withheld-led");
    expect(vis(1, 1, 1)).toBe("mixed-visibility");
    expect(classifyComedyVisibility({
      beatCount: 2, shownCount: 0, hintedCount: 0, withheldCount: 0,
    })).toBe("mixed-visibility");
  });

  it("classifies aftermath from the tail past the payoff", () => {
    const after = (payoffIndex: number | null, last: number | null,
      first: number | null = 0, beatCount = 3) =>
      classifyComedyAftermath({
        beatCount, payoffIndex, lastBeatIndex: last, firstBeatIndex: first,
      });
    expect(after(null, null, null, 0)).toBe("unplaced");
    expect(after(null, 4)).toBe("no-payoff");
    expect(after(8, 8)).toBe("unabsorbed");
    expect(after(7, 8)).toBe("immediate");
    expect(after(5, 8, 0)).toBe("gradual");
    expect(after(2, 8, 0)).toBe("long-tail");
  });
});

describe("comedy track derivations", () => {
  const analysis = () => analyzeComedy(
    [mainDefinition()], sections9(), mainBeats());

  it("derives counts, state, shape, balance, spacing, visibility", () => {
    const track = comedyTrackFor(analysis(), "c1") as NonNullable<
      ReturnType<typeof comedyTrackFor>>;
    expect(track.beatCount).toBe(8);
    expect(track.sectionCount).toBe(8);
    expect(track.coverage).toBe(0.8889);
    expect(track.state).toBe("paid-off");
    expect(track.payoffShape).toBe("terminal");
    expect(track.balance).toBe("evenly-mixed");
    expect(track.spacingClass).toBe("clustered");
    expect(track.visibilityClass).toBe("shown-led");
    expect(track.aftermath).toBe("unabsorbed");
    expect(track.statusMismatch).toBe(false); // active can include a payoff
    expect(track.setupCount).toBe(2);
    expect(track.developmentCount).toBe(4);
    expect(track.payoffCount).toBe(1);
    expect(track.punchlineCount).toBe(1);
    expect(track.callbackCount).toBe(0);
    expect(track.aftermathCount).toBe(1);
    expect(track.knowledgeCount).toBe(3);
    expect(track.misunderstandingCount).toBe(1);
    expect(track.repetitionCount).toBe(1);
    expect(track.variationCount).toBe(1);
    expect(track.reversalCount).toBe(1);
    expect(track.reactionCount).toBe(1);
    expect(track.recognizedCount).toBe(6);
    expect(track.unrecognizedCount).toBe(1);
    expect(track.misrecognizedCount).toBe(1);
    expect(track.shownVisibilityCount).toBe(7);
    expect(track.hintedVisibilityCount).toBe(1);
    expect(track.finalBeatRole).toBe("payoff");
    expect(track.payoffVisibility).toBe("shown");
    expect(track.payoffAudience).toBe("reader-and-cast");
    expect(track.payoffRecognition).toBe("recognized");
    expect(track.payoffWeight).toBe(3);
    expect(track.recognitionMix[0]).toEqual(
      { id: "recognized", count: 6, share: 0.75 });
  });

  it("measures spans, placement delta, and word spans", () => {
    const track = comedyTrackFor(analysis(), "c1")!;
    expect(track.firstSetupIndex).toBe(0);
    expect(track.firstDevelopmentIndex).toBe(2);
    expect(track.firstPayoffIndex).toBe(8);
    expect(track.firstCallbackIndex).toBeNull();
    expect(track.firstPayoffPosition).toBe(1);
    expect(track.targetPayoffPosition).toBe(0.75);
    expect(track.placementDelta).toBe(0.25);
    expect(track.setupToPayoffSections).toBe(8);
    expect(track.setupToPayoffShare).toBe(1);
    expect(track.setupToPayoffWords).toBe(800);
    expect(track.misunderstandingToPayoffSections).toBe(7);
    expect(track.escalationToPayoffSections).toBe(4);
    expect(track.payoffToCallbackSections).toBeNull();
    expect(track.repetitionGaps).toEqual([3]);
    expect(track.meanRepetitionGap).toBe(3);
    expect(track.aftermathTailSections).toBe(0);
    expect(track.beatsBeforePayoff).toBe(7);
    expect(track.beatsAfterPayoff).toBe(0);
    expect(track.developmentBeforePayoffCount).toBe(4);
    expect(track.setupBeforePayoffCount).toBe(2);
    // A partial word count never silently reweights the document.
    const sections = sections9();
    (sections[4] as ComedySectionRef).wordCount = null;
    const partial = comedyTrackFor(
      analyzeComedy([mainDefinition()], sections, mainBeats()), "c1")!;
    expect(partial.setupToPayoffWords).toBeNull();
    expect(partial.setupToPayoffSections).toBe(8);
  });

  it("reports declared-versus-placed apparatus, setups, and payoffs", () => {
    const track = comedyTrackFor(analysis(), "c1")!;
    expect(track.declaredSetupIds).toEqual(["setup-ladder", "setup-fine"]);
    expect(track.placedSetupIds).toEqual(["setup-fine", "setup-ladder"]);
    expect(track.unplacedDeclaredSetupIds).toEqual([]);
    expect(track.undeclaredPlacedSetupIds).toEqual([]);
    expect(track.setupPlacementShare).toBe(1);
    expect(track.resolvedSetupIds).toEqual(["setup-ladder"]);
    expect(track.unresolvedSetupIds).toEqual(["setup-fine"]);
    expect(track.paidPayoffIds).toEqual(["payoff-ladder"]);
    expect(track.unpaidPayoffIds).toEqual([]);
    const ladder = track.setups.find((s) => s.entityId === "setup-ladder")!;
    expect(ladder.declared).toBe(true);
    expect(ladder.beatCount).toBe(4); // setup, open, escalation, payoff
    expect(ladder.firstTaggedIndex).toBe(0);
    expect(ladder.resolutionIndex).toBe(8);
    expect(ladder.taggedBeforePayoff).toBe(true);
    expect(ladder.taggedAtPayoff).toBe(true);
    const fine = track.setups.find((s) => s.entityId === "setup-fine")!;
    expect(fine.beatCount).toBe(2);
    expect(fine.resolutionCount).toBe(0);
    expect(track.payoffs[0]?.resolutionCount).toBe(1);
    expect(track.callbacks[0]?.entityId).toBe("callback-fine");
    expect(track.callbacks[0]?.beatCount).toBe(1);
    expect(track.props[0]?.beatCount).toBe(2);
    expect(track.phrases[0]?.beatCount).toBe(4);
  });

  it("keeps undeclared-placed and declared-unplaced side by side", () => {
    const def = definition({
      id: "c1", name: "Sparse", declaredSetupIds: ["setup-declared"],
      declaredPropIds: ["prop-declared"],
    });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "setup",
        setupIds: ["setup-placed"], propIds: ["prop-placed"] }),
    ]), "c1")!;
    expect(track.unplacedDeclaredSetupIds).toEqual(["setup-declared"]);
    expect(track.undeclaredPlacedSetupIds).toEqual(["setup-placed"]);
    expect(track.setupPlacementShare).toBe(0);
    expect(track.unplacedDeclaredPropIds).toEqual(["prop-declared"]);
    expect(track.undeclaredPlacedPropIds).toEqual(["prop-placed"]);
    const declaredSetup = track.setups.find(
      (s) => s.entityId === "setup-declared")!;
    expect(declaredSetup.beatCount).toBe(0);
    expect(declaredSetup.firstTaggedIndex).toBeNull();
    expect(track.notes.map((n) => n.code)).toContain("comedy-undeclared-placed");
  });

  it("tracks setups still open at and after the payoff", () => {
    const track = comedyTrackFor(analysis(), "c1")!;
    expect(track.setupsOpenAtPayoff).toEqual(["setup-fine"]);
    expect(track.setupsOpenAfterPayoff).toEqual([]);
    const ladder = track.openSetups.find((s) => s.setupId === "setup-ladder")!;
    expect(ladder.firstOpenIndex).toBe(0);
    expect(ladder.lastOpenIndex).toBe(4);
    expect(ladder.beatCount).toBe(3);
    expect(ladder.openAtPayoff).toBe(false);
    expect(ladder.declared).toBe(true);
  });

  it("tracks reader/cast knowledge and per-person knowledge", () => {
    const track = comedyTrackFor(analysis(), "c1")!;
    expect(track.firstReaderShownIndex).toBe(0);
    expect(track.firstReaderHintIndex).toBe(2);
    expect(track.firstCastShownIndex).toBe(1);
    expect(track.firstCastHintIndex).toBeNull();
    expect(track.readerCastKnowledgeGap).toBe(1);
    expect(track.readerShownBeatCount).toBe(7);
    expect(track.castShownBeatCount).toBe(6);
    expect(track.readerHintBeatCount).toBe(1);
    expect(track.castHintBeatCount).toBe(0);
    expect(track.learnerIds).toEqual(["gran", "tom"]);
    expect(track.neverLearnedIds).toEqual([]);
    expect(track.knowerAlsoUnawareIds).toEqual([]);
    expect(track.witnessNotKnowerIds).toEqual(["gran"]);
    expect(track.performerAlsoTargetIds).toEqual([]);
    const mara = track.knowledge.find((k) => k.personId === "mara")!;
    expect(mara.declaredPerformer).toBe(true);
    expect(mara.declaredKnower).toBe(true);
    expect(mara.presentCount).toBe(6);
    expect(mara.performerCount).toBe(3);
    expect(mara.presentAtSetup).toBe(true);
    expect(mara.presentAtPayoff).toBe(true);
    expect(mara.performerAtPayoff).toBe(true);
    const tom = track.knowledge.find((k) => k.personId === "tom")!;
    expect(tom.declaredTarget).toBe(true);
    expect(tom.declaredUnaware).toBe(true);
    expect(tom.targetCount).toBe(4);
    expect(tom.firstLearnIndex).toBe(6);
    expect(tom.presentAtSetup).toBe(false);
    expect(tom.targetAtPayoff).toBe(true);
    const gran = track.knowledge.find((k) => k.personId === "gran")!;
    expect(gran.declaredWitness).toBe(true);
    expect(gran.firstLearnIndex).toBe(8);
    expect(track.intendedAudienceReached).toBe(true);
    expect(track.declaredPresentBeatIds).toEqual(["climax-1"]);
    expect(track.beatPresentBeatIds).toEqual(["climax-1"]);
    expect(track.presentBeatIds).toEqual(["climax-1"]);
    expect(track.unlinkedPresentLinkBeatCount).toBe(0);
  });

  it("never upgrades hints or misread material to shown knowledge", () => {
    const def = definition({ id: "c1", name: "Held", intendedAudience: "nobody" });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "setup",
        visibility: "misread", audience: "reader-and-cast" }),
      beat({ comedyId: "c1", sectionId: "s2", role: "misunderstanding",
        visibility: "ambiguous", audience: "cast" }),
      beat({ comedyId: "c1", sectionId: "s3", role: "payoff",
        visibility: "shown", audience: "nobody" }),
    ]), "c1")!;
    expect(track.firstReaderShownIndex).toBeNull();
    expect(track.firstCastShownIndex).toBeNull();
    expect(track.firstCastHintIndex).toBe(1);
    expect(track.readerCastKnowledgeGap).toBeNull();
    expect(track.intendedAudienceReached).toBe(true); // shown to nobody
    expect(track.unlinkedPresentLinkBeatCount).toBe(1); // the payoff beat
    const unspecified = comedyTrackFor(analyzeComedy(
      [definition({ id: "c1", name: "Held" })], sections9(),
      [beat({ comedyId: "c1", sectionId: "s1", role: "payoff",
        visibility: "shown", audience: "reader" })]), "c1")!;
    expect(unspecified.intendedAudienceReached).toBeNull();
    expect(unspecified.state).toBe("payoff-without-setup");
  });

  it("derives gaps, runs, returns, segments, weight, transitions", () => {
    const track = comedyTrackFor(analysis(), "c1")!;
    expect(track.markedIndices).toEqual([0, 1, 2, 4, 5, 6, 7, 8]);
    expect(track.gaps).toEqual([1, 1, 2, 1, 1, 1, 1]);
    expect(track.meanGap).toBe(1.14);
    expect(track.maxGap).toBe(2);
    expect(track.longestAbsence).toBe(1);
    expect(track.returns).toEqual([]);
    expect(track.runs).toEqual([
      { startIndex: 0, endIndex: 2, length: 3 },
      { startIndex: 4, endIndex: 8, length: 5 },
    ]);
    expect(track.longestRun).toBe(5);
    expect(track.leadingSilence).toBe(0);
    expect(track.trailingSilence).toBe(0);
    expect(track.segmentProfiles.map((p) => p.beatCount)).toEqual([3, 2, 3]);
    expect(track.segmentShares).toEqual(
      { opening: 0.375, middle: 0.25, closing: 0.375 });
    expect(track.weightTotal).toBe(17);
    expect(track.meanWeight).toBe(2.13);
    expect(track.weightDirection).toBe("rising");
    expect(track.visibilityTransitions).toEqual([
      { sectionIndex: 2, sectionId: "s3", from: "shown", to: "hinted" },
      { sectionIndex: 4, sectionId: "s5", from: "hinted", to: "shown" },
    ]);

    const sparse = comedyTrackFor(analyzeComedy(
      [definition({ id: "c1", name: "Sparse gag" })], sections9(), [
        beat({ comedyId: "c1", sectionId: "s1", role: "setup",
          visibility: "hinted", weight: 1 }),
        beat({ comedyId: "c1", sectionId: "s2", role: "plant",
          visibility: "hinted", weight: 1 }),
        beat({ comedyId: "c1", sectionId: "s6", role: "callback",
          visibility: "shown", weight: 3 }),
        beat({ comedyId: "c1", sectionId: "s7", role: "echo",
          visibility: "withheld", weight: 3 }),
      ]), "c1")!;
    expect(sparse.markedIndices).toEqual([0, 1, 5, 6]);
    expect(sparse.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 3 },
    ]);
    expect(sparse.trailingSilence).toBe(2);
    expect(sparse.spacingClass).toBe("even");
    expect(sparse.state).toBe("paid-off-with-aftermath");
    expect(sparse.payoffToCallbackSections).toBe(0);
  });

  it("sorts beats canonically regardless of input order", () => {
    const def = definition({ id: "c1", name: "Order" });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s2", role: "echo" }),
      beat({ comedyId: "c1", sectionId: "s1", role: "payoff" }),
      beat({ comedyId: "c1", sectionId: "s1", role: "setup" }),
      beat({ comedyId: "c1", sectionId: "s1", role: "plant" }),
    ]), "c1")!;
    expect(track.beats.map((b) => `${b.sectionId}:${b.role}`)).toEqual([
      "s1:setup", "s1:plant", "s1:payoff", "s2:echo",
    ]);
    expect(track.state).toBe("paid-off-with-aftermath");
    expect(track.finalBeatRole).toBe("echo");
  });

  it("flags filing tensions as notes without correcting either record", () => {
    const def = definition({
      id: "c1", name: "Tension", status: "paid-off",
      knowerIds: ["mara"], unawareIds: ["mara"],
    });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "setup",
        learnerIds: ["tom"], stillUnawareIds: ["tom"] }),
    ]), "c1")!;
    expect(track.statusMismatch).toBe(true);
    expect(track.knowerAlsoUnawareIds).toEqual(["mara"]);
    expect(track.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "comedy-status-mismatch", "comedy-knower-also-unaware",
      "comedy-learner-also-unaware",
    ]));
    expect(track.declaredStatus).toBe("paid-off");
    expect(track.state).toBe("setup-only");
  });

  it("describes dormancy only for still-in-play records", () => {
    const beats = [beat({ comedyId: "c1", sectionId: "s1", role: "setup" }),
      beat({ comedyId: "c1", sectionId: "s2", role: "escalation" })];
    const building = comedyTrackFor(analyzeComedy(
      [definition({ id: "c1", name: "Building", status: "building" })],
      sections9(), beats), "c1")!;
    expect(building.state).toBe("building");
    expect(building.trailingSilence).toBe(7);
    expect(building.dormant).toBe(true);
    expect(building.notes.map((n) => n.code)).toContain("comedy-dormant");
    for (const status of ["deliberately-unpaid", "deferred"] as const) {
      const exempt = comedyTrackFor(analyzeComedy(
        [definition({ id: "c1", name: "Exempt", status })],
        sections9(), beats), "c1")!;
      expect(exempt.dormant).toBe(false);
    }
    const paidBeats = [...beats,
      beat({ comedyId: "c1", sectionId: "s3", role: "payoff" })];
    const paid = comedyTrackFor(analyzeComedy(
      [definition({ id: "c1", name: "Paid", status: "active" })],
      sections9(), paidBeats), "c1")!;
    expect(paid.dormant).toBe(false);
    const archived = comedyTrackFor(analyzeComedy(
      [definition({ id: "c1", name: "Old", status: "building", archived: true })],
      sections9(), beats), "c1")!;
    expect(archived.dormant).toBe(false);
    const patient = comedyTrackFor(analyzeComedy(
      [definition({ id: "c1", name: "Building", status: "building" })],
      sections9(), beats, { dormantSections: 99 }), "c1")!;
    expect(patient.dormant).toBe(false);
  });
});

describe("comedy portfolio analysis", () => {
  const portfolio = () => {
    const c2 = definition({
      id: "c2", name: "The wrong coat", kind: "misunderstanding",
      status: "active", scope: "document", targetIds: ["mara"],
    });
    const c3 = definition({ id: "c3", name: "Unplaced gag", archived: true });
    return analyzeComedy(
      [mainDefinition(), c2, c3], sections9(), [
        ...mainBeats(),
        beat({ comedyId: "c2", sectionId: "s1", role: "setup",
          visibility: "hinted", audience: "reader",
          setupIds: ["setup-coat"], presentIds: ["mara"] }),
        beat({ comedyId: "c2", sectionId: "s8", role: "callback",
          visibility: "shown", audience: "reader-and-cast",
          presentIds: ["mara"], presentBeatIds: ["climax-1"] }),
        beat({ comedyId: "ghost", sectionId: "s1", role: "setup" }),
      ]);
  };

  it("summarizes mixes, coverage, spacing, and concentration", () => {
    const analysis = portfolio();
    expect(analysis.sectionCount).toBe(9);
    expect(analysis.comedyCount).toBe(3);
    expect(analysis.activeComedyCount).toBe(2);
    expect(analysis.archivedComedyCount).toBe(1);
    expect(analysis.beatCount).toBe(10);
    expect(analysis.markedSectionCount).toBe(8);
    expect(analysis.coverage).toBe(0.8889);
    expect(analysis.droppedBeatCount).toBe(1);
    expect(analysis.unplacedIds).toEqual(["c3"]);
    expect(analysis.kindMix).toEqual(expect.arrayContaining([
      { id: "running-gag", count: 1, share: 0.3333 },
      { id: "misunderstanding", count: 1, share: 0.3333 },
    ]));
    expect(analysis.stateMix).toEqual(expect.arrayContaining([
      { id: "paid-off", count: 2, share: 0.6667 },
      { id: "unplaced", count: 1, share: 0.3333 },
    ]));
    expect(analysis.setupSpacing.entries.map((e) => e.comedyId))
      .toEqual(["c1", "c2"]);
    expect(analysis.setupSpacing.gaps).toEqual([0]);
    expect(analysis.callbackSpacing.entries).toHaveLength(1);
    expect(analysis.payoffSpacing.entries.map(
      (e) => [e.comedyId, e.sectionIndex])).toEqual([["c2", 7], ["c1", 8]]);
    expect(analysis.payoffSpacing.gaps).toEqual([1]);
    expect(analysis.payoffSpacing.stats).toEqual(
      { count: 1, mean: 1, median: 1, min: 1, max: 1 });
    expect(analysis.payoffSpacing.clusteredPairs).toEqual([
      { aId: "c2", bId: "c1", distance: 1 },
    ]);
    expect(analysis.concentration.topComedyId).toBe("c1");
    expect(analysis.concentration.topShare).toBe(0.8);
    expect(analysis.concentration.effectiveCount).toBeGreaterThan(1);
    expect(analysis.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "comedy-dropped-beats", "comedy-payoff-cluster", "comedy-unplaced",
    ]));
    expect(comedyTrackFor(analysis, "nope")).toBeNull();
  });

  it("profiles sections and co-occurrence between records", () => {
    const analysis = portfolio();
    const s1 = analysis.sectionProfiles[0]!;
    expect(s1.beatCount).toBe(2);
    expect(s1.comedyIds).toEqual(["c1", "c2"]);
    expect(s1.setupCount).toBe(2);
    expect(s1.shownCount).toBe(1);
    expect(s1.hintedCount).toBe(1);
    const s4 = analysis.sectionProfiles[3]!;
    expect(s4.beatCount).toBe(0);
    const relations = analysis.cooccurrence
      .filter((c) => c.aId === "c1" && c.bId === "c2")
      .map((c) => c.relation);
    expect(relations).toEqual(expect.arrayContaining([
      "same-section", "adjacent-sections", "shared-present-beat",
      "shared-person",
    ]));
    const sharedPerson = analysis.cooccurrence.find(
      (c) => c.relation === "shared-person")!;
    expect(sharedPerson.sharedIds).toContain("mara");
    expect(analysis.segmentProfiles.map((p) => p.beatCount))
      .toEqual([4, 2, 4]);
  });

  it("groups by kind, status, scope, and chapter", () => {
    const analysis = portfolio();
    const byKind = comedyGroupProfiles(analysis, sections9(), "kind");
    expect(byKind[0]?.groupId).toBe("running-gag");
    expect(byKind[0]?.beatCount).toBe(8);
    expect(byKind[0]?.payoffCount).toBe(1);
    const byStatus = comedyGroupProfiles(analysis, sections9(), "status");
    expect(byStatus.map((g) => g.groupId)).toContain("active");
    const byScope = comedyGroupProfiles(analysis, sections9(), "scope");
    expect(byScope.find((g) => g.groupId === "duo")?.comedyIds)
      .toEqual(["c1"]);
    const byChapter = comedyGroupProfiles(analysis, sections9(), "chapter");
    expect(byChapter.map((g) => g.groupId).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    const ch3 = byChapter.find((g) => g.groupId === "ch3")!;
    expect(ch3.comedyIds).toEqual(["c1", "c2"]);
    expect(ch3.markedSectionCount).toBe(3);
    expect(ch3.payoffCount).toBe(2);
  });

  it("builds a full report and compares analyses", () => {
    const report = buildComedyDepthReport({
      definitions: [mainDefinition()], sections: sections9(),
      beats: mainBeats(),
    });
    expect(report.analysis.beatCount).toBe(8);
    expect(report.kindProfiles).toHaveLength(1);
    expect(report.chapterProfiles).toHaveLength(3);
    const before = analyzeComedy([mainDefinition()], sections9(),
      mainBeats().slice(0, 3));
    const after = analyzeComedy(
      [mainDefinition(), definition({ id: "c9", name: "New" })],
      sections9(), mainBeats());
    const comparison = compareComedyAnalyses(before, after);
    expect(comparison.addedIds).toEqual(["c9"]);
    expect(comparison.removedIds).toEqual([]);
    expect(comparison.commonIds).toEqual(["c1"]);
    expect(comparison.beatCountDelta).toBe(5);
    expect(comparison.deltas[0]?.stateBefore).toBe("building");
    expect(comparison.deltas[0]?.stateAfter).toBe("paid-off");
    expect(comparison.stateChanges).toHaveLength(1);
    expect(comparison.deltas[0]?.firstPayoffIndexBefore).toBeNull();
    expect(comparison.deltas[0]?.firstPayoffIndexAfter).toBe(8);
  });

  it("handles empty inputs and duplicate names", () => {
    const empty = analyzeComedy([], [], []);
    expect(empty.beatCount).toBe(0);
    expect(empty.coverage).toBe(0);
    expect(empty.concentration).toEqual(
      { entropy: 0, effectiveCount: 0, topShare: 0, topComedyId: null });
    expect(empty.setupSpacing.entries).toEqual([]);
    expect(empty.setupSpacing.stats.mean).toBeNull();
    const dupes = analyzeComedy([
      definition({ id: "a", name: "The Ladder" }),
      definition({ id: "b", name: "the  ladder" }),
    ], [], []);
    expect(dupes.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "comedy-duplicate-name", "comedy-no-sections",
    ]));
    expect(comedyConcentration([
      { comedyId: "a", beatCount: 5 }, { comedyId: "b", beatCount: 5 },
    ]).effectiveCount).toBe(2);
  });
});

describe("comedy descriptive guarantees", () => {
  it("infers nothing from evidence, notes, or names", () => {
    const def = definition({
      id: "c1", name: "Hilarious slapstick punchline callback gag",
      premiseLabel: "A side-splitting joke everyone laughs at",
    });
    const unplaced = comedyTrackFor(
      analyzeComedy([def], sections9(), []), "c1")!;
    expect(unplaced.state).toBe("unplaced");
    expect(unplaced.payoffCount).toBe(0);
    expect(unplaced.knowledge).toEqual([]);
    const tagged = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "unspecified",
        evidence: "Everyone roared at the punchline and the callback landed",
        note: "hilarious payoff, setup resolved" }),
    ]), "c1")!;
    expect(tagged.state).toBe("echo-only");
    expect(tagged.payoffCount).toBe(0);
    expect(tagged.setupCount).toBe(0);
    expect(tagged.learnerIds).toEqual([]);
    expect(tagged.beats[0]?.evidence).toContain("punchline");
  });

  it("records recognition as filed without settling the joke", () => {
    const def = definition({ id: "c1", name: "Maybe", kind: "deadpan" });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "setup",
        recognition: "unrecognized", visibility: "shown",
        audience: "cast" }),
      beat({ comedyId: "c1", sectionId: "s2", role: "callback",
        recognition: "unrecognized" }),
    ]), "c1")!;
    expect(track.payoffCount).toBe(1);
    expect(track.unrecognizedCount).toBe(2);
    expect(track.recognizedCount).toBe(0);
    expect(track.state).toBe("paid-off");
    expect(track.kind).toBe("deadpan");
  });

  it("exposes no funniness measure anywhere", () => {
    const analysis = analyzeComedy(
      [mainDefinition()], sections9(), mainBeats());
    const keys: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) {
          keys.push(key);
          walk(child);
        }
      }
    };
    walk(analysis);
    walk(buildComedyDepthReport({
      definitions: [mainDefinition()], sections: sections9(),
      beats: mainBeats(),
    }));
    for (const key of keys) {
      expect(key).not.toMatch(/score|rating|grade|rank|funn/i);
    }
    for (const name of Object.keys(comedyModule)) {
      expect(name).not.toMatch(/score|rating|grade|funn/i);
    }
  });

  it("treats deliberately unpaid setups as a complete structure", () => {
    const def = definition({
      id: "c1", name: "Left hanging", status: "deliberately-unpaid",
    });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "setup" }),
      beat({ comedyId: "c1", sectionId: "s9", role: "echo" }),
    ]), "c1")!;
    expect(track.state).toBe("setup-only");
    expect(track.payoffShape).toBe("no-payoff");
    expect(track.aftermath).toBe("no-payoff");
    expect(track.statusMismatch).toBe(false);
    expect(track.dormant).toBe(false);
    expect(track.notes).toEqual([]);
  });

  it("describes a payoff before any setup as exactly that", () => {
    const def = definition({ id: "c1", name: "Cold open" });
    const track = comedyTrackFor(analyzeComedy([def], sections9(), [
      beat({ comedyId: "c1", sectionId: "s1", role: "punchline" }),
      beat({ comedyId: "c1", sectionId: "s5", role: "setup" }),
    ]), "c1")!;
    expect(track.firstPayoffIndex).toBe(0);
    expect(track.firstSetupIndex).toBe(4);
    expect(track.setupToPayoffSections).toBe(-4);
    expect(track.setupToPayoffWords).toBeNull();
    expect(track.state).toBe("paid-off-with-aftermath");
  });
});
