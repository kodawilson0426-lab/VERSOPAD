// VersoPad chord voicings (wave 13, lane 6).
//
// Descriptive voicing construction and reading: given a chord symbol,
// build the voicings several named traditions actually use — close
// position and its inversions, spread (open) position, jazz drop-2 /
// drop-3 / drop-2-and-4, shell (guide-tone) voicings, and rootless
// voicings — and given a set of notes, describe the voicing that is
// there: bass and top tone, inversion and figured bass, spacing,
// doubling and omission against a stated chord, stacking, and every
// exact pitch-class identification the notes support.
//
// Nothing here ranks voicings. Close and wide, complete and shell,
// root in the bass and root left to another instrument are all
// ordinary choices with traditions behind them; this module names the
// construction, the tradition, and the counts, and leaves the choice
// to the writer. Generation order is construction order (kind, then
// rotation), never a recommendation order.
//
// Honesty rules (same contract as music/beatGrid.ts and engine/harmony.ts):
//   - Spelling follows chord degree letters, so D diminished spells
//     D–F–Ab (not D–F–G#) and F# major seventh keeps its E#. MIDI
//     input carries no spelling: names for MIDI notes are labeled
//     assumed (sharp or flat preference), never presented as written.
//   - Identification is exact pitch-class-set matching against the
//     engine's chord qualities. Ambiguous sets (C6 / Am7, diminished
//     sevenths) list every candidate; none is declared the winner.
//     Incomplete voicings (a shell with no fifth) identify only
//     against a chord symbol the caller supplies — omission is then
//     described, not repaired.
//   - Constructions that would move or omit a named slash bass are
//     reported unavailable for slash chords, with the reason, rather
//     than silently producing a different bass.
//   - Spacing labels use stated semitone thresholds (see
//     spacingLabelOf); stacking labels count semitones only, because
//     a 5-semitone gap is a fourth only when the spelling says so.
//   - Pitch is 12-TET pitch classes plus octave. Intonation,
//     fingering, and instrument range are not modeled; range filters
//     are the caller's numbers, applied and counted when used.

import {
  CHORD_QUALITIES,
  mod12,
  parseChordSymbol,
  parseNote,
  pitchClassName,
  type Chord,
} from "../engine/music";

/** Notes read in one voicing; more are counted and set aside. */
export const MAX_VOICING_NOTES = 24;
/** Voicings in one described sequence. */
export const MAX_VOICING_SEQUENCE = 256;

/* ------------------------------------------------------------------ */
/* Chord-tone spelling                                                 */
/* ------------------------------------------------------------------ */

/**
 * Scale degree of each chord tone, by quality id. This is what makes
 * spelling degree-true: the third of a chord is always some kind of
 * third (letter two steps above the root letter), the ninth some kind
 * of second an octave up, and so on.
 */
const QUALITY_DEGREES: Readonly<Record<string, readonly number[]>> = {
  major: [1, 3, 5],
  minor: [1, 3, 5],
  diminished: [1, 3, 5],
  augmented: [1, 3, 5],
  sus2: [1, 2, 5],
  sus4: [1, 4, 5],
  power: [1, 5],
  major6: [1, 3, 5, 6],
  minor6: [1, 3, 5, 6],
  dominant7: [1, 3, 5, 7],
  major7: [1, 3, 5, 7],
  minor7: [1, 3, 5, 7],
  "minor-major7": [1, 3, 5, 7],
  "half-diminished7": [1, 3, 5, 7],
  diminished7: [1, 3, 5, 7],
  add9: [1, 3, 5, 9],
  dominant9: [1, 3, 5, 7, 9],
  major9: [1, 3, 5, 7, 9],
  minor9: [1, 3, 5, 7, 9],
  dominant11: [1, 3, 5, 7, 9, 11],
  minor11: [1, 3, 5, 7, 9, 11],
  dominant13: [1, 3, 5, 7, 9, 13],
  dominant7flat9: [1, 3, 5, 7, 9],
  dominant7sharp5: [1, 3, 5, 7],
};

const LETTERS = "CDEFGAB";
const LETTER_PC: Readonly<Record<string, number>> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};

export function degreeLabel(degree: number): string {
  if (degree === 1) return "root";
  const suffix =
    degree % 10 === 2 && degree !== 12
      ? "nd"
      : degree % 10 === 3 && degree !== 13
        ? "rd"
        : "th";
  return `${degree}${suffix}`;
}

export interface ChordToneSpelling {
  /** Position in the chord's tone list, root first. */
  index: number;
  /** Scale degree (1 root, 3 third, 9 ninth, …). */
  degree: number;
  degreeLabel: string;
  /** Degree-true note name without octave, e.g. "Ab", "E#". */
  name: string;
  pitchClass: number;
  /** Semitones above the root as written in the quality (9th = 14). */
  intervalFromRoot: number;
}

/**
 * Spell a chord's tones by degree letter. Null when the symbol does
 * not parse or the quality has no degree table (none currently).
 */
export function spellChordTones(
  symbol: string,
): { chord: Chord; tones: ChordToneSpelling[] } | null {
  const chord = parseChordSymbol(symbol);
  if (!chord) return null;
  const degrees = QUALITY_DEGREES[chord.quality.id];
  const root = parseNote(chord.root);
  if (!degrees || !root) return null;
  const rootLetterIndex = LETTERS.indexOf(root.letter);
  const tones = degrees.map((degree, index) => {
    const letter = LETTERS[(rootLetterIndex + degree - 1) % 7];
    // Natural (unaltered) compound interval of this degree letter.
    const natural =
      mod12(LETTER_PC[letter] - LETTER_PC[root.letter]) +
      12 * Math.floor((degree - 1) / 7);
    const intervalFromRoot = chord.quality.intervals[index];
    const accidental =
      intervalFromRoot - natural + root.accidental;
    const name =
      letter +
      (accidental > 0 ? "#".repeat(accidental) : "b".repeat(-accidental));
    return {
      index,
      degree,
      degreeLabel: degreeLabel(degree),
      name,
      pitchClass: chord.pitchClasses[index],
      intervalFromRoot,
    };
  });
  return { chord, tones };
}

/* ------------------------------------------------------------------ */
/* Voicing kinds (the descriptive catalogue)                           */
/* ------------------------------------------------------------------ */

export type VoicingKind =
  | "close"
  | "spread"
  | "drop-2"
  | "drop-3"
  | "drop-2-and-4"
  | "shell"
  | "rootless";

