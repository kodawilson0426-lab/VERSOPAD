// VersoPad audio — pure music/scheduler math (S2, M3).
//
// Original code, no dependencies, no browser APIs: everything in this
// module is deterministic and unit-tested in Node. The WebAudio
// metronome (metronome.ts) is a thin shell over planBeats/beatsDue.
//
// Tempo convention: BPM counts beats per minute where one beat is the
// denominator note of the time signature (e.g. in 6/8 at 120 BPM there
// are 120 eighth-note beats per minute). This matches how DAW click
// tracks label compound meters and keeps the scheduler arithmetic exact.

export interface TimeSignature {
  /** Beats per bar (1..16). */
  numerator: number;
  /** Note value of one beat: 2, 4, 8 or 16. */
  denominator: number;
}

export const MIN_BPM = 30;
export const MAX_BPM = 300;
export const DEFAULT_BPM = 90;
export const DEFAULT_TIME_SIGNATURE: TimeSignature = { numerator: 4, denominator: 4 };

export const COMMON_TIME_SIGNATURES: readonly string[] = [
  "2/4", "3/4", "4/4", "5/4", "6/4", "7/4",
  "3/8", "6/8", "7/8", "9/8", "12/8", "2/2",
];

/** Key choices offered in the UI; "" (unset) is handled by callers. */
export const MUSICAL_KEYS: readonly string[] = [
  "C major", "G major", "D major", "A major", "E major", "B major",
  "F# major", "Db major", "Ab major", "Eb major", "Bb major", "F major",
  "A minor", "E minor", "B minor", "F# minor", "C# minor", "G# minor",
  "D# minor", "Bb minor", "F minor", "C minor", "G minor", "D minor",
];

const VALID_DENOMINATORS = new Set([2, 4, 8, 16]);

/** Parse "6/8" -> {numerator:6, denominator:8}; null when invalid. */
export function parseTimeSignature(text: string | null | undefined): TimeSignature | null {
  if (typeof text !== "string") return null;
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(text);
  if (!match) return null;
  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  if (!Number.isInteger(numerator) || numerator < 1 || numerator > 16) return null;
  if (!VALID_DENOMINATORS.has(denominator)) return null;
  return { numerator, denominator };
}

export function formatTimeSignature(ts: TimeSignature): string {
  return `${ts.numerator}/${ts.denominator}`;
}

/** Parse with a safe fallback (default 4/4) — never throws. */
export function timeSignatureOrDefault(text: string | null | undefined): TimeSignature {
  return parseTimeSignature(text) ?? { ...DEFAULT_TIME_SIGNATURE };
}

/**
 * Coerce an arbitrary meter object to a usable one. Callers that accept a
 * TimeSignature directly (not via parseTimeSignature) could otherwise
 * hand the scheduler a numerator of 0/NaN/2.5, which turns every modulo
 * into NaN and silences the click forever. Valid meters pass unchanged.
 */
export function normalizeTimeSignature(
  ts: TimeSignature | null | undefined,
): TimeSignature {
  const numerator = ts?.numerator;
  const denominator = ts?.denominator;
  return {
    numerator:
      typeof numerator === "number" &&
      Number.isFinite(numerator) &&
      Math.floor(numerator) >= 1
        ? Math.min(16, Math.floor(numerator))
        : DEFAULT_TIME_SIGNATURE.numerator,
    denominator:
      typeof denominator === "number" && VALID_DENOMINATORS.has(denominator)
        ? denominator
        : DEFAULT_TIME_SIGNATURE.denominator,
  };
}

