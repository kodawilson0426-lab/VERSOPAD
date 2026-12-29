# Lane G8 — settings / themes / accessibility / onboarding + release docs

2026-12-28 evening. Built against the 0.7.0 Jane test build; graphite/
amber identity extended, not replaced. No version bump, no commit/push,
no keystore created. Panels are **not yet wired** into App/screens —
that is the coordinator step specified below.

## Shipped (my files only)

- `src/settings.ts` — typed settings store + persistence + apply.
  - Settings: `theme` (system/graphite/paper/contrast),
    `editorFontSizeRem` (0.95–1.50, default 1.125),
    `editorLineHeight` (1.40–2.10, default 1.75), `focusDimming`,
    `rhymeHighlights`, `reducedMotion`, `onboardingDismissed`.
    Defaults reproduce the pre-settings app exactly.
  - Persistence: `localStorage` key `versopad.settings.v1` behind an
    injectable `SettingsStorage` seam (native store can replace it).
    Additive: per-field fallback on bad values, unknown fields from a
    newer build preserved verbatim on every save, damaged JSON →
    defaults, throwing storage never breaks the session. Non-secret
    preferences only — never passwords/tokens/content.
  - `applySettings(settings, root?, env?)` sets `data-vp-theme`
    (resolved), `data-vp-motion` (effective), `data-vp-focus-dimming`,
    `data-vp-rhyme-highlights` on `<html>` plus inline
    `--vp-editor-font-size` / `--vp-editor-line-height`.
  - `resolveTheme`, `effectiveReducedMotion` (OS always wins; toggle
    only adds), `shouldShowOnboarding`, `readEnvironment`,
    `createSettingsStore`, `getSharedSettingsStore`, `useVersoSettings`
    React hook. `reset()` keeps `onboardingDismissed`.
- `src/design/tokens.css` — explicit `[data-vp-theme="paper"]` palette,
  new high-contrast palette (true black/white/bright amber, bright
  section+rhyme tokens, strong borders), `[data-vp-motion="reduced"]`
  token kill-switch. Pre-settings first paint unchanged:
  `prefers-color-scheme: light` still yields paper unless explicit
  graphite/contrast is set. Paper palette exists twice (attribute +
  media fallback); a test asserts the copies are identical.
- `src/design/global.css` — attribute-driven states that make every
  toggle real without editor changes: reduced-motion kill block,
  focus-dimming off (`.vp-section--dimmed`, focus rail/stats),
  rhyme-highlights off (`.vp-rhyme`, stats dots), contrast-theme
  overrides for editor.css's hardcoded section/rhyme hues (token
  spines, rhyme as 3px underline, no translucent wash), plus
  Settings/Help panel styles (all targets ≥44px, switches 52×44).
- `src/components/SettingsPanel.tsx` — controlled sheet: theme radio
  group with swatches, text-size + line-spacing sliders with live
  preview (preview uses the real editor CSS variables, rhyme span and
  dimmed line, so toggles visibly act inside the panel), focus/rhyme
  switches, reduced-motion switch (disabled + explained when the OS
  already requests it), reset-to-defaults, optional Help jump.
  Dialog semantics, labelled controls, Escape/backdrop close, focus
  to close button on open.
- `src/components/HelpPanel.tsx` — first-run/help sheet, original
  concise content: what VersoPad is, all six docTypes with spines,
  private-entry honesty (no recovery, remove-privacy only unlocked +
  confirmed is in LISTING), backup/sync honesty (nothing leaves
  unless sent; encrypted bundle to user-configured destination; no
  VersoPad account/server; keep-both conflicts), settings pointer,
  estimated-rhyme honesty. `firstRun` changes only the closing
  button ("Start writing" vs "Done"); reopening resets nothing.
- `tests/settings.test.ts` — 20 tests (below).
- `docs/LISTING.md` — updated 0.4.0 → 0.7.0 accuracy: OAuth/Firebase/
  PocketBase wired but setup-needed/unverified (not advertised as
  available), remove-privacy behavior, settings/themes marked
  **[pending wiring — not in 0.7.0 APK, do not claim]**, privacy
  section re-based on the 0.7.0 manifest, honesty checklist updated.
- `docs/RELEASE.md` — 0.7.0 state, explicit 7-step R8 unsigned smoke
  procedure (incl. cap-sync freshness, mapping archive, apksigner
  expectations, signed device smoke), keystore gate restated (Jane
  secure entry only; no keystore exists; no agent creates one),
  checklist updated (0.7.0/versionCode 7, 648/648, re-run unsigned
  verify at release version, provider registration + settings-wiring
  gates).

## Wiring contract for the coordinator

```tsx
import {
  applySettings, getSharedSettingsStore, shouldShowOnboarding,
  useVersoSettings,
} from "./settings";
import { SettingsPanel } from "./components/SettingsPanel";
import { HelpPanel } from "./components/HelpPanel";

const store = getSharedSettingsStore();          // once, module/app level
const settings = useVersoSettings(store);        // re-renders on change

useEffect(() => { applySettings(settings); }, [settings]);
// Also re-apply when the OS scheme/motion changes while theme="system":
// matchMedia("(prefers-color-scheme: light)") / ("(prefers-reduced-motion: reduce)")
// "change" listeners -> applySettings(store.get()).

<SettingsPanel
  open={settingsOpen}
  settings={settings}
  onChange={(patch) => store.update(patch)}
  onClose={() => setSettingsOpen(false)}
  onOpenHelp={() => { setSettingsOpen(false); setHelpOpen(true); }}
/>
<HelpPanel
  open={helpOpen}
  firstRun={shouldShowOnboarding(settings)}
  onClose={() => {
    setHelpOpen(false);
    if (shouldShowOnboarding(settings)) {
      store.update({ onboardingDismissed: true });
    }
  }}
  onOpenSettings={() => { setHelpOpen(false); setSettingsOpen(true); }}
/>
```

