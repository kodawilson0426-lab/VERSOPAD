/*
 * VersoPad letter depth (wave 16, lane 5) — pure functions, no I/O.
 *
 * Descriptive patterns in the writer's letters over time: how many
 * entries the writer marked as letters, on how many days, who they
 * were addressed to (the writer's own tag words), what kind of
 * letter the writer called each one, what the writer recorded about
 * each letter's fate (draft, unsent, kept, sent, to open later),
 * which letters carry an open-on date and whether that date has
 * arrived, how the letters are shaped on the page (greeting,
 * sign-off, postscript, date line), and which writer-tagged mood
 * words happen to sit on the same entries.
 *
 * Descriptive only, by design:
 * - An entry is a letter here ONLY when the writer marked it: a
 *   `letter: true` field, writer-named addressees (`letterTo` field
 *   or `letter-to:` tags), a bare `letter` / `unsent-letter` tag, a
 *   `letter-kind:` / `letter-status:` / `open-on:` tag (or the
 *   matching fields), a letter method id, or a letter prompt id.
 *   Titles and body text are never scanned to decide this — an entry
 *   that opens "Dear Mom," but carries no mark reads as unmarked,
 *   and an explicit `letter: false` field overrides every other
 *   mark. Addressees and kinds are the writer's own words,
 *   normalized only for case and spacing; they are never inferred
 *   from a greeting, merged, or reworded, so "mom" and "mother"
 *   stay two addressees until the writer says otherwise.
 * - Sending is the writer's separate decision, and this module
 *   never guesses it. A letter's status exists only when the writer
 *   recorded one; a letter with no status mark is counted as
 *   status-unmarked, never assumed unsent, kept, or sent. Nothing
 *   here sends, seals, or opens anything — an open-on date that has
 *   arrived is reported as ready to open, in the writer's own time,
 *   never as late.
 * - There is NO letter score, depth rating, or quality ranking
 *   anywhere in this file. A greeting, a sign-off, a postscript, or
 *   a longer letter is a shape count, not a verdict; a letter with
 *   none of those marks on the page counts exactly the same as one
 *   with all of them, and nothing claims the practice changes mood
 *   or health. Mood words counted alongside letters are writer tags
 *   on the same entries — co-occurrence counts with sample sizes,
 *   never a cause, an effect, or a reading of how the writer felt.
 * - No streaks and no schedule: days add up and stay counted, quiet
 *   stretches subtract nothing, and an addressee written to again
 *   after a long gap is counted as a return, never as something
 *   that lapsed.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its marks,
 *   tags, addressees, and text are never read, so it cannot be
 *   counted as a letter here; every exclusion is counted and stated
 *   in the returned label, never silent.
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
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";
import { JOURNAL_MODE_PROMPTS } from "./prompts";

export const LETTER_DEPTH_DISCLAIMER =
  "These patterns only count entries you marked as letters — how many, on which days, " +
  "the addressee, kind, status, and open-on marks you applied, and how the letters are " +
  "shaped on the page. They do not score letters or quality, infer feelings, guess " +
  "whether a letter was sent, or claim the practice changes anything.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const LETTER_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown named addressees; most-written-to kept. */
export const LETTER_DEPTH_DEFAULT_MAX_ADDRESSEES = 24;
/** Default safety cap on shown open-on letters per list; soonest kept. */
export const LETTER_DEPTH_DEFAULT_MAX_OPEN_ON = 50;
/** Safety cap on generated monthly periods (~30 years). */
const MAX_PERIODS = 366;
/** Addressee co-occurrence pairs shown at most. */
const MAX_ADDRESSEE_PAIRS = 12;
/** Quiet days before an addressee's reappearance counts as a return. */
export const LETTER_DEPTH_DEFAULT_ADDRESSEE_RETURN_QUIET_DAYS = 30;

// ---------------------------------------------------------------------------
// the letter method / prompt banks (derived, never hand-copied)
// ---------------------------------------------------------------------------

/**
 * Method ids that mark an entry as a letter: the depth-1
 * "unsent-letter" method plus every depth-2 method of kind
 * "letter" (including the thank-you letter, which the gratitude
 * module deliberately leaves to this one). Gratitude methods are
 * not included: gratitude is its own practice, and only the
 * writer's own letter mark can also count it here.
 */
export const LETTER_METHOD_IDS: readonly string[] = Object.freeze([
  ...JOURNAL_METHODS.filter((method) => method.id === "unsent-letter").map(
    (method) => method.id,
  ),
  ...GRATITUDE_LETTER_METHODS.filter((method) => method.kind === "letter").map(
    (method) => method.id,
  ),
]);

const LETTER_METHOD_NAMES = new Map<string, string>([
  ...JOURNAL_METHODS.filter((method) => method.id === "unsent-letter").map(
    (method) => [method.id, method.name] as const,
  ),
  ...GRATITUDE_LETTER_METHODS.filter((method) => method.kind === "letter").map(
    (method) => [method.id, method.name] as const,
  ),
]);

/**
 * The letter kind each authored letter method names, used only when
 * the writer tagged the method but no explicit kind of their own.
 * A method id missing from this table yields no kind — kinds are
 * never guessed beyond what the authored catalog itself says.
 */
const LETTER_KIND_BY_METHOD: Readonly<Record<string, string>> = Object.freeze({
  "unsent-letter": "unsent",
  "letter-unsent-full": "unsent",
  "letter-future-self": "future-self",
  "letter-past-self": "past-self",
  "letter-thank-you": "thank-you",
  "letter-apology-draft": "apology",
  "letter-goodbye": "goodbye",
  "letter-to-a-place": "place",
});

/**
 * Prompt ids that mark an entry as a letter: the prompts belonging
 * to the letter methods above, plus the prompt bank's letter mode.
 */
export const LETTER_PROMPT_IDS: readonly string[] = Object.freeze([
  ...new Set([
    ...JOURNAL_METHODS.filter((method) => method.id === "unsent-letter").flatMap(
      (method) => method.prompts.map((prompt) => prompt.id),
    ),
    ...GRATITUDE_LETTER_METHODS.filter(
      (method) => method.kind === "letter",
    ).flatMap((method) => method.prompts.map((prompt) => prompt.id)),
    ...JOURNAL_MODE_PROMPTS.filter((prompt) => prompt.mode === "letter").map(
      (prompt) => prompt.id,
    ),
  ]),
]);

const LETTER_METHOD_ID_SET = new Set(LETTER_METHOD_IDS);
const LETTER_PROMPT_ID_SET = new Set(LETTER_PROMPT_IDS);

/** True when `methodId` is one of the authored letter methods. */
export function isLetterMethodId(methodId: string): boolean {
  return LETTER_METHOD_ID_SET.has(methodId);
}

/** True when `promptId` is one of the authored letter prompts. */
export function isLetterPromptId(promptId: string): boolean {
  return LETTER_PROMPT_ID_SET.has(promptId);
}

// ---------------------------------------------------------------------------
// letter status: the writer's own record of a letter's fate
// ---------------------------------------------------------------------------

/**
 * The fates a writer can record for a letter. This is a closed set
 * on purpose: a status is a fact the writer states, so an unknown
 * status word is reported as unusable rather than stored as a new
 * fate. Absence of a status is its own counted state
 * (status-unmarked) and is never read as any of these.
 */
export type LetterStatus = "draft" | "unsent" | "kept" | "sent" | "open-later";

export const LETTER_STATUSES: readonly LetterStatus[] = Object.freeze([
  "draft",
  "unsent",
  "kept",
  "sent",
  "open-later",
]);

export const LETTER_STATUS_LABELS: Readonly<Record<LetterStatus, string>> =
  Object.freeze({
    draft: "Draft",
    unsent: "Unsent (writer-marked)",
    kept: "Kept",
    sent: "Sent (writer-marked)",
    "open-later": "To open later",
  });

/**
 * Writer spellings accepted for each status, normalized the same way
 * as other labels before lookup. Anything outside the canonical set
 * and this table is stated as unusable, never silently mapped.
 */
export const LETTER_STATUS_ALIASES: Readonly<Record<string, LetterStatus>> =
  Object.freeze({
    "not-sent": "unsent",
    mailed: "sent",
    posted: "sent",
    delivered: "sent",
    sealed: "open-later",
    "to-open": "open-later",
  });

