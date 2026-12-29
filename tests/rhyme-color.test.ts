// M11 rhyme color-coding engine (src/editor/rhymeColor.ts) — plan §2 /
// detailed B2–B3 acceptance: grayscale reconstruction (letter+pattern
// unique per family), numeric contrast per slot on both themes with
// no rounding up, family stability across edits, 7-family cap with
// dimming, slot recycling only after ≥8 lines absent, dominant family
// pinned to the amber slot, perfect/slant intensity with the 3:1
// effective-contrast floor, tail-only ranges, ABAB-family scheme
// detection, and the density heatmap (slant = 0.5, 5 steps, >60%
// guardrail).
import { describe, expect, it } from "vitest";
import {
  CONTRAST_FLOOR_NON_TEXT,
  CONTRAST_FLOOR_TEXT,
  HEAT_RAMPS,
  KIND_INTENSITY,
  MAX_RHYME_FAMILIES,
  MONO_AMBER,
  OKABE_ITO,
  RHYME_BACKGROUNDS,
  RHYME_PALETTES,
  RHYME_PATTERNS,
  TOL_MUTED,
  adjustForContrast,
  alphaFloorForContrast,
  assignAcrossSections,
  assignFamilies,
  auditPalette,
  blendHex,
  buildLegend,
  classifyScheme,
  contrastRatio,
  densityHeatmap,
  densityStep,
  densityWeight,
  detectScheme,
  dominantFamilyId,
  heatColor,
  lineDensity,
  meetsContrast,
  paletteSlots,
  parseHex,
  relativeLuminance,
  resolveSpanStyle,
  rhymeCssVariables,
  schemeChip,
  schemeLetter,
  tailRangeFor,
  type RhymeSpanInput,
} from "../src/editor/rhymeColor";

const end = (
  line: number,
  familyId: string,
  extra: Partial<RhymeSpanInput> = {},
): RhymeSpanInput => ({
  line,
  startChar: 10,
  endChar: 14,
  familyId,
  kind: "perfect",
  position: "end",
  ...extra,
});

/** ABAB section: night/light family "ight", day/way family "ay". */
const abab: RhymeSpanInput[] = [
  end(0, "ight", { word: "night" }),
  end(1, "ay", { word: "day" }),
  end(2, "ight", { word: "light" }),
  end(3, "ay", { word: "way" }),
];

describe("color math", () => {
  it("parses short and long hex, rejects garbage", () => {
    expect(parseHex("#E69F00")).toEqual({ r: 230, g: 159, b: 0 });
    expect(parseHex("#abc")).toEqual({ r: 170, g: 187, b: 204 });
    expect(() => parseHex("orange")).toThrow();
    expect(() => parseHex("#12345")).toThrow();
  });

  it("luminance and contrast match WCAG reference values", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 10);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 10);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 10);
    expect(contrastRatio("#E69F00", "#E69F00")).toBe(1);
  });

  it("meetsContrast never rounds up", () => {
    // A pair just under 4.5 must fail even though it rounds to 4.5.
    const ratio = contrastRatio("#777777", "#FFFFFF"); // ≈4.48
    expect(ratio).toBeLessThan(4.5);
    expect(ratio).toBeGreaterThan(4.45);
    expect(meetsContrast("#777777", "#FFFFFF", CONTRAST_FLOOR_TEXT)).toBe(false);
    expect(meetsContrast("#767676", "#FFFFFF", CONTRAST_FLOOR_TEXT)).toBe(true);
  });

  it("blendHex interpolates and clamps", () => {
    expect(blendHex("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(blendHex("#000000", "#FFFFFF", 2)).toBe("#FFFFFF");
    expect(blendHex("#000000", "#FFFFFF", -1)).toBe("#000000");
  });

  it("adjustForContrast fixes raw Okabe–Ito yellow on paper, hue kept", () => {
    const bgs = Object.values(RHYME_BACKGROUNDS.light);
    expect(contrastRatio("#F0E442", RHYME_BACKGROUNDS.light.bg)).toBeLessThan(1.5);
    const adjusted = adjustForContrast("#F0E442", bgs);
    for (const bg of bgs) {
      expect(contrastRatio(adjusted, bg)).toBeGreaterThanOrEqual(CONTRAST_FLOOR_TEXT);
    }
    const { r, g, b } = parseHex(adjusted);
    expect(r).toBeGreaterThan(b); // still yellow-family, not grey
    expect(g).toBeGreaterThan(b);
  });

  it("adjustForContrast is a no-op when the color already clears", () => {
    expect(
      adjustForContrast("#E69F00", Object.values(RHYME_BACKGROUNDS.dark)),
    ).toBe("#E69F00");
  });

  it("alphaFloorForContrast finds the 3:1 effective-alpha minimum", () => {
    const floor = alphaFloorForContrast("#3992C3", "#1F2129");
    expect(floor).toBeGreaterThan(0.55); // 55% slant blend alone fails
    expect(floor).toBeLessThanOrEqual(0.75);
    const effective = blendHex("#1F2129", "#3992C3", floor);
    expect(contrastRatio(effective, "#1F2129")).toBeGreaterThanOrEqual(
      CONTRAST_FLOOR_NON_TEXT,
    );
  });
});

