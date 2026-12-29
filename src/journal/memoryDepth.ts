/*
 * VersoPad memory depth (wave 17, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the writer's remembering entries over
 * time: how many entries the writer marked as memory writing, on
 * how many days, which remembered moments ("anchors"), eras,
 * people, and places the writer named in tags and how those names
 * recur, how far back the writer dated the remembered time (their
 * own `memory-when` year or their own age-then mark), which memory
 * prompts were used, and — on entries already marked — how the
 * writing is worded: sensory word-list hits, uncertainty and
 * certainty phrases, and then/now framing phrases.
 *
 * Descriptive only, by design:
 * - An entry is a memory entry here ONLY when the writer marked
 *   it: a `memory: true` field, writer-named anchors
 *   (`memoryOf` field or `memory:` / `memory-of:` tags), a bare
 *   `memory` / `remembering` tag, or a memory prompt id. Titles
 *   and body text are never scanned to decide this — an entry
 *   full of "I remember when" but no mark reads as unmarked, and
 *   an explicit `memory: false` field overrides every other mark.
 *   Era, person, and place tags enrich a marked entry; on their
 *   own they do not mark one, because they fit plenty of writing
 *   that is not remembering. Anchors, eras, people, and places
 *   are the writer's own tag words, normalized only for case and
 *   spacing; they are never inferred, merged, or reworded, so
 *   "mom" and "mother" stay two names until the writer says
 *   otherwise.
 * - There is NO memory score, accuracy rating, vividness grade,
 *   or quality ranking anywhere in this file, and nothing here
 *   can tell whether a remembered detail is right. Uncertainty
 *   phrases ("maybe", "I think", "not sure") and certainty
 *   phrases ("I remember", "clearly", "never forget") are counted
 *   as wording only: hedging can be the honest move and plain
 *   certainty proves nothing, so neither count says anything
 *   about how well the writer remembers. Sensory counts are hits
 *   against small authored English word lists, stated as such —
 *   they undercount other languages and metaphorical uses slip
 *   through both ways. More entries, longer entries, or more
 *   named anchors are counts, not verdicts.
 * - The remembered time is only what the writer stated: a
 *   `memory-when` year/month/date or a `memory-age` age-then.
 *   Distance is a calendar-year difference between that year and
 *   the entry's year, labelled as such, never an exact elapsed
 *   time. Age and year are never combined to derive a birth
 *   year or anything else about the writer. A remembered date
 *   after the entry's own day is counted and set aside, not
 *   silently used.
 * - No streaks and no schedule: days add up and stay counted,
 *   quiet stretches subtract nothing, and an anchor named again
 *   after a long gap is counted as a return — the writer coming
 *   back to the same remembered moment — never as something that
 *   lapsed.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its marks, tags, names, and text are never read, so it cannot
 *   be counted as a memory entry here; every exclusion is counted
 *   and stated in the returned label, never silent.
 * - Sample sizes are stated everywhere, and observations are
 *   gated so a handful of entries is described as a handful of
 *   entries, not dressed up as a pattern.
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
import { JOURNAL_MODE_PROMPTS, REFLECTION_PROMPTS } from "./prompts";

export const MEMORY_DEPTH_DISCLAIMER =
  "These patterns only count entries you marked as memory writing — how many, on which days, " +
  "the anchors, eras, people, and places you named, the remembered year or age you stated, " +
  "and wording counts (sensory word-list hits, uncertainty and certainty phrases, then/now framing). " +
  "They do not score memory, accuracy, or quality, and cannot tell whether a remembered detail is right.";

export const MEMORY_DEPTH_DEFAULT_MAX_PROFILES = 200;
export const MEMORY_DEPTH_DEFAULT_MAX_LABELS = 24;
const MAX_PERIODS = 366;
const MAX_ANCHOR_PAIRS = 12;
/** Quiet days before an anchor's reappearance counts as a return. */
export const MEMORY_DEPTH_DEFAULT_ANCHOR_RETURN_QUIET_DAYS = 90;

// ---------------------------------------------------------------------------
// the memory prompt bank (derived, never hand-copied)
// ---------------------------------------------------------------------------

/**
 * Prompt ids that mark an entry as memory writing: the reflection
 * prompt bank's memory category plus the look-back mode prompts.
 * There is no authored "memory method" — grief, travel, and dream
 * methods touch remembering, but they are their own practices, and
 * only the writer's own memory mark can also count them here.
 */
export const MEMORY_PROMPT_IDS: readonly string[] = Object.freeze([
  ...new Set([
    ...REFLECTION_PROMPTS.filter((prompt) => prompt.category === "memory").map(
      (prompt) => prompt.id,
    ),
    ...JOURNAL_MODE_PROMPTS.filter((prompt) => prompt.mode === "look-back").map(
      (prompt) => prompt.id,
    ),
  ]),
]);

const MEMORY_PROMPT_ID_SET = new Set(MEMORY_PROMPT_IDS);

/** True when `promptId` is one of the authored memory prompts. */
export function isMemoryPromptId(promptId: string): boolean {
  return MEMORY_PROMPT_ID_SET.has(promptId);
}

// ---------------------------------------------------------------------------
// input contract: writer-applied memory marks
// ---------------------------------------------------------------------------

/**
 * An entry as memory depth reads it. Every memory signal is
 * writer-applied: the `memory` / `memoryOf` / `memoryEra` /
 * `memoryPeople` / `memoryPlaces` / `memoryWhen` / `memoryAge` /
 * `promptId` fields, or tags (`memory`, `memory:<anchor>`,
 * `memory-of:<anchor>`, `era:<label>`, `person:<label>`,
 * `place:<label>`, `memory-when:<yyyy[-mm[-dd]]>`,
 * `memory-age:<years>`, `method:<id>`, `prompt:<id>`). `methodId`,
 * `mood`, and `energy` ride along from the depth-2 contract. Body
 * text is counted for wording only on entries the writer already
 * marked; it never creates a mark.
 */
export interface MemoryEntry extends JournalDepth2Entry {
  /** Explicit writer mark. `false` overrides every other mark. */
  memory?: boolean;
  /** Writer-named anchors: the remembered moment(s), in their words. */
  memoryOf?: string | readonly string[];
  /** Writer-named era(s) the memory belongs to ("childhood", "2019"). */
  memoryEra?: string | readonly string[];
  /** Writer-named people in the memory. Enriches; does not mark. */
  memoryPeople?: string | readonly string[];
  /** Writer-named places in the memory. Enriches; does not mark. */
  memoryPlaces?: string | readonly string[];
  /** Writer-stated remembered time: "2016", "2016-07", or "2016-07-04". */
  memoryWhen?: string;
  /** Writer-stated age at the remembered time, whole years 0–130. */
  memoryAge?: number;
  promptId?: string;
}

export type MemoryMarkSource = "field" | "anchor" | "tag" | "prompt";

/** A writer-stated remembered time, at the precision they gave. */
export interface MemoryWhen {
  /** As normalized: "2016", "2016-07", or "2016-07-04". */
  value: string;
  year: number;
  month: number | null;
  day: number | null;
  precision: "year" | "month" | "day";
}

export interface MemoryMarks {
  isMemory: boolean;
  sources: MemoryMarkSource[];
  /** Writer-named anchors, normalized, deduplicated, in named order. */
  anchors: string[];
  eras: string[];
  people: string[];
  places: string[];
  /** First valid writer-stated remembered time, or null. */
  when: MemoryWhen | null;
  /** First valid writer-stated age-then (0–130), or null. */
  ageThen: number | null;
  methodId: string | null;
  promptIds: string[];
  memoryPromptIds: string[];
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
  /** Extra valid when/age marks beyond the first (first one wins). */
  extraTags: string[];
}

/**
 * Parse a writer-stated remembered time: a 4-digit year, optionally
 * with month, optionally with day. Null for anything else — free
 * text like "that summer" stays the writer's era label, not a date
 * this module guesses at.
 */
