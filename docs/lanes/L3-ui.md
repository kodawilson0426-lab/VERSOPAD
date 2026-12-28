# Lane 3 — UI design system + screens (VersoPad M0)

Owner files: `src/App.tsx`, `src/design/**`, `src/screens/**`,
`src/components/**`, `src/icons.tsx`, this doc. No Tailwind/shadcn/Lucide/
Tiptap, no external assets/templates/stock, Android system fonts only,
hand-drawn SVG icons. Every control on screen is wired to real behavior.

## Design system

`src/design/tokens.css` (tokens) + `src/design/global.css` (all component
styles, imported once by `src/main.tsx`; `global.css` `@import`s tokens).

- **Theme:** dark-first graphite (`--vp-color-bg #101114`, surface
  `#17181d`, raised `#1f2129`, border `#2b2e38`, text `#eceef4`, muted
  `#9ba1b1`) with one accent: warm amber `--vp-color-accent #e8b34b`
  (pencil / stage light), on-accent `#211806`. Danger `#f0716b`,
  success `#7bc47f`. Layered surfaces: chrome (headers/stats) sits on
  bg, document cards and the writing sheet sit on surface, controls on
  raised.
- **Light theme:** `prefers-color-scheme: light` swaps tokens to a paper
  palette (bg `#ece8df`, surface `#fbf9f4`, accent darkened to `#96690e`
  for contrast). `color-scheme` is set per theme.
- **Typography:** UI = system sans (`system-ui, Roboto, …`). Writing body
  = **system serif** (`Georgia, "Noto Serif", "Times New Roman", serif`;
  Noto Serif is what Android ships) at `1.125rem` / line-height `1.75`,
  max column `42rem` — chosen for a lyric-sheet feel and line-by-line
  readability while drafting verses. Title input is bold sans.
- **Tokens consumed by lane 4** (`src/editor/editor.css`): `--vp-color-text`,
  `--vp-color-muted`, `--vp-color-accent`, `--vp-color-border`,
  `--vp-color-surface`, `--vp-font-body`, `--vp-editor-font-size`,
  `--vp-editor-line-height`, `--vp-editor-max-width`. Keep these names
  stable. Note the editor root paints `--vp-color-surface`, so the canvas
  sheet (`.vp-canvas-editor`) uses the same surface color for a seamless
  raised sheet framed by darker chrome.
- **Shape/spacing:** radii 8/12/16/full, 4px spacing scale, content max
  width 760px, touch targets ≥44px everywhere (`--vp-touch-target`).
- **Accessibility:** `:focus-visible` accent outline, aria-labels on all
  icon buttons, `role="status"`/`aria-live` on save state, `role="alert"`
  on error banners, `aria-expanded`/`aria-controls` on the Lines toggle,
  `prefers-reduced-motion` disables animation/transitions.

## Icons (`src/icons.tsx`)

Hand-drawn stroke SVGs (24px grid, 1.8 stroke, round caps, currentColor):
`LogoMark` (two verse lines with a V cut between them — original mark),
`PlusIcon`, `ArrowLeftIcon`, `TrashIcon`, `AlertIcon`, `RefreshIcon`,
`ChevronUpIcon`, `LinesIcon`. Only icons actually used are defined.

## Screens

State-based navigation in `App.tsx` (no router): `library` ⇄
`canvas(documentId)`. Returning to the library remounts it, so the list
always reloads fresh `updatedAt`/`wordCount`.

### Library (`src/screens/LibraryScreen.tsx`)

- Header: logo mark + "VersoPad" wordmark + tagline + document count.
- Create: "New document" opens an inline form (autofocus title input,
  Enter submits, Esc cancels, blank → "Untitled", max 500 chars), then
  opens the new document. Create failures show a dismissible banner and
  keep the form open.
- List: cards sorted by `updatedAt` desc (client-side; bridge order not
  assumed), showing title (empty → italic "Untitled"), relative date
  ("Today 14:32" / "Yesterday …" / "12 Dec"), word count. Tap opens.
