// Echo & crutch-word finder (plan §3.2).
//
// Reads near-repetition: content words and short (2–3 word) phrases
// that return nearby — within an adjustable window of words, 150 by
// default — and reports how often each returns, its closest return,
// and which sections carry it when the caller supplies sections.
//
// Descriptive, never a verdict: a return can be a refrain, a motif, a
// rhyme anchor, or a habit the writer had not noticed, and the page
// alone does not say which. There is deliberately no score, rank, or
// severity field here, and the copy this module feeds says "returns
// nearby", full stop. The writer stamps a return INTENTIONAL and it
// clears; that declaration lives with the caller (see
// `intentionalKeys`), this module only marks rows it is told about.
//
// Neighbouring modules read different ground: refrainDepth follows
// whole returning lines across a piece, rhetoric reads successive
// clause schemes. This one stays inside the local window, word by
// word, which is where an unnoticed echo actually sits.
//
// Honesty rules: function words (the, and, of…) are excluded from
// word rows because they return everywhere in English; phrases may
// contain them ("in the dark") but must carry at least one content
// word. Identity is normalized lightly — case, curly apostrophes,
// possessives, and simple plurals fold together ("Shadows" /
// "shadow's" / "shadow" are one return) — and the most frequent
// written form is shown beside the normalized key so the folding is
// visible. Verb forms are NOT folded ("burning" ≠ "burned"): that
// guess misreads too often to make silently. Gaps count every word
// in between, function words included, because that is the distance
// a reader actually travels. Phrases never cross a section or line
// boundary. A two-word phrase wholly inside a listed three-word
// phrase with the same count is folded into it, not listed twice.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.
// Same input, same output, every time.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const ECHO_VERSION = "echo-1";

/** Default near-repetition window, in words (plan §3.2: ~150). */
export const DEFAULT_ECHO_WINDOW_WORDS = 150;
/** Words read in one piece; more are counted and named, not read. */
export const MAX_ECHO_WORDS = 200_000;
/** Occurrences listed per row; the count itself stays exact. */
export const MAX_ECHO_OCCURRENCES_LISTED = 50;

/**
 * Function words excluded from word rows. Original authored list of
 * standard English function words (articles, pronouns, prepositions,
 * auxiliaries, conjunctions, common adverbs of degree/time). A
 * writer's own watchlist entry overrides this list — watching "just"
 * or "really" is exactly what the watchlist is for.
 */
export const ECHO_STOPWORDS: ReadonlySet<string> = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am",
  "an", "and", "any", "are", "aren't", "as", "at", "be", "because",
  "been", "before", "being", "below", "between", "both", "but", "by",
  "can", "can't", "cannot", "could", "couldn't", "did", "didn't",
  "do", "does", "doesn't", "doing", "don't", "down", "during",
  "each", "few", "for", "from", "further", "had", "hadn't", "has",
  "hasn't", "have", "haven't", "having", "he", "he'd", "he'll",
  "he's", "her", "here", "here's", "hers", "herself", "him",
  "himself", "his", "how", "how's", "i", "i'd", "i'll", "i'm",
  "i've", "if", "in", "into", "is", "isn't", "it", "it's", "its",
  "itself", "just", "let's", "me", "more", "most", "mustn't", "my",
  "myself", "no", "nor", "not", "now", "of", "off", "on", "once",
  "only", "or", "other", "ought", "our", "ours", "ourselves", "out",
  "over", "own", "same", "shan't", "she", "she'd", "she'll",
  "she's", "should", "shouldn't", "so", "some", "such", "than",
  "that", "that's", "the", "their", "theirs", "them", "themselves",
  "then", "there", "there's", "these", "they", "they'd", "they'll",
  "they're", "they've", "this", "those", "through", "to", "too",
  "under", "until", "up", "very", "was", "wasn't", "we", "we'd",
  "we'll", "we're", "we've", "were", "weren't", "what", "what's",
  "when", "when's", "where", "where's", "which", "while", "who",
  "who's", "whom", "why", "why's", "will", "with", "won't", "would",
  "wouldn't", "you", "you'd", "you'll", "you're", "you've", "your",
  "yours", "yourself", "yourselves",
]);

export interface EchoSectionInput {
  /** Stable id if the caller has one; falls back to the label. */
  id?: string;
  /** Writer-facing section name, e.g. "Chorus", "Chapter 2". */
  label: string;
  text: string;
}