describe("palettes", () => {
  it("Okabe–Ito slot order is orange/blue first, 7 slots, patterns distinct", () => {
    expect(OKABE_ITO.dark.map((s) => s.base)).toEqual([
      "#E69F00",
      "#0072B2",
      "#56B4E9",
      "#009E73",
      "#D55E00",
      "#CC79A7",
      "#F0E442",
    ]);
    expect(OKABE_ITO.dark).toHaveLength(MAX_RHYME_FAMILIES);
    expect(new Set(RHYME_PATTERNS).size).toBe(7);
    expect(OKABE_ITO.dark.map((s) => s.pattern)).toEqual([...RHYME_PATTERNS]);
    expect(OKABE_ITO.light.map((s) => s.pattern)).toEqual([...RHYME_PATTERNS]);
  });

  it("every slot of every palette clears 4.5:1 on all surfaces, both themes", () => {
    for (const palette of Object.values(RHYME_PALETTES)) {
      for (const theme of ["dark", "light"] as const) {
        for (const audit of auditPalette(palette, theme)) {
          expect(
            audit.passesText,
            `${palette.id}/${theme} slot ${audit.slot} ${audit.name} ${audit.hex} min ${audit.minRatio}`,
          ).toBe(true);
          expect(audit.passesNonText).toBe(true);
          expect(audit.minRatio).toBeGreaterThanOrEqual(CONTRAST_FLOOR_TEXT);
        }
      }
    }
  });

  it("dark and light renderings actually differ where contrast inverts", () => {
    // Blue lightened on graphite, darkened on paper; yellow deep on paper.
    expect(OKABE_ITO.dark[1].hex).not.toBe(OKABE_ITO.dark[1].base);
    expect(OKABE_ITO.light[6].hex).not.toBe(OKABE_ITO.light[6].base);
    expect(relativeLuminance(OKABE_ITO.light[6].hex)).toBeLessThan(
      relativeLuminance(OKABE_ITO.dark[6].hex),
    );
  });

  it("mono-amber is one amber; pattern+letter still distinguish slots", () => {
    expect(new Set(MONO_AMBER.dark.map((s) => s.hex)).size).toBe(1);
    expect(new Set(MONO_AMBER.dark.map((s) => s.pattern)).size).toBe(7);
    expect(TOL_MUTED.dark).toHaveLength(7);
  });

  it("grayscale reconstruction: letter+pattern unique per slot", () => {
    const assignments = assignFamilies(
      Array.from({ length: 7 }, (_, i) => end(i, `fam${i}`)),
    );
    const keys = assignments.map((a) => `${a.letter}:${a.pattern}`);
    expect(new Set(keys).size).toBe(7);
    expect(new Set(assignments.map((a) => a.slot)).size).toBe(7);
  });

  it("css variables expose slots and patterns", () => {
    const vars = rhymeCssVariables("okabe-ito", "dark");
    expect(vars["--vp-rhyme-0"]).toBe("#E69F00");
    expect(vars["--vp-rhyme-pattern-0"]).toBe("solid");
    expect(Object.keys(vars)).toHaveLength(14);
    expect(paletteSlots("tol-muted", "light")[0].name).toBe("rose");
  });
});

