// Wave25 lane3 — opening story depth (descriptive). Pure model
// only: writer-declared opening candidates, writer-tagged opening
// beats (first-line/first-image/introductions/ordinary-world/
// disruption/inciting-incident/question/stakes/promise/threshold/
// first-choice/chapter-hook), entry-kind/tone/status/scope,
// presence, weight, state/shape/span/lead-in derivations,
// co-occurrence, concentration. Distinct from
// screenplay/openingDepth.ts, which measures script text; nothing
// here reads manuscript text.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPENING_STORY_LEAD_IN_SECTIONS,
  DEFAULT_OPENING_STORY_RETURN_ABSENT_SECTIONS,
  MAX_OPENING_STORY_CANDIDATES, MAX_OPENING_STORY_LINKS,
  OPENING_STORY_BEAT_ROLES, OPENING_STORY_BEAT_ROLE_DEFS,
  OPENING_STORY_CANDIDATE_STATUSES,
  OPENING_STORY_CANDIDATE_STATUS_DEFS,
  OPENING_STORY_DECLARED_FIELDS, OPENING_STORY_DERIVED_STATES,
  OPENING_STORY_DERIVED_STATE_DEFS, OPENING_STORY_ENTRY_KINDS,
  OPENING_STORY_ENTRY_KIND_DEFS, OPENING_STORY_ENTRY_ROLES,
  OPENING_STORY_GROUNDING_ROLES, OPENING_STORY_IGNITION_ROLES,
  OPENING_STORY_PRESENCES, OPENING_STORY_PRESENCE_DEFS,
  OPENING_STORY_SCOPES, OPENING_STORY_SCOPE_DEFS,
  OPENING_STORY_SEGMENTS, OPENING_STORY_SHAPES, OPENING_STORY_SHAPE_DEFS,
  OPENING_STORY_TONES, OPENING_STORY_TONE_DEFS, OPENING_STORY_WEIGHTS,
  OPENING_STORY_WEIGHT_DEFS, analyzeOpeningStories,
  buildOpeningStoryDepthReport, chooseOpeningStoryCandidate,
  clampOpeningStoryWeight, classifyOpeningStoryShape,
  compareOpeningStoryAnalyses, deriveOpeningStoryState,
  openingStoryBeatFor, openingStoryBeatKey, openingStoryBeatRoleById,
  openingStoryBeatsForCandidate, openingStoryBeatsForSection,
  openingStoryCandidateById, openingStoryCandidateStatusById,
  openingStoryConcentration, openingStoryDeclaredFields,
  openingStoryDerivedStateById, openingStoryEntryKindById,
  openingStoryGroupProfiles, openingStoryNameKey,
  openingStoryPresenceById, openingStoryScopeById, openingStoryScopeKey,
  openingStorySectionsFromSections, openingStorySegmentOf,
  openingStoryShapeById, openingStoryToneById, openingStoryTrackFor,
  pruneOpeningStoryBeats, removeOpeningStoryBeat,
  removeOpeningStoryCandidate, sanitizeOpeningStoryBeat,
  sanitizeOpeningStoryBeats, sanitizeOpeningStoryCandidate,
  sanitizeOpeningStoryCandidates, sanitizeOpeningStorySection,
  sanitizeOpeningStorySections, searchOpeningStoryCandidates,
  setOpeningStoryCandidateStatus, upsertOpeningStoryBeat,
  upsertOpeningStoryCandidate,
  type OpeningStoryBeat, type OpeningStoryCandidate,
  type OpeningStorySectionRef,
} from "../src/story/openingStoryDepth";

const candidate = (
  partial: Partial<OpeningStoryCandidate> & { id: string; name: string },
): OpeningStoryCandidate =>
  sanitizeOpeningStoryCandidate(partial) as OpeningStoryCandidate;

const sections9 = (): OpeningStorySectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const beat = (
  candidateId: string, sectionId: string,
  partial: Partial<OpeningStoryBeat> = {},
): OpeningStoryBeat =>
  sanitizeOpeningStoryBeat({ candidateId, sectionId, ...partial }) as OpeningStoryBeat;

// harbour: chosen document opening, ordinary-world entry; first
// line + protagonist + ordinary world s1, world s2, disruption +
// question s3 (initial-compact, launched, span 2).
// ferry: alternate cold open; inciting incident s1, protagonist s2
// (initial-compact, launched, ignition before grounding).
// letter: alternate storyline prologue; first image s1, question
// s4 (initial, ignited-ungrounded).
// saga: drafting flashforward; ordinary world s2, world s5,
// inciting s8 (near-initial, launched, span 6, two returns).
// loop: planned character frame, declared first line, no beats.
// old: discarded/archived flashback; protagonist + inciting s3
// (near-initial, launched, span 0).
const fixtureCandidates = (): OpeningStoryCandidate[] => [
  candidate({
    id: "harbour", name: "The harbour bell, already ringing",
    entryKind: "ordinary-world", tone: "quiet", status: "chosen",
    scope: "document",
    openingQuestion: "Why is the bell ringing itself?",
    openingImage: "Mara unties the ferry in the dark.",
    firstLine: "The bell had no rope.",
    ordinaryWorld: "Mara runs the dawn ferry, alone, by habit.",
    whatDisrupts: "The harbour bell rings with nobody in the tower.",
    promiseToReader: "A mystery with a human hand behind it.",
    intendedFeeling: "Earned unease.",
    notes: "Keep the brother offstage until s4.",
    linkedCharacterIds: ["mara"], linkedForeshadowIds: ["brass-key"],
    linkedEndingIds: ["harbour-dawn"],
    firstVoiceId: "mara",
  }),
  candidate({
    id: "ferry", name: "The ferry leaves without her",
    entryKind: "cold-open", tone: "unsettling", status: "alternate",
    scope: "document",
    openingQuestion: "Who is standing on the deck?",
  }),
  candidate({
    id: "letter", name: "She reads the letter first",
    entryKind: "prologue", tone: "quiet", status: "alternate",
    scope: "storyline", scopeLabel: "Mara",
    promiseToReader: "What the letter says will matter.",
  }),
  candidate({
    id: "saga", name: "The long settling, told backwards",
    entryKind: "flashforward", tone: "epic", status: "drafting",
    scope: "document",
  }),
  candidate({
    id: "loop", name: "Back at the boathouse",
    entryKind: "frame", tone: "wondrous", status: "planned",
    scope: "character", scopeLabel: "Mara",
    firstLine: "Same key. Different hand.",
  }),
  candidate({
    id: "old", name: "The first map burns",
    entryKind: "flashback", tone: "bleak", status: "discarded",
    scope: "document", archived: true,
  }),
];

