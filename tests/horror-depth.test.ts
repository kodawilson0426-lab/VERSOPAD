// Wave30 lane3 — horror depth (descriptive). Pure model only:
// writer-declared dread/threat records (kind, status, scope,
// threat/dread/rules/signs/vulnerability/refuge labels, signs,
// rules, refuges, costs, threatened / knowers / unaware /
// skeptics / protectors, intended audience and resolution
// target), writer-tagged beats (unease, sign, warning, disbelief,
// isolation, sighting, pursuit, near-miss, harm, refuge,
// learning, escalation, confrontation, escape, containment,
// repelling, aftermath, echo), visibility / audience / certainty
// per beat, state/shape/balance/spacing/visibility/aftermath
// derivations, declared-versus-placed apparatus, knowledge
// tracks, co-occurrence, concentration. Nothing inferred from
// manuscript text; no score, no scare rating, no verdict on
// whether a threat should be shown, explained, or resolved.
import { describe, expect, it } from "vitest";
import * as horrorModule from "../src/story/horrorDepth";
import {
  HORROR_AFTERMATHS, HORROR_AFTERMATH_DEFS, HORROR_AUDIENCES,
  HORROR_AUDIENCE_DEFS, HORROR_BALANCES, HORROR_BALANCE_DEFS,
  HORROR_BEAT_ROLES, HORROR_BEAT_ROLE_DEFS, HORROR_CERTAINTIES,
  HORROR_CERTAINTY_DEFS, HORROR_CONTACT_ROLES,
  HORROR_CONFRONTATION_ROLES, HORROR_DECLARED_FIELDS,
  HORROR_DERIVED_STATES, HORROR_DERIVED_STATE_DEFS,
  HORROR_DEVELOPMENT_ROLES, HORROR_DREAD_ROLES, HORROR_KINDS,
  HORROR_KIND_DEFS, HORROR_KNOWLEDGE_ROLES, HORROR_PRESSURE_ROLES,
  HORROR_PRESENT_LINK_ROLES, HORROR_RESOLUTION_ROLES,
  HORROR_RESOLUTION_SHAPES, HORROR_RESOLUTION_SHAPE_DEFS,
  HORROR_RESPITE_ROLES, HORROR_SCOPES, HORROR_SCOPE_DEFS,
  HORROR_SEGMENTS, HORROR_SPACING_CLASSES, HORROR_SPACING_CLASS_DEFS,
  HORROR_STATUSES, HORROR_STATUS_DEFS, HORROR_VISIBILITIES,
  HORROR_VISIBILITY_CLASSES, HORROR_VISIBILITY_CLASS_DEFS,
  HORROR_VISIBILITY_DEFS, HORROR_WEIGHTS, HORROR_WEIGHT_DEFS,
  HORROR_AFTERMATH_ROLES,
  DEFAULT_HORROR_DORMANT_SECTIONS,
  DEFAULT_HORROR_RESOLUTION_CLUSTER_SECTIONS,
  DEFAULT_HORROR_RETURN_ABSENT_SECTIONS,
  MAX_HORRORS, MAX_HORROR_LINKS,
  analyzeHorrors, buildHorrorDepthReport, clampHorrorWeight,
  classifyHorrorAftermath, classifyHorrorBalance,
  classifyHorrorResolutionShape, classifyHorrorSpacing,
  classifyHorrorVisibility, compareHorrorAnalyses, deriveHorrorState,
  horrorAftermathById, horrorAudienceById, horrorBalanceById,
  horrorBeatFor, horrorBeatKey, horrorBeatRoleById,
  horrorBeatsForHorror, horrorBeatsForSection, horrorCertaintyById,
  horrorConcentration, horrorDeclaredFields, horrorDefinitionById,
  horrorDerivedStateById, horrorGroupProfiles, horrorKindById,
  horrorNameKey, horrorResolutionShapeById, horrorScopeById,
  horrorSectionsFromSections, horrorSegmentOf, horrorSpacingClassById,
  horrorStatusById, horrorTrackFor, horrorVisibilityById,
  horrorVisibilityClassById, pruneHorrorBeats, removeHorrorBeat,
  removeHorrorDefinition, sanitizeHorrorBeat, sanitizeHorrorBeats,
  sanitizeHorrorDefinition, sanitizeHorrorDefinitions,
  sanitizeHorrorSection, sanitizeHorrorSections,
  searchHorrorDefinitions, setHorrorStatus, upsertHorrorBeat,
  upsertHorrorDefinition,
  type HorrorBeat, type HorrorDefinition, type HorrorSectionRef,
} from "../src/story/horrorDepth";

const definition = (
  partial: Partial<HorrorDefinition> & { id: string; name: string },
): HorrorDefinition =>
  sanitizeHorrorDefinition(partial) as HorrorDefinition;

const sections9 = (): HorrorSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  partial: Partial<HorrorBeat> & { horrorId: string; sectionId: string },
): HorrorBeat => sanitizeHorrorBeat(partial) as HorrorBeat;

const mainDefinition = (): HorrorDefinition => definition({
  id: "h1",
  name: "The thing in the walls",
  kind: "presence",
  status: "active",
  scope: "place",
  scopeLabel: "the house",
  threatLabel: "Something that moves inside the walls",
  dreadLabel: "That it will learn their names",
  rulesLabel: "It cannot cross running water; never answer it",
  signsLabel: "A bell with no rope; mud indoors",
  vulnerabilityLabel: "Running water",
  refugeLabel: "The chapel",
  intendedConfrontation: "Mara goes back in alone",
  confrontationTimingLabel: "the last night",
  intendedAudience: "reader-and-cast",
  stakes: "Her voice",
  whatChangesWhenFaced: "The house goes quiet, or does not",
  targetResolutionPosition: 0.75,
  declaredSignIds: ["sign-bell", "sign-mud"],
  declaredRuleIds: ["rule-water", "rule-name"],
  declaredRefugeIds: ["refuge-chapel"],
  declaredCostIds: ["cost-voice"],
  threatenedIds: ["mara"],
  knowerIds: ["gran"],
  unawareIds: ["mara", "tom"],
  skepticIds: ["tom"],
  protectorIds: ["gran"],
  linkedPresentBeatIds: ["climax-1"],
  linkedMysteryIds: ["mystery-1"],
});

