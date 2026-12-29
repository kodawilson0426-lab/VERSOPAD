// Wave 9 lane 4 rhyme scheme overlay (src/editor/rhymeScheme.ts):
// per-line scheme letters from rhymeColor families, slant prime-marked
// per line (not per family), stanza-reset vs continuous letter modes,
// blank-line gutter rows, identical/eye/singleton handling, internal
// rhymes kept out of the scheme letter, and supplied-assignment
// slot/pattern/letter passthrough.
import { describe, expect, it } from "vitest";
import {
  assignFamilies,
  type RhymeSpanInput,
} from "../src/editor/rhymeColor";
import {
  DEFAULT_SLANT_MARKER,
  blankLineIndexes,
  buildRhymeSchemeOverlay,
  buildRhymeSchemeOverlayForLines,
  gutterLetters,
  isSlantKind,
  qualityForKind,
  rhymeSchemeChip,
  stanzaStartsFromBlankLines,
} from "../src/editor/rhymeScheme";

const end = (
  line: number,
  familyId: string | number,
  extra: Partial<RhymeSpanInput> = {},
): RhymeSpanInput => ({
  line,
  startChar: 10,
  endChar: 14,
  familyId,
  kind: "perfect",
  position: "end",
  ...extra,
});

const internal = (
  line: number,
  familyId: string,
  extra: Partial<RhymeSpanInput> = {},
): RhymeSpanInput => ({
  line,
  startChar: 2,
  endChar: 6,
  familyId,
  kind: "perfect",
  position: "internal",
  ...extra,
});

/** ABAB: night/light "ight", day/way "ay". */
const abab: RhymeSpanInput[] = [
  end(0, "ight", { word: "night" }),
  end(1, "ay", { word: "day" }),
  end(2, "ight", { word: "light" }),
  end(3, "ay", { word: "way" }),
];