/** Clamp any input to a usable BPM; non-finite input -> default. */
export function clampBpm(bpm: number | null | undefined): number {
  if (typeof bpm !== "number" || !Number.isFinite(bpm)) return DEFAULT_BPM;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

export function secondsPerBeat(bpm: number): number {
  return 60 / clampBpm(bpm);
}

export function secondsPerBar(bpm: number, ts: TimeSignature): number {
  return secondsPerBeat(bpm) * normalizeTimeSignature(ts).numerator;
}

/**
 * Default accent pattern for a meter: downbeat always accented; compound
 * meters (6/8, 9/8, 12/8) accent every dotted-quarter group of three
 * eighth-note beats; other meters accent only the downbeat.
 */
export function defaultAccentPattern(input: TimeSignature): boolean[] {
  const ts = normalizeTimeSignature(input);
  const pattern = new Array<boolean>(ts.numerator).fill(false);
  pattern[0] = true;
  if (ts.denominator === 8 && ts.numerator % 3 === 0 && ts.numerator > 3) {
    for (let i = 3; i < ts.numerator; i += 3) pattern[i] = true;
  }
  return pattern;
}

/** Coerce arbitrary input to a pattern of exactly numerator booleans. */
export function normalizeAccentPattern(
  pattern: readonly boolean[] | null | undefined,
  input: TimeSignature,
): boolean[] {
  const ts = normalizeTimeSignature(input);
  if (!pattern || pattern.length === 0) return defaultAccentPattern(ts);
  const out = new Array<boolean>(ts.numerator).fill(false);
  for (let i = 0; i < ts.numerator; i++) out[i] = pattern[i % pattern.length] === true;
  return out;
}

export interface ScheduledBeat {
  /** Absolute beat index since the metronome started (0-based). */
  index: number;
  /** Bar number (0-based). */
  bar: number;
  /** Beat within the bar (0-based). */
  beatInBar: number;
  /** AudioContext time at which this beat sounds. */
  time: number;
  accent: boolean;
}

export interface PlanBeatsOptions {
  bpm: number;
  timeSignature: TimeSignature;
  accentPattern?: readonly boolean[] | null;
  /** AudioContext time of beat `fromIndex`. */
  startTime: number;
  fromIndex?: number;
  count: number;
}

/** Upper bound for plan* counts so a corrupt count cannot OOM the tab. */
export const MAX_PLANNED_CLICKS = 100_000;

function planCount(count: number): number {
  if (!Number.isFinite(count)) return 0;
  return Math.min(MAX_PLANNED_CLICKS, Math.max(0, Math.floor(count)));
}

/** Plan `count` consecutive beats starting at startTime/fromIndex. */
export function planBeats(options: PlanBeatsOptions): ScheduledBeat[] {
  const ts = normalizeTimeSignature(options.timeSignature);
  const startTime = Number.isFinite(options.startTime) ? options.startTime : 0;
  const fromIndex = Number.isFinite(options.fromIndex)
    ? Math.max(0, Math.floor(options.fromIndex ?? 0))
    : 0;
  const count = planCount(options.count);
  const pattern = normalizeAccentPattern(options.accentPattern, ts);
  const interval = secondsPerBeat(options.bpm);
  const beats: ScheduledBeat[] = [];
  for (let i = 0; i < count; i++) {
    const index = fromIndex + i;
    const beatInBar = index % ts.numerator;
    beats.push({
      index,
      bar: Math.floor(index / ts.numerator),
      beatInBar,
      time: startTime + i * interval,
      accent: pattern[beatInBar],
    });
  }
  return beats;
}

export interface SchedulerState {
  nextIndex: number;
  /** AudioContext time of beat nextIndex. */
  nextTime: number;
}

export interface BeatsDueResult {
  beats: ScheduledBeat[];
  state: SchedulerState;
}

/**
 * Lookahead scheduler core: given the next unscheduled beat and the
 * current audio clock, return every beat that falls inside
 * [now, now + horizonSeconds) plus the advanced state. Beats already in
 * the past (clock jumped, tab throttled) are skipped rather than fired
 * in a burst, except a beat at most `lateToleranceSeconds` late, which
 * is scheduled immediately at `now`.
 */
export function beatsDue(
  state: SchedulerState,
  nowInput: number,
  horizonSeconds: number,
  bpm: number,
  inputTs: TimeSignature,
  accentPattern?: readonly boolean[] | null,
  lateToleranceSeconds = 0.05,
): BeatsDueResult {
  const ts = normalizeTimeSignature(inputTs);
  const interval = secondsPerBeat(bpm);
  const pattern = normalizeAccentPattern(accentPattern, ts);
  // A corrupt state/clock (NaN) must recover, not silence the scheduler
  // forever: re-anchor at `now` and keep the beat index if it is sane.
  const now = Number.isFinite(nowInput) ? nowInput : 0;
  const tolerance = Number.isFinite(lateToleranceSeconds)
    ? Math.max(0, lateToleranceSeconds)
    : 0.05;
  let nextIndex = Number.isFinite(state.nextIndex)
    ? Math.floor(state.nextIndex)
    : 0;
  let nextTime = Number.isFinite(state.nextTime) ? state.nextTime : now;
  lateToleranceSeconds = tolerance;

  // Skip beats that are hopelessly late so a stalled timer does not
  // machine-gun clicks on recovery; keep phase relative to nextTime.
  if (nextTime < now - lateToleranceSeconds) {
    const missed = Math.floor((now - lateToleranceSeconds - nextTime) / interval) + 1;
    nextIndex += missed;
    nextTime += missed * interval;
  }

  const beats: ScheduledBeat[] = [];
  const horizon = now + (Number.isFinite(horizonSeconds) ? Math.max(0, horizonSeconds) : 0);
  while (nextTime < horizon) {
    const beatInBar = nextIndex % ts.numerator;
    beats.push({
      index: nextIndex,
      bar: Math.floor(nextIndex / ts.numerator),
      beatInBar,
      time: Math.max(nextTime, now),
      accent: pattern[beatInBar],
    });
    nextIndex += 1;
    nextTime += interval;
  }
  return { beats, state: { nextIndex, nextTime } };
}

// ---------------------------------------------------------------- tap tempo

/** Gaps longer than this start a fresh tap sequence. */
export const TAP_RESET_MS = 2000;
const TAP_HISTORY = 8;

/**
 * BPM from a list of tap timestamps (ms). Uses the median inter-tap
 * interval so one sloppy tap does not skew the result. Returns null
 * with fewer than two usable taps. Only the most recent continuous
 * run (gaps <= TAP_RESET_MS) counts.
 */
export function computeTapTempo(tapsMs: readonly number[]): number | null {
  const taps = tapsMs.filter((t) => Number.isFinite(t)).slice(-TAP_HISTORY - 1);
  if (taps.length < 2) return null;
  const intervals: number[] = [];
  for (let i = taps.length - 1; i > 0; i--) {
    const gap = taps[i] - taps[i - 1];
    if (gap <= 0 || gap > TAP_RESET_MS) break;
    intervals.push(gap);
  }
  if (intervals.length === 0) return null;
  intervals.sort((a, b) => a - b);
  const mid = Math.floor(intervals.length / 2);
  const median =
    intervals.length % 2 === 1
      ? intervals[mid]
      : (intervals[mid - 1] + intervals[mid]) / 2;
  return clampBpm(60000 / median);
}

/** Stateful tap-tempo tracker; feed it performance.now()-style stamps. */
export class TapTempoTracker {
  private taps: number[] = [];

  /** Register a tap; returns the current BPM estimate or null. */
  tap(nowMs: number): number | null {
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && (nowMs - last > TAP_RESET_MS || nowMs <= last)) {
      this.taps = [];
    }
    this.taps.push(nowMs);
    if (this.taps.length > TAP_HISTORY + 1) this.taps.shift();
    return computeTapTempo(this.taps);
  }

  reset(): void {
    this.taps = [];
  }

  get tapCount(): number {
    return this.taps.length;
  }
}

