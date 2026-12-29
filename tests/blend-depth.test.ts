// VersoPad wave 25 lane 7 — blend depth (descriptive).
// src/wordlab/blendDepth.ts: source recovery with kept and
// dropped fragments, both-clipped / first-intact /
// second-intact / overlap / triple splice geometry with the
// both-intact compound boundary named, recoverability,
// headedness, field, register, currency, name kind,
// splinters, lookalikes left whole, attested-splice
// candidates, caller lexicon, coinage splicing, grouping,
// mates, comparison, passage profiles with family echo,
// profile comparison, and segments. The stance under test
// throughout: counted surface texture with caveats — never
// a quality verdict, never an etymology claim, a word read
// as a blend only when a table, the caller, or attested
// sources support it, and candidates always apart from
// claimed blends.
import { describe, expect, it } from "vitest";
import {
  BLEND_CURRENCIES,
  BLEND_EXAMPLES,
  BLEND_FIELDS,
  BLEND_FIELD_INFO,
  BLEND_FRAGMENT_POSITIONS,
  BLEND_HEAD_POSITIONS,
  BLEND_LOOKALIKES,
  BLEND_LOOKALIKE_KINDS,
  BLEND_NAME_KINDS,
  BLEND_RECOVERABILITIES,
  BLEND_RECOVERABILITY_INFO,
  BLEND_REGISTERS,
  BLEND_REGISTER_INFO,
  BLEND_SPLICE_INFO,
  BLEND_SPLICE_KINDS,
  BLEND_SPLINTERS,
  BLEND_STATUSES,
  BLEND_TABLES_REVIEW_DUE,
  BLEND_TABLES_VERSION,
  DEFAULT_BLEND_ECHO_WINDOW,
  DEFAULT_BLEND_MAX_EVIDENCE,
  DEFAULT_BLEND_MAX_WORDS,
  DEFAULT_BLEND_SMALL_SAMPLE_WORDS,
  analyzeBlend,
  analyzeBlendProfile,
  analyzeBlendSegments,
  blendEntry,
  blendFragmentPosition,
  blendHeadOf,
  blendKey,
  blendLookalike,
  blendPronounceability,
  blendSplinter,
  buildBlendCandidates,
  compareBlendProfiles,
  compareBlendTexts,
  compareBlends,
  describeBlendReading,
  findBlendCandidates,
  findBlendMates,
  groupBlends,
  normalizeBlendTerm,
  rebuildBlend,
  sanitizeBlendLexicon,
  sanitizeBlendSegments,
  spliceBlend,
  tokenizeBlendText,
  type BlendProfile,
} from "../src/wordlab/blendDepth";

const countOf = (profile: BlendProfile, value: string) =>
  profile.byStatus.find((c) => c.value === value)?.count ?? 0;
const spliceOf = (profile: BlendProfile, value: string) =>
  profile.bySpliceKind.find((c) => c.value === value)?.count ?? 0;

