// Rap depth analyzer tests (wave 7, lane 7).
// Fixtures are hand-computed: multisyllabic word/phrase chains by
// rhyme-tail signature, internal-rhyme density per voice, punchline
// setup/payoff marker shapes, and hook return/repetition counts.
// The descriptive rule is asserted mechanically: no graded keys and
// no error language anywhere in the analysis output.
import { describe, expect, it } from "vitest";
import {
  PUNCHLINE_MARKERS,
  RAP_DEPTH_FEATURES,
  analyzeHookRepetition,
  analyzeRapDepth,
  detectPunchlineMarkers,
  findMultisyllabicChains,
  getPunchlineMarker,
  getRapDepthFeature,
  internalRhymeDensityByVoice,
  type RapDepthInput,
} from "../src/engine/rapDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const PRONS: Record<string, string | readonly string[]> = {
  better: "B EH1 T ER0",
  letter: "L EH1 T ER0",
  days: "D EY1 Z",
  phrase: "F R EY1 Z",
  counting: "K AW1 N T IH0 NG",
  writing: "R AY1 T IH0 NG",
  a: "AH0",
  gravity: "G R AE1 V AH0 T IY0",
  cavity: "K AE1 V AH0 T IY0",
  in: "IH1 N",
  the: "DH AH0",
  night: "N AY1 T",
  win: "W IH1 N",
  fight: "F AY1 T",
  light: "L AY1 T",
  back: "B AE1 K",
  chasing: "CH EY1 S IH0 NG",
  ready: "R EH1 D IY0",
  to: "T UW1",
  we: "W IY1",
  walk: "W AO1 K",
  long: "L AO1 NG",
  road: "R OW1 D",
  home: "HH OW1 M",
  record: ["R EH1 K ER0 D", "R IH0 K AO1 R D"],
  checkered: "CH EH1 K ER0 D",
};

const withProns = (partial: Partial<RapDepthInput>): RapDepthInput => ({
  lines: [],
  pronunciations: PRONS,
  ...partial,
});

