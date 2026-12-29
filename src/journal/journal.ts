/*
 * VersoPad journal logic (stream S5, M6) — pure functions, no I/O.
 *
 * Entries are a view over universal documents: any docType can be a
 * journal entry, and any entry can be private. A locked private entry
 * is represented with `locked: true` and NO bodyText/title content —
 * search, tags, word counts and snippets only ever see unlocked
 * entries, so locked content cannot leak through this layer.
 *
 * Dates: a journal "day" is the user's local calendar day. dateKey()
 * takes an IANA timeZone (default: device local) so tests and the UI
 * agree; grid/streak math is pure calendar arithmetic on YYYY-MM-DD
 * keys, immune to DST.
 */

export interface JournalEntry {
  id: string;
  /** Real title when unlocked; "Private entry" (or "") when locked. */
  title: string;
  /** Plain text when unlocked; must be "" / omitted when locked. */
  bodyText?: string;
  createdAt: number; // epoch ms — the journal day is derived from this
  updatedAt: number;
  tags?: string[];
  private?: boolean;
  /** Private and not currently unlocked in memory. */
  locked?: boolean;
}

/**
 * True when an entry's content must be treated as locked. A private
 * entry is locked unless the caller explicitly marked it unlocked
 * (`locked: false`, the shape libraryWiring produces from a live
 * session) — a missing/stale `locked` flag on a private entry must
 * never make its (possibly leftover) title/body/tags searchable
 * (lane G3 hardening; previously only `locked: true` was honored).
 */
export function isLockedEntry(entry: JournalEntry): boolean {
  return entry.locked === true || (entry.private === true && entry.locked !== false);
}

