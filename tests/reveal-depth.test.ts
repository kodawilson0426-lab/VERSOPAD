// Wave24 lane3 — reveal depth (descriptive). Pure model only:
// writer-declared secrets (truth vs cover story, holders, subjects),
// writer-tagged knowledge beats (concealment/hint/clue/misdirection/
// near-discovery/partial-reveal/disclosure/confirmation/fallout/
// echo), channel, per-beat audience state and learners, state/
// shape/build/span/audience-lead derivations, co-occurrence,
// concentration.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_REVEAL_DORMANT_SECTIONS,
  DEFAULT_REVEAL_RETURN_ABSENT_SECTIONS,
  MAX_REVEALS, MAX_REVEAL_LINKS,
  REVEAL_AFTERMATH_ROLES, REVEAL_AUDIENCE_STANCES,
  REVEAL_AUDIENCE_STANCE_DEFS, REVEAL_AUDIENCE_STATES,
  REVEAL_AUDIENCE_STATE_DEFS, REVEAL_BEAT_ROLES, REVEAL_BEAT_ROLE_DEFS,
  REVEAL_BUILDS, REVEAL_BUILD_DEFS, REVEAL_CHANNELS,
  REVEAL_CHANNEL_DEFS, REVEAL_DECLARED_FIELDS, REVEAL_DERIVED_STATES,
  REVEAL_DERIVED_STATE_DEFS, REVEAL_DISCLOSURE_ROLES, REVEAL_KINDS,
  REVEAL_KIND_DEFS, REVEAL_SCOPES, REVEAL_SCOPE_DEFS, REVEAL_SEGMENTS,
  REVEAL_SETUP_ROLES, REVEAL_SHAPES, REVEAL_SHAPE_DEFS, REVEAL_STATUSES,
  REVEAL_STATUS_DEFS, REVEAL_WEIGHTS, REVEAL_WEIGHT_DEFS,
  analyzeReveals, buildRevealDepthReport, clampRevealWeight,
  classifyRevealBuild, classifyRevealShape, compareRevealAnalyses,
  deriveRevealState, pruneRevealBeats, removeRevealBeat,
  removeRevealDefinition, revealAudienceStanceById,
  revealAudienceStateById, revealBeatFor, revealBeatKey,
  revealBeatRoleById, revealBeatsForReveal, revealBeatsForSection,
  revealBuildById, revealChannelById, revealConcentration,
  revealDeclaredFields, revealDefinitionById, revealDerivedStateById,
  revealGroupProfiles, revealKindById, revealNameKey, revealScopeById,
  revealSectionsFromSections, revealSegmentOf, revealShapeById,
  revealStatusById, revealTrackFor, sanitizeRevealBeat,
  sanitizeRevealBeats, sanitizeRevealDefinition,
  sanitizeRevealDefinitions, sanitizeRevealSection,
  sanitizeRevealSections, searchRevealDefinitions, setRevealStatus,
  upsertRevealBeat, upsertRevealDefinition,
  type RevealBeat, type RevealDefinition, type RevealSectionRef,
} from "../src/story/revealDepth";

const definition = (
  partial: Partial<RevealDefinition> & { id: string; name: string },
): RevealDefinition =>
  sanitizeRevealDefinition(partial) as RevealDefinition;

const sections9 = (): RevealSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  revealId: string, sectionId: string,
  partial: Partial<RevealBeat> = {},
): RevealBeat =>
  sanitizeRevealBeat({ revealId, sectionId, ...partial }) as RevealBeat;

// sister: revealed identity, slow burn s1..s8, fallout s9.
// letter: audience knows from s1, partial s5, never disclosed.
// culprit: misdirection s8, terminal disclosure s9 (compact).
// island: sudden mid-document disclosure s5, no setup.
// bell: withheld fate, seeded s2/s6, never disclosed on purpose.
// second: planned, declared truth, no beats.
// old: discarded/archived motive, clue s2, disclosure s3.
// debt: fallout + confirmation, no disclosure recorded.
const fixtureDefinitions = (): RevealDefinition[] => [
  definition({
    id: "sister", name: "Mara's parentage", kind: "identity",
    status: "revealed", audienceStance: "audience-behind",
    scope: "document",
    truth: "The harbourmaster is Mara's father.",
    coverStory: "Mara is a foundling the harbour took in.",
    readerQuestion: "Why does the harbourmaster watch Mara?",
    stakes: "The ferry licence passes by blood.",
    costOfReveal: "Mara loses the story she grew up in.",
    holderIds: ["harbourmaster"], subjectIds: ["mara"],
    linkedCharacterIds: ["mara"], linkedForeshadowIds: ["brass-key"],
  }),
  definition({
    id: "letter", name: "The unsent letter", kind: "past",
    status: "active", audienceStance: "audience-ahead",
    scope: "storyline", scopeLabel: "Mara",
    truth: "Mother wrote the letter and never sent it.",
    coverStory: "Mother left without a word.",
    holderIds: ["mother"], subjectIds: ["mara"],
  }),
  definition({
    id: "culprit", name: "Who cut the rope", kind: "betrayal",
    status: "revealed", audienceStance: "audience-misled",
    scope: "document", subjectIds: ["tom"],
  }),
  definition({
    id: "island", name: "The island is a ship", kind: "world-rule",
    status: "revealed", audienceStance: "audience-with",
    scope: "document",
  }),
  definition({
    id: "bell", name: "What the bell tolls for", kind: "fate",
    status: "withheld", audienceStance: "audience-behind",
    scope: "document",
  }),
  definition({
    id: "second", name: "The second harbour", kind: "object-location",
    status: "planned", audienceStance: "audience-behind",
    scope: "storyline", scopeLabel: "The ferry route",
    truth: "There is a second harbour under the cliff.",
  }),
  definition({
    id: "old", name: "The first debt", kind: "motive",
    status: "discarded", scope: "document", archived: true,
  }),
  definition({
    id: "debt", name: "The debt is paid", kind: "motive",
    status: "active", audienceStance: "audience-with",
    scope: "character", scopeLabel: "Tom", subjectIds: ["tom"],
  }),
];

