// Wave15 lane5 — worldbuilding consistency (descriptive). Pure model
// only: writer-declared canon entries, writer-tagged assertions,
// structured-claim conflicts/duplicates with scope + validity
// overlap, exceptions, supersession, presence tracks, and a term
// surface scan that is never treated as an assertion.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_WORLD_RETURN_ABSENT_SECTIONS, MAX_WORLD_ENTRIES,
  WORLD_DOMAINS, WORLD_DOMAIN_DEFS, WORLD_ENTRY_KINDS,
  WORLD_ENTRY_KIND_DEFS, WORLD_EVIDENCE_DEFS, WORLD_EVIDENCE_MODES,
  WORLD_PRESENCE_SHAPES, WORLD_PROMINENCE_DEFS, WORLD_RELATIONS,
  WORLD_RELATION_DEFS, WORLD_SEGMENTS, WORLD_STATUSES,
  WORLD_STATUS_DEFS, WORLD_VISIBILITIES, WORLD_VISIBILITY_DEFS,
  analyzeWorld, buildWorldDepthReport, clampWorldProminence,
  classifyWorldPresenceShape, compareWorldAnalyses,
  effectiveWorldTerms, findWorldClaimConflicts,
  findWorldClaimDuplicates, hasWorldPartialClaim,
  hasWorldStructuredClaim, normalizeWorldClaimPart,
  normalizeWorldScope, pruneWorldAssertions, removeWorldAssertion,
  removeWorldEntry, sanitizeWorldAssertion, sanitizeWorldAssertions,
  sanitizeWorldEntries, sanitizeWorldEntry, sanitizeWorldSection,
  sanitizeWorldSections, scanWorldTerms, searchWorldEntries,
  upsertWorldAssertion, upsertWorldEntry, worldAssertionsForEntry,
  worldAssertionsForSection, worldClaimKey, worldDomainById,
  worldEntriesAtStoryTime, worldEntryById, worldEntryCoversStoryTime,
  worldEntryKindById, worldEvidenceById, worldExceptionPairs,
  worldGroupProfiles, worldLedgerByDomain, worldNameKey,
  worldPresenceShapeById, worldRelationById, worldScopeContains,
  worldScopeDepth, worldScopesOverlap, worldSegmentOf, worldStatusById,
  worldSupersedesTransitively, worldSupersessionChain, worldTermCoverage,
  worldTermHitsInSection, worldTrackFor, worldValidityOverlaps,
  worldValidityWindowValid, worldValueKey, worldVisibilityById,
  type WorldAssertion, type WorldEntry, type WorldSectionRef,
} from "../src/story/worldDepth";

const entry = (
  partial: Partial<WorldEntry> & { id: string; name: string },
): WorldEntry => sanitizeWorldEntry(partial) as WorldEntry;

const sections9 = (): WorldSectionRef[] => {
  const times = [10, 11, 12, 20, 21, 22, 30, 31, 32];
  return Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
    storyTime: times[i],
  }));
};

const assertion = (
  id: string, entryId: string, sectionId: string,
  partial: Partial<WorldAssertion> = {},
): WorldAssertion =>
  sanitizeWorldAssertion({ id, entryId, sectionId, ...partial }) as WorldAssertion;

// Iron rule + declared ford exception; two settled capitals in
// conflict over a superseded older one; disputed moon count; a
// duplicated ferry toll; a hidden god never asserted.
const fixtureEntries = (): WorldEntry[] => [
  entry({
    id: "iron", name: "Iron and running water",
    statement: "Iron cannot cross running water.",
    kind: "rule", domain: "magic", status: "settled",
    visibility: "restricted",
    subject: "iron", predicate: "crosses running water", value: "never",
    cost: "the bearer sickens", terms: ["running water", "iron"],
    linkedEntityIds: ["ent-iron"],
  }),
  entry({
    id: "iron-ford", name: "The ford exception",
    statement: "At a named ford, iron may cross if it is named aloud.",
    kind: "rule", domain: "magic", status: "settled",
    subject: "iron", predicate: "crosses running water", value: "at a ford",
    scope: "kingdom/ford", exceptionOfId: "iron",
  }),
  entry({
    id: "capital-vess", name: "Capital is Vess",
    statement: "Vess is the capital of the kingdom.",
    kind: "fact", domain: "geography", status: "settled",
    visibility: "open",
    subject: "The capital", predicate: "is", value: "Vess.",
    scope: "kingdom", supersedesId: "capital-old", terms: ["Vess"],
  }),
  entry({
    id: "capital-port", name: "Capital is Port Senn",
    statement: "Port Senn is the capital of the kingdom.",
    kind: "fact", domain: "geography", status: "settled",
    subject: "capital", predicate: "is", value: "Port Senn",
    scope: "kingdom",
  }),
  entry({
    id: "capital-old", name: "Capital was Old Vess",
    statement: "Old Vess was the capital before the fire.",
    kind: "fact", domain: "geography", status: "superseded",
    subject: "capital", predicate: "is", value: "Old Vess",
    scope: "kingdom",
  }),
  entry({
    id: "ferry", name: "The dead are ferried",
    statement: "The dead are ferried across, never buried.",
    kind: "practice", domain: "culture", status: "settled",
    validFrom: 0, validTo: 15, terms: ["ferry", "ferry toll"],
  }),
  entry({
    id: "moons", name: "Three moons",
    statement: "Three moons cross the sky.",
    kind: "fact", domain: "ecology", status: "tentative",
    subject: "moons", predicate: "number", value: "three",
  }),
  entry({
    id: "moons-alt", name: "Moon count disputed",
    statement: "The temple counts the moons differently.",
    kind: "fact", domain: "ecology", status: "disputed",
    subject: "moons", predicate: "number", value: "3",
  }),
  entry({
    id: "toll", name: "Ferry toll",
    statement: "The ferry toll is a thousand pennies.",
    kind: "fact", domain: "economy", status: "settled",
    subject: "ferry toll", predicate: "is", value: "1,000 pennies",
  }),
  entry({
    id: "toll-dup", name: "Toll amount",
    statement: "The toll, recorded again in the harbour ledger.",
    kind: "fact", domain: "economy", status: "settled",
    subject: "ferry toll", predicate: "is", value: "1000 pennies",
    scope: "kingdom",
  }),
  entry({
    id: "hidden-god", name: "The ninth god",
    kind: "fact", domain: "religion", status: "settled",
    visibility: "hidden",
  }),
];

