// Tests for the etymology/strata lens (src/engine/strata.ts):
// authored lexicon tagging (Germanic/Norse/French/Latin/Greek/world,
// donor vs root), starter-lexicon tags riding along, suffix
// heuristics always marked estimated, register triplets as original
// data with no ranking, and profiler percentages that sum honestly.
// All content under test is hand-authored; no dictionary data.
import { describe, expect, it } from "vitest";
import {
  REGISTER_TRIPLETS,
  STRATA_ENTRY_ERAS,
  STRATA_LAYERS,
  STRATA_REGISTERS,
  STRATA_LENS,
  STRATA_LEXICON,
  STRATA_LAYER_INFO,
  SUFFIX_HEURISTICS,
  createStrataTagger,
  profileStrata,
  profileStrataSections,
  strataCoverage,
  tagText,
  tagWord,
  tagWords,
  tripletFor,
  validateStrataLexicon,
} from "../src/engine/strata";

describe("authored strata lexicon", () => {
  it("passes its own schema/honesty gate with zero issues", () => {
    expect(validateStrataLexicon()).toEqual([]);
  });

  it("covers every layer with a real starter floor", () => {
    // Exact count pins (1103 starter + 300 wave-10 + 300 wave-15).
    expect(STRATA_LEXICON.length).toBe(1703);
    const expectedByLayer = {
      germanic: 444, norse: 141, french: 334,
      latin: 353, greek: 213, world: 218,
    } as const;
    for (const layer of STRATA_LAYERS) {
      if (layer === "unknown") continue;
      const count = STRATA_LEXICON.filter((e) => e.layer === layer).length;
      expect(count, layer).toBe(expectedByLayer[layer]);
    }
    for (const entry of STRATA_LEXICON) {
      expect(entry.provenance.licenseLane).toBe("original");
      expect(entry.confidence).toBeGreaterThan(0);
      expect(entry.confidence).toBeLessThanOrEqual(1);
      expect(entry.donor.trim().length).toBeGreaterThan(0);
    }
  });

  it("wave-10+15 expansions: exactly 600 entries, all era/register tagged", () => {
    const tagged = STRATA_LEXICON.filter((e) => e.era !== undefined);
    expect(tagged.length).toBe(600);
    // Pre-expansion rows stay honestly untagged, never bulk-guessed.
    expect(STRATA_LEXICON.length - tagged.length).toBe(1103);
    const expectedTaggedByLayer = {
      germanic: 120, norse: 60, french: 120,
      latin: 120, greek: 90, world: 90,
    } as const;
    for (const [layer, expected] of Object.entries(expectedTaggedByLayer)) {
      expect(
        tagged.filter((e) => e.layer === layer).length,
        layer,
      ).toBe(expected);
    }
    for (const entry of tagged) {
      expect(STRATA_ENTRY_ERAS).toContain(entry.era);
      expect(STRATA_REGISTERS).toContain(entry.register);
    }
    // Every era and every register is actually used by the expansion.
    expect(new Set(tagged.map((e) => e.era))).toEqual(
      new Set(STRATA_ENTRY_ERAS),
    );
    expect(new Set(tagged.map((e) => e.register))).toEqual(
      new Set(STRATA_REGISTERS),
    );
    // Exact era/register distribution pins for the expansion.
    const countBy = (key: "era" | "register") =>
      Object.fromEntries(
        [...new Set(tagged.map((e) => e[key]))].sort().map((value) => [
          value,
          tagged.filter((e) => e[key] === value).length,
        ]),
      );
    expect(countBy("era")).toEqual({
      "contemporary": 29, "early-modern": 189, "middle-english": 199,
      "modern": 100, "old-english": 83,
    });
    expect(countBy("register")).toEqual({
      "formal": 121, "informal": 11, "literary": 33,
      "neutral": 364, "slang": 4, "technical": 67,
    });
  });

  it("gate catches duplicates, bad confidence, and donor=root", () => {
    const [first] = STRATA_LEXICON;
    expect(validateStrataLexicon([first, first]).join(" ")).toContain("duplicate");
    expect(
      validateStrataLexicon([{ ...first, confidence: 1.5 }]).join(" "),
    ).toContain("confidence");
    expect(
      validateStrataLexicon([{ ...first, root: first.donor }]).join(" "),
    ).toContain("root repeats donor");
    // Era/register tags must travel as a valid pair.
    expect(
      validateStrataLexicon([{ ...first, era: "modern" }]).join(" "),
    ).toContain("must come as a pair");
    expect(
      validateStrataLexicon([{ ...first, register: "neutral" }]).join(" "),
    ).toContain("must come as a pair");
    expect(
      validateStrataLexicon([
        { ...first, era: "bronze-age" as never, register: "neutral" },
      ]).join(" "),
    ).toContain("unknown entry era");
    expect(
      validateStrataLexicon([
        { ...first, era: "modern", register: "posh" as never },
      ]).join(" "),
    ).toContain("unknown register");
  });

  it("layer info describes every layer without ranking any", () => {
    expect(STRATA_LAYER_INFO.map((l) => l.id)).toEqual([...STRATA_LAYERS]);
    for (const info of STRATA_LAYER_INFO) {
      expect(info.description.length).toBeGreaterThan(40);
      expect(info.description.toLowerCase()).not.toContain("better");
      expect(info.provenance.licenseLane).toBe("original");
    }
  });
});

