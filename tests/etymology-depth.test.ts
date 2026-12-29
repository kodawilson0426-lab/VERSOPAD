// VersoPad wave 16 lane 7 — etymology depth (descriptive).
// src/wordlab/etymologyDepth.ts: root families with false friends,
// borrowing paths, doublets, semantic shifts, formation, folk
// reshaping, cognate sets, one-word readings, two-word comparison,
// and profiling of structural tags (strata.ts StrataTag shape).
// The stance under test throughout: word history as material to
// write with — never a rank, never a verdict, absence from a finite
// table never dressed up as a finding, disputed origins labelled.
import { describe, expect, it } from "vitest";
import {
  BORROWING_PATHS,
  DOUBLETS,
  ETYMOLOGY_ENTRY_ERAS,
  ETYMOLOGY_LAYERS,
  ETYMOLOGY_TABLES_REVIEW_DUE,
  ETYMOLOGY_TABLES_VERSION,
  FOLK_RESHAPINGS,
  FORMATION_EXAMPLES,
  FORMATION_KINDS,
  GERMANIC_COGNATES,
  MULTI_HISTORY_WORDS,
  ROOT_FAMILIES,
  SEMANTIC_SHIFTS,
  SEMANTIC_SHIFT_KINDS,
  analyzeEtymologySegments,
  borrowingPathFor,
  cognateSetFor,
  compareEtymology,
  compareEtymologyProfiles,
  describeEtymologyReading,
  doubletFor,
  doubletPartners,
  etymologyReading,
  findRootCandidates,
  folkReshapingFor,
  formationFor,
  normalizeEtymologyTerm,
  profileEtymology,
  rootFamily,
  sanitizeEtymologyLexicon,
  sanitizeEtymologySegments,
  semanticShiftFor,
  wordsSharingRoot,
  type EtymologyTagInput,
} from "../src/wordlab/etymologyDepth";

const VERDICT_WORDS = [
  "better word", "worse word", "more correct", "purer", "impure",
  "you should", "avoid using", "replace with", "incorrect",
];

