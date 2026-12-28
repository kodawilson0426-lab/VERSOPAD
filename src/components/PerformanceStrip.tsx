// VersoPad PerformanceStrip (S2, M3 + phase 2) — metronome (count-in,
// subdivisions, swing, line-follow readout) + beat player (beat is
// persisted per document in IndexedDB and restored on mount) + voice
// recorder with take export/share, wired to document metadata
// (bpm/key/time signature) and pinned to the active section for takes.
//
// Coordinator wiring:
//   <PerformanceStrip metadata={doc.metadata}
//     onMetadataChange={saveMetadata} documentId={doc.id}
//     activeSectionId={activeSection?.id ?? null}
//     activeSectionLabel={activeSection?.label} />
// Controlled component: bpm/key/timeSignature live in `metadata` and
// every edit is emitted through onMetadataChange. The microphone is
// requested only when the user taps Record.

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import type { DocumentMetadata } from "../contract";
import {
  BeatPlayer,
  COMMON_TIME_SIGNATURES,
  MAX_BPM,
  MIN_BPM,
  MUSICAL_KEYS,
  Metronome,
  SUBDIVISIONS,
  TapTempoTracker,
  VoiceRecorder,
  buildTakeExport,
  clampBpm,
  currentLineForBeat,
  decodePeaks,
  defaultAccentPattern,
  drawWaveform,
  exportTake,
  formatDurationMs,
  formatTime,
  formatTimeSignature,
  getBeatStore,
  getTakeStore,
  normalizeLoop,
  normalizeSubdivision,
  timeSignatureOrDefault,
  type ExportableAudio,
  type Peak,
  type Subdivision,
  type VoiceTake,
} from "../audio";

export interface PerformanceStripProps {
  metadata: DocumentMetadata;
  onMetadataChange: (metadata: DocumentMetadata) => void;
  documentId: string;
  activeSectionId?: string | null;
  activeSectionLabel?: string;
  /**
   * Optional native export route for takes (e.g. Capacitor share /
   * filesystem bridge). When omitted, the strip uses the Web Share
   * sheet when available and falls back to a browser download.
   */
  onExportTake?: (audio: ExportableAudio, take: VoiceTake) => Promise<void> | void;
}

