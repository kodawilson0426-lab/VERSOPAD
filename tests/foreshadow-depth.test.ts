// Wave20 lane4 — foreshadowing depth (descriptive). Pure model only:
// writer-declared promises, writer-tagged marks (plant/echo/deepen/
// misdirect/payoff/subvert/aftermath), visibility, who-knows-what,
// span/shape/state derivations, co-occurrence, concentration.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FORESHADOW_DORMANT_SECTIONS,
  DEFAULT_FORESHADOW_RETURN_ABSENT_SECTIONS,
  FORESHADOW_COMMITMENTS, FORESHADOW_COMMITMENT_DEFS,
  FORESHADOW_DECLARED_FIELDS, FORESHADOW_DERIVED_STATES,
  FORESHADOW_DERIVED_STATE_DEFS, FORESHADOW_KINDS,
  FORESHADOW_KIND_DEFS, FORESHADOW_KNOWLEDGE,
  FORESHADOW_KNOWLEDGE_DEFS, FORESHADOW_MARK_ROLES,
  FORESHADOW_MARK_ROLE_DEFS, FORESHADOW_PAYOFF_KINDS,
  FORESHADOW_PAYOFF_KIND_DEFS, FORESHADOW_SEGMENTS,
  FORESHADOW_SHAPE_DEFS, FORESHADOW_STATUSES,
  FORESHADOW_STATUS_DEFS, FORESHADOW_VISIBILITY_DEFS,
  MAX_FORESHADOW_LINKS, analyzeForeshadowing,
  buildForeshadowDepthReport, clampForeshadowVisibility,
  classifyForeshadowShape, compareForeshadowAnalyses,
  deriveForeshadowState, foreshadowCommitmentById,
  foreshadowConcentration, foreshadowDeclaredFields,
  foreshadowDefinitionById, foreshadowDerivedStateById,
  foreshadowGroupProfiles, foreshadowKindById,
  foreshadowKnowledgeById, foreshadowMarkFor, foreshadowMarkKey,
  foreshadowMarksForSection, foreshadowMarksForThread,
  foreshadowNameKey, foreshadowPayoffKindById,
  foreshadowSectionsFromSections, foreshadowSegmentOf,
  foreshadowShapeById, foreshadowStatusById, foreshadowTrackFor,
  pruneForeshadowMarks, removeForeshadowDefinition,
  removeForeshadowMark, sanitizeForeshadowDefinition,
  sanitizeForeshadowDefinitions, sanitizeForeshadowMark,
  sanitizeForeshadowMarks, sanitizeForeshadowSection,
  sanitizeForeshadowSections, searchForeshadowDefinitions,
  upsertForeshadowDefinition, upsertForeshadowMark,
  type ForeshadowDefinition, type ForeshadowMark,
  type ForeshadowSectionRef,
} from "../src/story/foreshadowDepth";

const thread = (
  partial: Partial<ForeshadowDefinition> & { id: string; name: string },
): ForeshadowDefinition =>
  sanitizeForeshadowDefinition(partial) as ForeshadowDefinition;

const sections9 = (): ForeshadowSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const mark = (
  threadId: string, sectionId: string,
  partial: Partial<ForeshadowMark> = {},
): ForeshadowMark =>
  sanitizeForeshadowMark({ threadId, sectionId, ...partial }) as ForeshadowMark;

// key: planted s1, echoed s4, deepened s6, paid s9 (bookended).
// warning: committed, planted s2, misdirect s5, echo s8 (open).
// heir: red herring planted s3, deepened s5, then silence (dormant).
// storm: planted s7, subverted s8 (immediate). letter: payoff s6
// with no plant. seedling: planned, unmarked. old: archived plant s1.
const fixtureThreads = (): ForeshadowDefinition[] => [
  thread({
    id: "key", name: "The brass key", kind: "object",
    status: "paid", commitment: "committed", payoffKind: "reveal",
    hint: "A brass key nobody claims.",
    payoff: "It opens the boathouse where Mara hid the ledger.",
    readerInference: "The key matters; someone will need a door opened.",
    linkedMotifIds: ["brass-key"], linkedCharacterIds: ["mara"],
  }),
  thread({
    id: "warning", name: "Mother's warning", kind: "dialogue",
    status: "open", commitment: "committed", payoffKind: "tragedy",
    hint: "Never trust a calm harbour.",
    payoff: "The calm morning is when the ferry sinks.",
  }),
  thread({
    id: "heir", name: "The supposed heir", kind: "red-herring",
    status: "open", commitment: "exploratory",
    hint: "A stranger with the family nose.",
  }),
  thread({
    id: "storm", name: "Red sky", kind: "omen",
    status: "subverted", commitment: "tentative",
    payoffKind: "confirmation",
    hint: "Red sky at morning.",
    payoff: "The storm everyone braces for never comes.",
  }),
  thread({
    id: "letter", name: "The name in the letter", kind: "name",
    status: "paid", commitment: "tentative", payoffKind: "reveal",
    payoff: "The signature is an anagram of the harbourmaster.",
  }),
  thread({
    id: "seedling", name: "Her fear of bells", kind: "trait",
    status: "planned", commitment: "exploratory",
  }),
  thread({
    id: "old", name: "The first map", kind: "object",
    status: "abandoned", commitment: "tentative", archived: true,
  }),
];

