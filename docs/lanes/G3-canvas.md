# Lane G3 — canvas/editor hardening, large-doc perf, private auto-lock, Pure Focus, phone-fit

Date: 2026-12-28. Files touched (owned set only): `src/editor/**`,
`src/screens/CanvasScreen.tsx`, `src/screens/canvasWiring.ts`,
`src/journal/session.ts`, `src/journal/journal.ts`,
`tests/text.test.ts`, `tests/wiring-canvas.test.ts`,
`tests/journal.test.ts`, this note. No commit/push/version bump.
Settings (`src/settings.ts`, G8) integrated read-only via
`useVersoSettings`.

## 1. 100k-word performance (measured, dev VM, medians)

Fixture generated in `tests/text.test.ts`: 100 sections × 100 lines ×
10 words = 100,000 words / 10,000 lines (line-heavy worst case).
Shared-CPU VM with concurrent lanes, so absolute numbers fluctuate;
before/after pairs below are same-session measurements.

| Path | Before | After |
|---|---|---|
| `docObjectToText` | 13.7ms | 5.8–8.9ms |
| `sectionsFromDocObject` | 1.5ms | 0.4–0.8ms |
| Editor onChange extraction (stringify+text+sections) | ~8ms + double deep-normalize | 10–12ms incl. new word/line stats scan |
| Decoration rebuild per keystroke (rhyme on) | **95ms** | **3.6–7ms** |
| Decoration init (full build) | 115ms | 24.5ms (82ms under load) |
| `lineSegments` | 14.5ms | 3.4–4.5ms |
| Find/replace miss | 95–131ms | **8.5–15.7ms** |
| Find/replace all-hit (10k matches) | 244ms | ~203ms (10k PM steps dominate) |

Fixes:
- **Decorations incremental** (`decorations.ts`): doc changes map the
  existing set and rebuild only touched section(s); focus dimming
  swaps only when the cursor section/paragraph changes (previously
  every selection move in focus mode rebuilt ~20k decorations).
  Full rebuild only on meta (new rhyme groups) or changes spanning
  most sections. End-word found by backward scan; segment text only
  materialized for grouped lines; bar check no longer builds
  `textContent` strings.
- **Extraction fast path** (`sections.ts`/`text.ts`):
  `isNormalizedDocObject` strict check; already-normalized docs
  (PM `toJSON` shape) skip the deep sanitize/copy. Anything
  repairable falls back to full normalize — equivalence tested on
  M0/duplicate-id/unknown-wrapper/mark cases.
  `docObjectToTextAndSections` does text+sections+stats in one
  traversal for the per-keystroke onChange (was two normalizes).
  `countTextStats` is an allocation-free scan; canvas stats no
  longer `split`/`match` the whole bodyText per render.
- **Find/replace** (`operations.ts`): per-character cell array
  (~700k objects) replaced by inline runs + binary search;
  literal `indexOf` on lowercased blocks with regex fallback for
  length-changing case folds.
- Canvas render economy: unchanged section lists and rhyme-group
  arrays keep identity (no rail re-render / re-decoration per
  keystroke); analysis debounce scales with size (400ms → 1.2s cap
  at book length); Word Lab seed is lazy + tail-scan (was copying
  and regex-matching the whole body even with a selection).
- `normalizeDocObject` label assignment no longer O(sections²).

Residual: analysis itself is native/bridge (not this lane) and still
ships the whole text per debounce; `bodyText` React state re-renders
the canvas per keystroke (panels closed = small tree). On-device
Note10+ numbers still needed from Jane's test.

## 2. Autosave / back / visibility / doc-switch audit

Found and fixed:
- **Unmount dropped the pending save**: leaving the canvas (back or
  rapid doc switch — canvas is keyed by documentId) cleared the
  debounce timer without flushing. Now unmount flushes, and locks a
  private document (deferred one macrotask; same-doc reopen cancels,
  different-doc switch does not — `scheduleDeferredLock` in
  canvasWiring, unit-tested). Previously a private doc stayed
  unlocked in the app session until the 5-min idle timeout.
- **Save failure had no retry**: bounded backoff 1s/2s/5s/10s/30s
  (`saveRetryDelayMs`), reset on edit/success; locked-private
  refusals are never auto-retried (`isRetryableSaveError`).
- **Manual lock after failed flush dropped unsaved text**: lockNow
  now stays unlocked with a toast when the flush fails.
- **Back during save / double back**: leaving guard; first press
  owns flush-then-leave; failure shows the leave prompt (existing).
