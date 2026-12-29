// VersoPad audio — voice recorder (S2, M3; hardened G2).
//
// MediaRecorder over getUserMedia. The microphone is requested ONLY when
// start() is called from an explicit user tap — constructing or
// importing this module never prompts. Tracks are always stopped on
// stop()/cancel()/error so the OS mic indicator turns off promptly.
//
// Failure model (all paths leave the recorder idle and reusable, with
// stream tracks stopped and the level-meter context closed):
// - permission denied / no device / mic busy: start() rejects with a
//   human-readable Error (DOMException names are read structurally —
//   a DOMException is NOT an instanceof Error in browsers).
// - cancel() while the permission prompt is up: start() rejects as
//   cancelled once the stream arrives, and the flag never leaks into
//   the next take.
// - cancel() while a stop() is in flight: the take is discarded.
// - recorder error mid-take: a pending stop() rejects; with no stop
//   pending the failure is reported via onError instead of leaving
//   the UI believing it is still recording.
// - mic track ends mid-take (unplugged, OS revokes, another app takes
//   the mic, backgrounding cuts capture): the partial take is flushed
//   and delivered via onInterrupted so it can be saved, not lost.

export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}

export type RecorderState = "idle" | "starting" | "recording" | "stopping";

/** Minimal structural subsets (testable in Node, no DOM lib needed). */
export interface MediaTrackLike {
  stop(): void;
  readyState?: string;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface MediaStreamLike {
  getTracks(): MediaTrackLike[];
}

export interface MediaRecorderLike {
  mimeType: string;
  state?: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((event: { error?: unknown }) => void) | null;
  start(timesliceMs?: number): void;
  stop(): void;
}

/** Injection points for tests; defaults are the browser APIs. */
export interface RecorderDeps {
  getUserMedia?: (constraints: unknown) => Promise<MediaStreamLike>;
  createRecorder?: (
    stream: MediaStreamLike,
    options?: { mimeType: string },
  ) => MediaRecorderLike;
  isTypeSupported?: (mimeType: string) => boolean;
  createAudioContext?: () => AudioContext;
}

export interface VoiceRecorderOptions {
  /**
   * Async failure while recording with no stop() pending (recorder
   * error, or an interruption that produced no audio). The recorder
   * is already cleaned up and idle when this fires.
   */
  onError?: (error: Error) => void;
  /**
   * The mic track ended mid-take; `result` is the salvaged partial
   * take. Without this handler an interrupted take is reported via
   * onError and discarded.
   */
  onInterrupted?: (result: RecordingResult) => void;
  deps?: RecorderDeps;
}

/** Preferred container/codec order; first supported wins. */
export const PREFERRED_MIME_TYPES: readonly string[] = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/ogg",
];

export function pickMimeType(
  isTypeSupported: (mimeType: string) => boolean,
): string | undefined {
  for (const mimeType of PREFERRED_MIME_TYPES) {
    try {
      if (isTypeSupported(mimeType)) return mimeType;
    } catch {
      // Some WebViews throw on unknown types; keep looking.
    }
  }
  return undefined;
}

export function recorderSupported(deps: RecorderDeps = {}): boolean {
  if (deps.getUserMedia && deps.createRecorder) return true;
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined"
  );
}

const MIC_CONSTRAINTS = {
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  },
};

export class VoiceRecorder {
  private readonly options: VoiceRecorderOptions;
  private readonly deps: RecorderDeps;
  private stream: MediaStreamLike | null = null;
  private recorder: MediaRecorderLike | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private stateValue: RecorderState = "idle";
  private stopResolve: ((result: RecordingResult) => void) | null = null;
  private stopReject: ((error: Error) => void) | null = null;
  private discardOnStop = false;
  private interrupted = false;
  /** Incremented per start(); stale recorder/track events are ignored. */
  private session = 0;
  private trackEndedHandler: (() => void) | null = null;

  // Optional level meter (analyser is created only while recording).
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private levelBuffer: Float32Array | null = null;

  constructor(options: VoiceRecorderOptions = {}) {
    this.options = options;
    this.deps = options.deps ?? {};
  }

  get state(): RecorderState {
    return this.stateValue;
  }

  get isRecording(): boolean {
    return this.stateValue === "recording";
  }

  /** Elapsed recording time; 0 when idle/starting. */
  get elapsedMs(): number {
    return this.stateValue === "recording" || this.stateValue === "stopping"
      ? Math.max(0, Date.now() - this.startedAt)
      : 0;
  }