describe("multisyllabic chains", () => {
  it("finds a phrase chain and folds the contained word chain into it", () => {
    const result = findMultisyllabicChains(
      withProns({ lines: ["counting better days", "writing a letter phrase"] }),
    );
    expect(result.chainCount).toBe(1);
    const chain = result.chains[0];
    expect(chain.shape).toBe("phrase");
    expect(chain.signature).toBe("EH T ER | EY Z");
    expect(chain.signatureBasis).toBe("phonetic");
    expect(chain.spanSyllables).toBe(3);
    expect(chain.wordCount).toBe(2);
    expect(chain.occurrences.map((o) => o.text)).toEqual([
      "better days",
      "letter phrase",
    ]);
    expect(chain.occurrences.map((o) => [o.lineIndex, o.wordStart, o.wordEnd])).toEqual([
      [0, 1, 3],
      [1, 2, 4],
    ]);
    expect(chain.occurrences.every((o) => o.endsLine)).toBe(true);
    expect(chain.distinctTextCount).toBe(2);
    expect(chain.estimated).toBe(false);
    expect(result.longestSpanSyllables).toBe(3);
  });

  it("finds word chains and phrase chains across voices", () => {
    const result = findMultisyllabicChains(
      withProns({
        lines: [
          { text: "falling gravity", voice: "narrator" },
          { text: "hollow cavity", voice: "character" },
          { text: "in the night", voice: "narrator" },
          { text: "win the fight", voice: "character" },
        ],
      }),
    );
    expect(result.chainCount).toBe(2);
    const [word, phrase] = result.chains;
    expect(word.shape).toBe("word");
    expect(word.signature).toBe("AE V AH T IY");
    expect(word.spanSyllables).toBe(3);
    expect(word.voices).toEqual(["narrator", "character"]);
    expect(word.lineDistance).toBe(1);
    expect(phrase.shape).toBe("phrase");
    expect(phrase.signature).toBe("IH N | AH | AY T");
    expect(phrase.occurrences.map((o) => o.text)).toEqual([
      "in the night",
      "win the fight",
    ]);
  });

  it("an article plus a one-syllable rhyme is not a multi", () => {
    const result = findMultisyllabicChains(
      withProns({ lines: ["the night", "a light"] }),
    );
    expect(result.chainCount).toBe(0);
    expect(result.longestSpanSyllables).toBeNull();
    expect(result.notes.join("\n")).toMatch(/No multisyllabic chain/);
  });

  it("identical repetition alone never makes a chain", () => {
    const result = findMultisyllabicChains(
      withProns({ lines: ["better days", "better days"] }),
    );
    expect(result.chainCount).toBe(0);
  });

  it("alternate pronunciations can carry the chain", () => {
    const result = findMultisyllabicChains(
      withProns({ lines: ["record", "checkered"] }),
    );
    expect(result.chainCount).toBe(1);
    expect(result.chains[0].signature).toBe("EH K ER D");
    expect(result.chains[0].spanSyllables).toBe(2);
  });

  it("spelling fallback is labeled estimated", () => {
    const result = findMultisyllabicChains({
      lines: ["better weather", "letter feather"],
    });
    expect(result.chainCount).toBe(1);
    expect(result.chains[0].signatureBasis).toBe("spelling");
    expect(result.chains[0].estimated).toBe(true);
    expect(result.chains[0].occurrences.map((o) => o.text)).toEqual([
      "better weather",
      "letter feather",
    ]);
    expect(result.notes.join("\n")).toMatch(/spelling tails/);
  });

  it("options bound the reading honestly", () => {
    const lines = ["counting better days", "writing a letter phrase"];
    const wordOnly = findMultisyllabicChains(
      withProns({ lines, maxPhraseWords: 1 }),
    );
    expect(wordOnly.chainCount).toBe(1);
    expect(wordOnly.chains[0].shape).toBe("word");
    expect(wordOnly.chains[0].signature).toBe("EH T ER");

    const tooLong = findMultisyllabicChains(
      withProns({ lines, minChainSpanSyllables: 4 }),
    );
    expect(tooLong.chainCount).toBe(0);

    const capped = findMultisyllabicChains(
      withProns({
        lines: [...lines, "gravity", "cavity"],
        maxChains: 1,
      }),
    );
    expect(capped.chainCount).toBe(1);
    expect(capped.truncated).toBe(true);
    expect(capped.notes.join("\n")).toMatch(/capped/);
  });

  it("a provider function is consulted like the map", () => {
    const result = findMultisyllabicChains({
      lines: ["gravity", "cavity"],
      pronunciationProvider: (word) => PRONS[word],
    });
    expect(result.chainCount).toBe(1);
    expect(result.chains[0].estimated).toBe(false);
  });
});

