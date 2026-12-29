/*
 * VersoPad habit depth (wave 13, lane 5) — pure functions, no I/O.
 *
 * The cumulative-days companion to journalDepth's cumulativeProgress:
 * where that module summarizes totals, seasons, and milestones, this
 * one lays the writing habit out as a curve that only ever rises —
 * every distinct writing day adds one, permanently — plus the
 * rhythm around it (weekdays, months, seasons, recent windows),
 * the quiet stretches between writing days, and the returns after
 * them.
 *
 * No streaks, by design:
 * - There is no current-streak field, no chain, and nothing that
 *   can be lost. A quiet stretch subtracts nothing; the total the
 *   writer already earned stays counted, and coming back after a
 *   long quiet stretch is counted as a return, never as a failure
 *   that preceded it.
 * - Milestones and writer-set goals are cumulative counts of days.
 *   They carry no deadline and no schedule: remaining days are
 *   plain arithmetic, reached whenever those days arrive.
 * - Gaps are described as quiet stretches between writing days.
 *   They say only that no entry falls there — nothing about why,
 *   and nothing about the writer.
 *
 * Private means private, as in the other depth modules: entry
 * titles and body text are never read here at all. A private or
 * locked entry contributes its existence (a writing day, an entry
 * count — metadata already visible in the calendar), but its tags
 * are never read, so it cannot be attributed to a named practice;
 * that exclusion is counted and stated, never silent.
 */

import {
  addDays,
  dateKey,
  daysBetween,
  isDateKey,
  isPrivateForAnalytics,
  todayKey,
} from "./journal";
import { CUMULATIVE_MILESTONES, seasonOf, type SeasonProgress } from "./journalDepth";
import { normalizeMoodLabel, type JournalDepth2Entry } from "./journalDepth2";

export const HABIT_DEPTH_DISCLAIMER =
  "This view counts cumulative writing days only. Days add up and stay counted; " +
  "quiet stretches do not subtract anything, and there is no chain to keep.";

/** Default quiet days before a return counts as a return-after-quiet. */
export const HABIT_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 7;
/** Default safety cap on shown curve points; most recent days kept. */
export const HABIT_DEPTH_DEFAULT_MAX_POINTS = 1000;

// ---------------------------------------------------------------------------
// input contract: an entry, plus an optional writer-named practice
// ---------------------------------------------------------------------------

/**
 * An entry as habit depth reads it. The practice a sitting belonged
 * to is writer-named only: a `habit` or `methodId` field, or a
 * `habit:` / `method:` tag. Titles and body text are never scanned,
 * so writing about a practice does not attribute the entry to it.
 */
export interface HabitEntry extends JournalDepth2Entry {
  habit?: string;
}

/**
 * The writer-named practice on one entry, normalized (lowercase,
 * hyphens), or null when the entry names none — or when it is
 * private/locked, whose tags are never read.
 */
export function extractPracticeLabel(entry: HabitEntry): string | null {
  if (isPrivateForAnalytics(entry)) return null;
  const fromField =
    (typeof entry.habit === "string" ? normalizeMoodLabel(entry.habit) : null) ??
    (typeof entry.methodId === "string" ? normalizeMoodLabel(entry.methodId) : null);
  if (fromField) return fromField;
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const match = /^(?:habit|method)\s*[:=]\s*(.*)$/i.exec(
      rawTag.trim().replace(/^#+/, ""),
    );
    if (match) {
      const label = normalizeMoodLabel(match[1]);
      if (label) return label;
    }
  }
  return null;
}

/** A tag a UI can store for a practice name, or null if unusable. */
export function practiceTagFor(label: string): string | null {
  const normalized = normalizeMoodLabel(label);
  return normalized ? `habit:${normalized}` : null;
}

// ---------------------------------------------------------------------------
// cumulative milestones (permanent; shared ladder with journalDepth)
// ---------------------------------------------------------------------------