describe("basic scheme overlay", () => {
  it("ABAB letters, gutter rows, form, slots from rhymeColor families", () => {
    const overlay = buildRhymeSchemeOverlay(abab);
    expect(overlay.scheme).toBe("ABAB");
    expect(overlay.displayScheme).toBe("ABAB");
    expect(overlay.form).toBe("alternating rhyme (ABAB)");
    expect(gutterLetters(overlay)).toEqual(["A", "B", "A", "B"]);
    expect(overlay.lines.map((l) => l.word)).toEqual([
      "night",
      "day",
      "light",
      "way",
    ]);
    expect(overlay.lines.every((l) => l.status === "rhymed")).toBe(true);
    expect(overlay.familyCount).toBe(2);
    expect(overlay.distinctFamilies).toBe(2);
    expect(overlay.rhymedLines).toBe(4);
    expect(overlay.stanzas).toHaveLength(1);
    expect(overlay.stanzas[0]).toMatchObject({
      index: 0,
      startLine: 0,
      endLine: 4,
      lineCount: 4,
      scheme: "ABAB",
      form: "alternating rhyme (ABAB)",
      familyCount: 2,
    });
    // Dominant family pinned to amber slot 0 by assignFamilies.
    expect(overlay.lines[0]).toMatchObject({ slot: 0, pattern: "solid" });
    expect(overlay.lines[1]).toMatchObject({ slot: 1, pattern: "dashed" });
    expect(rhymeSchemeChip(overlay)).toBe(
      "ABAB · 2 families · alternating rhyme (ABAB)",
    );
  });

  it("rhymeGroup/occurrence/isFirstOccurrence track the family in scope", () => {
    const overlay = buildRhymeSchemeOverlay(abab);
    expect(overlay.lines[0].rhymeGroup).toEqual([0, 2]);
    expect(overlay.lines[2].rhymeGroup).toEqual([0, 2]);
    // Shared instance: no quadratic per-line copies on a monorhyme.
    expect(overlay.lines[0].rhymeGroup).toBe(overlay.lines[2].rhymeGroup);
    expect(overlay.lines.map((l) => l.occurrence)).toEqual([1, 1, 2, 2]);
    expect(overlay.lines.map((l) => l.isFirstOccurrence)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(overlay.lines.map((l) => l.lineInStanza)).toEqual([0, 1, 2, 3]);
  });

  it("numeric familyIds are stringified; letters run past Z", () => {
    const spans = Array.from({ length: 28 }, (_, i) => end(i, i));
    const overlay = buildRhymeSchemeOverlay(spans);
    expect(overlay.lines[0].familyId).toBe("0");
    expect(overlay.lines[25].letter).toBe("Z");
    expect(overlay.lines[26].letter).toBe("AA");
    expect(overlay.lines[27].letter).toBe("AB");
    expect(overlay.lines.every((l) => l.status === "singleton")).toBe(true);
    expect(overlay.rhymedLines).toBe(0);
  });

  it("empty input and padded lineCount still produce aligned rows", () => {
    const empty = buildRhymeSchemeOverlay([]);
    expect(empty.lines).toEqual([]);
    expect(empty.stanzas).toEqual([]);
    expect(empty.scheme).toBe("");
    expect(empty.form).toBeNull();
    expect(rhymeSchemeChip(empty)).toBe("– · 0 families");

    const padded = buildRhymeSchemeOverlay([end(0, "a")], { lineCount: 3 });
    expect(gutterLetters(padded)).toEqual(["A", "–", "–"]);
    expect(padded.lines[1].status).toBe("unmatched");
    expect(padded.unmatchedLines).toBe(2);
  });

  it("out-of-range / non-integer span lines are ignored, bad lineCount throws", () => {
    const overlay = buildRhymeSchemeOverlay(
      [end(0, "a"), end(9, "b"), end(-1, "c"), end(1.5, "d")],
      { lineCount: 2 },
    );
    expect(gutterLetters(overlay)).toEqual(["A", "–"]);
    expect(() => buildRhymeSchemeOverlay([], { lineCount: -1 })).toThrow(
      RangeError,
    );
    expect(() => buildRhymeSchemeOverlay([], { lineCount: 2.5 })).toThrow(
      RangeError,
    );
  });
});

describe("slant marking", () => {
  it("prime is per line: perfect A, slant return A′; plain scheme unmarked", () => {
    const overlay = buildRhymeSchemeOverlay([
      end(0, "ight", { word: "night" }),
      end(1, "ay", { word: "day" }),
      end(2, "ight", { word: "life", kind: "slant" }),
      end(3, "ay", { word: "way" }),
    ]);
    expect(gutterLetters(overlay)).toEqual(["A", "B", "A′", "B"]);
    expect(overlay.scheme).toBe("ABAB"); // structural, no primes
    expect(overlay.displayScheme).toBe("ABA′B");
    expect(overlay.form).toBe("alternating rhyme (ABAB)");
    expect(overlay.lines[2]).toMatchObject({
      letter: "A",
      slant: true,
      quality: "slant",
      kind: "slant",
    });
    expect(overlay.lines[0]).toMatchObject({ slant: false, quality: "exact" });
    expect(overlay.slantLines).toBe(1);
    expect(overlay.stanzas[0].slantLines).toBe(1);
    expect(rhymeSchemeChip(overlay)).toContain("1 slant");
  });

  it("assonance/consonance are slant; near is its own unmarked quality", () => {
    expect(isSlantKind("slant")).toBe(true);
    expect(isSlantKind("assonance")).toBe(true);
    expect(isSlantKind("consonance")).toBe(true);
    expect(isSlantKind("near")).toBe(false);
    expect(isSlantKind("perfect")).toBe(false);
    expect(qualityForKind("multisyllabic")).toBe("exact");
    expect(qualityForKind("near")).toBe("near");
    expect(qualityForKind("identical")).toBe("none");

    const spans = [
      end(0, "a", { kind: "assonance" }),
      end(1, "a", { kind: "consonance" }),
      end(2, "b", { kind: "near" }),
      end(3, "b"),
    ];
    const overlay = buildRhymeSchemeOverlay(spans);
    expect(gutterLetters(overlay)).toEqual(["A′", "A′", "B", "B"]);
    expect(overlay.nearLines).toBe(1);
    expect(overlay.slantLines).toBe(2);

    const nearMarked = buildRhymeSchemeOverlay(spans, { nearAsSlant: true });
    expect(gutterLetters(nearMarked)).toEqual(["A′", "A′", "B′", "B"]);
    // nearAsSlant marks the display only; the slant flag stays honest.
    expect(nearMarked.lines[2].slant).toBe(false);
    expect(nearMarked.lines[2].quality).toBe("near");
  });

  it("markSlant off and custom marker keep flags but change display", () => {
    const spans = [end(0, "a", { kind: "slant" }), end(1, "a")];
    const off = buildRhymeSchemeOverlay(spans, { markSlant: false });
    expect(gutterLetters(off)).toEqual(["A", "A"]);
    expect(off.lines[0].slant).toBe(true);
    const custom = buildRhymeSchemeOverlay(spans, { slantMarker: "~" });
    expect(gutterLetters(custom)).toEqual(["A~", "A"]);
    expect(DEFAULT_SLANT_MARKER).toBe("′");
  });
});

describe("unmatched, identical, eye, singleton", () => {
  it("ABCB: singletons keep letters but are not rhymed lines", () => {
    const overlay = buildRhymeSchemeOverlay([
      end(0, "a"),
      end(1, "b"),
      end(2, "c"),
      end(3, "b"),
    ]);
    expect(overlay.scheme).toBe("ABCB");
    expect(overlay.form).toBe("ballad rhyme (ABCB)");
    expect(overlay.lines.map((l) => l.status)).toEqual([
      "singleton",
      "rhymed",
      "singleton",
      "rhymed",
    ]);
    expect(overlay.rhymedLines).toBe(2);
    expect(overlay.unmatchedLines).toBe(0);
  });

  it("identical ending gets no letter but an identical status; eye is unmatched", () => {
    const overlay = buildRhymeSchemeOverlay([
      end(0, "same", { kind: "identical", word: "home" }),
      end(1, "ove", { kind: "eye", word: "love" }),
      end(2, "ight", { word: "night" }),
      end(3, "ight", { word: "light" }),
    ]);
    expect(gutterLetters(overlay)).toEqual(["–", "–", "A", "A"]);
    expect(overlay.lines[0]).toMatchObject({
      status: "identical",
      letter: null,
      kind: "identical",
      word: "home",
      rhymeGroup: [],
      occurrence: 0,
    });
    expect(overlay.lines[1]).toMatchObject({
      status: "unmatched",
      letter: null,
      kind: null,
    });
    expect(overlay.identicalLines).toBe(1);
    expect(overlay.unmatchedLines).toBe(2);
    expect(overlay.familyCount).toBe(1);
  });

  it("a real end rhyme on the same line beats an identical span", () => {
    const overlay = buildRhymeSchemeOverlay([
      end(0, "same", { kind: "identical", word: "home" }),
      end(0, "ome", { word: "roam" }),
      end(1, "ome", { word: "foam" }),
    ]);
    expect(gutterLetters(overlay)).toEqual(["A", "A"]);
    expect(overlay.lines[0].status).toBe("rhymed");
  });

  it("strongest end span wins; ties go to the endmost span", () => {
    const overlay = buildRhymeSchemeOverlay([
      // Weaker slant family first, stronger perfect later on line 0.
      end(0, "weak", { kind: "slant", strength: 0.4, endChar: 20 }),
      end(0, "strong", { kind: "perfect", strength: 0.9, endChar: 14 }),
      end(1, "strong"),
      // Equal strength on line 2: the span ending later describes the line.
      end(2, "early", { endChar: 10 }),
      end(2, "late", { endChar: 16 }),
      end(3, "late"),
    ]);
    expect(overlay.lines[0].familyId).toBe("strong");
    expect(overlay.lines[2].familyId).toBe("late");
    expect(overlay.scheme).toBe("AABB");
  });
});

describe("stanza reset options", () => {
  const twoStanzas: RhymeSpanInput[] = [
    end(0, "ight"),
    end(1, "ay"),
    end(2, "ight"),
    end(3, "ay"),
    // Stanza 2: "ay" returns first, plus a new family "oo".
    end(4, "ay"),
    end(5, "oo"),
    end(6, "ay"),
    end(7, "oo"),
  ];

  it("reset (default): letters restart per stanza, groups stay in-stanza", () => {
    const overlay = buildRhymeSchemeOverlay(twoStanzas, {
      stanzaStarts: [4],
    });
    expect(overlay.reset).toBe("stanza");
    expect(overlay.scheme).toBe("ABAB / ABAB");
    // Same family "ay" is B in stanza 1 and A in stanza 2.
    expect(overlay.lines[1]).toMatchObject({ letter: "B", stanzaIndex: 0 });
    expect(overlay.lines[4]).toMatchObject({ letter: "A", stanzaIndex: 1 });
    expect(overlay.lines[4].rhymeGroup).toEqual([4, 6]);
    expect(overlay.lines[1].rhymeGroup).toEqual([1, 3]);
    expect(overlay.lines[4].lineInStanza).toBe(0);
    // Scope families: ight+ay, then ay+oo = 4; distinct ids = 3.
    expect(overlay.familyCount).toBe(4);
    expect(overlay.distinctFamilies).toBe(3);
    expect(overlay.stanzas.map((s) => s.form)).toEqual([
      "alternating rhyme (ABAB)",
      "alternating rhyme (ABAB)",
    ]);
    // No single whole-document form across reset stanzas.
    expect(overlay.form).toBeNull();
    expect(rhymeSchemeChip(overlay)).toContain("2 stanzas");
  });

  it("continuous: family keeps its letter, new families continue the alphabet", () => {
    const overlay = buildRhymeSchemeOverlay(twoStanzas, {
      stanzaStarts: [4],
      reset: "continuous",
    });
    expect(overlay.scheme).toBe("ABAB / BCBC");
    expect(overlay.lines[4]).toMatchObject({ letter: "B", stanzaIndex: 1 });
    expect(overlay.lines[5].letter).toBe("C");
    // Rhyme group spans stanzas in continuous mode.
    expect(overlay.lines[1].rhymeGroup).toEqual([1, 3, 4, 6]);
    expect(overlay.lines[4].occurrence).toBe(3);
    expect(overlay.familyCount).toBe(3);
    expect(overlay.distinctFamilies).toBe(3);
    // Whole-document letters ABABBCBC match no known form; each
    // stanza still classifies on its own (BCBC normalizes to ABAB).
    expect(overlay.form).toBeNull();
    expect(overlay.stanzas[1].form).toBe("alternating rhyme (ABAB)");
  });

  it("continuous form classifies across stanza breaks (ottava rima)", () => {
    const families = ["a", "b", "a", "b", "a", "b", "c", "c"];
    const spans = families.map((familyId, line) => end(line, familyId));
    const overlay = buildRhymeSchemeOverlay(spans, {
      stanzaStarts: [4],
      reset: "continuous",
    });
    expect(overlay.scheme).toBe("ABAB / ABCC");
    expect(overlay.form).toBe("ottava rima (ABABABCC)");
    const reset = buildRhymeSchemeOverlay(spans, { stanzaStarts: [4] });
    expect(reset.scheme).toBe("ABAB / ABCC");
    expect(reset.form).toBeNull(); // per-stanza forms only under reset
  });

  it("singleton scope follows the reset mode", () => {
    const spans = [end(0, "a"), end(1, "b"), end(2, "a"), end(3, "c")];
    const reset = buildRhymeSchemeOverlay(spans, { stanzaStarts: [2] });
    // "a" occurs once per stanza -> singleton in both under reset.
    expect(reset.lines[0].status).toBe("singleton");
    expect(reset.lines[2].status).toBe("singleton");
    expect(reset.rhymedLines).toBe(0);
    const continuous = buildRhymeSchemeOverlay(spans, {
      stanzaStarts: [2],
      reset: "continuous",
    });
    expect(continuous.lines[0].status).toBe("rhymed");
    expect(continuous.lines[2].status).toBe("rhymed");
    expect(continuous.scheme).toBe("AB / AC");
  });

  it("stanzaStarts are sanitized: unsorted, duplicates, out of range, 0", () => {
    const overlay = buildRhymeSchemeOverlay(abab, {
      stanzaStarts: [2, 0, 2, -3, 99, 1.5],
    });
    expect(overlay.stanzas).toHaveLength(2);
    expect(overlay.scheme).toBe("AB / AB");
    expect(overlay.lines.map((l) => l.stanzaIndex)).toEqual([0, 0, 1, 1]);
  });
});

describe("blank lines", () => {
  const docLines = [
    "walking through the night",
    "chasing down the day",
    "",
    "  ",
    "still chasing the day",
    "fading into night",
  ];
  const spans = [
    end(0, "ight"),
    end(1, "ay"),
    end(4, "ay"),
    end(5, "ight"),
  ];

  it("helpers find blanks and implied stanza starts", () => {
    expect(blankLineIndexes(docLines)).toEqual([2, 3]);
    expect(stanzaStartsFromBlankLines(docLines)).toEqual([4]);
    // Leading blanks do not create an empty first stanza.
    expect(stanzaStartsFromBlankLines(["", "a", "", "b"])).toEqual([3]);
    expect(stanzaStartsFromBlankLines(["a", "b"])).toEqual([]);
  });

  it("ForLines: blank rows are empty gutter cells and break stanzas", () => {
    const overlay = buildRhymeSchemeOverlayForLines(docLines, spans);
    expect(gutterLetters(overlay)).toEqual(["A", "B", "", "", "A", "B"]);
    expect(overlay.scheme).toBe("AB / AB");
    expect(overlay.lines[2]).toMatchObject({
      status: "blank",
      letter: null,
      lineInStanza: null,
    });
    expect(overlay.lines[4]).toMatchObject({ stanzaIndex: 1, lineInStanza: 0 });
    expect(overlay.stanzas).toHaveLength(2);
    expect(overlay.stanzas[0]).toMatchObject({ startLine: 0, endLine: 4, lineCount: 2 });
    expect(overlay.unmatchedLines).toBe(0);
  });

  it("continuous + blanks: letters survive the separator", () => {
    const overlay = buildRhymeSchemeOverlayForLines(docLines, spans, {
      reset: "continuous",
    });
    expect(gutterLetters(overlay)).toEqual(["A", "B", "", "", "B", "A"]);
    expect(overlay.scheme).toBe("AB / BA");
  });
});

describe("supplied rhymeColor assignments", () => {
  const spans: RhymeSpanInput[] = [
    internal(0, "inner", { word: "cold" }),
    end(0, "ight", { word: "night" }),
    end(1, "ay", { word: "day" }),
    end(2, "ight", { word: "light" }),
    end(3, "ay", { word: "way" }),
  ];

  it("continuous: letter/slot/pattern come from the assignment verbatim", () => {
    const assignments = assignFamilies(spans);
    // Internal-only "inner" appears first, so it holds letter A in the
    // assignment and the end families are B/C — gutter must agree
    // with the legend when assignments are supplied.
    expect(assignments.find((a) => a.familyId === "inner")?.letter).toBe("A");
    const overlay = buildRhymeSchemeOverlay(spans, {
      assignments,
      reset: "continuous",
    });
    expect(overlay.scheme).toBe("BCBC");
    const ight = assignments.find((a) => a.familyId === "ight");
    expect(overlay.lines[0]).toMatchObject({
      letter: ight?.letter,
      slot: ight?.slot,
      pattern: ight?.pattern,
      dimmed: false,
    });
    // Internal-only family is lettered in continuous mode.
    expect(overlay.lines[0].internal).toHaveLength(1);
    expect(overlay.lines[0].internal[0]).toMatchObject({
      familyId: "inner",
      letter: "A",
      display: "A",
      word: "cold",
    });
  });

  it("reset: letter is stanza-local, slot/pattern still from assignment", () => {
    const assignments = assignFamilies(spans);
    const overlay = buildRhymeSchemeOverlay(spans, { assignments });
    expect(overlay.scheme).toBe("ABAB");
    const ight = assignments.find((a) => a.familyId === "ight");
    expect(overlay.lines[0].letter).toBe("A");
    expect(overlay.lines[0].slot).toBe(ight?.slot);
    expect(overlay.lines[0].pattern).toBe(ight?.pattern);
    // Internal-only family has no end letter in this stanza.
    expect(overlay.lines[0].internal[0]).toMatchObject({
      letter: null,
      display: "",
    });
    expect(overlay.lines[0].internal[0].slot).not.toBeNull();
  });

  it("dimmed assignment keeps letter+pattern, slot null", () => {
    const many = Array.from({ length: 8 }, (_, i) => end(i, `fam${i}`));
    many.push(...Array.from({ length: 8 }, (_, i) => end(8 + i, `fam${i}`)));
    const assignments = assignFamilies(many);
    const overlay = buildRhymeSchemeOverlay(many, {
      assignments,
      reset: "continuous",
    });
    const dimmed = overlay.lines.find((l) => l.familyId === "fam7");
    expect(dimmed).toMatchObject({ letter: "H", slot: null, dimmed: true });
    expect(dimmed?.pattern).toBeTruthy();
    expect(dimmed?.display).toBe("H");
  });

  it("family missing from stale assignments gets a fresh unused letter", () => {
    const assignments = assignFamilies([end(0, "ight"), end(1, "ay")]);
    const overlay = buildRhymeSchemeOverlay(
      [end(0, "new"), end(1, "ight"), end(2, "ay"), end(3, "new")],
      { assignments, reset: "continuous" },
    );
    // A/B are taken by ight/ay; the newcomer must not steal one.
    expect(gutterLetters(overlay)).toEqual(["C", "A", "B", "C"]);
    expect(overlay.lines[0].slot).toBeNull();
    expect(overlay.lines[0].pattern).toBeTruthy();
  });
});

describe("internal rhymes", () => {
  it("never consume a scheme letter or override the end letter by default", () => {
    const overlay = buildRhymeSchemeOverlay([
      internal(0, "inner"),
      end(0, "ight"),
      end(1, "ay"),
      end(2, "ight"),
      end(3, "ay"),
    ]);
    expect(overlay.scheme).toBe("ABAB");
    expect(overlay.lines[0].internal[0]).toMatchObject({
      familyId: "inner",
      letter: null,
      slot: null,
    });
  });

  it("internal mark carries letter/slant when its family also ends lines", () => {
    const overlay = buildRhymeSchemeOverlay([
      end(0, "ight"),
      internal(1, "ight", { kind: "slant", word: "life" }),
      end(1, "ay"),
      end(2, "ight"),
      end(3, "ay"),
    ]);
    expect(overlay.lines[1].letter).toBe("B");
    expect(overlay.lines[1].internal[0]).toMatchObject({
      familyId: "ight",
      letter: "A",
      display: "A′",
      slant: true,
    });
  });

  it("includeInternal off, duplicates deduped, order by position", () => {
    const spans = [
      internal(0, "b", { startChar: 8, endChar: 11 }),
      internal(0, "a", { startChar: 2, endChar: 5 }),
      internal(0, "a", { startChar: 2, endChar: 5 }), // duplicate
      end(0, "ight"),
      end(1, "ight"),
    ];
    const overlay = buildRhymeSchemeOverlay(spans);
    expect(overlay.lines[0].internal.map((m) => m.familyId)).toEqual(["a", "b"]);
    const off = buildRhymeSchemeOverlay(spans, { includeInternal: false });
    expect(off.lines[0].internal).toEqual([]);
    expect(off.scheme).toBe("AA");
  });
});