export interface VoicingKindInfo {
  kind: VoicingKind;
  name: string;
  tradition: string;
  /** How the construction is built here, in plain words. */
  construction: string;
  description: string;
}

export const VOICING_KIND_INFO: readonly VoicingKindInfo[] = [
  {
    kind: "close",
    name: "Close position",
    tradition: "common-practice keyboard and choral spacing",
    construction:
      "Chord tones stacked in order with no gaps beyond the next chord tone; each rotation puts a different chord tone in the bass (the inversions).",
    description:
      "The reference spacing other constructions are described against. Every chord tone present, inside roughly an octave for triads and seventh chords.",
  },
  {
    kind: "spread",
    name: "Spread (open) position",
    tradition: "open-position keyboard and guitar practice",
    construction:
      "Close position with alternate upper voices (2nd, 4th, … from the bottom) raised an octave. For a triad this gives the familiar root–fifth–third-up shape.",
    description:
      "Wider gaps between voices than close position; the same pitch classes heard with more air between them.",
  },
  {
    kind: "drop-2",
    name: "Drop-2",
    tradition: "jazz guitar and piano drop-voicing practice",
    construction:
      "Close position with the second voice from the top dropped an octave, then re-sorted. Needs at least four chord tones here.",
    description:
      "A staple jazz guitar spacing: one voice below the close stack opens the middle of the chord while the top tone stays put.",
  },
  {
    kind: "drop-3",
    name: "Drop-3",
    tradition: "jazz guitar and piano drop-voicing practice",
    construction:
      "Close position with the third voice from the top dropped an octave, then re-sorted. Needs at least four chord tones here.",
    description:
      "Wider than drop-2, with a larger gap under the upper voices; common where the bass note needs room around it.",
  },
  {
    kind: "drop-2-and-4",
    name: "Drop-2-and-4",
    tradition: "jazz guitar and piano drop-voicing practice",
    construction:
      "Close position with the second and fourth voices from the top dropped an octave, then re-sorted. Needs at least four chord tones here.",
    description:
      "The widest of the drop family: two voices below, two above, spanning well past an octave.",
  },
  {
    kind: "shell",
    name: "Shell (guide tones)",
    tradition: "jazz shell / guide-tone practice",
    construction:
      "Root plus the third and seventh only, in root–3rd–7th and root–7th–3rd order. Needs a chord with both a third and a seventh.",
    description:
      "The fifth and extensions are left out on purpose: third and seventh carry the chord quality and the guide-tone motion, and other instruments fill the rest.",
  },
  {
    kind: "rootless",
    name: "Rootless",
    tradition: "jazz piano rootless practice",
    construction:
      "Close position of every chord tone except the root, in each rotation. Needs at least four chord tones so three or more remain.",
    description:
      "Built for a setting where another instrument or voice supplies the root; on its own the same notes may read as a different chord, which the identification candidates show.",
  },
];

export function getVoicingKindInfo(kind: VoicingKind): VoicingKindInfo {
  return VOICING_KIND_INFO.find((k) => k.kind === kind) as VoicingKindInfo;
}

const ALL_KINDS: readonly VoicingKind[] = VOICING_KIND_INFO.map((k) => k.kind);

/* ------------------------------------------------------------------ */
/* Shared voicing reading                                              */
/* ------------------------------------------------------------------ */

export type SpacingLabel = "empty" | "single-note" | "close" | "open" | "wide";

/**
 * Spacing from the largest adjacent gap: gaps up to a perfect fourth
 * (5 semitones) read close, 6–9 open, 10 or more wide. The threshold
 * is stated so the label can be checked against the gap list.
 */
function spacingLabelOf(maxGap: number | null, noteCount: number): SpacingLabel {
  if (noteCount === 0) return "empty";
  if (noteCount === 1 || maxGap === null) return "single-note";
  if (maxGap <= 5) return "close";
  if (maxGap <= 9) return "open";
  return "wide";
}

export type StackingLabel = "tertian" | "quartal" | "quintal" | "mixed" | null;

function stackingOf(gaps: readonly number[]): StackingLabel {
  if (gaps.length < 2) return null;
  if (gaps.every((g) => g === 3 || g === 4)) return "tertian";
  if (gaps.every((g) => g === 5)) return "quartal";
  if (gaps.every((g) => g === 7)) return "quintal";
  return "mixed";
}

const INTERVAL_NAMES: readonly string[] = [
  "unison", "minor 2nd", "major 2nd", "minor 3rd", "major 3rd",
  "perfect 4th", "tritone", "perfect 5th", "minor 6th", "major 6th",
  "minor 7th", "major 7th", "octave", "minor 9th", "major 9th",
  "minor 10th", "major 10th", "perfect 11th", "tritone-plus-octave",
  "perfect 12th", "minor 13th", "major 13th", "minor 14th",
  "major 14th", "two octaves",
];

/** Generic interval name for a semitone distance (spelling aside). */
export function intervalName(semitones: number): string {
  const abs = Math.abs(Math.trunc(semitones));
  if (abs < INTERVAL_NAMES.length) return INTERVAL_NAMES[abs];
  return `${abs} semitones`;
}

export interface VoicingNote {
  /** Name with octave, e.g. "Eb3". Assumed spelling for MIDI input. */
  name: string;
  /** Name without octave. */
  pitchName: string;
  midi: number;
  pitchClass: number;
  octave: number;
  /** True when the name was assumed from a MIDI number. */
  spellingAssumed: boolean;
  /** Degree against the reference chord; null without one / non-chord. */
  degree: number | null;
  degreeLabel: string | null;
  /** Against the reference chord; null when there is none. */
  isChordTone: boolean | null;
  /**
   * Whether the written spelling matches the chord-tone spelling
   * (Fb against a C chord's E reads false); null for MIDI input or
   * without a reference chord.
   */
  spellingMatchesChordTone: boolean | null;
  isBass: boolean;
  isTop: boolean;
}

export interface VoicingGap {
  from: string;
  to: string;
  semitones: number;
  /** Generic interval name for the semitone distance. */
  name: string;
}

export interface DegreeCount {
  degree: number;
  degreeLabel: string;
  count: number;
}