const fixtureBeats = (): RevealBeat[] => [
  beat("sister", "s1", { role: "concealment", channel: "narration",
    audienceState: "unaware", weight: 1 }),
  beat("sister", "s2", { role: "clue", channel: "visual",
    audienceState: "suspects", weight: 2 }),
  beat("sister", "s4", { role: "misdirection", channel: "dialogue",
    audienceState: "misled", weight: 2 }),
  beat("sister", "s6", { role: "near-discovery", channel: "dialogue",
    audienceState: "suspects", weight: 2 }),
  beat("sister", "s7", { role: "partial-reveal", channel: "dialogue",
    audienceState: "suspects", weight: 2, learnerIds: ["mara"] }),
  beat("sister", "s8", { role: "disclosure", channel: "confession",
    audienceState: "knows", weight: 3, learnerIds: ["mara", "tom"] }),
  beat("sister", "s9", { role: "fallout", channel: "dialogue",
    audienceState: "knows", weight: 2, learnerIds: ["tom"] }),
  beat("letter", "s1", { role: "hint", channel: "narration",
    audienceState: "knows", weight: 2 }),
  beat("letter", "s3", { role: "clue", channel: "document",
    audienceState: "knows", weight: 2 }),
  beat("letter", "s5", { role: "partial-reveal", channel: "document",
    audienceState: "knows", weight: 2, learnerIds: ["mara"] }),
  beat("culprit", "s8", { role: "misdirection", channel: "dialogue",
    audienceState: "misled", weight: 2 }),
  beat("culprit", "s9", { role: "disclosure", channel: "deduction",
    audienceState: "knows", weight: 3, learnerIds: ["mara"] }),
  beat("island", "s5", { role: "disclosure", channel: "visual",
    audienceState: "knows", weight: 3 }),
  beat("bell", "s2", { role: "hint", channel: "narration",
    audienceState: "suspects", weight: 1 }),
  beat("bell", "s6", { role: "hint", channel: "visual",
    audienceState: "suspects", weight: 1 }),
  beat("old", "s2", { role: "clue", channel: "dialogue",
    audienceState: "suspects", weight: 2 }),
  beat("old", "s3", { role: "disclosure", channel: "dialogue",
    audienceState: "knows", weight: 2, learnerIds: ["tom"] }),
  beat("debt", "s4", { role: "fallout", channel: "dialogue",
    audienceState: "knows", weight: 2, learnerIds: ["tom"] }),
  beat("debt", "s5", { role: "confirmation", channel: "document",
    audienceState: "knows", weight: 2 }),
];

const fixtureAnalysis = () =>
  analyzeReveals(fixtureDefinitions(), fixtureBeats(), sections9());

describe("vocabularies", () => {
  it("defs cover every vocab id exactly once", () => {
    const pairs = [
      [REVEAL_KINDS, REVEAL_KIND_DEFS],
      [REVEAL_STATUSES, REVEAL_STATUS_DEFS],
      [REVEAL_AUDIENCE_STANCES, REVEAL_AUDIENCE_STANCE_DEFS],
      [REVEAL_SCOPES, REVEAL_SCOPE_DEFS],
      [REVEAL_BEAT_ROLES, REVEAL_BEAT_ROLE_DEFS],
      [REVEAL_CHANNELS, REVEAL_CHANNEL_DEFS],
      [REVEAL_AUDIENCE_STATES, REVEAL_AUDIENCE_STATE_DEFS],
      [REVEAL_DERIVED_STATES, REVEAL_DERIVED_STATE_DEFS],
      [REVEAL_SHAPES, REVEAL_SHAPE_DEFS],
      [REVEAL_BUILDS, REVEAL_BUILD_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id).sort()).toEqual([...ids].sort());
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(REVEAL_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...REVEAL_WEIGHTS]);
    expect(REVEAL_SEGMENTS).toEqual(["opening", "middle", "closing"]);
  });

  it("role groups partition the named roles", () => {
    const grouped = [
      ...REVEAL_SETUP_ROLES, ...REVEAL_DISCLOSURE_ROLES,
      ...REVEAL_AFTERMATH_ROLES,
    ];
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped, "unspecified"].sort())
      .toEqual([...REVEAL_BEAT_ROLES].sort());
  });

  it("byId lookups hit and miss", () => {
    expect(revealKindById("identity")?.name).toBe("Identity");
    expect(revealStatusById("withheld")?.name).toBe("Withheld");
    expect(revealAudienceStanceById("audience-ahead")?.name)
      .toBe("Audience ahead");
    expect(revealScopeById("song")?.name).toBe("Song");
    expect(revealBeatRoleById("near-discovery")?.name)
      .toBe("Near discovery");
    expect(revealChannelById("deduction")?.name).toBe("Deduction");
    expect(revealAudienceStateById("misled")?.name).toBe("Misled");
    expect(revealDerivedStateById("revealed-with-fallout")?.name)
      .toBe("Revealed with fallout");
    expect(revealShapeById("terminal-reveal")?.name)
      .toBe("Terminal reveal");
    expect(revealBuildById("slow-burn")?.name).toBe("Slow burn");
    expect(revealKindById("nope")).toBeNull();
    expect(revealStatusById("")).toBeNull();
    expect(revealBeatRoleById("payoff")).toBeNull();
    expect(revealBuildById("bookended")).toBeNull();
  });

  it("clampRevealWeight accepts only 1..3 integers", () => {
    expect(clampRevealWeight(1)).toBe(1);
    expect(clampRevealWeight(3.9)).toBe(3);
    expect(clampRevealWeight(0)).toBeNull();
    expect(clampRevealWeight(4)).toBeNull();
    expect(clampRevealWeight("2")).toBeNull();
    expect(clampRevealWeight(Number.NaN)).toBeNull();
  });

  it("defaults are the documented thresholds", () => {
    expect(DEFAULT_REVEAL_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_REVEAL_DORMANT_SECTIONS).toBe(3);
    expect(MAX_REVEALS).toBe(300);
    expect(MAX_REVEAL_LINKS).toBe(50);
  });
});

describe("sanitizeRevealDefinition", () => {
  it("rejects junk and missing id/name", () => {
    expect(sanitizeRevealDefinition(null)).toBeNull();
    expect(sanitizeRevealDefinition("x")).toBeNull();
    expect(sanitizeRevealDefinition({ name: "A" })).toBeNull();
    expect(sanitizeRevealDefinition({ id: "a" })).toBeNull();
    expect(sanitizeRevealDefinition({ id: "  ", name: "A" })).toBeNull();
  });

  it("defaults vocab to unspecified and cleans text/links", () => {
    const d = sanitizeRevealDefinition({
      id: " a ", name: "  The   Secret ", kind: "bogus",
      status: "withheld", audienceStance: 7, scope: "document",
      scopeLabel: "  Mara   arc ",
      truth: "  It   was  her. ",
      holderIds: ["mara", "mara", "", 3, " tom "],
      subjectIds: "mara",
      archived: "yes", createdAt: -5, updatedAt: 12.9,
    }) as RevealDefinition;
    expect(d.id).toBe("a");
    expect(d.name).toBe("The Secret");
    expect(d.kind).toBe("unspecified");
    expect(d.status).toBe("withheld");
    expect(d.audienceStance).toBe("unspecified");
    expect(d.scopeLabel).toBe("Mara arc");
    expect(d.truth).toBe("It was her.");
    expect(d.holderIds).toEqual(["mara", "tom"]);
    expect(d.subjectIds).toEqual([]);
    expect(d.archived).toBe(false);
    expect(d.createdAt).toBe(0);
    expect(d.updatedAt).toBe(12);
  });

  it("caps link lists and list size; later duplicate id wins", () => {
    const many = Array.from({ length: 80 }, (_, i) => `h${i}`);
    const d = definition({ id: "x", name: "X", holderIds: many });
    expect(d.holderIds).toHaveLength(MAX_REVEAL_LINKS);
    const list = sanitizeRevealDefinitions([
      { id: "a", name: "First" },
      { id: "b", name: "Bee" },
      { id: "a", name: "Second" },
      "junk",
      null,
    ]);
    expect(list.map((x) => x.id)).toEqual(["b", "a"]);
    expect(list[1]?.name).toBe("Second");
    expect(sanitizeRevealDefinitions("nope")).toEqual([]);
    const capped = sanitizeRevealDefinitions(
      Array.from({ length: MAX_REVEALS + 5 }, (_, i) => ({
        id: `r${i}`, name: `R${i}`,
      })));
    expect(capped).toHaveLength(MAX_REVEALS);
  });
});

