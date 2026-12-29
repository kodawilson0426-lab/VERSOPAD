# G2 — audio/music hardening + performance strip depth

Scope: `src/audio/**`, `src/components/PerformanceStrip.tsx`,
`tests/audio.test.ts`, this note. No version bump/commit (coordinator
integrates). Additive data compatibility only: no schema change, every
record written by 0.7.0 or earlier reads back unchanged; new APIs are
additive (`VoiceRecorder` options/deps, `BeatPlayer.onError`,
`TakeStore.rename`, strip `variant`/`recordDisabledReason` props).
No new dependencies, no external assets.

Baseline: `tests/audio.test.ts` 56/56. After: **94/94** (38 new
regression tests). `tsc --noEmit` clean at final check (intermittent
errors during the session were in other lanes' in-flight files —
`src/sync/webdav.ts`, `src/wordlab/lexicon.ts`,
`src/editor/decorations.ts`, `src/export/docx.ts` — each gone on
re-check; none in G2 files). Full suite run mid-session: 793/795,
the 2 failures in `tests/text.test.ts` (editor decorations, another
lane), none audio.

## Findings → fixes

### Mic capture (`recorder.ts`, rewritten state machine)
- **Friendly mic errors never fired**: `DOMException` is not
  `instanceof Error`, so permission-denied/no-device/busy all fell
  through raw. Names now read structurally; `AbortError`/
  `NotSupportedError` added.
- **Cancel during permission prompt poisoned the next take** when the
  prompt then rejected (stale discard flag). Flags reset on every
  exit; regression-tested.
- `cancel()` during an in-flight `stop()` was ignored (take saved
  anyway, e.g. after unmount). Now discards.
- `recorder.start()` throwing left state `recording` + mic stream +
  level-meter context leaked. All start/stop/cancel throw paths clean
  up and leave the recorder idle/reusable; a throwing track `stop()`
  no longer blocks releasing the others.
- Mid-take recorder error with no `stop()` pending left the UI
  believing it was recording forever. Now `onError` callback; strip
  clears recording state and shows the error.
- **Mic track ending mid-take** (unplug, OS revoke, another app,
  backgrounding cut): partial take is flushed and delivered via
  `onInterrupted`; strip saves it with a visible note. Empty
  interruption reports an error instead of saving silence.
- Late `ondataavailable` chunks from a previous session could splice
  into a new take; session guard added.
- Level meter: suspended context resumed (flat meter otherwise);
  half-built context closed on failure (browsers cap live contexts);
  level buffer reused instead of allocating per poll.
- Injectable deps (`getUserMedia`/`createRecorder`/`isTypeSupported`/
  `createAudioContext`) so every flow above is unit-tested in Node.
  Mic is still requested only on explicit Record tap.

### PerformanceStrip recorder flow
- Busy states (`Starting mic…`/`Saving take…`, button disabled):
  double-taps during start/stop no longer produce spurious
  "already in progress" errors.
- Recording context (document/section/label/BPM/key/time) captured
  at Record tap: switching document/section mid-take no longer pins
  the take to the wrong place.
- **Backgrounding mid-take** (`visibilitychange` → hidden) stops and
  saves the take with a note instead of losing it to an OS mic cut.
- Take naming collision after deletion ("Verse 1 3" twice) fixed via
  `nextTakeName` (highest suffix + 1, names fetched fresh at save).
- `refreshTakes` generation guard (slow list for a previous document
  can't overwrite the current one); delete/export failures surface
  instead of unhandled rejections; export buttons disable as a group
  (no concurrent share sheets); take playback stops on document
  switch; playback `error` event handled.

### Beat player (`beatPlayer.ts`)
- **Loop ending at track end never looped** (the default A=0,
  B=duration section): `ended` fired before the 40 ms watcher could
  wrap. `ended` now wraps + replays when a loop is enabled.
- Loop wrap preserves small overshoot (`start + overshoot`) so the
  loop keeps musical phase instead of drifting later each pass;
  large jumps (seek out of loop) restart at A. One existing test
  expectation updated (4 → 4.2) for this intentional change.
- No `error` handling existed: unsupported/corrupt files failed
  silently or with a misleading "playback still works" waveform
  warning. New `onError` with human `MediaError` messages (format
  guidance included); strip shows it. Clear-src errors stay silent.
- `loadBlob`: empty file rejected with previous track intact; new
  object URL created before revoking the old; loading pauses, stops
  the watcher and clears the old track's A-B loop (strip also resets
  loop fields on load, including when waveform decode fails).
