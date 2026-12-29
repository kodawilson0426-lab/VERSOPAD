// Narrative depth analyzer tests (wave 15, lane 4).
// Fixtures are hand-computed: narration and dialogue pronouns are
// counted apart, verb phrases are read as auxiliary-chain shapes
// over the authored lexicon, and ambiguous spellings stay ambiguous.
// The descriptive rule is asserted mechanically: no graded keys and
// no error language anywhere in the output or catalogs.
import { describe, expect, it } from "vitest";
import {
  INTERIORITY_VERBS,
  IRREGULAR_VERBS,
  NARRATIVE_DEPTH_FEATURES,
  PRONOUNS,
  REGULAR_VERBS,
  TEMPORAL_MARKERS,
  analyzeInteriority,
  analyzeNarrativeDepth,
  analyzePointOfView,
  analyzeTenseAspect,
  classifyPronoun,
  getNarrativeDepthFeature,
  normalizeNarrativeWord,
  verbFormsOf,
  type NarrativeDepthInput,
  type VerbPhrase,
} from "../src/engine/narrativeDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const FIXTURE: NarrativeDepthInput = {
  lines: [
    {
      text: "She had been waiting by the door since dawn.",
      section: "Chapter 1",
      voice: "Narrator",
    },
    {
      text: "“I am leaving tomorrow,” she said.",
      section: "Chapter 1",
      voice: "Narrator",
    },
    {
      text: "He did not answer her.",
      section: "Chapter 1",
      voice: "Narrator",
    },
    {
      text: "Tomorrow, of all days, he would come?",
      section: "Chapter 1",
      voice: "Narrator",
    },
    {
      text: "I keep her letter in my coat.",
      section: "Chapter 2",
      voice: "Letter",
    },
    {
      text: "I read it every night and I wonder.",
      section: "Chapter 2",
      voice: "Letter",
    },
    {
      text: "You would know the road if you walked it.",
      section: "Chapter 2",
      voice: "Letter",
    },
    {
      text: "She read the letter twice yesterday.",
      section: "Chapter 2",
      voice: "Narrator",
    },
  ],
  declaredNarrationPerson: "third",
  declaredNarrationTense: "past",
};

function phrasesOf(text: string): VerbPhrase[] {
  return analyzeTenseAspect(text).phrases;
}

function shape(phrase: VerbPhrase): string {
  return `${phrase.headWord}:${phrase.category}:${phrase.aspect}:${phrase.voice}`;
}

