// Harmony depth tests (wave 5, lane 3; plan M-L4/M-L5/M-L6).
// Fixtures are hand-computed: catalogue realizations in C/A/D,
// PLR neighbors of C major, parallel fifths read under five lenses,
// and species lines checked interval by interval in the comments.
// The unbiased rule is asserted mechanically: findings name their
// tradition and stance, carry no grade/severity/error keys, and use
// no error language — the same motion is set aside in one school
// and idiomatic in another.
import { describe, expect, it } from "vitest";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";
import {
  COMPOUND_PLR_TRANSFORMS,
  HARMONY_PROGRESSIONS,
  PLR_TRANSFORM_INFO,
  SPECIES_PROFILES,
  VOICE_LEADING_LENSES,
  applyPlrSequence,
  checkCounterpoint,
  checkVoiceLeading,
  compareVoiceLeadingLenses,
  describePlrChain,
  describeProgression,
  detectCadence,
  functionOfRoman,
  getHarmonyProgression,
  intervalBetween,
  parsePitchInput,
  parsePlrSequence,
  plrHexatonicCycle,
  plrPath,
  plrVoiceMotion,
  progressionGenres,
  progressionsByEra,
  progressionsByGenre,
  realizeHarmonyProgression,
  type HarmonyFinding,
} from "../src/engine/harmony";
import {
  applyPlr,
  parseRomanNumeral,
  plrNeighbors,
  triadName,
  type Triad,
} from "../src/engine/music";

function expectDescriptive(findings: readonly HarmonyFinding[]): void {
  for (const finding of findings) {
    expect(finding.tradition.trim()).not.toBe("");
    expect(finding.lensId.trim()).not.toBe("");
    expect(errorLanguageIn(finding.message)).toBeNull();
    for (const key of Object.keys(finding)) {
      expect(FORBIDDEN_FLAG_KEYS).not.toContain(key);
    }
  }
}

const C_MAJOR: Triad = { rootPc: 0, quality: "major" };