const fixtureMarks = (): ForeshadowMark[] => [
  mark("key", "s1", { role: "plant", visibility: 1, knowledge: "neither" }),
  mark("key", "s4", { role: "echo", visibility: 2, knowledge: "reader" }),
  mark("key", "s6", { role: "deepen", visibility: 2, knowledge: "both" }),
  mark("key", "s9", { role: "payoff", visibility: 3, knowledge: "both" }),
  mark("warning", "s2", { role: "plant", visibility: 3, knowledge: "both" }),
  mark("warning", "s5",
    { role: "misdirect", visibility: 2, knowledge: "reader" }),
  mark("warning", "s8", { role: "echo", visibility: 2, knowledge: "character" }),
  mark("heir", "s3", { role: "plant", visibility: 2, knowledge: "reader" }),
  mark("heir", "s5", { role: "deepen", visibility: 3, knowledge: "reader" }),
  mark("storm", "s7", { role: "plant", visibility: 2, knowledge: "neither" }),
  mark("storm", "s8", { role: "subvert", visibility: 3, knowledge: "both" }),
  mark("letter", "s6", { role: "payoff", visibility: 3, knowledge: "both" }),
  mark("old", "s1", { role: "plant", visibility: 2 }),
];

describe("vocabulary catalogs", () => {
  it("defs cover every vocabulary exactly, with prose", () => {
    expect(FORESHADOW_KIND_DEFS.map((d) => d.id)).toEqual([...FORESHADOW_KINDS]);
    expect(FORESHADOW_STATUS_DEFS.map((d) => d.id))
      .toEqual([...FORESHADOW_STATUSES]);
    expect(FORESHADOW_COMMITMENT_DEFS.map((d) => d.id))
      .toEqual([...FORESHADOW_COMMITMENTS]);
    expect(FORESHADOW_PAYOFF_KIND_DEFS.map((d) => d.id))
      .toEqual([...FORESHADOW_PAYOFF_KINDS]);
    expect(FORESHADOW_MARK_ROLE_DEFS.map((d) => d.id))
      .toEqual([...FORESHADOW_MARK_ROLES]);
    expect(FORESHADOW_KNOWLEDGE_DEFS.map((d) => d.id))
      .toEqual([...FORESHADOW_KNOWLEDGE]);
    expect(FORESHADOW_DERIVED_STATE_DEFS.map((d) => d.id))
      .toEqual([...FORESHADOW_DERIVED_STATES]);
    expect(FORESHADOW_SHAPE_DEFS.map((d) => d.id)).toEqual([
      "unplaced", "unpaid", "unplanted", "inverted",
      "immediate", "short", "long", "bookended",
    ]);
    expect(FORESHADOW_VISIBILITY_DEFS.map((d) => d.value)).toEqual([1, 2, 3]);
    for (const def of [
      ...FORESHADOW_KIND_DEFS, ...FORESHADOW_STATUS_DEFS,
      ...FORESHADOW_COMMITMENT_DEFS, ...FORESHADOW_PAYOFF_KIND_DEFS,
      ...FORESHADOW_MARK_ROLE_DEFS, ...FORESHADOW_KNOWLEDGE_DEFS,
      ...FORESHADOW_DERIVED_STATE_DEFS, ...FORESHADOW_SHAPE_DEFS,
      ...FORESHADOW_VISIBILITY_DEFS,
    ]) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
    expect(foreshadowKindById("red-herring")?.name).toBe("Red herring");
    expect(foreshadowKindById("nope")).toBeNull();
    expect(foreshadowStatusById("abandoned")?.name).toBe("Abandoned");
    expect(foreshadowCommitmentById("exploratory")?.name).toBe("Exploratory");
    expect(foreshadowPayoffKindById("irony")?.name).toBe("Irony");
    expect(foreshadowKnowledgeById("neither")?.name).toBe("Neither");
    expect(foreshadowDerivedStateById("planted-open")?.name)
      .toBe("Planted, open");
    expect(foreshadowShapeById("bookended")?.name).toBe("Bookended");
    expect(FORESHADOW_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_FORESHADOW_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_FORESHADOW_DORMANT_SECTIONS).toBe(3);
  });

  it("clamps visibility onto 1–3 and rejects non-numbers", () => {
    expect(clampForeshadowVisibility(0)).toBe(1);
    expect(clampForeshadowVisibility(9)).toBe(3);
    expect(clampForeshadowVisibility(2.4)).toBe(2);
    expect(clampForeshadowVisibility(2.5)).toBe(3);
    expect(clampForeshadowVisibility(Number.NaN)).toBeNull();
    expect(clampForeshadowVisibility("2")).toBeNull();
  });

  it("segments split by section count into thirds", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => foreshadowSegmentOf(i, 9)))
      .toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2]);
    expect(foreshadowSegmentOf(0, 1)).toBe(0);
    expect(foreshadowSegmentOf(5, 0)).toBe(0);
    expect(foreshadowSegmentOf(9, 10)).toBe(2);
  });
});