describe("tagWord: lexicon layers, donor vs root", () => {
  it("tags the classic strata examples", () => {
    expect(tagWord("heart").layer).toBe("germanic");
    expect(tagWord("they").layer).toBe("norse");
    expect(tagWord("sky").layer).toBe("norse");
    expect(tagWord("egg").layer).toBe("norse");
    expect(tagWord("window").layer).toBe("norse");
    expect(tagWord("beef").layer).toBe("french");
    expect(tagWord("cow").layer).toBe("germanic");
    expect(tagWord("interrogate").layer).toBe("latin");
    expect(tagWord("metaphor").layer).toBe("greek");
    expect(tagWord("tsunami").layer).toBe("world");
    for (const word of ["heart", "they", "beef", "interrogate", "metaphor"]) {
      const tag = tagWord(word);
      expect(tag.basis).toBe("lexicon");
      expect(tag.estimated).toBe(false);
      expect(tag.confidence).toBeGreaterThan(0.5);
    }
  });

  it("stores immediate donor and root origin separately", () => {
    const chocolate = tagWord("chocolate");
    expect(chocolate.layer).toBe("world");
    expect(chocolate.donor).toBe("Spanish");
    expect(chocolate.root).toBe("Nahuatl");

    const question = tagWord("question");
    expect(question.layer).toBe("french");
    expect(question.donor).toBe("Anglo-French");
    expect(question.root).toBe("Latin");

    const phantom = tagWord("phantom");
    expect(phantom.layer).toBe("greek");
    expect(phantom.root).toBe("Greek");
    expect(phantom.donor).not.toBe("Greek");

    const tea = tagWord("tea");
    const chai = tagWord("chai");
    expect(tea.root).toBe(chai.root);
    expect(tea.donor).not.toBe(chai.donor);
  });

  it("surfaces era/register tags on expansion entries only", () => {
    const website = tagWord("website");
    expect(website.layer).toBe("germanic");
    expect(website.era).toBe("contemporary");
    expect(website.register).toBe("technical");

    const saga = tagWord("saga");
    expect(saga.layer).toBe("norse");
    expect(saga.era).toBe("modern");
    expect(saga.register).toBe("literary");

    const ghosting = tagWord("ghosting");
    expect(ghosting.era).toBe("contemporary");
    expect(ghosting.register).toBe("slang");

    const avocado = tagWord("avocado");
    expect(avocado.layer).toBe("world");
    expect(avocado.donor).toBe("Spanish");
    expect(avocado.root).toBe("Nahuatl");
    expect(avocado.era).toBe("early-modern");

    // Pre-expansion entries and heuristic/unknown tags carry no
    // era/register: absent, never guessed.
    expect(tagWord("heart").era).toBeUndefined();
    expect(tagWord("heart").register).toBeUndefined();
    expect(tagWord("darkness").era).toBeUndefined();
    expect(tagWord("yeet").register).toBeUndefined();
    // Inflection of a tagged stem keeps the stem's tags.
    expect(tagWord("websites").era).toBe("contemporary");
    expect(tagWord("websites").derivedFrom).toBe("website");
  });

  it("wave-15 entries tag by layer with donor/root and era/register", () => {
    const tongue = tagWord("tongue");
    expect(tongue.layer).toBe("germanic");
    expect(tongue.era).toBe("old-english");
    expect(tongue.register).toBe("neutral");

    const smartphone = tagWord("smartphone");
    expect(smartphone.layer).toBe("germanic");
    expect(smartphone.era).toBe("contemporary");
    expect(smartphone.register).toBe("technical");
    expect(smartphone.root).toBe("Greek");
    expect(tagWord("smartphones").derivedFrom).toBe("smartphone");
    expect(tagWord("bedrotting").register).toBe("slang");

    const kraken = tagWord("kraken");
    expect(kraken.layer).toBe("norse");
    expect(kraken.donor).toBe("Norwegian");
    expect(kraken.era).toBe("modern");
    expect(kraken.register).toBe("literary");
    expect(tagWord("awkward").layer).toBe("norse");

    const dossier = tagWord("dossier");
    expect(dossier.layer).toBe("french");
    expect(dossier.root).toBe("Latin");
    expect(dossier.era).toBe("modern");
    expect(tagWord("blue").layer).toBe("french");
    expect(tagWord("blue").root).toBe("Germanic");

    const laser = tagWord("laser");
    expect(laser.layer).toBe("latin");
    expect(laser.era).toBe("contemporary");
    expect(laser.register).toBe("technical");
    expect(tagWord("agriculture").layer).toBe("latin");

    const academy = tagWord("academy");
    expect(academy.layer).toBe("greek");
    expect(academy.donor).toBe("Latin");
    expect(academy.root).toBe("Greek");
    expect(academy.era).toBe("early-modern");

    const cacao = tagWord("cacao");
    expect(cacao.layer).toBe("world");
    expect(cacao.donor).toBe("Spanish");
    expect(cacao.root).toBe("Nahuatl");
    expect(cacao.era).toBe("early-modern");
    for (const word of ["tongue", "kraken", "dossier", "laser", "academy", "cacao"]) {
      expect(tagWord(word).basis, word).toBe("lexicon");
      expect(tagWord(word).estimated, word).toBe(false);
    }
  });

  it("reduces regular inflections to a known stem, labeled", () => {
    const houses = tagWord("houses");
    expect(houses.layer).toBe("germanic");
    expect(houses.derivedFrom).toBe("house");
    expect(tagWord("questioned").derivedFrom).toBe("question");
    expect(tagWord("questioned").layer).toBe("french");
    expect(tagWord("running").derivedFrom).toBe("run");
    expect(tagWord("stronger").derivedFrom).toBe("strong");
    expect(tagWord("stories").layer).toBe("french");
    expect(tagWord("wildly").derivedFrom).toBe("wild");
    // Inflection never invents a stem that is not in the lexicon.
    expect(tagWord("bigger").basis).not.toBe("lexicon");
  });

  it("handles contractions and possessives", () => {
    expect(tagWord("don't").layer).toBe("germanic");
    expect(tagWord("king's").layer).toBe("germanic");
    expect(tagWord("They").layer).toBe("norse");
    expect(tagWord("  CHOCOLATE ").layer).toBe("world");
  });
});