export interface VoicingReading {
  /** Notes low to high; unison doublings are kept. */
  notes: readonly VoicingNote[];
  noteNames: readonly string[];
  midi: readonly number[];
  noteCount: number;
  /** Distinct pitch classes, ascending. */
  pitchClasses: readonly number[];
  bass: VoicingNote | null;
  top: VoicingNote | null;
  /** Top minus bass in semitones; 0 for one note, null when empty. */
  spanSemitones: number | null;
  gaps: readonly VoicingGap[];
  maxGapSemitones: number | null;
  spacing: SpacingLabel;
  /** Stacking by semitone gaps only; null under three notes. */
  stacking: StackingLabel;
  /** Adjacent pairs a semitone apart (cluster adjacency). */
  adjacentSemitonePairs: number;
  adjacentWholeTonePairs: number;
  /** Reference chord symbol (supplied, generated, or unique match). */
  chordSymbol: string | null;
  chordQualityId: string | null;
  chordQualityName: string | null;
  /** 0 root position, 1 first inversion, …; null without a reference
   *  chord or with a non-chord bass. */
  inversion: number | null;
  inversionLabel: string | null;
  /** Figured bass for triads/seventh chords ("6/3", "4/3", …). */
  figuredBass: string | null;
  /** Degrees present / omitted / doubled against the reference chord;
   *  empty when there is no reference chord. */
  presentDegrees: readonly DegreeCount[];
  omittedDegrees: readonly DegreeCount[];
  doubledDegrees: readonly DegreeCount[];
  /** Note names that are not chord tones of the reference chord. */
  nonChordTones: readonly string[];
  /** Every chord tone present; null without a reference chord. */
  complete: boolean | null;
  rootPresent: boolean | null;
  /** Slash-chord bass actually in the bass; null when not a slash chord. */
  bassMatchesNamedBass: boolean | null;
  label: string;
  /** Honesty notes: gaps, assumptions, dropped input. */
  readingNotes: readonly string[];
}

export function inversionLabel(inversion: number): string {
  if (inversion === 0) return "root position";
  const names = ["first", "second", "third", "fourth", "fifth"];
  return `${names[inversion - 1] ?? `${inversion}th`} inversion`;
}

function figuredBassOf(
  degrees: readonly number[],
  inversion: number | null,
): string | null {
  if (inversion === null) return null;
  const isTriad =
    degrees.length === 3 && degrees[0] === 1 && degrees[1] === 3 && degrees[2] === 5;
  const isSeventh =
    degrees.length === 4 &&
    degrees[0] === 1 && degrees[1] === 3 && degrees[2] === 5 && degrees[3] === 7;
  if (isTriad) return ["5/3", "6/3", "6/4"][inversion] ?? null;
  if (isSeventh) return ["7", "6/5", "4/3", "4/2"][inversion] ?? null;
  return null;
}

interface RawNote {
  pitchName: string;
  midi: number;
  spellingAssumed: boolean;
}

function octaveOf(pitchName: string, midi: number): number {
  const parsed = parseNote(pitchName);
  if (!parsed) return Math.floor(midi / 12) - 1;
  return (midi - LETTER_PC[parsed.letter] - parsed.accidental) / 12 - 1;
}

interface ReferenceChord {
  chord: Chord;
  tones: ChordToneSpelling[];
  /** How the reference was established, for the label/notes. */
  source: "supplied" | "generated" | "unique-identification";
}

function buildReading(
  rawNotes: readonly RawNote[],
  reference: ReferenceChord | null,
  extraNotes: readonly string[],
): VoicingReading {
  const sorted = [...rawNotes].sort((a, b) => a.midi - b.midi);
  const toneByPc = new Map<number, ChordToneSpelling>();
  if (reference) {
    for (const tone of reference.tones) toneByPc.set(tone.pitchClass, tone);
  }
  const notes: VoicingNote[] = sorted.map((raw, i) => {
    const pc = mod12(raw.midi);
    const tone = reference ? toneByPc.get(pc) : undefined;
    const octave = octaveOf(raw.pitchName, raw.midi);
    return {
      name: `${raw.pitchName}${octave}`,
      pitchName: raw.pitchName,
      midi: raw.midi,
      pitchClass: pc,
      octave,
      spellingAssumed: raw.spellingAssumed,
      degree: tone?.degree ?? null,
      degreeLabel: tone?.degreeLabel ?? null,
      isChordTone: reference ? tone !== undefined : null,
      spellingMatchesChordTone:
        reference && tone && !raw.spellingAssumed
          ? raw.pitchName === tone.name
          : null,
      isBass: i === 0,
      isTop: i === sorted.length - 1,
    };
  });
  const bass = notes[0] ?? null;
  const top = notes[notes.length - 1] ?? null;
  const gaps: VoicingGap[] = [];
  for (let i = 0; i + 1 < notes.length; i++) {
    const semitones = notes[i + 1].midi - notes[i].midi;
    gaps.push({
      from: notes[i].name,
      to: notes[i + 1].name,
      semitones,
      name: intervalName(semitones),
    });
  }
  const gapSizes = gaps.map((g) => g.semitones);
  const maxGap = gapSizes.length ? Math.max(...gapSizes) : null;
  const span =
    bass && top ? top.midi - bass.midi : null;

  let inversion: number | null = null;
  const presentDegrees: DegreeCount[] = [];
  const omittedDegrees: DegreeCount[] = [];
  const doubledDegrees: DegreeCount[] = [];
  const nonChordTones: string[] = [];
  let complete: boolean | null = null;
  let rootPresent: boolean | null = null;
  let bassMatchesNamedBass: boolean | null = null;
  if (reference) {
    for (const tone of reference.tones) {
      const count = notes.filter((n) => n.degree === tone.degree).length;
      const entry = { degree: tone.degree, degreeLabel: tone.degreeLabel, count };
      if (count > 0) presentDegrees.push(entry);
      else omittedDegrees.push(entry);
      if (count > 1) doubledDegrees.push(entry);
    }
    for (const note of notes) {
      if (note.isChordTone === false) nonChordTones.push(note.name);
    }
    complete = omittedDegrees.length === 0;
    rootPresent = notes.some((n) => n.degree === 1);
    if (bass && bass.degree !== null) {
      inversion = reference.tones.findIndex((t) => t.degree === bass.degree);
      if (inversion < 0) inversion = null;
    }
    if (reference.chord.bassPc !== null) {
      bassMatchesNamedBass = bass?.pitchClass === reference.chord.bassPc;
    }
  }
  const degrees = reference?.tones.map((t) => t.degree) ?? [];
  const figuredBass = figuredBassOf(degrees, inversion);
  const spacing = spacingLabelOf(maxGap, notes.length);
  const stacking = stackingOf(gapSizes);

  const labelParts: string[] = [];
  if (notes.length === 0) {
    labelParts.push("No usable notes: the voicing is not described.");
  } else if (reference) {
    const inv =
      inversion !== null
        ? `${inversionLabel(inversion)}${figuredBass ? ` (figured bass ${figuredBass})` : ""}`
        : bass && bass.isChordTone === false
          ? `non-chord bass ${bass.name}`
          : "bass degree unread";
    labelParts.push(
      `${reference.chord.symbol} (${reference.chord.quality.name}), ${inv}: ${notes.map((n) => n.name).join("–")}`,
    );
  } else {
    labelParts.push(notes.map((n) => n.name).join("–"));
  }
  if (notes.length > 1) {
    labelParts.push(
      `${spacing} spacing, span ${span} semitone${span === 1 ? "" : "s"}`,
    );
  }
  if (stacking === "quartal") labelParts.push("stacked in fourths by semitone count");
  if (stacking === "quintal") labelParts.push("stacked in fifths by semitone count");
  if (stacking === "tertian") labelParts.push("stacked in thirds by semitone count");
  if (reference && notes.length > 0) {
    if (complete) labelParts.push("every chord tone present");
    if (omittedDegrees.length > 0) {
      labelParts.push(
        `${omittedDegrees.map((d) => d.degreeLabel).join(", ")} omitted`,
      );
    }
    if (doubledDegrees.length > 0) {
      labelParts.push(
        `${doubledDegrees.map((d) => `${d.degreeLabel} doubled`).join(", ")}`,
      );
    }
    if (nonChordTones.length > 0) {
      labelParts.push(
        `non-chord tone${nonChordTones.length === 1 ? "" : "s"} ${nonChordTones.join(", ")} against ${reference.chord.symbol}`,
      );
    }
  }

  return {
    notes,
    noteNames: notes.map((n) => n.name),
    midi: notes.map((n) => n.midi),
    noteCount: notes.length,
    pitchClasses: [...new Set(notes.map((n) => n.pitchClass))].sort((a, b) => a - b),
    bass,
    top,
    spanSemitones: span,
    gaps,
    maxGapSemitones: maxGap,
    spacing,
    stacking,
    adjacentSemitonePairs: gapSizes.filter((g) => g === 1).length,
    adjacentWholeTonePairs: gapSizes.filter((g) => g === 2).length,
    chordSymbol: reference?.chord.symbol ?? null,
    chordQualityId: reference?.chord.quality.id ?? null,
    chordQualityName: reference?.chord.quality.name ?? null,
    inversion,
    inversionLabel: inversion !== null ? inversionLabel(inversion) : null,
    figuredBass,
    presentDegrees,
    omittedDegrees,
    doubledDegrees,
    nonChordTones,
    complete,
    rootPresent,
    bassMatchesNamedBass,
    label: `${labelParts.join("; ")}.`,
    readingNotes: extraNotes,
  };
}

