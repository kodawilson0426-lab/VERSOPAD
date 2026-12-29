/*
 * Wave 7 lane 5 tests: poem depth (poemDepth.ts) — descriptive
 * scansion, enjambment/caesura markers, imagery senses tagging.
 * The contract under test matches poemForms.ts: describe, never
 * grade; estimates are labeled; a small lexicon's silence is
 * reported as a limit of the lens, not of the poem.
 */
import { describe, expect, it } from "vitest";
import {
  IMAGERY_LEXICON,
  SENSES,
  analyzePoemDepth,
  classifyLineEnding,
  estimateWordStress,
  findCaesurae,
  readMeter,
  scanLine,
  scansionMarks,
  tagImagery,
} from "../src/journal/poemDepth";

// ---------------------------------------------------------------------------
// word stress estimation
// ---------------------------------------------------------------------------

describe("estimateWordStress", () => {
  it("leaves function words unstressed and stresses content monosyllables", () => {
    expect(estimateWordStress("the")).toMatchObject({ pattern: "0", source: "function-word" });
    expect(estimateWordStress("night")).toMatchObject({ pattern: "1", source: "monosyllable" });
  });

  it("uses the common-word table for late-stressed everyday words", () => {
    expect(estimateWordStress("again")).toMatchObject({ pattern: "01", source: "common-word" });
    expect(estimateWordStress("tomorrow")).toMatchObject({ pattern: "010", source: "common-word" });
    expect(estimateWordStress("silence")).toMatchObject({ pattern: "10", source: "common-word" });
  });

  it("falls back to suffix heuristics, labeled as heuristic", () => {
    // -ic pulls stress to the syllable before it.
    expect(estimateWordStress("fantastic")).toMatchObject({ pattern: "010", source: "heuristic" });
    // -ity pulls stress three syllables from the end.
    const university = estimateWordStress("university");
    expect(university.source).toBe("heuristic");
    expect(university.pattern[2]).toBe("1");
    // Plain polysyllables default to first-syllable stress.
    expect(estimateWordStress("lantern").pattern).toBe("10");
  });

  it("prefers a caller lookup and ignores malformed lookup results", () => {
    const lookup = (w: string) => (w === "banana" ? "010" : null);
    expect(estimateWordStress("banana", lookup)).toMatchObject({
      pattern: "010",
      syllables: 3,
      source: "lookup",
    });
    const broken = () => "banana!";
    expect(estimateWordStress("night", broken).source).toBe("monosyllable");
  });

  it("gives zero syllables for non-words", () => {
    expect(estimateWordStress("123")).toMatchObject({ syllables: 0, pattern: "" });
  });
});

// ---------------------------------------------------------------------------
// scansion + meter reading
// ---------------------------------------------------------------------------

describe("scanLine / readMeter", () => {
  it("scans a clean iambic line and names it", () => {
    const scan = scanLine("the night is dark and cold");
    expect(scan.pattern).toBe("010101");
    expect(scan.marks).toBe("˘ ´ ˘ ´ ˘ ´");
    expect(scan.meter.name).toBe("iambic trimeter");
    expect(scan.meter.fit).toBe(1);
    expect(scan.meter.beats).toBe(3);
    expect(scan.estimated).toBe(true);
    expect(scan.groundedShare).toBe(1);
  });

  it("recognizes trochaic, anapestic, and dactylic shapes", () => {
    expect(scanLine("darkness falls and silence deepens").meter.name).toBe(
      "trochaic tetrameter",
    );
    expect(scanLine("in the dark of the night").meter.name).toBe("anapestic dimeter");
    expect(scanLine("beautiful silence is").meter.name).toBe("dactylic dimeter");
  });

  it("keeps pentameter pentameter under a feminine ending", () => {
    const scan = scanLine("the night is dark and cold and deep and silent");
    expect(scan.pattern).toBe("01010101010");
    expect(scan.meter.name).toBe("iambic pentameter");
    expect(scan.meter.feet).toBe(5);
    expect(scan.meter.notes.join(" ")).toContain("feminine ending");
  });

  it("notes an opening inversion against an iambic reading", () => {
    const scan = scanLine("silent the night and cold the deep");
    expect(scan.meter.foot).toBe("iamb");
    expect(scan.meter.notes.join(" ")).toContain("opening inversion");
  });

  it("describes a pattern no foot fits by its beats instead of forcing a name", () => {
    const meter = readMeter("1100110011");
    expect(meter.foot).toBeNull();
    expect(meter.name).toContain("mixed stress pattern");
    expect(meter.name).toContain("6 beats");
  });

  it("handles empty and single-syllable lines", () => {
    expect(readMeter("").name).toBe("no syllables to scan");
    expect(readMeter("1").name).toBe("single syllable");
    expect(scanLine("").pattern).toBe("");
  });

  it("reports how much of a line rests on the heuristic", () => {
    const scan = scanLine("fantastic night");
    expect(scan.pattern).toBe("0101");
    expect(scan.groundedShare).toBeCloseTo(0.25);
  });

  it("is not 'estimated' when a lookup covers every word", () => {
    const table: Record<string, string> = { the: "0", night: "1" };
    const scan = scanLine("the night", (w) => table[w] ?? null);
    expect(scan.estimated).toBe(false);
    expect(scan.pattern).toBe("01");
  });

  it("renders secondary stress distinctly", () => {
    expect(scansionMarks("201")).toBe("` ˘ ´");
  });
});

