// Wave27 lane3 — backstory depth (descriptive). Pure model only:
// writer-declared past events (what/when/where, present pressure,
// who knows / does not / keeps it back, intended audience and
// reveal target, present-beat links, unresolved past threads),
// writer-tagged surfacing beats (hint/trace/memory/flashback/
// withholding/false-version/confession/testimony/partial-reveal/
// full-reveal/confrontation/consequence/echo), disclosure /
// audience / reliability per beat, state/shape/drip/disclosure/
// aftermath/spacing derivations, knowledge tracks, co-occurrence,
// concentration. Nothing inferred from manuscript text; no score.
import { describe, expect, it } from "vitest";
import {
  BACKSTORY_AFTERMATHS, BACKSTORY_AFTERMATH_DEFS,
  BACKSTORY_AUDIENCES, BACKSTORY_AUDIENCE_DEFS,
  BACKSTORY_BEAT_ROLES, BACKSTORY_BEAT_ROLE_DEFS,
  BACKSTORY_DECLARED_FIELDS, BACKSTORY_DERIVED_STATES,
  BACKSTORY_DERIVED_STATE_DEFS, BACKSTORY_DISCLOSURES,
  BACKSTORY_DISCLOSURE_CLASSES, BACKSTORY_DISCLOSURE_CLASS_DEFS,
  BACKSTORY_DISCLOSURE_DEFS, BACKSTORY_DRIPS, BACKSTORY_DRIP_DEFS,
  BACKSTORY_FULL_REVEAL_ROLES, BACKSTORY_KINDS, BACKSTORY_KIND_DEFS,
  BACKSTORY_PARTIAL_REVEAL_ROLES, BACKSTORY_PRESENT_LINK_ROLES,
  BACKSTORY_RELIABILITIES, BACKSTORY_RELIABILITY_DEFS,
  BACKSTORY_REVEAL_ROLES, BACKSTORY_REVEAL_SHAPES,
  BACKSTORY_REVEAL_SHAPE_DEFS, BACKSTORY_SCOPES, BACKSTORY_SCOPE_DEFS,
  BACKSTORY_SEED_ROLES, BACKSTORY_SEGMENTS, BACKSTORY_SHOW_ROLES,
  BACKSTORY_STATUSES, BACKSTORY_STATUS_DEFS,
  BACKSTORY_TEMPORAL_DISTANCES, BACKSTORY_TEMPORAL_DISTANCE_DEFS,
  BACKSTORY_WEIGHTS, BACKSTORY_WEIGHT_DEFS,
  BACKSTORY_WITHHOLD_ROLES, BACKSTORY_AFTERMATH_ROLES,
  DEFAULT_BACKSTORY_DORMANT_SECTIONS,
  DEFAULT_BACKSTORY_RETURN_ABSENT_SECTIONS,
  DEFAULT_BACKSTORY_REVEAL_CLUSTER_SECTIONS,
  MAX_BACKSTORIES, MAX_BACKSTORY_LINKS,
  analyzeBackstories, backstoryAftermathById, backstoryAudienceById,
  backstoryBeatFor, backstoryBeatKey, backstoryBeatRoleById,
  backstoryBeatsForBackstory, backstoryBeatsForSection,
  backstoryConcentration, backstoryDeclaredFields,
  backstoryDefinitionById, backstoryDerivedStateById,
  backstoryDisclosureById, backstoryDisclosureClassById,
  backstoryDripById, backstoryGroupProfiles, backstoryKindById,
  backstoryNameKey, backstoryReliabilityById,
  backstoryRevealShapeById, backstoryScopeById,
  backstorySectionsFromSections, backstorySegmentOf,
  backstoryStatusById, backstoryTemporalDistanceById,
  backstoryTrackFor, buildBackstoryDepthReport,
  clampBackstoryWeight, classifyBackstoryAftermath,
  classifyBackstoryDisclosure, classifyBackstoryDrip,
  classifyBackstoryRevealShape, compareBackstoryAnalyses,
  deriveBackstoryState, pruneBackstoryBeats, removeBackstoryBeat,
  removeBackstoryDefinition, sanitizeBackstoryBeat,
  sanitizeBackstoryBeats, sanitizeBackstoryDefinition,
  sanitizeBackstoryDefinitions, sanitizeBackstorySection,
  sanitizeBackstorySections, searchBackstoryDefinitions,
  setBackstoryStatus, upsertBackstoryBeat, upsertBackstoryDefinition,
  type BackstoryBeat, type BackstoryDefinition,
  type BackstorySectionRef,
} from "../src/story/backstoryDepth";

const definition = (
  partial: Partial<BackstoryDefinition> & { id: string; name: string },
): BackstoryDefinition =>
  sanitizeBackstoryDefinition(partial) as BackstoryDefinition;

const sections9 = (): BackstorySectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  backstoryId: string, sectionId: string,
  partial: Partial<BackstoryBeat> = {},
): BackstoryBeat =>
  sanitizeBackstoryBeat({ backstoryId, sectionId, ...partial }) as BackstoryBeat;

