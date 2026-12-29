// VersoPad wave 12 lane 7 — morphology families (descriptive).
// src/wordlab/wordFamilies.ts: stem + affix readings, family grouping
// over caller word lists, affix profile, candidate family forms.
// The stance under test throughout: descriptive candidate readings
// with confidence labels — never etymology, never a correctness
// judgment, variety spellings treated as equals.
import { describe, expect, it } from "vitest";
import {
  SYNCHRONICALLY_OPAQUE_WORDS,
  WORD_FAMILY_PREFIXES,
  WORD_FAMILY_SUFFIXES,
  affixProfile,
  analyzeWordMorphology,
  compareWordMorphology,
  describeMorphology,
  findWordFamily,
  groupWordFamilies,
  suggestFamilyForms,
  wordFamilyKey,
} from "../src/wordlab/wordFamilies";

describe("analyzeWordMorphology: stacked affixes", () => {
  it("reads un- + break + -able with segments in reading order", () => {
    const a = analyzeWordMorphology("unbreakable", {
      knownWords: ["break", "breakable"],
    });
    expect(a.root).toBe("break");
    expect(a.label).toBe("un- + break + -able");
    expect(a.segments.map((s) => s.kind)).toEqual(["prefix", "root", "suffix"]);
    expect(a.relation).toBe("prefixed-derived");
    expect(a.confidence).toBe("high");
    expect(a.prefixes[0].gloss).toContain("not");
    expect(a.suffixes[0].gloss).toContain("able to be");
  });

  it("stacks suffixes inner→outer: hope + -less + -ness", () => {
    const a = analyzeWordMorphology("hopelessness", { knownWords: ["hope"] });
    expect(a.root).toBe("hope");
    expect(a.label).toBe("hope + -less + -ness");
    expect(a.suffixes.map((s) => s.display)).toEqual(["-less", "-ness"]);
  });

  it("stacks prefixes and suffixes: unhappiness, misunderstanding", () => {
    expect(
      analyzeWordMorphology("unhappiness", { knownWords: ["happy"] }).label,
    ).toBe("un- + happy + -ness");
    const m = analyzeWordMorphology("misunderstanding", {
      knownWords: ["understand"],
    });
    expect(m.label).toBe("mis- + understand + -ing");
    expect(m.root).toBe("understand");
  });

  it("handles Latinate stacks without inventing a stem: nationalization", () => {
    const a = analyzeWordMorphology("nationalization");
    expect(a.root).toBe("nation");
    expect(a.label).toBe("nation + -al + -ize + -ation");
  });

  it("international groups with nation, not a carved-up stem", () => {
    const a = analyzeWordMorphology("international", {
      knownWords: ["national", "nation"],
    });
    expect(a.root).toBe("nation");
    expect(a.label).toBe("inter- + nation + -al");
  });
});

describe("analyzeWordMorphology: spelling adjustments", () => {
  it("restores y → i stems", () => {
    expect(analyzeWordMorphology("happiness").root).toBe("happy");
    expect(analyzeWordMorphology("happily").root).toBe("happy");
    expect(analyzeWordMorphology("stories").root).toBe("story");
    expect(analyzeWordMorphology("carried").root).toBe("carry");
    expect(analyzeWordMorphology("happiest").root).toBe("happy");
    const a = analyzeWordMorphology("happiness");
    expect(a.adjustments.join(" ")).toContain("y → i");
    expect(a.suffixes[0].text).toBe("iness");
    expect(a.suffixes[0].display).toBe("-ness");
  });

  it("undoubles final consonants and restores silent e", () => {
    expect(analyzeWordMorphology("running").root).toBe("run");
    expect(analyzeWordMorphology("stopped").root).toBe("stop");
    expect(analyzeWordMorphology("bigger").root).toBe("big");
    expect(analyzeWordMorphology("making").root).toBe("make");
    expect(analyzeWordMorphology("loving").root).toBe("love");
    expect(analyzeWordMorphology("hoped").root).toBe("hope");
    expect(analyzeWordMorphology("hopped").root).toBe("hop");
    expect(analyzeWordMorphology("agreed").root).toBe("agree");
    expect(analyzeWordMorphology("dying").root).toBe("die");
    expect(analyzeWordMorphology("studying").root).toBe("study");
    expect(analyzeWordMorphology("watches").root).toBe("watch");
    expect(analyzeWordMorphology("goes").root).toBe("go");
    expect(analyzeWordMorphology("shoes").root).toBe("shoe");
    expect(analyzeWordMorphology("tomatoes").root).toBe("tomato");
    expect(analyzeWordMorphology("makes").root).toBe("make");
  });

  it("keeps hope and hop apart, and says so when both are known", () => {
    const known = ["hope", "hop"];
    expect(analyzeWordMorphology("hoping", { knownWords: known }).root).toBe("hope");
    expect(analyzeWordMorphology("hopping", { knownWords: known }).root).toBe("hop");
    const hoping = analyzeWordMorphology("hoping", { knownWords: known });
    expect(hoping.ambiguities.join(" ")).toContain("either family");
  });
});

