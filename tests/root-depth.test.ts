// VersoPad wave 23 lane 7 — root depth (descriptive).
// src/wordlab/rootDepth.ts: root vs stem vs word, free / bound /
// cranberry / unresolved root kinds, allomorph sets, transparency,
// homographic roots, caller lexicon, grouping, passage profiles
// with root echo, comparison, and segments. The stance under
// test throughout: counted surface texture with caveats — never
// a quality verdict, never an etymology claim, free-vs-bound
// attested rather than guessed.
import { describe, expect, it } from "vitest";
import {
  ALLOMORPH_SETS,
  BOUND_ROOTS,
  CRANBERRY_WORDS,
  HOMOGRAPH_ROOTS,
  ROOT_ALTERNATION_INFO,
  ROOT_ALTERNATION_KINDS,
  ROOT_KINDS,
  ROOT_KIND_INFO,
  ROOT_POSITIONS,
  ROOT_TABLES_REVIEW_DUE,
  ROOT_TABLES_VERSION,
  ROOT_TRANSPARENCIES,
  ROOT_TRANSPARENCY_INFO,
  TRANSPARENCY_EXAMPLES,
  allomorphSetFor,
  analyzeRoot,
  analyzeRootProfile,
  analyzeRootSegments,
  boundRootEntry,
  classifyRootAlternation,
  compareRootProfiles,
  compareRootTexts,
  compareRoots,
  cranberryEntry,
  describeRootReading,
  findRootMates,
  groupWordsByRoot,
  homographRoot,
  normalizeRootTerm,
  rootKey,
  rootOf,
  sanitizeRootLexicon,
  sanitizeRootSegments,
  tokenizeRootText,
  transparencyEntry,
  type RootProfile,
} from "../src/wordlab/rootDepth";

const countOf = (profile: RootProfile, value: string) =>
  profile.byKind.find((c) => c.value === value)?.count ?? 0;
const transparencyOf = (profile: RootProfile, value: string) =>
  profile.byTransparency.find((c) => c.value === value)?.count ?? 0;