const fixtureAssertions = (): WorldAssertion[] => [
  assertion("a1", "iron", "s1", { relation: "establishes", evidence: "shown", prominence: 3 }),
  assertion("a2", "iron", "s2", { relation: "applies", evidence: "shown" }),
  assertion("a3", "iron", "s5", { relation: "applies" }),
  assertion("a4", "iron", "s5", { relation: "breaks", evidence: "shown", prominence: 3 }),
  assertion("a5", "iron", "s8", { relation: "bends", evidence: "rumored", prominence: 1 }),
  assertion("a6", "ferry", "s2", { relation: "applies", evidence: "shown" }),
  assertion("a7", "ferry", "s5", { relation: "breaks", evidence: "shown" }),
  assertion("a8", "ferry", "s9", { relation: "reveals", evidence: "told", storyTime: 12 }),
  assertion("a9", "capital-vess", "s1", { relation: "establishes", evidence: "told" }),
  assertion("a10", "capital-vess", "s4", { relation: "reinforces", evidence: "documented" }),
  assertion("a11", "capital-vess", "s7", { relation: "reinforces" }),
  assertion("a12", "moons", "s3", { relation: "questions", evidence: "rumored" }),
  assertion("a13", "moons", "s6", { relation: "questions", evidence: "rumored" }),
  assertion("a14", "toll", "s2", { relation: "applies", evidence: "documented" }),
];

describe("vocabulary catalogs", () => {
  it("defs cover every catalog exactly, with names and descriptions", () => {
    expect(WORLD_DOMAIN_DEFS.map((d) => d.id)).toEqual([...WORLD_DOMAINS]);
    expect(WORLD_ENTRY_KIND_DEFS.map((d) => d.id)).toEqual([...WORLD_ENTRY_KINDS]);
    expect(WORLD_STATUS_DEFS.map((d) => d.id)).toEqual([...WORLD_STATUSES]);
    expect(WORLD_VISIBILITY_DEFS.map((d) => d.id)).toEqual([...WORLD_VISIBILITIES]);
    expect(WORLD_RELATION_DEFS.map((d) => d.id)).toEqual([...WORLD_RELATIONS]);
    expect(WORLD_EVIDENCE_DEFS.map((d) => d.id)).toEqual([...WORLD_EVIDENCE_MODES]);
    expect(WORLD_PROMINENCE_DEFS.map((d) => d.value)).toEqual([1, 2, 3]);
    expect(WORLD_PRESENCE_SHAPES.map((d) => d.id)).toEqual([
      "absent", "single", "bookended", "sustained", "early", "late",
      "clustered", "intermittent",
    ]);
    for (const def of [...WORLD_DOMAIN_DEFS, ...WORLD_ENTRY_KIND_DEFS,
      ...WORLD_STATUS_DEFS, ...WORLD_VISIBILITY_DEFS,
      ...WORLD_RELATION_DEFS, ...WORLD_EVIDENCE_DEFS,
      ...WORLD_PRESENCE_SHAPES]) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
    expect(worldDomainById("magic")?.name).toBe("Magic");
    expect(worldDomainById("nope")).toBeNull();
    expect(worldEntryKindById("rule")?.name).toBe("Rule");
    expect(worldStatusById("disputed")?.name).toBe("Disputed in-world");
    expect(worldVisibilityById("hidden")?.name).toBe("Hidden");
    expect(worldRelationById("bends")?.name).toBe("Bends");
    expect(worldEvidenceById("rumored")?.name).toBe("Rumored");
    expect(worldPresenceShapeById("bookended")?.name).toBe("Bookended");
    expect(WORLD_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_WORLD_RETURN_ABSENT_SECTIONS).toBe(2);
  });

  it("clamps prominence onto 1–3 and rejects non-numbers", () => {
    expect(clampWorldProminence(0)).toBe(1);
    expect(clampWorldProminence(9)).toBe(3);
    expect(clampWorldProminence(2.4)).toBe(2);
    expect(clampWorldProminence(2.5)).toBe(3);
    expect(clampWorldProminence(Number.NaN)).toBeNull();
    expect(clampWorldProminence("2")).toBeNull();
  });
});