describe("tail-only ranges", () => {
  it("paints the tail, never the whole word", () => {
    const range = tailRangeFor({
      line: 0,
      startChar: 12,
      endChar: 16,
      wordStart: 10,
      wordEnd: 16,
      familyId: "ight",
      kind: "perfect",
    });
    expect(range).toEqual({ startChar: 12, endChar: 16, painted: "tail" });
  });

  it("clamps a span that overruns the word", () => {
    const range = tailRangeFor({
      line: 0,
      startChar: 8,
      endChar: 20,
      wordStart: 10,
      wordEnd: 16,
      familyId: "x",
      kind: "perfect",
    });
    expect(range).toEqual({ startChar: 10, endChar: 16, painted: "tail" });
  });

  it("eye rhyme paints nothing; identical paints a neutral chip", () => {
    expect(tailRangeFor(end(0, "ove", { kind: "eye" }))).toBeNull();
    expect(
      tailRangeFor(
        end(0, "same", { kind: "identical", wordStart: 10, wordEnd: 14 }),
      ),
    ).toEqual({ startChar: 10, endChar: 14, painted: "chip" });
  });

  it("assonance paints vowel letters only when the split is confident", () => {
    const base: RhymeSpanInput = {
      line: 0,
      startChar: 11,
      endChar: 15,
      wordStart: 10,
      wordEnd: 15,
      vowelStart: 11,
      vowelEnd: 13,
      familyId: "a",
      kind: "assonance",
    };
    expect(tailRangeFor({ ...base, syllableConfident: true })?.painted).toBe("vowel");
    expect(tailRangeFor({ ...base, syllableConfident: false })).toEqual({
      startChar: 11,
      endChar: 15,
      painted: "tail",
    });
  });

  it("consonance paints coda letters only when confident", () => {
    const range = tailRangeFor({
      line: 0,
      startChar: 11,
      endChar: 15,
      codaStart: 13,
      codaEnd: 15,
      syllableConfident: true,
      familyId: "st",
      kind: "consonance",
    });
    expect(range).toEqual({ startChar: 13, endChar: 15, painted: "coda" });
  });

  it("empty/inverted ranges paint nothing", () => {
    expect(tailRangeFor(end(0, "x", { startChar: 14, endChar: 14 }))).toBeNull();
  });
});

