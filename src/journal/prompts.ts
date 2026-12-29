/*
 * Original reflection prompts for VersoPad journal (stream S5, M6).
 * Written for this app — no external prompt lists or assets.
 */

export type PromptCategory =
  | "today"
  | "gratitude"
  | "craft"
  | "hard-days"
  | "future"
  | "memory";

export interface ReflectionPrompt {
  id: string;
  category: PromptCategory;
  text: string;
}

export const REFLECTION_PROMPTS: readonly ReflectionPrompt[] = [
  // today
  { id: "today-1", category: "today", text: "What actually happened today, in order, without judging any of it?" },
  { id: "today-2", category: "today", text: "What is one small thing today that went better than you expected?" },
  { id: "today-3", category: "today", text: "Where did your attention keep going today, and what was pulling it there?" },
  { id: "today-4", category: "today", text: "What did you avoid today? What would the first two minutes of facing it look like?" },
  { id: "today-5", category: "today", text: "Describe today as weather. When did the sky change?" },
  { id: "today-6", category: "today", text: "What is still unfinished from today that you want tomorrow-you to know about?" },
  // gratitude
  { id: "gratitude-1", category: "gratitude", text: "Name three ordinary things that worked today and usually go unnoticed." },
  { id: "gratitude-2", category: "gratitude", text: "Who made your life slightly easier recently? What exactly did they do?" },
  { id: "gratitude-3", category: "gratitude", text: "What do you have now that a younger version of you was hoping for?" },
  { id: "gratitude-4", category: "gratitude", text: "Write a thank-you note you will never send. Say the real reason." },
  { id: "gratitude-5", category: "gratitude", text: "What part of your body carried you today without complaint?" },
  // craft
  { id: "craft-1", category: "craft", text: "What line, image, or sound has been stuck in your head? Write around it for ten minutes." },
  { id: "craft-2", category: "craft", text: "What are you trying to say in your current piece that you have not said plainly yet?" },
  { id: "craft-3", category: "craft", text: "Describe a place you know well using only sounds and smells." },
  { id: "craft-4", category: "craft", text: "Write the scene you keep skipping. It does not have to be good; it has to exist." },
  { id: "craft-5", category: "craft", text: "What did you make recently that surprised you? What made it work?" },
  { id: "craft-6", category: "craft", text: "Pick a word you overuse. Write a paragraph that earns the same feeling without it." },
  // hard-days
  { id: "hard-1", category: "hard-days", text: "What is heavy right now? Name it as plainly as you can, one sentence at a time." },
  { id: "hard-2", category: "hard-days", text: "What would you say to a friend carrying exactly what you are carrying?" },
  { id: "hard-3", category: "hard-days", text: "What is inside your control this week, and what honestly is not?" },
  { id: "hard-4", category: "hard-days", text: "When did you last get through something like this? What actually helped, even a little?" },
  { id: "hard-5", category: "hard-days", text: "What do you need more of right now: rest, company, quiet, movement, or help? What is the smallest dose?" },
  { id: "hard-6", category: "hard-days", text: "Write the unsent version. Nobody has to read this but you." },
  // future
  { id: "future-1", category: "future", text: "One year from now, what do you hope feels ordinary that feels hard today?" },
  { id: "future-2", category: "future", text: "What is a decision you keep postponing? What information would actually settle it?" },
  { id: "future-3", category: "future", text: "Describe a good ordinary day five years from now, hour by hour." },
  { id: "future-4", category: "future", text: "What skill would change the most for you if you practiced it twenty minutes a day?" },
  { id: "future-5", category: "future", text: "Write a letter to yourself to open on a hard day. What do you most need to hear?" },
  // memory
  { id: "memory-1", category: "memory", text: "What is a small moment from years ago that you still think about? Why that one?" },
  { id: "memory-2", category: "memory", text: "Describe a room from your childhood in as much detail as you can still see." },
  { id: "memory-3", category: "memory", text: "Who taught you something you still use every week? How did they teach it?" },
  { id: "memory-4", category: "memory", text: "What song takes you straight back somewhere? Write the somewhere." },
  { id: "memory-5", category: "memory", text: "What did you believe at fifteen that you no longer believe? What changed it?" },
  { id: "memory-6", category: "memory", text: "Tell the story of a scar, a keepsake, or an object you cannot throw away." },
];

export function promptsByCategory(
  category: PromptCategory,
): ReflectionPrompt[] {
  return REFLECTION_PROMPTS.filter((p) => p.category === category);
}

// ---------------------------------------------------------------------------
// rotation: a full cycle with no repeats, deterministic, stateless
// ---------------------------------------------------------------------------
//
// The old FNV-hash pick could repeat the same prompt on consecutive
// days and clump categories. Instead, time is divided into cycles of
// REFLECTION_PROMPTS.length days; each cycle is a seeded permutation
// of the whole list (shuffled within category, then round-robin
// across categories so no category clumps). A boundary repair then
// swaps any of the cycle's first REPEAT_FREE_WINDOW-1 prompts that
// appeared in the previous cycle's last REPEAT_FREE_WINDOW-1 days
// into the cycle's middle (the last segment is never touched, so
// the lookback is one step). Guarantees: every aligned cycle shows
// each prompt exactly once, and no prompt repeats within any
// REPEAT_FREE_WINDOW consecutive days, boundary included. Same on
// every device, no stored state, and nothing about the writer (no
// tags, no mood) feeds it.

