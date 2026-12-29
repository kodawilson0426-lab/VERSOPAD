/*
 * VersoPad dream depth (wave 18, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the writer's dream-log entries over time:
 * how many entries the writer marked as dream writing, on how many
 * days, which motifs, people, places, kinds, and waking feelings
 * the writer named in tags and how those names recur, which dream
 * night and recording delay the writer stated, which dream prompts
 * were used, and — on entries already marked — how the writing is
 * worded: sensory word-list hits, recall-gap, transition, waking,
 * and lucidity phrases.
 *
 * Descriptive only, by design:
 * - An entry is a dream entry here ONLY when the writer marked it:
 *   a `dream: true` field, writer-named motifs (`dreamMotifs` /
 *   `dreamOf` field or `dream:` / `motif:` tags), a bare `dream` /
 *   `dream-log` / `nightmare` / `lucid-dream` tag, the dream-log
 *   method id, or a dream prompt id. Titles and body text are never
 *   scanned to decide this — an entry full of "last night I dreamed"
 *   but no mark reads as unmarked, and an explicit `dream: false`
 *   field overrides every other mark. Kind, person, place, waking-
 *   feeling, recall, and clarity marks enrich a marked entry; on
 *   their own they do not mark one, because they fit plenty of
 *   writing that is not a dream record. Motifs and other names are
 *   the writer's own tag words, normalized only for case and
 *   spacing; they are never inferred, merged, or reworded, so
 *   "flying" and "flight" stay two names until the writer says
 *   otherwise.
 * - There is NO dream interpretation anywhere in this file: no
 *   symbol dictionary, no meaning assigned to a motif, no prophecy,
 *   no diagnosis, and no sleep-health claim. A motif named again is
 *   counted as the writer naming it again — nothing here says why
 *   it returned or what it signifies. There is likewise no dream
 *   score, vividness grade, recall-quality rating, or quality
 *   ranking. Clarity and recall values are the writer's own stated
 *   marks, distributed as stated; sensory and phrase counts are
 *   hits against small authored English lists, labelled as such —
 *   they undercount other languages and metaphorical uses slip
 *   through both ways. Lucidity phrases ("I knew I was dreaming")
 *   are wording counts only and never classify an entry as lucid;
 *   only the writer's own kind mark does that. More entries, longer
 *   entries, or more named motifs are counts, not verdicts.
 * - The dream night is only what the writer stated (`dream-night`).
 *   Recording lag is a calendar-day difference between that night
 *   and the entry's day, labelled as such, never an exact elapsed
 *   time, and nothing about sleep duration or timing is derived
 *   from it. A stated night after the entry's own day is counted
 *   and set aside, not silently used.
 * - No streaks and no schedule: days add up and stay counted,
 *   quiet stretches subtract nothing, and a motif named again after
 *   a long gap is counted as a return — the writer naming the same
 *   motif again — never as something that lapsed. An unmarked day
 *   says nothing about whether the writer dreamed.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its marks, tags, names, and text are never read, so it cannot
 *   be counted as a dream entry here; every exclusion is counted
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
import { JOURNAL_METHODS } from "./journalDepth";
import {
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";

export const DREAM_DEPTH_DISCLAIMER =
  "These patterns only count entries you marked as dream writing — how many, on which days, " +
  "the motifs, people, places, kinds, and waking feelings you named, the dream night, recall, " +
  "and clarity marks you stated, and wording counts (sensory word-list hits, recall-gap, " +
  "transition, waking, and lucidity phrases). They do not interpret dreams, assign meaning to " +
  "motifs, score vividness or recall, or make any sleep-health claim.";

export const DREAM_DEPTH_DEFAULT_MAX_PROFILES = 200;
export const DREAM_DEPTH_DEFAULT_MAX_LABELS = 24;
const MAX_PERIODS = 366;
const MAX_MOTIF_PAIRS = 12;
/** Quiet days before a motif's reappearance counts as a return. */
export const DREAM_DEPTH_DEFAULT_MOTIF_RETURN_QUIET_DAYS = 90;

/** The authored dream-log method id (journalDepth catalog). */
export const DREAM_METHOD_ID = "dream-log";

// ---------------------------------------------------------------------------
// the dream prompt bank (derived, never hand-copied)
// ---------------------------------------------------------------------------

/**
 * Prompt ids that mark an entry as dream writing: the dream-log
 * method's prompts from the journal method catalog. The morning
 * free-writing prompt that mentions dreaming is not included — it
 * belongs to its own practice, and only the writer's own dream
 * mark can also count such an entry here.
 */
export const DREAM_PROMPT_IDS: readonly string[] = Object.freeze([
  ...new Set(
    JOURNAL_METHODS.filter((method) => method.id === DREAM_METHOD_ID).flatMap(
      (method) => method.prompts.map((prompt) => prompt.id),
    ),
  ),
]);

const DREAM_PROMPT_ID_SET = new Set(DREAM_PROMPT_IDS);

/** True when `promptId` is one of the authored dream prompts. */
export function isDreamPromptId(promptId: string): boolean {
  return DREAM_PROMPT_ID_SET.has(promptId);
}

// ---------------------------------------------------------------------------
// input contract: writer-applied dream marks
// ---------------------------------------------------------------------------

/**
 * An entry as dream depth reads it. Every dream signal is
 * writer-applied: the `dream` / `dreamMotifs` / `dreamOf` /
 * `dreamPeople` / `dreamPlaces` / `dreamKinds` / `wakingFeelings` /
 * `dreamNight` / `recordedAfter` / `recall` / `clarity` /
 * `promptId` fields, or tags (`dream`, `dream:<motif>`,
 * `motif:<label>`, `person:<label>`, `place:<label>`,
 * `dream-kind:<label>`, `waking-feeling:<label>`,
 * `dream-night:<yyyy-mm-dd>`, `recorded-after:<label>`,
 * `recall:<label>`, `clarity:<1-5>`, `method:<id>`,
 * `prompt:<id>`). `methodId`, `mood`, and `energy` ride along from
 * the depth-2 contract. Body text is counted for wording only on
 * entries the writer already marked; it never creates a mark.
 */
export interface DreamEntry extends JournalDepth2Entry {
  /** Explicit writer mark. `false` overrides every other mark. */
  dream?: boolean;
  /** Writer-named motifs: images/themes, in their words. Marks. */
  dreamMotifs?: string | readonly string[];
  /** Alias for `dreamMotifs` (the dream was "of" these). Marks. */
  dreamOf?: string | readonly string[];
  /** Writer-named people in the dream. Enriches; does not mark. */
  dreamPeople?: string | readonly string[];
  /** Writer-named places in the dream. Enriches; does not mark. */
  dreamPlaces?: string | readonly string[];
  /**
   * Writer-named kinds ("lucid", "nightmare", "recurring",
   * "fragment", or their own word). Enriches; does not mark.
   */
  dreamKinds?: string | readonly string[];
  /** Writer-named feeling(s) on waking. Enriches; does not mark. */
  wakingFeelings?: string | readonly string[];
  /** Writer-stated dream night: "2026-12-27" (a date key). */
  dreamNight?: string;
  /**
   * Writer-stated recording delay in their own word
   * ("on-waking", "later-that-day", "days-later", …).
   */
  recordedAfter?: string;
  /** Writer-stated recall in their own word ("fragment", "most", …). */
  recall?: string;
  /** Writer-stated clarity mark, whole number 1–5. Their scale. */
  clarity?: number;
  promptId?: string;
}

export type DreamMarkSource = "field" | "motif" | "tag" | "method" | "prompt";