describe("progression catalogue by genre and era", () => {
  it("every row is labeled, unique, and realizes", () => {
    const ids = HARMONY_PROGRESSIONS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Pin: 13 base rows from music.ts + 25 extended + 20 wave-11 rows.
    expect(HARMONY_PROGRESSIONS.length).toBe(58);
    for (const row of HARMONY_PROGRESSIONS) {
      expect(row.tradition.trim()).not.toBe("");
      expect(row.era.trim()).not.toBe("");
      expect(row.genreTags.length).toBeGreaterThan(0);
      expect(row.description.trim()).not.toBe("");
      expect(row.bassMotion.trim()).not.toBe("");
      expect(["original", "public-domain-facts", "open-license"]).toContain(
        row.provenance.licenseLane,
      );
      expect(errorLanguageIn(row.description)).toBeNull();
      for (const roman of row.roman) {
        expect(parseRomanNumeral(roman), `${row.id} ${roman}`).not.toBeNull();
      }
      const tonic =
        row.scaleId === "natural-minor" ? "A" : row.scaleId === "dorian" ? "D" : "C";
      const chords = realizeHarmonyProgression(row.id, tonic);
      expect(chords, row.id).not.toBeNull();
      expect(chords?.length).toBe(row.roman.length);
    }
  });

  it("hand-computed realizations", () => {
    const symbols = (id: string, tonic: string) =>
      realizeHarmonyProgression(id, tonic)?.map((c) => c.symbol);
    // Tritone substitution in C: Dm7, Db7 (bII7), Cmaj7.
    expect(symbols("tritone-substitution", "C")).toEqual(["Dm7", "Db7", "Cmaj7"]);
    // Neapolitan in A minor: Bb major (bII), E major (V), Am.
    expect(symbols("neapolitan-cadence", "A")).toEqual(["Bb", "E", "Am"]);
    // Royal road in C.
    expect(symbols("royal-road", "C")).toEqual(["Fmaj7", "G7", "Em7", "Am7"]);
    // Descending fifths in A minor.
    expect(symbols("descending-fifths-sequence", "A")).toEqual([
      "Am", "Dm", "G", "C", "F", "Bdim", "E", "Am",
    ]);
    // Coltrane major-third cycle from C: C, Ab, E tonic areas.
    expect(symbols("coltrane-cycle", "C")).toEqual([
      "Cmaj7", "Eb7", "Abmaj7", "B7", "Emaj7", "G7",
    ]);
    expect(symbols("trap-minor-loop", "A")).toEqual(["Am", "F", "Dm", "E"]);
    expect(realizeHarmonyProgression("no-such-pattern", "C")).toBeNull();
    expect(getHarmonyProgression("ii-v-i")?.tradition).toMatch(/jazz/);
  });

  it("genre and era filters describe, they do not rank", () => {
    const jazz = progressionsByGenre("jazz").map((p) => p.id);
    expect(jazz).toContain("ii-v-i");
    expect(jazz).toContain("tritone-substitution");
    expect(jazz).toContain("coltrane-cycle");
    expect(progressionsByGenre("rap").map((p) => p.id)).toContain("trap-minor-loop");
    expect(progressionsByGenre("film").map((p) => p.id)).toContain(
      "chromatic-mediant-epic",
    );
    expect(progressionsByGenre("")).toEqual([]);
    expect(progressionsByEra("1950s").map((p) => p.id)).toContain("doo-wop");
    expect(progressionsByEra("Baroque").map((p) => p.id)).toContain(
      "descending-fifths-sequence",
    );
    expect(progressionGenres()).toContain("gospel");
    expect(progressionGenres()).toEqual([...progressionGenres()].sort());
  });

  it("wave-11 expansion: twenty rows, hand-computed realizations", () => {
    const symbols = (id: string, tonic: string) =>
      realizeHarmonyProgression(id, tonic)?.map((c) => c.symbol);
    const wave11 = [
      "rhythm-changes-a-section", "minor-two-five-one", "dominant-chain",
      "picardy-close", "passamezzo-moderno", "folia-ground",
      "jazz-blues-form", "gospel-three-six-two-five", "soul-ballad-loop",
      "bossa-lift", "son-montuno-vamp", "dub-minor-loop",
      "afrobeat-dorian-vamp", "deep-house-minor-vamp", "drill-semitone-loop",
      "boom-bap-loop", "celtic-mixolydian-vamp", "freygish-cell",
      "country-one-four-six-five", "synthwave-ascent",
    ];
    expect(wave11).toHaveLength(20);
    for (const id of wave11) {
      expect(getHarmonyProgression(id), id).not.toBeNull();
    }
    expect(symbols("rhythm-changes-a-section", "C")).toEqual([
      "Cmaj7", "Am7", "Dm7", "G7", "Em7", "A7", "Dm7", "G7",
    ]);
    expect(symbols("minor-two-five-one", "A")).toEqual(["Bm7b5", "E7", "Am"]);
    expect(symbols("dominant-chain", "C")).toEqual(["E7", "A7", "D7", "G7", "C"]);
    expect(symbols("picardy-close", "A")).toEqual(["Am", "E", "A"]);
    expect(symbols("passamezzo-moderno", "C")).toEqual([
      "C", "F", "C", "G", "C", "F", "G", "C",
    ]);
    expect(symbols("folia-ground", "A")).toEqual([
      "Am", "E", "Am", "G", "C", "G", "Am", "E", "Am",
    ]);
    expect(symbols("jazz-blues-form", "C")).toEqual([
      "C7", "F7", "C7", "C7", "F7", "F7",
      "C7", "A7", "Dm7", "G7", "C7", "G7",
    ]);
    expect(symbols("gospel-three-six-two-five", "C")).toEqual([
      "Em7", "A7", "Dm7", "G7", "Cmaj7",
    ]);
    expect(symbols("soul-ballad-loop", "C")).toEqual([
      "Cmaj7", "Em7", "Am7", "Fmaj7",
    ]);
    expect(symbols("bossa-lift", "C")).toEqual(["Dm7", "G7", "Cmaj7", "Fmaj7"]);
    expect(symbols("son-montuno-vamp", "A")).toEqual(["Am7", "E7"]);
    expect(symbols("dub-minor-loop", "A")).toEqual(["Am", "G", "F", "G"]);
    expect(symbols("afrobeat-dorian-vamp", "D")).toEqual(["Dm7", "G7"]);
    expect(symbols("deep-house-minor-vamp", "A")).toEqual(["Am9", "Dm9"]);
    expect(symbols("drill-semitone-loop", "A")).toEqual(["Am", "Bb", "Am", "G"]);
    expect(symbols("boom-bap-loop", "A")).toEqual(["Am7", "Dm7", "Am7", "E7"]);
    expect(symbols("celtic-mixolydian-vamp", "C")).toEqual(["C", "Bb", "C", "Bb"]);
    expect(symbols("freygish-cell", "A")).toEqual(["Am", "Bb", "E", "Am"]);
    expect(symbols("country-one-four-six-five", "C")).toEqual(["C", "F", "Am", "G"]);
    expect(symbols("synthwave-ascent", "A")).toEqual(["Am", "Dm", "F", "G"]);
    // New genre tags are reachable through the genre filter.
    for (const [genre, id] of [
      ["ragtime", "dominant-chain"],
      ["salsa", "son-montuno-vamp"],
      ["dub", "dub-minor-loop"],
      ["house", "deep-house-minor-vamp"],
      ["drill", "drill-semitone-loop"],
      ["celtic", "celtic-mixolydian-vamp"],
      ["klezmer", "freygish-cell"],
      ["synthwave", "synthwave-ascent"],
    ] as const) {
      expect(progressionsByGenre(genre).map((p) => p.id), genre).toContain(id);
      expect(progressionGenres()).toContain(genre);
    }
    // New rows participate in descriptive matching at full coverage.
    const drill = describeProgression(["Am", "Bb", "Am", "G"]);
    expect(
      drill.matches.find((m) => m.progressionId === "drill-semitone-loop")
        ?.coverage,
    ).toBe("full");
    const country = describeProgression(["C", "F", "Am", "G"]);
    expect(
      country.matches.find((m) => m.progressionId === "country-one-four-six-five")
        ?.coverage,
    ).toBe("full");
  });
});