describe("analyzeWordMorphology: opaque words stay whole", () => {
  it("does not carve king, uncle, butter, understand into false families", () => {
    for (const word of ["king", "uncle", "butter", "understand", "family", "mother"]) {
      const a = analyzeWordMorphology(word);
      expect(a.opaque).toBe(true);
      expect(a.root).toBe(word);
      expect(a.prefixes).toEqual([]);
      expect(a.suffixes).toEqual([]);
      expect(a.notes.join(" ")).toContain("Left whole");
    }
  });

  it("still builds real families on opaque stems: kingdom, singer", () => {
    expect(analyzeWordMorphology("kingdom").label).toBe("king + -dom");
    expect(analyzeWordMorphology("kings").root).toBe("king");
    expect(analyzeWordMorphology("singer").label).toBe("sing + -er");
    expect(analyzeWordMorphology("singing").root).toBe("sing");
    expect(analyzeWordMorphology("discovery").root).toBe("discover");
    expect(analyzeWordMorphology("dangerous").root).toBe("danger");
    expect(analyzeWordMorphology("lingering").root).toBe("linger");
  });

  it("exports the guard list for transparency", () => {
    expect(SYNCHRONICALLY_OPAQUE_WORDS).toContain("king");
    expect(new Set(SYNCHRONICALLY_OPAQUE_WORDS).size).toBe(
      SYNCHRONICALLY_OPAQUE_WORDS.length,
    );
  });
});

describe("analyzeWordMorphology: confidence and attestation", () => {
  it("attested stems raise confidence; bound stems stay low alone", () => {
    expect(
      analyzeWordMorphology("teacher", { knownWords: ["teach"] }).confidence,
    ).toBe("high");
    expect(analyzeWordMorphology("teacher").confidence).toBe("medium");
    const visible = analyzeWordMorphology("visible");
    expect(visible.root).toBe("vis");
    expect(visible.confidence).toBe("low");
    expect(visible.notes.join(" ")).toContain("bound stem");
  });

  it("-y adjectives need an attested stem (rainy/rain, not story/stor-)", () => {
    expect(analyzeWordMorphology("rainy").root).toBe("rainy");
    expect(
      analyzeWordMorphology("rainy", { knownWords: ["rain"] }).root,
    ).toBe("rain");
    expect(
      analyzeWordMorphology("sunny", { knownWords: ["sun"] }).root,
    ).toBe("sun");
    expect(analyzeWordMorphology("story").root).toBe("story");
  });

  it("bound negative prefixes read against the whole word", () => {
    expect(analyzeWordMorphology("impossible").label).toBe("im- + possible");
    expect(analyzeWordMorphology("illegal").label).toBe("il- + legal");
    expect(analyzeWordMorphology("irregular").label).toBe("ir- + regular");
    expect(analyzeWordMorphology("unable").label).toBe("un- + able");
    expect(analyzeWordMorphology("uncover").label).toBe("un- + cover");
  });

  it("reports -er / -s / -ing ambiguity instead of deciding", () => {
    expect(analyzeWordMorphology("singer").ambiguities.join(" ")).toContain(
      "comparison",
    );
    expect(analyzeWordMorphology("breaks").ambiguities.join(" ")).toContain(
      "plural",
    );
    expect(analyzeWordMorphology("singing").ambiguities.join(" ")).toContain(
      "ongoing action",
    );
  });

  it("treats -ise as a variety spelling, equal to -ize", () => {
    const a = analyzeWordMorphology("organise", { knownWords: ["organ"] });
    expect(a.root).toBe("organ");
    expect(a.notes.join(" ")).toContain("variety spelling");
    expect(a.notes.join(" ")).toContain("neither is treated as more correct");
    expect(
      analyzeWordMorphology("organised", { knownWords: ["organ"] }).root,
    ).toBe("organ");
    expect(
      analyzeWordMorphology("organizing", { knownWords: ["organ"] }).root,
    ).toBe("organ");
    // Without attestation, -ise words like promise stay whole.
    expect(analyzeWordMorphology("promise").root).toBe("promise");
  });
});

