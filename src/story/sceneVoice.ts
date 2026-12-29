// VersoPad wave 3, lane 2 — scene / voice / performance model.
//
// Pure model only: no storage, no DOM, no clock, no randomness. The
// coordinator persists a SceneVoiceDocument beside a document and owns
// undo; views render these derivations. Blocks reference body text by
// `bodyRef` / line range instead of duplicating it, so the same model
// serves a song, a stage play, a country story song, a spoken-word
// piece, a novel scene, or a journal letter without any of those forms
// being the assumed default.
//
// Vocabulary rule (same as story/tree.ts and story/codex.ts): kinds are
// open strings. The *_SUGGESTIONS lists are defaults a picker can offer,
// never a gate — an unknown kind from a genre pack or a newer version is
// carried through sanitizing, never dropped or rewritten. Nothing here
// scores, ranks, or recommends: shares, turns, shifts, and ending
// states are described neutrally, and every state (including an
// ambiguous or undecided ending) is a legitimate resting place.

/* ------------------------------------------------------------------ */
/* Vocabulary                                                          */
/* ------------------------------------------------------------------ */

export const VOICE_KIND_SUGGESTIONS = [
  "character", "narrator", "chorus", "ensemble", "self", "addressee",
  "offstage", "recorded", "custom",
] as const;

export const SCENE_BLOCK_KIND_SUGGESTIONS = [
  "scene", "dialogue", "monologue", "narration", "letter", "chorus",
  "stage-direction", "aside", "refrain", "interlude", "custom",
] as const;

export const MARKER_KIND_SUGGESTIONS = [
  "dialogue", "letter", "perspective-shift", "voice-entry", "voice-exit",
  "scene-change", "time-shift", "custom",
] as const;

export const LETTER_STATES = [
  "draft", "unsent", "sent", "answered", "unanswered", "returned",
  "unknown",
] as const;
export type LetterState = (typeof LETTER_STATES)[number];

export const PERSPECTIVE_PERSONS = [
  "first", "second", "third", "unspecified",
] as const;
export type PerspectivePerson = (typeof PERSPECTIVE_PERSONS)[number];

export interface PerformanceMarkDef {
  kind: string;
  label: string;
  /** Standalone shorthand token, when one is unambiguous. */
  symbol: string | null;
  description: string;
}

/** Built-in performance marks. `kind` stays an open string on a mark, so
 *  a writer/genre pack can add marks this list does not know. */
export const PERFORMANCE_MARK_DEFS: readonly PerformanceMarkDef[] = [
  { kind: "breath", label: "Breath", symbol: "/", description: "Take a breath here." },
  { kind: "pause", label: "Pause", symbol: "//", description: "A held pause." },
  { kind: "long-pause", label: "Long pause", symbol: "///", description: "A longer held pause." },
  { kind: "emphasis", label: "Emphasis", symbol: null, description: "Lean on the following word(s)." },
  { kind: "flat", label: "Flat", symbol: null, description: "Deliver flat / deadpan from here." },
  { kind: "push", label: "Push", symbol: ">", description: "Push forward, pick up energy or tempo." },
  { kind: "hold", label: "Hold", symbol: "_", description: "Hold the note / word." },
  { kind: "whisper", label: "Whisper", symbol: null, description: "Drop to a whisper." },
  { kind: "shout", label: "Shout", symbol: null, description: "Raise to a shout." },
  { kind: "pitch-up", label: "Pitch up", symbol: null, description: "Pitch direction rises." },
  { kind: "pitch-down", label: "Pitch down", symbol: null, description: "Pitch direction falls." },
  { kind: "stop", label: "Stop", symbol: null, description: "Full stop in delivery." },
] as const;

export const PERFORMANCE_MARK_KINDS: readonly string[] =
  PERFORMANCE_MARK_DEFS.map((d) => d.kind);

export interface EndingStateDef {
  kind: string;
  label: string;
  description: string;
}

/** Ending states are descriptive, not a ladder: none is "better". */
export const ENDING_STATE_DEFS: readonly EndingStateDef[] = [
  { kind: "resolved", label: "Resolved", description: "The closing question is answered." },
  { kind: "ambiguous", label: "Ambiguous", description: "Deliberately left open to interpretation." },
  { kind: "cliffhanger", label: "Cliffhanger", description: "Ends mid-tension, continuation implied." },
  { kind: "final-word-event", label: "Final-word event", description: "The last word/line is itself the event." },
  { kind: "circular", label: "Circular", description: "Returns to the opening image, line, or place." },
  { kind: "open", label: "Open", description: "Ends without closing, by design or for now." },
  { kind: "undecided", label: "Undecided", description: "Writer has not chosen an ending state yet." },
] as const;

export const ENDING_STATE_KINDS: readonly string[] =
  ENDING_STATE_DEFS.map((d) => d.kind);

/* ------------------------------------------------------------------ */
/* Core records                                                        */
/* ------------------------------------------------------------------ */

/** A voice/character tag: who is speaking (or being addressed). May link
 *  to a codex entity via `entityId`, but stands alone without one. */
export interface VoiceTag {
  id: string;
  name: string;
  /** Open vocabulary: character/narrator/chorus/ensemble/self/… */
  kind: string;
  aliases: string[];
  notes: string;
  /** Stable palette slot for colour-coding; null = unassigned. */
  colorSlot: number | null;
  /** Optional codex/board entity this voice is the same person as. */
  entityId: string | null;
}

export interface Perspective {
  person: PerspectivePerson;
  /** Open vocabulary: past/present/future/mixed/…; null = unstated. */
  tense: string | null;
  /** Voice the perspective is focalised through, when stated. */
  focalVoiceId: string | null;
  /** Open vocabulary: close/distant/omniscient/…; null = unstated. */
  distance: string | null;
}

export const UNSPECIFIED_PERSPECTIVE: Perspective = {
  person: "unspecified", tense: null, focalVoiceId: null, distance: null,
};

/** Letter frame on a block: who it is to, and where it stands. */
export interface LetterFrame {
  addresseeVoiceId: string | null;
  /** Free-text addressee when there is no voice tag for them. */
  addresseeLabel: string;
  salutation: string;
  signOff: string;
  state: LetterState;
  /** Block holding the reply, when one exists in the document. */
  replyBlockId: string | null;
}

/** One scene/dialogue/letter/… block inside a document. */
export interface SceneBlock {
  id: string;
  /** Open vocabulary: scene/dialogue/monologue/narration/letter/… */
  kind: string;
  title: string;
  /** Fractional sibling rank; blocks sort by (rank, id). */
  rank: number;
  /** Speaking voice; null = unattributed / not spoken. */
  voiceId: string | null;
  /** Who the block is spoken/written to, when stated. */
  addresseeVoiceId: string | null;
  setting: string;
  timeLabel: string;
  perspective: Perspective;
  letter: LetterFrame | null;
  /** Existing section id holding the body text, when there is one. */
  bodyRef: string | null;
  /** 0-based line range in the document body, end exclusive. Both null
   *  when the block is not anchored to lines (e.g. outline-only). */
  startLine: number | null;
  endLine: number | null;
  tags: string[];
  notes: string;
}

