// Lens analyzer (M11 engine v1, plan §4.4/§4.7, detailed B14).
//
// Interprets lens rules (pure data) against an EngineInput and produces
// one LensDescription per chosen lens. Invariants, by construction:
//  - every flag names its tradition and carries a Why with provenance;
//  - no flag is an error, grade, or score — wording describes what the
//    named tradition notices, including where other traditions differ;
//  - disabling a lens removes exactly its flags (it simply is not run);
//  - two lenses over the same input yield two labeled descriptions;
//  - missing input (no key, no stress pattern) yields an honest note,
//    never a guessed suggestion;
//  - dialect/code-switch features are described as systematic variety
//    features under every lens, and no lens flags them as mistakes.

import {
  buildScale,
  getGroovePattern,
  getProgression,
  matchesProgression,
  parseChordSymbol,
  plrRelation,
  romanBase,
  romanForChord,
  triadName,
  triadOfChord,
  type Chord,
} from "./music";
import {
  analyzeLineProsody,
  detectAlliteration,
  detectAnaphora,
  detectEpistrophe,
  identifyMeter,
  schemeFromKeys,
  schemeFromLines,
  wordsOf,
} from "./prosody";
import { defaultRegistry, type LensRegistry } from "./lenses";
import { buildWhy } from "./why";
import type {
  EngineFlag,
  EngineInput,
  FlagKind,
  Lens,
  LensDescription,
  LensRule,
} from "./types";

interface RuleOutcome {
  flags: EngineFlag[];
  notes: string[];
}

class FlagBuilder {
  private count = 0;
  constructor(
    private readonly lens: Lens,
    private readonly rule: LensRule,
  ) {}

  flag(
    message: string,
    options: {
      kind?: FlagKind;
      subject?: string;
      confidence?: number;
      estimated?: boolean;
      extraAssumptions?: readonly string[];
    } = {},
  ): EngineFlag {
    this.count++;
    return {
      id: `${this.lens.id}:${this.rule.id}:${this.count}`,
      lensId: this.lens.id,
      tradition: this.lens.tradition,
      ruleId: this.rule.id,
      kind: options.kind ?? "observation",
      message,
      ...(options.subject === undefined ? {} : { subject: options.subject }),
      why: buildWhy({
        lens: this.lens,
        rule: this.rule,
        observation: message,
        confidence: options.confidence,
        estimated: options.estimated,
        extraAssumptions: options.extraAssumptions,
      }),
    };
  }
}

function paramString(rule: LensRule, key: string): string | null {
  const value = rule.params?.[key];
  return typeof value === "string" ? value : null;
}
function paramNumber(rule: LensRule, key: string): number | null {
  const value = rule.params?.[key];
  return typeof value === "number" ? value : null;
}
function paramArray(rule: LensRule, key: string): readonly (string | number)[] | null {
  const value = rule.params?.[key];
  return Array.isArray(value) ? value : null;
}

function parsedChords(input: EngineInput): Chord[] | null {
  if (!input.chords || input.chords.length === 0) return null;
  const chords: Chord[] = [];
  for (const symbol of input.chords) {
    const chord = parseChordSymbol(symbol);
    if (!chord) return null;
    chords.push(chord);
  }
  return chords;
}

function needChords(
  input: EngineInput,
  what: string,
): { chords: Chord[] } | { note: string } {
  const chords = parsedChords(input);
  if (!chords) {
    return {
      note: `${what} needs chord symbols (section chord metadata); none were supplied, so nothing is guessed.`,
    };
  }
  return { chords };
}

function needKey(
  input: EngineInput,
  what: string,
): { tonic: string; scaleId: string } | { note: string } {
  if (!input.key?.tonic) {
    return {
      note: `${what} needs a document key; no key is set, so the lens asks for one instead of guessing.`,
    };
  }
  return { tonic: input.key.tonic, scaleId: input.key.scaleId ?? "major" };
}

function needLines(
  input: EngineInput,
  what: string,
): { lines: readonly string[] } | { note: string } {
  if (!input.lines || input.lines.length === 0) {
    return { note: `${what} needs lyric/text lines; none were supplied.` };
  }
  return { lines: input.lines };
}

// ------------------------------------------------------------ rule runners