/** Canonical status for a writer's word, or null when unusable. */
export function normalizeLetterStatus(raw: unknown): LetterStatus | null {
  const label = normalizeMoodLabel(raw);
  if (!label) return null;
  if ((LETTER_STATUSES as readonly string[]).includes(label)) {
    return label as LetterStatus;
  }
  return LETTER_STATUS_ALIASES[label] ?? null;
}

// ---------------------------------------------------------------------------
// input contract: writer-applied letter marks
// ---------------------------------------------------------------------------

/**
 * An entry as letter depth reads it. Every letter signal is
 * writer-applied: the `letter` / `letterTo` / `letterKind` /
 * `letterStatus` / `openOn` / `promptId` fields, or tags (`letter`,
 * `unsent-letter`, `letter-to:<addressee>`, `letter-kind:<kind>`,
 * `letter-status:<status>`, `open-on:<YYYY-MM-DD>`, `method:<id>`,
 * `prompt:<id>`). `methodId`, `mood`, and `energy` ride along from
 * the depth-2 contract. Body text is counted for shape only on
 * entries the writer already marked; it never creates a mark, an
 * addressee, or a status.
 */
export interface LetterEntry extends JournalDepth2Entry {
  /** Explicit writer mark. `false` overrides every other mark. */
  letter?: boolean;
  /** Writer-named addressees: who or what the letter is to. */
  letterTo?: string | readonly string[];
  /** The writer's own kind word ("goodbye", "future-self", …). */
  letterKind?: string;
  /** The writer's recorded fate for the letter; never inferred. */
  letterStatus?: string;
  /** Date key (YYYY-MM-DD) the writer chose to open the letter on. */
  openOn?: string;
  promptId?: string;
}

/** Which writer-applied signals marked an entry as a letter. */
export type LetterMarkSource =
  | "field"
  | "addressee"
  | "tag"
  | "kind"
  | "status"
  | "open-on"
  | "method"
  | "prompt";

export interface LetterMarks {
  /** True only when a writer-applied signal marked the entry. */
  isLetter: boolean;
  /** Signals that marked it, in a fixed order; empty when unmarked. */
  sources: LetterMarkSource[];
  /**
   * Writer-named addressees, normalized (lowercase, hyphens),
   * deduplicated, in the order named. Empty when the writer named
   * none — that says nothing about the entry either way.
   */
  addressees: string[];
  /**
   * The letter's kind: the writer's explicit kind word when given,
   * otherwise the kind the tagged letter method names, else null.
   */
  kind: string | null;
  /** Where `kind` came from; null exactly when `kind` is null. */
  kindSource: "writer" | "method" | null;
  /** Further explicit kind words beyond the first (first one wins). */
  extraKinds: string[];
  /**
   * The writer-recorded fate, or null when the writer recorded
   * none. Null means unrecorded — never read as unsent or sent.
   */
  status: LetterStatus | null;
  /** Further valid statuses beyond the first (first one wins). */
  extraStatuses: LetterStatus[];
  /** Writer-chosen open-on date key, or null when none was set. */
  openOn: string | null;
  /** Further valid open-on dates beyond the first (first one wins). */
  extraOpenOnDates: string[];
  /** First valid writer method id (field wins over tags), or null. */
  methodId: string | null;
  /** True when `methodId` is an authored letter method. */
  methodIsLetter: boolean;
  /** Normalized prompt ids the writer tagged, deduplicated. */
  promptIds: string[];
  /** The subset of `promptIds` from the authored letter banks. */
  letterPromptIds: string[];
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
  /** Namespaced tags/fields that could not be used, stated honestly. */
  invalidTags: string[];
}

/**
 * A tag a UI can store for a letter mark: bare `letter`, or
 * `letter-to:<addressee>` when a usable addressee is given. Null
 * when an addressee was given but cannot be normalized into a tag
 * word.
 */
export function letterTagFor(addressee?: string): string | null {
  if (addressee === undefined) return "letter";
  const label = normalizeMoodLabel(addressee);
  return label ? `letter-to:${label}` : null;
}

/** A tag a UI can store for a letter kind, or null if unusable. */
export function letterKindTagFor(kind: string): string | null {
  const label = normalizeMoodLabel(kind);
  return label ? `letter-kind:${label}` : null;
}

/**
 * A tag a UI can store for a letter status (aliases canonicalized),
 * or null when the word is not a known status.
 */
export function letterStatusTagFor(status: string): string | null {
  const canonical = normalizeLetterStatus(status);
  return canonical ? `letter-status:${canonical}` : null;
}

/**
 * A tag a UI can store for an open-on date, or null when the value
 * is not a real YYYY-MM-DD date key.
 */
export function letterOpenOnTagFor(openOn: string): string | null {
  return isDateKey(openOn) ? `open-on:${openOn}` : null;
}

const BARE_LETTER_TAGS = new Set(["letter", "unsent-letter"]);

/**
 * Read the writer's explicit letter marks off one entry. Only the
 * fields and namespaced/bare tags in the contract above are
 * consulted — title and body text are never scanned, so an unmarked
 * entry that opens "Dear Mom," reads as unmarked, and no addressee,
 * kind, or status is ever taken from the page. Private/locked
 * entries return empty with `withheldPrivate: true`, even if the
 * caller passes fields or tags for them. An explicit
 * `letter: false` field overrides every other mark: the writer's
 * latest word wins, and addressees/kind/status/open-on/sources come
 * back empty (method and prompt ids stay, for diagnosis, as in the
 * gratitude module).
 */
export function extractLetterMarks(entry: LetterEntry): LetterMarks {
  const empty: LetterMarks = {
    isLetter: false,
    sources: [],
    addressees: [],
    kind: null,
    kindSource: null,
    extraKinds: [],
    status: null,
    extraStatuses: [],
    openOn: null,
    extraOpenOnDates: [],
    methodId: null,
    methodIsLetter: false,
    promptIds: [],
    letterPromptIds: [],
    withheldPrivate: false,
    invalidTags: [],
  };
  if (isPrivateForAnalytics(entry)) return { ...empty, withheldPrivate: true };

  const addressees: string[] = [];
  const promptIds: string[] = [];
  const invalidTags: string[] = [];
  const extraKinds: string[] = [];
  const extraStatuses: LetterStatus[] = [];
  const extraOpenOnDates: string[] = [];
  let methodId: string | null = null;
  let explicitKind: string | null = null;
  let status: LetterStatus | null = null;
  let openOn: string | null = null;
  let fieldMarked = false;
  let bareTagMarked = false;

  const addAddressee = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (!addressees.includes(label)) addressees.push(label);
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
  const addKind = (raw: unknown, source: string) => {
    const label = typeof raw === "string" ? normalizeMoodLabel(raw) : null;
    if (!label) invalidTags.push(source);
    else if (explicitKind === null) explicitKind = label;
    else if (label !== explicitKind && !extraKinds.includes(label)) {
      extraKinds.push(label);
    }
  };
  const addStatus = (raw: unknown, source: string) => {
    const canonical = normalizeLetterStatus(raw);
    if (!canonical) invalidTags.push(source);
    else if (status === null) status = canonical;
    else if (canonical !== status && !extraStatuses.includes(canonical)) {
      extraStatuses.push(canonical);
    }
  };
  const addOpenOn = (raw: unknown, source: string) => {
    if (typeof raw !== "string" || !isDateKey(raw.trim())) {
      invalidTags.push(source);
    } else if (openOn === null) openOn = raw.trim();
    else if (raw.trim() !== openOn && !extraOpenOnDates.includes(raw.trim())) {
      extraOpenOnDates.push(raw.trim());
    }
  };

  if (entry.letter !== undefined) {
    if (entry.letter === true) fieldMarked = true;
    else if (entry.letter !== false) invalidTags.push("letter (field)");
  }
  if (entry.letterTo !== undefined) {
    const named = Array.isArray(entry.letterTo)
      ? entry.letterTo
      : [entry.letterTo];
    for (const raw of named) addAddressee(raw, "letterTo (field)");
  }
  if (entry.letterKind !== undefined) addKind(entry.letterKind, "letterKind (field)");
  if (entry.letterStatus !== undefined) {
    addStatus(entry.letterStatus, "letterStatus (field)");
  }
  if (entry.openOn !== undefined) addOpenOn(entry.openOn, "openOn (field)");
  if (entry.promptId !== undefined) addPrompt(entry.promptId, "promptId (field)");
  if (entry.methodId !== undefined) addMethod(entry.methodId, "methodId (field)");

  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    if (BARE_LETTER_TAGS.has(tag.toLowerCase())) {
      bareTagMarked = true;
      continue;
    }
    const match =
      /^(letter-to|letter-kind|letter-status|open-on|method|prompt)\s*[:=]\s*(.*)$/i.exec(
        tag,
      );
    if (!match) continue; // an ordinary tag; not ours to interpret
    const kind = match[1].toLowerCase();
    if (kind === "method") addMethod(match[2], tag);
    else if (kind === "prompt") addPrompt(match[2], tag);
    else if (kind === "letter-to") addAddressee(match[2], tag);
    else if (kind === "letter-kind") addKind(match[2], tag);
    else if (kind === "letter-status") addStatus(match[2], tag);
    else addOpenOn(match[2], tag);
  }

  const letterPromptIds = promptIds.filter((id) => LETTER_PROMPT_ID_SET.has(id));
  const methodIsLetter = methodId !== null && LETTER_METHOD_ID_SET.has(methodId);

  if (entry.letter === false) {
    // The writer explicitly unmarked this entry; that word stands.
    return {
      ...empty,
      methodId,
      methodIsLetter,
      promptIds,
      letterPromptIds,
      invalidTags,
    };
  }

  const methodKind =
    methodId !== null ? (LETTER_KIND_BY_METHOD[methodId] ?? null) : null;
  const kind = explicitKind ?? methodKind;
  const kindSource: LetterMarks["kindSource"] =
    explicitKind !== null ? "writer" : methodKind !== null ? "method" : null;

  const sources: LetterMarkSource[] = [];
  if (fieldMarked) sources.push("field");
  if (addressees.length > 0) sources.push("addressee");
  if (bareTagMarked) sources.push("tag");
  if (explicitKind !== null) sources.push("kind");
  if (status !== null) sources.push("status");
  if (openOn !== null) sources.push("open-on");
  if (methodIsLetter) sources.push("method");
  if (letterPromptIds.length > 0) sources.push("prompt");

  return {
    isLetter: sources.length > 0,
    sources,
    addressees,
    kind,
    kindSource,
    extraKinds,
    status,
    extraStatuses,
    openOn,
    extraOpenOnDates,
    methodId,
    methodIsLetter,
    promptIds,
    letterPromptIds,
    withheldPrivate: false,
    invalidTags,
  };
}

