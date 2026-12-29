// VersoPad wave7 lane4 — novel depth: the planning layer for long-form
// fiction. Pure models only: no storage, no DOM, no App/screen wiring.
// The coordinator persists plans/threads/events and owns undo; views
// render these derivations.
//
// Deliberately distinct from its neighbours:
//   - continuity.ts describes what the draft already does (mention
//     tracking, POV/tense runs, chapter-goal progress). This module is
//     forward-looking: splitting a target across chapters/scenes,
//     pacing to a deadline, planned POV share vs actual share.
//   - grid.ts plotlines are membership rows and codex.ts StoryThreads
//     are plant/payoff clues. A SubplotThread here is a lifecycle
//     (seeded -> active -> dormant -> resolved/abandoned) with ordered
//     beats, planned beats, and dormancy gaps.
//   - StoryNode.storyTime stamps a scene; a TimelineEvent is a
//     standalone happening (a war, a journey, a birthday) that can span
//     days and link many scenes/entities, with overlap/gap/lane math.
//
// Everything is descriptive: a dormant subplot, an over-share POV, or
// two events sharing a character on the same day are reported as
// evidence for the writer, never graded or auto-fixed.
//
// PRIVACY: same limit as codex.ts — callers must not build or store
// novel-depth data for locked private documents.

import {
  ancestorsOf, draftOrder, type StoryNode,
} from "./tree";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;

const cleanIdList = (raw: unknown, max: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = cleanId(item);
    if (id && !seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= max) break;
  }
  return out;
};

export type WordsByNode = ReadonlyMap<string, number> | Record<string, number>;

const wordsAccessor = (wordsByNode?: WordsByNode) => (id: string): number => {
  if (!wordsByNode) return 0;
  const v = wordsByNode instanceof Map
    ? wordsByNode.get(id)
    : (wordsByNode as Record<string, number>)[id];
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0;
};

const kindSet = (
  kinds: readonly string[] | undefined, fallback: readonly string[],
): Set<string> => new Set(
  (kinds && kinds.length > 0 ? kinds : fallback).map((k) => k.toLowerCase()),
);

