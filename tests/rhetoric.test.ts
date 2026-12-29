// Rhetoric / figures analyzer tests (wave 5, lane 4; expanded
// wave 11, lane 8 to twenty figures).
// Fixtures are hand-checked clause by clause: successive-clause
// anaphora, skeleton parallelism (observed vs candidate), antithesis
// markers, exactly-three tricolons, rhetorical-question candidates,
// the wave 11 repetition/arrangement schemes and meaning-turning
// tropes (each with a guard fixture that must stay unflagged), and
// the five canons as checklist data. The descriptive rule is
// asserted mechanically: no graded keys anywhere in the output, no
// error language in any copy, and candidate figures stay candidates.
import { describe, expect, it } from "vitest";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";
import {
  ANTITHESIS_CONTRAST_PAIRS,
  CANON_CHECKLIST_ITEMS,
  FIVE_CANONS,
  LITOTES_PHRASES,
  OXYMORON_PHRASES,
  PERSONIFICATION_BODY_WORDS,
  PERSONIFICATION_HUMAN_VERBS,
  PERSONIFICATION_SUBJECTS,
  RHETORIC_FIGURES,
  RHETORIC_FIGURE_IDS,
  analyzeRhetoric,
  createCanonChecklist,
  detectAnadiplosis,
  detectAntimetabole,
  detectAntithesisMarkers,
  detectAposiopesis,
  detectApostrophe,
  detectAsyndeton,
  detectEpanalepsis,
  detectEpizeuxis,
  detectHyperbaton,
  detectLitotes,
  detectOxymoron,
  detectParallelism,
  detectPersonification,
  detectPolysyndeton,
  detectRhetoricalAnaphora,
  detectRhetoricalEpistrophe,
  detectRhetoricalQuestions,
  detectSimile,
  detectSymploce,
  detectTricolon,
  getRhetoricCanon,
  getRhetoricFigure,
  normalizeRhetoricWord,
  splitRhetoricalClauses,
  toggleCanonChecklistItem,
} from "../src/engine/rhetoric";

