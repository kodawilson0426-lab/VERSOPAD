// VersoPad M10 foundation — resumption state model (lane 1/8).
//
// A8.4 (docs/detailed/A-m10-m11.md): reopen exactly — cursor, scroll,
// section, beat/take, open panels, last lines in frame — plus the
// optional 5-second "park this" next-move note shown before any
// stats. This module is the model + persistence seam only; the
// canvas wiring (capturing/restoring in the editor) is the
// coordinator's integration step and deliberately not touched here.
//
// Privacy rule (A1/A8): resumption state is derived from the
// document (cursor position, section, and especially the park note,
// which is the writer's own words). For a private document it must
// live with the same privacy as the document. The model therefore
// carries `isPrivate`, and plaintext serialization/storage REFUSES
// private state unless the caller explicitly declares a
// private-capable (encrypted) store. Refusing loudly beats leaking
// quietly — the 1.2.0 fragmentation bug was exactly a silent
// plaintext copy of private-derived data.
//
// All normalization is defensive and total: corrupt/future state
// degrades field-by-field to safe defaults, never throws on read,
// and unknown fields from a newer build are preserved on re-save
// (downgrade must not eat future state, D §3.4).

import type { FoundationStore } from "./migrations";
import { RESUME_STORE_PREFIX } from "./migrations";

export const RESUME_STATE_VERSION = 1 as const;
export const MAX_PARK_NOTE_LENGTH = 500;
export const MAX_OPEN_PANELS = 16;
const MAX_ID_LENGTH = 256;

export interface ResumeCursor {
  /** ProseMirror-style document positions; anchor may exceed head. */
  anchor: number;
  head: number;
}

export interface ResumeScroll {
  /** Scroll offset in CSS pixels within the editor scroller. */
  top: number;
  /**
   * 0..1 fraction through the document, when known. Lets restore
   * land proportionally after rotation/font-size changes reflow the
   * document and the pixel offset no longer means the same line.
   */
  ratio?: number;
}

export interface ResumeState {
  version: typeof RESUME_STATE_VERSION;
  documentId: string;
  cursor: ResumeCursor | null;
  scroll: ResumeScroll | null;
  /** Section the writer was in, by stable section id. */
  sectionId: string | null;
  /** Selected take / beat, when the workspace has them. */
  takeId: string | null;
  beatId: string | null;
  /** Open panel ids, in dock order, deduplicated. */
  openPanels: string[];
  /** "Park this" next-move note, or null. Writer's own words. */
  parkNote: string | null;
  parkNoteAt: number | null;
  /** Set when the writer dismisses the note on reopen. */
  parkNoteDismissedAt: number | null;
  updatedAt: number;
  /** True when the document is private: storage must be encrypted. */
  isPrivate: boolean;
}

function clampInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function cleanId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > MAX_ID_LENGTH) return null;
  return trimmed;
}

function cleanTimestamp(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value;
}

export function createResumeState(
  documentId: string,
  options: { isPrivate?: boolean; now?: number } = {},
): ResumeState {
  return {
    version: RESUME_STATE_VERSION,
    documentId,
    cursor: null,
    scroll: null,
    sectionId: null,
    takeId: null,
    beatId: null,
    openPanels: [],
    parkNote: null,
    parkNoteAt: null,
    parkNoteDismissedAt: null,
    updatedAt: options.now ?? Date.now(),
    isPrivate: options.isPrivate ?? false,
  };
}

/**
 * Normalize unknown input into a valid ResumeState for `documentId`.
 * Returns null only when the input is not an object at all or names
 * a different document (stale state must never resurrect into the
 * wrong document). Every other field degrades independently.
 */
