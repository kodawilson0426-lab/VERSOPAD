// Wave23 lane3 — ending depth (descriptive). Pure model only:
// writer-declared ending candidates, writer-tagged closing beats
// (confrontation/choice/revelation/turn/false-ending/resolution/
// aftermath/coda/epilogue/final-image/final-line/stinger),
// closure/tone/status/scope, presence, weight, state/shape/span/
// tail/trailing derivations, co-occurrence, concentration.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENDING_RETURN_ABSENT_SECTIONS,
  DEFAULT_ENDING_TRAILING_SECTIONS,
  ENDING_BEAT_ROLES, ENDING_BEAT_ROLE_DEFS, ENDING_CANDIDATE_STATUSES,
  ENDING_CANDIDATE_STATUS_DEFS, ENDING_CLOSURE_KINDS,
  ENDING_CLOSURE_KIND_DEFS, ENDING_DECLARED_FIELDS,
  ENDING_DERIVED_STATES, ENDING_DERIVED_STATE_DEFS, ENDING_LANDING_ROLES,
  ENDING_PRESENCES, ENDING_PRESENCE_DEFS, ENDING_SCOPES,
  ENDING_SCOPE_DEFS, ENDING_SEGMENTS, ENDING_SHAPES, ENDING_SHAPE_DEFS,
  ENDING_TAIL_ROLES, ENDING_TONES, ENDING_TONE_DEFS, ENDING_TURN_ROLES,
  ENDING_WEIGHTS, ENDING_WEIGHT_DEFS, MAX_ENDING_CANDIDATES,
  MAX_ENDING_LINKS, analyzeEndings, buildEndingDepthReport,
  chooseEndingCandidate, clampEndingWeight, classifyEndingShape,
  compareEndingAnalyses, deriveEndingState, endingBeatFor,
  endingBeatKey, endingBeatRoleById, endingBeatsForCandidate,
  endingBeatsForSection, endingCandidateById,
  endingCandidateStatusById, endingClosureKindById,
  endingConcentration, endingDeclaredFields, endingDerivedStateById,
  endingGroupProfiles, endingNameKey, endingPresenceById,
  endingScopeById, endingScopeKey, endingSectionsFromSections,
  endingSegmentOf, endingShapeById, endingToneById, endingTrackFor,
  pruneEndingBeats, removeEndingBeat, removeEndingCandidate,
  sanitizeEndingBeat, sanitizeEndingBeats, sanitizeEndingCandidate,
  sanitizeEndingCandidates, sanitizeEndingSection,
  sanitizeEndingSections, searchEndingCandidates,
  setEndingCandidateStatus, upsertEndingBeat, upsertEndingCandidate,
  type EndingBeat, type EndingCandidate, type EndingSectionRef,
} from "../src/story/endingDepth";

const candidate = (
  partial: Partial<EndingCandidate> & { id: string; name: string },
): EndingCandidate =>
  sanitizeEndingCandidate(partial) as EndingCandidate;

const sections9 = (): EndingSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  candidateId: string, sectionId: string,
  partial: Partial<EndingBeat> = {},
): EndingBeat =>
  sanitizeEndingBeat({ candidateId, sectionId, ...partial }) as EndingBeat;

// harbour: chosen document ending; false ending s6, confrontation
// s7, choice s8, resolution + final image s9 (terminal, landed).
// ferry: alternate cliffhanger; turn s8, final line s9
// (terminal-compact, landed). letter: alternate storyline ending;
// revelation s5, aftermath s7, epilogue s8 (tail without landing,
// near-terminal). saga: drafting, turn s1, choice s4, resolution
// s6 (scattered, landed). loop: planned character ending, declared
// final line, no beats. old: discarded/archived, resolution s3.
const fixtureCandidates = (): EndingCandidate[] => [
  candidate({
    id: "harbour", name: "The harbour at dawn", closureKind: "closed",
    tone: "bittersweet", status: "chosen", scope: "document",
    finalQuestion: "Will Mara stay?",
    closingImage: "Mara unties the ferry herself.",
    finalLine: "Then we sail at dawn.",
    whatChanges: "Mara chooses the harbour over the road.",
    whatRemainsOpen: "Whether her brother forgives her.",
    intendedFeeling: "Earned calm.",
    notes: "Keep the brother unresolved.",
    linkedCharacterIds: ["mara"], linkedForeshadowIds: ["brass-key"],
    finalVoiceId: "mara",
  }),
  candidate({
    id: "ferry", name: "The ferry leaves without her",
    closureKind: "cliffhanger", tone: "unsettling",
    status: "alternate", scope: "document",
    finalQuestion: "Who is standing on the deck?",
    sceneVoiceAlternateId: "alt-ferry",
  }),
  candidate({
    id: "letter", name: "She doesn't open the letter",
    closureKind: "ambiguous", tone: "quiet", status: "alternate",
    scope: "storyline", scopeLabel: "Mara",
    whatRemainsOpen: "What the letter says.",
  }),
  candidate({
    id: "saga", name: "The long settling", closureKind: "open",
    tone: "hopeful", status: "drafting", scope: "document",
  }),
  candidate({
    id: "loop", name: "Back at the boathouse",
    closureKind: "circular", tone: "hopeful", status: "planned",
    scope: "character", scopeLabel: "Mara",
    finalLine: "Same key. Different hand.",
  }),
  candidate({
    id: "old", name: "The first map burns", closureKind: "closed",
    tone: "tragic", status: "discarded", scope: "document",
    archived: true,
  }),
];

