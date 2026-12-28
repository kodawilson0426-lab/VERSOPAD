# S2 Music/audio (M3 + phase 2 audio depth) — lane report

Ownership honored: `src/audio/**`, `src/components/PerformanceStrip.tsx`,
`tests/audio.test.ts`, this file. No shared screens/bridge edited, no
commit. Original code throughout; no external assets, no new
dependencies (WebAudio / MediaRecorder / IndexedDB platform APIs only).

## Coordinator wiring

```tsx
import { PerformanceStrip } from "./components/PerformanceStrip";

<PerformanceStrip
  metadata={document.metadata}          // DocumentMetadata (contract v3)
  onMetadataChange={saveMetadata}       // receives full updated metadata
  documentId={document.id}
  activeSectionId={activeSection?.id ?? null}
  activeSectionLabel={activeSection?.label}  // optional, for take names/badges
  onExportTake={nativeShareTake}              // optional; see phase 2 below
/>
```

Controlled component: BPM/key/time signature live in `metadata`
(`bpm`, `key`, `timeSignature`); every edit (stepper, slider, tap tempo,
key/time selects) emits the full updated metadata object. Defaults when
unset: 90 BPM, no key, 4/4. The strip is self-styled from the existing
`--vp-*` design tokens (inline `<style>`, since `src/design/**` is not
S2-owned), so it drops into any screen without CSS changes.

## What was built

### Metronome — `src/audio/metronome.ts` + pure math in `music.ts`
- WebAudio click synth (accent 1760 Hz / beat 1174.66 Hz, 45 ms decay
  envelope), lookahead scheduler: 25 ms timer schedules up to 120 ms
  ahead on the AudioContext clock, so UI jank does not drift the click.
  Late-beat policy: beats >50 ms late after a stall are skipped, never
  burst-fired (`beatsDue` in `music.ts`).
- BPM 30–300 (`clampBpm`), time signatures numerator 1–16 over
  denominator 2/4/8/16 (`parseTimeSignature`; UI offers 12 common
  meters). BPM counts denominator-note beats (6/8 at 120 = 120
  eighth-note beats/min), documented in `music.ts`.
- Accent pattern: default downbeat, compound meters (6/8, 9/8, 12/8)
  accent every group of three; tap beat dots in the UI to toggle.
  BPM/meter/accent changes apply live from the next scheduled beat.
- Tap tempo (`TapTempoTracker`/`computeTapTempo`): median inter-tap
  interval, last 8 taps, resets after a >2 s gap.
- `onBeat` visual callback aligned to the audible click; `start()`
  creates/resumes the AudioContext lazily (autoplay-safe), `stop()`
  silences already-scheduled clicks, `dispose()` releases the context.

### Beat player — `src/audio/beatPlayer.ts`, peaks in `peaks.ts`
- Import via `<input type="file" accept="audio/*">`; playback through a
  media element + object URL (streaming decode, broad codec support).
- Waveform: original peak computation (`computePeaks`: per-bucket
  min/max/RMS across channels, transient-preserving) from
  `decodeAudioData`, canvas render with DPR scaling, progress coloring,
  loop-region shading, tap-to-seek (`drawWaveform`/`waveformBars`).
  If decode fails but the media element can play the codec, playback
  still works and the UI says the waveform is unavailable.
- A–B section loop (numeric A/B in seconds + Set A/Set B from playhead),
  enforced by a 40 ms watcher (timeupdate is too coarse); invalid
  ranges rejected with a message. Playback rate 0.5–1.5× in UI
  (API clamps 0.25–2×), pitch preservation requested where supported.

### Voice recorder + takes — `recorder.ts`, `takes.ts`
- `VoiceRecorder`: `getUserMedia` is requested **only** in `start()`,
  which the UI calls only from the Record tap — import/construct/render
  never prompt. Raw-ish capture (echo cancellation / noise suppression /
  AGC off), preferred mime `audio/webm;codecs=opus` → webm → mp4 → ogg,
  250 ms timeslice chunks, live RMS level meter (analyser, not routed
  to output — no feedback), friendly errors for denied/missing/busy
  mic, tracks always stopped on stop/cancel.
- Takes pinned to `documentId` + `sectionId` (null = whole document)
  with name, mime, size, duration, createdAt, and a bpm/key/time
  snapshot. Stored in IndexedDB (`versopad-audio` DB, `takes` store,
  indexes on documentId/sectionId/createdAt) behind the `TakeStore`
  interface (`save/list/get/delete`); `getTakeStore()` falls back to an
  in-memory store with identical semantics when IndexedDB is missing
  (`persistent: false`, honest). UI lists takes newest-first for the
  document, highlights the active section's, optional "This section
  only" filter, play/stop, two-tap delete confirm.

### Pure logic / Node safety
`music.ts` and `peaks.ts` are dependency- and browser-free. Every
browser shell guards its APIs and touches them lazily, so importing
`src/audio` or server-rendering `PerformanceStrip` in Node is safe
(both covered by tests).

## Tests

`tests/audio.test.ts` — 29 tests, all passing (`npx vitest run
tests/audio.test.ts`), plus `npx tsc --noEmit` clean:
- time-signature parse/format, BPM clamp, beat/bar durations, accent
  defaults (incl. compound), scheduler planning + lookahead horizon +
  late-beat skipping, tap tempo median/reset, peaks (mono/stereo/
  clamp/empty/more-buckets-than-samples), waveform bar geometry, loop
  normalization/wrap, rate clamp, time formatting;
- metronome against a fake AudioContext (accent pitch, clock times,
  visual callback, clean stop), beat player against a fake element
  (load/play/loop wrap/rate/stop/dispose), memory take store pinning/
  filtering/sorting/delete, recorder mime picking + Node guards,
  PerformanceStrip server-render smoke (metadata values, 6/8 → 6 beat
  dots, defaults).

