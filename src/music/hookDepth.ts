// VersoPad hook reading (wave 17, lane 6).
//
// Descriptive reading of a hook the writer has stated, occurrence by
// occurrence: the wording and how it returns or varies, a stated
// title phrase inside that wording, the notes and onsets where those
// are written down, where each occurrence sits in the song where a
// position was stated, call-and-response roles and voices as labeled,
// and which named return shapes the occurrences trace exactly, all
// of them, with none declared the hook's identity.
//
// This is the musical companion to engine/rapDepth.ts, which tracks
// labeled hook/chorus/refrain blocks inside a lyric. Here the caller
// states the occurrences themselves — wording, notes, rhythm,
// placement — and this module compares the channels against each
// other: wording kept over a new melody, a melody transposed under
// the same words, a rhythm held while the words change. Section
// order as a whole belongs to music/structureDepth.ts; a melody on
// its own belongs to music/melodyDepth.ts.
//
// Nothing here ranks a hook. Repetition counts say how often words,
// notes, and onsets return; they say nothing about whether a hook is
// memorable, which is melody, delivery, production, and listening. A
// hook stated once, a hook with no title phrase in it, and a hook
// that varies at every return are all ordinary shapes with traditions
// behind them. There is no target length, no required return count,
// and no verdict on where the first occurrence falls.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, music/melodyDepth.ts, music/rhythmDepth.ts,
// and music/structureDepth.ts):
//   - Only stated occurrences are read as hook. Nothing is promoted
//     to a hook by repetition alone; parseHookDocument takes only
//     sections the writer labeled hook, chorus, or refrain, and
//     keeps those three labels distinct as written.
//   - The first stated occurrence is the comparison reference for
//     returns. That is an ordering fact, not a claim that it is the
//     original or the canonical form.
//   - Wording identity is read at two depths and both are reported:
//     exact text (case and punctuation as written) and normalized
//     words (case, punctuation, and spacing set aside). A return can
//     match at one depth and vary at the other.
//   - Notes are read as spelled where spelling was given, so Eb4 and
//     D#4 are the same pitch with different spellings and are named
//     that way. MIDI input carries no spelling; its names are labeled
//     assumed. A note name without an octave states a pitch class,
//     not a pitch, and is listed unread rather than placed in a
//     guessed octave.
//   - Positions, lengths, onsets, and intensity are read only where
//     stated. A total that would need an unstated length is null,
//     with the known part reported separately; no default hook
//     length, tempo, or song length is assumed. Shares are labeled
//     with what they are shares of.
//   - startBar is a 1-based bar number as written in a score (bar 1
//     opens the song); startBeat and startSeconds are elapsed from
//     the song's start. The two conventions are named wherever a
//     share is derived from them.
//   - Repeat counts state total plays ("x2" is the hook played
//     twice). Written counts are the reading's subject; expanded
//     counts are reported beside them and the expansion itself is
//     available from expandHookRepeats, never silently substituted.
//   - Named shapes are exact matches under the stated operational
//     definitions. A match says the occurrences have that shape; it
//     does not say the song belongs to a genre or a tradition, and
//     every match is listed.

import { parseNote, pitchClassName } from "../engine/music";
import { classifySectionLabel } from "./structureDepth";

/** Occurrences read in one reading; more are counted, not read. */
export const MAX_HOOK_OCCURRENCES = 512;
/** Words read from one occurrence; more are counted, not read. */
export const MAX_HOOK_WORDS_PER_OCCURRENCE = 512;
/** Notes read from one occurrence; more are counted, not read. */
export const MAX_HOOK_NOTES_PER_OCCURRENCE = 256;
/** Onsets read from one occurrence; more are counted, not read. */
export const MAX_HOOK_ONSETS_PER_OCCURRENCE = 512;
/** Words read from a stated title phrase; more are set aside. */
export const MAX_TITLE_WORDS = 64;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_HOOK_PHRASES_LISTED = 64;
/** Repeated words listed in one reading; the count stays exact. */
export const MAX_HOOK_WORDS_LISTED = 128;
/** Title hits listed in one reading; the count stays exact. */
export const MAX_TITLE_HITS_LISTED = 128;
/** Occurrences an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_HOOK_OCCURRENCES = 8192;
/**
 * Word budget for repeated-phrase counting. Past it, phrases are
 * counted over the words read so far and the reading says so.
 */
export const MAX_PHRASE_WORDS_READ = 120_000;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

/**
 * Normalized words of a text: letter/number runs with internal
 * apostrophes kept, lowercased, curly apostrophes straightened.
 * Punctuation and spacing are set aside; the text itself is kept
 * verbatim elsewhere, so nothing is lost by normalizing here.
 */
export function normalizeHookWords(text: string): string[] {
  return [...text.matchAll(WORD_PATTERN)].map((m) =>
    m[0].toLowerCase().replace(/’/g, "'"),
  );
}

/** Non-blank lines of a text, trimmed, in order. */
export function hookLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function exactTextKey(text: string): string {
  return hookLinesOf(text).join("\n");
}

function normalizedTextKey(words: readonly string[]): string {
  return words.join(" ");
}

/**
 * Word-level edit distance: substitutions, insertions, and deletions
 * of whole words. Returns null when the two wordings are long enough
 * that the quadratic table would be wasteful; the shared-word counts
 * beside it still describe the overlap.
 */
export function wordEditDistance(
  first: readonly string[],
  second: readonly string[],
): number | null {
  if (first.length * second.length > 65_536) return null;
  let previous = Array.from({ length: second.length + 1 }, (_, j) => j);
  for (let i = 1; i <= first.length; i++) {
    const current = [i];
    for (let j = 1; j <= second.length; j++) {
      current.push(
        Math.min(
          previous[j] + 1,
          current[j - 1] + 1,
          previous[j - 1] + (first[i - 1] === second[j - 1] ? 0 : 1),
        ),
      );
    }
    previous = current;
  }
  return previous[second.length];
}

/** Words two wordings share from the opening, in order. */
export function commonOpeningWords(
  first: readonly string[],
  second: readonly string[],
): number {
  let count = 0;
  while (
    count < first.length &&
    count < second.length &&
    first[count] === second[count]
  ) {
    count += 1;
  }
  return count;
}

/** Words two wordings share from the closing, in order. */
export function commonClosingWords(
  first: readonly string[],
  second: readonly string[],
): number {
  let count = 0;
  while (
    count < first.length &&
    count < second.length &&
    first[first.length - 1 - count] === second[second.length - 1 - count]
  ) {
    count += 1;
  }
  return count;
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface HookNoteObject {
  /** Note name with octave, e.g. "Eb4". Spelling is read as written. */
  name?: string;
  /** MIDI number 0–127. Spelling is assumed and labeled as such. */
  midi?: number;
  /** True for a rest; name/midi are then ignored. */
  rest?: boolean;
  /** Stated duration in beats; absent means unstated, never assumed. */
  durationBeats?: number;
  /** Stated onset in beats from the occurrence's start. */
  startBeat?: number;
  /** Lyric syllable carried by this note, kept verbatim. */
  lyric?: string;
}

/**
 * One hook note: a name with octave ("C4", "Eb4"), a MIDI number, a
 * rest token ("R", "rest", "-"), or an object. A string may carry a
 * duration after a colon: "C4:2" is C4 held two beats.
 */
export type HookNoteInput = string | number | HookNoteObject;

export interface HookOccurrenceObject {
  /** Hook wording as written; may span lines. */
  text?: string;
  /** Section label as written, e.g. "Hook", "Final Chorus". */
  label?: string;
  /** Stated role, e.g. "call", "response", "lead", "group". */
  role?: string;
  /** Voice or singer label as assigned, kept verbatim. */
  voice?: string;
  /** 1-based bar number where the occurrence starts, as written. */
  startBar?: number;
  /** Beats elapsed from the song's start to this occurrence. */
  startBeat?: number;
  /** Seconds elapsed from the song's start to this occurrence. */
  startSeconds?: number;
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
  /** Stated intensity, on the writer's own scale. */
  intensity?: number;
  /** Notes as written, in order. */
  notes?: readonly HookNoteInput[];
  /** Onsets in beats from the occurrence's start, as stated. */
  onsetsBeats?: readonly number[];
}

/**
 * One stated hook occurrence: its wording as a string, or an object
 * carrying any of the channels. A bare number states no hook and is
 * listed unread.
 */
export type HookInput = string | number | HookOccurrenceObject;

export interface HookOptions {
  /** Title phrase counted inside the hook wording, as written. */
  title?: string;
  /** Tempo in beats per minute, for deriving seconds. */
  bpm?: number;
  /** Beats in one bar, for deriving seconds from bars. */
  beatsPerBar?: number;
  /** Time signature text, e.g. "4/4"; its numerator is beatsPerBar. */
  timeSignature?: string;
  /** Stated song length in bars, for placement shares. */
  songBars?: number;
  /** Stated song length in beats, for placement shares. */
  songBeats?: number;
  /** Stated song length in seconds, for placement shares. */
  songDurationSeconds?: number;
  /**
   * Phrase lengths in words to look for repeats of. Default
   * [2, 3, 4]; values outside 2–8 are set aside and named.
   */
  phraseWordLengths?: readonly number[];
  /** Spelling assumed for MIDI input. Default "sharp". */
  prefer?: "sharp" | "flat";
}

/**
 * Parse hook text into occurrences: blank-line-separated blocks are
 * occurrences, each keeping its lines. One block is one occurrence,
 * however many lines it carries.
 */
export function parseHookText(text: string): HookOccurrenceObject[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block !== "")
    .map((block) => ({ text: block }));
}

