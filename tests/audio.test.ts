// Unit tests for src/audio/** + PerformanceStrip (S2, M3).
// Pure logic runs in Node; browser shells are exercised through fakes,
// and imports/render must not touch browser APIs.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BeatPlayer,
  MemoryBeatStore,
  MemoryTakeStore,
  Metronome,
  TapTempoTracker,
  VoiceRecorder,
  beatsDue,
  buildTakeExport,
  clampBarsPerLine,
  clampBpm,
  clampPlaybackRate,
  clampSwing,
  clicksDue,
  computePeaks,
  computeTapTempo,
  countInSeconds,
  MAX_DECODE_BYTES,
  currentLineAt,
  currentLineForBeat,
  decodePeaks,
  defaultAccentPattern,
  exportTake,
  extensionForMime,
  filterTakes,
  formatDurationMs,
  formatTime,
  formatTimeSignature,
  getBeatStore,
  initialClickState,
  mediaErrorMessage,
  nextTakeName,
  lineDurationSeconds,
  lineStartSeconds,
  loopWrapTarget,
  normalizeAccentPattern,
  newTakeId,
  normalizeLoop,
  normalizeSubdivision,
  normalizeTimeSignature,
  parseTimeSignature,
  peaksFromBuffer,
  pickMimeType,
  planBeats,
  planClicks,
  recorderSupported,
  sanitizeBeatRecord,
  sanitizeTakeName,
  sanitizeTakeRecord,
  PRIVATE_BEAT_PLACEHOLDER_NAME,
  PRIVATE_TAKE_PLACEHOLDER_NAME,
  TakeCryptoError,
  beatStorageLabel,
  isEncryptedBeatRecord,
  TakeKeyVault,
  decryptTakeMeta,
  encryptTakeRecord,
  exportNeedsDecryptConfirm,
  newTakeSalt,
  secondsPerBar,
  takeStorageLabel,
  secondsPerBeat,
  subdivisionOffsets,
  subdivisionsPerBeat,
  takeFileName,
  timeSignatureOrDefault,
  waveformBars,
  type AudioElementLike,
  type MediaRecorderLike,
  type PrivateTakeAccess,
  type RecordingResult,
  type ScheduledClick,
  type StoredEncryptedBeat,
  type StoredEncryptedTake,
  type VoiceTake,
} from "../src/audio";
import { PerformanceStrip } from "../src/components/PerformanceStrip";

afterEach(() => {
  vi.useRealTimers();
});

describe("time signatures and BPM", () => {
  it("parses valid signatures and rejects invalid ones", () => {
    expect(parseTimeSignature("6/8")).toEqual({ numerator: 6, denominator: 8 });
    expect(parseTimeSignature(" 4 / 4 ")).toEqual({ numerator: 4, denominator: 4 });
    expect(parseTimeSignature("0/4")).toBeNull();
    expect(parseTimeSignature("4/3")).toBeNull();
    expect(parseTimeSignature("17/4")).toBeNull();
    expect(parseTimeSignature("four")).toBeNull();
    expect(parseTimeSignature(undefined)).toBeNull();
    expect(formatTimeSignature({ numerator: 7, denominator: 8 })).toBe("7/8");
    expect(timeSignatureOrDefault("junk")).toEqual({ numerator: 4, denominator: 4 });
  });

  it("clamps BPM and computes beat/bar durations", () => {
    expect(clampBpm(120)).toBe(120);
    expect(clampBpm(5)).toBe(30);
    expect(clampBpm(9999)).toBe(300);
    expect(clampBpm(Number.NaN)).toBe(90);
    expect(clampBpm(undefined)).toBe(90);
    expect(secondsPerBeat(120)).toBe(0.5);
    expect(secondsPerBar(120, { numerator: 4, denominator: 4 })).toBe(2);
    expect(secondsPerBar(60, { numerator: 6, denominator: 8 })).toBe(6);
  });

  it("defaults accents: downbeat, compound groups of three", () => {
    expect(defaultAccentPattern({ numerator: 4, denominator: 4 }))
      .toEqual([true, false, false, false]);
    expect(defaultAccentPattern({ numerator: 6, denominator: 8 }))
      .toEqual([true, false, false, true, false, false]);
    expect(defaultAccentPattern({ numerator: 12, denominator: 8 }))
      .toEqual([true, false, false, true, false, false, true, false, false, true, false, false]);
    expect(defaultAccentPattern({ numerator: 3, denominator: 8 }))
      .toEqual([true, false, false]);
    expect(normalizeAccentPattern([true], { numerator: 3, denominator: 4 }))
      .toEqual([true, true, true]);
    expect(normalizeAccentPattern(null, { numerator: 3, denominator: 4 }))
      .toEqual([true, false, false]);
  });
});

describe("scheduler math", () => {
  it("plans beats with bar/beat/accent and exact times", () => {
    const beats = planBeats({
      bpm: 120,
      timeSignature: { numerator: 3, denominator: 4 },
      startTime: 10,
      count: 7,
    });
    expect(beats.map((b) => b.time)).toEqual([10, 10.5, 11, 11.5, 12, 12.5, 13]);
    expect(beats.map((b) => b.bar)).toEqual([0, 0, 0, 1, 1, 1, 2]);
    expect(beats.map((b) => b.beatInBar)).toEqual([0, 1, 2, 0, 1, 2, 0]);
    expect(beats.map((b) => b.accent))
      .toEqual([true, false, false, true, false, false, true]);
  });

  it("beatsDue only schedules inside the lookahead horizon", () => {
    const ts = { numerator: 4, denominator: 4 };
    const first = beatsDue({ nextIndex: 0, nextTime: 1 }, 0.95, 0.12, 120, ts);
    expect(first.beats.map((b) => b.index)).toEqual([0]);
    expect(first.state).toEqual({ nextIndex: 1, nextTime: 1.5 });
    const second = beatsDue(first.state, 1.45, 0.12, 120, ts);
    expect(second.beats.map((b) => b.time)).toEqual([1.5]);
    expect(second.state.nextIndex).toBe(2);
  });

  it("beatsDue skips hopelessly late beats instead of bursting", () => {
    const ts = { numerator: 4, denominator: 4 };
    // Clock jumped 10 s (throttled tab): at 120 BPM that is 20 beats.
    const result = beatsDue({ nextIndex: 0, nextTime: 0 }, 10, 0.12, 120, ts);
    expect(result.beats.length).toBeLessThanOrEqual(1);
    expect(result.state.nextIndex).toBeGreaterThanOrEqual(20);
    expect(result.state.nextTime).toBeGreaterThanOrEqual(10);
  });

  it("honours a custom accent pattern", () => {
    const beats = planBeats({
      bpm: 60,
      timeSignature: { numerator: 4, denominator: 4 },
      accentPattern: [true, false, true, false],
      startTime: 0,
      count: 4,
    });
    expect(beats.map((b) => b.accent)).toEqual([true, false, true, false]);
  });
});

describe("tap tempo", () => {
  it("derives BPM from the median interval", () => {
    expect(computeTapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(computeTapTempo([0, 1000, 2000])).toBe(60);
    // One sloppy tap does not skew the median.
    expect(computeTapTempo([0, 500, 900, 1500, 2000])).toBe(120);
    expect(computeTapTempo([1000])).toBeNull();
    expect(computeTapTempo([])).toBeNull();
  });

  it("ignores taps before a long gap", () => {
    expect(computeTapTempo([0, 500, 10000, 10500, 11000])).toBe(120);
    expect(computeTapTempo([0, 5000])).toBeNull();
  });

  it("tracker resets after a pause", () => {
    const tracker = new TapTempoTracker();
    expect(tracker.tap(0)).toBeNull();
    expect(tracker.tap(500)).toBe(120);
    expect(tracker.tap(1000)).toBe(120);
    expect(tracker.tap(9000)).toBeNull(); // fresh sequence
    expect(tracker.tap(9500)).toBe(120);
    tracker.reset();
    expect(tracker.tapCount).toBe(0);
  });
});

describe("waveform peaks", () => {
  it("keeps min/max/rms per bucket", () => {
    const peaks = computePeaks([new Float32Array([0, 1, -1, 0.5])], 2);
    expect(peaks[0].max).toBe(1);
    expect(peaks[0].min).toBe(0);
    expect(peaks[1].min).toBe(-1);
    expect(peaks[1].max).toBeCloseTo(0.5);
    expect(peaks[0].rms).toBeCloseTo(Math.SQRT1_2);
  });

  it("merges channels and clamps out-of-range samples", () => {
    const peaks = computePeaks(
      [new Float32Array([2, 0]), new Float32Array([0, -2])],
      1,
    );
    expect(peaks[0]).toEqual({ min: -1, max: 1, rms: expect.closeTo(Math.SQRT1_2) });
  });

  it("empty input yields flat peaks, never throws", () => {
    expect(computePeaks([], 4)).toEqual([
      { min: 0, max: 0, rms: 0 },
      { min: 0, max: 0, rms: 0 },
      { min: 0, max: 0, rms: 0 },
      { min: 0, max: 0, rms: 0 },
    ]);
    expect(computePeaks([new Float32Array(0)], 0)).toHaveLength(1);
  });

  it("more buckets than samples still covers every sample", () => {
    const peaks = computePeaks([new Float32Array([0.25, -0.75])], 8);
    expect(Math.max(...peaks.map((p) => p.max))).toBeCloseTo(0.25);
    expect(Math.min(...peaks.map((p) => p.min))).toBeCloseTo(-0.75);
  });

  it("peaksFromBuffer reads all channels", () => {
    const buffer = {
      numberOfChannels: 2,
      length: 4,
      duration: 1,
      sampleRate: 44100,
      getChannelData: (ch: number) =>
        ch === 0 ? new Float32Array([1, 0, 0, 0]) : new Float32Array([0, 0, 0, -1]),
    };
    const peaks = peaksFromBuffer(buffer, 2);
    expect(peaks[0].max).toBe(1);
    expect(peaks[1].min).toBe(-1);
  });

  it("waveformBars geometry stays inside the box with a visible center line", () => {
    const bars = waveformBars(
      [{ min: -1, max: 1, rms: 0.5 }, { min: 0, max: 0, rms: 0 }],
      100,
      64,
    );
    expect(bars[0].yTop).toBe(0);
    expect(bars[0].yBottom).toBe(64);
    expect(bars[1].yTop).toBeLessThan(32);
    expect(bars[1].yBottom).toBeGreaterThan(32);
    expect(waveformBars([], 100, 64)).toEqual([]);
  });
});

describe("loop + rate + time formatting", () => {
  it("normalizes loop ranges", () => {
    expect(normalizeLoop(2, 6, 10)).toEqual({ start: 2, end: 6 });
    expect(normalizeLoop(6, 2, 10)).toEqual({ start: 2, end: 6 });
    expect(normalizeLoop(-5, 99, 10)).toEqual({ start: 0, end: 10 });
    expect(normalizeLoop(5, 5.01, 10)).toBeNull();
    expect(normalizeLoop(0, 5, 0)).toBeNull();
    expect(normalizeLoop(Number.NaN, 5, 10)).toBeNull();
    expect(loopWrapTarget(6, { start: 2, end: 6 })).toBe(2);
    expect(loopWrapTarget(5.9, { start: 2, end: 6 })).toBeNull();
    expect(loopWrapTarget(9, null)).toBeNull();
  });

  it("clamps playback rate and formats times", () => {
    expect(clampPlaybackRate(1.25)).toBe(1.25);
    expect(clampPlaybackRate(10)).toBe(2);
    expect(clampPlaybackRate(0)).toBe(0.25);
    expect(clampPlaybackRate(undefined)).toBe(1);
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(3661)).toBe("1:01:01");
    expect(formatTime(-3)).toBe("0:00");
    expect(formatDurationMs(90_000)).toBe("1:30");
  });
});

// ------------------------------------------------------------- fake shells

class FakeOscillator {
  type = "sine";
  frequency = { value: 0 };
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stopped = false;
  disconnected = false;
  connect(): void {}
  disconnect(): void { this.disconnected = true; }
  start(when: number): void { this.startedAt = when; }
  stop(): void { this.stopped = true; }
}

class FakeAudioContext {
  currentTime = 0;
  state = "running";
  destination = {};
  oscillators: FakeOscillator[] = [];
  gains: { gain: { value: number } }[] = [];
  closed = false;
  createGain() {
    const node = {
      gain: {
        value: 0,
        setValueAtTime: () => undefined,
        linearRampToValueAtTime: () => undefined,
        exponentialRampToValueAtTime: () => undefined,
        setTargetAtTime: () => undefined,
      },
      connect: () => undefined,
      disconnect: () => undefined,
    };
    this.gains.push(node);
    return node;
  }
  createOscillator(): FakeOscillator {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc;
  }
  async resume(): Promise<void> { this.state = "running"; }
  async close(): Promise<void> { this.closed = true; this.state = "closed"; }
}

