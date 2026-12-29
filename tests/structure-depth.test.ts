// Song-structure tests (wave 16, lane 6).
// Fixtures are hand-computed: a ten-section pop shape with label and
// kind letter forms, chorus returns and bar shares, letter-form
// named matches (AABA, ABAB, ABA, rondo, arch), parsing of structure
// text and lyric documents, unread input listed with reasons, totals
// null where a length is unstated, repeats expanded on request only,
// a stated intensity arc, and tempo-derived seconds only where bars,
// bpm, and beats per bar are all stated.
// No grading: labels pass the error-language gate and readings carry
// no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_EXPANDED_SECTIONS,
  MAX_STRUCTURE_SECTIONS,
  classifySectionLabel,
  compareStructures,
  describeStructure,
  expandStructure,
  letterFor,
  letterFormOf,
  parseDocumentSections,
  parseSectionChunk,
  parseStructureText,
  reverseStructure,
  rotateStructure,
} from "../src/music/structureDepth";
import { errorLanguageIn } from "../src/engine/gates";

const POP =
  "Intro:4, Verse 1:16, Pre-Chorus:8, Chorus:8, Verse 2:16, " +
  "Pre-Chorus:8, Chorus:8, Bridge:8, Final Chorus:8, Outro:4";

describe("the ten-section pop shape", () => {
  it("sequence, both letter forms, and named matches", () => {
    const reading = describeStructure(POP);
    expect(reading.sectionCount).toBe(10);
    expect(reading.sequence.kinds).toEqual([
      "intro", "verse", "pre-chorus", "chorus", "verse",
      "pre-chorus", "chorus", "bridge", "chorus", "outro",
    ]);
    // Numbered verses and the final chorus differ as labels...
    expect(reading.sequence.labelForm).toBe("ABCDECDFGH");
    // ...and match as kinds.
    expect(reading.sequence.kindForm).toBe("ABCDBCDEDF");
    expect(reading.sequence.openingKind).toBe("intro");
    expect(reading.sequence.closingKind).toBe("outro");
    expect(reading.sequence.framedBySameKind).toBe(false);
    expect(reading.distinctKinds).toBe(6);
    expect(reading.distinctLabels).toBe(8);
    expect(reading.namedForms.map((f) => f.id)).toEqual([
      "verse-prechorus-chorus-cycle",
      "intro-outro-frame",
    ]);
    expect(reading.label).toContain("88 stated bars");
    expect(reading.label).toContain("not graded");
  });

  it("kind use: chorus returns, shares, and first arrival", () => {
    const reading = describeStructure(POP);
    const chorus = reading.kindUses.find((u) => u.kind === "chorus");
    expect(chorus?.count).toBe(3);
    expect(chorus?.positions).toEqual([3, 6, 8]);
    expect(chorus?.share).toBe(0.3);
    expect(chorus?.firstArrivalShare).toBe(0.3);
    expect(chorus?.barsKnown).toBe(24);
    expect(chorus?.shareOfKnownBars).toBe(0.2727);
    expect(chorus?.returns).toEqual([
      { from: 3, to: 6, sectionsBetween: 2, barsToNextStart: 32 },
      { from: 6, to: 8, sectionsBetween: 1, barsToNextStart: 16 },
    ]);
    const verse = reading.kindUses.find((u) => u.kind === "verse");
    expect(verse?.count).toBe(2);
    expect(reading.labelUses.find((u) => u.label === "Chorus")?.count).toBe(2);
    expect(reading.labelUses.find((u) => u.label === "Final Chorus")?.kind)
      .toBe("chorus");
  });

  it("transitions, runs, patterns, placement, symmetry, lengths", () => {
    const reading = describeStructure(POP);
    expect(reading.transitions.total).toBe(9);
    expect(reading.transitions.distinct).toBe(7);
    expect(reading.transitions.selfTransitions).toBe(0);
    expect(reading.transitions.listed[0]).toMatchObject({
      from: "verse", to: "pre-chorus", count: 2, positions: [1, 4],
    });
    expect(reading.runs).toHaveLength(10);
    expect(reading.patterns.patternCount).toBe(3);
    expect(reading.patterns.listed[0]).toEqual({
      sequence: ["verse", "pre-chorus", "chorus"],
      length: 3,
      count: 2,
      positions: [1, 4],
    });
    expect(reading.placement.midpointBySections).toEqual({
      index: 5, kind: "pre-chorus", label: "Pre-Chorus",
    });
    expect(reading.placement.midpointByBars).toEqual({
      index: 4, kind: "verse", label: "Verse 2", offsetBars: 8,
    });
    expect(reading.placement.barsBeforeFirstChorusOrHook).toBe(28);
    expect(reading.landmarks).toMatchObject({
      firstVerse: 1, firstPreChorus: 2, firstChorus: 3, firstHook: null,
      firstBridge: 7, lastChorus: 8, bridgeIndices: [7],
    });
    expect(reading.symmetry.mirrorAgreement).toEqual({
      compared: 5, agreed: 1, share: 0.2,
    });
    expect(reading.symmetry.halves).toEqual({
      halfLength: 5, middleIndex: null,
      identicalKinds: false, identicalLabels: false,
    });
    expect(reading.totals.bars).toEqual({
      known: 88, total: 88, complete: true,
      sectionsStating: 10, sectionsMissing: 0,
    });
    expect(reading.barLengths).toEqual({
      count: 10, mean: 8.8, median: 8, min: 4, max: 16,
      stdev: 3.9192, longestIndex: 1, shortestIndex: 0,
    });
  });
});