describe("function and cadence readings name their school", () => {
  it("functional hearing of roman numerals", () => {
    expect(functionOfRoman("I").function).toBe("tonic");
    expect(functionOfRoman("ii7").function).toBe("subdominant");
    expect(functionOfRoman("V7").function).toBe("dominant");
    expect(functionOfRoman("vi").function).toBe("tonic-family");
    expect(functionOfRoman("bVI").function).toBe("borrowed-color");
    expect(functionOfRoman("banana").function).toBe("unread");
    expect(functionOfRoman("V").tradition).toMatch(/functional harmony/);
  });

  it("cadence shapes in a stated key", () => {
    expect(detectCadence(["Dm", "G", "C"], "C").kind).toBe("authentic");
    expect(detectCadence(["F", "C"], "C").kind).toBe("plagal");
    expect(detectCadence(["Fm", "C"], "C").kind).toBe("plagal"); // minor plagal
    expect(detectCadence(["G", "Am"], "C").kind).toBe("deceptive");
    expect(detectCadence(["C", "G"], "C").kind).toBe("half");
    expect(detectCadence(["Dm", "E"], "A", "natural-minor").kind).toBe("phrygian-half");
    expect(detectCadence(["G", "Am"], "A", "natural-minor").kind).toBe("modal-step");
    expect(detectCadence(["C"], "C").kind).toBe("none-read");
    expect(detectCadence(["C", "F"], "C").pair).toEqual(["I", "IV"]);
  });
});

describe("descriptive progression matching", () => {
  it("four-chord loop in C, with romans and several traditions matching", () => {
    const d = describeProgression(["C", "G", "Am", "F"], { tonic: "C" });
    expect(d.romans).toEqual(["I", "V", "vi", "IV"]);
    // Root motion C->G down a fourth (-5), G->A up step, A->F down third.
    expect(d.rootMotionSemitones).toEqual([-5, 2, -4]);
    expect(d.commonTones).toEqual([1, 0, 2]);
    const ids = d.matches.map((m) => m.progressionId);
    expect(ids).toContain("i-v-vi-iv");
    // The same chords are also the vi-IV-I-V loop from another
    // rotation and the minor loop from its III chord; all listed.
    expect(ids).toContain("vi-iv-i-v");
    expect(ids).toContain("edm-minor-loop");
    expect(d.matches.every((m) => m.coverage === "full")).toBe(true);
    expect(d.matches.find((m) => m.progressionId === "i-v-vi-iv")?.rotation).toBe(0);
  });

  it("matching needs no key; romans are not guessed without one", () => {
    const d = describeProgression(["Eb", "Bb", "Cm", "Ab"]);
    expect(d.romans).toBeNull();
    expect(d.cadence).toBeNull();
    expect(d.notes.join("\n")).toMatch(/No tonic supplied/);
    expect(d.matches.map((m) => m.progressionId)).toContain("i-v-vi-iv");
  });

  it("loops match across repetitions and rotations", () => {
    const twice = describeProgression(["Am", "F", "C", "G", "Am", "F", "C", "G"]);
    const match = twice.matches.find((m) => m.progressionId === "vi-iv-i-v");
    expect(match?.coverage).toBe("full");
    expect(match?.rotation).toBe(0);
  });

  it("partial matches are labeled partial", () => {
    const d = describeProgression(["C", "G", "Am"]);
    const match = d.matches.find((m) => m.progressionId === "i-v-vi-iv");
    expect(match?.coverage).toBe("partial");
  });

  it("unreadable chords are named and left out, not forced", () => {
    const d = describeProgression(["C", "H7", "G"], { tonic: "C" });
    expect(d.chords).toEqual(["C", "G"]);
    expect(d.notes.join("\n")).toMatch(/"H7" is not a chord symbol/);
  });
});