const fixtureBeats = (): OpeningStoryBeat[] => [
  beat("harbour", "s1", { role: "first-line", weight: 2 }),
  beat("harbour", "s1", { role: "protagonist-introduction", weight: 3 }),
  beat("harbour", "s1", { role: "ordinary-world", weight: 2 }),
  beat("harbour", "s2", { role: "world-establishment", weight: 1 }),
  beat("harbour", "s3", { role: "disruption", weight: 3 }),
  beat("harbour", "s3", { role: "question-raised", weight: 2 }),
  beat("ferry", "s1",
    { role: "inciting-incident", weight: 3, presence: "reported" }),
  beat("ferry", "s2", { role: "protagonist-introduction", weight: 2 }),
  beat("letter", "s1", { role: "first-image", weight: 1 }),
  beat("letter", "s4",
    { role: "question-raised", weight: 2, presence: "implied" }),
  beat("saga", "s2", { role: "ordinary-world", weight: 2 }),
  beat("saga", "s5", { role: "world-establishment", weight: 2 }),
  beat("saga", "s8", { role: "inciting-incident", weight: 2 }),
  beat("old", "s3", { role: "protagonist-introduction", weight: 3 }),
  beat("old", "s3", { role: "inciting-incident", weight: 3 }),
];

const fixtureAnalysis = () => analyzeOpeningStories(
  fixtureCandidates(), fixtureBeats(), sections9());

describe("vocabularies", () => {
  it("defs cover every vocab id exactly once", () => {
    const pairs = [
      [OPENING_STORY_ENTRY_KINDS, OPENING_STORY_ENTRY_KIND_DEFS],
      [OPENING_STORY_TONES, OPENING_STORY_TONE_DEFS],
      [OPENING_STORY_CANDIDATE_STATUSES,
        OPENING_STORY_CANDIDATE_STATUS_DEFS],
      [OPENING_STORY_SCOPES, OPENING_STORY_SCOPE_DEFS],
      [OPENING_STORY_BEAT_ROLES, OPENING_STORY_BEAT_ROLE_DEFS],
      [OPENING_STORY_PRESENCES, OPENING_STORY_PRESENCE_DEFS],
      [OPENING_STORY_DERIVED_STATES, OPENING_STORY_DERIVED_STATE_DEFS],
      [OPENING_STORY_SHAPES, OPENING_STORY_SHAPE_DEFS],
    ] as const;
    for (const [ids, defs] of pairs) {
      expect(defs.map((d) => d.id).sort()).toEqual([...ids].sort());
      for (const def of defs) {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.description.length).toBeGreaterThan(0);
      }
    }
    expect(OPENING_STORY_WEIGHT_DEFS.map((d) => d.weight))
      .toEqual([...OPENING_STORY_WEIGHTS]);
    expect(OPENING_STORY_SEGMENTS).toEqual(["opening", "middle", "closing"]);
  });

  it("role groups partition the named roles", () => {
    const grouped = [
      ...OPENING_STORY_ENTRY_ROLES, ...OPENING_STORY_GROUNDING_ROLES,
      ...OPENING_STORY_IGNITION_ROLES,
    ];
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped, "unspecified"].sort())
      .toEqual([...OPENING_STORY_BEAT_ROLES].sort());
  });

  it("byId lookups hit and miss", () => {
    expect(openingStoryEntryKindById("in-medias-res")?.name)
      .toBe("In medias res");
    expect(openingStoryToneById("ominous")?.name).toBe("Ominous");
    expect(openingStoryCandidateStatusById("chosen")?.name).toBe("Chosen");
    expect(openingStoryScopeById("song")?.name).toBe("Song");
    expect(openingStoryBeatRoleById("inciting-incident")?.name)
      .toBe("Inciting incident");
    expect(openingStoryPresenceById("off-page")?.name).toBe("Off page");
    expect(openingStoryDerivedStateById("ignited-ungrounded")?.name)
      .toBe("Ignited, ungrounded");
    expect(openingStoryShapeById("initial-compact")?.name)
      .toBe("Initial, compact");
    expect(openingStoryEntryKindById("nope")).toBeNull();
    expect(openingStoryToneById("")).toBeNull();
    expect(openingStoryBeatRoleById("resolution")).toBeNull();
    expect(openingStoryShapeById("terminal")).toBeNull();
  });

  it("clampOpeningStoryWeight accepts only 1..3 integers", () => {
    expect(clampOpeningStoryWeight(1)).toBe(1);
    expect(clampOpeningStoryWeight(3.9)).toBe(3);
    expect(clampOpeningStoryWeight(0)).toBeNull();
    expect(clampOpeningStoryWeight(4)).toBeNull();
    expect(clampOpeningStoryWeight("2")).toBeNull();
    expect(clampOpeningStoryWeight(Number.NaN)).toBeNull();
  });

  it("defaults are the documented thresholds", () => {
    expect(DEFAULT_OPENING_STORY_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_OPENING_STORY_LEAD_IN_SECTIONS).toBe(2);
    expect(MAX_OPENING_STORY_CANDIDATES).toBe(200);
    expect(MAX_OPENING_STORY_LINKS).toBe(50);
  });
});