describe("classification and parsing", () => {
  it("aliases, variants, modifiers, and custom labels", () => {
    expect(classifySectionLabel("Verse 2")).toEqual({
      kind: "verse", variant: 2, baseLabel: "Verse",
    });
    expect(classifySectionLabel("Final Chorus").kind).toBe("chorus");
    expect(classifySectionLabel("Pre Chorus").kind).toBe("pre-chorus");
    expect(classifySectionLabel("Middle 8").kind).toBe("bridge");
    expect(classifySectionLabel("ad-libs").kind).toBe("ad-libs");
    expect(classifySectionLabel("Rain Room")).toEqual({
      kind: "custom", variant: null, baseLabel: "Rain Room",
    });
    const stated = describeStructure([
      { label: "Rain Room", kind: "bridge" },
      { kind: "chorus" },
    ]);
    expect(stated.sections[0]).toMatchObject({
      kind: "bridge", kindSource: "stated", label: "Rain Room",
    });
    expect(stated.sections[1]).toMatchObject({ kind: "chorus", label: "chorus" });
  });

  it("hook, chorus, and refrain stay distinct kinds", () => {
    const reading = describeStructure("Verse Hook Verse Chorus Verse Refrain");
    expect(reading.sequence.kinds).toEqual([
      "verse", "hook", "verse", "chorus", "verse", "refrain",
    ]);
    expect(reading.distinctKinds).toBe(4);
    expect(reading.landmarks.firstHook).toBe(1);
    expect(reading.landmarks.firstChorus).toBe(3);
  });

  it("structure text: separators, whitespace, brackets, bars, repeats", () => {
    expect(parseSectionChunk("Chorus:8x2")).toEqual({
      label: "Chorus", bars: 8, repeatCount: 2,
    });
    expect(parseSectionChunk("Bridge (4 bars)")).toEqual({
      label: "Bridge", bars: 4,
    });
    expect(parseSectionChunk("Verse 16 bars")).toEqual({
      label: "Verse", bars: 16,
    });
    expect(parseSectionChunk("  ")).toBeNull();
    expect(
      parseStructureText("Intro Verse 1 Pre Chorus Chorus").map((s) => s.label),
    ).toEqual(["Intro", "Verse 1", "Pre Chorus", "Chorus"]);
    expect(
      parseStructureText("[Verse 1] [Final Chorus x2]").map((s) => s.label),
    ).toEqual(["Verse 1", "Final Chorus"]);
    expect(
      parseStructureText("Verse -> Chorus -> Bridge").map((s) => s.label),
    ).toEqual(["Verse", "Chorus", "Bridge"]);
  });

  it("lyric documents: headers, preamble, line and word counts", () => {
    const sections = parseDocumentSections(
      [
        "spoken opening line",
        "",
        "[Verse 1]",
        "first line here",
        "second line",
        "",
        "CHORUS",
        "sing it loud",
      ].join("\n"),
    );
    expect(sections).toEqual([
      { label: "(unlabeled opening)", kind: "unlabeled", lines: 1, words: 3 },
      { label: "Verse 1", lines: 2, words: 5 },
      { label: "CHORUS", lines: 1, words: 3 },
    ]);
    const reading = describeStructure(sections);
    expect(reading.sequence.kinds).toEqual(["unlabeled", "verse", "chorus"]);
    expect(reading.totals.lines.total).toBe(4);
    expect(reading.totals.words.total).toBe(11);
    expect(reading.lineLengths.longestIndex).toBe(1);

    const bare = parseDocumentSections("just words here\nmore words");
    expect(bare).toEqual([
      { label: "(unlabeled opening)", kind: "unlabeled", lines: 2, words: 5 },
    ]);
    expect(parseDocumentSections("")).toEqual([]);
    expect(
      parseDocumentSections("Verse 2:\na line\n**Bridge**\nanother").map(
        (s) => s.label,
      ),
    ).toEqual(["Verse 2", "Bridge"]);
  });
});