describe("family assignment", () => {
  it("ABAB: letters by first appearance, dominant pinned to slot 0", () => {
    const assignments = assignFamilies(abab);
    expect(assignments.map((a) => [a.familyId, a.letter])).toEqual([
      ["ight", "A"],
      ["ay", "B"],
    ]);
    // Tie 2–2: first-appearing family is dominant and takes amber.
    expect(assignments[0].dominant).toBe(true);
    expect(assignments[0].slot).toBe(0);
    expect(assignments[1].slot).toBe(1);
    expect(dominantFamilyId(abab)).toBe("ight");
  });

  it("dominant family wins slot 0 even when it appears second", () => {
    const spans = [
      end(0, "rare"),
      end(1, "main"),
      end(2, "main"),
      end(3, "main"),
    ];
    const assignments = assignFamilies(spans);
    const main = assignments.find((a) => a.familyId === "main");
    const rare = assignments.find((a) => a.familyId === "rare");
    expect(main?.slot).toBe(0);
    expect(main?.letter).toBe("B"); // letter still first-appearance order
    expect(rare?.slot).toBe(1);
    expect(rare?.letter).toBe("A");
  });

  it("stability: editing line 12 does not reassign lines 1–8", () => {
    const before = assignFamilies([
      end(0, "a"), end(1, "b"), end(2, "a"), end(3, "c"),
      end(4, "b"), end(5, "a"), end(6, "c"), end(7, "b"),
      end(11, "a"),
    ]);
    // Edit: line 12 (index 11) changes family a -> brand-new family d,
    // and a new family e appears at line 12.
    const after = assignFamilies(
      [
        end(0, "a"), end(1, "b"), end(2, "a"), end(3, "c"),
        end(4, "b"), end(5, "a"), end(6, "c"), end(7, "b"),
        end(11, "d"), end(12, "e"),
      ],
      { previous: before },
    );
    for (const familyId of ["a", "b", "c"]) {
      const b = before.find((x) => x.familyId === familyId);
      const a = after.find((x) => x.familyId === familyId);
      expect(a?.slot).toBe(b?.slot);
      expect(a?.letter).toBe(b?.letter);
      expect(a?.pattern).toBe(b?.pattern);
    }
    // New families get fresh letters, never a reused one.
    expect(after.find((x) => x.familyId === "d")?.letter).toBe("D");
    expect(after.find((x) => x.familyId === "e")?.letter).toBe("E");
  });

  it("stability beats re-pinning: dominant change mid-edit keeps slots", () => {
    const before = assignFamilies([end(0, "a"), end(1, "a"), end(2, "b")]);
    expect(before.find((x) => x.familyId === "a")?.slot).toBe(0);
    const after = assignFamilies(
      [end(0, "a"), end(1, "b"), end(2, "b"), end(3, "b")],
      { previous: before },
    );
    expect(after.find((x) => x.familyId === "b")?.dominant).toBe(true);
    expect(after.find((x) => x.familyId === "a")?.slot).toBe(0); // not stolen
    expect(after.find((x) => x.familyId === "b")?.slot).toBe(1);
  });

  it("cap 7: the 8th simultaneous family dims to neutral, letter kept", () => {
    const spans = Array.from({ length: 8 }, (_, i) => end(i, `fam${i}`));
    // All reappear at the end so none is absent long enough to recycle.
    spans.push(...Array.from({ length: 8 }, (_, i) => end(8 + i, `fam${i}`)));
    const assignments = assignFamilies(spans);
    const dimmed = assignments.filter((a) => a.dimmed);
    expect(assignments.filter((a) => a.slot !== null)).toHaveLength(7);
    expect(dimmed).toHaveLength(1);
    expect(dimmed[0].letter).toBe("H");
    expect(dimmed[0].pattern).toBeTruthy();
  });

  it("slot recycles only after ≥8 lines absent", () => {
    // 7 families fill the palette on lines 0–6; fam0 last seen line 0.
    const fill = Array.from({ length: 7 }, (_, i) => end(i, `fam${i}`));
    const keepAlive = Array.from({ length: 6 }, (_, i) => end(9 + i, `fam${i + 1}`));
    // New family at line 7: fam0 absent only 7 lines -> must dim.
    const tooSoon = assignFamilies([...fill, end(7, "new"), ...keepAlive]);
    expect(tooSoon.find((a) => a.familyId === "new")?.slot).toBeNull();
    // New family at line 8: fam0 absent 8 lines -> recycles fam0's
    // slot (they are never visible together, so sharing is correct).
    const recycled = assignFamilies([...fill, end(8, "new"), ...keepAlive]);
    const fam0Slot = recycled.find((a) => a.familyId === "fam0")?.slot;
    expect(fam0Slot).not.toBeNull();
    expect(recycled.find((a) => a.familyId === "new")?.slot).toBe(fam0Slot);
  });

  it("identical and eye spans form no family", () => {
    const assignments = assignFamilies([
      end(0, "same", { kind: "identical" }),
      end(1, "ove", { kind: "eye" }),
      end(2, "ight"),
    ]);
    expect(assignments.map((a) => a.familyId)).toEqual(["ight"]);
  });

  it("empty input assigns nothing; letters run past Z", () => {
    expect(assignFamilies([])).toEqual([]);
    expect(schemeLetter(0)).toBe("A");
    expect(schemeLetter(25)).toBe("Z");
    expect(schemeLetter(26)).toBe("AA");
    expect(schemeLetter(27)).toBe("AB");
    expect(() => schemeLetter(-1)).toThrow();
  });

  it("continuous letters across sections; reset by default", () => {
    const section1 = [end(0, "ight"), end(1, "ay")];
    const section2 = [end(0, "ight"), end(1, "oo")];
    const reset = assignAcrossSections([section1, section2]);
    expect(reset[1].map((a) => a.letter)).toEqual(["A", "B"]);
    const continuous = assignAcrossSections([section1, section2], {
      continuous: true,
    });
    expect(continuous[1].find((a) => a.familyId === "ight")?.letter).toBe("A");
    expect(continuous[1].find((a) => a.familyId === "oo")?.letter).toBe("C");
    // Colors stay local: section 2 still gets real slots.
    expect(continuous[1].every((a) => a.slot !== null)).toBe(true);
  });
});