const HOOK_DOCUMENT_KINDS: ReadonlySet<string> = new Set([
  "hook", "chorus", "refrain",
]);

/**
 * Read hook occurrences out of a lyric document: sections headed by
 * a label the writer wrote as hook, chorus, or refrain — "[Hook]",
 * "# Chorus", "**Refrain**", a known label with a colon ("Hook 2:"),
 * or a bare known label in capitals ("CHORUS") — become occurrences
 * with the label kept verbatim and the non-blank lines under each as
 * the wording. Sections under any other label are not read as hook,
 * and text before the first header is not read either; an unlabeled
 * refrain is never promoted by guesswork.
 */
export function parseHookDocument(text: string): HookOccurrenceObject[] {
  const occurrences: HookOccurrenceObject[] = [];
  let current: { label: string; lines: string[] } | null = null;
  const flush = () => {
    if (current !== null && HOOK_DOCUMENT_KINDS.has(
      classifySectionLabel(current.label).kind,
    )) {
      occurrences.push({
        label: current.label,
        text: current.lines.join("\n"),
      });
    }
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const header = documentHeader(line);
    if (header !== null) {
      flush();
      current = { label: header, lines: [] };
      continue;
    }
    if (line === "" || current === null) continue;
    current.lines.push(line);
  }
  flush();
  return occurrences;
}