export interface NovelDepthIssue {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Node/thread/event/entity the issue is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* 1. Chapter/scene word goals: allocation, reconciliation, pacing    */
/* ------------------------------------------------------------------ */

export interface GoalAllocationEntry {
  id: string;
  /** Relative share of the distributable remainder. Default 1; an
   *  explicit 0 means "only my minimum, nothing more". */
  weight?: number;
  minWords?: number;
  maxWords?: number | null;
}

export interface GoalAllocation {
  id: string;
  words: number;
  /** words / totalGoal (0 when the total is 0). */
  share: number;
  weight: number;
  minWords: number;
  maxWords: number | null;
}

export interface GoalAllocationResult {
  allocations: GoalAllocation[];
  totalGoal: number;
  totalAllocated: number;
  /** Words that could not be placed (caps too tight / no entries). */
  unallocated: number;
  /** False when minimums exceed the total or caps cannot absorb it. */
  feasible: boolean;
  issues: NovelDepthIssue[];
}

/** Split an integer word total across entries by weight, honouring
 *  per-entry minimums and caps, with the allocated sum exact (largest-
 *  remainder rounding, ties broken by entry order so results are
 *  deterministic). Infeasible inputs still return a usable split:
 *  minimums over the total are scaled down proportionally, and caps
 *  that cannot absorb the total leave the rest `unallocated` — both
 *  flagged in `issues`, never silently fudged. */
export function allocateWordGoal(
  totalGoal: number,
  entries: readonly GoalAllocationEntry[],
): GoalAllocationResult {
  const issues: NovelDepthIssue[] = [];
  const total = Number.isFinite(totalGoal) && totalGoal > 0
    ? Math.trunc(totalGoal) : 0;
  interface Clean {
    id: string; weight: number; min: number; max: number | null; order: number;
  }
  const clean: Clean[] = [];
  const seen = new Set<string>();
  entries.forEach((entry, order) => {
    const id = cleanId(entry?.id);
    if (!id) {
      issues.push({
        code: "goal-entry-without-id", severity: "warn", refId: null,
        message: "A goal allocation entry had no usable id and was skipped.",
      });
      return;
    }
    if (seen.has(id)) {
      issues.push({
        code: "goal-entry-duplicate", severity: "warn", refId: id,
        message: `Goal allocation entry "${id}" appeared twice; the first copy was kept.`,
      });
      return;
    }
    seen.add(id);
    const weight = typeof entry.weight === "number" &&
        Number.isFinite(entry.weight) && entry.weight >= 0
      ? entry.weight : 1;
    const min = typeof entry.minWords === "number" &&
        Number.isFinite(entry.minWords) && entry.minWords > 0
      ? Math.trunc(entry.minWords) : 0;
    let max = typeof entry.maxWords === "number" &&
        Number.isFinite(entry.maxWords) && entry.maxWords >= 0
      ? Math.trunc(entry.maxWords) : null;
    if (max !== null && max < min) {
      issues.push({
        code: "goal-cap-below-minimum", severity: "warn", refId: id,
        message: `"${id}" caps at ${max} words, below its ${min}-word minimum; the cap was raised to the minimum.`,
      });
      max = min;
    }
    clean.push({ id, weight, min, max, order });
  });

  const finish = (
    words: number[], feasible: boolean,
  ): GoalAllocationResult => {
    const totalAllocated = words.reduce((s, w) => s + w, 0);
    return {
      allocations: clean.map((c, i) => ({
        id: c.id, words: words[i],
        share: total > 0 ? round4(words[i] / total) : 0,
        weight: c.weight, minWords: c.min, maxWords: c.max,
      })),
      totalGoal: total,
      totalAllocated,
      unallocated: Math.max(0, total - totalAllocated),
      feasible,
      issues,
    };
  };

  if (clean.length === 0) {
    if (total > 0) {
      issues.push({
        code: "goal-no-entries", severity: "info", refId: null,
        message: `${total} goal words have nowhere to go: no chapters or scenes were supplied.`,
      });
    }
    return finish([], total === 0);
  }

  const sumMin = clean.reduce((s, c) => s + c.min, 0);
  if (sumMin > total) {
    issues.push({
      code: "goal-minimums-exceed-total", severity: "warn", refId: null,
      message: `Minimums add up to ${sumMin} words against a ${total}-word total; minimums were scaled down proportionally.`,
    });
    const raw = clean.map((c) => (c.min * total) / sumMin);
    const words = raw.map((r) => Math.floor(r + 1e-9));
    let remainder = total - words.reduce((s, w) => s + w, 0);
    const byFraction = clean
      .map((c, i) => ({ i, frac: raw[i] - words[i], order: c.order }))
      .sort((a, b) => b.frac - a.frac || a.order - b.order);
    for (const { i } of byFraction) {
      if (remainder <= 0) break;
      words[i] += 1;
      remainder -= 1;
    }
    return finish(words, false);
  }

  const words = clean.map((c) => c.min);
  let remaining = total - sumMin;
  const capacity = clean.map((c) =>
    c.max === null ? Infinity : c.max - c.min);
  const totalCapacity = capacity.reduce((s, c) => s + c, 0);
  if (totalCapacity < remaining) {
    issues.push({
      code: "goal-caps-below-total", severity: "warn", refId: null,
      message: `Caps can absorb only ${sumMin + totalCapacity} of ${total} goal words; the rest is unallocated.`,
    });
    return finish(words.map((w, i) => w + capacity[i]), false);
  }
  if (remaining === 0) return finish(words, true);

  // Water-filling: proportional shares, entries that hit their cap are
  // fixed and the rest redistributes among the survivors.
  let weights = clean.map((c) => c.weight);
  if (weights.every((w) => w === 0)) {
    issues.push({
      code: "goal-zero-weights", severity: "info", refId: null,
      message: "Every entry had weight 0, so the remainder was split evenly.",
    });
    weights = clean.map(() => 1);
  }
  const extra = clean.map(() => 0);
  let active = clean
    .map((_, i) => i)
    .filter((i) => weights[i] > 0 && capacity[i] > 0);
  let pool = remaining;
  while (pool > 1e-9 && active.length > 0) {
    const weightSum = active.reduce((s, i) => s + weights[i], 0);
    const capped = active.filter(
      (i) => (pool * weights[i]) / weightSum >= capacity[i] - extra[i] - 1e-9,
    );
    if (capped.length === 0) {
      for (const i of active) extra[i] += (pool * weights[i]) / weightSum;
      pool = 0;
      break;
    }
    for (const i of capped) {
      const add = capacity[i] - extra[i];
      extra[i] += add;
      pool -= add;
    }
    const cappedSet = new Set(capped);
    active = active.filter((i) => !cappedSet.has(i));
  }
  if (pool > 1e-9) {
    // Every weighted entry is capped and only zero-weight entries
    // ("minimum only") have headroom: the rest stays unallocated
    // rather than violating either the caps or the zero weights.
    issues.push({
      code: "goal-stranded-by-caps-and-zero-weights", severity: "warn",
      refId: null,
      message: `${Math.round(pool)} goal word(s) could not be placed: weighted entries are capped and the remaining entries asked for their minimum only.`,
    });
  }
  // Integerize exactly: floor, then hand the leftover words to the
  // largest fractional parts that still have cap headroom. Only
  // entries with a real fractional part may receive one, so stranded
  // words above are never dribbled out a word at a time.
  const floored = extra.map((e) => Math.floor(e + 1e-9));
  for (let i = 0; i < clean.length; i++) words[i] += floored[i];
  remaining = total - words.reduce((s, w) => s + w, 0);
  const byFraction = clean
    .map((c, i) => ({ i, frac: extra[i] - floored[i], order: c.order }))
    .filter(({ frac }) => frac > 1e-9)
    .sort((a, b) => b.frac - a.frac || a.order - b.order);
  for (const { i } of byFraction) {
    if (remaining <= 0) break;
    if (words[i] >= (clean[i].max ?? Infinity)) continue;
    words[i] += 1;
    remaining -= 1;
  }
  return finish(words, remaining === 0);
}

export interface ChapterSceneGoalPlan {
  chapters: {
    chapterId: string;
    title: string;
    /** Allocated chapter goal. */
    goal: number;
    /** The chapter node's own wordGoal, when set. */
    existingGoal: number | null;
    scenes: {
      sceneId: string;
      title: string;
      goal: number;
      existingGoal: number | null;
    }[];
    /** Scene goals sum to the chapter goal by construction. */
    sceneGoalTotal: number;
  }[];
  /** Scene-kind nodes outside any chapter (not allocated). */
  unchapteredSceneIds: string[];
  totalGoal: number;
  totalAllocated: number;
  feasible: boolean;
  issues: NovelDepthIssue[];
}

/** Two-level goal plan: split a novel target across top-level chapters
 *  (weighted by each chapter's existing wordGoal; a chapter without one
 *  weighs the average goaled chapter, or its scene count when no chapter
 *  has a goal — weights must stay in one unit to mean anything), then
 *  split each chapter's share across its scenes the same way. Without
 *  `totalGoal`, the sum
 *  of existing chapter goals is the target. Nested chapters ride inside
 *  their parent chapter and are not allocated separately. */
export function planChapterSceneGoals(
  nodes: readonly StoryNode[],
  options: {
    totalGoal?: number | null;
    chapterKinds?: readonly string[];
    sceneKinds?: readonly string[];
  } = {},
): ChapterSceneGoalPlan {
  const chapterKinds = kindSet(options.chapterKinds, ["chapter"]);
  const sceneKinds = kindSet(options.sceneKinds, ["scene"]);
  const ordered = draftOrder(nodes);
  const chapterOf = (node: StoryNode): StoryNode | null => {
    for (const ancestor of ancestorsOf(nodes, node.id).reverse()) {
      if (chapterKinds.has(ancestor.kind)) return ancestor;
    }
    return null;
  };
  const chapters = ordered.filter(
    (n) => chapterKinds.has(n.kind) && chapterOf(n) === null,
  );
  const scenesByChapter = new Map<string, StoryNode[]>(
    chapters.map((c) => [c.id, []]),
  );
  const unchapteredSceneIds: string[] = [];
  for (const node of ordered) {
    if (!sceneKinds.has(node.kind)) continue;
    const chapter = chapterOf(node);
    if (chapter && scenesByChapter.has(chapter.id)) {
      scenesByChapter.get(chapter.id)?.push(node);
    } else {
      unchapteredSceneIds.push(node.id);
    }
  }
  const existingTotal = chapters.reduce(
    (s, c) => s + (c.wordGoal !== null && c.wordGoal > 0 ? c.wordGoal : 0), 0,
  );
  const explicitTotal = options.totalGoal !== undefined &&
    options.totalGoal !== null && Number.isFinite(options.totalGoal) &&
    options.totalGoal > 0;
  const totalGoal = explicitTotal
    ? Math.trunc(options.totalGoal as number)
    : existingTotal;
  const goaledChapters = chapters.filter(
    (c) => c.wordGoal !== null && c.wordGoal > 0);
  const averageChapterGoal = goaledChapters.length > 0
    ? existingTotal / goaledChapters.length : null;
  const chapterSplit = allocateWordGoal(totalGoal, chapters.map((c) => ({
    id: c.id,
    // With an explicit novel target an un-goaled chapter still needs a
    // share (average goaled chapter). When the target is merely the
    // sum of existing goals, those goals ARE the allocation and an
    // un-goaled chapter stays at 0 rather than stealing half of a
    // sibling's stated goal.
    weight: c.wordGoal !== null && c.wordGoal > 0
      ? c.wordGoal
      : explicitTotal
        ? averageChapterGoal ??
          Math.max(1, scenesByChapter.get(c.id)?.length ?? 0)
        : 0,
  })));
  const issues = [...chapterSplit.issues];
  if (totalGoal === 0 && chapters.length > 0) {
    issues.push({
      code: "goal-no-total", severity: "info", refId: null,
      message: "No novel word target and no chapter goals were set, so every allocation is 0.",
    });
  }
  if (unchapteredSceneIds.length > 0) {
    issues.push({
      code: "goal-unchaptered-scenes", severity: "info", refId: null,
      message: `${unchapteredSceneIds.length} scene(s) sit outside any chapter and received no goal allocation.`,
    });
  }
  const goalByChapter = new Map(
    chapterSplit.allocations.map((a) => [a.id, a.words]),
  );
  return {
    chapters: chapters.map((chapter) => {
      const goal = goalByChapter.get(chapter.id) ?? 0;
      const scenes = scenesByChapter.get(chapter.id) ?? [];
      const goaledScenes = scenes.filter(
        (s) => s.wordGoal !== null && s.wordGoal > 0);
      const averageSceneGoal = goaledScenes.length > 0
        ? goaledScenes.reduce((sum, s) => sum + (s.wordGoal as number), 0) /
          goaledScenes.length
        : 1;
      const sceneSplit = allocateWordGoal(goal, scenes.map((s) => ({
        id: s.id,
        weight: s.wordGoal !== null && s.wordGoal > 0
          ? s.wordGoal : averageSceneGoal,
      })));
      const goalByScene = new Map(
        sceneSplit.allocations.map((a) => [a.id, a.words]),
      );
      return {
        chapterId: chapter.id,
        title: chapter.title || chapter.id,
        goal,
        existingGoal: chapter.wordGoal,
        scenes: scenes.map((s) => ({
          sceneId: s.id,
          title: s.title || s.id,
          goal: goalByScene.get(s.id) ?? 0,
          existingGoal: s.wordGoal,
        })),
        sceneGoalTotal: sceneSplit.totalAllocated,
      };
    }),
    unchapteredSceneIds,
    totalGoal,
    totalAllocated: chapterSplit.totalAllocated,
    feasible: chapterSplit.feasible && totalGoal > 0,
    issues,
  };
}

export interface SceneGoalEntry {
  sceneId: string;
  title: string;
  chapterId: string | null;
  goal: number | null;
  words: number;
  remaining: number;
  overBy: number;
  ratio: number | null;
  state: "no-goal" | "not-started" | "in-progress" | "met" | "over-goal";
}

export interface GoalReconciliation {
  scenes: SceneGoalEntry[];
  chapters: {
    chapterId: string;
    title: string;
    chapterGoal: number | null;
    sceneGoalTotal: number;
    scenesWithGoals: number;
    sceneCount: number;
    /** chapterGoal - sceneGoalTotal; positive = chapter words not yet
     *  assigned to any scene, negative = scene goals overshoot. */
    unassignedWords: number | null;
  }[];
  totalSceneGoal: number;
  totalSceneWords: number;
  scenesMet: number;
  scenesWithGoals: number;
}

/** Scene-level goal progress plus chapter reconciliation: how much of
 *  each chapter goal is actually assigned to scene goals. Scene words
 *  are the scene node's own count (descendant beats ride in the scene
 *  body in the flat model); callers with nested bodies should pass
 *  rolled-up counts. */
export function reconcileSceneGoals(
  nodes: readonly StoryNode[],
  options: {
    wordsByNode?: WordsByNode;
    chapterKinds?: readonly string[];
    sceneKinds?: readonly string[];
  } = {},
): GoalReconciliation {
  const chapterKinds = kindSet(options.chapterKinds, ["chapter"]);
  const sceneKinds = kindSet(options.sceneKinds, ["scene"]);
  const own = wordsAccessor(options.wordsByNode);
  const ordered = draftOrder(nodes);
  const chapterOf = (node: StoryNode): StoryNode | null => {
    for (const ancestor of ancestorsOf(nodes, node.id).reverse()) {
      if (chapterKinds.has(ancestor.kind)) return ancestor;
    }
    return null;
  };
  const scenes: SceneGoalEntry[] = ordered
    .filter((n) => sceneKinds.has(n.kind))
    .map((scene) => {
      const goal = scene.wordGoal !== null && scene.wordGoal > 0
        ? Math.trunc(scene.wordGoal) : null;
      const words = own(scene.id);
      return {
        sceneId: scene.id,
        title: scene.title || scene.id,
        chapterId: chapterOf(scene)?.id ?? null,
        goal,
        words,
        remaining: goal === null ? 0 : Math.max(0, goal - words),
        overBy: goal === null ? 0 : Math.max(0, words - goal),
        ratio: goal === null ? null : round4(words / goal),
        state: goal === null ? "no-goal"
          : words === 0 ? "not-started"
          : words > goal ? "over-goal"
          : words === goal ? "met"
          : "in-progress",
      };
    });
  const chapters = ordered
    .filter((n) => chapterKinds.has(n.kind) && chapterOf(n) === null)
    .map((chapter) => {
      const mine = scenes.filter((s) => s.chapterId === chapter.id);
      const sceneGoalTotal = mine.reduce((s, x) => s + (x.goal ?? 0), 0);
      const chapterGoal = chapter.wordGoal !== null && chapter.wordGoal > 0
        ? Math.trunc(chapter.wordGoal) : null;
      return {
        chapterId: chapter.id,
        title: chapter.title || chapter.id,
        chapterGoal,
        sceneGoalTotal,
        scenesWithGoals: mine.filter((s) => s.goal !== null).length,
        sceneCount: mine.length,
        unassignedWords: chapterGoal === null
          ? null : chapterGoal - sceneGoalTotal,
      };
    });
  return {
    scenes,
    chapters,
    totalSceneGoal: scenes.reduce((s, x) => s + (x.goal ?? 0), 0),
    totalSceneWords: scenes.reduce((s, x) => s + x.words, 0),
    scenesMet: scenes.filter(
      (s) => s.state === "met" || s.state === "over-goal").length,
    scenesWithGoals: scenes.filter((s) => s.goal !== null).length,
  };
}

/* ---------------- Pacing to a deadline ----------------
 * Days are epoch-day integers (floor(epochMs / 86_400_000) in the
 * writer's timezone, computed by the caller) so this module never has
 * to guess a timezone or a calendar. Both endpoints count: today and
 * the deadline day are both writing days. */

export interface WritingPacePlan {
  currentWords: number;
  targetWords: number;
  remainingWords: number;
  /** current / target, uncapped; null without a positive target. */
  ratio: number | null;
  state: "met" | "in-progress" | "overdue" | "no-target";
  /** Inclusive days from today through the deadline; null w/o deadline,
   *  0 once the deadline has passed. */
  availableDays: number | null;
  requiredPerDay: number | null;
  /** Estimated writing days in the window at `writingDaysPerWeek`. */
  estimatedWritingDays: number | null;
  requiredPerWritingDay: number | null;
  /** Epoch day the target is reached writing `dailyPaceWords` from
   *  today; null without a usable pace. */
  projectedFinishDay: number | null;
  /** projectedFinishDay <= deadlineDay; null when either is unknown. */
  onTrack: boolean | null;
}

export function planWritingPace(options: {
  currentWords: number;
  targetWords: number;
  todayDay: number;
  deadlineDay?: number | null;
  dailyPaceWords?: number | null;
  /** 1–7, default 7 (writes every day). */
  writingDaysPerWeek?: number;
}): WritingPacePlan {
  const current = Number.isFinite(options.currentWords) && options.currentWords > 0
    ? Math.trunc(options.currentWords) : 0;
  const target = Number.isFinite(options.targetWords) && options.targetWords > 0
    ? Math.trunc(options.targetWords) : 0;
  const today = Number.isFinite(options.todayDay)
    ? Math.trunc(options.todayDay) : 0;
  const deadline = options.deadlineDay !== undefined &&
      options.deadlineDay !== null && Number.isFinite(options.deadlineDay)
    ? Math.trunc(options.deadlineDay) : null;
  const pace = options.dailyPaceWords !== undefined &&
      options.dailyPaceWords !== null &&
      Number.isFinite(options.dailyPaceWords) && options.dailyPaceWords > 0
    ? options.dailyPaceWords : null;
  const perWeek = options.writingDaysPerWeek !== undefined &&
      Number.isFinite(options.writingDaysPerWeek)
    ? Math.max(1, Math.min(7, Math.trunc(options.writingDaysPerWeek))) : 7;
  const remaining = Math.max(0, target - current);
  const availableDays = deadline === null
    ? null : Math.max(0, deadline - today + 1);
  const estimatedWritingDays = availableDays === null
    ? null
    : Math.max(availableDays > 0 ? 1 : 0,
        Math.round((availableDays * perWeek) / 7));
  const projectedFinishDay = remaining === 0
    ? today
    : pace === null ? null : today + Math.ceil(remaining / pace) - 1;
  return {
    currentWords: current,
    targetWords: target,
    remainingWords: remaining,
    ratio: target > 0 ? round4(current / target) : null,
    state: target === 0 ? "no-target"
      : remaining === 0 ? "met"
      : deadline !== null && deadline < today ? "overdue"
      : "in-progress",
    availableDays,
    requiredPerDay: availableDays === null || availableDays === 0
      ? null : Math.ceil(remaining / availableDays),
    estimatedWritingDays,
    requiredPerWritingDay: estimatedWritingDays === null ||
        estimatedWritingDays === 0
      ? null : Math.ceil(remaining / estimatedWritingDays),
    projectedFinishDay,
    onTrack: projectedFinishDay === null || deadline === null
      ? null : projectedFinishDay <= deadline,
  };
}

export interface PaceScheduleEntry {
  day: number;
  /** 0 = Sunday … 6 = Saturday (epoch day 0 was a Thursday). */
  weekday: number;
  words: number;
  cumulativeWords: number;
}

export const MAX_PACE_SCHEDULE_DAYS = 1096;

/** Day-by-day word targets from today through the deadline, spread as
 *  evenly as possible over the writer's writing weekdays (earlier days
 *  absorb the rounding remainder). The entries sum to exactly the
 *  remaining words. Ranges past ~3 years return no entries plus an
 *  issue rather than building an unbounded list. */
export function paceSchedule(options: {
  currentWords: number;
  targetWords: number;
  todayDay: number;
  deadlineDay: number;
  /** Weekdays the writer writes; default every day. */
  writingWeekdays?: readonly number[];
}): { entries: PaceScheduleEntry[]; issues: NovelDepthIssue[] } {
  const issues: NovelDepthIssue[] = [];
  const today = Math.trunc(options.todayDay);
  const deadline = Math.trunc(options.deadlineDay);
  const remaining = Math.max(0,
    Math.trunc(options.targetWords) - Math.max(0, Math.trunc(options.currentWords)));
  if (!Number.isFinite(today) || !Number.isFinite(deadline) || deadline < today) {
    issues.push({
      code: "pace-deadline-passed", severity: "info", refId: null,
      message: "The deadline is before today, so there is no schedule to spread words over.",
    });
    return { entries: [], issues };
  }
  if (deadline - today + 1 > MAX_PACE_SCHEDULE_DAYS) {
    issues.push({
      code: "pace-range-too-long", severity: "info", refId: null,
      message: `The window spans more than ${MAX_PACE_SCHEDULE_DAYS} days; narrow it to build a day-by-day schedule.`,
    });
    return { entries: [], issues };
  }
  const weekdays = new Set(
    (options.writingWeekdays && options.writingWeekdays.length > 0
      ? options.writingWeekdays : [0, 1, 2, 3, 4, 5, 6])
      .map((d) => Math.trunc(d)).filter((d) => d >= 0 && d <= 6),
  );
  const weekdayOf = (day: number) => (((day % 7) + 7) + 4) % 7;
  const days: number[] = [];
  for (let day = today; day <= deadline; day++) {
    if (weekdays.has(weekdayOf(day))) days.push(day);
  }
  if (days.length === 0) {
    issues.push({
      code: "pace-no-writing-days", severity: "info", refId: null,
      message: "No writing weekdays fall inside the window.",
    });
    return { entries: [], issues };
  }
  const base = Math.floor(remaining / days.length);
  let extra = remaining - base * days.length;
  let cumulative = 0;
  const entries = days.map((day) => {
    const words = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    cumulative += words;
    return { day, weekday: weekdayOf(day), words, cumulativeWords: cumulative };
  });
  return { entries, issues };
}

/* ------------------------------------------------------------------ */
/* 2. POV tracker: planned share vs actual share                       */
/* ------------------------------------------------------------------ */

export interface PovPlanEntry {
  entityId: string;
  /** Planned fraction of the book (0–1, not a percent). Shares are
   *  normalized across the plan in reports, so 2:1 weights written as
   *  0.66/0.33 and as 2/1-style fractions both read correctly after
   *  clamping — prefer true fractions. */
  targetShare: number;
  label?: string;
}

/** Sanitize a stored POV plan: dedupe by entity (first wins), clamp
 *  shares to 0–1, drop unusable rows. Never throws. */
export function sanitizePovPlan(raw: readonly unknown[]): PovPlanEntry[] {
  const out: PovPlanEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    const entityId = cleanId(r.entityId);
    if (!entityId || seen.has(entityId)) continue;
    seen.add(entityId);
    const share = typeof r.targetShare === "number" &&
        Number.isFinite(r.targetShare)
      ? Math.max(0, Math.min(1, r.targetShare)) : 0;
    const label = cleanText(r.label, 80) || undefined;
    out.push({ entityId, targetShare: share, ...(label ? { label } : {}) });
  }
  return out;
}