describe("analyzeWordMorphology: irregulars, compounds, edges", () => {
  it("listed irregular forms group with their base", () => {
    const children = analyzeWordMorphology("children");
    expect(children.root).toBe("child");
    expect(children.irregular).toBe(true);
    expect(children.relation).toBe("inflected");
    expect(analyzeWordMorphology("went").root).toBe("go");
    expect(analyzeWordMorphology("better").root).toBe("good");
    expect(analyzeWordMorphology("written").root).toBe("write");
    // Irregular stem under affixes still groups with the base.
    expect(analyzeWordMorphology("unbroken").root).toBe("break");
  });

  it("hyphenated compounds group with their head", () => {
    const a = analyzeWordMorphology("well-known");
    expect(a.relation).toBe("compound");
    expect(a.root).toBe("know");
    expect(a.label).toContain("well");
  });

  it("possessives analyze through to the stem; contractions stay whole", () => {
    const a = analyzeWordMorphology("writer's", { knownWords: ["write"] });
    expect(a.root).toBe("write");
    expect(a.suffixes.map((s) => s.display)).toEqual(["-er", "'s"]);
    expect(analyzeWordMorphology("don't").opaque).toBe(true);
  });

  it("empty, phrase, and non-letter input are left whole, never thrown", () => {
    expect(analyzeWordMorphology("").root).toBe("");
    expect(analyzeWordMorphology("  ").confidence).toBe("low");
    const phrase = analyzeWordMorphology("break down");
    expect(phrase.opaque).toBe(true);
    expect(phrase.notes.join(" ")).toContain("Phrases");
    expect(analyzeWordMorphology("abc123").opaque).toBe(true);
    expect(analyzeWordMorphology("  HAPPINESS! ").root).toBe("happy");
  });

  it("wordFamilyKey is the grouping stem", () => {
    expect(wordFamilyKey("happiness")).toBe("happy");
    expect(wordFamilyKey("unbreakable")).toBe("break");
    expect(wordFamilyKey("king")).toBe("king");
  });
});

describe("describeMorphology", () => {
  it("describes the reading and disclaims etymology/correctness", () => {
    const text = describeMorphology("unbreakable", { knownWords: ["break"] });
    expect(text).toContain("un- (not");
    expect(text).toContain("break (the shared stem)");
    expect(text).toContain("can be read as");
    expect(text).toContain("not an etymology or a correctness judgment");
  });

  it("describes opaque words as their own stem", () => {
    const text = describeMorphology("king");
    expect(text).toContain("its own stem");
    expect(text).toContain("not the word's history");
  });
});

