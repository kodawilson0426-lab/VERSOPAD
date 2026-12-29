// VersoPad wave 22 lane 7 — suffix depth (descriptive).
// src/wordlab/suffixDepth.ts: suffix catalog with function /
// productivity / stratum / stress / stacking order, single-word
// stack readings inherited from wordFamilies, spelling at the seam,
// honest ambiguity, suffixoids, candidate building, passage
// profiles, comparison, and segments. The stance under test
// throughout: counted surface texture with caveats — never a
// quality verdict, never a correctness judgment, ambiguous endings
// counted unresolved rather than guessed.
import { describe, expect, it } from "vitest";
import {
  SUFFIX_CATALOG,
  SUFFIX_FUNCTIONS,
  SUFFIX_FUNCTION_INFO,
  SUFFIX_OPAQUE_WORDS,
  SUFFIX_PRODUCTIVITIES,
  SUFFIX_TABLES_REVIEW_DUE,
  SUFFIX_TABLES_VERSION,
  analyzeSuffixProfile,
  analyzeSuffixSegments,
  analyzeSuffixes,
  classifySpellingAdjustment,
  compareSuffixProfiles,
  compareSuffixTexts,
  describeSuffixReading,
  findSuffixMates,
  groupWordsBySuffix,
  normalizeSuffixDisplay,
  predictSuffixSpelling,
  sanitizeSuffixLexicon,
  sanitizeSuffixSegments,
  suggestSuffixForms,
  suffixAmbiguities,
  suffixCatalogEntry,
  suffixSignature,
  suffixesByFunction,
  suffixesByProductivity,
  tokenizeSuffixText,
  type SuffixProfile,
} from "../src/wordlab/suffixDepth";
import { WORD_FAMILY_SUFFIXES } from "../src/wordlab/wordFamilies";

const countOf = (profile: SuffixProfile, value: string) =>
  profile.bySuffix.find((c) => c.value === value)?.count ?? 0;
const outerOf = (profile: SuffixProfile, value: string) =>
  profile.byOutermostFunction.find((c) => c.value === value)?.count ?? 0;

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers every morphology suffix", () => {
    expect(SUFFIX_TABLES_VERSION).toBe("suffix-depth-1");
    expect(SUFFIX_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(SUFFIX_CATALOG.length).toBeGreaterThanOrEqual(65);
    const ids = new Set<string>();
    const displays = new Set<string>();
    for (const entry of SUFFIX_CATALOG) {
      expect(ids.has(entry.id), entry.id).toBe(false);
      ids.add(entry.id);
      expect(displays.has(entry.display), entry.display).toBe(false);
      displays.add(entry.display);
      expect(SUFFIX_FUNCTIONS).toContain(entry.fn);
      expect(SUFFIX_PRODUCTIVITIES).toContain(entry.productivity);
      expect(entry.gloss.length).toBeGreaterThan(15);
      expect(entry.examples.length).toBeGreaterThanOrEqual(2);
      expect(entry.attachesTo.length).toBeGreaterThanOrEqual(1);
      expect([1, 2, 3]).toContain(entry.orderClass);
      for (const variant of entry.variants) {
        // s' normalizes to the canonical possessive 's.
        if (variant !== "s'") {
          expect(variant).toBe(normalizeSuffixDisplay(variant));
        }
        expect(variant).not.toBe(entry.display);
      }
    }
    // Every ending wordFamilies can segment has catalog depth.
    // The one composite display expands into its two layers.
    for (const suffix of WORD_FAMILY_SUFFIXES) {
      for (const display of suffix.display.split(" + ")) {
        expect(suffixCatalogEntry(display), display).toBeDefined();
      }
    }
    // Function info covers the whole function vocabulary.
    expect(SUFFIX_FUNCTION_INFO.map((f) => f.fn).sort()).toEqual(
      [...SUFFIX_FUNCTIONS].sort(),
    );
    for (const info of SUFFIX_FUNCTION_INFO) {
      expect(info.description.length).toBeGreaterThan(30);
    }
  });

  it("looks entries up by display, variant, bare form, and id", () => {
    expect(suffixCatalogEntry("-ness")?.id).toBe("ness");
    expect(suffixCatalogEntry("ness")?.display).toBe("-ness");
    expect(suffixCatalogEntry("-isation")?.display).toBe("-ization");
    expect(suffixCatalogEntry("-ised")?.display).toBe("-ized");
    expect(suffixCatalogEntry("possessive-s")?.display).toBe("'s");
    expect(suffixCatalogEntry("-zzz")).toBeUndefined();
    expect(normalizeSuffixDisplay("  Ness ")).toBe("-ness");
    expect(normalizeSuffixDisplay("’s")).toBe("'s");
    expect(normalizeSuffixDisplay("")).toBe("");
    expect(suffixesByFunction("diminutive").map((e) => e.display)).toEqual(
      ["-let", "-ette", "-ling"],
    );
    const closed = suffixesByProductivity("closed").map((e) => e.display);
    expect(closed).toContain("-th");
    expect(closed).toContain("-ure");
    // Variety spellings are equals in the gloss, never ranked.
    expect(suffixCatalogEntry("-ize")?.gloss).toContain("another variety spelling");
    expect(suffixCatalogEntry("-ize")?.gloss).not.toMatch(/correct|preferred/i);
  });
});

