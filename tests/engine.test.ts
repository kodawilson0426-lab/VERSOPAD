// Knowledge engine v1 tests (M11, plan §4 / detailed B14): music theory
// core, English prosody basics, unbiased lens registry, Why builder.
// Bias acceptance (§4.7) is first-class here: disabling a lens removes
// its flags, two lenses give two labeled descriptions with no winner,
// dialect/code-switch fixtures produce no error flags under any lens,
// and no lens is default-on anywhere.
import { describe, expect, it } from "vitest";
import {
  CHORD_QUALITIES,
  DEFAULT_LENS_IDS,
  FEET,
  FORM_TEMPLATES,
  GROOVE_PATTERNS,
  JUST_INTERVALS,
  LENSES,
  LENS_BUNDLES,
  PROGRESSIONS,
  SCALES,
  VERSE_FORMS,
  analyzeLineProsody,
  analyzeWithLens,
  analyzeWithLenses,
  applyPlr,
  barDurationMs,
  buildScale,
  buildWhy,
  capoShapeFor,
  capoSounding,
  centsForRatio,
  centsForSemitones,
  createLensRegistry,
  defaultRegistry,
  detectAlliteration,
  detectAnaphora,
  detectEpistrophe,
  diatonicChords,
  disableLens,
  enableLens,
  estimateSyllables,
  explainWhy,
  identifyChord,
  identifyMeter,
  intervalSemitones,
  matchesProgression,
  modeIntervals,
  nashvilleNumber,
  parseChordSymbol,
  parseMeter,
  parseNote,
  parseRomanNumeral,
  pitchClassName,
  plrNeighbors,
  plrRelation,
  realizeProgression,
  realizeRoman,
  resolveBundle,
  romanForChord,
  schemeFromKeys,
  schemeFromLines,
  scansionMarks,
  subdivisionGrid,
  swapLens,
  toggleLens,
  transposeChordSymbol,
  triadName,
  validateLens,
  type EngineInput,
  type Lens,
} from "../src/engine";

// ------------------------------------------------------------------- pitch

describe("pitch and intervals", () => {
  it("parses notes with accidentals and octaves", () => {
    expect(parseNote("C4")?.midi).toBe(60);
    expect(parseNote("Bb3")?.pitchClass).toBe(10);
    expect(parseNote("F#")?.pitchClass).toBe(6);
    expect(parseNote("E#4")?.pitchClass).toBe(5);
    expect(parseNote("H")).toBeNull();
    expect(parseNote("")).toBeNull();
  });

  it("names pitch classes sharp or flat", () => {
    expect(pitchClassName(1)).toBe("C#");
    expect(pitchClassName(1, "flat")).toBe("Db");
    expect(pitchClassName(-1)).toBe("B");
  });

  it("measures intervals and cents, equal-tempered and just", () => {
    expect(intervalSemitones(0, 7)).toBe(7);
    expect(intervalSemitones(7, 0)).toBe(5);
    expect(centsForSemitones(7)).toBe(700);
    expect(centsForRatio(3, 2)).toBeCloseTo(701.96, 1);
    expect(centsForRatio(2, 1)).toBeCloseTo(1200, 6);
    const fifth = JUST_INTERVALS.find((i) => i.name.includes("fifth"));
    expect(fifth?.nearestSemitones).toBe(7);
    expect(fifth?.cents).toBeGreaterThan(700); // just fifth is wider than 12-TET
  });
});

// ------------------------------------------------------------------ scales

