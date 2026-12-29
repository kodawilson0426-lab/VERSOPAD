/*
 * Original journal prompts for VersoPad (stream S5, M6; mode engine
 * wave 9, lane 7). Written for this app — no external prompt lists
 * or assets.
 *
 * Two banks share one rotation core:
 * - REFLECTION_PROMPTS, grouped by topic category (the original
 *   prompt-of-the-day), and
 * - JOURNAL_MODE_PROMPTS, grouped by writing mode — what kind of
 *   sitting the writer wants (morning, two minutes, a letter, …),
 *   not what the entry is about.
 *
 * No streak guilt, by construction: rotation is a pure function of
 * the date, so a quiet stretch creates no backlog, nothing to catch
 * up on, and no chain to break. Skipping a prompt changes nothing;
 * the next day simply offers its own prompt. Copy in this file is
 * held to that rule by tests/journal-prompts.test.ts, which scans
 * every exported string for loss/guilt framing.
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

/**
 * mulberry32: tiny deterministic PRNG, seeded per cycle. `salt`
 * separates independent banks (reflection vs. each mode) so their
 * rotations do not march in step; salt 0 is the original reflection
 * seed, unchanged.
 */
function cycleRng(cycle: number, salt = 0): () => number {
  let state = (Math.imul(cycle, 0x9e3779b1) ^ 0x811c9dc5 ^ salt) >>> 0;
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
 * The permutation for one cycle, before the boundary swap. Group
 * order and within-group order are seeded by the cycle; prompts are
 * then dealt round-robin across groups, so the same group never
 * appears twice in a row while another group still has prompts
 * left. A single-group bank (one writing mode) is a plain seeded
 * shuffle.
 */
function cyclePermutationFor<T extends { id: string }>(
  groups: readonly (readonly T[])[],
  cycle: number,
  salt: number,
): T[] {
  const rng = cycleRng(cycle, salt);
  const queues = shuffled(groups, rng).map((group) => shuffled(group, rng));
  const total = groups.reduce((sum, group) => sum + group.length, 0);
  const out: T[] = [];
  let remaining = total;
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

/** No reflection prompt repeats within this many consecutive days. */
export const PROMPT_REPEAT_FREE_WINDOW = 12;

/**
 * One cycle's order with the boundary repair: prompts shown in the
 * previous cycle's last k days are swapped out of this cycle's
 * first k positions into its middle segment [k, n-k), so no prompt
 * repeats within any k+1 consecutive days, boundary included. The
 * last segment is never touched, so the lookback stays one step.
 * Feasible whenever 3k <= n (the middle always holds at least as
 * many allowed prompts as the head holds forbidden ones), so k is
 * capped at floor(n/3) for small banks. Partner choice avoids
 * creating a same-group adjacency in the head when an alternative
 * exists.
 */
function cycleOrderFor<T extends { id: string }>(
  groups: readonly (readonly T[])[],
  cycle: number,
  salt: number,
  window: number,
  groupOf: (item: T) => string,
): T[] {
  const order = cyclePermutationFor(groups, cycle, salt);
  const n = order.length;
  const k = Math.min(window - 1, Math.floor(n / 3));
  if (k < 1) return order; // bank too small for the repair geometry
  const prevTail = new Set(
    cyclePermutationFor(groups, cycle - 1, salt)
      .slice(n - k)
      .map((item) => item.id),
  );
  for (let i = 0; i < k; i++) {
    if (!prevTail.has(order[i].id)) continue;
    let partner = -1;
    for (let j = k; j < n - k; j++) {
      if (prevTail.has(order[j].id)) continue;
      if (partner === -1) partner = j;
      const prevGroup = i > 0 ? groupOf(order[i - 1]) : null;
      const nextGroup = i + 1 < k ? groupOf(order[i + 1]) : null;
      if (groupOf(order[j]) !== prevGroup && groupOf(order[j]) !== nextGroup) {
        partner = j;
        break;
      }
    }
    if (partner === -1) break; // cannot happen per the counting above
    [order[i], order[partner]] = [order[partner], order[i]];
  }
  return order;
}

function cycleOrder(cycle: number): ReflectionPrompt[] {
  return cycleOrderFor(
    PROMPT_CATEGORIES.map((category) => promptsByCategory(category)),
    cycle,
    0,
    PROMPT_REPEAT_FREE_WINDOW,
    (prompt) => prompt.category,
  );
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

// ---------------------------------------------------------------------------
// mode prompts (wave 9, lane 7): original bank by writing mode
// ---------------------------------------------------------------------------
//
// A mode is the kind of sitting the writer wants — morning, two
// minutes, a letter — not the topic of the entry. Each mode carries
// its own bank and its own date rotation (same core as above, salted
// per mode), so switching modes never replays another mode's order.
//
// No streak guilt, by construction:
// - Rotation is a pure function of the date. A quiet stretch creates
//   no backlog: the prompt for a day depends only on that day, never
//   on whether earlier prompts were used, skipped, or seen.
// - Browsing ("another prompt") walks the cycle without repeats and
//   simply starts a fresh round when the bank is exhausted — there
//   is no score, no chain, and nothing resets.
// - Return/skip copy below welcomes the writer back at any gap
//   length without loss framing. The test suite scans every string
//   exported here for guilt language.

export type JournalPromptMode =
  | "morning"
  | "evening"
  | "two-minute"
  | "deep-dive"
  | "hard-moment"
  | "creative-spark"
  | "letter"
  | "look-back";

export type JournalPromptDepth = "light" | "medium" | "deep";

export interface JournalPromptModeInfo {
  id: JournalPromptMode;
  label: string;
  /** What this sitting is for, in plain, pressure-free language. */
  blurb: string;
  depth: JournalPromptDepth;
  /** A comfortable sitting length; shorter is always complete. */
  minutes: { min: number; max: number };
}

export const JOURNAL_PROMPT_MODES: readonly JournalPromptModeInfo[] =
  Object.freeze([
    Object.freeze({
      id: "morning",
      label: "Morning set-up",
      blurb:
        "Set the day down in words before it starts moving. A few lines is a complete sitting.",
      depth: "light",
      minutes: Object.freeze({ min: 3, max: 8 }),
    }),
    Object.freeze({
      id: "evening",
      label: "Evening close",
      blurb:
        "Close the day gently: what happened, what it meant, and what can rest until another day.",
      depth: "light",
      minutes: Object.freeze({ min: 3, max: 10 }),
    }),
    Object.freeze({
      id: "two-minute",
      label: "Two minutes",
      blurb:
        "For days with almost no room in them. Twenty honest words count as writing.",
      depth: "light",
      minutes: Object.freeze({ min: 2, max: 5 }),
    }),
    Object.freeze({
      id: "deep-dive",
      label: "Deep dive",
      blurb:
        "A longer sitting for the questions underneath the week. Take it at your own pace; stopping early is fine.",
      depth: "deep",
      minutes: Object.freeze({ min: 15, max: 30 }),
    }),
    Object.freeze({
      id: "hard-moment",
      label: "Hard moment",
      blurb:
        "For heavy hours. Plain words, small steady things, and no fixing required.",
      depth: "medium",
      minutes: Object.freeze({ min: 5, max: 15 }),
    }),
    Object.freeze({
      id: "creative-spark",
      label: "Creative spark",
      blurb:
        "Loose, playful prompts for making something new. Wrong turns are welcome here.",
      depth: "medium",
      minutes: Object.freeze({ min: 8, max: 20 }),
    }),
    Object.freeze({
      id: "letter",
      label: "Letter",
      blurb:
        "Write to someone: past you, future you, a place, a person. Sending is always a separate choice.",
      depth: "medium",
      minutes: Object.freeze({ min: 10, max: 20 }),
    }),
    Object.freeze({
      id: "look-back",
      label: "Look back",
      blurb:
        "Revisit earlier seasons and see what has shifted. Memory gets to be partial; write what remains.",
      depth: "medium",
      minutes: Object.freeze({ min: 8, max: 20 }),
    }),
  ] as JournalPromptModeInfo[]);

export interface JournalModePrompt {
  id: string;
  mode: JournalPromptMode;
  text: string;
  /** An optional first line to copy and continue, for blank-page days. */
  starter: string;
}

const mp = (
  mode: JournalPromptMode,
  n: number,
  text: string,
  starter: string,
): JournalModePrompt =>
  Object.freeze({ id: `mode-${mode}-${n}`, mode, text, starter });

export const JOURNAL_MODE_PROMPTS: readonly JournalModePrompt[] =
  Object.freeze([
    // morning
    mp("morning", 1, "What would make today feel well-used by tonight, in one plain sentence?", "Today would feel well-used if…"),
    mp("morning", 2, "What is already on today's plate, and which piece gets your first real attention?", "First, I am giving my attention to…"),
    mp("morning", 3, "How does your body feel this morning, and what is it asking for today?", "This morning my body is asking for…"),
    mp("morning", 4, "What is one thing you can make easier for yourself before noon?", "Before noon, I can make things easier by…"),
    mp("morning", 5, "Who might cross your path today, and how do you want to meet them?", "When I see them today, I want to…"),
    mp("morning", 6, "What noise can wait until tomorrow without costing you anything?", "That can wait. Today I am keeping room for…"),
    mp("morning", 7, "If today had a title by tonight, what would you like it to be?", "Tonight I would like today to be called…"),
    mp("morning", 8, "What is the smallest first step toward the thing you keep circling?", "The smallest first step is…"),
    // evening
    mp("evening", 1, "What moment from today deserves a second look before it fades?", "The moment I keep returning to is…"),
    mp("evening", 2, "What did today teach you that yesterday-you did not know?", "Today taught me…"),
    mp("evening", 3, "Where did your energy actually go today, and was it well spent?", "My energy went to…"),
    mp("evening", 4, "What conversation is still echoing, and what part of it is yours to carry?", "The words still echoing are…"),
    mp("evening", 5, "What can be set down now and picked up fresh another day?", "I am setting down…"),
    mp("evening", 6, "What surprised you today, even slightly?", "I did not expect…"),
    mp("evening", 7, "What did you handle better than you would have a year ago?", "A year ago I might have…; today I…"),
    mp("evening", 8, "Describe today in three honest words, then say why each one earned its place.", "Three words for today: …"),
    // two-minute
    mp("two-minute", 1, "Right now, in one breath: what is true?", "Right now, the truest thing is…"),
    mp("two-minute", 2, "Name five things you can see and one thing you can hear.", "I can see… and I can hear…"),
    mp("two-minute", 3, "What is taking up the most room in your head at this exact moment?", "Taking up the most room is…"),
    mp("two-minute", 4, "Finish this sentence three different ways: I need…", "I need… / I need… / I need…"),
    mp("two-minute", 5, "What is one kind thing you can do in the next hour, for anyone including you?", "In the next hour I could…"),
    mp("two-minute", 6, "What does this room, street, or seat feel like from the inside?", "From where I sit, it feels like…"),
    mp("two-minute", 7, "Write the headline of your current mood like a weather report.", "Today's inner weather: …"),
    mp("two-minute", 8, "What would you say if you only had twenty words? Say them.", "Twenty words, honestly: …"),
    // deep-dive
    mp("deep-dive", 1, "What question have you been answering with your life instead of your words?", "The question underneath is…"),
    mp("deep-dive", 2, "Where do your stated values and your actual calendar disagree?", "I say I value…, and my time goes to…"),
    mp("deep-dive", 3, "What are you protecting by staying exactly as you are?", "Staying the same protects me from…"),
    mp("deep-dive", 4, "Tell the story of a turning point twice: once as it felt then, once as it looks now.", "Then, it felt like… Now it looks like…"),
    mp("deep-dive", 5, "What do you know now that you keep acting as if you do not?", "I know…, and I still…"),
    mp("deep-dive", 6, "Whose voice do you hear when you judge yourself, and where did it learn to talk like that?", "The voice sounds like…"),
    mp("deep-dive", 7, "What would change if you believed your time was genuinely yours?", "If my time were mine, I would…"),
    mp("deep-dive", 8, "What part of your life is asking for a decision rather than more information?", "The decision waiting is…"),
    // hard-moment
    mp("hard-moment", 1, "What is the plainest name for what this feels like right now?", "Plainly, this feels like…"),
    mp("hard-moment", 2, "What is one thing that is still steady, however small?", "Still steady: …"),
    mp("hard-moment", 3, "What would rest look like in the next hour, in concrete terms?", "Rest, concretely, would be…"),
    mp("hard-moment", 4, "Write what you wish someone would say to you, in their kindest voice.", "What I need to hear is…"),
    mp("hard-moment", 5, "What part of this is yours to carry, and what part belongs to circumstance?", "Mine to carry: … Not mine: …"),
    mp("hard-moment", 6, "When has a day like this loosened its grip before? What was happening then?", "Last time it loosened when…"),
    mp("hard-moment", 7, "What can wait until you have slept, eaten, or stepped outside?", "That can wait until I have…"),
    mp("hard-moment", 8, "Give this hour one gentle job, and let the rest of the day be unwritten.", "This hour's one job is…"),
    // creative-spark
    mp("creative-spark", 1, "Steal a detail from today — a sound, a face, a sign — and build a scene around it.", "The detail I am stealing is…"),
    mp("creative-spark", 2, "Write the opening line of a piece you are not ready to write yet.", "It would begin: …"),
    mp("creative-spark", 3, "Take an ordinary object near you and give it a secret history.", "Nobody knows that this once…"),
    mp("creative-spark", 4, "What if the thing you are making could talk back? What is it asking for?", "It is asking me for…"),
    mp("creative-spark", 5, "Describe a place that does not exist using only true details from places that do.", "It has the feel of… and the light of…"),
    mp("creative-spark", 6, "Pick a word you love the sound of and write until it earns a meaning.", "The word is…, and it means…"),
    mp("creative-spark", 7, "Write a scene where two people want opposite things and both are right.", "One wants… The other wants…"),
    mp("creative-spark", 8, "What is the strangest true thing you know? Follow it for a page.", "The strangest true thing I know is…"),
    // letter
    mp("letter", 1, "Write to yourself one year from today. What do you hope they remember about now?", "Dear me, a year from now…"),
    mp("letter", 2, "Write the thank-you that never got said, with the exact moment it is for.", "I never said it, but when you…"),
    mp("letter", 3, "Write to a place that shaped you, as if it could read.", "Dear place, you taught me…"),
    mp("letter", 4, "Write to the version of you who is having a rough week next month.", "For the rough week, remember…"),
    mp("letter", 5, "Write an apology draft you may never send. Aim for honest, not perfect.", "I have been thinking about…"),
    mp("letter", 6, "Write to someone you admire from a distance. Say what their work made possible.", "Your work made it possible for me to…"),
    mp("letter", 7, "Write to your younger self at the age you keep thinking about.", "Back then, you did not know yet that…"),
    mp("letter", 8, "Write a goodbye to a chapter that has quietly ended.", "Goodbye to that chapter; what I am keeping is…"),
    // look-back
    mp("look-back", 1, "Open a memory from this same season in another year. What has changed around it?", "This time of year, back then…"),
    mp("look-back", 2, "What did you used to worry about that rarely crosses your mind now?", "I used to worry about…"),
    mp("look-back", 3, "Which friendship, place, or habit has quietly carried you for years?", "Quietly carrying me: …"),
    mp("look-back", 4, "What is a photograph you wish existed? Describe it as if it does.", "In the photograph, …"),
    mp("look-back", 5, "What did a past version of you get right that you want to keep?", "Past me got this right: …"),
    mp("look-back", 6, "Tell the story of how you got one of your skills, from the clumsy beginning.", "It started clumsily when…"),
    mp("look-back", 7, "What ordinary day from years ago would you relive exactly as it was?", "The day I would relive is…"),
    mp("look-back", 8, "What have you outgrown that once felt like part of your name?", "I have outgrown…"),
  ]);

const MODE_INFO_BY_ID = new Map<JournalPromptMode, JournalPromptModeInfo>(
  JOURNAL_PROMPT_MODES.map((info) => [info.id, info]),
);

const MODE_PROMPT_BY_ID = new Map<string, JournalModePrompt>(
  JOURNAL_MODE_PROMPTS.map((prompt) => [prompt.id, prompt]),
);

/** Type guard for untrusted mode values (stored settings, links). */
export function isJournalPromptMode(
  value: unknown,
): value is JournalPromptMode {
  return typeof value === "string" && MODE_INFO_BY_ID.has(value as JournalPromptMode);
}

export function journalPromptModeInfo(
  mode: JournalPromptMode,
): JournalPromptModeInfo {
  const info = MODE_INFO_BY_ID.get(mode);
  if (!info) throw new RangeError(`Unknown journal prompt mode: ${mode}`);
  return info;
}

/** The mode's bank, in authored order. Returns a fresh array. */
export function promptsByMode(mode: JournalPromptMode): JournalModePrompt[] {
  journalPromptModeInfo(mode); // validates
  return JOURNAL_MODE_PROMPTS.filter((prompt) => prompt.mode === mode);
}

export function modePromptById(id: string): JournalModePrompt | undefined {
  return MODE_PROMPT_BY_ID.get(id);
}

/** Modes whose shortest comfortable sitting fits the time available. */
export function promptModesWithin(
  minutesAvailable: number,
): JournalPromptModeInfo[] {
  if (!Number.isFinite(minutesAvailable) || minutesAvailable < 0) {
    throw new RangeError(`Invalid minutes available: ${minutesAvailable}`);
  }
  return JOURNAL_PROMPT_MODES.filter(
    (info) => info.minutes.min <= minutesAvailable,
  );
}

/**
 * A gentle default mode for the time of day (and, when given, the
 * time available). A suggestion only — every mode stays one tap
 * away, and a short sitting is never a lesser one.
 */
export function suggestPromptMode(
  hour: number,
  minutesAvailable?: number,
): JournalPromptMode {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new RangeError(`Invalid hour: ${hour}`);
  }
  if (minutesAvailable !== undefined) {
    if (!Number.isFinite(minutesAvailable) || minutesAvailable < 0) {
      throw new RangeError(`Invalid minutes available: ${minutesAvailable}`);
    }
    if (minutesAvailable <= 5) return "two-minute";
  }
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 18 || hour < 5) return "evening";
  return "creative-spark";
}

// --- mode rotation ---------------------------------------------------------

/**
 * No mode prompt repeats within this many consecutive days. Each
 * mode's bank holds eight prompts, so an aligned eight-day cycle
 * shows every prompt once and the boundary repair keeps any three
 * consecutive days distinct.
 */
export const MODE_PROMPT_REPEAT_FREE_WINDOW = 3;

/** FNV-1a hash of the mode id: the rotation salt for that mode. */
function modeSalt(mode: JournalPromptMode): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < mode.length; i++) {
    hash ^= mode.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function modeCycleOrder(
  mode: JournalPromptMode,
  cycle: number,
): JournalModePrompt[] {
  return cycleOrderFor(
    [promptsByMode(mode)],
    cycle,
    modeSalt(mode),
    MODE_PROMPT_REPEAT_FREE_WINDOW,
    (prompt) => prompt.mode,
  );
}

/**
 * Deterministic prompt for a mode and date key (YYYY-MM-DD): same
 * all day, on every device, with no stored state. It depends only
 * on the mode and the date — never on writing history — so time
 * away creates no backlog and skipping changes nothing.
 */
export function modePromptForDate(
  mode: JournalPromptMode,
  dateKey: string,
): JournalModePrompt {
  const bank = promptsByMode(mode);
  const day = epochDay(dateKey);
  const n = bank.length;
  const cycle = Math.floor(day / n);
  return modeCycleOrder(mode, cycle)[day - cycle * n];
}

/**
 * The current cycle's prompts for a mode, starting at `dateKey`'s
 * prompt and wrapping within the cycle — every prompt exactly once.
 * Powers "another prompt" browsing.
 */
export function modePromptCycle(
  mode: JournalPromptMode,
  dateKey: string,
): JournalModePrompt[] {
  const bank = promptsByMode(mode);
  const day = epochDay(dateKey);
  const n = bank.length;
  const cycle = Math.floor(day / n);
  const index = day - cycle * n;
  const order = modeCycleOrder(mode, cycle);
  return [...order.slice(index), ...order.slice(0, index)];
}

export interface AnotherModePrompt {
  prompt: JournalModePrompt;
  /**
   * True when every prompt in the mode had already been shown and
   * browsing starts a fresh round. A fresh round is a beginning,
   * not a reset: nothing is lost and no score changes.
   */
  freshRound: boolean;
}

/**
 * The next prompt to show when browsing a mode: the first prompt in
 * today's cycle order that is not in `shownIds`. Unknown ids are
 * ignored. When the whole bank has been shown, browsing wraps to
 * the start of the cycle with `freshRound: true`.
 */
export function anotherModePrompt(
  mode: JournalPromptMode,
  dateKey: string,
  shownIds: Iterable<string>,
): AnotherModePrompt {
  const shown = new Set(shownIds);
  const cycle = modePromptCycle(mode, dateKey);
  const next = cycle.find((prompt) => !shown.has(prompt.id));
  if (next) return { prompt: next, freshRound: false };
  return { prompt: cycle[0], freshRound: true };
}

/**
 * Mode prompts for `count` consecutive days starting at
 * `startDateKey` (count clamped 0..366). The first
 * MODE_PROMPT_REPEAT_FREE_WINDOW entries are guaranteed distinct;
 * an aligned full cycle contains every prompt in the mode once.
 */
export function modePromptRotation(
  mode: JournalPromptMode,
  startDateKey: string,
  count: number,
): JournalModePrompt[] {
  const bank = promptsByMode(mode);
  const start = epochDay(startDateKey);
  const clamped = Number.isFinite(count)
    ? Math.min(366, Math.max(0, Math.trunc(count)))
    : 0;
  const n = bank.length;
  const out: JournalModePrompt[] = [];
  let cachedCycle: number | null = null;
  let cachedOrder: JournalModePrompt[] = [];
  for (let i = 0; i < clamped; i++) {
    const day = start + i;
    const cycle = Math.floor(day / n);
    if (cycle !== cachedCycle) {
      cachedCycle = cycle;
      cachedOrder = modeCycleOrder(mode, cycle);
    }
    out.push(cachedOrder[day - cycle * n]);
  }
  return out;
}

/**
 * Random prompt from a mode; rng injectable for tests. Ids in
 * `excludeIds` are avoided while any other prompt remains; if the
 * whole bank is excluded the full bank is used, so this never
 * fails and never punishes a long browsing session.
 */
export function randomModePrompt(
  mode: JournalPromptMode,
  rng: () => number = Math.random,
  excludeIds: Iterable<string> = [],
): JournalModePrompt {
  const bank = promptsByMode(mode);
  const excluded = new Set(excludeIds);
  const pool = bank.filter((prompt) => !excluded.has(prompt.id));
  const choices = pool.length > 0 ? pool : bank;
  const index = Math.min(
    choices.length - 1,
    Math.max(0, Math.floor(rng() * choices.length)),
  );
  return choices[index];
}

/**
 * Token-AND search over mode prompt text, starters, and mode
 * labels. An empty query matches nothing (the bank is browsed by
 * mode, not dumped whole).
 */
export function searchModePrompts(
  query: string,
  mode?: JournalPromptMode,
): JournalModePrompt[] {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter((token) => token.length > 0);
  if (tokens.length === 0) return [];
  const bank = mode ? promptsByMode(mode) : JOURNAL_MODE_PROMPTS;
  return bank.filter((prompt) => {
    const haystack =
      `${prompt.text} ${prompt.starter} ${journalPromptModeInfo(prompt.mode).label}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

// --- no-guilt copy -----------------------------------------------------------

/** Shown wherever a prompt can be skipped. Skipping is always fine. */
export const PROMPT_SKIP_COPY =
  "Skipping is always fine. This prompt will not wait for you or pile up — another day brings another prompt, and this one may come around again in its own time.";

export interface PromptReturnCopy {
  headline: string;
  body: string;
}

/**
 * Welcome copy for a writer returning after `daysSinceLastWrite`
 * days (null when they have never written). Every gap length gets
 * the same warmth: earlier entries stay theirs, nothing piled up,
 * and today offers a fresh prompt. There is deliberately no branch
 * that mentions a run, a chain, or anything lost.
 */
export function promptReturnCopy(
  daysSinceLastWrite: number | null,
): PromptReturnCopy {
  if (daysSinceLastWrite === null) {
    return {
      headline: "A first page, whenever you are ready",
      body: "Pick a mode that fits the sitting you have. A few honest lines is a complete entry, and you can stop whenever it feels done.",
    };
  }
  if (!Number.isFinite(daysSinceLastWrite)) {
    throw new RangeError(
      `Invalid days since last write: ${daysSinceLastWrite}`,
    );
  }
  // Clock skew can make this slightly negative; treat it as today.
  const days = Math.max(0, Math.trunc(daysSinceLastWrite));
  if (days === 0) {
    return {
      headline: "Back again today",
      body: "Another sitting, another few lines. Pick up anywhere — there is no order to keep.",
    };
  }
  if (days === 1) {
    return {
      headline: "Good to see you",
      body: "Yesterday's page is yours to keep, and today's is blank in the best way. Start wherever you like.",
    };
  }
  if (days < 7) {
    return {
      headline: "Welcome back",
      body: "A few days away changes nothing here. Your earlier entries are right where you left them, and today gets its own prompt.",
    };
  }
  if (days < 30) {
    return {
      headline: "Welcome back",
      body: "It has been a little while, and that is fine. Nothing piled up while you were away; today simply offers a fresh prompt.",
    };
  }
  return {
    headline: "Welcome back",
    body: "However long it has been, the journal kept your place without keeping score. Start with whatever today brings.",
  };
}