// sinking: long-drip loss, hinted/traced/withheld, flashback shown
// to the reader at s7, full reveal to reader+cast at s8, ferry
// thread carried past the reveal, tom learns, clerk keeps without
// knowing. bell: withheld family past, hint + false version only.
// kettle: immediate cast-only reveal at s5, long echo tail.
// letter: shown to the reader in flashback/memory, never told.
// quiet: compact early reveal. second: planned, no beats.
// old: discarded/archived, revealed with same-section consequence.
// debt: confession then testimony, partially revealed, unabsorbed.
// storm: seeding early, then dormant.
const fixtureDefinitions = (): BackstoryDefinition[] => [
  definition({
    id: "sinking", name: "The night the ferry sank",
    kind: "loss", status: "revealed",
    temporalDistance: "years-ago", scope: "character",
    scopeLabel: "Mara",
    pastEvent: "Mara's father went down with the ferry.",
    whenLabel: "twelve years before the harbour fire",
    whereLabel: "the channel mouth",
    presentPressure: "Mara will not take the licence he died holding.",
    legacy: "The ferry route, and the name on it.",
    openQuestion: "Who signed the crossing order?",
    intendedReveal: "Flashback first, then told aloud.",
    intendedAudience: "reader-and-cast",
    whatChangesWhenKnown: "Tom stops asking her to sign blind.",
    targetRevealPosition: 0.75,
    subjectIds: ["mara"],
    knowerIds: ["harbourmaster"],
    unawareIds: ["tom"],
    keeperIds: ["harbourmaster", "clerk"],
    unresolvedThreadIds: ["ferry", "licence"],
    linkedPresentBeatIds: ["present-signing"],
    linkedClimaxIds: ["harbour"],
    linkedRevealIds: ["parentage"],
  }),
  definition({
    id: "bell", name: "Why the bell was silenced",
    kind: "family-history", status: "withheld",
    temporalDistance: "generation-ago", scope: "family",
    scopeLabel: "The chapel family",
    intendedAudience: "nobody",
  }),
  definition({
    id: "kettle", name: "What Tom did with the kettle money",
    kind: "transgression", status: "revealed",
    temporalDistance: "recent-past", scope: "character",
    scopeLabel: "Tom",
  }),
  definition({
    id: "letter", name: "The letter Mara burned",
    kind: "wound", status: "seeding",
    temporalDistance: "childhood", scope: "character",
    scopeLabel: "Mara", intendedAudience: "reader",
  }),
  definition({
    id: "quiet", name: "The summer they did not speak",
    kind: "relationship", status: "revealed",
    temporalDistance: "years-ago", scope: "relationship",
    scopeLabel: "Mara and Tom",
  }),
  definition({
    id: "second", name: "The first harbour",
    kind: "origin", status: "planned", scope: "world",
    targetRevealPosition: 0.5,
  }),
  definition({
    id: "old", name: "The first debt", kind: "achievement",
    status: "discarded", scope: "document", archived: true,
  }),
  definition({
    id: "debt", name: "Who really owed the boat",
    kind: "betrayal", status: "revealing",
    temporalDistance: "years-ago", scope: "storyline",
    scopeLabel: "The boat",
  }),
  definition({
    id: "storm", name: "The storm that took the pier",
    kind: "world-event", status: "seeding",
    temporalDistance: "deep-past", scope: "world",
  }),
];

const fixtureBeats = (): BackstoryBeat[] => [
  beat("sinking", "s1", { role: "hint", weight: 1,
    disclosure: "hinted", audience: "reader",
    presentIds: ["mara"], openThreadIds: ["ferry"] }),
  beat("sinking", "s3", { role: "trace", weight: 1,
    disclosure: "implied", audience: "reader" }),
  beat("sinking", "s5", { role: "withholding", weight: 2,
    disclosure: "withheld", audience: "nobody",
    presentIds: ["harbourmaster"], stillUnawareIds: ["tom"] }),
  beat("sinking", "s7", { role: "flashback", weight: 3,
    disclosure: "shown", audience: "reader",
    reliability: "partial", openThreadIds: ["ferry"] }),
  beat("sinking", "s8", { role: "full-reveal", weight: 3,
    disclosure: "told", audience: "reader-and-cast",
    reliability: "corroborated",
    presentIds: ["mara", "tom"], learnerIds: ["tom"],
    presentBeatIds: ["present-signing"],
    openThreadIds: ["ferry", "unsent"] }),
  beat("sinking", "s9", { role: "consequence", weight: 2,
    disclosure: "implied", audience: "reader-and-cast",
    presentBeatIds: ["present-staying"],
    openThreadIds: ["ferry"] }),
  beat("sinking", "s9", { role: "echo", weight: 1,
    disclosure: "hinted", audience: "reader" }),
  beat("bell", "s2", { role: "hint", weight: 1,
    disclosure: "hinted", audience: "reader" }),
  beat("bell", "s4", { role: "false-version", weight: 2,
    disclosure: "contradicted", audience: "reader-and-cast",
    reliability: "unreliable", stillUnawareIds: ["mara"] }),
  beat("kettle", "s5", { role: "full-reveal", weight: 2,
    disclosure: "told", audience: "cast", learnerIds: ["tom"] }),
  beat("kettle", "s9", { role: "echo", weight: 1,
    disclosure: "hinted", audience: "reader" }),
  beat("letter", "s1", { role: "hint", weight: 1,
    disclosure: "hinted", audience: "reader" }),
  beat("letter", "s2", { role: "flashback", weight: 3,
    disclosure: "shown", audience: "reader",
    reliability: "partial" }),
  beat("letter", "s3", { role: "memory", weight: 2,
    disclosure: "shown", audience: "reader" }),
  beat("quiet", "s1", { role: "hint", weight: 1,
    disclosure: "hinted", audience: "reader" }),
  beat("quiet", "s2", { role: "full-reveal", weight: 3,
    disclosure: "told", audience: "reader-and-cast",
    learnerIds: ["mara", "tom"] }),
  beat("quiet", "s3", { role: "consequence", weight: 1,
    disclosure: "implied", audience: "reader-and-cast" }),
  beat("old", "s3", { role: "full-reveal", weight: 2,
    disclosure: "told", audience: "reader-and-cast" }),
  beat("old", "s3", { role: "consequence", weight: 1,
    disclosure: "implied", audience: "reader-and-cast" }),
  beat("debt", "s6", { role: "confession", weight: 3,
    disclosure: "told", audience: "cast",
    reliability: "partial", learnerIds: ["mara"],
    openThreadIds: ["debt-thread"] }),
  beat("debt", "s8", { role: "testimony", weight: 2,
    disclosure: "told", audience: "reader-and-cast",
    reliability: "contested" }),
  beat("storm", "s1", { role: "hint", weight: 1,
    disclosure: "hinted", audience: "reader" }),
  beat("storm", "s2", { role: "trace", weight: 1,
    disclosure: "implied", audience: "reader" }),
];

