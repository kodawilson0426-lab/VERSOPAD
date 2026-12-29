// Wave14 lane3 — theme tracking (descriptive). Pure model only:
// writer-declared themes, writer-tagged presence (mode/stance/
// prominence), presence shapes, co-occurrence, concentration, and a
// cue-word surface scan that is never treated as presence.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_RETURN_ABSENT_SECTIONS, MAX_THEME_CUE_WORDS,
  THEME_MODES, THEME_MODE_DEFS, THEME_PRESENCE_SHAPES,
  THEME_PROMINENCE_DEFS, THEME_SEGMENTS, THEME_STANCES,
  THEME_STANCE_DEFS, analyzeThemes, buildThemeDepthReport,
  clampThemeProminence, classifyThemePresenceShape,
  compareThemeAnalyses, pruneThemeTags, removeThemeDefinition,
  removeThemeTag, sanitizeThemeDefinition, sanitizeThemeDefinitions,
  sanitizeThemeSection, sanitizeThemeSections, sanitizeThemeTag,
  sanitizeThemeTags, scanThemeCues, themeCueCoverage,
  themeCueHitsInSection, themeConcentration, themeGroupProfiles,
  themeModeById, themeNameKey, themePresenceShapeById,
  themeSegmentOf, themeStanceById, themeTagFor, themeTagKey,
  themeTrackFor, upsertThemeDefinition, upsertThemeTag,
  type ThemeDefinition, type ThemeSectionRef, type ThemeTag,
} from "../src/story/themeDepth";

const theme = (
  partial: Partial<ThemeDefinition> & { id: string; name: string },
): ThemeDefinition => sanitizeThemeDefinition(partial) as ThemeDefinition;

const sections9 = (): ThemeSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const tag = (
  themeId: string, sectionId: string,
  partial: Partial<ThemeTag> = {},
): ThemeTag => sanitizeThemeTag({ themeId, sectionId, ...partial }) as ThemeTag;

// Grief: s1, s2, s5, s8, s9. Duty: s2, s5, s8 (inside grief's set).
// Hope: declared, never tagged.
const fixtureThemes = (): ThemeDefinition[] => [
  theme({
    id: "grief", name: "Grief",
    statement: "Grief is love with nowhere to go.",
    cueWords: ["grief", "letting go", "go"],
    colorToken: "amber", linkedMotifIds: ["brass-key"],
  }),
  theme({ id: "duty", name: "Duty", statement: "Duty outlasts desire." }),
  theme({ id: "hope", name: "Hope", question: "Can hope be earned?" }),
];

const fixtureTags = (): ThemeTag[] => [
  tag("grief", "s1", { mode: "stated", stance: "affirms", prominence: 3 }),
  tag("grief", "s2", { mode: "enacted", stance: "complicates", prominence: 2 }),
  tag("grief", "s5", { mode: "symbolized", stance: "questions", prominence: 2 }),
  tag("grief", "s8", { mode: "echoed", stance: "contradicts", prominence: 3 }),
  tag("grief", "s9", { mode: "stated", stance: "affirms", prominence: 2 }),
  tag("duty", "s2", { mode: "embodied", stance: "affirms", prominence: 2 }),
  tag("duty", "s5", { mode: "enacted", stance: "affirms", prominence: 3 }),
  tag("duty", "s8", { mode: "questioned", stance: "unresolved", prominence: 1 }),
];