describe("point of view", () => {
  it("counts narration and dialogue pronouns apart", () => {
    const pov = analyzePointOfView(FIXTURE);
    expect(pov.writtenLineCount).toBe(8);
    expect(pov.wordCount).toBe(57);
    expect(pov.dialogueWordCount).toBe(4);
    expect(pov.narrationWordCount).toBe(53);
    expect(pov.dialogueShare).toBeCloseTo(4 / 57);
    // The dialogue "I" is first person in dialogue only; the
    // narration around it stays third person.
    expect(pov.dialogue.pronounCount).toBe(1);
    expect(pov.dialogue.leadingSubjectGroups).toEqual(["first"]);
    expect(pov.narration.pronounCount).toBe(15);
    expect(
      pov.narration.groups.map((g) => [g.group, g.count]),
    ).toEqual([
      ["third", 9],
      ["first", 4],
      ["second", 2],
    ]);
    expect(
      pov.narration.persons.map((p) => [p.person, p.count]),
    ).toEqual([
      ["third-feminine", 5],
      ["first-singular", 4],
      ["second", 2],
      ["third-masculine", 2],
      ["third-neuter", 2],
    ]);
    expect(pov.narration.leadingSubjectGroups).toEqual(["third"]);
    // Unambiguous subject pronouns only: she, she, he, he, I, I, I, she.
    expect(pov.narration.subjectPronounCount).toBe(8);
    expect(
      pov.narration.roles.map((r) => [r.role, r.count]),
    ).toEqual([
      ["subject", 8],
      ["subject-or-object", 4],
      ["object-or-possessive", 2],
      ["possessive", 1],
    ]);
    expect(pov.narration.pronounsPer100Words).toBeCloseTo((15 / 53) * 100);
  });

  it("reads the leading narration person per line", () => {
    const pov = analyzePointOfView(FIXTURE);
    expect(pov.lines.map((l) => l.narrationLeadingGroups)).toEqual([
      ["third"], ["third"], ["third"], ["third"],
      ["first"], ["first"], ["second"], ["third"],
    ]);
    expect(pov.lines[1].dialogueLeadingGroups).toEqual(["first"]);
    expect(
      pov.narrationLeadingLineCounts.map((g) => [g.group, g.count]),
    ).toEqual([
      ["third", 5],
      ["first", 2],
      ["second", 1],
    ]);
  });

  it("expands contractions and records variety forms as written", () => {
    const pov = analyzePointOfView(
      "I'm keeping y'all close, and they kept themselves warm.",
    );
    expect(pov.occurrences.map((o) => [o.word, o.person, o.role])).toEqual([
      ["i", "first-singular", "subject"],
      ["y'all", "second", "subject-or-object"],
      ["they", "third-plural", "subject"],
      ["themselves", "third-plural", "reflexive"],
    ]);
    expect(classifyPronoun("Herself")?.person).toBe("third-feminine");
    expect(classifyPronoun("one's")?.group).toBe("indefinite");
    expect(classifyPronoun("banana")).toBeNull();
    expect(normalizeNarrativeWord("  “She,” ")).toBe("she");
  });

  it("carries quote state across lines and reads dash dialogue", () => {
    const pov = analyzePointOfView([
      "“I will wait",
      "until you return,” she said.",
      "— We leave at dawn.",
      "She stayed.",
    ]);
    expect(pov.lines.map((l) => l.dialogueLeadingGroups)).toEqual([
      ["first"], ["second"], ["first"], [],
    ]);
    expect(pov.lines.map((l) => l.narrationLeadingGroups)).toEqual([
      [], ["third"], [], ["third"],
    ]);
    const unclosed = analyzePointOfView("“I never closed this");
    expect(unclosed.dialogue.pronounCount).toBe(1);
    expect(unclosed.notes.join(" ")).toMatch(/unclosed/);
  });
});