const mainBeats = (): HorrorBeat[] => [
  beat({ horrorId: "h1", sectionId: "s1", role: "unease",
    visibility: "hinted", audience: "reader", certainty: "rumoured",
    signIds: ["sign-bell"], openSignIds: ["sign-bell"],
    presentIds: ["mara"], threatenedIds: ["mara"],
    stillUnawareIds: ["mara", "tom"] }),
  beat({ horrorId: "h1", sectionId: "s2", role: "sign",
    visibility: "shown", audience: "reader-and-cast", certainty: "rumoured",
    signIds: ["sign-bell", "sign-mud"], openSignIds: ["sign-bell"] }),
  beat({ horrorId: "h1", sectionId: "s3", role: "warning",
    visibility: "shown", audience: "cast", certainty: "confirmed",
    ruleIds: ["rule-water"], learnedRuleIds: ["rule-water"],
    presentIds: ["mara", "gran"], learnerIds: ["mara"],
    stillUnawareIds: ["tom"] }),
  beat({ horrorId: "h1", sectionId: "s5", role: "sighting",
    visibility: "shown", audience: "reader", certainty: "confirmed",
    signIds: ["sign-mud"], presentIds: ["mara"], threatenedIds: ["mara"] }),
  beat({ horrorId: "h1", sectionId: "s6", role: "pursuit",
    visibility: "shown", audience: "reader-and-cast", certainty: "confirmed",
    ruleIds: ["rule-name"], brokenRuleIds: ["rule-name"],
    presentIds: ["mara", "tom"], threatenedIds: ["mara", "tom"],
    learnerIds: ["tom"] }),
  beat({ horrorId: "h1", sectionId: "s7", role: "harm",
    visibility: "shown", audience: "reader-and-cast", certainty: "confirmed",
    costIds: ["cost-voice"], paidCostIds: ["cost-voice"],
    presentIds: ["mara"], threatenedIds: ["mara"] }),
  beat({ horrorId: "h1", sectionId: "s8", role: "refuge",
    visibility: "shown", audience: "reader-and-cast", certainty: "confirmed",
    refugeIds: ["refuge-chapel"], presentIds: ["mara", "tom"] }),
  beat({ horrorId: "h1", sectionId: "s9", role: "confrontation",
    visibility: "shown", audience: "reader-and-cast", certainty: "confirmed",
    weight: 3, openSignIds: ["sign-mud"],
    presentIds: ["mara", "gran", "tom"], presentBeatIds: ["climax-1"] }),
];

describe("horror vocabularies", () => {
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
    check(HORROR_KINDS, HORROR_KIND_DEFS, horrorKindById);
    check(HORROR_STATUSES, HORROR_STATUS_DEFS, horrorStatusById);
    check(HORROR_SCOPES, HORROR_SCOPE_DEFS, horrorScopeById);
    check(HORROR_BEAT_ROLES, HORROR_BEAT_ROLE_DEFS, horrorBeatRoleById);
    check(HORROR_VISIBILITIES, HORROR_VISIBILITY_DEFS, horrorVisibilityById);
    check(HORROR_AUDIENCES, HORROR_AUDIENCE_DEFS, horrorAudienceById);
    check(HORROR_CERTAINTIES, HORROR_CERTAINTY_DEFS, horrorCertaintyById);
    check(HORROR_DERIVED_STATES, HORROR_DERIVED_STATE_DEFS, horrorDerivedStateById);
    check(HORROR_RESOLUTION_SHAPES, HORROR_RESOLUTION_SHAPE_DEFS,
      horrorResolutionShapeById);
    check(HORROR_BALANCES, HORROR_BALANCE_DEFS, horrorBalanceById);
    check(HORROR_SPACING_CLASSES, HORROR_SPACING_CLASS_DEFS,
      horrorSpacingClassById);
    check(HORROR_VISIBILITY_CLASSES, HORROR_VISIBILITY_CLASS_DEFS,
      horrorVisibilityClassById);
    check(HORROR_AFTERMATHS, HORROR_AFTERMATH_DEFS, horrorAftermathById);
    expect(HORROR_WEIGHTS).toEqual([1, 2, 3]);
    expect(HORROR_WEIGHT_DEFS.map((d) => d.weight)).toEqual([1, 2, 3]);
    expect(HORROR_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_HORROR_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_HORROR_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_HORROR_RESOLUTION_CLUSTER_SECTIONS).toBe(1);
  });

  it("keeps role groups consistent with the role vocabulary", () => {
    for (const group of [
      HORROR_DREAD_ROLES, HORROR_CONTACT_ROLES, HORROR_PRESSURE_ROLES,
      HORROR_RESPITE_ROLES, HORROR_KNOWLEDGE_ROLES,
      HORROR_RESOLUTION_ROLES, HORROR_CONFRONTATION_ROLES,
      HORROR_AFTERMATH_ROLES, HORROR_DEVELOPMENT_ROLES,
      HORROR_PRESENT_LINK_ROLES,
    ]) {
      for (const role of group) expect(HORROR_BEAT_ROLES).toContain(role);
    }
    // Development is every non-resolution, non-aftermath role
    // except unspecified.
    expect([...HORROR_DEVELOPMENT_ROLES].sort()).toEqual(
      HORROR_BEAT_ROLES.filter((r) =>
        !HORROR_RESOLUTION_ROLES.includes(r) &&
        !HORROR_AFTERMATH_ROLES.includes(r) && r !== "unspecified").sort());
    expect(HORROR_CONFRONTATION_ROLES).toEqual(["confrontation"]);
    expect(clampHorrorWeight(1)).toBe(1);
    expect(clampHorrorWeight(2.9)).toBe(2);
    expect(clampHorrorWeight(0)).toBeNull();
    expect(clampHorrorWeight(4)).toBeNull();
    expect(clampHorrorWeight("3")).toBeNull();
    expect(clampHorrorWeight(Number.NaN)).toBeNull();
  });
});