describe("internal rhyme density per voice", () => {
  const twoVoices = withProns({
    lines: [
      {
        text: "back in the night chasing the light ready to fight",
        voice: "narrator",
      },
      { text: "we walk the long road home", voice: "character" },
    ],
  });

  it("hand-computed density for each voice, first-appearance order", () => {
    const result = internalRhymeDensityByVoice(twoVoices);
    expect(result.byVoice.map((v) => v.voice)).toEqual([
      "narrator",
      "character",
    ]);
    const [narrator, character] = result.byVoice;
    // night / light rhyme inside the line; fight is the end word.
    expect(narrator.wordCount).toBe(10);
    expect(narrator.syllableCount).toBe(12);
    expect(narrator.internalTokenCount).toBe(2);
    expect(narrator.familyCount).toBe(1);
    expect(narrator.familyKinds).toEqual({ perfect: 1 });
    expect(narrator.internalPer100Words).toBe(20);
    expect(narrator.internalPer100Syllables).toBeCloseTo(200 / 12, 6);
    expect(narrator.shareOfLinesWithInternalRhyme).toBe(1);
    expect(result.lines[0].internalWords).toEqual(["night", "light"]);
    expect(result.lines[0].endWordRhymesInternally).toBe(true);

    // walk/long and road/home are assonance, outside default strictness.
    expect(character.internalTokenCount).toBe(0);
    expect(character.internalPer100Words).toBe(0);
    expect(character.label).toMatch(/no internal rhyme observed/);

    expect(result.overall.voice).toBe("all voices");
    expect(result.overall.wordCount).toBe(16);
    expect(result.overall.internalTokenCount).toBe(2);
    expect(result.overall.linesWithInternalRhyme).toBe(1);
    expect(result.overall.shareOfLinesWithInternalRhyme).toBe(0.5);
    expect(result.estimated).toBe(false);
  });

  it("loosening strictness admits assonance links", () => {
    const result = internalRhymeDensityByVoice({
      ...twoVoices,
      strictness: 0.4,
    });
    const character = result.byVoice[1];
    // walk + long inside; road inside, home at the end.
    expect(character.internalTokenCount).toBe(3);
    expect(character.familyKinds).toEqual({ assonance: 2 });
  });

  it("tightening strictness removes slant links, never invents them", () => {
    const lines = [{ text: "night light fight", voice: "solo" }];
    const loose = internalRhymeDensityByVoice(withProns({ lines }));
    expect(loose.byVoice[0].internalTokenCount).toBe(2);
    const tight = internalRhymeDensityByVoice(
      withProns({ lines, strictness: 0.9 }),
    );
    // night/light/fight are perfect rhymes, so they survive tightening.
    expect(tight.byVoice[0].internalTokenCount).toBe(2);
  });

  it("repetition is not internal rhyme; unattributed is the default voice", () => {
    const result = internalRhymeDensityByVoice(
      withProns({ lines: ["night night night"] }),
    );
    expect(result.byVoice).toHaveLength(1);
    expect(result.byVoice[0].voice).toBe("unattributed");
    expect(result.byVoice[0].internalTokenCount).toBe(0);

    const named = internalRhymeDensityByVoice(
      withProns({ lines: ["night light"], defaultVoice: "lead" }),
    );
    expect(named.byVoice[0].voice).toBe("lead");
    expect(named.byVoice[0].internalTokenCount).toBe(1);
  });

  it("spelling fallback counts and labels itself", () => {
    const result = internalRhymeDensityByVoice({
      lines: [{ text: "cat sat on the mat", voice: "solo" }],
    });
    expect(result.byVoice[0].internalTokenCount).toBe(2);
    expect(result.byVoice[0].familyKinds).toEqual({ "spelling-match": 1 });
    expect(result.estimated).toBe(true);
    expect(result.lines[0].estimated).toBe(true);
  });

  it("a known word never links to an unknown word", () => {
    const result = internalRhymeDensityByVoice({
      lines: ["night light"],
      pronunciations: { night: PRONS.night },
    });
    expect(result.overall.internalTokenCount).toBe(0);
    expect(result.notes.join("\n")).toMatch(/never link/);
  });

  it("blank lines belong to no voice and dilute nothing", () => {
    const result = internalRhymeDensityByVoice(
      withProns({
        lines: [
          { text: "night light fight", voice: "solo" },
          "",
          { text: "   ", voice: "ghost" },
        ],
      }),
    );
    expect(result.byVoice.map((v) => v.voice)).toEqual(["solo"]);
    expect(result.byVoice[0].lineCount).toBe(1);
    expect(result.byVoice[0].shareOfLinesWithInternalRhyme).toBe(1);
    expect(result.lines).toHaveLength(3);
    expect(result.overall.lineCount).toBe(1);
  });

  it("very long lines are read on exact tails, with a note", () => {
    const line = Array.from({ length: 200 }, (_, i) =>
      i % 2 === 0 ? "night" : "light",
    ).join(" ");
    const result = internalRhymeDensityByVoice(withProns({ lines: [line] }));
    expect(result.overall.internalTokenCount).toBe(199);
    expect(result.notes.join("\n")).toMatch(/exact rhyme tails only/);
  });
});

