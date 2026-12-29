// Rehearsal / memory mode (wave 2, lane 4): spaced retrieval for
// lyrics and monologues — cue -> recall -> reveal, with a cadence
// generated backward from a chosen performance/recording date.
//
// Design rules (docs/PLAN-M10-M15.md §5.5.2, B11/M13-04):
// - Spacing: the gap between sessions is ~10-20% of the retention
//   interval (start -> performance), the meta-analytic sweet spot
//   for spaced retrieval practice. Sessions are laid out backward
//   from the performance date so the final gap lands on the rule.
// - No penalty queues: missed days never produce an overdue state,
//   a catch-up pile, or a score. The cadence simply recomputes from
//   today; past slots are dropped, not queued. A chunk that is
//   "not yet" recalled gets more support (less hiding) at the next
//   scheduled session — never an extra session sooner than the
//   cadence, and feedback is the original text shown neutrally.
// - Progressive hiding: full text -> first words -> first letters
//   -> cue only. Successful recall hides one step more; partial
//   recall holds the level; not-yet reveals one step more support.
// - Pure logic only: no storage, no UI, no clock reads. Every
//   function takes its dates explicitly so fixtures are exact, and
//   every returned value is JSON-serializable for the coordinator
//   to persist (rehearsal: doc id + level + next due + target date,
//   scheduling data only — there is no score field anywhere).

import { CreativeError, countWords, splitLines } from "./core";

// ---------------------------------------------------------------------------
// Chunking: lyrics / monologue text -> recall-sized pieces
// ---------------------------------------------------------------------------

export type RehearsalMode = "lyrics" | "monologue";

/** How much of the target text is visible while recalling. */
export type HidingLevel = "full" | "first-words" | "first-letters" | "cue-only";

/** Neutral recall outcome. Deliberately not a grade or score. */
export type RecallOutcome = "recalled" | "partial" | "not-yet";

export type CueStyle = "previous-line" | "first-words" | "label" | "none";

export interface RehearsalChunk {
  /** Deterministic: position + content hash (edits get a fresh id). */
  id: string;
  /** 0-based position in the piece. */
  index: number;
  /** Section / speaker label governing this chunk, when known. */
  label?: string;
  /** Stage direction or similar context; shown, never memorized. */
  context?: string;
  /** The text to recall, line by line. */
  lines: string[];
  /** lines joined with "\n" — the reveal text, verbatim. */
  text: string;
  /** What prompts recall of this chunk (see CueStyle). */
  cue: string;
  cueStyle: CueStyle;
  /** 0-based stanza (lyrics) / paragraph (monologue) this came from. */
  groupIndex: number;
  /** Source line range in the original text, end exclusive. */
  sourceStartLine: number;
  sourceEndLine: number;
  wordCount: number;
}

export interface ChunkOptions {
  mode?: RehearsalMode;
  /** Max lines (lyrics) or sentences (monologue) per chunk. */
  maxLinesPerChunk?: number;
  /** Max words per chunk; a single over-long line splits at clauses. */
  maxWordsPerChunk?: number;
  cueStyle?: CueStyle;
  /** Words of the previous line used as the cue tail. Default 6. */
  cueWords?: number;
}

const CHUNK_DEFAULTS: Record<
  RehearsalMode,
  { maxLines: number; maxWords: number }
> = {
  lyrics: { maxLines: 4, maxWords: 40 },
  monologue: { maxLines: 4, maxWords: 55 },
};

function clampInt(value: number | undefined, fallback: number, lo: number, hi: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(hi, Math.max(lo, Math.floor(value)));
}

/** FNV-1a hash, base36 — stable chunk identity without a store. */
function contentHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

const SECTION_HEADER =
  /^(verse|pre-?chorus|chorus|hook|bridge|refrain|intro|outro|interlude|breakdown|act|scene|part|chapter)(\s+\d+)?\s*[:.]?$/i;