- Delete: trash icon → inline confirm row inside the card ("Delete
  “title”? This can't be undone." Keep it / Delete), busy state while
  deleting; `NOT_FOUND` on delete drops the card (already gone).
- States: loading spinner, load-error panel with retry, empty state with
  guidance + CTA that opens the create form.

### Canvas (`src/screens/CanvasScreen.tsx`)

- Header: back button, editable title input (max 500 chars), save status
  (dot + "Saving…" / "Unsaved changes" / "Saved HH:MM:SS" / "Save failed"
  + Retry; the time hides under 420px width, "Saved" stays).
- Editor: `VersoEditor` remounted per document (`key=documentId-loadNonce`)
  inside a scrolling sheet.
- Stats bar (`src/components/StatsBar.tsx`): word count, line count,
  total **estimated** syllables; "Lines" toggle expands a per-line list
  (index, line text truncated, word count, syllable badge; empty lines
  labeled). Analysis failures show inline in the bar with Retry and never
  block editing.
- Load failure: error panel with retry + back-to-library; `NOT_FOUND`
  gets a plain-language message.

## Interaction details

- **Autosave:** 800ms debounce after last title/body edit →
  `saveDocument({id,title,bodyJson,bodyText})`. A flush loop guarantees
  edits made *during* a save are persisted too (snapshot comparison);
  concurrent flushes join the in-flight save. Failed saves keep content
  dirty and surface Retry.
- **Flush points:** back button (in-app and hardware), `visibilitychange`
  → hidden, `pagehide`. If the back-flush fails, the writer is not
  trapped: a banner offers "Retry save" or "Leave anyway".
- **Analysis:** `analyzeText(bodyText)` on load, then 400ms debounce
  after edits; sequence-number race guard so stale results never
  overwrite newer ones.
- **Android back button:** `App.tsx` registers
  `CapacitorApp.addListener('backButton')` only when
  `Capacitor.isNativePlatform()`. In canvas it calls the handler the
  canvas registered (flush → library); in library it calls
  `CapacitorApp.exitApp()`. Listener removed on unmount.
- **Keyboard-aware:** shell height is `var(--app-height, 100dvh)`;
  `App.tsx` updates `--app-height` from `visualViewport` resize/scroll
  (plus window resize/orientationchange), so the stats bar rides above
  the keyboard. Safe-area insets via `env()` on shell, library scroll
  padding, and stats bar.

## Interface assumptions (verified against landed lanes 4/5)

Bridge (`src/native/bridge.ts`, unwrapped values):
`listDocuments(): Promise<DocumentSummary[]>`,
`createDocument(title): Promise<VersoDocument>`,
`loadDocument(id): Promise<VersoDocument>`,
`saveDocument({id,title,bodyJson,bodyText}): Promise<VersoDocument>`,
`deleteDocument(id): Promise<boolean>`,
`analyzeText(text): Promise<TextAnalysis>`.
Errors may carry `code: "NOT_FOUND"` (checked via `isNotFound` helper).

Editor (`src/editor/Editor.tsx`): `VersoEditor({initialBodyJson, onChange})`
plus optional `ariaLabel`/`placeholder` (used); `initialBodyJson` read
once at mount, so the canvas remounts per document. `onChange` fires per
doc-changing transaction with serialized `bodyJson` + derived `bodyText`;
identical re-emissions are ignored by the canvas. `docJsonToText` from
`src/editor/text.ts` is used only as a fallback if a stored document has
empty `bodyText` but non-empty `bodyJson` (wrapped in try/catch).

Title saving: the title is saved as typed (bridge trims/caps per
contract); clearing it stores an empty title, displayed as "Untitled".

## Verification

- `tsc --noEmit` (strict, noUnusedLocals/Parameters): **clean, exit 0**
  for the whole project including lanes 2/4/5 as landed.
- `vite build`: **succeeds** (44 modules; CSS 15.2 kB / gzip 3.3 kB).
- Not verified here: on-device rendering, keyboard behavior, and
  hardware back button — those need the APK on the Note10+ (coordinator
  integration step). No placeholder controls exist to test around.