const fixtureBeats = (): EndingBeat[] => [
  beat("harbour", "s6", { role: "false-ending", weight: 2 }),
  beat("harbour", "s7",
    { role: "confrontation", weight: 3, presence: "on-page" }),
  beat("harbour", "s8", { role: "choice", weight: 3 }),
  beat("harbour", "s9", { role: "resolution", weight: 3 }),
  beat("harbour", "s9", { role: "final-image", weight: 2 }),
  beat("ferry", "s8", { role: "turn", weight: 2 }),
  beat("ferry", "s9",
    { role: "final-line", weight: 2, presence: "implied" }),
  beat("letter", "s5", { role: "revelation", weight: 2 }),
  beat("letter", "s7",
    { role: "aftermath", weight: 1, presence: "reported" }),
  beat("letter", "s8", { role: "epilogue", weight: 1 }),
  beat("saga", "s1", { role: "turn", weight: 2 }),
  beat("saga", "s4", { role: "choice", weight: 2 }),
  beat("saga", "s6", { role: "resolution", weight: 2 }),
  beat("old", "s3", { role: "resolution", weight: 3 }),
];

describe("vocabularies", () => {
  it("defs cover every vocab id exactly once", () => {
    const pairs = [
      [ENDING_CLOSURE_KINDS, ENDING_CLOSURE_KIND_DEFS],
      [ENDING_TONES, ENDING_TONE_DEFS],
      [ENDING_CANDIDATE_STATUSES, ENDING_CANDIDATE_STATUS_DEFS],
      [ENDING_SCOPES, ENDING_SCOPE_DEFS],
      [ENDING_BEAT_ROLES, ENDING_BEAT_ROLE_DEFS],
      [ENDING_PRESENCES, ENDING_PRESENCE_DEFS],
      [ENDING_DERIVED_STATES, ENDING_DERIVED_STATE_DEFS],
      [ENDING_SHAPES, ENDING_SHAPE_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id).sort()).toEqual([...ids].sort());
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(ENDING_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...ENDING_WEIGHTS]);
    expect(ENDING_SEGMENTS).toEqual(["opening", "middle", "closing"]);
  });

  it("role groups partition the named roles", () => {
    const grouped = [
      ...ENDING_TURN_ROLES, ...ENDING_LANDING_ROLES,
      ...ENDING_TAIL_ROLES,
    ];
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped, "unspecified"].sort())
      .toEqual([...ENDING_BEAT_ROLES].sort());
  });

  it("byId lookups hit and miss", () => {
    expect(endingClosureKindById("cliffhanger")?.name).toBe("Cliffhanger");
    expect(endingToneById("bittersweet")?.name).toBe("Bittersweet");
    expect(endingCandidateStatusById("chosen")?.name).toBe("Chosen");
    expect(endingScopeById("song")?.name).toBe("Song");
    expect(endingBeatRoleById("stinger")?.name).toBe("Stinger");
    expect(endingPresenceById("off-page")?.name).toBe("Off page");
    expect(endingDerivedStateById("landed-with-tail")?.name)
      .toBe("Landed with tail");
    expect(endingShapeById("terminal-compact")?.name)
      .toBe("Terminal, compact");
    expect(endingClosureKindById("nope")).toBeNull();
    expect(endingToneById("")).toBeNull();
    expect(endingBeatRoleById("payoff")).toBeNull();
    expect(endingShapeById("bookended")).toBeNull();
  });

  it("clampEndingWeight accepts only 1..3 integers", () => {
    expect(clampEndingWeight(1)).toBe(1);
    expect(clampEndingWeight(3.9)).toBe(3);
    expect(clampEndingWeight(0)).toBeNull();
    expect(clampEndingWeight(4)).toBeNull();
    expect(clampEndingWeight("2")).toBeNull();
    expect(clampEndingWeight(Number.NaN)).toBeNull();
  });

  it("defaults are the documented thresholds", () => {
    expect(DEFAULT_ENDING_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_ENDING_TRAILING_SECTIONS).toBe(2);
    expect(MAX_ENDING_CANDIDATES).toBe(200);
    expect(MAX_ENDING_LINKS).toBe(50);
  });
});