export interface PovTrackEntry {
  /** Null = scenes with no effective POV (the unset bucket). */
  entityId: string | null;
  label: string | null;
  planned: boolean;
  /** Normalized planned share; null when unplanned or plan sums to 0. */
  targetShare: number | null;
  sceneCount: number;
  sceneIds: string[];
  words: number;
  sceneShare: number;
  /** Null when no scene words were supplied at all. */
  wordShare: number | null;
  /** Actual minus target on the report's basis; null without a target. */
  shareDelta: number | null;
  /** Words this POV would hold at its target share of current words. */
  expectedWords: number | null;
  /** words - expectedWords (negative = behind plan). */
  wordDelta: number | null;
  firstSceneIndex: number | null;
  lastSceneIndex: number | null;
  /** Scenes after this POV's last appearance (all scenes if never). */
  scenesSinceLast: number;
  /** Longest run of consecutive scenes without this POV, counting the
   *  head and tail of the book. */
  longestAbsenceScenes: number;
  chapterIds: string[];
}

export interface PovBalanceReport {
  /** Whether share deltas are measured in words or scene counts. */
  basis: "words" | "scenes";
  sceneCount: number;
  totalWords: number;
  unsetSceneIds: string[];
  /** Planned entries in plan order, then unplanned POVs by first
   *  appearance, then the unset bucket when it is non-empty. */
  entries: PovTrackEntry[];
  dominantEntityId: string | null;
  /** Planned POV furthest behind its target share (the natural next
   *  chapter candidate); null when nobody is behind. */
  nextPovDue: { entityId: string; wordDelta: number | null; shareDelta: number } | null;
  chapterPov: {
    chapterId: string;
    title: string;
    sceneCount: number;
    /** entityId -> scene count; "" key = unset. */
    counts: Record<string, number>;
    dominantEntityId: string | null;
  }[];
  issues: NovelDepthIssue[];
}