describe("scales and modes", () => {
  it("spells seven-note scales with successive letters", () => {
    expect(buildScale("C", "major")?.map((n) => n.name)).toEqual([
      "C", "D", "E", "F", "G", "A", "B",
    ]);
    expect(buildScale("F#", "major")?.map((n) => n.name)).toEqual([
      "F#", "G#", "A#", "B", "C#", "D#", "E#",
    ]);
    expect(buildScale("Eb", "major")?.map((n) => n.name)).toEqual([
      "Eb", "F", "G", "Ab", "Bb", "C", "D",
    ]);
    expect(buildScale("A", "natural-minor")?.map((n) => n.name)).toEqual([
      "A", "B", "C", "D", "E", "F", "G",
    ]);
  });

  it("modes are rotations of the parent collection", () => {
    expect(modeIntervals("major", 2)).toEqual([0, 2, 3, 5, 7, 9, 10]); // Dorian
    expect(modeIntervals("major", 5)).toEqual([0, 2, 4, 5, 7, 9, 10]); // Mixolydian
    expect(modeIntervals("major", 6)).toEqual([0, 2, 3, 5, 7, 8, 10]); // Aeolian
    const dorianPcs = buildScale("D", "dorian")!.map((n) => n.pitchClass);
    const majorPcs = buildScale("C", "major")!.map((n) => n.pitchClass);
    expect([...dorianPcs].sort((a, b) => Number(a) - Number(b))).toEqual(
      [...majorPcs].sort((a, b) => Number(a) - Number(b)),
    );
  });

  it("cents frameworks are honest about piano keys and approximation", () => {
    const rast = buildScale("C", "maqam-rast");
    expect(rast?.[2].cents).toBe(350); // neutral third
    expect(rast?.[2].pitchClass).toBeNull(); // does not exist on a piano
    const slendro = SCALES.find((s) => s.id === "gamelan-slendro");
    expect(slendro?.approximation).toBe(true);
    expect(slendro?.provenance.note).toContain("approximation");
    expect(buildScale("C", "no-such-scale")).toBeNull();
    expect(buildScale("H", "major")).toBeNull();
  });

  it("every scale carries era/region/genre tags and provenance", () => {
    for (const s of SCALES) {
      expect(s.era.length, s.id).toBeGreaterThan(0);
      expect(s.region.length, s.id).toBeGreaterThan(0);
      expect(s.genreTags.length, s.id).toBeGreaterThan(0);
      expect(s.provenance.source.length, s.id).toBeGreaterThan(0);
    }
    // Western tonality is one system among many, not the whole table.
    const families = new Set(SCALES.map((s) => s.family));
    expect(families.has("maqam")).toBe(true);
    expect(families.has("gamelan")).toBe(true);
    expect(families.has("raga")).toBe(true);
  });
});

// ------------------------------------------------------------------ chords

describe("chords", () => {
  it("parses chord symbols incl. slash bass and long suffixes", () => {
    expect(parseChordSymbol("Am7")?.pitchClasses).toEqual([9, 0, 4, 7]);
    expect(parseChordSymbol("F#maj7")?.root).toBe("F#");
    expect(parseChordSymbol("Bb7")?.rootPc).toBe(10);
    expect(parseChordSymbol("C/E")?.bass).toBe("E");
    expect(parseChordSymbol("G5")?.quality.id).toBe("power");
    expect(parseChordSymbol("Ebm7b5")?.quality.id).toBe("half-diminished7");
    expect(parseChordSymbol("H7")).toBeNull();
    expect(parseChordSymbol("Cblah")).toBeNull();
  });

  it("identifies pitch-class sets and inversions", () => {
    expect(identifyChord([0, 4, 7])?.chord.symbol).toBe("C");
    const firstInversion = identifyChord([4, 7, 0]);
    expect(firstInversion?.chord.symbol).toBe("C");
    expect(firstInversion?.inversion).toBe(1);
    expect(identifyChord([9, 0, 4])?.chord.symbol).toBe("Am");
    expect(identifyChord([0])).toBeNull();
  });

  it("transposes and does capo math both ways", () => {
    expect(transposeChordSymbol("Am7", 2)).toBe("Bm7");
    expect(transposeChordSymbol("C/E", -2, "flat")).toBe("Bb/D");
    expect(capoSounding("G", 2)).toBe("A");
    expect(capoShapeFor("A", 2)).toBe("G");
    expect(capoShapeFor("A", 99)).toBeNull();
  });

  it("diatonic chords spell correctly in major and minor", () => {
    expect(diatonicChords("C")?.map((d) => d.chord.symbol)).toEqual([
      "C", "Dm", "Em", "F", "G", "Am", "Bdim",
    ]);
    expect(diatonicChords("F")?.map((d) => d.chord.symbol)).toContain("Bb");
    expect(diatonicChords("A", "natural-minor")?.map((d) => d.roman)).toEqual([
      "i", "iidim", "III", "iv", "v", "VI", "VII",
    ]);
    expect(diatonicChords("C", "major", true)?.map((d) => d.chord.symbol)).toEqual([
      "Cmaj7", "Dm7", "Em7", "Fmaj7", "G7", "Am7", "Bm7b5",
    ]);
  });
});