describe("the tables", () => {
  it("are well-formed, review-dated, and cover their vocabularies", () => {
    expect(ROOT_TABLES_VERSION).toBe("root-depth-1");
    expect(ROOT_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ROOT_KIND_INFO.map((k) => k.kind).sort()).toEqual(
      [...ROOT_KINDS].sort(),
    );
    expect(ROOT_TRANSPARENCY_INFO.map((t) => t.transparency).sort()).toEqual(
      [...ROOT_TRANSPARENCIES].sort(),
    );
    expect(ROOT_ALTERNATION_INFO.map((a) => a.kind).sort()).toEqual(
      [...ROOT_ALTERNATION_KINDS].sort(),
    );
    for (const info of [
      ...ROOT_KIND_INFO,
      ...ROOT_TRANSPARENCY_INFO,
      ...ROOT_ALTERNATION_INFO,
    ]) {
      expect(info.description.length).toBeGreaterThan(40);
    }
    expect(ROOT_POSITIONS).toContain("absent");
  });

  it("bound roots: every example carries a listed form, ids unique", () => {
    expect(BOUND_ROOTS.length).toBeGreaterThanOrEqual(18);
    const ids = new Set<string>();
    for (const entry of BOUND_ROOTS) {
      expect(ids.has(entry.id), entry.id).toBe(false);
      ids.add(entry.id);
      expect(entry.display).toBe(`-${entry.id}`);
      expect(entry.gloss.length).toBeGreaterThan(3);
      expect(entry.examples.length).toBeGreaterThanOrEqual(5);
      for (const example of entry.examples) {
        expect(
          entry.forms.some((form) => example.includes(form)),
          `${example} should carry a form of ${entry.id}`,
        ).toBe(true);
        // The reading actually files the example under the core.
        const reading = analyzeRoot(example);
        expect(reading.root, example).toBe(entry.id);
        expect(reading.kind, example).toBe("bound");
        expect(reading.kindBasis, example).toBe("authored-table");
      }
      for (const friend of entry.falseFriends ?? []) {
        expect(entry.examples).not.toContain(friend);
        // Segmentation may still land on the core spelling
        // (portion -> port + -ion); what must not happen is
        // the bound reading being claimed for a false friend.
        expect(analyzeRoot(friend).kind, friend).not.toBe("bound");
      }
    }
    expect(boundRootEntry("-ceive")?.id).toBe("ceive");
    expect(boundRootEntry("mit")?.display).toBe("-mit");
    expect(boundRootEntry("-zzz")).toBeUndefined();
  });

  it("cranberry words: unique + partner rebuild the word", () => {
    expect(CRANBERRY_WORDS.length).toBeGreaterThanOrEqual(15);
    for (const entry of CRANBERRY_WORDS) {
      const rebuilt =
        entry.uniquePosition === "initial"
          ? entry.uniquePart + entry.otherPart
          : entry.otherPart + entry.uniquePart;
      expect(rebuilt, entry.word).toBe(entry.word);
      expect(entry.confidence).toBeGreaterThan(0.5);
      expect(entry.confidence).toBeLessThanOrEqual(1);
      const reading = analyzeRoot(entry.word);
      expect(reading.kind, entry.word).toBe("cranberry");
      expect(reading.cranberry?.uniquePart).toBe(entry.uniquePart);
    }
    expect(cranberryEntry("Cranberry")?.uniquePart).toBe("cran");
    expect(cranberryEntry("hope")).toBeUndefined();
  });

  it("allomorph sets: every form files under the citation base", () => {
    expect(ALLOMORPH_SETS.length).toBeGreaterThanOrEqual(45);
    const kinds = new Set(ALLOMORPH_SETS.map((s) => s.kind));
    expect(kinds).toContain("vowel-alternation");
    expect(kinds).toContain("umlaut-plural");
    expect(kinds).toContain("consonant-alternation");
    expect(kinds).toContain("suppletion");
    expect(kinds).toContain("mixed");
    for (const set of ALLOMORPH_SETS) {
      expect(set.forms.map((f) => f.form)).toContain(set.base);
      expect(set.forms.length).toBeGreaterThanOrEqual(2);
      for (const form of set.forms) {
        expect(form.role.length).toBeGreaterThan(2);
        expect(analyzeRoot(form.form).root, form.form).toBe(set.base);
      }
    }
    expect(allomorphSetFor("sang")?.base).toBe("sing");
    expect(allomorphSetFor("went")?.kind).toBe("suppletion");
    expect(allomorphSetFor("hope")).toBeUndefined();
  });

  it("transparency and homograph tables read back through analyzeRoot", () => {
    expect(TRANSPARENCY_EXAMPLES.length).toBeGreaterThanOrEqual(24);
    for (const entry of TRANSPARENCY_EXAMPLES) {
      const reading = analyzeRoot(entry.word, {
        knownWords: ["hope", "dark", "sing", "break", "rain", "neck", "book"],
      });
      expect(reading.transparency, entry.word).toBe(entry.transparency);
      expect(reading.transparencyBasis, entry.word).toBe("authored-table");
    }
    expect(transparencyEntry("cupboard")?.transparency).toBe(
      "semi-transparent",
    );
    expect(HOMOGRAPH_ROOTS.length).toBeGreaterThanOrEqual(20);
    for (const entry of HOMOGRAPH_ROOTS) {
      expect(entry.senses.length).toBeGreaterThanOrEqual(2);
      const reading = analyzeRoot(entry.spelling);
      expect(reading.homograph?.spelling, entry.spelling).toBe(
        entry.spelling,
      );
      expect(
        reading.ambiguities.some((a) => a.includes("homographic")),
        entry.spelling,
      ).toBe(true);
    }
    expect(homographRoot("bark")?.senses.map((s) => s.senseId)).toEqual([
      "tree", "dog",
    ]);
    expect(homographRoot("hope")).toBeUndefined();
  });
});