/* ------------------------------------------------------------------ */
/* Identification candidates                                           */
/* ------------------------------------------------------------------ */

export interface IdentificationCandidate {
  symbol: string;
  rootName: string;
  rootPc: number;
  qualityId: string;
  qualityName: string;
  /** Bass position within this reading of the chord. */
  inversion: number;
  inversionLabel: string;
  figuredBass: string | null;
  bassDegree: number;
  bassDegreeLabel: string;
}

function identifyCandidates(
  pitchClasses: readonly number[],
  bassPc: number | null,
  bassPitchName: string | null,
  prefer: "sharp" | "flat",
): IdentificationCandidate[] {
  const set = [...new Set(pitchClasses.map(mod12))].sort((a, b) => a - b);
  if (set.length < 2 || bassPc === null) return [];
  const candidates: IdentificationCandidate[] = [];
  for (const rootPc of set) {
    const normalized = set
      .map((pc) => mod12(pc - rootPc))
      .sort((a, b) => a - b);
    for (const quality of CHORD_QUALITIES) {
      const intervals = [...new Set(quality.intervals.map(mod12))].sort(
        (a, b) => a - b,
      );
      if (
        intervals.length !== normalized.length ||
        !intervals.every((v, i) => v === normalized[i])
      ) {
        continue;
      }
      const degrees = QUALITY_DEGREES[quality.id];
      if (!degrees) continue;
      const rootName =
        rootPc === bassPc && bassPitchName
          ? bassPitchName
          : pitchClassName(rootPc, prefer);
      const bassIndex = quality.intervals.findIndex(
        (interval) => mod12(rootPc + interval) === bassPc,
      );
      if (bassIndex < 0) continue;
      candidates.push({
        symbol: `${rootName}${quality.symbol}`,
        rootName,
        rootPc,
        qualityId: quality.id,
        qualityName: quality.name,
        inversion: bassIndex,
        inversionLabel: inversionLabel(bassIndex),
        figuredBass: figuredBassOf(degrees, bassIndex),
        bassDegree: degrees[bassIndex],
        bassDegreeLabel: degreeLabel(degrees[bassIndex]),
      });
    }
  }
  // Bass-root readings first, then root pitch class ascending. This
  // is a listing convention, stated in the reading's notes; it is
  // not a ranking of which chord the writer meant.
  candidates.sort((a, b) => {
    const aBass = a.rootPc === bassPc ? 0 : 1;
    const bBass = b.rootPc === bassPc ? 0 : 1;
    return aBass - bBass || a.rootPc - b.rootPc;
  });
  return candidates;
}

/* ------------------------------------------------------------------ */
/* Describing a given voicing                                          */
/* ------------------------------------------------------------------ */

/** A note name with octave ("Eb3") or a MIDI number (51). */
export type VoicingNoteInput = string | number;

export interface DescribeVoicingOptions {
  /**
   * Chord the voicing is read against. Supplying it describes
   * omission/doubling/non-chord tones even when the pitch set alone
   * would identify as something else (or nothing).
   */
  chordSymbol?: string;
  /** Spelling preference for MIDI input and candidate roots. */
  prefer?: "sharp" | "flat";
}

export interface VoicingDescription extends VoicingReading {
  /** Every exact pitch-class identification, bass-root first. */
  candidates: readonly IdentificationCandidate[];
  /** Inputs set aside as unreadable, in input order. */
  droppedInputs: readonly string[];
  /** Input order as supplied (usable notes only), before sorting. */
  inputOrder: readonly string[];
  wasSortedLowToHigh: boolean;
}

interface ParsedVoicingInput {
  raw: RawNote[];
  dropped: string[];
  notes: string[];
  prefer: "sharp" | "flat";
}