describe("sanitizeEndingCandidate", () => {
  it("rejects junk and missing id/name", () => {
    expect(sanitizeEndingCandidate(null)).toBeNull();
    expect(sanitizeEndingCandidate("x")).toBeNull();
    expect(sanitizeEndingCandidate({ name: "A" })).toBeNull();
    expect(sanitizeEndingCandidate({ id: "a" })).toBeNull();
    expect(sanitizeEndingCandidate({ id: "  ", name: "A" })).toBeNull();
  });

  it("defaults vocab to unspecified and cleans text/links", () => {
    const c = sanitizeEndingCandidate({
      id: " a ", name: "  The   End ", closureKind: "bogus",
      tone: "quiet", status: 7, scope: "document",
      scopeLabel: "  Mara   arc ",
      finalLine: "  Last   words. ",
      linkedCharacterIds: ["mara", "mara", "", 3, " tom "],
      finalVoiceId: "  ", sceneVoiceAlternateId: "alt-1",
      archived: "yes", createdAt: -5, updatedAt: 12.9,
    }) as EndingCandidate;
    expect(c.id).toBe("a");
    expect(c.name).toBe("The End");
    expect(c.closureKind).toBe("unspecified");
    expect(c.tone).toBe("quiet");
    expect(c.status).toBe("unspecified");
    expect(c.scope).toBe("document");
    expect(c.scopeLabel).toBe("Mara arc");
    expect(c.finalLine).toBe("Last words.");
    expect(c.linkedCharacterIds).toEqual(["mara", "tom"]);
    expect(c.finalVoiceId).toBeNull();
    expect(c.sceneVoiceAlternateId).toBe("alt-1");
    expect(c.archived).toBe(false);
    expect(c.createdAt).toBe(0);
    expect(c.updatedAt).toBe(12);
  });

  it("caps link lists", () => {
    const c = candidate({
      id: "a", name: "A",
      linkedThemeIds: Array.from(
        { length: MAX_ENDING_LINKS + 5 }, (_, i) => `t${i}`),
    });
    expect(c.linkedThemeIds).toHaveLength(MAX_ENDING_LINKS);
  });

  it("list sanitize: later duplicate wins, junk dropped, capped", () => {
    const list = sanitizeEndingCandidates([
      { id: "a", name: "First" }, null, { id: "b", name: "Bee" },
      { id: "a", name: "Second" },
    ]);
    expect(list.map((c) => [c.id, c.name]))
      .toEqual([["b", "Bee"], ["a", "Second"]]);
    expect(sanitizeEndingCandidates("nope")).toEqual([]);
    const many = sanitizeEndingCandidates(Array.from(
      { length: MAX_ENDING_CANDIDATES + 3 },
      (_, i) => ({ id: `c${i}`, name: `C${i}` })));
    expect(many).toHaveLength(MAX_ENDING_CANDIDATES);
  });
});

describe("candidate CRUD", () => {
  it("upsert appends, replaces in place at end, never mutates", () => {
    const base = fixtureCandidates();
    const added = upsertEndingCandidate(
      base, { id: "new", name: "New ending" });
    expect(added.ok).toBe(true);
    expect(added.candidates).toHaveLength(base.length + 1);
    expect(base).toHaveLength(6);
    const replaced = upsertEndingCandidate(
      added.candidates, { id: "harbour", name: "Renamed" });
    expect(replaced.candidates[replaced.candidates.length - 1]?.name)
      .toBe("Renamed");
    expect(replaced.candidates).toHaveLength(added.candidates.length);
    const bad = upsertEndingCandidate(base, { id: "x" });
    expect(bad.ok).toBe(false);
    expect(bad.candidates).toEqual(base);
    expect(bad.candidates).not.toBe(base);
  });

  it("remove and byId", () => {
    const base = fixtureCandidates();
    expect(endingCandidateById(base, "ferry")?.tone).toBe("unsettling");
    expect(endingCandidateById(base, "nope")).toBeNull();
    expect(removeEndingCandidate(base, "ferry")
      .some((c) => c.id === "ferry")).toBe(false);
    expect(removeEndingCandidate(base, "nope")).toHaveLength(6);
  });

  it("choose demotes same-scope chosen only, un-archives target", () => {
    const base = [
      candidate({ id: "a", name: "A", status: "chosen",
        scope: "document" }),
      candidate({ id: "b", name: "B", status: "alternate",
        scope: "document", archived: true }),
      candidate({ id: "c", name: "C", status: "chosen",
        scope: "character", scopeLabel: "Mara" }),
      candidate({ id: "d", name: "D", status: "chosen",
        scope: "character", scopeLabel: "Tom" }),
    ];
    const result = chooseEndingCandidate(base, "b");
    expect(result.ok).toBe(true);
    expect(result.demotedIds).toEqual(["a"]);
    const byId = new Map(result.candidates.map((c) => [c.id, c]));
    expect(byId.get("b")?.status).toBe("chosen");
    expect(byId.get("b")?.archived).toBe(false);
    expect(byId.get("a")?.status).toBe("alternate");
    expect(byId.get("c")?.status).toBe("chosen");
    expect(byId.get("d")?.status).toBe("chosen");
    expect(base[0]?.status).toBe("chosen");
    const missing = chooseEndingCandidate(base, "nope");
    expect(missing.ok).toBe(false);
    expect(missing.demotedIds).toEqual([]);
  });

  it("scope key normalises label case and spacing", () => {
    expect(endingScopeKey({ scope: "character", scopeLabel: " Mara " }))
      .toBe(endingScopeKey({ scope: "character", scopeLabel: "mara" }));
    expect(endingScopeKey({ scope: "document", scopeLabel: "" }))
      .not.toBe(endingScopeKey({ scope: "storyline", scopeLabel: "" }));
    expect(endingNameKey("  The   End ")).toBe("the end");
  });

  it("setEndingCandidateStatus routes chosen through demotion", () => {
    const base = fixtureCandidates();
    const promoted = setEndingCandidateStatus(base, "ferry", "chosen");
    expect(promoted.demotedIds).toEqual(["harbour"]);
    const discarded = setEndingCandidateStatus(
      promoted.candidates, "ferry", "discarded");
    expect(discarded.ok).toBe(true);
    expect(endingCandidateById(discarded.candidates, "ferry")?.status)
      .toBe("discarded");
    expect(setEndingCandidateStatus(base, "nope", "drafting").ok)
      .toBe(false);
    expect(setEndingCandidateStatus(
      base, "ferry", "bogus" as never).ok).toBe(false);
  });

  it("declared fields checklist", () => {
    const [harbour] = fixtureCandidates();
    const full = endingDeclaredFields(harbour as EndingCandidate);
    expect(full.declared).toEqual([...ENDING_DECLARED_FIELDS]);
    expect(full.missing).toEqual([]);
    const bare = endingDeclaredFields(candidate({ id: "x", name: "X" }));
    expect(bare.declared).toEqual([]);
    expect(bare.missing).toEqual([...ENDING_DECLARED_FIELDS]);
    const linkedOnly = endingDeclaredFields(candidate({
      id: "y", name: "Y", sceneVoiceAlternateId: "alt",
    }));
    expect(linkedOnly.declared).toEqual(["links"]);
  });

  it("search covers declared text, empty query returns all", () => {
    const base = fixtureCandidates();
    expect(searchEndingCandidates(base, ""))
      .toHaveLength(base.length);
    expect(searchEndingCandidates(base, "LETTER")
      .map((c) => c.id)).toEqual(["letter"]);
    expect(searchEndingCandidates(base, "sail at dawn")
      .map((c) => c.id)).toEqual(["harbour"]);
    expect(searchEndingCandidates(base, "mara")
      .map((c) => c.id)).toContain("letter");
    expect(searchEndingCandidates(base, "zzz")).toEqual([]);
  });
});