/** Planned-vs-actual POV balance over the scene sequence. Effective POV
 *  is the scene's own `povEntityId`, else the nearest ancestor's (a
 *  chapter-level POV covers its scenes) — the same inheritance
 *  continuity.ts uses, applied here to share accounting instead of
 *  consistency. Word share uses each scene's own word count. */
export function trackPovBalance(
  nodes: readonly StoryNode[],
  options: {
    plan?: readonly PovPlanEntry[];
    wordsByNode?: WordsByNode;
    sceneKinds?: readonly string[];
    chapterKinds?: readonly string[];
  } = {},
): PovBalanceReport {
  const sceneKinds = kindSet(options.sceneKinds, ["scene"]);
  const chapterKinds = kindSet(options.chapterKinds, ["chapter"]);
  const own = wordsAccessor(options.wordsByNode);
  const ordered = draftOrder(nodes);
  const scenes = ordered.filter((n) => sceneKinds.has(n.kind));
  const plan = sanitizePovPlan(options.plan ?? []);
  const planSum = plan.reduce((s, p) => s + p.targetShare, 0);
  const targetOf = new Map<string, number | null>(plan.map((p) => [
    p.entityId, planSum > 0 ? p.targetShare / planSum : null,
  ]));

  interface Acc {
    sceneIds: string[]; indices: number[]; words: number;
    chapterIds: string[];
  }
  const accs = new Map<string | null, Acc>();
  const accFor = (id: string | null): Acc => {
    let acc = accs.get(id);
    if (!acc) {
      acc = { sceneIds: [], indices: [], words: 0, chapterIds: [] };
      accs.set(id, acc);
    }
    return acc;
  };
  const chapterCounts = new Map<string, Record<string, number>>();
  const chapterScenes = new Map<string, number>();
  scenes.forEach((scene, index) => {
    const chain = [scene, ...ancestorsOf(nodes, scene.id).reverse()];
    const pov = chain.find((n) => n.povEntityId !== null)?.povEntityId ?? null;
    const acc = accFor(pov);
    acc.sceneIds.push(scene.id);
    acc.indices.push(index);
    acc.words += own(scene.id);
    const chapter = chain.slice(1).find((n) => chapterKinds.has(n.kind));
    if (chapter) {
      if (!acc.chapterIds.includes(chapter.id)) acc.chapterIds.push(chapter.id);
      const counts = chapterCounts.get(chapter.id) ?? {};
      counts[pov ?? ""] = (counts[pov ?? ""] ?? 0) + 1;
      chapterCounts.set(chapter.id, counts);
      chapterScenes.set(chapter.id, (chapterScenes.get(chapter.id) ?? 0) + 1);
    }
  });
  const totalWords = [...accs.values()].reduce((s, a) => s + a.words, 0);
  const basis: "words" | "scenes" = totalWords > 0 ? "words" : "scenes";

  const entryFor = (
    entityId: string | null, planned: boolean, label: string | null,
  ): PovTrackEntry => {
    const acc = accs.get(entityId) ??
      { sceneIds: [], indices: [], words: 0, chapterIds: [] };
    const sceneShare = scenes.length > 0
      ? round4(acc.sceneIds.length / scenes.length) : 0;
    const wordShare = totalWords > 0 ? round4(acc.words / totalWords) : null;
    const targetShare = entityId !== null && targetOf.has(entityId)
      ? (targetOf.get(entityId) ?? null) : null;
    const actualShare = basis === "words" ? (wordShare ?? 0) : sceneShare;
    const expectedWords = targetShare === null
      ? null : Math.round(targetShare * totalWords);
    let longestAbsence = scenes.length;
    if (acc.indices.length > 0) {
      longestAbsence = acc.indices[0];
      for (let i = 1; i < acc.indices.length; i++) {
        longestAbsence = Math.max(
          longestAbsence, acc.indices[i] - acc.indices[i - 1] - 1);
      }
      longestAbsence = Math.max(
        longestAbsence, scenes.length - 1 - acc.indices[acc.indices.length - 1]);
    }
    return {
      entityId, label, planned,
      targetShare: targetShare === null ? null : round4(targetShare),
      sceneCount: acc.sceneIds.length,
      sceneIds: [...acc.sceneIds],
      words: acc.words,
      sceneShare, wordShare,
      shareDelta: targetShare === null
        ? null : round4(actualShare - targetShare),
      expectedWords,
      wordDelta: expectedWords === null ? null : acc.words - expectedWords,
      firstSceneIndex: acc.indices[0] ?? null,
      lastSceneIndex: acc.indices[acc.indices.length - 1] ?? null,
      scenesSinceLast: acc.indices.length > 0
        ? scenes.length - 1 - acc.indices[acc.indices.length - 1]
        : scenes.length,
      longestAbsenceScenes: longestAbsence,
      chapterIds: [...acc.chapterIds],
    };
  };

  const entries: PovTrackEntry[] = plan.map(
    (p) => entryFor(p.entityId, true, p.label ?? null));
  const plannedIds = new Set(plan.map((p) => p.entityId));
  const unplanned = [...accs.keys()]
    .filter((id): id is string => id !== null && !plannedIds.has(id))
    .sort((a, b) =>
      ((accs.get(a)?.indices[0] ?? 0) - (accs.get(b)?.indices[0] ?? 0)) ||
      a.localeCompare(b));
  for (const id of unplanned) entries.push(entryFor(id, false, null));
  const unset = accs.get(null);
  if (unset && unset.sceneIds.length > 0) {
    entries.push(entryFor(null, false, null));
  }

  const issues: NovelDepthIssue[] = [];
  if (unset && unset.sceneIds.length > 0) {
    issues.push({
      code: "pov-unset-scenes", severity: "info", refId: null,
      message: `${unset.sceneIds.length} of ${scenes.length} scene(s) have no effective POV (scene or chapter level).`,
    });
  }
  for (const entry of entries) {
    if (entry.planned && entry.sceneCount === 0) {
      issues.push({
        code: "pov-planned-never-appears", severity: "info",
        refId: entry.entityId,
        message: `Planned POV "${entry.label ?? entry.entityId}" has no scenes yet.`,
      });
    }
    if (!entry.planned && entry.entityId !== null && plan.length > 0) {
      issues.push({
        code: "pov-unplanned-appears", severity: "info", refId: entry.entityId,
        message: `"${entry.entityId}" narrates ${entry.sceneCount} scene(s) but is not in the POV plan.`,
      });
    }
  }

  const behind = entries
    .filter((e) => e.planned && e.entityId !== null &&
      e.shareDelta !== null && e.shareDelta < 0)
    .sort((a, b) => (a.shareDelta as number) - (b.shareDelta as number));
  const dominant = [...entries]
    .filter((e) => e.entityId !== null && e.sceneCount > 0)
    .sort((a, b) =>
      (basis === "words" ? b.words - a.words : b.sceneCount - a.sceneCount) ||
      (a.firstSceneIndex ?? 0) - (b.firstSceneIndex ?? 0))[0];

  return {
    basis,
    sceneCount: scenes.length,
    totalWords,
    unsetSceneIds: unset ? [...unset.sceneIds] : [],
    entries,
    dominantEntityId: dominant?.entityId ?? null,
    nextPovDue: behind.length > 0
      ? {
          entityId: behind[0].entityId as string,
          wordDelta: behind[0].wordDelta,
          shareDelta: behind[0].shareDelta as number,
        }
      : null,
    chapterPov: ordered
      .filter((n) => chapterKinds.has(n.kind) && chapterCounts.has(n.id))
      .map((chapter) => {
        const counts = chapterCounts.get(chapter.id) as Record<string, number>;
        const top = Object.entries(counts)
          .filter(([id]) => id !== "")
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
        return {
          chapterId: chapter.id,
          title: chapter.title || chapter.id,
          sceneCount: chapterScenes.get(chapter.id) ?? 0,
          counts,
          dominantEntityId: top ? top[0] : null,
        };
      }),
    issues,
  };
}