const BRACKET_HEADER = /^\[(.+)\]$/;
const SCENE_HEADING = /^(INT\.|EXT\.|INT\/EXT\.)\s+.+$/i;
const SPEAKER_LABEL = /^[A-Z][A-Z0-9 .'-]{1,30}$/;
const STAGE_DIRECTION = /^(\(.+\)|\[.+\])$/;

interface RawUnit {
  text: string;
  sourceLine: number;
}

interface RawGroup {
  units: RawUnit[];
  label?: string;
  /** Context (stage direction) attached to the group's first chunk. */
  context?: string;
  groupIndex: number;
}

/** Split a monologue line into sentences, keeping terminators. */
function splitSentences(line: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch !== "." && ch !== "!" && ch !== "?" && ch !== "…") continue;
    // Decimals ("3.5") and ellipses runs are not sentence ends.
    if (ch === "." && /\d/.test(line[i - 1] ?? "") && /\d/.test(line[i + 1] ?? "")) continue;
    let end = i + 1;
    while (end < line.length && ".!?…\"'”’)]".includes(line[end])) end += 1;
    const rest = line.slice(end);
    if (rest.length > 0 && !/^\s/.test(rest)) continue;
    const sentence = line.slice(start, end).trim();
    if (sentence.length > 0) out.push(sentence);
    start = end;
    i = end - 1;
  }
  const tail = line.slice(start).trim();
  if (tail.length > 0) out.push(tail);
  return out.length > 0 ? out : [line.trim()];
}

