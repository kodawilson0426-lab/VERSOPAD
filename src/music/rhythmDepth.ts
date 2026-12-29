// VersoPad rhythmic patterns (wave 15, lane 6).
//
// Descriptive reading of a rhythm as written: hits and rests in
// sequence, where their onsets fall against the beat and the bar,
// inter-onset intervals and how even or varied they are, durations
// and their fraction families (binary, triplet-family, other),
// repeated event patterns and repeated bars, additive groupings of
// the bar, written barlines against the stated meter, and which
// named onset patterns the hits match exactly, all of them.
//
// Nothing here ranks a rhythm. Offbeat onsets, hits sustained across
// a beat or a barline, uneven intervals, long rests, and a bar left
// empty are all ordinary choices with traditions behind them; this
// module names the placement and the counts and leaves the writing
// to the writer. There is no target pattern and no preferred meter.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, and music/melodyDepth.ts):
//   - Durations are read only where stated. Token conventions are
//     stated where they apply: a step token ("x", ".") lasts the
//     stated step length (half a beat by default), a bare rest token
//     ("R", "rest") lasts one beat, and note-value tokens ("q", "e.")
//     are read against the beat's note value, so in 6/8 an eighth
//     token is one beat and a quarter token is two. Every use of a
//     convention is named in the assumptions.
//   - Accent is read only where stated ("X", ">", accent: true).
//     Position in the bar is reported separately and never turned
//     into an invented accent. A rest carrying an accent is counted
//     in the assumptions and read without one.
//   - The meter is stated or defaulted out loud: without a time
//     signature or beats-per-bar, bars are read four beats long and
//     the assumption says so. BPM counts denominator beats, the
//     metronome's convention; without a usable BPM every time field
//     is null rather than guessed.
//   - "Offbeat sustained across the beat" is an operational count,
//     defined where it is reported: a hit that starts off the beat
//     and is still sounding when the next beat arrives. Traditions
//     name and use such placements differently; the count is the
//     observation, not a verdict on the placement.
//   - Named-pattern matches are exact onset-set matches inside a
//     stated cycle, durations aside. A match says the onsets line
//     up with the pattern commonly called by that name; it claims
//     nothing about origin, intent, or the rest of the arrangement.
//   - Unread input is counted and named with reasons, never
//     silently dropped. Swing, feel, and performed timing are
//     performance facts this reading does not model; long-short
//     pairing below describes written intervals only.

import {
  formatTimeSignature,
  parseTimeSignature,
  type TimeSignature,
} from "../audio/music";

export type { TimeSignature };

/** Events (hits and rests) read in one rhythm; more are counted. */
export const MAX_RHYTHM_EVENTS = 10_000;
/** Repeated patterns listed in one reading; the count stays exact. */
export const MAX_PATTERNS_LISTED = 64;
/** Bars listed in one reading; the count stays exact. */
export const MAX_BARS_LISTED = 512;
/** Grid cells drawn in one occupancy string; beyond it, none is. */
export const MAX_GRID_CELLS = 8192;

const EPS = 1e-9;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/** Event beats keep six places so triplet thirds stay thirds. */
function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-6;
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface RhythmEventObject {
  /** Stated duration in beats; absent means unstated, never assumed. */
  durationBeats?: number;
  /** True for a rest; accent is then set aside and counted. */
  rest?: boolean;
  /**
   * True to lengthen the preceding hit by durationBeats instead of
   * starting a new event (the "-" step token). Unread when no hit
   * precedes it.
   */
  sustain?: boolean;
  /** Stated accent; absent means unknown, false means stated plain. */
  accent?: boolean;
  /** Label carried by this event, kept verbatim. */
  label?: string;
  /** A written barline after this event, as written. */
  barlineAfter?: boolean;
  /** Duration came from a token convention, named in assumptions. */
  assumedDuration?: boolean;
  /** Event came from a step token at its parsed step length. */
  fromStep?: boolean;
}

/**
 * One rhythm event: a duration in beats (positive hit, negative
 * rest), a token string ("1", "0.5", "1/2", "r1", "q", "e.", "x",
 * ".", "-", "X", "1>", "1:kick"), or an object.
 */
export type RhythmEventInput = string | number | RhythmEventObject;

export interface RhythmOptions {
  /** Beats per bar, 1–16. Default 4, labeled in assumptions. */
  beatsPerBar?: number;
  /** "6/8" text or a TimeSignature; its numerator sets the bar. */
  timeSignature?: string | TimeSignature;
  /**
   * Tempo in denominator beats per minute. Absent: beat and bar
   * readings only, time fields null. Unusable values are named.
   */
  bpm?: number | null;
  /**
   * Beats before the first downbeat (anacrusis / pickup), shorter
   * than one bar. Default 0.
   */
  pickupBeats?: number;
  /** Grid cell length in beats for the occupancy string. Default 0.25. */
  gridBeats?: number;
  /** Step-token length in beats for text input. Default 0.5. */
  stepBeats?: number;
  /**
   * Event lengths to look for repeated patterns of. Default
   * [2, 3, 4]; values outside 2–12 are set aside and named.
   */
  patternEventLengths?: readonly number[];
}

interface ParseContext {
  stepBeats: number;
  /** Note value of one beat: 4 in 4/4, 8 in 6/8. */
  beatDenominator: number;
}

const NOTE_VALUES: Readonly<Record<string, number>> = {
  whole: 4, half: 2, quarter: 1, eighth: 0.5, sixteenth: 0.25,
  w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 0.125,
};

function tokenToObject(
  token: string,
  context: ParseContext,
): RhythmEventObject | null {
  const text = token.trim();
  if (text === "") return null;
  if (/^rest$/i.test(text) || /^r$/i.test(text)) {
    return { rest: true, durationBeats: 1, assumedDuration: true };
  }
  // Duration token: "1", "0.5", "3/2", "r1", "1>", "1:kick".
  const durationMatch =
    /^([rR])?(\d+(?:\.\d+)?|\d+\/\d+)(>)?(?::(.+))?$/.exec(text);
  if (durationMatch) {
    const [, restMark, amount, accentMark, label] = durationMatch;
    let beats: number;
    if (amount.includes("/")) {
      const [numerator, denominator] = amount.split("/").map(Number);
      if (denominator === 0) return null;
      beats = numerator / denominator;
    } else {
      beats = Number(amount);
    }
    const object: RhythmEventObject = { durationBeats: beats };
    if (restMark) object.rest = true;
    if (accentMark && !restMark) object.accent = true;
    if (label) object.label = label;
    return object;
  }
  // Note-value token: "q", "e.", "rq", "e3" (triplet), "quarter".
  const noteMatch =
    /^(r)?(whole|half|quarter|eighth|sixteenth|w|h|q|e|s|t)(\.*)(3)?(>)?(?::(.+))?$/i
      .exec(text);
  if (noteMatch) {
    const [, restMark, value, dots, triplet, accentMark, label] = noteMatch;
    // Note values are quarter-relative; convert into denominator beats.
    let beats =
      NOTE_VALUES[value.toLowerCase()] * (context.beatDenominator / 4);
    let dotValue = beats / 2;
    for (let i = 0; i < dots.length; i += 1) {
      beats += dotValue;
      dotValue /= 2;
    }
    if (triplet) beats *= 2 / 3;
    const object: RhythmEventObject = { durationBeats: beats };
    if (restMark) object.rest = true;
    if (accentMark && !restMark) object.accent = true;
    if (label) object.label = label;
    return object;
  }
  return null;
}

function stepToObject(char: string, context: ParseContext): RhythmEventObject {
  if (char === ".") {
    return { rest: true, durationBeats: context.stepBeats, fromStep: true };
  }
  if (char === "-") {
    return { sustain: true, durationBeats: context.stepBeats, fromStep: true };
  }
  const object: RhythmEventObject = {
    durationBeats: context.stepBeats, fromStep: true,
  };
  if (char === "X" || char === ">") object.accent = true;
  return object;
}

/**
 * Parse rhythm text: whitespace- or comma-separated tokens, "|" for
 * a written barline, step strings ("x..x", "X-x."), durations ("1",
 * "1/2", "r1"), and note values ("q", "e.", "rq", "e3"). Tokens are
 * returned as inputs in order; unreadable tokens are kept as strings
 * so describeRhythmPattern can list them unread rather than losing
 * them here.
 */
export function parseRhythmText(
  text: string,
  options: { stepBeats?: number; beatDenominator?: number } = {},
): RhythmEventInput[] {
  const context: ParseContext = {
    stepBeats:
      options.stepBeats !== undefined &&
      Number.isFinite(options.stepBeats) && options.stepBeats > 0
        ? options.stepBeats
        : 0.5,
    beatDenominator:
      options.beatDenominator !== undefined &&
      [2, 4, 8, 16].includes(options.beatDenominator)
        ? options.beatDenominator
        : 4,
  };
  const inputs: RhythmEventInput[] = [];
  for (const raw of text.split(/[\s,]+/)) {
    const token = raw.trim();
    if (token === "") continue;
    if (token === "|") {
      const last = inputs[inputs.length - 1];
      if (last !== undefined && typeof last === "object") {
        last.barlineAfter = true;
      } else {
        // Kept as its own marker so an unread token before the
        // barline is not lost; normalize attaches it or records it.
        inputs.push({ barlineAfter: true });
      }
      continue;
    }
    if (/^[xX>.\-]+$/.test(token)) {
      for (const char of token) inputs.push(stepToObject(char, context));
      continue;
    }
    const object = tokenToObject(token, context);
    inputs.push(object ?? token);
  }
  return inputs;
}

