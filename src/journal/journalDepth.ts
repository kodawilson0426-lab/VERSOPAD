/*
 * VersoPad journal depth (M13, lane 6) — pure functions, no I/O.
 *
 * Builds on src/journal/journal.ts (entries, date keys, streak math,
 * search, stats) without changing it. Two commitments from
 * docs/detailed/B-m12-m13.md §2.2 (M13-05/M13-06) shape this file:
 *
 * 1. Cumulative, no-guilt progress. Days written only ever add up.
 *    There is no chain to break, no loss framing, no "missed day"
 *    state anywhere in the returned copy. Runs of consecutive days
 *    are described as history ("longest run so far"), never as
 *    something currently at risk.
 * 2. Private means private. Analytics never read a private entry's
 *    plaintext (same guard as journalStats: isPrivateForAnalytics);
 *    locked entries are excluded from search and on-this-day, and
 *    the exclusion is counted and stated, never silent.
 *
 * Methods/prompts/templates are original text written for VersoPad.
 * Named practices from copyrighted programs are described at concept
 * level only, under our own names. No medical or therapy claims:
 * where research is mentioned it is stated at honest strength.
 */

import {
  addDays,
  collectTags,
  computeStreaks,
  dateKey,
  daysBetween,
  entryTags,
  isDateKey,
  isLockedEntry,
  isPrivateForAnalytics,
  searchEntries,
  todayKey,
  type JournalEntry,
  type SearchResult,
  type TagCount,
} from "./journal";

// ---------------------------------------------------------------------------
// methods, prompts, templates (original authored data)
// ---------------------------------------------------------------------------

export type JournalProgressRule = "entries" | "words" | "days" | "sessions";

export interface JournalMethodPrompt {
  id: string;
  text: string;
}

export interface JournalTemplateSection {
  heading: string;
  hint: string;
}

export interface JournalMethod {
  id: string;
  name: string;
  /** Where the practice comes from, in plain language. */
  tradition: string;
  summary: string;
  howItWorks: readonly string[];
  /** Suggested sitting length in minutes, when the method has one. */
  sessionMinutes?: { min: number; max: number };
  /** How progress is counted for this method (cumulative, always). */
  progressRule: JournalProgressRule;
  /** For the "words" rule: guide words per qualifying day. */
  wordGuidePerDay?: number;
  /** Honest evidence note. No clinical claims, ever. */
  evidenceNote: string;
  prompts: readonly JournalMethodPrompt[];
  template: readonly JournalTemplateSection[];
}

const p = (id: string, text: string): JournalMethodPrompt => ({ id, text });
const s = (heading: string, hint: string): JournalTemplateSection => ({ heading, hint });