export interface DreamMarks {
  isDream: boolean;
  sources: DreamMarkSource[];
  /** Writer-named motifs, normalized, deduplicated, in named order. */
  motifs: string[];
  people: string[];
  places: string[];
  kinds: string[];
  wakingFeelings: string[];
  /** First valid writer-stated dream night (date key), or null. */
  night: string | null;
  /** First valid writer-stated recording-delay word, or null. */
  recordedAfter: string | null;
  /** First valid writer-stated recall word, or null. */
  recall: string | null;
  /** First valid writer-stated clarity mark (1–5), or null. */
  clarity: number | null;
  methodId: string | null;
  promptIds: string[];
  dreamPromptIds: string[];
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
  /** Extra valid single-value marks beyond the first (first wins). */
  extraTags: string[];
}

function parseClarity(raw: unknown): number | null {
  const value =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d{1,2}$/.test(raw.trim())
        ? Number(raw.trim())
        : NaN;
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
}

/** Tag a UI can store for a dream mark, optionally with a motif. */
export function dreamTagFor(motif?: string): string | null {
  if (motif === undefined) return "dream";
  const label = normalizeMoodLabel(motif);
  return label ? `dream:${label}` : null;
}

export function dreamMotifTagFor(motif: string): string | null {
  const label = normalizeMoodLabel(motif);
  return label ? `motif:${label}` : null;
}

export function dreamPersonTagFor(person: string): string | null {
  const label = normalizeMoodLabel(person);
  return label ? `person:${label}` : null;
}

export function dreamPlaceTagFor(place: string): string | null {
  const label = normalizeMoodLabel(place);
  return label ? `place:${label}` : null;
}

export function dreamKindTagFor(kind: string): string | null {
  const label = normalizeMoodLabel(kind);
  return label ? `dream-kind:${label}` : null;
}

export function wakingFeelingTagFor(feeling: string): string | null {
  const label = normalizeMoodLabel(feeling);
  return label ? `waking-feeling:${label}` : null;
}

export function dreamNightTagFor(night: string): string | null {
  return typeof night === "string" && isDateKey(night.trim())
    ? `dream-night:${night.trim()}`
    : null;
}

export function recordedAfterTagFor(recordedAfter: string): string | null {
  const label = normalizeMoodLabel(recordedAfter);
  return label ? `recorded-after:${label}` : null;
}

export function recallTagFor(recall: string): string | null {
  const label = normalizeMoodLabel(recall);
  return label ? `recall:${label}` : null;
}

export function dreamClarityTagFor(clarity: number): string | null {
  const parsed = parseClarity(clarity);
  return parsed === null ? null : `clarity:${parsed}`;
}

/**
 * Bare tags that mark an entry as dream writing. `nightmare` and
 * `lucid-dream` also name a kind, in the writer's own tag word;
 * that kind is recorded alongside the mark.
 */
const BARE_DREAM_TAGS = new Map<string, string | null>([
  ["dream", null],
  ["dream-log", null],
  ["nightmare", "nightmare"],
  ["lucid-dream", "lucid"],
]);

/**
 * Read the writer's explicit dream marks off one entry. Only the
 * fields and namespaced/bare tags in the contract above are
 * consulted — title and body text are never scanned. Private or
 * locked entries return empty with `withheldPrivate: true`, even
 * if the caller passes fields or tags for them. An explicit
 * `dream: false` field overrides every other mark: motifs and
 * sources come back empty (people/place/kind/feeling/night/recall/
 * clarity are still reported, as they describe the entry either
 * way, but the entry is not counted as dream writing).
 */
export function extractDreamMarks(entry: DreamEntry): DreamMarks {
  const empty: DreamMarks = {
    isDream: false,
    sources: [],
    motifs: [],
    people: [],
    places: [],
    kinds: [],
    wakingFeelings: [],
    night: null,
    recordedAfter: null,
    recall: null,
    clarity: null,
    methodId: null,
    promptIds: [],
    dreamPromptIds: [],
    withheldPrivate: false,
    invalidTags: [],
    extraTags: [],
  };
  if (isPrivateForAnalytics(entry)) return { ...empty, withheldPrivate: true };

  const motifs: string[] = [];
  const people: string[] = [];
  const places: string[] = [];
  const kinds: string[] = [];
  const wakingFeelings: string[] = [];
  const promptIds: string[] = [];
  const invalidTags: string[] = [];
  const extraTags: string[] = [];
  let methodId: string | null = null;
  let night: string | null = null;
  let recordedAfter: string | null = null;
  let recall: string | null = null;
  let clarity: number | null = null;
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
  const addSingleLabel = (
    current: string | null,
    raw: unknown,
    source: string,
    set: (label: string) => void,
  ) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (current !== null) extraTags.push(source);
    else set(label);
  };
  const addNight = (raw: unknown, source: string) => {
    if (typeof raw !== "string" || !isDateKey(raw.trim())) {
      invalidTags.push(source);
    } else if (night !== null) extraTags.push(source);
    else night = raw.trim();
  };
  const addClarity = (raw: unknown, source: string) => {
    const parsed = parseClarity(raw);
    if (parsed === null) invalidTags.push(source);
    else if (clarity !== null) extraTags.push(source);
    else clarity = parsed;
  };

  if (entry.dream !== undefined) {
    if (entry.dream === true) fieldMarked = true;
    else if (entry.dream !== false) invalidTags.push("dream (field)");
  }
  addLabels(motifs, entry.dreamMotifs, "dreamMotifs (field)");
  addLabels(motifs, entry.dreamOf, "dreamOf (field)");
  addLabels(people, entry.dreamPeople, "dreamPeople (field)");
  addLabels(places, entry.dreamPlaces, "dreamPlaces (field)");
  addLabels(kinds, entry.dreamKinds, "dreamKinds (field)");
  addLabels(wakingFeelings, entry.wakingFeelings, "wakingFeelings (field)");
  if (entry.dreamNight !== undefined) addNight(entry.dreamNight, "dreamNight (field)");
  if (entry.recordedAfter !== undefined) {
    addSingleLabel(recordedAfter, entry.recordedAfter, "recordedAfter (field)", (l) => {
      recordedAfter = l;
    });
  }
  if (entry.recall !== undefined) {
    addSingleLabel(recall, entry.recall, "recall (field)", (l) => {
      recall = l;
    });
  }
  if (entry.clarity !== undefined) addClarity(entry.clarity, "clarity (field)");
  if (entry.promptId !== undefined) addPrompt(entry.promptId, "promptId (field)");
  if (entry.methodId !== undefined) {
    const label = normalizeMoodLabel(entry.methodId);
    if (!label) invalidTags.push("methodId (field)");
    else methodId = label;
  }

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const bareKind = BARE_DREAM_TAGS.get(tag.toLowerCase());
    if (bareKind !== undefined) {
      bareTagMarked = true;
      if (bareKind !== null && !kinds.includes(bareKind)) kinds.push(bareKind);
      continue;
    }
    const match =
      /^(dream-of|dream|dream-motif|motif|dream-person|person|people|dream-place|place|dream-kind|kind|waking-feeling|feeling-on-waking|dream-night|recorded-after|recorded|recall|clarity|method|prompt)\s*[:=]\s*(.*)$/i.exec(
        tag,
      );
    if (!match) continue; // an ordinary tag; not ours to interpret
    const kind = match[1].toLowerCase();
    const value = match[2];
    if (kind === "dream" || kind === "dream-of" || kind === "motif" || kind === "dream-motif") {
      addLabel(motifs, value, tag);
    } else if (kind === "person" || kind === "people" || kind === "dream-person") {
      addLabel(people, value, tag);
    } else if (kind === "place" || kind === "dream-place") {
      addLabel(places, value, tag);
    } else if (kind === "kind" || kind === "dream-kind") {
      addLabel(kinds, value, tag);
    } else if (kind === "waking-feeling" || kind === "feeling-on-waking") {
      addLabel(wakingFeelings, value, tag);
    } else if (kind === "dream-night") addNight(value, tag);
    else if (kind === "recorded-after" || kind === "recorded") {
      addSingleLabel(recordedAfter, value, tag, (l) => {
        recordedAfter = l;
      });
    } else if (kind === "recall") {
      addSingleLabel(recall, value, tag, (l) => {
        recall = l;
      });
    } else if (kind === "clarity") addClarity(value, tag);
    else if (kind === "prompt") addPrompt(value, tag);
    else if (methodId === null) {
      const label = normalizeMoodLabel(value);
      if (!label) invalidTags.push(tag);
      else methodId = label;
    }
  }

  const dreamPromptIds = promptIds.filter((id) => DREAM_PROMPT_ID_SET.has(id));
  const shared = {
    people,
    places,
    kinds,
    wakingFeelings,
    night,
    recordedAfter,
    recall,
    clarity,
    methodId,
    promptIds,
    dreamPromptIds,
    withheldPrivate: false,
    invalidTags,
    extraTags,
  };

  if (entry.dream === false) {
    // The writer explicitly unmarked this entry; that word stands.
    return { ...empty, ...shared };
  }

  const sources: DreamMarkSource[] = [];
  if (fieldMarked) sources.push("field");
  if (motifs.length > 0) sources.push("motif");
  if (bareTagMarked) sources.push("tag");
  if (methodId === DREAM_METHOD_ID) sources.push("method");
  if (dreamPromptIds.length > 0) sources.push("prompt");

  return { isDream: sources.length > 0, sources, motifs, ...shared };
}

