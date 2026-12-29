// VersoPad wave 17 lane 7 — idiom depth (descriptive).
// src/wordlab/idiomDepth.ts: table-listed idioms with glosses,
// image families, forms, transparency, register, literal-reading
// flags, density, candidate altered echoes, single-phrase readings,
// table search, passage comparison, and segment recurrence. The
// stance under test throughout: counted idiom use with caveats —
// never a freshness verdict, never a cliché judgment, absence from
// the table never dressed up as novelty, echoes never dressed up
// as detected intentions.
import { describe, expect, it } from "vitest";
import {
  IDIOM_FORMS,
  IDIOM_FUNCTION_WORDS,
  IDIOM_REGISTERS,
  IDIOM_TABLES_REVIEW_DUE,
  IDIOM_THEMES,
  IDIOM_TRANSPARENCIES,
  KNOWN_IDIOMS,
  analyzeIdiomSegments,
  analyzeIdioms,
  classifyIdiom,
  compareIdioms,
  idiomsByTheme,
  idiomsContaining,
  inferIdiomForm,
  isIdiomContentWord,
  normalizeIdiomTerm,
  sanitizeIdiomLexicon,
  sanitizeIdiomSegments,
  searchIdioms,
  tokenizeIdiomText,
  type IdiomForm,
  type IdiomProfile,
  type IdiomTheme,
} from "../src/wordlab/idiomDepth";

const themeCount = (profile: IdiomProfile, theme: IdiomTheme) =>
  profile.byTheme.find((t) => t.theme === theme)?.count ?? -1;
const formCount = (profile: IdiomProfile, form: IdiomForm) =>
  profile.byForm.find((f) => f.form === form)?.count ?? -1;
const match = (profile: IdiomProfile, phrase: string) =>
  profile.matches.find((m) => m.phrase === phrase);

const PASSAGE =
  "Mara told a joke to break the ice. It was a piece of cake, " +
  "though she had cold feet and nearly spilled the beans. " +
  "Once in a blue moon, she let the cat out of the bag. " +
  "Actions speak louder than words when you make ends meet.";