export const JOURNAL_METHODS: readonly JournalMethod[] = [
  {
    id: "daily-log",
    name: "Daily log",
    tradition: "The plain diary tradition: a record of the day as lived.",
    summary: "What happened, in order, without needing it to mean anything yet.",
    howItWorks: [
      "Write the day down in the order it happened.",
      "Facts first; feelings can sit beside them, not replace them.",
      "Stop when the day is accounted for. Two honest lines count.",
    ],
    progressRule: "days",
    evidenceNote: "A record-keeping practice. Its value is the archive it builds, not a health claim.",
    prompts: [
      p("daily-1", "Walk through today from waking to now. What actually happened, in order?"),
      p("daily-2", "What took most of your time today, and what took most of your attention? Are they the same thing?"),
      p("daily-3", "What is one thing today that future-you will be glad is written down?"),
      p("daily-4", "Who did you talk to today, and what was actually said?"),
    ],
    template: [
      s("What happened", "The day in order, plainly."),
      s("Worth remembering", "One detail you do not want to lose."),
      s("Carrying into tomorrow", "Anything unfinished, named so it can rest."),
    ],
  },
  {
    id: "gratitude",
    name: "Gratitude notes",
    tradition: "A long devotional and reflective practice, also studied in modern psychology.",
    summary: "Name specific good things and where they came from. Specific beats grand.",
    howItWorks: [
      "Name three things, small is fine.",
      "For each, add one concrete detail: who, where, how it reached you.",
      "Ordinary things that worked count double — they are the ones that go unnoticed.",
    ],
    progressRule: "entries",
    evidenceNote:
      "Studies of gratitude journaling report modest average improvements in mood for some people; effects vary and it is not a treatment for anything.",
    prompts: [
      p("grat-1", "What worked today that usually goes unnoticed? Name the mechanism, not just the thing."),
      p("grat-2", "Who made your life slightly easier recently? What exactly did they do?"),
      p("grat-3", "What do you have now that a younger version of you was hoping for?"),
      p("grat-4", "What part of your body carried you today without complaint?"),
    ],
    template: [
      s("One", "A specific good thing, with its detail."),
      s("Two", "Another, from a different corner of the day."),
      s("Three", "The ordinary one you almost skipped."),
    ],
  },
  {
    id: "morning-free-writing",
    name: "Morning free-writing",
    tradition: "A concept-level practice: unedited stream writing first thing, before the day's demands arrive.",
    summary: "Write continuously without editing, judging, or rereading. The page is a drain, not a performance.",
    howItWorks: [
      "Write before messages, news, or work if you can.",
      "Keep the pen moving. If you stall, write that you are stalling.",
      "Do not reread or edit during the sitting. Nobody, including you, has to read it later.",
    ],
    sessionMinutes: { min: 10, max: 30 },
    progressRule: "words",
    wordGuidePerDay: 500,
    evidenceNote:
      "Writers report it clears mental clutter; that is testimony, not clinical evidence, and it is presented that way here.",
    prompts: [
      p("morn-1", "Start with whatever is loudest in your head this morning and follow it without steering."),
      p("morn-2", "Write the list of everything pulling at you, then keep writing past the list."),
      p("morn-3", "What did you dream, half-remember, or wake up mid-thought about? Chase it in writing."),
    ],
    template: [
      s("Stream", "Unedited. Keep moving; spelling and sense can catch up later, or never."),
    ],
  },
  {
    id: "expressive-writing",
    name: "Expressive writing",
    tradition: "A structured writing protocol studied in psychology since the 1980s.",
    summary: "Fifteen to twenty minutes writing about something that carries weight, exploring thoughts and feelings around it.",
    howItWorks: [
      "Pick one experience that still has charge. One topic per sitting.",
      "Write continuously for 15–20 minutes about your deepest thoughts and feelings on it.",
      "The studied protocol repeats this on several days. Stopping early is always allowed.",
    ],
    sessionMinutes: { min: 15, max: 20 },
    progressRule: "sessions",
    evidenceNote:
      "Research on this protocol finds small average benefits for some people on some measures, with wide variation. It is not therapy, not a substitute for care, and writing about hard things can feel worse before it feels like anything else.",
    prompts: [
      p("expr-1", "What experience keeps returning uninvited? Write what you felt then and what you feel now, side by side."),
      p("expr-2", "What part of this story have you never said out loud? Start there."),
      p("expr-3", "How has this experience touched the rest of your life — work, people, how you see yourself?"),
    ],
    template: [
      s("The experience", "What happened, as you understand it now."),
      s("Thoughts and feelings", "The inside of it, without tidying."),
      s("Where it sits now", "What it touches today."),
    ],
  },
  {
    id: "bullet-rapid-log",
    name: "Bullet rapid log",
    tradition: "A concept-level rapid-logging practice: short lines, symbols, no prose required.",
    summary: "One line per item. Tasks, events, and notes each get a mark, so a day fits on a page and scans in seconds.",
    howItWorks: [
      "One short line per item; keep each under a breath.",
      "Mark tasks, events, and notes differently — pick marks you will remember.",
      "Unfinished tasks get carried forward deliberately, or dropped deliberately. Both are fine.",
    ],
    progressRule: "days",
    evidenceNote: "An organization practice. It makes no health claims; it makes lists.",
    prompts: [
      p("bullet-1", "Empty your head onto the page as one-line items. Sort later, or never."),
      p("bullet-2", "What are the three lines that would make today feel handled?"),
      p("bullet-3", "What keeps getting carried forward? Write why, in one line."),
    ],
    template: [
      s("Today", "One line per item, marked by kind."),
      s("Carried forward", "What moves to tomorrow on purpose."),
      s("Dropped", "What you are letting go of on purpose."),
    ],
  },
  {
    id: "dream-log",
    name: "Dream log",
    tradition: "Dream recording as practiced by writers, artists, and the simply curious.",
    summary: "Catch the dream before it evaporates: images first, interpretation later or never.",
    howItWorks: [
      "Write immediately on waking, present tense, fragments welcome.",
      "Record images, places, people, and the feeling — in that order.",
      "Interpretation is optional and separate. The record is the point.",
    ],
    progressRule: "entries",
    evidenceNote: "A memory and creative practice. No claim is made here about what dreams mean.",
    prompts: [
      p("dream-1", "What is the strongest image still with you? Describe it before explaining it."),
      p("dream-2", "Where were you in the dream, and what were the rules of that place?"),
      p("dream-3", "What feeling did you wake up carrying? When did it start in the dream?"),
    ],
    template: [
      s("The dream", "Present tense, fragments fine."),
      s("Images that stay", "The details that will not fade."),
      s("Feeling on waking", "One or two sentences."),
      s("Story seed (optional)", "Anything here a story could steal."),
    ],
  },
  {
    id: "devotional",
    name: "Prayer / devotional",
    tradition: "Devotional journaling across many faith traditions, in the writer's own frame.",
    summary: "A written conversation: gratitude, requests, confession, listening — shaped by your own tradition, not this app's.",
    howItWorks: [
      "Use the forms of your own practice; this template is only a starting shape.",
      "Write as address, not report, if that is your custom.",
      "Leave space for silence: a short entry is a complete entry.",
    ],
    progressRule: "days",
    evidenceNote: "A spiritual practice. This app takes no position on it and makes no claims for it.",
    prompts: [
      p("devo-1", "What are you bringing to this conversation today, honestly, without the polished version?"),
      p("devo-2", "Where did you notice grace, help, or mercy recently — however you name it?"),
      p("devo-3", "What are you being asked to release, forgive, or begin?"),
    ],
    template: [
      s("Gratitude", "What you are thankful for, specifically."),
      s("Bringing", "Requests, worries, confession — as your tradition shapes it."),
      s("Listening", "What comes back in the quiet, or the quiet itself."),
    ],
  },
  {
    id: "travel-log",
    name: "Travel log",
    tradition: "The travel journal: part record, part letter to your future self.",
    summary: "Places, people, food, wrong turns. Details fade fast; the log keeps the trip twice.",
    howItWorks: [
      "Write the same day, even briefly — travel memory rewrites itself overnight.",
      "Record sensory detail and names; itineraries are recoverable, impressions are not.",
      "Note what surprised you. Surprise is the souvenir that does not fit in a bag.",
    ],
    progressRule: "entries",
    evidenceNote: "A record-keeping and memory practice.",
    prompts: [
      p("travel-1", "What did this place smell, sound, and taste like today?"),
      p("travel-2", "Who did you meet, and what did they teach you about this place?"),
      p("travel-3", "What went wrong today, and what did the wrong turn show you?"),
      p("travel-4", "What would you tell a friend to do here that no guidebook mentions?"),
    ],
    template: [
      s("Where", "Place, weather, how you got here."),
      s("What happened", "The day's route and its detours."),
      s("Senses", "Sounds, smells, tastes, textures."),
      s("People", "Names and what they said."),
    ],
  },
  {
    id: "workout-log",
    name: "Workout / health log",
    tradition: "Training logs kept by athletes and patients alike: numbers plus notes.",
    summary: "What you did, how it felt, what to adjust. Your numbers, your words — the app infers nothing.",
    howItWorks: [
      "Record the work: exercises, sets, distance, duration — whatever your practice tracks.",
      "Add one line on how it felt. Future-you plans from feelings as much as numbers.",
      "Rest days are entries too, if you want them to be.",
    ],
    progressRule: "sessions",
    evidenceNote:
      "A self-record practice. Nothing here diagnoses, prescribes, or interprets your health; numbers are only what you entered.",
    prompts: [
      p("work-1", "What did you do today, and how did your body answer?"),
      p("work-2", "What felt stronger or easier than last time? What felt harder?"),
      p("work-3", "What is one small adjustment for next time?"),
    ],
    template: [
      s("Session", "The work, in your own units."),
      s("How it felt", "Energy, soreness, mood — one or two lines."),
      s("Next time", "One adjustment, or none."),
    ],
  },
  {
    id: "commonplace",
    name: "Commonplace book",
    tradition: "Centuries of readers keeping copied passages, observations, and ideas under headings.",
    summary: "Collect what strikes you — lines, facts, questions — with a note on why it struck you. The note is the value.",
    howItWorks: [
      "Copy or summarize the find, with its source as you know it.",
      "Add why it caught you, in your own words, however briefly.",
      "Headings or tags turn a pile into a tool you can search later.",
    ],
    progressRule: "entries",
    evidenceNote: "A reading and thinking practice with a long history.",
    prompts: [
      p("common-1", "What line, fact, or idea stopped you recently? Record it and why it stopped you."),
      p("common-2", "What question are you collecting evidence about? Add today's find."),
      p("common-3", "What did you read that you disagreed with in an interesting way?"),
    ],
    template: [
      s("The find", "Passage, fact, or idea, with its source."),
      s("Why it caught me", "Your words, not the author's."),
      s("Connects to", "Other entries, projects, or questions it touches."),
    ],
  },
  {
    id: "stoic-review",
    name: "Morning / evening review",
    tradition: "Stoic self-examination, from public-domain roots: prepare in the morning, review at night.",
    summary: "Morning: what today may bring and how you mean to meet it. Evening: what you did, without flinching or flattering.",
    howItWorks: [
      "Morning, briefly: the day ahead, likely friction, the person you intend to be in it.",
      "Evening, briefly: where you acted well, where you did not, what to adjust.",
      "Keep it factual. The review is a mirror, not a verdict.",
    ],
    progressRule: "days",
    evidenceNote: "A philosophical practice with ancient roots; presented as practice, not treatment.",
    prompts: [
      p("stoic-1", "Morning: what might today throw at you, and how do you mean to meet it?"),
      p("stoic-2", "Evening: where did you act as the person you intend to be? Where did you not?"),
      p("stoic-3", "What was outside your control today that you treated as if it were inside it?"),
      p("stoic-4", "What would enough look like today — not perfect, enough?"),
    ],
    template: [
      s("Morning intention", "The day ahead and how you mean to meet it."),
      s("Evening review", "What happened, plainly."),
      s("Adjust", "One thing to carry forward differently."),
    ],
  },
  {
    id: "grief-reflection",
    name: "Grief reflection",
    tradition: "Writing through loss, as people have done in letters and journals for centuries.",
    summary: "A place to remember, to say unsaid things, and to record how grief changes shape. No schedule, no stages imposed.",
    howItWorks: [
      "Write when you want to; there is no cadence to keep here.",
      "Memories, letters, ordinary days — all of it belongs.",
      "Stop whenever you need to. An unfinished entry is a complete entry.",
    ],
    progressRule: "entries",
    evidenceNote:
      "A reflective practice, offered without clinical claims. This is not therapy and does not replace support from people or professionals.",
    prompts: [
      p("grief-1", "What memory of them surfaced today? Write it in full detail while it is close."),
      p("grief-2", "What would you tell them about your life right now, if you could send one letter?"),
      p("grief-3", "What ordinary moment recently made the absence loud? What made it quieter?"),
      p("grief-4", "What did they teach you that you used this week without noticing?"),
    ],
    template: [
      s("Remembering", "A memory, a story, a detail."),
      s("Today", "How the loss sat in an ordinary day."),
      s("Unsaid", "Anything that needs a page, whether or not it is ever read."),
    ],
  },
  {
    id: "songwriting-journal",
    name: "Songwriting journal",
    tradition: "The working notebook of songwriters: hooks, lines, titles, and overheard gold.",
    summary: "Capture hooks and lines the moment they arrive, with the feeling attached, so a later session can find them alive.",
    howItWorks: [
      "One idea per entry, titled by its hook if it has one.",
      "Note the melody or rhythm in words if you cannot record it: tempo, contour, where the breath falls.",
      "Tag by mood or theme; future sessions search by need, not by date.",
    ],
    progressRule: "entries",
    evidenceNote: "A craft practice. Its evidence is the songs it feeds.",
    prompts: [
      p("song-1", "What line or title arrived today? Write it down with the scene it belongs to."),
      p("song-2", "What did you overhear that sounds like a lyric already?"),
      p("song-3", "What feeling needs a song right now? Describe the sound before the words."),
      p("song-4", "Take a line you already have: what is the next line it is asking for?"),
    ],
    template: [
      s("Hook / line", "The fragment itself."),
      s("Sound", "Melody, rhythm, tempo, voice — in words."),
      s("Scene", "Who is singing, to whom, where."),
      s("Tags", "Mood and theme, for later searching."),
    ],
  },
  {
    id: "unsent-letter",
    name: "Unsent letter",
    tradition: "The letter written to be written, not sent — a staple of journals and therapeutic writing alike.",
    summary: "Say the whole thing to the person, on paper, where it can do its work without doing damage.",
    howItWorks: [
      "Address it to them. Write the unedited version first.",
      "Decide about sending later, separately, if ever. The writing is the point.",
      "A second, shorter letter — what you actually want them to know — is a different exercise.",
    ],
    progressRule: "entries",
    evidenceNote: "A reflective practice; no clinical claims are made for it here.",
    prompts: [
      p("letter-1", "Dear —, here is what I have not said. Start there and do not stop to be fair."),
      p("letter-2", "Write to a younger version of yourself at a specific moment. What do they need to hear?"),
      p("letter-3", "Write the thank-you, apology, or goodbye that has no good moment in real life."),
    ],
    template: [
      s("Dear …", "The unedited version."),
      s("What I actually want known", "Optional, shorter, later."),
    ],
  },
];