describe("single-word stack readings", () => {
  it("reads a two-layer native stack with its POS path", () => {
    const reading = analyzeSuffixes("hopelessness", { knownWords: ["hope"] });
    expect(reading.stem).toBe("hope");
    expect(reading.label).toBe("hope + -less + -ness");
    expect(reading.signature).toBe("-less>-ness");
    expect(reading.stackingDepth).toBe(2);
    expect(reading.derivationalDepth).toBe(2);
    expect(reading.inflectionCount).toBe(0);
    expect(reading.innermost?.display).toBe("-less");
    expect(reading.outermost?.fn).toBe("abstract-state");
    expect(reading.layers.map((l) => l.position)).toEqual([0, 1]);
    expect(reading.posPath).toEqual(["noun/verb", "adjective", "noun"]);
    expect(reading.confidence).toBe("high");
    expect(describeSuffixReading(reading)).toContain("hope + -less");
    expect(describeSuffixReading(reading)).toContain("not an etymology");
  });

  it("reads inflection outermost over derivation (singers, teachers)", () => {
    const reading = analyzeSuffixes("singers", { knownWords: ["sing"] });
    expect(reading.signature).toBe("-er>-s");
    expect(reading.outermost?.fn).toBe("inflection");
    expect(reading.outermost?.orderClass).toBe(3);
    expect(reading.inflectionCount).toBe(1);
    expect(reading.derivationalDepth).toBe(1);
    expect(reading.orderNotes).toEqual([]);
  });

  it("reads a three-layer Latinate stack (nationalization)", () => {
    const reading = analyzeSuffixes("nationalization");
    expect(reading.signature).toBe("-al>-ize>-ation");
    expect(reading.stackingDepth).toBe(3);
    expect(reading.outermost?.fn).toBe("nominalization");
    expect(reading.layers.every((l) => l.orderClass === 1)).toBe(true);
    expect(reading.orderNotes.join(" ")).toContain("3-layer stack");
    expect(reading.adjustments.map((a) => a.kind)).toContain("silent-e-drop");
  });

  it("expands the composite -less + -ly and reads -ful + -ly", () => {
    expect(suffixSignature("hopelessly", { knownWords: ["hope"] })).toBe("-less>-ly");
    const carefully = analyzeSuffixes("carefully", { knownWords: ["care"] });
    expect(carefully.signature).toBe("-ful>-ly");
    expect(carefully.posPath).toEqual(["noun/verb", "adjective", "adverb"]);
  });

  it("keeps variety spellings as variants of one ending", () => {
    const reading = analyzeSuffixes("modernisation");
    expect(reading.layers[0].display).toBe("-isation");
    expect(reading.layers[0].canonicalDisplay).toBe("-ization");
    expect(reading.signature).toBe("-ization");
    expect(reading.stem).toBe("modern");
    expect(reading.outermost?.fn).toBe("nominalization");
    // Same collapse for -ised/-ising without a known-word list,
    // while a fuller -ize + -ation stack stays segmented.
    expect(analyzeSuffixes("modernised").signature).toBe("-ized");
    expect(analyzeSuffixes("modernising").signature).toBe("-izing");
    expect(analyzeSuffixes("organization").signature).toBe("-ize>-ation");
  });

  it("notes the -ibility order exception descriptively, never as error", () => {
    const reading = analyzeSuffixes("readability", { knownWords: ["read"] });
    expect(reading.signature).toBe("-able>-ity");
    expect(reading.adjustments.map((a) => a.kind)).toContain("ble-to-bil");
    const notes = reading.orderNotes.join(" ");
    expect(notes).toContain("-ibility");
    expect(notes).toContain("not a rule");
    expect(notes).not.toMatch(/incorrect|wrong|mistake/i);
  });

  it("leaves opaque lookalikes whole, including suffix guards", () => {
    for (const word of ["king", "story", "mother", "business", "apology", "worship"]) {
      const reading = analyzeSuffixes(word);
      expect(reading.hasSuffix, word).toBe(false);
      expect(reading.opaque, word).toBe(true);
      expect(reading.signature, word).toBe("");
    }
    expect(SUFFIX_OPAQUE_WORDS).toContain("business");
    expect(describeSuffixReading(analyzeSuffixes("king"))).toContain(
      "no suffix this reading claims",
    );
  });

  it("reports irregular forms without inventing a suffix surface", () => {
    for (const [word, stem] of [["children", "child"], ["went", "go"], ["better", "good"]] as const) {
      const reading = analyzeSuffixes(word);
      expect(reading.irregular, word).toBe(true);
      expect(reading.stem, word).toBe(stem);
      expect(reading.layers, word).toEqual([]);
    }
    expect(describeSuffixReading(analyzeSuffixes("children"))).toContain("irregular form");
  });

  it("handles empty, phrase, and possessive input", () => {
    expect(analyzeSuffixes("").word).toBe("");
    expect(describeSuffixReading(analyzeSuffixes(""))).toBe("Nothing to describe.");
    const possessive = analyzeSuffixes("writer's", { knownWords: ["write"] });
    expect(possessive.signature).toBe("-er>'s");
    expect(possessive.outermost?.fn).toBe("inflection");
  });

  it("caller lexicon wins over the catalog, ending for ending", () => {
    const reading = analyzeSuffixes("darkness", {
      lexicon: [{ display: "ness", gloss: "the house ending for a mood", fn: "nominalization" }],
    });
    expect(reading.outermost?.source).toBe("caller");
    expect(reading.outermost?.gloss).toContain("house ending");
    expect(reading.outermost?.fn).toBe("nominalization");
    // Untouched catalog facts still ride along.
    expect(reading.outermost?.stratum).toBe("native");
  });
});