export interface CumulativeMilestoneStatus {
  /** Highest cumulative milestone reached, or null before day one. */
  milestoneReached: number | null;
  /** Next cumulative milestone ahead, or null past the last one. */
  nextMilestone: number | null;
  /** Writing days still to add before the next milestone, or null. */
  daysToNextMilestone: number | null;
}

/** Milestone standing for a cumulative day count. Pure arithmetic. */
export function cumulativeMilestoneStatus(totalDays: number): CumulativeMilestoneStatus {
  const total = Number.isFinite(totalDays) ? Math.max(0, Math.trunc(totalDays)) : 0;
  let milestoneReached: number | null = null;
  let nextMilestone: number | null = null;
  for (const milestone of CUMULATIVE_MILESTONES) {
    if (total >= milestone) milestoneReached = milestone;
    else {
      nextMilestone = milestone;
      break;
    }
  }
  return {
    milestoneReached,
    nextMilestone,
    daysToNextMilestone: nextMilestone === null ? null : nextMilestone - total,
  };
}

// ---------------------------------------------------------------------------
// types
// ---------------------------------------------------------------------------

export interface HabitCurvePoint {
  dateKey: string;
  /** Entries counted on this day. */
  entries: number;
  /** Cumulative writing days up to and including this day. Only rises. */
  cumulativeDays: number;
  /** Cumulative entries up to and including this day. */
  cumulativeEntries: number;
}

export interface HabitMilestoneReached {
  milestone: number;
  /** The day the cumulative count reached this milestone. Permanent. */
  dateReached: string;
}

export interface HabitReturn {
  /** First writing day after the quiet stretch. */
  returnedOn: string;
  /** Writing day before the quiet stretch. */
  after: string;
  /** Calendar days with no counted entry between the two. */
  quietDays: number;
}

export interface HabitQuietStretch {
  after: string;
  returnedOn: string;
  quietDays: number;
}

export interface HabitGaps {
  /** Gaps between consecutive writing days (totalDays − 1, floored at 0). */
  betweenWritingDays: number;
  /** Consecutive-day steps (no quiet day between). */
  nextDay: number;
  quiet1To6: number;
  quiet7To29: number;
  quiet30Plus: number;
  /** Median calendar days between writing days, or null under 2 days. */
  medianGapDays: number | null;
  meanGapDays: number | null;
  longestQuiet: HabitQuietStretch | null;
  /** Quiet-days threshold a return must clear to be listed. */
  returnAfterQuietDays: number;
  /** Every return after at least that many quiet days, oldest first. */
  returns: HabitReturn[];
  /** Calendar days from the last writing day to today, or null. */
  daysSinceLastWritten: number | null;
}

export interface HabitWindow {
  key: "last-7-days" | "last-30-days" | "last-90-days" | "last-365-days";
  label: string;
  days: number;
  entries: number;
}

export interface HabitPracticeSummary {
  practice: string;
  /** Distinct writing days attributed to this practice. */
  days: number;
  entries: number;
  firstDay: string;
  lastDay: string;
}

export interface HabitGoal {
  /** Writer-set cumulative day goal. No deadline attaches to it. */
  goalDays: number;
  daysCounted: number;
  /** Plain arithmetic: goalDays − daysCounted, floored at 0. */
  remainingDays: number;
  reached: boolean;
  /** Day the cumulative count reached the goal, or null. */
  reachedOn: string | null;
}

