// VersoPad wave12 lane4 — dialogue depth: subtext surface markers +
// beat/action balance.
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like tensionMotif.ts / voiceFingerprint.ts, so
// the coordinator can barrel it into src/story/index.ts later). The
// coordinator supplies an ordered sequence of exchange units —
// dialogue lines interleaved with action beats and narration — from
// sceneVoice blocks (exchangeUnitsFromBlocks), from prose
// (splitProseExchange), or from its own records, and views render
// these derivations.
//
// Deliberately distinct from its neighbours:
//   - voiceFingerprint.ts profiles HOW a character talks (line/sentence
//     lengths, contractions, signature words) vs their own baseline.
//     This module looks at what a line does on the surface: deflects,
//     denies, hedges, trails off, echoes the other speaker, names a
//     feeling outright — and at how dialogue and action beats are
//     balanced around each other.
//   - sceneVoice.ts dialogueTurns/voiceShare count turns and speaking
//     share. Balance here is about the non-dialogue between lines:
//     where beats land, how long dialogue runs unbroken, how much
//     action each character carries.
//   - screenplay/depth.ts characterDialogueStats works on Fountain
//     elements. This module is form-agnostic: novel prose, stage
//     dialogue, and screenplay exchanges all arrive as units.
//
// Two descriptive tools, never graded:
//   1. Subtext markers. A marker is a SURFACE signal that can carry
//      subtext — a deflection phrase, a denial, a hedge, an ellipsis,
//      a question answered with a question, an echo of the other
//      speaker's words. Markers are reported as evidence with exact
//      spans. This module never infers what a line "really means",
//      never rates a line's subtext, and treats a line with no markers
//      and a line dense with them as equally legitimate. The
//      "stated-feeling" category is the deliberate contrast: feeling
//      named outright, reported beside the indirect markers so the
//      writer can see the mix. Writer-tagged subtext (SubtextTag) is
//      the writer's own record of what is underneath a line; coverage
//      cross-tabulates those tags against surface markers without
//      judging either side.
//   2. Beat/action balance. Counts, word shares, runs, beat placement,
//      and per-character / per-section tables for dialogue vs action
//      vs narration. An extended unbroken dialogue run is reported as
//      a stretch to look at, not a fault — a two-hander in a bare room
//      is a structure, not an error.
//
// Heuristics, stated plainly: phrase lexicons are closed, documented,
// and exported so rates are reproducible; matching is whole-token,
// case-insensitive, longest-phrase-wins, non-overlapping within the
// lexicon pass. Structural markers (trailing-off, cut-off, pause,
// question-return, echo, repetition, brief-reply, name-address) are
// computed separately and may overlap lexicon markers. English
// lexicons only; extraPhrases lets a writer/genre pack extend them.
// Prose splitting never guesses a speaker: quoted spans are dialogue,
// the rest is narration, attribution stays null.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// dialogue-depth data for locked private documents.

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
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;
const share = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;
const per100 = (count: number, words: number): number =>
  words > 0 ? round2((count / words) * 100) : 0;

export interface DialogueDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Unit/tag/character the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Exchange units: dialogue interleaved with beats and narration       */
/* ------------------------------------------------------------------ */

export type ExchangeClass = "dialogue" | "action" | "narration" | "other";

export const EXCHANGE_CLASSES: readonly ExchangeClass[] = [
  "dialogue", "action", "narration", "other",
];

/** Default kind vocabularies per class. Kinds stay open strings: an
 *  unknown kind classifies as "other", never dropped or rewritten, and
 *  callers can override the sets per call. */
export const DEFAULT_DIALOGUE_UNIT_KINDS: readonly string[] = [
  "dialogue", "monologue", "aside", "chorus", "letter", "line", "speech",
];
export const DEFAULT_ACTION_UNIT_KINDS: readonly string[] = [
  "action", "beat", "stage-direction", "parenthetical", "direction",
  "business",
];
export const DEFAULT_NARRATION_UNIT_KINDS: readonly string[] = [
  "narration", "narrative", "description", "prose",
];

export interface ExchangeKindOptions {
  dialogueKinds?: readonly string[];
  actionKinds?: readonly string[];
  narrationKinds?: readonly string[];
}

const kindSet = (
  kinds: readonly string[] | undefined, fallback: readonly string[],
): Set<string> => new Set(
  (kinds && kinds.length > 0 ? kinds : fallback).map((k) => k.toLowerCase()),
);

/** Classify one unit kind. Dialogue wins ties, then action, then
 *  narration, so a kind listed in two sets resolves deterministically. */
export function classifyExchangeKind(
  kind: string, options: ExchangeKindOptions = {},
): ExchangeClass {
  const k = (kind ?? "").toLowerCase();
  if (kindSet(options.dialogueKinds, DEFAULT_DIALOGUE_UNIT_KINDS).has(k)) {
    return "dialogue";
  }
  if (kindSet(options.actionKinds, DEFAULT_ACTION_UNIT_KINDS).has(k)) {
    return "action";
  }
  if (kindSet(options.narrationKinds, DEFAULT_NARRATION_UNIT_KINDS).has(k)) {
    return "narration";
  }
  return "other";
}

/** One unit of an exchange, in document order: a dialogue line, an
 *  action beat, a narration passage, or anything else the form has.
 *  `characterId` on an action unit attributes the beat to a character
 *  (who looks away, who crosses the room); on dialogue it is the
 *  speaker. Null = unattributed, never guessed. */
export interface ExchangeUnit {
  id: string | null;
  /** Open vocabulary; see the DEFAULT_*_UNIT_KINDS sets. */
  kind: string;
  characterId: string | null;
  characterName: string;
  text: string;
  sectionId: string | null;
}

/** Sanitize untrusted data. Null = no usable text. A punctuation-only
 *  line ("...") is kept: it is dialogue. A missing kind defaults to
 *  "dialogue"; an unknown kind is preserved as-is. */
export function sanitizeExchangeUnit(raw: unknown): ExchangeUnit | null {
  if (!isRecord(raw)) return null;
  const text = typeof raw.text === "string"
    ? raw.text.trim().slice(0, 20000) : "";
  if (!text) return null;
  return {
    id: cleanId(raw.id) || null,
    kind: cleanText(raw.kind, 40).toLowerCase() || "dialogue",
    characterId: cleanId(raw.characterId) || null,
    characterName: cleanText(raw.characterName, 120),
    text,
    sectionId: cleanId(raw.sectionId) || null,
  };
}

export function sanitizeExchangeUnits(raw: unknown): ExchangeUnit[] {
  if (!Array.isArray(raw)) return [];
  const out: ExchangeUnit[] = [];
  for (const item of raw) {
    const unit = sanitizeExchangeUnit(item);
    if (unit) out.push(unit);
  }
  return out;
}

/** Structural view of a sceneVoice block, so this module stays
 *  standalone while the coordinator can pass blocks straight in. */
export interface ExchangeBlockRef {
  id: string;
  voiceId: string | null;
  kind?: string;
  rank?: number;
  sectionId?: string | null;
}

/** Build exchange units from scene blocks + body text. Unlike
 *  voiceFingerprint's dialogueLinesFromBlocks, non-dialogue blocks
 *  (stage directions, narration) are kept — they are the beats this
 *  module balances against. Blocks sort by (rank, id); blocks with no
 *  supplied text are skipped. Scene/chapter heading blocks are
 *  excluded by default (their text is a title, not a beat); pass
 *  excludeKinds: [] to keep everything. */
