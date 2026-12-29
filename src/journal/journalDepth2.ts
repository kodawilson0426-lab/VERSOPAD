/*
 * VersoPad journal depth 2 (wave 7, lane 6) — pure functions, no I/O.
 *
 * Builds on journal.ts / journalDepth.ts without changing them.
 * Three pieces:
 *
 * 1. Mood/energy trends from WRITER-TAGGED marks only. A mood or
 *    energy value exists here only when the writer explicitly put it
 *    on the entry — a `mood` / `energy` field, or a namespaced tag
 *    (`mood:calm`, `energy:steady`, `energy:4`). Entry titles and
 *    body text are NEVER read for mood: there is no sentiment
 *    inference, no diagnosis, no health interpretation anywhere in
 *    this file. Output is descriptive counting ("you tagged X on n
 *    of m tagged entries"), with sample sizes stated, and untagged
 *    entries are reported as untagged — they say nothing either way.
 * 2. Gratitude and letter methods with original prompts written for
 *    VersoPad (deeper variants than the depth-1 catalog entries).
 *    Letters are not sent by default; sending is always a separate,
 *    later decision by the writer, outside this module.
 * 3. A yearly review builder: counts, months, seasons, tags,
 *    writer-tagged mood/energy, and representative entries for one
 *    calendar year, plus reflection prompts and a plain-text
 *    scaffold. It assembles what the writer recorded; it does not
 *    invent a narrative about the year.
 *
 * Private means private, as in depth 1: a private or locked entry's
 * tags, title, and words are never read by anything here. Private
 * entries contribute existence counts only, and every exclusion is
 * counted and stated in the returned label, never silent.
 */

import {
  addDays,
  collectTags,
  dateKey,
  daysBetween,
  isDateKey,
  isPrivateForAnalytics,
  todayKey,
  type JournalEntry,
  type TagCount,
} from "./journal";
import {
  seasonOf,
  type JournalMethodPrompt,
  type JournalTemplateSection,
} from "./journalDepth";

// ---------------------------------------------------------------------------
// writer-tagged mood / energy: the input contract
// ---------------------------------------------------------------------------

/**
 * An entry as depth 2 reads it. `mood` / `energy` / `methodId` are
 * optional writer-set fields; the same information can instead ride
 * in `tags` as `mood:<word>`, `energy:<word-or-1-to-5>`, and
 * `method:<id>`. Energy is either the writer's own word ("steady",
 * "wired", "flat") or the writer's own 1–5 mark. Word labels are
 * never converted into numbers here — the writer's vocabulary stays
 * the writer's.
 */
export interface JournalDepth2Entry extends JournalEntry {
  mood?: string | readonly string[];
  energy?: string | number;
  methodId?: string;
}

export interface WriterMoodEnergy {
  /** Normalized mood words, deduplicated, in the order tagged. */
  moods: string[];
  /** The writer's energy word, or null. */
  energyLabel: string | null;
  /** The writer's own 1–5 energy mark, or null. */
  energyRating: number | null;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
  /** Extra valid energy marks beyond the first (first one wins). */
  extraEnergyTags: string[];
}

const MAX_LABEL_LENGTH = 40;

/**
 * Normalize a writer's mood/energy word: lowercase, spaces and
 * underscores become hyphens, other punctuation is dropped. Returns
 * null for empty, over-long, or punctuation-only input. The word
 * itself is never judged, mapped, or reworded.
 */
export function normalizeMoodLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_LABEL_LENGTH) return null;
  return label;
}

/** Tag a UI can store for a mood word, or null if the word is unusable. */
export function moodTagFor(word: string): string | null {
  const label = normalizeMoodLabel(word);
  return label ? `mood:${label}` : null;
}

/** Tag a UI can store for an energy word or 1–5 mark, or null. */
export function energyTagFor(value: string | number): string | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 1 && value <= 5
      ? `energy:${value}`
      : null;
  }
  const label = normalizeMoodLabel(value);
  return label ? `energy:${label}` : null;
}

function parseEnergyValue(
  value: string | number,
): { label: string | null; rating: number | null } | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 1 && value <= 5
      ? { label: null, rating: value }
      : null;
  }
  const trimmed = value.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const rating = Number(trimmed);
    return rating >= 1 && rating <= 5 ? { label: null, rating } : null;
  }
  const label = normalizeMoodLabel(trimmed);
  return label ? { label, rating: null } : null;
}

/**
 * Read the writer's explicit mood/energy marks off one entry.
 * Only the `mood` / `energy` fields and `mood:` / `energy:` tags
 * are consulted — title and body text are never scanned, so an
 * entry full of feeling-words but no tags reads as untagged.
 * Private/locked entries return empty with `withheldPrivate: true`,
 * even if the caller passes fields or tags for them.
 */
export function extractWriterMoodEnergy(
  entry: JournalDepth2Entry,
): WriterMoodEnergy {
  const empty: WriterMoodEnergy = {
    moods: [],
    energyLabel: null,
    energyRating: null,
    withheldPrivate: false,
    invalidTags: [],
    extraEnergyTags: [],
  };
  if (isPrivateForAnalytics(entry)) {
    return { ...empty, withheldPrivate: true };
  }

  const moods: string[] = [];
  const invalidTags: string[] = [];
  const extraEnergyTags: string[] = [];
  const energyHolder: { value: { label: string | null; rating: number | null } | null } = { value: null };

  const addMood = (raw: string, source: string) => {
    const label = normalizeMoodLabel(raw);
    if (!label) invalidTags.push(source);
    else if (!moods.includes(label)) moods.push(label);
  };
  const addEnergy = (value: string | number, source: string) => {
    const parsed = parseEnergyValue(value);
    if (!parsed) invalidTags.push(source);
    else if (energyHolder.value) extraEnergyTags.push(source);
    else energyHolder.value = parsed;
  };

  // Explicit fields first: they win over tags for energy, and union
  // with tags for mood (a writer may tag more than one mood word).
  if (entry.mood !== undefined) {
    const fieldMoods = Array.isArray(entry.mood) ? entry.mood : [entry.mood];
    for (const raw of fieldMoods) {
      if (typeof raw === "string") addMood(raw, "mood (field)");
      else invalidTags.push("mood (field)");
    }
  }
  if (entry.energy !== undefined) addEnergy(entry.energy, "energy (field)");

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match = /^(mood|energy)\s*[:=]\s*(.*)$/i.exec(tag);
    if (!match) continue; // an ordinary tag; not ours to interpret
    const [, kind, value] = match;
    if (kind.toLowerCase() === "mood") addMood(value, tag);
    else addEnergy(value, tag);
  }

  return {
    moods,
    energyLabel: energyHolder.value?.label ?? null,
    energyRating: energyHolder.value?.rating ?? null,
    withheldPrivate: false,
    invalidTags,
    extraEnergyTags,
  };
}