describe("entry sanitizing and editing", () => {
  it("applies defaults, dedupes terms/links, normalizes scope", () => {
    const e = sanitizeWorldEntry({
      id: " iron ", name: "  Iron   rule ",
      statement: " Iron  cannot cross. ",
      kind: "law", domain: "magic", status: "canonical",
      visibility: "secret", scope: " Kingdom / Capital /",
      validFrom: 12.5, validTo: "later",
      terms: ["Iron", "iron", " running water ", "", 7],
      linkedEntityIds: ["a", "a", " b "],
      createdAt: 12.9, updatedAt: -5,
    });
    expect(e).toMatchObject({
      id: "iron", name: "Iron rule", statement: "Iron cannot cross.",
      kind: "unspecified", domain: "magic",
      // Unknown status is tentative, never settled.
      status: "tentative", visibility: "unspecified",
      scope: "kingdom/capital", validFrom: 12.5, validTo: null,
      terms: ["Iron", "running water"], linkedEntityIds: ["a", "b"],
      createdAt: 12, updatedAt: 0,
    });
    expect(sanitizeWorldEntry({ name: "X" })).toBeNull();
    expect(sanitizeWorldEntry({ id: "x" })).toBeNull();
    expect(sanitizeWorldEntry(null)).toBeNull();
    expect(sanitizeWorldEntry([])).toBeNull();
  });

  it("keeps an inverted validity window as written", () => {
    const e = entry({ id: "x", name: "X", validFrom: 20, validTo: 10 });
    expect(e.validFrom).toBe(20);
    expect(e.validTo).toBe(10);
    expect(worldValidityWindowValid(e)).toBe(false);
  });

  it("list sanitize keeps the later duplicate; upsert/remove are pure", () => {
    const list = sanitizeWorldEntries([
      { id: "a", name: "First" }, { id: "b", name: "Bee" },
      { id: "a", name: "Second" }, { name: "no id" }, "junk",
    ]);
    expect(list.map((e) => [e.id, e.name])).toEqual([
      ["a", "Second"], ["b", "Bee"],
    ]);
    expect(sanitizeWorldEntries("nope")).toEqual([]);

    const upserted = upsertWorldEntry(list, { id: "a", name: "Third" });
    expect(upserted.ok).toBe(true);
    expect(upserted.entries.map((e) => e.name)).toEqual(["Bee", "Third"]);
    expect(list.map((e) => e.name)).toEqual(["Second", "Bee"]);
    expect(upsertWorldEntry(list, { name: "no id" })).toEqual({
      ok: false, entries: list,
    });
    const full = Array.from({ length: MAX_WORLD_ENTRIES }, (_, i) =>
      entry({ id: `e${i}`, name: `E${i}` }));
    expect(upsertWorldEntry(full, { id: "new", name: "New" }).ok).toBe(false);
    expect(upsertWorldEntry(full, { id: "e0", name: "Again" }).ok).toBe(true);
    expect(removeWorldEntry(list, "a").map((e) => e.id)).toEqual(["b"]);
    expect(worldEntryById(list, "b")?.name).toBe("Bee");
    expect(worldEntryById(list, "zz")).toBeNull();
    expect(worldNameKey("  Vess ")).toBe("vess");
  });

  it("effective terms always include the name, deduped", () => {
    const iron = fixtureEntries()[0];
    expect(effectiveWorldTerms(iron)).toEqual([
      "Iron and running water", "running water", "iron",
    ]);
  });
});

describe("sections and assertions", () => {
  it("sanitizes sections, keeps first duplicate, counts drops", () => {
    expect(sanitizeWorldSection({ id: " s1 ", title: " One ", storyTime: -44 }))
      .toMatchObject({ id: "s1", title: "One", storyTime: -44, wordCount: null });
    expect(sanitizeWorldSection({ title: "no id" })).toBeNull();
    const result = sanitizeWorldSections([
      { id: "s1", title: "First" }, { id: "s2" },
      { id: "s1", title: "Second" }, { title: "dropped" },
    ]);
    expect(result.sections.map((s) => s.title)).toEqual(["First", ""]);
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(1);
    expect(sanitizeWorldSections(null)).toEqual({
      sections: [], duplicateIds: [], dropped: 0,
    });
  });

  it("assertion defaults keep partial tags; several per section survive", () => {
    const a = sanitizeWorldAssertion({
      id: "a1", entryId: "iron", sectionId: "s1",
      relation: "violates", evidence: "seen", prominence: "high",
    });
    expect(a).toMatchObject({
      relation: "unspecified", evidence: "unspecified", prominence: 2,
      storyTime: null, note: "", pinnedEvidence: "",
    });
    expect(sanitizeWorldAssertion({ entryId: "i", sectionId: "s" })).toBeNull();
    const list = sanitizeWorldAssertions([
      { id: "a1", entryId: "iron", sectionId: "s5", relation: "applies" },
      { id: "a2", entryId: "iron", sectionId: "s5", relation: "breaks" },
      { id: "a1", entryId: "iron", sectionId: "s5", relation: "tests" },
    ]);
    // Same entry+section twice is kept; duplicate id keeps the later.
    expect(list.map((x) => [x.id, x.relation])).toEqual([
      ["a1", "tests"], ["a2", "breaks"],
    ]);
    const upserted = upsertWorldAssertion(list, {
      id: "a3", entryId: "ferry", sectionId: "s5", relation: "applies",
    });
    expect(upserted.ok).toBe(true);
    expect(upserted.assertions).toHaveLength(3);
    expect(upsertWorldAssertion(list, { id: "x" }).ok).toBe(false);
    expect(removeWorldAssertion(list, "a1").map((x) => x.id)).toEqual(["a2"]);
    expect(worldAssertionsForEntry(upserted.assertions, "iron"))
      .toHaveLength(2);
    expect(worldAssertionsForSection(upserted.assertions, "s5"))
      .toHaveLength(3);
  });

  it("prunes orphan assertions with split counts", () => {
    const pruned = pruneWorldAssertions([
      assertion("a1", "iron", "s1"),
      assertion("a2", "ghost", "s1"),
      assertion("a3", "iron", "gone"),
      assertion("a4", "ghost", "gone"),
    ], ["iron"], ["s1"]);
    expect(pruned.assertions.map((a) => a.id)).toEqual(["a1"]);
    expect(pruned.pruned).toBe(3);
    expect(pruned.orphanEntryCount).toBe(2);
    expect(pruned.orphanSectionCount).toBe(1);
  });
});

