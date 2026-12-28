// VersoPad audio — beat player (S2, M3).
//
// Plays an imported audio file through a media element (broad codec
// support, streaming decode — a 3-minute beat never has to fit in RAM
// as PCM). Supports A-B section looping, playback rate with pitch
// preservation where the WebView supports it, and seek. Loop wrapping
// is enforced by a 40 ms watcher because `timeupdate` fires too rarely
// (~4 Hz) for a tight musical loop.

import {
  clampPlaybackRate,
  loopWrapTarget,
  normalizeLoop,
  type LoopRange,
} from "./music";

/** Minimal structural subset of HTMLAudioElement (testable in Node). */
export interface AudioElementLike {
  src: string;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  paused: boolean;
  loop: boolean;
  preservesPitch?: boolean;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface BeatPlayerOptions {
  elementFactory?: () => AudioElementLike;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  onPlayStateChange?: (playing: boolean) => void;
}

function defaultElementFactory(): AudioElementLike {
  if (typeof document === "undefined") {
    throw new Error("Audio playback is not available in this environment.");
  }
  return document.createElement("audio") as unknown as AudioElementLike;
}

export class BeatPlayer {
  private readonly options: BeatPlayerOptions;
  private element: AudioElementLike | null = null;
  private objectUrl: string | null = null;
  private loopRange: LoopRange | null = null;
  private loopEnabled = false;
  private watcher: ReturnType<typeof setInterval> | null = null;
  private rate = 1;
  private name = "";

  private readonly handleTimeUpdate = (): void => {
    this.enforceLoop();
    this.emitTime();
  };
  private readonly handleEnded = (): void => {
    this.stopWatcher();
    this.options.onPlayStateChange?.(false);
    this.options.onEnded?.();
  };
  private readonly handlePlay = (): void => {
    this.startWatcher();
    this.options.onPlayStateChange?.(true);
  };
  private readonly handlePause = (): void => {
    this.stopWatcher();
    this.options.onPlayStateChange?.(false);
    this.emitTime();
  };

  constructor(options: BeatPlayerOptions = {}) {
    this.options = options;
  }

  get fileName(): string {
    return this.name;
  }

  get hasTrack(): boolean {
    return this.element !== null && this.objectUrl !== null;
  }

  get isPlaying(): boolean {
    return this.element !== null && !this.element.paused;
  }

  get currentTime(): number {
    return this.element?.currentTime ?? 0;
  }

  /** NaN until metadata loads; callers should treat non-finite as 0. */
  get duration(): number {
    const d = this.element?.duration ?? 0;
    return Number.isFinite(d) ? d : 0;
  }

  get playbackRate(): number {
    return this.rate;
  }

  get loop(): LoopRange | null {
    return this.loopRange ? { ...this.loopRange } : null;
  }

  get isLoopEnabled(): boolean {
    return this.loopEnabled && this.loopRange !== null;
  }

  /**
   * Load a user-picked file/blob. Replaces any current track and resets
   * position; the loop range is kept only if it fits the new duration
   * once metadata arrives (callers may re-set it explicitly).
   */
  loadBlob(blob: Blob, name = ""): void {
    const element = this.ensureElement();
    this.revokeObjectUrl();
    if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      throw new Error("Object URLs are not available in this environment.");
    }
    this.objectUrl = URL.createObjectURL(blob);
    this.name = name;
    element.src = this.objectUrl;
    element.loop = false; // A-B loop is ours; native loop is whole-track.
    element.playbackRate = this.rate;
    if ("preservesPitch" in element) element.preservesPitch = true;
    element.load();
  }

  async play(): Promise<void> {
    const element = this.ensureElement();
    if (!this.objectUrl) throw new Error("No beat loaded yet.");
    await element.play();
  }

  pause(): void {
    this.element?.pause();
  }

  /** Pause and return to the loop start (or 0). */
  stop(): void {
    if (!this.element) return;
    this.element.pause();
    this.seek(this.isLoopEnabled && this.loopRange ? this.loopRange.start : 0);
  }

