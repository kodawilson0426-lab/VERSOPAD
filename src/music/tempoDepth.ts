// VersoPad tempo depth (wave 22, lane 6).
//
// Descriptive reading of a song's tempo as the writer stated it,
// point by point (a point is usually a section, but may be any
// stated moment): a metronome number with the beat unit it counts,
// a tempo marking in words, a change word (accelerando,
// rallentando, a tempo, …), a meter, and the length of the point
// where that was written down. The stated numbers are read as an
// arc — shape, steps as differences and as ratios, turning points,
// peaks and where they fall, plateaus, halves — both as written
// and re-expressed in quarter-notes per minute so points counting
// different beat units can sit on one scale. Markings keep their
// conventional written order as marking steps, change words are
// read against what the next stated number does, and lengths plus
// stated numbers give durations and an effective tempo where the
// stated facts support them. Which named shapes the arc traces
// exactly is reported, all of them, with none declared the song's
// identity.
//
// This is the tempo companion to music/energyDepth.ts (where tempo
// is one channel among several), music/beatGrid.ts (placement on
// one grid at one tempo), music/rhythmDepth.ts and
// music/grooveDepth.ts (hits inside the bar), and
// music/structureDepth.ts (section order). Here the subject is
// the stated tempo itself: how it moves, in what units, under what
// words, and how long the stated lengths last at the stated
// numbers.
//
// Nothing here ranks a tempo or a tempo plan. A song that never
// leaves one number, one that doubles into the chorus, one whose
// marking sits far from the conventional range printed for it, one
// that slows at every close, and one with a single stated point
// are all ordinary shapes with traditions behind them; this module
// names the shape and the counts and leaves the writing to the
// writer. There is no target tempo, no required build, and no
// verdict on where the fastest point falls.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, music/melodyDepth.ts,
// music/rhythmDepth.ts, music/structureDepth.ts,
// music/hookDepth.ts, and music/energyDepth.ts):
//   - Tempo is read only where stated. A section kind or label
//     states no tempo: a chorus with no stated number or marking
//     is unstated here, never filled in from what choruses usually
//     do, and lyric wording is never converted into a number.
//   - A marking is never converted into a number, and a number is
//     never converted into a marking. The marking table carries
//     one conventional printed range per marking, in quarter-notes
//     per minute, stated here so every comparison can be checked
//     against it; traditions and editions draw those ranges
//     differently, ranges overlap, and a stated number outside the
//     printed range is counted as sitting outside it, nothing
//     more.
//   - A metronome number counts the beat unit stated beside it.
//     Where no unit is stated the reading assumes quarter-notes
//     and says so in the assumptions, unless the caller asks for
//     unstated units to stay unknown, in which case those points
//     join the as-written arc but not the quarter-note arc.
//     Re-expressing a number in another unit keeps the same
//     speed: half-notes at 60 and quarter-notes at 120 are one
//     tempo written two ways, and the conversion says which.
//   - Change words are read as written. "rit." reads as
//     ritardando and "riten." as ritenuto, the usual printed
//     distinction; a change word states a direction or a return,
//     never a size, so what follows it is counted from the next
//     stated number and the size is never supplied by the word.
//     Character words ("con fuoco") and feel words ("half-time")
//     are kept verbatim and counted as written; neither is
//     converted into a number.
//   - Lengths are read only where stated. A duration needs a
//     stated length and a stated number (or a stated duration,
//     kept beside the computed one where both exist); a total
//     needs every point's duration, and is null otherwise, with
//     the known part reported separately. No default section
//     length and no default meter is assumed: seconds per bar
//     needs a stated meter. Repeat counts state total plays; the
//     written points are the reading's subject and the expansion
//     is available from expandTempoRepeats, never silently
//     substituted — played totals are labeled as played.
//   - Ratios are exact arithmetic on the stated numbers. A step
//     ratio near a simple fraction is named with the fraction and
//     the tolerance it matched within; it does not claim the
//     writer planned a metric modulation. Performed tempo, rubato
//     as played, and how a room receives the song are performance
//     facts this reading does not model.

import {
  formatTimeSignature,
  normalizeTimeSignature,
  parseTimeSignature,
  type TimeSignature,
} from "../audio/music";
import { classifySectionLabel, type SectionKindName } from "./structureDepth";

export type { SectionKindName, TimeSignature };

/** Points read in one reading; more are counted, not read. */
export const MAX_TEMPO_POINTS = 2048;
/** Points an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_TEMPO_POINTS = 8192;
/** Steps listed per arc; the step count stays exact. */
export const MAX_TEMPO_STEPS_LISTED = 256;
/** Label/kind groups listed; the group count stays exact. */
export const MAX_TEMPO_GROUPS_LISTED = 128;
/** Word uses listed; the use count stays exact. */
export const MAX_TEMPO_USES_LISTED = 128;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function isPositive(value: number | undefined): value is number {
  return (
    value !== undefined && Number.isFinite(value) && value > 0
  );
}

/* ------------------------------------------------------------------ */
/* Beat units                                                          */
/* ------------------------------------------------------------------ */

export type BeatUnit =
  | "whole"
  | "dotted-half"
  | "half"
  | "dotted-quarter"
  | "quarter"
  | "dotted-eighth"
  | "eighth"
  | "sixteenth";

export interface BeatUnitEntry {
  unit: BeatUnit;
  /** Length of one beat of this unit, in quarter-notes. */
  quarterNotes: number;
  /** Printed note name, e.g. "dotted quarter-note". */
  name: string;
}

/**
 * Beat units a metronome number can count, longest first. The
 * quarter-note length is the whole conversion: a number counting
 * a unit of q quarter-notes, re-expressed in quarter-notes per
 * minute, is the number times q.
 */
export const BEAT_UNITS: readonly BeatUnitEntry[] = [
  { unit: "whole", quarterNotes: 4, name: "whole-note" },
  { unit: "dotted-half", quarterNotes: 3, name: "dotted half-note" },
  { unit: "half", quarterNotes: 2, name: "half-note" },
  { unit: "dotted-quarter", quarterNotes: 1.5, name: "dotted quarter-note" },
  { unit: "quarter", quarterNotes: 1, name: "quarter-note" },
  { unit: "dotted-eighth", quarterNotes: 0.75, name: "dotted eighth-note" },
  { unit: "eighth", quarterNotes: 0.5, name: "eighth-note" },
  { unit: "sixteenth", quarterNotes: 0.25, name: "sixteenth-note" },
];

const BEAT_UNIT_ENTRY: Readonly<Record<BeatUnit, BeatUnitEntry>> =
  Object.fromEntries(BEAT_UNITS.map((entry) => [entry.unit, entry])) as Record<
    BeatUnit,
    BeatUnitEntry
  >;

const BEAT_UNIT_ALIASES: Readonly<Record<string, BeatUnit>> = {
  whole: "whole", w: "whole", semibreve: "whole", "𝅝": "whole",
  "dotted-half": "dotted-half", dottedhalf: "dotted-half", dh: "dotted-half",
  half: "half", h: "half", minim: "half", "𝅗𝅥": "half",
  "dotted-quarter": "dotted-quarter", dottedquarter: "dotted-quarter",
  dq: "dotted-quarter",
  quarter: "quarter", q: "quarter", crotchet: "quarter", "♩": "quarter",
  "𝅘𝅥": "quarter",
  "dotted-eighth": "dotted-eighth", dottedeighth: "dotted-eighth",
  de: "dotted-eighth",
  eighth: "eighth", e: "eighth", quaver: "eighth", "♪": "eighth",
  "𝅘𝅥𝅮": "eighth",
  sixteenth: "sixteenth", s: "sixteenth", semiquaver: "sixteenth",
  "𝅘𝅥𝅯": "sixteenth",
};

/**
 * Read one beat unit as written: "quarter", "dotted-quarter",
 * "dq", "crotchet", and "♩" all name the quarter-note family;
 * anything else returns null.
 */
export function parseBeatUnit(text: string): BeatUnit | null {
  const key = text.trim().toLowerCase().replace(/[\s_]+/g, "-");
  return BEAT_UNIT_ALIASES[key] ?? BEAT_UNIT_ALIASES[key.replace(/-/g, "")] ?? null;
}

/** Length of one beat of this unit, in quarter-notes. */
export function quarterNotesOf(unit: BeatUnit): number {
  return BEAT_UNIT_ENTRY[unit].quarterNotes;
}

/**
 * Re-express a metronome number counting `from` as the number
 * counting `to` at the same speed: 60 half-notes a minute is 120
 * quarter-notes a minute. Null where the number is not usable.
 */
export function bpmInUnit(
  bpm: number,
  from: BeatUnit,
  to: BeatUnit,
): number | null {
  if (!isPositive(bpm)) return null;
  return round4((bpm * quarterNotesOf(from)) / quarterNotesOf(to));
}

/** A stated number re-expressed in quarter-notes per minute. */
export function quarterNoteBpmOf(bpm: number, unit: BeatUnit): number | null {
  return bpmInUnit(bpm, unit, "quarter");
}

/** Seconds one beat lasts at this number, or null if unusable. */
export function secondsPerBeatAt(bpm: number): number | null {
  if (!isPositive(bpm)) return null;
  return round4(60 / bpm);
}

/** Seconds a stated count of beats lasts at this number. */
export function durationSecondsForBeats(
  beats: number,
  bpm: number,
): number | null {
  if (!isPositive(beats) || !isPositive(bpm)) return null;
  return round4((beats * 60) / bpm);
}

/* ------------------------------------------------------------------ */
/* Ratios between stated numbers                                       */
/* ------------------------------------------------------------------ */

export interface SimpleRatio {
  numerator: number;
  denominator: number;
  /** numerator / denominator, rounded for display. */
  value: number;
  /** True where the stated ratio is the fraction exactly. */
  exact: boolean;
}

/**
 * The simplest fraction near a ratio, denominator at most
 * `maxDenominator`, matched within `tolerance` as a relative
 * share of the ratio. Null where no such fraction is that near.
 * Naming the fraction describes the stated numbers; it does not
 * claim a planned modulation.
 */
export function simpleRatioOf(
  ratio: number,
  maxDenominator = 16,
  tolerance = 0.01,
): SimpleRatio | null {
  if (!isPositive(ratio) || !isPositive(maxDenominator)) return null;
  let best: SimpleRatio | null = null;
  let bestError = Number.POSITIVE_INFINITY;
  for (let denominator = 1; denominator <= maxDenominator; denominator += 1) {
    const numerator = Math.max(1, Math.round(ratio * denominator));
    const value = numerator / denominator;
    const error = Math.abs(value - ratio) / ratio;
    if (error < bestError - 1e-12) {
      bestError = error;
      best = {
        numerator,
        denominator,
        value: round4(value),
        exact: error < 1e-9,
      };
    }
  }
  if (best === null || bestError > tolerance) return null;
  // Reduce to lowest terms so 4/2 reads as the doubling it is.
  let a = best.numerator;
  let b = best.denominator;
  while (b !== 0) {
    const rest = a % b;
    a = b;
    b = rest;
  }
  return {
    numerator: best.numerator / a,
    denominator: best.denominator / a,
    value: best.value,
    exact: best.exact,
  };
}

export interface TempoRatio {
  /** to / from, rounded for display. */
  ratio: number;
  /** Signed percent change from `from` to `to`. */
  percentChange: number;
  /**
   * log2 of the ratio: 1 is a doubling, -1 a halving, 0.585 the
   * step from 80 to 120. Tempo steps compose by adding these.
   */
  log2: number;
  /** Simplest nearby fraction, where one is near enough. */
  simple: SimpleRatio | null;
}

/** Read one stated number against another as a ratio. */
export function tempoRatio(
  from: number,
  to: number,
  tolerance = 0.01,
): TempoRatio | null {
  if (!isPositive(from) || !isPositive(to)) return null;
  const ratio = to / from;
  return {
    ratio: round4(ratio),
    percentChange: round4((ratio - 1) * 100),
    log2: round4(Math.log2(ratio)),
    simple: simpleRatioOf(ratio, 16, tolerance),
  };
}

/* ------------------------------------------------------------------ */
/* Tempo markings                                                      */
/* ------------------------------------------------------------------ */

export interface TempoMarkingEntry {
  marking: string;
  /** Position in this table (larghissimo 0 … prestissimo 14). */
  step: number;
  /**
   * One conventional printed range for the marking, in
   * quarter-notes per minute; null at an open end. Editions draw
   * these differently and the ranges overlap by design.
   */
  bpmMin: number | null;
  bpmMax: number | null;
}

/**
 * Sustained tempo markings in their conventional written order,
 * slowest to fastest, with one conventional printed range each.
 * The step is a position in this table: one step is one marking
 * to the next. A marking states no number; the range is printed
 * here so a stated number beside a marking can be counted as
 * sitting below, inside, or above it, and nothing more.
 */
export const TEMPO_MARKINGS: readonly TempoMarkingEntry[] = [
  { marking: "larghissimo", step: 0, bpmMin: null, bpmMax: 24 },
  { marking: "grave", step: 1, bpmMin: 25, bpmMax: 45 },
  { marking: "largo", step: 2, bpmMin: 40, bpmMax: 50 },
  { marking: "lento", step: 3, bpmMin: 45, bpmMax: 60 },
  { marking: "larghetto", step: 4, bpmMin: 50, bpmMax: 66 },
  { marking: "adagio", step: 5, bpmMin: 66, bpmMax: 76 },
  { marking: "adagietto", step: 6, bpmMin: 72, bpmMax: 76 },
  { marking: "andante", step: 7, bpmMin: 76, bpmMax: 108 },
  { marking: "andantino", step: 8, bpmMin: 80, bpmMax: 108 },
  { marking: "moderato", step: 9, bpmMin: 108, bpmMax: 120 },
  { marking: "allegretto", step: 10, bpmMin: 112, bpmMax: 120 },
  { marking: "allegro", step: 11, bpmMin: 120, bpmMax: 156 },
  { marking: "vivace", step: 12, bpmMin: 156, bpmMax: 176 },
  { marking: "presto", step: 13, bpmMin: 168, bpmMax: 200 },
  { marking: "prestissimo", step: 14, bpmMin: 200, bpmMax: null },
];

