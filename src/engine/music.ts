// Music theory core (M11 engine v1, plan §4.2 M-L3/M-L5/M-L7/M-L9).
//
// Original code over standard facts: pitch classes, scale/mode pitch
// sets (cents-accurate where a framework is not 12-TET), chord spellings,
// progression patterns named by their traditions, neo-Riemannian PLR
// transforms, and meter/groove grids. Western tonality is one local
// system among many here: maqam/raga/gamelan rows are authored
// approximations of melodic frameworks (path/emphases matter, not just
// pitch sets) and are labeled as such in their provenance notes.
// No library is used and no text/examples are copied from any source.

import {
  ORIGINAL_PROVENANCE,
  type Provenance,
} from "./types";

// ---------------------------------------------------------------- pitch

/** Pitch class 0..11, C = 0. */
export type PitchClass = number;

export const SHARP_NAMES: readonly string[] = [
  "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B",
];
export const FLAT_NAMES: readonly string[] = [
  "C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B",
];

const LETTER_PC: Readonly<Record<string, number>> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};
const LETTERS = "CDEFGAB";

export function mod12(n: number): PitchClass {
  return ((n % 12) + 12) % 12;
}

export interface ParsedNote {
  name: string;
  letter: string;
  accidental: number; // -2..2
  pitchClass: PitchClass;
  /** MIDI number when an octave was given, else null. C4 = 60. */
  midi: number | null;
}

