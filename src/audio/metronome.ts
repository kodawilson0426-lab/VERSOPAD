// VersoPad audio — original WebAudio metronome (S2, M3 + phase 2).
//
// Lookahead scheduler: a 25 ms timer schedules clicks up to 120 ms ahead
// on the AudioContext clock (sample-accurate), so UI jank does not make
// the click drift. Pure scheduling math lives in music.ts (clicksDue):
// optional 1-bar count-in (negative beat indices, distinct pitch),
// subdivisions (8ths/16ths/triplets, quieter lower ticks) and swing.
// Importing this module never touches browser APIs; an AudioContext is
// created lazily on start() (also satisfies autoplay policies, since
// start() is called from a user tap).

import {
  clampBpm,
  clampSwing,
  clicksDue,
  countInSeconds,
  defaultAccentPattern,
  initialClickState,
  normalizeAccentPattern,
  normalizeSubdivision,
  normalizeTimeSignature,
  type ClickSchedulerState,
  type ScheduledClick,
  type Subdivision,
  type TimeSignature,
} from "./music";

export type { ScheduledClick };

export interface MetronomeOptions {
  bpm?: number;
  timeSignature?: TimeSignature;
  accentPattern?: readonly boolean[] | null;
  /** Subdivision ticks inside each beat. Default "off". */
  subdivision?: Subdivision;
  /** Swing 0..1 (0 straight, 1 full triplet swing). Default 0. */
  swing?: number;
  /** Play one count-in bar before beat 0 on start(). Default false. */
  countIn?: boolean;
  /** 0..1 click volume. */
  volume?: number;
  /**
   * Called (aligned to the audible click) for visual display. Fires for
   * subdivision ticks too — check `isSubdivision` / `countIn` to filter.
   */
  onBeat?: (beat: ScheduledClick) => void;
  /** Injection point for tests / shared contexts. */
  contextFactory?: () => AudioContext;
  lookaheadSeconds?: number;
  timerMs?: number;
}

const ACCENT_FREQUENCY = 1760;
const BEAT_FREQUENCY = 1174.66; // D6 — bright but not piercing
const COUNT_IN_FREQUENCY = 1567.98; // G6 — count-in distinct from accent/beat/subdivision
const SUBDIVISION_FREQUENCY = 880; // A5, quieter tick inside the beat
const CLICK_SECONDS = 0.045;

function clampVolume(volume: number | null | undefined): number {
  return typeof volume === "number" && Number.isFinite(volume)
    ? Math.min(1, Math.max(0, volume))
    : 0.8;
}

function defaultContextFactory(): AudioContext {
  const scope = globalThis as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
  if (!Ctor) throw new Error("WebAudio is not available in this environment.");
  return new Ctor();
}

export class Metronome {
  private bpm: number;
  private timeSignature: TimeSignature;
  private accentPattern: boolean[];
  private volume: number;
  private subdivision: Subdivision;
  private swing: number;
  private countIn: boolean;
  private readonly onBeat?: (beat: ScheduledClick) => void;
  private readonly contextFactory: () => AudioContext;
  private readonly lookaheadSeconds: number;
  private readonly timerMs: number;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private visualTimers: ReturnType<typeof setTimeout>[] = [];
  private activeOscillators = new Set<OscillatorNode>();
  private scheduler: ClickSchedulerState = {
    nextBeatIndex: 0,
    nextSubdivisionIndex: 0,
    subdivisionsPerBeat: 1,
    nextBeatTime: 0,
  };
  private running = false;
  /** In-flight start(), so concurrent starts share one run/timer. */
  private starting: Promise<void> | null = null;
  /** Bumped by stop()/dispose() to invalidate a pending start(). */
  private generation = 0;

  constructor(options: MetronomeOptions = {}) {
    this.bpm = clampBpm(options.bpm);
    this.timeSignature = normalizeTimeSignature(options.timeSignature);
    this.accentPattern = normalizeAccentPattern(
      options.accentPattern ?? defaultAccentPattern(this.timeSignature),
      this.timeSignature,
    );
    this.volume = clampVolume(options.volume);
    this.subdivision = normalizeSubdivision(options.subdivision);
    this.swing = clampSwing(options.swing);
    this.countIn = options.countIn ?? false;
    this.onBeat = options.onBeat;
    this.contextFactory = options.contextFactory ?? defaultContextFactory;
    // Invalid scheduler timings would busy-loop (setInterval NaN = 0)
    // or schedule nothing; clamp to sane bounds.
    this.lookaheadSeconds =
      typeof options.lookaheadSeconds === "number" &&
      Number.isFinite(options.lookaheadSeconds)
        ? Math.min(1, Math.max(0.02, options.lookaheadSeconds))
        : 0.12;
    this.timerMs =
      typeof options.timerMs === "number" && Number.isFinite(options.timerMs)
        ? Math.min(250, Math.max(5, options.timerMs))
        : 25;
  }

  get isRunning(): boolean {
    return this.running;
  }

  get currentBpm(): number {
    return this.bpm;
  }

  get currentTimeSignature(): TimeSignature {
    return { ...this.timeSignature };
  }

  get currentAccentPattern(): boolean[] {
    return [...this.accentPattern];
  }

  get currentSubdivision(): Subdivision {
    return this.subdivision;
  }

  get currentSwing(): number {
    return this.swing;
  }

  get countInEnabled(): boolean {
    return this.countIn;
  }

  /** True while running and still inside the count-in bar. */
  get isCountingIn(): boolean {
    return this.running && this.scheduler.nextBeatIndex < 0;
  }

  /** Takes effect from the next scheduled beat; phase is preserved. */
  setBpm(bpm: number): void {
    this.bpm = clampBpm(bpm);
  }