const MARKING_ENTRY: Readonly<Record<string, TempoMarkingEntry>> =
  Object.fromEntries(TEMPO_MARKINGS.map((entry) => [entry.marking, entry]));

/** Qualifier words that ride along with a marking, kept verbatim. */
const MARKING_MODIFIERS: ReadonlySet<string> = new Set([
  "molto", "poco", "più", "piu", "meno", "assai", "moderato",
  "ma", "non", "troppo", "con", "moto", "energico", "giusto",
  "sostenuto", "tranquillo", "cantabile", "espressivo", "agitato",
  "maestoso", "solenne", "animato", "vivo", "brillante", "furioso",
  "con fuoco", "con brio", "con moto", "ma non troppo",
]);

export interface ParsedMarking {
  marking: string;
  step: number;
  /** Qualifier words as written, in written order. */
  modifiers: string[];
  /** The phrase as given, trimmed. */
  verbatim: string;
}

/**
 * Read one tempo marking as written: "Allegro", "allegro molto",
 * "ma non troppo allegro", and "andante con moto" resolve to a
 * marking, its table step, and the qualifier words beside it;
 * anything else (including change words such as "accelerando",
 * which state a direction rather than a sustained marking)
 * returns null.
 */
export function parseTempoMarking(text: string): ParsedMarking | null {
  const verbatim = text.trim().replace(/\s+/g, " ");
  if (verbatim === "") return null;
  const words = verbatim.toLowerCase().split(" ");
  const modifiers: string[] = [];
  let marking: string | null = null;
  for (let i = 0; i < words.length; i += 1) {
    const pair = i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : "";
    const triple =
      i + 2 < words.length ? `${words[i]} ${words[i + 1]} ${words[i + 2]}` : "";
    if (MARKING_MODIFIERS.has(triple)) {
      modifiers.push(triple);
      i += 2;
      continue;
    }
    if (MARKING_MODIFIERS.has(pair)) {
      modifiers.push(pair);
      i += 1;
      continue;
    }
    const word = words[i];
    if (MARKING_ENTRY[word] !== undefined && marking === null) {
      // "allegro moderato": moderato is a marking of its own, but
      // written after another marking it qualifies that marking.
      marking = word;
      continue;
    }
    if (MARKING_MODIFIERS.has(word)) {
      modifiers.push(word);
      continue;
    }
    return null;
  }
  if (marking === null) return null;
  return {
    marking,
    step: MARKING_ENTRY[marking].step,
    modifiers,
    verbatim,
  };
}

/** The marking at a table step, or null outside the table. */
export function markingAtStep(step: number): string | null {
  return TEMPO_MARKINGS.find((entry) => entry.step === step)?.marking ?? null;
}

export type MarkingRangeRelation = "below" | "inside" | "above";

/**
 * Where a stated number, in quarter-notes per minute, sits
 * against the conventional printed range of a marking. Inside
 * includes both printed ends. Null where the marking is not in
 * the table or the number is not usable.
 */
export function markingRangeRelation(
  marking: string,
  quarterNoteBpm: number,
): MarkingRangeRelation | null {
  const entry = MARKING_ENTRY[marking.trim().toLowerCase()];
  if (entry === undefined || !isPositive(quarterNoteBpm)) return null;
  if (entry.bpmMin !== null && quarterNoteBpm < entry.bpmMin) return "below";
  if (entry.bpmMax !== null && quarterNoteBpm > entry.bpmMax) return "above";
  return "inside";
}

/* ------------------------------------------------------------------ */
/* Change words                                                        */
/* ------------------------------------------------------------------ */

export type TempoChangeCategory =
  | "speeding"
  | "slowing"
  | "return"
  | "flexible";

export interface TempoChangeEntry {
  /** Normalized id, e.g. "accelerando", "a-tempo". */
  id: string;
  category: TempoChangeCategory;
  /** Spellings read as this change word, lower-case. */
  spellings: readonly string[];
}

/**
 * Change words: directions and returns written at a point. A
 * change word states no size; "rit." reads as ritardando and
 * "riten." as ritenuto, the usual printed distinction, and
 * "a tempo" / "tempo primo" state a return to a tempo stated
 * earlier without naming its number here.
 */
export const TEMPO_CHANGES: readonly TempoChangeEntry[] = [
  { id: "accelerando", category: "speeding",
    spellings: ["accelerando", "accel.", "accel"] },
  { id: "stringendo", category: "speeding",
    spellings: ["stringendo", "string.", "string"] },
  { id: "piu-mosso", category: "speeding",
    spellings: ["più mosso", "piu mosso"] },
  { id: "doppio-movimento", category: "speeding",
    spellings: ["doppio movimento"] },
  { id: "rallentando", category: "slowing",
    spellings: ["rallentando", "rall.", "rall"] },
  { id: "ritardando", category: "slowing",
    spellings: ["ritardando", "rit.", "rit"] },
  { id: "ritenuto", category: "slowing",
    spellings: ["ritenuto", "riten.", "riten"] },
  { id: "meno-mosso", category: "slowing",
    spellings: ["meno mosso"] },
  { id: "calando", category: "slowing",
    spellings: ["calando", "cal."] },
  { id: "a-tempo", category: "return",
    spellings: ["a tempo", "a tempo."] },
  { id: "tempo-primo", category: "return",
    spellings: ["tempo primo", "tempo 1", "tempo i"] },
  { id: "istesso-tempo", category: "return",
    spellings: ["l'istesso tempo", "istesso tempo", "lo stesso tempo"] },
  { id: "rubato", category: "flexible",
    spellings: ["rubato", "tempo rubato"] },
  { id: "senza-tempo", category: "flexible",
    spellings: ["senza tempo"] },
];

const CHANGE_BY_SPELLING: Readonly<Record<string, TempoChangeEntry>> =
  Object.fromEntries(
    TEMPO_CHANGES.flatMap((entry) =>
      entry.spellings.map((spelling) => [spelling, entry]),
    ),
  );

export interface ParsedChange {
  id: string;
  category: TempoChangeCategory;
  verbatim: string;
}

/** Read one change word as written, or null where it is not one. */
export function parseTempoChange(text: string): ParsedChange | null {
  const verbatim = text.trim().replace(/\s+/g, " ");
  const entry = CHANGE_BY_SPELLING[verbatim.toLowerCase()];
  if (entry === undefined) return null;
  return { id: entry.id, category: entry.category, verbatim };
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface TempoPointObject {
  /** Label as written, e.g. "Verse 2", "Final Chorus", "Rain Room". */
  label?: string;
  /** Stated kind; wins over the label's classification when given. */
  kind?: string;
  /** Stated metronome number, counting `beatUnit`. */
  bpm?: number;
  /** Stated tempo range, low end, counting `beatUnit`. */
  bpmMin?: number;
  /** Stated tempo range, high end, counting `beatUnit`. */
  bpmMax?: number;
  /** Beat unit the number counts, e.g. "quarter", "dotted-half". */
  beatUnit?: string;
  /** Stated tempo marking, e.g. "allegro molto". */
  marking?: string;
  /** Change word written at this point, e.g. "rit.", "a tempo". */
  change?: string;
  /** Character words as written, kept verbatim, never converted. */
  character?: string;
  /** Feel word as written, e.g. "half-time"; kept, never converted. */
  feel?: string;
  /** Stated meter, "6/8" text or a TimeSignature object. */
  timeSignature?: string | TimeSignature;
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats, counting `beatUnit` beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
}

/**
 * One tempo point: an object, a text chunk ("Chorus 128 bpm
 * allegro 4/4 bars=8"), or a bare number, which states a
 * metronome number with no label.
 */
export type TempoInput = string | number | TempoPointObject;

export interface TempoOptions {
  /**
   * Beat unit a stated number counts where none is written
   * beside it. Default "quarter", named in the assumptions;
   * null leaves unstated units unknown, so those points join
   * the as-written arc but not the quarter-note arc.
   */
  unstatedBeatUnit?: BeatUnit | null;
  /**
   * Share of the observed range a single step must cover to
   * match the sudden-step shape. Default 0.5; values outside
   * (0, 1] are set aside and named in the assumptions.
   */
  suddenStepShare?: number;
  /**
   * Relative tolerance for naming a step ratio with a simple
   * fraction (0.01 reads 121/120 as near 1/1's neighbour 1).
   * Default 0.01; values outside (0, 0.25] are set aside.
   */
  ratioTolerance?: number;
  /**
   * A reference tempo the stated numbers are also read against,
   * in quarter-notes per minute unless `referenceBeatUnit`
   * says which unit it counts.
   */
  referenceBpm?: number;
  referenceBeatUnit?: BeatUnit;
}

const FIELD_KEYS: Readonly<Record<string, string>> = {
  bpm: "bpm", tempo: "bpm",
  unit: "beatUnit", beatunit: "beatUnit", beat: "beatUnit",
  marking: "marking", mark: "marking",
  change: "change",
  character: "character", feel: "feel",
  meter: "timeSignature", ts: "timeSignature",
  timesignature: "timeSignature",
  bars: "bars", beats: "beats",
  seconds: "durationSeconds", secs: "durationSeconds",
  durationseconds: "durationSeconds",
  repeat: "repeatCount", x: "repeatCount",
};

/** Multi-word phrases folded to one token before chunk parsing. */
const CHUNK_PHRASES: readonly (readonly [RegExp, string])[] = [
  [/\bl['’]istesso tempo\b/gi, "istesso_tempo"],
  [/\blo stesso tempo\b/gi, "istesso_tempo"],
  [/\bistesso tempo\b/gi, "istesso_tempo"],
  [/\bdoppio movimento\b/gi, "doppio_movimento"],
  [/\btempo primo\b/gi, "tempo_primo"],
  [/\btempo rubato\b/gi, "rubato"],
  [/\bsenza tempo\b/gi, "senza_tempo"],
  [/\ba tempo\b/gi, "a_tempo"],
  [/\bpi[ùu] mosso\b/gi, "piu_mosso"],
  [/\bmeno mosso\b/gi, "meno_mosso"],
  [/\bma non troppo\b/gi, "ma_non_troppo"],
  [/\bcon moto\b/gi, "con_moto"],
  [/\bcon fuoco\b/gi, "con_fuoco"],
  [/\bcon brio\b/gi, "con_brio"],
  [/\bhalf[ -]time\b/gi, "half-time"],
  [/\bdouble[ -]time\b/gi, "double-time"],
  [/\bdotted half(?:-note)?\b/gi, "dotted-half"],
  [/\bdotted quarter(?:-note)?\b/gi, "dotted-quarter"],
  [/\bdotted eighth(?:-note)?\b/gi, "dotted-eighth"],
];

const PHRASE_CHANGE: Readonly<Record<string, string>> = {
  istesso_tempo: "istesso tempo",
  doppio_movimento: "doppio movimento",
  tempo_primo: "tempo primo",
  senza_tempo: "senza tempo",
  a_tempo: "a tempo",
  piu_mosso: "piu mosso",
  meno_mosso: "meno mosso",
};

/**
 * Parse one tempo chunk: label words plus stated marks, in any
 * order after the label. Fields read as key=value or key:value
 * ("bpm=128", "unit=dotted-quarter", "meter=6/8",
 * "character=con-fuoco"); a beat-unit metronome mark states its
 * unit ("q=120", "half=60", "♩=120"); "128 bpm" and a bare
 * number state the metronome number, except a small bare number
 * directly after a known section label with no number yet,
 * which reads as that label's variant ("Verse 2 120" is verse
 * 2 at 120, and "Chorus 128" is a chorus at 128); "120-124"
 * states a tempo range; a bare marking ("allegro"), change word
 * ("rit.", "a tempo"), meter ("4/4"), feel word ("half-time"),
 * "8 bars", "32 beats", "30 seconds", and "x2" state
 * themselves. Returns null for empty text.
 */
export function parseTempoChunk(chunk: string): TempoPointObject | null {
  let text = chunk.trim().replace(/^\[(.*)\]$/, "$1").trim();
  if (text === "") return null;
  for (const [pattern, folded] of CHUNK_PHRASES) {
    text = text.replace(pattern, folded);
  }
  const object: TempoPointObject = {};
  const labelWords: string[] = [];
  const modifierWords: string[] = [];
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(/,$/, ""))
    .filter((t) => t !== "");
  const hasBpmField = tokens.some((t) => /^(bpm|tempo)\s*[=:]/i.test(t));
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const lower = token.toLowerCase();
    const field = token.match(/^([A-Za-z]+)\s*[=:]\s*(.+)$/);
    if (field) {
      const key = FIELD_KEYS[field[1].toLowerCase()];
      const unit = parseBeatUnit(field[1]);
      if (key !== undefined) {
        const raw = field[2];
        if (
          key === "beatUnit" || key === "marking" || key === "change" ||
          key === "character" || key === "feel" || key === "timeSignature"
        ) {
          (object as Record<string, unknown>)[key] =
            key === "character" ? raw.replace(/-/g, " ") : raw;
        } else if (key === "bpm") {
          const range = raw.match(
            /^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/,
          );
          if (range) {
            object.bpmMin = Number(range[1]);
            object.bpmMax = Number(range[2]);
          } else {
            const value = Number(raw);
            if (Number.isFinite(value)) object.bpm = value;
          }
        } else {
          const value = Number(raw);
          if (Number.isFinite(value)) {
            (object as Record<string, unknown>)[key] = value;
          }
        }
        continue;
      }
      if (unit !== null) {
        const value = Number(field[2]);
        if (Number.isFinite(value)) {
          object.bpm = value;
          object.beatUnit = unit;
        }
        continue;
      }
    }
    const symbolMark = token.match(/^([♩♪𝅝𝅗𝅥𝅘𝅥𝅘𝅥𝅮𝅘𝅥𝅯])\s*=\s*(\d+(?:\.\d+)?)$/);
    if (symbolMark) {
      const unit = parseBeatUnit(symbolMark[1]);
      if (unit !== null) {
        object.bpm = Number(symbolMark[2]);
        object.beatUnit = unit;
        continue;
      }
    }
    const repeat = lower.match(/^[x×](\d+)$/);
    if (repeat) {
      object.repeatCount = Number(repeat[1]);
      continue;
    }
    const range = token.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/);
    if (range && object.bpm === undefined && object.bpmMin === undefined) {
      object.bpmMin = Number(range[1]);
      object.bpmMax = Number(range[2]);
      if (tokens[i + 1]?.toLowerCase() === "bpm") i += 1;
      continue;
    }
    const length = lower.match(
      /^(\d+(?:\.\d+)?)(bars?|beats?|seconds?|secs|s)$/,
    );
    if (length) {
      const value = Number(length[1]);
      if (length[2].startsWith("bar")) object.bars = value;
      else if (length[2].startsWith("beat")) object.beats = value;
      else object.durationSeconds = value;
      continue;
    }
    if (/^\d+(?:\.\d+)?$/.test(token)) {
      const next = tokens[i + 1]?.toLowerCase();
      const value = Number(token);
      if (next === "bpm") {
        object.bpm = value;
        i += 1;
      } else if (next === "bars" || next === "bar") {
        object.bars = value;
        i += 1;
      } else if (next === "beats" || next === "beat") {
        object.beats = value;
        i += 1;
      } else if (next === "seconds" || next === "second" || next === "secs") {
        object.durationSeconds = value;
        i += 1;
      } else if (
        object.bpm === undefined &&
        object.bpmMin === undefined &&
        !hasBpmField &&
        !(
          value <= 12 &&
          labelWords.length > 0 &&
          classifySectionLabel(labelWords.join(" ")).kind !== "custom"
        )
      ) {
        object.bpm = value;
      } else {
        labelWords.push(token);
      }
      continue;
    }
    if (/^\d+\/\d+$/.test(token) && parseTimeSignature(token) !== null) {
      object.timeSignature = token;
      continue;
    }
    if (PHRASE_CHANGE[lower] !== undefined && object.change === undefined) {
      object.change = PHRASE_CHANGE[lower];
      continue;
    }
    if (lower === "half-time" || lower === "double-time") {
      object.feel = lower;
      continue;
    }
    if (parseTempoChange(token) !== null && object.change === undefined) {
      object.change = token;
      continue;
    }
    if (MARKING_ENTRY[lower] !== undefined && object.marking === undefined) {
      object.marking = token;
      continue;
    }
    if (
      MARKING_MODIFIERS.has(lower) ||
      lower === "ma_non_troppo" || lower === "con_moto" ||
      lower === "con_fuoco" || lower === "con_brio"
    ) {
      modifierWords.push(token.replace(/_/g, " "));
      continue;
    }
    const unit = parseBeatUnit(token);
    if (unit !== null && object.beatUnit === undefined) {
      object.beatUnit = unit;
      continue;
    }
    labelWords.push(token);
  }
  if (modifierWords.length > 0) {
    if (object.marking !== undefined) {
      object.marking = `${object.marking} ${modifierWords.join(" ")}`;
    } else if (object.character === undefined) {
      object.character = modifierWords.join(" ");
    } else {
      labelWords.push(...modifierWords);
    }
  }
  if (labelWords.length > 0) object.label = labelWords.join(" ");
  return object;
}