describe("ambiguity kept honest", () => {
  it("-er stays unresolved without caller knowledge", () => {
    for (const word of ["singer", "bigger"]) {
      const reading = analyzeSuffixes(word);
      expect(reading.outermost?.fn, word).toBe("agentive-or-comparative");
      const ambiguity = reading.ambiguities.find((a) => a.display === "-er");
      expect(ambiguity?.candidates).toHaveLength(2);
      expect(ambiguity?.leaning).toBeNull();
    }
    expect(describeSuffixReading(analyzeSuffixes("singer"))).toContain(
      "context decides",
    );
  });

  it("caller adjective/verb knowledge resolves -er and its role", () => {
    const bigger = analyzeSuffixes("bigger", { knownAdjectives: ["big"] });
    expect(bigger.outermost?.fn).toBe("comparative");
    expect(bigger.outermost?.role).toBe("inflectional");
    expect(bigger.derivationalDepth).toBe(0);
    expect(bigger.ambiguities[0].leaning).toContain("comparative");
    const singer = analyzeSuffixes("singer", { knownVerbs: ["sing"] });
    expect(singer.outermost?.fn).toBe("agentive");
    expect(singer.outermost?.role).toBe("derivational");
    expect(singer.ambiguities[0].leaning).toContain("agentive");
  });

  it("part-of-speech hints lean -s, -ing, -ly, -ed; absence leaves them open", () => {
    expect(suffixAmbiguities("dogs", { partOfSpeech: "noun" })[0].leaning)
      .toContain("plural");
    expect(suffixAmbiguities("runs", { partOfSpeech: "verb" })[0].leaning)
      .toContain("third-person");
    expect(suffixAmbiguities("dogs")[0].leaning).toBeNull();
    expect(suffixAmbiguities("running", { partOfSpeech: "noun" })[0].leaning)
      .toContain("gerund");
    expect(suffixAmbiguities("friendly", { partOfSpeech: "adjective" })[0].leaning)
      .toContain("adjective");
    expect(suffixAmbiguities("locked", { partOfSpeech: "adjective" })[0].leaning)
      .toContain("adjective");
    // -en keeps both readings with no leaning mechanism claimed.
    const widen = suffixAmbiguities("widen", { knownWords: ["wide"] });
    expect(widen[0].candidates.map((c) => c.reading).join(" ")).toContain("participle");
  });
});

