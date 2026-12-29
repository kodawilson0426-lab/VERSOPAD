# VersoPad M10–M15 — Detailed Implementation Plan

Jane, 2026-12-28 22:28 EST: "Make a even more detailed plan for tools features and everything else and start building to 5am."
Delivery points: verified APK 03:00 EST, final APK 05:00 EST 2026-12-29 (plus 1.2.1 focus/camera fix).
Expands docs/PLAN-M10-M15.md into implementation-grade detail. Standing rules: original code/no external assets,
100% free open source when needed (license-gated, converted PC code allowed), no copyrighted ingestion
(reference-only clean-room), unbiased lenses, all genres/workspaces, all-Android responsive, no size limit,
$0, local-first, encrypted-only cloud, quality over breadth, no fake controls. Pushes queued for Jane approval.

## Tool readability standard (Jane, 22:31 EST)
Every tool surface (Word Lab, rhyme, flow, music, board, screenplay panels, journal, exports, cloud, settings):
clear text labels (no mystery icons alone — icon+label or label), body text >=14px equivalent, secondary >=12px,
contrast >=4.5:1 both themes, line-height >=1.45, plain-language names + one-line explanations, scannable grouping
with headings, consistent layout (title, explanation, controls, results), results readable at a glance on phone,
touch targets >=48dp, no truncated critical text. Acceptance: readability audit per tool before 03:00/05:00 APKs;
contrast/min-type/label tests in suite where automatable.

# VersoPad Detailed Plan — Lane A: M10 + M11

Implementation-grade expansion of `docs/PLAN-M10-M15.md` §2, §3.1, §4
(esp. §4.0, §4.5, §4.7–4.17), §5/§5.5, and §6 M10–M11, against the
1.2.0 baseline in `STATE.md`/`CHANGELOG.md` (vitest 1195/1195, C++
97/97, verify-apk 8/8, R8 unsigned smoke passed, **nothing
device-verified**). Plan only: nothing here is approved until Jane
says go. Where this document makes a design decision the master plan
left open, it is marked **[proposed]** and listed in §9 for Jane.

Standing rules, applied to every item below without restatement:
original code, no external assets (own SVG/icons, system fonts except
the gated M10 font decision), free open source only and license-gated
(Tier A original / Tier B permissive adapter-wrapped / Tier C
study-only), **no copyrighted ingestion — reference-only** (§4.0,
§4.11, §4.17), unbiased lenses (no genre/era/school/Jane's style
favored; description against a chosen lens, never a grade), all
genres and all workspaces (song/novel/poem/screenplay/journal/
general) unless an item is explicitly workspace-scoped and says why,
all-Android responsive (9 viewports: compact/standard/large portrait,
landscape, foldable open/closed, tablet, split-screen, large-font —
not just Note10+), local-first (cloud optional, ciphertext-only),
quality over breadth, **no fake controls** (a control that cannot do
its job is absent or shows an honest setup-needed/locked state, never
a silent no-op), animations transform/opacity only and never while
typing, $0 stack, no APK size limit.

## 0. Conventions used for every feature

**Lane sizing.** 1 lane-session = one agent lane for one long build
block (the 2026-12-28 pattern: coordinator + 8 lanes, verified
checkpoints, pushes queued for Jane). S ≤ 0.5, M = 1, L = 2,
XL = 3+ and must be split before starting. Sizes include tests and
docs for that feature, exclude coordinator integration (~15% on top).

**Cut line.** Must = milestone fails its goal without it; cuts come
from elsewhere. Should = ship unless the session is consumed by Must
risk; first to slip to the next milestone, named as slipped, not
silently dropped. Could = only with spare verified capacity; never
at the expense of a Must acceptance test.

**UI states.** Every surface defines loading / empty / error /
success. Global defaults, overridden per feature where noted:
loading <100ms shows nothing (local-first loads are near-instant),
100–300ms optimistic UI, >300ms skeleton with exact final geometry
(CLS ≤ 0.1); empty states are honest and actionable (one primary
action, no fake sample data in the user's library); errors name what
failed, what was preserved, and the next action — never a bare code;
success is peripheral (save dot, one haptic *click*), never modal
mid-flow. Private-locked is a fifth state wherever data can be
private: tools show locked, not missing.

**Gestures + haptics.** Every gesture has a visible button/menu twin;
full task scripts must pass with gestures disabled and with
TalkBack/Switch Access. Haptics vocabulary is exactly five signals
(§5.5.1): *tick* (detent/selection), *click* (commit), *double*
(milestone), *heavy* (reject/destructive-armed), *text-handle*
(selection move); primitives <20ms, composed gaps ≥50ms, intensity
0.5/0.7/1.0, capability-checked (`arePrimitivesSupported`,
`hasAmplitudeControl`) with graceful fallback, each with a visual
twin and one global off switch (off = zero vibration calls, tested).
Never per-keystroke beyond the keyboard's own feedback. Targets
≥48×48dp, ≥8dp separation; dense toolbars scroll/overflow, never
shrink. Destructive actions get undo windows, not confirm dialogs
(except privacy/passphrase operations, which keep armed-confirm).

**Typing freeze (hard rule).** No recolor, reflow, prompt, badge,
sync notice, suggestion, or celebration <700ms after a keystroke;
analysis debounces 700–900ms idle or runs on line commit; highlights
cross-fade ≤150ms opacity-only; reduced-motion (system
`prefers-reduced-motion` + in-app toggle) yields fades/instant swaps
with identical information.

**Contract discipline.** Shared contract changes only via coordinator,
additive first, old documents always open, migrations tested forward
from every shipped schema (M0 bodyJson → v2 sections → v3 docType/
metadata → v4/v5 below) and rollback-tested (downgrade reads or
refuses cleanly, never corrupts). C++/Python/TS analysis parity:
golden vectors authored in Python first, enforced in all three.

---

# M10 — Device truth, data safety, foundation (1 session)

Goal: the app Jane can trust in his hand. Nothing new stacks until
his `docs/TEST-NOTES-FINAL.md` script passes on hardware. M10 exit
gate is Jane's P0 pass + backup round-trip proof; feature breadth is
explicitly secondary.

## A0. Device-truth triage loop

- **Purpose:** convert Jane's first real-device verdict into fixed,
  regression-tested defects before any M11 surface is built on
  unverified assumptions.
- **Inputs/outputs:** in — Jane's TEST-NOTES-FINAL results (install/
  upgrade over 1.2.0, kill-reopen autosave, keyboard/back behavior,
  mic permission + recording, share sheet, panel fit at his font
  scale, animation jank, caret-above-keyboard at document end);
  out — defect list triaged P0 (data loss / cannot write / cannot
  reopen) / P1 (tool broken) / P2 (polish), each P0/P1 with a
  failing test or device repro script before its fix.
- **UI states:** n/a (process), except any fix that adds UI follows
  §0. A defect that cannot be reproduced off-device gets a
  device-check script in the next TEST-NOTES, labeled unverified —
  never claimed fixed.
- **Interactions/haptics:** none new.
- **Edge cases:** upgrade path from every prior debug APK Jane may
  have installed (0.2.0–1.2.0) with existing documents; low-storage
  device; permission denied then granted in Settings; rotation/
  split-screen mid-edit; process death during recording/export.
- **Schema/contract:** none unless a fix forces one (then contract
  v4 addendum, coordinator-owned).
- **Acceptance:** Jane's P0 script passes on his phone (his verdict,
  recorded verbatim in STATE.md); every P0/P1 fix has a regression
  test that fails before / passes after, or an explicit
  device-only label; zero "fixed" claims without a run.
- **Size/deps/cut:** M–XL, unbounded by nature — this is the point
  of M10. Depends on Jane's verdict arriving; if it hasn't, M10
  proceeds on A1/A2/A8 and A0 stays open. **Must.** Scope cuts to
  fund A0 come from A3/A4 (DOCX/font), never from A1/A2.

## A1. Storage unification — SQLite for everything, private-capable

- **Purpose:** end the 1.2.0 fragmentation (SQLite: documents/
  overrides/saved words; IndexedDB: audio; plaintext localStorage:
  entities/snapshots/clips/inbox/settings) that makes private
  documents silently lose tools and makes backup coverage unprovable.
- **Inputs/outputs:** in — existing localStorage/IndexedDB records
  (all shipped shapes); out — one SQLite store behind the native
  bridge, identical semantics in the browser-dev fallback; every
  tool (entities, snapshots, clips, inbox, settings, saved words,
  overrides) works on private documents when unlocked, shows locked
  state when locked, and never writes private-derived plaintext.
- **UI states:** loading — migration progress sheet on first launch
  after upgrade only if >300ms, with counts ("Moving 214 items…"),
  cancel not offered (interrupting migration is the data-loss path);
  empty — fresh install skips migration silently; error — migration
  failure leaves originals untouched, app opens read-only on
  documents with a plain-language banner + export-my-data action,
  never a half-migrated silent state; success — one-time quiet
  notice, then never again. Locked-private: each affected panel
  shows lock + unlock action (existing private session flow).
- **Interactions/haptics:** no new gestures; unlock success =
  *click*, failed passphrase = *heavy* + shake-free error text
  (no motion punishment).
- **Edge cases:** duplicate IDs across stores; orphaned
  snapshots/clips whose document was deleted; settings keys from
  future/older versions (preserve unknown, bounded like v3 metadata:
  ≤32 keys/object, ≤2,048-char strings, ≤200-entry arrays, ≤4
  levels, ≤16,384 chars serialized); quota-exceeded localStorage
  partial writes; private doc made private *after* entities exist
  (encrypt-in-place migration, plaintext rows deleted + vacuum);
  remove-privacy reverse migration (existing save-first ordering
  preserved); change-passphrase re-wrap without re-encrypting audio
  blobs **[proposed: per-document data key wrapped by
  passphrase-derived KEK, reusing existing AES-GCM-256 + PBKDF2
  210k parameters; envelope carries version + salt/iv/iterations so
  parameters can rise later]**.
- **Schema/contract (v4):** new tables `entities`, `snapshots`,
  `clips`, `inbox_items`, `settings`, `saved_words` (moved),
  `overrides` (moved), each `{id, doc_id NULL, kind, payload_json
  | payload_ciphertext, iv, created_at, updated_at, schema_v}`;
  audio stays file/IndexedDB-backed but indexed in `audio_assets
  {id, doc_id, section_id, kind(take|beat|voice_note), uri,
  cipher_iv NULL, duration_ms, created_at}` so backup can enumerate
  it. Bridge gains generic `kv`/collection ops; TS stores keep their
  current APIs (adapter swap, no panel rewrites). Migration is
  additive, idempotent, resumable (per-store checkpoint rows), and
  keeps a pre-migration snapshot until first successful backup or
  7 days, whichever first.
- **Acceptance:** fixture library (all docTypes, private + public,
  entities/snapshots/clips/inbox/settings/audio) migrates with
  byte-identical payloads (hash compare) in host tests; kill
  mid-migration (fault injection at each checkpoint) resumes to the
  same end state; private doc + locked ⇒ zero private-derived
  strings in SQLite plaintext columns (scan test) and zero in
  library search/stats; make-private/remove-privacy/change-
  passphrase round-trips preserve every collection; 100k-word doc
  typing stays ~5ms (existing budget, re-measured).
- **Size/deps/cut:** L. Depends on A0 only for device confirmation;
  blocks A2, B8/B9 (scene/motif data), B12. **Must.**

## A2. Backup bundle coverage audit + restore proof

- **Purpose:** a backup the writer can trust: everything in, or the
  UI says exactly what is out before export — never discovered at
  restore time. (Auto Backup is fail-closed since 0.9.0; the
  encrypted bundle is the migration path and must deserve that.)
- **Inputs/outputs:** in — full library via A1 enumeration; out —
  versioned encrypted bundle (existing format, extended manifest:
  per-collection counts, audio asset list with hashes, dataset/
  genre-pack versions referenced, app/contract versions) and a
  restore that reports restored/skipped/conflicted per item.
- **UI states:** loading — export/restore progress with item counts,
  cancellable before write begins; empty — zero documents ⇒ export
  disabled with reason, not an empty file; error — wrong passphrase,
  truncated/corrupt bundle, newer bundle version than app: each
  named, nothing partially restored (restore is transactional per
  document, keep-both on ID conflict as cloud sync already does);
  success — manifest summary ("38 documents, 12 takes, 3 beats,
  214 entities — all included") + *double* haptic.
- **Interactions/haptics:** share-sheet export (existing bridge);
  restore via file picker; conflict resolution is keep-both by
  default with rename, never overwrite prompt per item (batch
  summary after).
- **Edge cases:** bundle from older app version (migrate on
  restore); private docs inside bundle stay encrypted under their
  own passphrase, bundle passphrase does not unlock them; audio
  file missing on disk at export (manifest marks it, UI warns
  before export, export proceeds only on explicit continue);
  storage full mid-restore (rollback, report).
- **Schema/contract:** bundle manifest v2 (additive fields; v1
  bundles still restore). No new bridge surface beyond A1
  enumeration + existing share/picker.
- **Acceptance:** fresh-install restore of fixture library
  (incl. audio/entities/snapshots/clips/settings/private docs)
  reproduces hashes for 100% of items, host-proven + one device
  round-trip in Jane's script; corrupt-bundle fixtures (truncated,
  bit-flipped, wrong passphrase, future version) all fail closed
  with zero partial writes; UI omission list matches manifest
  exactly (test compares strings to manifest data).