describe("neo-Riemannian PLR depth", () => {
  it("transform table: P, L, R from C major", () => {
    expect(PLR_TRANSFORM_INFO.map((t) => t.transform)).toEqual(["P", "L", "R"]);
    const neighbors = plrNeighbors(C_MAJOR);
    expect(triadName(neighbors.P)).toBe("Cm");
    expect(triadName(neighbors.L)).toBe("Em");
    expect(triadName(neighbors.R)).toBe("Am");
    for (const info of PLR_TRANSFORM_INFO) {
      expect(info.commonTones).toBe(2);
      expect(info.tradition).toMatch(/neo-Riemannian/);
    }
  });

  it("each transform is its own inverse on all 24 triads", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const quality of ["major", "minor"] as const) {
        const triad: Triad = { rootPc: pc, quality };
        for (const t of ["P", "L", "R"] as const) {
          expect(applyPlr(applyPlr(triad, t), t)).toEqual(triad);
        }
      }
    }
  });

  it("sequences and compound transforms", () => {
    expect(parsePlrSequence("L-P-R")).toEqual(["L", "P", "R"]);
    expect(parsePlrSequence("LX")).toBeNull();
    expect(parsePlrSequence("")).toBeNull();
    // Slide: C major -> C# minor. Hexatonic pole: C -> Ab minor.
    const slide = applyPlrSequence(C_MAJOR, "LPR");
    expect(slide && triadName(slide)).toBe("C#m");
    const pole = applyPlrSequence(C_MAJOR, "PLP");
    expect(pole && triadName(pole)).toBe("G#m"); // Ab minor, sharp spelling
    for (const compound of COMPOUND_PLR_TRANSFORMS) {
      const moved = applyPlrSequence(C_MAJOR, compound.sequence);
      expect(moved).not.toBeNull();
    }
    expect(applyPlrSequence(C_MAJOR, "PP")).toEqual(C_MAJOR);
    expect(applyPlrSequence(C_MAJOR, "banana")).toBeNull();
  });

  it("voice motion: common tones and the moving voice", () => {
    const l = plrVoiceMotion(C_MAJOR, { rootPc: 4, quality: "minor" });
    expect(l.relation).toBe("L");
    expect([...l.commonToneNames].sort()).toEqual(["E", "G"]);
    expect(l.movedFrom).toBe("C");
    expect(l.movedTo).toBe("B");
    expect(l.movedSemitones).toBe(-1);
    const r = plrVoiceMotion(C_MAJOR, { rootPc: 9, quality: "minor" });
    expect(r.relation).toBe("R");
    expect(Math.abs(r.movedSemitones ?? 0)).toBe(2);
    const far = plrVoiceMotion(C_MAJOR, { rootPc: 7, quality: "major" });
    expect(far.relation).toBeNull();
    expect(far.commonToneNames).toEqual(["G"]);
  });

  it("shortest paths: C to F# minor in three steps, all pairs reachable", () => {
    const path = plrPath(C_MAJOR, { rootPc: 6, quality: "minor" });
    expect(path.names).toEqual(["C", "Am", "A", "F#m"]);
    expect(path.sequence).toEqual(["R", "P", "R"]);
    expect(plrPath(C_MAJOR, C_MAJOR).sequence).toEqual([]);
    for (let a = 0; a < 24; a++) {
      for (let b = 0; b < 24; b++) {
        const from: Triad = { rootPc: a % 12, quality: a < 12 ? "major" : "minor" };
        const to: Triad = { rootPc: b % 12, quality: b < 12 ? "major" : "minor" };
        const p = plrPath(from, to);
        expect(p.sequence.length).toBeLessThanOrEqual(5);
        expect(applyPlrSequence(from, p.sequence)).toEqual(to);
      }
    }
  });

  it("hexatonic cycle visits six triads and returns", () => {
    const cycle = plrHexatonicCycle(C_MAJOR);
    expect(cycle.map((t) => triadName(t))).toEqual([
      "C", "Em", "E", "G#m", "G#", "Cm",
    ]);
    expect(new Set(cycle.map((t) => `${t.rootPc}-${t.quality}`)).size).toBe(6);
    // One more P step from Cm returns to C.
    expect(applyPlr(cycle[5], "P")).toEqual(C_MAJOR);
  });

  it("chain description, with non-triads named honestly", () => {
    const chain = describePlrChain(["C", "Em", "E", "G#m"]);
    expect(chain.steps.map((s) => s.motion?.relation)).toEqual(["L", "P", "L"]);
    const mixed = describePlrChain(["C", "Cdim", "G"]);
    expect(mixed.steps[0].motion).toBeNull();
    expect(mixed.steps[0].note).toMatch(/not a major\/minor triad/);
  });
});