describe("suffixoids", () => {
  it("reads combining endings morphology leaves whole, as candidates", () => {
    const biology = analyzeSuffixes("biology");
    expect(biology.signature).toBe("-ology");
    expect(biology.outermost?.source).toBe("suffixoid");
    expect(biology.outermost?.fn).toBe("suffixoid");
    expect(biology.confidence).toBe("medium");
    expect(biology.notes.join(" ")).toContain("candidate");
    expect(analyzeSuffixes("claustrophobia").signature).toBe("-phobia");
    expect(analyzeSuffixes("homicide").signature).toBe("-cide");
    expect(analyzeSuffixes("cityscape").signature).toBe("-scape");
    expect(analyzeSuffixes("software").signature).toBe("-ware");
    expect(analyzeSuffixes("steampunk").signature).toBe("-punk");
    expect(analyzeSuffixes("twofold").signature).toBe("-fold");
  });

  it("suffixoid readings beat the weaker bound-stem readings", () => {
    expect(analyzeSuffixes("workaholic").signature).toBe("-aholic");
    expect(analyzeSuffixes("workaholic").stem).toBe("work");
    expect(analyzeSuffixes("biologist").signature).toBe("-ologist");
    expect(analyzeSuffixes("carnivorous").signature).toBe("-vore");
    expect(analyzeSuffixes("sideways").signature).toBe("-ways");
    expect(analyzeSuffixes("lengthways").signature).toBe("-ways");
  });

  it("never overwrites a settled segmentation or a source word", () => {
    // navigate is -ate, not a scandal; pathways keeps its plural.
    expect(analyzeSuffixes("navigate").signature).toBe("-ate");
    expect(analyzeSuffixes("pathways").signature).toBe("-s");
    expect(analyzeSuffixes("hallways").signature).toBe("-s");
    for (const word of ["marathon", "landscape", "watergate", "decide", "beware", "encore"]) {
      expect(analyzeSuffixes(word).hasSuffix, word).toBe(false);
    }
  });
});

describe("spelling at the seam", () => {
  it("classifies adjustment strings from real readings", () => {
    expect(classifySpellingAdjustment("y → i before -ness")).toBe("y-to-i");
    expect(classifySpellingAdjustment("silent e dropped before -ing")).toBe("silent-e-drop");
    expect(classifySpellingAdjustment("final consonant doubled before -ed")).toBe("consonant-doubling");
    expect(classifySpellingAdjustment("ie → y before -ing")).toBe("ie-to-y");
    expect(classifySpellingAdjustment("-ble → -bil- before -ity")).toBe("ble-to-bil");
    expect(classifySpellingAdjustment("something else")).toBe("other");
    const happiness = analyzeSuffixes("happiness", { knownWords: ["happy"] });
    expect(happiness.adjustments).toEqual([
      { kind: "y-to-i", text: "y → i before -ness" },
    ]);
    expect(happiness.layers[0].adjustmentKind).toBe("y-to-i");
    const running = analyzeSuffixes("running", { knownWords: ["run"] });
    expect(running.adjustments.map((a) => a.kind)).toEqual(["consonant-doubling"]);
  });

  it("predicts seam spellings as candidates", () => {
    const form = (stem: string, suffix: string) =>
      predictSuffixSpelling(stem, suffix)?.form;
    expect(form("make", "-ing")).toBe("making");
    expect(form("hope", "-less")).toBe("hopeless");
    expect(form("hope", "-ed")).toBe("hoped");
    expect(form("happy", "-ness")).toBe("happiness");
    expect(form("happy", "-ly")).toBe("happily");
    expect(form("happy", "-er")).toBe("happier");
    expect(form("try", "-ing")).toBe("trying");
    expect(form("play", "-ed")).toBe("played");
    expect(form("stop", "-ed")).toBe("stopped");
    expect(form("big", "-er")).toBe("bigger");
    expect(form("die", "-ing")).toBe("dying");
    expect(form("dye", "-ing")).toBe("dyeing");
    expect(form("see", "-ing")).toBe("seeing");
    expect(form("panic", "-ing")).toBe("panicking");
    expect(form("city", "-s")).toBe("cities");
    expect(form("watch", "-s")).toBe("watches");
    expect(form("dog", "-s")).toBe("dogs");
    expect(form("photo", "-s")).toBe("photos");
    expect(form("true", "-ly")).toBe("truly");
    expect(form("awe", "-ful")).toBe("awful");
    expect(predictSuffixSpelling("make", "-ing")?.adjustment).toBe("silent-e-drop");
    expect(predictSuffixSpelling("panic", "-ing")?.adjustment).toBe("c-to-ck");
    expect(predictSuffixSpelling("watch", "-s")?.adjustment).toBe("es-insertion");
  });

  it("names the stress limit on doubling instead of guessing", () => {
    const visit = predictSuffixSpelling("visit", "-ed");
    expect(visit?.form).toBe("visited");
    expect(visit?.note).toContain("stress");
    expect(predictSuffixSpelling("", "-ing")).toBeNull();
    expect(predictSuffixSpelling("hope", "'s")).toBeNull();
    expect(predictSuffixSpelling("two words", "-ness")).toBeNull();
  });
});