export function journalMethodById(id: string): JournalMethod | null {
  return JOURNAL_METHODS.find((m) => m.id === id) ?? null;
}

export function listJournalMethods(): JournalMethod[] {
  return [...JOURNAL_METHODS];
}

/**
 * Scaffold text for a new entry in a method's shape. The writer edits
 * freely; headings are plain text so the entry stays portable.
 */
export function templateTextForMethod(methodId: string): string | null {
  const method = journalMethodById(methodId);
  if (!method) return null;
  return method.template.map((sec) => `${sec.heading}\n`).join("\n");
}

// ---------------------------------------------------------------------------
// cumulative, no-guilt progress
// ---------------------------------------------------------------------------

/** Cumulative day milestones. Reaching one is permanent; nothing resets. */
export const CUMULATIVE_MILESTONES: readonly number[] = [
  1, 3, 7, 14, 30, 50, 75, 100, 150, 200, 300, 365, 500, 750, 1000,
];

export interface SeasonProgress {
  /** e.g. "2026-winter" (season starting Dec 2026) */
  key: string;
  label: string;
  daysWritten: number;
  entries: number;
}

export interface CumulativeProgress {
  /** Distinct days with at least one entry, up to today. Only grows. */
  totalDaysWritten: number;
  totalEntries: number;
  /** Entries dated after today (backdating/future-dating is allowed). */
  futureEntries: number;
  daysThisMonth: number;
  daysThisYear: number;
  /** Most recent seasons first, only seasons with writing. */
  seasons: SeasonProgress[];
  /** Longest run of consecutive writing days so far — history, not a chain at risk. */
  longestRunDays: number;
  /** Run ending today or yesterday, described neutrally. */
  recentRunDays: number;
  lastWrittenDate: string | null;
  /** Highest cumulative milestone reached, or null before day one. */
  milestoneReached: number | null;
  /** Next cumulative milestone ahead, or null past the last one. */
  nextMilestone: number | null;
  /** Honest one-line summary. No loss framing, ever. */
  message: string;
}