describe("single-word root readings", () => {
  it("separates root, immediate stem, and peeling chain", () => {
    const reading = analyzeRoot("hopelessness", {
      knownWords: ["hope", "hopeless"],
    });
    expect(reading.root).toBe("hope");
    expect(reading.surfaceRoot).toBe("hope");
    expect(reading.label).toBe("hope + -less + -ness");
    expect(reading.immediateStem).toBe("hopeless");
    expect(reading.stemChain.map((s) => s.form)).toEqual([
      "hopelessness", "hopeless", "hope",
    ]);
    expect(reading.stemChain.map((s) => s.inKnownList)).toEqual([
      false, true, true,
    ]);
    expect(reading.kind).toBe("free");
    expect(reading.kindBasis).toBe("attested");
    expect(reading.transparency).toBe("transparent");
    expect(reading.position).toBe("initial");
    expect(reading.rootStart).toBe(0);
    expect(reading.rootShare).toBeCloseTo(4 / 12);
    expect(reading.affixLoad).toEqual({
      prefixCount: 0, suffixCount: 2, derivationalCount: 2,
      inflectionalCount: 0, total: 2,
    });
  });

  it("leaves free-vs-bound unresolved without attestation", () => {
    const reading = analyzeRoot("hopelessness");
    expect(reading.root).toBe("hope");
    expect(reading.kind).toBe("unresolved");
    expect(reading.kindBasis).toBe("unresolved");
    expect(reading.transparency).toBe("unresolved");
    expect(reading.notes.join(" ")).toContain("left unresolved");
    // The same word with the root attested resolves, basis named.
    expect(analyzeRoot("hopelessness", { knownWords: ["hope"] }).kind)
      .toBe("free");
  });

  it("peels prefixes toward attested intermediates when it can", () => {
    const attested = analyzeRoot("unbreakable", {
      knownWords: ["break", "breakable"],
    });
    expect(attested.stemChain.map((s) => s.form)).toEqual([
      "unbreakable", "breakable", "break",
    ]);
    expect(attested.position).toBe("medial");
    expect(attested.rootStart).toBe(2);
    const unattested = analyzeRoot("unbreakable");
    expect(unattested.stemChain.map((s) => s.form)).toEqual([
      "unbreakable", "unbreak", "break",
    ]);
    expect(unattested.stemChain[1].inKnownList).toBe(false);
  });

  it("records seam surface shapes without changing the root", () => {
    const happiness = analyzeRoot("happiness", { knownWords: ["happy"] });
    expect(happiness.root).toBe("happy");
    expect(happiness.surfaceRoot).toBe("happi");
    expect(happiness.alternation?.kind).toBe("spelling-only");
    const hoping = analyzeRoot("hoping", { knownWords: ["hope"] });
    expect(hoping.surfaceRoot).toBe("hop");
    const running = analyzeRoot("running", { knownWords: ["run"] });
    expect(running.surfaceRoot).toBe("runn");
    expect(running.root).toBe("run");
    const writers = analyzeRoot("writer's", {
      knownWords: ["write", "writer"],
    });
    expect(writers.root).toBe("write");
    expect(writers.surfaceRoot).toBe("writ");
    expect(writers.stemChain.map((s) => s.form)).toEqual([
      "writer's", "writer", "write",
    ]);
  });

  it("reads bound roots through inflection, not just citation forms", () => {
    expect(analyzeRoot("receive").label).toBe("re- + -ceive");
    expect(analyzeRoot("receives").label).toBe("re- + -ceive + -s");
    expect(analyzeRoot("perceiving").label).toBe("per- + -ceive + -ing");
    expect(analyzeRoot("perceiving").surfaceRoot).toBe("ceiv");
    expect(analyzeRoot("transmitting").label).toBe("trans- + -mit + -ing");
    expect(analyzeRoot("including").root).toBe("clude");
    expect(analyzeRoot("expect").root).toBe("spect");
    expect(analyzeRoot("reception").label).toBe("re- + -cept + -ion");
    for (const word of ["receive", "perceive", "transmit", "expect"]) {
      const reading = analyzeRoot(word);
      expect(reading.kind, word).toBe("bound");
      expect(reading.transparency, word).toBe("semi-transparent");
      expect(reading.affixLoad.total, word).toBe(1);
    }
    // False friends stay out of the bound family.
    expect(analyzeRoot("stain").kind).toBe("free");
    expect(analyzeRoot("mountain").root).not.toBe("tain");
    expect(analyzeRoot("ferry").root).not.toBe("fer");
  });

  it("reads cranberry words and their inflections", () => {
    const cranberry = analyzeRoot("cranberry");
    expect(cranberry.root).toBe("berry");
    expect(cranberry.label).toBe("cran- + berry");
    expect(cranberry.position).toBe("final");
    const cranberries = analyzeRoot("cranberries");
    expect(cranberries.kind).toBe("cranberry");
    expect(cranberries.surfaceRoot).toBe("berri");
    expect(cranberries.label).toBe("cran- + berry + -s");
    const unkempt = analyzeRoot("unkempt");
    expect(unkempt.root).toBe("kempt");
    expect(unkempt.label).toBe("un- + -kempt");
    expect(analyzeRoot("twilight").root).toBe("light");
  });

  it("keeps opaque wholes whole and bare roots not-applicable", () => {
    const king = analyzeRoot("king");
    expect(king.root).toBe("king");
    expect(king.kind).toBe("free");
    expect(king.kindBasis).toBe("occurrence");
    expect(king.transparency).toBe("opaque");
    expect(king.opaque).toBe(true);
    expect(analyzeRoot("kingdom", { knownWords: ["king"] }).root)
      .toBe("king");
    expect(analyzeRoot("understand").transparency).toBe("opaque");
    const hope = analyzeRoot("hope");
    expect(hope.kind).toBe("free");
    expect(hope.transparency).toBe("not-applicable");
    expect(hope.position).toBe("whole");
    expect(hope.rootShare).toBe(1);
  });

  it("files allomorph forms under the base, suppletion absent", () => {
    const sang = analyzeRoot("sang");
    expect(sang.root).toBe("sing");
    expect(sang.surfaceRoot).toBe("sang");
    expect(sang.kind).toBe("free");
    expect(sang.kindBasis).toBe("authored-table");
    expect(sang.alternation?.kind).toBe("vowel-alternation");
    expect(analyzeRoot("song").root).toBe("sing");
    const went = analyzeRoot("went");
    expect(went.root).toBe("go");
    expect(went.surfaceRoot).toBe("");
    expect(went.position).toBe("absent");
    expect(went.rootShare).toBe(0);
    expect(went.alternation?.kind).toBe("suppletion");
    const feet = analyzeRoot("feet");
    expect(feet.root).toBe("foot");
    expect(feet.alternation?.kind).toBe("umlaut-plural");
    const wives = analyzeRoot("wives");
    expect(wives.root).toBe("wife");
    expect(wives.alternation?.kind).toBe("consonant-alternation");
    const children = analyzeRoot("children");
    expect(children.root).toBe("child");
    expect(children.surfaceRoot).toBe("child");
    expect(children.irregular).toBe(true);
  });

  it("handles empty, phrase, and compound input honestly", () => {
    const empty = analyzeRoot("  ");
    expect(empty.word).toBe("");
    expect(empty.rootShare).toBeNull();
    expect(empty.kind).toBe("unresolved");
    const phrase = analyzeRoot("hello world");
    expect(phrase.kind).toBe("unresolved");
    expect(phrase.transparency).toBe("unresolved");
    const compound = analyzeRoot("heart-break", {
      knownWords: ["heart", "break"],
    });
    expect(compound.root).toBe("break");
    expect(compound.compound).toBe(true);
    expect(compound.kind).toBe("free");
    expect(compound.kindBasis).toBe("attested");
    expect(analyzeRoot("heart-break").kind).toBe("unresolved");
    expect(rootOf("hopelessness", { knownWords: ["hope"] })).toBe("hope");
    expect(normalizeRootTerm("  Hope. ")).toBe("hope");
    expect(rootKey("bark", "tree")).toBe("bark#tree");
    expect(rootKey("bark")).toBe("bark");
  });

  it("caller lexicon wins over tables, word for word", () => {
    const reading = analyzeRoot("receive", {
      lexicon: [{
        word: "receive", root: "ceive", kind: "bound",
        transparency: "transparent", gloss: "take in, in my glossary",
      }],
    });
    expect(reading.transparency).toBe("transparent");
    expect(reading.transparencyBasis).toBe("caller");
    expect(reading.confidence).toBe("high");
    expect(reading.notes.join(" ")).toContain("Writer's own");
    // A coined root the tables have never seen.
    const coined = analyzeRoot("starwardly", {
      lexicon: [{ word: "starwardly", root: "starward", kind: "free" }],
    });
    expect(coined.root).toBe("starward");
    expect(coined.kindBasis).toBe("caller");
    // Sense tags split a homograph and clear the ambiguity.
    const tagged = analyzeRoot("bark", {
      lexicon: [{ word: "bark", root: "bark", senseId: "tree" }],
    });
    expect(tagged.rootKey).toBe("bark#tree");
    expect(tagged.ambiguities.join(" ")).not.toContain("homographic");
  });

  it("describes a reading without verdict language", () => {
    const text = describeRootReading(
      analyzeRoot("hopelessness", { knownWords: ["hope", "hopeless"] }),
    );
    expect(text).toContain('"hopelessness"');
    expect(text).toContain('root "hope"');
    expect(text).toContain("33%");
    expect(text).toContain("hopelessness -> hopeless -> hope");
    expect(text).toContain("not an etymology");
    expect(describeRootReading(analyzeRoot(""))).toBe(
      "Nothing to describe.",
    );
  });
});