/**
 * Parse tempo text into point inputs. Newlines and semicolons
 * separate points ("Intro 92 bpm; Chorus 128 bpm allegro"). A
 * single line of bare numbers or bare markings states one point
 * per token ("92 104 128 104", "andante allegro andante").
 */
export function parseTempoText(text: string): TempoPointObject[] {
  const chunks = text
    .split(/[\n;]+/)
    .map((c) => c.trim())
    .filter((c) => c !== "");
  if (chunks.length === 1) {
    const tokens = chunks[0].split(/\s+/).filter((t) => t !== "");
    const bare = tokens.every(
      (t) =>
        /^\d+(?:\.\d+)?$/.test(t) || MARKING_ENTRY[t.toLowerCase()] !== undefined,
    );
    if (bare && tokens.length > 1) {
      return tokens.map((t) =>
        /^\d/.test(t) ? { bpm: Number(t) } : { marking: t },
      );
    }
  }
  const inputs: TempoPointObject[] = [];
  for (const chunk of chunks) {
    const parsed = parseTempoChunk(chunk);
    if (parsed) inputs.push(parsed);
  }
  return inputs;
}

/**
 * Read tempo points out of a lyric document: header lines —
 * "[Verse 1]", "# Chorus", "**Bridge**", a known label with a
 * colon ("Verse 2:"), or a bare known label in capitals
 * ("CHORUS") — start points, and lines under each are scanned
 * for stated marks only: a field line ("bpm=120 unit=quarter"),
 * a bare mark line ("allegro", "rit.", "128 bpm", "q=132"), or
 * a bracketed mark inside a line ("[128 bpm]"). Lyric wording
 * itself states nothing and is not kept. Marks before the first
 * header form one unlabeled opening point; a document with no
 * headers and no marks states no points.
 */
export function parseTempoDocument(text: string): TempoPointObject[] {
  const points: TempoPointObject[] = [];
  let current: TempoPointObject | null = null;
  const ensure = (): TempoPointObject => {
    if (current === null) {
      current = { label: "(unlabeled opening)", kind: "unlabeled" };
      points.push(current);
    }
    return current;
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    const header = documentHeader(line);
    if (header !== null) {
      current = { label: header };
      points.push(current);
      continue;
    }
    const marks = marksInLine(line);
    if (marks === null) continue;
    const point = ensure();
    for (const [key, value] of Object.entries(marks)) {
      if ((point as Record<string, unknown>)[key] === undefined) {
        (point as Record<string, unknown>)[key] = value;
      }
    }
  }
  return points;
}

