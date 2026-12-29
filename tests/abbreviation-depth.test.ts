// VersoPad wave 27 lane 7 — abbreviation depth (descriptive).
// src/wordlab/abbreviationDepth.ts: authored catalog of acronyms /
// initialisms / abbreviations / clippings with original glosses,
// forms in a passage (known + spelling candidates), expansion
// declared vs undeclared, ambiguity with cue-word leans, register
// and punctuation texture, profiles, comparison, and segments.
// The stance under test throughout: counted surface texture with
// caveats — never a quality verdict, never a suggested swap,
// ambiguous candidates counted open rather than guessed.
import { describe, expect, it } from "vitest";
import {
  ABBREVIATION_CATALOG,
  ABBREVIATION_DOMAINS,
  ABBREVIATION_KIND_INFO,
  ABBREVIATION_KINDS,
  ABBREVIATION_REGISTERS,
  ABBREVIATION_REGISTER_INFO,
  ABBREVIATION_TABLES_REVIEW_DUE,
  ABBREVIATION_TABLES_VERSION,
  CASE_PATTERNS,
  CLIPPING_POSITIONS,
  DECLARATION_PATTERNS,
  DECLARATION_STATUSES,
  PUNCTUATION_STYLES,
  PUNCTUATION_STYLE_INFO,
  abbreviationAmbiguities,
  abbreviationCatalogEntry,
  abbreviationsByDomain,
  abbreviationsByKind,
  abbreviationsByRegister,
  ambiguousAbbreviations,
  analyzeAbbreviationProfile,
  analyzeAbbreviationSegments,
  classifyAbbreviationSurface,
  clippingsByPosition,
  compareAbbreviationTexts,
  describeAbbreviationEntry,
  describeAbbreviationOccurrence,
  expansionInitials,
  findAbbreviationForms,
  findExpansionDeclarations,
  initialsLineUp,
  normalizeAbbreviationForm,
  sanitizeAbbreviationLexicon,
  sanitizeAbbreviationSegments,
  tokenizeAbbreviationText,
} from "../src/wordlab/abbreviationDepth";

const formsOf = (text: string) =>
  findAbbreviationForms(text).map((o) => o.display);

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers all four kinds", () => {
    expect(ABBREVIATION_TABLES_VERSION).toBe("abbreviation-depth-1");
    expect(ABBREVIATION_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ABBREVIATION_CATALOG.length).toBeGreaterThanOrEqual(80);
    const ids = new Set<string>();
    for (const item of ABBREVIATION_CATALOG) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      expect(ABBREVIATION_KINDS).toContain(item.kind);
      expect(item.kind).not.toBe("letter-sequence-unknown");
      expect(ABBREVIATION_DOMAINS).toContain(item.domain);
      expect(ABBREVIATION_REGISTERS).toContain(item.register);
      expect(item.expansions.length).toBeGreaterThanOrEqual(1);
      expect(item.registerNote.length).toBeGreaterThan(30);
      for (const style of item.punctuation) {
        expect(PUNCTUATION_STYLES).toContain(style);
      }
      for (const expansion of item.expansions) {
        expect(expansion.text.length).toBeGreaterThan(1);
        expect(expansion.gloss.length).toBeGreaterThan(15);
      }
      if (item.kind === "clipping") {
        expect(CLIPPING_POSITIONS).toContain(item.clippingPosition);
      }
      if (item.expansions.length > 1) {
        expect(item.ambiguityNote, item.id).toBeTruthy();
      }
    }
    for (const kind of ["acronym", "initialism", "abbreviation", "clipping"] as const) {
      expect(abbreviationsByKind(kind).length, kind).toBeGreaterThanOrEqual(8);
    }
  });

  it("has info rows for every kind, register, and punctuation style", () => {
    expect(ABBREVIATION_KIND_INFO.map((k) => k.kind).sort())
      .toEqual([...ABBREVIATION_KINDS].sort());
    expect(ABBREVIATION_REGISTER_INFO.map((r) => r.register).sort())
      .toEqual([...ABBREVIATION_REGISTERS].sort());
    expect(PUNCTUATION_STYLE_INFO.map((p) => p.style).sort())
      .toEqual([...PUNCTUATION_STYLES].sort());
    for (const info of [...ABBREVIATION_KIND_INFO, ...ABBREVIATION_REGISTER_INFO]) {
      expect(info.description.length).toBeGreaterThan(60);
    }
  });

  it("keeps ambiguous forms and clipping shapes browsable", () => {
    const ambiguous = ambiguousAbbreviations().map((e) => e.display);
    expect(ambiguous).toContain("PC");
    expect(ambiguous).toContain("Dr.");
    expect(ambiguous).toContain("vet");
    expect(clippingsByPosition("front").map((e) => e.display)).toContain("phone");
    expect(clippingsByPosition("back").map((e) => e.display)).toContain("lab");
    expect(clippingsByPosition("middle").map((e) => e.display)).toContain("flu");
    expect(clippingsByPosition("respelt").map((e) => e.display)).toContain("fridge");
    expect(abbreviationsByRegister("internet-informal").length).toBeGreaterThanOrEqual(3);
    expect(abbreviationsByDomain("measurement").map((e) => e.display)).toContain("kg");
  });

  it("marks forms said both ways without forcing a saying", () => {
    for (const display of ["FAQ", "SQL", "ASAP"]) {
      expect(abbreviationCatalogEntry(display)?.saidBothWays, display).toBe(true);
    }
    expect(abbreviationCatalogEntry("NASA")?.saidBothWays).toBe(false);
    expect(abbreviationCatalogEntry("NASA")?.kind).toBe("acronym");
    expect(abbreviationCatalogEntry("FBI")?.kind).toBe("initialism");
    expect(abbreviationCatalogEntry("lab")?.kind).toBe("clipping");
    expect(abbreviationCatalogEntry("Dr.")?.kind).toBe("abbreviation");
  });
});

