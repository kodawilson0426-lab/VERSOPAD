/*
 * VersoPad energy journal depth (wave 23, lane 4) — pure functions, no I/O.
 *
 * The distribution-and-clock companion to the two earlier energy
 * views: journalDepth2's moodEnergyTrends buckets the writer's marks
 * into weeks/months, and moodArc lays them out as one ordered
 * sequence. This module instead asks how the writer's own energy
 * marks are spread and when they were written: the shape of the 1–5
 * distribution (median, quartiles, exact values, numeric bands), the
 * life of the writer's own energy words, day-level summaries and
 * within-day ranges, the local hour / daypart / weekday the marks
 * were written at, recent windows against the windows before them,
 * and which writer-tagged mood words and method ids happen to sit on
 * the same entries.
 *
 * Self-report only, descriptive only:
 * - An energy value exists here only when the writer explicitly
 *   tagged it (an `energy` field, or an `energy:` tag), read through
 *   extractWriterMoodEnergy. Entry titles and body text are NEVER
 *   read: no sentiment inference, no diagnosis, no health
 *   interpretation, no advice, and no claim about why a mark is what
 *   it is. Energy words are never converted to numbers, and mood
 *   words are never mapped to numbers; only the writer's own 1–5
 *   marks are described numerically, in the writer's own scale
 *   ("higher/lower number", never a verdict on the day).
 * - Clock facts are clock facts: an hour or daypart says when an
 *   entry was written, in the stated time zone. It says nothing
 *   about sleep, routine, or how the writer felt at other hours,
 *   and hours with no marks are reported as hours with no marks.
 * - Untagged entries are reported as untagged. They say nothing
 *   either way, and a gap means only that no tagged entry falls
 *   there. There is no target mark, no schedule, and nothing to
 *   keep up: windows are plain counts and averages of marks the
 *   writer chose to leave.
 * - Private means private: a private or locked entry contributes an
 *   existence count only; its marks, tags, title, and words are
 *   never read, and the exclusion is stated in the label.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of marks is described as a handful of marks, not
 *   dressed up as a pattern.
 */

import {
  addDays,
  dateKey,
  daysBetween,
  isDateKey,
  isPrivateForAnalytics,
  todayKey,
} from "./journal";
import {
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
  type LabelCount,
} from "./journalDepth2";

export const ENERGY_JOURNAL_DISCLAIMER =
  "This view only arranges energy marks you tagged yourself — your own words and " +
  "your own 1–5 numbers. It does not read your entries, infer feelings, diagnose " +
  "anything, or interpret your health.";

/** Default safety cap on shown day summaries; most recent days kept. */
export const ENERGY_JOURNAL_DEFAULT_MAX_DAYS = 1000;
/** Default safety cap on shown energy-word traces; most-used kept. */
export const ENERGY_JOURNAL_DEFAULT_MAX_WORDS = 24;
/** Marks a group needs before an observation describes its average. */
export const ENERGY_JOURNAL_MIN_GROUP_SAMPLE = 3;

// ---------------------------------------------------------------------------
// input contract
// ---------------------------------------------------------------------------

/**
 * An entry as energy depth reads it: the depth-2 contract unchanged.
 * Energy is the writer's `energy` field or an `energy:` tag, either
 * the writer's own word or the writer's own 1–5 mark. Mood words and
 * the method id are read only as co-tags on the same entry.
 */
export type EnergyJournalEntry = JournalDepth2Entry;

export interface EnergyMark {
  /** The writer's energy word, or null. Never converted to a number. */
  label: string | null;
  /** The writer's own 1–5 energy mark, or null. */
  rating: number | null;
  /** Writer-tagged mood words on the same entry, in tagged order. */
  moods: string[];
  /** Writer-named method id on the same entry, or null. */
  methodId: string | null;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Energy tags/fields that could not be used, stated honestly. */
  invalidEnergyTags: string[];
  /** Extra valid energy marks beyond the first (first one wins). */
  extraEnergyTags: string[];
}

/**
 * Read the writer's explicit energy mark off one entry, with the
 * mood words and method id that share the entry. Only the `energy` /
 * `mood` / `methodId` fields and `energy:` / `mood:` / `method:`
 * tags are consulted — title and body text are never scanned, so an
 * entry describing a tiring day but carrying no tag reads as
 * untagged. Private/locked entries return empty with
 * `withheldPrivate: true`, even if fields or tags are passed.
 */