function documentHeader(line: string): string | null {
  const bracket = line.match(/^\[([^\]]+)\]$/);
  if (bracket) return bracket[1].trim();
  const hash = line.match(/^#{1,6}\s+(.+)$/);
  if (hash) return hash[1].trim();
  const bold = line.match(/^\*\*(.+?)\*\*:?$/);
  if (bold) return bold[1].trim();
  const colon = line.match(/^([A-Za-z][A-Za-z' -]*\d*):$/);
  if (colon && classifySectionLabel(colon[1]).kind !== "custom") {
    return colon[1].trim();
  }
  if (
    line.length <= 40 &&
    line === line.toUpperCase() &&
    /[A-Z]/.test(line) &&
    classifySectionLabel(line).kind !== "custom"
  ) {
    return line;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Normalized occurrences                                              */
/* ------------------------------------------------------------------ */

export interface HookNote {
  /** Name as written, or assumed from MIDI; null for a rest. */
  name: string | null;
  midi: number | null;
  pitchClass: number | null;
  rest: boolean;
  /** True when the name was assumed from a MIDI number. */
  spellingAssumed: boolean;
  durationBeats: number | null;
  startBeat: number | null;
  lyric: string | null;
}

export interface UnreadHookNote {
  given: string;
  reason: string;
}

export interface HookOccurrence {
  /** Position in the input, counting unread input too. */
  index: number;
  label: string | null;
  /** Role verbatim as written; roleKey is its identity. */
  role: string | null;
  roleKey: string | null;
  voice: string | null;
  voiceKey: string | null;
  /** Wording verbatim as written; empty when none was stated. */
  text: string;
  lines: string[];
  /** Normalized words read, capped per occurrence. */
  words: string[];
  /** Words the wording carries before the cap. */
  statedWordCount: number;
  wordsTruncated: boolean;
  startBar: number | null;
  startBeat: number | null;
  startSeconds: number | null;
  bars: number | null;
  beats: number | null;
  durationSeconds: number | null;
  /** Total plays as written; 1 when no repeat was stated. */
  repeatCount: number;
  intensity: number | null;
  notes: HookNote[];
  unreadNotes: UnreadHookNote[];
  /** Notes stated before the cap. */
  statedNoteCount: number;
  notesTruncated: boolean;
  /** Onsets as stated, in stated order. */
  onsetsBeats: number[];
  statedOnsetCount: number;
  onsetsTruncated: boolean;
  /** Channels this occurrence states anything in. */
  channels: { wording: boolean; notes: boolean; rhythm: boolean };
}

export interface UnreadHookInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  occurrences: HookOccurrence[];
  unread: UnreadHookInput[];
  assumptions: string[];
  truncated: boolean;
  requestedOccurrences: number;
}

function identityKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

const REST_TOKENS: ReadonlySet<string> = new Set([
  "r", "rest", "-", "_", "𝄽", "𝄾",
]);

export interface HookNoteParse {
  note: HookNote | null;
  reason: string | null;
}

/**
 * Read one hook note. A name without an octave and a MIDI number
 * outside 0–127 are listed unread with the reason; a rest is a note
 * event with no pitch.
 */
export function parseHookNote(
  input: HookNoteInput,
  prefer: "sharp" | "flat" = "sharp",
): HookNoteParse {
  let object: HookNoteObject;
  if (typeof input === "string") {
    const token = input.trim();
    const timed = token.match(/^(.+?):(\d+(?:\.\d+)?)$/);
    const head = timed ? timed[1].trim() : token;
    const duration = timed ? Number(timed[2]) : undefined;
    if (REST_TOKENS.has(head.toLowerCase())) {
      object = { rest: true, durationBeats: duration };
    } else {
      object = { name: head, durationBeats: duration };
    }
  } else if (typeof input === "number") {
    object = { midi: input };
  } else {
    object = input;
  }
  const durationBeats =
    object.durationBeats !== undefined &&
    Number.isFinite(object.durationBeats) &&
    object.durationBeats > 0
      ? object.durationBeats
      : null;
  const startBeat =
    object.startBeat !== undefined &&
    Number.isFinite(object.startBeat) &&
    object.startBeat >= 0
      ? object.startBeat
      : null;
  const lyric = object.lyric?.trim() ? object.lyric.trim() : null;
  const base = { durationBeats, startBeat, lyric };
  if (object.rest === true) {
    return {
      note: {
        name: null, midi: null, pitchClass: null, rest: true,
        spellingAssumed: false, ...base,
      },
      reason: null,
    };
  }
  if (object.midi !== undefined) {
    if (
      !Number.isInteger(object.midi) ||
      object.midi < 0 ||
      object.midi > 127
    ) {
      return {
        note: null,
        reason: "a MIDI note states a whole number from 0 to 127",
      };
    }
    const pitchClass = ((object.midi % 12) + 12) % 12;
    return {
      note: {
        name: `${pitchClassName(pitchClass, prefer)}${Math.floor(object.midi / 12) - 1}`,
        midi: object.midi,
        pitchClass,
        rest: false,
        spellingAssumed: true,
        ...base,
      },
      reason: null,
    };
  }
  if (object.name !== undefined && object.name.trim() !== "") {
    const parsed = parseNote(object.name.trim());
    if (parsed === null) {
      return {
        note: null,
        reason: `"${object.name.trim()}" was not read as a note name`,
      };
    }
    if (parsed.midi === null) {
      return {
        note: null,
        reason:
          `"${object.name.trim()}" states a pitch class without an ` +
          "octave, so no pitch was placed for it",
      };
    }
    return {
      note: {
        name: parsed.name,
        midi: parsed.midi,
        pitchClass: parsed.pitchClass,
        rest: false,
        spellingAssumed: false,
        ...base,
      },
      reason: null,
    };
  }
  return { note: null, reason: "no note name, MIDI number, or rest was stated" };
}

function renderGiven(input: HookInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  return input.label ?? input.text ?? "(empty object)";
}

function normalize(
  input: readonly HookInput[] | string,
  prefer: "sharp" | "flat",
): Normalized {
  const given: readonly HookInput[] =
    typeof input === "string" ? parseHookText(input) : input;
  const requestedOccurrences = given.length;
  const truncated = requestedOccurrences > MAX_HOOK_OCCURRENCES;
  const read = truncated ? given.slice(0, MAX_HOOK_OCCURRENCES) : given;
  const occurrences: HookOccurrence[] = [];
  const unread: UnreadHookInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_HOOK_OCCURRENCES} occurrences was counted, ` +
        "not read; the reading is capped there.",
    );
  }
  const unusable = new Map<string, number>();
  const noteUnusable = (field: string) => {
    unusable.set(field, (unusable.get(field) ?? 0) + 1);
  };
  const positive = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    noteUnusable(field);
    return null;
  };
  const elapsed = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0) return value;
    noteUnusable(field);
    return null;
  };

  read.forEach((entry, index) => {
    let object: HookOccurrenceObject;
    if (typeof entry === "string") {
      if (entry.trim() === "") {
        unread.push({
          index, given: entry,
          reason: "an empty wording states no hook occurrence",
        });
        return;
      }
      object = { text: entry };
    } else if (typeof entry === "number") {
      unread.push({
        index, given: String(entry),
        reason: "a bare number states no hook occurrence",
      });
      return;
    } else {
      object = entry;
    }
    const text = (object.text ?? "").trim();
    const statedNotes = object.notes ?? [];
    const statedOnsets = object.onsetsBeats ?? [];
    if (text === "" && statedNotes.length === 0 && statedOnsets.length === 0) {
      unread.push({
        index, given: renderGiven(entry),
        reason:
          "no wording, notes, or onsets were stated for this occurrence",
      });
      return;
    }
    const allWords = normalizeHookWords(text);
    const words = allWords.slice(0, MAX_HOOK_WORDS_PER_OCCURRENCE);
    const notes: HookNote[] = [];
    const unreadNotes: UnreadHookNote[] = [];
    for (const noteInput of statedNotes.slice(
      0, MAX_HOOK_NOTES_PER_OCCURRENCE,
    )) {
      const parsed = parseHookNote(noteInput, prefer);
      if (parsed.note !== null) notes.push(parsed.note);
      else {
        unreadNotes.push({
          given: typeof noteInput === "object"
            ? (noteInput.name ?? String(noteInput.midi ?? "(empty object)"))
            : String(noteInput),
          reason: parsed.reason ?? "the note was not read",
        });
      }
    }
    const onsetsBeats: number[] = [];
    for (const onset of statedOnsets.slice(
      0, MAX_HOOK_ONSETS_PER_OCCURRENCE,
    )) {
      if (Number.isFinite(onset) && onset >= 0) onsetsBeats.push(onset);
      else noteUnusable("onsetsBeats");
    }
    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_HOOK_OCCURRENCES
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }
    let startBar: number | null = null;
    if (object.startBar !== undefined) {
      if (Number.isFinite(object.startBar) && object.startBar >= 1) {
        startBar = object.startBar;
      } else {
        noteUnusable("startBar (bar numbers here start at 1)");
      }
    }
    let intensity: number | null = null;
    if (object.intensity !== undefined) {
      if (Number.isFinite(object.intensity)) intensity = object.intensity;
      else noteUnusable("intensity");
    }
    const label = object.label?.trim() ? object.label.trim() : null;
    const role = object.role?.trim() ? object.role.trim() : null;
    const voice = object.voice?.trim() ? object.voice.trim() : null;
    occurrences.push({
      index,
      label,
      role,
      roleKey: role === null ? null : identityKey(role),
      voice,
      voiceKey: voice === null ? null : identityKey(voice),
      text,
      lines: hookLinesOf(text),
      words,
      statedWordCount: allWords.length,
      wordsTruncated: allWords.length > words.length,
      startBar,
      startBeat: elapsed(object.startBeat, "startBeat"),
      startSeconds: elapsed(object.startSeconds, "startSeconds"),
      bars: positive(object.bars, "bars"),
      beats: positive(object.beats, "beats"),
      durationSeconds: positive(object.durationSeconds, "durationSeconds"),
      repeatCount,
      intensity,
      notes,
      unreadNotes,
      statedNoteCount: statedNotes.length,
      notesTruncated: statedNotes.length > MAX_HOOK_NOTES_PER_OCCURRENCE,
      onsetsBeats,
      statedOnsetCount: statedOnsets.length,
      onsetsTruncated:
        statedOnsets.length > MAX_HOOK_ONSETS_PER_OCCURRENCE,
      channels: {
        wording: words.length > 0,
        notes: notes.some((n) => !n.rest),
        rhythm:
          onsetsBeats.length > 0 ||
          notes.some((n) => n.startBeat !== null || n.durationBeats !== null),
      },
    });
  });

  for (const [field, count] of unusable) {
    assumptions.push(
      `${count} stated ${field} value${count === 1 ? " was" : "s were"} ` +
        "not usable as stated and read as unstated.",
    );
  }
  const cappedWords = occurrences.filter((o) => o.wordsTruncated).length;
  if (cappedWords > 0) {
    assumptions.push(
      `${cappedWords} occurrence${cappedWords === 1 ? "" : "s"} carried ` +
        `more than ${MAX_HOOK_WORDS_PER_OCCURRENCE} words; wording ` +
        "counts read the first words and say so per occurrence.",
    );
  }
  return { occurrences, unread, assumptions, truncated, requestedOccurrences };
}

/* ------------------------------------------------------------------ */
/* Small statistics                                                    */
/* ------------------------------------------------------------------ */

export interface HookStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  /** Population standard deviation of the stated values. */
  stdev: number | null;
}

function statsOf(values: readonly number[]): HookStats {
  if (values.length === 0) {
    return {
      count: 0, mean: null, median: null, min: null, max: null,
      stdev: null,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return {
    count: values.length,
    mean: round4(mean),
    median: round4(median),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    stdev: round4(Math.sqrt(variance)),
  };
}

/* ------------------------------------------------------------------ */
/* Wording: words, phrases, title                                      */
/* ------------------------------------------------------------------ */

export interface HookWordUse {
  word: string;
  count: number;
  /** Occurrences carrying the word, in order. */
  occurrenceIndices: number[];
  firstOccurrence: number;
}

export interface HookPhraseUse {
  /** Normalized phrase, words joined with spaces. */
  phrase: string;
  wordLength: number;
  /** Overlapping occurrences counted, within occurrences only. */
  count: number;
  occurrenceIndices: number[];
  firstPosition: { occurrenceIndex: number; wordIndex: number };
}

export interface WordingReading {
  /** Words across written occurrences, as read. */
  totalWords: number;
  /** Words counting stated repeats as played. */
  expandedWords: number;
  totalLines: number;
  distinctWords: number;
  /** Words stated exactly once across the reading. */
  singleUseWords: number;
  /** Distinct normalized wordings among occurrences stating words. */
  distinctWordings: number;
  wordsPerOccurrence: HookStats;
  wordsPerLine: HookStats;
  linesPerOccurrence: HookStats;
  /** Words stated at least twice, by count then first occurrence. */
  repeatedWords: HookWordUse[];
  repeatedWordCount: number;
  repeatedWordsTruncated: boolean;
  /** Phrases stated at least twice, by count, length, then position. */
  repeatedPhrases: HookPhraseUse[];
  repeatedPhraseCount: number;
  repeatedPhrasesTruncated: boolean;
  /** True when the phrase word budget cut counting short. */
  phraseCountingTruncated: boolean;
  searchedPhraseLengths: number[];
  /** Opening line identity where every occurrence states one. */
  openingLine: { text: string; sameAcrossOccurrences: boolean } | null;
  closingLine: { text: string; sameAcrossOccurrences: boolean } | null;
  /** Occurrences whose wording repeats a line inside itself. */
  occurrencesRepeatingALine: number[];
}

function buildWording(
  occurrences: readonly HookOccurrence[],
  requestedLengths: readonly number[],
): WordingReading {
  const searchedPhraseLengths = [
    ...new Set(
      requestedLengths.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  const wordUses = new Map<string, HookWordUse>();
  occurrences.forEach((occurrence, occurrenceIndex) => {
    for (const word of occurrence.words) {
      const use = wordUses.get(word) ?? {
        word, count: 0, occurrenceIndices: [], firstOccurrence: occurrenceIndex,
      };
      use.count += 1;
      if (use.occurrenceIndices[use.occurrenceIndices.length - 1] !== occurrenceIndex) {
        use.occurrenceIndices.push(occurrenceIndex);
      }
      wordUses.set(word, use);
    }
  });
  const repeatedWords = [...wordUses.values()]
    .filter((use) => use.count >= 2)
    .sort((a, b) => b.count - a.count || a.firstOccurrence - b.firstOccurrence);

  const phraseUses = new Map<string, HookPhraseUse>();
  let wordsRead = 0;
  let phraseCountingTruncated = false;
  outer: for (
    let occurrenceIndex = 0;
    occurrenceIndex < occurrences.length;
    occurrenceIndex++
  ) {
    const words = occurrences[occurrenceIndex].words;
    for (const length of searchedPhraseLengths) {
      for (let start = 0; start + length <= words.length; start++) {
        if (wordsRead >= MAX_PHRASE_WORDS_READ) {
          phraseCountingTruncated = true;
          break outer;
        }
        wordsRead += 1;
        const phrase = words.slice(start, start + length).join(" ");
        const use = phraseUses.get(phrase) ?? {
          phrase,
          wordLength: length,
          count: 0,
          occurrenceIndices: [],
          firstPosition: { occurrenceIndex, wordIndex: start },
        };
        use.count += 1;
        if (
          use.occurrenceIndices[use.occurrenceIndices.length - 1] !==
          occurrenceIndex
        ) {
          use.occurrenceIndices.push(occurrenceIndex);
        }
        phraseUses.set(phrase, use);
      }
    }
  }
  const repeatedPhrases = [...phraseUses.values()]
    .filter((use) => use.count >= 2)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.wordLength - a.wordLength ||
        a.firstPosition.occurrenceIndex - b.firstPosition.occurrenceIndex ||
        a.firstPosition.wordIndex - b.firstPosition.wordIndex,
    );

  const withLines = occurrences.filter((o) => o.lines.length > 0);
  const lineIdentity = (pick: (o: HookOccurrence) => string) => {
    if (withLines.length === 0) return null;
    const first = pick(withLines[0]);
    const firstKey = normalizedTextKey(normalizeHookWords(first));
    return {
      text: first,
      sameAcrossOccurrences:
        withLines.length === occurrences.length &&
        withLines.every(
          (o) => normalizedTextKey(normalizeHookWords(pick(o))) === firstKey,
        ),
    };
  };
  return {
    totalWords: occurrences.reduce((sum, o) => sum + o.words.length, 0),
    expandedWords: occurrences.reduce(
      (sum, o) => sum + o.words.length * o.repeatCount, 0,
    ),
    totalLines: occurrences.reduce((sum, o) => sum + o.lines.length, 0),
    distinctWords: wordUses.size,
    singleUseWords: [...wordUses.values()].filter((u) => u.count === 1).length,
    distinctWordings: new Set(
      occurrences
        .filter((o) => o.words.length > 0)
        .map((o) => normalizedTextKey(o.words)),
    ).size,
    wordsPerOccurrence: statsOf(occurrences.map((o) => o.words.length)),
    wordsPerLine: statsOf(
      occurrences.flatMap((o) =>
        o.lines.map((line) => normalizeHookWords(line).length),
      ),
    ),
    linesPerOccurrence: statsOf(occurrences.map((o) => o.lines.length)),
    repeatedWords: repeatedWords.slice(0, MAX_HOOK_WORDS_LISTED),
    repeatedWordCount: repeatedWords.length,
    repeatedWordsTruncated: repeatedWords.length > MAX_HOOK_WORDS_LISTED,
    repeatedPhrases: repeatedPhrases.slice(0, MAX_HOOK_PHRASES_LISTED),
    repeatedPhraseCount: repeatedPhrases.length,
    repeatedPhrasesTruncated:
      repeatedPhrases.length > MAX_HOOK_PHRASES_LISTED,
    phraseCountingTruncated,
    searchedPhraseLengths,
    openingLine: lineIdentity((o) => o.lines[0]),
    closingLine: lineIdentity((o) => o.lines[o.lines.length - 1]),
    occurrencesRepeatingALine: occurrences.flatMap((o, i) => {
      const keys = o.lines.map((line) =>
        normalizedTextKey(normalizeHookWords(line)),
      );
      return new Set(keys).size < keys.length ? [i] : [];
    }),
  };
}

export interface TitleHit {
  occurrenceIndex: number;
  /** Word position inside the occurrence's normalized words. */
  wordIndex: number;
}

export interface TitleReading {
  /** Title as written; null when none was stated. */
  stated: string | null;
  /** Normalized title words read. */
  words: string[];
  /** Overlapping hits across written occurrences. */
  hitCount: number;
  /** Hits counting stated repeats as played. */
  expandedHitCount: number;
  occurrencesWithTitle: number[];
  /** Share of occurrences carrying the title at least once. */
  shareOfOccurrences: number | null;
  firstHit: TitleHit | null;
  hits: TitleHit[];
  hitsTruncated: boolean;
}

function buildTitle(
  occurrences: readonly HookOccurrence[],
  title: string | undefined,
  assumptions: string[],
): TitleReading {
  if (title === undefined || title.trim() === "") {
    return {
      stated: null, words: [], hitCount: 0, expandedHitCount: 0,
      occurrencesWithTitle: [], shareOfOccurrences: null, firstHit: null,
      hits: [], hitsTruncated: false,
    };
  }
  const allWords = normalizeHookWords(title);
  const words = allWords.slice(0, MAX_TITLE_WORDS);
  if (allWords.length > words.length) {
    assumptions.push(
      `The title phrase carried more than ${MAX_TITLE_WORDS} words; ` +
        "its first words were read as the title.",
    );
  }
  if (words.length === 0) {
    assumptions.push(
      "The stated title carried no words to look for in the hook wording.",
    );
  }
  const hits: TitleHit[] = [];
  let hitCount = 0;
  let expandedHitCount = 0;
  const occurrencesWithTitle: number[] = [];
  occurrences.forEach((occurrence, occurrenceIndex) => {
    let here = 0;
    for (
      let start = 0;
      words.length > 0 && start + words.length <= occurrence.words.length;
      start++
    ) {
      if (words.every((word, j) => occurrence.words[start + j] === word)) {
        here += 1;
        if (hits.length < MAX_TITLE_HITS_LISTED) {
          hits.push({ occurrenceIndex, wordIndex: start });
        }
      }
    }
    if (here > 0) occurrencesWithTitle.push(occurrenceIndex);
    hitCount += here;
    expandedHitCount += here * occurrence.repeatCount;
  });
  return {
    stated: title.trim(),
    words,
    hitCount,
    expandedHitCount,
    occurrencesWithTitle,
    shareOfOccurrences:
      occurrences.length === 0
        ? null
        : round4(occurrencesWithTitle.length / occurrences.length),
    firstHit: hits[0] ?? null,
    hits,
    hitsTruncated: hitCount > hits.length,
  };
}

/* ------------------------------------------------------------------ */
/* Returns: each occurrence against the first stated one               */
/* ------------------------------------------------------------------ */

export type WordingRelation =
  | "reference" | "unstated" | "exact" | "normalized-exact"
  | "variant" | "different-wording";

export type MelodyRelation =
  | "reference" | "unstated" | "exact" | "same-pitches"
  | "transposed" | "contour-same" | "different";

export type RhythmRelation =
  | "reference" | "unstated" | "exact" | "shifted" | "different";

export interface HookReturn {
  occurrenceIndex: number;
  wording: {
    relation: WordingRelation;
    /** Words shared as a multiset, over the longer wording. */
    sharedWordShare: number | null;
    wordEditDistance: number | null;
    /** Words this occurrence adds against the reference, in order. */
    addedWords: string[];
    /** Words the reference carries that this one sets aside. */
    setAsideWords: string[];
    commonOpeningWords: number;
    commonClosingWords: number;
  };
  melody: {
    relation: MelodyRelation;
    /** Semitones every pitched note moved, where one move fits all. */
    transpositionSemitones: number | null;
    /** Intervals between successive pitched notes, in semitones. */
    intervals: number[];
    referenceIntervals: number[];
    contour: ("up" | "down" | "same")[];
    pitchedNoteCount: number;
    referencePitchedNoteCount: number;
  };
  rhythm: {
    relation: RhythmRelation;
    /** Where the onsets were read from, where any were. */
    onsetSource: "stated-onsets" | "note-starts" | null;
    /** Beats every onset moved, where one move fits all. */
    onsetShiftBeats: number | null;
    onsetCount: number;
    referenceOnsetCount: number;
    /** Note durations in order match the reference exactly. */
    durationsMatch: boolean | null;
  };
  /** Channels that changed against the reference, in plain names. */
  channelsChanged: ("wording" | "melody" | "rhythm")[];
}

function pitchedMidis(occurrence: HookOccurrence): number[] {
  return occurrence.notes.flatMap((n) =>
    !n.rest && n.midi !== null ? [n.midi] : [],
  );
}

function intervalsOf(midis: readonly number[]): number[] {
  return midis.slice(1).map((midi, i) => midi - midis[i]);
}

function contourOf(intervals: readonly number[]): ("up" | "down" | "same")[] {
  return intervals.map((n) => (n > 0 ? "up" : n < 0 ? "down" : "same"));
}

function noteTokens(occurrence: HookOccurrence): string[] {
  return occurrence.notes.map((n) => (n.rest ? "rest" : (n.name ?? "")));
}

function onsetsOf(
  occurrence: HookOccurrence,
): { onsets: number[]; source: "stated-onsets" | "note-starts" | null } {
  if (occurrence.onsetsBeats.length > 0) {
    return {
      onsets: [...occurrence.onsetsBeats].sort((a, b) => a - b),
      source: "stated-onsets",
    };
  }
  if (
    occurrence.notes.length > 0 &&
    occurrence.notes.every((n) => n.startBeat !== null)
  ) {
    return {
      onsets: occurrence.notes
        .map((n) => n.startBeat ?? 0)
        .sort((a, b) => a - b),
      source: "note-starts",
    };
  }
  return { onsets: [], source: null };
}

function multisetDifference(
  from: readonly string[],
  against: readonly string[],
): string[] {
  const remaining = new Map<string, number>();
  for (const word of against) {
    remaining.set(word, (remaining.get(word) ?? 0) + 1);
  }
  const out: string[] = [];
  for (const word of from) {
    const left = remaining.get(word) ?? 0;
    if (left > 0) remaining.set(word, left - 1);
    else out.push(word);
  }
  return out;
}

function compareOccurrence(
  reference: HookOccurrence,
  occurrence: HookOccurrence,
  occurrenceIndex: number,
  isReference: boolean,
): HookReturn {
  const addedWords = multisetDifference(occurrence.words, reference.words);
  const setAsideWords = multisetDifference(reference.words, occurrence.words);
  const shared =
    Math.min(reference.words.length, occurrence.words.length) -
    Math.min(addedWords.length, setAsideWords.length);
  let wordingRelation: WordingRelation;
  if (isReference) wordingRelation = "reference";
  else if (reference.words.length === 0 || occurrence.words.length === 0) {
    wordingRelation = "unstated";
  } else if (exactTextKey(reference.text) === exactTextKey(occurrence.text)) {
    wordingRelation = "exact";
  } else if (
    normalizedTextKey(reference.words) === normalizedTextKey(occurrence.words)
  ) {
    wordingRelation = "normalized-exact";
  } else if (shared > 0) wordingRelation = "variant";
  else wordingRelation = "different-wording";

  const midis = pitchedMidis(occurrence);
  const referenceMidis = pitchedMidis(reference);
  const intervals = intervalsOf(midis);
  const referenceIntervals = intervalsOf(referenceMidis);
  const contour = contourOf(intervals);
  const referenceContour = contourOf(referenceIntervals);
  let transposition: number | null = null;
  if (
    midis.length > 0 &&
    midis.length === referenceMidis.length &&
    occurrence.notes.length === reference.notes.length &&
    occurrence.notes.every((n, i) => n.rest === reference.notes[i].rest)
  ) {
    const moves = midis.map((midi, i) => midi - referenceMidis[i]);
    if (moves.every((move) => move === moves[0])) transposition = moves[0];
  }
  let melodyRelation: MelodyRelation;
  if (isReference) melodyRelation = "reference";
  else if (midis.length === 0 || referenceMidis.length === 0) {
    melodyRelation = "unstated";
  } else if (
    noteTokens(occurrence).join(" ") === noteTokens(reference).join(" ")
  ) {
    melodyRelation = "exact";
  } else if (transposition === 0) melodyRelation = "same-pitches";
  else if (transposition !== null) melodyRelation = "transposed";
  else if (
    contour.length > 0 &&
    contour.join(" ") === referenceContour.join(" ")
  ) {
    melodyRelation = "contour-same";
  } else melodyRelation = "different";

  const here = onsetsOf(occurrence);
  const there = onsetsOf(reference);
  let onsetShift: number | null = null;
  if (
    here.onsets.length > 0 &&
    here.onsets.length === there.onsets.length
  ) {
    const moves = here.onsets.map((onset, i) => round4(onset - there.onsets[i]));
    if (moves.every((move) => move === moves[0])) onsetShift = moves[0];
  }
  let rhythmRelation: RhythmRelation;
  if (isReference) rhythmRelation = "reference";
  else if (here.onsets.length === 0 || there.onsets.length === 0) {
    rhythmRelation = "unstated";
  } else if (onsetShift === 0) rhythmRelation = "exact";
  else if (onsetShift !== null) rhythmRelation = "shifted";
  else rhythmRelation = "different";
  const durations = occurrence.notes.map((n) => n.durationBeats);
  const referenceDurations = reference.notes.map((n) => n.durationBeats);
  const durationsMatch =
    durations.length === 0 ||
    referenceDurations.length === 0 ||
    durations.some((d) => d === null) ||
    referenceDurations.some((d) => d === null)
      ? null
      : durations.length === referenceDurations.length &&
        durations.every((d, i) => d === referenceDurations[i]);

  const channelsChanged: HookReturn["channelsChanged"] = [];
  if (!isReference) {
    if (wordingRelation === "variant" || wordingRelation === "different-wording") {
      channelsChanged.push("wording");
    }
    if (
      melodyRelation === "transposed" ||
      melodyRelation === "contour-same" ||
      melodyRelation === "different"
    ) {
      channelsChanged.push("melody");
    }
    if (rhythmRelation === "shifted" || rhythmRelation === "different") {
      channelsChanged.push("rhythm");
    }
  }
  return {
    occurrenceIndex,
    wording: {
      relation: wordingRelation,
      sharedWordShare:
        reference.words.length === 0 || occurrence.words.length === 0
          ? null
          : round4(
              shared /
                Math.max(reference.words.length, occurrence.words.length),
            ),
      wordEditDistance: isReference
        ? 0
        : wordEditDistance(reference.words, occurrence.words),
      addedWords: isReference ? [] : addedWords,
      setAsideWords: isReference ? [] : setAsideWords,
      commonOpeningWords: commonOpeningWords(reference.words, occurrence.words),
      commonClosingWords: commonClosingWords(reference.words, occurrence.words),
    },
    melody: {
      relation: melodyRelation,
      transpositionSemitones: isReference ? 0 : transposition,
      intervals,
      referenceIntervals,
      contour,
      pitchedNoteCount: midis.length,
      referencePitchedNoteCount: referenceMidis.length,
    },
    rhythm: {
      relation: rhythmRelation,
      onsetSource: here.source,
      onsetShiftBeats: isReference ? 0 : onsetShift,
      onsetCount: here.onsets.length,
      referenceOnsetCount: there.onsets.length,
      durationsMatch,
    },
    channelsChanged,
  };
}

function buildReturns(
  occurrences: readonly HookOccurrence[],
): HookReturn[] {
  if (occurrences.length === 0) return [];
  return occurrences.map((occurrence, i) =>
    compareOccurrence(occurrences[0], occurrence, i, i === 0),
  );
}

/* ------------------------------------------------------------------ */
/* Notes and rhythm across occurrences                                 */
/* ------------------------------------------------------------------ */

export interface NotesReading {
  occurrencesStatingNotes: number;
  totalPitchedNotes: number;
  totalRests: number;
  unreadNoteCount: number;
  pitchedNotesPerOccurrence: HookStats;
  /** Lowest and highest pitched notes stated, by MIDI number. */
  lowestMidi: number | null;
  highestMidi: number | null;
  /** Distinct pitched sequences, rests set aside. */
  distinctPitchSequences: number;
  /** Distinct interval sequences; transpositions share one. */
  distinctIntervalSequences: number;
  distinctContours: number;
}

function buildNotes(
  occurrences: readonly HookOccurrence[],
): NotesReading {
  const allMidis = occurrences.flatMap(pitchedMidis);
  return {
    occurrencesStatingNotes: occurrences.filter((o) => o.channels.notes).length,
    totalPitchedNotes: allMidis.length,
    totalRests: occurrences.reduce(
      (sum, o) => sum + o.notes.filter((n) => n.rest).length, 0,
    ),
    unreadNoteCount: occurrences.reduce(
      (sum, o) => sum + o.unreadNotes.length, 0,
    ),
    pitchedNotesPerOccurrence: statsOf(
      occurrences.map((o) => pitchedMidis(o).length),
    ),
    lowestMidi: allMidis.length ? Math.min(...allMidis) : null,
    highestMidi: allMidis.length ? Math.max(...allMidis) : null,
    distinctPitchSequences: new Set(
      occurrences
        .filter((o) => pitchedMidis(o).length > 0)
        .map((o) => pitchedMidis(o).join(",")),
    ).size,
    distinctIntervalSequences: new Set(
      occurrences
        .filter((o) => pitchedMidis(o).length > 1)
        .map((o) => intervalsOf(pitchedMidis(o)).join(",")),
    ).size,
    distinctContours: new Set(
      occurrences
        .filter((o) => pitchedMidis(o).length > 1)
        .map((o) => contourOf(intervalsOf(pitchedMidis(o))).join(",")),
    ).size,
  };
}

export interface RhythmReading {
  occurrencesStatingOnsets: number;
  onsetsPerOccurrence: HookStats;
  /** Last minus first onset per occurrence, where onsets are stated. */
  onsetSpanBeats: HookStats;
  /** Gaps between successive onsets, pooled across occurrences. */
  onsetGapsBeats: HookStats;
  distinctOnsetPatterns: number;
  /** Note durations summed where every note states one. */
  statedDurationBeats: { known: number; completeOccurrences: number };
}

function buildRhythm(
  occurrences: readonly HookOccurrence[],
): RhythmReading {
  const patterns = occurrences
    .map((o) => onsetsOf(o).onsets)
    .filter((onsets) => onsets.length > 0);
  let durationKnown = 0;
  let completeOccurrences = 0;
  for (const occurrence of occurrences) {
    if (
      occurrence.notes.length > 0 &&
      occurrence.notes.every((n) => n.durationBeats !== null)
    ) {
      completeOccurrences += 1;
      durationKnown += occurrence.notes.reduce(
        (sum, n) => sum + (n.durationBeats ?? 0), 0,
      );
    }
  }
  return {
    occurrencesStatingOnsets: patterns.length,
    onsetsPerOccurrence: statsOf(patterns.map((p) => p.length)),
    onsetSpanBeats: statsOf(
      patterns.map((p) => round4(p[p.length - 1] - p[0])),
    ),
    onsetGapsBeats: statsOf(
      patterns.flatMap((p) =>
        p.slice(1).map((onset, i) => round4(onset - p[i])),
      ),
    ),
    distinctOnsetPatterns: new Set(patterns.map((p) => p.join(","))).size,
    statedDurationBeats: {
      known: round4(durationKnown),
      completeOccurrences,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Placement and lengths                                               */
/* ------------------------------------------------------------------ */

export interface MeasureTotal {
  /** Sum over written occurrences stating the measure. */
  known: number;
  /** The full written total when every occurrence states it. */
  total: number | null;
  /** Sum counting stated repeats as played, where stated. */
  expandedKnown: number;
  /** The full expanded total when every occurrence states it. */
  expandedTotal: number | null;
  complete: boolean;
  occurrencesStating: number;
  occurrencesMissing: number;
}

function measureTotal(
  occurrences: readonly HookOccurrence[],
  pick: (o: HookOccurrence) => number | null,
): MeasureTotal {
  let known = 0;
  let expandedKnown = 0;
  let stating = 0;
  for (const occurrence of occurrences) {
    const value = pick(occurrence);
    if (value !== null) {
      known += value;
      expandedKnown += value * occurrence.repeatCount;
      stating += 1;
    }
  }
  const complete =
    occurrences.length > 0 && stating === occurrences.length;
  return {
    known: round4(known),
    total: complete ? round4(known) : null,
    expandedKnown: round4(expandedKnown),
    expandedTotal: complete ? round4(expandedKnown) : null,
    complete,
    occurrencesStating: stating,
    occurrencesMissing: occurrences.length - stating,
  };
}

export interface UnitPlacement {
  occurrencesStating: number;
  /** First stated start, in occurrence order, and where it sits. */
  firstStart: number | null;
  firstStartOccurrence: number | null;
  lastStart: number | null;
  /** Gaps between successive occurrences both stating a start. */
  gaps: { from: number; to: number; gap: number }[];
  gapStats: HookStats;
  /**
   * Elapsed share of the stated song length at the first stated
   * start; null unless both are stated. For bars the elapsed part
   * is firstStart − 1, since bar numbers start at 1.
   */
  firstStartShareOfSong: number | null;
  /** Expanded hook length as a share of the stated song length. */
  hookShareOfSong: number | null;
}

export interface PlacementReading {
  byBar: UnitPlacement;
  byBeat: UnitPlacement;
  bySecond: UnitPlacement;
  totals: {
    bars: MeasureTotal;
    beats: MeasureTotal;
    durationSeconds: MeasureTotal;
  };
  tempo: {
    bpm: number | null;
    beatsPerBar: number | null;
    secondsPerBar: number | null;
    /** Seconds at the first stated start, derived where possible. */
    derivedFirstStartSeconds: { value: number; basis: string } | null;
    /** Expanded hook seconds derived from complete stated bars. */
    derivedHookSeconds: number | null;
  };
  songLength: {
    bars: number | null;
    beats: number | null;
    durationSeconds: number | null;
  };
}

interface ResolvedOptions {
  bpm: number | null;
  beatsPerBar: number | null;
  songBars: number | null;
  songBeats: number | null;
  songDurationSeconds: number | null;
  assumptions: string[];
}

function resolveOptions(options: HookOptions): ResolvedOptions {
  const assumptions: string[] = [];
  const positiveOption = (
    value: number | undefined,
    name: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    assumptions.push(`The stated ${name} was not a positive number and was set aside.`);
    return null;
  };
  const bpm = positiveOption(options.bpm, "bpm");
  let beatsPerBar = positiveOption(options.beatsPerBar, "beatsPerBar");
  if (options.timeSignature !== undefined) {
    const parsed = options.timeSignature.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (parsed === null) {
      assumptions.push(
        `The time signature "${options.timeSignature}" was not read as ` +
          "numerator/denominator and was set aside.",
      );
    } else if (beatsPerBar === null) {
      beatsPerBar = Number(parsed[1]);
      assumptions.push(
        `Beats per bar read as ${beatsPerBar} from the time signature ` +
          `${options.timeSignature.trim()}; bpm counts those beats.`,
      );
    } else if (beatsPerBar !== Number(parsed[1])) {
      assumptions.push(
        "Both beatsPerBar and a time signature were stated and differ; " +
          "beatsPerBar was used.",
      );
    }
  }
  return {
    bpm,
    beatsPerBar,
    songBars: positiveOption(options.songBars, "songBars"),
    songBeats: positiveOption(options.songBeats, "songBeats"),
    songDurationSeconds: positiveOption(
      options.songDurationSeconds, "songDurationSeconds",
    ),
    assumptions,
  };
}

function unitPlacement(
  occurrences: readonly HookOccurrence[],
  pickStart: (o: HookOccurrence) => number | null,
  expandedLength: number | null,
  songLength: number | null,
  elapsedOf: (start: number) => number,
): UnitPlacement {
  const stated = occurrences.flatMap((o, i) => {
    const start = pickStart(o);
    return start === null ? [] : [{ index: i, start }];
  });
  const gaps: UnitPlacement["gaps"] = [];
  for (let i = 0; i + 1 < occurrences.length; i++) {
    const from = pickStart(occurrences[i]);
    const to = pickStart(occurrences[i + 1]);
    if (from !== null && to !== null) {
      gaps.push({ from: i, to: i + 1, gap: round4(to - from) });
    }
  }
  const first = stated[0];
  return {
    occurrencesStating: stated.length,
    firstStart: first?.start ?? null,
    firstStartOccurrence: first?.index ?? null,
    lastStart: stated[stated.length - 1]?.start ?? null,
    gaps,
    gapStats: statsOf(gaps.map((g) => g.gap)),
    firstStartShareOfSong:
      first !== undefined && songLength !== null
        ? round4(elapsedOf(first.start) / songLength)
        : null,
    hookShareOfSong:
      expandedLength !== null && songLength !== null
        ? round4(expandedLength / songLength)
        : null,
  };
}

function buildPlacement(
  occurrences: readonly HookOccurrence[],
  resolved: ResolvedOptions,
): PlacementReading {
  const totals = {
    bars: measureTotal(occurrences, (o) => o.bars),
    beats: measureTotal(occurrences, (o) => o.beats),
    durationSeconds: measureTotal(occurrences, (o) => o.durationSeconds),
  };
  const { bpm, beatsPerBar } = resolved;
  const secondsPerBar =
    bpm !== null && beatsPerBar !== null
      ? round4((beatsPerBar * 60) / bpm)
      : null;
  let derivedFirstStartSeconds: PlacementReading["tempo"]["derivedFirstStartSeconds"] =
    null;
  const firstWith = (pick: (o: HookOccurrence) => number | null) =>
    occurrences.find((o) => pick(o) !== null);
  const bySecond = firstWith((o) => o.startSeconds);
  const byBeat = firstWith((o) => o.startBeat);
  const byBar = firstWith((o) => o.startBar);
  if (bySecond?.startSeconds != null) {
    derivedFirstStartSeconds = {
      value: bySecond.startSeconds,
      basis: "stated startSeconds",
    };
  } else if (byBeat?.startBeat != null && bpm !== null) {
    derivedFirstStartSeconds = {
      value: round4((byBeat.startBeat * 60) / bpm),
      basis: "stated startBeat at the stated bpm",
    };
  } else if (
    byBar?.startBar != null && bpm !== null && beatsPerBar !== null
  ) {
    derivedFirstStartSeconds = {
      value: round4(((byBar.startBar - 1) * beatsPerBar * 60) / bpm),
      basis: "stated startBar at the stated bpm and beats per bar",
    };
  }
  return {
    byBar: unitPlacement(
      occurrences, (o) => o.startBar, totals.bars.expandedTotal,
      resolved.songBars, (start) => start - 1,
    ),
    byBeat: unitPlacement(
      occurrences, (o) => o.startBeat, totals.beats.expandedTotal,
      resolved.songBeats, (start) => start,
    ),
    bySecond: unitPlacement(
      occurrences, (o) => o.startSeconds,
      totals.durationSeconds.expandedTotal,
      resolved.songDurationSeconds, (start) => start,
    ),
    totals,
    tempo: {
      bpm,
      beatsPerBar,
      secondsPerBar,
      derivedFirstStartSeconds,
      derivedHookSeconds:
        bpm !== null && beatsPerBar !== null && totals.bars.expandedTotal !== null
          ? round4((totals.bars.expandedTotal * beatsPerBar * 60) / bpm)
          : null,
    },
    songLength: {
      bars: resolved.songBars,
      beats: resolved.songBeats,
      durationSeconds: resolved.songDurationSeconds,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Roles, voices, stated intensity                                     */
/* ------------------------------------------------------------------ */

export interface LabelUse {
  /** Label as first written. */
  label: string;
  count: number;
  share: number;
  occurrenceIndices: number[];
}

export interface AttributionReading {
  /** Labels in occurrence order; null where none was stated. */
  sequence: (string | null)[];
  uses: LabelUse[];
  /** Adjacent pairs where the stated label changes. */
  changes: number;
  /** Adjacent pairs where both sides state the same label. */
  repeats: number;
  /** Pairs where at least one side states no label. */
  unstatedPairs: number;
}

function buildAttribution(
  occurrences: readonly HookOccurrence[],
  pick: (o: HookOccurrence) => string | null,
  pickKey: (o: HookOccurrence) => string | null,
): AttributionReading {
  const byKey = new Map<string, LabelUse>();
  occurrences.forEach((occurrence, i) => {
    const label = pick(occurrence);
    const key = pickKey(occurrence);
    if (label === null || key === null) return;
    const use = byKey.get(key) ?? {
      label, count: 0, share: 0, occurrenceIndices: [],
    };
    use.count += 1;
    use.occurrenceIndices.push(i);
    byKey.set(key, use);
  });
  let changes = 0;
  let repeats = 0;
  let unstatedPairs = 0;
  for (let i = 0; i + 1 < occurrences.length; i++) {
    const from = pickKey(occurrences[i]);
    const to = pickKey(occurrences[i + 1]);
    if (from === null || to === null) unstatedPairs += 1;
    else if (from === to) repeats += 1;
    else changes += 1;
  }
  return {
    sequence: occurrences.map(pick),
    uses: [...byKey.values()]
      .map((use) => ({
        ...use,
        share: occurrences.length
          ? round4(use.count / occurrences.length)
          : 0,
      }))
      .sort((a, b) => a.occurrenceIndices[0] - b.occurrenceIndices[0]),
    changes,
    repeats,
    unstatedPairs,
  };
}

export type IntensityShape =
  | "none" | "single" | "static" | "rising" | "falling"
  | "arch" | "valley" | "undulating";

export interface IntensityReading {
  stated: number;
  complete: boolean;
  /** Stated values in occurrence order; null where unstated. */
  values: (number | null)[];
  min: number | null;
  max: number | null;
  /** Index of a highest stated occurrence; first one wins ties. */
  peakIndex: number | null;
  directions: { rising: number; falling: number; same: number };
  /** Shape of the stated values in order, repeats set aside. */
  shape: IntensityShape;
}

function buildIntensity(
  occurrences: readonly HookOccurrence[],
): IntensityReading {
  const stated = occurrences.flatMap((o, i) =>
    o.intensity === null ? [] : [{ index: i, value: o.intensity }],
  );
  const directions = { rising: 0, falling: 0, same: 0 };
  const moves: ("rising" | "falling")[] = [];
  for (let i = 0; i + 1 < stated.length; i++) {
    const delta = stated[i + 1].value - stated[i].value;
    if (delta > 0) {
      directions.rising += 1;
      moves.push("rising");
    } else if (delta < 0) {
      directions.falling += 1;
      moves.push("falling");
    } else {
      directions.same += 1;
    }
  }
  let shape: IntensityShape;
  if (stated.length === 0) shape = "none";
  else if (stated.length === 1) shape = "single";
  else if (moves.length === 0) shape = "static";
  else if (moves.every((m) => m === "rising")) shape = "rising";
  else if (moves.every((m) => m === "falling")) shape = "falling";
  else {
    const turns = moves.filter((m, i) => i > 0 && m !== moves[i - 1]).length;
    shape =
      turns === 1 && moves[0] === "rising"
        ? "arch"
        : turns === 1
          ? "valley"
          : "undulating";
  }
  let peak: { index: number; value: number } | null = null;
  for (const entry of stated) {
    if (peak === null || entry.value > peak.value) peak = entry;
  }
  return {
    stated: stated.length,
    complete:
      occurrences.length > 0 && stated.length === occurrences.length,
    values: occurrences.map((o) => o.intensity),
    min: stated.length ? Math.min(...stated.map((s) => s.value)) : null,
    max: stated.length ? Math.max(...stated.map((s) => s.value)) : null,
    peakIndex: peak?.index ?? null,
    directions,
    shape,
  };
}

/* ------------------------------------------------------------------ */
/* Named return shapes                                                 */
/* ------------------------------------------------------------------ */

export interface NamedHookShape {
  id: string;
  name: string;
  /** The operational definition a match satisfies, in plain words. */
  description: string;
}

/**
 * Named shapes this module can recognize, each by an exact
 * definition over the stated occurrences. A match names a shape the
 * occurrences have; traditions draw these boundaries differently,
 * and every match is listed.
 */
export const NAMED_HOOK_SHAPES: readonly NamedHookShape[] = [
  { id: "single-stated-occurrence", name: "single stated occurrence",
    description: "the hook is stated once, with no return to compare" },
  { id: "every-return-exact-wording", name: "every return in exact wording",
    description: "at least two occurrences, and every return carries the first occurrence's normalized words" },
  { id: "exact-and-varied-returns", name: "exact and varied returns",
    description: "at least one return repeats the first wording and at least one varies it" },
  { id: "every-return-varies-wording", name: "every return varies the wording",
    description: "at least two occurrences, and no return repeats the first occurrence's normalized words" },
  { id: "title-in-every-occurrence", name: "title in every occurrence",
    description: "a stated title phrase appears in every occurrence's wording" },
  { id: "title-in-some-occurrences", name: "title in some occurrences",
    description: "a stated title phrase appears in some occurrences and not others" },
  { id: "opening-line-returns", name: "opening line returns",
    description: "every occurrence opens with the same normalized line" },
  { id: "closing-line-returns", name: "closing line returns",
    description: "every occurrence closes with the same normalized line" },
  { id: "call-and-response-alternation", name: "call-and-response alternation",
    description: "roles alternate call and response across every occurrence, with both stated" },
  { id: "transposed-return", name: "transposed return",
    description: "a return carries the first melody moved by one interval throughout" },
  { id: "contour-preserved-return", name: "contour-preserved return",
    description: "a return keeps the first melody's up/down/same contour with different intervals" },
  { id: "rhythm-held-wording-varied", name: "rhythm held, wording varied",
    description: "a return states the first occurrence's onsets exactly while its wording varies" },
  { id: "wording-held-melody-varied", name: "wording held, melody varied",
    description: "a return repeats the first wording while its melody is transposed, recontoured, or different" },
  { id: "stated-at-the-opening", name: "stated at the opening",
    description: "an occurrence is stated at bar 1, beat 0, or second 0 of the song" },
  { id: "stated-to-the-close", name: "stated to the close",
    description: "the last occurrence's stated start plus its stated length reaches the stated song length" },
];

function buildShapes(
  occurrences: readonly HookOccurrence[],
  returns: readonly HookReturn[],
  wording: WordingReading,
  title: TitleReading,
  placement: PlacementReading,
): NamedHookShape[] {
  const n = occurrences.length;
  if (n === 0) return [];
  const matches = new Set<string>();
  const later = returns.slice(1);
  if (n === 1) matches.add("single-stated-occurrence");
  if (n >= 2) {
    const exactReturns = later.filter(
      (r) =>
        r.wording.relation === "exact" ||
        r.wording.relation === "normalized-exact",
    ).length;
    const variedReturns = later.filter(
      (r) =>
        r.wording.relation === "variant" ||
        r.wording.relation === "different-wording",
    ).length;
    if (exactReturns === later.length) {
      matches.add("every-return-exact-wording");
    }
    if (exactReturns > 0 && variedReturns > 0) {
      matches.add("exact-and-varied-returns");
    }
    if (variedReturns === later.length) {
      matches.add("every-return-varies-wording");
    }
    if (wording.openingLine?.sameAcrossOccurrences) {
      matches.add("opening-line-returns");
    }
    if (wording.closingLine?.sameAcrossOccurrences) {
      matches.add("closing-line-returns");
    }
  }
  if (title.stated !== null && title.words.length > 0) {
    if (title.occurrencesWithTitle.length === n) {
      matches.add("title-in-every-occurrence");
    } else if (title.occurrencesWithTitle.length > 0) {
      matches.add("title-in-some-occurrences");
    }
  }
  const roleKeys = occurrences.map((o) => o.roleKey);
  if (
    n >= 2 &&
    roleKeys.every((key) => key === "call" || key === "response") &&
    roleKeys.includes("call") &&
    roleKeys.includes("response") &&
    roleKeys.every((key, i) => i === 0 || key !== roleKeys[i - 1])
  ) {
    matches.add("call-and-response-alternation");
  }
  if (later.some((r) => r.melody.relation === "transposed")) {
    matches.add("transposed-return");
  }
  if (later.some((r) => r.melody.relation === "contour-same")) {
    matches.add("contour-preserved-return");
  }
  if (
    later.some(
      (r) =>
        r.rhythm.relation === "exact" &&
        (r.wording.relation === "variant" ||
          r.wording.relation === "different-wording"),
    )
  ) {
    matches.add("rhythm-held-wording-varied");
  }
  if (
    later.some(
      (r) =>
        (r.wording.relation === "exact" ||
          r.wording.relation === "normalized-exact") &&
        (r.melody.relation === "transposed" ||
          r.melody.relation === "contour-same" ||
          r.melody.relation === "different"),
    )
  ) {
    matches.add("wording-held-melody-varied");
  }
  if (
    occurrences.some(
      (o) => o.startBar === 1 || o.startBeat === 0 || o.startSeconds === 0,
    )
  ) {
    matches.add("stated-at-the-opening");
  }
  const last = occurrences[n - 1];
  const reachesClose =
    (last.startBar !== null && last.bars !== null &&
      placement.songLength.bars !== null &&
      round4(last.startBar - 1 + last.bars) === placement.songLength.bars) ||
    (last.startBeat !== null && last.beats !== null &&
      placement.songLength.beats !== null &&
      round4(last.startBeat + last.beats) === placement.songLength.beats) ||
    (last.startSeconds !== null && last.durationSeconds !== null &&
      placement.songLength.durationSeconds !== null &&
      round4(last.startSeconds + last.durationSeconds) ===
        placement.songLength.durationSeconds);
  if (reachesClose) matches.add("stated-to-the-close");
  return NAMED_HOOK_SHAPES.filter((shape) => matches.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface HookReading {
  /** Occurrences the caller supplied, before any cap. */
  requestedOccurrences: number;
  truncated: boolean;
  occurrences: HookOccurrence[];
  unread: UnreadHookInput[];
  occurrenceCount: number;
  /** Occurrences as played when stated repeats are expanded. */
  expandedOccurrenceCount: number;
  /** Occurrences stating each channel. */
  channelCounts: { wording: number; notes: number; rhythm: number };
  wording: WordingReading;
  title: TitleReading;
  /** Each occurrence against the first stated one. */
  returns: HookReturn[];
  notes: NotesReading;
  rhythm: RhythmReading;
  placement: PlacementReading;
  labels: AttributionReading;
  roles: AttributionReading;
  voices: AttributionReading;
  intensity: IntensityReading;
  /** Named shapes matched exactly, all of them. */
  shapes: NamedHookShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeHook(
  input: readonly HookInput[] | string,
  options: HookOptions = {},
): HookReading {
  const { occurrences, unread, assumptions, truncated, requestedOccurrences } =
    normalize(input, options.prefer ?? "sharp");
  const resolved = resolveOptions(options);
  const allAssumptions = [...resolved.assumptions, ...assumptions];
  const requestedLengths = options.phraseWordLengths ?? [2, 3, 4];
  const wording = buildWording(occurrences, requestedLengths);
  const setAside = requestedLengths.filter(
    (n) => !wording.searchedPhraseLengths.includes(n),
  );
  if (setAside.length > 0) {
    allAssumptions.push(
      `Phrase lengths ${setAside.join(", ")} sit outside 2–8 words ` +
        "and were set aside.",
    );
  }
  if (wording.phraseCountingTruncated) {
    allAssumptions.push(
      `Repeated phrases were counted over the first ` +
        `${MAX_PHRASE_WORDS_READ} phrase positions read; later ` +
        "wording was counted in the word totals only.",
    );
  }
  const title = buildTitle(occurrences, options.title, allAssumptions);
  if (options.title === undefined && occurrences.some((o) => o.channels.wording)) {
    allAssumptions.push(
      "No title phrase was stated, so title placement in the hook " +
        "wording was not read.",
    );
  }
  const returns = buildReturns(occurrences);
  const placement = buildPlacement(occurrences, resolved);
  const intensity = buildIntensity(occurrences);
  if (intensity.stated > 0 && !intensity.complete) {
    allAssumptions.push(
      "Intensity is stated for some occurrences only; the arc reads " +
        "the stated values in order and fills in none of the rest.",
    );
  }
  const unreadNotes = occurrences.reduce(
    (sum, o) => sum + o.unreadNotes.length, 0,
  );
  if (unreadNotes > 0) {
    allAssumptions.push(
      `${unreadNotes} stated note${unreadNotes === 1 ? " was" : "s were"} ` +
        "listed unread with the reason on its occurrence; melody " +
        "comparisons read the notes that were placed.",
    );
  }
  const shapes = buildShapes(occurrences, returns, wording, title, placement);
  const expandedOccurrenceCount = occurrences.reduce(
    (sum, o) => sum + o.repeatCount, 0,
  );
  const label =
    occurrences.length === 0
      ? "No hook occurrences to read; unread input is counted as given."
      : `${occurrences.length} stated hook ` +
        `${occurrences.length === 1 ? "occurrence" : "occurrences"}` +
        (wording.totalWords > 0
          ? ` carrying ${wording.totalWords} written words across ` +
            `${wording.distinctWordings} distinct ` +
            `${wording.distinctWordings === 1 ? "wording" : "wordings"}`
          : "") +
        (title.stated !== null && title.words.length > 0
          ? `, with the title "${title.stated}" stated ` +
            `${title.hitCount} ${title.hitCount === 1 ? "time" : "times"} ` +
            "in the wording"
          : "") +
        (placement.byBar.firstStart !== null
          ? `, first stated at bar ${placement.byBar.firstStart}`
          : "") +
        (shapes.length > 0
          ? `; the occurrences match ${shapes.map((s) => s.name).join(", ")}`
          : "") +
        "; repetition is described, memorability is not measured.";

  return {
    requestedOccurrences,
    truncated,
    occurrences,
    unread,
    occurrenceCount: occurrences.length,
    expandedOccurrenceCount,
    channelCounts: {
      wording: occurrences.filter((o) => o.channels.wording).length,
      notes: occurrences.filter((o) => o.channels.notes).length,
      rhythm: occurrences.filter((o) => o.channels.rhythm).length,
    },
    wording,
    title,
    returns,
    notes: buildNotes(occurrences),
    rhythm: buildRhythm(occurrences),
    placement,
    labels: buildAttribution(
      occurrences,
      (o) => o.label,
      (o) => (o.label === null ? null : identityKey(o.label)),
    ),
    roles: buildAttribution(occurrences, (o) => o.role, (o) => o.roleKey),
    voices: buildAttribution(
      occurrences, (o) => o.voice, (o) => o.voiceKey,
    ),
    intensity,
    shapes,
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeHook. */
export const describeHookOccurrences = describeHook;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedHook {
  occurrences: HookOccurrenceObject[];
  unread: UnreadHookInput[];
  /** True when an expansion listed fewer occurrences than counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(occurrence: HookOccurrence): HookOccurrenceObject {
  const object: HookOccurrenceObject = {};
  if (occurrence.text !== "") object.text = occurrence.text;
  if (occurrence.label !== null) object.label = occurrence.label;
  if (occurrence.role !== null) object.role = occurrence.role;
  if (occurrence.voice !== null) object.voice = occurrence.voice;
  if (occurrence.startBar !== null) object.startBar = occurrence.startBar;
  if (occurrence.startBeat !== null) object.startBeat = occurrence.startBeat;
  if (occurrence.startSeconds !== null) {
    object.startSeconds = occurrence.startSeconds;
  }
  if (occurrence.bars !== null) object.bars = occurrence.bars;
  if (occurrence.beats !== null) object.beats = occurrence.beats;
  if (occurrence.durationSeconds !== null) {
    object.durationSeconds = occurrence.durationSeconds;
  }
  if (occurrence.repeatCount !== 1) object.repeatCount = occurrence.repeatCount;
  if (occurrence.intensity !== null) object.intensity = occurrence.intensity;
  if (occurrence.notes.length > 0) {
    object.notes = occurrence.notes.map((note) => {
      const noteObject: HookNoteObject = {};
      if (note.rest) noteObject.rest = true;
      else if (note.spellingAssumed && note.midi !== null) {
        noteObject.midi = note.midi;
      } else if (note.name !== null) noteObject.name = note.name;
      if (note.durationBeats !== null) {
        noteObject.durationBeats = note.durationBeats;
      }
      if (note.startBeat !== null) noteObject.startBeat = note.startBeat;
      if (note.lyric !== null) noteObject.lyric = note.lyric;
      return noteObject;
    });
  }
  if (occurrence.onsetsBeats.length > 0) {
    object.onsetsBeats = [...occurrence.onsetsBeats];
  }
  return object;
}

/**
 * Expand stated repeats into played occurrences: a hook stated with
 * repeatCount 2 becomes two occurrences, each without a repeat of
 * its own. Listing is capped; the description carries the exact
 * count.
 */
export function expandHookRepeats(
  input: readonly HookInput[] | string,
): TransformedHook {
  const reading = describeHook(input);
  const occurrences: HookOccurrenceObject[] = [];
  for (const occurrence of reading.occurrences) {
    for (let play = 0; play < occurrence.repeatCount; play++) {
      if (occurrences.length >= MAX_EXPANDED_HOOK_OCCURRENCES) break;
      const object = toObject(occurrence);
      delete object.repeatCount;
      occurrences.push(object);
    }
    if (occurrences.length >= MAX_EXPANDED_HOOK_OCCURRENCES) break;
  }
  const truncated = reading.expandedOccurrenceCount > occurrences.length;
  const unreadNotes = reading.occurrences.reduce(
    (sum, o) => sum + o.unreadNotes.length, 0,
  );
  return {
    occurrences,
    unread: reading.unread,
    truncated,
    description:
      `${reading.occurrenceCount} written hook occurrences expand to ` +
      `${reading.expandedOccurrenceCount} played occurrences` +
      (truncated ? `; the first ${occurrences.length} are listed` : "") +
      (unreadNotes > 0
        ? `; ${unreadNotes} unread note${unreadNotes === 1 ? " is" : "s are"} ` +
          "not carried into the expansion"
        : "") +
      ".",
  };
}

export interface HookComparison {
  occurrenceCounts: [number, number];
  sameOccurrenceCount: boolean;
  /** Normalized wording sequences match occurrence by occurrence. */
  sameWordingSequence: boolean;
  /** The two first occurrences, second read against the first. */
  firstOccurrences: HookReturn | null;
  /** Repeated phrases both readings list, in phrase order. */
  sharedRepeatedPhrases: string[];
  titleHits: [number, number] | null;
  /** First stated starts; difference is second − first. */
  firstStartBars: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  label: string;
}

export function compareHooks(
  first: readonly HookInput[] | string,
  second: readonly HookInput[] | string,
  options: HookOptions = {},
): HookComparison {
  const a = describeHook(first, options);
  const b = describeHook(second, options);
  const wordingOf = (reading: HookReading) =>
    reading.occurrences.map((o) => normalizedTextKey(o.words));
  const aWordings = wordingOf(a);
  const bWordings = wordingOf(b);
  const sameWordingSequence =
    aWordings.length === bWordings.length &&
    aWordings.every((wording, i) => wording === bWordings[i]);
  const firstOccurrences =
    a.occurrences.length > 0 && b.occurrences.length > 0
      ? compareOccurrence(a.occurrences[0], b.occurrences[0], 0, false)
      : null;
  const bPhrases = new Set(b.wording.repeatedPhrases.map((p) => p.phrase));
  const sharedRepeatedPhrases = a.wording.repeatedPhrases
    .map((p) => p.phrase)
    .filter((phrase) => bPhrases.has(phrase))
    .sort();
  const barsFirst = a.placement.byBar.firstStart;
  const barsSecond = b.placement.byBar.firstStart;
  const label =
    a.occurrenceCount === 0 || b.occurrenceCount === 0
      ? "One side states no hook occurrences; the other is counted as given."
      : sameWordingSequence
        ? "Both sides state the same wording sequence; notes, rhythm, " +
          "and placement are compared, not graded."
        : `First occurrences read as ${firstOccurrences?.wording.relation} ` +
          "in wording" +
          (firstOccurrences !== null &&
          firstOccurrences.channelsChanged.length > 0
            ? `, with ${firstOccurrences.channelsChanged.join(", ")} changed`
            : "") +
          "; the hooks are compared, not graded.";
  return {
    occurrenceCounts: [a.occurrenceCount, b.occurrenceCount],
    sameOccurrenceCount: a.occurrenceCount === b.occurrenceCount,
    sameWordingSequence,
    firstOccurrences,
    sharedRepeatedPhrases,
    titleHits:
      options.title === undefined
        ? null
        : [a.title.hitCount, b.title.hitCount],
    firstStartBars: {
      first: barsFirst,
      second: barsSecond,
      difference:
        barsFirst !== null && barsSecond !== null
          ? round4(barsSecond - barsFirst)
          : null,
    },
    label,
  };
}