describe("sections and beats", () => {
  it("sanitize sections: first duplicate wins, dropped counted", () => {
    const result = sanitizeEndingSections([
      { id: "s1", title: "One", chapterId: "ch1", kind: "scene",
        wordCount: 50 },
      { id: "s1", title: "Dupe" },
      { title: "No id" },
      "junk",
      { id: "s2", wordCount: -1 },
    ]);
    expect(result.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(result.sections[0]?.title).toBe("One");
    expect(result.sections[1]?.wordCount).toBeNull();
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(2);
    expect(sanitizeEndingSections(null))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
    expect(sanitizeEndingSection({ id: " " })).toBeNull();
    expect(endingSectionsFromSections([{ id: "x", extra: 1 }])[0]?.id)
      .toBe("x");
  });

  it("segmentOf splits by thirds", () => {
    expect(endingSegmentOf(0, 9)).toBe(0);
    expect(endingSegmentOf(2, 9)).toBe(0);
    expect(endingSegmentOf(3, 9)).toBe(1);
    expect(endingSegmentOf(6, 9)).toBe(2);
    expect(endingSegmentOf(8, 9)).toBe(2);
    expect(endingSegmentOf(0, 0)).toBe(0);
    expect(endingSegmentOf(5, 1)).toBe(2);
  });

  it("sanitize beats: defaults and rejection", () => {
    expect(sanitizeEndingBeat(null)).toBeNull();
    expect(sanitizeEndingBeat({ candidateId: "a" })).toBeNull();
    const b = sanitizeEndingBeat({
      candidateId: "a", sectionId: "s1", role: "bogus",
      presence: "reported", weight: 9, note: "  hi   there ",
    }) as EndingBeat;
    expect(b.role).toBe("unspecified");
    expect(b.presence).toBe("reported");
    expect(b.weight).toBe(2);
    expect(b.note).toBe("hi there");
  });

  it("beat list dedupe, upsert, remove, lookups, prune", () => {
    const list = sanitizeEndingBeats([
      { candidateId: "a", sectionId: "s1", role: "turn", weight: 1 },
      { candidateId: "a", sectionId: "s1", role: "turn", weight: 3 },
      { candidateId: "a", sectionId: "s1", role: "resolution" },
      "junk",
    ]);
    expect(list).toHaveLength(2);
    expect(list[0]?.weight).toBe(3);
    expect(endingBeatKey("a", "s1", "turn")).toBe("a\ns1\nturn");
    const upserted = upsertEndingBeat(list, {
      candidateId: "a", sectionId: "s1", role: "turn", weight: 2,
    });
    expect(upserted.ok).toBe(true);
    expect(upserted.beats).toHaveLength(2);
    expect(upsertEndingBeat(list, { candidateId: "a" }).ok).toBe(false);
    expect(endingBeatFor(list, "a", "s1", "resolution")?.role)
      .toBe("resolution");
    expect(endingBeatFor(list, "a", "s2", "turn")).toBeNull();
    expect(endingBeatsForCandidate(list, "a")).toHaveLength(2);
    expect(endingBeatsForSection(list, "s1")).toHaveLength(2);
    expect(removeEndingBeat(list, "a", "s1", "turn")).toHaveLength(1);

    const pruned = pruneEndingBeats(
      [...list, beat("ghost", "s1"), beat("a", "nowhere")],
      [candidate({ id: "a", name: "A" })],
      sections9());
    expect(pruned.beats).toHaveLength(2);
    expect(pruned.dropped.map((b) => b.candidateId))
      .toEqual(["ghost", "a"]);
  });
});

describe("deriveEndingState", () => {
  it("reads state off role groups", () => {
    const s = (hasTurn: boolean, hasLanding: boolean,
      hasTail: boolean, beatCount = 1) =>
      deriveEndingState({ hasTurn, hasLanding, hasTail, beatCount });
    expect(s(false, false, false, 0)).toBe("unplaced");
    expect(s(false, false, false)).toBe("touched");
    expect(s(true, false, false)).toBe("turned-unlanded");
    expect(s(true, false, true)).toBe("tail-without-landing");
    expect(s(false, false, true)).toBe("tail-without-landing");
    expect(s(true, true, false)).toBe("landed");
    expect(s(false, true, true)).toBe("landed-with-tail");
  });
});

describe("classifyEndingShape", () => {
  const shape = (beatIndices: number[], sectionCount = 9) =>
    classifyEndingShape({ sectionCount, beatIndices });
  it("classifies by documented precedence", () => {
    expect(shape([])).toBe("unplaced");
    expect(shape([0], 0)).toBe("unplaced");
    expect(shape([7, 8])).toBe("terminal-compact");
    expect(shape([8])).toBe("terminal-compact");
    expect(shape([5, 8])).toBe("terminal");
    expect(shape([0, 8])).toBe("terminal");
    expect(shape([6])).toBe("near-terminal");
    expect(shape([0, 4, 5])).toBe("scattered");
    expect(shape([1, 2])).toBe("opening");
    expect(shape([3, 4])).toBe("mid-document");
    expect(shape([5], 12)).toBe("mid-document");
    expect(shape([8], 12)).toBe("closing");
    expect(shape([0], 1)).toBe("terminal-compact");
  });
});

describe("analyzeEndings fixture", () => {
  const analysis = analyzeEndings(
    fixtureCandidates(), fixtureBeats(), sections9());

  it("portfolio counts and id lists", () => {
    expect(analysis.candidateCount).toBe(6);
    expect(analysis.activeCandidateCount).toBe(5);
    expect(analysis.archivedCandidateCount).toBe(1);
    expect(analysis.sectionCount).toBe(9);
    expect(analysis.beatCount).toBe(14);
    expect(analysis.danglingBeatCount).toBe(0);
    expect(analysis.taggedSectionCount).toBe(8);
    expect(analysis.coverage).toBeCloseTo(8 / 9, 4);
    expect(analysis.chosenCandidateIds).toEqual(["harbour"]);
    expect(analysis.alternateCandidateIds).toEqual(["ferry", "letter"]);
    expect(analysis.landedCandidateIds)
      .toEqual(["harbour", "ferry", "saga", "old"]);
    expect(analysis.unlandedChosenIds).toEqual([]);
    expect(analysis.terminalCandidateIds).toEqual(["harbour", "ferry"]);
    expect(analysis.finalSectionCandidateIds)
      .toEqual(["ferry", "harbour"]);
    expect(analysis.chosenLastLandingIndex).toBe(8);
    expect(analysis.trailingAfterChosenLanding).toBe(0);
  });

  it("harbour track derivations", () => {
    const t = endingTrackFor(analysis, "harbour") as NonNullable<
      ReturnType<typeof endingTrackFor>>;
    expect(t.state).toBe("landed");
    expect(t.shape).toBe("terminal");
    expect(t.statusMismatch).toBe(false);
    expect(t.beatCount).toBe(5);
    expect(t.sectionCount).toBe(4);
    expect(t.coverage).toBeCloseTo(4 / 9, 4);
    expect(t.turnCount).toBe(3);
    expect(t.landingCount).toBe(2);
    expect(t.tailCount).toBe(0);
    expect(t.falseEndingCount).toBe(1);
    expect(t.firstTurnIndex).toBe(5);
    expect(t.firstLandingIndex).toBe(8);
    expect(t.firstLandingPosition).toBe(1);
    expect(t.turnToLandingSections).toBe(3);
    expect(t.turnToLandingShare).toBeCloseTo(3 / 8, 4);
    expect(t.turnToLandingWords).toBe(300);
    expect(t.tailSections).toBe(0);
    expect(t.beatsAfterLanding).toBe(0);
    expect(t.finalBeatRole).toBe("final-image");
    expect(t.sectionsBeforeFirstBeat).toBe(5);
    expect(t.sectionsAfterLastBeat).toBe(0);
    expect(t.longestGap).toBe(0);
    expect(t.runs).toEqual([{ startIndex: 5, endIndex: 8, length: 4 }]);
    expect(t.returns).toEqual([]);
    expect(t.meanWeight).toBe(2.6);
    expect(t.maxWeight).toBe(3);
    expect(t.landingWeight).toBe(3);
    expect(t.weightDirection).toBe("mixed");
    expect(t.segments.map((s) => s.beatCount)).toEqual([0, 1, 4]);
    expect(t.notes.map((n) => n.code)).toContain(
      "final-line-declared-unplaced");
  });

  it("ferry, letter, saga, loop, old tracks", () => {
    const ferry = endingTrackFor(analysis, "ferry");
    expect(ferry?.state).toBe("landed");
    expect(ferry?.shape).toBe("terminal-compact");
    expect(ferry?.turnToLandingSections).toBe(1);
    expect(ferry?.finalBeatRole).toBe("final-line");
    expect(ferry?.presenceMix.map((m) => m.id))
      .toContain("implied");

    const letter = endingTrackFor(analysis, "letter");
    expect(letter?.state).toBe("tail-without-landing");
    expect(letter?.shape).toBe("near-terminal");
    expect(letter?.turnToLandingSections).toBeNull();
    expect(letter?.tailSections).toBeNull();
    expect(letter?.sectionsAfterLastBeat).toBe(1);
    expect(letter?.longestGap).toBe(1);
    expect(letter?.notes.map((n) => n.code))
      .toContain("tail-without-landing");

    const saga = endingTrackFor(analysis, "saga");
    expect(saga?.state).toBe("landed");
    expect(saga?.shape).toBe("scattered");
    expect(saga?.turnToLandingSections).toBe(5);
    expect(saga?.returns).toEqual([
      { sectionIndex: 3, sectionId: "s4", absentSections: 2 },
    ]);
    expect(saga?.longestGap).toBe(2);
    expect(saga?.weightDirection).toBe("flat");

    const loop = endingTrackFor(analysis, "loop");
    expect(loop?.state).toBe("unplaced");
    expect(loop?.shape).toBe("unplaced");
    expect(loop?.beatCount).toBe(0);
    expect(loop?.meanWeight).toBeNull();
    expect(loop?.weightDirection).toBe("none");
    expect(loop?.notes.map((n) => n.code)).toEqual([
      "final-line-declared-unplaced",
    ]);

    const old = endingTrackFor(analysis, "old");
    expect(old?.state).toBe("landed");
    expect(old?.shape).toBe("opening");
    expect(old?.sectionsAfterLastBeat).toBe(6);
    expect(old?.notes.map((n) => n.code))
      .toContain("discarded-but-landed");
    expect(endingTrackFor(analysis, "nope")).toBeNull();
  });

  it("mixes, segments, spans, concentration", () => {
    expect(analysis.statusMix[0]).toEqual(
      { id: "alternate", count: 2, share: round4(2 / 6) });
    expect(analysis.closureKindMix.find((m) => m.id === "closed")?.count)
      .toBe(2);
    expect(analysis.stateMix.find((m) => m.id === "landed")?.count)
      .toBe(4);
    expect(analysis.shapeMix.find((m) => m.id === "unplaced")?.count)
      .toBe(1);
    expect(analysis.roleMix.find((m) => m.id === "resolution")?.count)
      .toBe(3);
    expect(analysis.segmentTotals.map((s) => s.beatCount))
      .toEqual([2, 4, 8]);
    expect(analysis.segmentTotals[2]?.landingCount).toBe(3);
    expect(analysis.spanStats.spans).toEqual([1, 3, 5]);
    expect(analysis.spanStats.medianSpan).toBe(3);
    expect(analysis.spanStats.meanSpan).toBe(3);
    expect(analysis.concentration.topCandidateId).toBe("harbour");
    expect(analysis.concentration.topShare).toBeCloseTo(5 / 14, 4);
    expect(analysis.concentration.beatenCandidateCount).toBe(5);
    expect(analysis.concentration.effectiveCandidateCount)
      .toBeGreaterThan(4);
    expect(analysis.concentration.effectiveCandidateCount)
      .toBeLessThanOrEqual(5);
  });

  it("section profiles and co-occurrence", () => {
    const s9 = analysis.sectionProfiles[8];
    expect(s9?.candidateIds).toEqual(["ferry", "harbour"]);
    expect(s9?.landingCandidateIds).toEqual(["ferry", "harbour"]);
    expect(s9?.segment).toBe("closing");
    expect(analysis.sectionProfiles[1]?.beatCount).toBe(0);
    const pair = analysis.cooccurrence.find((c) =>
      c.candidateAId === "harbour" && c.candidateBId === "ferry");
    expect(pair?.sharedSectionIds).toEqual(["s8", "s9"]);
    expect(pair?.relation).toBe("superset");
    expect(pair?.jaccard).toBe(0.5);
    expect(pair?.landingSharedSectionIds).toEqual(["s9"]);
    expect(pair?.turnLandingSharedSectionIds).toEqual([]);
    const sagaLetter = analysis.cooccurrence.find((c) =>
      [c.candidateAId, c.candidateBId].includes("saga") &&
      [c.candidateAId, c.candidateBId].includes("letter"));
    expect(sagaLetter).toBeUndefined();
  });

  it("no portfolio notes fire on the clean fixture", () => {
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).not.toContain("no-chosen-candidate");
    expect(codes).not.toContain("multiple-chosen-same-scope");
    expect(codes).not.toContain("dangling-beat");
    expect(codes).not.toContain("duplicate-name");
  });
});

