// VersoPad audio — original waveform peak computation + canvas render (S2).
//
// Peaks are computed from raw PCM channel data: each output bucket keeps
// the min/max sample across all channels in its slice, which preserves
// transients when zoomed out (averaging would flatten drum hits).

export interface Peak {
  /** Most negative sample in the bucket, -1..0. */
  min: number;
  /** Most positive sample in the bucket, 0..1. */
  max: number;
  /** Root-mean-square level of the bucket, 0..1. */
  rms: number;
}

export const MAX_PEAK_BUCKETS = 4096;

/**
 * Samples examined per bucket at most. A long beat decoded to PCM can
 * hold hundreds of millions of samples; scanning every one on a phone
 * janks for seconds. Beyond this cap the scan strides deterministically
 * (visual waveform only — a transient between stride points can be
 * understated, never invented). Slices at or below the cap are exact.
 */
export const MAX_SAMPLES_PER_BUCKET = 8192;

/**
 * Largest file decodePeaks will hand to decodeAudioData. Playback via
 * the media element streams and has no such cap; only the waveform
 * decode (whole file + full PCM in RAM) is bounded, so importing a
 * huge mix cannot OOM the WebView. ~64 MiB still covers a 3-minute
 * 24-bit WAV beat.
 */
export const MAX_DECODE_BYTES = 64 * 1024 * 1024;

function clampSample(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(-1, value));
}

/**
 * Compute `buckets` peaks from one or more channels of PCM samples.
 * Channels may differ in length; the longest defines the timeline and
 * shorter channels simply stop contributing. Empty input yields
 * zeroed peaks (never throws), so callers can render a flat line.
 */
export function computePeaks(
  channels: readonly ArrayLike<number>[],
  buckets: number,
): Peak[] {
  const count = Math.min(
    MAX_PEAK_BUCKETS,
    Math.max(1, Math.floor(Number.isFinite(buckets) ? buckets : 1)),
  );
  const peaks: Peak[] = Array.from({ length: count }, () => ({
    min: 0,
    max: 0,
    rms: 0,
  }));
  const length = channels.reduce((max, ch) => Math.max(max, ch?.length ?? 0), 0);
  if (length === 0) return peaks;

  for (let bucket = 0; bucket < count; bucket++) {
    const start = Math.floor((bucket * length) / count);
    const end = Math.max(start + 1, Math.floor(((bucket + 1) * length) / count));
    let min = 0;
    let max = 0;
    let sumSquares = 0;
    let samples = 0;
    const step = Math.max(1, Math.floor((end - start) / MAX_SAMPLES_PER_BUCKET));
    for (const channel of channels) {
      if (!channel) continue;
      const channelEnd = Math.min(end, channel.length);
      for (let i = start; i < channelEnd; i += step) {
        const value = clampSample(channel[i]);
        if (value < min) min = value;
        if (value > max) max = value;
        sumSquares += value * value;
        samples += 1;
      }
    }
    peaks[bucket] = {
      min,
      max,
      rms: samples > 0 ? Math.sqrt(sumSquares / samples) : 0,
    };
  }
  return peaks;
}

/** Duck-typed subset of AudioBuffer (avoids a DOM lib dependency in tests). */
export interface PcmBufferLike {
  numberOfChannels: number;
  length: number;
  duration: number;
  sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export function peaksFromBuffer(buffer: PcmBufferLike, buckets: number): Peak[] {
  const channels: Float32Array[] = [];
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }
  return computePeaks(channels, buckets);
}

export interface WaveformBar {
  x: number;
  /** Top y of the bar. */
  yTop: number;
  /** Bottom y of the bar. */
  yBottom: number;
  width: number;
}

/**
 * Pure geometry: map peaks to vertical bars inside a width x height box.
 * A minimum 1px half-height keeps silence visible as a center line.
 */
export function waveformBars(
  peaks: readonly Peak[],
  width: number,
  height: number,
): WaveformBar[] {
  if (peaks.length === 0) return [];
  if (!Number.isFinite(width) || !Number.isFinite(height)) return [];
  if (width <= 0 || height <= 0) return [];
  const mid = height / 2;
  const slot = width / peaks.length;
  const barWidth = Math.max(1, slot * 0.72);
  return peaks.map((peak, i) => {
    const top = mid - Math.max(clampSample(peak?.max), 0) * mid;
    const bottom = mid - Math.min(clampSample(peak?.min), 0) * mid;
    return {
      x: i * slot + (slot - barWidth) / 2,
      yTop: Math.min(top, mid - 0.5),
      yBottom: Math.max(bottom, mid + 0.5),
      width: barWidth,
    };
  });
}