describe("building and grouping", () => {
  it("suggests candidate forms, attested only via the caller's list", () => {
    const forms = suggestSuffixForms("hope", {
      stemPos: "noun",
      knownWords: ["hopeless", "hopeful"],
    });
    const byDisplay = new Map(forms.map((f) => [f.display, f]));
    expect(byDisplay.get("-less")?.form).toBe("hopeless");
    expect(byDisplay.get("-less")?.attested).toBe(true);
    expect(byDisplay.get("-ful")?.attested).toBe(true);
    // Attested forms sort first; unattested stay candidates.
    expect(forms[0].attested).toBe(true);
    expect(forms.some((f) => !f.attested)).toBe(true);
    // No inflection, no suffixoids, no unresolved -er offered.
    for (const candidate of forms) {
      expect(["-s", "-ed", "-ing", "-er"]).not.toContain(candidate.display);
      expect(candidate.fn).not.toBe("suffixoid");
    }
    const abstractOnly = suggestSuffixForms("dark", {
      stemPos: "adjective",
      functions: ["abstract-state"],
    });
    expect(abstractOnly.map((f) => f.form)).toContain("darkness");
    expect(abstractOnly.every((f) => f.fn === "abstract-state")).toBe(true);
    expect(suggestSuffixForms("")).toEqual([]);
    expect(suggestSuffixForms("hope", { limit: 3 })).toHaveLength(3);
  });

  it("groups by outermost suffix and finds mates three ways", () => {
    const words = ["singers", "teachers", "darkness", "hopelessness", "king", "dogs"];
    const groups = groupWordsBySuffix(words);
    expect(groups[0].display).toBe("-s");
    expect(groups[0].words).toEqual(["dogs", "singers", "teachers"]);
    expect(groups.find((g) => g.display === "-ness")?.words).toEqual([
      "darkness", "hopelessness",
    ]);
    expect(groups.flatMap((g) => g.words)).not.toContain("king");
    expect(findSuffixMates("darkness", words)).toEqual(["hopelessness"]);
    expect(findSuffixMates("hopelessness", words, { match: "signature" })).toEqual([]);
    expect(findSuffixMates("hopelessness", [...words, "carelessness"], { match: "signature" }))
      .toEqual(["carelessness"]);
    expect(findSuffixMates("darkness", words, { match: "any" })).toEqual(["hopelessness"]);
    expect(findSuffixMates("king", words)).toEqual([]);
  });
});

