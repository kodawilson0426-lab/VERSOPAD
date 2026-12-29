// VersoPad wave17 lane3 — character depth (descriptive): declared
// facets, traits and contradiction pairs, directional bonds with
// reciprocity, writer-tagged appearances (presence, function,
// interiority, shown traits, revealed facets), co-appearance,
// concentration, and revision comparison. Pure model; fixtures
// are hand-counted so the arithmetic is checked, not just the
// shapes. No composite depth score exists to assert — each axis
// is checked on its own.
import { describe, expect, it } from "vitest";
import {
  analyzeCharacterDepth,
  buildCharacterDepthReport,
  characterAppearanceFor,
  characterAppearancesFor,
  characterAppearancesInSection,
  characterBondBetween,
  characterBondById,
  characterBondKindById,
  characterBondsFrom,
  characterBondsTo,
  characterContradictionPairs,
  characterFacetById,
  characterFacetChecklist,
  characterFacetDimensionById,
  characterFacetsInDimension,
  characterGroupProfiles,
  characterNameKey,
  characterPresenceById,
  characterPresenceGroup,
  characterProfileById,
  characterRoleById,
  characterSceneFunctionById,
  characterSectionsFromSections,
  characterSegmentOf,
  characterStatusById,
  characterTrackFor,
  characterTraitById,
  characterTraitDimensionById,
  characterTraitPolarityById,
  characterTraitsFor,
  clampCharacterBondScale,
  clampCharacterInteriority,
  clampCharacterProminence,
  clampCharacterTraitIntensity,
  compareCharacterAnalyses,
  emptyCharacterFacets,
  pruneCharacterAppearances,
  pruneCharacterBonds,
  pruneCharacterTraits,
  removeCharacterAppearance,
  removeCharacterBond,
  removeCharacterProfile,
  removeCharacterTrait,
  sanitizeCharacterAppearance,
  sanitizeCharacterAppearances,
  sanitizeCharacterBond,
  sanitizeCharacterBonds,
  sanitizeCharacterProfile,
  sanitizeCharacterProfiles,
  sanitizeCharacterSection,
  sanitizeCharacterSections,
  sanitizeCharacterTrait,
  sanitizeCharacterTraits,
  searchCharacterProfiles,
  upsertCharacterAppearance,
  upsertCharacterBond,
  upsertCharacterProfile,
  upsertCharacterTrait,
  type CharacterAppearance,
  type CharacterBond,
  type CharacterProfile,
  type CharacterSectionRef,
  type CharacterTrait,
} from "../src/story/characterDepth";

const profile = (
  id: string,
  extra: Partial<CharacterProfile> = {},
): CharacterProfile => ({
  id, codexId: "", name: id, aliases: [],
  role: "unspecified", status: "active",
  facets: emptyCharacterFacets(),
  colorToken: "", linkedArcIds: [],
  createdAt: 0, updatedAt: 0,
  ...extra,
});

const facets = (
  partial: Partial<CharacterProfile["facets"]>,
): CharacterProfile["facets"] => ({ ...emptyCharacterFacets(), ...partial });

const trait = (
  id: string,
  characterId: string,
  extra: Partial<CharacterTrait> = {},
): CharacterTrait => ({
  id, characterId, label: id,
  dimension: "unspecified", polarity: "unspecified",
  intensity: null, tensionWithId: "", note: "", updatedAt: 0,
  ...extra,
});

const bond = (
  id: string,
  fromId: string,
  toId: string,
  extra: Partial<CharacterBond> = {},
): CharacterBond => ({
  id, fromId, toId, kind: "unspecified", label: "",
  warmth: null, power: null, hidden: false, note: "", updatedAt: 0,
  ...extra,
});

const appearance = (
  characterId: string,
  sectionId: string,
  extra: Partial<CharacterAppearance> = {},
): CharacterAppearance => ({
  characterId, sectionId, presence: "unspecified",
  sceneFunction: "unspecified", interiority: null, prominence: 2,
  shownTraitIds: [], revealedFacets: [],
  note: "", evidence: "", updatedAt: 0,
  ...extra,
});