// ------------------------------------------------------- roman/progressions

describe("roman numerals and progressions", () => {
  it("parses and realizes roman numerals", () => {
    expect(parseRomanNumeral("ii7")?.qualityId).toBe("minor7");
    expect(parseRomanNumeral("bVII")?.alteration).toBe(-1);
    expect(parseRomanNumeral("banana")).toBeNull();
    expect(realizeRoman("V7", "C")?.symbol).toBe("G7");
    expect(realizeRoman("bVII", "C")?.symbol).toBe("Bb");
    expect(realizeRoman("ii", "Eb")?.symbol).toBe("Fm");
  });

  it("describes chords as roman numerals, borrowed included", () => {
    expect(romanForChord("Dm7", "C")).toBe("ii7");
    expect(romanForChord("Bb", "C")).toBe("bVII");
    expect(romanForChord("Am", "C")).toBe("vi");
    expect(nashvilleNumber("Dm", "C")).toBe("2-");
    expect(nashvilleNumber("G", "C")).toBe("5");
  });

  it("realizes named progressions by tradition", () => {
    expect(realizeProgression("ii-v-i", "C")?.map((c) => c.symbol)).toEqual([
      "Dm7", "G7", "Cmaj7",
    ]);
    expect(realizeProgression("andalusian", "A")?.map((c) => c.symbol)).toEqual([
      "Am", "G", "F", "E",
    ]);
    expect(realizeProgression("i-v-vi-iv", "G")?.map((c) => c.symbol)).toEqual([
      "G", "D", "Em", "C",
    ]);
    for (const p of PROGRESSIONS) {
      expect(p.tradition.length, p.id).toBeGreaterThan(0);
      expect(p.genreTags.length, p.id).toBeGreaterThan(0);
    }
  });

  it("matches progressions as loops, any rotation", () => {
    expect(matchesProgression(["C", "G", "Am", "F"], "i-v-vi-iv", "C")).toBe(true);
    expect(matchesProgression(["Am", "F", "C", "G"], "i-v-vi-iv", "C")).toBe(true);
    expect(matchesProgression(["C", "F", "G"], "i-v-vi-iv", "C")).toBe(false);
    const blues = realizeProgression("twelve-bar-blues", "E")!.map((c) => c.symbol);
    expect(matchesProgression(blues, "twelve-bar-blues", "E")).toBe(true);
    // A fragment cannot claim the full 12-bar form.
    expect(matchesProgression(blues.slice(0, 4), "twelve-bar-blues", "E")).toBe(false);
  });
});

// --------------------------------------------------------------------- PLR

describe("neo-Riemannian PLR", () => {
  it("P, L, R are involutions on every triad", () => {
    for (let rootPc = 0; rootPc < 12; rootPc++) {
      for (const quality of ["major", "minor"] as const) {
        for (const t of ["P", "L", "R"] as const) {
          const once = applyPlr({ rootPc, quality }, t);
          expect(applyPlr(once, t)).toEqual({ rootPc, quality });
        }
      }
    }
  });

  it("neighbors share two common tones", () => {
    const cMajor = { rootPc: 0, quality: "major" as const };
    const neighbors = plrNeighbors(cMajor);
    expect(triadName(neighbors.P)).toBe("Cm");
    expect(triadName(neighbors.L)).toBe("Em");
    expect(triadName(neighbors.R)).toBe("Am");
    expect(plrRelation(cMajor, neighbors.R)).toBe("R");
    expect(plrRelation(cMajor, { rootPc: 2, quality: "major" })).toBeNull();
  });
});

// ------------------------------------------------------------- meter/groove

