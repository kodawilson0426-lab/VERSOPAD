# Lane G9 — Reader Mode

2026-12-28 evening (Jane priority add 18:03 EST + responsive/all-docType
adds). Built against the 0.7.0 Jane test build; graphite/amber identity
and shared design tokens extended, not replaced. No version bump, no
commit/push. **Not yet wired** into App/screens — coordinator step below.

## Shipped (my files only)

- `src/reader/model.ts` — pure, DOM-free logic:
  - `buildReaderDocument(input)` extraction for **all six docTypes**:
    stored `bodyJson` via the editor's defensive normalizer (sections,
    kinds, labels, strong/em marks, hard-break lines agree with the
    editor); plain-text fallback heuristics per type (song `[Verse 1]`
    labels or blank-line groups, poem stanzas, novel `Chapter N`
    headings, journal/general `#` headings); screenplay via the app's
    own Fountain parser grouped into scenes (scene heading = section
    label, character/dialogue/parenthetical/transition/centered/lyrics
    formatting, notes+boneyard omitted from the clean page, title page
    kept). Song bar numbers: per section, non-empty blocks, same rule
    as the editor gutter. Word/line counts + reading-time estimate
    (verse reads slower than prose).
  - **Privacy contract**: `metadata.private === true` + no
    `unlockedContent` ⇒ `locked: true`, zero sections, generic
    "Private document" title. Stored `bodyJson`/`bodyText` of a private
    document are never read (they are ciphertext/empty by construction),
    even if they happen to look like plaintext. The reader never
    unlocks anything; it only renders coordinator-supplied unlocked
    plaintext.
  - Typography: `typographyFromSettings` (defaults from the G8 settings
    store, theme resolved graphite/paper/contrast), `clampTypography`
    (reader range wider than editor: 0.95–1.75rem, line-height
    1.40–2.20), exact steppers with no float drift.
  - Viewport: `classifyViewport(w, h, fontScale)` on the shared
    design-system breakpoints (compact <600, medium 600–839, expanded
    ≥840) with separate height class + short-landscape flag, reading
    column cap (fill / 38rem / 42rem), gutters, control-bar cap
    (full-width / 600 / 680px centered), typography scale
    (0.94 narrow → 1.12 expanded). Font scale shrinks *effective*
    width for layout decisions; text is not double-scaled (the WebView
    rem already carries system font scale).
  - Progress (`scrollProgress`, fits-viewport = complete),
    current-section tracking (activation line), prev/next + jump
    target math, teleprompter (`advanceAutoScroll` stops exactly at
    end, speed clamp 8–140 px/s default 36,
    `shouldAutoStartAutoScroll` — reduced motion/locked/empty veto
    auto-start), chrome rules (`mayAutoHideChrome`, tap-vs-drag).
- `src/reader/index.ts` — re-export surface.
- `src/components/ReaderMode.tsx` — full-screen overlay (z 45, below
  sheets at 50): title block with verse-line motif + meta (type/words/
  minutes), section spines + label chips (song/poem), novel chapter
  heads, screenplay formatting, progress hairline (scaleX), top bar
  (title + % + section n/N), bottom one-thumb control bar (Exit /
  Sections / Prev / Play-Pause / Next / Reading, all ≥44px, labels
  under icons), sections jump panel (spine, label, bars/words, current
  highlighted), Reading panel (theme radio group, text-size and
  line-spacing steppers, bar-number switch for songs, auto-scroll
  speed slider, reset-to-app-settings). Tap reading surface toggles
  chrome; chrome auto-hides after 4s unless a panel is open or focus
  is inside it (hidden chrome is `inert`); any touch/wheel pauses the
  teleprompter and it never self-resumes; Play at the end rewinds to
  top; Escape closes panel, then exits. Locked and empty states are
  real screens, not dead controls (Sections/Prev/Next/Play disable
  honestly). Local typography overrides follow shared settings until
  first override; reset returns to settings defaults.
- `src/reader/reader.css` — one system with the app: shared tokens for
  spacing/radius/motion/shadow/gutter/touch-target, safe-area insets on
  all sides, `--app-height` height. Local theme override palettes
  (graphite/paper/contrast + spine colors) scoped to
  `[data-reader-theme]`, values copied from tokens.css and asserted in
  sync by test. Responsive: media queries mirror the model (600/840,
  max-height 500 short landscape, max-width 340 narrow phones keep all
  six controls, narrow screenplay dialogue measure), component also
  sets gutter/column/control/font vars from the live viewport
  (font-scale aware, resize/orientation listener). Tablet/foldable:
  centered reading column, centered capped control bar + panels —
  never stranded in a corner. Motion is transform/opacity only on
  shared motion tokens; reduced motion (OS query or in-app toggle via
  `data-reader-motion`) kills entry/panel/chrome animation;
  forced-colors adjustments included.
- `tests/reader.test.ts` — 49 tests (below).
- This lane note.

## Wiring contract for the coordinator