describe("Metronome (fake AudioContext)", () => {
  it("schedules accented/downbeat clicks on the audio clock and stops cleanly", async () => {
    vi.useFakeTimers();
    const ctx = new FakeAudioContext();
    const seen: number[] = [];
    const metronome = new Metronome({
      bpm: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      contextFactory: () => ctx as unknown as AudioContext,
      onBeat: (beat) => seen.push(beat.beatInBar),
    });
    await metronome.start();
    expect(metronome.isRunning).toBe(true);
    // First beat 60 ms out, accented (higher pitch).
    expect(ctx.oscillators).toHaveLength(1);
    expect(ctx.oscillators[0].startedAt).toBeCloseTo(0.06);
    expect(ctx.oscillators[0].frequency.value).toBeGreaterThan(1500);

    await vi.advanceTimersByTimeAsync(70); // beat 0 visual callback
    ctx.currentTime = 0.55;
    await vi.advanceTimersByTimeAsync(30);
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(2);
    expect(ctx.oscillators[1].frequency.value).toBeLessThan(1500);
    expect(seen[0]).toBe(0);

    metronome.stop();
    expect(metronome.isRunning).toBe(false);
    const count = ctx.oscillators.length;
    ctx.currentTime = 5;
    await vi.advanceTimersByTimeAsync(200);
    expect(ctx.oscillators).toHaveLength(count);
    await metronome.dispose();
  });

  it("setBpm/setTimeSignature update state without a context", () => {
    const metronome = new Metronome({ bpm: 90 });
    metronome.setBpm(1000);
    expect(metronome.currentBpm).toBe(300);
    metronome.setTimeSignature({ numerator: 6, denominator: 8 });
    expect(metronome.currentAccentPattern)
      .toEqual([true, false, false, true, false, false]);
  });
});

class FakeAudioElement implements AudioElementLike {
  src = "";
  currentTime = 0;
  duration = 30;
  playbackRate = 1;
  volume = 1;
  paused = true;
  loop = false;
  preservesPitch = false;
  error: { code: number } | null = null;
  private listeners = new Map<string, Set<() => void>>();
  async play(): Promise<void> { this.paused = false; this.emit("play"); }
  pause(): void { this.paused = true; this.emit("pause"); }
  load(): void {}
  addEventListener(type: string, listener: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)?.add(listener);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
}

describe("BeatPlayer (fake element)", () => {
  it("loads, plays, wraps the A-B loop, and applies rate", async () => {
    vi.useFakeTimers();
    const element = new FakeAudioElement();
    const states: boolean[] = [];
    const player = new BeatPlayer({
      elementFactory: () => element,
      onPlayStateChange: (playing) => states.push(playing),
    });
    player.loadBlob(new Blob(["beat"], { type: "audio/wav" }), "beat.wav");
    expect(player.fileName).toBe("beat.wav");
    expect(player.hasTrack).toBe(true);

    expect(player.setLoop(4, 8)).toEqual({ start: 4, end: 8 });
    expect(player.isLoopEnabled).toBe(true);
    player.setPlaybackRate(0.75);
    expect(element.playbackRate).toBe(0.75);
    expect(element.preservesPitch).toBe(true);

    await player.play();
    expect(player.isPlaying).toBe(true);
    element.currentTime = 8.2;
    await vi.advanceTimersByTimeAsync(50); // watcher tick wraps the loop
    // Overshoot past B is carried into the next pass (phase preserved).
    expect(element.currentTime).toBeCloseTo(4.2);

    player.stop();
    expect(player.isPlaying).toBe(false);
    expect(element.currentTime).toBe(4); // back to loop start
    expect(states).toContain(true);
    player.dispose();
    expect(player.hasTrack).toBe(false);
  });

  it("rejects an unusable loop range", () => {
    const element = new FakeAudioElement();
    const player = new BeatPlayer({ elementFactory: () => element });
    player.loadBlob(new Blob(["x"]), "x.wav");
    expect(player.setLoop(5, 5)).toBeNull();
    expect(player.isLoopEnabled).toBe(false);
    player.dispose();
  });
});

describe("takes store (memory semantics = IndexedDB semantics)", () => {
  it("pins takes to document+section, lists newest first, deletes", async () => {
    const store = new MemoryTakeStore();
    expect(store.persistent).toBe(false);
    const a = await store.save(new Blob(["a"], { type: "audio/webm" }), {
      documentId: "doc-1", sectionId: "verse-1", name: "Verse 1 1",
      durationMs: 5000, bpm: 92, key: "C minor", timeSignature: "4/4",
    });
    const b = await store.save(new Blob(["bb"], { type: "audio/webm" }), {
      documentId: "doc-1", sectionId: "hook-1", durationMs: 3000,
    });
    await store.save(new Blob(["ccc"]), { documentId: "doc-2", sectionId: null });

    expect(a.sectionId).toBe("verse-1");
    expect(a.bpm).toBe(92);
    expect(a.size).toBe(1);

    const docTakes = await store.list({ documentId: "doc-1" });
    expect(docTakes.map((t) => t.id)).toEqual([b.id, a.id]);
    const verseTakes = await store.list({ documentId: "doc-1", sectionId: "verse-1" });
    expect(verseTakes.map((t) => t.id)).toEqual([a.id]);
    // Listings never leak blobs.
    expect(docTakes[0]).not.toHaveProperty("blob");

    const got = await store.get(a.id);
    expect(got?.take.name).toBe("Verse 1 1");
    expect(got?.blob.size).toBe(1);
    expect(await store.get("missing")).toBeNull();

    expect(await store.delete(a.id)).toBe(true);
    expect(await store.delete(a.id)).toBe(false);
    expect(await store.list({ documentId: "doc-1" })).toHaveLength(1);
  });

  it("requires a document id", async () => {
    const store = new MemoryTakeStore();
    await expect(store.save(new Blob(["x"]), { documentId: "" })).rejects.toThrow();
  });

  it("filterTakes is pure and sorts newest first", () => {
    const base: VoiceTake = {
      id: "1", documentId: "d", sectionId: null, name: "t",
      mimeType: "audio/webm", size: 1, durationMs: 1, createdAt: 1,
    };
    const takes = [
      base,
      { ...base, id: "2", createdAt: 5, sectionId: "s" },
      { ...base, id: "3", createdAt: 3, documentId: "other" },
    ];
    expect(filterTakes(takes, { documentId: "d" }).map((t) => t.id)).toEqual(["2", "1"]);
    expect(takes.map((t) => t.id)).toEqual(["1", "2", "3"]); // input untouched
  });

  // Regression (D2): two saves in the same millisecond share createdAt.
  // With bare-UUID ids the id tiebreak scrambled save order, so
  // "newest first" flaked. Ids now sort by creation order; these tests
  // pin equal timestamps explicitly — no sleeps, no timing luck.
  it("newTakeId sorts by creation order at equal timestamps", () => {
    const now = 1_767_000_000_000;
    const ids = [newTakeId(now), newTakeId(now), newTakeId(now)];
    expect([...ids].sort()).toEqual(ids); // later save = larger id
    expect(newTakeId(now + 1) > ids[2]).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });

  it("filterTakes orders equal createdAt by id, regardless of input order", () => {
    const base: VoiceTake = {
      id: "take-a", documentId: "d", sectionId: null, name: "t",
      mimeType: "audio/webm", size: 1, durationMs: 1, createdAt: 100,
    };
    const takes = [
      { ...base, id: "take-b" },
      { ...base, id: "take-d", createdAt: 200 },
      { ...base, id: "take-a" },
      { ...base, id: "take-c" },
    ];
    const expected = ["take-d", "take-c", "take-b", "take-a"];
    expect(filterTakes(takes).map((t) => t.id)).toEqual(expected);
    expect(filterTakes([...takes].reverse()).map((t) => t.id)).toEqual(expected);
  });

  it("rapid saves list in exact reverse save order", async () => {
    const store = new MemoryTakeStore();
    const saved: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      const take = await store.save(new Blob([`t${i}`]), {
        documentId: "doc-rapid",
        name: `Take ${i}`,
      });
      saved.push(take.id);
    }
    const listed = await store.list({ documentId: "doc-rapid" });
    expect(listed.map((t) => t.id)).toEqual([...saved].reverse());
  });
});

