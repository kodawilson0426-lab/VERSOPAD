// VersoPad wave 13 lane 8 — register depth (descriptive).
// src/wordlab/registerDepth.ts: register/formality signal families
// with evidence spans, leaning distribution, segment shifts, and
// single-term readings. The stance under test throughout: counted
// surface texture with caveats — never a formality verdict, never
// a correctness judgment, dialect and slang described as systems
// and community forms, ambiguous forms excluded rather than guessed.
import { describe, expect, it } from "vitest";
import {
  MIN_SIGNALS_FOR_LEANING,
  REGISTER_CONTEXT_NOTES,
  REGISTER_FAMILIES,
  REGISTER_LEANINGS,
  REGISTER_LEXICON,
  REGISTER_TABLES_REVIEW_DUE,
  analyzeRegister,
  analyzeRegisterSegments,
  classifyRegisterTerm,
  compareRegister,
  contractionForm,
  nominalizationSuffix,
  normalizeRegisterTerm,
  registerLexiconFromTagged,
  sanitizeRegisterLexicon,
  sanitizeRegisterSegments,
  splitRegisterSentences,
  tokenizeRegisterText,
  type RegisterFamily,
  type RegisterProfile,
} from "../src/wordlab/registerDepth";
import { STARTER_LEXICON } from "../src/wordlab/starterLexicon";

const familyCount = (profile: RegisterProfile, family: RegisterFamily) =>
  profile.families.find((f) => f.family === family)?.count ?? -1;
const leaningCount = (profile: RegisterProfile, leaning: string) =>
  profile.leanings.find((l) => l.leaning === leaning)?.count ?? -1;

const FORMAL =
  "Dear Sir or Madam, furthermore, the development of the proposal " +
  "was established in accordance with the stated requirements. " +
  "It should be noted that the committee will utilize approximately " +
  "twelve additional resources, whereas the previous arrangement " +
  "was terminated. Consequently, assistance is available prior to " +
  "the subsequent review, and the determination of eligibility " +
  "will be demonstrated in the following section. Respectfully yours, " +
  "the registrar.";

const CASUAL =
  "Hey, you know what? I'm gonna hang out with my buddy tonight, lol. " +
  "Don't worry, we'll figure it out — it's gonna be awesome!!";

