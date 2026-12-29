// VersoPad wave 29 lane 7 — color-word depth (descriptive).
// src/wordlab/colorDepth.ts: authored catalog of basic / shade /
// compound / neutral / metallic color wording with original
// glosses, shades and compounds in a passage (modifier phrases,
// -ish hedges, -colored and descriptive compounds, candidate
// compounds), ambiguity with cue-word leans (orange the fruit
// beside orange the hue), register, profiles, comparison, and
// segments. The stance under test throughout: counted surface
// texture with caveats — never a quality verdict, never a
// suggested swap, ambiguous candidates counted open rather
// than guessed.
import { describe, expect, it } from "vitest";
import {
  COLOR_CATALOG,
  COLOR_FAMILIES,
  COLOR_FAMILY_INFO,
  COLOR_FORM_STYLES,
  COLOR_KIND_INFO,
  COLOR_KINDS,
  COLOR_MODIFIERS,
  COLOR_NAMING_SOURCES,
  COLOR_NAMING_SOURCE_INFO,
  COLOR_POSITIONS,
  COLOR_REGISTERS,
  COLOR_REGISTER_INFO,
  COLOR_TABLES_REVIEW_DUE,
  COLOR_TABLES_VERSION,
  COLOR_TEMPERATURES,
  COLOR_TEMPERATURE_INFO,
  COLOR_TONES,
  COLOR_TONE_INFO,
  MODIFIER_DIRECTIONS,
  ambiguousColors,
  analyzeColorProfile,
  analyzeColorSegments,
  blendedColors,
  classifyColorSurface,
  colorAmbiguities,
  colorCatalogEntry,
  colorsByFamily,
  colorsByKind,
  colorsByNamingSource,
  colorsByRegister,
  colorsByTemperature,
  colorsByTone,
  compoundsWith,
  compareColorTexts,
  describeColorEntry,
  describeColorOccurrence,
  findColorForms,
  normalizeColorForm,
  parseColorSurface,
  sanitizeColorLexicon,
  sanitizeColorSegments,
  shadesOf,
  tokenizeColorText,
} from "../src/wordlab/colorDepth";

const surfacesOf = (text: string) =>
  findColorForms(text).map((o) => o.surface);