describe("tense and aspect", () => {
  it("reads the fixture phrases as auxiliary-chain shapes", () => {
    const tense = analyzeTenseAspect(FIXTURE);
    expect(
      tense.phrases.map((p) => [p.lineIndex, p.text, shape(p), p.inDialogue]),
    ).toEqual([
      [0, "had been waiting", "wait:past:perfect-progressive:active", false],
      [1, "am leaving", "leave:present:progressive:active", true],
      [1, "said", "say:past:simple:active", false],
      [2, "did not answer", "answer:past:simple:active", false],
      [3, "would come", "come:conditional:simple:active", false],
      [4, "keep", "keep:present:simple:active", false],
      [5, "read", "read:ambiguous:simple:active", false],
      [5, "wonder", "wonder:present:simple:active", false],
      [6, "would know", "know:conditional:simple:active", false],
      [6, "walked", "walk:past:simple:active", false],
      [7, "read", "read:past:simple:active", false],
    ]);
    expect(tense.narration.phraseCount).toBe(10);
    expect(tense.narration.finiteCount).toBe(9);
    expect(tense.narration.ambiguousCount).toBe(1);
    expect(tense.narration.negatedCount).toBe(1);
    expect(
      tense.narration.categories.map((c) => [c.category, c.count]),
    ).toEqual([
      ["past", 5],
      ["present", 2],
      ["conditional", 2],
      ["ambiguous", 1],
    ]);
    expect(tense.narration.leadingFiniteCategories).toEqual(["past"]);
    expect(tense.dialogue.leadingFiniteCategories).toEqual(["present"]);
    // "I read" stays ambiguous; "she read" can only be past.
    const ambiguous = tense.phrases.find((p) => p.category === "ambiguous");
    expect(ambiguous?.reasons.join(" ")).toMatch(/spelled alike/);
    const settled = tense.phrases[tense.phrases.length - 1];
    expect(settled.reasons.join(" ")).toMatch(/third-singular subject/);
  });

  it("cross-tabulates narration person and tense by pronoun subject", () => {
    const tense = analyzeTenseAspect(FIXTURE);
    expect(
      tense.narrationPersonTense.map((e) => [e.group, e.category, e.count]),
    ).toEqual([
      ["third", "past", 4],
      ["first", "present", 2],
      ["second", "past", 1],
      ["second", "conditional", 1],
      ["third", "conditional", 1],
    ]);
    expect(tense.headWords[0]).toEqual({ word: "read", count: 2 });
  });

  it("settles contracted would/had and is/has by the following form", () => {
    expect(phrasesOf("She'd gone before dawn.").map(shape)).toEqual([
      "go:past:perfect:active",
    ]);
    expect(phrasesOf("She'd go if she could.").map(shape)).toEqual([
      "go:conditional:simple:active",
      "could:modal:simple:active",
    ]);
    expect(phrasesOf("She's running now.").map(shape)).toEqual([
      "run:present:progressive:active",
    ]);
    const open = phrasesOf("She's gone.");
    expect(open.map(shape)).toEqual(["go:present:ambiguous:unknown"]);
    expect(open[0].reasons.join(" ")).toMatch(/sharing the spelling/);
    expect(phrasesOf("I'm leaving and we'll wait.").map(shape)).toEqual([
      "leave:present:progressive:active",
      "wait:future:simple:active",
    ]);
  });

  it("reads chains: perfect, passive, future, habitual, obligation", () => {
    expect(
      phrasesOf("She will have been waiting for hours.").map(shape),
    ).toEqual(["wait:future:perfect-progressive:active"]);
    expect(phrasesOf("The letter was carried home.").map(shape)).toEqual([
      "carry:past:simple:passive",
    ]);
    expect(phrasesOf("She is going to knock twice.").map(shape)).toEqual([
      "knock:future:simple:active",
    ]);
    expect(phrasesOf("She was going to knock twice.")[0].reasons.join(" "))
      .toMatch(/viewed from a past moment/);
    expect(phrasesOf("We used to walk that road.").map(shape)).toEqual([
      "walk:past:simple:active",
    ]);
    expect(phrasesOf("She had to leave.").map(shape)).toEqual([
      "leave:past:simple:active",
    ]);
    expect(phrasesOf("He got noticed at last.").map(shape)).toEqual([
      "notice:past:simple:passive",
    ]);
    expect(phrasesOf("She might have been seen.").map(shape)).toEqual([
      "see:modal:perfect:passive",
    ]);
  });

  it("reads inverted questions, imperatives, and nonfinite forms", () => {
    const question = phrasesOf("Did she go?");
    expect(question.map(shape)).toEqual(["go:past:simple:active"]);
    expect(question[0].subjectGroup).toBe("third");
    expect(phrasesOf("Was he running?").map(shape)).toEqual([
      "run:past:progressive:active",
    ]);
    expect(phrasesOf("Wait for me.").map(shape)).toEqual([
      "wait:imperative:simple:active",
    ]);
    expect(phrasesOf("Let's go home.").map(shape)).toEqual([
      "go:imperative:simple:active",
    ]);
    expect(
      phrasesOf("She came to see the house, singing.").map(shape),
    ).toEqual([
      "come:past:simple:active",
      "see:nonfinite:simple:active",
      "sing:nonfinite:progressive:active",
    ]);
  });

  it("leaves noun readings of verb spellings unread", () => {
    // "the walk", "her broken heart", "the long road": no phrases.
    expect(phrasesOf("The walk home took the long road.").map(shape))
      .toEqual(["take:past:simple:active"]);
    expect(phrasesOf("Her broken heart stayed quiet.").map(shape)).toEqual([
      "stay:past:simple:active",
    ]);
  });

  it("describes variety auxiliary shapes without assigning a tense", () => {
    const phrases = phrasesOf("She ain't running and y'all ain't seen it.");
    expect(phrases.map(shape)).toEqual([
      "run:ambiguous:progressive:active",
      "see:ambiguous:ambiguous:unknown",
    ]);
    expect(phrases.every((p) => p.negated)).toBe(true);
  });

  it("honors writer-added verbs and excluded words", () => {
    const added = analyzeTenseAspect({
      lines: ["She glimmered and the light unspooled."],
      additionalVerbs: ["glimmer", "unspool"],
    });
    expect(added.phrases.map(shape)).toEqual([
      "glimmer:past:simple:active",
      "unspool:past:simple:active",
    ]);
    const irregular = analyzeTenseAspect({
      lines: ["She forsook the road."],
      additionalVerbForms: { forsake: ["forsook", "forsaken"] },
    });
    expect(irregular.phrases.map(shape)).toEqual([
      "forsake:past:simple:active",
    ]);
    const excluded = analyzeTenseAspect({
      lines: ["She read the letter."],
      excludedWords: ["read"],
    });
    expect(excluded.phrases).toEqual([]);
  });

  it("generates regular forms and lists irregular ones", () => {
    expect(verbFormsOf("walk")).toEqual({
      base: "walk",
      thirdSingular: "walks",
      past: "walked",
      participle: "walked",
      ing: "walking",
      pastSharesBaseSpelling: false,
    });
    expect(verbFormsOf("try").past).toBe("tried");
    expect(verbFormsOf("stop").past).toBe("stopped");
    expect(verbFormsOf("watch").thirdSingular).toBe("watches");
    expect(verbFormsOf("die").ing).toBe("dying");
    expect(verbFormsOf("go")).toMatchObject({ past: "went", participle: "gone" });
    expect(verbFormsOf("read").pastSharesBaseSpelling).toBe(true);
    expect(Object.keys(IRREGULAR_VERBS).length).toBeGreaterThan(100);
    expect(new Set(REGULAR_VERBS).size).toBe(REGULAR_VERBS.length);
  });
});