export function normalizeResumeState(
  input: unknown,
  documentId: string,
): ResumeState | null {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const raw = input as Record<string, unknown>;
  if (raw.documentId !== undefined && raw.documentId !== documentId) return null;

  const state = createResumeState(documentId, {
    isPrivate: raw.isPrivate === true,
    now: cleanTimestamp(raw.updatedAt) ?? 0,
  });

  const cursor = raw.cursor as Record<string, unknown> | null;
  if (cursor !== null && typeof cursor === "object") {
    const anchor = clampInt(cursor.anchor, 0, Number.MAX_SAFE_INTEGER);
    const head = clampInt(cursor.head, 0, Number.MAX_SAFE_INTEGER);
    if (anchor !== null && head !== null) state.cursor = { anchor, head };
  }

  const scroll = raw.scroll as Record<string, unknown> | null;
  if (scroll !== null && typeof scroll === "object") {
    const top =
      typeof scroll.top === "number" && Number.isFinite(scroll.top)
        ? Math.max(0, scroll.top)
        : null;
    if (top !== null) {
      const ratio =
        typeof scroll.ratio === "number" && Number.isFinite(scroll.ratio)
          ? Math.min(1, Math.max(0, scroll.ratio))
          : undefined;
      state.scroll = ratio === undefined ? { top } : { top, ratio };
    }
  }

  state.sectionId = cleanId(raw.sectionId);
  state.takeId = cleanId(raw.takeId);
  state.beatId = cleanId(raw.beatId);

  if (Array.isArray(raw.openPanels)) {
    const panels: string[] = [];
    for (const panel of raw.openPanels) {
      const id = cleanId(panel);
      if (id !== null && !panels.includes(id)) panels.push(id);
      if (panels.length >= MAX_OPEN_PANELS) break;
    }
    state.openPanels = panels;
  }

  if (typeof raw.parkNote === "string" && raw.parkNote.trim() !== "") {
    state.parkNote = raw.parkNote.trim().slice(0, MAX_PARK_NOTE_LENGTH);
    state.parkNoteAt = cleanTimestamp(raw.parkNoteAt);
    state.parkNoteDismissedAt = cleanTimestamp(raw.parkNoteDismissedAt);
  }

  return state;
}

/** Immutable patch; `updatedAt` is injected for testability. */
export function updateResumeState(
  state: ResumeState,
  patch: Partial<
    Pick<
      ResumeState,
      "cursor" | "scroll" | "sectionId" | "takeId" | "beatId" | "openPanels" | "isPrivate"
    >
  >,
  now: number = Date.now(),
): ResumeState {
  const next = normalizeResumeState(
    { ...state, ...patch, updatedAt: now },
    state.documentId,
  );
  // normalize cannot return null here (same documentId, object input),
  // but stay total rather than asserting.
  return next ?? { ...state, updatedAt: now };
}

/**
 * Set/replace the park note. Empty/whitespace clears it. Setting a
 * note clears any prior dismissal — a new note is a new next move.
 */
export function withParkNote(
  state: ResumeState,
  note: string | null,
  now: number = Date.now(),
): ResumeState {
  const trimmed = note?.trim() ?? "";
  if (trimmed === "") {
    return {
      ...state,
      parkNote: null,
      parkNoteAt: null,
      parkNoteDismissedAt: null,
      updatedAt: now,
    };
  }
  return {
    ...state,
    parkNote: trimmed.slice(0, MAX_PARK_NOTE_LENGTH),
    parkNoteAt: now,
    parkNoteDismissedAt: null,
    updatedAt: now,
  };
}

export function dismissParkNote(
  state: ResumeState,
  now: number = Date.now(),
): ResumeState {
  if (state.parkNote === null) return state;
  return { ...state, parkNoteDismissedAt: now, updatedAt: now };
}

/** Show the park note on reopen: present and not yet dismissed. */
export function shouldShowParkNote(state: ResumeState | null): boolean {
  return (
    state !== null &&
    state.parkNote !== null &&
    state.parkNoteDismissedAt === null
  );
}

/* ------------------------------------------------------------------ */
/* Restore resolution: saved state vs the document as it is now.       */
/* ------------------------------------------------------------------ */

export interface ResumeTarget {
  cursor: ResumeCursor | null;
  scroll: ResumeScroll | null;
  /** Resolved section: saved if it still exists, else first, else null. */
  sectionId: string | null;
  /** Saved take/beat only when still available; never a dangling id. */
  takeId: string | null;
  beatId: string | null;
  openPanels: string[];
  parkNote: string | null;
}

/**
 * Resolve saved state against the current document shape. The
 * document may have been edited on another device, sections
 * deleted, takes removed, or the body shortened: cursor clamps to
 * the document length, a vanished section falls back to the first
 * section, vanished take/beat resolve to null (the UI then shows
 * its honest empty state instead of selecting nothing-that-exists).
 */