export interface DrawWaveformOptions {
  /** Playback progress 0..1; bars before it use playedColor. */
  progress?: number;
  /** Loop region as 0..1 ratios, shaded behind the bars. */
  loopStartRatio?: number | null;
  loopEndRatio?: number | null;
  barColor?: string;
  playedColor?: string;
  loopColor?: string;
  backgroundColor?: string;
}

/**
 * Render peaks onto a canvas, honoring devicePixelRatio. Guarded: a
 * missing 2d context (Node, old WebView) is a silent no-op.
 */
export function drawWaveform(
  canvas: HTMLCanvasElement | null | undefined,
  peaks: readonly Peak[],
  options: DrawWaveformOptions = {},
): void {
  if (!canvas || typeof canvas.getContext !== "function") return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cssWidth = canvas.clientWidth || canvas.width || 300;
  const cssHeight = canvas.clientHeight || canvas.height || 64;
  const dpr =
    typeof window !== "undefined" && window.devicePixelRatio
      ? Math.min(3, window.devicePixelRatio)
      : 1;
  const pixelWidth = Math.round(cssWidth * dpr);
  const pixelHeight = Math.round(cssHeight * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const {
    progress = 0,
    loopStartRatio = null,
    loopEndRatio = null,
    barColor = "rgba(155,161,177,0.85)",
    playedColor = "#e8b34b",
    loopColor = "rgba(232,179,75,0.16)",
    backgroundColor = "transparent",
  } = options;

  ctx.clearRect(0, 0, cssWidth, cssHeight);
  if (backgroundColor !== "transparent") {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, cssWidth, cssHeight);
  }

  const ratio = (value: number | null): number | null =>
    value !== null && Number.isFinite(value)
      ? Math.min(1, Math.max(0, value))
      : null;
  const loopStart = ratio(loopStartRatio);
  const loopEnd = ratio(loopEndRatio);
  if (loopStart !== null && loopEnd !== null && loopEnd > loopStart) {
    ctx.fillStyle = loopColor;
    ctx.fillRect(
      loopStart * cssWidth,
      0,
      (loopEnd - loopStart) * cssWidth,
      cssHeight,
    );
  }

  const bars = waveformBars(peaks, cssWidth, cssHeight);
  const safeProgress = Number.isFinite(progress)
    ? Math.min(1, Math.max(0, progress))
    : 0;
  const progressX = safeProgress * cssWidth;
  for (const bar of bars) {
    ctx.fillStyle = bar.x + bar.width / 2 <= progressX ? playedColor : barColor;
    ctx.fillRect(bar.x, bar.yTop, bar.width, Math.max(1, bar.yBottom - bar.yTop));
  }

  if (safeProgress > 0 && safeProgress < 1) {
    ctx.fillStyle = playedColor;
    ctx.fillRect(progressX - 0.5, 0, 1, cssHeight);
  }
}

/**
 * Decode an audio file/blob and compute its peaks. Uses a short-lived
 * AudioContext that is closed afterwards. Rejects with a plain Error
 * when WebAudio is unavailable or the file cannot be decoded — callers
 * should still offer playback (the media element may support codecs
 * decodeAudioData does not).
 */
export async function decodePeaks(
  data: Blob | ArrayBuffer,
  buckets = 240,
): Promise<{ peaks: Peak[]; duration: number; sampleRate: number; channels: number }> {
  const Ctor =
    typeof globalThis !== "undefined"
      ? (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
          .AudioContext ??
        (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  const byteLength = data instanceof ArrayBuffer ? data.byteLength : data.size;
  if (!byteLength) throw new Error("That audio file is empty.");
  if (byteLength > MAX_DECODE_BYTES) {
    throw new Error(
      "That file is too large to draw a waveform for — playback still works.",
    );
  }
  if (!Ctor) throw new Error("WebAudio is not available in this environment.");
  const arrayBuffer = data instanceof ArrayBuffer ? data : await data.arrayBuffer();
  const ctx = new Ctor();
  try {
    // decodeAudioData detaches the buffer. Copy only a caller-owned
    // ArrayBuffer; bytes we just read from a Blob are ours to detach,
    // and copying them would double peak memory on a large beat.
    const bytes = data instanceof ArrayBuffer ? arrayBuffer.slice(0) : arrayBuffer;
    const buffer = await ctx.decodeAudioData(bytes);
    return {
      peaks: peaksFromBuffer(buffer, buckets),
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
    };
  } finally {
    void ctx.close().catch(() => undefined);
  }
}