export function parseMemoryWhen(raw: unknown): MemoryWhen | null {
  if (typeof raw !== "string") return null;
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  if (year < 1000) return null;
  const month = match[2] === undefined ? null : Number(match[2]);
  const day = match[3] === undefined ? null : Number(match[3]);
  if (month !== null && (month < 1 || month > 12)) return null;
  const value =
    day !== null
      ? `${match[1]}-${match[2]}-${match[3]}`
      : month !== null
        ? `${match[1]}-${match[2]}`
        : match[1];
  if (day !== null && !isDateKey(value)) return null;
  return {
    value,
    year,
    month,
    day,
    precision: day !== null ? "day" : month !== null ? "month" : "year",
  };
}

function parseMemoryAge(raw: unknown): number | null {
  const value =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d{1,3}$/.test(raw.trim())
        ? Number(raw.trim())
        : NaN;
  return Number.isInteger(value) && value >= 0 && value <= 130 ? value : null;
}

/** Tag a UI can store for a memory mark, optionally with an anchor. */
export function memoryTagFor(anchor?: string): string | null {
  if (anchor === undefined) return "memory";
  const label = normalizeMoodLabel(anchor);
  return label ? `memory:${label}` : null;
}

export function memoryEraTagFor(era: string): string | null {
  const label = normalizeMoodLabel(era);
  return label ? `era:${label}` : null;
}

export function memoryPersonTagFor(person: string): string | null {
  const label = normalizeMoodLabel(person);
  return label ? `person:${label}` : null;
}

export function memoryPlaceTagFor(place: string): string | null {
  const label = normalizeMoodLabel(place);
  return label ? `place:${label}` : null;
}

export function memoryWhenTagFor(when: string): string | null {
  const parsed = parseMemoryWhen(when);
  return parsed ? `memory-when:${parsed.value}` : null;
}

export function memoryAgeTagFor(age: number): string | null {
  const parsed = parseMemoryAge(age);
  return parsed === null ? null : `memory-age:${parsed}`;
}

const BARE_MEMORY_TAGS = new Set(["memory", "remembering"]);

/**
 * Read the writer's explicit memory marks off one entry. Only the
 * fields and namespaced/bare tags in the contract above are
 * consulted — title and body text are never scanned. Private or
 * locked entries return empty with `withheldPrivate: true`, even
 * if the caller passes fields or tags for them. An explicit
 * `memory: false` field overrides every other mark: anchors and
 * sources come back empty (era/person/place/when/age are still
 * reported, as they describe the entry either way, but the entry
 * is not counted as memory writing).
 */
export function extractMemoryMarks(entry: MemoryEntry): MemoryMarks {
  const empty: MemoryMarks = {
    isMemory: false,
    sources: [],
    anchors: [],
    eras: [],
    people: [],
    places: [],
    when: null,
    ageThen: null,
    methodId: null,
    promptIds: [],
    memoryPromptIds: [],
    withheldPrivate: false,
    invalidTags: [],
    extraTags: [],
  };
  if (isPrivateForAnalytics(entry)) return { ...empty, withheldPrivate: true };

  const anchors: string[] = [];
  const eras: string[] = [];
  const people: string[] = [];
  const places: string[] = [];
  const promptIds: string[] = [];
  const invalidTags: string[] = [];
  const extraTags: string[] = [];
  let methodId: string | null = null;
  let when: MemoryWhen | null = null;
  let ageThen: number | null = null;
  let fieldMarked = false;
  let bareTagMarked = false;

  const addLabel = (list: string[], raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!list.includes(label)) list.push(label);
  };
  const addLabels = (
    list: string[],
    raw: string | readonly string[] | undefined,
    source: string,
  ) => {
    if (raw === undefined) return;
    for (const item of Array.isArray(raw) ? raw : [raw]) {
      addLabel(list, item, source);
    }
  };
  const addPrompt = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!promptIds.includes(label)) promptIds.push(label);
  };
  const addWhen = (raw: unknown, source: string) => {
    const parsed = parseMemoryWhen(raw);
    if (!parsed) invalidTags.push(source);
    else if (when !== null) extraTags.push(source);
    else when = parsed;
  };
  const addAge = (raw: unknown, source: string) => {
    const parsed = parseMemoryAge(raw);
    if (parsed === null) invalidTags.push(source);
    else if (ageThen !== null) extraTags.push(source);
    else ageThen = parsed;
  };

  if (entry.memory !== undefined) {
    if (entry.memory === true) fieldMarked = true;
    else if (entry.memory !== false) invalidTags.push("memory (field)");
  }
  addLabels(anchors, entry.memoryOf, "memoryOf (field)");
  addLabels(eras, entry.memoryEra, "memoryEra (field)");
  addLabels(people, entry.memoryPeople, "memoryPeople (field)");
  addLabels(places, entry.memoryPlaces, "memoryPlaces (field)");
  if (entry.memoryWhen !== undefined) addWhen(entry.memoryWhen, "memoryWhen (field)");
  if (entry.memoryAge !== undefined) addAge(entry.memoryAge, "memoryAge (field)");
  if (entry.promptId !== undefined) addPrompt(entry.promptId, "promptId (field)");
  if (entry.methodId !== undefined) {
    const label = normalizeMoodLabel(entry.methodId);
    if (!label) invalidTags.push("methodId (field)");
    else methodId = label;
  }

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    if (BARE_MEMORY_TAGS.has(tag.toLowerCase())) {
      bareTagMarked = true;
      continue;
    }
    const match =
      /^(memory-of|memory|memory-era|era|person|people|memory-place|place|memory-when|memory-age|method|prompt)\s*[:=]\s*(.*)$/i.exec(
        tag,
      );
    if (!match) continue; // an ordinary tag; not ours to interpret
    const kind = match[1].toLowerCase();
    const value = match[2];
    if (kind === "memory" || kind === "memory-of") addLabel(anchors, value, tag);
    else if (kind === "era" || kind === "memory-era") addLabel(eras, value, tag);
    else if (kind === "person" || kind === "people") addLabel(people, value, tag);
    else if (kind === "place" || kind === "memory-place") addLabel(places, value, tag);
    else if (kind === "memory-when") addWhen(value, tag);
    else if (kind === "memory-age") addAge(value, tag);
    else if (kind === "prompt") addPrompt(value, tag);
    else if (methodId === null) {
      const label = normalizeMoodLabel(value);
      if (!label) invalidTags.push(tag);
      else methodId = label;
    }
  }

  const memoryPromptIds = promptIds.filter((id) => MEMORY_PROMPT_ID_SET.has(id));
  const shared = {
    eras,
    people,
    places,
    when,
    ageThen,
    methodId,
    promptIds,
    memoryPromptIds,
    withheldPrivate: false,
    invalidTags,
    extraTags,
  };

  if (entry.memory === false) {
    // The writer explicitly unmarked this entry; that word stands.
    return { ...empty, ...shared };
  }

  const sources: MemoryMarkSource[] = [];
  if (fieldMarked) sources.push("field");
  if (anchors.length > 0) sources.push("anchor");
  if (bareTagMarked) sources.push("tag");
  if (memoryPromptIds.length > 0) sources.push("prompt");

  return { isMemory: sources.length > 0, sources, anchors, ...shared };
}

/** True when the writer marked this entry as memory writing. */
export function isMemoryEntry(entry: MemoryEntry): boolean {
  return extractMemoryMarks(entry).isMemory;
}

// ---------------------------------------------------------------------------
// per-entry text profile (wording counts, marked entries only)
// ---------------------------------------------------------------------------

export type MemorySense = "sight" | "sound" | "smell" | "taste" | "touch";

export const MEMORY_SENSE_LABELS: Readonly<Record<MemorySense, string>> =
  Object.freeze({
    sight: "Sight words",
    sound: "Sound words",
    smell: "Smell words",
    taste: "Taste words",
    touch: "Touch words",
  });