describe("scope, claim, and validity primitives", () => {
  it("normalizes scopes and reads containment, not siblings", () => {
    expect(normalizeWorldScope("")).toBe("");
    expect(normalizeWorldScope("global")).toBe("");
    expect(normalizeWorldScope(" Everywhere ")).toBe("");
    expect(normalizeWorldScope("/Kingdom//Capital/")).toBe("kingdom/capital");
    expect(normalizeWorldScope(7)).toBe("");
    expect(worldScopeContains("", "kingdom/capital")).toBe(true);
    expect(worldScopeContains("kingdom", "kingdom/capital")).toBe(true);
    expect(worldScopeContains("kingdom", "kingdom")).toBe(true);
    expect(worldScopeContains("kingdom/capital", "kingdom")).toBe(false);
    expect(worldScopesOverlap("kingdom/capital", "kingdom/port")).toBe(false);
    expect(worldScopesOverlap("kingdom", "kingdom/port")).toBe(true);
    expect(worldScopesOverlap("", "anywhere")).toBe(true);
    expect(worldScopeDepth("")).toBe(0);
    expect(worldScopeDepth("kingdom/capital")).toBe(2);
  });

  it("normalizes claim parts shallowly and values numerically", () => {
    expect(normalizeWorldClaimPart("  The   Capital. ")).toBe("capital");
    expect(normalizeWorldClaimPart("A ferry")).toBe("ferry");
    expect(worldValueKey("1,000 pennies")).toBe("1000 pennies");
    expect(worldValueKey("3.0")).toBe("3");
    expect(worldValueKey("three")).toBe("three");
    expect(worldValueKey("three")).not.toBe(worldValueKey("3"));
    expect(worldClaimKey({ subject: "The capital", predicate: "is" }))
      .toBe(worldClaimKey({ subject: "capital", predicate: "Is" }));
    expect(worldClaimKey({ subject: "capital", predicate: "" })).toBeNull();
    const full = entry({
      id: "x", name: "X", subject: "a", predicate: "is", value: "b",
    });
    const partial = entry({ id: "y", name: "Y", subject: "a", value: "b" });
    const bare = entry({ id: "z", name: "Z" });
    expect(hasWorldStructuredClaim(full)).toBe(true);
    expect(hasWorldPartialClaim(full)).toBe(false);
    expect(hasWorldStructuredClaim(partial)).toBe(false);
    expect(hasWorldPartialClaim(partial)).toBe(true);
    expect(hasWorldPartialClaim(bare)).toBe(false);
  });

  it("validity windows are inclusive, unbounded, inversion-safe", () => {
    const ferry = fixtureEntries()[5];
    expect(worldEntryCoversStoryTime(ferry, 0)).toBe(true);
    expect(worldEntryCoversStoryTime(ferry, 15)).toBe(true);
    expect(worldEntryCoversStoryTime(ferry, 16)).toBe(false);
    expect(worldEntryCoversStoryTime(ferry, null)).toBeNull();
    const inverted = entry({ id: "x", name: "X", validFrom: 20, validTo: 10 });
    expect(worldEntryCoversStoryTime(inverted, 15)).toBe(false);
    expect(worldValidityOverlaps(
      { validFrom: 0, validTo: 10 }, { validFrom: 10, validTo: 20 })).toBe(true);
    expect(worldValidityOverlaps(
      { validFrom: 0, validTo: 10 }, { validFrom: 11, validTo: null })).toBe(false);
    expect(worldValidityOverlaps(
      { validFrom: null, validTo: null }, inverted)).toBe(false);
  });

  it("entries at a story-time respect window, scope, and status", () => {
    const entries = fixtureEntries();
    const at12 = worldEntriesAtStoryTime(entries, 12).map((e) => e.id);
    expect(at12).toContain("ferry");
    expect(at12).toContain("iron");
    expect(at12).not.toContain("capital-old"); // superseded
    const at20 = worldEntriesAtStoryTime(entries, 20).map((e) => e.id);
    expect(at20).not.toContain("ferry"); // window ended at 15
    const inPort = worldEntriesAtStoryTime(
      entries, 12, { scope: "kingdom/port" }).map((e) => e.id);
    expect(inPort).toContain("capital-vess"); // kingdom overlaps port
    expect(inPort).not.toContain("iron-ford"); // ford is a sibling scope
    expect(worldEntriesAtStoryTime(entries, 12, { includeInactive: true })
      .map((e) => e.id)).toContain("capital-old");
  });
});

describe("supersession and exceptions", () => {
  it("walks chains, reports dangling ids and cycles", () => {
    const entries = fixtureEntries();
    expect(worldSupersessionChain(entries, "capital-vess")).toEqual({
      entryId: "capital-vess",
      chainIds: ["capital-vess", "capital-old"],
      cycleIds: [], danglingId: null,
    });
    expect(worldSupersessionChain(entries, "nope")).toEqual({
      entryId: "nope", chainIds: [], cycleIds: [], danglingId: "nope",
    });
    expect(worldSupersedesTransitively(entries, "capital-vess", "capital-old"))
      .toBe(true);
    expect(worldSupersedesTransitively(entries, "capital-old", "capital-vess"))
      .toBe(false);
    expect(worldSupersedesTransitively(entries, "iron", "iron")).toBe(false);

    const cyclic = [
      entry({ id: "a", name: "A", supersedesId: "b" }),
      entry({ id: "b", name: "B", supersedesId: "a" }),
      entry({ id: "c", name: "C", supersedesId: "missing" }),
    ];
    const chain = worldSupersessionChain(cyclic, "a");
    expect(chain.chainIds).toEqual(["a", "b"]);
    expect(chain.cycleIds).toEqual(["a", "b"]);
    expect(worldSupersessionChain(cyclic, "c").danglingId).toBe("missing");
  });

  it("exception pairs carry scope and window readings", () => {
    expect(worldExceptionPairs(fixtureEntries())).toEqual([{
      exceptionId: "iron-ford", parentId: "iron",
      scopeWithinParent: true, validityOverlaps: true,
    }]);
    const wider = [
      entry({ id: "p", name: "P", scope: "kingdom/capital" }),
      entry({ id: "x", name: "X", exceptionOfId: "p", scope: "kingdom" }),
      entry({ id: "self", name: "S", exceptionOfId: "self" }),
      entry({ id: "dangling", name: "D", exceptionOfId: "ghost" }),
    ];
    expect(worldExceptionPairs(wider)).toEqual([{
      exceptionId: "x", parentId: "p",
      scopeWithinParent: false, validityOverlaps: true,
    }]);
  });
});