function parseVoicingInput(
  input: readonly VoicingNoteInput[],
  options: DescribeVoicingOptions,
): ParsedVoicingInput {
  const notes: string[] = [];
  const dropped: string[] = [];
  const usable: (string | number)[] = [];
  for (const entry of input) {
    if (typeof entry === "number") {
      if (Number.isInteger(entry) && entry >= 0 && entry <= 127) {
        usable.push(entry);
      } else {
        dropped.push(String(entry));
      }
    } else if (typeof entry === "string") {
      const parsed = parseNote(entry);
      if (parsed && parsed.midi !== null && parsed.midi >= 0 && parsed.midi <= 127) {
        usable.push(entry);
      } else {
        dropped.push(entry);
      }
    } else {
      dropped.push(String(entry));
    }
  }
  if (dropped.length > 0) {
    notes.push(
      `${dropped.length} input(s) set aside as unreadable notes (${dropped.join(", ")}); note names need an octave, MIDI numbers run 0–127. The reading covers the usable notes only.`,
    );
  }
  let kept = usable;
  if (usable.length > MAX_VOICING_NOTES) {
    kept = usable.slice(0, MAX_VOICING_NOTES);
    notes.push(
      `Voicing capped at ${MAX_VOICING_NOTES} notes; ${usable.length - MAX_VOICING_NOTES} further note(s) are counted here but not read.`,
    );
  }
  const anyFlat = kept.some(
    (entry) =>
      typeof entry === "string" && (parseNote(entry)?.accidental ?? 0) < 0,
  );
  const prefer = options.prefer ?? (anyFlat ? "flat" : "sharp");
  const raw: RawNote[] = kept.map((entry) => {
    if (typeof entry === "number") {
      return {
        pitchName: pitchClassName(entry, prefer),
        midi: entry,
        spellingAssumed: true,
      };
    }
    const parsed = parseNote(entry) as NonNullable<ReturnType<typeof parseNote>>;
    return {
      pitchName: parsed.name.replace(/-?\d$/, ""),
      midi: parsed.midi as number,
      spellingAssumed: false,
    };
  });
  if (raw.some((n) => n.spellingAssumed)) {
    notes.push(
      `MIDI input carries no spelling; note names assume ${prefer} spelling and degree readings follow pitch class, not written letters.`,
    );
  }
  return { raw, dropped, notes, prefer };
}