describe("meter and groove", () => {
  it("classifies simple, compound, and additive meters", () => {
    expect(parseMeter("4/4")?.kind).toBe("simple");
    expect(parseMeter("6/8")?.kind).toBe("compound");
    expect(parseMeter("6/8")?.grouping).toEqual([3, 3]);
    expect(parseMeter("7/8")?.kind).toBe("additive");
    expect(parseMeter("7/8")?.grouping).toEqual([2, 2, 3]);
    expect(parseMeter("banana")).toBeNull();
  });

  it("bar duration and swing grids", () => {
    expect(barDurationMs(120, "4/4")).toBe(2000);
    expect(barDurationMs(90, "3/4")).toBeCloseTo(2000, 6);
    expect(subdivisionGrid("4/4", 2, 0.5)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    const swung = subdivisionGrid("4/4", 2, 2 / 3)!;
    expect(swung[1]).toBeCloseTo(2 / 3, 6);
  });

  it("groove patterns carry tradition tags (clave, tresillo, tala, aksak)", () => {
    const ids = GROOVE_PATTERNS.map((g) => g.id);
    expect(ids).toContain("son-clave-3-2");
    expect(ids).toContain("tresillo");
    expect(ids).toContain("adi-tala");
    for (const g of GROOVE_PATTERNS) expect(g.tradition.length).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------- prosody

describe("English prosody basics", () => {
  it("identifies iambic pentameter and labels free verse honestly", () => {
    const best = identifyMeter("0101010101")[0];
    expect(best.label).toBe("iambic pentameter");
    expect(best.fit).toBe(1);
    expect(identifyMeter("10101010")[0].label).toBe("trochaic tetrameter");
    const irregular = identifyMeter("11001010011")[0];
    expect(irregular.fit).toBeLessThan(0.85);
    expect(scansionMarks("0101")).toBe("˘ ´ ˘ ´");
  });

  it("syllable estimates are labeled estimated", () => {
    expect(estimateSyllables("cat")).toBe(1);
    expect(estimateSyllables("table")).toBe(2);
    expect(estimateSyllables("beautiful")).toBe(3);
    const line = analyzeLineProsody("the night is falling");
    expect(line.estimated).toBe(true);
    expect(line.endWord).toBe("falling");
  });

  it("scheme letters from keys and from spelling estimate", () => {
    expect(schemeFromKeys(["a", "b", "c", "b"])).toBe("ABCB");
    expect(schemeFromKeys(["x", "x", "y", "y"])).toBe("AABB");
    const spelled = schemeFromLines([
      "walking through the night",
      "chasing down the light",
      "heart full of pain",
      "dancing in the rain",
    ]);
    expect(spelled.scheme).toBe("AABB");
    expect(spelled.estimated).toBe(true);
  });

  it("forms and figures are data with traditions", () => {
    expect(VERSE_FORMS.map((f) => f.id)).toContain("ghazal");
    expect(VERSE_FORMS.map((f) => f.id)).toContain("free-verse");
    expect(FEET.map((f) => f.id)).toContain("anapest");
    const lines = ["we rise in the morning", "we rise in the night", "we fall"];
    expect(detectAnaphora(lines)[0].lines).toEqual([0, 1, 2]);
    expect(detectEpistrophe(["hold the light", "keep the light"])[0].text).toBe("light");
    expect(detectAlliteration(["wild winds whisper west"])).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- registry

describe("lens registry (unbiased, data-only)", () => {
  it("ships genre, era, theory, and form lenses", () => {
    const categories = new Set(LENSES.map((l) => l.category));
    expect(categories).toEqual(new Set(["genre", "era", "theory", "form"]));
    expect(defaultRegistry.byCategory("genre").length).toBeGreaterThanOrEqual(8);
    expect(defaultRegistry.byCategory("era").length).toBeGreaterThanOrEqual(4);
    expect(defaultRegistry.byCategory("theory").length).toBeGreaterThanOrEqual(8);
    expect(defaultRegistry.byWorkspace("song").length).toBeGreaterThan(10);
    expect(defaultRegistry.byGenreTag("rap").map((l) => l.id)).toContain("rap-flow");
  });

  it("competing schools sit side by side", () => {
    const ids = LENSES.map((l) => l.id);
    for (const id of [
      "functional-harmony", "modal-harmony", "neo-riemannian",
      "species-counterpoint", "rock-power-chord",
      "descriptive-grammar", "strunk-1918",
      "boom-bap-era", "triplet-flow-era",
    ]) {
      expect(ids, id).toContain(id);
    }
  });

  it("wave 11 expansion pins: 42 lenses, +12 across all four categories", () => {
    // Pinned exactly so the shipped count cannot drift silently;
    // update this pin deliberately when lenses are added or removed.
    expect(LENSES).toHaveLength(42);
    const ids = LENSES.map((l) => l.id);
    expect(new Set(ids).size).toBe(42);
    for (const id of [
      "flamenco-andalusian", "metal-phrygian-riff", "hymn-plagal",
      "disco-era", "doo-wop-era", "impressionist-whole-tone",
      "pentatonic-systems", "gamelan-tuning", "accentual-prosody",
      "tanka-form", "petrarchan-sonnet", "ghazal-form",
    ]) {
      expect(ids, id).toContain(id);
      const lens = defaultRegistry.get(id)!;
      expect(lens.defaultEnabled, id).toBe(false);
      expect(lens.assumptions.length, id).toBeGreaterThan(0);
      expect(lens.limits.length, id).toBeGreaterThan(0);
      expect(lens.rules.length, id).toBeGreaterThan(0);
    }
    // Three new lenses per category keeps the expansion even-handed.
    for (const category of ["genre", "era", "theory", "form"] as const) {
      const added = [
        "flamenco-andalusian", "metal-phrygian-riff", "hymn-plagal",
        "disco-era", "doo-wop-era", "impressionist-whole-tone",
        "pentatonic-systems", "gamelan-tuning", "accentual-prosody",
        "tanka-form", "petrarchan-sonnet", "ghazal-form",
      ].filter((id) => defaultRegistry.get(id)!.category === category);
      expect(added, category).toHaveLength(3);
    }
  });

  it("no lens is default-on in any workspace (§4.7)", () => {
    expect(DEFAULT_LENS_IDS).toEqual([]);
    for (const lens of LENSES) expect(lens.defaultEnabled).toBe(false);
    // Neutral bundle preselects nothing; bundles are explicit acts.
    expect(resolveBundle("neutral")).toEqual([]);
    expect(resolveBundle("rap")).toContain("rap-flow");
  });

  it("validates lens data and rejects gaps", () => {
    for (const lens of LENSES) expect(() => validateLens(lens)).not.toThrow();
    const base = LENSES[0];
    expect(() => validateLens({ ...base, tradition: "" })).toThrow(/tradition/);
    expect(() => validateLens({ ...base, rules: [] })).toThrow(/rule/);
    expect(() =>
      validateLens({ ...base, defaultEnabled: true as unknown as false }),
    ).toThrow(/default-on/);
    expect(() => createLensRegistry([base, base])).toThrow(/duplicate/);
  });

  it("custom lenses register immutably and analyze as data", () => {
    const custom: Lens = {
      id: "my-couplet-lens",
      name: "My couplet lens",
      category: "form",
      layer: "E-L3",
      tradition: "writer's own couplet practice",
      era: "present",
      genreTags: ["rap"],
      workspaces: ["song"],
      description: "Writer-defined lens, shared as data.",
      assumptions: [],
      limits: [],
      rules: [
        {
          id: "couplets",
          kind: "rhyme-scheme-pattern",
          label: "Couplets",
          note: "Paired end-rhymes.",
          params: { scheme: "AABB" },
        },
      ],
      provenance: {
        source: "writer-authored lens data",
        licenseLane: "original",
        version: "user-1",
      },
      defaultEnabled: false,
    };
    const registry = defaultRegistry.register(custom);
    expect(defaultRegistry.has("my-couplet-lens")).toBe(false); // original unchanged
    const description = analyzeWithLens(
      { lines: ["a", "b"], rhymeKeys: ["x", "x"] },
      "my-couplet-lens",
      registry,
    );
    expect(description.tradition).toBe("writer's own couplet practice");
    expect(description.flags.length).toBeGreaterThan(0);
  });

  it("selection helpers: enable, disable, toggle, swap, bundle overrides", () => {
    let selection = resolveBundle("pop");
    expect(selection).toContain("pop-hook");
    selection = swapLens(selection, "functional-harmony", "neo-riemannian");
    expect(selection).toContain("neo-riemannian");
    expect(selection).not.toContain("functional-harmony");
    selection = disableLens(selection, "pop-hook");
    expect(selection).not.toContain("pop-hook");
    selection = toggleLens(selection, "rap-flow");
    expect(selection).toContain("rap-flow");
    expect(enableLens(selection, "rap-flow")).toBe(selection);
    const overridden = resolveBundle("country", {
      disable: ["folk-ballad"],
      enable: ["neo-riemannian"], // country song + neo-Riemannian (§4.4)
    });
    expect(overridden).toEqual(["country-story", "neo-riemannian"]);
  });

  it("bundles reference only real lenses and carry provenance", () => {
    for (const bundle of LENS_BUNDLES) {
      for (const id of bundle.lensIds) expect(defaultRegistry.has(id), id).toBe(true);
      expect(bundle.provenance.licenseLane).toBe("original");
    }
  });
});

// --------------------------------------------------------------------- why

describe("Why inspector builder", () => {
  it("every explanation carries tradition, limits, off switch, provenance", () => {
    const lens = defaultRegistry.get("rap-flow")!;
    const why = buildWhy({
      lens,
      rule: lens.rules[0],
      observation: "Density is high here.",
      estimated: true,
      confidence: 0.8,
    });
    expect(why.tradition).toBe(lens.tradition);
    expect(why.assumptions.length).toBeGreaterThan(0);
    expect(why.limits.length).toBeGreaterThan(0);
    expect(why.howToDisable).toContain("Rap flow");
    expect(why.provenance.licenseLane).toBe("original");
    const rendered = explainWhy(why).join("\n");
    expect(rendered).toContain("tradition:");
    expect(rendered).toContain("estimate");
    expect(rendered).toContain("Disable");
  });
});

// ------------------------------------------------------------- bias tests

const RICH_INPUT: EngineInput = {
  lines: [
    "we rise through the night",
    "we rise through the light",
    "he be working every day",
    "y'all know the barrio heart",
  ],
  sectionLabels: ["verse", "chorus", "verse", "chorus", "bridge", "chorus"],
  title: "night",
  chords: ["Dm7", "G7", "Cmaj7", "C", "D"],
  key: { tonic: "C" },
  meter: "4/4",
  stressPatterns: ["0101010101"],
  rhymeKeys: ["ight", "ight", "ay", "art"],
  onsets: [0, 1.5, 3, 5, 6],
};

describe("bias acceptance (§4.7)", () => {
  it("disabling a lens removes its flags entirely", () => {
    const input: EngineInput = { chords: ["C", "D"], key: { tonic: "C" } };
    const both = analyzeWithLenses(input, ["species-counterpoint", "rock-power-chord"]);
    expect(both.flatMap((d) => d.flags).length).toBeGreaterThan(0);
    const selection = disableLens(
      ["species-counterpoint", "rock-power-chord"],
      "species-counterpoint",
    );
    const after = analyzeWithLenses(input, selection);
    expect(after).toHaveLength(1);
    expect(after[0].lensId).toBe("rock-power-chord");
    expect(
      after.flatMap((d) => d.flags).some((f) => f.lensId === "species-counterpoint"),
    ).toBe(false);
    // Empty selection (neutral default) describes nothing.
    expect(analyzeWithLenses(input, DEFAULT_LENS_IDS)).toEqual([]);
  });

  it("same input under two lenses = two labeled descriptions, no winner", () => {
    const input: EngineInput = { chords: ["C", "D"], key: { tonic: "C" } };
    const [species, rock] = analyzeWithLenses(input, [
      "species-counterpoint",
      "rock-power-chord",
    ]);
    expect(species.tradition).toContain("species counterpoint");
    expect(rock.tradition).toContain("rock");
    expect(species.flags[0].message).toContain("set aside");
    expect(rock.flags[0].message).toContain("idiomatic");
    // No ranking surface exists on a description.
    for (const description of [species, rock]) {
      expect(Object.keys(description)).not.toContain("score");
      expect(Object.keys(description)).not.toContain("rank");
      expect(Object.keys(description)).not.toContain("grade");
    }
  });

  it("dialect and code-switch fixtures produce no error flags under any lens", () => {
    const dialectInput: EngineInput = {
      lines: [
        "he be working when the sun come up",
        "ain't nobody gonna tell us nothing",
        "y'all finna hear mi gente in the barrio",
        "she be singing corazón over the noche",
      ],
      chords: ["Am", "F", "C", "G"],
      key: { tonic: "C" },
      sectionLabels: ["verse", "chorus"],
    };
    const descriptions = analyzeWithLenses(
      dialectInput,
      LENSES.map((l) => l.id),
    );
    const allFlags = descriptions.flatMap((d) => d.flags);
    expect(allFlags.length).toBeGreaterThan(0);
    for (const flag of allFlags) {
      expect(["observation", "convention-note", "variety-note"]).toContain(flag.kind);
      expect(flag.message).not.toMatch(
        /\b(error|wrong|incorrect|bad grammar|grammar mistake|fix this)\b/i,
      );
      expect(flag.tradition.length).toBeGreaterThan(0);
    }
    // Descriptive lens names the features as systematic variety features.
    const descriptive = descriptions.find((d) => d.lensId === "descriptive-grammar")!;
    expect(descriptive.flags.some((f) => f.kind === "variety-note")).toBe(true);
    expect(
      descriptive.flags.some((f) => f.message.includes("habitual")),
    ).toBe(true);
    // Prescriptive lens does not flag dialect features either.
    const strunk = descriptions.find((d) => d.lensId === "strunk-1918")!;
    expect(
      strunk.flags.some((f) => /ain't|y'all|habitual/i.test(f.message)),
    ).toBe(false);
  });

  it("every flag from every lens names its tradition and carries a Why", () => {
    const descriptions = analyzeWithLenses(RICH_INPUT, LENSES.map((l) => l.id));
    let flagCount = 0;
    for (const description of descriptions) {
      const lens = defaultRegistry.get(description.lensId)!;
      for (const flag of description.flags) {
        flagCount++;
        expect(flag.tradition).toBe(lens.tradition);
        expect(flag.why.tradition).toBe(lens.tradition);
        expect(flag.why.lensName).toBe(lens.name);
        expect(flag.why.howToDisable).toContain(lens.name);
        expect(flag.why.provenance.source.length).toBeGreaterThan(0);
        expect(flag.why.provenance.version.length).toBeGreaterThan(0);
        expect(flag.why.confidence).toBeGreaterThanOrEqual(0);
        expect(flag.why.confidence).toBeLessThanOrEqual(1);
        expect(flag.message).not.toMatch(/\b(error|wrong|incorrect)\b/i);
      }
    }
    expect(flagCount).toBeGreaterThan(40);
  });

  it("unknown lens is unavailable with a reason, never fake flags", () => {
    const description = analyzeWithLens(RICH_INPUT, "lens-from-the-future");
    expect(description.status).toBe("unavailable");
    expect(description.unavailableReason).toContain("not in this build");
    expect(description.flags).toEqual([]);
  });

  it("missing key/stress input yields honest notes, not guesses", () => {
    const noKey = analyzeWithLens({ chords: ["C", "G"] }, "functional-harmony");
    expect(noKey.flags).toEqual([]);
    expect(noKey.notes.join(" ")).toContain("key");
    const noStress = analyzeWithLens(
      { lines: ["some line here"] },
      "accentual-syllabic-prosody",
    );
    expect(noStress.flags).toEqual([]);
    expect(noStress.notes.join(" ")).toContain("stress pattern");
  });
});

// --------------------------------------------------------- analyzer behavior

describe("analyzer behavior by lens", () => {
  it("jazz lens labels ii–V–I and guide tones with its tradition", () => {
    const description = analyzeWithLens(
      { chords: ["Dm7", "G7", "Cmaj7"], key: { tonic: "C" } },
      "jazz-chord-scale",
    );
    expect(description.flags.some((f) => f.message.includes("ii–V–I"))).toBe(true);
    expect(description.flags.some((f) => f.message.includes("guide tones"))).toBe(true);
    expect(description.tradition).toContain("jazz");
  });

  it("functional lens hears cadences; neo-Riemannian hears PLR steps", () => {
    const functional = analyzeWithLens(
      { chords: ["G7", "C"], key: { tonic: "C" } },
      "functional-harmony",
    );
    expect(functional.flags[0].message).toContain("authentic cadence");
    const plr = analyzeWithLens({ chords: ["C", "Am", "F"] }, "neo-riemannian");
    expect(plr.flags.some((f) => f.message.includes("R transform"))).toBe(true);
  });

  it("form, hook, and call-response lenses read section labels", () => {
    const pop = analyzeWithLens(RICH_INPUT, "pop-hook");
    expect(pop.flags.some((f) => f.message.includes("architecture"))).toBe(true);
    expect(pop.flags.some((f) => f.message.includes("title"))).toBe(true);
    const gospel = analyzeWithLens(
      { sectionLabels: ["call", "response", "call", "response"] },
      "gospel-vamp",
    );
    expect(gospel.flags.some((f) => f.message.includes("call and response"))).toBe(true);
  });

  it("haiku and sonnet form lenses describe against the form", () => {
    const haiku = analyzeWithLens(
      { lines: ["old pond in stillness", "a frog jumps into the pond", "splash silence again"] },
      "haiku-form",
    );
    expect(haiku.flags).toHaveLength(3);
    expect(haiku.flags.every((f) => f.why.estimated)).toBe(true);
    const sonnet = analyzeWithLens(
      {
        lines: Array.from({ length: 14 }, (_, i) => `line ${i + 1}`),
        rhymeKeys: ["a", "b", "a", "b", "c", "d", "c", "d", "e", "f", "e", "f", "g", "g"],
        stressPatterns: ["0101010101"],
      },
      "sonnet-form",
    );
    expect(sonnet.flags.some((f) => f.message.includes("ABABCDCDEFEFGG"))).toBe(true);
    expect(sonnet.flags.some((f) => f.message.includes("iambic pentameter"))).toBe(true);
  });

  it("clave lens matches onsets against the cycle", () => {
    const description = analyzeWithLens(
      { onsets: [0, 1.5, 3, 5, 6] },
      "latin-clave",
    );
    expect(description.flags[0].message).toContain("5 of 5");
  });

  it("analysis is deterministic", () => {
    const first = analyzeWithLenses(RICH_INPUT, ["rap-flow", "functional-harmony"]);
    const second = analyzeWithLenses(RICH_INPUT, ["rap-flow", "functional-harmony"]);
    expect(second).toEqual(first);
  });
});

// ------------------------------------------------------------- provenance

describe("provenance and license lanes (§4.5/§4.14)", () => {
  it("100% of shipped data rows carry provenance in a clean lane", () => {
    const rows = [
      ...SCALES,
      ...CHORD_QUALITIES,
      ...PROGRESSIONS,
      ...GROOVE_PATTERNS,
      ...FORM_TEMPLATES,
      ...VERSE_FORMS,
      ...FEET,
      ...LENSES,
      ...LENS_BUNDLES,
    ];
    expect(rows.length).toBeGreaterThan(100);
    for (const row of rows) {
      expect(row.provenance.source.length).toBeGreaterThan(0);
      expect(row.provenance.version.length).toBeGreaterThan(0);
      expect(["original", "public-domain-facts", "open-license"]).toContain(
        row.provenance.licenseLane,
      );
    }
  });

  it("lens copy contains no graded or ranked language", () => {
    for (const lens of LENSES) {
      const copy = `${lens.name} ${lens.description} ${lens.rules.map((r) => r.note).join(" ")}`;
      expect(copy, lens.id).not.toMatch(
        /\b(superior|inferior|more advanced|the correct way|proper music|real music)\b/i,
      );
    }
  });
});