describe("movement", () => {
  it("tracks person and tense runs, transitions, and returns", () => {
    const analysis = analyzeNarrativeDepth(FIXTURE);
    const { person, tense } = analysis.movement;
    expect(person.sequence).toEqual([
      "third", "third", "third", "third",
      "first", "first", "second", "third",
    ]);
    expect(person.transitions).toHaveLength(3);
    expect(person.runs.map((r) => [r.value, r.length])).toEqual([
      ["third", 4],
      ["first", 2],
    ]);
    expect(person.returns).toEqual([
      {
        value: "third",
        returnCount: 1,
        longestAbsence: 3,
        lineIndices: [0, 1, 2, 3, 7],
      },
    ]);
    expect(tense.sequence).toEqual([
      "past", "past", "past", "conditional",
      "present", "present", null, "past",
    ]);
    expect(tense.transitions).toEqual([
      { fromLineIndex: 2, toLineIndex: 3, from: "past", to: "conditional" },
      { fromLineIndex: 3, toLineIndex: 4, from: "conditional", to: "present" },
    ]);
    expect(tense.returns[0]).toMatchObject({
      value: "past",
      returnCount: 1,
      longestAbsence: 4,
    });
    // Line 7 (index 6) carries conditional and past together.
    expect(analysis.movement.multiTenseLineIndices).toEqual([6]);
  });

  it("profiles sections and voices separately", () => {
    const analysis = analyzeNarrativeDepth(FIXTURE);
    const [chapter1, chapter2] = analysis.movement.sections;
    expect(chapter1.name).toBe("Chapter 1");
    expect(chapter1.lineCount).toBe(4);
    expect(chapter1.narrationLeadingGroups).toEqual(["third"]);
    expect(chapter1.narrationLeadingCategories).toEqual(["past"]);
    expect(chapter2.narrationLeadingGroups).toEqual(["first"]);
    expect(chapter2.narrationLeadingCategories).toEqual(["present", "past"]);
    const voices = analysis.movement.speakerVoices;
    expect(voices.map((v) => v.name)).toEqual(["Narrator", "Letter"]);
    expect(voices[0].lineCount).toBe(5);
    expect(voices[1].narrationLeadingGroups).toEqual(["first"]);
  });

  it("compares against a declared person and tense descriptively", () => {
    const analysis = analyzeNarrativeDepth(FIXTURE);
    expect(analysis.movement.declared).toEqual({
      declaredPerson: "third",
      declaredTense: "past",
      personMatchingLines: 5,
      personOtherLines: 3,
      personUnsettledLines: 0,
      tenseMatchingLines: 4,
      tenseOtherLines: 3,
      tenseUnsettledLines: 1,
    });
    expect(analysis.summary.join("\n")).toMatch(
      /5 lines lead with the declared third person narration and 3 lead otherwise/,
    );
    const undeclared = analyzeNarrativeDepth("She walked home.");
    expect(undeclared.movement.declared).toBeNull();
  });
});