describe("letter forms and named shapes", () => {
  it("letter assignment past Z and identity returns", () => {
    expect(letterFor(0)).toBe("A");
    expect(letterFor(25)).toBe("Z");
    expect(letterFor(26)).toBe("AA");
    expect(letterFormOf(["verse", "chorus", "verse", "chorus"])).toBe("ABAB");
    expect(letterFormOf([])).toBe("");
  });

  it("AABA, ABAB alternation, ABA, rondo, arch", () => {
    const aaba = describeStructure("Head Head Solo Head");
    expect(aaba.sequence.labelForm).toBe("AABA");
    expect(aaba.namedForms.map((f) => f.id)).toContain("aaba");

    const abab = describeStructure("Verse Chorus Verse Chorus");
    expect(abab.sequence.labelForm).toBe("ABAB");
    expect(abab.namedForms.map((f) => f.id)).toEqual([
      "abab", "verse-chorus-alternation", "verse-to-chorus-pairing",
    ]);

    const aba = describeStructure("Head Solo Head");
    expect(aba.sequence.labelForm).toBe("ABA");
    expect(aba.namedForms.map((f) => f.id)).toContain("ternary-aba");
    expect(aba.sequence.framedBySameLabel).toBe(true);

    const rondo = describeStructure("Chorus Verse Chorus Bridge Chorus");
    expect(rondo.sequence.labelForm).toBe("ABACA");
    expect(rondo.namedForms.map((f) => f.id)).toContain("rondo-letters");

    const arch = describeStructure("Intro Verse Chorus Verse Intro");
    expect(arch.sequence.labelForm).toBe("ABCBA");
    expect(arch.namedForms.map((f) => f.id)).toContain("arch-letters");
    expect(arch.symmetry.labelPalindrome).toBe(true);
    expect(arch.symmetry.kindPalindrome).toBe(true);
    expect(arch.symmetry.mirrorAgreement).toEqual({
      compared: 2, agreed: 2, share: 1,
    });
    expect(arch.symmetry.halves.middleIndex).toBe(2);
  });

  it("one kind throughout, no returns, binary, ABBA, ABCB", () => {
    const strophic = describeStructure("Verse Verse Verse");
    expect(strophic.sequence.labelForm).toBe("AAA");
    expect(strophic.namedForms.map((f) => f.id)).toEqual(["one-kind-throughout"]);
    expect(strophic.runs).toEqual([
      { kind: "verse", label: "Verse", startIndex: 0, length: 3 },
    ]);
    expect(strophic.transitions.selfTransitions).toBe(2);

    const through = describeStructure("Intro Verse Bridge Outro");
    expect(through.namedForms.map((f) => f.id)).toEqual([
      "no-label-returns", "intro-outro-frame",
    ]);
    expect(describeStructure("Verse Chorus").namedForms.map((f) => f.id))
      .toContain("binary-ab");
    expect(describeStructure("Verse Chorus Chorus Verse").sequence.labelForm)
      .toBe("ABBA");
    expect(
      describeStructure("Verse Chorus Bridge Chorus").namedForms.map((f) => f.id),
    ).toContain("abcb");
  });

  it("custom labels stay distinct in the kind form", () => {
    const reading = describeStructure("Rain Room, Verse, Rain Room, Glass Hall");
    expect(reading.sequence.kinds).toEqual(["custom", "verse", "custom", "custom"]);
    expect(reading.sequence.kindForm).toBe("ABAC");
    expect(reading.transitions.listed).toContainEqual(
      expect.objectContaining({ from: "Rain Room", to: "verse", count: 1 }),
    );
    expect(reading.assumptions.join(" ")).toContain("Custom labels");
  });
});

