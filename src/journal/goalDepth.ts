/*
 * VersoPad goal depth (wave 19, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the goals and intentions the writer marked
 * in their journal over time: how many entries the writer marked as
 * goal entries, which goals they named and how those names recur,
 * which writer-applied statuses, horizons, and areas sit on those
 * entries, the progress marks and target dates the writer recorded,
 * the next steps and milestones they named, and how the entries are
 * shaped (lists, checklists, paragraphs).
 *
 * This is the journal companion to the process-goal model in
 * foundation/goals.ts, not a second copy of it: that module counts
 * sessions/minutes/scenes/bars/words against a target the writer
 * chose; this one only describes goal writing the writer already
 * marked in journal entries. It creates no goal, sets no target,
 * and derives no progress of its own.
 *
 * Descriptive only, by design:
 * - An entry is a goal entry here ONLY when the writer marked it:
 *   a `goal` / `goalNames` / `goalStatus` / `goalHorizon` /
 *   `goalArea` / `goalProgress` / `goalTargetDate` / `nextStep` /
 *   `goalMilestone` field, a bare `goal` / `intention` tag, or a
 *   namespaced `goal:` / `goal-status:` / `goal-horizon:` /
 *   `goal-area:` / `goal-progress:` / `goal-target:` /
 *   `next-step:` / `goal-milestone:` tag. Titles and body text are
 *   never scanned to decide this — an entry full of plans but no
 *   mark reads as unmarked, and an explicit `goal: false` field
 *   overrides every other mark. Goal names, areas, next steps, and
 *   milestones are the writer's own words, normalized only for case
 *   and spacing; they are never inferred, merged, or reworded, so
 *   "run" and "running" stay two names until the writer says
 *   otherwise.
 * - Status, horizon, progress, and target date are read only as
 *   the writer recorded them. Nothing here infers a status from
 *   wording, computes a progress percentage from checklist boxes,
 *   or treats a target date that has passed as anything other than
 *   a date the writer wrote down: the latest writer-applied status
 *   is reported beside it, plainly, and revising, pausing, or
 *   releasing a goal counts as part of the record, never as a
 *   shortfall. There is no goal score, completion rate, or ranking
 *   of goals or areas anywhere in this file.
 * - No streaks and no schedule: goal-writing days add up and stay
 *   counted, quiet stretches subtract nothing, and a goal named
 *   again after a long gap is counted as a return to it, never as
 *   something that lapsed.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its marks,
 *   tags, names, and text are never read, so it cannot be counted
 *   as a goal entry here; every exclusion is counted and stated in
 *   the returned label, never silent.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of entries is described as a handful of entries,
 *   not dressed up as a pattern. Mood words counted alongside goal
 *   entries are writer tags on the same entries — co-occurrence
 *   counts with sample sizes, never a cause or an effect.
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
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";

export const GOAL_DEPTH_DISCLAIMER =
  "These patterns only count entries you marked as goals or intentions — how many, " +
  "on which days, which names, statuses, horizons, areas, progress marks, target " +
  "dates, next steps, and milestones you recorded, and how the entries are shaped. " +
  "They do not score goals, infer progress, or judge a goal by its dates.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const GOAL_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown named goals; most-named kept. */
export const GOAL_DEPTH_DEFAULT_MAX_NAMES = 24;
/** Default safety cap on shown areas / steps / milestones. */
export const GOAL_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Safety cap on generated monthly periods (~30 years). */
const MAX_PERIODS = 366;
/** Name co-occurrence pairs shown at most. */
const MAX_NAME_PAIRS = 12;
/** Quiet days before a goal's re-naming counts as a return. */
export const GOAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;

// ---------------------------------------------------------------------------
// writer-applied status + horizon vocabularies (aliases folded, never inferred)
// ---------------------------------------------------------------------------

/**
 * Canonical goal statuses. The writer's own word is folded through
 * the alias table below ("done" and "finished" both read as
 * "completed"); a word outside the table is reported as an invalid
 * mark rather than guessed at, so the vocabulary stays the writer's.
 */
export type GoalStatus =
  | "set"
  | "active"
  | "paused"
  | "revised"
  | "completed"
  | "released";

export const GOAL_STATUSES: readonly GoalStatus[] = Object.freeze([
  "set",
  "active",
  "paused",
  "revised",
  "completed",
  "released",
]);

export const GOAL_STATUS_LABELS: Readonly<Record<GoalStatus, string>> =
  Object.freeze({
    set: "Set",
    active: "Active",
    paused: "Paused",
    revised: "Revised",
    completed: "Completed",
    released: "Released",
  });

const GOAL_STATUS_ALIASES: Readonly<Record<string, GoalStatus>> = Object.freeze({
  set: "set",
  planned: "set",
  planning: "set",
  intended: "set",
  new: "set",
  active: "active",
  "in-progress": "active",
  inprogress: "active",
  progress: "active",
  progressing: "active",
  working: "active",
  ongoing: "active",
  started: "active",
  paused: "paused",
  resting: "paused",
  "on-hold": "paused",
  hold: "paused",
  waiting: "paused",
  revised: "revised",
  changed: "revised",
  adjusted: "revised",
  replanned: "revised",
  reshaped: "revised",
  completed: "completed",
  complete: "completed",
  done: "completed",
  finished: "completed",
  reached: "completed",
  met: "completed",
  achieved: "completed",
  released: "released",
  retired: "released",
  "let-go": "released",
  dropped: "released",
  closed: "released",
});

/** Fold a writer status word to its canonical status, or null. */
export function normalizeGoalStatus(raw: unknown): GoalStatus | null {
  const label = normalizeMoodLabel(raw);
  return label ? (GOAL_STATUS_ALIASES[label] ?? null) : null;
}

/** Canonical horizons: the span the writer said the goal looks at. */
export type GoalHorizon =
  | "today"
  | "tomorrow"
  | "week"
  | "month"
  | "season"
  | "year"
  | "someday"
  | "open-ended";

export const GOAL_HORIZONS: readonly GoalHorizon[] = Object.freeze([
  "today",
  "tomorrow",
  "week",
  "month",
  "season",
  "year",
  "someday",
  "open-ended",
]);

export const GOAL_HORIZON_LABELS: Readonly<Record<GoalHorizon, string>> =
  Object.freeze({
    today: "Today",
    tomorrow: "Tomorrow",
    week: "This week",
    month: "This month",
    season: "This season",
    year: "This year",
    someday: "Someday",
    "open-ended": "Open-ended",
  });

const GOAL_HORIZON_ALIASES: Readonly<Record<string, GoalHorizon>> =
  Object.freeze({
    today: "today",
    daily: "today",
    tomorrow: "tomorrow",
    week: "week",
    "this-week": "week",
    weekly: "week",
    month: "month",
    "this-month": "month",
    monthly: "month",
    season: "season",
    "this-season": "season",
    seasonal: "season",
    quarter: "season",
    year: "year",
    "this-year": "year",
    yearly: "year",
    annual: "year",
    someday: "someday",
    "some-day": "someday",
    later: "someday",
    "open-ended": "open-ended",
    open: "open-ended",
    ongoing: "open-ended",
    "no-date": "open-ended",
  });

/** Fold a writer horizon word to its canonical horizon, or null. */
export function normalizeGoalHorizon(raw: unknown): GoalHorizon | null {
  const label = normalizeMoodLabel(raw);
  return label ? (GOAL_HORIZON_ALIASES[label] ?? null) : null;
}

/**
 * Parse a writer progress mark: a number, or a numeric string with
 * an optional "%", from 0 to 100 inclusive, rounded to a whole
 * percent. Anything else is null — progress is never derived here.
 */
export function normalizeGoalProgress(raw: unknown): number | null {
  let value: number;
  if (typeof raw === "number") {
    value = raw;
  } else if (typeof raw === "string" && /^\d+(?:\.\d+)?%?$/.test(raw.trim())) {
    value = Number(raw.trim().replace(/%$/, ""));
  } else {
    return null;
  }
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return Math.round(value);
}

// ---------------------------------------------------------------------------
// input contract: writer-applied goal marks
// ---------------------------------------------------------------------------