describe("passage profile", () => {
  const TEXT =
    "The singers walked slowly through the darkness, hopelessly " +
    "dreaming of freedom and happiness. The teachers developed " +
    "organizations carefully.";

  it("tokenizes with offsets, possessives whole, lines tracked", () => {
    const text = "Don’t stop, writer's dog.\nIt’s running.";
    const tokens = tokenizeSuffixText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "don't", "stop", "writer's", "dog", "it's", "running",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    expect(tokens[4].lineIndex).toBe(1);
    expect(tokenizeSuffixText("123 ...")).toEqual([]);
  });

  it("counts texture with evidence, no verdict fields", () => {
    const profile = analyzeSuffixProfile(TEXT);
    expect(profile.wordCount).toBe(18);
    expect(profile.suffixedTokenCount).toBe(12);
    expect(profile.suffixedShare).toBeCloseTo(12 / 18);
    expect(profile.derivedTokenCount).toBeGreaterThanOrEqual(9);
    expect(profile.inflectedOnlyCount).toBeGreaterThanOrEqual(1); // walked
    expect(profile.maxStackingDepth).toBe(3); // organizations
    expect(profile.meanStackingDepth).toBeCloseTo(1.5);
    expect(countOf(profile, "-ness")).toBe(2);
    expect(countOf(profile, "-ly")).toBe(3);
    expect(outerOf(profile, "abstract-state")).toBe(3);
    expect(outerOf(profile, "adverb-forming")).toBe(3);
    expect(profile.nominalizationPer100Words).toBeGreaterThan(0);
    expect(profile.adverbLyPer100Words).toBeCloseTo(16.7);
    expect(profile.stackingDistribution.map((c) => c.value)).toContain("3+");
    expect(profile.adjustmentCounts.map((c) => c.value)).toContain("y-to-i");
    expect(profile.summary.join(" ")).toContain("carry a claimed suffix");
    expect(profile.caveats.join(" ")).toContain("No suffix texture is better");
    for (const key of ["score", "grade", "rank", "rating", "verdict"]) {
      expect(Object.keys(profile)).not.toContain(key);
    }
    // Evidence spans slice back to the source.
    expect(profile.evidence.length).toBe(12);
    for (const item of profile.evidence) {
      expect(TEXT.slice(item.start, item.end)).toBe(item.text);
      expect(item.signature.length).toBeGreaterThan(0);
    }
    // Layer shares and outermost shares each sum to one.
    const layerShare = profile.bySuffix.reduce((n, c) => n + (c.share ?? 0), 0);
    expect(layerShare).toBeCloseTo(1);
    const outerShare = profile.byOutermostFunction.reduce(
      (n, c) => n + (c.share ?? 0), 0,
    );
    expect(outerShare).toBeCloseTo(1);
  });

  it("states the unsuffixed share instead of dressing up a few endings", () => {
    const bare = analyzeSuffixProfile("The cat sat. A dog ran home.");
    expect(bare.suffixedShare).toBeLessThan(0.5);
    const empty = analyzeSuffixProfile("");
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.suffixedShare).toBeNull();
    expect(empty.mostFrequentSuffix).toBeNull();
    expect(empty.summary[0]).toContain("No words");
    const small = analyzeSuffixProfile(TEXT);
    expect(small.sampleStatus).toBe("small-sample");
    expect(small.caveats.join(" ")).toContain("Small sample");
  });

  it("counts opaque, irregular, and ambiguous tokens separately", () => {
    const profile = analyzeSuffixProfile(
      "The king and the children sang for the singers in the business of darkness.",
    );
    expect(profile.opaqueTokenCount).toBeGreaterThanOrEqual(2); // king, business
    expect(profile.irregularTokenCount).toBe(1); // children
    expect(profile.ambiguousTokenCount).toBeGreaterThanOrEqual(1); // singers -er/-s
    expect(countOf(profile, "-ness")).toBe(1); // darkness only, not business
  });

  it("caps evidence and words, reporting both truncations", () => {
    const capped = analyzeSuffixProfile(TEXT, { maxEvidence: 3 });
    expect(capped.evidence).toHaveLength(3);
    expect(capped.evidenceTruncated).toBe(true);
    expect(capped.suffixedTokenCount).toBe(12); // counts never capped
    const wordCapped = analyzeSuffixProfile(TEXT, { maxWords: 5 });
    expect(wordCapped.wordCount).toBe(5);
    expect(wordCapped.truncatedByWordCap).toBe(true);
    expect(wordCapped.caveats.join(" ")).toContain("truncated at 5 words");
  });

  it("the passage vocabulary attests stems (rainy against rain)", () => {
    const withRain = analyzeSuffixProfile("Rain fell and the rainy road shone.");
    expect(countOf(withRain, "-y")).toBe(1);
    const withoutRain = analyzeSuffixProfile("The rainy road shone brightly.");
    expect(countOf(withoutRain, "-y")).toBe(0);
  });
});