/**
 * Small authored English word lists for sensory wording. Hits are
 * counted and labelled as word-list hits: metaphorical uses ("a
 * sweet kid") count, other languages undercount, and a hit says
 * nothing about how vivid or accurate the remembering is.
 */
export const MEMORY_SENSE_WORDS: Readonly<
  Record<MemorySense, readonly string[]>
> = Object.freeze({
  sight: Object.freeze([
    "saw", "see", "seen", "looked", "looking", "watched", "watching",
    "light", "shadow", "shadows", "bright", "dark", "color", "colors",
    "colour", "colours", "red", "blue", "green", "yellow", "orange",
    "purple", "pink", "white", "black", "golden", "glowed", "glowing",
    "shine", "shining", "sparkled", "dim", "pale", "vivid",
  ]),
  sound: Object.freeze([
    "heard", "hear", "sound", "sounds", "voice", "voices", "music",
    "song", "songs", "laugh", "laughed", "laughing", "laughter", "whisper",
    "whispered", "shouted", "shouting", "screamed", "quiet", "silence",
    "silent", "rang", "ringing", "humming", "hummed", "sang", "singing",
    "noise", "loud", "echo", "creaked", "slammed", "buzzing",
  ]),
  smell: Object.freeze([
    "smell", "smelled", "smells", "scent", "aroma", "odor", "odour",
    "stink", "stank", "fragrant", "musty", "smoky", "perfume", "whiff",
  ]),
  taste: Object.freeze([
    "taste", "tasted", "tastes", "sweet", "sour", "bitter", "salty",
    "sugar", "honey", "lemon", "chocolate", "coffee", "tea", "bread",
    "butter", "salt", "pepper", "cinnamon", "vanilla",
  ]),
  touch: Object.freeze([
    "touch", "touched", "warm", "warmth", "cold", "hot", "cool",
    "rough", "smooth", "soft", "hard", "wet", "dry", "wind", "breeze",
    "rain", "snow", "sand", "grass", "skin", "hands", "held", "hug",
    "hugged", "shivering", "sweating", "sticky", "scratchy",
  ]),
});

const SENSE_SETS: Readonly<Record<MemorySense, ReadonlySet<string>>> = {
  sight: new Set(MEMORY_SENSE_WORDS.sight),
  sound: new Set(MEMORY_SENSE_WORDS.sound),
  smell: new Set(MEMORY_SENSE_WORDS.smell),
  taste: new Set(MEMORY_SENSE_WORDS.taste),
  touch: new Set(MEMORY_SENSE_WORDS.touch),
};
const SENSES = Object.keys(SENSE_SETS) as MemorySense[];

/**
 * Uncertainty wording: phrases where the writer marks a detail as
 * unsure. Counted as wording only — hedging is often the honest
 * move, and its absence proves nothing either way.
 */
export const MEMORY_UNCERTAINTY_PHRASES: readonly string[] = Object.freeze([
  "i don't remember", "i do not remember", "can't remember",
  "cannot remember", "don't remember", "not sure", "i think",
  "i guess", "i suppose", "maybe", "perhaps", "probably",
  "might have", "something like", "or was it", "if i remember",
  "as i recall", "seems like", "seemed like", "i'm not sure",
  "im not sure", "hard to say", "blurry", "fuzzy", "vaguely",
]);

/**
 * Certainty wording: phrases where the writer states a detail
 * plainly. Counted as wording only — plain statement is not
 * evidence the detail is right, and this module never treats it
 * as such.
 */
export const MEMORY_CERTAINTY_PHRASES: readonly string[] = Object.freeze([
  "i still remember", "i remember", "never forget",
  "i'll never forget", "i will never forget", "i can still see",
  "i can still hear", "still see", "still hear", "clearly",
  "exactly", "word for word", "like it was yesterday", "vividly",
  "i know for sure", "for certain", "no doubt",
]);

/** Phrases framing the remembered time ("back then", "used to"). */
export const MEMORY_PAST_FRAME_PHRASES: readonly string[] = Object.freeze([
  "back then", "at the time", "in those days", "used to",
  "when i was", "years ago", "long ago", "in the past", "back when",
  "growing up", "as a kid", "as a child", "in my childhood",
  "those days", "that age",
]);

/** Phrases framing the writing present ("looking back", "now I"). */
export const MEMORY_PRESENT_FRAME_PHRASES: readonly string[] = Object.freeze([
  "looking back", "now i", "these days", "nowadays", "in hindsight",
  "years later", "now that", "today i", "from here", "as an adult",
  "looking at it now",
]);

export type MemoryShape =
  | "single-line"
  | "itemized"
  | "multi-paragraph"
  | "dialogue-bearing"
  | "then-and-now"
  | "question-closing";

export const MEMORY_SHAPE_LABELS: Readonly<Record<MemoryShape, string>> =
  Object.freeze({
    "single-line": "Single line",
    itemized: "Itemized (list lines)",
    "multi-paragraph": "Multiple paragraphs",
    "dialogue-bearing": "Contains quoted speech",
    "then-and-now": "Then-and-now framing (both phrase sets)",
    "question-closing": "Closes with a question",
  });

export interface MemorySenseCount {
  sense: MemorySense;
  label: string;
  /** Word-list hits in the text. */
  hits: number;
  /** Distinct list words hit. */
  distinctWords: number;
}

export interface MemoryTextProfile {
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  nonEmptyLines: number;
  listItems: number;
  questions: number;
  exclamations: number;
  /** Quoted spans ("…" or “…” pairs). */
  quotedSpans: number;
  senses: MemorySenseCount[];
  /** Senses with at least one word-list hit, 0–5. */
  sensesPresent: number;
  uncertaintyPhrases: number;
  certaintyPhrases: number;
  pastFramePhrases: number;
  presentFramePhrases: number;
  shapes: MemoryShape[];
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

/**
 * Count phrase occurrences in a token stream, longest phrase first
 * at each position, non-overlapping — so "i still remember" counts
 * once, not also as "i remember" inside it.
 */
function countPhrases(tokens: readonly string[], phrases: readonly string[]): number {
  const patterns = phrases
    .map((phrase) => tokenize(phrase))
    .filter((pattern) => pattern.length > 0)
    .sort((a, b) => b.length - a.length);
  let count = 0;
  let i = 0;
  while (i < tokens.length) {
    const hit = patterns.find(
      (pattern) =>
        i + pattern.length <= tokens.length &&
        pattern.every((word, offset) => tokens[i + offset] === word),
    );
    if (hit) {
      count++;
      i += hit.length;
    } else {
      i++;
    }
  }
  return count;
}

const LIST_LINE = /^\s*(?:[-*•+]|\d{1,3}[.)])\s+\S/;

/**
 * Profile one entry's text: structure counts plus wording counts
 * against the authored lists above. Nothing is read for meaning,
 * sentiment, or truth. Takes raw text, so callers must not pass a
 * private entry's body; `profileMemoryEntry` is the guarded
 * entry-level version.
 */