const PROMPT_CATEGORIES: readonly PromptCategory[] = [
  "today",
  "gratitude",
  "craft",
  "hard-days",
  "future",
  "memory",
];

/** Days since 1970-01-01 for a YYYY-MM-DD key (UTC calendar math). */
function epochDay(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) throw new RangeError(`Invalid date key: ${dateKey}`);
  const [, y, m, d] = match.map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    throw new RangeError(`Invalid date key: ${dateKey}`);
  }
  return Math.round(ms / 86_400_000);
}

/** mulberry32: tiny deterministic PRNG, seeded per cycle. */
function cycleRng(cycle: number): () => number {
  let state = (Math.imul(cycle, 0x9e3779b1) ^ 0x811c9dc5) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The permutation for one cycle, before the boundary swap. Category
 * order and within-category order are seeded by the cycle; prompts
 * are then dealt round-robin across categories, so the same
 * category never appears twice in a row while another category
 * still has prompts left.
 */
function cyclePermutation(cycle: number): ReflectionPrompt[] {
  const rng = cycleRng(cycle);
  const queues = shuffled(PROMPT_CATEGORIES, rng).map((category) =>
    shuffled(promptsByCategory(category), rng),
  );
  const out: ReflectionPrompt[] = [];
  let remaining = REFLECTION_PROMPTS.length;
  while (remaining > 0) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next) {
        out.push(next);
        remaining--;
      }
    }
  }
  return out;
}

/** No prompt repeats within this many consecutive days. */
export const PROMPT_REPEAT_FREE_WINDOW = 12;

function cycleOrder(cycle: number): ReflectionPrompt[] {
  const order = cyclePermutation(cycle);
  const n = order.length;
  const k = PROMPT_REPEAT_FREE_WINDOW - 1; // 11 for the current list
  if (n < 3 * k) return order; // list too small for the repair geometry
  const prevTail = new Set(
    cyclePermutation(cycle - 1).slice(n - k).map((p) => p.id),
  );
  // Swap forbidden prompts out of the first k positions into the
  // middle segment [k, n-k). Feasible whenever 3k <= n: the middle
  // always holds at least as many allowed prompts as the head holds
  // forbidden ones. Partner choice avoids creating a same-category
  // adjacency in the head when an alternative exists.
  for (let i = 0; i < k; i++) {
    if (!prevTail.has(order[i].id)) continue;
    let partner = -1;
    for (let j = k; j < n - k; j++) {
      if (prevTail.has(order[j].id)) continue;
      if (partner === -1) partner = j;
      const prevCat = i > 0 ? order[i - 1].category : null;
      const nextCat = i + 1 < k ? order[i + 1].category : null;
      if (order[j].category !== prevCat && order[j].category !== nextCat) {
        partner = j;
        break;
      }
    }
    if (partner === -1) break; // cannot happen per the counting above
    [order[i], order[partner]] = [order[partner], order[i]];
  }
  return order;
}

/**
 * Deterministic prompt for a date key (YYYY-MM-DD): same all day,
 * never repeats within an aligned cycle, and never repeats within
 * any PROMPT_REPEAT_FREE_WINDOW consecutive days.
 */
export function promptForDate(dateKey: string): ReflectionPrompt {
  const day = epochDay(dateKey);
  const n = REFLECTION_PROMPTS.length;
  const cycle = Math.floor(day / n);
  const index = day - cycle * n;
  return cycleOrder(cycle)[index];
}

/**
 * The current cycle's prompts in order, starting at `dateKey`'s
 * prompt and wrapping within the cycle — every prompt exactly once.
 * Powers "another prompt": browsing it cannot repeat until the
 * whole list has been shown.
 */
export function promptCycleForDate(dateKey: string): ReflectionPrompt[] {
  const day = epochDay(dateKey);
  const n = REFLECTION_PROMPTS.length;
  const cycle = Math.floor(day / n);
  const index = day - cycle * n;
  const order = cycleOrder(cycle);
  return [...order.slice(index), ...order.slice(0, index)];
}

/**
 * Prompts for `count` consecutive days starting at `startDateKey`
 * (count clamped 0..366). The first PROMPT_REPEAT_FREE_WINDOW
 * entries are guaranteed distinct; an aligned full cycle contains
 * every prompt exactly once.
 */
export function promptRotation(
  startDateKey: string,
  count: number,
): ReflectionPrompt[] {
  const start = epochDay(startDateKey);
  const clamped = Number.isFinite(count)
    ? Math.min(366, Math.max(0, Math.trunc(count)))
    : 0;
  const n = REFLECTION_PROMPTS.length;
  const out: ReflectionPrompt[] = [];
  let cachedCycle: number | null = null;
  let cachedOrder: ReflectionPrompt[] = [];
  for (let i = 0; i < clamped; i++) {
    const day = start + i;
    const cycle = Math.floor(day / n);
    if (cycle !== cachedCycle) {
      cachedCycle = cycle;
      cachedOrder = cycleOrder(cycle);
    }
    out.push(cachedOrder[day - cycle * n]);
  }
  return out;
}

/** Random prompt; rng injectable for tests. */
export function randomPrompt(
  rng: () => number = Math.random,
): ReflectionPrompt {
  const index = Math.min(
    REFLECTION_PROMPTS.length - 1,
    Math.max(0, Math.floor(rng() * REFLECTION_PROMPTS.length)),
  );
  return REFLECTION_PROMPTS[index];
}