export interface HabitDepth {
  today: string;
  /** Normalized practice filter in force, or null for all writing. */
  practice: string | null;
  /** Headline: distinct writing days up to today. Only ever grows. */
  totalDays: number;
  totalEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  /** lastDay − firstDay in calendar days, or null when empty. */
  spanDays: number | null;
  /** Calendar days from firstDay to today inclusive, or null. */
  calendarDaysSinceFirst: number | null;
  /** totalDays / calendarDaysSinceFirst, 0–1 rounded to 4 places. */
  shareOfDaysWritten: number | null;
  /** Writing days per 30 calendar days since the first, rounded to 2. */
  writingDaysPer30Days: number | null;
  /** Private entries included in the totals (existence only). */
  privateEntriesCounted: number;
  /**
   * Private/locked entries whose practice could not be read. With a
   * practice filter they are also outside the totals; without one
   * they are counted in the totals but absent from `practices`.
   */
  privateUnattributed: number;
  /** Non-private entries naming no practice (absent from `practices`). */
  untaggedEntries: number;
  /** Entries outside the practice filter (0 when unfiltered). */
  entriesOutsidePractice: number;
  futureExcluded: number;
  invalidEntries: number;
  /** Earlier curve points dropped by the safety cap, if any. */
  truncatedPoints: number;
  /** One point per writing day, oldest first; cumulative values are
   * the true totals even when earlier points were truncated. */
  curve: HabitCurvePoint[];
  milestones: HabitMilestoneReached[];
  milestoneReached: number | null;
  nextMilestone: number | null;
  daysToNextMilestone: number | null;
  goal: HabitGoal | null;
  gaps: HabitGaps;
  windows: HabitWindow[];
  /** The 30 calendar days before the last-30 window, for plain counts. */
  previous30Days: { days: number; entries: number };
  /** Distinct writing days by weekday, index 0 = Sunday. */
  byWeekday: Array<{ weekday: number; label: string; days: number; share: number }>;
  /** Last 12 months incl. current, oldest first, with the cumulative
   * day count at each month's end. */
  months: Array<{ month: string; days: number; entries: number; cumulativeDays: number }>;
  /** Seasons with writing, most recent first. */
  seasons: SeasonProgress[];
  /**
   * Every named practice in attributable writing up to today, most
   * days first — computed regardless of the practice filter, so a
   * picker can list them all; the totals above follow the filter.
   */
  practices: HabitPracticeSummary[];
  /** Plain descriptive sentences. No loss framing, no verdicts. */
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface HabitDepthOptions {
  today?: string;
  timeZone?: string;
  /** Count only entries the writer attributed to this practice. */
  practice?: string;
  /** Writer-set cumulative day goal (no deadline). Invalid = none. */
  goalDays?: number;
  /** Quiet days a return must clear to be listed. Default 7, 1–366. */
  returnAfterQuietDays?: number;
  /** Safety cap on shown curve points (most recent kept). Default 1000. */
  maxPoints?: number;
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const SEASON_ORDER: Record<string, number> = { spring: 0, summer: 1, autumn: 2, winter: 3 };

// ---------------------------------------------------------------------------
// the depth view
// ---------------------------------------------------------------------------

/**
 * Build the cumulative-days habit view over all writing up to today
 * (there is deliberately no date-range option: a cumulative total
 * that could be windowed would not be cumulative). Future-dated and
 * unusable entries are excluded and counted. With `practice`, only
 * entries the writer attributed to that practice count toward the
 * totals; private entries cannot be attributed and are stated as
 * such. Nothing in the result can decrease as time passes or as
 * entries are added — quiet stretches only ever flatten the curve.
 */
export function habitDepth(
  entries: readonly HabitEntry[],
  options: HabitDepthOptions = {},
): HabitDepth {
  const today =
    options.today && isDateKey(options.today) ? options.today : todayKey(options.timeZone);
  const returnAfterQuietDays = clampInt(
    options.returnAfterQuietDays,
    HABIT_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    1,
    366,
  );
  const maxPoints = clampInt(options.maxPoints, HABIT_DEPTH_DEFAULT_MAX_POINTS, 1, 10_000);
  const practiceRequested =
    typeof options.practice === "string" && options.practice.trim() !== "";
  const practice = practiceRequested ? normalizeMoodLabel(options.practice as string) : null;
  const practiceUnreadable = practiceRequested && practice === null;

  interface Past {
    key: string;
    practiceLabel: string | null;
    isPrivate: boolean;
  }
  const past: Past[] = [];
  let futureExcluded = 0;
  let invalidEntries = 0;
  for (const entry of entries) {
    if (!Number.isFinite(entry.createdAt) || Math.abs(entry.createdAt) > 8.64e15) {
      invalidEntries++;
      continue;
    }
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key > today) {
      futureExcluded++;
      continue;
    }
    past.push({
      key,
      practiceLabel: extractPracticeLabel(entry),
      isPrivate: isPrivateForAnalytics(entry),
    });
  }

  // Practice breakdown over all attributable writing, filter or not.
  const practiceMap = new Map<string, { days: Set<string>; entries: number }>();
  let privateUnattributed = 0;
  let untaggedEntries = 0;
  for (const item of past) {
    if (item.isPrivate) {
      privateUnattributed++;
      continue;
    }
    if (!item.practiceLabel) {
      untaggedEntries++;
      continue;
    }
    let bucket = practiceMap.get(item.practiceLabel);
    if (!bucket) {
      bucket = { days: new Set(), entries: 0 };
      practiceMap.set(item.practiceLabel, bucket);
    }
    bucket.days.add(item.key);
    bucket.entries++;
  }
  const practices: HabitPracticeSummary[] = [...practiceMap.entries()]
    .map(([label, bucket]) => {
      const days = [...bucket.days].sort();
      return {
        practice: label,
        days: days.length,
        entries: bucket.entries,
        firstDay: days[0],
        lastDay: days[days.length - 1],
      };
    })
    .sort(
      (a, b) =>
        b.days - a.days || b.entries - a.entries || a.practice.localeCompare(b.practice),
    );

  // The counted set follows the filter. Unfiltered, private entries
  // count by existence; filtered, they cannot be attributed.
  const counted = practice
    ? past.filter((item) => item.practiceLabel === practice)
    : past;
  const entriesOutsidePractice = practice ? past.length - counted.length : 0;
  const privateEntriesCounted = counted.filter((item) => item.isPrivate).length;

  const entriesByDay = new Map<string, number>();
  for (const item of counted) {
    entriesByDay.set(item.key, (entriesByDay.get(item.key) ?? 0) + 1);
  }
  const days = [...entriesByDay.keys()].sort();
  const totalDays = days.length;
  const totalEntries = counted.length;
  const firstDay = days[0] ?? null;
  const lastDay = days[days.length - 1] ?? null;
  const spanDays = firstDay && lastDay ? daysBetween(firstDay, lastDay) : null;
  const calendarDaysSinceFirst = firstDay ? daysBetween(firstDay, today) + 1 : null;
  const shareOfDaysWritten =
    calendarDaysSinceFirst && calendarDaysSinceFirst > 0
      ? round4(totalDays / calendarDaysSinceFirst)
      : null;
  const writingDaysPer30Days =
    calendarDaysSinceFirst && calendarDaysSinceFirst > 0
      ? round2((totalDays / calendarDaysSinceFirst) * 30)
      : null;

  // Cumulative curve; truncation drops display points, never totals.
  const fullCurve: HabitCurvePoint[] = [];
  let cumulativeEntries = 0;
  days.forEach((key, index) => {
    const dayEntries = entriesByDay.get(key) ?? 0;
    cumulativeEntries += dayEntries;
    fullCurve.push({
      dateKey: key,
      entries: dayEntries,
      cumulativeDays: index + 1,
      cumulativeEntries,
    });
  });
  const truncatedPoints = Math.max(0, fullCurve.length - maxPoints);
  const curve = truncatedPoints > 0 ? fullCurve.slice(truncatedPoints) : fullCurve;

  const milestones: HabitMilestoneReached[] = CUMULATIVE_MILESTONES.filter(
    (milestone) => milestone <= totalDays,
  ).map((milestone) => ({ milestone, dateReached: days[milestone - 1] }));
  const milestoneStatus = cumulativeMilestoneStatus(totalDays);

  let goal: HabitGoal | null = null;
  if (
    options.goalDays !== undefined &&
    Number.isFinite(options.goalDays) &&
    Math.trunc(options.goalDays) >= 1
  ) {
    const goalDays = Math.min(100_000, Math.trunc(options.goalDays));
    goal = {
      goalDays,
      daysCounted: totalDays,
      remainingDays: Math.max(0, goalDays - totalDays),
      reached: totalDays >= goalDays,
      reachedOn: totalDays >= goalDays ? days[goalDays - 1] : null,
    };
  }

  // Quiet stretches and returns between consecutive writing days.
  const gapLengths: number[] = [];
  const returns: HabitReturn[] = [];
  let nextDay = 0;
  let quiet1To6 = 0;
  let quiet7To29 = 0;
  let quiet30Plus = 0;
  let longestQuiet: HabitQuietStretch | null = null;
  for (let i = 1; i < days.length; i++) {
    const gap = daysBetween(days[i - 1], days[i]);
    const quietDays = gap - 1;
    gapLengths.push(gap);
    if (quietDays === 0) nextDay++;
    else if (quietDays <= 6) quiet1To6++;
    else if (quietDays <= 29) quiet7To29++;
    else quiet30Plus++;
    if (quietDays > 0 && (!longestQuiet || quietDays > longestQuiet.quietDays)) {
      longestQuiet = { after: days[i - 1], returnedOn: days[i], quietDays };
    }
    if (quietDays >= returnAfterQuietDays) {
      returns.push({ returnedOn: days[i], after: days[i - 1], quietDays });
    }
  }
  const sortedGaps = [...gapLengths].sort((a, b) => a - b);
  const medianGapDays =
    sortedGaps.length === 0
      ? null
      : sortedGaps.length % 2 === 1
        ? sortedGaps[(sortedGaps.length - 1) / 2]
        : (sortedGaps[sortedGaps.length / 2 - 1] + sortedGaps[sortedGaps.length / 2]) / 2;
  const meanGapDays =
    gapLengths.length === 0
      ? null
      : round2(gapLengths.reduce((sum, gap) => sum + gap, 0) / gapLengths.length);
  const gaps: HabitGaps = {
    betweenWritingDays: gapLengths.length,
    nextDay,
    quiet1To6,
    quiet7To29,
    quiet30Plus,
    medianGapDays,
    meanGapDays,
    longestQuiet,
    returnAfterQuietDays,
    returns,
    daysSinceLastWritten: lastDay ? daysBetween(lastDay, today) : null,
  };

  // Recent windows: plain counts of days/entries, nothing at stake.
  const windowOf = (span: number): { days: number; entries: number } => {
    const start = addDays(today, -(span - 1));
    let windowDays = 0;
    let windowEntries = 0;
    for (const key of days) {
      if (key >= start) {
        windowDays++;
        windowEntries += entriesByDay.get(key) ?? 0;
      }
    }
    return { days: windowDays, entries: windowEntries };
  };
  const windows: HabitWindow[] = [
    { key: "last-7-days", label: "Last 7 days", ...windowOf(7) },
    { key: "last-30-days", label: "Last 30 days", ...windowOf(30) },
    { key: "last-90-days", label: "Last 90 days", ...windowOf(90) },
    { key: "last-365-days", label: "Last 365 days", ...windowOf(365) },
  ];
  const previous30Days = (() => {
    const start = addDays(today, -59);
    const end = addDays(today, -30);
    let windowDays = 0;
    let windowEntries = 0;
    for (const key of days) {
      if (key >= start && key <= end) {
        windowDays++;
        windowEntries += entriesByDay.get(key) ?? 0;
      }
    }
    return { days: windowDays, entries: windowEntries };
  })();

  const weekdayDays = [0, 0, 0, 0, 0, 0, 0];
  for (const key of days) {
    const [y, m, d] = key.split("-").map(Number);
    weekdayDays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]++;
  }
  const byWeekday = weekdayDays.map((count, weekday) => ({
    weekday,
    label: WEEKDAY_LABELS[weekday],
    days: count,
    share: totalDays > 0 ? round4(count / totalDays) : 0,
  }));