describe("horror definitions", () => {
  it("sanitizes with defaults, whitespace collapse, and junk rejection", () => {
    expect(sanitizeHorrorDefinition(null)).toBeNull();
    expect(sanitizeHorrorDefinition("x")).toBeNull();
    expect(sanitizeHorrorDefinition({ id: "h1" })).toBeNull();
    expect(sanitizeHorrorDefinition({ name: "Nameless" })).toBeNull();
    const def = sanitizeHorrorDefinition({
      id: " h1 ", name: "  The   Bell ",
      kind: "spooky", status: "active", scope: "place",
      threatLabel: "  something   in the walls ",
      targetResolutionPosition: 1.5,
      declaredSignIds: ["a", "a", " b ", "", 7],
      knowerIds: "gran",
      archived: "yes", createdAt: -5, updatedAt: 12.9,
    }) as HorrorDefinition;
    expect(def.id).toBe("h1");
    expect(def.name).toBe("The Bell");
    expect(def.kind).toBe("unspecified");
    expect(def.status).toBe("active");
    expect(def.threatLabel).toBe("something in the walls");
    expect(def.targetResolutionPosition).toBeNull();
    expect(def.declaredSignIds).toEqual(["a", "b"]);
    expect(def.knowerIds).toEqual([]);
    expect(def.archived).toBe(false);
    expect(def.createdAt).toBe(0);
    expect(def.updatedAt).toBe(12);
    expect(sanitizeHorrorDefinition({
      id: "h2", name: "Two", targetResolutionPosition: 0.756,
    })?.targetResolutionPosition).toBe(0.76);
  });

  it("caps link lists and definition lists; later duplicate id wins", () => {
    const many = Array.from({ length: MAX_HORROR_LINKS + 10 },
      (_, i) => `id-${i}`);
    const def = definition({ id: "h1", name: "One", declaredRuleIds: many });
    expect(def.declaredRuleIds).toHaveLength(MAX_HORROR_LINKS);
    const list = sanitizeHorrorDefinitions([
      { id: "a", name: "First" }, { id: "b", name: "Bee" },
      { id: "a", name: "Second" }, { junk: true }, null,
    ]);
    expect(list.map((d) => d.id)).toEqual(["b", "a"]);
    expect(list[1]?.name).toBe("Second");
    expect(sanitizeHorrorDefinitions("nope")).toEqual([]);
    const capped = sanitizeHorrorDefinitions(
      Array.from({ length: MAX_HORRORS + 5 },
        (_, i) => ({ id: `h${i}`, name: `H${i}` })));
    expect(capped).toHaveLength(MAX_HORRORS);
  });

  it("upserts, removes, looks up, and sets status without mutating input", () => {
    const a = definition({ id: "a", name: "A" });
    const b = definition({ id: "b", name: "B" });
    const start = [a, b];
    const replaced = upsertHorrorDefinition(start, { id: "a", name: "A2" });
    expect(replaced.ok).toBe(true);
    expect(replaced.definitions.map((d) => d.id)).toEqual(["b", "a"]);
    expect(replaced.definitions[1]?.name).toBe("A2");
    expect(start.map((d) => d.name)).toEqual(["A", "B"]);
    const invalid = upsertHorrorDefinition(start, { id: "x" });
    expect(invalid.ok).toBe(false);
    expect(invalid.definitions).toEqual(start);
    expect(removeHorrorDefinition(start, "a")).toEqual([b]);
    expect(horrorDefinitionById(start, "b")).toBe(b);
    expect(horrorDefinitionById(start, "zz")).toBeNull();
    const status = setHorrorStatus(start, "a", "looming");
    expect(status.ok).toBe(true);
    expect(status.definitions[0]?.status).toBe("looming");
    expect(status.definitions[1]).toBe(b);
    expect(setHorrorStatus(start, "zz", "looming").ok).toBe(false);
    expect(setHorrorStatus(start, "a", "bogus" as never).ok).toBe(false);
  });

  it("reports declared fields as a checklist and searches declared text", () => {
    const full = horrorDeclaredFields(mainDefinition());
    expect(full.missing).toEqual(["notes"]);
    expect(full.declared).toHaveLength(HORROR_DECLARED_FIELDS.length - 1);
    const bare = horrorDeclaredFields(definition({ id: "x", name: "Bare" }));
    expect(bare.declared).toEqual([]);
    expect(bare.missing).toEqual([...HORROR_DECLARED_FIELDS]);
    const defs = [mainDefinition(), definition({ id: "h2", name: "The Road" })];
    expect(searchHorrorDefinitions(defs, "")).toHaveLength(2);
    expect(searchHorrorDefinitions(defs, "WALLS").map((d) => d.id))
      .toEqual(["h1"]);
    expect(searchHorrorDefinitions(defs, "running water").map((d) => d.id))
      .toEqual(["h1"]);
    expect(searchHorrorDefinitions(defs, "absent")).toEqual([]);
    expect(horrorNameKey("  The   Bell ")).toBe("the bell");
  });
});

