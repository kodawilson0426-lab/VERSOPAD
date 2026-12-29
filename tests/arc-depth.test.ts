// VersoPad wave16 lane3 — character arcs (descriptive): declared
// want/need/wound/flaw/beliefs, writer-tagged beats (stage,
// movement, agency, position, pressure), trajectory shapes, spread /
// gaps / returns, stage sequence, co-occurrence, concentration, and
// revision comparison. Pure model; fixtures are hand-counted so the
// arithmetic is checked, not just the shapes. No composite arc
// score exists to assert — each axis is checked on its own.
import { describe, expect, it } from "vitest";
import {
  analyzeCharacterArcs,
  arcAgencyById,
  arcBeatFor,
  arcBeatsForArc,
  arcBeatsForSection,
  arcDeclaredFields,
  arcDirectionChanges,
  arcGroupProfiles,
  arcKindById,
  arcMovementById,
  arcNameKey,
  arcSegmentOf,
  arcShapeById,
  arcStageById,
  arcStageRank,
  arcSectionsFromSections,
  arcStatusById,
  buildArcDepthReport,
  characterArcById,
  characterArcTrackFor,
  clampArcProminence,
  clampArcScale,
  classifyArcShape,
  compareArcAnalyses,
  pruneArcBeats,
  removeArcBeat,
  removeCharacterArc,
  sanitizeArcBeat,
  sanitizeArcBeats,
  sanitizeArcSection,
  sanitizeArcSections,
  sanitizeCharacterArc,
  sanitizeCharacterArcs,
  searchCharacterArcs,
  upsertArcBeat,
  upsertCharacterArc,
  type ArcBeat,
  type ArcSectionRef,
  type CharacterArc,
} from "../src/story/arcDepth";

const arc = (
  id: string,
  extra: Partial<CharacterArc> = {},
): CharacterArc => ({
  id, characterId: "", characterName: id, name: id,
  kind: "unspecified", status: "active",
  want: "", need: "", wound: "", flaw: "",
  startingBelief: "", endingBelief: "", stakes: "",
  colorToken: "", linkedThemeIds: [], linkedCharacterIds: [],
  createdAt: 0, updatedAt: 0,
  ...extra,
});

const beat = (
  arcId: string,
  sectionId: string,
  extra: Partial<ArcBeat> = {},
): ArcBeat => ({
  arcId, sectionId, stage: "unspecified", movement: "unspecified",
  agency: "unspecified", prominence: 2, position: null, pressure: null,
  note: "", evidence: "", updatedAt: 0,
  ...extra,
});