// ------------------------------------------------------------------- loops

export interface LoopRange {
  start: number;
  end: number;
}

/**
 * Normalize a loop selection against a duration. Returns null when the
 * selection is unusable (non-finite, empty, or shorter than 50 ms).
 * Swapped endpoints are corrected; values clamp into [0, duration].
 */
export function normalizeLoop(
  start: number,
  end: number,
  duration: number,
): LoopRange | null {
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (!Number.isFinite(duration) || duration <= 0) return null;
  let a = Math.min(Math.max(start, 0), duration);
  let b = Math.min(Math.max(end, 0), duration);
  if (a > b) [a, b] = [b, a];
  if (b - a < 0.05) return null;
  return { start: a, end: b };
}

/**
 * Where playback should be after wrapping inside a loop, or null.
 * The watcher that calls this ticks every ~40 ms, so by the time it
 * sees `currentTime >= end` playback has overshot the loop end by up
 * to a tick (more at high playback rates). A small overshoot is
 * carried into the next pass (start + overshoot) so the loop keeps
 * musical phase instead of drifting later every pass; a large jump
 * past the end (user seeked out of the loop) restarts at the start.
 */
export function loopWrapTarget(
  currentTime: number,
  loop: LoopRange | null,
): number | null {
  if (!loop || !Number.isFinite(currentTime)) return null;
  if (!Number.isFinite(loop.start) || !Number.isFinite(loop.end)) return null;
  if (loop.end <= loop.start) return null;
  if (currentTime < loop.end) return null;
  const overshoot = currentTime - loop.end;
  const length = loop.end - loop.start;
  return overshoot < Math.min(0.25, length) ? loop.start + overshoot : loop.start;
}