describe("built-in tables", () => {
  it("are versioned, review-dated, and substantial", () => {
    expect(ETYMOLOGY_TABLES_VERSION).toBe("etymology-depth-1");
    expect(ETYMOLOGY_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ROOT_FAMILIES.length).toBeGreaterThanOrEqual(60);
    expect(BORROWING_PATHS.length).toBeGreaterThanOrEqual(45);
    expect(DOUBLETS.length).toBeGreaterThanOrEqual(35);
    expect(SEMANTIC_SHIFTS.length).toBeGreaterThanOrEqual(35);
    expect(FORMATION_EXAMPLES.length).toBeGreaterThanOrEqual(50);
    expect(FOLK_RESHAPINGS.length).toBeGreaterThanOrEqual(20);
    expect(GERMANIC_COGNATES.length).toBeGreaterThanOrEqual(25);
  });

  it("root families: unique ids, examples contain a form, false friends do not double as examples", () => {
    const ids = new Set<string>();
    for (const root of ROOT_FAMILIES) {
      expect(ids.has(root.id), root.id).toBe(false);
      ids.add(root.id);
      expect(root.id).toBe(normalizeEtymologyTerm(root.id));
      expect(root.forms.length).toBeGreaterThanOrEqual(1);
      expect(root.gloss.length).toBeGreaterThan(2);
      expect(root.note.length).toBeGreaterThan(20);
      expect(root.examples.length).toBeGreaterThanOrEqual(3);
      expect(new Set(root.examples).size).toBe(root.examples.length);
      for (const example of root.examples) {
        expect(example, `${root.id}/${example}`).toBe(
          normalizeEtymologyTerm(example),
        );
        // The checkable claim: a listed example carries a listed form.
        expect(
          root.forms.some((form) => example.includes(form)),
          `${root.id}/${example}`,
        ).toBe(true);
        expect(root.falseFriends ?? []).not.toContain(example);
      }
      for (const friend of root.falseFriends ?? []) {
        expect(friend).toBe(normalizeEtymologyTerm(friend));
      }
    }
  });

  it("borrowing paths: normalized, valid layer/era, steps oldest-first, confidence stated", () => {
    const words = new Set<string>();
    for (const path of BORROWING_PATHS) {
      expect(words.has(path.word), path.word).toBe(false);
      words.add(path.word);
      expect(path.word).toBe(normalizeEtymologyTerm(path.word));
      expect(ETYMOLOGY_LAYERS).toContain(path.layer);
      expect(path.layer).not.toBe("unknown");
      expect(ETYMOLOGY_ENTRY_ERAS).toContain(path.era);
      expect(path.steps.length).toBeGreaterThanOrEqual(1);
      for (const step of path.steps) {
        expect(step.language.length).toBeGreaterThan(2);
      }
      expect(path.note.length).toBeGreaterThan(20);
      expect(path.confidence).toBeGreaterThan(0);
      expect(path.confidence).toBeLessThanOrEqual(1);
      if (path.disputed) expect(path.confidence).toBeLessThanOrEqual(0.6);
    }
    // Donor is the last step; root origin is the first.
    const chocolate = borrowingPathFor("chocolate")!;
    expect(chocolate.steps[0].language).toBe("Nahuatl");
    expect(chocolate.steps.at(-1)!.language).toBe("Spanish");
    // Disputed origins are labelled, not tidied.
    expect(borrowingPathFor("jazz")!.disputed).toBe(true);
    expect(borrowingPathFor("bistro")!.disputed).toBe(true);
    expect(borrowingPathFor("bistro")!.note).toContain("folk etymology");
  });

  it("doublets: at least two distinct members, reciprocal lookup, no word in two sets", () => {
    const seen = new Map<string, string>();
    for (const set of DOUBLETS) {
      expect(set.members.length).toBeGreaterThanOrEqual(2);
      const words = set.members.map((m) => m.word);
      expect(new Set(words).size).toBe(words.length);
      expect(set.sharedOrigin.length).toBeGreaterThan(10);
      expect(set.note.length).toBeGreaterThan(20);
      expect(set.confidence).toBeGreaterThan(0.5);
      for (const member of set.members) {
        expect(member.word).toBe(normalizeEtymologyTerm(member.word));
        expect(member.route.length).toBeGreaterThan(3);
        expect(seen.has(member.word), member.word).toBe(false);
        seen.set(member.word, set.id);
        expect(doubletFor(member.word)).toBe(set);
      }
    }
    expect(doubletPartners("shirt").map((m) => m.word)).toEqual(["skirt"]);
    expect(doubletPartners("hotel").map((m) => m.word).sort()).toEqual([
      "hospital", "hostel",
    ]);
    expect(doubletPartners("banana")).toEqual([]);
    // Inherited/learned pairs are distinguished from true doublets.
    expect(doubletFor("foot")!.relation).toBe("inherited-and-learned");
    expect(doubletFor("shirt")!.relation).toBe("doublet");
    // Tea/chai: one word, two trade routes.
    expect(doubletFor("tea")).toBe(doubletFor("chai"));
  });

  it("semantic shifts: valid kinds, from/to stated, every kind populated", () => {
    const kinds = new Set(SEMANTIC_SHIFT_KINDS.map((k) => k.kind));
    const words = new Set<string>();
    for (const shift of SEMANTIC_SHIFTS) {
      expect(kinds.has(shift.kind), shift.word).toBe(true);
      expect(words.has(shift.word), shift.word).toBe(false);
      words.add(shift.word);
      expect(shift.from.length).toBeGreaterThan(3);
      expect(shift.to.length).toBeGreaterThan(3);
      expect(shift.from).not.toBe(shift.to);
      expect(shift.note.length).toBeGreaterThan(20);
      expect(shift.confidence).toBeGreaterThan(0);
      if (shift.disputed) expect(shift.confidence).toBeLessThanOrEqual(0.6);
    }
    for (const info of SEMANTIC_SHIFT_KINDS) {
      expect(info.description.length).toBeGreaterThan(20);
      expect(
        SEMANTIC_SHIFTS.some((s) => s.kind === info.kind),
        info.kind,
      ).toBe(true);
    }
    expect(semanticShiftFor("nice")!.kind).toBe("amelioration");
    expect(semanticShiftFor("villain")!.kind).toBe("pejoration");
    // The salt story is labelled disputed, not repeated as fact.
    expect(semanticShiftFor("salary")!.disputed).toBe(true);
  });

  it("formation examples: valid kinds, every kind populated", () => {
    const kinds = new Set(FORMATION_KINDS.map((k) => k.kind));
    const words = new Set<string>();
    for (const example of FORMATION_EXAMPLES) {
      expect(kinds.has(example.kind), example.word).toBe(true);
      expect(words.has(example.word), example.word).toBe(false);
      words.add(example.word);
      expect(example.note.length).toBeGreaterThan(20);
      expect(example.confidence).toBeGreaterThan(0);
    }
    for (const info of FORMATION_KINDS) {
      expect(info.description.length).toBeGreaterThan(20);
      expect(
        FORMATION_EXAMPLES.some((e) => e.kind === info.kind),
        info.kind,
      ).toBe(true);
    }
    expect(formationFor("smog")!.kind).toBe("blend");
    expect(formationFor("edit")!.kind).toBe("back-formation");
    expect(formationFor("ok")!.kind).toBe("initialism");
    expect(formationFor("laser")!.kind).toBe("acronym");
  });

  it("folk reshapings and cognates are well-formed", () => {
    const words = new Set<string>();
    for (const folk of FOLK_RESHAPINGS) {
      expect(words.has(folk.word), folk.word).toBe(false);
      words.add(folk.word);
      expect(folk.looksLike.length).toBeGreaterThan(3);
      expect(folk.actual.length).toBeGreaterThan(3);
      expect(folk.note.length).toBeGreaterThan(20);
    }
    expect(folkReshapingFor("crayfish")!.actual).toContain("crevice");
    expect(folkReshapingFor("island")!.note).toContain("silent s");
    const concepts = new Set<string>();
    for (const set of GERMANIC_COGNATES) {
      expect(concepts.has(set.concept), set.concept).toBe(false);
      concepts.add(set.concept);
      expect(set.english).toBe(normalizeEtymologyTerm(set.english));
      expect(set.german.length).toBeGreaterThan(2);
      expect(set.note.length).toBeGreaterThan(15);
      expect(cognateSetFor(set.english)).toBe(set);
    }
    expect(cognateSetFor("water")!.german).toBe("Wasser");
  });

  it("no table note carries a verdict or a replacement suggestion", () => {
    const notes = [
      ...ROOT_FAMILIES.map((r) => r.note),
      ...BORROWING_PATHS.map((p) => p.note),
      ...DOUBLETS.map((d) => d.note),
      ...SEMANTIC_SHIFTS.map((s) => s.note),
      ...FORMATION_EXAMPLES.map((f) => f.note),
      ...FOLK_RESHAPINGS.map((f) => f.note),
      ...GERMANIC_COGNATES.map((c) => c.note),
      ...Object.values(MULTI_HISTORY_WORDS),
    ];
    for (const note of notes) {
      const lower = note.toLowerCase();
      for (const verdict of VERDICT_WORDS) {
        expect(lower, note).not.toContain(verdict);
      }
    }
  });
});

