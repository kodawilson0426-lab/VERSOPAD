/*
 * VersoPad mood arc (wave 12, lane 5) — pure functions, no I/O.
 *
 * The chronological companion to journalDepth2's moodEnergyTrends:
 * where trends bucket the writer's marks into weeks/months, the arc
 * lays the same self-reported marks out as one ordered sequence —
 * points, segments split by long tagging gaps, word traces (runs
 * and returns of the writer's own mood words), transitions between
 * consecutive mood-tagged entries, and the path of the writer's own
 * 1–5 energy marks.
 *
 * Self-report only, descriptive only:
 * - A mood/energy value exists here only when the writer explicitly
 *   tagged it (a `mood` / `energy` field, or a `mood:` / `energy:`
 *   tag), read through extractWriterMoodEnergy. Entry titles and
 *   body text are NEVER read: no sentiment inference, no valence
 *   scoring of the writer's words, no diagnosis, no health
 *   interpretation, no advice. Mood words are never mapped to
 *   numbers, and energy words are never converted to ratings; only
 *   the writer's own numeric 1–5 marks are described numerically,
 *   in the writer's own scale ("higher/lower than", never
 *   "better/worse").
 * - Untagged entries are reported as untagged. They say nothing
 *   either way, and a gap in the arc means only that no tagged
 *   entry falls there.
 * - Private means private: a private or locked entry contributes an
 *   existence count only; its marks, tags, title, and words are
 *   never read, and the exclusion is stated in the label.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of points is described as a handful of points, not
 *   dressed up as a pattern.
 */

import {
  dateKey,
  daysBetween,
  isDateKey,
  isPrivateForAnalytics,
  todayKey,
} from "./journal";
import {
  extractWriterMoodEnergy,
  type EnergyRatingSummary,
  type JournalDepth2Entry,
  type LabelCount,
} from "./journalDepth2";

export const MOOD_ARC_DISCLAIMER =
  "This arc only arranges mood and energy marks you tagged yourself, in date order. " +
  "It does not read your entries, infer feelings, diagnose anything, or interpret your health.";

/** Default days between tagged points that split the arc into segments. */
export const MOOD_ARC_DEFAULT_GAP_DAYS = 14;
/** Default safety cap on shown points; the most recent points are kept. */
export const MOOD_ARC_DEFAULT_MAX_POINTS = 1000;

// ---------------------------------------------------------------------------
// types
// ---------------------------------------------------------------------------

export interface MoodArcPoint {
  entryId: string;
  dateKey: string;
  createdAt: number;
  /** The writer's mood words on this entry, in the order tagged. */
  moods: string[];
  /** The writer's energy word, or null. Never converted to a number. */
  energyLabel: string | null;
  /** The writer's own 1–5 energy mark, or null. */
  energyRating: number | null;
  /** Calendar days since the previous shown point; null for the first. */
  daysSincePreviousPoint: number | null;
  segmentIndex: number;
}

export interface MoodArcSegment {
  index: number;
  start: string;
  end: string;
  /** end − start in calendar days (0 for a single-day segment). */
  spanDays: number;
  pointCount: number;
  moodTaggedPoints: number;
  /** Mood words in this segment, most-used first, then A–Z. */
  moods: LabelCount[];
  energyLabels: LabelCount[];
  energyRating: EnergyRatingSummary | null;
  /** Mood words on the segment's first / last mood-tagged point. */
  openingMoods: string[];
  closingMoods: string[];
  /** Largest gap between consecutive points inside the segment. */
  longestGapDays: number;
}

/**
 * One step between consecutive mood-tagged points (energy-only
 * points in between do not break the step; `daysBetween` is the
 * real calendar distance). Pure set description of the writer's
 * words — added/removed/kept, with no judgement attached.
 */
export interface MoodArcTransition {
  fromEntryId: string;
  toEntryId: string;
  fromDate: string;
  toDate: string;
  daysBetween: number;
  added: string[];
  removed: string[];
  kept: string[];
  /** True when a tagging gap (segment break) lies between the two. */
  crossesGap: boolean;
}