describe("alternation classification", () => {
  it("listed sets are the strong claim", () => {
    expect(classifyRootAlternation("sing", "sang").kind)
      .toBe("vowel-alternation");
    expect(classifyRootAlternation("foot", "feet").kind)
      .toBe("umlaut-plural");
    expect(classifyRootAlternation("go", "went").kind).toBe("suppletion");
    expect(classifyRootAlternation("good", "better").basis)
      .toBe("authored-table");
    expect(classifyRootAlternation("child", "children").kind).toBe("mixed");
  });

  it("spelling patterns are candidates, the rest unresolved", () => {
    expect(classifyRootAlternation("happy", "happi").kind)
      .toBe("spelling-only");
    expect(classifyRootAlternation("happi", "happy").kind)
      .toBe("spelling-only");
    expect(classifyRootAlternation("hope", "hop").kind)
      .toBe("spelling-only");
    expect(classifyRootAlternation("run", "runn").kind)
      .toBe("spelling-only");
    expect(classifyRootAlternation("die", "dy").kind).toBe("spelling-only");
    expect(classifyRootAlternation("panic", "panick").kind)
      .toBe("spelling-only");
    expect(classifyRootAlternation("wife", "wiv").kind)
      .toBe("consonant-alternation");
    const skeleton = classifyRootAlternation("drink", "drank");
    expect(skeleton.kind).toBe("vowel-alternation");
    const unlisted = classifyRootAlternation("fling", "flang");
    expect(unlisted.kind).toBe("vowel-alternation");
    expect(unlisted.basis).toBe("spelling");
    expect(unlisted.confidence).toBeLessThan(0.7);
    expect(classifyRootAlternation("cat", "dog").kind).toBe("unresolved");
    expect(classifyRootAlternation("hope", "hope").kind).toBe("none");
    expect(classifyRootAlternation("", "hope").kind).toBe("unresolved");
  });
});