- `play()` AbortError (interrupted by pause/load) swallowed as user
  intent; `NotSupportedError` mapped to the friendly format message.
- `setVolume(NaN)` ignored (assigning NaN throws in browsers);
  pre-metadata loop validation rejects negative ranges; `dispose()`
  reports stopped state and releases the decoder.

### Large files / waveform (`peaks.ts`)
- `decodePeaks` capped at `MAX_DECODE_BYTES` (64 MiB — covers a
  3-minute 24-bit WAV beat): bigger files still play via the
  streaming media element, waveform shows the specific reason.
  Blob-sourced bytes are no longer copied before `decodeAudioData`
  (halves peak memory); caller-owned ArrayBuffers still copied.
- `computePeaks` strides deterministically beyond 8192
  samples/bucket so a long decoded beat doesn't jank the scan
  (visual-only approximation, documented; small slices exact).
- NaN-safe waveform geometry/draw ratios.

### Persisted state corruption (`takes.ts`, `beatStore.ts`, `db.ts`)
- `sanitizeTakeRecord`/`sanitizeBeatRecord`: corrupt rows (missing
  id/document/blob, NaN fields, wrong types, wrong document) are
  dropped/normalized instead of crashing list/sort/restore; valid
  legacy records pass through unchanged; beat size taken from the
  blob, not the record. Corrupt rows remain deletable/removable.
- Writes await transaction commit (`idbWrite`), not just request
  success — a quota abort after a successful put no longer reports
  "saved". Take save gets the same friendly quota message as beats.
- DB `onclose` forgets the cached handle; `InvalidStateError` on
  transaction creation reopens once and retries.
- Empty take blobs rejected; NaN duration/BPM never stored.

### Metronome (`metronome.ts`, `music.ts`, `lineFollow.ts`)
- Concurrent `start()` (double-tap during `resume()`) created two
  timers/double clicks; starts now share one run, `stop()` cancels a
  pending start, strip toggle trusts `isRunning` + busy state.
- Closed context recreated; `interrupted` state resumed; a context
  that ends up closed errors honestly instead of running silently.
- NaN volume / lookahead / timer values clamped (setInterval NaN =
  busy loop); corrupt scheduler state (NaN beat/time/index) recovers
  instead of silencing the click forever; invalid meters normalized
  (`normalizeTimeSignature`); plan counts capped; NaN line-follow
  offset/index safe.
- Count-in clarity: count-in clicks keep their own pitch even on the
  accented beat (previously sounded like the real downbeat), and the
  strip readout shows `Count-in 2/4` instead of a bare ellipsis.
- Stop disconnects oscillators (onended may never fire for
  not-yet-started clicks); one failed click/display callback can't
  kill the scheduler.

### Take export (`exportTake.ts`)
- `canShare` throwing (some WebViews) now falls back to download
  instead of failing the export; empty take rejected friendly;
  download anchor/URL cleanup in `finally`; dot-only names
  (`.webm`) and emoji names produce safe filenames (code-point cap,
  no split surrogates); mime fallback `audio/webm`.

### Depth added (real + tested)
- **Take rename**: `TakeStore.rename` (memory + IndexedDB, blob/pin
  untouched, name sanitized/capped) + inline Rename UI in the strip
  (Enter/Escape, error surface). Additive: name field already existed.
- Count-in beat readout + distinct count-in pitch (above).
- BPM and loop A/B fields are text-mirrored while typing (clearing
  BPM no longer clamps to 30 mid-keystroke; `4.` no longer becomes
  `4`); loop B≤A is an honest error that keeps the previous loop
  running and reverts the fields, instead of silently swapping
  endpoints.

## Responsive layout (Jane: all Android phones/tablets/foldables)

