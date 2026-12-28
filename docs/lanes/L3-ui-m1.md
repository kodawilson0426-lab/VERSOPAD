# L3 UI — M1 report (2026-12-28)

Ownership respected: `src/App.tsx` (unchanged), `src/design/**`,
`src/screens/**`, `src/components/**`, `src/icons.tsx`, this file.
No git commit. Original design on the M0 graphite/amber base, own SVG
icons, system fonts, no external assets.

## What shipped

**Canvas**
- Structure rail (`components/StructureRail.tsx`): section chips with
  per-kind spine colors (new `--vp-section-*` tokens, dark + light),
  tap = `scrollToSection` + select, selected chip opens move up/down
  (edge-disabled) and change-kind menu, "+" add-section menu with all
  8 kinds. Menus close on outside tap. Sections come from editor
  `onChange(..., sections)` / `getSections`, with a defensive local
  bodyJson reader (`components/sections.ts`) only if getSections
  throws — rail never crashes, M0 docs read as one Verse.
- Toolbar: undo/redo (editor handle), search/replace toggle, focus
  toggle (`focusMode` prop + rail/stats dim), Word Lab button,
  export/import menu (outside-tap closes).
- Search/replace bar (`components/SearchReplaceBar.tsx`): query +
  replacement, Replace one / Replace all via `findReplace`, count
  feedback ("No matches", "Replaced N"), Enter/Escape keys.
- Export menu: TXT / Markdown / JSON backup (this document, labeled
  as such) via lane-6 serializers + `shareText`; flushes autosave
  first; toast reports shared/cancelled/failed. Import item in same
  menu: `pickTextFile` + `parseImport`, always creates new documents,
  toast names them.
- Auto-hiding chrome: header/toolbar/rail/stats fade (opacity only,
  layout never shifts under the cursor) 1.2s after typing stops;
  returns on tap or scroll gesture (wheel/touch-move; caret
  auto-scroll deliberately excluded). Hidden chrome is `inert`.
  `prefers-reduced-motion` disables auto-hide entirely. Tools open
  (Word Lab/search/menu) pin chrome visible.
- Analysis: `analyzeText(text, {strictness, overrides})`; strictness
  persisted in localStorage, overrides loaded on mount; either
  changing re-analyzes. `rhymeGroups` (per line, null = none) passed
  to the editor. M0 autosave/back/leave-prompt behavior unchanged.

**Word Lab** (`components/WordLab.tsx`, bottom sheet, keyboard-aware
via `--app-height`, Escape/backdrop close)
- Seeds from selected word, else last line end word, else last text
  word; auto-searches on open; "use last line" chip when query edited.
- Strictness slider (0–100%, labeled Perfect / +slant / +assonance at
  contract thresholds), re-searches debounced; min/max syllables and
  min/max letters filters with local min≤max validation.
- Results: word, syllables, stress, kind badge; star toggles saved
  words; tap copies to clipboard (clipboard API + WebView fallback)
  with "Copied" feedback — sheet honestly states insert-at-cursor
  isn't available yet (editor handle has no insert method).
- Saved words list: tap = rhyme search, × = remove; loading/error/
  empty states.
- Pronunciation override editor: word + ARPABET phonemes, local
  validation (token set, stress-on-vowels only, ≥1 vowel, bridge
  word pattern) before the call, bridge errors shown verbatim,
  existing override displayed, save/delete wired; saving re-searches
  and re-analyzes (overrides lift to Canvas).
- `dictionaryLoaded:false` shows an honest banner; zero results
  suggests the override editor. No guessing.

**Library**
- Import button beside New document (busy state, success banner,
  error banner, list reloads). Imported docs are always new copies.

**Stats bar** — rhyme-family count, per-line rhyme color dot
(`--vp-rhyme-0..7` tokens), stress pattern, syllables labeled
estimated (total + per-line `~`) whenever dictionary coverage is
incomplete.

**Bridge access** — `components/m1Bridge.ts` fixes the call shapes
against lane 5's landed bridge (analyzeText(text, options),
rhymeSearch(options), scalar word args, shareText(options),
pickTextFile()). `components/importExport.ts` wraps lane-6
serializers/parseImport + create/save for import.

All touch targets ≥44px. Loading/error/empty states on every async
surface.

## Verification
- `npx tsc --noEmit` — **clean, exit 0** (whole project, after lanes
  4/5/6 landed; one transient bridge error mid-flight was lane 5's
  and resolved by them).
- `npx vite build` — succeeds (526 kB JS / 163 kB gzip; chunk-size
  warning only, pre-existing shape).
- Not run: on-device playtest (Jane's), unit tests (lane 7 owns).

## Known limits / integration notes
- Tap-to-copy instead of insert-at-cursor (no handle method in
  contract v2). If lane 4 adds `insertText`, Word Lab can switch.
- JSON export is this document only (menu says so); a whole-library
  backup button would belong in Library if wanted.
- Chrome auto-hide also hides the save indicator while typing;
  tap anywhere brings it back.
