// VersoPad wave13 lane3 — scene pacing (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like dialogueDepth.ts / tensionMotif.ts, so
// the coordinator can barrel it into src/story/index.ts later). The
// coordinator supplies scenes in document order — id, title, optional
// chapter/kind, and text (or a supplied word count when text is not
// available) — and views render these derivations.
//
// Deliberately distinct from its neighbours:
//   - tensionMotif.ts is writer-TAGGED tension per section. Pacing
//     here is measured from the text itself (scene lengths, sentence
//     cadence, dialogue density, paragraph density), and the writer's
//     intended tempo is kept as a separate tag cross-tabulated
//     against the measurements, never merged into them.
//   - dialogueDepth.ts balances dialogue against action beats inside
//     one exchange. This module works a level up: how scenes are
//     sized and sequenced across a document, and how their internal
//     cadence shifts from scene to scene.
//   - novelDepth.ts paceSchedule/planWritingPace pace WORD GOALS to
//     a deadline. Nothing here is about production speed; estimated
//     reading minutes are a reading-time ruler, not a target.
//   - pagination.ts estimates pages/runtime for screenplay formats.
//     Reading minutes here are format-agnostic words-per-minute.
//
// Descriptive, never graded, and deliberately no composite "pace
// score": a single number would pretend that short scenes, short
// sentences, and dense dialogue are interchangeable. Instead each
// scene gets separate, inspectable axes —
//   1. Length band, RELATIVE to the document's own median scene
//      (brief / compact / typical / extended / expansive). A scene
//      is never "too long" here; it is longer than this document's
//      usual scene, by a stated ratio. The same 2,000-word scene is
//      expansive in a flash-fiction collection and brief in an epic.
//   2. Sentence cadence (staccato … sweeping) from mean sentence
//      length, with the full sentence-length bucket distribution
//      beside it so a mean hiding two extremes stays visible.
//   3. Dialogue density (share of words inside quotes, or a supplied
//      dialogue word count) and paragraph density (mean paragraph
//      length) — how much white space the scene breathes with.
// Sequence derivations (transitions, short/long-side runs, segment
// profiles, chapter/kind tables) describe the rhythm those axes make
// across the document. Runs of brief scenes and runs of expansive
// scenes are reported as stretches to look at, not faults — a
// breathless montage and a single sustained set piece are both
// structures.
//
// Heuristics, stated plainly: words are letter/number tokens
// (contractions count once); sentences split on terminal punctuation
// with a closed abbreviation list, initials, decimals, and ellipses
// handled, and a lowercase continuation after a terminator (a
// dialogue tag: `"What?" she asked.`) does not split; paragraph
// breaks are sentence boundaries even without punctuation, so
// headings and fragments count as sentences. Dialogue words are
// words inside curly/straight quotes (curly single-quote and
// em-dash dialogue are opt-in, both ambiguous); a supplied dialogueWordCount
// overrides the quote estimate, and scenes with neither text nor a
// supplied count report dialogue as unknown rather than zero. A
// supplied wordCount is used only when no text is supplied — when
// text exists the measured count wins, so every derived share rests
// on the same words. English heuristics only.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// pacing data for locked private documents.

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
const cleanCount = (v: unknown, cap: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.min(cap, Math.trunc(v)) : null;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;
const share = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;
const clampInt = (
  v: number | undefined, fallback: number, min: number, max: number,
): number => v !== undefined && Number.isFinite(v)
  ? Math.max(min, Math.min(max, Math.trunc(v))) : fallback;

/** Percentile by linear interpolation between closest ranks (the
 *  common "type 7" method). Input need not be sorted. Null when
 *  empty. Exported so scene-length statistics are reproducible. */
export function pacingPercentile(
  values: readonly number[], p: number,
): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const rank = (Math.max(0, Math.min(100, p)) / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

const medianOf = (values: readonly number[]): number | null =>
  pacingPercentile(values, 50);
const meanOf = (values: readonly number[]): number | null =>
  values.length > 0
    ? values.reduce((s, v) => s + v, 0) / values.length : null;

export interface PacingDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Scene/tag the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Descriptive axes: band / cadence / density definitions              */
/* ------------------------------------------------------------------ */

/** Scene length relative to the document median scene. Ratios are
 *  roughly symmetric on a log scale (0.5× brief, 2× expansive). */
export const SCENE_LENGTH_BANDS = [
  "empty", "brief", "compact", "typical", "extended", "expansive",
] as const;
export type SceneLengthBand = (typeof SCENE_LENGTH_BANDS)[number];

export const SCENE_LENGTH_BAND_DEFS: readonly {
  band: SceneLengthBand; label: string; description: string;
}[] = [
  { band: "empty", label: "Empty",
    description: "No words yet — a placeholder, a heading, or a scene still to write." },
  { band: "brief", label: "Brief",
    description: "Under half the document's median scene length." },
  { band: "compact", label: "Compact",
    description: "Half to 0.85× the median scene length." },
  { band: "typical", label: "Typical",
    description: "0.85× to 1.18× the median — this document's usual scene size." },
  { band: "extended", label: "Extended",
    description: "1.18× to under twice the median scene length." },
  { band: "expansive", label: "Expansive",
    description: "At least twice the median scene length — a set piece relative to this document." },
];

/** Classify a scene's length against the document median. A zero
 *  median with a non-empty scene reads expansive (the median scene
 *  is empty, so any written scene stands out against it). */
export function classifySceneLengthBand(
  words: number, medianWords: number | null,
): SceneLengthBand {
  if (words <= 0) return "empty";
  if (medianWords === null || medianWords <= 0) return "expansive";
  const ratio = words / medianWords;
  if (ratio < 0.5) return "brief";
  if (ratio < 0.85) return "compact";
  if (ratio <= 1.18) return "typical";
  if (ratio < 2) return "extended";
  return "expansive";
}

/** Which side of typical a band sits on, for run/alternation reads. */
export type SceneLengthSide = "empty" | "short-side" | "typical" | "long-side";

export function sceneLengthSide(band: SceneLengthBand): SceneLengthSide {
  if (band === "empty") return "empty";
  if (band === "brief" || band === "compact") return "short-side";
  if (band === "typical") return "typical";
  return "long-side";
}

/** Mean sentence length bands. Labels describe cadence, not quality:
 *  staccato suits a chase and sweeping suits a reverie. */
export const SENTENCE_CADENCES = [
  "staccato", "brisk", "measured", "flowing", "sweeping",
] as const;
export type SentenceCadence = (typeof SENTENCE_CADENCES)[number];

export const SENTENCE_CADENCE_DEFS: readonly {
  cadence: SentenceCadence; label: string; maxMeanWords: number | null;
  description: string;
}[] = [
  { cadence: "staccato", label: "Staccato", maxMeanWords: 7,
    description: "Mean sentence of 7 words or fewer — fragments and short strikes." },
  { cadence: "brisk", label: "Brisk", maxMeanWords: 12,
    description: "Mean sentence over 7 to 12 words." },
  { cadence: "measured", label: "Measured", maxMeanWords: 20,
    description: "Mean sentence over 12 to 20 words." },
  { cadence: "flowing", label: "Flowing", maxMeanWords: 30,
    description: "Mean sentence over 20 to 30 words." },
  { cadence: "sweeping", label: "Sweeping", maxMeanWords: null,
    description: "Mean sentence over 30 words — long, rolling constructions." },
];

export function classifySentenceCadence(
  meanSentenceWords: number | null,
): SentenceCadence | null {
  if (meanSentenceWords === null || meanSentenceWords <= 0) return null;
  for (const def of SENTENCE_CADENCE_DEFS) {
    if (def.maxMeanWords === null || meanSentenceWords <= def.maxMeanWords) {
      return def.cadence;
    }
  }
  return "sweeping";
}

/** Sentence-length buckets, reported beside every mean. */
export const SENTENCE_LENGTH_BUCKETS = [
  "fragment", "short", "medium", "long", "very-long",
] as const;
export type SentenceLengthBucket = (typeof SENTENCE_LENGTH_BUCKETS)[number];

export const SENTENCE_BUCKET_DEFS: readonly {
  bucket: SentenceLengthBucket; label: string;
  minWords: number; maxWords: number | null;
}[] = [
  { bucket: "fragment", label: "Fragment (≤5)", minWords: 1, maxWords: 5 },
  { bucket: "short", label: "Short (6–12)", minWords: 6, maxWords: 12 },
  { bucket: "medium", label: "Medium (13–25)", minWords: 13, maxWords: 25 },
  { bucket: "long", label: "Long (26–40)", minWords: 26, maxWords: 40 },
  { bucket: "very-long", label: "Very long (41+)", minWords: 41, maxWords: null },
];

export function sentenceLengthBucket(words: number): SentenceLengthBucket {
  for (const def of SENTENCE_BUCKET_DEFS) {
    if (def.maxWords === null || words <= def.maxWords) return def.bucket;
  }
  return "very-long";
}

export type SentenceBucketCounts = Record<SentenceLengthBucket, number>;

const emptyBucketCounts = (): SentenceBucketCounts => ({
  fragment: 0, short: 0, medium: 0, long: 0, "very-long": 0,
});

/** Share of a scene's words that are dialogue. */
export const DIALOGUE_DENSITIES = [
  "unknown", "no-dialogue", "sparse", "mixed", "dialogue-led",
  "dialogue-dominant",
] as const;
export type DialogueDensity = (typeof DIALOGUE_DENSITIES)[number];

export const DIALOGUE_DENSITY_DEFS: readonly {
  density: DialogueDensity; label: string; description: string;
}[] = [
  { density: "unknown", label: "Unknown",
    description: "No text and no supplied dialogue count, so dialogue share cannot be measured — reported unknown, never as zero." },
  { density: "no-dialogue", label: "No dialogue",
    description: "Measured text with no quoted (or supplied) dialogue words." },
  { density: "sparse", label: "Sparse",
    description: "Under 15% of words are dialogue." },
  { density: "mixed", label: "Mixed",
    description: "15% to under 40% of words are dialogue." },
  { density: "dialogue-led", label: "Dialogue-led",
    description: "40% to under 70% of words are dialogue." },
  { density: "dialogue-dominant", label: "Dialogue-dominant",
    description: "70% or more of words are dialogue." },
];

export function classifyDialogueDensity(
  dialogueShare: number | null,
): DialogueDensity {
  if (dialogueShare === null) return "unknown";
  if (dialogueShare <= 0) return "no-dialogue";
  if (dialogueShare < 0.15) return "sparse";
  if (dialogueShare < 0.4) return "mixed";
  if (dialogueShare < 0.7) return "dialogue-led";
  return "dialogue-dominant";
}

/** Mean paragraph length bands — how much white space a scene has. */
export const PARAGRAPH_DENSITIES = [
  "airy", "open", "dense", "sustained",
] as const;
export type ParagraphDensity = (typeof PARAGRAPH_DENSITIES)[number];

export const PARAGRAPH_DENSITY_DEFS: readonly {
  density: ParagraphDensity; label: string; maxMeanWords: number | null;
  description: string;
}[] = [
  { density: "airy", label: "Airy", maxMeanWords: 25,
    description: "Mean paragraph of 25 words or fewer — frequent breaks, much white space." },
  { density: "open", label: "Open", maxMeanWords: 60,
    description: "Mean paragraph over 25 to 60 words." },
  { density: "dense", label: "Dense", maxMeanWords: 120,
    description: "Mean paragraph over 60 to 120 words." },
  { density: "sustained", label: "Sustained", maxMeanWords: null,
    description: "Mean paragraph over 120 words — long unbroken blocks." },
];

export function classifyParagraphDensity(
  meanParagraphWords: number | null,
): ParagraphDensity | null {
  if (meanParagraphWords === null || meanParagraphWords <= 0) return null;
  for (const def of PARAGRAPH_DENSITY_DEFS) {
    if (def.maxMeanWords === null || meanParagraphWords <= def.maxMeanWords) {
      return def.density;
    }
  }
  return "sustained";
}

/* ------------------------------------------------------------------ */
/* Scene inputs                                                        */
/* ------------------------------------------------------------------ */

/** One scene in document order. `kind` is the writer's/coordinator's
 *  open vocabulary ("action", "reflection", "confrontation", …) —
 *  never inferred from text. `beatCount` is likewise supplied (story
 *  beats/turns the writer counts in the scene); pacing reports words
 *  per beat only where a count was supplied. */
export interface ScenePacingScene {
  id: string;
  title: string;
  chapterId: string | null;
  /** Open vocabulary; "" = unclassified. */
  kind: string;
  /** Scene text; "" when unavailable. Capped at 1,000,000 chars. */
  text: string;
  /** Supplied word count, used only when `text` is empty. */
  wordCount: number | null;
  /** Supplied dialogue words; overrides the quote estimate. */
  dialogueWordCount: number | null;
  /** Supplied beat/turn count; null = not counted. */
  beatCount: number | null;
}

/** Sanitize untrusted data. Null = no usable id. A scene with no
 *  text and no counts is kept: an empty scene is pacing information. */
export function sanitizeScenePacingScene(
  raw: unknown,
): ScenePacingScene | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    chapterId: cleanId(raw.chapterId) || null,
    kind: cleanText(raw.kind, 40).toLowerCase(),
    text: typeof raw.text === "string" ? raw.text.slice(0, 1_000_000) : "",
    wordCount: cleanCount(raw.wordCount, 10_000_000),
    dialogueWordCount: cleanCount(raw.dialogueWordCount, 10_000_000),
    beatCount: cleanCount(raw.beatCount, 100_000),
  };
}