export function describeVoicing(
  input: readonly VoicingNoteInput[],
  options: DescribeVoicingOptions = {},
): VoicingDescription {
  const parsed = parseVoicingInput(input, options);
  const notes = [...parsed.notes];
  const sortedRaw = [...parsed.raw].sort((a, b) => a.midi - b.midi);
  const bassRaw = sortedRaw[0] ?? null;
  const candidates = identifyCandidates(
    parsed.raw.map((n) => mod12(n.midi)),
    bassRaw ? mod12(bassRaw.midi) : null,
    bassRaw && !bassRaw.spellingAssumed ? bassRaw.pitchName : null,
    parsed.prefer,
  );

  let reference: ReferenceChord | null = null;
  if (options.chordSymbol !== undefined) {
    const spelled = spellChordTones(options.chordSymbol);
    if (spelled) {
      reference = { ...spelled, source: "supplied" };
      const chordPcs = new Set(spelled.chord.pitchClasses);
      const voicingPcs = new Set(parsed.raw.map((n) => mod12(n.midi)));
      const sameSet =
        chordPcs.size === voicingPcs.size &&
        [...chordPcs].every((pc) => voicingPcs.has(pc));
      if (!sameSet && parsed.raw.length > 0) {
        notes.push(
          `Read against supplied ${spelled.chord.symbol}: the pitch classes differ from the chord's own set, so omission and non-chord tones below are part of the description, not repairs to make.`,
        );
      }
    } else {
      notes.push(
        `Chord symbol "${options.chordSymbol}" is not one this reader parses; the voicing is described without a reference chord.`,
      );
    }
  } else if (candidates.length === 1) {
    const spelled = spellChordTones(candidates[0].symbol);
    if (spelled) {
      reference = { ...spelled, source: "unique-identification" };
      notes.push(
        `Identification is exact pitch-class matching; ${candidates[0].symbol} is the only quality whose pitch-class set matches, so degrees are read against it.`,
      );
    }
  } else if (candidates.length > 1) {
    notes.push(
      `The pitch classes match ${candidates.map((c) => c.symbol).join(" and ")} exactly; every reading is listed (bass-root first, a listing convention) and none is chosen. Supply a chord symbol to read degrees against one of them.`,
    );
  } else if (parsed.raw.length >= 2) {
    notes.push(
      "No chord quality in the catalogue has exactly this pitch-class set; incomplete or extended voicings identify against a supplied chord symbol instead.",
    );
  }

  const reading = buildReading(parsed.raw, reference, notes);
  const inputOrder = parsed.raw.map(
    (n) => `${n.pitchName}${octaveOf(n.pitchName, n.midi)}`,
  );
  return {
    ...reading,
    candidates,
    droppedInputs: parsed.dropped,
    inputOrder,
    wasSortedLowToHigh: parsed.raw.every(
      (n, i) => i === 0 || parsed.raw[i - 1].midi <= n.midi,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Generating voicings for a chord symbol                              */
/* ------------------------------------------------------------------ */

export interface GenerateVoicingsOptions {
  /** Kinds to build. Default: every kind in the catalogue. */
  kinds?: readonly VoicingKind[];
  /**
   * Octave the bass of each close/spread/rootless rotation sits in
   * (C3 = MIDI 48). Drop voicings reach below it. Default 3.
   */
  bassOctave?: number;
  /** Keep only voicings whose notes all sit inside this MIDI range. */
  minMidi?: number;
  maxMidi?: number;
  /** Keep only voicings spanning at most this many semitones. */
  maxSpanSemitones?: number;
  /** Keep only voicings with this degree in the bass / on top. */
  bassDegree?: number;
  topDegree?: number;
}

export interface GeneratedVoicing extends VoicingReading {
  /** Deterministic id: kind, variant, and MIDI notes. */
  id: string;
  kind: VoicingKind;
  kindName: string;
  tradition: string;
  construction: string;
  /** Shell ordering ("root-3-7" / "root-7-3"); null otherwise. */
  variant: string | null;
  /**
   * Rotation this voicing derives from: the close-stack rotation for
   * close/spread/drop, the upper-tone rotation for rootless (whose
   * first rotation is still first inversion, the root being absent).
   * Null for shell, which has orderings instead of rotations.
   */
  derivedFromInversion: number | null;
}

export interface UnavailableKind {
  kind: VoicingKind;
  reason: string;
}

export interface GeneratedVoicings {
  symbol: string;
  chord: Chord | null;
  tones: readonly ChordToneSpelling[];
  voicings: readonly GeneratedVoicing[];
  unavailable: readonly UnavailableKind[];
  /** Voicings built, then removed by the caller's filters/range. */
  filteredOut: number;
  assumptions: readonly string[];
  notes: readonly string[];
}

interface StackTone {
  pitchName: string;
  pitchClass: number;
}

/** Place a stack: bass name in bassOctave, each next tone the
 *  smallest pitch above the previous with its pitch class. */
function placeStack(
  tones: readonly StackTone[],
  bassOctave: number,
): RawNote[] {
  const out: RawNote[] = [];
  let previous: number | null = null;
  for (const tone of tones) {
    let midi: number;
    if (previous === null) {
      const parsed = parseNote(tone.pitchName) as NonNullable<
        ReturnType<typeof parseNote>
      >;
      midi =
        (bassOctave + 1) * 12 + LETTER_PC[parsed.letter] + parsed.accidental;
    } else {
      midi = previous + 1;
      while (mod12(midi) !== tone.pitchClass) midi += 1;
    }
    out.push({ pitchName: tone.pitchName, midi, spellingAssumed: false });
    previous = midi;
  }
  return out;
}

function raiseVoices(
  stack: readonly RawNote[],
  indexes: ReadonlySet<number>,
  semitones: number,
): RawNote[] {
  return stack.map((note, i) =>
    indexes.has(i) ? { ...note, midi: note.midi + semitones } : note,
  );
}

export function generateChordVoicings(
  symbol: string,
  options: GenerateVoicingsOptions = {},
): GeneratedVoicings {
  const notes: string[] = [];
  const spelled = spellChordTones(symbol);
  if (!spelled) {
    return {
      symbol,
      chord: null,
      tones: [],
      voicings: [],
      unavailable: [],
      filteredOut: 0,
      assumptions: [],
      notes: [
        `"${symbol}" is not a chord symbol this reader parses; no voicings are guessed.`,
      ],
    };
  }
  const { chord, tones } = spelled;
  const isSlash = chord.bassPc !== null;
  const bassToneIndex = isSlash
    ? tones.findIndex((t) => t.pitchClass === chord.bassPc)
    : -1;

  let kinds: VoicingKind[] = [...ALL_KINDS];
  if (options.kinds !== undefined) {
    kinds = [];
    for (const kind of options.kinds) {
      if (ALL_KINDS.includes(kind)) {
        if (!kinds.includes(kind)) kinds.push(kind);
      } else {
        notes.push(
          `Voicing kind "${String(kind)}" is not in the catalogue (${ALL_KINDS.join(", ")}); it is left out.`,
        );
      }
    }
  }

  let bassOctave = 3;
  if (options.bassOctave !== undefined) {
    if (
      Number.isInteger(options.bassOctave) &&
      options.bassOctave >= -1 &&
      options.bassOctave <= 9
    ) {
      bassOctave = options.bassOctave;
    } else {
      notes.push(
        `Bass octave ${String(options.bassOctave)} is not usable (whole octaves -1 to 9); readings anchor the bass in octave 3.`,
      );
    }
  }

  const assumptions: string[] = [
    `Each rotation's bass sits in octave ${bassOctave}; drop voicings reach below it and spread voicings above. Move the anchor with bassOctave to hear the same shapes in another register.`,
    "Voicings are listed in construction order (kind, then rotation). The order is not a ranking; every listed voicing is a usable shape in its tradition.",
    "Spelling follows chord degree letters; pitch is 12-TET pitch classes with octaves. Fingering and instrument range are the caller's filters, not modeled here.",
  ];
  if (isSlash) {
    assumptions.push(
      `Slash chord: the named bass ${chord.bass} stays in the bass. Constructions that would move or omit it are listed as unavailable instead of quietly changing the bass.`,
    );
  }

  const reference: ReferenceChord = { chord, tones, source: "generated" };
  const unavailable: UnavailableKind[] = [];
  const built: GeneratedVoicing[] = [];
  const seen = new Set<string>();

  const addVoicing = (
    kind: VoicingKind,
    variant: string | null,
    derivedFromInversion: number | null,
    raw: readonly RawNote[],
  ) => {
    const sortedMidi = [...raw].map((n) => n.midi).sort((a, b) => a - b);
    const id = `${kind}${variant ? `-${variant}` : ""}-${sortedMidi.join("-")}`;
    if (seen.has(id)) return;
    seen.add(id);
    const info = getVoicingKindInfo(kind);
    const reading = buildReading(raw, reference, []);
    built.push({
      ...reading,
      id,
      kind,
      kindName: info.name,
      tradition: info.tradition,
      construction: info.construction,
      variant,
      derivedFromInversion,
      label: `${info.name}${variant ? ` (${variant})` : ""} — ${reading.label}`,
    });
  };

  // Close stacks: every rotation, or the single slash-bass stack.
  const closeStacks: { rotation: number; raw: RawNote[] }[] = [];
  if (isSlash && bassToneIndex >= 0) {
    const rotated = [
      ...tones.slice(bassToneIndex),
      ...tones.slice(0, bassToneIndex),
    ];
    const stackTones: StackTone[] = rotated.map((tone, i) => ({
      pitchName: i === 0 ? (chord.bass as string) : tone.name,
      pitchClass: tone.pitchClass,
    }));
    closeStacks.push({
      rotation: bassToneIndex,
      raw: placeStack(stackTones, bassOctave),
    });
  } else if (isSlash) {
    const stackTones: StackTone[] = [
      { pitchName: chord.bass as string, pitchClass: chord.bassPc as number },
      ...tones.map((t) => ({ pitchName: t.name, pitchClass: t.pitchClass })),
    ];
    closeStacks.push({ rotation: 0, raw: placeStack(stackTones, bassOctave) });
  } else {
    for (let rotation = 0; rotation < tones.length; rotation++) {
      const rotated = [...tones.slice(rotation), ...tones.slice(0, rotation)];
      closeStacks.push({
        rotation,
        raw: placeStack(
          rotated.map((t) => ({ pitchName: t.name, pitchClass: t.pitchClass })),
          bassOctave,
        ),
      });
    }
  }

  const slashReason = (kindName: string) =>
    `${kindName} would move or omit the named bass ${chord.bass} of ${chord.symbol}; only close and spread keep it in the bass.`;

  for (const kind of kinds) {
    if (kind === "close") {
      for (const stack of closeStacks) {
        addVoicing(kind, null, stack.rotation, stack.raw);
      }
    } else if (kind === "spread") {
      for (const stack of closeStacks) {
        const raise = new Set<number>();
        for (let i = 1; i < stack.raw.length; i += 2) raise.add(i);
        addVoicing(kind, null, stack.rotation, raiseVoices(stack.raw, raise, 12));
      }
    } else if (kind === "drop-2" || kind === "drop-3" || kind === "drop-2-and-4") {
      const info = getVoicingKindInfo(kind);
      if (isSlash) {
        unavailable.push({ kind, reason: slashReason(info.name) });
      } else if (tones.length < 4) {
        unavailable.push({
          kind,
          reason: `${info.name} is built from four or more chord tones; ${chord.symbol} has ${tones.length}. Close and spread describe its spacing instead.`,
        });
      } else {
        for (const stack of closeStacks) {
          const n = stack.raw.length;
          const drop =
            kind === "drop-2"
              ? new Set([n - 2])
              : kind === "drop-3"
                ? new Set([n - 3])
                : new Set([n - 2, n - 4]);
          addVoicing(kind, null, stack.rotation, raiseVoices(stack.raw, drop, -12));
        }
      }
    } else if (kind === "shell") {
      const third = tones.find((t) => t.degree === 3);
      const seventh = tones.find((t) => t.degree === 7);
      if (isSlash) {
        unavailable.push({ kind, reason: slashReason("Shell voicing") });
      } else if (!third || !seventh) {
        unavailable.push({
          kind,
          reason: `Shell voicing is root, third, and seventh; ${chord.symbol} (${chord.quality.name}) has ${!third && !seventh ? "neither a third nor a seventh" : !third ? "no third" : "no seventh"} to build it from.`,
        });
      } else {
        const rootTone = tones[0];
        const orderings: { variant: string; stack: StackTone[] }[] = [
          {
            variant: "root-3-7",
            stack: [rootTone, third, seventh].map((t) => ({
              pitchName: t.name,
              pitchClass: t.pitchClass,
            })),
          },
          {
            variant: "root-7-3",
            stack: [rootTone, seventh, third].map((t) => ({
              pitchName: t.name,
              pitchClass: t.pitchClass,
            })),
          },
        ];
        for (const ordering of orderings) {
          addVoicing(
            kind,
            ordering.variant,
            null,
            placeStack(ordering.stack, bassOctave),
          );
        }
      }
    } else if (kind === "rootless") {
      if (isSlash) {
        unavailable.push({ kind, reason: slashReason("Rootless voicing") });
      } else if (tones.length < 4) {
        unavailable.push({
          kind,
          reason: `Rootless voicing leaves the root to another voice and keeps three or more tones; ${chord.symbol} has ${tones.length} chord tones, so removing the root leaves an interval, not this construction.`,
        });
      } else {
        const upper = tones.slice(1);
        for (let rotation = 0; rotation < upper.length; rotation++) {
          const rotated = [...upper.slice(rotation), ...upper.slice(0, rotation)];
          addVoicing(
            kind,
            null,
            rotation,
            placeStack(
              rotated.map((t) => ({
                pitchName: t.name,
                pitchClass: t.pitchClass,
              })),
              bassOctave,
            ),
          );
        }
      }
    }
  }

  // Caller filters and the MIDI range itself. Removed voicings are
  // counted, never silently dropped.
  const numericFilter = (
    value: number | undefined,
    name: string,
  ): number | null => {
    if (value === undefined) return null;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    notes.push(`Filter ${name} ${String(value)} is not a usable number; it is left off.`);
    return null;
  };
  const minMidi = numericFilter(options.minMidi, "minMidi");
  const maxMidi = numericFilter(options.maxMidi, "maxMidi");
  const maxSpan = numericFilter(options.maxSpanSemitones, "maxSpanSemitones");
  const bassDegree = numericFilter(options.bassDegree, "bassDegree");
  const topDegree = numericFilter(options.topDegree, "topDegree");

  const voicings = built.filter((voicing) => {
    if (voicing.midi.some((m) => m < 0 || m > 127)) return false;
    if (minMidi !== null && voicing.midi.some((m) => m < minMidi)) return false;
    if (maxMidi !== null && voicing.midi.some((m) => m > maxMidi)) return false;
    if (
      maxSpan !== null &&
      voicing.spanSemitones !== null &&
      voicing.spanSemitones > maxSpan
    ) {
      return false;
    }
    if (bassDegree !== null && voicing.bass?.degree !== bassDegree) return false;
    if (topDegree !== null && voicing.top?.degree !== topDegree) return false;
    return true;
  });
  const filteredOut = built.length - voicings.length;
  if (filteredOut > 0) {
    notes.push(
      `${filteredOut} built voicing(s) sit outside the requested range/filters and are counted here rather than listed.`,
    );
  }
  if (voicings.length === 0 && built.length > 0) {
    notes.push(
      "No built voicing fits the requested range/filters; widening them lists the shapes again.",
    );
  }

  return {
    symbol: chord.symbol,
    chord,
    tones,
    voicings,
    unavailable,
    filteredOut,
    assumptions,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Motion between voicings                                             */
/* ------------------------------------------------------------------ */

export interface VoicingTransition {
  from: VoicingDescription;
  to: VoicingDescription;
  /** Signed semitones, bass to bass / top to top; null when empty. */
  bassMotionSemitones: number | null;
  topMotionSemitones: number | null;
  spanChangeSemitones: number | null;
  noteCountChange: number;
  /** Exact pitches present in both (multiset intersection). */
  commonPitches: readonly string[];
  /** Pitch classes present in both, named by preference. */
  commonPitchClasses: readonly string[];
  /**
   * Movement under low-to-high voice pairing, when both voicings
   * have the same number of notes. The pairing is a stated reading
   * assumption; with unequal counts voice correspondence is not
   * guessed and these stay null.
   */
  voiceMotionsSemitones: readonly number[] | null;
  totalVoiceMovementSemitones: number | null;
  largestVoiceMovementSemitones: number | null;
  label: string;
  notes: readonly string[];
}

export interface VoicingTransitionOptions {
  /** Chord each side is read against, when known. */
  fromChordSymbol?: string;
  toChordSymbol?: string;
  prefer?: "sharp" | "flat";
}

export function describeVoicingTransition(
  from: readonly VoicingNoteInput[],
  to: readonly VoicingNoteInput[],
  options: VoicingTransitionOptions = {},
): VoicingTransition {
  const fromReading = describeVoicing(from, {
    chordSymbol: options.fromChordSymbol,
    prefer: options.prefer,
  });
  const toReading = describeVoicing(to, {
    chordSymbol: options.toChordSymbol,
    prefer: options.prefer,
  });
  const notes: string[] = [];
  const bassMotion =
    fromReading.bass && toReading.bass
      ? toReading.bass.midi - fromReading.bass.midi
      : null;
  const topMotion =
    fromReading.top && toReading.top
      ? toReading.top.midi - fromReading.top.midi
      : null;
  const spanChange =
    fromReading.spanSemitones !== null && toReading.spanSemitones !== null
      ? toReading.spanSemitones - fromReading.spanSemitones
      : null;

  const remaining = [...toReading.midi];
  const commonPitches: string[] = [];
  for (const note of fromReading.notes) {
    const index = remaining.indexOf(note.midi);
    if (index >= 0) {
      remaining.splice(index, 1);
      commonPitches.push(note.name);
    }
  }
  const prefer = options.prefer ?? "sharp";
  const toPcs = new Set(toReading.pitchClasses);
  const commonPitchClasses = fromReading.pitchClasses
    .filter((pc) => toPcs.has(pc))
    .map((pc) => pitchClassName(pc, prefer));

  let voiceMotions: number[] | null = null;
  if (
    fromReading.noteCount > 0 &&
    fromReading.noteCount === toReading.noteCount
  ) {
    voiceMotions = fromReading.midi.map(
      (midi, i) => toReading.midi[i] - midi,
    );
    notes.push(
      "Voice movement pairs the voicings low to high; it describes that pairing, not a claim about which finger or singer took which note.",
    );
  } else if (fromReading.noteCount > 0 && toReading.noteCount > 0) {
    notes.push(
      `The voicings carry ${fromReading.noteCount} and ${toReading.noteCount} notes, so voice-by-voice movement is not paired or guessed; bass, top, and common tones still read.`,
    );
  }
  const totalMovement = voiceMotions
    ? voiceMotions.reduce((sum, m) => sum + Math.abs(m), 0)
    : null;
  const largestMovement = voiceMotions
    ? Math.max(...voiceMotions.map((m) => Math.abs(m)))
    : null;

  const signed = (value: number | null) =>
    value === null ? "unread" : `${value > 0 ? "+" : ""}${value}`;
  const label =
    fromReading.noteCount === 0 || toReading.noteCount === 0
      ? "One side has no usable notes: the motion between voicings is not described."
      : `Bass ${fromReading.bass?.name} → ${toReading.bass?.name} (${signed(bassMotion)} semitones), top ${fromReading.top?.name} → ${toReading.top?.name} (${signed(topMotion)}); ${commonPitches.length} exact pitch${commonPitches.length === 1 ? "" : "es"} held${commonPitches.length ? ` (${commonPitches.join(", ")})` : ""}, ${commonPitchClasses.length} pitch class${commonPitchClasses.length === 1 ? "" : "es"} in common${totalMovement !== null ? `; low-to-high voice movement totals ${totalMovement} semitones` : ""}. Motion counts describe the change; they do not grade it.`;

  return {
    from: fromReading,
    to: toReading,
    bassMotionSemitones: bassMotion,
    topMotionSemitones: topMotion,
    spanChangeSemitones: spanChange,
    noteCountChange: toReading.noteCount - fromReading.noteCount,
    commonPitches,
    commonPitchClasses,
    voiceMotionsSemitones: voiceMotions,
    totalVoiceMovementSemitones: totalMovement,
    largestVoiceMovementSemitones: largestMovement,
    label,
    notes,
  };
}

export interface VoicingSequence {
  voicings: readonly VoicingDescription[];
  transitions: readonly VoicingTransition[];
  summary: {
    voicingCount: number;
    transitionCount: number;
    transitionsHoldingAPitch: number;
    totalCommonPitches: number;
    /** Bass motion of each transition, null where unread. */
    bassMotionsSemitones: readonly (number | null)[];
    label: string;
  };
  notes: readonly string[];
}

/**
 * Read a sequence of voicings (one per chord, say) and the motion
 * between consecutive pairs. Chord symbols, when supplied, align by
 * index and read each voicing against its own chord.
 */
export function describeVoicingSequence(
  sequence: readonly (readonly VoicingNoteInput[])[],
  options: {
    chordSymbols?: readonly (string | null | undefined)[];
    prefer?: "sharp" | "flat";
  } = {},
): VoicingSequence {
  const notes: string[] = [];
  let kept = sequence;
  if (sequence.length > MAX_VOICING_SEQUENCE) {
    kept = sequence.slice(0, MAX_VOICING_SEQUENCE);
    notes.push(
      `Sequence capped at ${MAX_VOICING_SEQUENCE} voicings; ${sequence.length - MAX_VOICING_SEQUENCE} further voicing(s) are counted here but not read.`,
    );
  }
  const voicings = kept.map((voicing, i) =>
    describeVoicing(voicing, {
      chordSymbol: options.chordSymbols?.[i] ?? undefined,
      prefer: options.prefer,
    }),
  );
  const transitions: VoicingTransition[] = [];
  for (let i = 0; i + 1 < kept.length; i++) {
    transitions.push(
      describeVoicingTransition(kept[i], kept[i + 1], {
        prefer: options.prefer,
      }),
    );
  }
  const transitionsHoldingAPitch = transitions.filter(
    (t) => t.commonPitches.length > 0,
  ).length;
  const totalCommonPitches = transitions.reduce(
    (sum, t) => sum + t.commonPitches.length,
    0,
  );
  return {
    voicings,
    transitions,
    summary: {
      voicingCount: voicings.length,
      transitionCount: transitions.length,
      transitionsHoldingAPitch,
      totalCommonPitches,
      bassMotionsSemitones: transitions.map((t) => t.bassMotionSemitones),
      label:
        voicings.length === 0
          ? "No voicings in the sequence: nothing to describe."
          : `${voicings.length} voicing${voicings.length === 1 ? "" : "s"}, ${transitions.length} transition${transitions.length === 1 ? "" : "s"}; ${transitionsHoldingAPitch} transition${transitionsHoldingAPitch === 1 ? "" : "s"} hold${transitionsHoldingAPitch === 1 ? "s" : ""} an exact pitch. Counts describe the sequence; they do not grade it.`,
    },
    notes,
  };
}