describe("recorder guards", () => {
  it("pickMimeType prefers opus/webm and tolerates throwers", () => {
    expect(pickMimeType(() => true)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType((t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(pickMimeType(() => false)).toBeUndefined();
    expect(pickMimeType(() => { throw new Error("no"); })).toBeUndefined();
  });

  it("constructing/importing never requests the mic; start fails cleanly in Node", async () => {
    const recorder = new VoiceRecorder();
    expect(recorder.state).toBe("idle");
    expect(recorder.getLevel()).toBe(0);
    if (!recorderSupported()) {
      await expect(recorder.start()).rejects.toThrow(/not supported/);
      expect(recorder.state).toBe("idle");
    }
    await expect(recorder.stop()).rejects.toThrow(/Nothing is recording/);
    recorder.cancel(); // safe when idle
  });
});

describe("PerformanceStrip render (no browser APIs)", () => {
  it("renders metadata controls, metronome, beat and record UI", () => {
    const html = renderToString(
      createElement(PerformanceStrip, {
        metadata: { bpm: 92, key: "C minor", timeSignature: "6/8" },
        onMetadataChange: () => undefined,
        documentId: "doc-1",
        activeSectionId: "verse-1",
        activeSectionLabel: "Verse 1",
      }),
    );
    expect(html).toContain("Performance");
    expect(html).toContain("Start click");
    expect(html).toContain("Tap tempo");
    expect(html).toContain("92");
    expect(html).toContain("C minor");
    expect(html).toContain("6/8");
    expect(html).toContain("Import beat");
    expect(html).toContain("Loop section");
    expect(html).toContain("Record take");
    expect(html).toContain("Verse 1");
    // 6/8 -> six beat dots.
    expect(html.match(/aria-label="Beat \d/g)).toHaveLength(6);
  });

  it("renders defaults when metadata is empty", () => {
    const html = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: "doc-1",
      }),
    );
    expect(html).toContain("90");
    expect(html).toContain("4/4");
    expect(html.match(/aria-label="Beat \d/g)).toHaveLength(4);
  });
});

// ------------------------------------------------------------ phase 2

describe("subdivisions and swing (pure)", () => {
  it("offsets: straight, swung 8ths/16ths, triplets ignore swing", () => {
    expect(subdivisionOffsets("off", 1)).toEqual([0]);
    expect(subdivisionOffsets("eighths", 0)).toEqual([0, 0.5]);
    expect(subdivisionOffsets("eighths", 1)[1]).toBeCloseTo(2 / 3);
    expect(subdivisionOffsets("eighths", 0.5)[1]).toBeCloseTo(7 / 12);
    expect(subdivisionOffsets("sixteenths", 0)).toEqual([0, 0.25, 0.5, 0.75]);
    const swung16 = subdivisionOffsets("sixteenths", 1);
    expect(swung16[1]).toBeCloseTo(1 / 3);
    expect(swung16[2]).toBe(0.5);
    expect(swung16[3]).toBeCloseTo(5 / 6);
    expect(subdivisionOffsets("triplets", 1)).toEqual([0, 1 / 3, 2 / 3]);
    // Always strictly increasing and inside the beat.
    for (const sub of ["eighths", "sixteenths", "triplets"] as const) {
      const offsets = subdivisionOffsets(sub, 0.7);
      for (let i = 1; i < offsets.length; i++) {
        expect(offsets[i]).toBeGreaterThan(offsets[i - 1]);
        expect(offsets[i]).toBeLessThan(1);
      }
    }
  });

  it("clamps swing and normalizes subdivision names", () => {
    expect(clampSwing(-1)).toBe(0);
    expect(clampSwing(2)).toBe(1);
    expect(clampSwing(Number.NaN)).toBe(0);
    expect(clampSwing(undefined)).toBe(0);
    expect(normalizeSubdivision("triplets")).toBe("triplets");
    expect(normalizeSubdivision("32nds")).toBe("off");
    expect(normalizeSubdivision(undefined)).toBe("off");
    expect(subdivisionsPerBeat("sixteenths")).toBe(4);
    expect(subdivisionsPerBeat("off")).toBe(1);
  });

  it("planClicks interleaves subdivisions with swing timing", () => {
    const clicks = planClicks({
      bpm: 120, // 0.5 s per beat
      timeSignature: { numerator: 4, denominator: 4 },
      subdivision: "eighths",
      swing: 1,
      startTime: 0,
      count: 4,
    });
    expect(clicks.map((c) => c.index)).toEqual([0, 0, 1, 1]);
    expect(clicks.map((c) => c.subdivisionIndex)).toEqual([0, 1, 0, 1]);
    expect(clicks[0].time).toBe(0);
    expect(clicks[1].time).toBeCloseTo(1 / 3); // swung offbeat
    expect(clicks[2].time).toBe(0.5);
    expect(clicks[3].time).toBeCloseTo(5 / 6);
    expect(clicks.map((c) => c.accent)).toEqual([true, false, false, false]);
    expect(clicks.map((c) => c.isSubdivision)).toEqual([false, true, false, true]);
    expect(clicks.every((c) => !c.countIn)).toBe(true);
  });

  it("planClicks runs through a count-in bar on negative beats", () => {
    const clicks = planClicks({
      bpm: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      startTime: 0,
      fromBeatIndex: -4,
      count: 6,
    });
    expect(clicks.map((c) => c.index)).toEqual([-4, -3, -2, -1, 0, 1]);
    expect(clicks.map((c) => c.bar)).toEqual([-1, -1, -1, -1, 0, 0]);
    expect(clicks.map((c) => c.beatInBar)).toEqual([0, 1, 2, 3, 0, 1]);
    expect(clicks.map((c) => c.countIn))
      .toEqual([true, true, true, true, false, false]);
    expect(clicks.map((c) => c.accent))
      .toEqual([true, false, false, false, true, false]);
    expect(clicks.map((c) => c.time)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    expect(countInSeconds(120, { numerator: 4, denominator: 4 })).toBe(2);
    expect(countInSeconds(120, { numerator: 3, denominator: 4 }, 2)).toBe(3);
  });

  it("initialClickState anchors beat 0 after the count-in bar", () => {
    const ts = { numerator: 4, denominator: 4 };
    expect(initialClickState(10, 120, ts, 1)).toEqual({
      nextBeatIndex: -4,
      nextSubdivisionIndex: 0,
      subdivisionsPerBeat: 1,
      nextBeatTime: 8,
    });
    expect(initialClickState(10, 120, ts)).toEqual({
      nextBeatIndex: 0,
      nextSubdivisionIndex: 0,
      subdivisionsPerBeat: 1,
      nextBeatTime: 10,
    });
  });

  it("clicksDue respects the horizon and swing", () => {
    const ts = { numerator: 4, denominator: 4 };
    const first = clicksDue(
      { nextBeatIndex: 0, nextSubdivisionIndex: 0, subdivisionsPerBeat: 2, nextBeatTime: 0 },
      0, 0.12, 120, ts, null, { subdivision: "eighths", swing: 1 },
    );
    expect(first.clicks.map((c) => c.time)).toEqual([0]);
    expect(first.state.nextSubdivisionIndex).toBe(1);
    const second = clicksDue(first.state, 0.3, 0.12, 120, ts, null, {
      subdivision: "eighths",
      swing: 1,
    });
    expect(second.clicks).toHaveLength(1);
    expect(second.clicks[0].time).toBeCloseTo(1 / 3);
    expect(second.clicks[0].isSubdivision).toBe(true);
    expect(second.state.nextBeatIndex).toBe(1);
  });

  it("clicksDue skips hopelessly late clicks instead of bursting", () => {
    const ts = { numerator: 4, denominator: 4 };
    const result = clicksDue(
      { nextBeatIndex: 0, nextSubdivisionIndex: 0, subdivisionsPerBeat: 4, nextBeatTime: 0 },
      10, 0.12, 120, ts, null, { subdivision: "sixteenths" },
    );
    expect(result.clicks.length).toBeLessThanOrEqual(1);
    expect(result.state.nextBeatIndex).toBeGreaterThanOrEqual(19);
    expect(result.state.nextBeatTime).toBeGreaterThanOrEqual(9.5);
  });

  it("clicksDue remaps position on a live subdivision change", () => {
    const ts = { numerator: 4, denominator: 4 };
    // Halfway through beat 3 in 16ths (index 2 of 4) -> 8th #1 of 2.
    const result = clicksDue(
      { nextBeatIndex: 3, nextSubdivisionIndex: 2, subdivisionsPerBeat: 4, nextBeatTime: 2 },
      1.9, 0.7, 120, ts, null, { subdivision: "eighths" },
    );
    expect(result.clicks[0].index).toBe(3);
    expect(result.clicks[0].subdivisionIndex).toBe(1);
    expect(result.clicks[0].time).toBe(2.25);
    expect(result.clicks[1].index).toBe(4);
    expect(result.clicks[1].time).toBe(2.5);
  });
});

describe("Metronome count-in + subdivisions (fake AudioContext)", () => {
  it("counts in one bar, ticks subdivisions quietly, then lands beat 0", async () => {
    vi.useFakeTimers();
    const ctx = new FakeAudioContext();
    const seen: ScheduledClick[] = [];
    const metronome = new Metronome({
      bpm: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      subdivision: "eighths",
      countIn: true,
      contextFactory: () => ctx as unknown as AudioContext,
      onBeat: (beat) => seen.push(beat),
    });
    expect(metronome.countInEnabled).toBe(true);
    await metronome.start();
    expect(metronome.isCountingIn).toBe(true);
    // First click: count-in downbeat, accented pitch, ~60 ms out.
    expect(ctx.oscillators).toHaveLength(1);
    expect(ctx.oscillators[0].startedAt).toBeCloseTo(0.06);
    expect(ctx.oscillators[0].frequency.value).toBeGreaterThan(1500);

    await vi.advanceTimersByTimeAsync(70);
    expect(seen[0].index).toBe(-4);
    expect(seen[0].countIn).toBe(true);
    expect(seen[0].beatInBar).toBe(0);

    // Subdivision tick inside the count-in beat: lower pitch.
    ctx.currentTime = 0.3;
    await vi.advanceTimersByTimeAsync(30);
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(2);
    expect(ctx.oscillators[1].startedAt).toBeCloseTo(0.31);
    expect(ctx.oscillators[1].frequency.value).toBeLessThan(1000);

    // Jump to just before the real downbeat (0.06 + one 2 s bar).
    ctx.currentTime = 2.0;
    await vi.advanceTimersByTimeAsync(30);
    await vi.advanceTimersByTimeAsync(80);
    const downbeat = seen.find((c) => c.index === 0 && !c.isSubdivision);
    expect(downbeat).toBeDefined();
    expect(downbeat?.countIn).toBe(false);
    expect(downbeat?.accent).toBe(true);
    expect(metronome.isCountingIn).toBe(false);
    metronome.stop();
    await metronome.dispose();
  });

  it("setters clamp swing/subdivision/count-in without a context", () => {
    const metronome = new Metronome({ bpm: 90, swing: 5 });
    expect(metronome.currentSwing).toBe(1);
    metronome.setSwing(-2);
    expect(metronome.currentSwing).toBe(0);
    metronome.setSubdivision("triplets");
    expect(metronome.currentSubdivision).toBe("triplets");
    metronome.setCountIn(true);
    expect(metronome.countInEnabled).toBe(true);
    expect(metronome.isCountingIn).toBe(false); // not running
  });
});

describe("persisted beat store (memory semantics = IndexedDB semantics)", () => {
  it("saves, loads, replaces and removes one beat per document", async () => {
    const store = new MemoryBeatStore();
    expect(store.persistent).toBe(false);
    expect(await store.load("doc-1")).toBeNull();

    const saved = await store.save(
      "doc-1",
      new Blob(["beat-one"], { type: "audio/mpeg" }),
      { name: "dark beat.mp3", durationMs: 180_000 },
    );
    expect(saved.name).toBe("dark beat.mp3");
    expect(saved.size).toBe(8);
    expect(saved.durationMs).toBe(180_000);

    const loaded = await store.load("doc-1");
    expect(loaded?.beat.name).toBe("dark beat.mp3");
    expect(loaded?.blob.size).toBe(8);
    expect(await store.load("doc-2")).toBeNull(); // per-document isolation

    // Importing again replaces, never stacks.
    await store.save("doc-1", new Blob(["beat-two-longer"]), { name: "new.wav" });
    const replaced = await store.load("doc-1");
    expect(replaced?.beat.name).toBe("new.wav");
    expect(replaced?.blob.size).toBe(15);

    expect(await store.remove("doc-1")).toBe(true);
    expect(await store.load("doc-1")).toBeNull();
    expect(await store.remove("doc-1")).toBe(false);
  });

  it("validates document id and empty files; Node fallback is memory", async () => {
    const store = new MemoryBeatStore();
    await expect(store.save("", new Blob(["x"]))).rejects.toThrow(/document/);
    await expect(store.save("doc-1", new Blob([]))).rejects.toThrow(/empty/);
    // No IndexedDB in Node: the shared store reports non-persistent.
    expect(getBeatStore().persistent).toBe(false);
  });

  it("BeatPlayer.clear unloads and stays reusable", async () => {
    const element = new FakeAudioElement();
    const player = new BeatPlayer({ elementFactory: () => element });
    player.loadBlob(new Blob(["beat"]), "beat.wav");
    player.setLoop(4, 8);
    await player.play();
    player.clear();
    expect(player.hasTrack).toBe(false);
    expect(player.fileName).toBe("");
    expect(player.isPlaying).toBe(false);
    expect(player.loop).toBeNull();
    player.loadBlob(new Blob(["beat2"]), "beat2.wav");
    expect(player.hasTrack).toBe(true);
    expect(player.fileName).toBe("beat2.wav");
    player.dispose();
  });
});

describe("take export / share", () => {
  const take: VoiceTake = {
    id: "take-1",
    documentId: "doc-1",
    sectionId: "verse-1",
    name: "Verse 1 2",
    mimeType: "audio/webm;codecs=opus",
    size: 3,
    durationMs: 5000,
    createdAt: 1,
  };
  const blob = new Blob(["abc"], { type: "audio/webm;codecs=opus" });

  it("builds safe file names with the right extension", () => {
    expect(extensionForMime("audio/webm;codecs=opus")).toBe("webm");
    expect(extensionForMime("audio/mp4")).toBe("m4a");
    expect(extensionForMime("audio/mpeg")).toBe("mp3");
    expect(extensionForMime("nonsense")).toBe("webm");
    expect(takeFileName("Verse 1 2", "audio/webm")).toBe("Verse 1 2.webm");
    expect(takeFileName("Verse 1/2: take?", "audio/webm")).toBe("Verse 1 2 take.webm");
    expect(takeFileName("Hook.wav", "audio/mp4")).toBe("Hook.m4a");
    expect(takeFileName("Hook.webm", "audio/webm")).toBe("Hook.webm");
    expect(takeFileName("", "audio/ogg")).toBe("VersoPad take.ogg");
    expect(takeFileName("///", "audio/ogg")).toBe("VersoPad take.ogg");
    const long = takeFileName("x".repeat(200), "audio/webm");
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long.endsWith(".webm")).toBe(true);
    expect(buildTakeExport(take, blob).fileName).toBe("Verse 1 2.webm");
  });

  it("shares when the platform can share files", async () => {
    const shared: { title: string; files: (File | Blob)[] }[] = [];
    const result = await exportTake(take, blob, {
      canShareFiles: () => true,
      share: async (data) => { shared.push(data); },
      download: () => { throw new Error("must not download"); },
    });
    expect(result).toEqual({ method: "share", fileName: "Verse 1 2.webm" });
    expect(shared[0].title).toBe("Verse 1 2");
    expect((shared[0].files[0] as File).name).toBe("Verse 1 2.webm");
  });

  it("user cancelling the share sheet never falls through to download", async () => {
    let downloads = 0;
    const result = await exportTake(take, blob, {
      canShareFiles: () => true,
      share: async () => {
        const error = new Error("cancelled");
        error.name = "AbortError";
        throw error;
      },
      download: () => { downloads += 1; },
    });
    expect(result.method).toBe("cancelled");
    expect(downloads).toBe(0);
  });

  it("share failure falls back to download; download-only works", async () => {
    const downloaded: string[] = [];
    const fallback = await exportTake(take, blob, {
      canShareFiles: () => true,
      share: async () => { throw new Error("no share target"); },
      download: (_blob, fileName) => { downloaded.push(fileName); },
    });
    expect(fallback.method).toBe("download");
    expect(downloaded).toEqual(["Verse 1 2.webm"]);

    const downloadOnly = await exportTake(take, blob, {
      download: (_blob, fileName) => { downloaded.push(fileName); },
    });
    expect(downloadOnly.method).toBe("download");

    const noShare = await exportTake(
      take,
      blob,
      {
        canShareFiles: () => true,
        share: async () => { throw new Error("must not share"); },
        download: () => undefined,
      },
      { preferShare: false },
    );
    expect(noShare.method).toBe("download");
  });

  it("throws a friendly error when no route exists", async () => {
    await expect(exportTake(take, blob, {})).rejects.toThrow(/still saved/);
  });
});

describe("performance line-follow (pure)", () => {
  const ts44 = { numerator: 4, denominator: 4 };

  it("computes line, progress and timing from elapsed seconds", () => {
    // 120 BPM, 4/4, 1 bar/line -> 2 s per line.
    expect(lineDurationSeconds({ bpm: 120, timeSignature: ts44 })).toBe(2);
    const start = currentLineAt(0, { bpm: 120, timeSignature: ts44 });
    expect(start.lineIndex).toBe(0);
    expect(start.lineProgress).toBe(0);
    const late = currentLineAt(1.9, { bpm: 120, timeSignature: ts44 });
    expect(late.lineIndex).toBe(0);
    expect(late.lineProgress).toBeCloseTo(0.95);
    expect(late.secondsUntilNextLine).toBeCloseTo(0.1);
    const next = currentLineAt(2, { bpm: 120, timeSignature: ts44 });
    expect(next.lineIndex).toBe(1);
    expect(next.lineProgress).toBe(0);
    expect(next.beatInBar).toBe(0);
  });

  it("start offset (count-in/intro) reports line -1 until line 0", () => {
    const options = { bpm: 120, timeSignature: ts44, startOffsetSeconds: 2 };
    const during = currentLineAt(1, options);
    expect(during.lineIndex).toBe(-1);
    expect(during.secondsUntilNextLine).toBe(1);
    expect(currentLineAt(2, options).lineIndex).toBe(0);
    expect(lineStartSeconds(2, options)).toBe(6);
    expect(currentLineAt(-5, { bpm: 120 }).lineIndex).toBe(-1);
    expect(currentLineAt(Number.NaN, { bpm: 120 }).lineIndex).toBe(-1);
  });

  it("fractional and multi-bar lines, compound meter", () => {
    // Two lines per bar: 1 s per line at 120 BPM 4/4.
    const fast = currentLineAt(2.5, { bpm: 120, barsPerLine: 0.5, timeSignature: ts44 });
    expect(fast.lineIndex).toBe(2);
    expect(fast.lineProgress).toBeCloseTo(0.5);
    // One line over two bars: 4 s per line.
    const slow = currentLineAt(3, { bpm: 120, barsPerLine: 2, timeSignature: ts44 });
    expect(slow.lineIndex).toBe(0);
    expect(slow.lineProgress).toBeCloseTo(0.75);
    expect(slow.barInLine).toBeCloseTo(1.5);
    // 6/8 at 120 eighth-note BPM: 3 s per bar/line.
    const compound = currentLineAt(3, {
      bpm: 120,
      timeSignature: { numerator: 6, denominator: 8 },
    });
    expect(compound.lineIndex).toBe(1);
    expect(compound.beatInBar).toBe(0);
    expect(clampBarsPerLine(0)).toBe(1);
    expect(clampBarsPerLine(Number.NaN)).toBe(1);
    expect(clampBarsPerLine(100)).toBe(16);
  });

  it("lineCount clamps and reports completion", () => {
    const done = currentLineAt(10, { bpm: 120, timeSignature: ts44, lineCount: 2 });
    expect(done.isComplete).toBe(true);
    expect(done.lineIndex).toBe(1);
    expect(done.lineProgress).toBe(1);
    expect(done.secondsUntilNextLine).toBe(0);
    const notDone = currentLineAt(3, { bpm: 120, timeSignature: ts44, lineCount: 2 });
    expect(notDone.isComplete).toBe(false);
    expect(notDone.lineIndex).toBe(1);
  });

  it("beat-index entry point matches count-in and elapsed math", () => {
    const options = { bpm: 120, timeSignature: ts44 };
    expect(currentLineForBeat(-4, options).lineIndex).toBe(-1); // count-in
    expect(currentLineForBeat(-1, options).secondsUntilNextLine).toBe(0.5);
    expect(currentLineForBeat(0, options).lineIndex).toBe(0);
    const beat6 = currentLineForBeat(6, options);
    expect(beat6.lineIndex).toBe(1);
    expect(beat6.beatInBar).toBe(2);
    expect(beat6.barInLine).toBeCloseTo(0.5);
    expect(currentLineForBeat(3.5, options).lineProgress).toBeCloseTo(0.875);
    // Same instant via elapsed: beat 6 at 120 BPM = 3 s.
    expect(currentLineAt(3, options).lineIndex).toBe(beat6.lineIndex);
  });
});

describe("PerformanceStrip phase 2 render", () => {
  it("renders count-in, subdivision, swing, bars/line and beat removal", () => {
    const html = renderToString(
      createElement(PerformanceStrip, {
        metadata: { bpm: 92, key: "C minor", timeSignature: "4/4" },
        onMetadataChange: () => undefined,
        documentId: "doc-1",
        activeSectionId: "verse-1",
        activeSectionLabel: "Verse 1",
      }),
    );
    expect(html).toContain("Count-in");
    expect(html).toContain("Subdivision");
    expect(html).toContain("8ths");
    expect(html).toContain("16ths");
    expect(html).toContain("Triplets");
    expect(html).toContain("Swing 0%");
    expect(html).toContain("Bars/line");
    expect(html).toContain("Line —");
    expect(html).toContain("Remove beat");
    expect(html).toContain("Import beat");
  });
});

// ------------------------------------------------------------ G2 hardening

describe("G2 pure-math guards", () => {
  it("normalizeTimeSignature coerces corrupt meters, passes valid ones", () => {
    expect(normalizeTimeSignature({ numerator: 6, denominator: 8 }))
      .toEqual({ numerator: 6, denominator: 8 });
    expect(normalizeTimeSignature({ numerator: 0, denominator: 3 }))
      .toEqual({ numerator: 4, denominator: 4 });
    expect(normalizeTimeSignature({ numerator: Number.NaN, denominator: 4 }))
      .toEqual({ numerator: 4, denominator: 4 });
    expect(normalizeTimeSignature({ numerator: 99, denominator: 16 }))
      .toEqual({ numerator: 16, denominator: 16 });
    expect(normalizeTimeSignature(null)).toEqual({ numerator: 4, denominator: 4 });
    expect(normalizeTimeSignature(undefined)).toEqual({ numerator: 4, denominator: 4 });
  });

  it("schedulers recover from corrupt state instead of going silent", () => {
    const ts = { numerator: 4, denominator: 4 };
    const clicks = clicksDue(
      {
        nextBeatIndex: Number.NaN,
        nextSubdivisionIndex: Number.NaN,
        subdivisionsPerBeat: Number.NaN,
        nextBeatTime: Number.NaN,
      },
      5, 0.12, 120, ts,
    );
    expect(clicks.clicks).toHaveLength(1);
    expect(clicks.clicks[0].time).toBe(5);
    expect(Number.isFinite(clicks.state.nextBeatTime)).toBe(true);

    const beats = beatsDue(
      { nextIndex: Number.NaN, nextTime: Number.NaN },
      5, 0.12, 120, ts,
    );
    expect(beats.beats).toHaveLength(1);
    expect(beats.state.nextTime).toBe(5.5);

    // NaN horizon: no clicks, but the state stays finite/reusable.
    const none = clicksDue(clicks.state, 5, Number.NaN, 120, ts);
    expect(none.clicks).toHaveLength(0);
    expect(Number.isFinite(none.state.nextBeatTime)).toBe(true);
  });

  it("plan functions cap counts and tolerate corrupt input", () => {
    const ts = { numerator: 4, denominator: 4 };
    expect(planClicks({ bpm: 120, timeSignature: ts, startTime: 0, count: Number.NaN }))
      .toHaveLength(0);
    expect(planBeats({ bpm: 120, timeSignature: ts, startTime: 0, count: -3 }))
      .toHaveLength(0);
    const capped = planBeats({
      bpm: 120, timeSignature: { numerator: 0, denominator: 3 },
      startTime: Number.NaN, count: 4,
    });
    expect(capped.map((b) => b.beatInBar)).toEqual([0, 1, 2, 3]); // fell back to 4/4
    expect(capped[0].time).toBe(0);
  });

  it("loopWrapTarget preserves small overshoot, restarts on big jumps", () => {
    expect(loopWrapTarget(8.1, { start: 4, end: 8 })).toBeCloseTo(4.1);
    expect(loopWrapTarget(8, { start: 4, end: 8 })).toBe(4);
    expect(loopWrapTarget(20, { start: 4, end: 8 })).toBe(4); // seeked out
    expect(loopWrapTarget(9, { start: 8, end: 4 })).toBeNull(); // invalid loop
    expect(loopWrapTarget(Number.NaN, { start: 4, end: 8 })).toBeNull();
  });

  it("line-follow tolerates NaN offset/index", () => {
    const options = { bpm: 120, startOffsetSeconds: Number.NaN };
    expect(currentLineAt(0, options).lineIndex).toBe(0);
    expect(lineStartSeconds(Number.NaN, options)).toBe(0);
    expect(lineStartSeconds(2, options)).toBe(4);
  });

  it("waveform geometry and decode size guards", async () => {
    expect(waveformBars([{ min: -1, max: 1, rms: 1 }], Number.NaN, 64)).toEqual([]);
    const bars = waveformBars([{ min: Number.NaN, max: Number.NaN, rms: 0 }], 100, 64);
    expect(Number.isFinite(bars[0].yTop)).toBe(true);
    expect(Number.isFinite(bars[0].yBottom)).toBe(true);

    // Strided scan still reports the level of a long buffer.
    const long = new Float32Array(400_000).fill(0.5);
    const peaks = computePeaks([long], 4);
    expect(peaks[0].rms).toBeCloseTo(0.5);
    expect(peaks[3].max).toBeCloseTo(0.5);

    await expect(
      decodePeaks({ size: MAX_DECODE_BYTES + 1 } as Blob),
    ).rejects.toThrow(/too large/);
    await expect(decodePeaks({ size: 0 } as Blob)).rejects.toThrow(/empty/);
  });
});

// ------------------------------------------------------- recorder harness

class FakeTrack {
  stopped = false;
  private listeners = new Set<() => void>();
  stop(): void { this.stopped = true; }
  addEventListener(_type: string, listener: () => void): void {
    this.listeners.add(listener);
  }
  removeEventListener(_type: string, listener: () => void): void {
    this.listeners.delete(listener);
  }
  emitEnded(): void {
    for (const listener of [...this.listeners]) listener();
  }
  get listenerCount(): number { return this.listeners.size; }
}

class FakeStream {
  tracks = [new FakeTrack()];
  getTracks(): FakeTrack[] { return this.tracks; }
}

class FakeMediaRecorder implements MediaRecorderLike {
  mimeType = "audio/webm;codecs=opus";
  state = "inactive";
  ondataavailable: MediaRecorderLike["ondataavailable"] = null;
  onstop: MediaRecorderLike["onstop"] = null;
  onerror: MediaRecorderLike["onerror"] = null;
  /** When false, stop() does not fire onstop (test drives it). */
  autoStop = true;
  flushChunk = true;
  startThrows = false;
  stopThrows = false;
  start(): void {
    if (this.startThrows) throw new Error("start failed");
    this.state = "recording";
  }
  stop(): void {
    if (this.stopThrows || this.state === "inactive") {
      throw new Error("InvalidStateError");
    }
    this.state = "inactive";
    if (this.autoStop) this.fireStop();
  }
  fireStop(): void {
    if (this.flushChunk) {
      this.ondataavailable?.({ data: new Blob(["chunk"]) });
    }
    this.onstop?.();
  }
  emitChunk(text: string): void {
    this.ondataavailable?.({ data: new Blob([text]) });
  }
  emitError(): void {
    this.onerror?.({ error: new Error("encoder died") });
  }
}

function makeRecorderHarness(
  getUserMedia: () => Promise<FakeStream> = async () => new FakeStream(),
) {
  const created: FakeMediaRecorder[] = [];
  const streams: FakeStream[] = [];
  const errors: Error[] = [];
  const interrupted: RecordingResult[] = [];
  const recorder = new VoiceRecorder({
    onError: (error) => errors.push(error),
    onInterrupted: (result) => interrupted.push(result),
    deps: {
      getUserMedia: async () => {
        const stream = await getUserMedia();
        streams.push(stream);
        return stream;
      },
      createRecorder: () => {
        const fake = new FakeMediaRecorder();
        created.push(fake);
        return fake;
      },
      isTypeSupported: () => true,
      createAudioContext: () => {
        throw new Error("no meter in tests");
      },
    },
  });
  return { recorder, created, streams, errors, interrupted };
}

describe("G2 VoiceRecorder failure paths", () => {
  it("maps DOMException-shaped mic errors to friendly messages", async () => {
    // A real DOMException is NOT instanceof Error; name is structural.
    const denied = makeRecorderHarness(async () => {
      throw { name: "NotAllowedError", message: "denied" };
    });
    await expect(denied.recorder.start()).rejects.toThrow(/permission was denied/);
    expect(denied.recorder.state).toBe("idle");

    const missing = makeRecorderHarness(async () => {
      throw { name: "NotFoundError" };
    });
    await expect(missing.recorder.start()).rejects.toThrow(/No microphone/);

    const busy = makeRecorderHarness(async () => {
      throw { name: "NotReadableError" };
    });
    await expect(busy.recorder.start()).rejects.toThrow(/busy/);
  });

  it("cancel during the permission prompt does not poison the next take", async () => {
    const prompt: { reject: ((error: unknown) => void) | null } = { reject: null };
    let attempt = 0;
    const { recorder, streams } = makeRecorderHarness(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Promise<FakeStream>((_resolve, reject) => {
          prompt.reject = reject;
        });
      }
      return Promise.resolve(new FakeStream());
    });
    const first = recorder.start();
    recorder.cancel(); // while prompt is up
    prompt.reject?.({ name: "NotAllowedError" });
    await expect(first).rejects.toThrow(/permission was denied/);
    expect(recorder.state).toBe("idle");

    // Regression: the stale cancel flag used to cancel this take too.
    await recorder.start();
    expect(recorder.state).toBe("recording");
    const result = await recorder.stop();
    expect(result.blob.size).toBeGreaterThan(0);
    expect(streams[0].tracks[0].stopped).toBe(true);
    expect(recorder.state).toBe("idle");
  });

  it("cancel during starting releases the arriving stream", async () => {
    const prompt: { resolve: ((stream: FakeStream) => void) | null } = { resolve: null };
    const { recorder } = makeRecorderHarness(
      () => new Promise<FakeStream>((resolve) => { prompt.resolve = resolve; }),
    );
    const pending = recorder.start();
    recorder.cancel();
    const stream = new FakeStream();
    prompt.resolve?.(stream);
    await expect(pending).rejects.toThrow(/cancelled/);
    expect(stream.tracks[0].stopped).toBe(true);
    expect(recorder.state).toBe("idle");
  });

  it("cancel during an in-flight stop discards the take", async () => {
    const { recorder, created } = makeRecorderHarness();
    await recorder.start();
    created[0].autoStop = false;
    const stopping = recorder.stop();
    recorder.cancel();
    created[0].fireStop();
    await expect(stopping).rejects.toThrow(/cancelled/);
    expect(recorder.state).toBe("idle");
  });

  it("recorder.start() throwing cleans up tracks and stays reusable", async () => {
    const streams: FakeStream[] = [];
    let attempts = 0;
    const recorder = new VoiceRecorder({
      deps: {
        getUserMedia: async () => {
          const stream = new FakeStream();
          streams.push(stream);
          return stream;
        },
        createRecorder: () => {
          attempts += 1;
          const fake = new FakeMediaRecorder();
          fake.startThrows = attempts === 1;
          return fake;
        },
        isTypeSupported: () => true,
        createAudioContext: () => { throw new Error("no meter"); },
      },
    });
    await expect(recorder.start()).rejects.toThrow(/start failed/);
    expect(recorder.state).toBe("idle");
    expect(streams[0].tracks[0].stopped).toBe(true);

    await recorder.start();
    expect(recorder.state).toBe("recording");
    await recorder.stop();
    expect(streams[1].tracks[0].stopped).toBe(true);
  });

  it("mid-take recorder error reports via onError and cleans up", async () => {
    const { recorder, created, streams, errors } = makeRecorderHarness();
    await recorder.start();
    created[0].emitError();
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toMatch(/Recording failed/);
    expect(recorder.state).toBe("idle");
    expect(streams[0].tracks[0].stopped).toBe(true);
    expect(streams[0].tracks[0].listenerCount).toBe(0);
  });

  it("recorder error rejects a pending stop", async () => {
    const { recorder, created } = makeRecorderHarness();
    await recorder.start();
    created[0].autoStop = false;
    const stopping = recorder.stop();
    created[0].emitError();
    await expect(stopping).rejects.toThrow(/Recording failed/);
    expect(recorder.state).toBe("idle");
  });

  it("mic track ending mid-take salvages the partial take", async () => {
    const { recorder, streams, interrupted, errors } = makeRecorderHarness();
    await recorder.start();
    streams[0].tracks[0].emitEnded();
    expect(interrupted).toHaveLength(1);
    expect(interrupted[0].blob.size).toBeGreaterThan(0);
    expect(errors).toHaveLength(0);
    expect(recorder.state).toBe("idle");
    expect(streams[0].tracks[0].stopped).toBe(true);
  });

  it("interruption with no audio reports an error, not a take", async () => {
    const { recorder, created, streams, interrupted, errors } =
      makeRecorderHarness();
    await recorder.start();
    created[0].flushChunk = false;
    streams[0].tracks[0].emitEnded();
    expect(interrupted).toHaveLength(0);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toMatch(/interrupted/);
    expect(recorder.state).toBe("idle");
  });

  it("stop() salvages chunks when the recorder is already inactive", async () => {
    const { recorder, created } = makeRecorderHarness();
    await recorder.start();
    created[0].emitChunk("kept");
    created[0].state = "inactive"; // OS cut it without an error event
    const result = await recorder.stop();
    expect(await result.blob.text()).toBe("kept");
    expect(recorder.state).toBe("idle");
  });

  it("late chunks from a previous session never splice into a new take", async () => {
    const { recorder, created } = makeRecorderHarness();
    await recorder.start();
    const staleHandler = created[0].ondataavailable;
    await recorder.stop();
    await recorder.start();
    staleHandler?.({ data: new Blob(["STALE"]) });
    created[1].emitChunk("fresh");
    created[1].flushChunk = false;
    const result = await recorder.stop();
    expect(await result.blob.text()).toBe("fresh");
  });

  it("double start is rejected; level meter failure closes its context", async () => {
    const { recorder } = makeRecorderHarness();
    await recorder.start();
    await expect(recorder.start()).rejects.toThrow(/already in progress/);
    await recorder.stop();

    let closed = false;
    const meterRecorder = new VoiceRecorder({
      deps: {
        getUserMedia: async () => new FakeStream(),
        createRecorder: () => new FakeMediaRecorder(),
        isTypeSupported: () => true,
        createAudioContext: () =>
          ({
            state: "running",
            createMediaStreamSource: () => { throw new Error("no source"); },
            close: async () => { closed = true; },
          }) as unknown as AudioContext,
      },
    });
    await meterRecorder.start();
    expect(closed).toBe(true); // half-built context not leaked
    expect(meterRecorder.getLevel()).toBe(0);
    await meterRecorder.stop();
  });
});

describe("G2 BeatPlayer failure paths", () => {
  it("reports unsupported format via onError, ignores clear-src errors", async () => {
    const element = new FakeAudioElement();
    const errors: Error[] = [];
    const player = new BeatPlayer({
      elementFactory: () => element,
      onError: (error) => errors.push(error),
    });
    player.loadBlob(new Blob(["not audio"]), "song.xyz");
    element.error = { code: 4 };
    element.emit("error");
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toMatch(/not supported/);
    expect(mediaErrorMessage(3)).toMatch(/decoded/);

    player.clear();
    element.emit("error"); // empty-src error must stay silent
    expect(errors).toHaveLength(1);
    player.dispose();
  });

  it("empty load throws and leaves the previous track intact", async () => {
    const element = new FakeAudioElement();
    const player = new BeatPlayer({ elementFactory: () => element });
    player.loadBlob(new Blob(["beat"]), "beat.wav");
    expect(() => player.loadBlob(new Blob([]), "empty.wav")).toThrow(/empty/);
    expect(player.fileName).toBe("beat.wav");
    expect(player.hasTrack).toBe(true);
    player.dispose();
  });

  it("loading a new track pauses and clears the old loop", async () => {
    vi.useFakeTimers();
    const element = new FakeAudioElement();
    const player = new BeatPlayer({ elementFactory: () => element });
    player.loadBlob(new Blob(["one"]), "one.wav");
    player.setLoop(4, 8);
    await player.play();
    expect(player.isPlaying).toBe(true);
    player.loadBlob(new Blob(["two"]), "two.wav");
    expect(player.isPlaying).toBe(false);
    expect(player.loop).toBeNull();
    expect(player.isLoopEnabled).toBe(false);
    player.dispose();
  });

  it("loop ending exactly at track end wraps instead of stopping", async () => {
    const element = new FakeAudioElement(); // duration 30
    let ended = 0;
    const player = new BeatPlayer({
      elementFactory: () => element,
      onEnded: () => { ended += 1; },
    });
    player.loadBlob(new Blob(["beat"]), "beat.wav");
    player.setLoop(0, 30); // default whole-track section
    await player.play();
    element.currentTime = 30;
    element.paused = true; // element stops at end, then fires ended
    element.emit("ended");
    expect(element.currentTime).toBe(0);
    expect(player.isPlaying).toBe(true);
    expect(ended).toBe(0);
    player.dispose();
  });

  it("play() interruption is swallowed; unsupported is friendly", async () => {
    const element = new FakeAudioElement();
    const player = new BeatPlayer({ elementFactory: () => element });
    player.loadBlob(new Blob(["beat"]), "beat.wav");

    element.play = async () => {
      const error = new Error("interrupted");
      error.name = "AbortError";
      throw error;
    };
    await expect(player.play()).resolves.toBeUndefined();

    element.play = async () => {
      const error = new Error("nope");
      error.name = "NotSupportedError";
      throw error;
    };
    await expect(player.play()).rejects.toThrow(/not supported/);
    player.dispose();
  });

  it("setVolume ignores NaN; pre-metadata loop rejects negative ranges", () => {
    const element = new FakeAudioElement();
    element.duration = 0; // metadata not loaded yet
    const player = new BeatPlayer({ elementFactory: () => element });
    player.loadBlob(new Blob(["beat"]), "beat.wav");
    player.setVolume(Number.NaN);
    expect(element.volume).toBe(1);
    player.setVolume(0.5);
    expect(element.volume).toBe(0.5);
    expect(player.setLoop(-10, -5)).toBeNull();
    expect(player.setLoop(-1, 4)).toEqual({ start: 0, end: 4 });
    player.dispose();
  });
});

describe("G2 Metronome lifecycle", () => {
  it("concurrent starts share one run; stop cancels a pending start", async () => {
    vi.useFakeTimers();
    const ctx = new FakeAudioContext();
    ctx.state = "suspended";
    const resumeGate: { resolve: (() => void) | null } = { resolve: null };
    ctx.resume = () =>
      new Promise<void>((resolve) => { resumeGate.resolve = resolve; });
    const metronome = new Metronome({
      bpm: 120,
      contextFactory: () => ctx as unknown as AudioContext,
    });
    const first = metronome.start();
    const second = metronome.start();
    resumeGate.resolve?.();
    await Promise.all([first, second]);
    expect(metronome.isRunning).toBe(true);
    expect(ctx.oscillators).toHaveLength(1); // one timer, one schedule
    metronome.stop();
    expect(ctx.oscillators[0].disconnected).toBe(true);
    await metronome.dispose();

    // Stop while resume() is pending: the start must not resurrect.
    const ctx2 = new FakeAudioContext();
    ctx2.state = "suspended";
    const resumeGate2: { resolve: (() => void) | null } = { resolve: null };
    ctx2.resume = () =>
      new Promise<void>((resolve) => { resumeGate2.resolve = resolve; });
    const metronome2 = new Metronome({
      bpm: 120,
      contextFactory: () => ctx2 as unknown as AudioContext,
    });
    const pending = metronome2.start();
    metronome2.stop();
    resumeGate2.resolve?.();
    await pending;
    expect(metronome2.isRunning).toBe(false);
    expect(ctx2.oscillators).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(ctx2.oscillators).toHaveLength(0);
    await metronome2.dispose();
  });

  it("dispose then start builds a fresh context; NaN volume is safe", async () => {
    vi.useFakeTimers();
    const contexts: FakeAudioContext[] = [];
    const metronome = new Metronome({
      bpm: 120,
      volume: Number.NaN,
      timeSignature: { numerator: 0, denominator: 3 },
      contextFactory: () => {
        const ctx = new FakeAudioContext();
        contexts.push(ctx);
        return ctx as unknown as AudioContext;
      },
    });
    expect(metronome.currentTimeSignature).toEqual({ numerator: 4, denominator: 4 });
    await metronome.start();
    expect(contexts[0].gains[0].gain.value).toBe(0.8); // not NaN
    metronome.setVolume(Number.NaN);
    await metronome.dispose();
    expect(contexts[0].closed).toBe(true);
    await metronome.start();
    expect(contexts).toHaveLength(2);
    expect(metronome.isRunning).toBe(true);
    metronome.stop();
    await metronome.dispose();
  });

  it("count-in clicks keep their own pitch, accent included", async () => {
    vi.useFakeTimers();
    const ctx = new FakeAudioContext();
    const metronome = new Metronome({
      bpm: 120,
      countIn: true,
      contextFactory: () => ctx as unknown as AudioContext,
    });
    await metronome.start();
    // Count-in downbeat: distinct from the real accent (1760 Hz).
    expect(ctx.oscillators[0].frequency.value).toBeGreaterThan(1500);
    expect(ctx.oscillators[0].frequency.value).toBeLessThan(1760);
    metronome.stop();
    await metronome.dispose();
  });
});

describe("G2 persisted-state corruption + take naming/rename", () => {
  it("sanitizeTakeRecord drops corrupt rows, normalizes the rest", () => {
    expect(sanitizeTakeRecord(null)).toBeNull();
    expect(sanitizeTakeRecord({ documentId: "d" })).toBeNull(); // no id
    expect(sanitizeTakeRecord({ id: "t" })).toBeNull(); // no document
    const take = sanitizeTakeRecord({
      id: "t1", documentId: "d1", sectionId: 42, name: "  Verse   1 ",
      mimeType: "", size: Number.NaN, durationMs: -5, createdAt: "soon",
      bpm: Number.NaN, key: "C minor",
    });
    expect(take).toEqual({
      id: "t1", documentId: "d1", sectionId: null, name: "Verse 1",
      mimeType: "audio/webm", size: 0, durationMs: 0, createdAt: 0,
      key: "C minor",
    });
  });

  it("sanitizeBeatRecord requires a real blob for the right document", () => {
    const blob = new Blob(["beat"], { type: "audio/mpeg" });
    expect(sanitizeBeatRecord(null)).toBeNull();
    expect(sanitizeBeatRecord({ documentId: "d1" })).toBeNull(); // no blob
    expect(
      sanitizeBeatRecord({ documentId: "d1", blob: new Blob([]) }),
    ).toBeNull(); // empty blob
    expect(
      sanitizeBeatRecord({ documentId: "other", blob }, "d1"),
    ).toBeNull(); // wrong document
    const found = sanitizeBeatRecord(
      {
        documentId: "d1", blob, name: 7, mimeType: null,
        size: 9999, durationMs: Number.NaN, updatedAt: "x",
      },
      "d1",
    );
    expect(found?.beat).toEqual({
      documentId: "d1", name: "Imported beat", mimeType: "audio/mpeg",
      size: 4, durationMs: 0, updatedAt: 0, // size from blob, not record
    });
  });

  it("rename works, rejects empty names, absent take is null", async () => {
    const store = new MemoryTakeStore();
    const take = await store.save(new Blob(["a"]), {
      documentId: "doc-1", name: "Verse 1 1",
    });
    const renamed = await store.rename(take.id, "  Best   hook take ");
    expect(renamed?.name).toBe("Best hook take");
    expect((await store.get(take.id))?.take.name).toBe("Best hook take");
    expect((await store.get(take.id))?.blob.size).toBe(1); // blob untouched
    await expect(store.rename(take.id, "   ")).rejects.toThrow(/empty/);
    expect(await store.rename("missing", "Name")).toBeNull();
  });

  it("nextTakeName never collides after a deletion", () => {
    expect(nextTakeName([], "Verse 1")).toBe("Verse 1 1");
    expect(nextTakeName(["Verse 1 1", "Verse 1 3"], "Verse 1")).toBe("Verse 1 4");
    expect(nextTakeName(["Verse 1 1", "Hook 9"], "Verse 1")).toBe("Verse 1 2");
    expect(nextTakeName(["Take 2"], "")).toBe("Take 3");
    expect(sanitizeTakeName("  a   b ")).toBe("a b");
    expect([...sanitizeTakeName("🎤".repeat(100))]).toHaveLength(80);
  });

  it("stores reject empty takes and drop NaN metadata", async () => {
    const takes = new MemoryTakeStore();
    await expect(
      takes.save(new Blob([]), { documentId: "doc-1" }),
    ).rejects.toThrow(/empty/);
    const take = await takes.save(new Blob(["a"]), {
      documentId: "doc-1", durationMs: Number.NaN, bpm: Number.NaN,
    });
    expect(take.durationMs).toBe(0);
    expect(take.bpm).toBeUndefined();

    const beats = new MemoryBeatStore();
    const beat = await beats.save("doc-1", new Blob(["b"]), {
      durationMs: Number.NaN,
    });
    expect(beat.durationMs).toBe(0);
  });
});

describe("G2 take export failure paths", () => {
  const take: VoiceTake = {
    id: "take-1", documentId: "doc-1", sectionId: null, name: "Verse 1 1",
    mimeType: "audio/webm", size: 3, durationMs: 1000, createdAt: 1,
  };

  it("canShare throwing falls back to download", async () => {
    const downloaded: string[] = [];
    const result = await exportTake(take, new Blob(["abc"]), {
      canShareFiles: () => { throw new Error("WebView quirk"); },
      share: async () => { throw new Error("must not share"); },
      download: (_blob, fileName) => { downloaded.push(fileName); },
    });
    expect(result.method).toBe("download");
    expect(downloaded).toEqual(["Verse 1 1.webm"]);
  });

  it("empty take export throws a friendly error", async () => {
    await expect(
      exportTake(take, new Blob([]), { download: () => undefined }),
    ).rejects.toThrow(/empty/);
  });

  it("file names survive dot-only and emoji names", () => {
    expect(takeFileName(".webm", "audio/webm")).toBe("VersoPad take.webm");
    expect(takeFileName("...hidden take", "audio/webm")).toBe("hidden take.webm");
    const emoji = takeFileName("🎤".repeat(100), "audio/webm");
    expect([...emoji].length).toBeLessThanOrEqual(80);
    expect(emoji.endsWith(".webm")).toBe(true);
    expect(buildTakeExport({ ...take, mimeType: "" }, new Blob(["x"])).mimeType)
      .toBe("audio/webm");
  });
});

describe("G2 PerformanceStrip responsive contract", () => {
  it("ships >=48px targets, wrapping rows and small/large breakpoints (panels.css)", () => {
    const html = renderToString(
      createElement(PerformanceStrip, {
        metadata: { bpm: 92, timeSignature: "12/8" },
        onMetadataChange: () => undefined,
        documentId: "doc-1",
        activeSectionId: "verse-1",
        activeSectionLabel: "Verse 1",
      }),
    );
    // Styles migrated from an embedded <style> string to panels.css
    // (identity lane 7); the contract is asserted there, and the
    // rendered strip must not carry embedded CSS any more.
    expect(html).not.toContain("<style");
    const panelsCss = readFileSync(
      new URL("../src/components/panels.css", import.meta.url),
      "utf8",
    );
    // Touch targets: buttons/selects/inputs and beat dots all >=48px
    // (--vp-pad-target floors at 48px in tokens.css).
    expect(panelsCss).toMatch(/\.vp-perf__btn \{[^}]*min-height: var\(--vp-pad-target\);[^}]*min-width: var\(--vp-pad-target\);/);
    expect(panelsCss).toMatch(/\.vp-perf__beat \{[^}]*width: 48px;[^}]*height: 48px;/);
    expect(panelsCss).not.toContain("min-height: 40px");
    // Wrap/stack instead of clipping at 320px and large font scales.
    expect(panelsCss).toMatch(/\.vp-perf__row \{[^}]*flex-wrap: wrap;/);
    expect(panelsCss).toContain("overflow-wrap: anywhere");
    expect(panelsCss).toContain("@media (max-width: 380px)");
    expect(panelsCss).toContain("@media (min-width: 700px)");
    // 12/8 renders twelve beat targets (they wrap onto multiple lines).
    expect(html.match(/aria-label="Beat \d/g)).toHaveLength(12);
  });
});

describe("G2 PerformanceStrip voice-notes variant (poem/journal/etc.)", () => {
  it("shows recorder + takes only, no music controls forced", () => {
    const html = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: "poem-1",
        activeSectionId: "stanza-1",
        activeSectionLabel: "Stanza 1",
        variant: "voice-notes",
      }),
    );
    expect(html).toContain("Voice notes");
    expect(html).toContain("Record voice note");
    expect(html).toContain("Stanza 1");
    expect(html).not.toContain("Start click");
    expect(html).not.toContain("Import beat");
    expect(html).not.toContain("Loop section");
    expect(html).not.toContain("Tap tempo");
    expect(html).not.toContain("Count-in");
  });

  it("recordDisabledReason disables recording honestly (private docs)", () => {
    const html = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: "journal-1",
        variant: "voice-notes",
        recordDisabledReason:
          "Voice notes are off for private entries — audio is not encrypted yet.",
      }),
    );
    expect(html).toContain("audio is not encrypted yet");
    expect(html).toMatch(/disabled=""[^>]*>\s*● Record voice note/);
  });
});