describe("vocabulary catalogs", () => {
  it("defs cover every mode, stance, prominence, and shape exactly", () => {
    expect(THEME_MODE_DEFS.map((d) => d.id)).toEqual([...THEME_MODES]);
    expect(THEME_STANCE_DEFS.map((d) => d.id)).toEqual([...THEME_STANCES]);
    expect(THEME_PROMINENCE_DEFS.map((d) => d.value)).toEqual([1, 2, 3]);
    expect(THEME_PRESENCE_SHAPES.map((d) => d.id)).toEqual([
      "absent", "single", "bookended", "sustained", "early", "late",
      "clustered", "intermittent",
    ]);
    for (const def of [...THEME_MODE_DEFS, ...THEME_STANCE_DEFS,
      ...THEME_PRESENCE_SHAPES]) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
    expect(themeModeById("enacted")?.name).toBe("Enacted");
    expect(themeModeById("nope")).toBeNull();
    expect(themeStanceById("complicates")?.name).toBe("Complicates");
    expect(themePresenceShapeById("bookended")?.name).toBe("Bookended");
    expect(THEME_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(DEFAULT_THEME_RETURN_ABSENT_SECTIONS).toBe(2);
  });

  it("clamps prominence onto 1–3 and rejects non-numbers", () => {
    expect(clampThemeProminence(0)).toBe(1);
    expect(clampThemeProminence(9)).toBe(3);
    expect(clampThemeProminence(2.4)).toBe(2);
    expect(clampThemeProminence(2.5)).toBe(3);
    expect(clampThemeProminence(Number.NaN)).toBeNull();
    expect(clampThemeProminence("2")).toBeNull();
  });
});

describe("theme definitions", () => {
  it("sanitizes, dedupes cue words and links, applies defaults", () => {
    const t = sanitizeThemeDefinition({
      id: " grief ", name: "  Grief  ",
      statement: " Love  with nowhere to go. ",
      cueWords: ["Grief", "grief", " letting go ", "", 7],
      linkedMotifIds: ["key", "key", " door "],
      linkedCharacterIds: "nope",
      archived: "yes",
      createdAt: 12.9, updatedAt: -5,
    });
    expect(t).toEqual({
      id: "grief", name: "Grief",
      statement: "Love with nowhere to go.", question: "",
      cueWords: ["Grief", "letting go"], colorToken: "",
      linkedMotifIds: ["key", "door"], linkedCharacterIds: [],
      archived: false, createdAt: 12, updatedAt: 0,
    });
    expect(sanitizeThemeDefinition({ name: "Grief" })).toBeNull();
    expect(sanitizeThemeDefinition({ id: "g" })).toBeNull();
    expect(sanitizeThemeDefinition(null)).toBeNull();
    expect(sanitizeThemeDefinition([])).toBeNull();
  });

  it("caps cue words and keeps the later duplicate id", () => {
    const many = sanitizeThemeDefinition({
      id: "g", name: "G",
      cueWords: Array.from({ length: 40 }, (_, i) => `cue${i}`),
    });
    expect(many?.cueWords).toHaveLength(MAX_THEME_CUE_WORDS);
    const list = sanitizeThemeDefinitions([
      { id: "a", name: "First" }, { id: "b", name: "Bee" },
      { id: "a", name: "Second" }, "junk",
    ]);
    expect(list.map((t) => [t.id, t.name]))
      .toEqual([["a", "Second"], ["b", "Bee"]]);
    expect(sanitizeThemeDefinitions("nope")).toEqual([]);
  });

  it("upsert/remove are pure; invalid upsert is a no-op", () => {
    const start = [theme({ id: "a", name: "A" })];
    const added = upsertThemeDefinition(start, { id: "b", name: "B" });
    expect(added.ok).toBe(true);
    expect(added.themes.map((t) => t.id)).toEqual(["a", "b"]);
    expect(start.map((t) => t.id)).toEqual(["a"]);
    const replaced = upsertThemeDefinition(added.themes,
      { id: "a", name: "A2" });
    expect(replaced.themes.map((t) => t.name)).toEqual(["B", "A2"]);
    expect(upsertThemeDefinition(start, { id: "x" }).ok).toBe(false);
    expect(removeThemeDefinition(added.themes, "a").map((t) => t.id))
      .toEqual(["b"]);
    expect(themeNameKey("  Freedom   Versus Duty "))
      .toBe("freedom versus duty");
  });
});

describe("sections and tags", () => {
  it("sanitizes sections; first duplicate wins, junk dropped", () => {
    expect(sanitizeThemeSection({ id: "s1", wordCount: 250.8 }))
      .toEqual({
        id: "s1", title: "", chapterId: "", kind: "", wordCount: 250,
      });
    expect(sanitizeThemeSection({ title: "No id" })).toBeNull();
    const result = sanitizeThemeSections([
      { id: "s1", title: "One" }, { id: "s2" },
      { id: "s1", title: "Again" }, { title: "junk" }, null,
    ]);
    expect(result.sections.map((s) => [s.id, s.title]))
      .toEqual([["s1", "One"], ["s2", ""]]);
    expect(result.duplicateIds).toEqual(["s1"]);
    expect(result.dropped).toBe(2);
    expect(sanitizeThemeSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
  });

  it("keeps partial tags: unknown mode/stance and missing prominence", () => {
    expect(sanitizeThemeTag({
      themeId: "grief", sectionId: "s1",
      mode: "loud", stance: "maybe", note: " the letter ",
    })).toEqual({
      themeId: "grief", sectionId: "s1", mode: "unspecified",
      stance: "unspecified", prominence: 2, note: "the letter",
      evidence: "", updatedAt: 0,
    });
    expect(sanitizeThemeTag({ themeId: "grief" })).toBeNull();
    expect(sanitizeThemeTag({ sectionId: "s1" })).toBeNull();
  });

  it("dedupes tags later-wins; upsert/remove/lookup/prune", () => {
    const tags = sanitizeThemeTags([
      { themeId: "g", sectionId: "s1", prominence: 1 },
      { themeId: "g", sectionId: "s2" },
      { themeId: "g", sectionId: "s1", prominence: 3 },
      "junk",
    ]);
    expect(tags.map((t) => [themeTagKey(t), t.prominence]))
      .toEqual([["g|s1", 3], ["g|s2", 2]]);
    const upserted = upsertThemeTag(tags,
      { themeId: "g", sectionId: "s2", mode: "stated" });
    expect(upserted.ok).toBe(true);
    expect(themeTagFor(upserted.tags, "g", "s2")?.mode).toBe("stated");
    expect(themeTagFor(upserted.tags, "g", "s9")).toBeNull();
    expect(upsertThemeTag(tags, { themeId: "g" }).ok).toBe(false);
    expect(removeThemeTag(upserted.tags, "g", "s1")
      .map((t) => t.sectionId)).toEqual(["s2"]);
    const pruned = pruneThemeTags(
      [...tags, tag("ghost", "s1"), tag("g", "gone"), tag("ghost", "gone")],
      ["g"], ["s1", "s2"]);
    expect(pruned.tags).toHaveLength(2);
    expect(pruned.pruned).toBe(3);
    expect(pruned.orphanThemeCount).toBe(2); // both-missing counts here
    expect(pruned.orphanSectionCount).toBe(1);
  });
});

describe("presence shape classification (descriptive)", () => {
  it("names each shape by the documented rules", () => {
    expect(classifyThemePresenceShape([], 9)).toBe("absent");
    expect(classifyThemePresenceShape([4], 9)).toBe("single");
    expect(classifyThemePresenceShape([0, 8], 9)).toBe("bookended");
    expect(classifyThemePresenceShape([0, 1, 7, 8], 9)).toBe("bookended");
    // Bookended is checked before sustained.
    expect(classifyThemePresenceShape([0, 1, 4, 5], 6)).toBe("bookended");
    expect(classifyThemePresenceShape([0, 1, 2, 3, 4, 5, 6], 10))
      .toBe("sustained"); // exactly 0.7 spread
    expect(classifyThemePresenceShape([0, 1], 12)).toBe("early");
    expect(classifyThemePresenceShape([0, 2], 7)).toBe("early"); // pos 1/3
    expect(classifyThemePresenceShape([10, 11], 12)).toBe("late");
    expect(classifyThemePresenceShape([8, 9, 10, 11], 20)).toBe("clustered");
    expect(classifyThemePresenceShape([0, 5, 11], 12)).toBe("intermittent");
    expect(classifyThemePresenceShape([0, 1, 4, 7, 8], 9))
      .toBe("intermittent");
  });

  it("ignores duplicates and out-of-range indexes", () => {
    expect(classifyThemePresenceShape([8, 0, 0, 99, -1], 9)).toBe("bookended");
    expect(classifyThemePresenceShape([0, 1], 0)).toBe("absent");
    expect(themeSegmentOf(0, 9)).toBe(0);
    expect(themeSegmentOf(3, 9)).toBe(1);
    expect(themeSegmentOf(8, 9)).toBe(2);
    expect(themeSegmentOf(5, 0)).toBe(0);
  });
});

describe("analyzeThemes", () => {
  it("derives the grief track: spread, returns, runs, segments, mixes", () => {
    const analysis = analyzeThemes(fixtureThemes(), fixtureTags(), sections9());
    const grief = themeTrackFor(analysis, "grief");
    expect(grief).not.toBeNull();
    expect(grief?.taggedSectionIds).toEqual(["s1", "s2", "s5", "s8", "s9"]);
    expect(grief?.tagCount).toBe(5);
    expect(grief?.spread).toBe(0.5556);
    expect(grief?.wordShare).toBe(0.5556); // 500 of 900 words
    expect(grief?.first).toEqual({ sectionId: "s1", sectionIndex: 0, position: 0 });
    expect(grief?.last).toEqual({ sectionId: "s9", sectionIndex: 8, position: 1 });
    expect(grief?.longestAbsence).toBe(2);
    expect(grief?.returns.map((r) => [r.sectionId, r.previousSectionId, r.absentSections]))
      .toEqual([["s5", "s2", 2], ["s8", "s5", 2]]);
    expect(grief?.endsWithReturn).toBe(false);
    expect(grief?.runs.map((r) => [r.startSectionId, r.endSectionId, r.length]))
      .toEqual([["s1", "s2", 2], ["s5", "s5", 1], ["s8", "s9", 2]]);
    expect(grief?.longestRun?.startSectionId).toBe("s1");
    expect(grief?.segments).toEqual([
      { segment: "opening", sectionCount: 3, taggedCount: 2, shareOfTheme: 0.4, coverage: 0.6667 },
      { segment: "middle", sectionCount: 3, taggedCount: 1, shareOfTheme: 0.2, coverage: 0.3333 },
      { segment: "closing", sectionCount: 3, taggedCount: 2, shareOfTheme: 0.4, coverage: 0.6667 },
    ]);
    expect(grief?.modeCounts).toEqual({
      stated: 2, enacted: 1, symbolized: 1, embodied: 0,
      questioned: 0, echoed: 1, unspecified: 0,
    });
    expect(grief?.stanceCounts).toEqual({
      affirms: 2, complicates: 1, contradicts: 1, questions: 1,
      unresolved: 0, unspecified: 0,
    });
    expect(grief?.prominenceCounts).toEqual({ 1: 0, 2: 3, 3: 2 });
    expect(grief?.meanProminence).toBe(2.4);
    expect(grief?.foregroundCount).toBe(2);
    expect(grief?.foregroundShare).toBe(0.4);
    expect(grief?.distinctModes).toBe(4);
    expect(grief?.distinctStances).toBe(4);
    expect(grief?.firstStance).toBe("affirms");
    expect(grief?.lastStance).toBe("affirms");
    expect(grief?.stanceReversals).toBe(1); // contradicts -> affirms
    expect(grief?.stanceTransitions).toEqual([
      { from: "affirms", to: "complicates", count: 1 },
      { from: "complicates", to: "questions", count: 1 },
      { from: "contradicts", to: "affirms", count: 1 },
      { from: "questions", to: "contradicts", count: 1 },
    ]);
    expect(grief?.shape).toBe("intermittent");
    expect(grief?.summary).toContain("tagged in 5 of 9 sections");
    expect(grief?.summary).toContain("returns 2 times");
  });

  it("derives duty/hope tracks and document-level totals", () => {
    const analysis = analyzeThemes(fixtureThemes(), fixtureTags(), sections9());
    const duty = themeTrackFor(analysis, "duty");
    expect(duty?.taggedSectionIds).toEqual(["s2", "s5", "s8"]);
    expect(duty?.endsWithReturn).toBe(true);
    expect(duty?.returns).toHaveLength(2);
    const hope = themeTrackFor(analysis, "hope");
    expect(hope?.shape).toBe("absent");
    expect(hope?.first).toBeNull();
    expect(hope?.longestAbsence).toBeNull();
    expect(hope?.meanProminence).toBeNull();
    expect(hope?.wordShare).toBe(0);
    expect(hope?.summary).toContain("not tagged in any section yet");
    expect(themeTrackFor(analysis, "ghost")).toBeNull();

    expect(analysis.sectionCount).toBe(9);
    expect(analysis.themeCount).toBe(3);
    expect(analysis.activeThemeCount).toBe(3);
    expect(analysis.tagCount).toBe(8);
    expect(analysis.taggedSectionCount).toBe(5);
    expect(analysis.untaggedSectionIds).toEqual(["s3", "s4", "s6", "s7"]);
    expect(analysis.coverage).toBe(0.5556);
    expect(analysis.orphanThemeTagCount).toBe(0);
    expect(analysis.observations[0]).toBe("8 theme tags across 5 of 9 sections.");
    expect(analysis.observations.join(" ")).toContain("Widest presence is “Grief”");
    expect(analysis.notes.map((n) => n.code)).toContain("theme-never-tagged");
    expect(analysis.notes.map((n) => n.code)).toContain("sections-untagged");
    // Hope has a question, so no without-statement note.
    expect(analysis.notes.map((n) => n.code))
      .not.toContain("theme-without-statement");
  });

  it("section profiles list themes in definition order with modes", () => {
    const analysis = analyzeThemes(fixtureThemes(), fixtureTags(), sections9());
    expect(analysis.sectionProfiles[1]).toEqual({
      sectionId: "s2", index: 1, title: "Section 2",
      themeIds: ["grief", "duty"], tagCount: 2,
      foregroundThemeIds: [], modes: ["enacted", "embodied"],
    });
    expect(analysis.sectionProfiles[4].foregroundThemeIds).toEqual(["duty"]);
    expect(analysis.sectionProfiles[2].tagCount).toBe(0);
  });

  it("co-occurrence: subset, never-together, always-together, jaccard", () => {
    const analysis = analyzeThemes(fixtureThemes(), fixtureTags(), sections9());
    // Pairs with an untagged theme have a union, so they are included.
    expect(analysis.cooccurrence.map((c) => [c.themeAId, c.themeBId, c.relation]))
      .toEqual([
        ["grief", "duty", "b-within-a"],
        // Zero-shared ties break by theme id: duty before grief.
        ["duty", "hope", "never-together"],
        ["grief", "hope", "never-together"],
      ]);
    const pair = analysis.cooccurrence[0];
    expect(pair.sharedSectionIds).toEqual(["s2", "s5", "s8"]);
    expect(pair.unionCount).toBe(5);
    expect(pair.jaccard).toBe(0.6);
    expect(pair.onlyACount).toBe(2);
    expect(pair.onlyBCount).toBe(0);

    const twins = analyzeThemes(
      [theme({ id: "a", name: "A", statement: "a" }),
       theme({ id: "b", name: "B", statement: "b" }),
       theme({ id: "c", name: "C", statement: "c" })],
      [tag("a", "s1"), tag("b", "s1"), tag("a", "s2"), tag("b", "s2"),
       tag("c", "s3")],
      sections9().slice(0, 3),
    );
    expect(twins.cooccurrence[0]).toMatchObject({
      themeAId: "a", themeBId: "b", relation: "always-together",
      jaccard: 1,
    });
    expect(twins.observations.join(" "))
      .toContain("exactly the same 2 sections");
  });

  it("concentration: entropy and effective theme count", () => {
    const even = themeConcentration([
      { themeId: "a", tagCount: 2 }, { themeId: "b", tagCount: 2 },
    ]);
    expect(even).toMatchObject({
      totalTags: 4, taggedThemeCount: 2, topShare: 0.5,
      entropy: 0.6931, effectiveThemeCount: 2,
    });
    const skewed = themeConcentration([
      { themeId: "a", tagCount: 3 }, { themeId: "b", tagCount: 1 },
      { themeId: "c", tagCount: 0 },
    ]);
    expect(skewed.topThemeId).toBe("a");
    expect(skewed.topShare).toBe(0.75);
    expect(skewed.entropy).toBe(0.5623);
    expect(skewed.effectiveThemeCount).toBe(1.75);
    expect(skewed.shares.map((s) => s.themeId)).toEqual(["a", "b", "c"]);
    expect(themeConcentration([])).toEqual({
      totalTags: 0, taggedThemeCount: 0, topThemeId: null, topShare: 0,
      entropy: 0, effectiveThemeCount: 0, shares: [],
    });
    const analysis = analyzeThemes(fixtureThemes(), fixtureTags(), sections9());
    expect(analysis.concentration.topThemeId).toBe("grief");
    expect(analysis.concentration.topShare).toBe(0.625); // 5 of 8
  });

  it("word share needs every word count; returns honor the option", () => {
    const partial = sections9();
    partial[3] = { ...partial[3], wordCount: null };
    const analysis = analyzeThemes(fixtureThemes(), fixtureTags(), partial);
    expect(themeTrackFor(analysis, "grief")?.wordShare).toBeNull();

    const weighted: ThemeSectionRef[] = [
      { id: "a", title: "", chapterId: "", kind: "", wordCount: 100 },
      { id: "b", title: "", chapterId: "", kind: "", wordCount: 300 },
      { id: "c", title: "", chapterId: "", kind: "", wordCount: 600 },
    ];
    const one = analyzeThemes(
      [theme({ id: "g", name: "G", statement: "g" })],
      [tag("g", "b")], weighted);
    expect(one.tracks[0].wordShare).toBe(0.3);
    expect(one.tracks[0].shape).toBe("single");

    const strict = analyzeThemes(
      fixtureThemes(), fixtureTags(), sections9(),
      { returnAfterAbsentSections: 3 });
    expect(themeTrackFor(strict, "grief")?.returns).toEqual([]);
    const loose = analyzeThemes(
      fixtureThemes(), fixtureTags(), sections9(),
      { returnAfterAbsentSections: 0 }); // clamped to 1
    expect(themeTrackFor(loose, "grief")?.returns).toHaveLength(2);
  });

  it("orphans, duplicate names, archived and statement notes", () => {
    const themes = [
      theme({ id: "g1", name: "Grief", statement: "one" }),
      theme({ id: "g2", name: " grief " }),
      theme({ id: "old", name: "Old", statement: "x", archived: true }),
    ];
    const analysis = analyzeThemes(themes, [
      tag("g1", "s1"), tag("old", "s1"),
      tag("ghost", "s1"), tag("g1", "gone"),
    ], sections9());
    expect(analysis.tagCount).toBe(2);
    expect(analysis.orphanThemeTagCount).toBe(1);
    expect(analysis.orphanSectionTagCount).toBe(1);
    expect(analysis.duplicateThemeNames)
      .toEqual([{ key: "grief", themeIds: ["g1", "g2"] }]);
    expect(analysis.activeThemeCount).toBe(2);
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("orphan-theme-tag");
    expect(codes).toContain("orphan-section-tag");
    expect(codes).toContain("duplicate-theme-name");
    expect(codes).toContain("theme-without-statement"); // g2
    expect(codes).toContain("archived-theme-tagged");
    // Archived-but-tagged still counts everywhere.
    expect(themeTrackFor(analysis, "old")?.tagCount).toBe(1);
    expect(analysis.notes.find((n) => n.code === "duplicate-theme-name")
      ?.severity).toBe("warn");
  });

  it("empty inputs stay descriptive, and inputs are not mutated", () => {
    const empty = analyzeThemes([], [], []);
    expect(empty.observations).toEqual(["No themes are declared yet."]);
    expect(empty.coverage).toBe(0);
    const noSections = analyzeThemes(fixtureThemes(), [], []);
    expect(noSections.observations).toEqual(["The document has no sections yet."]);
    const untagged = analyzeThemes(fixtureThemes(), [], sections9());
    expect(untagged.observations[0]).toContain("none is tagged yet");

    const tags = fixtureTags();
    const snapshot = JSON.stringify(tags);
    analyzeThemes(fixtureThemes(), tags, sections9());
    expect(JSON.stringify(tags)).toBe(snapshot);
  });
});

describe("cue-word scan and coverage", () => {
  const texts = () => [
    { sectionId: "s1", text: "Grief sat down.\nHer grief returned." },
    { sectionId: "s2", text: "No surface words here." },
    { sectionId: "s3", text: "She was letting   go, slowly." },
    { sectionId: "s4", text: "Grieving and goings-on filled the road." },
    { sectionId: "s5", text: "grief again, grief's coat on the chair." },
    { sectionId: "s6", text: "" },
    { sectionId: "s7", text: "Rain." },
    { sectionId: "s8", text: "The door closed." },
    { sectionId: "s9", text: "Morning." },
  ];

  it("whole-word, case-insensitive, possessive, longest cue wins", () => {
    const scan = scanThemeCues(fixtureThemes(), texts());
    const grief = scan.byTheme.find((t) => t.themeId === "grief");
    // s1 x2, s3 "letting go" x1 (beats bare "go"), s5 x2. No hits in
    // "grieving"/"goings-on" (s4).
    expect(grief?.hitCount).toBe(5);
    expect(grief?.sectionIds).toEqual(["s1", "s3", "s5"]);
    expect(grief?.countsBySection).toEqual([2, 0, 1, 0, 2, 0, 0, 0, 0]);
    expect(scan.byTheme.find((t) => t.themeId === "duty")?.hitCount).toBe(0);
    const s1Hits = themeCueHitsInSection(scan, "s1", "grief");
    expect(s1Hits.map((h) => [h.matchedText, h.line, h.cueWord]))
      .toEqual([["Grief", 0, "grief"], ["grief", 1, "grief"]]);
    const s3Hits = themeCueHitsInSection(scan, "s3");
    expect(s3Hits).toHaveLength(1);
    expect(s3Hits[0].cueWord).toBe("letting go");
    expect(s3Hits[0].matchedText).toBe("letting   go");
    const s5Hits = themeCueHitsInSection(scan, "s5", "grief");
    expect(s5Hits.map((h) => h.matchedText)).toEqual(["grief", "grief"]);
    expect(themeCueHitsInSection(scan, "s4")).toEqual([]);
    expect(scan.hits).toHaveLength(5);
  });

  it("one word may cue two themes; both are counted", () => {
    const themes = [
      theme({ id: "a", name: "A", cueWords: ["door"] }),
      theme({ id: "b", name: "B", cueWords: ["door", "closed door"] }),
    ];
    const scan = scanThemeCues(themes,
      [{ sectionId: "s1", text: "the closed door" }]);
    expect(scan.byTheme.map((t) => t.hitCount)).toEqual([1, 1]);
    expect(scan.hits.map((h) => [h.themeId, h.cueWord]))
      .toEqual([["b", "closed door"], ["a", "door"]]);
  });

  it("cross-tabs tags against cues without equating them", () => {
    const scan = scanThemeCues(fixtureThemes(), texts());
    const coverage = themeCueCoverage(
      fixtureThemes(), fixtureTags(), sections9(), scan);
    const grief = coverage.entries.find((e) => e.themeId === "grief");
    expect(grief).toEqual({
      themeId: "grief", hasCueWords: true, cueHitCount: 5,
      taggedWithCueSectionIds: ["s1", "s5"],
      taggedWithoutCueSectionIds: ["s2", "s8", "s9"],
      cueWithoutTagSectionIds: ["s3"],
      neitherCount: 3,
    });
    const duty = coverage.entries.find((e) => e.themeId === "duty");
    expect(duty?.hasCueWords).toBe(false);
    expect(duty?.taggedWithoutCueSectionIds).toEqual(["s2", "s5", "s8"]);
    expect(coverage.notes.map((n) => n.code))
      .toEqual(["cue-without-tag", "tag-without-cue"]);
    expect(coverage.notes[0].message).toContain("not theme presence");
  });
});

describe("group profiles, report, comparison", () => {
  it("groups by chapter and kind in first-appearance order", () => {
    const byChapter = themeGroupProfiles(
      fixtureThemes(), fixtureTags(), sections9(), "chapter");
    expect(byChapter.map((g) => g.groupId)).toEqual(["ch1", "ch2", "ch3"]);
    expect(byChapter[0]).toEqual({
      groupId: "ch1", sectionCount: 3, taggedSectionCount: 2,
      themeCounts: { grief: 2, duty: 1 }, dominantThemeIds: ["grief"],
    });
    expect(byChapter[1].themeCounts).toEqual({ grief: 1, duty: 1 });
    expect(byChapter[1].dominantThemeIds).toEqual(["grief", "duty"]);
    expect(byChapter[2].themeCounts).toEqual({ grief: 2, duty: 1 });

    const byKind = themeGroupProfiles(
      fixtureThemes(), fixtureTags(), sections9(), "kind");
    expect(byKind.map((g) => [g.groupId, g.sectionCount]))
      .toEqual([["scene", 8], ["verse", 1]]);
    expect(byKind[1].dominantThemeIds).toEqual(["grief"]);
  });

  it("builds the combined report, with and without texts", () => {
    const report = buildThemeDepthReport({
      themes: fixtureThemes(), tags: fixtureTags(),
      sections: sections9(),
      texts: [{ sectionId: "s1", text: "grief" }],
    });
    expect(report.headline).toEqual({
      themeCount: 3, activeThemeCount: 3, sectionCount: 9,
      tagCount: 8, taggedSectionCount: 5, coverage: 0.5556,
      topThemeId: "grief", topShare: 0.625,
      effectiveThemeCount: 1.94, // exp(H) for the 5/8 + 3/8 tag split
      cueHitCount: 1,
    });
    expect(report.cueCoverage?.entries).toHaveLength(3);
    expect(report.byChapter).toHaveLength(3);
    expect(report.notes.length).toBeGreaterThan(0);

    const noTexts = buildThemeDepthReport({
      themes: fixtureThemes(), tags: fixtureTags(), sections: sections9(),
    });
    expect(noTexts.cueScan).toBeNull();
    expect(noTexts.cueCoverage).toBeNull();
    expect(noTexts.headline.cueHitCount).toBeNull();
  });

  it("compares snapshots: deltas, added/removed themes, shape change", () => {
    const before = analyzeThemes(fixtureThemes(), fixtureTags(), sections9());
    const afterThemes = [
      ...fixtureThemes().slice(0, 2),
      theme({ id: "mercy", name: "Mercy", statement: "Mercy is unearned." }),
    ];
    const afterTags = [
      ...fixtureTags(),
      tag("hope", "s3"), // hope is gone from afterThemes: orphan
      tag("grief", "s3"), tag("grief", "s4"),
      tag("grief", "s6"), tag("grief", "s7"),
      tag("mercy", "s9"),
    ];
    const after = analyzeThemes(afterThemes, afterTags, sections9());
    const comparison = compareThemeAnalyses(before, after);
    expect(comparison.addedThemeIds).toEqual(["mercy"]);
    expect(comparison.removedThemeIds).toEqual(["hope"]);
    expect(comparison.deltas.map((d) => d.themeId)).toEqual(["grief", "duty"]);
    expect(comparison.deltas[0]).toMatchObject({
      tagCountBefore: 5, tagCountAfter: 9, tagCountDelta: 4,
      shapeBefore: "intermittent", shapeAfter: "sustained",
      shapeChanged: true,
    });
    expect(comparison.deltas[1].tagCountDelta).toBe(0);
    expect(comparison.coverageAfter).toBe(1);
    expect(comparison.tagCountBefore).toBe(8);
    expect(comparison.tagCountAfter).toBe(13);
  });
});
