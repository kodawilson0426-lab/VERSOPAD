// Sound depth analyzer tests (wave 14, lane 2).
// Fixtures are hand-computed from the spelling rules: every counted
// word's sounds were derived by hand (silver S IH L V ER, streets
// S T R IY T S, under AH N D ER, and so on) and the distributions,
// clusters, chains, and shares below follow from those readings.
// The descriptive rule is asserted mechanically: no graded keys and
// no error language.
import { describe, expect, it } from "vitest";
import {
  CONSONANT_CLASSES,
  CONSONANT_CLASS_IDS,
  SIBILANT_SOUNDS,
  SOUND_DEPTH_FEATURES,
  SOUND_DEPTH_FUNCTION_WORDS,
  SOUND_VOWELS,
  analyzeAlliteration,
  analyzeAssonance,
  analyzeConsonance,
  analyzeSoundDepth,
  analyzeSoundTexture,
  consonantClassOfSound,
  estimateSpellingSounds,
  estimateWordSounds,
  getConsonantClass,
  getSoundDepthFeature,
  getSoundVowel,
  isSibilantSound,
  isVoicedConsonant,
  isVoicelessConsonant,
  normalizeSoundWord,
  readWordSounds,
  type SoundDepthInput,
} from "../src/engine/soundDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";
import { ARPABET_CONSONANTS, ARPABET_VOWELS } from "../src/wordlab/phonetics";

// Hand-derived readings for the fixture's counted words:
// silver S IH L V ER · streets S T R IY T S · under AH N D ER ·
// slow S L OW · sky S K AY | rain R EY N · stays S T EY Z ·
// late L EY T · plain P L EY N | amber AE M B ER ·
// avenues AE V EH N UW Z · open OW P AH N | soft S AO F T ·
// shells SH EH L Z · shimmer SH IH M ER · shore SH AO R |
// bright B R AY T · bread B R EH D · bold B OW L D ·
// brass B R AE S | long L AO NG · song S AO NG · dark D AA R K.
// Function words set aside: a; the, on, the; by, the; and; a, in, the.
const FIXTURE: SoundDepthInput = {
  lines: [
    { text: "silver streets under a slow sky", section: "Verse", voice: "A" },
    { text: "the rain stays late on the plain", section: "Verse", voice: "A" },
    { text: "amber avenues open", section: "Hook", voice: "B" },
    { text: "soft shells shimmer by the shore", section: "Hook", voice: "B" },
    { text: "bright bread and bold brass", section: "Verse", voice: "A" },
    { text: "a long song in the dark", section: "Hook", voice: "B" },
  ],
};