const fixture = () =>
  analyzeBackstories(fixtureDefinitions(), fixtureBeats(), sections9());

describe("vocabularies", () => {
  it("every vocab id has exactly one def, in order", () => {
    const pairs = [
      [BACKSTORY_KINDS, BACKSTORY_KIND_DEFS],
      [BACKSTORY_STATUSES, BACKSTORY_STATUS_DEFS],
      [BACKSTORY_TEMPORAL_DISTANCES, BACKSTORY_TEMPORAL_DISTANCE_DEFS],
      [BACKSTORY_SCOPES, BACKSTORY_SCOPE_DEFS],
      [BACKSTORY_BEAT_ROLES, BACKSTORY_BEAT_ROLE_DEFS],
      [BACKSTORY_DISCLOSURES, BACKSTORY_DISCLOSURE_DEFS],
      [BACKSTORY_AUDIENCES, BACKSTORY_AUDIENCE_DEFS],
      [BACKSTORY_RELIABILITIES, BACKSTORY_RELIABILITY_DEFS],
      [BACKSTORY_DERIVED_STATES, BACKSTORY_DERIVED_STATE_DEFS],
      [BACKSTORY_REVEAL_SHAPES, BACKSTORY_REVEAL_SHAPE_DEFS],
      [BACKSTORY_DRIPS, BACKSTORY_DRIP_DEFS],
      [BACKSTORY_DISCLOSURE_CLASSES, BACKSTORY_DISCLOSURE_CLASS_DEFS],
      [BACKSTORY_AFTERMATHS, BACKSTORY_AFTERMATH_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id)).toEqual([...ids]);
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(BACKSTORY_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...BACKSTORY_WEIGHTS]);
  });

  it("role groups partition the specified roles", () => {
    const grouped = [
      ...BACKSTORY_SEED_ROLES, ...BACKSTORY_SHOW_ROLES,
      ...BACKSTORY_WITHHOLD_ROLES, ...BACKSTORY_REVEAL_ROLES,
      ...BACKSTORY_AFTERMATH_ROLES,
    ];
    expect([...grouped].sort()).toEqual(
      BACKSTORY_BEAT_ROLES.filter((r) => r !== "unspecified").sort());
    expect([...BACKSTORY_PARTIAL_REVEAL_ROLES,
      ...BACKSTORY_FULL_REVEAL_ROLES].sort())
      .toEqual([...BACKSTORY_REVEAL_ROLES].sort());
    for (const role of BACKSTORY_PRESENT_LINK_ROLES) {
      expect(BACKSTORY_AFTERMATH_ROLES).toContain(role);
    }
  });

  it("by-id lookups resolve and miss cleanly", () => {
    expect(backstoryKindById("wound")?.name).toBe("Wound");
    expect(backstoryStatusById("withheld")?.name).toBe("Withheld");
    expect(backstoryTemporalDistanceById("childhood")?.name)
      .toBe("Childhood");
    expect(backstoryScopeById("family")?.name).toBe("Family");
    expect(backstoryBeatRoleById("flashback")?.name).toBe("Flashback");
    expect(backstoryDisclosureById("withheld")?.name).toBe("Withheld");
    expect(backstoryAudienceById("nobody")?.name).toBe("Nobody");
    expect(backstoryReliabilityById("contested")?.name).toBe("Contested");
    expect(backstoryDerivedStateById("hinted-only")?.name)
      .toBe("Hinted only");
    expect(backstoryRevealShapeById("terminal-reveal")?.name)
      .toBe("Terminal reveal");
    expect(backstoryDripById("long-drip")?.name).toBe("Long drip");
    expect(backstoryDisclosureClassById("layered")?.name).toBe("Layered");
    expect(backstoryAftermathById("unabsorbed")?.name).toBe("Unabsorbed");
    expect(backstoryKindById("nope")).toBeNull();
    expect(clampBackstoryWeight(3)).toBe(3);
    expect(clampBackstoryWeight(0)).toBeNull();
    expect(clampBackstoryWeight("2")).toBeNull();
    expect(MAX_BACKSTORIES).toBeGreaterThan(0);
    expect(MAX_BACKSTORY_LINKS).toBeGreaterThan(0);
    expect(DEFAULT_BACKSTORY_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_BACKSTORY_DORMANT_SECTIONS).toBe(3);
    expect(DEFAULT_BACKSTORY_REVEAL_CLUSTER_SECTIONS).toBe(1);
    expect(BACKSTORY_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(backstorySegmentOf(0, 9)).toBe(0);
    expect(backstorySegmentOf(4, 9)).toBe(1);
    expect(backstorySegmentOf(8, 9)).toBe(2);
  });
});