const SEASON_NAMES = ["winter", "spring", "summer", "autumn"] as const;

/** Meteorological season of a date key; Dec belongs to the winter starting that year. */
export function seasonOf(key: string): { key: string; label: string } {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  // Dec/Jan/Feb winter, Mar-May spring, Jun-Aug summer, Sep-Nov autumn.
  const seasonIndex = month === 12 || month <= 2 ? 0 : month <= 5 ? 1 : month <= 8 ? 2 : 3;
  const startYear = month <= 2 ? year - 1 : year;
  const name = SEASON_NAMES[seasonIndex];
  return {
    key: `${startYear}-${name}`,
    label: `${name[0].toUpperCase()}${name.slice(1)} ${startYear}`,
  };
}

export function cumulativeProgress(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): CumulativeProgress {
  const today = options.today ?? todayKey(options.timeZone);
  const streaks = computeStreaks(entries, { today, timeZone: options.timeZone });

  const days = new Set<string>();
  let futureEntries = 0;
  let totalEntries = 0;
  const seasonMap = new Map<string, SeasonProgress & { seasonDays: Set<string> }>();
  for (const entry of entries) {
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key > today) {
      futureEntries++;
      continue;
    }
    totalEntries++;
    days.add(key);
    const season = seasonOf(key);
    let bucket = seasonMap.get(season.key);
    if (!bucket) {
      bucket = { ...season, daysWritten: 0, entries: 0, seasonDays: new Set() };
      seasonMap.set(season.key, bucket);
    }
    bucket.entries++;
    bucket.seasonDays.add(key);
  }
  const seasons = [...seasonMap.values()]
    .map(({ seasonDays, ...rest }) => ({ ...rest, daysWritten: seasonDays.size }))
    .sort((a, b) => (a.key < b.key ? 1 : -1));

  const totalDaysWritten = days.size;
  const daysThisMonth = [...days].filter((d) => d.slice(0, 7) === today.slice(0, 7)).length;
  const daysThisYear = [...days].filter((d) => d.slice(0, 4) === today.slice(0, 4)).length;

  let milestoneReached: number | null = null;
  let nextMilestone: number | null = null;
  for (const m of CUMULATIVE_MILESTONES) {
    if (totalDaysWritten >= m) milestoneReached = m;
    else {
      nextMilestone = m;
      break;
    }
  }

  const message =
    totalDaysWritten === 0
      ? "No writing days yet. The first entry starts the count, whenever it comes."
      : `${totalDaysWritten} writing day${totalDaysWritten === 1 ? "" : "s"} so far, across ${seasons.length} season${seasons.length === 1 ? "" : "s"}. Every day written stays counted.`;

  return {
    totalDaysWritten,
    totalEntries,
    futureEntries,
    daysThisMonth,
    daysThisYear,
    seasons,
    longestRunDays: streaks.longest,
    recentRunDays: streaks.current,
    lastWrittenDate: streaks.lastEntryDate,
    milestoneReached,
    nextMilestone,
    message,
  };
}