/** True when the writer marked this entry as dream writing. */
export function isDreamEntry(entry: DreamEntry): boolean {
  return extractDreamMarks(entry).isDream;
}

// ---------------------------------------------------------------------------
// per-entry text profile (wording counts, marked entries only)
// ---------------------------------------------------------------------------

export type DreamSense = "sight" | "sound" | "smell" | "taste" | "touch";

export const DREAM_SENSE_LABELS: Readonly<Record<DreamSense, string>> =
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
 * nothing about how vivid the dream was.
 */
export const DREAM_SENSE_WORDS: Readonly<
  Record<DreamSense, readonly string[]>
> = Object.freeze({
  sight: Object.freeze([
    "saw", "see", "seen", "looked", "looking", "watched", "watching",
    "light", "shadow", "shadows", "bright", "dark", "darkness", "color",
    "colors", "colour", "colours", "red", "blue", "green", "yellow",
    "orange", "purple", "pink", "white", "black", "golden", "glowed",
    "glowing", "shine", "shining", "sparkled", "dim", "pale", "vivid",
    "mirror", "window", "door", "stairs", "sky", "moon", "stars",
  ]),
  sound: Object.freeze([
    "heard", "hear", "sound", "sounds", "voice", "voices", "music",
    "song", "songs", "laugh", "laughed", "laughing", "laughter", "whisper",
    "whispered", "shouted", "shouting", "screamed", "quiet", "silence",
    "silent", "rang", "ringing", "humming", "hummed", "sang", "singing",
    "noise", "loud", "echo", "creaked", "slammed", "buzzing", "alarm",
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
    "hugged", "shivering", "sweating", "sticky", "scratchy", "falling",
    "flying", "floating", "weightless",
  ]),
});

const SENSE_SETS: Readonly<Record<DreamSense, ReadonlySet<string>>> = {
  sight: new Set(DREAM_SENSE_WORDS.sight),
  sound: new Set(DREAM_SENSE_WORDS.sound),
  smell: new Set(DREAM_SENSE_WORDS.smell),
  taste: new Set(DREAM_SENSE_WORDS.taste),
  touch: new Set(DREAM_SENSE_WORDS.touch),
};
const SENSES = Object.keys(SENSE_SETS) as DreamSense[];

/**
 * Recall-gap wording: phrases where the writer marks part of the
 * record as missing or fading. Counted as wording only — a gap
 * marked honestly is part of the record, and its absence proves
 * nothing about how much was recalled.
 */
export const DREAM_RECALL_GAP_PHRASES: readonly string[] = Object.freeze([
  "i don't remember", "i do not remember", "can't remember",
  "cannot remember", "don't remember", "only remember",
  "all i remember", "that's all i remember", "fragment", "fragments",
  "faded", "fading", "blurry", "fuzzy", "vaguely", "not sure",
  "something like", "or was it", "missing", "blank", "gone now",
  "slipping away", "hard to hold", "half-remember", "half remember",
]);

/**
 * Transition wording: phrases where the scene shifts or the
 * impossible is stated plainly. Counted as wording only — they
 * describe how the record is written, not what the dream means.
 */
export const DREAM_TRANSITION_PHRASES: readonly string[] = Object.freeze([
  "suddenly", "then suddenly", "turned into", "became", "was also",
  "were also", "somehow", "next thing", "scene changed", "shifted",
  "appeared", "disappeared", "without warning", "out of nowhere",
  "at the same time", "both at once", "changed into", "melted into",
  "opened into", "led into",
]);

/** Waking wording: phrases framing the return to waking. */
export const DREAM_WAKING_PHRASES: readonly string[] = Object.freeze([
  "woke up", "i woke", "then i woke", "on waking", "when i woke",
  "opened my eyes", "alarm went off", "the alarm", "sat up in bed",
  "heart was pounding", "heart pounding", "back in my room",
]);

/**
 * Lucidity wording: phrases where the writer words awareness of
 * dreaming inside the record. Counted as wording only — this
 * never classifies an entry as lucid; only the writer's own kind
 * mark does that.
 */
export const DREAM_LUCIDITY_PHRASES: readonly string[] = Object.freeze([
  "knew i was dreaming", "realized i was dreaming",
  "realised i was dreaming", "i was dreaming", "this is a dream",
  "it's a dream", "it was a dream", "in the dream i knew",
  "became lucid", "went lucid",
]);

export type DreamShape =
  | "single-line"
  | "itemized"
  | "multi-paragraph"
  | "dialogue-bearing"
  | "fragmentary-wording"
  | "transition-bearing"
  | "waking-close"
  | "question-closing";

export const DREAM_SHAPE_LABELS: Readonly<Record<DreamShape, string>> =
  Object.freeze({
    "single-line": "Single line",
    itemized: "Itemized (list lines)",
    "multi-paragraph": "Multiple paragraphs",
    "dialogue-bearing": "Contains quoted speech",
    "fragmentary-wording": "Recall-gap wording present",
    "transition-bearing": "Scene-transition wording present",
    "waking-close": "Waking wording in the closing sentence",
    "question-closing": "Closes with a question",
  });

export interface DreamSenseCount {
  sense: DreamSense;
  label: string;
  /** Word-list hits in the text. */
  hits: number;
  /** Distinct list words hit. */
  distinctWords: number;
}