describe("claim conflicts and duplicates", () => {
  it("settled disagreement conflicts; exceptions and history do not", () => {
    const conflicts = findWorldClaimConflicts(fixtureEntries());
    expect(conflicts.map((g) => [g.kind, g.entryIds])).toEqual([
      ["settled-conflict", ["capital-vess", "capital-port"]],
      ["disputed-alternative", ["moons", "moons-alt"]],
    ]);
    const capital = conflicts[0];
    expect(capital.subject).toBe("The capital");
    expect(capital.values).toEqual([
      { value: "Port Senn", valueKey: "port senn", entryIds: ["capital-port"] },
      { value: "Vess.", valueKey: "vess", entryIds: ["capital-vess"] },
    ]);
    expect(capital.pairs).toHaveLength(1);
    // The ford exception disagrees with iron but is declared, and
    // capital-old is superseded: neither appears anywhere.
    const involved = conflicts.flatMap((g) => g.entryIds);
    expect(involved).not.toContain("iron-ford");
    expect(involved).not.toContain("capital-old");
  });

  it("tentative alternatives are labelled, not conflicts proper", () => {
    const conflicts = findWorldClaimConflicts([
      entry({ id: "a", name: "A", status: "settled",
        subject: "river", predicate: "flows", value: "north" }),
      entry({ id: "b", name: "B", status: "tentative",
        subject: "river", predicate: "flows", value: "south" }),
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].kind).toBe("tentative-alternative");
  });

  it("sibling scopes and disjoint windows never conflict", () => {
    const siblings = [
      entry({ id: "a", name: "A", status: "settled", scope: "kingdom/capital",
        subject: "gates", predicate: "close", value: "at dusk" }),
      entry({ id: "b", name: "B", status: "settled", scope: "kingdom/port",
        subject: "gates", predicate: "close", value: "never" }),
    ];
    expect(findWorldClaimConflicts(siblings)).toEqual([]);
    const eras = [
      entry({ id: "a", name: "A", status: "settled",
        validFrom: 0, validTo: 10,
        subject: "capital", predicate: "is", value: "Vess" }),
      entry({ id: "b", name: "B", status: "settled",
        validFrom: 11, validTo: null,
        subject: "capital", predicate: "is", value: "Port Senn" }),
    ];
    expect(findWorldClaimConflicts(eras)).toEqual([]);
    // An ancestor scope does overlap its descendant.
    const nested = [
      entry({ id: "a", name: "A", status: "settled", scope: "kingdom",
        subject: "gates", predicate: "close", value: "at dusk" }),
      entry({ id: "b", name: "B", status: "settled", scope: "kingdom/port",
        subject: "gates", predicate: "close", value: "never" }),
    ];
    expect(findWorldClaimConflicts(nested)).toHaveLength(1);
  });

  it("disjoint disagreements form separate groups, not one lump", () => {
    const conflicts = findWorldClaimConflicts([
      entry({ id: "a", name: "A", status: "settled", scope: "kingdom/capital",
        subject: "gates", predicate: "close", value: "at dusk" }),
      entry({ id: "b", name: "B", status: "settled", scope: "kingdom/capital",
        subject: "gates", predicate: "close", value: "at dawn" }),
      entry({ id: "c", name: "C", status: "settled", scope: "kingdom/port",
        subject: "gates", predicate: "close", value: "at dusk" }),
      entry({ id: "d", name: "D", status: "settled", scope: "kingdom/port",
        subject: "gates", predicate: "close", value: "never" }),
    ]);
    expect(conflicts.map((g) => g.entryIds)).toEqual([
      ["a", "b"], ["c", "d"],
    ]);
  });

  it("a superseding entry resolves its predecessor even if settled", () => {
    const conflicts = findWorldClaimConflicts([
      entry({ id: "new", name: "New", status: "settled",
        supersedesId: "old",
        subject: "capital", predicate: "is", value: "Vess" }),
      entry({ id: "old", name: "Old", status: "settled",
        subject: "capital", predicate: "is", value: "Port Senn" }),
    ]);
    expect(conflicts).toEqual([]);
  });

  it("duplicates need the same value where scope and window overlap", () => {
    const duplicates = findWorldClaimDuplicates(fixtureEntries());
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].entryIds).toEqual(["toll", "toll-dup"]);
    expect(duplicates[0].value).toBe("1,000 pennies");
    const disjoint = [
      entry({ id: "a", name: "A", status: "settled", scope: "kingdom/capital",
        subject: "gates", predicate: "close", value: "at dusk" }),
      entry({ id: "b", name: "B", status: "settled", scope: "kingdom/port",
        subject: "gates", predicate: "close", value: "at dusk" }),
    ];
    expect(findWorldClaimDuplicates(disjoint)).toEqual([]);
  });
});

describe("presence shapes", () => {
  it("classifies every shape deterministically", () => {
    expect(classifyWorldPresenceShape([], 9)).toBe("absent");
    expect(classifyWorldPresenceShape([4], 9)).toBe("single");
    expect(classifyWorldPresenceShape([0, 8], 9)).toBe("bookended");
    expect(classifyWorldPresenceShape([0, 1, 2, 3, 4, 5, 6], 9)).toBe("sustained");
    expect(classifyWorldPresenceShape([0, 1, 2], 12)).toBe("early");
    expect(classifyWorldPresenceShape([9, 10, 11], 12)).toBe("late");
    expect(classifyWorldPresenceShape([3, 4, 5, 6], 12)).toBe("clustered");
    expect(classifyWorldPresenceShape([0, 3, 6], 9)).toBe("intermittent");
    expect(classifyWorldPresenceShape([0, 0, 99, -1], 9)).toBe("single");
    expect(worldSegmentOf(0, 9)).toBe(0);
    expect(worldSegmentOf(4, 9)).toBe(1);
    expect(worldSegmentOf(8, 9)).toBe(2);
    expect(worldSegmentOf(0, 0)).toBe(0);
  });
});