/* ------------------------------------------------------------------ */
/* 3. Subplot threads: lifecycle + ordered beats                       */
/* ------------------------------------------------------------------ */

export type SubplotStatus =
  | "seeded" | "active" | "dormant" | "resolved" | "abandoned";

export const SUBPLOT_STATUSES: readonly SubplotStatus[] = [
  "seeded", "active", "dormant", "resolved", "abandoned",
];

/** Lifecycle moves the UI offers. Reopening (resolved -> active) and
 *  reviving (abandoned -> seeded/active) are first-class; jumping a
 *  resolved thread straight back to seeded/dormant is not, so a
 *  finished arc is never silently un-finished. */
export const SUBPLOT_TRANSITIONS: Record<SubplotStatus, readonly SubplotStatus[]> = {
  seeded: ["active", "dormant", "resolved", "abandoned"],
  active: ["dormant", "resolved", "abandoned"],
  dormant: ["active", "resolved", "abandoned"],
  resolved: ["active"],
  abandoned: ["seeded", "active"],
};

export const SUBPLOT_BEAT_ROLES = [
  "introduce", "escalate", "complicate", "turn", "resolve", "echo",
] as const;

export interface SubplotBeat {
  id: string;
  /** Scene/chapter node the beat lands in; null = planned, unplaced. */
  nodeId: string | null;
  /** Open vocabulary; SUBPLOT_BEAT_ROLES are the defaults. */
  role: string;
  note: string;
  /** Writer-tagged 0–10, never inferred; null = untagged. */
  intensity: number | null;
}

export interface SubplotThread {
  id: string;
  title: string;
  status: SubplotStatus;
  summary: string;
  entityIds: string[];
  povEntityId: string | null;
  beats: SubplotBeat[];
  /** Node by which the writer intends to resolve the thread. */
  targetResolveNodeId: string | null;
  createdAt: number;
  updatedAt: number;
}

export function sanitizeSubplotBeat(raw: unknown): SubplotBeat | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanId(r.id);
  if (!id) return null;
  return {
    id,
    nodeId: cleanId(r.nodeId) || null,
    role: cleanText(r.role, 40).toLowerCase() || "beat",
    note: typeof r.note === "string" ? r.note.slice(0, 2000) : "",
    intensity: typeof r.intensity === "number" && Number.isFinite(r.intensity)
      ? Math.max(0, Math.min(10, round2(r.intensity))) : null,
  };
}

/** Sanitize one untrusted subplot thread. Null = no usable id.
 *  Duplicate beat ids keep the first copy. Never throws. */
export function sanitizeSubplotThread(raw: unknown): SubplotThread | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanId(r.id);
  if (!id) return null;
  const beats: SubplotBeat[] = [];
  const seenBeats = new Set<string>();
  if (Array.isArray(r.beats)) {
    for (const item of r.beats) {
      const beat = sanitizeSubplotBeat(item);
      if (!beat || seenBeats.has(beat.id)) continue;
      seenBeats.add(beat.id);
      beats.push(beat);
      if (beats.length >= 500) break;
    }
  }
  return {
    id,
    title: cleanText(r.title, 200) || "Subplot",
    status: SUBPLOT_STATUSES.includes(r.status as SubplotStatus)
      ? (r.status as SubplotStatus) : "seeded",
    summary: typeof r.summary === "string" ? r.summary.slice(0, 4000) : "",
    entityIds: cleanIdList(r.entityIds, 100),
    povEntityId: cleanId(r.povEntityId) || null,
    beats,
    targetResolveNodeId: cleanId(r.targetResolveNodeId) || null,
    createdAt: cleanTs(r.createdAt),
    updatedAt: cleanTs(r.updatedAt),
  };
}

export function sanitizeSubplotThreads(
  raw: readonly unknown[],
): { threads: SubplotThread[]; dropped: number } {
  const threads: SubplotThread[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const thread = sanitizeSubplotThread(item);
    if (!thread || seen.has(thread.id)) { dropped += 1; continue; }
    seen.add(thread.id);
    threads.push(thread);
  }
  return { threads, dropped };
}

/* Pure edits — coordinator persists + owns undo. */

export type SubplotEditResult =
  | { ok: true; thread: SubplotThread }
  | { ok: false; reason: "duplicate-beat" | "unknown-beat" | "invalid-beat" |
      "invalid-transition" | "same-status"; thread: SubplotThread };

export function addSubplotBeat(
  thread: SubplotThread, beat: SubplotBeat, index?: number, now = 0,
): SubplotEditResult {
  const clean = sanitizeSubplotBeat(beat);
  if (!clean) return { ok: false, reason: "invalid-beat", thread };
  if (thread.beats.some((b) => b.id === clean.id)) {
    return { ok: false, reason: "duplicate-beat", thread };
  }
  const at = index === undefined || !Number.isFinite(index)
    ? thread.beats.length
    : Math.max(0, Math.min(thread.beats.length, Math.trunc(index)));
  const beats = [...thread.beats];
  beats.splice(at, 0, clean);
  return {
    ok: true,
    thread: { ...thread, beats, updatedAt: now || thread.updatedAt },
  };
}

export function removeSubplotBeat(
  thread: SubplotThread, beatId: string, now = 0,
): SubplotEditResult {
  if (!thread.beats.some((b) => b.id === beatId)) {
    return { ok: false, reason: "unknown-beat", thread };
  }
  return {
    ok: true,
    thread: {
      ...thread,
      beats: thread.beats.filter((b) => b.id !== beatId),
      updatedAt: now || thread.updatedAt,
    },
  };
}