describe("sanitizeOpeningStoryCandidate", () => {
  it("rejects junk and missing id/name", () => {
    expect(sanitizeOpeningStoryCandidate(null)).toBeNull();
    expect(sanitizeOpeningStoryCandidate("x")).toBeNull();
    expect(sanitizeOpeningStoryCandidate({ name: "A" })).toBeNull();
    expect(sanitizeOpeningStoryCandidate({ id: "a" })).toBeNull();
    expect(sanitizeOpeningStoryCandidate({ id: "  ", name: "A" })).toBeNull();
  });

  it("defaults vocab to unspecified and cleans text/links", () => {
    const c = sanitizeOpeningStoryCandidate({
      id: " a ", name: "  The   Start ", entryKind: "bogus",
      tone: "quiet", status: 7, scope: "document",
      scopeLabel: "  Mara   arc ",
      firstLine: "  First   words. ",
      linkedCharacterIds: ["mara", "mara", "", 3, " tom "],
      linkedEndingIds: ["end-1", "end-1"],
      firstVoiceId: "  ", archived: "yes",
      createdAt: -5, updatedAt: 12.9,
    }) as OpeningStoryCandidate;
    expect(c.id).toBe("a");
    expect(c.name).toBe("The Start");
    expect(c.entryKind).toBe("unspecified");
    expect(c.tone).toBe("quiet");
    expect(c.status).toBe("unspecified");
    expect(c.scope).toBe("document");
    expect(c.scopeLabel).toBe("Mara arc");
    expect(c.firstLine).toBe("First words.");
    expect(c.linkedCharacterIds).toEqual(["mara", "tom"]);
    expect(c.linkedEndingIds).toEqual(["end-1"]);
    expect(c.firstVoiceId).toBeNull();
    expect(c.archived).toBe(false);
    expect(c.createdAt).toBe(0);
    expect(c.updatedAt).toBe(12);
  });

  it("caps link lists", () => {
    const c = candidate({
      id: "a", name: "A",
      linkedThemeIds: Array.from(
        { length: MAX_OPENING_STORY_LINKS + 5 }, (_, i) => `t${i}`),
    });
    expect(c.linkedThemeIds).toHaveLength(MAX_OPENING_STORY_LINKS);
  });

  it("list sanitize: later duplicate wins, junk dropped, capped", () => {
    const list = sanitizeOpeningStoryCandidates([
      { id: "a", name: "First" }, null, { id: "b", name: "Bee" },
      { id: "a", name: "Second" },
    ]);
    expect(list.map((c) => [c.id, c.name]))
      .toEqual([["b", "Bee"], ["a", "Second"]]);
    expect(sanitizeOpeningStoryCandidates("nope")).toEqual([]);
    const many = sanitizeOpeningStoryCandidates(Array.from(
      { length: MAX_OPENING_STORY_CANDIDATES + 3 },
      (_, i) => ({ id: `c${i}`, name: `C${i}` })));
    expect(many).toHaveLength(MAX_OPENING_STORY_CANDIDATES);
  });
});

describe("candidate CRUD", () => {
  it("upsert appends, replaces at end, never mutates", () => {
    const base = fixtureCandidates();
    const added = upsertOpeningStoryCandidate(
      base, { id: "new", name: "New opening" });
    expect(added.ok).toBe(true);
    expect(added.candidates).toHaveLength(base.length + 1);
    expect(base).toHaveLength(6);
    const replaced = upsertOpeningStoryCandidate(
      added.candidates, { id: "harbour", name: "Renamed" });
    expect(replaced.candidates[replaced.candidates.length - 1]?.name)
      .toBe("Renamed");
    expect(replaced.candidates).toHaveLength(added.candidates.length);
    const bad = upsertOpeningStoryCandidate(base, { id: "x" });
    expect(bad.ok).toBe(false);
    expect(bad.candidates).toEqual(base);
    expect(bad.candidates).not.toBe(base);
  });

  it("remove and byId", () => {
    const base = fixtureCandidates();
    expect(openingStoryCandidateById(base, "ferry")?.tone)
      .toBe("unsettling");
    expect(openingStoryCandidateById(base, "nope")).toBeNull();
    expect(removeOpeningStoryCandidate(base, "ferry")
      .some((c) => c.id === "ferry")).toBe(false);
    expect(removeOpeningStoryCandidate(base, "nope")).toHaveLength(6);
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
    const result = chooseOpeningStoryCandidate(base, "b");
    expect(result.ok).toBe(true);
    expect(result.demotedIds).toEqual(["a"]);
    const byId = new Map(result.candidates.map((c) => [c.id, c]));
    expect(byId.get("b")?.status).toBe("chosen");
    expect(byId.get("b")?.archived).toBe(false);
    expect(byId.get("a")?.status).toBe("alternate");
    expect(byId.get("c")?.status).toBe("chosen");
    expect(byId.get("d")?.status).toBe("chosen");
    expect(base[0]?.status).toBe("chosen");
    const missing = chooseOpeningStoryCandidate(base, "nope");
    expect(missing.ok).toBe(false);
    expect(missing.demotedIds).toEqual([]);
  });

  it("scope key normalises label case and spacing", () => {
    expect(openingStoryScopeKey({ scope: "character", scopeLabel: " Mara " }))
      .toBe(openingStoryScopeKey({ scope: "character", scopeLabel: "mara" }));
    expect(openingStoryScopeKey({ scope: "document", scopeLabel: "" }))
      .not.toBe(openingStoryScopeKey({ scope: "storyline", scopeLabel: "" }));
    expect(openingStoryNameKey("  The   Start ")).toBe("the start");
  });

  it("setOpeningStoryCandidateStatus routes chosen through demotion", () => {
    const base = fixtureCandidates();
    const promoted = setOpeningStoryCandidateStatus(base, "ferry", "chosen");
    expect(promoted.demotedIds).toEqual(["harbour"]);
    const discarded = setOpeningStoryCandidateStatus(
      promoted.candidates, "ferry", "discarded");
    expect(discarded.ok).toBe(true);
    expect(openingStoryCandidateById(discarded.candidates, "ferry")?.status)
      .toBe("discarded");
    expect(setOpeningStoryCandidateStatus(base, "nope", "drafting").ok)
      .toBe(false);
    expect(setOpeningStoryCandidateStatus(
      base, "ferry", "bogus" as never).ok).toBe(false);
  });

  it("declared fields checklist", () => {
    const [harbour] = fixtureCandidates();
    const full = openingStoryDeclaredFields(
      harbour as OpeningStoryCandidate);
    expect(full.declared).toEqual([...OPENING_STORY_DECLARED_FIELDS]);
    expect(full.missing).toEqual([]);
    const bare = openingStoryDeclaredFields(
      candidate({ id: "x", name: "X" }));
    expect(bare.declared).toEqual([]);
    expect(bare.missing).toEqual([...OPENING_STORY_DECLARED_FIELDS]);
    const linkedOnly = openingStoryDeclaredFields(candidate({
      id: "y", name: "Y", linkedEndingIds: ["end-1"],
    }));
    expect(linkedOnly.declared).toEqual(["links"]);
  });

  it("search covers declared text, empty query returns all", () => {
    const base = fixtureCandidates();
    expect(searchOpeningStoryCandidates(base, ""))
      .toHaveLength(base.length);
    expect(searchOpeningStoryCandidates(base, "LETTER")
      .map((c) => c.id)).toEqual(["letter"]);
    expect(searchOpeningStoryCandidates(base, "bell had no rope")
      .map((c) => c.id)).toEqual(["harbour"]);
    expect(searchOpeningStoryCandidates(base, "mara")
      .map((c) => c.id)).toContain("letter");
    expect(searchOpeningStoryCandidates(base, "zzz")).toEqual([]);
  });
});