/** True when the writer marked this entry as a letter (see above). */
export function isLetterEntry(entry: LetterEntry): boolean {
  return extractLetterMarks(entry).isLetter;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, marked entries only)
// ---------------------------------------------------------------------------

export type LetterShape =
  | "greeting"
  | "sign-off"
  | "greeting-and-sign-off"
  | "postscript"
  | "dated"
  | "single-paragraph"
  | "multi-paragraph"
  | "question-closing";

export const LETTER_SHAPE_LABELS: Readonly<Record<LetterShape, string>> =
  Object.freeze({
    greeting: "Opens with a greeting line",
    "sign-off": "Closes with a sign-off line",
    "greeting-and-sign-off": "Greeting and sign-off",
    postscript: "Has a postscript",
    dated: "Has a date line",
    "single-paragraph": "Single paragraph",
    "multi-paragraph": "Multiple paragraphs",
    "question-closing": "Closes with a question",
  });

/** Opening word of a greeting line, when one is recognized. */
export type LetterGreetingForm = "dear" | "hello" | "hi" | "hey" | "to";

export interface LetterTextProfile {
  /** Word-like tokens: letters/numbers, contractions count once. */
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  nonEmptyLines: number;
  /**
   * Opens with a greeting word (Dear/Hello/Hi/Hey/To…), allowing a
   * date line above it. A structural observation only — the
   * addressee is never read off it.
   */
  hasGreeting: boolean;
  greetingForm: LetterGreetingForm | null;
  /**
   * One of the last lines is a sign-off phrase on its own line
   * ("Love,", "Sincerely", "Until then", …). Presence only; no
   * signature name is extracted or returned.
   */
  hasSignOff: boolean;
  /** The recognized sign-off phrase, lowercased, or null. */
  signOffForm: string | null;
  /** A short line follows the sign-off line (a signature's place). */
  hasSignatureLine: boolean;
  /** Lines opening with P.S. / PS / Postscript. */
  postscripts: number;
  /** A date standing on its own line near the top of the letter. */
  hasDateLine: boolean;
  /** Sentences whose terminal punctuation includes "?". */
  questions: number;
  /** Sentences whose terminal punctuation includes "!". */
  exclamations: number;
  /** you/your/yours/yourself/yourselves tokens — direct address. */
  secondPersonWords: number;
  /** secondPersonWords / words, 0–1 (0 when there are no words). */
  secondPersonShare: number;
  /** i/me/my/mine/myself/we/us/our/ours/ourselves tokens. */
  firstPersonWords: number;
  /** firstPersonWords / words, 0–1 (0 when there are no words). */
  firstPersonShare: number;
  /** Structural shapes that apply; several can apply at once. */
  shapes: LetterShape[];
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

const SECOND_PERSON: ReadonlySet<string> = new Set([
  "you", "your", "yours", "yourself", "yourselves",
]);
const FIRST_PERSON: ReadonlySet<string> = new Set([
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours", "ourselves",
]);

/**
 * Greeting opening on the first non-empty line. "Dear" may run into
 * the letter's first sentence; the shorter greetings must stand as
 * a short line or carry greeting punctuation, and "To" needs an
 * addressee-shaped opening ("To the house on the hill,") so an
 * ordinary sentence starting "To be honest…" is not misread. This
 * is a first-line form check, labeled as such — never a claim about
 * who the letter is to.
 */
function greetingFormOf(firstLine: string): LetterGreetingForm | null {
  const line = firstLine.trim();
  const match = /^(dear|hello|hi|hey|to)\b/i.exec(line);
  if (!match) return null;
  const form = match[1].toLowerCase() as LetterGreetingForm;
  const words = tokenize(line).length;
  if (form === "dear") return "dear";
  if (form === "to") {
    return /^to\s+(?:whom|the|my|a|an)\b/i.test(line) && words <= 8
      ? "to"
      : null;
  }
  return words <= 6 || /[,!—–-]\s/.test(line.slice(match[0].length))
    ? form
    : null;
}

const SIGN_OFF_PHRASES: readonly string[] = [
  "all my love",
  "with love",
  "with gratitude",
  "kind regards",
  "best wishes",
  "yours truly",
  "thinking of you",
  "until then",
  "take care",
  "thank you",
  "sincerely",
  "faithfully",
  "goodbye",
  "forever",
  "warmly",
  "regards",
  "thanks",
  "yours",
  "love",
  "best",
];

const SIGN_OFF_LINE = new RegExp(
  `^(${SIGN_OFF_PHRASES.map((phrase) => phrase.replace(/ /g, "\\s+")).join("|")})[,.!]?$`,
  "i",
);

const POSTSCRIPT_LINE = /^\s*(?:p\.?\s?s\.?|postscript)\b/i;

const MONTH_LINE =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE_LINE = new RegExp(
  `^(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}/\\d{1,2}/\\d{4}|${MONTH_LINE}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_LINE}\\.?,?\\s+\\d{4})[.]?$`,
  "i",
);

/**
 * Profile one letter's text: structure counts only — words,
 * sentences, paragraphs, greeting/sign-off/postscript/date-line
 * presence, question and exclamation sentences, and first/second
 * person token counts. Nothing is read for meaning, sentiment, or
 * sincerity; a greeting is a first line of a certain form, however
 * it is worded, and no addressee or signature is extracted. Takes
 * raw text, so callers must not pass a private entry's body;
 * `profileLetterEntry` is the guarded entry-level version.
 */
export function profileLetterText(
  bodyText: string | undefined,
): LetterTextProfile {
  const text = bodyText ?? "";
  const tokens = tokenize(text);
  const words = tokens.length;
  const lines = text === "" ? [] : text.split(/\r?\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((part) => part.trim() !== "").length;

  // A date line may stand above the greeting; the greeting is the
  // first line, or the second when the first is only a date.
  const greetingLine =
    nonEmpty.length > 0 && DATE_LINE.test(nonEmpty[0].trim())
      ? nonEmpty[1]
      : nonEmpty[0];
  const greetingForm =
    greetingLine !== undefined ? greetingFormOf(greetingLine) : null;

  // Sign-off: the last matching line among the closing lines, so a
  // signature line after it can be noted without being read.
  let signOffForm: string | null = null;
  let signOffIndex = -1;
  const closingStart = Math.max(0, nonEmpty.length - 4);
  for (let i = closingStart; i < nonEmpty.length; i++) {
    const match = SIGN_OFF_LINE.exec(nonEmpty[i].trim());
    if (match) {
      signOffForm = match[1].toLowerCase().replace(/\s+/g, " ");
      signOffIndex = i;
    }
  }
  const afterSignOff =
    signOffIndex >= 0 ? nonEmpty.slice(signOffIndex + 1) : [];
  const hasSignatureLine =
    afterSignOff.length > 0 &&
    tokenize(afterSignOff[0]).length <= 4 &&
    !POSTSCRIPT_LINE.test(afterSignOff[0]);

  const postscripts = nonEmpty.filter((line) =>
    POSTSCRIPT_LINE.test(line),
  ).length;
  const hasDateLine = nonEmpty
    .slice(0, 3)
    .some((line) => DATE_LINE.test(line.trim()));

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

  const secondPersonWords = tokens.filter((token) =>
    SECOND_PERSON.has(token),
  ).length;
  const firstPersonWords = tokens.filter((token) =>
    FIRST_PERSON.has(token),
  ).length;

  const shapes: LetterShape[] = [];
  if (greetingForm !== null) shapes.push("greeting");
  if (signOffForm !== null) shapes.push("sign-off");
  if (greetingForm !== null && signOffForm !== null) {
    shapes.push("greeting-and-sign-off");
  }
  if (postscripts > 0) shapes.push("postscript");
  if (hasDateLine) shapes.push("dated");
  if (words > 0 && paragraphs === 1) shapes.push("single-paragraph");
  if (paragraphs >= 2) shapes.push("multi-paragraph");
  if (sentences > 0 && lastIsQuestion) shapes.push("question-closing");

  return {
    words,
    characters: text.length,
    sentences,
    paragraphs,
    nonEmptyLines: nonEmpty.length,
    hasGreeting: greetingForm !== null,
    greetingForm,
    hasSignOff: signOffForm !== null,
    signOffForm,
    hasSignatureLine,
    postscripts,
    hasDateLine,
    questions,
    exclamations,
    secondPersonWords,
    secondPersonShare: words > 0 ? round4(secondPersonWords / words) : 0,
    firstPersonWords,
    firstPersonShare: words > 0 ? round4(firstPersonWords / words) : 0,
    shapes,
  };
}

export interface LetterEntryProfile {
  entryId: string;
  marks: LetterMarks;
  /**
   * Text profile, or null when the entry is private/locked (text
   * never read) or not writer-marked as a letter (text not read for
   * a practice the writer did not claim).
   */
  profile: LetterTextProfile | null;
  withheldPrivate: boolean;
}

/** Guarded single-entry profile: see `LetterEntryProfile.profile`. */
export function profileLetterEntry(entry: LetterEntry): LetterEntryProfile {
  const marks = extractLetterMarks(entry);
  if (marks.withheldPrivate) {
    return { entryId: entry.id, marks, profile: null, withheldPrivate: true };
  }
  return {
    entryId: entry.id,
    marks,
    profile: marks.isLetter ? profileLetterText(entry.bodyText) : null,
    withheldPrivate: false,
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface LetterLengthBand {
  key: string;
  label: string;
  minWords: number;
  maxWords: number | null;
  entries: number;
  /** Share of letter entries, 0–1. */
  share: number;
}

export const LETTER_LENGTH_BANDS: ReadonlyArray<{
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

export interface LetterAddresseeTrace {
  /** The writer's own addressee word, normalized. */
  label: string;
  entries: number;
  /** Distinct days the addressee was written to. */
  days: number;
  /** Share of addressee-tagged letter entries, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
  /**
   * Times the addressee was written to again after at least the
   * return quiet window with no letter. A return is counted, never
   * framed as anything having lapsed.
   */
  returnsAfterQuiet: number;
  /** Longest gap in days between letters, or null if written once. */
  longestGapDays: number | null;
  /** Writer-recorded statuses on letters to this addressee. */
  statuses: Array<{ status: LetterStatus; entries: number }>;
  /** Letters to this addressee with no status recorded. */
  statusUnmarkedEntries: number;
  /** Distinct kinds among letters to this addressee, sorted. */
  kinds: string[];
}

export interface LetterKindUse {
  /** The writer's kind word, or the kind a tagged method names. */
  kind: string;
  entries: number;
  /** Share of letter entries, 0–1. */
  share: number;
  /** Of these, how many carried the writer's explicit kind word. */
  writerMarkedEntries: number;
  /** Of these, how many took the kind from a tagged method. */
  methodNamedEntries: number;
  firstSeen: string;
  lastSeen: string;
}

export interface LetterStatusCount {
  status: LetterStatus;
  label: string;
  entries: number;
  /** Share of letter entries, 0–1. */
  share: number;
}

export interface LetterOpenOnItem {
  entryId: string;
  /** Day the letter was written (entry date key). */
  writtenDate: string;
  /** Writer-chosen open-on date key. */
  openOn: string;
  addressees: string[];
  kind: string | null;
  status: LetterStatus | null;
}

export interface LetterReadyToOpen extends LetterOpenOnItem {
  /** Days from the open-on date to today; 0 on the day itself. */
  daysReady: number;
}

export interface LetterUpcomingOpen extends LetterOpenOnItem {
  /** Days from today to the open-on date; at least 1. */
  daysUntil: number;
}

export interface LetterMethodUse {
  methodId: string;
  /** Authored method name, or null for a writer-invented method id. */
  name: string | null;
  entries: number;
  /** Share of letter entries, 0–1. */
  share: number;
  firstSeen: string;
  lastSeen: string;
}

export interface LetterPromptUse {
  promptId: string;
  /** True when the id is from the authored letter banks. */
  isLetterPrompt: boolean;
  entries: number;
  firstSeen: string;
  lastSeen: string;
}

export interface LetterMoodCoTag {
  label: string;
  entries: number;
  /** Share of mood-tagged letter entries, 0–1. */
  share: number;
}

export interface LetterPeriod {
  /** "2026-12" */
  key: string;
  label: string;
  start: string;
  end: string;
  /** Entries in the month, private included. */
  entries: number;
  countedEntries: number;
  privateEntries: number;
  letterEntries: number;
  letterDays: number;
  words: number;
  /** Mean words per letter entry in the month, 0 when none. */
  meanWords: number;
  greetingEntries: number;
  addresseeTaggedEntries: number;
  distinctAddressees: number;
  statusMarkedEntries: number;
}

export interface LetterComparison {
  /** First day of the later half of the letter span. */
  splitDate: string;
  earlierEntries: number;
  laterEntries: number;
  earlierMeanWords: number;
  laterMeanWords: number;
  /** Share of entries opening with a greeting line, each side (0–1). */
  earlierGreetingShare: number;
  laterGreetingShare: number;
  /** Share of entries naming at least one addressee, each side (0–1). */
  earlierAddresseeTaggedShare: number;
  laterAddresseeTaggedShare: number;
  earlierMeanAddressees: number;
  laterMeanAddressees: number;
  /** Share of entries with a writer-recorded status, each side (0–1). */
  earlierStatusMarkedShare: number;
  laterStatusMarkedShare: number;
}

export interface LetterProfilePoint {
  entryId: string;
  dateKey: string;
  profile: LetterTextProfile;
  addressees: string[];
  kind: string | null;
  kindSource: "writer" | "method" | null;
  status: LetterStatus | null;
  openOn: string | null;
  sources: LetterMarkSource[];
  methodId: string | null;
  promptIds: string[];
}

export interface LetterDepth {
  /** Inclusive date-key bounds actually used, or null when empty. */
  from: string | null;
  to: string | null;
  /** Entries inside the range and not after today, private included. */
  entriesInRange: number;
  /** Non-private entries whose marks were read. */
  countedEntries: number;
  /** Private/locked entries in range: existence only, unread. */
  privateExcluded: number;
  futureExcluded: number;
  invalidEntries: number;
  invalidTagCount: number;
  /** Counted entries the writer marked as letters. */
  letterEntries: number;
  /** Counted entries with no letter mark. They say nothing either way. */
  unmarkedEntries: number;
  /** letterEntries / countedEntries, 0–1. */
  letterShare: number;
  /** Distinct days with a marked letter entry. Only ever grows. */
  letterDays: number;
  firstLetterDay: string | null;
  lastLetterDay: string | null;
  /** Days from first to last letter day inclusive, 0 when none. */
  spanDays: number;
  /** How entries were marked; one entry can carry several sources. */
  sourceCounts: Array<{ source: LetterMarkSource; entries: number }>;
  /** Letter entries with no words. Counted, not judged. */
  emptyEntries: number;
  totalWords: number;
  meanWords: number;
  medianWords: number;
  minWords: number;
  maxWords: number;
  lengthBands: LetterLengthBand[];
  /** Letters opening with a greeting line. A shape count. */
  greetingEntries: number;
  greetingShare: number;
  signOffEntries: number;
  signOffShare: number;
  greetingAndSignOffEntries: number;
  /** Letters with neither a greeting nor a sign-off line. Counted the same. */
  neitherGreetingNorSignOffEntries: number;
  signatureLineEntries: number;
  postscriptEntries: number;
  totalPostscripts: number;
  datedEntries: number;
  questionClosingEntries: number;
  entriesWithQuestions: number;
  totalQuestions: number;
  totalSecondPersonWords: number;
  /** Total second-person tokens / total words, 0–1. */
  secondPersonShare: number;
  totalFirstPersonWords: number;
  /** Total first-person tokens / total words, 0–1. */
  firstPersonShare: number;
  shapes: Array<{ shape: LetterShape; label: string; entries: number; share: number }>;
  /** Letter entries naming at least one addressee. */
  addresseeTaggedEntries: number;
  addresseeUntaggedEntries: number;
  distinctAddressees: number;
  /** Addressees written to in exactly one entry / in two or more. */
  addresseesWrittenOnce: number;
  recurringAddressees: number;
  /** Shown addressees (most-written-to kept), capped by `maxAddressees`. */
  addressees: LetterAddresseeTrace[];
  truncatedAddressees: number;
  addresseeCoOccurrence: Array<{ first: string; second: string; count: number }>;
  /** Letter entries carrying a kind (writer word or method-named). */
  kindTaggedEntries: number;
  kindUntaggedEntries: number;
  kinds: LetterKindUse[];
  /** Letter entries with a writer-recorded status. */
  statusMarkedEntries: number;
  /**
   * Letter entries with no status recorded. Unrecorded is all this
   * says — never read as unsent, kept, or sent.
   */
  statusUnmarkedEntries: number;
  /** Every canonical status, zero counts included, in fixed order. */
  statuses: LetterStatusCount[];
  /** Letter entries carrying a writer-chosen open-on date. */
  openOnEntries: number;
  /** Open-on dates earlier than the day the letter was written. */
  openOnBeforeWrittenEntries: number;
  /** Letters whose open-on date has arrived, earliest first. */
  readyToOpen: LetterReadyToOpen[];
  truncatedReadyToOpen: number;
  /** Letters whose open-on date is still ahead, soonest first. */
  upcomingOpen: LetterUpcomingOpen[];
  truncatedUpcomingOpen: number;
  /** Soonest future open-on date, or null when none is ahead. */
  nextOpenOn: string | null;
  /** Letter entries carrying any writer method id. */
  methodTaggedEntries: number;
  methods: LetterMethodUse[];
  /** Letter entries carrying any writer prompt id. */
  promptTaggedEntries: number;
  prompts: LetterPromptUse[];
  /**
   * Writer mood words tagged on letter entries. Co-occurrence
   * counts only — no link between the practice and the word is
   * claimed or implied.
   */
  moodTaggedEntries: number;
  moodCoTags: LetterMoodCoTag[];
  /** Writer energy words tagged on letter entries, same rule. */
  energyTaggedEntries: number;
  energyCoTags: LetterMoodCoTag[];
  /** Contiguous months, oldest first, empty months included. */
  periods: LetterPeriod[];
  truncatedPeriods: number;
  comparison: LetterComparison | null;
  /** Shown per-entry profiles (most recent kept), oldest first. */
  profiles: LetterProfilePoint[];
  truncatedProfiles: number;
  /** Plain descriptive sentences. No causes, no verdicts. */
  observations: string[];
  label: string;
  disclaimer: string;
}

export interface LetterDepthOptions {
  from?: string;
  to?: string;
  today?: string;
  timeZone?: string;
  /** Safety cap on shown profiles (most recent kept). Default 200. */
  maxProfiles?: number;
  /** Safety cap on shown addressees (most-written-to kept). Default 24. */
  maxAddressees?: number;
  /** Safety cap on shown open-on letters per list. Default 50. */
  maxOpenOn?: number;
  /** Quiet days before an addressee reappearance counts as a return. Default 30. */
  addresseeReturnQuietDays?: number;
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

interface LetterItem {
  entry: LetterEntry;
  dateKey: string;
  marks: LetterMarks;
  profile: LetterTextProfile;
  moods: string[];
  energyLabel: string | null;
}

/**
 * Descriptive letter patterns over the writer's entries. Range
 * defaults to the first-to-last entry day in range; `from`/`to`
 * (inclusive date keys) narrow or widen it, and months between are
 * shown even when empty. Future-dated and dateless entries are
 * excluded and counted; private entries are counted as written with
 * their marks and text unread, so they never add to the letter
 * counts. Aggregates always cover every marked entry, even when
 * shown profiles, addressees, open-on lists, or months are
 * truncated by their caps. Open-on readiness is judged against
 * `today` (default: the local day in `timeZone`).
 */
export function letterDepth(
  entries: readonly LetterEntry[],
  options: LetterDepthOptions = {},
): LetterDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    LETTER_DEPTH_DEFAULT_MAX_PROFILES,
    1,
    10_000,
  );
  const maxAddressees = clampInt(
    options.maxAddressees,
    LETTER_DEPTH_DEFAULT_MAX_ADDRESSEES,
    1,
    10_000,
  );
  const maxOpenOn = clampInt(
    options.maxOpenOn,
    LETTER_DEPTH_DEFAULT_MAX_OPEN_ON,
    1,
    10_000,
  );
  const returnQuietDays = clampInt(
    options.addresseeReturnQuietDays,
    LETTER_DEPTH_DEFAULT_ADDRESSEE_RETURN_QUIET_DAYS,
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
  const items: LetterItem[] = [];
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
    const marks = extractLetterMarks(entry);
    invalidTagCount += marks.invalidTags.length;
    if (!marks.isLetter) continue;
    const moodEnergy = extractWriterMoodEnergy(entry);
    items.push({
      entry,
      dateKey: key,
      marks,
      profile: profileLetterText(entry.bodyText),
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

  const letterEntries = items.length;
  const from = fromBound ?? rangeDates[0] ?? null;
  const to = toBound ?? rangeDates[rangeDates.length - 1] ?? null;
  const letterDaySet = new Set(items.map((item) => item.dateKey));
  const firstLetterDay = items[0]?.dateKey ?? null;
  const lastLetterDay = items[items.length - 1]?.dateKey ?? null;
  const spanDays =
    firstLetterDay && lastLetterDay
      ? daysBetween(firstLetterDay, lastLetterDay) + 1
      : 0;

  const sourceOrder: LetterMarkSource[] = [
    "field", "addressee", "tag", "kind", "status", "open-on", "method", "prompt",
  ];
  const sourceCounts = sourceOrder.map((source) => ({
    source,
    entries: items.filter((item) => item.marks.sources.includes(source)).length,
  }));

  const wordCounts = items.map((item) => item.profile.words);
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const lengthBands: LetterLengthBand[] = LETTER_LENGTH_BANDS.map((band) => {
    const bandEntries = items.filter(
      (item) =>
        item.profile.words >= band.minWords &&
        (band.maxWords === null || item.profile.words <= band.maxWords),
    ).length;
    return {
      ...band,
      entries: bandEntries,
      share: letterEntries > 0 ? round4(bandEntries / letterEntries) : 0,
    };
  });

  const greeting = items.filter((item) => item.profile.hasGreeting);
  const signOff = items.filter((item) => item.profile.hasSignOff);
  const shapeCounts = new Map<LetterShape, number>();
  for (const item of items) {
    for (const shape of item.profile.shapes) {
      shapeCounts.set(shape, (shapeCounts.get(shape) ?? 0) + 1);
    }
  }
  const shapes = [...shapeCounts.entries()]
    .map(([shape, shapeEntries]) => ({
      shape,
      label: LETTER_SHAPE_LABELS[shape],
      entries: shapeEntries,
      share: letterEntries > 0 ? round4(shapeEntries / letterEntries) : 0,
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));

  // Writer-named addressees: traces, returns, co-occurrence.
  const addresseeTagged = items.filter(
    (item) => item.marks.addressees.length > 0,
  );
  const addresseeLabels = [
    ...new Set(addresseeTagged.flatMap((item) => item.marks.addressees)),
  ];
  const allAddressees: LetterAddresseeTrace[] = addresseeLabels
    .map((label) => {
      const appearances = addresseeTagged.filter((item) =>
        item.marks.addressees.includes(label),
      );
      let returnsAfterQuiet = 0;
      let longestGapDays: number | null = null;
      for (let i = 1; i < appearances.length; i++) {
        const gap = daysBetween(
          appearances[i - 1].dateKey,
          appearances[i].dateKey,
        );
        if (gap >= returnQuietDays) returnsAfterQuiet++;
        longestGapDays =
          longestGapDays === null ? gap : Math.max(longestGapDays, gap);
      }
      return {
        label,
        entries: appearances.length,
        days: new Set(appearances.map((item) => item.dateKey)).size,
        share:
          addresseeTagged.length > 0
            ? round4(appearances.length / addresseeTagged.length)
            : 0,
        firstSeen: appearances[0].dateKey,
        lastSeen: appearances[appearances.length - 1].dateKey,
        returnsAfterQuiet,
        longestGapDays,
        statuses: LETTER_STATUSES.map((status) => ({
          status,
          entries: appearances.filter((item) => item.marks.status === status)
            .length,
        })).filter((count) => count.entries > 0),
        statusUnmarkedEntries: appearances.filter(
          (item) => item.marks.status === null,
        ).length,
        kinds: [
          ...new Set(
            appearances
              .map((item) => item.marks.kind)
              .filter((kind): kind is string => kind !== null),
          ),
        ].sort(),
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));
  const truncatedAddressees = Math.max(0, allAddressees.length - maxAddressees);
  const addressees = allAddressees.slice(0, maxAddressees);

  const pairCounts = new Map<string, number>();
  for (const item of addresseeTagged) {
    const named = [...item.marks.addressees].sort();
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const key = `${named[i]}\u0000${named[j]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const addresseeCoOccurrence = [...pairCounts.entries()]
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
    .slice(0, MAX_ADDRESSEE_PAIRS);

  // Kinds and statuses: the writer's words, counted as recorded.
  const kindTagged = items.filter((item) => item.marks.kind !== null);
  const kindLabels = [...new Set(kindTagged.map((item) => item.marks.kind!))];
  const kinds: LetterKindUse[] = kindLabels
    .map((kind) => {
      const uses = kindTagged.filter((item) => item.marks.kind === kind);
      return {
        kind,
        entries: uses.length,
        share: letterEntries > 0 ? round4(uses.length / letterEntries) : 0,
        writerMarkedEntries: uses.filter(
          (item) => item.marks.kindSource === "writer",
        ).length,
        methodNamedEntries: uses.filter(
          (item) => item.marks.kindSource === "method",
        ).length,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.kind.localeCompare(b.kind));

  const statusMarked = items.filter((item) => item.marks.status !== null);
  const statuses: LetterStatusCount[] = LETTER_STATUSES.map((status) => {
    const statusEntries = statusMarked.filter(
      (item) => item.marks.status === status,
    ).length;
    return {
      status,
      label: LETTER_STATUS_LABELS[status],
      entries: statusEntries,
      share: letterEntries > 0 ? round4(statusEntries / letterEntries) : 0,
    };
  });

  // Open-on dates: arrived is ready, ahead is upcoming, neither is late.
  const openOnItems = items.filter((item) => item.marks.openOn !== null);
  const toOpenOnItem = (item: LetterItem): LetterOpenOnItem => ({
    entryId: item.entry.id,
    writtenDate: item.dateKey,
    openOn: item.marks.openOn!,
    addressees: item.marks.addressees,
    kind: item.marks.kind,
    status: item.marks.status,
  });
  const byOpenOn = (a: LetterItem, b: LetterItem): number =>
    a.marks.openOn! < b.marks.openOn!
      ? -1
      : a.marks.openOn! > b.marks.openOn!
        ? 1
        : a.entry.createdAt - b.entry.createdAt ||
          (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0);
  const readyItems = openOnItems
    .filter((item) => item.marks.openOn! <= today)
    .sort(byOpenOn);
  const upcomingItems = openOnItems
    .filter((item) => item.marks.openOn! > today)
    .sort(byOpenOn);
  const readyToOpen: LetterReadyToOpen[] = readyItems
    .slice(0, maxOpenOn)
    .map((item) => ({
      ...toOpenOnItem(item),
      daysReady: daysBetween(item.marks.openOn!, today),
    }));
  const upcomingOpen: LetterUpcomingOpen[] = upcomingItems
    .slice(0, maxOpenOn)
    .map((item) => ({
      ...toOpenOnItem(item),
      daysUntil: daysBetween(today, item.marks.openOn!),
    }));

  // Methods and prompts the writer tagged on letter entries.
  const methodTagged = items.filter((item) => item.marks.methodId !== null);
  const methodIds = [...new Set(methodTagged.map((item) => item.marks.methodId!))];
  const methods: LetterMethodUse[] = methodIds
    .map((methodId) => {
      const uses = methodTagged.filter(
        (item) => item.marks.methodId === methodId,
      );
      return {
        methodId,
        name: LETTER_METHOD_NAMES.get(methodId) ?? null,
        entries: uses.length,
        share: letterEntries > 0 ? round4(uses.length / letterEntries) : 0,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.methodId.localeCompare(b.methodId));

  const promptTagged = items.filter((item) => item.marks.promptIds.length > 0);
  const promptIds = [...new Set(promptTagged.flatMap((item) => item.marks.promptIds))];
  const prompts: LetterPromptUse[] = promptIds
    .map((promptId) => {
      const uses = promptTagged.filter((item) =>
        item.marks.promptIds.includes(promptId),
      );
      return {
        promptId,
        isLetterPrompt: LETTER_PROMPT_ID_SET.has(promptId),
        entries: uses.length,
        firstSeen: uses[0].dateKey,
        lastSeen: uses[uses.length - 1].dateKey,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.promptId.localeCompare(b.promptId));

  // Writer mood/energy words on the same entries: counts only.
  const moodTagged = items.filter((item) => item.moods.length > 0);
  const moodLabels = [...new Set(moodTagged.flatMap((item) => item.moods))];
  const moodCoTags: LetterMoodCoTag[] = moodLabels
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
  const energyCoTags: LetterMoodCoTag[] = energyLabels
    .map((label) => {
      const count = energyTagged.filter(
        (item) => item.energyLabel === label,
      ).length;
      return {
        label,
        entries: count,
        share: energyTagged.length > 0 ? round4(count / energyTagged.length) : 0,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));

  // Contiguous monthly periods across the range, empty months kept.
  const periods: LetterPeriod[] = [];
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
      const monthItems = items.filter(
        (item) => item.dateKey.slice(0, 7) === monthKey,
      );
      const monthWords = monthItems.reduce(
        (sum, item) => sum + item.profile.words,
        0,
      );
      periods.push({
        key: monthKey,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        start: cursor,
        end: addDays(nextCursor, -1),
        entries: rangeDates.filter((d) => d.slice(0, 7) === monthKey).length,
        countedEntries: countedDates.filter((d) => d.slice(0, 7) === monthKey)
          .length,
        privateEntries: privateDates.filter((d) => d.slice(0, 7) === monthKey)
          .length,
        letterEntries: monthItems.length,
        letterDays: new Set(monthItems.map((item) => item.dateKey)).size,
        words: monthWords,
        meanWords:
          monthItems.length > 0 ? round2(monthWords / monthItems.length) : 0,
        greetingEntries: monthItems.filter((item) => item.profile.hasGreeting)
          .length,
        addresseeTaggedEntries: monthItems.filter(
          (item) => item.marks.addressees.length > 0,
        ).length,
        distinctAddressees: new Set(
          monthItems.flatMap((item) => item.marks.addressees),
        ).size,
        statusMarkedEntries: monthItems.filter(
          (item) => item.marks.status !== null,
        ).length,
      });
      cursor = nextCursor;
    }
  }

  // Earlier/later comparison over the letter span, sample-gated.
  let comparison: LetterComparison | null = null;
  if (firstLetterDay && lastLetterDay && letterEntries >= 6 && spanDays >= 28) {
    const splitDate = addDays(firstLetterDay, Math.floor(spanDays / 2));
    const earlier = items.filter((item) => item.dateKey < splitDate);
    const later = items.filter((item) => item.dateKey >= splitDate);
    if (earlier.length >= 2 && later.length >= 2) {
      const side = (sideItems: LetterItem[]) => ({
        meanWords: round2(
          sideItems.reduce((sum, item) => sum + item.profile.words, 0) /
            sideItems.length,
        ),
        greetingShare: round4(
          sideItems.filter((item) => item.profile.hasGreeting).length /
            sideItems.length,
        ),
        addresseeTaggedShare: round4(
          sideItems.filter((item) => item.marks.addressees.length > 0).length /
            sideItems.length,
        ),
        meanAddressees: round2(
          sideItems.reduce((sum, item) => sum + item.marks.addressees.length, 0) /
            sideItems.length,
        ),
        statusMarkedShare: round4(
          sideItems.filter((item) => item.marks.status !== null).length /
            sideItems.length,
        ),
      });
      const e = side(earlier);
      const l = side(later);
      comparison = {
        splitDate,
        earlierEntries: earlier.length,
        laterEntries: later.length,
        earlierMeanWords: e.meanWords,
        laterMeanWords: l.meanWords,
        earlierGreetingShare: e.greetingShare,
        laterGreetingShare: l.greetingShare,
        earlierAddresseeTaggedShare: e.addresseeTaggedShare,
        laterAddresseeTaggedShare: l.addresseeTaggedShare,
        earlierMeanAddressees: e.meanAddressees,
        laterMeanAddressees: l.meanAddressees,
        earlierStatusMarkedShare: e.statusMarkedShare,
        laterStatusMarkedShare: l.statusMarkedShare,
      };
    }
  }

  const truncatedProfiles = Math.max(0, letterEntries - maxProfiles);
  const shown = truncatedProfiles > 0 ? items.slice(truncatedProfiles) : items;
  const profiles: LetterProfilePoint[] = shown.map((item) => ({
    entryId: item.entry.id,
    dateKey: item.dateKey,
    profile: item.profile,
    addressees: item.marks.addressees,
    kind: item.marks.kind,
    kindSource: item.marks.kindSource,
    status: item.marks.status,
    openOn: item.marks.openOn,
    sources: item.marks.sources,
    methodId: item.marks.methodId,
    promptIds: item.marks.promptIds,
  }));

  const totalSecondPersonWords = items.reduce(
    (sum, item) => sum + item.profile.secondPersonWords,
    0,
  );
  const totalFirstPersonWords = items.reduce(
    (sum, item) => sum + item.profile.firstPersonWords,
    0,
  );

  const observations: string[] = [];
  if (letterEntries === 0) {
    observations.push(
      countedEntries === 0
        ? "No counted (non-private) entries in this range yet, so there is nothing marked as a letter to count."
        : `None of the ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} in this range carries a letter mark. Unmarked entries say nothing either way — marking is the writer's call.`,
    );
  } else {
    observations.push(
      `${letterEntries} of ${countedEntries} counted ${plural(countedEntries, "entry", "entries")} ` +
        `(${Math.round((letterEntries / Math.max(1, countedEntries)) * 100)}%) carry a letter mark, ` +
        `across ${letterDaySet.size} ${plural(letterDaySet.size, "day", "days")} ` +
        `from ${firstLetterDay} to ${lastLetterDay}. Days already written stay counted, whatever the quiet stretches between them.`,
    );
    if (letterEntries >= 5) {
      const both = items.filter(
        (item) => item.profile.hasGreeting && item.profile.hasSignOff,
      ).length;
      observations.push(
        `${greeting.length} of ${letterEntries} letters open with a greeting line and ` +
          `${signOff.length} close with a sign-off line (${both} with both). ` +
          `Shape counts, not a standard — a letter with neither counts the same here.`,
      );
    }
    if (addresseeTagged.length >= 3 && allAddressees.length > 0) {
      const top = allAddressees[0];
      observations.push(
        `Addressees are named on ${addresseeTagged.length} of ${letterEntries} letters, ` +
          `${allAddressees.length} distinct ${plural(allAddressees.length, "name", "names")} in your own tag words. ` +
          `The most-written-to is "${top.label}" on ${top.entries} ${plural(top.entries, "letter", "letters")} ` +
          `(${top.firstSeen} to ${top.lastSeen}); ${allAddressees.filter((a) => a.entries >= 2).length} ` +
          `${plural(allAddressees.filter((a) => a.entries >= 2).length, "name recurs", "names recur")} across letters ` +
          `and ${allAddressees.filter((a) => a.entries === 1).length} ${plural(
            allAddressees.filter((a) => a.entries === 1).length,
            "appears",
            "appear",
          )} once.`,
      );
      const returned = allAddressees.filter((a) => a.returnsAfterQuiet > 0);
      if (returned.length > 0) {
        const example = returned[0];
        observations.push(
          `"${example.label}" was written to again after a quiet stretch of at least ${returnQuietDays} days ` +
            `(${example.returnsAfterQuiet} ${plural(example.returnsAfterQuiet, "return", "returns")}, longest gap ${example.longestGapDays} days). ` +
            `A return is just a name coming back to the page.`,
        );
      }
    }
    if (statusMarked.length >= 3) {
      const recorded = statuses
        .filter((count) => count.entries > 0)
        .map((count) => `${count.entries} ${count.status}`)
        .join(", ");
      observations.push(
        `A status is recorded on ${statusMarked.length} of ${letterEntries} letters (${recorded}). ` +
          `The other ${letterEntries - statusMarked.length} carry no status mark, which says nothing about ` +
          `whether they were sent — that record is yours to make or leave.`,
      );
    }
    if (readyItems.length > 0) {
      observations.push(
        `${readyItems.length} ${plural(readyItems.length, "letter has", "letters have")} an open-on date that has arrived ` +
          `(earliest ${readyItems[0].marks.openOn}), ready to open whenever you choose.`,
      );
    }
    if (upcomingItems.length > 0) {
      observations.push(
        `${upcomingItems.length} ${plural(upcomingItems.length, "letter is", "letters are")} waiting on a future open-on date; ` +
          `the soonest is ${upcomingItems[0].marks.openOn}, in ${daysBetween(today, upcomingItems[0].marks.openOn!)} ${plural(daysBetween(today, upcomingItems[0].marks.openOn!), "day", "days")}.`,
      );
    }
    if (methods.length > 0 && methodTagged.length >= 3) {
      const top = methods[0];
      observations.push(
        `A method is tagged on ${methodTagged.length} of ${letterEntries} letters; ` +
          `the most-used is ${top.name ?? top.methodId} (${top.entries} ${plural(top.entries, "letter", "letters")}).`,
      );
    }
    if (moodTagged.length >= 5 && moodCoTags.length > 0) {
      const top = moodCoTags[0];
      observations.push(
        `A mood word is tagged on ${moodTagged.length} of ${letterEntries} letters; ` +
          `"${top.label}" sits on ${top.entries} of those ${moodTagged.length}. ` +
          `That is tags sharing an entry, counted plainly — no link between the practice and the word is claimed.`,
      );
    }
    if (comparison) {
      observations.push(
        `Before ${comparison.splitDate}, letters average ${comparison.earlierMeanWords} words ` +
          `(${comparison.earlierEntries} letters); from that date on they average ${comparison.laterMeanWords} words ` +
          `(${comparison.laterEntries} letters). A description of letter length on each side of the split, nothing more.`,
      );
    }
  }
  if (privateExcluded > 0) {
    observations.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry was", "entries were")} counted by existence only; ` +
        `their marks and text were not read, so they add nothing to the letter counts above.`,
    );
  }
  if (truncatedProfiles > 0) {
    observations.push(
      `Showing the most recent ${profiles.length} entry profiles; totals cover all ${letterEntries} letters.`,
    );
  }
  if (truncatedAddressees > 0) {
    observations.push(
      `Showing the ${addressees.length} most-written-to addressees of ${allAddressees.length}; counts cover every named addressee.`,
    );
  }

  const labelParts: string[] = [
    letterEntries === 0
      ? "No writer-marked letters in range."
      : `${letterEntries} writer-marked ${plural(letterEntries, "letter", "letters")} ` +
        `on ${letterDaySet.size} ${plural(letterDaySet.size, "day", "days")}, ` +
        `${totalWords} words, ${allAddressees.length} named ${plural(allAddressees.length, "addressee", "addressees")}.`,
  ];
  if (readyItems.length > 0) {
    labelParts.push(
      `${readyItems.length} ready to open (open-on date arrived).`,
    );
  }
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
    letterEntries,
    unmarkedEntries: countedEntries - letterEntries,
    letterShare: countedEntries > 0 ? round4(letterEntries / countedEntries) : 0,
    letterDays: letterDaySet.size,
    firstLetterDay,
    lastLetterDay,
    spanDays,
    sourceCounts,
    emptyEntries: items.filter((item) => item.profile.words === 0).length,
    totalWords,
    meanWords: letterEntries > 0 ? round2(totalWords / letterEntries) : 0,
    medianWords: median(wordCounts),
    minWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
    maxWords: wordCounts.length > 0 ? Math.max(...wordCounts) : 0,
    lengthBands,
    greetingEntries: greeting.length,
    greetingShare: letterEntries > 0 ? round4(greeting.length / letterEntries) : 0,
    signOffEntries: signOff.length,
    signOffShare: letterEntries > 0 ? round4(signOff.length / letterEntries) : 0,
    greetingAndSignOffEntries: items.filter(
      (item) => item.profile.hasGreeting && item.profile.hasSignOff,
    ).length,
    neitherGreetingNorSignOffEntries: items.filter(
      (item) => !item.profile.hasGreeting && !item.profile.hasSignOff,
    ).length,
    signatureLineEntries: items.filter((item) => item.profile.hasSignatureLine)
      .length,
    postscriptEntries: items.filter((item) => item.profile.postscripts > 0).length,
    totalPostscripts: items.reduce(
      (sum, item) => sum + item.profile.postscripts,
      0,
    ),
    datedEntries: items.filter((item) => item.profile.hasDateLine).length,
    questionClosingEntries: items.filter((item) =>
      item.profile.shapes.includes("question-closing"),
    ).length,
    entriesWithQuestions: items.filter((item) => item.profile.questions > 0)
      .length,
    totalQuestions: items.reduce((sum, item) => sum + item.profile.questions, 0),
    totalSecondPersonWords,
    secondPersonShare:
      totalWords > 0 ? round4(totalSecondPersonWords / totalWords) : 0,
    totalFirstPersonWords,
    firstPersonShare:
      totalWords > 0 ? round4(totalFirstPersonWords / totalWords) : 0,
    shapes,
    addresseeTaggedEntries: addresseeTagged.length,
    addresseeUntaggedEntries: letterEntries - addresseeTagged.length,
    distinctAddressees: allAddressees.length,
    addresseesWrittenOnce: allAddressees.filter((a) => a.entries === 1).length,
    recurringAddressees: allAddressees.filter((a) => a.entries >= 2).length,
    addressees,
    truncatedAddressees,
    addresseeCoOccurrence,
    kindTaggedEntries: kindTagged.length,
    kindUntaggedEntries: letterEntries - kindTagged.length,
    kinds,
    statusMarkedEntries: statusMarked.length,
    statusUnmarkedEntries: letterEntries - statusMarked.length,
    statuses,
    openOnEntries: openOnItems.length,
    openOnBeforeWrittenEntries: openOnItems.filter(
      (item) => item.marks.openOn! < item.dateKey,
    ).length,
    readyToOpen,
    truncatedReadyToOpen: Math.max(0, readyItems.length - maxOpenOn),
    upcomingOpen,
    truncatedUpcomingOpen: Math.max(0, upcomingItems.length - maxOpenOn),
    nextOpenOn: upcomingItems[0]?.marks.openOn ?? null,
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
    disclaimer: LETTER_DEPTH_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface LetterChart {
  /** One point per shown month: x is 0–1 across the shown months. */
  points: Array<{
    month: string;
    x: number;
    letterEntries: number;
    letterDays: number;
    meanWords: number;
    greetingEntries: number;
  }>;
  /** Shown addressees as bars, most-written-to first. */
  addressees: Array<{ label: string; entries: number }>;
  /** Writer-recorded statuses as bars, canonical order, zeros kept. */
  statuses: Array<{ status: LetterStatus; label: string; entries: number }>;
  /** Letters with no status recorded, kept beside the status bars. */
  statusUnmarkedEntries: number;
}

export function letterDepthChart(depth: LetterDepth): LetterChart {
  const { periods } = depth;
  return {
    points: periods.map((period, index) => ({
      month: period.key,
      x: periods.length <= 1 ? 0.5 : round4(index / (periods.length - 1)),
      letterEntries: period.letterEntries,
      letterDays: period.letterDays,
      meanWords: period.meanWords,
      greetingEntries: period.greetingEntries,
    })),
    addressees: depth.addressees.map((addressee) => ({
      label: addressee.label,
      entries: addressee.entries,
    })),
    statuses: depth.statuses.map((count) => ({
      status: count.status,
      label: count.label,
      entries: count.entries,
    })),
    statusUnmarkedEntries: depth.statusUnmarkedEntries,
  };
}

/**
 * Plain-text scaffold of the patterns for export or pasting into an
 * entry: disclaimer first, then the label, named addressees, kinds,
 * recorded statuses, open-on letters, monthly counts, and
 * observations. No entry body text is included; the only writer
 * words quoted back are their own addressee, kind, and mood tag
 * labels.
 */
export function letterDepthText(depth: LetterDepth): string {
  const lines: string[] = [
    "Letters — what you marked, counted plainly",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.letterEntries === 0) {
    lines.push("No writer-marked letters in this range yet.");
  } else {
    lines.push(
      `${depth.letterEntries} ${plural(depth.letterEntries, "letter", "letters")} ` +
        `on ${depth.letterDays} ${plural(depth.letterDays, "day", "days")}, ${depth.totalWords} words, ` +
        `${depth.greetingEntries} with a greeting line, ${depth.signOffEntries} with a sign-off line, ` +
        `addressees named on ${depth.addresseeTaggedEntries}.`,
    );
    if (depth.addressees.length > 0) {
      lines.push("", "Named addressees (your tag words):");
      for (const addressee of depth.addressees) {
        lines.push(
          `- ${addressee.label}: ${addressee.entries} ${plural(addressee.entries, "letter", "letters")} ` +
            `(${addressee.firstSeen} to ${addressee.lastSeen})`,
        );
      }
    }
    if (depth.kinds.length > 0) {
      lines.push("", "Kinds:");
      for (const kind of depth.kinds) {
        lines.push(
          `- ${kind.kind}: ${kind.entries} ${plural(kind.entries, "letter", "letters")}`,
        );
      }
    }
    lines.push("", "Recorded statuses (yours to make or leave):");
    for (const count of depth.statuses) {
      if (count.entries > 0) {
        lines.push(
          `- ${count.label}: ${count.entries} ${plural(count.entries, "letter", "letters")}`,
        );
      }
    }
    lines.push(
      `- No status recorded: ${depth.statusUnmarkedEntries} ${plural(depth.statusUnmarkedEntries, "letter", "letters")}`,
    );
    if (depth.readyToOpen.length > 0) {
      lines.push("", "Ready to open (open-on date arrived):");
      for (const item of depth.readyToOpen) {
        lines.push(
          `- Written ${item.writtenDate}, open-on ${item.openOn}` +
            (item.addressees.length > 0
              ? `, to ${item.addressees.join(", ")}`
              : ""),
        );
      }
    }
    if (depth.upcomingOpen.length > 0) {
      lines.push("", "Waiting on a future open-on date:");
      for (const item of depth.upcomingOpen) {
        lines.push(
          `- Written ${item.writtenDate}, open-on ${item.openOn} (in ${item.daysUntil} ${plural(item.daysUntil, "day", "days")})` +
            (item.addressees.length > 0
              ? `, to ${item.addressees.join(", ")}`
              : ""),
        );
      }
    }
    if (depth.methods.length > 0) {
      lines.push("", "Tagged methods:");
      for (const method of depth.methods) {
        lines.push(
          `- ${method.name ?? method.methodId}: ${method.entries} ${plural(method.entries, "letter", "letters")}`,
        );
      }
    }
    if (depth.moodCoTags.length > 0) {
      lines.push("", "Mood words tagged on the same entries (counts only):");
      for (const mood of depth.moodCoTags.slice(0, 12)) {
        lines.push(
          `- ${mood.label}: ${mood.entries} of ${depth.moodTaggedEntries} mood-tagged letters`,
        );
      }
    }
    if (depth.periods.length > 0) {
      lines.push("", "Months:");
      for (const period of depth.periods) {
        lines.push(
          `- ${period.label}: ${period.letterEntries} ${plural(period.letterEntries, "letter", "letters")} ` +
            `on ${period.letterDays} ${plural(period.letterDays, "day", "days")}` +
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