describe("groupWordFamilies", () => {
  const words = [
    "happy", "happiness", "happily", "unhappy",
    "sad", "sadness",
    "king", "kingdom", "kings",
    "rain", "rainy",
    "alone",
  ];

  it("groups by shared stem, largest family first, singletons apart", () => {
    const { families, singletons, totalWords } = groupWordFamilies(words);
    expect(totalWords).toBe(12);
    expect(singletons).toEqual(["alone"]);
    expect(families.map((f) => f.root)).toEqual(["happy", "king", "rain", "sad"]);
    const happy = families[0];
    expect(happy.size).toBe(4);
    expect(happy.members.map((m) => m.word)).toEqual([
      "happy", "happily", "happiness", "unhappy",
    ]);
    expect(happy.members[0].relation).toBe("base");
    expect(happy.prefixesUsed).toEqual(["un-"]);
    expect(happy.suffixesUsed).toEqual(["-ly", "-ness"]);
    expect(happy.summary).toContain("share the stem “happy”");
  });

  it("the list itself attests stems (rainy joins rain)", () => {
    const { families } = groupWordFamilies(["rain", "rainy", "sun"]);
    expect(families).toHaveLength(1);
    expect(families[0].root).toBe("rain");
    expect(families[0].members.map((m) => m.word)).toEqual(["rain", "rainy"]);
  });

  it("dedupes, honors minFamilySize / includeSingletons / limit", () => {
    const dup = groupWordFamilies(["Sad", "sad", "sadness"]);
    expect(dup.totalWords).toBe(2);
    expect(dup.families[0].size).toBe(2);
    const withSingles = groupWordFamilies(words, { includeSingletons: true });
    expect(withSingles.singletons).toEqual([]);
    expect(withSingles.families.some((f) => f.root === "alone")).toBe(true);
    const bigOnly = groupWordFamilies(words, { minFamilySize: 3 });
    expect(bigOnly.families.map((f) => f.root)).toEqual(["happy", "king"]);
    expect(groupWordFamilies(words, { limit: 2 }).families).toHaveLength(2);
    expect(groupWordFamilies([])).toEqual({
      families: [], singletons: [], totalWords: 0,
    });
  });

  it("groups a document-size vocabulary correctly", () => {
    const roots = ["break", "hope", "dark", "friend", "care", "teach"];
    const vocab = roots.flatMap((r) => [r, `${r}s`, `${r}ness`, `un${r}`]);
    const { families, totalWords } = groupWordFamilies(vocab);
    expect(totalWords).toBe(24);
    expect(families.map((f) => f.root).sort()).toEqual([...roots].sort());
    expect(families.every((f) => f.size === 4)).toBe(true);
  });

  it("is deterministic regardless of input order", () => {
    const a = groupWordFamilies(words);
    const b = groupWordFamilies([...words].reverse());
    expect(b.families.map((f) => [f.root, f.members.map((m) => m.word)])).toEqual(
      a.families.map((f) => [f.root, f.members.map((m) => m.word)]),
    );
  });
});

describe("findWordFamily / compareWordMorphology", () => {
  it("finds the query's family and flags a query missing from the list", () => {
    const family = findWordFamily("unhappiness", ["happy", "happiness", "sad"]);
    expect(family.root).toBe("happy");
    expect(family.members.map((m) => m.word)).toContain("unhappiness");
    const query = family.members.find((m) => m.word === "unhappiness");
    expect(query?.inList).toBe(false);
    const present = findWordFamily("happiness", ["happy", "happiness"]);
    expect(present.members.every((m) => m.inList)).toBe(true);
  });

  it("compares two words descriptively", () => {
    const same = compareWordMorphology("happiness", "unhappy");
    expect(same.sameFamily).toBe(true);
    expect(same.sharedRoot).toBe("happy");
    expect(same.description).toContain("share the stem");
    const apart = compareWordMorphology("king", "sing");
    expect(apart.sameFamily).toBe(false);
    expect(apart.sharedRoot).toBeNull();
    expect(apart.description).toContain("no shared stem is claimed");
  });
});