describe("sections and beats", () => {
  it("sanitize sections: first duplicate wins, dropped counted", () => {
    const result = sanitizeOpeningStorySections([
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
    expect(sanitizeOpeningStorySections(null))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
    expect(sanitizeOpeningStorySection({ id: " " })).toBeNull();
    expect(openingStorySectionsFromSections([{ id: "x", extra: 1 }])[0]?.id)
      .toBe("x");
  });

  it("segmentOf splits by thirds", () => {
    expect(openingStorySegmentOf(0, 9)).toBe(0);
    expect(openingStorySegmentOf(2, 9)).toBe(0);
    expect(openingStorySegmentOf(3, 9)).toBe(1);
    expect(openingStorySegmentOf(6, 9)).toBe(2);
    expect(openingStorySegmentOf(8, 9)).toBe(2);
    expect(openingStorySegmentOf(0, 0)).toBe(0);
    expect(openingStorySegmentOf(5, 1)).toBe(2);
  });

  it("sanitize beats: defaults and rejection", () => {
    expect(sanitizeOpeningStoryBeat(null)).toBeNull();
    expect(sanitizeOpeningStoryBeat({ candidateId: "a" })).toBeNull();
    const b = sanitizeOpeningStoryBeat({
      candidateId: "a", sectionId: "s1", role: "bogus",
      presence: "reported", weight: 9, note: "  hi   there ",
    }) as OpeningStoryBeat;
    expect(b.role).toBe("unspecified");
    expect(b.presence).toBe("reported");
    expect(b.weight).toBe(2);
    expect(b.note).toBe("hi there");
  });

  it("beat list dedupe, upsert, remove, lookups, prune", () => {
    const list = sanitizeOpeningStoryBeats([
      { candidateId: "a", sectionId: "s1", role: "disruption", weight: 1 },
      { candidateId: "a", sectionId: "s1", role: "disruption", weight: 3 },
      { candidateId: "a", sectionId: "s1", role: "first-line" },
      "junk",
    ]);
    expect(list).toHaveLength(2);
    expect(list[0]?.weight).toBe(3);
    expect(openingStoryBeatKey("a", "s1", "disruption"))
      .toBe("a\ns1\ndisruption");
    const upserted = upsertOpeningStoryBeat(list, {
      candidateId: "a", sectionId: "s1", role: "disruption", weight: 2,
    });
    expect(upserted.ok).toBe(true);
    expect(upserted.beats).toHaveLength(2);
    expect(openingStoryBeatFor(upserted.beats, "a", "s1", "disruption")
      ?.weight).toBe(2);
    expect(upsertOpeningStoryBeat(list, { candidateId: "a" }).ok).toBe(false);
    expect(removeOpeningStoryBeat(upserted.beats, "a", "s1", "first-line"))
      .toHaveLength(1);
    expect(openingStoryBeatsForCandidate(list, "a")).toHaveLength(2);
    expect(openingStoryBeatsForSection(list, "s9")).toEqual([]);
    const pruned = pruneOpeningStoryBeats(
      [...list, beat("ghost", "s1"), beat("a", "s99")],
      [candidate({ id: "a", name: "A" })],
      sections9());
    expect(pruned.beats).toHaveLength(2);
    expect(pruned.dropped).toHaveLength(2);
  });
});

describe("derived state and shape", () => {
  it("deriveOpeningStoryState reads role groups", () => {
    const s = (hasEntry: boolean, hasGrounding: boolean,
      hasIgnition: boolean, beatCount: number) =>
      deriveOpeningStoryState(
        { hasEntry, hasGrounding, hasIgnition, beatCount });
    expect(s(false, false, false, 0)).toBe("unplaced");
    expect(s(false, false, false, 2)).toBe("touched");
    expect(s(true, false, false, 1)).toBe("entered-only");
    expect(s(true, true, false, 3)).toBe("grounded-unignited");
    expect(s(false, false, true, 1)).toBe("ignited-ungrounded");
    expect(s(true, false, true, 2)).toBe("ignited-ungrounded");
    expect(s(false, true, true, 2)).toBe("launched");
    expect(s(true, true, true, 5)).toBe("launched");
  });

  it("classifyOpeningStoryShape thresholds in precedence order", () => {
    const shape = (beatIndices: number[], sectionCount = 9) =>
      classifyOpeningStoryShape({ sectionCount, beatIndices });
    expect(shape([])).toBe("unplaced");
    expect(shape([0], 0)).toBe("unplaced");
    expect(shape([0, 2])).toBe("initial-compact");
    expect(shape([2, 0])).toBe("initial-compact");
    expect(shape([0, 3])).toBe("initial");
    expect(shape([0, 8])).toBe("initial");
    expect(shape([1, 7])).toBe("near-initial");
    expect(shape([2])).toBe("near-initial");
    expect(shape([3, 8])).toBe("scattered");
    expect(shape([3])).toBe("mid-document");
    expect(shape([4, 5])).toBe("mid-document");
    expect(shape([7, 8])).toBe("closing");
    // First beat in opening third but past near-initial window
    // needs a longer document: 12 sections, first index 3.
    expect(shape([3], 12)).toBe("opening");
  });
});

describe("fixture analysis", () => {
  it("portfolio totals and id lists", () => {
    const a = fixtureAnalysis();
    expect(a.candidateCount).toBe(6);
    expect(a.activeCandidateCount).toBe(5);
    expect(a.archivedCandidateCount).toBe(1);
    expect(a.sectionCount).toBe(9);
    expect(a.beatCount).toBe(15);
    expect(a.danglingBeatCount).toBe(0);
    expect(a.taggedSectionCount).toBe(6);
    expect(a.coverage).toBe(0.6667);
    expect(a.chosenCandidateIds).toEqual(["harbour"]);
    expect(a.alternateCandidateIds).toEqual(["ferry", "letter"]);
    expect(a.launchedCandidateIds)
      .toEqual(["harbour", "ferry", "saga", "old"]);
    expect(a.unlaunchedChosenIds).toEqual([]);
    expect(a.initialCandidateIds).toEqual(["harbour", "ferry", "letter"]);
    expect(a.firstSectionCandidateIds).toEqual(["ferry", "harbour", "letter"]);
    expect(a.chosenFirstIgnitionIndex).toBe(2);
    expect(a.leadInBeforeChosenIgnition).toBe(2);
  });

  it("harbour track: launched, initial-compact, span 2", () => {
    const t = openingStoryTrackFor(fixtureAnalysis(), "harbour");
    expect(t?.state).toBe("launched");
    expect(t?.shape).toBe("initial-compact");
    expect(t?.statusMismatch).toBe(false);
    expect(t?.beatCount).toBe(6);
    expect(t?.sectionCount).toBe(3);
    expect(t?.coverage).toBe(0.3333);
    expect(t?.entryCount).toBe(1);
    expect(t?.groundingCount).toBe(3);
    expect(t?.ignitionCount).toBe(2);
    expect(t?.firstLineCount).toBe(1);
    expect(t?.incitingIncidentCount).toBe(0);
    expect(t?.questionRaisedCount).toBe(1);
    expect(t?.promisePlantedCount).toBe(0);
    expect(t?.firstBeatIndex).toBe(0);
    expect(t?.lastBeatIndex).toBe(2);
    expect(t?.firstBeatRole).toBe("first-line");
    expect(t?.firstEntryIndex).toBe(0);
    expect(t?.firstGroundingIndex).toBe(0);
    expect(t?.firstIgnitionIndex).toBe(2);
    expect(t?.firstIgnitionPosition).toBe(0.25);
    expect(t?.lastIgnitionIndex).toBe(2);
    expect(t?.groundingToIgnitionSections).toBe(2);
    expect(t?.groundingToIgnitionShare).toBe(0.25);
    expect(t?.groundingToIgnitionWords).toBe(200);
    expect(t?.launchSections).toBe(2);
    expect(t?.beatsBeforeGrounding).toBe(0);
    expect(t?.beatsBeforeFirstLine).toBe(0);
    expect(t?.ignitionsBeforeGrounding).toBe(0);
    expect(t?.entriesAfterIgnition).toBe(0);
    expect(t?.sectionsBeforeFirstBeat).toBe(0);
    expect(t?.sectionsAfterLastBeat).toBe(6);
    expect(t?.meanWeight).toBe(2.17);
    expect(t?.maxWeight).toBe(3);
    expect(t?.ignitionWeight).toBe(3);
    expect(t?.weightDirection).toBe("mixed");
    expect(t?.runs).toEqual([{ startIndex: 0, endIndex: 2, length: 3 }]);
    expect(t?.returns).toEqual([]);
    expect(t?.longestGap).toBe(0);
    expect(t?.declaredFields).toEqual([...OPENING_STORY_DECLARED_FIELDS]);
    expect(t?.notes).toEqual([]);
    // Canonical order inside s1: first-line, protagonist, ordinary.
    expect(t?.beats.slice(0, 3).map((b) => b.role)).toEqual([
      "first-line", "protagonist-introduction", "ordinary-world",
    ]);
  });

  it("ferry track: ignition before grounding, span unmeasurable", () => {
    const t = openingStoryTrackFor(fixtureAnalysis(), "ferry");
    expect(t?.state).toBe("launched");
    expect(t?.shape).toBe("initial-compact");
    expect(t?.firstIgnitionIndex).toBe(0);
    expect(t?.firstGroundingIndex).toBe(1);
    expect(t?.groundingToIgnitionSections).toBeNull();
    expect(t?.groundingToIgnitionShare).toBeNull();
    expect(t?.groundingToIgnitionWords).toBeNull();
    expect(t?.launchSections).toBe(0);
    expect(t?.beatsBeforeGrounding).toBe(1);
    expect(t?.ignitionsBeforeGrounding).toBe(1);
    expect(t?.incitingIncidentCount).toBe(1);
    expect(t?.weightDirection).toBe("falling");
    expect(t?.presenceMix).toContainEqual(
      { id: "reported", count: 1, share: 0.5 });
    expect(t?.notes.map((n) => n.code))
      .toEqual(["ignition-before-grounding"]);
  });

  it("letter, saga, loop, old tracks", () => {
    const a = fixtureAnalysis();
    const letter = openingStoryTrackFor(a, "letter");
    expect(letter?.state).toBe("ignited-ungrounded");
    expect(letter?.shape).toBe("initial");
    expect(letter?.launchSections).toBe(3);
    expect(letter?.groundingToIgnitionSections).toBeNull();
    expect(letter?.notes.map((n) => n.code)).toEqual(["ignited-ungrounded"]);

    const saga = openingStoryTrackFor(a, "saga");
    expect(saga?.state).toBe("launched");
    expect(saga?.shape).toBe("near-initial");
    expect(saga?.groundingToIgnitionSections).toBe(6);
    expect(saga?.groundingToIgnitionShare).toBe(0.75);
    expect(saga?.groundingToIgnitionWords).toBe(600);
    expect(saga?.launchSections).toBe(6);
    expect(saga?.sectionsBeforeFirstBeat).toBe(1);
    expect(saga?.weightDirection).toBe("flat");
    expect(saga?.returns).toEqual([
      { sectionIndex: 4, sectionId: "s5", absentSections: 2 },
      { sectionIndex: 7, sectionId: "s8", absentSections: 2 },
    ]);
    expect(saga?.runs).toHaveLength(3);
    expect(saga?.longestGap).toBe(2);

    const loop = openingStoryTrackFor(a, "loop");
    expect(loop?.state).toBe("unplaced");
    expect(loop?.shape).toBe("unplaced");
    expect(loop?.beatCount).toBe(0);
    expect(loop?.firstBeatIndex).toBeNull();
    expect(loop?.meanWeight).toBeNull();
    expect(loop?.weightDirection).toBe("none");
    expect(loop?.notes.map((n) => n.code))
      .toEqual(["first-line-declared-unplaced"]);

    const old = openingStoryTrackFor(a, "old");
    expect(old?.state).toBe("launched");
    expect(old?.shape).toBe("near-initial");
    expect(old?.groundingToIgnitionSections).toBe(0);
    expect(old?.groundingToIgnitionWords).toBe(0);
    expect(old?.notes.map((n) => n.code)).toEqual(["discarded-but-launched"]);
    expect(openingStoryTrackFor(a, "nope")).toBeNull();
  });

  it("mixes, segments, span stats, concentration", () => {
    const a = fixtureAnalysis();
    expect(a.entryKindMix).toContainEqual(
      { id: "ordinary-world", count: 1, share: 0.1667 });
    expect(a.toneMix[0]).toEqual({ id: "quiet", count: 2, share: 0.3333 });
    expect(a.statusMix).toContainEqual(
      { id: "alternate", count: 2, share: 0.3333 });
    expect(a.scopeMix[0]).toEqual({ id: "document", count: 4, share: 0.6667 });
    expect(a.stateMix[0]).toEqual({ id: "launched", count: 4, share: 0.6667 });
    expect(a.shapeMix).toContainEqual(
      { id: "initial-compact", count: 2, share: 0.3333 });
    expect(a.roleMix).toContainEqual(
      { id: "protagonist-introduction", count: 3, share: 0.2 });
    expect(a.segmentTotals).toEqual([
      { segment: "opening", beatCount: 12, entryCount: 2,
        groundingCount: 6, ignitionCount: 4 },
      { segment: "middle", beatCount: 2, entryCount: 0,
        groundingCount: 1, ignitionCount: 1 },
      { segment: "closing", beatCount: 1, entryCount: 0,
        groundingCount: 0, ignitionCount: 1 },
    ]);
    expect(a.spanStats).toEqual({
      spannedCount: 3, spans: [0, 2, 6], minSpan: 0, medianSpan: 2,
      maxSpan: 6, meanSpan: 2.67, meanSpanShare: 0.3333,
    });
    expect(a.concentration.topCandidateId).toBe("harbour");
    expect(a.concentration.topShare).toBe(0.4);
    expect(a.concentration.beatenCandidateCount).toBe(5);
    expect(a.concentration.entropy).toBe(1.4944);
    expect(a.concentration.effectiveCandidateCount).toBe(4.46);
  });

  it("section profiles and co-occurrence", () => {
    const a = fixtureAnalysis();
    const s1 = a.sectionProfiles[0];
    expect(s1?.beatCount).toBe(5);
    expect(s1?.candidateIds).toEqual(["ferry", "harbour", "letter"]);
    expect(s1?.entryCandidateIds).toEqual(["harbour", "letter"]);
    expect(s1?.groundingCandidateIds).toEqual(["harbour"]);
    expect(s1?.ignitionCandidateIds).toEqual(["ferry"]);
    expect(s1?.meanWeight).toBe(2.2);
    expect(a.sectionProfiles[8]?.beatCount).toBe(0);
    expect(a.sectionProfiles[8]?.meanWeight).toBeNull();

    const first = a.cooccurrence[0];
    expect(first?.candidateAId).toBe("harbour");
    expect(first?.candidateBId).toBe("ferry");
    expect(first?.sharedSectionIds).toEqual(["s1", "s2"]);
    expect(first?.jaccard).toBe(0.6667);
    expect(first?.relation).toBe("superset");
    expect(first?.ignitionSharedSectionIds).toEqual([]);
    expect(first?.groundingIgnitionSharedSectionIds).toEqual(["s1"]);
    const harbourOld = a.cooccurrence.find(
      (c) => c.candidateAId === "harbour" && c.candidateBId === "old");
    expect(harbourOld?.sharedSectionIds).toEqual(["s3"]);
    expect(harbourOld?.ignitionSharedSectionIds).toEqual(["s3"]);
    expect(harbourOld?.relation).toBe("superset");
    // letter {s1,s4} and saga {s2,s5,s8} never share a section.
    expect(a.cooccurrence.some((c) =>
      c.candidateAId === "letter" && c.candidateBId === "saga")).toBe(false);
  });

  it("fixture notes are exactly the four track notes", () => {
    expect(fixtureAnalysis().notes.map((n) => n.code).sort()).toEqual([
      "discarded-but-launched", "first-line-declared-unplaced",
      "ignited-ungrounded", "ignition-before-grounding",
    ]);
  });
});

describe("analysis edge cases", () => {
  it("empty input", () => {
    const a = analyzeOpeningStories([], [], []);
    expect(a.candidateCount).toBe(0);
    expect(a.coverage).toBe(0);
    expect(a.spanStats.medianSpan).toBeNull();
    expect(a.concentration).toEqual({
      entropy: 0, effectiveCandidateCount: 0, topCandidateId: null,
      topShare: 0, beatenCandidateCount: 0,
    });
    expect(a.chosenFirstIgnitionIndex).toBeNull();
    expect(a.leadInBeforeChosenIgnition).toBeNull();
    expect(a.notes).toEqual([]);
    expect(openingStoryConcentration([]).effectiveCandidateCount).toBe(0);
  });

  it("dangling and duplicate beats are not double-counted", () => {
    const a = analyzeOpeningStories(
      [candidate({ id: "a", name: "A", status: "chosen" })],
      [
        beat("a", "s1", { role: "first-line" }),
        beat("a", "s1", { role: "first-line", weight: 3 }),
        beat("ghost", "s1", { role: "disruption" }),
        beat("a", "s99", { role: "disruption" }),
      ],
      sections9());
    expect(a.beatCount).toBe(1);
    expect(a.danglingBeatCount).toBe(2);
    expect(a.notes.filter((n) => n.code === "dangling-beat")).toHaveLength(2);
    expect(a.notes.find((n) => n.code === "dangling-beat")?.severity)
      .toBe("warn");
    // Chosen but only entered: mismatch is described, not corrected.
    expect(a.unlaunchedChosenIds).toEqual(["a"]);
    const t = openingStoryTrackFor(a, "a");
    expect(t?.state).toBe("entered-only");
    expect(t?.statusMismatch).toBe(true);
    expect(t?.notes.map((n) => n.code)).toContain("status-mismatch");
  });

  it("portfolio notes: duplicate name, multiple chosen, none chosen, cluster", () => {
    const dup = analyzeOpeningStories(
      [candidate({ id: "a", name: "Same", status: "chosen" }),
        candidate({ id: "b", name: " same ", status: "chosen" })],
      [], sections9());
    expect(dup.notes.map((n) => n.code)).toContain("duplicate-name");
    expect(dup.notes.map((n) => n.code))
      .toContain("multiple-chosen-same-scope");

    const none = analyzeOpeningStories(
      [candidate({ id: "a", name: "A", status: "drafting" })],
      [], sections9());
    expect(none.notes.map((n) => n.code)).toContain("no-chosen-candidate");
    expect(none.notes.map((n) => n.code)).toContain("unplaced-candidate");

    const cluster = analyzeOpeningStories(
      ["a", "b", "c"].map((id) =>
        candidate({ id, name: id.toUpperCase(), status: "alternate" })),
      ["a", "b", "c"].map((id) =>
        beat(id, "s1", { role: "inciting-incident" })),
      sections9());
    expect(cluster.notes.map((n) => n.code))
      .toContain("ignitions-cluster-first-section");
  });

  it("track notes: lead-in, first-line order, entry-kind mismatches", () => {
    const late = analyzeOpeningStories(
      [candidate({ id: "a", name: "A", status: "chosen",
        entryKind: "ordinary-world" })],
      [beat("a", "s5", { role: "inciting-incident" }),
        beat("a", "s5", { role: "protagonist-introduction" })],
      sections9());
    const codes = openingStoryTrackFor(late, "a")?.notes.map((n) => n.code);
    expect(codes).toContain("chosen-lead-in-sections");
    expect(codes).toContain("ordinary-world-immediate-ignition");
    // A larger lead-in threshold silences only that note.
    const relaxed = analyzeOpeningStories(
      [candidate({ id: "a", name: "A", status: "chosen" })],
      [beat("a", "s5", { role: "inciting-incident" }),
        beat("a", "s5", { role: "protagonist-introduction" })],
      sections9(), { leadInSections: 9 });
    expect(openingStoryTrackFor(relaxed, "a")?.notes.map((n) => n.code))
      .not.toContain("chosen-lead-in-sections");

    const order = analyzeOpeningStories(
      [candidate({ id: "a", name: "A", status: "drafting",
        entryKind: "cold-open" })],
      [beat("a", "s1", { role: "first-image" }),
        beat("a", "s2", { role: "first-line" }),
        beat("a", "s3", { role: "first-line" }),
        beat("a", "s4", { role: "ordinary-world" })],
      sections9());
    const t = openingStoryTrackFor(order, "a");
    expect(t?.state).toBe("grounded-unignited");
    expect(t?.beatsBeforeFirstLine).toBe(1);
    expect(t?.firstLineCount).toBe(2);
    expect(t?.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "grounded-unignited", "beats-before-first-line",
      "multiple-first-lines", "cold-entry-without-ignition",
    ]));

    const after = analyzeOpeningStories(
      [candidate({ id: "a", name: "A", status: "planned" })],
      [beat("a", "s1", { role: "protagonist-introduction" }),
        beat("a", "s2", { role: "disruption" }),
        beat("a", "s3", { role: "first-image" })],
      sections9());
    const at = openingStoryTrackFor(after, "a");
    expect(at?.state).toBe("launched");
    expect(at?.statusMismatch).toBe(true);
    expect(at?.entriesAfterIgnition).toBe(1);
    expect(at?.notes.map((n) => n.code)).toEqual(expect.arrayContaining([
      "status-mismatch", "entry-after-ignition",
    ]));
  });

  it("word span needs every word count; return threshold is honoured", () => {
    const partial = sections9();
    (partial[4] as OpeningStorySectionRef).wordCount = null;
    const a = analyzeOpeningStories(
      fixtureCandidates(), fixtureBeats(), partial);
    expect(openingStoryTrackFor(a, "harbour")?.groundingToIgnitionWords)
      .toBeNull();
    expect(openingStoryTrackFor(a, "harbour")?.groundingToIgnitionSections)
      .toBe(2);

    const strict = analyzeOpeningStories(
      fixtureCandidates(), fixtureBeats(), sections9(),
      { returnAbsentSections: 3 });
    expect(openingStoryTrackFor(strict, "saga")?.returns).toEqual([]);
    expect(openingStoryTrackFor(strict, "saga")?.longestGap).toBe(2);
  });

  it("weight directions: single, rising, flat", () => {
    const one = analyzeOpeningStories(
      [candidate({ id: "a", name: "A" })],
      [beat("a", "s1", { role: "unspecified", weight: 1 })], sections9());
    expect(openingStoryTrackFor(one, "a")?.state).toBe("touched");
    expect(openingStoryTrackFor(one, "a")?.weightDirection).toBe("single");
    const rising = analyzeOpeningStories(
      [candidate({ id: "a", name: "A" })],
      [beat("a", "s1", { weight: 1 }), beat("a", "s2", { weight: 3 })],
      sections9());
    expect(openingStoryTrackFor(rising, "a")?.weightDirection).toBe("rising");
  });
});

