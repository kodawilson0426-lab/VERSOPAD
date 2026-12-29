/*
 * VersoPad timeline depth (wave 20, lane 5) — pure functions, no I/O.
 *
 * Descriptive patterns in the shape of the writer's journal over
 * time, and in the anchors the writer marked on it: how entries are
 * spread across days, weekdays, hours, months, and years, where the
 * quiet stretches between writing days fall, and which milestones,
 * turning points, eras, chapters, and anniversaries the writer
 * named — how those names recur, overlap, and return, which stated
 * event date an entry is about, and, on anchored entries, how the
 * writing is worded (past-frame, present-frame, and forward-looking
 * phrases against small authored lists).
 *
 * Descriptive only, by design:
 * - An entry is a timeline anchor here ONLY when the writer marked
 *   it: a `timeline: true` field, writer-named milestones, turning
 *   points, eras, chapters, or anniversaries (fields or namespaced
 *   tags), or a bare `timeline` / `milestone` / `turning-point`
 *   tag. Titles and body text are never scanned to decide this — an
 *   entry full of "back then" and "someday" but no mark reads as
 *   unanchored, and an explicit `timeline: false` field overrides
 *   every other mark. Kind, person, place, and stated-event-date
 *   marks enrich an anchored entry; on their own they do not anchor
 *   one, because they fit plenty of writing the writer never placed
 *   on a timeline. Era, chapter, milestone, and other names are the
 *   writer's own tag words, normalized only for case and spacing;
 *   they are never inferred, merged, or reworded, so "new-city" and
 *   "city-years" stay two names until the writer says otherwise.
 * - Nothing here narrates a life. There is no life-story summary, no
 *   turning point detected from wording, no era boundary drawn by
 *   the module, no importance ranking of milestones, and no claim
 *   that a quiet stretch, a busy month, a weekday, or an hour of
 *   writing means anything about the writer. Temporal phrase counts
 *   are wording counts against small authored English lists,
 *   labelled as such — they undercount other languages and
 *   metaphorical uses slip through both ways — and they never
 *   classify an entry as retrospective or forward-looking in kind;
 *   only the writer's own kind mark does that. More entries, longer
 *   entries, or more named eras are counts, not verdicts.
 * - The event date is only what the writer stated (`happened-on`).
 *   Its offset from the entry's day is a calendar-day difference,
 *   labelled as such, never an exact elapsed time: a negative
 *   offset is an entry written ahead of a stated date, counted
 *   plainly as that, and nothing about anticipation or memory is
 *   derived from either direction.
 * - No streaks and no schedule: writing days add up and stay
 *   counted, quiet stretches subtract nothing, and an era named
 *   again after a long gap is counted as a return — the writer
 *   naming the same era again — never as something that lapsed. An
 *   unanchored day says nothing about whether the day mattered.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its marks, tags, names, and text are never read, so it cannot
 *   be counted as an anchor here; every exclusion is counted and
 *   stated in the returned label, never silent.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of entries is described as a handful of entries,
 *   not dressed up as a pattern.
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
} from "./journalDepth2";

export const TIMELINE_DEPTH_DISCLAIMER =
  "These patterns only count how your entries are spread over time and the " +
  "milestones, turning points, eras, chapters, and anniversaries you marked — " +
  "how many, on which days, and which names you recorded. They do not narrate " +
  "your life, rank what mattered, or judge quiet stretches.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const TIMELINE_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown named eras / chapters / milestones. */
export const TIMELINE_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Safety cap on generated monthly periods (~30 years). */
const MAX_PERIODS = 366;
/** Name co-occurrence / overlap pairs shown at most. */
const MAX_PAIRS = 12;
/** Quiet days before a name's re-use counts as a return. */
export const TIMELINE_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 90;

// ---------------------------------------------------------------------------
// writer-applied kind vocabulary (aliases folded, never inferred)
// ---------------------------------------------------------------------------

/**
 * Canonical timeline kinds. The writer's own word is folded through
 * the alias table below ("start" and "beginning" both read as
 * "beginning"); a word outside the table is reported as an invalid
 * mark rather than guessed at, so the vocabulary stays the writer's.
 */
export type TimelineKind =
  | "beginning"
  | "ending"
  | "turning-point"
  | "milestone"
  | "anniversary"
  | "return"
  | "first"
  | "last";

export const TIMELINE_KINDS: readonly TimelineKind[] = Object.freeze([
  "beginning",
  "ending",
  "turning-point",
  "milestone",
  "anniversary",
  "return",
  "first",
  "last",
]);

export const TIMELINE_KIND_LABELS: Readonly<Record<TimelineKind, string>> =
  Object.freeze({
    beginning: "Beginning",
    ending: "Ending",
    "turning-point": "Turning point",
    milestone: "Milestone",
    anniversary: "Anniversary",
    return: "Return",
    first: "First",
    last: "Last",
  });

const TIMELINE_KIND_ALIASES: Readonly<Record<string, TimelineKind>> =
  Object.freeze({
    beginning: "beginning",
    start: "beginning",
    started: "beginning",
    opening: "beginning",
    ending: "ending",
    end: "ending",
    ended: "ending",
    closing: "ending",
    "turning-point": "turning-point",
    turningpoint: "turning-point",
    pivot: "turning-point",
    milestone: "milestone",
    landmark: "milestone",
    anniversary: "anniversary",
    yearly: "anniversary",
    return: "return",
    returned: "return",
    returning: "return",
    first: "first",
    last: "last",
  });

/** Fold a writer's kind word to its canonical kind, or null. */
export function normalizeTimelineKind(raw: unknown): TimelineKind | null {
  const label = normalizeMoodLabel(raw);
  return label ? (TIMELINE_KIND_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// weekdays and hours (calendar facts about the entry's own day)
// ---------------------------------------------------------------------------

/** Weekday index, Monday = 0 … Sunday = 6. */
export type TimelineWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const TIMELINE_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]);

/** Weekday of a YYYY-MM-DD key (pure calendar math, DST-immune). */
export function timelineWeekdayOf(key: string): TimelineWeekday {
  const [y, m, d] = key.split("-").map(Number);
  const sundayZero = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return ((sundayZero + 6) % 7) as TimelineWeekday;
}

export type TimelineTimeBand =
  | "night"
  | "early"
  | "morning"
  | "afternoon"
  | "evening"
  | "late";

export const TIMELINE_TIME_BANDS: ReadonlyArray<{
  key: TimelineTimeBand;
  label: string;
  /** Inclusive local hour range. */
  fromHour: number;
  toHour: number;
}> = Object.freeze([
  { key: "night", label: "Night (00–04)", fromHour: 0, toHour: 4 },
  { key: "early", label: "Early (05–08)", fromHour: 5, toHour: 8 },
  { key: "morning", label: "Morning (09–11)", fromHour: 9, toHour: 11 },
  { key: "afternoon", label: "Afternoon (12–16)", fromHour: 12, toHour: 16 },
  { key: "evening", label: "Evening (17–20)", fromHour: 17, toHour: 20 },
  { key: "late", label: "Late (21–23)", fromHour: 21, toHour: 23 },
]);