describe("surface classification and initials", () => {
  it("reads punctuation and casing dress", () => {
    expect(classifyAbbreviationSurface("U.S.A.")).toMatchObject({
      normalized: "usa", punctuation: "dotted", casePattern: "all-caps",
    });
    expect(classifyAbbreviationSurface("e.g.")).toMatchObject({
      punctuation: "dotted", casePattern: "lowercase",
    });
    expect(classifyAbbreviationSurface("PhD")).toMatchObject({
      punctuation: "undotted", casePattern: "mixed-case",
    });
    expect(classifyAbbreviationSurface("Dr.")).toMatchObject({
      punctuation: "dotted", casePattern: "titlecase",
    });
    expect(classifyAbbreviationSurface("n/a")).toMatchObject({
      punctuation: "slash", normalized: "na",
    });
    expect(normalizeAbbreviationForm(" U.S. ")).toBe("us");
    expect(CASE_PATTERNS).toContain("mixed-case");
  });

  it("lines initials up with and without joining words", () => {
    expect(expansionInitials("National Aeronautics and Space Administration"))
      .toEqual({ withJoiners: "naasa", withoutJoiners: "nasa" });
    expect(initialsLineUp("NASA", "National Aeronautics and Space Administration"))
      .toBe(true);
    expect(initialsLineUp("FBI", "Federal Bureau of Investigation")).toBe(true);
    expect(initialsLineUp("RSVP", "répondez s'il vous plaît")).toBe(false);
    expect(initialsLineUp("lab", "laboratory")).toBe(false);
    expect(initialsLineUp("", "anything")).toBe(false);
  });
});

describe("case rules keep ordinary words out", () => {
  it("counts US but not us, IT but not it, OR but not or", () => {
    expect(formsOf("Tell us it is ours or theirs.")).toEqual([]);
    expect(formsOf("The US team called IT support in OR."))
      .toEqual(["US", "IT", "OR"]);
  });

  it("separates Ms. the title from MS the disease/state/degree", () => {
    expect(abbreviationCatalogEntry("Ms.")?.id).toBe("ms-title");
    expect(abbreviationCatalogEntry("MS")?.id).toBe("ms");
    expect(formsOf("Ms. Lee was diagnosed with MS last spring."))
      .toEqual(["Ms.", "MS"]);
  });

  it("keeps the sentence period off undotted forms and on dotted ones", () => {
    const occurrences = findAbbreviationForms("She works for NASA. Dr. Lee left.");
    expect(occurrences.map((o) => o.surface)).toEqual(["NASA", "Dr."]);
    expect(occurrences[0].punctuation).toBe("undotted");
    expect(occurrences[1].punctuation).toBe("dotted");
  });

  it("reads dotted and undotted dresses of one form as one form", () => {
    const profile = analyzeAbbreviationProfile(
      "The U.S. team and the US team met at 9 a.m. and 10 AM.",
    );
    const us = profile.byForm.find((f) => f.normalized === "us");
    expect(us?.count).toBe(2);
    expect(us?.surfaces.sort()).toEqual(["U.S.", "US"]);
    const am = profile.byForm.find((f) => f.normalized === "am");
    expect(am?.count).toBe(2);
  });
});