describe("the tables", () => {
  it("are well-formed, review-dated, and cover their vocabularies", () => {
    expect(BLEND_TABLES_VERSION).toBe("blend-depth-1");
    expect(BLEND_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(BLEND_SPLICE_INFO.map((s) => s.kind).sort()).toEqual(
      [...BLEND_SPLICE_KINDS].sort(),
    );
    expect(
      BLEND_RECOVERABILITY_INFO.map((r) => r.recoverability).sort(),
    ).toEqual([...BLEND_RECOVERABILITIES].sort());
    expect(BLEND_FIELD_INFO.map((f) => f.field).sort()).toEqual(
      [...BLEND_FIELDS].sort(),
    );
    expect(BLEND_REGISTER_INFO.map((r) => r.register).sort()).toEqual(
      [...BLEND_REGISTERS].sort(),
    );
    for (const info of [
      ...BLEND_SPLICE_INFO,
      ...BLEND_RECOVERABILITY_INFO,
      ...BLEND_FIELD_INFO,
      ...BLEND_REGISTER_INFO,
    ]) {
      expect(info.description.length).toBeGreaterThan(40);
    }
    expect(BLEND_STATUSES).toContain("candidate");
    expect(BLEND_HEAD_POSITIONS).toContain("both");
    expect(BLEND_FRAGMENT_POSITIONS).toContain("respelt");
    expect(BLEND_CURRENCIES).toContain("dated");
    expect(BLEND_NAME_KINDS).toContain("brand");
    expect(DEFAULT_BLEND_SMALL_SAMPLE_WORDS).toBe(50);
    expect(DEFAULT_BLEND_MAX_EVIDENCE).toBe(200);
    expect(DEFAULT_BLEND_MAX_WORDS).toBe(60000);
    expect(DEFAULT_BLEND_ECHO_WINDOW).toBe(12);
  });

  it("examples: kept fragments rebuild the spelling and read back whole", () => {
    expect(BLEND_EXAMPLES.length).toBeGreaterThanOrEqual(140);
    const words = new Set<string>();
    const spliceKinds = new Set<string>();
    const fields = new Set<string>();
    const registers = new Set<string>();
    const currencies = new Set<string>();
    const nameKinds = new Set<string>();
    const recoverabilities = new Set<string>();
    for (const entry of BLEND_EXAMPLES) {
      expect(words.has(entry.word), entry.word).toBe(false);
      words.add(entry.word);
      spliceKinds.add(entry.spliceKind);
      fields.add(entry.field);
      registers.add(entry.register);
      currencies.add(entry.currency);
      nameKinds.add(entry.nameKind);
      recoverabilities.add(entry.recoverability);
      expect(entry.sources.length, entry.word).toBe(entry.kept.length);
      expect(entry.sources.length, entry.word).toBeGreaterThanOrEqual(2);
      expect(entry.sources.length, entry.word).toBeLessThanOrEqual(3);
      expect(
        rebuildBlend(entry.kept, entry.overlapLetters),
        entry.word,
      ).toBe(entry.word.replace(/-/g, ""));
      // Splice kind is the geometry the table lists, derived
      // independently here so the table cannot disagree.
      const derived =
        entry.sources.length >= 3
          ? "triple"
          : entry.overlapLetters > 0
            ? "overlap"
            : entry.kept[0] === entry.sources[0] &&
                entry.kept[1] === entry.sources[1]
              ? "both-intact"
              : entry.kept[0] === entry.sources[0]
                ? "first-intact"
                : entry.kept[1] === entry.sources[1]
                  ? "second-intact"
                  : "both-clipped";
      expect(entry.spliceKind, entry.word).toBe(derived);
      expect(entry.spliceKind, entry.word).not.toBe("both-intact");
      if (entry.coHead) expect(entry.headIndex, entry.word).toBeNull();
      if (entry.headIndex !== null) {
        expect(entry.headIndex, entry.word).toBeGreaterThanOrEqual(0);
        expect(entry.headIndex, entry.word).toBeLessThan(
          entry.sources.length,
        );
      }
      expect(entry.note.length, entry.word).toBeGreaterThan(40);
      expect(entry.confidence, entry.word).toBeGreaterThan(0);
      expect(entry.confidence, entry.word).toBeLessThanOrEqual(1);
      if (entry.splinter) {
        expect(blendSplinter(entry.splinter), entry.word).toBeDefined();
      }
      const reading = analyzeBlend(entry.word);
      expect(reading.status, entry.word).toBe("blend");
      expect(reading.basis, entry.word).toBe("authored-table");
      expect(reading.sources, entry.word).toEqual([...entry.sources]);
      expect(reading.kept, entry.word).toEqual([...entry.kept]);
      expect(reading.spliceKind, entry.word).toBe(entry.spliceKind);
      expect(reading.key, entry.word).toBe(blendKey(entry.sources));
    }
    expect(spliceKinds).toEqual(
      new Set([
        "both-clipped", "first-intact", "second-intact", "overlap",
        "triple",
      ]),
    );
    for (const field of BLEND_FIELDS) {
      if (field !== "not-applicable" && field !== "unresolved") {
        expect(fields.has(field), field).toBe(true);
      }
    }
    for (const register of BLEND_REGISTERS) {
      if (register !== "not-applicable" && register !== "unresolved") {
        expect(registers.has(register), register).toBe(true);
      }
    }
    expect(currencies).toEqual(
      new Set(["established", "contemporary", "dated"]),
    );
    expect(nameKinds.has("common")).toBe(true);
    expect(nameKinds.has("brand")).toBe(true);
    expect(nameKinds.has("fictional")).toBe(true);
    expect(recoverabilities).toEqual(
      new Set(["transparent", "semi-transparent", "opaque"]),
    );
    expect(blendEntry("Brunch")?.sources).toEqual(["breakfast", "lunch"]);
    expect(blendEntry("xyzzy")).toBeUndefined();
  });

  it("lookalikes: apparent splices named, word stays whole", () => {
    expect(BLEND_LOOKALIKES.length).toBeGreaterThanOrEqual(25);
    const kinds = new Set<string>();
    const exampleWords = new Set(BLEND_EXAMPLES.map((e) => e.word));
    for (const lookalike of BLEND_LOOKALIKES) {
      kinds.add(lookalike.kind);
      expect(exampleWords.has(lookalike.word), lookalike.word).toBe(false);
      expect(lookalike.apparentSources.length).toBeGreaterThanOrEqual(1);
      expect(lookalike.note.length, lookalike.word).toBeGreaterThan(40);
      const reading = analyzeBlend(lookalike.word);
      expect(reading.status, lookalike.word).toBe("not-blend");
      expect(reading.basis, lookalike.word).toBe("lookalike-table");
      expect(reading.sources, lookalike.word).toEqual([]);
      expect(reading.spliceKind, lookalike.word).toBe("not-applicable");
      expect(reading.headPosition, lookalike.word).toBe("not-applicable");
    }
    expect(kinds).toEqual(new Set(BLEND_LOOKALIKE_KINDS));
    expect(blendLookalike("emoji")?.kind).toBe("borrowing");
    expect(blendLookalike("software")?.kind).toBe("intact-compound");
    expect(blendLookalike("brunch")).toBeUndefined();
  });

  it("splinters: escaped fragments with families and cautions", () => {
    expect(BLEND_SPLINTERS.length).toBeGreaterThanOrEqual(40);
    const fragments = new Set<string>();
    for (const splinter of BLEND_SPLINTERS) {
      expect(fragments.has(splinter.fragment), splinter.fragment).toBe(
        false,
      );
      fragments.add(splinter.fragment);
      expect(splinter.position, splinter.fragment).toBe(
        splinter.fragment.startsWith("-") ? "final" : "initial",
      );
      expect(splinter.origin.length, splinter.fragment).toBeGreaterThan(3);
      expect(splinter.gloss.length, splinter.fragment).toBeGreaterThan(10);
      expect(splinter.examples.length, splinter.fragment).toBeGreaterThan(0);
      expect(splinter.caution.length, splinter.fragment).toBeGreaterThan(30);
    }
    expect(blendSplinter("-aholic")?.examples).toContain("workaholic");
    expect(blendSplinter("cyber-")?.position).toBe("initial");
    expect(blendSplinter("-nope")).toBeUndefined();
  });
});

describe("single-word blend readings", () => {
  it("reads a both-clipped co-head blend with fragments and compression", () => {
    const reading = analyzeBlend("brunch");
    expect(reading.status).toBe("blend");
    expect(reading.label).toBe("breakfast + lunch");
    expect(reading.kept).toEqual(["br", "unch"]);
    expect(reading.spliceKind).toBe("both-clipped");
    expect(reading.recoverability).toBe("semi-transparent");
    expect(reading.head).toBeNull();
    expect(reading.headPosition).toBe("both");
    expect(reading.members.map((m) => m.role)).toEqual([
      "co-head", "co-head",
    ]);
    expect(reading.members.map((m) => m.dropped)).toEqual([
      "eakfast", "l",
    ]);
    expect(reading.members.map((m) => m.position)).toEqual([
      "prefix", "suffix",
    ]);
    expect(reading.compressionRatio).toBe(0.429);
    expect(reading.meanKeptShare).toBe(0.511);
    expect(reading.minKeptShare).toBe(0.222);
    expect(reading.confidence).toBe("high");
  });

  it("puts the head where the table states it, initial or final", () => {
    const motel = analyzeBlend("motel");
    expect(motel.head).toBe("hotel");
    expect(motel.headPosition).toBe("final");
    expect(motel.modifiers).toEqual(["motor"]);
    expect(motel.splinter).toBe("-tel");
    expect(blendHeadOf("motel")).toBe("hotel");
    const pluot = analyzeBlend("pluot");
    expect(pluot.head).toBe("plum");
    expect(pluot.headPosition).toBe("initial");
    const workaholic = analyzeBlend("workaholic");
    expect(workaholic.head).toBeNull();
    expect(workaholic.headPosition).toBe("none");
    expect(workaholic.spliceKind).toBe("first-intact");
    expect(workaholic.recoverability).toBe("transparent");
  });

  it("reads intact, overlap, triple, and hyphenated splices", () => {
    const blog = analyzeBlend("blog");
    expect(blog.spliceKind).toBe("second-intact");
    expect(blog.recoverability).toBe("opaque");
    expect(blog.kept).toEqual(["b", "log"]);
    const webinar = analyzeBlend("webinar");
    expect(webinar.spliceKind).toBe("first-intact");
    expect(webinar.head).toBe("seminar");
    const slanguage = analyzeBlend("slanguage");
    expect(slanguage.spliceKind).toBe("overlap");
    expect(slanguage.overlapLetters).toBe(4);
    expect(slanguage.kept).toEqual(["slang", "language"]);
    const turducken = analyzeBlend("turducken");
    expect(turducken.spliceKind).toBe("triple");
    expect(turducken.sources).toEqual(["turkey", "duck", "chicken"]);
    const sciFi = analyzeBlend("sci-fi");
    expect(sciFi.status).toBe("blend");
    expect(sciFi.sources).toEqual(["science", "fiction"]);
    expect(sciFi.kept).toEqual(["sci", "fi"]);
  });

  it("names fragment positions, respellings included", () => {
    expect(blendFragmentPosition("ipod", "pod")).toBe("suffix");
    expect(blendFragmentPosition("situation", "sit")).toBe("prefix");
    expect(blendFragmentPosition("log", "log")).toBe("full");
    expect(blendFragmentPosition("pics", "pix")).toBe("respelt");
    expect(blendFragmentPosition("snort", "nor")).toBe("infix");
    expect(blendFragmentPosition("", "x")).toBe("unresolved");
    const podcast = analyzeBlend("podcast");
    expect(podcast.members.map((m) => m.position)).toEqual([
      "suffix", "suffix",
    ]);
    const pixel = analyzeBlend("pixel");
    expect(pixel.members[0].position).toBe("respelt");
  });

  it("leaves lookalikes whole and unknown words unresolved", () => {
    const emoji = analyzeBlend("emoji");
    expect(emoji.status).toBe("not-blend");
    expect(emoji.ambiguities[0]).toContain("emotion + icon");
    const software = analyzeBlend("software");
    expect(software.status).toBe("not-blend");
    const unknown = analyzeBlend("xyzzy");
    expect(unknown.status).toBe("unresolved");
    expect(unknown.basis).toBe("unresolved");
    expect(unknown.sources).toEqual([]);
    expect(unknown.recoverability).toBe("unresolved");
    expect(unknown.notes.join(" ")).toContain("no caller word list");
    const phrase = analyzeBlend("ice cream");
    expect(phrase.status).toBe("unresolved");
    expect(phrase.notes.join(" ")).toContain("compoundDepth");
  });

  it("handles empty, non-letter, and possessive input", () => {
    expect(analyzeBlend("").status).toBe("unresolved");
    expect(analyzeBlend("123").word).toBe("");
    const possessive = analyzeBlend("brunch's");
    expect(possessive.word).toBe("brunch");
    expect(possessive.status).toBe("blend");
    expect(possessive.notes.join(" ")).toContain("Possessive");
    expect(normalizeBlendTerm("  Sci - Fi ")).toBe("sci-fi");
    expect(blendKey(["Breakfast", "Lunch"])).toBe("breakfast+lunch");
    expect(rebuildBlend(["slang", "language"], 4)).toBe("slanguage");
  });

  it("describes readings in one descriptive sentence", () => {
    expect(describeBlendReading(analyzeBlend("brunch"))).toContain(
      "both sources are co-heads",
    );
    expect(describeBlendReading(analyzeBlend("motel"))).toContain(
      "the head is hotel",
    );
    expect(describeBlendReading(analyzeBlend("emoji"))).toContain(
      "left whole",
    );
    expect(describeBlendReading(analyzeBlend("xyzzy"))).toContain(
      "unresolved as a blend",
    );
    const candidate = analyzeBlend("foodcation", {
      knownWords: ["food", "vacation"],
    });
    expect(describeBlendReading(candidate)).toContain(
      "a candidate from attested sources, not a finding",
    );
  });
});

describe("attested splice candidates", () => {
  it("reads an attested splice as a candidate, fields unresolved", () => {
    const reading = analyzeBlend("foodcation", {
      knownWords: ["food", "vacation"],
    });
    expect(reading.status).toBe("candidate");
    expect(reading.basis).toBe("attested-splice");
    expect(reading.sources).toEqual(["food", "vacation"]);
    expect(reading.kept).toEqual(["food", "cation"]);
    expect(reading.spliceKind).toBe("first-intact");
    expect(reading.recoverability).toBe("unresolved");
    expect(reading.headPosition).toBe("unresolved");
    expect(reading.field).toBe("unresolved");
    expect(reading.confidence).not.toBe("high");
    expect(reading.ambiguities.join(" ")).toContain("candidate");
    // Without attestation the same word stays unresolved.
    expect(analyzeBlend("foodcation").status).toBe("unresolved");
  });

  it("shows every attested splice when spelling cannot choose", () => {
    const candidates = findBlendCandidates("brunch", [
      "breakfast", "lunch", "branch", "bunch",
    ]);
    const labels = candidates.map((c) => c.label);
    expect(labels).toContain("breakfast + lunch");
    expect(labels).toContain("branch + bunch");
    expect(candidates.length).toBeGreaterThanOrEqual(2);
    for (const candidate of candidates) {
      expect(rebuildBlend(candidate.kept, candidate.overlapLetters)).toBe(
        "brunch",
      );
      expect(candidate.score).toBeGreaterThan(0);
      expect(candidate.score).toBeLessThanOrEqual(1);
    }
    // Deterministic order: score desc, then shorter sources.
    const again = findBlendCandidates("brunch", [
      "bunch", "branch", "lunch", "breakfast",
    ]);
    expect(again.map((c) => c.label)).toEqual(labels);
  });

  it("excludes both-intact splits and respects minKeep", () => {
    expect(
      findBlendCandidates("software", ["soft", "ware"]),
    ).toEqual([]);
    expect(findBlendCandidates("blog", ["web", "log"])).toEqual([]);
    const withOneLetter = findBlendCandidates(
      "blog",
      ["web", "log"],
      { minKeep: 1 },
    );
    expect(withOneLetter.map((c) => c.label)).toContain("web + log");
    expect(findBlendCandidates("brunch", [])).toEqual([]);
    expect(findBlendCandidates("ab", ["a", "b"])).toEqual([]);
  });

  it("finds overlap candidates where shared letters do double duty", () => {
    const candidates = findBlendCandidates("slanguage", [
      "slang", "language",
    ]);
    const overlap = candidates.find((c) => c.overlapLetters === 4);
    expect(overlap?.label).toBe("slang + language");
    expect(overlap?.spliceKind).toBe("overlap");
    const noOverlap = findBlendCandidates(
      "slanguage",
      ["slang", "language"],
      { includeOverlap: false },
    );
    expect(noOverlap.every((c) => c.overlapLetters === 0)).toBe(true);
  });
});

describe("caller lexicon", () => {
  it("wins over tables and lookalikes word for word", () => {
    const refiled = analyzeBlend("emoji", {
      lexicon: [
        {
          word: "emoji",
          sources: ["emotion", "icon"],
          kept: ["emot", "icon"],
          gloss: "the writer's own filing",
        },
      ],
    });
    expect(refiled.status).toBe("blend");
    expect(refiled.basis).toBe("caller");
    expect(refiled.gloss).toBe("the writer's own filing");
    expect(refiled.notes.join(" ")).toContain("kept as filed");
    const coined = analyzeBlend("flunch", {
      lexicon: [
        {
          word: "flunch",
          sources: ["floating", "lunch"],
          headIndex: 1,
          field: "food",
          register: "humorous",
          currency: "contemporary",
          recoverability: "transparent",
        },
      ],
    });
    expect(coined.status).toBe("blend");
    expect(coined.kept).toEqual(["fl", "unch"]);
    expect(coined.head).toBe("lunch");
    expect(coined.field).toBe("food");
    expect(coined.notes.join(" ")).toContain("inferred");
  });

  it("sanitizes untrusted lexicon data and caps it", () => {
    const sanitized = sanitizeBlendLexicon([
      { word: "Flunch!", sources: ["Floating", "Lunch"], field: "food" },
      { word: "flunch", sources: ["floating", "brunch"], field: "nope" },
      { word: "broken", sources: ["only"] },
      { word: "alsobroken" },
      "not an object",
      {
        word: "capped",
        sources: ["cap", "ped"],
        confidence: 7,
        headIndex: 9,
        kept: ["cap"],
      },
    ]);
    expect(sanitized.map((e) => e.word)).toEqual(["flunch", "capped"]);
    // Last definition wins; invalid enum drops out.
    expect(sanitized[0].sources).toEqual(["floating", "brunch"]);
    expect(sanitized[0].field).toBeUndefined();
    expect(sanitized[1].confidence).toBe(1);
    expect(sanitized[1].headIndex).toBeUndefined();
    expect(sanitized[1].kept).toBeUndefined();
    expect(sanitizeBlendLexicon("nope")).toEqual([]);
    const many = sanitizeBlendLexicon(
      Array.from({ length: 600 }, (_, i) => ({
        word: `blend${i}`,
        sources: ["alpha", "beta"],
      })),
    );
    expect(many.length).toBe(500);
  });
});

describe("coinage building", () => {
  it("splices explicit keep counts and names collisions", () => {
    const brunch = spliceBlend("breakfast", "lunch", {
      keepFirst: 2,
      keepSecond: 4,
    });
    expect(brunch?.word).toBe("brunch");
    expect(brunch?.spliceKind).toBe("both-clipped");
    expect(brunch?.dropped).toEqual(["eakfast", "l"]);
    expect(brunch?.collisions.join(" ")).toContain("already a listed blend");
    const slanguage = spliceBlend("slang", "language", {
      keepFirst: 5,
      keepSecond: 8,
      overlapLetters: 4,
    });
    expect(slanguage?.word).toBe("slanguage");
    expect(slanguage?.spliceKind).toBe("overlap");
    expect(slanguage?.seamNotes.join(" ")).toContain("double duty");
    expect(
      spliceBlend("breakfast", "lunch", { keepFirst: 0, keepSecond: 4 }),
    ).toBeNull();
    expect(
      spliceBlend("breakfast", "lunch", { keepFirst: 99, keepSecond: 4 }),
    ).toBeNull();
    expect(
      spliceBlend("slang", "language", {
        keepFirst: 5,
        keepSecond: 8,
        overlapLetters: 3,
      }),
    ).toBeNull();
    expect(spliceBlend("", "lunch", { keepFirst: 1, keepSecond: 1 })).toBeNull();
  });

  it("generates ordered mechanical candidates, compound join excluded", () => {
    const result = buildBlendCandidates("breakfast", "lunch");
    expect(result.totalGenerated).toBeGreaterThan(result.candidates.length);
    const wide = buildBlendCandidates("breakfast", "lunch", {
      limit: 1000,
    });
    expect(wide.candidates.map((c) => c.word)).toContain("brunch");
    const brunchScore = wide.candidates.find(
      (c) => c.word === "brunch",
    )?.score;
    const nearCompound = spliceBlend("breakfast", "lunch", {
      keepFirst: 8,
      keepSecond: 5,
    });
    expect(nearCompound?.word).toBe("breakfaslunch");
    expect(brunchScore).toBeGreaterThan(nearCompound?.score ?? 1);
    expect(result.candidates.map((c) => c.word)).not.toContain(
      "breakfastlunch",
    );
    for (let i = 1; i < result.candidates.length; i += 1) {
      expect(result.candidates[i - 1].score).toBeGreaterThanOrEqual(
        result.candidates[i].score,
      );
    }
    expect(result.notes.join(" ")).toContain("not a quality verdict");
    expect(result.notes.join(" ")).toContain("compound spelling");
    const withJoin = buildBlendCandidates("breakfast", "lunch", {
      includeIntactJoin: true,
      limit: 1000,
    });
    const join = withJoin.candidates.find(
      (c) => c.word === "breakfastlunch",
    );
    expect(join?.spliceKind).toBe("both-intact");
    const overlap = buildBlendCandidates("slang", "language", {
      limit: 1000,
    });
    expect(
      overlap.candidates.some(
        (c) => c.word === "slanguage" && c.overlapLetters === 4,
      ),
    ).toBe(true);
    const noOverlap = buildBlendCandidates("slang", "language", {
      includeOverlap: false,
      limit: 1000,
    });
    expect(noOverlap.candidates.every((c) => c.overlapLetters === 0)).toBe(
      true,
    );
    // Order matters: the reversed family splices differently.
    const reversed = buildBlendCandidates("lunch", "breakfast", {
      limit: 1000,
    });
    expect(reversed.candidates.map((c) => c.word)).toContain("lunchfast");
    expect(reversed.candidates.map((c) => c.word)).not.toContain("brunch");
    // Deterministic.
    expect(buildBlendCandidates("breakfast", "lunch")).toEqual(result);
    expect(buildBlendCandidates("", "lunch").candidates).toEqual([]);
  });

  it("reports spelling pronounceability as surface signals only", () => {
    const brunch = blendPronounceability("brunch", 2);
    expect(brunch.hasVowel).toBe(true);
    expect(brunch.maxConsonantCluster).toBe(3);
    expect(brunch.doubledLetterAtSeam).toBe(false);
    expect(blendPronounceability("bcdfg").hasVowel).toBe(false);
    expect(blendPronounceability("bookkeeper", 4).doubledLetterAtSeam).toBe(
      true,
    );
    const known = buildBlendCandidates("food", "vacation", {
      knownWords: ["foodcation"],
      limit: 1000,
    });
    const collision = known.candidates.find(
      (c) => c.word === "foodcation",
    );
    expect(collision?.collisions.join(" ")).toContain(
      "caller's word list",
    );
  });
});

describe("grouping, mates, and comparison", () => {
  it("groups by splinter and by head, ungrouped left ungrouped", () => {
    const bySplinter = groupBlends([
      "workaholic", "shopaholic", "brunch", "emoji", "xyzzy",
    ]);
    expect(bySplinter.groups).toHaveLength(1);
    expect(bySplinter.groups[0].groupKey).toBe("-aholic");
    expect(bySplinter.groups[0].members.map((m) => m.word)).toEqual([
      "shopaholic", "workaholic",
    ]);
    expect(bySplinter.singletons).toEqual([]);
    // Brunch carries no splinter, so by splinter it is
    // ungrouped alongside the lookalike and the unknown.
    expect(bySplinter.ungrouped).toEqual(["brunch", "emoji", "xyzzy"]);
    expect(bySplinter.totalWords).toBe(5);
    const byHead = groupBlends(["motel", "condotel", "boatel", "brunch"], {
      by: "head",
    });
    expect(byHead.groups[0].groupKey).toBe("hotel");
    expect(byHead.groups[0].size).toBe(3);
    expect(byHead.groups[0].sources).toContain("condominium");
    const byField = groupBlends(["brunch", "spork", "motel"], {
      by: "field",
    });
    expect(byField.groups[0].groupKey).toBe("food");
    const withSingletons = groupBlends(["motel"], {
      includeSingletons: true,
    });
    expect(withSingletons.groups).toHaveLength(1);
    expect(withSingletons.singletons).toEqual([]);
  });

  it("attests candidates in a list only when asked", () => {
    const words = ["foodcation", "food", "vacation", "staycation"];
    const plain = groupBlends(words, { by: "final-source" });
    expect(plain.ungrouped).toContain("foodcation");
    const attested = groupBlends(words, {
      by: "final-source",
      attestFromList: true,
    });
    expect(attested.ungrouped).not.toContain("foodcation");
    expect(attested.groups[0].groupKey).toBe("vacation");
    const withKnown = groupBlends(words, {
      by: "final-source",
      knownWords: ["food", "vacation"],
    });
    expect(withKnown.ungrouped).not.toContain("foodcation");
  });

  it("finds mates by source and splinter, query excluded", () => {
    const mates = findBlendMates("workaholic", [
      "workaholic", "shopaholic", "brunch", "motel", "emoji",
    ]);
    expect(mates[0].word).toBe("shopaholic");
    expect(mates[0].shared).toBe("source");
    expect(mates[0].sharedPart).toBe("alcoholic");
    expect(mates.map((m) => m.word)).not.toContain("workaholic");
    expect(mates.map((m) => m.word)).not.toContain("emoji");
    expect(findBlendMates("xyzzy", ["brunch"])).toEqual([]);
  });

  it("compares blends without calling unresolved a difference", () => {
    const hotels = compareBlends("motel", "condotel");
    expect(hotels.sameBlend).toBe(false);
    expect(hotels.sharedSources).toEqual(["hotel"]);
    expect(hotels.sameHead).toBe(true);
    expect(hotels.sameSplinter).toBe(true);
    expect(hotels.summary).toContain("share the source hotel");
    const crosses = compareBlends("pluot", "aprium");
    expect(crosses.sharedSources.sort()).toEqual(["apricot", "plum"]);
    expect(crosses.sameBlend).toBe(false);
    const unknown = compareBlends("brunch", "xyzzy");
    expect(unknown.sameField).toBeNull();
    expect(unknown.sameSpliceKind).toBeNull();
    expect(unknown.sameHead).toBeNull();
  });
});

describe("passage profile", () => {
  const text =
    "Brunch at the motel, then a webinar. The workaholic and " +
    "shopaholic read the blog. Emoji software xyzzy.";

  it("counts blend texture exactly with evidence spans", () => {
    const profile = analyzeBlendProfile(text);
    expect(profile.wordCount).toBe(17);
    expect(profile.blendCount).toBe(6);
    expect(profile.candidateCount).toBe(0);
    expect(profile.notBlendCount).toBe(2);
    expect(profile.unresolvedCount).toBe(9);
    expect(countOf(profile, "blend")).toBe(6);
    expect(spliceOf(profile, "both-clipped")).toBe(2);
    expect(spliceOf(profile, "first-intact")).toBe(3);
    expect(spliceOf(profile, "second-intact")).toBe(1);
    expect(profile.blendShare).toBeCloseTo(6 / 17);
    expect(profile.candidatesSearched).toBe(false);
    expect(profile.sampleStatus).toBe("small-sample");
    expect(profile.uniqueBlends).toBe(6);
    expect(profile.hapaxBlendCount).toBe(6);
    // Alcoholic and web each source two blends, so the
    // most frequent source is honestly a tie.
    expect(profile.mostFrequentSource).toBeNull();
    expect(profile.topSources[0].count).toBe(2);
    expect(profile.topSplinters[0].part).toBe("-aholic");
    // webinar -> blog echoes source web; workaholic ->
    // shopaholic echoes source alcoholic.
    expect(profile.echoCount).toBe(2);
    expect(profile.echoExamples.map((e) => e.sharedPart).sort()).toEqual([
      "alcoholic", "web",
    ]);
    expect(profile.repetitionCount).toBe(0);
    for (const evidence of profile.evidence) {
      expect(text.slice(evidence.start, evidence.end)).toBe(evidence.text);
    }
    expect(profile.evidence.map((e) => e.word)).toContain("emoji");
    expect(profile.summary.join("\n")).toContain("6 blends");
    expect(profile.caveats.join("\n")).toContain(
      "Candidate splices were not searched",
    );
    expect(profile.caveats.join("\n")).toContain("floor, not a census");
  });

  it("counts candidates apart, only when attestation is supplied", () => {
    const passage = "foodcation food vacation staycation";
    const plain = analyzeBlendProfile(passage);
    expect(plain.candidateCount).toBe(0);
    expect(plain.blendCount).toBe(1);
    const withKnown = analyzeBlendProfile(passage, {
      knownWords: ["food", "vacation"],
    });
    expect(withKnown.candidatesSearched).toBe(true);
    expect(withKnown.candidateCount).toBe(1);
    expect(withKnown.blendCount).toBe(1);
    expect(withKnown.caveats.join("\n")).toContain("counted apart");
    const attested = analyzeBlendProfile(passage, {
      attestFromPassage: true,
    });
    expect(attested.candidateCount).toBe(1);
  });

  it("counts repetition apart from echo and caps evidence", () => {
    const repeated = analyzeBlendProfile("brunch brunch motel brunch");
    expect(repeated.blendCount).toBe(4);
    expect(repeated.repetitionCount).toBe(2);
    expect(repeated.echoCount).toBe(0);
    expect(repeated.uniqueBlends).toBe(2);
    expect(repeated.hapaxBlendCount).toBe(1);
    const capped = analyzeBlendProfile(text, { maxEvidence: 2 });
    expect(capped.evidence).toHaveLength(2);
    expect(capped.evidenceTruncated).toBe(true);
    expect(capped.blendCount).toBe(6);
  });

  it("handles empty, truncated, and hyphenated text", () => {
    const empty = analyzeBlendProfile("");
    expect(empty.wordCount).toBe(0);
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.blendShare).toBeNull();
    expect(empty.summary).toEqual(["No words to profile."]);
    const truncated = analyzeBlendProfile(text, { maxWords: 3 });
    expect(truncated.wordCount).toBe(3);
    expect(truncated.truncatedByWordCap).toBe(true);
    expect(truncated.caveats.join("\n")).toContain("Truncated at 3 words");
    const hyphenated = analyzeBlendProfile("sci-fi brunch's spork");
    expect(hyphenated.wordCount).toBe(3);
    expect(hyphenated.blendCount).toBe(3);
  });

  it("tokenizes hyphenated units and possessives whole", () => {
    const tokens = tokenizeBlendText("sci-fi brunch's\nspork");
    expect(tokens.map((t) => t.normalized)).toEqual([
      "sci-fi", "brunch's", "spork",
    ]);
    expect(tokens[2].lineIndex).toBe(1);
    expect(tokens[0].start).toBe(0);
    expect(tokens[0].end).toBe(6);
  });
});