/** The life of one of the writer's mood words across the arc. */
export interface MoodArcWordTrace {
  label: string;
  /** Mood-tagged points carrying this word. */
  pointCount: number;
  /** pointCount / mood-tagged points, 0–1, rounded to 4 places. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /** Longest run of consecutive mood-tagged points carrying it. */
  longestRunPoints: number;
  longestRunStart: string;
  longestRunEnd: string;
  /**
   * Times the word came back after at least one mood-tagged point
   * without it. A count of tagging, nothing more.
   */
  returns: number;
  /**
   * Largest calendar gap between two consecutive appearances, or
   * null when the word appears on fewer than two points.
   */
  longestAbsenceDays: number | null;
}

export interface MoodArcEnergyStep {
  fromDate: string;
  toDate: string;
  fromRating: number;
  toRating: number;
  /** toRating − fromRating, in the writer's own 1–5 scale. */
  delta: number;
  daysBetween: number;
}

/**
 * The path of the writer's own numeric energy marks, described in
 * that scale only. "Higher/lower" refers to the number the writer
 * chose; what the number means is the writer's to say.
 */
export interface MoodArcEnergyTrace {
  count: number;
  first: { dateKey: string; rating: number };
  last: { dateKey: string; rating: number };
  /** last − first rating, rounded to 2 places. */
  delta: number;
  mean: number;
  min: { dateKey: string; rating: number };
  max: { dateKey: string; rating: number };
  /** Consecutive rated pairs where the mark went up / down / stayed. */
  rises: number;
  falls: number;
  flats: number;
  /**
   * Direction changes along the rated sequence (flat steps ignored):
   * how many times a rise turned into a fall or the reverse.
   */
  turningPoints: number;
  largestRise: MoodArcEnergyStep | null;
  largestFall: MoodArcEnergyStep | null;
}

export interface MoodArc {
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  gapThresholdDays: number;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose marks were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, marks unread. */
  privateExcluded: number;
  /** Entries dated after today, excluded from the range entirely. */
  futureExcluded: number;
  /** Entries with a non-finite timestamp, excluded and counted. */
  invalidEntries: number;
  /** Counted entries with neither mark. They say nothing either way. */
  untaggedEntries: number;
  invalidTagCount: number;
  /** Earlier tagged points dropped by the safety cap, if any. */
  truncatedPoints: number;
  /** Shown points (after truncation), oldest first. */
  points: MoodArcPoint[];
  moodTaggedPoints: number;
  energyTaggedPoints: number;
  /** Distinct days carrying at least one shown point. */
  taggedDays: number;
  /** Last shown point − first shown point in days; null if no points. */
  spanDays: number | null;
  segments: MoodArcSegment[];
  transitions: MoodArcTransition[];
  /** Transitions where the mood-word set was identical on both sides. */
  unchangedTransitions: number;
  changedTransitions: number;
  gapCrossingTransitions: number;
  /** Every mood word used, most-used first, then A–Z. */
  wordTraces: MoodArcWordTrace[];
  energy: MoodArcEnergyTrace | null;
  /** First / last mood-tagged point, or null when none. */
  opening: { dateKey: string; moods: string[] } | null;
  closing: { dateKey: string; moods: string[] } | null;
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  /** Honest one-line label for the view. */
  label: string;
  disclaimer: string;
}

export interface MoodArcOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  /**
   * A gap of more than this many calendar days between consecutive
   * tagged points starts a new segment. Default 14, clamped 1–366.
   */
  gapDays?: number;
  /** Safety cap on shown points (most recent kept). Default 1000. */
  maxPoints?: number;
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
const round2 = (n: number): number => Math.round(n * 100) / 100;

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