describe("spelling-to-sound estimation", () => {
  it("reads silent letters, digraphs, and soft consonants", () => {
    expect(estimateSpellingSounds("knight")).toEqual(["N", "AY", "T"]);
    expect(estimateSpellingSounds("write")).toEqual(["R", "AY", "T"]);
    expect(estimateSpellingSounds("phone")).toEqual(["F", "OW", "N"]);
    expect(estimateSpellingSounds("city")).toEqual(["S", "IH", "T", "IY"]);
    expect(estimateSpellingSounds("cat")).toEqual(["K", "AE", "T"]);
    expect(estimateSpellingSounds("gentle")).toEqual([
      "JH", "EH", "N", "T", "AH", "L",
    ]);
    expect(estimateSpellingSounds("get")).toEqual(["G", "EH", "T"]);
    expect(estimateSpellingSounds("church")).toEqual(["CH", "ER", "CH"]);
    expect(estimateSpellingSounds("judge")).toEqual(["JH", "AH", "JH"]);
    expect(estimateSpellingSounds("lamb")).toEqual(["L", "AE", "M"]);
    expect(estimateSpellingSounds("hymn")).toEqual(["HH", "IH", "M"]);
    expect(estimateSpellingSounds("queue")).toEqual(["K", "Y", "UW"]);
  });

  it("reads vowel teams, r-colored vowels, and magic e", () => {
    expect(estimateSpellingSounds("rain")).toEqual(["R", "EY", "N"]);
    expect(estimateSpellingSounds("late")).toEqual(["L", "EY", "T"]);
    expect(estimateSpellingSounds("hoping")).toEqual([
      "HH", "OW", "P", "IH", "NG",
    ]);
    expect(estimateSpellingSounds("hopping")).toEqual([
      "HH", "AA", "P", "IH", "NG",
    ]);
    expect(estimateSpellingSounds("table")).toEqual([
      "T", "EY", "B", "AH", "L",
    ]);
    expect(estimateSpellingSounds("apple")).toEqual([
      "AE", "P", "AH", "L",
    ]);
    expect(estimateSpellingSounds("bird")).toEqual(["B", "ER", "D"]);
    expect(estimateSpellingSounds("dark")).toEqual(["D", "AA", "R", "K"]);
    expect(estimateSpellingSounds("shore")).toEqual(["SH", "AO", "R"]);
    expect(estimateSpellingSounds("sky")).toEqual(["S", "K", "AY"]);
    expect(estimateSpellingSounds("happy")).toEqual(["HH", "AE", "P", "IY"]);
    expect(estimateSpellingSounds("valley")).toEqual([
      "V", "AE", "L", "IY",
    ]);
    expect(estimateSpellingSounds("down")).toEqual(["D", "AW", "N"]);
    expect(estimateSpellingSounds("own")).toEqual(["OW", "N"]);
    expect(estimateSpellingSounds("nation")).toEqual([
      "N", "EY", "SH", "AH", "N",
    ]);
    expect(estimateSpellingSounds("question")).toEqual([
      "K", "W", "EH", "S", "CH", "AH", "N",
    ]);
    expect(estimateSpellingSounds("soft")).toEqual(["S", "AO", "F", "T"]);
    expect(estimateSpellingSounds("long")).toEqual(["L", "AO", "NG"]);
  });

  it("voices endings by the sound before them", () => {
    expect(estimateSpellingSounds("dogs")).toEqual(["D", "AA", "G", "Z"]);
    expect(estimateSpellingSounds("cats")).toEqual(["K", "AE", "T", "S"]);
    expect(estimateSpellingSounds("bus")).toEqual(["B", "AH", "S"]);
    expect(estimateSpellingSounds("his")).toEqual(["HH", "IH", "Z"]);
    expect(estimateSpellingSounds("walked")).toEqual([
      "W", "AO", "K", "T",
    ]);
    expect(estimateSpellingSounds("wanted")).toEqual([
      "W", "AO", "N", "T", "IH", "D",
    ]);
    expect(estimateSpellingSounds("played")).toEqual(["P", "L", "EY", "D"]);
    expect(estimateSpellingSounds("watches")).toEqual([
      "W", "AO", "CH", "IH", "Z",
    ]);
    expect(estimateSpellingSounds("makes")).toEqual(["M", "EY", "K", "S"]);
    expect(estimateSpellingSounds("loves")).toEqual(["L", "AH", "V", "Z"]);
  });

  it("normalizes case, accents, and possessives", () => {
    expect(normalizeSoundWord("Knight's")).toBe("knight");
    expect(normalizeSoundWord("café")).toBe("cafe");
    expect(normalizeSoundWord("don't")).toBe("dont");
    expect(normalizeSoundWord("  Silver ")).toBe("silver");
    expect(normalizeSoundWord("123")).toBe("");
    expect(estimateSpellingSounds("")).toEqual([]);
  });

  it("word readings expose onset, primary vowel, and closing sound", () => {
    const streets = estimateWordSounds("streets");
    expect(streets.sounds).toEqual(["S", "T", "R", "IY", "T", "S"]);
    expect(streets.onset).toBe("S T R");
    expect(streets.onsetKind).toBe("consonant");
    expect(streets.initialSound).toBe("S");
    expect(streets.primaryVowel).toBe("IY");
    expect(streets.finalConsonant).toBe("S");
    expect(streets.syllables).toBe(1);
    expect(streets.source).toBe("spelling");
    expect(streets.estimated).toBe(true);

    const amber = estimateWordSounds("amber");
    expect(amber.onset).toBe("AE");
    expect(amber.onsetKind).toBe("vowel");
    expect(amber.initialSound).toBe("AE");
    expect(amber.vowels).toEqual(["AE", "ER"]);
    expect(amber.finalConsonant).toBeNull();
    expect(amber.finalSound).toBe("ER");
    expect(amber.syllables).toBe(2);
  });

  it("supplied pronunciations supersede spelling and carry stress", () => {
    const about = readWordSounds("about", "AH0 B AW1 T");
    expect(about.source).toBe("pronunciation");
    expect(about.estimated).toBe(false);
    // The stressed vowel, not the opening schwa spelling would give.
    expect(about.primaryVowel).toBe("AW");
    expect(estimateWordSounds("about").primaryVowel).toBe("AE");

    const knight = readWordSounds("knight", "N AY1 T");
    expect(knight.initialSound).toBe("N");

    // An unparsable pronunciation falls back, labeled estimated.
    const fallback = readWordSounds("knight", "not arpabet!!");
    expect(fallback.source).toBe("spelling");
    expect(fallback.estimated).toBe(true);
    expect(fallback.sounds).toEqual(["N", "AY", "T"]);
  });
});