  seek(seconds: number): void {
    if (!this.element || !Number.isFinite(seconds)) return;
    const duration = this.duration;
    this.element.currentTime =
      duration > 0 ? Math.min(Math.max(seconds, 0), duration) : Math.max(seconds, 0);
    this.emitTime();
  }

  setPlaybackRate(rate: number): void {
    this.rate = clampPlaybackRate(rate);
    if (this.element) {
      this.element.playbackRate = this.rate;
      if ("preservesPitch" in this.element) this.element.preservesPitch = true;
    }
  }

  setVolume(volume: number): void {
    if (this.element) {
      this.element.volume = Math.min(1, Math.max(0, volume));
    }
  }

  /**
   * Set (or clear, with null) the A-B loop. Invalid ranges are rejected
   * and reported as null so the UI can show why nothing looped.
   */
  setLoop(start: number, end: number, enabled = true): LoopRange | null {
    const duration = this.duration;
    // Before metadata loads duration is 0; accept the raw range and
    // re-normalize on the first watcher tick.
    const range =
      duration > 0
        ? normalizeLoop(start, end, duration)
        : Number.isFinite(start) && Number.isFinite(end) && end - start >= 0.05
          ? { start: Math.max(0, start), end }
          : null;
    this.loopRange = range;
    this.loopEnabled = enabled && range !== null;
    return range ? { ...range } : null;
  }

  clearLoop(): void {
    this.loopRange = null;
    this.loopEnabled = false;
  }

  setLoopEnabled(enabled: boolean): void {
    this.loopEnabled = enabled && this.loopRange !== null;
  }

  /**
   * Unload the current track (pause, revoke the object URL, clear the
   * loop) but keep the player reusable for the next import. Used when
   * the persisted beat is removed.
   */
  clear(): void {
    this.stopWatcher();
    if (this.element) {
      this.element.pause();
      this.element.src = "";
      this.element.load();
    }
    this.revokeObjectUrl();
    this.name = "";
    this.loopRange = null;
    this.loopEnabled = false;
    this.options.onPlayStateChange?.(false);
    this.emitTime();
  }

  /** Release the element, listeners and object URL. */
  dispose(): void {
    this.stopWatcher();
    if (this.element) {
      this.element.pause();
      this.element.removeEventListener("timeupdate", this.handleTimeUpdate);
      this.element.removeEventListener("ended", this.handleEnded);
      this.element.removeEventListener("play", this.handlePlay);
      this.element.removeEventListener("pause", this.handlePause);
      this.element.src = "";
      this.element = null;
    }
    this.revokeObjectUrl();
    this.name = "";
  }

  private ensureElement(): AudioElementLike {
    if (!this.element) {
      this.element = (this.options.elementFactory ?? defaultElementFactory)();
      this.element.addEventListener("timeupdate", this.handleTimeUpdate);
      this.element.addEventListener("ended", this.handleEnded);
      this.element.addEventListener("play", this.handlePlay);
      this.element.addEventListener("pause", this.handlePause);
    }
    return this.element;
  }

  private enforceLoop(): void {
    if (!this.element || !this.loopEnabled || !this.loopRange) return;
    // Re-normalize once real duration is known.
    const duration = this.duration;
    if (duration > 0 && this.loopRange.end > duration) {
      this.loopRange = normalizeLoop(this.loopRange.start, this.loopRange.end, duration);
      if (!this.loopRange) {
        this.loopEnabled = false;
        return;
      }
    }
    const target = loopWrapTarget(this.element.currentTime, this.loopRange);
    if (target !== null) {
      this.element.currentTime = target;
      this.emitTime();
    }
  }

  private startWatcher(): void {
    this.stopWatcher();
    this.watcher = setInterval(() => {
      this.enforceLoop();
      this.emitTime();
    }, 40);
  }

  private stopWatcher(): void {
    if (this.watcher !== null) {
      clearInterval(this.watcher);
      this.watcher = null;
    }
  }

  private emitTime(): void {
    this.options.onTimeUpdate?.(this.currentTime, this.duration);
  }

  private revokeObjectUrl(): void {
    if (this.objectUrl && typeof URL !== "undefined") {
      URL.revokeObjectURL(this.objectUrl);
    }
    this.objectUrl = null;
  }
}