const STRIP_CSS = `
.vp-perf{border:1px solid var(--vp-color-border,#2b2e38);border-radius:var(--vp-radius-lg,16px);
 background:var(--vp-color-surface,#17181d);color:var(--vp-color-text,#eceef4);
 padding:var(--vp-space-3,12px);display:flex;flex-direction:column;gap:var(--vp-space-3,12px);
 font-family:var(--vp-font-ui,system-ui,sans-serif);font-size:var(--vp-text-sm,.875rem)}
.vp-perf__row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--vp-space-2,8px)}
.vp-perf__title{font-weight:700;letter-spacing:.02em;margin-right:auto}
.vp-perf__group{display:flex;align-items:center;gap:6px}
.vp-perf__label{color:var(--vp-color-muted,#9ba1b1);font-size:var(--vp-text-xs,.75rem);
 text-transform:uppercase;letter-spacing:.06em}
.vp-perf__btn{min-height:40px;padding:0 14px;border-radius:var(--vp-radius-md,12px);
 border:1px solid var(--vp-color-border,#2b2e38);
 background:var(--vp-color-surface-raised,#1f2129);color:inherit;font:inherit;font-weight:600;cursor:pointer}
.vp-perf__btn:disabled{opacity:.5;cursor:default}
.vp-perf__btn--primary{background:var(--vp-color-accent,#e8b34b);border-color:var(--vp-color-accent,#e8b34b);
 color:var(--vp-color-on-accent,#211806)}
.vp-perf__btn--record{border-color:var(--vp-color-danger,#f0716b);color:var(--vp-color-danger,#f0716b)}
.vp-perf__btn--recording{background:var(--vp-color-danger,#f0716b);color:#fff;border-color:var(--vp-color-danger,#f0716b)}
.vp-perf__btn[aria-pressed="true"]{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));
 border-color:var(--vp-color-accent,#e8b34b)}
.vp-perf__select,.vp-perf__num{min-height:40px;border-radius:var(--vp-radius-md,12px);
 border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);
 color:inherit;font:inherit;padding:0 8px}
.vp-perf__num{width:72px;text-align:center}
.vp-perf__num--time{width:64px}
.vp-perf__slider{accent-color:var(--vp-color-accent,#e8b34b);min-width:110px;flex:1}
.vp-perf__beats{display:flex;gap:6px;align-items:center}
.vp-perf__beat{width:22px;height:22px;border-radius:999px;border:2px solid var(--vp-color-border-strong,#3a3e4c);
 background:transparent;cursor:pointer;padding:0}
.vp-perf__beat--accent{border-color:var(--vp-color-accent,#e8b34b)}
.vp-perf__beat--on{background:var(--vp-color-accent,#e8b34b)}
.vp-perf__beat--on-soft{background:var(--vp-color-muted,#9ba1b1)}
.vp-perf__canvas{width:100%;height:64px;display:block;border-radius:var(--vp-radius-md,12px);
 background:var(--vp-color-bg,#101114);cursor:pointer;touch-action:manipulation}
.vp-perf__muted{color:var(--vp-color-muted,#9ba1b1)}
.vp-perf__error{display:flex;gap:8px;align-items:center;border:1px solid var(--vp-color-danger,#f0716b);
 background:var(--vp-color-danger-soft,rgba(240,113,107,.13));border-radius:var(--vp-radius-md,12px);padding:8px 12px}
.vp-perf__level{height:8px;border-radius:999px;background:var(--vp-color-bg,#101114);overflow:hidden;flex:1;min-width:80px}
.vp-perf__level-fill{height:100%;background:var(--vp-color-success,#7bc47f);transition:width 90ms linear}
.vp-perf__takes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.vp-perf__take{display:flex;flex-wrap:wrap;align-items:center;gap:8px;
 border:1px solid var(--vp-color-border,#2b2e38);border-radius:var(--vp-radius-md,12px);padding:6px 10px}
.vp-perf__take--current{border-color:var(--vp-color-accent,#e8b34b)}
.vp-perf__badge{font-size:var(--vp-text-xs,.75rem);color:var(--vp-color-accent,#e8b34b);
 border:1px solid var(--vp-color-accent,#e8b34b);border-radius:999px;padding:1px 8px}
.vp-perf__hidden{display:none}
`;

