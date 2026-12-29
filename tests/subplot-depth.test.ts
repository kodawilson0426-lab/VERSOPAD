// Wave21 lane3 — subplot depth (descriptive). Pure model only:
// writer-declared secondary storylines (kind, relation to the main
// plot, importance, landing, intended share, hierarchy), writer-
// tagged beats (role, main-plot contact, prominence), weaving
// shape/state derivations, co-occurrence, concentration.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SUBPLOT_DEPTH_DORMANT_SECTIONS,
  DEFAULT_SUBPLOT_DEPTH_RETURN_ABSENT_SECTIONS,
  MAX_SUBPLOT_DEPTH_LINKS,
  SUBPLOT_DEPTH_BEAT_ROLES, SUBPLOT_DEPTH_BEAT_ROLE_DEFS,
  SUBPLOT_DEPTH_CONTACTS, SUBPLOT_DEPTH_CONTACT_DEFS,
  SUBPLOT_DEPTH_CONTACT_RANKS,
  SUBPLOT_DEPTH_DECLARED_FIELDS,
  SUBPLOT_DEPTH_DERIVED_STATES, SUBPLOT_DEPTH_DERIVED_STATE_DEFS,
  SUBPLOT_DEPTH_IMPORTANCES, SUBPLOT_DEPTH_IMPORTANCE_DEFS,
  SUBPLOT_DEPTH_KINDS, SUBPLOT_DEPTH_KIND_DEFS,
  SUBPLOT_DEPTH_LANDING_KINDS, SUBPLOT_DEPTH_LANDING_KIND_DEFS,
  SUBPLOT_DEPTH_PROMINENCE_DEFS,
  SUBPLOT_DEPTH_RELATIONS, SUBPLOT_DEPTH_RELATION_DEFS,
  SUBPLOT_DEPTH_SEGMENTS,
  SUBPLOT_DEPTH_SHAPES, SUBPLOT_DEPTH_SHAPE_DEFS,
  SUBPLOT_DEPTH_STATUSES, SUBPLOT_DEPTH_STATUS_DEFS,
  analyzeSubplotDepth, buildSubplotDepthReport,
  clampSubplotDepthProminence, clampSubplotDepthSharePercent,
  classifySubplotDepthShape, compareSubplotDepthAnalyses,
  deriveSubplotDepthState, pruneSubplotDepthBeats,
  removeSubplotDepthBeat, removeSubplotDepthLine,
  sanitizeSubplotDepthBeat, sanitizeSubplotDepthBeats,
  sanitizeSubplotDepthLine, sanitizeSubplotDepthLines,
  sanitizeSubplotDepthSection, sanitizeSubplotDepthSections,
  searchSubplotDepthLines, subplotDepthBeatFor, subplotDepthBeatKey,
  subplotDepthBeatRoleById, subplotDepthBeatsForLine,
  subplotDepthBeatsForSection, subplotDepthConcentration,
  subplotDepthContactById, subplotDepthDeclaredFields,
  subplotDepthDerivedStateById, subplotDepthGroupProfiles,
  subplotDepthHierarchy, subplotDepthImportanceById,
  subplotDepthKindById, subplotDepthLandingKindById,
  subplotDepthLineById, subplotDepthNameKey,
  subplotDepthRelationById,
  subplotDepthSectionsFromSections, subplotDepthSegmentOf,
  subplotDepthShapeById, subplotDepthStatusById,
  subplotDepthTrackFor, upsertSubplotDepthBeat,
  upsertSubplotDepthLine,
  type SubplotDepthBeat, type SubplotDepthLine,
  type SubplotDepthSectionRef,
} from "../src/story/subplotDepth";

const line = (
  partial: Partial<SubplotDepthLine> & { id: string; name: string },
): SubplotDepthLine =>
  sanitizeSubplotDepthLine(partial) as SubplotDepthLine;

const sections9 = (): SubplotDepthSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  lineId: string, sectionId: string,
  partial: Partial<SubplotDepthBeat> = {},
): SubplotDepthBeat =>
  sanitizeSubplotDepthBeat({ lineId, sectionId, ...partial }) as
    SubplotDepthBeat;

// romance: core, converging, launched s1, echoes s3, crosses s5,
// crisis s7, merges s9 (woven). debt: intersecting, open, crosses
// s6. comic: declared independent, collides s6 anyway, resolves s9.
// secret: nested inside romance, depends on debt + a ghost.
// mystery: core, intersecting, launched s2 then silence (dormant,
// no contact). seedling: planned, unmarked. old: archived launch s1.
const fixtureLines = (): SubplotDepthLine[] => [
  line({
    id: "romance", name: "Mara and the ferryman", kind: "romance",
    relation: "converging", status: "merged", importance: "core",
    landingKind: "merged",
    premise: "Mara falls for the man who ferries the dead.",
    goal: "Choose a life on one bank or the other.",
    obstacle: "The ferry only runs one way.",
    stakes: "Either the crossing or the woman.",
    thematicEcho: "Love as the main plot's argument for staying.",
    mainPlotLink: "Jon's ferry becomes the climax's only escape.",
    intendedLanding: "The line merges into the escape.",
    intendedSharePercent: 30,
    ownerCharacterIds: ["mara", "jon"],
    linkedThemeIds: ["staying"],
  }),
  line({
    id: "debt", name: "The brother's debt", kind: "family",
    relation: "intersecting", status: "active",
    importance: "supporting", landingKind: "resolved",
    premise: "Her brother owes the harbourmaster.",
    mainPlotLink: "The debt buys the ledger Mara needs.",
    intendedSharePercent: 40,
    ownerCharacterIds: ["brother"],
  }),
  line({
    id: "comic", name: "The cook's feud", kind: "comic",
    relation: "independent", status: "resolved",
    importance: "texture", landingKind: "comic",
    ownerCharacterIds: ["cook"],
  }),
  line({
    id: "secret", name: "Jon's first crossing", kind: "revelation",
    relation: "nested", status: "active", importance: "texture",
    parentLineId: "romance",
    dependsOnLineIds: ["debt", "ghost"],
    ownerCharacterIds: ["jon"],
  }),
  line({
    id: "mystery", name: "The missing bell", kind: "mystery",
    relation: "intersecting", status: "active", importance: "core",
    landingKind: "resolved",
    mainPlotLink: "Whoever took the bell knows the crossing times.",
    intendedSharePercent: 20,
    ownerCharacterIds: ["mara"],
  }),
  line({
    id: "seedling", name: "The apprentice", kind: "friendship",
    relation: "parallel", status: "planned", importance: "texture",
  }),
  line({
    id: "old", name: "The first map", kind: "world",
    relation: "independent", status: "abandoned", archived: true,
  }),
];