function runFunctionalCadence(
  b: FlagBuilder,
  input: EngineInput,
): RuleOutcome {
  const chords = needChords(input, "Cadence reading");
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const key = needKey(input, "Cadence reading");
  if ("note" in key) return { flags: [], notes: [key.note] };
  const romans = chords.chords.map((c) => {
    const roman = romanForChord(c.symbol, key.tonic, key.scaleId);
    return roman ? romanBase(roman) : null;
  });
  const flags: EngineFlag[] = [];
  const cadenceNames: Record<string, string> = {
    "V>I": "authentic cadence (V–I): dominant drive resolving to tonic",
    "V>i": "authentic cadence in minor (V–i)",
    "IV>I": "plagal cadence (IV–I): the settling 'amen' motion",
    "V>vi": "deceptive motion (V–vi): dominant diverted to the submediant",
    "V>VI": "deceptive motion in minor (V–VI)",
  };
  for (let i = 0; i + 1 < romans.length; i++) {
    const pair = `${romans[i]}>${romans[i + 1]}`;
    const name = cadenceNames[pair];
    if (name) {
      flags.push(
        b.flag(
          `${chords.chords[i].symbol} → ${chords.chords[i + 1].symbol} is an ${name} in ${key.tonic}.`,
          { subject: `${chords.chords[i].symbol} → ${chords.chords[i + 1].symbol}` },
        ),
      );
    }
  }
  const last = romans[romans.length - 1];
  if (last === "V" && romans.length > 1) {
    flags.push(
      b.flag(
        `The progression ends on ${chords.chords[chords.chords.length - 1].symbol} (V): a half cadence shape in this tradition, left open.`,
        { kind: "convention-note" },
      ),
    );
  }
  if (flags.length === 0) {
    flags.push(
      b.flag(
        `No V–I, IV–I, or deceptive cadence shape appears in ${chords.chords.map((c) => c.symbol).join(" – ")} read in ${key.tonic}; this tradition hears the motion as non-cadential, which other lenses describe in their own terms.`,
        { kind: "convention-note" },
      ),
    );
  }
  return { flags, notes: [] };
}

function runProgressionPattern(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const progressionId = paramString(rule, "progressionId");
  const def = progressionId ? getProgression(progressionId) : null;
  if (!def) return { flags: [], notes: [`Progression pattern data is unavailable for rule "${rule.id}".`] };
  const chords = needChords(input, `${def.name} reading`);
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const key = needKey(input, `${def.name} reading`);
  if ("note" in key) return { flags: [], notes: [key.note] };
  const symbols = chords.chords.map((c) => c.symbol);
  if (matchesProgression(symbols, def.id, key.tonic)) {
    return {
      flags: [
        b.flag(
          `${symbols.join(" – ")} follows the ${def.name} pattern (${def.roman.join("–")}) in ${key.tonic}, as ${def.tradition} uses it.`,
          { subject: symbols.join(" – ") },
        ),
      ],
      notes: [],
    };
  }
  return {
    flags: [
      b.flag(
        `${symbols.join(" – ")} does not follow the ${def.name} pattern (${def.roman.join("–")}) in ${key.tonic}; that is a description against this one pattern, and other patterns may fit.`,
        { kind: "convention-note", subject: symbols.join(" – ") },
      ),
    ],
    notes: [],
  };
}

function runScaleMembership(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const chords = needChords(input, "Scale-membership reading");
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const key = needKey(input, "Scale-membership reading");
  if ("note" in key) return { flags: [], notes: [key.note] };
  const scaleId = paramString(rule, "scaleId") ?? key.scaleId;
  const scaleNotes = buildScale(key.tonic, scaleId);
  if (!scaleNotes) {
    return { flags: [], notes: [`Scale "${scaleId}" is unavailable in this build; the lens shows no suggestion rather than a guessed one.`] };
  }
  const scalePcs = new Set(
    scaleNotes.map((n) => n.pitchClass).filter((pc): pc is number => pc !== null),
  );
  const flags: EngineFlag[] = [];
  for (const chord of chords.chords) {
    const outside = chord.noteNames.filter(
      (_, i) => !scalePcs.has(chord.pitchClasses[i]),
    );
    if (outside.length > 0) {
      flags.push(
        b.flag(
          `${chord.symbol} brings ${outside.join(", ")} from outside the ${key.tonic} ${scaleId} pitch set; traditions name this chromatic or borrowed color.`,
          { kind: "convention-note", subject: chord.symbol },
        ),
      );
    }
  }
  if (flags.length === 0) {
    flags.push(
      b.flag(
        `Every chord tone sits inside the ${key.tonic} ${scaleId} pitch set (${scaleNotes.map((n) => n.name).join(" ")}).`,
      ),
    );
  }
  return { flags, notes: [] };
}