describe("thread definitions", () => {
  it("sanitizes, dedupes links, applies defaults", () => {
    const def = sanitizeForeshadowDefinition({
      id: " key ", name: "  The   brass key ",
      kind: "object", status: "loud", commitment: "committed",
      payoffKind: "reveal",
      hint: " A key  nobody claims. ",
      linkedMotifIds: ["brass-key", "brass-key", " door "],
      linkedThemeIds: "nope",
      archived: "yes",
      createdAt: 12.9, updatedAt: -5,
    });
    expect(def).toEqual({
      id: "key", name: "The brass key",
      kind: "object", status: "unspecified", commitment: "committed",
      payoffKind: "reveal",
      hint: "A key nobody claims.", payoff: "", readerInference: "",
      notes: "", colorToken: "",
      linkedCharacterIds: [], linkedMotifIds: ["brass-key", "door"],
      linkedThemeIds: [], linkedStoryThreadIds: [],
      archived: false, createdAt: 12, updatedAt: 0,
    });
    expect(sanitizeForeshadowDefinition({ name: "Key" })).toBeNull();
    expect(sanitizeForeshadowDefinition({ id: "k" })).toBeNull();
    expect(sanitizeForeshadowDefinition(null)).toBeNull();
    expect(sanitizeForeshadowDefinition([])).toBeNull();
  });

  it("caps links and keeps the later duplicate id", () => {
    const many = sanitizeForeshadowDefinition({
      id: "k", name: "K",
      linkedCharacterIds: Array.from({ length: 80 }, (_, i) => `c${i}`),
    });
    expect(many?.linkedCharacterIds).toHaveLength(MAX_FORESHADOW_LINKS);
    const list = sanitizeForeshadowDefinitions([
      { id: "a", name: "First" }, { id: "b", name: "Bee" },
      { id: "a", name: "Second" }, "junk",
    ]);
    expect(list.map((t) => [t.id, t.name]))
      .toEqual([["b", "Bee"], ["a", "Second"]]);
    expect(sanitizeForeshadowDefinitions("nope")).toEqual([]);
  });

  it("upsert/remove/search are pure; invalid upsert is a no-op", () => {
    const start = [thread({ id: "a", name: "Alpha", hint: "A bell" })];
    const added = upsertForeshadowDefinition(start,
      { id: "b", name: "Beta", payoff: "The bell tolls" });
    expect(added.ok).toBe(true);
    expect(added.threads.map((t) => t.id)).toEqual(["a", "b"]);
    expect(start.map((t) => t.id)).toEqual(["a"]);
    const replaced = upsertForeshadowDefinition(added.threads,
      { id: "a", name: "Alpha two" });
    expect(replaced.threads.map((t) => t.name)).toEqual(["Beta", "Alpha two"]);
    expect(upsertForeshadowDefinition(start, { id: "x" }).ok).toBe(false);
    expect(upsertForeshadowDefinition(start, { id: "x" }).threads)
      .toEqual(start);
    expect(removeForeshadowDefinition(added.threads, "a").map((t) => t.id))
      .toEqual(["b"]);
    expect(foreshadowDefinitionById(added.threads, "b")?.name).toBe("Beta");
    expect(foreshadowDefinitionById(added.threads, "nope")).toBeNull();
    expect(foreshadowNameKey("  The   Brass Key ")).toBe("the brass key");
    expect(searchForeshadowDefinitions(added.threads, "BELL")
      .map((t) => t.id)).toEqual(["a", "b"]);
    expect(searchForeshadowDefinitions(added.threads, "  "))
      .toHaveLength(2);
    expect(searchForeshadowDefinitions(added.threads, "harbour"))
      .toEqual([]);
  });

  it("declared-fields checklist reflects content, not quality", () => {
    const [key] = fixtureThreads();
    const fields = foreshadowDeclaredFields(key as ForeshadowDefinition);
    expect(fields.declared).toEqual([
      "kind", "status", "commitment", "payoffKind", "hint", "payoff",
      "readerInference", "links",
    ]);
    expect(fields.missing).toEqual(["notes"]);
    expect([...FORESHADOW_DECLARED_FIELDS]).toEqual([
      "kind", "status", "commitment", "payoffKind", "hint", "payoff",
      "readerInference", "notes", "links",
    ]);
    const bare = thread({ id: "bare", name: "Bare" });
    expect(foreshadowDeclaredFields(bare).declared).toEqual([]);
    expect(foreshadowDeclaredFields(bare).missing).toHaveLength(9);
  });
});

