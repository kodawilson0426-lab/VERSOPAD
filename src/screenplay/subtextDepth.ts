// VersoPad screenplay subtext depth (wave 18 / lane 5) — a descriptive
// map of the surface signals that can carry subtext in a screenplay,
// read through the channels a screenplay actually has: the dialogue
// itself, its parentheticals, the action beats around and between
// speeches, cue extensions (V.O. / O.S. / CONT'D), dual dialogue, and
// the shape of exchanges (a question met by a question, a long speech
// met by two words, a speech cut off mid-line).
//
// This is the screenplay-native companion to the prose dialogue-depth
// markers in ../story/dialogueDepth: that module reads exchange units;
// this one reads Fountain elements, so a "(beat)" parenthetical, a
// silence written as action, and a voice that is not in the room are
// first-class evidence here rather than flattened text.
//
// Descriptive only, throughout: a signal is a surface shape (a hedge
// phrase, an ellipsis, a gaze written into action), never a reading of
// what a line "really means". Nothing here scores, grades, or ranks a
// script, a scene, or a speaker, and a speech with no signals and a
// speech dense with them are reported as equally legitimate shapes.
// The stated-feeling and declared-motive categories are the deliberate
// contrast: feeling and motive named outright, counted beside the
// indirect signals so the writer can see the mix.
//
// Pure functions, no deps, no mutation of the input script. Word
// counts strip inline [[notes]] and Fountain emphasis markers (they
// do not print or get spoken); masking replaces them with spaces so
// evidence spans still index into the original text. Speaker identity
// groups case-insensitively ("MARA" / "@Mara" are one speaker); the
// display name is the first form seen. Lyrics count as spoken lines
// unless includeLyrics is false.

import type {
  ScreenplayElement,
  ScreenplayScript,
} from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplaySubtextOptions {
  /** A reply of at most this many words, following another speaker's
   *  speech of at least longSpeechMinWords, counts as a brief reply
   *  (default 2, clamped 1..6). Descriptive shape only. */
  briefReplyMaxWords?: number;
  /** Speech length at/above which a following brief reply is listed
   *  as brief-after-long (default 15, clamped 5..100). */
  longSpeechMinWords?: number;
  /** Distinct shared content words with the previous other-speaker
   *  speech at/above which an echo signal is listed
   *  (default 2, clamped 1..10). */
  echoMinSharedWords?: number;
  /** Count lyrics elements as spoken lines of their cue's speech
   *  (default true). When false, a lyrics-only cue is a cue with no
   *  counted dialogue. */
  includeLyrics?: boolean;
}

interface ResolvedOptions {
  briefReplyMaxWords: number;
  longSpeechMinWords: number;
  echoMinSharedWords: number;
  includeLyrics: boolean;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function resolveOptions(
  options: ScreenplaySubtextOptions,
): ResolvedOptions {
  return {
    briefReplyMaxWords: clampInt(options.briefReplyMaxWords, 2, 1, 6),
    longSpeechMinWords: clampInt(options.longSpeechMinWords, 15, 5, 100),
    echoMinSharedWords: clampInt(options.echoMinSharedWords, 2, 1, 10),
    includeLyrics: options.includeLyrics !== false,
  };
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** Fraction 0..1 rounded to 4 places; 0 when the denominator is 0. */
function share(part: number, whole: number): number {
  return whole > 0 ? round(part / whole, 4) : 0;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, 4);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return round(value, 4);
}

/**
 * Text with inline [[notes]] and emphasis markers masked by spaces.
 * Length is preserved, so match spans index into the original text.
 * Curly apostrophes become straight ones (also length-preserving).
 */
function maskText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, (match) => " ".repeat(match.length))
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, (match) => " ".repeat(match.length))
    .replace(/[‘’]/g, "'");
}