function documentHeader(line: string): string | null {
  const bracket = line.match(/^\[([^[\]=:]+)\]$/);
  if (bracket) return bracket[1].trim();
  const hash = line.match(/^#{1,6}\s+(.+)$/);
  if (hash) return hash[1].trim();
  const bold = line.match(/^\*\*(.+?)\*\*:?$/);
  if (bold) return bold[1].trim();
  const colon = line.match(/^([A-Za-z][A-Za-z' -]*\d*):$/);
  if (colon && classifySectionLabel(colon[1]).kind !== "custom") {
    return colon[1].trim();
  }
  if (
    line.length <= 40 &&
    line === line.toUpperCase() &&
    /[A-Z]/.test(line) &&
    classifySectionLabel(line).kind !== "custom"
  ) {
    return line;
  }
  return null;
}

/** Stated marks on one document line, or null where it states none. */
function marksInLine(line: string): TempoPointObject | null {
  const bracketed = [...line.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const candidates = bracketed.length > 0 ? bracketed : [line];
  let found: TempoPointObject | null = null;
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    const isFieldLine =
      /^([A-Za-z♩♪]+)\s*[=:]\s*\S+(\s+[A-Za-z]+\s*[=:]\s*\S+)*$/.test(trimmed);
    const isBareMark =
      parseTempoMarking(trimmed) !== null ||
      parseTempoChange(trimmed) !== null ||
      /^\d+(?:\.\d+)?\s*bpm$/i.test(trimmed) ||
      /^\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?\s*bpm$/i.test(trimmed);
    if (!isFieldLine && !isBareMark) continue;
    const parsed = parseTempoChunk(trimmed);
    if (parsed === null) continue;
    delete parsed.label;
    if (Object.keys(parsed).length === 0) continue;
    found = { ...(found ?? {}), ...parsed };
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Normalized points                                                   */
/* ------------------------------------------------------------------ */

export interface TempoPoint {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written; "(unlabeled)" where none was stated. */
  label: string;
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label" | "none";
  variant: number | null;
  /** Stated metronome number, counting `beatUnit`; null if unstated. */
  bpm: number | null;
  /** Stated tempo range ends, counting `beatUnit`. */
  bpmMin: number | null;
  bpmMax: number | null;
  /**
   * Midpoint of a stated range. Derived, labeled as such: the
   * range is what was stated, and no arc reads the midpoint as
   * a stated number.
   */
  rangeMidpoint: number | null;
  /** Beat unit the number counts; null where unknown. */
  beatUnit: BeatUnit | null;
  beatUnitSource: "stated" | "assumed" | null;
  /** The stated number in quarter-notes per minute, where known. */
  quarterNoteBpm: number | null;
  /** Sustained marking as normalized, e.g. "allegro". */
  marking: string | null;
  /** Table step of the marking (larghissimo 0 … prestissimo 14). */
  markingStep: number | null;
  markingModifiers: string[];
  markingVerbatim: string | null;
  /**
   * Where the stated number sits against the marking's
   * conventional printed range, where both are stated.
   */
  markingRelation: MarkingRangeRelation | null;
  /** Normalized change-word id, e.g. "ritardando", "a-tempo". */
  change: string | null;
  changeCategory: TempoChangeCategory | null;
  changeVerbatim: string | null;
  /** Character words verbatim; counted, never converted. */
  character: string | null;
  /** Feel word verbatim; counted, never converted. */
  feel: string | null;
  timeSignature: TimeSignature | null;
  timeSignatureText: string | null;
  bars: number | null;
  /** Stated length in beats, counting `beatUnit` beats. */
  beats: number | null;
  /**
   * Beats in the point where stated directly, or bars times the
   * meter's numerator where both are stated; the source says
   * which. Beats here count meter beats, as the metronome's
   * convention counts denominator beats in a stated meter.
   */
  beatsInPoint: number | null;
  beatsSource: "stated" | "bars-and-meter" | null;
  /** Stated length in seconds, as written. */
  statedDurationSeconds: number | null;
  /**
   * Seconds the stated length lasts at the stated number, where
   * both are stated. A range states no single number, so a
   * range point's computed duration is null.
   */
  computedDurationSeconds: number | null;
  /**
   * The duration the reading carries: the computed one where it
   * exists, else the stated one; the source says which, and
   * where both exist their difference is kept beside it.
   */
  durationSeconds: number | null;
  durationSource: "computed" | "stated" | null;
  /** Stated minus computed duration, where both exist. */
  durationDifferenceSeconds: number | null;
  secondsPerBeat: number | null;
  /** Seconds one bar lasts; needs a stated meter and number. */
  secondsPerBar: number | null;
  /**
   * Start of this written point in seconds from the opening,
   * counting stated repeats of earlier points, where every
   * earlier duration is known; null past the first gap.
   */
  startSecond: number | null;
  /** Total plays as written; 1 when no repeat was stated. */
  repeatCount: number;
}

export interface UnreadTempoInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  points: TempoPoint[];
  unread: UnreadTempoInput[];
  assumptions: string[];
  truncated: boolean;
  requestedPoints: number;
}

function labelKeyOf(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ").replace(/[:.]+$/, "");
}

function renderGiven(input: TempoInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  return input.label ?? input.kind ?? "(empty object)";
}

function normalize(
  input: readonly TempoInput[] | string,
  unstatedBeatUnit: BeatUnit | null,
): Normalized {
  const given: readonly TempoInput[] =
    typeof input === "string" ? parseTempoText(input) : input;
  const requestedPoints = given.length;
  const truncated = requestedPoints > MAX_TEMPO_POINTS;
  const read = truncated ? given.slice(0, MAX_TEMPO_POINTS) : given;
  const points: TempoPoint[] = [];
  const unread: UnreadTempoInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_TEMPO_POINTS} points was counted, not read; ` +
        "the reading is capped there.",
    );
  }
  const unusable = new Map<string, number>();
  const noteUnusable = (field: string) => {
    unusable.set(field, (unusable.get(field) ?? 0) + 1);
  };
  const positive = (value: number | undefined, field: string): number | null => {
    if (value === undefined) return null;
    if (isPositive(value)) return value;
    noteUnusable(field);
    return null;
  };

  read.forEach((entry, index) => {
    let object: TempoPointObject | null;
    if (typeof entry === "string") {
      object = parseTempoChunk(entry);
      if (object === null) {
        unread.push({
          index, given: entry,
          reason: "an empty chunk states no point",
        });
        return;
      }
    } else if (typeof entry === "number") {
      if (!isPositive(entry)) {
        unread.push({
          index, given: String(entry),
          reason: "a bare metronome number must be a positive finite number",
        });
        return;
      }
      object = { bpm: entry };
    } else if (entry !== null && typeof entry === "object") {
      object = entry;
    } else {
      unread.push({
        index, given: String(entry),
        reason: "a point is an object, a text chunk, or a bare number",
      });
      return;
    }

    const statedLabel = (object.label ?? "").trim();
    const hasMark =
      object.bpm !== undefined ||
      object.bpmMin !== undefined ||
      object.bpmMax !== undefined ||
      object.marking !== undefined ||
      object.change !== undefined ||
      object.character !== undefined ||
      object.feel !== undefined ||
      object.beatUnit !== undefined ||
      object.timeSignature !== undefined;
    if (statedLabel === "" && object.kind === undefined && !hasMark) {
      unread.push({
        index, given: renderGiven(entry),
        reason: "no label and no stated mark for this point",
      });
      return;
    }
    const label = statedLabel === "" ? "(unlabeled)" : statedLabel;
    const classified = classifySectionLabel(label);
    let kind: SectionKindName = classified.kind;
    let kindSource: TempoPoint["kindSource"] =
      statedLabel === "" ? "none" : "label";
    if (statedLabel === "") kind = "unlabeled";
    if (object.kind !== undefined) {
      const statedKind = classifySectionLabel(object.kind);
      kind =
        object.kind.trim().toLowerCase() === "unlabeled"
          ? "unlabeled"
          : statedKind.kind;
      kindSource = "stated";
    }

    const bpm = positive(object.bpm, "bpm");
    let bpmMin = positive(object.bpmMin, "bpmMin");
    let bpmMax = positive(object.bpmMax, "bpmMax");
    if ((bpmMin === null) !== (bpmMax === null)) {
      noteUnusable("tempo range (a range states both ends)");
      bpmMin = null;
      bpmMax = null;
    }
    if (bpmMin !== null && bpmMax !== null && bpmMax < bpmMin) {
      assumptions.push(
        `Point ${index + 1} states its tempo range high end first; ` +
          "the ends are read low to high as written numbers.",
      );
      [bpmMin, bpmMax] = [bpmMax, bpmMin];
    }
    const rangeMidpoint =
      bpmMin !== null && bpmMax !== null
        ? round4((bpmMin + bpmMax) / 2)
        : null;

    let beatUnit: BeatUnit | null = null;
    let beatUnitSource: TempoPoint["beatUnitSource"] = null;
    if (object.beatUnit !== undefined) {
      beatUnit = parseBeatUnit(object.beatUnit);
      if (beatUnit === null) {
        noteUnusable(
          `beatUnit ("${object.beatUnit}" is not a beat unit read here)`,
        );
      } else {
        beatUnitSource = "stated";
      }
    }
    if (
      beatUnit === null &&
      unstatedBeatUnit !== null &&
      (bpm !== null || bpmMin !== null)
    ) {
      beatUnit = unstatedBeatUnit;
      beatUnitSource = "assumed";
    }
    const quarterNoteBpm =
      bpm !== null && beatUnit !== null
        ? quarterNoteBpmOf(bpm, beatUnit)
        : null;

    let marking: string | null = null;
    let markingStep: number | null = null;
    let markingModifiers: string[] = [];
    let markingVerbatim: string | null = null;
    if (object.marking !== undefined) {
      const parsed = parseTempoMarking(object.marking);
      if (parsed) {
        marking = parsed.marking;
        markingStep = parsed.step;
        markingModifiers = parsed.modifiers;
        markingVerbatim = parsed.verbatim;
      } else {
        noteUnusable(
          `marking ("${object.marking}" is not a sustained marking in the table)`,
        );
      }
    }
    const markingRelation =
      marking !== null && quarterNoteBpm !== null
        ? markingRangeRelation(marking, quarterNoteBpm)
        : null;

    let change: string | null = null;
    let changeCategory: TempoChangeCategory | null = null;
    let changeVerbatim: string | null = null;
    if (object.change !== undefined) {
      const parsed = parseTempoChange(object.change);
      if (parsed) {
        change = parsed.id;
        changeCategory = parsed.category;
        changeVerbatim = parsed.verbatim;
      } else {
        noteUnusable(
          `change ("${object.change}" is not a change word read here)`,
        );
      }
    }

    const character =
      object.character !== undefined && object.character.trim() !== ""
        ? object.character.trim()
        : null;
    if (object.character !== undefined && character === null) {
      noteUnusable("character");
    }
    const feel =
      object.feel !== undefined && object.feel.trim() !== ""
        ? object.feel.trim()
        : null;
    if (object.feel !== undefined && feel === null) noteUnusable("feel");

    let timeSignature: TimeSignature | null = null;
    if (object.timeSignature !== undefined) {
      if (typeof object.timeSignature === "string") {
        timeSignature = parseTimeSignature(object.timeSignature);
        if (timeSignature === null) {
          noteUnusable(
            `timeSignature ("${object.timeSignature}" could not be read as a meter)`,
          );
        }
      } else {
        timeSignature = normalizeTimeSignature(object.timeSignature);
        if (
          timeSignature.numerator !== object.timeSignature.numerator ||
          timeSignature.denominator !== object.timeSignature.denominator
        ) {
          assumptions.push(
            `Point ${index + 1} states meter ` +
              `${object.timeSignature.numerator}/${object.timeSignature.denominator}, ` +
              `read as ${formatTimeSignature(timeSignature)} to keep the meter usable.`,
          );
        }
      }
    }

    const bars = positive(object.bars, "bars");
    const beats = positive(object.beats, "beats");
    const statedDurationSeconds = positive(
      object.durationSeconds,
      "durationSeconds",
    );
    let beatsInPoint: number | null = beats;
    let beatsSource: TempoPoint["beatsSource"] =
      beats === null ? null : "stated";
    if (beatsInPoint === null && bars !== null && timeSignature !== null) {
      beatsInPoint = round4(bars * timeSignature.numerator);
      beatsSource = "bars-and-meter";
    }
    const computedDurationSeconds =
      beatsInPoint !== null && bpm !== null
        ? durationSecondsForBeats(beatsInPoint, bpm)
        : null;
    const durationSeconds = computedDurationSeconds ?? statedDurationSeconds;
    const durationSource: TempoPoint["durationSource"] =
      computedDurationSeconds !== null
        ? "computed"
        : statedDurationSeconds !== null
          ? "stated"
          : null;
    const durationDifferenceSeconds =
      computedDurationSeconds !== null && statedDurationSeconds !== null
        ? round4(statedDurationSeconds - computedDurationSeconds)
        : null;

    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_TEMPO_POINTS
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }

    points.push({
      index,
      label,
      labelKey: labelKeyOf(label),
      kind,
      kindSource,
      variant: classified.variant,
      bpm,
      bpmMin,
      bpmMax,
      rangeMidpoint,
      beatUnit,
      beatUnitSource,
      quarterNoteBpm,
      marking,
      markingStep,
      markingModifiers,
      markingVerbatim,
      markingRelation,
      change,
      changeCategory,
      changeVerbatim,
      character,
      feel,
      timeSignature,
      timeSignatureText:
        timeSignature === null ? null : formatTimeSignature(timeSignature),
      bars,
      beats,
      beatsInPoint,
      beatsSource,
      statedDurationSeconds,
      computedDurationSeconds,
      durationSeconds,
      durationSource,
      durationDifferenceSeconds,
      secondsPerBeat: bpm === null ? null : secondsPerBeatAt(bpm),
      secondsPerBar:
        bpm !== null && timeSignature !== null
          ? round4((60 / bpm) * timeSignature.numerator)
          : null,
      startSecond: null,
      repeatCount,
    });
  });

  // Cumulative starts, counting stated repeats of earlier points.
  let cursor: number | null = 0;
  for (const point of points) {
    point.startSecond = cursor === null ? null : round4(cursor);
    if (cursor !== null) {
      cursor =
        point.durationSeconds === null
          ? null
          : cursor + point.durationSeconds * point.repeatCount;
    }
  }

  for (const [field, count] of unusable) {
    assumptions.push(
      `${count} stated ${field} value${count === 1 ? " was" : "s were"} ` +
        "not usable as written and read as unstated.",
    );
  }
  if (unread.length > 0) {
    assumptions.push(
      `${unread.length} input${unread.length === 1 ? " is" : "s are"} ` +
        "listed unread with reasons, never dropped quietly.",
    );
  }
  return { points, unread, assumptions, truncated, requestedPoints };
}

/* ------------------------------------------------------------------ */
/* Arcs                                                                */
/* ------------------------------------------------------------------ */

export type TempoChannel = "bpm" | "quarterNoteBpm" | "markingStep";

export const TEMPO_CHANNELS: readonly TempoChannel[] = [
  "bpm",
  "quarterNoteBpm",
  "markingStep",
];

export type TempoShape =
  | "none"
  | "single"
  | "static"
  | "rising"
  | "falling"
  | "arch"
  | "valley"
  | "undulating";

/**
 * Shape of a stated sequence under exact definitions: static
 * where every value matches, rising/falling where every step
 * moves one way (flat steps allowed beside moving ones), arch
 * where direction changes once from rising to falling, valley
 * the reverse, undulating where it changes more than once.
 */
export function shapeOfTempoValues(values: readonly number[]): TempoShape {
  if (values.length === 0) return "none";
  if (values.length === 1) return "single";
  const directions: number[] = [];
  for (let i = 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta !== 0) directions.push(Math.sign(delta));
  }
  if (directions.length === 0) return "static";
  let changes = 0;
  for (let i = 1; i < directions.length; i += 1) {
    if (directions[i] !== directions[i - 1]) changes += 1;
  }
  if (changes === 0) return directions[0] > 0 ? "rising" : "falling";
  if (changes === 1) return directions[0] > 0 ? "arch" : "valley";
  return "undulating";
}

export type StepDirection = "rising" | "falling" | "same";

export interface TempoStep {
  /** Point indexes the step runs between, in the written order. */
  fromPoint: number;
  toPoint: number;
  fromLabel: string;
  toLabel: string;
  from: number;
  to: number;
  delta: number;
  direction: StepDirection;
  /** |delta| as a share of the observed range; null at range 0. */
  shareOfObservedRange: number | null;
  /**
   * Ratio reading of the step for the numeric channels; null on
   * the marking-step channel, where a step is one marking to the
   * next and a ratio of table positions states nothing.
   */
  ratio: TempoRatio | null;
  /**
   * Named relation where the ratio sits within tolerance of
   * doubling, halving, or the same tempo; else null.
   */
  relation: "double" | "half" | "same" | null;
}

export interface TempoTurningPoint {
  point: number;
  label: string;
  value: number;
  kind: "peak" | "valley";
  /** Consecutive points holding this value at the turn. */
  plateauPoints: number;
  /** Value change from the previous stated value to this one. */
  changeFromPrevious: number;
}

export interface TempoPlateau {
  fromPoint: number;
  toPoint: number;
  value: number;
  length: number;
}

export interface LengthWeightedTempo {
  unit: "bars" | "beats" | "seconds";
  pointsStatingBoth: number;
  /** Length summed over points stating both value and length. */
  knownLength: number;
  /** Length over every point; null where any point leaves it unstated. */
  totalLength: number | null;
  /**
   * Length-weighted mean, only where every point states both
   * the value and this length; null otherwise. For seconds this
   * weights each tempo by how long it lasts; the effective
   * tempo (total beats over total time) is reported separately
   * in the duration reading.
   */
  mean: number | null;
  /** Sum of value times length over the known part. */
  knownArea: number;
}

export interface TempoArc {
  channel: TempoChannel;
  /** Value per written point; null where unstated. */
  values: (number | null)[];
  stated: number;
  complete: boolean;
  shape: TempoShape;
  min: number | null;
  max: number | null;
  range: number | null;
  mean: number | null;
  median: number | null;
  /**
   * Geometric mean of the stated values: the single tempo whose
   * doublings and halvings balance the stated ones. Null on the
   * marking-step channel and where nothing is stated.
   */
  geometricMean: number | null;
  /** Population standard deviation of the stated values. */
  spread: number | null;
  /** Last stated value minus the first. */
  net: number | null;
  /** Sum of |step deltas| over the stated sequence. */
  travel: number | null;
  directions: { rising: number; falling: number; same: number };
  directionChanges: number;
  /** Every step reverses the previous step's direction. */
  alternatingSteps: boolean;
  steps: TempoStep[];
  stepCount: number;
  stepsTruncated: boolean;
  largestRise: number | null;
  largestFall: number | null;
  /** Steps at the largest |delta|, all of them, listed capped. */
  largestSteps: TempoStep[];
  turningPoints: TempoTurningPoint[];
  plateaus: TempoPlateau[];
  longestPlateau: number;
  peakPoints: number[];
  valleyPoints: number[];
  /** Position of the first peak across the stated sequence, 0..1. */
  peakPosition: number | null;
  peakZone: "opening" | "middle" | "close" | null;
  halves: {
    firstMean: number | null;
    secondMean: number | null;
    difference: number | null;
    firstStated: number;
    secondStated: number;
  };
  lengthWeighted: LengthWeightedTempo[];
  /** Peak placement by cumulative stated length, per unit. */
  peakLengthPosition: {
    bars: number | null;
    beats: number | null;
    seconds: number | null;
  };
}

function channelValue(point: TempoPoint, channel: TempoChannel): number | null {
  if (channel === "bpm") return point.bpm;
  if (channel === "quarterNoteBpm") return point.quarterNoteBpm;
  return point.markingStep;
}

function medianOf(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildArc(
  points: readonly TempoPoint[],
  channel: TempoChannel,
  ratioTolerance: number,
): TempoArc {
  const values = points.map((point) => channelValue(point, channel));
  const statedIndexes = values
    .map((value, i) => (value === null ? -1 : i))
    .filter((i) => i >= 0);
  const statedValues = statedIndexes.map((i) => values[i] as number);
  const stated = statedValues.length;
  const min = stated === 0 ? null : Math.min(...statedValues);
  const max = stated === 0 ? null : Math.max(...statedValues);
  const range = min === null || max === null ? null : round4(max - min);
  const mean =
    stated === 0
      ? null
      : round4(statedValues.reduce((s, v) => s + v, 0) / stated);
  const median =
    stated === 0
      ? null
      : round4(medianOf([...statedValues].sort((a, b) => a - b)));
  const geometricMean =
    stated === 0 || channel === "markingStep"
      ? null
      : round4(
          Math.exp(
            statedValues.reduce((s, v) => s + Math.log(v), 0) / stated,
          ),
        );
  const spread =
    stated === 0 || mean === null
      ? null
      : round4(
          Math.sqrt(
            statedValues.reduce((s, v) => s + (v - mean) ** 2, 0) / stated,
          ),
        );

  const steps: TempoStep[] = [];
  const directions = { rising: 0, falling: 0, same: 0 };
  let travel = 0;
  for (let k = 1; k < statedIndexes.length; k += 1) {
    const fromPoint = statedIndexes[k - 1];
    const toPoint = statedIndexes[k];
    const from = values[fromPoint] as number;
    const to = values[toPoint] as number;
    const delta = round4(to - from);
    const direction: StepDirection =
      delta > 0 ? "rising" : delta < 0 ? "falling" : "same";
    directions[direction] += 1;
    travel += Math.abs(delta);
    const ratio =
      channel === "markingStep" ? null : tempoRatio(from, to, ratioTolerance);
    let relation: TempoStep["relation"] = null;
    if (ratio !== null) {
      if (Math.abs(ratio.ratio - 2) / 2 <= ratioTolerance) relation = "double";
      else if (Math.abs(ratio.ratio - 0.5) / 0.5 <= ratioTolerance) {
        relation = "half";
      } else if (Math.abs(ratio.ratio - 1) <= ratioTolerance) relation = "same";
    }
    steps.push({
      fromPoint,
      toPoint,
      fromLabel: points[fromPoint].label,
      toLabel: points[toPoint].label,
      from,
      to,
      delta,
      direction,
      shareOfObservedRange:
        range === null || range === 0
          ? null
          : round4(Math.abs(delta) / range),
      ratio,
      relation,
    });
  }
  const moving = steps.filter((s) => s.direction !== "same");
  let directionChanges = 0;
  for (let i = 1; i < moving.length; i += 1) {
    if (moving[i].direction !== moving[i - 1].direction) {
      directionChanges += 1;
    }
  }
  const alternatingSteps =
    steps.length >= 2 &&
    steps.every(
      (step, i) =>
        step.direction !== "same" &&
        (i === 0 || step.direction !== steps[i - 1].direction),
    );
  const largestAbs =
    steps.length === 0
      ? null
      : Math.max(...steps.map((s) => Math.abs(s.delta)));
  const largestSteps =
    largestAbs === null
      ? []
      : steps
          .filter((s) => Math.abs(s.delta) === largestAbs)
          .slice(0, MAX_TEMPO_STEPS_LISTED);

  const plateaus: TempoPlateau[] = [];
  for (let k = 0; k < statedIndexes.length; ) {
    let end = k;
    while (
      end + 1 < statedIndexes.length &&
      statedValues[end + 1] === statedValues[k] &&
      statedIndexes[end + 1] === statedIndexes[end] + 1
    ) {
      end += 1;
    }
    if (end > k) {
      plateaus.push({
        fromPoint: statedIndexes[k],
        toPoint: statedIndexes[end],
        value: statedValues[k],
        length: end - k + 1,
      });
    }
    k = end + 1;
  }

  const turningPoints: TempoTurningPoint[] = [];
  for (let k = 1; k + 1 < statedValues.length; k += 1) {
    const prev = statedValues[k - 1];
    const value = statedValues[k];
    const next = statedValues[k + 1];
    const isPeak = value >= prev && value > next && value > prev;
    const isValley = value <= prev && value < next && value < prev;
    // A plateau turn is reported once, at its first point.
    const plateauTurn =
      value === prev &&
      ((value > next && statedValues[k - 2] !== undefined &&
        statedValues[k - 2] < value) ||
        (value < next && statedValues[k - 2] !== undefined &&
          statedValues[k - 2] > value));
    if (plateauTurn) continue;
    if (!isPeak && !isValley) continue;
    let plateauPoints = 1;
    while (
      k + plateauPoints < statedValues.length &&
      statedValues[k + plateauPoints] === value
    ) {
      plateauPoints += 1;
    }
    turningPoints.push({
      point: statedIndexes[k],
      label: points[statedIndexes[k]].label,
      value,
      kind: isPeak ? "peak" : "valley",
      plateauPoints,
      changeFromPrevious: round4(value - prev),
    });
  }

  const peakPoints =
    max === null
      ? []
      : statedIndexes.filter((i) => values[i] === max);
  const valleyPoints =
    min === null
      ? []
      : statedIndexes.filter((i) => values[i] === min);
  const firstPeakStatedIndex =
    peakPoints.length === 0
      ? -1
      : statedIndexes.indexOf(peakPoints[0]);
  const peakPosition =
    stated <= 1 || firstPeakStatedIndex < 0
      ? stated === 1
        ? 0
        : null
      : round4(firstPeakStatedIndex / (stated - 1));
  const peakZone: TempoArc["peakZone"] =
    peakPosition === null
      ? null
      : peakPosition < 1 / 3
        ? "opening"
        : peakPosition > 2 / 3
          ? "close"
          : "middle";

  const halfAt = Math.floor(stated / 2);
  const firstHalf = statedValues.slice(0, halfAt);
  const secondHalf = statedValues.slice(halfAt);
  const meanOf = (list: readonly number[]): number | null =>
    list.length === 0
      ? null
      : round4(list.reduce((s, v) => s + v, 0) / list.length);
  const firstMean = meanOf(firstHalf);
  const secondMean = meanOf(secondHalf);

  const lengthOf = (
    point: TempoPoint,
    unit: LengthWeightedTempo["unit"],
  ): number | null =>
    unit === "bars"
      ? point.bars
      : unit === "beats"
        ? point.beatsInPoint
        : point.durationSeconds;
  const lengthWeighted: LengthWeightedTempo[] = (
    ["bars", "beats", "seconds"] as const
  ).map((unit) => {
    let pointsStatingBoth = 0;
    let knownLength = 0;
    let knownArea = 0;
    let everyPoint = points.length > 0;
    let totalLength = 0;
    points.forEach((point, i) => {
      const length = lengthOf(point, unit);
      if (length === null) everyPoint = false;
      else totalLength += length;
      const value = values[i];
      if (value !== null && length !== null) {
        pointsStatingBoth += 1;
        knownLength += length;
        knownArea += value * length;
      } else {
        everyPoint = false;
      }
    });
    return {
      unit,
      pointsStatingBoth,
      knownLength: round4(knownLength),
      totalLength: points.every((p) => lengthOf(p, unit) !== null)
        ? round4(totalLength)
        : null,
      mean:
        everyPoint && knownLength > 0
          ? round4(knownArea / knownLength)
          : null,
      knownArea: round4(knownArea),
    };
  });

  const peakLengthPosition = {
    bars: null as number | null,
    beats: null as number | null,
    seconds: null as number | null,
  };
  if (peakPoints.length > 0) {
    for (const unit of ["bars", "beats", "seconds"] as const) {
      if (points.every((p) => lengthOf(p, unit) !== null)) {
        const total = points.reduce(
          (s, p) => s + (lengthOf(p, unit) as number),
          0,
        );
        const before = points
          .slice(0, peakPoints[0])
          .reduce((s, p) => s + (lengthOf(p, unit) as number), 0);
        peakLengthPosition[unit] =
          total > 0 ? round4(before / total) : null;
      }
    }
  }

  return {
    channel,
    values,
    stated,
    complete: points.length > 0 && stated === points.length,
    shape: shapeOfTempoValues(statedValues),
    min,
    max,
    range,
    mean,
    median,
    geometricMean,
    spread,
    net: stated < 2 ? null : round4(statedValues[stated - 1] - statedValues[0]),
    travel: stated < 2 ? null : round4(travel),
    directions,
    directionChanges,
    alternatingSteps,
    steps: steps.slice(0, MAX_TEMPO_STEPS_LISTED),
    stepCount: steps.length,
    stepsTruncated: steps.length > MAX_TEMPO_STEPS_LISTED,
    largestRise:
      moving.some((s) => s.delta > 0)
        ? Math.max(...steps.map((s) => s.delta))
        : null,
    largestFall:
      moving.some((s) => s.delta < 0)
        ? Math.min(...steps.map((s) => s.delta))
        : null,
    largestSteps,
    turningPoints,
    plateaus,
    longestPlateau:
      plateaus.length === 0
        ? stated === 0
          ? 0
          : 1
        : Math.max(...plateaus.map((p) => p.length)),
    peakPoints,
    valleyPoints,
    peakPosition,
    peakZone,
    halves: {
      firstMean,
      secondMean,
      difference:
        firstMean === null || secondMean === null
          ? null
          : round4(secondMean - firstMean),
      firstStated: firstHalf.length,
      secondStated: secondHalf.length,
    },
    lengthWeighted,
    peakLengthPosition,
  };
}

/* ------------------------------------------------------------------ */
/* Markings, change words, units, meters                               */
/* ------------------------------------------------------------------ */

export interface MarkingUse {
  marking: string;
  step: number;
  count: number;
  share: number;
  /** Conventional printed range from the table, for checking. */
  bpmMin: number | null;
  bpmMax: number | null;
  /** Stated quarter-note numbers written beside this marking. */
  statedQuarterNoteBpms: number[];
  belowRange: number;
  insideRange: number;
  aboveRange: number;
}

export interface MarkingTransition {
  from: string;
  to: string;
  count: number;
}

export interface MarkingReading {
  statingPoints: number;
  markingUse: MarkingUse[];
  transitions: MarkingTransition[];
  /** Points stating both a marking and a usable number. */
  pairedPoints: number;
  belowRange: number;
  insideRange: number;
  aboveRange: number;
}

function buildMarkings(points: readonly TempoPoint[]): MarkingReading {
  const stating = points.filter((p) => p.marking !== null);
  const byMarking = new Map<string, MarkingUse>();
  for (const point of stating) {
    const marking = point.marking as string;
    const entry = MARKING_ENTRY[marking];
    let use = byMarking.get(marking);
    if (use === undefined) {
      use = {
        marking,
        step: entry.step,
        count: 0,
        share: 0,
        bpmMin: entry.bpmMin,
        bpmMax: entry.bpmMax,
        statedQuarterNoteBpms: [],
        belowRange: 0,
        insideRange: 0,
        aboveRange: 0,
      };
      byMarking.set(marking, use);
    }
    use.count += 1;
    if (point.quarterNoteBpm !== null) {
      use.statedQuarterNoteBpms.push(point.quarterNoteBpm);
    }
    if (point.markingRelation === "below") use.belowRange += 1;
    else if (point.markingRelation === "inside") use.insideRange += 1;
    else if (point.markingRelation === "above") use.aboveRange += 1;
  }
  const markingUse = [...byMarking.values()].sort((a, b) => a.step - b.step);
  for (const use of markingUse) {
    use.share = stating.length === 0 ? 0 : round4(use.count / stating.length);
  }
  const transitionCounts = new Map<string, MarkingTransition>();
  for (let i = 1; i < stating.length; i += 1) {
    const from = stating[i - 1].marking as string;
    const to = stating[i].marking as string;
    const key = `${from}→${to}`;
    const existing = transitionCounts.get(key);
    if (existing) existing.count += 1;
    else transitionCounts.set(key, { from, to, count: 1 });
  }
  const transitions = [...transitionCounts.values()].sort(
    (a, b) =>
      MARKING_ENTRY[a.from].step - MARKING_ENTRY[b.from].step ||
      MARKING_ENTRY[a.to].step - MARKING_ENTRY[b.to].step,
  );
  return {
    statingPoints: stating.length,
    markingUse,
    transitions,
    pairedPoints: stating.filter((p) => p.markingRelation !== null).length,
    belowRange: markingUse.reduce((s, u) => s + u.belowRange, 0),
    insideRange: markingUse.reduce((s, u) => s + u.insideRange, 0),
    aboveRange: markingUse.reduce((s, u) => s + u.aboveRange, 0),
  };
}

export interface ChangeOutcome {
  /** Change points whose next stated number could be read. */
  read: number;
  higher: number;
  lower: number;
  same: number;
  /** Change points with no stated number to compare against. */
  unread: number;
}

export interface ChangeUse {
  id: string;
  category: TempoChangeCategory;
  count: number;
  share: number;
}

export interface ChangeReading {
  statingPoints: number;
  uses: ChangeUse[];
  byCategory: Record<TempoChangeCategory, number>;
  /**
   * What the next stated quarter-note number does after a
   * speeding or slowing word, against the last stated number at
   * or before the word. The word states the direction; the
   * counts come from the stated numbers only.
   */
  afterSpeeding: ChangeOutcome;
  afterSlowing: ChangeOutcome;
  /**
   * Return words (a tempo, tempo primo, istesso tempo) whose
   * point states a number matching the opening stated number,
   * matching some earlier stated number, or matching neither.
   */
  returns: {
    read: number;
    matchesOpening: number;
    matchesEarlier: number;
    matchesNeither: number;
    unread: number;
  };
}

function buildChanges(points: readonly TempoPoint[]): ChangeReading {
  const stating = points.filter((p) => p.change !== null);
  const useCounts = new Map<string, ChangeUse>();
  const byCategory: Record<TempoChangeCategory, number> = {
    speeding: 0, slowing: 0, return: 0, flexible: 0,
  };
  for (const point of stating) {
    const id = point.change as string;
    const category = point.changeCategory as TempoChangeCategory;
    byCategory[category] += 1;
    const existing = useCounts.get(id);
    if (existing) existing.count += 1;
    else useCounts.set(id, { id, category, count: 1, share: 0 });
  }
  const uses = [...useCounts.values()].sort(
    (a, b) => b.count - a.count || a.id.localeCompare(b.id),
  );
  for (const use of uses) {
    use.share = stating.length === 0 ? 0 : round4(use.count / stating.length);
  }

  const outcome = (category: TempoChangeCategory): ChangeOutcome => {
    const result: ChangeOutcome = {
      read: 0, higher: 0, lower: 0, same: 0, unread: 0,
    };
    points.forEach((point, i) => {
      if (point.changeCategory !== category) return;
      // Baseline: the number at the word's own point, else the
      // last stated number before it. Outcome: the next stated
      // number after the word's point.
      let baseline = point.quarterNoteBpm;
      for (let j = i - 1; baseline === null && j >= 0; j -= 1) {
        baseline = points[j].quarterNoteBpm;
      }
      let next: number | null = null;
      for (let j = i + 1; next === null && j < points.length; j += 1) {
        next = points[j].quarterNoteBpm;
      }
      if (baseline === null || next === null) {
        result.unread += 1;
        return;
      }
      result.read += 1;
      if (next > baseline) result.higher += 1;
      else if (next < baseline) result.lower += 1;
      else result.same += 1;
    });
    return result;
  };

  const statedNumbers = points
    .map((p) => p.quarterNoteBpm)
    .filter((v): v is number => v !== null);
  const opening = statedNumbers[0] ?? null;
  const returns = {
    read: 0, matchesOpening: 0, matchesEarlier: 0,
    matchesNeither: 0, unread: 0,
  };
  points.forEach((point, i) => {
    if (point.changeCategory !== "return") return;
    const value = point.quarterNoteBpm;
    if (value === null || opening === null) {
      returns.unread += 1;
      return;
    }
    returns.read += 1;
    if (value === opening) returns.matchesOpening += 1;
    else if (
      points.slice(0, i).some((p) => p.quarterNoteBpm === value)
    ) {
      returns.matchesEarlier += 1;
    } else {
      returns.matchesNeither += 1;
    }
  });

  return {
    statingPoints: stating.length,
    uses,
    byCategory,
    afterSpeeding: outcome("speeding"),
    afterSlowing: outcome("slowing"),
    returns,
  };
}

export interface BeatUnitUse {
  unit: BeatUnit;
  count: number;
  share: number;
  statedCount: number;
  assumedCount: number;
  /** Distinct stated numbers counting this unit, in written order. */
  statedBpms: number[];
  /** The same speeds in quarter-notes per minute. */
  quarterNoteBpms: number[];
}

export interface BeatUnitReading {
  statingPoints: number;
  uses: BeatUnitUse[];
  /** More than one unit is counted across the stated numbers. */
  mixedUnits: boolean;
}

function buildBeatUnits(points: readonly TempoPoint[]): BeatUnitReading {
  const stating = points.filter(
    (p) => p.beatUnit !== null && (p.bpm !== null || p.bpmMin !== null),
  );
  const byUnit = new Map<BeatUnit, BeatUnitUse>();
  for (const point of stating) {
    const unit = point.beatUnit as BeatUnit;
    let use = byUnit.get(unit);
    if (use === undefined) {
      use = {
        unit, count: 0, share: 0, statedCount: 0, assumedCount: 0,
        statedBpms: [], quarterNoteBpms: [],
      };
      byUnit.set(unit, use);
    }
    use.count += 1;
    if (point.beatUnitSource === "stated") use.statedCount += 1;
    else use.assumedCount += 1;
    if (point.bpm !== null && !use.statedBpms.includes(point.bpm)) {
      use.statedBpms.push(point.bpm);
      const quarter = quarterNoteBpmOf(point.bpm, unit);
      if (quarter !== null) use.quarterNoteBpms.push(quarter);
    }
  }
  const uses = BEAT_UNITS.map((entry) => byUnit.get(entry.unit)).filter(
    (use): use is BeatUnitUse => use !== undefined,
  );
  for (const use of uses) {
    use.share = stating.length === 0 ? 0 : round4(use.count / stating.length);
  }
  return {
    statingPoints: stating.length,
    uses,
    mixedUnits: uses.length > 1,
  };
}

export interface MeterUse {
  meter: string;
  numerator: number;
  denominator: number;
  count: number;
  share: number;
  /** Seconds per bar where a number is stated beside the meter. */
  secondsPerBar: number[];
}

export interface MeterReading {
  statingPoints: number;
  uses: MeterUse[];
  mixedMeters: boolean;
}

function buildMeters(points: readonly TempoPoint[]): MeterReading {
  const stating = points.filter((p) => p.timeSignature !== null);
  const byMeter = new Map<string, MeterUse>();
  for (const point of stating) {
    const ts = point.timeSignature as TimeSignature;
    const meter = point.timeSignatureText as string;
    let use = byMeter.get(meter);
    if (use === undefined) {
      use = {
        meter,
        numerator: ts.numerator,
        denominator: ts.denominator,
        count: 0,
        share: 0,
        secondsPerBar: [],
      };
      byMeter.set(meter, use);
    }
    use.count += 1;
    if (
      point.secondsPerBar !== null &&
      !use.secondsPerBar.includes(point.secondsPerBar)
    ) {
      use.secondsPerBar.push(point.secondsPerBar);
    }
  }
  const uses = [...byMeter.values()].sort(
    (a, b) => b.count - a.count || a.meter.localeCompare(b.meter),
  );
  for (const use of uses) {
    use.share = stating.length === 0 ? 0 : round4(use.count / stating.length);
  }
  return { statingPoints: stating.length, uses, mixedMeters: uses.length > 1 };
}

/* ------------------------------------------------------------------ */
/* Duration and effective tempo                                        */
/* ------------------------------------------------------------------ */

export interface DurationReading {
  /** Points whose duration is known, computed or stated. */
  knownPoints: number;
  computedPoints: number;
  statedPoints: number;
  /** Points stating both a length-and-number and a duration. */
  bothStatedPoints: number;
  /** Largest |stated minus computed| among those points. */
  largestDifferenceSeconds: number | null;
  /** Summed duration of the known written points. */
  knownWrittenSeconds: number;
  /** Written total; null where any point's duration is unknown. */
  totalWrittenSeconds: number | null;
  /** Played total counting stated repeats; null on any gap. */
  totalPlayedSeconds: number | null;
  /** Summed stated bars / beats over points stating them. */
  knownBars: number;
  knownBeats: number;
  /**
   * Effective tempo over points stating beats and a duration:
   * total beats over total time, in beats per minute counting
   * each point's own beat. Null where no point qualifies. This
   * is the single number that would play those beats in that
   * time; it is not an average of the stated numbers.
   */
  effectiveBpm: number | null;
  effectivePoints: number;
  /**
   * Duration-weighted mean of the quarter-note numbers over
   * points stating both, weighted by written duration.
   */
  timeWeightedQuarterNoteBpm: number | null;
}

function buildDuration(points: readonly TempoPoint[]): DurationReading {
  const known = points.filter((p) => p.durationSeconds !== null);
  const complete = points.length > 0 && known.length === points.length;
  const both = points.filter(
    (p) => p.durationDifferenceSeconds !== null,
  );
  const effective = points.filter(
    (p) => p.beatsInPoint !== null && p.durationSeconds !== null,
  );
  const effectiveBeats = effective.reduce(
    (s, p) => s + (p.beatsInPoint as number) * p.repeatCount,
    0,
  );
  const effectiveSeconds = effective.reduce(
    (s, p) => s + (p.durationSeconds as number) * p.repeatCount,
    0,
  );
  const weighted = points.filter(
    (p) => p.quarterNoteBpm !== null && p.durationSeconds !== null,
  );
  const weightedSeconds = weighted.reduce(
    (s, p) => s + (p.durationSeconds as number),
    0,
  );
  return {
    knownPoints: known.length,
    computedPoints: points.filter((p) => p.durationSource === "computed")
      .length,
    statedPoints: points.filter((p) => p.durationSource === "stated").length,
    bothStatedPoints: both.length,
    largestDifferenceSeconds:
      both.length === 0
        ? null
        : Math.max(
            ...both.map((p) =>
              Math.abs(p.durationDifferenceSeconds as number),
            ),
          ),
    knownWrittenSeconds: round4(
      known.reduce((s, p) => s + (p.durationSeconds as number), 0),
    ),
    totalWrittenSeconds: complete
      ? round4(known.reduce((s, p) => s + (p.durationSeconds as number), 0))
      : null,
    totalPlayedSeconds: complete
      ? round4(
          known.reduce(
            (s, p) => s + (p.durationSeconds as number) * p.repeatCount,
            0,
          ),
        )
      : null,
    knownBars: round4(
      points.reduce((s, p) => s + (p.bars ?? 0), 0),
    ),
    knownBeats: round4(
      points.reduce((s, p) => s + (p.beatsInPoint ?? 0), 0),
    ),
    effectiveBpm:
      effective.length === 0 || effectiveSeconds <= 0
        ? null
        : round4(effectiveBeats / (effectiveSeconds / 60)),
    effectivePoints: effective.length,
    timeWeightedQuarterNoteBpm:
      weighted.length === 0 || weightedSeconds <= 0
        ? null
        : round4(
            weighted.reduce(
              (s, p) =>
                s +
                (p.quarterNoteBpm as number) * (p.durationSeconds as number),
              0,
            ) / weightedSeconds,
          ),
  };
}

/* ------------------------------------------------------------------ */
/* Groups and word uses                                                */
/* ------------------------------------------------------------------ */

export interface TempoGroup {
  key: string;
  label: string;
  kind: SectionKindName;
  count: number;
  pointIndexes: number[];
  /** Stated quarter-note numbers in the group, written order. */
  quarterNoteBpms: number[];
  meanQuarterNoteBpm: number | null;
  minQuarterNoteBpm: number | null;
  maxQuarterNoteBpm: number | null;
  markings: string[];
  /** Mean here minus the mean of every other stated number. */
  meanAgainstRest: number | null;
}

function buildGroups(
  points: readonly TempoPoint[],
  by: "label" | "kind",
): { groups: TempoGroup[]; groupCount: number; truncated: boolean } {
  const grouped = new Map<string, TempoPoint[]>();
  for (const point of points) {
    const key =
      by === "label"
        ? point.labelKey
        : point.kind === "custom" || point.kind === "unlabeled"
          ? `${point.kind}:${point.labelKey}`
          : point.kind;
    const list = grouped.get(key);
    if (list) list.push(point);
    else grouped.set(key, [point]);
  }
  const allNumbers = points
    .map((p) => p.quarterNoteBpm)
    .filter((v): v is number => v !== null);
  const groups: TempoGroup[] = [...grouped.entries()].map(([key, list]) => {
    const numbers = list
      .map((p) => p.quarterNoteBpm)
      .filter((v): v is number => v !== null);
    const mean =
      numbers.length === 0
        ? null
        : round4(numbers.reduce((s, v) => s + v, 0) / numbers.length);
    const rest = [...allNumbers];
    for (const value of numbers) {
      const at = rest.indexOf(value);
      if (at >= 0) rest.splice(at, 1);
    }
    const restMean =
      rest.length === 0
        ? null
        : rest.reduce((s, v) => s + v, 0) / rest.length;
    return {
      key,
      label: by === "label" ? list[0].label : key,
      kind: list[0].kind,
      count: list.length,
      pointIndexes: list.map((p) => p.index),
      quarterNoteBpms: numbers,
      meanQuarterNoteBpm: mean,
      minQuarterNoteBpm: numbers.length === 0 ? null : Math.min(...numbers),
      maxQuarterNoteBpm: numbers.length === 0 ? null : Math.max(...numbers),
      markings: [
        ...new Set(
          list.map((p) => p.marking).filter((m): m is string => m !== null),
        ),
      ],
      meanAgainstRest:
        mean === null || restMean === null ? null : round4(mean - restMean),
    };
  });
  groups.sort(
    (a, b) => b.count - a.count || a.key.localeCompare(b.key),
  );
  return {
    groups: groups.slice(0, MAX_TEMPO_GROUPS_LISTED),
    groupCount: groups.length,
    truncated: groups.length > MAX_TEMPO_GROUPS_LISTED,
  };
}

export interface WordUse {
  word: string;
  count: number;
  share: number;
}

function buildWordUses(
  points: readonly TempoPoint[],
  pick: (point: TempoPoint) => string | null,
): { uses: WordUse[]; useCount: number; truncated: boolean; statingPoints: number } {
  const counts = new Map<string, { word: string; count: number }>();
  let statingPoints = 0;
  for (const point of points) {
    const word = pick(point);
    if (word === null) continue;
    statingPoints += 1;
    const key = word.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { word, count: 1 });
  }
  const uses = [...counts.values()]
    .map(({ word, count }) => ({
      word,
      count,
      share: statingPoints === 0 ? 0 : round4(count / statingPoints),
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  return {
    uses: uses.slice(0, MAX_TEMPO_USES_LISTED),
    useCount: uses.length,
    truncated: uses.length > MAX_TEMPO_USES_LISTED,
    statingPoints,
  };
}

/* ------------------------------------------------------------------ */
/* Reference tempo                                                     */
/* ------------------------------------------------------------------ */

export interface ReferenceReading {
  /** Reference in quarter-notes per minute. */
  referenceQuarterNoteBpm: number;
  /** Ratio of each stated quarter-note number to the reference. */
  ratios: (number | null)[];
  sameCount: number;
  doubleCount: number;
  halfCount: number;
  aboveCount: number;
  belowCount: number;
}

function buildReference(
  points: readonly TempoPoint[],
  referenceQuarterNoteBpm: number,
  ratioTolerance: number,
): ReferenceReading {
  const ratios = points.map((point) =>
    point.quarterNoteBpm === null
      ? null
      : round4(point.quarterNoteBpm / referenceQuarterNoteBpm),
  );
  let sameCount = 0;
  let doubleCount = 0;
  let halfCount = 0;
  let aboveCount = 0;
  let belowCount = 0;
  for (const ratio of ratios) {
    if (ratio === null) continue;
    if (Math.abs(ratio - 1) <= ratioTolerance) sameCount += 1;
    else if (Math.abs(ratio - 2) / 2 <= ratioTolerance) doubleCount += 1;
    else if (Math.abs(ratio - 0.5) / 0.5 <= ratioTolerance) halfCount += 1;
    else if (ratio > 1) aboveCount += 1;
    else belowCount += 1;
  }
  return {
    referenceQuarterNoteBpm,
    ratios,
    sameCount,
    doubleCount,
    halfCount,
    aboveCount,
    belowCount,
  };
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedTempoShape {
  id: string;
  name: string;
  /** The operational definition a match satisfies, in plain words. */
  description: string;
}

/**
 * Named shapes this module can recognize, each by an exact
 * definition over the subject arc (quarter-note numbers where
 * stated, else marking steps) unless the definition names
 * another reading. A match names a shape the stated values
 * have; traditions draw these boundaries differently, and every
 * match is listed.
 */
export const NAMED_TEMPO_SHAPES: readonly NamedTempoShape[] = [
  { id: "single-stated-point", name: "single stated point",
    description: "the subject arc is stated once, with no step to read" },
  { id: "static-throughout", name: "static throughout",
    description: "at least two stated values, all the same" },
  { id: "rising-throughout", name: "rising throughout",
    description: "every moving step between stated values rises" },
  { id: "falling-throughout", name: "falling throughout",
    description: "every moving step between stated values falls" },
  { id: "arch", name: "arch",
    description: "stated values rise, then fall, with one change of direction" },
  { id: "valley", name: "valley",
    description: "stated values fall, then rise, with one change of direction" },
  { id: "undulating", name: "undulating",
    description: "stated values change direction more than once" },
  { id: "peak-at-opening", name: "peak at the opening",
    description: "the first stated value is the highest stated value" },
  { id: "peak-at-close", name: "peak at the close",
    description: "the last stated value is the highest stated value" },
  { id: "peak-in-middle-third", name: "peak in the middle third",
    description: "the first highest stated value falls in the middle third of the stated sequence" },
  { id: "plateau-at-peak", name: "plateau at the peak",
    description: "the highest value is held across at least two consecutive points" },
  { id: "sudden-step", name: "sudden step",
    description: "one step covers at least the stated sudden-step share of the observed range" },
  { id: "gradual-staircase", name: "gradual staircase",
    description: "at least four stated values moving one way throughout, no step covering more than half the observed range" },
  { id: "alternating", name: "alternating",
    description: "at least four stated values, every step reversing the previous step's direction" },
  { id: "return-to-opening-tempo", name: "return to the opening tempo",
    description: "first and last stated values match while the range between them is not zero" },
  { id: "ends-faster", name: "ends faster",
    description: "the last stated value sits above the first" },
  { id: "ends-slower", name: "ends slower",
    description: "the last stated value sits below the first" },
  { id: "double-time-step", name: "double-time step",
    description: "one step doubles the stated tempo within the ratio tolerance" },
  { id: "half-time-step", name: "half-time step",
    description: "one step halves the stated tempo within the ratio tolerance" },
  { id: "marking-only-arc", name: "marking-only arc",
    description: "no metronome number is stated and at least two markings are" },
  { id: "numbers-inside-marking-ranges",
    name: "numbers inside the marking ranges",
    description: "every point stating both a marking and a number sits inside the marking's conventional printed range" },
  { id: "accelerando-followed-by-faster",
    name: "accelerando followed by a faster number",
    description: "a speeding word's next stated number sits above the number at or before it" },
  { id: "rallentando-followed-by-slower",
    name: "rallentando followed by a slower number",
    description: "a slowing word's next stated number sits below the number at or before it" },
  { id: "a-tempo-return", name: "a tempo return",
    description: "a return word's stated number matches the opening stated number" },
  { id: "mixed-beat-units", name: "mixed beat units",
    description: "stated numbers count more than one beat unit" },
  { id: "mixed-meters", name: "mixed meters",
    description: "more than one meter is stated" },
  { id: "complete-duration", name: "complete duration",
    description: "every written point's duration is known from stated lengths and numbers" },
];

function buildShapes(
  subject: TempoArc | null,
  arcs: Record<TempoChannel, TempoArc>,
  markings: MarkingReading,
  changes: ChangeReading,
  beatUnits: BeatUnitReading,
  meters: MeterReading,
  duration: DurationReading,
  pointCount: number,
  suddenStepShare: number,
): NamedTempoShape[] {
  const matches = new Set<string>();
  if (subject !== null && subject.stated > 0) {
    const values = subject.values.filter((v): v is number => v !== null);
    if (subject.stated === 1) matches.add("single-stated-point");
    if (subject.shape === "static") matches.add("static-throughout");
    if (subject.shape === "rising") matches.add("rising-throughout");
    if (subject.shape === "falling") matches.add("falling-throughout");
    if (subject.shape === "arch") matches.add("arch");
    if (subject.shape === "valley") matches.add("valley");
    if (subject.shape === "undulating") matches.add("undulating");
    if (subject.stated >= 2 && subject.max !== null) {
      if (values[0] === subject.max) matches.add("peak-at-opening");
      if (values[values.length - 1] === subject.max) {
        matches.add("peak-at-close");
      }
      if (subject.peakZone === "middle") matches.add("peak-in-middle-third");
      if (
        subject.plateaus.some(
          (p) => p.value === subject.max && p.length >= 2,
        )
      ) {
        matches.add("plateau-at-peak");
      }
      if (
        subject.range !== null &&
        subject.range > 0 &&
        subject.largestSteps.some(
          (s) =>
            s.shareOfObservedRange !== null &&
            s.shareOfObservedRange >= suddenStepShare,
        )
      ) {
        matches.add("sudden-step");
      }
      if (
        subject.stated >= 4 &&
        (subject.shape === "rising" || subject.shape === "falling") &&
        subject.largestSteps.every(
          (s) =>
            s.shareOfObservedRange !== null && s.shareOfObservedRange <= 0.5,
        )
      ) {
        matches.add("gradual-staircase");
      }
      if (subject.stated >= 4 && subject.alternatingSteps) {
        matches.add("alternating");
      }
      if (
        values[0] === values[values.length - 1] &&
        subject.range !== null &&
        subject.range > 0
      ) {
        matches.add("return-to-opening-tempo");
      }
      if (subject.net !== null && subject.net > 0) matches.add("ends-faster");
      if (subject.net !== null && subject.net < 0) matches.add("ends-slower");
    }
  }
  const numericSteps = arcs.quarterNoteBpm.steps;
  if (numericSteps.some((s) => s.relation === "double")) {
    matches.add("double-time-step");
  }
  if (numericSteps.some((s) => s.relation === "half")) {
    matches.add("half-time-step");
  }
  if (arcs.bpm.stated === 0 && arcs.markingStep.stated >= 2) {
    matches.add("marking-only-arc");
  }
  if (
    markings.pairedPoints > 0 &&
    markings.insideRange === markings.pairedPoints
  ) {
    matches.add("numbers-inside-marking-ranges");
  }
  if (changes.afterSpeeding.higher > 0) {
    matches.add("accelerando-followed-by-faster");
  }
  if (changes.afterSlowing.lower > 0) {
    matches.add("rallentando-followed-by-slower");
  }
  if (changes.returns.matchesOpening > 0) matches.add("a-tempo-return");
  if (beatUnits.mixedUnits) matches.add("mixed-beat-units");
  if (meters.mixedMeters) matches.add("mixed-meters");
  if (pointCount > 0 && duration.totalWrittenSeconds !== null) {
    matches.add("complete-duration");
  }
  return NAMED_TEMPO_SHAPES.filter((shape) => matches.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface TempoReading {
  /** Points the caller supplied, before any cap. */
  requestedPoints: number;
  truncated: boolean;
  points: TempoPoint[];
  unread: UnreadTempoInput[];
  pointCount: number;
  /** Points as played when stated repeats are expanded. */
  expandedPointCount: number;
  distinctLabels: number;
  distinctKinds: number;
  /** One arc per channel, each read only where stated. */
  arcs: Record<TempoChannel, TempoArc>;
  /**
   * Arc the named shapes and the label describe: quarter-note
   * numbers where any are known, else marking steps where any
   * marking is stated, else null.
   */
  subjectChannel: "quarterNoteBpm" | "markingStep" | null;
  markings: MarkingReading;
  changes: ChangeReading;
  beatUnits: BeatUnitReading;
  meters: MeterReading;
  duration: DurationReading;
  byLabel: { groups: TempoGroup[]; groupCount: number; truncated: boolean };
  byKind: { groups: TempoGroup[]; groupCount: number; truncated: boolean };
  characterUses: {
    uses: WordUse[]; useCount: number; truncated: boolean;
    statingPoints: number;
  };
  feelUses: {
    uses: WordUse[]; useCount: number; truncated: boolean;
    statingPoints: number;
  };
  /** Present only where a usable reference tempo was stated. */
  reference: ReferenceReading | null;
  /** Named shapes matched exactly, all of them. */
  namedShapes: NamedTempoShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeTempo(
  input: readonly TempoInput[] | string,
  options: TempoOptions = {},
): TempoReading {
  let unstatedBeatUnit: BeatUnit | null = "quarter";
  const optionAssumptions: string[] = [];
  if (options.unstatedBeatUnit !== undefined) {
    if (
      options.unstatedBeatUnit === null ||
      BEAT_UNITS.some((entry) => entry.unit === options.unstatedBeatUnit)
    ) {
      unstatedBeatUnit = options.unstatedBeatUnit;
    } else {
      optionAssumptions.push(
        `The unstated beat unit "${String(options.unstatedBeatUnit)}" is ` +
          "not a beat unit read here; unstated units read as quarter-notes.",
      );
    }
  }
  let suddenStepShare = 0.5;
  if (options.suddenStepShare !== undefined) {
    if (
      Number.isFinite(options.suddenStepShare) &&
      options.suddenStepShare > 0 &&
      options.suddenStepShare <= 1
    ) {
      suddenStepShare = options.suddenStepShare;
    } else {
      optionAssumptions.push(
        "The sudden-step share sits outside (0, 1] and was set aside; " +
          "the stated default of half the observed range was read.",
      );
    }
  }
  let ratioTolerance = 0.01;
  if (options.ratioTolerance !== undefined) {
    if (
      Number.isFinite(options.ratioTolerance) &&
      options.ratioTolerance > 0 &&
      options.ratioTolerance <= 0.25
    ) {
      ratioTolerance = options.ratioTolerance;
    } else {
      optionAssumptions.push(
        "The ratio tolerance sits outside (0, 0.25] and was set aside; " +
          "the stated default of 0.01 was read.",
      );
    }
  }

  const { points, unread, assumptions, truncated, requestedPoints } =
    normalize(input, unstatedBeatUnit);
  const allAssumptions = [...optionAssumptions, ...assumptions];

  const arcs = Object.fromEntries(
    TEMPO_CHANNELS.map((channel) => [
      channel,
      buildArc(points, channel, ratioTolerance),
    ]),
  ) as Record<TempoChannel, TempoArc>;
  const subjectChannel: TempoReading["subjectChannel"] =
    arcs.quarterNoteBpm.stated > 0
      ? "quarterNoteBpm"
      : arcs.markingStep.stated > 0
        ? "markingStep"
        : null;
  const subject = subjectChannel === null ? null : arcs[subjectChannel];

  const assumedUnits = points.filter(
    (p) => p.beatUnitSource === "assumed",
  ).length;
  if (assumedUnits > 0 && unstatedBeatUnit !== null) {
    allAssumptions.push(
      `${assumedUnits} stated ${assumedUnits === 1 ? "number counts" : "numbers count"} ` +
        `no written beat unit and read as counting ` +
        `${BEAT_UNIT_ENTRY[unstatedBeatUnit].name} beats.`,
    );
  }
  if (unstatedBeatUnit === null && arcs.bpm.stated > arcs.quarterNoteBpm.stated) {
    allAssumptions.push(
      "Numbers with no written beat unit stay unknown-unit here: they " +
        "join the as-written arc and sit out the quarter-note arc.",
    );
  }
  for (const channel of TEMPO_CHANNELS) {
    const arc = arcs[channel];
    if (arc.stated > 0 && !arc.complete) {
      allAssumptions.push(
        `The ${channel} channel is stated for ${arc.stated} of ` +
          `${points.length} points; its arc reads the stated values in ` +
          "order and fills in none of the rest.",
      );
    }
  }
  const rangePoints = points.filter((p) => p.rangeMidpoint !== null).length;
  if (rangePoints > 0) {
    allAssumptions.push(
      `${rangePoints} ${rangePoints === 1 ? "point states" : "points state"} ` +
        "a tempo range; the range is kept as written, its midpoint is " +
        "labeled derived, and no arc reads it as a stated number.",
    );
  }
  if (points.some((p) => p.kind === "custom")) {
    allAssumptions.push(
      "Custom labels keep their own identity in the kind grouping; " +
        "no kind was guessed for them, and no label states a tempo " +
        "on its own.",
    );
  }
  const markings = buildMarkings(points);
  if (markings.pairedPoints > 0) {
    allAssumptions.push(
      "Marking ranges are the conventional printed ranges in the " +
        "marking table, in quarter-notes per minute; editions draw " +
        "them differently, and a number outside a range is counted " +
        "as sitting outside it, nothing more.",
    );
  }

  const changes = buildChanges(points);
  const beatUnits = buildBeatUnits(points);
  const meters = buildMeters(points);
  const duration = buildDuration(points);
  const namedShapes = buildShapes(
    subject, arcs, markings, changes, beatUnits, meters, duration,
    points.length, suddenStepShare,
  );
  const expandedPointCount = points.reduce(
    (sum, p) => sum + p.repeatCount,
    0,
  );

  let reference: ReferenceReading | null = null;
  if (options.referenceBpm !== undefined) {
    const referenceUnit = options.referenceBeatUnit ?? "quarter";
    const referenceQuarter = isPositive(options.referenceBpm)
      ? quarterNoteBpmOf(options.referenceBpm, referenceUnit)
      : null;
    if (referenceQuarter !== null) {
      reference = buildReference(points, referenceQuarter, ratioTolerance);
    } else {
      allAssumptions.push(
        "The reference tempo is not a usable positive number and was " +
          "set aside; no reference reading is given.",
      );
    }
  }

  const subjectText =
    subject === null
      ? "no metronome number or tempo marking stated"
      : subjectChannel === "quarterNoteBpm"
        ? `tempo stated at ${subject.stated} of ${points.length} points, ` +
          `${subject.min} to ${subject.max} quarter-notes a minute, ` +
          `${subject.shape} in shape`
        : `markings stated at ${subject.stated} of ${points.length} points, ` +
          `${markingAtStep(subject.min ?? 0) ?? subject.min} to ` +
          `${markingAtStep(subject.max ?? 0) ?? subject.max}, ` +
          `${subject.shape} in shape`;
  const label =
    points.length === 0
      ? "No tempo points to read; unread input is counted as given."
      : `${points.length} ${points.length === 1 ? "point" : "points"} with ` +
        subjectText +
        (namedShapes.length > 0
          ? `; the arc matches ${namedShapes.map((s) => s.name).join(", ")}`
          : "") +
        "; the tempo is described, not graded.";

  return {
    requestedPoints,
    truncated,
    points,
    unread,
    pointCount: points.length,
    expandedPointCount,
    distinctLabels: new Set(points.map((p) => p.labelKey)).size,
    distinctKinds: new Set(
      points.map((p) =>
        p.kind === "custom" || p.kind === "unlabeled"
          ? `${p.kind}:${p.labelKey}`
          : p.kind,
      ),
    ).size,
    arcs,
    subjectChannel,
    markings,
    changes,
    beatUnits,
    meters,
    duration,
    byLabel: buildGroups(points, "label"),
    byKind: buildGroups(points, "kind"),
    characterUses: buildWordUses(points, (p) => p.character),
    feelUses: buildWordUses(points, (p) => p.feel),
    reference,
    namedShapes,
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeTempo. */
export const describeTempoDepth = describeTempo;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedTempo {
  points: TempoPointObject[];
  unread: UnreadTempoInput[];
  /** True when an expansion listed fewer points than it counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(point: TempoPoint): TempoPointObject {
  const object: TempoPointObject = {};
  if (point.label !== "(unlabeled)") object.label = point.label;
  if (point.kindSource === "stated") object.kind = point.kind;
  if (point.bpm !== null) object.bpm = point.bpm;
  if (point.bpmMin !== null) object.bpmMin = point.bpmMin;
  if (point.bpmMax !== null) object.bpmMax = point.bpmMax;
  if (point.beatUnitSource === "stated" && point.beatUnit !== null) {
    object.beatUnit = point.beatUnit;
  }
  if (point.markingVerbatim !== null) object.marking = point.markingVerbatim;
  if (point.changeVerbatim !== null) object.change = point.changeVerbatim;
  if (point.character !== null) object.character = point.character;
  if (point.feel !== null) object.feel = point.feel;
  if (point.timeSignatureText !== null) {
    object.timeSignature = point.timeSignatureText;
  }
  if (point.bars !== null) object.bars = point.bars;
  if (point.beats !== null) object.beats = point.beats;
  if (point.statedDurationSeconds !== null) {
    object.durationSeconds = point.statedDurationSeconds;
  }
  if (point.repeatCount !== 1) object.repeatCount = point.repeatCount;
  return object;
}

/**
 * Expand stated repeats into the played sequence: "Chorus x2"
 * becomes two chorus points, each without a repeat of its own.
 * Listing is capped; the description carries the exact count.
 */
export function expandTempoRepeats(
  input: readonly TempoInput[] | string,
): TransformedTempo {
  const { points, unread } = normalize(input, "quarter");
  const expandedCount = points.reduce((sum, p) => sum + p.repeatCount, 0);
  const expanded: TempoPointObject[] = [];
  for (const point of points) {
    for (
      let play = 0;
      play < point.repeatCount &&
      expanded.length < MAX_EXPANDED_TEMPO_POINTS;
      play += 1
    ) {
      const object = toObject(point);
      delete object.repeatCount;
      expanded.push(object);
    }
  }
  return {
    points: expanded,
    unread,
    truncated: expandedCount > expanded.length,
    description:
      `Expanded stated repeats into ${expandedCount} played ` +
      `${expandedCount === 1 ? "point" : "points"}` +
      (expandedCount > expanded.length
        ? `, listing the first ${expanded.length}`
        : "") +
      "; each play carries the written point's stated marks.",
  };
}

/** Read the points back to front, marks carried with their points. */
export function reverseTempo(
  input: readonly TempoInput[] | string,
): TransformedTempo {
  const { points, unread } = normalize(input, "quarter");
  return {
    points: [...points].reverse().map(toObject),
    unread,
    truncated: false,
    description:
      `Reversed ${points.length} ${points.length === 1 ? "point" : "points"}; ` +
      "each point keeps its stated marks, so the arc reads close to opening.",
  };
}

/**
 * Multiply every stated number and range end by one factor:
 * scaleTempo(points, 2) writes the double-time version of the
 * stated plan, 0.5 the half-time one. Markings, change words,
 * meters, and lengths are carried as written; a marking is not
 * converted to follow the numbers.
 */
export function scaleTempo(
  input: readonly TempoInput[] | string,
  factor: number,
): TransformedTempo {
  const { points, unread } = normalize(input, "quarter");
  if (!isPositive(factor)) {
    return {
      points: points.map(toObject),
      unread,
      truncated: false,
      description:
        "The scale factor is not a usable positive number; the points " +
        "are carried as written and no number was moved.",
    };
  }
  const moved = points.map((point) => {
    const object = toObject(point);
    if (point.bpm !== null) object.bpm = round4(point.bpm * factor);
    if (point.bpmMin !== null) object.bpmMin = round4(point.bpmMin * factor);
    if (point.bpmMax !== null) object.bpmMax = round4(point.bpmMax * factor);
    return object;
  });
  const stated = points.filter(
    (p) => p.bpm !== null || p.bpmMin !== null,
  ).length;
  return {
    points: moved,
    unread,
    truncated: false,
    description:
      `Scaled ${stated} stated ${stated === 1 ? "tempo" : "tempos"} by ` +
      `${factor}; markings, change words, meters, and lengths are ` +
      "carried as written.",
  };
}

/**
 * Add one stated amount to every stated number and range end.
 * A point whose number would land at or below zero keeps its
 * other marks and states no number, counted in the description;
 * no floor is invented for it.
 */
export function shiftTempo(
  input: readonly TempoInput[] | string,
  deltaBpm: number,
): TransformedTempo {
  const { points, unread } = normalize(input, "quarter");
  if (!Number.isFinite(deltaBpm)) {
    return {
      points: points.map(toObject),
      unread,
      truncated: false,
      description:
        "The shift is not a usable number; the points are carried as " +
        "written and no number was moved.",
    };
  }
  let movedCount = 0;
  let droppedCount = 0;
  const moved = points.map((point) => {
    const object = toObject(point);
    if (point.bpm !== null) {
      const next = round4(point.bpm + deltaBpm);
      if (next > 0) {
        object.bpm = next;
        movedCount += 1;
      } else {
        delete object.bpm;
        droppedCount += 1;
      }
    }
    if (point.bpmMin !== null && point.bpmMax !== null) {
      const low = round4(point.bpmMin + deltaBpm);
      const high = round4(point.bpmMax + deltaBpm);
      if (low > 0) {
        object.bpmMin = low;
        object.bpmMax = high;
        movedCount += 1;
      } else {
        delete object.bpmMin;
        delete object.bpmMax;
        droppedCount += 1;
      }
    }
    return object;
  });
  return {
    points: moved,
    unread,
    truncated: false,
    description:
      `Shifted ${movedCount} stated ${movedCount === 1 ? "tempo" : "tempos"} ` +
      `by ${deltaBpm} beats a minute` +
      (droppedCount > 0
        ? `; ${droppedCount} would land at or below zero and state no number`
        : "") +
      "; markings and lengths are carried as written.",
  };
}

/**
 * Re-express every stated number as counting one beat unit, at
 * the same speeds: converting to half-notes halves each number
 * that counted quarter-notes and states the unit beside it.
 * Points with no usable number keep their marks and gain no
 * unit.
 */
export function convertBeatUnit(
  input: readonly TempoInput[] | string,
  unit: BeatUnit,
): TransformedTempo {
  const { points, unread } = normalize(input, "quarter");
  if (!BEAT_UNITS.some((entry) => entry.unit === unit)) {
    return {
      points: points.map(toObject),
      unread,
      truncated: false,
      description:
        `The beat unit "${String(unit)}" is not a beat unit read here; ` +
        "the points are carried as written.",
    };
  }
  let converted = 0;
  const moved = points.map((point) => {
    const object = toObject(point);
    if (point.beatUnit === null) return object;
    if (point.bpm !== null) {
      const next = bpmInUnit(point.bpm, point.beatUnit, unit);
      if (next !== null) {
        object.bpm = next;
        object.beatUnit = unit;
        converted += 1;
      }
    }
    if (point.bpmMin !== null && point.bpmMax !== null) {
      const low = bpmInUnit(point.bpmMin, point.beatUnit, unit);
      const high = bpmInUnit(point.bpmMax, point.beatUnit, unit);
      if (low !== null && high !== null) {
        object.bpmMin = low;
        object.bpmMax = high;
        object.beatUnit = unit;
        converted += 1;
      }
    }
    return object;
  });
  return {
    points: moved,
    unread,
    truncated: false,
    description:
      `Re-expressed ${converted} stated ${converted === 1 ? "tempo" : "tempos"} ` +
      `as counting ${BEAT_UNIT_ENTRY[unit].name} beats at the same speeds; ` +
      "markings and lengths are carried as written.",
  };
}

export interface TempoComparison {
  pointCounts: { a: number; b: number };
  samePointCount: boolean;
  /** Positions where both readings state a quarter-note number. */
  pairedPoints: number;
  /** b minus a at each paired position, in order. */
  differences: number[] | null;
  /** Ratio b/a at each paired position, in order. */
  ratios: number[] | null;
  meanAbsDifference: number | null;
  /** Geometric mean of the paired ratios: the overall step. */
  geometricMeanRatio: number | null;
  /** True only where both quarter-note arcs are complete and equal. */
  identicalTempos: boolean;
  pairedMarkingPoints: number;
  markingStepDifferences: number[] | null;
  identicalMarkings: boolean;
  shapes: { a: TempoShape; b: TempoShape; sameShape: boolean };
  subjectChannels: {
    a: TempoReading["subjectChannel"];
    b: TempoReading["subjectChannel"];
  };
  peakPositions: { a: number | null; b: number | null };
  /** One descriptive sentence; names counts, no verdict. */
  label: string;
}

export function compareTempo(
  a: readonly TempoInput[] | string,
  b: readonly TempoInput[] | string,
): TempoComparison {
  const readingA = describeTempo(a);
  const readingB = describeTempo(b);
  const pairedDifferences = (
    channel: TempoChannel,
  ): { paired: number; differences: number[] | null } => {
    if (readingA.pointCount !== readingB.pointCount) {
      let paired = 0;
      const shorter = Math.min(readingA.pointCount, readingB.pointCount);
      for (let i = 0; i < shorter; i += 1) {
        if (
          readingA.arcs[channel].values[i] !== null &&
          readingB.arcs[channel].values[i] !== null
        ) {
          paired += 1;
        }
      }
      return { paired, differences: null };
    }
    const differences: number[] = [];
    readingA.arcs[channel].values.forEach((value, i) => {
      const other = readingB.arcs[channel].values[i];
      if (value !== null && other !== null) {
        differences.push(round4(other - value));
      }
    });
    return { paired: differences.length, differences };
  };
  const numeric = pairedDifferences("quarterNoteBpm");
  const marking = pairedDifferences("markingStep");
  const ratios =
    numeric.differences === null
      ? null
      : readingA.arcs.quarterNoteBpm.values.flatMap((value, i) => {
          const other = readingB.arcs.quarterNoteBpm.values[i];
          return value !== null && other !== null
            ? [round4(other / value)]
            : [];
        });
  const identical = (channel: TempoChannel): boolean =>
    readingA.pointCount > 0 &&
    readingA.pointCount === readingB.pointCount &&
    readingA.arcs[channel].complete &&
    readingB.arcs[channel].complete &&
    readingA.arcs[channel].values.every(
      (value, i) => value === readingB.arcs[channel].values[i],
    );
  const shapeOf = (reading: TempoReading): TempoShape =>
    reading.subjectChannel === null
      ? "none"
      : reading.arcs[reading.subjectChannel].shape;
  const shapes = {
    a: shapeOf(readingA),
    b: shapeOf(readingB),
    sameShape: shapeOf(readingA) === shapeOf(readingB),
  };
  const label =
    readingA.pointCount !== readingB.pointCount
      ? `${readingA.pointCount} points against ${readingB.pointCount}; ` +
        "positions past the shorter reading are not paired, and the " +
        "arcs are described, not graded."
      : `${readingA.pointCount} points each, tempos paired at ` +
        `${numeric.paired} positions and markings at ${marking.paired}; ` +
        `shapes read ${shapes.a} and ${shapes.b}, described, not graded.`;
  return {
    pointCounts: { a: readingA.pointCount, b: readingB.pointCount },
    samePointCount: readingA.pointCount === readingB.pointCount,
    pairedPoints: numeric.paired,
    differences: numeric.differences,
    ratios,
    meanAbsDifference:
      numeric.differences === null || numeric.differences.length === 0
        ? null
        : round4(
            numeric.differences.reduce((s, d) => s + Math.abs(d), 0) /
              numeric.differences.length,
          ),
    geometricMeanRatio:
      ratios === null || ratios.length === 0
        ? null
        : round4(
            Math.exp(
              ratios.reduce((s, r) => s + Math.log(r), 0) / ratios.length,
            ),
          ),
    identicalTempos: identical("quarterNoteBpm"),
    pairedMarkingPoints: marking.paired,
    markingStepDifferences: marking.differences,
    identicalMarkings: identical("markingStep"),
    shapes,
    subjectChannels: {
      a: readingA.subjectChannel,
      b: readingB.subjectChannel,
    },
    peakPositions: {
      a:
        readingA.subjectChannel === null
          ? null
          : readingA.arcs[readingA.subjectChannel].peakPosition,
      b:
        readingB.subjectChannel === null
          ? null
          : readingB.arcs[readingB.subjectChannel].peakPosition,
    },
    label,
  };
}