export function exchangeUnitsFromBlocks(
  blocks: readonly ExchangeBlockRef[],
  textByBlockId: Readonly<Record<string, string>>,
  options: {
    excludeKinds?: readonly string[];
    voiceNames?: Readonly<Record<string, string>>;
  } = {},
): ExchangeUnit[] {
  const excluded = new Set(
    (options.excludeKinds ?? ["scene", "chapter", "heading"])
      .map((k) => k.toLowerCase()),
  );
  const sorted = [...blocks].sort(
    (a, b) => (a.rank ?? 0) - (b.rank ?? 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const units: ExchangeUnit[] = [];
  for (const block of sorted) {
    const kind = (block.kind ?? "dialogue").toLowerCase();
    if (excluded.has(kind)) continue;
    const text = (textByBlockId[block.id] ?? "").trim();
    if (!text) continue;
    units.push({
      id: block.id,
      kind,
      characterId: block.voiceId,
      characterName: block.voiceId
        ? cleanText(options.voiceNames?.[block.voiceId], 120) : "",
      text: text.slice(0, 20000),
      sectionId: block.sectionId ?? null,
    });
  }
  return units;
}

/** Split prose into dialogue (quoted spans) and narration (everything
 *  else), paragraph by paragraph. Attribution is never guessed:
 *  characterId stays null, and dialogue tags ("she said") remain part
 *  of the narration around the quote. A paragraph that is entirely
 *  parenthesised/bracketed becomes an action "beat" unit. An unclosed
 *  quote runs to the end of its paragraph. Single-quote dialogue and
 *  em-dash dialogue are opt-in (both are ambiguous with apostrophes /
 *  interruption dashes). */
export function splitProseExchange(
  text: string,
  options: {
    sectionId?: string | null;
    singleQuotes?: boolean;
    emDashDialogue?: boolean;
  } = {},
): ExchangeUnit[] {
  const units: ExchangeUnit[] = [];
  const sectionId = options.sectionId ?? null;
  const push = (kind: string, raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    // Drop narration fragments that are only punctuation/space (the
    // comma in `"Yes," she said` belongs to neither side usefully),
    // but keep punctuation-only dialogue ("...") — it is a line.
    if (kind !== "dialogue" && !/[\p{L}\p{N}]/u.test(trimmed)) return;
    units.push({
      id: null, kind, characterId: null, characterName: "",
      text: trimmed.slice(0, 20000), sectionId,
    });
  };
  const paragraphs = (text ?? "").split(/\n\s*\n/);
  for (const paragraph of paragraphs) {
    const flat = paragraph.replace(/\s*\n\s*/g, " ").trim();
    if (!flat) continue;
    if (/^[[(][^\])]*[\])]$/.test(flat)) {
      push("beat", flat);
      continue;
    }
    if (options.emDashDialogue && /^[—–]/.test(flat)) {
      push("dialogue", flat.replace(/^[—–]\s*/, ""));
      continue;
    }
    // Scanner: alternate narration / quoted dialogue. Curly quotes
    // pair by shape; straight quotes toggle.
    let i = 0;
    let narrationStart = 0;
    while (i < flat.length) {
      const ch = flat[i];
      const close = ch === "“" ? "”"
        : ch === '"' ? '"'
        : ch === "‘" && options.singleQuotes ? "’"
        : null;
      if (close === null) { i += 1; continue; }
      const end = flat.indexOf(close, i + 1);
      const innerEnd = end === -1 ? flat.length : end;
      push("narration", flat.slice(narrationStart, i));
      push("dialogue", flat.slice(i + 1, innerEnd));
      i = end === -1 ? flat.length : end + 1;
      narrationStart = i;
    }
    push("narration", flat.slice(narrationStart));
  }
  return units;
}

/* ------------------------------------------------------------------ */
/* Tokenizing                                                          */
/* ------------------------------------------------------------------ */

interface Token { word: string; start: number; end: number }

const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

/** Lowercased word tokens with character offsets; contractions stay
 *  one token, curly apostrophes normalize to straight ones. */