describe("root candidates", () => {
  it("listed examples are the strong claim", () => {
    const candidates = findRootCandidates("dictionary");
    expect(candidates[0].root.id).toBe("dict");
    expect(candidates[0].basis).toBe("listed-example");
    expect(candidates[0].confidence).toBe(0.9);
    expect(candidates[0].matchedForm).toBe("dict");
    expect(candidates[0].index).toBe(0);
  });

  it("a word can carry two listed roots", () => {
    const ids = findRootCandidates("manuscript")
      .filter((c) => c.basis === "listed-example")
      .map((c) => c.root.id);
    expect(ids).toContain("man");
    expect(ids).toContain("scrib");
    const aqueduct = findRootCandidates("aqueduct")
      .filter((c) => c.basis === "listed-example")
      .map((c) => c.root.id);
    expect(aqueduct).toContain("aqua");
    expect(aqueduct).toContain("duct");
  });

  it("unlisted spelling matches are modest-confidence candidates", () => {
    const candidates = findRootCandidates("dictation");
    const dict = candidates.find((c) => c.root.id === "dict")!;
    expect(dict.basis).toBe("spelling");
    expect(dict.confidence).toBeLessThanOrEqual(0.65);
    expect(dict.note).toContain("reading to check");
    expect(dict.note).toContain("not an attested etymology");
  });

  it("named false friends are excluded by default and labelled on request", () => {
    expect(findRootCandidates("path").map((c) => c.root.id)).not.toContain("path");
    expect(findRootCandidates("legal").map((c) => c.root.id)).not.toContain("leg");
    expect(findRootCandidates("human").map((c) => c.root.id)).not.toContain("man");
    expect(findRootCandidates("mission").map((c) => c.root.id)).toContain("mit");
    expect(findRootCandidates("mission").map((c) => c.root.id)).not.toContain("mis");
    const withFriends = findRootCandidates("pathway", {
      includeFalseFriends: true,
    });
    const friend = withFriends.find((c) => c.root.id === "path")!;
    expect(friend.confidence).toBe(0.1);
    expect(friend.note).toContain("false friend");
  });

  it("a bare root spelling is not evidence; empty input is empty", () => {
    expect(findRootCandidates("port")).toEqual([]);
    expect(findRootCandidates("log")).toEqual([]);
    expect(findRootCandidates("")).toEqual([]);
    expect(findRootCandidates("  !!! ")).toEqual([]);
    // But a listed example equal to its form still reads.
    expect(findRootCandidates("scope")[0].basis).toBe("listed-example");
  });

  it("is deterministic and respects the limit", () => {
    const a = findRootCandidates("transportation");
    const b = findRootCandidates("transportation");
    expect(a).toEqual(b);
    expect(findRootCandidates("transportation", { limit: 1 })).toHaveLength(1);
    expect(findRootCandidates("transportation", { limit: 0 })).toEqual([]);
  });

  it("wordsSharingRoot by id and by word, caller words labelled", () => {
    const byId = wordsSharingRoot("dict", ["dictation", "verdict", "banana"])!;
    expect(byId.root.id).toBe("dict");
    expect(byId.words).toContain("dictionary");
    expect(byId.words).toContain("verdict");
    expect(byId.spellingCandidates).toEqual(["dictation"]);
    const byWord = wordsSharingRoot("dictionary")!;
    expect(byWord.root.id).toBe("dict");
    expect(wordsSharingRoot("zzzzqq")).toBeUndefined();
    // False friends never join the family.
    const path = wordsSharingRoot("path", ["pathway", "empathy"])!;
    expect(path.words).toContain("empathy");
    expect(path.spellingCandidates).not.toContain("pathway");
  });

  it("rootFamily lookup normalizes", () => {
    expect(rootFamily(" Dict ")!.gloss).toContain("say");
    expect(rootFamily("nope")).toBeUndefined();
  });
});

