// VersoPad wave 20 lane 8 — homophone depth (descriptive).
// src/wordlab/homophoneDepth.ts: same-sound sets by kind (exact,
// dialect-dependent, near), mates ranked by pun/confusion
// heuristics, two-word comparison, swap assessment, heteronym
// traps, annotation of flat candidate lists, and passage/segment
// profiles. The stance under test throughout: sound, spelling,
// and grammar reported with accent caveats — never a spelling
// called wrong, absence from the table never a finding.
import { describe, expect, it } from "vitest";
import {
  HETERONYM_TRAPS,
  HOMOPHONE_KINDS,
  HOMOPHONE_POSES,
  HOMOPHONE_REGISTERS,
  HOMOPHONE_SETS,
  HOMOPHONE_TABLES_REVIEW_DUE,
  analyzeHomophoneSegments,
  analyzeHomophones,
  annotateHomophoneCandidates,
  assessHomophoneSwap,
  classifyPronunciationPair,
  compareHomophones,
  heteronymTrapFor,
  homophoneConfusionScore,
  homophonePunScore,
  homophoneReading,
  homophoneRoster,
  homophoneSetsFor,
  homophoneSpellingDistance,
  homophonesFor,
  normalizeHomophoneTerm,
  sanitizeHomophoneLexicon,
  sanitizeHomophoneSegments,
  searchHomophoneSets,
  tokenizeHomophoneText,
} from "../src/wordlab/homophoneDepth";
import { parsePronunciation } from "../src/wordlab/phonetics";

