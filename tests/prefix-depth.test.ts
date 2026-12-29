// VersoPad wave 26 lane 7 — prefix depth (descriptive).
// src/wordlab/prefixDepth.ts: prefix inventory with function /
// productivity / stratum / stress / stacking order and homographic
// senses, single-word stack readings inherited from wordFamilies
// (candidate openings earned by hyphen or attested stem), negation
// scope wording, transparency, candidate building, list and
// passage productivity, profiles, comparison, and segments. The
// stance under test throughout: counted surface texture with
// caveats — never a quality verdict, never a suggested swap,
// homographic senses counted open rather than guessed.
import { describe, expect, it } from "vitest";
import {
  PREFIX_CATALOG,
  PREFIX_FUNCTIONS,
  PREFIX_FUNCTION_INFO,
  PREFIX_HOMOGRAPH_WORDS,
  PREFIX_OPAQUE_WORDS,
  PREFIX_PRODUCTIVITIES,
  PREFIX_TABLES_REVIEW_DUE,
  PREFIX_TABLES_VERSION,
  PREFIX_TRANSPARENCIES,
  PREFIX_TRANSPARENCY_EXAMPLES,
  analyzePrefixProfile,
  analyzePrefixSegments,
  analyzePrefixes,
  comparePrefixProfiles,
  comparePrefixTexts,
  describeNegationScope,
  describePrefixReading,
  findPrefixMates,
  groupWordsByPrefix,
  homographicPrefixes,
  normalizePrefixDisplay,
  predictPrefixSpelling,
  prefixAmbiguities,
  prefixCatalogEntry,
  prefixHomographWord,
  prefixProductivityInList,
  prefixSignature,
  prefixTransparencyEntry,
  prefixesByFunction,
  prefixesByProductivity,
  sanitizePrefixLexicon,
  sanitizePrefixSegments,
  suggestPrefixForms,
  tokenizePrefixText,
  type PrefixProfile,
} from "../src/wordlab/prefixDepth";
import { WORD_FAMILY_PREFIXES } from "../src/wordlab/wordFamilies";

const countOf = (profile: PrefixProfile, value: string) =>
  profile.byPrefix.find((c) => c.value === value)?.count ?? 0;