describe("alliteration", () => {
  it("distributes opening sounds over counted words", () => {
    const result = analyzeAlliteration(FIXTURE);
    expect(result.writtenLineCount).toBe(6);
    expect(result.countedWordCount).toBe(23);
    expect(result.distinctSoundCount).toBe(10);
    expect(
      result.distribution.map((entry) => [entry.sound, entry.wordCount]),
    ).toEqual([
      ["S", 7],
      ["B", 4],
      ["SH", 3],
      ["AE", 2],
      ["L", 2],
      ["AH", 1],
      ["D", 1],
      ["OW", 1],
      ["P", 1],
      ["R", 1],
    ]);
    expect(result.mostFrequentSounds).toEqual(["S"]);
    const s = result.distribution[0];
    expect(s.wordShare).toBeCloseTo(7 / 23);
    expect(s.distinctWordCount).toBe(7);
    expect(s.lineCount).toBe(4);
    expect(s.firstLineIndex).toBe(0);
    expect(s.lastLineIndex).toBe(5);
    // Present lines 1,2, then absent, back in 4, absent, back in 6.
    expect(s.returnCount).toBe(2);
  });

  it("finds clusters, chains, adjacent pairs, and runs", () => {
    const result = analyzeAlliteration(FIXTURE);
    expect(
      result.clusters.map((cluster) => [
        cluster.lineIndex,
        cluster.sound,
        cluster.count,
      ]),
    ).toEqual([
      [0, "S", 4],
      [2, "AE", 2],
      [3, "SH", 3],
      [4, "B", 4],
    ]);
    expect(result.clusters[0].words).toEqual([
      "silver",
      "streets",
      "slow",
      "sky",
    ]);
    expect(result.clusters[0].shareOfLine).toBeCloseTo(4 / 5);
    expect(result.linesWithClusterCount).toBe(4);
    expect(result.linesWithClusterShare).toBeCloseTo(4 / 6);

    expect(
      result.chains.map((chain) => [
        chain.lineIndex,
        chain.sound,
        chain.length,
      ]),
    ).toEqual([
      [0, "S", 4],
      [4, "B", 4],
      [3, "SH", 3],
      [2, "AE", 2],
    ]);
    const silverChain = result.chains[0];
    expect(silverChain.words).toEqual(["silver", "streets", "slow", "sky"]);
    expect(silverChain.spanWords).toBe(5);
    expect(silverChain.density).toBeCloseTo(4 / 5);
    expect(result.longestChains.map((chain) => chain.sound)).toEqual([
      "S",
      "B",
    ]);
    // silver-streets, slow-sky, amber-avenues, shells-shimmer,
    // shimmer-shore, and three B neighbors in line 5.
    expect(result.adjacentPairCount).toBe(8);
    expect(result.runs).toEqual([
      { sound: "S", startLineIndex: 0, endLineIndex: 1, length: 2 },
    ]);
  });

  it("reports vowel openings and repeated onset clusters", () => {
    const result = analyzeAlliteration(FIXTURE);
    // under, amber, avenues, open.
    expect(result.vowelOpeningWordCount).toBe(4);
    expect(result.vowelOpeningShare).toBeCloseTo(4 / 23);
    expect(
      result.onsetDistribution.slice(0, 5).map((entry) => [
        entry.onset,
        entry.count,
      ]),
    ).toEqual([
      ["B R", 3],
      ["S", 3],
      ["SH", 3],
      ["AE", 2],
      ["L", 2],
    ]);
    expect(result.onsetDistribution).toHaveLength(15);
    expect(
      result.repeatedOnsets.map((entry) => [
        entry.lineIndex,
        entry.onset,
        entry.count,
      ]),
    ).toEqual([
      [2, "AE", 2],
      [3, "SH", 3],
      [4, "B R", 3],
    ]);
    expect(result.repeatedOnsets[2].words).toEqual([
      "bright",
      "bread",
      "brass",
    ]);
  });

  it("profiles lines, sections, and voices", () => {
    const result = analyzeAlliteration(FIXTURE);
    expect(result.lineProfiles).toHaveLength(6);
    expect(result.lineProfiles[0].countedWordCount).toBe(5);
    expect(result.lineProfiles[0].dominantSounds).toEqual(["S"]);
    expect(result.lineProfiles[0].clusterSounds).toEqual(["S"]);
    expect(result.lineProfiles[1].clusterSounds).toEqual([]);
    expect(
      result.sectionProfiles.map((profile) => [
        profile.label,
        profile.countedWordCount,
        profile.leadingSounds,
      ]),
    ).toEqual([
      ["Verse", 13, ["S"]],
      ["Hook", 10, ["SH"]],
    ]);
    expect(
      result.voiceProfiles.map((profile) => [
        profile.label,
        profile.countedWordCount,
        profile.leadingSounds,
      ]),
    ).toEqual([
      ["A", 13, ["S"]],
      ["B", 10, ["SH"]],
    ]);
  });

  it("chain options tighten length and gap as configured", () => {
    const strict = analyzeAlliteration({
      ...FIXTURE,
      minChainLength: 3,
      maxChainGapWords: 0,
    });
    // With no gap allowed the S chain splits at "under" into two
    // pairs, both under the length floor; B and SH still chain.
    expect(
      strict.chains.map((chain) => [chain.lineIndex, chain.sound, chain.length]),
    ).toEqual([
      [4, "B", 4],
      [3, "SH", 3],
    ]);
    expect(strict.notes.join("\n")).toMatch(/at least 3 words/);
    // Clusters do not depend on chain options.
    expect(strict.clusterCount).toBe(4);
  });
});