/** Split one over-long unit at clause marks, then word boundaries. */
function splitLongUnit(unit: RawUnit, maxWords: number): RawUnit[] {
  if (countWords(unit.text) <= maxWords) return [unit];
  const clauses = unit.text
    .split(/(?<=[,;:—–-])\s+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
  const pieces: string[] = [];
  let current = "";
  const pushWords = (text: string) => {
    const words = text.split(/\s+/);
    for (let i = 0; i < words.length; i += maxWords) {
      pieces.push(words.slice(i, i + maxWords).join(" "));
    }
  };
  for (const clause of clauses) {
    if (countWords(clause) > maxWords) {
      if (current) pieces.push(current);
      current = "";
      pushWords(clause);
    } else if (current && countWords(current) + countWords(clause) > maxWords) {
      pieces.push(current);
      current = clause;
    } else {
      current = current ? `${current} ${clause}` : clause;
    }
  }
  if (current) pieces.push(current);
  return pieces.map((text) => ({ text, sourceLine: unit.sourceLine }));
}

/**
 * Chunk lyrics or a monologue into recall-sized pieces.
 *
 * Lyrics: blank lines are stanza breaks; [Verse]/Chorus-style
 * headers become labels, not memorized text; lines pack up to the
 * line/word budget. Monologue: paragraphs split into sentences,
 * ALL-CAPS speaker labels and parenthesized stage directions become
 * label/context, and sentences pack to the budget. Chunk order is
 * always performance order — sequence is part of what is memorized.
 */
export function chunkForRehearsal(
  text: string,
  options: ChunkOptions = {},
): RehearsalChunk[] {
  const mode = options.mode ?? "lyrics";
  const defaults = CHUNK_DEFAULTS[mode];
  const maxLines = clampInt(options.maxLinesPerChunk, defaults.maxLines, 1, 16);
  const maxWords = clampInt(options.maxWordsPerChunk, defaults.maxWords, 5, 200);
  const cueStyle = options.cueStyle ?? "previous-line";
  const cueWords = clampInt(options.cueWords, 6, 1, 12);

  const sourceLines = splitLines(text.replace(/\r\n?/g, "\n"));
  const groups: RawGroup[] = [];
  let sectionLabel: string | undefined;
  let speakerLabel: string | undefined;
  let pendingContext: string | undefined;
  let current: RawGroup | null = null;
  let groupCounter = 0;

  const openGroup = (): RawGroup => {
    if (!current) {
      current = { units: [], groupIndex: groupCounter };
      const label = speakerLabel ?? sectionLabel;
      if (label !== undefined) current.label = label;
      if (pendingContext !== undefined) {
        current.context = pendingContext;
        pendingContext = undefined;
      }
    }
    return current;
  };
  const closeGroup = () => {
    if (current && current.units.length > 0) {
      groups.push(current);
      groupCounter += 1;
    }
    current = null;
  };

  sourceLines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trim();
    if (line.length === 0) {
      closeGroup();
      speakerLabel = undefined;
      return;
    }
    const bracket = BRACKET_HEADER.exec(line);
    if (mode === "lyrics" && bracket) {
      closeGroup();
      sectionLabel = bracket[1].trim();
      return;
    }
    if (SECTION_HEADER.test(line) || SCENE_HEADING.test(line)) {
      closeGroup();
      sectionLabel = line.replace(/[:.]$/, "");
      speakerLabel = undefined;
      return;
    }
    if (mode === "monologue" && SPEAKER_LABEL.test(line) && countWords(line) <= 4) {
      closeGroup();
      speakerLabel = line;
      return;
    }
    if (mode === "monologue" && STAGE_DIRECTION.test(line)) {
      // A direction mid-speech attaches to the next chunk; it is
      // context for delivery, never part of the recall target.
      if (current && current.units.length > 0) closeGroup();
      pendingContext = line;
      return;
    }
    const group = openGroup();
    const units =
      mode === "monologue"
        ? splitSentences(line).map((sentence) => ({ text: sentence, sourceLine: lineIndex }))
        : [{ text: line, sourceLine: lineIndex }];
    for (const unit of units) group.units.push(...splitLongUnit(unit, maxWords));
  });
  closeGroup();

  const chunks: RehearsalChunk[] = [];
  for (const group of groups) {
    let packed: RawUnit[] = [];
    let packedWords = 0;
    let firstInGroup = true;
    const flush = () => {
      if (packed.length === 0) return;
      // Re-join units that shared a source line (monologue sentences).
      const lines: string[] = [];
      let lastSource = -1;
      for (const unit of packed) {
        if (unit.sourceLine === lastSource && lines.length > 0) {
          lines[lines.length - 1] = `${lines[lines.length - 1]} ${unit.text}`;
        } else {
          lines.push(unit.text);
          lastSource = unit.sourceLine;
        }
      }
      const chunkText = lines.join("\n");
      const index = chunks.length;
      const chunk: RehearsalChunk = {
        id: `chunk-${index}-${contentHash(chunkText)}`,
        index,
        lines,
        text: chunkText,
        cue: "",
        cueStyle,
        groupIndex: group.groupIndex,
        sourceStartLine: packed[0].sourceLine,
        sourceEndLine: packed[packed.length - 1].sourceLine + 1,
        wordCount: countWords(chunkText),
      };
      if (group.label !== undefined) chunk.label = group.label;
      if (firstInGroup && group.context !== undefined) chunk.context = group.context;
      chunks.push(chunk);
      firstInGroup = false;
      packed = [];
      packedWords = 0;
    };
    for (const unit of group.units) {
      const words = countWords(unit.text);
      if (
        packed.length > 0 &&
        (packed.length >= maxLines || packedWords + words > maxWords)
      ) {
        flush();
      }
      packed.push(unit);
      packedWords += words;
    }
    flush();
  }

  chunks.forEach((chunk, i) => {
    chunk.cue = buildCue(chunk, chunks[i - 1], cueStyle, cueWords);
  });
  return chunks;
}

function firstWords(text: string, count: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  const head = words.slice(0, count).join(" ");
  return words.length > count ? `${head} …` : head;
}