  /**
   * Request the mic and start recording. Rejects with a human-readable
   * Error on denial / missing device / unsupported WebView, leaving the
   * recorder idle and reusable.
   */
  async start(): Promise<void> {
    if (this.stateValue !== "idle") {
      throw new Error("A recording is already in progress.");
    }
    if (!recorderSupported(this.deps)) {
      throw new Error(
        "Voice recording is not supported in this browser/WebView.",
      );
    }
    this.stateValue = "starting";
    this.discardOnStop = false;
    this.interrupted = false;
    const session = ++this.session;
    try {
      this.stream = await this.requestStream();
    } catch (error) {
      // Reset every flag: a cancel() that landed while the prompt was
      // up must not poison the NEXT take when this attempt fails.
      this.discardOnStop = false;
      this.stateValue = "idle";
      throw friendlyMicError(error);
    }
    if (this.discardOnStop || session !== this.session) {
      // cancel() landed while the permission prompt was up.
      this.discardOnStop = false;
      this.releaseStream();
      this.stateValue = "idle";
      throw new Error("Recording cancelled.");
    }

    try {
      const mimeType = pickMimeType(
        this.deps.isTypeSupported ??
          ((t) => MediaRecorder.isTypeSupported(t)),
      );
      this.recorder = this.deps.createRecorder
        ? this.deps.createRecorder(
            this.stream,
            mimeType ? { mimeType } : undefined,
          )
        : (new MediaRecorder(
            this.stream as MediaStream,
            mimeType ? { mimeType } : undefined,
          ) as unknown as MediaRecorderLike);
    } catch (error) {
      this.releaseStream();
      this.stateValue = "idle";
      throw error instanceof Error
        ? error
        : new Error("Could not start the recorder.");
    }

    this.chunks = [];
    const recorder = this.recorder;
    recorder.ondataavailable = (event) => {
      // Ignore late chunks from a previous session's recorder: they
      // would otherwise be spliced into the current take.
      if (session !== this.session || this.recorder !== recorder) return;
      if (event.data && event.data.size > 0) this.chunks.push(event.data);
    };
    recorder.onstop = () => {
      if (session !== this.session || this.recorder !== recorder) return;
      this.finishFromChunks();
    };
    recorder.onerror = (event) => {
      if (session !== this.session || this.recorder !== recorder) return;
      this.handleRecorderError(event?.error);
    };
    this.watchTracks(session);
    this.startLevelMeter();
    this.startedAt = Date.now();
    this.stateValue = "recording";
    try {
      // Timeslice keeps chunks flowing so a long take is not one huge
      // blob event at the end (and survives better if backgrounded).
      recorder.start(250);
    } catch (error) {
      this.cleanup();
      throw error instanceof Error
        ? error
        : new Error("Could not start the recorder.");
    }
  }

  /** Stop and return the take. */
  stop(): Promise<RecordingResult> {
    if (this.stateValue !== "recording" || !this.recorder) {
      return Promise.reject(new Error("Nothing is recording."));
    }
    this.stateValue = "stopping";
    return new Promise<RecordingResult>((resolve, reject) => {
      this.stopResolve = resolve;
      this.stopReject = reject;
      try {
        this.recorder?.stop();
      } catch {
        // Recorder already inactive (OS cut it without an error
        // event): salvage whatever chunks arrived instead of hanging
        // in "stopping" with the mic stream leaked.
        this.finishFromChunks();
      }
    });
  }

  /** Stop and throw the take away. Safe to call in any state. */
  cancel(): void {
    if (this.stateValue === "recording" && this.recorder) {
      this.discardOnStop = true;
      this.stateValue = "stopping";
      try {
        this.recorder.stop();
      } catch {
        this.finishFromChunks();
      }
    } else if (this.stateValue === "starting" || this.stateValue === "stopping") {
      // starting: start() aborts when the stream arrives.
      // stopping: a stop() is in flight — discard its result.
      this.discardOnStop = true;
    }
  }

  /** Current input level 0..1 (RMS), or 0 when not recording. */
  getLevel(): number {
    if (!this.analyser) return 0;
    try {
      const size = this.analyser.fftSize;
      if (!this.levelBuffer || this.levelBuffer.length !== size) {
        this.levelBuffer = new Float32Array(size);
      }
      this.analyser.getFloatTimeDomainData(
        this.levelBuffer as Float32Array<ArrayBuffer>,
      );
      let sum = 0;
      for (const sample of this.levelBuffer) sum += sample * sample;
      return Math.min(1, Math.sqrt(sum / this.levelBuffer.length) * 3);
    } catch {
      return 0;
    }
  }

  private requestStream(): Promise<MediaStreamLike> {
    if (this.deps.getUserMedia) return this.deps.getUserMedia(MIC_CONSTRAINTS);
    return navigator.mediaDevices.getUserMedia(
      MIC_CONSTRAINTS,
    ) as Promise<MediaStreamLike>;
  }

