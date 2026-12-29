// VersoPad melodic contour (wave 14, lane 6).
//
// Descriptive reading of a melody as written: the intervals between
// successive pitches (spelling-true where spelling was given), the
// contour those intervals trace — direction runs, shape, turning
// points, where the highest pitch falls — range and pitch usage,
// repeated figures exact and transposed, phrases as the rests and
// breath marks divide them, rhythm counts where durations are stated,
// and which named scales the pitch classes fit inside, all of them,
// with none declared the key.
//
// Nothing here ranks a melody. Stepwise and leaping, arching and
// undulating, narrow-range and wide are all ordinary shapes with
// traditions behind them; this module names the shape and the counts
// and leaves the writing to the writer. There is no target contour,
// no preferred interval, and no verdict on a final note.
//
// Honesty rules (same contract as music/beatGrid.ts and
// music/chordVoicing.ts):
//   - Spelling is read as written, so C up to Eb is a minor third and
//     C up to D# is an augmented second; the two are never merged.
//     MIDI input carries no spelling: names for MIDI notes are labeled
//     assumed (sharp or flat preference), and spelled-interval names
//     are withheld for them rather than invented.
//   - A note name without an octave states a pitch class, not a
//     pitch, so it is listed unread with the reason instead of being
//     placed in a guessed octave. Unread input is counted and named,
//     never silently dropped.
//   - Durations and onsets are read only where stated. Totals that
//     would need an unstated duration are null, with the known part
//     reported separately; no default note value is assumed.
//   - Scale fit is pitch-class containment. A melody whose pitches
//     fit inside C major also fits inside A natural minor and every
//     other collection that contains them; all exact fits are listed
//     and none is called the key. Cents frameworks (maqam, gamelan)
//     are not pitch-class sets and are not offered as fits.
//   - Size labels use stated semitone thresholds (see sizeClassOf);
//     shape labels use the direction sequence with repeats set aside,
//     and the raw sequence is always reported beside the label.
//   - Pitch is 12-TET. Bends, slides, vibrato, and intonation are
//     performance facts this reading does not model.

import {
  SCALES,
  buildScale,
  mod12,
  parseNote,
  pitchClassName,
} from "../engine/music";
import { intervalName } from "./chordVoicing";

/** Events (notes and rests) read in one melody; more are counted. */
export const MAX_MELODY_EVENTS = 10_000;
/** Motif patterns listed in one reading; the count stays exact. */
export const MAX_MOTIFS_LISTED = 64;
/** Phrases listed in one reading; the count stays exact. */
export const MAX_PHRASES_LISTED = 512;
/** Exact scale fits listed in one reading; the count stays exact. */
export const MAX_SCALE_FITS_LISTED = 96;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface MelodyNoteObject {
  /** Note name with octave, e.g. "Eb4". Spelling is read as written. */
  name?: string;
  /** MIDI number 0–127. Spelling is assumed and labeled as such. */
  midi?: number;
  /** True for a rest; name/midi are then ignored. */
  rest?: boolean;
  /** Stated duration in beats; absent means unstated, never assumed. */
  durationBeats?: number;
  /** Stated onset in beats from the start; absent means unstated. */
  startBeat?: number;
  /** Lyric syllable carried by this note, kept verbatim. */
  lyric?: string;
  /** A breath/phrase break after this event, as written. */
  phraseBreakAfter?: boolean;
}

/**
 * One melody event: a name with octave ("C4", "Eb4"), a MIDI number,
 * a rest token ("R", "rest", "-"), or an object. A string may carry a
 * duration after a colon: "C4:2" is C4 held two beats, "R:1" a
 * one-beat rest.
 */
export type MelodyNoteInput = string | number | MelodyNoteObject;

export interface MelodyOptions {
  /** Spelling assumed for MIDI input. Default "sharp". */
  prefer?: "sharp" | "flat";
  /** Tonic for a stated scale reading, e.g. "Eb". Needs scaleId. */
  tonic?: string;
  /** Scale id from the engine catalogue, e.g. "dorian". Needs tonic. */
  scaleId?: string;
  /**
   * How phrases are divided: "rests" (default) splits at rests and at
   * written phrase breaks; "breaks-only" splits only at written
   * breaks; "none" reads the whole melody as one phrase.
   */
  phraseSplit?: "rests" | "breaks-only" | "none";
  /**
   * Motif lengths in notes to look for repeats of. Default [3, 4, 5];
   * values outside 2–12 are set aside and named in the assumptions.
   */
  motifNoteLengths?: readonly number[];
}

const REST_TOKENS: ReadonlySet<string> = new Set([
  "r", "rest", "-", "_", "𝄽", "𝄾",
]);

/**
 * Parse melody text: whitespace- or comma-separated tokens, "|" for a
 * phrase break, "C4:2" durations, "R" rests. Tokens are returned as
 * inputs in order; unreadable tokens are kept as strings so
 * describeMelody can list them unread rather than losing them here.
 */
export function parseMelodyText(text: string): MelodyNoteInput[] {
  const inputs: MelodyNoteInput[] = [];
  for (const raw of text.split(/[\s,]+/)) {
    const token = raw.trim();
    if (token === "") continue;
    if (token === "|") {
      const last = inputs[inputs.length - 1];
      if (last === undefined) continue;
      if (typeof last === "object") last.phraseBreakAfter = true;
      else {
        inputs[inputs.length - 1] = {
          ...(tokenToObject(last) ?? { name: String(last) }),
          phraseBreakAfter: true,
        };
      }
      continue;
    }
    const object = tokenToObject(token);
    if (object) inputs.push(object);
    else if (REST_TOKENS.has(token.toLowerCase())) inputs.push({ rest: true });
    else if (parseNote(token)) inputs.push({ name: token });
    else inputs.push(token);
  }
  return inputs;
}

function tokenToObject(token: string | number): MelodyNoteObject | null {
  if (typeof token === "number") return { midi: token };
  const colon = token.lastIndexOf(":");
  if (colon <= 0) return null;
  const head = token.slice(0, colon);
  const duration = Number(token.slice(colon + 1));
  if (!Number.isFinite(duration)) return null;
  if (REST_TOKENS.has(head.toLowerCase())) {
    return { rest: true, durationBeats: duration };
  }
  return { name: head, durationBeats: duration };
}

/* ------------------------------------------------------------------ */
/* Normalized events                                                   */
/* ------------------------------------------------------------------ */

export interface MelodyEvent {
  /** Position in the input, counting unread events too. */
  index: number;
  kind: "note" | "rest";
  /** Name with octave as written, or assumed for MIDI. Null for rests. */
  name: string | null;
  /** Name without octave. Null for rests. */
  pitchName: string | null;
  midi: number | null;
  pitchClass: number | null;
  /** Written octave (B#3 is octave 3); assumed octave for MIDI. */
  octave: number | null;
  /** True when the name was assumed from a MIDI number. */
  spellingAssumed: boolean;
  durationBeats: number | null;
  startBeat: number | null;
  lyric: string | null;
  phraseBreakAfter: boolean;
}

export interface UnreadMelodyInput {
  index: number;
  /** The input as given, rendered for display. */
  given: string;
  reason: string;
}

interface Normalized {
  events: MelodyEvent[];
  unread: UnreadMelodyInput[];
  assumptions: string[];
  truncated: boolean;
  requestedEvents: number;
}

function renderGiven(input: MelodyNoteInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  if (input.rest) return "rest";
  if (input.name !== undefined) return input.name;
  if (input.midi !== undefined) return `MIDI ${input.midi}`;
  return "(empty object)";
}