describe("one-word readings", () => {
  it("aggregates path, doublet, and root for a borrowed word", () => {
    const reading = etymologyReading("Tea");
    expect(reading.normalized).toBe("tea");
    expect(reading.unknown).toBe(false);
    expect(reading.path!.steps.at(-1)!.language).toBe("Dutch");
    expect(reading.doublet!.id).toBe("tea-chai");
    expect(reading.summary).toContain("Borrowing path");
    expect(reading.summary).toContain("chai");
  });

  it("aggregates shift and formation where both are listed", () => {
    const reading = etymologyReading("crayfish");
    expect(reading.formation!.kind).toBe("folk-reshaping");
    expect(reading.folk!.actual).toContain("crevice");
    expect(reading.summary).toContain("Folk reshaping");
    const nice = etymologyReading("nice");
    expect(nice.shift!.kind).toBe("amelioration");
    expect(nice.summary).toContain("etymological fallacy");
  });

  it("unknown words stay honestly unknown, spelling candidates do not clear the flag", () => {
    const reading = etymologyReading("dictation");
    expect(reading.unknown).toBe(true);
    expect(reading.rootCandidates.length).toBeGreaterThan(0);
    expect(reading.summary).toContain("candidate root");
    expect(reading.summary).toContain("not an etymology");
    const blank = etymologyReading("flibberty");
    expect(blank.unknown).toBe(true);
    expect(blank.summary).toContain("not listed here");
    expect(blank.summary).toContain("absence is not a finding");
  });

  it("multi-history and false-friend words say so", () => {
    const path = etymologyReading("path");
    expect(path.multiHistoryNote).toContain("Germanic");
    expect(path.falseFriendRoots).toContain("path");
    expect(path.summary).toContain("False-friend warning");
    expect(path.summary).toContain("More than one history");
    expect(etymologyReading("race").multiHistoryNote).toContain("contest");
  });

  it("caller entries win and are named as the writer's record", () => {
    const reading = etymologyReading("jazz", {
      lexicon: [{
        word: "jazz",
        layer: "world",
        donor: "my grandfather's bandstand",
        note: "Family story, unverified.",
        estimated: true,
      }],
    });
    expect(reading.unknown).toBe(false);
    expect(reading.caller!.donor).toContain("bandstand");
    expect(reading.summary).toContain("Writer's own record");
    expect(reading.summary).toContain("marked estimated");
    // The built-in disputed path is still shown alongside.
    expect(reading.summary).toContain("disputed");
  });

  it("describeEtymologyReading is pure over the reading object", () => {
    const reading = etymologyReading("shirt");
    expect(describeEtymologyReading(reading)).toBe(reading.summary);
    for (const verdict of VERDICT_WORDS) {
      expect(reading.summary.toLowerCase()).not.toContain(verdict);
    }
  });
});