/** Band for a local hour 0–23; out-of-range hours clamp into range. */
export function timelineTimeBandForHour(hour: number): TimelineTimeBand {
  const h = Number.isFinite(hour)
    ? Math.min(23, Math.max(0, Math.trunc(hour)))
    : 0;
  for (const band of TIMELINE_TIME_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.key;
  }
  return "night";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function timelineLocalHour(
  timestamp: number,
  timeZone?: string,
): number {
  const part = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(new Date(timestamp))
    .find((p) => p.type === "hour");
  return Number(part?.value ?? "0") % 24;
}

// ---------------------------------------------------------------------------
// writer-marked anchors: the input contract
// ---------------------------------------------------------------------------

/**
 * An entry as timeline depth reads it. The anchor fields are
 * optional writer-set marks; the same information can instead ride
 * in `tags` as `milestone:<name>`, `turning-point:<name>`,
 * `era:<name>`, `chapter:<name>`, `anniversary:<name>`,
 * `timeline-kind:<kind>`, `person:<name>`, `place:<name>`, and
 * `happened-on:<YYYY-MM-DD>`, or as the bare tags `timeline`,
 * `milestone`, and `turning-point`. `timeline: false` is the
 * writer saying "not an anchor" and overrides every other mark.
 */
export interface TimelineEntry extends JournalDepth2Entry {
  timeline?: boolean;
  milestone?: string | readonly string[] | boolean;
  milestones?: string | readonly string[];
  turningPoint?: string | readonly string[] | boolean;
  turningPoints?: string | readonly string[];
  era?: string | readonly string[];
  eras?: string | readonly string[];
  chapter?: string | readonly string[];
  chapters?: string | readonly string[];
  anniversary?: string | readonly string[];
  anniversaries?: string | readonly string[];
  timelineKind?: string | readonly string[];
  timelineKinds?: string | readonly string[];
  timelinePeople?: string | readonly string[];
  timelinePlaces?: string | readonly string[];
  /** The stated date the entry is about, YYYY-MM-DD. */
  eventDate?: string;
  happenedOn?: string;
}

export type TimelineMarkSource =
  | "field"
  | "milestone"
  | "turning-point"
  | "era"
  | "chapter"
  | "anniversary"
  | "tag";

export interface TimelineMarks {
  /** True only when the writer marked the entry as an anchor. */
  isAnchor: boolean;
  /** Which kinds of mark anchored it, in canonical order. */
  sources: TimelineMarkSource[];
  /** Writer-named milestones, normalized, deduplicated, tag order. */
  milestones: string[];
  turningPoints: string[];
  eras: string[];
  chapters: string[];
  anniversaries: string[];
  /** Writer-applied kinds (enriching; alone they do not anchor). */
  kinds: TimelineKind[];
  /** Writer-named people / places (enriching only). */
  people: string[];
  places: string[];
  /** Stated event date YYYY-MM-DD, or null (enriching only). */
  eventDate: string | null;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Marks that could not be used, stated honestly. */
  invalidTags: string[];
  /** Extra valid single-value marks beyond the first (first wins). */
  extraTags: string[];
}

const SOURCE_ORDER: readonly TimelineMarkSource[] = [
  "field",
  "milestone",
  "turning-point",
  "era",
  "chapter",
  "anniversary",
  "tag",
];

/** Tag a UI can store to anchor an entry, optionally naming a milestone. */
export function timelineTagFor(milestone?: string): string | null {
  if (milestone === undefined) return "timeline";
  const label = normalizeMoodLabel(milestone);
  return label ? `milestone:${label}` : null;
}

export function timelineMilestoneTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `milestone:${label}` : null;
}

export function timelineTurningPointTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `turning-point:${label}` : null;
}

export function timelineEraTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `era:${label}` : null;
}

export function timelineChapterTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `chapter:${label}` : null;
}

export function timelineAnniversaryTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `anniversary:${label}` : null;
}

export function timelineKindTagFor(kind: string): string | null {
  const canonical = normalizeTimelineKind(kind);
  return canonical ? `timeline-kind:${canonical}` : null;
}

export function timelinePersonTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `person:${label}` : null;
}

export function timelinePlaceTagFor(name: string): string | null {
  const label = normalizeMoodLabel(name);
  return label ? `place:${label}` : null;
}

export function timelineEventDateTagFor(date: string): string | null {
  return typeof date === "string" && isDateKey(date.trim())
    ? `happened-on:${date.trim()}`
    : null;
}

const NAME_TAG_RE =
  /^(milestone|turning-point|turningpoint|era|chapter|anniversary|person|place|timeline-person|timeline-place)\s*[:=]\s*(.*)$/i;
const KIND_TAG_RE = /^(?:timeline-kind|kind)\s*[:=]\s*(.*)$/i;
const EVENT_TAG_RE =
  /^(?:happened-on|event-date|about-date|timeline-date)\s*[:=]\s*(.*)$/i;

/**
 * Read the writer's explicit timeline marks off one entry. Only the
 * anchor fields and the namespaced / bare tags above are consulted —
 * title and body text are never scanned, so an entry full of
 * temporal wording but no mark reads as unanchored. Private/locked
 * entries return empty with `withheldPrivate: true`, even if the
 * caller passes fields or tags for them.
 */
export function extractTimelineMarks(entry: TimelineEntry): TimelineMarks {
  const empty: TimelineMarks = {
    isAnchor: false,
    sources: [],
    milestones: [],
    turningPoints: [],
    eras: [],
    chapters: [],
    anniversaries: [],
    kinds: [],
    people: [],
    places: [],
    eventDate: null,
    withheldPrivate: false,
    invalidTags: [],
    extraTags: [],
  };
  if (isPrivateForAnalytics(entry)) {
    return { ...empty, withheldPrivate: true };
  }

  const sources = new Set<TimelineMarkSource>();
  const invalidTags: string[] = [];
  const extraTags: string[] = [];
  const lists = {
    milestones: [] as string[],
    turningPoints: [] as string[],
    eras: [] as string[],
    chapters: [] as string[],
    anniversaries: [] as string[],
    people: [] as string[],
    places: [] as string[],
  };
  const kinds: TimelineKind[] = [];
  let eventDate: string | null = null;

  const addName = (list: string[], raw: unknown, source: string) => {
    const label = normalizeMoodLabel(raw);
    if (!label) invalidTags.push(source);
    else if (!list.includes(label)) list.push(label);
  };
  const addNames = (
    list: string[],
    raw: string | readonly string[] | boolean | undefined,
    source: string,
    markSource?: TimelineMarkSource,
  ) => {
    if (raw === undefined) return;
    if (raw === true) {
      if (markSource) sources.add(markSource);
      return;
    }
    if (raw === false) return;
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) {
      const before = list.length;
      addName(list, value, source);
      if (markSource && list.length > before) sources.add(markSource);
    }
  };
  const addKind = (raw: unknown, source: string) => {
    const kind = normalizeTimelineKind(raw);
    if (!kind) invalidTags.push(source);
    else if (!kinds.includes(kind)) kinds.push(kind);
  };
  const addEventDate = (raw: unknown, source: string) => {
    if (typeof raw !== "string" || !isDateKey(raw.trim())) {
      invalidTags.push(source);
    } else if (eventDate !== null) {
      extraTags.push(source);
    } else {
      eventDate = raw.trim();
    }
  };

  // Explicit fields first.
  if (entry.timeline === true) sources.add("field");
  addNames(lists.milestones, entry.milestone, "milestone (field)", "milestone");
  addNames(lists.milestones, entry.milestones, "milestones (field)", "milestone");
  addNames(
    lists.turningPoints,
    entry.turningPoint,
    "turningPoint (field)",
    "turning-point",
  );
  addNames(
    lists.turningPoints,
    entry.turningPoints,
    "turningPoints (field)",
    "turning-point",
  );
  addNames(lists.eras, entry.era, "era (field)", "era");
  addNames(lists.eras, entry.eras, "eras (field)", "era");
  addNames(lists.chapters, entry.chapter, "chapter (field)", "chapter");
  addNames(lists.chapters, entry.chapters, "chapters (field)", "chapter");
  addNames(
    lists.anniversaries,
    entry.anniversary,
    "anniversary (field)",
    "anniversary",
  );
  addNames(
    lists.anniversaries,
    entry.anniversaries,
    "anniversaries (field)",
    "anniversary",
  );
  for (const raw of [entry.timelineKind, entry.timelineKinds]) {
    if (raw === undefined) continue;
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      addKind(value, "timelineKind (field)");
    }
  }
  addNames(lists.people, entry.timelinePeople, "timelinePeople (field)");
  addNames(lists.places, entry.timelinePlaces, "timelinePlaces (field)");
  if (entry.eventDate !== undefined) {
    addEventDate(entry.eventDate, "eventDate (field)");
  }
  if (entry.happenedOn !== undefined) {
    addEventDate(entry.happenedOn, "happenedOn (field)");
  }

  // Then tags.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const bare = normalizeMoodLabel(tag);
    if (bare === "timeline") {
      sources.add("tag");
      continue;
    }
    if (bare === "milestone") {
      sources.add("tag");
      continue;
    }
    if (bare === "turning-point") {
      sources.add("tag");
      // A bare turning-point tag also names its kind, as the writer
      // applied that word to the entry.
      if (!kinds.includes("turning-point")) kinds.push("turning-point");
      continue;
    }
    if (bare === "anniversary") {
      sources.add("tag");
      if (!kinds.includes("anniversary")) kinds.push("anniversary");
      continue;
    }
    const nameMatch = NAME_TAG_RE.exec(tag);
    if (nameMatch) {
      const namespace = nameMatch[1].toLowerCase();
      const value = nameMatch[2];
      if (namespace === "milestone") {
        const before = lists.milestones.length;
        addName(lists.milestones, value, tag);
        if (lists.milestones.length > before) sources.add("milestone");
      } else if (namespace === "turning-point" || namespace === "turningpoint") {
        const before = lists.turningPoints.length;
        addName(lists.turningPoints, value, tag);
        if (lists.turningPoints.length > before) sources.add("turning-point");
      } else if (namespace === "era") {
        const before = lists.eras.length;
        addName(lists.eras, value, tag);
        if (lists.eras.length > before) sources.add("era");
      } else if (namespace === "chapter") {
        const before = lists.chapters.length;
        addName(lists.chapters, value, tag);
        if (lists.chapters.length > before) sources.add("chapter");
      } else if (namespace === "anniversary") {
        const before = lists.anniversaries.length;
        addName(lists.anniversaries, value, tag);
        if (lists.anniversaries.length > before) sources.add("anniversary");
      } else if (namespace === "person" || namespace === "timeline-person") {
        addName(lists.people, value, tag);
      } else {
        addName(lists.places, value, tag);
      }
      continue;
    }
    const kindMatch = KIND_TAG_RE.exec(tag);
    if (kindMatch) {
      addKind(kindMatch[1], tag);
      continue;
    }
    const eventMatch = EVENT_TAG_RE.exec(tag);
    if (eventMatch) addEventDate(eventMatch[1], tag);
    // Any other tag is an ordinary tag; not ours to interpret.
  }

  // An explicit `timeline: false` overrides every anchor mark. The
  // anchoring names go with it; enriching marks still describe the
  // entry, as in the other depth modules.
  if (entry.timeline === false) {
    return {
      ...empty,
      kinds,
      people: lists.people,
      places: lists.places,
      eventDate,
      invalidTags,
      extraTags,
    };
  }

  return {
    isAnchor: sources.size > 0,
    sources: SOURCE_ORDER.filter((s) => sources.has(s)),
    milestones: lists.milestones,
    turningPoints: lists.turningPoints,
    eras: lists.eras,
    chapters: lists.chapters,
    anniversaries: lists.anniversaries,
    kinds,
    people: lists.people,
    places: lists.places,
    eventDate,
    withheldPrivate: false,
    invalidTags,
    extraTags,
  };
}

