# IB — Canvas wiring + privacy hole (2026-12-28)

Scope honored: `src/screens/CanvasScreen.tsx`,
`src/screens/canvasWiring.ts`, `src/native/bridge.ts`,
`tests/wiring-canvas.test.ts`, this note. Additive only; no commit,
push, or version bump. SyncPanel reset UI remains lane IC — this lane
only adds the typed bridge methods it will call.

## Shipped

1. **P0 G-Pr1 — private recording hole closed.** CanvasScreen now
   passes `recordDisabledReasonFor(isPrivate, docType)`
   (canvasWiring) to PerformanceStrip for every private document,
   all six docTypes, locked or unlocked, analysis opt-in or not.
   Copy is honest: takes are stored unencrypted on-device outside
   the document's/entry's encryption, and existing takes remain
   playable/exportable/deletable but are not encrypted either.
2. **G-D1 — voice notes for prose types.** New "Voice notes" tool
   tab + `tool:voice` palette command for novel/screenplay/
   journal/general mounting `variant="voice-notes"`; Perform tab
   and `tool:perform` remain song/poem only
   (`audioVariantForDocType`). A non-private journal records
   normally; a private journal gets the tab with recording disabled
   per (1), so pre-privatization notes stay manageable.
3. **Reader Mode entry from canvas.** Lazy `ReaderMode` chunk;
   "Read" toolbar pill, `reader` palette command (all docTypes),
   and "Open reader (locked)" on the locked screen. Input is built
   by `buildReaderInput`: non-private = current fields with stray
   private/crypto stripped; private+session-unlocked = plaintext
   only inside `unlockedContent`; private+locked = empty title,
   `{private:true}` metadata, no body — the reader renders its
   locked state with nothing stored to read. Real shared settings
   are passed (not defaults), opening section follows the active
   section, focus returns to the invoking control on exit, Android
   back exits the reader before Pure Focus/library, and Escape is
   left to the reader while it is open. If the entry locks while
   reading (manual/auto/background), the reader stays mounted and
   re-renders locked — plaintext does not stay on screen.
4. **G-D2 — slang seed in analysis + Flow.** `runAnalysis` sends
   `analysisOverrides(userOverrides)` (seed merged under taught
   pronunciations, user wins — same merge WordLab search uses), so
   slang lines stop reading "estimated" in canvas stats/flow.
   FlowView now receives `pronunciations={overrides}` (it
   seed-merges internally) and `strictness={strictness}`.
5. **G-D3 — daily/session goals wired.** BoardView and the Details
   GoalEditor receive `writingDays`/`dailyGoalWords`/
   `sessionGoalWords`/`sessionStartWords`. Daily/session goals are
   set in Details (blank clears, validated, saved with Save
   details). Persistence is per-document localStorage
   (`versopad.writingGoals.v1.<id>`), deliberately NOT document
   metadata: metadata is capped at 16,384 JSON chars and travels
   in exports/backups/sync, while sanitized history can reach
   3,660 days (~128 KB). Corrupt/malformed/throwing storage reads
   as empty goals; unknown fields drop on next save. History
   records net word deltas from editing only (typing/paste/
   insert/undo; day clamps at 0), debounced-persisted and flushed
   on unmount; adopt/restore/import/reorder reset the baseline
   without recording. Session baseline is the word count at first
   adopt of the canvas visit. **Private documents never persist
   goal history** (plaintext activity data outside the encryption):
   props are withheld, setters hidden with an explanatory note in
   Board + Details, any pre-privatization entry is deleted on
   private open and on make-private, and the total goal remains in
   metadata inside the encryption. Removing privacy starts goal
   history fresh (the deleted history is not restored).
6. **Phone fit (G-T1/G-P1, canvas side).** Tool tabs are
   44×44px minimum (was 38px height). The toolbar gained a measured
   scroll affordance: fade + chevron on whichever edge hides more
   tools (`toolbarScrollAffordance` over the real scroll box,
   updated on scroll/resize — covers ≤412px, split-screen, and
   large font without breakpoint guessing). Pointer-transparent
   and aria-hidden: a cue, not a fake control.
7. **Mic permission + bridge methods (G-H2, JS side).**
   `bridge.micPermissionState()`, `bridge.openAppSettings()`, and
   `bridge.secureStoreReset()` are typed with result validation.
   Fallbacks are honest: web mic state comes from the Permissions
   API (`unknown` when it cannot answer, never
   `permanently_denied` off-native), web `openAppSettings` resolves
   `{opened:false}`, web reset clears the in-memory store with
   `persistent:false`. `secureStoreReset` is documented destructive
   (UI must confirm — lane IC). In canvas, opening an audio tab
   reads mic state (never prompts) and re-reads on focus/visibility
   return; when permanently denied on a recordable document, a
   banner explains and offers a real "Open app settings" button,
   with an honest toast if Settings cannot be opened. The banner
   is hidden for private documents, where recording is off
   regardless and the privacy reason is the surface.

## Tests (exact)

- `./node_modules/.bin/vitest run tests/wiring-canvas.test.ts` —
  **70/70 passed** (58 pre-existing + 12 new: private record
  disabled for all six docTypes with copy pins, variant/command
  gating, reader locked/unlocked/plain input no-leak, slang merge
  precedence, toolbar affordance edges, goals round-trip/corrupt/
  input/delta, bridge web fallbacks incl. reset clearing secrets).
- Neighboring suites: `tests/cross-surface.test.ts`,
  `tests/reader.test.ts`, `tests/board.test.ts`,
  `tests/bridge.test.ts`, `tests/wordlab.test.ts` — **289/289
  passed** together.
- `./node_modules/.bin/tsc --noEmit` — clean.
- Full suite `./node_modules/.bin/vitest run` — **1000/1000 passed**
  (23 files; baseline was 974 before this lane's 12 and concurrent
  lanes' additions).

## Residual risks / notes for coordinator

- No DOM/device render proof: reader overlay, toolbar fade,
  voice-notes tab, mic banner, and goal lines are logic/CSS-
  verified only. Jane's Note10+ pass should check: private song +
  private journal record disabled with reason; voice note record/
  pin on a novel; reader open/back/lock-while-reading; toolbar
  chevron at 412px and after scrolling; permanently-denied mic →
  Settings → return clears the banner; daily goal increments while
  typing and survives reopen.
- Existing takes recorded before a document went private are still
  unencrypted in IndexedDB (now stated in the disabled reason).
  Encrypted take storage is the real fix and would let private
  recording return; deleting pre-privatization takes is Jane's
  explicit action in the strip.
- Daily history counts net edits per document per local day;
  undo/redo of old text moves today's count (net model, clamped
  at 0). Goals/history do not sync or back up — stated in Details.
- BoardView renders no GoalEditor when a document has zero
  sections (pre-existing, BoardView-owned); Details still sets
  daily/session goals in that state.
- `micPermissionState` web fallback adds an `"unknown"` state
  beyond the native four; native results are validated to the
  native enum exactly.