  const months: HabitDepth["months"] = [];
  const [todayYear, todayMonth] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  for (let back = 11; back >= 0; back--) {
    const dt = new Date(Date.UTC(todayYear, todayMonth - 1 - back, 1));
    const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    const monthDays = days.filter((key) => key.slice(0, 7) === monthKey);
    months.push({
      month: monthKey,
      days: monthDays.length,
      entries: monthDays.reduce((sum, key) => sum + (entriesByDay.get(key) ?? 0), 0),
      // Cumulative at month end: every writing day up to that month.
      cumulativeDays: days.filter((key) => key.slice(0, 7) <= monthKey).length,
    });
  }

  const seasonMap = new Map<string, SeasonProgress & { seasonDays: Set<string> }>();
  for (const item of counted) {
    const season = seasonOf(item.key);
    let bucket = seasonMap.get(season.key);
    if (!bucket) {
      bucket = { ...season, daysWritten: 0, entries: 0, seasonDays: new Set() };
      seasonMap.set(season.key, bucket);
    }
    bucket.entries++;
    bucket.seasonDays.add(item.key);
  }
  const seasons = [...seasonMap.values()]
    .map(({ seasonDays, ...rest }) => ({ ...rest, daysWritten: seasonDays.size }))
    .sort((a, b) => {
      const order = (key: string) =>
        Number(key.slice(0, 4)) * 4 + (SEASON_ORDER[key.slice(5)] ?? 0);
      return order(b.key) - order(a.key);
    });