function buildCue(
  chunk: RehearsalChunk,
  previous: RehearsalChunk | undefined,
  cueStyle: CueStyle,
  cueWords: number,
): string {
  switch (cueStyle) {
    case "none":
      return "";
    case "first-words":
      return firstWords(chunk.lines[0] ?? "", 2);
    case "label":
      return chunk.label ?? firstWords(chunk.lines[0] ?? "", 2);
    case "previous-line": {
      if (!previous) {
        return chunk.label ?? firstWords(chunk.lines[0] ?? "", 2);
      }
      const lastLine = previous.lines[previous.lines.length - 1] ?? "";
      const words = lastLine.split(/\s+/).filter(Boolean);
      if (words.length <= cueWords) return lastLine;
      return `… ${words.slice(words.length - cueWords).join(" ")}`;
    }
  }
}

// ---------------------------------------------------------------------------
// Progressive hiding
// ---------------------------------------------------------------------------

const HIDING_ORDER: readonly HidingLevel[] = [
  "full",
  "first-words",
  "first-letters",
  "cue-only",
];

/**
 * The level after a recall outcome: recalled hides one step more,
 * partial holds, not-yet adds one step of support. Support is not
 * a penalty — it is the scaffold returning until recall is steady.
 */
export function nextHidingLevel(level: HidingLevel, outcome: RecallOutcome): HidingLevel {
  const at = HIDING_ORDER.indexOf(level);
  const delta = outcome === "recalled" ? 1 : outcome === "not-yet" ? -1 : 0;
  const next = Math.min(HIDING_ORDER.length - 1, Math.max(0, at + delta));
  return HIDING_ORDER[next];
}

/**
 * Render target text at a hiding level for the recall phase.
 * "cue-only" masks every word with a fixed-width marker so word
 * length leaks nothing; sentence punctuation stays as phrasing.
 */
export function maskRehearsalText(text: string, level: HidingLevel): string {
  if (level === "full") return text;
  return splitLines(text)
    .map((line) => {
      if (level === "first-words") {
        const words = line.trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) return "";
        return words.length === 1 ? words[0] : `${words[0]} …`;
      }
      return line.replace(/[A-Za-zÀ-ÖØ-öø-ÿ']+/g, (word) => {
        if (level === "cue-only") return "•••";
        // first-letters: keep the initial, mask the rest.
        const letters = word.replace(/'/g, "");
        return letters.length <= 1 ? word : `${word[0]}${"·".repeat(letters.length - 1)}`;
      });
    })
    .join("\n");
}

// ---------------------------------------------------------------------------
// Scheduling backward from the performance date
// ---------------------------------------------------------------------------

export type RehearsalDateInput = number | Date | string;

export type SessionKind = "learn" | "retrieve" | "dress" | "warm-up";

export interface RehearsalSlot {
  index: number;
  /** Epoch ms of the session (start's local time of day). */
  at: number;
  kind: SessionKind;
  /** Whole calendar days before the performance (0 = same day). */
  daysBeforePerformance: number;
  /** Calendar days since the previous slot; 0 for the first. */
  gapDaysFromPrevious: number;
  /** Scaffold suggested for this point in the cadence. */
  suggestedHiding: HidingLevel;
}

export type ScheduleStatus = "scheduled" | "same-day" | "performance-passed";

export interface RehearsalSchedule {
  status: ScheduleStatus;
  startAt: number;
  performanceAt: number;
  /** Calendar days from start to performance (0 = same day). */
  retentionDays: number;
  /** The spacing rule applied: ~gapRatio of retention, whole days. */
  gapDays: number;
  gapRatio: number;
  slots: RehearsalSlot[];
}

export interface ScheduleOptions {
  startAt: RehearsalDateInput;
  performanceAt: RehearsalDateInput;
  /** Fraction of the retention interval per gap, 0.10-0.20. */
  gapRatio?: number;
}