- **Size/deps/cut:** M. Depends on A1. **Must** (with A1, this is
  M10's non-negotiable core).

## A3. DOCX import

- **Purpose:** manuscripts arrive as DOCX; import is currently the
  weak direction (export is pro-grade). Chapter-aware import into
  novel/general (and song/screenplay as plain sections).
- **Inputs/outputs:** in — .docx via file picker (Tier B ZIP/XML
  parsing, adapter-wrapped, license recorded); out — new document:
  Heading 1/2 → chapter/part sections, Heading 3 → scene/section,
  paragraphs, strong/em, lists/checklists/links if A5 landed,
  footnotes/endnotes → notes section **[proposed]** with markers
  preserved as text; images skipped with a counted report (deferred
  in A5), never silently.
- **UI states:** loading — parse progress for >300ms files, file
  name + size shown; empty — document with no body text ⇒ honest
  "no readable text found" + what was found (e.g. images only);
  error — not a DOCX / encrypted DOCX / corrupt ZIP: named, no
  partial document created; success — import report sheet (sections
  created, lists/links kept, images/footnotes handled how) with
  Open / Done; *click* on completion.
- **Interactions/haptics:** picker only; report rows are read-only
  (no fake "fix" buttons).
- **Edge cases:** tracked changes (import accepted text, report
  count), comments (→ notes section, attributed), tables (→
  tab-joined lines, reported), RTL/CJK/emoji text preserved
  byte-exact in bodyText, 500k-word file (streaming parse, memory
  ceiling tested), duplicate title (suffix, never overwrite).
- **Schema/contract:** none new (produces standard bodyJson);
  import provenance recorded in metadata extension keys
  (`importedFrom`, `importReport` summary, bounded per v3 rules).
- **Acceptance:** fixture set (novel with chapters, screenplay-ish,
  lists/links, footnotes, tracked changes, CJK/emoji, corrupt,
  encrypted) imports to expected section tree + report counts in
  host tests; 100k-word DOCX imports <5s host profile without
  blocking UI thread >50ms slices.
- **Size/deps/cut:** M. Depends on A5 for full fidelity (degrades
  gracefully without it: lists → lines, reported). **Should** —
  first cut candidate to fund A0 overruns.

## A4. Unicode PDF with embedded open-licensed font

- **Purpose:** kill the WinAnsi-only PDF where CJK/emoji/RTL become
  "?". First deliberate exception to system-fonts-only — **Jane
  decides** (master plan §9.2); this item is build-ready only on
  his yes, including which look.
- **Inputs/outputs:** in — any document/compile set; out — PDF with
  embedded subset font (license recorded in LICENSES.md + in-app
  notices; candidate class: OFL-licensed serif/sans with broad
  coverage — specific font chosen with Jane, verified at build
  time, never assumed), correct shaping for RTL **[proposed:
  bidi reordering in our exporter; complex-script shaping only as
  far as the chosen library honestly supports, limits stated in
  export sheet]**.
- **UI states:** loading — export progress; empty — n/a; error —
  glyph missing in embedded font ⇒ fallback chain attempted, then
  visible placeholder + export report count (never silent "?");
  success — existing export sheet + font/license line.
- **Interactions/haptics:** none new; *double* on export done.
- **Edge cases:** emoji ZWJ sequences, combining marks, mixed
  RTL/LTR lines, very long documents (subset once, stream pages),
  compile sets mixing docTypes.
- **Schema/contract:** none. Font file is a bundled asset with
  provenance row (A9).
- **Acceptance:** fixture doc (CJK, Arabic RTL, Hebrew, emoji,
  combining accents) exports and text-extracts back with ≥99%
  code-point fidelity in host test; PDF opens in two independent
  readers (device check); license text present in APK.
- **Size/deps/cut:** M (S if Jane declines — then PDF limits are
  stated honestly in UI and item closes). Depends on Jane decision.
  **Should**, gated.

## A5. Document-model depth — lists, checklists, links, marks

- **Purpose:** general/journal/novel writing needs structure the
  current `section+ > paragraph|heading`, strong/em-only model
  cannot hold. Additive schema; images/footnotes deferred with
  reasons (storage/backup/privacy surface — revisit M13/M14).
  **Jane decision** (master plan §9.3): this depth now, or
  plain-by-design as a marketed stance.
- **Inputs/outputs:** in — typing/toolbar/paste/import; out —
  bodyJson blocks `bullet_list|ordered_list|checklist` (items are
  paragraphs, one nesting level **[proposed: cap depth 3]**),
  inline `link` mark (href validated: http/https/mailto/verso:
  internal doc link), marks `strikethrough|underline` joining
  strong/em. bodyText derivation defined per block (list markers
  excluded from analysis text; checklist state excluded; link text
  included, URL excluded) so rhyme/search/word-count stay clean.
- **UI states:** loading/empty n/a (editor-native); error — invalid
  URL paste stays plain text with no dialog; success — n/a.
  Checklist toggle is instant + *tick*.
- **Interactions/haptics:** toolbar buttons (button twins for any
  markdown-style shortcut: `- `, `1. `, `- [ ] ` autoformat,
  undoable as one step); Enter continues list, empty item exits;
  tap checkbox toggles (≥48dp hit area even if glyph is smaller);
  long-press link → open/copy/edit sheet; internal `verso:` links
  navigate with back-stack return. No gesture-only path.
- **Edge cases:** paste from web/DOCX (sanitize to schema, report
  nothing — paste is not import); list inside section kinds that
  forbid it **[proposed: allowed everywhere; screenplay export
  flattens to action lines, Fountain round-trip unaffected]**;
  undo/redo across list transforms; Reader/Pure Focus rendering;
  export fidelity per format (MD/DOCX/EPUB/PDF native, TXT markers,
  Fountain flatten) each fixture-tested; private docs identical
  (model is inside encrypted body).
- **Schema/contract (v4):** ProseMirror schema additive nodes/marks;
  old documents parse unchanged; new documents opened by old app
  version degrade to paragraphs without data loss (forward-compat
  test with 1.2.0 parser fixture). Analysis contract unchanged
  (bodyText rules above are the contract).
- **Acceptance:** schema round-trip fixtures (nesting cap, mixed
  marks, links) byte-stable; export matrix fixtures green; typing
  latency budget unchanged on 100k-word doc with lists; TalkBack
  announces list position + checklist state.
- **Size/deps/cut:** L. Blocks A3 fidelity, B8 (dialogue blocks
  reuse block machinery). **Must if Jane approves depth;** if he
  chooses plain-by-design, item closes and A3/B8 rescope.

## A6. Genre-pack architecture + picker plumbing

- **Purpose:** one universal engine; a genre pack is data +
  defaults, not a fork (§3). M10 builds the container; content
  lands M11 (music) → M13. Genre chosen per document, changeable,
  mixable, never locks any tool.
- **Inputs/outputs:** in — pack definitions (original authored
  data, Tier A); out — per-document `genrePackIds[]` (primary +
  secondary, e.g. country-rap, horror-comedy) driving defaults:
  section kinds offered, templates/scaffolds, analysis profile
  (which lenses preselected, §4.4), Word Lab weighting, performance
  defaults, export preset, vocabulary (bar/line/stanza/slugline).
  Every default visible and changeable; changing genre never
  rewrites existing text/sections.
- **UI states:** loading — packs are local data, instant; empty —
  no genre chosen is a valid state ("No genre — all tools, neutral
  defaults"), never forced at document creation; error — unknown
  pack id from a newer app version ⇒ neutral defaults + honest
  "genre pack not in this version" note, document fully editable;
  success — picker shows plain-language description per genre
  (what it changes, what it never locks).
- **Interactions/haptics:** picker sheet (search + grouped list,
  ≥48dp rows), primary/secondary selection, *tick* on select;
  genre chip on canvas opens picker; button twin in document menu.
- **Edge cases:** mixed packs with conflicting defaults (primary
  wins, conflict listed in picker, writer can flip); pack updates
  across app versions (defaults re-apply only to new sections/
  documents, never retroactively); private docs (genre is metadata
  inside private envelope, not plaintext column) **[proposed]**.
- **Schema/contract (v4):** `metadata.genre = {primary, secondary?,
  packVersion}` bounded/validated like other metadata; pack schema
  `{id, workspace, label, description, sectionKinds[], templates[],
  lensBundle[], wordLabWeights, performanceDefaults, exportPreset,
  vocabulary}` versioned + diffable; packs exportable as data
  files (M14 plugin surface groundwork, no plugin API yet).
- **Acceptance:** neutral-defaults document and genre document
  expose identical tool sets (test enumerates panels/commands —
  genre changes defaults/order, never availability); genre switch
  mid-document alters zero body bytes; unknown-pack fixture opens
  editable; picker passes 9-viewport + TalkBack audit.
- **Size/deps/cut:** M (architecture + picker + 2 proof packs:
  rap + one non-music, e.g. sonnet or TV pilot, to prove
  universality). Blocks B10. **Must** (architecture); proof-pack
  count is Should.

## A7. CanvasScreen decomposition + panel information architecture

- **Purpose:** `CanvasScreen.tsx` is 5,313 lines and panel sprawl
  leans on the command palette. Split into owned modules and a
  grouped tool dock so M11's new surfaces land in a structure that
  can hold them; cognitive-load budget ≤4 competing elements on the
  writing surface, top tasks ≤3 taps (§5.5.2).
- **Inputs/outputs:** in — current canvas/panels; out — modules
  (editor surface, gutter, chrome, dock, sheets) with typed props,
  no behavior change except IA: panels grouped (Write / Sound /
  Structure / Review / Export — **[proposed grouping, Jane
  confirms at design lock]**), command palette retained as
  accelerator, not the only path.
- **UI states:** unchanged per panel; dock empty state impossible
  (groups always present, unavailable tools show locked/setup-
  needed with reason, per no-fake-controls).
- **Interactions/haptics:** edge-swipe dock + visible dock button
  twin; auto-hiding chrome while typing (reappears on scroll-up/
  tap edge/pause, never mid-keystroke-burst); *tick* on dock group
  snap. Left-hand mirror toggle (§5.5.1).
- **Edge cases:** panel state restoration on reopen (A8 resumption);
  landscape two-pane vs compact sheet (same IA, different
  container); large-font 200% no clipped controls at 9 viewports.
- **Schema/contract:** none (internal). Module boundaries recorded
  in ARCHITECTURE.md; no circular imports (lint/test).
- **Acceptance:** behavior-parity test suite green before/after
  (existing vitest + new IA tests: every panel reachable ≤3 taps
  from canvas, enumerated per workspace); no file >1,200 lines in
  canvas tree **[proposed threshold]**; typing latency + cold-start
  JS budgets not regressed (measured, reported).
- **Size/deps/cut:** L. Depends on A0 findings (fit fixes land in
  the new structure, not the old). Blocks B2/B3/B8 UI. **Must**
  (decomposition); full IA regroup is Should if A0 eats the session.

## A8. Physical/mental/motion foundation (§5.5 M10 slice)

- **Purpose:** body + attention as part of the instrument, M10
  layer: reach, caret truth, flow protection, resumption,
  low-choice start, capture offloading, motion tokens.
- **Sub-items, each independently acceptable:**
  1. **Reach/targets:** frequent actions (format, undo, section
     jump, record/dictate, save state) in bottom-anchored bar/sheet,
     mirrorable; audit zero targets <48dp.
  2. **Caret tracking:** caret line always visible above keyboard,
     incl. typing at document end (Jane's 1.2.0 bug = acceptance
     test), split/floating/one-handed IME, external-keyboard
     shortcuts + discoverable cheat sheet.
  3. **Flow queue:** no non-writer-initiated UI during a typing
     burst; prompts/badges/sync/suggestions queue to pause/session
     end; session intention (one writer-chosen line) optional.
  4. **Resumption:** reopen exactly — cursor, scroll, section,
     beat/take, open panels, last lines in frame; optional 5-second
     "park this" next-move note on exit, shown before any stats.
  5. **Low-choice start:** open → writing ≤2 taps on continue path
     (continue / capture / pinned); library/templates one deliberate
     step away.
  6. **Capture offloading:** one-tap stray line/name/question from
     anywhere → per-document scratchpad/parking lot, ≤2 taps,
     ≤300ms, cursor unchanged, short motion showing where it went.
  7. **Motion tokens + FLIP:** duration/easing tokens only (lint:
     no hard-coded durations), card→canvas shared-element
     300–450ms transform/opacity, reduced-motion instant fallback,
     ambient motion zero in editor/reader.
  8. **Contrast/eyes:** numeric audit both themes in CI (text
     ≥4.5:1, UI ≥3:1, body target 7:1), line length 45–80 chars on
     large screens, 200% text resize without loss.
  9. **Break nudge:** optional, after 20–25min continuous writing,
     peripheral, dismissible, suppressed <10s after keystroke, no
     health claims, off respected forever.
- **Inputs/outputs:** settings persisted via A1 (private-safe);
  resumption state per document (not private-derived plaintext:
  stored inside A1 with same privacy as document).
- **UI states:** each surface per §0; capture empty state explains
  parking lot in one line; resumption with deleted document ⇒
  low-choice start, no error dialog.
- **Interactions/haptics:** capture = *click* on save; chrome
  hide/show no haptic (ambient); dock snap *tick* (A7).
- **Edge cases:** process death between park-note and exit;
  keyboard resize/rotation mid-burst; reduced-motion toggled
  mid-transition (finish instantly, same end state); TalkBack
  focus order after FLIP (focus lands on editor, announced).
- **Schema/contract:** settings keys + `resume_state` in A1 store;
  motion token file is the single source (lint-enforced).
- **Acceptance:** numbers above as tests: resume-to-editable <2s
  exact position; open→writing ≤2 taps; capture ≤2 taps/≤300ms/
  cursor unchanged; injected-event test proves zero interruptions
  during typing burst; contrast audit green both themes; 9-viewport
  × 200% font no clipped controls; caret-at-end device test.
- **Size/deps/cut:** L total, splittable per sub-item. Depends on
  A1 (settings/resume storage), A7 (chrome/dock). **Must:**
  1,2,3,4,7. **Should:** 5,6,8 (8's audit Must, fixes Should).
  **Could:** 9.

## A9. Dataset/provenance/license-lane plumbing (§4.5, §4.14 M10 slice)

- **Purpose:** every dataset row carries provenance
  {source, license lane, era/school, register/variety, confidence}
  so LICENSES.md + in-app attribution are generated, license lanes
  stay physically separated (permissive core / CC BY-SA silo /
  original / user-local), and no copyrighted/NC/GPL/LGPL text can
  enter the APK unnoticed. M11 datasets land on this, not beside it.
- **Inputs/outputs:** in — Python compilers over pinned source
  versions (source + version + hash recorded); out — versioned
  binary datasets + provenance manifest + generated LICENSES.md
  section + in-app notices data; diff report per dataset update.
- **UI states:** notices screen lists each dataset, license, source,
  version (loading instant/local; empty impossible once shipped;
  error — manifest missing ⇒ build failure, not runtime state).
- **Interactions/haptics:** read-only list, tap row → license text;
  no external links required offline (URLs shown as text).
- **Edge cases:** silo dataset absent/dropped ⇒ app fully functional
  on permissive core (tested by building without silo); provenance
  incomplete row ⇒ compiler fails, dataset does not ship.
- **Schema/contract:** dataset manifest schema v1; per-field
  provenance shape defined here, populated fully in B5 (§4.16).
- **Acceptance:** license scan (automated + register review) proves
  no study-only text (Oxford/MW/Cambridge/Green's/Urban Dictionary/
  Partridge), no CC BY-SA/NC/GPL/LGPL material outside the silo,
  attribution matches LICENSES.md exactly; silo-drop build passes
  full test suite.
- **Size/deps/cut:** M. Blocks B5, B14. **Must.**

## A10. Contract v4 + migration/rollback harness

- **Purpose:** one coordinated contract step carrying A1/A5/A6
  schema, with proof old documents open and downgrade refuses
  cleanly.
- **Acceptance:** migration fixtures from every shipped version
  (0.1.0–1.2.0 shapes) open/edit/save; rollback test: v4 data read
  by v3 parser fixture degrades or refuses, never corrupts;
  golden vectors extended, C++/Python/TS parity green; CONTRACT.md
  updated by coordinator only.
- **Size/deps/cut:** S–M, coordinator lane. Depends on A1/A5/A6
  shapes freezing. **Must.**

**M10 sequence:** A0 triage (parallel with A1) → A1 → A2; A5/A6/A9
parallel lanes; A7 after A0 fit findings; A8 on A1+A7; A3/A4 fill
remaining capacity in that order; A10 freezes at checkpoint.
**M10 exit:** Jane P0 pass, A1+A2 proof, suites green and grown,
STATE/CHANGELOG/LICENSES updated, push queued for Jane.

---

# M11 — Rhyme, sound, scene: the flagship overhaul (1–2 sessions)

Goal: the best rap/lyric writing surface on Android, and the
genre-aware song workspace for every music genre — without becoming
only-for-rap: rhyme/sound machinery serves poem, spoken word,
musical theatre, and (where the writer enables it) any workspace.
Split if needed: **M11a** = B1–B7 (color/Word Lab/dictionary,
Jane's headline ask, master plan §8 priority 2); **M11b** = B8–B15
(scene/genre/performance, priority 3). Does not do: AI lyric
generation/autocomplete, public feed, DAW features (pitch/tuning/
mixing stay out).

## B1. Rhyme/prosody analyzer v2 (C++ core, Python parity)

- **Purpose:** phonetic truth under the colors: families, chains,
  density, meter — deterministic, offline, identical in C++ (shipped),
  Python (reference), TS (rendering only, never reimplementation).
- **Inputs/outputs:** in — section text (bodyText lines), strictness,
  manual link/unlink overrides, slang/user pronunciations, variety
  profile (rhotic/non-rhotic etc., §4.10), lens bundle; out — per
  line: syllables, stress pattern, end word, rhyme spans
  {startChar, endChar, familyId, kind: perfect|near|assonance|
  consonance|identical|eye, strength 0–1, position: end|internal,
  chainId?, syllableTicks[]}, scheme letter, density; per section:
  families, scheme string, multi count, drift vs section median.
  Family = rhyme suffix from last primary-stressed vowel to word
  end (CMUdict anchor; fallback secondary stress → last vowel).
  Estimated pronunciations (OOV heuristic) flagged `estimated:true`
  on every span they touch (§4.16) — never silently settled.
- **UI states:** n/a (engine); consumers define theirs. Dictionary
  absent/invalid ⇒ heuristic fallback labeled estimated (existing
  behavior preserved), never crash.
- **Interactions/haptics:** n/a.
- **Edge cases:** heteronyms (REcord/reCORD — both pronunciations
  considered, best-fit chosen, ambiguity exposed to Why); eye
  rhyme (love/move) classified eye, no highlight; identical
  repeated word = neutral, not rhyme; ad-libs/parentheticals
  internal-only; code-switching lines (per-span language/variety
  tag, no error flags — bias test); numbers/symbols/emoji in lines;
  100k-word document (section-scoped analysis, incremental by
  dirty section); overlapping chains (stronger = rail, second =
  top tick, §2.4).
- **Schema/contract (v5 analysis):** request gains
  `{strictness, overrides[], varietyProfile, lensIds[]}`; result
  spans as above; schemaVersion bumped, v4 request still answered.
  Overrides persist in document (B4), analyzer is pure function of
  (text, dictionary version, overrides, profile) — cache key
  includes all four.
- **Acceptance:** known-case suite green in C++/Python/TS:
  perfect/slant/assonance/consonance/eye/identical, internal,
  multisyllabic chain (≥2 syllables, one rail), overlapping,
  dead-ending (B6), heteronym, dialect/code-switch fixtures with
  zero error flags; rhyme analysis <100ms per section (host budget,
  existing), typing never blocked (analysis off keystroke path,
  §0 freeze); golden vectors authored before implementation.
- **Size/deps/cut:** L. Depends on A9 (dataset lanes), A10.
  Blocks B2–B6. **Must.**

## B2. Rhyme color-coding rendering overhaul (§2)

- **Purpose:** color as the fast channel, never the only channel:
  tail-only highlighting a writer can read at a glance in any
  vision, theme, or grayscale screenshot.
- **Inputs/outputs:** in — B1 spans + display settings; out —
  editor decorations: colored 2dp underline (body-color text
  default), optional vivid syllable color, optional 12–18% alpha
  tint; per family a distinct underline pattern (solid, dashed,
  dotted, double, wavy, dash-dot, solid+tick) + scheme letter.
  Palette Okabe–Ito (`#E69F00, #56B4E9, #009E73, #F0E442, #0072B2,
  #D55E00, #CC79A7`), two renderings (dark graphite / light paper),
  slot 1 orange = amber brand anchor for dominant family,
  blue/orange first; alternatives Tol Muted and Mono-amber
  (patterns+letters only; print/export fallback). Stable local
  assignment: first-appearance order in section, default window
  16 lines, recycle only after ≥8 lines absent, cap 7 simultaneous
  families (oldest inactive dims to neutral, letter kept), dominant
  family pinned to slot A, reassignment only on idle.
  Perfect/slant = intensity, not new hues: perfect full solid;
  near (voicing pair, ±-s/-t/-d) 75%; assonance 55% dotted, vowel
  letters only when syllable split confident; consonance 55%,
  coda letters only; identical word neutral chip; eye rhyme no
  highlight. Internal rhyme one weight lighter, stricter mid-line
  threshold; multi chain continuous rail + syllable ticks;
  density guardrail: >60% syllables highlighted in a bar auto-steps
  internal highlights down one level.
- **UI states:** loading — decorations appear after idle analysis,
  cross-fade ≤150ms, no spinner on text; empty — no rhymes found
  is a neutral state (gutter `–`), never an error or grade;
  error — analyzer failure leaves text plain + one quiet notice
  with retry, writing unaffected; success — n/a (ambient).
  Independent toggles: colors / letters / patterns-only / heatmap /
  stress / slant; defaults per workspace (rap: colors+letters+
  heatmap; poem: letters+stress available; novel/journal: off;
  all changeable, genre pack preselects only).
- **Interactions/haptics:** tap underlined tail → family popover
  (members, kind, Why, link/unlink — B4); long-press word →
  dictionary sheet (B5); strict↔loose slider (B3) re-runs analysis
  on release, *tick* at detents (perfect-only / +near / +assonance);
  no gesture required for any of it (popover also via gutter letter
  tap and via menu with cursor in word).
- **Edge cases:** family churn while editing (stability rule +
  idle-only reassignment; caret line never recolors under caret);
  syllable-boundary low confidence ⇒ whole-syllable underline
  fallback; 200% font / narrow foldable (underline scales, gutter
  collapses to letters only **[proposed]**); RTL lines (underline
  follows logical order); Reader/Pure Focus honor toggles.
- **Schema/contract:** display settings in A1 settings store,
  per-workspace defaults + per-document override; no bodyJson
  change (decorations are derived).
- **Acceptance:** grayscale screenshot reconstructs scheme
  (automated: render fixture, desaturate, letters+patterns still
  distinguish all families); contrast verified numerically per
  slot both themes (text ≥4.5:1, meaningful non-text ≥3:1, no
  rounding up); typing-freeze test green (no recolor <700ms after
  keystroke); family-stability fixture: editing line 12 does not
  reassign families on lines 1–8; guardrail fixture steps down at
  >60%; TalkBack reads letters, never colors.
- **Size/deps/cut:** L. Depends on B1, A7. **Must** (M11a core).

## B3. Legend, scheme chip, heatmap gutter, stress overlay, slant slider

- **Purpose:** make the system legible and controllable without
  cluttering the lyric: explain itself from the writer's own text.
- **Inputs/outputs:** legend sheet — per family: letter, pattern
  swatch, example words from user's text ("A — night/light/flight
  — perfect ×3"), kind counts, Why link; scheme chip per section
  (`AABB · 4 families · 2 multis`, expandable grouped in 4s,
  letters reset per section, continuous-across-song setting for
  sonnet/poem); right-gutter letter per line, unmatched `–`;
  left-gutter density heatmap (rhyming syllables ÷ total per bar,
  slant = 0.5, 5 discrete steps, amber sequential ramp with cividis
  alternative, cell size also encodes step, tap shows number);
  stress overlay off by default (amber dot primary, hollow
  secondary; poem scansion `˘ ´` + foot dividers + meter label only
  when confident; rap beat grid 4 columns/bar in analysis/
  performance view; stress above, rhyme below — no collisions).
- **UI states:** legend empty — "No rhyme families yet in this
  section" + how families form (one line); heatmap empty — neutral
  cells, not zeros-as-failure; error — inherits B2 plain-text
  fallback; success n/a.
- **Interactions/haptics:** chip tap expands/collapses (*tick*);
  heatmap cell tap → number + line jump; slider detents *tick*;
  all reachable via dock (A7) + palette; sheet dismiss swipe +
  button twin.
- **Edge cases:** section with >7 families (legend lists dimmed
  families with letters); heatmap in non-song workspaces only if
  writer enabled rhyme layer; meter label suppressed below
  confidence threshold (no fake certainty).
- **Schema/contract:** settings only (A1); scheme/heatmap derived
  from B1 output.
- **Acceptance:** legend examples always from current document
  (test: no example word absent from text); scheme string matches
  B1 letters on fixtures incl. ABCB visibility; heatmap values
  match hand-computed fixtures (slant=0.5); stress overlay zero
  overlap with underlines at 200% font (layout test).
- **Size/deps/cut:** M. Depends on B1/B2. **Must:** legend, chip,
  gutter letters, slider. **Should:** heatmap, stress overlay
  (stress becomes Must if poem slice pulls forward).

## B4. Word Lab depth

- **Purpose:** find the next word without leaving the line: phrase
  rhymes, collect basket, similarity control, frequency honesty,
  manual control that survives edits.
- **Inputs/outputs:** in — target word/phrase (cursor, selection,
  or typed), strictness, syllable constraint, genre/variety
  profile; out — ranked candidates grouped by kind (perfect /
  near / slant / assonance / multi-word phrase rhymes generated
  originally over CMUdict), common-bold / rare-dimmed frequency
  ranking (named frequency source, §4.14), syllable-matching
  synonyms (OEWN + CMUdict syllable filter), definitions/etymology
  layer/register tags per candidate (B5 data), collect basket
  (pin candidates across searches, insert from basket), similarity
  slider perfect→slant→assonance with plain-language chips.
  Manual link/unlink: force two tails into one family or split
  them; slang/user pronunciation editor (phoneme picker from
  ARPAbet + "sounds like ___" shortcut) — both persist in document
  and survive edits/reopen/backup.
- **UI states:** loading — results <50ms from B5 index, no spinner
  for local search; empty — no candidates at current strictness ⇒
  nearest slant shown labeled as such + loosen-slider action,
  never dead end; error — dictionary unavailable ⇒ honest
  setup-needed state, basket still works; success — insert
  replaces selection / inserts at cursor, cursor lands after word,
  undo one step, *click*.
- **Interactions/haptics:** bottom sheet (phone) / side panel
  (large), keyboard-aware, one-thumb; swipe candidate → basket
  with button twin (pin icon); tap candidate → preview definition;
  long-press → Why/provenance; basket drag reorder + button twins.
- **Edge cases:** OOV target (estimated pronunciation, labeled,
  user can correct — correction feeds overrides); phrase rhyme
  explosion (rank + cap with "show more", deterministic order);
  private document (Word Lab fully local, basket inside private
  envelope); candidate insertion mid-word selection (replace
  exactly selection).
- **Schema/contract (v5):** document-persisted
  `rhymeOverrides {links[], unlinks[], pronunciations{word:
  phonemes[]}}` in A1 collection keyed by doc; basket per document
  (A1), private-aware. Analyzer consumes overrides (B1).
- **Acceptance:** phrase-rhyme fixtures (known multi-word matches
  found, ranked above single-word slant at same strictness);
  link/unlink/pronunciation survive edit + reopen + backup restore
  (round-trip test); insert preserves cursor/selection contract;
  frequency ranking matches named source order on fixture set;
  basket persists per document, never leaks across private/public.
- **Size/deps/cut:** L. Depends on B1, B5 index. **Must:**
  grouping, slider, basket, link/unlink, pronunciation.
  **Should:** phrase rhymes, syllable synonyms. **Could:**
  frequency bold/dim (needs B5 frequency data verified).

## B5. Dictionary quick-search (<50ms) + one-tap lookup + verification pipeline

- **Purpose:** dictionary as writing tool, not reference book
  (§4.15): finding a word never breaks a line. Datasets per §4.12
  register — permissive core (Open English WordNet CC BY 4.0,
  Webster 1913 PD labeled "1913", Moby PD, CMUdict BSD-2, SCOWL
  ≤70, ENABLE PD, Google 1-grams CC BY, Tatoeba CC BY) + CC BY-SA
  silo (Wiktionary via wiktextract, quotations dropped) physically
  separated (A9); slang v1 = PD historical core (Grose, Matsell,
  Hotten, Barrère & Leland, Farmer & Henley, Ware — edition
  verified, later forewords stripped, period glosses in marked
  "historical definition (year)" field beside modern original gloss
  + content note) + Wiktionary slang senses in silo + our original
  lexicon rules (§4.13: two attestations, era/region/register tags,
  origin community credited separately from spread, audience-risk
  labels, confidence + review date; build fails without
  attestation+tags). Copyrighted dictionaries (Merriam-Webster,
  Cambridge, Oxford/OED, Green's, Urban Dictionary, Partridge)
  are **reference-only** under §4.17 clean-room workflow — never
  ingested, never scraped, no API dependency.
- **Inputs/outputs:** search modes on one surface: typed
  prefix/infix; fuzzy (edit distance/transposition — "recieve"
  finds *receive*); phonetic/sound-alike (type how it sounds, or
  "sounds like" from a word — CMUdict phoneme index, original
  Soundex/Metaphone-class fallback for OOV); rhyme search (B4);
  meaning search (synonym/antonym/semantic field, OEWN); pattern
  search (starts/ends/contains, syllable count, stress pattern,
  strata/register/era filters); one-tap from editor — long-press
  or select any word in any workspace → sheet with definition,
  pronunciation, syllables/stress, rhymes, synonyms, etymology
  layer, register tags, insert/replace, without losing cursor/
  selection; recents + favorites + "looked up in this document";
  voice input where platform offers it (optional, never required).
  Ranking: frequency × register match × variety-profile match ×
  recency, exact/prefix first, then fuzzy. Every field carries
  per-field provenance + confidence (§4.16): single-source labeled
  ("one source — treat with care" in Why), conflicts kept as
  tagged variants (REcord/reCORD, rhotic/non-rhotic, US/UK all
  correct; profile decides display order), estimated marked
  everywhere including rhyme coloring.
- **UI states:** loading — search-as-you-type from first character,
  index lazy-loaded/memory-mapped so cold start pays nothing until
  first lookup; first-lookup index warm-up >300ms shows skeleton
  rows with exact geometry; empty/no-result — nearest spellings +
  sound-alikes + "add as your word" (user-local entry, labeled
  "your entry", never merged into shipped lexicon); error — silo
  dataset absent ⇒ core results with honest coverage note, never
  failure; success — insert/replace per B4 contract, *click*.
  Results virtualized, no layout shift under thumb while typing.
- **Interactions/haptics:** bottom sheet / side panel by size
  class, ≥48dp rows, keyboard-aware; swipe result → favorite with
  button twin; "this looks wrong" per entry → local report feeding
  editorial queue (no account, no network).
- **Edge cases:** heteronyms/eye-rhymes/dialect forms/slang with
  era-region tags/recent coinages/source-disagreement words
  (golden set, below); private documents (lookup local, recents
  for private docs stored private or not at all **[proposed: not
  stored]**); large font 200%; split-screen keyboard.
- **Schema/contract:** build-time compiled indexes shipped with
  datasets — SQLite FTS5 (text), compact trie/prefix index,
  phoneme-key index (rhyme tail + full pronunciation),
  deletion-neighborhood/BK-tree fuzzy index; indexes are derived,
  regenerated per pinned dataset version (A9), version-stamped;
  entry schema `{headword, variants[], pos[], senses[{gloss,
  register, era, region, examples[]}], pronunciation[{phonemes,
  variety, estimated}], syllables, stress, etymology{strata,
  donor, root}, frequency{rank, source}, provenance per field}`.
  Verification pipeline (§4.16–4.17) in Python compilers:
  cross-check each field across independent open sources,
  confidence from agreement, conflict flags to editorial queue,
  reference-verification log for residual gaps (facts only, gloss
  written originally from factual note, provenance records
  "fact verified against [reference], [date]; gloss original").
- **Acceptance:** **keystroke→results p95 <50ms** over fixed query
  set on shipped index (host benchmark; budget failure = build
  failure) + device spot-check in Jane's script; fuzzy/phonetic/
  pattern fixtures pass ("recieve"→receive, sound-alike set,
  stress-pattern set); golden test set (hand-verified hard cases)
  asserted field-by-field in CI — dataset update changing a golden
  field fails build until human reviews diff; 100% shipped fields
  carry provenance; no estimated value displayed without marker
  (UI audit); license scan green (A9) incl. slang attestation gate;
  one-tap lookup preserves cursor/selection exactly (test).
- **Size/deps/cut:** XL → split B5a index+search surface (L),
  B5b dataset compile+verification+slang v1 (L). Depends on A9,
  B1. **Must:** B5a + permissive core + golden set. **Should:**
  silo integration, slang PD core. **Could:** pattern-search
  filters beyond syllable/stress, voice input.

## B6. Density/flow views + dead-ending hints

- **Purpose:** component metrics the writer reads against their
  own arc — no single grade, ever (unbiased rule).
- **Inputs/outputs:** per section/bar: rhyme density, internal/
  multi counts, syllable count + drift vs section median, stress
  placement vs beat grid (flow map: stress × subdivision, pocket
  on/ahead/behind, subdivision shifts 8ths/16ths/triplets — M-L8
  descriptive profiles, era/style lenses comparable, not ranked);
  dead-ending detection: end word with near-zero perfect-rhyme
  partners in dictionary ⇒ hint before the writer paints into a
  corner, with slant exits offered; near-miss hints (one phoneme
  from perfect) labeled as choice, not error.
- **UI states:** empty — section too short ⇒ metrics show counts
  only, no drift claims; error — B2 fallback; success n/a.
  Draft mode hides all of it (generation/review separation,
  §5.5.2); review mode is deliberately entered.
- **Interactions/haptics:** tap bar in flow view → jump to line;
  lens switcher (era/style profile) *tick* per detent; hints
  dismissible per line, dismissal remembered in document.
- **Edge cases:** free-verse/spoken-word sections (flow metrics
  available, beat-grid assumptions labeled); slant-heavy writing
  never flagged as low quality (density counts slant 0.5, copy
  audit: no graded/loss-framed strings).
- **Schema/contract:** derived from B1; dismissed hints in A1
  per-document collection.
- **Acceptance:** metrics match hand-computed fixtures; dead-end
  fixture set (known rhyme-poor endings flagged, rhyme-rich not);
  string audit: zero grade/score/loss copy in surfaces; draft
  surface contains zero evaluative elements (audit).
- **Size/deps/cut:** M. Depends on B1. **Should** (density/flow
  Must if B3 heatmap ships, to explain it; dead-ending Could).

## B7. Colored sheet export (PNG/PDF)

- **Purpose:** share the scheme: lyric sheet with rhyme colors/
  letters/patterns as the writer sees them — identity from their
  own writing.
- **Inputs/outputs:** in — song/poem document + toggle state;
  out — PNG (share sheet) and PDF (existing exporter + decoration
  layer), Mono-amber pattern/letter fallback for print; legend
  included on sheet; private documents export only when unlocked,
  with explicit confirm (existing export guards).
- **UI states:** loading — render progress for long sheets; empty
  — no families ⇒ sheet still exports, legend omitted, no fake
  colors; error — render failure named, document untouched;
  success — share sheet / saved confirmation, *double*.
- **Interactions/haptics:** export sheet options (colors/letters/
  patterns/heatmap on-off, theme paper/graphite) with live preview
  thumbnail; button-only flow.
- **Edge cases:** very long songs (paginate PDF, PNG height cap
  with honest notice + PDF suggestion); 200% font settings do not
  distort export (fixed export typography); grayscale print
  reconstructs scheme (B2 test reused on export render).
- **Schema/contract:** none new; decoration data from B1.
- **Acceptance:** export fixture renders families/letters/patterns
  matching editor state; grayscale reconstruction passes on PNG;
  private-locked export blocked with locked state, not silent
  plain export.
- **Size/deps/cut:** M. Depends on B2. **Should.**

---

## B8. Scene / character / dialogue blocks, voice tags, letter mode

- **Purpose:** the unit of composition is the scene (§1): who is
  speaking, to whom, where — for storytelling rap, musical theatre,
  country story songs, folk ballads, gospel testimony, spoken word,
  and reusable in novel/screenplay/journal. One writer profile
  among many (§4.0.2); nothing here assumes Jane's style.
- **Inputs/outputs:** block types inside sections **[proposed:
  section attrs + block attrs, not new top-level nodes]**:
  scene block {location?, time?, characters[]}, dialogue block
  {speaker, addressee?, voiceTag}, narration block; per-line
  voice/perspective tag override; letter mode {addressee,
  salutation/sign-off structure, state: unsent|sent|answered}
  as section kind usable in song/journal/novel/screenplay.
  Voice tags are writer-named, colored from a neutral categorical
  set distinct from rhyme palette (voice = left spine, rhyme =
  underline — never competing channels).
- **UI states:** empty — new scene block prompts location/speaker
  inline, skippable, never modal; error — deleting a character
  with dialogue ⇒ blocks keep name as text label, reported once;
  success n/a. Locked-private per §0.
- **Interactions/haptics:** block-type menu from section header +
  palette; speaker picker (recent speakers first, ≥48dp); swipe
  block → change speaker with button twin; *tick* on speaker
  change. TalkBack announces speaker before line.
- **Edge cases:** impersonation (speaker ≠ voiceTag — narrator
  performing another voice, both recorded); chorus/group speaker;
  export: take sheet + TXT/MD show speaker labels, Fountain export
  maps dialogue blocks to character/dialogue elements, DOCX/EPUB
  styled paragraphs — each fixture-tested; rhyme analysis spans
  blocks within section (families don't reset at speaker change
  unless writer sets per-voice view, B9).
- **Schema/contract (v5):** section attrs gain
  `scene?{location,time}`, block attrs `speaker?/addressee?/
  voiceTag?`, section kind `letter` + attrs
  `letter?{addressee,state}`; characters registry per document in
  A1 (name, voiceTag default, notes — private-aware, feeds M12
  codex later). Old parsers degrade blocks to paragraphs.
- **Acceptance:** two-voice scene-song fixture: create, tag,
  export take sheet + Fountain + TXT with labels intact; letter
  round-trip across song/journal; character-delete fixture keeps
  text; TalkBack script reads speaker/line correctly.
- **Size/deps/cut:** L. Depends on A5 block machinery, A1.
  **Must** (M11b core). Letter mode Should within it.

## B9. Performance marks, tension arc, ending state, motif tracker, per-voice profiles

- **Purpose:** delivery and shape as first-class data (§1.3):
  breath/pause/push/hold/flat/whisper/shout/pitch marks rendered
  in gutter, exported in take sheet, never cluttering lyric;
  arc the writer sketches; endings tracked; motifs followed
  across perspective shifts; rhyme viewed per character voice.
- **Inputs/outputs:** marks anchored to line+offset
  {kind: breath|longPause|push|hold|flat|whisper|shout|pitchUp|
  pitchDown, lineId, offset}; tension/energy arc lane over
  sections (writer-set points calm→build→crash, 0–1, per section,
  optional per block); ending state per document/section
  {resolved|ambiguous|cliffhanger|finalWordEvent} + alternate
  endings as branches (existing snapshots/branching surfaced for
  songs); motif tracker {phrase, occurrences[] with context,
  perspective tag per occurrence}; per-voice rhyme profile (B1
  filtered by voiceTag: families/density per voice).
- **UI states:** arc empty — flat neutral lane with "sketch your
  arc" affordance, no inferred emotion scoring ever (writer tags
  only); motif empty — how to mark, one line; error — mark anchor
  lost after heavy edit ⇒ mark listed as orphaned with reattach/
  delete, never silently dropped; success — mark placed *tick*.
- **Interactions/haptics:** mark palette from gutter tap + menu
  twin; arc points drag vertically, button steppers twin
  (±0.1, TalkBack adjustable); motif: select phrase → "track as
  motif", occurrences highlighted, tap occurrence → context list;
  density heatmap + syllable drift readable against arc (B3/B6).
- **Edge cases:** marks survive line edits (offset remapping,
  orphan rule above); marks excluded from bodyText/analysis/
  word count; export includes marks only in take sheet /
  performance export, optional in TXT/MD (writer choice);
  symbolism/continuity notes attach to lines/sections
  (private-capable, exportable or not — writer choice; full codex
  is M12).
- **Schema/contract (v5):** A1 collections `performance_marks`,
  `motifs`, `arc_points` keyed by doc/section/line stable IDs
  **[proposed: line IDs assigned in bodyJson block attrs so
  anchors survive reorder]**; ending state in metadata extension.
- **Acceptance:** mark place/edit/reorder/export round-trip
  fixture; orphan fixture surfaces, not drops; arc renders from
  writer points only (test: no arc without writer input); motif
  occurrences exact-match + writer-confirmed variants, context
  list correct across sections; per-voice profile numbers match
  B1 filtered fixtures.
- **Size/deps/cut:** L, splittable: marks+arc (M), ending+motif+
  per-voice (M). Depends on B8 (voices), A1. **Must:** marks, arc.
  **Should:** ending state, motif, per-voice.

## B10. Music genre packs (all genres) + chord/key/capo metadata

- **Purpose:** §3.1 as data: rap/hip-hop, R&B/soul, pop,
  rock/metal, country, folk/Americana, jazz/blues, EDM/dance,
  gospel, musical theatre, singer-songwriter/indie, Latin/
  reggaetón, K-pop, Afrobeat — conventions as defaults, never
  gates. Examples: blues template inserts AAB sections; theatre
  links song to script scene + reprise tracking; pop analysis
  checks hook title placement; R&B melisma vowel lens; EDM
  drop/build + loop-length sections; gospel call-and-response +
  vamp sections; bilingual packs must not punish code-switching
  (pronunciation overrides per language tag).
- **Inputs/outputs:** pack content per A6 schema: section kinds,
  original templates/scaffolds (deletable, never mandatory, no
  copied template text), analysis profile (lens bundle §4.4),
  Word Lab weighting, performance defaults, export preset,
  vocabulary. Chord/key/capo as optional section metadata
  {chords[], key, capo, tuning?} with transpose (semitone math,
  Nashville-number view) — metadata, not a chord-chart clone.
- **UI states:** picker per A6 (plain-language descriptions);
  template insert preview before applying; error — template into
  non-empty document inserts as new sections, never overwrites;
  success — sections added, undoable as one step, *click*.
- **Interactions/haptics:** genre chip → picker; transpose stepper
  ±1 semitone *tick* per step, key display updates live; chord
  entry via picker grid + typed entry twin.
- **Edge cases:** mixed genre (country-rap) default conflicts per
  A6 rule; transpose across enharmonic spellings (key-aware
  respelling, writer override); capo math correctness fixtures;
  genre change never rewrites existing sections/metadata.
- **Schema/contract:** pack data files (Tier A authored), section
  attrs `music?{chords,key,capo}` additive v5.
- **Acceptance:** every §3.1 genre has a pack with template +
  analysis profile + vocabulary (checklist test); identical tool
  availability across packs (A6 test re-run per pack); transpose/
  capo/Nashville fixtures exact; code-switch fixture produces no
  error flags under Latin/K-pop/Afrobeat packs; templates contain
  zero copied text (authored-data review + license scan).
- **Size/deps/cut:** L (content-heavy, parallelizable per genre
  group). Depends on A6, B14 lens bundles. **Must:** architecture
  filled for all listed genres at template+profile level.
  **Should:** deep per-genre analysis (hook-title, melisma lens).
  **Could:** reprise tracking depth (theatre).

## B11. Performance Booth evolution + rehearsal (memory) mode

- **Purpose:** perform from the phone: BPM scroll, bar-step
  practice, beat dots, breath marks (B9), loop sections,
  tap-zone/volume-key controls, wake-lock; plus spaced rehearsal
  for lyrics/lines (§5.5.2).
- **Inputs/outputs:** in — document, BPM/key, beat asset, section
  loop range, marks; out — legible performance view (5–10
  words/line, current+next bar legible at 60cm), scroll locked to
  beat grid, drift-corrected; rehearsal mode: writer selects
  pieces, cue→recall→reveal at line/bar/stanza/scene level,
  progressive hiding, cadence backward from chosen performance/
  recording date (spacing ≈10–20% of retention interval), no
  overdue queues/punishment, feedback = original text neutrally,
  never a score.
- **UI states:** loading — beat decode progress; empty — no beat
  attached ⇒ metronome-only Booth, honest label; error — audio
  focus loss / route change pauses scroll, resume affordance,
  position kept; success — loop/section complete *double*
  (optional, off in performance by default **[proposed]**).
- **Interactions/haptics:** large tap zones (left/right half:
  back/forward bar), volume-key stepping (opt-in, stated),
  swipe section + button twins, pinch text size + stepper twin;
  beat dots visual, haptic beat only if writer enables (never
  default — vibration while performing is the writer's choice);
  wake-lock only in Booth.
- **Edge cases:** BPM change mid-loop (re-grid from next bar);
  irregular sections (pickup bars, held lines — bar durations
  writer-adjustable per section); incoming call/notification
  (pause, exact resume); rehearsal missed days ⇒ no penalty
  state, cadence recomputes.
- **Schema/contract:** Booth settings + rehearsal schedule in A1;
  bar-duration overrides in section attrs v5.
- **Acceptance:** BPM drift ≤1 frame over 16 bars at 90 BPM (host
  test, master plan); legibility fixture at 60cm spec (type size/
  words-per-line measured in layout test); rehearsal scheduling
  matches spacing rule on fixtures; pause/resume exact position
  after simulated audio-focus loss.
- **Size/deps/cut:** L. Depends on B9 marks, existing audio.
  **Must:** BPM scroll, loop, tap zones, wake-lock, legibility.
  **Should:** rehearsal mode, volume-key control.

## B12. Take pinning/comping, beat trim/loop, intro markers

- **Purpose:** take timing respected (§1.3): line-level pinning and
  comping without retiming; intro/voice-entry markers on beat
  timeline. Existing section-pinned takes + encrypted private
  takes/beats are the base.
- **Inputs/outputs:** in — takes (audio assets, A1 indexed), beat
  asset; out — comp = ordered take segments pinned to lines/bars,
  playback/export of comp as one file; beat trim/loop points
  {startMs, endMs, loop} non-destructive; markers
  {kind: intro|voiceEntry|section, atMs} on timeline.
- **UI states:** loading — waveform decode progress (own rendering,
  no external assets); empty — no takes ⇒ record affordance, no
  fake waveform; error — missing/corrupt audio file named, comp
  keeps placeholder segment, export warns before proceeding;
  success — pin/comp save *click*, export *double*.
- **Interactions/haptics:** drag segment edges (snap to bar grid,
  *tick* at snap) + numeric stepper twins; tap line → play pinned
  take; long-press take → pin/unpin/replace sheet. No retiming/
  pitch controls exist (not fake — absent, DAW stays out).
- **Edge cases:** private takes stay encrypted through comp/export
  (export of private comp requires unlock + confirm); take longer
  than bar (overflow shown, never auto-trimmed silently); beat
  loop click-free crossfade **[proposed: 5ms equal-power]**;
  storage full during record (take preserved partial, labeled).
- **Schema/contract (v5):** A1 collections `take_pins`,
  `comps`, beat asset metadata extension; audio files unchanged.
- **Acceptance:** comp playback/export sample-accurate segment
  order on fixture takes (host); trim/loop non-destructive
  (original hash unchanged); private comp export blocked locked;
  marker positions survive beat trim (relative remap fixture).
- **Size/deps/cut:** L. Depends on A1 audio index, B8 lines.
  **Should** (Must if Jane's device verdict centers recording).

## B13. Freestyle prompt deck

- **Purpose:** offline, original prompts for freestyle/writing
  sprints — capture multiplier, not generation.
- **Inputs/outputs:** in — deck selection (genre-neutral +
  genre-tagged decks, all original authored prompts), timer
  optional; out — prompt card, one-tap start writing (new section
  or scratchpad capture A8), prompt history per document.
- **UI states:** empty — deck exhausted ⇒ reshuffle offer, honest;
  error n/a (local data); success — writing started, prompt
  pinned as section label (editable/deletable).
- **Interactions/haptics:** swipe next prompt + button twin,
  *tick* on draw; timer end *double*, never modal.
- **Edge cases:** prompts never inserted into lyric text without
  writer action; no prompt favors one genre/style as correct
  (copy audit, unbiased rule).
- **Schema/contract:** prompt data Tier A; history in A1.
- **Acceptance:** deck data license/authored review; start-writing
  ≤2 taps from card; timer suppresses during typing burst (§0).
- **Size/deps/cut:** S. No deps beyond A8 capture. **Could.**

## B14. Knowledge engine v1 (music) + lens picker + Why inspector

- **Purpose:** §4 v1 for song: M-L3 scales/modes/melodic
  frameworks, M-L5 harmony schools (modal/jazz/pop/transformational
  incl. neo-Riemannian PLR), M-L7 rhythm/groove, M-L8 rap flow,
  M-L9 form — as alternative lenses with original explanations,
  never a ranking; Western tonality labeled one local system among
  many; maqam/raga/gamelan as melodic frameworks (path/emphases/
  ornaments), authored approximation labeled as such.
- **Inputs/outputs:** in — document key/genre/sections/chord
  metadata, chosen lens; out — scale/mode dictionary entries
  {pitch set cents-accurate, era/genre/region tags}, chord-scale
  pools, progression suggestions **by chosen lens** labeled with
  its school, PLR neighbor explorer, substitution suggester,
  form templates AABA→build/drop, groove pattern library as
  rhythmic facts (swing ratios, clave, tala), flow metrics (B6).
  Why inspector on every color/flag/suggestion/template: tradition/
  school, assumptions, where it doesn't apply, how to turn it off
  — original wording (§4.8). Lens picker: bundles preselected by
  genre pack, any lens swappable (country song + neo-Riemannian,
  sonnet scanned as rap flow); disabling a lens removes its flags
  entirely.
- **UI states:** loading — datasets lazy per workspace; empty —
  no key set ⇒ suggestions ask for key or offer key-finding from
  chord metadata, never guess silently; error — dataset missing
  ⇒ lens shown unavailable with reason (no fake suggestions);
  success n/a. Every flag names its tradition in-line.
- **Interactions/haptics:** lens picker sheet grouped by layer,
  *tick* on toggle; Why via long-press + info button twin on every
  flagged element; Tonnetz/beat-grid visualizations are
  transform/opacity only, reduced-motion safe. (Full Tonnetz
  explorer depth sequenced by cut order — v1 is neighbor list +
  simple graph **[proposed]**.)
- **Edge cases:** microtonal pitch sets (cents tables, "doesn't
  exist on a piano" honesty); competing schools on same progression
  shown side by side, neither scored; private docs (engine local,
  no content leaves device — always).
- **Schema/contract:** lens schema `{id, layer, school, era,
  genreTags[], rulesRef, explanationRef}`; authored tables with
  provenance (A9); C++ analyzers behind JSON contract (pitch/scale/
  chord math, PLR graph, groove grids), TS renders only; Tonal
  (MIT) candidate Tier B behind adapter **or** reference for own
  C++ — decision recorded with license at build time, not assumed.
- **Acceptance:** §4.7 vectors for v1 layers: interval/cents
  tables; scale spellings incl. maqam/raga/gamelan pitch sets;
  PLR involutions + Tonnetz adjacency; ii–V–I guide-tone motion;
  groove grids (swing/clave/tala); rap flow maps; bias tests —
  no lens default-on outside its workspace, every flag names
  tradition, disable removes flags, dialect/code-switch fixtures
  error-free, same text under two lenses = two labeled
  descriptions, no winner; Why present on 100% of flags/
  suggestions (audit); license scan green.
- **Size/deps/cut:** XL → split B14a data+analyzers (L), B14b
  picker+Why+visualizations (M). Depends on A9, A6, B10.
  **Must:** Why inspector + lens picker + M-L3/M-L5/M-L9 core.
  **Should:** M-L7 groove library, PLR explorer. **Could:**
  world-framework cards depth.

## B15. Haptics vocabulary, dictation correction, springs + rhyme choreography (§5.5 M11 slice)

- **Purpose:** physical/mental/motion M11 layer on A8 foundation.
- **Sub-items:**
  1. **Haptics vocabulary** (§0 five signals) wired across all
     workspaces identically; capability checks + fallback; off =
     zero calls (test).
  2. **Dictation correction UI:** raw transcript kept,
     low-confidence spans marked, one-tap alternates, re-dictate a
     line, punctuation never silently committed, never overwrites
     existing text without explicit accept. (Platform speech
     service optional/never required; error-rate honesty in UI
     copy, no accuracy claims.)
  3. **Springs:** JS spring solver, dt-clamped rAF ≤50ms, spatial
     ζ≈0.9, effects ζ=1.0 never overshoot, bounce ζ0.6–0.8 rare
     hero only; interrupted sheet drag reverses without velocity
     discontinuity (host solver test).
  4. **Rhyme choreography:** families light in reading order,
     20–30ms stagger only on entering analysis view or after
     ≥700ms typing pause; section shared-axis transitions;
     stage-light 200ms cross-fade; frame budgets 60/90/120Hz
     (16.7/11.1/8.3ms, dt-integrated, transform/opacity only,
     lint-enforced; 120Hz simulated in tests, Note10+ is 60Hz).
- **UI states:** dictation listening/processing/error (no speech,
  permission denied, offline service unavailable — each named,
  text preserved); haptics settings preview per signal.
- **Interactions/haptics:** as §0; dictation start/stop button +
  voice-access twin.
- **Edge cases:** reduced-motion parity for every animated
  transition (motion audit table); vestibular safety (no ambient
  motion, ≤3 flashes/s, pause/stop/hide >5s — by construction
  zero in editor).
- **Schema/contract:** settings in A1; motion tokens extended,
  lint holds.
- **Acceptance:** numbers above as tests; typing-freeze green with
  choreography enabled; frame-time p95 within budget at simulated
  120Hz host profile; dictation overwrite-impossible test.
- **Size/deps/cut:** M total. Depends on A8, B2. **Must:** 1,3,4.
  **Should:** 2.

**M11 sequence:** B1 → B2/B3 (M11a) with B5a/B5b parallel → B4/B6/B7;
B8 → B9 → B11/B12 (M11b) with B10/B14 parallel content lanes;
B13/B15 fill. **M11 exit:** known-case rhyme suite green
C++/Python/TS, grayscale + contrast + typing-freeze proofs,
dictionary p95 <50ms, Booth drift proof, Jane writes a two-voice
scene-song and exports a take sheet (his verdict), suites grown,
push queued.

---

## 8. Dependency graph + lane plan (summary)

```text
A0 device truth ──► A7 IA ──► B2/B3 UI
A1 storage ──► A2 backup; A1 ──► B8/B9/B12 data; A1 ──► A8 settings/resume
A5 doc model ──► A3 fidelity, B8 blocks
A6 genre arch ──► B10 packs;  A9 provenance ──► B5 datasets, B14 engine
A10 contract v4 ──► B1 analyzer v2 ──► B2–B6;  B5 index ──► B4 Word Lab
B8 scene/voice ──► B9 marks/arc ──► B11 Booth;  B10+B14 lenses together
```

8-lane fit: M10 = A0/A1/A5/A6/A9/A7/A8/A3(+A4 gated), coordinator
A2/A10 integration. M11a = B1/B2/B3/B5a/B5b/B4/B6/B7. M11b =
B8/B9/B10/B14a/B14b/B11/B12/B15(+B13). No lane touches another's
files; contract changes coordinator-only.

## 9. Decisions for Jane (this lane's additions to master §9)

1. Embedded font for Unicode PDF — yes/no, which look (A4 gate).
2. Document-model depth now vs plain-by-design (A5 gate; B8 shape
   depends on it).
3. **[proposed]** Per-document data-key wrapping for private
   collections (A1) — invisible to Jane except change-passphrase
   stays fast; confirm no objection.
4. **[proposed]** Tool-dock grouping Write/Sound/Structure/Review/
   Export (A7) — confirm at design lock on device.
5. **[proposed]** Private-document dictionary recents not stored
   (B5); Booth completion haptic off by default (B11).
6. M11 split M11a/M11b as sequenced above, or single push if
   session allows — coordinator recommendation: split, M11a first.

## 10. Cut line (consolidated, in cut order)

Cut first → last: B13 prompt deck; A4 font (if undecided, defer);
A3 DOCX import; B6 dead-ending; B7 colored export; B12 comping
depth; B14 world-framework/PLR depth; B10 deep per-genre analysis;
A8 break nudge; B3 heatmap/stress; B5 silo/slang depth (core
stays). **Never cut:** A0 P0 fixes, A1, A2, A9 license plumbing,
B1, B2, B5a <50ms search, B8, B14 Why/lens honesty, any acceptance
test that proves the above. A cut item is named as slipped in
STATE.md with its milestone destination — never silently dropped,
never faked.


---

# VersoPad — Detailed Plan B: M12 (Story Engine) + M13 (Poem/Journal/General + Knowledge Engine v2)

Expansion of `docs/PLAN-M10-M15.md` §3 (genre packs), §4 (knowledge
engine), §5.5 (deep UI/UX), and §6 M12/M13 into implementation-grade
specification. **Plan only — nothing here is built or approved until
Jane says go.** Baseline assumed: 1.2.0 (vitest 1195/1195, C++ 97/97,
verify-apk 8/8, nothing device-verified) plus M10 (device truth,
SQLite unification, document-model depth, genre-pack architecture,
contract v4) and M11 (rhyme/sound/scene, knowledge engine v1 for
music, contract v5) landed and checkpoint-verified. If M10/M11 slip,
§9 of this document re-sequences; M12/M13 do not silently absorb them.

Standing rules, binding on every feature below: original code and
original authored data only; no external assets (own SVG, system
fonts, plus only the M10-decided open-licensed embedded PDF font if
Jane approved it); free open source only, license-gated per §4.1/§4.12
(Tier A original, Tier B adapter-wrapped permissive, Tier C
study-only — GPL/AGPL/LGPL/CC BY-NC/CC BY-SA text and code never
enter the proprietary core; CC BY-SA data only in the physically
separated silo of §4.14); **no copyrighted ingestion ever** (§4.0.1,
§4.11, §4.13, §4.17 clean-room rules); **unbiased lenses** (§4.0.2 —
competing theories/styles/genres presented even-handedly, defaults
neutral/visible/changeable, analysis is description against a chosen
lens, never a grade, no genre's conventions treated as universal
law); all genres, all workspaces (§3 — genre is per-document data,
changeable, mixable, never a gate on tools); all-Android responsive
(9 viewports, compact→tablet/foldable, landscape, 200% font scale);
local-first, cloud optional and ciphertext-only, private documents
excluded from search/stats/compile/highlighting unless unlocked;
**no fake controls** — every visible control is wired to real
behavior, or absent, or in an honest setup-needed/disabled state that
says why; animations transform/opacity only, never while typing
(≥700 ms idle rule, §2.6/§5.5.3), reduced-motion parity; quality gate
over breadth; verified checkpoints, GitHub pushes only on Jane's
approval; $0 stack; no size limit (performance budgets still hold).

---

## 0. How to read this document

Each feature carries the same ten fields, abbreviated after first use:

- **Purpose** — why it exists, for whom, in which workspaces/genres.
- **I/O** — inputs consumed, outputs produced (data, files, state).
- **UI states** — every state the surface can be in, including empty,
  loading, error, locked/private, setup-needed, offline. A state not
  listed does not ship; a listed state must be reachable and tested.
- **Interactions** — taps, gestures (each with a visible button/menu
  twin, §5.5.1), keyboard, TalkBack/Switch Access paths.
- **Edge cases** — failure, boundary, and abuse cases with required
  behavior (never silent data loss, never silent plaintext).
- **Schema** — contract/SQLite/dataset changes. Contract versions:
  M12 proposes **v6**, M13 proposes **v7**; both additive-only with
  rollback tests (old APK reads new data by ignoring unknown fields;
  new APK migrates old data losslessly).
- **Tests** — acceptance tests. "Golden" = Python-authored vectors
  enforced identically in C++/TS/Kotlin where the logic is shared.
  Host tests where numbers are host-true; device tests where Jane's
  verdict governs. No test is claimed passed unless it ran.
- **Lane** — sizing for the coordinator + 8-lane pattern. Sizes:
  **S** ≤ ¼ lane-session, **M** ≈ ½, **L** ≈ 1, **XL** ≈ 1½–2
  (must split across checkpoints). One session ≈ one long build block
  like 2026-12-28. M12 = 1–2 sessions, M13 = 1 session (§6); the lane
  map in §8 shows the fit and what overflows.
- **Deps** — hard dependencies (feature cannot start/finish without)
  vs soft (degrades honestly without).
- **Cut** — **P0** ships or the milestone fails its goal; **P1**
  ships if the session holds, first to defer; **P2** explicitly
  deferrable to M14+ without breaking anything. Cut order inside each
  milestone is in §9 and follows PLAN §8 priorities (M13 poem/journal
  rank above M12 depth; M12 tree/grid + FDX/pagination rank above
  M13 knowledge depth).

### 0.1 Shared conventions (apply to every feature; not repeated)

1. **Private documents.** Any feature touching document content
   (highlighting, stats, search, reports, compile, export, rehearsal)
   checks unlock state first. Locked private ⇒ feature surface shows
   the locked state, reads zero plaintext, writes zero derived data
   (no plaintext indexes, thumbnails, or caches). Unlocking is
   per-session; locking purges in-memory plaintext and derived
   caches. This is tested, not asserted (§7).
2. **Undo everywhere.** Destructive or restructuring actions
   (delete, move, merge, split, convert, apply-template) push an undo
   entry with a visible undo window instead of a confirm dialog
   (§5.5.1), except irreversible security actions (remove-privacy,
   keystore) which keep armed-confirm.
3. **Targets/reach.** ≥48×48 dp targets, ≥8 dp separation, frequent
   actions in the bottom arc, left-hand mirror toggle (§5.5.1).
   Dense grids/tables scroll or overflow; targets never shrink.
4. **Motion.** Tokens only (§5.5.3): 50–200 ms state, 250–400 ms
   entering, 450–600 ms large surfaces; springs where fingers are
   involved (spatial ζ≈0.9, effects ζ=1.0); FLIP shared-element for
   card→editor and board reorder; zero ambient motion in
   editor/reader; reduced-motion = fades/instant with identical
   information. No motion, recolor, badge, prompt, or celebration
   while typing; everything queues to a ≥700 ms pause or session end
   (§5.5.2 flow protection).
5. **Haptics.** Exactly the five-signal vocabulary of §5.5.1
   (tick/click/double/heavy/text-handle), each with a visual twin and
   an off switch; capability-checked with graceful fallback.
6. **Copy.** Craft-literate, neutral, no loss-framed or graded
   language (§5.5.2, §4.0.2). String audit in CI: no "streak broken",
   no "score", no "correct/incorrect" applied to style choices.
7. **Why inspector (§4.8).** Every flag, highlight, template, and
   suggestion from a lens carries: tradition/school, assumptions,
   where it doesn't apply, how to disable — original wording.
8. **Provenance (§4.5/§4.14/§4.16).** Every shipped dataset row and
   field carries {source, license lane, era, register/variety,
   confidence, last-verified}. LICENSES.md and in-app attribution are
   generated from provenance, never hand-maintained.
9. **Performance budgets.** Typing never blocked (100k-word document
   decoration ~5 ms class, held from 1.2.0); analysis debounced
   700–900 ms idle or on line/section commit; dictionary
   keystroke→results <50 ms p95 offline (§4.15); cold reopen to
   editable at exact prior position <2 s (§5.5.2); top tasks ≤3 taps
   from canvas, open→writing ≤2 taps on the continue path.
10. **Genre packs are data (§3).** A pack = {section kinds,
    templates/scaffolds, analysis profile, Word Lab weighting,
    performance defaults, export preset, vocabulary}. Packs preselect
    a visible lens bundle (§4.4); any lens is swappable; scaffolds
    are deletable, never mandatory; pack content is original authored
    data (Tier A), informed by conventions, never copied template
    text from any competitor or book.

---

## 1. M12 — Story engine: novel + screenplay depth

Goal/identity (PLAN §6): structure as strong as Scrivener/Arc, calm
as Ulysses, on a phone, local. Novel stops being flat; screenplay
gains interchange (FDX) and trustworthy pagination; structure lenses
(E-L7/E-L8, §4.3) land on the grid/timeline/beat board; shelf,
snapshots, and the entity system become universal (song characters
and symbolism notes from §1.3 land here).

### 1.1 Foundation: hierarchical document tree (M12-01)

- **Purpose.** Replace the flat sibling model (part/chapter/scene as
  sibling kinds, PLAN §0) with a true tree so every structural view
  is a rendering of one model. Applies to novel first; the same tree
  serves screenplay acts/scenes, stage acts, song movements, poem
  sequences, journal collections, and general outlines — one engine,
  vocabulary per genre pack (§3).
- **I/O.** In: existing 1.2.0/M11 documents (flat sections). Out:
  tree of nodes; every view (§1.2–§1.4) reads/writes the same nodes.
- **UI states.** No direct UI; surfaces in views. Migration state:
  first open of a pre-v6 document shows a one-line, dismissible
  notice ("Structure upgraded — nothing moved") only if the
  migration actually changed shape; silent when it is a no-op.
- **Interactions.** None directly; all manipulation via views, each
  with undo (§0.1.2).
- **Edge cases.** Flat documents with mixed kinds (chapter, scene,
  chapter) migrate preserving order and kind, nesting only where the
  kind order is unambiguous (scene under preceding chapter); ambiguous
  sequences stay siblings — migration never guesses structure the
  writer didn't write. Depth cap: 6 levels (part→chapter→scene→
  beat-group is 4; cap prevents pathological nesting from import);
  attempting deeper nesting via drag shows why and offers sibling
  placement. Cycles impossible by construction (parent pointer +
  rank); corrupt parent references on import are repaired to root
  with a repair report, never a crash. 5,000-node documents: tree
  operations O(siblings), rendering virtualized.
- **Schema (contract v6).** `nodes(id, doc_id, parent_id NULL,
  rank REAL, kind, title, body_ref, status, pov_entity_id NULL,
  tense NULL, word_goal NULL, include_in_compile BOOL, created_at,
  updated_at)` in SQLite (M10 unification is the prerequisite — no
  new localStorage). Rank = fractional indexing for O(1) reorder.
  Section bodies remain the existing section store, referenced, not
  duplicated. Kind vocabulary is genre-pack data, validated against
  pack + a universal core set; unknown kinds render as generic
  sections (forward compatibility).
- **Tests.** Migration fixtures: flat novel, mixed-kind, song,
  screenplay, empty, single-section, 5,000-section stress — byte-level
  body preservation, order preservation, idempotence (migrating twice
  = once), rollback (v5 reader ignores v6 fields). Property test:
  random move/indent/outdent sequences never create cycles or lose
  nodes. Perf: tree load + first render <300 ms at 5,000 nodes on
  host profile.
- **Lane.** L (migration + model + property tests). **Deps.** Hard:
  M10 SQLite unification + contract v4. **Cut.** P0 — everything in
  M12 stands on it.

### 1.2 Novel views: binder, card board, outline table, continuous draft (M12-02)

- **Purpose.** Four renderings of the §1.1 tree (Scrivener/Longform
  pattern, PLAN §6): binder list (hierarchy), card board (spatial),
  outline table (metadata columns), continuous draft (prose flow).
  Restructure in any view restructures everywhere — the M12 headline
  acceptance test.
- **I/O.** In: tree + node metadata (POV, status, word count,
  synopsis). Out: reorder/reparent/rename/status edits; navigation
  to editor at node.
- **UI states.** Per view: empty (no nodes — offers genre scaffold
  or blank chapter, both optional), populated, filtered (by status/
  POV/tag — filter chip visible, clearable), drag-in-progress
  (lifted card, drop targets, invalid-target state), locked-private
  (§0.1.1), large-font (200% — columns collapse to stacked rows,
  never clipped). Board on compact portrait = single-column card
  stack with horizontal plotline swipe (§1.3); tablet/foldable/
  landscape = multi-column. Outline table on compact = card rows
  with the same fields; full table ≥600 dp width.
- **Interactions.** Drag reorder/reparent (spring lift, §5.5.3) with
  button twins (move up/down, indent/outdent in node menu);
  long-press = multi-select (bulk status/include/delete with undo);
  tap card/row = open in editor (FLIP card→canvas); swipe card =
  status cycle (with button twin); pinch on board = card density
  (synopsis shown/hidden), persisted per document. TalkBack: tree
  semantics (level, expanded, position-in-set announced); board
  announces plotline + position.
- **Edge cases.** Dragging a parent moves its subtree (announced:
  "Chapter 4 with 6 scenes"); dropping a node into its own subtree
  is rejected with haptic *heavy* + reason. Word counts include/
  exclude research/shelf nodes per compile flag, labeled. Synopsis
  is writer text, never auto-generated. Concurrent view state
  (board filter + binder expansion) persists per document across
  kill/reopen (resumption, §5.5.2).
- **Schema.** `nodes.synopsis TEXT`, `nodes.status` (pack-defined
  status set, default: idea/outline/draft/revised/final — writer-
  editable labels), `view_state(doc_id, view, json)` for
  expansion/filter/density. No new body storage.
- **Tests.** Cross-view restructure test (move in board → binder,
  outline, draft, compile order all reflect; automated). Drag
  property tests shared with M12-01. 9-viewport layout audit incl.
  200% font. TalkBack tree-announcement fixtures. Perf: board scroll
  1,000 cards, frame p95 in budget (§5.5.3).
- **Lane.** XL — split: binder+draft (L), board (M), outline (M).
  **Deps.** Hard: M12-01. Soft: M10 tool-dock IA (views live in the
  dock, not panel sprawl). **Cut.** Binder + continuous draft P0;
  board P0 (it is the grid's sibling); outline table P1.

### 1.3 Plot grid + timeline/story map (M12-03)

- **Purpose.** Plotlines × scenes matrix (Dabble pattern) and a
  chronological story map, so multi-thread structure (mystery,
  romance, fantasy, TV) is visible at a glance. Structure lenses
  (§1.10) overlay on both.
- **I/O.** In: tree scenes, plotline definitions, per-scene
  plotline membership + story-time. Out: membership edits, scene
  order (grid column order = draft order), story-time edits.
- **UI states.** Empty (no plotlines — "Add a plotline" + genre
  suggestions as deletable data, e.g. mystery: main/clue/red-herring
  threads, §3.4), populated, cell-selected (scene card peek),
  lens-overlay-on (beat markers, §1.10), compact (one plotline
  visible, swipe between; mini-map strip shows all), locked-private.
- **Interactions.** Tap cell = peek; tap again/open = editor. Drag
  card between plotline rows = reassign (button twin in peek menu);
  drag column = reorder scenes (same undo as §1.2). Timeline: drag
  scene along time axis sets story-time (button twin: date/offset
  field); pinch zooms scale (day→year); toggle draft-order vs
  story-order sort — the difference *is* the flashback structure,
  labeled as such, never "fixed".
- **Edge cases.** Scene in multiple plotlines (cell appears in each
  row, single node — editing anywhere edits the node). Scene in no
  plotline = "unassigned" row, always visible, never hidden.
  Story-time may be relative ("Day 3, evening"), absolute date, or
  unset; mixed precision sorts stably with unset last, labeled.
  Non-linear forms (kishōtenketsu, frame narrative, in medias res)
  are first-class: no lens flags them as errors (§4.0.2).
- **Schema.** `plotlines(id, doc_id, name, color_token, rank)`;
  `scene_plotlines(node_id, plotline_id)`; `nodes.story_time`
  (structured: {kind: absolute|relative|unset, value, label}).
  Color tokens from the §2 palette system (pattern + label twins —
  color never the only cue).
- **Tests.** Grid↔tree consistency (reorder in grid = reorder in
  binder); multi-plotline scene single-node test; timeline sort
  fixtures (flashback, frame, mixed precision); lens overlay
  rendering fixtures (§1.10); compact-viewport swipe + TalkBack
  row/column announcements.
- **Lane.** L (grid M, timeline M). **Deps.** Hard: M12-01, M12-02
  board. **Cut.** Grid P0; timeline P1 (grid alone satisfies the
  milestone goal; timeline is the first M12 deferral candidate
  after outline table).

### 1.4 Codex + entity system + in-draft highlighting (M12-04)

- **Purpose.** Opt-in element types — characters/places default;
  maps/magic/languages/factions/items optional (Campfire tamed,
  PLAN §6) — with in-draft entity highlighting and tap-to-open cards
  (LivingWriter/Arc pattern). The same entity system serves song
  characters/voices and symbolism notes (§1.3 item 9), screenplay
  character/location tagging (§1.9), and journal people tags (M13).
  One system, vocabulary per workspace.
- **I/O.** In: writer-created entities (name, aliases, type, fields,
  notes, image attachment optional). Out: mention index over draft
  text, highlight decorations, continuity facts (first/last
  appearance, speaking share where applicable).
- **UI states.** Codex empty (create first entity; genre pack may
  suggest types, never pre-fill people), entity list (grouped by
  type, search), entity card (fields, mentions list with context,
  relationships), highlight-on/off per document, mention-peek sheet
  (from draft tap), ambiguous-mention state (alias matches two
  entities — peek lists both, writer picks or dismisses; never
  auto-resolved), locked-private (no highlighting, no mention index
  readable — §0.1.1), setup-needed: none (fully local).
- **Interactions.** Long-press/select word in draft → "Add to codex"
  (type picker) without leaving the document or losing cursor.
  Tap highlighted mention → peek card → open full card / jump to
  other mentions / unmark this occurrence. Alias editing re-indexes
  on idle. Relationship links are writer-asserted (typed edges:
  family/ally/rival/owns/located-in… pack-extensible), rendered as a
  simple list first, graph view P2.
- **Edge cases.** Common-word names ("Will", "Grace", "Hope") —
  case-sensitive matching option per entity, per-occurrence unmark
  persisted. Possessives/plurals of aliases match; substrings inside
  other words never match. Renaming an entity offers find/replace
  across draft with preview + undo, never silent rewrite. Deleting
  an entity keeps draft text untouched; mentions become plain text.
  Mention indexing is debounced idle work; typing never blocked;
  100k-word draft re-index <1 s host, incremental per edited section.
  Private documents: index stored encrypted with the document;
  locked ⇒ no index access (acceptance test, PLAN §6).
- **Schema.** `entities(id, scope: doc|series, scope_id, type, name,
  aliases[], fields_json, notes, image_ref NULL)`;
  `entity_links(from_id, to_id, kind, label)`;
  `mentions(doc_id, node_id, entity_id, span_hash, dismissed BOOL)`
  — spans re-derived from text + alias set, `span_hash` only for
  dismissal persistence across edits. Field schemas per type are
  genre-pack data (writer can add fields; no field is mandatory).
- **Tests.** Matching fixtures (alias, possessive, common-word,
  substring non-match, ambiguous); private-lock test (index
  unreadable, zero highlights, zero plaintext in derived stores —
  byte-scan); rename find/replace preview/undo; incremental index
  perf; TalkBack: highlights announced as entity + type, never by
  color alone.
- **Lane.** XL — split: entities+cards (L), highlighting+mentions
  (L). **Deps.** Hard: M10 SQLite unification (entities leave
  plaintext localStorage — this is the fix for PLAN §0's "private
  documents silently lose those tools"). **Cut.** P0 both halves;
  relationship graph view P2.

### 1.5 Series bible (M12-05)

- **Purpose.** Codex shared across projects (Plottr pattern):
  entities, places, rules, timeline facts defined once, referenced
  by every book/script/song in a series.
- **I/O.** In: series membership of documents, series-scoped
  entities (§1.4 scope). Out: shared cards in each document's codex;
  per-document overrides (e.g. age/status in book 2) that shadow,
  never mutate, the series record.
- **UI states.** No series (create/link), series shelf (documents +
  shared codex), entity card with per-document override badge,
  conflict state (two documents edited the shared record offline —
  keep-both with diff, same rule as cloud sync), locked-private
  member document (its overrides unreadable; series record itself
  unaffected).
- **Interactions.** Link/unlink document to series (undoable);
  promote document entity → series (aliases/mentions re-point);
  edit shared vs override is an explicit toggle on the card, labeled
  with scope before typing.
- **Edge cases.** Deleting a series never deletes documents or
  entities (entities demote to document scope of first referencing
  document, with report). Private document in a series: shared
  entities are visible (they are series data), its mentions/overrides
  stay encrypted. Export/compile of one book never leaks another
  book's private overrides.
- **Schema.** `series(id, name)`; `documents.series_id NULL`;
  `entity_overrides(entity_id, doc_id, fields_json)`.
- **Tests.** Promote/demote round-trip; override shadowing;
  keep-both conflict fixture; private-member isolation byte-scan.
- **Lane.** M. **Deps.** Hard: M12-04. **Cut.** P1 (single-book
  writers lose nothing; series writers get it in M12 if session
  holds, else first M14 item).

### 1.6 Goals with deadline pace (M12-06)

- **Purpose.** Writer-chosen process goals with honest pace math
  ("412 words/day to finish by…", Ulysses pattern) — motivation
  without guilt (§5.5.2): cumulative, opt-in, no loss framing, no
  breakable chains.
- **I/O.** In: target (words/scenes/pages), deadline optional,
  writing-days-per-week optional. Out: pace figure, progress vs
  writer's own plan, session intention hook (§5.5.2).
- **UI states.** No goal (quiet invitation, dismissible forever),
  goal active (progress ring/bar + pace line), goal met (retrospective
  quiet celebration, §5.5.2), deadline passed (neutral restatement +
  replan offer — never "failed"), paused/rest (fallow is part of the
  work), locked-private (counts only if writer opted private docs
  into counting while unlocked; default excluded).
- **Interactions.** Set/edit/pause/retire goal in ≤3 taps from canvas;
  pace recalculates on idle, not per keystroke. Implementation-
  intention field ("after dinner, one scene") as writer-authored
  text (§5.5.2), shown at session start only if writer enabled it.
- **Edge cases.** Word count definition is stated (draft nodes with
  include-in-compile, excluding research/shelf) and consistent with
  compile. Editing old text counts net change, labeled. Timezone/
  DST: writing day = local calendar day; travel never double-counts
  or erases a day. No notifications by default; optional gentle
  nudge obeys flow queue (§0.1.4) and break-nudge rules (§5.5.1).
- **Schema.** `goals(id, doc_id NULL=global, kind, target, deadline,
  days_per_week, intention, state)`;
  `daily_counts(date, doc_id, net_words, sessions)` — counts only,
  never text.
- **Tests.** Pace math fixtures (deadline, days/week, rest days,
  already-ahead); string audit (no loss framing); private-count
  exclusion test; DST fixture.
- **Lane.** M. **Deps.** Soft: M12-01 (node word counts). **Cut.**
  P1 (pace line is P1; basic target+progress already exists in
  1.2.0 goals/continuity — M12 adds pace + intention only).

### 1.7 Research drawer (M12-07)

- **Purpose.** Material ≠ manuscript: notes, images, links, clips
  kept beside the draft, excluded from compile/word-count by
  construction (Scrivener pattern).
- **I/O.** In: text notes, images (picker/camera), links (URL +
  writer title; no fetching/scraping of page content — local-first,
  no copyright ingestion), audio clips, inbox captures (§5.5.2
  offloading). Out: reference panel beside draft; convert-to-section
  (1.1.0 inbox pattern generalized) with undo.
- **UI states.** Empty, list/grid of items, item view, split view
  (draft + research side by side on large/foldable/tablet; sheet on
  compact), locked-private (items encrypted with document), storage-
  full error (honest, with size shown, nothing half-written).
- **Interactions.** One-tap capture from anywhere (≤2 taps, ≤300 ms,
  cursor unchanged, §5.5.2); drag item → draft inserts a *reference
  link* or quoted excerpt only on explicit writer action with
  attribution field; convert note → scene/section (kind picker).
- **Edge cases.** Images stored as files with encrypted-at-rest
  handling for private docs (same path as journal media, M13-05 —
  build once, share). Link items never auto-fetch (no network, no
  tracking, no copyrighted text ingestion); writer-pasted excerpts
  are the writer's responsibility and stay local. Backup bundle
  includes research or says so honestly (M10 audit rule).
- **Schema.** `research_items(id, doc_id, kind, title, body, file_ref
  NULL, url NULL, created_at)`; files in app-private storage,
  encrypted blob when document private.
- **Tests.** Compile/word-count exclusion; capture latency + cursor
  preservation; private encryption byte-scan; backup/restore
  round-trip incl. images; convert-to-section undo.
- **Lane.** M (shared media store with M13-05). **Deps.** Hard: M10
  storage unification + backup audit. **Cut.** P1 (notes/links P1;
  image research can defer to M13 media landing first — order by
  whichever session runs first, build the store once).

### 1.8 Novel genre packs + consistency checks (M12-08)

- **Purpose.** §3.4 packs (literary, thriller/mystery, romance,
  sci-fi, fantasy, horror, YA, middle-grade, historical, crime,
  memoir/nonfiction, short story, serial/web-novel) as data:
  scaffolds, codex type suggestions, report norms, and the two
  named tools — mystery clue/red-herring tracker, romance beat
  sheet — plus POV/tense consistency checks. All defaults, no gates;
  packs mixable (horror romance, sci-fi mystery).
- **I/O.** In: pack selection per document (changeable anytime,
  non-destructive). Out: scaffold nodes (deletable), tracker views,
  consistency flags (lens-labeled, Why-carrying).
- **UI states.** Pack picker (plain-language descriptions, what each
  pack changes listed before applying), scaffold preview (insert/
  skip per item), clue tracker (planted/paid-off/unresolved lists),
  consistency report (flags grouped by rule, each dismissible per
  occurrence or per rule), no-pack state (fully functional).
- **Interactions.** Clue tagging: select text → "Plant clue" /
  "Pay off" linking plant↔payoff; tracker tap jumps to text.
  Romance beats: beat cards on board/grid (§1.2/§1.3) with original
  beat names/explanations (concepts from first principles; no
  copied beat-sheet text, §4.1). POV/tense check runs on idle/
  demand, never while typing.
- **Edge cases.** POV detection is heuristic (pronoun/person
  signals) — labeled estimated, confidence shown, manual per-scene
  POV/tense fields (§1.1 schema) always win. Deliberate POV/tense
  shifts (frame narrative, epistolary inserts) are markable as
  intentional and stop flagging. Chapter-length "norms" in reports
  are descriptive ranges with source tradition named, never targets
  (§4.0.2). Serial/web-novel pack: episode nodes + cliffhanger
  ending-state field (shared with §1.3 ending states, M11).
- **Schema.** Pack data files (versioned JSON, Tier A authored);
  `clues(id, doc_id, plant_node, plant_span_hash, payoff_node NULL,
  kind: clue|red-herring|setup, state)`; consistency dismissals
  `lint_dismissals(doc_id, rule_id, span_hash)`.
- **Tests.** Pack apply/remove non-destruction (text/tree untouched);
  clue plant/payoff/unresolved fixtures; POV/tense fixtures incl.
  intentional-shift non-flagging and free-indirect near-misses;
  bias test: same chapter under thriller vs literary lens yields two
  labeled descriptions, no winner (§4.7).
- **Lane.** L (pack data M, clue tracker S, consistency M). **Deps.**
  Hard: M10 genre architecture, M12-01. Soft: M13 knowledge v2
  (checks deepen there; M12 ships POV/tense only). **Cut.** Pack
  data + clue tracker P0; consistency checks P1.

### 1.9 Screenplay: Fountain hardening, FDX, pagination, beat board, dialogue tools (M12-09…M12-13)

#### M12-09 Fountain canonical + golden-vector parser suite

- **Purpose.** Fountain stays the canonical screenplay format for
  every screenplay genre (§3.2); M12 makes the parser provably
  correct instead of credible (PLAN §0).
- **I/O.** In/out: Fountain text ↔ element model (scene heading,
  action, character, dialogue, parenthetical, transition, centered,
  lyrics, section/synopsis, notes, boneyard, title page).
- **UI states.** Editor element gutter (scene spine, §5 identity);
  parse-warning state for genuinely ambiguous lines (shown in
  margin, never blocking typing, writer picks element type and it
  sticks).
- **Interactions.** Element-type cycling (Tab/Enter conventions +
  button twins); SmartType (existing) extended to locations/times
  from codex (§1.4).
- **Edge cases.** Forced elements (`.`/`!`/`>`/`@`), dual dialogue
  (`^`), emphasis inside dialogue, non-English sluglines, stage-play
  element set on the same engine (§3.2 — act/scene, stage
  directions; Fountain superset documented as ours).
- **Schema.** Element model unchanged in shape; `elements` derived
  from text (text is truth). Golden vectors in Python reference.
- **Tests.** Golden suite: spec examples re-authored as fixtures
  (facts of the format, original fixture scripts), round-trip
  text→model→text identity on fixture set, fuzz round-trip
  (generated elements), ambiguous-line fixtures.
- **Lane.** M. **Deps.** None hard (builds on 1.2.0). **Cut.** P0
  (FDX and pagination both stand on the element model).

#### M12-10 FDX import/export

- **Purpose.** Interchange with Final Draft-format workflows via
  observed-structure implementation, round-trip tested, no
  compatibility overclaim (PLAN §6).
- **I/O.** In: `.fdx` file (XML) via picker/share. Out: `.fdx`
  export; import report (elements mapped, anything unmapped listed
  honestly with its text preserved as action/note — never dropped).
- **UI states.** Import preview (title, page estimate, element
  counts, unmapped-items list) before committing; export sheet with
  honest scope note ("paragraph types, dual dialogue, title page;
  production tags/locked pages not carried"); error state for
  malformed XML (file untouched, reason shown).
- **Interactions.** Import creates a new document (never overwrites);
  export via share sheet / file save. Both ≤3 taps from canvas.
- **Edge cases.** FDX variants across versions; unknown paragraph
  types preserved per above; embedded revision colors mapped to
  revision passes (§1.11) where unambiguous, else reported;
  huge scripts (200+ pages) stream-parse, no OOM (WordNet lesson,
  1.2.0); XML entity-expansion attacks rejected (parser hardened,
  no external entities — security test).
- **Schema.** No storage change; mapping table Fountain element ↔
  FDX paragraph type as versioned data with fixtures.
- **Tests.** Round-trip fixtures (ours → FDX → ours, element-level
  equality); import fixtures authored by us in FDX structure;
  malformed/XXE rejection; 200-page perf/memory fixture.
  **License:** FDX is a file format; implementation is original from
  observed structure — no Final Draft code/assets/branding, no
  compatibility claim in UI or listing.
- **Lane.** L. **Deps.** Hard: M12-09. **Cut.** P0 (PLAN §8 rank 5
  names FDX explicitly).

#### M12-11 Paginated preview + PDF pagination truth

- **Purpose.** What the writer sees paginated is what PDF export
  produces — dual dialogue, (MORE)/(CONT'D) (1.1.0), widow/orphan
  rules — page count match ±0 on fixtures (PLAN §6 acceptance).
- **I/O.** In: element model, page setup (Letter/A4, margins,
  font metrics of the M10 embedded font or metric-compatible
  monospace). Out: paginated preview, PDF, page-count + runtime
  estimate (labeled estimate, tradition named — page≈minute is a
  convention, not a law, §4.0.2).
- **UI states.** Preview (page thumbnails strip + page view),
  reflow-on-edit (idle-debounced, never while typing), page-break
  markers in editor gutter (optional), locked-private (preview from
  unlocked session only, no cached page images on disk).
- **Interactions.** Tap thumbnail → jump to scene in editor;
  pinch zoom page; element tap in preview → editor at element.
- **Edge cases.** Dual dialogue columns, long monologues splitting
  with MORE/CONT'D, scene heading orphaned at page bottom (kept
  with next), transition placement, title page unnumbered, acts
  (TV/stage) starting pages per pack setting. CJK/emoji/RTL in
  dialogue: correct with M10 Unicode font; if Jane declined the
  font, honest warning state naming affected characters — never
  silent "?".
- **Schema.** `page_setup(doc_id, size, margins_json)`; pagination
  computed, never stored as truth.
- **Tests.** Fixture scripts with known pagination (authored by us,
  hand-verified page breaks); preview count = PDF count ±0 across
  fixture set; MORE/CONT'D and dual-dialogue fixtures; reflow perf
  on 120-page script (idle budget, typing unaffected).
- **Lane.** L. **Deps.** Hard: M12-09; soft: M10 Unicode PDF font
  decision. **Cut.** P0.

#### M12-12 Beat board + beat inbox + tagging + thread filter

- **Purpose.** Arc-pattern plot board (PLAN §6): beats as cards
  linked to scenes, an inbox for unplaced beats, storyline/
  character/location tagging, thread filter. Shared with novel grid
  (§1.3) — same cards, screenplay vocabulary.
- **I/O.** In: beats (title, synopsis, linked scene node or
  unplaced, tags). Out: board order (= scene order where linked),
  filter views.
- **UI states.** Board, inbox tray (unplaced beats), filter active
  (thread/character/location chips), beat peek, empty states for
  each. Compact: single-column + filter sheet; large: columns by
  act/thread.
- **Interactions.** Drag beat→scene link, drag reorder (button
  twins); capture beat to inbox in ≤2 taps from editor (§5.5.2
  offloading); tag via codex entities (§1.4) — character/location
  tags are entity references, not free text duplicates.
- **Edge cases.** Beat linked to deleted scene → returns to inbox
  with note, never vanishes. One scene, many beats; one beat, one
  scene (split beat action provided). Filter never hides inbox
  count.
- **Schema.** `beats(id, doc_id, title, synopsis, node_id NULL,
  rank)`; `beat_tags(beat_id, entity_id|plotline_id)`.
- **Tests.** Link/unlink/delete-scene fixtures; filter correctness;
  board↔scene order consistency; capture latency.
- **Lane.** M. **Deps.** Hard: M12-01/02, M12-04 (tags). **Cut.**
  Board+inbox P0; thread filter P1.

#### M12-13 Dialogue tuner + speaking-share stats

- **Purpose.** One character's lines consecutively (Fade In/
  Highland patterns) for voice consistency (E-L11); speaking-share
  stats as description, not judgment.
- **I/O.** In: element model + character entities. Out: tuner view
  (lines with scene context on demand), share table (lines, words,
  % dialogue, first/last appearance, longest speech).
- **UI states.** Character picker, tuner stream, stats sheet,
  no-dialogue empty state, locked-private.
- **Interactions.** Edit line in tuner → edits script in place
  (same text, undo shared); jump-to-scene per line; compare two
  characters side by side on large screens (stacked on compact).
- **Edge cases.** Character name variants (JOHN / JOHN (V.O.) /
  YOUNG JOHN) grouped by entity alias (§1.4), writer-adjustable;
  dual dialogue counted for both speakers, labeled. Stats exclude
  boneyard/shelf, stated on the sheet.
- **Schema.** Derived only; alias grouping in entities.
- **Tests.** Counting fixtures incl. V.O./O.S./dual; edit-in-tuner
  round-trip; alias regrouping.
- **Lane.** M (tuner S, stats S, alias glue S). **Deps.** Hard:
  M12-09, M12-04. **Cut.** P1 (both halves; dialogue craft deepens
  in M13 E-L11).

### 1.10 Structure lenses — E-L7/E-L8 on grid, timeline, beat board (M12-14)

- **Purpose.** The unbiased heart of M12 (§4.0.2, §4.3 E-L7/E-L8,
  §4.4): Aristotle, Freytag (1863, PD), Propp functions (concept-
  level), fabula/syuzhet, narratology, hero's-journey and
  story-circle as modern lenses, kishōtenketsu, three-act paradigm,
  eight sequences, fifteen-beat, six-stage, TV act breaks, stage
  acts — presented even-handedly, writer picks or mixes, engine
  reports fit descriptively. Modern formulations are study-only
  concepts implemented with original beat names/explanations where
  names are distinctive, credited as traditions in Why (§4.1).
- **I/O.** In: chosen lens(es) + scene/beat sequence with writer
  tags. Out: overlay markers on grid/timeline/board (expected beat
  positions as *ranges*, writer's tagged beats), fit report
  (which lens beats have writer-tagged counterparts, which don't —
  no score, no percentage grade).
- **UI states.** Lens picker (each lens: tradition, era, what it
  explains well/poorly, in original wording — the §4.0.2 contract),
  overlay on/off per lens (multiple lenses simultaneously, visually
  distinct lanes), fit report, no-lens state (fully functional,
  default for new documents unless genre pack preselects visibly).
- **Interactions.** Tag scene/beat with lens-beat (picker or drag
  marker); untag; switch lens without losing tags (tags stored per
  lens); "compare lenses" shows two overlays + both fit reports
  side by side (stacked compact).
- **Edge cases.** A story fitting no lens is a valid outcome — copy
  says so. Lens position ranges scale by scene count, labeled
  approximate. Genre overlays (horror tension lane, comedy
  setup/payoff tags, §3.2) are separate toggleable layers, not
  structure verdicts. TV act breaks: break markers are nodes in the
  tree (kind from pack), page targets per act shown as ranges.
- **Schema.** Lens definitions as versioned Tier A data
  {id, tradition, era, beats[{id, name, explanation, position_range}],
  explains_well, explains_poorly}; `lens_tags(node_id|beat_id,
  lens_id, beat_id)`; `doc_lenses(doc_id, lens_id, enabled)`.
- **Tests.** Bias acceptance (§4.7): same outline under three-act vs
  kishōtenketsu → two labeled descriptions, neither scored; disabling
  a lens removes its markers entirely; every marker names its
  tradition; no lens default-on outside its pack preselection, and
  preselection is visible/changeable. Fit-report fixtures.
- **Lane.** L (lens data M — authoring is the cost, engine S,
  overlay UI M). **Deps.** Hard: M12-03 or M12-12 surface (one
  suffices to ship; both preferred). **Cut.** Engine + 4 lenses
  (three-act, kishōtenketsu, Freytag, story-circle) P0; remaining
  lenses P1 data additions.

### 1.11 Shelf + revision passes + snapshots universal (M12-15)

- **Purpose.** Shelf for cut material (Highland pattern) and named
  color-tagged revision passes with change lists, everywhere —
  novel, screenplay, song, poem, journal, general (PLAN §6
  universal). Builds on 1.2.0 snapshots/branching.
- **I/O.** In: selected text/nodes → shelf; snapshot → named pass.
  Out: shelf items restorable to origin or anywhere; change list
  between passes (word-level diff, 1.1.0 journal diff generalized).
- **UI states.** Shelf drawer (per document, searchable), pass list
  (color tag + name + date + note), diff view (additions/deletions,
  color + pattern/± twins), restore preview, locked-private
  (shelf/passes encrypted with document — M10 unification closes
  the plaintext-localStorage hole for snapshots/clips).
- **Interactions.** Cut-to-shelf (selection or whole node, ≤2 taps,
  undo); drag shelf item back into draft (button twin: insert at
  cursor/after node); start pass (name/color), end pass, compare
  any two passes.
- **Edge cases.** Shelf items keep origin metadata (node, date,
  surrounding context line) even if origin node is deleted.
  Restoring never overwrites current text without preview + undo.
  Revision colors are writer-chosen labels from the §2 palette
  system — no industry color-order imposed (that convention is
  presented as one tradition in Why, §4.0.2).
- **Schema.** `shelf_items(id, doc_id, kind, title, body, origin_json,
  created_at)`; snapshots gain `name, color_token, note, pass_state`.
- **Tests.** Cut/restore round-trips all docTypes; diff fixtures;
  private encryption byte-scan; shelf excluded from compile/counts/
  search unless writer includes, labeled.
- **Lane.** M. **Deps.** Hard: M10 storage unification. **Cut.** P0
  shelf; revision passes P1.

### 1.12 Screenplay genre packs (M12-16)

- **Purpose.** §3.2 packs: drama, comedy, horror, thriller, action,
  sci-fi/fantasy, romance, musical, animation, TV (pilot/series/
  episode, commercial act breaks), short film, documentary/VO,
  stage play. Pack = scaffolds (original, minimal), page targets,
  report expectations, overlays (horror tension lane, comedy
  setup/payoff), element sets (stage), song↔scene linkage +
  reprise tracking for musicals (M-L9/M-L10, §4.6).
- **I/O / UI / Interactions.** Same pack machinery as M12-08
  (picker with plain-language "what this changes", scaffold preview,
  deletable everything). Tension lane: writer-tagged intensity per
  scene rendered as arc (§5.5.2 — writer tags only, no inferred
  emotion scoring). Setup/payoff: tag pair linking like clues
  (M12-08 machinery reused). Musical: link song document ↔ script
  scene; reprise = linked song variant with change note.
- **Edge cases.** Animation description-density and dialogue/action
  ratio reports are descriptive with tradition named. Documentary/VO:
  two-column element rendering in preview/PDF (visual | audio) —
  P1. Stage play: act/scene kinds, stage directions, character list
  page generated from codex.
- **Schema.** Pack data; `doc_links(from_doc, to_doc, kind, note)`
  for musical linkage; tension tags on nodes.
- **Tests.** Pack non-destruction; stage element round-trip
  (M12-09 fixtures); tension arc renders from tags only; reprise
  link integrity across rename/delete (delete → link report, no
  dangling crash).
- **Lane.** L (data M, overlays M). **Deps.** Hard: M10 genre
  architecture, M12-09. **Cut.** Pack data + TV/stage/horror/comedy
  P0; documentary two-column + musical reprise P1.

### 1.13 Compile presets (M12-17)

- **Purpose.** 3–4 opinionated presets (manuscript, screenplay,
  songbook exist from 1.1.0; M12 adds novel submission, ebook,
  stage play, serial episode) with include-in-compile toggles —
  explicitly not a Compile clone (PLAN §6).
- **I/O.** In: tree + include flags + preset. Out: DOCX/PDF/EPUB/
  Fountain/TXT/MD via existing exporters; compile report (nodes
  included/excluded, word count, warnings).
- **UI states.** Preset picker (what each preset does, in plain
  language), node include toggles in binder (§1.2), compile preview
  (first pages / structure list), locked-private (excluded unless
  unlocked, stated), error states per exporter.
- **Interactions.** Toggle include per node/subtree; reorder for
  compile only (compile order ≠ draft order, labeled, resettable);
  save writer preset variant (data, shareable in M14).
- **Edge cases.** Research/shelf/codex excluded by construction;
  front/back matter nodes (title page, dedication, acknowledgments)
  are kinds with preset placement; scene-break ornament is writer
  choice (blank line / # / custom), never imposed.
- **Schema.** `compile_presets(id, name, settings_json, builtin)`;
  `nodes.include_in_compile` (§1.1), `compile_order` sparse rank.
- **Tests.** Preset fixtures per docType; exclusion tests;
  compile-order independence; private exclusion.
- **Lane.** M. **Deps.** Hard: M12-01. **Cut.** P1 (1.1.0 compile
  already ships; M12 presets deepen novel/stage).

### 1.14 Stylus margin annotation (M12-18, §5.5.1)

- **Purpose.** S Pen/stylus ink anchored to lines/sections, never
  altering text; scratch/idea ink capture; hover preview of
  rhyme/Word Lab; eraser-end erase; palm rejection. Handwriting
  recognition is M14 decision, opt-in only (model download breaks
  no-network first run) — ink stored as strokes so recognition can
  happen later or never.
- **I/O.** In: stylus strokes (pressure/tilt/hover/tool-type).
  Out: annotation layer per node, exportable as overlay in PDF
  (writer choice) or kept private.
- **UI states.** Ink mode on/off (visible toggle + stylus-button
  twin), annotation visible/hidden per document, no-stylus devices
  (feature absent, not greyed-fake — finger ink is a writer-enabled
  option, default off so touch stays navigation).
- **Interactions.** Draw in margin/over page; anchor follows node
  through reorder; tap annotation → enlarge/delete; undo per stroke.
- **Edge cases.** Palm touches never create strokes (fixture test,
  §5.5.1 acceptance); text edits reflow anchors by line-hash with
  honest "anchor moved" state when the line is deleted (annotation
  parks at node end, listed). Private docs: ink encrypted with
  document. Backup/restore preserves ink.
- **Schema.** `ink_strokes(id, doc_id, node_id, anchor_hash,
  points_blob, style_json)`; points compressed, no raster.
- **Tests.** Palm-rejection fixture; anchor survival across
  reorder/edit/delete; backup round-trip; PDF overlay on/off.
- **Lane.** L. **Deps.** Soft: M12-01 anchors. **Cut.** P1 (first
  physical-layer deferral; §5.5.4 maps it to M12 but quality gate
  allows M14).

### 1.15 M12 acceptance (milestone gate)

PLAN §6 tests, all run and reported honestly: restructure in any
view restructures everywhere; FDX round-trip on fixture set;
screenplay PDF page count = pagination preview ±0 on fixtures;
entity highlight never fires in private docs without unlock
(byte-scan); structure-lens bias tests (§1.10); Jane outlines a
novel chapter and a script act on the phone (device verdict).
Plus §0.1 budgets: 9 viewports, 200% font, TalkBack tree/board/
grid announcements, typing-freeze, reduced-motion parity for board/
section transitions (§5.5.4 M12 motion).

---

## 2. M13 — Poem, journal, general become real

Goal/identity (PLAN §6): no thin workspaces. Poem and general stop
being labels (PLAN §0); journal reaches the Day One feature bar with
Diarium's own-cloud/pay-once ethos; the craft-knowledge layer (§3
below) lands across everything. PLAN §8 ranks poem forms + journal
stream (rank 4) above M12 depth — if sessions compress, M13's first
half can jump M12's P1s.

### 2.1 Poem workspace (M13-01…M13-04)

#### M13-01 Stanza editor + live syllable/stress + scheme gutter

- **Purpose.** Line breaks are sacred; stanza is the chunk unit
  (§5.5.2). Live syllable counts, stress marks, and scheme letters
  reuse M11 rhyme machinery (§2) at near-zero marginal cost — the
  Android poetry niche is empty (PLAN §3.3).
- **I/O.** In: poem text (stanzas/lines), pronunciation data
  (CMUdict + overrides, §4.14). Out: per-line syllable count,
  stress pattern, scheme letter, rhyme-family colors (poem defaults:
  letters + stress available, colors optional — §2.6), density
  where writer enables it.
- **UI states.** Editor with left stanza gutter (meter/syllable
  ticks, §5 identity: gutter meaning per type) + right scheme
  letters; analysis on/off per layer (colors/letters/patterns/
  stress independent toggles, §2.6); estimated-pronunciation state
  (OOV word marked estimated everywhere it surfaces, §4.16);
  locked-private; empty poem (form picker or blank page, both
  optional).
- **Interactions.** Enter = line, double-enter = stanza (button
  twins in dock); tap line gutter = line analysis sheet (syllables,
  stress, rhyme family, alternatives); tap word = dictionary sheet
  (§4.15 one-tap, M13-09); manual stress override per word
  occurrence (persists, §2.2 scansion).
- **Edge cases.** Prose poem mode: paragraph flow, line analysis
  off, sentence cadence available (E-L6 lens). Concrete/visual
  poem: monospace canvas mode preserving spacing exactly in
  export (TXT/PDF), analysis off by default. Long lines wrap
  visually with hanging indent — wrap never creates a line break
  in data or scheme. Code-switching/dialect lines: variety profile
  applies (§4.10), no error flags.
- **Schema.** Poem docType uses tree (§1.1) with stanza/line kinds;
  `stress_overrides(doc_id, span_hash, pattern)`; analysis derived,
  never stored as truth.
- **Tests.** Syllable/stress golden fixtures (incl. heteronyms,
  estimated OOV marking); scheme-letter fixtures (ABAB, ABCB with
  visible `–`, continuous-across-poem setting); wrap-vs-break
  export test; typing-freeze (no recolor <700 ms).
- **Lane.** L. **Deps.** Hard: M11 rhyme engine v2. **Cut.** P0.

#### M13-02 Form templates as soft guides

- **Purpose.** §3.3/E-L9 forms — sonnet (Petrarchan/Shakespearean/
  Spenserian), haiku/senryū, tanka, renga, ghazal (radif/qafia),
  qasida, villanelle, sestina, pantoum/pantun, ballad, ode, elegy,
  limerick, blank/free verse, prose poem, spoken word/slam,
  concrete, found/blackout, blues stanza, rap verse as a form with
  equal standing. Form = soft guide: line/syllable/refrain checks
  with deviation highlights, **never auto-correct** (PLAN §3.3).
- **I/O.** In: chosen form (changeable, removable, mixable —
  a ghazal-sonnet is the writer's business). Out: guide overlay
  (expected lines/stanzas/refrains, scheme), deviation list
  (descriptive: "line 9: 11 syllables, guide expects 10" with Why:
  tradition, common variations, how to dismiss).
- **UI states.** Form picker (each form: origin tradition, shape,
  what the guide checks — original wording, cultural context for
  world forms, §4.9 honesty), guide-on (ghost structure visible),
  deviations sheet, free-verse state (guide off, cadence tools
  remain), form-complete state (quiet, no grade).
- **Interactions.** Apply form to empty or existing poem (existing
  text untouched; guide overlays); dismiss deviation per line or
  per rule; refrain lines (villanelle/pantoum) show link chips to
  their source lines; sestina end-word rotation tracker lists the
  six words and their expected order as a checklist the writer
  controls.
- **Edge cases.** Haiku counts morae, not syllables — guide states
  its counted unit and what the English adaptation changes
  (Prosody Lab rule, §4.10); 5-7-5 syllable guide offered as one
  tradition among others, not the definition. Found/blackout:
  source text is writer-supplied; blackout rendering is a view,
  original preserved underneath, export choice explicit. Slam:
  3-minute performance timer + page-vs-stage versions (shelf/
  snapshots, §1.11). Deviation highlights obey §2.6 (never while
  typing, pattern+letter twins, TalkBack reads deviations as text).
- **Schema.** Form definitions as Tier A data {id, tradition, era,
  units, checks[]}; `doc_form(doc_id, form_id, settings_json)`;
  dismissals reuse `lint_dismissals` (§1.8).
- **Tests.** PLAN §6 acceptance: sonnet + haiku + villanelle guides
  detect deviations on fixtures **without false-flagging free
  verse**; scheme recognition fixtures (sonnet variants, ghazal
  radif/qafia, villanelle refrains, sestina rotation — §4.7);
  apply-to-existing-text non-destruction; mora/syllable honesty
  copy test.
- **Lane.** L (form data M — authoring cost, guide engine M).
  **Deps.** Hard: M13-01. **Cut.** Engine + sonnet/haiku/villanelle/
  free-verse/spoken-word P0; remaining forms P1 data additions.

#### M13-03 Scansion layer with manual override

- **Purpose.** E-L2 prosody made visible: feet (iamb/trochee/
  anapest/dactyl/spondee/pyrrhic), substitutions, caesura,
  enjambment, sprung rhythm, accentual vs syllabic vs quantitative
  verse, ballad/common meter, blank verse, free-verse cadence —
  meter identification as a lens, confidence always shown (§4.3).
- **I/O.** In: lines + stress data + writer overrides. Out:
  scansion overlay (`˘ ´`, foot dividers, meter label only when
  confident — §2.5), multiple simultaneous scansions where the
  Prosody Lab (§4.10) offers competing systems.
- **UI states.** Scansion on/off (off by default, §2.5); confident
  vs tentative meter label (tentative labeled as such); override
  editing state; competing-scansions view (two systems side by
  side, neither crowned — §4.0.2).
- **Interactions.** Tap syllable to flip stress (override persists
  per occurrence; "apply to all occurrences" explicit); tap foot
  divider to move it; long-press line = alternative scansions list.
- **Edge cases.** Dictionary stress is fallible (§4.9) — override
  always available, estimated words marked. Sprung rhythm and
  free verse must not false-flag as broken meter. Rap flow
  scansion (M-L8) available on poem text and vice versa (§4.4
  lens swapping) — same overlay, different lens label.
- **Schema.** Overrides in M13-01 schema; scansion derived in C++
  core behind contract (§4.5), Python golden parity.
- **Tests.** §4.7 scansion fixtures: iambic pentameter with
  substitutions, ballad meter, sprung rhythm, free verse no
  false-flag; override persistence; confidence-label fixtures.
- **Lane.** M. **Deps.** Hard: M13-01, M11 prosody analyzer.
  **Cut.** P0 overlay+override; competing scansions P1.

#### M13-04 Read-aloud + performance mode (shared with rap)

- **Purpose.** Hear the poem; perform it. Performance mode shared
  with M11 Booth (BPM-optional scroll, breath marks, wake-lock,
  tap-zone/volume-key controls, legible at distance); read-aloud
  via on-device TTS where the platform offers it — optional, never
  required, no cloud voice.
- **I/O.** In: poem/song/script text, performance marks (M11).
  Out: scrolling performance view, rehearsal sessions (Memory
  Mode, §5.5.2: cue→recall→reveal at line/stanza/scene level,
  spacing cadence from a chosen date, no overdue punishment).
- **UI states.** Performance (current+next line legible, stage-
  light dimming), rehearsal (progressive hiding levels), TTS
  unavailable state (honest, feature absent not fake), locked-
  private (performance from unlocked session only).
- **Interactions.** Tap zones / volume keys advance; breath marks
  rendered in gutter; rehearsal reveal per line; session intention
  + arc lane where writer set them.
- **Edge cases.** TTS pronunciation uses variety profile +
  overrides; mispronunciation is correctable via override, never
  silent. Wake-lock only in performance mode (§5.5.1). Reduced
  motion: linear scroll becomes stepped advance.
- **Schema.** Rehearsal state `rehearsal(doc_id, level, next_due,
  target_date)` — scheduling data only, no scores.
- **Tests.** Booth drift test reused (M11); rehearsal spacing-rule
  fixtures; missed days produce no penalty state (string + state
  audit); TTS-absent device state.
- **Lane.** M (mostly reuse). **Deps.** Hard: M11 Booth.
  **Cut.** Performance reuse P0; rehearsal for poem/monologue P1
  (§5.5.4 maps memory mode M11→M13).

### 2.2 Journal workspace (M13-05…M13-07)

#### M13-05 Date-first entry stream, multiple journals, media

- **Purpose.** Journal becomes a real workspace (§3.5 genres: daily
  log, gratitude, dream, prayer/devotional, travel, workout/health,
  bullet, morning pages, grief/therapy workbook, songwriting
  journal, dream-to-story bridge). Private by default; no AI
  reading private entries; no medical/therapy claims (§4.3 E-L10,
  §5.5.2 — expressive-writing benefit stated at real strength).
- **I/O.** In: entries (date/time, title optional, body, tags,
  mood/energy taps, photo/audio attachments, location only if
  writer opts in per entry/journal, strippable). Out: stream,
  calendar, search results, encrypted export.
- **UI states.** Stream (date spine gutter, §5 identity — reverse
  chronological, jump-to-date), entry editor, multiple-journal
  switcher, calendar heatmap (entry days, intensity = entries/
  words — cumulative, no broken-chain framing), on-this-day card
  (past years, dismissible, never a notification by default),
  locked journal (whole-journal lock option beyond per-document
  private), empty journal (genre template/prompt offer, skippable),
  media-attach states (recording, processing, storage-full error).
- **Interactions.** One-tap new entry from continue path (≤2 taps
  open→writing); mood/energy as optional taps with writer-editable
  labels (never a diagnosis, never required); photo/audio attach
  in ≤3 taps; audio entries transcribe only via on-device means
  the writer invokes, raw audio kept (§5.5.1 dictation correction
  rules); dream-to-story bridge: convert entry → scene/section/
  codex note in another document (explicit, undoable, original
  entry untouched); songwriting journal: hook/line capture converts
  to song section/inbox.
- **Edge cases.** Backdating/future-dating allowed, labeled;
  timezone travel keeps entry's original local date + offset.
  Attachments encrypted when journal private (shared media store
  with §1.7 — build once); thumbnails never plaintext for private
  entries. Location: off by default, per-journal opt-in, strip-all
  action, excluded from export unless writer includes. Deleting an
  entry deletes its media (undo window holds both). Backup/restore
  of private entry + photo, encrypted, is PLAN §6 acceptance.
- **Schema.** `journals(id, name, genre_pack_id, private, lock_state)`;
  `entries(id, journal_id, created_at, local_date, tz_offset, title,
  body, mood NULL, energy NULL)`; `entry_tags`, `entry_media(id,
  entry_id, kind, file_ref)`; entries are documents in the tree
  model only where conversion needs it — stream is its own table,
  not forced into sections.
- **Tests.** Private media byte-scan (no plaintext thumbnail/index);
  backup/restore encrypted round-trip; date/timezone fixtures;
  convert-to-story undo; location off-by-default + strip test;
  10,000-entry stream scroll/search perf.
- **Lane.** XL — split: stream+journals+tags (L), media (M, shared
  with §1.7), calendar/on-this-day (M). **Deps.** Hard: M10 storage
  unification. **Cut.** Stream + multiple journals + tags P0;
  media P0 (acceptance names it); calendar heatmap + on-this-day P1.

#### M13-06 Prompts, templates, streak rules per genre

- **Purpose.** §3.5/E-L10 methods as original prompts/templates:
  daily log, gratitude, expressive-writing protocol (15–20 min,
  evidence stated honestly), morning free-writing (concept-level;
  name/text copyrighted, §4.1), bullet/rapid logging
  (concept-level), dream, devotional, travel, workout, commonplace
  book, Stoic morning/evening review (PD roots). Streak rules per
  genre (morning pages = words, gratitude = entries) rendered as
  cumulative days/seasons, never breakable chains (§5.5.2).
- **I/O.** In: journal genre pack. Out: prompt deck (offline,
  original prompts), template entries, progress view.
- **UI states.** Prompt card (draw/skip/save-to-entry), template
  picker with preview, progress (cumulative days, seasons,
  writer-chosen process goal), prompts-off state (respected
  forever, §5.5.1 nudge rule).
- **Interactions.** Draw prompt ≤2 taps; prompt never appears while
  typing or uninvited in editor (flow queue); template inserts
  structure the writer edits freely.
- **Edge cases.** Grief/therapy workbook genre: prompts original,
  no clinical claims, no forced disclosure, crisis resources are
  *not* fabricated — if included, they are static, sourced,
  region-labeled text Jane approves, or absent. (Decision flagged
  for Jane, §10.) Workout/health log: writer-entered numbers only,
  no health inference.
- **Schema.** Prompt/template data Tier A; `journal_progress`
  derived from entries + daily_counts (§1.6).
- **Tests.** String audit (no loss framing, no therapy claims);
  prompt-while-typing suppression test; per-genre streak-rule
  fixtures.
- **Lane.** M (data S, UI M). **Deps.** Hard: M13-05, M10 genre
  architecture. **Cut.** P1 (stream without prompts still satisfies
  the workspace goal; prompts are the cheapest P1 to restore).

#### M13-07 Journal search + encrypted export

- **Purpose.** Full-text search across journals the writer can
  access; encrypted export as the migration/sharing path.
- **I/O.** In: query + filters (journal, date range, tag, has-media,
  mood). Out: results with context snippets; encrypted bundle
  (existing M10-audited format) or plain export only on explicit
  writer choice with warning.
- **UI states.** Search sheet, results, no-results (honest, with
  filter summary), locked journals excluded and *stated* excluded
  ("2 locked journals not searched" — never silent omission),
  export sheet with contents manifest.
- **Interactions.** Search-as-you-type, debounced; tap result →
  entry at match; filters as chips.
- **Edge cases.** Private/locked content never in plaintext index
  (§0.1.1); unlocked-session index purged on lock. Search never
  leaves device (network audit test, PLAN §6).
- **Schema.** FTS5 index over non-private entries; private index
  encrypted or session-only.
- **Tests.** Lock-exclusion + purge test; network audit (zero
  requests during search/export); export manifest accuracy;
  restore-from-export round-trip.
- **Lane.** M. **Deps.** Hard: M13-05, M10 backup audit.
  **Cut.** Search P0; export P0 (exists in bundle form; M13 adds
  journal manifest).

### 2.3 General workspace (M13-08)

- **Purpose.** §3.6: essays, letters, speeches/toasts, sermons,
  lesson plans, game writing (dialogue trees as sections), comics/
  graphic-novel script (panel descriptions), podcast script,
  YouTube/video script, resumes/cover letters, notes/research.
  This is where M10's lists/checklists/links matter most.
- **I/O.** In: template choice (original scaffolds with rhetoric
  structure, E-L5: five canons, ethos/pathos/logos as optional
  planning fields). Out: documents with kind-appropriate sections,
  checklists, research notes with links (§1.7 drawer reused).
- **UI states.** Template picker (plain-language, preview,
  blank always available), editor with checklist/list/link
  affordances, game-dialogue tree view (tree §1.1 rendered as
  branching choices — nodes + choice edges), comic panel view
  (page/panel grid of descriptions), locked-private.
- **Interactions.** Checklist toggle (haptic *tick*, undo);
  dialogue choice linking (tap choice → target node picker);
  letter mode shared with M11 (addressee, salutation/sign-off,
  unsent/answered state) reused for essays-as-letters/sermons.
- **Edge cases.** Resume/cover-letter templates: original layouts,
  no copied template text, export DOCX/PDF fidelity tested.
  Podcast/video script: two-column (visual/audio) rendering shared
  with documentary pack (§1.12 P1) — build once. Game dialogue:
  unreachable-node report (descriptive, dismissible).
- **Schema.** Template data Tier A; `choice_edges(from_node,
  to_node, label)`; checklist state in document model (M10).
- **Tests.** Template non-destruction; checklist persistence +
  compile rendering; dialogue-tree reachability fixtures; DOCX/PDF
  export fixtures for resume/letter.
- **Lane.** L (templates M, dialogue/comic views M). **Deps.** Hard:
  M10 document model (lists/checklists/links), M12-01 tree.
  **Cut.** Templates + checklists P0; dialogue-tree/comic views P1.

---

## 3. M13 — Knowledge engine v2 + datasets

Scope per PLAN §4 milestone mapping: M13 ships engine v2
(E-L1–E-L6, E-L9–E-L12, Harper evaluation, reports) plus Word Lab
definitions/etymology/vocabulary profiler + variety profiles
(§4.14), full Word Lab search surface + golden set (§4.15/§4.16).
M11 shipped v1 (M-L3/M-L5/M-L7/M-L8/M-L9 + Why + lens picker for
song); M12 added E-L7/E-L8 (§1.10). M13 completes the English side
and the dataset depth. Governing principles §4.0 are acceptance
criteria, not decoration: no copyrighted ingestion, unbiased
lenses, knows/checks/explains — writer writes, no generative text,
no auto-rewrite, every suggestion carries a Why and an off switch.

### 3.1 Dataset build-out (M13-09 foundation)

- **Purpose.** Land the §4.12/§4.14 permissive core + separated
  CC BY-SA silo at M13 depth, with §4.16 per-field verification.
  M10 laid provenance/lane plumbing; M11 landed rhyme datasets +
  slang v1 (PD core). M13 adds definitions, etymology/strata,
  frequency, examples, verb frames, variety profiles.
- **Sources (license-verified register, §4.12 — ship list only).**
  Open English WordNet 2025+ CC BY 4.0 (definitions/synonyms/
  relations — best permissive core); Webster's Revised Unabridged
  1913 raw, PD (etymology/historical senses, labeled "1913" —
  **not GCIDE, GPL-3.0 compilation**); Moby Project PD (thesaurus/
  POS/hyphenation, ranked, noise-labeled); CMUdict BSD-2 (already
  in); SCOWL/ESDB ≤70 permissive (spelling variants US/UK/CA/AU,
  commonality — >80 triggers UKACD, excluded); ENABLE/12dicts PD;
  Google Books 1-grams CC BY 3.0 (frequency; Syntactic Ngrams
  NC-SA excluded); Gutenberg PD-derived frequency/collocations
  (strip PG trademark/header, per-ebook PD check); Tatoeba CC BY
  (modern examples, per-sentence attribution, OpenSubtitles-sourced
  lists excluded); VerbNet permissive (verb classes/frames);
  FrameNet 1.7 CC BY 3.0 per NLTK index — **verify upstream
  Berkeley licence text before commercial ship** (§4.12 flag;
  until verified, FrameNet is build-time-only and excluded from
  the APK); Wikidata Lexemes CC0 (supplement). **Silo (separated,
  droppable):** English Wiktionary CC BY-SA 4.0 via
  wiktextract/kaikki (tool MIT, data inherits CC BY-SA; quotations
  dropped; pinned dump date + hash; filtered to English lemmas at
  build time). ConceptNet/wordfreq only if a feature needs them,
  same silo. **Never ship:** Oxford/Merriam-Webster/Cambridge/
  Green's/Urban Dictionary content (§4.11/§4.13 — study/reference
  only under §4.17), SUBTLEX direct, Brown Corpus, OpenSubtitles,
  dwyl/english-words, packaged Hunspell dictionaries (LGPL —
  generate from SCOWL), AWL (NC), GPL/LGPL/NC anything.
- **I/O.** In: pinned source versions. Out: compiled datasets +
  indexes (§3.2) + generated LICENSES.md/attribution + diff report
  vs previous dataset version + conflict report (§4.16).
- **UI states.** Dataset manager in settings: installed datasets
  with source/date/register labels ("no candidate is unbiased" —
  §4.12: every dataset labeled, never one blended "truth"), silo
  on/off (dropping the silo breaks nothing — tested), storage size
  per dataset, attribution viewer. No download states: datasets
  ship in the APK (no size limit); updates ship with app updates.
- **Interactions.** Toggle silo; toggle per-source display in Word
  Lab; view provenance for any entry (Why inspector).
- **Edge cases.** Dataset update changing a golden field fails the
  build until human review (§4.16). Silo absent ⇒ definitions fall
  back to OEWN/Webster 1913 with honest labeling. FrameNet
  unverified ⇒ excluded, verb frames from VerbNet only.
- **Schema.** Dataset manifest {name, version, source, license lane,
  hash, row count}; per-field provenance (§0.1.8) in compiled
  tables; lanes physically separated files (permissive core /
  CC BY-SA silo / original / user-local).
- **Tests.** License scan (automated: no study-only text, no
  NC/GPL/LGPL data in APK; silo attribution present — §4.14);
  provenance completeness 100% of shipped fields; golden set green
  (§3.3); silo-drop test (app fully functional, honest labels);
  compiler reproducibility (same pinned inputs → same hash).
- **Lane.** XL — split: compilers+manifest (L), silo pipeline (M),
  settings UI (S). **Deps.** Hard: M10 provenance plumbing.
  **Cut.** Permissive core P0; Wiktionary silo P1 (app must not
  depend on it); FrameNet P2 pending license verification.

### 3.2 Dictionary search — full Word Lab surface (M13-10, §4.15)

- **Purpose.** Finding a word never breaks a line being written.
  M11 landed index + one-tap lookup; M13 completes the surface.
  **Latency budget: keystroke→results <50 ms p95, fully offline**,
  measured over a fixed query set on the shipped index; budget
  failure = build failure.
- **I/O.** In: query (typed, tapped word, voice where platform
  offers — optional, never required), filters. Out: ranked results
  (frequency × register match × variety-profile match × recency;
  exact/prefix first, then fuzzy), entry sheet (definition,
  pronunciation, syllables/stress, rhymes, synonyms, etymology
  layer, register tags), insert/replace actions.
- **Ways in (all one surface, §4.15).** Typed prefix+infix; fuzzy
  (edit distance/transposition — "recieve"→*receive*);
  phonetic/sound-alike (CMUdict phoneme index; Soundex/Metaphone-
  class original implementation as OOV fallback); rhyme search
  (perfect/slant/multi, §2); meaning search (synonym/antonym/
  semantic field via OEWN); pattern search (starts/ends/contains,
  syllable count, stress pattern, strata/register/era filters);
  one-tap from editor (long-press/select any word in any workspace
  → sheet, cursor/selection preserved); recents + favorites +
  "looked up in this document".
- **UI states.** Bottom sheet (compact) / side panel (large/
  foldable/tablet), keyboard-aware, one-thumb reach; searching
  (results stream, no layout shift under thumb), results, entry,
  no-result (nearest spellings, sound-alikes, "add as your word"
  user-local entry — never a dead end, never a fake definition),
  silo-off labeling, estimated-field markers (§4.16).
- **Interactions.** Search-as-you-type from first character;
  insert/replace returns to editor at preserved cursor; favorite/
  save-to-basket (M11 collect basket); filter chips (register, era,
  strata, variety).
- **Edge cases.** Private documents: lookup works (dictionary is
  not document content), but "looked up in this document" history
  for private docs is encrypted/session-only. OOV words: estimated
  pronunciation/syllables marked estimated. Voice input absent ⇒
  control absent, not fake.
- **Schema.** Build-time indexes shipped with datasets: SQLite FTS5,
  trie/prefix, phoneme-key (rhyme tail + full pronunciation),
  BK-tree/deletion-neighborhood fuzzy; memory-mapped/lazy-loaded
  (cold start pays nothing until first lookup). User-local entries
  in user lane (§4.13 rules: labeled "your entry", never merged
  into shipped lexicon).
- **Tests.** Latency p95 budget on fixed query set (host profile +
  device spot-check); ranking fixtures; fuzzy/phonetic/pattern
  golden queries; cursor-preservation test; no-result honesty test;
  9-viewport + 200% font sheet audit.
- **Lane.** L. **Deps.** Hard: M13-09 indexes, M11 one-tap lookup.
  **Cut.** P0 (headline §4.15 ask); pattern search P1.

### 3.3 Verification pipeline + golden set (M13-11, §4.16/§4.17)

- **Purpose.** Every shipped entry is researched, not merely
  imported; words must be correct (Jane, §4.16) without copyright
  (§4.17).
- **Pipeline.** Python compilers cross-check each field (spelling/
  variants, pronunciation, stress, syllables, POS, definition,
  synonyms/antonyms, register, era, region/variety, etymology/
  strata) across independent open sources. Per-field provenance
  {value, sources agreeing/disagreeing, method
  attested/derived/estimated, confidence, last-verified}.
  Variants kept as variants with variety/era tags (REcord/reCORD,
  rhotic/non-rhotic, US/UK — all correct, profile decides display
  order). Genuine disagreements keep both values + conflict flag
  for editorial review. Estimated fields marked estimated
  everywhere, including rhyme coloring (§2).
- **Clean-room reference (§4.17).** Where open data has no
  coverage, copyrighted dictionaries may be consulted by human/
  agent lookup for facts only (exists/spelling/stress/sense-count/
  register label), recorded in a verification log; no definition
  text copied or paraphrased line-by-line; shipped gloss written
  originally from the factual note; provenance records "fact
  verified against [reference], [date]; gloss original"; preference
  order open → PD → copyrighted-reference; gap list reviewed each
  release. Never scraping, never bulk extraction, never headword-
  list copying.
- **UI states.** Why inspector shows per-field confidence ("one
  source — treat with care"); in-app "this looks wrong" report
  (local report, no account) feeding the editorial queue (M14
  surface; M13 stores reports locally).
- **Tests.** Golden set: hand-verified hard cases (heteronyms,
  eye-rhymes, multisyllabic tails, dialect forms, tagged slang,
  recent coinages, source disagreements) asserted field-by-field
  in CI; dataset diff changing a golden field fails build;
  conflict count reported per release; no estimated value displayed
  without marker (UI audit); verification-log review gate in
  release checklist.
- **Lane.** L (pipeline M, golden set authoring M). **Deps.** Hard:
  M13-09. **Cut.** P0 pipeline+golden set; editorial queue UI P2
  (M14 per §4.14).

### 3.4 Word Lab depth: etymology/strata, vocabulary profiler, variety profiles (M13-12)

- **Purpose.** §4.10 real-English layers made usable: etymology/
  strata lens (tag/color by layer — Germanic core, Norse, Norman
  French, Latin/Greek learned, world borrowings; immediate donor ≠
  root origin stored both; register triplets ask/question/
  interrogate shown across layers without ranking), vocabulary
  profiler (core/academic/technical/slang balance per section as
  estimate tied to a named list, not a quality score), variety
  profiles (AAVE, Scots, Hiberno-English, Indian English, Singlish
  repertoire, Nigerian English vs Nigerian Pidgin as distinct
  systems, rhotic/non-rhotic etc. — user-selected, never auto-
  "corrected"), register timeline (formal↔informal switch points,
  per-span variety tags so spellcheck/rhyme/grammar apply the right
  rules).
- **I/O.** In: document text, chosen variety profile(s), strata
  data (Webster 1913 + silo etymology + authored tables). Out:
  strata-colored view (pattern+label twins), profiler report,
  register timeline, profile-aware analysis everywhere (rhyme
  variety-dependence: cot–caught, pin–pen; eye- vs sound- vs
  historical-rhyme separated, §4.10).
- **UI states.** Profile picker (each profile: what it changes,
  sources, confidence — §4.10), strata view on/off, profiler
  report, code-switch span tagging state, no-profile default
  (neutral, stated).
- **Interactions.** Tap word → strata/origin in dictionary sheet;
  select span → tag variety/register; profiler per section or
  whole document.
- **Edge cases.** AAVE is a dialect system, not slang (§4.13);
  profiles describe systems respectfully, never as errors; dialect/
  code-switch fixtures produce zero error flags (§4.7 bias test).
  Strata tags carry confidence; unknown origin labeled unknown,
  never guessed. Kachru circles used as discovery map, not
  hierarchy — copy audited.
- **Schema.** `etymology(word, strata, donor, root, confidence,
  provenance)`; variety profile data Tier A {phonology variants,
  lexicon, grammar notes, spelling, sources, confidence};
  `span_tags(doc_id, span_hash, variety, register)`.
- **Tests.** Strata fixtures (triplets, donor-vs-root: chocolate
  Nahuatl-via-Spanish); eye/sound/historical rhyme fixtures per
  profile; dialect/code-switch no-error-flag suite; profiler
  estimate labeling test.
- **Lane.** L. **Deps.** Hard: M13-09. **Cut.** Etymology/strata +
  profiles P0; register timeline P1.

### 3.5 Grammar/style lens + Harper evaluation (M13-13)

- **Purpose.** E-L4/E-L6: prescriptive vs descriptive traditions,
  style schools across 300 years (Augustan balance, Romantic,
  plain-style minimalism, maximalist periodic, modernist
  fragmentation, journalistic inverted pyramid, academic/legal/
  technical/copy) as selectable lenses with measurable correlates
  (sentence length/variety, diction level, passive rate, echo
  words), each described neutrally. Toggleable lint rules labeled
  by tradition ("Strunk lens", "descriptive note"), never silent
  correction. Strunk 1918 original (PD) usable; Strunk & White
  revisions copyrighted, excluded (§4.1).
- **Harper decision.** Harper (Apache-2.0, offline English linting)
  evaluated for on-device spell/grammar: measure size/perf on
  mid-range Android; adapter-wrapped Tier B if adopted.
  LanguageTool core LGPL-2.1+ never embedded — optional user-run-
  server connector only. Fallback if Harper fails budgets: original
  rule subset (spelling from SCOWL-generated data, echo/repetition,
  sentence metrics) — decision recorded with measurements, not
  vibes.
- **I/O.** In: text, chosen lens/rules. Out: flags with Why
  (tradition, assumption, dismiss), style metrics report.
- **UI states.** Lens picker, flags list (grouped by rule),
  per-rule toggle sheet, ignore/add-to-dictionary (user-local),
  draft-mode state (zero evaluative elements — §5.5.2; analysis
  only in deliberately entered review mode).
- **Interactions.** Tap flag → explanation + writer-chosen fix
  (never auto-rewrite; applying a suggestion is explicit + undo);
  dismiss per occurrence/rule/document.
- **Edge cases.** Dialogue/dialect/code-switch spans exempt per
  span tags (§3.4); poetry/song workspaces default grammar lens
  off; usage disputes present both sides with evidence (E-L4).
- **Schema.** Rule/lens data Tier A (+ Harper adapter if adopted);
  dismissals reuse `lint_dismissals`; user dictionary user-lane.
- **Tests.** PLAN §6: rules individually toggleable with
  ignore/add-to-dictionary; Harper size/perf measurement report;
  bias tests (disabling lens removes flags entirely; every flag
  names tradition); draft-mode zero-evaluative audit.
- **Lane.** L (evaluation S, lens/rules M, UI M). **Deps.** Soft:
  M13-09 spelling data. **Cut.** Lens + original rules P0; Harper
  adoption P1 (only if measurements pass).

### 3.6 Rhetoric figures + prosody/form library (M13-14)

- **Purpose.** E-L5 rhetoric (five canons, ethos/pathos/logos,
  topoi, stasis, figures — anaphora, antithesis, chiasmus,
  polysyndeton, metaphor/simile systems; plain/middle/grand
  styles; Blair/Campbell/Bain) as detection/highlighting +
  speech/sermon/essay scaffolds; cross-cultural techniques as
  parallel traditions (§4.10: Arabic balāgha/sajʿ, Sanskrit
  alaṅkāra/rasa/dhvani, Chinese piantiwen parallelism builder,
  oral-formulaic formula bank, slam page-vs-stage). Prosody Lab
  systems (§4.10) selectable with tradition/unit/adaptation stated.
- **I/O.** In: text. Out: figure highlights (pattern+label, Why),
  parallelism builder (matched clause length/stress/POS —
  descriptive alignment view, writer edits), formula bank by
  meter/beat slot (writer's own formulas + PD examples labeled).
- **UI states.** Figures on/off per type, figure list with
  contexts, builder view, scaffold picker (general workspace).
- **Interactions.** Tap highlight → figure card (tradition,
  examples from writer's own text first); dismiss per occurrence.
- **Edge cases.** Figure detection is heuristic — confidence shown,
  near-miss negatives in fixtures; metaphor detection conservative
  (simile markers reliable, metaphor labeled tentative or omitted
  rather than fake precision — no fake controls includes no fake
  analysis).
- **Schema.** Figure taxonomy Tier A data; detection in C++ core,
  Python golden parity.
- **Tests.** §4.7 figure fixtures (anaphora/chiasmus positives +
  near-miss negatives); Why completeness; workspace defaults
  (figures available everywhere, default-on nowhere except pack
  preselection, visible).
- **Lane.** M. **Deps.** Soft: M13-01 prosody. **Cut.** P1
  (detection for anaphora/antithesis/parallelism P1-first; full
  taxonomy P2).

### 3.7 Manuscript reports (M13-15)

- **Purpose.** E-L12 editing craft: pacing (scene/chapter length
  curve), echoes (repeated words/phrases with distance), dialogue
  %, readability trend, POV/tense summary (from §1.8), speaking
  share (from §1.9), rhyme/scheme summary for song/poem — local,
  explain-don't-rewrite (ProWritingAid pattern without the cloud
  or the grade).
- **I/O.** In: document + chosen lenses. Out: report sheet(s),
  exportable as text/MD (writer's data, shareable feedback bundle
  in M15).
- **UI states.** Report index (per workspace), each report with
  method note (what was counted, what excluded, tradition where
  applicable), empty/short-document state (honest minimums),
  locked-private excluded stated.
- **Interactions.** Tap report item → jump to text; toggle lenses
  re-runs report on idle; compare report across revision passes
  (§1.11).
- **Edge cases.** Readability formulas labeled by origin/limits,
  trend over document shown, never a target grade; dialogue %
  definition stated per workspace. Reports never run while typing.
- **Schema.** Derived only; report definitions as data.
- **Tests.** Counting fixtures per report; method-note presence
  audit; private exclusion; pass-comparison fixture.
- **Lane.** M. **Deps.** Soft: M12-15 passes, M13-13 metrics.
  **Cut.** P1 (PLAN §8 rank 6: knowledge depth after poem/journal
  and M12 core).

### 3.8 Music theory depth: counterpoint/voice-leading + groove library (M13-16)

- **Purpose.** M-L6/M-L7 depth deferred from M11 v1: voice-leading
  checks for chord notes/backing-vocal lines (parallel fifths/
  octaves flagged as *style-dependent* — forbidden in species,
  idiomatic in rock/gospel — the §4.7 bias test made product),
  species-counterpoint original generated drills, groove pattern
  library as rhythmic facts (swing ratios, tresillo/clave 2-3/3-2,
  tala cycles, aksak, additive/polyrhythm), swing-aware metronome/
  Booth.
- **I/O.** In: chord-note metadata (M11), chosen harmony lens
  (functional/modal/jazz/neo-Riemannian — M-L4/M-L5, labeled by
  school). Out: voice-leading flags with Why, drill exercises
  (original generated, answer-checked descriptively), groove
  patterns applicable to metronome/Booth/beat grid.
- **UI states.** Lens picker (school-labeled), checker results,
  drill session, groove library browser (tradition/era/genre tags,
  even-handed presentation).
- **Interactions.** Apply groove → Booth/metronome; drill answer →
  feedback naming the rule and its tradition, retry without penalty
  state.
- **Edge cases.** No notation engraving (M-L12 non-goal); chord
  input is text/metadata, not staff entry. World-framework data
  labeled authored approximation (§4.9).
- **Schema.** Groove/rule data Tier A; checks in C++ core, golden
  parity (species legal/illegal per species + same motion legal
  under rock/gospel lens).
- **Tests.** §4.7 counterpoint + groove fixtures; bias test above;
  Booth swing-drift fixture.
- **Lane.** M. **Deps.** Hard: M11 knowledge v1. **Cut.** P1
  (groove library before drills; drills P2).

### 3.9 Why inspector everywhere + lens picker completion (M13-17)

- **Purpose.** §4.8 identity feature completed: every color, flag,
  suggestion, template in every workspace explains itself —
  tradition/school, assumptions, where it doesn't apply, how to
  turn it off, original wording. Lens picker (§4.4) unified across
  workspaces: genre packs preselect visible bundles; any lens
  swappable (country song + neo-Riemannian, sonnet as rap flow,
  script by kishōtenketsu).
- **I/O.** In: any analysis artifact. Out: Why sheet; lens bundle
  per document (exportable data, M14 sharing).
- **UI states.** Why sheet (from any flag/highlight/template),
  lens bundle editor (active lenses with tradition labels, add/
  remove), no-lens state.
- **Interactions.** Long-press/tap-ⓘ on any artifact → Why;
  disable-from-Why in one tap (undoable).
- **Edge cases.** Why text is original authored data — audit
  against source register (no copied explanations, §4.1). Missing
  Why = build failure (lint over lens/rule/flag registries).
- **Schema.** Why content in lens/rule data; `doc_lenses` (§1.10)
  generalized to all lens kinds.
- **Tests.** Registry completeness lint; disable-removes-flags
  suite across workspaces; copy audit (neutral, tradition-named).
- **Lane.** M. **Deps.** Hard: M11 Why v1. **Cut.** P0 (it is the
  unbiased rule made visible; shipping flags without Why violates
  §4.0).

### 3.10 Session/motivation/reader motion (M13-18, §5.5)

- **Purpose.** §5.5.4 M13 row: break/session ergonomics (physical),
  motivation surfaces + journal calm (mental), reader/focus motion.
- **Spec.** Optional break nudge after 20–25 min continuous writing
  — peripheral, dismissible, never modal mid-flow, suppressed
  <10 s since keystroke, no health claims, off respected forever.
  Motivation: writer-chosen process goals, cumulative days/seasons,
  retrospective quiet celebration, all surfaces opt-in/private,
  progress vs own plan only (§1.6/§2.2 machinery). Reader/Pure
  Focus motion: stage-light fades 200 ms, page-rise sheets,
  reduced-motion parity; draft/review separation audit (§3.5).
- **UI states.** Nudge (peripheral), session summary (opt-in, at
  natural end only), reader/focus with motion tokens.
- **Tests.** Nudge suppression fixture; zero interruptions while
  typing (injected-events test, §5.5.2); string audit; motion-token
  lint.
- **Lane.** S–M. **Deps.** Soft: M10 flow queue. **Cut.** P1
  (nudge first to defer; motion tokens already enforced).

### 3.11 M13 acceptance (milestone gate)

PLAN §6: sonnet/haiku/villanelle deviation fixtures without
free-verse false-flags; journal private entry + photo survives
backup/restore encrypted; style-lens rules individually toggleable
with ignore/add-to-dictionary; reports explain every flag; no
private text leaves device (network audit). Plus §4.7 bias suite,
§4.14 license scan, §4.15 latency budget, §4.16 golden set +
provenance completeness, §0.1 budgets (9 viewports, 200% font,
TalkBack, typing-freeze, reduced-motion).

---

## 4. Consolidated schema / contract changes

Contract v6 (M12) and v7 (M13), additive only, rollback-tested.
SQLite (M10-unified store; nothing new in localStorage):

| Area | New/changed tables | Milestone |
|---|---|---|
| Tree | `nodes` (+synopsis/status/story_time/include/compile rank), `view_state` | M12-01/02 |
| Grid/timeline | `plotlines`, `scene_plotlines` | M12-03 |
| Codex | `entities`, `entity_links`, `mentions`, `entity_overrides`, `series` | M12-04/05 |
| Goals | `goals` (pace fields), `daily_counts` | M12-06 |
| Research/media | `research_items`, shared encrypted media store | M12-07/M13-05 |
| Trackers | `clues`, `lint_dismissals`, `beats`, `beat_tags` | M12-08/12 |
| Lenses | lens/form/rule data files, `doc_lenses`, `lens_tags`, `doc_form` | M12-10/14, M13-02 |
| Shelf/passes | `shelf_items`, snapshot name/color/note | M12-15 |
| Compile/links | `compile_presets`, `doc_links`, `page_setup` | M12-11/13/16 |
| Ink | `ink_strokes` | M12-18 |
| Poem | `stress_overrides` (stanza/line kinds in tree) | M13-01 |
| Journal | `journals`, `entries`, `entry_tags`, `entry_media` | M13-05 |
| General | `choice_edges` | M13-08 |
| Datasets | manifest, per-field provenance, separated license lanes, FTS5/trie/phoneme/fuzzy indexes, `etymology`, variety profiles, `span_tags`, user-lane entries/reports | M13-09…12 |
| Rehearsal | `rehearsal` | M13-04 |

Migration rules: every migration ships with fixtures (pre-state →
post-state → rollback read by previous contract), idempotence, and
a repair report path; private data migrates encrypted-to-encrypted
with no plaintext intermediate on disk. Dataset schema is versioned
independently of contract; dataset updates are app updates with
diff + golden-set gates (§3.3).

## 5. Cross-cutting test matrix (both milestones)

1. **Bias suite (§4.7):** no lens default-on outside visible pack
   preselection; every flag names its tradition; disabling a lens
   removes its flags entirely; dialect/code-switch fixtures produce
   no error flags; identical text under two lenses → two labeled
   descriptions, no winner; parallel-fifths motion illegal under
   species lens, legal under rock/gospel lens; three-act vs
   kishōtenketsu fit reports both present, neither scored.
2. **License suite (§4.14):** automated APK scan — no study-only
   text (Oxford/MW/Cambridge/Green's/UD/Partridge), no NC/GPL/LGPL
   data/code, CC BY-SA only inside silo files with attribution;
   LICENSES.md = generated provenance; slang entries require
   attestation + era/region/register tags or build fails (§4.13).
3. **Privacy suite:** private/locked byte-scans (derived stores,
   thumbnails, indexes, caches contain zero plaintext); highlight/
   search/stats/compile/report exclusion; network audit (zero
   requests in M12/M13 feature paths except writer-invoked cloud
   sync of ciphertext).
4. **Accessibility suite:** TalkBack announcements (tree levels,
   board/grid position, scheme letters not colors, deviations as
   text); 200% font scale, 9 viewports, zero clipped controls;
   targets ≥48 dp audit; grayscale scheme reconstruction;
   reduced-motion parity table; Switch Access core flows.
5. **Flow/motion suite:** typing-freeze (no motion/recolor/prompt
   <700 ms after keystroke, injected-events test); motion tokens
   only (lint); frame p95 in budget at simulated 120 Hz; FLIP
   card→canvas without layout shift.
6. **Perf suite:** 100k-word typing/decoration budget held;
   dictionary p95 <50 ms; 5,000-node tree, 1,000-card board,
   10,000-entry journal, 120-page screenplay reflow — host profile
   numbers reported, device spot-checks at checkpoints.
7. **Golden parity:** Python reference vectors enforced in C++/TS
   for analyzers (scansion, scheme, figures, counterpoint, groove,
   Fountain elements, pagination fixtures).

## 6. Lane map and sizing

Coordinator + 8 lanes, verified checkpoints, pushes queued for
Jane's approval (established pattern). Sizes from §0.

**M12 (1–2 sessions).** Session 1 (P0 core): Lane A tree+migration
(M12-01, L); B binder+draft (M12-02a, L); C board (M12-02b, M) +
grid (M12-03a, M); D codex entities/cards (M12-04a, L); E
highlighting/mentions (M12-04b, L); F Fountain golden (M12-09, M)
+ FDX (M12-10, L, starts after F's vectors); G pagination (M12-11,
L); H structure lenses engine+4 lenses (M12-14, L) + shelf
(M12-15a, S). Checkpoint: cross-view restructure + FDX round-trip
+ pagination ±0 + private-highlight tests green.
Session 2 (P0 finish + P1): A outline table (M) + timeline (M);
B beat board/inbox (M12-12, M); C novel packs+clue tracker
(M12-08, L); D screenplay packs (M12-16, L); E dialogue tuner/
stats (M12-13, M) + revision passes (M12-15b, M); F series bible
(M12-05, M) + goals pace (M12-06, M); G research drawer (M12-07,
M) + compile presets (M12-17, M); H stylus ink (M12-18, L) +
integration/a11y/perf hardening. If M12 gets one session only,
Session 2 P1s defer per §7 and the milestone still meets its goal.

**M13 (1 session, tight — overflow is named, not hidden).**
Lane A stanza editor (M13-01, L); B form guides (M13-02, L);
C scansion (M13-03, M) + performance/rehearsal reuse (M13-04, M);
D journal stream/journals/tags (M13-05a, L); E journal media +
search/export (M13-05b/07, L, shares §1.7 store); F general
templates/checklists (M13-08, L); G dataset compilers + silo
(M13-09, XL — starts first, longest pole); H dictionary surface
(M13-10, L, after G's indexes) + Why completion (M13-17, M).
Overflow to a half-session or M14 head: verification golden set
authoring (M13-11, L — pipeline in-session, golden expansion
continues), etymology/profiles (M13-12, L), grammar/style lens
(M13-13, L), figures (M13-14, M), reports (M13-15, M), music depth
(M13-16, M), prompts/calendar/on-this-day (M13-06/05c, M),
session/motivation (M13-18, S–M). Honest statement: M13 as scoped
in PLAN §6 ("1 session") holds only for poem+journal+general+
dataset foundation; knowledge depth is a second session or M14
front-load. PLAN §8 already ranks it that way (rank 4 vs rank 6).

## 7. Dependencies and cut line

**Hard dependency chain:** M10 (SQLite unification, document model,
genre architecture, contract v4) → M11 (rhyme/prosody v2, Booth,
knowledge v1, Why v1, contract v5) → M12-01 tree → M12 views/grid/
codex/beat board; M12-09 Fountain → FDX/pagination; M13-09 datasets
→ dictionary/etymology/profiles; M11 Booth → M13-04. **Soft:**
M10 Unicode font → pagination CJK honesty; M12-15 passes → M13-15
report comparison; §1.7/M13-05 shared media store (build once,
either milestone first).

**Cut line (in order, following PLAN §8):**
1. Never cut: M12-01 tree, M12-02 binder/draft/board, M12-03 grid,
   M12-04 codex+highlighting, M12-09/10/11 Fountain/FDX/pagination,
   M12-14 lens engine, M12-15 shelf; M13-01/02/03 poem, M13-05/07
   journal stream/media/search, M13-08 general templates, M13-09
   permissive datasets, M13-10 dictionary, M13-11 verification,
   M13-17 Why. Cutting any of these fails the milestone goal —
   say so rather than shipping a fake version.
2. First deferrals (P1, to next session/M14 head): outline table,
   timeline, series bible, goals pace, research images, POV/tense
   checks, thread filter, dialogue tuner/stats, revision passes,
   documentary two-column, musical reprise, compile presets,
   stylus ink; journal prompts/calendar/on-this-day, dialogue-tree/
   comic views, Wiktionary silo, pattern search, register timeline,
   Harper adoption, figures, reports, music depth, break nudge.
3. P2 (M14+ by design): relationship graph, species drills, full
   figure taxonomy, editorial queue UI, FrameNet (pending license
   verification), handwriting recognition decision.

If time compresses across both milestones, PLAN §8 order governs:
M13 poem/journal (rank 4) before M12 P1 depth; M12 tree/grid/FDX/
pagination (rank 5) before M13 knowledge depth (rank 6).

## 8. Risks

- **Tree migration** (flat→hierarchical) corrupting real documents:
  mitigated by additive/lossless fixtures, ambiguous-stays-sibling
  rule, rollback reads, Jane device checkpoint before P1 work.
- **FDX edge cases** and compatibility overclaim: import report
  honesty, fixture-bounded claims, no branding.
- **Panel sprawl returns** (PLAN §6 risk): M10 tool-dock discipline;
  every new surface enters through the dock/palette, ≤3 taps audit.
- **Dataset licensing drift** (FrameNet, OpenStax-style edition
  traps): pinned versions, per-source verification, silo separation,
  scan in CI; unverified = excluded.
- **Scansion/figure/POV fallibility:** confidence labels, manual
  override, tentative-or-absent over fake precision.
- **Harper size/perf** on mid-range Android: measure first, original
  rule subset fallback (§3.5).
- **Authoring cost** (lens/form/pack/prompt/Why data): this is the
  real schedule driver in both milestones; lane map sizes it
  explicitly instead of treating data as free.
- **Private-data regressions** as surfaces multiply: privacy suite
  (§5.3) is a checkpoint gate, not a final audit.

## 9. Decisions for Jane (M12/M13-specific; PLAN §9 items still open)

1. M13 sizing honesty: one session for poem/journal/general/
   datasets + second session (or M14 head) for knowledge depth —
   approve, or trim knowledge scope to fit one?
2. Grief/therapy journal genre: static sourced crisis resources
   (Jane-approved text) or none (§2.2 M13-06)?
3. Harper adoption if measurements pass (Apache-2.0, adapter-
   wrapped) vs original-rules-only (§3.5)?
4. Wiktionary CC BY-SA silo in the APK (separated, droppable,
   attributed) vs permissive-core-only (§3.1)?
5. Stylus ink in M12 vs M14 (§1.14)?
6. Structure-lens launch set beyond the P0 four (§1.10) — any
   tradition Jane wants first?

*Plan only. Jane approves before building. No code, assets,
templates, dictionaries, or branding copied from any competitor or
copyrighted source; competitor patterns studied, implementations
original or Tier B licensed with attribution.*


---

# VersoPad detailed plan — Lane C: M14 (tools / plugins / identity / accessibility) + M15 (release prep / ecosystem)

Status: **plan only, nothing built or approved until Jane says go.**
Source: `docs/PLAN-M10-M15.md` (focus §5 identity, §5.5 physical/mental/
animation, §4 knowledge-engine M14 obligations, M14/M15 milestone text,
§7 cross-cutting, §8 cut order, §9 Jane decisions), `STATE.md` head
(1.2.0, vitest 1195/1195, C++ 97/97, verify-apk 8/8, R8 unsigned smoke
passed, nothing device-verified yet), `CHANGELOG.md` head (1.2.0).
This file expands M14+M15 to implementation grade. It does not change
scope: where this file and PLAN-M10-M15.md disagree, the plan wins and
the disagreement is a defect to fix here.

## 0. Invariants (apply to every item below; a violation fails review)

1. **Original, no external assets.** All UI, icons (own SVG, one grid/
   stroke), copy, templates, prompt decks, genre packs, screenshots,
   and listing art are authored in-house. No stock illustration, no
   emoji-as-icons, no competitor chrome, text, or data.
2. **Free open source only, license-gated.** Tier A original-only for
   identity/differentiating layers; Tier B permissive open source
   (MIT/BSD/Apache-2.0/CC BY/PD) for commodity infrastructure,
   adapter-wrapped, attribution in `LICENSES.md` + in-app notices;
   Tier C study-only: GPL/AGPL/LGPL-embedded, CC BY-SA text merged
   into proprietary data, NC anything, paid extensions, asset packs.
   Every new dependency or dataset needs a register row {name, version,
   license, source URL, use, attribution} before it lands.
3. **Unbiased.** No genre, era, style, theory school, dialect, or
   Jane's own style is favored, graded, or defaulted as "correct."
   Analysis is description against a writer-chosen lens; every flag
   names its lens/tradition and has an off switch (§4.0.2, §4.8).
   Defaults are neutral, visible, changeable. No loss-framed,
   streak-shaming, or score copy anywhere (string audit, §5.5.2).
4. **All-Android, not Note10+-only.** minSdk 26 / target 37 (existing),
   responsive at the 9 viewports in §0.2, 60/90/120Hz, foldable and
   tablet split views, landscape, external keyboard, stylus where
   present, low-RAM devices degrade by disabling optional surfaces,
   never by losing text.
5. **$0 stack.** No paid service, store fee, API, font, dataset, or
   signing service is assumed. Anything with a price is a Jane
   decision packet (§15.2), verified live at decision time, never
   quoted from memory.
6. **Local-first, encrypted-only cloud.** No accounts, no telemetry,
   no analytics SDK. Cloud is optional and ciphertext-only; private
   documents are excluded from search/stats/compile/plugins/feedback
   bundles unless explicitly unlocked and included by the writer.
7. **No release keystore creation — ever, by any lane.** The signing
   keystore and its password are Jane's, entered by Jane through
   secure entry when he chooses. M14/M15 lanes do unsigned/R8 prep,
   verification scripts, and handoff checklists only. No lane
   generates, stores, transmits, or asks for a keystore password in
   chat, code, CI variables, or docs (§15.1.4).
8. **Quality gate over breadth.** Tests actually run before claims;
   honest partial slices; verified checkpoints; GitHub pushes only
   with Jane's approval; STATE/CHANGELOG/LICENSES/CONTEXT updated per
   checkpoint. A feature that cannot meet its acceptance number ships
   later, not faked (§5.5.4).

### 0.1 Entry criteria (dependencies on M10–M13)

M14 assumes, and must verify before building on: M10 device truth +
SQLite unification (entities/snapshots/clips/inbox/settings out of
plaintext localStorage, private-doc support) + genre-pack data model
+ CanvasScreen decomposition + tool-dock IA; M11 rhyme system (§2) +
scene/voice blocks + music genre packs + Booth; M12 novel tree/grid/
codex + screenplay FDX/pagination + shelf/snapshots; M13 poem/journal/
general + knowledge engine v2 (lenses, Why inspector, reports) +
dataset provenance plumbing (§4.14) + dictionary search (§4.15).
If an entry item is missing, the dependent M14 item is re-scoped or
deferred in writing — never stubbed with fake functionality.

### 0.2 The 9 viewports (CSS px / dp, portrait unless noted)

V1 320×568 small phone · V2 360×640 compact · V3 412×915 large phone ·
V4 800×360 landscape phone · V5 673×841 foldable open portrait ·
V6 841×673 foldable landscape · V7 800×1280 tablet portrait ·
V8 1280×800 tablet landscape · V9 1920×1080 large display / desktop
mode. Every M14 surface is audited at all 9 at font scale 1.0 and
2.0; split-view behavior is specified for V5–V9, single-pane with
bottom sheets for V1–V4.

### 0.3 Global budgets (hard acceptance floors, §5.5)

| Budget | Floor | How measured |
|---|---|---|
| Open → writing (continue path) | ≤2 taps | scripted task count, V1–V9 |
| Top tasks from canvas | ≤3 taps each, listed per workspace | tap-count table in test notes |
| Cold resume to editable, exact cursor/scroll/section/panels | <2s, next-move cue before any stats | device timing + host state-restore test |
| Capture-to-saved | ≤2 taps, ≤300ms, cursor unchanged | host test |
| Interruptions while typing | zero non-writer-initiated UI; no motion/recolor <700ms after keystroke | typing-freeze test with injected events |
| Touch targets | ≥48×48dp, ≥8dp separation (56dp in large-target mode) | layout audit, zero violations |
| Contrast | text ≥4.5:1 (body target 7:1), meaningful non-text ≥3:1, both themes + high-contrast, no rounding up | numeric CI audit per token/slot |
| Motion | tokens only (50–200ms state, 250–400ms enter, 450–600ms large; exits shorter; feedback <100ms); transform/opacity only; reduced-motion parity for every transition | token lint + motion audit table |
| Frame time | p95 within 16.7/11.1/8.3ms at 60/90/120Hz (simulated 120Hz host profile); dt-integrated, never frame-counted | host profile test |
| Dictionary keystroke→results | <50ms p95 offline (§4.15) | fixed query set on shipped index |
| Haptics | 5-signal vocabulary only (§0.4); off = zero vibration calls | unit test with mock |
| Copy | zero loss-framed/graded strings; every flag names its lens | string audit + bias tests (§4.7) |

### 0.4 Shared interaction vocabulary (referenced by every feature)

- **Haptics (exactly five, each with a visual twin and an off
  switch):** *tick* (detent: section snap, scheme-letter change, tool
  toggle), *click* (commit: save confirmed, take pinned, plugin
  installed), *double* (milestone: goal reached, export done),
  *heavy* (reject/destructive armed), *text-handle* (selection move).
  Primitives <20ms, composed gaps ≥50ms, intensity steps 0.5/0.7/1.0,
  capability checks (`arePrimitivesSupported`, `hasAmplitudeControl`)
  with graceful fallback; never per-keystroke beyond the keyboard's
  own feedback; never while typing except the writer's keypresses.
- **Gestures always have button/menu twins.** Swipe section, drag
  reorder, pinch text size, edge-swipe tool dock, two-finger tap
  undo — each completable with gestures disabled, via TalkBack, and
  via Switch Access. Destructive actions get undo windows, not
  confirm dialogs or precision taps. Gesture timings respect the
  system touch-and-hold delay; long-press duration is adjustable
  (motor access, §14.5.6).
- **Reach:** frequent writing actions in a bottom-anchored bar/sheet,
  mirrorable for left hand in one toggle; titles/settings top;
  corner targets larger than center targets; dense toolbars scroll/
  overflow rather than shrink below 48dp.
- **Motion signature:** one easing family — standard
  `cubic-bezier(0.2,0,0,1)`, decelerate in, accelerate out,
  emphasized for focal transitions; sheets rise like pages; springs
  where fingers are involved (spatial ζ≈0.9, effects ζ=1.0 never
  overshoot, ζ0.6–0.8 bounce only for rare hero moments, never editor
  chrome); FLIP shared-element continuity (card→canvas 300–450ms);
  zero ambient motion in editor/reader; nothing animates while
  typing (§2.6, §5.5.3).

---

## 1. M14 — Tools, plugins, identity finish, accessibility finish

Goal/identity: composable tools, recognizable product, accessible to
every writer. One session at coordinator + 8 lanes (§1.8); plugin API
is declarative-only v1 and is the first cut candidate (§1.9).

### 1.1 Tool platform (registry, dock, command sheet, settings)

The substrate every first-party tool and declarative plugin plugs
into. Obsidian/VS Code lesson (composable, toggleable modules)
without the unsandboxed-code stance.

**1.1.1 Tool registry.**
Purpose: one declarative manifest per tool drives dock, command
sheet, settings, help, and accessibility labels — no tool hard-codes
its own chrome. Inputs: built-in manifests (code) + plugin manifests
(data, §1.3). Outputs: resolved tool list per workspace/genre/doc.
UI states: enabled / disabled-by-writer / unavailable (reason shown:
"needs a beat", "private document locked", "not for this workspace")
/ error-isolated (tool crashed → its panel shows retry, canvas
unaffected). Interactions: toggle = *tick* haptic + immediate dock
update; long-press dock icon = tool settings sheet. Edge cases:
manifest with unknown capability → tool listed as unavailable with
reason, never silently dropped; duplicate tool id → first-party wins,
plugin rejected at install with a plain-language error; tool throws
during render → error boundary per panel (existing pattern), state
preserved. Contract:

```ts
interface ToolManifest {
  id: string;                 // "verso.counts", reverse-DNS-ish, unique
  version: string;            // semver of the tool, not the app
  title: string;              // writer-facing, craft-literate
  summary: string;            // one line, no marketing claims
  icon: IconId;               // own SVG set only (§1.4.2)
  workspaces: DocType[] | "all";
  genres?: string[];          // genre-pack ids it defaults on for
  surfaces: ("dock"|"panel"|"overlay"|"reader"|"command")[];
  capabilities: Capability[]; // §1.3.3 permission vocabulary
  settingsSchema: SettingDef[];
  defaultOn: boolean;         // neutral default, writer-changeable
}
interface SettingDef {
  key: string; type: "bool"|"enum"|"range"|"text";
  label: string; default: unknown;
  min?: number; max?: number; step?: number; options?: string[];
  scope: "global"|"workspace"|"genre"|"document";
}
```

Acceptance: adding a first-party tool = manifest + panel component,
zero dock/command/settings code changes (proven by the last tool
landed in the milestone); registry unit tests cover duplicate id,
unknown capability, workspace filtering, error isolation.

**1.1.2 Settings resolution.**
Purpose: predictable precedence so a writer can set "heatmap on for
rap, off for this poem" without surprises. Order (most specific
wins): document → genre pack → workspace → global → manifest default.
Inputs: settings store (SQLite, M10; encrypted with the document when
private). Outputs: effective settings + provenance ("on because:
genre pack Rap; tap to change") shown in the tool sheet. UI states:
inherited (muted, source labeled) / overridden (amber dot, reset
affordance) / locked-by-privacy (private doc locked → document-scope
settings unreadable, global applies, UI says so). Edge: genre pack
changed mid-document → genre-scope settings re-resolve, document
overrides survive, one *tick* + queued notice after typing pause,
never a modal. Acceptance: precedence matrix test (all 5 scopes ×
bool/enum/range); private-doc settings never appear in plaintext
storage (storage audit test).

**1.1.3 Tool dock (finalized).**
Purpose: grouped, glanceable access replacing panel sprawl; ≤4
simultaneously competing elements on the writing surface (§5.5.2
cognitive-load budget). Inputs: resolved tools, writer pin order,
handedness, viewport. Outputs: bottom-anchored dock (V1–V4) / side
rail (V5–V9 landscape) with pinned tools + overflow sheet. UI states:
collapsed (icons only) / expanded (labels) / typing (auto-hidden,
returns on pause or edge-swipe) / panel-open (dock stays, panel is a
bottom sheet on phones, side panel on V5–V9). Interactions: tap =
open/close panel (≤1 tap from canvas); long-press = settings;
drag = reorder pins (spring lift, *tick* on detent, button-twin
"move left/right" in overflow menu); edge-swipe = show/hide dock
(button twin in canvas menu). Edge: 200% font scale → labels wrap to
two lines, dock scrolls horizontally, targets stay ≥48dp; left-hand
mirror flips dock + sheet action order. Acceptance: top-10 writing
actions in bottom arc on V2 portrait; zero targets <48dp at 9
viewports × font 1.0/2.0; panel-open ≤1 tap, tool toggle ≤2 taps
from canvas; typing auto-hide never hides a panel the writer just
opened (<2s grace).

**1.1.4 Command sheet.**
Purpose: every action findable by name (existing command palette,
finished): tools, exports, lens switches, plugin commands, help.
Inputs: command registry (id, title, keywords, workspace scope,
shortcut). Outputs: fuzzy-ranked list, recent commands first,
keyboard-navigable. UI states: empty query (recents + pinned) /
typing (ranked, no layout shift under thumb) / no match (honest
empty + "browse tools" / "browse help"). Interactions: open ≤2 taps
from canvas (dock button + keyboard shortcut); Enter/tap runs;
Esc/back dismisses with focus restored to editor at exact cursor.
Edge: commands for locked private docs listed but disabled with
reason; plugin commands namespaced by plugin title so provenance is
visible. Acceptance: command open→run ≤3 taps total; focus restore
test; TalkBack announces result count and each command's source
(first-party/plugin name).

### 1.2 First-party tool modules

Each tool: toggleable per workspace/genre (§1.1.2), own settings,
command-sheet entry, help entry (§1.4.6), TalkBack labels, reduced-
motion behavior. Common edge rule: a tool never modifies text except
through an explicit writer action with undo; analysis tools are
read-only over the document model.

**1.2.1 Counts.**
Purpose: descriptive counts the writer chooses (words, lines/bars,
characters, syllables, sections, reading/speaking time estimate) —
never a grade. Inputs: document model, selection, genre vocabulary
(bar vs line vs stanza vs slugline). Outputs: dock chip + panel with
per-section breakdown; selection counts when text is selected.
States: whole-doc / selection / per-section / private-locked
(counts hidden, "unlock to count"). Interactions: tap chip = panel
(1 tap); long-press = choose which counts show. Edge: 100k-word doc
→ incremental counts, typing stays ~5ms, counts debounce 700ms idle
(never while typing); speaking-time labeled an estimate with the
assumed rate shown and changeable. Acceptance: counts match golden
fixtures incl. CJK/emoji/RTL; update latency after idle ≤150ms;
zero evaluative copy.

**1.2.2 Sprints + Focus session plans.**
Purpose: writer-chosen process goals (minutes, bars/scenes/words
explored) with quiet retrospective feedback — motivation without
guilt (§5.5.2). Inputs: plan {duration or amount, intention line,
break length}, genre unit. Outputs: ambient peripheral progress
(ring/bar in dock, no numbers unless tapped), session-end summary
("25 min · 12 bars explored · intention: finish this hook"), optional
implementation-intention note ("after dinner, four bars"). States:
idle / running (no prompts, badges, or celebrations while typing —
everything queues to pause/end) / paused / complete (quiet *double*
haptic, summary sheet) / abandoned (no penalty state, no loss copy).
Interactions: start ≤3 taps from canvas; pause/resume 1 tap;
extend +5 min from summary only, never mid-flow modal. Edge: app
killed mid-sprint → resume restores plan + elapsed, <2s exact
resume; missed days never produce overdue/penalty UI; all
motivational surfaces default-off/opt-in. Contract:
`SprintPlan {id, docId, unit, target, intention, startedAt,
elapsedMs, state}` in SQLite. Acceptance: string audit (no
"streak broken", "don't lose", countdown-shaming); injected-event
test proves zero interruptions during typing burst.

**1.2.3 Typewriter scroll.**
Purpose: caret line held at a writer-chosen screen height (e.g.
40%) so eyes/posture stay put; camera tracking done right (Jane's
1.2.0 caret bug is the acceptance test). Inputs: caret position,
keyboard height, viewport, chosen anchor %. Outputs: scroll offset
keeping caret line in frame above keyboard. States: off / on /
on+dim-other-lines (stage-light variant) / suspended during manual
scroll (resumes on next keystroke or tap-to-caret). Interactions:
toggle ≤2 taps; anchor adjusted by drag on a margin handle (button
twin: slider in settings). Edge: document end + keyboard open →
caret line visible (device test); large font 200% + V1 → anchor
clamps so ≥3 lines context remain; reduced motion → instant scroll
steps, no smooth glide. Acceptance: typing at doc end keeps caret
in frame on device; scroll never fights manual scroll (fixture);
frame p95 in budget during fast typing.

**1.2.4 Lint rules (style/grammar lens surface).**
Purpose: M13 knowledge-engine rules as a toggleable tool: each rule
individually on/off, labeled by tradition ("Strunk lens",
"descriptive note"), explain-don't-rewrite (§4.3 E-L4/E-L12).
Inputs: document text, active lens bundle, ignore list, user
dictionary. Outputs: inline marks (pattern + label, never color-
only), panel list grouped by rule with Why (§4.8) and actions
(ignore once / ignore rule here / add to dictionary / open lens
settings). States: clean ("no flags under lens X" — descriptive,
not praise) / flagged / lens-off (marks removed entirely) /
private-locked (no analysis). Interactions: tap mark = Why sheet
(≤2 taps from text); bulk-ignore per rule from panel. Edge: dialect/
code-switch fixtures produce zero error flags (§4.7 bias test);
dictation low-confidence spans excluded until accepted (§5.5.1);
100k words → analysis debounced idle, chunked, cancellable.
Contract: `LintFlag {ruleId, lensId, span, severity:"note"|"flag",
whyRef}` — severity vocabulary has no "error" for style rules.
Acceptance: disabling a lens removes its flags entirely (test);
every flag names its tradition; Harper (Apache-2.0) only if M13
evaluation passed size/perf on mid-range Android, else original
rule subset — decision recorded, not assumed.

**1.2.5 Analysis overlays: rhyme / stress / heatmap.**
Purpose: §2 system as independent toggles (colors / letters /
patterns-only / heatmap / stress / slant strict↔loose), defaults per
workspace (rap: colors+letters+heatmap; poem: letters+stress
available; novel/journal: off). Inputs: C++ analyzer results via
contract, palette choice (Okabe–Ito default, Tol Muted, Mono-amber),
theme. Outputs: tail-only underlines with distinct patterns, gutter
scheme letters, density heatmap cells (size+step encode value),
stress dots above text. States: per-toggle on/off; legend sheet with
examples from the writer's own text; density guardrail (>60%
syllables highlighted in a bar → internal highlights step down).
Interactions: toggle ≤2 taps; tap gutter letter = family sheet
(members, perfect/slant counts, manual link/unlink); slant slider in
panel, applied on idle. Edge: family cap 7 simultaneous, recycle
only after ≥8 lines absent, dominant family pinned to slot A;
reassignment only on idle; estimated pronunciations marked estimated
(§4.16). Acceptance: grayscale screenshot reconstructs scheme
(test); contrast per slot both themes ≥3:1 non-text / ≥4.5:1 letters
(numeric); typing-freeze (no recolor <700ms after keystroke);
cross-fade ≤150ms opacity-only; TalkBack reads letters, never
colors.

**1.2.6 Teleprompter / presentation (Booth evolution).**
Purpose: performance reading: BPM scroll, bar-step practice, beat
dots, breath/performance marks in gutter, loop sections, tap-zone +
volume-key controls, wake-lock only here. Inputs: document, BPM/key
metadata, performance marks (§1.3 of plan), beat/take pins. Outputs:
5–10 words/line, current+next bar legible at 60cm, linear scroll
(motion signature) or stepped advance. States: setup / performing
(chrome hidden, wake-lock on) / paused (controls return) / rehearsal
(cue→recall→reveal progressive hiding, §5.5.2 memory mode; missed
days = no penalty). Interactions: tap zones left/right = back/
forward section, center = pause; volume keys step bars; swipe =
scrub sections (button twins on pause screen); *tick* on section
snap only if haptics on, never per beat by default. Edge: landscape
performance mode (V4/V6/V8) first-class; reduced motion → stepped
advance only, no auto-scroll; incoming call/background → pause +
exact resume <2s. Acceptance: BPM drift ≤1 frame over 16 bars at
90 BPM (host test, carried from M11); legibility check at 60cm on
V2/V4; wake-lock released on exit (test).

**1.2.7 Reader typography presets + Pure Focus.**
Purpose: reading as its own mode per genre (song sheet, manuscript,
screenplay, poem, journal) and distraction-free writing. Inputs:
genre pack, writer preset choices (size, line-height, measure
45–80ch cap on large viewports, theme). Outputs: paginated or
scrolled reader with gutter identity (§1.4), export-faithful
preview where applicable. States: reader / pure focus (chrome gone,
session intention only) / presentation (§1.2.6). Interactions:
enter/exit ≤2 taps; pinch text size (button twin in menu); swipe =
page/section (button twin). Edge: 200% font → measure cap relaxes,
no clipped controls; private doc reader requires unlock, locks on
background per writer setting. Acceptance: preset switch ≤3 taps;
reader resume exact position <2s; zero ambient motion.

**1.2.8 Body-of-work reflective view.**
Purpose: §5.5.2 reflective layer — the writer sees their body of
work (pieces, seasons, cumulative writing days, rhyme ribbons
§1.4.1) without ranking or comparison. Inputs: library metadata
(private docs counted only if writer opts in, titles never shown
locked). Outputs: calm library-level view, opt-in, private.
States: off (default) / on / empty-library (honest, no fake stats).
Interactions: open from library ≤2 taps; tap piece = open document.
Edge: no "top/best/most productive" language; seasons are writer-
named or calendar-neutral. Acceptance: string audit; opt-in default
off; private titles absent when locked (test).


### 1.3 Declarative plugin API v1 (sandboxed, no arbitrary code)

Decision gate (§9.4 of plan): Jane approves declarative v1 in M14 or
defers entirely. Design below is buildable either way; if deferred,
§1.3.1–1.3.2 (package format for genre/lens sharing) still ship as
data export, because Jane's own packs must export regardless.

**1.3.1 What a plugin is.** A signed-by-hash data package (`.verso`
zip) containing only declarative content interpreted by first-party
engines. No JavaScript, no WebView, no native code, no network, no
filesystem access beyond the import/export picker. Plugin kinds:
(a) **analysis view** — declarative queries over analyzer outputs
(counts, densities, scheme, structure fit) rendered by first-party
components (table, arc lane, heatmap, list); (b) **exporter
template** — declarative mapping from document model to a text
format (headings, gutter letters, section order, footer) rendered by
the existing export engine; (c) **prompt deck** — original prompts
with genre/workspace tags; (d) **genre pack** — section kinds,
templates/scaffolds (deletable, never mandatory), analysis profile,
Word Lab weighting, vocabulary, export preset (§3); (e) **lens
bundle** — knowledge-engine lenses {layer, school, era, genre tags,
rules, explanation} (§4.4); (f) **lexicon pack** — user-local word
entries with era/region/register tags (§4.13), labeled "your entry"
or pack author, never merged into the shipped lexicon.
Purpose: writers share craft setups (a blues pack, a kishōtenketsu
lens, a slam prompt deck) without code risk. Inputs: package file via
picker/share intent. Outputs: installed plugin in registry (§1.1.1)
with provenance. States: not installed / installing (validation
report) / installed-enabled / installed-disabled / incompatible
(apiVersion too new, reason shown) / quarantined (validation failed
after update). Interactions: install ≤4 taps from file open
(review permissions → install → *click*); enable/disable 1 tap in
plugin manager; uninstall with undo window, writer data (documents)
never touched. Edge: see §1.3.4 hostile-package cases.

**1.3.2 Package contract.**

```jsonc
// manifest.json inside .verso (zip, stored/deflate only)
{
  "apiVersion": 1,
  "id": "author.pack-name",          // unique, lowercase, dotted
  "version": "1.0.0",
  "title": "...", "summary": "...",
  "author": "...",                    // display only, unverified
  "license": "CC-BY-4.0",             // SPDX id, required, shown pre-install
  "kind": "genre-pack|prompt-deck|lens-bundle|analysis-view|exporter|lexicon",
  "capabilities": ["read:analysis", "read:metadata"],
  "workspaces": ["song"], "genres": ["blues"],
  "files": [{"path": "pack.json", "sha256": "..."}],
  "minAppVersion": "1.3.0"
}
```

Rules: total package ≤5MB, ≤64 files, each JSON ≤1MB, UTF-8, schema-
validated with unknown-field rejection at top level (forward-compat
via apiVersion, not silent ignoring); every content file listed with
sha256, unlisted files rejected; license field mandatory and shown
before install — a pack without a license is "all rights reserved,
personal use" labeled as such, never assumed free. Genre-pack and
lens-bundle payloads reuse the exact schemas of first-party packs
(one code path, no plugin-only dialect). Exporter templates are
data-only string templates with a fixed placeholder vocabulary
(`{{title}}`, `{{section.kind}}`, `{{line.schemeLetter}}`…) — no
expressions, no loops beyond section/line iteration provided by the
engine, output size capped at 10× document size.

**1.3.3 Capability/permission vocabulary (least privilege).**
`read:metadata` (titles, kinds, counts), `read:text` (document text
of the open doc only), `read:analysis` (analyzer outputs),
`write:suggestion` (propose insert/replace — writer accepts, undo
applies), `export:render` (produce export bytes via engine).
Explicitly nonexistent capabilities: network, filesystem, contacts,
audio, other documents, private-locked documents, settings writes,
background execution. Install screen lists capabilities in plain
language ("Can read the open document's text. Cannot access the
internet, other documents, or locked private documents."). Private
documents: plugins get nothing until unlock, and `read:text` on a
private doc requires a per-session writer grant, revoked on lock.
Acceptance: capability matrix test — each kind × each capability,
denied paths return typed errors, never data.

**1.3.4 Sandbox + hostile-package handling.**
Validation pipeline (Kotlin side, before any TS rendering): zip
structure (no absolute paths, no `..`, no symlinks, no nested zips,
compression-ratio cap vs zip bombs), manifest schema, hash match,
JSON schema per kind, string length caps, template placeholder
allowlist, prompt/lens text scanned for control characters and
bidi-override spoofing (rendered with visible markers if present).
Runtime: analysis views query through a bounded evaluator (max rows
5,000, max compute 100ms per render, cancellable, debounced idle —
never while typing); exporter output capped; a plugin that errors
3× in a session is auto-disabled with a plain-language notice and
one-tap re-enable. No plugin surface can overlay the editor, capture
input, or imitate system/Jane prompts (chrome is first-party, plugin
title always visible — anti-spoofing). Acceptance: sandbox escape
suite — path traversal, zip bomb, hash mismatch, oversized JSON,
template injection (`{{constructor}}`-class), capability escalation
attempt, bidi spoof, compute-exhaustion query — all rejected or
bounded, canvas unaffected, document bytes unchanged (hash before/
after).

**1.3.5 Plugin manager UI.**
Purpose: install/enable/disable/uninstall + provenance + license
disclosure in one place. Inputs: installed set, package files.
Outputs: list grouped by kind with author/license/capabilities/
version; detail sheet with Why-style explanation of what it does.
States: empty (honest: "No plugins. VersoPad works fully without
them." + import button) / list / detail / install-review / error.
Interactions: import ≤3 taps from manager; share own pack ≤3 taps
from genre/lens settings (export `.verso` via share sheet).
Edge: update = same id, higher version → diff summary (capabilities
changed = re-review required, *heavy* haptic on new `read:text`);
downgrade refused with reason. Acceptance: install-review always
precedes enable; no silent capability widening (test); manager fully
TalkBack/Switch operable.

**1.3.6 Shareable genre packs / lens bundles (first-party path).**
Jane's own packs export as `.verso` with his chosen license label
(default "personal use" until he picks), import on another device
restores defaults exactly. Round-trip test: export → wipe → import →
effective settings identical (§1.1.2 provenance shows pack source).
No marketplace, no accounts, no discovery feed (explicit non-goal).

### 1.4 Identity finish (§5 made concrete)

**1.4.1 Rhyme ribbon (library).**
Purpose: each song/poem's scheme fingerprint as color+pattern ticks
in the library — identity made from the writer's own writing.
Inputs: cached scheme analysis (computed idle, stored with doc
metadata; private docs: ribbon hidden unless writer opts in, never
computed while locked). Outputs: tick strip on document card (family
color + underline-pattern glyph + letter on long-press). States:
analyzed / not-yet (neutral slash motif placeholder) / opted-out /
mono-amber (patterns+letters only). Interactions: tap card = open
doc (ribbon never intercepts); long-press ribbon = scheme summary
sheet ("AABB · 4 families · 2 multis"). Edge: stale ribbon after
edit → recomputed on idle, cross-fade ≤150ms, never while typing in
that doc; grayscale still distinguishes families by pattern.
Acceptance: ribbon render ≤16ms/card in library scroll (host
profile); contrast ≥3:1 per tick both themes; identity test (§1.7).

**1.4.2 Verso-slash motif + icon system pass.**
Purpose: one visual grammar — scansion tick `´`/verso slash, section
spine patterns (solid verse, double hook, dashed bridge…) sharing
the rhyme-underline pattern language; bar gutter as signature in
every workspace (heatmap/bars, stanza/meter, scene spine, chapter
ticks, date spine). Inputs: existing `src/icons.tsx` + design
tokens. Outputs: audited icon set on one grid/stroke, empty-state
art (own SVG geometry only), app icon + adaptive-icon layers.
States: default / pressed / disabled / selected (amber earned:
dominant family, current line, record state, primary actions only).
Edge: icons legible at 24dp and 200% font (icons don't scale with
font, labels do); no emoji, gradients, glassmorphism, stock art
(anti-identity list as lint/review checklist). Acceptance: icon audit
table (grid, stroke, contrast ≥3:1); screenshot identity test with
name covered (§1.7); export identity (§1.4.4) uses same patterns.

**1.4.3 Microcopy pass.**
Purpose: craft-literate, unbiased, calm copy everywhere ("Bar 9 · B ·
multi ×3"), never SaaS/AI chatter on the writing surface, no grades,
no loss framing, no health/therapy claims, no genre ranked.
Inputs: full string inventory. Outputs: revised strings + style
rules doc (voice, vocabulary per genre, error-message pattern:
what happened / what is safe / next action). States: n/a (content).
Edge: error copy never blames writer, never claims data loss/safety
unverified; private/cloud copy states ciphertext-only plainly.
Acceptance: string audit green (banned-pattern list: streak-loss,
score/grade, "AI-powered", urgency); reading level spot-check;
TalkBack labels reviewed with strings.

**1.4.4 Export identity.**
Purpose: exports recognizable as VersoPad-made without watermarking
the writer's work: optional gutter scheme letters, section spine
patterns in PDF/PNG sheet, discreet footer ("Written with VersoPad"
toggleable, default off for manuscript/screenplay presets, on only
where writer chooses). Inputs: export presets (M11–M13). Outputs:
TXT/MD/JSON/Fountain/DOCX/PDF/EPUB + colored sheet PNG/PDF with
identity options. Edge: Fountain/plain-text exports stay spec-clean
(no identity bytes that break parsers); screenplay PDF stays
industry-format (identity never alters pagination). Acceptance:
round-trip parsers green with identity on/off; footer toggle ≤2 taps
in export sheet; grayscale sheet reconstructs scheme.

**1.4.5 Onboarding per workspace/genre.**
Purpose: first-run and first-visit-to-workspace guidance from real
workflows, skippable, resumable, never blocking writing. Inputs:
workspace/genre chosen, writer experience self-select (optional).
Outputs: ≤3-card intro per workspace (what this surface is, one
gesture + its button twin, where tools live), sample document
(original text, deletable) per genre pack. States: not-seen /
in-progress / done / dismissed-forever (respected). Interactions:
skip 1 tap always visible; start writing ≤2 taps from app open even
on first run (continue/capture path, §5.5.2 low-choice start).
Edge: onboarding never requires account, cloud, or plugin; reduced
motion = static cards; TalkBack linear order tested. Acceptance:
first-run open→writing ≤2 taps; dismiss respected across updates
(test); no dark-pattern copy (audit).

**1.4.6 Help rewritten from real workflows.**
Purpose: in-app help (`HelpPanel.tsx` successor) organized by task
("pin a take to a line", "share a genre pack", "why is this slant?")
with Why-inspector links (§4.8), searchable offline. Inputs: feature
inventory M10–M14. Outputs: help topics with steps, tap counts,
gesture+button twins, accessibility notes. States: browse / search /
topic / no-result (honest + command-sheet link). Edge: help content
versioned with app; stale-topic check in CI (every tool manifest id
has a help topic — build fails otherwise). Acceptance: help search
<50ms p95 (same index discipline as §4.15); every §1.2 tool +
plugin kind covered.

### 1.5 Accessibility finish (audited, not asserted)

**1.5.1 TalkBack full pass.**
Purpose: every core flow completable by screen reader; letters not
colors; structure announced (section kind, bar/line number, scheme
letter, lens name). Inputs: all M14 surfaces + canvas/library.
Outputs: content descriptions, roles, focus order, live-region
policy (save state polite, never while typing bursts). States:
browsing / editing / panel-open (focus trapped, return focus exact).
Edge: rhyme families announced as "family B, slant" never hue names;
heatmap announced as number; plugin surfaces announce plugin title
first. Acceptance: scripted TalkBack task suite (open→write→toggle
tool→export) passes on device; grayscale+reduced+TalkBack scheme
reconstruction passes (§5.5.3).

**1.5.2 Font scale 200% + display size.**
Purpose: text resizes to 200% without loss/clipping at 9 viewports.
Inputs: system font scale, in-app size. Outputs: reflowed layouts,
scrollable docks/toolbars, measure cap relaxed. Edge: V1 + 200% +
landscape keyboard → caret visible, ≥3 lines context; dock labels
wrap, targets ≥48dp. Acceptance: screenshot audit matrix 9×2
(font 1.0/2.0) zero clipped controls; automated layout-overflow
checks in CI where host-true, device check where not.

**1.5.3 Foldable/tablet split views + landscape.**
Purpose: draft + research/Word Lab side by side (V5–V9), landscape
performance mode, two-pane library→canvas. Inputs: viewport class,
hinge posture where platform reports it, writer pane choices.
Outputs: resizable split (drag divider, button-twin presets
50/50, 70/30, single), pane state in resume snapshot. States:
single / split / split-swapped / posture-folded (panes stack,
nothing lost). Interactions: divider drag with *tick* detents;
pane swap ≤2 taps. Edge: fold/unfold mid-typing → caret, selection,
scroll preserved exact; external keyboard shortcuts + cheat sheet
(discoverable, ≤2 taps). Acceptance: resize/fold fixture tests
preserve editor state hash; split open ≤2 taps; frame p95 in budget
during divider drag (transform-only).

**1.5.4 High-contrast theme + contrast audit.**
Purpose: third theme (beyond graphite dark / paper light) meeting
AAA body target 7:1, UI ≥3:1, rhyme slots re-verified, patterns+
letters carry scheme if color is reduced. Inputs: design tokens.
Outputs: token set + CI numeric audit for all themes. Edge: night
palette lowers blue/brightness without dropping below floor;
never pure-white-on-pure-black small text. Acceptance: contrast
report artifact per checkpoint, zero failures, no rounding up
(4.49:1 fails 4.5:1).

**1.5.5 Reduced-motion + frame audit.**
Purpose: `prefers-reduced-motion` + in-app toggle; JS/rAF paths
check `matchMedia` and listen for changes; reduced = fades/instant
with identical information/state. Inputs: motion token table, every
animated transition. Outputs: motion audit table {transition,
duration token, properties, reduced equivalent}. Edge: springs/FLIP
collapse to instant; rhyme stagger off; ambient motion zero in
editor/reader regardless. Acceptance: every transition has a
reduced equivalent (table complete or build fails); no hard-coded
durations outside token file (lint); zero layout/paint properties
animated (lint); p95 frame budget at simulated 120Hz.

**1.5.6 Motor finish + Switch/Voice Access.**
Purpose: tremor/dwell support (§5.5.1): adjustable long-press,
ignore-repeat debounce on destructive actions, no time-limited
interactions, large-target mode 56dp, undo everywhere instead of
confirmation. Inputs: accessibility settings (global scope).
Outputs: applied timings/targets across all surfaces incl. plugins
(first-party chrome enforces). States: standard / large-target /
dwell-friendly (long-press threshold raised, drag alternatives
shown). Edge: sprint timers never gate actions; dictation correction
UI (raw transcript kept, low-confidence spans marked, one-tap
alternates, never overwrites without explicit accept — M11 surface
audited here). Acceptance: core flows completable via Switch Access
(device script); voice-access labels match visible labels (audit);
destructive-action debounce fixture.

**1.5.7 Stylus recognition decision (gate, not build).**
Purpose: M12 margin annotation exists; M14 decides handwriting-to-
text: evaluate open-source recognizers (Tier B) vs ML Kit Digital
Ink (offline ~20MB model, opt-in download breaks pure no-network
first run) vs defer. Inputs: license/size/accuracy evaluation on
writer-like fixtures (original test ink). Outputs: decision doc with
numbers; ink remains stored as strokes either way, recognition
off by default if adopted. Acceptance: decision recorded with
license register row; no recognizer ships without Jane's go.

**1.5.8 Bias audit + slang/editorial queue (§4 M14 obligations).**
Purpose: §4.7 bias acceptance re-run over full engine + M14
surfaces; slang lexicon growth (original entries, two attestations,
era/region/register tags, origin-community credited, audience-risk
labels — §4.13); editorial queue (conflicts, single-source fields,
"this looks wrong" local reports — §4.16) + reference-verification
log review (§4.17: facts only, expression never; gap list shrinking).
Inputs: datasets, golden set, verification log. Outputs: audit
report {bias tests, conflict count trend, provenance completeness,
license scan}, dataset version bump with changelog if entries added.
Edge: user-contributed entries stay local personal packs; AAVE and
other varieties never flagged as errors/slang. Acceptance: 100% of
shipped fields carry provenance; golden set green; license scan
proves no study-only/NC/GPL/LGPL text or code in APK; SA silo
attribution present and physically separated.

### 1.6 Contracts/storage summary (M14 additions)

SQLite (via M10 unified store; private-scope rows encrypted with
document key): `tool_settings(scope, scope_id, tool_id, key, value)`,
`plugins(id, version, kind, manifest_json, capabilities_json,
license, enabled, installed_at, package_hash)`,
`plugin_data(plugin_id, key, value)` (capped 1MB/plugin, wiped on
uninstall with undo window), `sprints(...)` (§1.2.2),
`resume_state(doc_id, cursor, scroll, section, panels_json,
next_move, updated_at)`, `help_index` (derived, rebuildable),
`ribbon_cache(doc_id, scheme_json, computed_at)`. Contract version
bump (additive only): tool/plugin capability enums, exporter
placeholder vocabulary, resume-state fields. Migrations additive
with rollback tests; downgrade (older APK over newer data) opens
read-only with plain-language notice, never corrupts. Backup bundle
includes tool settings, plugins (packages re-validated on restore),
sprints, resume state; private-scope rows only inside encrypted
bundle. Acceptance: backup→fresh-install restore reproduces tools/
plugins/settings exactly (test); bundle manifest lists inclusions
honestly.

### 1.7 M14 acceptance suite (IDs; all must pass or be honestly deferred)

- M14-T01 Tap counts: open→writing ≤2; tool open ≤1 from canvas;
  toggle ≤2; command run ≤3; sprint start ≤3; plugin install ≤4
  from file; help topic ≤3. Measured V2 + V7, font 1.0/2.0.
- M14-T02 Resume: kill during writing/sprint/performance → editable
  exact position <2s, next-move cue first. Device + host.
- M14-T03 Typing freeze: injected sync/badge/plugin events during
  typing burst → zero UI, zero recolor/motion <700ms after keystroke.
- M14-T04 Contrast: numeric audit all themes incl. rhyme slots,
  heatmap steps, ribbon ticks; zero below floor.
- M14-T05 Motion: token lint, transform/opacity lint, reduced-motion
  table complete, frame p95 at 60/90/simulated-120Hz.
- M14-T06 Targets/reach: ≥48dp (56dp large-target), top-10 actions
  bottom arc V2, left-hand mirror, 9 viewports × font 1.0/2.0.
- M14-T07 TalkBack + Switch + Voice Access core-flow scripts;
  grayscale+reduced+TalkBack scheme reconstruction.
- M14-T08 Plugin sandbox escape suite (§1.3.4) + capability matrix +
  private-doc plugin denial.
- M14-T09 Bias/copy audits: string audit, lens-disable removes
  flags, dialect/code-switch fixtures zero error flags, every flag
  names tradition.
- M14-T10 Identity test: Jane identifies VersoPad from screenshot
  with name covered (library, canvas, reader, export sheet);
  failure = identity iteration, not a pass.
- M14-T11 Data safety: backup/restore incl. tools/plugins/settings;
  private settings/plugins absent from plaintext; downgrade
  read-only.
- M14-T12 Regression: vitest/C++/Python suites green and grown;
  verify-apk green; R8 unsigned smoke green (§2.1).

### 1.8 M14 lane sizing + dependencies

Coordinator + 8 lanes, one session; sizes S ≤¼ session, M ≈½, L ≈1
lane-session. L1 tool platform/registry/dock/command (L; blocks
L2–L4). L2 first-party tools counts/sprints/typewriter (M; needs
L1). L3 lint/overlay tool surfaces (M; needs L1, M11/M13 analyzers).
L4 teleprompter/reader/focus/body-of-work (M; needs L1, M11 Booth).
L5 plugin format/validator/sandbox (L; needs §1.1.1 manifest,
Kotlin bridge; blocks L6). L6 plugin manager + pack share/import
(M; needs L5). L7 identity ribbon/icons/microcopy/export/onboarding/
help (M; parallel from start). L8 accessibility audits + bias/slang
queue (M; needs L2–L7 surfaces, runs last as audit+fix). Integration
lane = coordinator: contract bump, migrations, backup coverage,
acceptance suite, checkpoint. Dependencies: M10–M13 entry criteria
(§0.1); Jane decision §9.4 (plugin v1 or defer) before L5 starts.

### 1.9 M14 cut line (in order; cut from the bottom)

Keep always: tool platform + dock/command finish, accessibility
audits (TalkBack/200%/contrast/reduced-motion), identity ribbon +
microcopy, bias audit. Cut first: body-of-work view → stylus
decision doc (defer) → plugin kinds exporter/analysis-view (ship
genre/lens/prompt/lexicon data packs only) → whole plugin API
(defer to post-M15, data-pack export still ships) → onboarding
per-genre samples (keep per-workspace cards). Never cut: sandbox
validation if plugins ship at all; private-doc plugin denial;
contrast/motion audits.

---

## 2. M15 — Release prep + ecosystem

Goal/identity: a product other writers can buy, without betraying
local-first. One session + Jane gates. **This milestone prepares a
release; it does not sign one.** Signing, price, distribution,
privacy URL, cloud registration, and repo visibility are Jane's
decisions (§9.5–9.8 of plan), each presented as a decision packet
with live-verified facts, never pre-decided by a lane.

### 2.1 Release engineering (unsigned/R8 prep only)

**2.1.1 Versioning + build variants.**
Purpose: reproducible, inspectable builds. Inputs: versionName/
versionCode policy (monotonic code, semver name), changelog.
Outputs: debug APK (Jane testing), unsigned release APK/AAB
(R8-minified, resource-shrunk) for smoke + size report. States:
debug / unsigned-release / (signed — Jane gate, outside lanes).
Edge: versionCode never reused; downgrade install refused by
Android, data read-only path (§1.6) covers sideload accidents.
Acceptance: clean-checkout build script runs end-to-end; artifact
hashes + sizes recorded in STATE/CHANGELOG per checkpoint.

**2.1.2 R8 / shrink / ABI prep.**
Purpose: release build that behaves identically to debug. Inputs:
keep-rules for JNI/C++ core, Capacitor bridge, serialization,
dataset loaders. Outputs: mapping file (archived per version,
never shipped in APK), size report by component (code, datasets,
assets). Edge: reflection/JNI entry points obfuscated → crash only
in release; dataset lazy-load paths shrunk away. Acceptance: R8
unsigned smoke on device/emulator matrix (install, open library,
write, rhyme analysis, export, backup/restore) — carried from 1.2.0
smoke (7.67MB unsigned) and expanded; mapping file retained for
crash deobfuscation; no `proguard` keep-all shortcuts without
commented reason. ABI: arm64-v8a + armeabi-v7a + x86_64 (emulator/
Chromebook) unless size/maintenance evidence says otherwise;
16KB-page-size alignment verified for native libs (current Android
requirement — verify live at build time). No size limit (Jane), but
size is reported honestly per component.

**2.1.3 Verification script hardening (`scripts/verify-apk.sh`).**
Purpose: one command proves artifact claims. Checks: signature state
(debug-signed vs genuinely unsigned vs Jane-signed), zipalign,
versionCode/name, min/target SDK, permissions list vs allowlist
(mic, internet-optional-sync, notifications if any — each justified
in §2.2.3), no INTERNET-required behavior (offline first run),
native lib ABIs/alignment, dataset provenance manifest present,
license scan (no Tier C text/code, SA silo separated+attributed),
no secrets/keystore material in artifact or repo (scan), backup
rules fail-closed (allowBackup=false + extraction rules, encrypted
bundle is migration path — 0.9.0 posture preserved). Acceptance:
script fails loudly on seeded violations (test fixtures); 8/8 at
1.2.0 grows, never shrinks.

**2.1.4 Signing handoff (Jane gate — lanes never create keys).**
Purpose: when Jane chooses, signing is a short, safe ceremony.
Lane deliverables: (a) plain-language guide — what a keystore is,
why losing it blocks updates, backup guidance (two offline copies,
password manager), Play App Signing vs self-managed trade-offs
(facts verified live at decision time); (b) unsigned artifact +
hash for Jane to sign or upload; (c) post-sign verification steps
(install-over-debug data-intact test, or documented migration if
signature change forces reinstall — stated honestly before he
commits). Explicit prohibitions: no lane generates a keystore,
chooses/knows/stores a password, or receives one in chat; secure
entry only; no keystore file in repo/workspace/backups. Acceptance:
guide reviewed by Jane; dry-run with a throwaway *test* key on a
non-release build only if Jane asks, test key destroyed after and
never used for a public artifact. (Default: no dry-run key at all.)

**2.1.5 Release notes + support readiness.**
Purpose: honest changelog for writers (features, fixes, known
limits), in-app "what's new" (dismissible, never while typing),
FAQ from help (§1.4.6), support channel decision (email/GitHub
issues/none — Jane picks; no account system built). Edge: known-
limits list includes device-verification status truthfully.
Acceptance: notes match shipped build (checklist); no claim in
notes/listing that acceptance suite didn't prove.

### 2.2 Distribution decision packet (Jane decides; lanes prepare)

**2.2.1 Options compared even-handedly.** Google Play vs direct APK
(own site/Payhip/itch) vs both. For each, verified live at decision
time (never from memory): fees (developer account, per-sale cut),
policy constraints (permissions justification, target-API deadlines,
data-safety form), update mechanics, refund/support burden, $0
compatibility. One-time price vs free vs pay-what-you-want —
positioning evidence: subscription rivals' traps (caps, credits,
accounts) are what VersoPad differentiates against; no
subscriptions/ads/AI credits/caps in any option (plan non-goal).
Output: one-page packet + recommendation only if Jane asks.
Acceptance: every number sourced+dated in packet; no lane enrolls,
pays, or publishes anything.

**2.2.2 Store listing assets (original only).**
Purpose: listing that shows the real product. Inputs: identity
system (§1.4), device screenshots of own UI (library ribbon, rhyme
canvas, Booth, novel board, journal, reader — motion honesty:
screenshots/GIFs show real behavior, no staged capabilities).
Outputs: icon (own SVG), feature graphic (own geometry/type),
screenshots at required sizes (verify live), short/long description
(unbiased, craft-literate, no superlative claims unproven, no
competitor disparagement, accessibility features stated factually),
changelog text. Edge: screenshots contain only original sample
writing (no Jane's private work, no copyrighted text); alt-text for
listing images where platform supports. Acceptance: asset inventory
with provenance (all original); claims cross-checked vs acceptance
suite; Jane approves final listing copy before any submission.

**2.2.3 Privacy policy + data-safety drafts.**
Purpose: claims match network audit. Inputs: permission list,
cloud adapters, plugin capability model. Outputs: privacy policy
draft (Jane hosts at his URL — lane never publishes), Play
data-safety answers draft, permissions justification text (mic =
takes/dictation on-device; internet = optional encrypted sync only,
ciphertext; notifications if used = writer-set reminders only).
States: draft / Jane-approved / hosted (Jane). Edge: policy states
no accounts, no telemetry, no ads, local-first, ciphertext-only
cloud, plugin no-network — each claim tied to a test (network audit:
fresh install + core flows = zero network calls unless writer
enables sync). Acceptance: network-audit test green; policy/claims
review checklist signed off by Jane before submission.

**2.2.4 Name/trademark check.**
Purpose: "VersoPad" vs existing browser tool "Versepad" (§3.3) and
any other proximity. Lane work: research memo (existing uses,
classes/territories, app-store search results, domain/social handle
availability — facts with dates/sources). Not legal advice; if risk
appears, options presented (keep/rename/qualify) for Jane, possibly
with a real attorney if he chooses. Acceptance: memo delivered
before listing submission; no lane contacts any third party.

**2.2.5 Repo visibility.**
Jane confirms private/public for `kodawilson0426-lab/VERSOPAD`
(existing gate). Lane prep: secret scan of history, LICENSE file
decision packet (proprietary vs open — Jane's call, affects plugin/
dataset licensing language), contributor expectations if public.
Acceptance: scan report; no visibility change without Jane.

### 2.3 Cloud live prep (ciphertext-only, Jane registers)

**2.3.1 Drive/Dropbox registration session pack.**
Purpose: adapters flip live via config once Jane registers his own
developer apps. Lane deliverables: step-by-step guide (what to
click, what values to copy into secure entry, scopes to request —
least privilege, app-folder only), config template with placeholders
(no secrets in repo), verification script (connect → upload
encrypted bundle → download → decrypt → hash match; server-side
bytes inspected = ciphertext only). States per adapter: setup-needed
/ configured / connected / error (plain-language, retry, never
data loss — local copy always authoritative). Edge: token storage
in Keystore secure store (existing); revoke/disconnect wipes tokens;
conflict = keep-both (existing posture). Acceptance: guide walked
through with Jane or explicitly deferred; ciphertext-only verified
on real server (WebDAV/PocketBase already verified 0.8.0; Drive/
Dropbox same test once registered).

**2.3.2 WebDAV/PocketBase setup guide + Firebase stance.**
Self-host guide (server package exists), $0 options stated honestly
(own hardware/free tiers verified live, limits named). Firebase
Storage stays default-skipped (Blaze = paid) unless Jane chooses
otherwise — adapter remains behind config, no nagging UI.
Acceptance: guide tested against local server fixture; Firebase
absence breaks nothing (test).

**2.3.3 Sync UX finish.**
Purpose: sync status understandable without accounts-speak. UI
states: off / idle-synced (time) / syncing (progress, cancellable) /
conflict-kept-both (review sheet) / error (reason + retry).
Interactions: manual sync ≤2 taps; auto-sync opt-in only, never
while typing (queued to pause), never on metered connection unless
writer allows. Edge: private docs sync only as encrypted bundle
parts; plugin data syncs only if writer opts in. Acceptance:
airplane-mode → write → reconnect → sync, zero loss (device test);
status copy audit (no urgency/shame).

### 2.4 Ecosystem

**2.4.1 Feedback bundles.**
Purpose: writer shares a piece for comment without accounts/cloud
lock-in. Inputs: selected documents/sections, include/exclude
(private excluded by default; takes/beats opt-in), optional
passphrase encryption (same bundle crypto). Outputs: `.verso-
feedback` file (documents + comments file format) via share sheet;
import side: read-only view + comment threads anchored to
lines/sections, export comments back as a file. States: composing /
shared / received / commenting / returned. Interactions: compose
≤4 taps from document; comment on line ≤2 taps. Edge: recipient
without VersoPad gets plain-text/Markdown fallback inside bundle;
comments never modify original text; bundle manifest lists contents
honestly. Contract: `FeedbackBundle {version, docs[], comments[]
{anchor:{docId,sectionId,lineHint,quoteHash}, authorLabel, body,
createdAt}}` — quoteHash detects anchor drift, UI shows "line moved"
instead of mis-anchoring. Acceptance: round-trip two-device (or
fixture) test; private exclusion test; anchor-drift fixture.

**2.4.2 Importers: Scrivener/Obsidian/plain folders.**
Purpose: writers bring existing work in. Scope: plain-text first —
folder of .md/.txt → documents/sections (headings → sections),
Obsidian vault (markdown + frontmatter subset, wikilinks → links or
plain text with report), Scrivener project (binder structure from
its XML + RTF/text — observed-structure implementation, no
compatibility overclaim, fixtures authored originally). Inputs:
folder/file via picker. Outputs: imported library + import report
(created/skipped/converted-with-loss list). States: picking /
preview (counts, structure tree) / importing (progress, cancellable)
/ report. Interactions: preview before commit, ≤4 taps to start;
undo = delete imported set (tagged import batch). Edge: huge vault
(10k files) → streaming, memory-bounded, progress honest; duplicate
titles disambiguated, never overwritten; encoding detection with
fallback report. Acceptance: fixture suites per importer incl.
loss-report accuracy; no network; originals untouched (hash check).

**2.4.3 Backup/restore migration guide.**
Purpose: device migration without fear: encrypted bundle export →
new device import, what is/isn't included (audio/entities/
snapshots/clips/plugins/settings — honest manifest), Auto Backup
fail-closed explanation, keystore/password-loss consequences stated
plainly. Deliverables: in-app guide + docs page, tested by
fresh-install restore (§1.6/M14-T11) on a second device/emulator.
Acceptance: guide steps match UI exactly (walkthrough test);
restore <5 min for fixture library, hash-verified.

**2.4.4 Desktop companion evaluation (study only).**
Purpose: plan, not build, unless Jane approves: Tauri/WebView reuse
of TS/React core, what ports (editor, analyzers via WASM/native),
what doesn't (Keystore, haptics, stylus), file-format compatibility
(same SQLite/bundle), $0 toolchain, license register for any new
dependency. Output: evaluation doc with effort/risk/options.
Acceptance: doc delivered; zero desktop code without Jane's go.

**2.4.5 Update channel.**
Depends on §2.2.1: Play updates, or direct-APK in-app update check
(opt-in, writer-triggered, hash-verified download, never silent
install), or manual. No forced updates, no version-expiry lockout,
old versions keep working offline. Acceptance: chosen channel
documented; update preserves data (install-over test with
Jane-signed build when it exists, unsigned prep before).

### 2.5 M15 acceptance suite

- M15-T01 Unsigned R8 build green; device/emulator smoke matrix
  (V2/V4/V7 classes) core flows pass; size/ABI/alignment report.
- M15-T02 verify-apk hardened checks green + seeded-violation
  fixtures fail as expected; secret/keystore scan clean.
- M15-T03 Network audit: zero calls fresh-install core flows;
  sync-enabled calls only to writer-configured endpoints,
  ciphertext-only verified.
- M15-T04 Listing/privacy/name packets complete, sourced, dated;
  claims ↔ acceptance cross-check; Jane approval recorded or
  explicitly deferred.
- M15-T05 Feedback bundle + importer round-trips; private exclusion;
  anchor-drift and loss-report fixtures.
- M15-T06 Migration guide walkthrough: fresh restore hash-verified.
- M15-T07 Tap/resume budgets still hold on release build (M14-T01/
  T02 re-run against unsigned release artifact).
- M15-T08 Honest gate list: signing, price, distribution, privacy
  URL, cloud registration, repo visibility — each Jane-decided,
  Jane-deferred, or pending; nothing presented as done that isn't.

### 2.6 M15 lane sizing + dependencies

Coordinator + up to 8 lanes, one session + Jane gates. L1 release
engineering/R8/verify script (M). L2 signing guide + distribution/
price packet (S; research, live-verified). L3 listing assets/copy
(M; needs M14 identity). L4 privacy/data-safety/name/repo packets
(S–M). L5 cloud guides + verification scripts (M; real-server tests
need Jane registration for Drive/Dropbox). L6 feedback bundles (M).
L7 importers (L; plain-folder first, Scrivener last). L8 migration
guide + desktop evaluation + update channel (S–M). Dependencies:
M14 complete (identity for listing, plugin format for feedback
bundle reuse); Jane gates §9.5–9.8 can jump the queue (§8.8) —
release prep never blocks on them, publication always does.

### 2.7 M15 cut line (in order; cut from the bottom)

Keep always: unsigned/R8 prep + verify hardening, privacy/network
audit, signing handoff guide, migration guide, honest gate list.
Cut first: desktop evaluation → Scrivener importer (keep plain/
Obsidian) → feedback comments return-path (keep share+read) →
listing asset variants beyond required → cloud guide polish (keep
correctness). Never cut: no-keystore-creation rule, ciphertext-only
verification, claims↔tests cross-check, Jane approval before any
publication/enrollment/payment.

---

## 3. Combined risks + open Jane decisions

Risks: plugin scope creep (fence: declarative-only, §1.9 cut);
accessibility audit findings eating the session (that is the point —
cuts come from plugins/body-of-work, never audits); R8-only defects
(smoke matrix early, not at checkpoint); store policy/fee changes
(verify live in packet, date every number); name proximity
(memo before listing); keystore loss (guide + backups, Jane-held);
support burden post-release (channel choice is Jane's, FAQ/help
first). Open decisions carried from plan §9: plugin v1 or defer
(§1.3); price + distribution + privacy URL (§2.2); cloud
registration timing, Firebase Blaze default-no (§2.3); keystore via
secure entry when ready (§2.1.4); repo private confirmation +
name check (§2.2.4–2.2.5). Each is presented with options and
evidence; none is pre-decided by this plan.

*Plan only. Jane approves before building. No keystore is created by
any lane; signing is Jane's via secure entry.*


---

# VersoPad — Detailed Plan Lane D: Architecture & Sequencing (M10–M15)

Prepared 2026-12-28 (EST) as the detailed architecture/sequencing companion to
`docs/PLAN-M10-M15.md`. Inputs read in full: `PLAN-M10-M15.md`, `docs/CONTRACT.md`
(v1 + M1 v2 addendum + tonight v3 universal addendum), `ARCHITECTURE.md`, and
`STATE.md`. **Plan only — nothing here is built or approved until Jane says go.**
Where this document and `PLAN-M10-M15.md` disagree on scope, the plan wins on
*what* and this document wins on *how it is sequenced and integrated*; conflicts
are flagged to the coordinator, never silently resolved in code.

Baseline note: `STATE.md` records 1.2.0 as the last built checkpoint (vitest
1195/1195, C++ 97/97, verify-apk 8/8, R8 unsigned smoke passed, nothing
device-verified). This lane was briefed to plan additive migration **from
1.2.1**; §3 therefore treats 1.2.1 as the shipped baseline and makes every
migration step idempotent from 1.2.0 as well, so the plan is correct whichever
of the two Jane actually has installed. No migration step may assume a 1.2.1-only
field exists.

Standing rules (inherited, non-negotiable, restated because every schema and
sequence below is shaped by them):

1. **Hybrid, original code.** Kotlin (native shell/storage), TypeScript/React
   (UI on ProseMirror primitives), C++ (deterministic analysis core), Python
   (reference + dataset compilers, not shipped). No Tiptap/Tailwind/shadcn/
   Lucide, no external assets, own SVG icons, system fonts (one possible
   Jane-decided exception: an open-licensed embedded font for Unicode PDF).
2. **Free open source, license-gated, three tiers.** Tier A original-only
   (identity: document model, editor behavior, rhyme/flow algorithms, Word Lab
   ranking, design, templates, lens explanations). Tier B permissive open
   source used directly behind our adapters (MIT/Apache-2.0/BSD/ISC/CC BY/
   public domain), each with a `LICENSES.md` entry and in-app attribution.
   Tier C study-only, never shipped (competitor code/assets, GPL/AGPL/LGPL
   code or data, NC-licensed material, paid extensions, asset packs).
3. **No copyrighted ingestion, ever.** The knowledge engine is rules/data
   compiled from public-domain and openly-licensed sources plus our own
   authored tables — not a neural model, never trained on copyrighted text,
   lyrics, manuals, or corpora. Copyrighted dictionaries (Oxford,
   Merriam-Webster, Cambridge, Green's, Urban Dictionary, Partridge) are
   reference-only under the clean-room verification workflow (plan §4.17):
   individual factual lookups, facts recorded, expression never copied,
   shipped gloss written originally. Scraped datasets are rejected whatever
   label they carry, because a scraper cannot grant rights it does not hold.
4. **Unbiased by design.** No genre, era, style, theory school, dialect, or
   Jane's own style is favored. Competing theories ship as alternative
   *lenses*, even-handedly explained; defaults are neutral, visible, and
   changeable; analysis describes against a chosen lens and never grades.
   Dialects and code-switching are systems, never errors.
5. **Local-first, $0 stack, no size limit.** Everything works offline in the
   APK; cloud is optional and ciphertext-only; private documents are excluded
   from search/stats/compile/cloud unless unlocked in memory. Big is fine,
   slow is not: performance budgets (§10) are build gates, not aspirations.
6. **Quality gate over breadth; verified checkpoints; Jane-approved pushes.**
   Tests actually run before anyone claims they pass; incomplete work is
   never marked finished; animations never while typing; all-Android
   responsive (9 viewports), not Note10+-only.

---

## 1. Architecture: layer responsibilities (unchanged seams, deepened)

The M0 hybrid seam is proven and is not re-litigated. M10–M15 deepen each layer
behind the same boundaries; no layer grows a second job.

| Layer | Owns | Never owns |
|---|---|---|
| **Kotlin** (`native/kotlin/**`, integrated copy `android/app/src/main/java/**`, kept byte-identical) | Capacitor plugin `VersoPadNative`; SQLite schema + migrations; dataset asset storage/versioning; Keystore credential/token store; share sheet / file picker / mic grant / back button / keyboard / haptics / S Pen plumbing; lazy dataset byte hand-off to C++ | Analysis logic; UI state; plaintext of private documents (ciphertext only passes through) |
| **TypeScript/React** (`src/**`) | Original UI/design system; ProseMirror-primitives editor; lens picker + Why inspector rendering; visualizations (scheme letters, heatmap, arc lane, Tonnetz, beat grid); genre-pack/lens-bundle data interpretation; WebCrypto private-doc encryption; export/import generators | Reimplementing analysis (renders contract results only); direct native calls outside `src/native/bridge.ts` |
| **C++** (`native/cpp/**`) | Deterministic analyzers behind the JSON contract: rhyme/prosody/scansion, pitch/scale/chord math (cents-accurate), progression/PLR graph, voice-leading checks, rhythm/groove grids, figure/style lints, form/scheme recognizers, dictionary index queries | Network; filesystem policy; UI; nondeterminism (same input + same dataset version ⇒ same output, always) |
| **Python** (`reference/**`, not shipped) | Reference implementations of every analyzer; dataset compilers (§5); golden-vector authoring; provenance/license scan tooling; diff reports | Anything in the APK; anything Jane's data touches |

Cross-cutting invariants:

- **One contract, versioned** (§4). TS types in `src/contract.ts` are generated
  from / checked against `docs/CONTRACT.md`; the coordinator owns both.
- **The archive is the SQLite row, not WebView state.** Kill-reopen must
  restore exact cursor/scroll/section/panels (plan §5.5.2, resume < 2 s).
- **Analysis never runs on the typing path.** Debounced 700–900 ms idle or on
  line commit; highlights cross-fade ≤150 ms opacity-only; no recolor under
  the caret; reduced-motion honored (plan §2.6, §5.5.3).
- **Private means private everywhere.** Any new store, index, cache, backup,
  or export path must state its private-doc behavior in its lane report;
  "forgot private" is a checkpoint-blocking defect class, not a bug ticket.
- **Data, not forks.** Genre packs, lens bundles, form templates, prompt
  decks, and declarative plugins are versioned data interpreted by one
  universal engine (§2.5–§2.6). A genre never gets its own code path.

---

## 2. Data schemas

Conventions for every schema below: ids are UUID strings minted client-side;
timestamps are epoch milliseconds; all JSON crossing the bridge is validated
on both sides (Kotlin and TS mirror each other, as metadata validation already
does in v3); unknown extension keys are preserved but bounded (the v3 metadata
bounds — ≤32 keys/object, ≤2,048-char strings, ≤200-entry arrays, ≤4 container
levels, ≤16,384 chars serialized — are the template for every extensible
object); present-but-invalid values are rejected, never silently defaulted,
except a corrupt stored row degrading to a safe default so the writing itself
always loads. Schemas are **additive**: new fields are optional with defined
defaults; no field is renamed, retyped, or removed within a major contract
version (§4).

### 2.1 Documents

Canonical document (contract v4 shape; v1–v3 fields unchanged):

```json
{
  "schemaVersion": 4,
  "id": "uuid",
  "title": "string (trimmed, max 500 chars)",
  "docType": "song|novel|poem|screenplay|journal|general",
  "genrePackIds": ["string"],
  "bodyJson": "string (serialized ProseMirror doc, §2.2)",
  "bodyText": "string (derived on save, TS side; analysis/search source)",
  "metadata": { },
  "createdAt": 0, "updatedAt": 0
}
```

- `genrePackIds` (new in v4, M10 plumbing): zero or more genre packs (§3 of
  the plan — mixable, e.g. country-rap, horror-comedy), ordered, first is
  primary for defaults. Default `[]` = neutral defaults. Genre preselects a
  visible bundle of lenses/templates/analysis profile; it never gates a tool.
  Stored as `genre_pack_ids_json TEXT NOT NULL DEFAULT '[]'` beside the v3
  `doc_type`/`metadata_json` columns.
- `metadata` extends the v3 object additively. v3 keys (`bpm`, `key`,
  `timeSignature`, `goalWords`, `tags`, `folder`, `private`, `crypto`) keep
  their exact validation. New optional keys, each strictly typed when present:
  `lensBundleId` (string), `lensOverrides` (map lensId → enabled boolean),
  `endingState` (`resolved|ambiguous|cliffhanger|final-word-event`, song/poem/
  novel), `letter` (`{addressee?, state: unsent|sent|answered}`), `nextMove`
  (string ≤280 chars, the resumption cue), `sessionIntention` (string ≤280),
  `pinned` (boolean), `seriesId` (uuid, novel series bible), `compilePresetId`
  (string). The 16,384-char serialized bound still applies; anything larger
  belongs in a table (§2.3), not metadata.
- `bodyText` derivation is unchanged in spirit and extended by node type:
  lyric/prose lines only, sections separated by one blank line, section
  labels, performance marks, and entity annotations excluded, so bar counts,
  rhyme analysis, and search stay clean. List/checklist items contribute one
  line each; link text contributes, link URL does not. The derivation is a
  pure function with golden fixtures (§9) because analysis correctness rides
  on it.
- Private documents: `bodyJson`/`bodyText` are AES-GCM ciphertext (WebCrypto,
  PBKDF2-SHA256 210k iterations, salt/iv in `metadata.crypto`), stored title
  "Private entry", unlock in-memory only, wrong passphrase = clean error,
  never a plaintext fallback. **Every new field above inherits this:** for a
  private document, `genrePackIds`, `lensOverrides`, `nextMove`, and any
  entity/snapshot/clip rows (§2.3) are either inside the encrypted payload or
  in encrypted rows — never plaintext columns that leak structure. The one
  deliberate exception is `docType` + `private` flag themselves (needed to
  render the locked library entry); the lane report must say so explicitly.

SQLite (Kotlin-owned, `versopad.db`): `documents(id, title, body_json,
body_text, doc_type, metadata_json, genre_pack_ids_json, word_count,
created_at, updated_at)` plus the v3-era `overrides(word, phonemes)` and
`saved_words(word, created_at)`. `word_count` is a stored column recomputed
on save (list view never parses bodies). Indexes: `updated_at`, `doc_type`,
`folder` (via generated column or expression index — coordinator picks at
M10 integration; either is additive).

### 2.2 Sections, blocks, marks (bodyJson)

ProseMirror doc content remains `section+`. Section node attrs grow
additively from v2/v3 `{id, kind, label}`:

```json
{ "id": "uuid", "kind": "SectionKind", "label": "string",
  "parentId": "uuid|null", "order": 0,
  "voiceId": "uuid|null", "perspective": "string|null",
  "arc": { "tension": 0.0, "energy": 0.0 },
  "chord": "string|null", "keyOverride": "string|null", "capo": 0,
  "includeInCompile": true, "status": "draft|revising|done|null",
  "povEntityId": "uuid|null", "beatIds": ["uuid"] }
```

- `SectionKind` is an open additive enum. v2: verse|hook|chorus|bridge|intro|
  outro|adlibs|notes. v3: + chapter|scene|stanza|act|part. v4 (M10): no new
  kinds (model depth is blocks/marks, below). v5 (M11): + dialogue|letter|
  call|response|vamp|drop|build (scene/character work, gospel/EDM forms).
  v6 (M12): + part/chapter/scene hierarchy is expressed via `parentId`, not
  new kinds; + slugline-adjacent kinds only if Fountain round-trip demands
  them. Unknown kinds from a newer version render as `notes` with the
  original kind preserved in attrs (forward-compatibility rule, §3.4).
- **Hierarchy (M12 novel):** `parentId` + `order` make part > chapter > scene
  a tree over the same flat section list. Invariants: parent must exist in
  the same document, no cycles, depth ≤ 4, siblings totally ordered by
  `order`. Flat documents (all of 1.2.1) are depth-0 trees — migration is
  "every section gets `parentId: null`, `order` = current position" (§3).
  Binder/board/outline/continuous-draft are four renderings of this one
  tree; restructure in any view restructures everywhere (acceptance test).
- `voiceId`/`perspective` (M11): per-section character voice (entity ref,
  §2.3) and perspective tag; per-line override via mark (below). Powers
  per-voice rhyme profiles and dialogue tuner without forking the model.
- `arc` (M11): writer-sketched tension/energy, each 0–1, writer tags only —
  never inferred emotion scoring (plan §5.5.2 acceptance).
- `chord`/`keyOverride`/`capo` (M11): optional section metadata, validated
  like metadata `key`; transpose/Nashville views derive, never mutate text.

Block nodes inside a section (`block+`): v2/v3 paragraph|heading. v4 (M10,
the document-model decision): + bulletList|orderedList|checklist (items are
paragraphs with `checked` attr), blockquote. Deferred with reasons (plan
M10): images and footnotes — they need attachment storage, encryption, and
export semantics that must not be improvised; the schema reserves node names
`image`/`footnote` so a later additive version cannot collide. Screenplay
elements (scene heading, action, character, dialogue, parenthetical,
transition, dual dialogue) remain a *view* over Fountain-canonical text
(M12), not new block types, until the golden-vector parser suite proves a
node model round-trips losslessly.

Marks: v3 strong|em. v4: + strikethrough, underline, link (`{href}`, http/
https/mailto only, validated), performanceMark (`{kind: breath|longPause|
push|hold|flat|whisper|shout|pitchUp|pitchDown}`, rendered in gutter, exported
in take sheet, excluded from bodyText), motif (`{motifId}`), entityRef
(`{entityId}`), voice (`{voiceId}`), comment (`{commentId}`, body in §2.3
table so comments survive export choices). Marks never carry prose payloads
beyond bounded attrs — payloads live in tables.

### 2.3 Entities and auxiliary stores (storage unification, M10)

The 1.2.1 fragmentation (plan §0) — entities/snapshots/clips/inbox/settings
in plaintext localStorage, audio in IndexedDB — is the M10 data-safety core.
Target: everything durable in SQLite behind the bridge; localStorage keeps
only ephemeral UI state (panel open/closed, scroll) with no user content;
IndexedDB audio migrates to native files referenced by rows (or encrypted
blobs for private takes, continuing the 0.9.0 encrypted-takes work).

```sql
entities(id, doc_id NULL, series_id NULL, kind, name, aliases_json,
         attrs_json, body_json, created_at, updated_at)
  -- kind: character|place|item|magic|language|symbol|voice|motif|custom
  -- doc_id NULL + series_id set = series bible entry shared across projects
entity_links(id, entity_id, doc_id, section_id, start_offset, end_offset,
             surface_text, created_at)  -- in-draft highlighting anchors
snapshots(id, doc_id, label, kind, body_json, body_text, created_at)
  -- kind: manual|auto|branch|revision-pass|alternate-ending
clips(id, doc_id NULL, text, source_section_id NULL, created_at)  -- shelf
inbox(id, text, kind, converted_section_id NULL, created_at)
comments(id, doc_id, section_id, anchor_json, text, resolved, created_at)
takes(id, doc_id, section_id, line_index NULL, file_ref, duration_ms,
      pinned, encrypted, created_at)
beats(id, doc_id, file_ref, bpm, key, trim_start_ms, trim_end_ms,
      loop_start_ms, loop_end_ms, voice_entry_ms NULL, created_at)
settings(key, value_json, updated_at)  -- app-level, no document content
plugin_state(plugin_id, key, value_json, updated_at)  -- §2.6 sandbox store
```

Rules: every row that can reference a private document carries the document's
privacy: either the row payload is encrypted with the document key (snapshots,
clips, comments, takes of private docs) or the row is not created until
unlock and is purged from plaintext on lock. Entity highlighting never fires
in a private doc without unlock (M12 acceptance). Anchors (`entity_links`,
`comments.anchor_json`) store section id + offsets + surface text and
re-anchor by surface-text search on load; a failed re-anchor degrades to a
listed-but-unplaced annotation, never a crash or silent deletion. Backup
bundles must cover every table above plus audio files, or the UI must say
exactly what is omitted (plan M10) — coverage is tested by round-trip on a
fresh install, not asserted in prose.

### 2.4 Datasets

A dataset is a versioned, provenance-carrying, license-laned artifact compiled
at build time (§5) and shipped in the APK (no size limit, lazy-loaded by
workspace so cold start pays nothing until first use).

```json
{ "datasetId": "cmudict|oewn|webster1913|moby|scowl|freq|tatoeba|verbnet|
                framenet|slang-pd|slang-original|wiktionary-silo|authored-*",
  "datasetVersion": "semver", "sourceVersion": "pinned upstream version/date",
  "sourceHash": "sha256 of pinned source",
  "lane": "permissive|share-alike-silo|original|user-local",
  "license": "SPDX id or PD", "attribution": "string",
  "compiledAt": 0, "rowCount": 0, "formatVersion": 1 }
```

Row-level provenance is per-field, not per-entry (plan §4.16):

```json
{ "field": "pronunciation", "value": "…",
  "sourcesAgreeing": ["cmudict"], "sourcesDisagreeing": [],
  "method": "attested|derived|estimated",
  "confidence": 0.0, "lastVerified": "2026-12-28",
  "era": "string|null", "register": "string|null",
  "variety": "string|null", "conflict": false }
```

Estimated values are marked estimated everywhere they surface, including
rhyme coloring. Conflicts keep both values with sources; nothing is averaged
away. Variant spellings/pronunciations are kept as variants with variety/era
tags — the writer's profile decides display order. Dataset files live as
separate physical artifacts per lane (§5.1); Kotlin records installed dataset
versions in a `datasets(dataset_id, version, lane, hash, installed_at)` table
so an app upgrade can tell "new dataset" from "new code" and the Why
inspector can cite the exact version behind any answer.

### 2.5 Lenses and genre packs

The engine's unit is a lens (plan §4.4): one tradition's way of describing
writing, presented even-handedly beside its competitors.

```json
{ "lensId": "string", "layer": "M-L1..M-L12|E-L1..E-L12",
  "school": "string", "era": "string", "genreTags": ["string"],
  "analyzerId": "string (C++ contract operation)",
  "params": { }, "defaultEnabledFor": ["docType/genrePackId"],
  "explanation": { "what": "original wording", "assumes": "…",
                   "limits": "…", "howToDisable": "…" },
  "provenance": { "tradition": "string", "sources": ["datasetId/PD work"] } }
```

Genre pack = data + defaults, not a fork (plan §3):

```json
{ "genrePackId": "string", "docTypes": ["song"], "label": "string",
  "description": "plain language, original wording",
  "sectionKinds": ["verse","hook"], "templates": ["templateId"],
  "lensBundle": ["lensId"], "analysisProfile": { },
  "wordLabWeighting": { }, "performanceDefaults": { },
  "exportPresetId": "string", "vocabulary": { "unit": "bar|line|stanza|…" } }
```

Templates/scaffolds are original authored data (Tier A), deletable, never
mandatory, never copied template text. Lens bundles and genre packs are
shareable data files (M14) with the same schema, validated on import,
versioned (`bundleVersion`), and carrying author/license fields; importing a
bundle can never execute code (§2.6 fence applies to bundles too).

### 2.6 Plugins (declarative only, M14)

```json
{ "pluginId": "string", "pluginVersion": "semver", "name": "string",
  "author": "string", "license": "SPDX id (disclosed, checked)",
  "permissions": ["read:document-summary","write:plugin-state", …],
  "contributes": { "tools": [], "analysisViews": [], "exporters": [],
                   "promptDecks": [], "genrePacks": [], "lensBundles": [] } }
```

Hard fence (plan M14, anti-unsandboxed stance): declarative contributions
only — analysis views over contract results, exporters over the document
model, prompt decks, genre packs, lens bundles. **No arbitrary code
execution, no network, no filesystem, no access to private documents, no
access to other plugins' state.** Plugin state lives only in `plugin_state`
(§2.3), namespaced and quota-bounded. Every plugin discloses permissions and
license before enable; sandbox escape tests are M14 acceptance. If quality
does not allow v1 in M14, the API ships as design + first-party tool modules
only (cut line, §8) — a half-sandbox is worse than none.

First-party tool modules (counts, sprints, typewriter scroll, lint rules,
rhyme/stress/heatmap, teleprompter) use the same contribution shapes
internally, toggleable per workspace/genre, so the plugin surface is proven
by our own tools before any third party touches it.

---

## 3. Additive migration strategy from 1.2.1

### 3.1 Five version axes, never conflated

| Axis | Where | 1.2.1 value | Moves when |
|---|---|---|---|
| App version | `versionName`/`versionCode` | 1.2.1 | Every checkpoint |
| SQLite schema | `PRAGMA user_version` | v3-era (doc_type/metadata) | Tables/columns added |
| Document schema | `schemaVersion` in document JSON | 1 (storage) | Document shape changes |
| Body schema | ProseMirror node/mark set | section+ (v3 kinds) | Node/mark added |
| Contract version | `docs/CONTRACT.md`, analysis `schemaVersion` | v3 universal / analysis v2 | Bridge/analysis shape changes |
| Dataset versions | `datasets` table (§2.4) | cmudict, wordnet | Compiler re-run on pinned source |
| Backup bundle | bundle manifest `bundleVersion` | current | Bundle coverage changes |

A checkpoint may move several axes; each move is listed in the checkpoint
report. No axis is inferred from another (a new app version does not imply a
new document schema).

### 3.2 Migration rules (every milestone, no exceptions)

1. **Additive only.** New tables, new columns with defaults, new optional
   JSON fields, new enum values, new node/mark types. No `DROP`, no rename,
   no retype, no backfill that rewrites user text. The v3 precedent —
   column-existence-checked `ALTER`s so downgrade→upgrade re-entry is safe —
   is the required pattern for every SQLite change.
2. **Old documents open unchanged.** A 1.2.1 document loads in every later
   version with identical text; migration-on-load (like M1 wrapping top-level
   blocks in one verse section) is in-memory and never throws; the stored row
   is only rewritten on the writer's next save, in the new shape, losslessly.
3. **Idempotent and resumable.** Every migration step checks before it acts
   (column exists? table exists? rows already migrated?) and can be re-run
   after a kill mid-migration. Multi-step migrations run in one transaction
   where SQLite allows; where it does not (file moves for audio), each step
   is journaled in a `migration_state` row and resumes on next launch.
4. **Private data migrates as ciphertext.** Storage unification (M10) moves
   localStorage/IndexedDB content into SQLite; anything belonging to a
   private document is encrypted during the move or left locked — migration
   must never create a plaintext copy of private content, even transiently
   in a temp table. Plaintext localStorage originals are deleted only after
   the SQLite copy verifies (row counts + checksum of a canonical dump).
5. **Rollback = previous APK still opens the data.** Because changes are
   additive, installing the prior version over migrated data must not lose
   writing: old code ignores new columns/tables/fields. This is tested, not
   assumed (§9): fixture databases from each shipped version are opened by
   the new build, and new-build databases are opened by a simulated old
   reader that knows only the old schema.
6. **No silent repair.** Corrupt rows degrade per §2 (metadata → `{}`, unknown
   section kind → notes-with-original-preserved, unanchorable annotation →
   listed-unplaced) and are counted in a migration report the writer can
   see. Migration never deletes user content to make itself succeed.
7. **Fixtures before code.** Each milestone's migration lane first commits
   fixture databases/bundles representing 1.2.1 (and each intermediate
   checkpoint) with known content — including a private document, a
   100k-word document, entities/snapshots/clips/inbox in localStorage shape,
   IndexedDB-shaped audio refs — then writes migration code against them.

### 3.3 Per-milestone migration steps

- **M10 (contract v4):** `genre_pack_ids_json` column; §2.3 tables created;
  localStorage entities/snapshots/clips/inbox/settings imported once
  (journaled, verified, then cleared); IndexedDB audio copied to native
  files with row refs (originals kept until verification, then released);
  body schema +list/checklist/blockquote/marks (old bodies valid as-is);
  backup bundle vNext covering all tables + audio, old bundles still
  importable. DOCX import creates new documents only, never overwrites
  (standing import rule).
- **M11 (contract v5):** section attrs (voice/perspective/arc/chord/capo)
  default-null — no row rewrite; new section kinds; performance/motif/voice
  marks; rhyme overrides/manual link-unlink persisted per document (new
  `rhyme_links(doc_id, a_key, b_key, mode)` table, mode force|unlink);
  dictionary datasets re-versioned (§5) with index rebuild (§6) — datasets
  are replaceable artifacts, never migrated user data.
- **M12 (contract v6):** hierarchy attrs (`parentId`/`order`) default to flat
  order; entity `series_id` + `entity_links`; snapshots gain `kind`
  (existing rows = manual); FDX import/export is file-format work, no schema
  move. Tree migration is the named risk (plan M12): additive/lossless or it
  does not ship.
- **M13 (contract v7):** journal attachments table (photo/audio, encrypted
  when private), multiple-journal support via `docType=journal` + folder/
  series fields (no new document type), form-guide state in metadata,
  reports are computed, not stored (except writer-saved report snapshots,
  kind=`revision-pass`).
- **M14 (contract v8):** `plugin_state` table; tool-module enablement in
  `settings`; genre-pack/lens-bundle import validation; no document-shape
  change.
- **M15:** no schema change by design. Signed build installs over debug with
  data intact or a documented migration (acceptance); cloud adapters flip
  live via config, ciphertext bundle format unchanged.

### 3.4 Forward compatibility

A document, bundle, genre pack, lens bundle, or plugin manifest from a newer
version opened by an older build: known fields work, unknown fields are
preserved on re-save where the format allows (metadata extension keys,
section attrs), unknown enum values degrade visibly (never silently
reinterpreted), and the writer is told the file came from a newer version.
Export formats (TXT/MD/Fountain/DOCX/PDF/EPUB/JSON) state their fidelity:
JSON backup is exact; others are reading copies and say so.

---

## 4. JSON contract changes, versioned

Coordinator-owned (`docs/CONTRACT.md` + `src/contract.ts`); lanes implement
against a frozen contract per checkpoint and propose changes to the
coordinator — no lane edits the contract unilaterally. Compatibility rules:
requests gain optional fields with defaults; results gain fields; existing
fields never change type or meaning; error codes are additive (`NOT_FOUND`
stands; new: `VALIDATION`, `PRIVATE_LOCKED`, `DATASET_MISSING`,
`PLUGIN_DENIED`, `MIGRATION_PENDING`); every analysis result carries
`schemaVersion` and the `datasetVersions` it was computed against, so a Why
explanation can cite its evidence. Validation bounds from v1–v3 (title ≤500,
text ≤2,000,000 chars, metadata bounds) carry forward unchanged.

| Version | Milestone | Additions (all additive) |
|---|---|---|
| **v4** | M10 | Document `genrePackIds`; metadata keys (§2.1); bridge CRUD for entities/snapshots/clips/inbox/comments/settings; backup bundle manifest + coverage report; DOCX import result shape; block/mark types (list/checklist/blockquote/link/strikethrough/underline); dataset registry query (`listDatasets`) |
| **v5** | M11 | Analysis v3: rhyme families (stable slot, pattern, letter, kind incl. near/assonance/consonance/identical/eye), internal/multi chains, density per bar, stress overlay data, scheme summary; `dictionarySearch` (§6) with modes prefix/fuzzy/phonetic/rhyme/meaning/pattern; Word Lab phrase-rhyme + collect basket shapes; section voice/arc/chord attrs; performance marks; take pinning by line |
| **v6** | M12 | Hierarchy operations (move/reparent with cycle rejection); entity link queries; plot-grid/timeline derived shapes; FDX import/export; pagination result (page count, MORE/CONT'D decisions) matching PDF ±0 on fixtures |
| **v7** | M13 | Scansion/form-guide analysis (confidence + manual override round-trip); style-lens lint results (rule id, tradition label, span, explanation ref — every flag names its lens); manuscript report shapes; journal attachment CRUD; figure-detection results |
| **v8** | M14 | Tool-module registry; declarative plugin manifest + contribution validation; genre-pack/lens-bundle import/export; accessibility audit result shapes (contrast ratios per slot/theme) |

Analysis determinism: C++ and Python reference produce identical results on
shared golden vectors for every contract version; TS renders, never
recomputes. Strictness/lens parameters are explicit request fields with
neutral defaults — the same text under two lenses yields two labeled
descriptions, not a winner (bias acceptance, §9).

---

## 5. Dataset license lanes, build-time compilers, provenance

### 5.1 Four lanes, physically separated

| Lane | Contents (plan §4.12–4.14) | Shipping rule |
|---|---|---|
| **Permissive core** | Open English WordNet (CC BY 4.0), Webster 1913 raw (PD), Moby (PD), CMUdict (BSD-2 raw data only — GPL wrappers Tier C), SCOWL/ESDB ≤70 (permissive notice; >80 triggers UKACD copyright — stay ≤70), ENABLE/12dicts (PD), Google Books 1-grams (CC BY 3.0; Syntactic Ngrams NC-SA excluded), Gutenberg PD-derived frequency/collocations (strip PG trademark/boilerplate, per-ebook PD check), Tatoeba (CC BY, per-sentence attribution), VerbNet (permissive), FrameNet 1.7 (CC BY 3.0 per NLTK index — **verify upstream Berkeley license text before commercial ship**), PD slang dictionaries (Grose, Matsell, Hotten, Barrère & Leland, Farmer & Henley, Ware — verify edition, strip later forewords), Wikidata Lexemes (CC0) | Ships in APK; attribution generated into `LICENSES.md` + in-app notices from provenance, never hand-maintained |
| **Share-alike silo** | English Wiktionary (CC BY-SA 4.0 + GFDL) via wiktextract/kaikki (tool MIT, data inherits CC BY-SA); optionally ConceptNet 5.7 / wordfreq data / Etymological WordNet if a feature needs them | Own dataset file(s), own attribution + entry links, **never merged** into the permissive/original lexicon; quotations/examples of uncertain rights dropped; app must work with the silo absent (droppable without breakage — tested) |
| **Original** | Our authored tables (strata/register/variety tags, figure taxonomies, prosody templates, genre packs, lens explanations), original slang lexicon (human-authored glosses, two independent attestations, era/region/register tags, origin community credited separately from current spread, audience-risk labels, confidence + review date), original prompts/templates | Tier A; versioned with review dates; build fails if a slang entry lacks attestation/tags |
| **User-local** | Writer's own words, pronunciation overrides, slang entries, genre packs, lens bundles | Local-only personal packs labeled "your entry"; never auto-merged into shipped lexicon; exportable by the writer; private-doc rules apply |

Study-only / never ship (enforced by scan, §9): Oxford/MW/Cambridge/Green's/
Urban Dictionary/Partridge content in any form (including scraped mirrors
under any label), OpenStax Writing Guide (NC-SA trap), *Open Music Theory*
and Wikipedia/LibreTexts expression (CC BY-SA text — facts rewritten
originally are the safe path), Hutchinson (GFDL), LanguageTool core (LGPL —
optional user-run-server connector only), Harper is Apache-2.0 (evaluate
M13, measure size/perf; fallback original rule subset), GCIDE (GPL-3.0
compilation — take PD ingredients, skip the wrapper), SUBTLEX direct
(permission-needed), Brown Corpus (NC), OpenSubtitles lists, dwyl/
english-words (provenance contradiction), packaged Hunspell dictionaries
(LGPL labeling — generate from SCOWL), NLTK corpora as a bundle, AWL (NC),
music21 bundled corpus (per-item licenses — no-corpus distribution only),
Strunk & White revisions (1918 Strunk original is PD; later revisions are
not), modern translations/editions of PD treatises (Mann's Fux, Gossett's
Rameau — originals or pre-1930 translations only), Beat (GPLv3), aubio
(GPL), rhymepad (license unverified — design evidence only). Tonal (MIT) is
a Tier B candidate behind our adapter or a reference for our C++ math.

Historical slang glosses ship in a marked "historical definition (year)"
field beside a modern original gloss + content note — period slurs are
evidence, not VersoPad's voice. AAVE is a dialect system, not slang; Polari
is LGBTQ+ heritage; no mock-dialect examples. Every dataset is labeled
source + date + register in-app; no blended "truth" (Webster 1913 is dated,
WordNet US-academic, Gutenberg old/published — say so).

### 5.2 Build-time compilers (Python, `reference/`)

One compiler per dataset, same pipeline shape:

```text
pinned source (version + sha256 recorded; download is a build-machine act,
                 never an app act; app has no network in the writing path)
  -> parse (original parser code; Tier B parsers only if license-gated)
  -> normalize to canonical rows + per-field provenance (§2.4)
  -> cross-check pipeline (plan §4.16): compare each field across
     independent open sources; agreement raises confidence; single-source
     labeled; conflicts kept with both values + conflict flag
  -> clean-room verification log merge (plan §4.17): factual notes only,
     "fact verified against [reference], [date]; gloss original"
  -> lane separation check (no SA row in permissive artifact, etc.)
  -> emit binary dataset + indexes (§6) + attribution fragment
  -> diff report vs previous dataset version; golden set re-checked (§9)
```

Compiler rules: deterministic output from pinned input (same hash in ⇒ same
hash out); no network at compile time beyond the pinned fetch step, which is
manual and recorded; a source whose license cannot be verified does not
enter, however good it is; dataset updates are version bumps with changelog,
never silent edits; Wiktionary silo is filtered to English lemmas at build
time (raw dump is GBs — pin dump date + hash). Compilers are Python
reference code with their own tests; the C++/TS side only reads emitted
artifacts and validates format version + hash on load (`DATASET_MISSING` /
honest degraded mode, never a crash — the v2 dictionaryLoaded:false pattern
generalized).

### 5.3 Provenance as a product surface

Provenance is not bookkeeping; it powers the Why inspector (plan §4.8):
every color, flag, suggestion, and template can explain its tradition, its
assumptions, where it does not apply, and how to turn it off, in original
wording. `LICENSES.md` and in-app attribution screens are generated from the
same provenance records and must match (license acceptance, §9). The
editorial queue (conflicts, single-source slang, in-app "this looks wrong"
local reports) feeds dataset version bumps; conflict count is reported per
release and should trend down.

---

## 6. Dictionary index architecture (<50 ms keystroke→results)

Budget (plan §4.15, hard): **keystroke→results < 50 ms on a mid-range phone,
fully offline**, measured as query p95 over a fixed query set against the
shipped index; budget failure = build failure. Search-as-you-type from the
first character; one surface for typed/fuzzy/phonetic/rhyme/meaning/pattern
search and one-tap-from-editor lookup (long-press/select any word → sheet
with definition, pronunciation, syllables/stress, rhymes, synonyms, etymology
layer, register tags, insert/replace — without losing cursor/selection).

### 6.1 Indexes (build-time compiled, shipped, lazy-loaded)

Indexes are derived data regenerated by the Python compilers per pinned
dataset version; memory-mapped or lazily paged so cold start pays nothing
until first lookup; each index carries dataset version + hash and is
discarded/rebuilt if they mismatch.

| Index | Structure | Serves |
|---|---|---|
| Prefix/trie | Compact double-array trie over headwords + variants, terminal nodes carry row ids | Completion, exact/prefix (first results, always) |
| Full-text | SQLite FTS5 over definitions/glosses (per lane — silo FTS is a separate table in the silo file) | Meaning/keyword search |
| Phoneme-key | Hash buckets keyed by rhyme tail (last primary-stressed vowel → end) and by full pronunciation; stress-pattern key | Rhyme search (perfect/slant/multi), sound-alike, stress-pattern filter |
| Fuzzy | Deletion-neighborhood (SymSpell-class, original implementation) or BK-tree over headwords; transposition handled explicitly | "recieve" → *receive*; missing/extra letters |
| Semantic | OEWN synset adjacency (synonym/antonym/related) as compact CSR arrays | Meaning search, Word Lab |
| Facet | Bitmaps per strata/register/era/variety/syllable-count band | Pattern search filters (starts/ends/contains + facets) |

C++ owns query execution behind contract v5 `dictionarySearch`; TS owns the
sheet/panel (bottom-sheet phone, side panel large/foldable/tablet,
keyboard-aware, ≥44px targets — 48dp floor per plan §5.5.1 — virtualized
results, no layout shift under the thumb). Kotlin owns artifact storage and
hands C++ mapped bytes/paths once, lazily, per dataset.

### 6.2 Query planning and ranking

1. Exact + prefix results first (trie, sub-millisecond class), rendered
   immediately; fuzzy/phonetic/meaning results stream in behind them within
   the same 50 ms envelope or are cut — never blocking the prefix results.
2. Ranking: frequency × register match × variety-profile match × recency
   (writer's recent/favorite/document words), exact/prefix before fuzzy.
   Frequency data is labeled by source/date/register (§5.1); ranking is a
   finding aid, never a quality score, and register/variety match follows
   the writer's chosen profile — no variety is ranked "correct."
3. Rhyme mode reuses the analysis engine's tail/slant semantics and
   strictness slider (plan §2.3); identical repeated word is a neutral chip,
   not a rhyme; eye-rhymes are listed as "looks like a rhyme, isn't."
4. OOV honesty: unknown word ⇒ nearest spellings, sound-alikes, "add as your
   word" (user-local entry) — never a dead end, never a fake definition,
   never a guessed pronunciation presented as attested (estimated is labeled
   estimated).
5. Cancellation: each keystroke supersedes the prior query (generation
   counter); stale results never render. Query runs off the UI thread;
   typing is never blocked (§10).

### 6.3 Measurement

Fixed query set (prefix/fuzzy/phonetic/rhyme/meaning/pattern, incl. slang,
dialect forms, heteronyms, eye-rhymes) run against shipped indexes in CI on
host (relative regression) and on-device when Jane's verdict allows
(absolute budget). p50/p95/max reported per checkpoint; index size and
first-lookup latency (lazy-load cost) reported beside them. No size limit
does not waive the latency budget: a bigger index that misses 50 ms is cut
or restructured, not shipped slow.

---

## 7. Overnight sequencing: 8 lanes to 05:00 EST

### 7.1 Shape of the night

One coordinator + 8 lanes, disjoint file ownership, verified checkpoints,
pushes queued for Jane's approval (standing rule: coordinator integrates,
builds, commits locally, reports ready; Jane approves pushes — if absent,
keep building and queue). The night is scoped as **M10 complete + M11a**
(rhyme color-coding + Word Lab depth, Jane's headline ask) with M11b/M12
foundations only where they are free byproducts of M10 plumbing. Rationale:
plan §8 priority order puts M10 device truth/data safety first
(non-negotiable) and M11a second; an overnight session that spreads across
M10–M15 would repeat the breadth-over-depth failure the plan explicitly
rejects (§0). Later milestones get their own sessions sized per plan §6
(M11 1–2, M12 1–2, M13 1, M14 1, M15 1 + Jane gates).

Assumed start ~22:30 EST (plan delivered ~22:15–22:28). Checkpoints:
**00:30, 02:00, 03:30, 05:00 EST**. Each checkpoint = integrate → full test
suites → APK build + verify-apk → local commit → checkpoint report (what
landed, test counts actually run, perf numbers, cut-line state, queued push).
Feature freeze 30 minutes before each checkpoint; lanes hand off lane notes,
not half-written shared files. If a checkpoint cannot verify, it slips as a
*report* ("not verified, reason, next step") — never as a claimed success.

### 7.2 The 8 lanes (disjoint ownership)

Ownership extends the CONTRACT.md lane pattern. Shared screens
(`CanvasScreen.tsx` decomposition targets, `App.tsx`), `src/contract.ts`,
`docs/CONTRACT.md`, `STATE.md`, version bumps, and builds are
coordinator-only. Lanes never edit each other's files; cross-lane needs go
through the coordinator or the frozen contract.

| Lane | Charter (tonight) | Owns (exclusive) |
|---|---|---|
| **A. Native/storage** | M10 storage unification: §2.3 tables, localStorage/IndexedDB migration (§3.3), backup coverage, dataset registry, haptics plumbing | `native/kotlin/**`, `android/app/src/main/java/**` (identical copies), `src/native/bridge.ts`, AndroidManifest if needed |
| **B. Editor/model** | Body schema v4 (lists/checklists/blockquote/marks), CanvasScreen decomposition (editor half), caret/camera tracking fix (§9.5), typing-freeze guarantees | `src/editor/**` |
| **C. C++ analysis** | Analysis v3 rhyme families/chains/density (§2), dictionary index query engine (§6), scansion primitives for M13 | `native/cpp/**` except `native/cpp/tests/**` |
| **D. Datasets/Python** | Compilers + provenance + license lanes (§5), index builders, golden vectors, reference analyzers, license/bias scan tooling | `reference/**`, dataset artifacts + attribution fragments |
| **E. Song/rhyme UI** | Rhyme legend/scheme chip/heatmap gutter/slant slider, Word Lab depth UI, dictionary sheet (§6.1), genre picker | `src/wordlab/**`, rhyme/dictionary components (new files), `src/components/FlowView.tsx` |
| **F. Canvas/IA/design** | Panel information architecture (grouped tool dock), reach/targets audit fixes, motion tokens + FLIP card→canvas, resumption/next-move, flow queue | `src/design/**`, `src/components/**` except FlowView, `src/icons.tsx`, screens except coordinator-wired shells |
| **G. Export/import** | DOCX import, Unicode PDF (font decision-gated, §8), colored sheet PNG/PDF export, bundle round-trip | `src/export/**`, `tests/export*.test.ts` |
| **H. QA/docs/release-prep** | Test suites + fixtures (migration fixtures first), perf harness, contrast audit, docs (README/ARCHITECTURE/CONTEXT/CHANGELOG/LICENSES), verify-apk | `tests/**` except export tests, `native/cpp/tests/**`, docs except CONTRACT/STATE, `scripts/verify-apk.sh` |

Coordinator: contract v4/v5 freeze before lanes start, integration at each
checkpoint, shared-screen wiring, builds, STATE, commits, push queue,
Jane-gate list. Genre-pack architecture (data model + picker + defaults
plumbing) is coordinator-contract (schema §2.5) + Lane E (picker) + Lane F
(defaults surfacing); genre *content* lands M11–M13 sessions.

### 7.3 Timeline

**22:30–00:00 — Foundations (no feature sprawl).**
Coordinator freezes contract v4 (M10) + v5 analysis/dictionary shapes
(M11a) and publishes lane briefs with cut lines (§8). Lane H commits 1.2.1
migration fixtures (§3.2 rule 7) before Lane A writes migration code.
Lane D pins dataset sources (versions + hashes) and proves one compiler
end-to-end (CMUdict recompile + provenance + index emit) before parallelizing
compilers. Lane C proves analysis v3 family assignment on Python-authored
golden cases. Lane B lands body-schema v4 behind additive parsing (old
bodies open identically — test). Lane F motion tokens + target/reach audit
(no visual redesign tonight; design lock is Jane's on-device call).
*Exit criteria for the block:* fixtures exist, contract frozen, one dataset
compiles with provenance, old documents open in new code.

**00:30 checkpoint — M10 data-safety core verified.**
Storage unification + migration + backup round-trip on fixtures; bridge CRUD
for §2.3 stores; private-doc behavior per store stated and tested; DOCX
import (Lane G) if it does not endanger the checkpoint, else cut to 02:00
(§8). Full suites + APK + verify-apk. Report includes migration report
sample (rows moved, degradations counted) and private-leak audit result.
*This checkpoint is the night's non-negotiable:* if it fails, later blocks
shrink to fixing it; rhyme work does not cannibalize data safety.

**00:30–01:30 — Rhyme engine + dictionary index.**
Lane C analysis v3 complete against golden suite (perfect/slant/multi/
internal/overlapping/dead-ending); Lane D indexes for shipped datasets +
query-set perf harness; Lane E legend/chip/heatmap/slider against contract
fixtures (mock-free: real analysis results from golden cases); Lane B
caret-tracking + typing-freeze tests (§9.5); Lane A dataset lazy-load +
`DATASET_MISSING` degraded mode; Lane G colored-sheet export.
**02:00 checkpoint — M11a engine verified off-device.** Grayscale scheme
reconstruction test, numeric contrast audit both themes, dictionary p95
reported, typing-freeze test green. APK + suites + report.

**02:00–03:00 — Integration hardening.**
Coordinator wires Lane E/F surfaces into shared screens; Lane H full
regression + migration-from-each-fixture + downgrade-reader test; Lane A
kill-reopen/resumption verification (host-simulated where device truth is
Jane's); Lane D license scan + attribution match; perf pass against §10
budgets (100k-word typing, cold start, rhyme query). Cut-line review at
03:00: anything not verifiable by 03:30 is cut cleanly, not half-landed.
**03:30 checkpoint — Integrated candidate.** Everything in the APK is
tested; known limitations written down; Jane test script updated
(TEST-NOTES successor) covering device truth items only Jane can verify.

**03:30–04:30 — Fix-only window.** No new features. Defects from 03:30
verification, docs (STATE/CHANGELOG/LICENSES/CONTEXT), lane notes, R8
unsigned smoke re-run, final perf/license/bias reports. If the fix queue is
empty, lanes pull from the *pre-approved* stretch list only (§8.3) — never
invent scope at 4 a.m.
**05:00 checkpoint — Final report + queued push.** APK + sha256 + verify-apk
result, test counts actually run, perf numbers vs budgets, migration/
license/bias audit results, cut items with reasons, Jane gates (§11),
honest statement of what is *not* device-verified. Session ends; nothing
pushes without Jane.

### 7.4 Integration order (within every checkpoint)

1. Lane H fixtures/tests for the checkpoint's contract version.
2. Lane D datasets + indexes (artifacts versioned; code must tolerate
   absence).
3. Lane C analysis against golden vectors (Python parity first).
4. Lane A native/bridge (identical Kotlin copies verified by diff).
5. Lane B editor/model.
6. Lanes E/F/G surfaces (new files first, shared-screen wiring last,
   coordinator only).
7. Full suites → tsc → vite build → Gradle assembleDebug → verify-apk →
   (03:30/05:00) R8 unsigned smoke.
8. Docs + STATE + local commit + checkpoint report + push queue.

A failure at any step stops integration at that step; later steps do not
paper over it. Lanes keep working on the *next* block only if their work
does not depend on the failed step.

### 7.5 Subsequent sessions (M11b–M15 sequencing)

Same 8-lane shape, re-chartered per milestone; contract version frozen at
session start (§4); migration fixtures extended, never replaced.

- **M11b (scene/voice/letter + music genre packs + Booth):** Lane B section
  attrs/marks, Lane E scene/voice UI + Booth, Lane D music-theory datasets
  (M-L3/M-L5/M-L7/M-L8/M-L9 tables, original explanations), Lane C
  progression/PLR/flow analyzers, Lane F arc lane, Lane A take pinning
  storage, Lane G take-sheet export, Lane H bias/golden suites. Split from
  M11a per plan §6 risk note; do not re-merge to "save a session."
- **M12 (story engine):** hierarchy + grid/timeline + codex + FDX +
  pagination. Longest pole is tree migration — fixtures first, one full
  block before UI. Fountain golden-vector parser suite gates FDX work.
- **M13 (poem/journal/general + knowledge v2):** cheapest specialist wins
  first (poem forms from M11 machinery, journal stream), then Harper
  evaluation (measure size/perf on mid-range Android; fallback original
  rule subset — decision recorded either way), style lens, reports.
- **M14 (tools/plugins/identity/a11y):** first-party tool modules on the
  declarative shapes, plugin v1 only if sandbox escape tests pass,
  accessibility finish (TalkBack letters-not-colors, 200% font, foldable/
  tablet split, reduced-motion audit), identity finish.
- **M15 (release/ecosystem):** Jane gates dominate (keystore secure entry,
  price/distribution, privacy URL, cloud registration, name/trademark
  check, repo-private confirmation). Engineering prepares; Jane decides;
  nothing publishes on engineering's say-so.

---

## 8. Cut lines by priority

Cuts come from the bottom of this list upward; a cut item is removed
cleanly (code, UI entry points, docs claims) or left behind a default-off
flag with no user-visible promise — never half-present. Priority follows
plan §8, refined for tonight.

### 8.1 Never cut (checkpoint-blocking)

1. M10 data safety: storage unification, private-doc correctness, backup
   round-trip, migration fixtures + downgrade safety.
2. Old documents open identically; kill-reopen autosave; caret stays in
   frame with keyboard open (camera tracking, §9.5).
3. License/provenance integrity: no Tier C/study-only material in the APK,
   attribution matches, silo droppable.
4. Bias invariants: every flag names its lens/tradition; disabling a lens
   removes its flags; dialect/code-switch fixtures produce no error flags.
5. Typing never blocked; no animation/recolor while typing; reduced-motion
   parity for anything shipped tonight.

### 8.2 Cut in this order (first cut first)

1. Unicode PDF embedded font (Jane decision pending — ship WinAnsi-honest
   PDF with the limitation stated, or cut PDF changes entirely; never ship
   "?"-for-CJK silently). DOCX import cuts before data safety does (plan
   M10 risk note).
2. Colored sheet PNG/PDF export (rhyme colors in-app are the headline;
   export is a follow-on).
3. Dictionary meaning/pattern modes (prefix/fuzzy/phonetic/rhyme are the
   core; meaning via OEWN ships when its index meets budget).
4. Heatmap gutter (scheme letters + patterns carry the scheme alone;
   heatmap is enhancement).
5. Genre-pack content beyond architecture + picker plumbing (content is
   M11–M13 by plan).
6. FLIP/shared-element transitions (instant swap under reduced motion is
   the fallback; make it the default if FLIP endangers the checkpoint).
7. Word Lab collect basket / phrase rhymes (similarity slider + manual
   link/unlink rank higher: they fix correctness, basket is convenience).
8. M11a itself, back to M10-only night — with the report saying so plainly.
   A verified M10 beats an unverified M10+M11a every time.

### 8.3 Stretch (only in an empty fix window, pre-approved)

Slang PD core v1 dataset compile; freestyle prompt deck (original prompts);
rhyme ribbon library fingerprint; additional golden-vector coverage. No
stretch item may introduce a new schema, contract field, or dependency.

### 8.4 Standing deferrals (not tonight, by plan)

Images/footnotes in the document model; collaboration/co-writing; AI
generation/autocomplete/summaries; DAW features; plugin marketplace/
accounts/themes store; subscriptions/ads/caps; full notation engraving;
handwriting recognition (opt-in decision M14); desktop companion (study
only, M15, Jane-approved).

---

## 9. Test strategy

Principle: every claim in a checkpoint report names the test that proves it
and the count actually run. Host tests prove host-true numbers; device truth
is Jane's verdict and is never claimed from host results. Suites grow every
milestone; a shrinking suite is a defect. Baseline to beat: vitest
1195/1195, C++ 97/97, Python reference 22/22, verify-apk 8/8 (1.2.0, STATE).

### 9.1 Vitest (TypeScript)

Editor/model (body-schema additive parsing, bodyText derivation golden
fixtures, hierarchy invariants + cycle rejection, restructure-in-any-view),
bridge fallback parity (localStorage fallback semantics identical to native,
including validation rejections and `PRIVATE_LOCKED`), genre/lens data
validation, export/import round-trips (TXT/MD/JSON exactness, DOCX import
chapters, FDX round-trip M12, Fountain golden suite), crypto (wrong
passphrase clean error, no plaintext fallback, make-private/remove-privacy
migrations), UI logic (typing-freeze: no recolor/motion <700 ms after
keystroke with injected events; flow queue: zero non-writer-initiated UI
during a typing burst; resumption state restore; target-size/contrast token
audits; no loss-framed or graded copy — string audit; motion tokens only —
no hard-coded durations outside the token file, lint-enforced).

### 9.2 C++ host tests

Golden-vector parity with Python for every analyzer (rhyme families/chains,
scansion, PLR involutions + Tonnetz adjacency, guide-tone motion, species
counterpoint legal/illegal per species, groove grids incl. swing/clave/tala,
flow pocket/subdivision/slant cross-bar chains, scheme recognition incl.
sonnet variants/ghazal radif-qafia/villanelle refrains/sestina rotation,
figure detection positives + near-miss negatives). Dictionary index query
correctness + p95 harness (§6.3). Determinism: same input + dataset version
⇒ byte-identical output across runs. Bad-data robustness: absent/corrupt
dataset ⇒ degraded flag, never crash (generalized dictionaryLoaded rule).

### 9.3 Python reference + dataset tests

Reference analyzers authored first; golden vectors generated here and
enforced in C++/TS. Compiler tests: pinned-source hash check, deterministic
output, lane-separation check, per-field provenance completeness (100% of
shipped fields carry provenance — build fails otherwise), slang
attestation/tag gate, golden word set field-by-field (heteronyms,
eye-rhymes, multisyllabic tails, dialect forms, tagged slang, recent
coinages, source-disagreement words — any dataset update changing a golden
field fails until a human reviews the diff), conflict count reported per
release.

### 9.4 Contract tests

Schema validation both directions (TS types vs CONTRACT.md shapes; Kotlin
validation mirrored), additive-compatibility fixtures (v3 payloads accepted
by v4+ code; v4 payloads degrade visibly in a simulated v3 reader), error
code coverage, bounds enforcement (title/text/metadata limits), analysis
`datasetVersions` present and accurate. Contract changes without contract
tests do not integrate.

### 9.5 Camera-tracking acceptance (caret visibility)

Jane's 1.2.0 bug is the acceptance test (plan §5.5.1): **typing at document
end with keyboard open keeps the caret line in frame.** Host side: simulated
visualViewport/keyboard-height sequences (open, resize, rotate, split/
floating/one-handed IME shapes) asserting caret-line rect stays within the
visible region above the keyboard, at all 9 viewports and 200% font scale;
scroll-into-view must be transform/scroll only, never layout thrash, and
must not fight the writer's manual scroll (only auto-follow when caret was
in frame before the keystroke). Device side: Jane's script item — open a
long document, tap at end, type with keyboard up, rotate, switch IME mode;
pass = caret line never hidden behind keyboard, no jumpiness. Booth/
performance linear scroll and Reader mode get the same treatment (current +
next bar legible, wake-lock only in performance mode). A host pass without
Jane's device pass is reported as exactly that.

### 9.6 Bias acceptance tests

From plan §4.7, as automated suites, not sentiments: no lens default-on for
a workspace it does not belong to; every flag names its tradition; disabling
a lens removes its flags entirely; dialect/code-switch fixtures (AAVE aspect
forms, Scots, Hiberno-English, Indian/Singapore/Nigerian English, bilingual
lines) produce no "error" flags; identical text under two lenses yields two
labeled descriptions, not a winner; the same voice-leading motion is
flagged under species counterpoint and unflagged under rock/gospel lens;
free verse does not false-flag under form guides; slant rhyme is never
rendered as an error; defaults audit (neutral, visible, changeable) per
workspace/genre pack; copy audit (no "correct/advanced/level" value language
about a writer's genre; no loss-framed motivation copy).

### 9.7 License acceptance tests

Automated scan of APK contents + dataset artifacts against the study-only
register (§5.1): no CC BY-SA/NC/GPL/LGPL text or code outside the silo file;
silo attribution present and entry links intact; app functional with silo
removed (test build without silo artifact); `LICENSES.md` + in-app notices
match generated attribution fragments byte-for-byte; verification-log review
(any shipped gloss traceable to a copyrighted definition fails the release);
dependency license audit on every Tier B adoption (license, maintenance,
adapter boundary recorded). Manual register review at each milestone —
automation catches presence, humans catch provenance lies (e.g. a "MIT"
slang list copied from Urban Dictionary).

### 9.8 Migration, privacy, and release tests

Fixture databases/bundles from 1.2.1 and each checkpoint migrate forward
with content checksums intact; simulated old reader opens new data without
loss (§3.2 rule 5); kill-mid-migration resume; private fixtures prove no
plaintext in SQLite, localStorage, backup bundle, search index, stats, or
compile output while locked; network audit (no private text leaves device;
writing path makes zero network calls); backup round-trip restores full
library incl. audio/entities/snapshots/clips on fresh install; R8 unsigned
smoke each final checkpoint; verify-apk (signature, zipalign, badging,
permissions — mic/internet justified or absent); 9-viewport layout suite at
200% font scale; TalkBack scheme reconstruction (letters, never colors) and
grayscale reconstruction; reduced-motion parity table complete.

---

## 10. Performance budgets (build gates)

Measured, reported per checkpoint, budget failure = build failure or cut
(§8). Reference device class: mid-range Android; Note10+ is Jane's device
and a data point, not the only target. Host numbers are regression signals;
absolute budgets are device numbers and are labeled as such until Jane's
verdict provides them.

| Budget | Target | Source |
|---|---|---|
| Cold start to editable (exact prior position) | < 2 s | Plan §5.5.2, ARCHITECTURE |
| Open → writing (continue path) | ≤ 2 taps | Plan §5.5.2 |
| Top tasks from canvas | ≤ 3 taps, listed per workspace | Plan §5.5.2 |
| Typing path | Analysis/autosave never block; 100k-word doc keystroke ~5 ms class (1.2.0 hardening held) | Plan M10, STATE |
| Analysis debounce | 700–900 ms idle or line commit; no recolor <700 ms after keystroke | Plan §2.6 |
| Rhyme query after dictionary load | < 100 ms | ARCHITECTURE |
| Dictionary keystroke→results | **p95 < 50 ms**, offline, fixed query set | Plan §4.15 |
| Capture-to-saved (scratchpad) | ≤ 2 taps, ≤ 300 ms, cursor unchanged | Plan §5.5.2 |
| Animation | Transform/opacity only; frame p95 within 16.7/11.1/8.3 ms at 60/90/120 Hz (simulated 120 Hz on host); durations from tokens (50–200 ms state, 250–400 entering, 450–600 large); feedback begins <100 ms | Plan §5.5.3 |
| Booth BPM drift | ≤ 1 frame over 16 bars at 90 BPM (host test) | Plan M11 |
| Memory | Dataset lazy-load; first-lookup cost reported; thesaurus-class heap discipline (1.2.0: 106→47 MB, WordNet OOM fixed) — no regression | STATE |
| Layout | CLS ≤ 0.1; skeletons only for genuine >300 ms loads with exact geometry; nothing shown <100 ms | Plan §5.5.3 |
| Contrast | Text ≥4.5:1 (7:1 AAA target body), meaningful non-text ≥3:1, numeric per slot both themes, no rounding up | Plan §2.6, §5.5.1 |
| Targets | ≥48×48dp, ≥8dp separation (56dp large-target mode); zero sub-floor targets in audit | Plan §5.5.1 |

No APK size limit stands; budgets above are the counterweight. A dataset or
index that cannot meet its latency/memory budget is restructured or cut —
size is free, slowness is not.

---

## 11. Risks

| # | Risk | Impact / mitigation |
|---|---|---|
| R1 | **Device findings eat M10** (install/upgrade, keyboard/back, mic, share sheet, panel fit, jank — nothing device-verified yet) | That is the point of M10 (plan §6). Cut DOCX/font, never data safety. Jane's TEST-NOTES script is the P0 list; overnight work assumes his verdict may reorder the next session. |
| R2 | **Migration data loss** (localStorage/IndexedDB → SQLite, tree hierarchy M12) | Fixtures first, journaled/idempotent steps, verify-before-delete, downgrade-reader test, checksums. Any doubt ⇒ keep originals and report; never delete to succeed. |
| R3 | **Private-doc leak via new store/index/backup** | Privacy behavior stated per store, locked-state tests, network audit, checkpoint-blocking defect class (§1). |
| R4 | **License contamination** (SA merged into core, GPL wrapper, scraped slang, NC trap, modern translation of PD work, FrameNet verification gap) | Physical lane separation, scan + manual register review, droppable-silo test, verify-before-ship list (§5.1). Unverifiable ⇒ does not enter. |
| R5 | **Copyrighted expression via verification** (gloss paraphrased from a dictionary definition) | Clean-room workflow (§4.17): facts logged, gloss written from fact, second-pass independence check, log review gates release. |
| R6 | **Bias by default** (one school/genre/dialect silently privileged; Jane's style as center of gravity) | Lens architecture, neutral visible defaults, bias suite (§9.6), copy audit. §1 of the plan is one writer profile among many. |
| R7 | **Rhyme family churn / dense-verse unreadability** | Stability rule (first-appearance slots, recycle after ≥8 lines absent, cap 7 families, dominant pinned to slot A), tail-only highlighting, density guardrail (>60% highlighted steps internal down), slant as intensity not hue. |
| R8 | **Syllable-boundary confidence** for slant underlining; scansion fallibility | Fallback whole-syllable underline; confidence + manual override always; estimated labeled estimated. |
| R9 | **Dictionary latency/memory on mid-range Android** (tens of MB core, silo filtered from GB dump) | Build-time indexes, lazy/mapped load, p95 gate, cut meaning/pattern modes before core modes (§8.2). |
| R10 | **Harper size/perf** (M13 grammar) | Measure first; fallback original rule subset; LanguageTool stays user-server-only (LGPL). |
| R11 | **Panel sprawl returns** as workspaces deepen; CanvasScreen (5,313 lines) decomposition regresses behavior | Tool-dock discipline from M10, ≤4 competing elements budget, decomposition behind characterization tests, coordinator-only shared-screen wiring. |
| R12 | **Plugin scope creep / sandbox escape** (M14) | Declarative-only fence, permission/license disclosure, escape tests gate v1; design-only is an acceptable M14 outcome. |
| R13 | **FDX edge cases / pagination mismatch** (M12) | Observed-structure implementation, round-trip fixtures, PDF page count = preview ±0 on fixtures, no compatibility overclaim. |
| R14 | **Build environment** (egress proxy CA rotation breaking Google-hosted artifacts; Gradle daemon/IPv6 quirks — AGENTS.md) | Known fix documented; checkpoint reports distinguish environment failure from code failure; truststore refresh is a coordinator task, not a lane blocker discovered at 04:30. |
| R15 | **Name/trademark proximity** ("Versepad" browser tool exists) | Check before public launch (M15 gate); no branding lock-in before the check. |
| R16 | **Overnight scope creep** (breadth over depth, half-landed features at 05:00) | Frozen contract, cut lines (§8), fix-only final window, stretch list pre-approved, honest partial reporting. |
| R17 | **Jane gates block release** (keystore, price, privacy URL, cloud registration, repo-private, font decision, plugin decision) | Gates listed every checkpoint (§12); engineering prepares everything preparable; M15 can jump the queue when gates clear (plan §8). |

---

## 12. Acceptance and Jane gates

A milestone is done when: its plan §6 acceptance items pass with named
tests; suites are green and grown; perf budgets (§10) are met or the miss
is cut/reported; migration/license/bias/privacy audits pass; docs
(STATE/CHANGELOG/LICENSES/CONTEXT) are updated; the checkpoint report states
plainly what is not device-verified. Incomplete functionality is never
marked finished.

Decisions only Jane makes (plan §9, carried into every checkpoint report
until answered): approve/reorder M10–M15 and session sizing; embedded
open-licensed font for Unicode PDF; document-model depth confirmation;
plugin API v1 vs defer; price + distribution + privacy URL; cloud
registration timing and Firebase Blaze (default no); release keystore via
secure entry; repo-private confirmation and name-proximity check. Pushes
queue for his approval at every checkpoint; the overnight session ends at
05:00 EST with a report, not a publication.

*Lane D deliverable ends. Companion lanes own their areas; this document
owns schemas, contract versioning, dataset lanes, dictionary architecture,
sequencing, cut lines, test strategy, budgets, and risks.*