describe("punchline setup/payoff markers", () => {
  const lines = [
    "Who kept the fire through the longest night?",
    "We kept it burning like a lantern",
    "They say the winter took the letters, the lantern, the coat",
    "We stayed.",
    "One rule for the road: never trust the quiet",
    "We kept the fire burning (all night)",
    "And the whole street heard the bell!",
    "If the river takes the bridge — call that a warning",
    "And the last thing the house said was:",
    "Nothing at all",
  ];

  it("marks each shape and pairs setup with payoff as candidates", () => {
    const result = detectPunchlineMarkers({ lines });
    expect(result.countsByMarker["question-setup"]).toBe(1);
    expect(result.countsByMarker["reported-setup"]).toBe(1);
    expect(result.countsByMarker["list-build"]).toBe(1);
    expect(result.countsByMarker["conditional-setup"]).toBe(1);
    expect(result.countsByMarker["pause-setup"]).toBe(1);
    expect(result.countsByMarker["simile-payoff"]).toBe(1);
    expect(result.countsByMarker["short-payoff"]).toBe(2);
    expect(result.countsByMarker["colon-reveal"]).toBe(1);
    expect(result.countsByMarker["dash-reveal"]).toBe(1);
    expect(result.countsByMarker["naming-payoff"]).toBe(1);
    expect(result.countsByMarker["parenthetical-tag"]).toBe(1);
    expect(result.countsByMarker["exclamation-payoff"]).toBe(1);
    expect(result.countsByRole.setup).toBe(5);
    expect(result.countsByRole.payoff).toBe(8);

    const shapes = result.pairs.map((pair) => pair.shape);
    expect(shapes).toContain("question setup → simile payoff");
    expect(shapes).toContain(
      "reported setup + list build → short payoff line",
    );
    expect(shapes).toContain("lead clause → colon reveal");
    expect(shapes).toContain(
      "conditional setup → dash reveal + naming payoff",
    );
    expect(shapes).toContain("pause setup → short payoff line");
    expect(result.pairs).toHaveLength(5);
    expect(result.pairs.every((pair) => pair.certainty === "candidate")).toBe(
      true,
    );
    const sameLine = result.pairs.find(
      (pair) => pair.setupLineIndex === pair.payoffLineIndex,
    );
    expect(sameLine?.distanceLines).toBe(0);
    expect(result.notes.join("\n")).toMatch(/does not judge/);
  });

  it("plain narrative lines carry no pair, described plainly", () => {
    const result = detectPunchlineMarkers({
      lines: [
        "The train left the station before the rain",
        "We walked the long road back to the house",
      ],
    });
    expect(result.pairs).toHaveLength(0);
    expect(result.notes.join("\n")).toMatch(/No setup\/payoff shape/);
  });

  it("a clock time is not a colon reveal", () => {
    const result = detectPunchlineMarkers({
      lines: ["We left the station at 3:30 in the morning"],
    });
    expect(result.countsByMarker["colon-reveal"]).toBe(0);
    expect(result.pairs).toHaveLength(0);
  });

  it("marker catalog is complete with provenance and limits", () => {
    expect(PUNCHLINE_MARKERS).toHaveLength(12);
    for (const info of PUNCHLINE_MARKERS) {
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(getPunchlineMarker(info.id)).toBe(info);
    }
    expect(getPunchlineMarker("nope")).toBeNull();
  });
});