describe("assonance", () => {
  it("distributes primary vowels over counted words", () => {
    const result = analyzeAssonance(FIXTURE);
    expect(
      result.distribution.map((entry) => [entry.sound, entry.wordCount]),
    ).toEqual([
      ["AO", 4],
      ["EY", 4],
      ["AE", 3],
      ["OW", 3],
      ["AY", 2],
      ["EH", 2],
      ["IH", 2],
      ["AA", 1],
      ["AH", 1],
      ["IY", 1],
    ]);
    expect(result.mostFrequentSounds).toEqual(["AO", "EY"]);
    expect(result.diphthongPrimaryCount).toBe(9);
    expect(result.diphthongPrimaryShare).toBeCloseTo(9 / 23);
    expect(result.primaryHeightShares.high).toBeCloseTo(3 / 23);
    expect(result.primaryHeightShares.mid).toBeCloseTo(14 / 23);
    expect(result.primaryHeightShares.low).toBeCloseTo(6 / 23);
    expect(result.primaryBacknessShares.front).toBeCloseTo(12 / 23);
    expect(result.primaryBacknessShares.central).toBeCloseTo(3 / 23);
    expect(result.primaryBacknessShares.back).toBeCloseTo(8 / 23);
  });

  it("finds vowel clusters and chains; a wide gap clusters without chaining", () => {
    const result = analyzeAssonance(FIXTURE);
    expect(
      result.clusters.map((cluster) => [
        cluster.lineIndex,
        cluster.sound,
        cluster.count,
      ]),
    ).toEqual([
      [1, "EY", 4],
      [2, "AE", 2],
      [3, "AO", 2],
      [5, "AO", 2],
    ]);
    // soft ... shore sit three counted words apart: a cluster, but
    // no chain under the default one-word gap.
    expect(
      result.chains.map((chain) => [chain.lineIndex, chain.sound, chain.length]),
    ).toEqual([
      [1, "EY", 4],
      [2, "AE", 2],
      [5, "AO", 2],
    ]);
    expect(result.chains[0].words).toEqual([
      "rain",
      "stays",
      "late",
      "plain",
    ]);
    expect(result.adjacentPairCount).toBe(5);
    // EH carries shells (line 4) into bread (line 5).
    expect(result.runs).toEqual([
      { sound: "EH", startLineIndex: 3, endLineIndex: 4, length: 2 },
    ]);
  });

  it("counts every vowel in every syllable separately", () => {
    const result = analyzeAssonance(FIXTURE);
    expect(result.vowelOccurrenceCount).toBe(30);
    const bySound = new Map(
      result.allVowelDistribution.map((entry) => [entry.sound, entry]),
    );
    expect(bySound.get("ER")?.occurrences).toBe(4);
    expect(bySound.get("EY")?.occurrences).toBe(4);
    expect(bySound.get("AO")?.occurrences).toBe(4);
    expect(bySound.get("AE")?.occurrences).toBe(3);
    expect(bySound.get("EH")?.occurrences).toBe(3);
    expect(bySound.get("OW")?.occurrences).toBe(3);
    expect(bySound.get("AA")?.occurrences).toBe(1);
    expect(bySound.get("UW")?.wordCount).toBe(1);
  });

  it("a supplied pronunciation moves the primary vowel to the stress", () => {
    const lines = ["about a roundabout sound"];
    const spelled = analyzeAssonance({ lines });
    // about AE, roundabout AW, sound AW (a is set aside).
    expect(
      spelled.distribution.map((entry) => [entry.sound, entry.wordCount]),
    ).toEqual([
      ["AW", 2],
      ["AE", 1],
    ]);
    const supplied = analyzeAssonance({
      lines,
      pronunciations: { about: "AH0 B AW1 T" },
    });
    expect(
      supplied.distribution.map((entry) => [entry.sound, entry.wordCount]),
    ).toEqual([["AW", 3]]);
    expect(supplied.clusters).toHaveLength(1);
    expect(supplied.notes.join("\n")).toMatch(/2 of 3 counted words/);
  });
});