describe("span styles — intensity, not new hues", () => {
  const assignments = assignFamilies(abab);
  const ight = assignments[0];

  it("kind intensity ladder matches §2.3", () => {
    expect(KIND_INTENSITY.perfect).toBe(1);
    expect(KIND_INTENSITY.near).toBe(0.75);
    expect(KIND_INTENSITY.assonance).toBe(0.55);
    expect(KIND_INTENSITY.consonance).toBe(0.55);
    expect(KIND_INTENSITY.identical).toBe(0);
    expect(KIND_INTENSITY.eye).toBe(0);
  });

  it("perfect is full-strength solid amber with letter A", () => {
    const style = resolveSpanStyle(end(0, "ight"), ight);
    expect(style.visible).toBe(true);
    expect(style.color).toBe("#E69F00");
    expect(style.alpha).toBe(1);
    expect(style.pattern).toBe("solid");
    expect(style.letter).toBe("A");
    expect(style.weightDp).toBe(2);
  });

  it("slant alpha is floored so effective contrast stays ≥3:1", () => {
    // Slot 1 blue on raised graphite: raw 55% blend is ~2.3:1.
    const blue = { ...ight, slot: 1, pattern: "dashed" as const, letter: "B" };
    const style = resolveSpanStyle(
      end(0, "ay", { kind: "assonance" }),
      blue,
      { background: RHYME_BACKGROUNDS.dark.raised },
    );
    expect(style.alpha).toBeGreaterThan(0.55);
    expect(style.effectiveColor).not.toBeNull();
    expect(
      contrastRatio(style.effectiveColor as string, RHYME_BACKGROUNDS.dark.raised),
    ).toBeGreaterThanOrEqual(CONTRAST_FLOOR_NON_TEXT);
    expect(style.pattern).toBe("dotted"); // assonance forces dotted
    expect(style.letter).toBe("B"); // letter still distinguishes
  });

  it("near rhyme keeps its family pattern at 75%-band intensity", () => {
    const style = resolveSpanStyle(end(0, "ight", { kind: "near" }), ight);
    expect(style.pattern).toBe("solid");
    expect(style.alpha).toBeGreaterThanOrEqual(0.75);
    expect(style.alpha).toBeLessThan(1);
  });

  it("internal rhyme is one weight lighter; guardrail steps it down", () => {
    const internal = end(0, "ight", { position: "internal" });
    const normal = resolveSpanStyle(internal, ight);
    const stepped = resolveSpanStyle(internal, ight, {
      guardrailSteppedDown: true,
    });
    expect(normal.weightDp).toBe(1.5);
    expect(stepped.alpha).toBeLessThan(normal.alpha);
    // Guardrail never touches end rhyme.
    const endStepped = resolveSpanStyle(end(0, "ight"), ight, {
      guardrailSteppedDown: true,
    });
    expect(endStepped.alpha).toBe(1);
  });

  it("eye invisible, identical neutral chip, dimmed keeps letter+pattern", () => {
    expect(resolveSpanStyle(end(0, "x", { kind: "eye" }), ight).visible).toBe(false);
    const chip = resolveSpanStyle(end(0, "x", { kind: "identical" }), null);
    expect(chip.visible).toBe(true);
    expect(chip.chip).toBe(true);
    expect(chip.color).toBeNull();
    const dimmed = resolveSpanStyle(end(0, "x"), {
      ...ight,
      slot: null,
      dimmed: true,
      letter: "H",
    });
    expect(dimmed.visible).toBe(true);
    expect(dimmed.color).toBeNull();
    expect(dimmed.letter).toBe("H");
    expect(dimmed.pattern).toBeTruthy();
  });

  it("tint clamps into the 12–18% band; estimated flag passes through", () => {
    expect(resolveSpanStyle(end(0, "ight"), ight, { tintAlpha: 0.5 }).tintAlpha).toBe(0.18);
    expect(resolveSpanStyle(end(0, "ight"), ight, { tintAlpha: 0.05 }).tintAlpha).toBe(0.12);
    expect(resolveSpanStyle(end(0, "ight"), ight).tintAlpha).toBe(0);
    expect(
      resolveSpanStyle(end(0, "ight", { estimated: true }), ight).estimated,
    ).toBe(true);
  });

  it("light theme resolves the paper rendering", () => {
    const style = resolveSpanStyle(end(0, "ight"), ight, { theme: "light" });
    expect(style.color).toBe("#8A5F00");
  });
});