describe("per-entry tracks", () => {
  const analysis = analyzeWorld(
    fixtureEntries(), fixtureAssertions(), sections9());

  it("iron: distinct sections, returns, relation mix, exception share", () => {
    const iron = worldTrackFor(analysis, "iron");
    expect(iron).not.toBeNull();
    if (!iron) return;
    expect(iron.assertionCount).toBe(5);
    // Two assertions in s5 still count as one asserted section.
    expect(iron.sectionIds).toEqual(["s1", "s2", "s5", "s8"]);
    expect(iron.sectionCount).toBe(4);
    expect(iron.spread).toBe(0.4444);
    expect(iron.wordShare).toBe(0.4444);
    expect(iron.first).toEqual({ sectionId: "s1", sectionIndex: 0, position: 0 });
    expect(iron.last).toEqual({ sectionId: "s8", sectionIndex: 7, position: 0.88 });
    expect(iron.longestAbsence).toBe(2);
    expect(iron.returns.map((r) => [r.sectionId, r.absentSections]))
      .toEqual([["s5", 2], ["s8", 2]]);
    expect(iron.runs.map((r) => [r.startSectionId, r.endSectionId, r.length]))
      .toEqual([["s1", "s2", 2], ["s5", "s5", 1], ["s8", "s8", 1]]);
    expect(iron.longestRun?.length).toBe(2);
    expect(iron.segments.map((s) => [s.segment, s.assertedCount]))
      .toEqual([["opening", 2], ["middle", 1], ["closing", 1]]);
    expect(iron.relationCounts).toMatchObject({
      establishes: 1, applies: 2, breaks: 1, bends: 1, questions: 0,
    });
    expect(iron.evidenceCounts).toMatchObject({ shown: 3, rumored: 1 });
    expect(iron.prominenceCounts).toEqual({ 1: 1, 2: 2, 3: 2 });
    expect(iron.meanProminence).toBe(2.2);
    expect(iron.foregroundCount).toBe(2);
    expect(iron.firstRelation).toBe("establishes");
    expect(iron.lastRelation).toBe("bends");
    expect(iron.establishedAt).toEqual({ sectionId: "s1", sectionIndex: 0 });
    expect(iron.preEstablishmentAssertionIds).toEqual([]);
    expect(iron.bendCount).toBe(1);
    expect(iron.breakCount).toBe(1);
    expect(iron.exceptionShare).toBe(0.4);
    expect(iron.shape).toBe("intermittent");
    expect(iron.summary).toContain("asserted in 4 of 9 sections");
    expect(iron.summary).toContain("1 bend, 1 break");
  });

  it("ferry: used before revealed, outside its validity window", () => {
    const ferry = worldTrackFor(analysis, "ferry");
    expect(ferry).not.toBeNull();
    if (!ferry) return;
    expect(ferry.sectionIds).toEqual(["s2", "s5", "s9"]);
    expect(ferry.establishedAt).toEqual({ sectionId: "s9", sectionIndex: 8 });
    expect(ferry.preEstablishmentAssertionIds).toEqual(["a6", "a7"]);
    expect(ferry.preEstablishmentSectionIds).toEqual(["s2", "s5"]);
    // s5 inherits story-time 21 (window ends 15); the s9 reveal
    // carries its own flashback time 12 and is inside.
    expect(ferry.outsideValidityAssertionIds).toEqual(["a7"]);
    expect(ferry.outsideValiditySectionIds).toEqual(["s5"]);
    expect(ferry.summary).toContain("before it is established");
  });

  it("questions do not count as leaning on a claim", () => {
    const moons = worldTrackFor(analysis, "moons");
    expect(moons?.questionCount).toBe(2);
    expect(moons?.establishedAt).toBeNull();
    expect(moons?.preEstablishmentAssertionIds).toEqual([]);
    const toll = worldTrackFor(analysis, "toll");
    expect(toll?.preEstablishmentAssertionIds).toEqual(["a14"]);
    expect(toll?.shape).toBe("single");
    const hidden = worldTrackFor(analysis, "hidden-god");
    expect(hidden?.shape).toBe("absent");
    expect(hidden?.first).toBeNull();
    expect(hidden?.longestAbsence).toBeNull();
    expect(hidden?.meanProminence).toBeNull();
    expect(worldTrackFor(analysis, "nope")).toBeNull();
  });

  it("word share is null unless every section carries a count", () => {
    const sections = sections9();
    sections[3] = { ...sections[3], wordCount: null };
    const partial = analyzeWorld(
      fixtureEntries(), fixtureAssertions(), sections);
    expect(worldTrackFor(partial, "iron")?.wordShare).toBeNull();
  });

  it("return threshold is configurable", () => {
    const strict = analyzeWorld(
      fixtureEntries(), fixtureAssertions(), sections9(),
      { returnAfterAbsentSections: 3 });
    expect(worldTrackFor(strict, "iron")?.returns).toEqual([]);
  });
});

