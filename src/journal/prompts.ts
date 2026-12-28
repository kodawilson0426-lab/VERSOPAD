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

/** Deterministic prompt for a date key (YYYY-MM-DD): same all day. */
export function promptForDate(dateKey: string): ReflectionPrompt {
  // FNV-1a over the date string — stable across runs/devices, no state.
  let hash = 0x811c9dc5;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const index = (hash >>> 0) % REFLECTION_PROMPTS.length;
  return REFLECTION_PROMPTS[index];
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
