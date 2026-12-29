/*
 * VersoPad gratitude depth (wave 15, lane 7) — pure functions, no I/O.
 *
 * Descriptive patterns in the writer's gratitude entries over time:
 * how many entries the writer marked as gratitude, on how many days,
 * how they are shaped (itemized lists, paragraphs, letters), which
 * subjects the writer named in tags and how those names recur, which
 * gratitude methods and prompts were used, and which writer-tagged
 * mood words happen to sit on the same entries.
 *
 * Descriptive only, by design:
 * - An entry is a gratitude entry here ONLY when the writer marked
 *   it: a `gratitude: true` field, writer-named subjects
 *   (`gratitudeFor` field or `gratitude:` / `thanks:` /
 *   `thankful-for:` tags), a bare `gratitude` / `thankful` /
 *   `thanks` tag, a gratitude method id, or a gratitude prompt id.
 *   Titles and body text are never scanned to decide this — an entry
 *   full of thank-you words but no mark reads as unmarked, and an
 *   explicit `gratitude: false` field overrides every other mark.
 *   Subjects are the writer's own tag words, normalized only for
 *   case and spacing; they are never inferred, merged, or reworded,
 *   so "mom" and "mother" stay two subjects until the writer says
 *   otherwise.
 * - There is NO gratitude score, depth rating, or quality ranking
 *   anywhere in this file. More entries, longer entries, more items,
 *   or more named subjects are counts, not verdicts; nothing here
 *   says one shape of gratitude writing is better or healthier than
 *   another, and nothing claims the practice changes mood or health.
 *   Mood words counted alongside gratitude entries are writer tags
 *   on the same entries — co-occurrence counts with sample sizes,
 *   never a cause, an effect, or a reading of how the writer felt.
 * - No streaks and no schedule: days add up and stay counted, quiet
 *   stretches subtract nothing, and a subject named again after a
 *   long gap is counted as a return, never as something that lapsed.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its marks,
 *   tags, subjects, and text are never read, so it cannot be counted
 *   as a gratitude entry here; every exclusion is counted and stated
 *   in the returned label, never silent.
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
import { JOURNAL_METHODS } from "./journalDepth";
import {
  GRATITUDE_LETTER_METHODS,
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";
import { REFLECTION_PROMPTS } from "./prompts";

export const GRATITUDE_DEPTH_DISCLAIMER =
  "These patterns only count entries you marked as gratitude — how many, on which days, " +
  "how they are shaped, and the subject, method, prompt, and mood tags you applied. " +
  "They do not score gratitude or quality, infer feelings, or claim the practice changes anything.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const GRATITUDE_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown named subjects; most-named kept. */
export const GRATITUDE_DEPTH_DEFAULT_MAX_SUBJECTS = 24;
/** Safety cap on generated monthly periods (~30 years). */
const MAX_PERIODS = 366;
/** Subject co-occurrence pairs shown at most. */
const MAX_SUBJECT_PAIRS = 12;
/** Quiet days before a subject's reappearance counts as a return. */
export const GRATITUDE_DEPTH_DEFAULT_SUBJECT_RETURN_QUIET_DAYS = 30;

// ---------------------------------------------------------------------------
// the gratitude method / prompt banks (derived, never hand-copied)
// ---------------------------------------------------------------------------

/**
 * Method ids that mark an entry as gratitude: the depth-1
 * "gratitude" method plus every depth-2 method of kind "gratitude".
 * Letter methods (including the thank-you letter) are not included:
 * a letter is its own practice, and only the writer's own gratitude
 * mark — not this module — can also count it here.
 */
export const GRATITUDE_METHOD_IDS: readonly string[] = Object.freeze([
  ...JOURNAL_METHODS.filter((method) => method.id === "gratitude").map(
    (method) => method.id,
  ),
  ...GRATITUDE_LETTER_METHODS.filter((method) => method.kind === "gratitude").map(
    (method) => method.id,
  ),
]);

const GRATITUDE_METHOD_NAMES = new Map<string, string>([
  ...JOURNAL_METHODS.filter((method) => method.id === "gratitude").map(
    (method) => [method.id, method.name] as const,
  ),
  ...GRATITUDE_LETTER_METHODS.filter((method) => method.kind === "gratitude").map(
    (method) => [method.id, method.name] as const,
  ),
]);

/**
 * Prompt ids that mark an entry as gratitude: the prompts belonging
 * to the gratitude methods above, plus the reflection prompt bank's
 * gratitude category.
 */
export const GRATITUDE_PROMPT_IDS: readonly string[] = Object.freeze([
  ...new Set([
    ...JOURNAL_METHODS.filter((method) => method.id === "gratitude").flatMap(
      (method) => method.prompts.map((prompt) => prompt.id),
    ),
    ...GRATITUDE_LETTER_METHODS.filter(
      (method) => method.kind === "gratitude",
    ).flatMap((method) => method.prompts.map((prompt) => prompt.id)),
    ...REFLECTION_PROMPTS.filter(
      (prompt) => prompt.category === "gratitude",
    ).map((prompt) => prompt.id),
  ]),
]);

const GRATITUDE_METHOD_ID_SET = new Set(GRATITUDE_METHOD_IDS);
const GRATITUDE_PROMPT_ID_SET = new Set(GRATITUDE_PROMPT_IDS);

/** True when `methodId` is one of the authored gratitude methods. */
export function isGratitudeMethodId(methodId: string): boolean {
  return GRATITUDE_METHOD_ID_SET.has(methodId);
}

/** True when `promptId` is one of the authored gratitude prompts. */
export function isGratitudePromptId(promptId: string): boolean {
  return GRATITUDE_PROMPT_ID_SET.has(promptId);
}

// ---------------------------------------------------------------------------
// input contract: writer-applied gratitude marks
// ---------------------------------------------------------------------------