/** True when the writer marked the entry as a timeline anchor. */
export function isTimelineAnchor(entry: TimelineEntry): boolean {
  return extractTimelineMarks(entry).isAnchor;
}

// ---------------------------------------------------------------------------
// text profile: temporal wording counts only
// ---------------------------------------------------------------------------

/**
 * Small authored English phrase lists. Hits are wording counts
 * only: they never classify an entry's kind, never detect a turning
 * point, and undercount other languages and phrasings.
 */
export const TIMELINE_PAST_FRAME_PHRASES: readonly string[] = Object.freeze([
  "back then",
  "years ago",
  "months ago",
  "when i was",
  "i used to",
  "used to be",
  "in those days",
  "at the time",
  "looking back",
  "i remember when",
  "before all this",
  "a year ago",
  "last year",
  "growing up",
]);

export const TIMELINE_PRESENT_FRAME_PHRASES: readonly string[] =
  Object.freeze([
    "right now",
    "these days",
    "at this point",
    "nowadays",
    "this season",
    "for now",
    "as of today",
    "currently",
    "today i",
  ]);

export const TIMELINE_FORWARD_PHRASES: readonly string[] = Object.freeze([
  "someday",
  "one day i",
  "next year",
  "years from now",
  "in the future",
  "i hope to",
  "i want to become",
  "from here on",
  "going forward",
  "the next chapter",
  "what comes next",
]);

export type TimelineShape =
  | "single-line"
  | "itemized"
  | "multi-paragraph"
  | "dialogue-bearing"
  | "question-closing"
  | "past-frame-wording"
  | "present-frame-wording"
  | "forward-wording"
  | "then-and-now";

export const TIMELINE_SHAPE_LABELS: Readonly<Record<TimelineShape, string>> =
  Object.freeze({
    "single-line": "Single line",
    itemized: "Itemized",
    "multi-paragraph": "Multi-paragraph",
    "dialogue-bearing": "Dialogue-bearing",
    "question-closing": "Question-closing",
    "past-frame-wording": "Past-frame wording",
    "present-frame-wording": "Present-frame wording",
    "forward-wording": "Forward-looking wording",
    "then-and-now": "Then-and-now wording",
  });

export interface TimelineTextProfile {
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  quotedSpans: number;
  questions: number;
  pastFramePhrases: number;
  presentFramePhrases: number;
  forwardPhrases: number;
  shapes: TimelineShape[];
}

/** Count phrase hits, longest first, each span counted once. */
function countPhrases(lowerText: string, phrases: readonly string[]): number {
  let text = ` ${lowerText.replace(/[’]/g, "'")} `;
  let hits = 0;
  const ordered = [...phrases].sort((a, b) => b.length - a.length);
  for (const phrase of ordered) {
    let index = text.indexOf(phrase);
    while (index >= 0) {
      hits++;
      text =
        text.slice(0, index) +
        " ".repeat(phrase.length) +
        text.slice(index + phrase.length);
      index = text.indexOf(phrase);
    }
  }
  return hits;
}

function countWords(bodyText: string | undefined): number {
  if (!bodyText) return 0;
  return bodyText.split(/\s+/).filter(Boolean).length;
}

/**
 * Wording profile of one anchored entry's text. Pure counting; the
 * caller decides whether the text may be read at all (see
 * profileTimelineEntry for the private guard).
 */
export function profileTimelineText(
  bodyText: string | undefined,
): TimelineTextProfile {
  const text = bodyText ?? "";
  const words = countWords(text);
  const trimmed = text.trim();
  const lines = trimmed ? trimmed.split(/\n/).filter((l) => l.trim()) : [];
  const paragraphs = trimmed
    ? trimmed.split(/\n\s*\n/).filter((p) => p.trim()).length
    : 0;
  const sentenceParts = trimmed
    ? trimmed.split(/[.!?…]+/).filter((s) => s.trim())
    : [];
  const quotedSpans = (text.match(/"[^"\n]+"/g) ?? []).length;
  const questions = (text.match(/\?/g) ?? []).length;
  const lower = text.toLowerCase();
  const pastFramePhrases = countPhrases(lower, TIMELINE_PAST_FRAME_PHRASES);
  const presentFramePhrases = countPhrases(
    lower,
    TIMELINE_PRESENT_FRAME_PHRASES,
  );
  const forwardPhrases = countPhrases(lower, TIMELINE_FORWARD_PHRASES);

  const shapes: TimelineShape[] = [];
  if (words > 0 && lines.length === 1) shapes.push("single-line");
  const listLines = lines.filter((l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l));
  if (listLines.length >= 2) shapes.push("itemized");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
  if (quotedSpans > 0) shapes.push("dialogue-bearing");
  if (trimmed.endsWith("?")) shapes.push("question-closing");
  if (pastFramePhrases > 0) shapes.push("past-frame-wording");
  if (presentFramePhrases > 0) shapes.push("present-frame-wording");
  if (forwardPhrases > 0) shapes.push("forward-wording");
  if (pastFramePhrases > 0 && presentFramePhrases > 0) {
    shapes.push("then-and-now");
  }

  return {
    words,
    sentences: sentenceParts.length,
    paragraphs,
    lines: lines.length,
    quotedSpans,
    questions,
    pastFramePhrases,
    presentFramePhrases,
    forwardPhrases,
    shapes,
  };
}

export interface TimelineEntryProfile {
  marks: TimelineMarks;
  /** Null when unanchored or withheld private — text is not read. */
  profile: TimelineTextProfile | null;
  withheldPrivate: boolean;
}

/**
 * Guarded per-entry profile: private entries are withheld unread,
 * and unanchored entries get no text profile, so temporal wording
 * is only ever counted on entries the writer anchored.
 */
export function profileTimelineEntry(
  entry: TimelineEntry,
): TimelineEntryProfile {
  const marks = extractTimelineMarks(entry);
  if (marks.withheldPrivate) {
    return { marks, profile: null, withheldPrivate: true };
  }
  if (!marks.isAnchor) return { marks, profile: null, withheldPrivate: false };
  return {
    marks,
    profile: profileTimelineText(entry.bodyText),
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

export interface TimelineLengthBand {
  key: string;
  label: string;
  entries: number;
  share: number;
}

export const TIMELINE_LENGTH_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  min: number;
  max: number;
}> = Object.freeze([
  { key: "empty", label: "Empty", min: 0, max: 0 },
  { key: "1-50", label: "1–50 words", min: 1, max: 50 },
  { key: "51-150", label: "51–150 words", min: 51, max: 150 },
  { key: "151-300", label: "151–300 words", min: 151, max: 300 },
  { key: "301-600", label: "301–600 words", min: 301, max: 600 },
  { key: "601+", label: "601+ words", min: 601, max: Number.POSITIVE_INFINITY },
]);

/** Gap bands over whole days between consecutive writing days. */
export interface TimelineGapBand {
  key: string;
  label: string;
  gaps: number;
  share: number;
}

export const TIMELINE_GAP_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  min: number;
  max: number;
}> = Object.freeze([
  { key: "next-day", label: "Next day", min: 1, max: 1 },
  { key: "2-3", label: "2–3 days apart", min: 2, max: 3 },
  { key: "4-7", label: "4–7 days apart", min: 4, max: 7 },
  { key: "8-30", label: "8–30 days apart", min: 8, max: 30 },
  { key: "31-90", label: "31–90 days apart", min: 31, max: 90 },
  { key: "91+", label: "91+ days apart", min: 91, max: Number.POSITIVE_INFINITY },
]);

/**
 * Stated-event offset bands. Offset is entry day minus stated event
 * date in calendar days: negative is written ahead of the date.
 */
export interface TimelineOffsetBand {
  key: string;
  label: string;
  entries: number;
  share: number;
}

export const TIMELINE_OFFSET_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  min: number;
  max: number;
}> = Object.freeze([
  { key: "ahead-8+", label: "8+ days ahead", min: Number.NEGATIVE_INFINITY, max: -8 },
  { key: "ahead-1-7", label: "1–7 days ahead", min: -7, max: -1 },
  { key: "same-day", label: "Same day", min: 0, max: 0 },
  { key: "after-1-7", label: "1–7 days after", min: 1, max: 7 },
  { key: "after-8-30", label: "8–30 days after", min: 8, max: 30 },
  { key: "after-31-365", label: "31–365 days after", min: 31, max: 365 },
  { key: "after-366+", label: "366+ days after", min: 366, max: Number.POSITIVE_INFINITY },
]);