describe("comparing two words", () => {
  it("finds doublet kinship", () => {
    const comparison = compareEtymology("shirt", "skirt");
    expect(comparison.sharedDoublet!.id).toBe("shirt-skirt");
    expect(comparison.summary).toContain("share an origin");
  });

  it("finds shared listed roots", () => {
    const comparison = compareEtymology("dictionary", "verdict");
    expect(comparison.sharedListedRoots.map((r) => r.id)).toContain("dict");
    expect(comparison.summary).toContain("listed examples");
  });

  it("spelling-only kinship is labelled as unproven", () => {
    const comparison = compareEtymology("dictation", "dictator");
    expect(comparison.sharedListedRoots).toEqual([]);
    expect(comparison.sharedSpellingRoots.map((r) => r.id)).toContain("dict");
    expect(comparison.summary).toContain("do not prove kinship");
  });

  it("finds a shared donor from paths and from caller entries", () => {
    const byPath = compareEtymology("chocolate", "tomato");
    expect(byPath.sameDonor).toBe("Spanish");
    const byCaller = compareEtymology("alpha", "beta", {
      lexicon: [
        { word: "alpha", donor: "Greek" },
        { word: "beta", donor: "greek" },
      ],
    });
    expect(byCaller.sameDonor).toBe("Greek");
  });

  it("no shared history is absence, not proof of unrelatedness", () => {
    const comparison = compareEtymology("banana", "flibberty");
    expect(comparison.sharedDoublet).toBeUndefined();
    expect(comparison.summary).toContain("not proof");
  });
});