describe("whole-ledger analysis", () => {
  const analysis = analyzeWorld(
    fixtureEntries(),
    [...fixtureAssertions(), assertion("ax", "ghost", "s1"),
      assertion("ay", "iron", "gone")],
    sections9());

  it("counts, coverage, and orphan handling", () => {
    expect(analysis.entryCount).toBe(11);
    expect(analysis.statusCounts).toMatchObject({
      settled: 8, tentative: 1, disputed: 1, superseded: 1, retired: 0,
    });
    expect(analysis.kindCounts).toMatchObject({ rule: 2, fact: 8, practice: 1 });
    expect(analysis.domainCounts).toMatchObject({
      magic: 2, geography: 3, ecology: 2, economy: 2,
    });
    expect(analysis.visibilityCounts).toMatchObject({
      open: 1, restricted: 1, hidden: 1,
    });
    expect(analysis.assertionCount).toBe(14);
    expect(analysis.orphanAssertionCount).toBe(2);
    expect(analysis.coveredSectionCount).toBe(9);
    expect(analysis.coverage).toBe(1);
    expect(analysis.uncoveredSectionIds).toEqual([]);
    expect(analysis.settledConflictCount).toBe(1);
    expect(analysis.alternativeCount).toBe(1);
    expect(analysis.duplicates).toHaveLength(1);
    expect(analysis.exceptionPairs).toHaveLength(1);
  });

  it("domain profiles, concentration, co-occurrence, ambiguity", () => {
    const magic = analysis.domainProfiles.find((d) => d.domain === "magic");
    expect(magic).toMatchObject({
      entryCount: 2, settledCount: 2, assertionCount: 5,
      coveredSectionCount: 4,
    });
    expect(analysis.domainProfiles).toHaveLength(WORLD_DOMAINS.length);
    expect(analysis.concentration.topEntryId).toBe("iron");
    expect(analysis.concentration.topShare).toBe(0.3571);
    expect(analysis.concentration.effectiveEntryCount).toBeGreaterThan(1);
    expect(analysis.concentration.effectiveEntryCount).toBeLessThan(6);
    const ironFerry = analysis.coOccurrences.find(
      (p) => p.aId === "ferry" && p.bId === "iron");
    expect(ironFerry).toMatchObject({ sectionCount: 2, jaccard: 0.4 });
    // "ferry toll" is a declared term of ferry and the name of toll.
    expect(analysis.ambiguousTerms).toEqual([
      { term: "ferry toll", entryIds: ["ferry", "toll"] },
    ]);
  });

  it("completeness reads the ledger without requiring anything", () => {
    const c = analysis.completeness;
    expect(c.entriesWithStatement).toBe(10);
    expect(c.statementShare).toBe(0.9091);
    expect(c.entriesWithStructuredClaim).toBe(9);
    expect(c.entriesWithPartialClaim).toBe(0);
    expect(c.ruleCount).toBe(2);
    expect(c.rulesWithConstraint).toBe(1);
    expect(c.ruleConstraintShare).toBe(0.5);
    expect(c.neverAssertedEntryIds).toEqual([
      "iron-ford", "capital-port", "moons-alt", "toll-dup", "hidden-god",
    ]);
    expect(c.neverEstablishedEntryIds).toEqual(["moons", "toll"]);
  });

  it("notes name what to look at, in descriptive language", () => {
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("settled-claim-conflict");
    expect(codes).toContain("claim-alternative");
    expect(codes).toContain("duplicate-claim");
    expect(codes).toContain("used-before-established");
    expect(codes).toContain("asserted-outside-validity");
    expect(codes).toContain("entry-never-asserted");
    expect(codes).toContain("entry-without-statement");
    expect(codes).toContain("ambiguous-term");
    expect(codes).toContain("orphan-assertions");
    // Iron's break has a declared exception; ferry's does not.
    const breakNotes = analysis.notes
      .filter((n) => n.code === "breaks-without-exception");
    expect(breakNotes.map((n) => n.refId)).toEqual(["ferry"]);
    const conflict = analysis.notes
      .find((n) => n.code === "settled-claim-conflict");
    expect(conflict?.severity).toBe("warn");
    expect(conflict?.message).toContain("Vess.");
    expect(conflict?.message).toContain("Port Senn");
  });

  it("structural problems each get their own note", () => {
    const broken = analyzeWorld([
      entry({ id: "a", name: "Same", statement: "One.",
        subject: "x", value: "y" }),
      entry({ id: "b", name: "same", statement: "Two.",
        validFrom: 20, validTo: 10, exceptionOfId: "ghost",
        supersedesId: "also-ghost" }),
      entry({ id: "c", name: "C", statement: "Three.", supersedesId: "d" }),
      entry({ id: "d", name: "D", statement: "Four.", supersedesId: "c" }),
      entry({ id: "e", name: "E", statement: "Five.", exceptionOfId: "e" }),
      entry({ id: "f", name: "F", statement: "Six.", supersedesId: "f" }),
    ], [], sections9());
    const codes = broken.notes.map((n) => n.code);
    expect(codes).toContain("duplicate-name");
    expect(codes).toContain("partial-structured-claim");
    expect(codes).toContain("invalid-validity-window");
    expect(codes).toContain("dangling-exception");
    expect(codes).toContain("dangling-supersession");
    expect(codes).toContain("supersession-cycle");
    expect(codes).toContain("self-exception");
    expect(codes).toContain("self-supersession");
    // The c/d cycle is reported once, not once per member.
    expect(codes.filter((c) => c === "supersession-cycle")).toHaveLength(1);
  });

  it("empty input derives an empty, honest picture", () => {
    const empty = analyzeWorld([], [], []);
    expect(empty.entryCount).toBe(0);
    expect(empty.coverage).toBe(0);
    expect(empty.concentration).toEqual({
      entropy: 0, effectiveEntryCount: 0, topEntryId: null, topShare: 0,
    });
    expect(empty.notes).toEqual([]);
    expect(empty.completeness.statementShare).toBe(0);
  });
});

describe("term scan and coverage", () => {
  const entries = fixtureEntries();
  const texts = [
    { sectionId: "s1",
      text: "Iron cannot cross running water.\nIRON again; ironsmiths shrug." },
    { sectionId: "s2", text: "The ferry toll is due at Vess's gate." },
    { sectionId: "s3", text: "No canon words here." },
  ];

  it("whole-word, case-insensitive, possessive-aware, longest wins", () => {
    const scan = scanWorldTerms(entries, texts);
    const iron = scan.byEntry.find((t) => t.entryId === "iron");
    // "Iron", "running water", "IRON" — not "ironsmiths".
    expect(iron?.hitCount).toBe(3);
    expect(iron?.countsBySection).toEqual([3, 0, 0]);
    const ferry = scan.byEntry.find((t) => t.entryId === "ferry");
    // "ferry toll" (longest) wins over "ferry" inside it.
    expect(ferry?.hitCount).toBe(1);
    expect(worldTermHitsInSection(scan, "s2", "ferry")[0].term)
      .toBe("ferry toll");
    // The same span also counts for the toll entry (independent scan).
    expect(scan.byEntry.find((t) => t.entryId === "toll")?.hitCount).toBe(1);
    const vess = worldTermHitsInSection(scan, "s2", "capital-vess");
    expect(vess).toHaveLength(1);
    expect(vess[0].matchedText).toBe("Vess");
    const ironHits = worldTermHitsInSection(scan, "s1", "iron");
    expect(ironHits.map((h) => h.line)).toEqual([0, 0, 1]);
    expect(scan.sectionCount).toBe(3);
    expect(worldTermHitsInSection(scan, "s3")).toEqual([]);
  });

  it("cross-tabs assertions against term hits per entry", () => {
    const scan = scanWorldTerms(entries, texts);
    const coverage = worldTermCoverage(
      entries, fixtureAssertions(), sections9(), scan);
    const iron = coverage.entries.find((e) => e.entryId === "iron");
    expect(iron?.assertedWithTermSectionIds).toEqual(["s1"]);
    expect(iron?.assertedWithoutTermSectionIds).toEqual(["s2", "s5", "s8"]);
    expect(iron?.termWithoutAssertionSectionIds).toEqual([]);
    expect(iron?.neitherCount).toBe(5);
    const toll = coverage.entries.find((e) => e.entryId === "toll");
    expect(toll?.assertedWithTermSectionIds).toEqual(["s2"]);
    const capital = coverage.entries.find((e) => e.entryId === "capital-vess");
    expect(capital?.termWithoutAssertionSectionIds).toEqual(["s2"]);
    const codes = coverage.notes.map((n) => n.code);
    expect(codes).toContain("term-without-assertion");
    expect(codes).toContain("assertion-without-term");
  });
});