const bySurface = (text: string, surface: string) =>
  findColorForms(text).find((o) => o.surface === surface);

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers all five kinds", () => {
    expect(COLOR_TABLES_VERSION).toBe("color-depth-1");
    expect(COLOR_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(COLOR_CATALOG.length).toBeGreaterThanOrEqual(110);
    const ids = new Set<string>();
    for (const item of COLOR_CATALOG) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      expect(COLOR_KINDS).toContain(item.kind);
      expect(COLOR_FAMILIES).toContain(item.family);
      for (const family of item.families) {
        expect(COLOR_FAMILIES).toContain(family);
      }
      expect(item.families).toContain(item.family);
      expect(COLOR_REGISTERS).toContain(item.register);
      expect(COLOR_TEMPERATURES).toContain(item.temperature);
      expect(COLOR_TONES).toContain(item.tone);
      expect(COLOR_NAMING_SOURCES).toContain(item.namingSource);
      expect(item.senses.length).toBeGreaterThanOrEqual(1);
      expect(item.senses[0].id).toBe("hue");
      expect(item.gloss.length, item.id).toBeGreaterThan(25);
      expect(item.note.length, item.id).toBeGreaterThan(40);
      for (const itemSense of item.senses) {
        expect(itemSense.gloss.length, item.id).toBeGreaterThan(15);
      }
      if (item.senses.length > 1) {
        expect(item.ambiguityNote, item.id).toBeTruthy();
      }
    }
    for (const kind of COLOR_KINDS) {
      expect(colorsByKind(kind).length, kind).toBeGreaterThanOrEqual(5);
    }
  });

  it("has info rows for every kind, family, register, and axis", () => {
    expect(COLOR_KIND_INFO.map((k) => k.kind).sort())
      .toEqual([...COLOR_KINDS].sort());
    expect(COLOR_FAMILY_INFO.map((f) => f.family).sort())
      .toEqual([...COLOR_FAMILIES].sort());
    expect(COLOR_REGISTER_INFO.map((r) => r.register).sort())
      .toEqual([...COLOR_REGISTERS].sort());
    expect(COLOR_TEMPERATURE_INFO.map((t) => t.temperature).sort())
      .toEqual([...COLOR_TEMPERATURES].sort());
    expect(COLOR_TONE_INFO.map((t) => t.tone).sort())
      .toEqual([...COLOR_TONES].sort());
    expect(COLOR_NAMING_SOURCE_INFO.map((s) => s.source).sort())
      .toEqual([...COLOR_NAMING_SOURCES].sort());
    for (const info of [...COLOR_KIND_INFO, ...COLOR_REGISTER_INFO]) {
      expect(info.description.length).toBeGreaterThan(60);
    }
    expect(COLOR_FORM_STYLES).toContain("modifier-phrase");
    expect(COLOR_POSITIONS).toContain("predicative-candidate");
    for (const direction of Object.values(COLOR_MODIFIERS)) {
      expect(MODIFIER_DIRECTIONS).toContain(direction);
    }
  });

  it("keeps families, registers, tones, and sources browsable", () => {
    expect(colorsByFamily("red").map((e) => e.display)).toContain("crimson");
    expect(colorsByFamily("blue").map((e) => e.display)).toContain("teal");
    expect(colorsByRegister("commercial").map((e) => e.display))
      .toContain("greige");
    expect(colorsByRegister("technical").map((e) => e.display))
      .toContain("cyan");
    expect(colorsByRegister("archaic").map((e) => e.display))
      .toContain("puce");
    expect(colorsByTemperature("warm").map((e) => e.display))
      .toContain("scarlet");
    expect(colorsByTemperature("cool").map((e) => e.display))
      .toContain("navy");
    expect(colorsByTone("pale").map((e) => e.display)).toContain("blush");
    expect(colorsByNamingSource("food").map((e) => e.display))
      .toContain("peach");
    expect(colorsByNamingSource("gem").map((e) => e.display))
      .toContain("emerald");
  });

  it("looks entries up by display and variant", () => {
    expect(colorCatalogEntry("Crimson")?.family).toBe("red");
    expect(colorCatalogEntry("grey")?.id).toBe("gray");
    expect(colorCatalogEntry("ocher")?.id).toBe("ochre");
    expect(colorCatalogEntry("aubergine")?.id).toBe("eggplant");
    expect(colorCatalogEntry("sky-blue")?.id).toBe("sky-blue");
    expect(colorCatalogEntry("charcoal grey")?.id).toBe("charcoal-gray");
    expect(colorCatalogEntry("pale blue")).toBeNull();
    expect(colorCatalogEntry("banana")).toBeNull();
    expect(normalizeColorForm("Sky-Blue")).toBe("sky blue");
  });

  it("lists shades of a basic, compounds, and blended names", () => {
    const redShades = shadesOf("red").map((e) => e.display);
    expect(redShades).toContain("crimson");
    expect(redShades).toContain("blood red");
    expect(shadesOf("blue").map((e) => e.display)).toContain("sky blue");
    expect(compoundsWith("blue").map((e) => e.display))
      .toContain("navy blue");
    const blended = blendedColors().map((e) => e.display);
    expect(blended).toContain("teal");
    expect(blended).toContain("coral");
    expect(blended).toContain("blue-green");
    expect(colorCatalogEntry("teal")?.families).toEqual(["green", "blue"]);
    expect(colorCatalogEntry("crimson")?.baseColor).toBe("red");
    expect(colorCatalogEntry("red")?.baseColor).toBeNull();
  });

  it("keeps ambiguous spellings browsable with their readings", () => {
    const ambiguous = ambiguousColors().map((e) => e.display);
    expect(ambiguous).toContain("orange");
    expect(ambiguous).toContain("rose");
    expect(ambiguous).toContain("navy");
    expect(ambiguous).toContain("gold");
    expect(ambiguous).toContain("sage");
    const orange = colorCatalogEntry("orange")!;
    expect(orange.senses.map((s) => s.id)).toEqual(["hue", "fruit"]);
    const rose = colorCatalogEntry("rose")!;
    expect(rose.senses.map((s) => s.id)).toContain("flower");
    expect(rose.senses.map((s) => s.id)).toContain("verb");
  });
});