```tsx
import { ReaderMode } from "./components/ReaderMode";
import type { ReaderDocumentInput } from "./reader/model";

// Non-private document: stored fields are the readable body.
const readerDoc: ReaderDocumentInput = {
  id: doc.id,
  title: doc.title,
  docType: doc.docType,
  metadata: doc.metadata,
  bodyJson: doc.bodyJson,
  bodyText: doc.bodyText,
};

// Private document: pass ONLY already-unlocked plaintext from the
// private session. Omit unlockedContent (or pass null) while locked —
// the reader then shows its locked state and reads nothing stored.
const readerDocPrivate: ReaderDocumentInput = {
  id: doc.id,
  title: doc.title,          // ignored while locked
  docType: doc.docType,
  metadata: doc.metadata,    // { private: true, crypto: {...} }
  unlockedContent: sessionPlaintext
    ? { title: sessionPlaintext.title,
        bodyJson: sessionPlaintext.bodyJson,
        bodyText: sessionPlaintext.bodyText }
    : null,
};

{readerOpen && (
  <ReaderMode
    document={readerDoc}
    settings={settings}              // G8 useVersoSettings value
    onExit={() => setReaderOpen(false)}
    initialSectionIndex={0}          // optional
    autoScrollOnOpen={false}         // optional; reduced motion vetoes
    onTypographyChange={(t) => {}}   // optional: persist local overrides
  />
)}
```

Coordinator decisions still open: entry point placement (canvas
toolbar / library card / both), whether typography overrides persist
(reader currently keeps them per-mount and reports via callback),
focus restore to the invoking button on exit, and Android back-button
handling (Escape is handled inside; Capacitor back is the shell's).
Remount (or key by document id) when switching documents — typography
override state is per-mount by design. Suggest lazy-loading the
component (`React.lazy`) so reader code stays out of the entry chunk.

## Responsive verification (logic + CSS, tested)

| Viewport | Width class | Height | Column | Controls |
|---|---|---|---|---|
| 320×568 | compact | medium | fill (≥280px text) | full-width, slim gaps |
| 360×640 | compact | medium | fill | full-width |
| 412×915 | compact | expanded | fill | full-width |
| 600×960 | medium | expanded | 38rem centered | 600px centered |
| 800×1280 | medium | expanded | 38rem centered | 600px centered |
| 915×412 | expanded | compact (short) | 42rem centered | 680px centered, slim chrome |
| 640×360 | medium | compact (short) | 38rem centered | 600px centered, slim chrome |
| 1280×800 | expanded | medium | 42rem centered | 680px centered |

Large font scale (e.g. 1.6×) reclassifies by effective width
(800px → 500 effective → compact layout) so text keeps a readable
measure instead of crushing. Densities need no work: layout is in
CSS px == Android dp in the WebView. On-device verification across
real hardware is still Jane's (Note10+ is one reference, not the
target).

## Tests run (exact)

- `npx vitest run tests/reader.test.ts` → **49/49 passed**:
  extraction for song/novel/poem/screenplay/journal/general (stored
  bodyJson, marks/hard-breaks, plain-text heuristics, Fountain
  formatting + scene grouping, empty/damaged inputs), private
  contract (locked, no leakage from stored fields, unlocked-only
  rendering, unlocked-empty), typography defaults/clamps/steppers,
  viewport matrix above + font-scale reclassification, progress /
  current-section / prev-next / jump math, teleprompter advance +
  speed clamp + auto-start vetoes, chrome auto-hide + tap rules,
  reader.css token sync + transform/opacity-only + breakpoints,
  SSR component renders (song bars/controls, locked no-leak,
  screenplay classes, empty state).
- `npx tsc --noEmit` → no errors in reader files; 6 **foreign
  concurrent errors** in `src/screens/LibraryScreen.tsx` (TS6133
  unused: LIBRARY_RESPONSIVE_CSS, setSearchQuery, searchBodiesLoading,
  searchBodyFailures, searchResultDocs, hasPrivateDocuments), not
  fixed per lane rules.
- Full suite / APK build not run (coordinator checkpoint step; reader
  unwired so the 0.7.0 APK is unaffected).

## Residual risks

- Unwired: nothing user-visible until the coordinator mounts it and
  Jane device-tests (scroll feel, teleprompter pace, tap targets,
  foldable/tablet layouts are logic/CSS-verified only).
- Local theme palettes duplicate tokens.css values (necessary for a
  reader-only theme override); a test asserts bg/text/accent stay in
  sync, but spine/secondary colors could drift silently.
- Plain-text fallback heuristics are conservative guesses (bracket
  labels, chapter lines, stanza blanks); stored bodyJson is the
  accurate path and is preferred whenever present.
- Screenplay reading omits Fountain notes/boneyard by design; if Jane
  wants them visible in Reader Mode, that is a toggle to add.
- Teleprompter scrolls the container directly; on very long documents
  section-offset tracking runs per animation frame (offsetTop reads) —
  fine at current scale, worth a device check on a 100k-word novel.