Coordinator decisions still open: where the Settings/Help entry points
live (library header / canvas toolbar), first-run trigger timing
(suggest: after first library paint, only when
`shouldShowOnboarding(settings)`), and returning focus to the invoking
button on panel close (panels focus their close button on open; focus
restore is the shell's job). Apply settings before first paint if
possible to avoid a theme flash; the media-query fallback already
covers system-theme first paint.

## Contrast numbers (computed from tokens.css, asserted in tests)

Text tokens on bg / surface / raised; minimum across the three in
parentheses. WCAG AA for normal text is 4.5:1 — every pair passes in
every theme.

| Token | Graphite | Paper | High contrast |
|---|---|---|---|
| text | 16.27 / 15.28 / 13.84 (13.84) | 13.46 / 15.64 / 16.45 (13.46) | 21.00 / 19.68 / 18.10 (18.10) |
| muted | 7.31 / 6.86 / 6.21 (6.21) | 5.11 / 5.94 / 6.25 (5.11) | 16.83 / 15.77 / 14.50 (14.50) |
| faint | 5.71 / 5.36 / 4.86 (4.86) | 4.75 / 5.52 / 5.81 (4.75) | 12.68 / 11.89 / 10.93 (10.93) |
| accent | 9.87 / 9.27 / 8.40 (8.40) | 4.86 / 5.65 / 5.94 (4.86) | 14.54 / 13.63 / 12.53 (12.53) |
| danger | 6.54 / 6.14 / 5.57 (5.57) | 5.35 / 6.21 / 6.54 (5.35) | 10.50 / 9.84 / 9.05 (9.05) |
| success | 9.03 / 8.48 / 7.68 (7.68) | 5.47 / 6.35 / 6.68 (5.47) | 16.90 / 15.84 / 14.57 (14.57) |
| on-accent on accent | 9.17 | 5.71 | 14.54 |
| border / border-strong on bg | 1.39 / 1.77 | 1.23 / 1.67 | 6.08 / 12.04 |

Borders in graphite/paper are decorative hairlines (structure is also
carried by surface contrast, spines, and labels; focus outline uses
accent at ≥4.86:1). In high contrast, borders themselves pass 4.5:1.

## Accessibility pass (my surfaces)

- `:focus-visible` outline already global (accent, `Highlight` under
  forced-colors); panels add dialog/`aria-modal`/`aria-labelledby`,
  radiogroup+radio theme picker, `role="switch"` toggles with labels,
  labelled sliders with `aria-valuetext`, decorative swatches/spines
  `aria-hidden`, Escape + backdrop close, initial focus on close.
- Touch targets: theme cards 56px, switch 52×44, sliders 44px tall,
  footer buttons ≥52px, close uses the 44px icon button.
- Reduced motion: OS media query (existing) + in-app toggle via
  `data-vp-motion`; OS request can never be overridden off.
- Not done (coordinator/editor scope): focus trap inside sheets
  (existing sheets don't trap either — worth one shared fix), focus
  restore on close, editor surface semantics.

## Tests run (exact)

- `npx vitest run tests/settings.test.ts` → **20/20 passed** (defaults,
  per-field fallback, clamping, additive unknown-field preservation,
  damaged/throwing storage, subscribe/unsubscribe, reset-keeps-
  onboarding, theme/motion resolution, applySettings attributes+vars,
  WCAG contrast for all three themes parsed from the real tokens.css,
  paper-fallback identity, CSS hook presence).
- `npx tsc --noEmit` → one **foreign concurrent error**, not in my
  files, not fixed per lane rules:
  `src/screenplay/fountain.ts(646,10): error TS6133: 'isContiguous' is
  declared but its value is never read.` No errors in settings.ts,
  SettingsPanel, HelpPanel, or tests/settings.test.ts.
- Full suite / APK build not run (coordinator checkpoint step; panels
  unwired so the 0.7.0 APK is unaffected).

## Residual risks

- Panels/settings are unwired: nothing user-visible until the
  coordinator applies the contract above and Jane device-tests.
- `editor.css` hardcodes section/rhyme hues ignoring tokens in
  graphite/paper (pre-existing). I overrode only high contrast, where
  legibility required it; tokenizing graphite/paper editor colors is
  an editor-lane change that would alter the look Jane approved.
- Settings persist in WebView localStorage: cleared if app data is
  cleared (acceptable for preferences; documents live in SQLite).
  Native-store migration is a storage-seam swap if ever wanted.
- Theme flash possible if coordinator applies settings after first
  paint with an explicit non-system theme; media fallback covers
  system theme only.
- Listing/release docs remain drafts gated on Jane: keystore, provider
  registration, privacy-policy URL, contact email, price, device
  acceptance, screenshots.