function validDuration(value: number | undefined): number | null {
  return value !== undefined && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function validStart(value: number | undefined): number | null {
  return value !== undefined && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function normalize(
  input: readonly MelodyNoteInput[] | string,
  prefer: "sharp" | "flat",
): Normalized {
  const list = typeof input === "string" ? parseMelodyText(input) : input;
  const assumptions: string[] = [];
  const unread: UnreadMelodyInput[] = [];
  const events: MelodyEvent[] = [];
  const truncated = list.length > MAX_MELODY_EVENTS;
  const capped = truncated ? list.slice(0, MAX_MELODY_EVENTS) : list;
  let invalidDurations = 0;
  let assumedSpellings = 0;

  capped.forEach((entry, index) => {
    const object: MelodyNoteObject =
      typeof entry === "number"
        ? { midi: entry }
        : typeof entry === "string"
          ? (tokenToObject(entry) ??
            (REST_TOKENS.has(entry.trim().toLowerCase())
              ? { rest: true }
              : { name: entry.trim() }))
          : entry;
    const durationBeats = validDuration(object.durationBeats);
    if (object.durationBeats !== undefined && durationBeats === null) {
      invalidDurations += 1;
    }
    const base = {
      index,
      durationBeats,
      startBeat: validStart(object.startBeat),
      lyric: object.lyric ?? null,
      phraseBreakAfter: object.phraseBreakAfter === true,
    };
    if (object.rest) {
      events.push({
        ...base, kind: "rest", name: null, pitchName: null,
        midi: null, pitchClass: null, octave: null, spellingAssumed: false,
      });
      return;
    }
    if (object.name !== undefined) {
      const parsed = parseNote(object.name);
      if (!parsed) {
        unread.push({
          index, given: renderGiven(entry),
          reason: "not a note name this reading can parse",
        });
        return;
      }
      if (parsed.midi === null) {
        unread.push({
          index, given: renderGiven(entry),
          reason: "no octave stated, so a pitch class is named but no pitch",
        });
        return;
      }
      if (parsed.midi < 0 || parsed.midi > 127) {
        unread.push({
          index, given: renderGiven(entry),
          reason: "pitch sits outside the MIDI range 0–127",
        });
        return;
      }
      const octaveText = /(-?\d)$/.exec(parsed.name)?.[1];
      events.push({
        ...base, kind: "note", name: parsed.name,
        pitchName: parsed.name.replace(/-?\d$/, ""),
        midi: parsed.midi, pitchClass: parsed.pitchClass,
        octave: octaveText === undefined ? null : Number(octaveText),
        spellingAssumed: false,
      });
      return;
    }
    if (object.midi !== undefined) {
      if (!Number.isInteger(object.midi) || object.midi < 0 || object.midi > 127) {
        unread.push({
          index, given: renderGiven(entry),
          reason: "MIDI pitch must be a whole number from 0 to 127",
        });
        return;
      }
      assumedSpellings += 1;
      const pitchName = pitchClassName(object.midi, prefer);
      const octave = Math.floor(object.midi / 12) - 1;
      events.push({
        ...base, kind: "note", name: `${pitchName}${octave}`, pitchName,
        midi: object.midi, pitchClass: mod12(object.midi), octave,
        spellingAssumed: true,
      });
      return;
    }
    unread.push({
      index, given: renderGiven(entry),
      reason: "no name, MIDI pitch, or rest stated",
    });
  });

  if (truncated) {
    assumptions.push(
      `Input was capped at ${MAX_MELODY_EVENTS} events for this reading; ` +
        `${list.length - MAX_MELODY_EVENTS} further events are counted in the request total but not read.`,
    );
  }
  if (assumedSpellings > 0) {
    assumptions.push(
      `${assumedSpellings} MIDI ${assumedSpellings === 1 ? "pitch carries" : "pitches carry"} ` +
        `assumed ${prefer} spelling; spelled-interval names are withheld where spelling was assumed.`,
    );
  }
  if (invalidDurations > 0) {
    assumptions.push(
      `${invalidDurations} stated ${invalidDurations === 1 ? "duration was" : "durations were"} ` +
        "not a positive number of beats and read as unstated.",
    );
  }
  return { events, unread, assumptions, truncated, requestedEvents: list.length };
}

function pitched(events: readonly MelodyEvent[]): MelodyEvent[] {
  return events.filter((e) => e.kind === "note" && e.midi !== null);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* Intervals                                                           */
/* ------------------------------------------------------------------ */

export type MelodyDirection = "up" | "down" | "same";

/**
 * Stated size thresholds, in semitones: 0 repeat, 1–2 step,
 * 3–4 small leap, 5–7 leap, 8–11 wide leap, 12+ octave or more.
 */
export type IntervalSizeClass =
  | "repeat" | "step" | "small-leap" | "leap" | "wide-leap" | "octave-plus";

export function sizeClassOf(semitones: number): IntervalSizeClass {
  const abs = Math.abs(semitones);
  if (abs === 0) return "repeat";
  if (abs <= 2) return "step";
  if (abs <= 4) return "small-leap";
  if (abs <= 7) return "leap";
  if (abs <= 11) return "wide-leap";
  return "octave-plus";
}

export function directionOf(semitones: number): MelodyDirection {
  return semitones > 0 ? "up" : semitones < 0 ? "down" : "same";
}

const LETTER_ORDER = "CDEFGAB";
const ORDINALS: readonly string[] = [
  "", "unison", "second", "third", "fourth", "fifth", "sixth",
  "seventh", "octave", "ninth", "tenth", "eleventh", "twelfth",
  "thirteenth", "fourteenth", "fifteenth",
];
/** Semitones of the major/perfect form of each simple interval number. */
const SIMPLE_BASE: Readonly<Record<number, number>> = {
  1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 8: 12,
};
const PERFECT_NUMBERS: ReadonlySet<number> = new Set([1, 4, 5, 8]);

/**
 * Spelling-true interval name between two written pitches, direction
 * included: spelledIntervalName("C4", "Eb4") is "minor third up" and
 * spelledIntervalName("C4", "D#4") is "augmented second up". Null when
 * either name does not parse with an octave, or when the spelling is
 * altered beyond doubly diminished/augmented, where a semitone count
 * is the honest label instead.
 */
export function spelledIntervalName(from: string, to: string): string | null {
  const a = parseNote(from);
  const b = parseNote(to);
  if (!a || !b || a.midi === null || b.midi === null) return null;
  const octaveOf = (name: string): number =>
    Number(/(-?\d)$/.exec(name)?.[1] ?? "0");
  const diatonic = (letter: string, octave: number): number =>
    octave * 7 + LETTER_ORDER.indexOf(letter);
  const letterSteps =
    diatonic(b.letter, octaveOf(b.name)) - diatonic(a.letter, octaveOf(a.name));
  const semitones = b.midi - a.midi;
  if (semitones === 0 && letterSteps === 0) return "unison";
  const number = Math.abs(letterSteps) + 1;
  const octaves = Math.floor((number - 1) / 7);
  const simpleNumber = number - octaves * 7;
  const base = SIMPLE_BASE[simpleNumber] + octaves * 12;
  // Size measured in the direction the letters move, so C up to Cb
  // is a diminished unison and C down to B a minor second.
  const directed =
    letterSteps === 0 ? semitones : semitones * Math.sign(letterSteps);
  const diff = directed - base;
  const perfect = PERFECT_NUMBERS.has(simpleNumber);
  const quality =
    diff === 0 ? (perfect ? "perfect" : "major")
    : diff === -1 ? (perfect ? "diminished" : "minor")
    : diff === -2 && !perfect ? "diminished"
    : diff === 1 ? "augmented"
    : diff === 2 ? "doubly augmented"
    : diff === -2 || diff === -3 ? "doubly diminished"
    : null;
  if (quality === null) return null;
  const ordinal = ORDINALS[number] ?? `${number}th`;
  const direction = semitones > 0 ? " up" : semitones < 0 ? " down" : "";
  return `${quality} ${ordinal}${direction}`;
}

export interface MelodicInterval {
  /** Index in the pitched-note sequence of the note moved from. */
  fromNote: number;
  toNote: number;
  fromName: string;
  toName: string;
  semitones: number;
  direction: MelodyDirection;
  sizeClass: IntervalSizeClass;
  /** Generic semitone name, e.g. "minor 3rd" for 3 semitones. */
  genericName: string;
  /** Spelling-true name, or null where spelling was assumed. */
  spelledName: string | null;
  /** Rests written between the two notes. */
  restsBetween: number;
}

function buildIntervals(events: readonly MelodyEvent[]): MelodicInterval[] {
  const notes = pitched(events);
  // Rests before each input position, so restsBetween stays O(1).
  const restsBefore: number[] = [];
  let restCount = 0;
  for (const event of events) {
    restsBefore[event.index] = restCount;
    if (event.kind === "rest") restCount += 1;
  }
  const intervals: MelodicInterval[] = [];
  for (let i = 1; i < notes.length; i += 1) {
    const from = notes[i - 1];
    const to = notes[i];
    const semitones = (to.midi ?? 0) - (from.midi ?? 0);
    intervals.push({
      fromNote: i - 1,
      toNote: i,
      fromName: from.name ?? "",
      toName: to.name ?? "",
      semitones,
      direction: directionOf(semitones),
      sizeClass: sizeClassOf(semitones),
      genericName: intervalName(semitones),
      spelledName:
        from.spellingAssumed || to.spellingAssumed
          ? null
          : spelledIntervalName(from.name ?? "", to.name ?? ""),
      restsBetween: (restsBefore[to.index] ?? 0) - (restsBefore[from.index] ?? 0),
    });
  }
  return intervals;
}

/* ------------------------------------------------------------------ */
/* Contour                                                             */
/* ------------------------------------------------------------------ */

/**
 * Shape of the direction sequence with repeats set aside: all up is
 * "ascending", up then down is "arch", down then up is "valley",
 * more than one change of direction is "undulating".
 */
export type ContourShape =
  | "empty" | "single-note" | "static" | "ascending" | "descending"
  | "arch" | "valley" | "undulating";

export interface DirectionRun {
  direction: MelodyDirection;
  /** Consecutive intervals moving this way. */
  intervals: number;
  /** Net semitones across the run. */
  semitones: number;
}

export interface TurningPoint {
  /** Index in the pitched-note sequence (first note of a plateau). */
  note: number;
  name: string;
  midi: number;
  kind: "peak" | "valley";
  /** Notes held at this pitch in a row, plateau included. */
  plateauNotes: number;
  /** Semitones from the previous turning point or the first note. */
  riseFromPrevious: number;
}

export interface ContourReading {
  /** Direction of every interval, in order. */
  directions: MelodyDirection[];
  /**
   * Parsons-style code: "*" for the first note, then U/D/R per
   * interval (up/down/repeat). Empty when there are no notes.
   */
  code: string;
  /** Runs of one direction, repeats included as their own runs. */
  runs: DirectionRun[];
  shape: ContourShape;
  /** Changes between up and down, repeats set aside. */
  directionChanges: number;
  turningPoints: TurningPoint[];
  counts: Record<MelodyDirection, number>;
  /** Share of intervals moving each way; null with no intervals. */
  shares: Record<MelodyDirection, number | null>;
  /** Last pitch minus first pitch; null with fewer than two notes. */
  netSemitones: number | null;
  /** Sum of absolute interval sizes: total distance travelled. */
  travelSemitones: number;
}

export function shapeOfDirections(
  directions: readonly MelodyDirection[],
  noteCount: number,
): ContourShape {
  if (noteCount === 0) return "empty";
  if (noteCount === 1) return "single-note";
  const moving = directions.filter((d) => d !== "same");
  if (moving.length === 0) return "static";
  const changes: MelodyDirection[] = [];
  for (const d of moving) {
    if (changes[changes.length - 1] !== d) changes.push(d);
  }
  if (changes.length === 1) {
    return changes[0] === "up" ? "ascending" : "descending";
  }
  if (changes.length === 2) {
    return changes[0] === "up" ? "arch" : "valley";
  }
  return "undulating";
}

function buildContour(
  notes: readonly MelodyEvent[],
  intervals: readonly MelodicInterval[],
): ContourReading {
  const directions = intervals.map((i) => i.direction);
  const runs: DirectionRun[] = [];
  for (const interval of intervals) {
    const last = runs[runs.length - 1];
    if (last && last.direction === interval.direction) {
      last.intervals += 1;
      last.semitones += interval.semitones;
    } else {
      runs.push({
        direction: interval.direction, intervals: 1,
        semitones: interval.semitones,
      });
    }
  }
  const counts: Record<MelodyDirection, number> = { up: 0, down: 0, same: 0 };
  for (const d of directions) counts[d] += 1;
  const total = directions.length;
  const share = (n: number): number | null =>
    total === 0 ? null : round2(n / total);

  // Turning points on the plateau-compressed pitch sequence.
  const compressed: { note: number; midi: number; name: string; run: number }[] = [];
  notes.forEach((note, i) => {
    const midi = note.midi ?? 0;
    const last = compressed[compressed.length - 1];
    if (last && last.midi === midi) last.run += 1;
    else compressed.push({ note: i, midi, name: note.name ?? "", run: 1 });
  });
  const turningPoints: TurningPoint[] = [];
  let previousMidi = compressed[0]?.midi ?? 0;
  for (let i = 1; i < compressed.length - 1; i += 1) {
    const before = compressed[i].midi - compressed[i - 1].midi;
    const after = compressed[i + 1].midi - compressed[i].midi;
    if (before > 0 && after < 0 || before < 0 && after > 0) {
      turningPoints.push({
        note: compressed[i].note,
        name: compressed[i].name,
        midi: compressed[i].midi,
        kind: before > 0 ? "peak" : "valley",
        plateauNotes: compressed[i].run,
        riseFromPrevious: compressed[i].midi - previousMidi,
      });
      previousMidi = compressed[i].midi;
    }
  }

  const moving = directions.filter((d) => d !== "same");
  let directionChanges = 0;
  for (let i = 1; i < moving.length; i += 1) {
    if (moving[i] !== moving[i - 1]) directionChanges += 1;
  }

  return {
    directions,
    code:
      notes.length === 0
        ? ""
        : "*" + directions.map((d) => (d === "up" ? "U" : d === "down" ? "D" : "R")).join(""),
    runs,
    shape: shapeOfDirections(directions, notes.length),
    directionChanges,
    turningPoints,
    counts,
    shares: { up: share(counts.up), down: share(counts.down), same: share(counts.same) },
    netSemitones:
      notes.length < 2
        ? null
        : (notes[notes.length - 1].midi ?? 0) - (notes[0].midi ?? 0),
    travelSemitones: intervals.reduce((sum, i) => sum + Math.abs(i.semitones), 0),
  };
}

/* ------------------------------------------------------------------ */
/* Range and pitch usage                                               */
/* ------------------------------------------------------------------ */

export interface PitchUse {
  midi: number;
  /** First written (or assumed) name heard at this pitch. */
  name: string;
  count: number;
  share: number;
}

export interface PitchClassUse {
  pitchClass: number;
  /** Name under the stated spelling preference. */
  name: string;
  count: number;
  share: number;
  /** Written spellings heard for this pitch class, in first-heard order. */
  spellings: string[];
}

export interface RangeReading {
  lowest: { name: string; midi: number; note: number } | null;
  highest: { name: string; midi: number; note: number } | null;
  /** Highest minus lowest, in semitones; null with no notes. */
  spanSemitones: number | null;
  spanName: string | null;
  /** Every note at the highest / lowest pitch, by note index. */
  highestNotes: number[];
  lowestNotes: number[];
  meanMidi: number | null;
  medianMidi: number | null;
  /** Nearest-rank quartiles of the pitch list. */
  lowerQuartileMidi: number | null;
  upperQuartileMidi: number | null;
  /** Population standard deviation of pitch, in semitones. */
  spreadSemitones: number | null;
  /**
   * Duration-weighted mean pitch, only where every pitched note has
   * a stated duration; otherwise null rather than partly weighted.
   */
  durationWeightedMeanMidi: number | null;
  distinctPitches: number;
  distinctPitchClasses: number;
  /** Pitch usage, lowest pitch first (pitch order, not frequency). */
  pitchUse: PitchUse[];
  /** Pitch-class usage in pitch-class order, classes heard only. */
  pitchClassUse: PitchClassUse[];
  /** Most-heard pitches; every tie is listed. */
  mostHeardPitches: PitchUse[];
}

function quantile(sorted: readonly number[], q: number): number {
  const rank = Math.max(1, Math.ceil(q * sorted.length));
  return sorted[rank - 1];
}

function buildRange(
  notes: readonly MelodyEvent[],
  prefer: "sharp" | "flat",
): RangeReading {
  if (notes.length === 0) {
    return {
      lowest: null, highest: null, spanSemitones: null, spanName: null,
      highestNotes: [], lowestNotes: [], meanMidi: null, medianMidi: null,
      lowerQuartileMidi: null, upperQuartileMidi: null, spreadSemitones: null,
      durationWeightedMeanMidi: null, distinctPitches: 0,
      distinctPitchClasses: 0, pitchUse: [], pitchClassUse: [],
      mostHeardPitches: [],
    };
  }
  const midis = notes.map((n) => n.midi ?? 0);
  const sorted = [...midis].sort((a, b) => a - b);
  const lowestMidi = sorted[0];
  const highestMidi = sorted[sorted.length - 1];
  const mean = midis.reduce((s, m) => s + m, 0) / midis.length;
  const variance =
    midis.reduce((s, m) => s + (m - mean) ** 2, 0) / midis.length;

  const byPitch = new Map<number, PitchUse>();
  const byClass = new Map<number, PitchClassUse>();
  notes.forEach((note) => {
    const midi = note.midi ?? 0;
    const use = byPitch.get(midi);
    if (use) use.count += 1;
    else byPitch.set(midi, { midi, name: note.name ?? "", count: 1, share: 0 });
    const pc = note.pitchClass ?? 0;
    const classUse = byClass.get(pc);
    if (classUse) {
      classUse.count += 1;
      if (note.pitchName && !classUse.spellings.includes(note.pitchName)) {
        classUse.spellings.push(note.pitchName);
      }
    } else {
      byClass.set(pc, {
        pitchClass: pc, name: pitchClassName(pc, prefer), count: 1, share: 0,
        spellings: note.pitchName ? [note.pitchName] : [],
      });
    }
  });
  const pitchUse = [...byPitch.values()].sort((a, b) => a.midi - b.midi);
  for (const use of pitchUse) use.share = round2(use.count / notes.length);
  const pitchClassUse = [...byClass.values()].sort(
    (a, b) => a.pitchClass - b.pitchClass,
  );
  for (const use of pitchClassUse) use.share = round2(use.count / notes.length);
  const mostHeard = Math.max(...pitchUse.map((u) => u.count));

  const allDurations = notes.every((n) => n.durationBeats !== null);
  const weighted = allDurations
    ? notes.reduce((s, n) => s + (n.midi ?? 0) * (n.durationBeats ?? 0), 0) /
      notes.reduce((s, n) => s + (n.durationBeats ?? 0), 0)
    : null;

  const firstAt = (midi: number) => {
    const note = notes.findIndex((n) => n.midi === midi);
    return { name: notes[note].name ?? "", midi, note };
  };
  return {
    lowest: firstAt(lowestMidi),
    highest: firstAt(highestMidi),
    spanSemitones: highestMidi - lowestMidi,
    spanName: intervalName(highestMidi - lowestMidi),
    highestNotes: notes.flatMap((n, i) => (n.midi === highestMidi ? [i] : [])),
    lowestNotes: notes.flatMap((n, i) => (n.midi === lowestMidi ? [i] : [])),
    meanMidi: round2(mean),
    medianMidi: quantile(sorted, 0.5),
    lowerQuartileMidi: quantile(sorted, 0.25),
    upperQuartileMidi: quantile(sorted, 0.75),
    spreadSemitones: round2(Math.sqrt(variance)),
    durationWeightedMeanMidi: weighted === null ? null : round2(weighted),
    distinctPitches: pitchUse.length,
    distinctPitchClasses: pitchClassUse.length,
    pitchUse,
    pitchClassUse,
    mostHeardPitches: pitchUse.filter((u) => u.count === mostHeard),
  };
}

/* ------------------------------------------------------------------ */
/* Interval habits                                                     */
/* ------------------------------------------------------------------ */

export interface IntervalHabits {
  countsBySizeClass: Record<IntervalSizeClass, number>;
  sharesBySizeClass: Record<IntervalSizeClass, number | null>;
  /** Mean absolute interval size; null with no intervals. */
  meanAbsSemitones: number | null;
  largestAbsSemitones: number | null;
  /** Every interval tied for largest, by fromNote index. */
  largestIntervals: number[];
  /**
   * What follows a leap (5+ semitones) where a next interval exists:
   * direction reversed, continued, or a repeated pitch. Counted as
   * observation; traditions differ on what usually follows a leap.
   */
  afterLeap: {
    leapsWithNext: number;
    reversed: number;
    continued: number;
    repeatedPitch: number;
    /** Reversed by step (1–2 semitones back toward the leap's start). */
    steppedBack: number;
  };
  /** Runs of one pitch repeated in a row, length 2 or more. */
  repeatedPitchRuns: { note: number; name: string; midi: number; length: number }[];
}

function buildHabits(
  notes: readonly MelodyEvent[],
  intervals: readonly MelodicInterval[],
): IntervalHabits {
  const counts: Record<IntervalSizeClass, number> = {
    repeat: 0, step: 0, "small-leap": 0, leap: 0, "wide-leap": 0,
    "octave-plus": 0,
  };
  for (const interval of intervals) counts[interval.sizeClass] += 1;
  const total = intervals.length;
  const shares = Object.fromEntries(
    Object.entries(counts).map(([key, n]) => [
      key, total === 0 ? null : round2(n / total),
    ]),
  ) as Record<IntervalSizeClass, number | null>;
  const largest = total === 0
    ? null
    : Math.max(...intervals.map((i) => Math.abs(i.semitones)));

  const afterLeap = {
    leapsWithNext: 0, reversed: 0, continued: 0, repeatedPitch: 0,
    steppedBack: 0,
  };
  intervals.forEach((interval, i) => {
    if (Math.abs(interval.semitones) < 5) return;
    const next = intervals[i + 1];
    if (!next) return;
    afterLeap.leapsWithNext += 1;
    if (next.semitones === 0) afterLeap.repeatedPitch += 1;
    else if (Math.sign(next.semitones) === Math.sign(interval.semitones)) {
      afterLeap.continued += 1;
    } else {
      afterLeap.reversed += 1;
      if (Math.abs(next.semitones) <= 2) afterLeap.steppedBack += 1;
    }
  });

  const repeatedPitchRuns: IntervalHabits["repeatedPitchRuns"] = [];
  notes.forEach((note, i) => {
    const previous = notes[i - 1];
    if (previous && previous.midi === note.midi) {
      const run = repeatedPitchRuns[repeatedPitchRuns.length - 1];
      if (run && run.note + run.length === i) run.length += 1;
      else if (!run || run.note + run.length < i) {
        repeatedPitchRuns.push({
          note: i - 1, name: previous.name ?? "", midi: note.midi ?? 0,
          length: 2,
        });
      }
    }
  });

  return {
    countsBySizeClass: counts,
    sharesBySizeClass: shares,
    meanAbsSemitones:
      total === 0
        ? null
        : round2(intervals.reduce((s, i) => s + Math.abs(i.semitones), 0) / total),
    largestAbsSemitones: largest,
    largestIntervals:
      largest === null
        ? []
        : intervals.flatMap((i) =>
            Math.abs(i.semitones) === largest ? [i.fromNote] : [],
          ),
    afterLeap,
    repeatedPitchRuns,
  };
}

/* ------------------------------------------------------------------ */
/* Repeated figures (motifs)                                           */
/* ------------------------------------------------------------------ */

export interface MotifOccurrence {
  /** Index in the pitched-note sequence where the figure starts. */
  note: number;
  startName: string;
  startMidi: number;
  /** Semitones from the first occurrence's starting pitch. */
  transpositionFromFirst: number;
}

export interface MotifReading {
  /** Notes in the figure. */
  noteLength: number;
  /** Interval sequence that defines the figure, in semitones. */
  intervals: number[];
  /** Direction code of the figure, e.g. "UUD". */
  contourCode: string;
  occurrences: MotifOccurrence[];
  /** Occurrences starting on the first occurrence's exact pitch. */
  exactPitchOccurrences: number;
  /** Occurrences starting on a different pitch (transposed). */
  transposedOccurrences: number;
  /**
   * True when every occurrence sits inside an occurrence of a longer
   * repeated figure also reported, so the shorter figure is part of
   * the longer one rather than a separate return.
   */
  containedInLonger: boolean;
}

export interface MotifSummary {
  /** Note lengths actually searched, after setting invalid ones aside. */
  searchedNoteLengths: number[];
  /** Repeated patterns found at those lengths, before the list cap. */
  patternCount: number;
  /** Longest length at which a figure repeats; null when none does. */
  longestRepeatedNoteLength: number | null;
  motifs: MotifReading[];
  truncated: boolean;
}

function buildMotifs(
  notes: readonly MelodyEvent[],
  intervals: readonly MelodicInterval[],
  lengths: readonly number[],
  phraseStartNotes: ReadonlySet<number>,
): MotifSummary {
  const searched = [...new Set(lengths)]
    .filter((n) => Number.isInteger(n) && n >= 2 && n <= 12)
    .sort((a, b) => a - b);
  const found: MotifReading[] = [];
  // A figure may not cross a rest or a phrase break: the intervals
  // inside it must join neighbouring notes of one phrase.
  const crossesBreak = (start: number, noteLength: number): boolean => {
    for (let i = start; i < start + noteLength - 1; i += 1) {
      if (intervals[i].restsBetween > 0) return true;
      if (phraseStartNotes.has(i + 1)) return true;
    }
    return false;
  };
  for (const noteLength of searched) {
    const byPattern = new Map<string, number[]>();
    for (let start = 0; start + noteLength <= notes.length; start += 1) {
      if (crossesBreak(start, noteLength)) continue;
      const pattern = intervals
        .slice(start, start + noteLength - 1)
        .map((i) => i.semitones)
        .join(",");
      const starts = byPattern.get(pattern);
      if (starts) starts.push(start);
      else byPattern.set(pattern, [start]);
    }
    for (const [pattern, starts] of byPattern) {
      if (starts.length < 2) continue;
      const patternIntervals = pattern.split(",").map(Number);
      const firstMidi = notes[starts[0]].midi ?? 0;
      const occurrences = starts.map((note) => ({
        note,
        startName: notes[note].name ?? "",
        startMidi: notes[note].midi ?? 0,
        transpositionFromFirst: (notes[note].midi ?? 0) - firstMidi,
      }));
      found.push({
        noteLength,
        intervals: patternIntervals,
        contourCode: patternIntervals
          .map((s) => (s > 0 ? "U" : s < 0 ? "D" : "R"))
          .join(""),
        occurrences,
        exactPitchOccurrences: occurrences.filter(
          (o) => o.transpositionFromFirst === 0,
        ).length,
        transposedOccurrences: occurrences.filter(
          (o) => o.transpositionFromFirst !== 0,
        ).length,
        containedInLonger: false,
      });
    }
  }
  for (const motif of found) {
    const covered = new Array<boolean>(notes.length).fill(false);
    for (const longer of found) {
      if (longer.noteLength <= motif.noteLength) continue;
      for (const occurrence of longer.occurrences) {
        const lastStart =
          occurrence.note + longer.noteLength - motif.noteLength;
        for (let start = occurrence.note; start <= lastStart; start += 1) {
          covered[start] = true;
        }
      }
    }
    motif.containedInLonger = motif.occurrences.every(
      (occurrence) => covered[occurrence.note],
    );
  }
  // Longest figures first, then earliest first occurrence: a reading
  // order, stated here, not a ranking of importance.
  found.sort(
    (a, b) =>
      b.noteLength - a.noteLength ||
      a.occurrences[0].note - b.occurrences[0].note ||
      a.intervals.join(",").localeCompare(b.intervals.join(",")),
  );
  return {
    searchedNoteLengths: searched,
    patternCount: found.length,
    longestRepeatedNoteLength:
      found.length === 0 ? null : Math.max(...found.map((m) => m.noteLength)),
    motifs: found.slice(0, MAX_MOTIFS_LISTED),
    truncated: found.length > MAX_MOTIFS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* Phrases                                                             */
/* ------------------------------------------------------------------ */

export interface PhraseReading {
  /** Phrase number in order, counting from 0. */
  phrase: number;
  /** Pitched-note indices bounding the phrase, inclusive. */
  fromNote: number;
  toNote: number;
  noteCount: number;
  startName: string;
  endName: string;
  /** End pitch minus start pitch, in semitones. */
  netSemitones: number;
  shape: ContourShape;
  contourCode: string;
  lowestName: string;
  highestName: string;
  spanSemitones: number;
  /** First note at the phrase's highest pitch, as a note index. */
  peakNote: number;
  /**
   * Where that first peak falls across the phrase, 0 at the first
   * note and 1 at the last; null for a one-note phrase.
   */
  peakPosition: number | null;
  peakZone: "early" | "middle" | "late" | "only-note";
  /** Direction of the phrase's final interval. */
  endingDirection: MelodyDirection | "single-note";
  /** Stated beats of the phrase's notes; null if any is unstated. */
  statedBeats: number | null;
  /** Rests written after this phrase, before the next note. */
  restsAfter: number;
}

interface PhraseSpan {
  fromNote: number;
  toNote: number;
  restsAfter: number;
}

function phraseSpans(
  events: readonly MelodyEvent[],
  notes: readonly MelodyEvent[],
  split: "rests" | "breaks-only" | "none",
): PhraseSpan[] {
  if (notes.length === 0) return [];
  const notePosition = new Map<number, number>();
  notes.forEach((note, i) => notePosition.set(note.index, i));
  const spans: PhraseSpan[] = [];
  let start = 0;
  let lastNote = -1;
  let pendingBreak = false;
  let restsPending = 0;
  const close = (toNote: number, restsAfter = 0) => {
    spans.push({ fromNote: start, toNote, restsAfter });
    start = toNote + 1;
    pendingBreak = false;
    restsPending = 0;
  };
  for (const event of events) {
    if (event.kind === "rest") {
      if (lastNote >= 0) restsPending += 1;
      if (split === "rests" && lastNote >= start) close(lastNote, restsPending);
      else if (
        spans.length > 0 && start > spans[spans.length - 1].toNote &&
        lastNote >= 0
      ) {
        spans[spans.length - 1].restsAfter += 1;
        restsPending = 0;
      }
      continue;
    }
    const position = notePosition.get(event.index) ?? 0;
    if (pendingBreak && position > start) close(position - 1, restsPending);
    restsPending = 0;
    lastNote = position;
    if (event.phraseBreakAfter && split !== "none") pendingBreak = true;
  }
  if (start < notes.length) {
    spans.push({
      fromNote: start, toNote: notes.length - 1,
      restsAfter: pendingBreak ? restsPending : 0,
    });
  }
  return spans;
}

function buildPhrases(
  events: readonly MelodyEvent[],
  notes: readonly MelodyEvent[],
  intervals: readonly MelodicInterval[],
  split: "rests" | "breaks-only" | "none",
): { phrases: PhraseReading[]; phraseCount: number; truncated: boolean; spans: PhraseSpan[] } {
  const spans = phraseSpans(events, notes, split);
  const phrases = spans.slice(0, MAX_PHRASES_LISTED).map((span, phrase) => {
    const slice = notes.slice(span.fromNote, span.toNote + 1);
    const midis = slice.map((n) => n.midi ?? 0);
    const highest = Math.max(...midis);
    const lowest = Math.min(...midis);
    const peakOffset = midis.indexOf(highest);
    const directions = intervals
      .slice(span.fromNote, span.toNote)
      .map((i) => i.direction);
    const peakPosition =
      slice.length < 2 ? null : round2(peakOffset / (slice.length - 1));
    return {
      phrase,
      fromNote: span.fromNote,
      toNote: span.toNote,
      noteCount: slice.length,
      startName: slice[0].name ?? "",
      endName: slice[slice.length - 1].name ?? "",
      netSemitones: midis[midis.length - 1] - midis[0],
      shape: shapeOfDirections(directions, slice.length),
      contourCode:
        "*" + directions.map((d) => (d === "up" ? "U" : d === "down" ? "D" : "R")).join(""),
      lowestName: slice[midis.indexOf(lowest)].name ?? "",
      highestName: slice[peakOffset].name ?? "",
      spanSemitones: highest - lowest,
      peakNote: span.fromNote + peakOffset,
      peakPosition,
      peakZone:
        peakPosition === null
          ? ("only-note" as const)
          : peakPosition < 1 / 3
            ? ("early" as const)
            : peakPosition > 2 / 3
              ? ("late" as const)
              : ("middle" as const),
      endingDirection:
        directions.length === 0
          ? ("single-note" as const)
          : directions[directions.length - 1],
      statedBeats: slice.every((n) => n.durationBeats !== null)
        ? round2(slice.reduce((s, n) => s + (n.durationBeats ?? 0), 0))
        : null,
      restsAfter: span.restsAfter,
    };
  });
  return {
    phrases,
    phraseCount: spans.length,
    truncated: spans.length > MAX_PHRASES_LISTED,
    spans,
  };
}

/* ------------------------------------------------------------------ */
/* Rhythm, where stated                                                */
/* ------------------------------------------------------------------ */

export interface RhythmReading {
  /** Events with a stated duration, notes and rests together. */
  statedDurations: number;
  unstatedDurations: number;
  /** Total beats, only where every event's duration is stated. */
  totalBeats: number | null;
  /** Sum of the durations that are stated, whatever is missing. */
  statedBeats: number;
  restBeats: number | null;
  /** Rest share of total beats; null unless the total is known. */
  restShare: number | null;
  /** Pitched notes per beat; null unless the total is known. */
  notesPerBeat: number | null;
  meanNoteBeats: number | null;
  longestNoteBeats: number | null;
  shortestNoteBeats: number | null;
  /** Duration values heard among pitched notes, shortest first. */
  durationUse: { beats: number; count: number }[];
  /**
   * Onset placement where onsets can be read: stated start beats, or
   * cumulative stated durations. Null where neither covers every note.
   */
  onsetPlacement: {
    onBeat: number;
    halfBeat: number;
    otherFraction: number;
    source: "stated-starts" | "cumulative-durations";
  } | null;
}

function buildRhythm(
  events: readonly MelodyEvent[],
  notes: readonly MelodyEvent[],
): RhythmReading {
  const stated = events.filter((e) => e.durationBeats !== null);
  const allStated = events.length > 0 && stated.length === events.length;
  const totalBeats = allStated
    ? round2(events.reduce((s, e) => s + (e.durationBeats ?? 0), 0))
    : null;
  const restBeats = allStated
    ? round2(
        events
          .filter((e) => e.kind === "rest")
          .reduce((s, e) => s + (e.durationBeats ?? 0), 0),
      )
    : null;
  const noteDurations = notes
    .map((n) => n.durationBeats)
    .filter((d): d is number => d !== null);
  const byDuration = new Map<number, number>();
  for (const d of noteDurations) byDuration.set(d, (byDuration.get(d) ?? 0) + 1);

  let onsetPlacement: RhythmReading["onsetPlacement"] = null;
  const classify = (onsets: readonly number[], source: "stated-starts" | "cumulative-durations") => {
    const placement = { onBeat: 0, halfBeat: 0, otherFraction: 0, source };
    for (const onset of onsets) {
      const fraction = Math.abs(onset - Math.round(onset));
      if (fraction < 1e-9) placement.onBeat += 1;
      else if (Math.abs(fraction - 0.5) < 1e-9) placement.halfBeat += 1;
      else placement.otherFraction += 1;
    }
    return placement;
  };
  if (notes.length > 0 && notes.every((n) => n.startBeat !== null)) {
    onsetPlacement = classify(
      notes.map((n) => n.startBeat ?? 0),
      "stated-starts",
    );
  } else if (allStated) {
    const onsets: number[] = [];
    let cursor = 0;
    for (const event of events) {
      if (event.kind === "note") onsets.push(cursor);
      cursor += event.durationBeats ?? 0;
    }
    onsetPlacement = classify(onsets, "cumulative-durations");
  }

  return {
    statedDurations: stated.length,
    unstatedDurations: events.length - stated.length,
    totalBeats,
    statedBeats: round2(stated.reduce((s, e) => s + (e.durationBeats ?? 0), 0)),
    restBeats,
    restShare:
      totalBeats === null || totalBeats === 0 || restBeats === null
        ? null
        : round2(restBeats / totalBeats),
    notesPerBeat:
      totalBeats === null || totalBeats === 0
        ? null
        : round2(notes.length / totalBeats),
    meanNoteBeats:
      noteDurations.length === 0
        ? null
        : round2(noteDurations.reduce((s, d) => s + d, 0) / noteDurations.length),
    longestNoteBeats:
      noteDurations.length === 0 ? null : Math.max(...noteDurations),
    shortestNoteBeats:
      noteDurations.length === 0 ? null : Math.min(...noteDurations),
    durationUse: [...byDuration.entries()]
      .map(([beats, count]) => ({ beats, count }))
      .sort((a, b) => a.beats - b.beats),
    onsetPlacement,
  };
}

/* ------------------------------------------------------------------ */
/* Scale fit                                                           */
/* ------------------------------------------------------------------ */

export interface ScaleDegreeUse {
  degree: number;
  /** Scale spelling of the degree, e.g. "Eb" in C natural minor. */
  name: string;
  count: number;
  share: number;
}

export interface MelodyScaleFit {
  tonic: string;
  scaleId: string;
  scaleName: string;
  /** Notes whose pitch class is in the scale. */
  insideNotes: number;
  outsideNotes: number;
  insideShare: number | null;
  degreeUse: ScaleDegreeUse[];
  /** Degrees of the scale never heard, in degree order. */
  unheardDegrees: number[];
  /** Pitch classes heard outside the scale, names by preference. */
  outsidePitchClasses: string[];
  /** Degree of the first / last note; null when outside or absent. */
  firstNoteDegree: number | null;
  lastNoteDegree: number | null;
  /** Most-heard degrees; every tie is listed. */
  mostHeardDegrees: number[];
}

export interface ScaleCandidate {
  tonicPitchClass: number;
  tonicName: string;
  scaleId: string;
  scaleName: string;
  /** Degrees of this scale the melody's pitch classes occupy. */
  degreesUsed: number[];
}

export interface ScaleCandidateSummary {
  /** Exact pitch-class fits found, before the list cap. */
  candidateCount: number;
  candidates: ScaleCandidate[];
  truncated: boolean;
}

function buildScaleFit(
  notes: readonly MelodyEvent[],
  tonic: string,
  scaleId: string,
  prefer: "sharp" | "flat",
): MelodyScaleFit | null {
  const scaleNotes = buildScale(tonic, scaleId);
  const definition = SCALES.find((s) => s.id === scaleId);
  if (!scaleNotes || !definition) return null;
  if (scaleNotes.some((n) => n.pitchClass === null)) return null;
  const degreeByClass = new Map<number, { degree: number; name: string }>();
  for (const scaleNote of scaleNotes) {
    degreeByClass.set(scaleNote.pitchClass ?? -1, {
      degree: scaleNote.degree, name: scaleNote.name,
    });
  }
  const counts = new Map<number, number>();
  const outside = new Set<number>();
  let inside = 0;
  for (const note of notes) {
    const entry = degreeByClass.get(note.pitchClass ?? -1);
    if (entry) {
      inside += 1;
      counts.set(entry.degree, (counts.get(entry.degree) ?? 0) + 1);
    } else {
      outside.add(note.pitchClass ?? 0);
    }
  }
  const degreeOf = (note: MelodyEvent | undefined): number | null =>
    note === undefined
      ? null
      : (degreeByClass.get(note.pitchClass ?? -1)?.degree ?? null);
  const degreeUse = scaleNotes
    .filter((n) => (counts.get(n.degree) ?? 0) > 0)
    .map((n) => ({
      degree: n.degree,
      name: n.name,
      count: counts.get(n.degree) ?? 0,
      share: notes.length === 0 ? 0 : round2((counts.get(n.degree) ?? 0) / notes.length),
    }));
  const mostHeard = degreeUse.length === 0
    ? 0
    : Math.max(...degreeUse.map((d) => d.count));
  return {
    tonic,
    scaleId,
    scaleName: definition.name,
    insideNotes: inside,
    outsideNotes: notes.length - inside,
    insideShare: notes.length === 0 ? null : round2(inside / notes.length),
    degreeUse,
    unheardDegrees: scaleNotes
      .map((n) => n.degree)
      .filter((degree) => !counts.has(degree)),
    outsidePitchClasses: [...outside]
      .sort((a, b) => a - b)
      .map((pc) => pitchClassName(pc, prefer)),
    firstNoteDegree: degreeOf(notes[0]),
    lastNoteDegree: degreeOf(notes[notes.length - 1]),
    mostHeardDegrees: degreeUse
      .filter((d) => d.count === mostHeard)
      .map((d) => d.degree),
  };
}

function buildScaleCandidates(
  notes: readonly MelodyEvent[],
  prefer: "sharp" | "flat",
): ScaleCandidateSummary {
  if (notes.length === 0) {
    return { candidateCount: 0, candidates: [], truncated: false };
  }
  const heard = new Set(notes.map((n) => n.pitchClass ?? 0));
  const candidates: ScaleCandidate[] = [];
  for (const definition of SCALES) {
    if (definition.semitones.length === 0) continue;
    for (let tonicPc = 0; tonicPc < 12; tonicPc += 1) {
      const degreeByClass = new Map<number, number>();
      definition.semitones.forEach((semitones, i) => {
        degreeByClass.set(mod12(tonicPc + semitones), i + 1);
      });
      if (![...heard].every((pc) => degreeByClass.has(pc))) continue;
      candidates.push({
        tonicPitchClass: tonicPc,
        tonicName: pitchClassName(tonicPc, prefer),
        scaleId: definition.id,
        scaleName: definition.name,
        degreesUsed: [...heard]
          .map((pc) => degreeByClass.get(pc) ?? 0)
          .sort((a, b) => a - b),
      });
    }
  }
  // Catalogue order, then tonic pitch class: a listing order stated
  // here, not a ranking. Every exact fit is counted.
  return {
    candidateCount: candidates.length,
    candidates: candidates.slice(0, MAX_SCALE_FITS_LISTED),
    truncated: candidates.length > MAX_SCALE_FITS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface MelodyReading {
  /** Events the caller supplied, before any cap. */
  requestedEvents: number;
  truncated: boolean;
  events: MelodyEvent[];
  unread: UnreadMelodyInput[];
  noteCount: number;
  restCount: number;
  firstNote: { name: string; midi: number } | null;
  lastNote: { name: string; midi: number } | null;
  intervals: MelodicInterval[];
  contour: ContourReading;
  range: RangeReading;
  habits: IntervalHabits;
  motifs: MotifSummary;
  phrases: PhraseReading[];
  phraseCount: number;
  phrasesTruncated: boolean;
  rhythm: RhythmReading;
  /** Stated tonic/scale reading; null when none was stated or usable. */
  scaleFit: MelodyScaleFit | null;
  /** Every catalogue scale whose pitch classes contain the melody's. */
  scaleCandidates: ScaleCandidateSummary;
  assumptions: string[];
  /** One descriptive sentence; names shape and counts, no verdict. */
  label: string;
}

const SHAPE_WORDS: Record<ContourShape, string> = {
  empty: "no pitched notes",
  "single-note": "a single pitched note",
  static: "a static contour, every pitch repeated",
  ascending: "an ascending contour",
  descending: "a descending contour",
  arch: "an arch contour, rising then falling",
  valley: "a valley contour, falling then rising",
  undulating: "an undulating contour",
};

export function describeMelody(
  input: readonly MelodyNoteInput[] | string,
  options: MelodyOptions = {},
): MelodyReading {
  const prefer = options.prefer ?? "sharp";
  const split = options.phraseSplit ?? "rests";
  const { events, unread, assumptions, truncated, requestedEvents } =
    normalize(input, prefer);
  const notes = pitched(events);
  const intervals = buildIntervals(events);
  const contour = buildContour(notes, intervals);
  const range = buildRange(notes, prefer);
  const habits = buildHabits(notes, intervals);
  const phraseResult = buildPhrases(events, notes, intervals, split);
  const phraseStartNotes = new Set(
    phraseResult.spans.slice(1).map((span) => span.fromNote),
  );
  const requestedLengths = options.motifNoteLengths ?? [3, 4, 5];
  const motifs = buildMotifs(notes, intervals, requestedLengths, phraseStartNotes);
  const setAsideLengths = requestedLengths.filter(
    (n) => !motifs.searchedNoteLengths.includes(n),
  );
  if (setAsideLengths.length > 0) {
    assumptions.push(
      `Motif lengths ${setAsideLengths.join(", ")} sit outside 2–12 notes and were set aside.`,
    );
  }
  if (unread.length > 0) {
    assumptions.push(
      `${unread.length} ${unread.length === 1 ? "input was" : "inputs were"} ` +
        "listed unread with reasons and took no part in the reading.",
    );
  }

  let scaleFit: MelodyScaleFit | null = null;
  if (options.tonic !== undefined || options.scaleId !== undefined) {
    if (options.tonic === undefined || options.scaleId === undefined) {
      assumptions.push(
        "A scale reading needs both a tonic and a scale id; only one was stated, so none is reported.",
      );
    } else {
      scaleFit = buildScaleFit(notes, options.tonic, options.scaleId, prefer);
      if (scaleFit === null) {
        assumptions.push(
          `No pitch-class scale reading is reported for tonic ${options.tonic} ` +
            `and scale ${options.scaleId}: the pair did not resolve to a ` +
            "12-TET pitch-class set (cents frameworks are melodic paths, not pitch-class sets).",
        );
      }
    }
  }

  const label =
    notes.length === 0
      ? "No pitched notes to read; rests and unread input are counted as given."
      : `${notes.length} ${notes.length === 1 ? "note" : "notes"} tracing ` +
        `${SHAPE_WORDS[contour.shape]} (${contour.code}), spanning ` +
        `${range.lowest?.name} to ${range.highest?.name} ` +
        `(${range.spanName}), in ${phraseResult.phraseCount} ` +
        `${phraseResult.phraseCount === 1 ? "phrase" : "phrases"}; ` +
        "counts and shapes are described, not graded.";

  return {
    requestedEvents,
    truncated,
    events,
    unread,
    noteCount: notes.length,
    restCount: events.filter((e) => e.kind === "rest").length,
    firstNote: notes[0]
      ? { name: notes[0].name ?? "", midi: notes[0].midi ?? 0 }
      : null,
    lastNote: notes[notes.length - 1]
      ? {
          name: notes[notes.length - 1].name ?? "",
          midi: notes[notes.length - 1].midi ?? 0,
        }
      : null,
    intervals,
    contour,
    range,
    habits,
    motifs,
    phrases: phraseResult.phrases,
    phraseCount: phraseResult.phraseCount,
    phrasesTruncated: phraseResult.truncated,
    rhythm: buildRhythm(events, notes),
    scaleFit,
    scaleCandidates: buildScaleCandidates(notes, prefer),
    assumptions,
    label,
  };
}

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedMelody {
  /** Events in order; rests and durations carried through. */
  events: MelodyNoteObject[];
  unread: UnreadMelodyInput[];
  /** What was done, in plain words. */
  description: string;
}

function toObjects(events: readonly MelodyEvent[]): MelodyNoteObject[] {
  return events.map((event) => {
    const object: MelodyNoteObject =
      event.kind === "rest" ? { rest: true } : { name: event.name ?? "" };
    if (event.durationBeats !== null) object.durationBeats = event.durationBeats;
    if (event.lyric !== null) object.lyric = event.lyric;
    if (event.phraseBreakAfter) object.phraseBreakAfter = true;
    return object;
  });
}

function shifted(
  input: readonly MelodyNoteInput[] | string,
  mapMidi: (midi: number) => number,
  prefer: "sharp" | "flat",
  description: string,
): TransformedMelody {
  const { events, unread } = normalize(input, prefer);
  const out: MelodyNoteObject[] = [];
  const extraUnread: UnreadMelodyInput[] = [];
  for (const event of events) {
    if (event.kind === "rest") {
      out.push(...toObjects([event]));
      continue;
    }
    const midi = mapMidi(event.midi ?? 0);
    if (midi < 0 || midi > 127) {
      extraUnread.push({
        index: event.index,
        given: event.name ?? "",
        reason: "the moved pitch sits outside the MIDI range 0–127",
      });
      continue;
    }
    const object: MelodyNoteObject = { midi };
    if (event.durationBeats !== null) object.durationBeats = event.durationBeats;
    if (event.startBeat !== null) object.startBeat = event.startBeat;
    if (event.lyric !== null) object.lyric = event.lyric;
    if (event.phraseBreakAfter) object.phraseBreakAfter = true;
    out.push(object);
  }
  return { events: out, unread: [...unread, ...extraUnread], description };
}

/**
 * Move every pitch by the same number of semitones. Resulting names
 * are assumed spelling under the stated preference, because a
 * transposition does not by itself choose between Eb and D#.
 */
export function transposeMelody(
  input: readonly MelodyNoteInput[] | string,
  semitones: number,
  options: { prefer?: "sharp" | "flat" } = {},
): TransformedMelody {
  const prefer = options.prefer ?? "sharp";
  const whole = Math.trunc(semitones);
  return shifted(
    input,
    (midi) => midi + whole,
    prefer,
    `Every pitch moved ${whole} semitones; spelling is assumed ${prefer}.`,
  );
}

/**
 * Mirror every pitch around a pivot (a name with octave or a MIDI
 * number; default the first pitched note): intervals keep their size
 * and reverse direction. Spelling of the result is assumed.
 */
export function invertMelody(
  input: readonly MelodyNoteInput[] | string,
  pivot?: string | number,
  options: { prefer?: "sharp" | "flat" } = {},
): TransformedMelody {
  const prefer = options.prefer ?? "sharp";
  const { events } = normalize(input, prefer);
  const first = pitched(events)[0];
  let pivotMidi: number | null = null;
  if (typeof pivot === "number") pivotMidi = pivot;
  else if (typeof pivot === "string") pivotMidi = parseNote(pivot)?.midi ?? null;
  else pivotMidi = first?.midi ?? null;
  if (pivotMidi === null) {
    return {
      events: [],
      unread: [{
        index: -1,
        given: pivot === undefined ? "(no pivot)" : String(pivot),
        reason: "no pivot pitch could be read, so nothing was mirrored",
      }],
      description: "No pivot pitch could be read; nothing was mirrored.",
    };
  }
  const pivotName = `${pitchClassName(pivotMidi, prefer)}${Math.floor(pivotMidi / 12) - 1}`;
  return shifted(
    input,
    (midi) => 2 * (pivotMidi as number) - midi,
    prefer,
    `Every pitch mirrored around ${pivotName}; spelling is assumed ${prefer}.`,
  );
}

/** The same events in reverse order; spelling is carried as written. */
export function retrogradeMelody(
  input: readonly MelodyNoteInput[] | string,
  options: { prefer?: "sharp" | "flat" } = {},
): TransformedMelody {
  const { events, unread } = normalize(input, options.prefer ?? "sharp");
  return {
    events: toObjects([...events].reverse()),
    unread,
    description: "Events in reverse order, spelling carried as written.",
  };
}

export interface MelodyComparison {
  noteCounts: [number, number];
  sameNoteCount: boolean;
  /** Same pitches in the same order. */
  identicalPitches: boolean;
  /** Same interval sequence: one is a transposition of the other. */
  identicalIntervals: boolean;
  /** Semitones from the first melody to the second, when intervals match. */
  transpositionSemitones: number | null;
  /** Same direction at every compared interval. */
  identicalContour: boolean;
  contourAgreement: { compared: number; agreed: number; share: number | null };
  /**
   * Per-position pitch difference (second minus first) where note
   * counts match; null where they do not, because positions are then
   * not paired or guessed.
   */
  pitchDifferences: number[] | null;
  /** Same stated durations in order; null where any is unstated. */
  identicalStatedDurations: boolean | null;
  label: string;
}

export function compareMelodies(
  a: readonly MelodyNoteInput[] | string,
  b: readonly MelodyNoteInput[] | string,
): MelodyComparison {
  const readingA = describeMelody(a);
  const readingB = describeMelody(b);
  const notesA = pitched(readingA.events);
  const notesB = pitched(readingB.events);
  const sameNoteCount = notesA.length === notesB.length;
  const intervalsA = readingA.intervals.map((i) => i.semitones);
  const intervalsB = readingB.intervals.map((i) => i.semitones);
  const identicalIntervals =
    intervalsA.length === intervalsB.length &&
    intervalsA.every((s, i) => s === intervalsB[i]);
  const compared = Math.min(
    readingA.contour.directions.length,
    readingB.contour.directions.length,
  );
  let agreed = 0;
  for (let i = 0; i < compared; i += 1) {
    if (readingA.contour.directions[i] === readingB.contour.directions[i]) {
      agreed += 1;
    }
  }
  const durationsKnown =
    sameNoteCount &&
    notesA.every((n) => n.durationBeats !== null) &&
    notesB.every((n) => n.durationBeats !== null);
  const identicalPitches =
    sameNoteCount && notesA.every((n, i) => n.midi === notesB[i].midi);
  const transpositionSemitones =
    identicalIntervals && notesA.length > 0 && notesB.length > 0
      ? (notesB[0].midi ?? 0) - (notesA[0].midi ?? 0)
      : null;
  const label = identicalPitches
    ? "The two melodies state the same pitches in the same order."
    : transpositionSemitones !== null
      ? `The second melody states the first melody's intervals ` +
        `${transpositionSemitones} semitones from its starting pitch.`
      : sameNoteCount
        ? "Same note count; pitches and intervals differ where the counts say."
        : "Different note counts; positions are not paired or guessed.";
  return {
    noteCounts: [notesA.length, notesB.length],
    sameNoteCount,
    identicalPitches,
    identicalIntervals,
    transpositionSemitones,
    identicalContour: agreed === compared &&
      readingA.contour.directions.length === readingB.contour.directions.length,
    contourAgreement: {
      compared, agreed,
      share: compared === 0 ? null : round2(agreed / compared),
    },
    pitchDifferences: sameNoteCount
      ? notesA.map((n, i) => (notesB[i].midi ?? 0) - (n.midi ?? 0))
      : null,
    identicalStatedDurations: durationsKnown
      ? notesA.every((n, i) => n.durationBeats === notesB[i].durationBeats)
      : null,
    label,
  };
}