describe("hook repetition", () => {
  const hookLines = [
    "we rise we rise",
    "through the smoke we rise",
    "we rise we rise",
    "hold the fire line",
  ];
  const song: RapDepthInput = {
    title: "We Rise",
    lines: [
      { text: "we rise at dawn", section: "Verse 1", sectionKind: "verse" },
      { text: "the street was quiet", section: "Verse 1", sectionKind: "verse" },
      ...hookLines.map((text) => ({ text, section: "Hook", sectionKind: "hook" })),
      { text: "verse two opens", section: "Verse 2", sectionKind: "verse" },
      { text: "another road", section: "Verse 2", sectionKind: "verse" },
      { text: "another town", section: "Verse 2", sectionKind: "verse" },
      ...hookLines.map((text) => ({ text, section: "Hook", sectionKind: "hook" })),
      { text: "bridge line", section: "Bridge", sectionKind: "bridge" },
      ...[
        "we rise we rise",
        "through the smoke we rise",
        "we rise we rise",
        "hold the winter line",
      ].map((text) => ({ text, section: "Hook 2", sectionKind: "hook" })),
    ],
  };

  it("blocks, returns, gaps, and shares are hand-counted", () => {
    const result = analyzeHookRepetition(song);
    expect(result.hookBlocks).toHaveLength(3);
    expect(result.hookBlocks[0].pattern).toBe("ABAC");
    expect(result.hookBlocks[0].uniqueLineCount).toBe(3);
    expect(result.hookBlocks[0].repeatedLineCount).toBe(2);
    expect(result.hookLineCount).toBe(12);
    expect(result.totalLineCount).toBe(18);
    expect(result.hookShareOfLines).toBeCloseTo(12 / 18, 6);
    expect(result.firstHookLineIndex).toBe(2);
    expect(result.gapsBetweenReturns).toEqual([3, 1]);
    expect(result.meanGapBetweenReturns).toBe(2);

    expect(result.returns).toHaveLength(2);
    expect(result.returns[0].exactRepeat).toBe(true);
    expect(result.returns[0].sharedLineShare).toBe(1);
    expect(result.returns[1].exactRepeat).toBe(false);
    expect(result.returns[1].sharedLineShare).toBe(0.75);
    expect(result.returns[1].tokenJaccard).toBeCloseTo(7 / 9, 6);
    expect(result.returns[1].addedLines).toEqual(["hold the winter line"]);
    expect(result.returns[1].droppedLines).toEqual(["hold the fire line"]);
    expect(result.label).toMatch(/1 of 2 returns repeat/);
  });

  it("repeated lines and maximal phrases inside the hook", () => {
    const result = analyzeHookRepetition(song);
    const top = result.repeatedLines[0];
    expect(top.normalizedText).toBe("we rise we rise");
    expect(top.count).toBe(6);
    expect(top.shareOfHookLines).toBe(0.5);
    expect(result.uniqueHookLineShare).toBeCloseTo(4 / 12, 6);
    expect(result.repeatedHookLineShare).toBeCloseTo(11 / 12, 6);

    const phrases = result.repeatedPhrases.map((p) => p.phrase);
    expect(phrases).toContain("we rise we rise");
    expect(phrases).toContain("through the smoke we rise");
    // "we rise" is folded into the longer repeated phrases carrying it.
    expect(phrases).not.toContain("we rise");
    const whole = result.repeatedPhrases.find(
      (p) => p.phrase === "we rise we rise",
    );
    expect(whole?.count).toBe(6);
    expect(whole?.blockIndexes).toEqual([0, 1, 2]);
  });

  it("title phrase is counted in the hook and across the piece", () => {
    const result = analyzeHookRepetition(song);
    expect(result.titlePhrase?.title).toBe("We Rise");
    // 2 per "we rise we rise" line (6 lines) + 1 per smoke line (3).
    expect(result.titlePhrase?.occurrencesInHook).toBe(15);
    // Plus once in the opening verse line.
    expect(result.titlePhrase?.occurrencesOverall).toBe(16);
  });

  it("unlabeled repetition is not promoted to a hook", () => {
    const result = analyzeHookRepetition({
      title: "We Rise",
      lines: ["we rise we rise", "verse line", "we rise we rise"],
    });
    expect(result.hookBlocks).toHaveLength(0);
    expect(result.firstHookLineIndex).toBeNull();
    expect(result.hookShareOfLines).toBe(0);
    expect(result.titlePhrase?.occurrencesInHook).toBe(0);
    expect(result.titlePhrase?.occurrencesOverall).toBe(4);
    expect(result.notes.join("\n")).toMatch(/not promoted to a hook/);
  });

  it("chorus kind without a label still reads as a hook block", () => {
    const result = analyzeHookRepetition({
      lines: [
        { text: "sing it back", sectionKind: "chorus" },
        { text: "sing it back", sectionKind: "chorus" },
        { text: "verse words", sectionKind: "verse" },
      ],
    });
    expect(result.hookBlocks).toHaveLength(1);
    expect(result.hookBlocks[0].label).toBe("chorus");
    expect(result.hookBlocks[0].pattern).toBe("AA");
    expect(result.returns).toHaveLength(0);
    expect(result.notes.join("\n")).toMatch(/appears once/);
  });

  it("a blank line separates hook blocks", () => {
    const result = analyzeHookRepetition({
      lines: [
        { text: "we rise", section: "Hook", sectionKind: "hook" },
        { text: "", section: "Hook", sectionKind: "hook" },
        { text: "we rise", section: "Hook", sectionKind: "hook" },
      ],
    });
    expect(result.hookBlocks).toHaveLength(2);
    expect(result.gapsBetweenReturns).toEqual([1]);
    expect(result.returns[0].exactRepeat).toBe(true);
  });
});