describe("pitch inputs and intervals", () => {
  it("note names need octaves; MIDI is accepted", () => {
    expect(parsePitchInput("C4")?.midi).toBe(60);
    expect(parsePitchInput("Bb3")?.midi).toBe(58);
    expect(parsePitchInput("C")).toBeNull();
    expect(parsePitchInput(60)?.name).toBe("C4");
    expect(parsePitchInput(128)).toBeNull();
    expect(parsePitchInput("H4")).toBeNull();
  });

  it("spelled intervals carry number, quality, and consonance", () => {
    const p = (name: string) => parsePitchInput(name) as NonNullable<ReturnType<typeof parsePitchInput>>;
    const fifth = intervalBetween(p("C4"), p("G4"));
    expect(fifth).toMatchObject({ name: "perfect fifth", consonance: "perfect-consonance", number: 5 });
    const fourth = intervalBetween(p("C4"), p("F4"));
    // Two-voice species reading: the fourth asks for resolution.
    expect(fourth).toMatchObject({ name: "perfect fourth", consonance: "dissonance" });
    expect(intervalBetween(p("D4"), p("F4")).name).toBe("minor third");
    expect(intervalBetween(p("C4"), p("F#4"))).toMatchObject({
      name: "augmented fourth",
      consonance: "dissonance",
    });
    expect(intervalBetween(p("C4"), p("D5")).name).toBe("major ninth");
    const unspelled = intervalBetween(p("C4"), parsePitchInput(67) as never);
    expect(unspelled.number).toBeNull();
    expect(unspelled.consonance).toBe("perfect-consonance");
  });
});