/**
 * An entry as goal depth reads it. Every goal signal is
 * writer-applied: the fields below, or tags (`goal`, `intention`,
 * `goal:<name>`, `intention:<name>`, `goal-status:<word>`,
 * `goal-horizon:<word>`, `goal-area:<area>`,
 * `goal-progress:<0-100>`, `goal-target:<YYYY-MM-DD>`,
 * `next-step:<name>`, `step:<name>`, `goal-milestone:<name>`,
 * `milestone:<name>`, `method:<id>`, `prompt:<id>`). `methodId`,
 * `mood`, and `energy` ride along from the depth-2 contract; a
 * method or prompt id alone never marks an entry as a goal entry.
 * Body text is counted for shape only on entries the writer already
 * marked; it never creates a mark.
 */
export interface GoalEntry extends JournalDepth2Entry {
  /**
   * Explicit writer mark, or the goal name(s) themselves.
   * `false` overrides every other mark.
   */
  goal?: boolean | string | readonly string[];
  /** Writer-named goals this entry touches. */
  goalNames?: string | readonly string[];
  /** Writer-applied status word (see `normalizeGoalStatus`). */
  goalStatus?: string;
  /** Writer-applied horizon word (see `normalizeGoalHorizon`). */
  goalHorizon?: string;
  /** Writer-named life areas, e.g. "health", "writing". */
  goalArea?: string | readonly string[];
  /** The writer's own 0–100 progress mark. Never derived here. */
  goalProgress?: number | string;
  /** Target date the writer wrote down, YYYY-MM-DD. */
  goalTargetDate?: string;
  /** Writer-named next step(s). */
  nextStep?: string | readonly string[];
  /** Writer-named milestone(s) noted on this entry. */
  goalMilestone?: string | readonly string[];
  promptId?: string;
}

/** Which writer-applied signals marked an entry as a goal entry. */
export type GoalMarkSource =
  | "field"
  | "name"
  | "tag"
  | "status"
  | "horizon"
  | "area"
  | "progress"
  | "target"
  | "step"
  | "milestone";

export interface GoalMarks {
  /** True only when a writer-applied signal marked the entry. */
  isGoal: boolean;
  /** Signals that marked it, in a fixed order; empty when unmarked. */
  sources: GoalMarkSource[];
  /**
   * Writer-named goals, normalized (lowercase, hyphens),
   * deduplicated, in the order named. Empty when the writer named
   * none — that says nothing about the entry either way.
   */
  names: string[];
  /** First valid writer status (field wins over tags), or null. */
  status: GoalStatus | null;
  /** First valid writer horizon (field wins over tags), or null. */
  horizon: GoalHorizon | null;
  /** Writer-named areas, normalized and deduplicated. */
  areas: string[];
  /** The writer's 0–100 progress mark (first valid one), or null. */
  progress: number | null;
  /** First valid writer target date (YYYY-MM-DD), or null. */
  targetDate: string | null;
  /** Writer-named next steps, normalized and deduplicated. */
  nextSteps: string[];
  /** Writer-named milestones, normalized and deduplicated. */
  milestones: string[];
  /** First valid writer method id (field wins over tags), or null. */
  methodId: string | null;
  /** Normalized prompt ids the writer tagged, deduplicated. */
  promptIds: string[];
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
  /**
   * Valid extra status/horizon/progress/target marks beyond the
   * first of each kind (the first one stands), stated honestly.
   */
  extraMarks: string[];
}

/** A tag a UI can store for a goal mark, or null if unusable. */
export function goalTagFor(name?: string): string | null {
  if (name === undefined) return "goal";
  const label = normalizeMoodLabel(name);
  return label ? `goal:${label}` : null;
}

/** A tag a UI can store for a status word, or null if unusable. */
export function goalStatusTagFor(status: string): string | null {
  const canonical = normalizeGoalStatus(status);
  return canonical ? `goal-status:${canonical}` : null;
}

/** A tag a UI can store for a horizon word, or null if unusable. */
export function goalHorizonTagFor(horizon: string): string | null {
  const canonical = normalizeGoalHorizon(horizon);
  return canonical ? `goal-horizon:${canonical}` : null;
}

/** A tag a UI can store for an area name, or null if unusable. */
export function goalAreaTagFor(area: string): string | null {
  const label = normalizeMoodLabel(area);
  return label ? `goal-area:${label}` : null;
}

/** A tag a UI can store for a progress mark, or null if unusable. */
export function goalProgressTagFor(progress: number | string): string | null {
  const value = normalizeGoalProgress(progress);
  return value === null ? null : `goal-progress:${value}`;
}

/** A tag a UI can store for a target date, or null if unusable. */
export function goalTargetTagFor(targetDate: string): string | null {
  return isDateKey(targetDate) ? `goal-target:${targetDate}` : null;
}

/** A tag a UI can store for a next step, or null if unusable. */
export function nextStepTagFor(step: string): string | null {
  const label = normalizeMoodLabel(step);
  return label ? `next-step:${label}` : null;
}

/** A tag a UI can store for a milestone name, or null if unusable. */
export function goalMilestoneTagFor(milestone: string): string | null {
  const label = normalizeMoodLabel(milestone);
  return label ? `goal-milestone:${label}` : null;
}

const BARE_GOAL_TAGS = new Set(["goal", "goals", "intention", "intentions"]);

/**
 * Read the writer's explicit goal marks off one entry. Only the
 * fields and namespaced/bare tags in the contract above are
 * consulted — title and body text are never scanned, so an unmarked
 * entry full of plans reads as unmarked. Private/locked entries
 * return empty with `withheldPrivate: true`, even if the caller
 * passes fields or tags for them. An explicit `goal: false` field
 * overrides every other mark: the writer's latest word wins, and
 * names/status/etc. come back empty (method/prompt ids, which are
 * not goal marks, are still reported).
 */
