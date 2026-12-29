# J4 — tools depth: library power features (wave 3)

Files: `src/screens/LibraryScreen.tsx`, `src/screens/libraryWiring.ts`,
`tests/wiring-library.test.ts`. No commit/push/version bump.
CommandPalette.tsx untouched (duplicate commands are data from
`buildLibraryCommands`, dispatched in LibraryScreen).

## Chosen deepenings (why)

Library had search/binder/read/create/import but no way to act on more
than one document, no duplicate, and a fixed recent-only order. Those
are the daily-use gaps; inbox quick-capture and snapshot compare were
left alone (inbox already captures in its tab; snapshots are canvas).

1. **Bulk select** — Select toggle in a new toolbar; per-card 48px
   select toggle with check + accent outline; bulk bar with count,
   select-all-shown (works over search results), clear, add-tag,
   export, armed delete. Android back exits select mode
   (`libraryBackAction` gains optional `selectModeOpen`).
   - Tag: normalized like binder tags; private skipped with a count
     in the notice, already-tagged and at-cap (50) counted, partial
     failures reported; body/metadata otherwise preserved via fresh
     load + `bulkTagSavePayload`.
   - Export: one re-importable VersoPad JSON backup via `shareFile`.
     Private entries export as ciphertext + `{private, crypto}` only,
     generic title, empty bodyText (`bulkExportEntries` strips stray
     plaintext fields even from a crafted row); notice says importing
     asks for the passphrase.
   - Delete: confirm button names the count and private subset;
     session locked per deleted id; failures stay selected for retry.
2. **Duplicate document** — per-card button (plain only) + palette
   `duplicate:<id>` command (plain only). Fresh load, title numbered
   "X copy", "X copy 2"… case-insensitive, 500-char cap; docType,
   body, folder/tags/bpm/goal/extension metadata copied; placeholder
   rolled back on save failure. Private entries get no button/command
   and an honest notice if reached: ciphertext is AAD-bound to the
   document id, so a copy would be unopenable — backup export is the
   real path. Stays in library (duplicate several in a row).
3. **Sort + pinned, persisted** — Recently edited / Title A–Z / Z–A /
   Most words / Document type; pin/unpin per card, pinned first within
   any sort. Persisted in localStorage `versopad.library.view.v1`
   (sort + pinned ids only — never titles/content; defensive parse,
   damage = defaults; pins pruned after a real load). Search keeps
   relevance ranking: sort select disables with a "by relevance while
   searching" note. Private wordCount never trusted for word sort.

All docTypes uniformly. Phone-fit: toolbar/bulk rows wrap, every new
control ≥44px, tag input flexes; reduced-motion gated in scoped CSS
(OS query + `html[data-vp-motion="reduced"]`). aria-pressed on
select/pin, labelled controls, status count.

## Tests

`tests/wiring-library.test.ts` +13 (47→60): prefs round-trip/damage/
persisted-keys-only; all sort modes + pinned-first + unmutated input +
private wordCount distrust; pin/selection toggle-prune; bulk tag plan
(private/already/full/normalize/control-chars) + payload preserve/null;
bulk export private reduction + crafted-row stripping; bulk delete
plan counts; duplicate title numbering/cap; duplicate plan copy/refuse;
palette duplicate plain-only + back action; screen wiring needles;
CSS ≥44px/wrap/reduced-motion/selected outline.
creative.test.ts unchanged (52). Lane files: 112/112.

## Risks / notes

- Concurrent lanes were editing during this lane; a transient
  `tsc` error in `src/audio/beatStore.ts` (not a J4 file) appeared
  after J4 files typechecked clean (`npx tsc --noEmit` clean at that
  point). Full suite during the lane: 1060/1061 — sole failure was
  the 100k-word perf timing test under parallel-lane CPU load
  (364ms vs 200ms budget); re-run alone it passes (init 115ms).
  Integrator should re-run tsc + full suite once lanes settle.
- Bulk export of a very large selection can exceed shareFile's 64MB
  cap; the error surfaces in the banner, nothing partial is shared.
- Pinning a private entry persists only its id locally (same id the
  database already holds); no title/content leaves encryption.
- Duplicate copies extension metadata wholesale (contract behavior);
  e.g. a beat reference in metadata carries to the copy.
- On-device unverified (Jane verdict pending, as with 0.9.0).