/** Practical ceiling so material stays warm on long horizons. */
export const MAX_GAP_DAYS = 21;
export const DEFAULT_GAP_RATIO = 0.15;
const DAY_MS = 86_400_000;

function toEpochMs(value: RehearsalDateInput, field: string): number {
  const ms =
    value instanceof Date ? value.getTime()
    : typeof value === "number" ? value
    : typeof value === "string" ? Date.parse(value)
    : NaN;
  if (!Number.isFinite(ms)) {
    throw new CreativeError("VALIDATION", `${field} must be a valid date.`);
  }
  return ms;
}

function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Whole calendar days from a's local date to b's local date. */
function calendarDayDiff(aMs: number, bMs: number): number {
  return Math.round((startOfLocalDay(bMs) - startOfLocalDay(aMs)) / DAY_MS);
}

/** Add calendar days, preserving local time of day across DST. */
function addCalendarDays(ms: number, days: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function suggestedHidingFor(slotIndex: number, slotCount: number): HidingLevel {
  if (slotCount <= 1) return "first-words";
  const fraction = slotIndex / (slotCount - 1);
  if (fraction < 0.34) return "first-words";
  if (fraction < 0.75) return "first-letters";
  return "cue-only";
}

/**
 * Build the rehearsal cadence backward from the performance date.
 *
 * gapDays = clamp(round(retentionDays * gapRatio), 1, 21), with
 * gapRatio clamped to the evidence range 0.10-0.20. Slots sit at
 * performance - gap, performance - 2*gap, ... plus the start day
 * itself (the learn session), so every gap — including the final
 * one into the performance — follows the spacing rule. A same-day
 * performance gets one warm-up slot now; a passed performance gets
 * an empty schedule with a neutral status, never an overdue list.
 */
export function planRehearsalSchedule(options: ScheduleOptions): RehearsalSchedule {
  const startAt = toEpochMs(options.startAt, "startAt");
  const performanceAt = toEpochMs(options.performanceAt, "performanceAt");
  const rawRatio = options.gapRatio ?? DEFAULT_GAP_RATIO;
  if (!Number.isFinite(rawRatio)) {
    throw new CreativeError("VALIDATION", "gapRatio must be a number.");
  }
  const gapRatio = Math.min(0.2, Math.max(0.1, rawRatio));
  const retentionDays = calendarDayDiff(startAt, performanceAt);

  if (performanceAt <= startAt || retentionDays < 0) {
    return {
      status: "performance-passed",
      startAt,
      performanceAt,
      retentionDays: Math.max(0, retentionDays),
      gapDays: 0,
      gapRatio,
      slots: [],
    };
  }
  if (retentionDays === 0) {
    return {
      status: "same-day",
      startAt,
      performanceAt,
      retentionDays: 0,
      gapDays: 0,
      gapRatio,
      slots: [
        {
          index: 0,
          at: startAt,
          kind: "warm-up",
          daysBeforePerformance: 0,
          gapDaysFromPrevious: 0,
          suggestedHiding: "first-words",
        },
      ],
    };
  }

  const gapDays = Math.min(
    MAX_GAP_DAYS,
    Math.max(1, Math.round(retentionDays * gapRatio)),
  );
  // Offsets in calendar days from the start day, built backward
  // from the performance so the last gap is exactly gapDays.
  const offsets = new Set<number>([0]);
  for (let back = gapDays; back < retentionDays; back += gapDays) {
    offsets.add(retentionDays - back);
  }
  const sorted = [...offsets].sort((a, b) => a - b);
  const slots: RehearsalSlot[] = sorted.map((offset, index) => ({
    index,
    at: addCalendarDays(startAt, offset),
    kind:
      index === 0 ? "learn"
      : index === sorted.length - 1 && sorted.length >= 3 ? "dress"
      : "retrieve",
    daysBeforePerformance: retentionDays - offset,
    gapDaysFromPrevious: index === 0 ? 0 : offset - sorted[index - 1],
    suggestedHiding: suggestedHidingFor(index, sorted.length),
  }));
  return {
    status: "scheduled",
    startAt,
    performanceAt,
    retentionDays,
    gapDays,
    gapRatio,
    slots,
  };
}

/**
 * Recompute the cadence after time has passed — including missed
 * days. Past slots are dropped, never queued as catch-up work; the
 * spacing rule re-applies to the time that remains, so the result
 * is always a calm future cadence (or the neutral passed state).
 * Before the first slot the schedule is returned unchanged.
 */
export function recomputeRehearsalSchedule(
  schedule: RehearsalSchedule,
  now: RehearsalDateInput,
): RehearsalSchedule {
  const nowMs = toEpochMs(now, "now");
  if (schedule.status === "performance-passed") return { ...schedule, slots: [] };
  const first = schedule.slots[0];
  if (first && nowMs < first.at && calendarDayDiff(nowMs, first.at) > 0) {
    return { ...schedule, slots: schedule.slots.map((s) => ({ ...s })) };
  }
  return planRehearsalSchedule({
    startAt: nowMs,
    performanceAt: schedule.performanceAt,
    gapRatio: schedule.gapRatio,
  });
}

/**
 * Slots still ahead, counting a slot earlier today as today's
 * session (the day is the unit, not the hour). Nothing here is
 * ever labelled overdue — a slot whose day has passed simply
 * leaves the list and the cadence recomputes.
 */
export function upcomingSlots(
  schedule: RehearsalSchedule,
  now: RehearsalDateInput,
): RehearsalSlot[] {
  const today = startOfLocalDay(toEpochMs(now, "now"));
  return schedule.slots.filter((slot) => startOfLocalDay(slot.at) >= today);
}

/** The next session slot (today counts), or undefined when done. */
export function nextSlot(
  schedule: RehearsalSchedule,
  now: RehearsalDateInput,
): RehearsalSlot | undefined {
  return upcomingSlots(schedule, now)[0];
}

/** Neutral one-line summary; no scores, streaks, or overdue talk. */
export function rehearsalScheduleSummary(schedule: RehearsalSchedule): string {
  if (schedule.status === "performance-passed") {
    return "That performance date has passed. Pick a new date whenever you're ready.";
  }
  if (schedule.status === "same-day") {
    return "Performance is today — one warm-up run-through whenever you're ready.";
  }
  const count = schedule.slots.length;
  const noun = count === 1 ? "session" : "sessions";
  return `${count} rehearsal ${noun}, about every ${schedule.gapDays} ${
    schedule.gapDays === 1 ? "day" : "days"
  }, leading up to the performance.`;
}

// ---------------------------------------------------------------------------
// Per-chunk state: level + next session, scheduling data only
// ---------------------------------------------------------------------------

export interface ChunkRehearsalState {
  chunkId: string;
  hidingLevel: HidingLevel;
  /** Next scheduled session for this chunk; absent = performance is next. */
  nextAt?: number;
  lastPracticedAt?: number;
  lastOutcome?: RecallOutcome;
  practiceCount: number;
}

export function initialChunkState(
  chunkId: string,
  hidingLevel: HidingLevel = "first-words",
): ChunkRehearsalState {
  return { chunkId, hidingLevel, practiceCount: 0 };
}

/**
 * Record a recall outcome and place the chunk at its next session.
 * Every outcome lands on the same next scheduled slot — not-yet
 * never pulls a chunk sooner than the cadence (no penalty queue)
 * and recalled never pushes it past the performance. Without a
 * schedule, the next session is one gap after practice.
 */
export function recordChunkOutcome(
  state: ChunkRehearsalState,
  outcome: RecallOutcome,
  practicedAt: RehearsalDateInput,
  schedule?: RehearsalSchedule,
): ChunkRehearsalState {
  const practicedMs = toEpochMs(practicedAt, "practicedAt");
  const next: ChunkRehearsalState = {
    chunkId: state.chunkId,
    hidingLevel: nextHidingLevel(state.hidingLevel, outcome),
    lastPracticedAt: practicedMs,
    lastOutcome: outcome,
    practiceCount: state.practiceCount + 1,
  };
  if (schedule) {
    const practicedDay = startOfLocalDay(practicedMs);
    const slot = schedule.slots.find(
      (s) => startOfLocalDay(s.at) > practicedDay,
    );
    if (slot) next.nextAt = slot.at;
    // No later slot: the performance itself is the next retrieval.
  } else {
    next.nextAt = addCalendarDays(practicedMs, 2);
  }
  return next;
}

export interface SessionQueue {
  /** Chunks for this session, in performance order. */
  chunks: RehearsalChunk[];
  /** Eligible chunks held for a later session by the size cap. */
  deferredCount: number;
  totalEligible: number;
}

/**
 * Build one session's queue: never-practiced chunks plus chunks
 * whose next session is today or earlier, in performance order —
 * never sorted by how long they have waited. The cap keeps a
 * session humane after time away; the rest simply wait for the
 * next session, carrying no overdue state with them.
 */
export function buildSessionQueue(
  chunks: readonly RehearsalChunk[],
  states: ReadonlyMap<string, ChunkRehearsalState> | readonly ChunkRehearsalState[],
  now: RehearsalDateInput,
  options: { maxChunks?: number } = {},
): SessionQueue {
  const maxChunks = clampInt(options.maxChunks, 24, 1, 200);
  const byId: ReadonlyMap<string, ChunkRehearsalState> = Array.isArray(states)
    ? new Map((states as readonly ChunkRehearsalState[]).map((s) => [s.chunkId, s]))
    : (states as ReadonlyMap<string, ChunkRehearsalState>);
  const endOfToday = addCalendarDays(startOfLocalDay(toEpochMs(now, "now")), 1);
  const eligible = chunks.filter((chunk) => {
    const state = byId.get(chunk.id);
    if (!state || state.practiceCount === 0) return true;
    return state.nextAt !== undefined && state.nextAt < endOfToday;
  });
  return {
    chunks: eligible.slice(0, maxChunks),
    deferredCount: Math.max(0, eligible.length - maxChunks),
    totalEligible: eligible.length,
  };
}

/** Earliest future session across chunk states, when one exists. */
export function nextChunkSessionAt(
  states: readonly ChunkRehearsalState[],
  now: RehearsalDateInput,
): number | undefined {
  const today = startOfLocalDay(toEpochMs(now, "now"));
  let earliest: number | undefined;
  for (const state of states) {
    if (state.nextAt === undefined) continue;
    if (startOfLocalDay(state.nextAt) < today) continue;
    if (earliest === undefined || state.nextAt < earliest) earliest = state.nextAt;
  }
  return earliest;
}

/** Rough session length at a speaking pace; a planning aid only. */
export function estimateSessionMinutes(
  chunks: readonly RehearsalChunk[],
  wordsPerMinute = 130,
): number {
  if (chunks.length === 0) return 0;
  const wpm = Math.min(400, Math.max(40, wordsPerMinute));
  const words = chunks.reduce((sum, c) => sum + c.wordCount, 0);
  // Retrieval takes longer than reading: budget two passes per chunk.
  return Math.max(1, Math.ceil(((words / wpm) * 2) + chunks.length * 0.25));
}

// ---------------------------------------------------------------------------
// Session flow: cue -> recall -> reveal, one chunk at a time
// ---------------------------------------------------------------------------

export type RehearsalPhase = "cue" | "recall" | "revealed" | "complete";

export interface RehearsalSessionState {
  chunkIds: string[];
  index: number;
  phase: RehearsalPhase;
  hidingLevel: HidingLevel;
  /** Outcomes recorded this session, by chunk id. No totals, no score. */
  outcomes: Record<string, RecallOutcome>;
}

export type RehearsalAction =
  | { type: "beginRecall" }
  | { type: "reveal" }
  | { type: "mark"; outcome: RecallOutcome }
  | { type: "next" }
  | { type: "previous" }
  | { type: "setHidingLevel"; level: HidingLevel }
  | { type: "restart" };

export function createRehearsalSession(
  chunks: readonly RehearsalChunk[],
  options: { hidingLevel?: HidingLevel } = {},
): RehearsalSessionState {
  return {
    chunkIds: chunks.map((c) => c.id),
    index: 0,
    phase: chunks.length === 0 ? "complete" : "cue",
    hidingLevel: options.hidingLevel ?? "first-words",
    outcomes: {},
  };
}

/**
 * Session reducer. The order is enforced — reveal only follows
 * recall, marking only follows reveal — because retrieval before
 * feedback is the mechanism that makes the practice work. Moving
 * on without marking is always allowed; nothing is owed.
 */
export function rehearsalReducer(
  state: RehearsalSessionState,
  action: RehearsalAction,
): RehearsalSessionState {
  if (state.phase === "complete" && action.type !== "restart") return state;
  switch (action.type) {
    case "beginRecall":
      return state.phase === "cue" ? { ...state, phase: "recall" } : state;
    case "reveal":
      return state.phase === "recall" ? { ...state, phase: "revealed" } : state;
    case "mark": {
      if (state.phase !== "revealed") return state;
      const chunkId = state.chunkIds[state.index];
      if (chunkId === undefined) return state;
      return {
        ...state,
        outcomes: { ...state.outcomes, [chunkId]: action.outcome },
      };
    }
    case "next": {
      if (state.index >= state.chunkIds.length - 1) {
        return { ...state, phase: "complete" };
      }
      return { ...state, index: state.index + 1, phase: "cue" };
    }
    case "previous":
      return state.index === 0
        ? state
        : { ...state, index: state.index - 1, phase: "cue" };
    case "setHidingLevel":
      return { ...state, hidingLevel: action.level };
    case "restart":
      return {
        ...state,
        index: 0,
        phase: state.chunkIds.length === 0 ? "complete" : "cue",
        outcomes: {},
      };
  }
}

export interface RehearsalPrompt {
  chunk: RehearsalChunk;
  phase: RehearsalPhase;
  cue: string;
  /** Masked target during cue/recall; the original text once revealed. */
  displayText: string;
  /** The original text, present only after reveal. */
  revealedText: string | null;
  /** 1-based position for display, e.g. "3 of 12". */
  position: number;
  total: number;
}

/**
 * What the view should show right now. The target text is withheld
 * (null) until the reveal phase so a view cannot leak it early.
 */
export function currentPrompt(
  state: RehearsalSessionState,
  chunks: readonly RehearsalChunk[],
): RehearsalPrompt | null {
  if (state.phase === "complete") return null;
  const chunkId = state.chunkIds[state.index];
  const chunk = chunks.find((c) => c.id === chunkId);
  if (!chunk) return null;
  const revealed = state.phase === "revealed";
  return {
    chunk,
    phase: state.phase,
    cue: chunk.cue,
    displayText: revealed
      ? chunk.text
      : maskRehearsalText(chunk.text, state.hidingLevel),
    revealedText: revealed ? chunk.text : null,
    position: state.index + 1,
    total: state.chunkIds.length,
  };
}

/** Position through the session. Position only — never a score. */
export function rehearsalProgress(state: RehearsalSessionState): {
  position: number;
  total: number;
  remaining: number;
  complete: boolean;
} {
  const total = state.chunkIds.length;
  const complete = state.phase === "complete";
  return {
    position: total === 0 ? 0 : Math.min(state.index + 1, total),
    total,
    remaining: complete ? 0 : Math.max(0, total - state.index - 1),
    complete,
  };
}