export function extractGoalMarks(entry: GoalEntry): GoalMarks {
  const empty: GoalMarks = {
    isGoal: false,
    sources: [],
    names: [],
    status: null,
    horizon: null,
    areas: [],
    progress: null,
    targetDate: null,
    nextSteps: [],
    milestones: [],
    methodId: null,
    promptIds: [],
    withheldPrivate: false,
    invalidTags: [],
    extraMarks: [],
  };
  if (isPrivateForAnalytics(entry)) return { ...empty, withheldPrivate: true };

  const names: string[] = [];
  const areas: string[] = [];
  const nextSteps: string[] = [];
  const milestones: string[] = [];
  const promptIds: string[] = [];
  const invalidTags: string[] = [];
  const extraMarks: string[] = [];
  let methodId: string | null = null;
  let fieldMarked = false;
  let bareTagMarked = false;
  const holder: {
    status: GoalStatus | null;
    horizon: GoalHorizon | null;
    progress: number | null;
    targetDate: string | null;
  } = { status: null, horizon: null, progress: null, targetDate: null };

  const addLabel = (list: string[], raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!list.includes(label)) list.push(label);
  };
  const addLabels = (
    list: string[],
    raw: string | readonly string[],
    source: string,
  ) => {
    for (const item of Array.isArray(raw) ? raw : [raw]) {
      addLabel(list, item, source);
    }
  };
  const addStatus = (raw: unknown, source: string) => {
    const status = normalizeGoalStatus(raw);
    if (!status) invalidTags.push(source);
    else if (holder.status !== null) extraMarks.push(source);
    else holder.status = status;
  };
  const addHorizon = (raw: unknown, source: string) => {
    const horizon = normalizeGoalHorizon(raw);
    if (!horizon) invalidTags.push(source);
    else if (holder.horizon !== null) extraMarks.push(source);
    else holder.horizon = horizon;
  };
  const addProgress = (raw: unknown, source: string) => {
    const progress = normalizeGoalProgress(raw);
    if (progress === null) invalidTags.push(source);
    else if (holder.progress !== null) extraMarks.push(source);
    else holder.progress = progress;
  };
  const addTarget = (raw: unknown, source: string) => {
    if (typeof raw !== "string" || !isDateKey(raw.trim())) {
      invalidTags.push(source);
    } else if (holder.targetDate !== null) extraMarks.push(source);
    else holder.targetDate = raw.trim();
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

  if (entry.goal !== undefined) {
    if (entry.goal === true) fieldMarked = true;
    else if (entry.goal !== false) {
      if (typeof entry.goal === "string" || Array.isArray(entry.goal)) {
        addLabels(names, entry.goal, "goal (field)");
      } else invalidTags.push("goal (field)");
    }
  }
  if (entry.goalNames !== undefined) {
    addLabels(names, entry.goalNames, "goalNames (field)");
  }
  if (entry.goalStatus !== undefined) addStatus(entry.goalStatus, "goalStatus (field)");
  if (entry.goalHorizon !== undefined) {
    addHorizon(entry.goalHorizon, "goalHorizon (field)");
  }
  if (entry.goalArea !== undefined) addLabels(areas, entry.goalArea, "goalArea (field)");
  if (entry.goalProgress !== undefined) {
    addProgress(entry.goalProgress, "goalProgress (field)");
  }
  if (entry.goalTargetDate !== undefined) {
    addTarget(entry.goalTargetDate, "goalTargetDate (field)");
  }
  if (entry.nextStep !== undefined) addLabels(nextSteps, entry.nextStep, "nextStep (field)");
  if (entry.goalMilestone !== undefined) {
    addLabels(milestones, entry.goalMilestone, "goalMilestone (field)");
  }
  if (entry.promptId !== undefined) addPrompt(entry.promptId, "promptId (field)");
  if (entry.methodId !== undefined) addMethod(entry.methodId, "methodId (field)");

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    if (BARE_GOAL_TAGS.has(tag.toLowerCase())) {
      bareTagMarked = true;
      continue;
    }
    const match =
      /^(goal-status|goal-horizon|goal-area|life-area|goal-progress|goal-target|goal-by|target-date|goal-milestone|next-step|goal|intention|milestone|step|method|prompt)\s*[:=]\s*(.*)$/i.exec(
        tag,
      );
    if (!match) continue; // an ordinary tag; not ours to interpret
    const kind = match[1].toLowerCase();
    const value = match[2];
    if (kind === "goal" || kind === "intention") addLabel(names, value, tag);
    else if (kind === "goal-status") addStatus(value, tag);
    else if (kind === "goal-horizon") addHorizon(value, tag);
    else if (kind === "goal-area" || kind === "life-area") addLabel(areas, value, tag);
    else if (kind === "goal-progress") addProgress(value, tag);
    else if (kind === "goal-target" || kind === "goal-by" || kind === "target-date") {
      addTarget(value, tag);
    } else if (kind === "next-step" || kind === "step") addLabel(nextSteps, value, tag);
    else if (kind === "goal-milestone" || kind === "milestone") {
      addLabel(milestones, value, tag);
    } else if (kind === "method") addMethod(value, tag);
    else addPrompt(value, tag);
  }

  if (entry.goal === false) {
    // The writer explicitly unmarked this entry; that word stands.
    return { ...empty, methodId, promptIds, invalidTags };
  }

  const sources: GoalMarkSource[] = [];
  if (fieldMarked) sources.push("field");
  if (names.length > 0) sources.push("name");
  if (bareTagMarked) sources.push("tag");
  if (holder.status !== null) sources.push("status");
  if (holder.horizon !== null) sources.push("horizon");
  if (areas.length > 0) sources.push("area");
  if (holder.progress !== null) sources.push("progress");
  if (holder.targetDate !== null) sources.push("target");
  if (nextSteps.length > 0) sources.push("step");
  if (milestones.length > 0) sources.push("milestone");

  return {
    isGoal: sources.length > 0,
    sources,
    names,
    status: holder.status,
    horizon: holder.horizon,
    areas,
    progress: holder.progress,
    targetDate: holder.targetDate,
    nextSteps,
    milestones,
    methodId,
    promptIds,
    withheldPrivate: false,
    invalidTags,
    extraMarks,
  };
}

/** True when the writer marked this entry as a goal entry (see above). */
export function isGoalEntry(entry: GoalEntry): boolean {
  return extractGoalMarks(entry).isGoal;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, marked entries only)
// ---------------------------------------------------------------------------

export type GoalShape =
  | "single-line"
  | "itemized"
  | "checklist"
  | "multi-paragraph"
  | "question-closing";

export const GOAL_SHAPE_LABELS: Readonly<Record<GoalShape, string>> =
  Object.freeze({
    "single-line": "Single line",
    itemized: "Itemized (list lines)",
    checklist: "Checklist (checkbox lines)",
    "multi-paragraph": "Multiple paragraphs",
    "question-closing": "Closes with a question",
  });

export interface GoalTextProfile {
  /** Word-like tokens: letters/numbers, contractions count once. */
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  nonEmptyLines: number;
  /** Bullet/numbered/checkbox list lines, counted structurally. */
  listItems: number;
  /** Words on each list line, marker excluded, in order. */
  itemWords: number[];
  /** Mean words per list item, 0 when there are no list items. */
  meanItemWords: number;
  longestItemWords: number;
  /** Checkbox lines (`- [ ]` / `- [x]`), counted as written. */
  checklistItems: number;
  /** Checkbox lines the writer ticked. A count, never a progress %. */
  checkedItems: number;
  uncheckedItems: number;
  /** Sentences whose terminal punctuation includes "?". */
  questions: number;
  /** Sentences whose terminal punctuation includes "!". */
  exclamations: number;
  /** Structural shapes that apply; several can apply at once. */
  shapes: GoalShape[];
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

const CHECKLIST_LINE = /^\s*(?:[-*+•]|\d{1,3}[.)])\s+\[([ xX])\]\s+(\S.*)$/;
const LIST_LINE = /^\s*(?:[-*•+]|\d{1,3}[.)])\s+(\S.*)$/;

/**
 * Profile one entry's text: structure counts only — words, sentences,
 * paragraphs, list and checklist lines and their lengths,
 * question/exclamation sentence counts. Nothing is read for meaning
 * or specificity, and ticked boxes are counted as boxes, never
 * turned into a progress figure. Takes raw text, so callers must not
 * pass a private entry's body; `profileGoalEntry` is the guarded
 * entry-level version.
 */