describe("honesty: unread input and unstated lengths", () => {
  it("unread counted with reasons; totals null where unstated", () => {
    const reading = describeStructure([
      { label: "Verse", bars: 16 },
      "Chorus",
      42,
      "",
      { bars: 8 },
      { label: "Rain Room", bars: -2, intensity: Number.NaN },
    ]);
    expect(reading.sectionCount).toBe(3);
    expect(reading.unread.map((u) => u.index)).toEqual([2, 3, 4]);
    expect(reading.unread[0].reason).toContain("no section label");
    expect(reading.unread[2].reason).toContain("no label or kind");
    expect(reading.totals.bars).toEqual({
      known: 16, total: null, complete: false,
      sectionsStating: 1, sectionsMissing: 2,
    });
    expect(reading.placement.midpointByBars).toBeNull();
    expect(reading.placement.barsBeforeFirstChorusOrHook).toBe(16);
    const verse = reading.kindUses.find((u) => u.kind === "verse");
    expect(verse?.shareOfKnownBars).toBe(1);
    expect(reading.assumptions.join(" ")).toContain("bars");
    expect(reading.assumptions.join(" ")).toContain("intensity");
    expect(reading.intensity.shape).toBe("none");
  });

  it("empty and single-section readings", () => {
    const empty = describeStructure([]);
    expect(empty.sectionCount).toBe(0);
    expect(empty.sequence.labelForm).toBe("");
    expect(empty.totals.bars.total).toBeNull();
    expect(empty.namedForms).toEqual([]);
    expect(empty.placement.midpointBySections).toBeNull();
    expect(empty.label).toContain("No sections");

    const single = describeStructure("Chorus");
    expect(single.namedForms).toEqual([]);
    expect(single.sequence.framedBySameKind).toBe(false);
    expect(single.placement.midpointBySections).toEqual({
      index: 0, kind: "chorus", label: "Chorus",
    });
    expect(single.transitions.total).toBe(0);
  });
});

describe("repeats, transforms, intensity, tempo", () => {
  it("written sequence read as written; expansion on request", () => {
    const reading = describeStructure("Verse, Chorus x2, Bridge");
    expect(reading.sectionCount).toBe(3);
    expect(reading.expandedSectionCount).toBe(4);
    const expanded = expandStructure("Verse, Chorus x2, Bridge");
    expect(expanded.sections.map((s) => s.label)).toEqual([
      "Verse", "Chorus", "Chorus", "Bridge",
    ]);
    expect(expanded.sections[1].repeatCount).toBeUndefined();
    expect(expanded.truncated).toBe(false);

    const capped = expandStructure([
      { label: "Chorus", repeatCount: MAX_EXPANDED_SECTIONS },
      { label: "Verse" },
    ]);
    expect(capped.sections).toHaveLength(MAX_EXPANDED_SECTIONS);
    expect(capped.truncated).toBe(true);
    expect(capped.description).toContain(String(MAX_EXPANDED_SECTIONS + 1));
  });

  it("reverse and rotate carry lengths along", () => {
    const reversed = reverseStructure("Intro:4, Verse:16, Outro:4");
    expect(reversed.sections.map((s) => [s.label, s.bars])).toEqual([
      ["Outro", 4], ["Verse", 16], ["Intro", 4],
    ]);
    expect(
      rotateStructure("Verse Chorus Bridge", 1).sections.map((s) => s.label),
    ).toEqual(["Chorus", "Bridge", "Verse"]);
    expect(
      rotateStructure("Verse Chorus Bridge", -1).sections.map((s) => s.label),
    ).toEqual(["Bridge", "Verse", "Chorus"]);
    const refused = rotateStructure("Verse Chorus", 1.5);
    expect(refused.sections).toEqual([]);
    expect(refused.unread[0].reason).toContain("whole number");
  });

  it("stated intensity arc, complete and partial", () => {
    const arc = describeStructure([
      { label: "Intro", intensity: 2 },
      { label: "Verse", intensity: 5 },
      { label: "Chorus", intensity: 9 },
      { label: "Bridge", intensity: 5 },
      { label: "Outro", intensity: 2 },
    ]);
    expect(arc.intensity).toMatchObject({
      stated: 5, complete: true, min: 2, max: 9, peakIndex: 2,
      directions: { rising: 2, falling: 2, same: 0 }, shape: "arch",
    });
    const partial = describeStructure([
      { label: "Verse", intensity: 3 },
      { label: "Chorus" },
      { label: "Bridge", intensity: 7 },
    ]);
    expect(partial.intensity.values).toEqual([3, null, 7]);
    expect(partial.intensity.shape).toBe("rising");
    expect(partial.intensity.complete).toBe(false);
    expect(partial.assumptions.join(" ")).toContain("fills in none");
  });

  it("tempo-derived seconds only with bars, bpm, and beats stated", () => {
    const derived = describeStructure("Verse:16, Chorus:16", {
      bpm: 120, beatsPerBar: 4,
    });
    expect(derived.tempo).toEqual({
      bpm: 120, beatsPerBar: 4, secondsPerBar: 2, derivedTotalSeconds: 64,
    });
    const signature = describeStructure("Verse:16, Chorus:16", {
      bpm: 120, timeSignature: "6/8",
    });
    expect(signature.tempo.beatsPerBar).toBe(6);
    expect(signature.tempo.derivedTotalSeconds).toBe(96);
    expect(signature.assumptions.join(" ")).toContain("time signature");

    const incomplete = describeStructure("Verse:16, Chorus", {
      bpm: 120, beatsPerBar: 4,
    });
    expect(incomplete.tempo.derivedTotalSeconds).toBeNull();
    const refused = describeStructure("Verse:16", { bpm: 0, beatsPerBar: 4 });
    expect(refused.tempo.bpm).toBeNull();
    expect(refused.assumptions.join(" ")).toContain("bpm");
  });
});