/** Move a beat to a new position in the thread's beat order (the
 *  writer's intended arc order, independent of draft order). */
export function moveSubplotBeat(
  thread: SubplotThread, beatId: string, toIndex: number, now = 0,
): SubplotEditResult {
  const from = thread.beats.findIndex((b) => b.id === beatId);
  if (from < 0) return { ok: false, reason: "unknown-beat", thread };
  const beats = [...thread.beats];
  const [beat] = beats.splice(from, 1);
  const at = Number.isFinite(toIndex)
    ? Math.max(0, Math.min(beats.length, Math.trunc(toIndex)))
    : beats.length;
  beats.splice(at, 0, beat);
  return {
    ok: true,
    thread: { ...thread, beats, updatedAt: now || thread.updatedAt },
  };
}

export function transitionSubplotStatus(
  thread: SubplotThread, status: SubplotStatus, now = 0,
): SubplotEditResult {
  if (status === thread.status) {
    return { ok: false, reason: "same-status", thread };
  }
  if (!SUBPLOT_TRANSITIONS[thread.status].includes(status)) {
    return { ok: false, reason: "invalid-transition", thread };
  }
  return {
    ok: true,
    thread: { ...thread, status, updatedAt: now || thread.updatedAt },
  };
}

export interface SubplotThreadReport {
  threadId: string;
  title: string;
  status: SubplotStatus;
  /** Status refined by evidence: an open thread with no placed beats
   *  is "unplaced"; one whose last beat is far behind the draft's end
   *  is "dormant-by-gap" whatever its stored status says. */
  derivedState: "unplaced" | "open" | "dormant-by-gap" | "resolved" | "abandoned";
  beatCount: number;
  placedBeatCount: number;
  plannedBeatCount: number;
  /** Placed beat node ids in draft order. */
  placedNodeIds: string[];
  danglingNodeIds: string[];
  firstSceneIndex: number | null;
  lastSceneIndex: number | null;
  /** Scenes from first to last placed beat, inclusive. */
  spanScenes: number | null;
  /** Largest run of scenes between consecutive placed beats. */
  maxGapScenes: number | null;
  scenesSinceLastBeat: number | null;
  /** Chapters containing at least one placed beat, in draft order. */
  chapterIds: string[];
  /** Mean of tagged beat intensities; null when none are tagged. */
  averageIntensity: number | null;
  peakIntensity: number | null;
  issues: NovelDepthIssue[];
}

export interface SubplotReport {
  threads: SubplotThreadReport[];
  countsByStatus: Record<SubplotStatus, number>;
  openThreadIds: string[];
  dormantThreadIds: string[];
  /** Open threads (not resolved/abandoned) — the arcs still owed an
   *  ending at the current end of the draft. */
  unresolvedThreadIds: string[];
  /** nodeId -> thread ids with a beat there, draft order. */
  threadsByNode: { nodeId: string; threadIds: string[] }[];
  issues: NovelDepthIssue[];
}

/** Subplot evidence against the scene sequence: placement, span,
 *  dormancy gaps, arc-shape checks (resolve before introduce, resolved
 *  without a resolve beat, target passed). Descriptive only — a long
 *  dormancy or an unresolved thread at the end of a serial is a
 *  structure, reported so the writer can see it. */
export function analyzeSubplotThreads(
  threads: readonly SubplotThread[],
  nodes: readonly StoryNode[],
  options: {
    sceneKinds?: readonly string[];
    chapterKinds?: readonly string[];
    /** Scenes since the last beat at which an open thread reads as
     *  dormant-by-gap. Default 8. */
    dormantAfterScenes?: number;
  } = {},
): SubplotReport {
  const sceneKinds = kindSet(options.sceneKinds, ["scene"]);
  const chapterKinds = kindSet(options.chapterKinds, ["chapter"]);
  const dormantAfter = options.dormantAfterScenes !== undefined &&
      Number.isFinite(options.dormantAfterScenes) &&
      options.dormantAfterScenes > 0
    ? Math.trunc(options.dormantAfterScenes) : 8;
  const ordered = draftOrder(nodes);
  const draftIndex = new Map(ordered.map((n, i) => [n.id, i]));
  const scenes = ordered.filter((n) => sceneKinds.has(n.kind));
  const sceneIndex = new Map(scenes.map((n, i) => [n.id, i]));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const chapterIdOfNode = (nodeId: string): string | null => {
    const node = nodeById.get(nodeId);
    if (!node) return null;
    if (chapterKinds.has(node.kind)) return node.id;
    const chapter = ancestorsOf(nodes, nodeId).reverse()
      .find((n) => chapterKinds.has(n.kind));
    return chapter?.id ?? null;
  };

  const countsByStatus: Record<SubplotStatus, number> = {
    seeded: 0, active: 0, dormant: 0, resolved: 0, abandoned: 0,
  };
  const byNode = new Map<string, string[]>();
  const reports: SubplotThreadReport[] = threads.map((thread) => {
    countsByStatus[thread.status] += 1;
    const issues: NovelDepthIssue[] = [];
    const placed = thread.beats.filter(
      (b) => b.nodeId !== null && draftIndex.has(b.nodeId));
    const danglingNodeIds = [...new Set(thread.beats
      .filter((b) => b.nodeId !== null && !draftIndex.has(b.nodeId))
      .map((b) => b.nodeId as string))];
    for (const nodeId of danglingNodeIds) {
      issues.push({
        code: "subplot-dangling-beat", severity: "warn", refId: thread.id,
        message: `"${thread.title}" has a beat in missing node "${nodeId}".`,
      });
    }
    const placedInDraftOrder = [...placed].sort(
      (a, b) => (draftIndex.get(a.nodeId as string) as number) -
        (draftIndex.get(b.nodeId as string) as number));
    for (const beat of placedInDraftOrder) {
      const list = byNode.get(beat.nodeId as string) ?? [];
      if (!list.includes(thread.id)) list.push(thread.id);
      byNode.set(beat.nodeId as string, list);
    }
    const placedSceneIndices = placedInDraftOrder
      .map((b) => sceneIndex.get(b.nodeId as string))
      .filter((i): i is number => i !== undefined)
      .sort((a, b) => a - b);
    const firstSceneIndex = placedSceneIndices[0] ?? null;
    const lastSceneIndex =
      placedSceneIndices[placedSceneIndices.length - 1] ?? null;
    let maxGapScenes: number | null = null;
    for (let i = 1; i < placedSceneIndices.length; i++) {
      const gap = placedSceneIndices[i] - placedSceneIndices[i - 1] - 1;
      maxGapScenes = maxGapScenes === null ? gap : Math.max(maxGapScenes, gap);
    }
    const scenesSinceLastBeat = lastSceneIndex === null
      ? null : scenes.length - 1 - lastSceneIndex;
    const chapterIds: string[] = [];
    for (const beat of placedInDraftOrder) {
      const chapterId = chapterIdOfNode(beat.nodeId as string);
      if (chapterId && !chapterIds.includes(chapterId)) {
        chapterIds.push(chapterId);
      }
    }
    const intensities = thread.beats
      .map((b) => b.intensity).filter((i): i is number => i !== null);

    const introduceAt = placedInDraftOrder
      .find((b) => b.role === "introduce");
    const resolveBeats = placedInDraftOrder.filter((b) => b.role === "resolve");
    if (introduceAt && resolveBeats.length > 0 &&
        (draftIndex.get(resolveBeats[0].nodeId as string) as number) <
          (draftIndex.get(introduceAt.nodeId as string) as number)) {
      issues.push({
        code: "subplot-resolve-before-introduce", severity: "info",
        refId: thread.id,
        message: `"${thread.title}" resolves before it is introduced in draft order; in non-linear telling that may be the point.`,
      });
    }
    if (thread.status === "resolved" && resolveBeats.length === 0) {
      issues.push({
        code: "subplot-resolved-without-resolve-beat", severity: "info",
        refId: thread.id,
        message: `"${thread.title}" is marked resolved but has no placed resolve beat.`,
      });
    }
    if ((thread.status === "active" || thread.status === "seeded") &&
        placed.length === 0) {
      issues.push({
        code: "subplot-open-unplaced", severity: "info", refId: thread.id,
        message: `"${thread.title}" is ${thread.status} but none of its beats are placed in the draft yet.`,
      });
    }
    if (thread.targetResolveNodeId !== null &&
        thread.status !== "resolved" && thread.status !== "abandoned") {
      const targetScene = sceneIndex.get(thread.targetResolveNodeId);
      if (!draftIndex.has(thread.targetResolveNodeId)) {
        issues.push({
          code: "subplot-dangling-target", severity: "warn", refId: thread.id,
          message: `"${thread.title}" targets resolution in missing node "${thread.targetResolveNodeId}".`,
        });
      } else if (targetScene !== undefined &&
          targetScene < scenes.length - 1) {
        issues.push({
          code: "subplot-target-passed", severity: "info", refId: thread.id,
          message: `"${thread.title}" was meant to resolve by scene ${targetScene + 1} and is still ${thread.status} at scene ${scenes.length}.`,
        });
      }
    }

    const derivedState: SubplotThreadReport["derivedState"] =
      thread.status === "resolved" ? "resolved"
      : thread.status === "abandoned" ? "abandoned"
      : placed.length === 0 ? "unplaced"
      : scenesSinceLastBeat !== null && scenesSinceLastBeat >= dormantAfter
        ? "dormant-by-gap"
        : "open";
    if (derivedState === "dormant-by-gap") {
      issues.push({
        code: "subplot-dormant-by-gap", severity: "info", refId: thread.id,
        message: `"${thread.title}" last appears ${scenesSinceLastBeat} scene(s) before the end of the draft; readers may need a reminder when it returns.`,
      });
    }
    return {
      threadId: thread.id,
      title: thread.title,
      status: thread.status,
      derivedState,
      beatCount: thread.beats.length,
      placedBeatCount: placed.length,
      plannedBeatCount: thread.beats.length - placed.length -
        thread.beats.filter(
          (b) => b.nodeId !== null && !draftIndex.has(b.nodeId)).length,
      placedNodeIds: placedInDraftOrder.map((b) => b.nodeId as string),
      danglingNodeIds,
      firstSceneIndex,
      lastSceneIndex,
      spanScenes: firstSceneIndex === null || lastSceneIndex === null
        ? null : lastSceneIndex - firstSceneIndex + 1,
      maxGapScenes,
      scenesSinceLastBeat,
      chapterIds,
      averageIntensity: intensities.length > 0
        ? round2(intensities.reduce((s, i) => s + i, 0) / intensities.length)
        : null,
      peakIntensity: intensities.length > 0 ? Math.max(...intensities) : null,
      issues,
    };
  });

  return {
    threads: reports,
    countsByStatus,
    openThreadIds: reports
      .filter((r) => r.derivedState === "open").map((r) => r.threadId),
    dormantThreadIds: reports
      .filter((r) => r.derivedState === "dormant-by-gap" ||
        r.status === "dormant")
      .map((r) => r.threadId),
    unresolvedThreadIds: reports
      .filter((r) => r.status !== "resolved" && r.status !== "abandoned")
      .map((r) => r.threadId),
    threadsByNode: ordered
      .filter((n) => byNode.has(n.id))
      .map((n) => ({ nodeId: n.id, threadIds: byNode.get(n.id) as string[] })),
    issues: reports.flatMap((r) => r.issues),
  };
}