describe("built-in tables", () => {
  it("are well-formed, normalized, and review-dated", () => {
    expect(REGISTER_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(REGISTER_LEXICON.length).toBeGreaterThan(400);
    const families = new Set(REGISTER_FAMILIES.map((f) => f.family));
    const seen = new Set<string>();
    for (const entry of REGISTER_LEXICON) {
      expect(families.has(entry.family!)).toBe(true);
      expect(REGISTER_LEANINGS).toContain(entry.leaning);
      expect(entry.term).toBe(normalizeRegisterTerm(entry.term));
      expect(entry.note!.length).toBeGreaterThan(10);
      const key = `${entry.family}|${entry.leaning}|${entry.term}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
    // No term lives in two families, except "hey" (sentence-opening
    // discourse marker vs standalone interjection, by position).
    const byTerm = new Map<string, number>();
    for (const entry of REGISTER_LEXICON) {
      byTerm.set(entry.term, (byTerm.get(entry.term) ?? 0) + 1);
    }
    const duplicated = [...byTerm.entries()]
      .filter(([, count]) => count > 1).map(([term]) => term);
    expect(duplicated).toEqual(["hey"]);
    // Ambiguous sense-dependent forms exist and are flagged as such.
    const ambiguous = REGISTER_LEXICON.filter((e) => e.ambiguous);
    expect(ambiguous.map((e) => e.term)).toContain("cool");
    expect(ambiguous.map((e) => e.term)).toContain("fire");
    expect(REGISTER_CONTEXT_NOTES.cool).toContain("sense decides");
  });
});

describe("tokenizing + sentence splitting", () => {
  it("keeps contractions whole, folds curly apostrophes, tracks offsets", () => {
    const text = "Don’t STOP, Mara.\nIt’s 3.5 miles, y'all.";
    const tokens = tokenizeRegisterText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "don't", "stop", "mara", "it's", "3.5", "miles", "y'all",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    expect(tokens[1].isCaps).toBe(true);
    expect(tokens[4].kind).toBe("number");
    expect(tokens[3].lineIndex).toBe(1);
    expect(tokens[0].sentenceIndex).toBe(0);
    expect(tokens[3].sentenceIndex).toBe(1);
  });

  it("protects titles, initials, decimals, and e.g. from splitting", () => {
    const sentences = splitRegisterSentences(
      "Dr. Mara J. Ellis paid 3.5 coins, e.g. in silver... Wait?! Really",
    );
    expect(sentences).toHaveLength(3);
    expect(sentences[0].terminal).toBe("...");
    expect(sentences[1].terminal).toBe("?!");
    expect(sentences[2].text).toBe("Really");
    expect(sentences[2].terminal).toBe("");
    expect(splitRegisterSentences("...")).toEqual([]);
    expect(splitRegisterSentences("")).toEqual([]);
  });
});

describe("structural readings", () => {
  it("counts auxiliary contractions, excludes possessives", () => {
    expect(contractionForm("don't")).toBe("don't");
    expect(contractionForm("we're")).toBe("we're");
    expect(contractionForm("it'll")).toBe("it'll");
    expect(contractionForm("it's")).toBe("it's");
    expect(contractionForm("let's")).toBe("let's");
    expect(contractionForm("mara's")).toBeNull();
    expect(contractionForm("o'clock")).toBeNull();
    expect(contractionForm("y'all")).toBeNull();
  });

  it("reads nominalization suffixes, excepts opaque words", () => {
    expect(nominalizationSuffix("development")).toBe("-ment");
    expect(nominalizationSuffix("awareness")).toBe("-ness");
    expect(nominalizationSuffix("education")).toBe("-tion");
    expect(nominalizationSuffix("conclusion")).toBe("-sion");
    expect(nominalizationSuffix("formality")).toBe("-ity");
    expect(nominalizationSuffix("importance")).toBe("-ance");
    expect(nominalizationSuffix("existence")).toBe("-ence");
    expect(nominalizationSuffix("refusal")).toBe("-al");
    for (const opaque of [
      "station", "business", "moment", "city", "sentence", "dance",
      "nation", "question", "witness", "university",
    ]) {
      expect(nominalizationSuffix(opaque), opaque).toBeNull();
    }
  });
});

describe("formal-leaning profile", () => {
  it("describes the letter's texture with evidence, no verdict", () => {
    const profile = analyzeRegister(FORMAL);
    expect(profile.sampleStatus).toBe("sample");
    expect(profile.mostFrequentLeaning).toBe("formal");
    expect(profile.mix).toBe("mostly-one-leaning");
    expect(familyCount(profile, "formal-connectors")).toBeGreaterThanOrEqual(4);
    expect(familyCount(profile, "formal-vocabulary")).toBeGreaterThanOrEqual(5);
    expect(familyCount(profile, "nominalization")).toBeGreaterThanOrEqual(3);
    expect(familyCount(profile, "passive-candidate")).toBeGreaterThanOrEqual(2);
    expect(familyCount(profile, "politeness")).toBeGreaterThanOrEqual(1);
    expect(familyCount(profile, "contraction")).toBe(0);
    expect(profile.summary.join(" ")).toContain("formal-leaning");
    expect(profile.caveats.join(" ")).toContain("No register is better");
    // Descriptive by construction: no grading fields exist.
    for (const key of ["score", "grade", "rank", "rating", "verdict"]) {
      expect(Object.keys(profile)).not.toContain(key);
    }
  });

  it("evidence spans slice back to the source, in text order", () => {
    const profile = analyzeRegister(FORMAL + " " + CASUAL);
    let previousStart = -1;
    for (const signal of profile.signals) {
      expect((FORMAL + " " + CASUAL).slice(signal.start, signal.end))
        .toBe(signal.text);
      expect(signal.start).toBeGreaterThanOrEqual(previousStart);
      previousStart = signal.start;
      expect(signal.note.length).toBeGreaterThan(10);
    }
    expect(profile.markedTokenShare).toBeGreaterThan(0);
    expect(profile.markedTokenShare).toBeLessThan(1);
  });

  it("longest phrase wins and consumes its tokens", () => {
    const profile = analyzeRegister(
      "We acted in accordance with the rules. Thank you for coming.",
    );
    const phrases = profile.signals.filter(
      (s) => s.form === "in accordance with");
    expect(phrases).toHaveLength(1);
    expect(phrases[0].family).toBe("formal-connectors");
    // "thank you" is one politeness signal; its "you" is not also
    // counted as direct address.
    expect(familyCount(profile, "politeness")).toBe(1);
    expect(familyCount(profile, "direct-address")).toBe(0);
  });

  it("phrases do not match across sentence boundaries", () => {
    const profile = analyzeRegister(
      "We acted in. Accordance with rules is rare here.",
    );
    expect(profile.signals.map((s) => s.form))
      .not.toContain("in accordance with");
  });
});

describe("conversational / informal / slang profiles", () => {
  it("describes casual dialogue texture", () => {
    const profile = analyzeRegister(CASUAL);
    expect(profile.mostFrequentLeaning).toBe("conversational");
    expect(profile.mix).toBe("mixed");
    expect(familyCount(profile, "contraction")).toBe(4); // I'm Don't we'll it's
    expect(familyCount(profile, "spoken-reduction")).toBe(2); // gonna x2
    expect(familyCount(profile, "discourse-marker")).toBe(2); // Hey, you know
    expect(familyCount(profile, "phrasal-verb")).toBe(2);
    expect(familyCount(profile, "texting")).toBe(1);
    expect(familyCount(profile, "question")).toBe(1);
    expect(familyCount(profile, "exclamation")).toBe(1);
    expect(familyCount(profile, "emphasis")).toBe(1); // !!
    expect(leaningCount(profile, "informal")).toBeGreaterThanOrEqual(5);
    expect(profile.metrics.contractionRatePer100Words).toBeGreaterThan(0);
    expect(profile.metrics.questionSentenceShare).toBeCloseTo(1 / 3);
  });

  it("describes slang texture and names the variety caveat", () => {
    const text =
      "Bruh, that beat is bussin, no cap. We lowkey finna run it up, " +
      "periodt. My homie said the dripcheck was goated, deadass, " +
      "and the whole cypher gave a shoutout.";
    const profile = analyzeRegister(text);
    expect(familyCount(profile, "slang")).toBeGreaterThanOrEqual(8);
    expect(familyCount(profile, "spoken-reduction")).toBe(1); // finna
    expect(profile.mostFrequentLeaning).toBe("slang");
    expect(profile.caveats.join(" ")).toContain("never as errors");
  });

  it("dialect fixtures produce texture, never error language", () => {
    const profile = analyzeRegister(
      "He be working every Saturday morning. " +
      "She ain't got nothing to prove to nobody. " +
      "Y'all finna hear the whole story now.",
    );
    expect(familyCount(profile, "spoken-reduction")).toBe(3);
    const allCopy = [
      ...profile.summary, ...profile.caveats,
      ...profile.signals.map((s) => s.note),
    ].join(" ");
    expect(allCopy).not.toMatch(/incorrect|bad grammar|mistake/i);
    expect(allCopy).toContain("systematic features");
  });

  it("sentence-initial discourse markers only count at the open", () => {
    const profile = analyzeRegister(
      "Well, I stayed home. The well was deep. Look at it. I look away.",
    );
    expect(familyCount(profile, "discourse-marker")).toBe(2);
    expect(profile.signalForms.map((f) => f.form))
      .toEqual(expect.arrayContaining(["well", "look"]));
  });

  it("And/But openers, direct address, possessive handling", () => {
    const profile = analyzeRegister(
      "And Mara's coat isn't here. But it's yours, and you know it.",
    );
    expect(familyCount(profile, "sentence-opener")).toBe(2);
    expect(familyCount(profile, "contraction")).toBe(2); // isn't, it's
    expect(familyCount(profile, "direct-address")).toBe(1); // yours
    expect(profile.metrics.secondPersonRatePer100Words).toBeGreaterThan(0);
  });

  it("emphasis, texting, and strong language stay separate families", () => {
    const profile = analyzeRegister(
      "STOP. That was sooo damn funny lol 😂 tbh!!",
    );
    expect(familyCount(profile, "emphasis")).toBe(4); // STOP sooo emoji !!
    expect(familyCount(profile, "strong-language")).toBe(1);
    expect(familyCount(profile, "texting")).toBe(2);
    expect(profile.metrics.emojiCount).toBe(1);
    expect(profile.metrics.capsWordShare).toBeGreaterThan(0);
  });

  it("politeness splits by leaning: thanks vs thank you", () => {
    const casual = analyzeRegister("Thanks, sorry about that.");
    const formal = analyzeRegister("Thank you. Please be seated, sir.");
    expect(leaningCount(casual, "conversational")).toBe(2);
    expect(familyCount(casual, "politeness")).toBe(2);
    // thank you / please / sir, plus "be seated" as a passive candidate.
    expect(leaningCount(formal, "formal")).toBe(4);
    expect(familyCount(formal, "politeness")).toBe(3);
  });
});

describe("literary and technical profiles", () => {
  it("describes archaic address", () => {
    const profile = analyzeRegister(
      "Alas, thou hath forsaken the realm whence we came. " +
      "Behold, perchance thy sorrow shall slumber anon.",
    );
    expect(familyCount(profile, "literary-archaic")).toBeGreaterThanOrEqual(7);
    expect(profile.mostFrequentLeaning).toBe("literary");
    expect(profile.mix).toBe("mostly-one-leaning");
  });

  it("describes academic vocabulary and hedging", () => {
    const profile = analyzeRegister(
      "The hypothesis arguably tends to hold: the methodology was " +
      "empirical, the quantitative paradigm showed a correlation, " +
      "and the dataset generally supports the framework.",
    );
    expect(familyCount(profile, "technical-vocabulary"))
      .toBeGreaterThanOrEqual(7);
    expect(familyCount(profile, "academic-hedging")).toBeGreaterThanOrEqual(3);
    expect(leaningCount(profile, "technical")).toBeGreaterThanOrEqual(7);
  });
});

describe("passive candidates", () => {
  it("be-passive leans formal, get-passive conversational, both candidates", () => {
    const profile = analyzeRegister(
      "The bridge was established in spring. He got fired in June. " +
      "She was happy and the road was long.",
    );
    const passives = profile.signals.filter(
      (s) => s.family === "passive-candidate");
    expect(passives).toHaveLength(2);
    expect(passives[0]).toMatchObject({ leaning: "formal", form: "was established" });
    expect(passives[1]).toMatchObject({ leaning: "conversational", form: "got fired" });
    expect(passives[0].note).toContain("candidate");
  });

  it("adverbs may sit between auxiliary and participle", () => {
    const profile = analyzeRegister(
      "The rule was subsequently established by the council.",
    );
    expect(familyCount(profile, "passive-candidate")).toBe(1);
    expect(profile.signals.find((s) => s.family === "passive-candidate")?.form)
      .toBe("was subsequently established");
  });
});

describe("ambiguity honesty", () => {
  it("excludes sense-dependent slang by default, reports it", () => {
    const text = "That cool trick was fire, and the sick beat was lit.";
    const profile = analyzeRegister(text);
    expect(familyCount(profile, "slang")).toBe(0);
    expect(profile.excludedAmbiguousForms.map((f) => f.form).sort())
      .toEqual(["cool", "fire", "lit", "sick"]);
    expect(profile.caveats.join(" ")).toContain("not counted");
    const optedIn = analyzeRegister(text, { includeAmbiguous: true });
    expect(familyCount(optedIn, "slang")).toBe(4);
    expect(optedIn.excludedAmbiguousForms).toEqual([]);
  });

  it("unmarked prose reads as unmarked, not as a failure", () => {
    const profile = analyzeRegister(
      "The cat sat on the mat near the river and watched the water move.",
    );
    expect(profile.signalCount).toBe(0);
    expect(profile.mix).toBe("no-signals");
    expect(profile.mostFrequentLeaning).toBeNull();
    expect(profile.markedTokenShare).toBe(0);
    expect(profile.summary.join(" ")).toContain("unmarked");
  });
});

describe("caller lexicon", () => {
  it("writer tagging wins over built-in tables term for term", () => {
    const lexicon = [
      { term: "utilize", leaning: "informal" as const, note: "House style." },
    ];
    const profile = analyzeRegister("We utilize tools daily.", { lexicon });
    const signal = profile.signals.find((s) => s.form === "utilize");
    expect(signal).toMatchObject({ leaning: "informal", source: "caller" });
    expect(leaningCount(profile, "formal")).toBe(0);
    const reading = classifyRegisterTerm("utilize", { lexicon });
    expect(reading.matches).toHaveLength(1);
    expect(reading.matches[0].source).toBe("caller");
  });

  it("sanitizes untrusted lexicon data", () => {
    expect(sanitizeRegisterLexicon("junk")).toEqual([]);
    expect(sanitizeRegisterLexicon([
      { term: "  Glow Up ", leaning: "slang" },
      { term: "x", leaning: "royal" },
      { leaning: "formal" },
      42,
      { term: "per se", leaning: "formal", family: "nope" },
    ])).toEqual([
      { term: "glow up", leaning: "slang" },
      { term: "per se", leaning: "formal" },
    ]);
  });

  it("adapts tagged entries: neutral skipped, conflicts omitted", () => {
    const lexicon = registerLexiconFromTagged([
      { headword: "bruh", senses: [{ register: "slang" }] },
      { headword: "backstory", senses: [{ register: "neutral" }] },
      {
        headword: "ghost", variants: ["ghosted"],
        senses: [{ register: "slang" }, { register: "literary" }],
      },
      { headword: "allegory", senses: [{ register: "literary" }] },
      { headword: "allegory", senses: [{ register: "technical" }] },
    ]);
    expect(lexicon).toEqual([
      { term: "bruh", leaning: "slang", family: "caller-lexicon" },
    ]);
  });

  it("adapts the real starter lexicon for coordinator wiring", () => {
    const lexicon = registerLexiconFromTagged(STARTER_LEXICON);
    expect(lexicon.length).toBeGreaterThan(100);
    const byTerm = new Map(lexicon.map((e) => [e.term, e.leaning]));
    expect(byTerm.get("bruh")).toBe("slang");
    expect(byTerm.get("allegory")).toBe("literary");
    expect(byTerm.has("backstory")).toBe(false); // neutral stays unmarked
    const profile = analyzeRegister("He packed three meanings into one bar.", {
      lexicon,
    });
    expect(profile.signals.find((s) => s.form === "bar"))
      .toMatchObject({ leaning: "slang", source: "caller" });
  });
});

describe("classifyRegisterTerm", () => {
  it("reads built-in, structural, and phrase terms", () => {
    expect(classifyRegisterTerm("utilize").matches[0])
      .toMatchObject({ leaning: "formal", family: "formal-vocabulary" });
    expect(classifyRegisterTerm("gonna").matches[0])
      .toMatchObject({ leaning: "conversational", family: "spoken-reduction" });
    expect(classifyRegisterTerm("in accordance with").matches[0])
      .toMatchObject({ family: "formal-connectors" });
    expect(classifyRegisterTerm("don't").matches.map((m) => m.family))
      .toContain("contraction");
    expect(classifyRegisterTerm("development").matches.map((m) => m.family))
      .toContain("nominalization");
    expect(classifyRegisterTerm("you").matches.map((m) => m.family))
      .toContain("direct-address");
  });

  it("names ambiguity and context instead of guessing", () => {
    const cool = classifyRegisterTerm("cool");
    expect(cool.known).toBe(true);
    expect(cool.contextDependent).toBe(true);
    expect(cool.matches[0].ambiguous).toBe(true);
    expect(cool.notes.join(" ")).toContain("excluded from text counts");
    const whilst = classifyRegisterTerm("whilst");
    expect(whilst.contextDependent).toBe(true);
    expect(whilst.notes.join(" ")).toContain("British");
    const like = classifyRegisterTerm("like");
    expect(like.contextDependent).toBe(true);
    expect(like.notes.join(" ")).toContain("discourse marker");
  });

  it("unknown terms stay unknown with an honest note", () => {
    const reading = classifyRegisterTerm("flibberty");
    expect(reading.known).toBe(false);
    expect(reading.matches).toEqual([]);
    expect(reading.notes.join(" ")).toContain("register-unmarked");
  });
});

describe("profile edges", () => {
  it("empty input yields nulls and a caveat, never NaN", () => {
    const profile = analyzeRegister("");
    expect(profile.sampleStatus).toBe("empty");
    expect(profile.wordCount).toBe(0);
    expect(profile.markedTokenShare).toBeNull();
    expect(profile.metrics.meanWordsPerSentence).toBeNull();
    expect(profile.families.every((f) => f.per100Words === null)).toBe(true);
    expect(profile.summary).toEqual(["No words to describe yet."]);
  });

  it("small samples and few signals are labelled, leaning withheld", () => {
    const profile = analyzeRegister("Furthermore, we utilize it.");
    expect(profile.sampleStatus).toBe("small-sample");
    expect(profile.signalCount).toBeLessThan(MIN_SIGNALS_FOR_LEANING);
    expect(profile.mostFrequentLeaning).toBeNull();
    expect(profile.caveats.join(" ")).toContain("glimpse");
  });

  it("evidence cap truncates spans, never counts", () => {
    const text = Array.from({ length: 20 }, () => "gonna").join(" ");
    const profile = analyzeRegister(text, { maxSignals: 5 });
    expect(profile.signals).toHaveLength(5);
    expect(profile.signalCount).toBe(20);
    expect(profile.signalsTruncated).toBe(true);
    expect(familyCount(profile, "spoken-reduction")).toBe(20);
  });

  it("digits and symbols are not emoji emphasis", () => {
    const profile = analyzeRegister("Room 101, call #5 at 3.30, ok?");
    expect(profile.metrics.emojiCount).toBe(0);
    expect(familyCount(profile, "emphasis")).toBe(0);
    expect(profile.numberCount).toBe(3);
  });

  it("a zero word cap analyzes nothing", () => {
    const profile = analyzeRegister(CASUAL, { maxWords: 0 });
    expect(profile.wordCount).toBe(0);
    expect(profile.signalCount).toBe(0);
    expect(profile.truncatedByWordCap).toBe(true);
  });

  it("the exported lexicon round-trips sentence-initial readings", () => {
    const text = "Well, I stayed. The well was deep.";
    const viaLexicon = analyzeRegister(text, { lexicon: REGISTER_LEXICON });
    expect(familyCount(viaLexicon, "discourse-marker")).toBe(1);
    expect(classifyRegisterTerm("hey").contextDependent).toBe(true);
  });

  it("word cap truncates analysis and says so", () => {
    const text = Array.from({ length: 30 }, () => "word").join(" ");
    const profile = analyzeRegister(text, { maxWords: 5 });
    expect(profile.wordCount).toBe(5);
    expect(profile.truncatedByWordCap).toBe(true);
    expect(profile.caveats.join(" ")).toContain("word cap");
  });

  it("family allowlist and exclusion are honored", () => {
    const only = analyzeRegister(CASUAL, { families: ["contraction"] });
    expect(only.signalCount).toBe(4);
    expect(only.signals.every((s) => s.family === "contraction")).toBe(true);
    const without = analyzeRegister(CASUAL, {
      excludeFamilies: ["contraction", "spoken-reduction"],
    });
    expect(familyCount(without, "contraction")).toBe(0);
    expect(familyCount(without, "spoken-reduction")).toBe(0);
    expect(without.signalCount).toBeGreaterThan(0);
  });

  it("metrics describe sentence and line shape", () => {
    const profile = analyzeRegister(
      "Short one.\n\nA considerably longer sentence follows here with " +
      "several additional words inside it today. Wait...",
    );
    expect(profile.lineCount).toBe(2); // blank line not counted
    expect(profile.paragraphCount).toBe(2);
    expect(profile.sentenceCount).toBe(3);
    expect(profile.metrics.shortSentenceShare).toBeCloseTo(2 / 3);
    expect(profile.metrics.ellipsisCount).toBe(1);
    expect(profile.metrics.longWordShare).toBeGreaterThan(0);
    expect(profile.metrics.meanWordLetters).toBeGreaterThan(3);
  });

  it("is deterministic and does not mutate caller options", () => {
    const lexicon = [{ term: "glow up", leaning: "slang" as const }];
    const snapshot = JSON.stringify(lexicon);
    const first = analyzeRegister(CASUAL, { lexicon });
    const second = analyzeRegister(CASUAL, { lexicon });
    expect(first).toEqual(second);
    expect(JSON.stringify(lexicon)).toBe(snapshot);
  });
});

describe("comparison and segments", () => {
  it("compares formal vs casual by direction, neither as target", () => {
    const comparison = compareRegister(FORMAL, CASUAL);
    const byFamily = new Map(
      comparison.familyDeltas.map((d) => [d.family, d]));
    expect(byFamily.get("formal-connectors")?.direction).toBe("higher-in-a");
    expect(byFamily.get("contraction")?.direction).toBe("higher-in-b");
    expect(comparison.familiesOnlyInA).toContain("formal-connectors");
    expect(comparison.familiesOnlyInB).toContain("texting");
    expect(comparison.formsOnlyInB.map((f) => f.form)).toContain("gonna");
    expect(comparison.mostFrequentLeaningA).toBe("formal");
    expect(comparison.mostFrequentLeaningB).toBe("conversational");
    expect(comparison.caveats.join(" ")).toContain("neither side is the target");
    expect(Object.keys(comparison)).not.toContain("score");
  });

  it("identical passages are similar on every family", () => {
    const comparison = compareRegister(CASUAL, CASUAL);
    expect(comparison.familyDeltas.every(
      (d) => d.direction === "similar")).toBe(true);
    expect(comparison.formsOnlyInA).toEqual([]);
    expect(comparison.formsOnlyInB).toEqual([]);
  });

  it("describes register shift between segments", () => {
    const result = analyzeRegisterSegments([
      { id: "letter", label: "Letter", text: FORMAL },
      { id: "hook", label: "Hook", text: CASUAL + " " + CASUAL },
    ]);
    expect(result.segments.map((s) => s.id)).toEqual(["letter", "hook"]);
    expect(result.shifts).toHaveLength(1);
    const shift = result.shifts[0];
    expect(shift.appearedFamilies).toContain("texting");
    expect(shift.disappearedFamilies).toContain("formal-connectors");
    expect(shift.mostFrequentLeaningChange)
      .toEqual({ from: "formal", to: "conversational" });
    expect(shift.note).toContain("code-switch");
  });

  it("steady segments and single segments are stated plainly", () => {
    const steady = analyzeRegisterSegments([
      { id: "a", text: CASUAL },
      { id: "b", text: CASUAL },
    ]);
    expect(steady.shifts[0].note).toContain("holds broadly steady");
    expect(steady.shifts[0].mostFrequentLeaningChange).toBeNull();
    const single = analyzeRegisterSegments([{ id: "a", text: CASUAL }]);
    expect(single.shifts).toEqual([]);
    expect(single.caveats.join(" ")).toContain("One segment only");
    expect(analyzeRegisterSegments([]).caveats.join(" "))
      .toContain("No segments");
  });

  it("sanitizes untrusted segment data", () => {
    expect(sanitizeRegisterSegments("junk")).toEqual([]);
    expect(sanitizeRegisterSegments([
      { id: " verse ", label: " Verse  One ", text: "line" },
      { text: "  " },
      { text: "second" },
      42,
    ])).toEqual([
      { id: "verse", label: "Verse One", text: "line" },
      { id: "segment-3", text: "second" },
    ]);
  });
});