describe("group profiles, ledger, search", () => {
  it("groups by chapter and kind in first-appearance order", () => {
    const entries = fixtureEntries();
    const assertions = fixtureAssertions();
    const byChapter = worldGroupProfiles(
      entries, assertions, sections9(), "chapter");
    expect(byChapter.map((g) => g.groupId)).toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter[0]).toMatchObject({
      sectionCount: 3, coveredSectionCount: 3, assertionCount: 6,
    });
    expect(byChapter[0].entryCounts).toMatchObject({
      iron: 2, ferry: 1, "capital-vess": 1, moons: 1, toll: 1,
    });
    expect(byChapter[0].dominantEntryIds).toEqual(["iron"]);
    const byKind = worldGroupProfiles(entries, assertions, sections9(), "kind");
    expect(byKind.map((g) => [g.groupId, g.sectionCount, g.assertionCount]))
      .toEqual([["scene", 8, 13], ["verse", 1, 1]]);
  });

  it("ledger groups by domain, settled first; search ranks name hits", () => {
    const entries = fixtureEntries();
    const ledger = worldLedgerByDomain(entries);
    expect(ledger.map((g) => g.domain)).toEqual([...WORLD_DOMAINS]);
    const geography = ledger.find((g) => g.domain === "geography");
    // Settled first (alphabetical within), superseded last.
    expect(geography?.entries.map((e) => e.id)).toEqual([
      "capital-port", "capital-vess", "capital-old",
    ]);
    // Name prefix (toll) beats declared term (ferry) beats statement.
    expect(searchWorldEntries(entries, "ferry").map((e) => e.id))
      .toEqual(["toll", "ferry", "toll-dup"]);
    expect(searchWorldEntries(entries, "running water").map((e) => e.id))
      .toEqual(["iron", "iron-ford"]);
    expect(searchWorldEntries(entries, "no such thing")).toEqual([]);
    expect(searchWorldEntries(entries, "")).toHaveLength(entries.length);
  });
});

describe("report and snapshot comparison", () => {
  it("headline mirrors the analysis; term scan is optional", () => {
    const report = buildWorldDepthReport({
      entries: fixtureEntries(),
      assertions: fixtureAssertions(),
      sections: sections9(),
      texts: [{ sectionId: "s1", text: "Iron and running water." }],
    });
    expect(report.headline).toMatchObject({
      entryCount: 11, settledCount: 8, sectionCount: 9,
      assertionCount: 14, coveredSectionCount: 9, coverage: 1,
      settledConflictCount: 1, alternativeCount: 1, duplicateCount: 1,
      neverAssertedCount: 5, topEntryId: "iron",
    });
    expect(report.headline.termHitCount).toBeGreaterThan(0);
    expect(report.termCoverage).not.toBeNull();
    expect(report.byChapter).toHaveLength(3);
    expect(report.byKind).toHaveLength(2);
    expect(report.notes.length).toBeGreaterThan(report.analysis.notes.length);

    const bare = buildWorldDepthReport({
      entries: fixtureEntries(),
      assertions: fixtureAssertions(),
      sections: sections9(),
    });
    expect(bare.termScan).toBeNull();
    expect(bare.termCoverage).toBeNull();
    expect(bare.headline.termHitCount).toBeNull();
  });

  it("comparison reports deltas, status change, resolved conflicts", () => {
    const before = analyzeWorld(
      fixtureEntries(), fixtureAssertions(), sections9());
    const afterEntries = fixtureEntries().map((e) =>
      e.id === "capital-port" ? { ...e, status: "retired" as const } : e);
    afterEntries.push(entry({
      id: "new-law", name: "The harbour law", statement: "New.",
      kind: "rule", domain: "politics", status: "tentative",
    }));
    const after = analyzeWorld(afterEntries, [
      ...fixtureAssertions(),
      assertion("a15", "iron", "s9", { relation: "applies" }),
      assertion("a16", "new-law", "s9", { relation: "establishes" }),
    ], sections9());
    const comparison = compareWorldAnalyses(before, after);
    expect(comparison.addedEntryIds).toEqual(["new-law"]);
    expect(comparison.removedEntryIds).toEqual([]);
    expect(comparison.assertionCountBefore).toBe(14);
    expect(comparison.assertionCountAfter).toBe(16);
    expect(comparison.settledConflictCountBefore).toBe(1);
    expect(comparison.settledConflictCountAfter).toBe(0);
    expect(comparison.resolvedConflictIds).toHaveLength(1);
    expect(comparison.newConflictIds).toEqual([]);
    const ironDelta = comparison.deltas.find((d) => d.entryId === "iron");
    expect(ironDelta).toMatchObject({
      assertionCountBefore: 5, assertionCountAfter: 6,
      assertionCountDelta: 1, statusChanged: false,
    });
    const portDelta = comparison.deltas
      .find((d) => d.entryId === "capital-port");
    expect(portDelta).toMatchObject({
      statusBefore: "settled", statusAfter: "retired",
      statusChanged: true,
    });
    // Largest absolute change first.
    expect(Math.abs(comparison.deltas[0].assertionCountDelta))
      .toBeGreaterThanOrEqual(
        Math.abs(comparison.deltas[comparison.deltas.length - 1]
          .assertionCountDelta));
  });
});