// ---------------------------------------------------------------------------
// per-method progress (rule depends on the method, counting is cumulative)
// ---------------------------------------------------------------------------

export interface MethodProgress {
  method: JournalMethod;
  rule: JournalProgressRule;
  /** Qualifying days under the method's rule, cumulative. */
  qualifyingDays: number;
  /** Total entries considered (up to today). */
  entries: number;
  /** For the words rule: guide used, and days meeting it. */
  wordGuidePerDay: number | null;
  /** Private entries whose words were not read (words rule only). */
  privateEntriesWordExcluded: number;
  message: string;
}

function countWords(bodyText: string | undefined): number {
  if (!bodyText) return 0;
  return bodyText.split(/\s+/).filter(Boolean).length;
}

/**
 * Progress under one method's own rule (M13-06): gratitude counts
 * entries/days, morning free-writing counts days reaching a word
 * guide, expressive writing and workout logs count sessions. All
 * cumulative; a quiet week changes nothing already counted. Private
 * entries contribute existence (a day, a session) but their words
 * are never read, so they cannot meet a word guide here — the count
 * of word-excluded private entries is stated.
 */
export function progressForMethod(
  entries: readonly JournalEntry[],
  methodId: string,
  options: { today?: string; timeZone?: string; wordGuidePerDay?: number } = {},
): MethodProgress | null {
  const method = journalMethodById(methodId);
  if (!method) return null;
  const today = options.today ?? todayKey(options.timeZone);
  const guide =
    method.progressRule === "words"
      ? Math.max(1, Math.trunc(options.wordGuidePerDay ?? method.wordGuidePerDay ?? 500))
      : null;

  const past = entries.filter((e) => dateKey(e.createdAt, options.timeZone) <= today);
  const days = new Set(past.map((e) => dateKey(e.createdAt, options.timeZone)));
  let qualifyingDays = days.size;
  let privateEntriesWordExcluded = 0;

  if (method.progressRule === "words" && guide !== null) {
    const wordsByDay = new Map<string, number>();
    for (const entry of past) {
      const key = dateKey(entry.createdAt, options.timeZone);
      if (isPrivateForAnalytics(entry)) {
        privateEntriesWordExcluded++;
        continue;
      }
      wordsByDay.set(key, (wordsByDay.get(key) ?? 0) + countWords(entry.bodyText));
    }
    qualifyingDays = [...wordsByDay.values()].filter((w) => w >= guide).length;
  }

  const unit =
    method.progressRule === "words"
      ? `day${qualifyingDays === 1 ? "" : "s"} reaching the ${guide}-word guide`
      : method.progressRule === "sessions"
        ? `session${past.length === 1 ? "" : "s"} across ${days.size} day${days.size === 1 ? "" : "s"}`
        : `writing day${qualifyingDays === 1 ? "" : "s"}`;
  const count = method.progressRule === "sessions" ? past.length : qualifyingDays;
  const message =
    past.length === 0
      ? `${method.name}: nothing logged yet. The count starts with the first entry and only grows.`
      : `${method.name}: ${count} ${unit} so far. Days already written stay counted, whatever this week looks like.`;

  return {
    method,
    rule: method.progressRule,
    qualifyingDays,
    entries: past.length,
    wordGuidePerDay: guide,
    privateEntriesWordExcluded,
    message,
  };
}