/** 12 sections, 100 words each; c1 = s1–s6, c2 = s7–s12. */
const sections12 = (): CharacterSectionRef[] =>
  Array.from({ length: 12 }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Scene ${i + 1}`,
    chapterId: i < 6 ? "c1" : "c2",
    kind: "scene",
    wordCount: 100,
  }));

/**
 * Mara (protagonist, 9/13 facets, 5 traits): 6 appearances at
 * s1,s2,s4,s6,s9,s12 — direct in all but the s9 memory.
 * Tomas (antagonist, 2 facets, 1 trait): s2,s5 direct, s9
 * mentioned, s11 reported. Ines (supporting, offstage, 1 facet):
 * s3 mentioned, s7 written, s10 mentioned — never in the room.
 * Bram (mentor, paused, 1 trait): never tagged, no bonds.
 * 13 appearances; only s8 is untagged. 5 bonds in 3 pairs, 2
 * mutual; Mara↔Tomas warmth −3 vs +2 (gap 5), power 1 vs −1.
 */
const fixture = () => {
  const profiles = [
    profile("mara", {
      name: "Mara Vale", aliases: ["M. Vale"],
      role: "protagonist",
      facets: facets({
        selfImage: "the one who leaves first",
        publicMask: "unbothered",
        desire: "the ferry licence",
        fear: "being needed",
        coreValue: "keep your word",
        formativeEvent: "the winter the ferry sank",
        secret: "she signed the manifest",
        habit: "counts exits",
        tell: "goes very polite",
      }),
    }),
    profile("tomas", {
      name: "Tomas", role: "antagonist",
      facets: facets({
        desire: "the yard, whatever it takes",
        secret: "the second ledger",
      }),
    }),
    profile("ines", {
      name: "Ines", role: "supporting", status: "offstage",
      facets: facets({ signatureDetail: "green ink, always" }),
    }),
    profile("bram", { name: "Bram", role: "mentor", status: "paused" }),
  ];
  const traits = [
    trait("t-stubborn", "mara", {
      label: "stubborn", dimension: "temperament",
      polarity: "double-edged", intensity: 4,
      tensionWithId: "t-yielding",
    }),
    trait("t-yielding", "mara", {
      label: "yielding", dimension: "social",
      polarity: "strength", intensity: 2,
    }),
    trait("t-brave", "mara", {
      label: "brave", dimension: "temperament",
      polarity: "strength", intensity: 5,
    }),
    trait("t-brave-2", "mara", {
      label: "Brave", dimension: "temperament",
      polarity: "flaw", intensity: 3,
    }),
    trait("t-pitch", "mara", {
      label: "perfect pitch", dimension: "capability",
      polarity: "neutral",
    }),
    trait("t-charm", "tomas", {
      label: "charming", dimension: "social",
      polarity: "strength", intensity: 4,
    }),
    trait("t-patience", "bram", {
      label: "patient", dimension: "temperament",
      polarity: "strength", intensity: 2,
    }),
  ];
  const bonds = [
    bond("b-mt", "mara", "tomas",
      { kind: "rival", warmth: -3, power: 1 }),
    bond("b-tm", "tomas", "mara",
      { kind: "rival", warmth: 2, power: -1 }),
    bond("b-mi", "mara", "ines",
      { kind: "friend", warmth: 4, power: 0, hidden: true }),
    bond("b-im", "ines", "mara",
      { kind: "friend", warmth: 4, power: 0 }),
    bond("b-ti", "tomas", "ines",
      { kind: "authority", warmth: -1, power: 4 }),
  ];
  const appearances = [
    appearance("mara", "s1", {
      presence: "pov", sceneFunction: "drives", interiority: 3,
      prominence: 3, shownTraitIds: ["t-stubborn"],
      revealedFacets: ["selfImage", "desire"],
    }),
    appearance("mara", "s2", {
      presence: "on-page", sceneFunction: "reacts", interiority: 2,
      shownTraitIds: ["t-brave"], revealedFacets: ["fear"],
    }),
    appearance("mara", "s4", {
      presence: "dialogue-only", sceneFunction: "connects",
      interiority: 1, revealedFacets: ["habit", "signatureDetail"],
    }),
    appearance("mara", "s6", {
      presence: "on-page", sceneFunction: "drives", interiority: 3,
      prominence: 3, shownTraitIds: ["t-stubborn", "t-yielding"],
      revealedFacets: ["secret"],
    }),
    appearance("mara", "s9", {
      presence: "memory", sceneFunction: "reveals", interiority: 2,
      prominence: 1, shownTraitIds: ["t-pitch"],
      revealedFacets: ["formativeEvent"],
    }),
    appearance("mara", "s12", {
      presence: "pov", sceneFunction: "reveals", interiority: 3,
      prominence: 3, shownTraitIds: ["t-ghost"],
      revealedFacets: ["coreValue", "publicMask"],
    }),
    appearance("tomas", "s2", {
      presence: "on-page", sceneFunction: "obstructs",
      interiority: 0, shownTraitIds: ["t-charm"],
      revealedFacets: ["desire"],
    }),
    appearance("tomas", "s5", {
      presence: "on-page", sceneFunction: "drives", interiority: 1,
      prominence: 3,
    }),
    appearance("tomas", "s9", { presence: "mentioned", prominence: 1 }),
    appearance("tomas", "s11", {
      presence: "reported", sceneFunction: "obstructs",
    }),
    appearance("ines", "s3", {
      presence: "mentioned", sceneFunction: "reveals",
      prominence: 1, revealedFacets: ["signatureDetail"],
    }),
    appearance("ines", "s7", {
      presence: "written", sceneFunction: "connects",
    }),
    appearance("ines", "s10", {
      presence: "mentioned", sceneFunction: "witnesses",
      prominence: 1,
    }),
  ];
  return { profiles, traits, bonds, appearances, sections: sections12() };
};

const analyzeFixture = () => {
  const f = fixture();
  return analyzeCharacterDepth(
    f.profiles, f.traits, f.bonds, f.appearances, f.sections);
};

describe("vocabularies, groups, and scale clamps", () => {
  it("looks up defs across every vocabulary", () => {
    expect(characterRoleById("catalyst")?.name).toBe("Catalyst");
    expect(characterRoleById("hero")).toBeNull();
    expect(characterStatusById("offstage")?.name).toBe("Offstage");
    expect(characterFacetDimensionById("drive")?.name).toBe("Drive");
    expect(characterFacetById("tell")?.dimension).toBe("texture");
    expect(characterFacetById("want")).toBeNull();
    expect(characterTraitDimensionById("social")?.name).toBe("Social");
    expect(characterTraitPolarityById("double-edged")?.name)
      .toBe("Double-edged");
    expect(characterPresenceById("written")?.name).toBe("Written");
    expect(characterSceneFunctionById("endures")?.name).toBe("Endures");
    expect(characterBondKindById("dependent")?.name).toBe("Dependent");
  });

  it("lists facets per dimension in checklist order", () => {
    expect(characterFacetsInDimension("self"))
      .toEqual(["selfImage", "publicMask", "privateSelf"]);
    expect(characterFacetsInDimension("drive"))
      .toEqual(["desire", "fear", "coreValue", "lineNotCrossed"]);
    expect(characterFacetsInDimension("history"))
      .toEqual(["formativeEvent", "secret", "unfinishedBusiness"]);
    expect(characterFacetsInDimension("texture"))
      .toEqual(["habit", "tell", "signatureDetail"]);
  });

  it("groups presence modes into direct, mediated, indirect", () => {
    expect(characterPresenceGroup("pov")).toBe("direct");
    expect(characterPresenceGroup("dialogue-only")).toBe("direct");
    expect(characterPresenceGroup("memory")).toBe("mediated");
    expect(characterPresenceGroup("written")).toBe("mediated");
    expect(characterPresenceGroup("mentioned")).toBe("indirect");
    expect(characterPresenceGroup("reported")).toBe("indirect");
    expect(characterPresenceGroup("unspecified")).toBe("unspecified");
  });

  it("clamps every scale, keeping absence null", () => {
    expect(clampCharacterProminence(0)).toBe(1);
    expect(clampCharacterProminence(9)).toBe(3);
    expect(clampCharacterProminence("2")).toBeNull();
    expect(clampCharacterInteriority(-1)).toBe(0);
    expect(clampCharacterInteriority(7)).toBe(3);
    expect(clampCharacterInteriority(null)).toBeNull();
    expect(clampCharacterTraitIntensity(0)).toBe(1);
    expect(clampCharacterTraitIntensity(3.6)).toBe(4);
    expect(clampCharacterTraitIntensity(Number.NaN)).toBeNull();
    expect(clampCharacterBondScale(-9)).toBe(-5);
    expect(clampCharacterBondScale(2.26)).toBe(2.3);
    expect(clampCharacterBondScale(undefined)).toBeNull();
  });

  it("splits document thirds by section count", () => {
    expect(characterSegmentOf(0, 12)).toBe(0);
    expect(characterSegmentOf(3, 12)).toBe(0);
    expect(characterSegmentOf(4, 12)).toBe(1);
    expect(characterSegmentOf(8, 12)).toBe(2);
    expect(characterSegmentOf(11, 12)).toBe(2);
    expect(characterSegmentOf(0, 0)).toBe(0);
  });
});

describe("sanitizing profiles, traits, bonds, appearances", () => {
  it("keeps partial profiles, defaults vocabularies, needs id + name", () => {
    const cleaned = sanitizeCharacterProfile({
      id: " mara ", name: "  Mara   Vale ", role: "hero",
      status: "dead", aliases: ["M. Vale", "mara vale", "m. vale", ""],
      facets: { desire: "  the   licence ", bogus: "x", fear: 7 },
      linkedArcIds: ["a1", "a1", "a2"],
    });
    expect(cleaned?.id).toBe("mara");
    expect(cleaned?.name).toBe("Mara Vale");
    expect(cleaned?.role).toBe("unspecified");
    expect(cleaned?.status).toBe("active");
    // Alias equal to the name and case-duplicates are dropped.
    expect(cleaned?.aliases).toEqual(["M. Vale"]);
    expect(cleaned?.facets.desire).toBe("the licence");
    expect(cleaned?.facets.fear).toBe("");
    expect(cleaned?.facets.secret).toBe("");
    expect(cleaned?.linkedArcIds).toEqual(["a1", "a2"]);
    expect(sanitizeCharacterProfile({ name: "No id" })).toBeNull();
    expect(sanitizeCharacterProfile({ id: "x" })).toBeNull();
    expect(sanitizeCharacterProfile("nope")).toBeNull();
    expect(characterNameKey("  Mara   Vale ")).toBe("mara vale");
  });

  it("dedupes profiles and traits by id, later record winning", () => {
    const profiles = sanitizeCharacterProfiles([
      profile("a", { name: "First" }), profile("b"),
      profile("a", { name: "Second" }), { junk: true },
    ]);
    expect(profiles.map((p) => p.id)).toEqual(["a", "b"]);
    expect(profiles[0].name).toBe("Second");
    expect(sanitizeCharacterProfiles("nope")).toEqual([]);
    const traits = sanitizeCharacterTraits([
      trait("t", "mara", { label: "First" }),
      trait("t", "mara", { label: "Second" }),
    ]);
    expect(traits).toHaveLength(1);
    expect(traits[0].label).toBe("Second");
  });

  it("sanitizes traits: self-tension cleared, scales clamped", () => {
    const cleaned = sanitizeCharacterTrait({
      id: "t1", characterId: "mara", label: " stubborn ",
      dimension: "vibe", polarity: "mixed", intensity: 9,
      tensionWithId: "t1",
    });
    expect(cleaned?.label).toBe("stubborn");
    expect(cleaned?.dimension).toBe("unspecified");
    expect(cleaned?.polarity).toBe("unspecified");
    expect(cleaned?.intensity).toBe(5);
    expect(cleaned?.tensionWithId).toBe("");
    expect(sanitizeCharacterTrait({ id: "t", characterId: "mara" }))
      .toBeNull();
    expect(sanitizeCharacterTrait({ id: "t", label: "x" })).toBeNull();
  });

  it("sanitizes bonds: self-bonds rejected, one per ordered pair", () => {
    expect(sanitizeCharacterBond(
      { id: "b", fromId: "mara", toId: "mara" })).toBeNull();
    const cleaned = sanitizeCharacterBond({
      id: "b", fromId: "mara", toId: "tomas", kind: "frenemy",
      warmth: -9, power: 2.26, hidden: "yes",
    });
    expect(cleaned?.kind).toBe("unspecified");
    expect(cleaned?.warmth).toBe(-5);
    expect(cleaned?.power).toBe(2.3);
    expect(cleaned?.hidden).toBe(false);
    const bonds = sanitizeCharacterBonds([
      bond("b1", "mara", "tomas", { warmth: 1 }),
      bond("b2", "tomas", "mara", { warmth: 2 }),
      // Same ordered pair as b1: replaces it. Reverse survives.
      bond("b3", "mara", "tomas", { warmth: 3 }),
    ]);
    expect(bonds.map((b) => b.id)).toEqual(["b3", "b2"]);
    expect(bonds[0].warmth).toBe(3);
  });

  it("keeps the first of duplicate sections and counts drops", () => {
    const { sections, duplicateIds, dropped } =
      sanitizeCharacterSections([
        { id: "s1", title: "One" }, { id: "s2" },
        { id: "s1", title: "Again" }, { title: "no id" },
      ]);
    expect(sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(sections[0].title).toBe("One");
    expect(duplicateIds).toEqual(["s1"]);
    expect(dropped).toBe(1);
    expect(sanitizeCharacterSection({ id: "s", wordCount: -5 })?.wordCount)
      .toBeNull();
    expect(sanitizeCharacterSections(null))
      .toEqual({ sections: [], duplicateIds: [], dropped: 0 });
  });

  it("adapts structural sections with a word-count map", () => {
    const adapted = characterSectionsFromSections(
      [{ id: "s1", title: "One", chapterId: null, kind: "scene" },
       { id: "s2" }],
      { s1: 250 },
    );
    expect(adapted).toEqual([
      { id: "s1", title: "One", chapterId: "", kind: "scene",
        wordCount: 250 },
      { id: "s2", title: "", chapterId: "", kind: "", wordCount: null },
    ]);
  });

  it("keeps partial appearances; facet lists dedupe in checklist order", () => {
    const cleaned = sanitizeCharacterAppearance({
      characterId: "mara", sectionId: "s1", presence: "ghost",
      sceneFunction: "broods", interiority: 9,
      shownTraitIds: ["t1", "t1", "t2"],
      revealedFacets: ["tell", "desire", "tell", "bogus"],
    });
    expect(cleaned?.presence).toBe("unspecified");
    expect(cleaned?.sceneFunction).toBe("unspecified");
    expect(cleaned?.interiority).toBe(3);
    expect(cleaned?.prominence).toBe(2);
    expect(cleaned?.shownTraitIds).toEqual(["t1", "t2"]);
    expect(cleaned?.revealedFacets).toEqual(["desire", "tell"]);
    expect(sanitizeCharacterAppearance({ characterId: "mara" })).toBeNull();
    const deduped = sanitizeCharacterAppearances([
      appearance("mara", "s1", { presence: "mentioned" }),
      appearance("mara", "s1", { presence: "pov" }),
      appearance("tomas", "s1"),
    ]);
    expect(deduped).toHaveLength(2);
    expect(deduped[0].presence).toBe("pov");
  });
});

describe("CRUD, prune, checklist, search, contradictions", () => {
  it("upserts and removes every record kind purely", () => {
    const f = fixture();
    const added = upsertCharacterProfile(f.profiles, profile("sol"));
    expect(added.ok).toBe(true);
    expect(added.profiles).toHaveLength(5);
    expect(f.profiles).toHaveLength(4);
    const replaced = upsertCharacterProfile(
      f.profiles, profile("mara", { name: "Mara V." }));
    expect(replaced.profiles).toHaveLength(4);
    expect(characterProfileById(replaced.profiles, "mara")?.name)
      .toBe("Mara V.");
    expect(upsertCharacterProfile(f.profiles, { junk: 1 }).ok).toBe(false);
    expect(removeCharacterProfile(f.profiles, "bram")).toHaveLength(3);

    const traitAdded = upsertCharacterTrait(
      f.traits, trait("t-new", "ines", { label: "dry" }));
    expect(traitAdded.traits).toHaveLength(8);
    expect(characterTraitById(traitAdded.traits, "t-new")?.label)
      .toBe("dry");
    expect(characterTraitsFor(f.traits, "mara")).toHaveLength(5);
    expect(removeCharacterTrait(f.traits, "t-pitch")).toHaveLength(6);
    expect(upsertCharacterTrait(f.traits, null).ok).toBe(false);

    // Re-declaring the same ordered pair replaces, reverse untouched.
    const bondReplaced = upsertCharacterBond(
      f.bonds, bond("b-new", "mara", "tomas", { warmth: 0 }));
    expect(bondReplaced.bonds).toHaveLength(5);
    expect(characterBondBetween(bondReplaced.bonds, "mara", "tomas")?.id)
      .toBe("b-new");
    expect(characterBondBetween(bondReplaced.bonds, "tomas", "mara")?.id)
      .toBe("b-tm");
    expect(characterBondById(f.bonds, "b-ti")?.kind).toBe("authority");
    expect(characterBondsFrom(f.bonds, "mara")).toHaveLength(2);
    expect(characterBondsTo(f.bonds, "ines")).toHaveLength(2);
    expect(removeCharacterBond(f.bonds, "b-ti")).toHaveLength(4);
    expect(upsertCharacterBond(
      f.bonds, bond("b-self", "mara", "mara")).ok).toBe(false);

    const appAdded = upsertCharacterAppearance(
      f.appearances, appearance("bram", "s8"));
    expect(appAdded.appearances).toHaveLength(14);
    expect(characterAppearanceFor(appAdded.appearances, "bram", "s8"))
      .not.toBeNull();
    expect(characterAppearancesFor(f.appearances, "mara")).toHaveLength(6);
    expect(characterAppearancesInSection(f.appearances, "s2"))
      .toHaveLength(2);
    expect(removeCharacterAppearance(f.appearances, "mara", "s1"))
      .toHaveLength(12);
    expect(upsertCharacterAppearance(f.appearances, {}).ok).toBe(false);
  });

  it("prunes orphans with the missing side counted", () => {
    const f = fixture();
    const ids = ["mara", "tomas", "ines"];
    const traits = pruneCharacterTraits(f.traits, ids);
    expect(traits.pruned).toBe(1);
    expect(traits.traits).toHaveLength(6);
    const bonds = pruneCharacterBonds(
      [...f.bonds, bond("b-x", "ghost", "mara"),
       bond("b-y", "mara", "ghost"), bond("b-z", "g1", "g2")],
      ids,
    );
    expect(bonds.bonds).toHaveLength(5);
    expect(bonds.orphanFromCount).toBe(2);
    expect(bonds.orphanToCount).toBe(1);
    const appearances = pruneCharacterAppearances(
      [...f.appearances, appearance("ghost", "s1"),
       appearance("mara", "s99"), appearance("ghost", "s99")],
      ids, f.sections.map((s) => s.id),
    );
    expect(appearances.appearances).toHaveLength(13);
    expect(appearances.orphanCharacterCount).toBe(2);
    expect(appearances.orphanSectionCount).toBe(1);
  });

  it("reports the facet checklist overall and per dimension", () => {
    const f = fixture();
    const checklist = characterFacetChecklist(f.profiles[0]);
    expect(checklist.present).toHaveLength(9);
    expect(checklist.missing).toEqual([
      "privateSelf", "lineNotCrossed", "unfinishedBusiness",
      "signatureDetail",
    ]);
    expect(checklist.completeness).toBe(0.6923);
    expect(checklist.byDimension).toEqual([
      { dimension: "self", present: 2, total: 3, share: 0.6667 },
      { dimension: "drive", present: 3, total: 4, share: 0.75 },
      { dimension: "history", present: 2, total: 3, share: 0.6667 },
      { dimension: "texture", present: 2, total: 3, share: 0.6667 },
    ]);
    const blank = characterFacetChecklist(f.profiles[3]);
    expect(blank.completeness).toBe(0);
    expect(blank.missing).toHaveLength(13);
  });

  it("searches names, aliases, and facet text; empty returns all", () => {
    const f = fixture();
    expect(searchCharacterProfiles(f.profiles, "ferry")
      .map((p) => p.id)).toEqual(["mara"]);
    expect(searchCharacterProfiles(f.profiles, "M. VALE")
      .map((p) => p.id)).toEqual(["mara"]);
    expect(searchCharacterProfiles(f.profiles, "ledger")
      .map((p) => p.id)).toEqual(["tomas"]);
    expect(searchCharacterProfiles(f.profiles, "  ")).toHaveLength(4);
    expect(searchCharacterProfiles(f.profiles, "nobody")).toEqual([]);
  });

  it("finds contradiction pairs both ways, once each", () => {
    const f = fixture();
    const pairs = characterContradictionPairs(
      characterTraitsFor(f.traits, "mara"));
    expect(pairs).toEqual([
      { traitIds: ["t-brave", "t-brave-2"],
        labels: ["brave", "Brave"], via: "same-label" },
      { traitIds: ["t-stubborn", "t-yielding"],
        labels: ["stubborn", "yielding"], via: "declared-tension" },
    ]);
  });

  it("does not pair double-edged or cross-character traits", () => {
    const traits = [
      trait("a", "mara", { label: "bold", polarity: "double-edged" }),
      trait("b", "mara", { label: "bold", polarity: "flaw" }),
      trait("c", "tomas", { label: "bold", polarity: "strength" }),
      // Tension link across characters: ignored.
      trait("d", "mara", { label: "calm", tensionWithId: "c" }),
      // Tension link to a missing trait: ignored.
      trait("e", "mara", { label: "wry", tensionWithId: "ghost" }),
    ];
    expect(characterContradictionPairs(traits)).toEqual([]);
    // A pair found both ways reports as declared-tension.
    const both = [
      trait("a", "mara", {
        label: "bold", polarity: "strength", tensionWithId: "b",
      }),
      trait("b", "mara", { label: "Bold", polarity: "flaw" }),
    ];
    expect(characterContradictionPairs(both)).toEqual([
      { traitIds: ["a", "b"], labels: ["bold", "Bold"],
        via: "declared-tension" },
    ]);
  });
});

describe("whole-cast analysis (hand-counted fixture)", () => {
  it("counts the cast, records, and section coverage", () => {
    const analysis = analyzeFixture();
    expect(analysis.characterCount).toBe(4);
    expect(analysis.activeCharacterCount).toBe(2);
    expect(analysis.traitCount).toBe(7);
    expect(analysis.bondCount).toBe(5);
    expect(analysis.appearanceCount).toBe(13);
    expect(analysis.sectionCount).toBe(12);
    expect(analysis.taggedSectionCount).toBe(11);
    expect(analysis.sectionCoverageShare).toBe(0.9167);
    expect(analysis.orphanTraitCount).toBe(0);
    expect(analysis.orphanBondCount).toBe(0);
    expect(analysis.danglingShownTraitCount).toBe(1);
    expect(analysis.duplicateNameKeys).toEqual([]);
    expect(analysis.mutualBondPairCount).toBe(2);
    expect(analysis.oneWayBondPairCount).toBe(1);
    expect(analysis.isolatedCharacterIds).toEqual(["bram"]);
    expect(analysis.neverAppearingIds).toEqual(["bram"]);
    expect(analysis.indirectOnlyIds).toEqual(["ines"]);
    // Tracks follow profile input order.
    expect(analysis.tracks.map((t) => t.characterId))
      .toEqual(["mara", "tomas", "ines", "bram"]);
  });

  it("tables roles, statuses, presence, functions, facets", () => {
    const analysis = analyzeFixture();
    const byId = <T extends string>(
      rows: { id: T; count: number }[],
    ): Record<string, number> =>
      Object.fromEntries(rows.map((r) => [r.id, r.count]));
    expect(byId(analysis.roleTable)).toMatchObject({
      protagonist: 1, antagonist: 1, supporting: 1, mentor: 1,
      deuteragonist: 0, unspecified: 0,
    });
    expect(byId(analysis.statusTable)).toMatchObject({
      active: 2, offstage: 1, paused: 1, planned: 0, retired: 0,
    });
    expect(byId(analysis.presenceTable)).toEqual({
      pov: 2, "on-page": 4, "dialogue-only": 1, memory: 1,
      dream: 0, written: 1, mentioned: 3, reported: 1,
      unspecified: 0,
    });
    expect(byId(analysis.functionTable)).toEqual({
      drives: 3, reacts: 1, obstructs: 2, reveals: 3,
      witnesses: 1, connects: 2, relieves: 0, endures: 0,
      unspecified: 1,
    });
    const facetBy = Object.fromEntries(
      analysis.facetDeclarationTable.map((r) => [r.facetId, r.declaredBy]));
    expect(facetBy).toEqual({
      selfImage: 1, publicMask: 1, privateSelf: 0, desire: 2,
      fear: 1, coreValue: 1, lineNotCrossed: 0, formativeEvent: 1,
      secret: 2, unfinishedBusiness: 0, habit: 1, tell: 1,
      signatureDetail: 1,
    });
  });

  it("tracks Mara: facets, traits, evidence, spread, bonds", () => {
    const mara = characterTrackFor(analyzeFixture(), "mara");
    expect(mara).not.toBeNull();
    if (!mara) return;
    expect(mara.facetCompleteness).toBe(0.6923);
    expect(mara.traitCount).toBe(5);
    expect(mara.meanIntensity).toBe(3.5);
    expect(mara.intensityTaggedCount).toBe(4);
    expect(mara.doubleEdgedCount).toBe(1);
    expect(mara.contradictionPairs).toHaveLength(2);
    expect(mara.evidencedTraitIds).toEqual(
      ["t-stubborn", "t-yielding", "t-brave", "t-pitch"]);
    expect(mara.unevidencedTraitIds).toEqual(["t-brave-2"]);
    expect(mara.traitEvidenceShare).toBe(0.8);
    expect(mara.danglingShownTraitCount).toBe(1);

    expect(mara.appearanceCount).toBe(6);
    expect(mara.presenceGroupCounts).toEqual({
      direct: 5, mediated: 1, indirect: 0, unspecified: 0,
    });
    expect(mara.directShare).toBe(0.8333);
    expect(mara.povCount).toBe(2);
    expect(mara.povShare).toBe(0.3333);
    expect(mara.meanInteriority).toBe(2.33);
    expect(mara.maxInteriority).toBe(3);
    expect(mara.meanProminence).toBe(2.33);
    expect(mara.firstSectionIndex).toBe(0);
    expect(mara.lastSectionIndex).toBe(11);
    expect(mara.firstPosition).toBe(0);
    expect(mara.lastPosition).toBe(1);
    expect(mara.spreadSections).toBe(12);
    expect(mara.coverageShare).toBe(0.5);
    expect(mara.leadingAbsence).toBe(0);
    expect(mara.trailingAbsence).toBe(0);
    expect(mara.longestInternalAbsence).toBe(2);
    expect(mara.returns).toEqual([
      { sectionId: "s9", sectionIndex: 8, absentSections: 2 },
      { sectionId: "s12", sectionIndex: 11, absentSections: 2 },
    ]);
    expect(mara.runs.map((r) => r.length)).toEqual([2, 1, 1, 1, 1]);
    expect(mara.runs[0]).toMatchObject(
      { startSectionId: "s1", endSectionId: "s2" });
    expect(mara.segmentCounts).toEqual([3, 1, 2]);
    expect(mara.segmentShares).toEqual([0.5, 0.1667, 0.3333]);
    expect(mara.chaptersPresent).toEqual(["c1", "c2"]);
    expect(mara.wordShare).toBe(0.5);

    expect(mara.revealedFacets).toHaveLength(9);
    expect(mara.declaredUnrevealedFacets).toEqual(["tell"]);
    expect(mara.revealedUndeclaredFacets).toEqual(["signatureDetail"]);
    expect(mara.facetRevealShare).toBe(0.8889);

    expect(mara.bondOutCount).toBe(2);
    expect(mara.bondInCount).toBe(2);
    expect(mara.reciprocatedBondCount).toBe(2);
    expect(mara.oneWayBondCount).toBe(0);
    expect(mara.hiddenBondOutCount).toBe(1);
    expect(mara.meanWarmthGiven).toBe(0.5);
    expect(mara.meanWarmthReceived).toBe(3);
    expect(mara.meanPowerGiven).toBe(0.5);
    expect(mara.coStars).toEqual([
      { characterId: "tomas", sharedSections: 1, jaccard: 0.1667 },
    ]);
  });

  it("tracks Tomas, Ines, and Bram on their own shapes", () => {
    const analysis = analyzeFixture();
    const tomas = characterTrackFor(analysis, "tomas");
    const ines = characterTrackFor(analysis, "ines");
    const bram = characterTrackFor(analysis, "bram");
    if (!tomas || !ines || !bram) throw new Error("missing track");

    expect(tomas.appearanceCount).toBe(4);
    expect(tomas.presenceGroupCounts).toEqual({
      direct: 2, mediated: 0, indirect: 2, unspecified: 0,
    });
    expect(tomas.directShare).toBe(0.5);
    expect(tomas.meanInteriority).toBe(0.5);
    expect(tomas.interiorityTaggedCount).toBe(2);
    expect(tomas.meanProminence).toBe(2);
    expect(tomas.leadingAbsence).toBe(1);
    expect(tomas.trailingAbsence).toBe(1);
    expect(tomas.longestInternalAbsence).toBe(3);
    expect(tomas.returns.map((r) => r.sectionId)).toEqual(["s5", "s9"]);
    expect(tomas.segmentCounts).toEqual([1, 1, 2]);
    expect(tomas.wordShare).toBe(0.3333);
    expect(tomas.traitEvidenceShare).toBe(1);
    expect(tomas.declaredUnrevealedFacets).toEqual(["secret"]);
    expect(tomas.facetRevealShare).toBe(0.5);
    expect(tomas.bondOutCount).toBe(2);
    expect(tomas.reciprocatedBondCount).toBe(1);
    expect(tomas.oneWayBondCount).toBe(1);
    expect(tomas.meanWarmthGiven).toBe(0.5);
    expect(tomas.meanWarmthReceived).toBe(-3);
    expect(tomas.meanPowerGiven).toBe(1.5);

    // Ines is never in the room, and that is her shape, not absence.
    expect(ines.appearanceCount).toBe(3);
    expect(ines.directShare).toBe(0);
    expect(ines.presenceGroupCounts).toEqual({
      direct: 0, mediated: 1, indirect: 2, unspecified: 0,
    });
    expect(ines.segmentCounts).toEqual([1, 1, 1]);
    expect(ines.leadingAbsence).toBe(2);
    expect(ines.trailingAbsence).toBe(2);
    expect(ines.traitCount).toBe(0);
    expect(ines.traitEvidenceShare).toBeNull();
    expect(ines.facetRevealShare).toBe(1);
    expect(ines.meanWarmthReceived).toBe(1.5);
    expect(ines.coStars).toEqual([]);

    expect(bram.appearanceCount).toBe(0);
    expect(bram.firstSectionIndex).toBeNull();
    expect(bram.spreadSections).toBe(0);
    expect(bram.longestInternalAbsence).toBeNull();
    expect(bram.meanInteriority).toBeNull();
    expect(bram.facetRevealShare).toBeNull();
    expect(bram.unevidencedTraitIds).toEqual(["t-patience"]);
    expect(bram.wordShare).toBe(0);
  });

  it("profiles sections, co-appearance, bond pairs, concentration", () => {
    const analysis = analyzeFixture();
    const s1 = analysis.sections[0];
    expect(s1).toEqual({
      sectionId: "s1", sectionIndex: 0, characterIds: ["mara"],
      directCharacterIds: ["mara"], povCharacterIds: ["mara"],
      appearanceCount: 1,
    });
    const s2 = analysis.sections[1];
    expect(s2.characterIds).toEqual(["mara", "tomas"]);
    expect(s2.directCharacterIds).toEqual(["mara", "tomas"]);
    expect(s2.povCharacterIds).toEqual([]);
    expect(analysis.sections[7].appearanceCount).toBe(0);

    // Only Mara and Tomas are ever directly present together (s2).
    // Mara's s9 memory and Tomas's s9 mention do not count.
    expect(analysis.coAppearancePairs).toEqual([
      { aId: "mara", bId: "tomas", sharedSections: 1, jaccard: 0.1667 },
    ]);

    expect(analysis.bondPairs).toEqual([
      { aId: "ines", bId: "mara", mutual: true,
        kindAB: "friend", kindBA: "friend", warmthGap: 0,
        warmthAsymmetric: false, powerMirrorResidual: 0,
        hiddenEitherDirection: true },
      { aId: "ines", bId: "tomas", mutual: false,
        kindAB: null, kindBA: "authority", warmthGap: null,
        warmthAsymmetric: false, powerMirrorResidual: null,
        hiddenEitherDirection: false },
      { aId: "mara", bId: "tomas", mutual: true,
        kindAB: "rival", kindBA: "rival", warmthGap: 5,
        warmthAsymmetric: true, powerMirrorResidual: 0,
        hiddenEitherDirection: false },
    ]);

    const concentration = analysis.concentration;
    expect(concentration.appearingCharacterCount).toBe(3);
    expect(concentration.topCharacterId).toBe("mara");
    expect(concentration.topShare).toBe(0.4615);
    // Counts 6/4/3 of 13: entropy ≈ 1.526 bits.
    expect(concentration.entropyBits).toBeCloseTo(1.526, 2);
    expect(concentration.normalizedEntropy).toBeCloseTo(0.963, 2);
    expect(concentration.effectiveCharacterCount).toBeCloseTo(2.88, 1);
  });

  it("groups presence by chapter and kind", () => {
    const f = fixture();
    const byChapter = characterGroupProfiles(
      f.profiles, f.appearances, f.sections, "chapter");
    expect(byChapter.map((g) => g.groupId)).toEqual(["c1", "c2"]);
    expect(byChapter[0]).toMatchObject({
      sectionCount: 6, taggedSectionCount: 6,
      characterCounts: { mara: 4, tomas: 2, ines: 1 },
      dominantCharacterIds: ["mara"],
    });
    expect(byChapter[1]).toMatchObject({
      sectionCount: 6, taggedSectionCount: 5,
      characterCounts: { mara: 2, tomas: 2, ines: 2 },
      dominantCharacterIds: ["mara", "tomas", "ines"],
    });
    const byKind = characterGroupProfiles(
      f.profiles, f.appearances, f.sections, "kind");
    expect(byKind).toHaveLength(1);
    expect(byKind[0].groupId).toBe("scene");
    expect(byKind[0].dominantCharacterIds).toEqual(["mara"]);
  });

  it("builds the combined report headline", () => {
    const f = fixture();
    const report = buildCharacterDepthReport(f);
    expect(report.headline).toEqual({
      characterCount: 4,
      activeCharacterCount: 2,
      appearingCharacterCount: 3,
      traitCount: 7,
      bondCount: 5,
      mutualBondPairCount: 2,
      appearanceCount: 13,
      sectionCount: 12,
      taggedSectionCount: 11,
      sectionCoverageShare: 0.9167,
      topCharacterId: "mara",
      topShare: 0.4615,
      effectiveCharacterCount: report.analysis.concentration
        .effectiveCharacterCount,
      isolatedCount: 1,
      neverAppearingCount: 1,
    });
    expect(report.byChapter).toHaveLength(2);
    expect(report.notes).toBe(report.analysis.notes);
    // Fixture notes: dangling shown trait, unevidenced traits,
    // one-way bond pair, Mara↔Tomas warmth asymmetry. Bram is
    // paused, so his absence draws no never-appears note.
    expect(report.notes.map((n) => n.code)).toEqual([
      "dangling-shown-traits",
      "unevidenced-traits",
      "one-way-bonds",
      "warmth-asymmetry",
    ]);
  });
});

describe("edge cases and notes", () => {
  it("handles empty input without inventing numbers", () => {
    const analysis = analyzeCharacterDepth([], [], [], [], []);
    expect(analysis.characterCount).toBe(0);
    expect(analysis.appearanceCount).toBe(0);
    expect(analysis.sectionCoverageShare).toBe(0);
    expect(analysis.concentration.topCharacterId).toBeNull();
    expect(analysis.concentration.entropyBits).toBe(0);
    expect(analysis.concentration.effectiveCharacterCount).toBe(1);
    expect(analysis.tracks).toEqual([]);
    expect(analysis.notes.map((n) => n.code)).toEqual(["no-characters"]);
  });

  it("counts dangling records and duplicate names as notes", () => {
    const profiles = [
      profile("a", { name: "Will", aliases: ["the smith"] }),
      profile("b", { name: "Will", status: "active" }),
      profile("c", { name: "Cyd", aliases: ["The Smith"] }),
    ];
    const analysis = analyzeCharacterDepth(
      profiles,
      [trait("t1", "a"), trait("t2", "ghost")],
      [bond("b1", "a", "ghost"), bond("b2", "a", "b")],
      [appearance("a", "s1"), appearance("ghost", "s1"),
       appearance("a", "s99")],
      sections12().slice(0, 2),
    );
    expect(analysis.orphanTraitCount).toBe(1);
    expect(analysis.orphanBondCount).toBe(1);
    expect(analysis.orphanAppearanceCharacterCount).toBe(1);
    expect(analysis.orphanAppearanceSectionCount).toBe(1);
    expect(analysis.traitCount).toBe(1);
    expect(analysis.bondCount).toBe(1);
    expect(analysis.appearanceCount).toBe(1);
    expect(analysis.duplicateNameKeys).toEqual([
      { key: "the smith", characterIds: ["a", "c"] },
      { key: "will", characterIds: ["a", "b"] },
    ]);
    const codes = analysis.notes.map((n) => n.code);
    expect(codes).toContain("dangling-appearances");
    expect(codes).toContain("orphan-traits");
    expect(codes).toContain("orphan-bonds");
    expect(codes.filter((c) => c === "duplicate-name")).toHaveLength(2);
    // b and c are active and never appear; a does.
    const neverNotes = analysis.notes
      .filter((n) => n.code === "never-appears")
      .map((n) => n.refId);
    expect(neverNotes).toEqual(["b", "c"]);
  });

  it("withholds word share when any section lacks a count", () => {
    const f = fixture();
    const sections = f.sections.map((s, i) =>
      i === 3 ? { ...s, wordCount: null } : s);
    const analysis = analyzeCharacterDepth(
      f.profiles, f.traits, f.bonds, f.appearances, sections);
    expect(characterTrackFor(analysis, "mara")?.wordShare).toBeNull();
    const zeroWords = f.sections.map((s) => ({ ...s, wordCount: 0 }));
    const zeroAnalysis = analyzeCharacterDepth(
      f.profiles, f.traits, f.bonds, f.appearances, zeroWords);
    expect(characterTrackFor(zeroAnalysis, "mara")?.wordShare).toBeNull();
  });

  it("respects return, warmth-gap, and co-appearance options", () => {
    const f = fixture();
    const strict = analyzeCharacterDepth(
      f.profiles, f.traits, f.bonds, f.appearances, f.sections,
      { returnAbsentSections: 3, warmthAsymmetryGap: 6,
        coAppearanceMinSections: 2 });
    // Mara's absences top out at 2: no returns at threshold 3.
    expect(characterTrackFor(strict, "mara")?.returns).toEqual([]);
    // Tomas still returns after 3 absent sections (s9).
    expect(characterTrackFor(strict, "tomas")?.returns
      .map((r) => r.sectionId)).toEqual(["s9"]);
    // Gap 5 no longer reads asymmetric at threshold 6.
    expect(strict.bondPairs.every((p) => !p.warmthAsymmetric)).toBe(true);
    expect(strict.notes.map((n) => n.code))
      .not.toContain("warmth-asymmetry");
    // The single shared section drops out of the pair list and
    // co-stars, but isolation still uses shared ≥ 1: Bram alone.
    expect(strict.coAppearancePairs).toEqual([]);
    expect(characterTrackFor(strict, "mara")?.coStars).toEqual([]);
    expect(strict.isolatedCharacterIds).toEqual(["bram"]);
  });

  it("orders appearances by document order, not input order", () => {
    const f = fixture();
    const reversed = [...f.appearances].reverse();
    const analysis = analyzeCharacterDepth(
      f.profiles, f.traits, f.bonds, reversed, f.sections);
    const mara = characterTrackFor(analysis, "mara");
    expect(mara?.firstSectionIndex).toBe(0);
    expect(mara?.returns.map((r) => r.sectionId)).toEqual(["s9", "s12"]);
    expect(mara?.segmentCounts).toEqual([3, 1, 2]);
  });

  it("reports a single-section document without dividing by zero", () => {
    const analysis = analyzeCharacterDepth(
      [profile("solo", { name: "Solo" })], [], [],
      [appearance("solo", "only", { presence: "pov" })],
      [{ id: "only", title: "", chapterId: "", kind: "",
         wordCount: 10 }],
    );
    const solo = characterTrackFor(analysis, "solo");
    expect(solo?.firstPosition).toBe(0);
    expect(solo?.lastPosition).toBe(0);
    expect(solo?.coverageShare).toBe(1);
    expect(solo?.wordShare).toBe(1);
    expect(solo?.segmentCounts).toEqual([1, 0, 0]);
    expect(analysis.concentration.normalizedEntropy).toBe(0);
    expect(analysis.concentration.topShare).toBe(1);
  });
});

describe("snapshot comparison", () => {
  it("diffs appearances, facets, traits, bonds, and role per character", () => {
    const f = fixture();
    const before = analyzeCharacterDepth(
      f.profiles, f.traits, f.bonds, f.appearances, f.sections);
    // Revision: Mara becomes narrator and gains an s8 appearance
    // plus a declared privateSelf; Bram is cut; Sol is added.
    const afterProfiles = [
      { ...f.profiles[0], role: "narrator" as const,
        facets: { ...f.profiles[0].facets,
          privateSelf: "sings to the engine" } },
      f.profiles[1],
      f.profiles[2],
      profile("sol", { name: "Sol", role: "catalyst" }),
    ];
    const after = analyzeCharacterDepth(
      afterProfiles, f.traits, f.bonds,
      [...f.appearances,
       appearance("mara", "s8", { presence: "on-page" })],
      f.sections,
    );
    const comparison = compareCharacterAnalyses(before, after);
    expect(comparison.addedCharacterIds).toEqual(["sol"]);
    expect(comparison.removedCharacterIds).toEqual(["bram"]);
    expect(comparison.appearanceCountBefore).toBe(13);
    expect(comparison.appearanceCountAfter).toBe(14);
    expect(comparison.sectionCoverageBefore).toBe(0.9167);
    expect(comparison.sectionCoverageAfter).toBe(1);
    expect(comparison.bondCountBefore).toBe(5);
    expect(comparison.bondCountAfter).toBe(5);
    // Largest appearance change first: Mara +1, then the rest at 0.
    expect(comparison.deltas.map((d) => d.characterId))
      .toEqual(["mara", "ines", "tomas"]);
    const mara = comparison.deltas[0];
    expect(mara.appearanceCountBefore).toBe(6);
    expect(mara.appearanceCountAfter).toBe(7);
    expect(mara.appearanceCountDelta).toBe(1);
    expect(mara.facetCompletenessBefore).toBe(0.6923);
    expect(mara.facetCompletenessAfter).toBe(0.7692);
    expect(mara.roleBefore).toBe("protagonist");
    expect(mara.roleAfter).toBe("narrator");
    expect(mara.roleChanged).toBe(true);
    expect(comparison.deltas[1].roleChanged).toBe(false);
  });
});