describe("horror sections and beats", () => {
  it("sanitizes sections, first duplicate wins, drops junk", () => {
    const result = sanitizeHorrorSections([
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
    expect(sanitizeHorrorSection({ id: " " })).toBeNull();
    expect(sanitizeHorrorSections(42)).toEqual(
      { sections: [], duplicateIds: [], dropped: 0 });
    expect(horrorSectionsFromSections([{ id: "a", extra: 1 }]))
      .toEqual([{ id: "a", title: "", chapterId: "", kind: "", wordCount: null }]);
    expect(horrorSegmentOf(0, 9)).toBe("opening");
    expect(horrorSegmentOf(4, 9)).toBe("middle");
    expect(horrorSegmentOf(8, 9)).toBe("closing");
    expect(horrorSegmentOf(0, 0)).toBe("opening");
  });

  it("sanitizes beats with writer-judged defaults", () => {
    expect(sanitizeHorrorBeat(null)).toBeNull();
    expect(sanitizeHorrorBeat({ horrorId: "h1" })).toBeNull();
    expect(sanitizeHorrorBeat({ sectionId: "s1" })).toBeNull();
    const b = sanitizeHorrorBeat({
      horrorId: "h1", sectionId: "s1", role: "jump-scare",
      visibility: "shown", audience: "everyone", certainty: "denied",
      weight: 9, signIds: ["a", "a"], evidence: "  the   bell ",
    }) as HorrorBeat;
    expect(b.role).toBe("unspecified");
    expect(b.visibility).toBe("shown");
    expect(b.audience).toBe("unspecified");
    expect(b.certainty).toBe("denied");
    expect(b.weight).toBe(2);
    expect(b.signIds).toEqual(["a"]);
    expect(b.evidence).toBe("the bell");
  });

  it("keys, dedupes, upserts, removes, finds, and prunes beats", () => {
    const b1 = beat({ horrorId: "h1", sectionId: "s1", role: "sign", note: "old" });
    const b2 = beat({ horrorId: "h1", sectionId: "s1", role: "sign", note: "new" });
    const b3 = beat({ horrorId: "h2", sectionId: "s2", role: "echo" });
    expect(horrorBeatKey("h1", "s1", "sign")).toBe("h1\ns1\nsign");
    const deduped = sanitizeHorrorBeats([b1, b3, b2, { junk: 1 }]);
    expect(deduped.map((b) => b.note)).toEqual(["", "new"]);
    expect(sanitizeHorrorBeats("nope")).toEqual([]);
    const upserted = upsertHorrorBeat([b1, b3],
      { horrorId: "h1", sectionId: "s1", role: "sign", note: "newer" });
    expect(upserted.ok).toBe(true);
    expect(upserted.beats).toHaveLength(2);
    expect(upsertHorrorBeat([b1], { horrorId: "h1" }).ok).toBe(false);
    expect(removeHorrorBeat([b1, b3], "h1", "s1", "sign")).toEqual([b3]);
    expect(horrorBeatFor([b1, b3], "h2", "s2", "echo")).toBe(b3);
    expect(horrorBeatFor([b1], "h2", "s2", "echo")).toBeNull();
    expect(horrorBeatsForHorror([b1, b3], "h1")).toEqual([b1]);
    expect(horrorBeatsForSection([b1, b3], "s2")).toEqual([b3]);
    const pruned = pruneHorrorBeats(
      [b1, b3, beat({ horrorId: "h1", sectionId: "gone", role: "sign" })],
      [mainDefinition()], sections9());
    expect(pruned.beats).toEqual([b1]);
    expect(pruned.dropped).toHaveLength(2);
  });
});

describe("horror classifiers", () => {
  const stateInput = {
    hasDread: false, hasContact: false, hasPressure: false,
    hasRespite: false, hasKnowledge: false, hasResolution: false,
    hasBeatAfterResolution: false, beatCount: 1,
  };

  it("derives state from role groups present", () => {
    expect(deriveHorrorState({ ...stateInput, beatCount: 0 })).toBe("unplaced");
    expect(deriveHorrorState({ ...stateInput, hasDread: true })).toBe("dread-only");
    expect(deriveHorrorState({ ...stateInput, hasRespite: true })).toBe("dread-only");
    expect(deriveHorrorState({ ...stateInput, hasKnowledge: true })).toBe("dread-only");
    expect(deriveHorrorState({ ...stateInput, hasContact: true }))
      .toBe("contact-without-resolution");
    expect(deriveHorrorState({ ...stateInput, hasPressure: true }))
      .toBe("pressure-without-contact");
    expect(deriveHorrorState({ ...stateInput, hasContact: true, hasPressure: true }))
      .toBe("active");
    expect(deriveHorrorState({ ...stateInput, hasResolution: true })).toBe("resolved");
    expect(deriveHorrorState({
      ...stateInput, hasResolution: true, hasBeatAfterResolution: true,
    })).toBe("resolved-with-aftermath");
    expect(deriveHorrorState(stateInput)).toBe("echo-only");
  });

  it("classifies resolution shape by document third, terminal last", () => {
    const shape = (beatCount: number, resolutionIndex: number | null) =>
      classifyHorrorResolutionShape({ sectionCount: 9, beatCount, resolutionIndex });
    expect(shape(0, null)).toBe("unplaced");
    expect(shape(3, null)).toBe("no-resolution");
    expect(shape(3, 0)).toBe("opening");
    expect(shape(3, 4)).toBe("middle");
    expect(shape(3, 7)).toBe("closing");
    expect(shape(3, 8)).toBe("terminal");
  });

  it("classifies balance by which side outnumbers the rest", () => {
    const balance = (d: number, c: number, p: number, r: number) =>
      classifyHorrorBalance({
        beatCount: d + c + p + r, dreadCount: d, contactCount: c,
        pressureCount: p, respiteCount: r,
      });
    expect(classifyHorrorBalance({
      beatCount: 0, dreadCount: 0, contactCount: 0,
      pressureCount: 0, respiteCount: 0,
    })).toBe("unplaced");
    expect(balance(2, 0, 0, 0)).toBe("dread-only");
    expect(balance(5, 1, 1, 1)).toBe("dread-led");
    expect(balance(1, 5, 1, 1)).toBe("contact-led");
    expect(balance(1, 1, 5, 1)).toBe("pressure-led");
    expect(balance(1, 1, 1, 5)).toBe("respite-led");
    expect(balance(2, 2, 1, 1)).toBe("evenly-mixed");
  });

  it("classifies spacing from marked-section distances", () => {
    const spacing = (markedIndices: number[]) =>
      classifyHorrorSpacing({ markedIndices });
    expect(spacing([])).toBe("unplaced");
    expect(spacing([3])).toBe("single-beat");
    expect(spacing([2, 0, 1, 1])).toBe("clustered");
    expect(spacing([0, 2, 4])).toBe("even");
    expect(spacing([0, 4, 8])).toBe("sparse");
    expect(spacing([0, 3])).toBe("even");
  });

  it("classifies visibility balance", () => {
    const vis = (s: number, h: number, w: number) =>
      classifyHorrorVisibility({
        beatCount: s + h + w, shownCount: s, hintedCount: h, withheldCount: w,
      });
    expect(classifyHorrorVisibility({
      beatCount: 0, shownCount: 0, hintedCount: 0, withheldCount: 0,
    })).toBe("unplaced");
    expect(vis(3, 1, 1)).toBe("shown-led");
    expect(vis(1, 3, 1)).toBe("hinted-led");
    expect(vis(1, 1, 3)).toBe("withheld-led");
    expect(vis(1, 1, 1)).toBe("mixed-visibility");
    expect(classifyHorrorVisibility({
      beatCount: 2, shownCount: 0, hintedCount: 0, withheldCount: 0,
    })).toBe("mixed-visibility");
  });

  it("classifies aftermath from the tail past the resolution", () => {
    const after = (resolutionIndex: number | null, last: number | null,
      first: number | null = 0, beatCount = 3) =>
      classifyHorrorAftermath({
        beatCount, resolutionIndex, lastBeatIndex: last, firstBeatIndex: first,
      });
    expect(after(null, null, null, 0)).toBe("unplaced");
    expect(after(null, 4)).toBe("no-resolution");
    expect(after(8, 8)).toBe("unabsorbed");
    expect(after(7, 8)).toBe("immediate");
    expect(after(5, 8, 0)).toBe("gradual");
    expect(after(2, 8, 0)).toBe("long-tail");
  });
});

describe("horror track derivations", () => {
  const analysis = () => analyzeHorrors(
    [mainDefinition()], sections9(), mainBeats());

  it("derives counts, state, shape, balance, spacing, visibility", () => {
    const track = horrorTrackFor(analysis(), "h1") as NonNullable<
      ReturnType<typeof horrorTrackFor>>;
    expect(track.beatCount).toBe(8);
    expect(track.sectionCount).toBe(8);
    expect(track.coverage).toBe(0.8889);
    expect(track.state).toBe("resolved");
    expect(track.resolutionShape).toBe("terminal");
    expect(track.balance).toBe("evenly-mixed");
    expect(track.spacingClass).toBe("clustered");
    expect(track.visibilityClass).toBe("shown-led");
    expect(track.aftermath).toBe("unabsorbed");
    expect(track.statusMismatch).toBe(false); // active can include a confrontation
    expect(track.dreadCount).toBe(3);
    expect(track.contactCount).toBe(3);
    expect(track.pressureCount).toBe(0);
    expect(track.respiteCount).toBe(1);
    expect(track.knowledgeCount).toBe(1);
    expect(track.resolutionCount).toBe(1);
    expect(track.confrontationCount).toBe(1);
    expect(track.developmentCount).toBe(7);
    expect(track.confirmedCount).toBe(6);
    expect(track.rumouredCount).toBe(2);
    expect(track.shownVisibilityCount).toBe(7);
    expect(track.hintedVisibilityCount).toBe(1);
    expect(track.finalBeatRole).toBe("confrontation");
    expect(track.resolutionVisibility).toBe("shown");
    expect(track.resolutionAudience).toBe("reader-and-cast");
    expect(track.resolutionCertainty).toBe("confirmed");
    expect(track.resolutionWeight).toBe(3);
    expect(track.roleMix[0]?.count).toBe(1);
    expect(track.certaintyMix[0]).toEqual(
      { id: "confirmed", count: 6, share: 0.75 });
  });

  it("measures spans, placement delta, and word spans", () => {
    const track = horrorTrackFor(analysis(), "h1")!;
    expect(track.firstDreadIndex).toBe(0);
    expect(track.firstContactIndex).toBe(4);
    expect(track.firstResolutionIndex).toBe(8);
    expect(track.firstResolutionPosition).toBe(1);
    expect(track.targetResolutionPosition).toBe(0.75);
    expect(track.placementDelta).toBe(0.25);
    expect(track.dreadToContactSections).toBe(4);
    expect(track.dreadToContactShare).toBe(0.5);
    expect(track.dreadToContactWords).toBe(400);
    expect(track.signToConfrontationSections).toBe(7);
    expect(track.contactToResolutionSections).toBe(4);
    expect(track.harmToRefugeSections).toBe(1);
    expect(track.firstRefugeAtOrAfterHarmIndex).toBe(7);
    expect(track.escalationToResolutionSections).toBeNull();
    expect(track.resolutionToEchoSections).toBeNull();
    expect(track.aftermathTailSections).toBe(0);
    expect(track.beatsBeforeResolution).toBe(7);
    expect(track.beatsAfterResolution).toBe(0);
    expect(track.developmentBeforeResolutionCount).toBe(7);
    expect(track.contactBeforeResolutionCount).toBe(3);
    // A partial word count never silently reweights the document.
    const sections = sections9();
    (sections[4] as HorrorSectionRef).wordCount = null;
    const partial = horrorTrackFor(
      analyzeHorrors([mainDefinition()], sections, mainBeats()), "h1")!;
    expect(partial.dreadToContactWords).toBeNull();
    expect(partial.dreadToContactSections).toBe(4);
  });

  it("reports declared-versus-placed apparatus, rules, and costs", () => {
    const track = horrorTrackFor(analysis(), "h1")!;
    expect(track.declaredSignIds).toEqual(["sign-bell", "sign-mud"]);
    expect(track.placedSignIds).toEqual(["sign-bell", "sign-mud"]);
    expect(track.unplacedDeclaredSignIds).toEqual([]);
    expect(track.undeclaredPlacedSignIds).toEqual([]);
    expect(track.signPlacementShare).toBe(1);
    expect(track.learnedRuleIds).toEqual(["rule-water"]);
    expect(track.brokenRuleIds).toEqual(["rule-name"]);
    expect(track.unlearnedRuleIds).toEqual(["rule-name"]);
    expect(track.paidCostIds).toEqual(["cost-voice"]);
    expect(track.unpaidCostIds).toEqual([]);
    const water = track.rules.find((r) => r.entityId === "rule-water")!;
    expect(water.declared).toBe(true);
    expect(water.firstTaggedIndex).toBe(2);
    expect(water.resolutionIndex).toBe(2);
    expect(water.taggedBeforeResolution).toBe(true);
    const mud = track.signs.find((s) => s.entityId === "sign-mud")!;
    expect(mud.beatCount).toBe(3); // sign, sighting, open at confrontation
    expect(mud.taggedAtResolution).toBe(true);
    expect(track.refuges[0]?.firstTaggedIndex).toBe(7);
    expect(track.costs[0]?.resolutionCount).toBe(1);
  });

  it("keeps undeclared-placed and declared-unplaced side by side", () => {
    const def = definition({
      id: "h1", name: "Sparse", declaredSignIds: ["sign-declared"],
      declaredRefugeIds: ["refuge-declared"],
    });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "sign",
        signIds: ["sign-placed"], refugeIds: ["refuge-placed"] }),
    ]), "h1")!;
    expect(track.unplacedDeclaredSignIds).toEqual(["sign-declared"]);
    expect(track.undeclaredPlacedSignIds).toEqual(["sign-placed"]);
    expect(track.signPlacementShare).toBe(0);
    expect(track.unplacedDeclaredRefugeIds).toEqual(["refuge-declared"]);
    expect(track.undeclaredPlacedRefugeIds).toEqual(["refuge-placed"]);
    const declaredSign = track.signs.find(
      (s) => s.entityId === "sign-declared")!;
    expect(declaredSign.beatCount).toBe(0);
    expect(declaredSign.firstTaggedIndex).toBeNull();
    expect(track.notes.map((n) => n.code)).toContain("horror-undeclared-placed");
  });

  it("tracks signs still open at and after the resolution", () => {
    const track = horrorTrackFor(analysis(), "h1")!;
    expect(track.signsOpenAtResolution).toEqual(["sign-mud"]);
    expect(track.signsOpenAfterResolution).toEqual([]);
    const bell = track.openSigns.find((s) => s.signId === "sign-bell")!;
    expect(bell.firstOpenIndex).toBe(0);
    expect(bell.lastOpenIndex).toBe(1);
    expect(bell.beatCount).toBe(2);
    expect(bell.openAtResolution).toBe(false);
    expect(bell.declared).toBe(true);
  });

  it("tracks reader/cast knowledge and per-person knowledge", () => {
    const track = horrorTrackFor(analysis(), "h1")!;
    expect(track.firstReaderHintIndex).toBe(0);
    expect(track.firstReaderShownIndex).toBe(1);
    expect(track.firstCastShownIndex).toBe(1);
    expect(track.firstCastHintIndex).toBeNull();
    expect(track.readerCastKnowledgeGap).toBe(0);
    expect(track.readerShownBeatCount).toBe(6);
    expect(track.castShownBeatCount).toBe(6);
    expect(track.readerHintBeatCount).toBe(1);
    expect(track.learnerIds).toEqual(["mara", "tom"]);
    expect(track.neverLearnedIds).toEqual([]);
    expect(track.knowerAlsoUnawareIds).toEqual([]);
    expect(track.skepticNotKnowerIds).toEqual(["tom"]);
    expect(track.protectorNotKnowerIds).toEqual([]);
    const mara = track.knowledge.find((k) => k.personId === "mara")!;
    expect(mara.declaredThreatened).toBe(true);
    expect(mara.declaredUnaware).toBe(true);
    expect(mara.firstLearnIndex).toBe(2);
    expect(mara.presentAtKnowledge).toBe(true);
    expect(mara.presentAtContact).toBe(true);
    expect(mara.presentAtResolution).toBe(true);
    expect(mara.threatenedCount).toBe(4);
    const gran = track.knowledge.find((k) => k.personId === "gran")!;
    expect(gran.declaredKnower).toBe(true);
    expect(gran.isProtector).toBe(true);
    expect(gran.learnCount).toBe(0);
    expect(track.intendedAudienceReached).toBe(true);
    expect(track.declaredPresentBeatIds).toEqual(["climax-1"]);
    expect(track.beatPresentBeatIds).toEqual(["climax-1"]);
    expect(track.presentBeatIds).toEqual(["climax-1"]);
    expect(track.unlinkedPresentLinkBeatCount).toBe(1); // the harm beat
  });

  it("never upgrades hints or misread material to shown knowledge", () => {
    const def = definition({ id: "h1", name: "Held", intendedAudience: "nobody" });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "sign",
        visibility: "misread", audience: "reader-and-cast" }),
      beat({ horrorId: "h1", sectionId: "s2", role: "warning",
        visibility: "ambiguous", audience: "cast" }),
      beat({ horrorId: "h1", sectionId: "s3", role: "escape",
        visibility: "shown", audience: "nobody" }),
    ]), "h1")!;
    expect(track.firstReaderShownIndex).toBeNull();
    expect(track.firstCastShownIndex).toBeNull();
    expect(track.firstCastHintIndex).toBe(1);
    expect(track.readerCastKnowledgeGap).toBeNull();
    expect(track.intendedAudienceReached).toBe(true); // shown to nobody
    const unspecified = horrorTrackFor(analyzeHorrors(
      [definition({ id: "h1", name: "Held" })], sections9(),
      [beat({ horrorId: "h1", sectionId: "s1", role: "escape",
        visibility: "shown", audience: "reader" })]), "h1")!;
    expect(unspecified.intendedAudienceReached).toBeNull();
  });

  it("derives gaps, runs, returns, segments, weight, transitions", () => {
    const def = definition({ id: "h1", name: "Sparse dread" });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "unease",
        visibility: "hinted", weight: 1 }),
      beat({ horrorId: "h1", sectionId: "s2", role: "sign",
        visibility: "hinted", weight: 1 }),
      beat({ horrorId: "h1", sectionId: "s6", role: "sighting",
        visibility: "shown", weight: 3 }),
      beat({ horrorId: "h1", sectionId: "s7", role: "echo",
        visibility: "withheld", weight: 3 }),
    ]), "h1")!;
    expect(track.markedIndices).toEqual([0, 1, 5, 6]);
    expect(track.gaps).toEqual([1, 4, 1]);
    expect(track.meanGap).toBe(2);
    expect(track.maxGap).toBe(4);
    expect(track.longestAbsence).toBe(3);
    expect(track.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 3 },
    ]);
    expect(track.runs).toEqual([
      { startIndex: 0, endIndex: 1, length: 2 },
      { startIndex: 5, endIndex: 6, length: 2 },
    ]);
    expect(track.longestRun).toBe(2);
    expect(track.leadingSilence).toBe(0);
    expect(track.trailingSilence).toBe(2);
    expect(track.segmentProfiles.map((p) => p.beatCount)).toEqual([2, 1, 1]);
    expect(track.segmentShares).toEqual(
      { opening: 0.5, middle: 0.25, closing: 0.25 });
    expect(track.weightTotal).toBe(8);
    expect(track.meanWeight).toBe(2);
    expect(track.weightDirection).toBe("rising");
    expect(track.visibilityTransitions).toEqual([
      { sectionIndex: 5, sectionId: "s6", from: "hinted", to: "shown" },
      { sectionIndex: 6, sectionId: "s7", from: "shown", to: "withheld" },
    ]);
    expect(track.spacingClass).toBe("even");
  });

  it("sorts beats canonically regardless of input order", () => {
    const def = definition({ id: "h1", name: "Order" });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s2", role: "echo" }),
      beat({ horrorId: "h1", sectionId: "s1", role: "confrontation" }),
      beat({ horrorId: "h1", sectionId: "s1", role: "unease" }),
      beat({ horrorId: "h1", sectionId: "s1", role: "sign" }),
    ]), "h1")!;
    expect(track.beats.map((b) => `${b.sectionId}:${b.role}`)).toEqual([
      "s1:unease", "s1:sign", "s1:confrontation", "s2:echo",
    ]);
    expect(track.state).toBe("resolved-with-aftermath");
    expect(track.finalBeatRole).toBe("echo");
  });

  it("flags filing tensions as notes without correcting either record", () => {
    const def = definition({
      id: "h1", name: "Tension", status: "resolved",
      knowerIds: ["mara"], unawareIds: ["mara"],
    });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "unease",
        learnerIds: ["tom"], stillUnawareIds: ["tom"] }),
    ]), "h1")!;
    expect(track.statusMismatch).toBe(true);
    expect(track.knowerAlsoUnawareIds).toEqual(["mara"]);
    expect(track.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "horror-status-mismatch", "horror-knower-also-unaware",
      "horror-learner-also-unaware",
    ]));
    expect(track.declaredStatus).toBe("resolved");
    expect(track.state).toBe("dread-only");
  });

  it("describes dormancy only for still-in-play records", () => {
    const beats = [beat({ horrorId: "h1", sectionId: "s1", role: "sighting" }),
      beat({ horrorId: "h1", sectionId: "s2", role: "escalation" })];
    const active = horrorTrackFor(analyzeHorrors(
      [definition({ id: "h1", name: "Active", status: "active" })],
      sections9(), beats), "h1")!;
    expect(active.state).toBe("active");
    expect(active.trailingSilence).toBe(7);
    expect(active.dormant).toBe(true);
    expect(active.notes.map((n) => n.code)).toContain("horror-dormant");
    for (const status of ["deliberately-unresolved", "resolved", "deferred"] as const) {
      const exempt = horrorTrackFor(analyzeHorrors(
        [definition({ id: "h1", name: "Exempt", status })],
        sections9(), beats), "h1")!;
      expect(exempt.dormant).toBe(false);
    }
    const resolvedBeats = [...beats,
      beat({ horrorId: "h1", sectionId: "s3", role: "containment" })];
    const contained = horrorTrackFor(analyzeHorrors(
      [definition({ id: "h1", name: "Contained", status: "contained" })],
      sections9(), resolvedBeats), "h1")!;
    expect(contained.dormant).toBe(false);
    const archived = horrorTrackFor(analyzeHorrors(
      [definition({ id: "h1", name: "Old", status: "active", archived: true })],
      sections9(), beats), "h1")!;
    expect(archived.dormant).toBe(false);
    const patient = horrorTrackFor(analyzeHorrors(
      [definition({ id: "h1", name: "Active", status: "active" })],
      sections9(), beats, { dormantSections: 99 }), "h1")!;
    expect(patient.dormant).toBe(false);
  });
});