export interface EchoInput {
  /** Whole-piece text. Used when `sections` is absent or empty. */
  text?: string;
  /**
   * Headed parts in reading order. When present and non-empty these
   * win over `text`, and every return is attributed to its sections.
   * Word positions run continuously across sections, so a chorus
   * returning after a short verse still counts as nearby.
   */
  sections?: readonly EchoSectionInput[];
}

export interface EchoOptions {
  /** Near-repetition window in words. Default 150. */
  windowWords?: number;
  /** Minimum total occurrences for a row. Default 2. */
  minCount?: number;
  /** Shortest content word listed. Default 3. Watchlist overrides. */
  minWordLength?: number;
  /** Read 2–3 word phrases as well as single words. Default true. */
  includePhrases?: boolean;
  /** Rows listed per kind (words, phrases); totals stay exact. Default 60. */
  maxRows?: number;
  /**
   * The writer's personal watchlist: words or short phrases counted
   * exactly as asked — function words included, no window or minimum
   * applied, zero counts reported rather than hidden.
   */
  watchlist?: readonly string[];
  /**
   * Row keys ("word:shadow", "phrase:in the dark") the writer has
   * stamped INTENTIONAL. Matching rows are marked, not removed, so
   * the caller decides how a stamped return is shown.
   */
  intentionalKeys?: readonly string[];
}

export interface EchoOccurrence {
  /** 0-based position among all words in the piece. */
  wordIndex: number;
  /** Section id/label, present only when sections were supplied. */
  sectionId?: string;
  sectionLabel?: string;
  /** 1-based line within its section (or within the whole text). */
  line: number;
  /** Character offset within its section's text (or the whole text). */
  charOffset: number;
}

export interface EchoSectionCount {
  sectionId: string;
  sectionLabel: string;
  count: number;
}

export interface EchoRow {
  /** Stable key for persistence: "word:<normalized>" / "phrase:<normalized>". */
  key: string;
  kind: "word" | "phrase";
  /** Most frequent written form, as the writer wrote it. */
  display: string;
  /** Normalized identity the returns were grouped by. */
  normalized: string;
  /** Total occurrences in the piece. */
  count: number;
  /** Occurrence pairs (consecutive) landing inside the window. */
  nearbyPairs: number;
  /**
   * Closest return: smallest word-distance between two consecutive
   * occurrences (1 = immediately repeated). Always ≤ windowWords
   * for listed rows.
   */
  closestGapWords: number;
  firstWordIndex: number;
  lastWordIndex: number;
  /** Per-section counts in reading order; empty without sections. */
  sections: EchoSectionCount[];
  /** Listed occurrences, capped; `count` stays exact. */
  occurrences: EchoOccurrence[];
  occurrencesTruncated: boolean;
  /** True when the writer stamped this return INTENTIONAL. */
  intentional: boolean;
}

export interface EchoWatchlistRow {
  /** The entry as the writer typed it (trimmed). */
  entry: string;
  normalized: string;
  count: number;
  /** Null when the entry occurs fewer than twice. */
  closestGapWords: number | null;
  sections: EchoSectionCount[];
  occurrences: EchoOccurrence[];
  occurrencesTruncated: boolean;
}

export interface EchoResult {
  version: string;
  provenance: Provenance;
  windowWords: number;
  /** All words read (function words included). */
  totalWords: number;
  /** Words past MAX_ECHO_WORDS, counted but not read. */
  wordsBeyondCap: number;
  /** Content words read (function words and short words set aside). */
  contentWords: number;
  /** Word rows, closest return first. */
  words: EchoRow[];
  /** Phrase rows, closest return first. */
  phrases: EchoRow[];
  /** Words and phrases together, closest return first. */
  rows: EchoRow[];
  /** Exact row totals before the maxRows cap. */
  totalWordRows: number;
  totalPhraseRows: number;
  watchlist: EchoWatchlistRow[];
  /** Plain-language limits of this reading, for display as-is. */
  notes: string[];
}

interface Token {
  /** Written form, original case. */
  surface: string;
  /** Normalized identity (see normalizeEchoWord). */
  normalized: string;
  wordIndex: number;
  sectionIndex: number; // -1 when no sections supplied
  line: number;
  charOffset: number;
  content: boolean;
}