describe("sections and marks", () => {
  it("sanitizes sections; first duplicate wins, junk dropped", () => {
    expect(sanitizeForeshadowSection({ id: "s1", wordCount: 250.8 }))
      .toEqual({
        id: "s1", title: "", chapterId: "", kind: "", wordCount: 250,
      });
    expect(sanitizeForeshadowSection({ id: "s1", wordCount: -3 })?.wordCount)
      .toBeNull();
    expect(sanitizeForeshadowSection({ title: "No id" })).toBeNull();
    const result = sanitizeForeshadowSections([
      { id: "s1", title: "One" }, { id: "s2" },
      { id: "s1", title: "Again" }, { title: "junk" }, null,
    ]);
    expect(result.sections.map((s) => [s.id, s.title]))
      .toEqual([["s1", "One"], ["s2", ""]]);
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(2);
    expect(sanitizeForeshadowSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
  });

  it("keeps partial marks: unknown role/knowledge, default visibility", () => {
    expect(sanitizeForeshadowMark({
      threadId: "key", sectionId: "s1",
      role: "loud", knowledge: "everyone", note: " the drawer ",
    })).toEqual({
      threadId: "key", sectionId: "s1", role: "unspecified",
      visibility: 2, knowledge: "unspecified", note: "the drawer",
      evidence: "", updatedAt: 0,
    });
    expect(sanitizeForeshadowMark({ threadId: "key" })).toBeNull();
    expect(sanitizeForeshadowMark(null)).toBeNull();
  });

  it("mark identity is thread+section+role, so roles can share a section", () => {
    const marks = sanitizeForeshadowMarks([
      { threadId: "k", sectionId: "s1", role: "plant", note: "first" },
      { threadId: "k", sectionId: "s1", role: "echo" },
      { threadId: "k", sectionId: "s1", role: "plant", note: "second" },
      "junk",
    ]);
    expect(marks.map((m) => [m.role, m.note]))
      .toEqual([["echo", ""], ["plant", "second"]]);
    expect(foreshadowMarkKey("k", "s1", "plant"))
      .not.toBe(foreshadowMarkKey("k", "s1", "echo"));
    const upserted = upsertForeshadowMark(marks,
      { threadId: "k", sectionId: "s2", role: "payoff" });
    expect(upserted.ok).toBe(true);
    expect(upserted.marks).toHaveLength(3);
    expect(marks).toHaveLength(2);
    expect(upsertForeshadowMark(marks, { threadId: "k" }).ok).toBe(false);
    expect(removeForeshadowMark(upserted.marks, "k", "s1", "plant"))
      .toHaveLength(2);
    expect(foreshadowMarkFor(upserted.marks, "k", "s2", "payoff")?.role)
      .toBe("payoff");
    expect(foreshadowMarkFor(upserted.marks, "k", "s2", "plant")).toBeNull();
    expect(foreshadowMarksForThread(upserted.marks, "k")).toHaveLength(3);
    expect(foreshadowMarksForSection(upserted.marks, "s1")).toHaveLength(2);
    expect(sanitizeForeshadowMarks("nope")).toEqual([]);
  });

  it("prunes dangling marks and reports what dropped", () => {
    const pruned = pruneForeshadowMarks(
      [...fixtureMarks(), mark("ghost", "s1", { role: "plant" }),
        mark("key", "nowhere", { role: "echo" })],
      fixtureThreads(), sections9());
    expect(pruned.marks).toHaveLength(13);
    expect(pruned.dropped.map((m) => [m.threadId, m.sectionId]))
      .toEqual([["ghost", "s1"], ["key", "nowhere"]]);
  });
});

describe("derived state and span shape", () => {
  it("derives state from roles alone", () => {
    const state = (hasPlant: boolean, hasPayoff: boolean,
      hasSubvert: boolean, markCount: number) =>
      deriveForeshadowState({ hasPlant, hasPayoff, hasSubvert, markCount });
    expect(state(false, false, false, 0)).toBe("unplaced");
    expect(state(false, false, false, 2)).toBe("touched-unplanted");
    expect(state(true, false, false, 1)).toBe("planted-open");
    expect(state(true, true, false, 2)).toBe("paid");
    expect(state(true, false, true, 2)).toBe("subverted");
    expect(state(true, true, true, 3)).toBe("paid-and-subverted");
    expect(state(false, true, false, 1)).toBe("payoff-without-plant");
    expect(state(false, false, true, 1)).toBe("payoff-without-plant");
  });

  it("classifies span shapes at the documented thresholds", () => {
    const shape = (plantIndices: number[], resolutionIndices: number[],
      sectionCount = 9) =>
      classifyForeshadowShape({ sectionCount, plantIndices, resolutionIndices });
    expect(shape([], [])).toBe("unplaced");
    expect(shape([2], [])).toBe("unpaid");
    expect(shape([], [5])).toBe("unplanted");
    expect(shape([6], [2])).toBe("inverted");
    expect(shape([4], [4])).toBe("immediate");
    expect(shape([4], [5])).toBe("immediate");
    expect(shape([1], [4])).toBe("short");
    expect(shape([2], [7])).toBe("long");
    expect(shape([0], [8])).toBe("bookended");
    expect(shape([1], [8])).toBe("bookended");
    expect(shape([2], [8])).toBe("long");
    expect(shape([0], [0], 1)).toBe("immediate");
    // Earliest plant/resolution govern when there are several.
    expect(shape([5, 0], [8, 6])).toBe("long");
  });
});

describe("fixture analysis", () => {
  const analysis = analyzeForeshadowing(
    fixtureThreads(), fixtureMarks(), sections9());

  it("portfolio totals, mixes, and open lists", () => {
    expect(analysis.threadCount).toBe(7);
    expect(analysis.activeThreadCount).toBe(6);
    expect(analysis.archivedThreadCount).toBe(1);
    expect(analysis.sectionCount).toBe(9);
    expect(analysis.markCount).toBe(13);
    expect(analysis.danglingMarkCount).toBe(0);
    expect(analysis.taggedSectionCount).toBe(9);
    expect(analysis.coverage).toBe(1);
    expect(analysis.roleMix).toEqual([
      { id: "plant", count: 5, share: 0.3846 },
      { id: "echo", count: 2, share: 0.1538 },
      { id: "deepen", count: 2, share: 0.1538 },
      { id: "payoff", count: 2, share: 0.1538 },
      { id: "misdirect", count: 1, share: 0.0769 },
      { id: "subvert", count: 1, share: 0.0769 },
    ]);
    expect(analysis.stateMix.map((e) => [e.id, e.count])).toEqual([
      ["planted-open", 3], ["unplaced", 1], ["paid", 1],
      ["subverted", 1], ["payoff-without-plant", 1],
    ]);
    expect(analysis.shapeMix.map((e) => [e.id, e.count])).toEqual([
      ["unpaid", 3], ["unplaced", 1], ["unplanted", 1],
      ["immediate", 1], ["bookended", 1],
    ]);
    expect(analysis.kindMix[0]).toEqual(
      { id: "object", count: 2, share: 0.2857 });
    expect(analysis.openThreadIds).toEqual(["warning", "heir"]);
    expect(analysis.openCommittedThreadIds).toEqual(["warning"]);
    expect(analysis.dormantThreadIds).toEqual(["heir"]);
    expect(analysis.plantClusterSectionIds).toEqual(["s1"]);
    expect(analysis.resolutionClusterSectionIds).toEqual([]);
  });

  it("segment totals and span statistics", () => {
    expect(analysis.segmentTotals).toEqual([
      { segment: "opening", markCount: 4, plantCount: 4, echoCount: 0,
        payoffCount: 0, subvertCount: 0 },
      { segment: "middle", markCount: 5, plantCount: 0, echoCount: 3,
        payoffCount: 1, subvertCount: 0 },
      { segment: "closing", markCount: 4, plantCount: 1, echoCount: 1,
        payoffCount: 1, subvertCount: 1 },
    ]);
    expect(analysis.spanStats).toEqual({
      resolvedCount: 2, spans: [1, 8], minSpan: 1, medianSpan: 4.5,
      maxSpan: 8, meanSpan: 4.5, meanSpanShare: 0.5625,
    });
  });

  it("bookended paid track: span, sustaining marks, movement", () => {
    const key = foreshadowTrackFor(analysis, "key");
    expect(key).not.toBeNull();
    expect(key?.state).toBe("paid");
    expect(key?.shape).toBe("bookended");
    expect(key?.statusMismatch).toBe(false);
    expect(key?.markCount).toBe(4);
    expect(key?.sectionCount).toBe(4);
    expect(key?.coverage).toBe(0.4444);
    expect(key?.firstPlantIndex).toBe(0);
    expect(key?.firstPlantPosition).toBe(0);
    expect(key?.firstResolutionIndex).toBe(8);
    expect(key?.firstResolutionPosition).toBe(1);
    expect(key?.firstResolutionRole).toBe("payoff");
    expect(key?.spanSections).toBe(8);
    expect(key?.spanShare).toBe(1);
    expect(key?.spanWords).toBe(800);
    expect(key?.sustainingCount).toBe(2);
    expect(key?.misdirectsBeforeResolution).toBe(0);
    expect(key?.marksAfterResolution).toBe(0);
    expect(key?.roleMix.map((e) => [e.id, e.count, e.share])).toEqual([
      ["plant", 1, 0.25], ["echo", 1, 0.25],
      ["deepen", 1, 0.25], ["payoff", 1, 0.25],
    ]);
    expect(key?.knowledgeMix.map((e) => [e.id, e.count])).toEqual([
      ["both", 2], ["reader", 1], ["neither", 1],
    ]);
    expect(key?.meanVisibility).toBe(2);
    expect(key?.maxVisibility).toBe(3);
    expect(key?.firstPlantVisibility).toBe(1);
    expect(key?.resolutionVisibility).toBe(3);
    expect(key?.visibilityDirection).toBe("rising");
    expect(key?.knowledgeTransitions).toEqual([
      { from: "neither", to: "reader", sectionId: "s4", sectionIndex: 3 },
      { from: "reader", to: "both", sectionId: "s6", sectionIndex: 5 },
    ]);
    expect(key?.returns).toEqual([
      { sectionIndex: 3, sectionId: "s4", absentSections: 2 },
      { sectionIndex: 8, sectionId: "s9", absentSections: 2 },
    ]);
    expect(key?.runs).toEqual([
      { startIndex: 0, endIndex: 0, length: 1 },
      { startIndex: 3, endIndex: 3, length: 1 },
      { startIndex: 5, endIndex: 5, length: 1 },
      { startIndex: 8, endIndex: 8, length: 1 },
    ]);
    expect(key?.longestGap).toBe(2);
    expect(key?.sectionsBeforeFirstMark).toBe(0);
    expect(key?.sectionsAfterLastMark).toBe(0);
    expect(key?.isDormant).toBe(false);
    expect(key?.segments.map((s) => [s.segment, s.markCount])).toEqual([
      ["opening", 1], ["middle", 2], ["closing", 1],
    ]);
    expect(key?.notes).toEqual([]);
  });

  it("open committed, dormant red herring, subverted, unplanted tracks", () => {
    const warning = foreshadowTrackFor(analysis, "warning");
    expect(warning?.state).toBe("planted-open");
    expect(warning?.shape).toBe("unpaid");
    expect(warning?.spanSections).toBeNull();
    expect(warning?.sustainingCount).toBe(1);
    expect(warning?.misdirectsBeforeResolution).toBe(1);
    expect(warning?.visibilityDirection).toBe("falling");
    expect(warning?.knowledgeTransitions.map((t) => [t.from, t.to]))
      .toEqual([["both", "reader"], ["reader", "character"]]);
    expect(warning?.notes.map((n) => n.code)).toEqual(["open-committed"]);

    const heir = foreshadowTrackFor(analysis, "heir");
    expect(heir?.state).toBe("planted-open");
    expect(heir?.sectionsAfterLastMark).toBe(4);
    expect(heir?.isDormant).toBe(true);
    expect(heir?.meanVisibility).toBe(2.5);
    expect(heir?.notes.map((n) => n.code)).toEqual(["open-red-herring"]);

    const storm = foreshadowTrackFor(analysis, "storm");
    expect(storm?.state).toBe("subverted");
    expect(storm?.shape).toBe("immediate");
    expect(storm?.spanSections).toBe(1);
    expect(storm?.spanWords).toBe(100);
    expect(storm?.firstResolutionRole).toBe("subvert");

    const letter = foreshadowTrackFor(analysis, "letter");
    expect(letter?.state).toBe("payoff-without-plant");
    expect(letter?.shape).toBe("unplanted");
    expect(letter?.statusMismatch).toBe(true);
    expect(letter?.notes.map((n) => n.code)).toEqual([
      "payoff-without-plant", "status-mismatch",
    ]);

    const seedling = foreshadowTrackFor(analysis, "seedling");
    expect(seedling?.state).toBe("unplaced");
    expect(seedling?.markCount).toBe(0);
    expect(seedling?.meanVisibility).toBeNull();
    expect(seedling?.visibilityDirection).toBe("none");
    expect(seedling?.longestGap).toBeNull();
    expect(seedling?.notes).toEqual([]);

    const old = foreshadowTrackFor(analysis, "old");
    expect(old?.state).toBe("planted-open");
    expect(old?.isDormant).toBe(false);
    expect(foreshadowTrackFor(analysis, "nope")).toBeNull();
  });

  it("section profiles, co-occurrence, concentration", () => {
    const s1 = analysis.sectionProfiles[0];
    expect(s1?.sectionId).toBe("s1");
    expect(s1?.markCount).toBe(2);
    expect(s1?.threadIds).toEqual(["key", "old"]);
    expect(s1?.plantThreadIds).toEqual(["key", "old"]);
    expect(s1?.meanVisibility).toBe(1.5);
    const s6 = analysis.sectionProfiles[5];
    expect(s6?.resolutionThreadIds).toEqual(["letter"]);
    expect(analysis.cooccurrence.map((c) => [
      c.threadAId, c.threadBId, c.sharedSectionIds, c.relation, c.jaccard,
    ])).toEqual([
      ["key", "letter", ["s6"], "superset", 0.25],
      ["key", "old", ["s1"], "superset", 0.25],
      ["warning", "heir", ["s5"], "overlap", 0.25],
      ["warning", "storm", ["s8"], "overlap", 0.25],
    ]);
    expect(analysis.concentration.topThreadId).toBe("key");
    expect(analysis.concentration.topShare).toBe(0.3077);
    expect(analysis.concentration.markedThreadCount).toBe(6);
    expect(analysis.concentration.entropy).toBeCloseTo(1.6716, 3);
    expect(analysis.concentration.effectiveThreadCount).toBeCloseTo(5.32, 1);
    expect(foreshadowConcentration([])).toEqual({
      entropy: 0, effectiveThreadCount: 0, topThreadId: null,
      topShare: 0, markedThreadCount: 0,
    });
  });

  it("group profiles by kind and chapter", () => {
    const byKind = foreshadowGroupProfiles(
      fixtureThreads(), fixtureMarks(), sections9(), "kind");
    expect(byKind.map((g) => [g.key, g.threadCount, g.markCount])).toEqual([
      ["object", 2, 5], ["dialogue", 1, 3], ["omen", 1, 2],
      ["red-herring", 1, 2], ["name", 1, 1], ["trait", 1, 0],
    ]);
    expect(byKind[0]).toMatchObject({
      plantCount: 2, payoffCount: 1, openCount: 1, resolvedCount: 1,
      meanSpan: 8,
    });
    const byChapter = foreshadowGroupProfiles(
      fixtureThreads(), fixtureMarks(), sections9(), "chapter");
    expect(byChapter.map((g) => [g.key, g.sectionCount, g.markCount,
      g.threadCount])).toEqual([
      ["ch2", 3, 5, 4], ["ch1", 3, 4, 4], ["ch3", 3, 4, 3],
    ]);
    const byCommitment = foreshadowGroupProfiles(
      fixtureThreads(), fixtureMarks(), sections9(), "commitment");
    expect(byCommitment.map((g) => [g.key, g.openCount])).toEqual([
      ["committed", 1], ["tentative", 1], ["exploratory", 1],
    ]);
    const bySectionKind = foreshadowGroupProfiles(
      fixtureThreads(), fixtureMarks(), sections9(), "sectionKind");
    expect(bySectionKind.map((g) => [g.key, g.markCount])).toEqual([
      ["scene", 12], ["verse", 1],
    ]);
  });

  it("report headline gathers the portfolio", () => {
    const report = buildForeshadowDepthReport({
      threads: fixtureThreads(), marks: fixtureMarks(),
      sections: sections9(),
    });
    expect(report.headline).toEqual({
      threadCount: 7, activeThreadCount: 6, sectionCount: 9,
      markCount: 13, taggedSectionCount: 9, coverage: 1,
      openCount: 2, openCommittedCount: 1, dormantCount: 1,
      resolvedCount: 2, medianSpan: 4.5, topThreadId: "key",
      topShare: 0.3077, effectiveThreadCount:
        report.analysis.concentration.effectiveThreadCount,
    });
    expect(report.byKind.length).toBeGreaterThan(0);
    expect(report.byCommitment.length).toBeGreaterThan(0);
    expect(report.byChapter.map((g) => g.key)).toEqual(["ch2", "ch1", "ch3"]);
    expect(report.notes.map((n) => n.code)).toContain("open-committed");
  });
});

describe("edge cases and notes", () => {
  it("empty input analyzes to zeroes, not errors", () => {
    const analysis = analyzeForeshadowing([], [], []);
    expect(analysis.threadCount).toBe(0);
    expect(analysis.markCount).toBe(0);
    expect(analysis.coverage).toBe(0);
    expect(analysis.spanStats).toEqual({
      resolvedCount: 0, spans: [], minSpan: null, medianSpan: null,
      maxSpan: null, meanSpan: null, meanSpanShare: null,
    });
    expect(analysis.openThreadIds).toEqual([]);
    expect(analysis.notes).toEqual([]);
    expect(foreshadowGroupProfiles([], [], [], "kind")).toEqual([]);
  });

  it("dangling and duplicate marks are described, counted once", () => {
    const analysis = analyzeForeshadowing(
      fixtureThreads(),
      [...fixtureMarks(), fixtureMarks()[0] as ForeshadowMark,
        mark("ghost", "s1", { role: "plant" }),
        mark("key", "nowhere", { role: "echo" })],
      sections9());
    expect(analysis.markCount).toBe(13);
    expect(analysis.danglingMarkCount).toBe(2);
    expect(analysis.notes.filter((n) => n.code === "dangling-mark"))
      .toHaveLength(2);
    expect(analysis.notes.find((n) => n.code === "dangling-mark")?.severity)
      .toBe("warn");
  });

  it("word span needs every section counted", () => {
    const sections = sections9();
    (sections[4] as ForeshadowSectionRef).wordCount = null;
    const analysis = analyzeForeshadowing(
      fixtureThreads(), fixtureMarks(), sections);
    expect(foreshadowTrackFor(analysis, "key")?.spanWords).toBeNull();
    expect(foreshadowTrackFor(analysis, "key")?.spanSections).toBe(8);
  });

  it("options move the return and dormant thresholds", () => {
    const strict = analyzeForeshadowing(
      fixtureThreads(), fixtureMarks(), sections9(),
      { returnAbsentSections: 3, dormantSections: 5 });
    expect(foreshadowTrackFor(strict, "key")?.returns).toEqual([]);
    expect(strict.dormantThreadIds).toEqual([]);
    const junk = analyzeForeshadowing(
      fixtureThreads(), fixtureMarks(), sections9(),
      { returnAbsentSections: Number.NaN, dormantSections: -1 });
    expect(junk.dormantThreadIds).toEqual(["heir"]);
  });

  it("replanting, multiple resolutions, aftermath, mixed visibility", () => {
    const threads = [thread({
      id: "bell", name: "The bell", kind: "symbol",
      commitment: "committed", status: "paid",
      payoff: "It rings for the wrong funeral.",
    })];
    const marks = [
      mark("bell", "s1", { role: "plant", visibility: 3 }),
      mark("bell", "s3", { role: "payoff", visibility: 1 }),
      mark("bell", "s5", { role: "plant", visibility: 2 }),
      mark("bell", "s7", { role: "subvert", visibility: 3 }),
      mark("bell", "s9", { role: "aftermath", visibility: 1 }),
    ];
    const analysis = analyzeForeshadowing(threads, marks, sections9());
    const bell = foreshadowTrackFor(analysis, "bell");
    expect(bell?.state).toBe("paid-and-subverted");
    expect(bell?.plantCount).toBe(2);
    expect(bell?.aftermathCount).toBe(1);
    expect(bell?.plantsAfterResolution).toBe(1);
    expect(bell?.marksAfterResolution).toBe(3);
    expect(bell?.visibilityDirection).toBe("mixed");
    expect(bell?.notes.map((n) => n.code)).toEqual([
      "replanted-after-resolution", "multiple-resolutions",
    ]);
  });

  it("inverted span, late committed plant, missing payoff note", () => {
    const threads = [
      thread({ id: "flash", name: "Flash-forward", commitment: "tentative" }),
      thread({
        id: "late", name: "Late seed", commitment: "committed",
        status: "open",
      }),
    ];
    const marks = [
      mark("flash", "s2", { role: "payoff" }),
      mark("flash", "s7", { role: "plant" }),
      mark("late", "s8", { role: "plant" }),
    ];
    const analysis = analyzeForeshadowing(threads, marks, sections9());
    const flash = foreshadowTrackFor(analysis, "flash");
    expect(flash?.shape).toBe("inverted");
    expect(flash?.spanSections).toBeNull();
    expect(flash?.spanWords).toBeNull();
    expect(flash?.notes.map((n) => n.code)).toContain("inverted-span");
    const late = foreshadowTrackFor(analysis, "late");
    expect(late?.notes.map((n) => n.code)).toEqual([
      "open-committed", "committed-without-payoff-note",
      "late-committed-plant",
    ]);
  });

  it("duplicate names and closing resolution clusters are noted", () => {
    const threads = [
      thread({ id: "a", name: "The key" }),
      thread({ id: "b", name: "the  key" }),
      thread({ id: "c", name: "The door" }),
    ];
    const marks = [
      mark("a", "s1", { role: "plant" }),
      mark("b", "s1", { role: "plant" }),
      mark("c", "s2", { role: "plant" }),
      mark("a", "s7", { role: "payoff" }),
      mark("b", "s8", { role: "payoff" }),
      mark("c", "s9", { role: "subvert" }),
    ];
    const analysis = analyzeForeshadowing(threads, marks, sections9());
    expect(analysis.notes.map((n) => n.code)).toContain("duplicate-name");
    expect(analysis.notes.map((n) => n.code))
      .toContain("resolutions-cluster-closing");
    expect(analysis.resolutionClusterSectionIds).toEqual([]);
    const identical = analysis.cooccurrence.find(
      (c) => c.threadAId === "a" && c.threadBId === "b");
    expect(identical?.relation).toBe("overlap");
    expect(identical?.sharedSectionIds).toEqual(["s1"]);
  });

  it("plant/resolution sharing a section is surfaced in co-occurrence", () => {
    const threads = [
      thread({ id: "a", name: "A" }), thread({ id: "b", name: "B" }),
    ];
    const marks = [
      mark("a", "s1", { role: "plant" }),
      mark("a", "s5", { role: "payoff" }),
      mark("b", "s5", { role: "plant" }),
      mark("b", "s9", { role: "payoff" }),
    ];
    const analysis = analyzeForeshadowing(threads, marks, sections9());
    expect(analysis.cooccurrence).toHaveLength(1);
    expect(analysis.cooccurrence[0]?.plantResolutionSharedSectionIds)
      .toEqual(["s5"]);
    expect(analysis.cooccurrence[0]?.relation).toBe("overlap");
  });

  it("sections adapter preserves order and drops junk", () => {
    expect(foreshadowSectionsFromSections([
      { id: "n2", title: "Two", extra: true },
      { title: "junk" },
      { id: "n1", wordCount: 40 },
    ]).map((s) => s.id)).toEqual(["n2", "n1"]);
  });

  it("single-section document: same-section plant and payoff", () => {
    const analysis = analyzeForeshadowing(
      [thread({ id: "joke", name: "The joke", kind: "dialogue" })],
      [mark("joke", "only", { role: "plant", visibility: 3 }),
        mark("joke", "only", { role: "payoff", visibility: 3 })],
      [{ id: "only", title: "", chapterId: "", kind: "", wordCount: 50 }]);
    const joke = foreshadowTrackFor(analysis, "joke");
    expect(joke?.state).toBe("paid");
    expect(joke?.shape).toBe("immediate");
    expect(joke?.spanSections).toBe(0);
    expect(joke?.spanShare).toBe(0);
    expect(joke?.spanWords).toBe(0);
    expect(joke?.sectionCount).toBe(1);
    expect(joke?.visibilityDirection).toBe("flat");
    expect(analysis.coverage).toBe(1);
  });
});

describe("snapshot comparison", () => {
  it("diffs mark counts, states, shapes, spans, added/removed", () => {
    const before = analyzeForeshadowing(
      fixtureThreads(), fixtureMarks(), sections9());
    const afterThreads = fixtureThreads()
      .filter((t) => t.id !== "seedling")
      .concat(thread({ id: "new", name: "New seed", kind: "dream" }));
    const afterMarks = [...fixtureMarks(),
      mark("warning", "s9", { role: "payoff", visibility: 3 }),
      mark("new", "s1", { role: "plant" })];
    const after = analyzeForeshadowing(afterThreads, afterMarks, sections9());
    const comparison = compareForeshadowAnalyses(before, after);
    expect(comparison.addedThreadIds).toEqual(["new"]);
    expect(comparison.removedThreadIds).toEqual(["seedling"]);
    expect(comparison.markCountBefore).toBe(13);
    expect(comparison.markCountAfter).toBe(15);
    expect(comparison.openCountBefore).toBe(2);
    expect(comparison.openCountAfter).toBe(2);
    expect(comparison.sectionCountBefore).toBe(9);
    const warning = comparison.deltas.find((d) => d.threadId === "warning");
    expect(warning).toMatchObject({
      markCountBefore: 3, markCountAfter: 4, markCountDelta: 1,
      stateBefore: "planted-open", stateAfter: "paid", stateChanged: true,
      shapeBefore: "unpaid", shapeAfter: "bookended", shapeChanged: true,
      spanBefore: null, spanAfter: 7,
    });
    expect(comparison.deltas[0]?.threadId).toBe("warning");
    const key = comparison.deltas.find((d) => d.threadId === "key");
    expect(key?.stateChanged).toBe(false);
    expect(key?.spanBefore).toBe(8);
    expect(key?.spanAfter).toBe(8);
  });
});