const round4 = (n: number): number => Math.round(n * 10000) / 10000;

describe("analyzeEndings edge cases", () => {
  it("empty inputs", () => {
    const a = analyzeEndings([], [], []);
    expect(a.candidateCount).toBe(0);
    expect(a.coverage).toBe(0);
    expect(a.chosenLastLandingIndex).toBeNull();
    expect(a.trailingAfterChosenLanding).toBeNull();
    expect(a.spanStats.medianSpan).toBeNull();
    expect(a.concentration).toEqual({
      entropy: 0, effectiveCandidateCount: 0, topCandidateId: null,
      topShare: 0, beatenCandidateCount: 0,
    });
    expect(a.notes).toEqual([]);
    expect(endingConcentration([]).effectiveCandidateCount).toBe(0);
  });

  it("dangling and duplicate beats", () => {
    const a = analyzeEndings(
      [candidate({ id: "a", name: "A", status: "drafting" })],
      [beat("a", "s1", { role: "turn" }),
        beat("a", "s1", { role: "turn", weight: 3 }),
        beat("ghost", "s1"), beat("a", "nowhere")],
      sections9());
    expect(a.beatCount).toBe(1);
    expect(a.danglingBeatCount).toBe(2);
    expect(a.notes.filter((n) => n.code === "dangling-beat"))
      .toHaveLength(2);
    expect(a.notes.find((n) => n.code === "dangling-beat")?.severity)
      .toBe("warn");
    expect(a.notes.map((n) => n.code))
      .toContain("no-chosen-candidate");
  });

  it("chosen but unlanded, trailing overhang, multiple chosen", () => {
    const candidates = [
      candidate({ id: "a", name: "Same", status: "chosen",
        scope: "document", closureKind: "closed" }),
      candidate({ id: "b", name: "same", status: "chosen",
        scope: "document" }),
      candidate({ id: "c", name: "Other scope", status: "chosen",
        scope: "character", scopeLabel: "Mara" }),
    ];
    const a = analyzeEndings(candidates, [
      beat("a", "s2", { role: "turn" }),
      beat("c", "s9", { role: "resolution" }),
    ], sections9());
    expect(a.unlandedChosenIds).toEqual(["a", "b"]);
    expect(a.chosenLastLandingIndex).toBe(8);
    const codes = a.notes.map((n) => n.code);
    expect(codes).toContain("multiple-chosen-same-scope");
    expect(codes).toContain("duplicate-name");
    expect(codes).toContain("status-mismatch");
    expect(codes).toContain("closed-without-landing");
    expect(codes).toContain("unplaced-candidate");
    const trackA = endingTrackFor(a, "a");
    expect(trackA?.statusMismatch).toBe(true);
    // Trailing note needs a landed chosen ending ending early.
    const early = analyzeEndings(
      [candidate({ id: "e", name: "Early", status: "chosen",
        scope: "document" })],
      [beat("e", "s3", { role: "resolution" })],
      sections9());
    expect(early.trailingAfterChosenLanding).toBe(6);
    expect(early.notes.map((n) => n.code))
      .toContain("chosen-trailing-sections");
    const relaxed = analyzeEndings(
      [candidate({ id: "e", name: "Early", status: "chosen",
        scope: "document" })],
      [beat("e", "s3", { role: "resolution" })],
      sections9(), { trailingSections: 99 });
    expect(relaxed.notes.map((n) => n.code))
      .not.toContain("chosen-trailing-sections");
  });

  it("planned but landed is a mismatch; tail/order notes fire", () => {
    const a = analyzeEndings(
      [candidate({ id: "p", name: "Planned", status: "planned" }),
        candidate({ id: "x", name: "Messy", status: "drafting",
          closureKind: "cliffhanger" })],
      [beat("p", "s9", { role: "final-line" }),
        beat("x", "s2", { role: "epilogue" }),
        beat("x", "s3", { role: "final-line" }),
        beat("x", "s4", { role: "final-line" }),
        beat("x", "s5", { role: "false-ending" }),
        beat("x", "s6", { role: "aftermath" })],
      sections9());
    expect(endingTrackFor(a, "p")?.statusMismatch).toBe(true);
    const x = endingTrackFor(a, "x");
    expect(x?.state).toBe("landed-with-tail");
    expect(x?.beatsAfterFinalLine).toBe(3);
    expect(x?.falseEndingsAfterLanding).toBe(1);
    expect(x?.tailSections).toBe(3);
    const codes = x?.notes.map((n) => n.code) ?? [];
    expect(codes).toContain("tail-before-landing");
    expect(codes).toContain("beats-after-final-line");
    expect(codes).toContain("false-ending-after-landing");
    expect(codes).toContain("multiple-final-lines");
    expect(codes).toContain("cliffhanger-with-tail");
  });

  it("word spans need every section counted", () => {
    const sections = sections9();
    (sections[0] as EndingSectionRef).wordCount = null;
    const a = analyzeEndings(
      fixtureCandidates(), fixtureBeats(), sections);
    expect(endingTrackFor(a, "harbour")?.turnToLandingWords).toBeNull();
    expect(endingTrackFor(a, "harbour")?.turnToLandingSections).toBe(3);
  });

  it("inverted turn/landing gives no span", () => {
    const a = analyzeEndings(
      [candidate({ id: "i", name: "Inverted", status: "drafting" })],
      [beat("i", "s2", { role: "resolution" }),
        beat("i", "s7", { role: "turn" })],
      sections9());
    const t = endingTrackFor(a, "i");
    expect(t?.turnToLandingSections).toBeNull();
    expect(t?.state).toBe("landed");
    expect(a.spanStats.spannedCount).toBe(0);
  });

  it("landings cluster note at three in final section", () => {
    const candidates = ["a", "b", "c"].map((id) =>
      candidate({ id, name: id.toUpperCase(), status: "alternate" }));
    const a = analyzeEndings(candidates,
      candidates.map((c) => beat(c.id, "s9", { role: "resolution" })),
      sections9());
    expect(a.notes.map((n) => n.code))
      .toContain("landings-cluster-final-section");
    expect(a.finalSectionCandidateIds).toEqual(["a", "b", "c"]);
  });

  it("return threshold option is honoured", () => {
    const candidates = [
      candidate({ id: "a", name: "A", status: "drafting" })];
    const beats = [beat("a", "s1", { role: "turn" }),
      beat("a", "s4", { role: "choice" })];
    expect(endingTrackFor(
      analyzeEndings(candidates, beats, sections9()), "a")?.returns)
      .toHaveLength(1);
    expect(endingTrackFor(analyzeEndings(
      candidates, beats, sections9(),
      { returnAbsentSections: 5 }), "a")?.returns).toHaveLength(0);
  });
});