Not verified on-device: real mic capture in the Capacitor WebView
(needs `RECORD_AUDIO` permission + WebView `getUserMedia` grant handling
in the native shell — coordinator/S8), IndexedDB persistence in the
WebView, and audible click timing. No test claims beyond the above.

## Phase 2 — audio depth (2026-12-28)

### Count-in, subdivisions, swing — `music.ts` + `metronome.ts`
- One click model: `ScheduledClick` extends `ScheduledBeat` with
  `subdivisionIndex`, `isSubdivision`, `countIn`. Beat indices run
  negative through the count-in bar (-4..-1 in 4/4, bar -1), so beat 0
  is always the real downbeat for the scheduler, dots and line-follow.
- Pure core: `subdivisionOffsets` (off/8ths/16ths/triplets), `planClicks`,
  `clicksDue` (lookahead + late-skip + proportional remap on a live
  subdivision change), `initialClickState`, `countInSeconds`.
  `planBeats`/`beatsDue` are unchanged for compatibility.
- Swing 0..1 (0 straight, 1 full triplet): 8th offbeat slides 1/2->2/3;
  odd 16ths slide onto the triplet grid (1/4->1/3, 3/4->5/6); triplets
  ignore swing. UI slider 0-100% in 5% steps, disabled for off/triplets.
- `Metronome` options/setters: `subdivision`, `swing`, `countIn`
  (API default off; strip toggle defaults on), `start(countInOverride?)`,
  `isCountingIn`. Count-in clicks use a distinct pitch (B5, accent still
  1760 Hz), subdivisions a quieter 880 Hz tick. `onBeat` now receives
  `ScheduledClick` (superset of the old shape) and fires for subdivision
  ticks too — filter on `isSubdivision`.

### Persisted beat — `beatStore.ts` + shared `db.ts`
- One beat per document in IndexedDB (`beats` store, keyPath
  `documentId`): import saves/replaces, mount/document-change restores
  (player + waveform + "Saved for this document" badge), Remove beat
  clears player and store. Generation guard stops a slow restore/decode
  overwriting a newer import/removal or another document's beat.
  Quota failures surface a plain message and playback still works.
- Schema coordination moved to `db.ts`: DB `versopad-audio` v2
  (v1 `takes` + v2 `beats`); `takes.ts` now opens through it, so the
  two stores can never fight over versions. Existing v1 takes migrate
  untouched. Memory fallback with identical semantics when IndexedDB is
  unavailable (`persistent: false`).
- `BeatPlayer.clear()` unloads a track and stays reusable.

### Take export/share — `exportTake.ts`
- `exportTake(take, blob, env?, {preferShare})`: Web Share sheet with a
  real `File` when `canShare({files})` passes, else browser download.
  User cancelling the sheet returns `{method:"cancelled"}` and never
  falls through to a download; other share failures fall back.
- `takeFileName`/`extensionForMime`/`buildTakeExport`: sanitized names
  ("Verse 1 2.webm", mp4->.m4a, length-capped, no double extensions).
- Strip: per-take Export button + status line. Coordinator can pass
  `onExportTake(audio, take)` to route through a native
  share/filesystem bridge instead of WebView download behaviour.

### Performance line-follow — `lineFollow.ts` (pure)
- `currentLineAt(elapsedSeconds, {bpm, barsPerLine, timeSignature,
  lineCount, startOffsetSeconds})` and `currentLineForBeat(beatIndex, ...)`
  return `{lineIndex (-1 = count-in/intro), lineProgress, barInLine,
  beatInBar, secondsIntoLine, secondsUntilNextLine, isComplete}`.
  Fractional barsPerLine works (0.5 = two lines/bar); helpers
  `lineDurationSeconds`, `lineStartSeconds`, `clampBarsPerLine`.
- Strip shows a live "Count-in… / Line N" readout with a Bars/line
  select (1/2, 1, 2, 4) driven by the metronome beat index. Highlighting
  the actual lyric line in the editor is coordinator wiring: feed
  `currentLineForBeat`/`currentLineAt` the same inputs.

### Phase 2 tests
`tests/audio.test.ts` now 53 tests (24 new), all passing, `tsc --noEmit`
clean: subdivision offsets/swing math, planClicks count-in timeline,
clicksDue horizon/swing/late-skip/remap, metronome count-in +
subdivision pitches against the fake AudioContext, beat-store
save/load/replace/remove/validation (memory semantics), export
share/cancelled/fallback/download-only/no-route + file naming,
line-follow elapsed/offset/fractional/compound/completion/beat-index,
strip phase-2 render. IndexedDB itself is not exercised in Node (no
fake-indexeddb dependency added); on-device verification still needed
for IDB persistence, share sheet and audible count-in in the WebView.

## Limits / later milestones
- Audio blobs live in IndexedDB (per contract); native file storage is
  a later milestone — `TakeStore`/`BeatStore`/`onExportTake` are the
  seams. Blob-URL download inside the Capacitor WebView may need the
  native route; the share sheet is preferred where available.
- No beat-to-metronome sync (beat and click run independently; line
  readout follows the click, `currentLineAt` covers beat-elapsed use);
  loop wrap precision is ~40 ms (watcher), fine for practice looping,
  not sample-accurate. Count-in is exactly 1 bar (API core supports
  more via `countInSeconds`/`initialClickState` bars parameter).
- Recording while the beat plays will capture bleed on speaker; use
  headphones (standard practice; no echo cancellation by design).
- Accent pattern, subdivision, swing, count-in and bars/line are
  session state, not persisted in metadata (contract metadata has no
  fields for them).