/** Sanitize a list in document order. Duplicate ids keep the FIRST
 *  scene (order is meaning here; a later duplicate is ambiguous) and
 *  are reported, as is the total dropped count. */
export function sanitizeScenePacingScenes(raw: unknown): {
  scenes: ScenePacingScene[]; dropped: number; duplicateIds: string[];
} {
  if (!Array.isArray(raw)) return { scenes: [], dropped: 0, duplicateIds: [] };
  const scenes: ScenePacingScene[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const scene = sanitizeScenePacingScene(item);
    if (!scene) { dropped += 1; continue; }
    if (seen.has(scene.id)) {
      dropped += 1;
      if (!duplicateIds.includes(scene.id)) duplicateIds.push(scene.id);
      continue;
    }
    seen.add(scene.id);
    scenes.push(scene);
  }
  return { scenes, dropped, duplicateIds };
}

/** Structural view of a story section, so the coordinator can pass
 *  sections + body text straight in without this module importing
 *  tree.ts. Sections with no supplied text are kept as empty scenes
 *  (unlike dialogueDepth's exchange adapter, where a textless block
 *  carries no beat): an unwritten scene still occupies a slot in the
 *  sequence. Pass wordCounts for sections whose text is unavailable
 *  but whose length is known. */
export interface PacingSectionRef {
  id: string;
  title?: string;
  chapterId?: string | null;
  kind?: string;
}

export function pacingScenesFromSections(
  sections: readonly PacingSectionRef[],
  textBySectionId: Readonly<Record<string, string>>,
  options: {
    wordCounts?: Readonly<Record<string, number>>;
    dialogueWordCounts?: Readonly<Record<string, number>>;
    beatCounts?: Readonly<Record<string, number>>;
  } = {},
): ScenePacingScene[] {
  return sanitizeScenePacingScenes(sections.map((section) => ({
    id: section.id,
    title: section.title ?? "",
    chapterId: section.chapterId ?? null,
    kind: section.kind ?? "",
    text: textBySectionId[section.id] ?? "",
    wordCount: options.wordCounts?.[section.id] ?? null,
    dialogueWordCount: options.dialogueWordCounts?.[section.id] ?? null,
    beatCount: options.beatCounts?.[section.id] ?? null,
  }))).scenes;
}

/* ------------------------------------------------------------------ */
/* Text measurement                                                    */
/* ------------------------------------------------------------------ */

const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

export function countPacingWords(text: string): number {
  return [...(text ?? "").matchAll(WORD_RE)].length;
}