/** One writer-named label traced across anchored entries. */
export interface TimelineLabelTrace {
  label: string;
  entries: number;
  days: number;
  /** Share of anchored entries carrying the name. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  spanDays: number;
  /** Re-namings after at least the configured quiet stretch. */
  returnsAfterQuiet: number;
  longestGapDays: number;
}

export interface TimelineNamePair {
  first: string;
  second: string;
  count: number;
}

export interface TimelineKindUse {
  kind: TimelineKind;
  label: string;
  entries: number;
  share: number;
}

export interface TimelineWeekdayUse {
  weekday: TimelineWeekday;
  label: string;
  entries: number;
  anchorEntries: number;
  days: number;
  share: number;
}

export interface TimelineTimeBandUse {
  key: TimelineTimeBand;
  label: string;
  entries: number;
  anchorEntries: number;
  share: number;
}

export interface TimelineShapeUse {
  shape: TimelineShape;
  label: string;
  entries: number;
  share: number;
}

export interface TimelinePeriod {
  /** YYYY-MM */
  key: string;
  label: string;
  /** Counted entries plus private existence counts. */
  entries: number;
  anchorEntries: number;
  writingDays: number;
  privateEntries: number;
  totalWords: number;
  meanWords: number;
}

export interface TimelineYear {
  year: number;
  entries: number;
  anchorEntries: number;
  writingDays: number;
  privateEntries: number;
  totalWords: number;
}

export interface TimelineSameCalendarDay {
  /** MM-DD */
  monthDay: string;
  entries: number;
  years: number[];
  firstSeen: string;
  lastSeen: string;
}

export interface TimelineEraOverlap {
  first: string;
  second: string;
  overlapDays: number;
}

export interface TimelineComparison {
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  earlierEraTaggedShare: number;
  laterEraTaggedShare: number;
  earlierEventDatedShare: number;
  laterEventDatedShare: number;
  earlierMeanOffsetDays: number | null;
  laterMeanOffsetDays: number | null;
}

export interface TimelineProfilePoint {
  id: string;
  dateKey: string;
  weekday: TimelineWeekday;
  timeBand: TimelineTimeBand;
  words: number;
  sources: TimelineMarkSource[];
  milestones: string[];
  turningPoints: string[];
  eras: string[];
  chapters: string[];
  anniversaries: string[];
  kinds: TimelineKind[];
  people: string[];
  places: string[];
  eventDate: string | null;
  /** Entry day minus stated event date; null when undated. */
  eventOffsetDays: number | null;
  shapes: TimelineShape[];
}

export interface TimelineMoodCoTag {
  label: string;
  entries: number;
  share: number;
}

export interface TimelineDepth {
  from: string | null;
  to: string | null;
  today: string;
  /** Entries in range, private existence counts included. */
  entriesInRange: number;
  /** Non-private entries actually read. */
  countedEntries: number;
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  anchorEntries: number;
  unanchoredEntries: number;
  /** Anchors as a share of counted entries. */
  anchorShare: number;
  writingDays: number;
  anchorDays: number;
  firstDay: string | null;
  lastDay: string | null;
  firstAnchorDay: string | null;
  lastAnchorDay: string | null;
  spanDays: number;
  /** Writing days as a share of the calendar span, inclusive. */
  writingDayShare: number;
  /** Counted entries per 30 calendar days of span. */
  entriesPer30Days: number;
  sourceCounts: Array<{ source: TimelineMarkSource; entries: number }>;
  /** Word counts cover anchored entries only. */
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  emptyEntries: number;
  lengthBands: TimelineLengthBand[];
  shapes: TimelineShapeUse[];
  dialogueEntries: number;
  totalQuotedSpans: number;
  pastFrameEntries: number;
  totalPastFramePhrases: number;
  presentFrameEntries: number;
  totalPresentFramePhrases: number;
  forwardEntries: number;
  totalForwardPhrases: number;
  thenAndNowEntries: number;
  /** Gaps between consecutive writing days (all counted entries). */
  gapBands: TimelineGapBand[];
  medianGapDays: number | null;
  longestGapDays: number | null;
  /** Longest run of quiet days between two writing days. */
  longestQuietDays: number | null;
  longestQuietFrom: string | null;
  longestQuietTo: string | null;
  /** Writing days that followed a quiet stretch at/over the window. */
  returnsAfterQuiet: number;
  weekdays: TimelineWeekdayUse[];
  weekendEntries: number;
  weekendShare: number;
  timeBands: TimelineTimeBandUse[];
  eras: TimelineLabelTrace[];
  distinctEras: number;
  truncatedEras: number;
  eraTaggedEntries: number;
  eraUntaggedEntries: number;
  recurringEras: number;
  eraCoOccurrence: TimelineNamePair[];
  eraOverlaps: TimelineEraOverlap[];
  chapters: TimelineLabelTrace[];
  distinctChapters: number;
  truncatedChapters: number;
  /** Chapters in first-seen order, as the writer named them. */
  chapterSequence: string[];
  milestones: TimelineLabelTrace[];
  distinctMilestones: number;
  truncatedMilestones: number;
  turningPoints: TimelineLabelTrace[];
  distinctTurningPoints: number;
  truncatedTurningPoints: number;
  anniversaries: TimelineLabelTrace[];
  distinctAnniversaries: number;
  truncatedAnniversaries: number;
  kinds: TimelineKindUse[];
  kindTaggedEntries: number;
  people: TimelineLabelTrace[];
  distinctPeople: number;
  truncatedPeople: number;
  places: TimelineLabelTrace[];
  distinctPlaces: number;
  truncatedPlaces: number;
  eventDatedEntries: number;
  earliestEventDate: string | null;
  latestEventDate: string | null;
  medianOffsetDays: number | null;
  meanOffsetDays: number | null;
  offsetBands: TimelineOffsetBand[];
  sameCalendarDays: TimelineSameCalendarDay[];
  truncatedSameCalendarDays: number;
  moodTaggedEntries: number;
  moodCoTags: TimelineMoodCoTag[];
  periods: TimelinePeriod[];
  truncatedPeriods: number;
  years: TimelineYear[];
  comparison: TimelineComparison | null;
  profiles: TimelineProfilePoint[];
  truncatedProfiles: number;
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface TimelineDepthOptions {
  today?: string;
  timeZone?: string;
  from?: string;
  to?: string;
  maxProfiles?: number;
  maxLabels?: number;
  /** Quiet days before a re-naming / writing day counts as a return. */
  returnQuietDays?: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const shareOf = (part: number, whole: number): number =>
  whole > 0 ? round2(part / whole) : 0;
const plural = (n: number, one: string, many: string): string =>
  n === 1 ? one : many;

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

function clampCap(raw: number | undefined, fallback: number): number {
  if (raw === undefined || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.trunc(raw));
}

interface CountedEntry {
  entry: TimelineEntry;
  day: string;
  hour: number;
  marks: TimelineMarks;
  profile: TimelineTextProfile | null;
}

function traceLabels(
  counted: readonly CountedEntry[],
  pick: (marks: TimelineMarks) => string[],
  anchorEntries: number,
  returnQuietDays: number,
): TimelineLabelTrace[] {
  const byLabel = new Map<string, string[]>();
  for (const item of counted) {
    if (!item.marks.isAnchor) continue;
    for (const label of pick(item.marks)) {
      const days = byLabel.get(label) ?? [];
      days.push(item.day);
      byLabel.set(label, days);
    }
  }
  const traces: TimelineLabelTrace[] = [];
  for (const [label, days] of byLabel) {
    const sorted = [...days].sort();
    const distinctDays = [...new Set(sorted)];
    let returnsAfterQuiet = 0;
    let longestGapDays = 0;
    for (let i = 1; i < distinctDays.length; i++) {
      const gap = daysBetween(distinctDays[i - 1], distinctDays[i]);
      longestGapDays = Math.max(longestGapDays, gap);
      if (gap - 1 >= returnQuietDays) returnsAfterQuiet++;
    }
    traces.push({
      label,
      entries: sorted.length,
      days: distinctDays.length,
      share: shareOf(sorted.length, anchorEntries),
      firstSeen: sorted[0],
      lastSeen: sorted[sorted.length - 1],
      spanDays: daysBetween(sorted[0], sorted[sorted.length - 1]),
      returnsAfterQuiet,
      longestGapDays,
    });
  }
  return traces.sort(
    (a, b) =>
      b.entries - a.entries ||
      a.firstSeen.localeCompare(b.firstSeen) ||
      a.label.localeCompare(b.label),
  );
}

function coOccurrence(
  counted: readonly CountedEntry[],
  pick: (marks: TimelineMarks) => string[],
): TimelineNamePair[] {
  const pairs = new Map<string, TimelineNamePair>();
  for (const item of counted) {
    if (!item.marks.isAnchor) continue;
    const labels = [...pick(item.marks)].sort();
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        const key = `${labels[i]} ${labels[j]}`;
        const pair = pairs.get(key) ?? {
          first: labels[i],
          second: labels[j],
          count: 0,
        };
        pair.count++;
        pairs.set(key, pair);
      }
    }
  }
  return [...pairs.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.first.localeCompare(b.first) ||
        a.second.localeCompare(b.second),
    )
    .slice(0, MAX_PAIRS);
}

