// VersoPad S3 goals — pure word-goal progress + pacing. Universal:
// a 500-word song goal and a 50,000-word novel goal use the same math.

import type { DocumentType } from "../contract";
import { docTypeDefaults } from "./board";
import type { NormalizedBinderDoc } from "./binder";

export interface GoalProgress {
  current: number;
  goal: number;
  remaining: number;   // never negative
  overBy: number;      // words past the goal, 0 until reached
  /** 0..1 uncapped (can exceed 1); use percent for display bars. */
  ratio: number;
  /** 0..100, capped, rounded to 1 decimal. */
  percent: number;
  reached: boolean;
  label: string;       // "1,250 / 5,000 words · 25%"
}

/** Null when there is no usable goal (undefined/0/negative/NaN) — the UI
 *  shows "set a goal" instead of a fake 0% bar. */
export function goalProgress(current: number, goal: number | null | undefined): GoalProgress | null {
  if (typeof goal !== "number" || !Number.isFinite(goal) || goal <= 0) return null;
  const g = Math.trunc(goal);
  const c = Math.max(0, Math.trunc(Number.isFinite(current) ? current : 0));
  const ratio = c / g;
  const percent = Math.min(100, Math.round(ratio * 1000) / 10);
  return {
    current: c, goal: g,
    remaining: Math.max(0, g - c),
    overBy: Math.max(0, c - g),
    ratio, percent,
    reached: c >= g,
    label: `${c.toLocaleString("en-US")} / ${g.toLocaleString("en-US")} words · ${percent}%`,
  };
}

export interface GoalPace {
  daysLeft: number;        // whole days until deadline, min 0
  wordsPerDay: number;     // ceil; 0 when reached
  overdue: boolean;
  label: string;
}

export interface GoalPaceOptions {
  /** IANA time zone for calendar-day math (default: device local). */
  timeZone?: string;
}

/** Words/day needed to hit the goal by a deadline. `now` is injected so
 *  this stays pure/testable. Days are CALENDAR days in the writer's time
 *  zone (a deadline tomorrow morning is 1 day away even at 11pm, and a
 *  23-hour DST day still counts as one day). Null without a goal or a
 *  valid deadline. */
