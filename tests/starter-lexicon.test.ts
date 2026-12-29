// Tests for the original starter lexicon
// (src/wordlab/starterLexicon.ts): schema, provenance completeness,
// and integration with dictionary quick-search
// (src/wordlab/dictionarySearch.ts). All content under test is the
// hand-authored dataset itself; no external dictionary data.
import { describe, expect, it } from "vitest";
import { buildDictionarySearchIndex } from "../src/wordlab/dictionarySearch";
import {
  STARTER_CATEGORIES,
  STARTER_ERAS,
  STARTER_LEXICON,
  STARTER_LEXICON_AUTHORED,
  STARTER_LEXICON_REVIEW_DUE,
  STARTER_LEXICON_VERSION,
  STARTER_REGIONS,
  STARTER_REGISTERS,
  starterLexiconDictionaryEntries,
  starterLexiconEntries,
  starterLexiconHas,
  starterLexiconStats,
  validateStarterLexicon,
  type StarterLexiconEntry,
} from "../src/wordlab/starterLexicon";

describe("starter lexicon dataset", () => {
  it("ships 1,300 entries across craft, expressive, and slang", () => {
    const stats = starterLexiconStats();
    // Wave 20 pin: exact counts, so a dropped or duplicated row in
    // any category fails here instead of drifting silently.
    expect(stats.entryCount).toBe(1300);
    expect(stats.byCategory).toEqual({
      "writing-craft": 500,
      expressive: 370,
      slang: 430,
    });
    expect(STARTER_LEXICON_VERSION).toBe("starter-lexicon-5");
    expect(stats.senseCount).toBe(stats.entryCount);
    for (const category of STARTER_CATEGORIES) {
      expect(stats.byCategory[category]).toBeGreaterThanOrEqual(80);
    }
    // Slang entries all carry a usage example; origin credit is
    // present where established, absent rather than guessed else.
    const slang = STARTER_LEXICON.filter((e) => e.category === "slang");
    expect(slang.every((e) => e.senses[0].example)).toBe(true);
    expect(stats.withOriginCommunity).toBeGreaterThan(40);
    expect(stats.withOriginCommunity).toBeLessThan(stats.entryCount);
    expect(stats.minConfidence).toBeGreaterThan(0.5);
  });

  it("passes its own schema/provenance gate with zero issues", () => {
    expect(validateStarterLexicon()).toEqual([]);
  });

  it("every entry and sense carries complete, honest provenance", () => {
    for (const entry of STARTER_LEXICON) {
      for (const provenance of [
        entry.provenance,
        ...entry.senses.map((s) => s.provenance),
      ]) {
        expect(provenance.sourceId).toBe("versopad-original-starter-lexicon");
        expect(provenance.source).toContain("original");
        expect(provenance.licenseLane).toBe("original");
        expect(provenance.method).toBe("original-gloss");
        // Single-source until corroborated — never dressed up as
        // attested dictionary data.
        expect(provenance.attestation).toBe("single-source");
        expect(provenance.authored).toBe(STARTER_LEXICON_AUTHORED);
        expect(provenance.reviewDue).toBe(STARTER_LEXICON_REVIEW_DUE);
        expect(provenance.reviewDue > provenance.authored).toBe(true);
        expect(provenance.note).toContain("no dictionary");
      }
    }
  });

  it("schema: controlled tags, bounded confidence, real glosses", () => {
    const ids = new Set<string>();
    const glosses = new Set<string>();
    const headwords = new Set(STARTER_LEXICON.map((e) => e.headword));
    for (const entry of STARTER_LEXICON) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.headword).toBe(entry.headword.toLowerCase().trim());
      expect(entry.confidence).toBeGreaterThan(0);
      expect(entry.confidence).toBeLessThanOrEqual(1);
      for (const variant of entry.variants) {
        // A variant must not shadow another entry's headword.
        expect(headwords.has(variant)).toBe(false);
      }
      for (const sense of entry.senses) {
        expect(STARTER_REGISTERS).toContain(sense.register);
        expect(STARTER_ERAS).toContain(sense.era);
        expect(STARTER_REGIONS).toContain(sense.region);
        expect(sense.confidence).toBeGreaterThan(0);
        expect(sense.confidence).toBeLessThanOrEqual(1);
        expect(sense.gloss.length).toBeGreaterThanOrEqual(30);
        // No copy-pasted duplicate definitions.
        expect(glosses.has(sense.gloss)).toBe(false);
        glosses.add(sense.gloss);
      }
    }
  });

  it("slang is tagged as slang/informal, never dressed as formal", () => {
    for (const entry of STARTER_LEXICON.filter((e) => e.category === "slang")) {
      expect(["slang", "informal"]).toContain(entry.senses[0].register);
      // Single-source slang confidence stays below craft certainty.
      expect(entry.confidence).toBeLessThanOrEqual(0.92);
    }
    const emerging = STARTER_LEXICON.filter(
      (e) => e.senses[0].era === "emerging",
    );
    expect(emerging.length).toBeGreaterThan(0);
    expect(emerging.every((e) => e.confidence <= 0.85)).toBe(true);
  });

  it("entries are frozen against accidental mutation", () => {
    expect(Object.isFrozen(STARTER_LEXICON)).toBe(true);
    expect(STARTER_LEXICON.every((e) => Object.isFrozen(e))).toBe(true);
    expect(
      STARTER_LEXICON.every((e) => e.senses.every((s) => Object.isFrozen(s))),
    ).toBe(true);
  });

  it("lookup: exact, variant, homographs, honest unknown", () => {
    expect(starterLexiconEntries("metaphor")[0]?.category).toBe("writing-craft");
    expect(starterLexiconEntries("GLOWUP")[0]?.headword).toBe("glow up");
    expect(starterLexiconEntries("yall")[0]?.headword).toBe("y'all");
    const ghost = starterLexiconEntries("ghost");
    expect(ghost.map((e) => e.pos).sort()).toEqual(["noun", "verb"]);
    expect(starterLexiconHas("finna")).toBe(true);
    expect(starterLexiconEntries("zqxwv")).toEqual([]);
    expect(starterLexiconHas("zqxwv")).toBe(false);
    // Wave 11 expansion entries resolve in each category.
    expect(starterLexiconEntries("antihero")[0]?.category).toBe("writing-craft");
    expect(starterLexiconEntries("808")[0]?.category).toBe("writing-craft");
    expect(starterLexiconEntries("nostalgia")[0]?.category).toBe("expressive");
    expect(starterLexiconEntries("rage bait")[0]?.headword).toBe("ragebait");
    expect(starterLexiconEntries("innit")[0]?.senses[0].region).toBe("uk");
    // Wave 15 expansion entries resolve in each category.
    expect(starterLexiconEntries("free indirect discourse")[0]?.category).toBe(
      "writing-craft",
    );
    expect(starterLexiconEntries("synth")[0]?.headword).toBe("synthesizer");
    expect(starterLexiconEntries("boom bap")[0]?.senses[0].originCommunity).toBe(
      "hip-hop culture",
    );
    expect(starterLexiconEntries("abyss")[0]?.category).toBe("expressive");
    expect(starterLexiconEntries("smolder")[0]?.pos).toBe("verb");
    expect(starterLexiconEntries("knackered")[0]?.senses[0].region).toBe("uk");
    expect(starterLexiconEntries("po boy")[0]?.headword).toBe("po'boy");
    expect(starterLexiconEntries("dnb")[0]?.headword).toBe("drum and bass");
    expect(starterLexiconEntries("situationship")[0]?.category).toBe("slang");
    // Wave 20 expansion entries resolve in each category.
    expect(starterLexiconEntries("tricolon")[0]?.category).toBe("writing-craft");
    expect(starterLexiconEntries("mise en scene")[0]?.headword).toBe(
      "mise-en-scene",
    );
    expect(starterLexiconEntries("pov shot")[0]?.headword).toBe(
      "point-of-view shot",
    );
    expect(starterLexiconEntries("vocal comp")[0]?.category).toBe(
      "writing-craft",
    );
    expect(starterLexiconEntries("petrichor")[0]?.category).toBe("expressive");
    expect(starterLexiconEntries("gloaming")[0]?.pos).toBe("noun");
    expect(starterLexiconEntries("iridescent")[0]?.pos).toBe("adjective");
    expect(starterLexiconEntries("side hustle")[0]?.category).toBe("slang");
    expect(starterLexiconEntries("bias wrecker")[0]?.senses[0].originCommunity).toBe(
      "K-pop fan culture",
    );
    expect(starterLexiconEntries("brassic")[0]?.senses[0].region).toBe("uk");
    expect(starterLexiconEntries("delusionship")[0]?.senses[0].era).toBe(
      "emerging",
    );
  });

  it("validator catches dropped provenance, bad tags, bad confidence", () => {
    const base = STARTER_LEXICON[0];
    const noProvenance = {
      ...base,
      provenance: undefined,
    } as unknown as StarterLexiconEntry;
    expect(validateStarterLexicon([noProvenance]).join(" ")).toContain(
      "missing provenance",
    );

    const badRegister = {
      ...base,
      senses: [{ ...base.senses[0], register: "posh" }],
    } as unknown as StarterLexiconEntry;
    expect(validateStarterLexicon([badRegister]).join(" ")).toContain(
      "unknown register",
    );

    const overconfident = { ...base, confidence: 1.5 };
    expect(validateStarterLexicon([overconfident]).join(" ")).toContain(
      "outside (0, 1]",
    );

    expect(validateStarterLexicon([base, base]).join(" ")).toContain(
      "duplicate id",
    );

    const inflatedAttestation = {
      ...base,
      provenance: { ...base.provenance, attestation: "verified" },
    } as unknown as StarterLexiconEntry;
    expect(validateStarterLexicon([inflatedAttestation]).join(" ")).toContain(
      "single-source",
    );
  });
});