describe("definition edits", () => {
  it("upsert replaces, appends, and never mutates the input", () => {
    const start = fixtureDefinitions();
    const replaced = upsertRevealDefinition(start, {
      id: "bell", name: "The bell, renamed", status: "active",
    });
    expect(replaced.ok).toBe(true);
    expect(replaced.definitions).toHaveLength(start.length);
    expect(replaced.definitions[replaced.definitions.length - 1]?.id)
      .toBe("bell");
    expect(start.find((d) => d.id === "bell")?.name)
      .toBe("What the bell tolls for");
    const appended = upsertRevealDefinition(start, {
      id: "new", name: "New secret",
    });
    expect(appended.definitions).toHaveLength(start.length + 1);
    const invalid = upsertRevealDefinition(start, { id: "x" });
    expect(invalid.ok).toBe(false);
    expect(invalid.definitions).toEqual(start);
    expect(invalid.definitions).not.toBe(start);
  });

  it("remove, byId, and setRevealStatus", () => {
    const start = fixtureDefinitions();
    expect(removeRevealDefinition(start, "bell")
      .some((d) => d.id === "bell")).toBe(false);
    expect(revealDefinitionById(start, "sister")?.kind)
      .toBe("identity");
    expect(revealDefinitionById(start, "nope")).toBeNull();
    const withheld = setRevealStatus(start, "letter", "withheld");
    expect(withheld.ok).toBe(true);
    expect(withheld.definitions.find((d) => d.id === "letter")?.status)
      .toBe("withheld");
    // Reveals are not exclusive: revealing one touches no other.
    const revealed = setRevealStatus(start, "letter", "revealed");
    expect(revealed.definitions.filter((d) => d.status === "revealed"))
      .toHaveLength(4);
    expect(setRevealStatus(start, "nope", "revealed").ok).toBe(false);
    expect(setRevealStatus(
      start, "letter", "bogus" as never).ok).toBe(false);
    expect(start.find((d) => d.id === "letter")?.status).toBe("active");
  });

  it("declared fields checklist", () => {
    const sister = fixtureDefinitions()[0] as RevealDefinition;
    const fields = revealDeclaredFields(sister);
    expect(fields.missing).toEqual(["notes"]);
    expect(fields.declared).toEqual(
      REVEAL_DECLARED_FIELDS.filter((f) => f !== "notes"));
    const second = fixtureDefinitions()
      .find((d) => d.id === "second") as RevealDefinition;
    expect(revealDeclaredFields(second).declared).toEqual([
      "kind", "status", "audienceStance", "scope", "truth",
    ]);
    const bare = definition({ id: "bare", name: "Bare" });
    expect(revealDeclaredFields(bare).declared).toEqual([]);
    expect(revealDeclaredFields(bare).missing)
      .toEqual([...REVEAL_DECLARED_FIELDS]);
  });

  it("search matches truth, cover story, and question", () => {
    const start = fixtureDefinitions();
    expect(searchRevealDefinitions(start, "harbourmaster")
      .map((d) => d.id)).toEqual(["sister"]);
    expect(searchRevealDefinitions(start, "foundling")
      .map((d) => d.id)).toEqual(["sister"]);
    expect(searchRevealDefinitions(start, "  "))
      .toHaveLength(start.length);
    expect(searchRevealDefinitions(start, "zzz")).toEqual([]);
    expect(revealNameKey("  The   Bell ")).toBe("the bell");
  });
});