describe("built-in tables", () => {
  it("are well-formed, normalized, unique, and review-dated", () => {
    expect(IDIOM_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(KNOWN_IDIOMS.length).toBeGreaterThan(900);
    const themes = new Set(IDIOM_THEMES.map((t) => t.theme));
    const forms = new Set(IDIOM_FORMS.map((f) => f.form));
    const phrases = new Set<string>();
    const surfaceForms = new Set<string>();
    for (const entry of KNOWN_IDIOMS) {
      expect(themes.has(entry.theme), entry.phrase).toBe(true);
      // Unclassified is reserved for caller entries.
      expect(entry.theme, entry.phrase).not.toBe("unclassified");
      expect(forms.has(entry.form), entry.phrase).toBe(true);
      expect(IDIOM_TRANSPARENCIES).toContain(entry.transparency);
      expect(IDIOM_REGISTERS).toContain(entry.register);
      expect(entry.phrase).toBe(normalizeIdiomTerm(entry.phrase));
      expect(entry.meaning.length, entry.phrase).toBeGreaterThanOrEqual(3);
      expect(entry.meaning).not.toContain("|");
      expect(entry.meaning).not.toContain(";");
      expect(entry.source).toBe("built-in");
      expect(entry.imageWords.length, entry.phrase).toBeGreaterThan(0);
      for (const word of entry.imageWords) {
        expect(entry.phrase.split(" ")).toContain(word);
      }
      // Image words are content words, except function-word-only
      // idioms (once and for all) that fall back to phrase words.
      if (entry.phrase.split(" ").some((w) => isIdiomContentWord(w))) {
        for (const word of entry.imageWords) {
          expect(isIdiomContentWord(word), `${entry.phrase}: ${word}`).toBe(
            true,
          );
        }
      }
      expect(phrases.has(entry.phrase), entry.phrase).toBe(false);
      phrases.add(entry.phrase);
      expect(surfaceForms.has(entry.phrase), entry.phrase).toBe(false);
      surfaceForms.add(entry.phrase);
      const wordCount = entry.phrase.split(" ").length;
      expect(wordCount).toBeGreaterThanOrEqual(2);
      expect(wordCount).toBeLessThanOrEqual(8);
      for (const form of entry.forms) {
        expect(form).toBe(normalizeIdiomTerm(form));
        expect(form.split(" ")).toHaveLength(wordCount);
        // No variant collides with another entry's surface form.
        expect(surfaceForms.has(form), form).toBe(false);
        surfaceForms.add(form);
      }
    }
    // Every theme (bar unclassified), form, transparency, and
    // register is populated.
    for (const info of IDIOM_THEMES) {
      if (info.theme === "unclassified") continue;
      expect(
        KNOWN_IDIOMS.filter((e) => e.theme === info.theme).length,
        info.theme,
      ).toBeGreaterThan(20);
      expect(info.description.length).toBeGreaterThan(20);
    }
    for (const info of IDIOM_FORMS) {
      expect(
        KNOWN_IDIOMS.some((e) => e.form === info.form),
        info.form,
      ).toBe(true);
      expect(info.description.length).toBeGreaterThan(20);
    }
    for (const transparency of IDIOM_TRANSPARENCIES) {
      expect(
        KNOWN_IDIOMS.some((e) => e.transparency === transparency),
        transparency,
      ).toBe(true);
    }
    for (const register of IDIOM_REGISTERS) {
      expect(
        KNOWN_IDIOMS.some((e) => e.register === register),
        register,
      ).toBe(true);
    }
    // Ambiguous idioms exist and are flagged, not guessed at.
    const ambiguous = KNOWN_IDIOMS.filter((e) => e.ambiguous);
    expect(ambiguous.map((e) => e.phrase)).toContain("break the ice");
    expect(ambiguous.map((e) => e.phrase)).toContain("a piece of cake");
    expect(ambiguous.map((e) => e.phrase)).toContain("cold feet");
    // Glosses are present for the canonical examples.
    const ice = KNOWN_IDIOMS.find((e) => e.phrase === "break the ice");
    expect(ice?.meaning).toContain("social awkwardness");
    expect(ice?.imageWords).toEqual(["break", "ice"]);
  });

  it("function words are sorted, unique, and drive the image rule", () => {
    expect(IDIOM_FUNCTION_WORDS).toEqual([...IDIOM_FUNCTION_WORDS].sort());
    expect(new Set(IDIOM_FUNCTION_WORDS).size).toBe(
      IDIOM_FUNCTION_WORDS.length,
    );
    expect(isIdiomContentWord("ice")).toBe(true);
    expect(isIdiomContentWord("the")).toBe(false);
    expect(isIdiomContentWord("break")).toBe(true);
    expect(isIdiomContentWord("I")).toBe(false);
    expect(isIdiomContentWord("break the ice")).toBe(false);
  });
});

describe("normalizing, tokenizing, and form inference", () => {
  it("folds case, curly apostrophes, hyphens, and punctuation", () => {
    expect(normalizeIdiomTerm("  Break—the Ice! ")).toBe("break the ice");
    expect(normalizeIdiomTerm("Lion’s Share")).toBe("lion's share");
    expect(normalizeIdiomTerm("well-known")).toBe("well known");
    expect(normalizeIdiomTerm("'quoted'")).toBe("quoted");
    expect(normalizeIdiomTerm("...")).toBe("");
  });

  it("keeps offsets exact, splits hyphens, tracks lines/sentences", () => {
    const text = "Dr. Mara saw the well-known sign.\nDon’t wait, Mara!";
    const tokens = tokenizeIdiomText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "dr", "mara", "saw", "the", "well", "known", "sign",
      "don't", "wait", "mara",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    expect(tokens[1].sentenceIndex).toBe(0);
    expect(tokens[7].sentenceIndex).toBe(1);
    expect(tokens[7].lineIndex).toBe(1);
  });

  it("infers shape readings without pretending to parse", () => {
    expect(inferIdiomForm("as busy as a bee")).toBe("simile");
    expect(inferIdiomForm("like a fish out of water")).toBe("simile");
    expect(inferIdiomForm("black and white")).toBe("binomial");
    expect(inferIdiomForm("step by step")).toBe("binomial");
    expect(inferIdiomForm("in a pickle")).toBe("prepositional-phrase");
    expect(inferIdiomForm("a piece of cake")).toBe("noun-phrase");
    expect(inferIdiomForm("break the ice")).toBe("verb-phrase");
    expect(inferIdiomForm("")).toBe("clause");
  });
});

describe("table-listed idioms", () => {
  it("matches themes, forms, variants, and glosses with evidence", () => {
    const profile = analyzeIdioms(PASSAGE);
    expect(profile.idiomMatchCount).toBe(8);
    expect(profile.idiomUniqueCount).toBe(8);
    expect(match(profile, "break the ice")?.theme).toBe("weather-and-nature");
    expect(match(profile, "break the ice")?.ambiguous).toBe(true);
    expect(match(profile, "break the ice")?.meaning).toContain(
      "social awkwardness",
    );
    expect(match(profile, "a piece of cake")?.theme).toBe("food-and-drink");
    expect(match(profile, "cold feet")?.theme).toBe("body");
    // Variant form matched, canonical phrase reported.
    const spill = match(profile, "spill the beans");
    expect(spill?.count).toBe(1);
    expect(spill?.formsSeen).toEqual([
      { form: "spilled the beans", count: 1 },
    ]);
    expect(match(profile, "once in a blue moon")?.form).toBe(
      "prepositional-phrase",
    );
    expect(match(profile, "let the cat out of the bag")?.theme).toBe("animal");
    expect(match(profile, "actions speak louder than words")?.form).toBe(
      "proverb",
    );
    expect(match(profile, "make ends meet")?.theme).toBe("money-and-work");
    expect(themeCount(profile, "weather-and-nature")).toBe(2);
    expect(themeCount(profile, "food-and-drink")).toBe(2);
    expect(formCount(profile, "verb-phrase")).toBe(4);
    expect(formCount(profile, "noun-phrase")).toBe(2);
    expect(formCount(profile, "proverb")).toBe(1);
    expect(
      profile.byTheme.reduce((sum, t) => sum + t.count, 0),
    ).toBe(profile.idiomMatchCount);
    expect(
      profile.byForm.reduce((sum, f) => sum + f.count, 0),
    ).toBe(profile.idiomMatchCount);
    expect(
      profile.byTransparency.reduce((sum, t) => sum + t.count, 0),
    ).toBe(profile.idiomMatchCount);
    expect(
      profile.byRegister.reduce((sum, r) => sum + r.count, 0),
    ).toBe(profile.idiomMatchCount);
    expect(profile.byTheme).toHaveLength(IDIOM_THEMES.length);
    expect(profile.byForm).toHaveLength(IDIOM_FORMS.length);
    // Six of the eight also allow a literal reading.
    expect(profile.ambiguousMatchCount).toBe(6);
    // Density and marked share are counts, exactly derived.
    expect(profile.densityPer1000Words).toBeCloseTo(
      (8 / profile.wordCount) * 1000,
    );
    expect(profile.markedTokenCount).toBe(32);
    expect(profile.markedTokenShare).toBeCloseTo(
      32 / profile.wordCount,
    );
    // Evidence spans slice back to the source.
    for (const m of profile.matches) {
      for (const occurrence of m.occurrences) {
        expect(PASSAGE.slice(occurrence.start, occurrence.end)).toBe(
          occurrence.text,
        );
      }
    }
    // Descriptive by construction: no grading fields exist.
    for (const key of ["score", "grade", "rank", "rating", "verdict"]) {
      expect(Object.keys(profile)).not.toContain(key);
    }
    expect(profile.caveats.join(" ")).toContain("unlisted, not novel");
    expect(profile.caveats.join(" ")).toContain("literal reading");
    expect(profile.summary.join(" ")).toContain("table-listed idiom");
  });

  it("longest match wins and consumes its tokens", () => {
    const profile = analyzeIdioms(
      "The early bird catches the worm, said the early bird.",
    );
    expect(
      match(profile, "the early bird catches the worm")?.count,
    ).toBe(1);
    expect(match(profile, "early bird")?.count).toBe(1);
    expect(profile.idiomMatchCount).toBe(2);
  });

  it("possessive variants match only as listed", () => {
    const listed = analyzeIdioms(
      "Butterflies in my stomach, butterflies in her stomach.",
    );
    expect(match(listed, "butterflies in your stomach")?.count).toBe(2);
    expect(match(listed, "butterflies in your stomach")?.formsSeen).toEqual([
      { form: "butterflies in her stomach", count: 1 },
      { form: "butterflies in my stomach", count: 1 },
    ]);
    // An unlisted possessive is not guessed into a match.
    const unlisted = analyzeIdioms("Butterflies in our stomach.");
    expect(match(unlisted, "butterflies in your stomach")).toBeUndefined();
  });

  it("does not match across sentences by default; lines are opt-out", () => {
    const acrossSentences = analyzeIdioms("She tried to break the. Ice formed.");
    expect(match(acrossSentences, "break the ice")).toBeUndefined();
    const allowed = analyzeIdioms("She tried to break the. Ice formed.", {
      crossSentenceBoundaries: true,
    });
    expect(match(allowed, "break the ice")?.count).toBe(1);

    const acrossLines = analyzeIdioms("break the\nice, Mara");
    expect(match(acrossLines, "break the ice")?.count).toBe(1);
    const verseLines = analyzeIdioms("break the\nice, Mara", {
      crossLineBreaks: false,
    });
    expect(match(verseLines, "break the ice")).toBeUndefined();
  });

  it("filters limit matches by theme, form, transparency, register", () => {
    const animalOnly = analyzeIdioms(PASSAGE, { themes: ["animal"] });
    expect(animalOnly.idiomMatchCount).toBe(1);
    expect(match(animalOnly, "let the cat out of the bag")?.count).toBe(1);

    const proverbs = analyzeIdioms(PASSAGE, { forms: ["proverb"] });
    expect(proverbs.idiomMatchCount).toBe(1);
    expect(match(proverbs, "actions speak louder than words")).toBeDefined();

    const opaque = analyzeIdioms(PASSAGE, { transparencies: ["opaque"] });
    expect(opaque.idiomMatchCount).toBe(4);
    expect(match(opaque, "break the ice")).toBeUndefined();

    const informal = analyzeIdioms("Hit the sack, then break a leg.", {
      registers: ["informal"],
    });
    expect(informal.idiomMatchCount).toBe(2);
    const neutral = analyzeIdioms("Hit the sack, then break a leg.", {
      registers: ["neutral"],
    });
    expect(neutral.idiomMatchCount).toBe(0);
  });

  it("excludeAmbiguous drops literal-possible idioms from counts", () => {
    const profile = analyzeIdioms(PASSAGE, { excludeAmbiguous: true });
    expect(profile.idiomMatchCount).toBe(2);
    expect(profile.ambiguousMatchCount).toBe(0);
    expect(match(profile, "actions speak louder than words")).toBeDefined();
    expect(match(profile, "make ends meet")).toBeDefined();
    expect(match(profile, "break the ice")).toBeUndefined();
  });

  it("dispersion counts distinct lines and sentences", () => {
    const profile = analyzeIdioms(
      "Break the ice.\nBreak the ice again. Break the ice once more.",
    );
    const ice = match(profile, "break the ice");
    expect(ice?.count).toBe(3);
    expect(ice?.lineSpread).toBe(2);
    expect(ice?.sentenceSpread).toBe(3);
    expect(profile.repeatedIdiomCount).toBe(1);
    expect(profile.hapaxIdiomCount).toBe(0);
    expect(profile.summary.join(" ")).toContain("Most repeated idiom");
  });
});

describe("candidate altered echoes", () => {
  it("names a one-word swap with two image words matching", () => {
    const text = "She let the dog out of the bag at dinner.";
    const profile = analyzeIdioms(text);
    expect(profile.idiomMatchCount).toBe(0);
    const echo = profile.alteredEchoes.find(
      (e) => e.candidate === "let the dog out of the bag",
    );
    expect(echo?.idiom.phrase).toBe("let the cat out of the bag");
    expect(echo?.idiom.meaning).toContain("secret");
    expect(echo?.differingPosition).toBe(2);
    expect(echo?.expectedWord).toBe("cat");
    expect(echo?.seenWord).toBe("dog");
    expect(echo?.matchedImageWords).toContain("bag");
    expect(echo?.count).toBe(1);
    for (const occurrence of echo?.occurrences ?? []) {
      expect(text.slice(occurrence.start, occurrence.end)).toBe(
        occurrence.text,
      );
    }
    expect(profile.summary.join(" ")).toContain("candidate altered echo");
    expect(profile.caveats.join(" ")).toContain("candidates only");
  });

  it("counts repeats, honors opt-out and the cap", () => {
    const text =
      "Let the dog out of the bag. Let the dog out of the bag again. " +
      "It cost an arm and a foot.";
    const profile = analyzeIdioms(text);
    const dog = profile.alteredEchoes.find(
      (e) => e.candidate === "let the dog out of the bag",
    );
    expect(dog?.count).toBe(2);
    expect(
      profile.alteredEchoes.some(
        (e) => e.candidate === "cost an arm and a foot",
      ),
    ).toBe(true);
    const optedOut = analyzeIdioms(text, { includeAlteredEchoes: false });
    expect(optedOut.alteredEchoes).toEqual([]);
    expect(optedOut.alteredEchoTotal).toBe(0);
    const capped = analyzeIdioms(text, { maxAlteredEchoes: 1 });
    expect(capped.alteredEchoes).toHaveLength(1);
    expect(capped.alteredEchoTotal).toBeGreaterThanOrEqual(2);
    expect(capped.alteredEchoesTruncated).toBe(true);
  });

  it("exact matches are not echoes, and short idioms are not checked", () => {
    const exact = analyzeIdioms("She let the cat out of the bag.");
    expect(exact.idiomMatchCount).toBe(1);
    expect(
      exact.alteredEchoes.some(
        (e) => e.idiom.phrase === "let the cat out of the bag",
      ),
    ).toBe(false);
    // One shared image word plus grammar is ordinary phrasing:
    // "spill the secrets" is not named as an echo of the beans.
    const short = analyzeIdioms("She would spill the secrets tonight.");
    expect(
      short.alteredEchoes.some(
        (e) => e.idiom.phrase === "spill the beans",
      ),
    ).toBe(false);
    // Ordinary prose does not manufacture echoes wholesale.
    const plain = analyzeIdioms(
      "The committee reviewed the budget and approved the plan " +
        "for the coming year without further debate.",
    );
    expect(plain.alteredEchoTotal).toBe(0);
  });
});

describe("single-phrase readings and table browsing", () => {
  it("reads listed, variant, and unlisted phrases honestly", () => {
    const listed = classifyIdiom("Break the Ice");
    expect(listed.known?.theme).toBe("weather-and-nature");
    expect(listed.known?.meaning).toContain("social awkwardness");
    expect(listed.known?.ambiguous).toBe(true);
    expect(listed.matchedForm).toBeNull();
    expect(listed.imageWords).toEqual(["break", "ice"]);
    expect(listed.structuralReading).toContain("literal reading");
    expect(
      listed.related.some((r) => r.phrase === "break a leg"),
    ).toBe(true);

    const variant = classifyIdiom("broke the ice");
    expect(variant.known?.phrase).toBe("break the ice");
    expect(variant.matchedForm).toBe("broke the ice");

    const unlisted = classifyIdiom("purple algebra soup");
    expect(unlisted.known).toBeNull();
    expect(unlisted.structuralReading).toContain("unlisted");
    expect(unlisted.structuralReading).toContain("not");
    expect(
      unlisted.related.some((r) => r.phrase === "in the soup"),
    ).toBe(true);

    expect(classifyIdiom("").structuralReading).toContain(
      "Nothing word-like",
    );
    const single = classifyIdiom("cat");
    expect(single.known).toBeNull();
    expect(
      single.related.some(
        (r) => r.phrase === "let the cat out of the bag",
      ),
    ).toBe(true);
  });

  it("search matches phrase, meaning, and theme with exact first", () => {
    const exact = searchIdioms("break the ice");
    expect(exact[0].idiom.phrase).toBe("break the ice");
    expect(exact[0].matchedIn).toContain("phrase");

    const byMeaning = searchIdioms("secret");
    expect(
      byMeaning.some(
        (r) =>
          r.idiom.phrase === "spill the beans" &&
          r.matchedIn.includes("meaning"),
      ),
    ).toBe(true);

    const byTheme = searchIdioms("animal");
    expect(
      byTheme.some(
        (r) => r.idiom.theme === "animal" && r.matchedIn.includes("theme"),
      ),
    ).toBe(true);

    expect(searchIdioms("")).toEqual([]);
    expect(searchIdioms("zzzzqqqq")).toEqual([]);
    const capped = searchIdioms("heart", { maxResults: 3 });
    expect(capped).toHaveLength(3);
  });

  it("containing and by-theme browse the table A–Z with caps", () => {
    const ice = idiomsContaining("ice");
    expect(ice.map((i) => i.phrase)).toContain("break the ice");
    expect(ice.map((i) => i.phrase)).toContain("on thin ice");
    expect(ice.map((i) => i.phrase)).toEqual(
      [...ice.map((i) => i.phrase)].sort(),
    );
    expect(idiomsContaining("break the ice")).toEqual([]);
    expect(idiomsContaining("zzzzqqqq")).toEqual([]);

    const animal = idiomsByTheme("animal", { maxResults: 500 });
    expect(animal.length).toBeGreaterThan(20);
    expect(animal.every((i) => i.theme === "animal")).toBe(true);
    expect(idiomsByTheme("animal")).toHaveLength(50);
    expect(idiomsByTheme("unclassified")).toEqual([]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted entries and lets later entries win", () => {
    const clean = sanitizeIdiomLexicon([
      { phrase: "Velvet Static", theme: "animal", meaning: "our sound" },
      { phrase: "velvet static", theme: "emotion-and-mind" },
      { phrase: "single" },
      { phrase: "bad theme here", theme: "nope", form: "nope" },
      { phrase: 42 },
      "junk",
      null,
      {
        phrase: "break the ice",
        forms: ["broke the ice", "wrong length form here", 7],
      },
    ]);
    expect(clean).toHaveLength(3);
    expect(clean.find((e) => e.phrase === "velvet static")?.theme).toBe(
      "emotion-and-mind",
    );
    const bad = clean.find((e) => e.phrase === "bad theme here");
    expect(bad?.theme).toBeUndefined();
    expect(bad?.form).toBeUndefined();
    expect(clean.find((e) => e.phrase === "break the ice")?.forms).toEqual([
      "broke the ice",
    ]);
    expect(sanitizeIdiomLexicon("nope")).toEqual([]);
    expect(sanitizeIdiomLexicon(undefined)).toEqual([]);
  });

  it("caller idioms match, override the table, and default honestly", () => {
    const profile = analyzeIdioms(
      "Velvet static filled the room. Break the ice, Mara.",
      {
        lexicon: [
          { phrase: "velvet static", meaning: "our signature sound" },
          {
            phrase: "break the ice",
            meaning: "our opening ritual",
            theme: "speech-and-social",
          },
        ],
      },
    );
    const velvet = match(profile, "velvet static");
    expect(velvet?.source).toBe("caller");
    expect(velvet?.meaning).toBe("our signature sound");
    // No theme supplied: unclassified, never guessed into a family.
    expect(velvet?.theme).toBe("unclassified");
    const ice = match(profile, "break the ice");
    expect(ice?.source).toBe("caller");
    expect(ice?.meaning).toBe("our opening ritual");
    expect(ice?.theme).toBe("speech-and-social");

    // Form is inferred from shape when the caller omits it.
    const simile = classifyIdiom("like a velvet hammer", {
      lexicon: [{ phrase: "like a velvet hammer", meaning: "gentle force" }],
    });
    expect(simile.known?.form).toBe("simile");
    expect(simile.known?.transparency).toBe("semi-transparent");
    expect(simile.known?.register).toBe("neutral");
  });
});

describe("comparison and segments", () => {
  it("compares overlap descriptively with exact set counts", () => {
    const comparison = compareIdioms(
      "Break the ice and spill the beans.",
      "Break the ice, but mind your cold feet.",
    );
    expect(comparison.shared.map((s) => s.phrase)).toEqual([
      "break the ice",
    ]);
    expect(comparison.shared[0].meaning).toContain("social awkwardness");
    expect(comparison.sharedCount).toBe(1);
    expect(comparison.onlyACount).toBe(1);
    expect(comparison.onlyBCount).toBe(1);
    expect(comparison.idiomJaccard).toBeCloseTo(1 / 3);
    expect(comparison.onlyAPhrases).toEqual(["spill the beans"]);
    expect(comparison.onlyBPhrases).toEqual(["cold feet"]);
    expect(comparison.densityPer1000WordsA).not.toBeNull();
    expect(compareIdioms("", "").idiomJaccard).toBeNull();
    expect(compareIdioms("", "").densityPer1000WordsA).toBeNull();
  });

  it("segments name idioms that recur across parts", () => {
    const result = analyzeIdiomSegments([
      { label: "Verse", text: "Break the ice, spill the beans." },
      { label: "Chorus", text: "Break the ice, cold feet." },
      { label: "Bridge", text: "Copper bells at dawn." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse", "Chorus", "Bridge",
    ]);
    expect(result.segments[0].idiomMatchCount).toBe(2);
    expect(result.segments[2].idiomMatchCount).toBe(0);
    expect(result.sharedAcrossSegments.map((s) => s.phrase)).toEqual([
      "break the ice",
    ]);
    expect(result.sharedAcrossSegments[0].segmentLabels).toEqual([
      "Verse", "Chorus",
    ]);
    expect(result.sharedAcrossSegments[0].totalCount).toBe(2);
    expect(result.sharedAcrossSegments[0].meaning).toContain(
      "social awkwardness",
    );
  });

  it("sanitizes segment input", () => {
    expect(
      sanitizeIdiomSegments([
        { label: "  Verse  ", text: "break the ice" },
        { text: "no label" },
        { label: "missing text" },
        "junk",
      ]),
    ).toEqual([
      { label: "Verse", text: "break the ice" },
      { label: "Segment 2", text: "no label" },
    ]);
    expect(sanitizeIdiomSegments(null)).toEqual([]);
    expect(analyzeIdiomSegments([]).segments).toEqual([]);
    expect(analyzeIdiomSegments([]).sharedAcrossSegments).toEqual([]);
  });
});

describe("caps, samples, and determinism", () => {
  it("empty and small inputs are labelled, not dressed up", () => {
    const empty = analyzeIdioms("  ...  ");
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.wordCount).toBe(0);
    expect(empty.idiomMatchCount).toBe(0);
    expect(empty.densityPer1000Words).toBeNull();
    expect(empty.markedTokenShare).toBeNull();
    expect(empty.summary.join(" ")).toContain("No words");
    const small = analyzeIdioms("break the ice");
    expect(small.sampleStatus).toBe("small-sample");
    expect(small.summary.join(" ")).toContain("Small sample");
  });

  it("word cap truncates analysis and says so", () => {
    const profile = analyzeIdioms(PASSAGE, { maxWords: 5 });
    expect(profile.wordCount).toBe(5);
    expect(profile.totalWordCount).toBeGreaterThan(5);
    expect(profile.truncatedByWordCap).toBe(true);
    expect(profile.summary.join(" ")).toContain("capped at 5");
  });

  it("list and evidence caps never cap the counts", () => {
    const text = "break the ice ".repeat(10) + "cold feet ".repeat(3);
    const profile = analyzeIdioms(text, {
      maxResults: 1,
      maxOccurrencesPerIdiom: 2,
    });
    expect(profile.matches).toHaveLength(1);
    expect(profile.matchesTruncated).toBe(true);
    expect(profile.idiomMatchCount).toBe(13);
    expect(match(profile, "break the ice")?.count).toBe(10);
    expect(match(profile, "break the ice")?.occurrences).toHaveLength(2);
    expect(match(profile, "break the ice")?.occurrencesTruncated).toBe(
      true,
    );
    expect(profile.repeatedIdiomCount).toBe(2);
  });

  it("is deterministic across runs", () => {
    expect(analyzeIdioms(PASSAGE)).toEqual(analyzeIdioms(PASSAGE));
    expect(classifyIdiom("break the ice")).toEqual(
      classifyIdiom("break the ice"),
    );
    expect(searchIdioms("heart")).toEqual(searchIdioms("heart"));
  });
});
