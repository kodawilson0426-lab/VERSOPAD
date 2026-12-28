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

/** Local calendar day (YYYY-MM-DD) for a timestamp in `timeZone`. */
export function dateKey(timestamp: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayKey(timeZone?: string, now: number = Date.now()): string {
  return dateKey(now, timeZone);
}

/** Shift a date key by whole calendar days (DST-immune). */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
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
  const weekStartsOn = ((options.weekStartsOn ?? 0) % 7 + 7) % 7;
  const today = options.today ?? todayKey(options.timeZone);
  const byDate = groupEntriesByDate(entries, options.timeZone);

  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lead = (firstOfMonth.getUTCDay() - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((lead + daysInMonth) / 7) * 7;
  const pad = (n: number) => String(n).padStart(2, "0");
  const startKey = addDays(
    `${year}-${pad(month)}-01`,
    -lead,
  );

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
      hasLocked: dayEntries.some((e) => e.locked),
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
}

export function computeStreaks(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): Streaks {
  const today = options.today ?? todayKey(options.timeZone);
  const days = [
    ...new Set(entries.map((e) => dateKey(e.createdAt, options.timeZone))),
  ].sort();
  if (days.length === 0) {
    return { current: 0, longest: 0, totalDays: 0, lastEntryDate: null };
  }
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = daysBetween(days[i - 1], days[i]) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }
  // Current streak: anchored at today, or yesterday if today has no
  // entry yet (the streak is still alive until the day ends).
  const daySet = new Set(days);
  let anchor: string | null = null;
  if (daySet.has(today)) anchor = today;
  else if (daySet.has(addDays(today, -1))) anchor = addDays(today, -1);
  let current = 0;
  if (anchor) {
    let cursor = anchor;
    while (daySet.has(cursor)) {
      current++;
      cursor = addDays(cursor, -1);
    }
  }
  return {
    current,
    longest,
    totalDays: days.length,
    lastEntryDate: days[days.length - 1],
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
  if (entry.locked) return [];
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
    if (entry.locked) continue;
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
  daysWritten: number;
  currentStreak: number;
  longestStreak: number;
  /** Words across unlocked entries only. */
  totalWords: number;
  entriesThisWeek: number; // last 7 calendar days incl. today
}

export function journalStats(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): JournalStats {
  const today = options.today ?? todayKey(options.timeZone);
  const streaks = computeStreaks(entries, { today, timeZone: options.timeZone });
  const weekStart = addDays(today, -6);
  let totalWords = 0;
  let entriesThisWeek = 0;
  for (const entry of entries) {
    if (!entry.locked && entry.bodyText) {
      totalWords += entry.bodyText.split(/\s+/).filter(Boolean).length;
    }
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key >= weekStart && key <= today) entriesThisWeek++;
  }
  return {
    totalEntries: entries.length,
    lockedEntries: entries.filter((e) => e.locked).length,
    daysWritten: streaks.totalDays,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    totalWords,
    entriesThisWeek,
  };
}