/** A point marker on a block: a dialogue start, a letter opening, a
 *  perspective shift, a voice entering/leaving, a scene/time change.
 *  Writer-placed markers and derived ones share the shape; `source`
 *  keeps them distinguishable so derivation never overwrites intent. */
export interface BlockMarker {
  id: string;
  /** Open vocabulary: dialogue/letter/perspective-shift/voice-entry/… */
  kind: string;
  blockId: string;
  /** 0-based document line, when anchored more precisely than the block. */
  line: number | null;
  fromVoiceId: string | null;
  toVoiceId: string | null;
  note: string;
  source: "writer" | "derived";
}

/** A performance mark anchored to a line/column of body text. `column`
 *  is a character offset into the clean line (marks removed), so marks
 *  survive export as a take sheet without cluttering the lyric itself. */
export interface PerformanceMark {
  id: string;
  /** Open vocabulary; PERFORMANCE_MARK_DEFS are the built-ins. */
  kind: string;
  blockId: string | null;
  /** 0-based document line. */
  line: number;
  /** Character offset into the clean line, 0..line length. */
  column: number;
  /** 0-based index of the word the mark lands on/before, when known. */
  wordIndex: number | null;
  /** 1 (light) .. 3 (strong). */
  intensity: 1 | 2 | 3;
  /** Words the mark spans (emphasis/flat/whisper…); null = point mark. */
  spanWords: number | null;
  /** Voice the mark applies to when it differs from the block's. */
  voiceId: string | null;
  note: string;
}

export interface EndingState {
  /** Open vocabulary; ENDING_STATE_DEFS are the built-ins. */
  kind: string;
  note: string;
  /** Voice that has the final word, when that matters. */
  finalVoiceId: string | null;
  finalBlockId: string | null;
}

export interface AlternateEnding {
  id: string;
  title: string;
  state: EndingState;
  /** Blocks that make up this branch (shared trunk blocks excluded). */
  blockIds: string[];
  note: string;
}

/** Ending-state tracking: the current ending plus alternate branches.
 *  Choosing an alternate never deletes the others or the current state. */
export interface EndingTracker {
  current: EndingState | null;
  alternates: AlternateEnding[];
  chosenAlternateId: string | null;
}

export interface SceneVoiceDocument {
  voices: VoiceTag[];
  blocks: SceneBlock[];
  markers: BlockMarker[];
  performanceMarks: PerformanceMark[];
  ending: EndingTracker;
}

export const EMPTY_ENDING_TRACKER: EndingTracker = {
  current: null, alternates: [], chosenAlternateId: null,
};

export const emptySceneVoiceDocument = (): SceneVoiceDocument => ({
  voices: [], blocks: [], markers: [], performanceMarks: [],
  ending: { current: null, alternates: [], chosenAlternateId: null },
});

/* ------------------------------------------------------------------ */
/* Sanitizing (untrusted / stored / imported data; never throws)       */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanText = (v: unknown, cap: number): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, cap) : "";

const cleanLong = (v: unknown, cap: number): string =>
  typeof v === "string" ? v.slice(0, cap) : "";

const cleanId = (v: unknown): string =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : "";

const cleanIdOrNull = (v: unknown): string | null => cleanId(v) || null;

const cleanKind = (v: unknown, fallback: string): string =>
  cleanText(v, 60).toLowerCase().replace(/\s+/g, "-") || fallback;

const cleanList = (v: unknown, max: number, cap: number): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of v) {
    const s = cleanText(item, cap);
    const key = s.toLowerCase();
    if (s && !seen.has(key)) { seen.add(key); out.push(s); }
    if (out.length >= max) break;
  }
  return out;
};

const cleanLine = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.trunc(v) : null;

export function sanitizeVoiceTag(raw: unknown): VoiceTag | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 120);
  if (!id || !name) return null;
  const colorSlot =
    typeof raw.colorSlot === "number" && Number.isFinite(raw.colorSlot) &&
    raw.colorSlot >= 0
      ? Math.trunc(raw.colorSlot) % 64
      : null;
  return {
    id,
    name,
    kind: cleanKind(raw.kind, "character"),
    aliases: cleanList(raw.aliases, 20, 120)
      .filter((a) => a.toLowerCase() !== name.toLowerCase()),
    notes: cleanLong(raw.notes, 4000),
    colorSlot,
    entityId: cleanIdOrNull(raw.entityId),
  };
}

export function sanitizePerspective(raw: unknown): Perspective {
  if (!isRecord(raw)) return { ...UNSPECIFIED_PERSPECTIVE };
  const person = (PERSPECTIVE_PERSONS as readonly string[]).includes(
    raw.person as string,
  )
    ? (raw.person as PerspectivePerson)
    : "unspecified";
  return {
    person,
    tense: cleanText(raw.tense, 40).toLowerCase() || null,
    focalVoiceId: cleanIdOrNull(raw.focalVoiceId),
    distance: cleanText(raw.distance, 40).toLowerCase() || null,
  };
}

export function sanitizeLetterFrame(raw: unknown): LetterFrame | null {
  if (!isRecord(raw)) return null;
  const state = (LETTER_STATES as readonly string[]).includes(
    raw.state as string,
  )
    ? (raw.state as LetterState)
    : "unknown";
  return {
    addresseeVoiceId: cleanIdOrNull(raw.addresseeVoiceId),
    addresseeLabel: cleanText(raw.addresseeLabel, 160),
    salutation: cleanText(raw.salutation, 200),
    signOff: cleanText(raw.signOff, 200),
    state,
    replyBlockId: cleanIdOrNull(raw.replyBlockId),
  };
}

export function sanitizeSceneBlock(raw: unknown): SceneBlock | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  const kind = cleanKind(raw.kind, "scene");
  let startLine = cleanLine(raw.startLine);
  let endLine = cleanLine(raw.endLine);
  // A half-anchored or inverted range is unanchored, never guessed at.
  if (startLine === null || endLine === null || endLine < startLine) {
    startLine = null;
    endLine = null;
  }
  const letter = sanitizeLetterFrame(raw.letter);
  return {
    id,
    kind,
    title: cleanText(raw.title, 300),
    rank: typeof raw.rank === "number" && Number.isFinite(raw.rank)
      ? raw.rank : 0,
    voiceId: cleanIdOrNull(raw.voiceId),
    addresseeVoiceId: cleanIdOrNull(raw.addresseeVoiceId),
    setting: cleanText(raw.setting, 200),
    timeLabel: cleanText(raw.timeLabel, 120),
    perspective: sanitizePerspective(raw.perspective),
    // A letter frame implies the letter structure even if kind drifted;
    // a letter-kind block without a frame gets an empty one to fill in.
    letter: letter ?? (kind === "letter"
      ? sanitizeLetterFrame({})
      : null),
    bodyRef: cleanIdOrNull(raw.bodyRef),
    startLine,
    endLine,
    tags: cleanList(raw.tags, 40, 60).map((t) => t.toLowerCase()),
    notes: cleanLong(raw.notes, 4000),
  };
}