/** The writer-tagged method id (`methodId` field or `method:` tag). */
function extractMethodId(entry: JournalDepth2Entry): string | null {
  if (isPrivateForAnalytics(entry)) return null;
  const fromField =
    typeof entry.methodId === "string" ? normalizeMoodLabel(entry.methodId) : null;
  if (fromField) return fromField;
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const match = /^method\s*[:=]\s*(.*)$/i.exec(rawTag.trim().replace(/^#+/, ""));
    if (match) return normalizeMoodLabel(match[1]);
  }
  return null;
}

// ---------------------------------------------------------------------------
// descriptive mood/energy trends
// ---------------------------------------------------------------------------

export type TrendBucket = "week" | "month";

export interface LabelCount {
  label: string;
  count: number;
  /** count / tagged entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface EnergyRatingSummary {
  count: number;
  mean: number;
  min: number;
  max: number;
}

export interface MoodEnergyPeriod {
  /** "2026-12" for months; the Monday's date key for weeks. */
  key: string;
  label: string;
  start: string;
  end: string;
  /** Counted (non-private) entries in the period. */
  entries: number;
  moodTaggedEntries: number;
  energyTaggedEntries: number;
  moods: LabelCount[];
  energyLabels: LabelCount[];
  energyRating: EnergyRatingSummary | null;
}

export interface MoodShift {
  label: string;
  earlierShare: number;
  laterShare: number;
  /** laterShare − earlierShare, in share points (0–1 scale). */
  delta: number;
}

export interface MoodEnergyComparison {
  /** First day of the later half. */
  splitDate: string;
  earlierMoodTaggedEntries: number;
  laterMoodTaggedEntries: number;
  moodShifts: MoodShift[];
  /** Later mean − earlier mean of the writer's 1–5 marks, or null. */
  energyRatingDelta: number | null;
}

export interface MoodEnergyTrends {
  bucket: TrendBucket;
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose tags were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, tags unread. */
  privateExcluded: number;
  /** Entries dated after today, excluded from the range entirely. */
  futureExcluded: number;
  moodTaggedEntries: number;
  energyTaggedEntries: number;
  /** Counted entries with neither mark. They say nothing either way. */
  untaggedEntries: number;
  invalidTagCount: number;
  /** Distinct mood words the writer used. */
  moodVocabularySize: number;
  moods: LabelCount[];
  energyLabels: LabelCount[];
  energyRating: EnergyRatingSummary | null;
  /** Contiguous periods, oldest first, empty periods included. */
  periods: MoodEnergyPeriod[];
  /** Periods dropped from the front by the safety cap, if any. */
  truncatedPeriods: number;
  /** Mood word × energy word pairs on the same entry, most-used first. */
  coOccurrence: Array<{ mood: string; energyLabel: string; count: number }>;
  /** Index 0 = Sunday. Tagged-entry counts and top mood word. */
  byWeekday: Array<{
    weekday: number;
    label: string;
    moodTaggedEntries: number;
    energyTaggedEntries: number;
    topMood: { label: string; count: number } | null;
  }>;
  comparison: MoodEnergyComparison | null;
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  /** Honest one-line label for the view. */
  label: string;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;
const WEEKDAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
] as const;
/** Safety cap on generated periods (~30 years of months, ~7 of weeks). */
const MAX_PERIODS = 366;

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
const round2 = (n: number): number => Math.round(n * 100) / 100;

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

/** Monday of the week containing a date key. */
function weekStartOf(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const mondayOffset = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return addDays(key, -mondayOffset);
}

function periodBounds(
  bucket: TrendBucket,
  from: string,
  to: string,
): { bounds: Array<{ key: string; label: string; start: string; end: string }>; truncated: number } {
  const out: Array<{ key: string; label: string; start: string; end: string }> = [];
  // Count arithmetically first so an over-long span keeps the MOST
  // RECENT periods, never an arbitrary early slice.
  const total =
    bucket === "month"
      ? (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
        (Number(to.slice(5, 7)) - Number(from.slice(5, 7))) +
        1
      : Math.floor(daysBetween(weekStartOf(from), to) / 7) + 1;
  const truncated = Math.max(0, total - MAX_PERIODS);
  if (bucket === "month") {
    const startMonth = new Date(
      Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1 + truncated, 1),
    );
    let cursor = `${startMonth.getUTCFullYear()}-${String(startMonth.getUTCMonth() + 1).padStart(2, "0")}-01`;
    while (cursor <= to) {
      const [y, m] = [Number(cursor.slice(0, 4)), Number(cursor.slice(5, 7))];
      const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
      out.push({
        key: cursor.slice(0, 7),
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        start: cursor,
        end: addDays(next, -1),
      });
      cursor = next;
    }
  } else {
    let cursor = addDays(weekStartOf(from), truncated * 7);
    while (cursor <= to) {
      out.push({
        key: cursor,
        label: `Week of ${cursor}`,
        start: cursor,
        end: addDays(cursor, 6),
      });
      cursor = addDays(cursor, 7);
    }
  }
  return { bounds: out, truncated };
}

interface TaggedEntry {
  dateKey: string;
  marks: WriterMoodEnergy;
}

/**
 * Descriptive trends over the writer's own mood/energy marks.
 * Range defaults to the first-to-last counted entry day; `from`/`to`
 * (inclusive date keys) widen or narrow it, and periods between are
 * shown even when empty — an empty period means no tagged entries
 * there, nothing more. Future-dated entries are excluded and
 * counted. The earlier/later comparison splits the tagged span at
 * its midpoint and needs at least 3 mood-tagged entries per side
 * and a span of at least 14 days, so small samples stay undescribed
 * rather than dressed up as a pattern.
 */
export function moodEnergyTrends(
  entries: readonly JournalDepth2Entry[],
  options: {
    bucket?: TrendBucket;
    from?: string;
    to?: string;
    today?: string;
    timeZone?: string;
  } = {},
): MoodEnergyTrends {
  const bucket: TrendBucket = options.bucket === "week" ? "week" : "month";
  const today = options.today ?? todayKey(options.timeZone);
  const fromBound = options.from && isDateKey(options.from) ? options.from : null;
  const toBound = options.to && isDateKey(options.to) ? options.to : null;
  const inverted = fromBound !== null && toBound !== null && fromBound > toBound;

  let futureExcluded = 0;
  let entriesInRange = 0;
  let privateExcluded = 0;
  let invalidTagCount = 0;
  const tagged: TaggedEntry[] = [];
  let countedEntries = 0;

  for (const entry of entries) {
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
    tagged.push({ dateKey: key, marks });
  }
  tagged.sort((a, b) => (a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : 0));

  const moodCounts = new Map<string, number>();
  const energyCounts = new Map<string, number>();
  const ratings: number[] = [];
  const pairCounts = new Map<string, { mood: string; energyLabel: string; count: number }>();
  let moodTaggedEntries = 0;
  let energyTaggedEntries = 0;
  let untaggedEntries = 0;
  const weekday = WEEKDAY_NAMES.map((label, weekdayIndex) => ({
    weekday: weekdayIndex,
    label,
    moodTaggedEntries: 0,
    energyTaggedEntries: 0,
    moodCounts: new Map<string, number>(),
  }));

  for (const { dateKey: key, marks } of tagged) {
    const hasMood = marks.moods.length > 0;
    const hasEnergy = marks.energyLabel !== null || marks.energyRating !== null;
    if (hasMood) moodTaggedEntries++;
    if (hasEnergy) energyTaggedEntries++;
    if (!hasMood && !hasEnergy) untaggedEntries++;
    for (const mood of marks.moods) {
      moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
      if (marks.energyLabel) {
        const pairKey = `${mood}\u0000${marks.energyLabel}`;
        const pair = pairCounts.get(pairKey) ?? { mood, energyLabel: marks.energyLabel, count: 0 };
        pair.count++;
        pairCounts.set(pairKey, pair);
      }
    }
    if (marks.energyLabel) {
      energyCounts.set(marks.energyLabel, (energyCounts.get(marks.energyLabel) ?? 0) + 1);
    }
    if (marks.energyRating !== null) ratings.push(marks.energyRating);
    const [y, m, d] = key.split("-").map(Number);
    const dayBucket = weekday[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    if (hasMood) dayBucket.moodTaggedEntries++;
    if (hasEnergy) dayBucket.energyTaggedEntries++;
    for (const mood of marks.moods) {
      dayBucket.moodCounts.set(mood, (dayBucket.moodCounts.get(mood) ?? 0) + 1);
    }
  }

  const moods = labelCounts(moodCounts, moodTaggedEntries);
  const energyLabels = labelCounts(energyCounts, energyTaggedEntries);
  const energyRating = ratingSummary(ratings);
  const coOccurrence = [...pairCounts.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.mood.localeCompare(b.mood) ||
        a.energyLabel.localeCompare(b.energyLabel),
    )
    .slice(0, 12);

  // Periods: contiguous, empty ones included, capped from the front.
  let periods: MoodEnergyPeriod[] = [];
  let truncatedPeriods = 0;
  let from: string | null = null;
  let to: string | null = null;
  if (!inverted && (tagged.length > 0 || (fromBound && toBound))) {
    from = fromBound ?? tagged[0].dateKey;
    to = toBound ?? tagged[tagged.length - 1].dateKey;
    if (to > today) to = today;
    if (from > to) {
      // Bounds entirely in the future (or clamped past each other):
      // no periods, and no inverted range reported.
      from = null;
      to = null;
    } else {
      const { bounds, truncated } = periodBounds(bucket, from, to);
      truncatedPeriods = truncated;
      periods = bounds.map((bound) => {
        const inPeriod = tagged.filter(
          (t) => t.dateKey >= bound.start && t.dateKey <= bound.end,
        );
        const pMoodCounts = new Map<string, number>();
        const pEnergyCounts = new Map<string, number>();
        const pRatings: number[] = [];
        let pMoodTagged = 0;
        let pEnergyTagged = 0;
        for (const { marks } of inPeriod) {
          if (marks.moods.length > 0) pMoodTagged++;
          if (marks.energyLabel !== null || marks.energyRating !== null) pEnergyTagged++;
          for (const mood of marks.moods) {
            pMoodCounts.set(mood, (pMoodCounts.get(mood) ?? 0) + 1);
          }
          if (marks.energyLabel) {
            pEnergyCounts.set(marks.energyLabel, (pEnergyCounts.get(marks.energyLabel) ?? 0) + 1);
          }
          if (marks.energyRating !== null) pRatings.push(marks.energyRating);
        }
        return {
          ...bound,
          entries: inPeriod.length,
          moodTaggedEntries: pMoodTagged,
          energyTaggedEntries: pEnergyTagged,
          moods: labelCounts(pMoodCounts, pMoodTagged),
          energyLabels: labelCounts(pEnergyCounts, pEnergyTagged),
          energyRating: ratingSummary(pRatings),
        };
      });
    }
  }

  // Earlier/later comparison over the mood-tagged span.
  let comparison: MoodEnergyComparison | null = null;
  const moodTagged = tagged.filter((t) => t.marks.moods.length > 0);
  if (moodTagged.length >= 6) {
    const first = moodTagged[0].dateKey;
    const last = moodTagged[moodTagged.length - 1].dateKey;
    const span = daysBetween(first, last);
    if (span >= 14) {
      const splitDate = addDays(first, Math.floor(span / 2) + 1);
      const earlier = moodTagged.filter((t) => t.dateKey < splitDate);
      const later = moodTagged.filter((t) => t.dateKey >= splitDate);
      if (earlier.length >= 3 && later.length >= 3) {
        const shareIn = (group: TaggedEntry[], label: string) =>
          round4(group.filter((t) => t.marks.moods.includes(label)).length / group.length);
        const moodShifts = moods
          .map(({ label }) => {
            const earlierShare = shareIn(earlier, label);
            const laterShare = shareIn(later, label);
            return { label, earlierShare, laterShare, delta: round4(laterShare - earlierShare) };
          })
          .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.label.localeCompare(b.label))
          .slice(0, 5);
        const earlierRatings = tagged
          .filter((t) => t.dateKey < splitDate && t.marks.energyRating !== null)
          .map((t) => t.marks.energyRating as number);
        const laterRatings = tagged
          .filter((t) => t.dateKey >= splitDate && t.marks.energyRating !== null)
          .map((t) => t.marks.energyRating as number);
        const earlierMean = ratingSummary(earlierRatings);
        const laterMean = ratingSummary(laterRatings);
        comparison = {
          splitDate,
          earlierMoodTaggedEntries: earlier.length,
          laterMoodTaggedEntries: later.length,
          moodShifts,
          energyRatingDelta:
            earlierRatings.length >= 3 && laterRatings.length >= 3 && earlierMean && laterMean
              ? round2(laterMean.mean - earlierMean.mean)
              : null,
        };
      }
    }
  }

  const observations: string[] = [];
  if (inverted) {
    observations.push("The date range starts after it ends, so nothing can fall inside it.");
  } else if (countedEntries === 0) {
    observations.push(
      "No counted entries in this range yet. Tag a mood or energy word on an entry and it will appear here, in your own words.",
    );
  } else {
    const pct = Math.round((moodTaggedEntries / countedEntries) * 100);
    observations.push(
      `You tagged a mood on ${moodTaggedEntries} of ${countedEntries} counted ${countedEntries === 1 ? "entry" : "entries"} (${pct}%). Untagged entries say nothing either way.`,
    );
    if (moods.length > 0) {
      const top = moods[0];
      observations.push(
        `Most-used mood word: “${top.label}”, on ${top.count} of ${moodTaggedEntries} mood-tagged ${moodTaggedEntries === 1 ? "entry" : "entries"}. You have used ${moods.length} different mood ${moods.length === 1 ? "word" : "words"} in this range.`,
      );
    }
    if (energyRating) {
      observations.push(
        `Your own 1–5 energy marks average ${energyRating.mean} across ${energyRating.count} ${energyRating.count === 1 ? "entry" : "entries"} (lowest ${energyRating.min}, highest ${energyRating.max}).`,
      );
    } else if (energyLabels.length > 0) {
      const top = energyLabels[0];
      observations.push(
        `Most-used energy word: “${top.label}”, on ${top.count} of ${energyTaggedEntries} energy-tagged ${energyTaggedEntries === 1 ? "entry" : "entries"}.`,
      );
    }
    if (coOccurrence.length > 0 && coOccurrence[0].count >= 2) {
      const pair = coOccurrence[0];
      observations.push(
        `“${pair.mood}” and “${pair.energyLabel}” appear together on ${pair.count} entries. That is a count of tags you chose, not a cause.`,
      );
    }
    const shift = comparison?.moodShifts[0];
    if (comparison && shift && Math.abs(shift.delta) >= 0.1) {
      observations.push(
        `“${shift.label}” appears on ${Math.round(shift.earlierShare * 100)}% of mood-tagged entries before ${comparison.splitDate} and ${Math.round(shift.laterShare * 100)}% from that date on. A description of your tags, in your words.`,
      );
    }
  }

  const labelParts = [
    "Mood and energy come only from marks you tagged yourself; entry text is never read for them.",
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${privateExcluded === 1 ? "entry is" : "entries are"} counted as written, but their tags are never read.`,
    );
  }
  if (futureExcluded > 0) {
    labelParts.push(
      `${futureExcluded} future-dated ${futureExcluded === 1 ? "entry is" : "entries are"} not included yet.`,
    );
  }
  if (invalidTagCount > 0) {
    labelParts.push(
      `${invalidTagCount} mood/energy ${invalidTagCount === 1 ? "tag" : "tags"} could not be read (empty, over-long, or a mark outside 1–5).`,
    );
  }
  if (truncatedPeriods > 0) {
    labelParts.push(`Showing the most recent ${MAX_PERIODS} periods; ${truncatedPeriods} earlier periods are not shown.`);
  }

  return {
    bucket,
    from,
    to,
    entriesInRange,
    countedEntries,
    privateExcluded,
    futureExcluded,
    moodTaggedEntries,
    energyTaggedEntries,
    untaggedEntries,
    invalidTagCount,
    moodVocabularySize: moods.length,
    moods,
    energyLabels,
    energyRating,
    periods,
    truncatedPeriods,
    coOccurrence,
    byWeekday: weekday.map(({ moodCounts: counts, ...rest }) => {
      const top = labelCounts(counts, rest.moodTaggedEntries)[0];
      return { ...rest, topMood: top ? { label: top.label, count: top.count } : null };
    }),
    comparison,
    observations,
    label: labelParts.join(" "),
  };
}

// ---------------------------------------------------------------------------
// gratitude & letter methods (original authored data)
// ---------------------------------------------------------------------------

export type GratitudeLetterKind = "gratitude" | "letter";

export interface GratitudeLetterMethod {
  id: string;
  kind: GratitudeLetterKind;
  name: string;
  summary: string;
  /** The situation this variant fits, in plain language. */
  whenItFits: string;
  howItWorks: readonly string[];
  sessionMinutes: { min: number; max: number };
  /**
   * Letters only: what happens to the letter. Always the writer's
   * separate, later decision — nothing here sends anything.
   */
  delivery?: string;
  /** Honest care note: where this practice can rub. */
  caution: string;
  /** Honest evidence note. No clinical claims, ever. */
  evidenceNote: string;
  prompts: readonly JournalMethodPrompt[];
  template: readonly JournalTemplateSection[];
}

const p = (id: string, text: string): JournalMethodPrompt => ({ id, text });
const s = (heading: string, hint: string): JournalTemplateSection => ({ heading, hint });

const GRATITUDE_EVIDENCE =
  "Studies of gratitude writing report modest average changes in mood for some people, with wide variation. It is a reflective practice, not a treatment for anything.";
const LETTER_EVIDENCE =
  "A reflective writing practice with a long history in journals and letters. No clinical claims are made for it here.";

export const GRATITUDE_LETTER_METHODS: readonly GratitudeLetterMethod[] = [
  {
    id: "gratitude-specific-three",
    kind: "gratitude",
    name: "Three specific things",
    summary: "Three good things from the last day or so, each pinned to a concrete detail and how it reached you.",
    whenItFits: "An ordinary day you want to look at more closely before it blurs.",
    howItWorks: [
      "Pick three things; small and unglamorous is the point.",
      "For each, write the detail that makes it real: the place, the person, the exact moment.",
      "Add one line on how it came to you — luck, effort, someone else's hands.",
    ],
    sessionMinutes: { min: 5, max: 15 },
    caution: "If three feels like a stretch today, one specific thing is a complete entry.",
    evidenceNote: GRATITUDE_EVIDENCE,
    prompts: [
      p("grat2-specific-1", "What is one thing that went right in the last day, and what is the smallest detail of it you can still picture?"),
      p("grat2-specific-2", "What did you eat, hear, or walk past recently that was quietly good? Describe it like evidence."),
      p("grat2-specific-3", "Which ordinary comfort did you use today without thinking — heat, light, a working tap? What does it take for it to be there?"),
      p("grat2-specific-4", "What almost went wrong recently and then did not? Who or what steadied it?"),
    ],
    template: [
      s("One", "The thing, its detail, and how it reached you."),
      s("Two", "From a different corner of the day."),
      s("Three", "The one you nearly skipped for being too small."),
    ],
  },
  {
    id: "gratitude-person-exact-help",
    kind: "gratitude",
    name: "The person and the exact help",
    summary: "One person, one exact thing they did, and what it changed in your day or your life.",
    whenItFits: "Someone helped and the thanks in the moment did not cover it — or never got said.",
    howItWorks: [
      "Name the person and the exact action, not a general quality.",
      "Write what it made possible, spared you, or taught you.",
      "Decide separately whether any of this becomes a message. The entry stands either way.",
    ],
    sessionMinutes: { min: 5, max: 20 },
    caution: "Gratitude toward someone complicated is allowed to be complicated; write both parts.",
    evidenceNote: GRATITUDE_EVIDENCE,
    prompts: [
      p("grat2-person-1", "Who did a specific thing for you recently? Write the action in one sentence, then what it changed."),
      p("grat2-person-2", "Whose unseen work keeps some part of your life running? What would break without it?"),
      p("grat2-person-3", "What did someone teach you — deliberately or by example — that you still use every week?"),
      p("grat2-person-4", "Who believed something about you before you did? What did their belief let you attempt?"),
    ],
    template: [
      s("Who", "The person, named."),
      s("What they did", "The exact action, plainly."),
      s("What it changed", "What it made possible or spared you."),
    ],
  },
  {
    id: "gratitude-then-and-now",
    kind: "gratitude",
    name: "Then and now",
    summary: "Set something you have now beside the time when you did not — a skill, a room, a steadier week.",
    whenItFits: "Progress feels invisible and you want the longer view, in facts.",
    howItWorks: [
      "Choose one thing that is ordinary now and was not always.",
      "Describe the earlier version of your life around it, concretely.",
      "Name what carried you between the two: people, work, luck, time.",
    ],
    sessionMinutes: { min: 10, max: 25 },
    caution: "This is a comparison with your own past, not with anyone else's present.",
    evidenceNote: GRATITUDE_EVIDENCE,
    prompts: [
      p("grat2-then-1", "What can you do now without thinking that once took real effort or fear? When did it turn ordinary?"),
      p("grat2-then-2", "What do you own, rent, or have access to now that a younger you would have stared at?"),
      p("grat2-then-3", "Which hard season have you come through? What is one thing from ordinary life now that season did not allow?"),
      p("grat2-then-4", "What relationship in your life is steadier than it used to be? What made it so?"),
    ],
    template: [
      s("Now", "The ordinary thing, as it stands today."),
      s("Then", "How it was before, in concrete detail."),
      s("What carried me", "People, work, luck, time — honestly apportioned."),
    ],
  },
  {
    id: "gratitude-hard-day",
    kind: "gratitude",
    name: "Gratitude on a hard day",
    summary: "On a rough day, look for what held — without pretending the day was other than it was.",
    whenItFits: "A hard day, and only if you want to. Skipping this is always a fine choice.",
    howItWorks: [
      "Name the hard part first, plainly. It does not get edited out.",
      "Then look for what held: a person, a routine, your own persistence, a small mercy.",
      "Both parts stay on the page. Neither cancels the other.",
    ],
    sessionMinutes: { min: 5, max: 15 },
    caution: "No forced silver lining. If nothing comes, write that; it is an honest entry.",
    evidenceNote:
      "Offered as a reflective option, without claims. Forced positivity helps no one; this variant is built to avoid it.",
    prompts: [
      p("grat2-hard-1", "What was hard today, stated plainly? And underneath it, what held?"),
      p("grat2-hard-2", "Who or what made a hard stretch even slightly more bearable? What exactly did they do?"),
      p("grat2-hard-3", "What did you manage today that the day made difficult? Give yourself the factual credit."),
      p("grat2-hard-4", "What is one thing that is still true and still good, even with everything else going on?"),
    ],
    template: [
      s("The hard part", "Plainly, without softening."),
      s("What held", "A person, a routine, a small mercy, your own persistence."),
      s("Still true", "One good thing that remains true alongside it."),
    ],
  },
  {
    id: "letter-unsent-full",
    kind: "letter",
    name: "The unsent letter, in full",
    summary: "The whole unedited version, addressed to the person, written to be written — not sent.",
    whenItFits: "Something unsaid is taking up room and the real conversation is impossible, unwise, or not yet.",
    howItWorks: [
      "Address it to them and write the unedited version first, fairness optional.",
      "Stop when it is all on the page, however long that takes.",
      "Any decision about sending belongs to a different day and a shorter letter.",
    ],
    sessionMinutes: { min: 10, max: 40 },
    delivery: "Not sent. That is the design, not a delay.",
    caution: "Write it somewhere private. Rereading is optional; some letters do their work once.",
    evidenceNote: LETTER_EVIDENCE,
    prompts: [
      p("letter2-unsent-1", "Dear —, here is the part I keep rehearsing. Write the rehearsal down instead of performing it again."),
      p("letter2-unsent-2", "What would you say if there were no consequences and no reply? Say all of it, in order."),
      p("letter2-unsent-3", "Write the letter that starts with the sentence you have been avoiding. Follow where it goes."),
      p("letter2-unsent-4", "What do you wish they understood about your side? Write it as if understanding were guaranteed."),
    ],
    template: [
      s("Dear …", "The unedited version, whole."),
      s("What I actually want known", "Optional, later, shorter. A different letter."),
    ],
  },
  {
    id: "letter-future-self",
    kind: "letter",
    name: "Letter to a future self",
    summary: "A message forward in time: where you are, what you hope, what you want remembered accurately.",
    whenItFits: "A birthday, a new year, a move, a beginning — or an ordinary Tuesday worth reporting from.",
    howItWorks: [
      "Pick the date it is for: a year on, five years, a specific morning.",
      "Report the present honestly: circumstances, hopes, open questions.",
      "Ask the future self the questions only they can answer.",
    ],
    sessionMinutes: { min: 10, max: 30 },
    delivery: "Kept, and opened on the date you chose — by you.",
    caution: "Write hopes as hopes, not assignments. Future-you owes present-you honesty, not obedience.",
    evidenceNote: LETTER_EVIDENCE,
    prompts: [
      p("letter2-future-1", "Dear future me: here is where things stand. What do you most want them to know is true right now?"),
      p("letter2-future-2", "What are you in the middle of that will look different from the other side? Describe the middle."),
      p("letter2-future-3", "What do you hope feels ordinary by then that feels hard today? What are you doing about it now?"),
      p("letter2-future-4", "Write the letter to open on a hard day. What does that version of you most need to hear, from you?"),
    ],
    template: [
      s("Where things stand", "Circumstances, honestly reported."),
      s("What I hope", "Hopes, named as hopes."),
      s("Questions for you", "What only the future self can answer."),
    ],
  },
  {
    id: "letter-past-self",
    kind: "letter",
    name: "Letter to a past self",
    summary: "Write back to yourself at a specific earlier moment, with what you know now and what you still do not.",
    whenItFits: "An old memory keeps surfacing, or you catch yourself judging a younger you with today's information.",
    howItWorks: [
      "Choose a specific moment, not a whole era. Picture the room.",
      "Say what they could not have known, and what they got right anyway.",
      "Leave the advice gentle. They were doing their best with their information.",
    ],
    sessionMinutes: { min: 10, max: 30 },
    delivery: "Not sent — it cannot be. That is part of its honesty.",
    caution: "If the moment is a painful one, stopping early is a complete entry.",
    evidenceNote: LETTER_EVIDENCE,
    prompts: [
      p("letter2-past-1", "Pick a specific day from years ago. What would you tell yourself that morning, knowing the day ahead?"),
      p("letter2-past-2", "What did a younger you worry about that turned out differently? Write them the update."),
      p("letter2-past-3", "Where were you too hard on yourself back then? Write the fairer account now."),
      p("letter2-past-4", "What did past-you do — a choice, a kindness, a stubborn run of persistence — that present-you is grateful for? Thank them properly."),
    ],
    template: [
      s("Dear …", "The moment, pictured, and who you were in it."),
      s("What you could not know", "The information that only came later."),
      s("What you got right", "Credit where it is due."),
    ],
  },
  {
    id: "letter-thank-you",
    kind: "letter",
    name: "The thank-you letter",
    summary: "A full letter of thanks to one person, specific enough that only they could receive it.",
    whenItFits: "Gratitude with a name on it — whether or not it is ever delivered.",
    howItWorks: [
      "Name the exact thing they did and when.",
      "Say what it changed, then and since.",
      "Decide about delivering it separately. An undelivered letter still counts as written.",
    ],
    sessionMinutes: { min: 10, max: 25 },
    delivery: "Your choice, later. Writing it and sending it are two decisions.",
    caution: "Specific beats grand. One true detail outweighs a page of praise.",
    evidenceNote:
      "Gratitude letters are a studied reflective practice with modest average effects for some writers; no outcome is promised here.",
    prompts: [
      p("letter2-thanks-1", "Who changed something for you and may not know it? Write the letter that tells them exactly how."),
      p("letter2-thanks-2", "Thank someone for a small, specific thing. Why did that small thing land the way it did?"),
      p("letter2-thanks-3", "Write to a teacher, mentor, or stranger whose one sentence stayed with you. Quote it back to them."),
      p("letter2-thanks-4", "Thank someone for who they were during a hard stretch, not just what they did."),
    ],
    template: [
      s("Dear …", "Who this is for."),
      s("What you did", "The exact action, with its moment."),
      s("What it changed", "Then, and since."),
    ],
  },
  {
    id: "letter-apology-draft",
    kind: "letter",
    name: "The apology draft",
    summary: "Draft the apology on paper first: what happened, your part in it, what repair could look like.",
    whenItFits: "You owe someone an apology and want the words right before any conversation.",
    howItWorks: [
      "State what happened and your part in it, without excuses doing the talking.",
      "Name the impact as best you understand it; leave room to be corrected.",
      "Write what repair or change you are actually offering. Then sit with the draft before deciding anything.",
    ],
    sessionMinutes: { min: 10, max: 30 },
    delivery: "A draft. Sending, speaking, or not — decided later, when calm.",
    caution: "An apology asks nothing back, including forgiveness. If the draft demands a response, keep drafting.",
    evidenceNote: LETTER_EVIDENCE,
    prompts: [
      p("letter2-apology-1", "What happened, in plain facts? Where exactly was your part in it?"),
      p("letter2-apology-2", "How do you think it landed on them? Write their likely version before your own."),
      p("letter2-apology-3", "What repair is actually in your power — restitution, changed behavior, space? Offer only what is real."),
      p("letter2-apology-4", "What would you do differently now, specifically? Write the sentence you would say out loud."),
    ],
    template: [
      s("What happened", "Plain facts, your part named."),
      s("How it likely landed", "Their side, as best you understand it."),
      s("Repair", "What you are offering, concretely."),
    ],
  },
  {
    id: "letter-goodbye",
    kind: "letter",
    name: "The goodbye letter",
    summary: "A closing letter — to a person, a place, a chapter, a version of your life — said properly, on paper.",
    whenItFits: "Something has ended or is ending and the ending deserves words, not just drift.",
    howItWorks: [
      "Name what is ending and what it was, honestly, good and hard.",
      "Say what you are taking with you and what you are leaving.",
      "End it deliberately. A last line you choose beats a fade you did not.",
    ],
    sessionMinutes: { min: 10, max: 40 },
    delivery: "Usually not sent. The closing is for the writer.",
    caution: "Grief-adjacent writing can stir things up. Short sittings and stopping early are built in.",
    evidenceNote:
      "A reflective practice, offered without clinical claims. It is not therapy and does not replace support from people or professionals.",
    prompts: [
      p("letter2-goodbye-1", "What is ending? Write its history in a page: how it began, what it gave, how it changed."),
      p("letter2-goodbye-2", "What are you taking with you from this chapter, and what are you deliberately setting down?"),
      p("letter2-goodbye-3", "Write the last conversation you will not have. What are the final things that need saying?"),
      p("letter2-goodbye-4", "Thank it, blame it, forgive it — in whatever proportion is honest — then write the closing line."),
    ],
    template: [
      s("What this was", "The chapter, honestly told."),
      s("Taking with me", "What stays yours."),
      s("Leaving here", "What you are setting down."),
      s("Closing line", "Chosen, deliberate."),
    ],
  },
  {
    id: "letter-to-a-place",
    kind: "letter",
    name: "Letter to a place",
    summary: "Address a place that shaped you — a house, a street, a town, a room — as if it could read.",
    whenItFits: "A place is loaded with memory and ordinary description is not reaching it.",
    howItWorks: [
      "Address the place directly. Describe it as it was when it mattered.",
      "Tell it what happened there and what it made of you.",
      "Say whether you would go back, and what you would look for first.",
    ],
    sessionMinutes: { min: 10, max: 25 },
    delivery: "Not sent. Places keep their own counsel.",
    caution: "Memory edits. Write the version you carry; note where you are unsure.",
    evidenceNote: LETTER_EVIDENCE,
    prompts: [
      p("letter2-place-1", "Dear — (the house, the street, the town): what do you remember about me that I have forgotten?"),
      p("letter2-place-2", "Describe the place at the hour it was most itself. What did it sound and smell like?"),
      p("letter2-place-3", "What happened there that still shapes your choices? Tell the place what it did."),
      p("letter2-place-4", "If you walked back in tomorrow, what would you check first — and what do you hope has changed?"),
    ],
    template: [
      s("Dear …", "The place, addressed directly."),
      s("As it was", "The version you carry, in detail."),
      s("What it made of me", "What happened there, and its mark."),
    ],
  },
];

export function gratitudeLetterMethodById(id: string): GratitudeLetterMethod | null {
  return GRATITUDE_LETTER_METHODS.find((m) => m.id === id) ?? null;
}

export function listGratitudeLetterMethods(
  kind?: GratitudeLetterKind,
): GratitudeLetterMethod[] {
  return GRATITUDE_LETTER_METHODS.filter((m) => !kind || m.kind === kind);
}

/**
 * Deterministic prompt for a method on a date: same all day, cycles
 * through the method's prompts with no repeats inside a cycle, and
 * different methods are offset from each other. Null for an unknown
 * method or an invalid date key.
 */
export function gratitudeLetterPromptForDate(
  methodId: string,
  date: string,
): JournalMethodPrompt | null {
  const method = gratitudeLetterMethodById(methodId);
  if (!method || !isDateKey(date)) return null;
  const epochDay = daysBetween("1970-01-01", date);
  const methodOffset = GRATITUDE_LETTER_METHODS.indexOf(method);
  const n = method.prompts.length;
  const index = (((epochDay + methodOffset) % n) + n) % n;
  return method.prompts[index];
}

/**
 * Scaffold text for a new entry in a method's shape, optionally
 * headed by one of its prompts. Null for an unknown method, or for
 * a prompt id that does not belong to the method.
 */
export function scaffoldForGratitudeLetter(
  methodId: string,
  promptId?: string,
): string | null {
  const method = gratitudeLetterMethodById(methodId);
  if (!method) return null;
  let prompt: JournalMethodPrompt | undefined;
  if (promptId !== undefined) {
    prompt = method.prompts.find((candidate) => candidate.id === promptId);
    if (!prompt) return null;
  }
  const head = prompt ? `${prompt.text}\n\n` : "";
  const body = method.template.map((section) => `${section.heading}\n`).join("\n");
  return `${head}${body}`;
}

// ---------------------------------------------------------------------------
// yearly review builder
// ---------------------------------------------------------------------------

export const YEARLY_REVIEW_PROMPTS: readonly JournalMethodPrompt[] = [
  p("year-1", "What are the three moments from this year you would keep if you could only keep three?"),
  p("year-2", "What was the hardest stretch of the year, and what actually carried you through it?"),
  p("year-3", "Who mattered this year — new, returning, or gone? What did each of them change?"),
  p("year-4", "What did you make, finish, or begin this year that you are quietly proud of?"),
  p("year-5", "What did you believe at the start of the year that you no longer believe? What changed it?"),
  p("year-6", "What ordinary routine or small pleasure held the year together more than you noticed at the time?"),
  p("year-7", "What are you carrying into next year on purpose, and what are you setting down at the border?"),
  p("year-8", "Write one paragraph to yourself at the start of this year. What do they most need to hear?"),
];

export interface RepresentativeEntry {
  id: string;
  dateKey: string;
  /** Null for private entries — their titles are never read here. */
  title: string | null;
  /** Null for private entries — their words are never counted. */
  words: number | null;
  private: boolean;
  /** Why this entry was picked, descriptively. */
  reason: string;
}

export interface YearlyReviewMonth {
  month: string; // YYYY-MM
  label: string;
  entries: number;
  days: number;
  /** Words in non-private entries only. */
  words: number;
  privateEntries: number;
  topTags: TagCount[];
  topMood: { label: string; count: number } | null;
}

export interface YearlyReview {
  year: number;
  /** Entries in the year up to today, private included. */
  totalEntries: number;
  daysWritten: number;
  countedEntries: number;
  privateExcluded: number;
  /** Entries in the year dated after today (current year only). */
  futureExcluded: number;
  /** Words across non-private entries only. */
  totalWords: number;
  averageWordsPerCountedEntry: number;
  months: YearlyReviewMonth[];
  seasons: Array<{ key: string; label: string; entries: number; days: number }>;
  topTags: TagCount[];
  /** Writer-tagged method counts (`method:` tags / methodId field). */
  methodCounts: Array<{ methodId: string; count: number }>;
  moodEnergy: MoodEnergyTrends;
  /** First / longest / most-tagged / last, deduplicated, chronological. */
  highlights: RepresentativeEntry[];
  reflectionPrompts: readonly JournalMethodPrompt[];
  observations: string[];
  label: string;
}

const NAMESPACED_TAG = /^(mood|energy|method)\s*[:=]/i;

/** Tag counts with mood:/energy:/method: marks left out — they have
 * their own views and would only mangle into ordinary tags here. */
function ordinaryTagCounts(
  items: ReadonlyArray<{ entry: JournalDepth2Entry }>,
): TagCount[] {
  return collectTags(
    items.map((item) => ({
      ...item.entry,
      tags: (item.entry.tags ?? []).filter(
        (tag) => typeof tag === "string" && !NAMESPACED_TAG.test(tag.trim().replace(/^#+/, "")),
      ),
    })),
  );
}

function countWords(bodyText: string | undefined): number {
  if (!bodyText) return 0;
  return bodyText.split(/\s+/).filter(Boolean).length;
}

/**
 * Build the review for one calendar year. Counts cover entries
 * dated in that year and not after today; a future year yields an
 * empty review with its entries counted as future-dated. Private
 * entries contribute existence (entries, days, months) but never
 * titles, tags, words, or mood/energy marks. Highlights are picked
 * deterministically — first, longest, most-tagged, last — with
 * ties broken by date then id, and each pick states its reason.
 * Returns null for a non-integer or out-of-range year.
 */
export function buildYearlyReview(
  entries: readonly JournalDepth2Entry[],
  year: number,
  options: { today?: string; timeZone?: string } = {},
): YearlyReview | null {
  if (!Number.isInteger(year) || year < 1 || year > 9999) return null;
  const today = options.today ?? todayKey(options.timeZone);
  const yearPrefix = `${String(year).padStart(4, "0")}-`;

  let futureExcluded = 0;
  const inYear: Array<{ entry: JournalDepth2Entry; dateKey: string }> = [];
  for (const entry of entries) {
    const key = dateKey(entry.createdAt, options.timeZone);
    if (!key.startsWith(yearPrefix)) continue;
    if (key > today) {
      futureExcluded++;
      continue;
    }
    inYear.push({ entry, dateKey: key });
  }
  inYear.sort(
    (a, b) =>
      a.entry.createdAt - b.entry.createdAt || a.entry.id.localeCompare(b.entry.id),
  );

  const days = new Set(inYear.map((item) => item.dateKey));
  const counted = inYear.filter((item) => !isPrivateForAnalytics(item.entry));
  const privateExcluded = inYear.length - counted.length;
  const totalWords = counted.reduce(
    (sum, item) => sum + countWords(item.entry.bodyText),
    0,
  );

  const months: YearlyReviewMonth[] = [];
  for (let m = 1; m <= 12; m++) {
    const monthKey = `${yearPrefix}${String(m).padStart(2, "0")}`;
    const monthEntries = inYear.filter((item) => item.dateKey.startsWith(monthKey));
    const monthCounted = monthEntries.filter(
      (item) => !isPrivateForAnalytics(item.entry),
    );
    const moodCounts = new Map<string, number>();
    for (const item of monthCounted) {
      for (const mood of extractWriterMoodEnergy(item.entry).moods) {
        moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
      }
    }
    const topMood = labelCounts(moodCounts, monthCounted.length)[0];
    months.push({
      month: monthKey,
      label: `${MONTH_NAMES[m - 1]} ${year}`,
      entries: monthEntries.length,
      days: new Set(monthEntries.map((item) => item.dateKey)).size,
      words: monthCounted.reduce(
        (sum, item) => sum + countWords(item.entry.bodyText),
        0,
      ),
      privateEntries: monthEntries.length - monthCounted.length,
      topTags: ordinaryTagCounts(monthCounted).slice(0, 5),
      topMood: topMood ? { label: topMood.label, count: topMood.count } : null,
    });
  }

  const seasonMap = new Map<string, { key: string; label: string; entries: number; seasonDays: Set<string> }>();
  for (const item of inYear) {
    const season = seasonOf(item.dateKey);
    let bucket = seasonMap.get(season.key);
    if (!bucket) {
      bucket = { ...season, entries: 0, seasonDays: new Set() };
      seasonMap.set(season.key, bucket);
    }
    bucket.entries++;
    bucket.seasonDays.add(item.dateKey);
  }
  const seasons = [...seasonMap.values()]
    .map(({ seasonDays, ...rest }) => ({ ...rest, days: seasonDays.size }))
    .sort((a, b) => a.key.localeCompare(b.key));

  const methodCountMap = new Map<string, number>();
  for (const item of counted) {
    const methodId = extractMethodId(item.entry);
    if (methodId) methodCountMap.set(methodId, (methodCountMap.get(methodId) ?? 0) + 1);
  }
  const methodCounts = [...methodCountMap.entries()]
    .map(([methodId, count]) => ({ methodId, count }))
    .sort((a, b) => b.count - a.count || a.methodId.localeCompare(b.methodId));

  const moodEnergy = moodEnergyTrends(
    inYear.map((item) => item.entry),
    {
      bucket: "month",
      from: `${yearPrefix}01-01`,
      to: `${yearPrefix}12-31`,
      today,
      timeZone: options.timeZone,
    },
  );

  // Highlights: deterministic picks, reasons stated, private-safe.
  const toRepresentative = (
    item: { entry: JournalDepth2Entry; dateKey: string },
    reason: string,
  ): RepresentativeEntry => {
    const priv = isPrivateForAnalytics(item.entry);
    return {
      id: item.entry.id,
      dateKey: item.dateKey,
      title: priv ? null : item.entry.title,
      words: priv ? null : countWords(item.entry.bodyText),
      private: priv,
      reason,
    };
  };
  const picks = new Map<string, RepresentativeEntry>();
  const addPick = (
    item: { entry: JournalDepth2Entry; dateKey: string } | undefined,
    reason: string,
  ) => {
    if (item && !picks.has(item.entry.id)) {
      picks.set(item.entry.id, toRepresentative(item, reason));
    }
  };
  addPick(inYear[0], "First entry of the year");
  const longest = [...counted].sort(
    (a, b) =>
      countWords(b.entry.bodyText) - countWords(a.entry.bodyText) ||
      a.entry.createdAt - b.entry.createdAt ||
      a.entry.id.localeCompare(b.entry.id),
  )[0];
  if (longest && countWords(longest.entry.bodyText) > 0) {
    addPick(longest, "Longest counted entry");
  }
  const mostTagged = [...counted]
    .map((item) => ({ item, tagCount: (item.entry.tags ?? []).filter((tag) => typeof tag === "string" && !NAMESPACED_TAG.test(tag.trim().replace(/^#+/, ""))).length }))
    .filter((candidate) => candidate.tagCount > 0)
    .sort(
      (a, b) =>
        b.tagCount - a.tagCount ||
        a.item.entry.createdAt - b.item.entry.createdAt ||
        a.item.entry.id.localeCompare(b.item.entry.id),
    )[0];
  if (mostTagged) addPick(mostTagged.item, "Most-tagged counted entry");
  addPick(inYear[inYear.length - 1], "Last entry of the year");
  const highlights = [...picks.values()].sort(
    (a, b) => a.dateKey.localeCompare(b.dateKey) || a.id.localeCompare(b.id),
  );

  const observations: string[] = [];
  if (inYear.length === 0) {
    observations.push(
      futureExcluded > 0
        ? `No entries in ${year} have arrived yet; ${futureExcluded} future-dated ${futureExcluded === 1 ? "entry is" : "entries are"} waiting for ${futureExcluded === 1 ? "its" : "their"} date.`
        : `No entries dated in ${year}. The review scaffold below is still yours to write in.`,
    );
  } else {
    observations.push(
      `${inYear.length} ${inYear.length === 1 ? "entry" : "entries"} across ${days.size} writing ${days.size === 1 ? "day" : "days"} in ${year}. Every day written stays counted.`,
    );
    const busiest = [...months].sort(
      (a, b) => b.days - a.days || a.month.localeCompare(b.month),
    )[0];
    if (busiest && busiest.days > 0) {
      observations.push(
        `${busiest.label} holds the most writing days of the year: ${busiest.days}.`,
      );
    }
    if (moodEnergy.moods.length > 0) {
      const top = moodEnergy.moods[0];
      observations.push(
        `Most-used mood word of the year: “${top.label}”, tagged on ${top.count} of ${moodEnergy.moodTaggedEntries} mood-tagged entries. Your word, your count.`,
      );
    }
    if (methodCounts.length > 0) {
      const top = methodCounts[0];
      observations.push(
        `Most-tagged method: ${top.methodId}, on ${top.count} ${top.count === 1 ? "entry" : "entries"}.`,
      );
    }
  }

  const labelParts = [
    "Counts come only from entries and marks you made; nothing about the year is inferred from entry text.",
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${privateExcluded === 1 ? "entry is" : "entries are"} counted as written days, but their titles, tags, and words are never read.`,
    );
  }
  if (futureExcluded > 0) {
    labelParts.push(
      `${futureExcluded} future-dated ${futureExcluded === 1 ? "entry is" : "entries are"} not included yet.`,
    );
  }

  return {
    year,
    totalEntries: inYear.length,
    daysWritten: days.size,
    countedEntries: counted.length,
    privateExcluded,
    futureExcluded,
    totalWords,
    averageWordsPerCountedEntry:
      counted.length > 0 ? Math.round(totalWords / counted.length) : 0,
    months,
    seasons,
    topTags: ordinaryTagCounts(counted).slice(0, 12),
    methodCounts,
    moodEnergy,
    highlights,
    reflectionPrompts: YEARLY_REVIEW_PROMPTS,
    observations,
    label: labelParts.join(" "),
  };
}

