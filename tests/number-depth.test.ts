// VersoPad wave 28 lane 7 — number-word depth (descriptive).
// src/wordlab/numberDepth.ts: authored catalog of cardinal /
// ordinal / fraction / multiplier / collective wording with
// original glosses, forms in a passage (spelled phrases, digit
// dress, mixed forms, roman candidates), digit-versus-spelled
// texture, ranges and bounded quantities, ambiguity with
// cue-word leans, profiles, comparison, and segments.
// The stance under test throughout: counted surface texture with
// caveats — never a quality verdict, never a suggested swap,
// ambiguous candidates counted open rather than guessed.
import { describe, expect, it } from "vitest";
import {
  EXACTNESS_VALUES,
  MAGNITUDE_BANDS,
  NUMBER_CATALOG,
  NUMBER_FORM_STYLES,
  NUMBER_KIND_INFO,
  NUMBER_KINDS,
  NUMBER_REGISTERS,
  NUMBER_REGISTER_INFO,
  NUMBER_REPRESENTATIONS,
  NUMBER_REPRESENTATION_INFO,
  NUMBER_TABLES_REVIEW_DUE,
  NUMBER_TABLES_VERSION,
  RANGE_CONNECTORS,
  ambiguousNumbers,
  analyzeNumberProfile,
  analyzeNumberSegments,
  cardinalWording,
  classifyNumberSurface,
  compareNumberTexts,
  describeNumberEntry,
  describeNumberOccurrence,
  findNumberForms,
  findNumberRanges,
  fractionWording,
  magnitudeBand,
  numberAmbiguities,
  numberCatalogEntry,
  numbersByKind,
  numbersByRegister,
  numbersInMagnitude,
  ordinalWording,
  parseNumberSurface,
  romanNumeralValue,
  sanitizeNumberLexicon,
  sanitizeNumberSegments,
  tokenizeNumberText,
} from "../src/wordlab/numberDepth";

const surfacesOf = (text: string) =>
  findNumberForms(text).map((o) => o.surface);
const bySurface = (text: string, surface: string) =>
  findNumberForms(text).find((o) => o.surface === surface);

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers all five kinds", () => {
    expect(NUMBER_TABLES_VERSION).toBe("number-depth-1");
    expect(NUMBER_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(NUMBER_CATALOG.length).toBeGreaterThanOrEqual(90);
    const ids = new Set<string>();
    for (const item of NUMBER_CATALOG) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      for (const kind of item.kinds) expect(NUMBER_KINDS).toContain(kind);
      expect(NUMBER_REGISTERS).toContain(item.register);
      expect(item.senses.length).toBeGreaterThanOrEqual(1);
      expect(item.note.length, item.id).toBeGreaterThan(30);
      expect(item.valueLabel.length).toBeGreaterThan(0);
      for (const itemSense of item.senses) {
        expect(itemSense.gloss.length, item.id).toBeGreaterThan(15);
      }
      if (item.senses.length > 1) {
        expect(item.ambiguityNote, item.id).toBeTruthy();
      }
    }
    for (const kind of NUMBER_KINDS) {
      expect(numbersByKind(kind).length, kind).toBeGreaterThanOrEqual(8);
    }
  });

  it("has info rows for every kind, register, and representation", () => {
    expect(NUMBER_KIND_INFO.map((k) => k.kind).sort())
      .toEqual([...NUMBER_KINDS].sort());
    expect(NUMBER_REGISTER_INFO.map((r) => r.register).sort())
      .toEqual([...NUMBER_REGISTERS].sort());
    expect(NUMBER_REPRESENTATION_INFO.map((r) => r.representation).sort())
      .toEqual([...NUMBER_REPRESENTATIONS].sort());
    for (const info of [...NUMBER_KIND_INFO, ...NUMBER_REGISTER_INFO]) {
      expect(info.description.length).toBeGreaterThan(60);
    }
    expect(NUMBER_FORM_STYLES).toContain("slash-fraction");
    expect(EXACTNESS_VALUES).toContain("approximate-marked");
    expect(RANGE_CONNECTORS).toContain("between-and");
  });

  it("keeps ambiguous spellings and magnitude bands browsable", () => {
    const ambiguous = ambiguousNumbers().map((e) => e.display);
    expect(ambiguous).toContain("one");
    expect(ambiguous).toContain("second");
    expect(ambiguous).toContain("third");
    expect(ambiguous).toContain("quarter");
    expect(ambiguous).toContain("score");
    expect(numbersByRegister("archaic").map((e) => e.display))
      .toContain("score");
    expect(numbersInMagnitude("below-one").map((e) => e.display))
      .toContain("half");
    expect(magnitudeBand(0)).toBe("zero");
    expect(magnitudeBand(0.5)).toBe("below-one");
    expect(magnitudeBand(42)).toBe("tens");
    expect(magnitudeBand(null)).toBe("unknown");
    expect(MAGNITUDE_BANDS).toContain("billions-plus");
  });

  it("looks entries up by display and variant", () => {
    expect(numberCatalogEntry("Three")?.value).toBe(3);
    expect(numberCatalogEntry("halves")?.id).toBe("half");
    expect(numberCatalogEntry("thirds")?.id).toBe("third");
    expect(numberCatalogEntry("baker's dozen")?.value).toBe(13);
    expect(numberCatalogEntry("twenty-one")).toBeNull();
    expect(numberCatalogEntry("banana")).toBeNull();
    expect(numberCatalogEntry("third")?.kinds)
      .toEqual(["ordinal", "fraction"]);
  });
});