const fixtureBeats = (): SubplotDepthBeat[] => [
  beat("romance", "s1", {
    role: "launch", contact: "separate", prominence: 2,
    characterIds: ["mara"],
  }),
  beat("romance", "s3", {
    role: "develop", contact: "echoing", prominence: 2,
    characterIds: ["mara", "jon"],
  }),
  beat("romance", "s5", {
    role: "cross-main", contact: "touching", prominence: 3,
    characterIds: ["mara"],
  }),
  beat("romance", "s7", {
    role: "crisis", contact: "colliding", prominence: 3,
    characterIds: ["jon"],
  }),
  beat("romance", "s9", {
    role: "merge", contact: "merging", prominence: 3,
    characterIds: ["mara", "jon"],
  }),
  beat("debt", "s2", {
    role: "launch", contact: "separate", prominence: 2,
    characterIds: ["brother"],
  }),
  beat("debt", "s4", {
    role: "complicate", contact: "echoing", prominence: 2,
    characterIds: ["brother"],
  }),
  beat("debt", "s6", {
    role: "cross-main", contact: "touching", prominence: 2,
    characterIds: ["brother", "mara"],
  }),
  beat("debt", "s8", {
    role: "develop", contact: "separate", prominence: 1,
    characterIds: ["brother"],
  }),
  beat("comic", "s3", {
    role: "launch", contact: "separate", prominence: 1,
    characterIds: ["cook"],
  }),
  beat("comic", "s6", {
    role: "develop", contact: "colliding", prominence: 2,
    characterIds: ["cook"],
  }),
  beat("comic", "s9", {
    role: "resolve", contact: "separate", prominence: 1,
    characterIds: ["cook"],
  }),
  beat("secret", "s4", {
    role: "launch", contact: "separate", prominence: 2,
    characterIds: ["jon"],
  }),
  beat("secret", "s7", {
    role: "turn", contact: "echoing", prominence: 2,
    characterIds: ["jon"],
  }),
  beat("mystery", "s2", {
    role: "launch", contact: "separate", prominence: 3,
    characterIds: ["mara"],
  }),
  beat("mystery", "s3", {
    role: "complicate", contact: "echoing", prominence: 2,
    characterIds: ["mara"],
  }),
  beat("old", "s1", { role: "launch", contact: "separate" }),
];

describe("vocabulary catalogs", () => {
  it("defs cover every vocabulary exactly, with prose", () => {
    expect(SUBPLOT_DEPTH_KIND_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_KINDS]);
    expect(SUBPLOT_DEPTH_RELATION_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_RELATIONS]);
    expect(SUBPLOT_DEPTH_STATUS_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_STATUSES]);
    expect(SUBPLOT_DEPTH_IMPORTANCE_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_IMPORTANCES]);
    expect(SUBPLOT_DEPTH_LANDING_KIND_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_LANDING_KINDS]);
    expect(SUBPLOT_DEPTH_BEAT_ROLE_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_BEAT_ROLES]);
    expect(SUBPLOT_DEPTH_CONTACT_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_CONTACTS]);
    expect(SUBPLOT_DEPTH_DERIVED_STATE_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_DERIVED_STATES]);
    expect(SUBPLOT_DEPTH_SHAPE_DEFS.map((d) => d.id))
      .toEqual([...SUBPLOT_DEPTH_SHAPES]);
    expect(SUBPLOT_DEPTH_PROMINENCE_DEFS.map((d) => d.value))
      .toEqual([1, 2, 3]);
    for (const def of [
      ...SUBPLOT_DEPTH_KIND_DEFS, ...SUBPLOT_DEPTH_RELATION_DEFS,
      ...SUBPLOT_DEPTH_STATUS_DEFS, ...SUBPLOT_DEPTH_IMPORTANCE_DEFS,
      ...SUBPLOT_DEPTH_LANDING_KIND_DEFS,
      ...SUBPLOT_DEPTH_BEAT_ROLE_DEFS, ...SUBPLOT_DEPTH_CONTACT_DEFS,
      ...SUBPLOT_DEPTH_DERIVED_STATE_DEFS, ...SUBPLOT_DEPTH_SHAPE_DEFS,
      ...SUBPLOT_DEPTH_PROMINENCE_DEFS,
    ]) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
    expect(subplotDepthKindById("moral-test")?.name).toBe("Moral test");
    expect(subplotDepthKindById("nope")).toBeNull();
    expect(subplotDepthRelationById("converging")?.name)
      .toBe("Converging");
    expect(subplotDepthStatusById("merged")?.name).toBe("Merged");
    expect(subplotDepthImportanceById("texture")?.name).toBe("Texture");
    expect(subplotDepthLandingKindById("left-open")?.name)
      .toBe("Left open");
    expect(subplotDepthBeatRoleById("cross-main")?.name)
      .toBe("Cross main");
    expect(subplotDepthContactById("echoing")?.name).toBe("Echoing");
    expect(subplotDepthDerivedStateById("launched-open")?.name)
      .toBe("Launched, open");
    expect(subplotDepthShapeById("bookended")?.name).toBe("Bookended");
    expect(SUBPLOT_DEPTH_SEGMENTS)
      .toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_SUBPLOT_DEPTH_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_SUBPLOT_DEPTH_DORMANT_SECTIONS).toBe(3);
    expect(SUBPLOT_DEPTH_CONTACT_RANKS).toEqual({
      separate: 0, echoing: 1, touching: 2, colliding: 3, merging: 4,
      unspecified: null,
    });
  });

  it("clamps prominence and intended share, rejects non-numbers", () => {
    expect(clampSubplotDepthProminence(0)).toBe(1);
    expect(clampSubplotDepthProminence(9)).toBe(3);
    expect(clampSubplotDepthProminence(2.4)).toBe(2);
    expect(clampSubplotDepthProminence(2.5)).toBe(3);
    expect(clampSubplotDepthProminence(Number.NaN)).toBeNull();
    expect(clampSubplotDepthProminence("2")).toBeNull();
    expect(clampSubplotDepthSharePercent(-5)).toBe(0);
    expect(clampSubplotDepthSharePercent(140)).toBe(100);
    expect(clampSubplotDepthSharePercent(12.345)).toBe(12.35);
    expect(clampSubplotDepthSharePercent(Number.NaN)).toBeNull();
    expect(clampSubplotDepthSharePercent("30")).toBeNull();
    expect(clampSubplotDepthSharePercent(undefined)).toBeNull();
  });

  it("segments split by section count into thirds", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8]
      .map((i) => subplotDepthSegmentOf(i, 9)))
      .toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2]);
    expect(subplotDepthSegmentOf(0, 1)).toBe(0);
    expect(subplotDepthSegmentOf(5, 0)).toBe(0);
    expect(subplotDepthSegmentOf(9, 10)).toBe(2);
  });
});