describe("built-in tables", () => {
  it("are well-formed, normalized, unique, and review-dated", () => {
    expect(HOMOPHONE_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(HOMOPHONE_SETS.length).toBeGreaterThanOrEqual(100);
    const ids = new Set<string>();
    let memberCount = 0;
    const kindsSeen = new Set<string>();
    const posesSeen = new Set<string>();
    const registersSeen = new Set<string>();
    for (const set of HOMOPHONE_SETS) {
      expect(ids.has(set.id), set.id).toBe(false);
      ids.add(set.id);
      expect(set.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(set.label.length).toBeGreaterThan(3);
      expect(set.note.length, set.id).toBeGreaterThan(40);
      expect(set.respelling.length, set.id).toBeGreaterThan(1);
      expect(set.source).toBe("built-in");
      // Every shipped pronunciation parses as real ARPABET.
      expect(parsePronunciation(set.pronunciation), set.id).not.toBeNull();
      expect(set.members.length, set.id).toBeGreaterThanOrEqual(2);
      kindsSeen.add(set.kind);
      const terms = new Set<string>();
      for (const member of set.members) {
        memberCount += 1;
        expect(member.term, set.id).toBe(normalizeHomophoneTerm(member.term));
        expect(terms.has(member.term), `${set.id}:${member.term}`).toBe(false);
        terms.add(member.term);
        expect(HOMOPHONE_POSES).toContain(member.pos);
        expect(member.commonness).toBeGreaterThanOrEqual(1);
        expect(member.commonness).toBeLessThanOrEqual(5);
        expect(member.gloss.length, member.term).toBeGreaterThan(10);
        expect(member.example.length, member.term).toBeGreaterThan(3);
        expect(HOMOPHONE_REGISTERS).toContain(member.register);
        expect(member.source).toBe("built-in");
        posesSeen.add(member.pos);
        registersSeen.add(member.register);
      }
    }
    expect(memberCount).toBeGreaterThanOrEqual(240);
    expect(kindsSeen).toEqual(
      new Set(["exact", "dialect-dependent", "near"]),
    );
    // Grammar-crossing sets are the point: determiners,
    // contractions, pronouns, and prepositions all ship.
    for (const pos of [
      "noun", "verb", "adjective", "adverb", "pronoun",
      "preposition", "determiner", "conjunction", "interjection",
      "contraction",
    ]) {
      expect(posesSeen.has(pos), pos).toBe(true);
    }
    for (const register of ["neutral", "formal", "literary", "technical", "informal"]) {
      expect(registersSeen.has(register), register).toBe(true);
    }
    // Multi-set membership is represented, not flattened:
    // or joins the exact trio and the non-rhotic pair; caught
    // joins two dialect sets.
    expect(homophoneSetsFor("or").map((s) => s.id)).toEqual([
      "oar-or-ore",
      "or-awe",
    ]);
    expect(homophoneSetsFor("caught").map((s) => s.id)).toEqual([
      "cot-caught",
      "caught-court",
    ]);
    expect(homophoneSetsFor("pour").map((s) => s.id)).toEqual([
      "pore-pour",
      "poor-pour-pore",
    ]);
  });

  it("kinds describe accent behaviour honestly", () => {
    expect(HOMOPHONE_KINDS.map((k) => k.kind)).toEqual([
      "exact",
      "dialect-dependent",
      "near",
    ]);
    const exact = HOMOPHONE_KINDS[0];
    expect(exact.travelsAcrossAccents).toBe(true);
    expect(exact.inaudibleSwap).toBe(true);
    for (const info of HOMOPHONE_KINDS.slice(1)) {
      expect(info.travelsAcrossAccents).toBe(false);
      expect(info.inaudibleSwap).toBe(false);
      expect(info.description.length).toBeGreaterThan(60);
    }
  });

  it("heteronym traps are unique, two-sounded, and explained", () => {
    expect(HETERONYM_TRAPS.length).toBeGreaterThanOrEqual(20);
    const seen = new Set<string>();
    for (const trap of HETERONYM_TRAPS) {
      expect(seen.has(trap.term), trap.term).toBe(false);
      seen.add(trap.term);
      expect(trap.readings).toHaveLength(2);
      expect(trap.note.length).toBeGreaterThan(30);
      for (const reading of trap.readings) {
        expect(parsePronunciation(reading.pronunciation), trap.term)
          .not.toBeNull();
        expect(reading.gloss.length).toBeGreaterThan(10);
      }
      // The two readings really are different sounds.
      expect(
        classifyPronunciationPair(
          trap.readings[0].pronunciation,
          trap.readings[1].pronunciation,
        ),
        trap.term,
      ).not.toBe("identical");
    }
    expect(heteronymTrapFor("Read")?.term).toBe("read");
    expect(heteronymTrapFor("there")).toBeNull();
    // Set members that are heteronyms carry a caution naming
    // the reading that does not join the set.
    const read = homophoneReading("read");
    expect(read.memberships[0].member.caution).toContain("red");
    expect(read.heteronym?.term).toBe("read");
  });
});

describe("normalizing + sanitizing", () => {
  it("folds case, hyphens, curly apostrophes, and punctuation", () => {
    expect(normalizeHomophoneTerm("  They’re! ")).toBe("they're");
    expect(normalizeHomophoneTerm("WELL-OFF")).toBe("well off");
    expect(normalizeHomophoneTerm("...")).toBe("");
    // Apostrophes survive: they're and their stay distinct.
    expect(normalizeHomophoneTerm("they're")).not.toBe(
      normalizeHomophoneTerm("their"),
    );
  });

  it("sanitizes caller lexicon: clamps, drops junk, last wins", () => {
    const clean = sanitizeHomophoneLexicon([
      { setId: "Koda Coda!", term: " Koda ", commonness: 99, pos: "noun" },
      { setId: "koda-coda", term: "koda", commonness: 2, gloss: "  mine  " },
      { setId: "", term: "x" },
      { term: "no set" },
      "junk",
      {
        setId: "koda-coda",
        term: "coda",
        pos: "bogus",
        pronunciation: "k ow1 d ah0",
      },
      { setId: "bad-sound", term: "zzz", pronunciation: "not arpabet!!" },
    ]);
    expect(clean).toHaveLength(3);
    const koda = clean.find((e) => e.term === "koda")!;
    expect(koda.setId).toBe("koda-coda");
    expect(koda.commonness).toBe(2);
    expect(koda.gloss).toBe("mine");
    const coda = clean.find((e) => e.term === "coda")!;
    expect(coda.pos).toBeUndefined();
    expect(coda.pronunciation).toBe("K OW1 D AH0");
    const zzz = clean.find((e) => e.term === "zzz")!;
    expect(zzz.pronunciation).toBeUndefined();
    expect(sanitizeHomophoneLexicon("nope")).toEqual([]);
    expect(sanitizeHomophoneLexicon(null)).toEqual([]);
  });

  it("caller members replace built-ins and can add sets", () => {
    const options = {
      lexicon: [
        {
          setId: "there-their-theyre",
          term: "their",
          pos: "determiner" as const,
          commonness: 1,
          gloss: "In my dialect notes, their is the rare spelling.",
        },
        {
          setId: "koda-coda",
          label: "koda / coda",
          kind: "exact" as const,
          pronunciation: "K OW1 D AH0",
          respelling: "KOH-duh",
          note: "Stage name against closing passage: the pun the set exists for.",
          term: "koda",
          pos: "noun" as const,
          commonness: 2,
          gloss: "A stage name.",
          example: "koda on the mic",
        },
        {
          setId: "koda-coda",
          term: "coda",
          pos: "noun" as const,
          commonness: 2,
          gloss: "The closing passage of a piece.",
          example: "the final coda",
        },
      ],
    };
    const reading = homophoneReading("their", options);
    expect(reading.memberships[0].member.commonness).toBe(1);
    expect(reading.memberships[0].member.source).toBe("caller");
    // Built-in table itself is untouched.
    expect(homophoneReading("their").memberships[0].member.commonness).toBe(5);
    expect(homophonesFor("koda", options).map((c) => c.term)).toEqual([
      "coda",
    ]);
    expect(homophoneSetsFor("koda", options)[0].source).toBe("caller");
    expect(homophoneReading("koda").known).toBe(false);
  });
});

describe("spelling distance + pronunciation relation + scores", () => {
  it("measures letter edit distance", () => {
    expect(homophoneSpellingDistance("their", "their")).toBe(0);
    expect(homophoneSpellingDistance("lose", "loose")).toBe(1);
    expect(homophoneSpellingDistance("their", "there")).toBe(2);
    expect(homophoneSpellingDistance("their", "they're")).toBe(3);
    expect(homophoneSpellingDistance("right", "write")).toBe(4);
    expect(homophoneSpellingDistance("", "abc")).toBe(3);
  });

  it("classifies pronunciation pairs without guessing", () => {
    expect(classifyPronunciationPair("DH EH1 R", "DH EH1 R")).toBe("identical");
    // Desert land/abandon: one vowel and the stress move.
    expect(classifyPronunciationPair("D EH1 Z ER0 T", "D IH0 Z ER1 T"))
      .toBe("near");
    expect(classifyPronunciationPair("K AA1 N T EH0 N T", "K AH0 N T EH1 N T"))
      .toBe("near");
    // Same sounds, stress moved.
    expect(classifyPronunciationPair("AA1 B JH EH0 K T", "AA0 B JH EH1 K T"))
      .toBe("stress-only");
    // One phoneme differs: lose / loose.
    expect(classifyPronunciationPair("L UW1 Z", "L UW1 S")).toBe("near");
    expect(classifyPronunciationPair("K AE1 T", "D AO1 G")).toBe("different");
    expect(classifyPronunciationPair("not arpabet", "K AE1 T")).toBe("unknown");
    expect(classifyPronunciationPair("", "")).toBe("unknown");
  });

  it("scores pun above confusion for grammar-flip exact mates", () => {
    const their = { term: "their", pos: "determiner" as const, commonness: 5 };
    const theyre = { term: "they're", pos: "contraction" as const, commonness: 5 };
    expect(homophonePunScore(their, theyre, "exact")).toBe(8.9);
    expect(homophoneConfusionScore(their, theyre, "exact")).toBe(5.8);
    // Same pair read as a near set: pun collapses, confusion rises.
    expect(homophonePunScore(their, theyre, "near")).toBeLessThan(8.9);
    expect(homophoneConfusionScore(their, theyre, "near")).toBeGreaterThan(5.8);
    const lose = { term: "lose", pos: "verb" as const, commonness: 5 };
    const loose = { term: "loose", pos: "adjective" as const, commonness: 4 };
    expect(homophoneConfusionScore(lose, loose, "near")).toBe(7.3);
    for (const score of [
      homophonePunScore(lose, loose, "near"),
      homophoneConfusionScore(lose, loose, "exact"),
    ]) {
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(10);
    }
  });
});

describe("single-term reading", () => {
  it("ranks mates by pun score with reasons", () => {
    const reading = homophoneReading("right");
    expect(reading.known).toBe(true);
    expect(reading.ambiguous).toBe(false);
    const membership = reading.memberships[0];
    expect(membership.setId).toBe("right-write-rite-wright");
    expect(membership.mates.map((m) => m.term)).toEqual([
      "write",
      "rite",
      "wright",
    ]);
    expect(membership.mates[0].reasons).toContain(
      "same sound in most accents",
    );
    expect(membership.mates[0].reasons).toContain(
      "grammar flip: adjective to verb",
    );
    expect(reading.summary.join(" ")).toContain("Strongest mate");
    expect(reading.caveats.join(" ")).toContain("accent-relative");
  });

  it("keeps multi-set memberships separate and flags ambiguity", () => {
    const reading = homophoneReading("Or");
    expect(reading.ambiguous).toBe(true);
    expect(reading.memberships.map((m) => m.setId)).toEqual([
      "oar-or-ore",
      "or-awe",
    ]);
    expect(reading.memberships[0].kind).toBe("exact");
    expect(reading.memberships[1].kind).toBe("dialect-dependent");
    expect(reading.summary.join(" ")).toContain("different sound groupings");
  });

  it("unknown terms stay unknown, heteronyms still surface", () => {
    const reading = homophoneReading("flibberty");
    expect(reading.known).toBe(false);
    expect(reading.memberships).toEqual([]);
    expect(reading.summary.join(" ")).toContain("not in the homophone tables");
    expect(homophoneReading("").summary[0]).toContain("Nothing word-like");
    expect(homophonesFor("flibberty")).toEqual([]);
    // Wind is a heteronym with no set: known:false, trap reported.
    const wind = homophoneReading("wind");
    expect(wind.known).toBe(false);
    expect(wind.heteronym?.term).toBe("wind");
    expect(wind.summary.join(" ")).toContain("Heteronym trap");
  });
});

describe("ranked mates", () => {
  it("defaults to pun score; other sorts redirect the ranking", () => {
    expect(homophonesFor("their")[0].term).toBe("they're");
    expect(homophonesFor("right").map((c) => c.term)).toEqual([
      "write",
      "rite",
      "wright",
    ]);
    expect(
      homophonesFor("right", { sortBy: "alpha" }).map((c) => c.term),
    ).toEqual(["rite", "wright", "write"]);
    expect(
      homophonesFor("right", { sortBy: "commonness" })[0].term,
    ).toBe("write");
    const byConfusion = homophonesFor("right", { sortBy: "confusion" });
    const scores = byConfusion.map((c) => c.confusionScore);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    // Query excluded by default, included on request.
    expect(homophonesFor("right").map((c) => c.term)).not.toContain("right");
    expect(
      homophonesFor("right", { includeQuery: true }).map((c) => c.term),
    ).toContain("right");
  });

  it("honours set pinning, kind, pos, commonness, and caps", () => {
    const nonRhotic = homophonesFor("or", { setId: "or-awe" });
    expect(nonRhotic.map((c) => c.term)).toEqual(["awe"]);
    expect(homophonesFor("or", { kinds: ["exact"] }).map((c) => c.term).sort())
      .toEqual(["oar", "ore"]);
    expect(homophonesFor("right", { poses: ["noun"] }).map((c) => c.term).sort())
      .toEqual(["rite", "wright"]);
    expect(
      homophonesFor("right", { minCommonness: 3 }).map((c) => c.term),
    ).toEqual(["write"]);
    expect(homophonesFor("right", { maxResults: 2 })).toHaveLength(2);
    expect(homophonesFor("right", { maxResults: 0 })).toEqual([]);
    expect(homophonesFor("cot", { registers: ["formal"] })).toEqual([]);
  });

  it("dedupes mates across a multi-set query, strongest reading wins", () => {
    const candidates = homophonesFor("pour");
    const terms = candidates.map((c) => c.term);
    expect(new Set(terms).size).toBe(terms.length);
    // Pore sits with pour in both an exact and a dialect set;
    // it appears once, under the exact reading.
    const pore = candidates.filter((c) => c.term === "pore");
    expect(pore).toHaveLength(1);
    expect(pore[0].kind).toBe("exact");
    expect(terms).toContain("poor");
  });

  it("roster orders a set by commonness; search finds sets by keyword", () => {
    const roster = homophoneRoster("right-write-rite-wright");
    expect(roster[0].commonness).toBe(5);
    expect(roster[roster.length - 1].term).toBe("wright");
    // A term resolves to its first set; unknown resolves empty.
    expect(homophoneRoster("furious")).toEqual([]);
    expect(homophoneRoster("write").map((m) => m.term)).toContain("right");
    expect(searchHomophoneSets("cot caught merger").map((s) => s.id))
      .toContain("cot-caught");
    expect(searchHomophoneSets("possessive apostrophe").map((s) => s.id))
      .toContain("its-its-contraction");
    expect(searchHomophoneSets("")).toEqual([]);
    expect(searchHomophoneSets("zzzznotaword")).toEqual([]);
  });
});

describe("comparison", () => {
  it("classifies exact, dialect, and near pairings", () => {
    const exact = compareHomophones("their", "they're");
    expect(exact.relation).toBe("exact-homophones");
    expect(exact.primary?.samePos).toBe(false);
    expect(exact.primary?.punScore).toBe(8.9);

    const dialect = compareHomophones("cot", "caught");
    expect(dialect.relation).toBe("dialect-homophones");
    expect(dialect.summary.join(" ")).toContain("merger");

    const near = compareHomophones("affect", "effect");
    expect(near.relation).toBe("near-homophones");
    expect(near.summary.join(" ")).toContain("Careful speech");

    // Pour/pore share an exact and a dialect set; exact leads.
    const both = compareHomophones("pour", "pore");
    expect(both.relation).toBe("exact-homophones");
    expect(both.sharedSets).toHaveLength(2);
    expect(both.summary.join(" ")).toContain("further set");
  });

  it("separates different sets, same term, unknown, heteronym caution", () => {
    expect(compareHomophones("knight", "sun").relation).toBe("different-sets");
    expect(compareHomophones("right", "RIGHT").relation).toBe("same-term");
    const unknown = compareHomophones("right", "flibberty");
    expect(unknown.relation).toBe("unknown");
    expect(unknown.summary.join(" ")).toContain("flibberty");
    expect(compareHomophones("", "").relation).toBe("unknown");
    const heteronym = compareHomophones("read", "reed");
    expect(heteronym.relation).toBe("exact-homophones");
    expect(heteronym.heteronym?.term).toBe("read");
    expect(heteronym.summary.join(" ")).toContain("Heteronym caution");
  });
});

describe("swap assessment", () => {
  it("reports grammar risk when parts of speech flip", () => {
    const assessment = assessHomophoneSwap("their", "there");
    expect(assessment.fit).toBe("grammar-risk");
    expect(assessment.shifts.join(" ")).toContain("Meaning changes");
    expect(assessment.shifts.join(" ")).toContain("Grammar flips");
    expect(assessment.shifts.join(" ")).toContain("inaudible");
  });

  it("reports meaning change, dialect risk, and near sound", () => {
    expect(assessHomophoneSwap("sun", "son").fit).toBe("meaning-change");
    const dialect = assessHomophoneSwap("cot", "caught");
    // Cot is a noun, caught a verb: grammar risk outranks dialect.
    expect(dialect.fit).toBe("grammar-risk");
    expect(dialect.shifts.join(" ")).toContain("merger");
    expect(assessHomophoneSwap("pin", "pen").fit).toBe("dialect-dependent");
    expect(assessHomophoneSwap("angel", "angle").fit).toBe("near-sound");
    expect(assessHomophoneSwap("right", "right").fit).toBe("same-term");
    expect(assessHomophoneSwap("right", "flibberty").fit).toBe("unknown");
    expect(assessHomophoneSwap("knight", "sun").fit).toBe("unknown");
  });

  it("checks article, capitalization, contraction, and inflection", () => {
    const article = assessHomophoneSwap("heir", "air", "An heir appears.");
    // Heir/air are unlisted here; use a listed pair instead.
    expect(article.fit).toBe("unknown");
    const listed = assessHomophoneSwap("eye", "i", "An eye for detail.");
    expect(listed.formChecks.join(" ")).toContain('Article stays "an"');
    const capital = assessHomophoneSwap(
      "knight",
      "night",
      "Knight after knight.",
    );
    expect(capital.formChecks.join(" ")).toContain("Capitalization");
    const contraction = assessHomophoneSwap(
      "their",
      "they're",
      "Their coats are ready.",
    );
    expect(contraction.formChecks.join(" ")).toContain("contraction spelling");
    const missing = assessHomophoneSwap("knight", "night", "No match here.");
    expect(missing.formChecks.join(" ")).toContain("not found");
    const inflection = assessHomophoneSwap("writes", "right");
    expect(inflection.formChecks.join(" ")).toContain("not lemmatized");
    // Member cautions surface: only the metal lead joins led.
    const caution = assessHomophoneSwap("led", "lead");
    expect(caution.shifts.join(" ")).toContain("Caution");
    expect(caution.shifts.join(" ")).toContain("Heteronym caution");
  });
});

describe("annotating flat candidate lists", () => {
  it("keeps unknown candidates, orders shared sets first", () => {
    const annotated = annotateHomophoneCandidates("their", [
      { word: "there", pos: ["adverb"] },
      { word: "flibberty" },
      { word: "knight" },
      { word: "they're" },
      { word: "they're" },
      { word: "their" },
      { word: "wind" },
    ]);
    expect(annotated.map((a) => a.term)).toEqual([
      "they're",
      "there",
      "knight",
      "wind",
      "flibberty",
    ]);
    expect(annotated[0].status).toBe("shared-set");
    expect(annotated[0].candidate?.punScore).toBe(8.9);
    expect(annotated[2].status).toBe("listed-elsewhere");
    expect(annotated[2].setLabels).toContain("knight / night");
    expect(annotated[3].status).toBe("heteronym-trap");
    expect(annotated[4].status).toBe("unknown-sound");
    expect(annotated[4].note).toContain("candidate kept");
    expect(annotated[1].sourcePos).toEqual(["adverb"]);
  });
});

describe("tokenizing", () => {
  it("keeps contractions whole and offsets exact", () => {
    const text = "They’re over there.\nTheir coats!";
    const tokens = tokenizeHomophoneText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "they're",
      "over",
      "there",
      "their",
      "coats",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    expect(tokens[3].lineIndex).toBe(1);
    expect(tokens[3].sentenceIndex).toBe(1);
    expect(tokenizeHomophoneText("")).toEqual([]);
  });
});

describe("passage profile", () => {
  const PASSAGE =
    "They're over there with their coats. " +
    "The knight rode through the night, and the sun warmed his son.";

  it("counts hits, sets, co-presence, echoes, and function words", () => {
    const profile = analyzeHomophones(PASSAGE);
    expect(profile.wordCount).toBe(18);
    expect(profile.hitCount).toBe(9);
    expect(profile.distinctTerms).toBe(9);
    expect(profile.distinctSets).toBe(5);
    expect(profile.ambiguousHitCount).toBe(0);
    expect(profile.heteronymHitCount).toBe(0);
    // They're (contraction), their (determiner), and through
    // (preposition); there is an adverb and counts as content.
    expect(profile.functionWordHitCount).toBe(3);
    expect(profile.coPresentSetCount).toBe(3);
    expect(profile.singleMateSetCount).toBe(2);
    expect(profile.variedSetShare).toBe(0.6);
    expect(profile.repeatHitShare).toBe(0);
    expect(profile.markedTokenCount).toBe(9);
    expect(profile.markedTokenShare).toBe(0.5);
    expect(profile.meanCommonness).toBe(4.67);
    expect(profile.sentenceEchoes).toHaveLength(3);
    expect(profile.echoSentenceCount).toBe(2);
    const trio = profile.sets.find(
      (s) => s.setId === "there-their-theyre",
    )!;
    expect(trio.count).toBe(3);
    expect(trio.distinctTerms).toBe(3);
    expect(trio.matesPresent).toBe(true);
    expect(
      profile.kinds.reduce((sum, k) => sum + k.count, 0),
    ).toBe(profile.hitCount);
    expect(profile.kinds).toHaveLength(HOMOPHONE_KINDS.length);
    expect(profile.poses).toHaveLength(HOMOPHONE_POSES.length);
    for (const occurrence of profile.occurrences) {
      expect(PASSAGE.slice(occurrence.start, occurrence.end)).toBe(
        occurrence.text,
      );
    }
    expect(profile.summary.join(" ")).toContain("Most-drawn set");
    expect(profile.summary.join(" ")).toContain("grammatical mates");
  });

  it("flags grouping ambiguity and heteronym spellings in counts", () => {
    const ambiguous = analyzeHomophones("This or that, caught or court.");
    expect(ambiguous.hitCount).toBe(4);
    // Or x2 (two sets) and caught (two sets); court sits in one.
    expect(ambiguous.ambiguousHitCount).toBe(3);
    expect(ambiguous.distinctSets).toBe(3);
    const orHit = ambiguous.occurrences.find((o) => o.term === "or")!;
    expect(orHit.ambiguous).toBe(true);
    expect(orHit.setIds).toEqual(["oar-or-ore", "or-awe"]);
    expect(ambiguous.summary.join(" ")).toContain("dialect-dependent");

    const heteronyms = analyzeHomophones("Read the reed, lead the way.");
    expect(heteronyms.hitCount).toBe(4);
    expect(heteronyms.heteronymHitCount).toBe(2);
    expect(heteronyms.summary.join(" ")).toContain("heteronym spellings");
  });

  it("handles empty, no-hit, small-sample, and caps honestly", () => {
    const empty = analyzeHomophones("");
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.hitCount).toBe(0);
    expect(empty.meanCommonness).toBeNull();
    expect(empty.markedTokenShare).toBeNull();

    const noHit = analyzeHomophones("Zqx jkv wobblefratz snizzle.");
    expect(noHit.hitCount).toBe(0);
    expect(noHit.summary.join(" ")).toContain("table boundary");

    expect(analyzeHomophones(PASSAGE).sampleStatus).toBe("small-sample");
    const long = analyzeHomophones(
      Array.from({ length: 60 }, () => "knight").join(" "),
    );
    expect(long.sampleStatus).toBe("sample");
    expect(long.hitCount).toBe(60);
    expect(long.repeatHitShare).toBe(0.983);

    const capped = analyzeHomophones(PASSAGE, { maxOccurrences: 2 });
    expect(capped.occurrences).toHaveLength(2);
    expect(capped.occurrencesTruncated).toBe(true);
    expect(capped.hitCount).toBe(9);

    const wordCapped = analyzeHomophones(PASSAGE, { maxWords: 5 });
    expect(wordCapped.truncatedByWordCap).toBe(true);
    expect(wordCapped.wordCount).toBe(5);
    expect(wordCapped.summary.join(" ")).toContain("word cap");
  });

  it("is deterministic and caller lexicon reaches the profile", () => {
    expect(analyzeHomophones(PASSAGE)).toEqual(analyzeHomophones(PASSAGE));
    const profile = analyzeHomophones("Koda wrote the coda, koda again.", {
      lexicon: [
        {
          setId: "koda-coda",
          label: "koda / coda",
          pronunciation: "K OW1 D AH0",
          term: "koda",
          pos: "noun",
        },
        { setId: "koda-coda", term: "coda", pos: "noun" },
      ],
    });
    const set = profile.sets.find((s) => s.setId === "koda-coda")!;
    expect(set.count).toBe(3);
    expect(set.distinctTerms).toBe(2);
    expect(set.matesPresent).toBe(true);
  });
});

describe("segments", () => {
  it("profiles segments and reports shared sets and dominant shifts", () => {
    const result = analyzeHomophoneSegments([
      { label: "Verse", text: "There, there, their coats by the knight." },
      { label: "Chorus", text: "Their coats, their hats, there at night." },
      { label: "Bridge", text: "A quiet morning, quite calm." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse",
      "Chorus",
      "Bridge",
    ]);
    const shared = result.sharedSets.find(
      (s) => s.setId === "there-their-theyre",
    )!;
    expect(shared.segmentLabels).toEqual(["Verse", "Chorus"]);
    expect(shared.totalCount).toBe(6);
    const shift = result.dominantTermShifts.find(
      (s) => s.setId === "there-their-theyre",
    )!;
    expect(shift.segmentDominants.map((d) => d.term)).toEqual([
      "there",
      "their",
    ]);
    expect(
      result.sharedSets.map((s) => s.setId),
    ).not.toContain("quiet-quite");
  });

  it("sanitizes segment input", () => {
    expect(
      sanitizeHomophoneSegments([
        { label: " Verse ", text: "there" },
        { label: "", text: "x" },
        { label: "No text" },
        "junk",
      ]),
    ).toEqual([{ label: "Verse", text: "there" }]);
    expect(sanitizeHomophoneSegments(null)).toEqual([]);
    expect(analyzeHomophoneSegments([]).segments).toEqual([]);
  });
});
