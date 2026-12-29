// VersoPad PerformanceStrip (S2, M3 + phase 2) — metronome (count-in,
// subdivisions, swing, line-follow readout) + beat player (beat is
// persisted per document in IndexedDB and restored on mount) + voice
// recorder with take export/share, wired to document metadata
// (bpm/key/time signature) and pinned to the active section for takes.
//
// Variants: "performance" (songs: metronome + beat + recorder) and
// "voice-notes" (poem/journal/etc.: recorder + takes only, no music
// controls forced). Private documents: pass privateTakes (H1) so takes
// encrypt at rest under the session passphrase and every encrypted
// operation refuses while locked; the imported beat encrypts under
// the same access (J3) — locked import is disabled, a locked saved
// beat shows as a placeholder, lock stops beat playback, and a legacy
// plaintext beat is badged "Not encrypted" with an Encrypt action.
// recordDisabledReason remains the hard-off gate when no encrypted
// access is wired (the beat then plays but is never saved plaintext).
// Coordinator wiring:
//   <PerformanceStrip metadata={doc.metadata}
//     onMetadataChange={saveMetadata} documentId={doc.id}
//     activeSectionId={activeSection?.id ?? null}
//     activeSectionLabel={activeSection?.label} />
// Controlled component: bpm/key/timeSignature live in `metadata` and
// every edit is emitted through onMetadataChange. The microphone is
// requested only when the user taps Record.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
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
  exportNeedsDecryptConfirm,
  getBeatStore,
  getTakeStore,
  nextTakeName,
  takeKeyVault,
  takeStorageLabel,
  normalizeLoop,
  normalizeSubdivision,
  timeSignatureOrDefault,
  type ExportableAudio,
  type Peak,
  type PrivateTakeAccess,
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
  /**
   * "performance" (default): full metronome + beat + recorder strip
   * for songs. "voice-notes": recorder + takes only — no metronome,
   * beat, key/time or loop UI — for poems, journals and other
   * docTypes where a spoken note makes sense without forcing music
   * controls. onMetadataChange is never called in voice-notes mode.
   * Takes use the same store/pinning/export in both variants.
   */
  variant?: "performance" | "voice-notes";
  /**
   * When set, recording is disabled and this reason is shown (takes
   * can still be played/exported/deleted). Hard-off gate: use when a
   * private document has no encrypted-take access wired (privateTakes
   * absent), so it must not silently record plaintext voice notes.
   */
  recordDisabledReason?: string;
  /**
   * Encrypted-take access for a private document (H1). When present,
   * recording saves AES-GCM ciphertext under the live session
   * passphrase, encrypted takes play/export/rename only while
   * unlocked, export needs a decrypt-confirm tap, legacy plaintext
   * takes are labeled "Not encrypted" with an Encrypt action, and a
   * lock event stops playback and drops cached keys. The imported
   * beat uses the same access (J3): it encrypts at rest, import is
   * disabled while locked, a locked saved beat placeholders, and a
   * legacy plaintext beat gets the same label + Encrypt action.
   * When the document is locked the strip disables recording itself
   * with the reason shown — the coordinator does not need
   * recordDisabledReason for the locked state, only for "private
   * but not wired" (in which case the beat is never saved plaintext
   * either; it only plays for the session).
   */
  privateTakes?: PrivateTakeAccess;
}