describe("line definitions", () => {
  it("sanitizes, dedupes links, applies defaults", () => {
    const def = sanitizeSubplotDepthLine({
      id: " romance ", name: "  Mara   and the ferryman ",
      kind: "romance", relation: "loud", status: "merged",
      importance: "core", landingKind: "merged",
      premise: " A  love story. ",
      intendedSharePercent: 130,
      parentLineId: "  ",
      dependsOnLineIds: ["debt", "debt", " ghost "],
      ownerCharacterIds: ["mara", "mara", " jon "],
      linkedThemeIds: "nope",
      archived: "yes",
      createdAt: 12.9, updatedAt: -5,
    });
    expect(def).toEqual({
      id: "romance", name: "Mara and the ferryman",
      kind: "romance", relation: "unspecified", status: "merged",
      importance: "core", landingKind: "merged",
      premise: "A love story.", goal: "", obstacle: "", stakes: "",
      thematicEcho: "", mainPlotLink: "", intendedLanding: "",
      notes: "", colorToken: "",
      intendedSharePercent: 100,
      parentLineId: null,
      dependsOnLineIds: ["debt", "ghost"],
      ownerCharacterIds: ["mara", "jon"],
      linkedThemeIds: [], linkedArcIds: [], linkedConflictIds: [],
      linkedForeshadowIds: [], linkedNovelThreadIds: [],
      archived: false, createdAt: 12, updatedAt: 0,
    });
    expect(sanitizeSubplotDepthLine({ name: "X" })).toBeNull();
    expect(sanitizeSubplotDepthLine({ id: "x" })).toBeNull();
    expect(sanitizeSubplotDepthLine(null)).toBeNull();
    expect(sanitizeSubplotDepthLine([])).toBeNull();
  });

  it("caps links and keeps the later duplicate id", () => {
    const many = sanitizeSubplotDepthLine({
      id: "k", name: "K",
      ownerCharacterIds: Array.from({ length: 80 }, (_, i) => `c${i}`),
    });
    expect(many?.ownerCharacterIds).toHaveLength(MAX_SUBPLOT_DEPTH_LINKS);
    const list = sanitizeSubplotDepthLines([
      { id: "a", name: "First" },
      { id: "b", name: "Bee" },
      { id: "a", name: "Second" },
      { junk: true },
      "nope",
    ]);
    expect(list.map((l) => [l.id, l.name]))
      .toEqual([["b", "Bee"], ["a", "Second"]]);
    expect(sanitizeSubplotDepthLines("nope")).toEqual([]);
  });

  it("upserts, removes, finds, and searches without mutating", () => {
    const lines = fixtureLines();
    const added = upsertSubplotDepthLine(lines, {
      id: "new", name: "The lighthouse keeper", kind: "world",
    });
    expect(added.ok).toBe(true);
    expect(added.lines).toHaveLength(lines.length + 1);
    expect(lines).toHaveLength(7);
    const replaced = upsertSubplotDepthLine(added.lines, {
      id: "romance", name: "Renamed",
    });
    expect(replaced.lines[replaced.lines.length - 1]?.name)
      .toBe("Renamed");
    expect(replaced.lines.filter((l) => l.id === "romance"))
      .toHaveLength(1);
    const invalid = upsertSubplotDepthLine(lines, { id: "x" });
    expect(invalid.ok).toBe(false);
    expect(invalid.lines).toEqual(lines);
    expect(removeSubplotDepthLine(lines, "comic")
      .map((l) => l.id)).not.toContain("comic");
    expect(subplotDepthLineById(lines, "debt")?.name)
      .toBe("The brother's debt");
    expect(subplotDepthLineById(lines, "nope")).toBeNull();
    expect(searchSubplotDepthLines(lines, "ferryman")
      .map((l) => l.id)).toEqual(["romance"]);
    expect(searchSubplotDepthLines(lines, "STAYING")
      .map((l) => l.id)).toEqual(["romance"]);
    expect(searchSubplotDepthLines(lines, "  ")).toHaveLength(7);
    expect(subplotDepthNameKey("  The   Bell ")).toBe("the bell");
  });

  it("declared-fields checklist separates declared from missing", () => {
    const romance = fixtureLines()[0] as SubplotDepthLine;
    const fields = subplotDepthDeclaredFields(romance);
    expect(fields.missing).toEqual(["hierarchy"]);
    expect(fields.declared).toEqual(
      SUBPLOT_DEPTH_DECLARED_FIELDS.filter((f) => f !== "hierarchy"));
    const secret = fixtureLines()[3] as SubplotDepthLine;
    expect(subplotDepthDeclaredFields(secret).declared)
      .toContain("hierarchy");
    const bare = line({ id: "bare", name: "Bare" });
    expect(subplotDepthDeclaredFields(bare).declared).toEqual([]);
    expect(subplotDepthDeclaredFields(bare).missing)
      .toEqual([...SUBPLOT_DEPTH_DECLARED_FIELDS]);
  });
});