describe("figure catalog", () => {
  it("carries the twenty figures with detection rules and limits stated", () => {
    expect(RHETORIC_FIGURE_IDS).toEqual([
      "anaphora",
      "parallelism",
      "antithesis",
      "tricolon",
      "rhetorical-question",
      "epistrophe",
      "symploce",
      "anadiplosis",
      "epanalepsis",
      "epizeuxis",
      "antimetabole",
      "polysyndeton",
      "asyndeton",
      "hyperbaton",
      "apostrophe",
      "simile",
      "personification",
      "litotes",
      "oxymoron",
      "aposiopesis",
    ]);
    expect(RHETORIC_FIGURES).toHaveLength(20);
    for (const entry of RHETORIC_FIGURES) {
      expect(entry.definition.length).toBeGreaterThan(20);
      expect(entry.effect.length).toBeGreaterThan(20);
      expect(entry.detection.length).toBeGreaterThan(20);
      expect(entry.limits.length).toBeGreaterThan(20);
      expect(entry.example.length).toBeGreaterThan(10);
      expect(["original", "public-domain-facts", "open-license"]).toContain(
        entry.provenance.licenseLane,
      );
      expect(getRhetoricFigure(entry.id)).toBe(entry);
    }
    // Zeugma stays out: one verb governing unlike objects is meaning
    // with no honest spelling marker, so the catalog does not claim it.
    expect(getRhetoricFigure("zeugma")).toBeNull();
  });

  it("every catalog example triggers its own figure", () => {
    for (const entry of RHETORIC_FIGURES) {
      const analysis = analyzeRhetoric(entry.example);
      expect(analysis.counts[entry.id], entry.id).toBeGreaterThanOrEqual(1);
    }
  });

  it("wave 11 marker tables hold no duplicates", () => {
    for (const table of [
      PERSONIFICATION_SUBJECTS,
      PERSONIFICATION_HUMAN_VERBS,
      PERSONIFICATION_BODY_WORDS,
      LITOTES_PHRASES,
      OXYMORON_PHRASES,
    ]) {
      expect(new Set(table).size).toBe(table.length);
      expect(table.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("contrast pair table holds content-word pairs, no duplicates", () => {
    const seen = new Set<string>();
    for (const [a, b] of ANTITHESIS_CONTRAST_PAIRS) {
      expect(a).not.toBe(b);
      const key = [a, b].sort().join("/");
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
    expect(ANTITHESIS_CONTRAST_PAIRS.length).toBeGreaterThanOrEqual(40);
  });
});

describe("clause splitting", () => {
  it("segments on punctuation, keeps line indexes across blanks and headers", () => {
    const clauses = splitRhetoricalClauses([
      "[Hook]",
      "We came hungry, we came honest.",
      "",
      "Who counts the rain?",
    ]);
    expect(clauses.map((c) => c.text)).toEqual([
      "We came hungry",
      "we came honest",
      "Who counts the rain",
    ]);
    expect(clauses.map((c) => c.lineIndex)).toEqual([1, 1, 3]);
    expect(clauses.map((c) => c.separatorAfter)).toEqual([",", ".", "?"]);
    expect(clauses[2].isQuestion).toBe(true);
    expect(clauses[0].isQuestion).toBe(false);
  });

  it("abbreviations do not split, curly apostrophes and possessives normalize", () => {
    const clauses = splitRhetoricalClauses("Mr. Hart kept the river’s promise.");
    expect(clauses).toHaveLength(1);
    expect(clauses[0].normalizedWords).toEqual([
      "mr",
      "hart",
      "kept",
      "the",
      "river",
      "promise",
    ]);
    expect(normalizeRhetoricWord("River’s")).toBe("river");
  });
});

describe("anaphora", () => {
  it("repeated opening across successive lines, longest shared phrase reported", () => {
    const hits = detectRhetoricalAnaphora([
      "We carried water.",
      "We carried fire.",
      "We carried home.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].figure).toBe("anaphora");
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].lines).toEqual([0, 1, 2]);
    expect(hits[0].markers.join(" ")).toMatch(/repeated opening “we carried”/);
    expect(hits[0].evidence).toEqual([
      "We carried water",
      "We carried fire",
      "We carried home",
    ]);
  });

  it("comma clauses inside one line count as successive clauses", () => {
    const hits = detectRhetoricalAnaphora(
      "we came hungry, we came honest, we came home",
    );
    expect(hits).toHaveLength(1);
    expect(hits[0].lines).toEqual([0]);
    expect(hits[0].clauseIndexes).toEqual([0, 1, 2]);
  });

  it("a bare article opening needs three in a row to be reported", () => {
    expect(
      detectRhetoricalAnaphora(["The road was long.", "The night was cold."]),
    ).toEqual([]);
    const three = detectRhetoricalAnaphora([
      "The road was long.",
      "The night was cold.",
      "The gate was shut.",
    ]);
    expect(three).toHaveLength(1);
    expect(three[0].markers.join(" ")).toMatch(/repeated opening “the”/);
  });

  it("blank lines and headers break succession; refrains are not anaphora here", () => {
    expect(
      detectRhetoricalAnaphora(["We rise.", "", "We fall."]),
    ).toEqual([]);
    expect(
      detectRhetoricalAnaphora(["We rise.", "[Verse]", "We fall."]),
    ).toEqual([]);
    // Returning after other lines is the prosody analyzer's refrain
    // reading, not this module's successive-clause shape.
    expect(
      detectRhetoricalAnaphora([
        "We rise again.",
        "The road keeps every promise it made.",
        "We rise again.",
      ]),
    ).toEqual([]);
  });

  it("full repetition is named as the refrain shape", () => {
    const hits = detectRhetoricalAnaphora(["Hold the line.", "Hold the line."]);
    expect(hits).toHaveLength(1);
    expect(hits[0].markers.join(" ")).toMatch(/repeat in full/);
  });
});

describe("parallelism", () => {
  it("shared frame with position anchors is observed", () => {
    const hits = detectParallelism([
      "She opened the gate for the morning.",
      "She closed the gate for the night.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].markers.join(" ")).toMatch(/same words at the same positions/);
    expect(hits[0].markers.join(" ")).toMatch(/gate/);
  });

  it("skeleton-only match is a candidate, with the skeleton shown", () => {
    const hits = detectParallelism([
      "She opened the door quietly.",
      "He closed the window slowly.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].markers.join(" ")).toMatch(
      /matching function-word skeleton \(pronoun content-ed article content content-ly\)/,
    );
    expect(hits[0].description).toMatch(/candidate/);
  });

  it("ordinary unlike sentences are not parallel", () => {
    expect(
      detectParallelism([
        "The cat slept.",
        "Yesterday we drove across three counties to visit my aunt.",
      ]),
    ).toEqual([]);
    expect(
      detectParallelism([
        "She sells seashells by the shore.",
        "Yesterday morning felt strangely quiet everywhere.",
      ]),
    ).toEqual([]);
  });

  it("a run of three parallel clauses is one hit, not overlapping pairs", () => {
    const hits = detectParallelism([
      "We carried water home.",
      "We carried fire home.",
      "We carried bread home.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].clauseIndexes).toEqual([0, 1, 2]);
  });
});

describe("antithesis markers", () => {
  it("contrast pair inside one clause, always a candidate", () => {
    const hits = detectAntithesisMarkers("We asked for light and learned the dark by name.");
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].markers.join(" ")).toMatch(/contrast pair “light \/ dark” in one clause/);
    expect(hits[0].description).toMatch(/writer's reading/);
  });

  it("contrast pair across successive clauses, with plural variants matched", () => {
    const across = detectAntithesisMarkers([
      "We rise in the morning.",
      "We fall by the evening.",
    ]);
    expect(across).toHaveLength(1);
    expect(across[0].lines).toEqual([0, 1]);
    expect(across[0].markers.join(" ")).toMatch(/rise \/ fall/);

    const variants = detectAntithesisMarkers(
      "The truths we tell and the lies we keep.",
    );
    expect(variants).toHaveLength(1);
    expect(variants[0].markers.join(" ")).toMatch(/truth \/ lie/);
  });

  it("contrast constructions: not/but, either/or, neither/nor, versus", () => {
    const notBut = detectAntithesisMarkers("Not by force, but by faith we crossed.");
    expect(notBut).toHaveLength(1);
    expect(notBut[0].markers.join(" ")).toMatch(/“not … but …” construction/);
    expect(notBut[0].evidence).toEqual(["Not by force", "but by faith we crossed"]);

    expect(
      detectAntithesisMarkers("Either we mend the roof or we move the beds.")[0]
        .markers.join(" "),
    ).toMatch(/either … or/);
    expect(
      detectAntithesisMarkers("Neither the road nor the river asked our names.")[0]
        .markers.join(" "),
    ).toMatch(/neither … nor/);
    expect(
      detectAntithesisMarkers("It was the town versus the tide that winter.")[0]
        .markers.join(" "),
    ).toMatch(/versus/);
  });

  it("negation flip across a shared frame", () => {
    const hits = detectAntithesisMarkers([
      "I came to listen tonight.",
      "I did not come to lecture.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].markers.join(" ")).toMatch(/negation flip/);
  });

  it("a plain 'but' with no contrast markers is not flagged", () => {
    expect(detectAntithesisMarkers("I tried, but the road was closed.")).toEqual([]);
    expect(
      detectAntithesisMarkers("The kettle boiled and the toast browned."),
    ).toEqual([]);
  });
});

describe("tricolon", () => {
  it("closing list with a lead-in: first member read from the segment's end", () => {
    const hits = detectTricolon("She brought patience, courage, and a spare key.");
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].memberCount).toBe(3);
    expect(hits[0].evidence).toEqual(["patience", "courage", "a spare key"]);
    expect(hits[0].memberWordCounts).toEqual([1, 1, 3]);
    expect(hits[0].lengthPattern).toBe("ascending");
    expect(hits[0].markers.join(" ")).toMatch(/three-item list closing with “and”/);
    expect(hits[0].markers.join(" ")).toMatch(/lead-in/);
  });

  it("bare three-item list, even members", () => {
    const hits = detectTricolon("faith, hope, and love");
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toEqual(["faith", "hope", "love"]);
    expect(hits[0].memberWordCounts).toEqual([1, 1, 1]);
    expect(hits[0].lengthPattern).toBe("even");
  });

  it("comma series of clauses closing with 'and'", () => {
    const hits = detectTricolon("We rise, we fall, and we rise again.");
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toEqual(["We rise", "we fall", "we rise again"]);
    expect(hits[0].memberWordCounts).toEqual([2, 2, 3]);
    expect(hits[0].lengthPattern).toBe("ascending");
  });

  it("three same-opening clauses of growing length", () => {
    const hits = detectTricolon([
      "We rise.",
      "We fall down.",
      "We get up again tonight.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].memberWordCounts).toEqual([2, 3, 5]);
    expect(hits[0].lengthPattern).toBe("ascending");
    expect(hits[0].markers.join(" ")).toMatch(/opening on “we”/);
  });

  it("three one-word members are a candidate bare-list shape", () => {
    const hits = detectTricolon(["patience", "courage", "kindness"]);
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].memberWordCounts).toEqual([1, 1, 1]);
  });

  it("a list without a closing conjunction is a candidate", () => {
    const hits = detectTricolon(
      "patience for the road, courage for the climb, kindness",
    );
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].memberWordCounts).toEqual([4, 4, 1]);
    expect(hits[0].lengthPattern).toBe("descending");
  });

  it("four members are not trimmed down to a tricolon", () => {
    expect(
      detectTricolon([
        "We carried water home.",
        "We carried fire home.",
        "We carried bread home.",
        "We carried salt home.",
      ]),
    ).toEqual([]);
    expect(
      detectTricolon("patience, courage, kindness, and a spare key"),
    ).toEqual([]);
  });
});

describe("rhetorical-question candidates", () => {
  it("a plain information question is counted, not flagged", () => {
    expect(detectRhetoricalQuestions("What time does the train leave?")).toEqual([]);
    const analysis = analyzeRhetoric("What time does the train leave?");
    expect(analysis.summary.questionCount).toBe(1);
    expect(analysis.counts["rhetorical-question"]).toBe(0);
    expect(analysis.notes.join(" ")).toMatch(/none carried rhetorical markers/);
  });

  it("negative interrogative and set phrases are candidates", () => {
    const negative = detectRhetoricalQuestions("Isn't it time we left?");
    expect(negative).toHaveLength(1);
    expect(negative[0].certainty).toBe("candidate");
    expect(negative[0].markers.join(" ")).toMatch(/negative interrogative/);

    const phrase = detectRhetoricalQuestions("Who cares about the rain?");
    expect(phrase).toHaveLength(1);
    expect(phrase[0].markers.join(" ")).toMatch(/set phrase “who cares …\?”/);
  });

  it("tag question evidence carries the statement it tags", () => {
    const hits = detectRhetoricalQuestions("We made it home, right?");
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toEqual(["We made it home", "right"]);
    expect(hits[0].markers.join(" ")).toMatch(/tag question/);
  });

  it("a question series is one hit covering the run", () => {
    const hits = detectRhetoricalQuestions([
      "Where were you?",
      "What did you see?",
      "Who told you to run?",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].clauseIndexes).toEqual([0, 1, 2]);
    expect(hits[0].markers.join(" ")).toMatch(/question series \(3 questions/);
  });

  it("a self-answered question includes the answer-shaped clause", () => {
    const hits = detectRhetoricalQuestions(["Who will save us?", "Nobody."]);
    expect(hits).toHaveLength(1);
    expect(hits[0].evidence).toEqual(["Who will save us", "Nobody"]);
    expect(hits[0].markers.join(" ")).toMatch(/answers in answer-shaped words/);
  });

  it("without a question mark there is no question to read", () => {
    expect(detectRhetoricalQuestions("Who cares about the rain")).toEqual([]);
  });
});

describe("wave 11 repetition schemes", () => {
  it("epistrophe: repeated ending, longest shared phrase reported", () => {
    const hits = detectRhetoricalEpistrophe([
      "We carried water home.",
      "She carried fire home.",
      "They carried bread home.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].markers.join(" ")).toMatch(/repeated ending “home” across 3/);
    const phrase = detectRhetoricalEpistrophe([
      "We sang in the morning.",
      "She danced in the morning.",
    ]);
    expect(phrase).toHaveLength(1);
    expect(phrase[0].markers.join(" ")).toMatch(/“in the morning”/);
  });

  it("epistrophe guard: bare function-word ending needs three in a row", () => {
    expect(
      detectRhetoricalEpistrophe(["We walked to it.", "She ran to it."]),
    ).toEqual([]);
    expect(
      detectRhetoricalEpistrophe([
        "We walked to it.",
        "She ran to it.",
        "They sang to it.",
      ]),
    ).toHaveLength(1);
    // One-word clauses repeating are not an ending shape.
    expect(detectRhetoricalEpistrophe(["home.", "home."])).toEqual([]);
  });

  it("symploce: shared opening and ending with a changing middle", () => {
    const hits = detectSymploce([
      "We carried water home.",
      "We carried fire home.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].markers.join(" ")).toMatch(/shared opening “we carried”/);
    expect(hits[0].markers.join(" ")).toMatch(/shared ending “home”/);
  });

  it("symploce guards: full repetition and one-ended frames are not symploce", () => {
    expect(
      detectSymploce(["We carried water home.", "We carried water home."]),
    ).toEqual([]);
    expect(
      detectSymploce(["We carried water home.", "We carried fire north."]),
    ).toEqual([]);
    expect(
      detectSymploce(["We carried water home.", "She carried fire home."]),
    ).toEqual([]);
  });

  it("anadiplosis: ending word opens the next clause, chains merge", () => {
    const hits = detectAnadiplosis([
      "Fear leads to anger.",
      "Anger leads to haste.",
      "Haste leads home.",
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].clauseIndexes).toEqual([0, 1, 2]);
    expect(hits[0].markers.join(" ")).toMatch(/“anger” ends one clause/);
    expect(hits[0].markers.join(" ")).toMatch(/“haste” ends one clause/);
  });

  it("anadiplosis guards: function-word handovers and breaks do not count", () => {
    expect(
      detectAnadiplosis(["We walked to it.", "It was already late."]),
    ).toEqual([]);
    expect(
      detectAnadiplosis(["Fear leads to anger.", "", "Anger leads home."]),
    ).toEqual([]);
    expect(
      detectAnadiplosis(["The road remembers home.", "The gate remembers home."]),
    ).toEqual([]);
  });

  it("epanalepsis: a clause ends where it began", () => {
    const hits = detectEpanalepsis("Home is wherever the road remembers home.");
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("observed");
    expect(hits[0].markers.join(" ")).toMatch(/opens and ends on “home”/);
    expect(detectEpanalepsis("Home is where the heart stays.")).toEqual([]);
    expect(detectEpanalepsis("The road was long and winding.")).toEqual([]);
    // A two-word frame counts too: "the road … the road".
    expect(
      detectEpanalepsis("The road was long and the road")[0].markers.join(" "),
    ).toMatch(/opens and ends on “the road”/);
  });

  it("epizeuxis: immediate word and phrase repetition", () => {
    const word = detectEpizeuxis("Alone, alone, alone, the house kept counsel.");
    expect(word).toHaveLength(1);
    expect(word[0].certainty).toBe("observed");
    expect(word[0].markers.join(" ")).toMatch(/“alone” repeated 3 times/);

    const phrase = detectEpizeuxis("Hold on, hold on, the gate is opening.");
    expect(phrase).toHaveLength(1);
    expect(phrase[0].markers.join(" ")).toMatch(/“hold on” repeated immediately/);

    const kept = detectEpizeuxis("No, no, no, that road is closed.");
    expect(kept).toHaveLength(1);
    expect(kept[0].markers.join(" ")).toMatch(/“no” repeated 3 times/);
  });

  it("epizeuxis guard: bare function-word doubles are left unreported", () => {
    expect(detectEpizeuxis("She had had enough of the road.")).toEqual([]);
    expect(detectEpizeuxis("The the gate was shut.")).toEqual([]);
  });
});

describe("wave 11 arrangement schemes", () => {
  it("antimetabole: content words return in reverse order, candidate", () => {
    const hits = detectAntimetabole(
      "We shape our tools, and our tools shape us.",
    );
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].markers.join(" ")).toMatch(
      /“shape … tools” returns as “tools … shape”/,
    );
  });

  it("antimetabole guards: same order and full repetition do not count", () => {
    expect(
      detectAntimetabole(["We shape our tools daily.", "We shape our tools daily."]),
    ).toEqual([]);
    expect(
      detectAntimetabole([
        "The dog chased the ball.",
        "The ball rolled under the gate.",
      ]),
    ).toEqual([]);
  });

  it("polysyndeton: conjunction between every member", () => {
    const many = detectPolysyndeton(
      "She packed bread and salt and twine and the good knife.",
    );
    expect(many).toHaveLength(1);
    expect(many[0].certainty).toBe("observed");
    expect(many[0].markers.join(" ")).toMatch(/“and” 3 times in one line/);

    const shortList = detectPolysyndeton("faith and hope and love");
    expect(shortList).toHaveLength(1);
    expect(shortList[0].markers.join(" ")).toMatch(/between every member/);

    const openings = detectPolysyndeton([
      "And the road rose.",
      "And the river bent.",
      "And the gate opened.",
    ]);
    expect(openings).toHaveLength(1);
    expect(openings[0].markers.join(" ")).toMatch(
      /3 successive clauses opening on “and”/,
    );
  });

  it("polysyndeton guard: ordinary sentence conjunctions are not flagged", () => {
    expect(
      detectPolysyndeton("Maria bought a ticket and found her seat near the window."),
    ).toEqual([]);
    expect(
      detectPolysyndeton(
        "Maria bought a ticket and found her seat and sat by the window.",
      ),
    ).toEqual([]);
  });

  it("asyndeton: comma series with no conjunction, candidate", () => {
    const hits = detectAsyndeton("I came, I saw, I kept the receipt.");
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].markers.join(" ")).toMatch(/3 comma-separated members/);
    expect(hits[0].description).toMatch(/candidate/);
  });

  it("asyndeton guards: a conjunction or uneven segments end the shape", () => {
    expect(detectAsyndeton("I came, I saw, and I conquered.")).toEqual([]);
    expect(
      detectAsyndeton(
        "Yesterday morning, after the long drive across three counties, we finally arrived at the harbor town.",
      ),
    ).toEqual([]);
    expect(detectAsyndeton("We came hungry, we came honest.")).toEqual([]);
  });

  it("hyperbaton: inversion, fronted phrase, fronted demonstrative", () => {
    const inversion = detectHyperbaton("Never did she look back.");
    expect(inversion).toHaveLength(1);
    expect(inversion[0].certainty).toBe("candidate");
    expect(inversion[0].markers.join(" ")).toMatch(/inversion after “never”/);

    const only = detectHyperbaton("Only then did we understand the road.");
    expect(only).toHaveLength(1);
    expect(only[0].markers.join(" ")).toMatch(/inversion after “only then”/);

    const fronted = detectHyperbaton("Through the long gate she walked.");
    expect(fronted).toHaveLength(1);
    expect(fronted[0].markers.join(" ")).toMatch(
      /fronted phrase “through the long gate” before the subject “she”/,
    );

    const demonstrative = detectHyperbaton("This I know in my bones.");
    expect(demonstrative).toHaveLength(1);
    expect(demonstrative[0].markers.join(" ")).toMatch(/fronted “this”/);
  });

  it("hyperbaton guards: ordinary order and time fronting are not flagged", () => {
    expect(detectHyperbaton("She walked through the long gate.")).toEqual([]);
    expect(detectHyperbaton("In the morning we left the harbor.")).toEqual([]);
    expect(detectHyperbaton("Never look back at the gate.")).toEqual([]);
  });
});

describe("wave 11 meaning-turning tropes", () => {
  it("apostrophe: vocative O/Oh openings, candidate", () => {
    const hits = detectApostrophe("O night, keep what I told you.");
    expect(hits).toHaveLength(1);
    expect(hits[0].certainty).toBe("candidate");
    expect(hits[0].markers.join(" ")).toMatch(/vocative opening “o night …”/);
    expect(detectApostrophe("Oh death, where is thy sting?")).toHaveLength(1);
  });

  it("apostrophe guards: interjections are not address", () => {
    expect(detectApostrophe("Oh, I forgot the keys at home.")).toEqual([]);
    expect(detectApostrophe("Oh my god, the gate was open.")).toEqual([]);
  });

  it("simile: like, as…as, and as-if markers, candidate", () => {
    const like = detectSimile("He moved like a rumor through a sleeping town.");
    expect(like).toHaveLength(1);
    expect(like[0].certainty).toBe("candidate");
    expect(like[0].markers.join(" ")).toMatch(/“like a …” comparison/);

    const asAs = detectSimile("She was as brave as a lion at the gate.");
    expect(asAs).toHaveLength(1);
    expect(asAs[0].markers.join(" ")).toMatch(/“as brave as …” comparison/);

    const asIf = detectSimile("He sang as if the road were listening.");
    expect(asIf).toHaveLength(1);
    expect(asIf[0].markers.join(" ")).toMatch(/“as if …” comparison clause/);
  });

  it("simile guards: the verb like and set idioms are not comparisons", () => {
    expect(detectSimile("I like the rain on the roof.")).toEqual([]);
    expect(detectSimile("As soon as she left, we ate supper.")).toEqual([]);
    expect(detectSimile("We left as well as we could.")).toEqual([]);
  });

  it("personification: non-human subject with human verb or body word", () => {
    const verb = detectPersonification("The wind whispered through the fence.");
    expect(verb).toHaveLength(1);
    expect(verb[0].certainty).toBe("candidate");
    expect(verb[0].markers.join(" ")).toMatch(
      /“wind” with the human action “whispered”/,
    );

    const adverb = detectPersonification("The night quietly watched the harbor.");
    expect(adverb).toHaveLength(1);

    const body = detectPersonification("We heard the river voice at dawn.");
    expect(body).toHaveLength(1);
    expect(body[0].markers.join(" ")).toMatch(/“river” with a body word, “voice”/);
  });

  it("personification guards: literal subjects and human subjects pass", () => {
    expect(detectPersonification("The wind moved the branches.")).toEqual([]);
    expect(detectPersonification("She watched the night from the porch.")).toEqual([]);
  });

  it("litotes: negated contraries and understatement phrases", () => {
    const phrase = detectLitotes("It was not a bad winter, all things considered.");
    expect(phrase).toHaveLength(1);
    expect(phrase[0].certainty).toBe("candidate");
    expect(phrase[0].markers.join(" ")).toMatch(/understatement phrase “not a bad”/);

    const negated = detectLitotes("The result was not uncommon in those years.");
    expect(negated).toHaveLength(1);
    expect(negated[0].markers.join(" ")).toMatch(/“not uncommon”/);

    expect(detectLitotes("It was no small thing to cross that river.")).toHaveLength(1);
  });

  it("litotes guard: plain negation is not understatement", () => {
    expect(detectLitotes("It was not good weather for the crossing.")).toEqual([]);
    expect(detectLitotes("She did not answer the letter.")).toEqual([]);
  });

  it("oxymoron: adjacent contraries and set phrases, candidate", () => {
    const phrase = detectOxymoron("A deafening silence settled over the table.");
    expect(phrase).toHaveLength(1);
    expect(phrase[0].certainty).toBe("candidate");
    expect(phrase[0].markers.join(" ")).toMatch(
      /contradictory phrase “deafening silence”/,
    );

    const adjacent = detectOxymoron("It was a living death, that winter.");
    expect(adjacent).toHaveLength(1);
    expect(adjacent[0].markers.join(" ")).toMatch(/living death/);
  });

  it("oxymoron guard: contraries apart are antithesis territory, not oxymoron", () => {
    expect(
      detectOxymoron("We asked for light and learned the dark by name."),
    ).toEqual([]);
    expect(detectOxymoron("The sweet tea cooled on the porch.")).toEqual([]);
  });

  it("aposiopesis: a line breaking off on ellipsis or dash", () => {
    const dash = detectAposiopesis("If you had seen what I saw on that road —");
    expect(dash).toHaveLength(1);
    expect(dash[0].certainty).toBe("candidate");
    expect(dash[0].markers.join(" ")).toMatch(/breaks off on “—”/);

    expect(detectAposiopesis("I was going to tell you...")).toHaveLength(1);
    expect(detectAposiopesis("I was going to tell you--")).toHaveLength(1);
  });

  it("aposiopesis guards: parenthetical dashes and mid-line ellipses resume", () => {
    expect(
      detectAposiopesis("The road — long and cold — bent toward home."),
    ).toEqual([]);
    expect(detectAposiopesis("Wait... I remember the gate now.")).toEqual([]);
    expect(detectAposiopesis("The road bent toward home.")).toEqual([]);
  });
});

describe("five canons checklist data", () => {
  it("five canons in classical order, each with a working checklist", () => {
    expect(FIVE_CANONS.map((c) => c.id)).toEqual([
      "invention",
      "arrangement",
      "style",
      "memory",
      "delivery",
    ]);
    expect(FIVE_CANONS.map((c) => c.latin)).toEqual([
      "inventio",
      "dispositio",
      "elocutio",
      "memoria",
      "pronuntiatio / actio",
    ]);
    for (const entry of FIVE_CANONS) {
      expect(entry.greek.length).toBeGreaterThan(2);
      expect(entry.purpose.length).toBeGreaterThan(30);
      expect(entry.beyondOratory.length).toBeGreaterThan(30);
      expect(entry.checklist).toHaveLength(4);
      expect(getRhetoricCanon(entry.id)).toBe(entry);
      for (const item of entry.checklist) {
        expect(item.prompt.endsWith("?")).toBe(true);
        expect(item.note.length).toBeGreaterThan(20);
        for (const related of item.relatedFigures) {
          expect(RHETORIC_FIGURE_IDS).toContain(related);
        }
      }
    }
    expect(getRhetoricCanon("pathos")).toBeNull();
    const ids = CANON_CHECKLIST_ITEMS.map((item) => item.id);
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
  });

  it("checklist state: checked ids, unknown ids reported, counts are attention only", () => {
    const state = createCanonChecklist(["style-figures", "delivery-breath", "nope"]);
    expect(state.itemCount).toBe(20);
    expect(state.checkedCount).toBe(2);
    expect(state.unknownCheckedIds).toEqual(["nope"]);
    expect(state.note).toMatch(/not a grade/);
    const style = state.canons.find((c) => c.canonId === "style");
    expect(style?.checkedCount).toBe(1);
    expect(
      style?.items.find((item) => item.id === "style-figures")?.checked,
    ).toBe(true);
  });

  it("toggling is immutable and never mutates the catalog", () => {
    const before = createCanonChecklist(["style-figures"]);
    const after = toggleCanonChecklistItem(before, "style-figures");
    expect(after.checkedCount).toBe(0);
    expect(before.checkedCount).toBe(1);
    const again = toggleCanonChecklistItem(after, "memory-anchors");
    expect(again.checkedCount).toBe(1);
    // Unknown id: state returned unchanged, catalog untouched.
    expect(toggleCanonChecklistItem(again, "nope")).toBe(again);
    for (const item of CANON_CHECKLIST_ITEMS) {
      expect("checked" in item).toBe(false);
    }
  });
});

describe("whole-text analysis", () => {
  const MIXED = [
    "We carried water home.",
    "We carried fire home.",
    "We carried bread home.",
    "Who counts the rain while the roof is leaking?",
    "She brought patience, courage, and a spare key.",
  ];

  it("hits, counts, and figures present agree; hits are ordered by line", () => {
    const analysis = analyzeRhetoric(MIXED);
    expect(analysis.summary.contentLineCount).toBe(5);
    expect(analysis.summary.questionCount).toBe(1);
    expect(analysis.summary.hitCount).toBe(analysis.hits.length);
    for (const id of RHETORIC_FIGURE_IDS) {
      expect(analysis.counts[id]).toBe(analysis.byFigure[id].length);
    }
    expect(analysis.counts.anaphora).toBe(1);
    expect(analysis.counts.epistrophe).toBe(1);
    expect(analysis.counts.symploce).toBe(1);
    expect(analysis.counts.tricolon).toBeGreaterThanOrEqual(1);
    expect(analysis.summary.figuresPresent).toContain("anaphora");
    const firstLines = analysis.hits.map((h) => h.lines[0]);
    expect(firstLines).toEqual([...firstLines].sort((a, b) => a - b));
    expect(analysis.canons).toBe(FIVE_CANONS);
  });

  it("text and lines inputs read the same; lines take precedence", () => {
    const fromText = analyzeRhetoric({ text: MIXED.join("\n") });
    const fromLines = analyzeRhetoric({ lines: MIXED });
    expect(fromText.hits).toEqual(fromLines.hits);
    const precedence = analyzeRhetoric({ lines: MIXED, text: "Nothing here." });
    expect(precedence.summary.contentLineCount).toBe(5);
  });

  it("empty and header-only input yield an honest empty reading", () => {
    for (const input of ["", [], ["[Hook]", ""]]) {
      const analysis = analyzeRhetoric(input);
      expect(analysis.hits).toEqual([]);
      expect(analysis.summary.clauseCount).toBe(0);
      expect(analysis.notes.join(" ")).toMatch(/No text to read/);
      expect(Object.values(analysis.counts)).toEqual(
        RHETORIC_FIGURE_IDS.map(() => 0),
      );
      expect(Object.keys(analysis.counts)).toHaveLength(20);
    }
  });

  it("plain prose is described as plain style, not faulted", () => {
    const analysis = analyzeRhetoric([
      "The train arrived at noon.",
      "Maria bought a ticket and found her seat near the window.",
    ]);
    expect(analysis.hits).toEqual([]);
    expect(analysis.notes.join(" ")).toMatch(/Plain style is a tradition/);
  });

  it("includeCandidates=false leaves only shapes observed on the page", () => {
    const lines = [
      "We carried bread home.",
      "We carried salt home.",
      "We asked for light and learned the dark by name.",
      "Isn't it time we left?",
    ];
    const full = analyzeRhetoric(lines);
    expect(full.counts.antithesis).toBe(1);
    expect(full.counts["rhetorical-question"]).toBe(1);
    expect(full.summary.candidateHitCount).toBeGreaterThanOrEqual(2);

    const observedOnly = analyzeRhetoric({ lines, includeCandidates: false });
    expect(observedOnly.counts.anaphora).toBe(1);
    expect(observedOnly.counts.antithesis).toBe(0);
    expect(observedOnly.counts["rhetorical-question"]).toBe(0);
    expect(
      observedOnly.hits.every((hit) => hit.certainty === "observed"),
    ).toBe(true);
    expect(observedOnly.notes.join(" ")).toMatch(/set aside by the includeCandidates/);
  });

  it("deterministic, and the input array is never mutated", () => {
    const lines = [...MIXED];
    const first = analyzeRhetoric(lines);
    const second = analyzeRhetoric(lines);
    expect(second.hits).toEqual(first.hits);
    expect(lines).toEqual(MIXED);
  });
});

describe("descriptive, not a grade — asserted mechanically", () => {
  function allKeys(value: unknown, into: Set<string>): void {
    if (Array.isArray(value)) {
      value.forEach((entry) => allKeys(entry, into));
    } else if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value)) {
        into.add(key);
        allKeys(entry, into);
      }
    }
  }

  it("no graded keys in analysis, catalog, canons, or checklist state", () => {
    const keys = new Set<string>();
    allKeys(
      analyzeRhetoric([
        "We carried water home.",
        "We carried fire home.",
        "Isn't it time we left?",
      ]),
      keys,
    );
    allKeys(RHETORIC_FIGURES, keys);
    allKeys(createCanonChecklist(["style-figures"]), keys);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys.has(forbidden), `key "${forbidden}"`).toBe(false);
    }
  });

  it("no error language in any copy the module ships", () => {
    const analysis = analyzeRhetoric([
      "We carried water home.",
      "We carried fire home.",
      "We asked for light and learned the dark by name.",
      "Isn't it time we left?",
      "She brought patience, courage, and a spare key.",
    ]);
    const copy = [
      ...RHETORIC_FIGURES.flatMap((f) => [
        f.definition, f.effect, f.detection, f.limits, f.example,
      ]),
      ...FIVE_CANONS.flatMap((c) => [
        c.purpose,
        c.beyondOratory,
        ...c.checklist.flatMap((item) => [item.prompt, item.note]),
      ]),
      ...analysis.hits.flatMap((h) => [h.description, ...h.markers]),
      ...analysis.notes,
      ...analysis.assumptions,
      createCanonChecklist().note,
    ];
    for (const text of copy) {
      expect(errorLanguageIn(text), text).toBeNull();
    }
  });

  it("meaning-turning figures never claim observed certainty", () => {
    const analysis = analyzeRhetoric([
      "We asked for light and learned the dark by name.",
      "Not by force, but by faith we crossed.",
      "Who cares about the rain?",
      "The roof kept leaking through the night.",
      "Where were you?",
      "What did you see?",
    ]);
    const candidateFigures = new Set([
      "antithesis",
      "rhetorical-question",
      "antimetabole",
      "asyndeton",
      "hyperbaton",
      "apostrophe",
      "simile",
      "personification",
      "litotes",
      "oxymoron",
      "aposiopesis",
    ]);
    for (const hit of analysis.hits) {
      if (candidateFigures.has(hit.figure)) {
        expect(hit.certainty, hit.figure).toBe("candidate");
      }
    }
    expect(analysis.counts.antithesis).toBeGreaterThanOrEqual(2);
    expect(analysis.counts["rhetorical-question"]).toBeGreaterThanOrEqual(2);
  });

  it("kitchen sink: all twenty figures present, certainty discipline holds", () => {
    const analysis = analyzeRhetoric([
      "We carried water home.",
      "We carried fire home.",
      "We carried bread home.",
      "Fear leads to anger. Anger leads to haste.",
      "Home is wherever the road remembers home.",
      "Alone, alone, the house kept its own counsel.",
      "She packed bread and salt and twine and the good knife.",
      "I came, I saw, I kept the receipt.",
      "Never did she look back.",
      "O night, keep what I told you.",
      "He moved like a rumor through town.",
      "The wind whispered all night.",
      "It was not bad, that winter.",
      "A deafening silence settled in.",
      "If you had seen that road —",
      "We asked for light and learned the dark by name.",
      "Who cares about the rain?",
    ]);
    expect(analysis.summary.figuresPresent).toEqual([...RHETORIC_FIGURE_IDS]);
    for (const id of RHETORIC_FIGURE_IDS) {
      expect(analysis.counts[id], id).toBeGreaterThanOrEqual(1);
      expect(analysis.counts[id]).toBe(analysis.byFigure[id].length);
    }
    const observedFigures = new Set([
      "anaphora",
      "epistrophe",
      "symploce",
      "anadiplosis",
      "epanalepsis",
      "epizeuxis",
      "polysyndeton",
    ]);
    for (const hit of analysis.hits) {
      if (observedFigures.has(hit.figure)) {
        expect(hit.certainty, hit.figure).toBe("observed");
      }
      expect(errorLanguageIn(hit.description), hit.description).toBeNull();
      for (const marker of hit.markers) {
        expect(errorLanguageIn(marker), marker).toBeNull();
      }
    }
    // Candidates set aside leaves the observed shapes standing.
    const observedOnly = analyzeRhetoric({
      lines: [
        "We carried water home.",
        "We carried fire home.",
        "He moved like a rumor through town.",
        "O night, keep what I told you.",
      ],
      includeCandidates: false,
    });
    expect(observedOnly.counts.simile).toBe(0);
    expect(observedOnly.counts.apostrophe).toBe(0);
    expect(observedOnly.counts.epistrophe).toBe(1);
    expect(
      observedOnly.hits.every((hit) => hit.certainty === "observed"),
    ).toBe(true);
  });
});