describe("consonance and sibilance", () => {
  it("distributes consonants by words carried and occurrences", () => {
    const result = analyzeConsonance(FIXTURE);
    expect(result.consonantOccurrenceCount).toBe(60);
    expect(result.distinctSoundCount).toBe(15);
    expect(
      result.distribution.map((entry) => [
        entry.sound,
        entry.wordCount,
        entry.occurrences,
      ]),
    ).toEqual([
      ["S", 8, 9],
      ["L", 7, 7],
      ["R", 7, 7],
      ["T", 5, 6],
      ["B", 5, 5],
      ["N", 5, 5],
      ["D", 4, 4],
      ["SH", 3, 3],
      ["Z", 3, 3],
      ["K", 2, 2],
      ["M", 2, 2],
      ["NG", 2, 2],
      ["P", 2, 2],
      ["V", 2, 2],
      ["F", 1, 1],
    ]);
    expect(result.mostFrequentSounds).toEqual(["S"]);
  });

  it("finds internal clusters, chains, and adjacent sharing", () => {
    const result = analyzeConsonance(FIXTURE);
    expect(result.clusterCount).toBe(11);
    expect(result.linesWithClusterCount).toBe(6);
    expect(result.linesWithClusterShare).toBe(1);
    expect(
      result.chains.map((chain) => [chain.lineIndex, chain.sound, chain.length]),
    ).toEqual([
      [0, "S", 4],
      [4, "B", 4],
      [3, "SH", 3],
      [4, "R", 3],
      [1, "L", 2],
      [1, "T", 2],
      [2, "N", 2],
      [4, "D", 2],
      [5, "NG", 2],
    ]);
    expect(result.adjacentPairCount).toBe(13);
  });

  it("reads closing consonants on their own", () => {
    const final = analyzeConsonance(FIXTURE).finalConsonant;
    expect(
      final.distribution.map((entry) => [entry.sound, entry.wordCount]),
    ).toEqual([
      ["N", 3],
      ["T", 3],
      ["Z", 3],
      ["D", 2],
      ["NG", 2],
      ["S", 2],
      ["K", 1],
      ["R", 1],
    ]);
    expect(
      final.clusters.map((cluster) => [
        cluster.lineIndex,
        cluster.sound,
        cluster.words,
      ]),
    ).toEqual([
      [1, "N", ["rain", "plain"]],
      [4, "D", ["bread", "bold"]],
      [5, "NG", ["long", "song"]],
    ]);
    // rain ... plain gap too wide to chain; bread/bold and
    // long/song sit side by side.
    expect(final.chainCount).toBe(2);
    expect(final.linesWithClusterCount).toBe(3);
  });

  it("counts sibilance line by line", () => {
    const sibilance = analyzeConsonance(FIXTURE).sibilance;
    expect(sibilance.sibilantCount).toBe(15);
    expect(sibilance.consonantCount).toBe(60);
    expect(sibilance.share).toBeCloseTo(15 / 60);
    expect(
      sibilance.lines.map((line) => [
        line.lineIndex,
        line.sibilantCount,
        line.consonantCount,
      ]),
    ).toEqual([
      [0, 5, 14],
      [1, 2, 10],
      [2, 1, 7],
      [3, 5, 10],
      [4, 1, 12],
      [5, 1, 7],
    ]);
    expect(sibilance.lines[3].share).toBeCloseTo(0.5);
    expect(sibilance.lines[3].words).toEqual([
      "soft",
      "shells",
      "shimmer",
      "shore",
    ]);
    expect(sibilance.mostSibilantLineIndexes).toEqual([3]);
    expect(sibilance.linesByShare[0].lineIndex).toBe(3);
    expect(sibilance.linesByShare[1].lineIndex).toBe(0);
  });
});

