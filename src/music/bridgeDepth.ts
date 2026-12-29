// VersoPad bridge reading (wave 23, lane 6).
//
// Descriptive reading of the bridge sections a writer has labeled,
// read inside the whole stated section sequence around them: where
// each bridge falls and what stands either side of it, how long it
// runs beside the sections around it, whether its wording and its
// chords are new to the song or shared with the rest, what stated
// key, tempo, intensity, voice, and role do across it, what kind of
// section follows it and whether that kind is returning or arriving
// for the first time, how a second bridge compares with the first,
// and which named shapes the sequence traces exactly, all of them,
// with none declared the song's identity.
//
// This is the bridge companion to music/structureDepth.ts (section
// order as a whole, where a bridge is one kind among many),
// music/hookDepth.ts (hook/chorus/refrain occurrences and their
// returns), and music/energyDepth.ts / music/tempoDepth.ts (stated
// intensity and tempo arcs). Here the subject is the labeled bridge
// in context: the same sequence structureDepth reads, with the
// bridge sections held up against their neighbours and the rest.
//
// Nothing here ranks a bridge. A song with no bridge, a bridge that
// opens or closes the song, two bridges back to back, a bridge
// longer than its choruses, a bridge whose words all appeared
// earlier, and a bridge in the same key at the same intensity as
// everything around it are all ordinary shapes with traditions
// behind them; this module names the shape and the counts and
// leaves the writing to the writer. There is no target position, no
// required length — the "middle eight" name is read as a label, and
// eight stated bars are counted where they are stated, never
// expected — and no verdict on what follows the bridge.
//
// Honesty rules (same contract as music/structureDepth.ts,
// music/hookDepth.ts, music/tempoDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled bridge or middle eight (or
//     stated kind "bridge" for) is read as a bridge. Nothing is
//     promoted to a bridge by position, length, new wording, or a
//     key change; breakdown, interlude, solo, and custom labels
//     stay their own kinds and are context here, however
//     bridge-like their placement looks.
//   - Labels are kept verbatim. "Bridge", "Middle 8", and "Bridge 2"
//     share the bridge kind and differ as labels; both facts are
//     reported. A stated kind wins over the label's classification,
//     and the label is still kept as written.
//   - Lengths, starts, tempo, intensity, key, chords, voice, and
//     role are read only where stated. A total that would need an
//     unstated length is null, with the known part reported
//     separately and labeled as the known part; no default bridge
//     length, tempo, meter, or song length is assumed. Seconds
//     derived from stated bars or beats at a stated tempo are
//     labeled derived and kept beside, never instead of, a stated
//     duration.
//   - startBar is a 1-based bar number as written in a score (bar 1
//     opens the song); startBeat and startSeconds are elapsed from
//     the song's start. Position shares over the section sequence
//     count written sections; played shares expand stated repeats
//     and say so. The two are never mixed in one number.
//   - Repeat counts state total plays ("Bridge x2" is the bridge
//     played twice). The written sequence is the reading's subject;
//     the expanded sequence is available from expandBridgeRepeats
//     and played totals are labeled as played.
//   - Wording identity is read at two depths and both are reported:
//     exact text (case and punctuation as written) and normalized
//     words (case, punctuation, and spacing set aside). Words are
//     counted as new to the bridge only against stated non-bridge
//     wording; where the rest of the song states no wording, that
//     comparison is unstated, not a claim that every word is new.
//   - Keys and chords are read as spelled. A bare tonic ("A")
//     states no mode and none is assumed; "Eb major" and "D# major"
//     are different spellings of one tonic pitch class and are
//     named that way. A chord symbol the chord table cannot read
//     is kept verbatim and counted under its written symbol.
//   - Named shapes are exact matches under the stated operational
//     definitions. A match says the sequence has that shape; it
//     does not say the song belongs to a genre or a tradition, and
//     every match is listed.

import { parseTimeSignature } from "../audio/music";
import { intervalSemitones, parseChordSymbol, parseNote } from "../engine/music";
import {
  commonClosingWords,
  commonOpeningWords,
  normalizeHookWords,
  wordEditDistance,
} from "./hookDepth";
import {
  classifySectionLabel,
  parseSectionChunk,
  parseStructureText,
  type SectionKindName,
} from "./structureDepth";

export type { SectionKindName };

/** Sections read in one reading; more are counted, not read. */
export const MAX_BRIDGE_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_BRIDGE_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_BRIDGE_CHORDS_PER_SECTION = 256;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_BRIDGE_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_BRIDGE_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_BRIDGE_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_BRIDGE_CHORDS_LISTED = 128;
/**
 * Word budget for repeated-phrase counting inside bridge wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_BRIDGE_PHRASE_WORDS_READ = 120_000;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function meanRaw(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function mean(values: readonly number[]): number | null {
  const raw = meanRaw(values);
  return raw === null ? null : round4(raw);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return round4(
    sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2,
  );
}

function identityKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function squash(text: string): string {
  return text.toLowerCase().replace(/[\s\-'’_]+/g, "");
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/**
 * Normalized words of a text: letter/number runs with internal
 * apostrophes kept, lowercased, curly apostrophes straightened —
 * the same normalization hookDepth reads hook wording with, so the
 * two readings count the same words.
 */
export const normalizeBridgeWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function bridgeLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** True when a label as written classifies as the bridge kind. */
export function isBridgeLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "bridge";
}

/** True when a label as written is a middle-eight spelling. */
export function isMiddleEightLabel(label: string): boolean {
  const squashed = squash(label.trim().replace(/\s*\([^)]*\)\s*$/, ""));
  return squashed === "middle8" || squashed === "middleeight";
}

/* ------------------------------------------------------------------ */
/* Keys                                                                */
/* ------------------------------------------------------------------ */

export type BridgeKeyMode =
  | "major"
  | "minor"
  | "natural-minor"
  | "harmonic-minor"
  | "melodic-minor"
  | "ionian"
  | "dorian"
  | "phrygian"
  | "lydian"
  | "mixolydian"
  | "aeolian"
  | "locrian";

const KEY_MODES: Readonly<Record<string, BridgeKeyMode>> = {
  major: "major", maj: "major", ionian: "ionian",
  minor: "minor", min: "minor", m: "minor", aeolian: "aeolian",
  "natural minor": "natural-minor",
  "harmonic minor": "harmonic-minor",
  "melodic minor": "melodic-minor",
  dorian: "dorian", phrygian: "phrygian", lydian: "lydian",
  mixolydian: "mixolydian", locrian: "locrian",
};

export interface ParsedBridgeKey {
  /** Key text as written, trimmed. */
  stated: string;
  /** Tonic as spelled, e.g. "Eb". */
  tonic: string;
  /** Tonic pitch class 0–11; Eb and D# share one. */
  tonicPitchClass: number;
  /** Mode as stated; null when a bare tonic stated none. */
  mode: BridgeKeyMode | null;
  /** Identity as written: tonic spelling plus mode. */
  key: string;
}

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or a
 * bare tonic "A" (mode unstated, never assumed major). Returns null
 * when the text states no tonic this table can read; the stated
 * text is still kept verbatim on its section.
 */
