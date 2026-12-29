/*
 * VersoPad reflection depth (wave 14, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in how reflective entries are shaped, over
 * time: entry length and structure (paragraphs, lists, headings,
 * letter/question shapes), questions the writer asks on the page,
 * fixed transparent word lists (pronouns, time words, connectives),
 * writer-tagged reflection focuses / prompts / methods, questions
 * that recur verbatim across entries, and how often entries are
 * edited on a later day than they were created.
 *
 * Descriptive only, by design:
 * - There is NO depth score, quality rating, or ranking anywhere in
 *   this file. A longer entry, more questions, or more first-person
 *   words is a count, not a verdict; nothing here says one shape of
 *   reflection is better, deeper, or healthier than another.
 * - No sentiment, emotion, diagnosis, or health interpretation.
 *   Word-list counts are counts of the listed words only — the lists
 *   are exported below so the writer can see exactly what was
 *   counted — and they are never converted into a feeling or a
 *   state. A focus, prompt, or method exists here only when the
 *   writer tagged it (`reflect:` / `focus:` / `prompt:` / `method:`
 *   tags, or the matching fields); it is never inferred from text.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its text,
 *   tags, fields, and edit times are never read, and every exclusion
 *   is counted and stated in the returned label, never silent.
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
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";
import { JOURNAL_MODE_PROMPTS, REFLECTION_PROMPTS } from "./prompts";

export const REFLECTION_DEPTH_DISCLAIMER =
  "These patterns only count how non-private entries are shaped — length, questions, " +
  "listed words, tags you applied, and edit dates. They do not score depth or quality, " +
  "infer feelings, diagnose anything, or interpret your health.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const REFLECTION_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Safety cap on generated monthly periods (~30 years). */
const MAX_PERIODS = 366;
/** Repeated questions shown at most. */
const MAX_REPEATED_QUESTIONS = 12;

// ---------------------------------------------------------------------------
// transparent word lists (exported so counting is auditable)
// ---------------------------------------------------------------------------

export type ReflectionWordCategory =
  | "first-person"
  | "second-person"
  | "third-person"
  | "past-time"
  | "present-time"
  | "future-time"
  | "connectives";

export const REFLECTION_WORD_CATEGORY_LABELS: Readonly<
  Record<ReflectionWordCategory, string>
> = Object.freeze({
  "first-person": "First-person words",
  "second-person": "Second-person words",
  "third-person": "Third-person words",
  "past-time": "Past-time words",
  "present-time": "Present-time words",
  "future-time": "Future-time words",
  connectives: "Connective words",
});

/**
 * The exact words counted per category. The lists are deliberately
 * small, disjoint (no word is counted twice), and grammatical rather
 * than emotional: pronouns, a few unambiguous time words, and common
 * connectives. They are examples of a form, not a reading of meaning
 * — "will" counts as a future-time word even in a name, and a past
 * tense verb without a listed time word counts for nothing here.
 */
export const REFLECTION_WORD_LISTS: Readonly<
  Record<ReflectionWordCategory, readonly string[]>
> = Object.freeze({
  "first-person": Object.freeze([
    "i", "me", "my", "mine", "myself", "we", "us", "our", "ours", "ourselves",
    "i'm", "i've", "i'll", "i'd", "we're", "we've", "we'll",
  ]),
  "second-person": Object.freeze([
    "you", "your", "yours", "yourself", "yourselves",
    "you're", "you've", "you'll", "you'd",
  ]),
  "third-person": Object.freeze([
    "he", "she", "they", "him", "her", "them", "his", "hers", "their",
    "theirs", "himself", "herself", "themselves",
    "he's", "she's", "they're", "they've", "they'll",
  ]),
  "past-time": Object.freeze([
    "yesterday", "ago", "earlier", "previously", "once", "formerly",
  ]),
  "present-time": Object.freeze([
    "today", "now", "tonight", "currently", "presently",
  ]),
  "future-time": Object.freeze([
    "tomorrow", "soon", "later", "future", "will", "someday", "eventually",
  ]),
  connectives: Object.freeze([
    "because", "so", "therefore", "however", "but", "although", "though",
    "since", "if", "then", "instead", "meanwhile", "unless", "until",
    "whether", "while",
  ]),
});

const WORD_CATEGORY = new Map<string, ReflectionWordCategory>();
for (const [category, words] of Object.entries(REFLECTION_WORD_LISTS) as Array<
  [ReflectionWordCategory, readonly string[]]
>) {
  for (const word of words) WORD_CATEGORY.set(word, category);
}

const CATEGORIES = Object.keys(
  REFLECTION_WORD_LISTS,
) as ReflectionWordCategory[];

// ---------------------------------------------------------------------------
// input contract: writer-tagged focus / prompt / method marks
// ---------------------------------------------------------------------------

/**
 * An entry as reflection depth reads it. The reflection focus, the
 * prompt an entry answered, and its method are writer-tagged only:
 * `reflectionFocus` / `promptId` / `methodId` fields, or `reflect:`
 * / `focus:` / `prompt:` / `method:` tags. Body text is counted for
 * shape (below) but never scanned for a focus, prompt, or method.
 */
export interface ReflectionEntry extends JournalDepth2Entry {
  reflectionFocus?: string | readonly string[];
  promptId?: string;
}

export interface ReflectionMarks {
  /** Normalized focus words, deduplicated, in the order tagged. */
  focuses: string[];
  /** Normalized prompt ids, deduplicated, in the order tagged. */
  promptIds: string[];
  /** First valid method id (field wins over tags), or null. */
  methodId: string | null;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
}

/** A tag a UI can store for a reflection focus, or null if unusable. */
export function reflectionTagFor(focus: string): string | null {
  const label = normalizeMoodLabel(focus);
  return label ? `reflect:${label}` : null;
}