describe("voice-leading checker is lens-labeled", () => {
  // Soprano G4->A4 over Bass C4->D4: perfect fifth to perfect fifth,
  // both voices rising by step. The §4.7 bias fixture.
  const parallels = {
    voices: [
      { name: "Soprano", notes: ["G4", "A4"] },
      { name: "Bass", notes: ["C4", "D4"] },
    ],
  };

  it("the same parallel fifths, five schools, five descriptions", () => {
    const species = checkVoiceLeading(parallels, "species-counterpoint");
    expect(species.findings).toHaveLength(1);
    expect(species.findings[0]).toMatchObject({
      ruleId: "parallel-perfect-fifth",
      stance: "set-aside-in-this-school",
      lensId: "species-counterpoint",
    });
    expect(species.tradition).toMatch(/species counterpoint/);

    const rock = checkVoiceLeading(parallels, "rock-power-chord");
    expect(rock.findings[0]).toMatchObject({
      ruleId: "parallel-perfect-fifth",
      stance: "idiomatic-in-this-tradition",
    });
    const gospel = checkVoiceLeading(parallels, "gospel-vamp");
    expect(gospel.findings[0].stance).toBe("idiomatic-in-this-tradition");
    const jazz = checkVoiceLeading(parallels, "jazz-chord-scale");
    expect(jazz.findings[0].stance).toBe("noticed");
    // The neo-Riemannian lens does not apply parallel-motion rules.
    const neo = checkVoiceLeading(parallels, "neo-riemannian");
    expect(neo.findings).toEqual([]);
    expect(neo.motion[0]).toMatchObject({
      totalMotionSemitones: 4,
      commonTonesHeld: 0,
      stepwiseVoices: 2,
    });
    for (const report of [species, rock, gospel, jazz, neo]) {
      expectDescriptive(report.findings);
    }
  });

  it("compareVoiceLeadingLenses keeps caller order, no winner", () => {
    const reports = compareVoiceLeadingLenses(parallels, [
      "rock-power-chord",
      "species-counterpoint",
    ]);
    expect(reports.map((r) => r.lensId)).toEqual([
      "rock-power-chord",
      "species-counterpoint",
    ]);
    expect(VOICE_LEADING_LENSES.length).toBeGreaterThanOrEqual(6);
  });

  it("direct perfects, spacing, crossing, and overlap", () => {
    // Outer voices similar motion into an octave, soprano leaping.
    const direct = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["A4", "C5"] },
          { name: "Bass", notes: ["F3", "C4"] },
        ],
      },
      "baroque-counterpoint",
    );
    expect(direct.findings.map((f) => f.ruleId)).toContain("direct-perfect");
    expect(direct.findings[0].stance).toBe("set-aside-in-this-school");

    const spacing = {
      voices: [
        { name: "Soprano", notes: ["C6", "C6"] },
        { name: "Alto", notes: ["C4", "D4"] },
        { name: "Bass", notes: ["C3", "C3"] },
      ],
    };
    const chorale = checkVoiceLeading(spacing, "baroque-counterpoint");
    expect(chorale.countsByRule["spacing"]).toBe(2);
    // Species lens stays silent on spacing (two-voice discipline).
    const species = checkVoiceLeading(spacing, "species-counterpoint");
    expect(species.countsByRule["spacing"]).toBeUndefined();

    const crossing = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["C4", "C4"] },
          { name: "Alto", notes: ["E4", "D4"] },
        ],
      },
      "baroque-counterpoint",
    );
    expect(crossing.countsByRule["voice-crossing"]).toBe(2);

    const overlap = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["E5", "D5"] },
          { name: "Alto", notes: ["C5", "F5"] },
        ],
      },
      "baroque-counterpoint",
    );
    expect(overlap.findings.map((f) => f.ruleId)).toContain("voice-overlap");
  });

  it("guide tones and leading tones need chords/key, labeled per lens", () => {
    // G7 -> C: soprano B4 (leading tone) falls to A4; alto F4
    // (chord seventh) resolves down by step to E4.
    const input = {
      voices: [
        { name: "Soprano", notes: ["B4", "A4"] },
        { name: "Alto", notes: ["F4", "E4"] },
        { name: "Bass", notes: ["G2", "C3"] },
      ],
      key: { tonic: "C" },
      chords: ["G7", "C"],
    };
    const jazz = checkVoiceLeading(input, "jazz-chord-scale");
    expect(jazz.findings.map((f) => f.ruleId)).toEqual([
      "unresolved-leading-tone",
      "guide-tone-resolution",
    ]);
    expect(jazz.findings[1].stance).toBe("idiomatic-in-this-tradition");
    const chorale = checkVoiceLeading(input, "baroque-counterpoint");
    expect(chorale.findings[0].stance).toBe("set-aside-in-this-school");
    // Rock lens applies neither reading.
    expect(checkVoiceLeading(input, "rock-power-chord").findings).toEqual([]);

    const unresolvedSeventh = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["D5", "E5"] },
          { name: "Alto", notes: ["F4", "G4"] },
          { name: "Bass", notes: ["G2", "C3"] },
        ],
        key: { tonic: "C" },
        chords: ["G7", "C"],
      },
      "jazz-chord-scale",
    );
    expect(unresolvedSeventh.findings.map((f) => f.ruleId)).toContain(
      "unresolved-chord-seventh",
    );

    const doubled = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["B4", "C5"] },
          { name: "Alto", notes: ["B3", "C4"] },
          { name: "Bass", notes: ["G2", "C3"] },
        ],
        key: { tonic: "C" },
        chords: ["G", "C"],
      },
      "baroque-counterpoint",
    );
    expect(doubled.findings.map((f) => f.ruleId)).toContain("doubled-leading-tone");
  });

  it("parsimonious motion is the neo-Riemannian observation", () => {
    // C major voicing to A minor: two voices hold, one moves a step.
    const input = {
      voices: [
        { name: "Soprano", notes: ["E5", "E5"] },
        { name: "Alto", notes: ["C5", "C5"] },
        { name: "Tenor", notes: ["G4", "A4"] },
      ],
    };
    const neo = checkVoiceLeading(input, "neo-riemannian");
    expect(neo.findings).toHaveLength(1);
    expect(neo.findings[0]).toMatchObject({
      ruleId: "parsimonious-motion",
      stance: "idiomatic-in-this-tradition",
      kind: "observation",
    });
    expect(neo.motion[0]).toMatchObject({ totalMotionSemitones: 2, commonTonesHeld: 2 });
    expect(checkVoiceLeading(input, "rock-power-chord").findings).toEqual([]);
  });

  it("unavailable and unreadable inputs are honest, never guessed", () => {
    const unknown = checkVoiceLeading(parallels, "no-such-lens");
    expect(unknown.status).toBe("unavailable");
    expect(unknown.findings).toEqual([]);
    expect(unknown.unavailableReason).toMatch(/not a voice-leading lens/);

    const ragged = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["G4", "A4", "B4"] },
          { name: "Bass", notes: ["C4", "D4"] },
        ],
      },
      "species-counterpoint",
    );
    expect(ragged.status).toBe("unavailable");

    const unreadable = checkVoiceLeading(
      {
        voices: [
          { name: "Soprano", notes: ["G", "A4"] },
          { name: "Bass", notes: ["C4", "D4"] },
        ],
      },
      "species-counterpoint",
    );
    expect(unreadable.status).toBe("described");
    expect(unreadable.notes.join("\n")).toMatch(/treated as a rest/);
    expect(unreadable.findings).toEqual([]);
  });
});