/* ------------------------------------------------------------------ */
/* 4. Timeline events: standalone happenings on a writer day scale     */
/* ------------------------------------------------------------------ */

export type TimelineCertainty =
  | "confirmed" | "approximate" | "rumored" | "unknown";

export const TIMELINE_CERTAINTIES: readonly TimelineCertainty[] = [
  "confirmed", "approximate", "rumored", "unknown",
];

export interface TimelineEvent {
  id: string;
  title: string;
  /** Open vocabulary: battle/journey/birth/death/festival/… */
  kind: string;
  /** Writer's day scale; fractions are parts of a day (3.5 = midday
   *  on day 3). Negative days are backstory. One scale per book —
   *  mixing epoch days and story days is preserved, not reinterpreted. */
  startDay: number;
  /** Null = an instant on startDay. */
  endDay: number | null;
  startLabel?: string;
  endLabel?: string;
  summary: string;
  nodeIds: string[];
  entityIds: string[];
  certainty: TimelineCertainty;
  createdAt: number;
  updatedAt: number;
}

/** Sanitize one untrusted timeline event. Null = no usable id or no
 *  finite startDay. An end before the start is clamped to an instant
 *  at the start (analyzeTimelineEvents still flags hand-built events
 *  with inverted ranges). Never throws. */
export function sanitizeTimelineEvent(raw: unknown): TimelineEvent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanId(r.id);
  if (!id || typeof r.startDay !== "number" || !Number.isFinite(r.startDay)) {
    return null;
  }
  const startDay = round4(r.startDay);
  const endDay = typeof r.endDay === "number" && Number.isFinite(r.endDay)
    ? Math.max(startDay, round4(r.endDay)) : null;
  const startLabel = cleanText(r.startLabel, 80) || undefined;
  const endLabel = cleanText(r.endLabel, 80) || undefined;
  return {
    id,
    title: cleanText(r.title, 200) || "Event",
    kind: cleanText(r.kind, 40).toLowerCase() || "event",
    startDay,
    endDay,
    ...(startLabel ? { startLabel } : {}),
    ...(endLabel ? { endLabel } : {}),
    summary: typeof r.summary === "string" ? r.summary.slice(0, 4000) : "",
    nodeIds: cleanIdList(r.nodeIds, 200),
    entityIds: cleanIdList(r.entityIds, 100),
    certainty: TIMELINE_CERTAINTIES.includes(r.certainty as TimelineCertainty)
      ? (r.certainty as TimelineCertainty) : "confirmed",
    createdAt: cleanTs(r.createdAt),
    updatedAt: cleanTs(r.updatedAt),
  };
}

export function sanitizeTimelineEvents(
  raw: readonly unknown[],
): { events: TimelineEvent[]; dropped: number } {
  const events: TimelineEvent[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const event = sanitizeTimelineEvent(item);
    if (!event || seen.has(event.id)) { dropped += 1; continue; }
    seen.add(event.id);
    events.push(event);
  }
  return { events, dropped };
}

const eventEnd = (event: TimelineEvent): number =>
  event.endDay === null ? event.startDay : Math.max(event.endDay, event.startDay);

/** Duration in days; an instant event is 0. */
export const timelineEventDuration = (event: TimelineEvent): number =>
  round4(eventEnd(event) - event.startDay);

/** Chronological order: start, then end, then title, then id — fully
 *  deterministic even for same-day instants. */
export function sortTimelineEvents(
  events: readonly TimelineEvent[],
): TimelineEvent[] {
  return [...events].sort((a, b) =>
    a.startDay - b.startDay ||
    eventEnd(a) - eventEnd(b) ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id));
}

/** Events intersecting [fromDay, toDay]. With `startsWithin`, only
 *  events whose start falls in the range (a long event that began
 *  earlier is excluded). */
export function timelineEventsInRange(
  events: readonly TimelineEvent[],
  fromDay: number,
  toDay: number,
  options: { startsWithin?: boolean } = {},
): TimelineEvent[] {
  const from = Math.min(fromDay, toDay);
  const to = Math.max(fromDay, toDay);
  return sortTimelineEvents(events).filter((event) =>
    options.startsWithin
      ? event.startDay >= from && event.startDay <= to
      : event.startDay <= to && eventEnd(event) >= from);
}

export interface TimelineOverlap {
  aId: string;
  bId: string;
  /** Shared span in days (0 when they only touch at an instant). */
  overlapDays: number;
  sharedEntityIds: string[];
}

export interface TimelineReport {
  /** Events in chronological order. */
  events: TimelineEvent[];
  span: { startDay: number; endDay: number; days: number } | null;
  overlaps: TimelineOverlap[];
  overlapCount: number;
  /** Overlapping pairs sharing at least one entity — the same
   *  character in two places at once, descriptively. */
  entityOverlaps: TimelineOverlap[];
  entityOverlapCount: number;
  /** Uncovered stretches between merged event coverage. */
  gaps: {
    afterEventId: string;
    beforeEventId: string;
    startDay: number;
    endDay: number;
    days: number;
  }[];
  /** Greedy interval-partitioning lanes for a timeline view: events
   *  sharing a lane never overlap. Lane count = max concurrency. */
  lanes: { eventId: string; lane: number }[];
  laneCount: number;
  countsByKind: Record<string, number>;
  countsByCertainty: Record<TimelineCertainty, number>;
  /** Events linked to no scene (backstory/world events are fine). */
  unlinkedEventIds: string[];
  danglingNodeIds: string[];
  issues: NovelDepthIssue[];
}

/** Timeline evidence: span, overlaps, coverage gaps, display lanes,
 *  entity double-booking, dangling scene links. Overlap pairs are
 *  capped for display (`maxPairs`) with true counts alongside. */