function runParallelMotion(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const chords = needChords(input, "Parallel-motion reading");
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const stance = paramString(rule, "stance") ?? "species";
  const hasPerfectFifth = (chord: Chord): boolean =>
    chord.pitchClasses.includes((chord.rootPc + 7) % 12) &&
    chord.quality.id !== "diminished" &&
    chord.quality.id !== "half-diminished7";
  const flags: EngineFlag[] = [];
  for (let i = 0; i + 1 < chords.chords.length; i++) {
    const a = chords.chords[i];
    const c = chords.chords[i + 1];
    if (a.rootPc === c.rootPc) continue;
    if (hasPerfectFifth(a) && hasPerfectFifth(c)) {
      const message =
        stance === "idiomatic"
          ? `${a.symbol} → ${c.symbol} moves root-and-fifth shapes in parallel; in this tradition that motion is idiomatic riff/block-chord language.`
          : `${a.symbol} → ${c.symbol} moves in parallel perfect fifths; in this school that motion is set aside so voices stay independent. Other traditions use it as their core sound.`;
      flags.push(
        b.flag(message, {
          kind: "convention-note",
          subject: `${a.symbol} → ${c.symbol}`,
        }),
      );
    }
  }
  if (flags.length === 0) {
    flags.push(
      b.flag(
        `No parallel perfect-fifth motion appears between consecutive chords (${chords.chords.map((c) => c.symbol).join(" – ")}).`,
      ),
    );
  }
  return { flags, notes: [] };
}

function runPlrNeighbor(b: FlagBuilder, input: EngineInput): RuleOutcome {
  const chords = needChords(input, "PLR reading");
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const flags: EngineFlag[] = [];
  for (let i = 0; i + 1 < chords.chords.length; i++) {
    const a = triadOfChord(chords.chords[i].symbol);
    const c = triadOfChord(chords.chords[i + 1].symbol);
    if (!a || !c) continue;
    const relation = plrRelation(a, c);
    if (relation) {
      flags.push(
        b.flag(
          `${triadName(a)} → ${triadName(c)} is an ${relation} transform: two common tones, one voice moving by step, no tonic needed to explain it.`,
          { subject: `${chords.chords[i].symbol} → ${chords.chords[i + 1].symbol}` },
        ),
      );
    }
  }
  if (flags.length === 0) {
    flags.push(
      b.flag(
        "No adjacent triads here are P, L, or R neighbors; this lens has nothing to add about this progression, which is a limit of the lens, not of the music.",
        { kind: "convention-note" },
      ),
    );
  }
  return { flags, notes: [] };
}

function runModalVamp(b: FlagBuilder, input: EngineInput): RuleOutcome {
  const chords = needChords(input, "Vamp reading");
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const symbols = chords.chords.map((c) => c.symbol);
  const unique = [...new Set(symbols)];
  if (unique.length === 2 && symbols.length >= 4) {
    const alternates = symbols.every((s, i) => i === 0 || s !== symbols[i - 1]);
    if (alternates) {
      return {
        flags: [
          b.flag(
            `${symbols.join(" – ")} is a two-chord vamp (${unique.join(" / ")}): repetition sustains the mode instead of cadential pull.`,
          ),
        ],
        notes: [],
      };
    }
  }
  return {
    flags: [
      b.flag(
        `${symbols.join(" – ")} is not a two-chord vamp shape; modal practice also sustains modes by pedal and melody, which chord symbols alone do not show.`,
        { kind: "convention-note" },
      ),
    ],
    notes: [],
  };
}