  // Observations: descriptive, sample-size gated, no loss framing.
  const scope = practice ? ` of “${practice}”` : "";
  const observations: string[] = [];
  if (totalDays === 0) {
    observations.push(
      practice
        ? `No writing days${scope} counted yet. The first attributed entry starts the count, whenever it comes.`
        : "No writing days counted yet. The first entry starts the count, whenever it comes.",
    );
  } else {
    observations.push(
      `${totalDays} cumulative writing ${plural(totalDays, "day", "days")}${scope} so far` +
        (firstDay && lastDay && firstDay !== lastDay
          ? `, from ${firstDay} to ${lastDay}.`
          : `, on ${firstDay}.`) +
        " Every day written stays counted; quiet stretches change nothing already counted.",
    );
    const latestMilestone = milestones[milestones.length - 1];
    if (latestMilestone && latestMilestone.milestone >= 7) {
      observations.push(
        `The ${latestMilestone.milestone}-day cumulative milestone was reached on ${latestMilestone.dateReached}. It stays reached.`,
      );
    }
    if (milestoneStatus.nextMilestone !== null && totalDays >= 3) {
      observations.push(
        `Next cumulative milestone: ${milestoneStatus.nextMilestone} days, ${milestoneStatus.daysToNextMilestone} writing ${plural(milestoneStatus.daysToNextMilestone ?? 0, "day", "days")} to add — whenever those days come, at whatever pace.`,
      );
    }
    if (returns.length > 0) {
      const latest = returns[returns.length - 1];
      observations.push(
        `Coming back counts here: ${returns.length} ${plural(returns.length, "return", "returns")} after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently on ${latest.returnedOn} after ${latest.quietDays} quiet ${plural(latest.quietDays, "day", "days")}. The days before the quiet stretch were counted the whole time.`,
      );
    }
    if (longestQuiet && longestQuiet.quietDays >= 30) {
      observations.push(
        `The longest quiet stretch ran ${longestQuiet.quietDays} days, from after ${longestQuiet.after} until writing resumed on ${longestQuiet.returnedOn}. The cumulative total simply waited.`,
      );
    }
    if (totalDays >= 14) {
      const top = [...byWeekday].sort((a, b) => b.days - a.days)[0];
      const uniqueTop = byWeekday.filter((d) => d.days === top.days).length === 1;
      if (uniqueTop && top.days > 0) {
        observations.push(
          `Most writing days fall on ${top.label}s: ${top.days} of ${totalDays}. That is the shape of the days so far, not a schedule to keep.`,
        );
      }
    }
    if (totalDays >= 10) {
      const last30 = windows[1];
      observations.push(
        `In the last 30 days: ${last30.days} writing ${plural(last30.days, "day", "days")}; in the 30 days before that: ${previous30Days.days}. Both are plain counts — the cumulative total only grows.`,
      );
    }
    if (goal) {
      observations.push(
        goal.reached
          ? `Your cumulative goal of ${goal.goalDays} writing days was reached on ${goal.reachedOn}. Days since then keep adding.`
          : `Your cumulative goal is ${goal.goalDays} writing days; ${goal.daysCounted} counted, ${goal.remainingDays} to add. There is no date attached to it.`,
      );
    }
    if (!practice && practices.length >= 2) {
      const top = practices[0];
      observations.push(
        `Most-attributed practice: “${top.practice}”, on ${top.days} of the days that name a practice, across ${practices.length} named practices.`,
      );
    }
    if (gaps.daysSinceLastWritten !== null && gaps.daysSinceLastWritten >= 14) {
      observations.push(
        `The most recent writing day was ${lastDay}, ${gaps.daysSinceLastWritten} days ago. The ${totalDays} ${plural(totalDays, "day", "days")} already written stay counted whenever the next one comes.`,
      );
    }
  }