/* ------------------------------------------------------------------ */
/* Options, resolved out loud                                          */
/* ------------------------------------------------------------------ */

export type MeterSource =
  | "stated-time-signature" | "stated-beats-per-bar" | "default";

interface ResolvedOptions {
  beatsPerBar: number;
  timeSignatureText: string | null;
  beatDenominator: number;
  meterSource: MeterSource;
  pickupBeats: number;
  gridBeats: number;
  stepBeats: number;
  bpm: number | null;
  assumptions: string[];
}

function validBeatsPerBar(value: number | undefined): value is number {
  return (
    value !== undefined && Number.isInteger(value) && value >= 1 && value <= 16
  );
}

function resolveOptions(options: RhythmOptions): ResolvedOptions {
  const assumptions: string[] = [];
  let beatsPerBar = 4;
  let timeSignatureText: string | null = null;
  let beatDenominator = 4;
  let meterSource: MeterSource = "default";

  let signature: TimeSignature | null = null;
  if (typeof options.timeSignature === "string") {
    signature = parseTimeSignature(options.timeSignature);
    if (signature === null) {
      assumptions.push(
        `Time signature "${options.timeSignature}" did not read as a meter ` +
          "this reading can use, so it was set aside.",
      );
    }
  } else if (options.timeSignature !== undefined) {
    const given = options.timeSignature;
    if (
      Number.isInteger(given.numerator) && given.numerator >= 1 &&
      given.numerator <= 16 && [2, 4, 8, 16].includes(given.denominator)
    ) {
      signature = given;
    } else {
      assumptions.push(
        "The stated time signature did not read as a meter this reading " +
          "can use, so it was set aside.",
      );
    }
  }

  if (signature !== null) {
    beatsPerBar = signature.numerator;
    beatDenominator = signature.denominator;
    timeSignatureText = formatTimeSignature(signature);
    meterSource = "stated-time-signature";
    if (
      options.beatsPerBar !== undefined &&
      options.beatsPerBar !== beatsPerBar
    ) {
      assumptions.push(
        `Both a time signature (${timeSignatureText}) and ${options.beatsPerBar} ` +
          "beats per bar were stated; bars are read by the time signature.",
      );
    }
  } else if (validBeatsPerBar(options.beatsPerBar)) {
    beatsPerBar = options.beatsPerBar;
    meterSource = "stated-beats-per-bar";
    assumptions.push(
      "Beats per bar was stated without a time signature; beats are " +
        "read as quarter-note beats for note-value tokens and tempo.",
    );
  } else {
    if (options.beatsPerBar !== undefined) {
      assumptions.push(
        `Beats per bar ${options.beatsPerBar} sits outside 1–16 whole beats ` +
          "and was set aside.",
      );
    }
    assumptions.push(
      "No meter was stated; bars are read four beats long. " +
        "State a time signature or beats per bar to read them otherwise.",
    );
  }

  let pickupBeats = 0;
  if (options.pickupBeats !== undefined) {
    if (
      Number.isFinite(options.pickupBeats) && options.pickupBeats >= 0 &&
      options.pickupBeats < beatsPerBar
    ) {
      pickupBeats = options.pickupBeats;
    } else {
      assumptions.push(
        `Pickup of ${options.pickupBeats} beats is not shorter than the ` +
          `${beatsPerBar}-beat bar and was set aside; the first onset ` +
          "reads as the first downbeat.",
      );
    }
  }

  let gridBeats = 0.25;
  if (options.gridBeats !== undefined) {
    if (
      Number.isFinite(options.gridBeats) && options.gridBeats > 0 &&
      options.gridBeats <= 16
    ) {
      gridBeats = options.gridBeats;
    } else {
      assumptions.push(
        `Grid cell of ${options.gridBeats} beats was set aside; ` +
          "the occupancy grid uses quarter-beat cells.",
      );
    }
  }

  let stepBeats = 0.5;
  if (options.stepBeats !== undefined) {
    if (Number.isFinite(options.stepBeats) && options.stepBeats > 0) {
      stepBeats = options.stepBeats;
    } else {
      assumptions.push(
        `Step length of ${options.stepBeats} beats was set aside; ` +
          "step tokens read as half a beat each.",
      );
    }
  }

  let bpm: number | null = null;
  if (options.bpm !== undefined && options.bpm !== null) {
    if (Number.isFinite(options.bpm) && options.bpm > 0) {
      bpm = options.bpm;
    } else {
      assumptions.push(
        `Tempo ${options.bpm} did not read as a positive number of beats ` +
          "per minute, so time fields are left null.",
      );
    }
  }

  return {
    beatsPerBar, timeSignatureText, beatDenominator, meterSource,
    pickupBeats, gridBeats, stepBeats, bpm, assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* Normalized events                                                   */
/* ------------------------------------------------------------------ */

export type OnsetPlacement =
  | "downbeat" | "on-beat" | "half-beat" | "other-fraction";

/** Placement of a position inside the bar, by stated fractions. */
export function placementOf(positionInBar: number): OnsetPlacement {
  const fraction = positionInBar - Math.floor(positionInBar + EPS);
  if (near(positionInBar, 0)) return "downbeat";
  if (near(fraction, 0) || near(fraction, 1)) return "on-beat";
  if (near(fraction, 0.5)) return "half-beat";
  return "other-fraction";
}

export interface RhythmEvent {
  /** Position in the input, counting unread events too. */
  index: number;
  /** Position among read events, in order. */
  event: number;
  kind: "hit" | "rest";
  onsetBeat: number;
  endBeat: number;
  durationBeats: number;
  /** Bar number: 0 for the pickup segment, then 1, 2, … */
  bar: number;
  positionInBar: number;
  beatInBar: number;
  fractionInBeat: number;
  placement: OnsetPlacement;
  /** Stated accent; null where none was stated (always null on rests). */
  accent: boolean | null;
  label: string | null;
  barlineAfter: boolean;
  /** A beat boundary falls strictly inside this event. */
  crossesBeat: boolean;
  /** A bar boundary falls strictly inside this event. */
  crossesBarline: boolean;
}

export interface UnreadRhythmInput {
  index: number;
  /** The input as given, rendered for display. */
  given: string;
  reason: string;
}

interface RawEvent {
  index: number;
  kind: "hit" | "rest";
  durationBeats: number;
  accent: boolean | null;
  label: string | null;
  barlineAfter: boolean;
}

interface Normalized {
  events: RhythmEvent[];
  unread: UnreadRhythmInput[];
  assumptions: string[];
  truncated: boolean;
  requestedEvents: number;
  /** Written barlines with no preceding event, by beat position. */
  leadingBarlines: number[];
}

function renderGiven(input: RhythmEventInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  if (input.sustain) return "sustain";
  if (input.rest) return "rest";
  if (input.durationBeats !== undefined) return `${input.durationBeats} beats`;
  return "(empty object)";
}

function normalize(
  input: readonly RhythmEventInput[] | string,
  resolved: ResolvedOptions,
): Normalized {
  const context: ParseContext = {
    stepBeats: resolved.stepBeats,
    beatDenominator: resolved.beatDenominator,
  };
  const list: readonly RhythmEventInput[] =
    typeof input === "string"
      ? parseRhythmText(input, {
          stepBeats: resolved.stepBeats,
          beatDenominator: resolved.beatDenominator,
        })
      : input;
  const assumptions: string[] = [];
  const unread: UnreadRhythmInput[] = [];
  const raw: RawEvent[] = [];
  const leadingBarlineMarks: number[] = [];
  const truncated = list.length > MAX_RHYTHM_EVENTS;
  const capped = truncated ? list.slice(0, MAX_RHYTHM_EVENTS) : list;
  let assumedDurations = 0;
  let stepEvents = 0;
  let restAccents = 0;
  let overflowEvents = 0;
  let onsetCursor = 0;

  const accept = (object: RhythmEventObject, index: number, given: string) => {
    // A bare barline marker: attaches to the previous event, or is
    // recorded at the current onset when nothing precedes it.
    if (
      object.barlineAfter === true && object.durationBeats === undefined &&
      !object.rest && !object.sustain
    ) {
      const last = raw[raw.length - 1];
      if (last) last.barlineAfter = true;
      else leadingBarlineMarks.push(onsetCursor);
      return;
    }
    const duration = object.durationBeats;
    if (duration === undefined) {
      unread.push({
        index, given,
        reason: "no duration stated, so the event cannot be placed",
      });
      return;
    }
    if (!Number.isFinite(duration) || duration <= 0) {
      unread.push({
        index, given,
        reason: "duration is not a positive number of beats",
      });
      return;
    }
    if (object.assumedDuration) assumedDurations += 1;
    if (object.fromStep) stepEvents += 1;
    if (object.sustain) {
      if (overflowEvents > 0) {
        overflowEvents += 1;
        return;
      }
      const last = raw[raw.length - 1];
      if (!last || last.kind !== "hit") {
        unread.push({
          index, given,
          reason: "a sustain with no preceding hit to lengthen",
        });
        return;
      }
      last.durationBeats += duration;
      if (object.barlineAfter) last.barlineAfter = true;
      onsetCursor += duration;
      return;
    }
    if (raw.length >= MAX_RHYTHM_EVENTS) {
      // A single step string can expand past the event cap even
      // when the input list itself is short; count, do not read.
      overflowEvents += 1;
      return;
    }
    if (object.rest && object.accent !== undefined) restAccents += 1;
    raw.push({
      index,
      kind: object.rest ? "rest" : "hit",
      durationBeats: duration,
      accent: object.rest ? null : (object.accent ?? null),
      label: object.label ?? null,
      barlineAfter: object.barlineAfter === true,
    });
    onsetCursor += duration;
  };

  capped.forEach((entry, index) => {
    if (typeof entry === "number") {
      if (!Number.isFinite(entry) || entry === 0) {
        unread.push({
          index, given: renderGiven(entry),
          reason: "a numeric duration must be a nonzero number of beats",
        });
        return;
      }
      accept(
        entry > 0
          ? { durationBeats: entry }
          : { durationBeats: -entry, rest: true },
        index,
        renderGiven(entry),
      );
      return;
    }
    if (typeof entry === "string") {
      const parsed = parseRhythmText(entry, {
        stepBeats: context.stepBeats,
        beatDenominator: context.beatDenominator,
      });
      if (parsed.length === 0) {
        unread.push({
          index, given: entry,
          reason: "not a rhythm token this reading can parse",
        });
        return;
      }
      for (const piece of parsed) {
        if (typeof piece === "object") accept(piece, index, entry);
        else {
          unread.push({
            index, given: entry,
            reason: "not a rhythm token this reading can parse",
          });
        }
      }
      return;
    }
    accept(entry, index, renderGiven(entry));
  });

  if (truncated) {
    assumptions.push(
      `Input was capped at ${MAX_RHYTHM_EVENTS} events for this reading; ` +
        `${list.length - MAX_RHYTHM_EVENTS} further events are counted in ` +
        "the request total but not read.",
    );
  }
  if (overflowEvents > 0) {
    assumptions.push(
      `Expanded step tokens past the ${MAX_RHYTHM_EVENTS}-event cap were ` +
        `counted (${overflowEvents}) but not read.`,
    );
  }
  if (assumedDurations > 0) {
    assumptions.push(
      `${assumedDurations} bare rest ${assumedDurations === 1 ? "token reads" : "tokens read"} ` +
        "as one beat each, the stated token convention.",
    );
  }
  if (stepEvents > 0) {
    assumptions.push(
      `${stepEvents} step ${stepEvents === 1 ? "token carries" : "tokens carry"} ` +
        "the step length set when the text was parsed " +
        `(${resolved.stepBeats} beats for text read here).`,
    );
  }
  if (restAccents > 0) {
    assumptions.push(
      `${restAccents} ${restAccents === 1 ? "rest carries" : "rests carry"} ` +
        "a stated accent, read without one; accents belong to hits.",
    );
  }
  if (unread.length > 0) {
    assumptions.push(
      `${unread.length} ${unread.length === 1 ? "input was" : "inputs were"} ` +
        "listed unread with reasons and took no part in the reading.",
    );
  }

  const { beatsPerBar, pickupBeats } = resolved;
  const events: RhythmEvent[] = [];
  let cursor = 0;
  raw.forEach((entry, event) => {
    const onset = cursor;
    const end = onset + entry.durationBeats;
    cursor = end;
    let positionInBar =
      (((onset - pickupBeats) % beatsPerBar) + beatsPerBar) % beatsPerBar;
    if (near(positionInBar, beatsPerBar)) positionInBar = 0;
    const beatInBar = Math.floor(positionInBar + EPS);
    let fractionInBeat = positionInBar - beatInBar;
    if (near(fractionInBeat, 1)) fractionInBeat = 0;
    const bar =
      onset < pickupBeats - EPS
        ? 0
        : Math.floor((onset - pickupBeats) / beatsPerBar + EPS) + 1;
    const nextBeat = Math.floor(onset + EPS) + 1;
    const boundaryIndex =
      Math.floor((onset - pickupBeats) / beatsPerBar + EPS) + 1;
    const nextBarline = pickupBeats + boundaryIndex * beatsPerBar;
    events.push({
      index: entry.index,
      event,
      kind: entry.kind,
      onsetBeat: round6(onset),
      endBeat: round6(end),
      durationBeats: round6(entry.durationBeats),
      bar,
      positionInBar: round6(positionInBar),
      beatInBar,
      fractionInBeat: round6(fractionInBeat),
      placement: placementOf(positionInBar),
      accent: entry.accent,
      label: entry.label,
      barlineAfter: entry.barlineAfter,
      crossesBeat: nextBeat < end - EPS,
      crossesBarline: nextBarline < end - EPS,
    });
  });

  return {
    events, unread, assumptions, truncated,
    requestedEvents: list.length,
    leadingBarlines: leadingBarlineMarks.map(round4),
  };
}

function hitsOf(events: readonly RhythmEvent[]): RhythmEvent[] {
  return events.filter((e) => e.kind === "hit");
}

function restsOf(events: readonly RhythmEvent[]): RhythmEvent[] {
  return events.filter((e) => e.kind === "rest");
}

/* ------------------------------------------------------------------ */
/* Totals and durations                                                */
/* ------------------------------------------------------------------ */

export interface RhythmTotals {
  totalBeats: number;
  hitBeats: number;
  restBeats: number;
  /** Share of total beats sounding / resting; null with no beats. */
  hitShare: number | null;
  restShare: number | null;
  hitsPerBeat: number | null;
  /** Hits per bar-length of time, pickup included in the span. */
  hitsPerBar: number | null;
  /** Whole bars after the pickup segment. */
  fullBars: number;
  /** Beats left over after the pickup and whole bars. */
  remainderBeats: number;
  leadingRestBeats: number;
  trailingRestBeats: number;
}

function buildTotals(
  events: readonly RhythmEvent[],
  resolved: ResolvedOptions,
): RhythmTotals {
  const totalBeats = events.reduce((s, e) => s + e.durationBeats, 0);
  const hitBeats = hitsOf(events).reduce((s, e) => s + e.durationBeats, 0);
  const restBeats = totalBeats - hitBeats;
  const afterPickup = Math.max(0, totalBeats - resolved.pickupBeats);
  const fullBars = Math.floor(afterPickup / resolved.beatsPerBar + EPS);
  let leading = 0;
  for (const event of events) {
    if (event.kind !== "rest") break;
    leading += event.durationBeats;
  }
  let trailing = 0;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i].kind !== "rest") break;
    trailing += events[i].durationBeats;
  }
  const share = (n: number): number | null =>
    totalBeats === 0 ? null : round2(n / totalBeats);
  return {
    totalBeats: round4(totalBeats),
    hitBeats: round4(hitBeats),
    restBeats: round4(restBeats),
    hitShare: share(hitBeats),
    restShare: share(restBeats),
    hitsPerBeat:
      totalBeats === 0 ? null : round4(hitsOf(events).length / totalBeats),
    hitsPerBar:
      totalBeats === 0
        ? null
        : round4(hitsOf(events).length / (totalBeats / resolved.beatsPerBar)),
    fullBars,
    remainderBeats: round4(afterPickup - fullBars * resolved.beatsPerBar),
    leadingRestBeats: round4(leading),
    trailingRestBeats: round4(trailing),
  };
}

