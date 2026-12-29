// VersoPad wave 19 lane 7 — antonym depth (descriptive).
// src/wordlab/antonymDepth.ts: opposition axes with poles,
// midpoints, and kinds (gradable/complementary/converse/
// directional), strength-matched opposite search, two-word
// comparison, swap assessment with negation checks, opposition
// traps, annotation of flat thesaurus lists, and passage/segment
// profiles with pole balance and sentence contrasts. The stance
// under test throughout: axes, poles, and counts with caveats —
// never a "better pole" verdict, negation never dressed up as
// opposition, absence from the table never a finding.
import { describe, expect, it } from "vitest";
import {
  ANTONYM_AXES,
  ANTONYM_KINDS,
  ANTONYM_POLES,
  ANTONYM_POSES,
  ANTONYM_REGISTERS,
  ANTONYM_TABLES_REVIEW_DUE,
  OPPOSITION_TRAPS,
  analyzeAntonymSegments,
  analyzeAntonyms,
  annotateAntonymCandidates,
  antonymAxesFor,
  antonymReading,
  antonymScale,
  antonymStrengthMatch,
  antonymsFor,
  assessAntonymSwap,
  compareAntonyms,
  normalizeAntonymTerm,
  oppositionTrapsFor,
  sanitizeAntonymLexicon,
  sanitizeAntonymSegments,
  searchAntonymAxes,
  signedAntonymPosition,
  tokenizeAntonymText,
} from "../src/wordlab/antonymDepth";