describe("sections and beats", () => {
  it("sanitizeRevealSections dedupes first-wins and counts drops", () => {
    const result = sanitizeRevealSections([
      { id: "s1", title: " One ", chapterId: " ch1 ", kind: "scene",
        wordCount: 120.9 },
      { id: "s1", title: "Duplicate" },
      { title: "No id" },
      "junk",
      { id: "s2", wordCount: -3 },
    ]);
    expect(result.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(result.sections[0]).toEqual({
      id: "s1", title: "One", chapterId: "ch1", kind: "scene",
      wordCount: 120,
    });
    expect(result.sections[1]?.wordCount).toBeNull();
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(2);
    expect(sanitizeRevealSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
    expect(sanitizeRevealSection(null)).toBeNull();
    expect(revealSectionsFromSections([{ id: "a" }, { id: "a" }]))
      .toHaveLength(1);
  });

  it("sanitizeRevealBeat defaults and learner cleaning", () => {
    expect(sanitizeRevealBeat(null)).toBeNull();
    expect(sanitizeRevealBeat({ revealId: "a" })).toBeNull();
    const b = sanitizeRevealBeat({
      revealId: " a ", sectionId: " s1 ", role: "bogus",
      channel: "confession", audienceState: "knows", weight: 9,
      learnerIds: ["mara", "mara", " tom "], note: "  a   note ",
    }) as RevealBeat;
    expect(b.revealId).toBe("a");
    expect(b.role).toBe("unspecified");
    expect(b.channel).toBe("confession");
    expect(b.weight).toBe(2);
    expect(b.learnerIds).toEqual(["mara", "tom"]);
    expect(b.note).toBe("a note");
  });

  it("beat list edits keyed by reveal+section+role", () => {
    const beats = fixtureBeats();
    expect(revealBeatKey("a", "s1", "clue")).toBe("a\ns1\nclue");
    const deduped = sanitizeRevealBeats([
      { revealId: "a", sectionId: "s1", role: "clue", weight: 1 },
      { revealId: "a", sectionId: "s1", role: "clue", weight: 3 },
      { revealId: "a", sectionId: "s1", role: "hint" },
      "junk",
    ]);
    expect(deduped).toHaveLength(2);
    expect(deduped[0]?.weight).toBe(3);
    expect(sanitizeRevealBeats("nope")).toEqual([]);
    const upserted = upsertRevealBeat(beats, {
      revealId: "bell", sectionId: "s9", role: "disclosure",
    });
    expect(upserted.ok).toBe(true);
    expect(upserted.beats).toHaveLength(beats.length + 1);
    expect(upsertRevealBeat(beats, { revealId: "bell" }).ok).toBe(false);
    expect(removeRevealBeat(beats, "bell", "s2", "hint"))
      .toHaveLength(beats.length - 1);
    expect(revealBeatFor(beats, "sister", "s8", "disclosure")
      ?.channel).toBe("confession");
    expect(revealBeatFor(beats, "sister", "s8", "clue")).toBeNull();
    expect(revealBeatsForReveal(beats, "sister")).toHaveLength(7);
    expect(revealBeatsForSection(beats, "s5")).toHaveLength(3);
  });

  it("pruneRevealBeats reports dropped beats", () => {
    const beats = [
      ...fixtureBeats(),
      beat("ghost", "s1", { role: "clue" }),
      beat("bell", "s99", { role: "clue" }),
    ];
    const pruned = pruneRevealBeats(
      beats, fixtureDefinitions(), sections9());
    expect(pruned.beats).toHaveLength(19);
    expect(pruned.dropped.map((b) => b.revealId))
      .toEqual(["ghost", "bell"]);
  });
});

describe("deriveRevealState / shape / build", () => {
  it("state precedence table", () => {
    const base = { hasSetup: false, hasPartial: false,
      hasDisclosure: false, hasAftermath: false, beatCount: 1 };
    expect(deriveRevealState({ ...base, beatCount: 0 })).toBe("unplaced");
    expect(deriveRevealState(base)).toBe("touched");
    expect(deriveRevealState({ ...base, hasSetup: true }))
      .toBe("seeded");
    expect(deriveRevealState({ ...base, hasAftermath: true }))
      .toBe("fallout-without-reveal");
    expect(deriveRevealState(
      { ...base, hasPartial: true, hasAftermath: true }))
      .toBe("partially-revealed");
    expect(deriveRevealState({ ...base, hasDisclosure: true }))
      .toBe("revealed");
    expect(deriveRevealState(
      { ...base, hasDisclosure: true, hasAftermath: true }))
      .toBe("revealed-with-fallout");
  });

  it("shape names the disclosure third, terminal last section", () => {
    const shape = (disclosureIndex: number | null, beatCount = 3) =>
      classifyRevealShape({ sectionCount: 9, beatCount, disclosureIndex });
    expect(shape(null, 0)).toBe("unplaced");
    expect(shape(null)).toBe("unrevealed");
    expect(shape(0)).toBe("early-reveal");
    expect(shape(2)).toBe("early-reveal");
    expect(shape(3)).toBe("mid-reveal");
    expect(shape(5)).toBe("mid-reveal");
    expect(shape(6)).toBe("late-reveal");
    expect(shape(7)).toBe("late-reveal");
    expect(shape(8)).toBe("terminal-reveal");
    expect(classifyRevealShape(
      { sectionCount: 0, beatCount: 1, disclosureIndex: 0 }))
      .toBe("unplaced");
    expect(revealSegmentOf(0, 9)).toBe(0);
    expect(revealSegmentOf(4, 9)).toBe(1);
    expect(revealSegmentOf(8, 9)).toBe(2);
    expect(revealSegmentOf(5, 0)).toBe(0);
  });

  it("build thresholds: sudden, compact, extended, slow burn", () => {
    const build = (
      firstSetupIndex: number | null, disclosureIndex: number | null,
      sectionCount = 9, beatCount = 3,
    ) => classifyRevealBuild(
      { sectionCount, beatCount, firstSetupIndex, disclosureIndex });
    expect(build(0, null)).toBe("unrevealed");
    expect(build(0, 4, 9, 0)).toBe("unplaced");
    expect(build(null, 4)).toBe("sudden");
    expect(build(6, 4)).toBe("sudden"); // setup only after disclosure
    expect(build(4, 4)).toBe("compact"); // same-section setup counts
    expect(build(2, 4)).toBe("compact");
    expect(build(1, 4)).toBe("extended"); // span 3, share 3/8
    expect(build(0, 4)).toBe("slow-burn"); // span 4, share 1/2
    expect(build(0, 7)).toBe("slow-burn");
    // A tiny document is not all slow burn: span 2 of 2 is compact.
    expect(build(0, 2, 3)).toBe("compact");
  });
});

describe("fixture tracks", () => {
  it("sister: slow-burn late reveal with fallout", () => {
    const track = revealTrackFor(fixtureAnalysis(), "sister");
    expect(track).not.toBeNull();
    const t = track as NonNullable<typeof track>;
    expect(t.state).toBe("revealed-with-fallout");
    expect(t.shape).toBe("late-reveal");
    expect(t.build).toBe("slow-burn");
    expect(t.statusMismatch).toBe(false);
    expect(t.beatCount).toBe(7);
    expect(t.sectionCount).toBe(7);
    expect(t.coverage).toBe(0.7778);
    expect(t.setupCount).toBe(4);
    expect(t.disclosureGroupCount).toBe(2);
    expect(t.aftermathCount).toBe(1);
    expect(t.concealmentCount).toBe(1);
    expect(t.clueCount).toBe(1);
    expect(t.misdirectionCount).toBe(1);
    expect(t.nearDiscoveryCount).toBe(1);
    expect(t.partialCount).toBe(1);
    expect(t.disclosureCount).toBe(1);
    expect(t.falloutCount).toBe(1);
    expect(t.firstSetupIndex).toBe(0);
    expect(t.firstPartialIndex).toBe(6);
    expect(t.firstDisclosureIndex).toBe(7);
    expect(t.firstDisclosurePosition).toBe(0.88);
    expect(t.disclosureChannel).toBe("confession");
    expect(t.disclosureWeight).toBe(3);
    expect(t.setupToDisclosureSections).toBe(7);
    expect(t.setupToDisclosureShare).toBe(0.875);
    expect(t.setupToDisclosureWords).toBe(700);
    expect(t.falloutSections).toBe(1);
    expect(t.setupBeforeDisclosureCount).toBe(4);
    expect(t.setupAfterDisclosureCount).toBe(0);
    expect(t.partialBeforeDisclosureCount).toBe(1);
    expect(t.beatsAfterDisclosure).toBe(1);
    expect(t.finalBeatRole).toBe("fallout");
    expect(t.audienceKnowsIndex).toBe(7);
    expect(t.audienceLeadSections).toBe(0);
    expect(t.audienceAhead).toBe(false);
    expect(t.finalAudienceState).toBe("knows");
    expect(t.audienceTransitions).toEqual([
      { sectionIndex: 1, sectionId: "s2",
        from: "unaware", to: "suspects" },
      { sectionIndex: 3, sectionId: "s4",
        from: "suspects", to: "misled" },
      { sectionIndex: 5, sectionId: "s6",
        from: "misled", to: "suspects" },
      { sectionIndex: 7, sectionId: "s8",
        from: "suspects", to: "knows" },
    ]);
    expect(t.learners).toEqual([
      { learnerId: "mara", firstLearnIndex: 6, beatCount: 2,
        isHolder: false, isSubject: true },
      { learnerId: "tom", firstLearnIndex: 7, beatCount: 2,
        isHolder: false, isSubject: false },
    ]);
    expect(t.firstLearnerIndex).toBe(6);
    expect(t.audienceKnowsBeforeFirstLearner).toBe(false);
    expect(t.holderLearnerIds).toEqual([]);
    expect(t.subjectLearnerIds).toEqual(["mara"]);
    expect(t.segments).toEqual([
      { segment: "opening", beatCount: 2, setupCount: 2,
        disclosureCount: 0, aftermathCount: 0 },
      { segment: "middle", beatCount: 2, setupCount: 2,
        disclosureCount: 0, aftermathCount: 0 },
      { segment: "closing", beatCount: 3, setupCount: 0,
        disclosureCount: 2, aftermathCount: 1 },
    ]);
    expect(t.runs).toEqual([
      { startIndex: 0, endIndex: 1, length: 2 },
      { startIndex: 3, endIndex: 3, length: 1 },
      { startIndex: 5, endIndex: 8, length: 4 },
    ]);
    expect(t.returns).toEqual([]);
    expect(t.longestGap).toBe(1);
    expect(t.sectionsBeforeFirstBeat).toBe(0);
    expect(t.sectionsAfterLastBeat).toBe(0);
    expect(t.meanWeight).toBe(2);
    expect(t.maxWeight).toBe(3);
    expect(t.weightDirection).toBe("mixed");
    expect(t.notes).toEqual([]);
    expect(t.channelMix[0]).toEqual(
      { id: "dialogue", count: 4, share: 0.5714 });
    expect(t.audienceStateMix.map((m) => m.id))
      .toEqual(["suspects", "knows", "unaware", "misled"]);
  });

  it("letter: audience ahead, partial, dormant", () => {
    const t = revealTrackFor(fixtureAnalysis(), "letter") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(t.state).toBe("partially-revealed");
    expect(t.shape).toBe("unrevealed");
    expect(t.build).toBe("unrevealed");
    expect(t.setupToDisclosureSections).toBeNull();
    expect(t.audienceKnowsIndex).toBe(0);
    expect(t.audienceLeadSections).toBeNull();
    expect(t.audienceAhead).toBe(false);
    expect(t.audienceTransitions).toEqual([]);
    expect(t.audienceKnowsBeforeFirstLearner).toBe(true);
    expect(t.subjectLearnerIds).toEqual(["mara"]);
    expect(t.sectionsAfterLastBeat).toBe(4);
    expect(t.weightDirection).toBe("flat");
    expect(t.notes.map((n) => n.code)).toEqual([
      "partial-without-disclosure",
      "audience-knows-undisclosed",
      "dormant-reveal",
    ]);
  });

  it("culprit, island, bell, second, old, debt tracks", () => {
    const analysis = fixtureAnalysis();
    const culprit = revealTrackFor(analysis, "culprit") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(culprit.state).toBe("revealed");
    expect(culprit.shape).toBe("terminal-reveal");
    expect(culprit.build).toBe("compact");
    expect(culprit.setupToDisclosureSections).toBe(1);
    expect(culprit.setupToDisclosureShare).toBe(0.125);
    expect(culprit.setupToDisclosureWords).toBe(100);
    expect(culprit.audienceTransitions).toEqual([
      { sectionIndex: 8, sectionId: "s9", from: "misled", to: "knows" },
    ]);
    expect(culprit.notes).toEqual([]);

    const island = revealTrackFor(analysis, "island") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(island.state).toBe("revealed");
    expect(island.shape).toBe("mid-reveal");
    expect(island.build).toBe("sudden");
    expect(island.setupToDisclosureSections).toBeNull();
    expect(island.weightDirection).toBe("single");
    expect(island.notes.map((n) => n.code))
      .toEqual(["disclosure-without-setup"]);

    const bell = revealTrackFor(analysis, "bell") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(bell.state).toBe("seeded");
    expect(bell.shape).toBe("unrevealed");
    expect(bell.finalAudienceState).toBe("suspects");
    expect(bell.audienceKnowsIndex).toBeNull();
    expect(bell.sectionsAfterLastBeat).toBe(3);
    // Withheld is a design: no dormant or partial nagging.
    expect(bell.notes).toEqual([]);

    const second = revealTrackFor(analysis, "second") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(second.state).toBe("unplaced");
    expect(second.shape).toBe("unplaced");
    expect(second.build).toBe("unplaced");
    expect(second.statusMismatch).toBe(false);
    expect(second.beatCount).toBe(0);
    expect(second.meanWeight).toBeNull();
    expect(second.weightDirection).toBe("none");
    expect(second.finalAudienceState).toBe("unspecified");
    expect(second.notes).toEqual([]);

    const old = revealTrackFor(analysis, "old") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(old.state).toBe("revealed");
    expect(old.shape).toBe("early-reveal");
    expect(old.build).toBe("compact");
    expect(old.archived).toBe(true);
    expect(old.notes.map((n) => n.code))
      .toEqual(["discarded-but-revealed"]);

    const debt = revealTrackFor(analysis, "debt") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(debt.state).toBe("fallout-without-reveal");
    expect(debt.confirmationCount).toBe(1);
    expect(debt.subjectLearnerIds).toEqual(["tom"]);
    expect(debt.notes.map((n) => n.code)).toEqual([
      "fallout-without-reveal",
      "audience-knows-undisclosed",
      "dormant-reveal",
    ]);
    expect(revealTrackFor(analysis, "nope")).toBeNull();
  });
});

describe("fixture portfolio", () => {
  it("counts, lists, mixes, spans, concentration", () => {
    const a = fixtureAnalysis();
    expect(a.revealCount).toBe(8);
    expect(a.activeRevealCount).toBe(7);
    expect(a.archivedRevealCount).toBe(1);
    expect(a.sectionCount).toBe(9);
    expect(a.beatCount).toBe(19);
    expect(a.danglingBeatCount).toBe(0);
    expect(a.taggedSectionCount).toBe(9);
    expect(a.coverage).toBe(1);
    expect(a.revealedRevealIds)
      .toEqual(["sister", "culprit", "island", "old"]);
    expect(a.partiallyRevealedRevealIds).toEqual(["letter"]);
    expect(a.seededRevealIds).toEqual(["bell"]);
    expect(a.unrevealedRevealIds).toEqual(["letter", "bell", "debt"]);
    expect(a.withheldRevealIds).toEqual(["bell"]);
    expect(a.suddenRevealIds).toEqual(["island"]);
    expect(a.slowBurnRevealIds).toEqual(["sister"]);
    expect(a.terminalRevealIds).toEqual(["culprit"]);
    expect(a.audienceAheadRevealIds).toEqual([]);
    expect(a.finalSectionRevealIds).toEqual(["culprit", "sister"]);
    expect(a.firstDisclosureIndex).toBe(2);
    expect(a.lastDisclosureIndex).toBe(8);
    expect(a.sectionsAfterLastDisclosure).toBe(0);
    expect(a.spanStats).toEqual({
      spannedCount: 3, spans: [1, 1, 7], minSpan: 1, medianSpan: 1,
      maxSpan: 7, meanSpan: 3, meanSpanShare: 0.375,
    });
    expect(a.concentration).toEqual({
      entropy: 1.7622, effectiveRevealCount: 5.83,
      topRevealId: "sister", topShare: 0.3684, beatenRevealCount: 7,
    });
    expect(a.kindMix[0]).toEqual(
      { id: "motive", count: 2, share: 0.25 });
    expect(a.statusMix.map((m) => [m.id, m.count])).toEqual([
      ["revealed", 3], ["active", 2], ["planned", 1],
      ["withheld", 1], ["discarded", 1],
    ]);
    expect(a.stateMix[0]).toEqual(
      { id: "revealed", count: 3, share: 0.375 });
    expect(a.shapeMix[0]).toEqual(
      { id: "unrevealed", count: 3, share: 0.375 });
    expect(a.buildMix.map((m) => [m.id, m.count])).toEqual([
      ["unrevealed", 3], ["compact", 2], ["unplaced", 1],
      ["sudden", 1], ["slow-burn", 1],
    ]);
    expect(a.roleMix.map((m) => [m.id, m.count])).toEqual([
      ["disclosure", 4], ["hint", 3], ["clue", 3],
      ["misdirection", 2], ["partial-reveal", 2], ["fallout", 2],
      ["concealment", 1], ["near-discovery", 1], ["confirmation", 1],
    ]);
    expect(a.channelMix.map((m) => [m.id, m.count])).toEqual([
      ["dialogue", 8], ["document", 3], ["narration", 3],
      ["visual", 3], ["confession", 1], ["deduction", 1],
    ]);
    expect(a.audienceStateMix.map((m) => [m.id, m.count])).toEqual([
      ["knows", 10], ["suspects", 6], ["misled", 2], ["unaware", 1],
    ]);
    expect(a.audienceStanceMix[0]).toEqual(
      { id: "audience-behind", count: 3, share: 0.375 });
    expect(a.scopeMix.map((m) => [m.id, m.count])).toEqual([
      ["document", 5], ["storyline", 2], ["character", 1],
    ]);
    expect(a.segmentTotals).toEqual([
      { segment: "opening", beatCount: 7, setupCount: 6,
        disclosureCount: 1, aftermathCount: 0 },
      { segment: "middle", beatCount: 7, setupCount: 3,
        disclosureCount: 2, aftermathCount: 2 },
      { segment: "closing", beatCount: 5, setupCount: 1,
        disclosureCount: 3, aftermathCount: 1 },
    ]);
  });

  it("section profiles", () => {
    const a = fixtureAnalysis();
    const s1 = a.sectionProfiles[0] as
      (typeof a.sectionProfiles)[number];
    expect(s1.beatCount).toBe(2);
    expect(s1.revealIds).toEqual(["letter", "sister"]);
    expect(s1.setupRevealIds).toEqual(["letter", "sister"]);
    expect(s1.disclosureRevealIds).toEqual([]);
    expect(s1.meanWeight).toBe(1.5);
    const s5 = a.sectionProfiles[4] as
      (typeof a.sectionProfiles)[number];
    expect(s5.beatCount).toBe(3);
    expect(s5.disclosureRevealIds).toEqual(["island", "letter"]);
    expect(s5.fullDisclosureRevealIds).toEqual(["island"]);
    expect(s5.aftermathRevealIds).toEqual(["debt"]);
    expect(s5.meanWeight).toBe(2.33);
    const s9 = a.sectionProfiles[8] as
      (typeof a.sectionProfiles)[number];
    expect(s9.segment).toBe("closing");
    expect(s9.revealIds).toEqual(["culprit", "sister"]);
    expect(s9.fullDisclosureRevealIds).toEqual(["culprit"]);
    expect(s9.aftermathRevealIds).toEqual(["sister"]);
    expect(s9.meanWeight).toBe(2.5);
  });

  it("co-occurrence: shared sections, relations, handovers", () => {
    const a = fixtureAnalysis();
    const pair = (x: string, y: string) => a.cooccurrence.find(
      (c) => c.revealAId === x && c.revealBId === y);
    expect(a.cooccurrence[0]?.revealAId).toBe("sister");
    expect(a.cooccurrence[0]?.revealBId).toBe("bell");
    const sisterBell = pair("sister", "bell");
    expect(sisterBell?.sharedSectionIds).toEqual(["s2", "s6"]);
    expect(sisterBell?.jaccard).toBe(0.2857);
    expect(sisterBell?.relation).toBe("superset");
    const sisterCulprit = pair("sister", "culprit");
    expect(sisterCulprit?.sharedSectionIds).toEqual(["s8", "s9"]);
    expect(sisterCulprit?.disclosureSharedSectionIds).toEqual([]);
    expect(sisterCulprit?.setupDisclosureSharedSectionIds)
      .toEqual(["s8"]);
    const sisterLetter = pair("sister", "letter");
    expect(sisterLetter?.sharedSectionIds).toEqual(["s1"]);
    expect(sisterLetter?.jaccard).toBe(0.1111);
    expect(sisterLetter?.relation).toBe("overlap");
    expect(pair("culprit", "debt")).toBeUndefined();
    expect(pair("sister", "second")).toBeUndefined();
  });

  it("portfolio notes are track notes, no portfolio extras here", () => {
    const a = fixtureAnalysis();
    expect(a.notes.map((n) => n.code)).toEqual([
      "partial-without-disclosure",
      "audience-knows-undisclosed",
      "dormant-reveal",
      "disclosure-without-setup",
      "discarded-but-revealed",
      "fallout-without-reveal",
      "audience-knows-undisclosed",
      "dormant-reveal",
    ]);
    expect(a.notes.every((n) => n.severity === "info")).toBe(true);
  });

  it("group profiles by kind/status/chapter/sectionKind", () => {
    const defs = fixtureDefinitions();
    const beats = fixtureBeats();
    const sections = sections9();
    const byKind = revealGroupProfiles(defs, beats, sections, "kind");
    expect(byKind.map((g) => g.key)).toEqual([
      "identity", "motive", "past", "betrayal", "fate",
      "world-rule", "object-location",
    ]);
    const motive = byKind.find((g) => g.key === "motive");
    expect(motive).toEqual({
      key: "motive", revealCount: 2, sectionCount: 4, beatCount: 4,
      setupCount: 1, disclosureCount: 1, aftermathCount: 2,
      revealedCount: 1, withheldCount: 0,
      meanSetupToDisclosureSpan: 1,
    });
    const byStatus = revealGroupProfiles(defs, beats, sections, "status");
    const revealed = byStatus.find((g) => g.key === "revealed");
    expect(revealed?.revealCount).toBe(3);
    expect(revealed?.beatCount).toBe(10);
    expect(revealed?.meanSetupToDisclosureSpan).toBe(4);
    const byChapter = revealGroupProfiles(
      defs, beats, sections, "chapter");
    expect(byChapter.map((g) => [g.key, g.beatCount])).toEqual([
      ["ch1", 7], ["ch2", 7], ["ch3", 5],
    ]);
    expect(byChapter[0]?.revealCount).toBe(4);
    expect(byChapter[0]?.meanSetupToDisclosureSpan).toBe(4);
    expect(byChapter[2]?.revealedCount).toBe(2);
    const byKindOfSection = revealGroupProfiles(
      defs, beats, sections, "sectionKind");
    expect(byKindOfSection.map((g) => [g.key, g.beatCount])).toEqual([
      ["scene", 17], ["verse", 2],
    ]);
    expect(byKindOfSection[1]?.meanSetupToDisclosureSpan).toBe(4);
    const byStance = revealGroupProfiles(
      defs, beats, sections, "audienceStance");
    expect(byStance.find((g) => g.key === "audience-ahead")
      ?.beatCount).toBe(3);
    const byScope = revealGroupProfiles(defs, beats, sections, "scope");
    expect(byScope.find((g) => g.key === "document")?.revealCount)
      .toBe(5);
  });

  it("report headline", () => {
    const report = buildRevealDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline).toEqual({
      revealCount: 8, activeRevealCount: 7, sectionCount: 9,
      beatCount: 19, taggedSectionCount: 9, coverage: 1,
      revealedCount: 4, partiallyRevealedCount: 1, unrevealedCount: 3,
      withheldCount: 1, suddenCount: 1, slowBurnCount: 1,
      terminalCount: 1, audienceAheadCount: 0,
      medianSetupToDisclosureSpan: 1, sectionsAfterLastDisclosure: 0,
      topRevealId: "sister", topShare: 0.3684,
      effectiveRevealCount: 5.83,
    });
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byStatus.length).toBeGreaterThan(0);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toEqual(report.analysis.notes);
  });
});