export function extractEnergyMark(entry: EnergyJournalEntry): EnergyMark {
  if (isPrivateForAnalytics(entry)) {
    return {
      label: null,
      rating: null,
      moods: [],
      methodId: null,
      withheldPrivate: true,
      invalidEnergyTags: [],
      extraEnergyTags: [],
    };
  }
  const marks = extractWriterMoodEnergy(entry);
  let methodId =
    typeof entry.methodId === "string" ? normalizeMoodLabel(entry.methodId) : null;
  if (!methodId) {
    for (const rawTag of entry.tags ?? []) {
      if (typeof rawTag !== "string") continue;
      const match = /^method\s*[:=]\s*(.*)$/i.exec(rawTag.trim().replace(/^#+/, ""));
      if (match) {
        methodId = normalizeMoodLabel(match[1]);
        if (methodId) break;
      }
    }
  }
  return {
    label: marks.energyLabel,
    rating: marks.energyRating,
    moods: marks.moods,
    methodId,
    withheldPrivate: false,
    invalidEnergyTags: marks.invalidTags.filter((source) =>
      /^energy\b/i.test(source),
    ),
    extraEnergyTags: marks.extraEnergyTags,
  };
}

// ---------------------------------------------------------------------------
// clock facts: local hour and dayparts (when entries were written)
// ---------------------------------------------------------------------------

export type EnergyDaypart = "overnight" | "morning" | "afternoon" | "evening";

export interface EnergyDaypartBand {
  id: EnergyDaypart;
  label: string;
  /** First local hour in the band, inclusive. */
  fromHour: number;
  /** Last local hour in the band, inclusive. */
  toHour: number;
}

/**
 * Clock bands, stated plainly so the grouping is never a mystery:
 * overnight 00–05, morning 06–11, afternoon 12–17, evening 18–23.
 * A band names when entries were written, nothing else.
 */
export const ENERGY_DAYPARTS: readonly EnergyDaypartBand[] = Object.freeze([
  { id: "overnight", label: "Overnight (00:00–05:59)", fromHour: 0, toHour: 5 },
  { id: "morning", label: "Morning (06:00–11:59)", fromHour: 6, toHour: 11 },
  { id: "afternoon", label: "Afternoon (12:00–17:59)", fromHour: 12, toHour: 17 },
  { id: "evening", label: "Evening (18:00–23:59)", fromHour: 18, toHour: 23 },
]);

/** Daypart for a local hour 0–23, or null for anything else. */
export function energyDaypartForHour(hour: number): EnergyDaypart | null {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  for (const band of ENERGY_DAYPARTS) {
    if (hour >= band.fromHour && hour <= band.toHour) return band.id;
  }
  return null;
}

/**
 * Local hour (0–23) of a timestamp in `timeZone`, or null when the
 * timestamp is unusable. Throws RangeError for an unknown zone, the
 * same contract as journal.ts's dateKey.
 */
export function energyLocalHour(timestamp: number, timeZone?: string): number | null {
  if (!Number.isFinite(timestamp) || Math.abs(timestamp) > 8.64e15) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "NaN");
  return Number.isFinite(hour) ? hour % 24 : null;
}

// ---------------------------------------------------------------------------
// the writer's 1–5 scale: bands and distribution statistics
// ---------------------------------------------------------------------------

export interface EnergyRatingBand {
  id: string;
  label: string;
  /** Lower bound, inclusive. */
  from: number;
  /** Upper bound; exclusive except for the top band, which ends at 5. */
  to: number;
}

/**
 * Numeric bands across the writer's scale. The labels are numbers,
 * not adjectives: a band says where marks fall on the scale the
 * writer chose, not what those marks mean.
 */
export const ENERGY_RATING_BANDS: readonly EnergyRatingBand[] = Object.freeze([
  { id: "1-to-under-2", label: "1 to under 2", from: 1, to: 2 },
  { id: "2-to-under-3", label: "2 to under 3", from: 2, to: 3 },
  { id: "3-to-under-4", label: "3 to under 4", from: 3, to: 4 },
  { id: "4-to-under-5", label: "4 to under 5", from: 4, to: 5 },
  { id: "5", label: "5", from: 5, to: 5 },
]);

/** Band for a 1–5 mark, or null outside the writer's scale. */
export function energyRatingBandFor(rating: number): EnergyRatingBand | null {
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  if (rating === 5) return ENERGY_RATING_BANDS[ENERGY_RATING_BANDS.length - 1];
  return (
    ENERGY_RATING_BANDS.find((band) => rating >= band.from && rating < band.to) ??
    null
  );
}

export interface EnergyRatingStats {
  count: number;
  mean: number;
  median: number;
  /** First / third quartile (linear interpolation, the common type-7 rule). */
  q1: number;
  q3: number;
  /** q3 − q1: the span of the middle half of the marks. */
  interquartileRange: number;
  min: number;
  max: number;
  /** max − min. */
  range: number;
  /** Most-used exact mark (smallest on a tie) and how often it appears. */
  mode: number;
  modeCount: number;
  /** Distinct exact values the writer used. */
  distinctValues: number;
  /** Population standard deviation of the marks as left. */
  stdDev: number;
}

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 1) return sorted[0];
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/**
 * Distribution statistics over the writer's own 1–5 marks, or null
 * when there are none. Values outside 1–5 and non-finite values are
 * ignored rather than clamped — a mark the writer did not leave on
 * this scale is not invented here. Descriptive arithmetic only.
 */
export function summarizeEnergyRatings(
  ratings: readonly number[],
): EnergyRatingStats | null {
  const values = ratings
    .filter((r) => Number.isFinite(r) && r >= 1 && r <= 5)
    .sort((a, b) => a - b);
  if (values.length === 0) return null;
  const count = values.length;
  const mean = values.reduce((sum, r) => sum + r, 0) / count;
  const variance =
    values.reduce((sum, r) => sum + (r - mean) * (r - mean), 0) / count;
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let mode = values[0];
  let modeCount = 0;
  for (const [value, valueCount] of [...counts.entries()].sort((a, b) => a[0] - b[0])) {
    if (valueCount > modeCount) {
      mode = value;
      modeCount = valueCount;
    }
  }
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  return {
    count,
    mean: round2(mean),
    median: round2(quantile(values, 0.5)),
    q1: round2(q1),
    q3: round2(q3),
    interquartileRange: round2(q3 - q1),
    min: values[0],
    max: values[count - 1],
    range: round2(values[count - 1] - values[0]),
    mode,
    modeCount,
    distinctValues: counts.size,
    stdDev: round2(Math.sqrt(variance)),
  };
}

// ---------------------------------------------------------------------------
// reflection prompts (original, optional, never scored)
// ---------------------------------------------------------------------------

export interface EnergyJournalPrompt {
  id: string;
  text: string;
}

/**
 * Optional prompts about noticing one's own marks. They ask for
 * description, never for a different mark: there is no right answer
 * and nothing here is scored or compared.
 */
export const ENERGY_JOURNAL_PROMPTS: readonly EnergyJournalPrompt[] = Object.freeze([
  {
    id: "energy-word-meaning",
    text: "Pick one energy word you have tagged before. What does that word mean in your own scale — what does a day carrying it actually look like?",
  },
  {
    id: "energy-mark-moment",
    text: "Write about the moment you chose today's energy mark. What were you noticing when you picked that word or number?",
  },
  {
    id: "energy-two-marks",
    text: "If you marked energy twice today, describe what sat between the two marks — the hours, the places, the work — without needing either mark to change.",
  },
  {
    id: "energy-clock",
    text: "Look at the hours your energy marks were written. Is there a time of day you tend to check in with yourself, and what is that check-in like?",
  },
  {
    id: "energy-scale-anchors",
    text: "Describe what a 1 and a 5 mean on your own scale, in concrete detail, so future-you can read old marks the way present-you meant them.",
  },
  {
    id: "energy-quiet-stretch",
    text: "Think of a stretch with no energy marks at all. What was filling those days? Untagged days are part of the record too.",
  },
  {
    id: "energy-word-return",
    text: "Choose an energy word that came back after a long absence. What did you recognize when you reached for that word again?",
  },
  {
    id: "energy-alongside",
    text: "Name one thing that often sits alongside your energy marks — a place, a task, a person, a kind of writing — and describe a recent time they shared a day.",
  },
]);

/**
 * The prompt for a date key, chosen deterministically from the date
 * alone (same date, same prompt; no streak, no sequence to keep).
 * Returns null for a malformed date key.
 */
