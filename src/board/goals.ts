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

/** Words/day needed to hit the goal by a deadline. `now` is injected so
 *  this stays pure/testable. Null without a goal or a valid deadline. */
export function goalPace(
  current: number,
  goal: number | null | undefined,
  deadlineMs: number,
  nowMs: number,
): GoalPace | null {
  const progress = goalProgress(current, goal);
  if (!progress || !Number.isFinite(deadlineMs) || !Number.isFinite(nowMs)) return null;
  const daysLeft = Math.max(0, Math.ceil((deadlineMs - nowMs) / 86_400_000));
  const overdue = deadlineMs < nowMs && !progress.reached;
  const wordsPerDay = progress.reached
    ? 0
    : Math.ceil(progress.remaining / Math.max(1, daysLeft));
  const label = progress.reached
    ? "Goal reached"
    : overdue
      ? `${progress.remaining.toLocaleString("en-US")} words past deadline`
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