describe("starter-lexicon tags ride along, never decide", () => {
  it("attaches category/register/era tags for starter words", () => {
    const metaphor = tagWord("metaphor");
    expect(metaphor.starter?.categories).toContain("writing-craft");
    expect(metaphor.starter?.entryIds.length).toBeGreaterThan(0);

    const rizz = tagWord("rizz");
    expect(rizz.layer).toBe("greek");
    expect(rizz.starter?.categories).toContain("slang");

    expect(tagWord("the").starter).toBeUndefined();
  });

  it("unknown slang keeps its starter tags and stays unknown", () => {
    const yeet = tagWord("yeet");
    expect(yeet.layer).toBe("unknown");
    expect(yeet.basis).toBe("unknown");
    expect(yeet.confidence).toBe(0);
    expect(yeet.starter?.categories).toContain("slang");
    expect(yeet.note).toContain("unknown");
  });

  it("a substitute starter dataset can be injected", () => {
    const tagger = createStrataTagger([]);
    expect(tagger.tagWord("metaphor").starter).toBeUndefined();
    expect(tagger.tagWord("metaphor").layer).toBe("greek");
    expect(tagger.coverage().starterHeadwords).toBe(0);
  });

  it("coverage of starter headwords is stated and adds up", () => {
    const coverage = strataCoverage();
    expect(coverage.starterHeadwords).toBeGreaterThan(250);
    expect(
      coverage.lexiconTagged + coverage.heuristicTagged + coverage.unknown,
    ).toBe(coverage.starterHeadwords);
    const byLayerTotal = Object.values(coverage.byLayer).reduce((a, b) => a + b, 0);
    expect(byLayerTotal).toBe(coverage.starterHeadwords);
    // A real floor, honestly partial: neither token nor total.
    // Wave 15 grew the starter lexicon 800 -> 1,050 headwords, so
    // the same strata lexicon now covers 34.7% of it; the floor
    // tracks the larger denominator, not a coverage regression.
    expect(coverage.lexiconPercent).toBeGreaterThan(30);
    expect(coverage.lexiconPercent).toBeLessThan(100);
  });
});