// ------------------------------------------------------------ H1 encrypted takes

describe("H1 encrypted take storage", () => {
  const PASSPHRASE = "correct horse battery staple";
  const DOC = "private-doc-1";

  /** Live session stand-in: passphrase present only while "unlocked". */
  function makeAccess(state: { passphrase?: string }, documentId = DOC) {
    const access: PrivateTakeAccess = {
      documentId,
      passphraseFor: (id) => (id === documentId ? state.passphrase : undefined),
    };
    return access;
  }

  /** Raw persisted records, to assert what actually sits at rest. */
  function rawRecords(store: MemoryTakeStore): Map<string, unknown> {
    return (store as unknown as { records: Map<string, unknown> }).records;
  }

  async function savePrivate(
    store: MemoryTakeStore,
    access: PrivateTakeAccess,
    name = "Secret Verse 1",
    audio = "private-audio-bytes",
  ) {
    return store.saveEncrypted(
      new Blob([audio], { type: "audio/webm" }),
      {
        documentId: DOC,
        sectionId: "verse-1",
        name,
        durationMs: 4200,
        bpm: 92,
        key: "C minor",
        timeSignature: "4/4",
      },
      access,
    );
  }

  it("round-trips audio + metadata, with only ciphertext at rest", async () => {
    const vault = new TakeKeyVault();
    const store = new MemoryTakeStore(vault);
    const state = { passphrase: PASSPHRASE };
    const access = makeAccess(state);

    const saved = await savePrivate(store, access);
    expect(saved.encryption).toBe("private");
    expect(saved.locked).toBe(false);
    expect(saved.name).toBe("Secret Verse 1");

    // At rest: no plaintext name/mime/audio anywhere in the record.
    const raw = rawRecords(store).get(saved.id) as StoredEncryptedTake;
    expect(raw.encryption.scheme).toBe("pbkdf2-sha256+aes-gcm-256");
    expect(raw.encryption.iterations).toBe(210_000);
    expect(raw.blob.type).toBe("application/octet-stream");
    expect(raw.blob.size).toBe(saved.size + 16); // GCM tag
    const recordText = JSON.stringify(raw, (_key, value) =>
      value instanceof Uint8Array ? [...value] : value,
    );
    expect(recordText).not.toContain("Secret Verse");
    expect(recordText).not.toContain("C minor");
    expect(await raw.blob.text()).not.toContain("private-audio-bytes");

    const listed = await store.list({ documentId: DOC }, access);
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe("Secret Verse 1");
    expect(listed[0].mimeType).toBe("audio/webm");
    expect(listed[0].bpm).toBe(92);
    expect(listed[0].key).toBe("C minor");
    expect(listed[0].locked).toBe(false);

    const got = await store.get(saved.id, access);
    expect(got?.take.name).toBe("Secret Verse 1");
    expect(got?.blob.type).toBe("audio/webm");
    expect(await got?.blob.text()).toBe("private-audio-bytes");
  });

  it("reuses the document salt with a fresh IV per take", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const access = makeAccess({ passphrase: PASSPHRASE });
    const a = await savePrivate(store, access, "Take A", "aaa");
    const b = await savePrivate(store, access, "Take B", "bbb");
    const rawA = rawRecords(store).get(a.id) as StoredEncryptedTake;
    const rawB = rawRecords(store).get(b.id) as StoredEncryptedTake;
    expect(rawA.encryption.salt).toBe(rawB.encryption.salt);
    expect(rawA.encryption.audioIv).not.toBe(rawB.encryption.audioIv);
    expect(rawA.encryption.metaIv).not.toBe(rawB.encryption.metaIv);
    expect(rawA.encryption.metaIv).not.toBe(rawA.encryption.audioIv);
  });

  it("locked: save persists nothing, list is a placeholder, get/rename refuse, delete works", async () => {
    const vault = new TakeKeyVault();
    const store = new MemoryTakeStore(vault);
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const saved = await savePrivate(store, access);
    expect(vault.hasKeys(DOC)).toBe(true);

    state.passphrase = undefined; // lock
    await expect(
      store.saveEncrypted(new Blob(["x"]), { documentId: DOC }, access),
    ).rejects.toMatchObject({ code: "LOCKED" });
    expect(await store.list({ documentId: DOC }, access)).toHaveLength(1);

    const listed = await store.list({ documentId: DOC }, access);
    expect(listed[0].name).toBe(PRIVATE_TAKE_PLACEHOLDER_NAME);
    expect(listed[0].locked).toBe(true);
    expect(listed[0].mimeType).toBe("");
    expect(listed[0].bpm).toBeUndefined();
    // Lock dropped the cached key (list saw the locked access).
    expect(vault.hasKeys(DOC)).toBe(false);

    await expect(store.get(saved.id, access)).rejects.toMatchObject({
      code: "LOCKED",
    });
    await expect(store.get(saved.id)).rejects.toMatchObject({ code: "LOCKED" });
    await expect(store.rename(saved.id, "New name", access)).rejects.toMatchObject({
      code: "LOCKED",
    });
    expect(await store.delete(saved.id)).toBe(true);
    expect(await store.list({ documentId: DOC }, access)).toHaveLength(0);
  });

  it("wrong passphrase: placeholder list, clean get error, correct passphrase still works", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const saved = await savePrivate(store, access);

    state.passphrase = "wrong passphrase entirely";
    const listed = await store.list({ documentId: DOC }, access);
    expect(listed[0].locked).toBe(true);
    expect(listed[0].name).toBe(PRIVATE_TAKE_PLACEHOLDER_NAME);
    await expect(store.get(saved.id, access)).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });

    // The wrong attempt must not poison the key cache.
    state.passphrase = PASSPHRASE;
    const got = await store.get(saved.id, access);
    expect(await got?.blob.text()).toBe("private-audio-bytes");
  });

  it("tamper detection: audio, meta, and AAD transplant all fail GCM", async () => {
    const vault = new TakeKeyVault();
    const store = new MemoryTakeStore(vault);
    const access = makeAccess({ passphrase: PASSPHRASE });
    const saved = await savePrivate(store, access);
    const raw = rawRecords(store).get(saved.id) as StoredEncryptedTake;

    // Flip a ciphertext byte in the audio.
    const audioBytes = new Uint8Array(await raw.blob.arrayBuffer());
    audioBytes[0] ^= 0xff;
    rawRecords(store).set(saved.id, {
      ...raw,
      blob: new Blob([audioBytes as BufferSource], {
        type: "application/octet-stream",
      }),
    });
    await expect(store.get(saved.id, access)).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });

    // Flip a meta ciphertext byte: list degrades to placeholder,
    // explicit get reports the failure.
    const metaBytes = new Uint8Array(raw.metaCiphertext);
    metaBytes[0] ^= 0xff;
    rawRecords(store).set(saved.id, { ...raw, metaCiphertext: metaBytes });
    const listed = await store.list({ documentId: DOC }, access);
    expect(listed[0].locked).toBe(true);
    await expect(store.get(saved.id, access)).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });

    // Transplant the intact record under another document/take id:
    // AAD binding must refuse decryption.
    await expect(
      decryptTakeMeta({ ...raw, documentId: "other-doc" }, PASSPHRASE, vault),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });
    await expect(
      decryptTakeMeta({ ...raw, id: "take-other" }, PASSPHRASE, vault),
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE_OR_TAMPERED" });
  });

  it("legacy plaintext takes stay playable, are labeled, and encrypt in place", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    // Recorded before the document went private.
    const legacy = await store.save(new Blob(["legacy-audio"], { type: "audio/mp4" }), {
      documentId: DOC,
      sectionId: "verse-1",
      name: "Old Verse 1",
      durationMs: 3000,
    });
    expect(legacy.encryption).toBeUndefined();
    expect(takeStorageLabel(legacy, true)).toBe("Not encrypted");
    expect(takeStorageLabel(legacy, false)).toBeNull();
    expect(exportNeedsDecryptConfirm(legacy)).toBe(false);

    // Still playable/exportable with no access at all.
    const gotLegacy = await store.get(legacy.id);
    expect(await gotLegacy?.blob.text()).toBe("legacy-audio");

    const first = await store.encryptLegacyTakes(DOC, access);
    expect(first).toMatchObject({ converted: 1, alreadyCurrent: 0, failed: [] });
    const second = await store.encryptLegacyTakes(DOC, access);
    expect(second).toMatchObject({ converted: 0, alreadyCurrent: 1, failed: [] });

    const listed = await store.list({ documentId: DOC }, access);
    expect(listed[0].id).toBe(legacy.id);
    expect(listed[0].createdAt).toBe(legacy.createdAt);
    expect(listed[0].name).toBe("Old Verse 1");
    expect(listed[0].mimeType).toBe("audio/mp4");
    expect(takeStorageLabel(listed[0], true)).toBe("Encrypted");
    expect(exportNeedsDecryptConfirm(listed[0])).toBe(true);
    const got = await store.get(legacy.id, access);
    expect(await got?.blob.text()).toBe("legacy-audio");

    state.passphrase = undefined;
    await expect(store.get(legacy.id, access)).rejects.toMatchObject({
      code: "LOCKED",
    });
    await expect(store.encryptLegacyTakes(DOC, access)).rejects.toMatchObject({
      code: "LOCKED",
    });
  });

  it("rename re-encrypts the name envelope; audio and pin untouched", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const saved = await savePrivate(store, access);
    const before = rawRecords(store).get(saved.id) as StoredEncryptedTake;

    const renamed = await store.rename(saved.id, "Renamed Secret", access);
    expect(renamed?.name).toBe("Renamed Secret");
    const after = rawRecords(store).get(saved.id) as StoredEncryptedTake;
    expect(after.encryption.metaIv).not.toBe(before.encryption.metaIv);
    expect(after.encryption.audioIv).toBe(before.encryption.audioIv);
    expect(after.sectionId).toBe("verse-1");

    state.passphrase = undefined;
    const listed = await store.list({ documentId: DOC }, access);
    expect(listed[0].name).toBe(PRIVATE_TAKE_PLACEHOLDER_NAME);
    state.passphrase = PASSPHRASE;
    const got = await store.get(saved.id, access);
    expect(got?.take.name).toBe("Renamed Secret");
    expect(await got?.blob.text()).toBe("private-audio-bytes");
  });

  it("corrupt encrypted records list as locked placeholders, never plaintext, and delete", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const access = makeAccess({ passphrase: PASSPHRASE });
    // Hand-edited / damaged row: claims encryption, params are junk,
    // blob holds readable bytes that must never be handed out.
    rawRecords(store).set("take-corrupt", {
      id: "take-corrupt",
      documentId: DOC,
      sectionId: null,
      createdAt: 123,
      durationMs: 1000,
      size: 5,
      name: "Should Not Surface",
      encryption: { v: 1, scheme: "bogus", salt: "!!", iterations: 5 },
      metaCiphertext: new Uint8Array([1, 2, 3]),
      blob: new Blob(["hello"], { type: "audio/webm" }),
    });
    const view = sanitizeTakeRecord(rawRecords(store).get("take-corrupt"));
    expect(view?.encryption).toBe("private");
    expect(view?.locked).toBe(true);
    expect(view?.name).toBe(PRIVATE_TAKE_PLACEHOLDER_NAME);

    const listed = await store.list({ documentId: DOC }, access);
    expect(listed).toHaveLength(1);
    expect(listed[0].locked).toBe(true);
    await expect(store.get("take-corrupt", access)).rejects.toBeInstanceOf(
      TakeCryptoError,
    );
    await expect(store.get("take-corrupt", access)).rejects.toMatchObject({
      code: "INVALID_METADATA",
    });
    expect(await store.delete("take-corrupt")).toBe(true);
  });

  it("passphrase change re-encrypts takes (and legacy), idempotently, reporting failures", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const a = await savePrivate(store, access, "Take A", "aaa");
    const legacy = await store.save(new Blob(["old"], { type: "audio/webm" }), {
      documentId: DOC,
      name: "Legacy",
    });

    const NEW = "a brand new passphrase phrase";
    const result = await store.reencryptTakes(DOC, PASSPHRASE, NEW);
    expect(result).toMatchObject({
      converted: 1,
      reencrypted: 1,
      alreadyCurrent: 0,
      failed: [],
    });

    state.passphrase = NEW;
    expect(await (await store.get(a.id, access))?.blob.text()).toBe("aaa");
    expect(await (await store.get(legacy.id, access))?.blob.text()).toBe("old");
    state.passphrase = PASSPHRASE;
    await expect(store.get(a.id, access)).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });

    // Re-run with the same pair: everything already current.
    const rerun = await store.reencryptTakes(DOC, PASSPHRASE, NEW);
    expect(rerun).toMatchObject({
      converted: 0,
      reencrypted: 0,
      alreadyCurrent: 2,
      failed: [],
    });

    // A damaged take is reported, not silently dropped or converted.
    const raw = rawRecords(store).get(a.id) as StoredEncryptedTake;
    const metaBytes = new Uint8Array(raw.metaCiphertext);
    metaBytes[0] ^= 0xff;
    rawRecords(store).set(a.id, { ...raw, metaCiphertext: metaBytes });
    const damaged = await store.reencryptTakes(DOC, NEW, "third passphrase phrase");
    expect(damaged.failed).toEqual([a.id]);
    expect(damaged.reencrypted).toBe(1); // the legacy-converted take
  });

  it("direct encryptTakeRecord/decryptTakeMeta round-trip with a fresh salt", async () => {
    const vault = new TakeKeyVault();
    const record = await encryptTakeRecord(
      {
        id: "take-direct",
        documentId: DOC,
        sectionId: null,
        createdAt: 1,
        durationMs: 10,
        meta: { v: 1, name: "Direct", mimeType: "audio/ogg" },
        audio: new Blob(["direct-audio"], { type: "audio/ogg" }),
      },
      PASSPHRASE,
      newTakeSalt(),
      vault,
    );
    const meta = await decryptTakeMeta(record, PASSPHRASE, vault);
    expect(meta).toEqual({ v: 1, name: "Direct", mimeType: "audio/ogg" });
    await expect(decryptTakeMeta(record, "nope nope nope", vault)).rejects.toMatchObject(
      { code: "WRONG_PASSPHRASE_OR_TAMPERED" },
    );
    vault.lock(DOC);
    expect(vault.hasKeys(DOC)).toBe(false);
    expect(JSON.stringify(vault)).not.toContain(PASSPHRASE);
  });

  it("strip: private + locked disables recording with reason; unlocked records encrypted", () => {
    const lockedHtml = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: DOC,
        variant: "voice-notes",
        privateTakes: makeAccess({ passphrase: undefined }),
      }),
    );
    expect(lockedHtml).toContain("Recording is off while this private document is locked");
    expect(lockedHtml).toMatch(/disabled=""[^>]*>\s*● Record voice note/);

    const unlockedHtml = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: DOC,
        variant: "voice-notes",
        privateTakes: makeAccess({ passphrase: PASSPHRASE }),
      }),
    );
    expect(unlockedHtml).toContain("Takes are encrypted with this document");
    expect(unlockedHtml).not.toMatch(/disabled=""[^>]*>\s*● Record voice note/);
    expect(unlockedHtml).not.toContain("stored unencrypted");
  });
});