/** 12 sections, 100 words each; c1 = s1–s6, c2 = s7–s12. */
const sections12 = (): ArcSectionRef[] =>
  Array.from({ length: 12 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Scene ${i + 1}`,
    chapterId: i < 6 ? "c1" : "c2",
    kind: "scene",
    wordCount: 100,
  }));

/**
 * Mara (positive change): 7 beats at s1,s2,s4,s6,s8,s10,s12,
 * positions 1,2,3,4,3,7,9 (net +8, one valley at s8),
 * pressures 3,5,6,7,9,8,4 (mean 6, peak 9 at s8).
 * Tomas (corruption): 4 beats at s2,s5,s9,s11, positions 0,3,6,8.
 * Mara's grief (flat, same character): s6,s7 at 5, 5.5.
 * Total 13 beats; only s3 is untagged.
 */
const fixture = () => {
  const arcs = [
    arc("mara", {
      characterId: "char-mara", characterName: "Mara",
      name: "Mara learns to stay", kind: "positive-change",
      want: "the ferry licence", need: "to be chosen, not needed",
      startingBelief: "leaving first is safer",
      endingBelief: "staying can be a choice",
    }),
    arc("tomas", {
      characterId: "char-tomas", characterName: "Tomas",
      name: "Tomas sells the yard", kind: "corruption",
    }),
    arc("mara-grief", {
      characterId: "char-mara", characterName: "Mara",
      name: "Mara's grief", kind: "flat", status: "paused",
    }),
  ];
  const beats = [
    beat("mara", "s1", { stage: "setup", movement: "stasis",
      agency: "passive", position: 1, pressure: 3 }),
    beat("mara", "s2", { stage: "disruption", movement: "test",
      agency: "reactive", position: 2, pressure: 5 }),
    beat("mara", "s4", { stage: "resistance", movement: "retreat",
      agency: "reactive", prominence: 1, position: 3, pressure: 6 }),
    beat("mara", "s6", { stage: "midpoint", movement: "realization",
      agency: "proactive", prominence: 3, position: 4, pressure: 7 }),
    beat("mara", "s8", { stage: "crisis", movement: "cost",
      agency: "reactive", position: 3, pressure: 9 }),
    beat("mara", "s10", { stage: "choice", movement: "choice",
      agency: "proactive", prominence: 3, position: 7, pressure: 8 }),
    beat("mara", "s12", { stage: "resolution", movement: "advance",
      agency: "proactive", position: 9, pressure: 4 }),
    beat("tomas", "s2", { stage: "setup", position: 0 }),
    beat("tomas", "s5", { stage: "exploration", position: 3 }),
    beat("tomas", "s9", { stage: "crisis", position: 6 }),
    beat("tomas", "s11", { stage: "consequence", position: 8 }),
    beat("mara-grief", "s6", { position: 5 }),
    beat("mara-grief", "s7", { position: 5.5 }),
  ];
  return { arcs, beats, sections: sections12() };
};

describe("vocabularies and scale clamps", () => {
  it("looks up defs and ranks stages, unspecified outside the order", () => {
    expect(arcKindById("redemption")?.name).toBe("Redemption");
    expect(arcKindById("heroic")).toBeNull();
    expect(arcStatusById("paused")?.name).toBe("Paused");
    expect(arcStageById("choice")?.name).toBe("Choice");
    expect(arcMovementById("echo")?.name).toBe("Echo");
    expect(arcAgencyById("proactive")?.name).toBe("Proactive");
    expect(arcShapeById("valley")?.name).toBe("Valley");
    expect(arcStageRank("setup")).toBe(0);
    expect(arcStageRank("midpoint")).toBe(4);
    expect(arcStageRank("aftermath")).toBe(9);
    expect(arcStageRank("unspecified")).toBeNull();
  });

  it("clamps prominence and the 0–10 scale, keeping absence null", () => {
    expect(clampArcProminence(0)).toBe(1);
    expect(clampArcProminence(2)).toBe(2);
    expect(clampArcProminence(9)).toBe(3);
    expect(clampArcProminence("3")).toBeNull();
    expect(clampArcScale(-2)).toBe(0);
    expect(clampArcScale(12)).toBe(10);
    expect(clampArcScale(4.26)).toBe(4.3);
    expect(clampArcScale(null)).toBeNull();
    expect(clampArcScale(Number.NaN)).toBeNull();
  });

  it("splits document thirds by section count", () => {
    expect(arcSegmentOf(0, 12)).toBe(0);
    expect(arcSegmentOf(3, 12)).toBe(0);
    expect(arcSegmentOf(4, 12)).toBe(1);
    expect(arcSegmentOf(8, 12)).toBe(2);
    expect(arcSegmentOf(11, 12)).toBe(2);
    expect(arcSegmentOf(0, 0)).toBe(0);
  });
});

describe("sanitizing arcs, sections, and beats", () => {
  it("keeps partial arcs, defaults vocabularies, needs id + a name", () => {
    const cleaned = sanitizeCharacterArc({
      id: " a1 ", characterName: "  Mara  Vale ", kind: "heroic",
      status: "done", want: "  the   licence ",
      linkedThemeIds: ["t1", "t1", "", "t2"],
    });
    expect(cleaned?.id).toBe("a1");
    expect(cleaned?.characterName).toBe("Mara Vale");
    // No arc name supplied: the character name stands in.
    expect(cleaned?.name).toBe("Mara Vale");
    expect(cleaned?.kind).toBe("unspecified");
    expect(cleaned?.status).toBe("active");
    expect(cleaned?.want).toBe("the licence");
    expect(cleaned?.linkedThemeIds).toEqual(["t1", "t2"]);
    expect(sanitizeCharacterArc({ name: "No id" })).toBeNull();
    expect(sanitizeCharacterArc({ id: "x" })).toBeNull();
    expect(sanitizeCharacterArc("nope")).toBeNull();
    expect(arcNameKey("  Mara   Vale ")).toBe("mara vale");
  });

  it("dedupes arcs by id with the later record winning", () => {
    const arcs = sanitizeCharacterArcs([
      arc("a", { name: "First" }), arc("b"), arc("a", { name: "Second" }),
      { junk: true },
    ]);
    expect(arcs.map((a) => a.id)).toEqual(["a", "b"]);
    expect(arcs[0].name).toBe("Second");
    expect(sanitizeCharacterArcs("nope")).toEqual([]);
  });

  it("keeps the first of duplicate sections and counts drops", () => {
    const { sections, duplicateIds, dropped } = sanitizeArcSections([
      { id: "s1", title: "One" }, { id: "s2" },
      { id: "s1", title: "Again" }, { title: "no id" },
    ]);
    expect(sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(sections[0].title).toBe("One");
    expect(duplicateIds).toEqual(["s1"]);
    expect(dropped).toBe(1);
    expect(sanitizeArcSection({ id: "s", wordCount: -5 })?.wordCount)
      .toBeNull();
    expect(sanitizeArcSections(null))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
  });

  it("adapts structural sections with a word-count map", () => {
    const adapted = arcSectionsFromSections(
      [{ id: "s1", title: "One", chapterId: null },
       { id: "s2", kind: "verse" }],
      { s2: 40 },
    );
    expect(adapted).toEqual([
      { id: "s1", title: "One", chapterId: "", kind: "",
        wordCount: null },
      { id: "s2", title: "", chapterId: "", kind: "verse",
        wordCount: 40 },
    ]);
  });

  it("keeps partial beats: unknown vocab unspecified, scales clamped", () => {
    const cleaned = sanitizeArcBeat({
      arcId: "a", sectionId: "s1", stage: "climax",
      movement: "advance", agency: "loud", position: 14,
      pressure: "high",
    });
    expect(cleaned?.stage).toBe("unspecified");
    expect(cleaned?.movement).toBe("advance");
    expect(cleaned?.agency).toBe("unspecified");
    expect(cleaned?.prominence).toBe(2);
    expect(cleaned?.position).toBe(10);
    // Absent pressure stays null, never zero.
    expect(cleaned?.pressure).toBeNull();
    expect(sanitizeArcBeat({ arcId: "a" })).toBeNull();
    const deduped = sanitizeArcBeats([
      beat("a", "s1", { position: 1 }), beat("a", "s1", { position: 2 }),
      beat("a", "s2"),
    ]);
    expect(deduped).toHaveLength(2);
    expect(deduped[0].position).toBe(2);
  });
});

describe("CRUD, prune, declared fields, search", () => {
  it("upserts and removes arcs and beats purely", () => {
    const start = [arc("a"), arc("b")];
    const replaced = upsertCharacterArc(start, arc("a", { name: "A2" }));
    expect(replaced.ok).toBe(true);
    expect(replaced.arcs.map((x) => x.id)).toEqual(["b", "a"]);
    expect(start.map((x) => x.id)).toEqual(["a", "b"]); // untouched
    expect(upsertCharacterArc(start, { junk: 1 }).ok).toBe(false);
    expect(removeCharacterArc(start, "a").map((x) => x.id)).toEqual(["b"]);
    expect(characterArcById(start, "b")?.id).toBe("b");
    expect(characterArcById(start, "zz")).toBeNull();

    const beats = [beat("a", "s1", { position: 1 }), beat("a", "s2")];
    const edited = upsertArcBeat(beats, beat("a", "s1", { position: 5 }));
    expect(edited.ok).toBe(true);
    expect(arcBeatFor(edited.beats, "a", "s1")?.position).toBe(5);
    expect(upsertArcBeat(beats, null).ok).toBe(false);
    expect(removeArcBeat(beats, "a", "s1")).toHaveLength(1);
    expect(arcBeatsForArc(beats, "a")).toHaveLength(2);
    expect(arcBeatsForSection(beats, "s2")).toHaveLength(1);
    expect(arcBeatFor(beats, "a", "s9")).toBeNull();
  });

  it("prunes orphan beats with the missing side counted", () => {
    const pruned = pruneArcBeats(
      [beat("a", "s1"), beat("ghost", "s1"), beat("a", "gone"),
       beat("ghost", "gone")],
      ["a"], ["s1"],
    );
    expect(pruned.beats).toHaveLength(1);
    expect(pruned.pruned).toBe(3);
    // Missing both counts once, under the arc side.
    expect(pruned.orphanArcCount).toBe(2);
    expect(pruned.orphanSectionCount).toBe(1);
  });

  it("reports declared fields as a checklist", () => {
    const { arcs } = fixture();
    const declared = arcDeclaredFields(arcs[0]);
    expect(declared.present)
      .toEqual(["want", "need", "startingBelief", "endingBelief"]);
    expect(declared.missing).toEqual(["wound", "flaw", "stakes"]);
    expect(declared.completeness).toBe(0.5714); // 4/7
    expect(arcDeclaredFields(arcs[1]).completeness).toBe(0);
  });

  it("searches names and declared fields, empty query returns all", () => {
    const { arcs } = fixture();
    expect(searchCharacterArcs(arcs, "ferry").map((a) => a.id))
      .toEqual(["mara"]);
    expect(searchCharacterArcs(arcs, "MARA").map((a) => a.id))
      .toEqual(["mara", "mara-grief"]);
    expect(searchCharacterArcs(arcs, "  ")).toHaveLength(3);
    expect(searchCharacterArcs(arcs, "spaceship")).toEqual([]);
  });
});

describe("trajectory shape classification", () => {
  it("classifies every shape by its stated thresholds", () => {
    expect(classifyArcShape([])).toBe("untracked");
    expect(classifyArcShape([4])).toBe("single-point");
    expect(classifyArcShape([5, 5.5, 4.8])).toBe("flat"); // range 0.7
    expect(classifyArcShape([1, 2, 3, 4, 3, 7, 9])).toBe("rising");
    expect(classifyArcShape([9, 7, 6, 4])).toBe("falling");
    expect(classifyArcShape([6, 2, 3, 8])).toBe("valley");
    expect(classifyArcShape([2, 8, 7, 3])).toBe("peak");
    expect(classifyArcShape([2, 6, 3, 7, 3])).toBe("oscillating");
    // Excursions that end near the start; no interior extreme
    // clears both ends by epsilon, so neither valley nor peak.
    expect(classifyArcShape([1, 2.5, 1.2, 1.8])).toBe("returning");
    // Two direction changes is a journey with setbacks, not oscillation.
    expect(classifyArcShape([1, 4, 2, 6])).toBe("rising");
  });

  it("honours a custom epsilon and ignores sub-band jitter", () => {
    expect(classifyArcShape([1, 3], 3)).toBe("flat");
    expect(classifyArcShape([1, 3], 1)).toBe("rising");
    expect(classifyArcShape([1, 3], Number.NaN)).toBe("rising");
    // Steps of 0.4 are inside epsilon/2: no direction changes.
    expect(arcDirectionChanges([1, 1.4, 1, 1.4, 1])).toBe(0);
    expect(arcDirectionChanges([1, 3, 1, 3])).toBe(2);
    expect(arcDirectionChanges([])).toBe(0);
  });
});

describe("whole-document analysis (hand-counted fixture)", () => {
  const { arcs, beats, sections } = fixture();
  const analysis = analyzeCharacterArcs(arcs, beats, sections);
  const mara = characterArcTrackFor(analysis, "mara") as NonNullable<
    ReturnType<typeof characterArcTrackFor>>;
  const tomas = characterArcTrackFor(analysis, "tomas") as typeof mara;
  const grief = characterArcTrackFor(analysis, "mara-grief") as typeof mara;

  it("counts arcs, beats, and coverage", () => {
    expect(analysis.arcCount).toBe(3);
    expect(analysis.activeArcCount).toBe(2);
    expect(analysis.sectionCount).toBe(12);
    expect(analysis.beatCount).toBe(13);
    expect(analysis.danglingBeatCount).toBe(0);
    expect(analysis.taggedSectionCount).toBe(11);
    expect(analysis.coverage).toBe(0.9167);
    expect(analysis.untaggedSectionIds).toEqual(["s3"]);
    expect(analysis.byKind).toEqual([
      { kind: "positive-change", arcs: 1, beats: 7 },
      { kind: "flat", arcs: 1, beats: 2 },
      { kind: "corruption", arcs: 1, beats: 4 },
    ]);
    expect(analysis.byStatus).toEqual([
      { status: "active", arcs: 2, beats: 11 },
      { status: "paused", arcs: 1, beats: 2 },
    ]);
    expect(analysis.byShape).toEqual([
      { shape: "flat", arcs: 1 },
      { shape: "rising", arcs: 2 },
    ]);
    expect(analysis.observations[0]).toContain("13 beat(s)");
  });

  it("tracks Mara: spread, trajectory, pressure, stages, mixes", () => {
    expect(mara.beatCount).toBe(7);
    expect(mara.beatShare).toBe(0.5385); // 7/13
    expect(mara.spread).toBe(0.5833); // 7/12
    expect(mara.wordShare).toBe(0.5833); // 700 of 1200 words
    expect(mara.sectionIds)
      .toEqual(["s1", "s2", "s4", "s6", "s8", "s10", "s12"]);
    expect(mara.firstIndex).toBe(0);
    expect(mara.lastIndex).toBe(11);
    expect(mara.spanShare).toBe(1);
    expect(mara.longestGap).toBe(1);
    expect(mara.returns).toEqual([]); // gaps of 1 are continuations
    // s1–s2 form one run; the other five beats stand alone.
    expect(mara.runs).toHaveLength(6);
    expect(mara.runs[0]).toEqual({
      startIndex: 0, endIndex: 1, sectionIds: ["s1", "s2"], length: 2,
    });
    expect(mara.longestRun).toBe(2);
    expect(mara.segments.map((s) => s.beatCount)).toEqual([3, 2, 2]);
    expect(mara.segments.map((s) => s.meanPosition)).toEqual([2, 3.5, 8]);

    expect(mara.shape).toBe("rising");
    expect(mara.points.map((p) => p.position))
      .toEqual([1, 2, 3, 4, 3, 7, 9]);
    expect(mara.points[6].documentPosition).toBe(1);
    expect(mara.firstPosition).toBe(1);
    expect(mara.lastPosition).toBe(9);
    expect(mara.netChange).toBe(8);
    expect(mara.positionRange).toBe(8);
    expect(mara.meanPosition).toBe(4.14); // 29/7
    expect(mara.distanceToDeclaredEnd).toBe(1);
    expect(mara.stepsUp).toBe(5);
    expect(mara.stepsDown).toBe(1);
    expect(mara.stepsLevel).toBe(0);
    expect(mara.meanAbsStep).toBe(1.67); // 10/6
    expect(mara.largestStep)
      .toEqual({ fromSectionId: "s8", toSectionId: "s10", delta: 4 });
    expect(mara.directionChanges).toBe(2);
    expect(mara.turningPoints).toEqual([
      { sectionId: "s6", index: 5, position: 4, kind: "peak" },
      { sectionId: "s8", index: 7, position: 3, kind: "valley" },
    ]);

    expect(mara.pressureBeats).toBe(7);
    expect(mara.meanPressure).toBe(6); // 42/7
    expect(mara.peakPressure).toBe(9);
    expect(mara.peakPressureSectionId).toBe("s8");
    expect(mara.pressureNetChange).toBe(1); // 4 - 3

    expect(mara.presentStages).toEqual([
      "setup", "disruption", "resistance", "midpoint", "crisis",
      "choice", "resolution",
    ]);
    expect(mara.absentStages)
      .toEqual(["exploration", "consequence", "aftermath"]);
    expect(mara.stageCoverage).toBe(0.7);
    expect(mara.firstStage).toBe("setup");
    expect(mara.lastStage).toBe("resolution");
    expect(mara.stageRegressions).toEqual([]);
    expect(mara.reachedResolution).toBe(true);
    expect(mara.agencyMix).toEqual([
      { id: "passive", beats: 1, share: 0.1429 },
      { id: "reactive", beats: 3, share: 0.4286 },
      { id: "proactive", beats: 3, share: 0.4286 },
    ]);
    expect(mara.movementMix).toHaveLength(7);
    expect(mara.prominenceCounts).toEqual({ 1: 1, 2: 4, 3: 2 });
    expect(mara.meanProminence).toBe(2.14); // 15/7
    expect(mara.declaredCompleteness).toBe(0.5714);
  });

  it("tracks Tomas: gaps, returns, and a clean climb", () => {
    expect(tomas.beatCount).toBe(4);
    expect(tomas.spread).toBe(0.3333);
    expect(tomas.longestGap).toBe(3); // s5 -> s9 skips s6,s7,s8
    expect(tomas.returns).toEqual([
      { sectionId: "s5", index: 4, absentSections: 2 },
      { sectionId: "s9", index: 8, absentSections: 3 },
    ]);
    expect(tomas.shape).toBe("rising");
    expect(tomas.netChange).toBe(8);
    expect(tomas.distanceToDeclaredEnd).toBe(2);
    expect(tomas.reachedResolution).toBe(false);
    // No pressure tagged anywhere: nulls, not zeros.
    expect(tomas.meanPressure).toBeNull();
    expect(tomas.peakPressure).toBeNull();
    expect(tomas.pressureNetChange).toBeNull();
  });

  it("tracks the flat grief arc and its consecutive run", () => {
    expect(grief.shape).toBe("flat");
    expect(grief.runs).toEqual([
      { startIndex: 5, endIndex: 6, sectionIds: ["s6", "s7"], length: 2 },
    ]);
    expect(grief.longestRun).toBe(2);
    expect(grief.netChange).toBe(0.5);
    expect(grief.stepsLevel).toBe(1); // 0.5 is inside epsilon/2 boundary
    expect(grief.stepsUp).toBe(0);
  });

  it("profiles sections, co-occurrence, characters, concentration", () => {
    const s2 = analysis.sectionProfiles[1];
    expect(s2.arcIds).toEqual(["mara", "tomas"]);
    expect(s2.meanPosition).toBe(1); // (2 + 0) / 2
    const s3 = analysis.sectionProfiles[2];
    expect(s3.beatCount).toBe(0);
    expect(s3.meanPosition).toBeNull();
    expect(s3.maxProminence).toBeNull();
    expect(analysis.sectionProfiles[5].maxProminence).toBe(3); // s6

    // Mara∩Tomas = {s2}, union 10. Mara∩grief = {s6}, union 8.
    // Tied on shared count; arcIdB order breaks the tie.
    expect(analysis.cooccurrences).toEqual([
      { arcIdA: "mara", arcIdB: "mara-grief", sharedSections: 1,
        sharedSectionIds: ["s6"], jaccard: 0.125 },
      { arcIdA: "mara", arcIdB: "tomas", sharedSections: 1,
        sharedSectionIds: ["s2"], jaccard: 0.1 },
    ]);

    expect(analysis.characters).toHaveLength(2);
    const maraChar = analysis.characters[0];
    expect(maraChar.characterKey).toBe("char-mara");
    expect(maraChar.arcIds).toEqual(["mara", "mara-grief"]);
    expect(maraChar.beatCount).toBe(9);
    expect(maraChar.kinds).toEqual(["positive-change", "flat"]);
    expect(maraChar.statuses).toEqual(["active", "paused"]);

    // Shares 7/13, 4/13, 2/13: H = 0.9840, exp(H) = 2.68.
    expect(analysis.concentration.entropy).toBe(0.984);
    expect(analysis.concentration.effectiveArcCount).toBe(2.68);
    expect(analysis.concentration.topArcId).toBe("mara");
    expect(analysis.concentration.topShare).toBe(0.5385);
  });

  it("groups presence by chapter and kind", () => {
    const byChapter = arcGroupProfiles(arcs, beats, sections, "chapter");
    expect(byChapter.map((g) => g.groupId)).toEqual(["c1", "c2"]);
    expect(byChapter[0].sectionCount).toBe(6);
    expect(byChapter[0].taggedSectionCount).toBe(5); // s3 untagged
    expect(byChapter[0].arcCounts)
      .toEqual({ mara: 4, tomas: 2, "mara-grief": 1 });
    expect(byChapter[0].dominantArcIds).toEqual(["mara"]);
    expect(byChapter[1].taggedSectionCount).toBe(6);
    expect(byChapter[1].arcCounts)
      .toEqual({ mara: 3, tomas: 2, "mara-grief": 1 });
    const byKind = arcGroupProfiles(arcs, beats, sections, "kind");
    expect(byKind).toHaveLength(1);
    expect(byKind[0].groupId).toBe("scene");
    expect(byKind[0].taggedSectionCount).toBe(11);
  });

  it("builds the combined report headline", () => {
    const report = buildArcDepthReport({ arcs, beats, sections });
    expect(report.headline).toEqual({
      arcCount: 3, activeArcCount: 2, characterCount: 2,
      sectionCount: 12, beatCount: 13, taggedSectionCount: 11,
      coverage: 0.9167, topArcId: "mara", topShare: 0.5385,
      effectiveArcCount: 2.68, landedArcCount: 1,
    });
    expect(report.byChapter).toHaveLength(2);
    expect(report.notes).toEqual([]);
  });
});

describe("edge cases and notes", () => {
  it("handles empty input without inventing numbers", () => {
    const analysis = analyzeCharacterArcs([], [], []);
    expect(analysis.arcCount).toBe(0);
    expect(analysis.coverage).toBe(0);
    expect(analysis.concentration)
      .toEqual({ entropy: 0, effectiveArcCount: 0,
        topArcId: null, topShare: 0 });
    expect(analysis.observations[0]).toContain("No character arcs");
    const declaredOnly = analyzeCharacterArcs([arc("a")], [], []);
    expect(declaredOnly.observations[0]).toContain("no sections");
    expect(declaredOnly.tracks[0].shape).toBe("untracked");
    expect(declaredOnly.tracks[0].wordShare).toBeNull();
    expect(declaredOnly.notes.map((n) => n.code)).toContain("arc-no-beats");
  });

  it("counts dangling beats and duplicate sections as notes", () => {
    const analysis = analyzeCharacterArcs(
      [arc("a")],
      [beat("a", "s1"), beat("ghost", "s1"), beat("a", "gone")],
      [{ id: "s1", title: "", chapterId: "", kind: "", wordCount: null },
       { id: "s1", title: "", chapterId: "", kind: "", wordCount: null }],
    );
    expect(analysis.beatCount).toBe(1);
    expect(analysis.danglingBeatCount).toBe(2);
    expect(analysis.notes.map((n) => n.code)).toEqual([
      "arc-duplicate-section-ids", "arc-dangling-beats",
    ]);
  });

  it("reports stage regressions as shape, not error", () => {
    const analysis = analyzeCharacterArcs(
      [arc("a")],
      [beat("a", "s1", { stage: "crisis", position: 5 }),
       beat("a", "s2", { stage: "setup", position: 1 }),
       beat("a", "s3", { stage: "choice", position: 8 })],
      sections12().slice(0, 3),
    );
    const track = analysis.tracks[0];
    expect(track.stageRegressions).toEqual([
      { sectionId: "s2", index: 1, stage: "setup", afterStage: "crisis" },
    ]);
    expect(track.shape).toBe("valley");
    expect(analysis.notes.map((n) => n.code))
      .toContain("arc-stage-regressions");
  });

  it("flags completed-without-resolution and partial positions", () => {
    const analysis = analyzeCharacterArcs(
      [arc("a", { status: "completed" })],
      [beat("a", "s1", { stage: "setup", position: 1 }),
       beat("a", "s2", { stage: "choice" })],
      sections12().slice(0, 2),
    );
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("arc-completed-without-resolution");
    expect(codes).toContain("arc-partial-positions");
    expect(analysis.tracks[0].shape).toBe("single-point");
    expect(analysis.tracks[0].netChange).toBeNull();
    expect(analysis.tracks[0].unpositionedBeats).toBe(1);
  });

  it("withholds word share when any section lacks a count", () => {
    const partial = sections12();
    partial[3] = { ...partial[3], wordCount: null };
    const { arcs, beats } = fixture();
    const analysis = analyzeCharacterArcs(arcs, beats, partial);
    expect(analysis.tracks[0].wordShare).toBeNull();
    expect(analysis.tracks[0].spread).toBe(0.5833); // spread unaffected
  });

  it("respects return threshold and shape epsilon options", () => {
    const { arcs, beats, sections } = fixture();
    const strict = analyzeCharacterArcs(arcs, beats, sections,
      { returnAbsentSections: 3 });
    const tomas = characterArcTrackFor(strict, "tomas") as NonNullable<
      ReturnType<typeof characterArcTrackFor>>;
    expect(tomas.returns).toEqual([
      { sectionId: "s9", index: 8, absentSections: 3 },
    ]);
    const wide = analyzeCharacterArcs(arcs, beats, sections,
      { shapeEpsilon: 9 });
    expect(wide.tracks[0].shape).toBe("flat"); // range 8 within band
  });

  it("orders beats by document order, not input order", () => {
    const analysis = analyzeCharacterArcs(
      [arc("a")],
      [beat("a", "s3", { position: 9 }), beat("a", "s1", { position: 1 })],
      sections12().slice(0, 3),
    );
    expect(analysis.tracks[0].sectionIds).toEqual(["s1", "s3"]);
    expect(analysis.tracks[0].netChange).toBe(8);
  });
});

describe("snapshot comparison", () => {
  it("diffs beats, spread, shape, and endpoint per arc", () => {
    const { arcs, beats, sections } = fixture();
    const before = analyzeCharacterArcs(arcs, beats, sections);
    const afterBeats = [
      ...beats.filter((b) => b.arcId !== "mara-grief"),
      beat("tomas", "s12", { stage: "aftermath", position: 10 }),
    ];
    const afterArcs = [...arcs.slice(0, 2), arc("new-arc")];
    const after = analyzeCharacterArcs(afterArcs, afterBeats, sections);
    const comparison = compareArcAnalyses(before, after);
    expect(comparison.addedArcIds).toEqual(["new-arc"]);
    expect(comparison.removedArcIds).toEqual(["mara-grief"]);
    expect(comparison.beatCountBefore).toBe(13);
    expect(comparison.beatCountAfter).toBe(12);
    const tomasDelta = comparison.deltas.find((d) => d.arcId === "tomas");
    expect(tomasDelta?.beatCountDelta).toBe(1);
    expect(tomasDelta?.shapeChanged).toBe(false);
    expect(tomasDelta?.lastPositionBefore).toBe(8);
    expect(tomasDelta?.lastPositionAfter).toBe(10);
    const maraDelta = comparison.deltas.find((d) => d.arcId === "mara");
    expect(maraDelta?.beatCountDelta).toBe(0);
    // Largest absolute change first.
    expect(comparison.deltas[0].arcId).toBe("tomas");
  });
});