// ---------------------------------------------------------------------------
// depth stats (private-safe)
// ---------------------------------------------------------------------------

export interface JournalDepthStats {
  totalEntries: number;
  /** Entries whose words were read (non-private). */
  countedEntries: number;
  /** Private/locked entries: existence counted, words never read. */
  privateEntriesExcluded: number;
  totalWords: number;
  averageWordsPerCountedEntry: number;
  longestEntryWords: number;
  /** Writing days in the last 30 / 90 calendar days including today. */
  writingDaysLast30: number;
  writingDaysLast90: number;
  /** Entry counts by weekday, index 0 = Sunday. Existence only. */
  entriesByWeekday: number[];
  /** Entry counts by local hour bucket. Existence only. */
  entriesByTimeOfDay: { night: number; morning: number; afternoon: number; evening: number };
  /** Last 12 months incl. current, oldest first: { month: "YYYY-MM", entries, days }. */
  months: Array<{ month: string; entries: number; days: number }>;
  topTags: TagCount[];
  label: string;
}

function localHour(timestamp: number, timeZone?: string): number {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hourCycle: "h23",
  })
    .formatToParts(new Date(timestamp))
    .find((p) => p.type === "hour");
  return Number(part?.value ?? "0") % 24;
}

export function journalDepthStats(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): JournalDepthStats {
  const today = options.today ?? todayKey(options.timeZone);
  const past = entries.filter((e) => dateKey(e.createdAt, options.timeZone) <= today);

  let countedEntries = 0;
  let privateEntriesExcluded = 0;
  let totalWords = 0;
  let longestEntryWords = 0;
  const entriesByWeekday = [0, 0, 0, 0, 0, 0, 0];
  const entriesByTimeOfDay = { night: 0, morning: 0, afternoon: 0, evening: 0 };
  const days = new Set<string>();
  const monthMap = new Map<string, { entries: number; days: Set<string> }>();

  for (const entry of past) {
    const key = dateKey(entry.createdAt, options.timeZone);
    days.add(key);
    const [y, m, d] = key.split("-").map(Number);
    entriesByWeekday[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]++;
    const hour = localHour(entry.createdAt, options.timeZone);
    if (hour < 5) entriesByTimeOfDay.night++;
    else if (hour < 12) entriesByTimeOfDay.morning++;
    else if (hour < 18) entriesByTimeOfDay.afternoon++;
    else entriesByTimeOfDay.evening++;

    const monthKey = key.slice(0, 7);
    let bucket = monthMap.get(monthKey);
    if (!bucket) {
      bucket = { entries: 0, days: new Set() };
      monthMap.set(monthKey, bucket);
    }
    bucket.entries++;
    bucket.days.add(key);

    if (isPrivateForAnalytics(entry)) {
      privateEntriesExcluded++;
    } else {
      countedEntries++;
      const words = countWords(entry.bodyText);
      totalWords += words;
      if (words > longestEntryWords) longestEntryWords = words;
    }
  }

  const months: JournalDepthStats["months"] = [];
  const [ty, tm] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  for (let back = 11; back >= 0; back--) {
    const dt = new Date(Date.UTC(ty, tm - 1 - back, 1));
    const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = monthMap.get(monthKey);
    months.push({ month: monthKey, entries: bucket?.entries ?? 0, days: bucket?.days.size ?? 0 });
  }

  const start30 = addDays(today, -29);
  const start90 = addDays(today, -89);
  const writingDaysLast30 = [...days].filter((d) => d >= start30).length;
  const writingDaysLast90 = [...days].filter((d) => d >= start90).length;

  return {
    totalEntries: past.length,
    countedEntries,
    privateEntriesExcluded,
    totalWords,
    averageWordsPerCountedEntry: countedEntries > 0 ? Math.round(totalWords / countedEntries) : 0,
    longestEntryWords,
    writingDaysLast30,
    writingDaysLast90,
    entriesByWeekday,
    entriesByTimeOfDay,
    months,
    // Tags of private entries are content too — never aggregated here.
    topTags: collectTags(past.filter((e) => !isPrivateForAnalytics(e))).slice(0, 12),
    label:
      privateEntriesExcluded > 0
        ? `Word counts cover non-private entries only; ${privateEntriesExcluded} private ${privateEntriesExcluded === 1 ? "entry is" : "entries are"} counted as written days, but their words are never read.`
        : "Word counts cover all entries in this view; no private entries among them.",
  };
}