describe("sections and beats", () => {
  it("sanitizes sections, first duplicate wins", () => {
    expect(sanitizeSubplotDepthSection({
      id: " s1 ", title: " Opening ", chapterId: "ch1",
      kind: "scene", wordCount: 120.9,
    })).toEqual({
      id: "s1", title: "Opening", chapterId: "ch1", kind: "scene",
      wordCount: 120,
    });
    expect(sanitizeSubplotDepthSection({ title: "No id" })).toBeNull();
    expect(sanitizeSubplotDepthSection(null)).toBeNull();
    const result = sanitizeSubplotDepthSections([
      { id: "s1", title: "First" },
      { id: "s2" },
      { id: "s1", title: "Later duplicate" },
      { id: "s1", title: "Third" },
      { title: "junk" },
    ]);
    expect(result.sections.map((s) => [s.id, s.title]))
      .toEqual([["s1", "First"], ["s2", ""]]);
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(1);
    expect(sanitizeSubplotDepthSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
    expect(subplotDepthSectionsFromSections([
      { id: "a", wordCount: -3 }, { id: "b", wordCount: "many" },
    ]).map((s) => s.wordCount)).toEqual([null, null]);
  });

  it("sanitizes beats with defaults and dedupes by key", () => {
    expect(sanitizeSubplotDepthBeat({
      lineId: " romance ", sectionId: "s1", role: "loud",
      contact: "colliding", prominence: 9,
      characterIds: ["mara", "mara"], note: " A  note. ",
    })).toEqual({
      lineId: "romance", sectionId: "s1", role: "unspecified",
      contact: "colliding", prominence: 3, characterIds: ["mara"],
      note: "A note.", evidence: "", updatedAt: 0,
    });
    expect(sanitizeSubplotDepthBeat({ lineId: "x" })).toBeNull();
    expect(sanitizeSubplotDepthBeat(null)).toBeNull();
    const beats = sanitizeSubplotDepthBeats([
      { lineId: "a", sectionId: "s1", role: "launch", note: "first" },
      { lineId: "a", sectionId: "s1", role: "develop" },
      { lineId: "a", sectionId: "s1", role: "launch", note: "later" },
      { junk: 1 },
    ]);
    expect(beats).toHaveLength(2);
    expect(beats.find((b) => b.role === "launch")?.note).toBe("later");
    expect(sanitizeSubplotDepthBeats("nope")).toEqual([]);
    expect(subplotDepthBeatKey("a", "s1", "launch"))
      .not.toBe(subplotDepthBeatKey("a", "s1", "develop"));
  });

  it("upserts, removes, finds, and prunes beats", () => {
    const beats = fixtureBeats();
    const added = upsertSubplotDepthBeat(beats, {
      lineId: "seedling", sectionId: "s5", role: "launch",
    });
    expect(added.ok).toBe(true);
    expect(added.beats).toHaveLength(beats.length + 1);
    expect(beats).toHaveLength(17);
    const invalid = upsertSubplotDepthBeat(beats, { lineId: "x" });
    expect(invalid.ok).toBe(false);
    expect(invalid.beats).toEqual(beats);
    expect(removeSubplotDepthBeat(beats, "romance", "s9", "merge"))
      .toHaveLength(16);
    expect(subplotDepthBeatFor(beats, "romance", "s9", "merge")
      ?.contact).toBe("merging");
    expect(subplotDepthBeatFor(beats, "romance", "s9", "resolve"))
      .toBeNull();
    expect(subplotDepthBeatsForLine(beats, "debt")).toHaveLength(4);
    expect(subplotDepthBeatsForSection(beats, "s3")).toHaveLength(3);
    const pruned = pruneSubplotDepthBeats(
      [...beats,
        beat("ghost", "s1", { role: "launch" }),
        beat("romance", "s99", { role: "develop" })],
      fixtureLines(), sections9());
    expect(pruned.beats).toHaveLength(17);
    expect(pruned.dropped.map((b) => [b.lineId, b.sectionId]))
      .toEqual([["ghost", "s1"], ["romance", "s99"]]);
  });
});

describe("derived state and weaving shape", () => {
  it("derives every state from role presence", () => {
    const derive = deriveSubplotDepthState;
    expect(derive({ hasLaunch: false, hasResolve: false,
      hasMerge: false, beatCount: 0 })).toBe("unplaced");
    expect(derive({ hasLaunch: false, hasResolve: false,
      hasMerge: false, beatCount: 2 })).toBe("touched-unlaunched");
    expect(derive({ hasLaunch: true, hasResolve: false,
      hasMerge: false, beatCount: 1 })).toBe("launched-open");
    expect(derive({ hasLaunch: true, hasResolve: true,
      hasMerge: false, beatCount: 2 })).toBe("resolved");
    expect(derive({ hasLaunch: true, hasResolve: false,
      hasMerge: true, beatCount: 2 })).toBe("merged");
    expect(derive({ hasLaunch: true, hasResolve: true,
      hasMerge: true, beatCount: 3 })).toBe("resolved-and-merged");
    expect(derive({ hasLaunch: false, hasResolve: true,
      hasMerge: false, beatCount: 1 })).toBe("landing-without-launch");
    expect(derive({ hasLaunch: false, hasResolve: false,
      hasMerge: true, beatCount: 1 })).toBe("landing-without-launch");
  });

  it("classifies every weaving shape by documented thresholds", () => {
    const shape = (markedIndices: number[], sectionCount = 10) =>
      classifySubplotDepthShape({ sectionCount, markedIndices });
    expect(shape([])).toBe("unplaced");
    expect(shape([3])).toBe("single-touch");
    expect(shape([3, 3, 99, -1])).toBe("single-touch");
    expect(shape([0, 1, 2, 3, 4, 5])).toBe("continuous");
    expect(shape([0, 3, 6], 9)).toBe("woven");
    expect(shape([0, 9])).toBe("bookended");
    expect(shape([0, 1, 2, 5])).toBe("front-loaded");
    expect(shape([4, 7, 8, 9])).toBe("back-loaded");
    expect(shape([3, 4])).toBe("episodic");
    // Dense beats woven: coverage wins before segment spread.
    expect(shape([0, 1, 3, 4, 6, 7], 9)).toBe("continuous");
    // Sparse frame beats episodic even with a middle visit, when
    // coverage stays under the woven threshold.
    expect(shape([0, 5, 11], 12)).toBe("bookended");
  });
});

describe("hierarchy", () => {
  it("derives parents, children, depth, and dependencies", () => {
    const hierarchy = subplotDepthHierarchy(fixtureLines());
    const byId = new Map(hierarchy.map((h) => [h.lineId, h]));
    expect(byId.get("romance")).toMatchObject({
      parentLineId: null, danglingParentId: null,
      childLineIds: ["secret"], ancestorLineIds: [],
      descendantCount: 1, depth: 0, inCycle: false,
      dependencyLineIds: [], dependentLineIds: [],
    });
    expect(byId.get("secret")).toMatchObject({
      parentLineId: "romance", childLineIds: [],
      ancestorLineIds: ["romance"], descendantCount: 0, depth: 1,
      dependencyLineIds: ["debt"],
      danglingDependencyIds: ["ghost"], selfDependency: false,
    });
    expect(byId.get("debt")?.dependentLineIds).toEqual(["secret"]);
  });

  it("describes cycles, dangling parents, and self-dependency", () => {
    const lines = [
      line({ id: "a", name: "A", parentLineId: "b" }),
      line({ id: "b", name: "B", parentLineId: "a" }),
      line({ id: "c", name: "C", parentLineId: "a" }),
      line({ id: "d", name: "D", parentLineId: "missing" }),
      line({ id: "e", name: "E", dependsOnLineIds: ["e", "a"] }),
      line({ id: "root", name: "Root" }),
      line({ id: "kid", name: "Kid", parentLineId: "root" }),
      line({ id: "grandkid", name: "Grandkid", parentLineId: "kid" }),
    ];
    const byId = new Map(
      subplotDepthHierarchy(lines).map((h) => [h.lineId, h]));
    expect(byId.get("a")?.inCycle).toBe(true);
    expect(byId.get("a")?.depth).toBeNull();
    expect(byId.get("b")?.inCycle).toBe(true);
    // c feeds into the cycle: its own chain loops too.
    expect(byId.get("c")?.inCycle).toBe(true);
    expect(byId.get("c")?.ancestorLineIds).toEqual(["b", "a"]);
    expect(byId.get("d")?.danglingParentId).toBe("missing");
    expect(byId.get("d")?.depth).toBeNull();
    expect(byId.get("e")?.selfDependency).toBe(true);
    expect(byId.get("e")?.dependencyLineIds).toEqual(["a"]);
    expect(byId.get("a")?.dependentLineIds).toEqual(["e"]);
    expect(byId.get("grandkid")).toMatchObject({
      ancestorLineIds: ["root", "kid"], depth: 2,
    });
    expect(byId.get("root")?.descendantCount).toBe(2);
    // Descendants inside a cycle terminate and exclude self.
    expect(byId.get("a")?.descendantCount).toBe(2);
  });
});

describe("per-line tracks", () => {
  const analysis = () =>
    analyzeSubplotDepth(fixtureLines(), fixtureBeats(), sections9());

  it("tracks the merged core line end to end", () => {
    const romance = subplotDepthTrackFor(analysis(), "romance");
    expect(romance).not.toBeNull();
    expect(romance?.state).toBe("merged");
    expect(romance?.shape).toBe("woven");
    expect(romance?.statusMismatch).toBe(false);
    expect(romance?.beatCount).toBe(5);
    expect(romance?.sectionCount).toBe(5);
    expect(romance?.coverage).toBe(0.5556);
    expect(romance?.launchCount).toBe(1);
    expect(romance?.crossMainCount).toBe(1);
    expect(romance?.mergeCount).toBe(1);
    expect(romance?.resolveCount).toBe(0);
    expect(romance?.firstLaunchIndex).toBe(0);
    expect(romance?.firstLaunchPosition).toBe(0);
    expect(romance?.firstLandingIndex).toBe(8);
    expect(romance?.firstLandingPosition).toBe(1);
    expect(romance?.firstLandingRole).toBe("merge");
    expect(romance?.spanSections).toBe(8);
    expect(romance?.spanShare).toBe(1);
    expect(romance?.spanWords).toBe(800);
    expect(romance?.middleBeatCount).toBe(2);
    expect(romance?.beatsAfterLanding).toBe(0);
    expect(romance?.mainContactBeatCount).toBe(3);
    expect(romance?.echoBeatCount).toBe(1);
    expect(romance?.separateBeatCount).toBe(1);
    expect(romance?.integrationShare).toBe(0.6);
    expect(romance?.standaloneShare).toBe(0.2);
    expect(romance?.firstContactIndex).toBe(4);
    expect(romance?.firstCollisionIndex).toBe(6);
    expect(romance?.firstMergeContactIndex).toBe(8);
    expect(romance?.strongestContact).toBe("merging");
    expect(romance?.contactDirection).toBe("rising");
    expect(romance?.meanProminence).toBe(2.6);
    expect(romance?.maxProminence).toBe(3);
    expect(romance?.firstLaunchProminence).toBe(2);
    expect(romance?.landingProminence).toBe(3);
    expect(romance?.prominenceDirection).toBe("rising");
    expect(romance?.longestGap).toBe(1);
    expect(romance?.returns).toEqual([]);
    expect(romance?.runs).toHaveLength(5);
    expect(romance?.sectionsBeforeFirstBeat).toBe(0);
    expect(romance?.sectionsAfterLastBeat).toBe(0);
    expect(romance?.isDormant).toBe(false);
    expect(romance?.ownerPresentBeatCount).toBe(5);
    expect(romance?.ownerPresenceShare).toBe(1);
    expect(romance?.beatCharacterIds).toEqual(["mara", "jon"]);
    expect(romance?.wordShare).toBe(0.5556);
    expect(romance?.shareDeltaPercent).toBe(25.56);
    expect(romance?.segments).toEqual([
      { segment: "opening", beatCount: 2, launchCount: 1,
        crossMainCount: 0, landingCount: 0, contactCount: 0 },
      { segment: "middle", beatCount: 1, launchCount: 0,
        crossMainCount: 1, landingCount: 0, contactCount: 1 },
      { segment: "closing", beatCount: 2, launchCount: 0,
        crossMainCount: 0, landingCount: 1, contactCount: 2 },
    ]);
    expect(romance?.notes.map((n) => n.code))
      .toEqual(["share-delta-large"]);
    expect(romance?.roleMix[0]).toEqual(
      { id: "launch", count: 1, share: 0.2 });
    expect(romance?.contactMix.map((m) => m.id)).toEqual(
      ["separate", "echoing", "touching", "colliding", "merging"]);
  });

  it("tracks open, independent, nested, and dormant lines", () => {
    const result = analysis();
    const debt = subplotDepthTrackFor(result, "debt");
    expect(debt?.state).toBe("launched-open");
    expect(debt?.shape).toBe("woven");
    expect(debt?.integrationShare).toBe(0.25);
    expect(debt?.strongestContact).toBe("touching");
    expect(debt?.contactDirection).toBe("mixed");
    expect(debt?.prominenceDirection).toBe("falling");
    expect(debt?.middleBeatCount).toBe(2);
    expect(debt?.spanSections).toBeNull();
    expect(debt?.wordShare).toBe(0.4444);
    expect(debt?.shareDeltaPercent).toBe(4.44);
    expect(debt?.notes).toEqual([]);

    const comic = subplotDepthTrackFor(result, "comic");
    expect(comic?.state).toBe("resolved");
    expect(comic?.spanSections).toBe(6);
    expect(comic?.spanWords).toBe(600);
    expect(comic?.integrationShare).toBe(0.3333);
    expect(comic?.notes.map((n) => n.code))
      .toEqual(["independent-but-contacting"]);

    const secret = subplotDepthTrackFor(result, "secret");
    expect(secret?.state).toBe("launched-open");
    expect(secret?.shape).toBe("episodic");
    expect(secret?.hierarchy.depth).toBe(1);
    expect(secret?.isDormant).toBe(false);
    expect(secret?.notes.map((n) => n.code))
      .toEqual(["dangling-dependency"]);

    const mystery = subplotDepthTrackFor(result, "mystery");
    expect(mystery?.state).toBe("launched-open");
    expect(mystery?.shape).toBe("front-loaded");
    expect(mystery?.isDormant).toBe(true);
    expect(mystery?.sectionsAfterLastBeat).toBe(6);
    expect(mystery?.integrationShare).toBe(0);
    expect(mystery?.strongestContact).toBe("echoing");
    expect(mystery?.notes.map((n) => n.code)).toEqual([
      "open-core-line", "dormant-core-line",
      "converging-without-contact",
    ]);

    const seedling = subplotDepthTrackFor(result, "seedling");
    expect(seedling?.state).toBe("unplaced");
    expect(seedling?.shape).toBe("unplaced");
    expect(seedling?.beatCount).toBe(0);
    expect(seedling?.meanProminence).toBeNull();
    expect(seedling?.strongestContact).toBeNull();
    expect(seedling?.contactDirection).toBe("none");
    expect(seedling?.wordShare).toBe(0);
    expect(seedling?.shareDeltaPercent).toBeNull();
    expect(seedling?.notes).toEqual([]);
    expect(subplotDepthTrackFor(result, "nope")).toBeNull();
  });

  it("orders beats by section then role, whatever the input order", () => {
    const lines = [line({ id: "a", name: "A", status: "active" })];
    const beats = [
      beat("a", "s2", { role: "resolve" }),
      beat("a", "s1", { role: "develop" }),
      beat("a", "s1", { role: "launch" }),
    ];
    const track = analyzeSubplotDepth(lines, beats, sections9())
      .tracks[0];
    expect(track?.beats.map((b) => [b.sectionId, b.role])).toEqual([
      ["s1", "launch"], ["s1", "develop"], ["s2", "resolve"],
    ]);
  });

  it("reports returns, runs, and gaps; thresholds are options", () => {
    const lines = [line({ id: "a", name: "A", status: "active" })];
    const beats = [
      beat("a", "s1", { role: "launch" }),
      beat("a", "s2", { role: "develop" }),
      beat("a", "s6", { role: "develop" }),
      beat("a", "s7", { role: "turn" }),
    ];
    const track = analyzeSubplotDepth(lines, beats, sections9())
      .tracks[0];
    expect(track?.runs).toEqual([
      { startIndex: 0, endIndex: 1, length: 2 },
      { startIndex: 5, endIndex: 6, length: 2 },
    ]);
    expect(track?.longestGap).toBe(3);
    expect(track?.returns).toEqual([
      { sectionIndex: 5, sectionId: "s6", absentSections: 3 },
    ]);
    const strict = analyzeSubplotDepth(lines, beats, sections9(), {
      returnAbsentSections: 4,
    }).tracks[0];
    expect(strict?.returns).toEqual([]);
    // Dormancy threshold: last beat s7, two sections after it.
    expect(track?.isDormant).toBe(false);
    const eager = analyzeSubplotDepth(lines, beats, sections9(), {
      dormantSections: 2,
    }).tracks[0];
    expect(eager?.isDormant).toBe(true);
    // Paused lines are exempt however long the silence.
    const paused = analyzeSubplotDepth(
      [line({ id: "a", name: "A", status: "paused" })],
      beats, sections9(), { dormantSections: 0 }).tracks[0];
    expect(paused?.isDormant).toBe(false);
  });

  it("word share and span words need every section counted", () => {
    const sections = sections9();
    (sections[4] as SubplotDepthSectionRef).wordCount = null;
    const romance = subplotDepthTrackFor(
      analyzeSubplotDepth(fixtureLines(), fixtureBeats(), sections),
      "romance");
    expect(romance?.wordShare).toBeNull();
    expect(romance?.spanWords).toBeNull();
    expect(romance?.shareDeltaPercent).toBeNull();
    expect(romance?.spanSections).toBe(8);
    expect(romance?.notes.map((n) => n.code)).toEqual([]);
  });
});

describe("portfolio analysis", () => {
  const analysis = () =>
    analyzeSubplotDepth(fixtureLines(), fixtureBeats(), sections9());

  it("summarizes counts, mixes, spans, and line lists", () => {
    const result = analysis();
    expect(result.lineCount).toBe(7);
    expect(result.activeLineCount).toBe(6);
    expect(result.archivedLineCount).toBe(1);
    expect(result.sectionCount).toBe(9);
    expect(result.beatCount).toBe(17);
    expect(result.danglingBeatCount).toBe(0);
    expect(result.taggedSectionCount).toBe(9);
    expect(result.coverage).toBe(1);
    expect(result.openLineIds).toEqual(["debt", "secret", "mystery"]);
    expect(result.openCoreLineIds).toEqual(["mystery"]);
    expect(result.dormantLineIds).toEqual(["mystery"]);
    expect(result.pausedLineIds).toEqual([]);
    expect(result.landedLineIds).toEqual(["romance", "comic"]);
    expect(result.mergedLineIds).toEqual(["romance"]);
    expect(result.unplacedLineIds).toEqual(["seedling"]);
    expect(result.independentContactingLineIds).toEqual(["comic"]);
    expect(result.convergingWithoutContactLineIds).toEqual(["mystery"]);
    expect(result.launchClusterSectionIds).toEqual(["s1", "s2"]);
    expect(result.landingClusterSectionIds).toEqual(["s9"]);
    expect(result.spanStats).toEqual({
      landedCount: 2, spans: [6, 8], minSpan: 6, medianSpan: 7,
      maxSpan: 8, meanSpan: 7, meanSpanShare: 0.875,
    });
    expect(result.kindMix[0]).toEqual(
      { id: "romance", count: 1, share: 0.1429 });
    expect(result.relationMix.find((m) => m.id === "independent"))
      .toEqual({ id: "independent", count: 2, share: 0.2857 });
    expect(result.stateMix.find((m) => m.id === "launched-open"))
      .toEqual({ id: "launched-open", count: 4, share: 0.5714 });
    expect(result.shapeMix.find((m) => m.id === "woven"))
      .toEqual({ id: "woven", count: 3, share: 0.4286 });
    expect(result.contactMix.find((m) => m.id === "separate"))
      .toEqual({ id: "separate", count: 8, share: 0.4706 });
    expect(result.segmentTotals).toEqual([
      { segment: "opening", beatCount: 7, launchCount: 5,
        crossMainCount: 0, landingCount: 0, contactCount: 0 },
      { segment: "middle", beatCount: 5, launchCount: 1,
        crossMainCount: 2, landingCount: 0, contactCount: 3 },
      { segment: "closing", beatCount: 5, launchCount: 0,
        crossMainCount: 0, landingCount: 2, contactCount: 2 },
    ]);
  });

  it("profiles sections and the weaving between lines", () => {
    const result = analysis();
    const s3 = result.sectionProfiles[2];
    expect(s3?.sectionId).toBe("s3");
    expect(s3?.lineIds).toEqual(["comic", "mystery", "romance"]);
    expect(s3?.launchLineIds).toEqual(["comic"]);
    expect(s3?.contactLineIds).toEqual([]);
    expect(s3?.meanProminence).toBe(1.67);
    const s6 = result.sectionProfiles[5];
    expect(s6?.lineIds).toEqual(["comic", "debt"]);
    expect(s6?.crossMainLineIds).toEqual(["debt"]);
    expect(s6?.contactLineIds).toEqual(["comic", "debt"]);
    expect(result.weaving).toEqual({
      soloSectionIds: ["s5", "s8"],
      sharedSectionIds: ["s1", "s2", "s3", "s4", "s6", "s7", "s9"],
      crossoverSectionIds: ["s6", "s7", "s9"],
      unmarkedSectionIds: [],
      maxLinesInSection: 3,
      meanLinesPerTaggedSection: 1.89,
    });
    expect(result.hierarchy).toEqual({
      rootLineIds: ["romance", "debt", "comic", "mystery",
        "seedling", "old"],
      leafLineIds: ["debt", "comic", "secret", "mystery",
        "seedling", "old"],
      maxDepth: 1,
      cycleLineIds: [],
      danglingParentLineIds: [],
      dependencyEdgeCount: 1,
      linesWithDependencies: 1,
    });
  });

  it("computes co-occurrence with characters and contact overlap", () => {
    const result = analysis();
    const pair = (a: string, b: string) => result.cooccurrence.find(
      (c) => c.lineAId === a && c.lineBId === b);
    expect(result.cooccurrence[0]).toMatchObject({
      lineAId: "romance", lineBId: "comic", sharedCount: 2,
    });
    expect(pair("romance", "comic")).toEqual({
      lineAId: "romance", lineBId: "comic",
      sharedSectionIds: ["s3", "s9"], sharedCount: 2,
      jaccard: 0.3333, relation: "overlap",
      sharedCharacterIds: [],
      bothContactSharedSectionIds: [],
      launchLandingSharedSectionIds: [],
    });
    expect(pair("debt", "comic")).toMatchObject({
      sharedSectionIds: ["s6"], jaccard: 0.1667,
      bothContactSharedSectionIds: ["s6"],
    });
    expect(pair("romance", "secret")).toMatchObject({
      sharedSectionIds: ["s7"], sharedCharacterIds: ["jon"],
    });
    expect(pair("romance", "mystery")).toMatchObject({
      sharedSectionIds: ["s3"], sharedCharacterIds: ["mara"],
    });
    expect(pair("romance", "old")).toMatchObject({
      sharedSectionIds: ["s1"], jaccard: 0.2, relation: "superset",
    });
    // Romance and debt alternate sections and never share one.
    expect(pair("romance", "debt")).toBeUndefined();
  });

  it("measures concentration over beat shares", () => {
    const result = analysis();
    expect(result.concentration).toEqual({
      entropy: 1.6767, effectiveLineCount: 5.35,
      topLineId: "romance", topShare: 0.2941, markedLineCount: 6,
    });
    expect(subplotDepthConcentration([])).toEqual({
      entropy: 0, effectiveLineCount: 0, topLineId: null,
      topShare: 0, markedLineCount: 0,
    });
  });

  it("counts dangling and duplicate beats honestly", () => {
    const result = analyzeSubplotDepth(
      fixtureLines(),
      [...fixtureBeats(),
        beat("ghost", "s1", { role: "launch" }),
        beat("romance", "s99", { role: "develop" }),
        beat("romance", "s1", { role: "launch", note: "duplicate" })],
      sections9());
    expect(result.beatCount).toBe(17);
    expect(result.danglingBeatCount).toBe(2);
    expect(result.notes.filter((n) => n.code === "dangling-beat"))
      .toHaveLength(2);
    expect(result.notes.find((n) => n.code === "dangling-beat")
      ?.severity).toBe("warn");
  });

  it("handles the empty portfolio", () => {
    const result = analyzeSubplotDepth([], [], []);
    expect(result.lineCount).toBe(0);
    expect(result.coverage).toBe(0);
    expect(result.tracks).toEqual([]);
    expect(result.spanStats.medianSpan).toBeNull();
    expect(result.weaving.maxLinesInSection).toBe(0);
    expect(result.weaving.meanLinesPerTaggedSection).toBeNull();
    expect(result.hierarchy.maxDepth).toBeNull();
    expect(result.notes).toEqual([]);
  });

  it("notes duplicate names, clustered landings, and no sharing", () => {
    const lines = [
      line({ id: "a", name: "The bell", status: "resolved" }),
      line({ id: "b", name: "the  bell", status: "resolved" }),
      line({ id: "c", name: "Other", status: "resolved" }),
    ];
    const beats = [
      beat("a", "s1", { role: "launch" }),
      beat("a", "s7", { role: "resolve" }),
      beat("b", "s2", { role: "launch" }),
      beat("b", "s8", { role: "resolve" }),
      beat("c", "s3", { role: "launch" }),
      beat("c", "s9", { role: "merge" }),
    ];
    const codes = analyzeSubplotDepth(lines, beats, sections9())
      .notes.map((n) => n.code);
    expect(codes).toContain("duplicate-name");
    expect(codes).toContain("landings-cluster-closing");
    expect(codes).toContain("launches-cluster-opening");
    expect(codes).toContain("no-shared-sections");
  });

  it("notes a crowded section", () => {
    const lines = ["a", "b", "c", "d"].map((id) =>
      line({ id, name: id.toUpperCase(), status: "active" }));
    const beats = lines.map((l) =>
      beat(l.id, "s5", { role: "launch" }));
    const result = analyzeSubplotDepth(lines, beats, sections9());
    expect(result.weaving.maxLinesInSection).toBe(4);
    expect(result.notes.map((n) => n.code))
      .toContain("crowded-section");
  });
});

describe("track note edge cases", () => {
  const codesFor = (
    def: SubplotDepthLine, beats: SubplotDepthBeat[],
  ): string[] => analyzeSubplotDepth([def], beats, sections9())
    .tracks[0]?.notes.map((n) => n.code) ?? [];

  it("describes mismatches, relaunches, and multiple landings", () => {
    const merged = line({
      id: "a", name: "A", status: "merged", importance: "core",
      relation: "converging",
    });
    expect(codesFor(merged, [
      beat("a", "s1", { role: "launch" }),
      beat("a", "s5", { role: "resolve" }),
    ])).toEqual(expect.arrayContaining([
      "merged-without-merge-beat", "status-mismatch",
      "core-without-main-link", "converging-without-contact",
    ]));
    const resolved = line({ id: "a", name: "A", status: "resolved" });
    expect(codesFor(resolved, [
      beat("a", "s1", { role: "launch" }),
      beat("a", "s3", { role: "merge" }),
      beat("a", "s5", { role: "launch" }),
      beat("a", "s7", { role: "resolve" }),
    ])).toEqual(expect.arrayContaining([
      "relaunched-after-landing", "multiple-landings",
    ]));
    expect(codesFor(resolved, [
      beat("a", "s1", { role: "launch" }),
      beat("a", "s3", { role: "develop" }),
    ])).toContain("resolved-without-resolve-beat");
  });

  it("describes inverted, unlaunched, and unplaced lines", () => {
    const active = line({ id: "a", name: "A", status: "active" });
    expect(codesFor(active, [
      beat("a", "s2", { role: "resolve" }),
      beat("a", "s6", { role: "launch" }),
    ])).toContain("inverted-span");
    expect(codesFor(active, [
      beat("a", "s6", { role: "merge" }),
    ])).toEqual(expect.arrayContaining([
      "landing-without-launch", "status-mismatch",
    ]));
    expect(codesFor(active, [])).toContain("unplaced-line");
    const planned = line({ id: "a", name: "A", status: "planned" });
    expect(codesFor(planned, [])).toEqual([]);
  });

  it("describes hierarchy and ownership problems in place", () => {
    const nested = line({
      id: "a", name: "A", relation: "nested", status: "active",
      ownerCharacterIds: ["mara"],
    });
    expect(codesFor(nested, [
      beat("a", "s1", { role: "launch", characterIds: ["cook"] }),
    ])).toEqual(expect.arrayContaining([
      "nested-without-parent", "owner-never-tagged",
    ]));
    const cyclic = [
      line({ id: "a", name: "A", parentLineId: "b" }),
      line({ id: "b", name: "B", parentLineId: "a" }),
    ];
    const result = analyzeSubplotDepth(cyclic, [], sections9());
    expect(result.hierarchy.cycleLineIds).toEqual(["a", "b"]);
    expect(result.tracks[0]?.notes.map((n) => n.code))
      .toContain("parent-cycle");
    const dangling = line({
      id: "a", name: "A", parentLineId: "missing",
      dependsOnLineIds: ["a"],
    });
    expect(codesFor(dangling, [])).toEqual(expect.arrayContaining([
      "dangling-parent", "self-dependency",
    ]));
  });

  it("flags a late core launch; paused never mismatches", () => {
    const core = line({
      id: "a", name: "A", status: "active", importance: "core",
      relation: "parallel", mainPlotLink: "It rhymes.",
    });
    expect(codesFor(core, [
      beat("a", "s8", { role: "launch" }),
    ])).toEqual(expect.arrayContaining([
      "open-core-line", "late-core-launch",
    ]));
    const paused = analyzeSubplotDepth(
      [line({ id: "a", name: "A", status: "paused" })],
      [beat("a", "s1", { role: "launch" }),
        beat("a", "s3", { role: "resolve" })],
      sections9());
    expect(paused.tracks[0]?.statusMismatch).toBe(false);
    expect(paused.pausedLineIds).toEqual(["a"]);
    expect(paused.openLineIds).toEqual([]);
  });
});

describe("group profiles, report, and comparison", () => {
  it("groups by kind, relation, chapter, and owner", () => {
    const lines = fixtureLines();
    const beats = fixtureBeats();
    const sections = sections9();
    const byKind = subplotDepthGroupProfiles(
      lines, beats, sections, "kind");
    expect(byKind[0]).toMatchObject({
      key: "romance", lineCount: 1, beatCount: 5,
      launchCount: 1, crossMainCount: 1, landingCount: 1,
      openCount: 0, landedCount: 1, meanSpan: 8,
      integrationShare: 0.6,
    });
    const byRelation = subplotDepthGroupProfiles(
      lines, beats, sections, "relation");
    expect(byRelation.find((g) => g.key === "independent"))
      .toMatchObject({ lineCount: 2, beatCount: 4, landedCount: 1 });
    const byChapter = subplotDepthGroupProfiles(
      lines, beats, sections, "chapter");
    expect(byChapter.find((g) => g.key === "ch1")).toMatchObject({
      sectionCount: 3, beatCount: 7, launchCount: 5,
      integrationShare: 0,
    });
    expect(byChapter.find((g) => g.key === "ch3")).toMatchObject({
      beatCount: 5, landingCount: 2, integrationShare: 0.4,
    });
    const byOwner = subplotDepthGroupProfiles(
      lines, beats, sections, "ownerCharacter");
    // Mara owns romance and mystery; both lines' beats count.
    expect(byOwner.find((g) => g.key === "mara")).toMatchObject({
      lineCount: 2, beatCount: 7,
    });
    expect(byOwner.find((g) => g.key === "(none)")).toMatchObject({
      lineCount: 2, beatCount: 1,
    });
    const bySectionKind = subplotDepthGroupProfiles(
      lines, beats, sections, "sectionKind");
    expect(bySectionKind.find((g) => g.key === "verse"))
      .toMatchObject({ sectionCount: 1, beatCount: 2 });
  });

  it("builds a headline report", () => {
    const report = buildSubplotDepthReport({
      lines: fixtureLines(), beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline).toEqual({
      lineCount: 7, activeLineCount: 6, sectionCount: 9,
      beatCount: 17, taggedSectionCount: 9, coverage: 1,
      openCount: 3, openCoreCount: 1, dormantCount: 1,
      landedCount: 2, mergedCount: 1, crossoverSectionCount: 3,
      maxLinesInSection: 3, medianSpan: 7, topLineId: "romance",
      topShare: 0.2941, effectiveLineCount: 5.35,
    });
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byRelation.length).toBeGreaterThan(0);
    expect(report.byImportance.find((g) => g.key === "core"))
      .toMatchObject({ lineCount: 2, beatCount: 7 });
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("compares two snapshots", () => {
    const before = analyzeSubplotDepth(
      fixtureLines(), fixtureBeats(), sections9());
    const afterLines = [
      ...fixtureLines().filter((l) => l.id !== "old"),
      line({ id: "new", name: "New line", status: "planned" }),
    ];
    const afterBeats = [
      ...fixtureBeats().filter((b) => b.lineId !== "old"),
      beat("mystery", "s9", {
        role: "resolve", contact: "colliding", prominence: 3,
        characterIds: ["mara"],
      }),
      beat("debt", "s9", { role: "resolve", contact: "touching" }),
    ];
    const after = analyzeSubplotDepth(
      afterLines, afterBeats, sections9());
    const comparison = compareSubplotDepthAnalyses(before, after);
    expect(comparison.addedLineIds).toEqual(["new"]);
    expect(comparison.removedLineIds).toEqual(["old"]);
    expect(comparison.beatCountBefore).toBe(17);
    expect(comparison.beatCountAfter).toBe(18);
    expect(comparison.openCountBefore).toBe(3);
    expect(comparison.openCountAfter).toBe(1);
    expect(comparison.crossoverCountBefore).toBe(3);
    const mystery = comparison.deltas.find((d) => d.lineId === "mystery");
    expect(mystery).toMatchObject({
      beatCountBefore: 2, beatCountAfter: 3, beatCountDelta: 1,
      stateBefore: "launched-open", stateAfter: "resolved",
      stateChanged: true, spanBefore: null, spanAfter: 7,
      integrationShareBefore: 0, integrationShareAfter: 0.3333,
    });
    // Largest absolute change first; ties by line id.
    expect(comparison.deltas[0]?.beatCountDelta).toBe(1);
    expect(comparison.deltas.map((d) => d.lineId))
      .not.toContain("new");
  });
});