describe("group profiles, report, comparison", () => {
  it("group by entryKind and chapter", () => {
    const byKind = openingStoryGroupProfiles(
      fixtureCandidates(), fixtureBeats(), sections9(), "entryKind");
    const ordinary = byKind.find((g) => g.key === "ordinary-world");
    expect(ordinary).toEqual({
      key: "ordinary-world", candidateCount: 1, sectionCount: 3,
      beatCount: 6, entryCount: 1, groundingCount: 3, ignitionCount: 2,
      launchedCount: 1, chosenCount: 1, meanGroundingToIgnitionSpan: 2,
    });
    expect(byKind[0]?.key).toBe("ordinary-world");

    const byChapter = openingStoryGroupProfiles(
      fixtureCandidates(), fixtureBeats(), sections9(), "chapter");
    expect(byChapter.map((g) => g.key)).toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter[0]).toEqual({
      key: "ch1", candidateCount: 5, sectionCount: 3, beatCount: 12,
      entryCount: 2, groundingCount: 6, ignitionCount: 4,
      launchedCount: 4, chosenCount: 1,
      meanGroundingToIgnitionSpan: 2.67,
    });
    expect(byChapter[1]?.beatCount).toBe(2);
    expect(byChapter[1]?.meanGroundingToIgnitionSpan).toBe(6);
    expect(byChapter[2]?.beatCount).toBe(1);
  });

  it("group by tone/status/scope/sectionKind", () => {
    const byTone = openingStoryGroupProfiles(
      fixtureCandidates(), fixtureBeats(), sections9(), "tone");
    expect(byTone.find((g) => g.key === "quiet")?.candidateCount).toBe(2);
    expect(byTone.find((g) => g.key === "quiet")?.beatCount).toBe(8);
    const byStatus = openingStoryGroupProfiles(
      fixtureCandidates(), fixtureBeats(), sections9(), "status");
    expect(byStatus.find((g) => g.key === "alternate")?.launchedCount)
      .toBe(1);
    const byScope = openingStoryGroupProfiles(
      fixtureCandidates(), fixtureBeats(), sections9(), "scope");
    expect(byScope.find((g) => g.key === "document")?.candidateCount)
      .toBe(4);
    const byKind = openingStoryGroupProfiles(
      fixtureCandidates(), fixtureBeats(), sections9(), "sectionKind");
    expect(byKind.find((g) => g.key === "verse")?.beatCount).toBe(0);
    expect(byKind.find((g) => g.key === "scene")?.beatCount).toBe(15);
  });

  it("report headline mirrors the analysis", () => {
    const report = buildOpeningStoryDepthReport({
      candidates: fixtureCandidates(),
      beats: fixtureBeats(),
      sections: sections9(),
    });
    expect(report.headline).toEqual({
      candidateCount: 6, activeCandidateCount: 5, sectionCount: 9,
      beatCount: 15, taggedSectionCount: 6, coverage: 0.6667,
      chosenCount: 1, launchedCount: 4, unlaunchedChosenCount: 0,
      initialCount: 3, medianGroundingToIgnitionSpan: 2,
      leadInBeforeChosenIgnition: 2, topCandidateId: "harbour",
      topShare: 0.4, effectiveCandidateCount: 4.46,
    });
    expect(report.byEntryKind[0]?.key).toBe("ordinary-world");
    expect(report.byStatus.length).toBeGreaterThan(0);
    expect(report.byChapter.map((g) => g.key)).toEqual(["ch1", "ch2", "ch3"]);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("compare snapshots: deltas, added, removed", () => {
    const before = fixtureAnalysis();
    const afterCandidates = [
      ...fixtureCandidates().filter((c) => c.id !== "old"),
      candidate({ id: "new", name: "New entry", status: "drafting" }),
    ];
    const afterBeats = [
      ...fixtureBeats().filter((b) => b.candidateId !== "old" &&
        b.candidateId !== "saga"),
      beat("loop", "s1", { role: "first-line" }),
      beat("loop", "s1", { role: "protagonist-introduction" }),
      beat("loop", "s2", { role: "threshold-crossing" }),
    ];
    const after = analyzeOpeningStories(
      afterCandidates, afterBeats, sections9());
    const cmp = compareOpeningStoryAnalyses(before, after);
    expect(cmp.addedCandidateIds).toEqual(["new"]);
    expect(cmp.removedCandidateIds).toEqual(["old"]);
    expect(cmp.beatCountBefore).toBe(15);
    expect(cmp.beatCountAfter).toBe(13);
    expect(cmp.chosenCountBefore).toBe(1);
    expect(cmp.chosenCountAfter).toBe(1);
    expect(cmp.launchedCountBefore).toBe(4);
    expect(cmp.launchedCountAfter).toBe(3);
    // Largest absolute beat change first: loop +3, saga -3 (id order).
    expect(cmp.deltas[0]?.candidateId).toBe("loop");
    expect(cmp.deltas[0]?.beatCountDelta).toBe(3);
    expect(cmp.deltas[0]?.stateBefore).toBe("unplaced");
    expect(cmp.deltas[0]?.stateAfter).toBe("launched");
    expect(cmp.deltas[0]?.stateChanged).toBe(true);
    expect(cmp.deltas[0]?.shapeAfter).toBe("initial-compact");
    expect(cmp.deltas[1]?.candidateId).toBe("saga");
    expect(cmp.deltas[1]?.beatCountDelta).toBe(-3);
    const harbour = cmp.deltas.find((d) => d.candidateId === "harbour");
    expect(harbour?.beatCountDelta).toBe(0);
    expect(harbour?.groundingToIgnitionBefore).toBe(2);
    expect(harbour?.groundingToIgnitionAfter).toBe(2);
    expect(harbour?.statusChanged).toBe(false);
  });
});