describe("affixProfile", () => {
  it("tallies prefixes/suffixes with examples, counts opaque words", () => {
    const profile = affixProfile([
      "unhappy", "unbreakable", "happiness", "darkness", "king", "sad",
    ]);
    expect(profile.totalWords).toBe(6);
    expect(profile.opaqueWords).toBe(1);
    expect(profile.segmentedWords).toBe(4);
    const un = profile.prefixes.find((p) => p.display === "un-");
    expect(un?.count).toBe(2);
    expect(un?.examples).toEqual(["unbreakable", "unhappy"]);
    const ness = profile.suffixes.find((s) => s.display === "-ness");
    expect(ness?.count).toBe(2);
    expect(ness?.gloss).toContain("quality or state");
    // Sorted by count desc, then display.
    const counts = profile.suffixes.map((s) => s.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("empty list profiles cleanly", () => {
    expect(affixProfile([])).toEqual({
      prefixes: [], suffixes: [], totalWords: 0,
      segmentedWords: 0, opaqueWords: 0,
    });
  });
});

describe("suggestFamilyForms", () => {
  it("builds candidates with standard spelling adjustments", () => {
    const stop = suggestFamilyForms("stop").forms.map((f) => f.form);
    expect(stop).toContain("stopped");
    expect(stop).toContain("stopping");
    expect(stop).toContain("stopper");
    const happy = suggestFamilyForms("happy").forms.map((f) => f.form);
    expect(happy).toContain("happiness");
    expect(happy).toContain("happily");
    expect(happy).toContain("happier");
    const make = suggestFamilyForms("make").forms.map((f) => f.form);
    expect(make).toContain("making");
    expect(make).toContain("makes");
    const die = suggestFamilyForms("die").forms.map((f) => f.form);
    expect(die).toContain("dying");
    const gentle = suggestFamilyForms("gentle").forms.map((f) => f.form);
    expect(gentle).toContain("gently");
  });

  it("builds from the stem of an inflected/derived input", () => {
    const suggestions = suggestFamilyForms("unbreakable");
    expect(suggestions.root).toBe("break");
    expect(suggestions.forms.map((f) => f.form)).toContain("breakable");
    expect(suggestions.forms.map((f) => f.form)).toContain("unbreakable");
  });

  it("labels attestation honestly: list membership only, never existence", () => {
    const noList = suggestFamilyForms("hope");
    expect(noList.forms.every((f) => f.attested === null)).toBe(true);
    expect(noList.note).toContain("never means a form is not a word");
    const withList = suggestFamilyForms("hope", {
      knownWords: ["hope", "hopeful", "hoping", "hopeless"],
    });
    const byForm = new Map(withList.forms.map((f) => [f.form, f.attested]));
    expect(byForm.get("hopeful")).toBe(true);
    expect(byForm.get("hoping")).toBe(true);
    expect(byForm.get("hopelessness")).toBe(false);
    // Attested forms surface first.
    expect(withList.forms[0].attested).toBe(true);
    const firstUnattested = withList.forms.findIndex((f) => !f.attested);
    expect(
      withList.forms.slice(firstUnattested).every((f) => !f.attested),
    ).toBe(true);
  });

  it("notes variety spellings without ranking them", () => {
    const forms = suggestFamilyForms("organ").forms;
    const ize = forms.find((f) => f.form === "organize");
    expect(ize?.note).toContain("-ise");
    expect(ize?.note).toContain("neither spelling is treated as more correct");
    const judge = suggestFamilyForms("judge").forms;
    expect(judge.map((f) => f.form)).toContain("judgment");
    expect(judge.find((f) => f.form === "judgment")?.note).toContain("judgement");
  });

  it("dedupes, excludes the root itself, honors limit, handles empty", () => {
    const forms = suggestFamilyForms("break", { limit: 5 }).forms;
    expect(forms).toHaveLength(5);
    const all = suggestFamilyForms("break").forms.map((f) => f.form);
    expect(all).not.toContain("break");
    expect(new Set(all).size).toBe(all.length);
    expect(suggestFamilyForms("").forms).toEqual([]);
    expect(suggestFamilyForms("break down").forms).toEqual([]);
  });
});

describe("affix inventory exports", () => {
  it("prefix/suffix tables are canonical, unique, and glossed", () => {
    const prefixDisplays = WORD_FAMILY_PREFIXES.map((p) => p.display);
    expect(prefixDisplays).toContain("un-");
    expect(prefixDisplays).toContain("mis-");
    expect(new Set(prefixDisplays).size).toBe(prefixDisplays.length);
    const suffixDisplays = WORD_FAMILY_SUFFIXES.map((s) => s.display);
    expect(suffixDisplays).toContain("-ness");
    expect(suffixDisplays).toContain("-able");
    expect(new Set(suffixDisplays).size).toBe(suffixDisplays.length);
    for (const affix of [...WORD_FAMILY_PREFIXES, ...WORD_FAMILY_SUFFIXES]) {
      expect(affix.gloss.length).toBeGreaterThan(0);
      expect(["inflectional", "derivational"]).toContain(affix.role);
    }
    const ness = WORD_FAMILY_SUFFIXES.find((s) => s.display === "-ness");
    expect(ness?.role).toBe("derivational");
    const ing = WORD_FAMILY_SUFFIXES.find((s) => s.display === "-ing");
    expect(ing?.role).toBe("inflectional");
  });
});