export function analyzeTimelineEvents(
  events: readonly TimelineEvent[],
  options: {
    nodes?: readonly StoryNode[];
    /** Only report coverage gaps longer than this. Default 0 (any). */
    gapThresholdDays?: number;
    maxPairs?: number;
  } = {},
): TimelineReport {
  const sorted = sortTimelineEvents(events);
  const cap = options.maxPairs !== undefined &&
      Number.isFinite(options.maxPairs) && options.maxPairs >= 0
    ? Math.trunc(options.maxPairs) : 100;
  const gapThreshold = options.gapThresholdDays !== undefined &&
      Number.isFinite(options.gapThresholdDays) && options.gapThresholdDays > 0
    ? options.gapThresholdDays : 0;
  const issues: NovelDepthIssue[] = [];
  for (const event of sorted) {
    if (event.endDay !== null && event.endDay < event.startDay) {
      issues.push({
        code: "timeline-inverted-range", severity: "warn", refId: event.id,
        message: `"${event.title}" ends (day ${event.endDay}) before it starts (day ${event.startDay}); treated as an instant at its start.`,
      });
    }
  }

  const overlaps: TimelineOverlap[] = [];
  const entityOverlaps: TimelineOverlap[] = [];
  let overlapCount = 0;
  let entityOverlapCount = 0;
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (b.startDay > eventEnd(a)) break; // sorted by start
      const overlapDays = round4(
        Math.min(eventEnd(a), eventEnd(b)) - Math.max(a.startDay, b.startDay));
      if (overlapDays < 0) continue;
      overlapCount += 1;
      const sharedEntityIds = a.entityIds.filter(
        (id) => b.entityIds.includes(id));
      const pair: TimelineOverlap = {
        aId: a.id, bId: b.id, overlapDays, sharedEntityIds,
      };
      if (overlaps.length < cap) overlaps.push(pair);
      if (sharedEntityIds.length > 0) {
        entityOverlapCount += 1;
        if (entityOverlaps.length < cap) entityOverlaps.push(pair);
        issues.push({
          code: "timeline-entity-overlap", severity: "info", refId: a.id,
          message: `"${a.title}" and "${b.title}" overlap and share ${sharedEntityIds.join(", ")}; the same character in two places at once, unless the overlap is intended.`,
        });
      }
    }
  }

  const gaps: TimelineReport["gaps"] = [];
  let coverEnd = -Infinity;
  let coverEventId: string | null = null;
  for (const event of sorted) {
    if (coverEventId !== null && event.startDay > coverEnd) {
      const days = round4(event.startDay - coverEnd);
      if (days > gapThreshold) {
        gaps.push({
          afterEventId: coverEventId, beforeEventId: event.id,
          startDay: round4(coverEnd), endDay: event.startDay, days,
        });
      }
    }
    if (eventEnd(event) > coverEnd) {
      coverEnd = eventEnd(event);
      coverEventId = event.id;
    }
  }

  const laneEnds: number[] = [];
  const lanes = sorted.map((event) => {
    let lane = laneEnds.findIndex((end) => end < event.startDay);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(eventEnd(event));
    } else {
      laneEnds[lane] = eventEnd(event);
    }
    return { eventId: event.id, lane };
  });

  const countsByKind: Record<string, number> = {};
  const countsByCertainty: Record<TimelineCertainty, number> = {
    confirmed: 0, approximate: 0, rumored: 0, unknown: 0,
  };
  for (const event of sorted) {
    countsByKind[event.kind] = (countsByKind[event.kind] ?? 0) + 1;
    countsByCertainty[event.certainty] += 1;
  }
  const danglingNodeIds: string[] = [];
  if (options.nodes) {
    const nodeIds = new Set(options.nodes.map((n) => n.id));
    for (const event of sorted) {
      for (const nodeId of event.nodeIds) {
        if (!nodeIds.has(nodeId) && !danglingNodeIds.includes(nodeId)) {
          danglingNodeIds.push(nodeId);
          issues.push({
            code: "timeline-dangling-node", severity: "warn", refId: event.id,
            message: `"${event.title}" links missing node "${nodeId}".`,
          });
        }
      }
    }
  }
  const span = sorted.length === 0 ? null : {
    startDay: sorted[0].startDay,
    endDay: round4(Math.max(...sorted.map(eventEnd))),
    days: round4(Math.max(...sorted.map(eventEnd)) - sorted[0].startDay),
  };
  return {
    events: sorted,
    span,
    overlaps,
    overlapCount,
    entityOverlaps,
    entityOverlapCount,
    gaps,
    lanes,
    laneCount: laneEnds.length,
    countsByKind,
    countsByCertainty,
    unlinkedEventIds: sorted
      .filter((e) => e.nodeIds.length === 0).map((e) => e.id),
    danglingNodeIds,
    issues,
  };
}

/* ------------------------------------------------------------------ */
/* Combined report                                                     */
/* ------------------------------------------------------------------ */

export interface NovelDepthInput {
  nodes: readonly StoryNode[];
  wordsByNode?: WordsByNode;
  totalGoal?: number | null;
  povPlan?: readonly PovPlanEntry[];
  subplots?: readonly SubplotThread[];
  timelineEvents?: readonly TimelineEvent[];
  pace?: {
    todayDay: number;
    deadlineDay?: number | null;
    dailyPaceWords?: number | null;
    writingDaysPerWeek?: number;
  };
  dormantAfterScenes?: number;
}

export interface NovelDepthReport {
  goalPlan: ChapterSceneGoalPlan;
  reconciliation: GoalReconciliation;
  pace: WritingPacePlan | null;
  pov: PovBalanceReport;
  subplots: SubplotReport;
  timeline: TimelineReport;
  headline: {
    chapterCount: number;
    sceneCount: number;
    totalSceneWords: number;
    totalGoal: number;
    scenesMet: number;
    scenesWithGoals: number;
    unsetPovScenes: number;
    nextPovDueEntityId: string | null;
    openSubplots: number;
    dormantSubplots: number;
    unresolvedSubplots: number;
    timelineEventCount: number;
    timelineSpanDays: number | null;
    entityOverlapCount: number;
  };
  issues: NovelDepthIssue[];
}

/** One call for a novel-depth dashboard: goal plan + reconciliation,
 *  pacing (current words = total scene words, target = goal plan
 *  total), POV balance, subplot lifecycle, timeline evidence, with
 *  every section's issues merged. */
export function buildNovelDepthReport(
  input: NovelDepthInput,
): NovelDepthReport {
  const goalPlan = planChapterSceneGoals(input.nodes, {
    totalGoal: input.totalGoal,
  });
  const reconciliation = reconcileSceneGoals(input.nodes, {
    wordsByNode: input.wordsByNode,
  });
  const pov = trackPovBalance(input.nodes, {
    plan: input.povPlan, wordsByNode: input.wordsByNode,
  });
  const subplots = analyzeSubplotThreads(
    input.subplots ?? [], input.nodes,
    { dormantAfterScenes: input.dormantAfterScenes },
  );
  const timeline = analyzeTimelineEvents(input.timelineEvents ?? [], {
    nodes: input.nodes,
  });
  const pace = input.pace
    ? planWritingPace({
        currentWords: reconciliation.totalSceneWords,
        targetWords: goalPlan.totalGoal,
        todayDay: input.pace.todayDay,
        deadlineDay: input.pace.deadlineDay,
        dailyPaceWords: input.pace.dailyPaceWords,
        writingDaysPerWeek: input.pace.writingDaysPerWeek,
      })
    : null;
  return {
    goalPlan,
    reconciliation,
    pace,
    pov,
    subplots,
    timeline,
    headline: {
      chapterCount: goalPlan.chapters.length,
      sceneCount: pov.sceneCount,
      totalSceneWords: reconciliation.totalSceneWords,
      totalGoal: goalPlan.totalGoal,
      scenesMet: reconciliation.scenesMet,
      scenesWithGoals: reconciliation.scenesWithGoals,
      unsetPovScenes: pov.unsetSceneIds.length,
      nextPovDueEntityId: pov.nextPovDue?.entityId ?? null,
      openSubplots: subplots.openThreadIds.length,
      dormantSubplots: subplots.dormantThreadIds.length,
      unresolvedSubplots: subplots.unresolvedThreadIds.length,
      timelineEventCount: timeline.events.length,
      timelineSpanDays: timeline.span?.days ?? null,
      entityOverlapCount: timeline.entityOverlapCount,
    },
    issues: [
      ...goalPlan.issues, ...pov.issues,
      ...subplots.issues, ...timeline.issues,
    ],
  };
}
