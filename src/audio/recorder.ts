// VersoPad audio — voice recorder (S2, M3).
//
// MediaRecorder over getUserMedia. The microphone is requested ONLY when
// start() is called from an explicit user tap — constructing or
// importing this module never prompts. Tracks are always stopped on
// stop()/cancel() so the OS mic indicator turns off promptly.

export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}

export type RecorderState = "idle" | "starting" | "recording" | "stopping";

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

export function recorderSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined"
  );
}

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private stateValue: RecorderState = "idle";
  private stopResolve: ((result: RecordingResult) => void) | null = null;
  private stopReject: ((error: Error) => void) | null = null;
  private discardOnStop = false;

  // Optional level meter (analyser is created only while recording).
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;

  get state(): RecorderState {
    return this.stateValue;
  }

  get isRecording(): boolean {
    return this.stateValue === "recording";
  }

  /** Elapsed recording time; 0 when idle. */
  get elapsedMs(): number {
    return this.stateValue === "recording" ? Date.now() - this.startedAt : 0;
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
    if (!recorderSupported()) {
      throw new Error(
        "Voice recording is not supported in this browser/WebView.",
      );
    }
    this.stateValue = "starting";
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (error) {
      this.stateValue = "idle";
      throw friendlyMicError(error);
    }
    if (this.discardOnStop) {
      // cancel() landed while the permission prompt was up.
      this.discardOnStop = false;
      this.releaseStream();
      this.stateValue = "idle";
      throw new Error("Recording cancelled.");
    }

    try {
      const mimeType = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
      this.recorder = new MediaRecorder(
        this.stream,
        mimeType ? { mimeType } : undefined,
      );
    } catch (error) {
      this.releaseStream();
      this.stateValue = "idle";
      throw error instanceof Error
        ? error
        : new Error("Could not start the recorder.");
    }

    this.chunks = [];
    this.discardOnStop = false;
    this.recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.onstop = () => this.handleStop();
    this.recorder.onerror = () => {
      const reject = this.stopReject;
      this.cleanup();
      reject?.(new Error("Recording failed unexpectedly."));
    };
    this.startLevelMeter();
    this.startedAt = Date.now();
    this.stateValue = "recording";
    // Timeslice keeps chunks flowing so a long take is not one huge blob
    // event at the end (and survives better if the app is backgrounded).
    this.recorder.start(250);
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
      this.recorder?.stop();
    });
  }

  /** Stop and throw the take away. Safe to call when idle. */
  cancel(): void {
    if (this.stateValue === "recording" && this.recorder) {
      this.discardOnStop = true;
      this.stateValue = "stopping";
      this.recorder.stop();
    } else if (this.stateValue === "starting") {
      // getUserMedia still pending; mark so start() aborts on resolve is
      // complex — instead release whatever arrives via cleanup flag.
      this.discardOnStop = true;
    }
  }

  /** Current input level 0..1 (RMS), or 0 when not recording. */
  getLevel(): number {
    if (!this.analyser) return 0;
    const data = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const sample of data) sum += sample * sample;
    return Math.min(1, Math.sqrt(sum / data.length) * 3);
  }

  private handleStop(): void {
    const durationMs = Math.max(0, Date.now() - this.startedAt);
    const mimeType = this.recorder?.mimeType || this.chunks[0]?.type || "audio/webm";
    const blob = new Blob(this.chunks, { type: mimeType });
    const resolve = this.stopResolve;
    const reject = this.stopReject;
    const discard = this.discardOnStop;
    this.cleanup();
    if (discard) {
      reject?.(new Error("Recording cancelled."));
    } else if (blob.size === 0) {
      reject?.(new Error("The recording came back empty — try again."));
    } else {
      resolve?.({ blob, mimeType, durationMs });
    }
  }

  private startLevelMeter(): void {
    try {
      const scope = globalThis as { AudioContext?: typeof AudioContext };
      if (!scope.AudioContext || !this.stream) return;
      this.audioContext = new scope.AudioContext();
      const source = this.audioContext.createMediaStreamSource(this.stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 512;
      source.connect(this.analyser);
      // Deliberately not connected to destination: no monitoring/feedback.
    } catch {
      this.analyser = null;
      this.audioContext = null;
    }
  }

  private releaseStream(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
  }

  private cleanup(): void {
    this.releaseStream();
    this.recorder = null;
    this.chunks = [];
    this.stopResolve = null;
    this.stopReject = null;
    this.discardOnStop = false;
    this.stateValue = "idle";
    this.analyser = null;
    if (this.audioContext) {
      void this.audioContext.close().catch(() => undefined);
      this.audioContext = null;
    }
  }
}

function friendlyMicError(error: unknown): Error {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return new Error(
      "Microphone permission was denied. Allow mic access for VersoPad, then tap Record again.",
    );
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return new Error("No microphone was found on this device.");
  }
  if (name === "NotReadableError") {
    return new Error("The microphone is busy in another app.");
  }
  return error instanceof Error
    ? error
    : new Error("Could not access the microphone.");
}