/**
 * An entry as gratitude depth reads it. Every gratitude signal is
 * writer-applied: the `gratitude` / `gratitudeFor` / `promptId`
 * fields, or tags (`gratitude`, `gratitude:<subject>`,
 * `thanks:<subject>`, `thankful-for:<subject>`, `method:<id>`,
 * `prompt:<id>`). `methodId`, `mood`, and `energy` ride along from
 * the depth-2 contract. Body text is counted for shape only on
 * entries the writer already marked; it never creates a mark.
 */
export interface GratitudeEntry extends JournalDepth2Entry {
  /** Explicit writer mark. `false` overrides every other mark. */
  gratitude?: boolean;
  /** Writer-named subjects: who or what the entry thanks. */
  gratitudeFor?: string | readonly string[];
  promptId?: string;
}

/** Which writer-applied signals marked an entry as gratitude. */
export type GratitudeMarkSource = "field" | "subject" | "tag" | "method" | "prompt";

export interface GratitudeMarks {
  /** True only when a writer-applied signal marked the entry. */
  isGratitude: boolean;
  /** Signals that marked it, in a fixed order; empty when unmarked. */
  sources: GratitudeMarkSource[];
  /**
   * Writer-named subjects, normalized (lowercase, hyphens),
   * deduplicated, in the order named. Empty when the writer named
   * none — that says nothing about the entry either way.
   */
  subjects: string[];
  /** First valid writer method id (field wins over tags), or null. */
  methodId: string | null;
  /** True when `methodId` is an authored gratitude method. */
  methodIsGratitude: boolean;
  /** Normalized prompt ids the writer tagged, deduplicated. */
  promptIds: string[];
  /** The subset of `promptIds` from the authored gratitude banks. */
  gratitudePromptIds: string[];
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
}

/**
 * A tag a UI can store for a gratitude mark: bare `gratitude`, or
 * `gratitude:<subject>` when a usable subject is given. Null when a
 * subject was given but cannot be normalized into a tag word.
 */
export function gratitudeTagFor(subject?: string): string | null {
  if (subject === undefined) return "gratitude";
  const label = normalizeMoodLabel(subject);
  return label ? `gratitude:${label}` : null;
}

const BARE_GRATITUDE_TAGS = new Set(["gratitude", "thankful", "thanks"]);

/**
 * Read the writer's explicit gratitude marks off one entry. Only
 * the fields and namespaced/bare tags in the contract above are
 * consulted — title and body text are never scanned, so an unmarked
 * entry full of thank-you words reads as unmarked. Private/locked
 * entries return empty with `withheldPrivate: true`, even if the
 * caller passes fields or tags for them. An explicit
 * `gratitude: false` field overrides every other mark: the writer's
 * latest word wins, and subjects/sources come back empty.
 */
export function extractGratitudeMarks(entry: GratitudeEntry): GratitudeMarks {
  const empty: GratitudeMarks = {
    isGratitude: false,
    sources: [],
    subjects: [],
    methodId: null,
    methodIsGratitude: false,
    promptIds: [],
    gratitudePromptIds: [],
    withheldPrivate: false,
    invalidTags: [],
  };
  if (isPrivateForAnalytics(entry)) return { ...empty, withheldPrivate: true };

  const subjects: string[] = [];
  const promptIds: string[] = [];
  const invalidTags: string[] = [];
  let methodId: string | null = null;
  let fieldMarked = false;
  let bareTagMarked = false;

  const addSubject = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!subjects.includes(label)) subjects.push(label);
  };
  const addPrompt = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!promptIds.includes(label)) promptIds.push(label);
  };
  const addMethod = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (methodId === null) methodId = label;
  };

  if (entry.gratitude !== undefined) {
    if (entry.gratitude === true) fieldMarked = true;
    else if (entry.gratitude !== false) invalidTags.push("gratitude (field)");
  }
  if (entry.gratitudeFor !== undefined) {
    const named = Array.isArray(entry.gratitudeFor)
      ? entry.gratitudeFor
      : [entry.gratitudeFor];
    for (const raw of named) addSubject(raw, "gratitudeFor (field)");
  }
  if (entry.promptId !== undefined) addPrompt(entry.promptId, "promptId (field)");
  if (entry.methodId !== undefined) addMethod(entry.methodId, "methodId (field)");

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    if (BARE_GRATITUDE_TAGS.has(tag.toLowerCase())) {
      bareTagMarked = true;
      continue;
    }
    const match =
      /^(gratitude|thanks|thankful-for|method|prompt)\s*[:=]\s*(.*)$/i.exec(tag);
    if (!match) continue; // an ordinary tag; not ours to interpret
    const kind = match[1].toLowerCase();
    if (kind === "method") addMethod(match[2], tag);
    else if (kind === "prompt") addPrompt(match[2], tag);
    else addSubject(match[2], tag);
  }

  const gratitudePromptIds = promptIds.filter((id) =>
    GRATITUDE_PROMPT_ID_SET.has(id),
  );
  const methodIsGratitude =
    methodId !== null && GRATITUDE_METHOD_ID_SET.has(methodId);

  if (entry.gratitude === false) {
    // The writer explicitly unmarked this entry; that word stands.
    return {
      ...empty,
      methodId,
      methodIsGratitude,
      promptIds,
      gratitudePromptIds,
      invalidTags,
    };
  }

  const sources: GratitudeMarkSource[] = [];
  if (fieldMarked) sources.push("field");
  if (subjects.length > 0) sources.push("subject");
  if (bareTagMarked) sources.push("tag");
  if (methodIsGratitude) sources.push("method");
  if (gratitudePromptIds.length > 0) sources.push("prompt");

  return {
    isGratitude: sources.length > 0,
    sources,
    subjects,
    methodId,
    methodIsGratitude,
    promptIds,
    gratitudePromptIds,
    withheldPrivate: false,
    invalidTags,
  };
}

/** True when the writer marked this entry as gratitude (see above). */
export function isGratitudeEntry(entry: GratitudeEntry): boolean {
  return extractGratitudeMarks(entry).isGratitude;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, marked entries only)
// ---------------------------------------------------------------------------

export type GratitudeShape =
  | "single-line"
  | "itemized"
  | "multi-paragraph"
  | "letter-shaped"
  | "question-closing";