describe("wording generators", () => {
  it("words cardinals with and without the and style", () => {
    expect(cardinalWording(0)).toBe("zero");
    expect(cardinalWording(21)).toBe("twenty-one");
    expect(cardinalWording(105)).toBe("one hundred five");
    expect(cardinalWording(105, { andStyle: true }))
      .toBe("one hundred and five");
    expect(cardinalWording(1200000)).toBe("one million two hundred thousand");
    expect(cardinalWording(-3)).toBe("negative three");
    expect(cardinalWording(3.5)).toBeNull();
    expect(cardinalWording(1e18)).toBeNull();
  });

  it("words ordinals and fractions", () => {
    expect(ordinalWording(1)).toBe("first");
    expect(ordinalWording(21)).toBe("twenty-first");
    expect(ordinalWording(100)).toBe("one hundredth");
    expect(ordinalWording(112)).toBe("one hundred twelfth");
    expect(ordinalWording(0)).toBeNull();
    expect(fractionWording(1, 2)).toBe("one half");
    expect(fractionWording(2, 3)).toBe("two thirds");
    expect(fractionWording(3, 4)).toBe("three quarters");
    expect(fractionWording(5, 2)).toBe("five halves");
    expect(fractionWording(1, 1)).toBeNull();
  });
});

describe("surface classification", () => {
  it("reads digit dress and spelled dress", () => {
    expect(classifyNumberSurface("1,000")).toMatchObject({
      representation: "digit", formStyle: "comma-grouped",
      hasCommaGrouping: true,
    });
    expect(classifyNumberSurface("3.14").formStyle).toBe("decimal");
    expect(classifyNumberSurface("50%")).toMatchObject({
      formStyle: "percent", isPercent: true,
    });
    expect(classifyNumberSurface("3rd").formStyle).toBe("ordinal-suffix");
    expect(classifyNumberSurface("3/4").formStyle).toBe("slash-fraction");
    expect(classifyNumberSurface("2x")).toMatchObject({
      representation: "mixed", formStyle: "multiplier-x",
    });
    expect(classifyNumberSurface("twenty-one")).toMatchObject({
      representation: "spelled", formStyle: "hyphenated", pieceCount: 2,
    });
    expect(classifyNumberSurface("twenty one").formStyle)
      .toBe("spaced-phrase");
    expect(classifyNumberSurface("3 million").representation).toBe("mixed");
  });

  it("values roman numerals and rejects malformed ones", () => {
    expect(romanNumeralValue("IV")).toBe(4);
    expect(romanNumeralValue("XIV")).toBe(14);
    expect(romanNumeralValue("MCMXCIX")).toBe(1999);
    expect(romanNumeralValue("IIII")).toBeNull();
    expect(romanNumeralValue("banana")).toBeNull();
  });

  it("tokenizes digit dress whole with offsets", () => {
    const text = "Paid 1,000 at 12:30, 50% of 3/4 done.";
    const tokens = tokenizeNumberText(text);
    expect(tokens.map((t) => t.text)).toContain("1,000");
    expect(tokens.map((t) => t.text)).toContain("12:30");
    expect(tokens.map((t) => t.text)).toContain("50%");
    expect(tokens.map((t) => t.text)).toContain("3/4");
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("spelled forms in a passage", () => {
  it("reads cardinal phrases, hyphenated and spaced, with and style", () => {
    const hyphenated = bySurface("Twenty-one dogs ran.", "Twenty-one");
    expect(hyphenated?.value).toBe(21);
    expect(hyphenated?.formStyle).toBe("hyphenated");
    expect(hyphenated?.sentenceInitial).toBe(true);
    const spaced = bySurface("twenty one dogs ran", "twenty one");
    expect(spaced?.value).toBe(21);
    expect(spaced?.formStyle).toBe("spaced-phrase");
    const andStyle = bySurface(
      "one hundred and five dalmatians", "one hundred and five");
    expect(andStyle?.value).toBe(105);
    expect(andStyle?.hasAndStyle).toBe(true);
    const plain = bySurface("one hundred five dalmatians", "one hundred five");
    expect(plain?.value).toBe(105);
    expect(plain?.hasAndStyle).toBe(false);
    expect(bySurface("three thousand five hundred steps",
      "three thousand five hundred")?.value).toBe(3500);
  });

  it("reads ordinal phrases settled and lone ordinals open", () => {
    const phrase = bySurface("the twenty-first chapter", "twenty-first");
    expect(phrase?.kind).toBe("ordinal");
    expect(phrase?.value).toBe(21);
    expect(phrase?.ambiguous).toBe(false);
    const lone = bySurface("the third door along the hall", "third");
    expect(lone?.ambiguous).toBe(true);
    expect(lone?.candidateValues).toEqual([3, 1 / 3]);
    expect(lone?.lean?.leaningSenseId).toBe("position");
    expect(lone?.valueCertainty).toBe("candidate");
  });

  it("reads fraction phrases in their several shapes", () => {
    expect(bySurface("two thirds of the pie", "two thirds")?.value)
      .toBeCloseTo(2 / 3);
    expect(bySurface("one half of it", "one half")?.value).toBe(0.5);
    expect(bySurface("three-quarters full", "three-quarters")?.value)
      .toBe(0.75);
    expect(bySurface("a third of the pie", "a third")?.value)
      .toBeCloseTo(1 / 3);
    expect(bySurface("two and a half hours", "two and a half")?.value)
      .toBe(2.5);
    const fraction = bySurface("two thirds of the pie", "two thirds");
    expect(fraction?.kind).toBe("fraction");
    expect(fraction?.ambiguous).toBe(false);
    expect(fraction?.magnitude).toBe("below-one");
  });

  it("reads multipliers and collectives", () => {
    expect(bySurface("she called twice", "twice")).toMatchObject({
      kind: "multiplier", value: 2,
    });
    expect(bySurface("three times as tall", "three times")).toMatchObject({
      kind: "multiplier", value: 3,
    });
    expect(bySurface("a threefold increase", "threefold")?.value).toBe(3);
    expect(bySurface("a dozen eggs", "a dozen")).toMatchObject({
      kind: "collective", value: 12,
    });
    expect(bySurface("a baker's dozen rolls", "baker's dozen")?.value)
      .toBe(13);
    expect(bySurface("half a dozen eggs", "half a dozen")?.value).toBe(6);
    expect(bySurface("a hundred years", "a hundred")?.value).toBe(100);
  });

  it("keeps vague plural magnitudes valueless but counted", () => {
    const hundreds = bySurface("hundreds of people gathered", "hundreds");
    expect(hundreds?.value).toBeNull();
    expect(hundreds?.valueCertainty).toBe("none");
    expect(hundreds?.magnitude).toBe("unknown");
    expect(bySurface("dozens of reasons", "dozens")?.kind)
      .toBe("collective");
  });

  it("does not count indefinite quantifiers", () => {
    expect(surfacesOf("Few people brought several many things."))
      .toEqual([]);
  });

  it("reads negative wording in both dresses", () => {
    expect(bySurface("-5 degrees outside", "-5")?.value).toBe(-5);
    expect(bySurface("negative three on the scale", "negative three")?.value)
      .toBe(-3);
  });
});

describe("digit forms in a passage", () => {
  it("reads plain, grouped, decimal, and percent dress", () => {
    expect(bySurface("42 answers", "42")).toMatchObject({
      representation: "digit", value: 42, magnitude: "tens",
    });
    expect(bySurface("1,000 answers", "1,000")?.formStyle)
      .toBe("comma-grouped");
    expect(bySurface("3.14 roughly", "3.14")?.formStyle).toBe("decimal");
    const percent = bySurface("50% of voters", "50%");
    expect(percent?.value).toBe(50);
    expect(percent?.unit).toBe("%");
    const percentWord = bySurface("50 percent of voters", "50 percent");
    expect(percentWord?.representation).toBe("mixed");
    expect(percentWord?.unit).toBe("%");
  });

  it("reads digit ordinals, slash fractions, and multipliers", () => {
    const ordinal = bySurface("the 3rd door", "3rd");
    expect(ordinal).toMatchObject({ kind: "ordinal", value: 3 });
    expect(ordinal?.ordinalSuffixExpected).toBe("rd");
    expect(bySurface("the 3th door", "3th")?.ordinalSuffixExpected)
      .toBe("rd");
    expect(bySurface("3/4 cup", "3/4")).toMatchObject({
      kind: "fraction", formStyle: "slash-fraction",
    });
    expect(bySurface("3/4 cup", "3/4")?.value).toBe(0.75);
    expect(bySurface("2x zoom", "2x")).toMatchObject({
      kind: "multiplier", value: 2,
    });
    expect(bySurface("a 3-fold increase", "3-fold")?.value).toBe(3);
  });

  it("reads mixed digit-and-word quantities", () => {
    expect(bySurface("3 million people", "3 million")).toMatchObject({
      representation: "mixed", value: 3000000, magnitude: "millions",
    });
    expect(bySurface("3 dozen eggs", "3 dozen")).toMatchObject({
      kind: "collective", value: 36,
    });
    expect(bySurface("3 times as tall", "3 times")?.kind)
      .toBe("multiplier");
  });

  it("flags a bare four-digit string as year-or-count", () => {
    const year = bySurface("In 2026 the harbor froze.", "2026");
    expect(year?.ambiguous).toBe(true);
    expect(year?.lean?.leaningSenseId).toBe("year");
    const count = bySurface("She wrote 2026 words that week.", "2026");
    expect(count?.lean?.leaningSenseId).toBe("count");
    expect(bySurface("1,000 words", "1,000")?.ambiguous).toBe(false);
  });

  it("reads a clock reading as a unit, not a count", () => {
    const clock = bySurface("meet at 12:30 sharp", "12:30");
    expect(clock?.value).toBeNull();
    expect(clock?.unit).toBe("clock");
    expect(clock?.formStyle).toBe("clock");
  });

  it("flags roman candidates only beside heading words", () => {
    const chapter = bySurface("Chapter IV opens at dawn.", "IV");
    expect(chapter?.known).toBe(false);
    expect(chapter?.representation).toBe("roman");
    expect(chapter?.value).toBe(4);
    expect(chapter?.candidateReason).toContain("candidate");
    expect(surfacesOf("The IV drip hung by the bed.")).toEqual([]);
    expect(findNumberForms("Chapter IV opens.", {
      includeCandidates: false,
    })).toEqual([]);
  });
});

describe("ranges and bounded quantities", () => {
  it("reads dash ranges with direction, span, and ratio", () => {
    const ranges = findNumberRanges("Wait 3–5 days, or 20–10 back.");
    expect(ranges).toHaveLength(2);
    expect(ranges[0]).toMatchObject({
      connector: "en-dash", direction: "ascending", span: 2,
      notationPair: "digit-digit", ambiguousConnector: false,
    });
    expect(ranges[0].ratio).toBeCloseTo(5 / 3);
    expect(ranges[1]).toMatchObject({
      direction: "descending", span: -10,
    });
    const forms = findNumberForms("Wait 3–5 days.");
    expect(forms.map((o) => o.rangeRole)).toEqual(["lower", "upper"]);
    expect(forms.every((o) => o.inRange)).toBe(true);
  });

  it("reads worded ranges and alternatives", () => {
    expect(findNumberRanges("ages three to five")[0]).toMatchObject({
      connector: "to", notationPair: "spelled-spelled", span: 2,
    });
    expect(findNumberRanges("between three and five")[0]?.connector)
      .toBe("between-and");
    expect(findNumberRanges("from 10 to 20")[0]?.connector).toBe("from-to");
    expect(findNumberRanges("three to 5 days")[0]?.notationPair)
      .toBe("spelled-digit");
    const alternative = findNumberRanges("three or four days")[0];
    expect(alternative).toMatchObject({
      connector: "or", rangeType: "alternative",
    });
  });

  it("marks the hyphen connector as carrying a subtraction reading", () => {
    const range = findNumberRanges("a 3-5 split")[0];
    expect(range?.connector).toBe("hyphen");
    expect(range?.ambiguousConnector).toBe(true);
    const profile = analyzeNumberProfile("a 3-5 split in the vote");
    expect(profile.notes.some((n) => n.includes("subtraction"))).toBe(true);
  });

  it("reads exactness markers before and after the quantity", () => {
    expect(bySurface("about forty people", "forty")).toMatchObject({
      exactness: "approximate-marked", exactnessMarker: "about",
    });
    expect(bySurface("at least seven people", "seven")?.exactness)
      .toBe("lower-bound");
    expect(bySurface("up to 100 people", "100")?.exactness)
      .toBe("upper-bound");
    expect(bySurface("exactly three people", "three")?.exactness)
      .toBe("exact-marked");
    expect(bySurface("twenty or so people", "twenty")?.exactness)
      .toBe("approximate-marked");
    expect(bySurface("20+ people", "20+")?.exactness).toBe("lower-bound");
    expect(bySurface("seven people", "seven")?.exactness).toBe("unmarked");
  });
});

describe("ambiguity", () => {
  it("leans one toward pronoun or count by nearby words", () => {
    const pronoun = numberAmbiguities("One should ask before entering.");
    expect(pronoun[0].leaningSenseId).toBe("pronoun");
    expect(pronoun[0].source).toBe("cue-words");
    const open = numberAmbiguities("The one sat there.");
    expect(open[0].senses.length).toBeGreaterThanOrEqual(3);
  });

  it("separates second the position from second the time unit", () => {
    expect(numberAmbiguities("She took second place in the race.")[0]
      .leaningSenseId).toBe("position");
    expect(numberAmbiguities("Wait a second, the kettle is singing.")[0]
      .leaningSenseId).toBe("time-unit");
    expect(numberAmbiguities("First, wash your hands, then eat.")[0]
      .leaningSenseId).toBe("before-others");
  });

  it("separates score, gross, and quarter by their rooms", () => {
    const score = numberAmbiguities(
      "Four score and seven years ago, the harbor froze.");
    expect(score.find((a) => a.key === "score")?.leaningSenseId)
      .toBe("collective");
    expect(numberAmbiguities("Her gross pay arrived Friday.")[0]
      .leaningSenseId).toBe("before-deductions");
    expect(numberAmbiguities("The quarter coin rolled under the meter.")[0]
      .leaningSenseId).toBe("coin");
    expect(numberAmbiguities("The other half stayed on the plate.")[0]
      .leaningSenseId).toBe("portion");
  });

  it("lets caller knowledge lean, recorded as the caller's", () => {
    const ambiguities = numberAmbiguities("The second sat there.", {
      knownSenses: { second: "time-unit" },
    });
    expect(ambiguities[0].leaningSenseId).toBe("time-unit");
    expect(ambiguities[0].source).toBe("caller-knowledge");
  });

  it("can leave ambiguous candidates out when the caller asks", () => {
    const forms = findNumberForms(
      "Score a goal, one should ask, three dogs ran.",
      { includeAmbiguousCandidates: false },
    );
    expect(forms.map((o) => o.surface)).toEqual(["three"]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted rows and drops malformed ones", () => {
    const clean = sanitizeNumberLexicon([
      { form: "mooncount", kind: "cardinal", value: 28 },
      { form: "", value: 1 },
      { form: "mooncount", value: 29 },
      "junk",
      { form: "handful-of-stars", kind: "bogus", value: "many",
        register: "bogus" },
    ]);
    expect(clean.map((e) => e.form))
      .toEqual(["mooncount", "handful-of-stars"]);
    expect(clean[1].kind).toBe("cardinal");
    expect(clean[1].value).toBeNull();
    expect(clean[1].register).toBe("neutral");
    expect(sanitizeNumberLexicon("nope")).toEqual([]);
    expect(sanitizeNumberLexicon(null)).toEqual([]);
  });

  it("wins over the catalog form for form", () => {
    const forms = findNumberForms("A dozen mooncount passed.", {
      lexicon: [
        { form: "mooncount", kind: "cardinal", value: 28,
          register: "literary", note: "one lunar cycle in the harbor count" },
        { form: "dozen", kind: "collective", value: 10,
          register: "formal" },
      ],
    });
    const moon = forms.find((o) => o.surface === "mooncount");
    expect(moon?.value).toBe(28);
    expect(moon?.register).toBe("literary");
    const dozen = forms.find((o) => o.surface === "dozen");
    expect(dozen?.value).toBe(10);
  });
});

describe("passage profile", () => {
  it("counts kinds, dresses, and density", () => {
    const text =
      "Three dogs and 3 cats met twenty-one birds at 50% of the harbor, twice.";
    const profile = analyzeNumberProfile(text);
    expect(profile.totalOccurrences).toBe(5);
    const kind = (v: string) =>
      profile.byKind.find((r) => r.value === v)?.count;
    expect(kind("cardinal")).toBe(4);
    expect(kind("multiplier")).toBe(1);
    expect(profile.spelledShare).toBeCloseTo(3 / 5);
    expect(profile.digitShare).toBeCloseTo(2 / 5);
    expect(profile.percentOccurrences).toBe(1);
    expect(profile.densityPer100Words).toBeCloseTo(
      (5 / profile.totalWords) * 100, 5);
    expect(profile.smallSample).toBe(true);
    expect(profile.notes.some((n) => n.includes("Small sample"))).toBe(true);
  });

  it("finds values in both dresses and the crossing figures", () => {
    const profile = analyzeNumberProfile(
      "Three dogs and 3 cats, twenty-one birds, 7 fish.");
    expect(profile.valuesInBothDresses).toEqual([3]);
    expect(profile.largestSpelledValue).toBe(21);
    expect(profile.smallestDigitValue).toBe(3);
    expect(profile.notes.some((n) => n.includes("both dresses"))).toBe(true);
  });

  it("counts sentence openings in each dress", () => {
    const profile = analyzeNumberProfile(
      "Three dogs ran home. 4 cats slept all afternoon long.");
    expect(profile.sentenceInitialSpelled).toBe(1);
    expect(profile.sentenceInitialDigit).toBe(1);
  });

  it("summarizes unitless values apart from percentages", () => {
    const profile = analyzeNumberProfile(
      "two dogs, 50% shade, ten cats, 4 birds");
    expect(profile.valueSummary.values).toEqual([2, 4, 10]);
    expect(profile.valueSummary.median).toBe(4);
    expect(profile.valueSummary.largest).toBe(10);
  });

  it("handles empty and number-free passages honestly", () => {
    const empty = analyzeNumberProfile("");
    expect(empty.totalWords).toBe(0);
    expect(empty.densityPer100Words).toBeNull();
    expect(empty.spelledShare).toBeNull();
    const plain = analyzeNumberProfile(
      "The quiet harbor held its breath while gulls circled over still water and nobody hurried anywhere at all that morning.");
    expect(plain.totalOccurrences).toBe(0);
    expect(plain.notes.some((n) => n.includes("No number forms"))).toBe(true);
  });

  it("caps evidence and words, reporting truncation", () => {
    const text = Array.from({ length: 30 }, () => "three").join(" ");
    const capped = analyzeNumberProfile(text, { maxEvidence: 5 });
    expect(capped.evidence).toHaveLength(5);
    expect(capped.totalOccurrences).toBe(30);
    const truncated = analyzeNumberProfile(text, { maxWords: 10 });
    expect(truncated.truncated).toBe(true);
    expect(truncated.totalWords).toBe(10);
    expect(truncated.totalOccurrences).toBe(10);
    expect(truncated.notes.some((n) => n.includes("capped"))).toBe(true);
  });

  it("counts ranges, soft edges, and ambiguous forms in the profile", () => {
    const profile = analyzeNumberProfile(
      "About 3–5 dogs, at least seven cats, one bird, three or four fish.");
    expect(profile.rangeCount).toBe(1);
    expect(profile.alternativeCount).toBe(1);
    expect(profile.approximateOccurrences).toBe(1);
    expect(profile.boundedOccurrences).toBe(1);
    expect(profile.ambiguousForms).toContain("one");
    expect(profile.settledOccurrences)
      .toBeLessThan(profile.totalOccurrences);
  });
});

describe("comparison and segments", () => {
  it("compares two textures without grading either", () => {
    const comparison = compareNumberTexts(
      "Three dogs and twenty-one cats slept.",
      "3 dogs, 21 cats, and 50% shade.",
    );
    expect(comparison.formsInBoth).toEqual([]);
    expect(comparison.formsOnlyInA).toContain("three");
    expect(comparison.formsOnlyInB).toContain("3");
    expect(comparison.spelledShareDelta).toBeLessThan(0);
    expect(comparison.representationDeltas.length).toBeGreaterThan(0);
  });

  it("tracks form arrivals and departures across segments", () => {
    const result = analyzeNumberSegments([
      { label: "ch1", text: "Three dogs and a dozen cats." },
      { label: "ch2", text: "3 dogs and 50% shade over 3–5 boats." },
      { label: "ch3", text: "The harbor was quiet all morning long." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual(["ch1", "ch2", "ch3"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].newForms).toContain("3");
    expect(result.shifts[0].droppedForms).toContain("three");
    expect(result.shifts[0].rangeCountDelta).toBe(1);
    expect(result.shifts[1].droppedForms).toContain("3");
  });

  it("sanitizes segment input", () => {
    expect(sanitizeNumberSegments([
      { label: " a ", text: "three" },
      { label: "", text: "x" },
      { text: "no label" },
      42,
    ])).toEqual([{ label: "a", text: "three" }]);
    expect(sanitizeNumberSegments("nope")).toEqual([]);
  });
});

describe("descriptions stay descriptive", () => {
  it("describes an entry with readings and note", () => {
    const text = describeNumberEntry(numberCatalogEntry("quarter")!);
    expect(text).toContain("fraction");
    expect(text).toContain("coin");
    const dozen = describeNumberEntry(numberCatalogEntry("dozen")!);
    expect(dozen).toContain("12");
  });

  it("describes occurrences, candidates, and open ambiguity", () => {
    const [third] = findNumberForms("The third sat there.");
    expect(describeNumberOccurrence(third))
      .toContain("candidates stay open");
    const [roman] = findNumberForms("Chapter IV opens.");
    expect(describeNumberOccurrence(roman)).toContain("candidate");
    const [range] = findNumberForms("Wait 3–5 days.");
    expect(describeNumberOccurrence(range)).toContain("range");
    expect(parseNumberSurface("twenty-one")?.value).toBe(21);
    expect(parseNumberSurface("3/4")?.value).toBe(0.75);
    expect(parseNumberSurface("three dogs")).toBeNull();
    expect(parseNumberSurface("banana")).toBeNull();
  });

  it("produces no verdict or replacement language in notes", () => {
    const profile = analyzeNumberProfile(
      "One score, 3-5 dogs, about forty cats, Chapter IV, 50% shade.");
    const banned = /\b(should|must|avoid|too many|unprofessional|incorrect|wrong|better|replace|instead use)\b/i;
    for (const note of profile.notes) {
      expect(note, note).not.toMatch(banned);
    }
    for (const item of NUMBER_CATALOG) {
      expect(item.note, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
    }
  });
});