Verified by layout arithmetic + CSS contract test (no device/browser
available to this lane — on-device confirmation still Jane's).
Strip content width ≈ viewport − screen padding − 24px strip padding
(20px ≤380px breakpoint). Every row and group wraps; no fixed width
exceeds ~212px (BPM group), so nothing can force horizontal scroll.

| Viewport | Result |
|---|---|
| 320×568 (small phone / folded cover / split pane) | Rows stack: title+key/time wrap; click/tap/BPM group (~212px) fits one line, slider + beat dots wrap below; swing/rate groups wrap internally (label above slider); loop A/B groups (~176px each) one per line; take rows wrap, rename input flexes. ≤380px breakpoint tightens padding/inputs/canvas. |
| 360×640 | Same stacking with fewer wraps; beat dots (44px) fit 7/line, 12/8 wraps to two lines. |
| 412×915 (Note10+ class) | Most rows single-line; sliders flex. |
| 800×1280 (tablet / unfolded) | Rows single-line; sliders capped 300px, canvas 72px — no absurd stretching. |
| 915×412 landscape | Wide rows like tablet; strip scrolls vertically with page, no fixed heights clip controls. |
| Font scale up to ~200% | Buttons/selects grow vertically (`min-height`, vertical padding, `overflow-wrap:anywhere`); labels/names wrap; selects capped `max-width:100%`. |

Touch targets: all buttons/selects/inputs/sliders ≥44px tall,
buttons ≥44px wide; beat dots are 44×44 targets with a 22px visual
dot (were 22px targets; buttons were 40px). Focus-visible outlines
added. Regression test asserts the CSS contract in rendered output.

## Coverage beyond songs (docTypes / milestones)

- New strip `variant="voice-notes"`: recorder + takes only (no
  metronome/beat/key/time/loop forced) for poem (stanza-pinned voice
  notes), journal, novel/screenplay/general where spoken notes make
  sense. Same take store, section pinning, rename, export, salvage
  and error honesty as songs. `onMetadataChange` never called in
  this variant, so existing wiring can pass through.
- **Coordinator wiring needed** (screens are outside G2 files): mount
  `variant="voice-notes"` for non-song docTypes where Jane wants it;
  do not force it where he doesn't.
- **Privacy gate**: take audio is stored unencrypted in IndexedDB.
  For private/encrypted documents pass `recordDisabledReason`
  (recording disabled with the reason shown; existing takes remain
  playable/exportable/deletable) until encrypted take storage exists.
  This applies to private journal entries in particular — voice
  notes must not silently bypass journal encryption.

## Reusable pattern: any mic/audio surface

For dictation, table reads, journal audio, or any future capture/
playback surface, reuse `VoiceRecorder`/`BeatPlayer` rather than
re-rolling, and keep these rules (each was a real bug above):

1. Permission only on an explicit tap; never on mount/import.
2. Explicit states (idle/starting/recording/stopping) + busy UI;
   extra taps during async transitions are ignored, not errors.
3. Read `DOMException` names structurally — never `instanceof Error`.
4. Every exit path (stop/cancel/error/interruption/unmount) releases
   tracks, timers, listeners, object URLs and AudioContexts.
5. Interruption/backgrounding salvages partial work and says so;
   it never silently discards or silently keeps recording.
6. Async failures update the UI state that claimed the operation was
   running — no forever-"recording"/forever-"playing" mirrors.
7. Capture context (document/section) at start; async completions
   must not land in whatever the user navigated to meanwhile.
8. Sanitize anything read back from storage; await transaction
   commit, not request success; quota errors in plain language.
9. Honest capability/privacy states: unsupported format, too-large
   file, and unencrypted storage are stated, not papered over.
10. ≥44px targets, wrapping layout, large-font growth — verify at
    320px and tablet/landscape, not only the reference phone.

## Residual device risks (Jane's Note10+ verdict still pending)

- Real WebView `MediaRecorder` mime support, mic grant flow, track
  `ended` behavior on backgrounding, and share-sheet export are
  fake-tested only; 0.7.0 test notes item 3 remains the real check.
- A long, highly-compressed beat under the 64 MiB cap (e.g. 45 min
  MP3) can still decode to very large PCM for the waveform; playback
  is unaffected. Duration-aware decode gating is future work if Jane
  imports long mixes.
- Background salvage relies on `visibilitychange` firing before the
  OS kills the WebView; a hard kill mid-take still loses that take
  (chunks are in memory until stop).
- Responsive verification is arithmetic + CSS contract, not rendered
  pixels; foldable posture/split-screen and 200% font scale should
  be eyeballed on device.