export const MIN_PLAYBACK_RATE = 0.25;
export const MAX_PLAYBACK_RATE = 2;

export function clampPlaybackRate(rate: number | null | undefined): number {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return 1;
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rate));
}

/** Seconds -> "m:ss" (or "h:mm:ss"); negative/non-finite -> "0:00". */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Milliseconds -> "m:ss" for take durations. */
export function formatDurationMs(ms: number): string {
  return formatTime(ms / 1000);
}

// ------------------------------------------- subdivisions, swing, count-in
//
// Phase 2 click model. A "click" is one audible tick: the beat itself
// (subdivisionIndex 0) plus optional subdivision ticks inside the beat.
// Beat indices run negative through the count-in bar(s): with a 1-bar
// count-in in 4/4 the beats are -4,-3,-2,-1 (bar -1, countIn: true),
// then beat 0 is the real downbeat. That keeps one continuous timeline
// for the scheduler, the beat dots and the line-follow helper.

export type Subdivision = "off" | "eighths" | "sixteenths" | "triplets";

export const SUBDIVISIONS: readonly { id: Subdivision; label: string; perBeat: number }[] = [
  { id: "off", label: "Off", perBeat: 1 },
  { id: "eighths", label: "8ths", perBeat: 2 },
  { id: "sixteenths", label: "16ths", perBeat: 4 },
  { id: "triplets", label: "Triplets", perBeat: 3 },
];

export function normalizeSubdivision(
  value: string | null | undefined,
): Subdivision {
  return SUBDIVISIONS.some((s) => s.id === value) ? (value as Subdivision) : "off";
}

/** Clicks per beat, including the beat itself (off = 1). */
export function subdivisionsPerBeat(subdivision: Subdivision): number {
  return SUBDIVISIONS.find((s) => s.id === subdivision)?.perBeat ?? 1;
}

/**
 * Swing amount 0..1: 0 is straight, 1 is full triplet swing. Clamped;
 * non-finite input is straight.
 */
export function clampSwing(swing: number | null | undefined): number {
  if (typeof swing !== "number" || !Number.isFinite(swing)) return 0;
  return Math.min(1, Math.max(0, swing));
}

/**
 * Where each click falls inside one beat, as fractions of the beat
 * (first is always 0, all strictly increasing and < 1).
 * - eighths: the offbeat slides 1/2 -> 2/3 as swing goes 0 -> 1.
 * - sixteenths: the odd 16ths slide onto the triplet grid
 *   (1/4 -> 1/3 and 3/4 -> 5/6); the middle 16th stays on 1/2.
 * - triplets: already swung by construction, so swing is ignored.
 */
export function subdivisionOffsets(
  subdivision: Subdivision,
  swing: number | null | undefined = 0,
): number[] {
  const s = clampSwing(swing);
  switch (subdivision) {
    case "eighths":
      return [0, 0.5 + s / 6];
    case "sixteenths":
      return [0, 0.25 + s / 12, 0.5, 0.75 + s / 12];
    case "triplets":
      return [0, 1 / 3, 2 / 3];
    default:
      return [0];
  }
}

export interface ScheduledClick extends ScheduledBeat {
  /** 0 = the beat itself; >0 = a subdivision tick inside the beat. */
  subdivisionIndex: number;
  subdivisionsPerBeat: number;
  isSubdivision: boolean;
  /** True while still in the count-in bar(s) before beat 0. */
  countIn: boolean;
}