// ---------------------------------------------------------------------------
// enjambment
// ---------------------------------------------------------------------------

describe("classifyLineEnding", () => {
  it("marks terminal punctuation end-stopped, even inside quotes", () => {
    expect(classifyLineEnding("the night is dark.", "cold wind", true).kind).toBe("end-stopped");
    expect(classifyLineEnding('she said "go."', "and went", true).kind).toBe("end-stopped");
    expect(classifyLineEnding("wait…", "for it", true).kind).toBe("end-stopped");
  });

  it("marks comma, semicolon, colon, and dash endings as paused", () => {
    expect(classifyLineEnding("the night is dark,", "and cold", true).kind).toBe("paused");
    expect(classifyLineEnding("the night is dark;", "the wind", true).kind).toBe("paused");
    expect(classifyLineEnding("one thing:", "the road", true).kind).toBe("paused");
    expect(classifyLineEnding("the night —", "the cold", true).kind).toBe("paused");
  });

  it("marks a plain carry-over enjambed and says why", () => {
    const ending = classifyLineEnding(
      "I carried the lantern through the field",
      "and set it down",
      true,
    );
    expect(ending.kind).toBe("enjambed");
    expect(ending.reasons.join(" ")).toContain("lowercase");
  });

  it("marks endings on words the sentence cannot rest on strongly enjambed", () => {
    const ending = classifyLineEnding("I walked into the", "dark and kept going", true);
    expect(ending.kind).toBe("strongly-enjambed");
    expect(ending.reasons.join(" ")).toContain("“the”");
  });

  it("marks a hyphenated split strongly enjambed", () => {
    expect(classifyLineEnding("the wan-", "dering road", true).kind).toBe("strongly-enjambed");
  });

  it("distinguishes stanza breaks and the poem's close", () => {
    expect(classifyLineEnding("the night is dark", "a new stanza", false).kind).toBe(
      "stanza-break",
    );
    expect(classifyLineEnding("the night is dark.", "a new stanza", false).kind).toBe(
      "end-stopped",
    );
    expect(classifyLineEnding("the last line", null, false).kind).toBe("poem-close");
  });
});

// ---------------------------------------------------------------------------
// caesura
// ---------------------------------------------------------------------------

describe("findCaesurae", () => {
  it("finds internal pauses with strength and syllable position", () => {
    const caesurae = findCaesurae("the night is dark, and cold; the wind");
    expect(caesurae).toHaveLength(2);
    expect(caesurae[0]).toMatchObject({
      punctuation: ",",
      strength: "light",
      syllablesBefore: 4,
      syllablesAfter: 4,
    });
    expect(caesurae[0].fraction).toBeCloseTo(0.5);
    expect(caesurae[1]).toMatchObject({ punctuation: ";", strength: "strong" });
  });

  it("treats dashes and ellipses as strong pauses", () => {
    const caesurae = findCaesurae("the road — the long road … home");
    expect(caesurae.map((c) => c.strength)).toEqual(["strong", "strong"]);
  });

  it("skips line-final punctuation and commas inside numbers", () => {
    expect(findCaesurae("the night is dark,")).toHaveLength(0);
    expect(findCaesurae("a thousand, no — 1,000 stars")).toHaveLength(2);
    expect(findCaesurae("1000 stars above")).toHaveLength(0);
  });

  it("returns nothing for a line without internal punctuation", () => {
    expect(findCaesurae("the night is dark and cold")).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// imagery senses
// ---------------------------------------------------------------------------

describe("tagImagery", () => {
  it("tags words by sense with offsets", () => {
    const tags = tagImagery("the bright moon and the whisper of rain");
    const bySense = (sense: string) => tags.filter((t) => t.sense === sense).map((t) => t.base);
    expect(bySense("sight")).toEqual(expect.arrayContaining(["bright", "moon"]));
    expect(bySense("sound")).toEqual(expect.arrayContaining(["whisper", "rain"]));
    expect(bySense("smell")).toContain("rain");
    const bright = tags.find((t) => t.base === "bright");
    expect(bright?.offset).toBe(4);
  });

  it("matches simple inflections back to lexicon base forms", () => {
    const tags = tagImagery("glowing stars above running rivers");
    expect(tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ word: "glowing", base: "glow", sense: "sight" }),
        expect.objectContaining({ word: "stars", base: "star", sense: "sight" }),
        expect.objectContaining({ word: "running", base: "run", sense: "movement" }),
        expect.objectContaining({ word: "rivers", base: "river", sense: "movement" }),
      ]),
    );
  });

  it("lets one word carry several senses", () => {
    const senses = tagImagery("a sharp word").map((t) => t.sense);
    expect(senses).toEqual(expect.arrayContaining(["sound", "taste", "touch"]));
  });

  it("accepts caller-extended lexicon entries", () => {
    const tags = tagImagery("moonlight on the tongue", { taste: ["moonlight"] });
    expect(tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ base: "moonlight", sense: "taste" }),
        expect.objectContaining({ base: "tongue", sense: "taste" }),
      ]),
    );
  });

  it("keeps the lexicon small and covers every sense", () => {
    for (const sense of SENSES) {
      expect(IMAGERY_LEXICON[sense].length).toBeGreaterThanOrEqual(15);
      expect(IMAGERY_LEXICON[sense].length).toBeLessThanOrEqual(40);
    }
  });
});