export interface DurationUse {
  beats: number;
  count: number;
  share: number;
}

export interface DurationStats {
  count: number;
  totalBeats: number;
  meanBeats: number | null;
  medianBeats: number | null;
  shortestBeats: number | null;
  longestBeats: number | null;
  distinctDurations: number;
  /** Duration values heard, shortest first. */
  use: DurationUse[];
  /** Most-heard durations; every tie is listed, shortest first. */
  mostHeard: DurationUse[];
}

function medianOf(sorted: readonly number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function durationStats(durations: readonly number[]): DurationStats {
  const byValue = new Map<string, DurationUse>();
  for (const beats of durations) {
    const key = beats.toFixed(6);
    const use = byValue.get(key);
    if (use) use.count += 1;
    else byValue.set(key, { beats: round4(beats), count: 1, share: 0 });
  }
  const use = [...byValue.values()].sort((a, b) => a.beats - b.beats);
  for (const entry of use) {
    entry.share = durations.length === 0 ? 0 : round2(entry.count / durations.length);
  }
  const sorted = [...durations].sort((a, b) => a - b);
  const total = durations.reduce((s, d) => s + d, 0);
  const most = use.length === 0 ? 0 : Math.max(...use.map((u) => u.count));
  return {
    count: durations.length,
    totalBeats: round4(total),
    meanBeats: durations.length === 0 ? null : round4(total / durations.length),
    medianBeats: durations.length === 0 ? null : round4(medianOf(sorted)),
    shortestBeats: durations.length === 0 ? null : round4(sorted[0]),
    longestBeats:
      durations.length === 0 ? null : round4(sorted[sorted.length - 1]),
    distinctDurations: use.length,
    use,
    mostHeard: use.filter((u) => u.count === most),
  };
}

/* ------------------------------------------------------------------ */
/* Inter-onset intervals                                               */
/* ------------------------------------------------------------------ */

export interface InterOnsetReading {
  /** Beats from each hit onset to the next hit onset, in order. */
  intervals: number[];
  count: number;
  meanBeats: number | null;
  medianBeats: number | null;
  shortestBeats: number | null;
  longestBeats: number | null;
  distinctIntervals: number;
  use: DurationUse[];
  mostHeard: DurationUse[];
  /**
   * True when every interval is the same length; null with fewer
   * than two intervals, where evenness has nothing to compare.
   */
  even: boolean | null;
  /** Population standard deviation of interval length, in beats. */
  spreadBeats: number | null;
  /** Spread divided by the mean: 0 is perfectly even spacing. */
  variationRatio: number | null;
  /**
   * Written long-short pairing: non-overlapping consecutive
   * interval pairs that together span one beat, read in order.
   * This describes the written intervals, not performed swing.
   */
  longShortPairs: {
    pairs: number;
    longFirst: number;
    shortFirst: number;
    evenPairs: number;
    /** Mean of first divided by second across those pairs. */
    meanFirstToSecondRatio: number | null;
  };
}

function buildInterOnset(hits: readonly RhythmEvent[]): InterOnsetReading {
  const intervals: number[] = [];
  for (let i = 1; i < hits.length; i += 1) {
    intervals.push(round4(hits[i].onsetBeat - hits[i - 1].onsetBeat));
  }
  const stats = durationStats(intervals);
  const mean = stats.meanBeats;
  const spread =
    intervals.length === 0 || mean === null
      ? null
      : Math.sqrt(
          intervals.reduce((s, d) => s + (d - mean) ** 2, 0) / intervals.length,
        );
  let pairs = 0;
  let longFirst = 0;
  let shortFirst = 0;
  let evenPairs = 0;
  let ratioSum = 0;
  for (let i = 0; i + 1 < intervals.length; i += 2) {
    const first = intervals[i];
    const second = intervals[i + 1];
    if (!near(first + second, 1)) continue;
    pairs += 1;
    ratioSum += first / second;
    if (near(first, second)) evenPairs += 1;
    else if (first > second) longFirst += 1;
    else shortFirst += 1;
  }
  return {
    intervals,
    count: intervals.length,
    meanBeats: mean,
    medianBeats: stats.medianBeats,
    shortestBeats: stats.shortestBeats,
    longestBeats: stats.longestBeats,
    distinctIntervals: stats.distinctDurations,
    use: stats.use,
    mostHeard: stats.mostHeard,
    even:
      intervals.length < 2
        ? null
        : intervals.every((d) => near(d, intervals[0])),
    spreadBeats: spread === null ? null : round4(spread),
    variationRatio:
      spread === null || mean === null || mean === 0
        ? null
        : round4(spread / mean),
    longShortPairs: {
      pairs, longFirst, shortFirst, evenPairs,
      meanFirstToSecondRatio: pairs === 0 ? null : round4(ratioSum / pairs),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Placement, offbeat sustain, accents                                 */
/* ------------------------------------------------------------------ */

export interface PlacementCounts {
  downbeat: number;
  onBeat: number;
  halfBeat: number;
  otherFraction: number;
  total: number;
  shares: {
    downbeat: number | null;
    onBeat: number | null;
    halfBeat: number | null;
    otherFraction: number | null;
  };
}

function placementCounts(events: readonly RhythmEvent[]): PlacementCounts {
  const counts = { downbeat: 0, onBeat: 0, halfBeat: 0, otherFraction: 0 };
  for (const event of events) {
    if (event.placement === "downbeat") counts.downbeat += 1;
    else if (event.placement === "on-beat") counts.onBeat += 1;
    else if (event.placement === "half-beat") counts.halfBeat += 1;
    else counts.otherFraction += 1;
  }
  const total = events.length;
  const share = (n: number): number | null =>
    total === 0 ? null : round2(n / total);
  return {
    ...counts,
    total,
    shares: {
      downbeat: share(counts.downbeat),
      onBeat: share(counts.onBeat),
      halfBeat: share(counts.halfBeat),
      otherFraction: share(counts.otherFraction),
    },
  };
}

export interface OffbeatReading {
  /** Hits starting off the beat (half-beat or other fraction). */
  offbeatHits: number;
  /**
   * Hits starting off the beat and still sounding when the next
   * beat arrives, by read-event position. The operational count
   * defined in the module header.
   */
  offbeatSustainedAcrossBeat: number[];
  /** Hits with a beat boundary strictly inside them. */
  hitsCrossingBeat: number[];
  /** Hits with a bar boundary strictly inside them. */
  hitsCrossingBarline: number[];
  /** Rests starting on the downbeat. */
  restsOnDownbeat: number;
  /** Longest rest, by read-event position; null with no rests. */
  longestRest: { event: number; beats: number; onsetBeat: number } | null;
}

function buildOffbeat(events: readonly RhythmEvent[]): OffbeatReading {
  const hits = hitsOf(events);
  const rests = restsOf(events);
  const longest = rests.reduce<RhythmEvent | null>(
    (best, rest) =>
      best === null || rest.durationBeats > best.durationBeats ? rest : best,
    null,
  );
  return {
    offbeatHits: hits.filter(
      (h) => h.placement === "half-beat" || h.placement === "other-fraction",
    ).length,
    offbeatSustainedAcrossBeat: hits
      .filter(
        (h) =>
          (h.placement === "half-beat" || h.placement === "other-fraction") &&
          h.crossesBeat,
      )
      .map((h) => h.event),
    hitsCrossingBeat: hits.filter((h) => h.crossesBeat).map((h) => h.event),
    hitsCrossingBarline: hits
      .filter((h) => h.crossesBarline)
      .map((h) => h.event),
    restsOnDownbeat: rests.filter((r) => r.placement === "downbeat").length,
    longestRest:
      longest === null
        ? null
        : {
            event: longest.event,
            beats: longest.durationBeats,
            onsetBeat: longest.onsetBeat,
          },
  };
}

export interface AccentReading {
  statedAccents: number;
  statedPlain: number;
  /** Hits with no accent stated either way. */
  unknown: number;
  accentedOnDownbeat: number;
  accentedOnBeat: number;
  accentedOffbeat: number;
  /** Accented share of hits whose accent was stated; null if none. */
  accentedShareOfStated: number | null;
}

function buildAccents(hits: readonly RhythmEvent[]): AccentReading {
  const accented = hits.filter((h) => h.accent === true);
  const plain = hits.filter((h) => h.accent === false);
  const stated = accented.length + plain.length;
  return {
    statedAccents: accented.length,
    statedPlain: plain.length,
    unknown: hits.length - stated,
    accentedOnDownbeat: accented.filter((h) => h.placement === "downbeat")
      .length,
    accentedOnBeat: accented.filter((h) => h.placement === "on-beat").length,
    accentedOffbeat: accented.filter(
      (h) => h.placement === "half-beat" || h.placement === "other-fraction",
    ).length,
    accentedShareOfStated:
      stated === 0 ? null : round2(accented.length / stated),
  };
}

/* ------------------------------------------------------------------ */
/* Bars                                                                */
/* ------------------------------------------------------------------ */

export interface BarReading {
  /** Bar number: 0 for the pickup segment, then 1, 2, … */
  bar: number;
  kind: "pickup" | "full" | "partial-final";
  startBeat: number;
  endBeat: number;
  lengthBeats: number;
  /** Length a full segment of this kind would have. */
  expectedBeats: number;
  /** Hits starting in this bar. */
  hitCount: number;
  restCount: number;
  /** Sounding / resting beats inside the bar, overlaps clipped. */
  hitBeats: number;
  restBeats: number;
  /** Hit onset positions inside the bar, in order. */
  onsetPositionsInBar: number[];
  /**
   * Hit pattern as "position+duration" pairs, rests left as the
   * gaps between them; "empty" for a bar with no hit onsets.
   */
  patternSignature: string;
}

export interface RepeatedBarPattern {
  patternSignature: string;
  bars: number[];
  count: number;
}

export interface BarsReading {
  bars: BarReading[];
  barCount: number;
  truncated: boolean;
  /** Bar patterns heard more than once, earliest bar first. */
  repeatedPatterns: RepeatedBarPattern[];
  /** Most / fewest hit onsets among full bars (all bars if none full). */
  densestBars: number[];
  sparsestBars: number[];
}

function buildBars(
  events: readonly RhythmEvent[],
  totalBeats: number,
  resolved: ResolvedOptions,
): BarsReading {
  const { beatsPerBar, pickupBeats } = resolved;
  interface Segment {
    bar: number;
    kind: BarReading["kind"];
    start: number;
    end: number;
    expected: number;
  }
  const segments: Segment[] = [];
  if (totalBeats > EPS) {
    if (pickupBeats > EPS) {
      segments.push({
        bar: 0, kind: "pickup", start: 0,
        end: Math.min(pickupBeats, totalBeats), expected: pickupBeats,
      });
    }
    let start = pickupBeats;
    let bar = 1;
    while (start < totalBeats - EPS) {
      const end = Math.min(start + beatsPerBar, totalBeats);
      segments.push({
        bar,
        kind: near(end - start, beatsPerBar) ? "full" : "partial-final",
        start, end, expected: beatsPerBar,
      });
      start = end;
      bar += 1;
    }
  }

  // One pass over events: onsets land in one segment each, and
  // sounding/resting overlap is distributed across the segments an
  // event spans, so long spans stay linear in bars plus events.
  const segmentIndexOf = (beat: number): number => {
    if (pickupBeats > EPS && beat < pickupBeats - EPS) return 0;
    const base = pickupBeats > EPS ? 1 : 0;
    return base + Math.floor((beat - pickupBeats) / beatsPerBar + EPS);
  };
  const startingBySegment: RhythmEvent[][] = segments.map(() => []);
  const hitBeatsBySegment = new Array<number>(segments.length).fill(0);
  const restBeatsBySegment = new Array<number>(segments.length).fill(0);
  for (const event of events) {
    const onsetSegment = segmentIndexOf(event.onsetBeat);
    if (onsetSegment >= 0 && onsetSegment < segments.length) {
      startingBySegment[onsetSegment].push(event);
    }
    const endSegment = Math.min(
      segmentIndexOf(Math.max(event.onsetBeat, event.endBeat - EPS)),
      segments.length - 1,
    );
    for (let i = Math.max(0, onsetSegment); i <= endSegment; i += 1) {
      const segment = segments[i];
      const overlap =
        Math.min(event.endBeat, segment.end) -
        Math.max(event.onsetBeat, segment.start);
      if (overlap <= EPS) continue;
      if (event.kind === "hit") hitBeatsBySegment[i] += overlap;
      else restBeatsBySegment[i] += overlap;
    }
  }

  const bars: BarReading[] = segments.map((segment, i) => {
    const starting = startingBySegment[i];
    const startingHits = starting.filter((e) => e.kind === "hit");
    return {
      bar: segment.bar,
      kind: segment.kind,
      startBeat: round4(segment.start),
      endBeat: round4(segment.end),
      lengthBeats: round4(segment.end - segment.start),
      expectedBeats: round4(segment.expected),
      hitCount: startingHits.length,
      restCount: starting.length - startingHits.length,
      hitBeats: round4(hitBeatsBySegment[i]),
      restBeats: round4(restBeatsBySegment[i]),
      onsetPositionsInBar: startingHits.map((h) => round4(h.positionInBar)),
      patternSignature:
        startingHits.length === 0
          ? "empty"
          : startingHits
              .map((h) => `${round4(h.positionInBar)}+${round4(h.durationBeats)}`)
              .join(","),
    };
  });

  const bySignature = new Map<string, number[]>();
  for (const bar of bars) {
    const group = bySignature.get(bar.patternSignature);
    if (group) group.push(bar.bar);
    else bySignature.set(bar.patternSignature, [bar.bar]);
  }
  const repeatedPatterns = [...bySignature.entries()]
    .filter(([, group]) => group.length >= 2)
    .map(([patternSignature, group]) => ({
      patternSignature, bars: group, count: group.length,
    }))
    .sort((a, b) => a.bars[0] - b.bars[0]);

  const full = bars.filter((b) => b.kind === "full");
  const compared = full.length > 0 ? full : bars;
  const mostHits =
    compared.length === 0
      ? null
      : Math.max(...compared.map((c) => c.hitCount));
  const fewestHits =
    compared.length === 0
      ? null
      : Math.min(...compared.map((c) => c.hitCount));
  const densest = compared
    .filter((b) => b.hitCount === mostHits)
    .map((b) => b.bar);
  const sparsest = compared
    .filter((b) => b.hitCount === fewestHits)
    .map((b) => b.bar);

  return {
    bars: bars.slice(0, MAX_BARS_LISTED),
    barCount: bars.length,
    truncated: bars.length > MAX_BARS_LISTED,
    repeatedPatterns,
    densestBars: densest,
    sparsestBars: sparsest,
  };
}

/* ------------------------------------------------------------------ */
/* Grid occupancy                                                      */
/* ------------------------------------------------------------------ */

export interface GridReading {
  gridBeats: number;
  /** Cells the whole span would need at this grid length. */
  cells: number;
  /**
   * One character per cell: "X" accented onset, "x" hit onset,
   * "-" hit sustained, "." rest. Null when the span or an event
   * boundary falls off the grid, or the span needs too many cells;
   * the reason is stated rather than the rhythm being moved.
   */
  occupancy: string | null;
  occupancyNote: string | null;
  hitsOnGrid: number;
  hitsOffGrid: number;
  eventsOffGrid: number;
}

function onGrid(value: number, gridBeats: number): boolean {
  // Six-place event beats put a triplet third a millionth of a
  // beat from the exact fraction; grid membership allows for that.
  return Math.abs(value / gridBeats - Math.round(value / gridBeats)) < 1e-4;
}

function buildGrid(
  events: readonly RhythmEvent[],
  totalBeats: number,
  resolved: ResolvedOptions,
): GridReading {
  const { gridBeats } = resolved;
  const cells = totalBeats === 0 ? 0 : Math.ceil(totalBeats / gridBeats - EPS);
  const hits = hitsOf(events);
  const hitsOnGrid = hits.filter((h) => onGrid(h.onsetBeat, gridBeats)).length;
  const eventsOffGrid = events.filter(
    (e) => !onGrid(e.onsetBeat, gridBeats) || !onGrid(e.endBeat, gridBeats),
  ).length;

  let occupancy: string | null = null;
  let occupancyNote: string | null = null;
  if (totalBeats === 0) {
    occupancyNote = "No beats to draw on the grid.";
  } else if (!onGrid(totalBeats, gridBeats)) {
    occupancyNote =
      `The ${round4(totalBeats)}-beat span does not divide into ` +
      `${gridBeats}-beat cells, so no occupancy string is drawn.`;
  } else if (eventsOffGrid > 0) {
    occupancyNote =
      `${eventsOffGrid} ${eventsOffGrid === 1 ? "event boundary falls" : "event boundaries fall"} ` +
      `off the ${gridBeats}-beat grid, so no occupancy string is drawn; ` +
      "the rhythm is reported where it was written, not moved onto the grid.";
  } else if (cells > MAX_GRID_CELLS) {
    occupancyNote =
      `The span would need ${cells} cells, past the ${MAX_GRID_CELLS}-cell ` +
      "drawing cap, so no occupancy string is drawn.";
  } else {
    const chars = new Array<string>(cells).fill(".");
    for (const event of events) {
      const first = Math.round(event.onsetBeat / gridBeats);
      const last = Math.round(event.endBeat / gridBeats);
      for (let cell = first; cell < last; cell += 1) {
        if (event.kind === "rest") chars[cell] = ".";
        else if (cell === first) chars[cell] = event.accent ? "X" : "x";
        else chars[cell] = "-";
      }
    }
    occupancy = chars.join("");
  }

  return {
    gridBeats,
    cells,
    occupancy,
    occupancyNote,
    hitsOnGrid,
    hitsOffGrid: hits.length - hitsOnGrid,
    eventsOffGrid,
  };
}

/* ------------------------------------------------------------------ */
/* Repeated event patterns                                             */
/* ------------------------------------------------------------------ */

export interface PatternOccurrence {
  /** Read-event position where the pattern starts. */
  event: number;
  onsetBeat: number;
}

export interface RepeatedPattern {
  /** Events in the pattern. */
  eventLength: number;
  /** Pattern as "hit:1,rest:0.5,hit:0.5" kind:duration pairs. */
  signature: string;
  occurrences: PatternOccurrence[];
  /**
   * True when every occurrence sits inside an occurrence of a
   * longer repeated pattern also reported, so the shorter pattern
   * is part of the longer one rather than a separate return.
   */
  containedInLonger: boolean;
}

export interface PatternsReading {
  /** Event lengths actually searched, after setting invalid ones aside. */
  searchedEventLengths: number[];
  /** Repeated patterns found at those lengths, before the list cap. */
  patternCount: number;
  /** Longest length at which a pattern repeats; null when none does. */
  longestRepeatedEventLength: number | null;
  patterns: RepeatedPattern[];
  truncated: boolean;
}

function buildPatterns(
  events: readonly RhythmEvent[],
  lengths: readonly number[],
): PatternsReading {
  const searched = [...new Set(lengths)]
    .filter((n) => Number.isInteger(n) && n >= 2 && n <= 12)
    .sort((a, b) => a - b);
  const keyOf = (event: RhythmEvent): string =>
    `${event.kind}:${event.durationBeats.toFixed(6)}`;
  const found: RepeatedPattern[] = [];
  for (const eventLength of searched) {
    const byPattern = new Map<string, number[]>();
    for (let start = 0; start + eventLength <= events.length; start += 1) {
      const signature = events
        .slice(start, start + eventLength)
        .map(keyOf)
        .join(",");
      const starts = byPattern.get(signature);
      if (starts) starts.push(start);
      else byPattern.set(signature, [start]);
    }
    for (const [signature, starts] of byPattern) {
      if (starts.length < 2) continue;
      found.push({
        eventLength,
        signature: signature
          .split(",")
          .map((part) => {
            const [kind, beats] = part.split(":");
            return `${kind}:${round4(Number(beats))}`;
          })
          .join(","),
        occurrences: starts.map((event) => ({
          event, onsetBeat: events[event].onsetBeat,
        })),
        containedInLonger: false,
      });
    }
  }
  for (const pattern of found) {
    const covered = new Array<boolean>(events.length).fill(false);
    for (const longer of found) {
      if (longer.eventLength <= pattern.eventLength) continue;
      for (const occurrence of longer.occurrences) {
        const lastStart =
          occurrence.event + longer.eventLength - pattern.eventLength;
        for (let start = occurrence.event; start <= lastStart; start += 1) {
          covered[start] = true;
        }
      }
    }
    pattern.containedInLonger = pattern.occurrences.every(
      (occurrence) => covered[occurrence.event],
    );
  }
  // Longest patterns first, then earliest first occurrence: a
  // reading order, stated here, not a ranking of importance.
  found.sort(
    (a, b) =>
      b.eventLength - a.eventLength ||
      a.occurrences[0].event - b.occurrences[0].event ||
      a.signature.localeCompare(b.signature),
  );
  return {
    searchedEventLengths: searched,
    patternCount: found.length,
    longestRepeatedEventLength:
      found.length === 0
        ? null
        : Math.max(...found.map((p) => p.eventLength)),
    patterns: found.slice(0, MAX_PATTERNS_LISTED),
    truncated: found.length > MAX_PATTERNS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* Additive groupings and named patterns                               */
/* ------------------------------------------------------------------ */

/**
 * Every way to divide a bar into groups of two and three beats,
 * smallest first group first: groupingPartitions(7) is
 * [[2,2,3],[2,3,2],[3,2,2]]. Empty where no such division exists.
 */
export function groupingPartitions(beatsPerBar: number): number[][] {
  if (!Number.isInteger(beatsPerBar) || beatsPerBar < 2 || beatsPerBar > 16) {
    return [];
  }
  const partitions: number[][] = [];
  const walk = (remaining: number, prefix: number[]) => {
    if (remaining === 0) {
      partitions.push([...prefix]);
      return;
    }
    for (const group of [2, 3]) {
      if (group > remaining) continue;
      prefix.push(group);
      walk(remaining - group, prefix);
      prefix.pop();
    }
  };
  walk(beatsPerBar, []);
  return partitions;
}

export interface GroupingCandidate {
  groups: number[];
  /** Group-start positions inside the bar, downbeat included. */
  boundaries: number[];
  /** Boundaries where at least one hit starts, across all bars. */
  boundariesWithHitOnset: number;
  boundariesTotal: number;
  allBoundariesHaveHitOnset: boolean;
}

function buildGroupings(
  hits: readonly RhythmEvent[],
  resolved: ResolvedOptions,
): GroupingCandidate[] {
  const onsetPositions = new Set(
    hits.map((h) => h.positionInBar.toFixed(6)),
  );
  return groupingPartitions(resolved.beatsPerBar).map((groups) => {
    const boundaries: number[] = [];
    let cursor = 0;
    for (const group of groups) {
      boundaries.push(cursor);
      cursor += group;
    }
    const withOnset = boundaries.filter((boundary) =>
      onsetPositions.has(boundary.toFixed(6)),
    ).length;
    return {
      groups,
      boundaries,
      boundariesWithHitOnset: withOnset,
      boundariesTotal: boundaries.length,
      allBoundariesHaveHitOnset: withOnset === boundaries.length,
    };
  });
}

export interface NamedRhythmPattern {
  id: string;
  name: string;
  /** Cycle length in beats the onset set repeats over. */
  cycleBeats: number;
  /** Hit onsets inside one cycle, in beats from the cycle start. */
  onsets: readonly number[];
  note: string;
}

/**
 * Onset sets commonly called by these names, stated as exact beat
 * positions so a match can be checked rather than asserted. A match
 * is an onset-set match only; durations and arrangement are aside.
 */
export const NAMED_RHYTHM_PATTERNS: readonly NamedRhythmPattern[] = [
  {
    id: "four-on-the-floor", name: "four on the floor",
    cycleBeats: 4, onsets: [0, 1, 2, 3],
    note: "A hit on every beat of a four-beat cycle.",
  },
  {
    id: "backbeat", name: "backbeat",
    cycleBeats: 4, onsets: [1, 3],
    note: "Hits on beats two and four of a four-beat cycle.",
  },
  {
    id: "two-beat-march", name: "two-beat march pattern",
    cycleBeats: 4, onsets: [0, 2],
    note: "Hits on beats one and three of a four-beat cycle.",
  },
  {
    id: "waltz-downbeat", name: "waltz downbeat pattern",
    cycleBeats: 3, onsets: [0],
    note: "One hit on the downbeat of a three-beat cycle.",
  },
  {
    id: "tresillo", name: "tresillo",
    cycleBeats: 4, onsets: [0, 1.5, 3],
    note: "Three hits dividing four beats as 1.5 + 1.5 + 1.",
  },
  {
    id: "habanera", name: "habanera cell",
    cycleBeats: 2, onsets: [0, 0.75, 1, 1.5],
    note: "Four hits dividing two beats as 0.75 + 0.25 + 0.5 + 0.5.",
  },
  {
    id: "son-clave-3-2", name: "son clave, 3-2 side order",
    cycleBeats: 8, onsets: [0, 1.5, 3, 5, 6],
    note: "Five hits over eight beats, three in the first half.",
  },
  {
    id: "son-clave-2-3", name: "son clave, 2-3 side order",
    cycleBeats: 8, onsets: [1, 2, 4, 5.5, 7],
    note: "Five hits over eight beats, two in the first half.",
  },
  {
    id: "rumba-clave-3-2", name: "rumba clave, 3-2 side order",
    cycleBeats: 8, onsets: [0, 1.5, 3.5, 5, 6],
    note: "As son clave 3-2 with the third hit half a beat later.",
  },
];

export interface NamedPatternMatch {
  id: string;
  name: string;
  cycleBeats: number;
  onsets: number[];
  /** Whole cycles the stated span covers. */
  cycles: number;
  note: string;
}

function buildNamedMatches(
  hits: readonly RhythmEvent[],
  totalBeats: number,
  resolved: ResolvedOptions,
): NamedPatternMatch[] {
  const span = totalBeats - resolved.pickupBeats;
  if (span <= EPS || hits.length === 0) return [];
  const relative = hits.map((h) => h.onsetBeat - resolved.pickupBeats);
  if (relative.some((onset) => onset < -EPS)) return [];
  const matches: NamedPatternMatch[] = [];
  for (const pattern of NAMED_RHYTHM_PATTERNS) {
    const cycles = span / pattern.cycleBeats;
    if (!near(cycles, Math.round(cycles)) || cycles < 1) continue;
    const wholeCycles = Math.round(cycles);
    if (hits.length !== pattern.onsets.length * wholeCycles) continue;
    const exact = relative.every((onset, i) => {
      const expected =
        Math.floor(i / pattern.onsets.length) * pattern.cycleBeats +
        pattern.onsets[i % pattern.onsets.length];
      return near(onset, expected);
    });
    if (!exact) continue;
    matches.push({
      id: pattern.id,
      name: pattern.name,
      cycleBeats: pattern.cycleBeats,
      onsets: [...pattern.onsets],
      cycles: wholeCycles,
      note: pattern.note,
    });
  }
  return matches;
}

/* ------------------------------------------------------------------ */
/* Duration fractions                                                  */
/* ------------------------------------------------------------------ */

export interface BeatFraction {
  numerator: number;
  denominator: number;
  text: string;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * A duration as a reduced fraction of a beat, smallest denominator
 * up to 24 that states it within a ten-thousandth of a beat; null where
 * no such fraction states it, rather than a near miss being named.
 */
export function fractionOf(beats: number): BeatFraction | null {
  if (!Number.isFinite(beats) || beats <= 0) return null;
  for (let denominator = 1; denominator <= 24; denominator += 1) {
    const numerator = Math.round(beats * denominator);
    if (numerator < 1) continue;
    if (Math.abs(numerator / denominator - beats) >= 1e-4) continue;
    const divisor = gcd(numerator, denominator);
    const reducedNumerator = numerator / divisor;
    const reducedDenominator = denominator / divisor;
    return {
      numerator: reducedNumerator,
      denominator: reducedDenominator,
      text:
        reducedDenominator === 1
          ? `${reducedNumerator}`
          : `${reducedNumerator}/${reducedDenominator}`,
    };
  }
  return null;
}

export type DurationFamily = "binary" | "triplet-family" | "other-fraction";

/**
 * Fraction family of a duration: a power-of-two denominator is
 * binary (halves, quarters), a denominator divisible by three is
 * triplet-family, and anything else — fifths, sevenths, durations
 * no small fraction states — is other-fraction.
 */
export function durationFamilyOf(beats: number): DurationFamily {
  const fraction = fractionOf(beats);
  if (fraction === null) return "other-fraction";
  const { denominator } = fraction;
  if ((denominator & (denominator - 1)) === 0) return "binary";
  if (denominator % 3 === 0) return "triplet-family";
  return "other-fraction";
}

export interface FractionReading {
  /** Hit durations by fraction family. */
  hitFamilies: Record<DurationFamily, number>;
  restFamilies: Record<DurationFamily, number>;
  /** Hit durations as fractions, shortest first; unstated as null. */
  hitFractions: { beats: number; fraction: string | null; count: number }[];
}

function buildFractions(events: readonly RhythmEvent[]): FractionReading {
  const families = (subset: readonly RhythmEvent[]) => {
    const counts: Record<DurationFamily, number> = {
      binary: 0, "triplet-family": 0, "other-fraction": 0,
    };
    for (const event of subset) counts[durationFamilyOf(event.durationBeats)] += 1;
    return counts;
  };
  const byDuration = new Map<string, FractionReading["hitFractions"][number]>();
  for (const hit of hitsOf(events)) {
    const key = hit.durationBeats.toFixed(6);
    const entry = byDuration.get(key);
    if (entry) entry.count += 1;
    else {
      byDuration.set(key, {
        beats: hit.durationBeats,
        fraction: fractionOf(hit.durationBeats)?.text ?? null,
        count: 1,
      });
    }
  }
  return {
    hitFamilies: families(hitsOf(events)),
    restFamilies: families(restsOf(events)),
    hitFractions: [...byDuration.values()].sort((a, b) => a.beats - b.beats),
  };
}

/* ------------------------------------------------------------------ */
/* Halves, written barlines, tempo                                     */
/* ------------------------------------------------------------------ */

export interface HalvesReading {
  /** Hit onsets before / at-or-after the midpoint beat. */
  firstHalfHits: number;
  secondHalfHits: number;
  midpointBeat: number | null;
}

function buildHalves(
  hits: readonly RhythmEvent[],
  totalBeats: number,
): HalvesReading {
  if (totalBeats === 0) {
    return { firstHalfHits: 0, secondHalfHits: 0, midpointBeat: null };
  }
  const midpoint = totalBeats / 2;
  const first = hits.filter((h) => h.onsetBeat < midpoint - EPS).length;
  return {
    firstHalfHits: first,
    secondHalfHits: hits.length - first,
    midpointBeat: round4(midpoint),
  };
}

export interface WrittenBarlines {
  count: number;
  positions: number[];
  /** Barlines landing on a meter boundary (pickup offset included). */
  coincidingWithMeter: number;
  elsewhere: number;
}

function buildWrittenBarlines(
  events: readonly RhythmEvent[],
  leadingBarlines: readonly number[],
  resolved: ResolvedOptions,
): WrittenBarlines {
  const positions = [
    ...leadingBarlines,
    ...events.filter((e) => e.barlineAfter).map((e) => round4(e.endBeat)),
  ].sort((a, b) => a - b);
  const coinciding = positions.filter((position) => {
    const cycles = (position - resolved.pickupBeats) / resolved.beatsPerBar;
    return cycles >= -EPS && near(cycles, Math.round(cycles));
  }).length;
  return {
    count: positions.length,
    positions,
    coincidingWithMeter: coinciding,
    elsewhere: positions.length - coinciding,
  };
}

export interface TempoReading {
  bpm: number | null;
  secondsPerBeat: number | null;
  secondsPerBar: number | null;
  totalSeconds: number | null;
  hitsPerMinute: number | null;
}

function buildTempo(
  hitCount: number,
  totalBeats: number,
  resolved: ResolvedOptions,
): TempoReading {
  if (resolved.bpm === null) {
    return {
      bpm: null, secondsPerBeat: null, secondsPerBar: null,
      totalSeconds: null, hitsPerMinute: null,
    };
  }
  const secondsPerBeat = 60 / resolved.bpm;
  return {
    bpm: resolved.bpm,
    secondsPerBeat: round4(secondsPerBeat),
    secondsPerBar: round4(secondsPerBeat * resolved.beatsPerBar),
    totalSeconds: round4(secondsPerBeat * totalBeats),
    hitsPerMinute:
      totalBeats === 0
        ? null
        : round4(hitCount / ((secondsPerBeat * totalBeats) / 60)),
  };
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface RhythmPatternReading {
  /** Events the caller supplied, before any cap. */
  requestedEvents: number;
  truncated: boolean;
  events: RhythmEvent[];
  unread: UnreadRhythmInput[];
  hitCount: number;
  restCount: number;
  meter: {
    beatsPerBar: number;
    timeSignatureText: string | null;
    beatDenominator: number;
    source: MeterSource;
    pickupBeats: number;
  };
  totals: RhythmTotals;
  hitDurations: DurationStats;
  restDurations: DurationStats;
  interOnset: InterOnsetReading;
  hitPlacement: PlacementCounts;
  restPlacement: PlacementCounts;
  offbeat: OffbeatReading;
  accents: AccentReading;
  bars: BarsReading;
  grid: GridReading;
  patterns: PatternsReading;
  /** Additive 2-and-3 groupings of the bar, all of them. */
  groupings: GroupingCandidate[];
  /** Named onset patterns matched exactly, all of them. */
  namedMatches: NamedPatternMatch[];
  fractions: FractionReading;
  halves: HalvesReading;
  writtenBarlines: WrittenBarlines;
  tempo: TempoReading;
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeRhythmPattern(
  input: readonly RhythmEventInput[] | string,
  options: RhythmOptions = {},
): RhythmPatternReading {
  const resolved = resolveOptions(options);
  const { events, unread, assumptions, truncated, requestedEvents, leadingBarlines } =
    normalize(input, resolved);
  const allAssumptions = [...resolved.assumptions, ...assumptions];
  const hits = hitsOf(events);
  const rests = restsOf(events);
  const totals = buildTotals(events, resolved);
  const requestedLengths = options.patternEventLengths ?? [2, 3, 4];
  const patterns = buildPatterns(events, requestedLengths);
  const setAsideLengths = requestedLengths.filter(
    (n) => !patterns.searchedEventLengths.includes(n),
  );
  if (setAsideLengths.length > 0) {
    allAssumptions.push(
      `Pattern lengths ${setAsideLengths.join(", ")} sit outside 2–12 events ` +
        "and were set aside.",
    );
  }
  const bars = buildBars(events, totals.totalBeats, resolved);
  const namedMatches = buildNamedMatches(hits, totals.totalBeats, resolved);

  const label =
    events.length === 0
      ? "No rhythmic events to read; unread input is counted as given."
      : `${hits.length} ${hits.length === 1 ? "hit" : "hits"} and ` +
        `${rests.length} ${rests.length === 1 ? "rest" : "rests"} over ` +
        `${totals.totalBeats} beats in ${bars.barCount} ` +
        `${bars.barCount === 1 ? "bar" : "bars"}` +
        (namedMatches.length > 0
          ? `; onsets match ${namedMatches.map((m) => m.name).join(", ")}`
          : "") +
        "; placements and patterns are described, not graded.";

  return {
    requestedEvents,
    truncated,
    events,
    unread,
    hitCount: hits.length,
    restCount: rests.length,
    meter: {
      beatsPerBar: resolved.beatsPerBar,
      timeSignatureText: resolved.timeSignatureText,
      beatDenominator: resolved.beatDenominator,
      source: resolved.meterSource,
      pickupBeats: resolved.pickupBeats,
    },
    totals,
    hitDurations: durationStats(hits.map((h) => h.durationBeats)),
    restDurations: durationStats(rests.map((r) => r.durationBeats)),
    interOnset: buildInterOnset(hits),
    hitPlacement: placementCounts(hits),
    restPlacement: placementCounts(rests),
    offbeat: buildOffbeat(events),
    accents: buildAccents(hits),
    bars,
    grid: buildGrid(events, totals.totalBeats, resolved),
    patterns,
    groupings: buildGroupings(hits, resolved),
    namedMatches,
    fractions: buildFractions(events),
    halves: buildHalves(hits, totals.totalBeats),
    writtenBarlines: buildWrittenBarlines(events, leadingBarlines, resolved),
    tempo: buildTempo(hits.length, totals.totalBeats, resolved),
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeRhythmPattern. */
export const describeRhythm = describeRhythmPattern;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedRhythm {
  /** Events in order; labels, accents, and barlines carried through. */
  events: RhythmEventObject[];
  unread: UnreadRhythmInput[];
  /** What was done, in plain words. */
  description: string;
}

function toObjects(
  events: readonly RhythmEvent[],
  map: (event: RhythmEvent) => RhythmEventObject,
): RhythmEventObject[] {
  return events.map((event) => {
    const object = map(event);
    if (event.label !== null) object.label = event.label;
    if (event.barlineAfter) object.barlineAfter = true;
    return object;
  });
}

function baseObject(event: RhythmEvent, durationBeats: number): RhythmEventObject {
  const object: RhythmEventObject = { durationBeats };
  if (event.kind === "rest") object.rest = true;
  else if (event.accent !== null) object.accent = event.accent;
  return object;
}

/**
 * Lengthen or shorten every duration by the same factor
 * (augmentation above 1, diminution below it). Placements against
 * the bar change with the durations and are read afresh by
 * describeRhythmPattern, not carried over.
 */
export function scaleRhythm(
  input: readonly RhythmEventInput[] | string,
  factor: number,
  options: RhythmOptions = {},
): TransformedRhythm {
  if (!Number.isFinite(factor) || factor <= 0) {
    return {
      events: [],
      unread: [{
        index: -1,
        given: String(factor),
        reason: "a scale factor must be a positive number",
      }],
      description: "No usable scale factor was stated; nothing was scaled.",
    };
  }
  const reading = describeRhythmPattern(input, options);
  return {
    events: toObjects(reading.events, (event) =>
      baseObject(event, round6(event.durationBeats * factor)),
    ),
    unread: reading.unread,
    description:
      `Every duration multiplied by ${factor}; ` +
      "bar placement is read afresh from the scaled durations.",
  };
}

/** The same events in reverse order, durations carried as written. */
export function retrogradeRhythm(
  input: readonly RhythmEventInput[] | string,
  options: RhythmOptions = {},
): TransformedRhythm {
  const reading = describeRhythmPattern(input, options);
  return {
    events: toObjects([...reading.events].reverse(), (event) =>
      baseObject(event, event.durationBeats),
    ),
    unread: reading.unread,
    description: "Events in reverse order, durations carried as written.",
  };
}

/**
 * Rotate the event sequence so it starts at a later event, wrapping
 * the opening events to the end. The rotation is by events, not by
 * beats, and is stated as such.
 */
export function rotateRhythm(
  input: readonly RhythmEventInput[] | string,
  byEvents: number,
  options: RhythmOptions = {},
): TransformedRhythm {
  const reading = describeRhythmPattern(input, options);
  const count = reading.events.length;
  const wholeShift = Number.isFinite(byEvents) ? Math.trunc(byEvents) : 0;
  const shift = count === 0 ? 0 : ((wholeShift % count) + count) % count;
  const rotated = [
    ...reading.events.slice(shift),
    ...reading.events.slice(0, shift),
  ];
  return {
    events: toObjects(rotated, (event) =>
      baseObject(event, event.durationBeats),
    ),
    unread: reading.unread,
    description:
      count === 0
        ? "No events to rotate."
        : `Sequence rotated to start at event ${shift}, by events not beats.`,
  };
}

/**
 * Swap hits and rests, durations unchanged: where the rhythm
 * sounded it rests, and where it rested it sounds. Stated accents
 * do not carry onto the new hits, because they were stated for the
 * old ones.
 */
export function swapHitsAndRests(
  input: readonly RhythmEventInput[] | string,
  options: RhythmOptions = {},
): TransformedRhythm {
  const reading = describeRhythmPattern(input, options);
  return {
    events: toObjects(reading.events, (event) => {
      const object: RhythmEventObject = {
        durationBeats: event.durationBeats,
      };
      if (event.kind === "hit") object.rest = true;
      return object;
    }),
    unread: reading.unread,
    description:
      "Hits and rests swapped at the same durations; " +
      "stated accents were not carried onto the new hits.",
  };
}

/**
 * Build a sequential rhythm from hit onsets in beats. With a stated
 * hit length, rests fill the gaps; without one, each hit sustains
 * to the next onset or to the stated total. Onsets are sorted, and
 * duplicates or overlaps are listed unread rather than merged.
 */
export function eventsFromOnsets(
  onsets: readonly number[],
  options: { totalBeats?: number; hitBeats?: number } = {},
): TransformedRhythm {
  const unread: UnreadRhythmInput[] = [];
  const usable: { onset: number; index: number }[] = [];
  onsets.forEach((onset, index) => {
    if (!Number.isFinite(onset) || onset < 0) {
      unread.push({
        index, given: String(onset),
        reason: "an onset must be a number of beats at or after zero",
      });
    } else {
      usable.push({ onset, index });
    }
  });
  usable.sort((a, b) => a.onset - b.onset);
  const hitBeats =
    options.hitBeats !== undefined &&
    Number.isFinite(options.hitBeats) && options.hitBeats > 0
      ? options.hitBeats
      : null;
  if (options.hitBeats !== undefined && hitBeats === null) {
    unread.push({
      index: -1, given: String(options.hitBeats),
      reason: "a stated hit length must be a positive number of beats",
    });
  }
  if (
    options.totalBeats !== undefined &&
    !(Number.isFinite(options.totalBeats) && options.totalBeats > 0)
  ) {
    unread.push({
      index: -1, given: String(options.totalBeats),
      reason: "a stated total span must be a positive number of beats",
    });
  }
  if (usable.length > MAX_RHYTHM_EVENTS) {
    unread.push({
      index: -1, given: `${usable.length} onsets`,
      reason:
        `onsets past the ${MAX_RHYTHM_EVENTS}-event cap were counted ` +
        "but not placed",
    });
    usable.length = MAX_RHYTHM_EVENTS;
  }
  const lastOnset = usable[usable.length - 1]?.onset;
  const totalBeats =
    options.totalBeats !== undefined &&
    Number.isFinite(options.totalBeats) && options.totalBeats > 0
      ? options.totalBeats
      : lastOnset === undefined
        ? 0
        : lastOnset + (hitBeats ?? 1);

  const events: RhythmEventObject[] = [];
  let cursor = 0;
  usable.forEach(({ onset, index }, position) => {
    if (onset < cursor - EPS) {
      unread.push({
        index, given: String(onset),
        reason: "onset falls inside the preceding hit or rest span",
      });
      return;
    }
    if (onset >= totalBeats - EPS && !(position === 0 && totalBeats === 0)) {
      unread.push({
        index, given: String(onset),
        reason: "onset falls at or past the stated total span",
      });
      return;
    }
    if (onset > cursor + EPS) {
      events.push({ rest: true, durationBeats: round6(onset - cursor) });
      cursor = onset;
    }
    const nextOnset = usable[position + 1]?.onset;
    const sustainedTo = Math.min(nextOnset ?? totalBeats, totalBeats);
    const duration = hitBeats ?? sustainedTo - onset;
    if (duration <= EPS) {
      unread.push({
        index, given: String(onset),
        reason: "no span remains for a hit at this onset",
      });
      return;
    }
    if (onset + duration > totalBeats + EPS) {
      unread.push({
        index, given: String(onset),
        reason: "the stated hit length runs past the stated total span",
      });
      return;
    }
    events.push({ durationBeats: round6(duration) });
    cursor = onset + duration;
  });
  if (cursor < totalBeats - EPS) {
    events.push({ rest: true, durationBeats: round6(totalBeats - cursor) });
  }

  return {
    events,
    unread,
    description:
      hitBeats === null
        ? `Hits placed at the stated onsets over ${round4(totalBeats)} beats, ` +
          "each sustaining to the next onset or the end of the span."
        : `Hits of ${hitBeats} beats placed at the stated onsets over ` +
          `${round4(totalBeats)} beats, rests filling the gaps.`,
  };
}

export interface RhythmComparison {
  eventCounts: [number, number];
  hitCounts: [number, number];
  totalBeats: [number, number];
  sameEventCount: boolean;
  /** Same kinds and durations in the same order. */
  identicalEvents: boolean;
  /** Same durations in order, kinds aside. */
  identicalDurations: boolean;
  /** Same hit onsets in order. */
  identicalHitOnsets: boolean;
  /** Second total divided by first; null when the first is empty. */
  totalRatio: number | null;
  /**
   * Per-position duration difference (second minus first) where
   * event counts match; null where they do not, because positions
   * are then not paired or guessed.
   */
  durationDifferences: number[] | null;
  label: string;
}

export function compareRhythms(
  a: readonly RhythmEventInput[] | string,
  b: readonly RhythmEventInput[] | string,
  options: RhythmOptions = {},
): RhythmComparison {
  const readingA = describeRhythmPattern(a, options);
  const readingB = describeRhythmPattern(b, options);
  const sameEventCount = readingA.events.length === readingB.events.length;
  const identicalDurations =
    sameEventCount &&
    readingA.events.every(
      (event, i) => near(event.durationBeats, readingB.events[i].durationBeats),
    );
  const identicalEvents =
    identicalDurations &&
    readingA.events.every((event, i) => event.kind === readingB.events[i].kind);
  const onsetsA = hitsOf(readingA.events).map((h) => h.onsetBeat);
  const onsetsB = hitsOf(readingB.events).map((h) => h.onsetBeat);
  const identicalHitOnsets =
    onsetsA.length === onsetsB.length &&
    onsetsA.every((onset, i) => near(onset, onsetsB[i]));
  const totalRatio =
    readingA.totals.totalBeats === 0
      ? null
      : round4(readingB.totals.totalBeats / readingA.totals.totalBeats);
  const label = identicalEvents
    ? "The two rhythms state the same hits, rests, and durations in order."
    : identicalHitOnsets
      ? "The two rhythms place hits at the same onsets; durations or rests differ where the counts say."
      : sameEventCount
        ? "Same event count; kinds and durations differ where the counts say."
        : "Different event counts; positions are not paired or guessed.";
  return {
    eventCounts: [readingA.events.length, readingB.events.length],
    hitCounts: [readingA.hitCount, readingB.hitCount],
    totalBeats: [readingA.totals.totalBeats, readingB.totals.totalBeats],
    sameEventCount,
    identicalEvents,
    identicalDurations,
    identicalHitOnsets,
    totalRatio,
    durationDifferences: sameEventCount
      ? readingA.events.map((event, i) =>
          round4(readingB.events[i].durationBeats - event.durationBeats),
        )
      : null,
    label,
  };
}