/** Paragraphs: blocks separated by blank lines, trimmed, non-empty. */
export function splitPacingParagraphs(text: string): string[] {
  return (text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

/** Closed abbreviation list whose period does not end a sentence.
 *  Lowercase, without the trailing period; dotted forms ("e.g")
 *  included. A sentence genuinely ending in one of these merges
 *  with the next — a stated limit of the heuristic. */
export const PACING_ABBREVIATIONS: readonly string[] = [
  "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc",
  "e.g", "i.e", "a.m", "p.m", "u.s", "u.k", "no", "fig", "approx",
  "dept", "est", "inc", "ltd", "co", "mt", "ft", "gen", "sen",
  "rep", "gov", "sgt", "capt", "lt", "col",
];
const ABBREVIATION_SET = new Set(PACING_ABBREVIATIONS);

const TERMINATOR_RE = /[.!?…]+["'”’)\]]*/g;

/** Dialogue attribution verbs: a quoted terminator followed by a
 *  name/pronoun + one of these (or the verb first: `"Go." Said
 *  Mara.`) is one sentence, even when the name is capitalized.
 *  `"Now?" Tomas asked.` stays whole; `"Now?" Tomas left.` splits. */
const ATTRIBUTION_VERBS = new Set([
  "said", "asked", "replied", "answered", "whispered", "shouted",
  "murmured", "cried", "added", "continued", "called", "yelled",
  "snapped", "muttered", "breathed",
  "agreed", "protested", "insisted", "warned", "promised", "began",
  "finished", "repeated", "demanded", "pleaded", "growled", "hissed",
  "sang", "read", "wrote", "thought", "wondered",
]);

/** True when the period at `dotIndex` belongs to an abbreviation, a
 *  single-letter initial ("A. B. Smith"), or a decimal ("3.5"). */
function isNonTerminalPeriod(text: string, dotIndex: number): boolean {
  const before = text[dotIndex - 1] ?? "";
  const after = text[dotIndex + 1] ?? "";
  if (/\d/.test(before) && /\d/.test(after)) return true;
  const wordMatch = text.slice(0, dotIndex).match(/[\p{L}]+(?:\.[\p{L}]+)*$/u);
  if (!wordMatch) return false;
  const word = wordMatch[0].toLowerCase();
  if (ABBREVIATION_SET.has(word)) return true;
  // Single initial: "J. R. R. Tolkien".
  if (/^\p{L}$/u.test(wordMatch[0])) return true;
  // Dotted acronym tail: the final period of "U.S.A.".
  if (/^(?:\p{L}\.)+\p{L}$/u.test(wordMatch[0])) return true;
  return false;
}

/** Split text into sentences (trimmed, word-bearing only). Rules:
 *  - paragraph breaks bound sentences, punctuation or not;
 *  - a terminator cluster (`.`, `?!`, `...`, `…`, plus closing
 *    quotes/brackets) ends a sentence unless the next word starts
 *    lowercase — a dialogue tag or trailing continuation stays in
 *    the same sentence (`"What?" she asked.` is one);
 *  - abbreviation/initial/decimal periods never terminate;
 *  - punctuation-only fragments ("...") are not sentences. */
export function splitPacingSentences(text: string): string[] {
  const sentences: string[] = [];
  for (const paragraph of splitPacingParagraphs(text)) {
    const flat = paragraph.replace(/\s*\n\s*/g, " ");
    let start = 0;
    for (const match of flat.matchAll(TERMINATOR_RE)) {
      const cluster = match[0];
      const end = match.index + cluster.length;
      const core = cluster.replace(/["'”’)\]]+$/, "");
      // A lone period may be an abbreviation/initial/decimal.
      if (core === "." && isNonTerminalPeriod(flat, match.index)) continue;
      // Ellipsis written as periods is one terminator, not three;
      // the regex already clusters it, but "word. . . next" with
      // spaces is left as separate clusters by design.
      const rest = flat.slice(end);
      if (/["”’]$/.test(cluster)) {
        const attribution = rest.match(
          /^\s+(?:([\p{L}][\p{L}'’-]*)(?:\s+([\p{L}]+))?)/u);
        if (attribution && (ATTRIBUTION_VERBS.has(
              attribution[1].toLowerCase()) ||
            (attribution[2] !== undefined && ATTRIBUTION_VERBS.has(
              attribution[2].toLowerCase())))) {
          continue;
        }
      }
      const nextWord = rest.match(/^\s*(\S)/);
      if (nextWord && /\p{Ll}/u.test(nextWord[1])) continue;
      const sentence = flat.slice(start, end).trim();
      if (countPacingWords(sentence) > 0) sentences.push(sentence);
      start = end;
    }
    const tail = flat.slice(start).trim();
    if (countPacingWords(tail) > 0) sentences.push(tail);
  }
  return sentences;
}

export interface PacingTextOptions {
  /** Count curly single-quoted spans as dialogue. Default false. */
  singleQuoteDialogue?: boolean;
  /** Paragraphs opening with an em/en dash count wholly as dialogue. */
  emDashDialogue?: boolean;
}

/** Words inside quoted spans. Curly quotes pair by shape, straight
 *  quotes toggle; an unclosed quote runs to the end of its paragraph.
 *  With emDashDialogue, a dash-opening paragraph counts wholly and
 *  its inner quotes are not double-counted. */
export function countPacingDialogueWords(
  text: string, options: PacingTextOptions = {},
): number {
  let total = 0;
  for (const paragraph of splitPacingParagraphs(text)) {
    const flat = paragraph.replace(/\s*\n\s*/g, " ").trim();
    if (options.emDashDialogue && /^[—–]/.test(flat)) {
      total += countPacingWords(flat);
      continue;
    }
    let i = 0;
    while (i < flat.length) {
      const ch = flat[i];
      const close = ch === "“" ? "”"
        : ch === '"' ? '"'
        : ch === "‘" && options.singleQuoteDialogue ? "’"
        : null;
      if (close === null) { i += 1; continue; }
      const end = flat.indexOf(close, i + 1);
      const innerEnd = end === -1 ? flat.length : end;
      total += countPacingWords(flat.slice(i + 1, innerEnd));
      i = end === -1 ? flat.length : end + 1;
    }
  }
  return total;
}

export interface PacingTextMeasure {
  words: number;
  paragraphs: number;
  paragraphWordCounts: number[];
  sentences: number;
  sentenceWordCounts: number[];
  sentenceBuckets: SentenceBucketCounts;
  /** Non-empty lines (a screenplay/stage scene's visible grain). */
  lines: number;
  dialogueWords: number;
  questions: number;
  exclamations: number;
  ellipses: number;
}

/** Measure one scene's text. Pure counting; every heuristic above. */
export function measurePacingText(
  text: string, options: PacingTextOptions = {},
): PacingTextMeasure {
  const source = text ?? "";
  const paragraphs = splitPacingParagraphs(source);
  const paragraphWordCounts = paragraphs.map(countPacingWords);
  const sentenceWordCounts = splitPacingSentences(source)
    .map(countPacingWords);
  const sentenceBuckets = emptyBucketCounts();
  for (const count of sentenceWordCounts) {
    sentenceBuckets[sentenceLengthBucket(count)] += 1;
  }
  return {
    words: countPacingWords(source),
    paragraphs: paragraphs.length,
    paragraphWordCounts,
    sentences: sentenceWordCounts.length,
    sentenceWordCounts,
    sentenceBuckets,
    lines: source.split("\n").filter((l) => l.trim().length > 0).length,
    dialogueWords: countPacingDialogueWords(source, options),
    questions: [...source.matchAll(/\?/g)].length,
    exclamations: [...source.matchAll(/!/g)].length,
    ellipses: [...source.matchAll(/\.\.\.|…/g)].length,
  };
}

/* ------------------------------------------------------------------ */
/* Writer-tagged intended tempo                                        */
/* ------------------------------------------------------------------ */

/** Suggested intended-tempo vocabulary; the field stays open. A tag
 *  is the writer's intention for a scene — this module never derives
 *  it from measurements, and coverage cross-tabulates intention
 *  against measurement without calling either side wrong. */
export const PACING_TEMPO_SUGGESTIONS = [
  "still", "lingering", "steady", "brisk", "breathless",
] as const;

export interface PacingTag {
  sceneId: string;
  /** Open vocabulary; PACING_TEMPO_SUGGESTIONS are defaults. */
  intendedTempo: string;
  note: string;
  createdAt: number;
  updatedAt: number;
}

export function sanitizePacingTag(raw: unknown): PacingTag | null {
  if (!isRecord(raw)) return null;
  const sceneId = cleanId(raw.sceneId);
  const intendedTempo = cleanText(raw.intendedTempo, 40).toLowerCase();
  if (!sceneId || !intendedTempo) return null;
  return {
    sceneId,
    intendedTempo,
    note: typeof raw.note === "string" ? raw.note.trim().slice(0, 2000) : "",
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** One intended tempo per scene: a later tag for a scene replaces
 *  the earlier (it is the more recent intention). */
export function sanitizePacingTags(
  raw: unknown,
): { tags: PacingTag[]; dropped: number } {
  if (!Array.isArray(raw)) return { tags: [], dropped: 0 };
  const byScene = new Map<string, PacingTag>();
  let dropped = 0;
  for (const item of raw) {
    const tag = sanitizePacingTag(item);
    if (!tag) { dropped += 1; continue; }
    byScene.set(tag.sceneId, tag);
  }
  return { tags: [...byScene.values()], dropped };
}

export type PacingTagEditResult =
  | { ok: true; tags: PacingTag[] }
  | { ok: false; reason: "invalid-tag" | "unknown-tag"; tags: PacingTag[] };

/** Insert or replace a scene's tag. Pure; coordinator persists. */
export function upsertPacingTag(
  tags: readonly PacingTag[], tag: PacingTag, now = 0,
): PacingTagEditResult {
  const clean = sanitizePacingTag(tag);
  if (!clean) return { ok: false, reason: "invalid-tag", tags: [...tags] };
  const stamped = now > 0
    ? { ...clean, updatedAt: now, createdAt: clean.createdAt || now }
    : clean;
  const at = tags.findIndex((t) => t.sceneId === clean.sceneId);
  if (at === -1) return { ok: true, tags: [...tags, stamped] };
  const next = [...tags];
  next[at] = { ...stamped, createdAt: tags[at].createdAt || stamped.createdAt };
  return { ok: true, tags: next };
}

export function removePacingTag(
  tags: readonly PacingTag[], sceneId: string,
): PacingTagEditResult {
  if (!tags.some((t) => t.sceneId === sceneId)) {
    return { ok: false, reason: "unknown-tag", tags: [...tags] };
  }
  return { ok: true, tags: tags.filter((t) => t.sceneId !== sceneId) };
}

/* ------------------------------------------------------------------ */
/* Scene pacing report                                                 */
/* ------------------------------------------------------------------ */

export interface ScenePacingOptions extends PacingTextOptions {
  /** Reading ruler for estimated minutes. Default 200, clamped
   *  50–1000. A ruler, not a target: genres and readers vary. */
  wordsPerMinute?: number;
  /** Contiguous document segments to profile. Default 4 (quarters),
   *  clamped 1–12 and never more than the scene count. */
  segmentCount?: number;
  /** Writer intended-tempo tags; adds tagCoverage to the report. */
  tags?: readonly PacingTag[];
}

export type DialogueWordsSource = "supplied" | "quoted" | "unknown";

export interface ScenePacingEntry {
  index: number;
  sceneId: string;
  title: string;
  chapterId: string | null;
  kind: string;
  hasText: boolean;
  words: number;
  wordShare: number;
  /** Cumulative words before/after this scene, and its span as
   *  0..1 positions through the document by words. */
  cumulativeWordsBefore: number;
  cumulativeWordsAfter: number;
  startPosition: number;
  endPosition: number;
  midpointPosition: number;
  /** words / document median (and mean); null when that base is 0. */
  ratioToMedianWords: number | null;
  ratioToMeanWords: number | null;
  lengthBand: SceneLengthBand;
  lengthSide: SceneLengthSide;
  /** Outside the 1.5×IQR fences of scene lengths; null inside, or
   *  with fewer than 4 scenes (fences would be noise). Descriptive:
   *  an outlier scene is a set piece or a beat, not an error. */
  lengthOutlier: "below-iqr" | "above-iqr" | null;
  paragraphs: number | null;
  meanParagraphWords: number | null;
  medianParagraphWords: number | null;
  longestParagraphWords: number | null;
  paragraphDensity: ParagraphDensity | null;
  sentences: number | null;
  meanSentenceWords: number | null;
  medianSentenceWords: number | null;
  longestSentenceWords: number | null;
  sentenceBuckets: SentenceBucketCounts | null;
  cadence: SentenceCadence | null;
  lines: number | null;
  dialogueWords: number | null;
  dialogueShare: number | null;
  dialogueSource: DialogueWordsSource;
  dialogueDensity: DialogueDensity;
  questions: number | null;
  exclamations: number | null;
  ellipses: number | null;
  /** White-space / sentence grain per 1,000 words; null without text. */
  paragraphBreaksPer1000Words: number | null;
  sentencesPer1000Words: number | null;
  beatCount: number | null;
  wordsPerBeat: number | null;
  estimatedReadingMinutes: number;
  intendedTempo: string | null;
}

export type PacingTransitionChange =
  | "level" | "step-up" | "step-down" | "surge" | "drop"
  | "from-empty" | "to-empty" | "both-empty";

export interface ScenePacingTransition {
  fromSceneId: string;
  toSceneId: string;
  /** Index of the later scene. */
  toIndex: number;
  wordDelta: number;
  /** toWords / fromWords; null when the earlier scene is empty. */
  wordRatio: number | null;
  change: PacingTransitionChange;
  bandFrom: SceneLengthBand;
  bandTo: SceneLengthBand;
  sideChanged: boolean;
  cadenceFrom: SentenceCadence | null;
  cadenceTo: SentenceCadence | null;
  cadenceChanged: boolean | null;
  /** Dialogue-share change; null when either side is unknown. */
  dialogueShareDelta: number | null;
}

/** A maximal run of consecutive scenes on the same length side. */
export interface ScenePacingRun {
  side: SceneLengthSide;
  startIndex: number;
  endIndex: number;
  sceneIds: string[];
  sceneCount: number;
  words: number;
  wordShare: number;
}

export interface ScenePacingSegment {
  index: number;
  label: string;
  sceneIds: string[];
  sceneCount: number;
  words: number;
  wordShare: number;
  meanSceneWords: number | null;
  medianSceneWords: number | null;
  /** Dialogue share over scenes whose dialogue is known. */
  dialogueShare: number | null;
  /** Sentence-weighted mean sentence length over measured scenes. */
  meanSentenceWords: number | null;
  briefScenes: number;
  longSideScenes: number;
  emptyScenes: number;
}

export interface ScenePacingGroup {
  /** Chapter id, kind, or null (no chapter / unclassified). */
  key: string | null;
  sceneIds: string[];
  sceneCount: number;
  words: number;
  wordShare: number;
  meanSceneWords: number | null;
  medianSceneWords: number | null;
  dialogueShare: number | null;
  briefScenes: number;
  longSideScenes: number;
  emptyScenes: number;
  firstSceneId: string;
  lastSceneId: string;
}

export interface PacingTagCoverage {
  totalTags: number;
  taggedScenes: number;
  taggedShare: number;
  danglingSceneIds: string[];
  byTempo: Array<{ intendedTempo: string; scenes: number }>;
  /** Intended tempo × measured length band, scenes counted. Read as
   *  a map of where intention sits in this document's own sizes —
   *  a "breathless" expansive scene may be breathless by cadence. */
  tempoByLengthBand: Array<{
    intendedTempo: string;
    byBand: Partial<Record<SceneLengthBand, number>>;
  }>;
  tempoByCadence: Array<{
    intendedTempo: string;
    byCadence: Partial<Record<SentenceCadence, number>>;
    /** Tagged scenes with no measured cadence (no text). */
    unmeasured: number;
  }>;
  notes: PacingDepthNote[];
}

export interface ScenePacingReport {
  sceneCount: number;
  totalWords: number;
  scenesWithText: number;
  /** Scenes sized by a supplied count, and scenes with neither. */
  scenesWithSuppliedCountOnly: number;
  emptySceneIds: string[];
  meanSceneWords: number | null;
  medianSceneWords: number | null;
  minSceneWords: number | null;
  maxSceneWords: number | null;
  p25SceneWords: number | null;
  p75SceneWords: number | null;
  /** Population standard deviation of scene lengths. */
  sceneWordsStdDev: number | null;
  /** StdDev / mean: 0 = every scene the same size; higher = more
   *  varied lengths. Variation is described, not scored. */
  coefficientOfVariation: number | null;
  longestScene: { sceneId: string; words: number } | null;
  shortestNonEmptyScene: { sceneId: string; words: number } | null;
  entries: ScenePacingEntry[];
  bandCounts: Array<{ band: SceneLengthBand; scenes: number; words: number }>;
  cadenceCounts: Array<{ cadence: SentenceCadence; scenes: number }>;
  dialogueDensityCounts: Array<{ density: DialogueDensity; scenes: number }>;
  paragraphDensityCounts: Array<{
    density: ParagraphDensity; scenes: number;
  }>;
  totalParagraphs: number;
  totalSentences: number;
  /** Sentence-weighted across measured scenes; null with no text. */
  meanSentenceWords: number | null;
  medianSentenceWords: number | null;
  sentenceBuckets: SentenceBucketCounts;
  /** Dialogue totals over scenes where dialogue is known, with the
   *  word denominator stated so coverage is never overstated. */
  dialogueWords: number;
  dialogueKnownWords: number;
  dialogueShare: number | null;
  dialogueCoverage: number;
  totalBeats: number | null;
  wordsPerBeat: number | null;
  estimatedReadingMinutes: number;
  wordsPerMinute: number;
  transitions: ScenePacingTransition[];
  transitionCounts: Array<{ change: PacingTransitionChange; count: number }>;
  /** Transitions where the length side changes (short/typical/long). */
  sideChanges: number;
  runs: ScenePacingRun[];
  longestShortSideRun: ScenePacingRun | null;
  longestLongSideRun: ScenePacingRun | null;
  segments: ScenePacingSegment[];
  byChapter: ScenePacingGroup[];
  byKind: ScenePacingGroup[];
  tagCoverage: PacingTagCoverage | null;
  observations: string[];
  notes: PacingDepthNote[];
}

const TRANSITION_CHANGES: readonly PacingTransitionChange[] = [
  "level", "step-up", "step-down", "surge", "drop",
  "from-empty", "to-empty", "both-empty",
];

function classifyTransition(
  fromWords: number, toWords: number,
): PacingTransitionChange {
  if (fromWords <= 0 && toWords <= 0) return "both-empty";
  if (fromWords <= 0) return "from-empty";
  if (toWords <= 0) return "to-empty";
  const ratio = toWords / fromWords;
  if (ratio >= 2) return "surge";
  if (ratio <= 0.5) return "drop";
  if (ratio >= 0.85 && ratio <= 1.18) return "level";
  return ratio > 1 ? "step-up" : "step-down";
}

const segmentLabel = (index: number, count: number): string =>
  count === 2 ? `Half ${index + 1}`
    : count === 3 ? `Third ${index + 1}`
    : count === 4 ? `Quarter ${index + 1}`
    : `Segment ${index + 1}`;

/** Analyze scene pacing across a document, in the order supplied.
 *  Inputs are re-sanitized defensively (duplicate ids keep the first
 *  scene and are noted). Every axis is descriptive; see the module
 *  header for why there is no composite pace score. */
export function analyzeScenePacing(
  scenes: readonly ScenePacingScene[],
  options: ScenePacingOptions = {},
): ScenePacingReport {
  const { scenes: clean, duplicateIds } = sanitizeScenePacingScenes(scenes);
  const wordsPerMinute = clampInt(options.wordsPerMinute, 200, 50, 1000);
  const tags = options.tags ? sanitizePacingTags(options.tags).tags : null;
  const tempoByScene = new Map(
    (tags ?? []).map((t) => [t.sceneId, t.intendedTempo]));

  const measures = clean.map((scene) =>
    scene.text.trim().length > 0
      ? measurePacingText(scene.text, options) : null);
  const wordsOf = clean.map((scene, i) =>
    measures[i] ? measures[i].words : scene.wordCount ?? 0);
  const totalWords = wordsOf.reduce((s, w) => s + w, 0);
  const medianSceneWords = medianOf(wordsOf);
  const meanSceneWords = meanOf(wordsOf);
  const p25 = pacingPercentile(wordsOf, 25);
  const p75 = pacingPercentile(wordsOf, 75);
  const stdDev = meanSceneWords === null ? null : Math.sqrt(
    wordsOf.reduce((s, w) => s + (w - meanSceneWords) ** 2, 0) /
      wordsOf.length);

  let dialogueClamped = 0;
  let cumulative = 0;
  const entries: ScenePacingEntry[] = clean.map((scene, index) => {
    const measure = measures[index];
    const words = wordsOf[index];
    const before = cumulative;
    cumulative += words;

    let dialogueWords: number | null;
    let dialogueSource: DialogueWordsSource;
    if (scene.dialogueWordCount !== null) {
      dialogueSource = "supplied";
      dialogueWords = Math.min(scene.dialogueWordCount, words);
      if (scene.dialogueWordCount > words) dialogueClamped += 1;
    } else if (measure) {
      dialogueSource = "quoted";
      dialogueWords = Math.min(measure.dialogueWords, words);
    } else {
      dialogueSource = "unknown";
      dialogueWords = null;
    }
    const dialogueShare = dialogueWords === null
      ? null : words > 0 ? round4(dialogueWords / words) : 0;

    const meanSentence = measure && measure.sentences > 0
      ? measure.sentenceWordCounts.reduce((s, w) => s + w, 0) /
        measure.sentences : null;
    const meanParagraph = measure && measure.paragraphs > 0
      ? measure.paragraphWordCounts.reduce((s, w) => s + w, 0) /
        measure.paragraphs : null;
    const band = classifySceneLengthBand(words, medianSceneWords);

    let lengthOutlier: ScenePacingEntry["lengthOutlier"] = null;
    if (clean.length >= 4 && p25 !== null && p75 !== null) {
      const iqr = p75 - p25;
      if (words < p25 - 1.5 * iqr) lengthOutlier = "below-iqr";
      else if (words > p75 + 1.5 * iqr) lengthOutlier = "above-iqr";
    }

    return {
      index,
      sceneId: scene.id,
      title: scene.title,
      chapterId: scene.chapterId,
      kind: scene.kind,
      hasText: measure !== null,
      words,
      wordShare: share(words, totalWords),
      cumulativeWordsBefore: before,
      cumulativeWordsAfter: cumulative,
      startPosition: share(before, totalWords),
      endPosition: share(cumulative, totalWords),
      midpointPosition: share(before + words / 2, totalWords),
      ratioToMedianWords: medianSceneWords !== null && medianSceneWords > 0
        ? round4(words / medianSceneWords) : null,
      ratioToMeanWords: meanSceneWords !== null && meanSceneWords > 0
        ? round4(words / meanSceneWords) : null,
      lengthBand: band,
      lengthSide: sceneLengthSide(band),
      lengthOutlier,
      paragraphs: measure ? measure.paragraphs : null,
      meanParagraphWords: meanParagraph === null
        ? null : round2(meanParagraph),
      medianParagraphWords: measure
        ? medianOf(measure.paragraphWordCounts) : null,
      longestParagraphWords: measure && measure.paragraphWordCounts.length
        ? Math.max(...measure.paragraphWordCounts) : null,
      paragraphDensity: classifyParagraphDensity(meanParagraph),
      sentences: measure ? measure.sentences : null,
      meanSentenceWords: meanSentence === null
        ? null : round2(meanSentence),
      medianSentenceWords: measure
        ? medianOf(measure.sentenceWordCounts) : null,
      longestSentenceWords: measure && measure.sentenceWordCounts.length
        ? Math.max(...measure.sentenceWordCounts) : null,
      sentenceBuckets: measure ? measure.sentenceBuckets : null,
      cadence: classifySentenceCadence(meanSentence),
      lines: measure ? measure.lines : null,
      dialogueWords,
      dialogueShare,
      dialogueSource,
      dialogueDensity: classifyDialogueDensity(dialogueShare),
      questions: measure ? measure.questions : null,
      exclamations: measure ? measure.exclamations : null,
      ellipses: measure ? measure.ellipses : null,
      paragraphBreaksPer1000Words: measure && words > 0
        ? round2(((measure.paragraphs - 1) / words) * 1000) : null,
      sentencesPer1000Words: measure && words > 0
        ? round2((measure.sentences / words) * 1000) : null,
      beatCount: scene.beatCount,
      wordsPerBeat: scene.beatCount !== null && scene.beatCount > 0
        ? round2(words / scene.beatCount) : null,
      estimatedReadingMinutes: round2(words / wordsPerMinute),
      intendedTempo: tempoByScene.get(scene.id) ?? null,
    };
  });

  /* Aggregates ---------------------------------------------------- */
  const bandCounts = SCENE_LENGTH_BANDS.map((band) => ({
    band,
    scenes: entries.filter((e) => e.lengthBand === band).length,
    words: entries.filter((e) => e.lengthBand === band)
      .reduce((s, e) => s + e.words, 0),
  }));
  const cadenceCounts = SENTENCE_CADENCES.map((cadence) => ({
    cadence,
    scenes: entries.filter((e) => e.cadence === cadence).length,
  }));
  const dialogueDensityCounts = DIALOGUE_DENSITIES.map((density) => ({
    density,
    scenes: entries.filter((e) => e.dialogueDensity === density).length,
  }));
  const paragraphDensityCounts = PARAGRAPH_DENSITIES.map((density) => ({
    density,
    scenes: entries.filter((e) => e.paragraphDensity === density).length,
  }));

  const allSentenceCounts = measures.flatMap(
    (m) => m ? m.sentenceWordCounts : []);
  const sentenceBuckets = emptyBucketCounts();
  for (const count of allSentenceCounts) {
    sentenceBuckets[sentenceLengthBucket(count)] += 1;
  }
  const knownDialogue = entries.filter((e) => e.dialogueWords !== null);
  const dialogueWords = knownDialogue
    .reduce((s, e) => s + (e.dialogueWords ?? 0), 0);
  const dialogueKnownWords = knownDialogue.reduce((s, e) => s + e.words, 0);
  const beatScenes = entries.filter((e) => e.beatCount !== null);
  const totalBeats = beatScenes.length > 0
    ? beatScenes.reduce((s, e) => s + (e.beatCount ?? 0), 0) : null;

  const longest = entries.length > 0
    ? entries.reduce((a, b) => (b.words > a.words ? b : a)) : null;
  const nonEmpty = entries.filter((e) => e.words > 0);
  const shortestNonEmpty = nonEmpty.length > 0
    ? nonEmpty.reduce((a, b) => (b.words < a.words ? b : a)) : null;

  /* Transitions & runs -------------------------------------------- */
  const transitions: ScenePacingTransition[] = [];
  for (let i = 1; i < entries.length; i++) {
    const from = entries[i - 1];
    const to = entries[i];
    transitions.push({
      fromSceneId: from.sceneId,
      toSceneId: to.sceneId,
      toIndex: i,
      wordDelta: to.words - from.words,
      wordRatio: from.words > 0 ? round4(to.words / from.words) : null,
      change: classifyTransition(from.words, to.words),
      bandFrom: from.lengthBand,
      bandTo: to.lengthBand,
      sideChanged: from.lengthSide !== to.lengthSide,
      cadenceFrom: from.cadence,
      cadenceTo: to.cadence,
      cadenceChanged: from.cadence === null || to.cadence === null
        ? null : from.cadence !== to.cadence,
      dialogueShareDelta:
        from.dialogueShare === null || to.dialogueShare === null
          ? null : round4(to.dialogueShare - from.dialogueShare),
    });
  }
  const transitionCounts = TRANSITION_CHANGES.map((change) => ({
    change,
    count: transitions.filter((t) => t.change === change).length,
  }));

  const runs: ScenePacingRun[] = [];
  for (const entry of entries) {
    const last = runs[runs.length - 1];
    if (last && last.side === entry.lengthSide) {
      last.endIndex = entry.index;
      last.sceneIds.push(entry.sceneId);
      last.sceneCount += 1;
      last.words += entry.words;
      last.wordShare = share(last.words, totalWords);
    } else {
      runs.push({
        side: entry.lengthSide,
        startIndex: entry.index,
        endIndex: entry.index,
        sceneIds: [entry.sceneId],
        sceneCount: 1,
        words: entry.words,
        wordShare: share(entry.words, totalWords),
      });
    }
  }
  const longestRunOf = (side: SceneLengthSide): ScenePacingRun | null => {
    const candidates = runs.filter((r) => r.side === side);
    return candidates.length > 0
      ? candidates.reduce((a, b) => (b.sceneCount > a.sceneCount ? b : a))
      : null;
  };

  /* Segments & groups --------------------------------------------- */
  const groupStats = (group: ScenePacingEntry[]) => {
    const known = group.filter((e) => e.dialogueWords !== null);
    const knownWords = known.reduce((s, e) => s + e.words, 0);
    return {
      words: group.reduce((s, e) => s + e.words, 0),
      meanSceneWords: meanOf(group.map((e) => e.words)) === null
        ? null : round2(meanOf(group.map((e) => e.words)) as number),
      medianSceneWords: medianOf(group.map((e) => e.words)),
      dialogueShare: knownWords > 0
        ? round4(known.reduce((s, e) => s + (e.dialogueWords ?? 0), 0) /
            knownWords) : null,
      briefScenes: group.filter((e) => e.lengthBand === "brief").length,
      longSideScenes: group.filter((e) => e.lengthSide === "long-side")
        .length,
      emptyScenes: group.filter((e) => e.lengthBand === "empty").length,
    };
  };

  const segments: ScenePacingSegment[] = [];
  if (entries.length > 0) {
    const segmentCount = Math.min(
      clampInt(options.segmentCount, 4, 1, 12), entries.length);
    const base = Math.floor(entries.length / segmentCount);
    const remainder = entries.length % segmentCount;
    let cursor = 0;
    for (let s = 0; s < segmentCount; s++) {
      const size = base + (s < remainder ? 1 : 0);
      const group = entries.slice(cursor, cursor + size);
      cursor += size;
      const stats = groupStats(group);
      const sentenceCounts = group.flatMap((e) => {
        const m = measures[e.index];
        return m ? m.sentenceWordCounts : [];
      });
      segments.push({
        index: s,
        label: segmentLabel(s, segmentCount),
        sceneIds: group.map((e) => e.sceneId),
        sceneCount: group.length,
        words: stats.words,
        wordShare: share(stats.words, totalWords),
        meanSceneWords: stats.meanSceneWords,
        medianSceneWords: stats.medianSceneWords,
        dialogueShare: stats.dialogueShare,
        meanSentenceWords: sentenceCounts.length > 0
          ? round2(sentenceCounts.reduce((a, w) => a + w, 0) /
              sentenceCounts.length) : null,
        briefScenes: stats.briefScenes,
        longSideScenes: stats.longSideScenes,
        emptyScenes: stats.emptyScenes,
      });
    }
  }

  const buildGroups = (
    keyOf: (e: ScenePacingEntry) => string | null,
  ): ScenePacingGroup[] => {
    const order: Array<string | null> = [];
    const byKey = new Map<string | null, ScenePacingEntry[]>();
    for (const entry of entries) {
      const key = keyOf(entry);
      if (!byKey.has(key)) { byKey.set(key, []); order.push(key); }
      (byKey.get(key) as ScenePacingEntry[]).push(entry);
    }
    return order.map((key) => {
      const group = byKey.get(key) as ScenePacingEntry[];
      const stats = groupStats(group);
      return {
        key,
        sceneIds: group.map((e) => e.sceneId),
        sceneCount: group.length,
        words: stats.words,
        wordShare: share(stats.words, totalWords),
        meanSceneWords: stats.meanSceneWords,
        medianSceneWords: stats.medianSceneWords,
        dialogueShare: stats.dialogueShare,
        briefScenes: stats.briefScenes,
        longSideScenes: stats.longSideScenes,
        emptyScenes: stats.emptyScenes,
        firstSceneId: group[0].sceneId,
        lastSceneId: group[group.length - 1].sceneId,
      };
    });
  };

  const tagCoverage = tags ? pacingTagCoverage(tags, entries) : null;

  /* Observations & notes ------------------------------------------ */
  const observations: string[] = [];
  const notes: PacingDepthNote[] = [];
  if (duplicateIds.length > 0) {
    notes.push({
      code: "pacing-duplicate-scene-ids", severity: "warn", refId: null,
      message: `Scene id(s) ${duplicateIds.join(", ")} appeared more than once; the first occurrence was kept.`,
    });
  }
  if (entries.length === 0) {
    observations.push("No scenes were supplied, so there is no pacing to describe.");
  } else {
    if (entries.length < 4) {
      notes.push({
        code: "pacing-small-sample", severity: "info", refId: null,
        message: `Length bands rest on ${entries.length} scene(s) and a median of ${medianSceneWords ?? 0} words; treat them as a close read, not a pattern.`,
      });
    }
    observations.push(
      `${entries.length} scene${entries.length === 1 ? "" : "s"}, ` +
      `${totalWords} words; the median scene is ${medianSceneWords ?? 0} words` +
      (meanSceneWords !== null
        ? ` and the mean is ${round2(meanSceneWords)}.` : "."));
    if (longest && totalWords > 0) {
      observations.push(
        `Longest scene is “${longest.title || longest.sceneId}” at ` +
        `${longest.words} words (${Math.round(longest.wordShare * 100)}% of ` +
        `the document, ${longest.lengthBand} against the median).`);
    }
    const briefCount = bandCounts.find((b) => b.band === "brief")?.scenes ?? 0;
    const longCount = entries.filter(
      (e) => e.lengthSide === "long-side").length;
    if (briefCount > 0 || longCount > 0) {
      observations.push(
        `${briefCount} brief scene(s) sit under half the median length and ` +
        `${longCount} scene(s) sit on the long side of typical.`);
    }
    const shortRun = longestRunOf("short-side");
    const longRun = longestRunOf("long-side");
    if (shortRun && shortRun.sceneCount >= 3) {
      observations.push(
        `A run of ${shortRun.sceneCount} short-side scenes runs from ` +
        `scene ${shortRun.startIndex + 1} to ${shortRun.endIndex + 1} ` +
        `(${shortRun.words} words together).`);
    }
    if (longRun && longRun.sceneCount >= 3) {
      observations.push(
        `A run of ${longRun.sceneCount} long-side scenes runs from ` +
        `scene ${longRun.startIndex + 1} to ${longRun.endIndex + 1} ` +
        `(${longRun.words} words together).`);
    }
    if (dialogueKnownWords > 0) {
      observations.push(
        `Dialogue is ${Math.round((dialogueWords / dialogueKnownWords) * 100)}% ` +
        `of measured words` +
        (dialogueKnownWords < totalWords
          ? ` (measured over ${dialogueKnownWords} of ${totalWords} words).`
          : "."));
    }
    if (segments.length > 1 && totalWords > 0) {
      const heaviest = segments.reduce(
        (a, b) => (b.words > a.words ? b : a));
      const lightest = segments.reduce(
        (a, b) => (b.words < a.words ? b : a));
      if (heaviest.index !== lightest.index) {
        observations.push(
          `${heaviest.label} holds ${Math.round(heaviest.wordShare * 100)}% of ` +
          `the words and ${lightest.label} holds ` +
          `${Math.round(lightest.wordShare * 100)}%, by scene count.`);
      }
    }
  }
  const emptySceneIds = entries
    .filter((e) => e.words <= 0).map((e) => e.sceneId);
  if (emptySceneIds.length > 0) {
    notes.push({
      code: "pacing-empty-scenes", severity: "info", refId: null,
      message: `${emptySceneIds.length} scene(s) have no words yet (${emptySceneIds.join(", ")}); they still occupy slots in the sequence and pull the median down.`,
    });
  }
  const suppliedOnly = entries.filter(
    (e) => !e.hasText && e.words > 0).length;
  if (suppliedOnly > 0) {
    notes.push({
      code: "pacing-supplied-count-only", severity: "info", refId: null,
      message: `${suppliedOnly} scene(s) were sized by a supplied word count with no text, so cadence and paragraph density are unmeasured there.`,
    });
  }
  const unknownDialogue = entries.filter(
    (e) => e.dialogueSource === "unknown").length;
  if (unknownDialogue > 0) {
    notes.push({
      code: "pacing-dialogue-unknown", severity: "info", refId: null,
      message: `Dialogue share is unknown for ${unknownDialogue} scene(s) with neither text nor a supplied dialogue count; they are excluded from dialogue totals, not counted as zero.`,
    });
  }
  if (dialogueClamped > 0) {
    notes.push({
      code: "pacing-dialogue-clamped", severity: "warn", refId: null,
      message: `Supplied dialogue words exceeded scene words in ${dialogueClamped} scene(s) and were clamped to the scene length.`,
    });
  }
  if (tagCoverage) notes.push(...tagCoverage.notes);

  return {
    sceneCount: entries.length,
    totalWords,
    scenesWithText: entries.filter((e) => e.hasText).length,
    scenesWithSuppliedCountOnly: suppliedOnly,
    emptySceneIds,
    meanSceneWords: meanSceneWords === null
      ? null : round2(meanSceneWords),
    medianSceneWords,
    minSceneWords: entries.length ? Math.min(...wordsOf) : null,
    maxSceneWords: entries.length ? Math.max(...wordsOf) : null,
    p25SceneWords: p25 === null ? null : round2(p25),
    p75SceneWords: p75 === null ? null : round2(p75),
    sceneWordsStdDev: stdDev === null ? null : round2(stdDev),
    coefficientOfVariation:
      stdDev !== null && meanSceneWords !== null && meanSceneWords > 0
        ? round4(stdDev / meanSceneWords) : null,
    longestScene: longest
      ? { sceneId: longest.sceneId, words: longest.words } : null,
    shortestNonEmptyScene: shortestNonEmpty
      ? { sceneId: shortestNonEmpty.sceneId, words: shortestNonEmpty.words }
      : null,
    entries,
    bandCounts,
    cadenceCounts,
    dialogueDensityCounts,
    paragraphDensityCounts,
    totalParagraphs: measures.reduce(
      (s, m) => s + (m ? m.paragraphs : 0), 0),
    totalSentences: allSentenceCounts.length,
    meanSentenceWords: allSentenceCounts.length > 0
      ? round2(allSentenceCounts.reduce((s, w) => s + w, 0) /
          allSentenceCounts.length) : null,
    medianSentenceWords: medianOf(allSentenceCounts),
    sentenceBuckets,
    dialogueWords,
    dialogueKnownWords,
    dialogueShare: dialogueKnownWords > 0
      ? round4(dialogueWords / dialogueKnownWords) : null,
    dialogueCoverage: share(dialogueKnownWords, totalWords),
    totalBeats,
    wordsPerBeat: totalBeats !== null && totalBeats > 0
      ? round2(beatScenes.reduce((s, e) => s + e.words, 0) / totalBeats)
      : null,
    estimatedReadingMinutes: round2(totalWords / wordsPerMinute),
    wordsPerMinute,
    transitions,
    transitionCounts,
    sideChanges: transitions.filter((t) => t.sideChanged).length,
    runs,
    longestShortSideRun: longestRunOf("short-side"),
    longestLongSideRun: longestRunOf("long-side"),
    segments,
    byChapter: buildGroups((e) => e.chapterId),
    byKind: buildGroups((e) => e.kind || null),
    tagCoverage,
    observations,
    notes,
  };
}

/** Cross-tabulate writer intended tempo against measured bands and
 *  cadences. Neither side is a target: intention may live in cadence
 *  or dialogue density rather than scene size, which is exactly what
 *  the two tables let the writer see. */
export function pacingTagCoverage(
  tags: readonly PacingTag[],
  entries: readonly ScenePacingEntry[],
): PacingTagCoverage {
  const clean = sanitizePacingTags(tags).tags;
  const entryById = new Map(entries.map((e) => [e.sceneId, e]));
  const danglingSceneIds: string[] = [];
  const tempoCounts = new Map<string, number>();
  const bandRows = new Map<string, Partial<Record<SceneLengthBand, number>>>();
  const cadenceRows = new Map<string, {
    byCadence: Partial<Record<SentenceCadence, number>>;
    unmeasured: number;
  }>();
  let taggedScenes = 0;

  for (const tag of clean) {
    tempoCounts.set(
      tag.intendedTempo, (tempoCounts.get(tag.intendedTempo) ?? 0) + 1);
    const entry = entryById.get(tag.sceneId);
    if (!entry) { danglingSceneIds.push(tag.sceneId); continue; }
    taggedScenes += 1;
    const bandRow = bandRows.get(tag.intendedTempo) ?? {};
    bandRow[entry.lengthBand] = (bandRow[entry.lengthBand] ?? 0) + 1;
    bandRows.set(tag.intendedTempo, bandRow);
    const cadenceRow = cadenceRows.get(tag.intendedTempo) ??
      { byCadence: {}, unmeasured: 0 };
    if (entry.cadence === null) cadenceRow.unmeasured += 1;
    else {
      cadenceRow.byCadence[entry.cadence] =
        (cadenceRow.byCadence[entry.cadence] ?? 0) + 1;
    }
    cadenceRows.set(tag.intendedTempo, cadenceRow);
  }

  const tempos = [...tempoCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([intendedTempo]) => intendedTempo);
  const notes: PacingDepthNote[] = [];
  if (danglingSceneIds.length > 0) {
    notes.push({
      code: "pacing-tag-dangling", severity: "warn", refId: null,
      message: `${danglingSceneIds.length} pacing tag(s) point at scenes that were not supplied (${danglingSceneIds.join(", ")}).`,
    });
  }

  return {
    totalTags: clean.length,
    taggedScenes,
    taggedShare: share(taggedScenes, entries.length),
    danglingSceneIds,
    byTempo: tempos.map((intendedTempo) => ({
      intendedTempo,
      scenes: tempoCounts.get(intendedTempo) ?? 0,
    })),
    tempoByLengthBand: tempos
      .filter((t) => bandRows.has(t))
      .map((intendedTempo) => ({
        intendedTempo,
        byBand: bandRows.get(intendedTempo) as
          Partial<Record<SceneLengthBand, number>>,
      })),
    tempoByCadence: tempos
      .filter((t) => cadenceRows.has(t))
      .map((intendedTempo) => ({
        intendedTempo,
        ...(cadenceRows.get(intendedTempo) as {
          byCadence: Partial<Record<SentenceCadence, number>>;
          unmeasured: number;
        }),
      })),
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Revision comparison                                                 */
/* ------------------------------------------------------------------ */

export interface ScenePacingDelta {
  sceneId: string;
  title: string;
  status: "kept" | "added" | "removed";
  wordsBefore: number | null;
  wordsAfter: number | null;
  wordDelta: number | null;
  bandBefore: SceneLengthBand | null;
  bandAfter: SceneLengthBand | null;
  cadenceBefore: SentenceCadence | null;
  cadenceAfter: SentenceCadence | null;
  dialogueShareBefore: number | null;
  dialogueShareAfter: number | null;
}

export interface ScenePacingComparison {
  scenesBefore: number;
  scenesAfter: number;
  totalWordsBefore: number;
  totalWordsAfter: number;
  totalWordDelta: number;
  medianSceneWordsBefore: number | null;
  medianSceneWordsAfter: number | null;
  dialogueShareBefore: number | null;
  dialogueShareAfter: number | null;
  estimatedReadingMinutesBefore: number;
  estimatedReadingMinutesAfter: number;
  keptScenes: number;
  addedSceneIds: string[];
  removedSceneIds: string[];
  /** Kept scenes whose word count changed at all. */
  changedScenes: number;
  unchangedScenes: number;
  /** Kept scenes whose length band moved (bands are relative to each
   *  draft's own median, so a band can move when neighbours change
   *  even if the scene itself did not). */
  bandChangedScenes: number;
  /** After-order first (kept + added), then removed in before-order. */
  deltas: ScenePacingDelta[];
  observations: string[];
}

/** Compare two drafts' pacing scene by scene (matched by id).
 *  Descriptive: growth, cuts, and band movement are reported, never
 *  scored as improvement or regression. */
export function compareScenePacing(
  before: readonly ScenePacingScene[],
  after: readonly ScenePacingScene[],
  options: ScenePacingOptions = {},
): ScenePacingComparison {
  const reportBefore = analyzeScenePacing(before, options);
  const reportAfter = analyzeScenePacing(after, options);
  const beforeById = new Map(
    reportBefore.entries.map((e) => [e.sceneId, e]));
  const afterIds = new Set(reportAfter.entries.map((e) => e.sceneId));

  const deltas: ScenePacingDelta[] = [];
  let keptScenes = 0;
  let changedScenes = 0;
  let bandChangedScenes = 0;
  for (const entry of reportAfter.entries) {
    const prior = beforeById.get(entry.sceneId);
    if (!prior) {
      deltas.push({
        sceneId: entry.sceneId, title: entry.title, status: "added",
        wordsBefore: null, wordsAfter: entry.words, wordDelta: null,
        bandBefore: null, bandAfter: entry.lengthBand,
        cadenceBefore: null, cadenceAfter: entry.cadence,
        dialogueShareBefore: null, dialogueShareAfter: entry.dialogueShare,
      });
      continue;
    }
    keptScenes += 1;
    if (entry.words !== prior.words) changedScenes += 1;
    if (entry.lengthBand !== prior.lengthBand) bandChangedScenes += 1;
    deltas.push({
      sceneId: entry.sceneId,
      title: entry.title || prior.title,
      status: "kept",
      wordsBefore: prior.words,
      wordsAfter: entry.words,
      wordDelta: entry.words - prior.words,
      bandBefore: prior.lengthBand,
      bandAfter: entry.lengthBand,
      cadenceBefore: prior.cadence,
      cadenceAfter: entry.cadence,
      dialogueShareBefore: prior.dialogueShare,
      dialogueShareAfter: entry.dialogueShare,
    });
  }
  const removed = reportBefore.entries.filter(
    (e) => !afterIds.has(e.sceneId));
  for (const entry of removed) {
    deltas.push({
      sceneId: entry.sceneId, title: entry.title, status: "removed",
      wordsBefore: entry.words, wordsAfter: null, wordDelta: null,
      bandBefore: entry.lengthBand, bandAfter: null,
      cadenceBefore: entry.cadence, cadenceAfter: null,
      dialogueShareBefore: entry.dialogueShare, dialogueShareAfter: null,
    });
  }

  const totalWordDelta = reportAfter.totalWords - reportBefore.totalWords;
  const observations: string[] = [
    `Total words ${reportBefore.totalWords} → ${reportAfter.totalWords} ` +
    `(${totalWordDelta >= 0 ? "+" : ""}${totalWordDelta}); median scene ` +
    `${reportBefore.medianSceneWords ?? 0} → ` +
    `${reportAfter.medianSceneWords ?? 0} words.`,
  ];
  if (deltas.some((d) => d.status === "added")) {
    observations.push(
      `${deltas.filter((d) => d.status === "added").length} scene(s) added, ` +
      `${removed.length} removed, ${changedScenes} kept scene(s) changed length.`);
  } else if (removed.length > 0 || changedScenes > 0) {
    observations.push(
      `${removed.length} scene(s) removed, ${changedScenes} kept scene(s) changed length.`);
  }
  if (bandChangedScenes > 0) {
    observations.push(
      `${bandChangedScenes} kept scene(s) sit in a different length band ` +
      "against the new draft's median.");
  }

  return {
    scenesBefore: reportBefore.sceneCount,
    scenesAfter: reportAfter.sceneCount,
    totalWordsBefore: reportBefore.totalWords,
    totalWordsAfter: reportAfter.totalWords,
    totalWordDelta,
    medianSceneWordsBefore: reportBefore.medianSceneWords,
    medianSceneWordsAfter: reportAfter.medianSceneWords,
    dialogueShareBefore: reportBefore.dialogueShare,
    dialogueShareAfter: reportAfter.dialogueShare,
    estimatedReadingMinutesBefore: reportBefore.estimatedReadingMinutes,
    estimatedReadingMinutesAfter: reportAfter.estimatedReadingMinutes,
    keptScenes,
    addedSceneIds: deltas.filter((d) => d.status === "added")
      .map((d) => d.sceneId),
    removedSceneIds: removed.map((e) => e.sceneId),
    changedScenes,
    unchangedScenes: keptScenes - changedScenes,
    bandChangedScenes,
    deltas,
    observations,
  };
}
