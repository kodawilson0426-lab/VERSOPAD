// VersoPad wave 24 lane 7 — compound depth (descriptive).
// src/wordlab/compoundDepth.ts: solid / hyphenated / open /
// mixed form, endocentric / exocentric / copulative
// headedness, structure patterns, transparency, lookalikes
// left whole, attested-split candidates, caller lexicon,
// coinage building, grouping, mates, comparison, passage
// profiles with open-compound merging and family echo,
// profile comparison, and segments. The stance under test
// throughout: counted surface texture with caveats — never
// a quality verdict, never an etymology claim, a solid word
// split only when a table, the caller, or attested halves
// support it, and an open phrase claimed only when listed.
import { describe, expect, it } from "vitest";
import {
  COMPOUND_EXAMPLES,
  COMPOUND_FORM_INFO,
  COMPOUND_FORMS,
  COMPOUND_HEAD_POSITIONS,
  COMPOUND_LOOKALIKES,
  COMPOUND_MEMBER_KINDS,
  COMPOUND_PATTERN_INFO,
  COMPOUND_PATTERNS,
  COMPOUND_RELATION_INFO,
  COMPOUND_RELATIONS,
  COMPOUND_STATUSES,
  COMPOUND_STRESSES,
  COMPOUND_STRESS_PAIRS,
  COMPOUND_TABLES_REVIEW_DUE,
  COMPOUND_TABLES_VERSION,
  COMPOUND_TRANSPARENCIES,
  COMPOUND_TRANSPARENCY_INFO,
  DEFAULT_COMPOUND_ECHO_WINDOW,
  DEFAULT_COMPOUND_MAX_EVIDENCE,
  DEFAULT_COMPOUND_MAX_WORDS,
  DEFAULT_COMPOUND_SMALL_SAMPLE_WORDS,
  analyzeCompound,
  analyzeCompoundProfile,
  analyzeCompoundSegments,
  buildCompound,
  compareCompoundProfiles,
  compareCompoundTexts,
  compareCompounds,
  compoundEntry,
  compoundHeadOf,
  compoundKey,
  compoundLookalike,
  compoundStressPair,
  describeCompoundReading,
  findCompoundMates,
  groupCompounds,
  normalizeCompoundTerm,
  pluralizeCompoundPart,
  renderCompound,
  sanitizeCompoundLexicon,
  sanitizeCompoundSegments,
  splitCompoundCandidates,
  tokenizeCompoundText,
  visibleCompoundParts,
  type CompoundProfile,
} from "../src/wordlab/compoundDepth";

const countOf = (profile: CompoundProfile, value: string) =>
  profile.byStatus.find((c) => c.value === value)?.count ?? 0;
const formOf = (profile: CompoundProfile, value: string) =>
  profile.byForm.find((c) => c.value === value)?.count ?? 0;

