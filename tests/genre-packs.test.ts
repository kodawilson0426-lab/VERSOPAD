// Genre pack tests (wave 2, lane 1; wave 11, lane 4 pins 122 packs):
// coverage across music, screen,
// poetry, novel, journal, and general; conventions + section
// structures + lens preselects as data; mixing across families;
// never-locking invariants; unbiased wording; registry/validation.
import { describe, expect, it } from "vitest";
import { SECTION_KINDS } from "../src/editor/sections";
import {
  GENRE_PACKS,
  GENRE_PACK_FAMILIES,
  GenrePackError,
  NEUTRAL_GENRE_PACK_ID,
  createGenrePackRegistry,
  defaultGenrePackRegistry,
  instantiateStructure,
  mixGenrePacks,
  resolveGenreLensPreselect,
  validateGenrePack,
  type GenrePack,
} from "../src/engine/genrePacks";
import { defaultRegistry } from "../src/engine/lenses";

const byFamily = (family: GenrePack["family"]) =>
  GENRE_PACKS.filter((pack) => pack.family === family);
const pack = (id: string): GenrePack => {
  const found = defaultGenrePackRegistry.get(id);
  if (!found) throw new Error(`missing pack ${id}`);
  return found;
};

// ------------------------------------------------------------------ coverage

describe("genre pack coverage", () => {
  it("pins the shipped catalogue size per family (wave 11: 122)", () => {
    expect(GENRE_PACKS).toHaveLength(122);
    expect(byFamily("music")).toHaveLength(26);
    expect(byFamily("screen")).toHaveLength(21);
    expect(byFamily("poetry")).toHaveLength(22);
    expect(byFamily("novel")).toHaveLength(20);
    expect(byFamily("journal")).toHaveLength(15);
    expect(byFamily("general")).toHaveLength(18);
  });

  it("covers 12+ music genres", () => {
    expect(byFamily("music").length).toBeGreaterThanOrEqual(12);
    for (const id of [
      "rap-hip-hop",
      "rnb-soul",
      "pop",
      "rock-metal-punk",
      "country",
      "folk-americana",
      "jazz",
      "blues",
      "edm-dance",
      "gospel",
      "musical-theatre-song",
      "singer-songwriter-indie",
      "latin-reggaeton",
      "k-pop",
      "afrobeat",
      // wave 11 additions
      "reggae-dub",
      "funk-disco",
      "flamenco",
      "bossa-nova-samba",
      "qawwali",
      "bluegrass-old-time",
      "opera-aria",
      "childrens-family-song",
    ]) {
      expect(pack(id).family).toBe("music");
      expect(pack(id).workspaces).toContain("song");
    }
  });

  it("covers screenplay, TV, and stage", () => {
    expect(byFamily("screen").length).toBeGreaterThanOrEqual(10);
    for (const id of [
      "screen-drama",
      "screen-comedy",
      "screen-horror",
      "screen-thriller",
      "screen-action",
      "screen-sci-fi-fantasy",
      "screen-romance",
      "screen-musical",
      "screen-animation",
      "tv-pilot",
      "tv-episode",
      "short-film",
      "documentary-voiceover",
      "stage-play",
      // wave 11 additions
      "screen-western",
      "screen-noir-crime",
      "screen-war",
      "screen-historical-biopic",
      "tv-sitcom",
      "tv-reality-format",
      "audio-drama-radio",
    ]) {
      expect(pack(id).family).toBe("screen");
      expect(pack(id).workspaces).toContain("screenplay");
    }
    // TV acts and stage acts/scenes are distinct scaffolds.
    expect(pack("tv-episode").structures[0].sections.map((s) => s.kind)).toContain("act");
    expect(pack("stage-play").structures.map((s) => s.id)).toEqual([
      "acts-and-scenes",
      "one-act",
    ]);
  });

  it("covers poetry, novel, journal, and general families", () => {
    expect(byFamily("poetry").length).toBeGreaterThanOrEqual(12);
    expect(byFamily("novel").length).toBeGreaterThanOrEqual(10);
    expect(byFamily("journal").length).toBeGreaterThanOrEqual(8);
    expect(byFamily("general").length).toBeGreaterThanOrEqual(10);
    for (const family of GENRE_PACK_FAMILIES) {
      expect(byFamily(family).length, family).toBeGreaterThan(0);
    }
    expect(pack("poetry-sonnet").workspaces).toContain("poem");
    expect(pack("novel-fantasy").workspaces).toContain("novel");
    expect(pack("journal-dream").workspaces).toContain("journal");
    expect(pack("general-essay").workspaces).toContain("general");
    // wave 11 additions, each in its family and home workspace
    const wave11: [string, GenrePack["family"], string][] = [
      ["poetry-epic-narrative", "poetry", "poem"],
      ["poetry-dramatic-monologue", "poetry", "poem"],
      ["poetry-ekphrastic", "poetry", "poem"],
      ["poetry-sijo", "poetry", "poem"],
      ["poetry-renga", "poetry", "poem"],
      ["poetry-dub", "poetry", "poem"],
      ["poetry-couplet", "poetry", "poem"],
      ["novel-dystopian", "novel", "novel"],
      ["novel-gothic", "novel", "novel"],
      ["novel-magical-realism", "novel", "novel"],
      ["novel-western", "novel", "novel"],
      ["novel-epistolary", "novel", "novel"],
      ["novel-graphic-novel", "novel", "novel"],
      ["novel-cozy-mystery", "novel", "novel"],
      ["journal-food-cooking", "journal", "journal"],
      ["journal-nature-observation", "journal", "journal"],
      ["journal-study-learning", "journal", "journal"],
      ["journal-work-career", "journal", "journal"],
      ["journal-money", "journal", "journal"],
      ["general-review-criticism", "general", "general"],
      ["general-how-to-tutorial", "general", "general"],
      ["general-proposal-grant", "general", "general"],
      ["general-ad-copy", "general", "general"],
      ["general-eulogy-tribute", "general", "general"],
      ["general-interview-qa", "general", "general"],
    ];
    for (const [id, family, workspace] of wave11) {
      expect(pack(id).family, id).toBe(family);
      expect(pack(id).workspaces, id).toContain(workspace);
    }
    // Cross-workspace wave 11 packs keep both homes.
    expect(pack("audio-drama-radio").workspaces).toEqual([
      "screenplay",
      "general",
    ]);
    expect(pack("poetry-dub").workspaces).toContain("song");
    expect(pack("general-eulogy-tribute").workspaces).toContain("journal");
  });

  it("has unique kebab ids and unique descriptions", () => {
    const ids = GENRE_PACKS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const descriptions = GENRE_PACKS.map((p) => p.description);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });
});