function runGuideTones(b: FlagBuilder, input: EngineInput): RuleOutcome {
  const chords = needChords(input, "Guide-tone reading");
  if ("note" in chords) return { flags: [], notes: [chords.note] };
  const key = needKey(input, "Guide-tone reading");
  if ("note" in key) return { flags: [], notes: [key.note] };
  const flags: EngineFlag[] = [];
  for (let i = 0; i + 2 < chords.chords.length; i++) {
    const trio = chords.chords.slice(i, i + 3);
    const romans = trio.map((c) => {
      const roman = romanForChord(c.symbol, key.tonic, "major");
      return roman ? romanBase(roman) : null;
    });
    if (romans[0] === "ii" && romans[1] === "V" && romans[2] === "I") {
      const thirdOf = (chord: Chord): string => chord.noteNames[1] ?? "?";
      const seventhOf = (chord: Chord): string => chord.noteNames[3] ?? chord.noteNames[chord.noteNames.length - 1];
      flags.push(
        b.flag(
          `${trio.map((c) => c.symbol).join(" – ")} is ii–V–I in ${key.tonic}; guide tones move ${seventhOf(trio[0])}→${thirdOf(trio[1])} and ${seventhOf(trio[1])}→${thirdOf(trio[2])}, the stepwise 7th-to-3rd resolutions this practice tracks.`,
          { subject: trio.map((c) => c.symbol).join(" – ") },
        ),
      );
    }
  }
  if (flags.length === 0) {
    flags.push(
      b.flag(
        `No ii–V–I guide-tone chain appears in ${key.tonic}; other cadence shapes may be doing the work.`,
        { kind: "convention-note" },
      ),
    );
  }
  return { flags, notes: [] };
}

function runFormSections(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const sequence = paramArray(rule, "sequence")?.map(String) ?? [];
  if (!input.sectionLabels || input.sectionLabels.length === 0) {
    return { flags: [], notes: ["Form reading needs section labels; none were supplied."] };
  }
  const actual = input.sectionLabels.map((s) => s.trim().toLowerCase());
  const expected = sequence.map((s) => s.toLowerCase());
  const matches =
    actual.length >= expected.length &&
    expected.every((label, i) => actual[i] === label);
  const message = matches
    ? `Sections ${input.sectionLabels.join(" – ")} follow the ${sequence.join("–")} architecture of this tradition.`
    : `Sections ${input.sectionLabels.join(" – ")} differ from the ${sequence.join("–")} architecture of this tradition; form is a chosen shape, and other traditions shape sections differently.`;
  return {
    flags: [b.flag(message, { kind: matches ? "observation" : "convention-note" })],
    notes: [],
  };
}