describe("built-in tables", () => {
  it("are well-formed, normalized, unique, and review-dated", () => {
    expect(ANTONYM_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ANTONYM_AXES.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    let memberCount = 0;
    const kindsSeen = new Set<string>();
    const posesSeen = new Set<string>();
    const registersSeen = new Set<string>();
    for (const axis of ANTONYM_AXES) {
      expect(ids.has(axis.id), axis.id).toBe(false);
      ids.add(axis.id);
      expect(axis.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(axis.label.length).toBeGreaterThan(3);
      expect(axis.dimension.length).toBeGreaterThan(15);
      expect(axis.scaleNote.length).toBeGreaterThan(30);
      expect(axis.poleALabel.length).toBeGreaterThan(1);
      expect(axis.poleBLabel.length).toBeGreaterThan(1);
      expect(ANTONYM_POSES).toContain(axis.pos);
      expect(axis.source).toBe("built-in");
      expect(axis.members.length).toBeGreaterThanOrEqual(5);
      kindsSeen.add(axis.kind);
      posesSeen.add(axis.pos);
      const terms = new Set<string>();
      const poleCounts = { a: 0, b: 0, midpoint: 0 };
      for (const member of axis.members) {
        memberCount += 1;
        expect(member.term, axis.id).toBe(normalizeAntonymTerm(member.term));
        expect(terms.has(member.term), `${axis.id}:${member.term}`).toBe(false);
        terms.add(member.term);
        expect(ANTONYM_POLES).toContain(member.pole);
        poleCounts[member.pole] += 1;
        // Midpoint members sit at strength 0; pole members at 1..5.
        if (member.pole === "midpoint") {
          expect(member.strength, member.term).toBe(0);
        } else {
          expect(member.strength).toBeGreaterThanOrEqual(1);
          expect(member.strength).toBeLessThanOrEqual(5);
        }
        expect(member.formality).toBeGreaterThanOrEqual(-2);
        expect(member.formality).toBeLessThanOrEqual(2);
        expect(member.valence).toBeGreaterThanOrEqual(-2);
        expect(member.valence).toBeLessThanOrEqual(2);
        expect(ANTONYM_REGISTERS).toContain(member.register);
        expect(member.note.length, member.term).toBeGreaterThan(20);
        expect(member.source).toBe("built-in");
        registersSeen.add(member.register);
      }
      // Every axis opposes something: both poles are populated.
      expect(poleCounts.a, axis.id).toBeGreaterThanOrEqual(2);
      expect(poleCounts.b, axis.id).toBeGreaterThanOrEqual(2);
    }
    expect(memberCount).toBeGreaterThanOrEqual(380);
    for (const kind of ANTONYM_KINDS) {
      expect(kindsSeen.has(kind.kind), kind.kind).toBe(true);
    }
    for (const pos of ["adjective", "verb", "noun", "adverb"]) {
      expect(posesSeen.has(pos), pos).toBe(true);
    }
    for (const register of ANTONYM_REGISTERS) {
      expect(registersSeen.has(register), register).toBe(true);
    }
    // Polysemy is represented, not flattened: light opposes dark
    // and heavy, right opposes wrong and left, old opposes young
    // and new.
    expect(antonymAxesFor("light").map((a) => a.id)).toEqual([
      "brightness",
      "weight",
    ]);
    expect(antonymAxesFor("right").map((a) => a.id)).toEqual([
      "correctness",
      "left-right",
    ]);
    expect(antonymAxesFor("old").map((a) => a.id)).toEqual([
      "age-person",
      "age-thing",
    ]);
  });

  it("kinds describe what negation and middles do", () => {
    expect(ANTONYM_KINDS.map((k) => k.kind)).toEqual([
      "gradable",
      "complementary",
      "converse",
      "directional",
    ]);
    const byKind = new Map(ANTONYM_KINDS.map((k) => [k.kind, k]));
    expect(byKind.get("gradable")!.hasMidpoint).toBe(true);
    expect(byKind.get("gradable")!.negationImpliesOpposite).toBe(false);
    expect(byKind.get("gradable")!.comparatives).toBe(true);
    expect(byKind.get("complementary")!.hasMidpoint).toBe(false);
    expect(byKind.get("complementary")!.negationImpliesOpposite).toBe(true);
    expect(byKind.get("converse")!.negationImpliesOpposite).toBe(false);
    for (const info of ANTONYM_KINDS) {
      expect(info.description.length).toBeGreaterThan(50);
      expect(info.example).toContain("/");
    }
    // Gradable axes in the table mostly name their middle;
    // complementary axes list exceptions only where named
    // (married/single, day/night) and never on alive/dead.
    const temperature = ANTONYM_AXES.find((a) => a.id === "temperature")!;
    expect(
      temperature.members.filter((m) => m.pole === "midpoint").map((m) => m.term),
    ).toContain("lukewarm");
    const aliveDead = ANTONYM_AXES.find((a) => a.id === "alive-dead")!;
    expect(aliveDead.members.some((m) => m.pole === "midpoint")).toBe(false);
    const married = ANTONYM_AXES.find((a) => a.id === "married-single")!;
    expect(
      married.members.filter((m) => m.pole === "midpoint").map((m) => m.term),
    ).toEqual(["divorced", "widowed", "separated"]);
  });

  it("opposition traps are unique and explained", () => {
    expect(OPPOSITION_TRAPS.length).toBeGreaterThanOrEqual(20);
    const seen = new Set<string>();
    for (const trap of OPPOSITION_TRAPS) {
      const key = [trap.a, trap.b].sort().join("|");
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(trap.a).not.toBe(trap.b);
      expect(trap.trap.length).toBeGreaterThan(40);
    }
    expect(oppositionTrapsFor("hate")[0].a).toBe("love");
    expect(oppositionTrapsFor("light").map((t) => t.b)).toContain("dark");
    expect(oppositionTrapsFor("angry")).toEqual([]);
  });
});

describe("normalizing + sanitizing", () => {
  it("folds case, hyphens, curly apostrophes, and punctuation", () => {
    expect(normalizeAntonymTerm("  Middle-Aged! ")).toBe("middle aged");
    expect(normalizeAntonymTerm("Don’t Care")).toBe("don't care");
    expect(normalizeAntonymTerm("HALF   FULL")).toBe("half full");
    expect(normalizeAntonymTerm("...")).toBe("");
  });

  it("sanitizes caller lexicon: clamps, drops junk, last wins", () => {
    const clean = sanitizeAntonymLexicon([
      { axisId: "Temperature!", term: " Hot ", pole: "a", strength: 99, valence: -9 },
      { axisId: "temperature", term: "hot", pole: "a", strength: 1, note: "  mine  " },
      { axisId: "temperature", term: "tepid", pole: "midpoint", strength: 4 },
      { axisId: "temperature", term: "warmish", pole: "sideways" },
      { axisId: "", term: "x", pole: "a" },
      { term: "no axis", pole: "a" },
      "junk",
      { axisId: "volume", term: "loud", pole: "a", register: "bogus", kind: "gradable", pos: "adjective" },
    ]);
    expect(clean).toHaveLength(3);
    const hot = clean.find((e) => e.term === "hot")!;
    expect(hot.axisId).toBe("temperature");
    expect(hot.strength).toBe(1);
    expect(hot.note).toBe("mine");
    // Midpoint strength is forced to 0; an invalid pole drops the entry.
    expect(clean.find((e) => e.term === "tepid")!.strength).toBe(0);
    expect(clean.some((e) => e.term === "warmish")).toBe(false);
    const loud = clean.find((e) => e.term === "loud")!;
    expect(loud.register).toBeUndefined();
    expect(loud.kind).toBe("gradable");
    expect(loud.strength).toBe(3);
    expect(sanitizeAntonymLexicon("nope")).toEqual([]);
    expect(sanitizeAntonymLexicon(null)).toEqual([]);
  });

  it("caller members replace built-ins and can add axes", () => {
    const options = {
      lexicon: [
        {
          axisId: "temperature",
          term: "hot",
          pole: "a" as const,
          strength: 2,
          note: "In my narrator's mouth, hot is barely warm.",
        },
        {
          axisId: "volume",
          label: "Loud / quiet",
          pos: "adjective" as const,
          kind: "gradable" as const,
          dimension: "Volume: how loud a sound is.",
          poleALabel: "Loud",
          poleBLabel: "Quiet",
          term: "loud",
          pole: "a" as const,
          strength: 3,
        },
        { axisId: "volume", term: "quiet", pole: "b" as const, strength: 3 },
      ],
    };
    const reading = antonymReading("hot", options);
    expect(reading.memberships[0].member.strength).toBe(2);
    expect(reading.memberships[0].member.source).toBe("caller");
    // Built-in table itself is untouched.
    expect(antonymReading("hot").memberships[0].member.strength).toBe(4);
    expect(antonymsFor("loud", options).map((c) => c.term)).toEqual(["quiet"]);
    expect(antonymAxesFor("loud", options)[0].source).toBe("caller");
  });
});

describe("signed position + strength match", () => {
  it("signs poles and zeroes the midpoint", () => {
    expect(signedAntonymPosition({ pole: "a", strength: 4 })).toBe(4);
    expect(signedAntonymPosition({ pole: "b", strength: 4 })).toBe(-4);
    expect(signedAntonymPosition({ pole: "midpoint", strength: 0 })).toBe(0);
    expect(antonymStrengthMatch({ strength: 4 }, { strength: 4 })).toBe(0);
    expect(antonymStrengthMatch({ strength: 5 }, { strength: 3 })).toBe(2);
    expect(antonymStrengthMatch({ strength: 3 }, { strength: 0 })).toBe(3);
  });
});

describe("single-term reading", () => {
  it("ranks opposites by strength match with reasons", () => {
    const reading = antonymReading("hot");
    expect(reading.known).toBe(true);
    expect(reading.ambiguous).toBe(false);
    const membership = reading.memberships[0];
    expect(membership.axisId).toBe("temperature");
    expect(membership.kind).toBe("gradable");
    expect(membership.member.pole).toBe("a");
    expect(membership.opposites[0].term).toBe("cold");
    expect(membership.opposites[0].strengthMatch).toBe(0);
    expect(membership.opposites[0].reasons).toContain("matched strength");
    expect(membership.samePole.map((m) => m.term)).toContain("warm");
    expect(membership.midpoints.map((m) => m.term)).toContain("lukewarm");
    expect(reading.summary.join(" ")).toContain("Matched flip");
    expect(reading.summary.join(" ")).toContain("Opposition trap hot / cold");
    expect(reading.caveats.join(" ")).toContain("Negation is not opposition");
  });

  it("keeps polysemous senses on separate axes", () => {
    const reading = antonymReading("Light");
    expect(reading.ambiguous).toBe(true);
    expect(reading.memberships.map((m) => m.axisId)).toEqual([
      "brightness",
      "weight",
    ]);
    expect(reading.memberships[0].opposites[0].term).toBe("dim");
    expect(reading.memberships[1].opposites[0].term).toBe("heavy");
    expect(reading.summary.join(" ")).toContain("different senses");
  });

  it("midpoint terms flip toward both poles", () => {
    const reading = antonymReading("lukewarm");
    expect(reading.memberships[0].member.pole).toBe("midpoint");
    const poles = new Set(reading.memberships[0].opposites.map((c) => c.pole));
    expect(poles).toEqual(new Set(["a", "b"]));
    expect(antonymsFor("lukewarm")[0].term).toBe("hot");
  });

  it("unknown terms stay unknown, traps still surface", () => {
    const reading = antonymReading("win");
    expect(reading.known).toBe(false);
    expect(reading.memberships).toEqual([]);
    expect(reading.traps).toHaveLength(1);
    expect(reading.summary.join(" ")).toContain("not in the antonym tables");
    expect(antonymReading("").summary[0]).toContain("Nothing word-like");
    expect(antonymsFor("win")).toEqual([]);
  });
});

describe("ranked opposites", () => {
  it("defaults to a matched flip; targets redirect the ranking", () => {
    expect(antonymsFor("hot")[0].term).toBe("cold");
    expect(antonymsFor("warm")[0].term).toBe("cool");
    expect(antonymsFor("happy")[0].term).toBe("sad");
    expect(antonymsFor("alive")[0].term).toBe("dead");
    expect(antonymsFor("buy")[0].term).toBe("sell");
    expect(antonymsFor("teach")[0].term).toBe("learn");
    expect(antonymsFor("arrive")[0].term).toBe("depart");
    // A gentler flip: angry toward the mild end of the calm pole.
    expect(antonymsFor("angry", { targetStrength: 2 })[0].term).toBe("calm");
    // Furious has no matched flip; the strongest calm words lead.
    const furious = antonymsFor("furious");
    expect(furious[0].term).toBe("serene");
    expect(furious[0].strengthMatch).toBe(1);
    expect(furious[0].reasons).toContain("weaker pole word");
  });

  it("honours axis pinning, delta cap, kind/register/pos filters", () => {
    const brightness = antonymsFor("light", { axisId: "brightness" });
    expect(brightness.every((c) => c.axisId === "brightness")).toBe(true);
    expect(brightness.map((c) => c.term)).toContain("dark");
    expect(brightness.map((c) => c.term)).not.toContain("heavy");
    expect(
      antonymsFor("hot", { maxStrengthDelta: 0 }).map((c) => c.term),
    ).toEqual(["cold"]);
    expect(antonymsFor("hot", { kinds: ["converse"] })).toEqual([]);
    const formal = antonymsFor("alive", { registers: ["formal"] });
    expect(formal.map((c) => c.term)).toEqual(["deceased"]);
    expect(antonymsFor("hot", { poses: ["noun"] })).toEqual([]);
    expect(antonymsFor("hot", { maxResults: 2 })).toHaveLength(2);
    expect(antonymsFor("hot", { maxResults: 0 })).toEqual([]);
    // Midpoints join the landings only on request.
    expect(antonymsFor("hot").map((c) => c.term)).not.toContain("lukewarm");
    expect(
      antonymsFor("hot", { includeMidpoints: true }).map((c) => c.term),
    ).toContain("lukewarm");
  });

  it("dedupes candidates across a polysemous query's axes", () => {
    const candidates = antonymsFor("old");
    const terms = candidates.map((c) => c.term);
    expect(new Set(terms).size).toBe(terms.length);
    expect(terms).toContain("young");
    expect(terms).toContain("new");
    expect(candidates[0].term).toBe("new");
  });

  it("scale orders an axis from B extreme to A extreme", () => {
    const scale = antonymScale("temperature");
    const positions = scale.map((m) => signedAntonymPosition(m));
    expect(positions).toEqual([...positions].sort((x, y) => x - y));
    expect(scale[0].strength).toBe(5);
    expect(scale[0].pole).toBe("b");
    expect(scale[scale.length - 1].pole).toBe("a");
    const terms = scale.map((m) => m.term);
    expect(terms.indexOf("cool")).toBeLessThan(terms.indexOf("lukewarm"));
    expect(terms.indexOf("lukewarm")).toBeLessThan(terms.indexOf("warm"));
    // A term resolves to its first axis; unknown resolves empty.
    expect(antonymScale("furious").map((m) => m.term)).toContain("calm");
    expect(antonymScale("flibberty")).toEqual([]);
    // Frequency scale: never ... sometimes ... always.
    const frequency = antonymScale("always-never").map((m) => m.term);
    expect(frequency[0]).toBe("never");
    expect(frequency[frequency.length - 1]).toBe("always");
    expect(frequency).toContain("sometimes");
  });

  it("searches axes by member, label, kind, and note keywords", () => {
    expect(searchAntonymAxes("freezing").map((a) => a.id)).toContain(
      "temperature",
    );
    expect(searchAntonymAxes("converse").map((a) => a.id)).toContain("buy-sell");
    expect(searchAntonymAxes("lukewarm middle").map((a) => a.id)).toContain(
      "temperature",
    );
    expect(searchAntonymAxes("")).toEqual([]);
    expect(searchAntonymAxes("zzzznotaword")).toEqual([]);
  });
});

describe("comparison", () => {
  it("classifies direct, midpoint, and same-pole pairings", () => {
    const direct = compareAntonyms("hot", "cold");
    expect(direct.relation).toBe("direct-opposites");
    expect(direct.primary?.axisId).toBe("temperature");
    expect(direct.primary?.balance).toBe("matched");
    expect(direct.primary?.positionDelta).toBe(-8);
    expect(direct.trap?.a).toBe("hot");

    const unbalanced = compareAntonyms("furious", "calm");
    expect(unbalanced.relation).toBe("direct-opposites");
    expect(unbalanced.primary?.balance).toBe("a-stronger");

    expect(compareAntonyms("hot", "lukewarm").relation).toBe(
      "midpoint-relation",
    );
    const samePole = compareAntonyms("hot", "warm");
    expect(samePole.relation).toBe("same-pole");
    expect(samePole.summary.join(" ")).toContain("near-synonyms");
  });

  it("separates traps, different axes, same, and unknown", () => {
    const trap = compareAntonyms("win", "lose");
    expect(trap.relation).toBe("opposition-trap");
    expect(trap.primary).toBeNull();
    expect(trap.summary.join(" ")).toContain("draw");
    expect(compareAntonyms("good", "evil").relation).toBe("opposition-trap");
    expect(compareAntonyms("hot", "happy").relation).toBe("different-axes");
    expect(compareAntonyms("hot", "HOT").relation).toBe("same-term");
    const unknown = compareAntonyms("hot", "flibberty");
    expect(unknown.relation).toBe("unknown");
    expect(unknown.summary.join(" ")).toContain("flibberty");
    expect(compareAntonyms("", "").relation).toBe("unknown");
    // Converse pairings carry their kind through.
    const converse = compareAntonyms("buy", "sell");
    expect(converse.relation).toBe("direct-opposites");
    expect(converse.primary?.kind).toBe("converse");
  });
});

describe("swap assessment", () => {
  it("reports balance, kind notes, and register moves", () => {
    const balanced = assessAntonymSwap("hot", "cold");
    expect(balanced.fit).toBe("direct-opposite");
    expect(balanced.shifts.join(" ")).toContain("Matched strength");
    expect(balanced.shifts.join(" ")).toContain("Gradable axis");

    const over = assessAntonymSwap("angry", "serene");
    expect(over.fit).toBe("direct-opposite");
    expect(over.shifts.join(" ")).toContain("stronger pole word");

    const converse = assessAntonymSwap("lend", "borrow");
    expect(converse.shifts.join(" ")).toContain("Converse axis");
    expect(converse.shifts.join(" ")).toContain("Caution: Borrow takes from");

    const complementary = assessAntonymSwap("alive", "deceased");
    expect(complementary.shifts.join(" ")).toContain("Complementary frame");
    expect(complementary.shifts.join(" ")).toContain(
      "Register moves from neutral to formal",
    );
  });

  it("flags midpoint, same-pole, trap, and unknown swaps", () => {
    expect(assessAntonymSwap("hot", "lukewarm").fit).toBe("midpoint-shift");
    expect(assessAntonymSwap("hot", "warm").fit).toBe("same-pole");
    expect(assessAntonymSwap("hot", "happy").fit).toBe("different-axes");
    expect(assessAntonymSwap("hot", "hot").fit).toBe("same-term");
    expect(assessAntonymSwap("hot", "flibberty").fit).toBe("unknown");
    const trap = assessAntonymSwap("married", "single");
    expect(trap.fit).toBe("direct-opposite");
    expect(trap.shifts.join(" ")).toContain("Opposition trap");
    expect(trap.shifts.join(" ")).toContain("Divorced, widowed");
  });

  it("checks negation, comparative, article, and inflection in context", () => {
    const negated = assessAntonymSwap("hot", "cold", "It is not hot today.");
    expect(negated.formChecks.join(" ")).toContain("Negation already");
    expect(negated.formChecks.join(" ")).toContain("double-flips");

    const comparative = assessAntonymSwap(
      "hot",
      "cold",
      "Hotter days are coming.",
    );
    expect(comparative.formChecks.join(" ")).toContain("Comparative form");
    const happier = assessAntonymSwap("happy", "sad", "Happier days ahead.");
    expect(happier.formChecks.join(" ")).toContain("Comparative form");

    const article = assessAntonymSwap("hot", "icy", "A hot wind rose.");
    // icy is unlisted here; the article check still runs on form.
    expect(article.formChecks.join(" ")).toContain(
      'Article changes: "a hot" becomes "an icy"',
    );
    const capital = assessAntonymSwap("hot", "cold", "Hot winds rose.");
    expect(capital.formChecks.join(" ")).toContain("Capitalization");
    const missing = assessAntonymSwap("hot", "cold", "No match here.");
    expect(missing.formChecks.join(" ")).toContain("not found");
    const inflection = assessAntonymSwap("arrived", "depart");
    expect(inflection.formChecks.join(" ")).toContain("Inflection differs");
    const phrase = assessAntonymSwap("happy", "don't care");
    expect(phrase.formChecks.join(" ")).toContain("is a phrase");
  });
});

describe("annotating flat candidate lists", () => {
  it("labels direct, midpoint, same-pole, elsewhere, unknown", () => {
    const annotated = annotateAntonymCandidates("hot", [
      { word: "warm" },
      { word: "flibberty" },
      { word: "happy" },
      { word: "lukewarm" },
      { word: "cold", pos: ["adjective"] },
      { word: "cold" },
      { word: "hot" },
      { word: "freezing" },
    ]);
    expect(annotated.map((a) => a.term)).toEqual([
      "cold",
      "freezing",
      "lukewarm",
      "warm",
      "happy",
      "flibberty",
    ]);
    expect(annotated.map((a) => a.status)).toEqual([
      "direct-opposite",
      "direct-opposite",
      "midpoint",
      "same-pole",
      "listed-elsewhere",
      "unknown-opposition",
    ]);
    expect(annotated[0].candidate?.strengthMatch).toBe(0);
    expect(annotated[0].sourcePos).toEqual(["adjective"]);
    expect(annotated[4].axisLabels).toContain("Happy / sad");
    expect(annotated[5].note).toContain("candidate kept");
  });
});

describe("tokenizing", () => {
  it("keeps offsets exact and tracks lines and sentences", () => {
    const text = "Middle-aged, don't wait.\nCold hands!";
    const tokens = tokenizeAntonymText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "middle",
      "aged",
      "don't",
      "wait",
      "cold",
      "hands",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    expect(tokens[4].lineIndex).toBe(1);
    expect(tokens[4].sentenceIndex).toBe(1);
    expect(tokenizeAntonymText("")).toEqual([]);
  });
});

describe("passage profile", () => {
  const PASSAGE =
    "The hot sun turned cold, then hot again. " +
    "She was happy but the room stayed lukewarm and the light was dim.";

  it("counts hits, axes, pole balance, and sentence contrasts", () => {
    const profile = analyzeAntonyms(PASSAGE);
    expect(profile.hitCount).toBe(7);
    expect(profile.distinctTerms).toBe(6);
    expect(profile.distinctAxes).toBe(3);
    // light sits on brightness and weight; counted under brightness.
    expect(profile.ambiguousHitCount).toBe(1);
    const temperature = profile.axes.find((a) => a.axisId === "temperature")!;
    expect(temperature.count).toBe(4);
    expect(temperature.aCount).toBe(2);
    expect(temperature.bCount).toBe(1);
    expect(temperature.midpointCount).toBe(1);
    expect(temperature.poleBalance).toBe(0.333);
    expect(temperature.bothPoles).toBe(true);
    expect(temperature.forms[0]).toEqual({
      term: "hot",
      axisId: "temperature",
      pole: "a",
      count: 2,
    });
    expect(profile.bothPoleAxisCount).toBe(2);
    expect(profile.oneSidedAxisCount).toBe(1);
    expect(profile.midpointShare).toBe(0.143);
    expect(profile.meanPoleStrength).toBe(3.5);
    expect(profile.markedTokenCount).toBe(7);
    expect(profile.markedTokenShare).toBe(
      Math.round((7 / profile.wordCount) * 1000) / 1000,
    );
    expect(profile.kinds.reduce((sum, k) => sum + k.count, 0)).toBe(
      profile.hitCount,
    );
    expect(profile.kinds).toHaveLength(ANTONYM_KINDS.length);
    expect(profile.registers).toHaveLength(ANTONYM_REGISTERS.length);
    // Both poles meet inside sentence 1 (temperature) and
    // sentence 2 (brightness): antithesis material.
    expect(profile.contrastSentenceCount).toBe(2);
    expect(profile.sentenceContrasts[0]).toEqual({
      sentenceIndex: 0,
      axisId: "temperature",
      axisLabel: "Hot / cold",
      aTerms: ["hot"],
      bTerms: ["cold"],
    });
    for (const occurrence of profile.occurrences) {
      expect(PASSAGE.slice(occurrence.start, occurrence.end)).toBe(
        occurrence.text,
      );
    }
    const lightHit = profile.occurrences.find((o) => o.term === "light")!;
    expect(lightHit.ambiguous).toBe(true);
    expect(lightHit.axisIds).toEqual(["brightness", "weight"]);
    expect(profile.summary.join(" ")).toContain("Most-drawn axis: Hot / cold");
    expect(profile.summary.join(" ")).toContain("antithesis material");
  });

  it("matches phrase members across hyphen and space spellings", () => {
    const text =
      "The middle-aged singer was getting by, half-full glass in hand. " +
      "Actually the glass was half empty by the last verse.";
    const profile = analyzeAntonyms(text);
    const terms = profile.occurrences.map((o) => o.term);
    expect(terms).toContain("middle aged");
    expect(terms).toContain("getting by");
    expect(terms).toContain("half full");
    expect(terms).toContain("half empty");
    const middleAged = profile.occurrences.find(
      (o) => o.term === "middle aged",
    )!;
    expect(middleAged.text).toBe("middle-aged");
    expect(middleAged.pole).toBe("midpoint");
    // No lemmatization: "singer" and "glass" are not members, and
    // the two half-glass framings count as midpoint hits.
    const fullness = profile.axes.find((a) => a.axisId === "fullness")!;
    expect(fullness.midpointCount).toBe(2);
    expect(fullness.poleBalance).toBeNull();
  });

  it("handles empty, no-hit, small-sample, and caps honestly", () => {
    const empty = analyzeAntonyms("");
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.hitCount).toBe(0);
    expect(empty.meanPoleStrength).toBeNull();
    expect(empty.midpointShare).toBeNull();
    expect(empty.markedTokenShare).toBeNull();

    const noHit = analyzeAntonyms("Zqx jkv wobblefratz snizzle.");
    expect(noHit.hitCount).toBe(0);
    expect(noHit.summary.join(" ")).toContain("table boundary");

    expect(analyzeAntonyms(PASSAGE).sampleStatus).toBe("small-sample");
    const long = analyzeAntonyms(
      Array.from({ length: 60 }, () => "hot").join(" "),
    );
    expect(long.sampleStatus).toBe("sample");
    expect(long.hitCount).toBe(60);
    expect(long.axes[0].poleBalance).toBe(1);

    const capped = analyzeAntonyms(PASSAGE, { maxOccurrences: 2 });
    expect(capped.occurrences).toHaveLength(2);
    expect(capped.occurrencesTruncated).toBe(true);
    expect(capped.hitCount).toBe(7);

    const wordCapped = analyzeAntonyms(PASSAGE, { maxWords: 5 });
    expect(wordCapped.truncatedByWordCap).toBe(true);
    expect(wordCapped.wordCount).toBe(5);
    expect(wordCapped.summary.join(" ")).toContain("word cap");
  });

  it("is deterministic and caller lexicon reaches the profile", () => {
    expect(analyzeAntonyms(PASSAGE)).toEqual(analyzeAntonyms(PASSAGE));
    const profile = analyzeAntonyms("Loud drums, quiet strings, loud again.", {
      lexicon: [
        {
          axisId: "volume",
          label: "Loud / quiet",
          pos: "adjective",
          kind: "gradable",
          term: "loud",
          pole: "a",
        },
        { axisId: "volume", term: "quiet", pole: "b" },
      ],
    });
    const volume = profile.axes.find((a) => a.axisId === "volume")!;
    expect(volume.count).toBe(3);
    expect(volume.aCount).toBe(2);
    expect(volume.bCount).toBe(1);
    expect(volume.bothPoles).toBe(true);
  });
});

describe("segments", () => {
  it("profiles segments, shared axes, and pole flips", () => {
    const result = analyzeAntonymSegments([
      { label: "Verse", text: "Hot days, hot nights, warm hearts." },
      { label: "Chorus", text: "Cold days, cold nights, cool hearts." },
      { label: "Bridge", text: "A happy morning." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse",
      "Chorus",
      "Bridge",
    ]);
    const shared = result.sharedAxes.find((a) => a.axisId === "temperature")!;
    expect(shared.segmentLabels).toEqual(["Verse", "Chorus"]);
    expect(shared.totalCount).toBe(6);
    expect(result.sharedAxes.map((a) => a.axisId)).not.toContain("happiness");
    const flip = result.poleFlips.find((f) => f.axisId === "temperature")!;
    expect(flip.segmentPoles).toEqual([
      { label: "Verse", dominantPole: "a", aCount: 3, bCount: 0 },
      { label: "Chorus", dominantPole: "b", aCount: 0, bCount: 3 },
    ]);
  });

  it("sanitizes segment input", () => {
    expect(
      sanitizeAntonymSegments([
        { label: " Verse ", text: "hot" },
        { label: "", text: "x" },
        { label: "No text" },
        "junk",
      ]),
    ).toEqual([{ label: "Verse", text: "hot" }]);
    expect(sanitizeAntonymSegments(null)).toEqual([]);
    expect(analyzeAntonymSegments([]).segments).toEqual([]);
    expect(analyzeAntonymSegments([]).poleFlips).toEqual([]);
  });
});