describe("comparison and segments", () => {
  const VERSE =
    "The darkness held the singers in hopelessness and quiet freedom, " +
    "carefully dreaming of happiness and childhood.";
  const CHORUS = "Run, run, run! We run and jump and sing and shout!";

  it("compares texture descriptively, deltas signed b minus a", () => {
    const comparison = compareSuffixTexts(VERSE, CHORUS);
    const abstract = comparison.functionDeltas.find(
      (d) => d.value === "abstract-state",
    );
    expect(abstract).toBeDefined();
    expect(abstract!.aPercent).toBeGreaterThan(abstract!.bPercent);
    expect(abstract!.deltaPoints).toBeLessThan(0);
    expect(comparison.suffixedShareDeltaPoints).toBeLessThan(0);
    expect(comparison.summary).toContain("not a verdict");
    const same = compareSuffixProfiles(
      analyzeSuffixProfile(VERSE),
      analyzeSuffixProfile(VERSE),
    );
    expect(same.functionDeltas.every((d) => d.deltaPoints === 0)).toBe(true);
    expect(same.summary).toContain("reads the same");
  });

  it("profiles segments, names shared/distinctive endings and shifts", () => {
    const result = analyzeSuffixSegments([
      { label: "Verse", text: VERSE },
      { label: "Chorus", text: "The singers run slowly, dreaming happily." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual(["Verse", "Chorus"]);
    const shared = result.sharedSuffixes.map((s) => s.display);
    expect(shared).toContain("-er");
    expect(shared).toContain("-ing");
    const verse = result.segments[0];
    expect(verse.distinctiveSuffixes).toContain("-ness");
    expect(result.shifts).toHaveLength(1);
    expect(result.shifts[0].fromLabel).toBe("Verse");
    expect(result.shifts[0].toLabel).toBe("Chorus");
    expect(result.shifts[0].biggestFunctionShift).not.toBeNull();
    expect(result.caveats.join(" ")).toContain("code-switching craft");
    expect(analyzeSuffixSegments([]).segments).toEqual([]);
  });

  it("sanitizes untrusted lexicon and segment input", () => {
    expect(sanitizeSuffixLexicon("nope")).toEqual([]);
    expect(sanitizeSuffixLexicon([null, 42, { display: "" }, { gloss: "x" }])).toEqual([]);
    const lexicon = sanitizeSuffixLexicon([
      { display: "punk", gloss: "genre ending", fn: "suffixoid", productivity: "high" },
      { display: "-punk", gloss: "last definition wins", fn: "bogus" },
      { display: "-core", fn: "suffixoid", productivity: "bogus", note: "  aesthetic  " },
    ]);
    expect(lexicon).toHaveLength(2);
    expect(lexicon[0].display).toBe("-punk");
    expect(lexicon[0].gloss).toBe("last definition wins");
    expect(lexicon[0].fn).toBeUndefined();
    expect(lexicon[1].productivity).toBeUndefined();
    expect(lexicon[1].note).toBe("aesthetic");
    expect(sanitizeSuffixSegments("nope")).toEqual([]);
    expect(sanitizeSuffixSegments([{ text: "hi" }, { label: "B" }, null])).toEqual([
      { label: "Segment 1", text: "hi" },
    ]);
  });

  it("is deterministic and produces no error language anywhere", () => {
    const first = analyzeSuffixProfile(VERSE + " " + CHORUS);
    const second = analyzeSuffixProfile(VERSE + " " + CHORUS);
    expect(second).toEqual(first);
    const copy = [
      ...first.summary,
      ...first.caveats,
      describeSuffixReading(analyzeSuffixes("hopelessness")),
      describeSuffixReading(analyzeSuffixes("singer")),
      ...SUFFIX_CATALOG.map((e) => e.gloss),
    ].join(" ");
    expect(copy).not.toMatch(/incorrect|bad grammar|should be|fix this/i);
  });
});
