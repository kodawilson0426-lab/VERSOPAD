// Wave19 lane3 — setting depth (descriptive). Pure model only:
// writer-declared places (kind/scale/access, layout, sensory
// signature, nesting), writer-tagged visits (role/mode/time/season/
// weather/condition/agency/senses), presence and condition shapes,
// the primary-setting journey, co-occurrence, and spatial hierarchy.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTING_DORMANT_TRAILING_SECTIONS,
  DEFAULT_SETTING_RETURN_ABSENT_SECTIONS, MAX_SETTING_ALIASES,
  MAX_SETTING_LINKS, MAX_SETTINGS, SETTING_ACCESSES,
  SETTING_ACCESS_DEFS, SETTING_AGENCY_DEFS, SETTING_CONDITIONS,
  SETTING_CONDITION_DEFS, SETTING_CONDITION_SHAPES, SETTING_DECLARED_FIELDS,
  SETTING_KINDS, SETTING_KIND_DEFS, SETTING_MODES, SETTING_MODE_DEFS,
  SETTING_PRESENCE_SHAPES, SETTING_PROMINENCE_DEFS, SETTING_ROLES,
  SETTING_ROLE_DEFS, SETTING_SCALES, SETTING_SCALE_DEFS, SETTING_SEASONS,
  SETTING_SEASON_DEFS, SETTING_SEGMENTS, SETTING_SENSES,
  SETTING_SENSE_DEFS, SETTING_STATUSES, SETTING_STATUS_DEFS,
  SETTING_TIMES, SETTING_TIME_DEFS, SETTING_WEATHERS,
  SETTING_WEATHER_DEFS, analyzeStorySettings, buildSettingDepthReport,
  clampSettingAgency, clampSettingProminence,
  classifySettingConditionShape, classifySettingPresenceShape,
  compareSettingAnalyses, pruneSettingVisits, removeSettingVisit,
  removeStorySetting, sanitizeSettingSection, sanitizeSettingSections,
  sanitizeSettingSenses, sanitizeSettingVisit, sanitizeSettingVisits,
  sanitizeStorySetting, sanitizeStorySettings, searchStorySettings,
  settingAccessById, settingConditionById, settingConditionShapeById,
  settingConditionWearRank, settingConcentration, settingDaypartOf,
  settingDeclaredFields, settingGroupProfiles, settingKindById,
  settingModeById, settingNameKey, settingPresenceShapeById,
  settingRoleById, settingScaleById, settingSeasonById,
  settingSectionsFromSections, settingSegmentOf, settingSenseById,
  settingStatusById, settingTimeById, settingTrackFor, settingVisitFor,
  settingVisitKey, settingVisitsForSection, settingVisitsForSetting,
  settingWearDirectionChanges, settingWeatherById, storySettingById,
  upsertSettingVisit, upsertStorySetting,
  type SettingSectionRef, type SettingVisit, type StorySetting,
} from "../src/story/settingDepth";

const setting = (
  partial: Partial<StorySetting> & { id: string; name: string },
): StorySetting => sanitizeStorySetting(partial) as StorySetting;