describe("grouping, mates, and comparison", () => {
  it("groups by root; the list itself attests free roots", () => {
    const grouping = groupWordsByRoot([
      "hope", "hopeless", "hopelessness", "hopeful",
      "fear", "fearless", "king", "kingdom",
      "receive", "perceive", "bark", "barking", "alone",
    ]);
    const byRoot = new Map(grouping.groups.map((g) => [g.root, g]));
    expect(byRoot.get("hope")?.size).toBe(4);
    expect(byRoot.get("hope")?.kinds).toEqual(["free"]);
    expect(byRoot.get("hope")?.affixesUsed).toEqual([
      "-ful", "-less", "-ness",
    ]);
    expect(byRoot.get("ceive")?.size).toBe(2);
    expect(byRoot.get("ceive")?.kinds).toEqual(["bound"]);
    expect(byRoot.get("ceive")?.affixesUsed).toEqual(["per-", "re-"]);
    expect(byRoot.get("bark")?.homographWarning).toContain("homographic");
    expect(grouping.singletons).toEqual(["alone"]);
    expect(grouping.totalWords).toBe(13);
    expect(grouping.uniqueRoots).toBe(6);
    const withSingles = groupWordsByRoot(["hope", "alone"], {
      includeSingletons: true,
    });
    expect(withSingles.groups.length).toBe(2);
    expect(withSingles.singletons).toEqual([]);
  });

  it("caller sense tags split a homograph group", () => {
    const grouping = groupWordsByRoot(["bark", "barking", "barks"], {
      lexicon: [
        { word: "bark", root: "bark", senseId: "tree" },
        { word: "barking", root: "bark", senseId: "dog" },
        { word: "barks", root: "bark", senseId: "dog" },
      ],
    });
    const keys = grouping.groups.map((g) => g.rootKey).sort();
    expect(keys).toEqual(["bark#dog"]);
    expect(grouping.singletons).toEqual(["bark"]);
    for (const group of grouping.groups) {
      expect(group.homographWarning).toBeUndefined();
    }
  });

  it("finds root mates and compares two words", () => {
    const mates = findRootMates("hopeless", [
      "hope", "hopeless", "hopeful", "fear", "sang", "song",
    ]);
    expect(mates.map((m) => m.word)).toEqual(["hope", "hopeful"]);
    expect(findRootMates("sang", ["sing", "song", "hope"])
      .map((m) => m.word)).toEqual(["sing", "song"]);
    expect(compareRoots("hope", "hopeless", { knownWords: ["hope"] })
      .sameRoot).toBe(true);
    expect(compareRoots("sing", "song").sameRoot).toBe(true);
    expect(compareRoots("hope", "fear").sameRoot).toBe(false);
    const homograph = compareRoots("bark", "barking", {
      knownWords: ["bark"],
    });
    expect(homograph.sameRoot).toBeNull();
    expect(homograph.summary).toContain("unresolved");
    const tagged = compareRoots("bark", "barking", {
      knownWords: ["bark"],
      lexicon: [
        { word: "bark", root: "bark", senseId: "tree" },
        { word: "barking", root: "bark", senseId: "dog" },
      ],
    });
    expect(tagged.sameRoot).toBe(false);
  });
});