export function sanitizeBlockMarker(raw: unknown): BlockMarker | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const blockId = cleanId(raw.blockId);
  if (!id || !blockId) return null;
  return {
    id,
    kind: cleanKind(raw.kind, "custom"),
    blockId,
    line: cleanLine(raw.line),
    fromVoiceId: cleanIdOrNull(raw.fromVoiceId),
    toVoiceId: cleanIdOrNull(raw.toVoiceId),
    note: cleanLong(raw.note, 1000),
    source: raw.source === "derived" ? "derived" : "writer",
  };
}

const cleanIntensity = (v: unknown): 1 | 2 | 3 => {
  if (typeof v !== "number" || !Number.isFinite(v)) return 1;
  return Math.min(3, Math.max(1, Math.round(v))) as 1 | 2 | 3;
};

export function sanitizePerformanceMark(raw: unknown): PerformanceMark | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const line = cleanLine(raw.line);
  if (!id || line === null) return null;
  const column = cleanLine(raw.column) ?? 0;
  const wordIndex = cleanLine(raw.wordIndex);
  const spanWords =
    typeof raw.spanWords === "number" && Number.isFinite(raw.spanWords) &&
    raw.spanWords > 0
      ? Math.min(200, Math.trunc(raw.spanWords))
      : null;
  return {
    id,
    kind: cleanKind(raw.kind, "custom"),
    blockId: cleanIdOrNull(raw.blockId),
    line,
    column,
    wordIndex,
    intensity: cleanIntensity(raw.intensity),
    spanWords,
    voiceId: cleanIdOrNull(raw.voiceId),
    note: cleanLong(raw.note, 1000),
  };
}

export function sanitizeEndingState(raw: unknown): EndingState | null {
  if (!isRecord(raw)) return null;
  return {
    kind: cleanKind(raw.kind, "undecided"),
    note: cleanLong(raw.note, 2000),
    finalVoiceId: cleanIdOrNull(raw.finalVoiceId),
    finalBlockId: cleanIdOrNull(raw.finalBlockId),
  };
}

export function sanitizeAlternateEnding(raw: unknown): AlternateEnding | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    state: sanitizeEndingState(raw.state) ??
      { kind: "undecided", note: "", finalVoiceId: null, finalBlockId: null },
    blockIds: cleanList(raw.blockIds, 500, 200),
    note: cleanLong(raw.note, 2000),
  };
}

export function sanitizeEndingTracker(raw: unknown): EndingTracker {
  if (!isRecord(raw)) return { ...EMPTY_ENDING_TRACKER, alternates: [] };
  const alternates: AlternateEnding[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.alternates)) {
    for (const item of raw.alternates) {
      const alt = sanitizeAlternateEnding(item);
      if (alt && !seen.has(alt.id)) { seen.add(alt.id); alternates.push(alt); }
    }
  }
  const chosen = cleanIdOrNull(raw.chosenAlternateId);
  return {
    current: sanitizeEndingState(raw.current),
    alternates,
    // A dangling choice is cleared, not left pointing at nothing.
    chosenAlternateId: chosen && seen.has(chosen) ? chosen : null,
  };
}

export interface SceneVoiceRepair {
  code: "invalid-voice" | "invalid-block" | "invalid-marker" |
    "invalid-mark" | "duplicate-id" | "dangling-choice";
  id: string | null;
  detail: string;
}

/** Sanitize a whole stored/imported document. Invalid rows and later
 *  duplicates are dropped and reported; references to missing voices /
 *  blocks are kept (validation reports them) so a partial import never
 *  silently loses the writer's intent. */
export function sanitizeSceneVoiceDocument(
  raw: unknown,
): { document: SceneVoiceDocument; repairs: SceneVoiceRepair[] } {
  const repairs: SceneVoiceRepair[] = [];
  const document = emptySceneVoiceDocument();
  if (!isRecord(raw)) return { document, repairs };

  const collect = <T extends { id: string }>(
    list: unknown,
    sanitize: (v: unknown) => T | null,
    code: SceneVoiceRepair["code"],
    into: T[],
  ): void => {
    if (!Array.isArray(list)) return;
    const seen = new Set<string>();
    for (const item of list) {
      const clean = sanitize(item);
      if (!clean) {
        repairs.push({ code, id: null, detail: "Row had no usable id/shape." });
      } else if (seen.has(clean.id)) {
        repairs.push({ code: "duplicate-id", id: clean.id, detail: `Later duplicate ${clean.id} dropped.` });
      } else {
        seen.add(clean.id);
        into.push(clean);
      }
    }
  };

  collect(raw.voices, sanitizeVoiceTag, "invalid-voice", document.voices);
  collect(raw.blocks, sanitizeSceneBlock, "invalid-block", document.blocks);
  collect(raw.markers, sanitizeBlockMarker, "invalid-marker", document.markers);
  collect(
    raw.performanceMarks, sanitizePerformanceMark, "invalid-mark",
    document.performanceMarks,
  );
  document.ending = sanitizeEndingTracker(raw.ending);
  if (
    isRecord(raw.ending) && cleanIdOrNull(raw.ending.chosenAlternateId) &&
    document.ending.chosenAlternateId === null
  ) {
    repairs.push({
      code: "dangling-choice",
      id: cleanIdOrNull(raw.ending.chosenAlternateId),
      detail: "Chosen alternate ending no longer exists; choice cleared.",
    });
  }
  document.blocks = sortSceneBlocks(document.blocks);
  return { document, repairs };
}

/* ------------------------------------------------------------------ */
/* Constructors (ids are caller-supplied: no clock, no randomness)     */
/* ------------------------------------------------------------------ */

export type VoiceTagInput = Partial<VoiceTag> & { id: string; name: string };
export type SceneBlockInput = Partial<SceneBlock> & { id: string };
export type BlockMarkerInput = Partial<BlockMarker> & { id: string; blockId: string };
export type PerformanceMarkInput =
  Partial<PerformanceMark> & { id: string; line: number };

function requireClean<T>(value: T | null, what: string): T {
  if (value === null) throw new TypeError(`Invalid ${what}: id/name required.`);
  return value;
}

export const createVoiceTag = (input: VoiceTagInput): VoiceTag =>
  requireClean(sanitizeVoiceTag(input), "voice tag");

export const createSceneBlock = (input: SceneBlockInput): SceneBlock =>
  requireClean(sanitizeSceneBlock(input), "scene block");

export const createBlockMarker = (input: BlockMarkerInput): BlockMarker =>
  requireClean(sanitizeBlockMarker(input), "block marker");

export const createPerformanceMark = (
  input: PerformanceMarkInput,
): PerformanceMark =>
  requireClean(sanitizePerformanceMark(input), "performance mark");

/* ------------------------------------------------------------------ */
/* Ordering + immutable updates                                        */
/* ------------------------------------------------------------------ */