describe("profile comparison and segments", () => {
  it("compares textures descriptively, parts only on one side named", () => {
    const comparison = compareBlendTexts(
      "brunch spork mocktail the the the",
      "webinar blog malware the the the",
    );
    expect(comparison.blendShareDeltaPoints).toBe(0);
    const food = comparison.fieldDeltas.find((d) => d.value === "food");
    expect(food?.aPercent).toBe(50);
    expect(food?.bPercent).toBe(0);
    expect(food?.deltaPoints).toBe(-50);
    expect(comparison.summary).toContain("not a verdict");
    expect(comparison.sourcesOnlyInA).toContain("breakfast");
    expect(comparison.sourcesOnlyInB).toContain("seminar");
    const profiles = compareBlendProfiles(
      analyzeBlendProfile("workaholic shopaholic"),
      analyzeBlendProfile("brunch spork"),
    );
    expect(profiles.splintersOnlyInA).toContain("-aholic");
    expect(profiles.splintersOnlyInB).toEqual([]);
  });

  it("profiles segments with shared and distinctive parts", () => {
    const result = analyzeBlendSegments([
      { label: "Verse", text: "workaholic brunch spork" },
      { label: "Chorus", text: "shopaholic webinar blog" },
      { label: "Bridge", text: "motel condotel brunch" },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse", "Chorus", "Bridge",
    ]);
    expect(
      result.sharedSplinters.find((s) => s.splinter === "-aholic")
        ?.labels,
    ).toEqual(["Verse", "Chorus"]);
    expect(
      result.sharedSources.find((s) => s.source === "alcoholic")?.labels,
    ).toEqual(["Verse", "Chorus"]);
    expect(result.segments[2].distinctiveSources).toContain("hotel");
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].fromLabel).toBe("Verse");
    expect(result.shifts[0].toLabel).toBe("Chorus");
    expect(result.caveats.join("\n")).toContain("code-switching craft");
    expect(sanitizeBlendSegments("nope")).toEqual([]);
    expect(
      sanitizeBlendSegments([{ text: "brunch" }, { label: "x" }, 42]),
    ).toEqual([{ label: "Segment 1", text: "brunch" }]);
  });
});