describe("group profiles, report, comparison", () => {
  it("group by closureKind/status/scope/chapter/sectionKind", () => {
    const candidates = fixtureCandidates();
    const beats = fixtureBeats();
    const sections = sections9();
    const byClosure = endingGroupProfiles(
      candidates, beats, sections, "closureKind");
    const closed = byClosure.find((g) => g.key === "closed");
    expect(closed?.candidateCount).toBe(2);
    expect(closed?.beatCount).toBe(6);
    expect(closed?.landedCount).toBe(2);
    expect(closed?.chosenCount).toBe(1);
    expect(closed?.meanTurnToLandingSpan).toBe(3);

    const byStatus = endingGroupProfiles(
      candidates, beats, sections, "status");
    expect(byStatus.find((g) => g.key === "alternate")?.candidateCount)
      .toBe(2);
    const byScope = endingGroupProfiles(
      candidates, beats, sections, "scope");
    expect(byScope.find((g) => g.key === "document")?.candidateCount)
      .toBe(4);
    const byChapter = endingGroupProfiles(
      candidates, beats, sections, "chapter");
    expect(byChapter.find((g) => g.key === "ch3")?.sectionCount).toBe(3);
    expect(byChapter.find((g) => g.key === "ch3")?.beatCount).toBe(8);
    expect(byChapter.find((g) => g.key === "ch1")?.candidateCount)
      .toBe(2);
    const byKind = endingGroupProfiles(
      candidates, beats, sections, "sectionKind");
    expect(byKind.find((g) => g.key === "verse")?.beatCount).toBe(3);
    const byTone = endingGroupProfiles(
      candidates, beats, sections, "tone");
    expect(byTone.find((g) => g.key === "hopeful")?.candidateCount)
      .toBe(2);
  });

  it("report headline mirrors analysis", () => {
    const report = buildEndingDepthReport({
      candidates: fixtureCandidates(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline.candidateCount).toBe(6);
    expect(report.headline.chosenCount).toBe(1);
    expect(report.headline.landedCount).toBe(4);
    expect(report.headline.unlandedChosenCount).toBe(0);
    expect(report.headline.terminalCount).toBe(2);
    expect(report.headline.medianTurnToLandingSpan).toBe(3);
    expect(report.headline.trailingAfterChosenLanding).toBe(0);
    expect(report.headline.topCandidateId).toBe("harbour");
    expect(report.byClosureKind.length).toBeGreaterThan(0);
    expect(report.byStatus.length).toBeGreaterThan(0);
    expect(report.byChapter.map((g) => g.key).sort())
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(report.notes).toBe(report.analysis.notes);
  });

  it("compare snapshots", () => {
    const before = analyzeEndings(
      fixtureCandidates(), fixtureBeats(), sections9());
    const afterCandidates = chooseEndingCandidate(
      fixtureCandidates(), "ferry").candidates
      .filter((c) => c.id !== "old");
    const afterBeats = [
      ...fixtureBeats().filter((b) => b.candidateId !== "old"),
      beat("loop", "s9", { role: "final-line" }),
      beat("loop", "s8", { role: "turn" }),
    ];
    const after = analyzeEndings(
      [...afterCandidates,
        candidate({ id: "fresh", name: "Fresh", status: "planned" })],
      afterBeats, sections9());
    const cmp = compareEndingAnalyses(before, after);
    expect(cmp.addedCandidateIds).toEqual(["fresh"]);
    expect(cmp.removedCandidateIds).toEqual(["old"]);
    expect(cmp.chosenCountBefore).toBe(1);
    expect(cmp.chosenCountAfter).toBe(1);
    expect(cmp.landedCountBefore).toBe(4);
    expect(cmp.landedCountAfter).toBe(4);
    const loopDelta = cmp.deltas.find((d) => d.candidateId === "loop");
    expect(loopDelta?.beatCountDelta).toBe(2);
    expect(loopDelta?.stateBefore).toBe("unplaced");
    expect(loopDelta?.stateAfter).toBe("landed");
    expect(loopDelta?.stateChanged).toBe(true);
    expect(loopDelta?.shapeChanged).toBe(true);
    const ferryDelta = cmp.deltas.find((d) => d.candidateId === "ferry");
    expect(ferryDelta?.statusBefore).toBe("alternate");
    expect(ferryDelta?.statusAfter).toBe("chosen");
    expect(ferryDelta?.statusChanged).toBe(true);
    expect(cmp.deltas[0]?.candidateId).toBe("loop");
  });
});