export function resolveResumeTarget(
  state: ResumeState | null,
  current: {
    sectionIds: readonly string[];
    /** ProseMirror document size (max valid position), when known. */
    documentSize?: number;
    availableTakeIds?: readonly string[];
    availableBeatIds?: readonly string[];
  },
): ResumeTarget {
  const firstSection = current.sectionIds[0] ?? null;
  if (state === null) {
    return {
      cursor: null,
      scroll: null,
      sectionId: firstSection,
      takeId: null,
      beatId: null,
      openPanels: [],
      parkNote: null,
    };
  }
  let cursor = state.cursor;
  if (cursor !== null && current.documentSize !== undefined) {
    const max = Math.max(0, Math.floor(current.documentSize));
    cursor = {
      anchor: Math.min(cursor.anchor, max),
      head: Math.min(cursor.head, max),
    };
  }
  return {
    cursor,
    scroll: state.scroll,
    sectionId:
      state.sectionId !== null && current.sectionIds.includes(state.sectionId)
        ? state.sectionId
        : firstSection,
    takeId:
      state.takeId !== null &&
      (current.availableTakeIds === undefined ||
        current.availableTakeIds.includes(state.takeId))
        ? state.takeId
        : null,
    beatId:
      state.beatId !== null &&
      (current.availableBeatIds === undefined ||
        current.availableBeatIds.includes(state.beatId))
        ? state.beatId
        : null,
    openPanels: [...state.openPanels],
    parkNote: shouldShowParkNote(state) ? state.parkNote : null,
  };
}

/* ------------------------------------------------------------------ */
/* Serialization + store, with the private-plaintext guard.            */
/* ------------------------------------------------------------------ */

export type ResumeStorageKind = "plaintext" | "private-envelope";

export class ResumePrivacyError extends Error {
  constructor(documentId: string) {
    super(
      `Refusing to store resumption state for private document "${documentId}" ` +
        "in plaintext storage; it contains writer-derived data (park note, " +
        "cursor, section) and must use the private envelope.",
    );
    this.name = "ResumePrivacyError";
  }
}

/**
 * Serialize for storage. Throws ResumePrivacyError when the state is
 * private and the destination is plaintext — the caller must route
 * it through the document's encrypted envelope instead.
 * `preservedUnknown` carries fields a newer build wrote, verbatim.
 */
export function serializeResumeState(
  state: ResumeState,
  storage: ResumeStorageKind,
  preservedUnknown: Record<string, unknown> = {},
): string {
  if (state.isPrivate && storage === "plaintext") {
    throw new ResumePrivacyError(state.documentId);
  }
  return JSON.stringify({ ...preservedUnknown, ...state });
}

export interface ParsedResumeState {
  state: ResumeState | null;
  /** Unknown top-level fields, to preserve verbatim on re-save. */
  preservedUnknown: Record<string, unknown>;
}

const KNOWN_KEYS: ReadonlySet<string> = new Set([
  "version",
  "documentId",
  "cursor",
  "scroll",
  "sectionId",
  "takeId",
  "beatId",
  "openPanels",
  "parkNote",
  "parkNoteAt",
  "parkNoteDismissedAt",
  "updatedAt",
  "isPrivate",
]);

export function parseResumeState(
  raw: string | null,
  documentId: string,
): ParsedResumeState {
  if (raw === null || raw === "") return { state: null, preservedUnknown: {} };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { state: null, preservedUnknown: {} };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { state: null, preservedUnknown: {} };
  }
  const preservedUnknown: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!KNOWN_KEYS.has(key)) preservedUnknown[key] = value;
  }
  return { state: normalizeResumeState(parsed, documentId), preservedUnknown };
}

export function resumeStateKey(documentId: string): string {
  return `${RESUME_STORE_PREFIX}.${encodeURIComponent(documentId)}`;
}

/**
 * Per-document resumption store over the foundation KV seam.
 * `storage` declares what the backing store is: pass
 * "private-envelope" only when the store encrypts at rest with the
 * document's privacy; the default plaintext store refuses private
 * state on save and (defense in depth) refuses to hand back a
 * private state it somehow contains.
 */
export class ResumeStateStore {
  readonly #store: FoundationStore;
  readonly #storage: ResumeStorageKind;

  constructor(store: FoundationStore, storage: ResumeStorageKind = "plaintext") {
    this.#store = store;
    this.#storage = storage;
  }

  load(documentId: string): ResumeState | null {
    const { state } = parseResumeState(
      this.#store.getItem(resumeStateKey(documentId)),
      documentId,
    );
    if (state !== null && state.isPrivate && this.#storage === "plaintext") {
      return null;
    }
    return state;
  }

  save(state: ResumeState): void {
    const key = resumeStateKey(state.documentId);
    const { preservedUnknown } = parseResumeState(
      this.#store.getItem(key),
      state.documentId,
    );
    this.#store.setItem(
      key,
      serializeResumeState(state, this.#storage, preservedUnknown),
    );
  }

  clear(documentId: string): void {
    this.#store.removeItem(resumeStateKey(documentId));
  }
}