// ---------------------------------------------------------------------------
// calendar heatmap data (cumulative framing: intensity = presence)
// ---------------------------------------------------------------------------

export interface HeatmapDay {
  dateKey: string;
  entries: number;
  /** Words in non-private entries that day; private words never read. */
  words: number;
  privateEntries: number;
  /** 0 = no entry, 1 = present, 2 = fuller day, 3 = fullest. */
  intensity: 0 | 1 | 2 | 3;
  isToday: boolean;
}

/**
 * Day cells for the last `weeks` weeks ending today (default 26,
 * clamped 1..53), oldest first. Intensity describes how much writing
 * a day holds; empty days are simply empty — no chain, no break.
 */
export function calendarHeatmap(
  entries: readonly JournalEntry[],
  options: { weeks?: number; today?: string; timeZone?: string } = {},
): HeatmapDay[] {
  const today = options.today ?? todayKey(options.timeZone);
  const rawWeeks = options.weeks ?? 26;
  const weeks = Number.isFinite(rawWeeks) ? Math.min(53, Math.max(1, Math.trunc(rawWeeks))) : 26;
  const totalDays = weeks * 7;
  const start = addDays(today, -(totalDays - 1));

  const byDay = new Map<string, { entries: number; words: number; privateEntries: number }>();
  for (const entry of entries) {
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key < start || key > today) continue;
    let bucket = byDay.get(key);
    if (!bucket) {
      bucket = { entries: 0, words: 0, privateEntries: 0 };
      byDay.set(key, bucket);
    }
    bucket.entries++;
    if (isPrivateForAnalytics(entry)) bucket.privateEntries++;
    else bucket.words += countWords(entry.bodyText);
  }

  const out: HeatmapDay[] = [];
  for (let i = 0; i < totalDays; i++) {
    const key = addDays(start, i);
    const bucket = byDay.get(key) ?? { entries: 0, words: 0, privateEntries: 0 };
    const intensity: HeatmapDay["intensity"] =
      bucket.entries === 0 ? 0
      : bucket.entries >= 3 || bucket.words >= 750 ? 3
      : bucket.entries >= 2 || bucket.words >= 300 ? 2
      : 1;
    out.push({ dateKey: key, ...bucket, intensity, isToday: key === today });
  }
  return out;
}