// ------------------------------------------------- I2 private-take wiring

describe("I2 take migrations (decrypt-to-plaintext, progress, honesty)", () => {
  const PASSPHRASE = "correct horse battery staple";
  const DOC = "private-doc-i2";

  function makeAccess(state: { passphrase?: string }) {
    const access: PrivateTakeAccess = {
      documentId: DOC,
      passphraseFor: (id) => (id === DOC ? state.passphrase : undefined),
    };
    return access;
  }

  function rawRecords(store: MemoryTakeStore): Map<string, unknown> {
    return (store as unknown as { records: Map<string, unknown> }).records;
  }

  async function savePrivate(
    store: MemoryTakeStore,
    access: PrivateTakeAccess,
    name = "Secret Verse 1",
    audio = "private-audio-bytes",
  ) {
    return store.saveEncrypted(
      new Blob([audio], { type: "audio/webm" }),
      {
        documentId: DOC,
        sectionId: "verse-1",
        name,
        durationMs: 4200,
        bpm: 92,
        key: "C minor",
        timeSignature: "4/4",
      },
      access,
    );
  }

  it("decryptTakesToPlaintext restores plaintext records in place, idempotently", async () => {
    const vault = new TakeKeyVault();
    const store = new MemoryTakeStore(vault);
    const access = makeAccess({ passphrase: PASSPHRASE });
    const a = await savePrivate(store, access, "Take A", "aaa");
    const legacy = await store.save(
      new Blob(["old"], { type: "audio/mp4" }),
      { documentId: DOC, name: "Legacy" },
    );
    const progress: { done: number; total: number; failed: number }[] = [];

    const result = await store.decryptTakesToPlaintext(DOC, access, {
      onProgress: (p) => progress.push({ ...p }),
    });
    expect(result).toMatchObject({
      decrypted: 1,
      alreadyCurrent: 1,
      converted: 0,
      failed: [],
    });
    expect(progress).toEqual([
      { done: 1, total: 2, failed: 0 },
      { done: 2, total: 2, failed: 0 },
    ]);
    // Cached keys dropped after the migration.
    expect(vault.hasKeys(DOC)).toBe(false);

    // Same id/pin/timestamp/name/context; playable with no access,
    // exactly like a take of a plain document.
    const raw = rawRecords(store).get(a.id) as Record<string, unknown>;
    expect(raw.encryption).toBeUndefined();
    expect(raw.metaCiphertext).toBeUndefined();
    const got = await store.get(a.id);
    expect(got?.take).toMatchObject({
      id: a.id,
      sectionId: "verse-1",
      name: "Take A",
      mimeType: "audio/webm",
      durationMs: 4200,
      createdAt: a.createdAt,
      bpm: 92,
      key: "C minor",
      timeSignature: "4/4",
    });
    expect(got?.take.encryption).toBeUndefined();
    expect(await got?.blob.text()).toBe("aaa");
    expect((await store.list({ documentId: DOC })).map((t) => t.id).sort())
      .toEqual([a.id, legacy.id].sort());

    const rerun = await store.decryptTakesToPlaintext(DOC, access);
    expect(rerun).toMatchObject({
      decrypted: 0,
      alreadyCurrent: 2,
      failed: [],
    });
  });

  it("decrypt refuses while locked and changes nothing", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const saved = await savePrivate(store, access);
    state.passphrase = undefined;
    await expect(
      store.decryptTakesToPlaintext(DOC, access),
    ).rejects.toMatchObject({ code: "LOCKED" });
    const listed = await store.list({ documentId: DOC }, access);
    expect(listed[0].encryption).toBe("private");
    expect(listed[0].locked).toBe(true);
    state.passphrase = PASSPHRASE;
    expect(await (await store.get(saved.id, access))?.blob.text()).toBe(
      "private-audio-bytes",
    );
  });

  it("wrong passphrase: decrypt fails per-take, records untouched, retry succeeds", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const a = await savePrivate(store, access, "Take A", "aaa");
    const b = await savePrivate(store, access, "Take B", "bbb");

    state.passphrase = "wrong passphrase entirely";
    const failed = await store.decryptTakesToPlaintext(DOC, access);
    expect(failed.decrypted).toBe(0);
    expect(failed.failed.sort()).toEqual([a.id, b.id].sort());
    // Still encrypted at rest — never a plaintext fallback.
    for (const id of [a.id, b.id]) {
      const raw = rawRecords(store).get(id) as StoredEncryptedTake;
      expect(raw.encryption.scheme).toBe("pbkdf2-sha256+aes-gcm-256");
      expect(await raw.blob.text()).not.toContain("aaa");
    }

    state.passphrase = PASSPHRASE;
    const retry = await store.decryptTakesToPlaintext(DOC, access);
    expect(retry).toMatchObject({ decrypted: 2, failed: [] });
    expect(await (await store.get(a.id))?.blob.text()).toBe("aaa");
    expect(await (await store.get(b.id))?.blob.text()).toBe("bbb");
  });

  it("partial decrypt: damaged take reported and stays encrypted, others convert", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const access = makeAccess({ passphrase: PASSPHRASE });
    const good = await savePrivate(store, access, "Good", "good-audio");
    const bad = await savePrivate(store, access, "Bad", "bad-audio");
    const rawBad = rawRecords(store).get(bad.id) as StoredEncryptedTake;
    const metaBytes = new Uint8Array(rawBad.metaCiphertext);
    metaBytes[0] ^= 0xff;
    rawRecords(store).set(bad.id, { ...rawBad, metaCiphertext: metaBytes });

    const result = await store.decryptTakesToPlaintext(DOC, access);
    expect(result.decrypted).toBe(1);
    expect(result.failed).toEqual([bad.id]);
    expect(await (await store.get(good.id))?.blob.text()).toBe("good-audio");
    const listed = await store.list({ documentId: DOC }, access);
    const badView = listed.find((t) => t.id === bad.id);
    expect(badView?.encryption).toBe("private");
    expect(badView?.locked).toBe(true);
    // Deletable while stranded-damaged, so remove-privacy can proceed.
    expect(await store.delete(bad.id)).toBe(true);
    const rerun = await store.decryptTakesToPlaintext(DOC, access);
    expect(rerun.failed).toEqual([]);
  });

  it("lock mid-decrypt stops fail-closed and reports the rest failed", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    await savePrivate(store, access, "Take A", "aaa");
    await savePrivate(store, access, "Take B", "bbb");
    const result = await store.decryptTakesToPlaintext(DOC, access, {
      onProgress: (p) => {
        if (p.done === 1) state.passphrase = undefined; // lock mid-run
      },
    });
    expect(result.decrypted).toBe(1);
    expect(result.failed).toHaveLength(1);
  });

  it("encryptLegacyTakes verifies already-encrypted takes decrypt under this passphrase", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const saved = await savePrivate(store, access);
    // A take encrypted under a previous passphrase (e.g. stranded by
    // an older remove-privacy, document re-privatized with a new one)
    // must report failed, not pass as already protected.
    state.passphrase = "a different new passphrase";
    const progress: number[] = [];
    const result = await store.encryptLegacyTakes(DOC, access, {
      onProgress: (p) => progress.push(p.done),
    });
    expect(result.alreadyCurrent).toBe(0);
    expect(result.failed).toEqual([saved.id]);
    expect(progress).toEqual([1]);

    state.passphrase = PASSPHRASE;
    const verified = await store.encryptLegacyTakes(DOC, access);
    expect(verified).toMatchObject({ alreadyCurrent: 1, failed: [] });
  });

  it("reencryptTakes reports progress and a rollback round-trip restores the old passphrase", async () => {
    const store = new MemoryTakeStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    const a = await savePrivate(store, access, "Take A", "aaa");
    const NEW = "a brand new passphrase phrase";
    const progress: { done: number; total: number }[] = [];
    const forward = await store.reencryptTakes(DOC, PASSPHRASE, NEW, {
      onProgress: (p) => progress.push({ done: p.done, total: p.total }),
    });
    expect(forward).toMatchObject({ reencrypted: 1, failed: [] });
    expect(progress).toEqual([{ done: 1, total: 1 }]);

    // Rollback (passphrase-change failure path): new -> old.
    const back = await store.reencryptTakes(DOC, NEW, PASSPHRASE);
    expect(back).toMatchObject({ reencrypted: 1, failed: [] });
    expect(await (await store.get(a.id, access))?.blob.text()).toBe("aaa");
    // A take that never moved reads already-current on rollback.
    const again = await store.reencryptTakes(DOC, NEW, PASSPHRASE);
    expect(again).toMatchObject({ alreadyCurrent: 1, failed: [] });
  });
});