export function goalPace(
  current: number,
  goal: number | null | undefined,
  deadlineMs: number,
  nowMs: number,
  options: GoalPaceOptions = {},
): GoalPace | null {
  const progress = goalProgress(current, goal);
  if (!progress || !Number.isFinite(deadlineMs) || !Number.isFinite(nowMs)) return null;
  const calendarDays = diffDateKeys(
    localDateKey(nowMs, options.timeZone),
    localDateKey(deadlineMs, options.timeZone),
  );
  const daysLeft = Math.max(0, calendarDays);
  const overdue = deadlineMs < nowMs && !progress.reached;
  const wordsPerDay = progress.reached
    ? 0
    : Math.ceil(progress.remaining / Math.max(1, daysLeft));
  const label = progress.reached
    ? "Goal reached"
    : overdue
      ? `${progress.remaining.toLocaleString("en-US")} words past deadline`
      : daysLeft === 0
        ? `Due today: ${progress.remaining.toLocaleString("en-US")} words to go`
        : `${wordsPerDay.toLocaleString("en-US")} words/day for ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
  return { daysLeft, wordsPerDay, overdue, label };
}

/** Sum of section/card word counts vs a document goal is goalProgress;
 *  this aggregates a whole binder (e.g. a novel + its notes docs). */
export interface BinderGoalSummary {
  documentsWithGoals: number;
  goalsReached: number;
  totalCurrent: number;
  totalGoal: number;
  combined: GoalProgress | null;
}

export function summarizeGoals(docs: readonly NormalizedBinderDoc[]): BinderGoalSummary {
  let withGoals = 0, reached = 0, current = 0, goal = 0;
  for (const doc of docs) {
    const p = goalProgress(doc.wordCount, doc.goalWords);
    if (!p) continue;
    withGoals++;
    if (p.reached) reached++;
    current += p.current;
    goal += p.goal;
  }
  return {
    documentsWithGoals: withGoals, goalsReached: reached,
    totalCurrent: current, totalGoal: goal,
    combined: goalProgress(current, goal || null),
  };
}

/** Preset chips for a "set goal" UI, per document type. */
export function goalPresetsFor(docType: DocumentType | string | undefined): number[] {
  return [...docTypeDefaults(docType).goalPresets];
}

export function defaultGoalFor(docType: DocumentType | string | undefined): number | null {
  return docTypeDefaults(docType).defaultGoalWords;
}

/* ---------------- Daily / session goals + streaks ----------------
 *
 * History is a list of {dateKey, words} where dateKey is the writer's
 * LOCAL calendar day ("2026-12-28"). All day arithmetic goes through
 * UTC-noon anchors on the key itself, never through millisecond spans,
 * so DST transitions (23/25-hour days) and time-zone travel cannot
 * create or swallow a day. Recording is additive and clamped: deleting
 * words can reduce a day toward 0 but never below it, and a day only
 * counts toward a streak with words > 0. Nothing here rewrites history
 * silently — sanitizeWritingDays drops only unusable entries. */

export interface WritingDay {
  /** Local calendar day, YYYY-MM-DD. */
  dateKey: string;
  /** Net words written that day (>= 0). */
  words: number;
}

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_KEY.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(+y, +m - 1, +d, 12));
  return date.getUTCFullYear() === +y &&
    date.getUTCMonth() === +m - 1 && date.getUTCDate() === +d;
}

/** Local calendar day key for a timestamp. With a valid IANA timeZone
 *  the day is taken in that zone; an invalid zone falls back to device
 *  local time rather than throwing. */
export function localDateKey(timestampMs: number, timeZone?: string): string {
  const date = new Date(timestampMs);
  if (!Number.isFinite(date.getTime())) return "";
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      }).formatToParts(date);
      const get = (type: string) =>
        parts.find((part) => part.type === type)?.value ?? "";
      const key = `${get("year")}-${get("month")}-${get("day")}`;
      if (isValidDateKey(key)) return key;
    } catch { /* invalid zone: fall through to local */ }
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Add calendar days to a date key (DST-immune). "" for invalid keys. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  if (!isValidDateKey(dateKey) || !Number.isFinite(days)) return "";
  const [, y, m, d] = DATE_KEY.exec(dateKey)!;
  const date = new Date(Date.UTC(+y, +m - 1, +d + Math.trunc(days), 12));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Whole calendar days from `fromKey` to `toKey` (negative if past). */
export function diffDateKeys(fromKey: string, toKey: string): number {
  if (!isValidDateKey(fromKey) || !isValidDateKey(toKey)) return 0;
  const toUtcNoon = (key: string) => {
    const [, y, m, d] = DATE_KEY.exec(key)!;
    return Date.UTC(+y, +m - 1, +d, 12);
  };
  return Math.round((toUtcNoon(toKey) - toUtcNoon(fromKey)) / 86_400_000);
}

/** Clean untrusted history: valid keys only, words clamped >= 0,
 *  duplicate days merged by summing, sorted ascending, capped to the
 *  most recent 3,660 days (~10 years). Zero-word days are kept (they
 *  are honest history) but never count toward streaks. */
export function sanitizeWritingDays(raw: unknown): WritingDay[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const { dateKey, words } = entry as Partial<WritingDay>;
    if (!isValidDateKey(dateKey)) continue;
    const clean = typeof words === "number" && Number.isFinite(words)
      ? Math.max(0, Math.trunc(words)) : 0;
    byKey.set(dateKey, (byKey.get(dateKey) ?? 0) + clean);
  }
  return [...byKey.entries()]
    .map(([dateKey, words]) => ({ dateKey, words }))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .slice(-3660);
}

/** Record a word delta (may be negative after deletions) on a day.
 *  Returns a new sanitized history; the day total clamps at 0. */
export function recordWritingDay(
  days: readonly WritingDay[], dateKey: string, deltaWords: number,
): WritingDay[] {
  const clean = sanitizeWritingDays([...days]);
  if (!isValidDateKey(dateKey) || !Number.isFinite(deltaWords)) return clean;
  const existing = clean.find((day) => day.dateKey === dateKey);
  const next = Math.max(0, (existing?.words ?? 0) + Math.trunc(deltaWords));
  const without = clean.filter((day) => day.dateKey !== dateKey);
  return sanitizeWritingDays([...without, { dateKey, words: next }]);
}

export interface WritingStreak {
  /** Consecutive active days ending today, or yesterday if today has
   *  no words yet (the streak is not broken until the day ends). */
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  totalWords: number;
  wordsLast7Days: number;   // today + previous 6 calendar days
  wordsLast28Days: number;  // today + previous 27 calendar days
  /** Mean words per active day, rounded; 0 with no active days. */
  averagePerActiveDay: number;
  todayWords: number;
  /** True when today already counts toward the streak. */
  wroteToday: boolean;
  label: string;
}

export function writingStreak(
  days: readonly WritingDay[], todayKey: string,
): WritingStreak {
  const clean = sanitizeWritingDays([...days]);
  const active = new Set(
    clean.filter((day) => day.words > 0).map((day) => day.dateKey));
  const wordsOn = (key: string) =>
    clean.find((day) => day.dateKey === key)?.words ?? 0;
  const todayWords = isValidDateKey(todayKey) ? wordsOn(todayKey) : 0;
  const wroteToday = todayWords > 0;

  let currentStreak = 0;
  if (isValidDateKey(todayKey)) {
    // Anchor at today if active, else yesterday (day not over yet).
    let cursor = wroteToday ? todayKey : addDaysToDateKey(todayKey, -1);
    while (cursor && active.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToDateKey(cursor, -1);
    }
  }
  let longestStreak = 0;
  let run = 0;
  let previousKey = "";
  for (const day of clean) {
    if (day.words <= 0) { run = 0; previousKey = day.dateKey; continue; }
    run = previousKey && diffDateKeys(previousKey, day.dateKey) === 1
      ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previousKey = day.dateKey;
  }
  const windowTotal = (span: number) => clean
    .filter((day) => {
      const age = diffDateKeys(day.dateKey, todayKey);
      return age >= 0 && age < span;
    })
    .reduce((sum, day) => sum + day.words, 0);
  const totalWords = clean.reduce((sum, day) => sum + day.words, 0);
  const activeDays = active.size;
  const label = currentStreak === 0
    ? "No streak yet — write today to start one"
    : `${currentStreak}-day streak${wroteToday ? "" : " (write today to keep it)"}`;
  return {
    currentStreak, longestStreak, activeDays, totalWords,
    wordsLast7Days: isValidDateKey(todayKey) ? windowTotal(7) : 0,
    wordsLast28Days: isValidDateKey(todayKey) ? windowTotal(28) : 0,
    averagePerActiveDay: activeDays === 0
      ? 0 : Math.round(totalWords / activeDays),
    todayWords, wroteToday, label,
  };
}

export interface DailyGoalProgress {
  todayWords: number;
  dailyGoal: number;
  progress: GoalProgress;
  streak: WritingStreak;
  label: string;
}

/** Today's progress toward a daily goal, with streak context.
 *  Null without a usable daily goal. */
export function dailyGoalProgress(
  days: readonly WritingDay[],
  todayKey: string,
  dailyGoalWords: number | null | undefined,
): DailyGoalProgress | null {
  const streak = writingStreak(days, todayKey);
  const progress = goalProgress(streak.todayWords, dailyGoalWords);
  if (!progress) return null;
  return {
    todayWords: streak.todayWords,
    dailyGoal: progress.goal,
    progress, streak,
    label: progress.reached
      ? `Daily goal reached · ${streak.todayWords.toLocaleString("en-US")} words today`
      : `${streak.todayWords.toLocaleString("en-US")} / ${progress.goal.toLocaleString("en-US")} words today · ${progress.remaining.toLocaleString("en-US")} to go`,
  };
}

export interface SessionGoalProgress {
  startWords: number;
  currentWords: number;
  /** Net change this session; negative after net deletions. */
  netWords: number;
  sessionGoal: number;
  /** Progress on net words (deletions move it backward, never below 0). */
  progress: GoalProgress;
  label: string;
}

/** Progress toward a per-session goal from the word count at session
 *  start. Null without a usable session goal. */
export function sessionGoalProgress(
  startWords: number,
  currentWords: number,
  sessionGoalWords: number | null | undefined,
): SessionGoalProgress | null {
  const clean = (n: number) =>
    Math.max(0, Math.trunc(Number.isFinite(n) ? n : 0));
  const start = clean(startWords);
  const current = clean(currentWords);
  const netWords = current - start;
  const progress = goalProgress(Math.max(0, netWords), sessionGoalWords);
  if (!progress) return null;
  return {
    startWords: start, currentWords: current, netWords,
    sessionGoal: progress.goal, progress,
    label: progress.reached
      ? `Session goal reached · ${netWords.toLocaleString("en-US")} net words`
      : netWords < 0
        ? `${Math.abs(netWords).toLocaleString("en-US")} words deleted this session · ${progress.remaining.toLocaleString("en-US")} to session goal`
        : `${netWords.toLocaleString("en-US")} / ${progress.goal.toLocaleString("en-US")} session words · ${progress.remaining.toLocaleString("en-US")} to go`,
  };
}