export function profileGoalText(bodyText: string | undefined): GoalTextProfile {
  const text = bodyText ?? "";
  const words = tokenize(text).length;
  const lines = text === "" ? [] : text.split(/\r?\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((part) => part.trim() !== "").length;

  const itemWords: number[] = [];
  let checklistItems = 0;
  let checkedItems = 0;
  for (const line of nonEmpty) {
    const checklist = CHECKLIST_LINE.exec(line);
    if (checklist) {
      checklistItems++;
      if (checklist[1].toLowerCase() === "x") checkedItems++;
      itemWords.push(tokenize(checklist[2]).length);
      continue;
    }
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

  const shapes: GoalShape[] = [];
  if (words > 0 && nonEmpty.length === 1) shapes.push("single-line");
  if (itemWords.length >= 2) shapes.push("itemized");
  if (checklistItems >= 1) shapes.push("checklist");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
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
    checklistItems,
    checkedItems,
    uncheckedItems: checklistItems - checkedItems,
    questions,
    exclamations,
    shapes,
  };
}

export interface GoalEntryProfile {
  entryId: string;
  marks: GoalMarks;
  /**
   * Text profile, or null when the entry is private/locked (text
   * never read) or not writer-marked as a goal entry (text not read
   * for a practice the writer did not claim).
   */
  profile: GoalTextProfile | null;
  withheldPrivate: boolean;
}

/** Guarded single-entry profile: see `GoalEntryProfile.profile`. */
export function profileGoalEntry(entry: GoalEntry): GoalEntryProfile {
  const marks = extractGoalMarks(entry);
  if (marks.withheldPrivate) {
    return { entryId: entry.id, marks, profile: null, withheldPrivate: true };
  }
  return {
    entryId: entry.id,
    marks,
    profile: marks.isGoal ? profileGoalText(entry.bodyText) : null,
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface GoalLengthBand {
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
  entries: number;
  /** Share of goal entries, 0–1. */
  share: number;
}

export const GOAL_LENGTH_BANDS: ReadonlyArray<{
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

/** Writer progress-mark bands. Bands describe marks, not attainment. */
export interface GoalProgressBand {
  key: string;
  label: string;
  min: number;
  max: number;
  entries: number;
  /** Share of progress-marked goal entries, 0–1. */
  share: number;
}

export const GOAL_PROGRESS_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  min: number;
  max: number;
}> = Object.freeze([
  { key: "0", label: "Marked 0", min: 0, max: 0 },
  { key: "1-24", label: "Marked 1–24", min: 1, max: 24 },
  { key: "25-49", label: "Marked 25–49", min: 25, max: 49 },
  { key: "50-74", label: "Marked 50–74", min: 50, max: 74 },
  { key: "75-99", label: "Marked 75–99", min: 75, max: 99 },
  { key: "100", label: "Marked 100", min: 100, max: 100 },
]);

export interface GoalNameTrace {
  /** The writer's own goal name, normalized. */
  label: string;
  entries: number;
  /** Distinct days the goal was named on. */
  days: number;
  /** Share of name-tagged goal entries, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /** Calendar days from first to last naming. */
  spanDays: number;
  /**
   * Times the goal was named again after at least the return quiet
   * window with no naming. A return is counted, never framed as
   * anything having lapsed.
   */
  returnsAfterQuiet: number;
  /** Longest gap in days between namings, or null if named once. */
  longestGapDays: number | null;
  /** Writer statuses recorded on entries naming this goal, in the
   * order first recorded. Empty when the writer recorded none. */
  statusesSeen: GoalStatus[];
  /** Status on the most recent entry naming this goal that carries
   * one, or null. The writer's latest word, reported plainly. */
  latestStatus: GoalStatus | null;
  /** Horizon on the most recent naming that carries one, or null. */
  latestHorizon: GoalHorizon | null;
  /** Areas named alongside this goal, most-named first. */
  areas: string[];
  /** Writer progress marks on namings: count, first, and latest. */
  progressMarks: number;
  firstProgress: number | null;
  latestProgress: number | null;
  /** Most recent writer target date on a naming, or null. */
  latestTargetDate: string | null;
  /** Entries naming this goal that also name a next step. */
  entriesWithNextStep: number;
}

export interface GoalLabelTrace {
  /** The writer's own area / step / milestone word, normalized. */
  label: string;
  entries: number;
  days: number;
  /** Share of goal entries carrying any label of this kind, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
}

export interface GoalMethodUse {
  methodId: string;
  /** Authored method name, or null for a writer-invented method id. */
  name: string | null;
  entries: number;
  /** Share of goal entries, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
}

export interface GoalPromptUse {
  promptId: string;
  entries: number;
  firstSeen: string;
  lastSeen: string;
}

export interface GoalMoodCoTag {
  label: string;
  entries: number;
  /** Share of mood-tagged goal entries, 0–1. */
  share: number;
}

/**
 * Where writer target dates sit relative to today. Pure calendar
 * position of dates the writer wrote down — a date that has passed
 * is reported with the writer's latest status beside it in the name
 * traces, and carries no verdict here.
 */
export interface GoalTargetDates {
  /** Goal entries carrying a writer target date. */
  entries: number;
  /** Distinct named goals whose latest target date is before today. */
  namesWithTargetBeforeToday: number;
  namesWithTargetToday: number;
  namesWithTargetAhead: number;
  /** Soonest target date still ahead (or today), or null. */
  nextTargetDate: string | null;
  /** Most recent target date before today, or null. */
  mostRecentPastTargetDate: string | null;
}

export interface GoalPeriod {
  /** "2026-12" */
  key: string;
  label: string;
  start: string;
  end: string;
  /** Entries in the month, private included. */
  entries: number;
  countedEntries: number;
  privateEntries: number;
  goalEntries: number;
  goalDays: number;
  words: number;
  /** Mean words per goal entry in the month, 0 when none. */
  meanWords: number;
  itemizedEntries: number;
  checklistEntries: number;
  nameTaggedEntries: number;
  distinctNames: number;
  statusTaggedEntries: number;
  completedStatusEntries: number;
}

export interface GoalComparison {
  /** First day of the later half of the goal-writing span. */
  splitDate: string;
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  /** Share of entries with 2+ list items, each side (0–1). */
  earlierItemizedShare: number;
  laterItemizedShare: number;
  /** Share of entries naming at least one goal, each side (0–1). */
  earlierNameTaggedShare: number;
  laterNameTaggedShare: number;
  /** Share of entries naming a next step, each side (0–1). */
  earlierNextStepShare: number;
  laterNextStepShare: number;
  earlierMeanNames: number;
  laterMeanNames: number;
}

export interface GoalProfilePoint {
  entryId: string;
  dateKey: string;
  profile: GoalTextProfile;
  names: string[];
  status: GoalStatus | null;
  horizon: GoalHorizon | null;
  areas: string[];
  progress: number | null;
  targetDate: string | null;
  nextSteps: string[];
  milestones: string[];
  sources: GoalMarkSource[];
  methodId: string | null;
  promptIds: string[];
}

export interface GoalDepth {
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  today: string;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose marks were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, unread. */
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  invalidTagCount: number;
  extraMarkCount: number;
  /** Counted entries the writer marked as goal entries. */
  goalEntries: number;
  /** Counted entries with no goal mark. They say nothing either way. */
  unmarkedEntries: number;
  /** goalEntries / countedEntries, 0–1. */
  goalShare: number;
  /** Distinct days with a marked goal entry. Only ever grows. */
  goalDays: number;
  firstGoalDay: string | null;
  lastGoalDay: string | null;
  /** Days from first to last goal day inclusive, 0 when none. */
  spanDays: number;
  /** How entries were marked; one entry can carry several sources. */
  sourceCounts: Array<{ source: GoalMarkSource; entries: number }>;
  /** Goal entries with no words. Counted, not judged. */
  emptyEntries: number;
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  lengthBands: GoalLengthBand[];
  /** Goal entries with 2+ list items. */
  itemizedEntries: number;
  itemizedShare: number;
  totalListItems: number;
  meanItemsPerItemizedEntry: number;
  /** Goal entries with at least one checkbox line. */
  checklistEntries: number;
  checklistShare: number;
  totalChecklistItems: number;
  totalCheckedItems: number;
  shapes: Array<{ shape: GoalShape; label: string; entries: number; share: number }>;
  /** Goal entries naming at least one goal. */
  nameTaggedEntries: number;
  nameUntaggedEntries: number;
  distinctNames: number;
  /** Goals named in exactly one entry / in two or more. */
  namesNamedOnce: number;
  recurringNames: number;
  /** Shown named goals (most-named kept), capped by `maxNames`. */
  names: GoalNameTrace[];
  truncatedNames: number;
  nameCoOccurrence: Array<{ first: string; second: string; count: number }>;
  /** Writer status counts; entries with no status are stated too. */
  statusCounts: Array<{
    status: GoalStatus;
    label: string;
    entries: number;
    share: number;
  }>;
  statusTaggedEntries: number;
  statusUntaggedEntries: number;
  /** Distinct named goals by their latest writer status. */
  latestStatusCounts: Array<{ status: GoalStatus; label: string; names: number }>;
  horizonCounts: Array<{
    horizon: GoalHorizon;
    label: string;
    entries: number;
    share: number;
  }>;
  horizonTaggedEntries: number;
  horizonUntaggedEntries: number;
  areaTaggedEntries: number;
  distinctAreas: number;
  areas: GoalLabelTrace[];
  truncatedAreas: number;
  /** Writer progress marks, described as marks. */
  progressTaggedEntries: number;
  progressBands: GoalProgressBand[];
  meanProgressMark: number | null;
  medianProgressMark: number | null;
  targetDates: GoalTargetDates;
  nextStepTaggedEntries: number;
  distinctNextSteps: number;
  nextSteps: GoalLabelTrace[];
  truncatedNextSteps: number;
  milestoneTaggedEntries: number;
  distinctMilestones: number;
  milestones: GoalLabelTrace[];
  truncatedMilestones: number;
  /** Goal entries carrying any writer method id. */
  methodTaggedEntries: number;
  methods: GoalMethodUse[];
  /** Goal entries carrying any writer prompt id. */
  promptTaggedEntries: number;
  prompts: GoalPromptUse[];
  /**
   * Writer mood words tagged on goal entries. Co-occurrence counts
   * only — no link between the writing and the word is claimed.
   */
  moodTaggedEntries: number;
  moodCoTags: GoalMoodCoTag[];
  energyTaggedEntries: number;
  energyCoTags: GoalMoodCoTag[];
  /** Contiguous months, oldest first, empty months included. */
  periods: GoalPeriod[];
  truncatedPeriods: number;
  comparison: GoalComparison | null;
  /** Shown per-entry profiles (most recent kept), oldest first. */
  profiles: GoalProfilePoint[];
  truncatedProfiles: number;
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface GoalDepthOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  /** Safety cap on shown profiles (most recent kept). Default 200. */
  maxProfiles?: number;
  /** Safety cap on shown named goals (most-named kept). Default 24. */
  maxNames?: number;
  /** Safety cap on shown areas/steps/milestones. Default 24. */
  maxLabels?: number;
  /** Quiet days before a goal re-naming counts as a return. Default 30. */
  returnQuietDays?: number;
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

interface GoalItem {
  entry: GoalEntry;
  dateKey: string;
  marks: GoalMarks;
  profile: GoalTextProfile;
  moods: string[];
  energyLabel: string | null;
}

/**
 * Descriptive goal patterns over the writer's entries. Range
 * defaults to the first-to-last entry day in range; `from`/`to`
 * (inclusive date keys) narrow or widen it, and months between are
 * shown even when empty. Future-dated and dateless entries are
 * excluded and counted; private entries are counted as written with
 * their marks and text unread, so they never add to the goal
 * counts. Aggregates always cover every marked entry, even when
 * shown profiles, names, labels, or months are truncated by caps.
 */
export function goalDepth(
  entries: readonly GoalEntry[],
  options: GoalDepthOptions = {},
): GoalDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    GOAL_DEPTH_DEFAULT_MAX_PROFILES,
    1,
    10_000,
  );
  const maxNames = clampInt(options.maxNames, GOAL_DEPTH_DEFAULT_MAX_NAMES, 1, 10_000);
  const maxLabels = clampInt(
    options.maxLabels,
    GOAL_DEPTH_DEFAULT_MAX_LABELS,
    1,
    10_000,
  );
  const returnQuietDays = clampInt(
    options.returnQuietDays,
    GOAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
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
  let extraMarkCount = 0;
  const items: GoalItem[] = [];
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
    const marks = extractGoalMarks(entry);
    invalidTagCount += marks.invalidTags.length;
    extraMarkCount += marks.extraMarks.length;
    if (!marks.isGoal) continue;
    const moodEnergy = extractWriterMoodEnergy(entry);
    items.push({
      entry,
      dateKey: key,
      marks,
      profile: profileGoalText(entry.bodyText),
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

  const goalEntries = items.length;
  const from = inverted ? null : (fromBound ?? rangeDates[0] ?? null);
  const to = inverted ? null : (toBound ?? rangeDates[rangeDates.length - 1] ?? null);
  const goalDaySet = new Set(items.map((item) => item.dateKey));
  const firstGoalDay = items[0]?.dateKey ?? null;
  const lastGoalDay = items[items.length - 1]?.dateKey ?? null;
  const spanDays =
    firstGoalDay && lastGoalDay ? daysBetween(firstGoalDay, lastGoalDay) + 1 : 0;
  const shareOf = (n: number, of: number): number =>
    of > 0 ? round4(n / of) : 0;

  const sourceOrder: GoalMarkSource[] = [
    "field", "name", "tag", "status", "horizon",
    "area", "progress", "target", "step", "milestone",
  ];
  const sourceCounts = sourceOrder.map((source) => ({
    source,
    entries: items.filter((item) => item.marks.sources.includes(source)).length,
  }));

  const wordCounts = items.map((item) => item.profile.words);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const lengthBands: GoalLengthBand[] = GOAL_LENGTH_BANDS.map((band) => {
    const bandEntries = items.filter(
      (item) =>
        item.profile.words >= band.minWords &&
        (band.maxWords === null || item.profile.words <= band.maxWords),
    ).length;
    return { ...band, entries: bandEntries, share: shareOf(bandEntries, goalEntries) };
  });

  const itemized = items.filter((item) => item.profile.listItems >= 2);
  const checklist = items.filter((item) => item.profile.checklistItems >= 1);
  const shapeCounts = new Map<GoalShape, number>();
  for (const item of items) {
    for (const shape of item.profile.shapes) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes = [...shapeCounts.entries()]
    .map(([shape, shapeEntries]) => ({
      shape,
      label: GOAL_SHAPE_LABELS[shape],
      entries: shapeEntries,
      share: shareOf(shapeEntries, goalEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  // Writer-named goals: traces, returns, latest writer words.
  const nameTagged = items.filter((item) => item.marks.names.length > 0);
  interface NameBucket {
    items: GoalItem[];
    days: Set<string>;
    statusesSeen: GoalStatus[];
    areaCounts: Map<string, number>;
  }
  const nameMap = new Map<string, NameBucket>();
  for (const item of nameTagged) {
    for (const name of item.marks.names) {
      let bucket = nameMap.get(name);
      if (!bucket) {
        bucket = { items: [], days: new Set(), statusesSeen: [], areaCounts: new Map() };
        nameMap.set(name, bucket);
      }
      bucket.items.push(item);
      bucket.days.add(item.dateKey);
      if (item.marks.status && !bucket.statusesSeen.includes(item.marks.status)) {
        bucket.statusesSeen.push(item.marks.status);
      }
      for (const area of item.marks.areas) {
        bucket.areaCounts.set(area, (bucket.areaCounts.get(area) ?? 0) + 1);
      }
    }
  }
  const allNames: GoalNameTrace[] = [...nameMap.entries()]
    .map(([label, bucket]) => {
      const days = [...bucket.days].sort();
      let returnsAfterQuiet = 0;
      let longestGapDays: number | null = null;
      for (let i = 1; i < days.length; i++) {
        const gap = daysBetween(days[i - 1], days[i]);
        if (gap - 1 >= returnQuietDays) returnsAfterQuiet++;
        longestGapDays = longestGapDays === null ? gap : Math.max(longestGapDays, gap);
      }
      const latestWith = <T,>(pick: (item: GoalItem) => T | null): T | null => {
        for (let i = bucket.items.length - 1; i >= 0; i--) {
          const value = pick(bucket.items[i]);
          if (value !== null) return value;
        }
        return null;
      };
      const progressItems = bucket.items.filter((item) => item.marks.progress !== null);
      return {
        label,
        entries: bucket.items.length,
        days: days.length,
        share: shareOf(bucket.items.length, nameTagged.length),
        firstSeen: days[0],
        lastSeen: days[days.length - 1],
        spanDays: daysBetween(days[0], days[days.length - 1]),
        returnsAfterQuiet,
        longestGapDays,
        statusesSeen: bucket.statusesSeen,
        latestStatus: latestWith((item) => item.marks.status),
        latestHorizon: latestWith((item) => item.marks.horizon),
        areas: [...bucket.areaCounts.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([area]) => area),
        progressMarks: progressItems.length,
        firstProgress: progressItems[0]?.marks.progress ?? null,
        latestProgress:
          progressItems[progressItems.length - 1]?.marks.progress ?? null,
        latestTargetDate: latestWith((item) => item.marks.targetDate),
        entriesWithNextStep: bucket.items.filter(
          (item) => item.marks.nextSteps.length > 0,
        ).length,
      };
    })
    .sort(
      (a, b) =>
        b.entries - a.entries || b.days - a.days || a.label.localeCompare(b.label),
    );
  const names = allNames.slice(0, maxNames);

  const pairCounts = new Map<string, { first: string; second: string; count: number }>();
  for (const item of nameTagged) {
    const sorted = [...item.marks.names].sort();
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const key = `${sorted[i]}\0${sorted[j]}`;
        const pair = pairCounts.get(key) ?? {
          first: sorted[i],
          second: sorted[j],
          count: 0,
        };
        pair.count++;
        pairCounts.set(key, pair);
      }
    }
  }
  const nameCoOccurrence = [...pairCounts.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.first.localeCompare(b.first) ||
        a.second.localeCompare(b.second),
    )
    .slice(0, MAX_NAME_PAIRS);

  // Statuses and horizons: writer words, counted; untagged stated.
  const statusTagged = items.filter((item) => item.marks.status !== null);
  const statusCounts = GOAL_STATUSES.map((status) => {
    const count = statusTagged.filter((item) => item.marks.status === status).length;
    return {
      status,
      label: GOAL_STATUS_LABELS[status],
      entries: count,
      share: shareOf(count, statusTagged.length),
    };
  }).filter((row) => row.entries > 0);
  const latestStatusCounts = GOAL_STATUSES.map((status) => ({
    status,
    label: GOAL_STATUS_LABELS[status],
    names: allNames.filter((name) => name.latestStatus === status).length,
  })).filter((row) => row.names > 0);
  const horizonTagged = items.filter((item) => item.marks.horizon !== null);
  const horizonCounts = GOAL_HORIZONS.map((horizon) => {
    const count = horizonTagged.filter((item) => item.marks.horizon === horizon).length;
    return {
      horizon,
      label: GOAL_HORIZON_LABELS[horizon],
      entries: count,
      share: shareOf(count, horizonTagged.length),
    };
  }).filter((row) => row.entries > 0);

  // Areas / next steps / milestones share one trace shape.
  const labelTraces = (
    pick: (item: GoalItem) => string[],
  ): { tagged: number; distinct: number; traces: GoalLabelTrace[]; truncated: number } => {
    const taggedItems = items.filter((item) => pick(item).length > 0);
    const map = new Map<string, { entries: number; days: Set<string> }>();
    for (const item of taggedItems) {
      for (const label of pick(item)) {
        let bucket = map.get(label);
        if (!bucket) {
          bucket = { entries: 0, days: new Set() };
          map.set(label, bucket);
        }
        bucket.entries++;
        bucket.days.add(item.dateKey);
      }
    }
    const traces = [...map.entries()]
      .map(([label, bucket]) => {
        const days = [...bucket.days].sort();
        return {
          label,
          entries: bucket.entries,
          days: days.length,
          share: shareOf(bucket.entries, taggedItems.length),
          firstSeen: days[0],
          lastSeen: days[days.length - 1],
        };
      })
      .sort(
        (a, b) =>
          b.entries - a.entries || b.days - a.days || a.label.localeCompare(b.label),
      );
    return {
      tagged: taggedItems.length,
      distinct: traces.length,
      traces: traces.slice(0, maxLabels),
      truncated: Math.max(0, traces.length - maxLabels),
    };
  };
  const areaResult = labelTraces((item) => item.marks.areas);
  const stepResult = labelTraces((item) => item.marks.nextSteps);
  const milestoneResult = labelTraces((item) => item.marks.milestones);

  // Progress marks and target dates: the writer's figures, described.
  const progressItems = items.filter((item) => item.marks.progress !== null);
  const progressValues = progressItems.map((item) => item.marks.progress as number);
  const progressBands: GoalProgressBand[] = GOAL_PROGRESS_BANDS.map((band) => {
    const count = progressValues.filter((v) => v >= band.min && v <= band.max).length;
    return { ...band, entries: count, share: shareOf(count, progressItems.length) };
  });
  const targetEntries = items.filter((item) => item.marks.targetDate !== null);
  const latestTargets = allNames
    .map((name) => name.latestTargetDate)
    .filter((date): date is string => date !== null)
    .sort();
  const targetDates: GoalTargetDates = {
    entries: targetEntries.length,
    namesWithTargetBeforeToday: latestTargets.filter((d) => d < today).length,
    namesWithTargetToday: latestTargets.filter((d) => d === today).length,
    namesWithTargetAhead: latestTargets.filter((d) => d > today).length,
    nextTargetDate: latestTargets.find((d) => d >= today) ?? null,
    mostRecentPastTargetDate:
      [...latestTargets].reverse().find((d) => d < today) ?? null,
  };

  // Methods, prompts, mood/energy co-tags.
  const methodNames = new Map(JOURNAL_METHODS.map((m) => [m.id, m.name]));
  const methodMap = new Map<string, GoalItem[]>();
  const promptMap = new Map<string, GoalItem[]>();
  const moodMap = new Map<string, number>();
  const energyMap = new Map<string, number>();
  let moodTaggedEntries = 0;
  let energyTaggedEntries = 0;
  for (const item of items) {
    if (item.marks.methodId) {
      const list = methodMap.get(item.marks.methodId) ?? [];
      list.push(item);
      methodMap.set(item.marks.methodId, list);
    }
    for (const promptId of item.marks.promptIds) {
      const list = promptMap.get(promptId) ?? [];
      list.push(item);
      promptMap.set(promptId, list);
    }
    if (item.moods.length > 0) moodTaggedEntries++;
    for (const mood of item.moods) moodMap.set(mood, (moodMap.get(mood) ?? 0) + 1);
    if (item.energyLabel) {
      energyTaggedEntries++;
      energyMap.set(item.energyLabel, (energyMap.get(item.energyLabel) ?? 0) + 1);
    }
  }
  const methods: GoalMethodUse[] = [...methodMap.entries()]
    .map(([methodId, list]) => ({
      methodId,
      name: methodNames.get(methodId) ?? null,
      entries: list.length,
      share: shareOf(list.length, goalEntries),
      firstSeen: list[0].dateKey,
      lastSeen: list[list.length - 1].dateKey,
    }))
    .sort((a, b) => b.entries - a.entries || a.methodId.localeCompare(b.methodId));
  const prompts: GoalPromptUse[] = [...promptMap.entries()]
    .map(([promptId, list]) => ({
      promptId,
      entries: list.length,
      firstSeen: list[0].dateKey,
      lastSeen: list[list.length - 1].dateKey,
    }))
    .sort((a, b) => b.entries - a.entries || a.promptId.localeCompare(b.promptId));
  const coTags = (map: Map<string, number>, tagged: number): GoalMoodCoTag[] =>
    [...map.entries()]
      .map(([label, count]) => ({ label, entries: count, share: shareOf(count, tagged) }))
      .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));

  // Monthly periods across the range, empty months included.
  const periods: GoalPeriod[] = [];
  let truncatedPeriods = 0;
  if (from && to && from <= to) {
    const startYear = Number(from.slice(0, 4));
    const startMonth = Number(from.slice(5, 7));
    const endYear = Number(to.slice(0, 4));
    const endMonth = Number(to.slice(5, 7));
    const totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
    const shownMonths = Math.min(totalMonths, MAX_PERIODS);
    truncatedPeriods = totalMonths - shownMonths;
    // Keep the most recent months when the safety cap bites.
    const skip = totalMonths - shownMonths;
    for (let i = skip; i < totalMonths; i++) {
      const dt = new Date(Date.UTC(startYear, startMonth - 1 + i, 1));
      const year = dt.getUTCFullYear();
      const month = dt.getUTCMonth() + 1;
      const key = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
      const monthItems = items.filter((item) => item.dateKey.slice(0, 7) === key);
      const monthWords = monthItems.reduce((sum, item) => sum + item.profile.words, 0);
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      periods.push({
        key,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        start: `${key}-01`,
        end: `${key}-${String(lastDay).padStart(2, "0")}`,
        entries: rangeDates.filter((d) => d.slice(0, 7) === key).length,
        countedEntries: countedDates.filter((d) => d.slice(0, 7) === key).length,
        privateEntries: privateDates.filter((d) => d.slice(0, 7) === key).length,
        goalEntries: monthItems.length,
        goalDays: new Set(monthItems.map((item) => item.dateKey)).size,
        words: monthWords,
        meanWords: monthItems.length > 0 ? round2(monthWords / monthItems.length) : 0,
        itemizedEntries: monthItems.filter((item) => item.profile.listItems >= 2)
          .length,
        checklistEntries: monthItems.filter(
          (item) => item.profile.checklistItems >= 1,
        ).length,
        nameTaggedEntries: monthItems.filter((item) => item.marks.names.length > 0)
          .length,
        distinctNames: new Set(monthItems.flatMap((item) => item.marks.names)).size,
        statusTaggedEntries: monthItems.filter((item) => item.marks.status !== null)
          .length,
        completedStatusEntries: monthItems.filter(
          (item) => item.marks.status === "completed",
        ).length,
      });
    }
  }

  // Earlier vs later half of the goal-writing span, plain counts.
  let comparison: GoalComparison | null = null;
  if (firstGoalDay && lastGoalDay && goalEntries >= 4 && spanDays >= 2) {
    const splitDate = addDays(firstGoalDay, Math.floor(spanDays / 2));
    const earlier = items.filter((item) => item.dateKey < splitDate);
    const later = items.filter((item) => item.dateKey >= splitDate);
    if (earlier.length > 0 && later.length > 0) {
      const mean = (list: GoalItem[], pick: (item: GoalItem) => number): number =>
        list.length > 0
          ? round2(list.reduce((sum, item) => sum + pick(item), 0) / list.length)
          : 0;
      const shareWhere = (list: GoalItem[], test: (item: GoalItem) => boolean): number =>
        shareOf(list.filter(test).length, list.length);
      comparison = {
        splitDate,
        earlierEntries: earlier.length,
        laterEntries: later.length,
        earlierMeanWords: mean(earlier, (item) => item.profile.words),
        laterMeanWords: mean(later, (item) => item.profile.words),
        earlierItemizedShare: shareWhere(earlier, (i) => i.profile.listItems >= 2),
        laterItemizedShare: shareWhere(later, (i) => i.profile.listItems >= 2),
        earlierNameTaggedShare: shareWhere(earlier, (i) => i.marks.names.length > 0),
        laterNameTaggedShare: shareWhere(later, (i) => i.marks.names.length > 0),
        earlierNextStepShare: shareWhere(earlier, (i) => i.marks.nextSteps.length > 0),
        laterNextStepShare: shareWhere(later, (i) => i.marks.nextSteps.length > 0),
        earlierMeanNames: mean(earlier, (item) => item.marks.names.length),
        laterMeanNames: mean(later, (item) => item.marks.names.length),
      };
    }
  }

  const allProfiles: GoalProfilePoint[] = items.map((item) => ({
    entryId: item.entry.id,
    dateKey: item.dateKey,
    profile: item.profile,
    names: item.marks.names,
    status: item.marks.status,
    horizon: item.marks.horizon,
    areas: item.marks.areas,
    progress: item.marks.progress,
    targetDate: item.marks.targetDate,
    nextSteps: item.marks.nextSteps,
    milestones: item.marks.milestones,
    sources: item.marks.sources,
    methodId: item.marks.methodId,
    promptIds: item.marks.promptIds,
  }));
  const truncatedProfiles = Math.max(0, allProfiles.length - maxProfiles);
  const profiles =
    truncatedProfiles > 0 ? allProfiles.slice(truncatedProfiles) : allProfiles;

  // Observations: descriptive, sample-size gated, no verdicts.
  const observations: string[] = [];
  if (goalEntries === 0) {
    observations.push(
      "No writer-marked goal entries in this range yet. Marking an entry with a goal tag or field is what starts this view, whenever that suits.",
    );
  } else {
    observations.push(
      `${goalEntries} writer-marked goal ${plural(goalEntries, "entry", "entries")} on ${goalDaySet.size} ${plural(goalDaySet.size, "day", "days")}` +
        (firstGoalDay && lastGoalDay && firstGoalDay !== lastGoalDay
          ? `, from ${firstGoalDay} to ${lastGoalDay}.`
          : `, on ${firstGoalDay}.`) +
        ` That is ${Math.round(shareOf(goalEntries, countedEntries) * 100)}% of the ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} in range.`,
    );
    if (allNames.length > 0 && nameTagged.length >= 3) {
      const top = allNames[0];
      observations.push(
        `Most-named goal: “${top.label}”, named in ${top.entries} of ${nameTagged.length} name-tagged goal ${plural(nameTagged.length, "entry", "entries")}, across ${allNames.length} distinct ${plural(allNames.length, "name", "names")}. Names are your own tag words, counted as written.`,
      );
    }
    const returned = allNames.filter((name) => name.returnsAfterQuiet > 0);
    if (returned.length > 0) {
      const latest = [...returned].sort((a, b) =>
        b.lastSeen.localeCompare(a.lastSeen),
      )[0];
      observations.push(
        `Coming back counts here: ${returned.length} ${plural(returned.length, "goal was", "goals were")} named again after at least ${returnQuietDays} quiet ${plural(returnQuietDays, "day", "days")}, most recently “${latest.label}” on ${latest.lastSeen}. The earlier namings stayed counted the whole time.`,
      );
    }
    if (statusTagged.length >= 3) {
      const parts = statusCounts.map(
        (row) => `${row.label.toLowerCase()} ${row.entries}`,
      );
      observations.push(
        `Statuses you recorded on ${statusTagged.length} goal ${plural(statusTagged.length, "entry", "entries")}: ${parts.join(", ")}. Revising, pausing, and releasing are part of the record, counted the same way.`,
      );
    }
    if (latestStatusCounts.length > 0 && allNames.length >= 3) {
      const parts = latestStatusCounts.map(
        (row) => `${row.names} ${row.label.toLowerCase()}`,
      );
      observations.push(
        `By your latest recorded status per named goal: ${parts.join(", ")} — of ${allNames.length} named ${plural(allNames.length, "goal", "goals")} in all. Goals with no status recorded say nothing either way.`,
      );
    }
    if (horizonTagged.length >= 3) {
      const top = [...horizonCounts].sort((a, b) => b.entries - a.entries)[0];
      observations.push(
        `Horizons you recorded on ${horizonTagged.length} goal ${plural(horizonTagged.length, "entry", "entries")}; the most common is “${top.label.toLowerCase()}” (${top.entries}). That is the span you wrote down, not a schedule.`,
      );
    }
    if (progressItems.length >= 3) {
      observations.push(
        `You recorded a progress mark on ${progressItems.length} goal ${plural(progressItems.length, "entry", "entries")}; the middle mark is ${median(progressValues)}. These are your own figures, described as written.`,
      );
    }
    if (targetDates.entries > 0) {
      const bits: string[] = [];
      if (targetDates.nextTargetDate) {
        bits.push(`the next target date you wrote down is ${targetDates.nextTargetDate}`);
      }
      if (targetDates.mostRecentPastTargetDate) {
        bits.push(
          `the most recent target date before today is ${targetDates.mostRecentPastTargetDate}`,
        );
      }
      if (bits.length > 0) {
        observations.push(
          `Target dates appear on ${targetDates.entries} goal ${plural(targetDates.entries, "entry", "entries")}; ${bits.join("; ")}. A date passing changes nothing already counted — the status you record next is the word that stands.`,
        );
      }
    }
    if (goalEntries >= 5 && stepResult.tagged > 0) {
      observations.push(
        `A next step is named on ${stepResult.tagged} of ${goalEntries} goal ${plural(goalEntries, "entry", "entries")}, across ${stepResult.distinct} distinct ${plural(stepResult.distinct, "step", "steps")} in your own words.`,
      );
    }
    if (goalEntries >= 5 && checklist.length > 0) {
      observations.push(
        `${checklist.length} goal ${plural(checklist.length, "entry uses", "entries use")} a checklist shape, with ${items.reduce((s, i) => s + i.profile.checkedItems, 0)} ticked ${plural(items.reduce((s, i) => s + i.profile.checkedItems, 0), "box", "boxes")} counted as boxes — never turned into a progress figure here.`,
      );
    }
    if (comparison) {
      observations.push(
        `Earlier half of the span (before ${comparison.splitDate}): ${comparison.earlierEntries} goal ${plural(comparison.earlierEntries, "entry", "entries")}, mean ${comparison.earlierMeanWords} words. Later half: ${comparison.laterEntries}, mean ${comparison.laterMeanWords} words. Both halves are plain counts of what you marked.`,
      );
    }
    if (moodTaggedEntries >= 5 && moodMap.size > 0) {
      const top = coTags(moodMap, moodTaggedEntries)[0];
      observations.push(
        `Mood words sit on ${moodTaggedEntries} goal ${plural(moodTaggedEntries, "entry", "entries")}; the most common is “${top.label}” (${top.entries}). That is co-occurrence of your tags, not a link between the writing and the word.`,
      );
    }
  }

  const labelParts = [
    "Only entries you marked as goals or intentions are counted; titles and body text are never scanned for goal wording.",
  ];
  if (inverted) {
    labelParts.push("The date range given runs backwards, so nothing is counted.");
  }
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted as written, but their marks and text are never read, so they add nothing to the goal counts.`,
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
  if (invalidTagCount > 0) {
    labelParts.push(
      `${invalidTagCount} goal ${plural(invalidTagCount, "mark", "marks")} could not be read as written and ${plural(invalidTagCount, "was", "were")} left out of the counts.`,
    );
  }
  if (extraMarkCount > 0) {
    labelParts.push(
      `${extraMarkCount} extra status/horizon/progress/target ${plural(extraMarkCount, "mark was", "marks were")} set aside; the first of each kind on an entry stands.`,
    );
  }
  if (truncatedProfiles > 0) {
    labelParts.push(
      `Profiles show the most recent ${profiles.length} goal entries; ${truncatedProfiles} earlier ${plural(truncatedProfiles, "profile is", "profiles are")} folded into the totals.`,
    );
  }
  if (allNames.length > names.length) {
    labelParts.push(
      `Named goals show the ${names.length} most-named of ${allNames.length}; the rest stay in the totals.`,
    );
  }
  if (truncatedPeriods > 0) {
    labelParts.push(
      `Months show the most recent ${periods.length}; ${truncatedPeriods} earlier ${plural(truncatedPeriods, "month is", "months are")} folded into the totals.`,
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
    invalidTagCount,
    extraMarkCount,
    goalEntries,
    unmarkedEntries: countedEntries - goalEntries,
    goalShare: shareOf(goalEntries, countedEntries),
    goalDays: goalDaySet.size,
    firstGoalDay,
    lastGoalDay,
    spanDays,
    sourceCounts,
    emptyEntries: items.filter((item) => item.profile.words === 0).length,
    totalWords,
    meanWords: goalEntries > 0 ? round2(totalWords / goalEntries) : 0,
    medianWords: median(wordCounts),
    minWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
    maxWords: wordCounts.length > 0 ? Math.max(...wordCounts) : 0,
    lengthBands,
    itemizedEntries: itemized.length,
    itemizedShare: shareOf(itemized.length, goalEntries),
    totalListItems: items.reduce((sum, item) => sum + item.profile.listItems, 0),
    meanItemsPerItemizedEntry:
      itemized.length > 0
        ? round2(
            itemized.reduce((sum, item) => sum + item.profile.listItems, 0) /
              itemized.length,
          )
        : 0,
    checklistEntries: checklist.length,
    checklistShare: shareOf(checklist.length, goalEntries),
    totalChecklistItems: items.reduce(
      (sum, item) => sum + item.profile.checklistItems,
      0,
    ),
    totalCheckedItems: items.reduce((sum, item) => sum + item.profile.checkedItems, 0),
    shapes,
    nameTaggedEntries: nameTagged.length,
    nameUntaggedEntries: goalEntries - nameTagged.length,
    distinctNames: allNames.length,
    namesNamedOnce: allNames.filter((name) => name.entries === 1).length,
    recurringNames: allNames.filter((name) => name.entries >= 2).length,
    names,
    truncatedNames: Math.max(0, allNames.length - names.length),
    nameCoOccurrence,
    statusCounts,
    statusTaggedEntries: statusTagged.length,
    statusUntaggedEntries: goalEntries - statusTagged.length,
    latestStatusCounts,
    horizonCounts,
    horizonTaggedEntries: horizonTagged.length,
    horizonUntaggedEntries: goalEntries - horizonTagged.length,
    areaTaggedEntries: areaResult.tagged,
    distinctAreas: areaResult.distinct,
    areas: areaResult.traces,
    truncatedAreas: areaResult.truncated,
    progressTaggedEntries: progressItems.length,
    progressBands,
    meanProgressMark:
      progressValues.length > 0
        ? round2(progressValues.reduce((s, v) => s + v, 0) / progressValues.length)
        : null,
    medianProgressMark: progressValues.length > 0 ? median(progressValues) : null,
    targetDates,
    nextStepTaggedEntries: stepResult.tagged,
    distinctNextSteps: stepResult.distinct,
    nextSteps: stepResult.traces,
    truncatedNextSteps: stepResult.truncated,
    milestoneTaggedEntries: milestoneResult.tagged,
    distinctMilestones: milestoneResult.distinct,
    milestones: milestoneResult.traces,
    truncatedMilestones: milestoneResult.truncated,
    methodTaggedEntries: items.filter((item) => item.marks.methodId !== null).length,
    methods,
    promptTaggedEntries: items.filter((item) => item.marks.promptIds.length > 0)
      .length,
    prompts,
    moodTaggedEntries,
    moodCoTags: coTags(moodMap, moodTaggedEntries),
    energyTaggedEntries,
    energyCoTags: coTags(energyMap, energyTaggedEntries),
    periods,
    truncatedPeriods,
    comparison,
    profiles,
    truncatedProfiles,
    observations,
    label: labelParts.join(" "),
    disclaimer: GOAL_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface GoalChart {
  /** One point per shown month: x is 0–1 across the shown months. */
  points: Array<{
    month: string;
    x: number;
    goalEntries: number;
    goalDays: number;
    meanWords: number;
    nameTaggedEntries: number;
    completedStatusEntries: number;
  }>;
  /** Shown named goals as bars, most-named first. */
  names: Array<{ label: string; entries: number; latestStatus: GoalStatus | null }>;
  /** Writer status counts as bars, in canonical status order. */
  statuses: Array<{ label: string; entries: number }>;
  /** Writer progress-mark bands as bars. */
  progressBands: Array<{ label: string; entries: number }>;
}

export function goalDepthChart(depth: GoalDepth): GoalChart {
  const { periods } = depth;
  return {
    points: periods.map((period, index) => ({
      month: period.key,
      x: periods.length <= 1 ? 0.5 : round4(index / (periods.length - 1)),
      goalEntries: period.goalEntries,
      goalDays: period.goalDays,
      meanWords: period.meanWords,
      nameTaggedEntries: period.nameTaggedEntries,
      completedStatusEntries: period.completedStatusEntries,
    })),
    names: depth.names.map((name) => ({
      label: name.label,
      entries: name.entries,
      latestStatus: name.latestStatus,
    })),
    statuses: depth.statusCounts.map((row) => ({
      label: row.label,
      entries: row.entries,
    })),
    progressBands: depth.progressBands.map((band) => ({
      label: band.label,
      entries: band.entries,
    })),
  };
}

/**
 * Plain-text scaffold of the patterns for export or pasting into an
 * entry: disclaimer first, then the label, named goals with their
 * latest writer status, statuses, horizons, target dates, monthly
 * counts, and observations. No entry body text is included; the only
 * writer words quoted back are their own tag labels.
 */
export function goalDepthText(depth: GoalDepth): string {
  const lines: string[] = [
    "Goal entries — what you marked, counted plainly",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.goalEntries === 0) {
    lines.push("No writer-marked goal entries in this range yet.");
  } else {
    lines.push(
      `${depth.goalEntries} goal ${plural(depth.goalEntries, "entry", "entries")} ` +
        `on ${depth.goalDays} ${plural(depth.goalDays, "day", "days")}, ${depth.totalWords} words, ` +
        `${depth.itemizedEntries} itemized, ${depth.checklistEntries} with a checklist, ` +
        `goals named on ${depth.nameTaggedEntries}.`,
    );
    if (depth.names.length > 0) {
      lines.push("", "Named goals (your tag words):");
      for (const name of depth.names) {
        lines.push(
          `- ${name.label}: ${name.entries} ${plural(name.entries, "entry", "entries")} ` +
            `(${name.firstSeen} to ${name.lastSeen})` +
            (name.latestStatus
              ? `, latest status you recorded: ${GOAL_STATUS_LABELS[name.latestStatus].toLowerCase()}`
              : "") +
            (name.latestTargetDate
              ? `, latest target date you wrote down: ${name.latestTargetDate}`
              : ""),
        );
      }
    }
    if (depth.statusCounts.length > 0) {
      lines.push(
        "",
        `Statuses you recorded: ${depth.statusCounts
          .map((row) => `${row.label.toLowerCase()} ${row.entries}`)
          .join(", ")} (on ${depth.statusTaggedEntries} of ${depth.goalEntries} goal entries).`,
      );
    }
    if (depth.horizonCounts.length > 0) {
      lines.push(
        `Horizons you recorded: ${depth.horizonCounts
          .map((row) => `${row.label.toLowerCase()} ${row.entries}`)
          .join(", ")}.`,
      );
    }
    if (depth.targetDates.entries > 0) {
      lines.push(
        `Target dates you wrote down appear on ${depth.targetDates.entries} goal ${plural(depth.targetDates.entries, "entry", "entries")}` +
          (depth.targetDates.nextTargetDate
            ? `; next one ahead or today: ${depth.targetDates.nextTargetDate}`
            : "") +
          ".",
      );
    }
    if (depth.nextSteps.length > 0) {
      lines.push(
        `Next steps you named: ${depth.nextSteps
          .map((step) => `${step.label} (${step.entries})`)
          .join(", ")}.`,
      );
    }
    if (depth.moodCoTags.length > 0) {
      lines.push("", "Mood words tagged on the same entries (counts only):");
      for (const mood of depth.moodCoTags.slice(0, 12)) {
        lines.push(
          `- ${mood.label}: ${mood.entries} of ${depth.moodTaggedEntries} mood-tagged goal entries`,
        );
      }
    }
    if (depth.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of depth.periods) {
        lines.push(
          `- ${period.label}: ${period.goalEntries} goal ${plural(period.goalEntries, "entry", "entries")} ` +
            `on ${period.goalDays} ${plural(period.goalDays, "day", "days")}` +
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