export const GRATITUDE_SHAPE_LABELS: Readonly<Record<GratitudeShape, string>> =
  Object.freeze({
    "single-line": "Single line",
    itemized: "Itemized (list lines)",
    "multi-paragraph": "Multiple paragraphs",
    "letter-shaped": "Letter-shaped (greeting or sign-off)",
    "question-closing": "Closes with a question",
  });

export interface GratitudeTextProfile {
  /** Word-like tokens: letters/numbers, contractions count once. */
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  nonEmptyLines: number;
  /** Bullet/numbered list lines — the "three things" shape, counted. */
  listItems: number;
  /** Words on each list line, marker excluded, in order. */
  itemWords: number[];
  /** Mean words per list item, 0 when there are no list items. */
  meanItemWords: number;
  longestItemWords: number;
  /** Sentences whose terminal punctuation includes "?". */
  questions: number;
  /** Sentences whose terminal punctuation includes "!". */
  exclamations: number;
  /** Structural shapes that apply; several can apply at once. */
  shapes: GratitudeShape[];
}

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const plural = (n: number, one: string, many: string): string =>
  n === 1 ? one : many;

function tokenize(text: string): string[] {
  const matches = text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .match(/[\p{L}\p{N}]+(?:'[\p{L}]+)?/gu);
  return matches ?? [];
}

const LIST_LINE = /^\s*(?:[-*•+]|\d{1,3}[.)])\s+(\S.*)$/;
const GREETING_LINE = /^\s*dear\b/i;
const SIGNOFF_LINE =
  /^\s*(?:love|sincerely|yours|thank you|thanks|with gratitude|warmly|best)[,.!]?$/i;

/**
 * Profile one entry's text: structure counts only — words, sentences,
 * paragraphs, list items and their lengths, question/exclamation
 * sentence counts. Nothing is read for meaning, sentiment, or
 * specificity; a list item is a list line, however it is worded.
 * Takes raw text, so callers must not pass a private entry's body;
 * `profileGratitudeEntry` is the guarded entry-level version.
 */
export function profileGratitudeText(
  bodyText: string | undefined,
): GratitudeTextProfile {
  const text = bodyText ?? "";
  const words = tokenize(text).length;
  const lines = text === "" ? [] : text.split(/\r?\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((part) => part.trim() !== "").length;

  const itemWords: number[] = [];
  for (const line of nonEmpty) {
    const match = LIST_LINE.exec(line);
    if (match) itemWords.push(tokenize(match[1]).length);
  }

  let sentences = 0;
  let questions = 0;
  let exclamations = 0;
  let lastIsQuestion = false;
  for (const match of text.matchAll(/[^.!?…]+(?:[.!?…]+|$)/g)) {
    const raw = match[0].trim();
    if (!raw || tokenize(raw).length === 0) continue;
    sentences++;
    const isQuestion = /\?[.!?…]*["'”’)\]]*$/.test(raw);
    if (isQuestion) questions++;
    if (/![.!?…]*["'”’)\]]*$/.test(raw)) exclamations++;
    lastIsQuestion = isQuestion;
  }

  const shapes: GratitudeShape[] = [];
  if (words > 0 && nonEmpty.length === 1) shapes.push("single-line");
  if (itemWords.length >= 2) shapes.push("itemized");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
  const letterShaped =
    nonEmpty.length > 0 &&
    (GREETING_LINE.test(nonEmpty[0]) ||
      nonEmpty.slice(-2).some((line) => SIGNOFF_LINE.test(line.trim())));
  if (letterShaped) shapes.push("letter-shaped");
  if (sentences > 0 && lastIsQuestion) shapes.push("question-closing");

  return {
    words,
    characters: text.length,
    sentences,
    paragraphs,
    nonEmptyLines: nonEmpty.length,
    listItems: itemWords.length,
    itemWords,
    meanItemWords:
      itemWords.length > 0
        ? round2(itemWords.reduce((sum, n) => sum + n, 0) / itemWords.length)
        : 0,
    longestItemWords: itemWords.reduce((max, n) => Math.max(max, n), 0),
    questions,
    exclamations,
    shapes,
  };
}

export interface GratitudeEntryProfile {
  entryId: string;
  marks: GratitudeMarks;
  /**
   * Text profile, or null when the entry is private/locked (text
   * never read) or not writer-marked as gratitude (text not read
   * for a practice the writer did not claim).
   */
  profile: GratitudeTextProfile | null;
  withheldPrivate: boolean;
}

/** Guarded single-entry profile: see `GratitudeEntryProfile.profile`. */
export function profileGratitudeEntry(
  entry: GratitudeEntry,
): GratitudeEntryProfile {
  const marks = extractGratitudeMarks(entry);
  if (marks.withheldPrivate) {
    return { entryId: entry.id, marks, profile: null, withheldPrivate: true };
  }
  return {
    entryId: entry.id,
    marks,
    profile: marks.isGratitude ? profileGratitudeText(entry.bodyText) : null,
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface GratitudeLengthBand {
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
  entries: number;
  /** Share of gratitude entries, 0–1. */
  share: number;
}

export const GRATITUDE_LENGTH_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}> = Object.freeze([
  { key: "empty", label: "No words yet", minWords: 0, maxWords: 0 },
  { key: "1-25", label: "1–25 words", minWords: 1, maxWords: 25 },
  { key: "26-75", label: "26–75 words", minWords: 26, maxWords: 75 },
  { key: "76-150", label: "76–150 words", minWords: 76, maxWords: 150 },
  { key: "151-300", label: "151–300 words", minWords: 151, maxWords: 300 },
  { key: "301+", label: "301+ words", minWords: 301, maxWords: null },
]);

export interface GratitudeItemCountBand {
  /** "0", "1", "2", "3", or "4+" list items. */
  items: string;
  entries: number;
  /** Share of gratitude entries, 0–1. */
  share: number;
}

export interface GratitudeSubjectTrace {
  /** The writer's own subject word, normalized. */
  label: string;
  entries: number;
  /** Distinct days the subject was named on. */
  days: number;
  /** Share of subject-tagged gratitude entries, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /**
   * Times the subject was named again after at least the return
   * quiet window with no naming. A return is counted, never framed
   * as anything having lapsed.
   */
  returnsAfterQuiet: number;
  /** Longest gap in days between namings, or null if named once. */
  longestGapDays: number | null;
}

export interface GratitudeMethodUse {
  methodId: string;
  /** Authored method name, or null for a writer-invented method id. */
  name: string | null;
  entries: number;
  /** Share of gratitude entries, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
}

export interface GratitudePromptUse {
  promptId: string;
  /** True when the id is from the authored gratitude banks. */
  isGratitudePrompt: boolean;
  entries: number;
  firstSeen: string;
  lastSeen: string;
}

export interface GratitudeMoodCoTag {
  label: string;
  entries: number;
  /** Share of mood-tagged gratitude entries, 0–1. */
  share: number;
}

export interface GratitudePeriod {
  /** "2026-12" */
  key: string;
  label: string;
  start: string;
  end: string;
  /** Entries in the month, private included. */
  entries: number;
  countedEntries: number;
  privateEntries: number;
  gratitudeEntries: number;
  gratitudeDays: number;
  words: number;
  /** Mean words per gratitude entry in the month, 0 when none. */
  meanWords: number;
  itemizedEntries: number;
  subjectTaggedEntries: number;
  distinctSubjects: number;
}

export interface GratitudeComparison {
  /** First day of the later half of the gratitude span. */
  splitDate: string;
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  /** Share of entries with 2+ list items, each side (0–1). */
  earlierItemizedShare: number;
  laterItemizedShare: number;
  /** Share of entries naming at least one subject, each side (0–1). */
  earlierSubjectTaggedShare: number;
  laterSubjectTaggedShare: number;
  earlierMeanSubjects: number;
  laterMeanSubjects: number;
}

export interface GratitudeProfilePoint {
  entryId: string;
  dateKey: string;
  profile: GratitudeTextProfile;
  subjects: string[];
  sources: GratitudeMarkSource[];
  methodId: string | null;
  promptIds: string[];
}

export interface GratitudeDepth {
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose marks were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, unread. */
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  invalidTagCount: number;
  /** Counted entries the writer marked as gratitude. */
  gratitudeEntries: number;
  /** Counted entries with no gratitude mark. They say nothing either way. */
  unmarkedEntries: number;
  /** gratitudeEntries / countedEntries, 0–1. */
  gratitudeShare: number;
  /** Distinct days with a marked gratitude entry. Only ever grows. */
  gratitudeDays: number;
  firstGratitudeDay: string | null;
  lastGratitudeDay: string | null;
  /** Days from first to last gratitude day inclusive, 0 when none. */
  spanDays: number;
  /** How entries were marked; one entry can carry several sources. */
  sourceCounts: Array<{ source: GratitudeMarkSource; entries: number }>;
  /** Gratitude entries with no words. Counted, not judged. */
  emptyEntries: number;
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  lengthBands: GratitudeLengthBand[];
  /** Gratitude entries with 2+ list items. */
  itemizedEntries: number;
  itemizedShare: number;
  totalListItems: number;
  meanItemsPerItemizedEntry: number;
  itemCountDistribution: GratitudeItemCountBand[];
  shapes: Array<{ shape: GratitudeShape; label: string; entries: number; share: number }>;
  /** Gratitude entries naming at least one subject. */
  subjectTaggedEntries: number;
  subjectUntaggedEntries: number;
  distinctSubjects: number;
  /** Subjects named in exactly one entry / in two or more. */
  subjectsNamedOnce: number;
  recurringSubjects: number;
  /** Shown subjects (most-named kept), capped by `maxSubjects`. */
  subjects: GratitudeSubjectTrace[];
  truncatedSubjects: number;
  subjectCoOccurrence: Array<{ first: string; second: string; count: number }>;
  /** Gratitude entries carrying any writer method id. */
  methodTaggedEntries: number;
  methods: GratitudeMethodUse[];
  /** Gratitude entries carrying any writer prompt id. */
  promptTaggedEntries: number;
  prompts: GratitudePromptUse[];
  /**
   * Writer mood words tagged on gratitude entries. Co-occurrence
   * counts only — no link between the practice and the word is
   * claimed or implied.
   */
  moodTaggedEntries: number;
  moodCoTags: GratitudeMoodCoTag[];
  /** Writer energy words tagged on gratitude entries, same rule. */
  energyTaggedEntries: number;
  energyCoTags: GratitudeMoodCoTag[];
  /** Contiguous months, oldest first, empty months included. */
  periods: GratitudePeriod[];
  truncatedPeriods: number;
  comparison: GratitudeComparison | null;
  /** Shown per-entry profiles (most recent kept), oldest first. */
  profiles: GratitudeProfilePoint[];
  truncatedProfiles: number;
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface GratitudeDepthOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  /** Safety cap on shown profiles (most recent kept). Default 200. */
  maxProfiles?: number;
  /** Safety cap on shown subjects (most-named kept). Default 24. */
  maxSubjects?: number;
  /** Quiet days before a subject re-naming counts as a return. Default 30. */
  subjectReturnQuietDays?: number;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

interface GratitudeItem {
  entry: GratitudeEntry;
  dateKey: string;
  marks: GratitudeMarks;
  profile: GratitudeTextProfile;
  moods: string[];
  energyLabel: string | null;
}

/**
 * Descriptive gratitude patterns over the writer's entries. Range
 * defaults to the first-to-last entry day in range; `from`/`to`
 * (inclusive date keys) narrow or widen it, and months between are
 * shown even when empty. Future-dated and dateless entries are
 * excluded and counted; private entries are counted as written with
 * their marks and text unread, so they never add to the gratitude
 * counts. Aggregates always cover every marked entry, even when
 * shown profiles, subjects, or months are truncated by their caps.
 */
export function gratitudeDepth(
  entries: readonly GratitudeEntry[],
  options: GratitudeDepthOptions = {},
): GratitudeDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    GRATITUDE_DEPTH_DEFAULT_MAX_PROFILES,
    1,
    10_000,
  );
  const maxSubjects = clampInt(
    options.maxSubjects,
    GRATITUDE_DEPTH_DEFAULT_MAX_SUBJECTS,
    1,
    10_000,
  );
  const returnQuietDays = clampInt(
    options.subjectReturnQuietDays,
    GRATITUDE_DEPTH_DEFAULT_SUBJECT_RETURN_QUIET_DAYS,
    1,
    36_500,
  );
  const fromBound = options.from && isDateKey(options.from) ? options.from : null;
  const toBound = options.to && isDateKey(options.to) ? options.to : null;
  const inverted = fromBound !== null && toBound !== null && fromBound > toBound;

  let entriesInRange = 0;
  let countedEntries = 0;
  let privateExcluded = 0;
  let futureExcluded = 0;
  let invalidEntries = 0;
  let invalidTagCount = 0;
  const items: GratitudeItem[] = [];
  const rangeDates: string[] = [];
  const privateDates: string[] = [];
  const countedDates: string[] = [];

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
    rangeDates.push(key);
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      privateDates.push(key);
      continue;
    }
    countedEntries++;
    countedDates.push(key);
    const marks = extractGratitudeMarks(entry);
    invalidTagCount += marks.invalidTags.length;
    if (!marks.isGratitude) continue;
    const moodEnergy = extractWriterMoodEnergy(entry);
    items.push({
      entry,
      dateKey: key,
      marks,
      profile: profileGratitudeText(entry.bodyText),
      moods: moodEnergy.moods,
      energyLabel: moodEnergy.energyLabel,
    });
  }
  items.sort(
    (a, b) =>
      a.entry.createdAt - b.entry.createdAt ||
      (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0),
  );
  rangeDates.sort();

  const gratitudeEntries = items.length;
  const from = fromBound ?? rangeDates[0] ?? null;
  const to = toBound ?? rangeDates[rangeDates.length - 1] ?? null;
  const gratitudeDaySet = new Set(items.map((item) => item.dateKey));
  const firstGratitudeDay = items[0]?.dateKey ?? null;
  const lastGratitudeDay = items[items.length - 1]?.dateKey ?? null;
  const spanDays =
    firstGratitudeDay && lastGratitudeDay
      ? daysBetween(firstGratitudeDay, lastGratitudeDay) + 1
      : 0;

  const sourceOrder: GratitudeMarkSource[] = [
    "field", "subject", "tag", "method", "prompt",
  ];
  const sourceCounts = sourceOrder.map((source) => ({
    source,
    entries: items.filter((item) => item.marks.sources.includes(source)).length,
  }));

  const wordCounts = items.map((item) => item.profile.words);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const lengthBands: GratitudeLengthBand[] = GRATITUDE_LENGTH_BANDS.map(
    (band) => {
      const bandEntries = items.filter(
        (item) =>
          item.profile.words >= band.minWords &&
          (band.maxWords === null || item.profile.words <= band.maxWords),
      ).length;
      return {
        ...band,
        entries: bandEntries,
        share: gratitudeEntries > 0 ? round4(bandEntries / gratitudeEntries) : 0,
      };
    },
  );

  const itemized = items.filter((item) => item.profile.listItems >= 2);
  const totalListItems = items.reduce(
    (sum, item) => sum + item.profile.listItems,
    0,
  );
  const itemCountDistribution: GratitudeItemCountBand[] = [
    "0", "1", "2", "3", "4+",
  ].map((label) => {
    const bandEntries = items.filter((item) =>
      label === "4+"
        ? item.profile.listItems >= 4
        : item.profile.listItems === Number(label),
    ).length;
    return {
      items: label,
      entries: bandEntries,
      share: gratitudeEntries > 0 ? round4(bandEntries / gratitudeEntries) : 0,
    };
  });

  const shapeCounts = new Map<GratitudeShape, number>();
  for (const item of items) {
    for (const shape of item.profile.shapes) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes = [...shapeCounts.entries()]
    .map(([shape, shapeEntries]) => ({
      shape,
      label: GRATITUDE_SHAPE_LABELS[shape],
      entries: shapeEntries,
      share: gratitudeEntries > 0 ? round4(shapeEntries / gratitudeEntries) : 0,
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  // Writer-named subjects: traces, returns, co-occurrence.
  const subjectTagged = items.filter((item) => item.marks.subjects.length > 0);
  const subjectLabels = [
    ...new Set(subjectTagged.flatMap((item) => item.marks.subjects)),
  ];
  const allSubjects: GratitudeSubjectTrace[] = subjectLabels
    .map((label) => {
      const appearances = subjectTagged.filter((item) =>
        item.marks.subjects.includes(label),
      );
      let returnsAfterQuiet = 0;
      let longestGapDays: number | null = null;
      for (let i = 1; i < appearances.length; i++) {
        const gap = daysBetween(
          appearances[i - 1].dateKey,
          appearances[i].dateKey,
        );
        if (gap >= returnQuietDays) returnsAfterQuiet++;
        longestGapDays =
          longestGapDays === null ? gap : Math.max(longestGapDays, gap);
      }
      return {
        label,
        entries: appearances.length,
        days: new Set(appearances.map((item) => item.dateKey)).size,
        share:
          subjectTagged.length > 0
            ? round4(appearances.length / subjectTagged.length)
            : 0,
        firstSeen: appearances[0].dateKey,
        lastSeen: appearances[appearances.length - 1].dateKey,
        returnsAfterQuiet,
        longestGapDays,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));
  const truncatedSubjects = Math.max(0, allSubjects.length - maxSubjects);
  const subjects = allSubjects.slice(0, maxSubjects);

  const pairCounts = new Map<string, number>();
  for (const item of subjectTagged) {
    const named = [...item.marks.subjects].sort();
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const key = `${named[i]}\u0000${named[j]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const subjectCoOccurrence = [...pairCounts.entries()]
    .map(([key, count]) => {
      const [first, second] = key.split("\u0000");
      return { first, second, count };
    })
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.first.localeCompare(b.first) ||
        a.second.localeCompare(b.second),
    )
    .slice(0, MAX_SUBJECT_PAIRS);

  // Methods and prompts the writer tagged on gratitude entries.
  const methodTagged = items.filter((item) => item.marks.methodId !== null);
  const methodIds = [...new Set(methodTagged.map((item) => item.marks.methodId!))];
  const methods: GratitudeMethodUse[] = methodIds
    .map((methodId) => {
      const uses = methodTagged.filter(
        (item) => item.marks.methodId === methodId,
      );
      return {
        methodId,
        name: GRATITUDE_METHOD_NAMES.get(methodId) ?? null,
        entries: uses.length,
        share:
          gratitudeEntries > 0 ? round4(uses.length / gratitudeEntries) : 0,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.methodId.localeCompare(b.methodId));

  const promptTagged = items.filter((item) => item.marks.promptIds.length > 0);
  const promptIds = [...new Set(promptTagged.flatMap((item) => item.marks.promptIds))];
  const prompts: GratitudePromptUse[] = promptIds
    .map((promptId) => {
      const uses = promptTagged.filter((item) =>
        item.marks.promptIds.includes(promptId),
      );
      return {
        promptId,
        isGratitudePrompt: GRATITUDE_PROMPT_ID_SET.has(promptId),
        entries: uses.length,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.promptId.localeCompare(b.promptId));

  // Writer mood/energy words on the same entries: counts only.
  const moodTagged = items.filter((item) => item.moods.length > 0);
  const moodLabels = [...new Set(moodTagged.flatMap((item) => item.moods))];
  const moodCoTags: GratitudeMoodCoTag[] = moodLabels
    .map((label) => {
      const count = moodTagged.filter((item) => item.moods.includes(label)).length;
      return {
        label,
        entries: count,
        share: moodTagged.length > 0 ? round4(count / moodTagged.length) : 0,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));

  const energyTagged = items.filter((item) => item.energyLabel !== null);
  const energyLabels = [...new Set(energyTagged.map((item) => item.energyLabel!))];
  const energyCoTags: GratitudeMoodCoTag[] = energyLabels
    .map((label) => {
      const count = energyTagged.filter(
        (item) => item.energyLabel === label,
      ).length;
      return {
        label,
        entries: count,
        share: energyTagged.length > 0 ? round4(count / energyTagged.length) : 0,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));

  // Contiguous monthly periods across the range, empty months kept.
  const periods: GratitudePeriod[] = [];
  let truncatedPeriods = 0;
  if (from && to && !inverted) {
    const totalMonths =
      (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
      (Number(to.slice(5, 7)) - Number(from.slice(5, 7))) +
      1;
    truncatedPeriods = Math.max(0, totalMonths - MAX_PERIODS);
    let cursor = `${from.slice(0, 7)}-01`;
    if (truncatedPeriods > 0) {
      const start = new Date(
        Date.UTC(
          Number(from.slice(0, 4)),
          Number(from.slice(5, 7)) - 1 + truncatedPeriods,
          1,
        ),
      );
      cursor = `${String(start.getUTCFullYear()).padStart(4, "0")}-${String(
        start.getUTCMonth() + 1,
      ).padStart(2, "0")}-01`;
    }
    while (cursor.slice(0, 7) <= to.slice(0, 7)) {
      const monthKey = cursor.slice(0, 7);
      const [year, month] = [Number(cursor.slice(0, 4)), Number(cursor.slice(5, 7))];
      const nextMonth = new Date(Date.UTC(year, month, 1));
      const nextCursor = `${String(nextMonth.getUTCFullYear()).padStart(4, "0")}-${String(
        nextMonth.getUTCMonth() + 1,
      ).padStart(2, "0")}-01`;
      const monthItems = items.filter(
        (item) => item.dateKey.slice(0, 7) === monthKey,
      );
      const monthWords = monthItems.reduce(
        (sum, item) => sum + item.profile.words,
        0,
      );
      periods.push({
        key: monthKey,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        start: cursor,
        end: addDays(nextCursor, -1),
        entries: rangeDates.filter((d) => d.slice(0, 7) === monthKey).length,
        countedEntries: countedDates.filter((d) => d.slice(0, 7) === monthKey)
          .length,
        privateEntries: privateDates.filter((d) => d.slice(0, 7) === monthKey)
          .length,
        gratitudeEntries: monthItems.length,
        gratitudeDays: new Set(monthItems.map((item) => item.dateKey)).size,
        words: monthWords,
        meanWords:
          monthItems.length > 0 ? round2(monthWords / monthItems.length) : 0,
        itemizedEntries: monthItems.filter(
          (item) => item.profile.listItems >= 2,
        ).length,
        subjectTaggedEntries: monthItems.filter(
          (item) => item.marks.subjects.length > 0,
        ).length,
        distinctSubjects: new Set(
          monthItems.flatMap((item) => item.marks.subjects),
        ).size,
      });
      cursor = nextCursor;
    }
  }

  // Earlier/later comparison over the gratitude span, sample-gated.
  let comparison: GratitudeComparison | null = null;
  if (
    firstGratitudeDay &&
    lastGratitudeDay &&
    gratitudeEntries >= 6 &&
    spanDays >= 28
  ) {
    const splitDate = addDays(firstGratitudeDay, Math.floor(spanDays / 2));
    const earlier = items.filter((item) => item.dateKey < splitDate);
    const later = items.filter((item) => item.dateKey >= splitDate);
    if (earlier.length >= 2 && later.length >= 2) {
      const side = (sideItems: GratitudeItem[]) => ({
        meanWords: round2(
          sideItems.reduce((sum, item) => sum + item.profile.words, 0) /
            sideItems.length,
        ),
        itemizedShare: round4(
          sideItems.filter((item) => item.profile.listItems >= 2).length /
            sideItems.length,
        ),
        subjectTaggedShare: round4(
          sideItems.filter((item) => item.marks.subjects.length > 0).length /
            sideItems.length,
        ),
        meanSubjects: round2(
          sideItems.reduce((sum, item) => sum + item.marks.subjects.length, 0) /
            sideItems.length,
        ),
      });
      const e = side(earlier);
      const l = side(later);
      comparison = {
        splitDate,
        earlierEntries: earlier.length,
        laterEntries: later.length,
        earlierMeanWords: e.meanWords,
        laterMeanWords: l.meanWords,
        earlierItemizedShare: e.itemizedShare,
        laterItemizedShare: l.itemizedShare,
        earlierSubjectTaggedShare: e.subjectTaggedShare,
        laterSubjectTaggedShare: l.subjectTaggedShare,
        earlierMeanSubjects: e.meanSubjects,
        laterMeanSubjects: l.meanSubjects,
      };
    }
  }

  const truncatedProfiles = Math.max(0, gratitudeEntries - maxProfiles);
  const shown =
    truncatedProfiles > 0 ? items.slice(truncatedProfiles) : items;
  const profiles: GratitudeProfilePoint[] = shown.map((item) => ({
    entryId: item.entry.id,
    dateKey: item.dateKey,
    profile: item.profile,
    subjects: item.marks.subjects,
    sources: item.marks.sources,
    methodId: item.marks.methodId,
    promptIds: item.marks.promptIds,
  }));

  const observations: string[] = [];
  if (gratitudeEntries === 0) {
    observations.push(
      countedEntries === 0
        ? "No counted (non-private) entries in this range yet, so there is nothing marked as gratitude to count."
        : `None of the ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} in this range carries a gratitude mark. Unmarked entries say nothing either way — marking is the writer's call.`,
    );
  } else {
    observations.push(
      `${gratitudeEntries} of ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} ` +
        `(${Math.round((gratitudeEntries / Math.max(1, countedEntries)) * 100)}%) carry a gratitude mark, ` +
        `across ${gratitudeDaySet.size} ${plural(gratitudeDaySet.size, "day", "days")} ` +
        `from ${firstGratitudeDay} to ${lastGratitudeDay}. Days already written stay counted, whatever the quiet stretches between them.`,
    );
    if (gratitudeEntries >= 5) {
      observations.push(
        `${itemized.length} of ${gratitudeEntries} gratitude entries are itemized lists of two or more lines` +
          (itemized.length > 0
            ? `, averaging ${round2(
                itemized.reduce((sum, item) => sum + item.profile.listItems, 0) /
                  itemized.length,
              )} items each`
            : "") +
          `. A shape count, not a standard — single lines and paragraphs count the same here.`,
      );
    }
    if (subjectTagged.length >= 3 && allSubjects.length > 0) {
      const top = allSubjects[0];
      observations.push(
        `Subjects are named on ${subjectTagged.length} of ${gratitudeEntries} gratitude entries, ` +
          `${allSubjects.length} distinct ${plural(allSubjects.length, "name", "names")} in your own tag words. ` +
          `The most-named is "${top.label}" on ${top.entries} ${plural(top.entries, "entry", "entries")} ` +
          `(${top.firstSeen} to ${top.lastSeen}); ${allSubjects.filter((s) => s.entries >= 2).length} ` +
          `${plural(allSubjects.filter((s) => s.entries >= 2).length, "name recurs", "names recur")} across entries ` +
          `and ${allSubjects.filter((s) => s.entries === 1).length} ${plural(
            allSubjects.filter((s) => s.entries === 1).length,
            "appears",
            "appear",
          )} once.`,
      );
      const returned = allSubjects.filter((s) => s.returnsAfterQuiet > 0);
      if (returned.length > 0) {
        const example = returned[0];
        observations.push(
          `"${example.label}" was named again after a quiet stretch of at least ${returnQuietDays} days ` +
            `(${example.returnsAfterQuiet} ${plural(example.returnsAfterQuiet, "return", "returns")}, longest gap ${example.longestGapDays} days). ` +
            `A return is just a name coming back to the page.`,
        );
      }
    }
    if (methods.length > 0 && methodTagged.length >= 3) {
      const top = methods[0];
      observations.push(
        `A method is tagged on ${methodTagged.length} of ${gratitudeEntries} gratitude entries; ` +
          `the most-used is ${top.name ?? top.methodId} (${top.entries} ${plural(top.entries, "entry", "entries")}).`,
      );
    }
    if (moodTagged.length >= 5 && moodCoTags.length > 0) {
      const top = moodCoTags[0];
      observations.push(
        `A mood word is tagged on ${moodTagged.length} of ${gratitudeEntries} gratitude entries; ` +
          `"${top.label}" sits on ${top.entries} of those ${moodTagged.length}. ` +
          `That is tags sharing an entry, counted plainly — no link between the practice and the word is claimed.`,
      );
    }
    if (comparison) {
      observations.push(
        `Before ${comparison.splitDate}, gratitude entries average ${comparison.earlierMeanWords} words ` +
          `(${comparison.earlierEntries} entries); from that date on they average ${comparison.laterMeanWords} words ` +
          `(${comparison.laterEntries} entries). A description of entry length on each side of the split, nothing more.`,
      );
    }
  }
  if (privateExcluded > 0) {
    observations.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry was", "entries were")} counted by existence only; ` +
        `their marks and text were not read, so they add nothing to the gratitude counts above.`,
    );
  }
  if (truncatedProfiles > 0) {
    observations.push(
      `Showing the most recent ${profiles.length} entry profiles; totals cover all ${gratitudeEntries} gratitude entries.`,
    );
  }
  if (truncatedSubjects > 0) {
    observations.push(
      `Showing the ${subjects.length} most-named subjects of ${allSubjects.length}; counts cover every named subject.`,
    );
  }

  const labelParts: string[] = [
    gratitudeEntries === 0
      ? "No writer-marked gratitude entries in range."
      : `${gratitudeEntries} writer-marked gratitude ${plural(gratitudeEntries, "entry", "entries")} ` +
        `on ${gratitudeDaySet.size} ${plural(gratitudeDaySet.size, "day", "days")}, ` +
        `${totalWords} words, ${allSubjects.length} named ${plural(allSubjects.length, "subject", "subjects")}.`,
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry", "entries")} excluded unread.`,
    );
  }
  if (futureExcluded > 0) {
    labelParts.push(
      `${futureExcluded} future-dated ${plural(futureExcluded, "entry", "entries")} excluded.`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${plural(invalidEntries, "entry", "entries")} with an unusable date excluded.`,
    );
  }

  return {
    from,
    to,
    entriesInRange,
    countedEntries,
    privateExcluded,
    futureExcluded,
    invalidEntries,
    invalidTagCount,
    gratitudeEntries,
    unmarkedEntries: countedEntries - gratitudeEntries,
    gratitudeShare:
      countedEntries > 0 ? round4(gratitudeEntries / countedEntries) : 0,
    gratitudeDays: gratitudeDaySet.size,
    firstGratitudeDay,
    lastGratitudeDay,
    spanDays,
    sourceCounts,
    emptyEntries: items.filter((item) => item.profile.words === 0).length,
    totalWords,
    meanWords: gratitudeEntries > 0 ? round2(totalWords / gratitudeEntries) : 0,
    medianWords: median(wordCounts),
    minWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
    maxWords: wordCounts.length > 0 ? Math.max(...wordCounts) : 0,
    lengthBands,
    itemizedEntries: itemized.length,
    itemizedShare:
      gratitudeEntries > 0 ? round4(itemized.length / gratitudeEntries) : 0,
    totalListItems,
    meanItemsPerItemizedEntry:
      itemized.length > 0
        ? round2(
            itemized.reduce((sum, item) => sum + item.profile.listItems, 0) /
              itemized.length,
          )
        : 0,
    itemCountDistribution,
    shapes,
    subjectTaggedEntries: subjectTagged.length,
    subjectUntaggedEntries: gratitudeEntries - subjectTagged.length,
    distinctSubjects: allSubjects.length,
    subjectsNamedOnce: allSubjects.filter((s) => s.entries === 1).length,
    recurringSubjects: allSubjects.filter((s) => s.entries >= 2).length,
    subjects,
    truncatedSubjects,
    subjectCoOccurrence,
    methodTaggedEntries: methodTagged.length,
    methods,
    promptTaggedEntries: promptTagged.length,
    prompts,
    moodTaggedEntries: moodTagged.length,
    moodCoTags,
    energyTaggedEntries: energyTagged.length,
    energyCoTags,
    periods,
    truncatedPeriods,
    comparison,
    profiles,
    truncatedProfiles,
    observations,
    label: labelParts.join(" "),
    disclaimer: GRATITUDE_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface GratitudeChart {
  /** One point per shown month: x is 0–1 across the shown months. */
  points: Array<{
    month: string;
    x: number;
    gratitudeEntries: number;
    gratitudeDays: number;
    meanWords: number;
    itemizedEntries: number;
  }>;
  /** Shown subjects as bars, most-named first. */
  subjects: Array<{ label: string; entries: number }>;
  /** List-item count distribution as bars. */
  itemCounts: Array<{ items: string; entries: number }>;
}

export function gratitudeDepthChart(depth: GratitudeDepth): GratitudeChart {
  const { periods } = depth;
  return {
    points: periods.map((period, index) => ({
      month: period.key,
      x: periods.length <= 1 ? 0.5 : round4(index / (periods.length - 1)),
      gratitudeEntries: period.gratitudeEntries,
      gratitudeDays: period.gratitudeDays,
      meanWords: period.meanWords,
      itemizedEntries: period.itemizedEntries,
    })),
    subjects: depth.subjects.map((subject) => ({
      label: subject.label,
      entries: subject.entries,
    })),
    itemCounts: depth.itemCountDistribution.map((band) => ({
      items: band.items,
      entries: band.entries,
    })),
  };
}

/**
 * Plain-text scaffold of the patterns for export or pasting into an
 * entry: disclaimer first, then the label, named subjects, methods,
 * monthly counts, and observations. No entry body text is included;
 * the only writer words quoted back are their own subject and mood
 * tag labels.
 */
export function gratitudeDepthText(depth: GratitudeDepth): string {
  const lines: string[] = [
    "Gratitude entries — what you marked, counted plainly",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.gratitudeEntries === 0) {
    lines.push("No writer-marked gratitude entries in this range yet.");
  } else {
    lines.push(
      `${depth.gratitudeEntries} gratitude ${plural(depth.gratitudeEntries, "entry", "entries")} ` +
        `on ${depth.gratitudeDays} ${plural(depth.gratitudeDays, "day", "days")}, ${depth.totalWords} words, ` +
        `${depth.itemizedEntries} itemized, subjects named on ${depth.subjectTaggedEntries}.`,
    );
    if (depth.subjects.length > 0) {
      lines.push("", "Named subjects (your tag words):");
      for (const subject of depth.subjects) {
        lines.push(
          `- ${subject.label}: ${subject.entries} ${plural(subject.entries, "entry", "entries")} ` +
            `(${subject.firstSeen} to ${subject.lastSeen})`,
        );
      }
    }
    if (depth.methods.length > 0) {
      lines.push("", "Tagged methods:");
      for (const method of depth.methods) {
        lines.push(
          `- ${method.name ?? method.methodId}: ${method.entries} ${plural(method.entries, "entry", "entries")}`,
        );
      }
    }
    if (depth.moodCoTags.length > 0) {
      lines.push("", "Mood words tagged on the same entries (counts only):");
      for (const mood of depth.moodCoTags.slice(0, 12)) {
        lines.push(
          `- ${mood.label}: ${mood.entries} of ${depth.moodTaggedEntries} mood-tagged gratitude entries`,
        );
      }
    }
    if (depth.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of depth.periods) {
        lines.push(
          `- ${period.label}: ${period.gratitudeEntries} gratitude ${plural(period.gratitudeEntries, "entry", "entries")} ` +
            `on ${period.gratitudeDays} ${plural(period.gratitudeDays, "day", "days")}` +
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