describe("knowledge movement", () => {
  it("dramatic irony: audience knows sections before disclosure", () => {
    const defs = [definition({
      id: "trap", name: "The trap is set", kind: "betrayal",
      status: "revealed", audienceStance: "audience-ahead",
      holderIds: ["villain"], subjectIds: ["hero"],
    })];
    const beats = [
      beat("trap", "s1", { role: "hint", channel: "narration",
        audienceState: "knows", weight: 2 }),
      beat("trap", "s3", { role: "near-discovery",
        channel: "dialogue", audienceState: "knows", weight: 2 }),
      beat("trap", "s4", { role: "disclosure", channel: "discovery",
        audienceState: "knows", weight: 3, learnerIds: ["hero"] }),
    ];
    const a = analyzeReveals(defs, beats, sections9());
    const t = revealTrackFor(a, "trap") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(t.audienceKnowsIndex).toBe(0);
    expect(t.audienceLeadSections).toBe(3);
    expect(t.audienceAhead).toBe(true);
    expect(t.audienceKnowsBeforeFirstLearner).toBe(true);
    expect(t.subjectLearnerIds).toEqual(["hero"]);
    expect(a.audienceAheadRevealIds).toEqual(["trap"]);
    expect(t.notes.map((n) => n.code))
      .toEqual(["audience-ahead-of-disclosure"]);
  });

  it("holder re-learning, second disclosure, setup after disclosure", () => {
    const defs = [definition({
      id: "twice", name: "Told twice", status: "revealed",
      holderIds: ["keeper"],
    })];
    const beats = [
      beat("twice", "s2", { role: "clue", audienceState: "suspects" }),
      beat("twice", "s4", { role: "disclosure",
        audienceState: "knows", learnerIds: ["keeper"] }),
      beat("twice", "s6", { role: "hint", audienceState: "knows" }),
      beat("twice", "s7", { role: "disclosure",
        audienceState: "knows", learnerIds: ["heir"] }),
    ];
    const a = analyzeReveals(defs, beats, sections9());
    const t = revealTrackFor(a, "twice") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(t.disclosureCount).toBe(2);
    expect(t.firstDisclosureIndex).toBe(3);
    expect(t.lastDisclosureIndex).toBe(6);
    expect(t.setupAfterDisclosureCount).toBe(1);
    expect(t.holderLearnerIds).toEqual(["keeper"]);
    expect(t.notes.map((n) => n.code)).toEqual([
      "setup-after-disclosure",
      "multiple-disclosures",
      "holder-learns-again",
    ]);
  });

  it("status mismatches: revealed-undisclosed, withheld-disclosed", () => {
    const defs = [
      definition({ id: "early", name: "Filed early",
        status: "revealed" }),
      definition({ id: "kept", name: "Meant to keep",
        status: "withheld" }),
      definition({ id: "plan", name: "Still a plan",
        status: "planned" }),
    ];
    const beats = [
      beat("early", "s1", { role: "clue", audienceState: "suspects" }),
      beat("kept", "s2", { role: "disclosure",
        audienceState: "knows" }),
      beat("plan", "s3", { role: "disclosure",
        audienceState: "knows" }),
    ];
    const a = analyzeReveals(defs, beats, sections9());
    for (const id of ["early", "kept", "plan"]) {
      const t = revealTrackFor(a, id) as
        NonNullable<ReturnType<typeof revealTrackFor>>;
      expect(t.statusMismatch).toBe(true);
      expect(t.notes.map((n) => n.code)).toContain("status-mismatch");
    }
    // A disclosed secret with no audience tag is described too.
    const untagged = analyzeReveals(
      [definition({ id: "u", name: "Untagged", status: "revealed" })],
      [beat("u", "s1", { role: "clue" }),
        beat("u", "s2", { role: "disclosure" })],
      sections9());
    expect(revealTrackFor(untagged, "u")?.notes.map((n) => n.code))
      .toEqual(["disclosed-audience-unrecorded"]);
  });

  it("audience transitions skip unspecified beats", () => {
    const defs = [definition({ id: "x", name: "X", status: "active" })];
    const beats = [
      beat("x", "s1", { role: "hint", audienceState: "suspects" }),
      beat("x", "s2", { role: "clue" }),
      beat("x", "s3", { role: "misdirection",
        audienceState: "misled" }),
      beat("x", "s4", { role: "echo", audienceState: "misled" }),
    ];
    const t = revealTrackFor(
      analyzeReveals(defs, beats, sections9()), "x") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(t.audienceTransitions).toEqual([
      { sectionIndex: 2, sectionId: "s3",
        from: "suspects", to: "misled" },
    ]);
    expect(t.finalAudienceState).toBe("misled");
    expect(t.state).toBe("fallout-without-reveal");
  });
});