describe("the inventory", () => {
  it("is well-formed, review-dated, and covers every morphology prefix", () => {
    expect(PREFIX_TABLES_VERSION).toBe("prefix-depth-1");
    expect(PREFIX_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PREFIX_CATALOG.length).toBeGreaterThanOrEqual(70);
    const ids = new Set<string>();
    const displays = new Set<string>();
    for (const entry of PREFIX_CATALOG) {
      expect(ids.has(entry.id), entry.id).toBe(false);
      ids.add(entry.id);
      expect(displays.has(entry.display), entry.display).toBe(false);
      displays.add(entry.display);
      expect(entry.display).toBe(normalizePrefixDisplay(entry.display));
      expect(PREFIX_FUNCTIONS).toContain(entry.fn);
      expect(PREFIX_PRODUCTIVITIES).toContain(entry.productivity);
      expect(entry.gloss.length).toBeGreaterThan(15);
      expect(entry.examples.length).toBeGreaterThanOrEqual(2);
      expect(entry.attachesTo.length).toBeGreaterThanOrEqual(1);
      expect([1, 2]).toContain(entry.orderClass);
      expect(entry.senses.length).toBeGreaterThanOrEqual(1);
      const senseIds = new Set(entry.senses.map((s) => s.senseId));
      expect(senseIds.size).toBe(entry.senses.length);
      for (const sense of entry.senses) {
        expect(PREFIX_FUNCTIONS).toContain(sense.fn);
        expect(sense.gloss.length).toBeGreaterThan(10);
      }
      for (const variant of entry.variants) {
        expect(variant).toBe(normalizePrefixDisplay(variant));
        expect(variant).not.toBe(entry.display);
      }
    }
    // Every opening wordFamilies can segment has inventory depth.
    for (const prefix of WORD_FAMILY_PREFIXES) {
      expect(prefixCatalogEntry(prefix.display), prefix.display).toBeDefined();
    }
    // Function info covers the whole function vocabulary.
    expect(PREFIX_FUNCTION_INFO.map((f) => f.fn).sort()).toEqual(
      [...PREFIX_FUNCTIONS].sort(),
    );
    for (const info of PREFIX_FUNCTION_INFO) {
      expect(info.description.length).toBeGreaterThan(30);
    }
  });

  it("carries the named openings with authored glosses", () => {
    for (const display of [
      "un-", "re-", "pre-", "over-", "under-", "out-", "mis-", "dis-",
      "anti-", "pro-", "co-", "inter-", "trans-", "sub-", "super-",
      "hyper-", "hypo-", "micro-", "macro-", "auto-", "self-",
      "cross-", "counter-", "non-", "de-", "ex-", "post-", "semi-",
      "multi-", "mini-", "mega-", "pseudo-", "meta-", "mal-",
    ]) {
      expect(prefixCatalogEntry(display), display).toBeDefined();
    }
    expect(prefixCatalogEntry("self-")?.fn).toBe("self-relation");
    expect(prefixCatalogEntry("cross-")?.fn).toBe("position-direction");
    expect(prefixCatalogEntry("counter-")?.fn).toBe("opposition");
    expect(prefixCatalogEntry("hyper-")?.fn).toBe("degree-excess");
    expect(prefixCatalogEntry("hypo-")?.fn).toBe("degree-insufficiency");
  });

  it("looks entries up by display, variant, bare form, and id", () => {
    expect(prefixCatalogEntry("un-")?.id).toBe("un");
    expect(prefixCatalogEntry("un")?.id).toBe("un");
    expect(prefixCatalogEntry("UN-")?.id).toBe("un");
    expect(prefixCatalogEntry("im-")?.id).toBe("in");
    expect(prefixCatalogEntry("il-")?.id).toBe("in");
    expect(prefixCatalogEntry("ir-")?.id).toBe("in");
    expect(prefixCatalogEntry("an-")?.id).toBe("a");
    expect(prefixCatalogEntry("em-")?.id).toBe("en");
    expect(prefixCatalogEntry("self")?.display).toBe("self-");
    expect(prefixCatalogEntry("void-")).toBeUndefined();
    expect(normalizePrefixDisplay("  Un ")).toBe("un-");
    expect(normalizePrefixDisplay("")).toBe("");
    expect(normalizePrefixDisplay("-")).toBe("");
  });

  it("groups by function and productivity", () => {
    const negation = prefixesByFunction("negation").map((e) => e.display);
    expect(negation).toEqual(
      expect.arrayContaining(["un-", "non-", "in-", "a-", "dis-"]),
    );
    const high = prefixesByProductivity("high").map((e) => e.display);
    expect(high).toEqual(
      expect.arrayContaining(["un-", "re-", "self-", "non-", "pre-"]),
    );
    expect(prefixesByProductivity("closed").map((e) => e.display)).toEqual(
      expect.arrayContaining(["be-", "bene-", "eu-"]),
    );
  });

  it("names the homographic prefixes and their senses", () => {
    const homographic = homographicPrefixes().map((e) => e.display);
    expect(homographic).toEqual(
      expect.arrayContaining([
        "un-", "in-", "re-", "over-", "under-", "dis-", "pro-", "ex-",
        "out-", "counter-", "cross-", "anti-", "sub-", "super-",
      ]),
    );
    const un = prefixCatalogEntry("un-")!;
    expect(un.senses.map((s) => s.senseId)).toEqual(["not", "reverse"]);
    const inEntry = prefixCatalogEntry("in-")!;
    expect(inEntry.senses.map((s) => s.senseId)).toEqual(["not", "into"]);
    const over = prefixCatalogEntry("over-")!;
    expect(over.senses.map((s) => s.fn)).toEqual([
      "degree-excess", "position-direction",
    ]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted entries and keeps the last definition", () => {
    const cleaned = sanitizePrefixLexicon([
      { display: "void", gloss: "emptied of", fn: "negation", productivity: "high" },
      { display: "void-", gloss: "hollowed out", fn: "bogus", productivity: "bogus" },
      { display: "", gloss: "no display" },
      "not an object",
      null,
      { gloss: "no display field" },
    ]);
    expect(cleaned).toEqual([{ display: "void-", gloss: "hollowed out" }]);
    expect(sanitizePrefixLexicon("nope")).toEqual([]);
    expect(sanitizePrefixLexicon(undefined)).toEqual([]);
  });

  it("lets the writer's tagging win over the inventory", () => {
    const reading = analyzePrefixes("unhappy", {
      lexicon: [{ display: "un-", gloss: "the writer's own un-", fn: "negation" }],
    });
    expect(reading.outermost?.source).toBe("caller");
    expect(reading.outermost?.gloss).toBe("the writer's own un-");
  });

  it("reads a coined opening at a hyphen or before an attested stem", () => {
    const lexicon = [{ display: "void-", gloss: "emptied of", fn: "negation" as const }];
    const hyphenated = analyzePrefixes("void-walker", { lexicon });
    expect(hyphenated.outermost?.display).toBe("void-");
    expect(hyphenated.outermost?.source).toBe("caller");
    expect(hyphenated.immediateStem).toBe("walker");
    expect(hyphenated.stem).toBe("walk");
    expect(hyphenated.suffixDisplays).toEqual(["-er"]);
    const solid = analyzePrefixes("voidwalker", {
      lexicon, knownWords: ["walker"],
    });
    expect(solid.outermost?.display).toBe("void-");
    // Without attestation or hyphen, the coined opening stays unclaimed.
    expect(analyzePrefixes("voidwalker", { lexicon }).hasPrefix).toBe(false);
  });
});

describe("spelling at the seam", () => {
  it("assimilates in- and en-, and varies a-/an-", () => {
    expect(predictPrefixSpelling("in-", "possible")).toMatchObject({
      form: "impossible", adjustment: "assimilation",
    });
    expect(predictPrefixSpelling("in-", "legal")?.form).toBe("illegal");
    expect(predictPrefixSpelling("in-", "regular")?.form).toBe("irregular");
    expect(predictPrefixSpelling("in-", "visible")?.form).toBe("invisible");
    expect(predictPrefixSpelling("a-", "typical")?.form).toBe("atypical");
    expect(predictPrefixSpelling("a-", "aerobic")).toMatchObject({
      form: "anaerobic", adjustment: "vowel-variant",
    });
    expect(predictPrefixSpelling("en-", "power")?.form).toBe("empower");
    expect(predictPrefixSpelling("en-", "able")?.form).toBe("enable");
  });

  it("offers hyphen and solid spellings as living alternates", () => {
    const self = predictPrefixSpelling("self-", "aware")!;
    expect(self.form).toBe("self-aware");
    expect(self.alternateForm).toBe("selfaware");
    expect(self.adjustment).toBe("hyphen-candidate");
    const un = predictPrefixSpelling("un-", "happy")!;
    expect(un.form).toBe("unhappy");
    expect(un.alternateForm).toBe("un-happy");
    expect(predictPrefixSpelling("", "happy")).toBeNull();
    expect(predictPrefixSpelling("un-", "")).toBeNull();
    expect(predictPrefixSpelling("un-", "two words")).toBeNull();
  });
});

describe("single-word readings", () => {
  it("reads un- with scope stem, signature, and open senses", () => {
    const reading = analyzePrefixes("unhappy");
    expect(reading.hasPrefix).toBe(true);
    expect(reading.outermost?.display).toBe("un-");
    expect(reading.stem).toBe("happy");
    expect(reading.immediateStem).toBe("happy");
    expect(reading.signature).toBe("un-");
    expect(reading.label).toBe("un- + happy");
    expect(reading.transparency).toBe("transparent");
    const ambiguity = reading.ambiguities.find((a) => a.display === "un-")!;
    expect(ambiguity.candidates.map((c) => c.senseId)).toEqual(["not", "reverse"]);
    expect(ambiguity.leaning).toBeNull();
    expect(reading.negation.kind).toBe("negation-or-reversal");
    expect(reading.negation.wording).toContain("scopes over the whole of “happy”");
  });

  it("leans un- from caller stem knowledge and sense tags", () => {
    const adjective = analyzePrefixes("unhappy", {
      knownAdjectiveStems: ["happy"],
    });
    expect(adjective.ambiguities[0].leaning).toBe("not");
    expect(adjective.negation.kind).toBe("opposite-pole");
    const verb = analyzePrefixes("untie", { knownVerbStems: ["tie"] });
    expect(verb.ambiguities[0].leaning).toBe("reverse");
    expect(verb.negation.kind).toBe("reversal");
    const tagged = analyzePrefixes("untie", {
      senseTags: { "un-": "reverse" },
    });
    expect(tagged.ambiguities[0].leaning).toBe("reverse");
    expect(tagged.ambiguities[0].leaningReason).toContain("caller tags");
  });

  it("scopes negation over the suffixed stem and shows bracketings", () => {
    const reading = analyzePrefixes("unbreakable");
    expect(reading.stem).toBe("break");
    expect(reading.immediateStem).toBe("breakable");
    expect(reading.suffixDisplays).toEqual(["-able"]);
    expect(reading.label).toBe("un- + break + -able");
    expect(reading.negation.kind).toBe("opposite-pole");
    expect(reading.negation.bracketings).toHaveLength(2);
    expect(reading.negation.bracketings[0]).toContain("un- + [break + -able]");
    expect(reading.negation.bracketings[1]).toContain("[un- + break] + -able");
    expect(reading.transparency).toBe("transparent");
  });

  it("words non-, in-, and a- negation flavors descriptively", () => {
    const non = analyzePrefixes("nonfiction");
    expect(non.outermost?.display).toBe("non-");
    expect(non.negation.kind).toBe("classification");
    expect(non.negation.wording).toContain("not-this class");
    const impossible = analyzePrefixes("impossible", {
      knownWords: ["possible"],
    });
    expect(impossible.outermost?.display).toBe("im-");
    expect(impossible.outermost?.canonicalDisplay).toBe("in-");
    expect(impossible.immediateStem).toBe("possible");
    expect(impossible.negation.kind).toBe("absence");
    expect(impossible.transparency).toBe("transparent");
    expect(impossible.transparencyBasis).toBe("attested");
    const illegal = analyzePrefixes("illegal");
    expect(illegal.outermost?.canonicalDisplay).toBe("in-");
    expect(illegal.stem).toBe("legal");
    const amoral = analyzePrefixes("amoral", { knownWords: ["moral"] });
    expect(amoral.outermost?.display).toBe("a-");
    expect(amoral.negation.kind).toBe("absence");
  });

  it("leans in- from part of speech, otherwise leaves it open", () => {
    const adjective = analyzePrefixes("invisible", {
      partOfSpeech: "adjective",
    });
    expect(adjective.outermost?.display).toBe("in-");
    expect(adjective.ambiguities[0].leaning).toBe("not");
    const verb = analyzePrefixes("input", { partOfSpeech: "verb" });
    expect(verb.ambiguities[0].leaning).toBe("into");
    const open = analyzePrefixes("invisible");
    expect(open.ambiguities[0].leaning).toBeNull();
    expect(open.transparency).toBe("unresolved");
  });

  it("reads degree, position, opposition, and error openings", () => {
    expect(analyzePrefixes("overcook").outermost?.fn).toBe("degree-excess");
    expect(analyzePrefixes("undercook").outermost?.fn).toBe("degree-insufficiency");
    expect(analyzePrefixes("outrun").outermost?.display).toBe("out-");
    expect(analyzePrefixes("misread").outermost?.fn).toBe("error-quality");
    expect(analyzePrefixes("dishonest").stem).toBe("honest");
    expect(analyzePrefixes("antiwar").outermost?.fn).toBe("opposition");
    expect(analyzePrefixes("preview").outermost?.fn).toBe("time-order");
    expect(analyzePrefixes("counterattack").outermost?.display).toBe("counter-");
    expect(analyzePrefixes("redo").stem).toBe("do");
    const over = analyzePrefixes("overcook");
    expect(over.ambiguities[0].candidates.map((c) => c.senseId)).toEqual([
      "too-much", "above-across",
    ]);
    expect(over.ambiguities[0].leaning).toBeNull();
  });

  it("stacks prefixes outer-to-inner with scope stems", () => {
    const reading = analyzePrefixes("unmistakable");
    expect(reading.stackingDepth).toBe(2);
    expect(reading.signature).toBe("un->mis-");
    expect(reading.outermost?.display).toBe("un-");
    expect(reading.innermost?.display).toBe("mis-");
    expect(reading.immediateStem).toBe("mistakable");
    expect(reading.layers[0].scopeStem).toBe("mistakable");
    expect(reading.layers[0].position).toBe(0);
    expect(reading.layers[1].position).toBe(1);
    expect(prefixSignature("unmistakable")).toBe("un->mis-");
    const long = analyzePrefixes("antidisestablishmentarianism");
    expect(long.stackingDepth).toBeGreaterThanOrEqual(2);
    expect(long.signature.startsWith("anti->dis-")).toBe(true);
  });

  it("reads hyphenated seams, including stacked kinship", () => {
    const self = analyzePrefixes("self-aware");
    expect(self.outermost?.display).toBe("self-");
    expect(self.outermost?.hyphenated).toBe(true);
    expect(self.stem).toBe("aware");
    expect(self.confidence).toBe("high");
    const kin = analyzePrefixes("great-grandmother");
    expect(kin.layers.map((l) => l.display)).toEqual(["great-", "grand-"]);
    expect(kin.stem).toBe("mother");
    expect(kin.stackingDepth).toBe(2);
    const resign = analyzePrefixes("re-sign");
    expect(resign.outermost?.display).toBe("re-");
    expect(resign.ambiguities[0].leaning).toBe("again");
    const ex = analyzePrefixes("ex-president");
    expect(ex.layers.map((l) => l.display)).toEqual(["ex-"]);
    expect(ex.ambiguities[0].leaning).toBe("former");
    // A compound hyphen is not a prefix seam.
    expect(analyzePrefixes("well-known").hasPrefix).toBe(false);
  });

  it("earns candidate prefixes only by hyphen or attested stem", () => {
    const attested = analyzePrefixes("crossroad", { knownWords: ["road"] });
    expect(attested.outermost?.display).toBe("cross-");
    expect(attested.outermost?.source).toBe("candidate");
    expect(attested.stem).toBe("road");
    expect(analyzePrefixes("crossroad").hasPrefix).toBe(false);
    expect(analyzePrefixes("selfless").hasPrefix).toBe(false);
    const grandmother = analyzePrefixes("grandmother");
    expect(grandmother.outermost?.display).toBe("grand-");
    expect(grandmother.stem).toBe("mother");
    const befriend = analyzePrefixes("befriend", { knownWords: ["friend"] });
    expect(befriend.outermost?.display).toBe("be-");
    expect(befriend.outermost?.yields).toBe("verb");
  });

  it("leaves opaque lookalikes whole", () => {
    for (const word of ["uncle", "understand", "pretend", "prevent", "become"]) {
      const reading = analyzePrefixes(word);
      expect(reading.hasPrefix, word).toBe(false);
      expect(reading.opaque, word).toBe(true);
    }
    expect(PREFIX_OPAQUE_WORDS).toContain("pretend");
    expect(analyzePrefixes("metal").hasPrefix).toBe(false);
    expect(analyzePrefixes("panic").hasPrefix).toBe(false);
    expect(analyzePrefixes("minister").hasPrefix).toBe(false);
    expect(analyzePrefixes("children").irregular).toBe(true);
    expect(analyzePrefixes("").word).toBe("");
    expect(analyzePrefixes("happy").transparency).toBe("not-applicable");
  });

  it("reports transparency from the authored table and segmentation", () => {
    expect(analyzePrefixes("mistake").transparency).toBe("semi-transparent");
    expect(analyzePrefixes("mistake").outermost?.display).toBe("mis-");
    expect(analyzePrefixes("return").transparency).toBe("semi-transparent");
    expect(analyzePrefixes("understand").transparency).toBe("opaque");
    expect(prefixTransparencyEntry("unhappy")?.transparency).toBe("transparent");
    expect(prefixTransparencyEntry("flibberty")).toBeUndefined();
    for (const example of PREFIX_TRANSPARENCY_EXAMPLES) {
      expect(PREFIX_TRANSPARENCIES).toContain(example.transparency);
      expect(example.confidence).toBeGreaterThan(0);
      expect(example.confidence).toBeLessThanOrEqual(1);
    }
  });

  it("surfaces whole-word homographs without settling them", () => {
    const resign = analyzePrefixes("resign");
    expect(resign.notes.join(" ")).toContain("two readings");
    expect(prefixHomographWord("resign")?.readings).toHaveLength(2);
    expect(prefixHomographWord("unionized")?.readings[1].segmentation).toContain("un-");
    expect(prefixHomographWord("happy")).toBeUndefined();
    for (const homograph of PREFIX_HOMOGRAPH_WORDS) {
      expect(homograph.readings.length).toBeGreaterThanOrEqual(2);
      expect(homograph.note.length).toBeGreaterThan(20);
    }
  });

  it("describes readings and negation scope without verdicts", () => {
    const description = describePrefixReading(analyzePrefixes("unhappy"));
    expect(description).toContain("un-");
    expect(description).toContain("not an etymology or a correctness judgment");
    expect(description).not.toMatch(/\bshould\b|\bbetter\b|\breplace\b/i);
    const scope = describeNegationScope("nonfiction");
    expect(scope.kind).toBe("classification");
    expect(describeNegationScope("happy").present).toBe(false);
    expect(prefixAmbiguities("unhappy")[0].display).toBe("un-");
    expect(describePrefixReading(analyzePrefixes("happy"))).toContain(
      "no prefix this reading claims",
    );
  });

  it("is deterministic and does not mutate caller input", () => {
    const known = ["road", "possible"];
    const first = analyzePrefixes("crossroad", { knownWords: known });
    const second = analyzePrefixes("crossroad", { knownWords: known });
    expect(second).toEqual(first);
    expect(known).toEqual(["road", "possible"]);
  });
});

describe("building and grouping", () => {
  it("suggests candidate forms, attested first, existence unclaimed", () => {
    const candidates = suggestPrefixForms("happy", {
      knownWords: ["unhappy"],
    });
    expect(candidates[0].form).toBe("unhappy");
    expect(candidates[0].attested).toBe(true);
    expect(candidates.slice(1).every((c) => !c.attested)).toBe(true);
    const negation = suggestPrefixForms("happy", {
      functions: ["negation"], minProductivity: "low", limit: 50,
    });
    expect(negation.every((c) => c.fn === "negation")).toBe(true);
    expect(negation.map((c) => c.display)).toContain("in-");
    const verbStem = suggestPrefixForms("do", { stemPos: "verb", limit: 50 });
    expect(verbStem.map((c) => c.display)).toContain("un-");
    expect(verbStem.map((c) => c.display)).not.toContain("non-");
    expect(suggestPrefixForms("two words")).toEqual([]);
  });

  it("groups by outermost prefix and finds mates", () => {
    const words = ["unhappy", "untie", "redo", "happy", "impossible", "possible"];
    const groups = groupWordsByPrefix(words);
    const un = groups.find((g) => g.display === "un-")!;
    expect(un.words).toEqual(["unhappy", "untie"]);
    expect(groups.find((g) => g.display === "in-")?.words).toEqual(["impossible"]);
    expect(findPrefixMates("unhappy", words)).toEqual(["untie"]);
    expect(findPrefixMates("happy", words)).toEqual([]);
    const stacked = ["unmistakable", "unmistakably", "unhappy", "mistake"];
    expect(
      findPrefixMates("unmistakable", stacked, { match: "any" }),
    ).toContain("mistake");
  });

  it("counts list productivity by distinct stems, not just types", () => {
    const words = [
      "unhappy", "unkind", "unfair", "unwise", "unaware",
      "happy", "kind", "fair", "wise", "aware",
      "redo", "rewrite", "do", "write",
    ];
    const productivity = prefixProductivityInList(words);
    const un = productivity.find((p) => p.display === "un-")!;
    expect(un.typeCount).toBe(5);
    expect(un.distinctStems).toBe(5);
    expect(un.spread).toBe("broad");
    expect(un.catalogProductivity).toBe("high");
    const re = productivity.find((p) => p.display === "re-")!;
    expect(re.distinctStems).toBe(2);
    expect(re.spread).toBe("narrow");
    expect(productivity[0].display).toBe("un-");
  });
});

describe("passage profile", () => {
  it("tokenizes hyphenated forms whole with offsets", () => {
    const text = "A self-aware re-sign, twice.";
    const tokens = tokenizePrefixText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "a", "self-aware", "re-sign", "twice",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });

  it("profiles prefixed share, negation, hyphens, and evidence", () => {
    const text =
      "The unhappy, self-aware singer crossed the road at the crossroad, " +
      "redoing the unbreakable lock with nonfiction in hand.";
    const profile = analyzePrefixProfile(text);
    expect(profile.wordCount).toBeGreaterThan(10);
    expect(profile.prefixedTokenCount).toBeGreaterThanOrEqual(6);
    expect(countOf(profile, "un-")).toBe(2);
    expect(countOf(profile, "self-")).toBe(1);
    expect(countOf(profile, "cross-")).toBe(1);
    expect(profile.negationTokenCount).toBe(3);
    expect(profile.hyphenatedTokenCount).toBe(1);
    expect(profile.sampleStatus).toBe("small-sample");
    for (const evidence of profile.evidence) {
      expect(text.slice(evidence.start, evidence.end)).toBe(evidence.text);
    }
    expect(profile.summary.join(" ")).not.toMatch(/\bshould\b|\breplace\b/i);
    expect(profile.caveats.join(" ")).toContain("not a correctness judgment");
  });

  it("counts passage productivity by spread across stems", () => {
    const text =
      "unhappy unhappy unhappy unkind unfair unwise unaware " +
      "happy kind fair wise aware";
    const profile = analyzePrefixProfile(text);
    const un = profile.productivity.find((p) => p.display === "un-")!;
    expect(un.tokenCount).toBe(7);
    expect(un.typeCount).toBe(5);
    expect(un.distinctStems).toBe(5);
    expect(un.spread).toBe("broad");
    expect(profile.mostFrequentPrefix).toBe("un-");
    expect(profile.summary.join(" ")).toContain("living pattern");
  });

  it("states opaque, ambiguous, and empty shares honestly", () => {
    const opaque = analyzePrefixProfile("uncle understand pretend happy");
    expect(opaque.opaqueTokenCount).toBe(3);
    expect(opaque.prefixedTokenCount).toBe(0);
    expect(opaque.prefixedShare).toBe(0);
    const ambiguous = analyzePrefixProfile("unhappy overcook redo");
    expect(ambiguous.ambiguousTokenCount).toBe(3);
    const empty = analyzePrefixProfile("");
    expect(empty.wordCount).toBe(0);
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.prefixedShare).toBeNull();
    expect(empty.mostFrequentPrefix).toBeNull();
    const capped = analyzePrefixProfile("unhappy ".repeat(20), {
      maxWords: 5, maxEvidence: 2,
    });
    expect(capped.wordCount).toBe(5);
    expect(capped.truncatedByWordCap).toBe(true);
    expect(capped.evidence).toHaveLength(2);
    expect(capped.evidenceTruncated).toBe(true);
  });

  it("compares profiles as texture, never as verdict", () => {
    const comparison = comparePrefixTexts(
      "unhappy unkind unfair unhappy unkind",
      "overcook undercook outrun overcook undercook",
    );
    expect(comparison.functionDeltas.length).toBeGreaterThan(0);
    expect(comparison.summary).toContain("not a verdict");
    const same = comparePrefixProfiles(
      analyzePrefixProfile("happy kind fair"),
      analyzePrefixProfile("wise aware calm"),
    );
    expect(same.summary).toContain("same at this grain");
  });

  it("profiles segments with distinctive and shared prefixes", () => {
    const result = analyzePrefixSegments([
      { label: "Verse", text: "unhappy unkind redo unhappy" },
      { label: "Chorus", text: "overcook unhappy overcook self-aware" },
      { label: "Bridge", text: "happy kind fair" },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse", "Chorus", "Bridge",
    ]);
    expect(result.segments[0].distinctivePrefixes).toContain("re-");
    expect(result.segments[1].distinctivePrefixes).toContain("over-");
    const shared = result.sharedPrefixes.find((s) => s.display === "un-")!;
    expect(shared.labels).toEqual(["Verse", "Chorus"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].fromLabel).toBe("Verse");
    expect(result.caveats.join(" ")).toContain("code-switching craft");
    expect(sanitizePrefixSegments([{ text: "unhappy" }, { label: 3 }, "x"]))
      .toEqual([{ label: "Segment 1", text: "unhappy" }]);
    expect(sanitizePrefixSegments("nope")).toEqual([]);
  });
});