describe("caller lexicon sanitizing", () => {
  it("keeps valid rows, drops invalid fields, first duplicate wins", () => {
    const clean = sanitizeEtymologyLexicon([
      { word: " Jazz ", layer: "world", donor: " unsettled ", confidence: 2 },
      { word: "jazz", layer: "greek" },
      { word: "widget", layer: "martian", era: "bronze-age", formation: "magic", shift: "sideways" },
      { word: "" },
      { donor: "no word" },
      "not an object",
      null,
      { word: "gadget", donorPath: ["French", "", 42, "Latin"], estimated: true },
    ]);
    expect(clean.map((e) => e.word)).toEqual(["jazz", "widget", "gadget"]);
    expect(clean[0].layer).toBe("world");
    expect(clean[0].donor).toBe("unsettled");
    expect(clean[0].confidence).toBe(1);
    expect(clean[1].layer).toBeUndefined();
    expect(clean[1].era).toBeUndefined();
    expect(clean[1].formation).toBeUndefined();
    expect(clean[1].shift).toBeUndefined();
    expect(clean[1].confidence).toBe(0.8);
    expect(clean[2].donorPath).toEqual(["French", "Latin"]);
    expect(clean[2].estimated).toBe(true);
  });

  it("non-array input sanitizes to empty", () => {
    expect(sanitizeEtymologyLexicon(undefined)).toEqual([]);
    expect(sanitizeEtymologyLexicon("jazz")).toEqual([]);
    expect(sanitizeEtymologyLexicon({ word: "jazz" })).toEqual([]);
  });
});

// Structural fixtures in the strata.ts StrataTag shape: this module
// profiles them without importing the engine.
const TAGS: EtymologyTagInput[] = [
  { word: "the", normalized: "the", layer: "germanic", donor: "Old English", basis: "lexicon", estimated: false, confidence: 0.9 },
  { word: "heart", normalized: "heart", layer: "germanic", donor: "Old English", basis: "lexicon", estimated: false, confidence: 0.9 },
  { word: "they", normalized: "they", layer: "norse", donor: "Old Norse", basis: "lexicon", estimated: false, confidence: 0.9 },
  { word: "question", normalized: "question", layer: "french", donor: "Anglo-French", root: "Latin", era: "middle-english", basis: "lexicon", estimated: false, confidence: 0.9 },
  { word: "chocolate", normalized: "chocolate", layer: "world", donor: "Spanish", root: "Nahuatl", era: "early-modern", basis: "lexicon", estimated: false, confidence: 0.9 },
  { word: "flibberty", normalized: "flibberty", layer: "unknown", basis: "unknown", estimated: false, confidence: 0 },
  { word: "nationalization", normalized: "nationalization", layer: "latin", basis: "suffix-heuristic", estimated: true, confidence: 0.6 },
  { word: "the", normalized: "the", layer: "germanic", donor: "Old English", basis: "lexicon", estimated: false, confidence: 0.9 },
];