describe("passage profile", () => {
  const PASSAGE =
    "Love loved the lovely lover, loving love. " +
    "Hope hoped hopelessly; hope returns. " +
    "The king in his kingdom received the message, perceiving nothing.";

  it("tokenizes with offsets, possessives whole, lines tracked", () => {
    const tokens = tokenizeRootText("Writer's desk\nsecond line");
    expect(tokens.map((t) => t.normalized)).toEqual([
      "writer's", "desk", "second", "line",
    ]);
    expect(tokens[0].start).toBe(0);
    expect(tokens[0].end).toBe(8);
    expect(tokens[2].lineIndex).toBe(1);
    expect(tokenizeRootText("")).toEqual([]);
    expect(tokenizeRootText("123 ...")).toEqual([]);
  });

  it("counts root texture with echo evidence, no verdict fields", () => {
    const profile = analyzeRootProfile(PASSAGE);
    expect(profile.wordCount).toBe(22);
    expect(profile.uniqueWords).toBe(18);
    expect(profile.uniqueRoots).toBe(10);
    expect(profile.rootTokenRatio).toBeCloseTo(10 / 22, 2);
    expect(profile.surfaceTypeTokenRatio).toBeCloseTo(18 / 22, 2);
    expect(profile.sampleStatus).toBe("small-sample");
    expect(countOf(profile, "free")).toBeGreaterThan(10);
    expect(profile.boundTokenCount).toBe(2);
    expect(profile.unresolvedKindTokenCount).toBeGreaterThan(0);
    expect(profile.mostFrequentRoot).toBe("love");
    expect(profile.topRoots[0].forms).toEqual([
      "love", "loved", "lovely", "lover", "loving",
    ]);
    // Root echo: same root, different form, within the window.
    expect(profile.echoTokenCount).toBeGreaterThanOrEqual(7);
    expect(profile.repetitionTokenCount).toBe(2);
    expect(profile.echoExamples[0]).toMatchObject({
      root: "love", earlierForm: "love", echoForm: "loved",
    });
    expect(profile.echoShare).toBeCloseTo(profile.echoTokenCount / 22);
    expect(profile.meanRootShare).not.toBeNull();
    expect(profile.maxAffixLoad).toBeGreaterThanOrEqual(2);
    expect(profile.evidence.length).toBeGreaterThan(0);
    expect(profile.evidence.some((e) => e.echo)).toBe(true);
    expect(profile.evidence.some((e) => e.kind === "bound")).toBe(true);
    const summary = profile.summary.join(" ");
    expect(summary).toContain("file under 10 roots");
    expect(summary).toContain("echo");
    expect(profile.caveats.join(" ")).toContain("orthographic");
    expect(profile.caveats.join(" ")).toContain("Small sample");
    // No verdict-shaped fields anywhere in the profile.
    const serialized = JSON.stringify(profile);
    expect(serialized).not.toMatch(/"score"|"grade"|"quality"|"verdict"/);
  });

  it("echo window is a real parameter, exact repeats counted apart", () => {
    const text = "love alpha love beta loving gamma delta epsilon zeta love";
    const wide = analyzeRootProfile(text, { echoWindow: 20 });
    // loving echoes love; the final love echoes loving in turn.
    expect(wide.echoTokenCount).toBe(2);
    expect(wide.repetitionTokenCount).toBe(1);
    const narrow = analyzeRootProfile(text, { echoWindow: 1 });
    expect(narrow.echoTokenCount).toBe(0);
    expect(narrow.repetitionTokenCount).toBe(0);
    const off = analyzeRootProfile(text, { echoWindow: 0 });
    expect(off.echoTokenCount).toBe(0);
    expect(off.echoWindow).toBe(0);
  });

  it("states unresolved and homograph shares instead of hiding them", () => {
    const profile = analyzeRootProfile(
      "The bark and the bank and the bat. Hopelessness everywhere.",
    );
    expect(profile.homographTokenCount).toBe(3);
    expect(profile.caveats.join(" ")).toContain("homographic");
    // hopelessness without hope in the text: kind unresolved.
    expect(countOf(profile, "unresolved")).toBeGreaterThanOrEqual(1);
    expect(transparencyOf(profile, "unresolved")).toBeGreaterThanOrEqual(1);
    const attested = analyzeRootProfile("Hope, hopelessness, hope again.");
    expect(countOf(attested, "unresolved")).toBe(0);
  });

  it("caps evidence and words, reporting both truncations", () => {
    const text = Array.from({ length: 30 }, () => "hopelessness").join(" ");
    const capped = analyzeRootProfile(text, {
      maxEvidence: 5, knownWords: ["hope"],
    });
    expect(capped.evidence.length).toBe(5);
    expect(capped.evidenceTruncated).toBe(true);
    expect(capped.wordCount).toBe(30);
    const truncated = analyzeRootProfile(text, { maxWords: 10 });
    expect(truncated.wordCount).toBe(10);
    expect(truncated.truncatedByWordCap).toBe(true);
    expect(truncated.caveats.join(" ")).toContain("Truncated");
    const empty = analyzeRootProfile("");
    expect(empty.wordCount).toBe(0);
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.rootTokenRatio).toBeNull();
    expect(empty.mostFrequentRoot).toBeNull();
    expect(empty.summary).toEqual(["No words to profile."]);
  });

  it("allomorph forms echo as one family in a passage", () => {
    const profile = analyzeRootProfile(
      "She sang the song she sings, singing softly.",
    );
    const sing = profile.topRoots.find((r) => r.root === "sing");
    expect(sing?.count).toBe(4);
    expect(sing?.forms).toEqual(["sang", "singing", "sings", "song"]);
    expect(profile.echoTokenCount).toBe(3);
  });
});