export function profileMemoryText(bodyText: string | undefined): MemoryTextProfile {
  const text = bodyText ?? "";
  const tokens = tokenize(text);
  const lines = text === "" ? [] : text.split(/\r?\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((part) => part.trim() !== "").length;
  const listItems = nonEmpty.filter((line) => LIST_LINE.test(line)).length;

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

  const quotedSpans =
    (text.match(/"[^"\n]+"/g)?.length ?? 0) +
    (text.match(/“[^”\n]+”/g)?.length ?? 0);

  const senses: MemorySenseCount[] = SENSES.map((sense) => {
    const set = SENSE_SETS[sense];
    const distinct = new Set<string>();
    let hits = 0;
    for (const token of tokens) {
      if (set.has(token)) {
        hits++;
        distinct.add(token);
      }
    }
    return { sense, label: MEMORY_SENSE_LABELS[sense], hits, distinctWords: distinct.size };
  });

  const pastFramePhrases = countPhrases(tokens, MEMORY_PAST_FRAME_PHRASES);
  const presentFramePhrases = countPhrases(tokens, MEMORY_PRESENT_FRAME_PHRASES);

  const shapes: MemoryShape[] = [];
  if (tokens.length > 0 && nonEmpty.length === 1) shapes.push("single-line");
  if (listItems >= 2) shapes.push("itemized");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
  if (quotedSpans > 0) shapes.push("dialogue-bearing");
  if (pastFramePhrases > 0 && presentFramePhrases > 0) shapes.push("then-and-now");
  if (sentences > 0 && lastIsQuestion) shapes.push("question-closing");

  return {
    words: tokens.length,
    characters: text.length,
    sentences,
    paragraphs,
    nonEmptyLines: nonEmpty.length,
    listItems,
    questions,
    exclamations,
    quotedSpans,
    senses,
    sensesPresent: senses.filter((sense) => sense.hits > 0).length,
    uncertaintyPhrases: countPhrases(tokens, MEMORY_UNCERTAINTY_PHRASES),
    certaintyPhrases: countPhrases(tokens, MEMORY_CERTAINTY_PHRASES),
    pastFramePhrases,
    presentFramePhrases,
    shapes,
  };
}

export interface MemoryEntryProfile {
  entryId: string;
  marks: MemoryMarks;
  /**
   * Text profile, or null when the entry is private/locked (text
   * never read) or not writer-marked as memory writing.
   */
  profile: MemoryTextProfile | null;
  withheldPrivate: boolean;
}

/** Guarded single-entry profile: see `MemoryEntryProfile.profile`. */
export function profileMemoryEntry(entry: MemoryEntry): MemoryEntryProfile {
  const marks = extractMemoryMarks(entry);
  if (marks.withheldPrivate) {
    return { entryId: entry.id, marks, profile: null, withheldPrivate: true };
  }
  return {
    entryId: entry.id,
    marks,
    profile: marks.isMemory ? profileMemoryText(entry.bodyText) : null,
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface MemoryLengthBand {
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
  entries: number;
  share: number;
}

export const MEMORY_LENGTH_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}> = Object.freeze([
  { key: "empty", label: "No words yet", minWords: 0, maxWords: 0 },
  { key: "1-50", label: "1–50 words", minWords: 1, maxWords: 50 },
  { key: "51-150", label: "51–150 words", minWords: 51, maxWords: 150 },
  { key: "151-300", label: "151–300 words", minWords: 151, maxWords: 300 },
  { key: "301-600", label: "301–600 words", minWords: 301, maxWords: 600 },
  { key: "601+", label: "601+ words", minWords: 601, maxWords: null },
]);

/** Trace of one writer-named label (anchor, era, person, or place). */
export interface MemoryLabelTrace {
  label: string;
  entries: number;
  days: number;
  /** Share of entries carrying this kind of label, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /**
   * Times the label was named again after at least the return
   * quiet window. A return is counted, never framed as a lapse.
   */
  returnsAfterQuiet: number;
  longestGapDays: number | null;
}

export interface MemoryDistanceBand {
  key: string;
  label: string;
  minYears: number;
  maxYears: number | null;
  entries: number;
  share: number;
}

/** Calendar-year distance from remembered year to entry year. */
export const MEMORY_DISTANCE_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  minYears: number;
  maxYears: number | null;
}> = Object.freeze([
  { key: "same-year", label: "Same calendar year", minYears: 0, maxYears: 0 },
  { key: "1-4", label: "1–4 years before the entry", minYears: 1, maxYears: 4 },
  { key: "5-9", label: "5–9 years before the entry", minYears: 5, maxYears: 9 },
  { key: "10-19", label: "10–19 years before the entry", minYears: 10, maxYears: 19 },
  { key: "20+", label: "20+ years before the entry", minYears: 20, maxYears: null },
]);

export interface MemoryAgeBand {
  key: string;
  label: string;
  minAge: number;
  maxAge: number | null;
  entries: number;
  share: number;
}

export const MEMORY_AGE_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  minAge: number;
  maxAge: number | null;
}> = Object.freeze([
  { key: "0-6", label: "Age 0–6 then", minAge: 0, maxAge: 6 },
  { key: "7-12", label: "Age 7–12 then", minAge: 7, maxAge: 12 },
  { key: "13-17", label: "Age 13–17 then", minAge: 13, maxAge: 17 },
  { key: "18-29", label: "Age 18–29 then", minAge: 18, maxAge: 29 },
  { key: "30-49", label: "Age 30–49 then", minAge: 30, maxAge: 49 },
  { key: "50+", label: "Age 50+ then", minAge: 50, maxAge: null },
]);

export interface MemorySenseTotal {
  sense: MemorySense;
  label: string;
  /** Memory entries with at least one word-list hit for this sense. */
  entries: number;
  share: number;
  hits: number;
}

export interface MemoryPromptUse {
  promptId: string;
  isMemoryPrompt: boolean;
  entries: number;
  firstSeen: string;
  lastSeen: string;
}

export interface MemoryMethodUse {
  methodId: string;
  entries: number;
  share: number;
  firstSeen: string;
  lastSeen: string;
}

export interface MemoryMoodCoTag {
  label: string;
  entries: number;
  share: number;
}

export interface MemoryPeriod {
  key: string;
  label: string;
  start: string;
  end: string;
  entries: number;
  countedEntries: number;
  privateEntries: number;
  memoryEntries: number;
  memoryDays: number;
  words: number;
  meanWords: number;
  anchorTaggedEntries: number;
  distinctAnchors: number;
  datedEntries: number;
  sensoryEntries: number;
  uncertaintyEntries: number;
}

export interface MemoryComparison {
  splitDate: string;
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  earlierAnchorTaggedShare: number;
  laterAnchorTaggedShare: number;
  earlierSensoryShare: number;
  laterSensoryShare: number;
  earlierUncertaintyShare: number;
  laterUncertaintyShare: number;
  earlierMeanDistanceYears: number | null;
  laterMeanDistanceYears: number | null;
}

export interface MemoryProfilePoint {
  entryId: string;
  dateKey: string;
  profile: MemoryTextProfile;
  anchors: string[];
  eras: string[];
  people: string[];
  places: string[];
  when: MemoryWhen | null;
  /** Calendar-year distance, or null when undated / future-dated. */
  distanceYears: number | null;
  ageThen: number | null;
  sources: MemoryMarkSource[];
  methodId: string | null;
  promptIds: string[];
}

export interface MemoryDepth {
  from: string | null;
  to: string | null;
  entriesInRange: number;
  countedEntries: number;
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  invalidTagCount: number;
  memoryEntries: number;
  unmarkedEntries: number;
  memoryShare: number;
  memoryDays: number;
  firstMemoryDay: string | null;
  lastMemoryDay: string | null;
  spanDays: number;
  sourceCounts: Array<{ source: MemoryMarkSource; entries: number }>;
  emptyEntries: number;
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  lengthBands: MemoryLengthBand[];
  shapes: Array<{ shape: MemoryShape; label: string; entries: number; share: number }>;
  dialogueEntries: number;
  totalQuotedSpans: number;
  anchorTaggedEntries: number;
  anchorUntaggedEntries: number;
  distinctAnchors: number;
  anchorsNamedOnce: number;
  recurringAnchors: number;
  anchors: MemoryLabelTrace[];
  truncatedAnchors: number;
  anchorCoOccurrence: Array<{ first: string; second: string; count: number }>;
  eraTaggedEntries: number;
  distinctEras: number;
  eras: MemoryLabelTrace[];
  truncatedEras: number;
  personTaggedEntries: number;
  distinctPeople: number;
  people: MemoryLabelTrace[];
  truncatedPeople: number;
  placeTaggedEntries: number;
  distinctPlaces: number;
  places: MemoryLabelTrace[];
  truncatedPlaces: number;
  /** Entries with a usable writer-stated remembered time. */
  datedEntries: number;
  /** Entries whose stated remembered time is after the entry day. */
  futureWhenEntries: number;
  earliestRememberedYear: number | null;
  latestRememberedYear: number | null;
  medianDistanceYears: number | null;
  meanDistanceYears: number | null;
  maxDistanceYears: number | null;
  distanceBands: MemoryDistanceBand[];
  /** Entries with a writer-stated age-then. Never combined with year. */
  ageTaggedEntries: number;
  minAgeThen: number | null;
  maxAgeThen: number | null;
  medianAgeThen: number | null;
  ageBands: MemoryAgeBand[];
  senses: MemorySenseTotal[];
  /** Entries with at least one sensory word-list hit. */
  sensoryEntries: number;
  sensoryShare: number;
  meanSensesPresent: number;
  uncertaintyEntries: number;
  totalUncertaintyPhrases: number;
  certaintyEntries: number;
  totalCertaintyPhrases: number;
  /** Entries carrying both uncertainty and certainty wording. */
  bothWordingEntries: number;
  pastFrameEntries: number;
  presentFrameEntries: number;
  thenAndNowEntries: number;
  methodTaggedEntries: number;
  methods: MemoryMethodUse[];
  promptTaggedEntries: number;
  prompts: MemoryPromptUse[];
  /** Writer mood words on memory entries: co-occurrence counts only. */
  moodTaggedEntries: number;
  moodCoTags: MemoryMoodCoTag[];
  energyTaggedEntries: number;
  energyCoTags: MemoryMoodCoTag[];
  periods: MemoryPeriod[];
  truncatedPeriods: number;
  comparison: MemoryComparison | null;
  profiles: MemoryProfilePoint[];
  truncatedProfiles: number;
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface MemoryDepthOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  /** Safety cap on shown labels per kind (most-named kept). Default 24. */
  maxLabels?: number;
  /** Quiet days before an anchor re-naming counts as a return. Default 90. */
  anchorReturnQuietDays?: number;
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

interface MemoryItem {
  entry: MemoryEntry;
  dateKey: string;
  marks: MemoryMarks;
  profile: MemoryTextProfile;
  moods: string[];
  energyLabel: string | null;
  distanceYears: number | null;
  futureWhen: boolean;
}

/** True when the stated remembered time falls after the entry day. */
function whenIsAfterEntry(when: MemoryWhen, entryDay: string): boolean {
  if (when.precision === "day") return when.value > entryDay;
  if (when.precision === "month") return when.value > entryDay.slice(0, 7);
  return when.year > Number(entryDay.slice(0, 4));
}

function labelTraces(
  items: readonly MemoryItem[],
  labelsOf: (item: MemoryItem) => string[],
  taggedEntries: number,
  returnQuietDays: number,
  maxLabels: number,
): { traces: MemoryLabelTrace[]; distinct: number; truncated: number } {
  const appearances = new Map<string, MemoryItem[]>();
  for (const item of items) {
    for (const label of labelsOf(item)) {
      const list = appearances.get(label);
      if (list) list.push(item);
      else appearances.set(label, [item]);
    }
  }
  const all: MemoryLabelTrace[] = [...appearances.entries()]
    .map(([label, seen]) => {
      let returnsAfterQuiet = 0;
      let longestGapDays: number | null = null;
      for (let i = 1; i < seen.length; i++) {
        const gap = daysBetween(seen[i - 1].dateKey, seen[i].dateKey);
        if (gap >= returnQuietDays) returnsAfterQuiet++;
        longestGapDays =
          longestGapDays === null ? gap : Math.max(longestGapDays, gap);
      }
      return {
        label,
        entries: seen.length,
        days: new Set(seen.map((item) => item.dateKey)).size,
        share: taggedEntries > 0 ? round4(seen.length / taggedEntries) : 0,
        firstSeen: seen[0].dateKey,
        lastSeen: seen[seen.length - 1].dateKey,
        returnsAfterQuiet,
        longestGapDays,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));
  return {
    traces: all.slice(0, maxLabels),
    distinct: all.length,
    truncated: Math.max(0, all.length - maxLabels),
  };
}

/**
 * Descriptive memory-writing patterns over the writer's entries.
 * Range defaults to the first-to-last entry day in range; `from` /
 * `to` (inclusive date keys) narrow or widen it, and months between
 * are shown even when empty. Future-dated and dateless entries are
 * excluded and counted; private entries are counted as written with
 * their marks and text unread, so they never add to the memory
 * counts. Aggregates always cover every marked entry, even when
 * shown profiles, labels, or months are truncated by their caps.
 */
export function memoryDepth(
  entries: readonly MemoryEntry[],
  options: MemoryDepthOptions = {},
): MemoryDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    MEMORY_DEPTH_DEFAULT_MAX_PROFILES,
    1,
    10_000,
  );
  const maxLabels = clampInt(
    options.maxLabels,
    MEMORY_DEPTH_DEFAULT_MAX_LABELS,
    1,
    10_000,
  );
  const returnQuietDays = clampInt(
    options.anchorReturnQuietDays,
    MEMORY_DEPTH_DEFAULT_ANCHOR_RETURN_QUIET_DAYS,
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
  const items: MemoryItem[] = [];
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
    const marks = extractMemoryMarks(entry);
    invalidTagCount += marks.invalidTags.length;
    if (!marks.isMemory) continue;
    const moodEnergy = extractWriterMoodEnergy(entry);
    const futureWhen = marks.when !== null && whenIsAfterEntry(marks.when, key);
    items.push({
      entry,
      dateKey: key,
      marks,
      profile: profileMemoryText(entry.bodyText),
      moods: moodEnergy.moods,
      energyLabel: moodEnergy.energyLabel,
      distanceYears:
        marks.when !== null && !futureWhen
          ? Number(key.slice(0, 4)) - marks.when.year
          : null,
      futureWhen,
    });
  }
  items.sort(
    (a, b) =>
      a.entry.createdAt - b.entry.createdAt ||
      (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0),
  );
  rangeDates.sort();

  const memoryEntries = items.length;
  const from = fromBound ?? rangeDates[0] ?? null;
  const to = toBound ?? rangeDates[rangeDates.length - 1] ?? null;
  const memoryDaySet = new Set(items.map((item) => item.dateKey));
  const firstMemoryDay = items[0]?.dateKey ?? null;
  const lastMemoryDay = items[items.length - 1]?.dateKey ?? null;
  const spanDays =
    firstMemoryDay && lastMemoryDay
      ? daysBetween(firstMemoryDay, lastMemoryDay) + 1
      : 0;

  const sourceOrder: MemoryMarkSource[] = ["field", "anchor", "tag", "prompt"];
  const sourceCounts = sourceOrder.map((source) => ({
    source,
    entries: items.filter((item) => item.marks.sources.includes(source)).length,
  }));

  const wordCounts = items.map((item) => item.profile.words);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const lengthBands: MemoryLengthBand[] = MEMORY_LENGTH_BANDS.map((band) => {
    const bandEntries = items.filter(
      (item) =>
        item.profile.words >= band.minWords &&
        (band.maxWords === null || item.profile.words <= band.maxWords),
    ).length;
    return {
      ...band,
      entries: bandEntries,
      share: memoryEntries > 0 ? round4(bandEntries / memoryEntries) : 0,
    };
  });

  const shapeCounts = new Map<MemoryShape, number>();
  for (const item of items) {
    for (const shape of item.profile.shapes) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes = [...shapeCounts.entries()]
    .map(([shape, shapeEntries]) => ({
      shape,
      label: MEMORY_SHAPE_LABELS[shape],
      entries: shapeEntries,
      share: memoryEntries > 0 ? round4(shapeEntries / memoryEntries) : 0,
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  // Writer-named labels: anchors, eras, people, places.
  const anchorTagged = items.filter((item) => item.marks.anchors.length > 0);
  const anchorResult = labelTraces(
    items,
    (item) => item.marks.anchors,
    anchorTagged.length,
    returnQuietDays,
    maxLabels,
  );
  const anchorCounts = new Map<string, number>();
  for (const item of anchorTagged) {
    for (const anchor of item.marks.anchors) {
      anchorCounts.set(anchor, (anchorCounts.get(anchor) ?? 0) + 1);
    }
  }
  const pairCounts = new Map<string, number>();
  for (const item of anchorTagged) {
    const named = [...item.marks.anchors].sort();
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const key = `${named[i]}\u0000${named[j]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const anchorCoOccurrence = [...pairCounts.entries()]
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
    .slice(0, MAX_ANCHOR_PAIRS);

  const eraTagged = items.filter((item) => item.marks.eras.length > 0);
  const eraResult = labelTraces(
    items,
    (item) => item.marks.eras,
    eraTagged.length,
    returnQuietDays,
    maxLabels,
  );
  const personTagged = items.filter((item) => item.marks.people.length > 0);
  const personResult = labelTraces(
    items,
    (item) => item.marks.people,
    personTagged.length,
    returnQuietDays,
    maxLabels,
  );
  const placeTagged = items.filter((item) => item.marks.places.length > 0);
  const placeResult = labelTraces(
    items,
    (item) => item.marks.places,
    placeTagged.length,
    returnQuietDays,
    maxLabels,
  );

  // Writer-stated remembered time and age-then. Never combined.
  const dated = items.filter((item) => item.distanceYears !== null);
  const distances = dated.map((item) => item.distanceYears!);
  const rememberedYears = dated.map((item) => item.marks.when!.year);
  const distanceBands: MemoryDistanceBand[] = MEMORY_DISTANCE_BANDS.map((band) => {
    const bandEntries = distances.filter(
      (years) =>
        years >= band.minYears &&
        (band.maxYears === null || years <= band.maxYears),
    ).length;
    return {
      ...band,
      entries: bandEntries,
      share: dated.length > 0 ? round4(bandEntries / dated.length) : 0,
    };
  });
  const aged = items.filter((item) => item.marks.ageThen !== null);
  const ages = aged.map((item) => item.marks.ageThen!);
  const ageBands: MemoryAgeBand[] = MEMORY_AGE_BANDS.map((band) => {
    const bandEntries = ages.filter(
      (age) => age >= band.minAge && (band.maxAge === null || age <= band.maxAge),
    ).length;
    return {
      ...band,
      entries: bandEntries,
      share: aged.length > 0 ? round4(bandEntries / aged.length) : 0,
    };
  });

  // Wording counts on marked entries.
  const senses: MemorySenseTotal[] = SENSES.map((sense) => {
    const withHits = items.filter(
      (item) => item.profile.senses.find((s) => s.sense === sense)!.hits > 0,
    );
    return {
      sense,
      label: MEMORY_SENSE_LABELS[sense],
      entries: withHits.length,
      share: memoryEntries > 0 ? round4(withHits.length / memoryEntries) : 0,
      hits: items.reduce(
        (sum, item) =>
          sum + item.profile.senses.find((s) => s.sense === sense)!.hits,
        0,
      ),
    };
  });
  const sensory = items.filter((item) => item.profile.sensesPresent > 0);
  const uncertainty = items.filter((item) => item.profile.uncertaintyPhrases > 0);
  const certainty = items.filter((item) => item.profile.certaintyPhrases > 0);
  const bothWording = items.filter(
    (item) =>
      item.profile.uncertaintyPhrases > 0 && item.profile.certaintyPhrases > 0,
  );

  // Methods and prompts tagged on memory entries.
  const methodTagged = items.filter((item) => item.marks.methodId !== null);
  const methodIds = [...new Set(methodTagged.map((item) => item.marks.methodId!))];
  const methods: MemoryMethodUse[] = methodIds
    .map((methodId) => {
      const uses = methodTagged.filter((item) => item.marks.methodId === methodId);
      return {
        methodId,
        entries: uses.length,
        share: memoryEntries > 0 ? round4(uses.length / memoryEntries) : 0,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.methodId.localeCompare(b.methodId));

  const promptTagged = items.filter((item) => item.marks.promptIds.length > 0);
  const promptIds = [...new Set(promptTagged.flatMap((item) => item.marks.promptIds))];
  const prompts: MemoryPromptUse[] = promptIds
    .map((promptId) => {
      const uses = promptTagged.filter((item) =>
        item.marks.promptIds.includes(promptId),
      );
      return {
        promptId,
        isMemoryPrompt: MEMORY_PROMPT_ID_SET.has(promptId),
        entries: uses.length,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.promptId.localeCompare(b.promptId));

  const moodTagged = items.filter((item) => item.moods.length > 0);
  const moodLabels = [...new Set(moodTagged.flatMap((item) => item.moods))];
  const moodCoTags: MemoryMoodCoTag[] = moodLabels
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
  const energyCoTags: MemoryMoodCoTag[] = energyLabels
    .map((label) => {
      const count = energyTagged.filter((item) => item.energyLabel === label).length;
      return {
        label,
        entries: count,
        share: energyTagged.length > 0 ? round4(count / energyTagged.length) : 0,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));

  // Contiguous monthly periods across the range, empty months kept.
  const byMonth = new Map<string, MemoryItem[]>();
  for (const item of items) {
    const month = item.dateKey.slice(0, 7);
    const list = byMonth.get(month);
    if (list) list.push(item);
    else byMonth.set(month, [item]);
  }
  const countByMonth = (dates: readonly string[]): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const day of dates) {
      const month = day.slice(0, 7);
      counts.set(month, (counts.get(month) ?? 0) + 1);
    }
    return counts;
  };
  const rangeByMonth = countByMonth(rangeDates);
  const countedByMonth = countByMonth(countedDates);
  const privateByMonth = countByMonth(privateDates);

  const periods: MemoryPeriod[] = [];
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
      const monthItems = byMonth.get(monthKey) ?? [];
      const monthWords = monthItems.reduce(
        (sum, item) => sum + item.profile.words,
        0,
      );
      periods.push({
        key: monthKey,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        start: cursor,
        end: addDays(nextCursor, -1),
        entries: rangeByMonth.get(monthKey) ?? 0,
        countedEntries: countedByMonth.get(monthKey) ?? 0,
        privateEntries: privateByMonth.get(monthKey) ?? 0,
        memoryEntries: monthItems.length,
        memoryDays: new Set(monthItems.map((item) => item.dateKey)).size,
        words: monthWords,
        meanWords:
          monthItems.length > 0 ? round2(monthWords / monthItems.length) : 0,
        anchorTaggedEntries: monthItems.filter(
          (item) => item.marks.anchors.length > 0,
        ).length,
        distinctAnchors: new Set(
          monthItems.flatMap((item) => item.marks.anchors),
        ).size,
        datedEntries: monthItems.filter((item) => item.distanceYears !== null)
          .length,
        sensoryEntries: monthItems.filter(
          (item) => item.profile.sensesPresent > 0,
        ).length,
        uncertaintyEntries: monthItems.filter(
          (item) => item.profile.uncertaintyPhrases > 0,
        ).length,
      });
      cursor = nextCursor;
    }
  }

  // Earlier/later comparison over the memory span, sample-gated.
  let comparison: MemoryComparison | null = null;
  if (firstMemoryDay && lastMemoryDay && memoryEntries >= 6 && spanDays >= 28) {
    const splitDate = addDays(firstMemoryDay, Math.floor(spanDays / 2));
    const earlier = items.filter((item) => item.dateKey < splitDate);
    const later = items.filter((item) => item.dateKey >= splitDate);
    if (earlier.length >= 2 && later.length >= 2) {
      const side = (sideItems: MemoryItem[]) => {
        const sideDated = sideItems.filter(
          (item) => item.distanceYears !== null,
        );
        return {
          meanWords: round2(
            sideItems.reduce((sum, item) => sum + item.profile.words, 0) /
              sideItems.length,
          ),
          anchorShare: round4(
            sideItems.filter((item) => item.marks.anchors.length > 0).length /
              sideItems.length,
          ),
          sensoryShare: round4(
            sideItems.filter((item) => item.profile.sensesPresent > 0).length /
              sideItems.length,
          ),
          uncertaintyShare: round4(
            sideItems.filter((item) => item.profile.uncertaintyPhrases > 0)
              .length / sideItems.length,
          ),
          meanDistance:
            sideDated.length > 0
              ? round2(
                  sideDated.reduce(
                    (sum, item) => sum + item.distanceYears!,
                    0,
                  ) / sideDated.length,
                )
              : null,
        };
      };
      const e = side(earlier);
      const l = side(later);
      comparison = {
        splitDate,
        earlierEntries: earlier.length,
        laterEntries: later.length,
        earlierMeanWords: e.meanWords,
        laterMeanWords: l.meanWords,
        earlierAnchorTaggedShare: e.anchorShare,
        laterAnchorTaggedShare: l.anchorShare,
        earlierSensoryShare: e.sensoryShare,
        laterSensoryShare: l.sensoryShare,
        earlierUncertaintyShare: e.uncertaintyShare,
        laterUncertaintyShare: l.uncertaintyShare,
        earlierMeanDistanceYears: e.meanDistance,
        laterMeanDistanceYears: l.meanDistance,
      };
    }
  }

  const truncatedProfiles = Math.max(0, memoryEntries - maxProfiles);
  const shown = truncatedProfiles > 0 ? items.slice(truncatedProfiles) : items;
  const profiles: MemoryProfilePoint[] = shown.map((item) => ({
    entryId: item.entry.id,
    dateKey: item.dateKey,
    profile: item.profile,
    anchors: item.marks.anchors,
    eras: item.marks.eras,
    people: item.marks.people,
    places: item.marks.places,
    when: item.marks.when,
    distanceYears: item.distanceYears,
    ageThen: item.marks.ageThen,
    sources: item.marks.sources,
    methodId: item.marks.methodId,
    promptIds: item.marks.promptIds,
  }));

  const observations: string[] = [];
  if (memoryEntries === 0) {
    observations.push(
      countedEntries === 0
        ? "No counted (non-private) entries in this range yet, so there is nothing marked as memory writing to count."
        : `None of the ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} in this range carries a memory mark. Unmarked entries say nothing either way — marking is the writer's call.`,
    );
  } else {
    observations.push(
      `${memoryEntries} of ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} ` +
        `(${Math.round((memoryEntries / Math.max(1, countedEntries)) * 100)}%) carry a memory mark, ` +
        `across ${memoryDaySet.size} ${plural(memoryDaySet.size, "day", "days")} ` +
        `from ${firstMemoryDay} to ${lastMemoryDay}. Days already written stay counted, whatever the quiet stretches between them.`,
    );
    if (anchorTagged.length >= 3 && anchorResult.traces.length > 0) {
      const top = anchorResult.traces[0];
      const recurring = [...anchorCounts.values()].filter((n) => n >= 2).length;
      const once = [...anchorCounts.values()].filter((n) => n === 1).length;
      observations.push(
        `Anchors are named on ${anchorTagged.length} of ${memoryEntries} memory entries, ` +
          `${anchorResult.distinct} distinct ${plural(anchorResult.distinct, "name", "names")} in your own tag words. ` +
          `The most-named is "${top.label}" on ${top.entries} ${plural(top.entries, "entry", "entries")} ` +
          `(${top.firstSeen} to ${top.lastSeen}); ${recurring} ${plural(recurring, "anchor recurs", "anchors recur")} ` +
          `across entries and ${once} ${plural(once, "appears", "appear")} once.`,
      );
      const returned = anchorResult.traces.filter((t) => t.returnsAfterQuiet > 0);
      if (returned.length > 0) {
        const example = returned[0];
        observations.push(
          `"${example.label}" was named again after a quiet stretch of at least ${returnQuietDays} days ` +
            `(${example.returnsAfterQuiet} ${plural(example.returnsAfterQuiet, "return", "returns")}, longest gap ${example.longestGapDays} days). ` +
            `A return is the same remembered moment coming back to the page.`,
        );
      }
    }
    if (dated.length >= 3) {
      observations.push(
        `A remembered year is stated on ${dated.length} of ${memoryEntries} memory entries, ` +
          `from ${Math.min(...rememberedYears)} to ${Math.max(...rememberedYears)}; ` +
          `the median calendar-year distance to the entry year is ${median(distances)} ${plural(median(distances), "year", "years")}. ` +
          `Those are the years you stated, counted plainly.`,
      );
    }
    if (memoryEntries >= 5) {
      const topSense = [...senses].sort(
        (a, b) => b.entries - a.entries || a.sense.localeCompare(b.sense),
      )[0];
      observations.push(
        `${sensory.length} of ${memoryEntries} memory entries contain at least one sensory word-list hit` +
          (topSense.entries > 0
            ? `; ${topSense.label.toLowerCase()} appear on the most entries (${topSense.entries})`
            : "") +
          `. Word-list hits only — they say nothing about how vivid or accurate the remembering is.`,
      );
      observations.push(
        `Uncertainty wording appears on ${uncertainty.length} of ${memoryEntries} memory entries and ` +
          `certainty wording on ${certainty.length}` +
          (bothWording.length > 0
            ? `, with both on ${bothWording.length}`
            : "") +
          `. That is phrasing counted plainly — hedging can be the honest move, and plain statement proves nothing either way.`,
      );
    }
    const thenAndNow = items.filter((item) =>
      item.profile.shapes.includes("then-and-now"),
    );
    if (thenAndNow.length >= 3) {
      observations.push(
        `${thenAndNow.length} of ${memoryEntries} memory entries carry both past-frame and present-frame phrases — ` +
          `the then-and-now shape, counted by its wording.`,
      );
    }
    if (moodTagged.length >= 5 && moodCoTags.length > 0) {
      const top = moodCoTags[0];
      observations.push(
        `A mood word is tagged on ${moodTagged.length} of ${memoryEntries} memory entries; ` +
          `"${top.label}" sits on ${top.entries} of those ${moodTagged.length}. ` +
          `That is tags sharing an entry, counted plainly — no link between remembering and the word is claimed.`,
      );
    }
    if (comparison) {
      observations.push(
        `Before ${comparison.splitDate}, memory entries average ${comparison.earlierMeanWords} words ` +
          `(${comparison.earlierEntries} entries); from that date on they average ${comparison.laterMeanWords} words ` +
          `(${comparison.laterEntries} entries). A description of entry length on each side of the split, nothing more.`,
      );
    }
  }
  const futureWhenEntries = items.filter((item) => item.futureWhen).length;
  if (futureWhenEntries > 0) {
    observations.push(
      `${futureWhenEntries} ${plural(futureWhenEntries, "entry states", "entries state")} a remembered time after the entry's own day; ` +
        `${plural(futureWhenEntries, "it was", "they were")} counted here and left out of the distance counts.`,
    );
  }
  if (privateExcluded > 0) {
    observations.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry was", "entries were")} counted by existence only; ` +
        `their marks and text were not read, so they add nothing to the memory counts above.`,
    );
  }
  if (truncatedProfiles > 0) {
    observations.push(
      `Showing the most recent ${profiles.length} entry profiles; totals cover all ${memoryEntries} memory entries.`,
    );
  }
  const truncatedLabelKinds =
    anchorResult.truncated + eraResult.truncated +
    personResult.truncated + placeResult.truncated;
  if (truncatedLabelKinds > 0) {
    observations.push(
      `Showing the ${maxLabels} most-named labels of each kind; counts cover every named label.`,
    );
  }

  const labelParts: string[] = [
    memoryEntries === 0
      ? "No writer-marked memory entries in range."
      : `${memoryEntries} writer-marked memory ${plural(memoryEntries, "entry", "entries")} ` +
        `on ${memoryDaySet.size} ${plural(memoryDaySet.size, "day", "days")}, ` +
        `${totalWords} words, ${anchorResult.distinct} named ${plural(anchorResult.distinct, "anchor", "anchors")}.`,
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
    memoryEntries,
    unmarkedEntries: countedEntries - memoryEntries,
    memoryShare: countedEntries > 0 ? round4(memoryEntries / countedEntries) : 0,
    memoryDays: memoryDaySet.size,
    firstMemoryDay,
    lastMemoryDay,
    spanDays,
    sourceCounts,
    emptyEntries: items.filter((item) => item.profile.words === 0).length,
    totalWords,
    meanWords: memoryEntries > 0 ? round2(totalWords / memoryEntries) : 0,
    medianWords: median(wordCounts),
    minWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
    maxWords: wordCounts.length > 0 ? Math.max(...wordCounts) : 0,
    lengthBands,
    shapes,
    dialogueEntries: items.filter((item) => item.profile.quotedSpans > 0).length,
    totalQuotedSpans: items.reduce(
      (sum, item) => sum + item.profile.quotedSpans,
      0,
    ),
    anchorTaggedEntries: anchorTagged.length,
    anchorUntaggedEntries: memoryEntries - anchorTagged.length,
    distinctAnchors: anchorResult.distinct,
    anchorsNamedOnce: [...anchorCounts.values()].filter((n) => n === 1).length,
    recurringAnchors: [...anchorCounts.values()].filter((n) => n >= 2).length,
    anchors: anchorResult.traces,
    truncatedAnchors: anchorResult.truncated,
    anchorCoOccurrence,
    eraTaggedEntries: eraTagged.length,
    distinctEras: eraResult.distinct,
    eras: eraResult.traces,
    truncatedEras: eraResult.truncated,
    personTaggedEntries: personTagged.length,
    distinctPeople: personResult.distinct,
    people: personResult.traces,
    truncatedPeople: personResult.truncated,
    placeTaggedEntries: placeTagged.length,
    distinctPlaces: placeResult.distinct,
    places: placeResult.traces,
    truncatedPlaces: placeResult.truncated,
    datedEntries: dated.length,
    futureWhenEntries,
    earliestRememberedYear:
      rememberedYears.length > 0 ? Math.min(...rememberedYears) : null,
    latestRememberedYear:
      rememberedYears.length > 0 ? Math.max(...rememberedYears) : null,
    medianDistanceYears: distances.length > 0 ? median(distances) : null,
    meanDistanceYears:
      distances.length > 0
        ? round2(distances.reduce((sum, n) => sum + n, 0) / distances.length)
        : null,
    maxDistanceYears: distances.length > 0 ? Math.max(...distances) : null,
    distanceBands,
    ageTaggedEntries: aged.length,
    minAgeThen: ages.length > 0 ? Math.min(...ages) : null,
    maxAgeThen: ages.length > 0 ? Math.max(...ages) : null,
    medianAgeThen: ages.length > 0 ? median(ages) : null,
    ageBands,
    senses,
    sensoryEntries: sensory.length,
    sensoryShare:
      memoryEntries > 0 ? round4(sensory.length / memoryEntries) : 0,
    meanSensesPresent:
      memoryEntries > 0
        ? round2(
            items.reduce((sum, item) => sum + item.profile.sensesPresent, 0) /
              memoryEntries,
          )
        : 0,
    uncertaintyEntries: uncertainty.length,
    totalUncertaintyPhrases: items.reduce(
      (sum, item) => sum + item.profile.uncertaintyPhrases,
      0,
    ),
    certaintyEntries: certainty.length,
    totalCertaintyPhrases: items.reduce(
      (sum, item) => sum + item.profile.certaintyPhrases,
      0,
    ),
    bothWordingEntries: bothWording.length,
    pastFrameEntries: items.filter((item) => item.profile.pastFramePhrases > 0)
      .length,
    presentFrameEntries: items.filter(
      (item) => item.profile.presentFramePhrases > 0,
    ).length,
    thenAndNowEntries: items.filter((item) =>
      item.profile.shapes.includes("then-and-now"),
    ).length,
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
    disclaimer: MEMORY_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface MemoryChart {
  points: Array<{
    month: string;
    x: number;
    memoryEntries: number;
    memoryDays: number;
    meanWords: number;
    anchorTaggedEntries: number;
  }>;
  anchors: Array<{ label: string; entries: number }>;
  senses: Array<{ sense: MemorySense; label: string; entries: number }>;
  distanceBands: Array<{ label: string; entries: number }>;
}

export function memoryDepthChart(depth: MemoryDepth): MemoryChart {
  const { periods } = depth;
  return {
    points: periods.map((period, index) => ({
      month: period.key,
      x: periods.length <= 1 ? 0.5 : round4(index / (periods.length - 1)),
      memoryEntries: period.memoryEntries,
      memoryDays: period.memoryDays,
      meanWords: period.meanWords,
      anchorTaggedEntries: period.anchorTaggedEntries,
    })),
    anchors: depth.anchors.map((anchor) => ({
      label: anchor.label,
      entries: anchor.entries,
    })),
    senses: depth.senses.map((sense) => ({
      sense: sense.sense,
      label: sense.label,
      entries: sense.entries,
    })),
    distanceBands: depth.distanceBands.map((band) => ({
      label: band.label,
      entries: band.entries,
    })),
  };
}

/**
 * Plain-text scaffold for export or pasting into an entry:
 * disclaimer first, then the label, named anchors/eras/people/
 * places, remembered-time and wording counts, monthly counts, and
 * observations. No entry body text is included; the only writer
 * words quoted back are their own tag labels.
 */
export function memoryDepthText(depth: MemoryDepth): string {
  const lines: string[] = [
    "Memory entries — what you marked, counted plainly",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.memoryEntries === 0) {
    lines.push("No writer-marked memory entries in this range yet.");
  } else {
    lines.push(
      `${depth.memoryEntries} memory ${plural(depth.memoryEntries, "entry", "entries")} ` +
        `on ${depth.memoryDays} ${plural(depth.memoryDays, "day", "days")}, ${depth.totalWords} words, ` +
        `anchors named on ${depth.anchorTaggedEntries}, a remembered year stated on ${depth.datedEntries}.`,
    );
    const labelSection = (
      title: string,
      traces: readonly MemoryLabelTrace[],
    ) => {
      if (traces.length === 0) return;
      lines.push("", title);
      for (const trace of traces) {
        lines.push(
          `- ${trace.label}: ${trace.entries} ${plural(trace.entries, "entry", "entries")} ` +
            `(${trace.firstSeen} to ${trace.lastSeen})`,
        );
      }
    };
    labelSection("Named anchors (your tag words):", depth.anchors);
    labelSection("Named eras (your tag words):", depth.eras);
    labelSection("Named people (your tag words):", depth.people);
    labelSection("Named places (your tag words):", depth.places);
    if (depth.datedEntries > 0) {
      lines.push(
        "",
        `Remembered years stated: ${depth.earliestRememberedYear} to ${depth.latestRememberedYear}, ` +
          `median calendar-year distance ${depth.medianDistanceYears} ${plural(depth.medianDistanceYears ?? 0, "year", "years")} ` +
          `across ${depth.datedEntries} dated ${plural(depth.datedEntries, "entry", "entries")}.`,
      );
    }
    lines.push(
      "",
      `Sensory word-list hits on ${depth.sensoryEntries} of ${depth.memoryEntries} entries; ` +
        `uncertainty wording on ${depth.uncertaintyEntries}, certainty wording on ${depth.certaintyEntries}, ` +
        `both on ${depth.bothWordingEntries}. Wording counts only.`,
    );
    if (depth.moodCoTags.length > 0) {
      lines.push("", "Mood words tagged on the same entries (counts only):");
      for (const mood of depth.moodCoTags.slice(0, 12)) {
        lines.push(
          `- ${mood.label}: ${mood.entries} of ${depth.moodTaggedEntries} mood-tagged memory entries`,
        );
      }
    }
    if (depth.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of depth.periods) {
        lines.push(
          `- ${period.label}: ${period.memoryEntries} memory ${plural(period.memoryEntries, "entry", "entries")} ` +
            `on ${period.memoryDays} ${plural(period.memoryDays, "day", "days")}` +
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