export function energyJournalPromptForDate(key: string): EnergyJournalPrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return ENERGY_JOURNAL_PROMPTS[hash % ENERGY_JOURNAL_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// types
// ---------------------------------------------------------------------------

export interface EnergyDaySummary {
  dateKey: string;
  /** Energy-tagged entries written this day. */
  taggedEntries: number;
  ratingCount: number;
  labelCount: number;
  /** Mean / lowest / highest of the day's 1–5 marks, or null. */
  meanRating: number | null;
  minRating: number | null;
  maxRating: number | null;
  /** max − min within the day, or null under two rated marks. */
  ratingRange: number | null;
  /** First / last rated mark of the day in writing order, or null. */
  openingRating: number | null;
  closingRating: number | null;
  /** The writer's energy words this day, most-used first, then A–Z. */
  labels: LabelCount[];
}

/** The life of one of the writer's energy words across the range. */
export interface EnergyWordTrace {
  label: string;
  /** Label-tagged entries carrying this word. */
  count: number;
  /** count / label-tagged entries, 0–1, rounded to 4 places. */
  share: number;
  /** Distinct days carrying this word. */
  days: number;
  firstSeen: string;
  lastSeen: string;
  /** Longest run of consecutive label-tagged entries carrying it. */
  longestRunEntries: number;
  longestRunStart: string;
  longestRunEnd: string;
  /**
   * Times the word came back after at least one label-tagged entry
   * without it. A count of tagging, nothing more.
   */
  returns: number;
  /**
   * Largest calendar gap between two consecutive appearances, or
   * null when the word appears on fewer than two entries.
   */
  longestAbsenceDays: number | null;
  /** Mood words tagged on the same entries, most-used first, then A–Z. */
  moods: LabelCount[];
}

export interface EnergyClockRow {
  taggedEntries: number;
  ratingCount: number;
  labelCount: number;
  /** Mean of the 1–5 marks written in this row, or null when none. */
  meanRating: number | null;
  /** taggedEntries / all energy-tagged entries, 0–1, rounded to 4. */
  share: number;
}

export interface EnergyHourRow extends EnergyClockRow {
  hour: number;
  /** "00:00" … "23:00", the start of the local hour. */
  label: string;
}

export interface EnergyDaypartRow extends EnergyClockRow {
  id: EnergyDaypart;
  label: string;
  fromHour: number;
  toHour: number;
}

export interface EnergyWeekdayRow extends EnergyClockRow {
  weekday: number;
  label: string;
}

export interface EnergyWindow {
  key: "last-7-days" | "last-30-days" | "last-90-days";
  label: string;
  days: number;
  taggedEntries: number;
  ratingCount: number;
  meanRating: number | null;
  /** The same-length window immediately before this one. */
  previous: { taggedEntries: number; ratingCount: number; meanRating: number | null };
  /** meanRating − previous.meanRating, or null when either is empty. */
  meanDelta: number | null;
}

export interface EnergyStepSummary {
  /** Consecutive rated pairs in writing order. */
  steps: number;
  /** Pairs where the mark's number went up / down / stayed the same. */
  rises: number;
  falls: number;
  flats: number;
  /** Mean size of a step, ignoring direction, or null with no steps. */
  meanAbsDelta: number | null;
  largestStep: {
    fromDate: string;
    toDate: string;
    fromRating: number;
    toRating: number;
    delta: number;
    daysBetween: number;
  } | null;
  /** Step sizes: unchanged, up to 1, over 1 to 2, over 2. */
  sizeBands: { unchanged: number; upTo1: number; over1To2: number; over2: number };
}

export interface EnergyWithinDay {
  /** Days with at least two rated marks. */
  multiRatedDays: number;
  /** Mean within-day range across those days, or null when none. */
  meanRange: number | null;
  /** Widest within-day range (earliest day on a tie), or null. */
  widestDay: { dateKey: string; minRating: number; maxRating: number; range: number } | null;
  /** Multi-rated days whose range reached at least 2 scale points. */
  daysRangeAtLeast2: number;
}

export interface EnergyExtreme {
  rating: number;
  /** Rated entries carrying this exact mark. */
  count: number;
  firstDate: string;
  lastDate: string;
}

export interface EnergyMoodAssociation {
  mood: string;
  /** Rated entries also tagged with this mood word. */
  ratedEntries: number;
  /** Null when the mood word only ever sat on word-tagged entries. */
  meanRating: number | null;
  minRating: number | null;
  maxRating: number | null;
  /** Label-tagged entries also tagged with this mood word. */
  labelEntries: number;
}

export interface EnergyMethodAssociation {
  methodId: string;
  taggedEntries: number;
  ratingCount: number;
  meanRating: number | null;
  firstDay: string;
  lastDay: string;
}

export interface EnergyJournalDepth {
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  today: string;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose marks were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, marks unread. */
  privateExcluded: number;
  /** Entries dated after today, excluded from the range entirely. */
  futureExcluded: number;
  /** Entries with an unusable timestamp, excluded and counted. */
  invalidEntries: number;
  /** Counted entries with an energy word or a 1–5 mark. */
  energyTaggedEntries: number;
  ratingTaggedEntries: number;
  labelTaggedEntries: number;
  /** Counted entries with no energy mark. They say nothing either way. */
  energyUntaggedEntries: number;
  /** Of the untagged, those carrying a mood word but no energy mark. */
  moodOnlyEntries: number;
  invalidEnergyTagCount: number;
  extraEnergyTagCount: number;
  /** energyTaggedEntries / countedEntries, 0–1 rounded to 4, or null. */
  taggedShare: number | null;
  /** Distinct days with a counted entry / with an energy mark. */
  countedDays: number;
  taggedDays: number;
  /** taggedDays / countedDays, 0–1 rounded to 4, or null. */
  taggedDayShare: number | null;
  /** First / last energy-tagged day, or null when none. */
  firstTaggedDay: string | null;
  lastTaggedDay: string | null;
  /** lastTaggedDay − firstTaggedDay in calendar days, or null. */
  spanDays: number | null;
  /** Distribution of the writer's 1–5 marks, or null when none. */
  ratingStats: EnergyRatingStats | null;
  /** Exact mark values used, ascending, with counts and shares. */
  ratingValues: Array<{ rating: number; count: number; share: number }>;
  /** Every numeric band, empty bands included. */
  ratingBands: Array<{ id: string; label: string; count: number; share: number }>;
  /** Energy words used, most-used first, then A–Z (capped; see below). */
  wordTraces: EnergyWordTrace[];
  /** Distinct energy words in the range, before the cap. */
  vocabularySize: number;
  /** Word traces dropped by the cap, if any. */
  truncatedWords: number;
  /** Day summaries, oldest first (capped to the most recent days). */
  days: EnergyDaySummary[];
  /** Earlier day summaries dropped by the cap, if any. */
  truncatedDays: number;
  withinDay: EnergyWithinDay;
  steps: EnergyStepSummary;
  /** Lowest / highest exact mark and where it appears, or null. */
  lowestMark: EnergyExtreme | null;
  highestMark: EnergyExtreme | null;
  /** All 24 local hours, empty hours included. */
  byHour: EnergyHourRow[];
  /** The four clock bands, empty bands included. */
  byDaypart: EnergyDaypartRow[];
  /** Index 0 = Sunday. */
  byWeekday: EnergyWeekdayRow[];
  /** Last 12 calendar months ending at `to` (or today), oldest first. */
  months: Array<{
    month: string;
    taggedEntries: number;
    ratingCount: number;
    meanRating: number | null;
  }>;
  windows: EnergyWindow[];
  /** Mood words on rated/labelled entries, most rated first, then A–Z. */
  moodAssociations: EnergyMoodAssociation[];
  /** Method ids on energy-tagged entries, most-tagged first, then A–Z. */
  methodAssociations: EnergyMethodAssociation[];
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  /** Honest one-line label for the view. */
  label: string;
  disclaimer: string;
}

export interface EnergyJournalDepthOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  /** Safety cap on shown day summaries (most recent kept). Default 1000. */
  maxDays?: number;
  /** Safety cap on shown word traces (most-used kept). Default 24. */
  maxWords?: number;
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function labelCounts(counts: Map<string, number>, denominator: number): LabelCount[] {
  return [...counts.entries()]
    .map(([label, count]) => ({
      label,
      count,
      share: denominator > 0 ? round4(count / denominator) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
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

interface TaggedPoint {
  entryId: string;
  dateKey: string;
  createdAt: number;
  hour: number;
  label: string | null;
  rating: number | null;
  moods: string[];
  methodId: string | null;
}

function clockRow(
  points: readonly TaggedPoint[],
  totalTagged: number,
): EnergyClockRow {
  const ratings = points
    .map((p) => p.rating)
    .filter((r): r is number => r !== null);
  return {
    taggedEntries: points.length,
    ratingCount: ratings.length,
    labelCount: points.filter((p) => p.label !== null).length,
    meanRating:
      ratings.length > 0
        ? round2(ratings.reduce((sum, r) => sum + r, 0) / ratings.length)
        : null,
    share: totalTagged > 0 ? round4(points.length / totalTagged) : 0,
  };
}

// ---------------------------------------------------------------------------
// the depth view
// ---------------------------------------------------------------------------

/**
 * Build the energy depth view over the writer's own tagged marks.
 * Range defaults to the first-to-last energy-tagged day; `from`/`to`
 * (inclusive date keys) narrow or widen it. Future-dated entries are
 * excluded and counted; private entries are counted as written with
 * their marks unread. Aggregates always cover the whole range; only
 * the shown day summaries and word traces are capped (most recent /
 * most-used kept), and every cap is stated in the label.
 */
export function energyJournalDepth(
  entries: readonly EnergyJournalEntry[],
  options: EnergyJournalDepthOptions = {},
): EnergyJournalDepth {
  const today =
    options.today && isDateKey(options.today) ? options.today : todayKey(options.timeZone);
  const maxDays = clampInt(options.maxDays, ENERGY_JOURNAL_DEFAULT_MAX_DAYS, 1, 10_000);
  const maxWords = clampInt(options.maxWords, ENERGY_JOURNAL_DEFAULT_MAX_WORDS, 1, 500);
  const fromBound = options.from && isDateKey(options.from) ? options.from : null;
  const toBound = options.to && isDateKey(options.to) ? options.to : null;
  const inverted = fromBound !== null && toBound !== null && fromBound > toBound;

  let entriesInRange = 0;
  let countedEntries = 0;
  let privateExcluded = 0;
  let futureExcluded = 0;
  let invalidEntries = 0;
  let energyUntaggedEntries = 0;
  let moodOnlyEntries = 0;
  let invalidEnergyTagCount = 0;
  let extraEnergyTagCount = 0;
  const countedDaySet = new Set<string>();
  const points: TaggedPoint[] = [];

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
    if (inverted) continue;
    if (fromBound && key < fromBound) continue;
    if (toBound && key > toBound) continue;
    entriesInRange++;
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    countedEntries++;
    countedDaySet.add(key);
    const mark = extractEnergyMark(entry);
    invalidEnergyTagCount += mark.invalidEnergyTags.length;
    extraEnergyTagCount += mark.extraEnergyTags.length;
    if (mark.label === null && mark.rating === null) {
      energyUntaggedEntries++;
      if (mark.moods.length > 0) moodOnlyEntries++;
      continue;
    }
    points.push({
      entryId: entry.id,
      dateKey: key,
      createdAt: entry.createdAt,
      hour: energyLocalHour(entry.createdAt, options.timeZone) ?? 0,
      label: mark.label,
      rating: mark.rating,
      moods: mark.moods,
      methodId: mark.methodId,
    });
  }

  points.sort(
    (a, b) =>
      a.createdAt - b.createdAt ||
      (a.entryId < b.entryId ? -1 : a.entryId > b.entryId ? 1 : 0),
  );

  const rated = points.filter(
    (p): p is TaggedPoint & { rating: number } => p.rating !== null,
  );
  const labelled = points.filter(
    (p): p is TaggedPoint & { label: string } => p.label !== null,
  );
  const taggedDaySet = new Set(points.map((p) => p.dateKey));
  const firstTaggedDay = points[0]?.dateKey ?? null;
  const lastTaggedDay = points[points.length - 1]?.dateKey ?? null;
  const spanDays =
    firstTaggedDay && lastTaggedDay ? daysBetween(firstTaggedDay, lastTaggedDay) : null;

  let from: string | null = null;
  let to: string | null = null;
  if (!inverted && (points.length > 0 || (fromBound && toBound))) {
    from = fromBound ?? firstTaggedDay;
    to = toBound ?? lastTaggedDay;
    if (to !== null && to > today) to = today;
    if (from !== null && to !== null && from > to) {
      from = null;
      to = null;
    }
  }

  // Distribution of the writer's numeric marks.
  const ratingStats = summarizeEnergyRatings(rated.map((p) => p.rating));
  const valueCounts = new Map<number, number>();
  for (const p of rated) valueCounts.set(p.rating, (valueCounts.get(p.rating) ?? 0) + 1);
  const ratingValues = [...valueCounts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rating, count]) => ({
      rating,
      count,
      share: rated.length > 0 ? round4(count / rated.length) : 0,
    }));
  const ratingBands = ENERGY_RATING_BANDS.map((band) => {
    const count = rated.filter(
      (p) => energyRatingBandFor(p.rating)?.id === band.id,
    ).length;
    return {
      id: band.id,
      label: band.label,
      count,
      share: rated.length > 0 ? round4(count / rated.length) : 0,
    };
  });

  const extremeOf = (rating: number): EnergyExtreme => {
    const hits = rated.filter((p) => p.rating === rating);
    return {
      rating,
      count: hits.length,
      firstDate: hits[0].dateKey,
      lastDate: hits[hits.length - 1].dateKey,
    };
  };
  const lowestMark = ratingStats ? extremeOf(ratingStats.min) : null;
  const highestMark = ratingStats ? extremeOf(ratingStats.max) : null;

  // Energy-word traces.
  const allTraces: EnergyWordTrace[] = [];
  {
    const labels = [...new Set(labelled.map((p) => p.label))];
    for (const label of labels) {
      const appearances = labelled
        .map((p, index) => ({ point: p, index }))
        .filter(({ point }) => point.label === label);
      let longestRunEntries = 1;
      let longestRunStart = appearances[0].point.dateKey;
      let longestRunEnd = appearances[0].point.dateKey;
      let returns = 0;
      let longestAbsenceDays: number | null = null;
      let runLength = 1;
      let runStart = appearances[0];
      for (let i = 1; i < appearances.length; i++) {
        const absence = daysBetween(
          appearances[i - 1].point.dateKey,
          appearances[i].point.dateKey,
        );
        longestAbsenceDays =
          longestAbsenceDays === null ? absence : Math.max(longestAbsenceDays, absence);
        if (appearances[i].index === appearances[i - 1].index + 1) {
          runLength++;
        } else {
          returns++;
          runLength = 1;
          runStart = appearances[i];
        }
        if (runLength > longestRunEntries) {
          longestRunEntries = runLength;
          longestRunStart = runStart.point.dateKey;
          longestRunEnd = appearances[i].point.dateKey;
        }
      }
      const moodCounts = new Map<string, number>();
      for (const { point } of appearances) {
        for (const mood of point.moods) {
          moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
        }
      }
      allTraces.push({
        label,
        count: appearances.length,
        share: labelled.length > 0 ? round4(appearances.length / labelled.length) : 0,
        days: new Set(appearances.map(({ point }) => point.dateKey)).size,
        firstSeen: appearances[0].point.dateKey,
        lastSeen: appearances[appearances.length - 1].point.dateKey,
        longestRunEntries,
        longestRunStart,
        longestRunEnd,
        returns,
        longestAbsenceDays,
        moods: labelCounts(moodCounts, appearances.length),
      });
    }
    allTraces.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }
  const vocabularySize = allTraces.length;
  const truncatedWords = Math.max(0, vocabularySize - maxWords);
  const wordTraces = truncatedWords > 0 ? allTraces.slice(0, maxWords) : allTraces;

  // Day summaries + within-day ranges (aggregates over every day).
  const pointsByDay = new Map<string, TaggedPoint[]>();
  for (const p of points) {
    const bucket = pointsByDay.get(p.dateKey);
    if (bucket) bucket.push(p);
    else pointsByDay.set(p.dateKey, [p]);
  }
  const allDays: EnergyDaySummary[] = [...pointsByDay.keys()].sort().map((key) => {
    const dayPoints = pointsByDay.get(key) ?? [];
    const dayRated = dayPoints.filter(
      (p): p is TaggedPoint & { rating: number } => p.rating !== null,
    );
    const dayLabelCounts = new Map<string, number>();
    for (const p of dayPoints) {
      if (p.label !== null) {
        dayLabelCounts.set(p.label, (dayLabelCounts.get(p.label) ?? 0) + 1);
      }
    }
    const ratings = dayRated.map((p) => p.rating);
    const minRating = ratings.length > 0 ? Math.min(...ratings) : null;
    const maxRating = ratings.length > 0 ? Math.max(...ratings) : null;
    return {
      dateKey: key,
      taggedEntries: dayPoints.length,
      ratingCount: dayRated.length,
      labelCount: dayPoints.filter((p) => p.label !== null).length,
      meanRating:
        ratings.length > 0
          ? round2(ratings.reduce((sum, r) => sum + r, 0) / ratings.length)
          : null,
      minRating,
      maxRating,
      ratingRange:
        ratings.length >= 2 && minRating !== null && maxRating !== null
          ? round2(maxRating - minRating)
          : null,
      openingRating: dayRated[0]?.rating ?? null,
      closingRating: dayRated[dayRated.length - 1]?.rating ?? null,
      labels: labelCounts(
        dayLabelCounts,
        dayPoints.filter((p) => p.label !== null).length,
      ),
    };
  });
  const truncatedDays = Math.max(0, allDays.length - maxDays);
  const days = truncatedDays > 0 ? allDays.slice(truncatedDays) : allDays;

  const multiRated = allDays.filter((d) => d.ratingRange !== null);
  const withinDay: EnergyWithinDay = {
    multiRatedDays: multiRated.length,
    meanRange:
      multiRated.length > 0
        ? round2(
            multiRated.reduce((sum, d) => sum + (d.ratingRange ?? 0), 0) /
              multiRated.length,
          )
        : null,
    widestDay:
      multiRated.length > 0
        ? (() => {
            const widest = multiRated.reduce((acc, d) =>
              (d.ratingRange ?? 0) > (acc.ratingRange ?? 0) ? d : acc,
            );
            return {
              dateKey: widest.dateKey,
              minRating: widest.minRating as number,
              maxRating: widest.maxRating as number,
              range: widest.ratingRange as number,
            };
          })()
        : null,
    daysRangeAtLeast2: multiRated.filter((d) => (d.ratingRange ?? 0) >= 2).length,
  };

  // Successive steps between rated marks in writing order.
  const steps: EnergyStepSummary = (() => {
    let rises = 0;
    let falls = 0;
    let flats = 0;
    let absTotal = 0;
    let largestStep: EnergyStepSummary["largestStep"] = null;
    const sizeBands = { unchanged: 0, upTo1: 0, over1To2: 0, over2: 0 };
    for (let i = 1; i < rated.length; i++) {
      const delta = round2(rated[i].rating - rated[i - 1].rating);
      const abs = Math.abs(delta);
      absTotal += abs;
      if (delta > 0) rises++;
      else if (delta < 0) falls++;
      else flats++;
      if (abs === 0) sizeBands.unchanged++;
      else if (abs <= 1) sizeBands.upTo1++;
      else if (abs <= 2) sizeBands.over1To2++;
      else sizeBands.over2++;
      if (!largestStep || abs > Math.abs(largestStep.delta)) {
        largestStep = {
          fromDate: rated[i - 1].dateKey,
          toDate: rated[i].dateKey,
          fromRating: rated[i - 1].rating,
          toRating: rated[i].rating,
          delta,
          daysBetween: daysBetween(rated[i - 1].dateKey, rated[i].dateKey),
        };
      }
    }
    const stepCount = Math.max(0, rated.length - 1);
    return {
      steps: stepCount,
      rises,
      falls,
      flats,
      meanAbsDelta: stepCount > 0 ? round2(absTotal / stepCount) : null,
      largestStep: stepCount > 0 ? largestStep : null,
      sizeBands,
    };
  })();

  // Clock rows: when the marks were written.
  const byHour: EnergyHourRow[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    ...clockRow(
      points.filter((p) => p.hour === hour),
      points.length,
    ),
  }));
  const byDaypart: EnergyDaypartRow[] = ENERGY_DAYPARTS.map((band) => ({
    id: band.id,
    label: band.label,
    fromHour: band.fromHour,
    toHour: band.toHour,
    ...clockRow(
      points.filter((p) => p.hour >= band.fromHour && p.hour <= band.toHour),
      points.length,
    ),
  }));
  const byWeekday: EnergyWeekdayRow[] = WEEKDAY_LABELS.map((label, weekday) => ({
    weekday,
    label,
    ...clockRow(
      points.filter((p) => {
        const [y, m, d] = p.dateKey.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === weekday;
      }),
      points.length,
    ),
  }));

  // Last 12 calendar months ending at the range end (or today).
  const months: EnergyJournalDepth["months"] = [];
  {
    const anchor = to ?? today;
    const [anchorYear, anchorMonth] = [
      Number(anchor.slice(0, 4)),
      Number(anchor.slice(5, 7)),
    ];
    for (let back = 11; back >= 0; back--) {
      const dt = new Date(Date.UTC(anchorYear, anchorMonth - 1 - back, 1));
      const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
      const monthPoints = points.filter((p) => p.dateKey.slice(0, 7) === monthKey);
      const row = clockRow(monthPoints, points.length);
      months.push({
        month: monthKey,
        taggedEntries: row.taggedEntries,
        ratingCount: row.ratingCount,
        meanRating: row.meanRating,
      });
    }
  }

  // Recent windows against the equal window before each.
  const windowOf = (
    start: string,
    end: string,
  ): { taggedEntries: number; ratingCount: number; meanRating: number | null } => {
    const row = clockRow(
      points.filter((p) => p.dateKey >= start && p.dateKey <= end),
      points.length,
    );
    return {
      taggedEntries: row.taggedEntries,
      ratingCount: row.ratingCount,
      meanRating: row.meanRating,
    };
  };
  const windows: EnergyWindow[] = (
    [
      { key: "last-7-days", label: "Last 7 days", days: 7 },
      { key: "last-30-days", label: "Last 30 days", days: 30 },
      { key: "last-90-days", label: "Last 90 days", days: 90 },
    ] as const
  ).map(({ key, label, days: span }) => {
    const current = windowOf(addDays(today, -(span - 1)), today);
    const previous = windowOf(addDays(today, -(2 * span - 1)), addDays(today, -span));
    return {
      key,
      label,
      days: span,
      ...current,
      previous,
      meanDelta:
        current.meanRating !== null && previous.meanRating !== null
          ? round2(current.meanRating - previous.meanRating)
          : null,
    };
  });

  // Co-tags: mood words and method ids on the same entries.
  const moodAssociations: EnergyMoodAssociation[] = (() => {
    const byMood = new Map<string, { ratings: number[]; labelEntries: number }>();
    for (const p of points) {
      for (const mood of p.moods) {
        let bucket = byMood.get(mood);
        if (!bucket) {
          bucket = { ratings: [], labelEntries: 0 };
          byMood.set(mood, bucket);
        }
        if (p.rating !== null) bucket.ratings.push(p.rating);
        if (p.label !== null) bucket.labelEntries++;
      }
    }
    return [...byMood.entries()]
      .filter(([, bucket]) => bucket.ratings.length > 0 || bucket.labelEntries > 0)
      .map(([mood, bucket]) => ({
        mood,
        ratedEntries: bucket.ratings.length,
        meanRating:
          bucket.ratings.length > 0
            ? round2(bucket.ratings.reduce((sum, r) => sum + r, 0) / bucket.ratings.length)
            : null,
        minRating: bucket.ratings.length > 0 ? Math.min(...bucket.ratings) : null,
        maxRating: bucket.ratings.length > 0 ? Math.max(...bucket.ratings) : null,
        labelEntries: bucket.labelEntries,
      }))
      .sort(
        (a, b) =>
          b.ratedEntries - a.ratedEntries ||
          b.labelEntries - a.labelEntries ||
          a.mood.localeCompare(b.mood),
      );
  })();

  const methodAssociations: EnergyMethodAssociation[] = (() => {
    const byMethod = new Map<string, TaggedPoint[]>();
    for (const p of points) {
      if (!p.methodId) continue;
      const bucket = byMethod.get(p.methodId);
      if (bucket) bucket.push(p);
      else byMethod.set(p.methodId, [p]);
    }
    return [...byMethod.entries()]
      .map(([methodId, methodPoints]) => {
        const row = clockRow(methodPoints, points.length);
        return {
          methodId,
          taggedEntries: row.taggedEntries,
          ratingCount: row.ratingCount,
          meanRating: row.meanRating,
          firstDay: methodPoints[0].dateKey,
          lastDay: methodPoints[methodPoints.length - 1].dateKey,
        };
      })
      .sort(
        (a, b) =>
          b.taggedEntries - a.taggedEntries || a.methodId.localeCompare(b.methodId),
      );
  })();

  // Observations: descriptive, sample-size gated.
  const observations: string[] = [];
  if (inverted) {
    observations.push("The date range starts after it ends, so nothing can fall inside it.");
  } else if (points.length === 0) {
    observations.push(
      "No tagged energy marks in this range yet. Tag an energy word or a 1–5 mark on an entry and it will appear here, in your own terms.",
    );
  } else {
    observations.push(
      `${points.length} energy-tagged ${plural(points.length, "entry", "entries")} across ${taggedDaySet.size} ${plural(taggedDaySet.size, "day", "days")}` +
        (spanDays !== null && spanDays > 0
          ? `, from ${firstTaggedDay} to ${lastTaggedDay}.`
          : ` on ${firstTaggedDay}.`) +
        (energyUntaggedEntries > 0
          ? ` ${energyUntaggedEntries} counted ${plural(energyUntaggedEntries, "entry has", "entries have")} no energy mark; untagged entries say nothing either way.`
          : ""),
    );
    if (ratingStats && ratingStats.count >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE) {
      observations.push(
        `Your 1–5 marks: ${ratingStats.count} rated ${plural(ratingStats.count, "entry", "entries")}, average ${ratingStats.mean}, middle mark ${ratingStats.median}, middle half between ${ratingStats.q1} and ${ratingStats.q3}, lowest ${ratingStats.min}, highest ${ratingStats.max}. The numbers are yours; what they mean is yours to say.`,
      );
      if (ratingStats.modeCount >= 2) {
        observations.push(
          `The mark you have left most often is ${ratingStats.mode}, on ${ratingStats.modeCount} of ${ratingStats.count} rated ${plural(ratingStats.count, "entry", "entries")}.`,
        );
      }
    }
    const topWord = allTraces[0];
    if (topWord && labelled.length >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE) {
      observations.push(
        `Most-used energy word: “${topWord.label}”, on ${topWord.count} of ${labelled.length} word-tagged ${plural(labelled.length, "entry", "entries")}, first tagged ${topWord.firstSeen} and most recently ${topWord.lastSeen}. You have used ${vocabularySize} different energy ${plural(vocabularySize, "word", "words")} in this range. Words are never turned into numbers here.`,
      );
    }
    const returner = [...allTraces]
      .filter((t) => t.returns > 0 && t.longestAbsenceDays !== null)
      .sort(
        (a, b) =>
          (b.longestAbsenceDays ?? 0) - (a.longestAbsenceDays ?? 0) ||
          a.label.localeCompare(b.label),
      )[0];
    if (returner && labelled.length >= 4) {
      observations.push(
        `“${returner.label}” came back after its longest absence of ${returner.longestAbsenceDays} ${plural(returner.longestAbsenceDays ?? 0, "day", "days")} between tagged entries. A gap here means no tagged entry carried the word, nothing more.`,
      );
    }
    if (points.length >= 8) {
      const topPart = [...byDaypart].sort((a, b) => b.taggedEntries - a.taggedEntries)[0];
      const uniqueTop =
        byDaypart.filter((d) => d.taggedEntries === topPart.taggedEntries).length === 1;
      if (uniqueTop && topPart.taggedEntries > 0) {
        observations.push(
          `Most energy marks were written in the ${topPart.label.toLowerCase()} band: ${topPart.taggedEntries} of ${points.length}. That is when the entries were written, not a reading of the hours without marks.`,
        );
      }
    }
    const ratedParts = byDaypart.filter(
      (d) => d.ratingCount >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE && d.meanRating !== null,
    );
    if (ratedParts.length >= 2) {
      const highest = [...ratedParts].sort(
        (a, b) => (b.meanRating ?? 0) - (a.meanRating ?? 0),
      )[0];
      const lowest = [...ratedParts].sort(
        (a, b) => (a.meanRating ?? 0) - (b.meanRating ?? 0),
      )[0];
      if (highest.id !== lowest.id && highest.meanRating !== lowest.meanRating) {
        observations.push(
          `Among clock bands with at least ${ENERGY_JOURNAL_MIN_GROUP_SAMPLE} rated marks, the highest average number sits in the ${highest.label.toLowerCase()} band (${highest.meanRating} across ${highest.ratingCount} marks) and the lowest in the ${lowest.label.toLowerCase()} band (${lowest.meanRating} across ${lowest.ratingCount}). These are averages of marks left at those hours, with the counts stated — not a cause and not a schedule.`,
        );
      }
    }
    if (withinDay.multiRatedDays >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE && withinDay.widestDay) {
      observations.push(
        `On ${withinDay.multiRatedDays} ${plural(withinDay.multiRatedDays, "day", "days")} you left more than one rated mark; the average within-day span is ${withinDay.meanRange} scale points, widest on ${withinDay.widestDay.dateKey} (${withinDay.widestDay.minRating} to ${withinDay.widestDay.maxRating}).`,
      );
    }
    if (steps.steps >= 4 && steps.meanAbsDelta !== null) {
      observations.push(
        `Between consecutive rated marks, the number stayed the same ${steps.flats} ${plural(steps.flats, "time", "times")}, went up ${steps.rises}, and went down ${steps.falls}; the average step size is ${steps.meanAbsDelta} scale points. Up and down describe the number you chose, nothing else.`,
      );
    }
    const last30 = windows[1];
    if (
      last30.ratingCount >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE &&
      last30.previous.ratingCount >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE &&
      last30.meanDelta !== null
    ) {
      observations.push(
        `In the last 30 days your rated marks average ${last30.meanRating} across ${last30.ratingCount} ${plural(last30.ratingCount, "entry", "entries")}; in the 30 days before that, ${last30.previous.meanRating} across ${last30.previous.ratingCount}. Both are plain averages of marks you left — there is no target either window is measured against.`,
      );
    }
    const topMood = moodAssociations.find(
      (m) => m.ratedEntries >= ENERGY_JOURNAL_MIN_GROUP_SAMPLE,
    );
    if (topMood) {
      observations.push(
        `The mood word most often tagged alongside a rated mark is “${topMood.mood}”, on ${topMood.ratedEntries} rated ${plural(topMood.ratedEntries, "entry", "entries")} averaging ${topMood.meanRating}. Co-tagging is a count of entries carrying both marks, never a cause in either direction.`,
      );
    }
  }

  const labelParts = [
    "Energy comes only from marks you tagged yourself; entry text is never read for it, and energy words are never turned into numbers.",
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted as written, but their marks are never read.`,
    );
  }
  if (futureExcluded > 0) {
    labelParts.push(
      `${futureExcluded} future-dated ${plural(futureExcluded, "entry is", "entries are")} not included yet.`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${plural(invalidEntries, "entry has", "entries have")} no usable date and ${plural(invalidEntries, "is", "are")} not included.`,
    );
  }
  if (invalidEnergyTagCount > 0) {
    labelParts.push(
      `${invalidEnergyTagCount} energy ${plural(invalidEnergyTagCount, "tag", "tags")} could not be read (empty, over-long, or a mark outside 1–5).`,
    );
  }
  if (extraEnergyTagCount > 0) {
    labelParts.push(
      `${extraEnergyTagCount} extra energy ${plural(extraEnergyTagCount, "mark was", "marks were")} set aside; the first mark on an entry is the one counted.`,
    );
  }
  if (truncatedDays > 0) {
    labelParts.push(
      `Day summaries show the most recent ${days.length} tagged days; ${truncatedDays} earlier ${plural(truncatedDays, "day is", "days are")} folded into the totals.`,
    );
  }
  if (truncatedWords > 0) {
    labelParts.push(
      `Word traces show the ${wordTraces.length} most-used energy words; ${truncatedWords} less-used ${plural(truncatedWords, "word is", "words are")} folded into the vocabulary count.`,
    );
  }

  return {
    from,
    to,
    today,
    entriesInRange,
    countedEntries,
    privateExcluded,
    futureExcluded,
    invalidEntries,
    energyTaggedEntries: points.length,
    ratingTaggedEntries: rated.length,
    labelTaggedEntries: labelled.length,
    energyUntaggedEntries,
    moodOnlyEntries,
    invalidEnergyTagCount,
    extraEnergyTagCount,
    taggedShare:
      countedEntries > 0 ? round4(points.length / countedEntries) : null,
    countedDays: countedDaySet.size,
    taggedDays: taggedDaySet.size,
    taggedDayShare:
      countedDaySet.size > 0 ? round4(taggedDaySet.size / countedDaySet.size) : null,
    firstTaggedDay,
    lastTaggedDay,
    spanDays,
    ratingStats,
    ratingValues,
    ratingBands,
    wordTraces,
    vocabularySize,
    truncatedWords,
    days,
    truncatedDays,
    withinDay,
    steps,
    lowestMark,
    highestMark,
    byHour,
    byDaypart,
    byWeekday,
    months,
    windows,
    moodAssociations,
    methodAssociations,
    observations,
    label: labelParts.join(" "),
    disclaimer: ENERGY_JOURNAL_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data (UI-agnostic coordinates)
// ---------------------------------------------------------------------------

export interface EnergyJournalChart {
  /** First / last shown day, or null when there are no tagged days. */
  start: string | null;
  end: string | null;
  spanDays: number | null;
  /**
   * Daily mean marks positioned for plotting: x is 0–1 across the
   * shown days (0.5 for a single day), y is 0–1 up the writer's 1–5
   * scale ((mean − 1) / 4). Coordinates only — no line through the
   * points is implied to describe the days between them.
   */
  dailyMeans: Array<{ dateKey: string; x: number; y: number; meanRating: number }>;
  /** Numeric-band histogram bars: x/width across 0–1, height 0–1. */
  bandBars: Array<{
    id: string;
    label: string;
    count: number;
    x: number;
    width: number;
    height: number;
  }>;
  /** Clock-band bars on the same 0–1 height scale as each other. */
  daypartBars: Array<{
    id: EnergyDaypart;
    label: string;
    taggedEntries: number;
    meanRating: number | null;
    height: number;
  }>;
}

export function energyJournalChart(depth: EnergyJournalDepth): EnergyJournalChart {
  const ratedDays = depth.days.filter((d) => d.meanRating !== null);
  const maxBand = Math.max(0, ...depth.ratingBands.map((b) => b.count));
  const bandBars = depth.ratingBands.map((band, index) => ({
    id: band.id,
    label: band.label,
    count: band.count,
    x: round4(index / depth.ratingBands.length),
    width: round4(1 / depth.ratingBands.length),
    height: maxBand > 0 ? round4(band.count / maxBand) : 0,
  }));
  const maxPart = Math.max(0, ...depth.byDaypart.map((d) => d.taggedEntries));
  const daypartBars = depth.byDaypart.map((part) => ({
    id: part.id,
    label: part.label,
    taggedEntries: part.taggedEntries,
    meanRating: part.meanRating,
    height: maxPart > 0 ? round4(part.taggedEntries / maxPart) : 0,
  }));
  if (depth.days.length === 0) {
    return { start: null, end: null, spanDays: null, dailyMeans: [], bandBars, daypartBars };
  }
  const start = depth.days[0].dateKey;
  const end = depth.days[depth.days.length - 1].dateKey;
  const span = daysBetween(start, end);
  const xOf = (key: string): number =>
    span === 0 ? 0.5 : round4(daysBetween(start, key) / span);
  return {
    start,
    end,
    spanDays: span,
    dailyMeans: ratedDays.map((day) => ({
      dateKey: day.dateKey,
      x: xOf(day.dateKey),
      y: round4(((day.meanRating as number) - 1) / 4),
      meanRating: day.meanRating as number,
    })),
    bandBars,
    daypartBars,
  };
}

// ---------------------------------------------------------------------------
// sparkline + plain text
// ---------------------------------------------------------------------------

const SPARK_BLOCKS = ["▁", "▂", "▄", "▆", "█"] as const;

/**
 * One block per rated day, in date order, height from the day's mean
 * mark (▁=1 … █=5; fractional means round to the nearest block).
 * "┆" marks a gap of more than 14 days between rated days. Empty
 * string when no day is rated. A picture of the marks only — the
 * space between blocks is not data.
 */
export function energyJournalSparkline(depth: EnergyJournalDepth): string {
  const ratedDays = depth.days.filter((d) => d.meanRating !== null);
  let out = "";
  for (let i = 0; i < ratedDays.length; i++) {
    if (i > 0 && daysBetween(ratedDays[i - 1].dateKey, ratedDays[i].dateKey) > 14) {
      out += "┆";
    }
    const level = Math.min(
      5,
      Math.max(1, Math.round(ratedDays[i].meanRating as number)),
    );
    out += SPARK_BLOCKS[level - 1];
  }
  return out;
}

/**
 * Plain-text scaffold of the energy view for export or pasting into
 * a reflection entry: disclaimer first, then the distribution, the
 * writer's words, the clock bands, and the observations. Entry
 * titles and body text never appear here.
 */
export function energyJournalText(depth: EnergyJournalDepth): string {
  const lines: string[] = [
    "Energy journal — your tagged marks, in your own terms",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.energyTaggedEntries === 0) {
    lines.push("No tagged energy marks in this range yet.");
  } else {
    lines.push(
      `${depth.energyTaggedEntries} energy-tagged ${plural(depth.energyTaggedEntries, "entry", "entries")} across ${depth.taggedDays} ${plural(depth.taggedDays, "day", "days")}, ${depth.firstTaggedDay} to ${depth.lastTaggedDay}.`,
    );
    if (depth.ratingStats) {
      const s = depth.ratingStats;
      lines.push(
        `1–5 marks: ${s.count} rated, average ${s.mean}, middle mark ${s.median}, middle half ${s.q1}–${s.q3}, lowest ${s.min}, highest ${s.max}, most-used ${s.mode} (${s.modeCount} ${plural(s.modeCount, "time", "times")}).`,
      );
      lines.push(
        `Mark bands: ${depth.ratingBands.map((b) => `${b.label}: ${b.count}`).join(", ")}.`,
      );
    }
    if (depth.wordTraces.length > 0) {
      lines.push(
        `Energy words: ${depth.wordTraces
          .map((w) => `${w.label} ${w.count} ${plural(w.count, "time", "times")}`)
          .join(", ")}.`,
      );
    }
    lines.push(
      `Written in clock bands: ${depth.byDaypart
        .map((d) => `${d.label} ${d.taggedEntries}`)
        .join(", ")}.`,
    );
    lines.push(
      `Recent windows: ${depth.windows
        .map(
          (w) =>
            `${w.label.toLowerCase()} ${w.taggedEntries} tagged` +
            (w.meanRating !== null ? `, average mark ${w.meanRating}` : ""),
        )
        .join("; ")}.`,
    );
    const sparkline = energyJournalSparkline(depth);
    if (sparkline) lines.push(`Daily mean marks: ${sparkline}`);
  }
  if (depth.observations.length > 0) {
    lines.push("", ...depth.observations.map((o) => `- ${o}`));
  }
  return lines.join("\n");
}