describe("comparison and segments", () => {
  it("compares texture descriptively, deltas signed b minus a", () => {
    const a = "Hope and fear and love and rain and stone and light.";
    const b =
      "Hopelessness and fearlessness, receiving and perceiving, " +
      "the cranberry twilight, unkempt and ruthless.";
    const comparison = compareRootTexts(a, b);
    const bound = comparison.kindDeltas.find((d) => d.value === "bound");
    expect(bound?.aPercent).toBe(0);
    expect(bound?.deltaPoints).toBeGreaterThan(0);
    const cranberry = comparison.kindDeltas.find(
      (d) => d.value === "cranberry",
    );
    expect(cranberry?.deltaPoints).toBeGreaterThan(0);
    expect(comparison.rootsOnlyInB).toContain("ceive");
    expect(comparison.summary).toContain("not a verdict");
    const same = compareRootProfiles(
      analyzeRootProfile(a),
      analyzeRootProfile(a),
    );
    expect(same.kindDeltas.every((d) => d.deltaPoints === 0)).toBe(true);
    expect(same.summary).toContain("same at this grain");
  });

  it("profiles segments, names shared/distinctive roots and shifts", () => {
    const result = analyzeRootSegments([
      {
        label: "Verse",
        text: "Love loved the lovely lover. Hope hoped hopelessly.",
      },
      {
        label: "Chorus",
        text: "Love, love, loving love. The king and his kingdom sing.",
      },
      {
        label: "Bridge",
        text: "Receiving, perceiving, the cranberry twilight falls.",
      },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse", "Chorus", "Bridge",
    ]);
    const shared = result.sharedRoots.map((r) => r.root);
    expect(shared).toContain("love");
    const bridge = result.segments[2];
    expect(bridge.distinctiveRoots).toContain("ceive");
    expect(bridge.distinctiveRoots).toContain("berry");
    expect(result.shifts.length).toBe(2);
    expect(result.shifts[0].fromLabel).toBe("Verse");
    expect(result.shifts[0].toLabel).toBe("Chorus");
    expect(result.caveats.join(" ")).toContain("code-switching");
  });

  it("sanitizes untrusted lexicon and segment input", () => {
    const lexicon = sanitizeRootLexicon([
      { word: "Receive", root: "ceive", kind: "bound" },
      { word: "receive", root: "take", kind: "free" },
      { word: "", root: "x" },
      { word: "hope" },
      { word: "bark", root: "bark", kind: "bogus", senseId: "Tree" },
      "nonsense",
      null,
      { word: "hope", root: "hope", transparency: "bogus" },
    ]);
    expect(lexicon).toEqual([
      { word: "receive", root: "take", kind: "free" },
      { word: "bark", root: "bark", senseId: "tree" },
      { word: "hope", root: "hope" },
    ]);
    expect(sanitizeRootLexicon("nope")).toEqual([]);
    expect(sanitizeRootLexicon(undefined)).toEqual([]);
    const segments = sanitizeRootSegments([
      { label: "Verse", text: "love" },
      { text: "hope" },
      { label: "NoText" },
      "junk",
      { label: "  ", text: "fear" },
    ]);
    expect(segments).toEqual([
      { label: "Verse", text: "love" },
      { label: "Segment 2", text: "hope" },
      { label: "Segment 3", text: "fear" },
    ]);
    expect(sanitizeRootSegments(null)).toEqual([]);
  });

  it("is deterministic and produces no error language anywhere", () => {
    const text =
      "Love loved the lovely lover, hopelessness and cranberry " +
      "twilight, receiving what she sang.";
    const first = analyzeRootProfile(text);
    const second = analyzeRootProfile(text);
    expect(second).toEqual(first);
    const serialized = JSON.stringify({
      first,
      reading: analyzeRoot("hopelessness"),
      bound: analyzeRoot("receive"),
      comparison: compareRoots("bark", "barking"),
    });
    expect(serialized).not.toMatch(
      /\b(error|incorrect|wrong|mistake|should|must fix)\b/i,
    );
  });
});