function runSyllablePattern(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const pattern = paramArray(rule, "pattern")?.map(Number) ?? [];
  const repeating = rule.params?.repeating === true;
  const lines = needLines(input, "Syllable-pattern reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  if (pattern.length === 0) return { flags: [], notes: ["Syllable pattern data is unavailable."] };
  const counts = lines.lines.map((line) => analyzeLineProsody(line).syllables);
  const flags: EngineFlag[] = [];
  counts.forEach((count, i) => {
    const expected = repeating ? pattern[i % pattern.length] : pattern[i];
    if (expected === undefined) return;
    if (count === expected) {
      flags.push(
        b.flag(`Line ${i + 1} has ${count} syllables (estimated), matching this form's ${expected}.`, {
          subject: `line ${i + 1}`,
          estimated: true,
          confidence: 0.8,
        }),
      );
    } else {
      flags.push(
        b.flag(
          `Line ${i + 1} has ${count} syllables (estimated); this form commonly uses ${expected} there — a variation described against this lens only.`,
          { kind: "convention-note", subject: `line ${i + 1}`, estimated: true, confidence: 0.8 },
        ),
      );
    }
  });
  return { flags, notes: [] };
}

function runStressMeter(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  if (!input.stressPatterns || input.stressPatterns.length === 0) {
    return {
      flags: [],
      notes: [
        "Meter reading needs a stress pattern from dictionary or writer override; stress is not invented from spelling.",
      ],
    };
  }
  const footId = paramString(rule, "footId");
  const feetPerLine = paramNumber(rule, "feetPerLine");
  const flags: EngineFlag[] = [];
  input.stressPatterns.forEach((pattern, i) => {
    const candidates = identifyMeter(pattern);
    if (candidates.length === 0) return;
    const best = candidates[0];
    if (footId) {
      const wanted = candidates.find((c) => c.footId === footId);
      const fit = wanted ? Math.round(wanted.fit * 100) : 0;
      const lengthNote =
        feetPerLine === null || wanted?.feetPerLine === feetPerLine
          ? ""
          : ` at ${wanted?.feetPerLine} feet rather than ${feetPerLine}`;
      flags.push(
        b.flag(
          `Line ${i + 1} (${pattern}) fits ${wanted?.label ?? footId} at ${fit}% of syllables${lengthNote}; substitutions are part of this tradition's practice.`,
          { subject: `line ${i + 1}`, confidence: wanted?.fit ?? 0 },
        ),
      );
    } else if (best.fit < 0.6) {
      flags.push(
        b.flag(
          `Line ${i + 1} (${pattern}) has no dominant regular foot (best fit ${best.label} at ${Math.round(best.fit * 100)}%); free-verse cadence, sprung rhythm, and flow traditions describe such lines in their own terms.`,
          { kind: "convention-note", subject: `line ${i + 1}`, confidence: best.fit },
        ),
      );
    } else {
      flags.push(
        b.flag(
          `Line ${i + 1} (${pattern}) reads as ${best.label} at ${Math.round(best.fit * 100)}% fit in this tradition.`,
          { subject: `line ${i + 1}`, confidence: best.fit },
        ),
      );
    }
  });
  return { flags, notes: [] };
}

function runRhymeScheme(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const scheme = paramString(rule, "scheme") ?? "";
  const lines = needLines(input, "Rhyme-scheme reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  let actual: string;
  let estimated = false;
  if (input.rhymeKeys && input.rhymeKeys.length > 0) {
    actual = schemeFromKeys(input.rhymeKeys.slice(0, lines.lines.length));
  } else {
    actual = schemeFromLines(lines.lines).scheme;
    estimated = true;
  }
  // Compare the pattern shape, not literal letters: AABB vs CCDD is the
  // same couplet shape continuing. Normalize both by first appearance.
  const normalizeShape = (s: string): string => {
    const map = new Map<string, string>();
    let next = 0;
    return [...s]
      .map((ch) => {
        if (!/[A-Z]/.test(ch)) return ch;
        let mapped = map.get(ch);
        if (!mapped) {
          mapped = String.fromCharCode(65 + next++);
          map.set(ch, mapped);
        }
        return mapped;
      })
      .join("");
  };
  const expectedShape = normalizeShape(scheme);
  const actualShape = normalizeShape(actual);
  const matches =
    actualShape === expectedShape ||
    (scheme.length > 0 &&
      actualShape.length > expectedShape.length &&
      actualShape.startsWith(expectedShape));
  const message = matches
    ? `End-rhyme scheme ${actual} follows the ${scheme} shape of this tradition${estimated ? " (spelling estimate)" : ""}.`
    : `End-rhyme scheme ${actual} differs from the ${scheme} shape of this tradition${estimated ? " (spelling estimate)" : ""}; slant and internal rhyme traditions organize endings differently.`;
  return {
    flags: [
      b.flag(message, {
        kind: matches ? "observation" : "convention-note",
        estimated,
        confidence: estimated ? 0.6 : 1,
      }),
    ],
    notes: [],
  };
}

function runRepetitionFigure(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const figure = paramString(rule, "figure") ?? "anaphora";
  const lines = needLines(input, "Figure reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  const hits =
    figure === "epistrophe"
      ? detectEpistrophe(lines.lines)
      : figure === "alliteration"
        ? detectAlliteration(lines.lines)
        : detectAnaphora(lines.lines);
  if (hits.length === 0) {
    return {
      flags: [
        b.flag(`No ${figure} appears in these lines; the device is available in this tradition, not required by it.`, {
          kind: "convention-note",
        }),
      ],
      notes: [],
    };
  }
  return {
    flags: hits.map((hit) =>
      b.flag(
        `${figure[0].toUpperCase()}${figure.slice(1)} on "${hit.text}" across line${hit.lines.length > 1 ? "s" : ""} ${hit.lines.map((i) => i + 1).join(", ")}: repetition as deliberate emphasis in this tradition.`,
        { subject: hit.lines.map((i) => `line ${i + 1}`).join(", ") },
      ),
    ),
    notes: [],
  };
}

function runHookTitle(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const lines = needLines(input, "Title-placement reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  if (!input.title?.trim()) {
    return { flags: [], notes: ["Title-placement reading needs a title; none was supplied."] };
  }
  const within = paramNumber(rule, "withinFirstLines") ?? 4;
  const title = input.title.trim().toLowerCase();
  const foundAt = lines.lines.findIndex((line) =>
    line.toLowerCase().includes(title),
  );
  if (foundAt === -1) {
    return {
      flags: [
        b.flag(
          `The title "${input.title}" does not appear in these lines; this tradition usually states the title in the hook, while other traditions keep titles off the page.`,
          { kind: "convention-note" },
        ),
      ],
      notes: [],
    };
  }
  const early = foundAt < within;
  return {
    flags: [
      b.flag(
        `The title "${input.title}" lands on line ${foundAt + 1}${early ? `, inside the first ${within} lines where this tradition places the hook` : `, later than the first ${within} lines this tradition favors for the hook`}.`,
        { kind: early ? "observation" : "convention-note", subject: `line ${foundAt + 1}` },
      ),
    ],
    notes: [],
  };
}

function runFlowDensity(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const lines = needLines(input, "Flow-density reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  const profile = paramString(rule, "profile") ?? "flow";
  const counts = lines.lines.map((line) => analyzeLineProsody(line).syllables);
  const total = counts.reduce((sum, c) => sum + c, 0);
  const mean = counts.length > 0 ? total / counts.length : 0;
  const variance =
    counts.length > 0
      ? counts.reduce((sum, c) => sum + (c - mean) ** 2, 0) / counts.length
      : 0;
  const spread = Math.sqrt(variance);
  const profileNote =
    profile === "regular"
      ? spread <= 1.5
        ? "Even counts fit this era profile's bar regularity."
        : "Counts vary more than this era profile's typical bar regularity; other era profiles vary on purpose."
      : profile === "triplet"
        ? "Counts clustering near multiples of three suit triplet subdivision in this profile."
        : "Density and its shifts are placement choices against the beat grid in this tradition.";
  return {
    flags: [
      b.flag(
        `Syllables per line (estimated): ${counts.join(", ")} — mean ${mean.toFixed(1)}, spread ${spread.toFixed(1)}. ${profileNote}`,
        { estimated: true, confidence: 0.8 },
      ),
    ],
    notes: [],
  };
}

// Variety features: systematic features of English varieties and
// code-switching, described respectfully. Detection is deliberately
// narrow (clear surface patterns) and every hit is a variety-note.
const VARIETY_PATTERNS: readonly {
  id: string;
  pattern: RegExp;
  description: string;
}[] = [
  {
    id: "habitual-be",
    pattern: /\b(he|she|they|we|you|it) be [a-z]+ing\b/i,
    description:
      "habitual 'be' (as in 'he be working'): in African American English this marks an action that happens habitually, a distinction standard varieties need extra words for",
  },
  {
    id: "negative-concord",
    pattern: /\b(ain't|don't|didn't|can't|won't|isn't|aren't)\b[^.!?]*\b(no|nothing|nobody|nowhere|never)\b/i,
    description:
      "negative concord (multiple negative forms agreeing): a systematic pattern in many English varieties with a long history in the language",
  },
  {
    id: "aint",
    pattern: /\bain't\b/i,
    description:
      "'ain't': a long-established form across many English varieties, with its own consistent uses",
  },
  {
    id: "yall",
    pattern: /\by'all\b/i,
    description:
      "'y'all': a second-person plural pronoun filling a gap standard English left open, systematic in Southern and African American varieties and spreading beyond them",
  },
  {
    id: "finna",
    pattern: /\bfinna\b/i,
    description:
      "'finna' (from 'fixing to'): an immediate-future marker in African American English and youth varieties",
  },
  {
    id: "code-switch-es",
    pattern: /\b(corazón|noche|barrio|amor|vida|mi gente|órale|gracias|familia|calle)\b/i,
    description:
      "Spanish–English code-switching: bilingual speakers switching by audience, topic, and emphasis, a rule-governed practice in bilingual communities",
  },
];

function runVarietyFeatures(b: FlagBuilder, input: EngineInput): RuleOutcome {
  const lines = needLines(input, "Variety reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  const flags: EngineFlag[] = [];
  lines.lines.forEach((line, i) => {
    for (const feature of VARIETY_PATTERNS) {
      if (feature.pattern.test(line)) {
        flags.push(
          b.flag(
            `Line ${i + 1} shows ${feature.description}. Described as a variety feature; no lens in this engine treats it as a mistake.`,
            { kind: "variety-note", subject: `line ${i + 1}` },
          ),
        );
      }
    }
  });
  if (flags.length === 0) {
    flags.push(
      b.flag(
        "No catalogued variety features appear in these lines; the catalogue is partial and absence here says nothing about the writer's variety.",
        { kind: "variety-note" },
      ),
    );
  }
  return { flags, notes: [] };
}

function runUsageNote(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const lines = needLines(input, "Usage reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  const patternId = paramString(rule, "patternId") ?? "passive";
  const flags: EngineFlag[] = [];
  lines.lines.forEach((line, i) => {
    if (patternId === "passive") {
      const match = /\b(was|were|is|are|been|be)\s+([a-z]+ed)\s+by\b/i.exec(line);
      if (match) {
        flags.push(
          b.flag(
            `Line ${i + 1} uses a passive construction ("${match[0]}"); this prescriptive school prefers active voice in formal prose. Descriptive grammar notes passive voice is a normal English resource, and dialogue/dialect are outside this lens's scope.`,
            { kind: "convention-note", subject: `line ${i + 1}` },
          ),
        );
      }
    } else if (patternId === "intensifier") {
      const match = /\b(very|really|quite)\s+([a-z]+)/i.exec(line);
      if (match) {
        flags.push(
          b.flag(
            `Line ${i + 1} intensifies with "${match[1]}"; this school trims intensifiers as needless words in formal prose. Other traditions use them for voice and emphasis.`,
            { kind: "convention-note", subject: `line ${i + 1}` },
          ),
        );
      }
    }
  });
  if (flags.length === 0) {
    flags.push(
      b.flag(
        patternId === "passive"
          ? "No passive constructions of the tracked shape appear; this school would note the active voice approvingly, other schools would not comment."
          : "No tracked intensifiers appear in these lines.",
        { kind: "convention-note" },
      ),
    );
  }
  return { flags, notes: [] };
}

function runGroovePattern(
  b: FlagBuilder,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const grooveId = paramString(rule, "grooveId");
  const def = grooveId ? getGroovePattern(grooveId) : null;
  if (!def) return { flags: [], notes: ["Groove pattern data is unavailable for this rule."] };
  if (!input.onsets || input.onsets.length === 0) {
    return {
      flags: [],
      notes: [`${def.name} reading needs onset positions in beats; none were supplied.`],
    };
  }
  const expectedBeats = def.onsetsEighths.map((e) => e / 2);
  const tolerance = 0.06;
  const matched = expectedBeats.filter((expected) =>
    input.onsets!.some((onset) => Math.abs(onset - expected) <= tolerance),
  ).length;
  return {
    flags: [
      b.flag(
        `${matched} of ${expectedBeats.length} ${def.name} onsets (${expectedBeats.join(", ")} beats) are present in the supplied onsets (${input.onsets.join(", ")}); ${def.description}`,
        { kind: matched === expectedBeats.length ? "observation" : "convention-note" },
      ),
    ],
    notes: [],
  };
}

function runLineFinalVowel(b: FlagBuilder, input: EngineInput): RuleOutcome {
  const lines = needLines(input, "Line-final vowel reading");
  if ("note" in lines) return { flags: [], notes: [lines.note] };
  const finals = lines.lines.map((line) => {
    const words = wordsOf(line);
    return words.length > 0 ? words[words.length - 1].toLowerCase() : "";
  });
  const open = finals.filter((word) => /[ao]$/.test(word) || /ay$|ey$/.test(word));
  return {
    flags: [
      b.flag(
        `${open.length} of ${finals.length} lines end on open-vowel spellings (${finals.join(", ") || "none"}); open final vowels carry melisma and held notes more easily in this tradition. Spelling estimate only.`,
        { estimated: true, confidence: 0.6 },
      ),
    ],
    notes: [],
  };
}

function runCallResponse(b: FlagBuilder, input: EngineInput): RuleOutcome {
  if (!input.sectionLabels || input.sectionLabels.length === 0) {
    return { flags: [], notes: ["Call-and-response reading needs section labels; none were supplied."] };
  }
  const labels = input.sectionLabels.map((s) => s.trim().toLowerCase());
  const hasCall = labels.some((l) => l.includes("call"));
  const hasResponse = labels.some((l) => l.includes("response"));
  const message =
    hasCall && hasResponse
      ? `Sections ${input.sectionLabels.join(" – ")} include call and response parts, the exchange this tradition builds on.`
      : `Sections ${input.sectionLabels.join(" – ")} carry no call/response labels; the exchange may live inside sections, which labels alone do not show.`;
  return {
    flags: [b.flag(message, { kind: hasCall && hasResponse ? "observation" : "convention-note" })],
    notes: [],
  };
}

function runRule(
  lens: Lens,
  rule: LensRule,
  input: EngineInput,
): RuleOutcome {
  const b = new FlagBuilder(lens, rule);
  switch (rule.kind) {
    case "functional-cadence":
      return runFunctionalCadence(b, input);
    case "progression-pattern":
      return runProgressionPattern(b, rule, input);
    case "scale-membership":
      return runScaleMembership(b, rule, input);
    case "parallel-motion":
      return runParallelMotion(b, rule, input);
    case "plr-neighbor":
      return runPlrNeighbor(b, input);
    case "modal-vamp":
      return runModalVamp(b, input);
    case "jazz-guide-tones":
      return runGuideTones(b, input);
    case "form-sections":
      return runFormSections(b, rule, input);
    case "syllable-pattern":
      return runSyllablePattern(b, rule, input);
    case "stress-meter":
      return runStressMeter(b, rule, input);
    case "rhyme-scheme-pattern":
      return runRhymeScheme(b, rule, input);
    case "repetition-figure":
      return runRepetitionFigure(b, rule, input);
    case "hook-title":
      return runHookTitle(b, rule, input);
    case "flow-density":
      return runFlowDensity(b, rule, input);
    case "variety-features":
      return runVarietyFeatures(b, input);
    case "usage-note":
      return runUsageNote(b, rule, input);
    case "groove-pattern":
      return runGroovePattern(b, rule, input);
    case "line-final-vowel":
      return runLineFinalVowel(b, input);
    case "call-response":
      return runCallResponse(b, input);
  }
}

// ------------------------------------------------------------------- public

/**
 * Describe an input under one lens. Unknown lens ids return an honest
 * "unavailable" description with a reason — never fake flags (B14).
 */
export function analyzeWithLens(
  input: EngineInput,
  lensId: string,
  registry: LensRegistry = defaultRegistry,
): LensDescription {
  const lens = registry.get(lensId);
  if (!lens) {
    return {
      lensId,
      lensName: lensId,
      tradition: "unknown",
      category: "theory",
      status: "unavailable",
      unavailableReason: `Lens "${lensId}" is not in this build's registry; it may come from a newer version or a shared bundle. No description is guessed.`,
      summary: `Lens "${lensId}" unavailable in this build.`,
      flags: [],
      notes: [],
    };
  }
  const flags: EngineFlag[] = [];
  const notes: string[] = [];
  for (const rule of lens.rules) {
    const outcome = runRule(lens, rule, input);
    flags.push(...outcome.flags);
    notes.push(...outcome.notes);
  }
  return {
    lensId: lens.id,
    lensName: lens.name,
    tradition: lens.tradition,
    category: lens.category,
    status: "described",
    summary:
      flags.length > 0
        ? `${lens.name} (${lens.tradition}): ${flags.length} observation${flags.length === 1 ? "" : "s"}.`
        : `${lens.name} (${lens.tradition}): nothing to describe yet${notes.length > 0 ? " — see notes" : ""}.`,
    flags,
    notes,
  };
}

/**
 * Describe an input under several lenses, in selection order. The
 * descriptions sit side by side; the engine picks no winner (§4.7).
 * An empty selection describes nothing — the neutral default.
 */
export function analyzeWithLenses(
  input: EngineInput,
  lensIds: readonly string[],
  registry: LensRegistry = defaultRegistry,
): LensDescription[] {
  return lensIds.map((id) => analyzeWithLens(input, id, registry));
}