/**
 * Plain-text yearly review scaffold: the counted facts first, then
 * the reflection prompts with room to write. Private entries appear
 * only as a count; their titles never enter the scaffold.
 */
export function yearlyReviewScaffold(review: YearlyReview): string {
  const lines: string[] = [
    `${review.year} in review`,
    "",
    review.label,
    "",
    `Entries: ${review.totalEntries} across ${review.daysWritten} writing days`,
    `Counted words (non-private entries): ${review.totalWords}`,
  ];
  if (review.moodEnergy.moods.length > 0) {
    lines.push(
      `Mood words you tagged: ${review.moodEnergy.moods
        .map((mood) => `${mood.label} (${mood.count})`)
        .join(", ")}`,
    );
  }
  if (review.topTags.length > 0) {
    lines.push(
      `Tags you used most: ${review.topTags
        .map((tag) => `#${tag.tag} (${tag.count})`)
        .join(", ")}`,
    );
  }
  lines.push("", "Months");
  for (const month of review.months) {
    lines.push(
      `- ${month.label}: ${month.entries} ${month.entries === 1 ? "entry" : "entries"}, ${month.days} writing ${month.days === 1 ? "day" : "days"}`,
    );
  }
  if (review.highlights.length > 0) {
    lines.push("", "Entries to revisit");
    for (const highlight of review.highlights) {
      const title = highlight.title ?? "(private entry)";
      lines.push(`- ${highlight.dateKey} — ${title} (${highlight.reason.toLowerCase()})`);
    }
  }
  lines.push("", "Looking back");
  for (const prompt of review.reflectionPrompts) {
    lines.push("", prompt.text, "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