// ----------------------------------------------------------------- pack data

describe("pack data", () => {
  it("every pack validates against the lens registry", () => {
    for (const candidate of GENRE_PACKS) {
      expect(() => validateGenrePack(candidate), candidate.id).not.toThrow();
    }
  });

  it("every pack carries conventions, structures, and provenance", () => {
    for (const candidate of GENRE_PACKS) {
      expect(candidate.conventions.length, candidate.id).toBeGreaterThanOrEqual(2);
      expect(candidate.structures.length, candidate.id).toBeGreaterThanOrEqual(1);
      expect(candidate.description.length, candidate.id).toBeGreaterThan(40);
      expect(candidate.vocabulary.unit.trim(), candidate.id).not.toBe("");
      expect(candidate.tags.length, candidate.id).toBeGreaterThan(0);
      expect(candidate.provenance.licenseLane).toBe("original");
      expect(candidate.provenance.version).not.toBe("");
      for (const convention of candidate.conventions) {
        expect(convention.label.trim()).not.toBe("");
        expect(convention.description.length).toBeGreaterThan(20);
      }
    }
  });

  it("structures use contract section kinds with unique labels", () => {
    for (const candidate of GENRE_PACKS) {
      for (const structure of candidate.structures) {
        expect(structure.optional).toBe(true);
        expect(structure.deletable).toBe(true);
        expect(structure.sections.length).toBeGreaterThan(0);
        const labels = structure.sections.map((s) => s.label.toLowerCase());
        expect(new Set(labels).size, `${candidate.id}/${structure.id}`).toBe(labels.length);
        for (const section of structure.sections) {
          expect(SECTION_KINDS, `${candidate.id}: ${section.kind}`).toContain(section.kind);
          expect(section.purpose.trim()).not.toBe("");
        }
      }
    }
  });

  it("lens preselects reference real lenses, without duplicates", () => {
    for (const candidate of GENRE_PACKS) {
      expect(new Set(candidate.lensIds).size, candidate.id).toBe(candidate.lensIds.length);
      for (const lensId of candidate.lensIds) {
        expect(defaultRegistry.has(lensId), `${candidate.id} -> ${lensId}`).toBe(true);
        // Preselected lenses are still never default-on in shipped data.
        expect(defaultRegistry.get(lensId)?.defaultEnabled).toBe(false);
      }
    }
    // Spot-check the intended pairings.
    expect(pack("rap-hip-hop").lensIds).toContain("rap-flow");
    expect(pack("blues").lensIds).toContain("blues-form");
    expect(pack("poetry-sonnet").lensIds).toContain("sonnet-form");
    expect(pack("poetry-haiku-senryu").lensIds).toContain("haiku-form");
    expect(pack("latin-reggaeton").lensIds).toContain("latin-clave");
    // Competing grammar schools sit side by side, neither alone.
    expect(pack("general-essay").lensIds).toContain("descriptive-grammar");
    expect(pack("general-essay").lensIds).toContain("strunk-1918");
  });

  it("neutral and morning-pages packs preselect nothing", () => {
    expect(pack(NEUTRAL_GENRE_PACK_ID).lensIds).toEqual([]);
    expect(pack(NEUTRAL_GENRE_PACK_ID).workspaces).toHaveLength(6);
    expect(pack("journal-morning-pages").lensIds).toEqual([]);
  });

  it("shipped packs are frozen data", () => {
    for (const candidate of GENRE_PACKS) {
      expect(Object.isFrozen(candidate), candidate.id).toBe(true);
      expect(Object.isFrozen(candidate.conventions)).toBe(true);
      expect(Object.isFrozen(candidate.structures[0].sections)).toBe(true);
    }
  });
});