/** A tag a UI can store for a prompt id, or null if unusable. */
export function promptTagFor(promptId: string): string | null {
  const label = normalizeMoodLabel(promptId);
  return label ? `prompt:${label}` : null;
}

/**
 * Read the writer's explicit focus/prompt/method marks off one
 * entry. Private/locked entries return empty with
 * `withheldPrivate: true`, even if the caller passes fields or tags.
 */
export function extractReflectionMarks(entry: ReflectionEntry): ReflectionMarks {
  const empty: ReflectionMarks = {
    focuses: [],
    promptIds: [],
    methodId: null,
    withheldPrivate: false,
    invalidTags: [],
  };
  if (isPrivateForAnalytics(entry)) return { ...empty, withheldPrivate: true };

  const focuses: string[] = [];
  const promptIds: string[] = [];
  const invalidTags: string[] = [];
  let methodId: string | null = null;

  const addFocus = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!focuses.includes(label)) focuses.push(label);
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

  if (entry.reflectionFocus !== undefined) {
    const fieldFocuses = Array.isArray(entry.reflectionFocus)
      ? entry.reflectionFocus
      : [entry.reflectionFocus];
    for (const raw of fieldFocuses) addFocus(raw, "reflectionFocus (field)");
  }
  if (entry.promptId !== undefined) addPrompt(entry.promptId, "promptId (field)");
  if (entry.methodId !== undefined) addMethod(entry.methodId, "methodId (field)");

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match = /^(reflect|focus|prompt|method)\s*[:=]\s*(.*)$/i.exec(tag);
    if (!match) continue; // an ordinary tag; not ours to interpret
    const kind = match[1].toLowerCase();
    if (kind === "reflect" || kind === "focus") addFocus(match[2], tag);
    else if (kind === "prompt") addPrompt(match[2], tag);
    else addMethod(match[2], tag);
  }

  return { focuses, promptIds, methodId, withheldPrivate: false, invalidTags };
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure and listed words only)
// ---------------------------------------------------------------------------

export type ReflectionShape =
  | "single-line"
  | "multi-paragraph"
  | "list-shaped"
  | "question-led"
  | "question-closing"
  | "letter-shaped"
  | "dialogue-shaped";

export const REFLECTION_SHAPE_LABELS: Readonly<Record<ReflectionShape, string>> =
  Object.freeze({
    "single-line": "Single line",
    "multi-paragraph": "Multiple paragraphs",
    "list-shaped": "Mostly list lines",
    "question-led": "Opens with a question",
    "question-closing": "Closes with a question",
    "letter-shaped": "Letter-shaped (greeting or sign-off)",
    "dialogue-shaped": "Quoted or dashed lines",
  });