// ---------------------------------------------------------------------------
// whole-poem analysis
// ---------------------------------------------------------------------------

const POEM = [
  "the night is dark and cold",
  "the wind is sharp and thin.",
  "",
  "the moon is pale and high,",
  "the road is long and still",
].join("\n");

describe("analyzePoemDepth", () => {
  it("combines scansion, endings, caesurae, and imagery per line", () => {
    const analysis = analyzePoemDepth(POEM);
    expect(analysis.lines).toHaveLength(4);
    expect(analysis.stanzaSizes).toEqual([2, 2]);
    expect(analysis.lines[0].ending.kind).toBe("enjambed");
    expect(analysis.lines[1].ending.kind).toBe("end-stopped");
    expect(analysis.lines[2].ending.kind).toBe("paused");
    expect(analysis.lines[3].ending.kind).toBe("poem-close");
    expect(analysis.lines[0].scansion.meter.name).toBe("iambic trimeter");
    expect(analysis.lines[2].imagery.map((t) => t.base)).toContain("moon");
  });

  it("summarizes dominant meter, enjambment share, and senses", () => {
    const { summary } = analyzePoemDepth(POEM);
    expect(summary.dominantMeter).toBe("iambic trimeter");
    expect(summary.dominantMeterLines).toBe(4);
    expect(summary.averageSyllables).toBe(6);
    expect(summary.averageBeats).toBe(3);
    expect(summary.enjambmentShare).toBeCloseTo(1 / 3);
    expect(summary.endingCounts).toMatchObject({
      enjambed: 1,
      "end-stopped": 1,
      paused: 1,
      "poem-close": 1,
    });
    expect(summary.senseCounts.sight).toBeGreaterThan(0);
    // "sharp" earns taste/touch/sound tags; no smell words appear.
    expect(summary.sensesAbsent).toContain("smell");
    expect(summary.estimated).toBe(true);
  });

  it("names no dominant meter when lines disagree", () => {
    const mixed = [
      "darkness falls and silence deepens",
      "in the dark of the night",
      "beautiful silence is",
      "the night is dark and cold",
    ].join("\n");
    const { summary } = analyzePoemDepth(mixed);
    expect(summary.dominantMeter).toBeNull();
    expect(summary.description).toContain("No single meter");
  });

  it("counts caesurae across the poem", () => {
    const { summary } = analyzePoemDepth("the night, the cold; the wind\nthe road home");
    expect(summary.caesuraCount).toBe(2);
    expect(summary.linesWithCaesura).toBe(1);
  });

  it("describes without grade language and blames the lexicon, not the poem", () => {
    const { summary } = analyzePoemDepth(POEM);
    expect(summary.description).not.toMatch(/\b(score|fail|wrong|bad|weak|error)\b/i);
    expect(summary.description).toContain("lexicon");
  });

  it("handles an empty draft", () => {
    const analysis = analyzePoemDepth("  \n\n");
    expect(analysis.lines).toEqual([]);
    expect(analysis.summary.lineCount).toBe(0);
    expect(analysis.summary.dominantMeter).toBeNull();
    expect(analysis.summary.description).toContain("Empty draft");
  });
});