describe("comparison", () => {
  it("divergence, transitions, and bar difference", () => {
    const comparison = compareStructures(
      "Verse:16, Chorus:8, Verse:16, Chorus:8",
      "Verse:16, Chorus:8, Bridge:8, Chorus:8",
    );
    expect(comparison.sameKindSequence).toBe(false);
    expect(comparison.sameLabelForm).toBe(false);
    expect(comparison.firstKindDivergence).toBe(2);
    expect(comparison.transitions.shared).toEqual(["verse → chorus"]);
    expect(comparison.transitions.onlyFirst).toEqual(["chorus → verse"]);
    expect(comparison.transitions.onlySecond).toEqual([
      "bridge → chorus", "chorus → bridge",
    ]);
    expect(comparison.bars).toEqual({ first: 48, second: 40, difference: -8 });
    expect(comparison.label).toContain("section 3");
  });

  it("same kinds under different labels", () => {
    const comparison = compareStructures("Verse 1 Chorus", "Verse 2 Chorus");
    expect(comparison.sameKindSequence).toBe(true);
    expect(comparison.sameLabelSequence).toBe(false);
    expect(comparison.sameLabelForm).toBe(true);
    expect(comparison.firstKindDivergence).toBeNull();
    expect(comparison.bars.difference).toBeNull();
  });
});

describe("bounds and descriptive contract", () => {
  it("input past the cap is counted, not read", () => {
    const reading = describeStructure(
      Array.from({ length: MAX_STRUCTURE_SECTIONS + 1 }, () => "Verse"),
    );
    expect(reading.requestedSections).toBe(MAX_STRUCTURE_SECTIONS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.sectionCount).toBe(MAX_STRUCTURE_SECTIONS);
    expect(reading.assumptions.join(" ")).toContain("capped");
  });

  it("pattern lengths outside 2–12 are set aside and named", () => {
    const reading = describeStructure("Verse Chorus Verse Chorus", {
      patternSectionLengths: [99, 2],
    });
    expect(reading.patterns.searchedLengths).toEqual([2]);
    expect(reading.assumptions.join(" ")).toContain("99");
  });

  it("no grading keys anywhere in the reading or comparison", () => {
    const forbidden = [
      "score", "rank", "grade", "severity", "error", "correct", "fix", "level",
    ];
    const collectKeys = (value: unknown, into: Set<string>) => {
      if (Array.isArray(value)) {
        for (const entry of value) collectKeys(entry, into);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          into.add(key);
          collectKeys(entry, into);
        }
      }
    };
    const keys = new Set<string>();
    collectKeys(describeStructure(POP, { bpm: 120, beatsPerBar: 4 }), keys);
    collectKeys(compareStructures("Verse Chorus", "Chorus Verse"), keys);
    collectKeys(expandStructure("Chorus x2"), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeStructure(
      [{ label: "Rain Room", bars: -1 }, 7, "Chorus"],
      { bpm: -3, timeSignature: "waltz", patternSectionLengths: [99] },
    );
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      ...reading.namedForms.map((f) => `${f.name} ${f.description}`),
      compareStructures("Verse", "Chorus Bridge").label,
      expandStructure("Chorus x2").description,
      reverseStructure("Verse Chorus").description,
      rotateStructure("Verse Chorus", 1.5).description,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