// ------------------------------------------------------- unbiased, never locks

describe("unbiased and never locking", () => {
  it("every pack is mixable and locks no tools", () => {
    for (const candidate of GENRE_PACKS) {
      expect(candidate.mixable, candidate.id).toBe(true);
      expect(candidate.locksTools, candidate.id).toBe(false);
    }
  });

  it("descriptions and conventions carry no ranking or mandate language", () => {
    const banned =
      /\b(best|superior|inferior|advanced|primitive|sophisticated|correct|incorrect|proper|authentic|must|should|required|forbidden|never|always)\b/i;
    for (const candidate of GENRE_PACKS) {
      const text = [
        candidate.label,
        candidate.description,
        ...candidate.conventions.flatMap((c) => [c.label, c.description]),
        ...candidate.structures.flatMap((s) => [
          s.label,
          s.description,
          ...s.sections.flatMap((section) => [section.label, section.purpose]),
        ]),
      ].join(" ");
      expect(banned.test(text), `${candidate.id}: ${text.match(banned)?.[0]}`).toBe(false);
    }
  });

  it("no pack is presented as a prerequisite for another", () => {
    // No ordering/rank fields exist on the data shape.
    for (const candidate of GENRE_PACKS) {
      expect(Object.keys(candidate)).not.toContain("rank");
      expect(Object.keys(candidate)).not.toContain("level");
      expect(Object.keys(candidate)).not.toContain("requires");
      expect(Object.keys(candidate)).not.toContain("unlocks");
    }
  });
});

// -------------------------------------------------------------------- mixing

describe("mixing packs", () => {
  it("mixes country + rap with sourced conventions and unioned lenses", () => {
    const mixed = mixGenrePacks(["country", "rap-hip-hop"]);
    expect(mixed.packIds).toEqual(["country", "rap-hip-hop"]);
    expect(mixed.families).toEqual(["music"]);
    expect(mixed.lensIds).toEqual([
      "country-story",
      "folk-ballad",
      "rap-flow",
      "descriptive-grammar",
      "classical-rhetoric",
    ]);
    expect(mixed.conventions.every((c) => ["country", "rap-hip-hop"].includes(c.packId))).toBe(true);
    expect(mixed.structures.map((s) => s.packId)).toContain("rap-hip-hop");
    expect(mixed.sectionKinds).toContain("hook");
    expect(mixed.sectionKinds).toContain("chorus");
    expect(mixed.vocabularyUnits).toEqual(["line", "bar"]);
    expect(mixed.mixable).toBe(true);
    expect(mixed.locksTools).toBe(false);
  });

  it("mixes across families and workspaces (horror comedy, stage musical)", () => {
    const horrorComedy = mixGenrePacks(["screen-horror", "screen-comedy"]);
    expect(horrorComedy.packIds).toHaveLength(2);
    expect(horrorComedy.workspaces).toEqual(["screenplay"]);

    const stageMusical = mixGenrePacks(["stage-play", "musical-theatre-song"]);
    expect(stageMusical.families).toEqual(["screen", "music"]);
    expect(stageMusical.workspaces).toEqual(["screenplay", "song"]);
    expect(stageMusical.lensIds).toContain("musical-theatre");
  });

  it("empty selection is a valid mix that withholds nothing", () => {
    const mixed = mixGenrePacks([]);
    expect(mixed.packIds).toEqual([]);
    expect(mixed.conventions).toEqual([]);
    expect(mixed.structures).toEqual([]);
    expect(mixed.lensIds).toEqual([]);
    expect(mixed.locksTools).toBe(false);
    expect(resolveGenreLensPreselect([])).toEqual([]);
    expect(resolveGenreLensPreselect([NEUTRAL_GENRE_PACK_ID])).toEqual([]);
  });

  it("duplicate ids collapse and unknown ids throw", () => {
    expect(mixGenrePacks(["pop", "pop"]).packIds).toEqual(["pop"]);
    expect(() => mixGenrePacks(["pop", "no-such-pack"])).toThrow(GenrePackError);
    expect(() => mixGenrePacks(["no-such-pack"])).toThrow(/no-such-pack/);
  });
});