const sections9 = (): SettingSectionRef[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Section ${i + 1}`,
    chapterId: `ch${Math.floor(i / 3) + 1}`,
    kind: i === 8 ? "verse" : "scene",
    wordCount: 100,
  }));

const visit = (
  settingId: string, sectionId: string,
  partial: Partial<SettingVisit> = {},
): SettingVisit =>
  sanitizeSettingVisit({ settingId, sectionId, ...partial }) as SettingVisit;

// House: s1 s2 s5 s8 s9 (primary except s8). Kitchen (inside house):
// s1 s5 s8, left ruined. Harbour: s3 s4 s6 s7. Lighthouse: invoked
// only, s2 remembered + s7 described, sight-only. Inn: untagged.
const fixtureSettings = (): StorySetting[] => [
  setting({
    id: "house", name: "The harbour house",
    kind: "interior", scale: "building", access: "private",
    status: "active", region: "The old harbour", era: "After the war",
    layout: "Kitchen below, two rooms above, one stair",
    sensorySignature: "Tar, salt, a ticking clock",
    atmosphere: "Held breath",
    history: "Built by Mara's grandfather",
    meaning: "What the family keeps",
    constraints: "One door; the stair can be heard from every room",
    aliases: ["the house"], linkedEntityIds: ["house-entity"],
    linkedThemeIds: ["grief"],
  }),
  setting({
    id: "kitchen", name: "The kitchen",
    kind: "interior", scale: "room", access: "private",
    status: "active", parentSettingId: "house",
    layout: "Range on the north wall, table under the window",
    sensorySignature: "Woodsmoke and iron",
  }),
  setting({
    id: "harbour", name: "The harbour",
    kind: "exterior", scale: "grounds", access: "public",
    status: "active",
    atmosphere: "Work and weather",
    history: "Older than the town",
  }),
  setting({
    id: "lighthouse", name: "The lighthouse",
    kind: "exterior", scale: "building", access: "restricted",
    status: "dormant",
  }),
  setting({
    id: "inn", name: "The inn",
    kind: "interior", scale: "building", access: "public",
    status: "planned",
  }),
];

const fixtureVisits = (): SettingVisit[] => [
  visit("house", "s1", { role: "home", mode: "present", timeOfDay: "morning", season: "spring", weather: "clear", condition: "lived-in", prominence: 3, agency: 1, senses: ["sight", "sound", "smell", "touch"] }),
  visit("house", "s2", { role: "home", mode: "present", timeOfDay: "evening", season: "spring", weather: "rain", condition: "lived-in", prominence: 2, agency: 2, senses: ["sight", "sound", "smell"] }),
  visit("house", "s5", { role: "refuge", mode: "present", timeOfDay: "night", season: "summer", weather: "storm", condition: "damaged", prominence: 3, agency: 3, senses: ["sight", "sound", "body"] }),
  visit("house", "s8", { role: "home", mode: "present", timeOfDay: "dawn", season: "autumn", weather: "overcast", condition: "neglected", prominence: 2, agency: 1, senses: ["sight", "smell", "touch"] }),
  visit("house", "s9", { role: "home", mode: "present", timeOfDay: "morning", season: "autumn", weather: "clear", condition: "restored", prominence: 3, agency: 0, senses: ["sight", "sound", "smell", "taste", "touch", "body"] }),
  visit("kitchen", "s1", { role: "home", mode: "present", timeOfDay: "morning", season: "spring", weather: "clear", condition: "lived-in", prominence: 2, agency: 1, senses: ["sight", "smell", "taste", "touch"] }),
  visit("kitchen", "s5", { role: "refuge", mode: "present", timeOfDay: "night", season: "summer", weather: "storm", condition: "damaged", prominence: 2, agency: 2, senses: ["sight", "smell", "body"] }),
  visit("kitchen", "s8", { role: "confinement", mode: "present", timeOfDay: "dawn", season: "autumn", weather: "overcast", condition: "ruined", prominence: 3, agency: 2, senses: ["sight", "touch"] }),
  visit("harbour", "s3", { role: "transit", mode: "present", timeOfDay: "midday", season: "spring", weather: "wind", condition: "lived-in", prominence: 3, agency: 2, senses: ["sight", "sound", "smell", "body"] }),
  visit("harbour", "s4", { role: "workplace", mode: "present", timeOfDay: "afternoon", season: "summer", weather: "clear", condition: "lived-in", prominence: 3, agency: 1, senses: ["sight", "sound"] }),
  visit("harbour", "s6", { role: "battleground", mode: "present", timeOfDay: "night", season: "summer", weather: "storm", condition: "damaged", prominence: 3, agency: 3, senses: ["sight", "sound", "body"] }),
  visit("harbour", "s7", { role: "transit", mode: "present", timeOfDay: "dawn", season: "autumn", weather: "fog", condition: "neglected", prominence: 2, agency: 2, senses: ["sight", "sound", "smell"] }),
  visit("lighthouse", "s2", { role: "discovery", mode: "remembered", timeOfDay: "night", season: "winter", weather: "fog", condition: "pristine", prominence: 1, agency: 0, senses: ["sight"] }),
  visit("lighthouse", "s7", { role: "discovery", mode: "described", timeOfDay: "dusk", season: "winter", weather: "clear", condition: "pristine", prominence: 1, senses: ["sight"] }),
];

const analyzeFixture = () =>
  analyzeStorySettings(fixtureSettings(), fixtureVisits(), sections9());

describe("vocabulary catalogs", () => {
  it("defs cover every catalog exactly, with names and descriptions", () => {
    expect(SETTING_KIND_DEFS.map((d) => d.id)).toEqual([...SETTING_KINDS]);
    expect(SETTING_SCALE_DEFS.map((d) => d.id)).toEqual([...SETTING_SCALES]);
    expect(SETTING_ACCESS_DEFS.map((d) => d.id))
      .toEqual([...SETTING_ACCESSES]);
    expect(SETTING_STATUS_DEFS.map((d) => d.id))
      .toEqual([...SETTING_STATUSES]);
    expect(SETTING_ROLE_DEFS.map((d) => d.id)).toEqual([...SETTING_ROLES]);
    expect(SETTING_MODE_DEFS.map((d) => d.id)).toEqual([...SETTING_MODES]);
    expect(SETTING_TIME_DEFS.map((d) => d.id)).toEqual([...SETTING_TIMES]);
    expect(SETTING_SEASON_DEFS.map((d) => d.id))
      .toEqual([...SETTING_SEASONS]);
    expect(SETTING_WEATHER_DEFS.map((d) => d.id))
      .toEqual([...SETTING_WEATHERS]);
    expect(SETTING_CONDITION_DEFS.map((d) => d.id))
      .toEqual([...SETTING_CONDITIONS]);
    expect(SETTING_SENSE_DEFS.map((d) => d.id)).toEqual([...SETTING_SENSES]);
    expect(SETTING_PROMINENCE_DEFS.map((d) => d.value)).toEqual([1, 2, 3]);
    expect(SETTING_AGENCY_DEFS.map((d) => d.value)).toEqual([0, 1, 2, 3]);
    expect(SETTING_PRESENCE_SHAPES.map((d) => d.id)).toEqual([
      "absent", "single", "bookended", "sustained", "early", "late",
      "clustered", "intermittent",
    ]);
    expect(SETTING_CONDITION_SHAPES.map((d) => d.id)).toEqual([
      "untracked", "single-point", "steady", "wearing", "recovering",
      "worn-and-mended", "mended-and-worn", "oscillating", "returning",
    ]);
    for (const def of [
      ...SETTING_KIND_DEFS, ...SETTING_SCALE_DEFS, ...SETTING_ACCESS_DEFS,
      ...SETTING_STATUS_DEFS, ...SETTING_ROLE_DEFS, ...SETTING_MODE_DEFS,
      ...SETTING_TIME_DEFS, ...SETTING_SEASON_DEFS, ...SETTING_WEATHER_DEFS,
      ...SETTING_CONDITION_DEFS, ...SETTING_SENSE_DEFS,
      ...SETTING_PRESENCE_SHAPES, ...SETTING_CONDITION_SHAPES,
    ]) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
    expect(settingKindById("threshold")?.name).toBe("Threshold");
    expect(settingKindById("nope")).toBeNull();
    expect(settingScaleById("nook")?.name).toBe("Nook");
    expect(settingAccessById("hidden")?.name).toBe("Hidden");
    expect(settingStatusById("dormant")?.name).toBe("Dormant");
    expect(settingRoleById("confinement")?.name).toBe("Confinement");
    expect(settingModeById("viewed-from-afar")?.name)
      .toBe("Viewed from afar");
    expect(settingTimeById("dusk")?.name).toBe("Dusk");
    expect(settingSeasonById("wet-season")?.name).toBe("Wet season");
    expect(settingWeatherById("fog")?.name).toBe("Fog");
    expect(settingConditionById("lived-in")?.name).toBe("Lived-in");
    expect(settingSenseById("body")?.name).toBe("Body");
    expect(settingPresenceShapeById("bookended")?.name).toBe("Bookended");
    expect(settingConditionShapeById("wearing")?.name).toBe("Wearing");
    expect(SETTING_SEGMENTS).toEqual(["opening", "middle", "closing"]);
    expect(SETTING_DECLARED_FIELDS).toEqual([
      "layout", "sensorySignature", "atmosphere", "history", "meaning",
      "constraints",
    ]);
    expect(DEFAULT_SETTING_RETURN_ABSENT_SECTIONS).toBe(2);
    expect(DEFAULT_SETTING_DORMANT_TRAILING_SECTIONS).toBe(3);
    expect(MAX_SETTINGS).toBe(300);
  });

  it("wear ranks order pristine to ruined; the rest sit outside", () => {
    expect(settingConditionWearRank("pristine")).toBe(0);
    expect(settingConditionWearRank("lived-in")).toBe(1);
    expect(settingConditionWearRank("ruined")).toBe(4);
    expect(settingConditionWearRank("abandoned")).toBeNull();
    expect(settingConditionWearRank("restored")).toBeNull();
    expect(settingConditionWearRank("transformed")).toBeNull();
    expect(settingConditionWearRank("unspecified")).toBeNull();
  });

  it("dayparts group dawn/dusk as twilight and evening as night", () => {
    expect(settingDaypartOf("morning")).toBe("day");
    expect(settingDaypartOf("midday")).toBe("day");
    expect(settingDaypartOf("afternoon")).toBe("day");
    expect(settingDaypartOf("dawn")).toBe("twilight");
    expect(settingDaypartOf("dusk")).toBe("twilight");
    expect(settingDaypartOf("evening")).toBe("night");
    expect(settingDaypartOf("night")).toBe("night");
    expect(settingDaypartOf("unspecified")).toBe("unspecified");
  });

  it("clamps prominence and agency; rejects non-numbers", () => {
    expect(clampSettingProminence(0)).toBe(1);
    expect(clampSettingProminence(9)).toBe(3);
    expect(clampSettingProminence(2.5)).toBe(3);
    expect(clampSettingProminence(Number.NaN)).toBeNull();
    expect(clampSettingProminence("2")).toBeNull();
    expect(clampSettingAgency(-2)).toBe(0);
    expect(clampSettingAgency(9)).toBe(3);
    expect(clampSettingAgency(1.4)).toBe(1);
    expect(clampSettingAgency(undefined)).toBeNull();
    expect(clampSettingAgency("3")).toBeNull();
  });

  it("senses sanitize to catalog members in catalog order", () => {
    expect(sanitizeSettingSenses(["smell", "sight", "smell", "vibes", 3]))
      .toEqual(["sight", "smell"]);
    expect(sanitizeSettingSenses("sight")).toEqual([]);
    expect(sanitizeSettingSenses(undefined)).toEqual([]);
    expect(sanitizeSettingSenses([...SETTING_SENSES].reverse()))
      .toEqual([...SETTING_SENSES]);
  });
});

describe("setting definitions", () => {
  it("sanitizes, defaults unknown vocabularies, and keeps partials", () => {
    const raw = sanitizeStorySetting({
      id: "  a  ", name: "  The   Attic ",
      kind: "spaceship", scale: "huge", access: "secret", status: "gone",
      parentSettingId: "a", layout: "  low   beams ",
      aliases: ["The Loft", "the loft", "", 7],
      linkedEntityIds: ["e1", "e1", " e2 "],
      createdAt: 12.9, updatedAt: -5,
    });
    expect(raw).toMatchObject({
      id: "a", name: "The Attic", kind: "unspecified",
      scale: "unspecified", access: "unspecified", status: "active",
      parentSettingId: "", layout: "low beams",
      aliases: ["The Loft"], linkedEntityIds: ["e1", "e2"],
      createdAt: 12, updatedAt: 0,
    });
    expect(sanitizeStorySetting({ name: "No id" })).toBeNull();
    expect(sanitizeStorySetting({ id: "x" })).toBeNull();
    expect(sanitizeStorySetting(null)).toBeNull();
    expect(sanitizeStorySetting("house")).toBeNull();
    expect(sanitizeStorySetting([])).toBeNull();
  });

  it("caps aliases and links", () => {
    const many = sanitizeStorySetting({
      id: "a", name: "A",
      aliases: Array.from({ length: 40 }, (_, i) => `alias ${i}`),
      linkedThemeIds: Array.from({ length: 80 }, (_, i) => `t${i}`),
    });
    expect(many?.aliases).toHaveLength(MAX_SETTING_ALIASES);
    expect(many?.linkedThemeIds).toHaveLength(MAX_SETTING_LINKS);
  });

  it("list sanitize keeps the later duplicate and caps the list", () => {
    const list = sanitizeStorySettings([
      { id: "a", name: "First" },
      { id: "b", name: "Bee" },
      { id: "a", name: "Second" },
      { id: "", name: "Dropped" },
      "junk",
    ]);
    expect(list.map((s) => [s.id, s.name]))
      .toEqual([["a", "Second"], ["b", "Bee"]]);
    expect(sanitizeStorySettings("nope")).toEqual([]);
    const capped = sanitizeStorySettings(
      Array.from({ length: MAX_SETTINGS + 5 }, (_, i) => ({
        id: `s${i}`, name: `Place ${i}`,
      })));
    expect(capped).toHaveLength(MAX_SETTINGS);
  });

  it("upsert replaces by id, rejects invalid, and respects the cap", () => {
    const base = fixtureSettings();
    const replaced = upsertStorySetting(base, { id: "inn", name: "The New Inn" });
    expect(replaced.ok).toBe(true);
    expect(replaced.settings).toHaveLength(base.length);
    expect(storySettingById(replaced.settings, "inn")?.name)
      .toBe("The New Inn");
    expect(replaced.settings[replaced.settings.length - 1].id).toBe("inn");
    const invalid = upsertStorySetting(base, { id: "x" });
    expect(invalid.ok).toBe(false);
    expect(invalid.settings).toEqual(base);
    const full = sanitizeStorySettings(
      Array.from({ length: MAX_SETTINGS }, (_, i) => ({
        id: `s${i}`, name: `Place ${i}`,
      })));
    expect(upsertStorySetting(full, { id: "new", name: "New" }).ok)
      .toBe(false);
    expect(upsertStorySetting(full, { id: "s0", name: "Renamed" }).ok)
      .toBe(true);
    expect(base.map((s) => s.id))
      .toEqual(["house", "kitchen", "harbour", "lighthouse", "inn"]);
  });

  it("remove and lookup leave other settings untouched", () => {
    const base = fixtureSettings();
    expect(removeStorySetting(base, "kitchen").map((s) => s.id))
      .toEqual(["house", "harbour", "lighthouse", "inn"]);
    expect(removeStorySetting(base, "nope")).toHaveLength(5);
    expect(storySettingById(base, "harbour")?.name).toBe("The harbour");
    expect(storySettingById(base, "nope")).toBeNull();
  });

  it("declared-fields checklist reports present, missing, completeness", () => {
    const [house, kitchen, harbour, lighthouse] = fixtureSettings();
    expect(settingDeclaredFields(house)).toEqual({
      present: [...SETTING_DECLARED_FIELDS], missing: [], completeness: 1,
    });
    expect(settingDeclaredFields(kitchen)).toEqual({
      present: ["layout", "sensorySignature"],
      missing: ["atmosphere", "history", "meaning", "constraints"],
      completeness: 0.3333,
    });
    expect(settingDeclaredFields(harbour).completeness).toBe(0.3333);
    expect(settingDeclaredFields(lighthouse)).toEqual({
      present: [], missing: [...SETTING_DECLARED_FIELDS], completeness: 0,
    });
  });

  it("search covers name, aliases, region, and declared fields", () => {
    const base = fixtureSettings();
    expect(searchStorySettings(base, "").map((s) => s.id))
      .toEqual(base.map((s) => s.id));
    expect(searchStorySettings(base, "  THE   HOUSE ").map((s) => s.id))
      .toEqual(["house"]);
    expect(searchStorySettings(base, "woodsmoke").map((s) => s.id))
      .toEqual(["kitchen"]);
    expect(searchStorySettings(base, "old harbour").map((s) => s.id))
      .toEqual(["house"]);
    expect(searchStorySettings(base, "older than").map((s) => s.id))
      .toEqual(["harbour"]);
    expect(searchStorySettings(base, "zzz")).toEqual([]);
    expect(settingNameKey("  The   House ")).toBe("the house");
  });
});

describe("sections and visits", () => {
  it("section sanitize keeps first duplicate and counts drops", () => {
    expect(sanitizeSettingSection({ id: " s1 ", title: " One ", wordCount: 10.8 }))
      .toEqual({ id: "s1", title: "One", chapterId: "", kind: "", wordCount: 10 });
    expect(sanitizeSettingSection({ title: "No id" })).toBeNull();
    expect(sanitizeSettingSection(null)).toBeNull();
    const result = sanitizeSettingSections([
      { id: "s1", title: "First" },
      { id: "s2" },
      { id: "s1", title: "Dupe" },
      { title: "Dropped" },
      { id: "s2" },
    ]);
    expect(result.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(result.sections[0].title).toBe("First");
    expect(result.duplicateIds).toEqual(["s1", "s2"]);
    expect(result.dropped).toBe(1);
    expect(sanitizeSettingSections("nope"))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
  });

  it("sectionsFromSections adapts story sections and word counts", () => {
    const adapted = settingSectionsFromSections(
      [
        { id: "a", title: "A", chapterId: "ch1", kind: "scene" },
        { id: "b", chapterId: null },
        { id: "a", title: "Dupe" },
      ],
      { a: 250 },
    );
    expect(adapted).toEqual([
      { id: "a", title: "A", chapterId: "ch1", kind: "scene", wordCount: 250 },
      { id: "b", title: "", chapterId: "", kind: "", wordCount: null },
    ]);
  });

  it("visit sanitize defaults vocabularies and keeps partial visits", () => {
    const raw = sanitizeSettingVisit({
      settingId: "house", sectionId: "s1", role: "dungeon",
      mode: "teleported", timeOfDay: "teatime", season: "monsoon-ish",
      weather: "frogs", condition: "haunted", senses: ["smell", "sight"],
      note: "  locks   changed ",
    });
    expect(raw).toMatchObject({
      settingId: "house", sectionId: "s1", role: "unspecified",
      mode: "unspecified", timeOfDay: "unspecified",
      season: "unspecified", weather: "unspecified",
      condition: "unspecified", prominence: 2, agency: null,
      senses: ["sight", "smell"], note: "locks changed",
    });
    expect(sanitizeSettingVisit({ settingId: "house" })).toBeNull();
    expect(sanitizeSettingVisit({ sectionId: "s1" })).toBeNull();
    expect(sanitizeSettingVisit(null)).toBeNull();
  });

  it("visit list keeps the later record per setting+section", () => {
    const list = sanitizeSettingVisits([
      { settingId: "house", sectionId: "s1", role: "home" },
      { settingId: "house", sectionId: "s2", role: "home" },
      { settingId: "house", sectionId: "s1", role: "refuge" },
      { settingId: "", sectionId: "s1" },
    ]);
    expect(list).toHaveLength(2);
    expect(settingVisitFor(list, "house", "s1")?.role).toBe("refuge");
    expect(settingVisitKey(list[0])).toBe("house|s1");
    expect(sanitizeSettingVisits("nope")).toEqual([]);
  });

  it("upsert, remove, and per-setting/section lookups work", () => {
    const base = fixtureVisits();
    const replaced = upsertSettingVisit(base, {
      settingId: "house", sectionId: "s1", role: "ritual",
    });
    expect(replaced.ok).toBe(true);
    expect(replaced.visits).toHaveLength(base.length);
    expect(settingVisitFor(replaced.visits, "house", "s1")?.role)
      .toBe("ritual");
    expect(upsertSettingVisit(base, { settingId: "house" }).ok).toBe(false);
    expect(removeSettingVisit(base, "house", "s1")).toHaveLength(
      base.length - 1);
    expect(settingVisitsForSetting(base, "kitchen")
      .map((v) => v.sectionId)).toEqual(["s1", "s5", "s8"]);
    expect(settingVisitsForSection(base, "s7").map((v) => v.settingId))
      .toEqual(["harbour", "lighthouse"]);
    expect(settingVisitFor(base, "inn", "s1")).toBeNull();
  });

  it("prune reports orphan settings and sections separately", () => {
    const visits = [
      ...fixtureVisits(),
      visit("ghost", "s1"),
      visit("house", "s99"),
      visit("ghost", "s99"),
    ];
    const pruned = pruneSettingVisits(
      visits,
      fixtureSettings().map((s) => s.id),
      sections9().map((s) => s.id),
    );
    expect(pruned.visits).toHaveLength(14);
    expect(pruned.pruned).toBe(3);
    expect(pruned.orphanSettingCount).toBe(2);
    expect(pruned.orphanSectionCount).toBe(1);
  });
});

describe("presence and condition shapes", () => {
  it("classifies presence shapes at their thresholds", () => {
    expect(classifySettingPresenceShape([], 9)).toBe("absent");
    expect(classifySettingPresenceShape([0], 0)).toBe("absent");
    expect(classifySettingPresenceShape([4], 9)).toBe("single");
    expect(classifySettingPresenceShape([1, 6], 9)).toBe("bookended");
    expect(classifySettingPresenceShape([0, 1, 2, 3, 4, 5, 6], 9))
      .toBe("sustained");
    expect(classifySettingPresenceShape([0, 1, 2], 9)).toBe("early");
    expect(classifySettingPresenceShape([6, 7, 8], 9)).toBe("late");
    expect(classifySettingPresenceShape([3, 4, 5], 12)).toBe("clustered");
    expect(classifySettingPresenceShape([0, 4, 8], 9))
      .toBe("intermittent");
    // Out-of-range and duplicate indexes are ignored.
    expect(classifySettingPresenceShape([4, 4, 99, -1], 9)).toBe("single");
    expect(settingSegmentOf(0, 9)).toBe(0);
    expect(settingSegmentOf(4, 9)).toBe(1);
    expect(settingSegmentOf(8, 9)).toBe(2);
    expect(settingSegmentOf(0, 0)).toBe(0);
  });

  it("classifies wear trajectories", () => {
    expect(classifySettingConditionShape([])).toBe("untracked");
    expect(classifySettingConditionShape([2])).toBe("single-point");
    expect(classifySettingConditionShape([1, 1, 1])).toBe("steady");
    expect(classifySettingConditionShape([1, 3, 4])).toBe("wearing");
    expect(classifySettingConditionShape([4, 2, 1])).toBe("recovering");
    expect(classifySettingConditionShape([1, 3, 2]))
      .toBe("worn-and-mended");
    expect(classifySettingConditionShape([3, 1, 2]))
      .toBe("mended-and-worn");
    expect(classifySettingConditionShape([1, 3, 1, 3, 1]))
      .toBe("oscillating");
    expect(classifySettingConditionShape([2, 4, 2])).toBe("returning");
    expect(settingWearDirectionChanges([1, 1, 3, 3, 2, 4])).toBe(2);
    expect(settingWearDirectionChanges([])).toBe(0);
    expect(settingWearDirectionChanges([2, 2, 2])).toBe(0);
  });
});

describe("per-setting tracks", () => {
  it("house track: presence, returns, runs, segments, word share", () => {
    const house = settingTrackFor(analyzeFixture(), "house");
    expect(house).not.toBeNull();
    expect(house).toMatchObject({
      visitCount: 5,
      taggedSectionIds: ["s1", "s2", "s5", "s8", "s9"],
      taggedIndexes: [0, 1, 4, 7, 8],
      spread: 0.5556,
      wordShare: 0.5556,
      presenceShape: "intermittent",
      firstSectionId: "s1",
      lastSectionId: "s9",
      firstPosition: 0,
      lastPosition: 1,
      leadingAbsence: 0,
      trailingAbsence: 0,
      longestGap: 2,
      longestRun: 2,
      declaredCompleteness: 1,
    });
    expect(house?.returns).toEqual([
      { sectionId: "s5", sectionIndex: 4, absentSections: 2 },
      { sectionId: "s8", sectionIndex: 7, absentSections: 2 },
    ]);
    expect(house?.runs).toEqual([
      { startSectionId: "s1", endSectionId: "s2", startIndex: 0, endIndex: 1, length: 2 },
      { startSectionId: "s5", endSectionId: "s5", startIndex: 4, endIndex: 4, length: 1 },
      { startSectionId: "s8", endSectionId: "s9", startIndex: 7, endIndex: 8, length: 2 },
    ]);
    expect(house?.segments).toEqual([
      { segment: "opening", sectionCount: 3, taggedCount: 2, density: 0.6667, meanAgency: 1.5, maxAgency: 2 },
      { segment: "middle", sectionCount: 3, taggedCount: 1, density: 0.3333, meanAgency: 3, maxAgency: 3 },
      { segment: "closing", sectionCount: 3, taggedCount: 2, density: 0.6667, meanAgency: 0.5, maxAgency: 1 },
    ]);
  });

  it("house track: mixes, dayparts, senses, agency, condition", () => {
    const house = settingTrackFor(analyzeFixture(), "house");
    expect(house?.roleMix).toEqual([
      { id: "home", count: 4, share: 0.8 },
      { id: "refuge", count: 1, share: 0.2 },
    ]);
    expect(house?.modeMix).toEqual([
      { id: "present", count: 5, share: 1 },
    ]);
    expect(house?.presentCount).toBe(5);
    expect(house?.invokedCount).toBe(0);
    expect(house).toMatchObject({
      roleVariety: 2, weatherVariety: 4, seasonVariety: 3, timeVariety: 4,
      dayCount: 2, twilightCount: 1, nightCount: 2, nightShare: 0.4,
      foregroundCount: 3,
      agencyTaggedCount: 5, meanAgency: 1.4, maxAgency: 3,
      pressuringCount: 2, actingCount: 1,
    });
    expect(house?.prominenceMix).toEqual([
      { value: 2, count: 2, share: 0.4 },
      { value: 3, count: 3, share: 0.6 },
    ]);
    expect(house?.senseMix).toEqual([
      { id: "sight", count: 5, share: 1 },
      { id: "sound", count: 4, share: 0.8 },
      { id: "smell", count: 4, share: 0.8 },
      { id: "taste", count: 1, share: 0.2 },
      { id: "touch", count: 3, share: 0.6 },
      { id: "body", count: 2, share: 0.4 },
    ]);
    expect(house).toMatchObject({
      sensesCovered: [...SETTING_SENSES],
      missingSenses: [],
      sensoryBreadth: 1,
      meanSensesPerVisit: 3.8,
      sightOnlyCount: 0,
      noSenseCount: 0,
      conditionShape: "worn-and-mended",
      firstCondition: "lived-in",
      lastCondition: "restored",
      wearDelta: 1,
      peakWearCondition: "damaged",
      peakWearSectionIds: ["s5"],
      wearDirectionChanges: 1,
      restoredCount: 1,
      transformedCount: 0,
      ending: "restored",
    });
    expect(house?.conditionChanges).toEqual([
      { fromSectionId: "s2", toSectionId: "s5", fromCondition: "lived-in", toCondition: "damaged" },
      { fromSectionId: "s5", toSectionId: "s8", fromCondition: "damaged", toCondition: "neglected" },
      { fromSectionId: "s8", toSectionId: "s9", fromCondition: "neglected", toCondition: "restored" },
    ]);
    expect(house?.conditionPoints.map((p) => p.wearRank))
      .toEqual([1, 1, 3, 2, null]);
  });

  it("kitchen wears to ruined; harbour pressures; lighthouse is invoked", () => {
    const analysis = analyzeFixture();
    const kitchen = settingTrackFor(analysis, "kitchen");
    expect(kitchen).toMatchObject({
      visitCount: 3, spread: 0.3333, presenceShape: "intermittent",
      conditionShape: "wearing", wearDelta: 3,
      firstCondition: "lived-in", lastCondition: "ruined",
      peakWearCondition: "ruined", peakWearSectionIds: ["s8"],
      ruinedCount: 1, ending: "ruined",
      sensoryBreadth: 0.8333, missingSenses: ["sound"],
      meanAgency: 1.67, pressuringCount: 2, actingCount: 0,
      presentCount: 3, invokedCount: 0,
    });
    const harbour = settingTrackFor(analysis, "harbour");
    expect(harbour).toMatchObject({
      visitCount: 4, spread: 0.4444, presenceShape: "intermittent",
      conditionShape: "worn-and-mended", ending: "open",
      dayCount: 2, twilightCount: 1, nightCount: 1, nightShare: 0.25,
      weatherVariety: 4, meanAgency: 2, pressuringCount: 3,
      actingCount: 1,
    });
    const lighthouse = settingTrackFor(analysis, "lighthouse");
    expect(lighthouse).toMatchObject({
      visitCount: 2, presenceShape: "bookended",
      presentCount: 0, invokedCount: 2,
      sightOnlyCount: 2, sensoryBreadth: 0.1667,
      missingSenses: ["sound", "smell", "taste", "touch", "body"],
      conditionShape: "steady", wearDelta: 0, ending: "open",
      agencyTaggedCount: 1, meanAgency: 0,
      leadingAbsence: 1, trailingAbsence: 2, longestGap: 4,
    });
    expect(lighthouse?.returns).toEqual([
      { sectionId: "s7", sectionIndex: 6, absentSections: 4 },
    ]);
    const inn = settingTrackFor(analysis, "inn");
    expect(inn).toMatchObject({
      visitCount: 0, presenceShape: "absent", spread: 0,
      wordShare: 0, firstSectionId: null, lastSectionId: null,
      firstPosition: null, leadingAbsence: 9, trailingAbsence: 9,
      longestGap: 0, longestRun: 0, nightShare: null,
      meanSensesPerVisit: null, meanAgency: null, maxAgency: null,
      conditionShape: "untracked", firstCondition: null,
      wearDelta: null, peakWearCondition: null, ending: "untagged",
    });
    expect(settingTrackFor(analysis, "nope")).toBeNull();
  });

  it("word share is null unless every section carries a count", () => {
    const sections = sections9();
    sections[3] = { ...sections[3], wordCount: null };
    const analysis = analyzeStorySettings(
      fixtureSettings(), fixtureVisits(), sections);
    expect(settingTrackFor(analysis, "house")?.wordShare).toBeNull();
    const zeroed = sections9().map((s) => ({ ...s, wordCount: 0 }));
    const zeroAnalysis = analyzeStorySettings(
      fixtureSettings(), fixtureVisits(), zeroed);
    expect(settingTrackFor(zeroAnalysis, "house")?.wordShare).toBeNull();
  });

  it("return threshold is configurable and sanitized", () => {
    const strict = analyzeStorySettings(
      fixtureSettings(), fixtureVisits(), sections9(),
      { returnAbsentSections: 3 });
    expect(settingTrackFor(strict, "house")?.returns).toEqual([]);
    expect(settingTrackFor(strict, "lighthouse")?.returns).toHaveLength(1);
    const bogus = analyzeStorySettings(
      fixtureSettings(), fixtureVisits(), sections9(),
      { returnAbsentSections: Number.NaN });
    expect(settingTrackFor(bogus, "house")?.returns).toHaveLength(2);
  });
});

describe("cross-setting analysis", () => {
  it("headline counts, coverage, and mixes", () => {
    const analysis = analyzeFixture();
    expect(analysis).toMatchObject({
      settingCount: 5, activeSettingCount: 3, sectionCount: 9,
      visitCount: 14, orphanVisitCount: 0,
      taggedSectionCount: 9, coverage: 1,
      untaggedSettingIds: ["inn"],
      singleVisitSettingIds: [],
      invokedOnlySettingIds: ["lighthouse"],
      dormantAtEndIds: [],
      ruinedAtEndIds: ["kitchen"],
      transformedSettingIds: [],
      sensesNeverUsed: [],
    });
    expect(analysis.kindMix).toEqual([
      { id: "interior", count: 3, share: 0.6 },
      { id: "exterior", count: 2, share: 0.4 },
    ]);
    expect(analysis.accessMix).toEqual([
      { id: "public", count: 2, share: 0.4 },
      { id: "private", count: 2, share: 0.4 },
      { id: "restricted", count: 1, share: 0.2 },
    ]);
    expect(analysis.statusMix).toEqual([
      { id: "planned", count: 1, share: 0.2 },
      { id: "active", count: 3, share: 0.6 },
      { id: "dormant", count: 1, share: 0.2 },
    ]);
    expect(analysis.roleMix[0]).toEqual(
      { id: "home", count: 5, share: 0.3571 });
    expect(analysis.modeMix).toEqual([
      { id: "present", count: 12, share: 0.8571 },
      { id: "remembered", count: 1, share: 0.0714 },
      { id: "described", count: 1, share: 0.0714 },
    ]);
    expect(analysis.senseMix[0]).toEqual(
      { id: "sight", count: 14, share: 1 });
  });

  it("section profiles pick the primary setting by prominence", () => {
    const analysis = analyzeFixture();
    expect(analysis.sectionProfiles.map((p) => p.primarySettingId))
      .toEqual([
        "house", "house", "harbour", "harbour", "house",
        "harbour", "harbour", "kitchen", "house",
      ]);
    const s1 = analysis.sectionProfiles[0];
    expect(s1).toMatchObject({
      sectionId: "s1", sectionIndex: 0, chapterId: "ch1",
      settingIds: ["house", "kitchen"], visitCount: 2,
      primaryTie: false, foregroundCount: 1,
      meanAgency: 1, maxAgency: 1,
      rolesPresent: ["home"], modesPresent: ["present"],
      sensesPresent: ["sight", "sound", "smell", "taste", "touch"],
    });
    const s7 = analysis.sectionProfiles[6];
    expect(s7.settingIds).toEqual(["harbour", "lighthouse"]);
    expect(s7.modesPresent).toEqual(["present", "described"]);
    expect(s7.meanAgency).toBe(2);
  });

  it("primary ties break by definition order and are reported", () => {
    const settings = [
      setting({ id: "a", name: "A" }),
      setting({ id: "b", name: "B" }),
    ];
    const analysis = analyzeStorySettings(settings, [
      visit("b", "s1", { prominence: 3 }),
      visit("a", "s1", { prominence: 3 }),
      visit("b", "s2", { prominence: 1 }),
    ], sections9().slice(0, 2));
    expect(analysis.sectionProfiles[0].primarySettingId).toBe("a");
    expect(analysis.sectionProfiles[0].primaryTie).toBe(true);
    expect(analysis.sequence.primaryTieSectionIds).toEqual(["s1"]);
    expect(analysis.sequence.intercutSectionIds).toEqual(["s1"]);
  });

  it("sequence: stays, transitions, home base, return to start", () => {
    const { sequence } = analyzeFixture();
    expect(sequence.steps.map((s) => s.settingId)).toEqual([
      "house", "house", "harbour", "harbour", "house",
      "harbour", "harbour", "kitchen", "house",
    ]);
    expect(sequence).toMatchObject({
      transitionCount: 5, stayCount: 3, adjacencyPairs: 8,
      stayRate: 0.375, distinctPrimaryCount: 3,
      firstPrimarySettingId: "house", lastPrimarySettingId: "house",
      returnsToStart: true,
      homeBaseSettingId: "house", homeBaseSectionCount: 4,
      homeBaseShare: 0.4444,
      untaggedSectionIds: [],
      intercutSectionIds: ["s1", "s2", "s5", "s7", "s8"],
      primaryTieSectionIds: [],
    });
    expect(sequence.longestStay).toEqual({
      settingId: "house", startSectionId: "s1", endSectionId: "s2",
      startIndex: 0, endIndex: 1, length: 2,
    });
    expect(sequence.transitions).toEqual([
      { fromSettingId: "house", toSettingId: "harbour", count: 2, firstSectionId: "s3" },
      { fromSettingId: "harbour", toSettingId: "house", count: 1, firstSectionId: "s5" },
      { fromSettingId: "harbour", toSettingId: "kitchen", count: 1, firstSectionId: "s8" },
      { fromSettingId: "kitchen", toSettingId: "house", count: 1, firstSectionId: "s9" },
    ]);
  });

  it("an untagged gap breaks the journey instead of inventing a move", () => {
    const settings = [
      setting({ id: "a", name: "A" }),
      setting({ id: "b", name: "B" }),
    ];
    const analysis = analyzeStorySettings(settings, [
      visit("a", "s1", { prominence: 3 }),
      visit("b", "s3", { prominence: 3 }),
      visit("b", "s4", { prominence: 3 }),
    ], sections9().slice(0, 4));
    expect(analysis.sequence).toMatchObject({
      transitionCount: 0, stayCount: 1, adjacencyPairs: 1,
      stayRate: 1, returnsToStart: false,
      homeBaseSettingId: "b", homeBaseSectionCount: 2,
      untaggedSectionIds: ["s2"],
    });
    expect(analysis.sequence.transitions).toEqual([]);
    expect(analysis.coverage).toBe(0.75);
    expect(analysis.notes.map((n) => n.code))
      .toContain("sections-without-setting");
  });

  it("co-occurrence reports shared sets and containment relations", () => {
    const { cooccurrence } = analyzeFixture();
    expect(cooccurrence).toEqual([
      {
        settingAId: "house", settingBId: "kitchen",
        sharedSectionIds: ["s1", "s5", "s8"], sharedCount: 3,
        unionCount: 5, jaccard: 0.6, relation: "a-contains-b",
        firstSharedSectionId: "s1",
      },
      {
        settingAId: "harbour", settingBId: "lighthouse",
        sharedSectionIds: ["s7"], sharedCount: 1,
        unionCount: 5, jaccard: 0.2, relation: "overlapping",
        firstSharedSectionId: "s7",
      },
      {
        settingAId: "house", settingBId: "lighthouse",
        sharedSectionIds: ["s2"], sharedCount: 1,
        unionCount: 6, jaccard: 0.1667, relation: "overlapping",
        firstSharedSectionId: "s2",
      },
    ]);
  });

  it("concentration is entropy over visit shares", () => {
    const analysis = analyzeFixture();
    expect(analysis.concentration).toEqual({
      entropy: 1.3337, effectiveSettingCount: 3.8,
      topSettingId: "house", topShare: 0.3571, taggedSettingCount: 4,
    });
    expect(settingConcentration([])).toEqual({
      entropy: 0, effectiveSettingCount: 0, topSettingId: null,
      topShare: 0, taggedSettingCount: 0,
    });
    const single = analyzeStorySettings(
      [setting({ id: "a", name: "A" })],
      [visit("a", "s1")], sections9().slice(0, 1));
    expect(single.concentration).toEqual({
      entropy: 0, effectiveSettingCount: 1, topSettingId: "a",
      topShare: 1, taggedSettingCount: 1,
    });
  });

  it("hierarchy: roots, nesting span, co-tagging, depth", () => {
    const { hierarchy } = analyzeFixture();
    expect(hierarchy.rootIds).toEqual(["house", "harbour", "lighthouse", "inn"]);
    expect(hierarchy.orphanIds).toEqual([]);
    expect(hierarchy.cycleIds).toEqual([]);
    expect(hierarchy.childrenByParent).toEqual({ house: ["kitchen"] });
    expect(hierarchy.depthById).toEqual({
      house: 0, kitchen: 1, harbour: 0, lighthouse: 0, inn: 0,
    });
    expect(hierarchy.nesting).toEqual([{
      settingId: "kitchen", parentSettingId: "house",
      spanInsideParent: true, containment: 1,
      coTaggedSectionIds: ["s1", "s5", "s8"],
    }]);
  });

  it("hierarchy reports orphans, cycles, and outside-parent spans", () => {
    const settings = [
      setting({ id: "town", name: "Town" }),
      setting({ id: "house", name: "House", parentSettingId: "town" }),
      setting({ id: "attic", name: "Attic", parentSettingId: "house" }),
      setting({ id: "orphan", name: "Orphan", parentSettingId: "ghost" }),
      setting({ id: "loop-a", name: "Loop A", parentSettingId: "loop-b" }),
      setting({ id: "loop-b", name: "Loop B", parentSettingId: "loop-a" }),
      setting({ id: "below", name: "Below", parentSettingId: "loop-a" }),
    ];
    const analysis = analyzeStorySettings(settings, [
      visit("town", "s2"),
      visit("town", "s3"),
      visit("house", "s1"),
      visit("house", "s9"),
    ], sections9());
    const { hierarchy } = analysis;
    expect(hierarchy.rootIds).toEqual(["town"]);
    expect(hierarchy.orphanIds).toEqual(["orphan"]);
    expect([...hierarchy.cycleIds].sort()).toEqual(["loop-a", "loop-b"]);
    expect(hierarchy.depthById).toEqual({
      town: 0, house: 1, attic: 2, orphan: null,
      "loop-a": null, "loop-b": null, below: null,
    });
    const houseNesting = hierarchy.nesting
      .find((n) => n.settingId === "house");
    expect(houseNesting).toMatchObject({
      spanInsideParent: false, containment: 0, coTaggedSectionIds: [],
    });
    const atticNesting = hierarchy.nesting
      .find((n) => n.settingId === "attic");
    expect(atticNesting).toMatchObject({
      spanInsideParent: null, containment: null,
    });
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("setting-parent-missing");
    expect(codes).toContain("setting-parent-cycle");
    expect(codes).toContain("setting-outside-parent-span");
  });

  it("notes name untagged, sight-only, invoked, and ruined settings", () => {
    const analysis = analyzeFixture();
    const byCode = new Map(analysis.notes.map((n) => [n.code, n]));
    expect(byCode.get("setting-untagged")?.refId).toBe("inn");
    expect(byCode.get("setting-sight-only")?.refId).toBe("lighthouse");
    expect(byCode.get("setting-invoked-only")?.refId).toBe("lighthouse");
    expect(byCode.get("setting-left-ruined")?.refId).toBe("kitchen");
    expect(byCode.get("setting-wearing")?.refId).toBe("kitchen");
    expect(analysis.notes.every((n) => n.severity === "info")).toBe(true);
  });

  it("notes flag duplicates, orphans, unused senses, retired entry", () => {
    const settings = [
      setting({ id: "a", name: "The House", status: "retired" }),
      setting({ id: "b", name: "the  house" }),
      setting({ id: "c", name: "Cellar" }),
    ];
    const analysis = analyzeStorySettings(settings, [
      visit("a", "s1", { mode: "present", senses: ["sight"] }),
      visit("c", "s2", { mode: "present" }),
      visit("ghost", "s1"),
    ], [
      ...sections9().slice(0, 2),
      { id: "s1", title: "Dupe", chapterId: "", kind: "scene", wordCount: 1 },
    ]);
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("duplicate-setting-name");
    expect(codes).toContain("orphan-visits-pruned");
    expect(codes).toContain("duplicate-section-ids");
    expect(codes).toContain("senses-never-used");
    expect(codes).toContain("setting-retired-but-entered");
    expect(codes).toContain("setting-no-senses");
    expect(analysis.orphanVisitCount).toBe(1);
    expect(analysis.sensesNeverUsed)
      .toEqual(["sound", "smell", "taste", "touch", "body"]);
    expect(analysis.notes.find(
      (n) => n.code === "duplicate-setting-name")?.severity).toBe("warn");
  });

  it("dormant-at-end uses the trailing threshold, active only", () => {
    const settings = [
      setting({ id: "early", name: "Early", status: "active" }),
      setting({ id: "gone", name: "Gone", status: "dormant" }),
      setting({ id: "late", name: "Late", status: "active" }),
    ];
    const visits = [
      visit("early", "s1"), visit("gone", "s1"), visit("late", "s9"),
    ];
    const analysis = analyzeStorySettings(settings, visits, sections9());
    expect(analysis.dormantAtEndIds).toEqual(["early"]);
    expect(analysis.notes.map((n) => n.code))
      .toContain("setting-dormant-at-end");
    const relaxed = analyzeStorySettings(
      settings, visits, sections9(), { dormantTrailingSections: 99 });
    expect(relaxed.dormantAtEndIds).toEqual([]);
  });

  it("empty input analyzes to zeroes without notes", () => {
    const analysis = analyzeStorySettings([], [], []);
    expect(analysis).toMatchObject({
      settingCount: 0, sectionCount: 0, visitCount: 0,
      taggedSectionCount: 0, coverage: 0,
      tracks: [], sectionProfiles: [], cooccurrence: [], notes: [],
    });
    expect(analysis.sequence).toMatchObject({
      steps: [], transitionCount: 0, stayCount: 0, stayRate: null,
      distinctPrimaryCount: 0, firstPrimarySettingId: null,
      lastPrimarySettingId: null, returnsToStart: false,
      longestStay: null, homeBaseSettingId: null, homeBaseShare: 0,
    });
    const declaredOnly = analyzeStorySettings(fixtureSettings(), [], []);
    expect(declaredOnly.tracks).toHaveLength(5);
    expect(declaredOnly.notes.map((n) => n.code))
      .toContain("setting-untagged");
  });
});

describe("group profiles, report, comparison", () => {
  it("chapter groups report dominance, agency, senses, transitions", () => {
    const groups = settingGroupProfiles(
      fixtureSettings(), fixtureVisits(), sections9(), "chapter");
    expect(groups.map((g) => g.groupId)).toEqual(["ch1", "ch2", "ch3"]);
    expect(groups[0]).toMatchObject({
      sectionCount: 3, taggedSectionCount: 3,
      settingCounts: { house: 2, kitchen: 1, lighthouse: 1, harbour: 1 },
      dominantSettingIds: ["house"],
      transitionCount: 1,
    });
    expect(groups[1]).toMatchObject({
      settingCounts: { harbour: 2, house: 1, kitchen: 1 },
      dominantSettingIds: ["harbour"],
      transitionCount: 2,
    });
    expect(groups[2]).toMatchObject({
      settingCounts: { harbour: 1, lighthouse: 1, house: 2, kitchen: 1 },
      dominantSettingIds: ["house"],
      transitionCount: 2,
      sensesPresent: [...SETTING_SENSES],
    });
    const byKind = settingGroupProfiles(
      fixtureSettings(), fixtureVisits(), sections9(), "kind");
    expect(byKind.map((g) => [g.groupId, g.sectionCount]))
      .toEqual([["scene", 8], ["verse", 1]]);
    expect(byKind[1].dominantSettingIds).toEqual(["house"]);
    expect(byKind[1].transitionCount).toBe(0);
  });

  it("report headline mirrors the analysis", () => {
    const report = buildSettingDepthReport({
      settings: fixtureSettings(),
      visits: fixtureVisits(),
      sections: sections9(),
    });
    expect(report.headline).toEqual({
      settingCount: 5, activeSettingCount: 3, sectionCount: 9,
      visitCount: 14, taggedSectionCount: 9, coverage: 1,
      topSettingId: "house", topShare: 0.3571,
      effectiveSettingCount: 3.8,
      homeBaseSettingId: "house", homeBaseShare: 0.4444,
      transitionCount: 5, distinctPrimaryCount: 3,
      returnsToStart: true, ruinedAtEndCount: 1, invokedOnlyCount: 1,
    });
    expect(report.byChapter).toHaveLength(3);
    expect(report.byKind).toHaveLength(2);
    expect(report.notes).toEqual(report.analysis.notes);
  });

  it("comparison reports deltas, additions, and ruin changes", () => {
    const before = analyzeFixture();
    const afterSettings = [
      ...fixtureSettings().filter((s) => s.id !== "inn"),
      setting({ id: "road", name: "The road", kind: "exterior" }),
    ];
    const afterVisits = [
      ...fixtureVisits().filter(
        (v) => !(v.settingId === "kitchen" && v.sectionId === "s8")),
      visit("kitchen", "s9", {
        role: "home", mode: "present", condition: "restored",
        prominence: 2, senses: ["sight", "sound", "smell"],
      }),
      visit("harbour", "s9", {
        role: "transit", mode: "present", condition: "ruined",
        prominence: 1, senses: ["sight"],
      }),
      visit("road", "s6", { role: "transit", mode: "present" }),
    ];
    const after = analyzeStorySettings(
      afterSettings, afterVisits, sections9());
    const comparison = compareSettingAnalyses(before, after);
    expect(comparison.addedSettingIds).toEqual(["road"]);
    expect(comparison.removedSettingIds).toEqual(["inn"]);
    expect(comparison.newlyRuinedIds).toEqual(["harbour"]);
    expect(comparison.noLongerRuinedIds).toEqual(["kitchen"]);
    expect(comparison).toMatchObject({
      sectionCountBefore: 9, sectionCountAfter: 9,
      coverageBefore: 1, coverageAfter: 1,
      visitCountBefore: 14, visitCountAfter: 16,
      homeBaseBefore: "house", homeBaseAfter: "house",
    });
    const harbourDelta = comparison.deltas
      .find((d) => d.settingId === "harbour");
    expect(harbourDelta).toMatchObject({
      visitCountBefore: 4, visitCountAfter: 5, visitCountDelta: 1,
      endingBefore: "open", endingAfter: "ruined",
    });
    const kitchenDelta = comparison.deltas
      .find((d) => d.settingId === "kitchen");
    expect(kitchenDelta).toMatchObject({
      visitCountDelta: 0, endingBefore: "ruined",
      endingAfter: "restored", sensoryBreadthBefore: 0.8333,
      sensoryBreadthAfter: 1,
    });
    // Largest absolute visit change first.
    expect(Math.abs(comparison.deltas[0].visitCountDelta))
      .toBeGreaterThanOrEqual(
        Math.abs(comparison.deltas[comparison.deltas.length - 1]
          .visitCountDelta));
  });

  it("analysis is deterministic and does not mutate its inputs", () => {
    const settings = fixtureSettings();
    const visits = fixtureVisits();
    const sections = sections9();
    const snapshot = JSON.stringify({ settings, visits, sections });
    const first = analyzeStorySettings(settings, visits, sections);
    const second = analyzeStorySettings(settings, visits, sections);
    expect(second).toEqual(first);
    expect(JSON.stringify({ settings, visits, sections })).toBe(snapshot);
  });
});