describe("horror portfolio analysis", () => {
  const portfolio = () => {
    const h2 = definition({
      id: "h2", name: "The road out", kind: "place", status: "seeded",
      scope: "document", threatenedIds: ["mara"],
    });
    const h3 = definition({ id: "h3", name: "Unplaced dread", archived: true });
    return analyzeHorrors(
      [mainDefinition(), h2, h3], sections9(), [
        ...mainBeats(),
        beat({ horrorId: "h2", sectionId: "s1", role: "sign",
          visibility: "hinted", audience: "reader", presentIds: ["mara"] }),
        beat({ horrorId: "h2", sectionId: "s8", role: "escape",
          visibility: "shown", audience: "reader-and-cast",
          presentIds: ["mara"], presentBeatIds: ["climax-1"] }),
        beat({ horrorId: "ghost", sectionId: "s1", role: "sign" }),
      ]);
  };

  it("summarizes mixes, coverage, spacing, and concentration", () => {
    const analysis = portfolio();
    expect(analysis.sectionCount).toBe(9);
    expect(analysis.horrorCount).toBe(3);
    expect(analysis.activeHorrorCount).toBe(2);
    expect(analysis.archivedHorrorCount).toBe(1);
    expect(analysis.beatCount).toBe(10);
    expect(analysis.markedSectionCount).toBe(8);
    expect(analysis.coverage).toBe(0.8889);
    expect(analysis.droppedBeatCount).toBe(1);
    expect(analysis.unplacedIds).toEqual(["h3"]);
    expect(analysis.kindMix).toEqual(expect.arrayContaining([
      { id: "presence", count: 1, share: 0.3333 },
      { id: "place", count: 1, share: 0.3333 },
    ]));
    expect(analysis.stateMix).toEqual(expect.arrayContaining([
      { id: "resolved", count: 2, share: 0.6667 },
      { id: "unplaced", count: 1, share: 0.3333 },
    ]));
    expect(analysis.dreadSpacing.entries.map((e) => e.horrorId))
      .toEqual(["h1", "h2"]);
    expect(analysis.dreadSpacing.gaps).toEqual([0]);
    expect(analysis.contactSpacing.entries).toHaveLength(1);
    expect(analysis.resolutionSpacing.entries.map(
      (e) => [e.horrorId, e.sectionIndex])).toEqual([["h2", 7], ["h1", 8]]);
    expect(analysis.resolutionSpacing.gaps).toEqual([1]);
    expect(analysis.resolutionSpacing.stats).toEqual(
      { count: 1, mean: 1, median: 1, min: 1, max: 1 });
    expect(analysis.resolutionSpacing.clusteredPairs).toEqual([
      { aId: "h2", bId: "h1", distance: 1 },
    ]);
    expect(analysis.concentration.topHorrorId).toBe("h1");
    expect(analysis.concentration.topShare).toBe(0.8);
    expect(analysis.concentration.effectiveCount).toBeGreaterThan(1);
    expect(analysis.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "horror-dropped-beats", "horror-resolution-cluster", "horror-unplaced",
    ]));
    expect(horrorTrackFor(analysis, "nope")).toBeNull();
  });

  it("profiles sections and co-occurrence between records", () => {
    const analysis = portfolio();
    const s1 = analysis.sectionProfiles[0]!;
    expect(s1.beatCount).toBe(2);
    expect(s1.horrorIds).toEqual(["h1", "h2"]);
    expect(s1.dreadCount).toBe(2);
    expect(s1.hintedCount).toBe(2);
    const s4 = analysis.sectionProfiles[3]!;
    expect(s4.beatCount).toBe(0);
    const relations = analysis.cooccurrence
      .filter((c) => c.aId === "h1" && c.bId === "h2")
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
    const byKind = horrorGroupProfiles(analysis, sections9(), "kind");
    expect(byKind[0]?.groupId).toBe("presence");
    expect(byKind[0]?.beatCount).toBe(8);
    expect(byKind[0]?.resolutionCount).toBe(1);
    const byStatus = horrorGroupProfiles(analysis, sections9(), "status");
    expect(byStatus.map((g) => g.groupId)).toContain("seeded");
    const byScope = horrorGroupProfiles(analysis, sections9(), "scope");
    expect(byScope.find((g) => g.groupId === "place")?.horrorIds)
      .toEqual(["h1"]);
    const byChapter = horrorGroupProfiles(analysis, sections9(), "chapter");
    expect(byChapter.map((g) => g.groupId).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    const ch3 = byChapter.find((g) => g.groupId === "ch3")!;
    expect(ch3.horrorIds).toEqual(["h1", "h2"]);
    expect(ch3.markedSectionCount).toBe(3);
    expect(ch3.resolutionCount).toBe(2);
  });

  it("builds a full report and compares analyses", () => {
    const report = buildHorrorDepthReport({
      definitions: [mainDefinition()], sections: sections9(),
      beats: mainBeats(),
    });
    expect(report.analysis.beatCount).toBe(8);
    expect(report.kindProfiles).toHaveLength(1);
    expect(report.chapterProfiles).toHaveLength(3);
    const before = analyzeHorrors([mainDefinition()], sections9(),
      mainBeats().slice(0, 3));
    const after = analyzeHorrors(
      [mainDefinition(), definition({ id: "h9", name: "New" })],
      sections9(), mainBeats());
    const comparison = compareHorrorAnalyses(before, after);
    expect(comparison.addedIds).toEqual(["h9"]);
    expect(comparison.removedIds).toEqual([]);
    expect(comparison.commonIds).toEqual(["h1"]);
    expect(comparison.beatCountDelta).toBe(5);
    expect(comparison.deltas[0]?.stateBefore).toBe("dread-only");
    expect(comparison.deltas[0]?.stateAfter).toBe("resolved");
    expect(comparison.stateChanges).toHaveLength(1);
    expect(comparison.deltas[0]?.firstResolutionIndexBefore).toBeNull();
    expect(comparison.deltas[0]?.firstResolutionIndexAfter).toBe(8);
  });

  it("handles empty inputs and duplicate names", () => {
    const empty = analyzeHorrors([], [], []);
    expect(empty.beatCount).toBe(0);
    expect(empty.coverage).toBe(0);
    expect(empty.concentration).toEqual(
      { entropy: 0, effectiveCount: 0, topShare: 0, topHorrorId: null });
    expect(empty.dreadSpacing.entries).toEqual([]);
    expect(empty.dreadSpacing.stats.mean).toBeNull();
    const dupes = analyzeHorrors([
      definition({ id: "a", name: "The Bell" }),
      definition({ id: "b", name: "the  bell" }),
    ], [], []);
    expect(dupes.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "horror-duplicate-name", "horror-no-sections",
    ]));
    expect(horrorConcentration([
      { horrorId: "a", beatCount: 5 }, { horrorId: "b", beatCount: 5 },
    ]).effectiveCount).toBe(2);
  });
});