// ------------------------------------------------------------- lens preselect

describe("lens preselect resolution", () => {
  it("unions preselects across packs in first-seen order", () => {
    expect(resolveGenreLensPreselect(["blues", "jazz"])).toEqual([
      "blues-form",
      "modal-harmony",
      "jazz-chord-scale",
      "tin-pan-alley",
    ]);
  });

  it("writer overrides win: disable, enable, and swap", () => {
    // A country song described through neo-Riemannian instead.
    expect(
      resolveGenreLensPreselect(["country"], {
        swap: [["country-story", "neo-riemannian"]],
        disable: ["folk-ballad"],
      }),
    ).toEqual(["neo-riemannian"]);
    // Any lens can be added to any pack.
    expect(
      resolveGenreLensPreselect(["journal-dream"], { enable: ["rap-flow"] }),
    ).toEqual(["descriptive-grammar", "rap-flow"]);
    // Disabling everything leaves a clean slate, not an error.
    expect(
      resolveGenreLensPreselect(["pop"], {
        disable: ["pop-hook", "functional-harmony"],
      }),
    ).toEqual([]);
  });

  it("unknown override lens ids fail loudly", () => {
    expect(() =>
      resolveGenreLensPreselect(["pop"], { enable: ["no-such-lens"] }),
    ).toThrow(GenrePackError);
    expect(() =>
      resolveGenreLensPreselect(["pop"], { swap: [["pop-hook", "no-such-lens"]] }),
    ).toThrow(/no-such-lens/);
  });
});

// ---------------------------------------------------------------- scaffolding

describe("instantiating structures", () => {
  it("returns fresh, optional, deletable sections with provenance", () => {
    const sections = instantiateStructure("rap-hip-hop");
    expect(sections.map((s) => s.label)).toContain("Hook");
    for (const section of sections) {
      expect(section.optional).toBe(true);
      expect(section.deletable).toBe(true);
      expect(section.sourcePackId).toBe("rap-hip-hop");
      expect(section.sourceStructureId).toBe("verse-hook");
      expect(SECTION_KINDS).toContain(section.kind);
    }
    // Mutating the scaffold never touches the pack.
    sections[0].label = "Renamed by writer";
    sections.splice(1, 1);
    expect(pack("rap-hip-hop").structures[0].sections[0].label).toBe("Intro");
    expect(instantiateStructure("rap-hip-hop")).toHaveLength(8);
  });

  it("alternate structures instantiate by id", () => {
    const through = instantiateStructure("rap-hip-hop", "through-written");
    expect(through.map((s) => s.kind)).toEqual(["verse", "verse", "verse", "outro"]);
    expect(through[0].repeatable).toBe(true);
    const octave = instantiateStructure("poetry-sonnet", "octave-sestet");
    expect(octave.map((s) => s.label)).toEqual(["Octave", "Sestet"]);
  });

  it("unknown pack or structure throws", () => {
    expect(() => instantiateStructure("no-such-pack")).toThrow(GenrePackError);
    expect(() => instantiateStructure("pop", "no-such-structure")).toThrow(
      /no-such-structure/,
    );
  });
});

// ------------------------------------------------------------------- registry