describe("surface classification", () => {
  it("reads plain, compound, modifier, and derived dress", () => {
    expect(classifyColorSurface("crimson").formStyle).toBe("plain-word");
    expect(classifyColorSurface("sky blue").formStyle)
      .toBe("spaced-compound");
    expect(classifyColorSurface("sky-blue")).toMatchObject({
      formStyle: "hyphenated-compound", pieceCount: 2, isHyphenated: true,
    });
    expect(classifyColorSurface("pale blue")).toMatchObject({
      formStyle: "modifier-phrase", modifiers: ["pale"],
    });
    expect(classifyColorSurface("dusty rose").formStyle)
      .toBe("spaced-compound");
    expect(classifyColorSurface("reddish")).toMatchObject({
      formStyle: "ish-derived", isIshDerived: true,
    });
    expect(classifyColorSurface("redder").formStyle)
      .toBe("comparative-derived");
    expect(classifyColorSurface("cream-coloured")).toMatchObject({
      formStyle: "colored-compound", isColoredCompound: true,
      spellingVariant: "coloured",
    });
    expect(classifyColorSurface("grey").spellingVariant).toBe("grey");
  });

  it("tokenizes hyphenated words whole with offsets", () => {
    const text = "A sky-blue ribbon, 3 cream-colored cards.";
    const tokens = tokenizeColorText(text);
    expect(tokens.map((t) => t.text)).toContain("sky-blue");
    expect(tokens.map((t) => t.text)).toContain("cream-colored");
    expect(tokens.find((t) => t.text === "sky-blue")?.pieces)
      .toEqual(["sky", "blue"]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("shades and compounds in a passage", () => {
  it("reads basics, named shades, neutrals, and metallics", () => {
    const forms = findColorForms(
      "The red door, crimson curtains, beige walls, and a gold frame.");
    expect(forms.map((o) => [o.surface, o.kind])).toEqual([
      ["red", "basic"],
      ["crimson", "shade"],
      ["beige", "neutral"],
      ["gold", "metallic"],
    ]);
    expect(forms[1]).toMatchObject({
      family: "red", baseColor: "red", temperature: "warm", tone: "deep",
    });
    expect(forms[0].ambiguous).toBe(false);
    expect(forms[0].position).toBe("attributive-candidate");
  });

  it("reads spaced and hyphenated compounds as one form", () => {
    expect(bySurface("a sky blue ribbon", "sky blue")).toMatchObject({
      kind: "compound", formStyle: "spaced-compound",
      components: ["sky", "blue"], baseColor: "blue",
    });
    expect(bySurface("a sky-blue ribbon", "sky-blue")?.formStyle)
      .toBe("hyphenated-compound");
    expect(bySurface("a blue-green sea", "blue-green")?.families)
      .toEqual(["blue", "green"]);
    expect(bySurface("an off-white shirt", "off-white")?.kind)
      .toBe("compound");
    expect(bySurface("a rose gold ring", "rose gold")?.families)
      .toEqual(["pink", "yellow"]);
  });

  it("keeps spaced hue pairs as two basics, hyphenated as a blend", () => {
    expect(surfacesOf("blue green water")).toEqual(["blue", "green"]);
    const blend = bySurface("gray-blue water", "gray-blue");
    expect(blend).toMatchObject({ kind: "compound", known: true });
    expect(blend?.families).toEqual(["neutral", "blue"]);
    expect(bySurface("bluish-green water", "bluish-green")?.families)
      .toEqual(["blue", "green"]);
    expect(surfacesOf("red, white, and blue")).toEqual(["red", "white", "blue"]);
  });

  it("reads shade phrases built with one or two modifiers", () => {
    const pale = bySurface("a pale blue dress", "pale blue");
    expect(pale).toMatchObject({
      formStyle: "modifier-phrase", modifiers: ["pale"],
      modifierDirections: ["lightens"], display: "blue",
    });
    expect(bySurface("deep crimson curtains", "deep crimson"))
      .toMatchObject({ modifiers: ["deep"], modifierDirections: ["deepens"] });
    expect(bySurface("warm gray walls", "warm gray")?.modifierDirections)
      .toEqual(["warms"]);
    expect(bySurface("pale dusty rose silk", "pale dusty rose"))
      .toMatchObject({ modifiers: ["pale"], display: "dusty rose" });
    expect(bySurface("dark blue-green water", "dark blue-green")?.display)
      .toBe("blue-green");
    expect(bySurface("a light-blue shirt", "light-blue")?.formStyle)
      .toBe("modifier-phrase");
  });

  it("prefers a catalogued compound over its modifier reading", () => {
    const dusty = bySurface("dusty rose silk", "dusty rose");
    expect(dusty?.formStyle).toBe("spaced-compound");
    expect(dusty?.modifiers).toEqual([]);
    expect(bySurface("hot pink shoes", "hot pink")?.formStyle)
      .toBe("spaced-compound");
    expect(bySurface("powder blue walls", "powder blue")?.formStyle)
      .toBe("spaced-compound");
  });

  it("reads hedged -ish forms and comparatives", () => {
    expect(bySurface("a reddish glow", "reddish")).toMatchObject({
      formStyle: "ish-derived", display: "red", family: "red",
    });
    expect(bySurface("a mauveish dusk", "mauveish")).toMatchObject({
      formStyle: "ish-derived", display: "mauve",
    });
    expect(bySurface("the bluest hour", "bluest")).toMatchObject({
      formStyle: "comparative-derived", display: "blue",
    });
    expect(bySurface("a greyish light", "greyish")?.spellingVariant)
      .toBe("grey");
  });

  it("reads -colored and descriptive compounds", () => {
    expect(bySurface("cream-colored cards", "cream-colored"))
      .toMatchObject({ formStyle: "colored-compound", kind: "compound" });
    const coloured = bySurface("cream-coloured cards", "cream-coloured");
    expect(coloured?.spellingVariant).toBe("coloured");
    expect(bySurface("blue-eyed and red-haired", "blue-eyed"))
      .toMatchObject({
        formStyle: "descriptive-compound",
        components: ["blue", "eyed"],
      });
    expect(surfacesOf("blue-eyed and red-haired"))
      .toEqual(["blue-eyed", "red-haired"]);
  });

  it("flags candidate compounds and can leave them out", () => {
    const candidate = bySurface("a harbor-blue door", "harbor-blue");
    expect(candidate?.known).toBe(false);
    expect(candidate?.formStyle).toBe("candidate-compound");
    expect(candidate?.family).toBe("blue");
    expect(candidate?.candidateReason).toContain("candidate");
    expect(findColorForms("a harbor-blue door", {
      includeCandidates: false,
    }).map((o) => o.surface)).toEqual(["blue"]);
    const unknown = bySurface("dragon-colored scales", "dragon-colored");
    expect(unknown?.known).toBe(false);
  });

  it("does not count light words or the topic word alone", () => {
    expect(surfacesOf("The bright dark pale color of it faded."))
      .toEqual([]);
    expect(surfacesOf("A well-known harbor at dusk.")).toEqual([]);
  });

  it("marks position, capitalization, and spelling variants", () => {
    const predicative = bySurface("The door was red.", "red");
    expect(predicative?.position).toBe("predicative-candidate");
    const grey = bySurface("grey walls and gray floors", "grey");
    expect(grey?.display).toBe("gray");
    expect(grey?.spellingVariant).toBe("grey");
    const initial = bySurface("Crimson curtains hung there.", "Crimson");
    expect(initial?.sentenceInitial).toBe(true);
    expect(initial?.properNameCandidate).toBe(false);
  });
});

describe("ambiguity", () => {
  it("leans orange toward fruit or hue by nearby words", () => {
    expect(colorAmbiguities("She drank orange juice at breakfast.")[0]
      .leaningSenseId).toBe("fruit");
    expect(colorAmbiguities("She wore an orange dress to the fair.")[0]
      .leaningSenseId).toBe("hue");
    const open = colorAmbiguities("The orange sat there.");
    expect(open[0].senses.map((s) => s.id)).toEqual(["hue", "fruit"]);
    expect(open[0].leaningSenseId).toBeNull();
    expect(open[0].source).toBe("open");
  });

  it("separates rose the flower and verb from rose the hue", () => {
    expect(colorAmbiguities("She rose from the chair early.")
      .find((a) => a.key === "rose")?.leaningSenseId).toBe("verb");
    expect(colorAmbiguities("A rose bouquet sat in the garden.")
      .find((a) => a.key === "rose")?.leaningSenseId).toBe("flower");
    expect(colorAmbiguities("A rose dress hung in the shop window.")
      .find((a) => a.key === "rose")?.leaningSenseId).toBe("hue");
  });

  it("separates navy, sage, and gold by their rooms", () => {
    expect(colorAmbiguities("The navy sailed at dawn.")[0]
      .leaningSenseId).toBe("service");
    expect(colorAmbiguities("A navy dress hung by the door.")[0]
      .leaningSenseId).toBe("hue");
    expect(colorAmbiguities("The sage elder offered wise counsel.")
      .find((a) => a.key === "sage")?.leaningSenseId).toBe("wise-person");
    expect(colorAmbiguities("Gold coins filled the mine cart.")
      .find((a) => a.key === "gold")?.leaningSenseId).toBe("metal");
  });

  it("activates idiom senses only inside their idioms", () => {
    expect(bySurface("a red dress", "red")?.ambiguous).toBe(false);
    const debt = bySurface("The shop was in the red.", "red");
    expect(debt?.ambiguous).toBe(true);
    expect(debt?.lean?.leaningSenseId).toBe("debt");
    expect(bySurface("a blue dress", "blue")?.ambiguous).toBe(false);
    expect(bySurface("She was feeling blue.", "blue")?.lean
      ?.leaningSenseId).toBe("mood");
    expect(bySurface("a gray area of the rules", "gray")?.lean
      ?.leaningSenseId).toBe("uncertain-area");
    expect(bySurface("purple prose filled the page", "purple")?.lean
      ?.leaningSenseId).toBe("ornate-prose");
  });

  it("reads plural spellings with their plural readings", () => {
    const blues = bySurface("He played the blues on guitar.", "blues");
    expect(blues?.ambiguous).toBe(true);
    expect(blues?.lean?.leaningSenseId).toBe("music");
    expect(bySurface("Collard greens filled the plate.", "greens")?.lean
      ?.leaningSenseId).toBe("vegetables");
  });

  it("lets construction lean the hue reading", () => {
    const pale = bySurface("a pale orange dress", "pale orange");
    expect(pale?.ambiguous).toBe(true);
    expect(pale?.lean).toMatchObject({
      leaningSenseId: "hue", source: "construction",
    });
    expect(bySurface("the color orange itself", "orange")?.lean?.source)
      .toBe("construction");
    expect(bySurface("a shade of peach silk", "peach")?.lean?.source)
      .toBe("construction");
    expect(bySurface("orange-colored ribbon", "orange-colored")?.lean)
      .toMatchObject({ leaningSenseId: "hue", source: "construction" });
  });

  it("flags capitalized spellings as given-name candidates", () => {
    const amber = bySurface("Then Amber arrived and smiled.", "Amber");
    expect(amber?.properNameCandidate).toBe(true);
    expect(amber?.lean?.leaningSenseId).toBe("given-name");
    const lower = bySurface("an amber dress", "amber");
    expect(lower?.properNameCandidate).toBe(false);
    expect(lower?.senses.map((s) => s.id)).not.toContain("given-name");
  });

  it("lets caller knowledge lean, recorded as the caller's", () => {
    const ambiguities = colorAmbiguities("The orange sat there.", {
      knownSenses: { orange: "fruit" },
    });
    expect(ambiguities[0].leaningSenseId).toBe("fruit");
    expect(ambiguities[0].source).toBe("caller-knowledge");
  });

  it("can leave ambiguous candidates out when the caller asks", () => {
    const forms = findColorForms(
      "Orange juice, she rose early, crimson curtains, pale peach silk.",
      { includeAmbiguousCandidates: false },
    );
    expect(forms.map((o) => o.surface)).toEqual(["crimson", "pale peach"]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted rows and drops malformed ones", () => {
    const clean = sanitizeColorLexicon([
      { form: "moon silver", kind: "compound", family: "neutral" },
      { form: "", family: "red" },
      { form: "moon silver", family: "blue" },
      "junk",
      { form: "emberglow", kind: "bogus", family: "bogus",
        register: "bogus", temperature: "bogus" },
    ]);
    expect(clean.map((e) => e.form)).toEqual(["moon silver", "emberglow"]);
    expect(clean[1].kind).toBe("shade");
    expect(clean[1].family).toBe("neutral");
    expect(clean[1].register).toBe("neutral");
    expect(clean[1].temperature).toBe("neutral");
    expect(sanitizeColorLexicon("nope")).toEqual([]);
    expect(sanitizeColorLexicon(null)).toEqual([]);
  });

  it("wins over the catalog form for form", () => {
    const forms = findColorForms("Moon silver over crimson roofs.", {
      lexicon: [
        { form: "moon silver", kind: "compound", family: "neutral",
          register: "literary", temperature: "cool",
          note: "the harbor moon's own silver" },
        { form: "crimson", kind: "shade", family: "purple",
          register: "formal", temperature: "cool" },
      ],
    });
    const moon = forms.find((o) => o.surface === "Moon silver");
    expect(moon?.family).toBe("neutral");
    expect(moon?.register).toBe("literary");
    expect(moon?.gloss).toContain("harbor moon");
    const crimson = forms.find((o) => o.surface === "crimson");
    expect(crimson?.family).toBe("purple");
    expect(crimson?.register).toBe("formal");
  });
});

describe("passage profile", () => {
  it("counts kinds, families, temperature, and density", () => {
    const text =
      "The red door and crimson curtains faced a pale blue sky over beige walls.";
    const profile = analyzeColorProfile(text);
    expect(profile.totalOccurrences).toBe(4);
    const kind = (v: string) =>
      profile.byKind.find((r) => r.value === v)?.count;
    expect(kind("basic")).toBe(2);
    expect(kind("shade")).toBe(1);
    expect(kind("neutral")).toBe(1);
    expect(profile.familiesPresent).toEqual(["red", "blue", "neutral"]);
    expect(profile.familyBreadth).toBe(3);
    expect(profile.dominantFamily).toBe("red");
    expect(profile.warmShare).toBeCloseTo(3 / 4);
    expect(profile.coolShare).toBeCloseTo(1 / 4);
    expect(profile.basicShare).toBeCloseTo(2 / 4);
    expect(profile.modifierOccurrences).toBe(1);
    expect(profile.densityPer100Words).toBeCloseTo(
      (4 / profile.totalWords) * 100, 5);
    expect(profile.smallSample).toBe(true);
    expect(profile.notes.some((n) => n.includes("Small sample"))).toBe(true);
  });

  it("counts gray beside grey and compounds beside basics", () => {
    const profile = analyzeColorProfile(
      "Gray floors, grey walls, sky-blue ribbons, and a red door.");
    expect(profile.graySpellings).toEqual({ gray: 1, grey: 1 });
    expect(profile.compoundShare).toBeCloseTo(1 / 4);
    expect(profile.hyphenatedOccurrences).toBe(1);
    expect(profile.notes.some((n) => n.includes("spelled both ways")))
      .toBe(true);
  });

  it("counts ambiguity, candidates, and name candidates apart", () => {
    const profile = analyzeColorProfile(
      "Orange juice, a harbor-blue door, then Amber arrived in crimson.");
    expect(profile.ambiguousForms).toContain("orange");
    expect(profile.candidateOccurrences).toBe(1);
    expect(profile.properNameCandidates).toBe(1);
    expect(profile.settledOccurrences)
      .toBeLessThan(profile.totalOccurrences);
    expect(profile.notes.some((n) => n.includes("Candidate compounds")))
      .toBe(true);
  });

  it("handles empty and color-free passages honestly", () => {
    const empty = analyzeColorProfile("");
    expect(empty.totalWords).toBe(0);
    expect(empty.densityPer100Words).toBeNull();
    expect(empty.warmShare).toBeNull();
    expect(empty.dominantFamily).toBeNull();
    const plain = analyzeColorProfile(
      "The quiet harbor held its breath while gulls circled over still water and nobody hurried anywhere at all that morning.");
    expect(plain.totalOccurrences).toBe(0);
    expect(plain.notes.some((n) => n.includes("No color forms"))).toBe(true);
  });

  it("caps evidence and words, reporting truncation", () => {
    const text = Array.from({ length: 30 }, () => "crimson").join(" ");
    const capped = analyzeColorProfile(text, { maxEvidence: 5 });
    expect(capped.evidence).toHaveLength(5);
    expect(capped.totalOccurrences).toBe(30);
    const truncated = analyzeColorProfile(text, { maxWords: 10 });
    expect(truncated.truncated).toBe(true);
    expect(truncated.totalWords).toBe(10);
    expect(truncated.totalOccurrences).toBe(10);
    expect(truncated.notes.some((n) => n.includes("capped"))).toBe(true);
  });
});

describe("comparison and segments", () => {
  it("compares two textures without grading either", () => {
    const comparison = compareColorTexts(
      "The red door and crimson curtains glowed.",
      "Pale blue walls, sky-blue ribbons, and grey floors.",
    );
    expect(comparison.formsInBoth).toEqual([]);
    expect(comparison.formsOnlyInA).toContain("crimson");
    expect(comparison.formsOnlyInB).toContain("sky blue");
    expect(comparison.warmShareDelta).toBeLessThan(0);
    expect(comparison.compoundShareDelta).toBeGreaterThan(0);
    expect(comparison.familyDeltas.length).toBeGreaterThan(0);
    expect(comparison.temperatureDeltas.length).toBeGreaterThan(0);
  });

  it("tracks form arrivals and departures across segments", () => {
    const result = analyzeColorSegments([
      { label: "ch1", text: "The red door and crimson curtains." },
      { label: "ch2", text: "Pale blue walls and sky-blue ribbons." },
      { label: "ch3", text: "The harbor was quiet all morning long." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual(["ch1", "ch2", "ch3"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].newForms).toContain("sky blue");
    expect(result.shifts[0].droppedForms).toContain("crimson");
    expect(result.shifts[0].warmShareDelta).toBeLessThan(0);
    expect(result.shifts[1].droppedForms).toContain("sky blue");
  });

  it("sanitizes segment input", () => {
    expect(sanitizeColorSegments([
      { label: " a ", text: "crimson" },
      { label: "", text: "x" },
      { text: "no label" },
      42,
    ])).toEqual([{ label: "a", text: "crimson" }]);
    expect(sanitizeColorSegments("nope")).toEqual([]);
  });
});

describe("descriptions stay descriptive", () => {
  it("describes an entry with readings and note", () => {
    const text = describeColorEntry(colorCatalogEntry("orange")!);
    expect(text).toContain("hue");
    expect(text).toContain("fruit");
    const crimson = describeColorEntry(colorCatalogEntry("crimson")!);
    expect(crimson).toContain("red family");
    expect(crimson).toContain("warm");
  });

  it("describes occurrences, candidates, and open ambiguity", () => {
    const [orange] = findColorForms("The orange sat there.");
    expect(describeColorOccurrence(orange))
      .toContain("candidates stay open");
    const [candidate] = findColorForms("A harbor-blue door.");
    expect(describeColorOccurrence(candidate)).toContain("candidate");
    const [pale] = findColorForms("A pale blue dress.");
    expect(describeColorOccurrence(pale)).toContain("lightens");
    expect(parseColorSurface("pale blue")?.display).toBe("blue");
    expect(parseColorSurface("sky-blue")?.kind).toBe("compound");
    expect(parseColorSurface("blue dress")).toBeNull();
    expect(parseColorSurface("banana")).toBeNull();
  });

  it("produces no verdict or replacement language in notes", () => {
    const profile = analyzeColorProfile(
      "Orange juice, gray floors, grey walls, a harbor-blue door, then Amber arrived in pale crimson.");
    const banned = /\b(should|must|avoid|too many|unprofessional|incorrect|wrong|better|replace|instead use)\b/i;
    for (const note of profile.notes) {
      expect(note, note).not.toMatch(banned);
    }
    for (const item of COLOR_CATALOG) {
      expect(item.note, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
      expect(item.gloss, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
    }
  });
});