  /** Salvage the partial take if the mic track ends mid-recording. */
  private watchTracks(session: number): void {
    if (!this.stream) return;
    const handler = () => {
      if (session !== this.session) return;
      if (this.stateValue !== "recording" || !this.recorder) return;
      this.interrupted = true;
      this.stateValue = "stopping";
      try {
        this.recorder.stop(); // flushes the final chunk, then onstop
      } catch {
        this.finishFromChunks();
      }
    };
    this.trackEndedHandler = handler;
    for (const track of this.stream.getTracks()) {
      try {
        track.addEventListener?.("ended", handler);
      } catch {
        // Track events are best-effort; recording still works.
      }
    }
  }

  private finishFromChunks(): void {
    const durationMs = Math.max(0, Date.now() - this.startedAt);
    const mimeType =
      this.recorder?.mimeType || this.chunks[0]?.type || "audio/webm";
    const blob = new Blob(this.chunks, { type: mimeType });
    const resolve = this.stopResolve;
    const reject = this.stopReject;
    const discard = this.discardOnStop;
    const interrupted = this.interrupted;
    this.cleanup();
    if (discard) {
      reject?.(new Error("Recording cancelled."));
      return;
    }
    if (blob.size === 0) {
      const error = new Error(
        interrupted
          ? "Recording was interrupted before any audio was captured."
          : "The recording came back empty — try again.",
      );
      if (reject) reject(error);
      else this.options.onError?.(error);
      return;
    }
    const result: RecordingResult = { blob, mimeType, durationMs };
    if (resolve) {
      resolve(result);
    } else if (interrupted) {
      if (this.options.onInterrupted) {
        this.options.onInterrupted(result);
      } else {
        this.options.onError?.(
          new Error("Recording was interrupted and the partial take was discarded."),
        );
      }
    }
  }

  private handleRecorderError(cause: unknown): void {
    const reject = this.stopReject;
    const discard = this.discardOnStop;
    this.cleanup();
    if (discard) {
      reject?.(new Error("Recording cancelled."));
      return;
    }
    const detail =
      cause instanceof Error && cause.message ? ` (${cause.message})` : "";
    const error = new Error(`Recording failed unexpectedly.${detail}`);
    if (reject) reject(error);
    else this.options.onError?.(error);
  }

  private startLevelMeter(): void {
    try {
      const create =
        this.deps.createAudioContext ??
        (() => {
          const scope = globalThis as { AudioContext?: typeof AudioContext };
          if (!scope.AudioContext) throw new Error("no AudioContext");
          return new scope.AudioContext();
        });
      if (!this.stream) return;
      this.audioContext = create();
      const source = this.audioContext.createMediaStreamSource(
        this.stream as MediaStream,
      );
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 512;
      source.connect(this.analyser);
      // Deliberately not connected to destination: no monitoring/feedback.
      if (this.audioContext.state === "suspended") {
        // A suspended context yields a flat level meter forever.
        void this.audioContext.resume().catch(() => undefined);
      }
    } catch {
      // Close a half-built context: browsers cap live AudioContexts,
      // so leaking one per take eventually breaks all audio.
      const ctx = this.audioContext;
      this.analyser = null;
      this.audioContext = null;
      if (ctx) void ctx.close().catch(() => undefined);
    }
  }

  private releaseStream(): void {
    if (!this.stream) return;
    const stream = this.stream;
    this.stream = null;
    for (const track of stream.getTracks()) {
      if (this.trackEndedHandler) {
        try {
          track.removeEventListener?.("ended", this.trackEndedHandler);
        } catch {
          // Already gone.
        }
      }
      try {
        track.stop();
      } catch {
        // One bad track must not stop the others being released.
      }
    }
    this.trackEndedHandler = null;
  }

  private cleanup(): void {
    this.releaseStream();
    if (this.recorder) {
      this.recorder.ondataavailable = null;
      this.recorder.onstop = null;
      this.recorder.onerror = null;
      this.recorder = null;
    }
    this.chunks = [];
    this.stopResolve = null;
    this.stopReject = null;
    this.discardOnStop = false;
    this.interrupted = false;
    this.stateValue = "idle";
    this.analyser = null;
    this.levelBuffer = null;
    if (this.audioContext) {
      void this.audioContext.close().catch(() => undefined);
      this.audioContext = null;
    }
  }
}

function friendlyMicError(error: unknown): Error {
  // DOMException is not an instanceof Error in browsers, so the name
  // must be read structurally or every denial falls through raw.
  const name =
    typeof error === "object" && error !== null
      ? String((error as { name?: unknown }).name ?? "")
      : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return new Error(
      "Microphone permission was denied. Allow mic access for VersoPad, then tap Record again.",
    );
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return new Error("No microphone was found on this device.");
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return new Error(
      "The microphone is busy in another app or could not be started. Close other recording apps, then try again.",
    );
  }
  if (name === "NotSupportedError" || name === "TypeError") {
    return new Error(
      "Voice recording is not supported in this browser/WebView.",
    );
  }
  return error instanceof Error
    ? error
    : new Error("Could not access the microphone.");
}