/**
 * Aggregate timeline depth over a set of entries. Deterministic
 * regardless of input order; totals always cover every counted
 * entry even when shown profiles / labels / periods are capped.
 */
export function timelineDepth(
  entries: readonly TimelineEntry[],
  options: TimelineDepthOptions = {},
): TimelineDepth {
  const timeZone = options.timeZone;
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(timeZone);
  const from = options.from && isDateKey(options.from) ? options.from : null;
  const to = options.to && isDateKey(options.to) ? options.to : null;
  const maxProfiles = clampCap(
    options.maxProfiles,
    TIMELINE_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxLabels = clampCap(
    options.maxLabels,
    TIMELINE_DEPTH_DEFAULT_MAX_LABELS,
  );
  const returnQuietDays =
    options.returnQuietDays !== undefined &&
    Number.isFinite(options.returnQuietDays)
      ? Math.max(0, Math.trunc(options.returnQuietDays))
      : TIMELINE_DEPTH_DEFAULT_RETURN_QUIET_DAYS;

  const counted: CountedEntry[] = [];
  const privateDays: string[] = [];
  let futureExcluded = 0;
  let invalidEntries = 0;

  for (const entry of entries) {
    let day: string;
    let hour: number;
    try {
      if (!Number.isFinite(entry.createdAt)) throw new RangeError("date");
      day = dateKey(entry.createdAt, timeZone);
      hour = timelineLocalHour(entry.createdAt, timeZone);
    } catch {
      invalidEntries++;
      continue;
    }
    if (day > today) {
      futureExcluded++;
      continue;
    }
    if ((from && day < from) || (to && day > to)) continue;
    if (isPrivateForAnalytics(entry)) {
      // Existence only: the day is calendar metadata, nothing else
      // about the entry is read.
      privateDays.push(day);
      continue;
    }
    const { marks, profile } = profileTimelineEntry(entry);
    counted.push({ entry, day, hour, marks, profile });
  }

  counted.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      a.entry.createdAt - b.entry.createdAt ||
      a.entry.id.localeCompare(b.entry.id),
  );
  privateDays.sort();

  const anchors = counted.filter((c) => c.marks.isAnchor);
  const anchorEntries = anchors.length;
  const countedEntries = counted.length;
  const privateExcluded = privateDays.length;
  const entriesInRange = countedEntries + privateExcluded;

  const writingDayKeys = [...new Set(counted.map((c) => c.day))].sort();
  const anchorDayKeys = [...new Set(anchors.map((c) => c.day))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const spanDays =
    firstDay && lastDay ? daysBetween(firstDay, lastDay) : 0;

  // --- gaps between writing days -------------------------------------------
  const gaps: number[] = [];
  let longestQuietDays: number | null = null;
  let longestQuietFrom: string | null = null;
  let longestQuietTo: string | null = null;
  let returnsAfterQuiet = 0;
  for (let i = 1; i < writingDayKeys.length; i++) {
    const gap = daysBetween(writingDayKeys[i - 1], writingDayKeys[i]);
    gaps.push(gap);
    const quiet = gap - 1;
    if (quiet >= returnQuietDays) returnsAfterQuiet++;
    if (longestQuietDays === null || quiet > longestQuietDays) {
      longestQuietDays = quiet;
      longestQuietFrom = writingDayKeys[i - 1];
      longestQuietTo = writingDayKeys[i];
    }
  }
  const gapBands: TimelineGapBand[] = TIMELINE_GAP_BANDS.map((band) => {
    const count = gaps.filter((g) => g >= band.min && g <= band.max).length;
    return {
      key: band.key,
      label: band.label,
      gaps: count,
      share: shareOf(count, gaps.length),
    };
  });

  // --- anchored word counts and wording ------------------------------------
  const wordCounts = anchors.map((a) => a.profile?.words ?? 0);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const lengthBands: TimelineLengthBand[] = TIMELINE_LENGTH_BANDS.map(
    (band) => {
      const count = wordCounts.filter(
        (w) => w >= band.min && w <= band.max,
      ).length;
      return {
        key: band.key,
        label: band.label,
        entries: count,
        share: shareOf(count, anchorEntries),
      };
    },
  );
  const shapeCounts = new Map<TimelineShape, number>();
  for (const anchor of anchors) {
    for (const shape of anchor.profile?.shapes ?? []) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes: TimelineShapeUse[] = (
    Object.keys(TIMELINE_SHAPE_LABELS) as TimelineShape[]
  )
    .map((shape) => ({
      shape,
      label: TIMELINE_SHAPE_LABELS[shape],
      entries: shapeCounts.get(shape) ?? 0,
      share: shareOf(shapeCounts.get(shape) ?? 0, anchorEntries),
    }))
    .filter((s) => s.entries > 0)
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  const phraseTotals = (
    pick: (p: TimelineTextProfile) => number,
  ): { entries: number; total: number } => {
    let withHits = 0;
    let total = 0;
    for (const anchor of anchors) {
      const hits = anchor.profile ? pick(anchor.profile) : 0;
      if (hits > 0) withHits++;
      total += hits;
    }
    return { entries: withHits, total };
  };
  const pastFrame = phraseTotals((p) => p.pastFramePhrases);
  const presentFrame = phraseTotals((p) => p.presentFramePhrases);
  const forward = phraseTotals((p) => p.forwardPhrases);

  // --- weekdays and hours ---------------------------------------------------
  const weekdays: TimelineWeekdayUse[] = TIMELINE_WEEKDAY_LABELS.map(
    (label, index) => {
      const weekday = index as TimelineWeekday;
      const onDay = counted.filter(
        (c) => timelineWeekdayOf(c.day) === weekday,
      );
      return {
        weekday,
        label,
        entries: onDay.length,
        anchorEntries: onDay.filter((c) => c.marks.isAnchor).length,
        days: new Set(onDay.map((c) => c.day)).size,
        share: shareOf(onDay.length, countedEntries),
      };
    },
  );
  const weekendEntries = weekdays[5].entries + weekdays[6].entries;
  const timeBands: TimelineTimeBandUse[] = TIMELINE_TIME_BANDS.map((band) => {
    const inBand = counted.filter(
      (c) => timelineTimeBandForHour(c.hour) === band.key,
    );
    return {
      key: band.key,
      label: band.label,
      entries: inBand.length,
      anchorEntries: inBand.filter((c) => c.marks.isAnchor).length,
      share: shareOf(inBand.length, countedEntries),
    };
  });

  // --- named traces ----------------------------------------------------------
  const eraTraces = traceLabels(counted, (m) => m.eras, anchorEntries, returnQuietDays);
  const chapterTraces = traceLabels(counted, (m) => m.chapters, anchorEntries, returnQuietDays);
  const milestoneTraces = traceLabels(counted, (m) => m.milestones, anchorEntries, returnQuietDays);
  const turningTraces = traceLabels(counted, (m) => m.turningPoints, anchorEntries, returnQuietDays);
  const anniversaryTraces = traceLabels(counted, (m) => m.anniversaries, anchorEntries, returnQuietDays);
  const peopleTraces = traceLabels(counted, (m) => m.people, anchorEntries, returnQuietDays);
  const placeTraces = traceLabels(counted, (m) => m.places, anchorEntries, returnQuietDays);
  const cap = <T,>(list: T[]): T[] => list.slice(0, maxLabels);
  const truncated = (list: unknown[]): number =>
    Math.max(0, list.length - maxLabels);

  const eraOverlaps: TimelineEraOverlap[] = [];
  for (let i = 0; i < eraTraces.length; i++) {
    for (let j = i + 1; j < eraTraces.length; j++) {
      const a = eraTraces[i];
      const b = eraTraces[j];
      const start = a.firstSeen > b.firstSeen ? a.firstSeen : b.firstSeen;
      const end = a.lastSeen < b.lastSeen ? a.lastSeen : b.lastSeen;
      if (start <= end) {
        eraOverlaps.push({
          first: a.label,
          second: b.label,
          overlapDays: daysBetween(start, end) + 1,
        });
      }
    }
  }
  eraOverlaps.sort(
    (a, b) =>
      b.overlapDays - a.overlapDays ||
      a.first.localeCompare(b.first) ||
      a.second.localeCompare(b.second),
  );

  const chapterSequence = [...chapterTraces]
    .sort(
      (a, b) =>
        a.firstSeen.localeCompare(b.firstSeen) ||
        a.label.localeCompare(b.label),
    )
    .map((c) => c.label);

  const kindCounts = new Map<TimelineKind, number>();
  for (const anchor of anchors) {
    for (const kind of anchor.marks.kinds) {
      kindCounts.set(kind, (kindCounts.get(kind) ?? 0) + 1);
    }
  }
  const kinds: TimelineKindUse[] = TIMELINE_KINDS.filter((kind) =>
    kindCounts.has(kind),
  )
    .map((kind) => ({
      kind,
      label: TIMELINE_KIND_LABELS[kind],
      entries: kindCounts.get(kind) ?? 0,
      share: shareOf(kindCounts.get(kind) ?? 0, anchorEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.kind.localeCompare(b.kind));

  // --- stated event dates -----------------------------------------------------
  const dated = anchors.filter((a) => a.marks.eventDate !== null);
  const offsets = dated.map((a) =>
    daysBetween(a.marks.eventDate as string, a.day),
  );
  const eventDates = dated.map((a) => a.marks.eventDate as string).sort();
  const offsetBands: TimelineOffsetBand[] = TIMELINE_OFFSET_BANDS.map(
    (band) => {
      const count = offsets.filter((o) => o >= band.min && o <= band.max).length;
      return {
        key: band.key,
        label: band.label,
        entries: count,
        share: shareOf(count, dated.length),
      };
    },
  );

  // --- same calendar day across years (anchored entries) ----------------------
  const byMonthDay = new Map<string, string[]>();
  for (const anchor of anchors) {
    const monthDay = anchor.day.slice(5);
    const days = byMonthDay.get(monthDay) ?? [];
    days.push(anchor.day);
    byMonthDay.set(monthDay, days);
  }
  const sameCalendarDaysAll: TimelineSameCalendarDay[] = [];
  for (const [monthDay, days] of byMonthDay) {
    const years = [...new Set(days.map((d) => Number(d.slice(0, 4))))].sort(
      (a, b) => a - b,
    );
    if (years.length < 2) continue;
    const sorted = [...days].sort();
    sameCalendarDaysAll.push({
      monthDay,
      entries: days.length,
      years,
      firstSeen: sorted[0],
      lastSeen: sorted[sorted.length - 1],
    });
  }
  sameCalendarDaysAll.sort(
    (a, b) => b.entries - a.entries || a.monthDay.localeCompare(b.monthDay),
  );

  // --- mood co-tags (writer tags on the same anchored entries) ----------------
  const moodCounts = new Map<string, number>();
  let moodTaggedEntries = 0;
  for (const anchor of anchors) {
    const { moods } = extractWriterMoodEnergy(anchor.entry);
    if (moods.length > 0) moodTaggedEntries++;
    for (const mood of moods) {
      moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
    }
  }
  const moodCoTags: TimelineMoodCoTag[] = [...moodCounts.entries()]
    .map(([label, count]) => ({
      label,
      entries: count,
      share: shareOf(count, moodTaggedEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label))
    .slice(0, maxLabels);

  // --- monthly periods and yearly rollup ---------------------------------------
  const allDays = [...writingDayKeys, ...privateDays].sort();
  const periods: TimelinePeriod[] = [];
  let truncatedPeriods = 0;
  if (allDays.length > 0) {
    const startMonth = (from ?? allDays[0]).slice(0, 7);
    const endMonth = (to ?? allDays[allDays.length - 1]).slice(0, 7);
    const monthKeys: string[] = [];
    let cursor = `${startMonth}-01`;
    // Bounded by the cap check below; the loop itself is capped so a
    // multi-century span cannot spin.
    for (let i = 0; i < MAX_PERIODS + 1200; i++) {
      monthKeys.push(cursor.slice(0, 7));
      if (cursor.slice(0, 7) >= endMonth) break;
      const [y, m] = cursor.split("-").map(Number);
      cursor =
        m === 12
          ? `${String(y + 1).padStart(4, "0")}-01-01`
          : `${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}-01`;
    }
    truncatedPeriods = Math.max(0, monthKeys.length - MAX_PERIODS);
    for (const key of monthKeys.slice(-MAX_PERIODS)) {
      const inMonth = counted.filter((c) => c.day.startsWith(key));
      const monthAnchors = inMonth.filter((c) => c.marks.isAnchor);
      const monthWords = monthAnchors.reduce(
        (sum, c) => sum + (c.profile?.words ?? 0),
        0,
      );
      const monthPrivate = privateDays.filter((d) =>
        d.startsWith(key),
      ).length;
      periods.push({
        key,
        label: key,
        entries: inMonth.length + monthPrivate,
        anchorEntries: monthAnchors.length,
        writingDays: new Set(inMonth.map((c) => c.day)).size,
        privateEntries: monthPrivate,
        totalWords: monthWords,
        meanWords:
          monthAnchors.length > 0
            ? round2(monthWords / monthAnchors.length)
            : 0,
      });
    }
  }

  const yearMap = new Map<number, TimelineYear>();
  const yearOf = (day: string): TimelineYear => {
    const year = Number(day.slice(0, 4));
    let row = yearMap.get(year);
    if (!row) {
      row = {
        year,
        entries: 0,
        anchorEntries: 0,
        writingDays: 0,
        privateEntries: 0,
        totalWords: 0,
      };
      yearMap.set(year, row);
    }
    return row;
  };
  const yearDays = new Map<number, Set<string>>();
  for (const item of counted) {
    const row = yearOf(item.day);
    row.entries++;
    if (item.marks.isAnchor) {
      row.anchorEntries++;
      row.totalWords += item.profile?.words ?? 0;
    }
    const days = yearDays.get(row.year) ?? new Set<string>();
    days.add(item.day);
    yearDays.set(row.year, days);
  }
  for (const day of privateDays) {
    const row = yearOf(day);
    row.entries++;
    row.privateEntries++;
  }
  for (const row of yearMap.values()) {
    row.writingDays = yearDays.get(row.year)?.size ?? 0;
  }
  const years = [...yearMap.values()].sort((a, b) => a.year - b.year);

  // --- earlier / later comparison (sample-gated) --------------------------------
  let comparison: TimelineComparison | null = null;
  if (anchorEntries >= 8 && anchorDayKeys.length >= 2) {
    const firstAnchor = anchorDayKeys[0];
    const lastAnchor = anchorDayKeys[anchorDayKeys.length - 1];
    const anchorSpan = daysBetween(firstAnchor, lastAnchor);
    if (anchorSpan >= 28) {
      const midpoint = addDays(firstAnchor, Math.floor(anchorSpan / 2));
      const earlier = anchors.filter((a) => a.day <= midpoint);
      const later = anchors.filter((a) => a.day > midpoint);
      if (earlier.length >= 4 && later.length >= 4) {
        const summarize = (group: CountedEntry[]) => {
          const groupDated = group.filter((a) => a.marks.eventDate !== null);
          const groupOffsets = groupDated.map((a) =>
            daysBetween(a.marks.eventDate as string, a.day),
          );
          return {
            entries: group.length,
            meanWords: round2(
              group.reduce((s, a) => s + (a.profile?.words ?? 0), 0) /
                group.length,
            ),
            eraShare: shareOf(
              group.filter((a) => a.marks.eras.length > 0).length,
              group.length,
            ),
            datedShare: shareOf(groupDated.length, group.length),
            meanOffset:
              groupOffsets.length > 0
                ? round2(
                    groupOffsets.reduce((s, n) => s + n, 0) /
                      groupOffsets.length,
                  )
                : null,
          };
        };
        const e = summarize(earlier);
        const l = summarize(later);
        comparison = {
          earlierEntries: e.entries,
          laterEntries: l.entries,
          earlierMeanWords: e.meanWords,
          laterMeanWords: l.meanWords,
          earlierEraTaggedShare: e.eraShare,
          laterEraTaggedShare: l.eraShare,
          earlierEventDatedShare: e.datedShare,
          laterEventDatedShare: l.datedShare,
          earlierMeanOffsetDays: e.meanOffset,
          laterMeanOffsetDays: l.meanOffset,
        };
      }
    }
  }

  // --- profiles (most recent kept) ----------------------------------------------
  const allProfiles: TimelineProfilePoint[] = anchors.map((a) => ({
    id: a.entry.id,
    dateKey: a.day,
    weekday: timelineWeekdayOf(a.day),
    timeBand: timelineTimeBandForHour(a.hour),
    words: a.profile?.words ?? 0,
    sources: a.marks.sources,
    milestones: a.marks.milestones,
    turningPoints: a.marks.turningPoints,
    eras: a.marks.eras,
    chapters: a.marks.chapters,
    anniversaries: a.marks.anniversaries,
    kinds: a.marks.kinds,
    people: a.marks.people,
    places: a.marks.places,
    eventDate: a.marks.eventDate,
    eventOffsetDays: a.marks.eventDate
      ? daysBetween(a.marks.eventDate, a.day)
      : null,
    shapes: a.profile?.shapes ?? [],
  }));
  const profiles =
    maxProfiles === 0 ? [] : allProfiles.slice(-maxProfiles);

  // --- label and observations -----------------------------------------------------
  const exclusions: string[] = [];
  if (privateExcluded > 0) {
    exclusions.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry", "entries")} excluded unread`,
    );
  }
  if (futureExcluded > 0) {
    exclusions.push(
      `${futureExcluded} future-dated ${plural(futureExcluded, "entry", "entries")} excluded`,
    );
  }
  if (invalidEntries > 0) {
    exclusions.push(
      `${invalidEntries} ${plural(invalidEntries, "entry", "entries")} with an unusable date excluded`,
    );
  }
  const label =
    (anchorEntries === 0
      ? "No writer-marked timeline entries in range."
      : `${anchorEntries} writer-marked timeline ${plural(anchorEntries, "entry", "entries")} ` +
        `on ${anchorDayKeys.length} ${plural(anchorDayKeys.length, "day", "days")}, ` +
        `of ${countedEntries} counted ${plural(countedEntries, "entry", "entries")}.`) +
    (exclusions.length > 0 ? ` ${exclusions.join("; ")}.` : "");

  const observations: string[] = [];
  if (countedEntries === 0) {
    observations.push(
      "No counted entries in this range, so there is no timeline shape to describe yet.",
    );
  } else if (anchorEntries === 0) {
    observations.push(
      `None of the ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} ` +
        "carries a timeline mark; an unmarked day says nothing about whether the day mattered.",
    );
  } else {
    observations.push(
      `${anchorEntries} of ${countedEntries} counted entries carry a timeline mark, ` +
        `across ${anchorDayKeys.length} of ${writingDayKeys.length} writing days.`,
    );
    if (eraTraces.length > 0 && anchorEntries >= 4) {
      const top = eraTraces[0];
      observations.push(
        `The era name "${top.label}" sits on ${top.entries} of ${anchorEntries} anchored entries ` +
          `(${top.firstSeen} to ${top.lastSeen}); era names are your own tag words, ` +
          "and no boundary is drawn for you.",
      );
    }
    if (longestQuietDays !== null && longestQuietDays >= 30 && writingDayKeys.length >= 4) {
      observations.push(
        `The longest quiet stretch between writing days was ${longestQuietDays} days ` +
          `(${longestQuietFrom} to ${longestQuietTo}); quiet stretches subtract nothing.`,
      );
    }
    if (dated.length >= 3) {
      observations.push(
        `${dated.length} anchored entries state the date they are about; the median ` +
          `calendar-day offset from that date to the entry day is ${median(offsets)}.`,
      );
    }
    if (sameCalendarDaysAll.length > 0) {
      const top = sameCalendarDaysAll[0];
      observations.push(
        `Anchored entries fall on ${top.monthDay} in ${top.years.length} different years ` +
          `(${top.years.join(", ")}).`,
      );
    }
    if (countedEntries >= 8) {
      const busiest = [...weekdays].sort(
        (a, b) => b.entries - a.entries || a.weekday - b.weekday,
      )[0];
      observations.push(
        `${busiest.label} carries ${busiest.entries} of ${countedEntries} counted entries; ` +
          "weekday counts describe when entries were written, nothing more.",
      );
    }
    if (profiles.length < anchorEntries || truncated(eraTraces) > 0) {
      observations.push(
        `Shown profiles and names are capped; totals cover all ${anchorEntries} anchored entries.`,
      );
    }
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
    anchorEntries,
    unanchoredEntries: countedEntries - anchorEntries,
    anchorShare: shareOf(anchorEntries, countedEntries),
    writingDays: writingDayKeys.length,
    anchorDays: anchorDayKeys.length,
    firstDay,
    lastDay,
    firstAnchorDay: anchorDayKeys[0] ?? null,
    lastAnchorDay: anchorDayKeys[anchorDayKeys.length - 1] ?? null,
    spanDays,
    writingDayShare:
      firstDay && lastDay ? shareOf(writingDayKeys.length, spanDays + 1) : 0,
    entriesPer30Days:
      firstDay && lastDay
        ? round2((countedEntries * 30) / (spanDays + 1))
        : 0,
    sourceCounts: SOURCE_ORDER.map((source) => ({
      source,
      entries: anchors.filter((a) => a.marks.sources.includes(source)).length,
    })),
    totalWords,
    meanWords: anchorEntries > 0 ? round2(totalWords / anchorEntries) : 0,
    medianWords: median(wordCounts) ?? 0,
    minWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
    maxWords: wordCounts.length > 0 ? Math.max(...wordCounts) : 0,
    emptyEntries: wordCounts.filter((w) => w === 0).length,
    lengthBands,
    shapes,
    dialogueEntries: anchors.filter(
      (a) => (a.profile?.quotedSpans ?? 0) > 0,
    ).length,
    totalQuotedSpans: anchors.reduce(
      (sum, a) => sum + (a.profile?.quotedSpans ?? 0),
      0,
    ),
    pastFrameEntries: pastFrame.entries,
    totalPastFramePhrases: pastFrame.total,
    presentFrameEntries: presentFrame.entries,
    totalPresentFramePhrases: presentFrame.total,
    forwardEntries: forward.entries,
    totalForwardPhrases: forward.total,
    thenAndNowEntries: shapeCounts.get("then-and-now") ?? 0,
    gapBands,
    medianGapDays: median(gaps),
    longestGapDays: gaps.length > 0 ? Math.max(...gaps) : null,
    longestQuietDays,
    longestQuietFrom,
    longestQuietTo,
    returnsAfterQuiet,
    weekdays,
    weekendEntries,
    weekendShare: shareOf(weekendEntries, countedEntries),
    timeBands,
    eras: cap(eraTraces),
    distinctEras: eraTraces.length,
    truncatedEras: truncated(eraTraces),
    eraTaggedEntries: anchors.filter((a) => a.marks.eras.length > 0).length,
    eraUntaggedEntries: anchors.filter((a) => a.marks.eras.length === 0)
      .length,
    recurringEras: eraTraces.filter((t) => t.entries >= 2).length,
    eraCoOccurrence: coOccurrence(counted, (m) => m.eras),
    eraOverlaps: eraOverlaps.slice(0, MAX_PAIRS),
    chapters: cap(chapterTraces),
    distinctChapters: chapterTraces.length,
    truncatedChapters: truncated(chapterTraces),
    chapterSequence,
    milestones: cap(milestoneTraces),
    distinctMilestones: milestoneTraces.length,
    truncatedMilestones: truncated(milestoneTraces),
    turningPoints: cap(turningTraces),
    distinctTurningPoints: turningTraces.length,
    truncatedTurningPoints: truncated(turningTraces),
    anniversaries: cap(anniversaryTraces),
    distinctAnniversaries: anniversaryTraces.length,
    truncatedAnniversaries: truncated(anniversaryTraces),
    kinds,
    kindTaggedEntries: anchors.filter((a) => a.marks.kinds.length > 0).length,
    people: cap(peopleTraces),
    distinctPeople: peopleTraces.length,
    truncatedPeople: truncated(peopleTraces),
    places: cap(placeTraces),
    distinctPlaces: placeTraces.length,
    truncatedPlaces: truncated(placeTraces),
    eventDatedEntries: dated.length,
    earliestEventDate: eventDates[0] ?? null,
    latestEventDate: eventDates[eventDates.length - 1] ?? null,
    medianOffsetDays: median(offsets),
    meanOffsetDays:
      offsets.length > 0
        ? round2(offsets.reduce((s, n) => s + n, 0) / offsets.length)
        : null,
    offsetBands,
    sameCalendarDays: cap(sameCalendarDaysAll),
    truncatedSameCalendarDays: truncated(sameCalendarDaysAll),
    moodTaggedEntries,
    moodCoTags,
    periods,
    truncatedPeriods,
    years,
    comparison,
    profiles,
    truncatedProfiles: anchorEntries - profiles.length,
    observations,
    label,
    disclaimer: TIMELINE_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// same calendar day lookup
// ---------------------------------------------------------------------------

export interface TimelineSameDayEntry {
  id: string;
  dateKey: string;
  /** Whole years before the reference year; 0 for the same year. */
  yearsAgo: number;
  isAnchor: boolean;
  eras: string[];
  milestones: string[];
  turningPoints: string[];
}

export interface TimelineSameDayResult {
  /** MM-DD actually looked up; null when the request was unusable. */
  monthDay: string | null;
  entries: TimelineSameDayEntry[];
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
}

/** True for a usable MM-DD month-day, including 02-29. */
export function isTimelineMonthDay(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  // 2024 is a leap year, so 02-29 validates and 02-30 does not.
  return isDateKey(`2024-${match[1]}-${match[2]}`);
}

/**
 * Counted entries written on one calendar month-day, most recent
 * first — the "on this day" view. Anchored and unanchored entries
 * both appear (the anchor flag and names say which is which);
 * private entries are excluded unread and counted. `monthDay`
 * defaults to today's month-day in `timeZone`.
 */
export function timelineSameDayEntries(
  entries: readonly TimelineEntry[],
  options: {
    monthDay?: string;
    today?: string;
    timeZone?: string;
  } = {},
): TimelineSameDayResult {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const monthDay =
    options.monthDay === undefined
      ? today.slice(5)
      : isTimelineMonthDay(options.monthDay)
        ? options.monthDay.trim()
        : null;
  if (monthDay === null) {
    return {
      monthDay: null,
      entries: [],
      privateExcluded: 0,
      futureExcluded: 0,
      invalidEntries: 0,
    };
  }
  const referenceYear = Number(today.slice(0, 4));
  const found: TimelineSameDayEntry[] = [];
  let privateExcluded = 0;
  let futureExcluded = 0;
  let invalidEntries = 0;
  for (const entry of entries) {
    let day: string;
    try {
      if (!Number.isFinite(entry.createdAt)) throw new RangeError("date");
      day = dateKey(entry.createdAt, options.timeZone);
    } catch {
      invalidEntries++;
      continue;
    }
    if (day.slice(5) !== monthDay) continue;
    if (day > today) {
      futureExcluded++;
      continue;
    }
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    const marks = extractTimelineMarks(entry);
    found.push({
      id: entry.id,
      dateKey: day,
      yearsAgo: referenceYear - Number(day.slice(0, 4)),
      isAnchor: marks.isAnchor,
      eras: marks.eras,
      milestones: marks.milestones,
      turningPoints: marks.turningPoints,
    });
  }
  found.sort(
    (a, b) => b.dateKey.localeCompare(a.dateKey) || a.id.localeCompare(b.id),
  );
  return { monthDay, entries: found, privateExcluded, futureExcluded, invalidEntries };
}

// ---------------------------------------------------------------------------
// chart + plain-text scaffold
// ---------------------------------------------------------------------------

export interface TimelineChart {
  /** Monthly points, x normalized 0–1 across shown periods. */
  points: Array<{
    x: number;
    key: string;
    entries: number;
    anchorEntries: number;
    writingDays: number;
  }>;
  eras: Array<{ label: string; entries: number }>;
  weekdays: Array<{ label: string; entries: number }>;
  timeBands: Array<{ label: string; entries: number }>;
  gapBands: Array<{ label: string; gaps: number }>;
  offsetBands: Array<{ label: string; entries: number }>;
}

export function timelineDepthChart(depth: TimelineDepth): TimelineChart {
  const lastIndex = Math.max(0, depth.periods.length - 1);
  return {
    points: depth.periods.map((period, index) => ({
      x: lastIndex === 0 ? 0 : round2(index / lastIndex),
      key: period.key,
      entries: period.entries,
      anchorEntries: period.anchorEntries,
      writingDays: period.writingDays,
    })),
    eras: depth.eras.map((era) => ({
      label: era.label,
      entries: era.entries,
    })),
    weekdays: depth.weekdays.map((day) => ({
      label: day.label,
      entries: day.entries,
    })),
    timeBands: depth.timeBands.map((band) => ({
      label: band.label,
      entries: band.entries,
    })),
    gapBands: depth.gapBands.map((band) => ({
      label: band.label,
      gaps: band.gaps,
    })),
    offsetBands: depth.offsetBands.map((band) => ({
      label: band.label,
      entries: band.entries,
    })),
  };
}

function traceLines(
  title: string,
  traces: readonly TimelineLabelTrace[],
  anchorEntries: number,
): string[] {
  if (traces.length === 0) return [];
  const lines = ["", title];
  for (const trace of traces.slice(0, 12)) {
    lines.push(
      `- ${trace.label}: ${trace.entries} of ${anchorEntries} anchored entries, ` +
        `${trace.firstSeen} to ${trace.lastSeen}`,
    );
  }
  return lines;
}

/**
 * Plain-text scaffold of the aggregate. Names and counts only —
 * entry titles and body text never appear here.
 */
export function timelineDepthText(depth: TimelineDepth): string {
  const lines: string[] = ["Timeline depth", depth.label, "", depth.disclaimer];
  if (depth.anchorEntries === 0) {
    lines.push("", "No writer-marked timeline entries in this range yet.");
  } else {
    lines.push(
      "",
      `Writing days: ${depth.writingDays} between ${depth.firstDay} and ${depth.lastDay}; ` +
        `${depth.anchorDays} of them carry a timeline mark.`,
    );
    if (depth.longestQuietDays !== null && depth.longestQuietDays > 0) {
      lines.push(
        `Longest quiet stretch: ${depth.longestQuietDays} days ` +
          `(${depth.longestQuietFrom} to ${depth.longestQuietTo}).`,
      );
    }
    lines.push(
      ...traceLines("Eras (your tag words):", depth.eras, depth.anchorEntries),
      ...traceLines(
        "Chapters (your tag words):",
        depth.chapters,
        depth.anchorEntries,
      ),
      ...traceLines(
        "Milestones (your tag words):",
        depth.milestones,
        depth.anchorEntries,
      ),
      ...traceLines(
        "Turning points (your tag words):",
        depth.turningPoints,
        depth.anchorEntries,
      ),
      ...traceLines(
        "Anniversaries (your tag words):",
        depth.anniversaries,
        depth.anchorEntries,
      ),
    );
    if (depth.eventDatedEntries > 0) {
      lines.push(
        "",
        `Stated event dates: ${depth.earliestEventDate} to ${depth.latestEventDate}, ` +
          `median calendar-day offset ${depth.medianOffsetDays} across ` +
          `${depth.eventDatedEntries} dated ${plural(depth.eventDatedEntries, "entry", "entries")}.`,
      );
    }
    lines.push(
      "",
      `Past-frame wording on ${depth.pastFrameEntries} of ${depth.anchorEntries} anchored entries; ` +
        `present-frame wording on ${depth.presentFrameEntries}, forward-looking wording on ` +
        `${depth.forwardEntries}. Wording counts only.`,
    );
    if (depth.moodCoTags.length > 0) {
      lines.push("", "Mood words tagged on the same entries (counts only):");
      for (const mood of depth.moodCoTags.slice(0, 12)) {
        lines.push(
          `- ${mood.label}: ${mood.entries} of ${depth.moodTaggedEntries} mood-tagged anchored entries`,
        );
      }
    }
    if (depth.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of depth.periods) {
        lines.push(
          `- ${period.label}: ${period.anchorEntries} anchored ` +
            `${plural(period.anchorEntries, "entry", "entries")} of ${period.entries} ` +
            `on ${period.writingDays} writing ${plural(period.writingDays, "day", "days")}` +
            (period.privateEntries > 0
              ? `, ${period.privateEntries} private unread`
              : "") +
            `, mean ${period.meanWords} words`,
        );
      }
    }
  }
  if (depth.observations.length > 0) {
    lines.push("", ...depth.observations.map((o) => `- ${o}`));
  }
  return lines.join("\n");
}