- **Lock during in-flight save**: save-epoch guard — completion
  after a lock updates stored ciphertext + lock notice ("Saving
  your last changes…" → saved/failed) without resurrecting
  dirty/save UI over the locked screen or a fresh unlock's edits.
- visibilitychange/pagehide flush already existed; kept. App-level
  background `lockAll` (App.tsx, not this lane) races the canvas
  flush on the same event — child effects register first, so flush
  captures the passphrase synchronously before lock; noted as a
  residual ordering dependency for the coordinator.
- Escape closes tool sheet/export menu (palette/Word Lab/search
  already owned Escape); Cmd/Ctrl-K palette unchanged.

Per-docType: autosave/back/visibility/unmount-flush are in the
shared canvas path — identical for song/novel/poem/screenplay/
journal/general. Private lock paths apply to any docType made
private (not journal-only).

## 3. Private auto-lock audit

- **Lazy expiry** (`session.ts`): WebView timers throttle/suspend in
  background, so a deadline could pass with the entry still
  readable. Every session access (`get`, `isUnlocked`, `update`,
  `touch`, `remainingMs`, export guard, `prepareSave` passphrase
  lookup) now expires past-deadline entries first; activity after
  the deadline cannot revive an entry. Shortening the timeout via
  `setAutoLockMs` re-anchors at last activity (enabling from
  disabled starts the clock then). Regression-tested with wall-clock
  jumps that don't fire timers.
- **Lock drops all plaintext on screen** (CanvasScreen): previously
  snapshots/clips/entities state, Word Lab seed, details inputs,
  saved DOM selection, toast, search/rail state and pending timers
  survived a lock. All cleared now; analysis opt-in reset (existing);
  Pure Focus exits on lock.
- **Journal search/tags/stats** (`journal.ts`): a private entry is
  treated as locked unless explicitly `locked: false` — a missing/
  stale flag can no longer make leftover title/body/tags searchable
  (`isLockedEntry`). Calendar `hasLocked` uses the same rule.
- Wrong passphrase: already clean (session untouched, passphrase
  field cleared both paths); covered by existing tests.
- Private gates unchanged: snapshots/clips/entities/analysis never
  receive private plaintext (analysis only on explicit opt-in,
  reset on lock).

## 4. Pure Focus Mode (all docTypes)

Entry: toolbar "Pure focus" pill + command palette, every docType
(song/novel/poem/screenplay/journal/general — tested). Exit:
always-visible bottom-right "Exit focus" button (48px, safe-area),
Escape, and hardware back (first press exits focus, second leaves).
Locking exits it. It cannot trap the user.

- Chrome fully removed from layout (header/toolbar/rail/stats);
  sheets/menus close on entry.
- Stage-light: paragraph granularity — non-cursor paragraphs dim
  within the current section, other sections section-dim
  (`focusGranularity: "paragraph"` in decorations, tested).
  Respects G8 `focusDimming` setting; rhyme highlights respect
  `rhymeHighlights`.
- Typewriter scrolling: on typing + entry, cursor line kept at
  `typewriterFraction(containerHeight)` (42% tall, grows toward
  55% on short/keyboard-up containers); no-op within 2px (no
  jitter); smooth unless reduced motion (OS or G8 toggle).
  Editor handle `scrollCursorToFraction`.
- HUD pill (pointer-events none): session timer, ±words this
  session (honest negative), goal progress when `goalWords` set,
  save state. Pure math in canvasWiring (`pureFocusHud`,
  `formatSessionTime`, `typewriterScrollTop`), unit-tested.

## 5. Phone-fit audit per viewport class

CSS in `editor.css` (canvas-scoped overrides; design lane may fold
into global.css). Editor text column widths are unit-tested via
`editorTextColumnWidth` mirroring the CSS:

| Viewport | Text column | Notes |
|---|---|---|
| 320×568 | ~251px | Gutter clamps to 40px (was 54px+40px padding ≈223px); toolbar scrolls-x instead of clipping (8 controls ≈460px at 44px targets — clipped even at 412px before); HUD compacts ≤380px |
| 360×640 | ~288px | Same toolbar scroll; save-status time already hidden ≤420px |
| 412×915 (Note10+) | ~331px | Reference device; column + rail/stats scroll-x |
| 600×960 | ~503px | Foldable/small tablet; sheet caps at 760px content width |
| 800×1280 | ~575px | Column caps at 42rem and centers; no edge-to-edge lines |
| 915×412 landscape | ~575px | Compact chrome ≤500px height; safe-area inline padding for notch; typewriter fraction holds |
| 640×360 landscape | ~543px | Compact chrome; sheet max-height 96% of app height; editor bottom padding 55vh for keyboard/typewriter room |

- Safe areas: header/toolbar/editor inline padding use
  `env(safe-area-inset-*)`; stats/sheet/toast already did; Pure
  Focus HUD/exit do.
- Large font scale: gutter/padding clamped in px/vw (not rem), so
  Android font scaling grows text without the gutter eating the
  column; section label chips ellipsis-cap at column width; title
  input flexes with min-width 0.
- Keyboard: `--app-height` (App visualViewport) drives sheet/menu
  max-heights; export menu caps at 72% app height + scrolls.
- Animation polish: toast/banner/HUD/exit transform+opacity only;
  paragraph/section dimming opacity transitions; sheet animation
  already existed. All disabled under `prefers-reduced-motion` and
  `html[data-vp-motion="reduced"]` (G8). No layout shift under the
  cursor (chrome hide remains opacity+inert; Pure Focus layout
  change happens on enter/exit only, then typewriter re-centers).

Not device-verified: all viewport results are CSS-math + unit
tests; Jane's Note10+ pass (and any small-phone/landscape check)
is the real gate. Reader Mode is the presentation lane's surface
(PresentationView already exists); not duplicated here.

## Tests

- `tests/text.test.ts` (58): 100k perf fixture + budgets, decoration
  incremental correctness, paragraph stage-light, fast-path
  equivalence, stats semantics.
- `tests/wiring-canvas.test.ts` (58): retry backoff, deferred lock
  (leave/reopen/switch/replace), Pure Focus math + per-docType
  command, viewport column table, render-economy helpers.
- `tests/journal.test.ts` (65): lazy expiry (access/touch/save/
  export/shorten), locked-flag hardening, plus existing crypto/
  session coverage.
- Targeted run: 181/181 pass. `tsc --noEmit` clean at last run
  (a foreign wordlab error appeared and was fixed by its lane
  during the session; not touched here).

## Residual risks

1. App.tsx background lockAll vs canvas flush ordering (above).
2. Private save re-encrypts with fresh PBKDF2-210k each autosave
   (crypto lane design) — flush-on-background latency on device.
3. `bodyText` state re-render per keystroke; analysis bridge cost
   at 100k words — measure on Note10+.
4. Canvas CSS overrides live in editor.css until design lane folds
   them into global.css.
5. Pure Focus HUD/exit and typewriter feel need Jane's device
   verdict (keyboard-up landscape especially).