describe("sanitize / upsert", () => {
  it("definition sanitize cleans and defaults", () => {
    const d = sanitizeBackstoryDefinition({
      id: " x ", name: "  The   past ", kind: "bogus",
      status: "withheld", targetRevealPosition: 1.5,
      knowerIds: ["a", "a", " ", 3], archived: "yes",
    });
    expect(d?.id).toBe("x");
    expect(d?.name).toBe("The past");
    expect(d?.kind).toBe("unspecified");
    expect(d?.status).toBe("withheld");
    expect(d?.targetRevealPosition).toBeNull();
    expect(d?.knowerIds).toEqual(["a"]);
    expect(d?.archived).toBe(false);
    expect(sanitizeBackstoryDefinition({ id: "x" })).toBeNull();
    expect(sanitizeBackstoryDefinition(null)).toBeNull();
    expect(sanitizeBackstoryDefinition({
      id: "y", name: "Y", targetRevealPosition: 0.456,
    })?.targetRevealPosition).toBe(0.46);
  });

  it("definition list dedupes by id, later wins", () => {
    const list = sanitizeBackstoryDefinitions([
      { id: "a", name: "A" }, { id: "b", name: "B" },
      { id: "a", name: "A2" }, "junk",
    ]);
    expect(list.map((d) => d.name)).toEqual(["B", "A2"]);
    expect(sanitizeBackstoryDefinitions("nope")).toEqual([]);
  });

  it("upsert/remove/status are pure", () => {
    const base = fixtureDefinitions();
    const added = upsertBackstoryDefinition(base,
      { id: "new", name: "New past" });
    expect(added.ok).toBe(true);
    expect(added.definitions).toHaveLength(base.length + 1);
    expect(base).toHaveLength(9);
    expect(upsertBackstoryDefinition(base, { id: "x" }).ok).toBe(false);
    expect(removeBackstoryDefinition(base, "bell")
      .some((d) => d.id === "bell")).toBe(false);
    expect(backstoryDefinitionById(base, "bell")?.kind)
      .toBe("family-history");
    const moved = setBackstoryStatus(base, "bell", "deferred");
    expect(moved.ok).toBe(true);
    expect(backstoryDefinitionById(moved.definitions, "bell")?.status)
      .toBe("deferred");
    expect(setBackstoryStatus(base, "ghost", "deferred").ok).toBe(false);
  });

  it("declared fields checklist and search", () => {
    const sinking = fixtureDefinitions()[0] as BackstoryDefinition;
    const fields = backstoryDeclaredFields(sinking);
    expect(fields.declared).toContain("pastEvent");
    expect(fields.declared).toContain("knowers");
    expect(fields.declared).toContain("presentBeatLinks");
    expect(fields.declared).toContain("links");
    expect(fields.declared.length + fields.missing.length)
      .toBe(BACKSTORY_DECLARED_FIELDS.length);
    const bare = definition({ id: "bare", name: "Bare" });
    expect(backstoryDeclaredFields(bare).declared).toEqual([]);
    expect(searchBackstoryDefinitions(fixtureDefinitions(), "ferry")
      .map((d) => d.id)).toEqual(["sinking"]);
    expect(searchBackstoryDefinitions(fixtureDefinitions(), ""))
      .toHaveLength(9);
    expect(backstoryNameKey("  The   Past ")).toBe("the past");
  });

  it("sections sanitize with duplicates reported", () => {
    const out = sanitizeBackstorySections([
      { id: "s1", title: "One", wordCount: 10 },
      { id: "s1", title: "Dup" }, { title: "no id" }, "junk",
      { id: "s2", wordCount: -5 },
    ]);
    expect(out.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(out.duplicateIds).toEqual(["s1"]);
    expect(out.dropped).toBe(2);
    expect(out.sections[1]?.wordCount).toBeNull();
    expect(sanitizeBackstorySection({})).toBeNull();
    expect(backstorySectionsFromSections([{ id: "a" }]))
      .toHaveLength(1);
  });

  it("beats sanitize, dedupe, upsert, prune", () => {
    const b = sanitizeBackstoryBeat({
      backstoryId: "sinking", sectionId: "s1", role: "bogus",
      disclosure: "shown", weight: 9, learnerIds: ["tom", "tom"],
    });
    expect(b?.role).toBe("unspecified");
    expect(b?.weight).toBe(2);
    expect(b?.learnerIds).toEqual(["tom"]);
    expect(sanitizeBackstoryBeat({ backstoryId: "x" })).toBeNull();
    const beats = sanitizeBackstoryBeats([
      { backstoryId: "a", sectionId: "s1", role: "hint", weight: 1 },
      { backstoryId: "a", sectionId: "s1", role: "hint", weight: 3 },
      "junk",
    ]);
    expect(beats).toHaveLength(1);
    expect(beats[0]?.weight).toBe(3);
    expect(backstoryBeatKey("a", "s1", "hint")).toBe("a\ns1\nhint");
    const up = upsertBackstoryBeat(beats,
      { backstoryId: "a", sectionId: "s2", role: "echo" });
    expect(up.ok).toBe(true);
    expect(up.beats).toHaveLength(2);
    expect(backstoryBeatFor(up.beats, "a", "s2", "echo")?.role)
      .toBe("echo");
    expect(backstoryBeatsForBackstory(up.beats, "a")).toHaveLength(2);
    expect(backstoryBeatsForSection(up.beats, "s1")).toHaveLength(1);
    expect(removeBackstoryBeat(up.beats, "a", "s2", "echo"))
      .toHaveLength(1);
    const pruned = pruneBackstoryBeats(
      [...fixtureBeats(), beat("ghost", "s1"), beat("bell", "s99")],
      fixtureDefinitions(), sections9());
    expect(pruned.dropped).toHaveLength(2);
    expect(pruned.beats).toHaveLength(fixtureBeats().length);
  });
});

describe("classifiers", () => {
  it("deriveBackstoryState precedence", () => {
    const base = {
      hasSeed: false, hasShow: false, hasWithhold: false,
      hasPartialReveal: false, hasFullReveal: false,
      hasAftermath: false, beatCount: 1,
    };
    expect(deriveBackstoryState({ ...base, beatCount: 0 }))
      .toBe("unplaced");
    expect(deriveBackstoryState(base)).toBe("touched");
    expect(deriveBackstoryState({ ...base, hasAftermath: true }))
      .toBe("consequence-without-source");
    expect(deriveBackstoryState({
      ...base, hasAftermath: true, hasWithhold: true,
    })).toBe("withheld-only");
    expect(deriveBackstoryState({
      ...base, hasWithhold: true, hasSeed: true,
    })).toBe("hinted-only");
    expect(deriveBackstoryState({
      ...base, hasSeed: true, hasShow: true,
    })).toBe("shown-unrevealed");
    expect(deriveBackstoryState({
      ...base, hasShow: true, hasPartialReveal: true,
    })).toBe("partially-revealed");
    expect(deriveBackstoryState({
      ...base, hasPartialReveal: true, hasFullReveal: true,
    })).toBe("revealed");
    expect(deriveBackstoryState({
      ...base, hasFullReveal: true, hasAftermath: true,
    })).toBe("revealed-with-aftermath");
  });

  it("reveal shape thirds and terminal", () => {
    const at = (revealIndex: number | null, beatCount = 1) =>
      classifyBackstoryRevealShape(
        { sectionCount: 9, beatCount, revealIndex });
    expect(at(null, 0)).toBe("unplaced");
    expect(at(null)).toBe("unrevealed");
    expect(at(0)).toBe("early-reveal");
    expect(at(4)).toBe("mid-reveal");
    expect(at(7)).toBe("late-reveal");
    expect(at(8)).toBe("terminal-reveal");
  });

  it("drip thresholds", () => {
    const drip = (firstSeedIndex: number | null,
      revealIndex: number | null) => classifyBackstoryDrip({
        sectionCount: 9, beatCount: 2, firstSeedIndex, revealIndex });
    expect(classifyBackstoryDrip({
      sectionCount: 9, beatCount: 0,
      firstSeedIndex: null, revealIndex: null })).toBe("unplaced");
    expect(drip(0, null)).toBe("unrevealed");
    expect(drip(null, 4)).toBe("immediate");
    expect(drip(6, 4)).toBe("immediate");
    expect(drip(2, 4)).toBe("compact");
    expect(drip(1, 4)).toBe("extended");
    expect(drip(0, 7)).toBe("long-drip");
  });

  it("disclosure class balance", () => {
    const cls = (shownCount: number, hintedCount: number,
      withheldCount: number, beatCount = 3) =>
      classifyBackstoryDisclosure(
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
      classifyBackstoryAftermath({
        sectionCount: 9, beatCount: 2, revealIndex: 2,
        firstAftermathIndex: first, lastAftermathIndex: last });
    expect(classifyBackstoryAftermath({
      sectionCount: 9, beatCount: 0, revealIndex: null,
      firstAftermathIndex: null, lastAftermathIndex: null }))
      .toBe("unplaced");
    expect(classifyBackstoryAftermath({
      sectionCount: 9, beatCount: 1, revealIndex: null,
      firstAftermathIndex: null, lastAftermathIndex: null }))
      .toBe("unrevealed");
    expect(after(null, null)).toBe("unabsorbed");
    expect(after(3, 3)).toBe("immediate");
    expect(after(4, 5)).toBe("gradual");
    expect(after(5, 8)).toBe("long-tail");
  });
});

describe("tracks", () => {
  it("sinking: long drip, layered, reader before cast", () => {
    const track = backstoryTrackFor(fixture(), "sinking");
    expect(track?.state).toBe("revealed-with-aftermath");
    expect(track?.revealShape).toBe("late-reveal");
    expect(track?.drip).toBe("long-drip");
    expect(track?.disclosureClass).toBe("layered");
    expect(track?.aftermath).toBe("immediate");
    expect(track?.statusMismatch).toBe(false);
    expect(track?.beatCount).toBe(7);
    expect(track?.seedCount).toBe(2);
    expect(track?.showCount).toBe(1);
    expect(track?.withholdCount).toBe(1);
    expect(track?.revealCount).toBe(1);
    expect(track?.aftermathCount).toBe(2);
    expect(track?.firstRevealIndex).toBe(7);
    expect(track?.firstRevealPosition).toBe(0.88);
    expect(track?.placementDelta).toBe(0.13);
    expect(track?.seedToRevealSections).toBe(7);
    expect(track?.seedToRevealShare).toBe(0.875);
    expect(track?.seedToRevealWords).toBe(700);
    expect(track?.revealToAftermathSections).toBe(1);
    expect(track?.aftermathTailSections).toBe(1);
    expect(track?.firstReaderShownIndex).toBe(6);
    expect(track?.firstReaderHintIndex).toBe(0);
    expect(track?.firstCastShownIndex).toBe(7);
    expect(track?.readerCastKnowledgeGap).toBe(1);
    expect(track?.nobodyAudienceCount).toBe(1);
    expect(track?.revealDisclosure).toBe("told");
    expect(track?.revealAudience).toBe("reader-and-cast");
    expect(track?.revealReliability).toBe("corroborated");
    expect(track?.heaviestBeatIsReveal).toBe(false);
  });

  it("sinking: knowledge, threads, present-beat links", () => {
    const track = backstoryTrackFor(fixture(), "sinking");
    expect(track?.declaredKnowerIds).toEqual(["harbourmaster"]);
    expect(track?.declaredUnawareIds).toEqual(["tom"]);
    expect(track?.keepersNotKnowersIds).toEqual(["clerk"]);
    expect(track?.unawareWhoLearnIds).toEqual(["tom"]);
    expect(track?.unawareNeverLearnIds).toEqual([]);
    expect(track?.undeclaredLearnerIds).toEqual([]);
    const tom = track?.knowledge.find((k) => k.personId === "tom");
    expect(tom?.firstLearnIndex).toBe(7);
    expect(tom?.presentAtReveal).toBe(true);
    expect(tom?.lastStillUnawareIndex).toBe(4);
    const mara = track?.knowledge.find((k) => k.personId === "mara");
    expect(mara?.isSubject).toBe(true);
    expect(track?.unresolvedAtRevealThreadIds)
      .toEqual(["ferry", "unsent"]);
    expect(track?.threadsCarriedPastRevealIds).toEqual(["ferry"]);
    expect(track?.declaredThreadsAbsentAtRevealIds).toEqual(["licence"]);
    expect(track?.undeclaredThreadsAtRevealIds).toEqual(["unsent"]);
    expect(track?.declaredPresentBeatIds).toEqual(["present-signing"]);
    expect(track?.beatPresentBeatIds)
      .toEqual(["present-signing", "present-staying"]);
    expect(track?.presentBeatIds)
      .toEqual(["present-signing", "present-staying"]);
    expect(track?.presentLinksBeforeReveal).toBe(0);
    expect(track?.presentLinksAtReveal).toBe(1);
    expect(track?.presentLinksAfterReveal).toBe(1);
    expect(track?.presentLinkRoleCount).toBe(1);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("threads-carried-past-reveal");
    expect(codes).toContain("keeper-not-knower");
    expect(codes).toContain("reader-cast-knowledge-gap");
  });

  it("bell: withheld past, hinted-only with a false version", () => {
    const track = backstoryTrackFor(fixture(), "bell");
    expect(track?.state).toBe("hinted-only");
    expect(track?.revealShape).toBe("unrevealed");
    expect(track?.drip).toBe("unrevealed");
    expect(track?.disclosureClass).toBe("hinted-and-withheld");
    expect(track?.falseVersionCount).toBe(1);
    expect(track?.statusMismatch).toBe(false);
    expect(track?.firstReaderShownIndex).toBeNull();
    expect(track?.presentBeatLinkCount).toBe(0);
  });

  it("kettle: immediate cast-only reveal, long tail", () => {
    const track = backstoryTrackFor(fixture(), "kettle");
    expect(track?.state).toBe("revealed-with-aftermath");
    expect(track?.revealShape).toBe("mid-reveal");
    expect(track?.drip).toBe("immediate");
    expect(track?.aftermath).toBe("long-tail");
    expect(track?.firstCastShownIndex).toBe(4);
    expect(track?.firstReaderShownIndex).toBeNull();
    expect(track?.readerCastKnowledgeGap).toBeNull();
    expect(track?.notes.map((n) => n.code))
      .toContain("cast-knows-reader-does-not");
  });

  it("letter: shown to reader, never told; quiet: compact early", () => {
    const analysis = fixture();
    const letter = backstoryTrackFor(analysis, "letter");
    expect(letter?.state).toBe("shown-unrevealed");
    expect(letter?.firstReaderShownIndex).toBe(1);
    expect(letter?.firstCastShownIndex).toBeNull();
    expect(letter?.notes.map((n) => n.code))
      .toContain("shown-never-told");
    const quiet = backstoryTrackFor(analysis, "quiet");
    expect(quiet?.state).toBe("revealed-with-aftermath");
    expect(quiet?.revealShape).toBe("early-reveal");
    expect(quiet?.drip).toBe("compact");
    expect(quiet?.seedToRevealSections).toBe(1);
    expect(quiet?.seedToRevealWords).toBe(100);
    expect(quiet?.undeclaredLearnerIds).toEqual(["mara", "tom"]);
  });

  it("debt: partially revealed, cast before reader, unabsorbed", () => {
    const track = backstoryTrackFor(fixture(), "debt");
    expect(track?.state).toBe("partially-revealed");
    expect(track?.partialRevealCount).toBe(2);
    expect(track?.fullRevealCount).toBe(0);
    expect(track?.aftermath).toBe("unabsorbed");
    expect(track?.firstCastShownIndex).toBe(5);
    expect(track?.firstReaderShownIndex).toBe(7);
    expect(track?.readerCastKnowledgeGap).toBe(-2);
    expect(track?.unresolvedAtRevealThreadIds).toEqual(["debt-thread"]);
    expect(track?.threadsCarriedPastRevealIds).toEqual([]);
  });

  it("planned, discarded, and dormant tracks", () => {
    const analysis = fixture();
    const second = backstoryTrackFor(analysis, "second");
    expect(second?.state).toBe("unplaced");
    expect(second?.disclosureClass).toBe("unplaced");
    expect(second?.meanWeight).toBeNull();
    expect(second?.weightDirection).toBe("none");
    const old = backstoryTrackFor(analysis, "old");
    expect(old?.state).toBe("revealed-with-aftermath");
    expect(old?.archived).toBe(true);
    expect(old?.notes.map((n) => n.code))
      .toContain("discarded-but-revealed");
    const storm = backstoryTrackFor(analysis, "storm");
    expect(storm?.state).toBe("hinted-only");
    expect(storm?.sectionsAfterLastBeat).toBe(7);
    expect(storm?.notes.map((n) => n.code))
      .toContain("dormant-backstory");
    expect(backstoryTrackFor(analysis, "ghost")).toBeNull();
  });

  it("status mismatch is described, not corrected", () => {
    const analysis = analyzeBackstories(
      [definition({ id: "a", name: "A", status: "withheld" }),
        definition({ id: "b", name: "B", status: "revealed" })],
      [beat("a", "s1", { role: "full-reveal",
        disclosure: "told", audience: "reader" })],
      sections9());
    expect(backstoryTrackFor(analysis, "a")?.statusMismatch).toBe(true);
    expect(backstoryTrackFor(analysis, "b")?.statusMismatch).toBe(true);
    expect(backstoryTrackFor(analysis, "a")?.declaredStatus)
      .toBe("withheld");
  });

  it("withholding and seeding after the reveal are counted", () => {
    const analysis = analyzeBackstories(
      [definition({ id: "a", name: "A", status: "revealed" })],
      [beat("a", "s2", { role: "full-reveal", disclosure: "told",
          audience: "reader-and-cast" }),
        beat("a", "s4", { role: "withholding",
          disclosure: "withheld", audience: "nobody",
          stillUnawareIds: ["tom"] }),
        beat("a", "s5", { role: "false-version",
          disclosure: "contradicted", audience: "cast" }),
        beat("a", "s6", { role: "hint", disclosure: "hinted",
          audience: "reader" })],
      sections9());
    const track = backstoryTrackFor(analysis, "a");
    expect(track?.withholdAfterRevealCount).toBe(2);
    expect(track?.falseVersionsAfterReveal).toBe(1);
    expect(track?.seedAfterRevealCount).toBe(3);
    expect(track?.stillUnawareAfterRevealIds).toEqual(["tom"]);
    const codes = track?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("withholding-after-reveal");
    expect(codes).toContain("false-version-after-reveal");
    expect(codes).toContain("still-unaware-after-reveal");
  });

  it("gaps, returns, runs, segments, weight direction", () => {
    const track = backstoryTrackFor(fixture(), "sinking");
    expect(track?.longestGap).toBe(1);
    expect(track?.returns).toEqual([]);
    expect(track?.runs.map((r) => r.length)).toEqual([1, 1, 1, 3]);
    expect(track?.segments.map((s) => s.beatCount)).toEqual([2, 1, 4]);
    expect(track?.coverage).toBe(0.6667);
    expect(track?.finalDisclosure).toBe("hinted");
    expect(track?.disclosureTransitions.length).toBeGreaterThan(0);
    const sparse = analyzeBackstories(
      [definition({ id: "a", name: "A" })],
      [beat("a", "s1", { role: "hint", weight: 1 }),
        beat("a", "s6", { role: "echo", weight: 3 })],
      sections9());
    const sparseTrack = backstoryTrackFor(sparse, "a");
    expect(sparseTrack?.longestGap).toBe(4);
    expect(sparseTrack?.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 4 }]);
    expect(sparseTrack?.weightDirection).toBe("rising");
  });

  it("word spans need every section counted", () => {
    const sections = sections9();
    (sections[4] as BackstorySectionRef).wordCount = null;
    const analysis = analyzeBackstories(
      fixtureDefinitions(), fixtureBeats(), sections);
    expect(backstoryTrackFor(analysis, "sinking")?.seedToRevealWords)
      .toBeNull();
    expect(backstoryTrackFor(analysis, "sinking")
      ?.seedToRevealSections).toBe(7);
  });
});