export function PerformanceStrip({
  metadata,
  onMetadataChange,
  documentId,
  activeSectionId = null,
  activeSectionLabel,
  onExportTake,
}: PerformanceStripProps) {
  const bpm = clampBpm(metadata.bpm);
  const timeSignature = timeSignatureOrDefault(metadata.timeSignature);
  const timeSignatureText = formatTimeSignature(timeSignature);
  const musicalKey = metadata.key ?? "";

  const patchMetadata = useCallback(
    (patch: Partial<DocumentMetadata>) => {
      onMetadataChange({ ...metadata, ...patch });
    },
    [metadata, onMetadataChange],
  );

  const [error, setError] = useState<string | null>(null);

  // ------------------------------------------------------------ metronome
  const metronomeRef = useRef<Metronome | null>(null);
  const tapTrackerRef = useRef<TapTempoTracker | null>(null);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(-1);
  const [countIn, setCountIn] = useState(true);
  const [subdivision, setSubdivision] = useState<Subdivision>("off");
  const [swing, setSwing] = useState(0);
  const [barsPerLine, setBarsPerLine] = useState(1);
  const [beatIndex, setBeatIndex] = useState<number | null>(null);
  const [countingIn, setCountingIn] = useState(false);
  const [accentPattern, setAccentPattern] = useState<boolean[]>(() =>
    defaultAccentPattern(timeSignature),
  );
  const lastTimeSignatureRef = useRef(timeSignatureText);

  useEffect(() => {
    if (lastTimeSignatureRef.current !== timeSignatureText) {
      lastTimeSignatureRef.current = timeSignatureText;
      const pattern = defaultAccentPattern(timeSignatureOrDefault(timeSignatureText));
      setAccentPattern(pattern);
      metronomeRef.current?.setTimeSignature(
        timeSignatureOrDefault(timeSignatureText),
        pattern,
      );
      setCurrentBeat(-1);
    }
  }, [timeSignatureText]);

  useEffect(() => {
    metronomeRef.current?.setBpm(bpm);
  }, [bpm]);

  useEffect(() => {
    metronomeRef.current?.setSubdivision(subdivision);
  }, [subdivision]);

  useEffect(() => {
    metronomeRef.current?.setSwing(swing);
  }, [swing]);

  useEffect(() => {
    metronomeRef.current?.setCountIn(countIn);
  }, [countIn]);

  const toggleMetronome = async () => {
    try {
      if (!metronomeRef.current) {
        metronomeRef.current = new Metronome({
          bpm,
          timeSignature,
          accentPattern,
          subdivision,
          swing,
          countIn,
          onBeat: (beat) => {
            if (!beat.isSubdivision) {
              setCurrentBeat(beat.beatInBar);
              setBeatIndex(beat.index);
              setCountingIn(beat.countIn);
            }
          },
        });
      }
      if (metronomeOn) {
        metronomeRef.current.stop();
        setMetronomeOn(false);
        setCurrentBeat(-1);
        setBeatIndex(null);
        setCountingIn(false);
      } else {
        metronomeRef.current.setBpm(bpm);
        metronomeRef.current.setTimeSignature(timeSignature, accentPattern);
        metronomeRef.current.setSubdivision(subdivision);
        metronomeRef.current.setSwing(swing);
        metronomeRef.current.setCountIn(countIn);
        await metronomeRef.current.start();
        setMetronomeOn(true);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Metronome unavailable.");
    }
  };

  const tapTempo = () => {
    if (!tapTrackerRef.current) tapTrackerRef.current = new TapTempoTracker();
    const tapped = tapTrackerRef.current.tap(performance.now());
    if (tapped !== null) patchMetadata({ bpm: tapped });
  };

  const toggleAccent = (index: number) => {
    const next = accentPattern.map((value, i) => (i === index ? !value : value));
    setAccentPattern(next);
    metronomeRef.current?.setAccentPattern(next);
  };

  // ------------------------------------------------------------ beat player
  const beatPlayerRef = useRef<BeatPlayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [beatName, setBeatName] = useState("");
  const [beatPlaying, setBeatPlaying] = useState(false);
  const [beatTime, setBeatTime] = useState(0);
  const [beatDuration, setBeatDuration] = useState(0);
  const [peaks, setPeaks] = useState<Peak[]>([]);
  const [loopStart, setLoopStart] = useState(0);
  const [loopEnd, setLoopEnd] = useState(0);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [rate, setRate] = useState(1);
  const [beatPersisted, setBeatPersisted] = useState(false);
  // Generation guard: a slow restore/decode must never overwrite a beat
  // the user imported (or removed) in the meantime, or another document's.
  const beatGenerationRef = useRef(0);

  const getBeatPlayer = (): BeatPlayer => {
    if (!beatPlayerRef.current) {
      beatPlayerRef.current = new BeatPlayer({
        onTimeUpdate: (time, duration) => {
          setBeatTime(time);
          if (duration > 0) setBeatDuration(duration);
        },
        onPlayStateChange: setBeatPlaying,
      });
    }
    return beatPlayerRef.current;
  };

  /** Load a beat blob into the player + waveform. Returns a decode
   *  warning (playback still works) and the decoded duration.
   *  Generation-checked. */
  const loadBeatBlob = async (
    blob: Blob,
    name: string,
    generation: number,
  ): Promise<{ warning: string | null; durationMs: number }> => {
    const player = getBeatPlayer();
    player.loadBlob(blob, name);
    player.setPlaybackRate(rate);
    setBeatName(name);
    setBeatTime(0);
    setBeatDuration(0);
    setPeaks([]);
    setLoopEnabled(false);
    player.clearLoop();
    try {
      const decoded = await decodePeaks(blob, 240);
      if (beatGenerationRef.current !== generation) {
        return { warning: null, durationMs: 0 };
      }
      setPeaks(decoded.peaks);
      setBeatDuration(decoded.duration);
      setLoopStart(0);
      setLoopEnd(Math.round(decoded.duration * 10) / 10);
      return { warning: null, durationMs: Math.round(decoded.duration * 1000) };
    } catch {
      // Playback may still work via the media element even when
      // decodeAudioData cannot handle the codec.
      return {
        warning: "Waveform unavailable for this file — playback still works.",
        durationMs: 0,
      };
    }
  };

  const importBeat = async (file: File) => {
    setError(null);
    const generation = ++beatGenerationRef.current;
    try {
      const { warning: decodeWarning, durationMs } =
        await loadBeatBlob(file, file.name, generation);
      if (beatGenerationRef.current !== generation) return;
      // Persist (replacing any previous beat for this document) so the
      // beat is restored next session. A save failure never blocks play.
      try {
        await getBeatStore().save(documentId, file, { name: file.name, durationMs });
        if (beatGenerationRef.current === generation) {
          setBeatPersisted(getBeatStore().persistent);
        }
        if (decodeWarning) setError(decodeWarning);
      } catch (saveError) {
        if (beatGenerationRef.current === generation) setBeatPersisted(false);
        setError(
          saveError instanceof Error
            ? saveError.message
            : "Could not save this beat for next time — it will still play now.",
        );
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load that beat.");
    }
  };

  const removeBeat = async () => {
    const generation = ++beatGenerationRef.current;
    beatPlayerRef.current?.clear();
    setBeatName("");
    setBeatTime(0);
    setBeatDuration(0);
    setBeatPlaying(false);
    setPeaks([]);
    setLoopEnabled(false);
    setBeatPersisted(false);
    try {
      await getBeatStore().remove(documentId);
    } catch (error) {
      if (beatGenerationRef.current === generation) {
        setError(
          error instanceof Error ? error.message : "Could not remove the saved beat.",
        );
      }
    }
  };

  // Restore this document's persisted beat on mount / document change.
  useEffect(() => {
    const generation = ++beatGenerationRef.current;
    beatPlayerRef.current?.clear();
    setBeatName("");
    setBeatTime(0);
    setBeatDuration(0);
    setBeatPlaying(false);
    setPeaks([]);
    setLoopEnabled(false);
    setBeatPersisted(false);
    let cancelled = false;
    void (async () => {
      try {
        const found = await getBeatStore().load(documentId);
        if (cancelled || beatGenerationRef.current !== generation || !found) return;
        const { warning: decodeWarning } =
          await loadBeatBlob(found.blob, found.beat.name, generation);
        if (cancelled || beatGenerationRef.current !== generation) return;
        setBeatPersisted(getBeatStore().persistent);
        if (decodeWarning) setError(decodeWarning);
      } catch {
        if (!cancelled && beatGenerationRef.current === generation) {
          setError("Could not restore the saved beat for this document.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // loadBeatBlob reads the current rate; restoring on rate change
    // would reload the beat, so only documentId drives this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  const applyLoop = (start: number, end: number, enabled: boolean) => {
    const player = getBeatPlayer();
    if (!enabled) {
      player.setLoopEnabled(false);
      setLoopEnabled(false);
      return;
    }
    const range = normalizeLoop(start, end, beatDuration);
    if (!range) {
      setError("Loop needs an end at least a moment after its start.");
      setLoopEnabled(false);
      return;
    }
    player.setLoop(range.start, range.end, true);
    setLoopStart(range.start);
    setLoopEnd(range.end);
    setLoopEnabled(true);
    setError(null);
  };

  useEffect(() => {
    drawWaveform(canvasRef.current, peaks, {
      progress: beatDuration > 0 ? beatTime / beatDuration : 0,
      loopStartRatio:
        loopEnabled && beatDuration > 0 ? loopStart / beatDuration : null,
      loopEndRatio: loopEnabled && beatDuration > 0 ? loopEnd / beatDuration : null,
    });
  }, [peaks, beatTime, beatDuration, loopEnabled, loopStart, loopEnd]);

  const seekFromCanvas = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    if (beatDuration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    getBeatPlayer().seek(ratio * beatDuration);
  };

  // --------------------------------------------------------------- recorder
  const recorderRef = useRef<VoiceRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordElapsedMs, setRecordElapsedMs] = useState(0);
  const [recordLevel, setRecordLevel] = useState(0);
  const [takes, setTakes] = useState<VoiceTake[]>([]);
  const [onlyThisSection, setOnlyThisSection] = useState(false);
  const [playingTakeId, setPlayingTakeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingTakeId, setExportingTakeId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const takeAudioRef = useRef<HTMLAudioElement | null>(null);
  const takeUrlRef = useRef<string | null>(null);

  const refreshTakes = useCallback(async () => {
    try {
      const list = await getTakeStore().list({ documentId });
      setTakes(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load takes.");
    }
  }, [documentId]);

  useEffect(() => {
    void refreshTakes();
  }, [refreshTakes]);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      setRecordElapsedMs(recorderRef.current?.elapsedMs ?? 0);
      setRecordLevel(recorderRef.current?.getLevel() ?? 0);
    }, 100);
    return () => clearInterval(timer);
  }, [recording]);

  const toggleRecording = async () => {
    setError(null);
    if (!recorderRef.current) recorderRef.current = new VoiceRecorder();
    const recorder = recorderRef.current;
    if (recording) {
      setRecording(false);
      setRecordLevel(0);
      try {
        const result = await recorder.stop();
        const sectionTakes = takes.filter(
          (take) => take.sectionId === activeSectionId,
        ).length;
        await getTakeStore().save(result.blob, {
          documentId,
          sectionId: activeSectionId,
          name: `${activeSectionLabel ?? "Take"} ${sectionTakes + 1}`,
          durationMs: result.durationMs,
          bpm,
          key: musicalKey || undefined,
          timeSignature: timeSignatureText,
        });
        await refreshTakes();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Recording failed.");
      }
    } else {
      try {
        // Mic permission is requested here and nowhere earlier.
        await recorder.start();
        setRecordElapsedMs(0);
        setRecording(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start recording.");
      }
    }
  };

  const stopTakePlayback = useCallback(() => {
    takeAudioRef.current?.pause();
    takeAudioRef.current = null;
    if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
    takeUrlRef.current = null;
    setPlayingTakeId(null);
  }, []);

  const playTake = async (take: VoiceTake) => {
    if (playingTakeId === take.id) {
      stopTakePlayback();
      return;
    }
    try {
      const found = await getTakeStore().get(take.id);
      if (!found) {
        setError("That take could not be found in storage.");
        await refreshTakes();
        return;
      }
      stopTakePlayback();
      const url = URL.createObjectURL(found.blob);
      takeUrlRef.current = url;
      const audio = new Audio(url);
      audio.onended = stopTakePlayback;
      takeAudioRef.current = audio;
      setPlayingTakeId(take.id);
      await audio.play();
    } catch (err) {
      stopTakePlayback();
      setError(err instanceof Error ? err.message : "Could not play that take.");
    }
  };

  const exportTakeHandler = async (take: VoiceTake) => {
    setError(null);
    setExportStatus(null);
    setExportingTakeId(take.id);
    try {
      const found = await getTakeStore().get(take.id);
      if (!found) {
        setError("That take could not be found in storage.");
        await refreshTakes();
        return;
      }
      if (onExportTake) {
        const audio = buildTakeExport(found.take, found.blob);
        await onExportTake(audio, found.take);
        setExportStatus(`Exported ${audio.fileName}`);
      } else {
        const result = await exportTake(found.take, found.blob);
        if (result.method === "share") setExportStatus(`Shared ${result.fileName}`);
        else if (result.method === "download") {
          setExportStatus(`Downloaded ${result.fileName}`);
        }
        // "cancelled": the user closed the share sheet — stay quiet.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export that take.");
    } finally {
      setExportingTakeId(null);
    }
  };

  const deleteTake = async (take: VoiceTake) => {
    if (confirmDeleteId !== take.id) {
      setConfirmDeleteId(take.id);
      return;
    }
    setConfirmDeleteId(null);
    if (playingTakeId === take.id) stopTakePlayback();
    await getTakeStore().delete(take.id);
    await refreshTakes();
  };

  // ---------------------------------------------------------------- cleanup
  useEffect(() => {
    return () => {
      metronomeRef.current?.stop();
      void metronomeRef.current?.dispose();
      beatPlayerRef.current?.dispose();
      recorderRef.current?.cancel();
      takeAudioRef.current?.pause();
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
    };
  }, []);

  const linePosition =
    metronomeOn && beatIndex !== null
      ? currentLineForBeat(beatIndex, { bpm, barsPerLine, timeSignature })
      : null;

  const visibleTakes = onlyThisSection
    ? takes.filter((take) => take.sectionId === activeSectionId)
    : takes;

  return (
    <section className="vp-perf" aria-label="Performance">
      <style>{STRIP_CSS}</style>

      <div className="vp-perf__row">
        <span className="vp-perf__title">Performance</span>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-key">Key</label>
          <select
            id="vp-perf-key"
            className="vp-perf__select"
            value={musicalKey}
            onChange={(event) =>
              patchMetadata({ key: event.target.value || undefined })
            }
          >
            <option value="">No key</option>
            {MUSICAL_KEYS.map((key) => (
              <option key={key} value={key}>{key}</option>
            ))}
            {musicalKey && !MUSICAL_KEYS.includes(musicalKey) && (
              <option value={musicalKey}>{musicalKey}</option>
            )}
          </select>
        </span>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-ts">Time</label>
          <select
            id="vp-perf-ts"
            className="vp-perf__select"
            value={timeSignatureText}
            onChange={(event) => patchMetadata({ timeSignature: event.target.value })}
          >
            {COMMON_TIME_SIGNATURES.map((ts) => (
              <option key={ts} value={ts}>{ts}</option>
            ))}
            {!COMMON_TIME_SIGNATURES.includes(timeSignatureText) && (
              <option value={timeSignatureText}>{timeSignatureText}</option>
            )}
          </select>
        </span>
      </div>

      {error && (
        <div className="vp-perf__error" role="alert">
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="vp-perf__btn" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Metronome */}
      <div className="vp-perf__row" aria-label="Metronome">
        <button
          type="button"
          className={`vp-perf__btn${metronomeOn ? "" : " vp-perf__btn--primary"}`}
          aria-pressed={metronomeOn}
          onClick={() => void toggleMetronome()}
        >
          {metronomeOn ? "Stop click" : "Start click"}
        </button>
        <button type="button" className="vp-perf__btn" onClick={tapTempo}>
          Tap tempo
        </button>
        <span className="vp-perf__group">
          <button
            type="button" className="vp-perf__btn" aria-label="Decrease BPM"
            onClick={() => patchMetadata({ bpm: clampBpm(bpm - 1) })}
          >−</button>
          <input
            className="vp-perf__num" type="number" aria-label="Beats per minute"
            min={MIN_BPM} max={MAX_BPM} value={bpm}
            onChange={(event) => patchMetadata({ bpm: clampBpm(Number(event.target.value)) })}
          />
          <button
            type="button" className="vp-perf__btn" aria-label="Increase BPM"
            onClick={() => patchMetadata({ bpm: clampBpm(bpm + 1) })}
          >+</button>
          <span className="vp-perf__label">BPM</span>
        </span>
        <input
          className="vp-perf__slider" type="range" aria-label="BPM slider"
          min={40} max={240} value={Math.min(240, Math.max(40, bpm))}
          onChange={(event) => patchMetadata({ bpm: clampBpm(Number(event.target.value)) })}
        />
        <span className="vp-perf__beats" aria-label="Accent pattern, tap a beat to toggle its accent">
          {accentPattern.map((accent, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Beat ${index + 1}${accent ? ", accented" : ""}`}
              aria-pressed={accent}
              className={
                "vp-perf__beat" +
                (accent ? " vp-perf__beat--accent" : "") +
                (currentBeat === index
                  ? accent ? " vp-perf__beat--on" : " vp-perf__beat--on-soft"
                  : "")
              }
              onClick={() => toggleAccent(index)}
            />
          ))}
        </span>
      </div>

      <div className="vp-perf__row" aria-label="Count-in, subdivisions and line follow">
        <button
          type="button" className="vp-perf__btn" aria-pressed={countIn}
          onClick={() => setCountIn((value) => !value)}
        >
          Count-in
        </button>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-subdivision">
            Subdivision
          </label>
          <select
            id="vp-perf-subdivision" className="vp-perf__select" value={subdivision}
            onChange={(event) => setSubdivision(normalizeSubdivision(event.target.value))}
          >
            {SUBDIVISIONS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </span>
        <span className="vp-perf__group" style={{ flex: 1, minWidth: 150 }}>
          <label className="vp-perf__label" htmlFor="vp-perf-swing">
            {`Swing ${Math.round(swing * 100)}%`}
          </label>
          <input
            id="vp-perf-swing" className="vp-perf__slider" type="range"
            min={0} max={100} step={5} value={Math.round(swing * 100)}
            disabled={subdivision === "off" || subdivision === "triplets"}
            aria-describedby="vp-perf-swing-hint"
            onChange={(event) => setSwing(Number(event.target.value) / 100)}
          />
          <span id="vp-perf-swing-hint" className="vp-perf__hidden">
            Swing applies to 8th and 16th subdivisions.
          </span>
        </span>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-bars-per-line">
            Bars/line
          </label>
          <select
            id="vp-perf-bars-per-line" className="vp-perf__select" value={barsPerLine}
            onChange={(event) => setBarsPerLine(Number(event.target.value))}
          >
            <option value={0.5}>½</option>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={4}>4</option>
          </select>
        </span>
        <span aria-label="Current line" style={{ fontWeight: 600, minWidth: 76 }}>
          {countingIn && metronomeOn
            ? "Count-in…"
            : linePosition && linePosition.lineIndex >= 0
              ? `Line ${linePosition.lineIndex + 1}`
              : "Line —"}
        </span>
      </div>

      {/* Beat player */}
      <div className="vp-perf__row" aria-label="Beat player">
        <input
          ref={fileInputRef}
          className="vp-perf__hidden"
          type="file"
          accept="audio/*"
          aria-label="Import beat audio file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importBeat(file);
            event.target.value = "";
          }}
        />
        <button
          type="button" className="vp-perf__btn"
          onClick={() => fileInputRef.current?.click()}
        >
          {beatName ? "Replace beat" : "Import beat"}
        </button>
        <span className="vp-perf__muted" style={{ flex: 1, minWidth: 120 }}>
          {beatName || "No beat loaded"}
          {beatName && beatPersisted ? (
            <>{" "}<span className="vp-perf__badge">Saved for this document</span></>
          ) : null}
        </span>
        <button
          type="button" className="vp-perf__btn" disabled={!beatName}
          onClick={() => void removeBeat()}
        >
          Remove beat
        </button>
        <button
          type="button" className="vp-perf__btn" disabled={!beatName}
          aria-pressed={beatPlaying}
          onClick={() => {
            const player = getBeatPlayer();
            if (beatPlaying) player.pause();
            else void player.play().catch((err: unknown) =>
              setError(err instanceof Error ? err.message : "Playback failed."));
          }}
        >
          {beatPlaying ? "Pause" : "Play beat"}
        </button>
        <button
          type="button" className="vp-perf__btn" disabled={!beatName}
          onClick={() => getBeatPlayer().stop()}
        >
          Stop
        </button>
        <span aria-label="Beat position">
          {formatTime(beatTime)} / {formatTime(beatDuration)}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="vp-perf__canvas"
        role="img"
        aria-label={beatName ? `Waveform of ${beatName}. Tap to seek.` : "Beat waveform"}
        onClick={seekFromCanvas}
      />

      <div className="vp-perf__row" aria-label="Beat loop and speed">
        <button
          type="button" className="vp-perf__btn" disabled={!beatName}
          aria-pressed={loopEnabled}
          onClick={() => applyLoop(loopStart, loopEnd, !loopEnabled)}
        >
          Loop section
        </button>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-loop-a">A (s)</label>
          <input
            id="vp-perf-loop-a" className="vp-perf__num vp-perf__num--time"
            type="number" min={0} step={0.1} value={loopStart}
            onChange={(event) => {
              const value = Number(event.target.value);
              setLoopStart(value);
              if (loopEnabled) applyLoop(value, loopEnd, true);
            }}
          />
          <button type="button" className="vp-perf__btn" disabled={!beatName}
            onClick={() => {
              const value = Math.round(beatTime * 10) / 10;
              setLoopStart(value);
              if (loopEnabled) applyLoop(value, loopEnd, true);
            }}>
            Set A
          </button>
        </span>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-loop-b">B (s)</label>
          <input
            id="vp-perf-loop-b" className="vp-perf__num vp-perf__num--time"
            type="number" min={0} step={0.1} value={loopEnd}
            onChange={(event) => {
              const value = Number(event.target.value);
              setLoopEnd(value);
              if (loopEnabled) applyLoop(loopStart, value, true);
            }}
          />
          <button type="button" className="vp-perf__btn" disabled={!beatName}
            onClick={() => {
              const value = Math.round(beatTime * 10) / 10;
              setLoopEnd(value);
              if (loopEnabled) applyLoop(loopStart, value, true);
            }}>
            Set B
          </button>
        </span>
        <span className="vp-perf__group" style={{ flex: 1, minWidth: 160 }}>
          <label className="vp-perf__label" htmlFor="vp-perf-rate">
            Speed {rate.toFixed(2)}×
          </label>
          <input
            id="vp-perf-rate" className="vp-perf__slider" type="range"
            min={0.5} max={1.5} step={0.05} value={rate}
            onChange={(event) => {
              const value = Number(event.target.value);
              setRate(value);
              beatPlayerRef.current?.setPlaybackRate(value);
            }}
          />
        </span>
      </div>

      {/* Recorder + takes */}
      <div className="vp-perf__row" aria-label="Voice recorder">
        <button
          type="button"
          className={`vp-perf__btn vp-perf__btn--record${recording ? " vp-perf__btn--recording" : ""}`}
          aria-pressed={recording}
          onClick={() => void toggleRecording()}
        >
          {recording ? "Stop & save take" : "● Record take"}
        </button>
        {recording ? (
          <>
            <span aria-live="polite">Recording {formatDurationMs(recordElapsedMs)}</span>
            <span className="vp-perf__level" aria-hidden="true">
              <span
                className="vp-perf__level-fill"
                style={{ display: "block", width: `${Math.round(recordLevel * 100)}%` }}
              />
            </span>
          </>
        ) : (
          <span className="vp-perf__muted">
            Pins to {activeSectionLabel ?? (activeSectionId ? "the active section" : "this document")}
            {" · "}{bpm} BPM · {timeSignatureText}{musicalKey ? ` · ${musicalKey}` : ""}
          </span>
        )}
        <button
          type="button" className="vp-perf__btn" aria-pressed={onlyThisSection}
          onClick={() => setOnlyThisSection((value) => !value)}
        >
          This section only
        </button>
      </div>

      {exportStatus && (
        <p className="vp-perf__muted" style={{ margin: 0 }} aria-live="polite">
          {exportStatus}
        </p>
      )}

      {visibleTakes.length === 0 ? (
        <p className="vp-perf__muted" style={{ margin: 0 }}>
          {onlyThisSection
            ? "No takes pinned to this section yet."
            : "No takes yet — record one against this section."}
        </p>
      ) : (
        <ul className="vp-perf__takes">
          {visibleTakes.map((take) => (
            <li
              key={take.id}
              className={`vp-perf__take${take.sectionId === activeSectionId && activeSectionId ? " vp-perf__take--current" : ""}`}
            >
              <button
                type="button" className="vp-perf__btn"
                aria-pressed={playingTakeId === take.id}
                aria-label={`${playingTakeId === take.id ? "Stop" : "Play"} ${take.name}`}
                onClick={() => void playTake(take)}
              >
                {playingTakeId === take.id ? "Stop" : "Play"}
              </button>
              <span style={{ fontWeight: 600 }}>{take.name}</span>
              <span className="vp-perf__muted">{formatDurationMs(take.durationMs)}</span>
              <span className="vp-perf__muted">
                {new Date(take.createdAt).toLocaleString()}
              </span>
              {take.bpm !== undefined && (
                <span className="vp-perf__muted">
                  {take.bpm} BPM{take.timeSignature ? ` · ${take.timeSignature}` : ""}
                  {take.key ? ` · ${take.key}` : ""}
                </span>
              )}
              {take.sectionId === activeSectionId && activeSectionId ? (
                <span className="vp-perf__badge">{activeSectionLabel ?? "This section"}</span>
              ) : take.sectionId ? (
                <span className="vp-perf__muted">Pinned section</span>
              ) : (
                <span className="vp-perf__muted">Whole document</span>
              )}
              <button
                type="button" className="vp-perf__btn" style={{ marginLeft: "auto" }}
                disabled={exportingTakeId === take.id}
                aria-label={`Export or share ${take.name}`}
                onClick={() => void exportTakeHandler(take)}
              >
                {exportingTakeId === take.id ? "Exporting…" : "Export"}
              </button>
              <button
                type="button" className="vp-perf__btn"
                aria-label={`Delete ${take.name}`}
                onClick={() => void deleteTake(take)}
              >
                {confirmDeleteId === take.id ? "Sure?" : "Delete"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
