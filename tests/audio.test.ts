// Unit tests for src/audio/** + PerformanceStrip (S2, M3).
// Pure logic runs in Node; browser shells are exercised through fakes,
// and imports/render must not touch browser APIs.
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
  currentLineAt,
  currentLineForBeat,
  defaultAccentPattern,
  exportTake,
  extensionForMime,
  filterTakes,
  formatDurationMs,
  formatTime,
  formatTimeSignature,
  getBeatStore,
  initialClickState,
  lineDurationSeconds,
  lineStartSeconds,
  loopWrapTarget,
  normalizeAccentPattern,
  newTakeId,
  normalizeLoop,
  normalizeSubdivision,
  parseTimeSignature,
  peaksFromBuffer,
  pickMimeType,
  planBeats,
  planClicks,
  recorderSupported,
  secondsPerBar,
  secondsPerBeat,
  subdivisionOffsets,
  subdivisionsPerBeat,
  takeFileName,
  timeSignatureOrDefault,
  waveformBars,
  type AudioElementLike,
  type ScheduledClick,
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
  connect(): void {}
  disconnect(): void {}
  start(when: number): void { this.startedAt = when; }
  stop(): void { this.stopped = true; }
}

class FakeAudioContext {
  currentTime = 0;
  state = "running";
  destination = {};
  oscillators: FakeOscillator[] = [];
  createGain() {
    return {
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
  }
  createOscillator(): FakeOscillator {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc;
  }
  async resume(): Promise<void> {}
  async close(): Promise<void> {}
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
    expect(element.currentTime).toBe(4);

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