const TOKEN_PATTERN = /[\p{L}][\p{L}\p{M}'’-]*/gu;

/**
 * Light, visible normalization: lowercase, curly apostrophe folded,
 * trailing punctuation marks dropped, possessive 's dropped, simple
 * plurals folded (shadows→shadow, cities→city, classes→class).
 * Nothing else is guessed at.
 */
export function normalizeEchoWord(raw: string): string {
  let word = raw.toLowerCase().replace(/’/g, "'").replace(/['-]+$/g, "");
  if (word.endsWith("'s") && word.length > 3) word = word.slice(0, -2);
  if (word.length > 4 && word.endsWith("ies")) {
    word = `${word.slice(0, -3)}y`;
  } else if (word.length > 4 && /(?:s|x|z|ch|sh)es$/.test(word)) {
    word = word.slice(0, -2);
  } else if (
    word.length > 3 &&
    word.endsWith("s") &&
    !/(?:ss|us|is)$/.test(word)
  ) {
    word = word.slice(0, -1);
  }
  return word;
}

function tokenize(
  input: EchoInput,
  minWordLength: number,
): { tokens: Token[]; sections: EchoSectionInput[]; wordsBeyondCap: number } {
  const sections =
    input.sections && input.sections.length > 0 ? [...input.sections] : [];
  const parts: { text: string; sectionIndex: number }[] =
    sections.length > 0
      ? sections.map((section, index) => ({ text: section.text, sectionIndex: index }))
      : [{ text: input.text ?? "", sectionIndex: -1 }];

  const tokens: Token[] = [];
  let wordsBeyondCap = 0;
  for (const part of parts) {
    // Line starts, for 1-based line attribution by char offset.
    const lineStarts: number[] = [0];
    for (let i = 0; i < part.text.length; i += 1) {
      if (part.text[i] === "\n") lineStarts.push(i + 1);
    }
    let lineCursor = 0;
    for (const match of part.text.matchAll(TOKEN_PATTERN)) {
      const surface = match[0].replace(/['-]+$/g, "");
      if (surface === "") continue;
      if (tokens.length >= MAX_ECHO_WORDS) {
        wordsBeyondCap += 1;
        continue;
      }
      const charOffset = match.index;
      while (
        lineCursor + 1 < lineStarts.length &&
        lineStarts[lineCursor + 1] <= charOffset
      ) {
        lineCursor += 1;
      }
      const normalized = normalizeEchoWord(surface);
      tokens.push({
        surface,
        normalized,
        wordIndex: tokens.length,
        sectionIndex: part.sectionIndex,
        line: lineCursor + 1,
        charOffset,
        content:
          normalized.length >= minWordLength && !ECHO_STOPWORDS.has(normalized),
      });
    }
  }
  return { tokens, sections, wordsBeyondCap };
}

interface Group {
  normalized: string;
  kind: "word" | "phrase";
  starts: Token[]; // first token of each occurrence
  surfaces: Map<string, number>;
}

function closestGap(starts: readonly Token[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < starts.length; i += 1) {
    best = Math.min(best, starts[i].wordIndex - starts[i - 1].wordIndex);
  }
  return best;
}

function sectionCounts(
  starts: readonly Token[],
  sections: readonly EchoSectionInput[],
): EchoSectionCount[] {
  if (sections.length === 0) return [];
  // Merge by section id: a chorus written out twice is one section
  // name carrying both returns, listed once in first-appearance order.
  const merged = new Map<string, EchoSectionCount>();
  for (const token of starts) {
    const section = sections[token.sectionIndex];
    const sectionId = section.id ?? section.label;
    const existing = merged.get(sectionId);
    if (existing) existing.count += 1;
    else merged.set(sectionId, { sectionId, sectionLabel: section.label, count: 1 });
  }
  return [...merged.values()];
}

function occurrencesOf(
  starts: readonly Token[],
  sections: readonly EchoSectionInput[],
): { occurrences: EchoOccurrence[]; truncated: boolean } {
  const listed = starts.slice(0, MAX_ECHO_OCCURRENCES_LISTED);
  return {
    truncated: starts.length > listed.length,
    occurrences: listed.map((token) => ({
      wordIndex: token.wordIndex,
      ...(token.sectionIndex >= 0
        ? {
            sectionId:
              sections[token.sectionIndex].id ??
              sections[token.sectionIndex].label,
            sectionLabel: sections[token.sectionIndex].label,
          }
        : {}),
      line: token.line,
      charOffset: token.charOffset,
    })),
  };
}

function mostFrequentSurface(surfaces: Map<string, number>): string {
  let best = "";
  let bestCount = -1;
  // Map order is first-appearance order; ties keep the earlier form.
  for (const [surface, count] of surfaces) {
    if (count > bestCount) {
      best = surface;
      bestCount = count;
    }
  }
  return best;
}

function toRow(
  group: Group,
  sections: readonly EchoSectionInput[],
  windowWords: number,
  intentionalKeys: ReadonlySet<string>,
): EchoRow {
  const key = `${group.kind}:${group.normalized}`;
  const { occurrences, truncated } = occurrencesOf(group.starts, sections);
  let nearbyPairs = 0;
  for (let i = 1; i < group.starts.length; i += 1) {
    if (group.starts[i].wordIndex - group.starts[i - 1].wordIndex <= windowWords) {
      nearbyPairs += 1;
    }
  }
  return {
    key,
    kind: group.kind,
    display: mostFrequentSurface(group.surfaces),
    normalized: group.normalized,
    count: group.starts.length,
    nearbyPairs,
    closestGapWords: closestGap(group.starts),
    firstWordIndex: group.starts[0].wordIndex,
    lastWordIndex: group.starts[group.starts.length - 1].wordIndex,
    sections: sectionCounts(group.starts, sections),
    occurrences,
    occurrencesTruncated: truncated,
    intentional: intentionalKeys.has(key),
  };
}

/** Closest return first, then most returns, then first appearance. */
function compareRows(a: EchoRow, b: EchoRow): number {
  return (
    a.closestGapWords - b.closestGapWords ||
    b.count - a.count ||
    a.firstWordIndex - b.firstWordIndex ||
    (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  );
}

function watchlistRows(
  entries: readonly string[],
  tokens: readonly Token[],
  sections: readonly EchoSectionInput[],
): EchoWatchlistRow[] {
  const seen = new Set<string>();
  const rows: EchoWatchlistRow[] = [];
  for (const rawEntry of entries) {
    const entry = rawEntry.trim();
    if (entry === "") continue;
    const words = [...entry.matchAll(TOKEN_PATTERN)].map((match) =>
      normalizeEchoWord(match[0]),
    );
    if (words.length === 0) continue;
    const normalized = words.join(" ");
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    const starts: Token[] = [];
    for (let i = 0; i + words.length <= tokens.length; i += 1) {
      let matches = true;
      for (let j = 0; j < words.length; j += 1) {
        const token = tokens[i + j];
        if (
          token.normalized !== words[j] ||
          token.sectionIndex !== tokens[i].sectionIndex ||
          (words.length > 1 && token.line !== tokens[i].line)
        ) {
          matches = false;
          break;
        }
      }
      if (matches) starts.push(tokens[i]);
    }
    const { occurrences, truncated } = occurrencesOf(starts, sections);
    rows.push({
      entry,
      normalized,
      count: starts.length,
      closestGapWords: starts.length >= 2 ? closestGap(starts) : null,
      sections: sectionCounts(starts, sections),
      occurrences,
      occurrencesTruncated: truncated,
    });
  }
  return rows;
}

/**
 * Find words and short phrases that return nearby. A row is listed
 * only when at least two consecutive occurrences land within
 * `windowWords` of each other; a word used twice at opposite ends
 * of a long piece is not an echo and is not listed.
 */
export function analyzeEcho(
  input: EchoInput,
  options: EchoOptions = {},
): EchoResult {
  const windowWords = Math.max(
    1,
    Math.floor(options.windowWords ?? DEFAULT_ECHO_WINDOW_WORDS),
  );
  const minCount = Math.max(2, Math.floor(options.minCount ?? 2));
  const minWordLength = Math.max(1, Math.floor(options.minWordLength ?? 3));
  const maxRows = Math.max(0, Math.floor(options.maxRows ?? 60));
  const intentionalKeys = new Set(options.intentionalKeys ?? []);

  const { tokens, sections, wordsBeyondCap } = tokenize(input, minWordLength);

  const wordGroups = new Map<string, Group>();
  const phraseGroups = new Map<string, Group>();
  const addTo = (
    map: Map<string, Group>,
    kind: "word" | "phrase",
    normalized: string,
    start: Token,
    surface: string,
  ): void => {
    let group = map.get(normalized);
    if (!group) {
      group = { normalized, kind, starts: [], surfaces: new Map() };
      map.set(normalized, group);
    }
    group.starts.push(start);
    group.surfaces.set(surface, (group.surfaces.get(surface) ?? 0) + 1);
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.content) {
      addTo(wordGroups, "word", token.normalized, token, token.surface);
    }
    if (options.includePhrases !== false) {
      for (const length of [2, 3] as const) {
        if (i + length > tokens.length) continue;
        const slice = tokens.slice(i, i + length);
        // Phrases stay inside one line of one section, and must
        // carry at least one content word.
        if (
          slice.some(
            (t) => t.sectionIndex !== token.sectionIndex || t.line !== token.line,
          ) ||
          !slice.some((t) => t.content)
        ) {
          continue;
        }
        addTo(
          phraseGroups,
          "phrase",
          slice.map((t) => t.normalized).join(" "),
          token,
          slice.map((t) => t.surface).join(" "),
        );
      }
    }
  }

  const qualifies = (group: Group): boolean =>
    group.starts.length >= minCount && closestGap(group.starts) <= windowWords;

  // Fold a two-word phrase into a three-word phrase when every one
  // of its returns is part of that longer return, same count.
  const trigramStarts = new Map<string, Set<number>>();
  for (const group of phraseGroups.values()) {
    if (group.normalized.split(" ").length !== 3 || !qualifies(group)) continue;
    for (const start of group.starts) {
      for (const covered of [start.wordIndex, start.wordIndex + 1]) {
        let set = trigramStarts.get(group.normalized);
        if (!set) {
          set = new Set();
          trigramStarts.set(group.normalized, set);
        }
        set.add(covered);
      }
    }
  }
  const foldedBigrams = new Set<string>();
  for (const group of phraseGroups.values()) {
    const parts = group.normalized.split(" ");
    if (parts.length !== 2 || !qualifies(group)) continue;
    for (const [trigram, covered] of trigramStarts) {
      const triParts = trigram.split(" ");
      const isPart =
        (triParts[0] === parts[0] && triParts[1] === parts[1]) ||
        (triParts[1] === parts[0] && triParts[2] === parts[1]);
      if (
        isPart &&
        phraseGroups.get(trigram)?.starts.length === group.starts.length &&
        group.starts.every((start) => covered.has(start.wordIndex))
      ) {
        foldedBigrams.add(group.normalized);
        break;
      }
    }
  }

  const wordRows = [...wordGroups.values()]
    .filter(qualifies)
    .map((group) => toRow(group, sections, windowWords, intentionalKeys))
    .sort(compareRows);
  const phraseRows = [...phraseGroups.values()]
    .filter((group) => qualifies(group) && !foldedBigrams.has(group.normalized))
    .map((group) => toRow(group, sections, windowWords, intentionalKeys))
    .sort(compareRows);

  const words = wordRows.slice(0, maxRows);
  const phrases = phraseRows.slice(0, maxRows);

  const notes = [
    `A return is listed when it comes back within ${windowWords} words. ` +
      "Function words (the, and, of…) are set aside; your watchlist counts exactly what you name.",
    "Plurals and possessives fold together (shadows / shadow); verb forms do not (burning / burned stay separate).",
  ];
  if (wordsBeyondCap > 0) {
    notes.push(
      `Only the first ${MAX_ECHO_WORDS.toLocaleString("en-US")} words were read; ` +
        `${wordsBeyondCap.toLocaleString("en-US")} more were counted but not read.`,
    );
  }

  return {
    version: ECHO_VERSION,
    provenance: { ...ORIGINAL_PROVENANCE, version: ECHO_VERSION },
    windowWords,
    totalWords: tokens.length,
    wordsBeyondCap,
    contentWords: tokens.filter((token) => token.content).length,
    words,
    phrases,
    rows: [...words, ...phrases].sort(compareRows),
    totalWordRows: wordRows.length,
    totalPhraseRows: phraseRows.length,
    watchlist: watchlistRows(options.watchlist ?? [], tokens, sections),
    notes,
  };
}