describe("interiority and temporal framing", () => {
  it("reads interiority verbs with their subject person", () => {
    const interiority = analyzeInteriority(FIXTURE);
    expect(
      interiority.hits.map((h) => [h.word, h.kind, h.subjectGroup]),
    ).toEqual([
      ["wonder", "cognition", "first"],
      ["know", "cognition", "second"],
    ]);
    expect(interiority.narrationKinds).toEqual([
      { kind: "cognition", count: 2 },
    ]);
    expect(
      interiority.narrationBySubjectGroup.map((g) => [g.group, g.count]),
    ).toEqual([
      ["first", 1],
      ["second", 1],
    ]);
    expect(interiority.speechVerbCount).toBe(2);
    expect(interiority.speechVerbWords).toEqual([
      { word: "answer", count: 1 },
      { word: "say", count: 1 },
    ]);
  });

  it("flags free-indirect and direct-address candidates with reasons", () => {
    const interiority = analyzeInteriority(FIXTURE);
    expect(interiority.freeIndirectCandidates).toHaveLength(1);
    const candidate = interiority.freeIndirectCandidates[0];
    expect(candidate.lineIndex).toBe(3);
    expect(candidate.reasons).toContain("third-person narration pronouns");
    expect(candidate.reasons).toContain("question mark in the narration");
    expect(candidate.reasons).toContain(
      'proximal deictic "tomorrow" in the narration',
    );
    expect(interiority.directAddressCandidates).toHaveLength(1);
    expect(interiority.directAddressCandidates[0]).toMatchObject({
      lineIndex: 6,
      secondPersonCount: 2,
    });
  });

  it("matches temporal markers longest-first, split by stream", () => {
    const interiority = analyzeInteriority(FIXTURE);
    expect(
      interiority.temporalHits.map((h) => [h.phrase, h.kind, h.inDialogue]),
    ).toEqual([
      ["since", "sequence", false],
      ["tomorrow", "proximal", true],
      ["tomorrow", "proximal", false],
      ["every night", "frequency-or-duration", false],
      ["yesterday", "distal", false],
    ]);
    expect(interiority.temporalKinds).toContainEqual({
      kind: "proximal",
      narrationCount: 1,
      dialogueCount: 1,
    });
    const longest = analyzeInteriority(
      "Years later, she returned the next day.",
    );
    expect(longest.temporalHits.map((h) => h.phrase)).toEqual([
      "years later",
      "the next day",
    ]);
  });

  it("reads narrator intrusion and existential there", () => {
    const interiority = analyzeInteriority([
      "Dear reader, there was a house at the end of the road.",
      "As we shall see, she knew it well.",
    ]);
    expect(interiority.narratorIntrusions.map((h) => h.phrase)).toEqual([
      "dear reader",
      "as we shall see",
    ]);
    expect(interiority.existentialThereCount).toBe(1);
    expect(
      interiority.hits.map((h) => [h.word, h.kind]),
    ).toEqual([
      ["see", "perception"],
      ["know", "cognition"],
    ]);
  });
});