// ---------------------------------------------------------------------------
// date keys
// ---------------------------------------------------------------------------

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: string): boolean {
  if (!DATE_KEY_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

/** Zero-padded YYYY-MM-DD (year padded to 4 so slicing stays valid). */
export function formatDateKey(year: number, month: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`;
}

/**
 * Local calendar day (YYYY-MM-DD) for a timestamp in `timeZone`.
 * Intl resolves the zone's UTC offset at that instant, so DST
 * spring-forward/fall-back (including the repeated fall hour) and
 * date-line jumps land on the day the writer actually lived.
 * Throws RangeError for a non-finite timestamp or unknown zone.
 */
export function dateKey(timestamp: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  return formatDateKey(get("year"), get("month"), get("day"));
}

/**
 * True when `key` is a day that actually occurred in `timeZone`.
 * Almost always true; false for a date-line skip (e.g. Pacific/Apia
 * jumped 2011-12-29 -> 2011-12-31, so 2011-12-30 never existed
 * there). Probed by sampling instants around the UTC day: any local
 * day's instants lie within [UTC midnight - 14h, +36h). Cached —
 * streak math asks this only for gaps, and answers never change.
 */
const dateExistsCache = new Map<string, boolean>();
export function dateExistsInTimeZone(key: string, timeZone?: string): boolean {
  if (!isDateKey(key)) return false;
  const cacheKey = `${timeZone ?? ""}|${key}`;
  const cached = dateExistsCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const [y, m, d] = key.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d);
  let exists = false;
  // 15-minute steps: a real local day is never shorter than that in
  // the IANA database, and this only runs for streak gaps.
  for (let offset = -14 * 3_600_000; offset < 36 * 3_600_000; offset += 900_000) {
    if (dateKey(utcMidnight + offset, timeZone) === key) {
      exists = true;
      break;
    }
  }
  if (dateExistsCache.size > 512) dateExistsCache.clear();
  dateExistsCache.set(cacheKey, exists);
  return exists;
}

export function todayKey(timeZone?: string, now: number = Date.now()): string {
  return dateKey(now, timeZone);
}

/** Shift a date key by whole calendar days (DST-immune). */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  const toUtc = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

// ---------------------------------------------------------------------------
// grouping / calendar
// ---------------------------------------------------------------------------

export function groupEntriesByDate(
  entries: readonly JournalEntry[],
  timeZone?: string,
): Map<string, JournalEntry[]> {
  const groups = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    const key = dateKey(entry.createdAt, timeZone);
    const list = groups.get(key);
    if (list) list.push(entry);
    else groups.set(key, [entry]);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => b.createdAt - a.createdAt);
  }
  return groups;
}

export function entriesOnDate(
  entries: readonly JournalEntry[],
  key: string,
  timeZone?: string,
): JournalEntry[] {
  return entries
    .filter((e) => dateKey(e.createdAt, timeZone) === key)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export interface CalendarCell {
  dateKey: string;
  day: number; // day of month
  inMonth: boolean;
  isToday: boolean;
  entryCount: number;
  hasLocked: boolean;
  entryIds: string[];
}

export interface CalendarMonth {
  year: number;
  month: number; // 1-12
  /** 4-6 rows of exactly 7 cells. */
  weeks: CalendarCell[][];
}

/**
 * Month grid data. `weekStartsOn`: 0=Sunday (default) .. 6=Saturday.
 * Leading/trailing cells belong to adjacent months (inMonth=false)
 * but still carry their entry counts.
 */
export function calendarMonthGrid(
  year: number,
  month: number,
  entries: readonly JournalEntry[],
  options: { weekStartsOn?: number; today?: string; timeZone?: string } = {},
): CalendarMonth {
  const rawWeekStart = options.weekStartsOn ?? 0;
  const weekStartsOn = Number.isFinite(rawWeekStart)
    ? ((Math.trunc(rawWeekStart) % 7) + 7) % 7
    : 0;
  // Normalize overflow months (13 -> next January, 0 -> last December)
  // so prev/next navigation can never produce a grid with no in-month
  // cells; non-finite input falls back to today's month.
  const today = options.today ?? todayKey(options.timeZone);
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    year = Number(today.slice(0, 4));
    month = Number(today.slice(5, 7));
  } else {
    const normalized = new Date(Date.UTC(Math.trunc(year), Math.trunc(month) - 1, 1));
    year = normalized.getUTCFullYear();
    month = normalized.getUTCMonth() + 1;
  }
  const byDate = groupEntriesByDate(entries, options.timeZone);

  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lead = (firstOfMonth.getUTCDay() - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((lead + daysInMonth) / 7) * 7;
  const startKey = addDays(formatDateKey(year, month, 1), -lead);

  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cellCount; i++) {
    const key = addDays(startKey, i);
    const dayEntries = byDate.get(key) ?? [];
    const cell: CalendarCell = {
      dateKey: key,
      day: Number(key.slice(8, 10)),
      inMonth: Number(key.slice(5, 7)) === month && Number(key.slice(0, 4)) === year,
      isToday: key === today,
      entryCount: dayEntries.length,
      hasLocked: dayEntries.some((e) => isLockedEntry(e)),
      entryIds: dayEntries.map((e) => e.id),
    };
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push(cell);
  }
  return { year, month, weeks };
}

// ---------------------------------------------------------------------------
// streaks
// ---------------------------------------------------------------------------

export interface Streaks {
  /** Consecutive days ending today (or yesterday — today isn't over). */
  current: number;
  longest: number;
  totalDays: number;
  lastEntryDate: string | null;
  /** Distinct entry days after today (clock skew / future-dated): not
   * counted in any streak until those days arrive. */
  futureDays: number;
}

/**
 * Two entry days are streak-adjacent when they are consecutive
 * calendar days, or when every day between them never existed in
 * this timezone (date-line skip) — the writer still wrote on
 * consecutive lived days.
 */
function streakAdjacent(a: string, b: string, timeZone?: string): boolean {
  const gap = daysBetween(a, b);
  if (gap === 1) return true;
  if (gap < 2 || gap > 3) return false;
  for (let i = 1; i < gap; i++) {
    if (dateExistsInTimeZone(addDays(a, i), timeZone)) return false;
  }
  return true;
}

export function computeStreaks(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): Streaks {
  const today = options.today ?? todayKey(options.timeZone);
  const allDays = [
    ...new Set(entries.map((e) => dateKey(e.createdAt, options.timeZone))),
  ].sort();
  const days = allDays.filter((d) => d <= today);
  const futureDays = allDays.length - days.length;
  if (days.length === 0) {
    return { current: 0, longest: 0, totalDays: 0, lastEntryDate: null, futureDays };
  }
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = streakAdjacent(days[i - 1], days[i], options.timeZone) ? run + 1 : 1;
    if (run > longest) longest = run;
  }
  // Current streak: anchored at today, or at the previous day that
  // actually existed here if today has no entry yet (the streak is
  // still alive until the day ends). Walking back skips nonexistent
  // days so a date-line jump doesn't kill a live streak.
  const daySet = new Set(days);
  let anchor: string | null = null;
  if (daySet.has(today)) {
    anchor = today;
  } else {
    let cursor = addDays(today, -1);
    // At most a couple of skipped days in the IANA database.
    for (let step = 0; step < 3 && !dateExistsInTimeZone(cursor, options.timeZone); step++) {
      cursor = addDays(cursor, -1);
    }
    if (daySet.has(cursor)) anchor = cursor;
  }
  let current = 0;
  if (anchor) {
    let cursor = anchor;
    for (;;) {
      current++;
      let prev = addDays(cursor, -1);
      for (let step = 0; step < 3 && !daySet.has(prev) && !dateExistsInTimeZone(prev, options.timeZone); step++) {
        prev = addDays(prev, -1);
      }
      if (!daySet.has(prev)) break;
      cursor = prev;
    }
  }
  return {
    current,
    longest,
    totalDays: days.length,
    lastEntryDate: days[days.length - 1],
    futureDays,
  };
}

// ---------------------------------------------------------------------------
// tags
// ---------------------------------------------------------------------------

/** Normalize a tag: trim, drop leading #, lowercase, collapse spaces to -. */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "");
}

/** #hashtags from unlocked body text (locked entries yield none). */
export function extractHashtags(bodyText: string | undefined): string[] {
  if (!bodyText) return [];
  const found = new Set<string>();
  for (const match of bodyText.matchAll(/(?:^|\s)#([\p{L}\p{N}_][\p{L}\p{N}_-]*)/gu)) {
    const tag = normalizeTag(match[1]);
    if (tag) found.add(tag);
  }
  return [...found];
}

/** All tags for an entry: metadata tags + hashtags (unlocked only). */
export function entryTags(entry: JournalEntry): string[] {
  if (isLockedEntry(entry)) return [];
  const tags = new Set<string>();
  for (const raw of entry.tags ?? []) {
    const tag = normalizeTag(raw);
    if (tag) tags.add(tag);
  }
  for (const tag of extractHashtags(entry.bodyText)) tags.add(tag);
  return [...tags].sort();
}

export interface TagCount {
  tag: string;
  count: number;
}

/** Tag counts over unlocked entries, most-used first, then A-Z. */
export function collectTags(entries: readonly JournalEntry[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const tag of entryTags(entry)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function filterByTag(
  entries: readonly JournalEntry[],
  tag: string,
): JournalEntry[] {
  const wanted = normalizeTag(tag);
  if (!wanted) return [];
  return entries.filter((e) => entryTags(e).includes(wanted));
}

// ---------------------------------------------------------------------------
// search (unlocked entries only — locked content is invisible here)
// ---------------------------------------------------------------------------

export interface SearchResult {
  entry: JournalEntry;
  score: number;
  /** Short excerpt around the first body match, "" if title/tag only. */
  snippet: string;
}

function makeSnippet(body: string, term: string): string {
  const index = body.toLowerCase().indexOf(term);
  if (index < 0) return "";
  const start = Math.max(0, index - 40);
  const end = Math.min(body.length, index + term.length + 60);
  const core = body.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${core}${end < body.length ? "…" : ""}`;
}

/**
 * Token-AND search over title (weight 3), tags (2) and body (1) of
 * unlocked entries. Locked/private-locked entries are never searched,
 * even if a caller mistakenly passes bodyText for them.
 */
export function searchEntries(
  entries: readonly JournalEntry[],
  query: string,
): SearchResult[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const results: SearchResult[] = [];
  for (const entry of entries) {
    if (isLockedEntry(entry)) continue;
    const title = entry.title.toLowerCase();
    const body = (entry.bodyText ?? "").toLowerCase();
    const tags = entryTags(entry);
    let score = 0;
    let matchedAll = true;
    for (const term of terms) {
      const bare = term.replace(/^#/, "");
      let termScore = 0;
      if (title.includes(term)) termScore += 3;
      if (tags.some((t) => t.includes(bare))) termScore += 2;
      if (body.includes(term)) termScore += 1;
      if (termScore === 0) {
        matchedAll = false;
        break;
      }
      score += termScore;
    }
    if (!matchedAll) continue;
    results.push({
      entry,
      score,
      snippet: makeSnippet(entry.bodyText ?? "", terms[0]),
    });
  }
  return results.sort(
    (a, b) => b.score - a.score || b.entry.createdAt - a.entry.createdAt,
  );
}

// ---------------------------------------------------------------------------
// stats
// ---------------------------------------------------------------------------

export interface JournalStats {
  totalEntries: number;
  lockedEntries: number;
  /** Private entries (locked or unlocked). Their plaintext is never
   * read by analytics — see totalWords. */
  privateEntries: number;
  daysWritten: number;
  currentStreak: number;
  longestStreak: number;
  /**
   * Words across NON-private unlocked entries only. Private entries
   * (even currently unlocked in memory) contribute entry/day counts
   * — metadata already visible in the calendar — but their words are
   * never read here. `wordsExcludedEntries` says how many entries
   * that exclusion covered, so the UI can label the number honestly.
   */
  totalWords: number;
  wordsExcludedEntries: number;
  entriesThisWeek: number; // last 7 calendar days incl. today
}

/** Analytics word count: whitespace-separated tokens (journal-local). */
function countEntryWords(bodyText: string | undefined): number {
  if (!bodyText) return 0;
  return bodyText.split(/\s+/).filter(Boolean).length;
}

/** True when analytics must not read this entry's plaintext at all. */
export function isPrivateForAnalytics(entry: JournalEntry): boolean {
  return entry.private === true || isLockedEntry(entry);
}

export function journalStats(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): JournalStats {
  const today = options.today ?? todayKey(options.timeZone);
  const streaks = computeStreaks(entries, { today, timeZone: options.timeZone });
  const weekStart = addDays(today, -6);
  let totalWords = 0;
  let wordsExcludedEntries = 0;
  let entriesThisWeek = 0;
  for (const entry of entries) {
    if (isPrivateForAnalytics(entry)) wordsExcludedEntries++;
    else totalWords += countEntryWords(entry.bodyText);
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key >= weekStart && key <= today) entriesThisWeek++;
  }
  return {
    totalEntries: entries.length,
    lockedEntries: entries.filter((e) => isLockedEntry(e)).length,
    privateEntries: entries.filter((e) => e.private === true).length,
    daysWritten: streaks.totalDays,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    totalWords,
    wordsExcludedEntries,
    entriesThisWeek,
  };
}

// ---------------------------------------------------------------------------
// writing stats (words/day chart data)
// ---------------------------------------------------------------------------

export interface DayWritingStat {
  dateKey: string;
  /** Words in non-private entries that day; private words never read. */
  words: number;
  /** All entries that day (existence/date is visible metadata). */
  entries: number;
  /** Private/locked entries that day, counted but word-excluded. */
  privateEntries: number;
}

export interface WritingStats {
  /** Oldest -> today, exactly `rangeDays` entries, zero days included. */
  days: DayWritingStat[];
  rangeDays: number;
  totalWords: number;
  /** Days in range with at least one entry (private included). */
  activeDays: number;
  /** totalWords / days with counted words, 0 when none. Rounded. */
  averageWordsPerWritingDay: number;
  bestDay: { dateKey: string; words: number } | null;
  /** Private/locked entries in range whose words were not read. */
  privateEntriesExcluded: number;
  /** Entries dated after today, excluded from the range entirely. */
  futureEntriesExcluded: number;
  /** Honest one-line label for the chart. */
  label: string;
}

/**
 * Words-per-day series for the last `days` calendar days ending
 * today (default 14, clamped 1..366). Private guard: a private or
 * locked entry contributes only its entry count (already visible in
 * the calendar); its plaintext is never read, even if the caller
 * passes bodyText for an unlocked private entry. The label states
 * the exclusion whenever it happened.
 */
export function writingStats(
  entries: readonly JournalEntry[],
  options: { days?: number; today?: string; timeZone?: string } = {},
): WritingStats {
  const today = options.today ?? todayKey(options.timeZone);
  const rawDays = options.days ?? 14;
  const rangeDays = Number.isFinite(rawDays)
    ? Math.min(366, Math.max(1, Math.trunc(rawDays)))
    : 14;
  const startKey = addDays(today, -(rangeDays - 1));
  const byKey = new Map<string, DayWritingStat>();
  const days: DayWritingStat[] = [];
  for (let i = 0; i < rangeDays; i++) {
    const day: DayWritingStat = {
      dateKey: addDays(startKey, i),
      words: 0,
      entries: 0,
      privateEntries: 0,
    };
    days.push(day);
    byKey.set(day.dateKey, day);
  }
  let futureEntriesExcluded = 0;
  for (const entry of entries) {
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key > today) {
      futureEntriesExcluded++;
      continue;
    }
    const day = byKey.get(key);
    if (!day) continue; // before the range
    day.entries++;
    if (isPrivateForAnalytics(entry)) day.privateEntries++;
    else day.words += countEntryWords(entry.bodyText);
  }
  const totalWords = days.reduce((sum, d) => sum + d.words, 0);
  const activeDays = days.filter((d) => d.entries > 0).length;
  const wordDays = days.filter((d) => d.words > 0).length;
  const best = days.reduce<DayWritingStat | null>(
    (acc, d) => (d.words > 0 && (acc === null || d.words > acc.words) ? d : acc),
    null,
  );
  const privateEntriesExcluded = days.reduce((sum, d) => sum + d.privateEntries, 0);
  const label =
    privateEntriesExcluded > 0
      ? `Words count non-private entries only — ${privateEntriesExcluded} private ${
          privateEntriesExcluded === 1 ? "entry" : "entries"
        } in this range ${privateEntriesExcluded === 1 ? "is" : "are"} counted as written days, but their words are never read.`
      : "Words count non-private entries; no private entries in this range.";
  return {
    days,
    rangeDays,
    totalWords,
    activeDays,
    averageWordsPerWritingDay: wordDays > 0 ? Math.round(totalWords / wordDays) : 0,
    bestDay: best ? { dateKey: best.dateKey, words: best.words } : null,
    privateEntriesExcluded,
    futureEntriesExcluded,
    label,
  };
}