function makeClick(
  beatIndex: number,
  subdivisionIndex: number,
  perBeat: number,
  time: number,
  ts: TimeSignature,
  pattern: readonly boolean[],
): ScheduledClick {
  const beatInBar = ((beatIndex % ts.numerator) + ts.numerator) % ts.numerator;
  return {
    index: beatIndex,
    bar: Math.floor(beatIndex / ts.numerator),
    beatInBar,
    time,
    // Only the beat itself can be accented; subdivisions are quiet ticks.
    accent: subdivisionIndex === 0 && pattern[beatInBar],
    subdivisionIndex,
    subdivisionsPerBeat: perBeat,
    isSubdivision: subdivisionIndex > 0,
    countIn: beatIndex < 0,
  };
}

/** Seconds of count-in before beat 0 (default one bar). */
export function countInSeconds(
  bpm: number,
  ts: TimeSignature,
  bars = 1,
): number {
  return secondsPerBar(bpm, ts) * Math.max(0, Math.floor(bars));
}

export interface PlanClicksOptions {
  bpm: number;
  timeSignature: TimeSignature;
  accentPattern?: readonly boolean[] | null;
  subdivision?: Subdivision;
  swing?: number;
  /** AudioContext time of beat `fromBeatIndex` (its subdivision 0). */
  startTime: number;
  /** May be negative to plan through a count-in. */
  fromBeatIndex?: number;
  /** Number of clicks (beats + subdivisions) to plan. */
  count: number;
}

/** Plan `count` consecutive clicks starting at startTime/fromBeatIndex. */
export function planClicks(options: PlanClicksOptions): ScheduledClick[] {
  const ts = normalizeTimeSignature(options.timeSignature);
  const subdivision = normalizeSubdivision(options.subdivision);
  const offsets = subdivisionOffsets(subdivision, options.swing);
  const interval = secondsPerBeat(options.bpm);
  const pattern = normalizeAccentPattern(options.accentPattern, ts);
  const count = planCount(options.count);
  let beatIndex = Number.isFinite(options.fromBeatIndex)
    ? Math.floor(options.fromBeatIndex ?? 0)
    : 0;
  let subdivisionIndex = 0;
  let beatTime = Number.isFinite(options.startTime) ? options.startTime : 0;
  const clicks: ScheduledClick[] = [];
  for (let i = 0; i < count; i++) {
    clicks.push(
      makeClick(
        beatIndex,
        subdivisionIndex,
        offsets.length,
        beatTime + offsets[subdivisionIndex] * interval,
        ts,
        pattern,
      ),
    );
    subdivisionIndex += 1;
    if (subdivisionIndex >= offsets.length) {
      subdivisionIndex = 0;
      beatIndex += 1;
      beatTime += interval;
    }
  }
  return clicks;
}

export interface ClickSchedulerState {
  nextBeatIndex: number;
  nextSubdivisionIndex: number;
  /** Divisions the state was built with, so a live subdivision change
   *  can remap the position inside the current beat proportionally. */
  subdivisionsPerBeat: number;
  /** AudioContext time of subdivision 0 of beat nextBeatIndex. */
  nextBeatTime: number;
}

/**
 * Starting state for a run whose first real downbeat (beat 0) lands at
 * `downbeatTime`; with countInBars > 0 the run starts that many bars
 * earlier on negative beat indices.
 */
export function initialClickState(
  downbeatTime: number,
  bpm: number,
  inputTs: TimeSignature,
  countInBars = 0,
): ClickSchedulerState {
  const ts = normalizeTimeSignature(inputTs);
  const bars = Number.isFinite(countInBars)
    ? Math.max(0, Math.floor(countInBars))
    : 0;
  const anchor = Number.isFinite(downbeatTime) ? downbeatTime : 0;
  return {
    nextBeatIndex: bars === 0 ? 0 : -bars * ts.numerator,
    nextSubdivisionIndex: 0,
    subdivisionsPerBeat: 1,
    nextBeatTime: anchor - countInSeconds(bpm, ts, bars),
  };
}