/** Parse "C", "F#", "Bb3", "E#4", "Gbb". Returns null when invalid. */
export function parseNote(text: string): ParsedNote | null {
  const match = /^([A-Ga-g])(#{1,2}|b{1,2}|♯|♭)?(-?\d)?$/.exec(text.trim());
  if (!match) return null;
  const letter = match[1].toUpperCase();
  const accText = match[2] ?? "";
  const accidental =
    accText === "♯" ? 1 : accText === "♭" ? -1
    : accText.startsWith("#") ? accText.length
    : accText.startsWith("b") ? -accText.length
    : 0;
  const pitchClass = mod12(LETTER_PC[letter] + accidental);
  const octave = match[3] === undefined ? null : Number(match[3]);
  const midi =
    octave === null ? null : (octave + 1) * 12 + LETTER_PC[letter] + accidental;
  const accName =
    accidental > 0 ? "#".repeat(accidental)
    : accidental < 0 ? "b".repeat(-accidental)
    : "";
  return {
    name: `${letter}${accName}${octave === null ? "" : octave}`,
    letter,
    accidental,
    pitchClass,
    midi,
  };
}

export function pitchClassName(
  pc: PitchClass,
  prefer: "sharp" | "flat" = "sharp",
): string {
  return (prefer === "flat" ? FLAT_NAMES : SHARP_NAMES)[mod12(pc)];
}

/** Semitones from one pitch class up to another (0..11). */
export function intervalSemitones(fromPc: PitchClass, toPc: PitchClass): number {
  return mod12(toPc - fromPc);
}

/** Cents for an equal-tempered semitone distance. */
export function centsForSemitones(semitones: number): number {
  return semitones * 100;
}

/** Cents for a frequency ratio, e.g. just fifth 3/2 ≈ 702 cents. */
export function centsForRatio(numerator: number, denominator: number): number {
  if (numerator <= 0 || denominator <= 0) return Number.NaN;
  return 1200 * Math.log2(numerator / denominator);
}

export interface JustInterval {
  name: string;
  ratio: readonly [number, number];
  cents: number;
  /** Nearest 12-TET semitones, for "doesn't exist on a piano" honesty. */
  nearestSemitones: number;
}

export const JUST_INTERVALS: readonly JustInterval[] = (
  [
    ["unison", 1, 1],
    ["minor second (16/15)", 16, 15],
    ["major second (9/8)", 9, 8],
    ["minor third (6/5)", 6, 5],
    ["major third (5/4)", 5, 4],
    ["perfect fourth (4/3)", 4, 3],
    ["perfect fifth (3/2)", 3, 2],
    ["minor sixth (8/5)", 8, 5],
    ["major sixth (5/3)", 5, 3],
    ["minor seventh (7/4, harmonic)", 7, 4],
    ["major seventh (15/8)", 15, 8],
    ["octave", 2, 1],
  ] as const
).map(([name, n, d]) => ({
  name,
  ratio: [n, d] as const,
  cents: centsForRatio(n, d),
  nearestSemitones: Math.round(centsForRatio(n, d) / 100),
}));

// ---------------------------------------------------------------- scales

export interface ScaleDefinition {
  id: string;
  name: string;
  /** Semitone offsets from tonic (12-TET rows). Empty for cents rows. */
  semitones: readonly number[];
  /** Cents offsets from tonic for non-12-TET frameworks. */
  cents?: readonly number[];
  family: string;
  era: string;
  region: string;
  genreTags: readonly string[];
  description: string;
  /** True when the pitch set approximates a framework that is really
   * about melodic path, emphasis, and ornament, not a fixed scale. */
  approximation?: boolean;
  provenance: Provenance;
}

const APPROX_NOTE =
  "Authored approximation: this tradition is a melodic framework (path, emphases, ornaments), not only a pitch set; intonation varies by context and performer.";

function scale(
  partial: Omit<ScaleDefinition, "provenance"> & { provenance?: Provenance },
): ScaleDefinition {
  return { provenance: ORIGINAL_PROVENANCE, ...partial };
}

export const SCALES: readonly ScaleDefinition[] = [
  scale({ id: "major", name: "Major (Ionian)", semitones: [0, 2, 4, 5, 7, 9, 11], family: "diatonic modes", era: "common-practice and after", region: "Europe / global pop", genreTags: ["pop", "country", "folk", "theatre"], description: "The diatonic major collection; one local system among many, not a universal default." }),
  scale({ id: "dorian", name: "Dorian", semitones: [0, 2, 3, 5, 7, 9, 10], family: "diatonic modes", era: "medieval modes; jazz/funk revival", region: "Europe / global", genreTags: ["jazz", "funk", "folk", "rock"], description: "Minor color with a raised sixth; the classic two-chord vamp mode." }),
  scale({ id: "phrygian", name: "Phrygian", semitones: [0, 1, 3, 5, 7, 8, 10], family: "diatonic modes", era: "medieval modes", region: "Europe / Mediterranean", genreTags: ["metal", "flamenco-adjacent", "film"], description: "Minor color with a flattened second close above the tonic." }),
  scale({ id: "lydian", name: "Lydian", semitones: [0, 2, 4, 6, 7, 9, 11], family: "diatonic modes", era: "medieval modes; film/jazz color", region: "Europe / global", genreTags: ["jazz", "film", "pop"], description: "Major color with a raised fourth; often heard as floating or bright." }),
  scale({ id: "mixolydian", name: "Mixolydian", semitones: [0, 2, 4, 5, 7, 9, 10], family: "diatonic modes", era: "medieval modes; blues/rock", region: "Europe / global", genreTags: ["rock", "blues", "country", "folk"], description: "Major color with a flattened seventh; dominant-chord home ground." }),
  scale({ id: "natural-minor", name: "Natural minor (Aeolian)", semitones: [0, 2, 3, 5, 7, 8, 10], family: "diatonic modes", era: "common-practice and after", region: "Europe / global pop", genreTags: ["pop", "rock", "rap", "edm"], description: "The relative minor collection; loop harmony in pop/EDM often lives here." }),
  scale({ id: "locrian", name: "Locrian", semitones: [0, 1, 3, 5, 6, 8, 10], family: "diatonic modes", era: "theory-complete mode", region: "Europe", genreTags: ["jazz", "metal"], description: "Diminished tonic color; more a theoretical completion than a home key for most traditions." }),
  scale({ id: "harmonic-minor", name: "Harmonic minor", semitones: [0, 2, 3, 5, 7, 8, 11], family: "minor variants", era: "Baroque–Romantic practice", region: "Europe / Middle East-adjacent color", genreTags: ["classical", "metal", "latin"], description: "Natural minor with raised seventh, giving a major dominant chord in minor." }),
  scale({ id: "melodic-minor", name: "Melodic minor (jazz form)", semitones: [0, 2, 3, 5, 7, 9, 11], family: "minor variants", era: "jazz practice", region: "global jazz", genreTags: ["jazz"], description: "Minor tonic with major sixth and seventh; parent of altered and Lydian-dominant sounds." }),
  scale({ id: "major-pentatonic", name: "Major pentatonic", semitones: [0, 2, 4, 7, 9], family: "pentatonic", era: "ancient and worldwide", region: "worldwide", genreTags: ["country", "folk", "pop", "gospel"], description: "Five-note collection found across many unrelated traditions." }),
  scale({ id: "minor-pentatonic", name: "Minor pentatonic", semitones: [0, 3, 5, 7, 10], family: "pentatonic", era: "ancient and worldwide", region: "worldwide", genreTags: ["blues", "rock", "rap", "rnb"], description: "Five-note minor collection; a shared vocabulary across blues, rock, and hip-hop melody." }),
  scale({ id: "blues", name: "Blues scale", semitones: [0, 3, 5, 6, 7, 10], family: "pentatonic", era: "20th-century African-American practice", region: "United States", genreTags: ["blues", "rock", "jazz", "gospel"], description: "Minor pentatonic plus the flattened fifth; blue-note inflection in performance bends these pitches." }),
  scale({ id: "whole-tone", name: "Whole-tone", semitones: [0, 2, 4, 6, 8, 10], family: "symmetric", era: "late-Romantic / impressionist; jazz", region: "Europe / global jazz", genreTags: ["jazz", "film", "classical"], description: "Six equal whole steps; no single tonic pull." }),
  scale({ id: "octatonic-whole-half", name: "Octatonic (whole–half)", semitones: [0, 2, 3, 5, 6, 8, 9, 11], family: "symmetric", era: "19th–20th century; jazz", region: "Europe / global jazz", genreTags: ["jazz", "classical", "film"], description: "Alternating whole and half steps; diminished-chord parent." }),
  scale({ id: "octatonic-half-whole", name: "Octatonic (half–whole)", semitones: [0, 1, 3, 4, 6, 7, 9, 10], family: "symmetric", era: "jazz practice", region: "global jazz", genreTags: ["jazz"], description: "Dominant-chord color collection in jazz chord-scale practice." }),
  scale({ id: "bebop-dominant", name: "Bebop dominant", semitones: [0, 2, 4, 5, 7, 9, 10, 11], family: "bebop", era: "1940s bebop", region: "United States / global jazz", genreTags: ["jazz"], description: "Mixolydian plus a chromatic passing tone so chord tones land on beats in eighth-note lines." }),
  scale({ id: "double-harmonic", name: "Double harmonic", semitones: [0, 1, 4, 5, 7, 8, 11], family: "minor variants", era: "various", region: "Mediterranean / Middle East / South Asia color", genreTags: ["world", "metal", "film"], description: "Two augmented-second gaps; a 12-TET relative of hijaz-family colors." }),
  scale({ id: "hirajoshi", name: "Hirajōshi (approximation)", semitones: [0, 2, 3, 7, 8], family: "pentatonic", era: "traditional", region: "Japan", genreTags: ["world", "film"], description: "Japanese pentatonic color, given here in 12-TET approximation.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
  scale({ id: "miyako-bushi", name: "Miyako-bushi (approximation)", semitones: [0, 1, 5, 7, 8], family: "pentatonic", era: "traditional", region: "Japan", genreTags: ["world", "film"], description: "Japanese pentatonic color with semitone above tonic, in 12-TET approximation.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
  scale({ id: "maqam-hijaz", name: "Maqam hijaz (approximation)", semitones: [], cents: [0, 100, 400, 500, 700, 800, 1000], family: "maqam", era: "centuries of practice", region: "Arab / Turkish / Persian worlds", genreTags: ["world"], description: "Hijaz-family pitch set in cents; a maqam is also a melodic path (sayr) with characteristic emphases and ornaments.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
  scale({ id: "maqam-rast", name: "Maqam rast (approximation)", semitones: [], cents: [0, 200, 350, 500, 700, 900, 1050], family: "maqam", era: "centuries of practice", region: "Arab / Turkish / Persian worlds", genreTags: ["world"], description: "Rast-family pitch set with neutral (quarter-tone) third and seventh; those pitches do not exist on a piano.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
  scale({ id: "raga-bhairavi", name: "Raga bhairavi pitch set (approximation)", semitones: [0, 1, 3, 5, 7, 8, 10], family: "raga", era: "centuries of practice", region: "South Asia", genreTags: ["world"], description: "Pitch-set approximation only; a raga is defined by ascent/descent shapes, characteristic phrases, and ornament.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
  scale({ id: "gamelan-slendro", name: "Gamelan sléndro (approximation)", semitones: [], cents: [0, 235, 475, 715, 955], family: "gamelan", era: "centuries of practice", region: "Java / Bali", genreTags: ["world"], description: "Roughly five equal steps per octave; actual tuning differs by ensemble and is part of its identity.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
  scale({ id: "gamelan-pelog", name: "Gamelan pélog (approximation)", semitones: [], cents: [0, 120, 270, 520, 670, 785, 950], family: "gamelan", era: "centuries of practice", region: "Java / Bali", genreTags: ["world"], description: "Seven unequal steps; ensembles tune differently, so cents here are illustrative.", approximation: true, provenance: { ...ORIGINAL_PROVENANCE, note: APPROX_NOTE } }),
];

export function getScale(id: string): ScaleDefinition | null {
  return SCALES.find((s) => s.id === id) ?? null;
}

export interface ScaleNote {
  degree: number; // 1-based
  name: string;
  pitchClass: PitchClass | null; // null when cents fall between piano keys
  semitones: number | null;
  cents: number;
}

/**
 * Build a scale on a tonic. Seven-note 12-TET scales are spelled with
 * successive letters (F# major gets E#, not F). Cents frameworks report
 * pitchClass only where a note lands on a piano key (±15 cents).
 */
export function buildScale(tonic: string, scaleId: string): ScaleNote[] | null {
  const def = getScale(scaleId);
  const parsed = parseNote(tonic);
  if (!def || !parsed) return null;
  const prefer = parsed.accidental < 0 ? "flat" : "sharp";
  if (def.cents) {
    return def.cents.map((cents, i) => {
      const nearest = Math.round(cents / 100);
      const onPiano = Math.abs(cents - nearest * 100) <= 15;
      const pc = onPiano ? mod12(parsed.pitchClass + nearest) : null;
      return {
        degree: i + 1,
        name: pc === null ? `+${cents}¢` : pitchClassName(pc, prefer),
        pitchClass: pc,
        semitones: onPiano ? nearest : null,
        cents,
      };
    });
  }
  const spellByLetter = def.semitones.length === 7;
  const startLetter = LETTERS.indexOf(parsed.letter);
  return def.semitones.map((semitones, i) => {
    const pc = mod12(parsed.pitchClass + semitones);
    let name = pitchClassName(pc, prefer);
    if (spellByLetter) {
      const letter = LETTERS[(startLetter + i) % 7];
      let diff = mod12(pc - LETTER_PC[letter]);
      if (diff > 6) diff -= 12;
      if (diff >= -2 && diff <= 2) {
        name = letter + (diff > 0 ? "#".repeat(diff) : "b".repeat(-diff));
      }
    }
    return { degree: i + 1, name, pitchClass: pc, semitones, cents: semitones * 100 };
  });
}

/** Rotate a scale definition to a mode starting on the given degree. */
export function modeIntervals(scaleId: string, degree: number): number[] | null {
  const def = getScale(scaleId);
  if (!def || def.semitones.length === 0) return null;
  const n = def.semitones.length;
  const start = ((degree - 1) % n + n) % n;
  const base = def.semitones[start];
  return def.semitones.map((_, i) => {
    const idx = start + i;
    const value = def.semitones[idx % n] + (idx >= n ? 12 : 0);
    return value - base;
  });
}

// ---------------------------------------------------------------- chords

export interface ChordQuality {
  id: string;
  symbol: string;
  name: string;
  /** Semitone offsets from root. */
  intervals: readonly number[];
  provenance: Provenance;
}

function quality(id: string, symbol: string, name: string, intervals: number[]): ChordQuality {
  return { id, symbol, name, intervals, provenance: ORIGINAL_PROVENANCE };
}

export const CHORD_QUALITIES: readonly ChordQuality[] = [
  quality("major", "", "major triad", [0, 4, 7]),
  quality("minor", "m", "minor triad", [0, 3, 7]),
  quality("diminished", "dim", "diminished triad", [0, 3, 6]),
  quality("augmented", "aug", "augmented triad", [0, 4, 8]),
  quality("sus2", "sus2", "suspended second", [0, 2, 7]),
  quality("sus4", "sus4", "suspended fourth", [0, 5, 7]),
  quality("power", "5", "power chord (root and fifth)", [0, 7]),
  quality("major6", "6", "major sixth", [0, 4, 7, 9]),
  quality("minor6", "m6", "minor sixth", [0, 3, 7, 9]),
  quality("dominant7", "7", "dominant seventh", [0, 4, 7, 10]),
  quality("major7", "maj7", "major seventh", [0, 4, 7, 11]),
  quality("minor7", "m7", "minor seventh", [0, 3, 7, 10]),
  quality("minor-major7", "mMaj7", "minor-major seventh", [0, 3, 7, 11]),
  quality("half-diminished7", "m7b5", "half-diminished seventh", [0, 3, 6, 10]),
  quality("diminished7", "dim7", "diminished seventh", [0, 3, 6, 9]),
  quality("add9", "add9", "added ninth", [0, 4, 7, 14]),
  quality("dominant9", "9", "dominant ninth", [0, 4, 7, 10, 14]),
  quality("major9", "maj9", "major ninth", [0, 4, 7, 11, 14]),
  quality("minor9", "m9", "minor ninth", [0, 3, 7, 10, 14]),
  quality("dominant11", "11", "dominant eleventh", [0, 4, 7, 10, 14, 17]),
  quality("minor11", "m11", "minor eleventh", [0, 3, 7, 10, 14, 17]),
  quality("dominant13", "13", "dominant thirteenth", [0, 4, 7, 10, 14, 21]),
  quality("dominant7flat9", "7b9", "dominant seventh flat ninth", [0, 4, 7, 10, 13]),
  quality("dominant7sharp5", "7#5", "dominant seventh sharp fifth", [0, 4, 8, 10]),
];

export function getChordQuality(idOrSymbol: string): ChordQuality | null {
  return (
    CHORD_QUALITIES.find((q) => q.id === idOrSymbol || q.symbol === idOrSymbol) ?? null
  );
}

export interface Chord {
  symbol: string;
  root: string;
  rootPc: PitchClass;
  quality: ChordQuality;
  bass: string | null;
  bassPc: PitchClass | null;
  /** Pitch classes of chord tones, root first. */
  pitchClasses: PitchClass[];
  noteNames: string[];
}

/** Parse "Am7", "F#maj7", "Bb7", "C/E", "G5", "Dsus4", "Ebm7b5". */
export function parseChordSymbol(text: string): Chord | null {
  const trimmed = text.trim();
  const slash = trimmed.split("/");
  if (slash.length > 2) return null;
  const main = slash[0];
  const rootMatch = /^([A-Ga-g](?:#{1,2}|b{1,2})?)(.*)$/.exec(main);
  if (!rootMatch) return null;
  const rootNote = parseNote(rootMatch[1]);
  if (!rootNote) return null;
  const suffix = rootMatch[2];
  // Longest symbol match wins so "m7b5" beats "m7" beats "m".
  const candidates = [...CHORD_QUALITIES].sort(
    (a, b) => b.symbol.length - a.symbol.length,
  );
  const found = candidates.find((q) => q.symbol === suffix);
  if (!found) return null;
  let bass: string | null = null;
  let bassPc: PitchClass | null = null;
  if (slash.length === 2) {
    const bassNote = parseNote(slash[1]);
    if (!bassNote) return null;
    bass = bassNote.name;
    bassPc = bassNote.pitchClass;
  }
  const prefer = rootNote.accidental < 0 ? "flat" : "sharp";
  const pitchClasses = found.intervals.map((i) => mod12(rootNote.pitchClass + i));
  return {
    symbol: trimmed,
    root: rootNote.name,
    rootPc: rootNote.pitchClass,
    quality: found,
    bass,
    bassPc,
    pitchClasses,
    noteNames: pitchClasses.map((pc) => pitchClassName(pc, prefer)),
  };
}

export function buildChord(root: string, qualityId: string): Chord | null {
  const q = getChordQuality(qualityId);
  const rootNote = parseNote(root);
  if (!q || !rootNote) return null;
  return parseChordSymbol(`${rootNote.name}${q.symbol}`);
}

export interface ChordIdentification {
  chord: Chord;
  /** 0 = root position; otherwise which chord tone is in the bass. */
  inversion: number;
}

/**
 * Identify a pitch-class set as a known chord quality (any inversion).
 * Some sets are genuinely ambiguous (Am7 and C6 share pitch classes);
 * the first supplied pitch class is tried as root first, so voicing
 * order breaks the tie the way a player's bass note would.
 */
export function identifyChord(pitchClasses: readonly number[]): ChordIdentification | null {
  const set = [...new Set(pitchClasses.map(mod12))].sort((a, b) => a - b);
  if (set.length < 2) return null;
  const bassPc = mod12(pitchClasses[0]);
  const rootOrder = [bassPc, ...set.filter((pc) => pc !== bassPc)];
  for (const rootPc of rootOrder) {
    const normalized = set.map((pc) => mod12(pc - rootPc)).sort((a, b) => a - b);
    for (const q of CHORD_QUALITIES) {
      const intervals = [...new Set(q.intervals.map(mod12))].sort((a, b) => a - b);
      if (
        intervals.length === normalized.length &&
        intervals.every((v, i) => v === normalized[i])
      ) {
        const chord = buildChord(pitchClassName(rootPc), q.id);
        if (!chord) return null;
        const inversion = Math.max(0, chord.pitchClasses.indexOf(bassPc));
        return { chord, inversion };
      }
    }
  }
  return null;
}

/** Transpose a chord symbol by semitones, respelling in the new key area. */
export function transposeChordSymbol(
  symbol: string,
  semitones: number,
  prefer: "sharp" | "flat" = "sharp",
): string | null {
  const chord = parseChordSymbol(symbol);
  if (!chord) return null;
  const root = pitchClassName(chord.rootPc + semitones, prefer);
  const bass =
    chord.bassPc === null
      ? ""
      : `/${pitchClassName(chord.bassPc + semitones, prefer)}`;
  return `${root}${chord.quality.symbol}${bass}`;
}

/**
 * Capo math: a chord shape fingered as if open sounds `capo` semitones
 * higher; to sound a target chord, finger the shape `capo` lower.
 */
export function capoShapeFor(soundingSymbol: string, capoFret: number): string | null {
  if (!Number.isInteger(capoFret) || capoFret < 0 || capoFret > 12) return null;
  return transposeChordSymbol(soundingSymbol, -capoFret);
}
export function capoSounding(shapeSymbol: string, capoFret: number): string | null {
  if (!Number.isInteger(capoFret) || capoFret < 0 || capoFret > 12) return null;
  return transposeChordSymbol(shapeSymbol, capoFret);
}

// ------------------------------------------------------- roman numerals

const ROMAN_DEGREES: Readonly<Record<string, number>> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7,
};
const DEGREE_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

export interface RomanChord {
  /** 1..7 */
  degree: number;
  /** Chromatic alteration of the scale degree, in semitones. */
  alteration: number;
  qualityId: string;
  /** Original text, e.g. "bVII", "ii7", "V7". */
  text: string;
}

/** Parse "I", "ii", "V7", "bVII", "#ivdim", "vi", "IVmaj7", "iiø7"→"iim7b5" style suffixes. */
export function parseRomanNumeral(text: string): RomanChord | null {
  const match = /^([b#]*)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/.exec(
    text.trim(),
  );
  if (!match) return null;
  const alteration = [...match[1]].reduce(
    (sum, ch) => sum + (ch === "#" ? 1 : -1),
    0,
  );
  const numeral = match[2];
  const degree = ROMAN_DEGREES[numeral.toUpperCase()];
  const isMinorCase = numeral === numeral.toLowerCase();
  const suffix = match[3];
  let qualityId: string;
  if (suffix === "") qualityId = isMinorCase ? "minor" : "major";
  else if (suffix === "dim") qualityId = "diminished";
  else if (suffix === "aug" || suffix === "+") qualityId = "augmented";
  else if (suffix === "7") qualityId = isMinorCase ? "minor7" : "dominant7";
  else if (suffix === "maj7") qualityId = "major7";
  else if (suffix === "m7b5" || suffix === "ø7") qualityId = "half-diminished7";
  else if (suffix === "dim7" || suffix === "o7") qualityId = "diminished7";
  else if (suffix === "9") qualityId = isMinorCase ? "minor9" : "dominant9";
  else return null;
  return { degree, alteration, qualityId, text: text.trim() };
}

/** Realize a roman numeral in a key (scale defaults to major; the
 * assumption is the caller's to surface, never hidden). */
export function realizeRoman(
  romanText: string,
  tonic: string,
  scaleId = "major",
): Chord | null {
  const roman = parseRomanNumeral(romanText);
  const notes = buildScale(tonic, scaleId);
  if (!roman || !notes || notes.length < 7) return null;
  const degreeNote = notes[roman.degree - 1];
  if (degreeNote.pitchClass === null) return null;
  // Spell from the degree letter so bVII in C is Bb, not A#, and Eb
  // major yields Bb from its own scale spelling.
  const degreeParsed = parseNote(degreeNote.name);
  if (!degreeParsed) return null;
  const accidental = degreeParsed.accidental + roman.alteration;
  if (accidental < -2 || accidental > 2) return null;
  const rootName =
    degreeParsed.letter +
    (accidental > 0 ? "#".repeat(accidental) : "b".repeat(-accidental));
  const q = getChordQuality(roman.qualityId);
  if (!q) return null;
  return parseChordSymbol(`${rootName}${q.symbol}`);
}

/** Describe a chord as a roman numeral in a key (borrowed chords get a
 * b/# prefix; that is description, not a fault). */
export function romanForChord(
  symbol: string,
  tonic: string,
  scaleId = "major",
): string | null {
  const chord = parseChordSymbol(symbol);
  const notes = buildScale(tonic, scaleId);
  if (!chord || !notes || notes.length < 7) return null;
  const rootParsed = parseNote(chord.root);
  let best: { degree: number; alteration: number } | null = null;
  for (const note of notes) {
    if (note.pitchClass === null) continue;
    let diff = mod12(chord.rootPc - note.pitchClass);
    if (diff > 6) diff -= 12;
    if (best === null || Math.abs(diff) < Math.abs(best.alteration)) {
      best = { degree: note.degree, alteration: diff };
    } else if (Math.abs(diff) === Math.abs(best.alteration) && diff !== best.alteration) {
      // Tie (Bb in C is bVII or #VI): follow the chord's own spelling,
      // defaulting to the flat side borrowed chords usually take.
      const preferFlat = !rootParsed || rootParsed.accidental <= 0;
      if (preferFlat && diff < best.alteration) {
        best = { degree: note.degree, alteration: diff };
      } else if (!preferFlat && diff > best.alteration) {
        best = { degree: note.degree, alteration: diff };
      }
    }
  }
  if (!best || Math.abs(best.alteration) > 1) return null;
  const base = DEGREE_ROMAN[best.degree - 1];
  const minorLike = ["minor", "minor7", "minor9", "minor11", "minor6", "diminished", "half-diminished7", "diminished7"].includes(chord.quality.id);
  const numeral = minorLike ? base.toLowerCase() : base;
  const prefix = best.alteration === 1 ? "#" : best.alteration === -1 ? "b" : "";
  const suffix =
    chord.quality.id === "dominant7" || chord.quality.id === "minor7" ? "7"
    : chord.quality.id === "major7" ? "maj7"
    : chord.quality.id === "diminished" ? "dim"
    : chord.quality.id === "half-diminished7" ? "m7b5"
    : chord.quality.id === "diminished7" ? "dim7"
    : "";
  return `${prefix}${numeral}${suffix}`;
}

/** Nashville number for a chord in a key: degree digit plus quality mark. */
export function nashvilleNumber(
  symbol: string,
  tonic: string,
  scaleId = "major",
): string | null {
  const roman = romanForChord(symbol, tonic, scaleId);
  if (!roman) return null;
  const parsed = parseRomanNumeral(roman);
  if (!parsed) return null;
  const prefix = parsed.alteration === 1 ? "#" : parsed.alteration === -1 ? "b" : "";
  const minor = parsed.qualityId.startsWith("minor") || parsed.qualityId.includes("diminished")
    ? "-"
    : "";
  return `${prefix}${parsed.degree}${minor}`;
}

export interface DiatonicChord {
  degree: number;
  roman: string;
  chord: Chord;
}

/** Triads (or seventh chords) built on each degree of a 7-note scale. */
export function diatonicChords(
  tonic: string,
  scaleId = "major",
  sevenths = false,
): DiatonicChord[] | null {
  const notes = buildScale(tonic, scaleId);
  if (!notes || notes.length !== 7 || notes.some((n) => n.pitchClass === null)) {
    return null;
  }
  const pcs = notes.map((n) => n.pitchClass as number);
  const out: DiatonicChord[] = [];
  for (let degree = 1; degree <= 7; degree++) {
    const stack = [0, 2, 4, ...(sevenths ? [6] : [])].map(
      (step) => pcs[(degree - 1 + step) % 7],
    );
    const identified = identifyChord(stack);
    if (!identified) return null;
    // Respell root with the scale letter (Bb in F major, not A#).
    const q = identified.chord.quality;
    const chord = parseChordSymbol(`${notes[degree - 1].name}${q.symbol}`);
    if (!chord) return null;
    const roman = romanForChord(chord.symbol, tonic, scaleId);
    if (!roman) return null;
    out.push({ degree, roman, chord });
  }
  return out;
}

// ------------------------------------------------------------ progressions

export interface ProgressionDefinition {
  id: string;
  name: string;
  /** Roman numerals, realized against the document key. */
  roman: readonly string[];
  /** Scale the numerals are read against. */
  scaleId: string;
  tradition: string;
  era: string;
  genreTags: readonly string[];
  description: string;
  provenance: Provenance;
}

function progression(
  partial: Omit<ProgressionDefinition, "provenance">,
): ProgressionDefinition {
  return { ...partial, provenance: ORIGINAL_PROVENANCE };
}

export const PROGRESSIONS: readonly ProgressionDefinition[] = [
  progression({ id: "ii-v-i", name: "ii–V–I", roman: ["ii7", "V7", "Imaj7"], scaleId: "major", tradition: "jazz harmony / functional harmony", era: "bebop to present", genreTags: ["jazz", "rnb", "gospel"], description: "The central cadence of jazz practice; guide tones (3rds and 7ths) move by step through it." }),
  progression({ id: "i-v-vi-iv", name: "I–V–vi–IV (four-chord loop)", roman: ["I", "V", "vi", "IV"], scaleId: "major", tradition: "pop loop harmony", era: "late 20th century to present", genreTags: ["pop", "rock", "country"], description: "A four-chord loop that can start on any of its chords; the loop, not a cadence, is the structure." }),
  progression({ id: "vi-iv-i-v", name: "vi–IV–I–V", roman: ["vi", "IV", "I", "V"], scaleId: "major", tradition: "pop loop harmony", era: "late 20th century to present", genreTags: ["pop", "edm", "rnb"], description: "The same four chords heard from the minor side; common under minor-feeling melodies." }),
  progression({ id: "andalusian", name: "Andalusian cadence i–VII–VI–V", roman: ["i", "VII", "VI", "V"], scaleId: "natural-minor", tradition: "flamenco / Mediterranean minor practice", era: "centuries of practice", genreTags: ["flamenco", "rock", "latin", "metal"], description: "Descending stepwise bass in minor, landing on a major dominant." }),
  progression({ id: "doo-wop", name: "I–vi–IV–V (doo-wop)", roman: ["I", "vi", "IV", "V"], scaleId: "major", tradition: "1950s vocal-group / doo-wop practice", era: "1950s", genreTags: ["pop", "rnb", "oldies"], description: "The vocal-group loop of the 1950s, still a shared pop vocabulary." }),
  progression({ id: "twelve-bar-blues", name: "12-bar blues", roman: ["I7", "I7", "I7", "I7", "IV7", "IV7", "I7", "I7", "V7", "IV7", "I7", "V7"], scaleId: "major", tradition: "blues practice", era: "early 20th century to present", genreTags: ["blues", "rock", "jazz", "country"], description: "Twelve bars in three four-bar phrases, matching the AAB lyric shape; dominant sevenths throughout are idiomatic here." }),
  progression({ id: "pachelbel", name: "I–V–vi–iii–IV–I–IV–V", roman: ["I", "V", "vi", "iii", "IV", "I", "IV", "V"], scaleId: "major", tradition: "Baroque sequence, reused in pop", era: "Baroque; pop reuse", genreTags: ["classical", "pop"], description: "A descending-fifth sequence with stepwise bass, long reused across eras." }),
  progression({ id: "country-i-iv-v", name: "I–IV–V", roman: ["I", "IV", "V"], scaleId: "major", tradition: "country / folk / rock practice", era: "20th century to present", genreTags: ["country", "folk", "rock", "gospel"], description: "Three major triads carrying a large share of country, folk, and rock songs." }),
  progression({ id: "gospel-vamp", name: "Gospel vamp I–IV (loop)", roman: ["I", "IV"], scaleId: "major", tradition: "gospel practice", era: "20th century to present", genreTags: ["gospel", "rnb", "soul"], description: "A two-chord vamp built for call-and-response and building intensity over repetition." }),
  progression({ id: "dorian-vamp", name: "Dorian vamp i–IV", roman: ["i", "IV"], scaleId: "dorian", tradition: "modal jazz / funk practice", era: "1960s to present", genreTags: ["jazz", "funk", "rock"], description: "Minor tonic to major IV: the Dorian raised sixth in chord form." }),
  progression({ id: "edm-minor-loop", name: "i–VI–III–VII (minor loop)", roman: ["i", "VI", "III", "VII"], scaleId: "natural-minor", tradition: "EDM / pop loop harmony", era: "21st century", genreTags: ["edm", "pop", "rap"], description: "A minor-key four-chord loop designed to cycle under build and drop sections." }),
  progression({ id: "jazz-turnaround", name: "I–vi–ii–V turnaround", roman: ["I", "vi", "ii", "V"], scaleId: "major", tradition: "jazz / Tin Pan Alley practice", era: "early–mid 20th century", genreTags: ["jazz", "theatre", "pop"], description: "A loop back to the top of the form, common at section ends in standards." }),
  progression({ id: "plagal-amen", name: "IV–I (plagal / amen)", roman: ["IV", "I"], scaleId: "major", tradition: "hymn / gospel practice", era: "centuries of practice", genreTags: ["gospel", "hymn", "folk"], description: "The 'amen' motion; a close that settles rather than drives." }),
];

export function getProgression(id: string): ProgressionDefinition | null {
  return PROGRESSIONS.find((p) => p.id === id) ?? null;
}

export function realizeProgression(
  progressionId: string,
  tonic: string,
): Chord[] | null {
  const def = getProgression(progressionId);
  if (!def) return null;
  const chords: Chord[] = [];
  for (const roman of def.roman) {
    const chord = realizeRoman(roman, tonic, def.scaleId);
    if (!chord) return null;
    chords.push(chord);
  }
  return chords;
}

/**
 * Does a chord sequence follow a progression pattern (as a loop, so any
 * rotation and whole repetitions count)? Comparison is by scale degree
 * and broad quality class, so I7 matches I in the blues pattern.
 */
export function matchesProgression(
  chordSymbols: readonly string[],
  progressionId: string,
  tonic: string,
): boolean {
  const def = getProgression(progressionId);
  if (!def || chordSymbols.length === 0) return false;
  const actual: string[] = [];
  for (const symbol of chordSymbols) {
    const roman = romanForChord(symbol, tonic, def.scaleId);
    if (!roman) return false;
    actual.push(romanBase(roman));
  }
  const pattern = def.roman.map(romanBase);
  if (actual.length < pattern.length && pattern.length > 4) {
    // Long forms (12-bar) need the full span to claim a match.
    return false;
  }
  for (let rotation = 0; rotation < pattern.length; rotation++) {
    let ok = true;
    for (let i = 0; i < actual.length; i++) {
      if (actual[i] !== pattern[(rotation + i) % pattern.length]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/** Degree+case only: "ii7" → "ii", "bVII" → "bVII", "Imaj7" → "I". */
export function romanBase(romanText: string): string {
  const parsed = parseRomanNumeral(romanText);
  if (!parsed) return romanText;
  const base = DEGREE_ROMAN[parsed.degree - 1];
  const minorLike = ["minor", "minor7", "minor9", "diminished", "half-diminished7", "diminished7"].includes(parsed.qualityId);
  const prefix = parsed.alteration === 1 ? "#" : parsed.alteration === -1 ? "b" : "";
  return `${prefix}${minorLike ? base.toLowerCase() : base}`;
}

// --------------------------------------------------- neo-Riemannian PLR

export interface Triad {
  rootPc: PitchClass;
  quality: "major" | "minor";
}

export function triadName(triad: Triad, prefer: "sharp" | "flat" = "sharp"): string {
  return `${pitchClassName(triad.rootPc, prefer)}${triad.quality === "minor" ? "m" : ""}`;
}

export function triadPitchClasses(triad: Triad): PitchClass[] {
  const third = triad.quality === "major" ? 4 : 3;
  return [triad.rootPc, mod12(triad.rootPc + third), mod12(triad.rootPc + 7)];
}

export type PlrTransform = "P" | "L" | "R";

/**
 * Neo-Riemannian P/L/R transforms (facts of the transformational school,
 * implemented originally): each keeps two common tones and moves one
 * voice by semitone (P, L) or whole tone (R). Each is its own inverse.
 */
export function applyPlr(triad: Triad, transform: PlrTransform): Triad {
  const { rootPc, quality } = triad;
  if (transform === "P") {
    return { rootPc, quality: quality === "major" ? "minor" : "major" };
  }
  if (transform === "L") {
    return quality === "major"
      ? { rootPc: mod12(rootPc + 4), quality: "minor" }
      : { rootPc: mod12(rootPc - 4), quality: "major" };
  }
  return quality === "major"
    ? { rootPc: mod12(rootPc - 3), quality: "minor" }
    : { rootPc: mod12(rootPc + 3), quality: "major" };
}

export function plrNeighbors(triad: Triad): Record<PlrTransform, Triad> {
  return {
    P: applyPlr(triad, "P"),
    L: applyPlr(triad, "L"),
    R: applyPlr(triad, "R"),
  };
}

/** Which PLR transform relates two triads, if any. */
export function plrRelation(a: Triad, b: Triad): PlrTransform | null {
  for (const t of ["P", "L", "R"] as const) {
    const moved = applyPlr(a, t);
    if (moved.rootPc === mod12(b.rootPc) && moved.quality === b.quality) return t;
  }
  return null;
}

export function triadOfChord(symbol: string): Triad | null {
  const chord = parseChordSymbol(symbol);
  if (!chord) return null;
  if (chord.quality.id === "major" || chord.quality.id === "dominant7" || chord.quality.id === "major7") {
    return { rootPc: chord.rootPc, quality: "major" };
  }
  if (chord.quality.id === "minor" || chord.quality.id === "minor7") {
    return { rootPc: chord.rootPc, quality: "minor" };
  }
  return null;
}

// ------------------------------------------------------------ meter/groove

export interface MeterInfo {
  text: string;
  beatsPerBar: number;
  beatUnit: number;
  kind: "simple" | "compound" | "additive";
  /** Beat groupings in beat units, e.g. 7/8 as [2, 2, 3] eighth notes. */
  grouping: number[];
  /** Length of one bar in quarter-note beats. */
  quarterBeatsPerBar: number;
}

export function parseMeter(text: string): MeterInfo | null {
  const match = /^(\d{1,2})\/(\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const beats = Number(match[1]);
  const unit = Number(match[2]);
  if (![2, 4, 8, 16].includes(unit) || beats < 1 || beats > 16) return null;
  let kind: MeterInfo["kind"] = "simple";
  let grouping: number[] = Array.from({ length: beats }, () => 1);
  if (unit === 8 && beats % 3 === 0 && beats > 3) {
    kind = "compound";
    grouping = Array.from({ length: beats / 3 }, () => 3);
  } else if ([5, 7, 9, 11].includes(beats) && unit === 8) {
    kind = "additive";
    grouping =
      beats === 5 ? [2, 3]
      : beats === 7 ? [2, 2, 3]
      : beats === 9 ? [2, 2, 2, 3]
      : [2, 2, 2, 2, 3];
  } else if (beats === 6 && unit === 8) {
    kind = "compound";
    grouping = [3, 3];
  }
  return {
    text: `${beats}/${unit}`,
    beatsPerBar: beats,
    beatUnit: unit,
    kind,
    grouping,
    quarterBeatsPerBar: beats * (4 / unit),
  };
}

export function barDurationMs(bpm: number, meterText: string): number | null {
  const meter = parseMeter(meterText);
  if (!meter || bpm <= 0) return null;
  return (60_000 / bpm) * meter.quarterBeatsPerBar;
}

/**
 * Subdivision onset positions within one bar, in quarter-note beats.
 * Swing delays off-beat eighths: ratio 0.5 = straight, ~0.67 = triplet
 * swing. The ratio is a description of a feel, not a rule.
 */
export function subdivisionGrid(
  meterText: string,
  subdivision: 2 | 3 | 4 = 2,
  swingRatio = 0.5,
): number[] | null {
  const meter = parseMeter(meterText);
  if (!meter) return null;
  const positions: number[] = [];
  const wholeBeats = Math.floor(meter.quarterBeatsPerBar);
  for (let beat = 0; beat < wholeBeats; beat++) {
    for (let sub = 0; sub < subdivision; sub++) {
      let offset = sub / subdivision;
      if (subdivision === 2 && sub === 1) offset = swingRatio;
      positions.push(beat + offset);
    }
  }
  return positions;
}

export interface GroovePattern {
  id: string;
  name: string;
  /** Onset positions in eighth-note units within the cycle. */
  onsetsEighths: readonly number[];
  cycleEighths: number;
  tradition: string;
  era: string;
  genreTags: readonly string[];
  description: string;
  provenance: Provenance;
}

function groove(partial: Omit<GroovePattern, "provenance">): GroovePattern {
  return { ...partial, provenance: ORIGINAL_PROVENANCE };
}

export const GROOVE_PATTERNS: readonly GroovePattern[] = [
  groove({ id: "son-clave-3-2", name: "Son clave 3–2", onsetsEighths: [0, 3, 6, 10, 12], cycleEighths: 16, tradition: "Afro-Cuban son practice", era: "20th century to present", genreTags: ["latin", "salsa", "jazz"], description: "Five strokes over two bars organizing the rhythm section; the 3-side leads." }),
  groove({ id: "son-clave-2-3", name: "Son clave 2–3", onsetsEighths: [2, 4, 8, 11, 14], cycleEighths: 16, tradition: "Afro-Cuban son practice", era: "20th century to present", genreTags: ["latin", "salsa", "jazz"], description: "The same clave cycle heard from the 2-side; arrangement parts align to its direction." }),
  groove({ id: "rumba-clave-3-2", name: "Rumba clave 3–2", onsetsEighths: [0, 3, 7, 10, 12], cycleEighths: 16, tradition: "Afro-Cuban rumba practice", era: "20th century to present", genreTags: ["latin", "rumba"], description: "Third stroke delayed by one eighth compared with son clave." }),
  groove({ id: "tresillo", name: "Tresillo", onsetsEighths: [0, 3, 6], cycleEighths: 8, tradition: "Afro-diasporic rhythm practice", era: "centuries of practice", genreTags: ["latin", "pop", "rap", "rnb"], description: "Three strokes dividing the bar 3+3+2; a foundation pattern across many genres." }),
  groove({ id: "four-on-the-floor", name: "Four on the floor", onsetsEighths: [0, 2, 4, 6], cycleEighths: 8, tradition: "disco / house / EDM practice", era: "1970s to present", genreTags: ["edm", "dance", "pop"], description: "Kick drum on every quarter note; the grid other parts syncopate against." }),
  groove({ id: "adi-tala", name: "Adi tala cycle (8 beats)", onsetsEighths: [0, 2, 4, 6, 8, 10, 12, 14], cycleEighths: 16, tradition: "Carnatic tala practice", era: "centuries of practice", genreTags: ["world"], description: "An eight-beat cycle with internal grouping; a framework for improvisation, given here as onset facts only." }),
  groove({ id: "aksak-7-8", name: "Aksak 7/8 (2+2+3)", onsetsEighths: [0, 2, 4], cycleEighths: 7, tradition: "Balkan / Turkish aksak practice", era: "centuries of practice", genreTags: ["world", "folk", "jazz"], description: "Additive meter grouped short-short-long; the limp is the groove." }),
];

export function getGroovePattern(id: string): GroovePattern | null {
  return GROOVE_PATTERNS.find((g) => g.id === id) ?? null;
}

/** Form templates (M-L9) as section sequences, labeled by tradition. */
export interface FormTemplate {
  id: string;
  name: string;
  sections: readonly string[];
  tradition: string;
  era: string;
  genreTags: readonly string[];
  description: string;
  provenance: Provenance;
}

export const FORM_TEMPLATES: readonly FormTemplate[] = [
  { id: "aaba", name: "AABA (32-bar song form)", sections: ["A", "A", "B", "A"], tradition: "Tin Pan Alley / jazz standard practice", era: "early–mid 20th century", genreTags: ["jazz", "theatre", "pop"], description: "Two statements, a contrasting bridge, and a return; each letter commonly eight bars.", provenance: ORIGINAL_PROVENANCE },
  { id: "verse-chorus-bridge", name: "Verse–chorus with bridge", sections: ["verse", "chorus", "verse", "chorus", "bridge", "chorus"], tradition: "pop song practice", era: "late 20th century to present", genreTags: ["pop", "rock", "country"], description: "Alternating narrative verses and a repeated hook section, with a late contrast section." , provenance: ORIGINAL_PROVENANCE },
  { id: "build-drop", name: "Build–drop", sections: ["intro", "build", "drop", "breakdown", "build", "drop"], tradition: "EDM practice", era: "21st century", genreTags: ["edm", "dance"], description: "Energy architecture: accumulation, release, reset, and a second cycle.", provenance: ORIGINAL_PROVENANCE },
  { id: "blues-aab", name: "Blues AAB stanza", sections: ["A", "A", "B"], tradition: "blues practice", era: "early 20th century to present", genreTags: ["blues", "folk", "rock"], description: "A line stated, restated, and answered, over the 12-bar harmonic cycle.", provenance: ORIGINAL_PROVENANCE },
  { id: "gospel-vamp-form", name: "Verse–chorus–vamp", sections: ["verse", "chorus", "verse", "chorus", "vamp"], tradition: "gospel practice", era: "20th century to present", genreTags: ["gospel", "rnb"], description: "Song sections opening into a vamp where call-and-response and intensity build.", provenance: ORIGINAL_PROVENANCE },
  { id: "kishotenketsu", name: "Kishōtenketsu (four-part)", sections: ["introduction", "development", "twist", "reconciliation"], tradition: "East Asian narrative practice", era: "centuries of practice", genreTags: ["story", "poem", "screenplay"], description: "Structure by turn and reconciliation rather than conflict and climax; an equal-standing alternative.", provenance: ORIGINAL_PROVENANCE },
];