describe("horror descriptive guarantees", () => {
  it("infers nothing from evidence, notes, or names", () => {
    const def = definition({
      id: "h1", name: "Monster ghost curse haunted scream",
      threatLabel: "A terrifying creature attacks everyone",
    });
    const unplaced = horrorTrackFor(
      analyzeHorrors([def], sections9(), []), "h1")!;
    expect(unplaced.state).toBe("unplaced");
    expect(unplaced.contactCount).toBe(0);
    expect(unplaced.knowledge).toEqual([]);
    const tagged = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "unspecified",
        evidence: "The monster screamed and chased Mara through the haunted house",
        note: "terrifying pursuit and harm" }),
    ]), "h1")!;
    expect(tagged.state).toBe("echo-only");
    expect(tagged.contactCount).toBe(0);
    expect(tagged.dreadCount).toBe(0);
    expect(tagged.learnerIds).toEqual([]);
    expect(tagged.beats[0]?.evidence).toContain("monster");
  });

  it("records certainty as filed without settling the threat", () => {
    const def = definition({ id: "h1", name: "Maybe", kind: "unknown" });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "sighting",
        certainty: "denied", visibility: "shown", audience: "cast" }),
      beat({ horrorId: "h1", sectionId: "s2", role: "disbelief",
        certainty: "denied" }),
    ]), "h1")!;
    expect(track.contactCount).toBe(1);
    expect(track.deniedCount).toBe(2);
    expect(track.confirmedCount).toBe(0);
    expect(track.state).toBe("active");
    expect(track.kind).toBe("unknown");
  });

  it("exposes no score, rating, or grade anywhere", () => {
    const analysis = analyzeHorrors(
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
    walk(buildHorrorDepthReport({
      definitions: [mainDefinition()], sections: sections9(),
      beats: mainBeats(),
    }));
    for (const key of keys) {
      expect(key).not.toMatch(/score|rating|grade|rank/i);
    }
    for (const name of Object.keys(horrorModule)) {
      expect(name).not.toMatch(/score|rating|grade/i);
    }
  });

  it("treats deliberately unresolved dread as a complete structure", () => {
    const def = definition({
      id: "h1", name: "Left standing", status: "deliberately-unresolved",
    });
    const track = horrorTrackFor(analyzeHorrors([def], sections9(), [
      beat({ horrorId: "h1", sectionId: "s1", role: "unease" }),
      beat({ horrorId: "h1", sectionId: "s9", role: "echo" }),
    ]), "h1")!;
    expect(track.state).toBe("dread-only");
    expect(track.resolutionShape).toBe("no-resolution");
    expect(track.aftermath).toBe("no-resolution");
    expect(track.statusMismatch).toBe(false);
    expect(track.dormant).toBe(false);
    expect(track.notes).toEqual([]);
  });
});