function wordTokens(text: string): string[] {
  return maskText(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

function countWords(text: string): number {
  return wordTokens(text).length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface ScreenplaySubtextMatch {
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
}

/** Every occurrence of each phrase, word-boundaried, in text order. */
function phraseMatches(
  text: string,
  phrases: readonly string[],
): ScreenplaySubtextMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  const matches: ScreenplaySubtextMatch[] = [];
  for (const phrase of phrases) {
    // Phrase spaces match any run of whitespace, so a masked note or
    // emphasis marker between words does not break the phrase.
    const pattern = new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(phrase).replace(/ /g, "\\s+")}(?![a-z0-9'])`,
      "g",
    );
    let found: RegExpExecArray | null;
    while ((found = pattern.exec(lower)) !== null) {
      matches.push({
        evidence: text.slice(found.index, found.index + found[0].length),
        start: found.index,
        end: found.index + found[0].length,
      });
      if (pattern.lastIndex === found.index) pattern.lastIndex += 1;
    }
  }
  // A longer phrase that contains a shorter one ("i don't know" over
  // "don't know") is one signal, not two: drop matches fully inside
  // another match of the same category.
  const kept = matches.filter(
    (match, index) =>
      !matches.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          other.start <= match.start &&
          other.end >= match.end &&
          other.end - other.start > match.end - match.start,
      ),
  );
  return kept.sort((a, b) => a.start - b.start || b.end - a.end);
}

// ---------------------------------------------------------------------------
// Signal taxonomy
// ---------------------------------------------------------------------------

/** Signals found in the spoken text or in the exchange shape. */
export const SCREENPLAY_SPEECH_SIGNAL_CATEGORIES = [
  "deflection",
  "denial",
  "hedge",
  "minimizer",
  "conditional",
  "self-correction",
  "stated-feeling",
  "declared-motive",
  "trailing-off",
  "interruption",
  "repetition",
  "name-address",
  "echo",
  "question-for-question",
  "brief-reply",
] as const;
export type ScreenplaySpeechSignalCategory =
  (typeof SCREENPLAY_SPEECH_SIGNAL_CATEGORIES)[number];

/** Signals found in a parenthetical direction. */
export const SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES = [
  "beat-pause",
  "soft-delivery",
  "raised-voice",
  "emotion-direction",
  "aside",
  "directed-address",
] as const;
export type ScreenplayParentheticalSignalCategory =
  (typeof SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES)[number];

/** Nonverbal signals found in an action element. */
export const SCREENPLAY_ACTION_SIGNAL_CATEGORIES = [
  "silence",
  "gaze",
  "touch-distance",
  "object-business",
  "exit-avoidance",
  "body-signal",
] as const;
export type ScreenplayActionSignalCategory =
  (typeof SCREENPLAY_ACTION_SIGNAL_CATEGORIES)[number];

export type ScreenplaySubtextChannel =
  | "dialogue"
  | "structure"
  | "parenthetical"
  | "action";

export type ScreenplaySubtextSignalCategory =
  | ScreenplaySpeechSignalCategory
  | ScreenplayParentheticalSignalCategory
  | ScreenplayActionSignalCategory;

export interface ScreenplaySubtextSignalDef {
  category: ScreenplaySubtextSignalCategory;
  channel: ScreenplaySubtextChannel;
  label: string;
  description: string;
  /** Lexicon phrases for phrase-matched categories; empty for the
   *  structural categories, whose rule is in the description. */
  phrases: readonly string[];
}

const SPEECH_LEXICON: Partial<
  Record<ScreenplaySpeechSignalCategory, readonly string[]>
> = {
  deflection: [
    "never mind", "nevermind", "forget it", "forget i said",
    "doesn't matter", "does not matter", "drop it", "leave it",
    "not important", "another time", "let's not", "lets not",
    "we don't have to talk", "change the subject", "moving on",
    "anyway", "speaking of", "how about you",
  ],
  denial: [
    "i'm not", "i am not", "i didn't", "i did not", "it wasn't me",
    "it was not me", "that's not true", "that is not true",
    "not what happened", "i never said", "i never did",
    "nothing happened", "nothing is going on", "nothing's going on",
  ],
  hedge: [
    "maybe", "perhaps", "i guess", "i suppose", "sort of", "kind of",
    "kinda", "probably", "might be", "could be", "i think",
    "i don't know", "i do not know", "not sure", "i'm not sure",
    "who knows", "i wonder",
  ],
  minimizer: [
    "just", "only", "a little", "a bit", "no big deal", "whatever",
    "it's nothing", "it is nothing", "barely", "hardly",
    "not a big deal", "it's fine", "it is fine", "i'm fine",
    "i am fine", "i'm okay", "i'm ok", "i'm alright",
  ],
  conditional: [
    "if only", "if i had", "would have", "would've", "could have",
    "could've", "what if", "if you loved", "if things were",
    "in another life", "if i could",
  ],
  "self-correction": [
    "i mean", "no wait", "wait no", "that's not what i meant",
    "that is not what i meant", "let me start over",
    "let me start again", "actually no", "sorry, i",
  ],
  "stated-feeling": [
    "i love you", "i hate you", "i love", "i hate", "i'm afraid",
    "i am afraid", "i'm scared", "i'm angry", "i'm happy",
    "i'm sad", "i'm ashamed", "i'm jealous", "i'm lonely",
    "i feel", "i miss you", "i miss", "i'm sorry", "i am sorry",
    "i want you", "i need you", "i'm proud", "i'm hurt",
  ],
  "declared-motive": [
    "as you know", "you know how", "ever since", "the reason i",
    "i came here to", "i need you to understand", "let me explain",
    "what i'm trying to say", "what i am trying to say",
    "the truth is", "to be honest", "i have to tell you",
    "there's something i", "there is something i",
  ],
};

const PARENTHETICAL_LEXICON: Record<
  ScreenplayParentheticalSignalCategory,
  readonly string[]
> = {
  "beat-pause": [
    "beat", "pause", "long pause", "silence", "after a moment",
    "after a beat", "hesitating", "hesitates", "a moment",
  ],
  "soft-delivery": [
    "whispering", "whispers", "whispered", "softly", "quietly",
    "under his breath", "under her breath", "under their breath",
    "barely audible", "murmuring", "murmurs", "low",
  ],
  "raised-voice": [
    "shouting", "shouts", "yelling", "yells", "screaming", "screams",
    "snapping", "snaps", "sharply", "loudly", "raising his voice",
    "raising her voice", "raising their voice", "calling out",
  ],
  "emotion-direction": [
    "crying", "laughing", "laughs", "smiling", "smiles", "trembling",
    "tearful", "angry", "afraid", "nervous", "bitterly", "coldly",
    "warmly", "gently", "voice breaking", "voice breaks",
    "through tears", "fighting tears", "grinning",
  ],
  aside: [
    "aside", "to himself", "to herself", "to themselves",
    "muttering", "mutters",
  ],
  "directed-address": [
    "into the phone", "on the phone", "to the room", "to no one",
    "to the door", "off-screen", "off screen", "to the camera",
    "to the audience",
  ],
};

const ACTION_LEXICON: Record<
  ScreenplayActionSignalCategory,
  readonly string[]
> = {
  silence: [
    "silence", "silent", "no one speaks", "nobody speaks",
    "no one says", "a beat", "long pause", "the pause", "quiet",
    "stillness", "room goes quiet", "says nothing", "doesn't answer",
    "does not answer", "no answer",
  ],
  gaze: [
    "looks away", "look away", "looking away", "won't meet",
    "will not meet", "meets his eyes", "meets her eyes",
    "meets their eyes", "avoids his eyes", "avoids her eyes",
    "avoids their eyes", "stares", "staring", "glances", "glancing",
    "holds his gaze", "holds her gaze", "holds their gaze",
    "eyes drop", "looks down", "looks at the floor",
  ],
  "touch-distance": [
    "steps back", "step back", "steps closer", "moves closer",
    "pulls away", "hand on", "takes his hand", "takes her hand",
    "takes their hand", "reaches for", "backs away",
    "between them", "distance between", "lets go of", "holds on to",
    "brushes past", "shoulder to shoulder",
  ],
  "object-business": [
    "pours", "folds", "unfolds", "picks up", "puts down",
    "sets down", "fiddles with", "wipes", "stacks", "shuffles",
    "taps the", "turns the", "spins the", "clutches", "straightens",
    "lines up", "turns over", "opens the letter", "closes the book",
  ],
  "exit-avoidance": [
    "turns away", "walks out", "walks away", "hangs up",
    "closes the door", "shuts the door", "heads for the door",
    "leaves the room", "exits", "turns her back", "turns his back",
    "turns their back",
  ],
  "body-signal": [
    "hands shake", "hands shaking", "hands trembling", "jaw tightens",
    "swallows hard", "breath catches", "tears", "crying", "trembles",
    "trembling", "flinches", "shoulders drop", "knuckles whiten",
    "voice breaks", "sobs", "sobbing", "laughs too loud",
    "fists clench", "breath shakes",
  ],
};

const SPEECH_DEFS: Record<
  ScreenplaySpeechSignalCategory,
  { channel: ScreenplaySubtextChannel; label: string; description: string }
> = {
  deflection: { channel: "dialogue", label: "Deflection",
    description: "Turns the subject away: \"never mind\", \"forget it\", \"anyway\"." },
  denial: { channel: "dialogue", label: "Denial",
    description: "Negates a reading of the speaker: \"I'm not\", \"I didn't\", \"nothing happened\"." },
  hedge: { channel: "dialogue", label: "Hedge",
    description: "Softens commitment to the line: \"maybe\", \"I guess\", \"sort of\"." },
  minimizer: { channel: "dialogue", label: "Minimizer",
    description: "Shrinks the thing named: \"just\", \"no big deal\", \"I'm fine\"." },
  conditional: { channel: "dialogue", label: "Conditional",
    description: "Speaks in the unreal: \"if only\", \"would have\", \"what if\"." },
  "self-correction": { channel: "dialogue", label: "Self-correction",
    description: "Restarts the line mid-flight: \"I mean\", \"no wait\", \"that's not what I meant\"." },
  "stated-feeling": { channel: "dialogue", label: "Stated feeling",
    description: "Feeling named outright, the contrast case: \"I love\", \"I'm afraid\", \"I'm sorry\"." },
  "declared-motive": { channel: "dialogue", label: "Declared motive",
    description: "Motive or exposition announced: \"as you know\", \"the reason I\", \"let me explain\"." },
  "trailing-off": { channel: "dialogue", label: "Trailing off",
    description: "An ellipsis in the line: the sentence is left unfinished on the page." },
  interruption: { channel: "dialogue", label: "Interruption",
    description: "The line ends (or begins) on a dash: cut off, or picking up a cut-off line." },
  repetition: { channel: "dialogue", label: "Repetition",
    description: "A content word hammered three or more times, or an immediate repeat (\"no, no\")." },
  "name-address": { channel: "dialogue", label: "Name address",
    description: "Another speaker named as a vocative: \"Mara, listen\" or \"listen, Mara\"." },
  echo: { channel: "structure", label: "Echo",
    description: "Shares content words with the previous other-speaker speech." },
  "question-for-question": { channel: "structure", label: "Question for question",
    description: "A question whose previous other-speaker speech was also a question." },
  "brief-reply": { channel: "structure", label: "Brief reply",
    description: "A very short reply following a long speech from another speaker." },
};

const PARENTHETICAL_DEFS: Record<
  ScreenplayParentheticalSignalCategory,
  { label: string; description: string }
> = {
  "beat-pause": { label: "Beat / pause",
    description: "Written hesitation inside the speech: \"(beat)\", \"(long pause)\"." },
  "soft-delivery": { label: "Soft delivery",
    description: "Volume turned down: \"(whispering)\", \"(under her breath)\"." },
  "raised-voice": { label: "Raised voice",
    description: "Volume turned up: \"(shouting)\", \"(snapping)\"." },
  "emotion-direction": { label: "Emotion direction",
    description: "Feeling directed rather than spoken: \"(crying)\", \"(coldly)\"." },
  aside: { label: "Aside",
    description: "Speech aimed at no one in the room: \"(aside)\", \"(to himself)\"." },
  "directed-address": { label: "Directed address",
    description: "Speech aimed at a named target or device: \"(into the phone)\", \"(to Mara)\"." },
};

const ACTION_DEFS: Record<
  ScreenplayActionSignalCategory,
  { label: string; description: string }
> = {
  silence: { label: "Silence in action",
    description: "Quiet written as action: \"Silence.\", \"No one speaks.\", \"A beat.\"" },
  gaze: { label: "Gaze",
    description: "Looking, or not looking, written into action." },
  "touch-distance": { label: "Touch / distance",
    description: "Bodies moving toward, away from, or against each other." },
  "object-business": { label: "Object business",
    description: "Hands kept busy with a prop while the talk goes elsewhere." },
  "exit-avoidance": { label: "Exit / avoidance",
    description: "Turning away, leaving, hanging up, closing the door." },
  "body-signal": { label: "Body signal",
    description: "The body stated in action: shaking hands, a tightened jaw, tears." },
};

/** Every signal definition, in canonical report order. Exported so the
 *  lexicons and structural rules are reproducible from the output. */
export const SCREENPLAY_SUBTEXT_SIGNAL_DEFS: readonly ScreenplaySubtextSignalDef[] = [
  ...SCREENPLAY_SPEECH_SIGNAL_CATEGORIES.map((category) => ({
    category,
    channel: SPEECH_DEFS[category].channel,
    label: SPEECH_DEFS[category].label,
    description: SPEECH_DEFS[category].description,
    phrases: SPEECH_LEXICON[category] ?? [],
  })),
  ...SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES.map((category) => ({
    category,
    channel: "parenthetical" as const,
    label: PARENTHETICAL_DEFS[category].label,
    description: PARENTHETICAL_DEFS[category].description,
    phrases: PARENTHETICAL_LEXICON[category],
  })),
  ...SCREENPLAY_ACTION_SIGNAL_CATEGORIES.map((category) => ({
    category,
    channel: "action" as const,
    label: ACTION_DEFS[category].label,
    description: ACTION_DEFS[category].description,
    phrases: ACTION_LEXICON[category],
  })),
];

const CATEGORY_ORDER = new Map<string, number>(
  SCREENPLAY_SUBTEXT_SIGNAL_DEFS.map((def, index) => [def.category, index]),
);

/** Function words excluded from echo/repetition content words (never
 *  from word counts). Exported so the structural signals reproduce. */
export const SCREENPLAY_SUBTEXT_STOPWORDS: readonly string[] = [
  "the", "a", "an", "and", "or", "but", "if", "then", "than", "so",
  "as", "at", "by", "for", "from", "in", "into", "of", "off", "on",
  "to", "up", "down", "out", "over", "with", "without", "about",
  "i", "you", "he", "she", "it", "we", "they", "me", "him", "her",
  "us", "them", "my", "your", "his", "its", "our", "their", "mine",
  "yours", "this", "that", "these", "those", "there", "here", "what",
  "when", "where", "who", "whom", "why", "how", "which", "am", "is",
  "are", "was", "were", "be", "been", "being", "do", "does", "did",
  "done", "have", "has", "had", "having", "will", "would", "can",
  "could", "shall", "should", "may", "might", "must", "not", "no",
  "yes", "just", "only", "very", "too", "also", "now", "all", "any",
  "some", "one", "two", "get", "got", "go", "going", "come", "know",
  "think", "say", "said", "see", "look", "want", "like", "well",
  "oh", "yeah", "okay", "ok", "right", "really", "actually",
  "i'm", "i've", "i'll", "i'd", "you're", "you've", "you'll",
  "he's", "she's", "it's", "we're", "they're", "don't", "doesn't",
  "didn't", "can't", "won't", "isn't", "aren't", "wasn't", "weren't",
  "that's", "there's", "what's", "let's", "ain't", "gonna", "wanna",
];
const STOPWORD_SET = new Set(SCREENPLAY_SUBTEXT_STOPWORDS);
/** Short words that still count as repetition when hammered. */
const REPETITION_SHORT_WORDS = new Set(["no", "yes", "wait", "stop"]);

function contentWords(text: string): string[] {
  return wordTokens(text).filter(
    (word) => word.length >= 3 && !STOPWORD_SET.has(word),
  );
}

// ---------------------------------------------------------------------------
// Single-text classifiers
// ---------------------------------------------------------------------------

export interface ScreenplaySpeechSignal extends ScreenplaySubtextMatch {
  category: ScreenplaySpeechSignalCategory;
  channel: "dialogue" | "structure";
}

export interface ScreenplaySpeechSignalContext {
  /** Display names of other speakers, for the name-address signal. */
  otherSpeakers?: readonly string[];
  /** Text of the previous other-speaker speech, for echo and
   *  question-for-question. */
  previousOtherText?: string | null;
  /** Word count of the previous other-speaker speech, for brief-reply. */
  previousOtherWords?: number | null;
}

function isQuestionText(text: string): boolean {
  return maskText(text).includes("?");
}

function endsInterrupted(text: string): boolean {
  return /(?:—|–|--)\s*["'”’)]?\s*$/.test(maskText(text).trim());
}

function startsInterrupted(text: string): boolean {
  return /^\s*["'“‘]?\s*(?:—|–|--)/.test(maskText(text));
}

/**
 * Signals in one speech's text. Lexical categories match the exported
 * lexicons; trailing-off and interruption read punctuation; repetition
 * reads word counts. The structural categories (echo,
 * question-for-question, brief-reply, name-address) need the context
 * argument and are absent without it. Signals are returned in
 * canonical category order, then by span.
 */
export function screenplaySpeechSignals(
  text: string,
  context: ScreenplaySpeechSignalContext = {},
  options: ScreenplaySubtextOptions = {},
): ScreenplaySpeechSignal[] {
  const resolved = resolveOptions(options);
  const signals: ScreenplaySpeechSignal[] = [];
  const push = (
    category: ScreenplaySpeechSignalCategory,
    match: ScreenplaySubtextMatch,
  ): void => {
    signals.push({
      category,
      channel: SPEECH_DEFS[category].channel as "dialogue" | "structure",
      ...match,
    });
  };

  for (const category of SCREENPLAY_SPEECH_SIGNAL_CATEGORIES) {
    const phrases = SPEECH_LEXICON[category];
    if (!phrases) continue;
    for (const match of phraseMatches(text, phrases)) push(category, match);
  }

  const masked = maskText(text);
  const ellipsis = /\.\.\.|…/g;
  let found: RegExpExecArray | null;
  while ((found = ellipsis.exec(masked)) !== null) {
    push("trailing-off", {
      evidence: text.slice(found.index, found.index + found[0].length),
      start: found.index,
      end: found.index + found[0].length,
    });
  }
  if (endsInterrupted(text)) {
    const tail = /(?:—|–|--)\s*["'”’)]?\s*$/.exec(masked);
    if (tail) {
      push("interruption", {
        evidence: text.slice(tail.index).trim(),
        start: tail.index,
        end: text.length,
      });
    }
  }
  if (startsInterrupted(text)) {
    const head = /^\s*["'“‘]?\s*(?:—|–|--)/.exec(masked);
    if (head) {
      push("interruption", {
        evidence: text.slice(0, head[0].length).trim(),
        start: 0,
        end: head[0].length,
      });
    }
  }

  const counts = new Map<string, number>();
  for (const word of wordTokens(text)) {
    if (REPETITION_SHORT_WORDS.has(word) || !STOPWORD_SET.has(word)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const lower = masked.toLowerCase();
  for (const [word, count] of [...counts.entries()].sort()) {
    const immediate = new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(word)}(?![a-z0-9'])[\\s,;:.!?-]+${escapeRegExp(word)}(?![a-z0-9'])`,
    ).test(lower);
    if (count >= 3 || immediate) {
      const at = lower.indexOf(word);
      push("repetition", {
        evidence: `${word} ×${count}`,
        start: Math.max(0, at),
        end: Math.max(0, at) + word.length,
      });
    }
  }

  for (const name of context.otherSpeakers ?? []) {
    const first = name.trim().split(/\s+/)[0]?.toLowerCase();
    if (!first || first.length < 2) continue;
    const vocative = new RegExp(
      `(?:^|[,;]\\s*)(${escapeRegExp(first)})(?=[,;:.!?]|\\s*$)`,
      "gi",
    );
    let hit: RegExpExecArray | null;
    while ((hit = vocative.exec(lower)) !== null) {
      const start = hit.index + hit[0].indexOf(hit[1]);
      push("name-address", {
        evidence: text.slice(start, start + hit[1].length),
        start,
        end: start + hit[1].length,
      });
    }
  }

  const previous = context.previousOtherText ?? null;
  if (previous !== null) {
    const mine = new Set(contentWords(text));
    const shared = [...new Set(contentWords(previous))]
      .filter((word) => mine.has(word))
      .sort();
    if (shared.length >= resolved.echoMinSharedWords) {
      push("echo", {
        evidence: shared.join(", "),
        start: 0,
        end: text.length,
      });
    }
    if (isQuestionText(text) && isQuestionText(previous)) {
      push("question-for-question", {
        evidence: text.trim(),
        start: 0,
        end: text.length,
      });
    }
  }
  const previousWords = context.previousOtherWords ?? null;
  const words = countWords(text);
  if (
    previousWords !== null &&
    previousWords >= resolved.longSpeechMinWords &&
    words > 0 &&
    words <= resolved.briefReplyMaxWords
  ) {
    push("brief-reply", { evidence: text.trim(), start: 0, end: text.length });
  }

  return signals.sort(
    (a, b) =>
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.start - b.start ||
      b.end - a.end,
  );
}

export interface ScreenplayParentheticalSignal
  extends ScreenplaySubtextMatch {
  category: ScreenplayParentheticalSignalCategory;
  channel: "parenthetical";
}

/**
 * Signals in one parenthetical's text (parentheses included or not;
 * spans index into the text as supplied). `speakerNames` enables the
 * "(to MARA)" form of directed address.
 */
export function classifyScreenplayParenthetical(
  text: string,
  speakerNames: readonly string[] = [],
): ScreenplayParentheticalSignal[] {
  const signals: ScreenplayParentheticalSignal[] = [];
  for (const category of SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES) {
    for (const match of phraseMatches(text, PARENTHETICAL_LEXICON[category])) {
      signals.push({ category, channel: "parenthetical", ...match });
    }
  }
  const lower = maskText(text).toLowerCase();
  for (const name of speakerNames) {
    const first = name.trim().split(/\s+/)[0]?.toLowerCase();
    if (!first || first.length < 2) continue;
    const at = lower.indexOf(`to ${first}`);
    if (at >= 0) {
      signals.push({
        category: "directed-address",
        channel: "parenthetical",
        evidence: text.slice(at, at + 3 + first.length),
        start: at,
        end: at + 3 + first.length,
      });
    }
  }
  return signals.sort(
    (a, b) =>
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.start - b.start,
  );
}

export interface ScreenplayActionSignal extends ScreenplaySubtextMatch {
  category: ScreenplayActionSignalCategory;
  channel: "action";
}

/** Nonverbal signals in one action element's text. */
export function classifyScreenplayActionBeat(
  text: string,
): ScreenplayActionSignal[] {
  const signals: ScreenplayActionSignal[] = [];
  for (const category of SCREENPLAY_ACTION_SIGNAL_CATEGORIES) {
    for (const match of phraseMatches(text, ACTION_LEXICON[category])) {
      signals.push({ category, channel: "action", ...match });
    }
  }
  return signals.sort(
    (a, b) =>
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.start - b.start,
  );
}

// ---------------------------------------------------------------------------
// Speech extraction
// ---------------------------------------------------------------------------

export type ScreenplayExtensionKind =
  | "none"
  | "voice-over"
  | "off-screen"
  | "continued"
  | "pre-lap"
  | "other";

/** Read a cue extension ("(V.O.)", "(O.S.)", "(CONT'D)") descriptively. */
export function screenplayExtensionKind(
  extension: string | undefined | null,
): ScreenplayExtensionKind {
  if (!extension) return "none";
  const normalized = extension
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  if (normalized === "VO" || normalized === "VOICEOVER") return "voice-over";
  if (normalized === "OS" || normalized === "OC" ||
      normalized === "OFFSCREEN" || normalized === "OFFCAMERA") {
    return "off-screen";
  }
  if (normalized === "CONTD" || normalized === "CONT" ||
      normalized === "CONTINUED") {
    return "continued";
  }
  if (normalized === "PRELAP") return "pre-lap";
  return "other";
}

export interface ScreenplaySpeechParenthetical {
  elementIndex: number;
  text: string;
  signals: ScreenplayParentheticalSignal[];
}

export interface ScreenplaySpeech {
  /** 0-based position among speeches. */
  index: number;
  /** Display name: first form seen for this speaker. */
  speaker: string;
  /** Case-insensitive identity key. */
  speakerKey: string;
  extension: string | null;
  extensionKind: ScreenplayExtensionKind;
  dual: boolean;
  /** 1-based scene index, or null in the prelude before scene 1. */
  sceneIndex: number | null;
  /** Explicit #number# when present, else the scene position. */
  sceneNumber: string | null;
  cueElementIndex: number;
  /** Cue through last spoken element, parentheticals included. */
  elementIndexes: number[];
  dialogueElementIndexes: number[];
  lyricsElementIndexes: number[];
  parentheticals: ScreenplaySpeechParenthetical[];
  /** Spoken text, dialogue/lyrics elements joined with "\n". */
  text: string;
  words: number;
  lines: number;
  isQuestion: boolean;
  endsInterrupted: boolean;
  startsInterrupted: boolean;
  endsTrailingOff: boolean;
  signals: ScreenplaySpeechSignal[];
}

function speakerKeyOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ").toUpperCase();
}

interface RawSpeech {
  speaker: string;
  speakerKey: string;
  extension: string | null;
  dual: boolean;
  sceneIndex: number | null;
  sceneNumber: string | null;
  cueElementIndex: number;
  elementIndexes: number[];
  dialogueElementIndexes: number[];
  lyricsElementIndexes: number[];
  parentheticalIndexes: number[];
  spokenTexts: string[];
}

interface Extraction {
  speeches: ScreenplaySpeech[];
  orphanDialogue: number[];
  cuesWithoutDialogue: number[];
  sceneHeadings: { index: number; number: string; heading: string; elementIndex: number }[];
}

function extract(script: ScreenplayScript, resolved: ResolvedOptions): Extraction {
  const displayNames = new Map<string, string>();
  const sceneHeadings: Extraction["sceneHeadings"] = [];
  const raw: RawSpeech[] = [];
  const orphanDialogue: number[] = [];
  let sceneIndex: number | null = null;
  let sceneNumber: string | null = null;
  let current: RawSpeech | null = null;

  const displayFor = (name: string): string => {
    const key = speakerKeyOf(name);
    const existing = displayNames.get(key);
    if (existing) return existing;
    const display = name.trim().replace(/^@/, "").replace(/\s+/g, " ");
    displayNames.set(key, display);
    return display;
  };

  script.elements.forEach((element: ScreenplayElement, elementIndex) => {
    switch (element.type) {
      case "scene_heading": {
        sceneIndex = sceneHeadings.length + 1;
        sceneNumber = element.sceneNumber ?? String(sceneIndex);
        sceneHeadings.push({
          index: sceneIndex,
          number: sceneNumber,
          heading: element.text,
          elementIndex,
        });
        current = null;
        break;
      }
      case "character": {
        current = {
          speaker: displayFor(element.text),
          speakerKey: speakerKeyOf(element.text),
          extension: element.extension ?? null,
          dual: element.dual === true,
          sceneIndex,
          sceneNumber,
          cueElementIndex: elementIndex,
          elementIndexes: [elementIndex],
          dialogueElementIndexes: [],
          lyricsElementIndexes: [],
          parentheticalIndexes: [],
          spokenTexts: [],
        };
        raw.push(current);
        break;
      }
      case "dialogue":
      case "lyrics": {
        const counted = element.type === "dialogue" || resolved.includeLyrics;
        if (current && counted) {
          current.elementIndexes.push(elementIndex);
          if (element.type === "dialogue") {
            current.dialogueElementIndexes.push(elementIndex);
          } else {
            current.lyricsElementIndexes.push(elementIndex);
          }
          current.spokenTexts.push(element.text);
        } else if (!current) {
          orphanDialogue.push(elementIndex);
        }
        break;
      }
      case "parenthetical": {
        if (current) {
          current.elementIndexes.push(elementIndex);
          current.parentheticalIndexes.push(elementIndex);
        }
        break;
      }
      case "note":
      case "boneyard": {
        // Non-printing: does not break a speech.
        break;
      }
      default: {
        current = null;
      }
    }
  });

  const allNames = [...displayNames.values()];
  const speeches: ScreenplaySpeech[] = [];
  // Latest speech per scene, plus the latest by a different speaker,
  // so the previous-other lookup stays O(1) on long scripts.
  const recentByScene = new Map<
    string,
    { latest: ScreenplaySpeech; latestOther: ScreenplaySpeech | null }
  >();
  const cuesWithoutDialogue: number[] = [];
  for (const item of raw) {
    if (item.spokenTexts.length === 0) {
      cuesWithoutDialogue.push(item.cueElementIndex);
      continue;
    }
    const text = item.spokenTexts.join("\n");
    const recent = recentByScene.get(String(item.sceneIndex));
    const previousOther = !recent
      ? undefined
      : recent.latest.speakerKey !== item.speakerKey
        ? recent.latest
        : (recent.latestOther ?? undefined);
    const signals = screenplaySpeechSignals(
      text,
      {
        otherSpeakers: allNames.filter(
          (name) => speakerKeyOf(name) !== item.speakerKey,
        ),
        previousOtherText: previousOther?.text ?? null,
        previousOtherWords: previousOther?.words ?? null,
      },
      resolved,
    );
    speeches.push({
      index: speeches.length,
      speaker: item.speaker,
      speakerKey: item.speakerKey,
      extension: item.extension,
      extensionKind: screenplayExtensionKind(item.extension),
      dual: item.dual,
      sceneIndex: item.sceneIndex,
      sceneNumber: item.sceneNumber,
      cueElementIndex: item.cueElementIndex,
      elementIndexes: item.elementIndexes,
      dialogueElementIndexes: item.dialogueElementIndexes,
      lyricsElementIndexes: item.lyricsElementIndexes,
      parentheticals: item.parentheticalIndexes.map((elementIndex) => {
        const elementText = script.elements[elementIndex].text;
        return {
          elementIndex,
          text: elementText,
          signals: classifyScreenplayParenthetical(elementText, allNames),
        };
      }),
      text,
      words: countWords(text),
      lines: text.split("\n").length,
      isQuestion: isQuestionText(text),
      endsInterrupted: endsInterrupted(text),
      startsInterrupted: startsInterrupted(text),
      endsTrailingOff: /(?:\.\.\.|…)\s*["'”’)]?\s*$/.test(
        maskText(text).trim(),
      ),
      signals,
    });
    const built = speeches[speeches.length - 1];
    const prior = recentByScene.get(String(item.sceneIndex));
    recentByScene.set(String(item.sceneIndex), {
      latest: built,
      latestOther:
        prior && prior.latest.speakerKey !== item.speakerKey
          ? prior.latest
          : (prior?.latestOther ?? null),
    });
  }

  return { speeches, orphanDialogue, cuesWithoutDialogue, sceneHeadings };
}

/**
 * Every speech in the script: a character cue plus its dialogue,
 * lyrics, and parenthetical elements, with signals attached. A cue
 * with no counted spoken element is not a speech (the report lists
 * those separately); dialogue with no cue is likewise left out.
 */
export function extractScreenplaySpeeches(
  script: ScreenplayScript,
  options: ScreenplaySubtextOptions = {},
): ScreenplaySpeech[] {
  return extract(script, resolveOptions(options)).speeches;
}

// ---------------------------------------------------------------------------
// Transitions, hanging questions, counterpoints, action beats
// ---------------------------------------------------------------------------

export type ScreenplaySpeechTransitionKind =
  | "immediate"
  | "action-between"
  | "other-between"
  | "scene-break";

export interface ScreenplaySpeechTransition {
  fromSpeech: number;
  toSpeech: number;
  fromSpeaker: string;
  toSpeaker: string;
  sameSpeaker: boolean;
  kind: ScreenplaySpeechTransitionKind;
  /** Action elements between the two speeches (same scene only). */
  actionElementIndexes: number[];
  actionWords: number;
  /** Of those, action elements carrying a silence signal. */
  silenceActionElements: number;
  /** Printing non-action elements between (transition, centered…). */
  otherElements: number;
}

export type ScreenplayQuestionResolution =
  | "answered-next"
  | "answered-after-action"
  | "answered-after-silence"
  | "question-for-question"
  | "self-continued"
  | "no-next-speech-in-scene";

export interface ScreenplayHangingQuestion {
  speechIndex: number;
  speaker: string;
  sceneIndex: number | null;
  text: string;
  resolution: ScreenplayQuestionResolution;
}

export type ScreenplayCounterpointKind =
  | "fine-vs-distress"
  | "laughter-vs-grief-words"
  | "soft-vs-hard-words";

export interface ScreenplayCounterpoint {
  kind: ScreenplayCounterpointKind;
  speechIndex: number;
  speaker: string;
  sceneIndex: number | null;
  /** The spoken evidence, as written. */
  dialogueEvidence: string;
  /** The parenthetical/action evidence, as written. */
  directionEvidence: string;
  /** Element the direction evidence came from. */
  directionElementIndex: number;
}

export interface ScreenplayActionBeat {
  elementIndex: number;
  sceneIndex: number | null;
  text: string;
  words: number;
  signals: ScreenplayActionSignal[];
  categories: ScreenplayActionSignalCategory[];
  /** Speakers named (case-insensitively) in the action text. */
  mentionedSpeakers: string[];
  /** True when the beat falls between two speeches of one scene. */
  betweenSpeeches: boolean;
}

const CALM_CLAIMS: readonly string[] = [
  "i'm fine", "i am fine", "i'm okay", "i'm ok", "i'm alright",
  "i am alright", "nothing's wrong", "nothing is wrong",
  "it's fine", "it is fine", "i'm good", "i am good",
];
const DISTRESS_DIRECTION: readonly string[] = [
  "crying", "tears", "trembling", "shaking", "hands shake",
  "hands shaking", "voice breaks",
  "voice breaking", "sobs", "sobbing", "flinches", "through tears",
  "fighting tears",
];
const GRIEF_WORDS: readonly string[] = [
  "dead", "died", "funeral", "gone", "never coming back", "hate",
  "buried", "grave", "lost him", "lost her", "lost them",
];
const HARD_WORDS: readonly string[] = [
  "kill", "hate", "shut up", "get out", "never again", "i swear",
  "damn you", "leave me alone",
];
const LAUGHTER_DIRECTION: readonly string[] = [
  "laughing", "laughs", "laughs too loud", "grinning",
];
const SOFT_DIRECTION: readonly string[] = [
  "whispering", "whispers", "softly", "quietly",
  "under his breath", "under her breath", "under their breath",
];

function firstPhraseMatch(
  text: string,
  phrases: readonly string[],
): ScreenplaySubtextMatch | null {
  return phraseMatches(text, phrases)[0] ?? null;
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export interface ScreenplaySubtextCategoryTotal {
  category: ScreenplaySubtextSignalCategory;
  channel: ScreenplaySubtextChannel;
  label: string;
  count: number;
  /** Speeches carrying it (speech/parenthetical categories) or
   *  action elements carrying it (action categories). */
  carriers: number;
  shareOfSignals: number;
}

export type ScreenplaySpeechSignalCounts = Record<
  ScreenplaySpeechSignalCategory,
  number
>;
export type ScreenplayParentheticalSignalCounts = Record<
  ScreenplayParentheticalSignalCategory,
  number
>;
export type ScreenplayActionSignalCounts = Record<
  ScreenplayActionSignalCategory,
  number
>;

function zeroSpeechCounts(): ScreenplaySpeechSignalCounts {
  return Object.fromEntries(
    SCREENPLAY_SPEECH_SIGNAL_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplaySpeechSignalCounts;
}
function zeroParentheticalCounts(): ScreenplayParentheticalSignalCounts {
  return Object.fromEntries(
    SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplayParentheticalSignalCounts;
}
function zeroActionCounts(): ScreenplayActionSignalCounts {
  return Object.fromEntries(
    SCREENPLAY_ACTION_SIGNAL_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplayActionSignalCounts;
}

export interface ScreenplaySubtextSpeakerProfile {
  speaker: string;
  speeches: number;
  words: number;
  wordShare: number;
  meanSpeechWords: number | null;
  medianSpeechWords: number | null;
  longestSpeechWords: number;
  questions: number;
  hangingQuestions: number;
  briefReplies: number;
  interruptedSpeeches: number;
  trailingOffSpeeches: number;
  speechesWithSignals: number;
  signalShare: number;
  signalsPer100Words: number;
  signalCounts: ScreenplaySpeechSignalCounts;
  parentheticals: number;
  parentheticalCounts: ScreenplayParentheticalSignalCounts;
  voiceOverSpeeches: number;
  offScreenSpeeches: number;
  continuedSpeeches: number;
  dualSpeeches: number;
  /** Times a silence action beat follows this speaker's speech
   *  before the next speech in the scene. */
  silenceAfter: number;
  scenes: number[];
  firstScene: number | null;
  lastScene: number | null;
}

export interface ScreenplaySubtextSceneRow {
  /** 1-based scene index, or null for the prelude row. */
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  speeches: number;
  speakers: string[];
  dialogueWords: number;
  actionElements: number;
  actionWords: number;
  /** Dialogue words over dialogue + action words in the scene. */
  dialogueWordShare: number;
  parentheticals: number;
  questions: number;
  hangingQuestions: number;
  interruptions: number;
  briefReplies: number;
  speechesWithSignals: number;
  signalCounts: ScreenplaySpeechSignalCounts;
  actionCounts: ScreenplayActionSignalCounts;
  actionBeatsBetweenSpeeches: number;
  silenceBeatsBetweenSpeeches: number;
  counterpoints: number;
}

export interface ScreenplaySubtextDyad {
  speakers: [string, string];
  /** Consecutive-speech handovers between the pair, either direction. */
  exchanges: number;
  /** Words spoken by each, in `speakers` order, across the whole
   *  script (not only in exchanges with each other). */
  words: [number, number];
  /** First speaker's share of the pair's words. */
  firstWordShare: number;
  questions: [number, number];
  briefReplies: [number, number];
  interruptions: [number, number];
  echoes: number;
  questionForQuestion: number;
  silenceBeatsBetween: number;
  scenesTogether: number[];
}

export type ScreenplaySubtextObservationCode =
  | "no-speeches"
  | "orphan-dialogue"
  | "cue-without-dialogue"
  | "scene-without-speeches"
  | "speaker-voice-only"
  | "question-without-next-speech";

export interface ScreenplaySubtextObservation {
  code: ScreenplaySubtextObservationCode;
  message: string;
  /** Scene indexes, element indexes, or counts the message rests on. */
  refs: number[];
  speakers: string[];
}

export interface ScreenplaySubtextSummary {
  elements: number;
  scenes: number;
  speeches: number;
  speakers: number;
  dialogueWords: number;
  actionElements: number;
  actionWords: number;
  parentheticals: number;
  orphanDialogueBlocks: number;
  cuesWithoutDialogue: number;
  questions: number;
  hangingQuestions: number;
  interruptions: number;
  trailingOff: number;
  briefReplies: number;
  signalsTotal: number;
  speechSignals: number;
  parentheticalSignals: number;
  actionSignals: number;
  speechesWithSignals: number;
  speechSignalShare: number;
  signalsPer100DialogueWords: number;
  actionBeatsBetweenSpeeches: number;
  silenceBeatsBetweenSpeeches: number;
  counterpoints: number;
  dualSpeeches: number;
  voiceOverSpeeches: number;
  offScreenSpeeches: number;
  continuedSpeeches: number;
}

export interface ScreenplaySubtextReport {
  descriptiveOnly: true;
  summary: ScreenplaySubtextSummary;
  signalsByCategory: ScreenplaySubtextCategoryTotal[];
  speeches: ScreenplaySpeech[];
  speakers: ScreenplaySubtextSpeakerProfile[];
  /** Prelude row when prelude material exists, then one row per scene. */
  scenes: ScreenplaySubtextSceneRow[];
  dyads: ScreenplaySubtextDyad[];
  transitions: ScreenplaySpeechTransition[];
  hangingQuestions: ScreenplayHangingQuestion[];
  counterpoints: ScreenplayCounterpoint[];
  /** Action elements carrying at least one nonverbal signal. */
  actionBeats: ScreenplayActionBeat[];
  observations: ScreenplaySubtextObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report builder
// ---------------------------------------------------------------------------

/**
 * The full descriptive report: signals by category and channel,
 * speeches, speaker profiles, scene rows (prelude first when present),
 * dyads, speech-to-speech transitions, hanging questions,
 * counterpoints between dialogue and direction, classified action
 * beats, and factual observations. No score or advice anywhere.
 */
export function buildScreenplaySubtextReport(
  script: ScreenplayScript,
  options: ScreenplaySubtextOptions = {},
): ScreenplaySubtextReport {
  const resolved = resolveOptions(options);
  const { speeches, orphanDialogue, cuesWithoutDialogue, sceneHeadings } =
    extract(script, resolved);
  const elements = script.elements;

  // Scene membership per element (null = prelude).
  const elementScene: (number | null)[] = [];
  {
    let scene: number | null = null;
    let seen = 0;
    for (const element of elements) {
      if (element.type === "scene_heading") {
        seen += 1;
        scene = seen;
      }
      elementScene.push(scene);
    }
  }

  const speakerNames = [...new Set(speeches.map((speech) => speech.speaker))];

  // Classified action beats.
  const betweenIndexes = new Set<number>();
  const transitions: ScreenplaySpeechTransition[] = [];
  for (let i = 0; i + 1 < speeches.length; i += 1) {
    const from = speeches[i];
    const to = speeches[i + 1];
    const sameScene = from.sceneIndex === to.sceneIndex;
    const actionElementIndexes: number[] = [];
    let actionWords = 0;
    let silenceActionElements = 0;
    let otherElements = 0;
    if (sameScene) {
      const start = Math.max(...from.elementIndexes) + 1;
      for (let e = start; e < to.cueElementIndex; e += 1) {
        const element = elements[e];
        if (element.type === "action") {
          actionElementIndexes.push(e);
          betweenIndexes.add(e);
          actionWords += countWords(element.text);
          if (
            classifyScreenplayActionBeat(element.text).some(
              (signal) => signal.category === "silence",
            )
          ) {
            silenceActionElements += 1;
          }
        } else if (element.type !== "note" && element.type !== "boneyard") {
          otherElements += 1;
        }
      }
    }
    transitions.push({
      fromSpeech: from.index,
      toSpeech: to.index,
      fromSpeaker: from.speaker,
      toSpeaker: to.speaker,
      sameSpeaker: from.speakerKey === to.speakerKey,
      kind: !sameScene
        ? "scene-break"
        : actionElementIndexes.length > 0
          ? "action-between"
          : otherElements > 0
            ? "other-between"
            : "immediate",
      actionElementIndexes,
      actionWords,
      silenceActionElements,
      otherElements,
    });
  }

  const actionBeats: ScreenplayActionBeat[] = [];
  let actionElements = 0;
  let actionWordsTotal = 0;
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action") return;
    actionElements += 1;
    const words = countWords(element.text);
    actionWordsTotal += words;
    const signals = classifyScreenplayActionBeat(element.text);
    if (signals.length === 0) return;
    const upper = ` ${maskText(element.text).toUpperCase()} `;
    const mentionedSpeakers = speakerNames.filter((name) => {
      const key = speakerKeyOf(name);
      return new RegExp(
        `(?<![A-Z0-9])${escapeRegExp(key)}(?![A-Z0-9])`,
      ).test(upper);
    });
    actionBeats.push({
      elementIndex,
      sceneIndex: elementScene[elementIndex],
      text: element.text,
      words,
      signals,
      categories: [...new Set(signals.map((signal) => signal.category))],
      mentionedSpeakers,
      betweenSpeeches: betweenIndexes.has(elementIndex),
    });
  });

  // Question resolutions. A question is listed as hanging when the
  // next speech in the scene is missing, is the same speaker, answers
  // a question with a question, or arrives after a silence beat.
  const hangingQuestions: ScreenplayHangingQuestion[] = [];
  let questionCount = 0;
  speeches.forEach((speech, i) => {
    if (!speech.isQuestion) return;
    questionCount += 1;
    const next = speeches[i + 1];
    const transition = transitions[i];
    let resolution: ScreenplayQuestionResolution;
    if (!next || next.sceneIndex !== speech.sceneIndex) {
      resolution = "no-next-speech-in-scene";
    } else if (next.speakerKey === speech.speakerKey) {
      resolution = "self-continued";
    } else if (next.isQuestion) {
      resolution = "question-for-question";
    } else if (transition && transition.silenceActionElements > 0) {
      resolution = "answered-after-silence";
    } else if (transition && transition.actionElementIndexes.length > 0) {
      resolution = "answered-after-action";
    } else {
      resolution = "answered-next";
    }
    if (
      resolution === "no-next-speech-in-scene" ||
      resolution === "self-continued" ||
      resolution === "question-for-question" ||
      resolution === "answered-after-silence"
    ) {
      hangingQuestions.push({
        speechIndex: speech.index,
        speaker: speech.speaker,
        sceneIndex: speech.sceneIndex,
        text: speech.text,
        resolution,
      });
    }
  });

  // Counterpoints: dialogue evidence set against direction evidence
  // from the speech's own parentheticals or the action element
  // immediately before its cue / after its last spoken element.
  const counterpoints: ScreenplayCounterpoint[] = [];
  for (const speech of speeches) {
    const directionSources: { elementIndex: number; text: string }[] = [
      ...speech.parentheticals.map((p) => ({
        elementIndex: p.elementIndex,
        text: p.text,
      })),
    ];
    const before = elements[speech.cueElementIndex - 1];
    if (before?.type === "action") {
      directionSources.push({
        elementIndex: speech.cueElementIndex - 1,
        text: before.text,
      });
    }
    const afterIndex = Math.max(...speech.elementIndexes) + 1;
    const after = elements[afterIndex];
    if (after?.type === "action") {
      directionSources.push({ elementIndex: afterIndex, text: after.text });
    }
    const findDirection = (
      phrases: readonly string[],
    ): { elementIndex: number; evidence: string } | null => {
      for (const source of directionSources) {
        const match = firstPhraseMatch(source.text, phrases);
        if (match) {
          return { elementIndex: source.elementIndex, evidence: match.evidence };
        }
      }
      return null;
    };
    const calm = firstPhraseMatch(speech.text, CALM_CLAIMS);
    if (calm) {
      const distress = findDirection(DISTRESS_DIRECTION);
      if (distress) {
        counterpoints.push({
          kind: "fine-vs-distress",
          speechIndex: speech.index,
          speaker: speech.speaker,
          sceneIndex: speech.sceneIndex,
          dialogueEvidence: calm.evidence,
          directionEvidence: distress.evidence,
          directionElementIndex: distress.elementIndex,
        });
      }
    }
    const grief = firstPhraseMatch(speech.text, GRIEF_WORDS);
    if (grief) {
      const laughter = findDirection(LAUGHTER_DIRECTION);
      if (laughter) {
        counterpoints.push({
          kind: "laughter-vs-grief-words",
          speechIndex: speech.index,
          speaker: speech.speaker,
          sceneIndex: speech.sceneIndex,
          dialogueEvidence: grief.evidence,
          directionEvidence: laughter.evidence,
          directionElementIndex: laughter.elementIndex,
        });
      }
    }
    const hard = firstPhraseMatch(speech.text, HARD_WORDS);
    if (hard) {
      const soft = findDirection(SOFT_DIRECTION);
      if (soft) {
        counterpoints.push({
          kind: "soft-vs-hard-words",
          speechIndex: speech.index,
          speaker: speech.speaker,
          sceneIndex: speech.sceneIndex,
          dialogueEvidence: hard.evidence,
          directionEvidence: soft.evidence,
          directionElementIndex: soft.elementIndex,
        });
      }
    }
  }

  // Category totals across channels.
  const speechSignals = speeches.reduce(
    (sum, speech) => sum + speech.signals.length,
    0,
  );
  const parentheticalSignals = speeches.reduce(
    (sum, speech) =>
      sum +
      speech.parentheticals.reduce((inner, p) => inner + p.signals.length, 0),
    0,
  );
  const actionSignals = actionBeats.reduce(
    (sum, beat) => sum + beat.signals.length,
    0,
  );
  const signalsTotal = speechSignals + parentheticalSignals + actionSignals;
  const signalsByCategory: ScreenplaySubtextCategoryTotal[] =
    SCREENPLAY_SUBTEXT_SIGNAL_DEFS.map((def) => {
      let count = 0;
      let carriers = 0;
      if (def.channel === "dialogue" || def.channel === "structure") {
        for (const speech of speeches) {
          const hits = speech.signals.filter(
            (signal) => signal.category === def.category,
          ).length;
          count += hits;
          if (hits > 0) carriers += 1;
        }
      } else if (def.channel === "parenthetical") {
        for (const speech of speeches) {
          const hits = speech.parentheticals.reduce(
            (sum, p) =>
              sum +
              p.signals.filter((signal) => signal.category === def.category)
                .length,
            0,
          );
          count += hits;
          if (hits > 0) carriers += 1;
        }
      } else {
        for (const beat of actionBeats) {
          const hits = beat.signals.filter(
            (signal) => signal.category === def.category,
          ).length;
          count += hits;
          if (hits > 0) carriers += 1;
        }
      }
      return {
        category: def.category,
        channel: def.channel,
        label: def.label,
        count,
        carriers,
        shareOfSignals: share(count, signalsTotal),
      };
    });

  const dialogueWords = speeches.reduce((sum, s) => sum + s.words, 0);
  const speechesWithSignals = speeches.filter(
    (speech) => speech.signals.length > 0,
  ).length;
  const countCategory = (category: ScreenplaySpeechSignalCategory): number =>
    speeches.reduce(
      (sum, speech) =>
        sum +
        speech.signals.filter((signal) => signal.category === category).length,
      0,
    );

  // Speaker profiles.
  const hangingBySpeaker = new Map<string, number>();
  for (const hanging of hangingQuestions) {
    hangingBySpeaker.set(
      hanging.speaker,
      (hangingBySpeaker.get(hanging.speaker) ?? 0) + 1,
    );
  }
  const silenceAfterBySpeaker = new Map<string, number>();
  for (const transition of transitions) {
    if (transition.silenceActionElements > 0) {
      silenceAfterBySpeaker.set(
        transition.fromSpeaker,
        (silenceAfterBySpeaker.get(transition.fromSpeaker) ?? 0) + 1,
      );
    }
  }
  const bySpeaker = new Map<string, ScreenplaySpeech[]>();
  for (const speech of speeches) {
    const list = bySpeaker.get(speech.speakerKey) ?? [];
    list.push(speech);
    bySpeaker.set(speech.speakerKey, list);
  }
  const speakers: ScreenplaySubtextSpeakerProfile[] = [...bySpeaker.values()]
    .map((list) => {
      const signalCounts = zeroSpeechCounts();
      const parentheticalCounts = zeroParentheticalCounts();
      for (const speech of list) {
        for (const signal of speech.signals) signalCounts[signal.category] += 1;
        for (const p of speech.parentheticals) {
          for (const signal of p.signals) {
            parentheticalCounts[signal.category] += 1;
          }
        }
      }
      const words = list.reduce((sum, s) => sum + s.words, 0);
      const signalTotal = list.reduce((sum, s) => sum + s.signals.length, 0);
      const sceneList = [
        ...new Set(
          list
            .map((s) => s.sceneIndex)
            .filter((scene): scene is number => scene !== null),
        ),
      ].sort((a, b) => a - b);
      return {
        speaker: list[0].speaker,
        speeches: list.length,
        words,
        wordShare: share(words, dialogueWords),
        meanSpeechWords: mean(list.map((s) => s.words)),
        medianSpeechWords: median(list.map((s) => s.words)),
        longestSpeechWords: Math.max(...list.map((s) => s.words)),
        questions: list.filter((s) => s.isQuestion).length,
        hangingQuestions: hangingBySpeaker.get(list[0].speaker) ?? 0,
        briefReplies: signalCounts["brief-reply"],
        interruptedSpeeches: list.filter((s) => s.endsInterrupted).length,
        trailingOffSpeeches: list.filter((s) => s.endsTrailingOff).length,
        speechesWithSignals: list.filter((s) => s.signals.length > 0).length,
        signalShare: share(
          list.filter((s) => s.signals.length > 0).length,
          list.length,
        ),
        signalsPer100Words:
          words > 0 ? round((signalTotal / words) * 100, 4) : 0,
        signalCounts,
        parentheticals: list.reduce((sum, s) => sum + s.parentheticals.length, 0),
        parentheticalCounts,
        voiceOverSpeeches: list.filter((s) => s.extensionKind === "voice-over")
          .length,
        offScreenSpeeches: list.filter((s) => s.extensionKind === "off-screen")
          .length,
        continuedSpeeches: list.filter((s) => s.extensionKind === "continued")
          .length,
        dualSpeeches: list.filter((s) => s.dual).length,
        silenceAfter: silenceAfterBySpeaker.get(list[0].speaker) ?? 0,
        scenes: sceneList,
        firstScene: sceneList[0] ?? null,
        lastScene: sceneList[sceneList.length - 1] ?? null,
      };
    })
    .sort(
      (a, b) => b.speeches - a.speeches || a.speaker.localeCompare(b.speaker),
    );

  // Scene rows (prelude first when it holds speeches or action).
  const sceneRow = (
    sceneIndex: number | null,
    sceneNumber: string | null,
    heading: string | null,
  ): ScreenplaySubtextSceneRow => {
    const sceneSpeeches = speeches.filter((s) => s.sceneIndex === sceneIndex);
    const signalCounts = zeroSpeechCounts();
    for (const speech of sceneSpeeches) {
      for (const signal of speech.signals) signalCounts[signal.category] += 1;
    }
    const actionCounts = zeroActionCounts();
    for (const beat of actionBeats.filter((b) => b.sceneIndex === sceneIndex)) {
      for (const signal of beat.signals) actionCounts[signal.category] += 1;
    }
    const sceneAction = elements.filter(
      (element, i) => element.type === "action" && elementScene[i] === sceneIndex,
    );
    const sceneActionWords = sceneAction.reduce(
      (sum, element) => sum + countWords(element.text),
      0,
    );
    const sceneDialogueWords = sceneSpeeches.reduce((sum, s) => sum + s.words, 0);
    const sceneTransitions = transitions.filter(
      (t) => speeches[t.fromSpeech]?.sceneIndex === sceneIndex,
    );
    return {
      sceneIndex,
      sceneNumber,
      heading,
      speeches: sceneSpeeches.length,
      speakers: [...new Set(sceneSpeeches.map((s) => s.speaker))],
      dialogueWords: sceneDialogueWords,
      actionElements: sceneAction.length,
      actionWords: sceneActionWords,
      dialogueWordShare: share(
        sceneDialogueWords,
        sceneDialogueWords + sceneActionWords,
      ),
      parentheticals: sceneSpeeches.reduce(
        (sum, s) => sum + s.parentheticals.length,
        0,
      ),
      questions: sceneSpeeches.filter((s) => s.isQuestion).length,
      hangingQuestions: hangingQuestions.filter(
        (h) => h.sceneIndex === sceneIndex,
      ).length,
      interruptions: signalCounts.interruption,
      briefReplies: signalCounts["brief-reply"],
      speechesWithSignals: sceneSpeeches.filter((s) => s.signals.length > 0)
        .length,
      signalCounts,
      actionCounts,
      actionBeatsBetweenSpeeches: sceneTransitions.reduce(
        (sum, t) => sum + t.actionElementIndexes.length,
        0,
      ),
      silenceBeatsBetweenSpeeches: sceneTransitions.reduce(
        (sum, t) => sum + t.silenceActionElements,
        0,
      ),
      counterpoints: counterpoints.filter((c) => c.sceneIndex === sceneIndex)
        .length,
    };
  };
  const scenes: ScreenplaySubtextSceneRow[] = [];
  const prelude = sceneRow(null, null, null);
  if (prelude.speeches > 0 || prelude.actionElements > 0) scenes.push(prelude);
  for (const heading of sceneHeadings) {
    scenes.push(sceneRow(heading.index, heading.number, heading.heading));
  }

  // Dyads from consecutive-speech handovers.
  interface DyadAcc {
    speakers: [string, string];
    keys: [string, string];
    exchanges: number;
    echoes: number;
    questionForQuestion: number;
    silenceBeatsBetween: number;
    scenesTogether: Set<number>;
  }
  const dyadMap = new Map<string, DyadAcc>();
  for (const transition of transitions) {
    if (transition.sameSpeaker || transition.kind === "scene-break") continue;
    const from = speeches[transition.fromSpeech];
    const to = speeches[transition.toSpeech];
    const pair: [ScreenplaySpeech, ScreenplaySpeech] =
      from.speakerKey < to.speakerKey ? [from, to] : [to, from];
    const key = `${pair[0].speakerKey}\u0000${pair[1].speakerKey}`;
    let acc = dyadMap.get(key);
    if (!acc) {
      acc = {
        speakers: [pair[0].speaker, pair[1].speaker],
        keys: [pair[0].speakerKey, pair[1].speakerKey],
        exchanges: 0,
        echoes: 0,
        questionForQuestion: 0,
        silenceBeatsBetween: 0,
        scenesTogether: new Set(),
      };
      dyadMap.set(key, acc);
    }
    acc.exchanges += 1;
    if (to.signals.some((signal) => signal.category === "echo")) acc.echoes += 1;
    if (
      to.signals.some((signal) => signal.category === "question-for-question")
    ) {
      acc.questionForQuestion += 1;
    }
    acc.silenceBeatsBetween += transition.silenceActionElements;
    if (from.sceneIndex !== null) acc.scenesTogether.add(from.sceneIndex);
  }
  const profileOf = (speaker: string): ScreenplaySubtextSpeakerProfile =>
    speakers.find((profile) => profile.speaker === speaker) as
      ScreenplaySubtextSpeakerProfile;
  const dyads: ScreenplaySubtextDyad[] = [...dyadMap.values()]
    .map((acc) => {
      const first = profileOf(acc.speakers[0]);
      const second = profileOf(acc.speakers[1]);
      return {
        speakers: acc.speakers,
        exchanges: acc.exchanges,
        words: [first.words, second.words] as [number, number],
        firstWordShare: share(first.words, first.words + second.words),
        questions: [first.questions, second.questions] as [number, number],
        briefReplies: [first.briefReplies, second.briefReplies] as [
          number,
          number,
        ],
        interruptions: [
          first.interruptedSpeeches,
          second.interruptedSpeeches,
        ] as [number, number],
        echoes: acc.echoes,
        questionForQuestion: acc.questionForQuestion,
        silenceBeatsBetween: acc.silenceBeatsBetween,
        scenesTogether: [...acc.scenesTogether].sort((a, b) => a - b),
      };
    })
    .sort(
      (a, b) =>
        b.exchanges - a.exchanges ||
        a.speakers.join(" ").localeCompare(b.speakers.join(" ")),
    );

  // Observations: factual shapes only.
  const observations: ScreenplaySubtextObservation[] = [];
  if (speeches.length === 0) {
    observations.push({
      code: "no-speeches",
      message: "No speeches in the script: no cue carries counted dialogue.",
      refs: [],
      speakers: [],
    });
  }
  if (orphanDialogue.length > 0) {
    observations.push({
      code: "orphan-dialogue",
      message: `${orphanDialogue.length} dialogue/lyrics element(s) sit outside any cue and are not counted as speeches.`,
      refs: [...orphanDialogue],
      speakers: [],
    });
  }
  if (cuesWithoutDialogue.length > 0) {
    observations.push({
      code: "cue-without-dialogue",
      message: `${cuesWithoutDialogue.length} character cue(s) carry no counted dialogue and are not counted as speeches.`,
      refs: [...cuesWithoutDialogue],
      speakers: [],
    });
  }
  const silentScenes = sceneHeadings
    .filter(
      (heading) => !speeches.some((s) => s.sceneIndex === heading.index),
    )
    .map((heading) => heading.index);
  if (silentScenes.length > 0) {
    observations.push({
      code: "scene-without-speeches",
      message: `Scene(s) ${silentScenes.join(", ")} contain no speeches.`,
      refs: silentScenes,
      speakers: [],
    });
  }
  const voiceOnly = speakers
    .filter(
      (profile) =>
        profile.voiceOverSpeeches + profile.offScreenSpeeches ===
        profile.speeches,
    )
    .map((profile) => profile.speaker);
  if (voiceOnly.length > 0) {
    observations.push({
      code: "speaker-voice-only",
      message: `Every speech by ${voiceOnly.join(", ")} is voice-over or off-screen.`,
      refs: [],
      speakers: voiceOnly,
    });
  }
  const unanswered = hangingQuestions.filter(
    (h) => h.resolution === "no-next-speech-in-scene",
  );
  if (unanswered.length > 0) {
    observations.push({
      code: "question-without-next-speech",
      message: `${unanswered.length} question speech(es) are the last speech of their scene.`,
      refs: unanswered.map((h) => h.speechIndex),
      speakers: [...new Set(unanswered.map((h) => h.speaker))],
    });
  }


  return {
    descriptiveOnly: true,
    summary: {
      elements: elements.length,
      scenes: sceneHeadings.length,
      speeches: speeches.length,
      speakers: speakers.length,
      dialogueWords,
      actionElements,
      actionWords: actionWordsTotal,
      parentheticals: speeches.reduce(
        (sum, s) => sum + s.parentheticals.length,
        0,
      ),
      orphanDialogueBlocks: orphanDialogue.length,
      cuesWithoutDialogue: cuesWithoutDialogue.length,
      questions: questionCount,
      hangingQuestions: hangingQuestions.length,
      interruptions: countCategory("interruption"),
      trailingOff: countCategory("trailing-off"),
      briefReplies: countCategory("brief-reply"),
      signalsTotal,
      speechSignals,
      parentheticalSignals,
      actionSignals,
      speechesWithSignals,
      speechSignalShare: share(speechesWithSignals, speeches.length),
      signalsPer100DialogueWords:
        dialogueWords > 0 ? round((speechSignals / dialogueWords) * 100, 4) : 0,
      actionBeatsBetweenSpeeches: transitions.reduce(
        (sum, t) => sum + t.actionElementIndexes.length,
        0,
      ),
      silenceBeatsBetweenSpeeches: transitions.reduce(
        (sum, t) => sum + t.silenceActionElements,
        0,
      ),
      counterpoints: counterpoints.length,
      dualSpeeches: speeches.filter((s) => s.dual).length,
      voiceOverSpeeches: speeches.filter(
        (s) => s.extensionKind === "voice-over",
      ).length,
      offScreenSpeeches: speeches.filter(
        (s) => s.extensionKind === "off-screen",
      ).length,
      continuedSpeeches: speeches.filter(
        (s) => s.extensionKind === "continued",
      ).length,
    },
    signalsByCategory,
    speeches,
    speakers,
    scenes,
    dyads,
    transitions,
    hangingQuestions,
    counterpoints,
    actionBeats,
    observations,
    method: [
      "A speech is a character cue plus its dialogue, lyrics, and parenthetical elements; notes and boneyard do not break a speech, action and headings do.",
      `Brief reply: at most ${resolved.briefReplyMaxWords} word(s) after another speaker's speech of at least ${resolved.longSpeechMinWords} words in the same scene.`,
      `Echo: at least ${resolved.echoMinSharedWords} distinct shared content word(s) with the previous other-speaker speech in the same scene; stopwords are excluded from content words, never from word counts.`,
      "Lexical signals match the exported phrase lexicons word-boundaried and case-insensitively; a phrase inside a longer matched phrase of the same category counts once.",
      "Inline [[notes]] and emphasis markers are masked before counting, so spans index into the original text.",
      `Lyrics are ${resolved.includeLyrics ? "counted" : "not counted"} as spoken lines.`,
      "Question resolution describes exchange shape only: which speech comes next in the scene, and what sits between. It makes no claim about whether a question is answered in meaning.",
      "Counterpoints set a spoken phrase against direction evidence in the speech's parentheticals or the action element immediately before or after it; both evidences are quoted as written.",
      "Signals are surface shapes that can carry subtext. No signal, and no absence of one, is read as a meaning, a quality, or a ranking.",
    ],
  };
}

// ---------------------------------------------------------------------------
// Markdown rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplaySubtextOptions {
  /** Speaker rows to print (default all); the remainder is counted. */
  maxSpeakers?: number;
  /** Scene rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  /** Dyad rows to print (default all); the remainder is counted. */
  maxDyads?: number;
  includeScenes?: boolean;
  includeDyads?: boolean;
  includeObservations?: boolean;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function capped<T>(items: readonly T[], max: number | undefined): T[] {
  if (max === undefined || !Number.isFinite(max)) return [...items];
  return items.slice(0, Math.max(0, Math.floor(max)));
}

function topCounts(
  counts: Record<string, number>,
  limit: number,
): string {
  const entries = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        (CATEGORY_ORDER.get(a[0]) ?? 0) - (CATEGORY_ORDER.get(b[0]) ?? 0),
    )
    .slice(0, limit);
  if (entries.length === 0) return "—";
  return entries.map(([category, count]) => `${category} ×${count}`).join(", ");
}

/** Render the report as a plain Markdown sheet. */
export function renderScreenplaySubtextReport(
  report: ScreenplaySubtextReport,
  options: RenderScreenplaySubtextOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Subtext depth — signals in dialogue, direction, and action");
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Speeches: ${summary.speeches} · Speakers: ${summary.speakers} · ` +
      `Scenes: ${summary.scenes} · Dialogue words: ${summary.dialogueWords}`,
  );
  lines.push(
    `- Signals: ${summary.signalsTotal} (dialogue/structure ` +
      `${summary.speechSignals}, parenthetical ` +
      `${summary.parentheticalSignals}, action ${summary.actionSignals}) · ` +
      `Speeches with signals: ${summary.speechesWithSignals} ` +
      `(${percent(summary.speechSignalShare)})`,
  );
  lines.push(
    `- Questions: ${summary.questions} · Hanging: ` +
      `${summary.hangingQuestions} · Interruptions: ` +
      `${summary.interruptions} · Trailing off: ${summary.trailingOff} · ` +
      `Brief replies: ${summary.briefReplies}`,
  );
  lines.push(
    `- Action beats between speeches: ` +
      `${summary.actionBeatsBetweenSpeeches} (silence ` +
      `${summary.silenceBeatsBetweenSpeeches}) · Counterpoints: ` +
      `${summary.counterpoints}`,
  );
  lines.push(
    `- Voice-over: ${summary.voiceOverSpeeches} · Off-screen: ` +
      `${summary.offScreenSpeeches} · Continued: ` +
      `${summary.continuedSpeeches} · Dual: ${summary.dualSpeeches}`,
  );
  if (summary.orphanDialogueBlocks > 0 || summary.cuesWithoutDialogue > 0) {
    lines.push(
      `- Outside speeches: ${summary.orphanDialogueBlocks} orphan ` +
        `dialogue block(s), ${summary.cuesWithoutDialogue} cue(s) ` +
        `with no counted dialogue`,
    );
  }

  lines.push("");
  lines.push("## Signals by category");
  lines.push("| Signal | Channel | Count | Carriers | Share |");
  lines.push("| --- | --- | ---: | ---: | ---: |");
  for (const row of report.signalsByCategory) {
    lines.push(
      `| ${row.label} | ${row.channel} | ${row.count} | ${row.carriers} | ` +
        `${percent(row.shareOfSignals)} |`,
    );
  }

  lines.push("");
  lines.push("## Speakers");
  if (report.speakers.length === 0) {
    lines.push("No speakers in the script.");
  } else {
    lines.push(
      "| Speaker | Speeches | Words | Questions | Hanging | Brief | " +
        "Interrupted | With signals | Top signals |",
    );
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |");
    const shown = capped(report.speakers, options.maxSpeakers);
    for (const profile of shown) {
      lines.push(
        `| ${cell(profile.speaker)} | ${profile.speeches} | ` +
          `${profile.words} | ${profile.questions} | ` +
          `${profile.hangingQuestions} | ${profile.briefReplies} | ` +
          `${profile.interruptedSpeeches} | ` +
          `${profile.speechesWithSignals} (${percent(profile.signalShare)}) | ` +
          `${cell(topCounts(profile.signalCounts, 3))} |`,
      );
    }
    if (shown.length < report.speakers.length) {
      lines.push(`…and ${report.speakers.length - shown.length} more speaker(s).`);
    }
  }

  if (options.includeScenes !== false) {
    lines.push("");
    lines.push("## Scenes");
    if (report.scenes.length === 0) {
      lines.push("No scenes or prelude material in the script.");
    } else {
      lines.push(
        "| Scene | Speeches | Dialogue words | Dialogue share | " +
          "Hanging | Silence beats | Counterpoints |",
      );
      lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
      const shown = capped(report.scenes, options.maxScenes);
      for (const row of shown) {
        const label = row.sceneIndex === null
          ? "Prelude"
          : `${row.sceneNumber} — ${row.heading ?? ""}`;
        lines.push(
          `| ${cell(label)} | ${row.speeches} | ${row.dialogueWords} | ` +
            `${percent(row.dialogueWordShare)} | ${row.hangingQuestions} | ` +
            `${row.silenceBeatsBetweenSpeeches} | ${row.counterpoints} |`,
        );
      }
      if (shown.length < report.scenes.length) {
        lines.push(`…and ${report.scenes.length - shown.length} more scene(s).`);
      }
    }
  }

  if (options.includeDyads !== false) {
    lines.push("");
    lines.push("## Dyads");
    if (report.dyads.length === 0) {
      lines.push("No two speakers exchange consecutive speeches.");
    } else {
      lines.push(
        "| Pair | Exchanges | Words | First share | Echoes | " +
          "Question for question | Silence between |",
      );
      lines.push("| --- | ---: | --- | ---: | ---: | ---: | ---: |");
      const shown = capped(report.dyads, options.maxDyads);
      for (const dyad of shown) {
        lines.push(
          `| ${cell(dyad.speakers.join(" / "))} | ${dyad.exchanges} | ` +
            `${dyad.words[0]} / ${dyad.words[1]} | ` +
            `${percent(dyad.firstWordShare)} | ${dyad.echoes} | ` +
            `${dyad.questionForQuestion} | ${dyad.silenceBeatsBetween} |`,
        );
      }
      if (shown.length < report.dyads.length) {
        lines.push(`…and ${report.dyads.length - shown.length} more dyad(s).`);
      }
    }
  }

  if (report.hangingQuestions.length > 0) {
    lines.push("");
    lines.push("## Hanging questions");
    for (const hanging of report.hangingQuestions) {
      const where = hanging.sceneIndex === null
        ? "prelude"
        : `scene ${hanging.sceneIndex}`;
      lines.push(
        `- ${cell(hanging.speaker)} (${where}, ${hanging.resolution}): ` +
          `"${cell(hanging.text)}"`,
      );
    }
  }

  if (report.counterpoints.length > 0) {
    lines.push("");
    lines.push("## Counterpoints");
    for (const point of report.counterpoints) {
      lines.push(
        `- ${cell(point.speaker)} (${point.kind}): dialogue ` +
          `"${cell(point.dialogueEvidence)}" against direction ` +
          `"${cell(point.directionEvidence)}"`,
      );
    }
  }

  if (options.includeObservations !== false) {
    lines.push("");
    lines.push("## Observations");
    if (report.observations.length === 0) {
      lines.push("No observations.");
    } else {
      for (const observation of report.observations) {
        lines.push(`- ${observation.message}`);
      }
    }
  }

  lines.push("");
  lines.push("## Method");
  for (const line of report.method) lines.push(`- ${line}`);
  return lines.join("\n");
}