describe("scheme detection", () => {
  it("ABAB with grouped chip form", () => {
    const scheme = detectScheme(abab);
    expect(scheme.scheme).toBe("ABAB");
    expect(scheme.letters).toEqual(["A", "B", "A", "B"]);
    expect(scheme.familyCount).toBe(2);
    expect(scheme.rhymedLines).toBe(4);
    expect(scheme.form).toBe("alternating rhyme (ABAB)");
  });

  it("unmatched lines stay visible as – (ABCB)", () => {
    const scheme = detectScheme([
      end(0, "a"), end(1, "b"), end(2, "c"), end(3, "b"),
    ]);
    // a and c are singletons but still lettered families.
    expect(scheme.scheme).toBe("ABCB");
    expect(scheme.form).toBe("ballad rhyme (ABCB)");
    const withGap = detectScheme([end(0, "a"), end(2, "a")], { lineCount: 3 });
    expect(withGap.letters).toEqual(["A", "–", "A"]);
  });

  it("classifies known forms structurally, any starting letter", () => {
    expect(classifyScheme(["C", "D", "C", "D"])).toBe("alternating rhyme (ABAB)");
    expect(classifyScheme(["A", "A", "B", "B"])).toBe("couplet rhyme (AABB)");
    expect(classifyScheme(["A", "B", "B", "A"])).toBe("enclosed rhyme (ABBA)");
    expect(classifyScheme(["A", "A", "A", "A"])).toBe("monorhyme");
    expect(classifyScheme(["A", "A", "B", "B", "A"])).toBe("limerick rhyme (AABBA)");
    expect(
      classifyScheme("ABABCDCDEFEFGG".split("")),
    ).toBe("Shakespearean sonnet");
    expect(classifyScheme("ABABABCC".split(""))).toBe("ottava rima (ABABABCC)");
    expect(classifyScheme(["A", "B", "A", "B", "C", "B"])).toBe("terza rima");
    expect(classifyScheme(["A", "B", "C", "D"])).toBeNull();
    expect(classifyScheme(["A"])).toBeNull();
    expect(classifyScheme([])).toBeNull();
  });

  it("scheme chip counts families and multis", () => {
    const spans: RhymeSpanInput[] = [
      end(0, "a", { kind: "multisyllabic", syllables: 2, chainId: "c1" }),
      end(1, "a", { kind: "multisyllabic", syllables: 2, chainId: "c1" }),
      end(2, "b"),
      end(3, "b"),
    ];
    expect(schemeChip(spans)).toBe("AABB · 2 families · 1 multi");
    expect(schemeChip(abab)).toBe("ABAB · 2 families");
  });
});

