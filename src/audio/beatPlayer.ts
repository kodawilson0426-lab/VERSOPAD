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
  /** MediaError-shaped; code 4 = format not supported. */
  error?: { code: number } | null;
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
  /**
   * The media element failed to load/decode the track (unsupported
   * format, corrupt file). Message is human-readable; playback state
   * has already been reported as stopped.
   */
  onError?: (error: Error) => void;
}

/** Human message for a MediaError code (1 aborted … 4 not supported). */
export function mediaErrorMessage(code: number | undefined): string {
  switch (code) {
    case 2:
      return "That beat file could not be read — it may be corrupt or incomplete.";
    case 3:
      return "That beat file could not be decoded — it may be corrupt.";
    case 4:
      return "That audio format is not supported on this device. Try an MP3, WAV, M4A or OGG file.";
    default:
      return "That beat file could not be played.";
  }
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
    // A loop whose end is the track end (the default A=0, B=duration
    // section) fires `ended` before the 40 ms watcher can wrap it.
    // Wrap and replay here instead of stopping.
    if (this.element && this.isLoopEnabled && this.loopRange) {
      this.element.currentTime = this.loopRange.start;
      this.emitTime();
      void this.element.play().catch(() => {
        this.stopWatcher();
        this.options.onPlayStateChange?.(false);
        this.options.onEnded?.();
      });
      return;
    }
    this.stopWatcher();
    this.options.onPlayStateChange?.(false);
    this.options.onEnded?.();
  };
  private readonly handleError = (): void => {
    // Clearing src (clear/dispose/load) can surface an error event for
    // the empty source; only report failures for a loaded track.
    if (!this.objectUrl) return;
    this.stopWatcher();
    this.options.onPlayStateChange?.(false);
    this.options.onError?.(
      new Error(mediaErrorMessage(this.element?.error?.code)),
    );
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
   * Load a user-picked file/blob. Replaces any current track, resets
   * position and clears the A-B loop (the old section points into a
   * different song). Playback stops; call play() to start the new
   * track. A failed load leaves the previous track untouched.
   */
  loadBlob(blob: Blob, name = ""): void {
    if (!blob || blob.size === 0) {
      throw new Error("That beat file is empty.");
    }
    if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      throw new Error("Object URLs are not available in this environment.");
    }
    const element = this.ensureElement();
    // Create the new URL before revoking the old one, so a failure
    // here cannot strand the element on a revoked source.
    const nextUrl = URL.createObjectURL(blob);
    const wasPlaying = !element.paused;
    this.stopWatcher();
    element.pause();
    this.revokeObjectUrl();
    this.objectUrl = nextUrl;
    this.name = name;
    this.loopRange = null;
    this.loopEnabled = false;
    element.src = this.objectUrl;
    element.loop = false; // A-B loop is ours; native loop is whole-track.
    element.playbackRate = this.rate;
    if ("preservesPitch" in element) element.preservesPitch = true;
    element.load();
    if (wasPlaying) this.options.onPlayStateChange?.(false);
    this.emitTime();
  }

  async play(): Promise<void> {
    const element = this.ensureElement();
    if (!this.objectUrl) throw new Error("No beat loaded yet.");
    try {
      await element.play();
    } catch (error) {
      // play() interrupted by pause()/load() rejects with AbortError;
      // that is the user changing their mind, not a playback failure.
      const name =
        typeof error === "object" && error !== null
          ? String((error as { name?: unknown }).name ?? "")
          : "";
      if (name === "AbortError") return;
      if (name === "NotSupportedError") {
        throw new Error(mediaErrorMessage(4));
      }
      throw error;
    }
    // The `play` event normally starts the watcher; if the element
    // was already playing it may not fire again.
    if (!element.paused) this.startWatcher();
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
    // element.volume = NaN throws in browsers; ignore non-finite input.
    if (this.element && Number.isFinite(volume)) {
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
        : Number.isFinite(start) &&
            Number.isFinite(end) &&
            end - Math.max(0, start) >= 0.05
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
      this.element.removeEventListener("error", this.handleError);
      this.element.src = "";
      this.element.load();
      this.element = null;
    }
    this.revokeObjectUrl();
    this.name = "";
    this.loopRange = null;
    this.loopEnabled = false;
    this.options.onPlayStateChange?.(false);
  }

  private ensureElement(): AudioElementLike {
    if (!this.element) {
      this.element = (this.options.elementFactory ?? defaultElementFactory)();
      this.element.addEventListener("timeupdate", this.handleTimeUpdate);
      this.element.addEventListener("ended", this.handleEnded);
      this.element.addEventListener("play", this.handlePlay);
      this.element.addEventListener("pause", this.handlePause);
      this.element.addEventListener("error", this.handleError);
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