function ratingSummary(ratings: readonly number[]): EnergyRatingSummary | null {
  if (ratings.length === 0) return null;
  return {
    count: ratings.length,
    mean: round2(ratings.reduce((sum, r) => sum + r, 0) / ratings.length),
    min: Math.min(...ratings),
    max: Math.max(...ratings),
  };
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const quotedList = (words: readonly string[]): string =>
  words.map((w) => `“${w}”`).join(", ");

// ---------------------------------------------------------------------------
// the arc
// ---------------------------------------------------------------------------

/**
 * Build the mood arc over the writer's own tagged marks.
 * Range defaults to the first-to-last tagged day; `from`/`to`
 * (inclusive date keys) narrow or widen it. Future-dated entries
 * are excluded and counted; private entries are counted as written
 * with their marks unread. Points are chronological (timestamp,
 * then entry id for determinism); if they exceed `maxPoints`, the
 * most recent are kept and the dropped count is stated — every
 * derived structure (segments, transitions, traces) then describes
 * the shown points only.
 */
export function moodArc(
  entries: readonly JournalDepth2Entry[],
  options: MoodArcOptions = {},
): MoodArc {
  const today = options.today ?? todayKey(options.timeZone);
  const gapThresholdDays = clampInt(options.gapDays, MOOD_ARC_DEFAULT_GAP_DAYS, 1, 366);
  const maxPoints = clampInt(options.maxPoints, MOOD_ARC_DEFAULT_MAX_POINTS, 1, 10_000);
  const fromBound = options.from && isDateKey(options.from) ? options.from : null;
  const toBound = options.to && isDateKey(options.to) ? options.to : null;
  const inverted = fromBound !== null && toBound !== null && fromBound > toBound;

  let entriesInRange = 0;
  let countedEntries = 0;
  let privateExcluded = 0;
  let futureExcluded = 0;
  let invalidEntries = 0;
  let untaggedEntries = 0;
  let invalidTagCount = 0;

  interface RawPoint {
    entryId: string;
    dateKey: string;
    createdAt: number;
    moods: string[];
    energyLabel: string | null;
    energyRating: number | null;
  }
  const raw: RawPoint[] = [];

  for (const entry of entries) {
    if (!Number.isFinite(entry.createdAt)) {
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
    const marks = extractWriterMoodEnergy(entry);
    invalidTagCount += marks.invalidTags.length;
    const hasMood = marks.moods.length > 0;
    const hasEnergy = marks.energyLabel !== null || marks.energyRating !== null;
    if (!hasMood && !hasEnergy) {
      untaggedEntries++;
      continue;
    }
    raw.push({
      entryId: entry.id,
      dateKey: key,
      createdAt: entry.createdAt,
      moods: marks.moods,
      energyLabel: marks.energyLabel,
      energyRating: marks.energyRating,
    });
  }

  raw.sort(
    (a, b) =>
      a.createdAt - b.createdAt ||
      (a.entryId < b.entryId ? -1 : a.entryId > b.entryId ? 1 : 0),
  );
  const truncatedPoints = Math.max(0, raw.length - maxPoints);
  const shown = truncatedPoints > 0 ? raw.slice(truncatedPoints) : raw;

  // Points + segment assignment.
  const points: MoodArcPoint[] = [];
  let segmentIndex = -1;
  for (let i = 0; i < shown.length; i++) {
    const gap = i === 0 ? null : daysBetween(shown[i - 1].dateKey, shown[i].dateKey);
    if (i === 0 || (gap !== null && gap > gapThresholdDays)) segmentIndex++;
    points.push({
      ...shown[i],
      daysSincePreviousPoint: gap,
      segmentIndex,
    });
  }

  const moodPoints = points.filter((p) => p.moods.length > 0);
  const energyTaggedPoints = points.filter(
    (p) => p.energyLabel !== null || p.energyRating !== null,
  ).length;
  const taggedDays = new Set(points.map((p) => p.dateKey)).size;
  const spanDays =
    points.length === 0
      ? null
      : daysBetween(points[0].dateKey, points[points.length - 1].dateKey);

  // Bounds actually used (mirrors moodEnergyTrends' convention).
  let from: string | null = null;
  let to: string | null = null;
  if (!inverted && (points.length > 0 || (fromBound && toBound))) {
    from = fromBound ?? points[0].dateKey;
    to = toBound ?? points[points.length - 1].dateKey;
    if (to > today) to = today;
    if (from > to) {
      from = null;
      to = null;
    }
  }

  // Segments.
  const segments: MoodArcSegment[] = [];
  for (let index = 0; index <= segmentIndex; index++) {
    const segPoints = points.filter((p) => p.segmentIndex === index);
    const segMoodPoints = segPoints.filter((p) => p.moods.length > 0);
    const moodCounts = new Map<string, number>();
    const energyCounts = new Map<string, number>();
    const ratings: number[] = [];
    let energyTagged = 0;
    for (const p of segPoints) {
      for (const mood of p.moods) moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
      if (p.energyLabel !== null || p.energyRating !== null) energyTagged++;
      if (p.energyLabel) energyCounts.set(p.energyLabel, (energyCounts.get(p.energyLabel) ?? 0) + 1);
      if (p.energyRating !== null) ratings.push(p.energyRating);
    }
    let longestGapDays = 0;
    for (let i = 1; i < segPoints.length; i++) {
      longestGapDays = Math.max(
        longestGapDays,
        daysBetween(segPoints[i - 1].dateKey, segPoints[i].dateKey),
      );
    }
    segments.push({
      index,
      start: segPoints[0].dateKey,
      end: segPoints[segPoints.length - 1].dateKey,
      spanDays: daysBetween(segPoints[0].dateKey, segPoints[segPoints.length - 1].dateKey),
      pointCount: segPoints.length,
      moodTaggedPoints: segMoodPoints.length,
      moods: labelCounts(moodCounts, segMoodPoints.length),
      energyLabels: labelCounts(energyCounts, energyTagged),
      energyRating: ratingSummary(ratings),
      openingMoods: segMoodPoints[0]?.moods ?? [],
      closingMoods: segMoodPoints[segMoodPoints.length - 1]?.moods ?? [],
      longestGapDays,
    });
  }

  // Transitions between consecutive mood-tagged points.
  const transitions: MoodArcTransition[] = [];
  for (let i = 1; i < moodPoints.length; i++) {
    const prev = moodPoints[i - 1];
    const next = moodPoints[i];
    const prevSet = new Set(prev.moods);
    const nextSet = new Set(next.moods);
    transitions.push({
      fromEntryId: prev.entryId,
      toEntryId: next.entryId,
      fromDate: prev.dateKey,
      toDate: next.dateKey,
      daysBetween: daysBetween(prev.dateKey, next.dateKey),
      added: next.moods.filter((m) => !prevSet.has(m)),
      removed: prev.moods.filter((m) => !nextSet.has(m)),
      kept: next.moods.filter((m) => prevSet.has(m)),
      crossesGap: prev.segmentIndex !== next.segmentIndex,
    });
  }
  const unchangedTransitions = transitions.filter(
    (t) => t.added.length === 0 && t.removed.length === 0,
  ).length;

  // Word traces.
  const wordTraces: MoodArcWordTrace[] = [];
  {
    const labels = [...new Set(moodPoints.flatMap((p) => p.moods))];
    for (const label of labels) {
      const appearances = moodPoints
        .map((p, i) => ({ point: p, index: i }))
        .filter(({ point }) => point.moods.includes(label));
      let longestRunPoints = 0;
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
        if (runLength > longestRunPoints) {
          longestRunPoints = runLength;
          longestRunStart = runStart.point.dateKey;
          longestRunEnd = appearances[i].point.dateKey;
        }
      }
      if (longestRunPoints === 0) longestRunPoints = 1;
      wordTraces.push({
        label,
        pointCount: appearances.length,
        share: moodPoints.length > 0 ? round4(appearances.length / moodPoints.length) : 0,
        firstSeen: appearances[0].point.dateKey,
        lastSeen: appearances[appearances.length - 1].point.dateKey,
        longestRunPoints,
        longestRunStart,
        longestRunEnd,
        returns,
        longestAbsenceDays,
      });
    }
    wordTraces.sort(
      (a, b) => b.pointCount - a.pointCount || a.label.localeCompare(b.label),
    );
  }

  // Energy trace over the writer's numeric marks.
  const rated = points.filter(
    (p): p is MoodArcPoint & { energyRating: number } => p.energyRating !== null,
  );
  let energy: MoodArcEnergyTrace | null = null;
  if (rated.length > 0) {
    let rises = 0;
    let falls = 0;
    let flats = 0;
    let turningPoints = 0;
    let lastDirection = 0;
    let largestRise: MoodArcEnergyStep | null = null;
    let largestFall: MoodArcEnergyStep | null = null;
    for (let i = 1; i < rated.length; i++) {
      const delta = round2(rated[i].energyRating - rated[i - 1].energyRating);
      const step: MoodArcEnergyStep = {
        fromDate: rated[i - 1].dateKey,
        toDate: rated[i].dateKey,
        fromRating: rated[i - 1].energyRating,
        toRating: rated[i].energyRating,
        delta,
        daysBetween: daysBetween(rated[i - 1].dateKey, rated[i].dateKey),
      };
      if (delta > 0) {
        rises++;
        if (!largestRise || delta > largestRise.delta) largestRise = step;
      } else if (delta < 0) {
        falls++;
        if (!largestFall || delta < largestFall.delta) largestFall = step;
      } else {
        flats++;
      }
      const direction = Math.sign(delta);
      if (direction !== 0) {
        if (lastDirection !== 0 && direction !== lastDirection) turningPoints++;
        lastDirection = direction;
      }
    }
    const minPoint = rated.reduce((acc, p) => (p.energyRating < acc.energyRating ? p : acc));
    const maxPoint = rated.reduce((acc, p) => (p.energyRating > acc.energyRating ? p : acc));
    energy = {
      count: rated.length,
      first: { dateKey: rated[0].dateKey, rating: rated[0].energyRating },
      last: {
        dateKey: rated[rated.length - 1].dateKey,
        rating: rated[rated.length - 1].energyRating,
      },
      delta: round2(rated[rated.length - 1].energyRating - rated[0].energyRating),
      mean: round2(rated.reduce((sum, p) => sum + p.energyRating, 0) / rated.length),
      min: { dateKey: minPoint.dateKey, rating: minPoint.energyRating },
      max: { dateKey: maxPoint.dateKey, rating: maxPoint.energyRating },
      rises,
      falls,
      flats,
      turningPoints,
      largestRise,
      largestFall,
    };
  }

  const opening =
    moodPoints.length > 0
      ? { dateKey: moodPoints[0].dateKey, moods: moodPoints[0].moods }
      : null;
  const closing =
    moodPoints.length > 0
      ? {
          dateKey: moodPoints[moodPoints.length - 1].dateKey,
          moods: moodPoints[moodPoints.length - 1].moods,
        }
      : null;

  // Observations: descriptive, sample-size gated.
  const observations: string[] = [];
  if (inverted) {
    observations.push("The date range starts after it ends, so nothing can fall inside it.");
  } else if (points.length === 0) {
    observations.push(
      "No tagged mood or energy marks in this range yet. Tag a mood or energy word on an entry and it will appear here, in your own words.",
    );
  } else {
    observations.push(
      `${points.length} tagged ${plural(points.length, "entry", "entries")} across ${taggedDays} ${plural(taggedDays, "day", "days")}` +
        (spanDays !== null && spanDays > 0
          ? `, from ${points[0].dateKey} to ${points[points.length - 1].dateKey}.`
          : ` on ${points[0].dateKey}.`) +
        (untaggedEntries > 0
          ? ` ${untaggedEntries} counted ${plural(untaggedEntries, "entry has", "entries have")} no mood or energy mark; untagged entries say nothing either way.`
          : ""),
    );
    if (opening && closing && moodPoints.length >= 2 && opening.dateKey !== closing.dateKey) {
      observations.push(
        `Your first mood-tagged entry in this range (${opening.dateKey}) is tagged ${quotedList(opening.moods)}; your most recent (${closing.dateKey}) is tagged ${quotedList(closing.moods)}. That is the order of your own tags, not a verdict on the time between.`,
      );
    }
    const top = wordTraces[0];
    if (top && moodPoints.length >= 3) {
      observations.push(
        `Most-used mood word: “${top.label}”, on ${top.pointCount} of ${moodPoints.length} mood-tagged ${plural(moodPoints.length, "entry", "entries")}, first tagged ${top.firstSeen} and most recently ${top.lastSeen}. You have used ${wordTraces.length} different mood ${plural(wordTraces.length, "word", "words")} in this range.`,
      );
    }
    const longestRun = [...wordTraces].sort(
      (a, b) => b.longestRunPoints - a.longestRunPoints || a.label.localeCompare(b.label),
    )[0];
    if (longestRun && longestRun.longestRunPoints >= 3) {
      observations.push(
        `“${longestRun.label}” appears on ${longestRun.longestRunPoints} mood-tagged entries in a row (${longestRun.longestRunStart} to ${longestRun.longestRunEnd}) — the longest run of one word in this range.`,
      );
    }
    const returner = [...wordTraces]
      .filter((t) => t.returns > 0 && t.longestAbsenceDays !== null)
      .sort(
        (a, b) =>
          (b.longestAbsenceDays ?? 0) - (a.longestAbsenceDays ?? 0) ||
          a.label.localeCompare(b.label),
      )[0];
    if (returner && moodPoints.length >= 4) {
      observations.push(
        `“${returner.label}” came back after its longest absence of ${returner.longestAbsenceDays} ${plural(returner.longestAbsenceDays ?? 0, "day", "days")} between tagged entries. A gap here means no tagged entry carried the word, nothing more.`,
      );
    }
    if (segments.length > 1) {
      observations.push(
        `The tagged entries fall into ${segments.length} stretches separated by gaps of more than ${gapThresholdDays} days with no tagged entry. The gaps describe tagging, not how the time felt.`,
      );
    }
    if (energy && energy.count >= 3) {
      observations.push(
        `Your own 1–5 energy marks run from ${energy.first.rating} on ${energy.first.dateKey} to ${energy.last.rating} on ${energy.last.dateKey} across ${energy.count} rated ${plural(energy.count, "entry", "entries")} (average ${energy.mean}, lowest ${energy.min.rating}, highest ${energy.max.rating}). The numbers are yours; what they mean is yours to say.`,
      );
    }
  }

  const labelParts = [
    "Mood and energy come only from marks you tagged yourself, shown in date order; entry text is never read for them.",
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
  if (invalidTagCount > 0) {
    labelParts.push(
      `${invalidTagCount} mood/energy ${plural(invalidTagCount, "tag", "tags")} could not be read (empty, over-long, or a mark outside 1–5).`,
    );
  }
  if (truncatedPoints > 0) {
    labelParts.push(
      `Showing the most recent ${points.length} tagged ${plural(points.length, "entry", "entries")}; ${truncatedPoints} earlier ${plural(truncatedPoints, "one is", "ones are")} not shown.`,
    );
  }

  return {
    from,
    to,
    gapThresholdDays,
    entriesInRange,
    countedEntries,
    privateExcluded,
    futureExcluded,
    invalidEntries,
    untaggedEntries,
    invalidTagCount,
    truncatedPoints,
    points,
    moodTaggedPoints: moodPoints.length,
    energyTaggedPoints,
    taggedDays,
    spanDays,
    segments,
    transitions,
    unchangedTransitions,
    changedTransitions: transitions.length - unchangedTransitions,
    gapCrossingTransitions: transitions.filter((t) => t.crossesGap).length,
    wordTraces,
    energy,
    opening,
    closing,
    observations,
    label: labelParts.join(" "),
    disclaimer: MOOD_ARC_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data (UI-agnostic coordinates)
// ---------------------------------------------------------------------------

export interface MoodArcChart {
  /** First / last shown point date, or null when there are no points. */
  start: string | null;
  end: string | null;
  spanDays: number | null;
  /**
   * Rated points positioned for plotting: x is 0–1 across the shown
   * span (0.5 when the span is a single day), y is 0–1 up the
   * writer's 1–5 scale ((rating − 1) / 4). Coordinates only — the
   * scale is the writer's, and no line through the points is
   * implied to describe the days between them.
   */
  energyPoints: Array<{
    entryId: string;
    dateKey: string;
    x: number;
    y: number;
    rating: number;
    segmentIndex: number;
  }>;
  /** One lane per mood word, occurrences positioned on the same x. */
  moodLanes: Array<{
    label: string;
    occurrences: Array<{ entryId: string; dateKey: string; x: number }>;
  }>;
  segmentSpans: Array<{ index: number; xStart: number; xEnd: number }>;
}

export function moodArcChart(arc: MoodArc): MoodArcChart {
  const { points } = arc;
  if (points.length === 0) {
    return { start: null, end: null, spanDays: null, energyPoints: [], moodLanes: [], segmentSpans: [] };
  }
  const start = points[0].dateKey;
  const end = points[points.length - 1].dateKey;
  const span = daysBetween(start, end);
  const xOf = (key: string): number =>
    span === 0 ? 0.5 : round4(daysBetween(start, key) / span);

  const energyPoints = points
    .filter((p) => p.energyRating !== null)
    .map((p) => ({
      entryId: p.entryId,
      dateKey: p.dateKey,
      x: xOf(p.dateKey),
      y: round4(((p.energyRating as number) - 1) / 4),
      rating: p.energyRating as number,
      segmentIndex: p.segmentIndex,
    }));

  const moodLanes = arc.wordTraces.map((trace) => ({
    label: trace.label,
    occurrences: points
      .filter((p) => p.moods.includes(trace.label))
      .map((p) => ({ entryId: p.entryId, dateKey: p.dateKey, x: xOf(p.dateKey) })),
  }));

  const segmentSpans = arc.segments.map((segment) => ({
    index: segment.index,
    xStart: xOf(segment.start),
    xEnd: xOf(segment.end),
  }));

  return { start, end, spanDays: span, energyPoints, moodLanes, segmentSpans };
}

// ---------------------------------------------------------------------------
// sparkline + plain text
// ---------------------------------------------------------------------------

const SPARK_BLOCKS = ["▁", "▂", "▄", "▆", "█"] as const;

/**
 * One block per rated point, in date order, height from the
 * writer's 1–5 mark (▁=1 … █=5; fractional marks round to the
 * nearest block). "┆" marks a segment break between rated points.
 * Empty string when nothing is rated. A picture of the marks only —
 * the space between blocks is not data.
 */
export function moodArcSparkline(arc: MoodArc): string {
  const rated = arc.points.filter((p) => p.energyRating !== null);
  let out = "";
  for (let i = 0; i < rated.length; i++) {
    if (i > 0 && rated[i].segmentIndex !== rated[i - 1].segmentIndex) out += "┆";
    const level = Math.min(5, Math.max(1, Math.round(rated[i].energyRating as number)));
    out += SPARK_BLOCKS[level - 1];
  }
  return out;
}

/**
 * Plain-text scaffold of the arc for export or pasting into a
 * reflection entry: disclaimer first, then the writer's own marks
 * in date order with tagging gaps stated, then the observations.
 * Entry titles and body text never appear here.
 */
export function moodArcText(arc: MoodArc): string {
  const lines: string[] = ["Mood arc — your tagged marks, in date order", "", arc.disclaimer, "", arc.label, ""];
  if (arc.points.length === 0) {
    lines.push("No tagged mood or energy marks in this range yet.");
  } else {
    let previous: MoodArcPoint | null = null;
    for (const point of arc.points) {
      if (previous && point.segmentIndex !== previous.segmentIndex) {
        lines.push(
          `— ${point.daysSincePreviousPoint} days with no tagged entry —`,
        );
      }
      const parts: string[] = [];
      if (point.moods.length > 0) parts.push(point.moods.join(", "));
      if (point.energyLabel) parts.push(`energy: ${point.energyLabel}`);
      if (point.energyRating !== null) parts.push(`energy mark: ${point.energyRating}/5`);
      lines.push(`${point.dateKey} — ${parts.join(" · ")}`);
      previous = point;
    }
  }
  if (arc.observations.length > 0) {
    lines.push("", ...arc.observations.map((o) => `- ${o}`));
  }
  return lines.join("\n");
}