describe("starter lexicon × dictionarySearch", () => {
  const index = buildDictionarySearchIndex(starterLexiconDictionaryEntries(), {
    datasetVersion: STARTER_LEXICON_VERSION,
  });

  it("indexes every entry; spelling-only is reported honestly", () => {
    expect(index.stats.entryCount).toBe(STARTER_LEXICON.length);
    expect(index.stats.skippedCount).toBe(0);
    expect(index.stats.datasetVersion).toBe(STARTER_LEXICON_VERSION);
    // No pronunciations are claimed by this layer (CMUdict / slang
    // seed own them), so every entry is spelling-only here.
    expect(index.stats.pronunciationCount).toBe(0);
    expect(index.stats.spellingOnlyCount).toBe(STARTER_LEXICON.length);
    expect(index.stats.formCount).toBeGreaterThan(STARTER_LEXICON.length);
  });

  it("adapter invents no frequency or pronunciation", () => {
    for (const input of starterLexiconDictionaryEntries()) {
      expect(input.pronunciations).toBeUndefined();
      expect(input.frequencyRank).toBeUndefined();
      expect(input.frequencyScore).toBeUndefined();
      expect(input.registerTags?.length).toBeGreaterThan(0);
      // "general" region is the absence of a variety claim.
      expect(input.varietyTags).not.toContain("general");
    }
    const deadass = starterLexiconDictionaryEntries().find(
      (e) => e.headword === "deadass",
    );
    expect(deadass?.varietyTags).toEqual(["us-east"]);
    expect(deadass?.registerTags).toEqual(["slang"]);
  });

  it("prefix, exact, variant, and fuzzy search reach entries", () => {
    const prefix = index.search("metaph", { mode: "prefix" });
    expect(prefix.hits[0]?.headword).toBe("metaphor");

    const exact = index.search("bussin");
    expect(exact.hits[0]?.headword).toBe("bussin");
    expect(exact.hits[0]?.matchKind).toBe("exact");

    expect(index.lookup("glowup")?.headword).toBe("glow up");
    expect(index.has("finna")).toBe(true);
    expect(index.has("zqxwv")).toBe(false);

    const fuzzy = index.search("busin", { mode: "fuzzy" });
    expect(fuzzy.hits.map((h) => h.headword)).toContain("bussin");
    expect(
      fuzzy.hits.find((h) => h.headword === "bussin")?.editDistance,
    ).toBe(1);
  });

  it("typed-how-it-sounds reaches a headword via the spelling key", () => {
    const phonetic = index.search("riz", { mode: "phonetic" });
    const hit = phonetic.hits.find((h) => h.headword === "rizz");
    expect(hit).toBeDefined();
    expect(hit?.reasons.join(" ")).toContain("spelling");
  });

  it("hit data carries gloss, tags, confidence, and provenance", () => {
    const hit = index.search("finna").hits[0];
    const entry = hit?.entry.data as StarterLexiconEntry;
    expect(entry.headword).toBe("finna");
    expect(entry.senses[0].gloss).toContain("about to");
    expect(entry.senses[0].register).toBe("slang");
    expect(entry.senses[0].originCommunity).toBe("Black American English");
    expect(entry.confidence).toBeGreaterThan(0);
    expect(entry.provenance.attestation).toBe("single-source");
  });

  it("profile tags boost neutrally; no profile, no boost", () => {
    const plain = index.search("ghost");
    const ghostHits = plain.hits.filter((h) => h.headword === "ghost");
    expect(ghostHits).toHaveLength(2);
    expect(ghostHits[0]?.entry.id).toContain(":noun");
    expect(
      ghostHits.every((h) => !h.reasons.includes("matches your profile")),
    ).toBe(true);

    const profiled = index.search("ghost", {
      preferredRegisterTags: ["slang"],
    });
    const boosted = profiled.hits.filter((h) => h.headword === "ghost");
    // The slang verb outranks the neutral noun only with a profile;
    // the non-matching entry is still returned, just not boosted.
    expect(boosted).toHaveLength(2);
    expect(boosted[0]?.entry.id).toContain(":verb");
    expect(boosted[0]?.reasons).toContain("matches your profile");
    expect(boosted[0]?.breakdown.profile).toBeGreaterThan(0);
    expect(boosted[1]?.breakdown.profile).toBe(0);
  });

  it("rhyme mode is honestly empty without supplied pronunciations", () => {
    // Pinning the limitation: rhyme joins only when another lane
    // (CMUdict / slang seed) supplies sounds for these headwords.
    expect(index.search("fire", { mode: "rhyme" }).hits).toEqual([]);
  });

  it("empty query browses the starter set", () => {
    const browse = index.search("", { limit: 10 });
    expect(browse.hits).toHaveLength(10);
    expect(browse.hits.every((h) => h.matchKind === "browse")).toBe(true);
  });
});