describe("combined analysis", () => {
  it("summarizes descriptively and agrees with the standalone readings", () => {
    const analysis = analyzeNarrativeDepth(FIXTURE);
    expect(analysis.version).toBe("narrative-depth-1");
    const summary = analysis.summary.join("\n");
    expect(summary).toMatch(/8 written lines, 57 words, 4 of them in dialogue/);
    expect(summary).toMatch(/lead with third person \(8 subject pronouns/);
    expect(summary).toMatch(/lead with past \(9 finite of 10 narration phrases\)/);
    expect(summary).toMatch(/leading narration tense changes 2 times/);
    expect(summary).toMatch(/1 free-indirect candidate/);
    expect(analysis.assumptions.join("\n")).toMatch(/ambiguous/);
    expect(analyzePointOfView(FIXTURE)).toEqual(analysis.pointOfView);
    expect(analyzeTenseAspect(FIXTURE)).toEqual(analysis.tenseAspect);
    expect(analyzeInteriority(FIXTURE)).toEqual(analysis.interiority);
  });

  it("accepts a text block and a bare line list alike", () => {
    const text = "She walked home.\n“I am here,” she said.";
    const fromText = analyzeNarrativeDepth(text);
    const fromList = analyzeNarrativeDepth(text.split("\n"));
    expect(fromText).toEqual(fromList);
    expect(fromText.pointOfView.dialogue.pronounCount).toBe(1);
    expect(fromText.tenseAspect.narration.leadingFiniteCategories).toEqual([
      "past",
    ]);
  });

  it("is deterministic", () => {
    expect(analyzeNarrativeDepth(FIXTURE)).toEqual(
      analyzeNarrativeDepth(FIXTURE),
    );
  });

  it("empty and blank-only input read as empty, with no NaN anywhere", () => {
    for (const lines of [[], ["", "  "]] as const) {
      const analysis = analyzeNarrativeDepth({ lines: [...lines] });
      expect(analysis.pointOfView.writtenLineCount).toBe(0);
      expect(analysis.pointOfView.dialogueShare).toBe(0);
      expect(analysis.pointOfView.narration.pronounsPer100Words).toBe(0);
      expect(analysis.tenseAspect.phrases).toEqual([]);
      expect(analysis.movement.person.sequence).toEqual([]);
      expect(analysis.interiority.hits).toEqual([]);
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) =>
      i % 2 === 0
        ? "She walked home in the rain."
        : "I keep her letter tonight.",
    );
    const analysis = analyzeNarrativeDepth({ lines });
    expect(analysis.pointOfView.narration.pronounCount).toBe(3000);
    expect(analysis.tenseAspect.narration.finiteCount).toBe(2000);
    expect(
      analysis.tenseAspect.narration.categories.map((c) => [
        c.category,
        c.count,
      ]),
    ).toEqual([
      ["present", 1000],
      ["past", 1000],
    ]);
    expect(analysis.movement.person.transitions).toHaveLength(1999);
    expect(analysis.movement.person.runs).toEqual([]);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeNarrativeDepth(FIXTURE);
    const keys: string[] = [];
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          keys.push(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(NARRATIVE_DEPTH_FEATURES);
    walk(PRONOUNS);
    walk(TEMPORAL_MARKERS);
    walk(INTERIORITY_VERBS);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
  });

  it("feature catalog names traditions, detection, and limits", () => {
    expect(NARRATIVE_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "grammatical-person",
      "narration-and-dialogue",
      "tense-and-aspect",
      "tense-movement",
      "interiority-and-distance",
      "temporal-deixis",
    ]);
    for (const info of NARRATIVE_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("narrative-depth-1");
      expect(getNarrativeDepthFeature(info.id)).toBe(info);
    }
    expect(getNarrativeDepthFeature("nope")).toBeNull();
  });
});