export interface DreamTextProfile {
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
  senses: DreamSenseCount[];
  /** Senses with at least one word-list hit, 0–5. */
  sensesPresent: number;
  recallGapPhrases: number;
  transitionPhrases: number;
  wakingPhrases: number;
  lucidityPhrases: number;
  shapes: DreamShape[];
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
 * at each position, non-overlapping — so "then suddenly" counts
 * once, not also as "suddenly" inside it.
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
 * symbolism, sentiment, or truth. Takes raw text, so callers must
 * not pass a private entry's body; `profileDreamEntry` is the
 * guarded entry-level version.
 */
export function profileDreamText(bodyText: string | undefined): DreamTextProfile {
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
  let lastSentence = "";
  for (const match of text.matchAll(/[^.!?…]+(?:[.!?…]+|$)/g)) {
    const raw = match[0].trim();
    if (!raw || tokenize(raw).length === 0) continue;
    sentences++;
    const isQuestion = /\?[.!?…]*["'”’)\]]*$/.test(raw);
    if (isQuestion) questions++;
    if (/![.!?…]*["'”’)\]]*$/.test(raw)) exclamations++;
    lastIsQuestion = isQuestion;
    lastSentence = raw;
  }

  const quotedSpans =
    (text.match(/"[^"\n]+"/g)?.length ?? 0) +
    (text.match(/“[^”\n]+”/g)?.length ?? 0);

  const senses: DreamSenseCount[] = SENSES.map((sense) => {
    const set = SENSE_SETS[sense];
    const distinct = new Set<string>();
    let hits = 0;
    for (const token of tokens) {
      if (set.has(token)) {
        hits++;
        distinct.add(token);
      }
    }
    return { sense, label: DREAM_SENSE_LABELS[sense], hits, distinctWords: distinct.size };
  });

  const recallGapPhrases = countPhrases(tokens, DREAM_RECALL_GAP_PHRASES);
  const transitionPhrases = countPhrases(tokens, DREAM_TRANSITION_PHRASES);
  const wakingPhrases = countPhrases(tokens, DREAM_WAKING_PHRASES);
  const lucidityPhrases = countPhrases(tokens, DREAM_LUCIDITY_PHRASES);
  const wakingClose =
    sentences > 0 &&
    countPhrases(tokenize(lastSentence), DREAM_WAKING_PHRASES) > 0;

  const shapes: DreamShape[] = [];
  if (tokens.length > 0 && nonEmpty.length === 1) shapes.push("single-line");
  if (listItems >= 2) shapes.push("itemized");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
  if (quotedSpans > 0) shapes.push("dialogue-bearing");
  if (recallGapPhrases > 0) shapes.push("fragmentary-wording");
  if (transitionPhrases > 0) shapes.push("transition-bearing");
  if (wakingClose) shapes.push("waking-close");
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
    recallGapPhrases,
    transitionPhrases,
    wakingPhrases,
    lucidityPhrases,
    shapes,
  };
}

export interface DreamEntryProfile {
  entryId: string;
  marks: DreamMarks;
  /**
   * Text profile, or null when the entry is private/locked (text
   * never read) or not writer-marked as dream writing.
   */
  profile: DreamTextProfile | null;
  withheldPrivate: boolean;
}

/** Guarded single-entry profile: see `DreamEntryProfile.profile`. */
export function profileDreamEntry(entry: DreamEntry): DreamEntryProfile {
  const marks = extractDreamMarks(entry);
  if (marks.withheldPrivate) {
    return { entryId: entry.id, marks, profile: null, withheldPrivate: true };
  }
  return {
    entryId: entry.id,
    marks,
    profile: marks.isDream ? profileDreamText(entry.bodyText) : null,
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface DreamLengthBand {
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
  entries: number;
  share: number;
}

export const DREAM_LENGTH_BANDS: ReadonlyArray<{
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

/** Trace of one writer-named label (motif, person, place, kind, feeling). */
export interface DreamLabelTrace {
  label: string;
  entries: number;
  days: number;
  /** Share of entries carrying this kind of label, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /**
   * Times the label was named again after at least the return
   * quiet window. A return is counted, never framed as a lapse,
   * and never interpreted.
   */
  returnsAfterQuiet: number;
  longestGapDays: number | null;
}

export interface DreamLagBand {
  key: string;
  label: string;
  minDays: number;
  maxDays: number | null;
  entries: number;
  share: number;
}

/** Calendar-day lag from stated dream night to entry day. */
export const DREAM_LAG_BANDS: ReadonlyArray<{
  key: string;
  label: string;
  minDays: number;
  maxDays: number | null;
}> = Object.freeze([
  { key: "same-day", label: "Written the same calendar day", minDays: 0, maxDays: 0 },
  { key: "next-day", label: "Written the next calendar day", minDays: 1, maxDays: 1 },
  { key: "2-3", label: "2–3 days after the stated night", minDays: 2, maxDays: 3 },
  { key: "4-7", label: "4–7 days after the stated night", minDays: 4, maxDays: 7 },
  { key: "8+", label: "8+ days after the stated night", minDays: 8, maxDays: null },
]);

export interface DreamSenseTotal {
  sense: DreamSense;
  label: string;
  /** Dream entries with at least one word-list hit for this sense. */
  entries: number;
  share: number;
  hits: number;
}

export interface DreamPromptUse {
  promptId: string;
  isDreamPrompt: boolean;
  entries: number;
  firstSeen: string;
  lastSeen: string;
}

export interface DreamMethodUse {
  methodId: string;
  entries: number;
  share: number;
  firstSeen: string;
  lastSeen: string;
}

/** Distribution of one writer-stated single-value word. */
export interface DreamWordUse {
  label: string;
  entries: number;
  /** Share of entries carrying this mark, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
}

export interface DreamClarityUse {
  /** The writer's own 1–5 mark, as stated. */
  clarity: number;
  entries: number;
  share: number;
}

export interface DreamMoodCoTag {
  label: string;
  entries: number;
  share: number;
}

export interface DreamPeriod {
  key: string;
  label: string;
  start: string;
  end: string;
  entries: number;
  countedEntries: number;
  privateEntries: number;
  dreamEntries: number;
  dreamDays: number;
  words: number;
  meanWords: number;
  motifTaggedEntries: number;
  distinctMotifs: number;
  nightDatedEntries: number;
  sensoryEntries: number;
  recallGapEntries: number;
}

export interface DreamComparison {
  splitDate: string;
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  earlierMotifTaggedShare: number;
  laterMotifTaggedShare: number;
  earlierSensoryShare: number;
  laterSensoryShare: number;
  earlierRecallGapShare: number;
  laterRecallGapShare: number;
  earlierMeanLagDays: number | null;
  laterMeanLagDays: number | null;
}

export interface DreamProfilePoint {
  entryId: string;
  dateKey: string;
  profile: DreamTextProfile;
  motifs: string[];
  people: string[];
  places: string[];
  kinds: string[];
  wakingFeelings: string[];
  night: string | null;
  /** Calendar-day lag, or null when undated / future-dated. */
  lagDays: number | null;
  recordedAfter: string | null;
  recall: string | null;
  clarity: number | null;
  sources: DreamMarkSource[];
  methodId: string | null;
  promptIds: string[];
}

export interface DreamDepth {
  from: string | null;
  to: string | null;
  entriesInRange: number;
  countedEntries: number;
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  invalidTagCount: number;
  dreamEntries: number;
  unmarkedEntries: number;
  dreamShare: number;
  dreamDays: number;
  firstDreamDay: string | null;
  lastDreamDay: string | null;
  spanDays: number;
  sourceCounts: Array<{ source: DreamMarkSource; entries: number }>;
  emptyEntries: number;
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  lengthBands: DreamLengthBand[];
  shapes: Array<{ shape: DreamShape; label: string; entries: number; share: number }>;
  dialogueEntries: number;
  totalQuotedSpans: number;
  motifTaggedEntries: number;
  motifUntaggedEntries: number;
  distinctMotifs: number;
  motifsNamedOnce: number;
  recurringMotifs: number;
  motifs: DreamLabelTrace[];
  truncatedMotifs: number;
  motifCoOccurrence: Array<{ first: string; second: string; count: number }>;
  personTaggedEntries: number;
  distinctPeople: number;
  people: DreamLabelTrace[];
  truncatedPeople: number;
  placeTaggedEntries: number;
  distinctPlaces: number;
  places: DreamLabelTrace[];
  truncatedPlaces: number;
  kindTaggedEntries: number;
  distinctKinds: number;
  kinds: DreamLabelTrace[];
  truncatedKinds: number;
  wakingFeelingTaggedEntries: number;
  distinctWakingFeelings: number;
  wakingFeelings: DreamLabelTrace[];
  truncatedWakingFeelings: number;
  /** Entries with a usable writer-stated dream night. */
  nightDatedEntries: number;
  /** Entries whose stated night is after the entry day. */
  futureNightEntries: number;
  earliestNight: string | null;
  latestNight: string | null;
  medianLagDays: number | null;
  meanLagDays: number | null;
  maxLagDays: number | null;
  lagBands: DreamLagBand[];
  /** Writer-stated recording-delay words, as stated. */
  recordedAfterTaggedEntries: number;
  recordedAfterUses: DreamWordUse[];
  /** Writer-stated recall words, as stated. Never graded. */
  recallTaggedEntries: number;
  recallUses: DreamWordUse[];
  /** Writer-stated clarity marks (their own 1–5 scale). */
  clarityTaggedEntries: number;
  clarityUses: DreamClarityUse[];
  meanClarity: number | null;
  medianClarity: number | null;
  senses: DreamSenseTotal[];
  /** Entries with at least one sensory word-list hit. */
  sensoryEntries: number;
  sensoryShare: number;
  meanSensesPresent: number;
  recallGapEntries: number;
  totalRecallGapPhrases: number;
  transitionEntries: number;
  totalTransitionPhrases: number;
  wakingEntries: number;
  totalWakingPhrases: number;
  /** Lucidity wording only; never a lucid classification. */
  lucidityWordingEntries: number;
  totalLucidityPhrases: number;
  methodTaggedEntries: number;
  methods: DreamMethodUse[];
  promptTaggedEntries: number;
  prompts: DreamPromptUse[];
  /** Writer mood words on dream entries: co-occurrence counts only. */
  moodTaggedEntries: number;
  moodCoTags: DreamMoodCoTag[];
  energyTaggedEntries: number;
  energyCoTags: DreamMoodCoTag[];
  periods: DreamPeriod[];
  truncatedPeriods: number;
  comparison: DreamComparison | null;
  profiles: DreamProfilePoint[];
  truncatedProfiles: number;
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface DreamDepthOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  /** Safety cap on shown labels per kind (most-named kept). Default 24. */
  maxLabels?: number;
  /** Quiet days before a motif re-naming counts as a return. Default 90. */
  motifReturnQuietDays?: number;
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

interface DreamItem {
  entry: DreamEntry;
  dateKey: string;
  marks: DreamMarks;
  profile: DreamTextProfile;
  moods: string[];
  energyLabel: string | null;
  lagDays: number | null;
  futureNight: boolean;
}

function labelTraces(
  items: readonly DreamItem[],
  labelsOf: (item: DreamItem) => string[],
  taggedEntries: number,
  returnQuietDays: number,
  maxLabels: number,
): { traces: DreamLabelTrace[]; distinct: number; truncated: number } {
  const appearances = new Map<string, DreamItem[]>();
  for (const item of items) {
    for (const label of labelsOf(item)) {
      const list = appearances.get(label);
      if (list) list.push(item);
      else appearances.set(label, [item]);
    }
  }
  const all: DreamLabelTrace[] = [...appearances.entries()]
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

function wordUses(
  items: readonly DreamItem[],
  wordOf: (item: DreamItem) => string | null,
): DreamWordUse[] {
  const tagged = items.filter((item) => wordOf(item) !== null);
  const labels = [...new Set(tagged.map((item) => wordOf(item)!))];
  return labels
    .map((label) => {
      const uses = tagged.filter((item) => wordOf(item) === label);
      return {
        label,
        entries: uses.length,
        share: tagged.length > 0 ? round4(uses.length / tagged.length) : 0,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));
}

/**
 * Descriptive dream-writing patterns over the writer's entries.
 * Range defaults to the first-to-last entry day in range; `from` /
 * `to` (inclusive date keys) narrow or widen it, and months between
 * are shown even when empty. Future-dated and dateless entries are
 * excluded and counted; private entries are counted as written with
 * their marks and text unread, so they never add to the dream
 * counts. Aggregates always cover every marked entry, even when
 * shown profiles, labels, or months are truncated by their caps.
 */
export function dreamDepth(
  entries: readonly DreamEntry[],
  options: DreamDepthOptions = {},
): DreamDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    DREAM_DEPTH_DEFAULT_MAX_PROFILES,
    1,
    10_000,
  );
  const maxLabels = clampInt(
    options.maxLabels,
    DREAM_DEPTH_DEFAULT_MAX_LABELS,
    1,
    10_000,
  );
  const returnQuietDays = clampInt(
    options.motifReturnQuietDays,
    DREAM_DEPTH_DEFAULT_MOTIF_RETURN_QUIET_DAYS,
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
  const items: DreamItem[] = [];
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
    const marks = extractDreamMarks(entry);
    invalidTagCount += marks.invalidTags.length;
    if (!marks.isDream) continue;
    const moodEnergy = extractWriterMoodEnergy(entry);
    const futureNight = marks.night !== null && marks.night > key;
    items.push({
      entry,
      dateKey: key,
      marks,
      profile: profileDreamText(entry.bodyText),
      moods: moodEnergy.moods,
      energyLabel: moodEnergy.energyLabel,
      lagDays:
        marks.night !== null && !futureNight
          ? daysBetween(marks.night, key)
          : null,
      futureNight,
    });
  }
  items.sort(
    (a, b) =>
      a.entry.createdAt - b.entry.createdAt ||
      (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0),
  );
  rangeDates.sort();

  const dreamEntries = items.length;
  const from = fromBound ?? rangeDates[0] ?? null;
  const to = toBound ?? rangeDates[rangeDates.length - 1] ?? null;
  const dreamDaySet = new Set(items.map((item) => item.dateKey));
  const firstDreamDay = items[0]?.dateKey ?? null;
  const lastDreamDay = items[items.length - 1]?.dateKey ?? null;
  const spanDays =
    firstDreamDay && lastDreamDay
      ? daysBetween(firstDreamDay, lastDreamDay) + 1
      : 0;

  const sourceOrder: DreamMarkSource[] = ["field", "motif", "tag", "method", "prompt"];
  const sourceCounts = sourceOrder.map((source) => ({
    source,
    entries: items.filter((item) => item.marks.sources.includes(source)).length,
  }));

  const wordCounts = items.map((item) => item.profile.words);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const lengthBands: DreamLengthBand[] = DREAM_LENGTH_BANDS.map((band) => {
    const bandEntries = items.filter(
      (item) =>
        item.profile.words >= band.minWords &&
        (band.maxWords === null || item.profile.words <= band.maxWords),
    ).length;
    return {
      ...band,
      entries: bandEntries,
      share: dreamEntries > 0 ? round4(bandEntries / dreamEntries) : 0,
    };
  });

  const shapeCounts = new Map<DreamShape, number>();
  for (const item of items) {
    for (const shape of item.profile.shapes) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes = [...shapeCounts.entries()]
    .map(([shape, shapeEntries]) => ({
      shape,
      label: DREAM_SHAPE_LABELS[shape],
      entries: shapeEntries,
      share: dreamEntries > 0 ? round4(shapeEntries / dreamEntries) : 0,
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  // Writer-named labels: motifs, people, places, kinds, waking feelings.
  const motifTagged = items.filter((item) => item.marks.motifs.length > 0);
  const motifResult = labelTraces(
    items,
    (item) => item.marks.motifs,
    motifTagged.length,
    returnQuietDays,
    maxLabels,
  );
  const motifCounts = new Map<string, number>();
  for (const item of motifTagged) {
    for (const motif of item.marks.motifs) {
      motifCounts.set(motif, (motifCounts.get(motif) ?? 0) + 1);
    }
  }
  const pairCounts = new Map<string, number>();
  for (const item of motifTagged) {
    const named = [...item.marks.motifs].sort();
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const key = `${named[i]}\u0000${named[j]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const motifCoOccurrence = [...pairCounts.entries()]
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
    .slice(0, MAX_MOTIF_PAIRS);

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
  const kindTagged = items.filter((item) => item.marks.kinds.length > 0);
  const kindResult = labelTraces(
    items,
    (item) => item.marks.kinds,
    kindTagged.length,
    returnQuietDays,
    maxLabels,
  );
  const feelingTagged = items.filter(
    (item) => item.marks.wakingFeelings.length > 0,
  );
  const feelingResult = labelTraces(
    items,
    (item) => item.marks.wakingFeelings,
    feelingTagged.length,
    returnQuietDays,
    maxLabels,
  );

  // Writer-stated dream night, recording delay, recall, clarity.
  const nightDated = items.filter((item) => item.lagDays !== null);
  const lags = nightDated.map((item) => item.lagDays!);
  const nights = nightDated.map((item) => item.marks.night!).sort();
  const lagBands: DreamLagBand[] = DREAM_LAG_BANDS.map((band) => {
    const bandEntries = lags.filter(
      (days) =>
        days >= band.minDays &&
        (band.maxDays === null || days <= band.maxDays),
    ).length;
    return {
      ...band,
      entries: bandEntries,
      share: nightDated.length > 0 ? round4(bandEntries / nightDated.length) : 0,
    };
  });
  const recordedAfterUses = wordUses(items, (item) => item.marks.recordedAfter);
  const recallUses = wordUses(items, (item) => item.marks.recall);
  const clarityTagged = items.filter((item) => item.marks.clarity !== null);
  const clarities = clarityTagged.map((item) => item.marks.clarity!);
  const clarityUses: DreamClarityUse[] = [1, 2, 3, 4, 5]
    .map((clarity) => {
      const count = clarities.filter((value) => value === clarity).length;
      return {
        clarity,
        entries: count,
        share:
          clarityTagged.length > 0 ? round4(count / clarityTagged.length) : 0,
      };
    })
    .filter((use) => use.entries > 0);

  // Wording counts on marked entries.
  const senses: DreamSenseTotal[] = SENSES.map((sense) => {
    const withHits = items.filter(
      (item) => item.profile.senses.find((s) => s.sense === sense)!.hits > 0,
    );
    return {
      sense,
      label: DREAM_SENSE_LABELS[sense],
      entries: withHits.length,
      share: dreamEntries > 0 ? round4(withHits.length / dreamEntries) : 0,
      hits: items.reduce(
        (sum, item) =>
          sum + item.profile.senses.find((s) => s.sense === sense)!.hits,
        0,
      ),
    };
  });
  const sensory = items.filter((item) => item.profile.sensesPresent > 0);
  const recallGap = items.filter((item) => item.profile.recallGapPhrases > 0);
  const transition = items.filter((item) => item.profile.transitionPhrases > 0);
  const waking = items.filter((item) => item.profile.wakingPhrases > 0);
  const lucidityWording = items.filter(
    (item) => item.profile.lucidityPhrases > 0,
  );

  // Methods and prompts tagged on dream entries.
  const methodTagged = items.filter((item) => item.marks.methodId !== null);
  const methodIds = [...new Set(methodTagged.map((item) => item.marks.methodId!))];
  const methods: DreamMethodUse[] = methodIds
    .map((methodId) => {
      const uses = methodTagged.filter((item) => item.marks.methodId === methodId);
      return {
        methodId,
        entries: uses.length,
        share: dreamEntries > 0 ? round4(uses.length / dreamEntries) : 0,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.methodId.localeCompare(b.methodId));

  const promptTagged = items.filter((item) => item.marks.promptIds.length > 0);
  const promptIds = [...new Set(promptTagged.flatMap((item) => item.marks.promptIds))];
  const prompts: DreamPromptUse[] = promptIds
    .map((promptId) => {
      const uses = promptTagged.filter((item) =>
        item.marks.promptIds.includes(promptId),
      );
      return {
        promptId,
        isDreamPrompt: DREAM_PROMPT_ID_SET.has(promptId),
        entries: uses.length,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.promptId.localeCompare(b.promptId));

  const moodTagged = items.filter((item) => item.moods.length > 0);
  const moodLabels = [...new Set(moodTagged.flatMap((item) => item.moods))];
  const moodCoTags: DreamMoodCoTag[] = moodLabels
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
  const energyCoTags: DreamMoodCoTag[] = energyLabels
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
  const byMonth = new Map<string, DreamItem[]>();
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

  const periods: DreamPeriod[] = [];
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
        dreamEntries: monthItems.length,
        dreamDays: new Set(monthItems.map((item) => item.dateKey)).size,
        words: monthWords,
        meanWords:
          monthItems.length > 0 ? round2(monthWords / monthItems.length) : 0,
        motifTaggedEntries: monthItems.filter(
          (item) => item.marks.motifs.length > 0,
        ).length,
        distinctMotifs: new Set(
          monthItems.flatMap((item) => item.marks.motifs),
        ).size,
        nightDatedEntries: monthItems.filter((item) => item.lagDays !== null)
          .length,
        sensoryEntries: monthItems.filter(
          (item) => item.profile.sensesPresent > 0,
        ).length,
        recallGapEntries: monthItems.filter(
          (item) => item.profile.recallGapPhrases > 0,
        ).length,
      });
      cursor = nextCursor;
    }
  }

  // Earlier/later comparison over the dream span, sample-gated.
  let comparison: DreamComparison | null = null;
  if (firstDreamDay && lastDreamDay && dreamEntries >= 6 && spanDays >= 28) {
    const splitDate = addDays(firstDreamDay, Math.floor(spanDays / 2));
    const earlier = items.filter((item) => item.dateKey < splitDate);
    const later = items.filter((item) => item.dateKey >= splitDate);
    if (earlier.length >= 2 && later.length >= 2) {
      const side = (sideItems: DreamItem[]) => {
        const sideDated = sideItems.filter((item) => item.lagDays !== null);
        return {
          meanWords: round2(
            sideItems.reduce((sum, item) => sum + item.profile.words, 0) /
              sideItems.length,
          ),
          motifShare: round4(
            sideItems.filter((item) => item.marks.motifs.length > 0).length /
              sideItems.length,
          ),
          sensoryShare: round4(
            sideItems.filter((item) => item.profile.sensesPresent > 0).length /
              sideItems.length,
          ),
          recallGapShare: round4(
            sideItems.filter((item) => item.profile.recallGapPhrases > 0)
              .length / sideItems.length,
          ),
          meanLag:
            sideDated.length > 0
              ? round2(
                  sideDated.reduce((sum, item) => sum + item.lagDays!, 0) /
                    sideDated.length,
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
        earlierMotifTaggedShare: e.motifShare,
        laterMotifTaggedShare: l.motifShare,
        earlierSensoryShare: e.sensoryShare,
        laterSensoryShare: l.sensoryShare,
        earlierRecallGapShare: e.recallGapShare,
        laterRecallGapShare: l.recallGapShare,
        earlierMeanLagDays: e.meanLag,
        laterMeanLagDays: l.meanLag,
      };
    }
  }

  const truncatedProfiles = Math.max(0, dreamEntries - maxProfiles);
  const shown = truncatedProfiles > 0 ? items.slice(truncatedProfiles) : items;
  const profiles: DreamProfilePoint[] = shown.map((item) => ({
    entryId: item.entry.id,
    dateKey: item.dateKey,
    profile: item.profile,
    motifs: item.marks.motifs,
    people: item.marks.people,
    places: item.marks.places,
    kinds: item.marks.kinds,
    wakingFeelings: item.marks.wakingFeelings,
    night: item.marks.night,
    lagDays: item.lagDays,
    recordedAfter: item.marks.recordedAfter,
    recall: item.marks.recall,
    clarity: item.marks.clarity,
    sources: item.marks.sources,
    methodId: item.marks.methodId,
    promptIds: item.marks.promptIds,
  }));

  const observations: string[] = [];
  if (dreamEntries === 0) {
    observations.push(
      countedEntries === 0
        ? "No counted (non-private) entries in this range yet, so there is nothing marked as dream writing to count."
        : `None of the ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} in this range carries a dream mark. Unmarked entries say nothing either way — marking is the writer's call, and an unmarked day says nothing about whether you dreamed.`,
    );
  } else {
    observations.push(
      `${dreamEntries} of ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} ` +
        `(${Math.round((dreamEntries / Math.max(1, countedEntries)) * 100)}%) carry a dream mark, ` +
        `across ${dreamDaySet.size} ${plural(dreamDaySet.size, "day", "days")} ` +
        `from ${firstDreamDay} to ${lastDreamDay}. Days already written stay counted, whatever the quiet stretches between them.`,
    );
    if (motifTagged.length >= 3 && motifResult.traces.length > 0) {
      const top = motifResult.traces[0];
      const recurring = [...motifCounts.values()].filter((n) => n >= 2).length;
      const once = [...motifCounts.values()].filter((n) => n === 1).length;
      observations.push(
        `Motifs are named on ${motifTagged.length} of ${dreamEntries} dream entries, ` +
          `${motifResult.distinct} distinct ${plural(motifResult.distinct, "name", "names")} in your own tag words. ` +
          `The most-named is "${top.label}" on ${top.entries} ${plural(top.entries, "entry", "entries")} ` +
          `(${top.firstSeen} to ${top.lastSeen}); ${recurring} ${plural(recurring, "motif recurs", "motifs recur")} ` +
          `across entries and ${once} ${plural(once, "appears", "appear")} once. ` +
          `That is naming counted plainly — no meaning is assigned to any motif here.`,
      );
      const returned = motifResult.traces.filter((t) => t.returnsAfterQuiet > 0);
      if (returned.length > 0) {
        const example = returned[0];
        observations.push(
          `"${example.label}" was named again after a quiet stretch of at least ${returnQuietDays} days ` +
            `(${example.returnsAfterQuiet} ${plural(example.returnsAfterQuiet, "return", "returns")}, longest gap ${example.longestGapDays} days). ` +
            `A return is the same motif name coming back to the page, counted as such.`,
        );
      }
    }
    if (kindTagged.length >= 3 && kindResult.traces.length > 0) {
      const top = kindResult.traces[0];
      observations.push(
        `A kind is named on ${kindTagged.length} of ${dreamEntries} dream entries; ` +
          `"${top.label}" sits on ${top.entries} of those ${kindTagged.length}. ` +
          `Kinds are your own marks — wording alone never classifies an entry here.`,
      );
    }
    if (nightDated.length >= 3) {
      observations.push(
        `A dream night is stated on ${nightDated.length} of ${dreamEntries} dream entries, ` +
          `from ${nights[0]} to ${nights[nights.length - 1]}; ` +
          `the median calendar-day lag to the entry day is ${median(lags)} ${plural(median(lags), "day", "days")}. ` +
          `Those are the nights you stated, counted plainly.`,
      );
    }
    if (clarityTagged.length >= 3) {
      observations.push(
        `A clarity mark is stated on ${clarityTagged.length} of ${dreamEntries} dream entries, ` +
          `median ${median(clarities)} on your own 1–5 scale. Your marks, distributed as stated — not a grade.`,
      );
    }
    if (dreamEntries >= 5) {
      const topSense = [...senses].sort(
        (a, b) => b.entries - a.entries || a.sense.localeCompare(b.sense),
      )[0];
      observations.push(
        `${sensory.length} of ${dreamEntries} dream entries contain at least one sensory word-list hit` +
          (topSense.entries > 0
            ? `; ${topSense.label.toLowerCase()} appear on the most entries (${topSense.entries})`
            : "") +
          `. Word-list hits only — they say nothing about how vivid the dream was.`,
      );
      observations.push(
        `Recall-gap wording appears on ${recallGap.length} of ${dreamEntries} dream entries, ` +
          `transition wording on ${transition.length}, and waking wording on ${waking.length}. ` +
          `That is phrasing counted plainly — a gap marked honestly is part of the record.`,
      );
    }
    if (moodTagged.length >= 5 && moodCoTags.length > 0) {
      const top = moodCoTags[0];
      observations.push(
        `A mood word is tagged on ${moodTagged.length} of ${dreamEntries} dream entries; ` +
          `"${top.label}" sits on ${top.entries} of those ${moodTagged.length}. ` +
          `That is tags sharing an entry, counted plainly — no link between dreaming and the word is claimed.`,
      );
    }
    if (comparison) {
      observations.push(
        `Before ${comparison.splitDate}, dream entries average ${comparison.earlierMeanWords} words ` +
          `(${comparison.earlierEntries} entries); from that date on they average ${comparison.laterMeanWords} words ` +
          `(${comparison.laterEntries} entries). A description of entry length on each side of the split, nothing more.`,
      );
    }
  }
  const futureNightEntries = items.filter((item) => item.futureNight).length;
  if (futureNightEntries > 0) {
    observations.push(
      `${futureNightEntries} ${plural(futureNightEntries, "entry states", "entries state")} a dream night after the entry's own day; ` +
        `${plural(futureNightEntries, "it was", "they were")} counted here and left out of the lag counts.`,
    );
  }
  if (privateExcluded > 0) {
    observations.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry was", "entries were")} counted by existence only; ` +
        `their marks and text were not read, so they add nothing to the dream counts above.`,
    );
  }
  if (truncatedProfiles > 0) {
    observations.push(
      `Showing the most recent ${profiles.length} entry profiles; totals cover all ${dreamEntries} dream entries.`,
    );
  }
  const truncatedLabelKinds =
    motifResult.truncated + personResult.truncated + placeResult.truncated +
    kindResult.truncated + feelingResult.truncated;
  if (truncatedLabelKinds > 0) {
    observations.push(
      `Showing the ${maxLabels} most-named labels of each kind; counts cover every named label.`,
    );
  }

  const labelParts: string[] = [
    dreamEntries === 0
      ? "No writer-marked dream entries in range."
      : `${dreamEntries} writer-marked dream ${plural(dreamEntries, "entry", "entries")} ` +
        `on ${dreamDaySet.size} ${plural(dreamDaySet.size, "day", "days")}, ` +
        `${totalWords} words, ${motifResult.distinct} named ${plural(motifResult.distinct, "motif", "motifs")}.`,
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
    dreamEntries,
    unmarkedEntries: countedEntries - dreamEntries,
    dreamShare: countedEntries > 0 ? round4(dreamEntries / countedEntries) : 0,
    dreamDays: dreamDaySet.size,
    firstDreamDay,
    lastDreamDay,
    spanDays,
    sourceCounts,
    emptyEntries: items.filter((item) => item.profile.words === 0).length,
    totalWords,
    meanWords: dreamEntries > 0 ? round2(totalWords / dreamEntries) : 0,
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
    motifTaggedEntries: motifTagged.length,
    motifUntaggedEntries: dreamEntries - motifTagged.length,
    distinctMotifs: motifResult.distinct,
    motifsNamedOnce: [...motifCounts.values()].filter((n) => n === 1).length,
    recurringMotifs: [...motifCounts.values()].filter((n) => n >= 2).length,
    motifs: motifResult.traces,
    truncatedMotifs: motifResult.truncated,
    motifCoOccurrence,
    personTaggedEntries: personTagged.length,
    distinctPeople: personResult.distinct,
    people: personResult.traces,
    truncatedPeople: personResult.truncated,
    placeTaggedEntries: placeTagged.length,
    distinctPlaces: placeResult.distinct,
    places: placeResult.traces,
    truncatedPlaces: placeResult.truncated,
    kindTaggedEntries: kindTagged.length,
    distinctKinds: kindResult.distinct,
    kinds: kindResult.traces,
    truncatedKinds: kindResult.truncated,
    wakingFeelingTaggedEntries: feelingTagged.length,
    distinctWakingFeelings: feelingResult.distinct,
    wakingFeelings: feelingResult.traces,
    truncatedWakingFeelings: feelingResult.truncated,
    nightDatedEntries: nightDated.length,
    futureNightEntries,
    earliestNight: nights[0] ?? null,
    latestNight: nights[nights.length - 1] ?? null,
    medianLagDays: lags.length > 0 ? median(lags) : null,
    meanLagDays:
      lags.length > 0
        ? round2(lags.reduce((sum, n) => sum + n, 0) / lags.length)
        : null,
    maxLagDays: lags.length > 0 ? Math.max(...lags) : null,
    lagBands,
    recordedAfterTaggedEntries: items.filter(
      (item) => item.marks.recordedAfter !== null,
    ).length,
    recordedAfterUses,
    recallTaggedEntries: items.filter((item) => item.marks.recall !== null)
      .length,
    recallUses,
    clarityTaggedEntries: clarityTagged.length,
    clarityUses,
    meanClarity:
      clarities.length > 0
        ? round2(clarities.reduce((sum, n) => sum + n, 0) / clarities.length)
        : null,
    medianClarity: clarities.length > 0 ? median(clarities) : null,
    senses,
    sensoryEntries: sensory.length,
    sensoryShare:
      dreamEntries > 0 ? round4(sensory.length / dreamEntries) : 0,
    meanSensesPresent:
      dreamEntries > 0
        ? round2(
            items.reduce((sum, item) => sum + item.profile.sensesPresent, 0) /
              dreamEntries,
          )
        : 0,
    recallGapEntries: recallGap.length,
    totalRecallGapPhrases: items.reduce(
      (sum, item) => sum + item.profile.recallGapPhrases,
      0,
    ),
    transitionEntries: transition.length,
    totalTransitionPhrases: items.reduce(
      (sum, item) => sum + item.profile.transitionPhrases,
      0,
    ),
    wakingEntries: waking.length,
    totalWakingPhrases: items.reduce(
      (sum, item) => sum + item.profile.wakingPhrases,
      0,
    ),
    lucidityWordingEntries: lucidityWording.length,
    totalLucidityPhrases: items.reduce(
      (sum, item) => sum + item.profile.lucidityPhrases,
      0,
    ),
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
    disclaimer: DREAM_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface DreamChart {
  points: Array<{
    month: string;
    x: number;
    dreamEntries: number;
    dreamDays: number;
    meanWords: number;
    motifTaggedEntries: number;
  }>;
  motifs: Array<{ label: string; entries: number }>;
  senses: Array<{ sense: DreamSense; label: string; entries: number }>;
  lagBands: Array<{ label: string; entries: number }>;
}

export function dreamDepthChart(depth: DreamDepth): DreamChart {
  const { periods } = depth;
  return {
    points: periods.map((period, index) => ({
      month: period.key,
      x: periods.length <= 1 ? 0.5 : round4(index / (periods.length - 1)),
      dreamEntries: period.dreamEntries,
      dreamDays: period.dreamDays,
      meanWords: period.meanWords,
      motifTaggedEntries: period.motifTaggedEntries,
    })),
    motifs: depth.motifs.map((motif) => ({
      label: motif.label,
      entries: motif.entries,
    })),
    senses: depth.senses.map((sense) => ({
      sense: sense.sense,
      label: sense.label,
      entries: sense.entries,
    })),
    lagBands: depth.lagBands.map((band) => ({
      label: band.label,
      entries: band.entries,
    })),
  };
}

/**
 * Plain-text scaffold for export or pasting into an entry:
 * disclaimer first, then the label, named motifs/people/places/
 * kinds/waking feelings, stated-night and wording counts, monthly
 * counts, and observations. No entry body text is included; the
 * only writer words quoted back are their own tag labels. No
 * interpretation of any motif appears anywhere in the output.
 */
export function dreamDepthText(depth: DreamDepth): string {
  const lines: string[] = [
    "Dream entries — what you marked, counted plainly",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.dreamEntries === 0) {
    lines.push("No writer-marked dream entries in this range yet.");
  } else {
    lines.push(
      `${depth.dreamEntries} dream ${plural(depth.dreamEntries, "entry", "entries")} ` +
        `on ${depth.dreamDays} ${plural(depth.dreamDays, "day", "days")}, ${depth.totalWords} words, ` +
        `motifs named on ${depth.motifTaggedEntries}, a dream night stated on ${depth.nightDatedEntries}.`,
    );
    const labelSection = (
      title: string,
      traces: readonly DreamLabelTrace[],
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
    labelSection("Named motifs (your tag words):", depth.motifs);
    labelSection("Named people (your tag words):", depth.people);
    labelSection("Named places (your tag words):", depth.places);
    labelSection("Named kinds (your tag words):", depth.kinds);
    labelSection("Named waking feelings (your tag words):", depth.wakingFeelings);
    if (depth.nightDatedEntries > 0) {
      lines.push(
        "",
        `Dream nights stated: ${depth.earliestNight} to ${depth.latestNight}, ` +
          `median calendar-day lag ${depth.medianLagDays} ${plural(depth.medianLagDays ?? 0, "day", "days")} ` +
          `across ${depth.nightDatedEntries} dated ${plural(depth.nightDatedEntries, "entry", "entries")}.`,
      );
    }
    if (depth.clarityTaggedEntries > 0) {
      lines.push(
        "",
        `Clarity marks stated on ${depth.clarityTaggedEntries} ${plural(depth.clarityTaggedEntries, "entry", "entries")}, ` +
          `median ${depth.medianClarity} on your own 1–5 scale.`,
      );
    }
    lines.push(
      "",
      `Sensory word-list hits on ${depth.sensoryEntries} of ${depth.dreamEntries} entries; ` +
        `recall-gap wording on ${depth.recallGapEntries}, transition wording on ${depth.transitionEntries}, ` +
        `waking wording on ${depth.wakingEntries}. Wording counts only.`,
    );
    if (depth.moodCoTags.length > 0) {
      lines.push("", "Mood words tagged on the same entries (counts only):");
      for (const mood of depth.moodCoTags.slice(0, 12)) {
        lines.push(
          `- ${mood.label}: ${mood.entries} of ${depth.moodTaggedEntries} mood-tagged dream entries`,
        );
      }
    }
    if (depth.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of depth.periods) {
        lines.push(
          `- ${period.label}: ${period.dreamEntries} dream ${plural(period.dreamEntries, "entry", "entries")} ` +
            `on ${period.dreamDays} ${plural(period.dreamDays, "day", "days")}` +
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