describe("aggregator and descriptive invariants", () => {
  const input = withProns({
    title: "Better Days",
    lines: [
      { text: "counting better days", voice: "narrator", section: "Verse 1", sectionKind: "verse" },
      { text: "writing a letter phrase", voice: "narrator", section: "Verse 1", sectionKind: "verse" },
      { text: "back in the night chasing the light ready to fight", voice: "character", section: "Hook", sectionKind: "hook" },
      { text: "back in the night chasing the light ready to fight", voice: "character", section: "Hook", sectionKind: "hook" },
    ],
  });

  it("one parse feeds all four readings with coverage", () => {
    const analysis = analyzeRapDepth(input);
    expect(analysis.version).toBe("rap-depth-1");
    expect(analysis.chains.chainCount).toBeGreaterThanOrEqual(1);
    expect(analysis.internal.byVoice.map((v) => v.voice)).toEqual([
      "narrator",
      "character",
    ]);
    expect(analysis.hook.hookBlocks).toHaveLength(1);
    expect(analysis.hook.titlePhrase).not.toBeNull();
    expect(analysis.coverage.totalTokens).toBe(7 + 20);
    expect(analysis.coverage.knownPronunciationTokens).toBe(27);
    expect(analysis.coverage.unknownWordCount).toBe(0);
    expect(analysis.estimated).toBe(false);
    expect(analysis.summary).toHaveLength(4);
    expect(analysis.assumptions.join("\n")).toMatch(/never assigned/);
  });

  it("is deterministic", () => {
    expect(analyzeRapDepth(input)).toEqual(analyzeRapDepth(input));
  });

  it("empty input reads as empty, with no NaN anywhere", () => {
    const analysis = analyzeRapDepth({ lines: [] });
    expect(analysis.chains.chainCount).toBe(0);
    expect(analysis.internal.byVoice).toEqual([]);
    expect(analysis.internal.overall.internalPer100Words).toBe(0);
    expect(analysis.punchline.pairs).toEqual([]);
    expect(analysis.hook.hookBlocks).toEqual([]);
    expect(analysis.hook.meanGapBetweenReturns).toBeNull();
    const serialized = JSON.stringify(analysis);
    expect(serialized).not.toMatch(/NaN|Infinity/);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeRapDepth(input);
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
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
  });

  it("feature catalog names traditions, detection, and limits", () => {
    expect(RAP_DEPTH_FEATURES).toHaveLength(4);
    for (const info of RAP_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.provenance.licenseLane).toBe("original");
      expect(getRapDepthFeature(info.id)).toBe(info);
      expect(errorLanguageIn(info.definition)).toBeNull();
      expect(errorLanguageIn(info.detection)).toBeNull();
      expect(errorLanguageIn(info.limits)).toBeNull();
    }
    expect(getRapDepthFeature("nope")).toBeNull();
  });
});