describe("registry", () => {
  it("lists, gets, and filters packs", () => {
    expect(defaultGenrePackRegistry.list()).toHaveLength(GENRE_PACKS.length);
    expect(defaultGenrePackRegistry.get("pop")?.label).toBe("Pop");
    expect(defaultGenrePackRegistry.get("nope")).toBeNull();
    expect(defaultGenrePackRegistry.has("tv-pilot")).toBe(true);
    expect(defaultGenrePackRegistry.byFamily("music")).toHaveLength(
      byFamily("music").length,
    );
    expect(
      defaultGenrePackRegistry.byWorkspace("journal").map((p) => p.id),
    ).toContain("journal-gratitude");
    expect(defaultGenrePackRegistry.byTag("refrain").map((p) => p.id)).toContain(
      "poetry-villanelle",
    );
    expect(defaultGenrePackRegistry.search("clave").map((p) => p.id)).toContain(
      "latin-reggaeton",
    );
    expect(defaultGenrePackRegistry.search("  ")).toHaveLength(GENRE_PACKS.length);
    expect(defaultGenrePackRegistry.search("zzzz-no-match")).toEqual([]);
  });

  it("register returns a new registry and leaves the original unchanged", () => {
    const custom: GenrePack = {
      ...pack("pop"),
      id: "writer-custom-pack",
      label: "Writer custom pack",
    };
    const next = defaultGenrePackRegistry.register(custom);
    expect(next.has("writer-custom-pack")).toBe(true);
    expect(defaultGenrePackRegistry.has("writer-custom-pack")).toBe(false);
    expect(mixGenrePacks(["writer-custom-pack"], next).packIds).toEqual([
      "writer-custom-pack",
    ]);
    // Replacing an existing id swaps the entry in the new registry only.
    const replaced = defaultGenrePackRegistry.register({
      ...pack("pop"),
      label: "Pop (writer variant)",
    });
    expect(replaced.get("pop")?.label).toBe("Pop (writer variant)");
    expect(defaultGenrePackRegistry.get("pop")?.label).toBe("Pop");
    expect(replaced.list()).toHaveLength(GENRE_PACKS.length);
  });

  it("duplicate pack ids in a registry throw", () => {
    expect(() => createGenrePackRegistry([pack("pop"), pack("pop")])).toThrow(
      /duplicate genre pack id "pop"/,
    );
  });
});

// ----------------------------------------------------------------- validation

describe("validation rejects broken packs", () => {
  const base = pack("pop");
  const broken = (patch: Partial<GenrePack>): GenrePack =>
    ({ ...base, ...patch }) as GenrePack;

  it("rejects locking or non-mixable packs", () => {
    expect(() => validateGenrePack(broken({ locksTools: true as never }))).toThrow(
      /locksTools must be false/,
    );
    expect(() => validateGenrePack(broken({ mixable: false as never }))).toThrow(
      /mixable must be true/,
    );
  });

  it("rejects unknown lens preselects and duplicates", () => {
    expect(() => validateGenrePack(broken({ lensIds: ["no-such-lens"] }))).toThrow(
      /not a known lens/,
    );
    expect(() =>
      validateGenrePack(broken({ lensIds: ["pop-hook", "pop-hook"] })),
    ).toThrow(/duplicate lens preselect/);
  });

  it("rejects empty conventions, structures, and workspaces", () => {
    expect(() => validateGenrePack(broken({ conventions: [] }))).toThrow(
      /convention is required/,
    );
    expect(() => validateGenrePack(broken({ structures: [] }))).toThrow(
      /structure is required/,
    );
    expect(() => validateGenrePack(broken({ workspaces: [] }))).toThrow(
      /workspace is required/,
    );
    expect(() => validateGenrePack(broken({ id: "Not Kebab" }))).toThrow(/kebab-case/);
  });

  it("rejects mandatory scaffolds and repeated section labels", () => {
    const mandatory = broken({
      structures: [
        { ...base.structures[0], optional: false as never },
      ],
    });
    expect(() => validateGenrePack(mandatory)).toThrow(/optional and deletable/);
    const repeated = broken({
      structures: [
        {
          ...base.structures[0],
          sections: [
            base.structures[0].sections[0],
            base.structures[0].sections[0],
          ],
        },
      ],
    });
    expect(() => validateGenrePack(repeated)).toThrow(/repeats section label/);
  });

  it("accepts a caller-supplied lens id set", () => {
    const custom = broken({ lensIds: ["writer-lens"] });
    expect(() => validateGenrePack(custom)).toThrow(/not a known lens/);
    expect(() => validateGenrePack(custom, ["writer-lens"])).not.toThrow();
    expect(() =>
      createGenrePackRegistry([custom], new Set(["writer-lens"])),
    ).not.toThrow();
  });
});