// ------------------------------------------------- J3 encrypted beat

describe("J3 encrypted beat storage (private documents)", () => {
  const PASSPHRASE = "correct horse battery staple";
  const DOC = "private-song-1";

  function makeAccess(state: { passphrase?: string }, documentId = DOC) {
    const access: PrivateTakeAccess = {
      documentId,
      passphraseFor: (id) => (id === documentId ? state.passphrase : undefined),
    };
    return access;
  }

  function rawRecords(store: MemoryBeatStore): Map<string, unknown> {
    return (store as unknown as { records: Map<string, unknown> }).records;
  }

  async function savePrivateBeat(
    store: MemoryBeatStore,
    access: PrivateTakeAccess,
    name = "secret dark beat.mp3",
    audio = "private-beat-bytes",
  ) {
    return store.save(
      DOC,
      new Blob([audio], { type: "audio/mpeg" }),
      { name, durationMs: 180_000 },
      access,
    );
  }

  it("round-trips audio + name, with only ciphertext at rest; replace reuses salt, fresh IVs", async () => {
    const store = new MemoryBeatStore(new TakeKeyVault());
    const access = makeAccess({ passphrase: PASSPHRASE });

    const saved = await savePrivateBeat(store, access);
    expect(saved.encryption).toBe("private");
    expect(saved.locked).toBe(false);
    expect(saved.name).toBe("secret dark beat.mp3");
    expect(beatStorageLabel(saved, true)).toBe("Encrypted");

    const raw = rawRecords(store).get(DOC) as StoredEncryptedBeat;
    expect(isEncryptedBeatRecord(raw)).toBe(true);
    expect(raw.encryption.scheme).toBe("pbkdf2-sha256+aes-gcm-256");
    expect(raw.encryption.iterations).toBe(210_000);
    expect(raw.blob.type).toBe("application/octet-stream");
    expect(raw.blob.size).toBe(saved.size + 16); // GCM tag
    const recordText = JSON.stringify(raw, (_key, value) =>
      value instanceof Uint8Array ? [...value] : value,
    );
    expect(recordText).not.toContain("secret dark beat");
    expect(recordText).not.toContain("audio/mpeg");
    expect(await raw.blob.text()).not.toContain("private-beat-bytes");
    // Never readable as a plaintext beat record.
    expect(sanitizeBeatRecord(raw, DOC)).toBeNull();

    const loaded = await store.load(DOC, access);
    expect(loaded?.beat.name).toBe("secret dark beat.mp3");
    expect(loaded?.beat.mimeType).toBe("audio/mpeg");
    expect(loaded?.beat.durationMs).toBe(180_000);
    expect(loaded?.beat.encryption).toBe("private");
    expect(loaded?.beat.locked).toBe(false);
    expect(await loaded?.blob.text()).toBe("private-beat-bytes");

    const firstSalt = raw.encryption.salt;
    const firstAudioIv = raw.encryption.audioIv;
    await savePrivateBeat(store, access, "replacement.wav", "other-beat");
    const replaced = rawRecords(store).get(DOC) as StoredEncryptedBeat;
    expect(replaced.encryption.salt).toBe(firstSalt);
    expect(replaced.encryption.audioIv).not.toBe(firstAudioIv);
    expect((await store.load(DOC, access))?.beat.name).toBe("replacement.wav");
  });

  it("locked: save persists nothing and never clobbers; load placeholders; remove works", async () => {
    const vault = new TakeKeyVault();
    const store = new MemoryBeatStore(vault);
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    await savePrivateBeat(store, access);
    expect(vault.hasKeys(DOC)).toBe(true);
    const before = rawRecords(store).get(DOC);

    state.passphrase = undefined; // lock
    await expect(
      store.save(DOC, new Blob(["new"]), { name: "new.mp3" }, access),
    ).rejects.toMatchObject({ code: "LOCKED" });
    expect(rawRecords(store).get(DOC)).toBe(before); // untouched

    const locked = await store.load(DOC, access);
    expect(locked?.beat.name).toBe(PRIVATE_BEAT_PLACEHOLDER_NAME);
    expect(locked?.beat.locked).toBe(true);
    expect(locked?.beat.lockReason).toBe("locked");
    expect(locked?.beat.mimeType).toBe("");
    expect(locked?.blob.size).toBe(0); // never ciphertext as audio
    expect(vault.hasKeys(DOC)).toBe(false); // cached key dropped

    // No access at all placeholders the same way.
    expect((await store.load(DOC))?.beat.locked).toBe(true);
    expect(await store.remove(DOC)).toBe(true);
    expect(await store.load(DOC, access)).toBeNull();
  });

  it("wrong passphrase placeholders without poisoning the cache; plaintext save over encrypted is refused", async () => {
    const store = new MemoryBeatStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    await savePrivateBeat(store, access);

    state.passphrase = "wrong passphrase entirely";
    const wrong = await store.load(DOC, access);
    expect(wrong?.beat.locked).toBe(true);
    expect(wrong?.beat.lockReason).toBe("wrong-passphrase-or-tampered");
    expect(wrong?.blob.size).toBe(0);

    // A plaintext save must never silently downgrade the record.
    await expect(
      store.save(DOC, new Blob(["plain"]), { name: "plain.mp3" }),
    ).rejects.toMatchObject({ code: "LOCKED" });
    expect(isEncryptedBeatRecord(rawRecords(store).get(DOC))).toBe(true);

    state.passphrase = PASSPHRASE;
    const loaded = await store.load(DOC, access);
    expect(loaded?.beat.name).toBe("secret dark beat.mp3");
    expect(await loaded?.blob.text()).toBe("private-beat-bytes");
  });

  it("tamper, transplant and corrupt params never surface as audio", async () => {
    const store = new MemoryBeatStore(new TakeKeyVault());
    const access = makeAccess({ passphrase: PASSPHRASE });
    await savePrivateBeat(store, access);
    const raw = rawRecords(store).get(DOC) as StoredEncryptedBeat;

    // Flip a ciphertext byte.
    const bytes = new Uint8Array(await raw.blob.arrayBuffer());
    bytes[0] ^= 0xff;
    rawRecords(store).set(DOC, {
      ...raw,
      blob: new Blob([bytes as BufferSource], { type: "application/octet-stream" }),
    });
    expect((await store.load(DOC, access))?.beat.lockReason).toBe(
      "wrong-passphrase-or-tampered",
    );

    // Transplant to another document id: AAD binding fails.
    rawRecords(store).set("other-doc", { ...raw, documentId: "other-doc" });
    const otherAccess = makeAccess({ passphrase: PASSPHRASE }, "other-doc");
    expect((await store.load("other-doc", otherAccess))?.beat.lockReason).toBe(
      "wrong-passphrase-or-tampered",
    );

    // Corrupt encryption params: damaged placeholder, still removable.
    rawRecords(store).set(DOC, {
      ...raw,
      encryption: { ...raw.encryption, iterations: 5 },
      name: "should never surface.mp3",
    });
    const damaged = await store.load(DOC, access);
    expect(damaged?.beat.lockReason).toBe("damaged");
    expect(damaged?.beat.name).toBe(PRIVATE_BEAT_PLACEHOLDER_NAME);
    expect(damaged?.blob.size).toBe(0);
    expect(await store.remove(DOC)).toBe(true);
  });

  it("legacy plaintext beat stays readable, labels honestly, and encrypts in place", async () => {
    const store = new MemoryBeatStore(new TakeKeyVault());
    const state: { passphrase?: string } = { passphrase: undefined };
    const access = makeAccess(state);
    const legacy = await store.save(
      DOC,
      new Blob(["legacy-beat"], { type: "audio/wav" }),
      { name: "old beat.wav", durationMs: 90_000 },
    );
    expect(legacy.encryption).toBeUndefined();
    expect(beatStorageLabel(legacy, true)).toBe("Not encrypted");
    expect(beatStorageLabel(legacy, false)).toBeNull();
    expect((await store.load(DOC))?.beat.name).toBe("old beat.wav");

    // Locked migration refuses up front; record stays plaintext.
    await expect(store.encryptBeat(DOC, access)).rejects.toMatchObject({
      code: "LOCKED",
    });
    expect(isEncryptedBeatRecord(rawRecords(store).get(DOC))).toBe(false);

    state.passphrase = PASSPHRASE;
    const converted = await store.encryptBeat(DOC, access);
    expect(converted.status).toBe("converted");
    expect(converted.beat?.name).toBe("old beat.wav");
    expect(converted.beat?.durationMs).toBe(90_000);
    expect(converted.beat?.updatedAt).toBe(legacy.updatedAt);
    expect(isEncryptedBeatRecord(rawRecords(store).get(DOC))).toBe(true);
    expect(await (await store.load(DOC, access))?.blob.text()).toBe("legacy-beat");

    // Idempotent, and absent is absent.
    expect((await store.encryptBeat(DOC, access)).status).toBe("already-current");
    const absentAccess = makeAccess(state, "no-such-doc");
    expect((await store.encryptBeat("no-such-doc", absentAccess)).status).toBe("absent");

    // Encrypted under a different passphrase must throw, not pass as
    // protected by the current one.
    state.passphrase = "some other passphrase";
    await expect(store.encryptBeat(DOC, access)).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });
  });

  it("passphrase change re-encrypts (and converts legacy), idempotently; remove-privacy decrypts", async () => {
    const store = new MemoryBeatStore(new TakeKeyVault());
    const NEW = "a brand new passphrase phrase";
    const state: { passphrase?: string } = { passphrase: PASSPHRASE };
    const access = makeAccess(state);
    await savePrivateBeat(store, access);

    const moved = await store.reencryptBeat(DOC, PASSPHRASE, NEW);
    expect(moved.status).toBe("reencrypted");
    state.passphrase = NEW;
    expect((await store.load(DOC, access))?.beat.name).toBe("secret dark beat.mp3");
    state.passphrase = PASSPHRASE;
    expect((await store.load(DOC, access))?.beat.lockReason).toBe(
      "wrong-passphrase-or-tampered",
    );
    // Re-run is already-current; neither passphrase unlocking throws
    // and leaves the record untouched.
    expect((await store.reencryptBeat(DOC, PASSPHRASE, NEW)).status).toBe(
      "already-current",
    );
    const before = rawRecords(store).get(DOC);
    await expect(store.reencryptBeat(DOC, "nope one", "nope two")).rejects.toMatchObject({
      code: "WRONG_PASSPHRASE_OR_TAMPERED",
    });
    expect(rawRecords(store).get(DOC)).toBe(before);

    // Remove-privacy: decrypt back to the exact plaintext record.
    state.passphrase = NEW;
    const decrypted = await store.decryptBeatToPlaintext(DOC, access);
    expect(decrypted.status).toBe("decrypted");
    expect(decrypted.beat?.name).toBe("secret dark beat.mp3");
    expect(isEncryptedBeatRecord(rawRecords(store).get(DOC))).toBe(false);
    expect(await (await store.load(DOC))?.blob.text()).toBe("private-beat-bytes");
    expect((await store.decryptBeatToPlaintext(DOC, access)).status).toBe(
      "already-current",
    );

    // Legacy plaintext converts under the new passphrase on change;
    // locked remove-privacy refuses.
    expect((await store.reencryptBeat(DOC, PASSPHRASE, NEW)).status).toBe("converted");
    state.passphrase = undefined;
    await expect(store.decryptBeatToPlaintext(DOC, access)).rejects.toMatchObject({
      code: "LOCKED",
    });
    expect(isEncryptedBeatRecord(rawRecords(store).get(DOC))).toBe(true);
  });

  it("strip: private + locked disables beat import with reason; unlocked encrypts takes and beat", () => {
    const lockedHtml = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: DOC,
        privateTakes: makeAccess({ passphrase: undefined }),
      }),
    );
    expect(lockedHtml).toContain("Unlock to import one");
    expect(lockedHtml).toMatch(/disabled=""[^>]*>\s*Import beat/);
    expect(lockedHtml).toContain("No beat loaded");

    const unlockedHtml = renderToString(
      createElement(PerformanceStrip, {
        metadata: {},
        onMetadataChange: () => undefined,
        documentId: DOC,
        privateTakes: makeAccess({ passphrase: PASSPHRASE }),
      }),
    );
    expect(unlockedHtml).toContain("Takes and beat are encrypted with this document");
    expect(unlockedHtml).not.toMatch(/disabled=""[^>]*>\s*Import beat/);
  });
});
