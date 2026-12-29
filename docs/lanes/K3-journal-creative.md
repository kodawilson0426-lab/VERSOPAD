# K3 — journal depth + creative systems polish (wave 4)

Base: 1.0.0 (9cca074). No commit/push/version bump. Owned files only:
`src/journal/{journal,prompts}.ts`, `src/components/JournalHome.tsx`,
`src/creative/{diff,inbox,snapshots,index}.ts`,
`src/components/{HistoryPanel,InboxPanel}.tsx`,
`tests/{journal,creative}.test.ts`, this doc.
(`ClipboardPanel.tsx` reviewed, unchanged — no gap in scope.)

## Private guard (absolute, strengthened)

- Analytics never read private plaintext: `journalStats.totalWords`
  and the new `writingStats` count words from **non-private unlocked
  entries only**. A private entry — locked *or* currently unlocked —
  contributes only entry/day counts (metadata already visible in the
  calendar). `wordsExcludedEntries` / `privateEntriesExcluded` +
  `writingStats.label` state the exclusion honestly in the UI.
  Previously unlocked-private words were counted.
- `JournalHome` used `entry.locked` directly in four places; a
  private entry with a missing/stale `locked` flag would have shown
  its title/body/tags. All now use `isLockedEntry` (private unless
  explicitly `locked: false`). SSR test pins no-leak rendering.

## Journal depth

- **Streak/calendar DST + boundaries** (`src/journal/journal.ts`):
  - `dateExistsInTimeZone(key, tz)` (cached probe) detects date-line
    skips (Pacific/Apia 2011-12-30 never existed). Streak adjacency
    and the alive-anchor walk skip nonexistent days, so consecutive
    *lived* days keep a streak across a skip.
  - Future-dated entries (clock skew) no longer inflate
    current/longest/total streaks; reported as `Streaks.futureDays`.
  - `calendarMonthGrid` normalizes overflow months (13 → next Jan,
    0 → prev Dec), non-finite year/month/weekStartsOn fall back
    safely; `formatDateKey` zero-pads years so key slicing holds.
  - Tests: NY spring-forward 23h day, fall-back repeated hour,
    year-boundary + leap/non-leap streaks, Apia skip, future days.
- **Prompt rotation without repeats** (`src/journal/prompts.ts`):
  replaced FNV-hash pick (could repeat back-to-back, clump
  categories) with seeded per-cycle permutations: shuffled within
  category, dealt round-robin across categories, plus a boundary
  repair (first 11 of a cycle avoid previous cycle's last 11).
  Guarantees: aligned cycle = every prompt once; **no repeat within
  any 12 consecutive days** (`PROMPT_REPEAT_FREE_WINDOW`); no
  same-category run of 3 (tested 200 days). Tag/mood-free, stateless,
  deterministic. `promptCycleForDate` (wrap within cycle) powers
  JournalHome "Another prompt" — browsing shows all 34 before any
  repeat. Invalid date keys throw `RangeError`.
  Note: today's prompt differs from the old hash pick — no stored
  state depended on it.
- **Writing stats** (`writingStats`): zero-filled words/day series
  (default 14d, clamp 1..366) with per-day entries/private counts,
  total, avg per writing day, best day, future-excluded count,
  honest label. JournalHome renders a phone-fit flex bar chart
  (bars `flex:1 1 0`, min-width 0, today accented, per-bar title,
  `role="img"` summary) + totals line.
- JournalHome calendar: tapping a leading/trailing adjacent-month
  day now moves the view to that month; "Today" button appears when
  viewing/selecting away from today.

## Creative systems polish

- **Word-level snapshot diff** (`src/creative/diff.ts`):
  `diffWords` (weighted LCS — word match scores 2, whitespace 1, so
  alignment never sacrifices a word for spaces; ops reconstruct both
  sides exactly; size-guarded `approximate`), `pairedLineWordDiffs`
  (pairs replaced lines index-wise, word-diffs only recognizably
  same lines ≥25% unchanged words; totals complete even when pairs
  capped), `DiffSummary.addedWords/removedWords` +
  `+A/−R words` summary for same-length rewrites (pure-addition
  phrasing unchanged). `SnapshotStore.wordDiffAgainst(...)` added.
  HistoryPanel optional `wordDiffs` prop renders inline `<del>/<ins>`
  runs (first 3 pairs + "more changed lines").
- **Inbox convert-to-section** (`src/creative/inbox.ts`):
  `convertToSection(ideaId, {kind, label})` → `IdeaSectionPayload`
  (kind validated against contract `SectionKind`, label derived/
  capped 60); idea records `convertedTo/convertedSectionKind/Label`,
  reopen clears, document conversion clears section fields (and
  vice versa). InboxPanel optional `onConvertIdeaToSection` +
  kind picker (default notes/verse/hook/… set, overridable) +
  "Section · kind" badge on converted ideas. Hidden when unwired.

## Coordinator wiring (not in this lane's files)

1. HistoryPanel word diffs: pass
   `wordDiffs={new Map(snapshots.map(s => [s.id, store.wordDiffAgainst(documentId, s.id, currentBodyText)]))}`
   — omit for private documents (same gate as `diffSummaries`).
2. Inbox → section: wire `onConvertIdeaToSection` where a target
   document is open: `store.convertToSection(idea.id, {kind})`, insert
   payload via the section/editor path, `store.reopen(idea.id)` on
   failure (mirrors `convertIdea`). Gate off for private targets
   unless the insert stays inside the encrypted document.

## Tests

- `npx vitest run tests/journal.test.ts tests/creative.test.ts` →
  **149/149 pass** (journal 84, creative 65; +29 new K3 tests:
  DST/date-line/year/leap/future streaks, calendar normalization,
  prompt rotation guarantees, writing-stats private exclusion,
  JournalHome no-leak SSR, diffWords/paired/summary, convert-to-
  section, panel SSR).
- `npx tsc --noEmit` clean.
- One pre-existing exact-shape streak assertion updated for the new
  additive `futureDays: 0` field.

## Risks / limits

- `journalStats.totalWords` semantics narrowed (unlocked-private
  words excluded) — deliberate per private guard; any surface
  showing it should pair with `wordsExcludedEntries` label.
- Prompt repeat-free guarantee is 12 days for the daily sequence
  (full-cycle browsing is repeat-free for all 34); a prompt can
  reappear on day 13+ across a cycle boundary by design.
- `dateExistsInTimeZone` probes at 15-min steps, only on streak
  gaps, cached; a hypothetical <15-min local day (none in IANA)
  would read as nonexistent.
- Word-diff pairing threshold (25%) is a heuristic; wholly replaced
  lines intentionally get no inline word runs.
- Not device-tested; chart/panels are SSR + style-construction
  verified only (phone-fit via flex/minmax, no fixed widths).