  const labelParts = [
    "Cumulative writing days only: entry titles and body text are never read for this view.",
  ];
  if (practiceUnreadable) {
    labelParts.push("The practice name given could not be read, so all writing is counted.");
  } else if (practice) {
    labelParts.push(
      `Totals cover entries attributed to “${practice}” only; the practice list covers all attributable writing.`,
    );
  }
  if (privateUnattributed > 0) {
    labelParts.push(
      practice
        ? `${privateUnattributed} private ${plural(privateUnattributed, "entry is", "entries are")} not attributed to any practice, because private tags are never read, so ${plural(privateUnattributed, "it is", "they are")} outside these totals.`
        : `${privateUnattributed} private ${plural(privateUnattributed, "entry is", "entries are")} counted as writing days by existence, but their tags are never read, so they name no practice here.`,
    );
  }
  if (futureExcluded > 0) {
    labelParts.push(
      `${futureExcluded} future-dated ${plural(futureExcluded, "entry is", "entries are")} not included yet; those days will add when they arrive.`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${plural(invalidEntries, "entry has", "entries have")} no usable date and ${plural(invalidEntries, "is", "are")} not included.`,
    );
  }
  if (truncatedPoints > 0) {
    labelParts.push(
      `The curve shows the most recent ${curve.length} writing days; ${truncatedPoints} earlier ${plural(truncatedPoints, "day is", "days are")} folded into the cumulative values.`,
    );
  }

  return {
    today,
    practice,
    totalDays,
    totalEntries,
    firstDay,
    lastDay,
    spanDays,
    calendarDaysSinceFirst,
    shareOfDaysWritten,
    writingDaysPer30Days,
    privateEntriesCounted,
    privateUnattributed,
    untaggedEntries,
    entriesOutsidePractice,
    futureExcluded,
    invalidEntries,
    truncatedPoints,
    curve,
    milestones,
    milestoneReached: milestoneStatus.milestoneReached,
    nextMilestone: milestoneStatus.nextMilestone,
    daysToNextMilestone: milestoneStatus.daysToNextMilestone,
    goal,
    gaps,
    windows,
    previous30Days,
    byWeekday,
    months,
    seasons,
    practices,
    observations,
    label: labelParts.join(" "),
    disclaimer: HABIT_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data (UI-agnostic coordinates)
// ---------------------------------------------------------------------------

export interface HabitDepthChart {
  /** First writing day / today, or null when there are no days. */
  start: string | null;
  end: string | null;
  /** Top of the y scale: totalDays, or the goal when it is ahead. */
  yMax: number;
  /**
   * Shown curve points positioned for plotting: x is 0–1 across
   * firstDay→today (so a quiet stretch shows as a plateau running
   * to today, never a drop), y is cumulativeDays / yMax.
   */
  points: Array<{ dateKey: string; x: number; y: number; cumulativeDays: number }>;
  milestones: Array<{ milestone: number; dateReached: string; x: number; y: number }>;
  /** y of the writer's cumulative goal, or null when no goal is set. */
  goalY: number | null;
}

export function habitDepthChart(depth: HabitDepth): HabitDepthChart {
  if (depth.totalDays === 0 || !depth.firstDay) {
    return { start: null, end: null, yMax: 0, points: [], milestones: [], goalY: null };
  }
  const start = depth.firstDay;
  const end = depth.today;
  const span = daysBetween(start, end);
  const yMax = Math.max(depth.totalDays, depth.goal?.goalDays ?? 0);
  const xOf = (key: string): number =>
    span === 0 ? 1 : round4(daysBetween(start, key) / span);
  const yOf = (cumulative: number): number => (yMax === 0 ? 0 : round4(cumulative / yMax));
  return {
    start,
    end,
    yMax,
    points: depth.curve.map((point) => ({
      dateKey: point.dateKey,
      x: xOf(point.dateKey),
      y: yOf(point.cumulativeDays),
      cumulativeDays: point.cumulativeDays,
    })),
    milestones: depth.milestones.map((entry) => ({
      milestone: entry.milestone,
      dateReached: entry.dateReached,
      x: xOf(entry.dateReached),
      y: yOf(entry.milestone),
    })),
    goalY: depth.goal ? yOf(depth.goal.goalDays) : null,
  };
}

// ---------------------------------------------------------------------------
// plain text
// ---------------------------------------------------------------------------

/**
 * Plain-text scaffold of the habit view for export or pasting into a
 * reflection entry: disclaimer first, then the cumulative headline,
 * milestones, returns, and windows. Entry titles and body text
 * never appear here.
 */
export function habitDepthText(depth: HabitDepth): string {
  const scope = depth.practice ? ` — ${depth.practice}` : "";
  const lines: string[] = [
    `Writing habit, cumulative days${scope}`,
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.totalDays === 0) {
    lines.push("No writing days counted yet. The first entry starts the count.");
  } else {
    lines.push(
      `${depth.totalDays} cumulative writing ${plural(depth.totalDays, "day", "days")} across ${depth.totalEntries} ${plural(depth.totalEntries, "entry", "entries")}, ${depth.firstDay} to ${depth.lastDay}.`,
    );
    if (depth.milestones.length > 0) {
      lines.push(
        `Milestones reached: ${depth.milestones
          .map((m) => `${m.milestone} days on ${m.dateReached}`)
          .join("; ")}.`,
      );
    }
    if (depth.nextMilestone !== null) {
      lines.push(
        `Next cumulative milestone: ${depth.nextMilestone} days (${depth.daysToNextMilestone} writing ${plural(depth.daysToNextMilestone ?? 0, "day", "days")} to add, whenever they come).`,
      );
    }
    if (depth.goal) {
      lines.push(
        depth.goal.reached
          ? `Cumulative goal of ${depth.goal.goalDays} days reached on ${depth.goal.reachedOn}.`
          : `Cumulative goal: ${depth.goal.goalDays} days; ${depth.goal.daysCounted} counted, ${depth.goal.remainingDays} to add, no date attached.`,
      );
    }
    if (depth.gaps.returns.length > 0) {
      lines.push(
        `Returns after at least ${depth.gaps.returnAfterQuietDays} quiet days: ${depth.gaps.returns.length} (most recent ${depth.gaps.returns[depth.gaps.returns.length - 1].returnedOn}).`,
      );
    }
    lines.push(
      `Recent windows: ${depth.windows
        .map((w) => `${w.label.toLowerCase()} ${w.days} ${plural(w.days, "day", "days")}`)
        .join(", ")}.`,
    );
    if (depth.practices.length > 0) {
      lines.push(
        `Named practices: ${depth.practices
          .map((p) => `${p.practice} ${p.days} ${plural(p.days, "day", "days")}`)
          .join(", ")}.`,
      );
    }
  }
  if (depth.observations.length > 0) {
    lines.push("", ...depth.observations.map((o) => `- ${o}`));
  }
  return lines.join("\n");
}