describe("suffix heuristics are always marked estimate", () => {
  it("tags by suffix with estimated=true and the suffix named", () => {
    const cases: [string, string, string][] = [
      ["darkness", "germanic", "ness"],
      ["friendship", "germanic", "ship"],
      ["creation", "latin", "tion"],
      ["astrology", "greek", "ology"],
      ["amateur", "french", "eur"],
      ["happiness", "germanic", "ness"],
    ];
    for (const [word, layer, suffix] of cases) {
      const tag = tagWord(word);
      expect(tag.layer, word).toBe(layer);
      expect(tag.basis, word).toBe("suffix-heuristic");
      expect(tag.estimated, word).toBe(true);
      expect(tag.matchedSuffix, word).toBe(suffix);
      expect(tag.confidence, word).toBeLessThanOrEqual(0.7);
      expect(tag.note, word).toContain("Estimated");
    }
  });

  it("longest suffix wins", () => {
    expect(tagWord("homewards").matchedSuffix).toBe("wards");
    expect(tagWord("methodology").matchedSuffix).toBe("ology");
  });

  it("a suffix does not tag itself, and short words stay unknown", () => {
    expect(tagWord("less").layer).toBe("unknown");
    expect(tagWord("ness").layer).toBe("unknown");
    expect(tagWord("zqxwv").layer).toBe("unknown");
    expect(tagWord("").layer).toBe("unknown");
  });

  it("no Norse or world heuristic exists to stereotype from spelling", () => {
    for (const heuristic of SUFFIX_HEURISTICS) {
      expect(["germanic", "french", "latin", "greek"]).toContain(heuristic.layer);
      expect(heuristic.confidence).toBeLessThanOrEqual(0.7);
      expect(heuristic.note.length).toBeGreaterThan(20);
      expect(heuristic.provenance.licenseLane).toBe("original");
    }
    const suffixes = SUFFIX_HEURISTICS.map((h) => h.suffix);
    expect(new Set(suffixes).size).toBe(suffixes.length);
  });

  it("lexicon beats heuristic when both could fire", () => {
    // finish ends in -ish but is an authored French entry.
    const finish = tagWord("finish");
    expect(finish.layer).toBe("french");
    expect(finish.basis).toBe("lexicon");
    expect(finish.estimated).toBe(false);
  });
});

describe("register triplets (original data, layers not ranks)", () => {
  it("ships a real set of triplets, three members each", () => {
    expect(REGISTER_TRIPLETS.length).toBeGreaterThanOrEqual(15);
    const concepts = new Set<string>();
    for (const triplet of REGISTER_TRIPLETS) {
      expect(triplet.members).toHaveLength(3);
      expect(concepts.has(triplet.concept)).toBe(false);
      concepts.add(triplet.concept);
      expect(triplet.note).toContain("Layers, not ranks");
      expect(triplet.provenance.licenseLane).toBe("original");
      for (const member of triplet.members) {
        expect(member.registerNote.length).toBeGreaterThan(10);
      }
    }
  });

  it("every triplet member tags to its stated layer via the lexicon", () => {
    for (const triplet of REGISTER_TRIPLETS) {
      for (const member of triplet.members) {
        const tag = tagWord(member.word);
        expect(tag.layer, `${triplet.concept}:${member.word}`).toBe(member.layer);
        expect(tag.basis, member.word).toBe("lexicon");
      }
    }
  });

  it("includes the plan's canonical triplets across distinct layers", () => {
    const ask = tripletFor("question");
    expect(ask?.members.map((m) => m.word)).toEqual([
      "ask", "question", "interrogate",
    ]);
    const kingly = tripletFor("royal");
    expect(kingly?.members.map((m) => m.word)).toEqual([
      "kingly", "royal", "regal",
    ]);
    for (const triplet of REGISTER_TRIPLETS) {
      const layers = new Set(triplet.members.map((m) => m.layer));
      expect(layers.size, triplet.concept).toBe(3);
    }
    expect(tripletFor("zqxwv")).toBeUndefined();
  });
});