const STRIP_CSS = `
/* Responsive contract (Jane: all Android phones/tablets/foldables,
   portrait + landscape, system font scales; Note10+ is one reference):
   every row/group wraps, every touch target is >=48px (48dp), nothing has a
   fixed width that can overflow a 320px viewport, and large-font text
   grows controls vertically instead of clipping. Verified by layout
   arithmetic at 320x568, 360x640, 412x915, 800x1280 and 915x412
   landscape (see docs/lanes/G2-audio.md); no horizontal scroll. */
.vp-perf,.vp-perf *{box-sizing:border-box}
.vp-perf{border:1px solid var(--vp-color-border,#2b2e38);border-radius:var(--vp-radius-lg,16px);
 background:var(--vp-color-surface,#17181d);color:var(--vp-color-text,#eceef4);
 padding:var(--vp-space-3,12px);display:flex;flex-direction:column;gap:var(--vp-space-3,12px);
 font-family:var(--vp-font-ui,system-ui,sans-serif);font-size:var(--vp-text-sm,.875rem);
 max-width:100%;min-width:0}
.vp-perf__row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--vp-space-2,8px);min-width:0}
.vp-perf__title{font-size:var(--vp-text-base,1rem);font-weight:700;letter-spacing:.02em;margin-right:auto;overflow-wrap:anywhere}
.vp-perf__group{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;max-width:100%}
.vp-perf__label{color:var(--vp-color-muted,#9ba1b1);font-size:var(--vp-text-sm,.875rem);
 font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.vp-perf__heading{font-size:var(--vp-text-base,1rem);font-weight:700;line-height:1.45;
 margin:0;overflow-wrap:anywhere}
.vp-perf__hint{color:var(--vp-color-muted,#9ba1b1);font-size:var(--vp-text-sm,.875rem);
 line-height:1.45;margin:0;overflow-wrap:anywhere;min-width:0}
.vp-perf__btn{min-height:48px;min-width:48px;padding:6px 14px;border-radius:var(--vp-radius-md,12px);
 border:1px solid var(--vp-color-border,#2b2e38);
 background:var(--vp-color-surface-raised,#1f2129);color:inherit;font:inherit;font-weight:600;cursor:pointer;
 overflow-wrap:anywhere}
.vp-perf__btn:disabled{opacity:.5;cursor:default}
.vp-perf__btn:focus-visible,.vp-perf__beat:focus-visible,.vp-perf__canvas:focus-visible,
.vp-perf__select:focus-visible,.vp-perf__num:focus-visible,
.vp-perf__slider:focus-visible{outline:2px solid var(--vp-color-accent,#e8b34b);outline-offset:2px}
.vp-perf__btn--primary{background:var(--vp-color-accent,#e8b34b);border-color:var(--vp-color-accent,#e8b34b);
 color:var(--vp-color-on-accent,#211806)}
.vp-perf__btn--record{border-color:var(--vp-color-danger,#f0716b);color:var(--vp-color-danger,#f0716b)}
.vp-perf__btn--recording{background:var(--vp-color-danger,#f0716b);color:#fff;border-color:var(--vp-color-danger,#f0716b)}
.vp-perf__btn[aria-pressed="true"]{background:var(--vp-color-accent-soft,rgba(232,179,75,.14));
 border-color:var(--vp-color-accent,#e8b34b)}
.vp-perf__select,.vp-perf__num{min-height:48px;min-width:48px;border-radius:var(--vp-radius-md,12px);
 border:1px solid var(--vp-color-border,#2b2e38);background:var(--vp-color-surface,#17181d);
 color:inherit;font:inherit;padding:6px 8px;max-width:100%;min-width:0}
.vp-perf__num{width:72px;text-align:center}
.vp-perf__num--time{width:64px}
.vp-perf__rename{flex:1 1 140px;min-width:0}
.vp-perf__slider{accent-color:var(--vp-color-accent,#e8b34b);height:48px;min-width:48px;
 flex:1 1 110px;max-width:340px;margin:0}
.vp-perf__beats{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}
/* 48px touch target with a 22px visual dot centered inside it. */
.vp-perf__beat{width:48px;height:48px;border:0;background:transparent;cursor:pointer;
 padding:0;position:relative;flex:0 0 auto}
.vp-perf__beat::before{content:"";position:absolute;inset:13px;border-radius:999px;
 border:2px solid var(--vp-color-border-strong,#3a3e4c)}
.vp-perf__beat--accent::before{border-color:var(--vp-color-accent,#e8b34b)}
.vp-perf__beat--on::before{background:var(--vp-color-accent,#e8b34b)}
.vp-perf__beat--on-soft::before{background:var(--vp-color-muted,#9ba1b1)}
.vp-perf__canvas{width:100%;max-width:100%;height:64px;display:block;border-radius:var(--vp-radius-md,12px);
 background:var(--vp-color-bg,#101114);cursor:pointer;touch-action:manipulation}
.vp-perf__muted{color:var(--vp-color-muted,#9ba1b1);line-height:1.45;overflow-wrap:anywhere;min-width:0}
.vp-perf__error{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:1px solid var(--vp-color-danger,#f0716b);
 background:var(--vp-color-danger-soft,rgba(240,113,107,.13));border-radius:var(--vp-radius-md,12px);padding:8px 12px}
.vp-perf__error>span{overflow-wrap:anywhere;min-width:0}
.vp-perf__level{height:8px;border-radius:999px;background:var(--vp-color-bg,#101114);overflow:hidden;flex:1 1 80px;min-width:0}
.vp-perf__level-fill{height:100%;background:var(--vp-color-success,#7bc47f);transition:width 90ms linear}
.vp-perf__takes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;min-width:0}
.vp-perf__take{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;
 border:1px solid var(--vp-color-border,#2b2e38);border-radius:var(--vp-radius-md,12px);padding:6px 10px}
.vp-perf__take>span{overflow-wrap:anywhere;min-width:0}
.vp-perf__take--current{border-color:var(--vp-color-accent,#e8b34b)}
.vp-perf__badge{font-size:var(--vp-text-sm,.875rem);line-height:1.45;color:var(--vp-color-accent,#e8b34b);
 border:1px solid var(--vp-color-accent,#e8b34b);border-radius:999px;padding:1px 8px;overflow-wrap:anywhere}
.vp-perf__hidden{display:none}
/* Small phones / folded cover screens / split-screen panes. */
@media (max-width:380px){
 .vp-perf{padding:10px;gap:10px}
 .vp-perf__btn{padding:6px 10px}
 .vp-perf__num{width:64px}
 .vp-perf__num--time{width:58px}
 .vp-perf__canvas{height:56px}
}
/* Tablets / unfolded foldables / landscape: keep sliders and the
   waveform from stretching absurdly; rows simply fit on fewer lines. */
@media (min-width:700px){
 .vp-perf__slider{max-width:300px}
 .vp-perf__canvas{height:72px}
}
`;