export interface ClicksDueOptions {
  subdivision?: Subdivision;
  swing?: number;
  lateToleranceSeconds?: number;
}

export interface ClicksDueResult {
  clicks: ScheduledClick[];
  state: ClickSchedulerState;
}

/**
 * Lookahead scheduler core for clicks (beats + subdivisions + swing +
 * count-in). Same contract as beatsDue: returns every click inside
 * [now, now + horizonSeconds), skips clicks more than the late
 * tolerance in the past instead of burst-firing after a stall, and
 * preserves phase. BPM/meter/subdivision/swing changes apply from the
 * next click; the current beat's anchor time never moves.
 */
export function clicksDue(
  state: ClickSchedulerState,
  nowInput: number,
  horizonSeconds: number,
  bpm: number,
  inputTs: TimeSignature,
  accentPattern?: readonly boolean[] | null,
  options: ClicksDueOptions = {},
): ClicksDueResult {
  const ts = normalizeTimeSignature(inputTs);
  const subdivision = normalizeSubdivision(options.subdivision);
  const offsets = subdivisionOffsets(subdivision, options.swing);
  const perBeat = offsets.length;
  const interval = secondsPerBeat(bpm);
  const pattern = normalizeAccentPattern(accentPattern, ts);
  const lateTolerance = Number.isFinite(options.lateToleranceSeconds)
    ? Math.max(0, options.lateToleranceSeconds as number)
    : 0.05;
  // Corrupt state/clock recovery (see beatsDue): never stay silent.
  const now = Number.isFinite(nowInput) ? nowInput : 0;
  let nextBeatIndex = Number.isFinite(state.nextBeatIndex)
    ? Math.floor(state.nextBeatIndex)
    : 0;
  let nextBeatTime = Number.isFinite(state.nextBeatTime)
    ? state.nextBeatTime
    : now;
  let nextSubdivisionIndex = Number.isFinite(state.nextSubdivisionIndex)
    ? Math.floor(state.nextSubdivisionIndex)
    : 0;
  // Live subdivision change: remap the in-beat position proportionally
  // (e.g. 16th #2 of 4 -> 8th #1 of 2) instead of restarting the beat.
  const prevPerBeat = Number.isFinite(state.subdivisionsPerBeat)
    ? Math.max(1, Math.floor(state.subdivisionsPerBeat))
    : perBeat;
  if (prevPerBeat !== perBeat) {
    nextSubdivisionIndex = Math.min(
      perBeat - 1,
      Math.floor((nextSubdivisionIndex / prevPerBeat) * perBeat),
    );
  }
  nextSubdivisionIndex = Math.min(Math.max(0, nextSubdivisionIndex), perBeat - 1);

  const clickTime = () => nextBeatTime + offsets[nextSubdivisionIndex] * interval;
  const advance = () => {
    nextSubdivisionIndex += 1;
    if (nextSubdivisionIndex >= perBeat) {
      nextSubdivisionIndex = 0;
      nextBeatIndex += 1;
      nextBeatTime += interval;
    }
  };

  // Skip whole beats that are hopelessly late arithmetically, then step
  // subdivision-by-subdivision for the remainder of the current beat.
  if (clickTime() < now - lateTolerance) {
    const missedBeats = Math.floor((now - lateTolerance - nextBeatTime) / interval);
    if (missedBeats > 0) {
      nextBeatIndex += missedBeats;
      nextBeatTime += missedBeats * interval;
      nextSubdivisionIndex = 0;
    }
    while (clickTime() < now - lateTolerance) advance();
  }

  const clicks: ScheduledClick[] = [];
  const horizon = now + (Number.isFinite(horizonSeconds) ? Math.max(0, horizonSeconds) : 0);
  while (clickTime() < horizon) {
    clicks.push(
      makeClick(
        nextBeatIndex,
        nextSubdivisionIndex,
        perBeat,
        Math.max(clickTime(), now),
        ts,
        pattern,
      ),
    );
    advance();
  }
  return {
    clicks,
    state: {
      nextBeatIndex,
      nextSubdivisionIndex,
      subdivisionsPerBeat: perBeat,
      nextBeatTime,
    },
  };
}