describe("species counterpoint checker", () => {
  it("profiles cover species 1-5 with rhythm and treatment", () => {
    expect(SPECIES_PROFILES.map((p) => p.species)).toEqual([1, 2, 3, 4, 5]);
    for (const profile of SPECIES_PROFILES) {
      expect(profile.tradition).toMatch(/Fux/);
      expect(profile.rhythm.trim()).not.toBe("");
      expect(profile.dissonanceTreatment.trim()).not.toBe("");
    }
  });

  // Cantus D E F E D. Counterpoint A G A C# D: fifth, third, third,
  // sixth, octave; perfect intervals approached by contrary motion;
  // final approached by step against the cantus descent.
  it("first species: a clean line draws no findings", () => {
    const report = checkCounterpoint({
      species: 1,
      cantus: ["D4", "E4", "F4", "E4", "D4"],
      counterpoint: ["A4", "G4", "A4", "C#5", "D5"].map((pitch, i) => ({
        pitch,
        onset: i,
        duration: 1,
      })),
    });
    expect(report.status).toBe("described");
    expect(report.position).toBe("above");
    expect(report.findings).toEqual([]);
    expect(report.verticalities.map((v) => v.intervalName)).toEqual([
      "perfect fifth",
      "minor third",
      "major third",
      "major sixth",
      "perfect octave",
    ]);
  });

  it("first species: parallels and dissonance are set aside in this school", () => {
    const parallels = checkCounterpoint({
      species: 1,
      cantus: ["C4", "D4"],
      counterpoint: [
        { pitch: "G4", onset: 0, duration: 1 },
        { pitch: "A4", onset: 1, duration: 1 },
      ],
    });
    expect(parallels.findings.map((f) => f.ruleId)).toContain("parallel-perfect-fifth");
    expectDescriptive(parallels.findings);

    const dissonant = checkCounterpoint({
      species: 1,
      cantus: ["C4", "D4"],
      counterpoint: [
        { pitch: "F4", onset: 0, duration: 1 },
        { pitch: "D5", onset: 1, duration: 1 },
      ],
    });
    expect(dissonant.findings.map((f) => f.ruleId)).toContain("dissonant-vertical");
    expect(dissonant.findings.map((f) => f.ruleId)).toContain("beginning-shape");
  });

  // Halves against D E F E, final whole D: every vertical consonant,
  // no parallel or direct perfect motion between spans.
  it("second species: clean halves, final whole note", () => {
    const notes: [string, number][] = [
      ["A4", 0], ["B4", 0.5], ["C#5", 1], ["B4", 1.5],
      ["A4", 2], ["C5", 2.5], ["E5", 3], ["C#5", 3.5], ["D5", 4],
    ];
    const report = checkCounterpoint({
      species: 2,
      cantus: ["D4", "E4", "F4", "E4", "D4"],
      counterpoint: notes.map(([pitch, onset]) => ({
        pitch,
        onset,
        duration: onset === 4 ? 1 : 0.5,
      })),
    });
    expect(report.findings).toEqual([]);
  });

  it("second species: downbeat and untreated weak dissonance", () => {
    const report = checkCounterpoint({
      species: 2,
      cantus: ["C4", "D4", "C4"],
      counterpoint: [
        { pitch: "F4", onset: 0, duration: 0.5 }, // fourth on downbeat
        { pitch: "A4", onset: 0.5, duration: 0.5 },
        { pitch: "B4", onset: 1, duration: 0.5 },
        { pitch: "E5", onset: 1.5, duration: 0.5 }, // ninth, left by leap
        { pitch: "C5", onset: 2, duration: 1 },
      ],
    });
    const rules = report.findings.map((f) => f.ruleId);
    expect(rules).toContain("downbeat-dissonance");
    expect(rules).toContain("weak-dissonance-treatment");
    expectDescriptive(report.findings);
  });

  // Quarters with neighbor/passing dissonances only: observations,
  // nothing set aside. Verticals hand-checked in the fixture design.
  it("third species: treated dissonances are observations", () => {
    const notes: [string, number][] = [
      ["A4", 0], ["B4", 0.25], ["C#5", 0.5], ["B4", 0.75],
      ["G4", 1], ["F#4", 1.25], ["G4", 1.5], ["B4", 1.75],
      ["A4", 2], ["G4", 2.25], ["A4", 2.5], ["B4", 2.75],
      ["C#5", 3], ["D5", 3.25], ["E5", 3.5], ["C#5", 3.75],
      ["D5", 4],
    ];
    const report = checkCounterpoint({
      species: 3,
      cantus: ["D4", "E4", "F4", "E4", "D4"],
      counterpoint: notes.map(([pitch, onset]) => ({
        pitch,
        onset,
        duration: onset === 4 ? 1 : 0.25,
      })),
    });
    expect(report.findings.length).toBe(5);
    expect(
      report.findings.every(
        (f) => f.ruleId === "weak-dissonance-treatment" && f.kind === "observation",
      ),
    ).toBe(true);
    expectDescriptive(report.findings);
  });

  // Suspension chain: G tied over D (4-3), F tied over E (9-8 in
  // compound reading, minor second here), E tied over final D,
  // resolving to the unison inside the final span.
  it("fourth species: prepared suspensions resolving down by step", () => {
    const report = checkCounterpoint({
      species: 4,
      cantus: ["C4", "D4", "E4", "D4"],
      counterpoint: [
        { pitch: "G4", onset: 0, duration: 1.5 },
        { pitch: "F4", onset: 1.5, duration: 1 },
        { pitch: "E4", onset: 2.5, duration: 1 },
        { pitch: "D4", onset: 3.5, duration: 0.5 },
      ],
    });
    expect(report.findings).toHaveLength(3);
    expect(
      report.findings.every(
        (f) => f.ruleId === "suspension-treatment" && f.kind === "observation",
      ),
    ).toBe(true);
  });

  it("fourth species: an unprepared, unresolved downbeat dissonance", () => {
    const report = checkCounterpoint({
      species: 4,
      cantus: ["C4", "D4", "C4"],
      counterpoint: [
        { pitch: "E4", onset: 0, duration: 1.5 }, // third, then ninth over D
        { pitch: "A4", onset: 1.5, duration: 1 }, // leaps away, no step down
        { pitch: "C5", onset: 2.5, duration: 0.5 },
      ],
    });
    const suspension = report.findings.find((f) => f.ruleId === "suspension-treatment");
    expect(suspension?.stance).toBe("set-aside-in-this-school");
    expect(suspension?.message).toMatch(/resolution down by step/);
  });

  // Florid mixture: whole, halves, quarters, whole, final whole.
  it("fifth species: mixed rhythms with treated dissonance", () => {
    const report = checkCounterpoint({
      species: 5,
      cantus: ["D4", "E4", "F4", "E4", "D4"],
      counterpoint: [
        { pitch: "A4", onset: 0, duration: 1 },
        { pitch: "G4", onset: 1, duration: 0.5 },
        { pitch: "B4", onset: 1.5, duration: 0.5 },
        { pitch: "A4", onset: 2, duration: 0.25 },
        { pitch: "G4", onset: 2.25, duration: 0.25 },
        { pitch: "A4", onset: 2.5, duration: 0.25 },
        { pitch: "B4", onset: 2.75, duration: 0.25 },
        { pitch: "C#5", onset: 3, duration: 1 },
        { pitch: "D5", onset: 4, duration: 1 },
      ],
    });
    expect(
      report.findings.every((f) => f.kind === "observation"),
    ).toBe(true);
    expect(report.countsByRule["weak-dissonance-treatment"]).toBe(2);
  });

  it("rhythm shape, crossing, melodic, and modal readings", () => {
    const wrongRhythm = checkCounterpoint({
      species: 2,
      cantus: ["C4", "D4", "C4"],
      counterpoint: [
        { pitch: "G4", onset: 0, duration: 1 },
        { pitch: "A4", onset: 1, duration: 1 },
        { pitch: "C5", onset: 2, duration: 1 },
      ],
    });
    expect(wrongRhythm.findings.map((f) => f.ruleId)).toContain(
      "species-rhythm-shape",
    );

    const crossing = checkCounterpoint({
      species: 1,
      cantus: ["E4", "D4"],
      counterpoint: [
        { pitch: "B4", onset: 0, duration: 1 },
        { pitch: "C4", onset: 1, duration: 1 }, // below the cantus
      ],
      position: "above",
    });
    expect(crossing.findings.map((f) => f.ruleId)).toContain("voice-crossing");

    const augmented = checkCounterpoint({
      species: 1,
      cantus: ["C4", "D4", "C4"],
      counterpoint: [
        { pitch: "G4", onset: 0, duration: 1 },
        { pitch: "C#5", onset: 1, duration: 1 }, // augmented fourth leap
        { pitch: "C5", onset: 2, duration: 1 },
      ],
    });
    expect(augmented.findings.map((f) => f.ruleId)).toContain("melodic-interval");

    const modal = checkCounterpoint({
      species: 1,
      cantus: ["D4", "E4"],
      counterpoint: [
        { pitch: "A4", onset: 0, duration: 1 },
        { pitch: "E5", onset: 1, duration: 1 },
      ],
      mode: { tonic: "D" },
    });
    expect(modal.findings.map((f) => f.ruleId)).toContain("modal-final");
  });

  it("unavailable inputs and counterpoint below the cantus", () => {
    const badCantus = checkCounterpoint({
      species: 1,
      cantus: ["C", "D4"],
      counterpoint: [{ pitch: "G4", onset: 0, duration: 1 }],
    });
    expect(badCantus.status).toBe("unavailable");

    const below = checkCounterpoint({
      species: 1,
      cantus: ["D5", "E5", "D5"],
      counterpoint: [
        { pitch: "D4", onset: 0, duration: 1 },
        { pitch: "B3", onset: 1, duration: 1 },
        { pitch: "D4", onset: 2, duration: 1 },
      ],
    });
    expect(below.position).toBe("below");
    expect(below.verticalities[0].intervalName).toBe("perfect octave");
  });
});