export function parseBridgeKey(text: string): ParsedBridgeKey | null {
  const stated = text.trim().replace(/\s+/g, " ");
  const match = stated.match(
    /^([A-Ga-g](?:#{1,2}|b{1,2}|♯|♭)?)\s*(.*)$/,
  );
  if (!match) return null;
  const tonicText = match[1].replace(/♯/g, "#").replace(/♭/g, "b");
  const note = parseNote(tonicText);
  if (note === null) return null;
  const rest = match[2].trim().toLowerCase();
  let mode: BridgeKeyMode | null = null;
  if (rest !== "") {
    mode = KEY_MODES[rest] ?? null;
    if (mode === null) return null;
  }
  return {
    stated,
    tonic: note.name,
    tonicPitchClass: note.pitchClass,
    mode,
    key: `${note.name}|${mode ?? "unstated"}`,
  };
}

export type KeyRelation =
  | "same-as-written"
  | "enharmonic-tonic"
  | "same-tonic-mode-differs"
  | "different-tonic"
  | "unstated";

/**
 * How two parsed keys stand: identical spelling and mode, one tonic
 * pitch class under two spellings, one tonic with the mode changed
 * (an unstated mode on either side counts as differing only when
 * the other side states one), or different tonics. Either side
 * missing is "unstated", never a guessed relation.
 */
export function keyRelationOf(
  first: ParsedBridgeKey | null,
  second: ParsedBridgeKey | null,
): KeyRelation {
  if (first === null || second === null) return "unstated";
  if (first.key === second.key) return "same-as-written";
  if (first.tonicPitchClass !== second.tonicPitchClass) {
    return "different-tonic";
  }
  if (first.mode !== second.mode) return "same-tonic-mode-differs";
  return "enharmonic-tonic";
}

/* ------------------------------------------------------------------ */
/* Chords                                                              */
/* ------------------------------------------------------------------ */

/**
 * Identity of one stated chord symbol. A symbol the chord table
 * reads is identified by root pitch class, quality, and bass pitch
 * class, so "Eb" and "D#" are one chord under two spellings; a
 * symbol it cannot read keeps its written form (spacing removed,
 * flat/sharp signs straightened, first letter raised) as identity.
 */
export function chordIdentityOf(symbol: string): string {
  const straightened = symbol
    .trim()
    .replace(/\s+/g, "")
    .replace(/♭/g, "b")
    .replace(/♯/g, "#");
  const parsed = parseChordSymbol(straightened);
  if (parsed !== null) {
    return (
      `pc${parsed.rootPc}:${parsed.quality.id}` +
      (parsed.bassPc === null ? "" : `/pc${parsed.bassPc}`)
    );
  }
  return straightened === ""
    ? ""
    : straightened[0].toUpperCase() + straightened.slice(1);
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface BridgeSectionObject {
  /** Label as written, e.g. "Verse 2", "Middle 8", "Rain Room". */
  label?: string;
  /** Stated kind; wins over the label's classification when given. */
  kind?: string;
  /** Section wording as written; may span lines. */
  text?: string;
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Stated lyric lines (0 is a stated count). */
  lines?: number;
  /** Stated lyric words (0 is a stated count). */
  words?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
  /** Stated intensity, on the writer's own scale. */
  intensity?: number;
  /** Stated tempo for this section, in beats per minute. */
  bpm?: number;
  /** Stated key as written, e.g. "Eb major", "Am", "F# dorian". */
  key?: string;
  /** Voice or singer label as assigned, kept verbatim. */
  voice?: string;
  /** Stated role, e.g. "lead", "group", "call", "response". */
  role?: string;
  /** Chord symbols as written, in order. */
  chords?: readonly string[];
  /** 1-based bar number where the section starts, as written. */
  startBar?: number;
  /** Beats elapsed from the song's start to this section. */
  startBeat?: number;
  /** Seconds elapsed from the song's start to this section. */
  startSeconds?: number;
}

/**
 * One section of the stated sequence: a label string ("Verse",
 * "Chorus:8", "Bridge x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never a bridge.
 */
export type BridgeInput = string | number | BridgeSectionObject;

export interface BridgeOptions {
  /** Tempo in beats per minute, for deriving seconds from lengths. */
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
   * Phrase lengths in words to look for repeats of inside bridge
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Intro, Verse:16, Chorus:8, Bridge:8,
 * Final Chorus", bracketed labels, arrows). Wording is not carried
 * by this form; use parseBridgeDocument for a lyric document.
 */
export function parseBridgeText(text: string): BridgeSectionObject[] {
  return parseStructureText(text).map((section) => ({ ...section }));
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

/**
 * Read sections out of a lyric document: header lines — "[Verse 1]",
 * "# Chorus", "**Bridge (8 bars)**", a known label with a colon
 * ("Bridge:"), or a bare known label in capitals ("BRIDGE") —
 * start sections, and the non-blank lines under each are kept as
 * that section's wording. A header may carry a bar count and a
 * repeat the way structure text does. Non-blank text before the
 * first header is one unlabeled opening section; a document with
 * no headers is one unlabeled section. Only sections the writer
 * labeled bridge or middle eight are bridges in the reading; an
 * unlabeled passage is never promoted by its position.
 */
export function parseBridgeDocument(text: string): BridgeSectionObject[] {
  const sections: BridgeSectionObject[] = [];
  let current: { object: BridgeSectionObject; lines: string[] } | null =
    null;
  const flush = () => {
    if (current !== null) {
      if (current.lines.length > 0) {
        current.object.text = current.lines.join("\n");
      }
      sections.push(current.object);
      current = null;
    }
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const header = documentHeader(line);
    if (header !== null) {
      flush();
      const parsed = parseSectionChunk(header);
      current = {
        object: parsed === null ? { label: header } : { ...parsed },
        lines: [],
      };
      continue;
    }
    if (line === "") continue;
    if (current === null) {
      current = {
        object: { label: "(unlabeled opening)", kind: "unlabeled" },
        lines: [],
      };
    }
    current.lines.push(line);
  }
  flush();
  return sections;
}

/* ------------------------------------------------------------------ */
/* Normalized sections                                                 */
/* ------------------------------------------------------------------ */

export interface BridgeSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Bridge 2" → 2), else null. */
  variant: number | null;
  /** True only for the bridge kind, however it was stated. */
  isBridge: boolean;
  /** True when the label as written is a middle-eight spelling. */
  middleEightLabel: boolean;
  /** Wording verbatim as written; empty when none was stated. */
  text: string;
  lines: string[];
  /** Normalized words read, capped per section. */
  words: string[];
  /** Words the wording carries before the cap. */
  statedWordCount: number;
  wordsTruncated: boolean;
  bars: number | null;
  beats: number | null;
  durationSeconds: number | null;
  /** Line count: from the wording where stated, else as counted. */
  lineCount: number | null;
  /** Word count: from the wording where stated, else as counted. */
  wordCount: number | null;
  lineCountSource: "wording" | "stated" | null;
  wordCountSource: "wording" | "stated" | null;
  /** Total plays as written; 1 when no repeat was stated. */
  repeatCount: number;
  intensity: number | null;
  bpm: number | null;
  /** Key text verbatim as written, else null. */
  key: string | null;
  /** Parsed key; null when unstated or not readable as a key. */
  parsedKey: ParsedBridgeKey | null;
  voice: string | null;
  voiceKey: string | null;
  role: string | null;
  roleKey: string | null;
  /** Chord symbols verbatim as written, capped per section. */
  chords: string[];
  /** Chord identities, aligned with chords. */
  chordIdentities: string[];
  /** Chords stated before the cap. */
  statedChordCount: number;
  chordsTruncated: boolean;
  startBar: number | null;
  startBeat: number | null;
  startSeconds: number | null;
  /** Channels this section states anything in. */
  channels: {
    wording: boolean;
    length: boolean;
    harmony: boolean;
    delivery: boolean;
  };
}

export interface UnreadBridgeInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: BridgeSection[];
  unread: UnreadBridgeInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

/** Identity key for kind-level sequence work; customs stay distinct. */
function kindKeyOf(section: BridgeSection): string {
  return section.kind === "custom" || section.kind === "unlabeled"
    ? `${section.kind}:${section.labelKey}`
    : section.kind;
}

const CHORUS_LIKE: ReadonlySet<SectionKindName> = new Set([
  "chorus",
  "hook",
  "refrain",
]);

function renderGiven(input: BridgeInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  return input.label ?? input.kind ?? "(empty object)";
}

function normalize(input: readonly BridgeInput[] | string): Normalized {
  const given: readonly BridgeInput[] =
    typeof input === "string" ? parseBridgeText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_BRIDGE_SECTIONS;
  const read = truncated ? given.slice(0, MAX_BRIDGE_SECTIONS) : given;
  const sections: BridgeSection[] = [];
  const unread: UnreadBridgeInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_BRIDGE_SECTIONS} sections was counted, not read; ` +
        "the reading is capped there.",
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
  const counted = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0) return value;
    noteUnusable(field);
    return null;
  };
  let countMismatches = 0;
  let unreadableKeys = 0;

  read.forEach((entry, index) => {
    let object: BridgeSectionObject | null;
    if (typeof entry === "string") {
      object = parseSectionChunk(entry);
      if (object === null) {
        unread.push({
          index,
          given: entry,
          reason: "an empty label states no section",
        });
        return;
      }
    } else if (typeof entry === "number") {
      unread.push({
        index,
        given: String(entry),
        reason: "a bare number states no section label",
      });
      return;
    } else {
      object = entry;
    }
    const text = (object.text ?? "").trim();
    let label = (object.label ?? object.kind ?? "").trim();
    if (label === "" && text === "") {
      unread.push({
        index,
        given: renderGiven(entry),
        reason: "no label, kind, or wording was stated for this section",
      });
      return;
    }
    if (label === "") label = "(unlabeled)";
    const classified = classifySectionLabel(label);
    let kind = classified.kind;
    let kindSource: BridgeSection["kindSource"] = "label";
    if (object.kind !== undefined) {
      kind = classifySectionLabel(object.kind).kind;
      kindSource = "stated";
    } else if ((object.label ?? "").trim() === "") {
      kind = "unlabeled";
    }
    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_BRIDGE_SECTIONS
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }
    let intensity: number | null = null;
    if (object.intensity !== undefined) {
      if (Number.isFinite(object.intensity)) intensity = object.intensity;
      else noteUnusable("intensity");
    }
    const lines = bridgeLinesOf(text);
    const allWords = normalizeBridgeWords(text);
    const words = allWords.slice(0, MAX_BRIDGE_WORDS_PER_SECTION);
    const statedLines = counted(object.lines, "lines");
    const statedWords = counted(object.words, "words");
    if (
      (statedLines !== null && lines.length > 0 &&
        statedLines !== lines.length) ||
      (statedWords !== null && allWords.length > 0 &&
        statedWords !== allWords.length)
    ) {
      countMismatches += 1;
    }
    const keyText = (object.key ?? "").trim();
    const parsedKey = keyText === "" ? null : parseBridgeKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_BRIDGE_CHORDS_PER_SECTION);
    const voice = (object.voice ?? "").trim();
    const role = (object.role ?? "").trim();
    const bars = positive(object.bars, "bars");
    const beats = positive(object.beats, "beats");
    const durationSeconds = positive(
      object.durationSeconds,
      "durationSeconds",
    );
    sections.push({
      index,
      label,
      labelKey: identityKey(label).replace(/[:.]+$/, ""),
      kind,
      kindSource,
      variant: classified.variant,
      isBridge: kind === "bridge",
      middleEightLabel: isMiddleEightLabel(label),
      text,
      lines,
      words,
      statedWordCount: allWords.length,
      wordsTruncated: allWords.length > words.length,
      bars,
      beats,
      durationSeconds,
      lineCount: lines.length > 0 ? lines.length : statedLines,
      wordCount: allWords.length > 0 ? allWords.length : statedWords,
      lineCountSource:
        lines.length > 0 ? "wording" : statedLines !== null ? "stated" : null,
      wordCountSource:
        allWords.length > 0
          ? "wording"
          : statedWords !== null
            ? "stated"
            : null,
      repeatCount,
      intensity,
      bpm: positive(object.bpm, "bpm"),
      key: keyText === "" ? null : keyText,
      parsedKey,
      voice: voice === "" ? null : voice,
      voiceKey: voice === "" ? null : identityKey(voice),
      role: role === "" ? null : role,
      roleKey: role === "" ? null : identityKey(role),
      chords,
      chordIdentities: chords.map(chordIdentityOf),
      statedChordCount: statedChords.length,
      chordsTruncated: statedChords.length > chords.length,
      startBar: positive(object.startBar, "startBar"),
      startBeat: counted(object.startBeat, "startBeat"),
      startSeconds: counted(object.startSeconds, "startSeconds"),
      channels: {
        wording: allWords.length > 0,
        length: bars !== null || beats !== null || durationSeconds !== null,
        harmony: keyText !== "" || statedChords.length > 0,
        delivery: intensity !== null || voice !== "" || role !== "",
      },
    });
  });

  for (const [field, count] of unusable) {
    assumptions.push(
      `${count} stated ${field} value${count === 1 ? " was" : "s were"} ` +
        "not usable as a length or count and read as unstated.",
    );
  }
  if (countMismatches > 0) {
    assumptions.push(
      `${countMismatches} section${countMismatches === 1 ? "" : "s"} stated ` +
        "line or word counts beside wording that counts differently; " +
        "the wording's own count is the one read, and the stated " +
        "count is not carried.",
    );
  }
  if (unreadableKeys > 0) {
    assumptions.push(
      `${unreadableKeys} stated key${unreadableKeys === 1 ? "" : "s"} ` +
        "could not be read as a tonic and mode and are kept verbatim " +
        "only; key relations beside them are unstated.",
    );
  }
  return { sections, unread, assumptions, truncated, requestedSections };
}

interface ResolvedOptions {
  bpm: number | null;
  beatsPerBar: number | null;
  songBars: number | null;
  songBeats: number | null;
  songDurationSeconds: number | null;
  assumptions: string[];
}

function resolveOptions(options: BridgeOptions): ResolvedOptions {
  const assumptions: string[] = [];
  const positiveOption = (
    value: number | undefined,
    name: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    assumptions.push(
      `The stated ${name} option was not usable as a positive number ` +
        "and was set aside.",
    );
    return null;
  };
  let beatsPerBar = positiveOption(options.beatsPerBar, "beatsPerBar");
  if (options.timeSignature !== undefined) {
    const parsed = parseTimeSignature(options.timeSignature);
    if (parsed === null) {
      assumptions.push(
        `The stated time signature "${options.timeSignature}" could not ` +
          "be read and was set aside.",
      );
    } else if (beatsPerBar === null) {
      beatsPerBar = parsed.numerator;
    }
  }
  return {
    bpm: positiveOption(options.bpm, "bpm"),
    beatsPerBar,
    songBars: positiveOption(options.songBars, "songBars"),
    songBeats: positiveOption(options.songBeats, "songBeats"),
    songDurationSeconds: positiveOption(
      options.songDurationSeconds,
      "songDurationSeconds",
    ),
    assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export interface BridgeKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface BridgeContext {
  kindUses: BridgeKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonBridgeCount: number;
  /** Chorus, hook, and refrain sections, counted together. */
  chorusLikeCount: number;
  chorusCount: number;
  verseCount: number;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
}

function buildContext(sections: readonly BridgeSection[]): BridgeContext {
  const byKind = new Map<SectionKindName, BridgeKindUse>();
  const kindOrder: SectionKindName[] = [];
  for (const section of sections) {
    let use = byKind.get(section.kind);
    if (use === undefined) {
      use = { kind: section.kind, count: 0, playedCount: 0, labels: [] };
      byKind.set(section.kind, use);
      kindOrder.push(section.kind);
    }
    use.count += 1;
    use.playedCount += section.repeatCount;
    if (!use.labels.includes(section.label)) use.labels.push(section.label);
  }
  const countOf = (kind: SectionKindName) => byKind.get(kind)?.count ?? 0;
  return {
    kindUses: kindOrder.map((kind) => byKind.get(kind) as BridgeKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonBridgeCount: sections.filter((s) => !s.isBridge).length,
    chorusLikeCount: sections.filter((s) => CHORUS_LIKE.has(s.kind)).length,
    chorusCount: countOf("chorus"),
    verseCount: countOf("verse"),
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
  };
}

/* ------------------------------------------------------------------ */
/* Placement                                                           */
/* ------------------------------------------------------------------ */

export type BridgeZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function bridgeZoneOf(positionShare: number): BridgeZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface NeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface NearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the bridge. */
  sectionsBetween: number;
}

export interface BridgePlacement {
  /** 0-based order among the bridges. */
  bridgeOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Written sections before / after this bridge. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last is
   * 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: BridgeZone | null;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: NeighborRef | null;
  next: NeighborRef | null;
  nearestChorusLikeBefore: NearestKindRef | null;
  nearestChorusLikeAfter: NearestKindRef | null;
  nearestVerseBefore: NearestKindRef | null;
  nearestVerseAfter: NearestKindRef | null;
  chorusLikeBefore: number;
  chorusLikeAfter: number;
  versesBefore: number;
  versesAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this bridge, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole.
   */
  playedBarsBefore: number | null;
  playedBeatsBefore: number | null;
  playedSecondsBefore: number | null;
  /**
   * Stated start as a share of the stated song length, where both
   * were stated. startBar counts from bar 1, so its elapsed share
   * is (startBar − 1) over songBars.
   */
  startShareOfSongBars: number | null;
  startShareOfSongBeats: number | null;
  startShareOfSongSeconds: number | null;
}

export interface BridgeGap {
  fromBridgeOrdinal: number;
  toBridgeOrdinal: number;
  /** Written sections standing between the two bridges. */
  sectionsBetween: number;
  playedSectionsBetween: number;
  /** Played bars between; null unless every section between states bars. */
  playedBarsBetween: number | null;
}

export interface PlacementReading {
  bridges: BridgePlacement[];
  firstBridgeSectionIndex: number | null;
  lastBridgeSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<BridgeZone, number>;
  gaps: BridgeGap[];
  /** Adjacent bridge pairs with no section between them. */
  consecutivePairs: number;
  /** Bridges over chorus-like sections; null when there are none. */
  bridgesPerChorusLike: number | null;
}

function neighborRef(section: BridgeSection | undefined): NeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly BridgeSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: BridgeSection) => boolean,
): NearestKindRef | null {
  for (let i = at + direction; i >= 0 && i < sections.length; i += direction) {
    if (matches(sections[i])) {
      return {
        sectionIndex: sections[i].index,
        label: sections[i].label,
        sectionsBetween: Math.abs(i - at) - 1,
      };
    }
  }
  return null;
}

function playedLengthBefore(
  sections: readonly BridgeSection[],
  at: number,
  pick: (section: BridgeSection) => number | null,
): number | null {
  let total = 0;
  for (let i = 0; i < at; i++) {
    const value = pick(sections[i]);
    if (value === null) return null;
    total += value * sections[i].repeatCount;
  }
  return round4(total);
}

function distinctKinds(
  sections: readonly BridgeSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly BridgeSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const bridges: BridgePlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isBridge) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    bridges.push({
      bridgeOrdinal: bridges.length,
      sectionIndex: section.index,
      label: section.label,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : bridgeZoneOf(positionShare),
      playedSectionsBefore: playedBefore,
      playedSectionsAfter: playedTotal - playedBefore - section.repeatCount,
      playedShareBefore:
        playedTotal === 0 ? null : round4(playedBefore / playedTotal),
      previous: neighborRef(sections[at - 1]),
      next: neighborRef(sections[at + 1]),
      nearestChorusLikeBefore: nearestKind(sections, at, -1, (s) =>
        CHORUS_LIKE.has(s.kind),
      ),
      nearestChorusLikeAfter: nearestKind(sections, at, 1, (s) =>
        CHORUS_LIKE.has(s.kind),
      ),
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      nearestVerseAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "verse",
      ),
      chorusLikeBefore: before.filter((s) => CHORUS_LIKE.has(s.kind)).length,
      chorusLikeAfter: after.filter((s) => CHORUS_LIKE.has(s.kind)).length,
      versesBefore: before.filter((s) => s.kind === "verse").length,
      versesAfter: after.filter((s) => s.kind === "verse").length,
      kindsBefore: distinctKinds(before),
      kindsAfter: distinctKinds(after),
      playedBarsBefore: playedLengthBefore(sections, at, (s) => s.bars),
      playedBeatsBefore: playedLengthBefore(sections, at, (s) => s.beats),
      playedSecondsBefore: playedLengthBefore(
        sections, at, (s) => s.durationSeconds,
      ),
      startShareOfSongBars:
        section.startBar !== null && resolved.songBars !== null
          ? round4((section.startBar - 1) / resolved.songBars)
          : null,
      startShareOfSongBeats:
        section.startBeat !== null && resolved.songBeats !== null
          ? round4(section.startBeat / resolved.songBeats)
          : null,
      startShareOfSongSeconds:
        section.startSeconds !== null &&
        resolved.songDurationSeconds !== null
          ? round4(section.startSeconds / resolved.songDurationSeconds)
          : null,
    });
  });
  const bridgeAts = sections
    .map((section, at) => (section.isBridge ? at : -1))
    .filter((at) => at >= 0);
  const gaps: BridgeGap[] = [];
  for (let i = 1; i < bridgeAts.length; i++) {
    const between = sections.slice(bridgeAts[i - 1] + 1, bridgeAts[i]);
    gaps.push({
      fromBridgeOrdinal: i - 1,
      toBridgeOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      playedBarsBetween: between.every((s) => s.bars !== null)
        ? round4(
            between.reduce(
              (sum, s) => sum + (s.bars as number) * s.repeatCount, 0,
            ),
          )
        : null,
    });
  }
  const zoneCounts: Record<BridgeZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const bridge of bridges) {
    if (bridge.zone !== null) zoneCounts[bridge.zone] += 1;
  }
  const chorusLike = sections.filter((s) => CHORUS_LIKE.has(s.kind)).length;
  return {
    bridges,
    firstBridgeSectionIndex: bridges[0]?.sectionIndex ?? null,
    lastBridgeSectionIndex: bridges[bridges.length - 1]?.sectionIndex ?? null,
    firstPositionShare: bridges[0]?.positionShare ?? null,
    lastPositionShare: bridges[bridges.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    bridgesPerChorusLike:
      chorusLike === 0 ? null : round4(bridges.length / chorusLike),
  };
}

/* ------------------------------------------------------------------ */
/* Length                                                              */
/* ------------------------------------------------------------------ */

export type BridgeMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

export interface BridgeMeasure {
  unit: BridgeMeasureUnit;
  /** Sections / bridges stating this measure. */
  statedSections: number;
  statedBridges: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Sum over sections stating it — the known part, labeled as such. */
  knownTotal: number;
  knownBridgeTotal: number;
  /** Known sums with stated repeats expanded. */
  playedKnownTotal: number;
  playedKnownBridgeTotal: number;
  /** Whole-song total; null unless every section states the measure. */
  total: number | null;
  /** Bridge total; null unless every bridge states the measure. */
  bridgeTotal: number | null;
  playedBridgeTotal: number | null;
  /** Known bridge sum over the known total, where both exist. */
  bridgeShareOfKnown: number | null;
  /** Bridge total over song total, where both are whole. */
  bridgeShareOfTotal: number | null;
  meanSection: number | null;
  meanBridge: number | null;
  meanNonBridge: number | null;
  medianSection: number | null;
  medianBridge: number | null;
  minBridge: number | null;
  maxBridge: number | null;
  /** Mean bridge over mean section / chorus-like / verse, as stated. */
  bridgeVsMeanSection: number | null;
  bridgeVsMeanChorusLike: number | null;
  bridgeVsMeanVerse: number | null;
  /** Stated bridge values in sequence order. */
  bridgeValues: number[];
}

export interface DerivedBridgeSeconds {
  bridgeOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface LengthReading {
  measures: Record<BridgeMeasureUnit, BridgeMeasure>;
  /**
   * Bridge seconds where they can be read: a stated duration as
   * stated, else stated beats (or bars at a stated beats-per-bar)
   * at the section's stated tempo or the stated option tempo.
   * Bridges with no route to seconds are absent, not estimated.
   */
  bridgeSeconds: DerivedBridgeSeconds[];
  middleEight: {
    /** Bridges whose label as written is a middle-eight spelling. */
    labeledCount: number;
    /** Bridges stating exactly eight bars. */
    eightBarCount: number;
    bridgesStatingBars: number;
    /** Eight-bar bridges over bridges stating bars, where any do. */
    eightBarShareOfStated: number | null;
  };
}

const MEASURE_PICK: Record<
  BridgeMeasureUnit,
  (section: BridgeSection) => number | null
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

function buildMeasure(
  sections: readonly BridgeSection[],
  unit: BridgeMeasureUnit,
): BridgeMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const bridges = stated.filter((s) => s.isBridge);
  const nonBridges = stated.filter((s) => !s.isBridge);
  const bridgeCount = sections.filter((s) => s.isBridge).length;
  const sum = (list: readonly BridgeSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) =>
          total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const values = (list: readonly BridgeSection[]) =>
    list.map((s) => pick(s) as number);
  const complete = sections.length > 0 && stated.length === sections.length;
  const bridgesComplete = bridgeCount > 0 && bridges.length === bridgeCount;
  const knownTotal = sum(stated, false);
  const knownBridgeTotal = sum(bridges, false);
  const meanBridge = mean(values(bridges));
  const rawMeanBridge = meanRaw(values(bridges));
  const ratioTo = (list: readonly BridgeSection[]) => {
    const other = meanRaw(values(list));
    return rawMeanBridge === null || other === null || other === 0
      ? null
      : round4(rawMeanBridge / other);
  };
  return {
    unit,
    statedSections: stated.length,
    statedBridges: bridges.length,
    complete,
    knownTotal,
    knownBridgeTotal,
    playedKnownTotal: sum(stated, true),
    playedKnownBridgeTotal: sum(bridges, true),
    total: complete ? knownTotal : null,
    bridgeTotal: bridgesComplete ? knownBridgeTotal : null,
    playedBridgeTotal: bridgesComplete ? sum(bridges, true) : null,
    bridgeShareOfKnown:
      bridges.length === 0 || knownTotal === 0
        ? null
        : round4(knownBridgeTotal / knownTotal),
    bridgeShareOfTotal:
      complete && bridgesComplete && knownTotal !== 0
        ? round4(knownBridgeTotal / knownTotal)
        : null,
    meanSection: mean(values(stated)),
    meanBridge,
    meanNonBridge: mean(values(nonBridges)),
    medianSection: median(values(stated)),
    medianBridge: median(values(bridges)),
    minBridge: bridges.length === 0 ? null : Math.min(...values(bridges)),
    maxBridge: bridges.length === 0 ? null : Math.max(...values(bridges)),
    bridgeVsMeanSection: ratioTo(stated),
    bridgeVsMeanChorusLike: ratioTo(
      stated.filter((s) => CHORUS_LIKE.has(s.kind)),
    ),
    bridgeVsMeanVerse: ratioTo(stated.filter((s) => s.kind === "verse")),
    bridgeValues: values(bridges),
  };
}

function buildLength(
  sections: readonly BridgeSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = {
    bars: buildMeasure(sections, "bars"),
    beats: buildMeasure(sections, "beats"),
    seconds: buildMeasure(sections, "seconds"),
    lines: buildMeasure(sections, "lines"),
    words: buildMeasure(sections, "words"),
  };
  const bridgeSeconds: DerivedBridgeSeconds[] = [];
  let bridgeOrdinal = -1;
  for (const section of sections) {
    if (!section.isBridge) continue;
    bridgeOrdinal += 1;
    if (section.durationSeconds !== null) {
      bridgeSeconds.push({
        bridgeOrdinal,
        sectionIndex: section.index,
        seconds: section.durationSeconds,
        source: "stated",
      });
      continue;
    }
    const bpm = section.bpm ?? resolved.bpm;
    if (bpm === null) continue;
    if (section.beats !== null) {
      bridgeSeconds.push({
        bridgeOrdinal,
        sectionIndex: section.index,
        seconds: round4((section.beats / bpm) * 60),
        source: "beats-at-stated-tempo",
      });
    } else if (section.bars !== null && resolved.beatsPerBar !== null) {
      bridgeSeconds.push({
        bridgeOrdinal,
        sectionIndex: section.index,
        seconds: round4(
          (section.bars * resolved.beatsPerBar * 60) / bpm,
        ),
        source: "bars-at-stated-tempo",
      });
    }
  }
  const bridges = sections.filter((s) => s.isBridge);
  const statingBars = bridges.filter((s) => s.bars !== null);
  const eightBar = statingBars.filter((s) => s.bars === 8);
  return {
    measures,
    bridgeSeconds,
    middleEight: {
      labeledCount: bridges.filter((s) => s.middleEightLabel).length,
      eightBarCount: eightBar.length,
      bridgesStatingBars: statingBars.length,
      eightBarShareOfStated:
        statingBars.length === 0
          ? null
          : round4(eightBar.length / statingBars.length),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface BridgeWordUse {
  word: string;
  /** Occurrences across the wording counted. */
  count: number;
  /** Section indices the word appears in, in order. */
  sections: number[];
}

export interface BridgePhraseUse {
  phrase: string;
  wordLength: number;
  count: number;
  sections: number[];
}

export interface BridgeWordingDetail {
  bridgeOrdinal: number;
  sectionIndex: number;
  /** Normalized words read in this bridge. */
  words: number;
  distinctWords: number;
  lines: number;
  wordsPerLine: number | null;
  longestLineWords: number | null;
  shortestLineWords: number | null;
  openingLine: string | null;
  closingLine: string | null;
  /**
   * Distinct words of this bridge that appear in no stated
   * non-bridge wording, and their share of its distinct words.
   * Both null where the bridge states no wording or the rest of
   * the song states none to compare against.
   */
  novelDistinctWords: number | null;
  novelWordShare: number | null;
  /** Words occurring at least twice inside this bridge. */
  repeatedDistinctWords: number;
  /** Opening words shared with the previous section's wording. */
  commonOpeningWithPrevious: number | null;
  /** Closing words shared with the next section's wording. */
  commonClosingWithNext: number | null;
}

export interface WordingReading {
  sectionsWithText: number;
  bridgesWithText: number;
  /** Normalized words read, caps applied. */
  totalBridgeWords: number;
  totalNonBridgeWords: number;
  distinctBridgeWords: number;
  distinctNonBridgeWords: number;
  /**
   * Distinct bridge words appearing in no stated non-bridge
   * wording. Empty with a null share where either side states no
   * wording — absence of a comparison, not a claim of novelty.
   */
  bridgeOnlyWordCount: number;
  bridgeOnlyWords: BridgeWordUse[];
  sharedWordCount: number;
  sharedWords: BridgeWordUse[];
  nonBridgeOnlyWordCount: number;
  /** Bridge-only distinct words over distinct bridge words. */
  novelWordShare: number | null;
  /** Bridge word occurrences whose word is bridge-only, over all. */
  novelTokenShare: number | null;
  /** Words occurring at least twice across bridge wording. */
  repeatedWords: BridgeWordUse[];
  repeatedWordCount: number;
  repeatedPhrases: BridgePhraseUse[];
  repeatedPhraseCount: number;
  searchedPhraseLengths: number[];
  phraseCountingTruncated: boolean;
  perBridge: BridgeWordingDetail[];
}

function wordUses(
  sections: readonly BridgeSection[],
): Map<string, BridgeWordUse> {
  const uses = new Map<string, BridgeWordUse>();
  for (const section of sections) {
    for (const word of section.words) {
      let use = uses.get(word);
      if (use === undefined) {
        use = { word, count: 0, sections: [] };
        uses.set(word, use);
      }
      use.count += 1;
      if (!use.sections.includes(section.index)) {
        use.sections.push(section.index);
      }
    }
  }
  return uses;
}

function sortedUses(uses: Iterable<BridgeWordUse>): BridgeWordUse[] {
  return [...uses].sort(
    (a, b) => b.count - a.count || a.word.localeCompare(b.word),
  );
}

function buildWording(
  sections: readonly BridgeSection[],
  requestedLengths: readonly number[],
): WordingReading {
  const bridges = sections.filter((s) => s.isBridge);
  const nonBridges = sections.filter((s) => !s.isBridge);
  const bridgeUses = wordUses(bridges);
  const nonBridgeUses = wordUses(nonBridges);
  const totalBridgeWords = bridges.reduce((sum, s) => sum + s.words.length, 0);
  const totalNonBridgeWords = nonBridges.reduce(
    (sum, s) => sum + s.words.length, 0,
  );
  const comparable = totalBridgeWords > 0 && totalNonBridgeWords > 0;
  const bridgeOnly = comparable
    ? sortedUses(
        [...bridgeUses.values()].filter(
          (use) => !nonBridgeUses.has(use.word),
        ),
      )
    : [];
  const shared = comparable
    ? sortedUses(
        [...bridgeUses.values()].filter((use) => nonBridgeUses.has(use.word)),
      )
    : [];
  const novelTokens = bridgeOnly.reduce((sum, use) => sum + use.count, 0);
  const repeated = sortedUses(
    [...bridgeUses.values()].filter((use) => use.count >= 2),
  );

  const searchedPhraseLengths = [
    ...new Set(
      requestedLengths.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  const phraseUses = new Map<string, BridgePhraseUse>();
  let phrasePositions = 0;
  let phraseCountingTruncated = false;
  for (const section of bridges) {
    for (const length of searchedPhraseLengths) {
      for (let i = 0; i + length <= section.words.length; i++) {
        if (phrasePositions >= MAX_BRIDGE_PHRASE_WORDS_READ) {
          phraseCountingTruncated = true;
          break;
        }
        phrasePositions += 1;
        const phrase = section.words.slice(i, i + length).join(" ");
        const key = `${length}:${phrase}`;
        let use = phraseUses.get(key);
        if (use === undefined) {
          use = { phrase, wordLength: length, count: 0, sections: [] };
          phraseUses.set(key, use);
        }
        use.count += 1;
        if (!use.sections.includes(section.index)) {
          use.sections.push(section.index);
        }
      }
      if (phraseCountingTruncated) break;
    }
    if (phraseCountingTruncated) break;
  }
  const repeatedPhrases = [...phraseUses.values()]
    .filter((use) => use.count >= 2)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.wordLength - a.wordLength ||
        a.phrase.localeCompare(b.phrase),
    );

  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const perBridge: BridgeWordingDetail[] = bridges.map(
    (section, bridgeOrdinal) => {
      const at = atOf.get(section.index) as number;
      const distinct = new Set(section.words);
      const lineWordCounts = section.lines.map(
        (line) => normalizeBridgeWords(line).length,
      );
      const novel =
        section.words.length === 0 || totalNonBridgeWords === 0
          ? null
          : [...distinct].filter((word) => !nonBridgeUses.has(word)).length;
      const counts = new Map<string, number>();
      for (const word of section.words) {
        counts.set(word, (counts.get(word) ?? 0) + 1);
      }
      const previous = sections[at - 1];
      const next = sections[at + 1];
      return {
        bridgeOrdinal,
        sectionIndex: section.index,
        words: section.words.length,
        distinctWords: distinct.size,
        lines: section.lines.length,
        wordsPerLine:
          section.lines.length === 0
            ? null
            : round4(section.words.length / section.lines.length),
        longestLineWords:
          lineWordCounts.length === 0 ? null : Math.max(...lineWordCounts),
        shortestLineWords:
          lineWordCounts.length === 0 ? null : Math.min(...lineWordCounts),
        openingLine: section.lines[0] ?? null,
        closingLine: section.lines[section.lines.length - 1] ?? null,
        novelDistinctWords: novel,
        novelWordShare:
          novel === null || distinct.size === 0
            ? null
            : round4(novel / distinct.size),
        repeatedDistinctWords: [...counts.values()].filter(
          (count) => count >= 2,
        ).length,
        commonOpeningWithPrevious:
          previous === undefined ||
          previous.words.length === 0 ||
          section.words.length === 0
            ? null
            : commonOpeningWords(previous.words, section.words),
        commonClosingWithNext:
          next === undefined ||
          next.words.length === 0 ||
          section.words.length === 0
            ? null
            : commonClosingWords(section.words, next.words),
      };
    },
  );

  return {
    sectionsWithText: sections.filter((s) => s.words.length > 0).length,
    bridgesWithText: bridges.filter((s) => s.words.length > 0).length,
    totalBridgeWords,
    totalNonBridgeWords,
    distinctBridgeWords: bridgeUses.size,
    distinctNonBridgeWords: nonBridgeUses.size,
    bridgeOnlyWordCount: bridgeOnly.length,
    bridgeOnlyWords: bridgeOnly.slice(0, MAX_BRIDGE_WORDS_LISTED),
    sharedWordCount: shared.length,
    sharedWords: shared.slice(0, MAX_BRIDGE_WORDS_LISTED),
    nonBridgeOnlyWordCount: comparable
      ? [...nonBridgeUses.keys()].filter((word) => !bridgeUses.has(word))
          .length
      : 0,
    novelWordShare:
      comparable && bridgeUses.size > 0
        ? round4(bridgeOnly.length / bridgeUses.size)
        : null,
    novelTokenShare:
      comparable && totalBridgeWords > 0
        ? round4(novelTokens / totalBridgeWords)
        : null,
    repeatedWords: repeated.slice(0, MAX_BRIDGE_WORDS_LISTED),
    repeatedWordCount: repeated.length,
    repeatedPhrases: repeatedPhrases.slice(0, MAX_BRIDGE_PHRASES_LISTED),
    repeatedPhraseCount: repeatedPhrases.length,
    searchedPhraseLengths,
    phraseCountingTruncated,
    perBridge,
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: stated key and chords                                      */
/* ------------------------------------------------------------------ */

export interface BridgeKeyDetail {
  bridgeOrdinal: number;
  sectionIndex: number;
  stated: string | null;
  parsed: ParsedBridgeKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  /** Semitones up from the previous section's tonic, 0–11. */
  tonicShiftFromPrevious: number | null;
  tonicShiftToNext: number | null;
}

export interface BridgeChordUse {
  identity: string;
  /** Spellings as written, in first-appearance order. */
  symbols: string[];
  count: number;
  bridgeCount: number;
  nonBridgeCount: number;
  sections: number[];
}

export interface BridgeChordDetail {
  bridgeOrdinal: number;
  sectionIndex: number;
  chords: string[];
  distinctChords: number;
  /** Symbols whose chord appears in no stated non-bridge chords. */
  newSymbols: string[];
  sharedSymbols: string[];
  openingChord: string | null;
  closingChord: string | null;
  /** Opening chord identity matches the previous section's closing. */
  openingMatchesPreviousClosing: boolean | null;
  /** Closing chord identity matches the next section's opening. */
  closingMatchesNextOpening: boolean | null;
}

export interface HarmonyReading {
  statedKeySections: number;
  statedKeyBridges: number;
  /** Distinct parsed keys as written, with their stated forms. */
  distinctKeys: {
    key: string;
    statedForms: string[];
    count: number;
    bridgeCount: number;
  }[];
  perBridgeKey: BridgeKeyDetail[];
  /** Bridges whose parsed key differs in tonic or mode from before. */
  bridgesWithKeyChangeFromPrevious: number;
  bridgesWithSameKeyAsPrevious: number;
  statedChordSections: number;
  statedChordBridges: number;
  totalBridgeChords: number;
  distinctBridgeChordCount: number;
  bridgeOnlyChordCount: number;
  bridgeOnlyChords: BridgeChordUse[];
  sharedChordCount: number;
  sharedChords: BridgeChordUse[];
  /** Chord symbols the chord table could not read, kept verbatim. */
  unparsedChords: { symbol: string; count: number }[];
  perBridgeChords: BridgeChordDetail[];
}

function buildHarmony(sections: readonly BridgeSection[]): HarmonyReading {
  const bridges = sections.filter((s) => s.isBridge);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const keyGroups = new Map<
    string,
    { key: string; statedForms: string[]; count: number; bridgeCount: number }
  >();
  for (const section of sections) {
    if (section.parsedKey === null || section.key === null) continue;
    let group = keyGroups.get(section.parsedKey.key);
    if (group === undefined) {
      group = {
        key: section.parsedKey.key,
        statedForms: [],
        count: 0,
        bridgeCount: 0,
      };
      keyGroups.set(section.parsedKey.key, group);
    }
    group.count += 1;
    if (section.isBridge) group.bridgeCount += 1;
    if (!group.statedForms.includes(section.key)) {
      group.statedForms.push(section.key);
    }
  }
  const perBridgeKey: BridgeKeyDetail[] = bridges.map(
    (section, bridgeOrdinal) => {
      const at = atOf.get(section.index) as number;
      const previous = sections[at - 1]?.parsedKey ?? null;
      const next = sections[at + 1]?.parsedKey ?? null;
      return {
        bridgeOrdinal,
        sectionIndex: section.index,
        stated: section.key,
        parsed: section.parsedKey,
        relationToPrevious: keyRelationOf(previous, section.parsedKey),
        relationToNext: keyRelationOf(section.parsedKey, next),
        tonicShiftFromPrevious:
          previous === null || section.parsedKey === null
            ? null
            : intervalSemitones(
                previous.tonicPitchClass,
                section.parsedKey.tonicPitchClass,
              ),
        tonicShiftToNext:
          next === null || section.parsedKey === null
            ? null
            : intervalSemitones(
                section.parsedKey.tonicPitchClass,
                next.tonicPitchClass,
              ),
      };
    },
  );

  const chordUses = new Map<string, BridgeChordUse>();
  const unparsed = new Map<string, number>();
  for (const section of sections) {
    section.chords.forEach((symbol, i) => {
      const identity = section.chordIdentities[i];
      if (parseChordSymbol(symbol.replace(/♭/g, "b").replace(/♯/g, "#")) === null) {
        unparsed.set(symbol, (unparsed.get(symbol) ?? 0) + 1);
      }
      let use = chordUses.get(identity);
      if (use === undefined) {
        use = {
          identity,
          symbols: [],
          count: 0,
          bridgeCount: 0,
          nonBridgeCount: 0,
          sections: [],
        };
        chordUses.set(identity, use);
      }
      use.count += 1;
      if (section.isBridge) use.bridgeCount += 1;
      else use.nonBridgeCount += 1;
      if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      if (!use.sections.includes(section.index)) {
        use.sections.push(section.index);
      }
    });
  }
  const bridgeChordUses = [...chordUses.values()].filter(
    (use) => use.bridgeCount > 0,
  );
  const comparable =
    bridges.some((s) => s.chords.length > 0) &&
    sections.some((s) => !s.isBridge && s.chords.length > 0);
  const byCount = (a: BridgeChordUse, b: BridgeChordUse) =>
    b.count - a.count || a.identity.localeCompare(b.identity);
  const bridgeOnlyChords = comparable
    ? bridgeChordUses.filter((use) => use.nonBridgeCount === 0).sort(byCount)
    : [];
  const sharedChords = comparable
    ? bridgeChordUses.filter((use) => use.nonBridgeCount > 0).sort(byCount)
    : [];
  const nonBridgeIdentities = new Set(
    [...chordUses.values()]
      .filter((use) => use.nonBridgeCount > 0)
      .map((use) => use.identity),
  );
  const perBridgeChords: BridgeChordDetail[] = bridges.map(
    (section, bridgeOrdinal) => {
      const at = atOf.get(section.index) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      const newSymbols: string[] = [];
      const sharedSymbols: string[] = [];
      section.chords.forEach((symbol, i) => {
        const list = nonBridgeIdentities.has(section.chordIdentities[i])
          ? sharedSymbols
          : newSymbols;
        if (!list.includes(symbol)) list.push(symbol);
      });
      return {
        bridgeOrdinal,
        sectionIndex: section.index,
        chords: [...section.chords],
        distinctChords: new Set(section.chordIdentities).size,
        newSymbols: comparable ? newSymbols : [],
        sharedSymbols: comparable ? sharedSymbols : [],
        openingChord: section.chords[0] ?? null,
        closingChord: section.chords[section.chords.length - 1] ?? null,
        openingMatchesPreviousClosing:
          previous === undefined ||
          previous.chordIdentities.length === 0 ||
          section.chordIdentities.length === 0
            ? null
            : previous.chordIdentities[previous.chordIdentities.length - 1] ===
              section.chordIdentities[0],
        closingMatchesNextOpening:
          next === undefined ||
          next.chordIdentities.length === 0 ||
          section.chordIdentities.length === 0
            ? null
            : section.chordIdentities[section.chordIdentities.length - 1] ===
              next.chordIdentities[0],
      };
    },
  );

  return {
    statedKeySections: sections.filter((s) => s.key !== null).length,
    statedKeyBridges: bridges.filter((s) => s.key !== null).length,
    distinctKeys: [...keyGroups.values()].sort(
      (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    ),
    perBridgeKey,
    bridgesWithKeyChangeFromPrevious: perBridgeKey.filter(
      (detail) =>
        detail.relationToPrevious === "different-tonic" ||
        detail.relationToPrevious === "same-tonic-mode-differs",
    ).length,
    bridgesWithSameKeyAsPrevious: perBridgeKey.filter(
      (detail) =>
        detail.relationToPrevious === "same-as-written" ||
        detail.relationToPrevious === "enharmonic-tonic",
    ).length,
    statedChordSections: sections.filter((s) => s.chords.length > 0).length,
    statedChordBridges: bridges.filter((s) => s.chords.length > 0).length,
    totalBridgeChords: bridges.reduce((sum, s) => sum + s.chords.length, 0),
    distinctBridgeChordCount: bridgeChordUses.length,
    bridgeOnlyChordCount: bridgeOnlyChords.length,
    bridgeOnlyChords: bridgeOnlyChords.slice(0, MAX_BRIDGE_CHORDS_LISTED),
    sharedChordCount: sharedChords.length,
    sharedChords: sharedChords.slice(0, MAX_BRIDGE_CHORDS_LISTED),
    unparsedChords: [...unparsed.entries()]
      .map(([symbol, count]) => ({ symbol, count }))
      .sort((a, b) => b.count - a.count || a.symbol.localeCompare(b.symbol)),
    perBridgeChords,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: intensity, tempo, voice, role                             */
/* ------------------------------------------------------------------ */

export type ContrastDirection = "rising" | "falling" | "same" | "unstated";

export interface NumericContrastDetail {
  bridgeOrdinal: number;
  sectionIndex: number;
  value: number | null;
  deltaFromPrevious: number | null;
  deltaToNext: number | null;
  deltaFromNonBridgeMean: number | null;
  directionFromPrevious: ContrastDirection;
  directionToNext: ContrastDirection;
}

export interface NumericContrast {
  statedSections: number;
  statedBridges: number;
  bridgeMean: number | null;
  nonBridgeMean: number | null;
  /** Bridge mean minus non-bridge mean, where both are stated. */
  difference: number | null;
  ratio: number | null;
  perBridge: NumericContrastDetail[];
  bridgesRisingFromPrevious: number;
  bridgesFallingFromPrevious: number;
  bridgesSameAsPrevious: number;
}

function directionOf(delta: number | null): ContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

function buildNumericContrast(
  sections: readonly BridgeSection[],
  pick: (section: BridgeSection) => number | null,
): NumericContrast {
  const bridges = sections.filter((s) => s.isBridge);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const bridgeValues = bridges
    .map(pick)
    .filter((v): v is number => v !== null);
  const nonBridgeValues = sections
    .filter((s) => !s.isBridge)
    .map(pick)
    .filter((v): v is number => v !== null);
  const rawBridgeMean = meanRaw(bridgeValues);
  const rawNonBridgeMean = meanRaw(nonBridgeValues);
  const bridgeMean = mean(bridgeValues);
  const nonBridgeMean = mean(nonBridgeValues);
  const perBridge: NumericContrastDetail[] = bridges.map(
    (section, bridgeOrdinal) => {
      const at = atOf.get(section.index) as number;
      const value = pick(section);
      const previous = sections[at - 1] ? pick(sections[at - 1]) : null;
      const next = sections[at + 1] ? pick(sections[at + 1]) : null;
      const deltaFromPrevious =
        value === null || previous === null
          ? null
          : round4(value - previous);
      const deltaToNext =
        value === null || next === null ? null : round4(next - value);
      return {
        bridgeOrdinal,
        sectionIndex: section.index,
        value,
        deltaFromPrevious,
        deltaToNext,
        deltaFromNonBridgeMean:
          value === null || nonBridgeMean === null
            ? null
            : round4(value - nonBridgeMean),
        directionFromPrevious: directionOf(deltaFromPrevious),
        directionToNext: directionOf(deltaToNext),
      };
    },
  );
  return {
    statedSections: sections.filter((s) => pick(s) !== null).length,
    statedBridges: bridgeValues.length,
    bridgeMean,
    nonBridgeMean,
    difference:
      rawBridgeMean === null || rawNonBridgeMean === null
        ? null
        : round4(rawBridgeMean - rawNonBridgeMean),
    ratio:
      rawBridgeMean === null ||
      rawNonBridgeMean === null ||
      rawNonBridgeMean === 0
        ? null
        : round4(rawBridgeMean / rawNonBridgeMean),
    perBridge,
    bridgesRisingFromPrevious: perBridge.filter(
      (d) => d.directionFromPrevious === "rising",
    ).length,
    bridgesFallingFromPrevious: perBridge.filter(
      (d) => d.directionFromPrevious === "falling",
    ).length,
    bridgesSameAsPrevious: perBridge.filter(
      (d) => d.directionFromPrevious === "same",
    ).length,
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

export interface AttributionContrast {
  statedBridges: number;
  /** Distinct values stated on bridges, verbatim, in order. */
  bridgeValues: string[];
  perBridge: {
    bridgeOrdinal: number;
    sectionIndex: number;
    value: string | null;
    relationToPrevious: AttributionRelation;
    relationToNext: AttributionRelation;
    /** Value appears on no stated non-bridge section. */
    newToSong: boolean | null;
  }[];
  bridgesWithNewValue: number;
}

function buildAttributionContrast(
  sections: readonly BridgeSection[],
  pick: (section: BridgeSection) => string | null,
  pickKey: (section: BridgeSection) => string | null,
): AttributionContrast {
  const bridges = sections.filter((s) => s.isBridge);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const nonBridgeKeys = new Set(
    sections
      .filter((s) => !s.isBridge)
      .map(pickKey)
      .filter((key): key is string => key !== null),
  );
  const relation = (
    a: string | null,
    b: string | null,
  ): AttributionRelation =>
    a === null || b === null ? "unstated" : a === b ? "same" : "different";
  const perBridge = bridges.map((section, bridgeOrdinal) => {
    const at = atOf.get(section.index) as number;
    const key = pickKey(section);
    return {
      bridgeOrdinal,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: relation(
        sections[at - 1] ? pickKey(sections[at - 1]) : null,
        key,
      ),
      relationToNext: relation(
        key,
        sections[at + 1] ? pickKey(sections[at + 1]) : null,
      ),
      newToSong:
        key === null || nonBridgeKeys.size === 0
          ? null
          : !nonBridgeKeys.has(key),
    };
  });
  const bridgeValues: string[] = [];
  for (const section of bridges) {
    const value = pick(section);
    if (value !== null && !bridgeValues.includes(value)) {
      bridgeValues.push(value);
    }
  }
  return {
    statedBridges: bridges.filter((s) => pick(s) !== null).length,
    bridgeValues,
    perBridge,
    bridgesWithNewValue: perBridge.filter((d) => d.newToSong === true)
      .length,
  };
}

export interface ContrastReading {
  intensity: NumericContrast;
  bpm: NumericContrast;
  voice: AttributionContrast;
  role: AttributionContrast;
}

function buildContrast(sections: readonly BridgeSection[]): ContrastReading {
  return {
    intensity: buildNumericContrast(sections, (s) => s.intensity),
    bpm: buildNumericContrast(sections, (s) => s.bpm),
    voice: buildAttributionContrast(
      sections, (s) => s.voice, (s) => s.voiceKey,
    ),
    role: buildAttributionContrast(
      sections, (s) => s.role, (s) => s.roleKey,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* What follows the bridge                                             */
/* ------------------------------------------------------------------ */

export interface BridgeFollowDetail {
  bridgeOrdinal: number;
  sectionIndex: number;
  next: NeighborRef | null;
  /**
   * The next section's kind identity (custom labels distinct)
   * appeared before this bridge: a return. Null at the close.
   */
  nextIsReturn: boolean | null;
  /** The next section's kind identity first appears after the bridge. */
  nextIsFirstAppearance: boolean | null;
  /** The next section is the last chorus-like section of the song. */
  nextIsFinalChorusLike: boolean;
  sectionsAfter: number;
  chorusLikeAfter: number;
  versesAfter: number;
  /** Kinds whose first appearance falls after this bridge. */
  kindsFirstAppearingAfter: SectionKindName[];
}

export interface FollowReading {
  perBridge: BridgeFollowDetail[];
  nextKindCounts: { kind: SectionKindName; count: number }[];
  bridgesFollowedByChorusLike: number;
  bridgesFollowedByVerse: number;
  bridgesFollowedByBridge: number;
  bridgesAtClose: number;
  bridgesFollowedByReturn: number;
  bridgesFollowedByFirstAppearance: number;
  bridgesBeforeFinalChorusLike: number;
}

function buildFollow(sections: readonly BridgeSection[]): FollowReading {
  const bridges = sections.filter((s) => s.isBridge);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const lastChorusLikeAt = sections.reduce(
    (last, section, at) => (CHORUS_LIKE.has(section.kind) ? at : last),
    -1,
  );
  const firstAppearanceAt = new Map<string, number>();
  sections.forEach((section, at) => {
    const key = kindKeyOf(section);
    if (!firstAppearanceAt.has(key)) firstAppearanceAt.set(key, at);
  });
  const perBridge: BridgeFollowDetail[] = bridges.map(
    (section, bridgeOrdinal) => {
      const at = atOf.get(section.index) as number;
      const next = sections[at + 1];
      const after = sections.slice(at + 1);
      const kindsFirstAppearingAfter: SectionKindName[] = [];
      after.forEach((later, offset) => {
        if (
          firstAppearanceAt.get(kindKeyOf(later)) === at + 1 + offset &&
          !kindsFirstAppearingAfter.includes(later.kind)
        ) {
          kindsFirstAppearingAfter.push(later.kind);
        }
      });
      return {
        bridgeOrdinal,
        sectionIndex: section.index,
        next: neighborRef(next),
        nextIsReturn:
          next === undefined
            ? null
            : (firstAppearanceAt.get(kindKeyOf(next)) as number) < at,
        nextIsFirstAppearance:
          next === undefined
            ? null
            : firstAppearanceAt.get(kindKeyOf(next)) === at + 1,
        nextIsFinalChorusLike: at + 1 === lastChorusLikeAt,
        sectionsAfter: after.length,
        chorusLikeAfter: after.filter((s) => CHORUS_LIKE.has(s.kind)).length,
        versesAfter: after.filter((s) => s.kind === "verse").length,
        kindsFirstAppearingAfter,
      };
    },
  );
  const nextKindCounts = new Map<SectionKindName, number>();
  for (const detail of perBridge) {
    if (detail.next !== null) {
      nextKindCounts.set(
        detail.next.kind,
        (nextKindCounts.get(detail.next.kind) ?? 0) + 1,
      );
    }
  }
  return {
    perBridge,
    nextKindCounts: [...nextKindCounts.entries()]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind)),
    bridgesFollowedByChorusLike: perBridge.filter(
      (d) => d.next !== null && CHORUS_LIKE.has(d.next.kind),
    ).length,
    bridgesFollowedByVerse: perBridge.filter(
      (d) => d.next?.kind === "verse",
    ).length,
    bridgesFollowedByBridge: perBridge.filter(
      (d) => d.next?.kind === "bridge",
    ).length,
    bridgesAtClose: perBridge.filter((d) => d.next === null).length,
    bridgesFollowedByReturn: perBridge.filter((d) => d.nextIsReturn === true)
      .length,
    bridgesFollowedByFirstAppearance: perBridge.filter(
      (d) => d.nextIsFirstAppearance === true,
    ).length,
    bridgesBeforeFinalChorusLike: perBridge.filter(
      (d) => d.nextIsFinalChorusLike,
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Later bridges against the first                                     */
/* ------------------------------------------------------------------ */

export type BridgeWordingRelation =
  | "exact"
  | "normalized-exact"
  | "variant"
  | "different"
  | "unstated";

export interface BridgeReturn {
  bridgeOrdinal: number;
  sectionIndex: number;
  label: string;
  /**
   * Wording against the first bridge: exact text, the same
   * normalized words under different case or punctuation, a
   * variant (at least half of the smaller distinct-word set is
   * shared), different wording, or unstated on either side. The
   * first bridge is the comparison reference by order, not a
   * claim that it is the original form.
   */
  wordingRelation: BridgeWordingRelation;
  wordEditDistance: number | null;
  sharedDistinctWords: number | null;
  /** Shared distinct words over the union, where both state wording. */
  distinctWordJaccard: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  barsDelta: number | null;
  beatsDelta: number | null;
  secondsDelta: number | null;
  lineDelta: number | null;
  wordDelta: number | null;
  keyRelation: KeyRelation;
  sharedChordCount: number | null;
  chordJaccard: number | null;
  intensityDelta: number | null;
  bpmDelta: number | null;
  sameVoice: boolean | null;
  sameRole: boolean | null;
}

function delta(
  later: number | null,
  first: number | null,
): number | null {
  return later === null || first === null ? null : round4(later - first);
}

function jaccard(first: ReadonlySet<string>, later: ReadonlySet<string>) {
  if (first.size === 0 || later.size === 0) return null;
  const shared = [...later].filter((item) => first.has(item)).length;
  return round4(shared / (first.size + later.size - shared));
}

function buildBridgeReturns(
  sections: readonly BridgeSection[],
): BridgeReturn[] {
  const bridges = sections.filter((s) => s.isBridge);
  if (bridges.length === 0) return [];
  const first = bridges[0];
  const firstDistinct = new Set(first.words);
  const firstChords = new Set(first.chordIdentities);
  return bridges.map((section, bridgeOrdinal) => {
    const distinct = new Set(section.words);
    const wordingStated = first.words.length > 0 && section.words.length > 0;
    const sharedDistinct = wordingStated
      ? [...distinct].filter((word) => firstDistinct.has(word)).length
      : null;
    let wordingRelation: BridgeWordingRelation;
    if (!wordingStated) wordingRelation = "unstated";
    else if (bridgeOrdinal === 0) wordingRelation = "exact";
    else if (
      section.lines.join("\n") === first.lines.join("\n")
    ) {
      wordingRelation = "exact";
    } else if (section.words.join(" ") === first.words.join(" ")) {
      wordingRelation = "normalized-exact";
    } else if (
      sharedDistinct !== null &&
      sharedDistinct >= Math.min(firstDistinct.size, distinct.size) / 2
    ) {
      wordingRelation = "variant";
    } else {
      wordingRelation = "different";
    }
    const chords = new Set(section.chordIdentities);
    return {
      bridgeOrdinal,
      sectionIndex: section.index,
      label: section.label,
      wordingRelation,
      wordEditDistance: wordingStated
        ? wordEditDistance(first.words, section.words)
        : null,
      sharedDistinctWords: sharedDistinct,
      distinctWordJaccard: wordingStated
        ? jaccard(firstDistinct, distinct)
        : null,
      commonOpeningWords: wordingStated
        ? commonOpeningWords(first.words, section.words)
        : null,
      commonClosingWords: wordingStated
        ? commonClosingWords(first.words, section.words)
        : null,
      barsDelta: delta(section.bars, first.bars),
      beatsDelta: delta(section.beats, first.beats),
      secondsDelta: delta(section.durationSeconds, first.durationSeconds),
      lineDelta: delta(section.lineCount, first.lineCount),
      wordDelta: delta(section.wordCount, first.wordCount),
      keyRelation: keyRelationOf(first.parsedKey, section.parsedKey),
      sharedChordCount:
        firstChords.size === 0 || chords.size === 0
          ? null
          : [...chords].filter((chord) => firstChords.has(chord)).length,
      chordJaccard: jaccard(firstChords, chords),
      intensityDelta: delta(section.intensity, first.intensity),
      bpmDelta: delta(section.bpm, first.bpm),
      sameVoice:
        first.voiceKey === null || section.voiceKey === null
          ? null
          : first.voiceKey === section.voiceKey,
      sameRole:
        first.roleKey === null || section.roleKey === null
          ? null
          : first.roleKey === section.roleKey,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedBridgeShape {
  id: string;
  name: string;
  /** The operational definition a match satisfies, in plain words. */
  description: string;
}

/**
 * Named shapes this module can recognize, each by an exact
 * definition over the stated sequence. A match names a shape the
 * sequence has; traditions draw these boundaries differently, and
 * every match is listed.
 */
export const NAMED_BRIDGE_SHAPES: readonly NamedBridgeShape[] = [
  { id: "no-bridge-stated", name: "no bridge stated",
    description: "sections are stated and none is labeled bridge or middle eight" },
  { id: "single-bridge", name: "single bridge",
    description: "exactly one bridge section is stated" },
  { id: "multiple-bridges", name: "multiple bridges",
    description: "at least two bridge sections are stated" },
  { id: "consecutive-bridges", name: "consecutive bridges",
    description: "two bridges stand with no section between them" },
  { id: "bridge-opens", name: "bridge opens",
    description: "the first stated section is a bridge" },
  { id: "bridge-closes", name: "bridge closes",
    description: "the last stated section is a bridge" },
  { id: "bridge-in-middle-third", name: "bridge in the middle third",
    description: "a bridge's position share over the written sequence falls in the middle third" },
  { id: "bridge-between-chorus-like", name: "bridge between chorus-like sections",
    description: "a bridge stands immediately between two chorus, hook, or refrain sections" },
  { id: "bridge-before-final-chorus-like", name: "bridge before the final chorus-like section",
    description: "the section after a bridge is the last chorus, hook, or refrain section stated" },
  { id: "bridge-after-two-chorus-like", name: "bridge after two chorus-like sections",
    description: "exactly two chorus, hook, or refrain sections stand before a bridge" },
  { id: "bridge-followed-by-first-appearance", name: "bridge followed by a first appearance",
    description: "the section after a bridge is the first appearance of its kind in the sequence" },
  { id: "eight-bar-bridge", name: "eight-bar bridge",
    description: "a bridge states exactly eight bars" },
  { id: "every-bridge-eight-bars", name: "every bridge eight bars",
    description: "every bridge states its bars and each states exactly eight" },
  { id: "middle-eight-label", name: "middle-eight label",
    description: "a bridge is labeled middle eight as written, whatever its stated length" },
  { id: "bridge-words-all-new", name: "bridge words all new",
    description: "bridge and non-bridge wording are both stated and no bridge word appears in the non-bridge wording" },
  { id: "bridge-words-all-shared", name: "bridge words all shared",
    description: "bridge and non-bridge wording are both stated and every bridge word appears in the non-bridge wording" },
  { id: "key-change-into-bridge", name: "key change into the bridge",
    description: "a bridge's stated key differs in tonic or mode from the previous section's stated key" },
  { id: "same-key-through-bridge", name: "same key through the bridge",
    description: "the previous section, a bridge, and the next section state one tonic and mode between them" },
  { id: "intensity-peak-at-bridge", name: "intensity peak at the bridge",
    description: "a bridge's stated intensity stands above every stated non-bridge intensity" },
  { id: "intensity-valley-at-bridge", name: "intensity valley at the bridge",
    description: "a bridge's stated intensity stands below every stated non-bridge intensity" },
  { id: "bridge-returns-exact-wording", name: "bridge returns in exact wording",
    description: "a later bridge carries the first bridge's normalized words" },
  { id: "every-bridge-varies-wording", name: "every bridge varies the wording",
    description: "at least two bridges state wording and no later bridge repeats the first bridge's normalized words" },
];

function buildShapes(
  sections: readonly BridgeSection[],
  placement: PlacementReading,
  length: LengthReading,
  wording: WordingReading,
  harmony: HarmonyReading,
  follow: FollowReading,
  returns: readonly BridgeReturn[],
): NamedBridgeShape[] {
  if (sections.length === 0) return [];
  const bridges = sections.filter((s) => s.isBridge);
  const matches = new Set<string>();
  if (bridges.length === 0) matches.add("no-bridge-stated");
  if (bridges.length === 1) matches.add("single-bridge");
  if (bridges.length >= 2) matches.add("multiple-bridges");
  if (placement.consecutivePairs > 0) matches.add("consecutive-bridges");
  if (sections[0].isBridge) matches.add("bridge-opens");
  if (sections[sections.length - 1].isBridge) matches.add("bridge-closes");
  if (placement.bridges.some((b) => b.zone === "middle-third")) {
    matches.add("bridge-in-middle-third");
  }
  if (
    placement.bridges.some(
      (b) =>
        b.previous !== null &&
        b.next !== null &&
        CHORUS_LIKE.has(b.previous.kind) &&
        CHORUS_LIKE.has(b.next.kind),
    )
  ) {
    matches.add("bridge-between-chorus-like");
  }
  if (follow.bridgesBeforeFinalChorusLike > 0) {
    matches.add("bridge-before-final-chorus-like");
  }
  if (placement.bridges.some((b) => b.chorusLikeBefore === 2)) {
    matches.add("bridge-after-two-chorus-like");
  }
  if (follow.bridgesFollowedByFirstAppearance > 0) {
    matches.add("bridge-followed-by-first-appearance");
  }
  if (length.middleEight.eightBarCount > 0) {
    matches.add("eight-bar-bridge");
  }
  if (
    bridges.length > 0 &&
    length.middleEight.bridgesStatingBars === bridges.length &&
    length.middleEight.eightBarCount === bridges.length
  ) {
    matches.add("every-bridge-eight-bars");
  }
  if (length.middleEight.labeledCount > 0) matches.add("middle-eight-label");
  if (wording.novelWordShare === 1) matches.add("bridge-words-all-new");
  if (wording.novelWordShare === 0) matches.add("bridge-words-all-shared");
  if (harmony.bridgesWithKeyChangeFromPrevious > 0) {
    matches.add("key-change-into-bridge");
  }
  const sameKeyThrough = sections.some((section, at) => {
    if (!section.isBridge || section.parsedKey === null) return false;
    const previous = sections[at - 1]?.parsedKey ?? null;
    const next = sections[at + 1]?.parsedKey ?? null;
    const same = (other: ParsedBridgeKey | null) =>
      other !== null &&
      other.tonicPitchClass === section.parsedKey?.tonicPitchClass &&
      other.mode === section.parsedKey?.mode;
    return same(previous) && same(next);
  });
  if (sameKeyThrough) matches.add("same-key-through-bridge");
  const bridgeIntensities = bridges
    .map((s) => s.intensity)
    .filter((v): v is number => v !== null);
  const nonBridgeIntensities = sections
    .filter((s) => !s.isBridge)
    .map((s) => s.intensity)
    .filter((v): v is number => v !== null);
  if (
    bridgeIntensities.length > 0 &&
    nonBridgeIntensities.length > 0 &&
    Math.max(...bridgeIntensities) > Math.max(...nonBridgeIntensities)
  ) {
    matches.add("intensity-peak-at-bridge");
  }
  if (
    bridgeIntensities.length > 0 &&
    nonBridgeIntensities.length > 0 &&
    Math.min(...bridgeIntensities) < Math.min(...nonBridgeIntensities)
  ) {
    matches.add("intensity-valley-at-bridge");
  }
  const laterReturns = returns.slice(1);
  if (
    laterReturns.some(
      (r) =>
        r.wordingRelation === "exact" ||
        r.wordingRelation === "normalized-exact",
    )
  ) {
    matches.add("bridge-returns-exact-wording");
  }
  if (
    bridges.length >= 2 &&
    laterReturns.every(
      (r) =>
        r.wordingRelation === "variant" || r.wordingRelation === "different",
    )
  ) {
    matches.add("every-bridge-varies-wording");
  }
  return NAMED_BRIDGE_SHAPES.filter((shape) => matches.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface BridgeReading {
  /** Sections the caller supplied, before any cap. */
  requestedSections: number;
  truncated: boolean;
  sections: BridgeSection[];
  /** The bridge sections, in sequence order. */
  bridges: BridgeSection[];
  unread: UnreadBridgeInput[];
  sectionCount: number;
  bridgeCount: number;
  /** Sections as played when stated repeats are expanded. */
  expandedSectionCount: number;
  expandedBridgeCount: number;
  context: BridgeContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  follow: FollowReading;
  /** Each bridge against the first stated bridge. */
  returns: BridgeReturn[];
  /** Named shapes matched exactly, all of them. */
  shapes: NamedBridgeShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeBridge(
  input: readonly BridgeInput[] | string,
  options: BridgeOptions = {},
): BridgeReading {
  const normalized = normalize(input);
  const { sections, unread, truncated, requestedSections } = normalized;
  const resolved = resolveOptions(options);
  const assumptions = [...resolved.assumptions, ...normalized.assumptions];
  const bridges = sections.filter((s) => s.isBridge);
  const requestedLengths = options.phraseWordLengths ?? [2, 3, 4];
  const context = buildContext(sections);
  const placement = buildPlacement(sections, resolved);
  const length = buildLength(sections, resolved);
  const wording = buildWording(sections, requestedLengths);
  const setAside = requestedLengths.filter(
    (n) => !wording.searchedPhraseLengths.includes(n),
  );
  if (setAside.length > 0) {
    assumptions.push(
      `Phrase lengths ${setAside.join(", ")} sit outside 2–8 words ` +
        "and were set aside.",
    );
  }
  if (wording.phraseCountingTruncated) {
    assumptions.push(
      `Repeated phrases were counted over the first ` +
        `${MAX_BRIDGE_PHRASE_WORDS_READ} phrase positions read; later ` +
        "bridge wording was counted in the word totals only.",
    );
  }
  const truncatedWords = sections.filter((s) => s.wordsTruncated).length;
  if (truncatedWords > 0) {
    assumptions.push(
      `${truncatedWords} section${truncatedWords === 1 ? "" : "s"} carried ` +
        `more than ${MAX_BRIDGE_WORDS_PER_SECTION} words; wording ` +
        "comparisons read the words kept, and stated word counts " +
        "carry the whole.",
    );
  }
  const truncatedChords = sections.filter((s) => s.chordsTruncated).length;
  if (truncatedChords > 0) {
    assumptions.push(
      `${truncatedChords} section${truncatedChords === 1 ? "" : "s"} stated ` +
        `more than ${MAX_BRIDGE_CHORDS_PER_SECTION} chords; chord ` +
        "comparisons read the chords kept.",
    );
  }
  if (
    bridges.some((s) => s.words.length > 0) &&
    !sections.some((s) => !s.isBridge && s.words.length > 0)
  ) {
    assumptions.push(
      "No non-bridge wording was stated, so which bridge words are " +
        "new to the song was not read.",
    );
  }
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const follow = buildFollow(sections);
  const returns = buildBridgeReturns(sections);
  const shapes = buildShapes(
    sections, placement, length, wording, harmony, follow, returns,
  );
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedBridgeCount = bridges.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );

  let label: string;
  if (sections.length === 0) {
    label = "No sections to read; unread input is counted as given.";
  } else if (bridges.length === 0) {
    label =
      `${sections.length} stated ` +
      `${sections.length === 1 ? "section" : "sections"} and no section ` +
      "labeled bridge; nothing was promoted to a bridge by position " +
      "or wording.";
  } else {
    const first = placement.bridges[0];
    const firstSection = bridges[0];
    label =
      `${sections.length} stated sections with ${bridges.length} ` +
      `${bridges.length === 1 ? "bridge" : "bridges"}; the first, ` +
      `"${firstSection.label}", stands at position ` +
      `${first.sectionsBefore + 1} of ${sections.length}` +
      (firstSection.bars !== null
        ? ` stating ${firstSection.bars} ` +
          `${firstSection.bars === 1 ? "bar" : "bars"}`
        : "") +
      (first.previous !== null && first.next !== null
        ? `, between ${first.previous.label} and ${first.next.label}`
        : first.previous !== null
          ? `, after ${first.previous.label} at the close`
          : first.next !== null
            ? `, opening before ${first.next.label}`
            : "") +
      (shapes.length > 0
        ? `; the sequence matches ${shapes.map((s) => s.name).join(", ")}`
        : "") +
      "; placement and contrast are described, not graded.";
  }

  return {
    requestedSections,
    truncated,
    sections,
    bridges,
    unread,
    sectionCount: sections.length,
    bridgeCount: bridges.length,
    expandedSectionCount,
    expandedBridgeCount,
    context,
    placement,
    length,
    wording,
    harmony,
    contrast,
    follow,
    returns,
    shapes,
    assumptions,
    label,
  };
}

/** Shorter names for describeBridge. */
export const describeBridgeDepth = describeBridge;
export const describeSongBridge = describeBridge;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedBridge {
  sections: BridgeSectionObject[];
  unread: UnreadBridgeInput[];
  /** True when an expansion listed fewer sections than counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(section: BridgeSection): BridgeSectionObject {
  const object: BridgeSectionObject = { label: section.label };
  if (section.kindSource === "stated") object.kind = section.kind;
  if (section.text !== "") object.text = section.text;
  if (section.bars !== null) object.bars = section.bars;
  if (section.beats !== null) object.beats = section.beats;
  if (section.durationSeconds !== null) {
    object.durationSeconds = section.durationSeconds;
  }
  if (section.lineCountSource === "stated" && section.lineCount !== null) {
    object.lines = section.lineCount;
  }
  if (section.wordCountSource === "stated" && section.wordCount !== null) {
    object.words = section.wordCount;
  }
  if (section.repeatCount !== 1) object.repeatCount = section.repeatCount;
  if (section.intensity !== null) object.intensity = section.intensity;
  if (section.bpm !== null) object.bpm = section.bpm;
  if (section.key !== null) object.key = section.key;
  if (section.voice !== null) object.voice = section.voice;
  if (section.role !== null) object.role = section.role;
  if (section.chords.length > 0) object.chords = [...section.chords];
  if (section.startBar !== null) object.startBar = section.startBar;
  if (section.startBeat !== null) object.startBeat = section.startBeat;
  if (section.startSeconds !== null) {
    object.startSeconds = section.startSeconds;
  }
  return object;
}

/**
 * Expand stated repeats into played sections: a section stated
 * with repeatCount 2 becomes two sections, each without a repeat
 * of its own. Listing is capped; the description carries the exact
 * count.
 */
export function expandBridgeRepeats(
  input: readonly BridgeInput[] | string,
): TransformedBridge {
  const reading = describeBridge(input);
  const sections: BridgeSectionObject[] = [];
  for (const section of reading.sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (sections.length >= MAX_EXPANDED_BRIDGE_SECTIONS) break;
      const object = toObject(section);
      delete object.repeatCount;
      sections.push(object);
    }
    if (sections.length >= MAX_EXPANDED_BRIDGE_SECTIONS) break;
  }
  const truncated = reading.expandedSectionCount > sections.length;
  return {
    sections,
    unread: reading.unread,
    truncated,
    description:
      `${reading.sectionCount} written sections expand to ` +
      `${reading.expandedSectionCount} played sections, ` +
      `${reading.expandedBridgeCount} of them bridge plays` +
      (truncated ? `; the first ${sections.length} are listed` : "") +
      ".",
  };
}

export interface BridgeComparison {
  sectionCounts: [number, number];
  bridgeCounts: [number, number];
  sameBridgeCount: boolean;
  /** First bridge position shares; difference is second − first. */
  firstBridgePositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known bridge bar totals, labeled known where incomplete. */
  knownBridgeBars: {
    first: number;
    second: number;
    difference: number;
  };
  /** Kind after the first bridge on each side. */
  nextKindAfterFirstBridge: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Bridge-only words both readings list, in word order. */
  sharedBridgeOnlyWords: string[];
  /** Named shape ids matched on one side only. */
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  label: string;
}

export function compareBridges(
  first: readonly BridgeInput[] | string,
  second: readonly BridgeInput[] | string,
  options: BridgeOptions = {},
): BridgeComparison {
  const a = describeBridge(first, options);
  const b = describeBridge(second, options);
  const shareA = a.placement.firstPositionShare;
  const shareB = b.placement.firstPositionShare;
  const bOnlyWords = new Set(b.wording.bridgeOnlyWords.map((use) => use.word));
  const sharedBridgeOnlyWords = a.wording.bridgeOnlyWords
    .map((use) => use.word)
    .filter((word) => bOnlyWords.has(word))
    .sort();
  const aShapes = new Set(a.shapes.map((shape) => shape.id));
  const bShapes = new Set(b.shapes.map((shape) => shape.id));
  const label =
    a.bridgeCount === 0 || b.bridgeCount === 0
      ? "One side states no bridge; the other is counted as given, " +
        "and nothing was promoted on either side."
      : a.bridgeCount === b.bridgeCount
        ? `Both sides state ${a.bridgeCount} ` +
          `${a.bridgeCount === 1 ? "bridge" : "bridges"}; placement, ` +
          "length, and wording are compared, not graded."
        : `The first side states ${a.bridgeCount} ` +
          `${a.bridgeCount === 1 ? "bridge" : "bridges"} and the second ` +
          `${b.bridgeCount}; the sequences are compared, not graded.`;
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    bridgeCounts: [a.bridgeCount, b.bridgeCount],
    sameBridgeCount: a.bridgeCount === b.bridgeCount,
    firstBridgePositionShares: {
      first: shareA,
      second: shareB,
      difference:
        shareA === null || shareB === null ? null : round4(shareB - shareA),
    },
    knownBridgeBars: {
      first: a.length.measures.bars.knownBridgeTotal,
      second: b.length.measures.bars.knownBridgeTotal,
      difference: round4(
        b.length.measures.bars.knownBridgeTotal -
          a.length.measures.bars.knownBridgeTotal,
      ),
    },
    nextKindAfterFirstBridge: [
      a.follow.perBridge[0]?.next?.kind ?? null,
      b.follow.perBridge[0]?.next?.kind ?? null,
    ],
    sharedBridgeOnlyWords,
    shapesOnlyFirst: [...aShapes].filter((id) => !bShapes.has(id)),
    shapesOnlySecond: [...bShapes].filter((id) => !aShapes.has(id)),
    label,
  };
}