describe("the tables", () => {
  it("are well-formed, review-dated, and cover their vocabularies", () => {
    expect(COMPOUND_TABLES_VERSION).toBe("compound-depth-1");
    expect(COMPOUND_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(COMPOUND_FORM_INFO.map((f) => f.form).sort()).toEqual(
      [...COMPOUND_FORMS].sort(),
    );
    expect(COMPOUND_RELATION_INFO.map((r) => r.relation).sort()).toEqual(
      [...COMPOUND_RELATIONS].sort(),
    );
    expect(COMPOUND_PATTERN_INFO.map((p) => p.pattern).sort()).toEqual(
      [...COMPOUND_PATTERNS].sort(),
    );
    expect(
      COMPOUND_TRANSPARENCY_INFO.map((t) => t.transparency).sort(),
    ).toEqual([...COMPOUND_TRANSPARENCIES].sort());
    for (const info of [
      ...COMPOUND_FORM_INFO,
      ...COMPOUND_RELATION_INFO,
      ...COMPOUND_PATTERN_INFO,
      ...COMPOUND_TRANSPARENCY_INFO,
    ]) {
      expect(info.description.length).toBeGreaterThan(40);
    }
    expect(COMPOUND_STATUSES).toContain("candidate");
    expect(COMPOUND_HEAD_POSITIONS).toContain("both");
    expect(COMPOUND_MEMBER_KINDS).toContain("bound-combining");
    expect(COMPOUND_STRESSES).toContain("unresolved");
    expect(DEFAULT_COMPOUND_SMALL_SAMPLE_WORDS).toBe(50);
    expect(DEFAULT_COMPOUND_MAX_EVIDENCE).toBe(200);
    expect(DEFAULT_COMPOUND_MAX_WORDS).toBe(60000);
    expect(DEFAULT_COMPOUND_ECHO_WINDOW).toBe(12);
  });

  it("examples: parts rebuild the spelling and read back whole", () => {
    expect(COMPOUND_EXAMPLES.length).toBeGreaterThanOrEqual(150);
    const words = new Set<string>();
    const patterns = new Set<string>();
    const relations = new Set<string>();
    const forms = new Set<string>();
    const transparencies = new Set<string>();
    for (const entry of COMPOUND_EXAMPLES) {
      expect(words.has(entry.word), entry.word).toBe(false);
      words.add(entry.word);
      patterns.add(entry.pattern);
      relations.add(entry.relation);
      forms.add(entry.form);
      transparencies.add(entry.transparency);
      const rebuilt =
        entry.form === "solid"
          ? entry.parts.join("")
          : entry.form === "open"
            ? entry.parts.join(" ")
            : entry.parts.join("-");
      expect(rebuilt, entry.word).toBe(entry.word);
      expect(entry.parts.length, entry.word).toBeGreaterThanOrEqual(2);
      expect(entry.confidence, entry.word).toBeGreaterThan(0.5);
      expect(entry.confidence, entry.word).toBeLessThanOrEqual(1);
      expect(entry.note.length, entry.word).toBeGreaterThan(30);
      // Headedness bookkeeping is consistent with the relation.
      if (entry.relation === "copulative") {
        expect(entry.coHead, entry.word).toBe(true);
        expect(entry.headIndex, entry.word).toBeNull();
      } else if (entry.relation === "exocentric") {
        expect(entry.coHead, entry.word).toBe(false);
        expect(entry.headIndex, entry.word).toBeNull();
      } else {
        expect(entry.coHead, entry.word).toBe(false);
        expect(entry.headIndex, entry.word).not.toBeNull();
        expect(entry.parts[entry.headIndex as number]).toBeTruthy();
      }
      // The reading actually files the example as listed.
      const reading = analyzeCompound(entry.word);
      expect(reading.status, entry.word).toBe("compound");
      expect(reading.basis, entry.word).toBe("authored-table");
      expect(reading.form, entry.word).toBe(entry.form);
      expect(reading.relation, entry.word).toBe(entry.relation);
      expect(reading.pattern, entry.word).toBe(entry.pattern);
      expect(reading.transparency, entry.word).toBe(entry.transparency);
      expect(reading.partTexts, entry.word).toEqual([...entry.parts]);
      expect(reading.key, entry.word).toBe(compoundKey(entry.parts));
      expect(reading.plural.form, entry.word).toBeTruthy();
    }
    // Every named pattern, relation, and transparency is used;
    // solid, hyphenated, and open forms all appear.
    for (const pattern of COMPOUND_PATTERNS) {
      if (pattern === "not-applicable" || pattern === "unresolved") continue;
      expect(patterns.has(pattern), pattern).toBe(true);
    }
    expect([...relations].sort()).toEqual(
      ["copulative", "endocentric", "exocentric"],
    );
    expect(forms.has("solid")).toBe(true);
    expect(forms.has("hyphenated")).toBe(true);
    expect(forms.has("open")).toBe(true);
    expect([...transparencies].sort()).toEqual(
      ["opaque", "semi-transparent", "transparent"],
    );
    expect(compoundEntry("Ice Cream")?.parts).toEqual(["ice", "cream"]);
    expect(compoundEntry("hope")).toBeUndefined();
  });

  it("lookalikes: apparent parts rebuild, word stays whole", () => {
    expect(COMPOUND_LOOKALIKES.length).toBeGreaterThanOrEqual(18);
    for (const entry of COMPOUND_LOOKALIKES) {
      expect(entry.apparentParts.join(""), entry.word).toBe(entry.word);
      expect(compoundEntry(entry.word), entry.word).toBeUndefined();
      const reading = analyzeCompound(entry.word, {
        // Even with both apparent halves attested, the guard holds.
        knownWords: [...entry.apparentParts],
      });
      expect(reading.status, entry.word).toBe("not-compound");
      expect(reading.form, entry.word).toBe("not-compound");
      expect(reading.basis, entry.word).toBe("lookalike-table");
      expect(reading.key, entry.word).toBe("");
      expect(reading.head, entry.word).toBeNull();
      expect(reading.plural.placement, entry.word).toBe("none");
    }
    expect(compoundLookalike("carpet")?.apparentParts).toEqual([
      "car", "pet",
    ]);
    expect(compoundLookalike("bookshelf")).toBeUndefined();
  });

  it("stress pairs: compound against phrase, ambiguity named", () => {
    expect(COMPOUND_STRESS_PAIRS.length).toBeGreaterThanOrEqual(8);
    for (const pair of COMPOUND_STRESS_PAIRS) {
      expect(pair.note.length).toBeGreaterThan(30);
      expect(compoundStressPair(pair.compound)).toBe(pair);
    }
    expect(analyzeCompound("blackbird").stress.pattern).toBe("fore");
    expect(analyzeCompound("blackbird").stress.basis).toBe(
      "authored-table",
    );
    // Same spelling, two readings: stress is variable, not fore.
    const teacher = analyzeCompound("english teacher");
    expect(teacher.status).toBe("unresolved");
    expect(teacher.stress.pattern).toBe("variable");
    expect(teacher.stress.note).toContain("ENGLISH teacher");
    // No record, no guess.
    expect(analyzeCompound("bookshelf").stress.pattern).toBe(
      "unresolved",
    );
  });
});

describe("single-unit compound readings", () => {
  it("reads an endocentric solid compound with head and plural", () => {
    const reading = analyzeCompound("bookshelf");
    expect(reading.status).toBe("compound");
    expect(reading.form).toBe("solid");
    expect(reading.label).toBe("book + shelf");
    expect(reading.key).toBe("book+shelf");
    expect(reading.relation).toBe("endocentric");
    expect(reading.pattern).toBe("noun-noun");
    expect(reading.transparency).toBe("transparent");
    expect(reading.head).toBe("shelf");
    expect(reading.headIndex).toBe(1);
    expect(reading.headPosition).toBe("final");
    expect(reading.modifiers).toEqual(["book"]);
    expect(reading.firstPart).toBe("book");
    expect(reading.finalPart).toBe("shelf");
    expect(reading.partCount).toBe(2);
    expect(reading.letterCount).toBe(9);
    expect(reading.meanPartLength).toBe(4.5);
    expect(reading.parts.map((p) => p.role)).toEqual([
      "modifier", "head",
    ]);
    expect(reading.parts[0].share).toBeCloseTo(4 / 9);
    expect(reading.plural).toMatchObject({
      form: "bookshelves", placement: "edge",
    });
    expect(compoundHeadOf("bookshelf")).toBe("shelf");
  });

  it("puts the plural on an internal head, edge elsewhere", () => {
    const mother = analyzeCompound("mother-in-law");
    expect(mother.head).toBe("mother");
    expect(mother.headPosition).toBe("initial");
    expect(mother.pattern).toBe("phrase-compound");
    expect(mother.plural).toMatchObject({
      form: "mothers-in-law", placement: "head",
    });
    expect(analyzeCompound("attorney general").plural).toMatchObject({
      form: "attorneys general", placement: "head",
    });
    expect(analyzeCompound("passerby").plural).toMatchObject({
      form: "passersby", placement: "head",
    });
    expect(analyzeCompound("editor-in-chief").plural.form).toBe(
      "editors-in-chief",
    );
    // Exocentric and copulative plurals go on the edge.
    expect(analyzeCompound("pickpocket").plural).toMatchObject({
      form: "pickpockets", placement: "edge",
    });
    expect(analyzeCompound("redhead").plural.form).toBe("redheads");
    expect(analyzeCompound("forget-me-not").plural).toMatchObject({
      form: "forget-me-nots", placement: "edge",
    });
    expect(analyzeCompound("singer-songwriter").plural.form).toBe(
      "singer-songwriters",
    );
    expect(analyzeCompound("follow-up").plural.form).toBe("follow-ups");
  });

  it("reads exocentric and copulative headedness honestly", () => {
    const pickpocket = analyzeCompound("pickpocket");
    expect(pickpocket.relation).toBe("exocentric");
    expect(pickpocket.pattern).toBe("verb-noun");
    expect(pickpocket.head).toBeNull();
    expect(pickpocket.headPosition).toBe("none");
    expect(pickpocket.modifiers).toEqual(["pick", "pocket"]);
    const bittersweet = analyzeCompound("bittersweet");
    expect(bittersweet.relation).toBe("copulative");
    expect(bittersweet.head).toBeNull();
    expect(bittersweet.headPosition).toBe("both");
    expect(bittersweet.parts.map((p) => p.role)).toEqual([
      "co-head", "co-head",
    ]);
  });

  it("marks unique, combining, particle, and linking parts", () => {
    const cranberry = analyzeCompound("cranberry");
    expect(cranberry.parts[0]).toMatchObject({
      text: "cran", role: "unique", kind: "unique",
    });
    expect(cranberry.parts[1].role).toBe("head");
    const photograph = analyzeCompound("photograph");
    expect(photograph.pattern).toBe("combining-form");
    expect(photograph.parts.map((p) => p.kind)).toEqual([
      "bound-combining", "bound-combining",
    ]);
    const breakdown = analyzeCompound("breakdown");
    expect(breakdown.pattern).toBe("verb-particle");
    expect(breakdown.parts[1]).toMatchObject({
      text: "down", role: "particle", kind: "particle",
    });
    const sportsman = analyzeCompound("sportsman");
    expect(sportsman.linkingElement).toBe("s");
    expect(sportsman.plural.form).toBe("sportsmen");
  });

  it("claims a listed open compound, leaves an unlisted phrase open", () => {
    const iceCream = analyzeCompound("ice cream");
    expect(iceCream.status).toBe("compound");
    expect(iceCream.form).toBe("open");
    expect(iceCream.head).toBe("cream");
    expect(iceCream.plural.form).toBe("ice creams");
    const coldCream = analyzeCompound("cold cream");
    expect(coldCream.status).toBe("unresolved");
    expect(coldCream.form).toBe("open");
    expect(coldCream.basis).toBe("unresolved");
    expect(coldCream.partTexts).toEqual(["cold", "cream"]);
    expect(coldCream.head).toBeNull();
    expect(coldCream.modifiers).toEqual([]);
    expect(coldCream.plural.form).toBeNull();
    expect(coldCream.notes.join(" ")).toContain("ordinary phrase");
  });

  it("reads a visible hyphen join without inventing headedness", () => {
    const coined = analyzeCompound("moon-glowing");
    expect(coined.status).toBe("compound");
    expect(coined.form).toBe("hyphenated");
    expect(coined.basis).toBe("visible-join");
    expect(coined.partTexts).toEqual(["moon", "glowing"]);
    expect(coined.relation).toBe("unresolved");
    expect(coined.pattern).toBe("unresolved");
    expect(coined.transparency).toBe("unresolved");
    expect(coined.head).toBeNull();
    expect(coined.headPosition).toBe("unresolved");
    expect(coined.plural).toMatchObject({
      form: null, placement: "unresolved",
    });
    expect(coined.parts.map((p) => p.kind)).toEqual([
      "unresolved", "unresolved",
    ]);
    // A particle at the edge at least shows its pattern.
    const glowUp = analyzeCompound("glow-up");
    expect(glowUp.pattern).toBe("verb-particle");
    expect(glowUp.parts[1]).toMatchObject({
      role: "particle", kind: "particle",
    });
    // Mixed form is named, parts shown as typed.
    const mixed = analyzeCompound("follow-up question");
    expect(mixed.form).toBe("mixed");
    expect(mixed.partTexts).toEqual(["follow", "up", "question"]);
    expect(mixed.notes.join(" ")).toContain("Mixed form");
  });

  it("splits a solid word only on attested halves, as a candidate", () => {
    const bare = analyzeCompound("starship");
    expect(bare.status).toBe("unresolved");
    expect(bare.form).toBe("unresolved");
    expect(bare.partTexts).toEqual(["starship"]);
    expect(bare.notes.join(" ")).toContain("left unresolved");
    const candidate = analyzeCompound("starship", {
      knownWords: ["star", "ship"],
    });
    expect(candidate.status).toBe("candidate");
    expect(candidate.form).toBe("solid");
    expect(candidate.basis).toBe("attested-split");
    expect(candidate.label).toBe("star + ship");
    // Headedness is not presumed from the English default.
    expect(candidate.head).toBeNull();
    expect(candidate.relation).toBe("unresolved");
    expect(candidate.plural.form).toBeNull();
    expect(candidate.parts.map((p) => p.attested)).toEqual([true, true]);
    expect(candidate.parts.map((p) => p.kind)).toEqual(["free", "free"]);
    expect(candidate.notes.join(" ")).toContain("coincidence");
  });

  it("shows every attested split when spelling cannot choose", () => {
    const reading = analyzeCompound("manslaughter", {
      knownWords: ["man", "slaughter", "mans", "laughter"],
    });
    expect(reading.status).toBe("candidate");
    const labels = [
      reading.label,
      ...reading.alternatives.map((s) => s.label),
    ].sort();
    expect(labels).toEqual(["man + slaughter", "mans + laughter"]);
    expect(reading.ambiguities.join(" ")).toContain(
      "More than one attested split",
    );
    // A listed split stands, and the alternative is still shown.
    const notebook = analyzeCompound("notebook", {
      knownWords: ["not", "ebook"],
    });
    expect(notebook.status).toBe("compound");
    expect(notebook.label).toBe("note + book");
    expect(notebook.alternatives.map((s) => s.label)).toEqual([
      "not + ebook",
    ]);
    expect(notebook.ambiguities.join(" ")).toContain("not + ebook");
  });

  it("handles empty and non-letter input without claiming", () => {
    const empty = analyzeCompound("   ");
    expect(empty.word).toBe("");
    expect(empty.status).toBe("unresolved");
    expect(empty.partTexts).toEqual([]);
    expect(empty.meanPartLength).toBeNull();
    expect(describeCompoundReading(empty)).toBe("Nothing to describe.");
    const numeric = analyzeCompound("mp3player");
    expect(numeric.status).toBe("unresolved");
  });

  it("describes readings in one descriptive sentence", () => {
    const shelf = describeCompoundReading(analyzeCompound("bookshelf"));
    expect(shelf).toContain("book + shelf");
    expect(shelf).toContain("head \"shelf\" (final)");
    expect(shelf).toContain("bookshelves");
    expect(shelf).toContain("not an etymology");
    const carpet = describeCompoundReading(analyzeCompound("carpet"));
    expect(carpet).toContain("left whole");
    expect(carpet).toContain("car + pet");
    const candidate = describeCompoundReading(
      analyzeCompound("starship", { knownWords: ["star", "ship"] }),
    );
    expect(candidate).toContain("candidate split, not a finding");
    const unresolved = describeCompoundReading(analyzeCompound("hope"));
    expect(unresolved).toContain("unresolved as a compound");
  });
});

describe("caller lexicon", () => {
  it("wins over tables, lookalikes, and splits word for word", () => {
    const lexicon = [
      {
        word: "nightmarket",
        parts: ["night", "market"],
        relation: "endocentric" as const,
        pattern: "noun-noun" as const,
        transparency: "transparent" as const,
        headIndex: 1,
        gloss: "a market that opens after dark",
      },
      {
        word: "carpet",
        parts: ["car", "pet"],
        relation: "copulative" as const,
        note: "the writer's coined creature, not the floor covering",
      },
    ];
    const coined = analyzeCompound("nightmarket", { lexicon });
    expect(coined.status).toBe("compound");
    expect(coined.basis).toBe("caller");
    expect(coined.head).toBe("market");
    expect(coined.gloss).toContain("after dark");
    expect(coined.plural.form).toBe("nightmarkets");
    const carpet = analyzeCompound("carpet", { lexicon });
    expect(carpet.status).toBe("compound");
    expect(carpet.relation).toBe("copulative");
    expect(carpet.headPosition).toBe("both");
    expect(carpet.plural.form).toBe("carpets");
  });

  it("derives relation from headIndex and keeps respellings", () => {
    const exocentric = analyzeCompound("mooncatcher", {
      lexicon: [{ word: "mooncatcher", parts: ["moon", "catcher"], headIndex: null }],
    });
    expect(exocentric.relation).toBe("exocentric");
    expect(exocentric.headPosition).toBe("none");
    expect(exocentric.plural).toMatchObject({
      form: "mooncatchers", placement: "edge",
    });
    const respelled = analyzeCompound("nightlite", {
      lexicon: [{ word: "nightlite", parts: ["night", "light"], headIndex: 1 }],
    });
    expect(respelled.status).toBe("compound");
    expect(respelled.relation).toBe("endocentric");
    expect(respelled.ambiguities.join(" ")).toContain(
      "do not rebuild the spelling",
    );
    // No relation and no headIndex: headedness stays open.
    const bare = analyzeCompound("dawnchorus", {
      lexicon: [{ word: "dawnchorus", parts: ["dawn", "chorus"] }],
    });
    expect(bare.status).toBe("compound");
    expect(bare.relation).toBe("unresolved");
    expect(bare.plural.form).toBeNull();
  });

  it("sanitizes untrusted lexicon data and caps it", () => {
    const cleaned = sanitizeCompoundLexicon([
      { word: "Night Market", parts: ["night", "market"], relation: "endocentric" },
      { word: "night market", parts: ["night", "market"], headIndex: 1 },
      { word: "broken", parts: ["only"] },
      { word: "alsobroken", parts: "night,market" },
      { word: "badfields", parts: ["bad", "fields"], relation: "sideways", headIndex: 9, stress: "loud" },
      "nonsense",
      null,
      { parts: ["no", "word"] },
    ]);
    expect(cleaned.map((e) => e.word)).toEqual([
      "night market", "badfields",
    ]);
    // A repeated word keeps its last definition.
    expect(cleaned[0].headIndex).toBe(1);
    expect(cleaned[0].relation).toBeUndefined();
    expect(cleaned[1].relation).toBeUndefined();
    expect(cleaned[1].headIndex).toBeUndefined();
    expect(cleaned[1].stress).toBeUndefined();
    expect(sanitizeCompoundLexicon("nope")).toEqual([]);
    const many = Array.from({ length: 600 }, (_, i) => ({
      word: `coinage${i}`,
      parts: ["coin", `age${i}`],
    }));
    expect(sanitizeCompoundLexicon(many)).toHaveLength(500);
  });
});

describe("split candidates and plural rules", () => {
  it("ranks listed splits first, then substantial attested halves", () => {
    const splits = splitCompoundCandidates("notebook", {
      knownWords: ["note", "book", "not", "ebook"],
    });
    expect(splits[0]).toMatchObject({
      label: "note + book", basis: "authored-table",
    });
    expect(splits.map((s) => s.label)).toContain("not + ebook");
    const callerFirst = splitCompoundCandidates("notebook", {
      knownWords: ["note", "book"],
      lexicon: [{ word: "notebook", parts: ["not", "ebook"] }],
    });
    expect(callerFirst[0]).toMatchObject({
      label: "not + ebook", basis: "caller",
    });
    expect(splitCompoundCandidates("well-known", {
      knownWords: ["well", "known"],
    })).toEqual([]);
    expect(splitCompoundCandidates("ice cream", {
      knownWords: ["ice", "cream"],
    })).toEqual([]);
    expect(splitCompoundCandidates("starship")).toEqual([]);
  });

  it("pluralizes parts with regular and listed irregular rules", () => {
    expect(pluralizeCompoundPart("shelf")).toBe("shelves");
    expect(pluralizeCompoundPart("city")).toBe("cities");
    expect(pluralizeCompoundPart("box")).toBe("boxes");
    expect(pluralizeCompoundPart("church")).toBe("churches");
    expect(pluralizeCompoundPart("hero")).toBe("heroes");
    expect(pluralizeCompoundPart("photo")).toBe("photos");
    expect(pluralizeCompoundPart("man")).toBe("men");
    expect(pluralizeCompoundPart("woman")).toBe("women");
    expect(pluralizeCompoundPart("foot")).toBe("feet");
    expect(pluralizeCompoundPart("life")).toBe("lives");
    expect(pluralizeCompoundPart("book")).toBe("books");
    expect(pluralizeCompoundPart("")).toBe("");
  });

  it("normalizes terms, keys, and visible parts", () => {
    expect(normalizeCompoundTerm("  Well - Known ")).toBe("well-known");
    expect(normalizeCompoundTerm("Ice   Cream")).toBe("ice cream");
    expect(compoundKey(["Hot", "Dog"])).toBe("hot+dog");
    expect(visibleCompoundParts("mother-in-law")).toEqual([
      "mother", "in", "law",
    ]);
    expect(visibleCompoundParts("ice cream")).toEqual(["ice", "cream"]);
    expect(visibleCompoundParts("")).toEqual([]);
  });
});

describe("coinage building", () => {
  it("joins supplied parts in all three spellings with seam notes", () => {
    const coinage = buildCompound(["book", "keeper"]);
    expect(coinage.solid).toBe("bookkeeper");
    expect(coinage.hyphenated).toBe("book-keeper");
    expect(coinage.open).toBe("book keeper");
    expect(coinage.chosen).toBe("bookkeeper");
    expect(coinage.label).toBe("book + keeper");
    expect(coinage.seamNotes.join(" ")).toContain("Doubled \"k\"");
    expect(coinage.notes.join(" ")).toContain("spelling stages, not");
    const hyphen = buildCompound(["moon", "glowing"], {
      form: "hyphenated",
    });
    expect(hyphen.chosen).toBe("moon-glowing");
    expect(renderCompound(["ice", "cream"], "open")).toBe("ice cream");
    expect(renderCompound(["ice", "cream"], "solid")).toBe("icecream");
  });

  it("notes vowel seams, particles, and one-letter parts", () => {
    expect(buildCompound(["sea", "eagle"]).seamNotes.join(" "))
      .toContain("Vowel meets vowel");
    expect(buildCompound(["follow", "up"]).seamNotes.join(" "))
      .toContain("Particle \"up\" at the edge");
    expect(buildCompound(["x", "ray"]).seamNotes.join(" "))
      .toContain("One-letter part");
    expect(buildCompound(["note", "book"]).collisions.join(" "))
      .toContain("already a listed compound");
    expect(buildCompound(["car", "pet"]).collisions.join(" "))
      .toContain("listed lookalike");
    const single = buildCompound(["solo"]);
    expect(single.solid).toBe("solo");
    expect(single.notes.join(" ")).toContain("Fewer than two");
    const unattested = buildCompound(["zorblax", "keeper"], {
      knownWords: ["keeper"],
    });
    expect(unattested.notes.join(" ")).toContain("zorblax");
  });
});

describe("grouping, mates, and comparison", () => {
  const words = [
    "blackbird", "bluebird", "bookshelf", "bookstore", "carpet", "hope",
  ];

  it("groups by head, first part, and whole key", () => {
    const byHead = groupCompounds(words);
    expect(byHead.totalWords).toBe(6);
    expect(byHead.groups).toHaveLength(1);
    expect(byHead.groups[0].groupKey).toBe("bird");
    expect(byHead.groups[0].members.map((m) => m.word)).toEqual([
      "blackbird", "bluebird",
    ]);
    expect(byHead.groups[0].partnerParts).toEqual(["black", "blue"]);
    expect(byHead.singletons.sort()).toEqual(["bookshelf", "bookstore"]);
    // Lookalikes and unresolved units are never forced in.
    expect(byHead.ungrouped).toEqual(["carpet", "hope"]);
    const byFirst = groupCompounds(words, { by: "first-part" });
    expect(byFirst.groups[0].groupKey).toBe("book");
    expect(byFirst.groups[0].summary).toContain("first-part \"book\"");
    const byKey = groupCompounds(["hotdog", "hot dog", "bookshelf"], {
      by: "key",
    });
    expect(byKey.groups[0].groupKey).toBe("hot+dog");
    expect(byKey.groups[0].size).toBe(2);
    const withSingletons = groupCompounds(words, {
      includeSingletons: true,
    });
    expect(withSingletons.groups.map((g) => g.groupKey).sort()).toEqual([
      "bird", "shelf", "store",
    ]);
  });

  it("finds mates by key, head, and first part", () => {
    const mates = findCompoundMates("blackbird", [
      "blackbird", "bluebird", "blackberry", "bookshelf", "carpet",
    ]);
    expect(mates.map((m) => [m.word, m.shared])).toEqual([
      ["blackberry", "first-part"],
      ["bluebird", "head"],
    ]);
    expect(mates.find((m) => m.word === "bluebird")?.sharedPart).toBe(
      "bird",
    );
    const sameKey = findCompoundMates("hotdog", ["hot dog", "bookshelf"]);
    expect(sameKey).toHaveLength(1);
    expect(sameKey[0].shared).toBe("key");
    expect(findCompoundMates("carpet", words)).toEqual([]);
    expect(findCompoundMates("hope", words)).toEqual([]);
  });

  it("compares compounds without calling unresolved a difference", () => {
    const same = compareCompounds("hotdog", "hot dog");
    expect(same.sameCompound).toBe(true);
    expect(same.sameForm).toBe(false);
    expect(same.summary).toContain("same compound");
    const sharedHead = compareCompounds("blackbird", "bluebird");
    expect(sharedHead.sameCompound).toBe(false);
    expect(sharedHead.sameHead).toBe(true);
    expect(sharedHead.sameRelation).toBe(true);
    const sharedFirst = compareCompounds("bookshelf", "bookstore");
    expect(sharedFirst.sameFirstPart).toBe(true);
    expect(sharedFirst.sameHead).toBe(false);
    const unresolved = compareCompounds("hope", "bookshelf");
    expect(unresolved.sameHead).toBeNull();
    expect(unresolved.sameFirstPart).toBeNull();
    expect(unresolved.sameRelation).toBeNull();
  });
});

describe("passage profile", () => {
  const text =
    "The blackbird and the bluebird ate ice cream by the bookshelf. " +
    "The bookstore sold a notebook.";

  it("merges listed open compounds and counts texture exactly", () => {
    const profile = analyzeCompoundProfile(text);
    expect(profile.wordCount).toBe(16);
    expect(profile.unitCount).toBe(15);
    expect(profile.compoundCount).toBe(6);
    expect(profile.candidateCount).toBe(0);
    expect(profile.unresolvedCount).toBe(9);
    expect(profile.compoundShare).toBeCloseTo(6 / 15);
    expect(profile.coveredTokenCount).toBe(7);
    expect(profile.coveredTokenShare).toBeCloseTo(7 / 16);
    expect(profile.solidCompoundCount).toBe(5);
    expect(profile.openCompoundCount).toBe(1);
    expect(profile.hyphenatedCompoundCount).toBe(0);
    expect(profile.uniqueCompounds).toBe(6);
    expect(profile.hapaxCompoundCount).toBe(6);
    expect(profile.meanPartCount).toBe(2);
    expect(profile.maxPartCount).toBe(2);
    expect(profile.meanCompoundLetters).toBe(8.5);
    expect(profile.sampleStatus).toBe("small-sample");
    expect(countOf(profile, "compound")).toBe(6);
    expect(formOf(profile, "solid")).toBe(5);
    expect(formOf(profile, "open")).toBe(1);
    expect(profile.mostFrequentHead).toBe("bird");
    expect(profile.topHeads[0]).toMatchObject({
      part: "bird", count: 2,
      compounds: ["blackbird", "bluebird"],
    });
    expect(profile.topFirstParts[0]).toMatchObject({
      part: "book", count: 2,
    });
    expect(profile.summary[0]).toContain("16 words read as 15 units");
    expect(profile.caveats.join(" ")).toContain("floor, not a census");
    expect(profile.caveats.join(" ")).toContain("Small sample");
  });

  it("counts family echo and exact repetition in the window", () => {
    const profile = analyzeCompoundProfile(text);
    // bluebird echoes blackbird's head; bookstore echoes
    // bookshelf's first part.
    expect(profile.echoCount).toBe(2);
    expect(profile.repetitionCount).toBe(0);
    expect(profile.echoExamples.map((e) => [e.shared, e.sharedPart]))
      .toEqual([
        ["head", "bird"],
        ["first-part", "book"],
      ]);
    expect(profile.echoExamples[0].earlierForm).toBe("blackbird");
    expect(profile.echoExamples[0].echoForm).toBe("bluebird");
    const repeated = analyzeCompoundProfile(
      "The blackbird sang and the blackbird answered.",
    );
    expect(repeated.repetitionCount).toBe(1);
    expect(repeated.echoCount).toBe(0);
    const noWindow = analyzeCompoundProfile(text, { echoWindow: 0 });
    expect(noWindow.echoCount).toBe(0);
    expect(noWindow.repetitionCount).toBe(0);
  });

  it("keeps evidence spans pointing at the text", () => {
    const profile = analyzeCompoundProfile(text);
    expect(profile.evidence).toHaveLength(6);
    expect(profile.evidenceTruncated).toBe(false);
    for (const evidence of profile.evidence) {
      expect(
        text.slice(evidence.start, evidence.end).toLowerCase(),
      ).toBe(evidence.word);
    }
    const iceCream = profile.evidence.find(
      (e) => e.word === "ice cream",
    );
    expect(iceCream).toMatchObject({
      label: "ice + cream", form: "open", head: "cream",
    });
    const capped = analyzeCompoundProfile(text, { maxEvidence: 2 });
    expect(capped.evidence).toHaveLength(2);
    expect(capped.evidenceTruncated).toBe(true);
    // Counts never cap with the evidence.
    expect(capped.compoundCount).toBe(6);
  });

  it("counts candidates and lookalikes apart from compounds", () => {
    const candidate = analyzeCompoundProfile(
      "A starship crossed the star lane near the ship.",
    );
    expect(candidate.candidateCount).toBe(1);
    expect(candidate.compoundCount).toBe(0);
    expect(candidate.candidateShare).toBeGreaterThan(0);
    expect(candidate.caveats.join(" ")).toContain(
      "candidate splits whose headedness",
    );
    const lookalike = analyzeCompoundProfile(
      "The carpet covered the mushroom print.",
    );
    expect(lookalike.notCompoundCount).toBe(2);
    expect(lookalike.compoundCount).toBe(0);
    expect(
      lookalike.evidence.map((e) => e.status),
    ).toEqual(["not-compound", "not-compound"]);
  });

  it("merges caller-listed open compounds in running text", () => {
    const profile = analyzeCompoundProfile(
      "The night market opened and the night market glowed.",
      {
        lexicon: [
          {
            word: "night market",
            parts: ["night", "market"],
            relation: "endocentric",
            headIndex: 1,
          },
        ],
      },
    );
    expect(profile.wordCount).toBe(9);
    expect(profile.unitCount).toBe(7);
    expect(profile.compoundCount).toBe(2);
    expect(profile.openCompoundCount).toBe(2);
    expect(profile.repetitionCount).toBe(1);
    expect(profile.mostFrequentHead).toBe("market");
  });

  it("handles empty, truncated, and hyphenated text", () => {
    const empty = analyzeCompoundProfile("");
    expect(empty.wordCount).toBe(0);
    expect(empty.unitCount).toBe(0);
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.compoundShare).toBeNull();
    expect(empty.mostFrequentHead).toBeNull();
    expect(empty.summary).toEqual(["No words to profile."]);
    const truncated = analyzeCompoundProfile(text, { maxWords: 5 });
    expect(truncated.truncatedByWordCap).toBe(true);
    expect(truncated.wordCount).toBe(5);
    expect(truncated.caveats.join(" ")).toContain("Truncated at 5 words");
    const hyphenated = analyzeCompoundProfile(
      "A well-known follow-up to the mother-in-law visit.",
    );
    expect(hyphenated.hyphenatedCompoundCount).toBe(3);
    expect(hyphenated.compoundCount).toBe(3);
    expect(hyphenated.maxPartCount).toBe(3);
  });

  it("tokenizes hyphenated units and possessives whole", () => {
    const tokens = tokenizeCompoundText(
      "The writer's well-known notebook\nheld ice cream.",
    );
    expect(tokens.map((t) => t.normalized)).toEqual([
      "the", "writer's", "well-known", "notebook", "held", "ice", "cream",
    ]);
    expect(tokens[2].lineIndex).toBe(0);
    expect(tokens[4].lineIndex).toBe(1);
    const source = "The writer's well-known notebook\nheld ice cream.";
    for (const token of tokens) {
      expect(source.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("profile comparison and segments", () => {
  it("compares textures descriptively, heads only on one side named", () => {
    const a = analyzeCompoundProfile(
      "The blackbird and the bluebird ate ice cream.",
    );
    const b = analyzeCompoundProfile(
      "A well-known singer-songwriter signed the follow-up.",
    );
    const comparison = compareCompoundProfiles(a, b);
    expect(comparison.formDeltas.length).toBeGreaterThan(0);
    expect(comparison.relationDeltas.length).toBeGreaterThan(0);
    expect(comparison.patternDeltas.length).toBeGreaterThan(0);
    expect(comparison.headsOnlyInA).toContain("bird");
    expect(comparison.summary).toContain("not a verdict");
    const direct = compareCompoundTexts(
      "The blackbird sang.",
      "The blackbird sang.",
    );
    expect(direct.compoundShareDeltaPoints).toBe(0);
    expect(direct.summary).toContain("No compound-form shift");
  });

  it("profiles segments with shared and distinctive heads", () => {
    const result = analyzeCompoundSegments([
      {
        label: "Verse",
        text: "The blackbird and the bluebird by the bookshelf.",
      },
      {
        label: "Chorus",
        text: "The bluebird over the bookstore and the notebook.",
      },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse", "Chorus",
    ]);
    expect(result.sharedHeads).toContainEqual({
      head: "bird", labels: ["Verse", "Chorus"],
    });
    expect(result.segments[0].distinctiveHeads).toContain("shelf");
    expect(result.segments[1].distinctiveHeads).toContain("store");
    expect(result.shifts).toHaveLength(1);
    expect(result.shifts[0]).toMatchObject({
      fromLabel: "Verse", toLabel: "Chorus",
    });
    expect(result.caveats.join(" ")).toContain("code-switching craft");
    expect(sanitizeCompoundSegments("nope")).toEqual([]);
    expect(
      sanitizeCompoundSegments([
        { text: "blackbird" },
        { label: "Named", text: "bluebird" },
        { label: "No text" },
        42,
      ]),
    ).toEqual([
      { label: "Segment 1", text: "blackbird" },
      { label: "Named", text: "bluebird" },
    ]);
  });
});