describe("sound texture", () => {
  it("classes consonants, voicing, and vowel space", () => {
    const texture = analyzeSoundTexture(FIXTURE);
    expect(texture.consonantCount).toBe(60);
    expect(texture.vowelCount).toBe(30);
    expect(
      texture.classes.map((entry) => [entry.classId, entry.count]),
    ).toEqual([
      ["plosive", 19],
      ["fricative", 18],
      ["liquid", 14],
      ["nasal", 9],
      ["affricate", 0],
      ["glide", 0],
    ]);
    expect(texture.classes[0].share).toBeCloseTo(19 / 60);
    expect(texture.mostFrequentClasses).toEqual(["plosive"]);
    expect(texture.voicedCount).toBe(37);
    expect(texture.voicelessCount).toBe(23);
    expect(texture.voicedShare).toBeCloseTo(37 / 60);
    expect(
      texture.vowelHeights.map((entry) => [entry.placement, entry.count]),
    ).toEqual([
      ["high", 4],
      ["mid", 20],
      ["low", 6],
    ]);
    expect(
      texture.vowelBackness.map((entry) => [entry.placement, entry.count]),
    ).toEqual([
      ["front", 13],
      ["central", 8],
      ["back", 9],
    ]);
    expect(texture.diphthongCount).toBe(9);
    expect(texture.diphthongShare).toBeCloseTo(9 / 30);
  });

  it("profiles texture per line and section", () => {
    const texture = analyzeSoundTexture(FIXTURE);
    expect(texture.lineProfiles).toHaveLength(6);
    // Line 4: soft S F T, shells SH L Z, shimmer SH M, shore SH R —
    // fricatives S F SH SH Z SH = 6 of 10 consonants.
    const line4 = texture.lineProfiles[3];
    expect(line4.consonantCount).toBe(10);
    expect(line4.dominantClasses).toEqual(["fricative"]);
    expect(line4.classShares.fricative).toBeCloseTo(6 / 10);
    expect(line4.sibilantShare).toBeCloseTo(0.5);
    expect(
      texture.sectionProfiles.map((profile) => [
        profile.label,
        profile.countedWordCount,
        profile.consonantCount,
      ]),
    ).toEqual([
      ["Verse", 13, 36],
      ["Hook", 10, 24],
    ]);
    expect(texture.voiceProfiles.map((profile) => profile.label)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("input handling", () => {
  it("function words are set aside by default and counted on request", () => {
    const lines = ["the cat and the dog"];
    const byDefault = analyzeAlliteration({ lines });
    expect(byDefault.countedWordCount).toBe(2);
    expect(byDefault.clusterCount).toBe(0);
    expect(byDefault.notes.join("\n")).toMatch(/3 function words/);

    const included = analyzeAlliteration({
      lines,
      includeFunctionWords: true,
    });
    expect(included.countedWordCount).toBe(5);
    // the, the open on DH; and opens on its vowel.
    expect(
      included.clusters.map((cluster) => [cluster.sound, cluster.words]),
    ).toEqual([["DH", ["the", "the"]]]);
    expect(included.vowelOpeningWordCount).toBe(1);
  });

  it("excluded words leave every reading", () => {
    const result = analyzeAlliteration({
      lines: ["silver streets slow sky"],
      excludedWords: ["streets", "sky"],
    });
    expect(result.countedWordCount).toBe(2);
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].words).toEqual(["silver", "slow"]);
    expect(result.notes.join("\n")).toMatch(/2 words were left out/);
  });

  it("invalid and alternate pronunciations are reported, first wins", () => {
    const result = analyzeSoundDepth({
      lines: ["record the record"],
      pronunciations: {
        record: ["R EH1 K ER0 D", "R IH0 K AO1 R D"],
        the: "bogus!!",
      },
    });
    expect(result.alliteration.countedWordCount).toBe(2);
    expect(result.notes.join("\n")).toMatch(/did not parse as ARPABET/);
    expect(result.notes.join("\n")).toMatch(/more than one supplied/);
    // First reading EH stands for both occurrences.
    expect(
      result.assonance.distribution.map((entry) => [entry.sound, entry.wordCount]),
    ).toEqual([["EH", 2]]);
  });

  it("pronunciation provider is consulted before the map", () => {
    const result = analyzeAlliteration({
      lines: ["knight night"],
      pronunciations: { knight: "K N AY1 T" },
      pronunciationProvider: (word) =>
        word === "knight" ? "N AY1 T" : undefined,
    });
    // Provider reading opens knight on N, matching night.
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].sound).toBe("N");
  });

  it("blank lines neither extend nor break runs", () => {
    const result = analyzeAlliteration({
      lines: ["silver sky", "", "slow streets", "", "amber avenues"],
    });
    expect(result.writtenLineCount).toBe(3);
    expect(result.runs).toEqual([
      { sound: "S", startLineIndex: 0, endLineIndex: 2, length: 2 },
    ]);
  });

  it("accepts a text block and a bare line list alike", () => {
    const text = "silver streets\namber avenues";
    expect(analyzeSoundDepth(text)).toEqual(
      analyzeSoundDepth(text.split("\n")),
    );
  });
});

describe("combined analysis", () => {
  it("summary describes distribution without grading", () => {
    const analysis = analyzeSoundDepth(FIXTURE);
    expect(analysis.version).toBe("sound-depth-1");
    const summary = analysis.summary.join("\n");
    expect(summary).toMatch(/6 written lines, 23 counted words/);
    expect(summary).toMatch(/opening sound is S \(7 words, 30%/);
    expect(summary).toMatch(/chain runs 4 words on S in line 1/);
    expect(summary).toMatch(/primary vowel is AO \(as in "law"\) in 4 words/);
    expect(summary).toMatch(/vowel clusters appear in 4 of 6 lines/);
    expect(summary).toMatch(/carried consonant is S, in 8 counted words/);
    expect(summary).toMatch(/Sibilants .* 25% of consonant sounds, densest in line 4/);
    expect(summary).toMatch(/texture leans plosive \(32% of 60/);
    expect(analysis.assumptions.join("\n")).toMatch(/estimated/);
    expect(analysis.notes.join("\n")).toMatch(/10 function words/);
    // The standalone readings agree with the combined ones.
    expect(analyzeAlliteration(FIXTURE)).toEqual(analysis.alliteration);
    expect(analyzeAssonance(FIXTURE)).toEqual(analysis.assonance);
    expect(analyzeConsonance(FIXTURE)).toEqual(analysis.consonance);
    expect(analyzeSoundTexture(FIXTURE)).toEqual(analysis.texture);
  });

  it("is deterministic", () => {
    expect(analyzeSoundDepth(FIXTURE)).toEqual(analyzeSoundDepth(FIXTURE));
  });

  it("empty and blank-only input read as empty, with no NaN anywhere", () => {
    for (const lines of [[], ["", "  "]] as const) {
      const analysis = analyzeSoundDepth({ lines: [...lines] });
      expect(analysis.alliteration.writtenLineCount).toBe(0);
      expect(analysis.alliteration.countedWordCount).toBe(0);
      expect(analysis.alliteration.distribution).toEqual([]);
      expect(analysis.alliteration.mostFrequentSounds).toEqual([]);
      expect(analysis.assonance.diphthongPrimaryShare).toBe(0);
      expect(analysis.consonance.sibilance.share).toBe(0);
      expect(analysis.consonance.sibilance.mostSibilantLineIndexes).toEqual([]);
      expect(analysis.texture.voicedShare).toBe(0);
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
    const functionOnly = analyzeSoundDepth({ lines: ["the and of"] });
    expect(functionOnly.alliteration.countedWordCount).toBe(0);
    expect(functionOnly.summary.join("\n")).toMatch(/no counted words/);
    expect(JSON.stringify(functionOnly)).not.toMatch(/NaN|Infinity/);
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) =>
      i % 2 === 0
        ? "silver streets under a slow sky"
        : "amber avenues open",
    );
    const analysis = analyzeSoundDepth({ lines });
    expect(analysis.alliteration.countedWordCount).toBe(8000);
    expect(analysis.alliteration.distribution[0].sound).toBe("S");
    expect(analysis.alliteration.distribution[0].wordCount).toBe(4000);
    expect(analysis.alliteration.clusterCount).toBe(2000);
    // Every opening sound alternates lines, so no sound runs
    // through two consecutive written lines.
    expect(analysis.alliteration.runs).toEqual([]);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeSoundDepth(FIXTURE);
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
    walk(SOUND_DEPTH_FEATURES);
    walk(CONSONANT_CLASSES);
    walk(SOUND_VOWELS);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
  });
});

describe("catalogs and inventories", () => {
  it("feature catalog names traditions, detection, and limits", () => {
    expect(SOUND_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "alliteration",
      "assonance",
      "consonance",
      "sibilance",
      "sound-texture",
    ]);
    for (const info of SOUND_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("sound-depth-1");
      expect(getSoundDepthFeature(info.id)).toBe(info);
    }
    expect(getSoundDepthFeature("nope")).toBeNull();
  });

  it("consonant classes partition the ARPABET consonants exactly once", () => {
    const classed = CONSONANT_CLASSES.flatMap((info) => info.sounds);
    expect([...classed].sort()).toEqual([...ARPABET_CONSONANTS].sort());
    expect(new Set(classed).size).toBe(classed.length);
    expect(CONSONANT_CLASS_IDS).toEqual([
      "plosive",
      "fricative",
      "affricate",
      "nasal",
      "liquid",
      "glide",
    ]);
    for (const info of CONSONANT_CLASSES) {
      expect(getConsonantClass(info.id)).toBe(info);
      const voicedAndVoiceless = [
        ...info.voicedSounds,
        ...info.voicelessSounds,
      ].sort();
      expect(voicedAndVoiceless).toEqual([...info.sounds].sort());
      for (const sound of info.sounds) {
        expect(consonantClassOfSound(sound)).toBe(info.id);
      }
    }
    expect(getConsonantClass("nope")).toBeNull();
    expect(consonantClassOfSound("AE")).toBeNull();
    expect(isVoicedConsonant("B")).toBe(true);
    expect(isVoicedConsonant("P")).toBe(false);
    expect(isVoicelessConsonant("SH")).toBe(true);
    expect(isVoicelessConsonant("AE")).toBe(false);
  });

  it("vowel inventory covers the ARPABET vowels with placements", () => {
    expect(SOUND_VOWELS.map((v) => v.sound).sort()).toEqual(
      [...ARPABET_VOWELS].sort(),
    );
    for (const vowel of SOUND_VOWELS) {
      expect(getSoundVowel(vowel.sound)).toBe(vowel);
      expect(vowel.exampleWord.length).toBeGreaterThan(0);
    }
    expect(getSoundVowel("AW")?.diphthong).toBe(true);
    expect(getSoundVowel("AE")?.diphthong).toBe(false);
    expect(getSoundVowel("S")).toBeNull();
  });

  it("sibilants are the hiss-and-hush family", () => {
    expect(SIBILANT_SOUNDS).toEqual(["S", "Z", "SH", "ZH", "CH", "JH"]);
    for (const sound of SIBILANT_SOUNDS) {
      expect(isSibilantSound(sound)).toBe(true);
      expect(ARPABET_CONSONANTS.has(sound)).toBe(true);
    }
    expect(isSibilantSound("F")).toBe(false);
    expect(SOUND_DEPTH_FUNCTION_WORDS).toContain("the");
    expect(new Set(SOUND_DEPTH_FUNCTION_WORDS).size).toBe(
      SOUND_DEPTH_FUNCTION_WORDS.length,
    );
  });
});