export const SCENE_RANK_STEP = 1024;

export function sortSceneBlocks(blocks: readonly SceneBlock[]): SceneBlock[] {
  return [...blocks].sort(
    (a, b) => a.rank - b.rank || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

export function renumberSceneBlocks(
  blocks: readonly SceneBlock[],
): SceneBlock[] {
  return sortSceneBlocks(blocks).map((b, i) => ({
    ...b, rank: (i + 1) * SCENE_RANK_STEP,
  }));
}

/** Move a block to a 0-based position in sorted order; ranks renumber. */
export function moveSceneBlock(
  blocks: readonly SceneBlock[],
  blockId: string,
  toIndex: number,
): SceneBlock[] {
  const sorted = sortSceneBlocks(blocks);
  const from = sorted.findIndex((b) => b.id === blockId);
  if (from === -1) return sorted;
  const [moved] = sorted.splice(from, 1);
  const target = Math.min(sorted.length, Math.max(0, Math.trunc(toIndex)));
  sorted.splice(target, 0, moved);
  return sorted.map((b, i) => ({ ...b, rank: (i + 1) * SCENE_RANK_STEP }));
}

const upsert = <T extends { id: string }>(
  list: readonly T[], item: T,
): T[] => {
  const at = list.findIndex((x) => x.id === item.id);
  if (at === -1) return [...list, item];
  const next = [...list];
  next[at] = item;
  return next;
};

export const upsertVoiceTag = (
  voices: readonly VoiceTag[], voice: VoiceTag,
): VoiceTag[] => upsert(voices, voice);

export const upsertSceneBlock = (
  blocks: readonly SceneBlock[], block: SceneBlock,
): SceneBlock[] => sortSceneBlocks(upsert(blocks, block));

export const removeVoiceTag = (
  voices: readonly VoiceTag[], voiceId: string,
): VoiceTag[] => voices.filter((v) => v.id !== voiceId);

export const removeSceneBlock = (
  blocks: readonly SceneBlock[], blockId: string,
): SceneBlock[] => blocks.filter((b) => b.id !== blockId);

function patchBlock(
  blocks: readonly SceneBlock[],
  blockId: string,
  patch: (b: SceneBlock) => SceneBlock,
): SceneBlock[] {
  return blocks.map((b) => (b.id === blockId ? patch(b) : b));
}

/** Tag (or untag, with null) the speaking voice of a block. */
export const setBlockVoice = (
  blocks: readonly SceneBlock[], blockId: string, voiceId: string | null,
): SceneBlock[] => patchBlock(blocks, blockId, (b) => ({ ...b, voiceId }));

export const setBlockAddressee = (
  blocks: readonly SceneBlock[], blockId: string,
  addresseeVoiceId: string | null,
): SceneBlock[] =>
  patchBlock(blocks, blockId, (b) => ({ ...b, addresseeVoiceId }));

export const setBlockPerspective = (
  blocks: readonly SceneBlock[], blockId: string,
  perspective: Partial<Perspective>,
): SceneBlock[] => patchBlock(blocks, blockId, (b) => ({
  ...b,
  perspective: sanitizePerspective({ ...b.perspective, ...perspective }),
}));

/** Attach/replace a letter frame; null removes it (kind is left alone —
 *  reclassifying the block is the writer's call, not a side effect). */
export const setBlockLetter = (
  blocks: readonly SceneBlock[], blockId: string,
  letter: Partial<LetterFrame> | null,
): SceneBlock[] => patchBlock(blocks, blockId, (b) => ({
  ...b,
  letter: letter === null
    ? null
    : sanitizeLetterFrame({ ...(b.letter ?? {}), ...letter }),
}));

export const setLetterState = (
  blocks: readonly SceneBlock[], blockId: string, state: LetterState,
): SceneBlock[] => patchBlock(blocks, blockId, (b) => ({
  ...b,
  letter: b.letter ? { ...b.letter, state } : b.letter,
}));

/** Clear every reference to a voice (after deleting its tag), so no
 *  dangling ids remain. Returns fresh arrays; inputs are untouched. */
export function clearVoiceReferences(
  doc: SceneVoiceDocument, voiceId: string,
): SceneVoiceDocument {
  const clear = (id: string | null): string | null =>
    id === voiceId ? null : id;
  return {
    voices: doc.voices.filter((v) => v.id !== voiceId),
    blocks: doc.blocks.map((b) => ({
      ...b,
      voiceId: clear(b.voiceId),
      addresseeVoiceId: clear(b.addresseeVoiceId),
      perspective: {
        ...b.perspective, focalVoiceId: clear(b.perspective.focalVoiceId),
      },
      letter: b.letter
        ? { ...b.letter, addresseeVoiceId: clear(b.letter.addresseeVoiceId) }
        : null,
    })),
    markers: doc.markers.map((m) => ({
      ...m, fromVoiceId: clear(m.fromVoiceId), toVoiceId: clear(m.toVoiceId),
    })),
    performanceMarks: doc.performanceMarks.map((m) => ({
      ...m, voiceId: clear(m.voiceId),
    })),
    ending: {
      ...doc.ending,
      current: doc.ending.current
        ? { ...doc.ending.current, finalVoiceId: clear(doc.ending.current.finalVoiceId) }
        : null,
      alternates: doc.ending.alternates.map((a) => ({
        ...a, state: { ...a.state, finalVoiceId: clear(a.state.finalVoiceId) },
      })),
    },
  };
}

/** Drop markers/marks anchored to blocks that no longer exist. Marks
 *  with no block (line-anchored only) are kept. */
export function pruneOrphanAnnotations(
  doc: SceneVoiceDocument,
): SceneVoiceDocument {
  const blockIds = new Set(doc.blocks.map((b) => b.id));
  return {
    ...doc,
    markers: doc.markers.filter((m) => blockIds.has(m.blockId)),
    performanceMarks: doc.performanceMarks.filter(
      (m) => m.blockId === null || blockIds.has(m.blockId),
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Derivations: shifts, turns, shares, scenes, letters                 */
/* ------------------------------------------------------------------ */

export interface PerspectiveShift {
  blockId: string;
  previousBlockId: string;
  from: Perspective;
  to: Perspective;
  changed: Array<"person" | "tense" | "focalVoiceId" | "distance">;
}

const perspectiveChanges = (
  from: Perspective, to: Perspective,
): PerspectiveShift["changed"] => {
  const changed: PerspectiveShift["changed"] = [];
  if (from.person !== to.person) changed.push("person");
  if (from.tense !== to.tense) changed.push("tense");
  if (from.focalVoiceId !== to.focalVoiceId) changed.push("focalVoiceId");
  if (from.distance !== to.distance) changed.push("distance");
  return changed;
};

/** Perspective shifts between consecutive blocks (sorted order). A shift
 *  is only reported when both sides state something: moving from
 *  "unspecified" to a stated perspective is an establishment, and is
 *  reported too, with `from` showing what was (not) stated before. */
export function perspectiveShifts(
  blocks: readonly SceneBlock[],
): PerspectiveShift[] {
  const sorted = sortSceneBlocks(blocks);
  const shifts: PerspectiveShift[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const changed = perspectiveChanges(
      sorted[i - 1].perspective, sorted[i].perspective,
    );
    if (changed.length > 0) {
      shifts.push({
        blockId: sorted[i].id,
        previousBlockId: sorted[i - 1].id,
        from: sorted[i - 1].perspective,
        to: sorted[i].perspective,
        changed,
      });
    }
  }
  return shifts;
}

/** Derive the standard markers from block structure: scene changes,
 *  dialogue starts, letter openings, perspective shifts, and voice
 *  entries/exits. Deterministic ids (`derived:<kind>:<blockId>`) so a
 *  re-derivation replaces rather than duplicates. Writer markers are
 *  never touched by this — merge with `mergeMarkers`. */
export function deriveBlockMarkers(
  blocks: readonly SceneBlock[],
): BlockMarker[] {
  const sorted = sortSceneBlocks(blocks);
  const markers: BlockMarker[] = [];
  const add = (
    kind: string, block: SceneBlock,
    fromVoiceId: string | null, toVoiceId: string | null,
  ): void => {
    markers.push({
      id: `derived:${kind}:${block.id}`,
      kind,
      blockId: block.id,
      line: block.startLine,
      fromVoiceId,
      toVoiceId,
      note: "",
      source: "derived",
    });
  };
  let previousVoice: string | null = null;
  for (let i = 0; i < sorted.length; i += 1) {
    const block = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : null;
    if (block.kind === "scene" &&
        (prev === null || prev.setting !== block.setting ||
         prev.timeLabel !== block.timeLabel || prev.kind !== "scene")) {
      add("scene-change", block, null, block.voiceId);
      if (prev && prev.timeLabel !== block.timeLabel && block.timeLabel) {
        add("time-shift", block, null, block.voiceId);
      }
    }
    if (block.kind === "dialogue" && block.voiceId &&
        block.voiceId !== previousVoice) {
      add("dialogue", block, previousVoice, block.voiceId);
    }
    if (block.kind === "letter" || block.letter) {
      add("letter", block, block.voiceId,
        block.letter?.addresseeVoiceId ?? block.addresseeVoiceId);
    }
    if (prev && perspectiveChanges(prev.perspective, block.perspective).length > 0) {
      add("perspective-shift", block,
        prev.perspective.focalVoiceId, block.perspective.focalVoiceId);
    }
    if (block.voiceId && block.voiceId !== previousVoice) {
      if (previousVoice) add("voice-exit", block, previousVoice, block.voiceId);
      add("voice-entry", block, previousVoice, block.voiceId);
    }
    if (block.voiceId) previousVoice = block.voiceId;
  }
  return markers;
}

/** Merge writer + derived markers: writer markers win on id collision,
 *  and a derived marker is dropped when a writer marker of the same
 *  kind already sits on the same block (intent over derivation). */
export function mergeMarkers(
  writer: readonly BlockMarker[], derived: readonly BlockMarker[],
): BlockMarker[] {
  const writerIds = new Set(writer.map((m) => m.id));
  const writerKindBlock = new Set(writer.map((m) => `${m.kind}\u0000${m.blockId}`));
  return [
    ...writer,
    ...derived.filter(
      (m) => !writerIds.has(m.id) &&
        !writerKindBlock.has(`${m.kind}\u0000${m.blockId}`),
    ),
  ];
}

export const blocksForVoice = (
  blocks: readonly SceneBlock[], voiceId: string,
): SceneBlock[] => sortSceneBlocks(blocks).filter((b) => b.voiceId === voiceId);

/** Voice ids in first-appearance order (speaking, then addressed). */
export function voicesInBlocks(blocks: readonly SceneBlock[]): string[] {
  const seen: string[] = [];
  for (const b of sortSceneBlocks(blocks)) {
    for (const id of [b.voiceId, b.addresseeVoiceId]) {
      if (id && !seen.includes(id)) seen.push(id);
    }
  }
  return seen;
}

const countWordsIn = (text: string): number =>
  (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? []).length;

export interface DialogueTurn {
  voiceId: string | null;
  blockIds: string[];
  /** Anchored lines across the turn's blocks (0 when unanchored). */
  lineCount: number;
  /** Words across the turn, when body text was supplied. */
  wordCount: number | null;
}

/** Consecutive same-voice blocks collapse into one turn. Unattributed
 *  blocks form their own turns (voiceId null) rather than being hidden. */
export function dialogueTurns(
  blocks: readonly SceneBlock[],
  textByBlockId?: Readonly<Record<string, string>>,
): DialogueTurn[] {
  const turns: DialogueTurn[] = [];
  for (const block of sortSceneBlocks(blocks)) {
    const lines = block.startLine !== null && block.endLine !== null
      ? Math.max(0, block.endLine - block.startLine) : 0;
    const words = textByBlockId
      ? countWordsIn(textByBlockId[block.id] ?? "") : null;
    const last = turns[turns.length - 1];
    if (last && last.voiceId === block.voiceId) {
      last.blockIds.push(block.id);
      last.lineCount += lines;
      if (last.wordCount !== null && words !== null) last.wordCount += words;
    } else {
      turns.push({
        voiceId: block.voiceId, blockIds: [block.id],
        lineCount: lines, wordCount: words,
      });
    }
  }
  return turns;
}

export interface VoiceShare {
  voiceId: string | null;
  blockCount: number;
  turnCount: number;
  lineCount: number;
  wordCount: number | null;
  /** Fraction of voiced blocks (0..1); null bucket reports its own. */
  blockShare: number;
  /** Fraction of counted words; null when no text was supplied. */
  wordShare: number | null;
}

/** Speaking share per voice — a neutral description for balance checks
 *  (dialogue tuner, per-voice profiles), never a grade. */
export function voiceShare(
  blocks: readonly SceneBlock[],
  textByBlockId?: Readonly<Record<string, string>>,
): VoiceShare[] {
  const turns = dialogueTurns(blocks, textByBlockId);
  const byVoice = new Map<string | null, VoiceShare>();
  const ensure = (voiceId: string | null): VoiceShare => {
    let row = byVoice.get(voiceId);
    if (!row) {
      row = {
        voiceId, blockCount: 0, turnCount: 0, lineCount: 0,
        wordCount: textByBlockId ? 0 : null, blockShare: 0, wordShare: null,
      };
      byVoice.set(voiceId, row);
    }
    return row;
  };
  for (const block of blocks) {
    const row = ensure(block.voiceId);
    row.blockCount += 1;
    if (block.startLine !== null && block.endLine !== null) {
      row.lineCount += Math.max(0, block.endLine - block.startLine);
    }
    if (row.wordCount !== null && textByBlockId) {
      row.wordCount += countWordsIn(textByBlockId[block.id] ?? "");
    }
  }
  for (const turn of turns) ensure(turn.voiceId).turnCount += 1;
  const totalBlocks = blocks.length;
  const totalWords = textByBlockId
    ? [...byVoice.values()].reduce((n, r) => n + (r.wordCount ?? 0), 0)
    : 0;
  for (const row of byVoice.values()) {
    row.blockShare = totalBlocks > 0 ? row.blockCount / totalBlocks : 0;
    row.wordShare = textByBlockId
      ? (totalWords > 0 ? (row.wordCount ?? 0) / totalWords : 0)
      : null;
  }
  return [...byVoice.values()].sort(
    (a, b) => b.blockCount - a.blockCount ||
      String(a.voiceId).localeCompare(String(b.voiceId)),
  );
}

export interface SceneSummary {
  /** Scene block opening the group; null for blocks before any scene. */
  sceneId: string | null;
  title: string;
  setting: string;
  timeLabel: string;
  blockIds: string[];
  voiceIds: string[];
  lineCount: number;
}

/** Group blocks under their governing scene block (a scene block opens
 *  a group and belongs to it). Works for acts/scenes in a play and for
 *  scene-sections in a story song alike. */
export function sceneSummaries(
  blocks: readonly SceneBlock[],
): SceneSummary[] {
  const summaries: SceneSummary[] = [];
  let current: SceneSummary | null = null;
  for (const block of sortSceneBlocks(blocks)) {
    if (block.kind === "scene" || current === null) {
      current = {
        sceneId: block.kind === "scene" ? block.id : null,
        title: block.kind === "scene" ? block.title : "",
        setting: block.kind === "scene" ? block.setting : "",
        timeLabel: block.kind === "scene" ? block.timeLabel : "",
        blockIds: [], voiceIds: [], lineCount: 0,
      };
      summaries.push(current);
    }
    current.blockIds.push(block.id);
    if (block.voiceId && !current.voiceIds.includes(block.voiceId)) {
      current.voiceIds.push(block.voiceId);
    }
    if (block.startLine !== null && block.endLine !== null) {
      current.lineCount += Math.max(0, block.endLine - block.startLine);
    }
  }
  return summaries;
}

export interface LetterReport {
  letterBlockIds: string[];
  byState: Record<LetterState, string[]>;
  /** Sent (or marked unanswered) with no reply block linked. */
  awaitingReplyIds: string[];
  /** No addressee voice and no addressee label. */
  missingAddresseeIds: string[];
}

export function letterReport(blocks: readonly SceneBlock[]): LetterReport {
  const byState = Object.fromEntries(
    LETTER_STATES.map((s) => [s, [] as string[]]),
  ) as Record<LetterState, string[]>;
  const report: LetterReport = {
    letterBlockIds: [], byState, awaitingReplyIds: [], missingAddresseeIds: [],
  };
  for (const block of sortSceneBlocks(blocks)) {
    if (block.kind !== "letter" && !block.letter) continue;
    const frame = block.letter ?? sanitizeLetterFrame({}) as LetterFrame;
    report.letterBlockIds.push(block.id);
    byState[frame.state].push(block.id);
    if ((frame.state === "sent" || frame.state === "unanswered") &&
        !frame.replyBlockId) {
      report.awaitingReplyIds.push(block.id);
    }
    if (!frame.addresseeVoiceId && !frame.addresseeLabel &&
        !block.addresseeVoiceId) {
      report.missingAddresseeIds.push(block.id);
    }
  }
  return report;
}

/* ------------------------------------------------------------------ */
/* Performance marks: parse / format / edit                            */
/* ------------------------------------------------------------------ */

// Bracket tokens are canonical: [breath], [pause:2], [emphasis:3],
// [flat], [pitch-up]. Standalone symbols (/ // /// > _) are shorthand
// for the marks that have one. Unknown bracket text is left untouched,
// and \[ escapes a literal bracket.
const MARK_ALIASES: Record<string, string> = {
  "longpause": "long-pause",
  "pause-long": "long-pause",
  "pitchup": "pitch-up",
  "pitchdown": "pitch-down",
  "deadpan": "flat",
};

const SYMBOL_TO_KIND: Record<string, string> = Object.fromEntries(
  PERFORMANCE_MARK_DEFS
    .filter((d) => d.symbol)
    .map((d) => [d.symbol as string, d.kind]),
);

const KIND_TO_SYMBOL: Record<string, string> = Object.fromEntries(
  PERFORMANCE_MARK_DEFS
    .filter((d) => d.symbol)
    .map((d) => [d.kind, d.symbol as string]),
);

const TOKEN_RE =
  /\\\[|\[([a-z][a-z-]*)(?::([123]))?\]|(?<=^|\s)(\/{1,3}|>|_)(?=\s|$)/gi;

export interface ParsedPerformance {
  /** Lines with mark tokens removed (the clean lyric / dialogue). */
  cleanLines: string[];
  marks: PerformanceMark[];
}

export interface ParsePerformanceOptions {
  blockId?: string | null;
  /** Id prefix; marks are `<prefix><line>-<n>`. Default "pm-". */
  idPrefix?: string;
  /** Document line number of lines[0]. Default 0. */
  startLine?: number;
}

/** Parse performance tokens out of text lines into anchored marks.
 *  Columns/word indexes refer to the clean line, so
 *  formatPerformanceLine(clean, marks) reproduces a take-sheet line. */
export function parsePerformanceMarks(
  lines: readonly string[],
  options: ParsePerformanceOptions = {},
): ParsedPerformance {
  const prefix = options.idPrefix ?? "pm-";
  const startLine = options.startLine ?? 0;
  const cleanLines: string[] = [];
  const marks: PerformanceMark[] = [];

  lines.forEach((rawLine, offset) => {
    const lineNo = startLine + offset;
    let clean = "";
    let cursor = 0;
    let n = 0;
    for (const match of rawLine.matchAll(TOKEN_RE)) {
      const at = match.index;
      const token = match[0];
      if (token === "\\[") {
        clean += rawLine.slice(cursor, at) + "[";
        cursor = at + token.length;
        continue;
      }
      let kind: string | null = null;
      let intensity: 1 | 2 | 3 = 1;
      if (match[1]) {
        const named = match[1].toLowerCase();
        kind = MARK_ALIASES[named] ??
          (PERFORMANCE_MARK_KINDS.includes(named) ? named : null);
        if (match[2]) intensity = Number(match[2]) as 1 | 2 | 3;
      } else if (match[3]) {
        kind = SYMBOL_TO_KIND[match[3]] ?? null;
      }
      if (!kind) continue; // unknown bracket text stays in the line
      clean += rawLine.slice(cursor, at);
      cursor = at + token.length;
      // A standalone token between spaces leaves one space, not two;
      // a leading token leaves none.
      if ((clean === "" || clean.endsWith(" ")) && rawLine[cursor] === " ") {
        cursor += 1;
      }
      // Anchor after any kept space: immediately before the next word.
      const column = clean.length;
      const prefixWords = countWordsIn(clean.slice(0, column));
      marks.push({
        id: `${prefix}${lineNo}-${n}`,
        kind,
        blockId: options.blockId ?? null,
        line: lineNo,
        column,
        wordIndex: prefixWords,
        intensity,
        spanWords: null,
        voiceId: null,
        note: "",
      });
      n += 1;
    }
    clean += rawLine.slice(cursor);
    cleanLines.push(clean.replace(/\s+$/, ""));
  });

  // Clamp anchors into the trimmed clean line.
  for (const mark of marks) {
    const len = cleanLines[mark.line - startLine]?.length ?? 0;
    if (mark.column > len) mark.column = len;
  }
  return { cleanLines, marks };
}

export type PerformanceFormatStyle = "bracket" | "symbol";

/** Render one clean line with its marks re-inserted (take sheet).
 *  Bracket style is lossless for kind+intensity; symbol style uses the
 *  shorthand where one exists and brackets elsewhere. */
export function formatPerformanceLine(
  cleanLine: string,
  marks: readonly PerformanceMark[],
  style: PerformanceFormatStyle = "bracket",
): string {
  const sorted = [...marks].sort(
    (a, b) => b.column - a.column || (a.id < b.id ? 1 : -1),
  );
  let out = cleanLine;
  for (const mark of sorted) {
    const column = Math.min(out.length, Math.max(0, mark.column));
    const symbol = style === "symbol" ? KIND_TO_SYMBOL[mark.kind] : undefined;
    const token = symbol ??
      `[${mark.kind}${mark.intensity > 1 ? `:${mark.intensity}` : ""}]`;
    const before = out.slice(0, column);
    const after = out.slice(column);
    const leadSpace = before && !before.endsWith(" ") ? " " : "";
    const trailSpace = after && !after.startsWith(" ") ? " " : "";
    out = before + leadSpace + token + trailSpace + after;
  }
  return out;
}

export const marksForLine = (
  marks: readonly PerformanceMark[], line: number,
): PerformanceMark[] =>
  marks.filter((m) => m.line === line)
    .sort((a, b) => a.column - b.column || (a.id < b.id ? -1 : 1));

export const marksForBlock = (
  marks: readonly PerformanceMark[], blockId: string,
): PerformanceMark[] =>
  marks.filter((m) => m.blockId === blockId)
    .sort((a, b) => a.line - b.line || a.column - b.column);

export function performanceMarkCounts(
  marks: readonly PerformanceMark[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of marks) counts[m.kind] = (counts[m.kind] ?? 0) + 1;
  return counts;
}

/** Add a mark; an existing mark of the same kind at the same anchor is
 *  replaced (re-tapping a breath updates it instead of stacking). */
export function addPerformanceMark(
  marks: readonly PerformanceMark[], mark: PerformanceMark,
): PerformanceMark[] {
  const rest = marks.filter(
    (m) => m.id !== mark.id &&
      !(m.kind === mark.kind && m.line === mark.line &&
        m.column === mark.column && m.blockId === mark.blockId),
  );
  return [...rest, mark].sort(
    (a, b) => a.line - b.line || a.column - b.column ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

export const removePerformanceMark = (
  marks: readonly PerformanceMark[], markId: string,
): PerformanceMark[] => marks.filter((m) => m.id !== markId);

/** Shift marks at/after `fromLine` by `lineDelta` (lines inserted or
 *  deleted above them). Marks that would land before line 0 are dropped
 *  only when the deletion covers them (delta moves them negative). */
export function shiftPerformanceMarks(
  marks: readonly PerformanceMark[], fromLine: number, lineDelta: number,
): PerformanceMark[] {
  if (lineDelta === 0) return [...marks];
  return marks
    .map((m) => (m.line >= fromLine ? { ...m, line: m.line + lineDelta } : m))
    .filter((m) => m.line >= 0);
}

/* ------------------------------------------------------------------ */
/* Ending-state tracking                                               */
/* ------------------------------------------------------------------ */

export const setEndingState = (
  tracker: EndingTracker, state: EndingState | null,
): EndingTracker => ({
  ...tracker,
  current: state ? sanitizeEndingState(state) : null,
});

export function addAlternateEnding(
  tracker: EndingTracker, alternate: AlternateEnding,
): EndingTracker {
  const clean = sanitizeAlternateEnding(alternate);
  if (!clean) throw new TypeError("Invalid alternate ending: id required.");
  return { ...tracker, alternates: upsert(tracker.alternates, clean) };
}

export function removeAlternateEnding(
  tracker: EndingTracker, alternateId: string,
): EndingTracker {
  return {
    ...tracker,
    alternates: tracker.alternates.filter((a) => a.id !== alternateId),
    chosenAlternateId: tracker.chosenAlternateId === alternateId
      ? null : tracker.chosenAlternateId,
  };
}

/** Choose an alternate as the ending (or null to fall back to current).
 *  Unknown ids are ignored rather than creating a dangling choice. */
export function chooseAlternateEnding(
  tracker: EndingTracker, alternateId: string | null,
): EndingTracker {
  if (alternateId !== null &&
      !tracker.alternates.some((a) => a.id === alternateId)) {
    return tracker;
  }
  return { ...tracker, chosenAlternateId: alternateId };
}

/** The ending currently in effect: chosen alternate, else current. */
export function effectiveEnding(tracker: EndingTracker): EndingState | null {
  const chosen = tracker.alternates.find(
    (a) => a.id === tracker.chosenAlternateId,
  );
  return chosen ? chosen.state : tracker.current;
}

export interface EndingReport {
  effective: EndingState | null;
  /** An ending state is recorded and is not "undecided". Ambiguous,
   *  open, and cliffhanger all count as decided — they are choices. */
  isDecided: boolean;
  alternateCount: number;
  chosenAlternateId: string | null;
  /** Distinct state kinds across current + alternates, sorted. */
  stateKindsPresent: string[];
  /** Some alternate ends in a different state than the effective one. */
  hasDifferingAlternate: boolean;
}

export function endingReport(tracker: EndingTracker): EndingReport {
  const effective = effectiveEnding(tracker);
  const kinds = new Set<string>();
  if (tracker.current) kinds.add(tracker.current.kind);
  for (const a of tracker.alternates) kinds.add(a.state.kind);
  return {
    effective,
    isDecided: !!effective && effective.kind !== "undecided",
    alternateCount: tracker.alternates.length,
    chosenAlternateId: tracker.chosenAlternateId,
    stateKindsPresent: [...kinds].sort(),
    hasDifferingAlternate: !!effective && tracker.alternates.some(
      (a) => a.id !== tracker.chosenAlternateId &&
        a.state.kind !== effective.kind,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Validation (describes; never rewrites)                              */
/* ------------------------------------------------------------------ */

export type SceneVoiceIssueCode =
  | "duplicate-voice-id" | "duplicate-block-id" | "duplicate-mark-id"
  | "unknown-voice" | "unknown-addressee" | "unknown-focal-voice"
  | "dialogue-without-voice" | "letter-without-addressee"
  | "letter-reply-missing" | "invalid-line-range"
  | "overlapping-line-ranges" | "mark-unknown-block" | "mark-unknown-voice"
  | "mark-line-out-of-range" | "marker-unknown-block"
  | "marker-unknown-voice" | "ending-unknown-final-voice"
  | "ending-unknown-final-block" | "alternate-unknown-block";

export interface SceneVoiceIssue {
  code: SceneVoiceIssueCode;
  severity: "error" | "warning";
  blockId: string | null;
  voiceId: string | null;
  markId: string | null;
  detail: string;
}

export interface ValidateSceneVoiceOptions {
  /** Total body lines; enables mark/range out-of-bounds checks. */
  lineCount?: number;
}

export function validateSceneVoice(
  doc: SceneVoiceDocument,
  options: ValidateSceneVoiceOptions = {},
): SceneVoiceIssue[] {
  const issues: SceneVoiceIssue[] = [];
  const push = (
    code: SceneVoiceIssueCode, severity: "error" | "warning",
    detail: string,
    refs: Partial<Pick<SceneVoiceIssue, "blockId" | "voiceId" | "markId">> = {},
  ): void => {
    issues.push({
      code, severity, detail,
      blockId: refs.blockId ?? null,
      voiceId: refs.voiceId ?? null,
      markId: refs.markId ?? null,
    });
  };
  const dupCheck = (
    ids: string[], code: SceneVoiceIssueCode, what: string,
  ): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) push(code, "error", `Duplicate ${what} id ${id}.`);
      seen.add(id);
    }
  };
  dupCheck(doc.voices.map((v) => v.id), "duplicate-voice-id", "voice");
  dupCheck(doc.blocks.map((b) => b.id), "duplicate-block-id", "block");
  dupCheck(doc.performanceMarks.map((m) => m.id), "duplicate-mark-id", "mark");

  const voiceIds = new Set(doc.voices.map((v) => v.id));
  const blockIds = new Set(doc.blocks.map((b) => b.id));
  const sorted = sortSceneBlocks(doc.blocks);

  for (const block of sorted) {
    if (block.voiceId && !voiceIds.has(block.voiceId)) {
      push("unknown-voice", "error",
        `Block ${block.id} speaks as unknown voice ${block.voiceId}.`,
        { blockId: block.id, voiceId: block.voiceId });
    }
    const addressee = block.letter?.addresseeVoiceId ?? block.addresseeVoiceId;
    if (addressee && !voiceIds.has(addressee)) {
      push("unknown-addressee", "error",
        `Block ${block.id} addresses unknown voice ${addressee}.`,
        { blockId: block.id, voiceId: addressee });
    }
    const focal = block.perspective.focalVoiceId;
    if (focal && !voiceIds.has(focal)) {
      push("unknown-focal-voice", "warning",
        `Block ${block.id} is focalised through unknown voice ${focal}.`,
        { blockId: block.id, voiceId: focal });
    }
    if ((block.kind === "dialogue" || block.kind === "monologue") &&
        !block.voiceId) {
      push("dialogue-without-voice", "warning",
        `${block.kind} block ${block.id} has no speaking voice.`,
        { blockId: block.id });
    }
    if ((block.kind === "letter" || block.letter) &&
        !addressee && !block.letter?.addresseeLabel) {
      push("letter-without-addressee", "warning",
        `Letter block ${block.id} has no addressee.`,
        { blockId: block.id });
    }
    if (block.letter?.replyBlockId &&
        !blockIds.has(block.letter.replyBlockId)) {
      push("letter-reply-missing", "warning",
        `Letter ${block.id} replies via missing block ${block.letter.replyBlockId}.`,
        { blockId: block.id });
    }
    if (block.startLine !== null && block.endLine !== null) {
      if (block.endLine < block.startLine ||
          (options.lineCount !== undefined &&
           block.endLine > options.lineCount)) {
        push("invalid-line-range", "error",
          `Block ${block.id} line range ${block.startLine}..${block.endLine} is out of bounds.`,
          { blockId: block.id });
      }
    }
  }

  const anchored = sorted.filter(
    (b) => b.startLine !== null && b.endLine !== null &&
      (b.endLine as number) > (b.startLine as number),
  );
  for (let i = 1; i < anchored.length; i += 1) {
    const prev = anchored[i - 1];
    const cur = anchored[i];
    if ((cur.startLine as number) < (prev.endLine as number)) {
      push("overlapping-line-ranges", "warning",
        `Blocks ${prev.id} and ${cur.id} overlap in line range.`,
        { blockId: cur.id });
    }
  }

  for (const marker of doc.markers) {
    if (!blockIds.has(marker.blockId)) {
      push("marker-unknown-block", "error",
        `Marker ${marker.id} sits on missing block ${marker.blockId}.`,
        { blockId: marker.blockId });
    }
    for (const vid of [marker.fromVoiceId, marker.toVoiceId]) {
      if (vid && !voiceIds.has(vid)) {
        push("marker-unknown-voice", "warning",
          `Marker ${marker.id} references unknown voice ${vid}.`,
          { blockId: marker.blockId, voiceId: vid });
      }
    }
  }

  for (const mark of doc.performanceMarks) {
    if (mark.blockId && !blockIds.has(mark.blockId)) {
      push("mark-unknown-block", "error",
        `Mark ${mark.id} sits on missing block ${mark.blockId}.`,
        { blockId: mark.blockId, markId: mark.id });
    }
    if (mark.voiceId && !voiceIds.has(mark.voiceId)) {
      push("mark-unknown-voice", "warning",
        `Mark ${mark.id} references unknown voice ${mark.voiceId}.`,
        { voiceId: mark.voiceId, markId: mark.id });
    }
    if (options.lineCount !== undefined && mark.line >= options.lineCount) {
      push("mark-line-out-of-range", "error",
        `Mark ${mark.id} is on line ${mark.line}, past the ${options.lineCount}-line body.`,
        { markId: mark.id });
    }
  }

  const checkEnding = (state: EndingState | null, where: string): void => {
    if (!state) return;
    if (state.finalVoiceId && !voiceIds.has(state.finalVoiceId)) {
      push("ending-unknown-final-voice", "warning",
        `${where} gives the final word to unknown voice ${state.finalVoiceId}.`,
        { voiceId: state.finalVoiceId });
    }
    if (state.finalBlockId && !blockIds.has(state.finalBlockId)) {
      push("ending-unknown-final-block", "warning",
        `${where} ends on missing block ${state.finalBlockId}.`,
        { blockId: state.finalBlockId });
    }
  };
  checkEnding(doc.ending.current, "Current ending");
  for (const alt of doc.ending.alternates) {
    checkEnding(alt.state, `Alternate ending ${alt.id}`);
    for (const blockId of alt.blockIds) {
      if (!blockIds.has(blockId)) {
        push("alternate-unknown-block", "warning",
          `Alternate ending ${alt.id} includes missing block ${blockId}.`,
          { blockId });
      }
    }
  }

  return issues;
}