  setTimeSignature(input: TimeSignature, accentPattern?: readonly boolean[] | null): void {
    const ts = normalizeTimeSignature(input);
    this.timeSignature = ts;
    this.accentPattern = normalizeAccentPattern(
      accentPattern ?? defaultAccentPattern(ts),
      ts,
    );
  }

  setAccentPattern(pattern: readonly boolean[]): void {
    this.accentPattern = normalizeAccentPattern(pattern, this.timeSignature);
  }

  /** Applies from the next click; the beat anchor never moves. */
  setSubdivision(subdivision: Subdivision): void {
    this.subdivision = normalizeSubdivision(subdivision);
  }

  /** Swing 0..1; applies from the next click. */
  setSwing(swing: number): void {
    this.swing = clampSwing(swing);
  }

  /** Count-in applies on the next start(), not mid-run. */
  setCountIn(enabled: boolean): void {
    this.countIn = enabled;
  }

  setVolume(volume: number): void {
    this.volume = clampVolume(volume);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.01);
    }
  }

  /**
   * Start clicking. The first click lands ~60 ms out so it is not
   * clipped by context resume latency; with count-in enabled that first
   * click is the count-in bar and beat 0 follows one bar later.
   * `countInOverride` wins over the constructor/setCountIn setting for
   * this run only. Safe to call when already running.
   */
  async start(countInOverride?: boolean): Promise<void> {
    if (this.running) return;
    // Concurrent starts (double-tap while resume() is pending) share
    // one run — two timers would double-schedule every click.
    if (this.starting) return this.starting;
    const generation = this.generation;
    const run: Promise<void> = this.startInternal(
      countInOverride,
      generation,
    ).finally(() => {
      if (this.starting === run) this.starting = null;
    });
    this.starting = run;
    return run;
  }

  private async startInternal(
    countInOverride: boolean | undefined,
    generation: number,
  ): Promise<void> {
    if (!this.ctx || this.ctx.state === "closed") {
      // A closed context (dispose race, OS teardown) can never click
      // again; build a fresh one instead of running silently.
      this.ctx = this.contextFactory();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
      await this.ctx.resume();
    }
    if (generation !== this.generation) return; // stopped/disposed mid-start
    if (this.ctx.state === "closed") {
      throw new Error("Audio output is unavailable on this device right now.");
    }
    const countInBars = (countInOverride ?? this.countIn) ? 1 : 0;
    // Anchor beat 0 one count-in bar after the first click.
    const firstClickTime = this.ctx.currentTime + 0.06;
    const downbeatTime =
      firstClickTime + countInSeconds(this.bpm, this.timeSignature, countInBars);
    this.scheduler = initialClickState(
      downbeatTime,
      this.bpm,
      this.timeSignature,
      countInBars,
    );
    this.running = true;
    this.tick();
    this.timer = setInterval(() => this.tick(), this.timerMs);
  }

  /** Stop clicking immediately, including already-scheduled clicks. */
  stop(): void {
    this.generation += 1; // invalidate any pending start()
    this.starting = null;
    this.running = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const timer of this.visualTimers) clearTimeout(timer);
    this.visualTimers = [];
    for (const osc of this.activeOscillators) {
      try {
        osc.stop();
      } catch {
        // Already stopped/ended — nothing to do.
      }
      try {
        osc.disconnect();
      } catch {
        // onended may never fire for a not-yet-started oscillator;
        // disconnecting here keeps nodes from piling up.
      }
    }
    this.activeOscillators.clear();
  }

  /** Stop and release the AudioContext. The instance can start() again. */
  async dispose(): Promise<void> {
    this.stop();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.master = null;
      await ctx.close().catch(() => undefined);
    }
  }

  private tick(): void {
    if (!this.running || !this.ctx) return;
    const { clicks, state } = clicksDue(
      this.scheduler,
      this.ctx.currentTime,
      this.lookaheadSeconds,
      this.bpm,
      this.timeSignature,
      this.accentPattern,
      { subdivision: this.subdivision, swing: this.swing },
    );
    this.scheduler = state;
    for (const beat of clicks) {
      try {
        this.scheduleClick(beat);
      } catch {
        // One failed click must not kill the scheduler timer loop.
        continue;
      }
      if (this.onBeat) {
        const delayMs = Math.max(0, (beat.time - this.ctx.currentTime) * 1000);
        const timer = setTimeout(() => {
          this.visualTimers = this.visualTimers.filter((t) => t !== timer);
          if (this.running) {
            try {
              this.onBeat?.(beat);
            } catch {
              // A display callback must not break the click.
            }
          }
        }, delayMs);
        this.visualTimers.push(timer);
      }
    }
  }

  private scheduleClick(beat: ScheduledClick): void {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    // Count-in pitch wins over accent pitch so the count-in downbeat
    // never sounds like the real "go" downbeat (it is still louder).
    osc.frequency.value = beat.isSubdivision
      ? SUBDIVISION_FREQUENCY
      : beat.countIn
        ? COUNT_IN_FREQUENCY
        : beat.accent
          ? ACCENT_FREQUENCY
          : BEAT_FREQUENCY;
    const peak = beat.isSubdivision ? 0.28 : beat.accent ? 0.9 : 0.55;
    gain.gain.setValueAtTime(0, beat.time);
    gain.gain.linearRampToValueAtTime(peak, beat.time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, beat.time + CLICK_SECONDS);
    osc.connect(gain);
    gain.connect(this.master);
    this.activeOscillators.add(osc);
    osc.onended = () => {
      this.activeOscillators.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(beat.time);
    osc.stop(beat.time + CLICK_SECONDS + 0.02);
  }
}