// ---------------------------------------------------------------------------
// on this day (past years; private/locked never surfaced)
// ---------------------------------------------------------------------------

export interface OnThisDay {
  /** Same month-day in earlier years, newest first. */
  entries: Array<{ entry: JournalEntry; yearsAgo: number; dateKey: string }>;
  /** Private/locked matches withheld from the card, stated honestly. */
  withheldPrivate: number;
  message: string;
}

export function onThisDay(
  entries: readonly JournalEntry[],
  options: { today?: string; timeZone?: string } = {},
): OnThisDay {
  const today = options.today ?? todayKey(options.timeZone);
  const monthDay = today.slice(5);
  const thisYear = Number(today.slice(0, 4));
  const found: OnThisDay["entries"] = [];
  let withheldPrivate = 0;
  for (const entry of entries) {
    const key = dateKey(entry.createdAt, options.timeZone);
    if (key.slice(5) !== monthDay) continue;
    const yearsAgo = thisYear - Number(key.slice(0, 4));
    if (yearsAgo <= 0) continue;
    if (isPrivateForAnalytics(entry)) {
      withheldPrivate++;
      continue;
    }
    found.push({ entry, yearsAgo, dateKey: key });
  }
  found.sort((a, b) => b.entry.createdAt - a.entry.createdAt);
  const message =
    found.length === 0
      ? "Nothing from this date in earlier years yet. The archive is still growing."
      : `${found.length} ${found.length === 1 ? "entry" : "entries"} from this date in earlier years.${withheldPrivate > 0 ? ` ${withheldPrivate} private ${withheldPrivate === 1 ? "entry is" : "entries are"} not shown.` : ""}`;
  return { entries: found, withheldPrivate, message };
}

// ---------------------------------------------------------------------------
// filtered search (locked exclusion stated, never silent)
// ---------------------------------------------------------------------------

export interface JournalSearchFilters {
  /** Inclusive date-key bounds on the entry day. */
  from?: string;
  to?: string;
  /** Entry must carry all of these tags (normalized). */
  tags?: readonly string[];
  timeZone?: string;
}

export interface JournalSearchOutcome {
  results: SearchResult[];
  /** Locked entries that were not searched. Stated, never silent. */
  lockedNotSearched: number;
  message: string;
}

/**
 * Full-text search (existing token-AND engine) plus date/tag filters.
 * An empty query with filters returns the filtered stream, newest
 * first. Locked entries are never searched and their count is
 * reported so the UI can say so (M13-07).
 */
export function searchJournalDepth(
  entries: readonly JournalEntry[],
  query: string,
  filters: JournalSearchFilters = {},
): JournalSearchOutcome {
  const lockedNotSearched = entries.filter((e) => isLockedEntry(e)).length;
  const from = filters.from && isDateKey(filters.from) ? filters.from : null;
  const to = filters.to && isDateKey(filters.to) ? filters.to : null;
  const wantedTags = (filters.tags ?? [])
    .map((t) => t.trim().replace(/^#+/, "").toLowerCase().replace(/\s+/g, "-"))
    .filter(Boolean);

  const passes = (entry: JournalEntry): boolean => {
    if (isLockedEntry(entry)) return false;
    if (from || to) {
      const key = dateKey(entry.createdAt, filters.timeZone);
      if (from && key < from) return false;
      if (to && key > to) return false;
    }
    if (wantedTags.length > 0) {
      const tags = entryTags(entry);
      if (!wantedTags.every((t) => tags.includes(t))) return false;
    }
    return true;
  };

  let results: SearchResult[];
  if (query.trim() === "") {
    results = entries
      .filter(passes)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((entry) => ({ entry, score: 0, snippet: "" }));
  } else {
    results = searchEntries(entries, query).filter((r) => passes(r.entry));
  }

  const parts: string[] = [
    results.length === 0
      ? "No entries match."
      : `${results.length} ${results.length === 1 ? "entry" : "entries"} match.`,
  ];
  if (lockedNotSearched > 0) {
    parts.push(
      `${lockedNotSearched} locked ${lockedNotSearched === 1 ? "entry was" : "entries were"} not searched.`,
    );
  }
  if (from && to && daysBetween(from, to) < 0) {
    parts.push("The date range starts after it ends, so nothing can fall inside it.");
  }
  return { results, lockedNotSearched, message: parts.join(" ") };
}