export function PerformanceStrip({
  metadata,
  onMetadataChange,
  documentId,
  activeSectionId = null,
  activeSectionLabel,
  onExportTake,
  variant = "performance",
  recordDisabledReason,
  privateTakes,
}: PerformanceStripProps) {
  const voiceNotes = variant === "voice-notes";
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
  const [metronomeBusy, setMetronomeBusy] = useState(false);
  const [countInBeat, setCountInBeat] = useState(0);
  // Text mirror while typing BPM, so clearing the field does not
  // instantly clamp to 30 and fight the next keystroke.
  const [bpmText, setBpmText] = useState<string | null>(null);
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
    if (metronomeBusy) return; // double-tap while resume() is pending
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
              if (beat.countIn) setCountInBeat(beat.beatInBar + 1);
            }
          },
        });
      }
      // Trust the metronome's own state over the React mirror.
      if (metronomeRef.current.isRunning) {
        metronomeRef.current.stop();
        setMetronomeOn(false);
        setCurrentBeat(-1);
        setBeatIndex(null);
        setCountingIn(false);
        setCountInBeat(0);
      } else {
        metronomeRef.current.setBpm(bpm);
        metronomeRef.current.setTimeSignature(timeSignature, accentPattern);
        metronomeRef.current.setSubdivision(subdivision);
        metronomeRef.current.setSwing(swing);
        metronomeRef.current.setCountIn(countIn);
        setMetronomeBusy(true);
        try {
          await metronomeRef.current.start();
          setMetronomeOn(metronomeRef.current.isRunning);
        } finally {
          setMetronomeBusy(false);
        }
      }
    } catch (error) {
      setMetronomeOn(false);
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
  // Text mirrors while typing, so "4." / "" are not coerced to 4 / 0.
  const [loopStartText, setLoopStartText] = useState<string | null>(null);
  const [loopEndText, setLoopEndText] = useState<string | null>(null);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [rate, setRate] = useState(1);
  const [beatPersisted, setBeatPersisted] = useState(false);
  // J3 private beat: encryption mirrors the stored record; lockReason
  // is set when a saved encrypted beat could not be decrypted (locked
  // placeholder — name/waveform/playback withheld, Remove still works).
  const [beatEncryption, setBeatEncryption] = useState<"private" | undefined>(
    undefined,
  );
  const [beatLockReason, setBeatLockReason] = useState<
    "locked" | "damaged" | "wrong-passphrase-or-tampered" | null
  >(null);
  const [encryptingBeat, setEncryptingBeat] = useState(false);
  // Refs for the lock handler + unlock-retry, which run outside the
  // render that set the state above.
  const beatPresentRef = useRef(false);
  const beatPersistedRef = useRef(false);
  useEffect(() => {
    beatPersistedRef.current = beatPersisted;
  }, [beatPersisted]);
  const beatLockReasonRef = useRef<typeof beatLockReason>(null);
  const setBeatLock = (
    reason: "locked" | "damaged" | "wrong-passphrase-or-tampered" | null,
  ) => {
    beatLockReasonRef.current = reason;
    setBeatLockReason(reason);
  };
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
        onError: (error) => {
          setBeatPlaying(false);
          setError(error.message);
        },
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
    setLoopStart(0);
    setLoopEnd(0);
    setLoopStartText(null);
    setLoopEndText(null);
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
    } catch (decodeError) {
      // Playback may still work via the media element even when
      // decodeAudioData cannot handle the codec. A too-large file
      // gets its specific reason; if the format itself is
      // unsupported the player's onError says so separately.
      const message =
        decodeError instanceof Error ? decodeError.message : "";
      return {
        warning: message.includes("too large")
          ? message
          : "Waveform unavailable for this file — playback may still work.",
        durationMs: 0,
      };
    }
  };

  const importBeat = async (file: File) => {
    setError(null);
    // Private + locked: refuse the import outright (the button is
    // disabled too; this is the live fail-closed check). Saving would
    // either persist plaintext or fail — neither is acceptable, and
    // playing an unsaved beat into a locked document helps no one.
    if (privateTakes && !privateTakes.passphraseFor(documentId)) {
      setError(
        "Unlock this private document to import a beat — it is encrypted with the document's passphrase. Nothing was imported or saved.",
      );
      return;
    }
    const generation = ++beatGenerationRef.current;
    try {
      const { warning: decodeWarning, durationMs } =
        await loadBeatBlob(file, file.name, generation);
      if (beatGenerationRef.current !== generation) return;
      beatPresentRef.current = true;
      setBeatLock(null);
      // Persist (replacing any previous beat for this document) so the
      // beat is restored next session. A save failure never blocks
      // play. Private document: encrypted save or nothing (J3).
      // Private-but-not-wired (recordDisabledReason, no access): play
      // only — never persist a private song's beat in plaintext.
      if (!privateTakes && recordDisabledReason) {
        setBeatPersisted(false);
        setBeatEncryption(undefined);
        setError(
          "This beat will play now but was not saved: encrypted storage is not wired up for this private document, so saving would store it unencrypted.",
        );
        return;
      }
      try {
        const saved = await getBeatStore().save(
          documentId,
          file,
          { name: file.name, durationMs },
          privateTakes,
        );
        if (beatGenerationRef.current === generation) {
          setBeatPersisted(getBeatStore().persistent);
          setBeatEncryption(saved.encryption);
        }
        if (decodeWarning) setError(decodeWarning);
      } catch (saveError) {
        if (beatGenerationRef.current === generation) {
          setBeatPersisted(false);
          setBeatEncryption(undefined);
        }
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
    beatPresentRef.current = false;
    setBeatName("");
    setBeatTime(0);
    setBeatDuration(0);
    setBeatPlaying(false);
    setPeaks([]);
    setLoopEnabled(false);
    setBeatPersisted(false);
    setBeatEncryption(undefined);
    setBeatLock(null);
    try {
      // Works while locked, damaged records included.
      await getBeatStore().remove(documentId);
    } catch (error) {
      if (beatGenerationRef.current === generation) {
        setError(
          error instanceof Error ? error.message : "Could not remove the saved beat.",
        );
      }
    }
  };

  /** Encrypt a legacy plaintext beat in place (private context only). */
  const encryptLegacyBeat = async () => {
    if (!privateTakes) return;
    setError(null);
    setEncryptingBeat(true);
    try {
      const outcome = await getBeatStore().encryptBeat(documentId, privateTakes);
      if (outcome.status === "absent") {
        setError("That beat could not be found in storage.");
      } else {
        setBeatEncryption("private");
        setExportStatus("Encrypted the saved beat.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not encrypt that beat.");
    } finally {
      setEncryptingBeat(false);
    }
  };

  // Restore this document's persisted beat on mount / document change,
  // and again after an unlock when the saved beat placeholdered as
  // locked (unlock-retry effect below). Encrypted beats decrypt only
  // while the session passphrase is live; locked/damaged/wrong-
  // passphrase placeholders withhold name, waveform and playback.
  const restoreBeat = async (generation: number) => {
    try {
      const found = await getBeatStore().load(documentId, privateTakes);
      if (beatGenerationRef.current !== generation) return;
      if (!found) {
        beatPresentRef.current = false;
        setBeatPersisted(false);
        setBeatEncryption(undefined);
        setBeatLock(null);
        return;
      }
      beatPresentRef.current = true;
      setBeatPersisted(getBeatStore().persistent);
      setBeatEncryption(found.beat.encryption);
      if (found.beat.locked) {
        setBeatLock(found.beat.lockReason ?? "locked");
        return;
      }
      setBeatLock(null);
      const { warning: decodeWarning } =
        await loadBeatBlob(found.blob, found.beat.name, generation);
      if (beatGenerationRef.current !== generation) return;
      if (decodeWarning) setError(decodeWarning);
    } catch {
      if (beatGenerationRef.current === generation) {
        setError("Could not restore the saved beat for this document.");
      }
    }
  };
  const restoreBeatRef = useRef(restoreBeat);
  restoreBeatRef.current = restoreBeat;

  useEffect(() => {
    const generation = ++beatGenerationRef.current;
    beatPlayerRef.current?.clear();
    beatPresentRef.current = false;
    setBeatName("");
    setBeatTime(0);
    setBeatDuration(0);
    setBeatPlaying(false);
    setPeaks([]);
    setLoopEnabled(false);
    setBeatPersisted(false);
    setBeatEncryption(undefined);
    setBeatLock(null);
    void restoreBeatRef.current(generation);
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
    // Numeric A/B fields must not silently swap endpoints the way a
    // waveform selection would: B before A is a typing mistake.
    const range =
      Number.isFinite(start) && Number.isFinite(end) && end - start >= 0.05
        ? normalizeLoop(start, end, beatDuration)
        : null;
    if (!range) {
      setError("Loop end (B) must be at least a moment after loop start (A).");
      const current = player.loop;
      if (current) {
        // Keep the previous loop running; revert the fields to it.
        setLoopStart(current.start);
        setLoopEnd(current.end);
        setLoopEnabled(true);
      } else {
        setLoopEnabled(false);
      }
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

  // Keyboard equivalent of tapping the waveform: arrows jump 5
  // seconds, Home/End go to the start/end of the beat.
  const seekFromCanvasKeys = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    if (beatDuration <= 0) return;
    const target =
      event.key === "ArrowRight" ? beatTime + 5
      : event.key === "ArrowLeft" ? beatTime - 5
      : event.key === "Home" ? 0
      : event.key === "End" ? beatDuration
      : null;
    if (target === null) return;
    event.preventDefault();
    getBeatPlayer().seek(Math.min(beatDuration, Math.max(0, target)));
  };

  // --------------------------------------------------------------- recorder
  const recorderRef = useRef<VoiceRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordBusy, setRecordBusy] = useState<"starting" | "saving" | null>(null);
  const [recordStatus, setRecordStatus] = useState<string | null>(null);
  const [recordElapsedMs, setRecordElapsedMs] = useState(0);
  const [recordLevel, setRecordLevel] = useState(0);
  const [takes, setTakes] = useState<VoiceTake[]>([]);
  const [onlyThisSection, setOnlyThisSection] = useState(false);
  const [playingTakeId, setPlayingTakeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingTakeId, setRenamingTakeId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [exportingTakeId, setExportingTakeId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  // H1 private takes: unlocked mirrors the live session passphrase;
  // confirmExportId arms the decrypt-export confirm tap; the access
  // object is read through a ref so callbacks never act on a stale
  // document's access after a switch.
  const [privateUnlocked, setPrivateUnlocked] = useState<boolean>(() =>
    privateTakes ? Boolean(privateTakes.passphraseFor(documentId)) : false,
  );
  const [confirmExportId, setConfirmExportId] = useState<string | null>(null);
  const [encryptingTakeId, setEncryptingTakeId] = useState<string | null>(null);
  const privateTakesRef = useRef(privateTakes);
  useEffect(() => {
    privateTakesRef.current = privateTakes;
    // Sync with the session on every coordinator render that hands us
    // access (unlock happens outside the strip).
    setPrivateUnlocked(
      privateTakes ? Boolean(privateTakes.passphraseFor(documentId)) : false,
    );
  }, [privateTakes, documentId]);
  const privateLockedReason = privateTakes && !privateUnlocked
    ? "Recording is off while this private document is locked. Unlock it to record — takes are encrypted with its passphrase."
    : undefined;
  const effectiveRecordDisabledReason =
    recordDisabledReason ?? privateLockedReason;
  const takeAudioRef = useRef<HTMLAudioElement | null>(null);
  const takeUrlRef = useRef<string | null>(null);
  // Context captured when Record is tapped: if the user switches
  // document/section mid-take, the take still pins where it started.
  const recordingContextRef = useRef<{
    documentId: string;
    sectionId: string | null;
    sectionLabel?: string;
    bpm: number;
    key?: string;
    timeSignature: string;
    /** Encrypted-take access captured at Record tap (H1), if private. */
    privateTakes?: PrivateTakeAccess;
  } | null>(null);
  const documentIdRef = useRef(documentId);
  useEffect(() => {
    documentIdRef.current = documentId;
  }, [documentId]);

  const takesGenerationRef = useRef(0);
  const refreshTakes = useCallback(async () => {
    const generation = ++takesGenerationRef.current;
    try {
      const list = await getTakeStore().list(
        { documentId },
        privateTakesRef.current,
      );
      // A slow list for a previous document must not overwrite this one.
      if (takesGenerationRef.current === generation) setTakes(list);
    } catch (err) {
      if (takesGenerationRef.current === generation) {
        setError(err instanceof Error ? err.message : "Could not load takes.");
      }
    }
  }, [documentId]);
  const refreshTakesRef = useRef(refreshTakes);
  useEffect(() => {
    refreshTakesRef.current = refreshTakes;
  }, [refreshTakes]);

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

  /** Save a finished/interrupted take against its captured context. */
  const saveRecordedTake = useCallback(
    async (
      result: { blob: Blob; durationMs: number },
      note?: string,
    ): Promise<void> => {
      const context = recordingContextRef.current;
      recordingContextRef.current = null;
      if (!context) return;
      const existing = await getTakeStore().list(
        { documentId: context.documentId },
        context.privateTakes,
      );
      const sectionNames = existing
        .filter((take) => take.sectionId === context.sectionId)
        .map((take) => take.name);
      const input = {
        documentId: context.documentId,
        sectionId: context.sectionId,
        name: nextTakeName(sectionNames, context.sectionLabel ?? "Take"),
        durationMs: result.durationMs,
        bpm: context.bpm,
        key: context.key,
        timeSignature: context.timeSignature,
      };
      // Private document: encrypted save or nothing. If the document
      // locked mid-take this throws LOCKED and the plaintext blob is
      // dropped with the error shown — never saved unencrypted.
      context.privateTakes?.touch?.(context.documentId);
      const saved = context.privateTakes
        ? await getTakeStore().saveEncrypted(result.blob, input, context.privateTakes)
        : await getTakeStore().save(result.blob, input);
      if (note) setRecordStatus(`${note} Saved as ${saved.name}.`);
      if (documentIdRef.current === context.documentId) {
        await refreshTakesRef.current();
      }
    },
    [],
  );

  const getRecorder = useCallback((): VoiceRecorder => {
    if (!recorderRef.current) {
      recorderRef.current = new VoiceRecorder({
        onError: (error) => {
          // Async recorder failure: never leave the UI "recording".
          recordingContextRef.current = null;
          setRecording(false);
          setRecordBusy(null);
          setRecordLevel(0);
          setError(error.message);
        },
        onInterrupted: (result) => {
          setRecording(false);
          setRecordLevel(0);
          void saveRecordedTake(
            result,
            "Mic was interrupted — partial take kept.",
          ).catch((err: unknown) => {
            setError(
              err instanceof Error ? err.message : "Could not save that take.",
            );
          });
        },
      });
    }
    return recorderRef.current;
  }, [saveRecordedTake]);

  const stopAndSaveRecording = useCallback(
    async (note?: string): Promise<void> => {
      const recorder = recorderRef.current;
      if (!recorder || recorder.state !== "recording") return;
      setRecordBusy("saving");
      setRecording(false);
      setRecordLevel(0);
      try {
        const result = await recorder.stop();
        await saveRecordedTake(result, note);
      } catch (err) {
        // If an interruption already consumed the context, that path
        // saved (or reported) the take; do not double-report.
        if (recordingContextRef.current) {
          recordingContextRef.current = null;
          setError(err instanceof Error ? err.message : "Recording failed.");
        }
      } finally {
        setRecordBusy(null);
      }
    },
    [saveRecordedTake],
  );

  // Backgrounding mid-take: Android may cut the mic without notice,
  // so stop and save what exists instead of losing the whole take.
  useEffect(() => {
    if (!recording) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void stopAndSaveRecording("App went to background — take kept.");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [recording, stopAndSaveRecording]);

  const toggleRecording = async () => {
    if (recordBusy || effectiveRecordDisabledReason) return;
    setError(null);
    setRecordStatus(null);
    const recorder = getRecorder();
    if (recording) {
      await stopAndSaveRecording();
      return;
    }
    // Live fail-closed check (state can lag an auto-lock): a private
    // document records only while its session passphrase is present.
    if (privateTakes && !privateTakes.passphraseFor(documentId)) {
      setPrivateUnlocked(false);
      setError(
        privateLockedReason ??
          "Recording is off while this private document is locked. Unlock it to record — takes are encrypted with its passphrase.",
      );
      return;
    }
    privateTakes?.touch?.(documentId);
    recordingContextRef.current = {
      documentId,
      sectionId: activeSectionId,
      sectionLabel: activeSectionLabel,
      bpm,
      key: musicalKey || undefined,
      timeSignature: timeSignatureText,
      privateTakes,
    };
    setRecordBusy("starting");
    try {
      // Mic permission is requested here and nowhere earlier.
      await recorder.start();
      setRecordElapsedMs(0);
      setRecording(true);
    } catch (err) {
      recordingContextRef.current = null;
      setError(err instanceof Error ? err.message : "Could not start recording.");
    } finally {
      setRecordBusy(null);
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
      // Encrypted takes decrypt in memory only while unlocked; a
      // locked tap surfaces the LOCKED message, never ciphertext.
      const found = await getTakeStore().get(take.id, privateTakesRef.current);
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
      audio.onerror = () => {
        stopTakePlayback();
        setError("That take could not be played — its audio may be corrupt.");
      };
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
    // Decrypted export is an explicit two-tap action: the file that
    // leaves VersoPad is readable by anyone, unlike the stored take.
    if (exportNeedsDecryptConfirm(take) && confirmExportId !== take.id) {
      setConfirmExportId(take.id);
      setExportStatus(
        "Exporting a private take creates an unencrypted audio file anyone can play. Tap Export again to confirm.",
      );
      return;
    }
    setConfirmExportId(null);
    setExportStatus(null);
    setExportingTakeId(take.id);
    try {
      const found = await getTakeStore().get(take.id, privateTakesRef.current);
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
    try {
      await getTakeStore().delete(take.id);
      await refreshTakes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that take.");
    }
  };

  const saveRename = async (take: VoiceTake) => {
    try {
      const renamed = await getTakeStore().rename(
        take.id,
        renameText,
        privateTakesRef.current,
      );
      setRenamingTakeId(null);
      if (!renamed) {
        setError("That take could not be found in storage.");
      }
      await refreshTakes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rename that take.");
    }
  };

  /** Encrypt a legacy plaintext take in place (private context only). */
  const encryptLegacyTake = async (take: VoiceTake) => {
    const access = privateTakesRef.current;
    if (!access) return;
    setError(null);
    setEncryptingTakeId(take.id);
    try {
      const outcome = await getTakeStore().encryptTake(take.id, access);
      if (!outcome) {
        setError("That take could not be found in storage.");
      } else if (outcome.converted) {
        setExportStatus(`Encrypted ${outcome.take.name}.`);
      }
      await refreshTakes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not encrypt that take.");
    } finally {
      setEncryptingTakeId(null);
    }
  };

  // Unlock after a locked placeholder: restore (decrypt) the saved
  // beat now that the session passphrase is live again.
  useEffect(() => {
    if (!privateUnlocked || beatLockReasonRef.current !== "locked") return;
    const generation = ++beatGenerationRef.current;
    void restoreBeatRef.current(generation);
  }, [privateUnlocked]);

  // Lock (manual/auto/background): drop cached take keys, stop any
  // decrypted playback and revoke its URL, and re-list so names fall
  // back to locked placeholders. The beat gets the same treatment
  // (J3): playback stops, the player unloads (revoking its object
  // URL), and name/waveform fall back to the locked placeholder —
  // decrypted beat audio must not keep playing past a lock. The
  // stores also refuse every encrypted operation while locked, so a
  // missed event still fails closed on the next tap.
  const hasPrivateTakes = Boolean(privateTakes);
  useEffect(() => {
    if (!hasPrivateTakes) return;
    const access = privateTakesRef.current;
    const unsubscribe = access?.subscribeLock?.((lockedId) => {
      if (lockedId !== documentId) return;
      takeKeyVault.lock(documentId);
      stopTakePlayback();
      if (beatPresentRef.current) {
        beatGenerationRef.current += 1;
        beatPlayerRef.current?.clear();
        setBeatName("");
        setBeatTime(0);
        setBeatDuration(0);
        setBeatPlaying(false);
        setPeaks([]);
        setLoopEnabled(false);
        // Only a saved beat placeholders as locked; an unsaved
        // session beat is simply gone, like the decrypted takes.
        if (beatPersistedRef.current) {
          setBeatLock("locked");
        } else {
          beatPresentRef.current = false;
          setBeatEncryption(undefined);
          setBeatLock(null);
        }
      }
      setPrivateUnlocked(false);
      setConfirmExportId(null);
      setRenamingTakeId(null);
      void refreshTakesRef.current();
    });
    return () => {
      unsubscribe?.();
      // Unmount / document switch: keys do not outlive the strip.
      takeKeyVault.lock(documentId);
    };
  }, [documentId, hasPrivateTakes, stopTakePlayback]);

  // Switching documents stops take playback and clears per-take UI
  // state that referred to the previous document's takes.
  useEffect(() => {
    stopTakePlayback();
    setConfirmDeleteId(null);
    setConfirmExportId(null);
    setRenamingTakeId(null);
    setExportStatus(null);
  }, [documentId, stopTakePlayback]);

  // ---------------------------------------------------------------- cleanup
  useEffect(() => {
    return () => {
      metronomeRef.current?.stop();
      void metronomeRef.current?.dispose();
      beatPlayerRef.current?.dispose();
      recorderRef.current?.cancel();
      if (takeAudioRef.current) {
        takeAudioRef.current.onended = null;
        takeAudioRef.current.onerror = null;
        takeAudioRef.current.pause();
      }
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
    <section className="vp-perf" aria-label={voiceNotes ? "Voice notes" : "Performance"}>
      <style>{STRIP_CSS}</style>

      <div className="vp-perf__row">
        <span className="vp-perf__title">{voiceNotes ? "Voice notes" : "Performance"}</span>
        {!voiceNotes && (<>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-key">Key (home notes)</label>
          <select
            id="vp-perf-key" aria-describedby="vp-perf-key-hint"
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
          <label className="vp-perf__label" htmlFor="vp-perf-ts">Time signature (beats per bar)</label>
          <select
            id="vp-perf-ts" aria-describedby="vp-perf-ts-hint"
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
        </>)}
      </div>

      {!voiceNotes && (
        <p className="vp-perf__hint">
          <span id="vp-perf-key-hint">
            Key is the home set of notes the song keeps coming back to
            {musicalKey ? ` — this one is set to ${musicalKey}` : " — none is set yet"};
            match it to your beat so melodies sit right.
          </span>{" "}
          <span id="vp-perf-ts-hint">
            Time signature {timeSignatureText} means {timeSignature.numerator}{" "}
            beats in every bar (one repeating group of beats).
          </span>
        </p>
      )}

      {error && (
        <div className="vp-perf__error" role="alert">
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="vp-perf__btn" aria-label="Dismiss error message" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {!voiceNotes && (<>
      {/* Metronome */}
      <h3 className="vp-perf__heading">Metronome — a steady click to keep time</h3>
      <p className="vp-perf__hint" id="vp-perf-bpm-hint">
        BPM means beats per minute: a higher number is faster. At {bpm} BPM
        each beat lasts about {(60 / bpm).toFixed(2)} seconds. Tap tempo in
        time with your beat to set it by feel, and tap a beat dot to make
        that beat louder (an accent).
      </p>
      <div className="vp-perf__row" role="group" aria-label="Metronome">
        <button
          type="button"
          className={`vp-perf__btn${metronomeOn ? "" : " vp-perf__btn--primary"}`}
          aria-pressed={metronomeOn}
          aria-label={metronomeOn ? "Stop click (metronome)" : "Start click (metronome)"}
          disabled={metronomeBusy}
          onClick={() => void toggleMetronome()}
        >
          {metronomeBusy ? "Starting…" : metronomeOn ? "Stop click" : "Start click"}
        </button>
        <button type="button" className="vp-perf__btn" aria-label="Tap tempo — tap in time with your beat to set the BPM" onClick={tapTempo}>
          Tap tempo
        </button>
        <span className="vp-perf__group">
          <button
            type="button" className="vp-perf__btn" aria-label="Decrease BPM (slower)"
            onClick={() => { setBpmText(null); patchMetadata({ bpm: clampBpm(bpm - 1) }); }}
          >−</button>
          <input
            className="vp-perf__num" type="number" aria-label="Beats per minute (BPM, higher is faster)" aria-describedby="vp-perf-bpm-hint"
            min={MIN_BPM} max={MAX_BPM} value={bpmText ?? String(bpm)}
            onChange={(event) => {
              const text = event.target.value;
              setBpmText(text);
              const value = Number(text);
              if (text.trim() && Number.isFinite(value) && value >= MIN_BPM && value <= MAX_BPM) {
                patchMetadata({ bpm: Math.round(value) });
              }
            }}
            onBlur={() => {
              if (bpmText !== null && bpmText.trim()) {
                patchMetadata({ bpm: clampBpm(Number(bpmText)) });
              }
              setBpmText(null);
            }}
          />
          <button
            type="button" className="vp-perf__btn" aria-label="Increase BPM (faster)"
            onClick={() => { setBpmText(null); patchMetadata({ bpm: clampBpm(bpm + 1) }); }}
          >+</button>
          <span className="vp-perf__label">BPM (beats per minute)</span>
        </span>
        <input
          className="vp-perf__slider" type="range" aria-label="BPM slider (tempo, higher is faster)" aria-describedby="vp-perf-bpm-hint"
          min={40} max={240} value={Math.min(240, Math.max(40, bpm))}
          onChange={(event) => { setBpmText(null); patchMetadata({ bpm: clampBpm(Number(event.target.value)) }); }}
        />
        <span className="vp-perf__beats" role="group" aria-label="Accent pattern, tap a beat to toggle its accent">
          {accentPattern.map((accent, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Beat ${index + 1}${accent ? ", accented (louder)" : ", not accented"} — tap to toggle accent`}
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

      <div className="vp-perf__row" role="group" aria-label="Count-in, subdivisions and line follow">
        <button
          type="button" className="vp-perf__btn" aria-pressed={countIn}
          aria-label="Count-in: one bar of clicks before the line starts"
          onClick={() => setCountIn((value) => !value)}
        >
          Count-in
        </button>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-subdivision">
            Subdivision (extra clicks between beats)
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
          <span id="vp-perf-swing-hint" className="vp-perf__hint">
            Swing leans the in-between clicks late for a looser groove;
            it applies to 8th and 16th subdivisions.
          </span>
        </span>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-bars-per-line">
            Bars/line (bars for each lyric line)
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
        <span aria-live="polite" aria-atomic="true" style={{ fontWeight: 600, minWidth: 110 }}>
          {countingIn && metronomeOn
            ? `Count-in ${countInBeat}/${timeSignature.numerator}`
            : linePosition && linePosition.lineIndex >= 0
              ? `Line ${linePosition.lineIndex + 1}`
              : "Line —"}
        </span>
      </div>

      <p className="vp-perf__hint">
        Count-in gives you one bar of clicks to get ready. Subdivision adds
        smaller clicks between beats (8ths = 2 per beat, 16ths = 4,
        triplets = 3). Bars/line tells the line counter how many bars each
        lyric line takes.
      </p>

      {/* Beat player */}
      <h3 className="vp-perf__heading">Beat — your backing track</h3>
      <p className="vp-perf__hint">
        Import a beat file to play along with your words. Loop section
        repeats the part between loop start A and loop end B so you can
        practise one section; speed slows it down or speeds it up without
        changing the file.
      </p>
      <div className="vp-perf__row" role="group" aria-label="Beat player">
        <input
          ref={fileInputRef}
          className="vp-perf__hidden"
          type="file"
          accept="audio/*"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importBeat(file);
            event.target.value = "";
          }}
        />
        <button
          type="button" className="vp-perf__btn"
          disabled={Boolean(privateTakes) && !privateUnlocked}
          onClick={() => fileInputRef.current?.click()}
        >
          {beatName || beatLockReason ? "Replace beat" : "Import beat"}
        </button>
        <span className="vp-perf__muted" style={{ flex: 1, minWidth: 120 }}>
          {beatName ||
            (beatLockReason === "locked"
              ? "Private beat saved — unlock this document to play it."
              : beatLockReason === "damaged"
                ? "Saved beat is damaged and cannot be unlocked. Remove it or import a replacement."
                : beatLockReason === "wrong-passphrase-or-tampered"
                  ? "Saved beat could not be unlocked — wrong passphrase, or it was altered. Remove it or import a replacement."
                  : privateTakes && !privateUnlocked
                    ? "No beat loaded. Unlock to import one — it is encrypted with this document's passphrase."
                    : "No beat loaded")}
          {beatName && beatPersisted ? (
            <>{" "}<span className="vp-perf__badge">Saved for this document</span></>
          ) : null}
          {beatName && beatEncryption === "private" ? (
            <>{" "}<span className="vp-perf__badge">Encrypted</span></>
          ) : null}
          {beatName && privateTakes && beatEncryption !== "private" ? (
            <>{" "}<span className="vp-perf__badge">Not encrypted</span></>
          ) : null}
        </span>
        {beatName && privateTakes && beatEncryption !== "private" && (
          <button
            type="button" className="vp-perf__btn" disabled={encryptingBeat}
            onClick={() => void encryptLegacyBeat()}
          >
            {encryptingBeat ? "Encrypting…" : "Encrypt beat"}
          </button>
        )}
        <button
          type="button" className="vp-perf__btn"
          disabled={!beatName && !beatLockReason}
          onClick={() => void removeBeat()}
        >
          Remove beat
        </button>
        <button
          type="button" className="vp-perf__btn" disabled={!beatName}
          aria-pressed={beatPlaying}
          aria-label={beatPlaying ? "Pause beat" : "Play beat"}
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
          aria-label="Stop beat"
          onClick={() => getBeatPlayer().stop()}
        >
          Stop
        </button>
        <span>
          Position {formatTime(beatTime)} / {formatTime(beatDuration)}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="vp-perf__canvas"
        role={beatName ? "button" : "img"}
        tabIndex={beatName ? 0 : -1}
        aria-label={beatName ? `Waveform (picture of the sound) of ${beatName}. Tap to jump to that part, or use the arrow keys to jump 5 seconds.` : "Beat waveform (picture of the sound) — import a beat to use it"}
        onClick={seekFromCanvas}
        onKeyDown={seekFromCanvasKeys}
      />

      <div className="vp-perf__row" role="group" aria-label="Beat loop and speed">
        <button
          type="button" className="vp-perf__btn" disabled={!beatName}
          aria-pressed={loopEnabled}
          aria-label="Loop section — repeat the part between loop start A and loop end B"
          onClick={() => applyLoop(loopStart, loopEnd, !loopEnabled)}
        >
          Loop section
        </button>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-loop-a">Loop start A (seconds)</label>
          <input
            id="vp-perf-loop-a" className="vp-perf__num vp-perf__num--time"
            type="number" min={0} step={0.1} value={loopStartText ?? String(loopStart)}
            onChange={(event) => {
              const text = event.target.value;
              setLoopStartText(text);
              const value = Number(text);
              if (text.trim() && Number.isFinite(value)) {
                setLoopStart(value);
                if (loopEnabled) applyLoop(value, loopEnd, true);
              }
            }}
            onBlur={() => setLoopStartText(null)}
          />
          <button type="button" className="vp-perf__btn" disabled={!beatName}
            aria-label="Set A here — loop start at the current beat position"
            onClick={() => {
              const value = Math.round(beatTime * 10) / 10;
              setLoopStartText(null);
              setLoopStart(value);
              if (loopEnabled) applyLoop(value, loopEnd, true);
            }}>
            Set A here
          </button>
        </span>
        <span className="vp-perf__group">
          <label className="vp-perf__label" htmlFor="vp-perf-loop-b">Loop end B (seconds)</label>
          <input
            id="vp-perf-loop-b" className="vp-perf__num vp-perf__num--time"
            type="number" min={0} step={0.1} value={loopEndText ?? String(loopEnd)}
            onChange={(event) => {
              const text = event.target.value;
              setLoopEndText(text);
              const value = Number(text);
              if (text.trim() && Number.isFinite(value)) {
                setLoopEnd(value);
                if (loopEnabled) applyLoop(loopStart, value, true);
              }
            }}
            onBlur={() => setLoopEndText(null)}
          />
          <button type="button" className="vp-perf__btn" disabled={!beatName}
            aria-label="Set B here — loop end at the current beat position"
            onClick={() => {
              const value = Math.round(beatTime * 10) / 10;
              setLoopEndText(null);
              setLoopEnd(value);
              if (loopEnabled) applyLoop(loopStart, value, true);
            }}>
            Set B here
          </button>
        </span>
        <span className="vp-perf__group" style={{ flex: 1, minWidth: 160 }}>
          <label className="vp-perf__label" htmlFor="vp-perf-rate">
            Beat speed {rate.toFixed(2)}× (1.00× is normal)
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

      </>)}

      {/* Recorder + takes */}
      <h3 className="vp-perf__heading">
        {voiceNotes ? "Your voice notes" : "Takes — your recorded tries"}
      </h3>
      <p className="vp-perf__hint">
        {voiceNotes
          ? "Record a spoken note and it stays pinned to this section, ready to play back, rename, export, or delete below."
          : "Record a take (one recorded try at performing) and it stays pinned to this section with its tempo and key, ready to play back, rename, export, or delete below."}
      </p>
      <div className="vp-perf__row" role="group" aria-label="Voice recorder">
        <button
          type="button"
          className={`vp-perf__btn vp-perf__btn--record${recording ? " vp-perf__btn--recording" : ""}`}
          aria-pressed={recording}
          disabled={recordBusy !== null || Boolean(effectiveRecordDisabledReason)}
          onClick={() => void toggleRecording()}
        >
          {recordBusy === "starting"
            ? "Starting mic…"
            : recordBusy === "saving"
              ? voiceNotes ? "Saving note…" : "Saving take…"
              : recording
                ? voiceNotes ? "Stop & save note" : "Stop & save take"
                : voiceNotes ? "● Record voice note" : "● Record take"}
        </button>
        {recording ? (
          <>
            <span>Recording {formatDurationMs(recordElapsedMs)}</span>
            <span className="vp-perf__level" aria-hidden="true">
              <span
                className="vp-perf__level-fill"
                style={{ display: "block", width: `${Math.round(recordLevel * 100)}%` }}
              />
            </span>
          </>
        ) : (
          <span className="vp-perf__muted">
            {effectiveRecordDisabledReason ??
              (voiceNotes
                ? `Pins to ${activeSectionLabel ?? (activeSectionId ? "the active section" : "this document")}`
                : `Pins to ${activeSectionLabel ?? (activeSectionId ? "the active section" : "this document")} · ${bpm} BPM · ${timeSignatureText}${musicalKey ? ` · ${musicalKey}` : ""}`) +
                (privateTakes
                  ? voiceNotes
                    ? " · Takes are encrypted with this document's passphrase"
                    : " · Takes and beat are encrypted with this document's passphrase"
                  : "")}
          </span>
        )}
        <button
          type="button" className="vp-perf__btn" aria-pressed={onlyThisSection}
          aria-label={voiceNotes ? "This section only — show only voice notes pinned to this section" : "This section only — show only takes pinned to this section"}
          onClick={() => setOnlyThisSection((value) => !value)}
        >
          This section only
        </button>
      </div>

      {recordStatus && (
        <p className="vp-perf__muted" style={{ margin: 0 }} aria-live="polite">
          {recordStatus}
        </p>
      )}

      {exportStatus && (
        <p className="vp-perf__muted" style={{ margin: 0 }} aria-live="polite">
          {exportStatus}
        </p>
      )}

      {!privateTakes && !recordDisabledReason && takes.length > 0 && (
        <p className="vp-perf__muted" style={{ margin: 0 }}>
          Takes are stored unencrypted on this device, like this document.
        </p>
      )}

      {visibleTakes.length === 0 ? (
        <p className="vp-perf__muted" style={{ margin: 0 }}>
          {onlyThisSection
            ? voiceNotes
              ? "No voice notes pinned to this section yet."
              : "No takes pinned to this section yet."
            : voiceNotes
              ? "No voice notes yet — record one against this section."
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
                aria-label={`${playingTakeId === take.id ? "Stop" : voiceNotes ? "Play note" : "Play take"} ${take.name}`}
                onClick={() => void playTake(take)}
              >
                {playingTakeId === take.id ? "Stop" : voiceNotes ? "Play note" : "Play take"}
              </button>
              {renamingTakeId === take.id ? (
                <span className="vp-perf__group">
                  <input
                    className="vp-perf__select vp-perf__rename"
                    aria-label={`New name for ${take.name}`}
                    value={renameText}
                    autoFocus
                    onChange={(event) => setRenameText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void saveRename(take);
                      if (event.key === "Escape") setRenamingTakeId(null);
                    }}
                  />
                  <button type="button" className="vp-perf__btn"
                    aria-label={`Save name for ${take.name}`}
                    onClick={() => void saveRename(take)}>
                    Save name
                  </button>
                  <button type="button" className="vp-perf__btn"
                    aria-label={`Cancel renaming ${take.name}`}
                    onClick={() => setRenamingTakeId(null)}>
                    Cancel
                  </button>
                </span>
              ) : (
                <>
                  <span style={{ fontWeight: 600 }}>{take.name}</span>
                  <button
                    type="button" className="vp-perf__btn"
                    aria-label={`Rename ${take.name}`}
                    disabled={Boolean(take.locked)}
                    onClick={() => {
                      setRenamingTakeId(take.id);
                      setRenameText(take.name);
                    }}
                  >
                    Rename
                  </button>
                </>
              )}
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
              {takeStorageLabel(take, Boolean(privateTakes)) && (
                <span className="vp-perf__badge">
                  {takeStorageLabel(take, Boolean(privateTakes))}
                </span>
              )}
              {privateTakes && take.encryption !== "private" && (
                <button
                  type="button" className="vp-perf__btn"
                  disabled={!privateUnlocked || encryptingTakeId !== null}
                  aria-label={`Encrypt ${take.name}`}
                  onClick={() => void encryptLegacyTake(take)}
                >
                  {encryptingTakeId === take.id ? "Encrypting…" : "Encrypt"}
                </button>
              )}
              <button
                type="button" className="vp-perf__btn" style={{ marginLeft: "auto" }}
                disabled={exportingTakeId !== null}
                aria-label={`Export or share ${take.name}`}
                onClick={() => void exportTakeHandler(take)}
              >
                {exportingTakeId === take.id
                  ? "Exporting…"
                  : confirmExportId === take.id
                    ? "Export decrypted?"
                    : "Export"}
              </button>
              <button
                type="button" className="vp-perf__btn"
                aria-label={`${confirmDeleteId === take.id ? "Confirm delete" : "Delete"} ${take.name}`}
                onClick={() => void deleteTake(take)}
              >
                {confirmDeleteId === take.id ? "Delete for sure?" : "Delete"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