function tokenizeWithOffsets(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD_RE)) {
    tokens.push({
      word: match[0].toLowerCase().replace(/’/g, "'"),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

export function countExchangeWords(text: string): number {
  return tokenizeWithOffsets(text ?? "").length;
}

/** A line that ends as a question (closing quotes/brackets allowed). */
export function isDialogueQuestion(text: string): boolean {
  return /\?["'”’)\]]*\s*$/.test((text ?? "").trim());
}

/** Function words excluded from echo/repetition content words (never
 *  from counts). Exported so the structural markers are reproducible. */
export const SUBTEXT_STOPWORDS: readonly string[] = [
  "the", "a", "an", "and", "or", "but", "if", "then", "than", "so",
  "as", "at", "by", "for", "from", "in", "into", "of", "off", "on",
  "onto", "out", "over", "to", "up", "with", "without", "is", "am",
  "are", "was", "were", "be", "been", "being", "do", "does", "did",
  "done", "have", "has", "had", "having", "will", "would", "can",
  "could", "shall", "should", "may", "might", "must", "not", "no",
  "yes", "it", "its", "this", "that", "these", "those", "there",
  "here", "what", "when", "where", "which", "who", "whom", "why",
  "how", "all", "any", "some", "none", "one", "two", "just", "very",
  "too", "also", "only", "even", "still", "now", "i", "me", "my",
  "mine", "myself", "we", "us", "our", "you", "your", "yours", "he",
  "she", "they", "him", "her", "hers", "them", "his", "their",
  "don't", "can't", "won't", "didn't", "isn't", "aren't", "wasn't",
  "weren't", "haven't", "hasn't", "hadn't", "wouldn't", "couldn't",
  "shouldn't", "let's", "that's", "it's", "i'm", "you're", "he's",
  "she's", "we're", "they're", "i've", "we've", "you've", "i'll",
  "you'll", "he'll", "she'll", "we'll", "they'll", "i'd", "you'd",
  "he'd", "she'd", "we'd", "they'd", "ain't", "gonna", "wanna",
];
const STOPWORD_SET = new Set(SUBTEXT_STOPWORDS);
/** Short words that still count as repetition when hammered. */
const REPETITION_SHORT_WORDS = new Set(["no", "yes", "wait", "stop"]);

const isContentWord = (word: string): boolean =>
  word.length >= 3 && !STOPWORD_SET.has(word);

/* ------------------------------------------------------------------ */
/* 1. Subtext surface markers                                          */
/* ------------------------------------------------------------------ */

export const SUBTEXT_MARKER_CATEGORIES = [
  "deflection", "denial", "hedge", "minimizer", "conditional",
  "stated-feeling", "trailing-off", "cut-off", "pause",
  "question-return", "echo", "repetition", "brief-reply",
  "name-address",
] as const;
export type SubtextMarkerCategory =
  (typeof SUBTEXT_MARKER_CATEGORIES)[number];

const CATEGORY_ORDER = new Map<string, number>(
  SUBTEXT_MARKER_CATEGORIES.map((c, i) => [c, i]),
);

export interface SubtextMarkerDef {
  category: SubtextMarkerCategory;
  label: string;
  description: string;
  /** lexicon = closed phrase list; structural = shape/sequence rule. */
  source: "lexicon" | "structural";
}

export const SUBTEXT_MARKER_DEFS: readonly SubtextMarkerDef[] = [
  { category: "deflection", label: "Deflection", source: "lexicon",
    description: "Turns the subject away: \"never mind\", \"forget it\", \"anyway\"." },
  { category: "denial", label: "Denial / reassurance", source: "lexicon",
    description: "Insists nothing is wrong: \"I'm fine\", \"it's nothing\", \"I don't care\"." },
  { category: "hedge", label: "Hedge", source: "lexicon",
    description: "Softens or indirects the claim: \"maybe\", \"I guess\", \"sort of\", \"up to you\"." },
  { category: "minimizer", label: "Minimizer", source: "lexicon",
    description: "Shrinks the thing said: \"just\", \"only\", \"a little\", \"slightly\"." },
  { category: "conditional", label: "Conditional / wish", source: "lexicon",
    description: "Speaks in what-ifs: \"if only\", \"would have\", \"I wish\"." },
  { category: "stated-feeling", label: "Stated feeling", source: "lexicon",
    description: "Feeling named outright: \"angry\", \"afraid\", \"in love\". The contrast category — reported beside the indirect markers, neither side preferred." },
  { category: "trailing-off", label: "Trailing off", source: "structural",
    description: "An ellipsis inside the line: the sentence is left unfinished on the page." },
  { category: "cut-off", label: "Cut off", source: "structural",
    description: "The line begins or ends with a dash: interrupted, or interrupting." },
  { category: "pause", label: "Written pause", source: "structural",
    description: "An explicit (beat) / [pause] / (silence) written into the line." },
  { category: "question-return", label: "Question returned", source: "structural",
    description: "A question answering the other speaker's question, instead of answering it." },
  { category: "echo", label: "Echo", source: "structural",
    description: "Repeats content words from the other speaker's previous line." },
  { category: "repetition", label: "Repetition", source: "structural",
    description: "The same content word said again inside one line." },
  { category: "brief-reply", label: "Brief reply", source: "structural",
    description: "A very short reply to a longer question from the other speaker." },
  { category: "name-address", label: "Name address", source: "structural",
    description: "Addresses the other character by name (needs a supplied roster)." },
];

/** Closed phrase lexicons for the lexicon categories. Whole-token,
 *  case-insensitive; longest phrase wins, matches never overlap.
 *  Extend per call with options.extraPhrases. */
export const SUBTEXT_MARKER_LEXICON: Readonly<
  Partial<Record<SubtextMarkerCategory, readonly string[]>>
> = {
  deflection: [
    "never mind", "nevermind", "forget it", "forget that",
    "it doesn't matter", "doesn't matter", "does not matter",
    "drop it", "let's not", "moving on", "change the subject",
    "not now", "leave it", "anyway", "anyhow",
  ],
  denial: [
    "i'm fine", "i am fine", "it's fine", "it is fine",
    "it's nothing", "it is nothing", "nothing's wrong",
    "nothing is wrong", "no problem", "not a big deal",
    "don't worry about it", "do not worry about it",
    "i'm okay", "i'm ok", "i am okay", "it's okay", "it's ok",
    "i'm not angry", "i'm not mad", "i'm not upset",
    "i'm not crying", "i'm not jealous", "not angry", "not upset",
    "doesn't bother me", "does not bother me",
    "i don't care", "i do not care",
  ],
  hedge: [
    "maybe", "perhaps", "i guess", "i suppose", "sort of", "kind of",
    "probably", "might", "could be", "if you want",
    "whatever you want", "up to you", "i think so", "more or less",
    "in a way", "seems like", "i feel like",
  ],
  minimizer: [
    "just", "only", "a little bit", "a little", "a bit", "slightly",
    "merely", "simply",
  ],
  conditional: [
    "if only", "what if", "would have", "could have", "should have",
    "would've", "could've", "should've", "i wish", "wish i",
    "if i had", "if you had", "if we had",
  ],
  "stated-feeling": [
    "angry", "furious", "afraid", "scared", "terrified", "frightened",
    "happy", "unhappy", "sad", "miserable", "ashamed", "guilty",
    "jealous", "lonely", "embarrassed", "proud", "grateful",
    "anxious", "nervous", "in love",
  ],
};

export interface SubtextMarker {
  category: SubtextMarkerCategory;
  /** Matched surface text, exactly as written in the line. */
  text: string;
  /** Character offsets into the unit text, end exclusive. */
  start: number;
  end: number;
  /** Extra evidence for structural markers (echoed words, counts). */
  detail: string | null;
}

export interface SubtextOptions extends ExchangeKindOptions {
  /** Extra phrases per lexicon category (structural categories ignore
   *  extras). Writer/genre-pack vocabulary, same matching rules. */
  extraPhrases?: Partial<Record<SubtextMarkerCategory, readonly string[]>>;
  disabledCategories?: readonly SubtextMarkerCategory[];
  /** characterId -> names/aliases, enables name-address markers. */
  characterNames?: Readonly<Record<string, readonly string[]>>;
  /** Shared content words needed for an echo. Default 2. */
  minEchoWords?: number;
  /** Words at or under which a reply counts as brief. Default 3. */
  maxBriefReplyWords?: number;
  /** Words at or over which the prior question counts as longer.
   *  Default 8. */
  minQuestionWords?: number;
}

interface PhraseEntry {
  category: SubtextMarkerCategory;
  tokens: string[];
}

function buildPhraseIndex(
  options: SubtextOptions, disabled: Set<string>,
): Map<string, PhraseEntry[]> {
  const byFirst = new Map<string, PhraseEntry[]>();
  const seen = new Set<string>();
  const add = (category: SubtextMarkerCategory, phrase: string) => {
    if (disabled.has(category)) return;
    const tokens = tokenizeWithOffsets(phrase).map((t) => t.word);
    if (tokens.length === 0) return;
    const key = `${category}\u0000${tokens.join(" ")}`;
    if (seen.has(key)) return;
    seen.add(key);
    const list = byFirst.get(tokens[0]) ?? [];
    list.push({ category, tokens });
    byFirst.set(tokens[0], list);
  };
  for (const category of SUBTEXT_MARKER_CATEGORIES) {
    for (const phrase of SUBTEXT_MARKER_LEXICON[category] ?? []) {
      add(category, phrase);
    }
    if (SUBTEXT_MARKER_LEXICON[category]) {
      for (const phrase of options.extraPhrases?.[category] ?? []) {
        add(category, phrase);
      }
    }
  }
  for (const list of byFirst.values()) {
    list.sort((a, b) =>
      b.tokens.length - a.tokens.length ||
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0));
  }
  return byFirst;
}

function lexiconMarkers(
  text: string, tokens: Token[], index: Map<string, PhraseEntry[]>,
): SubtextMarker[] {
  const markers: SubtextMarker[] = [];
  const consumed = new Array<boolean>(tokens.length).fill(false);
  for (let i = 0; i < tokens.length; i++) {
    if (consumed[i]) continue;
    const candidates = index.get(tokens[i].word) ?? [];
    for (const entry of candidates) {
      const n = entry.tokens.length;
      if (i + n > tokens.length) continue;
      let matches = true;
      for (let j = 0; j < n; j++) {
        if (consumed[i + j] || tokens[i + j].word !== entry.tokens[j]) {
          matches = false;
          break;
        }
      }
      if (!matches) continue;
      for (let j = 0; j < n; j++) consumed[i + j] = true;
      const start = tokens[i].start;
      const end = tokens[i + n - 1].end;
      markers.push({
        category: entry.category, text: text.slice(start, end),
        start, end, detail: null,
      });
      break;
    }
  }
  return markers;
}

const PAUSE_RE =
  /\[\s*(?:long\s+)?(?:pause|beat|silence)\s*\]|\(\s*(?:long\s+)?(?:pause|beat|silence)\s*\)/gi;
const ELLIPSIS_RE = /\.\.\.|…/g;

function shapeMarkers(
  text: string, disabled: Set<string>,
): SubtextMarker[] {
  const markers: SubtextMarker[] = [];
  if (!disabled.has("trailing-off")) {
    for (const match of text.matchAll(ELLIPSIS_RE)) {
      markers.push({
        category: "trailing-off", text: match[0],
        start: match.index, end: match.index + match[0].length,
        detail: null,
      });
    }
  }
  if (!disabled.has("pause")) {
    for (const match of text.matchAll(PAUSE_RE)) {
      markers.push({
        category: "pause", text: match[0],
        start: match.index, end: match.index + match[0].length,
        detail: null,
      });
    }
  }
  if (!disabled.has("cut-off")) {
    const lead = text.match(/^\s*(—|–|--)/);
    if (lead) {
      const start = text.indexOf(lead[1]);
      markers.push({
        category: "cut-off", text: lead[1], start,
        end: start + lead[1].length, detail: "line opens on a dash",
      });
    }
    const trail = text.match(/(—|–|--)\s*["'”’)\]]*\s*$/);
    if (trail && (!lead || text.trim().length > lead[0].length)) {
      const start = text.lastIndexOf(trail[1]);
      markers.push({
        category: "cut-off", text: trail[1], start,
        end: start + trail[1].length, detail: "line ends on a dash",
      });
    }
  }
  return markers;
}

function repetitionMarkers(
  text: string, tokens: Token[],
): SubtextMarker[] {
  const counts = new Map<string, { count: number; first: Token }>();
  for (const token of tokens) {
    if (!isContentWord(token.word) &&
        !REPETITION_SHORT_WORDS.has(token.word)) continue;
    const row = counts.get(token.word);
    if (row) row.count += 1;
    else counts.set(token.word, { count: 1, first: token });
  }
  const markers: SubtextMarker[] = [];
  for (const [word, row] of counts) {
    if (row.count < 2) continue;
    markers.push({
      category: "repetition",
      text: text.slice(row.first.start, row.first.end),
      start: row.first.start, end: row.first.end,
      detail: `"${word}" said ${row.count} times in the line`,
    });
  }
  return markers;
}

function nameAddressMarkers(
  unit: ExchangeUnit, tokens: Token[],
  characterNames: Readonly<Record<string, readonly string[]>>,
): SubtextMarker[] {
  if (unit.characterId === null) return [];
  const markers: SubtextMarker[] = [];
  for (const [otherId, names] of Object.entries(characterNames)) {
    if (otherId === unit.characterId) continue;
    for (const name of names) {
      const nameTokens = tokenizeWithOffsets(name).map((t) => t.word);
      if (nameTokens.length === 0) continue;
      for (let i = 0; i + nameTokens.length <= tokens.length; i++) {
        let matches = true;
        for (let j = 0; j < nameTokens.length; j++) {
          if (tokens[i + j].word !== nameTokens[j]) {
            matches = false;
            break;
          }
        }
        if (!matches) continue;
        const start = tokens[i].start;
        const end = tokens[i + nameTokens.length - 1].end;
        markers.push({
          category: "name-address", text: unit.text.slice(start, end),
          start, end, detail: `addresses ${otherId} by name`,
        });
      }
    }
  }
  return markers;
}

export interface SubtextLine {
  /** Index into the supplied units array. */
  unitIndex: number;
  unitId: string | null;
  characterId: string | null;
  sectionId: string | null;
  wordCount: number;
  markers: SubtextMarker[];
  /** Categories present, in SUBTEXT_MARKER_CATEGORIES order. */
  categories: SubtextMarkerCategory[];
  markerCount: number;
  hasStatedFeeling: boolean;
  /** Any marker other than stated-feeling. */
  hasIndirectMarker: boolean;
}

export interface SubtextCategoryTotal {
  category: SubtextMarkerCategory;
  label: string;
  count: number;
  linesWith: number;
  per100DialogueWords: number;
}

export interface SubtextCharacterProfile {
  characterId: string | null;
  characterName: string;
  lines: number;
  words: number;
  markers: number;
  markersPer100Words: number;
  linesWithAnyMarker: number;
  linesWithAnyMarkerShare: number;
  statedFeelingLines: number;
  /** Lines carrying indirect markers and no stated feeling. */
  indirectOnlyLines: number;
  /** Lines with no markers at all. */
  plainLines: number;
  byCategory: Partial<Record<SubtextMarkerCategory, number>>;
}

export interface SubtextSectionProfile {
  sectionId: string | null;
  lines: number;
  words: number;
  markers: number;
  markersPer100Words: number;
  linesWithAnyMarker: number;
  byCategory: Partial<Record<SubtextMarkerCategory, number>>;
}

export interface SubtextReport {
  dialogueLines: number;
  dialogueWords: number;
  lines: SubtextLine[];
  markerCount: number;
  linesWithAnyMarker: number;
  linesWithAnyMarkerShare: number;
  statedFeelingLines: number;
  indirectOnlyLines: number;
  plainLines: number;
  byCategory: SubtextCategoryTotal[];
  byCharacter: SubtextCharacterProfile[];
  bySection: SubtextSectionProfile[];
  /** Category pairs appearing in the same line, count desc. */
  coOccurrence: Array<{
    a: SubtextMarkerCategory; b: SubtextMarkerCategory; lines: number;
  }>;
  notes: DialogueDepthNote[];
}

const clampInt = (
  v: number | undefined, fallback: number, min: number, max: number,
): number => v !== undefined && Number.isFinite(v)
  ? Math.max(min, Math.min(max, Math.trunc(v))) : fallback;

/** Subtext surface markers over the dialogue units of an exchange, in
 *  order. Sequence markers (question-return, echo, brief-reply)
 *  compare each line with the previous dialogue line and require both
 *  speakers to be attributed and different — unattributed prose lines
 *  still get lexicon/shape markers, never a guessed interlocutor. */
export function subtextMarkers(
  units: readonly ExchangeUnit[], options: SubtextOptions = {},
): SubtextReport {
  const disabled = new Set<string>(options.disabledCategories ?? []);
  const phraseIndex = buildPhraseIndex(options, disabled);
  const minEchoWords = clampInt(options.minEchoWords, 2, 1, 20);
  const maxBriefReplyWords = clampInt(options.maxBriefReplyWords, 3, 0, 50);
  const minQuestionWords = clampInt(options.minQuestionWords, 8, 1, 200);

  interface Prepared {
    unit: ExchangeUnit; unitIndex: number; tokens: Token[];
    contentWords: Set<string>;
  }
  const dialogue: Prepared[] = [];
  units.forEach((unit, unitIndex) => {
    if (classifyExchangeKind(unit.kind, options) !== "dialogue") return;
    const tokens = tokenizeWithOffsets(unit.text);
    dialogue.push({
      unit, unitIndex, tokens,
      contentWords: new Set(
        tokens.map((t) => t.word).filter(isContentWord)),
    });
  });

  const lines: SubtextLine[] = dialogue.map((prepared, lineIndex) => {
    const { unit, tokens } = prepared;
    const markers: SubtextMarker[] = [
      ...lexiconMarkers(unit.text, tokens, phraseIndex),
      ...shapeMarkers(unit.text, disabled),
    ];
    if (!disabled.has("repetition")) {
      markers.push(...repetitionMarkers(unit.text, tokens));
    }
    if (!disabled.has("name-address") && options.characterNames) {
      markers.push(...nameAddressMarkers(unit, tokens, options.characterNames));
    }
    const prev = lineIndex > 0 ? dialogue[lineIndex - 1] : null;
    const otherSpeaker = prev !== null &&
      unit.characterId !== null && prev.unit.characterId !== null &&
      unit.characterId !== prev.unit.characterId;
    if (prev && otherSpeaker) {
      const prevIsQuestion = isDialogueQuestion(prev.unit.text);
      if (!disabled.has("question-return") && prevIsQuestion &&
          isDialogueQuestion(unit.text)) {
        const qIndex = unit.text.lastIndexOf("?");
        markers.push({
          category: "question-return", text: "?",
          start: qIndex, end: qIndex + 1,
          detail: `previous line by ${prev.unit.characterId} was also a question`,
        });
      }
      if (!disabled.has("brief-reply") && prevIsQuestion &&
          tokens.length > 0 && tokens.length <= maxBriefReplyWords &&
          prev.tokens.length >= minQuestionWords) {
        const trimmed = unit.text.trim();
        const start = unit.text.indexOf(trimmed);
        markers.push({
          category: "brief-reply", text: trimmed,
          start, end: start + trimmed.length,
          detail: `${tokens.length}-word reply to a ${prev.tokens.length}-word question`,
        });
      }
      if (!disabled.has("echo")) {
        const echoed: Token[] = [];
        const seenEcho = new Set<string>();
        for (const token of tokens) {
          if (isContentWord(token.word) &&
              prev.contentWords.has(token.word) &&
              !seenEcho.has(token.word)) {
            seenEcho.add(token.word);
            echoed.push(token);
          }
        }
        if (echoed.length >= minEchoWords) {
          const start = echoed[0].start;
          const end = echoed[echoed.length - 1].end;
          markers.push({
            category: "echo", text: unit.text.slice(start, end),
            start, end,
            detail: `echoes ${echoed.map((t) => `"${t.word}"`).join(", ")} from ${prev.unit.characterId}`,
          });
        }
      }
    }
    markers.sort((a, b) =>
      a.start - b.start ||
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.end - b.end);
    const present = new Set(markers.map((m) => m.category));
    return {
      unitIndex: prepared.unitIndex,
      unitId: unit.id,
      characterId: unit.characterId,
      sectionId: unit.sectionId,
      wordCount: tokens.length,
      markers,
      categories: SUBTEXT_MARKER_CATEGORIES.filter((c) => present.has(c)),
      markerCount: markers.length,
      hasStatedFeeling: present.has("stated-feeling"),
      hasIndirectMarker: markers.some((m) => m.category !== "stated-feeling"),
    };
  });

  const dialogueWords = lines.reduce((s, l) => s + l.wordCount, 0);
  const byCategory: SubtextCategoryTotal[] = SUBTEXT_MARKER_DEFS.map(
    (def) => {
      const count = lines.reduce(
        (s, l) => s + l.markers.filter((m) => m.category === def.category)
          .length, 0);
      const linesWith = lines.filter(
        (l) => l.categories.includes(def.category)).length;
      return {
        category: def.category, label: def.label, count, linesWith,
        per100DialogueWords: per100(count, dialogueWords),
      };
    },
  );

  const characterRows = new Map<string | null, SubtextCharacterProfile>();
  const sectionRows = new Map<string | null, SubtextSectionProfile>();
  for (const line of lines) {
    const unit = units[line.unitIndex];
    let row = characterRows.get(line.characterId);
    if (!row) {
      row = {
        characterId: line.characterId,
        characterName: unit.characterName, lines: 0, words: 0,
        markers: 0, markersPer100Words: 0, linesWithAnyMarker: 0,
        linesWithAnyMarkerShare: 0, statedFeelingLines: 0,
        indirectOnlyLines: 0, plainLines: 0, byCategory: {},
      };
      characterRows.set(line.characterId, row);
    }
    if (!row.characterName && unit.characterName) {
      row.characterName = unit.characterName;
    }
    row.lines += 1;
    row.words += line.wordCount;
    row.markers += line.markerCount;
    if (line.markerCount > 0) row.linesWithAnyMarker += 1;
    else row.plainLines += 1;
    if (line.hasStatedFeeling) row.statedFeelingLines += 1;
    if (line.hasIndirectMarker && !line.hasStatedFeeling) {
      row.indirectOnlyLines += 1;
    }
    for (const marker of line.markers) {
      row.byCategory[marker.category] =
        (row.byCategory[marker.category] ?? 0) + 1;
    }
    let section = sectionRows.get(line.sectionId);
    if (!section) {
      section = {
        sectionId: line.sectionId, lines: 0, words: 0, markers: 0,
        markersPer100Words: 0, linesWithAnyMarker: 0, byCategory: {},
      };
      sectionRows.set(line.sectionId, section);
    }
    section.lines += 1;
    section.words += line.wordCount;
    section.markers += line.markerCount;
    if (line.markerCount > 0) section.linesWithAnyMarker += 1;
    for (const marker of line.markers) {
      section.byCategory[marker.category] =
        (section.byCategory[marker.category] ?? 0) + 1;
    }
  }
  const byCharacter = [...characterRows.values()]
    .map((row) => ({
      ...row,
      markersPer100Words: per100(row.markers, row.words),
      linesWithAnyMarkerShare: share(row.linesWithAnyMarker, row.lines),
    }))
    .sort((a, b) => b.words - a.words ||
      String(a.characterId).localeCompare(String(b.characterId)));
  const bySection = [...sectionRows.values()].map((section) => ({
    ...section,
    markersPer100Words: per100(section.markers, section.words),
  }));

  const pairCounts = new Map<string, number>();
  for (const line of lines) {
    for (let i = 0; i < line.categories.length; i++) {
      for (let j = i + 1; j < line.categories.length; j++) {
        const key = `${line.categories[i]}\u0000${line.categories[j]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const coOccurrence = [...pairCounts.entries()]
    .map(([key, count]) => {
      const [a, b] = key.split("\u0000") as [
        SubtextMarkerCategory, SubtextMarkerCategory,
      ];
      return { a, b, lines: count };
    })
    .sort((x, y) => y.lines - x.lines ||
      (CATEGORY_ORDER.get(x.a) ?? 0) - (CATEGORY_ORDER.get(y.a) ?? 0) ||
      (CATEGORY_ORDER.get(x.b) ?? 0) - (CATEGORY_ORDER.get(y.b) ?? 0));

  const notes: DialogueDepthNote[] = [];
  if (lines.length === 0) {
    notes.push({
      code: "subtext-no-dialogue", severity: "info", refId: null,
      message: "No dialogue units were supplied, so there are no lines to read markers from.",
    });
  } else if (lines.length < 4) {
    notes.push({
      code: "subtext-small-sample", severity: "info", refId: null,
      message: `Marker rates rest on ${lines.length} dialogue line(s); treat them as a close read, not a pattern.`,
    });
  }

  const linesWithAnyMarker = lines.filter((l) => l.markerCount > 0).length;
  return {
    dialogueLines: lines.length,
    dialogueWords,
    lines,
    markerCount: lines.reduce((s, l) => s + l.markerCount, 0),
    linesWithAnyMarker,
    linesWithAnyMarkerShare: share(linesWithAnyMarker, lines.length),
    statedFeelingLines: lines.filter((l) => l.hasStatedFeeling).length,
    indirectOnlyLines: lines.filter(
      (l) => l.hasIndirectMarker && !l.hasStatedFeeling).length,
    plainLines: lines.filter((l) => l.markerCount === 0).length,
    byCategory,
    byCharacter,
    bySection,
    coOccurrence,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Writer-tagged subtext                                               */
/* ------------------------------------------------------------------ */

/** Suggested tag kinds; the field stays open vocabulary. A tag is the
 *  writer's own record of what is underneath a line — this module
 *  never fills it in from markers. */
export const SUBTEXT_TAG_KIND_SUGGESTIONS = [
  "want", "fear", "lie", "withheld", "test", "power-shift",
  "affection", "resentment", "goodbye", "custom",
] as const;

export interface SubtextTag {
  id: string;
  /** Exchange unit the tag is pinned to. */
  unitId: string;
  /** Whose subtext it is; null = the unit's speaker, unstated. */
  characterId: string | null;
  /** Open vocabulary; SUBTEXT_TAG_KIND_SUGGESTIONS are defaults. */
  kind: string;
  /** What is underneath, in the writer's words. */
  note: string;
  createdAt: number;
  updatedAt: number;
}

export function sanitizeSubtextTag(raw: unknown): SubtextTag | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const unitId = cleanId(raw.unitId);
  if (!id || !unitId) return null;
  return {
    id,
    unitId,
    characterId: cleanId(raw.characterId) || null,
    kind: cleanText(raw.kind, 40).toLowerCase() || "custom",
    note: typeof raw.note === "string" ? raw.note.trim().slice(0, 2000) : "",
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export function sanitizeSubtextTags(
  raw: unknown,
): { tags: SubtextTag[]; dropped: number } {
  if (!Array.isArray(raw)) return { tags: [], dropped: 0 };
  const tags: SubtextTag[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const tag = sanitizeSubtextTag(item);
    if (!tag || seen.has(tag.id)) { dropped += 1; continue; }
    seen.add(tag.id);
    tags.push(tag);
  }
  return { tags, dropped };
}

export type SubtextTagEditResult =
  | { ok: true; tags: SubtextTag[] }
  | { ok: false; reason: "invalid-tag" | "unknown-tag"; tags: SubtextTag[] };

/** Insert or replace a tag by id. Pure; coordinator persists + undo. */
export function upsertSubtextTag(
  tags: readonly SubtextTag[], tag: SubtextTag, now = 0,
): SubtextTagEditResult {
  const clean = sanitizeSubtextTag(tag);
  if (!clean) return { ok: false, reason: "invalid-tag", tags: [...tags] };
  const stamped = now > 0
    ? { ...clean, updatedAt: now, createdAt: clean.createdAt || now }
    : clean;
  const at = tags.findIndex((t) => t.id === clean.id);
  if (at === -1) return { ok: true, tags: [...tags, stamped] };
  const next = [...tags];
  next[at] = {
    ...stamped,
    createdAt: tags[at].createdAt || stamped.createdAt,
  };
  return { ok: true, tags: next };
}

export function removeSubtextTag(
  tags: readonly SubtextTag[], tagId: string,
): SubtextTagEditResult {
  if (!tags.some((t) => t.id === tagId)) {
    return { ok: false, reason: "unknown-tag", tags: [...tags] };
  }
  return { ok: true, tags: tags.filter((t) => t.id !== tagId) };
}

export interface SubtextTagCoverage {
  totalTags: number;
  dialogueLines: number;
  /** Dialogue lines with at least one tag. */
  taggedDialogueLines: number;
  taggedShare: number;
  /** Dialogue lines with no id, which no tag can pin to. */
  untaggableDialogueLines: number;
  byKind: Array<{ kind: string; count: number }>;
  byCharacter: Array<{ characterId: string | null; count: number }>;
  /** Tags whose unitId matches no supplied unit. */
  danglingTagIds: string[];
  /** Tags pinned to a non-dialogue unit (a beat can carry subtext
   *  too; reported so the writer can see where tags live). */
  nonDialogueTagIds: string[];
  /** Unit ids appearing more than once; tags pin to all copies. */
  duplicateUnitIds: string[];
  /** Writer intent vs surface markers, over dialogue lines. Neither
   *  side is a target: a tagged line with no markers may be doing its
   *  work invisibly, and an untagged marker line may need no note. */
  crossTab: {
    taggedWithMarkers: number;
    taggedWithoutMarkers: number;
    untaggedWithMarkers: number;
    untaggedWithoutMarkers: number;
  };
  notes: DialogueDepthNote[];
}

export function subtextTagCoverage(
  tags: readonly SubtextTag[],
  units: readonly ExchangeUnit[],
  options: ExchangeKindOptions & { markerReport?: SubtextReport } = {},
): SubtextTagCoverage {
  const unitById = new Map<string, ExchangeUnit[]>();
  for (const unit of units) {
    if (unit.id === null) continue;
    const list = unitById.get(unit.id) ?? [];
    list.push(unit);
    unitById.set(unit.id, list);
  }
  const duplicateUnitIds = [...unitById.entries()]
    .filter(([, list]) => list.length > 1).map(([id]) => id);
  const taggedUnitIds = new Set(tags.map((t) => t.unitId));

  const danglingTagIds: string[] = [];
  const nonDialogueTagIds: string[] = [];
  const kindCounts = new Map<string, number>();
  const characterCounts = new Map<string | null, number>();
  for (const tag of tags) {
    kindCounts.set(tag.kind, (kindCounts.get(tag.kind) ?? 0) + 1);
    const targets = unitById.get(tag.unitId);
    if (!targets) {
      danglingTagIds.push(tag.id);
    } else if (targets.every(
      (u) => classifyExchangeKind(u.kind, options) !== "dialogue")) {
      nonDialogueTagIds.push(tag.id);
    }
    const characterId = tag.characterId ?? targets?.[0]?.characterId ?? null;
    characterCounts.set(
      characterId, (characterCounts.get(characterId) ?? 0) + 1);
  }

  const markerReport = options.markerReport ?? subtextMarkers(units, options);
  const markerByUnitIndex = new Map(
    markerReport.lines.map((l) => [l.unitIndex, l.markerCount > 0]));
  let taggedDialogueLines = 0;
  let untaggableDialogueLines = 0;
  const crossTab = {
    taggedWithMarkers: 0, taggedWithoutMarkers: 0,
    untaggedWithMarkers: 0, untaggedWithoutMarkers: 0,
  };
  units.forEach((unit, unitIndex) => {
    if (classifyExchangeKind(unit.kind, options) !== "dialogue") return;
    if (unit.id === null) untaggableDialogueLines += 1;
    const tagged = unit.id !== null && taggedUnitIds.has(unit.id);
    const marked = markerByUnitIndex.get(unitIndex) ?? false;
    if (tagged) {
      taggedDialogueLines += 1;
      if (marked) crossTab.taggedWithMarkers += 1;
      else crossTab.taggedWithoutMarkers += 1;
    } else if (marked) {
      crossTab.untaggedWithMarkers += 1;
    } else {
      crossTab.untaggedWithoutMarkers += 1;
    }
  });

  const notes: DialogueDepthNote[] = [];
  if (danglingTagIds.length > 0) {
    notes.push({
      code: "subtext-tag-dangling", severity: "warn", refId: null,
      message: `${danglingTagIds.length} subtext tag(s) pin to units that were not supplied.`,
    });
  }
  if (duplicateUnitIds.length > 0) {
    notes.push({
      code: "subtext-duplicate-unit-ids", severity: "warn", refId: null,
      message: `Unit id(s) ${duplicateUnitIds.join(", ")} appear more than once; tags pin to every copy.`,
    });
  }
  if (nonDialogueTagIds.length > 0) {
    notes.push({
      code: "subtext-tag-on-beat", severity: "info", refId: null,
      message: `${nonDialogueTagIds.length} subtext tag(s) sit on non-dialogue units (beats/narration).`,
    });
  }

  const dialogueLines = markerReport.dialogueLines;
  return {
    totalTags: tags.length,
    dialogueLines,
    taggedDialogueLines,
    taggedShare: share(taggedDialogueLines, dialogueLines),
    untaggableDialogueLines,
    byKind: [...kindCounts.entries()]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind)),
    byCharacter: [...characterCounts.entries()]
      .map(([characterId, count]) => ({ characterId, count }))
      .sort((a, b) => b.count - a.count ||
        String(a.characterId).localeCompare(String(b.characterId))),
    danglingTagIds,
    nonDialogueTagIds,
    duplicateUnitIds,
    crossTab,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* 2. Beat / action balance                                            */
/* ------------------------------------------------------------------ */

export interface ExchangeClassTotal {
  class: ExchangeClass;
  units: number;
  words: number;
  unitShare: number;
  wordShare: number;
}

export interface ExchangeRun {
  class: ExchangeClass;
  /** Unit indices, inclusive. */
  startIndex: number;
  endIndex: number;
  unitCount: number;
  wordCount: number;
  characterIds: Array<string | null>;
}

export type BeatPlacement =
  | "opening" | "closing" | "within-turn" | "between-turns"
  | "beside-other" | "standalone";

export const BEAT_PLACEMENTS: readonly BeatPlacement[] = [
  "opening", "closing", "within-turn", "between-turns", "beside-other",
  "standalone",
];

export interface CharacterBalance {
  characterId: string;
  characterName: string;
  dialogueLines: number;
  dialogueWords: number;
  dialogueWordShare: number;
  turns: number;
  /** Action units attributed to this character. */
  actionUnits: number;
  actionWords: number;
  /** Attributed action units per dialogue line; null with no lines. */
  actionPerLine: number | null;
}

export interface SectionBalance {
  sectionId: string | null;
  units: number;
  words: number;
  dialogueUnits: number;
  dialogueWords: number;
  actionUnits: number;
  actionWords: number;
  narrationWords: number;
  dialogueWordShare: number;
  /** Dialogue words per action word; null with no action words. */
  dialoguePerActionWord: number | null;
}

export interface BeatActionBalance {
  totalUnits: number;
  totalWords: number;
  byClass: ExchangeClassTotal[];
  dialogueLines: number;
  dialogueWords: number;
  actionUnits: number;
  actionWords: number;
  narrationWords: number;
  dialogueWordShare: number;
  actionWordShare: number;
  /** Dialogue words per action word; null with no action words. */
  dialoguePerActionWord: number | null;
  /** Action units per dialogue line; null with no dialogue. */
  actionUnitsPerDialogueLine: number | null;
  dialogueLinesPerActionUnit: number | null;
  /** Consecutive same-speaker dialogue units collapse into a turn;
   *  any non-dialogue unit breaks it. Unattributed lines collapse
   *  together (same rule as sceneVoice dialogueTurns). */
  turnCount: number;
  averageTurnWords: number | null;
  longestTurn: {
    characterId: string | null; lines: number; words: number;
    startIndex: number;
  } | null;
  runs: ExchangeRun[];
  longestDialogueRun: ExchangeRun | null;
  longestNonDialogueRun: ExchangeRun | null;
  /** Dialogue runs at/over the extended-run threshold, as stretches
   *  to look at — not faults. */
  extendedDialogueRuns: ExchangeRun[];
  beatPlacement: Array<{
    placement: BeatPlacement; units: number; words: number;
  }>;
  /** Dialogue between action beats (segments split by action units;
   *  narration does not reset the count). Head/tail segments count. */
  betweenBeats: {
    segments: number;
    maxDialogueLines: number;
    meanDialogueLines: number;
    maxDialogueWords: number;
    meanDialogueWords: number;
  };
  byCharacter: CharacterBalance[];
  bySection: SectionBalance[];
  notes: DialogueDepthNote[];
}

export interface BeatActionOptions extends ExchangeKindOptions {
  /** Dialogue lines in a run at/over which it is listed as extended.
   *  Default 6. */
  extendedDialogueRunLines?: number;
}

export function beatActionBalance(
  units: readonly ExchangeUnit[], options: BeatActionOptions = {},
): BeatActionBalance {
  const extendedAt = clampInt(options.extendedDialogueRunLines, 6, 1, 1000);
  const classes = units.map((u) => classifyExchangeKind(u.kind, options));
  const words = units.map((u) => countExchangeWords(u.text));
  const totalWords = words.reduce((s, w) => s + w, 0);

  const byClass: ExchangeClassTotal[] = EXCHANGE_CLASSES.map((cls) => {
    let unitCount = 0;
    let wordCount = 0;
    classes.forEach((c, i) => {
      if (c === cls) { unitCount += 1; wordCount += words[i]; }
    });
    return {
      class: cls, units: unitCount, words: wordCount,
      unitShare: share(unitCount, units.length),
      wordShare: share(wordCount, totalWords),
    };
  });
  const totalOf = (cls: ExchangeClass) =>
    byClass.find((row) => row.class === cls) as ExchangeClassTotal;
  const dialogue = totalOf("dialogue");
  const action = totalOf("action");
  const narration = totalOf("narration");

  // Turns.
  interface Turn {
    characterId: string | null; lines: number; words: number;
    startIndex: number;
  }
  const turns: Turn[] = [];
  units.forEach((unit, i) => {
    if (classes[i] !== "dialogue") return;
    const last = turns[turns.length - 1];
    const continues = last !== undefined &&
      last.characterId === unit.characterId &&
      // The previous unit must be dialogue for the turn to continue;
      // any beat/narration between lines starts a fresh turn.
      classes[i - 1] === "dialogue";
    if (continues) {
      last.lines += 1;
      last.words += words[i];
    } else {
      turns.push({
        characterId: unit.characterId, lines: 1, words: words[i],
        startIndex: i,
      });
    }
  });
  const longestTurn = turns.length > 0
    ? [...turns].sort((a, b) =>
        b.words - a.words || b.lines - a.lines ||
        a.startIndex - b.startIndex)[0]
    : null;

  // Runs of one class.
  const runs: ExchangeRun[] = [];
  units.forEach((unit, i) => {
    const last = runs[runs.length - 1];
    if (last && last.class === classes[i]) {
      last.endIndex = i;
      last.unitCount += 1;
      last.wordCount += words[i];
      if (!last.characterIds.includes(unit.characterId)) {
        last.characterIds.push(unit.characterId);
      }
    } else {
      runs.push({
        class: classes[i], startIndex: i, endIndex: i, unitCount: 1,
        wordCount: words[i], characterIds: [unit.characterId],
      });
    }
  });
  const longestRunOf = (predicate: (run: ExchangeRun) => boolean) => {
    const candidates = runs.filter(predicate);
    if (candidates.length === 0) return null;
    return [...candidates].sort((a, b) =>
      b.unitCount - a.unitCount || b.wordCount - a.wordCount ||
      a.startIndex - b.startIndex)[0];
  };
  const longestDialogueRun = longestRunOf((r) => r.class === "dialogue");
  const longestNonDialogueRun = longestRunOf((r) => r.class !== "dialogue");
  const extendedDialogueRuns = runs.filter(
    (r) => r.class === "dialogue" && r.unitCount >= extendedAt);

  // Beat placement, by immediate neighbours.
  const firstDialogue = classes.indexOf("dialogue");
  const lastDialogue = classes.lastIndexOf("dialogue");
  const placementRows = new Map<BeatPlacement, { units: number; words: number }>(
    BEAT_PLACEMENTS.map((p) => [p, { units: 0, words: 0 }]),
  );
  units.forEach((_unit, i) => {
    if (classes[i] !== "action") return;
    let placement: BeatPlacement;
    if (firstDialogue === -1) placement = "standalone";
    else if (i < firstDialogue) placement = "opening";
    else if (i > lastDialogue) placement = "closing";
    else if (classes[i - 1] === "dialogue" && classes[i + 1] === "dialogue") {
      placement = units[i - 1].characterId === units[i + 1].characterId
        ? "within-turn" : "between-turns";
    } else placement = "beside-other";
    const row = placementRows.get(placement) as { units: number; words: number };
    row.units += 1;
    row.words += words[i];
  });

  // Dialogue segments between action beats.
  const segments: Array<{ lines: number; words: number }> = [
    { lines: 0, words: 0 },
  ];
  units.forEach((_, i) => {
    if (classes[i] === "action") {
      segments.push({ lines: 0, words: 0 });
    } else if (classes[i] === "dialogue") {
      const segment = segments[segments.length - 1];
      segment.lines += 1;
      segment.words += words[i];
    }
  });
  const betweenBeats = {
    segments: segments.length,
    maxDialogueLines: Math.max(...segments.map((s) => s.lines)),
    meanDialogueLines: round2(
      segments.reduce((s, x) => s + x.lines, 0) / segments.length),
    maxDialogueWords: Math.max(...segments.map((s) => s.words)),
    meanDialogueWords: round2(
      segments.reduce((s, x) => s + x.words, 0) / segments.length),
  };

  // Per character / per section.
  const characterRows = new Map<string, CharacterBalance>();
  const ensureCharacter = (unit: ExchangeUnit): CharacterBalance | null => {
    if (unit.characterId === null) return null;
    let row = characterRows.get(unit.characterId);
    if (!row) {
      row = {
        characterId: unit.characterId,
        characterName: unit.characterName, dialogueLines: 0,
        dialogueWords: 0, dialogueWordShare: 0, turns: 0,
        actionUnits: 0, actionWords: 0, actionPerLine: null,
      };
      characterRows.set(unit.characterId, row);
    }
    if (!row.characterName && unit.characterName) {
      row.characterName = unit.characterName;
    }
    return row;
  };
  units.forEach((unit, i) => {
    const row = ensureCharacter(unit);
    if (!row) return;
    if (classes[i] === "dialogue") {
      row.dialogueLines += 1;
      row.dialogueWords += words[i];
    } else if (classes[i] === "action") {
      row.actionUnits += 1;
      row.actionWords += words[i];
    }
  });
  for (const turn of turns) {
    if (turn.characterId === null) continue;
    const row = characterRows.get(turn.characterId);
    if (row) row.turns += 1;
  }
  const byCharacter = [...characterRows.values()]
    .map((row) => ({
      ...row,
      dialogueWordShare: share(row.dialogueWords, dialogue.words),
      actionPerLine: row.dialogueLines > 0
        ? round4(row.actionUnits / row.dialogueLines) : null,
    }))
    .sort((a, b) => b.dialogueWords - a.dialogueWords ||
      a.characterId.localeCompare(b.characterId));

  const sectionRows = new Map<string | null, SectionBalance>();
  units.forEach((unit, i) => {
    let row = sectionRows.get(unit.sectionId);
    if (!row) {
      row = {
        sectionId: unit.sectionId, units: 0, words: 0, dialogueUnits: 0,
        dialogueWords: 0, actionUnits: 0, actionWords: 0,
        narrationWords: 0, dialogueWordShare: 0,
        dialoguePerActionWord: null,
      };
      sectionRows.set(unit.sectionId, row);
    }
    row.units += 1;
    row.words += words[i];
    if (classes[i] === "dialogue") {
      row.dialogueUnits += 1;
      row.dialogueWords += words[i];
    } else if (classes[i] === "action") {
      row.actionUnits += 1;
      row.actionWords += words[i];
    } else if (classes[i] === "narration") {
      row.narrationWords += words[i];
    }
  });
  const bySection = [...sectionRows.values()].map((row) => ({
    ...row,
    dialogueWordShare: share(row.dialogueWords, row.words),
    dialoguePerActionWord: row.actionWords > 0
      ? round4(row.dialogueWords / row.actionWords) : null,
  }));

  const notes: DialogueDepthNote[] = [];
  if (units.length > 0 && dialogue.units === 0) {
    notes.push({
      code: "balance-no-dialogue", severity: "info", refId: null,
      message: "The supplied units contain no dialogue; balance describes action/narration only.",
    });
  }
  if (dialogue.units > 0 && action.units === 0) {
    notes.push({
      code: "balance-no-action-beats", severity: "info", refId: null,
      message: "Dialogue runs with no action beats in the supplied units; narration, if any, is counted separately.",
    });
  }
  for (const run of extendedDialogueRuns) {
    notes.push({
      code: "balance-extended-dialogue-run", severity: "info", refId: null,
      message: `${run.unitCount} dialogue lines (${run.wordCount} words) run unbroken from unit ${run.startIndex} to ${run.endIndex} with no beat or narration between.`,
    });
  }

  return {
    totalUnits: units.length,
    totalWords,
    byClass,
    dialogueLines: dialogue.units,
    dialogueWords: dialogue.words,
    actionUnits: action.units,
    actionWords: action.words,
    narrationWords: narration.words,
    dialogueWordShare: share(dialogue.words, totalWords),
    actionWordShare: share(action.words, totalWords),
    dialoguePerActionWord: action.words > 0
      ? round4(dialogue.words / action.words) : null,
    actionUnitsPerDialogueLine: dialogue.units > 0
      ? round4(action.units / dialogue.units) : null,
    dialogueLinesPerActionUnit: action.units > 0
      ? round4(dialogue.units / action.units) : null,
    turnCount: turns.length,
    averageTurnWords: turns.length > 0
      ? round2(dialogue.words / turns.length) : null,
    longestTurn,
    runs,
    longestDialogueRun,
    longestNonDialogueRun,
    extendedDialogueRuns,
    beatPlacement: BEAT_PLACEMENTS.map((placement) => ({
      placement,
      ...(placementRows.get(placement) as { units: number; words: number }),
    })),
    betweenBeats,
    byCharacter,
    bySection,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Combined report                                                     */
/* ------------------------------------------------------------------ */

export interface DialogueDepthInput {
  units: readonly ExchangeUnit[];
  tags?: readonly SubtextTag[];
  options?: SubtextOptions & BeatActionOptions;
}

export interface DialogueDepthReport {
  headline: {
    totalUnits: number;
    dialogueLines: number;
    dialogueWords: number;
    actionUnits: number;
    dialogueWordShare: number;
    dialoguePerActionWord: number | null;
    longestDialogueRunLines: number;
    extendedDialogueRuns: number;
    markerCount: number;
    linesWithAnyMarker: number;
    statedFeelingLines: number;
    indirectOnlyLines: number;
    taggedDialogueLines: number | null;
  };
  balance: BeatActionBalance;
  subtext: SubtextReport;
  tagCoverage: SubtextTagCoverage | null;
  notes: DialogueDepthNote[];
}

export function buildDialogueDepthReport(
  input: DialogueDepthInput,
): DialogueDepthReport {
  const options = input.options ?? {};
  const balance = beatActionBalance(input.units, options);
  const subtext = subtextMarkers(input.units, options);
  const tagCoverage = input.tags
    ? subtextTagCoverage(input.tags, input.units, {
        ...options, markerReport: subtext,
      })
    : null;
  return {
    headline: {
      totalUnits: balance.totalUnits,
      dialogueLines: balance.dialogueLines,
      dialogueWords: balance.dialogueWords,
      actionUnits: balance.actionUnits,
      dialogueWordShare: balance.dialogueWordShare,
      dialoguePerActionWord: balance.dialoguePerActionWord,
      longestDialogueRunLines: balance.longestDialogueRun?.unitCount ?? 0,
      extendedDialogueRuns: balance.extendedDialogueRuns.length,
      markerCount: subtext.markerCount,
      linesWithAnyMarker: subtext.linesWithAnyMarker,
      statedFeelingLines: subtext.statedFeelingLines,
      indirectOnlyLines: subtext.indirectOnlyLines,
      taggedDialogueLines: tagCoverage?.taggedDialogueLines ?? null,
    },
    balance,
    subtext,
    tagCoverage,
    notes: [
      ...balance.notes, ...subtext.notes, ...(tagCoverage?.notes ?? []),
    ],
  };
}