describe("density heatmap", () => {
  it("slant counts 0.5, identical/eye count nothing", () => {
    expect(densityWeight("perfect")).toBe(1);
    expect(densityWeight("near")).toBe(1);
    expect(densityWeight("slant")).toBe(0.5);
    expect(densityWeight("assonance")).toBe(0.5);
    expect(densityWeight("identical")).toBe(0);
    expect(densityWeight("eye")).toBe(0);
    const line = lineDensity(0, 10, [
      end(0, "a", { syllables: 2 }),
      end(0, "b", { kind: "slant", syllables: 2, position: "internal" }),
      end(0, "c", { kind: "identical", syllables: 3 }),
    ]);
    expect(line.rhymingSyllables).toBe(3); // 2 + 0.5*2 + 0
    expect(line.density).toBeCloseTo(0.3);
    expect(line.step).toBe(2);
    expect(line.guardrailTripped).toBe(false);
  });

  it("overlapping chains never double-count a syllable", () => {
    const line = lineDensity(0, 8, [
      end(0, "a", { syllableIndexes: [4, 5, 6, 7] }),
      end(0, "b", { kind: "slant", syllableIndexes: [6, 7], position: "internal" }),
    ]);
    expect(line.rhymingSyllables).toBe(4); // strongest weight per syllable
    expect(line.density).toBe(0.5);
  });

  it("5 discrete steps with size encoding; guardrail above 60%", () => {
    expect(densityStep(0)).toBe(0);
    expect(densityStep(0.2)).toBe(1);
    expect(densityStep(0.21)).toBe(2);
    expect(densityStep(0.6)).toBe(3);
    expect(densityStep(0.61)).toBe(4);
    expect(densityStep(1)).toBe(4);
    const hot = lineDensity(0, 10, [end(0, "a", { syllables: 7 })]);
    expect(hot.guardrailTripped).toBe(true);
    expect(hot.cellScale).toBe(1);
    const empty = lineDensity(0, 0, []);
    expect(empty.density).toBe(0);
    expect(empty.step).toBe(0);
  });

  it("heatmap covers every line; ramps clear 3:1 and are monotonic", () => {
    const heat = densityHeatmap([8, 8, 8, 8], abab.map((s) => ({ ...s, syllables: 2 })));
    expect(heat).toHaveLength(4);
    expect(heat.every((h) => h.density === 0.25)).toBe(true);
    for (const ramp of Object.values(HEAT_RAMPS)) {
      for (const theme of ["dark", "light"] as const) {
        const colors = ramp[theme];
        expect(colors[0]).toBeNull(); // step 0 = neutral empty cell
        const lums = colors.slice(1).map((c) => relativeLuminance(c as string));
        const monotonic =
          lums.every((v, i) => i === 0 || v > lums[i - 1]) ||
          lums.every((v, i) => i === 0 || v < lums[i - 1]);
        expect(monotonic).toBe(true);
        for (const color of colors.slice(1)) {
          for (const bg of Object.values(RHYME_BACKGROUNDS[theme])) {
            expect(contrastRatio(color as string, bg)).toBeGreaterThanOrEqual(
              CONTRAST_FLOOR_NON_TEXT,
            );
          }
        }
      }
    }
    expect(heatColor(0, "dark")).toBeNull();
    expect(heatColor(4, "dark")).toBe("#F7D488");
    expect(heatColor(99, "light", "cividis")).toBe("#3E3600");
  });
});

describe("legend", () => {
  it("examples come from the writer's own text, with kind counts", () => {
    const spans: RhymeSpanInput[] = [
      end(0, "ight", { word: "night" }),
      end(1, "ight", { word: "light" }),
      end(2, "ight", { word: "flight", kind: "near" }),
      end(3, "ight", { word: "night" }), // duplicate example deduped
    ];
    const legend = buildLegend(spans, assignFamilies(spans));
    expect(legend).toHaveLength(1);
    expect(legend[0].examples).toEqual(["night", "light", "flight"]);
    expect(legend[0].label).toBe("A — night/light/flight — perfect ×3, near ×1");
    expect(legend[0].color).toBe("#E69F00");
    expect(legend[0].dominant).toBe(true);
  });

  it("dimmed families appear in the legend with letter, no color", () => {
    const spans = Array.from({ length: 8 }, (_, i) =>
      end(i, `fam${i}`, { word: `w${i}` }),
    );
    spans.push(...Array.from({ length: 8 }, (_, i) => end(8 + i, `fam${i}`)));
    const legend = buildLegend(spans, assignFamilies(spans));
    const dimmed = legend.find((entry) => entry.dimmed);
    expect(dimmed?.letter).toBe("H");
    expect(dimmed?.color).toBeNull();
    expect(dimmed?.examples).toEqual(["w7"]);
  });
});