export interface ReflectionTextProfile {
  /** Word-like tokens: letters/numbers, contractions count once. */
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  nonEmptyLines: number;
  listLines: number;
  headingLines: number;
  quotedLines: number;
  /** Sentences whose terminal punctuation includes "?". */
  questions: number;
  questionMarks: number;
  /** Sentences whose terminal punctuation includes "!". */
  exclamations: number;
  /** Mean words per sentence, 0 when there are no sentences. */
  averageSentenceWords: number;
  longestSentenceWords: number;
  /** Occurrences of each listed-word category. */
  categoryCounts: Record<ReflectionWordCategory, number>;
  /** Occurrences per 100 words, per category. */
  categoryPer100Words: Record<ReflectionWordCategory, number>;
  /** Structural shapes that apply; several can apply at once. */
  shapes: ReflectionShape[];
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

interface SentenceSpan {
  text: string;
  words: number;
  isQuestion: boolean;
  isExclamation: boolean;
}

/**
 * Approximate sentence split on terminal punctuation. Abbreviations
 * and decimals can split early; the counts are stated as counts of
 * punctuation-delimited spans, which is all they claim to be.
 */
function sentencesOf(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  for (const match of text.matchAll(/[^.!?…]+(?:[.!?…]+|$)/g)) {
    const raw = match[0].trim();
    if (!raw) continue;
    const words = tokenize(raw).length;
    if (words === 0) continue;
    spans.push({
      text: raw,
      words,
      isQuestion: /\?[.!?…]*["'”’)\]]*$/.test(raw),
      isExclamation: /![.!?…]*["'”’)\]]*$/.test(raw),
    });
  }
  return spans;
}

const LIST_LINE = /^\s*(?:[-*•+]|\d{1,3}[.)])\s+\S/;
const HEADING_LINE = /^\s*#{1,6}\s+\S/;
const QUOTED_LINE = /^\s*(?:["“«]|—|--)\s*\S/;
const GREETING_LINE = /^\s*dear\b/i;
const SIGNOFF_LINE =
  /^\s*(?:love|sincerely|yours|thank you|thanks|with gratitude|warmly|best)[,.!]?\s*$/i;

/**
 * Profile one entry's text: structure and listed-word counts only.
 * Takes raw text, so callers must not pass a private entry's body;
 * `profileReflectionEntry` is the guarded entry-level version.
 */
export function profileReflectionText(
  bodyText: string | undefined,
): ReflectionTextProfile {
  const text = bodyText ?? "";
  const tokens = tokenize(text);
  const words = tokens.length;
  const lines = text === "" ? [] : text.split(/\r?\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((part) => part.trim() !== "").length;
  const listLines = nonEmpty.filter((line) => LIST_LINE.test(line)).length;
  const headingLines = nonEmpty.filter((line) => HEADING_LINE.test(line)).length;
  const quotedLines = nonEmpty.filter((line) => QUOTED_LINE.test(line)).length;

  const sentences = sentencesOf(text);
  const questions = sentences.filter((s) => s.isQuestion).length;
  const exclamations = sentences.filter((s) => s.isExclamation).length;

  const categoryCounts = Object.fromEntries(
    CATEGORIES.map((category) => [category, 0]),
  ) as Record<ReflectionWordCategory, number>;
  for (const token of tokens) {
    const category = WORD_CATEGORY.get(token);
    if (category) categoryCounts[category]++;
  }
  const categoryPer100Words = Object.fromEntries(
    CATEGORIES.map((category) => [
      category,
      words > 0 ? round2((categoryCounts[category] / words) * 100) : 0,
    ]),
  ) as Record<ReflectionWordCategory, number>;

  const shapes: ReflectionShape[] = [];
  if (words > 0 && nonEmpty.length === 1) shapes.push("single-line");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
  if (listLines >= 2 && nonEmpty.length > 0 && listLines / nonEmpty.length >= 0.5) {
    shapes.push("list-shaped");
  }
  if (sentences.length > 0 && sentences[0].isQuestion) shapes.push("question-led");
  if (sentences.length > 0 && sentences[sentences.length - 1].isQuestion) {
    shapes.push("question-closing");
  }
  const letterShaped =
    nonEmpty.length > 0 &&
    (GREETING_LINE.test(nonEmpty[0]) ||
      nonEmpty.slice(-2).some((line) => SIGNOFF_LINE.test(line)));
  if (letterShaped) shapes.push("letter-shaped");
  if (quotedLines >= 2) shapes.push("dialogue-shaped");

  return {
    words,
    characters: text.length,
    sentences: sentences.length,
    paragraphs,
    lines: lines.length,
    nonEmptyLines: nonEmpty.length,
    listLines,
    headingLines,
    quotedLines,
    questions,
    questionMarks: (text.match(/\?/g) ?? []).length,
    exclamations,
    averageSentenceWords:
      sentences.length > 0
        ? round2(sentences.reduce((sum, s) => sum + s.words, 0) / sentences.length)
        : 0,
    longestSentenceWords: sentences.reduce((max, s) => Math.max(max, s.words), 0),
    categoryCounts,
    categoryPer100Words,
    shapes,
  };
}

export interface ReflectionEntryProfile {
  entryId: string;
  /** Null for private/locked entries — their text is never read. */
  profile: ReflectionTextProfile | null;
  marks: ReflectionMarks;
  withheldPrivate: boolean;
}

/** Guarded single-entry profile: private entries yield no profile. */
export function profileReflectionEntry(
  entry: ReflectionEntry,
): ReflectionEntryProfile {
  const marks = extractReflectionMarks(entry);
  if (marks.withheldPrivate) {
    return { entryId: entry.id, profile: null, marks, withheldPrivate: true };
  }
  return {
    entryId: entry.id,
    profile: profileReflectionText(entry.bodyText),
    marks,
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// prompt resolution (writer-tagged ids against the authored banks)
// ---------------------------------------------------------------------------

export type ReflectionPromptSource = "reflection" | "mode" | "method" | "unknown";

export interface ReflectionPromptUse {
  promptId: string;
  entries: number;
  source: ReflectionPromptSource;
  /** Prompt category, writing mode, or method id; null when unknown. */
  group: string | null;
  firstSeen: string;
  lastSeen: string;
}

const PROMPT_BANK = new Map<
  string,
  { source: ReflectionPromptSource; group: string }
>();
for (const prompt of REFLECTION_PROMPTS) {
  if (!PROMPT_BANK.has(prompt.id)) {
    PROMPT_BANK.set(prompt.id, { source: "reflection", group: prompt.category });
  }
}
for (const prompt of JOURNAL_MODE_PROMPTS) {
  if (!PROMPT_BANK.has(prompt.id)) {
    PROMPT_BANK.set(prompt.id, { source: "mode", group: prompt.mode });
  }
}
for (const method of [...JOURNAL_METHODS, ...GRATITUDE_LETTER_METHODS]) {
  for (const prompt of method.prompts) {
    if (!PROMPT_BANK.has(prompt.id)) {
      PROMPT_BANK.set(prompt.id, { source: "method", group: method.id });
    }
  }
}

/**
 * Where a writer-tagged prompt id comes from in VersoPad's authored
 * banks, or "unknown" for an id from anywhere else. Resolution is
 * by id only; entry text is never matched against prompt text.
 */
export function resolveReflectionPromptId(promptId: string): {
  source: ReflectionPromptSource;
  group: string | null;
} {
  const known = PROMPT_BANK.get(normalizeMoodLabel(promptId) ?? "");
  return known ? { ...known } : { source: "unknown", group: null };
}

// ---------------------------------------------------------------------------
// aggregate patterns
// ---------------------------------------------------------------------------

export interface ReflectionLengthBand {
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
  entries: number;
  /** entries / counted entries, 0–1, rounded to 4 places. */
  share: number;
}

export const REFLECTION_LENGTH_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}> = Object.freeze([
  { key: "empty", label: "No words", minWords: 0, maxWords: 0 },
  { key: "1-49", label: "1–49 words", minWords: 1, maxWords: 49 },
  { key: "50-149", label: "50–149 words", minWords: 50, maxWords: 149 },
  { key: "150-299", label: "150–299 words", minWords: 150, maxWords: 299 },
  { key: "300-599", label: "300–599 words", minWords: 300, maxWords: 599 },
  { key: "600-plus", label: "600+ words", minWords: 600, maxWords: null },
]);

export interface ReflectionCategoryTotal {
  category: ReflectionWordCategory;
  label: string;
  occurrences: number;
  entriesContaining: number;
  shareOfCountedEntries: number;
  per100Words: number;
}

export interface ReflectionShapeTotal {
  shape: ReflectionShape;
  label: string;
  entries: number;
  share: number;
}

/** The life of one writer-tagged focus word across the range. */
export interface ReflectionFocusTrace {
  label: string;
  entries: number;
  /** entries / focus-tagged entries, 0–1, rounded to 4 places. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /**
   * Times the focus came back after at least one focus-tagged entry
   * without it. A count of tagging, nothing more.
   */
  returns: number;
  /** Largest calendar gap between appearances; null under two. */
  longestAbsenceDays: number | null;
}

export interface ReflectionRepeatedQuestion {
  /** The question as first written (non-private entries only). */
  question: string;
  normalized: string;
  /** Distinct entries carrying it. */
  entries: number;
  occurrences: number;
  firstSeen: string;
  lastSeen: string;
}

export interface ReflectionRevisits {
  /** Counted entries whose edit time could be used. */
  usableEntries: number;
  /** Entries whose updatedAt is after createdAt. */
  editedAfterCreation: number;
  /** Entries never edited after creation (updatedAt = createdAt). */
  unedited: number;
  /** Counted entries with an unusable updatedAt, stated honestly. */
  invalidUpdatedAt: number;
  /** Edited entries by calendar days between creation and last edit. */
  bands: Array<{ key: string; label: string; entries: number }>;
  /** Median calendar-day lag among edited entries; null when none. */
  medianLagDays: number | null;
  longestLag: {
    entryId: string;
    createdDate: string;
    updatedDate: string;
    lagDays: number;
  } | null;
}

export interface ReflectionPeriod {
  /** "2026-12" */
  key: string;
  label: string;
  start: string;
  end: string;
  /** Entries in the month, private included. */
  entries: number;
  countedEntries: number;
  privateEntries: number;
  words: number;
  meanWords: number;
  questions: number;
  questionsPer100Words: number;
  entriesWithQuestion: number;
  focusTaggedEntries: number;
  categoryPer100Words: Record<ReflectionWordCategory, number>;
}

export interface ReflectionComparison {
  /** First day of the later half. */
  splitDate: string;
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  /** Share of entries containing a question, each side (0–1). */
  earlierQuestionShare: number;
  laterQuestionShare: number;
  /** Later − earlier occurrences per 100 words, per category. */
  categoryPer100Delta: Record<ReflectionWordCategory, number>;
}

export interface ReflectionProfilePoint {
  entryId: string;
  dateKey: string;
  profile: ReflectionTextProfile;
  focuses: string[];
  promptIds: string[];
  methodId: string | null;
}

export interface ReflectionPatterns {
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose text and marks were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, unread. */
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  invalidTagCount: number;
  /** Counted entries with no words. They are counted, not judged. */
  emptyEntries: number;
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  lengthBands: ReflectionLengthBand[];
  totalSentences: number;
  totalQuestions: number;
  entriesWithQuestion: number;
  /** entriesWithQuestion / countedEntries, 0–1. */
  questionEntryShare: number;
  /** totalQuestions / totalSentences, 0–1. */
  questionSentenceShare: number;
  categories: ReflectionCategoryTotal[];
  shapes: ReflectionShapeTotal[];
  focusTaggedEntries: number;
  /** Counted entries with no focus tag. They say nothing either way. */
  focusUntaggedEntries: number;
  focuses: ReflectionFocusTrace[];
  focusCoOccurrence: Array<{ first: string; second: string; count: number }>;
  promptTaggedEntries: number;
  prompts: ReflectionPromptUse[];
  /** Entries tagged with a prompt id from no authored bank. */
  unknownPromptEntries: number;
  methodCounts: Array<{ methodId: string; entries: number }>;
  repeatedQuestions: ReflectionRepeatedQuestion[];
  revisits: ReflectionRevisits;
  /** Contiguous months, oldest first, empty months included. */
  periods: ReflectionPeriod[];
  truncatedPeriods: number;
  comparison: ReflectionComparison | null;
  /** Shown per-entry profiles (most recent kept), oldest first. */
  profiles: ReflectionProfilePoint[];
  truncatedProfiles: number;
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface ReflectionPatternsOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  /** Safety cap on shown profiles (most recent kept). Default 200. */
  maxProfiles?: number;
  /** Distinct entries a question must recur in. Default 2, min 2. */
  minRepeatedQuestionEntries?: number;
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

interface CountedItem {
  entry: ReflectionEntry;
  dateKey: string;
  profile: ReflectionTextProfile;
  marks: ReflectionMarks;
}

function categoryRates(
  items: readonly CountedItem[],
): Record<ReflectionWordCategory, number> {
  const words = items.reduce((sum, item) => sum + item.profile.words, 0);
  return Object.fromEntries(
    CATEGORIES.map((category) => {
      const occurrences = items.reduce(
        (sum, item) => sum + item.profile.categoryCounts[category],
        0,
      );
      return [category, words > 0 ? round2((occurrences / words) * 100) : 0];
    }),
  ) as Record<ReflectionWordCategory, number>;
}

/**
 * Descriptive reflection patterns over the writer's entries.
 * Range defaults to the first-to-last entry day in range; `from`/`to`
 * (inclusive date keys) narrow or widen it, and months between are
 * shown even when empty. Future-dated and dateless entries are
 * excluded and counted; private entries are counted as written with
 * their text, marks, and edit times unread. Aggregates always cover
 * every counted entry, even when shown profiles or months are
 * truncated by their safety caps.
 */
export function reflectionPatterns(
  entries: readonly ReflectionEntry[],
  options: ReflectionPatternsOptions = {},
): ReflectionPatterns {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    REFLECTION_DEPTH_DEFAULT_MAX_PROFILES,
    1,
    10_000,
  );
  const minRepeated = clampInt(options.minRepeatedQuestionEntries, 2, 2, 100);
  const fromBound = options.from && isDateKey(options.from) ? options.from : null;
  const toBound = options.to && isDateKey(options.to) ? options.to : null;
  const inverted = fromBound !== null && toBound !== null && fromBound > toBound;

  let entriesInRange = 0;
  let privateExcluded = 0;
  let futureExcluded = 0;
  let invalidEntries = 0;
  let invalidTagCount = 0;
  const counted: CountedItem[] = [];
  const privateDates: string[] = [];
  const rangeDates: string[] = [];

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
    const marks = extractReflectionMarks(entry);
    invalidTagCount += marks.invalidTags.length;
    counted.push({
      entry,
      dateKey: key,
      profile: profileReflectionText(entry.bodyText),
      marks,
    });
  }
  counted.sort(
    (a, b) =>
      a.entry.createdAt - b.entry.createdAt ||
      (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0),
  );
  rangeDates.sort();

  const countedEntries = counted.length;
  const wordCounts = counted.map((item) => item.profile.words);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const totalSentences = counted.reduce((sum, i) => sum + i.profile.sentences, 0);
  const totalQuestions = counted.reduce((sum, i) => sum + i.profile.questions, 0);
  const entriesWithQuestion = counted.filter((i) => i.profile.questions > 0).length;

  const lengthBands: ReflectionLengthBand[] = REFLECTION_LENGTH_BANDS.map(
    (band) => {
      const bandEntries = counted.filter(
        (item) =>
          item.profile.words >= band.minWords &&
          (band.maxWords === null || item.profile.words <= band.maxWords),
      ).length;
      return {
        ...band,
        entries: bandEntries,
        share: countedEntries > 0 ? round4(bandEntries / countedEntries) : 0,
      };
    },
  );

  const rates = categoryRates(counted);
  const categories: ReflectionCategoryTotal[] = CATEGORIES.map((category) => {
    const occurrences = counted.reduce(
      (sum, item) => sum + item.profile.categoryCounts[category],
      0,
    );
    const entriesContaining = counted.filter(
      (item) => item.profile.categoryCounts[category] > 0,
    ).length;
    return {
      category,
      label: REFLECTION_WORD_CATEGORY_LABELS[category],
      occurrences,
      entriesContaining,
      shareOfCountedEntries:
        countedEntries > 0 ? round4(entriesContaining / countedEntries) : 0,
      per100Words: rates[category],
    };
  }).sort(
    (a, b) => b.occurrences - a.occurrences || a.category.localeCompare(b.category),
  );

  const shapeCounts = new Map<ReflectionShape, number>();
  for (const item of counted) {
    for (const shape of item.profile.shapes) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes: ReflectionShapeTotal[] = [...shapeCounts.entries()]
    .map(([shape, shapeEntries]) => ({
      shape,
      label: REFLECTION_SHAPE_LABELS[shape],
      entries: shapeEntries,
      share: countedEntries > 0 ? round4(shapeEntries / countedEntries) : 0,
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  // Writer-tagged focuses: traces and co-occurrence.
  const focusTagged = counted.filter((item) => item.marks.focuses.length > 0);
  const focusLabels = [...new Set(focusTagged.flatMap((i) => i.marks.focuses))];
  const focuses: ReflectionFocusTrace[] = focusLabels
    .map((label) => {
      const appearances = focusTagged
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item.marks.focuses.includes(label));
      let returns = 0;
      let longestAbsenceDays: number | null = null;
      for (let i = 1; i < appearances.length; i++) {
        if (appearances[i].index !== appearances[i - 1].index + 1) returns++;
        const absence = daysBetween(
          appearances[i - 1].item.dateKey,
          appearances[i].item.dateKey,
        );
        longestAbsenceDays =
          longestAbsenceDays === null
            ? absence
            : Math.max(longestAbsenceDays, absence);
      }
      return {
        label,
        entries: appearances.length,
        share:
          focusTagged.length > 0
            ? round4(appearances.length / focusTagged.length)
            : 0,
        firstSeen: appearances[0].item.dateKey,
        lastSeen: appearances[appearances.length - 1].item.dateKey,
        returns,
        longestAbsenceDays,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));

  const pairCounts = new Map<string, { first: string; second: string; count: number }>();
  for (const item of focusTagged) {
    const sorted = [...item.marks.focuses].sort();
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const pairKey = `${sorted[i]}\u0000${sorted[j]}`;
        const pair = pairCounts.get(pairKey) ?? {
          first: sorted[i],
          second: sorted[j],
          count: 0,
        };
        pair.count++;
        pairCounts.set(pairKey, pair);
      }
    }
  }
  const focusCoOccurrence = [...pairCounts.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.first.localeCompare(b.first) ||
        a.second.localeCompare(b.second),
    )
    .slice(0, 12);

  // Writer-tagged prompts and methods.
  const promptMap = new Map<string, ReflectionPromptUse & { dates: string[] }>();
  let promptTaggedEntries = 0;
  let unknownPromptEntries = 0;
  const methodMap = new Map<string, number>();
  for (const item of counted) {
    if (item.marks.promptIds.length > 0) promptTaggedEntries++;
    let hasUnknown = false;
    for (const promptId of item.marks.promptIds) {
      const resolved = resolveReflectionPromptId(promptId);
      if (resolved.source === "unknown") hasUnknown = true;
      const use = promptMap.get(promptId) ?? {
        promptId,
        entries: 0,
        source: resolved.source,
        group: resolved.group,
        firstSeen: item.dateKey,
        lastSeen: item.dateKey,
        dates: [],
      };
      use.entries++;
      use.dates.push(item.dateKey);
      promptMap.set(promptId, use);
    }
    if (hasUnknown) unknownPromptEntries++;
    if (item.marks.methodId) {
      methodMap.set(item.marks.methodId, (methodMap.get(item.marks.methodId) ?? 0) + 1);
    }
  }
  const prompts: ReflectionPromptUse[] = [...promptMap.values()]
    .map(({ dates, ...use }) => ({
      ...use,
      firstSeen: dates.reduce((a, b) => (a < b ? a : b)),
      lastSeen: dates.reduce((a, b) => (a > b ? a : b)),
    }))
    .sort((a, b) => b.entries - a.entries || a.promptId.localeCompare(b.promptId));
  const methodCounts = [...methodMap.entries()]
    .map(([methodId, methodEntries]) => ({ methodId, entries: methodEntries }))
    .sort((a, b) => b.entries - a.entries || a.methodId.localeCompare(b.methodId));

  // Questions recurring verbatim (normalized) across distinct entries.
  const questionMap = new Map<
    string,
    {
      question: string;
      entryIds: Set<string>;
      occurrences: number;
      dates: string[];
    }
  >();
  for (const item of counted) {
    for (const sentence of sentencesOf(item.entry.bodyText ?? "")) {
      if (!sentence.isQuestion || sentence.words < 3) continue;
      const display = sentence.text.replace(/\s+/g, " ").trim();
      if (display.length > 240) continue;
      const normalized = tokenize(display).join(" ");
      if (!normalized) continue;
      const found = questionMap.get(normalized) ?? {
        question: display,
        entryIds: new Set<string>(),
        occurrences: 0,
        dates: [],
      };
      found.entryIds.add(item.entry.id);
      found.occurrences++;
      found.dates.push(item.dateKey);
      questionMap.set(normalized, found);
    }
  }
  const repeatedQuestions: ReflectionRepeatedQuestion[] = [...questionMap.entries()]
    .filter(([, found]) => found.entryIds.size >= minRepeated)
    .map(([normalized, found]) => ({
      question: found.question,
      normalized,
      entries: found.entryIds.size,
      occurrences: found.occurrences,
      firstSeen: found.dates.reduce((a, b) => (a < b ? a : b)),
      lastSeen: found.dates.reduce((a, b) => (a > b ? a : b)),
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        b.occurrences - a.occurrences ||
        a.normalized.localeCompare(b.normalized),
    )
    .slice(0, MAX_REPEATED_QUESTIONS);

  // Revisits: last-edit lag, counted entries only. An edit may be
  // small; this counts dates, not the size or reason for an edit.
  const revisitBands = [
    { key: "same-day", label: "Edited the same day", entries: 0 },
    { key: "next-day", label: "Last edited the next day", entries: 0 },
    { key: "2-6-days", label: "Last edited 2–6 days later", entries: 0 },
    { key: "7-29-days", label: "Last edited 7–29 days later", entries: 0 },
    { key: "30-plus-days", label: "Last edited 30+ days later", entries: 0 },
  ];
  let usableEntries = 0;
  let editedAfterCreation = 0;
  let unedited = 0;
  let invalidUpdatedAt = 0;
  const lags: number[] = [];
  let longestLag: ReflectionRevisits["longestLag"] = null;
  for (const item of counted) {
    const { createdAt, updatedAt } = item.entry;
    if (
      !Number.isFinite(updatedAt) ||
      Math.abs(updatedAt) > 8.64e15 ||
      updatedAt < createdAt
    ) {
      invalidUpdatedAt++;
      continue;
    }
    usableEntries++;
    if (updatedAt === createdAt) {
      unedited++;
      continue;
    }
    editedAfterCreation++;
    const updatedDate = dateKey(updatedAt, options.timeZone);
    const lagDays = Math.max(0, daysBetween(item.dateKey, updatedDate));
    lags.push(lagDays);
    const bandIndex =
      lagDays === 0 ? 0 : lagDays === 1 ? 1 : lagDays <= 6 ? 2 : lagDays <= 29 ? 3 : 4;
    revisitBands[bandIndex].entries++;
    if (!longestLag || lagDays > longestLag.lagDays) {
      longestLag = {
        entryId: item.entry.id,
        createdDate: item.dateKey,
        updatedDate,
        lagDays,
      };
    }
  }
  const revisits: ReflectionRevisits = {
    usableEntries,
    editedAfterCreation,
    unedited,
    invalidUpdatedAt,
    bands: revisitBands,
    medianLagDays: lags.length > 0 ? median(lags) : null,
    longestLag,
  };

  // Bounds actually used and contiguous monthly periods.
  let from: string | null = null;
  let to: string | null = null;
  let periods: ReflectionPeriod[] = [];
  let truncatedPeriods = 0;
  if (!inverted && (rangeDates.length > 0 || (fromBound && toBound))) {
    from = fromBound ?? rangeDates[0];
    to = toBound ?? rangeDates[rangeDates.length - 1];
    if (to > today) to = today;
    if (from > to) {
      from = null;
      to = null;
    } else {
      const totalMonths =
        (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
        (Number(to.slice(5, 7)) - Number(from.slice(5, 7))) +
        1;
      truncatedPeriods = Math.max(0, totalMonths - MAX_PERIODS);
      const startMonth = new Date(
        Date.UTC(
          Number(from.slice(0, 4)),
          Number(from.slice(5, 7)) - 1 + truncatedPeriods,
          1,
        ),
      );
      let cursor = `${startMonth.getUTCFullYear()}-${String(startMonth.getUTCMonth() + 1).padStart(2, "0")}-01`;
      while (cursor <= to) {
        const [y, m] = [Number(cursor.slice(0, 4)), Number(cursor.slice(5, 7))];
        const next =
          m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
        const end = addDays(next, -1);
        const inPeriod = counted.filter(
          (item) => item.dateKey >= cursor && item.dateKey <= end,
        );
        const privateInPeriod = privateDates.filter(
          (key) => key >= cursor && key <= end,
        ).length;
        const periodWords = inPeriod.reduce((sum, i) => sum + i.profile.words, 0);
        const periodQuestions = inPeriod.reduce(
          (sum, i) => sum + i.profile.questions,
          0,
        );
        periods.push({
          key: cursor.slice(0, 7),
          label: `${MONTH_NAMES[m - 1]} ${y}`,
          start: cursor,
          end,
          entries: inPeriod.length + privateInPeriod,
          countedEntries: inPeriod.length,
          privateEntries: privateInPeriod,
          words: periodWords,
          meanWords:
            inPeriod.length > 0 ? round2(periodWords / inPeriod.length) : 0,
          questions: periodQuestions,
          questionsPer100Words:
            periodWords > 0 ? round2((periodQuestions / periodWords) * 100) : 0,
          entriesWithQuestion: inPeriod.filter((i) => i.profile.questions > 0)
            .length,
          focusTaggedEntries: inPeriod.filter((i) => i.marks.focuses.length > 0)
            .length,
          categoryPer100Words: categoryRates(inPeriod),
        });
        cursor = next;
      }
    }
  }

  // Earlier/later comparison over the counted span, sample-gated.
  let comparison: ReflectionComparison | null = null;
  if (countedEntries >= 6) {
    const first = counted[0].dateKey;
    const last = counted[countedEntries - 1].dateKey;
    const span = daysBetween(first, last);
    if (span >= 28) {
      const splitDate = addDays(first, Math.floor(span / 2) + 1);
      const earlier = counted.filter((item) => item.dateKey < splitDate);
      const later = counted.filter((item) => item.dateKey >= splitDate);
      if (earlier.length >= 3 && later.length >= 3) {
        const meanOf = (items: CountedItem[]) =>
          round2(
            items.reduce((sum, i) => sum + i.profile.words, 0) / items.length,
          );
        const questionShareOf = (items: CountedItem[]) =>
          round4(items.filter((i) => i.profile.questions > 0).length / items.length);
        const earlierRates = categoryRates(earlier);
        const laterRates = categoryRates(later);
        comparison = {
          splitDate,
          earlierEntries: earlier.length,
          laterEntries: later.length,
          earlierMeanWords: meanOf(earlier),
          laterMeanWords: meanOf(later),
          earlierQuestionShare: questionShareOf(earlier),
          laterQuestionShare: questionShareOf(later),
          categoryPer100Delta: Object.fromEntries(
            CATEGORIES.map((category) => [
              category,
              round2(laterRates[category] - earlierRates[category]),
            ]),
          ) as Record<ReflectionWordCategory, number>,
        };
      }
    }
  }

  const truncatedProfiles = Math.max(0, countedEntries - maxProfiles);
  const shown = truncatedProfiles > 0 ? counted.slice(truncatedProfiles) : counted;
  const profiles: ReflectionProfilePoint[] = shown.map((item) => ({
    entryId: item.entry.id,
    dateKey: item.dateKey,
    profile: item.profile,
    focuses: item.marks.focuses,
    promptIds: item.marks.promptIds,
    methodId: item.marks.methodId,
  }));

  // Observations: descriptive, sample-size gated.
  const observations: string[] = [];
  if (inverted) {
    observations.push("The date range starts after it ends, so nothing can fall inside it.");
  } else if (countedEntries === 0) {
    observations.push(
      "No counted (non-private) entries in this range yet. Entry shapes and tagged focuses will appear here as counts, in your own words where you tagged them.",
    );
  } else {
    const emptyEntries = counted.filter((i) => i.profile.words === 0).length;
    observations.push(
      `${countedEntries} counted ${plural(countedEntries, "entry", "entries")} in this range, ` +
        `averaging ${round2(totalWords / countedEntries)} words (median ${median(wordCounts)}` +
        (emptyEntries > 0
          ? `; ${emptyEntries} ${plural(emptyEntries, "entry has", "entries have")} no words`
          : "") +
        `). Length is a count of words, not a measure of the entry.`,
    );
    observations.push(
      `${entriesWithQuestion} of ${countedEntries} counted ${plural(countedEntries, "entry contains", "entries contain")} at least one question ` +
        `(${totalQuestions} question ${plural(totalQuestions, "sentence", "sentences")} of ${totalSentences} in all).`,
    );
    const topShape = shapes[0];
    if (topShape && countedEntries >= 3 && topShape.entries >= 2) {
      observations.push(
        `Most common entry shape: “${topShape.label.toLowerCase()}”, on ${topShape.entries} of ${countedEntries} counted entries. Shapes describe layout only, and several can apply to one entry.`,
      );
    }
    const past = categories.find((c) => c.category === "past-time");
    const future = categories.find((c) => c.category === "future-time");
    if (past && future && totalWords >= 200) {
      observations.push(
        `From the fixed word lists, past-time words appear ${past.per100Words} times per 100 words and future-time words ${future.per100Words} times per 100 words across ${totalWords} counted words. The lists are shown with this view; they count listed words, not tense or outlook.`,
      );
    }
    const topFocus = focuses[0];
    if (topFocus && focusTagged.length >= 3) {
      observations.push(
        `Most-tagged reflection focus: “${topFocus.label}”, on ${topFocus.entries} of ${focusTagged.length} focus-tagged entries, first tagged ${topFocus.firstSeen} and most recently ${topFocus.lastSeen}. The word is yours; entries without a focus tag say nothing either way.`,
      );
    }
    const topRepeated = repeatedQuestions[0];
    if (topRepeated) {
      observations.push(
        `One question recurs word-for-word in ${topRepeated.entries} entries (${topRepeated.firstSeen} to ${topRepeated.lastSeen}): “${topRepeated.question}”`,
      );
    }
    if (revisits.editedAfterCreation >= 3 && revisits.longestLag) {
      observations.push(
        `${revisits.editedAfterCreation} of ${revisits.usableEntries} counted entries were edited after the day they were created; the longest gap between creation and last edit is ${revisits.longestLag.lagDays} ${plural(revisits.longestLag.lagDays, "day", "days")}. An edit can be small — this counts dates only.`,
      );
    }
    if (comparison) {
      observations.push(
        `Before ${comparison.splitDate}, counted entries average ${comparison.earlierMeanWords} words (${comparison.earlierEntries} entries); from that date on they average ${comparison.laterMeanWords} words (${comparison.laterEntries} entries). A description of entry length on each side of the split, nothing more.`,
      );
    }
  }

  const labelParts = [
    "Shapes and word counts cover non-private entries only; focuses, prompts, and methods come only from marks you tagged yourself.",
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted as written, but their text, tags, and edit times are never read.`,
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
      `${invalidTagCount} focus/prompt/method ${plural(invalidTagCount, "tag", "tags")} could not be read (empty or over-long).`,
    );
  }
  if (truncatedProfiles > 0) {
    labelParts.push(
      `Showing profiles for the most recent ${profiles.length} counted entries; ${truncatedProfiles} earlier ${plural(truncatedProfiles, "one is", "ones are")} counted in the totals but not shown.`,
    );
  }
  if (truncatedPeriods > 0) {
    labelParts.push(
      `Showing the most recent ${MAX_PERIODS} months; ${truncatedPeriods} earlier months are not shown.`,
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
    emptyEntries: counted.filter((i) => i.profile.words === 0).length,
    totalWords,
    meanWords: countedEntries > 0 ? round2(totalWords / countedEntries) : 0,
    medianWords: median(wordCounts),
    minWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
    maxWords: wordCounts.length > 0 ? Math.max(...wordCounts) : 0,
    lengthBands,
    totalSentences,
    totalQuestions,
    entriesWithQuestion,
    questionEntryShare:
      countedEntries > 0 ? round4(entriesWithQuestion / countedEntries) : 0,
    questionSentenceShare:
      totalSentences > 0 ? round4(totalQuestions / totalSentences) : 0,
    categories,
    shapes,
    focusTaggedEntries: focusTagged.length,
    focusUntaggedEntries: countedEntries - focusTagged.length,
    focuses,
    focusCoOccurrence,
    promptTaggedEntries,
    prompts,
    unknownPromptEntries,
    methodCounts,
    repeatedQuestions,
    revisits,
    periods,
    truncatedPeriods,
    comparison,
    profiles,
    truncatedProfiles,
    observations,
    label: labelParts.join(" "),
    disclaimer: REFLECTION_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface ReflectionChart {
  /** One point per shown month: x is 0–1 across the shown months. */
  points: Array<{
    month: string;
    x: number;
    entries: number;
    countedEntries: number;
    meanWords: number;
    questionsPer100Words: number;
  }>;
}

export function reflectionChartData(patterns: ReflectionPatterns): ReflectionChart {
  const { periods } = patterns;
  return {
    points: periods.map((period, index) => ({
      month: period.key,
      x: periods.length <= 1 ? 0.5 : round4(index / (periods.length - 1)),
      entries: period.entries,
      countedEntries: period.countedEntries,
      meanWords: period.meanWords,
      questionsPer100Words: period.questionsPer100Words,
    })),
  };
}

/**
 * Plain-text scaffold of the patterns for export or pasting into a
 * reflection entry: disclaimer first, then observations, tagged
 * focuses and prompts, recurring questions, and the monthly counts.
 * The only entry text included is a recurring question itself, from
 * non-private entries, quoted back to its writer.
 */
export function reflectionPatternsText(patterns: ReflectionPatterns): string {
  const lines: string[] = [
    "Reflection patterns — how entries are shaped, counted plainly",
    "",
    patterns.disclaimer,
    "",
    patterns.label,
    "",
  ];
  if (patterns.countedEntries === 0) {
    lines.push("No counted (non-private) entries in this range yet.");
  } else {
    lines.push(
      `${patterns.countedEntries} counted ${plural(patterns.countedEntries, "entry", "entries")}, ${patterns.totalWords} words, ` +
        `${patterns.totalQuestions} question ${plural(patterns.totalQuestions, "sentence", "sentences")} in ${patterns.entriesWithQuestion} ${plural(patterns.entriesWithQuestion, "entry", "entries")}.`,
    );
    if (patterns.focuses.length > 0) {
      lines.push("", "Tagged focuses (your words):");
      for (const focus of patterns.focuses.slice(0, 12)) {
        lines.push(
          `- ${focus.label}: ${focus.entries} ${plural(focus.entries, "entry", "entries")} (${focus.firstSeen} to ${focus.lastSeen})`,
        );
      }
    }
    if (patterns.prompts.length > 0) {
      lines.push("", "Tagged prompts:");
      for (const prompt of patterns.prompts.slice(0, 12)) {
        lines.push(
          `- ${prompt.promptId} (${prompt.source}${prompt.group ? `, ${prompt.group}` : ""}): ${prompt.entries} ${plural(prompt.entries, "entry", "entries")}`,
        );
      }
    }
    if (patterns.repeatedQuestions.length > 0) {
      lines.push("", "Questions that recur word-for-word:");
      for (const repeated of patterns.repeatedQuestions) {
        lines.push(
          `- “${repeated.question}” — ${repeated.entries} entries, ${repeated.firstSeen} to ${repeated.lastSeen}`,
        );
      }
    }
    if (patterns.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of patterns.periods) {
        lines.push(
          `- ${period.label}: ${period.countedEntries} counted ${plural(period.countedEntries, "entry", "entries")}` +
            (period.privateEntries > 0
              ? `, ${period.privateEntries} private`
              : "") +
            `, mean ${period.meanWords} words, ${period.questions} ${plural(period.questions, "question", "questions")}`,
        );
      }
    }
  }
  if (patterns.observations.length > 0) {
    lines.push("", ...patterns.observations.map((o) => `- ${o}`));
  }
  return lines.join("\n");
}