describe("profiling structural tags", () => {
  it("counts layers, donors, roots, eras with unknown/estimated shares stated", () => {
    const profile = profileEtymology(TAGS);
    expect(profile.totalTokens).toBe(8);
    expect(profile.taggedTokens).toBe(7);
    expect(profile.unknownTokens).toBe(1);
    expect(profile.unknownPercent).toBe(12.5);
    expect(profile.estimatedTokens).toBe(1);
    expect(profile.uniqueWords).toBe(7);
    expect(profile.smallSample).toBe(true);
    expect(profile.truncated).toBe(false);
    expect(profile.byLayer[0]).toEqual({
      value: "germanic", count: 3, percent: 37.5,
    });
    expect(profile.dominantLayer).toBe("germanic");
    expect(profile.byDonor[0].value).toBe("Old English");
    expect(profile.donorDiversity).toBe(4);
    expect(profile.rootDiversity).toBe(2);
    // question and chocolate both carry donor != root.
    expect(profile.donorRootDivergencePercent).toBe(100);
    expect(profile.byEra.map((c) => c.value)).toContain("middle-english");
    expect(profile.note).toContain("not a score");
    expect(profile.note).toContain("Small sample");
  });

  it("empty input profiles to zeros with no dominant layer", () => {
    const profile = profileEtymology([]);
    expect(profile.totalTokens).toBe(0);
    expect(profile.unknownPercent).toBe(0);
    expect(profile.dominantLayer).toBeNull();
    expect(profile.donorRootDivergencePercent).toBeNull();
    expect(profile.byLayer).toEqual([]);
  });

  it("a tied lead names no dominant layer; unknown never wins", () => {
    const tied = profileEtymology([
      { normalized: "heart", layer: "germanic" },
      { normalized: "question", layer: "french" },
      { normalized: "zzz", layer: "unknown" },
      { normalized: "yyy", layer: "unknown" },
      { normalized: "xxx", layer: "unknown" },
    ]);
    expect(tied.dominantLayer).toBeNull();
    expect(tied.unknownPercent).toBe(60);
  });

  it("invalid layer/era strings fall back honestly", () => {
    const profile = profileEtymology([
      { normalized: "widget", layer: "martian", era: "bronze-age" },
    ]);
    expect(profile.unknownTokens).toBe(1);
    expect(profile.byEra).toEqual([]);
  });

  it("truncation is reported and counts cover the slice", () => {
    const profile = profileEtymology(TAGS, { maxTags: 3 });
    expect(profile.truncated).toBe(true);
    expect(profile.totalTokens).toBe(3);
    expect(profile.note).toContain("Truncated at 3");
  });

  it("comparing profiles gives descriptive deltas", () => {
    const a = profileEtymology(TAGS);
    const b = profileEtymology([
      { normalized: "question", layer: "french", donor: "Anglo-French" },
      { normalized: "royal", layer: "french", donor: "Old French" },
      { normalized: "heart", layer: "germanic", donor: "Old English" },
      { normalized: "the", layer: "germanic", donor: "Old English" },
    ]);
    const comparison = compareEtymologyProfiles(a, b);
    const french = comparison.layerDeltas.find((d) => d.value === "french")!;
    expect(french.aPercent).toBe(12.5);
    expect(french.bPercent).toBe(50);
    expect(french.deltaPoints).toBe(37.5);
    expect(comparison.summary).toContain("texture");
    for (const verdict of VERDICT_WORDS) {
      expect(comparison.summary.toLowerCase()).not.toContain(verdict);
    }
    const same = compareEtymologyProfiles(a, a);
    expect(same.summary).toContain("No layer difference");
  });
});

describe("segments", () => {
  it("profiles per segment and finds recurring donors/roots", () => {
    const result = analyzeEtymologySegments([
      { label: "verse", tags: TAGS },
      {
        label: "chorus",
        tags: [
          { normalized: "question", layer: "french", donor: "Anglo-French", root: "Latin" },
          { normalized: "heart", layer: "germanic", donor: "Old English" },
          { normalized: "sushi", layer: "world", donor: "Japanese", root: "Japanese" },
        ],
      },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual(["verse", "chorus"]);
    expect(result.segments[0].profile.totalTokens).toBe(8);
    const sharedDonors = result.sharedDonors.map((d) => d.value);
    expect(sharedDonors).toContain("Anglo-French");
    expect(sharedDonors).toContain("Old English");
    expect(sharedDonors).not.toContain("Japanese");
    expect(result.sharedRoots.map((r) => r.value)).toContain("Latin");
    expect(result.note).toContain("neither is scored");
  });

  it("sanitizes segment input from untrusted shapes", () => {
    const clean = sanitizeEtymologySegments([
      { label: " verse ", tags: [{ normalized: "heart", layer: "germanic", junk: 1 }, "nope"] },
      { label: "", tags: [] },
      { tags: [] },
      "nope",
    ]);
    expect(clean).toHaveLength(1);
    expect(clean[0].label).toBe("verse");
    expect(clean[0].tags).toEqual([
      { normalized: "heart", layer: "germanic" },
    ]);
    expect(sanitizeEtymologySegments(undefined)).toEqual([]);
  });

  it("normalizeEtymologyTerm folds case, space, and curly apostrophes", () => {
    expect(normalizeEtymologyTerm("  Don’t  ")).toBe("don't");
    expect(normalizeEtymologyTerm("Flea Market")).toBe("flea market");
    expect(normalizeEtymologyTerm("...word!")).toBe("word");
  });
});