describe("analysis edges", () => {
  it("empty input", () => {
    const a = analyzeReveals([], [], []);
    expect(a.revealCount).toBe(0);
    expect(a.beatCount).toBe(0);
    expect(a.coverage).toBe(0);
    expect(a.tracks).toEqual([]);
    expect(a.spanStats.medianSpan).toBeNull();
    expect(a.concentration).toEqual({
      entropy: 0, effectiveRevealCount: 0, topRevealId: null,
      topShare: 0, beatenRevealCount: 0,
    });
    expect(a.firstDisclosureIndex).toBeNull();
    expect(a.notes).toEqual([]);
    expect(revealConcentration([]).topRevealId).toBeNull();
  });

  it("dangling and duplicate beats are not double-counted", () => {
    const beats = [
      ...fixtureBeats(),
      beat("ghost", "s1", { role: "clue" }),
      beat("bell", "s99", { role: "clue" }),
      beat("sister", "s8", { role: "disclosure", weight: 1 }),
    ];
    const a = analyzeReveals(
      fixtureDefinitions(), beats, sections9());
    expect(a.beatCount).toBe(19);
    expect(a.danglingBeatCount).toBe(2);
    const dangling = a.notes.filter((n) => n.code === "dangling-beat");
    expect(dangling).toHaveLength(2);
    expect(dangling.every((n) => n.severity === "warn")).toBe(true);
  });

  it("duplicate names and disclosure clusters are noted", () => {
    const defs = [
      definition({ id: "a", name: "The Secret", status: "revealed" }),
      definition({ id: "b", name: "the secret", status: "revealed" }),
      definition({ id: "c", name: "Third", status: "revealed" }),
    ];
    const beats = ["a", "b", "c"].map((id) =>
      beat(id, "s5", { role: "disclosure", audienceState: "knows" }));
    const a = analyzeReveals(defs, beats, sections9());
    const codes = a.notes.map((n) => n.code);
    expect(codes).toContain("duplicate-name");
    expect(codes).toContain("disclosures-cluster");
    const cluster = a.notes.find((n) => n.code === "disclosures-cluster");
    expect(cluster?.refId).toBe("s5");
    // Identical marked-section sets co-occur as identical.
    expect(a.cooccurrence[0]?.relation).toBe("identical");
    expect(a.cooccurrence[0]?.disclosureSharedSectionIds)
      .toEqual(["s5"]);
    expect(a.cooccurrence[0]?.jaccard).toBe(1);
  });

  it("word spans need every section counted", () => {
    const sections = sections9();
    (sections[3] as RevealSectionRef).wordCount = null;
    const a = analyzeReveals(
      fixtureDefinitions(), fixtureBeats(), sections);
    expect(revealTrackFor(a, "sister")?.setupToDisclosureWords)
      .toBeNull();
    expect(revealTrackFor(a, "sister")?.setupToDisclosureSections)
      .toBe(7);
  });

  it("options move the return and dormant thresholds", () => {
    const defs = fixtureDefinitions();
    const beats = fixtureBeats();
    const sections = sections9();
    const strict = analyzeReveals(defs, beats, sections, {
      returnAbsentSections: 1, dormantSections: 5,
    });
    const letter = revealTrackFor(strict, "letter") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(letter.returns).toEqual([
      { sectionIndex: 2, sectionId: "s3", absentSections: 1 },
      { sectionIndex: 4, sectionId: "s5", absentSections: 1 },
    ]);
    expect(letter.notes.map((n) => n.code))
      .not.toContain("dormant-reveal");
    const junk = analyzeReveals(defs, beats, sections, {
      returnAbsentSections: -1, dormantSections: Number.NaN,
    });
    expect(revealTrackFor(junk, "letter")?.returns).toEqual([]);
  });

  it("concentration tie breaks to the smaller id", () => {
    const defs = [
      definition({ id: "zeta", name: "Zeta" }),
      definition({ id: "alpha", name: "Alpha" }),
    ];
    const beats = [
      beat("zeta", "s1", { role: "hint" }),
      beat("alpha", "s2", { role: "hint" }),
    ];
    const a = analyzeReveals(defs, beats, sections9());
    expect(a.concentration.topRevealId).toBe("alpha");
    expect(a.concentration.topShare).toBe(0.5);
    expect(a.concentration.effectiveRevealCount).toBe(2);
  });

  it("unplaced active reveal and touched state", () => {
    const defs = [
      definition({ id: "idle", name: "Idle", status: "active" }),
      definition({ id: "vague", name: "Vague", status: "active" }),
    ];
    const beats = [beat("vague", "s2", { role: "unspecified" })];
    const a = analyzeReveals(defs, beats, sections9());
    expect(revealTrackFor(a, "idle")?.notes.map((n) => n.code))
      .toEqual(["unplaced-reveal"]);
    const vague = revealTrackFor(a, "vague") as
      NonNullable<ReturnType<typeof revealTrackFor>>;
    expect(vague.state).toBe("touched");
    expect(vague.shape).toBe("unrevealed");
  });
});