describe("forms in a passage", () => {
  it("finds all four kinds with registers and domains", () => {
    const occurrences = findAbbreviationForms(
      "NASA and the FBI met Dr. Lee at the lab, lol, approx. noon.",
    );
    const byDisplay = new Map(occurrences.map((o) => [o.display, o]));
    expect(byDisplay.get("NASA")?.kind).toBe("acronym");
    expect(byDisplay.get("FBI")?.kind).toBe("initialism");
    expect(byDisplay.get("Dr.")?.kind).toBe("abbreviation");
    expect(byDisplay.get("lab")?.kind).toBe("clipping");
    expect(byDisplay.get("LOL")?.register).toBe("internet-informal");
    expect(byDisplay.get("approx.")?.punctuation).toBe("dotted");
    expect(occurrences.every((o) => o.known)).toBe(true);
  });

  it("flags unknown letter sequences as candidates, saying open", () => {
    const occurrences = findAbbreviationForms(
      "The VLP and the QZX-9 team shipped it.",
    );
    const vlp = occurrences.find((o) => o.surface === "VLP");
    expect(vlp?.known).toBe(false);
    expect(vlp?.kind).toBe("letter-sequence-unknown");
    expect(vlp?.candidateReason).toContain("saying unknown");
    expect(vlp?.expansions).toEqual([]);
  });

  it("flags unknown dotted forms mid-sentence, not sentence ends", () => {
    const occurrences = findAbbreviationForms(
      "Bring the misc. items and the other things. Done.",
    );
    const misc = occurrences.find((o) => o.surface === "misc.");
    expect(misc?.known).toBe(false);
    expect(misc?.kind).toBe("abbreviation");
    expect(occurrences.map((o) => o.surface)).not.toContain("things.");
  });

  it("can leave candidates out when the caller asks", () => {
    const occurrences = findAbbreviationForms("NASA met the VLP.", {
      includeCandidates: false,
    });
    expect(occurrences.map((o) => o.display)).toEqual(["NASA"]);
  });

  it("does not harvest roman numerals or single letters", () => {
    expect(formsOf("Chapter IV and part II, a plan I like.")).toEqual([]);
  });

  it("tokenizes dotted and slash forms whole with offsets", () => {
    const text = "Use e.g. this, n/a that.";
    const tokens = tokenizeAbbreviationText(text);
    expect(tokens.map((t) => t.text)).toContain("e.g.");
    expect(tokens.map((t) => t.text)).toContain("n/a");
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("expansion declared vs undeclared", () => {
  it("reads Expansion (FORM) as declared at first use", () => {
    const text =
      "The National Aeronautics and Space Administration (NASA) launched it. NASA cheered.";
    const declarations = findExpansionDeclarations(text);
    expect(declarations).toHaveLength(1);
    expect(declarations[0]).toMatchObject({
      form: "NASA",
      pattern: "expansion-then-form",
      relation: "catalog-candidate",
      initialsLineUp: true,
    });
    const occurrences = findAbbreviationForms(text);
    expect(occurrences[0].declaration).toBe("declared-at-first-use");
    expect(occurrences[0].inDeclaration).toBe(true);
    expect(occurrences[1].declaration).toBe("declared-earlier");
  });

  it("reads FORM (Expansion) and short-for shapes", () => {
    const a = findExpansionDeclarations(
      "NASA (National Aeronautics and Space Administration) launched it.",
    );
    expect(a[0]?.pattern).toBe("form-then-expansion");
    const b = findExpansionDeclarations(
      "It was ASAP, short for as soon as possible, she wrote.",
    );
    expect(b[0]?.pattern).toBe("short-for");
    expect(b[0]?.matchedExpansionId).toBe("as-soon-as-possible");
  });

  it("reads abbreviated-as and known-as shapes", () => {
    const a = findExpansionDeclarations(
      "The Federal Bureau of Investigation, abbreviated FBI, opened a case.",
    );
    expect(a[0]?.pattern).toBe("abbreviated-as");
    const b = findExpansionDeclarations(
      "The laboratory, known as the lab, stayed open late.",
    );
    // "known as the lab" — the article rides along; the form is lab.
    expect(b.some((d) => d.normalized === "lab")).toBe(false);
    const c = findExpansionDeclarations(
      "The laboratory, known as lab in the building, stayed open.",
    );
    expect(c[0]?.pattern).toBe("known-as");
    expect(c[0]?.matchedExpansionId).toBe("laboratory");
  });

  it("marks bare-first-then-declared forms declared-later", () => {
    const text =
      "NASA launched it. The National Aeronautics and Space Administration (NASA) cheered.";
    const occurrences = findAbbreviationForms(text);
    expect(occurrences[0].declaration).toBe("declared-later");
    const profile = analyzeAbbreviationProfile(text);
    expect(profile.declaredAfterFirstUseForms).toContain("NASA");
    expect(profile.undeclaredForms).not.toContain("NASA");
  });

  it("marks never-spelled-out forms undeclared in this passage", () => {
    const profile = analyzeAbbreviationProfile("NASA and the FBI met at the lab.");
    expect(profile.undeclaredForms.sort()).toEqual(["FBI", "NASA", "lab"]);
    expect(profile.declaredShare).toBe(0);
    expect(DECLARATION_STATUSES).toContain("undeclared-in-passage");
  });

  it("does not claim a parenthetical that lines up with nothing", () => {
    expect(findExpansionDeclarations("NASA (founded in 1958) launched it."))
      .toEqual([]);
    expect(findExpansionDeclarations("He left early (NASA).")).toEqual([]);
  });

  it("records a writer-coined expansion as their own, not an error", () => {
    const declarations = findExpansionDeclarations(
      "The Void Lantern Project (VLP) lit the harbor.",
    );
    expect(declarations).toHaveLength(1);
    expect(declarations[0].relation).toBe("not-in-catalog");
    expect(declarations[0].matchedExpansionId).toBeNull();
    expect(declarations[0].initialsLineUp).toBe(true);
    expect(DECLARATION_PATTERNS).toContain(declarations[0].pattern);
  });
});

describe("ambiguity", () => {
  it("keeps every candidate open when no cues lean", () => {
    const ambiguities = abbreviationAmbiguities("The PC sat there.");
    expect(ambiguities).toHaveLength(1);
    expect(ambiguities[0].expansions.length).toBeGreaterThanOrEqual(3);
    expect(ambiguities[0].leaningExpansionId).toBeNull();
    expect(ambiguities[0].source).toBe("open");
  });

  it("leans on nearby cue words without closing the candidates", () => {
    const ambiguities = abbreviationAmbiguities(
      "Her PC gaming desktop and keyboard glowed. The PC hummed.",
    );
    expect(ambiguities[0].leaningExpansionId).toBe("personal-computer");
    expect(ambiguities[0].source).toBe("cue-words");
    expect(ambiguities[0].expansions.length).toBeGreaterThanOrEqual(3);
    expect(ambiguities[0].cueCounts["personal-computer"]).toBeGreaterThan(0);
  });

  it("separates vet the clinic from vet the service record by cues", () => {
    const clinic = abbreviationAmbiguities("The vet checked the dog and cat.");
    expect(clinic[0].leaningExpansionId).toBe("veterinarian");
    const service = abbreviationAmbiguities(
      "The vet who served in the army told war stories.",
    );
    expect(service[0].leaningExpansionId).toBe("veteran");
  });

  it("lets caller knowledge lean, recorded as the caller's", () => {
    const ambiguities = abbreviationAmbiguities("The PC sat there.", {
      knownExpansions: { pc: "police constable" },
    });
    expect(ambiguities[0].leaningExpansionId).toBe("police-constable");
    expect(ambiguities[0].source).toBe("caller-knowledge");
  });

  it("counts ambiguous occurrences in the profile", () => {
    const profile = analyzeAbbreviationProfile("Dr. Lee drove down Elm Dr. to the clinic.");
    expect(profile.ambiguousForms).toContain("Dr.");
    expect(profile.ambiguousOccurrences).toBe(2);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted rows and drops malformed ones", () => {
    const clean = sanitizeAbbreviationLexicon([
      { form: "VLP", expansion: "Void Lantern Project", kind: "acronym" },
      { form: "", expansion: "nothing" },
      { form: "VLP", expansion: "duplicate row" },
      "junk",
      { form: "zine", expansion: "magazine", kind: "clipping", register: "informal" },
      { form: "QQ", expansion: "queued questions", kind: "bogus", register: "bogus" },
    ]);
    expect(clean.map((e) => e.form)).toEqual(["VLP", "zine", "QQ"]);
    expect(clean[2].kind).toBe("abbreviation");
    expect(clean[2].register).toBe("neutral");
    expect(sanitizeAbbreviationLexicon("nope")).toEqual([]);
    expect(sanitizeAbbreviationLexicon(null)).toEqual([]);
  });

  it("wins over the catalog form for form", () => {
    const occurrences = findAbbreviationForms("The lab glowed.", {
      lexicon: [{
        form: "lab", expansion: "lantern archive building",
        kind: "acronym", register: "formal", domain: "general",
      }],
    });
    expect(occurrences[0].kind).toBe("acronym");
    expect(occurrences[0].expansions[0].text).toBe("lantern archive building");
    expect(occurrences[0].register).toBe("formal");
  });

  it("recognizes a declared caller form as caller-lexicon relation", () => {
    const declarations = findExpansionDeclarations(
      "The Void Lantern Project (VLP) lit the harbor.",
      { lexicon: [{
        form: "VLP", expansion: "Void Lantern Project",
        kind: "acronym", register: "neutral", domain: "general",
      }] },
    );
    expect(declarations[0].relation).toBe("caller-lexicon");
    expect(declarations[0].matchedExpansionId).toBe("void-lantern-project");
  });
});

describe("passage profile", () => {
  it("counts kinds, registers, punctuation, and density", () => {
    const text =
      "NASA met the FBI at the lab. Dr. Lee said lol and checked the U.S. map approx. twice.";
    const profile = analyzeAbbreviationProfile(text);
    expect(profile.totalOccurrences).toBe(7);
    expect(profile.distinctForms).toBe(7);
    expect(profile.densityPer100Words).toBeCloseTo(
      (7 / profile.totalWords) * 100, 5,
    );
    const kind = (v: string) => profile.byKind.find((r) => r.value === v)?.count;
    expect(kind("acronym")).toBe(1);
    expect(kind("initialism")).toBe(3);
    expect(kind("clipping")).toBe(1);
    expect(kind("abbreviation")).toBe(2);
    expect(profile.byPunctuation.find((r) => r.value === "dotted")?.count)
      .toBeGreaterThanOrEqual(3);
    expect(profile.smallSample).toBe(true);
    expect(profile.notes.some((n) => n.includes("Small sample"))).toBe(true);
    expect(profile.notes.some((n) => n.includes("Registers present"))).toBe(true);
  });

  it("handles empty and form-free passages honestly", () => {
    const empty = analyzeAbbreviationProfile("");
    expect(empty.totalWords).toBe(0);
    expect(empty.densityPer100Words).toBeNull();
    expect(empty.declaredShare).toBeNull();
    const plain = analyzeAbbreviationProfile(
      "The quiet harbor held its breath while gulls circled over still water and nobody hurried anywhere at all that morning.",
    );
    expect(plain.totalOccurrences).toBe(0);
    expect(plain.notes.some((n) => n.includes("No shortened forms"))).toBe(true);
  });

  it("warns when all-caps emphasis clouds the candidates", () => {
    const profile = analyzeAbbreviationProfile(
      "STOP THAT NOISE RIGHT NOW PLEASE EVERYONE LISTEN TO ME",
    );
    expect(profile.unknownCandidateOccurrences).toBeGreaterThan(0);
    expect(profile.notes.some((n) => n.includes("all-caps"))).toBe(true);
  });

  it("caps evidence and words, reporting truncation", () => {
    const text = Array.from({ length: 30 }, () => "NASA").join(" ");
    const capped = analyzeAbbreviationProfile(text, { maxEvidence: 5 });
    expect(capped.evidence).toHaveLength(5);
    expect(capped.totalOccurrences).toBe(30);
    const truncated = analyzeAbbreviationProfile(text, { maxWords: 10 });
    expect(truncated.truncated).toBe(true);
    expect(truncated.totalWords).toBe(10);
    expect(truncated.notes.some((n) => n.includes("capped"))).toBe(true);
  });

  it("counts said-both-ways occurrences separately", () => {
    const profile = analyzeAbbreviationProfile("Check the FAQ and send it ASAP.");
    expect(profile.saidBothWaysOccurrences).toBe(2);
  });
});

describe("comparison and segments", () => {
  it("compares two textures without grading either", () => {
    const comparison = compareAbbreviationTexts(
      "NASA and the FBI met at the lab lol.",
      "The National Aeronautics and Space Administration (NASA) met Dr. Lee.",
    );
    expect(comparison.formsInBoth).toContain("NASA");
    expect(comparison.formsOnlyInA).toContain("FBI");
    expect(comparison.formsOnlyInB).toContain("Dr.");
    expect(comparison.declaredShareDelta).toBeGreaterThan(0);
    expect(comparison.kindDeltas.length).toBeGreaterThan(0);
  });

  it("tracks form arrivals and departures across segments", () => {
    const result = analyzeAbbreviationSegments([
      { label: "ch1", text: "NASA met the FBI at the lab." },
      { label: "ch2", text: "NASA met Dr. Lee at the gym." },
      { label: "ch3", text: "The harbor was quiet all morning long." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual(["ch1", "ch2", "ch3"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].newForms).toContain("Dr.");
    expect(result.shifts[0].droppedForms).toContain("FBI");
    expect(result.shifts[1].droppedForms).toContain("NASA");
  });

  it("sanitizes segment input", () => {
    expect(sanitizeAbbreviationSegments([
      { label: " a ", text: "NASA" },
      { label: "", text: "x" },
      { text: "no label" },
      42,
    ])).toEqual([{ label: "a", text: "NASA" }]);
    expect(sanitizeAbbreviationSegments("nope")).toEqual([]);
  });
});

describe("descriptions stay descriptive", () => {
  it("describes an entry with expansions and register note", () => {
    const text = describeAbbreviationEntry(abbreviationCatalogEntry("PC")!);
    expect(text).toContain("personal computer");
    expect(text).toContain("police constable");
    const lab = describeAbbreviationEntry(abbreviationCatalogEntry("lab")!);
    expect(lab).toContain("laboratory");
    expect(lab).toContain("back");
  });

  it("describes occurrences, candidates, and open ambiguity", () => {
    const [pc] = findAbbreviationForms("The PC sat there.");
    const pcText = describeAbbreviationOccurrence(pc);
    expect(pcText).toContain("candidates stay open");
    const [vlp] = findAbbreviationForms("The VLP glowed.");
    expect(describeAbbreviationOccurrence(vlp)).toContain("candidate");
    const [nasa] = findAbbreviationForms(
      "The National Aeronautics and Space Administration (NASA) launched. NASA cheered.",
    ).slice(1);
    expect(describeAbbreviationOccurrence(nasa))
      .toContain("spelled out earlier");
  });

  it("produces no verdict or replacement language in notes", () => {
    const profile = analyzeAbbreviationProfile(
      "NASA lol the PC at the U.S. lab approx. Dr. Lee ASAP VLP.",
    );
    const banned = /\b(should|must|avoid|too many|unprofessional|incorrect|wrong|better|replace|instead use)\b/i;
    for (const note of profile.notes) {
      expect(note, note).not.toMatch(banned);
    }
    for (const item of ABBREVIATION_CATALOG) {
      expect(item.registerNote, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i,
      );
    }
  });
});