describe("profiler percentages", () => {
  it("profiles running text with percentages summing to 100", () => {
    const profile = profileStrata("the king asked the question");
    expect(profile.totalTokens).toBe(5);
    expect(profile.byLayer.germanic.count).toBe(4);
    expect(profile.byLayer.french.count).toBe(1);
    expect(profile.byLayer.germanic.percent).toBe(80);
    expect(profile.byLayer.french.percent).toBe(20);
    const sum = Object.values(profile.byLayer).reduce((a, s) => a + s.percent, 0);
    expect(Math.round(sum * 10) / 10).toBe(100);
    expect(profile.dominantLayer).toBe("germanic");
    expect(profile.unknownTokens).toBe(0);
    expect(profile.note).toContain("not a score");
  });

  it("percentOfTagged excludes unknown and still sums to 100", () => {
    const profile = profileStrata("king question yeet yeet yeet");
    expect(profile.unknownTokens).toBe(3);
    expect(profile.byLayer.unknown.percentOfTagged).toBe(0);
    const sum = Object.values(profile.byLayer).reduce(
      (a, s) => a + s.percentOfTagged, 0,
    );
    expect(Math.round(sum * 10) / 10).toBe(100);
    // Unknown never wins, even when it is the largest bucket.
    expect(profile.dominantLayer).toBeNull(); // germanic/french tied
    expect(profileStrata("yeet yeet king").dominantLayer).toBe("germanic");
  });

  it("counts estimated tokens separately from lexicon tokens", () => {
    const profile = profileStrata("darkness and creation");
    expect(profile.estimatedTokens).toBe(2);
    expect(profile.lexiconTokens).toBe(1);
    expect(profile.estimatedPercent).toBeGreaterThan(60);
    expect(profile.byLayer.germanic.topWords[0].word).toBe("and");
  });

  it("empty and untaggable text profile honestly at zero", () => {
    const empty = profileStrata("");
    expect(empty.totalTokens).toBe(0);
    expect(empty.dominantLayer).toBeNull();
    expect(Object.values(empty.byLayer).every((s) => s.percent === 0)).toBe(true);

    const unknown = profileStrata("zqxwv blorp");
    expect(unknown.taggedTokens).toBe(0);
    expect(unknown.byLayer.unknown.percent).toBe(100);
    expect(unknown.dominantLayer).toBeNull();
  });

  it("accepts lines, cross-tabulates starter tags, breaks ties stably", () => {
    const profile = profileStrata(["metaphor and chaos", "rizz and metaphor"]);
    expect(profile.totalTokens).toBe(6);
    expect(profile.starter.tokensInStarter).toBe(4);
    expect(profile.starter.byCategory["writing-craft"]).toBeGreaterThanOrEqual(2);
    expect(profile.starter.byCategory.slang).toBeGreaterThanOrEqual(1);
    expect(profile.uniqueWords).toBe(4);
    expect(profile.layersByCount[0]).toBe("greek");
  });

  it("profiles balance per section", () => {
    const sections = profileStrataSections([
      { label: "verse", text: "the king and the house and the fire" },
      { label: "chorus", text: "interrogate the domicile, regal veracity" },
    ]);
    expect(sections.map((s) => s.label)).toEqual(["verse", "chorus"]);
    expect(sections[0].profile.dominantLayer).toBe("germanic");
    expect(sections[1].profile.dominantLayer).toBe("latin");
    expect(sections[1].profile.byLayer.latin.percent).toBeGreaterThan(50);
  });

  it("awkward thirds still sum to exactly 100.0", () => {
    const profile = profileStrata("king question interrogate");
    const sum = Object.values(profile.byLayer).reduce((a, s) => a + s.percent, 0);
    expect(Math.round(sum * 10) / 10).toBe(100);
    for (const share of Object.values(profile.byLayer)) {
      expect(share.percent).toBeGreaterThanOrEqual(0);
      expect(share.percent).toBeLessThanOrEqual(100);
    }
  });
});

describe("tagText and lens descriptor", () => {
  it("returns tokens with offsets that slice back to the source", () => {
    const text = "Ask the king, then interrogate!";
    const tokens = tagText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "ask", "the", "king", "then", "interrogate",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.word);
    }
    expect(tokens[0].layer).toBe("germanic");
    expect(tokens[4].layer).toBe("latin");
    expect(tagWords(["sky", "beef"]).map((t) => t.layer)).toEqual([
      "norse", "french",
    ]);
  });

  it("lens is never default-on and names its limits", () => {
    expect(STRATA_LENS.id).toBe("etymology-strata");
    expect(STRATA_LENS.defaultEnabled).toBe(false);
    expect(STRATA_LENS.howToDisable.length).toBeGreaterThan(20);
    expect(STRATA_LENS.limits.join(" ")).toContain("unknown");
    expect(STRATA_LENS.description).toContain("never ranks");
  });
});