describe("compareRevealAnalyses", () => {
  it("letter disclosed, second removed, new secret added", () => {
    const before = fixtureAnalysis();
    const afterDefs = fixtureDefinitions()
      .filter((d) => d.id !== "second")
      .map((d) => d.id === "letter"
        ? { ...d, status: "revealed" as const } : d);
    afterDefs.push(definition({
      id: "echo-secret", name: "The echo", status: "planned",
    }));
    const afterBeats = [
      ...fixtureBeats(),
      beat("letter", "s9", { role: "disclosure",
        channel: "confession", audienceState: "knows", weight: 3,
        learnerIds: ["mara"] }),
    ];
    const after = analyzeReveals(afterDefs, afterBeats, sections9());
    const cmp = compareRevealAnalyses(before, after);
    expect(cmp.addedRevealIds).toEqual(["echo-secret"]);
    expect(cmp.removedRevealIds).toEqual(["second"]);
    expect(cmp.beatCountBefore).toBe(19);
    expect(cmp.beatCountAfter).toBe(20);
    expect(cmp.revealedCountBefore).toBe(4);
    expect(cmp.revealedCountAfter).toBe(5);
    expect(cmp.unrevealedCountBefore).toBe(3);
    expect(cmp.unrevealedCountAfter).toBe(2);
    expect(cmp.coverageBefore).toBe(1);
    expect(cmp.coverageAfter).toBe(1);
    const letter = cmp.deltas[0];
    expect(letter?.revealId).toBe("letter");
    expect(letter?.beatCountDelta).toBe(1);
    expect(letter?.stateBefore).toBe("partially-revealed");
    expect(letter?.stateAfter).toBe("revealed");
    expect(letter?.stateChanged).toBe(true);
    expect(letter?.shapeBefore).toBe("unrevealed");
    expect(letter?.shapeAfter).toBe("terminal-reveal");
    expect(letter?.buildBefore).toBe("unrevealed");
    expect(letter?.buildAfter).toBe("slow-burn");
    expect(letter?.statusChanged).toBe(true);
    expect(letter?.setupToDisclosureBefore).toBeNull();
    expect(letter?.setupToDisclosureAfter).toBe(8);
    const sister = cmp.deltas.find((d) => d.revealId === "sister");
    expect(sister?.beatCountDelta).toBe(0);
    expect(sister?.stateChanged).toBe(false);
    expect(cmp.deltas).toHaveLength(7);
  });
});