describe("portfolio", () => {
  it("headline counts, coverage, id lists", () => {
    const analysis = fixture();
    expect(analysis.backstoryCount).toBe(9);
    expect(analysis.activeBackstoryCount).toBe(8);
    expect(analysis.archivedBackstoryCount).toBe(1);
    expect(analysis.beatCount).toBe(23);
    expect(analysis.danglingBeatCount).toBe(0);
    expect(analysis.taggedSectionCount).toBe(9);
    expect(analysis.coverage).toBe(1);
    expect(analysis.revealedBackstoryIds)
      .toEqual(["sinking", "kettle", "quiet", "old"]);
    expect(analysis.partiallyRevealedBackstoryIds).toEqual(["debt"]);
    expect(analysis.shownUnrevealedBackstoryIds).toEqual(["letter"]);
    expect(analysis.hintedOnlyBackstoryIds).toEqual(["bell", "storm"]);
    expect(analysis.unrevealedBackstoryIds)
      .toEqual(["bell", "letter", "storm"]);
    expect(analysis.declaredWithheldBackstoryIds).toEqual(["bell"]);
    expect(analysis.immediateBackstoryIds)
      .toEqual(["kettle", "old", "debt"]);
    expect(analysis.longDripBackstoryIds).toEqual(["sinking"]);
    expect(analysis.unabsorbedBackstoryIds).toEqual(["debt"]);
    expect(analysis.readerOnlyBackstoryIds).toEqual(["letter"]);
    expect(analysis.castOnlyBackstoryIds).toEqual(["kettle"]);
    expect(analysis.unresolvedAtRevealBackstoryIds)
      .toEqual(["sinking", "debt"]);
    expect(analysis.firstRevealIndex).toBe(1);
    expect(analysis.lastRevealIndex).toBe(7);
  });

  it("mixes count definitions, beats, and tracks separately", () => {
    const analysis = fixture();
    expect(analysis.kindMix.find((m) => m.id === "loss")?.count).toBe(1);
    expect(analysis.statusMix.find((m) => m.id === "revealed")?.count)
      .toBe(3);
    expect(analysis.roleMix.find((m) => m.id === "hint")?.count).toBe(5);
    expect(analysis.disclosureMix.find((m) => m.id === "told")?.count)
      .toBe(6);
    expect(analysis.audienceMix.find((m) => m.id === "reader")?.count)
      .toBe(12);
    expect(analysis.stateMix.find(
      (m) => m.id === "revealed-with-aftermath")?.count).toBe(4);
    const total = analysis.roleMix.reduce((s, m) => s + m.count, 0);
    expect(total).toBe(23);
  });

  it("span stats and reveal spacing", () => {
    const analysis = fixture();
    expect(analysis.spanStats.spans).toEqual([1, 7]);
    expect(analysis.spanStats.medianSpan).toBe(4);
    expect(analysis.spanStats.meanSpan).toBe(4);
    expect(analysis.revealSpacing.revealIndices).toEqual([1, 2, 4, 5, 7]);
    expect(analysis.revealSpacing.gaps).toEqual([1, 2, 1, 2]);
    expect(analysis.revealSpacing.medianGap).toBe(1.5);
    expect(analysis.revealSpacing.clusteredPairs).toEqual([
      { backstoryAId: "quiet", backstoryBId: "old", gap: 1 },
      { backstoryAId: "kettle", backstoryBId: "debt", gap: 1 },
    ]);
    expect(analysis.revealSpacing.longestRevealFreeRun).toBe(1);
    expect(analysis.revealSpacing.sectionsBeforeFirstReveal).toBe(1);
    expect(analysis.revealSpacing.sectionsAfterLastReveal).toBe(1);
  });

  it("section profiles and segment totals", () => {
    const analysis = fixture();
    const s8 = analysis.sectionProfiles[7];
    expect(s8?.revealBackstoryIds).toEqual(["debt", "sinking"]);
    expect(s8?.beatCount).toBe(2);
    expect(analysis.segmentTotals.map((s) => s.beatCount))
      .toEqual([13, 4, 6]);
    expect(analysis.finalSectionBackstoryIds)
      .toEqual(["kettle", "sinking"]);
  });

  it("co-occurrence and concentration", () => {
    const analysis = fixture();
    const pair = analysis.cooccurrence.find(
      (c) => c.backstoryAId === "sinking" && c.backstoryBId === "debt");
    expect(pair?.sharedSectionIds).toEqual(["s8"]);
    expect(pair?.revealSharedSectionIds).toEqual(["s8"]);
    expect(pair?.jaccard).toBeGreaterThan(0);
    expect(analysis.concentration.topBackstoryId).toBe("sinking");
    expect(analysis.concentration.topShare).toBe(0.3043);
    expect(analysis.concentration.effectiveBackstoryCount)
      .toBeGreaterThan(1);
    expect(backstoryConcentration([])).toEqual({
      entropy: 0, effectiveBackstoryCount: 0, topBackstoryId: null,
      topShare: 0, beatenBackstoryCount: 0,
    });
  });

  it("dangling and duplicate beats, duplicate names", () => {
    const analysis = analyzeBackstories(
      [definition({ id: "a", name: "Same" }),
        definition({ id: "b", name: "same" })],
      [beat("a", "s1", { role: "hint" }),
        beat("a", "s1", { role: "hint", weight: 3 }),
        beat("ghost", "s1", { role: "hint" }),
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
    const analysis = analyzeBackstories([], [], []);
    expect(analysis.backstoryCount).toBe(0);
    expect(analysis.coverage).toBe(0);
    expect(analysis.revealSpacing.longestRevealFreeRun).toBe(0);
    expect(analysis.revealSpacing.revealedCount).toBe(0);
    expect(analysis.firstRevealIndex).toBeNull();
    expect(analysis.notes).toEqual([]);
  });
});

describe("groups, report, compare", () => {
  it("group profiles by kind, chapter, section kind", () => {
    const byKind = backstoryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "kind");
    const loss = byKind.find((g) => g.key === "loss");
    expect(loss?.backstoryCount).toBe(1);
    expect(loss?.beatCount).toBe(7);
    expect(loss?.revealedCount).toBe(1);
    expect(loss?.meanSeedToRevealSpan).toBe(7);
    const byChapter = backstoryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "chapter");
    expect(byChapter.map((g) => g.key).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter.reduce((s, g) => s + g.beatCount, 0)).toBe(23);
    const bySectionKind = backstoryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "sectionKind");
    expect(bySectionKind.find((g) => g.key === "verse")?.beatCount)
      .toBe(3);
    const byStatus = backstoryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "status");
    expect(byStatus.find((g) => g.key === "withheld")?.withheldCount)
      .toBe(1);
    const byTemporal = backstoryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(),
      "temporalDistance");
    expect(byTemporal.find((g) => g.key === "years-ago")
      ?.backstoryCount).toBe(3);
    const byScope = backstoryGroupProfiles(
      fixtureDefinitions(), fixtureBeats(), sections9(), "scope");
    expect(byScope.find((g) => g.key === "character")?.backstoryCount)
      .toBe(3);
  });

  it("report headline mirrors the analysis", () => {
    const report = buildBackstoryDepthReport({
      definitions: fixtureDefinitions(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline.backstoryCount).toBe(9);
    expect(report.headline.revealedCount).toBe(4);
    expect(report.headline.partiallyRevealedCount).toBe(1);
    expect(report.headline.unrevealedCount).toBe(3);
    expect(report.headline.declaredWithheldCount).toBe(1);
    expect(report.headline.longDripCount).toBe(1);
    expect(report.headline.readerOnlyCount).toBe(1);
    expect(report.headline.castOnlyCount).toBe(1);
    expect(report.headline.medianSeedToRevealSpan).toBe(4);
    expect(report.headline.medianRevealGap).toBe(1.5);
    expect(report.headline.topBackstoryId).toBe("sinking");
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("compare snapshots", () => {
    const before = fixture();
    const after = analyzeBackstories(
      [...fixtureDefinitions(),
        definition({ id: "extra", name: "Extra past" })],
      [...fixtureBeats(),
        beat("bell", "s9", { role: "full-reveal",
          disclosure: "told", audience: "reader-and-cast" })],
      sections9());
    const comparison = compareBackstoryAnalyses(before, after);
    expect(comparison.addedBackstoryIds).toEqual(["extra"]);
    expect(comparison.removedBackstoryIds).toEqual([]);
    expect(comparison.beatCountBefore).toBe(23);
    expect(comparison.beatCountAfter).toBe(24);
    expect(comparison.revealedCountBefore).toBe(4);
    expect(comparison.revealedCountAfter).toBe(5);
    const bell = comparison.deltas.find(
      (d) => d.backstoryId === "bell");
    expect(bell?.stateBefore).toBe("hinted-only");
    expect(bell?.stateAfter).toBe("revealed");
    expect(bell?.stateChanged).toBe(true);
    expect(bell?.revealShapeAfter).toBe("terminal-reveal");
    expect(bell?.beatCountDelta).toBe(1);
    expect(comparison.deltas[0]?.backstoryId).toBe("bell");
  });

  it("options thresholds are honoured and cleaned", () => {
    const analysis = analyzeBackstories(
      fixtureDefinitions(), fixtureBeats(), sections9(),
      { revealClusterSections: 0, dormantSections: 99,
        returnAbsentSections: Number.NaN });
    expect(analysis.revealSpacing.clusteredPairs).toEqual([]);
    expect(backstoryTrackFor(analysis, "storm")?.notes
      .map((n) => n.code)).not.toContain("dormant-backstory");
  });
});
