// VersoPad wave6 lane4 — goals & sessions (foundation model).
//
// Implements the M12-06 / §5.5.2 motivation model as pure data +
// derivations, distinct from src/board/goals.ts (per-document word
// totals, daily/session word bars, streaks). This module is the
// writer-chosen PROCESS layer:
//
//   - Goals are opt-in and writer-authored: sessions, minutes,
//     scenes, bars explored, or words — per session, per week, or
//     overall, with an optional deadline, optional writing-days-per-
//     week, and an optional implementation-intention line in the
//     writer's own words ("after dinner, four bars"). Nothing here
//     creates a goal by default; the invitation can be dismissed
//     forever and there is deliberately no un-dismiss API.
//   - Progress is cumulative. Writing days only ever add up
//     (cumulativeDayKeys is append-only by construction); a quiet
//     week, a pause, or a passed deadline subtracts nothing and
//     breaks nothing. There is no chain to protect.
//   - Copy is neutral by construction and audited in tests: no
//     loss framing, no "behind/failed/missed", deadline-passed is a
//     restatement plus a replan offer, rest is part of the work,
//     celebration is retrospective and quiet. Progress answers
//     "where am I vs what I chose", never "how good is this".
//   - Sessions carry one optional writer-chosen intention at the
//     start (shown only if the writer enabled that) and one
//     optional park note at the end (the resumption next-move cue;
//     latestParkNote hands it to the coordinator, which feeds
//     resumption.withParkNote — this module does not import it).
//
// Privacy (same rule as resumption.ts): intention and park note are
// the writer's own words, and a session record links activity to a
// document. Private-document sessions therefore refuse plaintext
// serialization; the caller routes them through the private
// envelope or persists withoutPrivateSessions() instead. Private
// sessions are also excluded from every count by default — they
// count only when the writer opted in (countPrivateDocuments),
// matching M12-06 "default excluded".
//
// All normalization is defensive and total: corrupt/future state
// degrades field-by-field, never throws on read, and unknown
// top-level fields from a newer build are preserved on re-save.
// Date math is calendar-day math on local date keys (YYYY-MM-DD)
// via UTC-noon anchors, so DST and travel cannot create or swallow
// a day; a session's dateKey is fixed at start and never rewritten.
//
// No UI, no timers, no storage singleton: the caller owns clocks,
// ids, and wiring. Ids are caller-supplied (e.g. crypto.randomUUID)
// so every function stays deterministic and testable.

import type { FoundationStore } from "./migrations";

export const GOALS_STATE_VERSION = 1 as const;
export const GOALS_STORE_KEY = "versopad.foundation.goals.v1";

/** Session intention / implementation-intention cap (D §3: ≤280). */
export const MAX_INTENTION_LENGTH = 280;
/** Park-note cap, matching resumption.MAX_PARK_NOTE_LENGTH. */
export const MAX_GOAL_PARK_NOTE_LENGTH = 500;
export const MAX_PROCESS_GOALS = 64;
/** Session records kept; cumulative day keys are kept separately
 *  and are NOT pruned with records, so the day count never shrinks. */
export const MAX_SESSION_RECORDS = 10_000;
const MAX_ID_LENGTH = 256;
const MAX_TARGET = 10_000_000;
const MAX_SESSION_MINUTES = 7 * 24 * 60;

/* ------------------------------------------------------------------ */
/* Calendar-day helpers (self-contained: foundation must not depend   */
/* on the board feature module; semantics match board/goals.ts).      */
/* ------------------------------------------------------------------ */

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isGoalDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_KEY_RE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(+y, +m - 1, +d, 12));
  return (
    date.getUTCFullYear() === +y &&
    date.getUTCMonth() === +m - 1 &&
    date.getUTCDate() === +d
  );
}

/** Local calendar day key for a timestamp. With a valid IANA
 *  timeZone the day is taken in that zone; an invalid zone falls
 *  back to device local time rather than throwing. "" if invalid. */
export function goalDateKey(timestampMs: number, timeZone?: string): string {
  const date = new Date(timestampMs);
  if (!Number.isFinite(date.getTime())) return "";
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(date);
      const get = (type: string) =>
        parts.find((part) => part.type === type)?.value ?? "";
      const key = `${get("year")}-${get("month")}-${get("day")}`;
      if (isGoalDateKey(key)) return key;
    } catch {
      /* invalid zone: fall through to local */
    }
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Add calendar days to a date key (DST-immune). "" for invalid. */
export function addDaysToGoalDateKey(dateKey: string, days: number): string {
  if (!isGoalDateKey(dateKey) || !Number.isFinite(days)) return "";
  const [, y, m, d] = DATE_KEY_RE.exec(dateKey)!;
  const date = new Date(Date.UTC(+y, +m - 1, +d + Math.trunc(days), 12));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Whole calendar days from `fromKey` to `toKey` (negative if past). */
export function diffGoalDateKeys(fromKey: string, toKey: string): number {
  if (!isGoalDateKey(fromKey) || !isGoalDateKey(toKey)) return 0;
  const noon = (key: string) => {
    const [, y, m, d] = DATE_KEY_RE.exec(key)!;
    return Date.UTC(+y, +m - 1, +d, 12);
  };
  return Math.round((noon(toKey) - noon(fromKey)) / 86_400_000);
}

/** Monday of the week containing `dateKey` (weeks run Mon–Sun). */
export function weekStartGoalDateKey(dateKey: string): string {
  if (!isGoalDateKey(dateKey)) return "";
  const [, y, m, d] = DATE_KEY_RE.exec(dateKey)!;
  const dow = new Date(Date.UTC(+y, +m - 1, +d, 12)).getUTCDay(); // 0=Sun
  return addDaysToGoalDateKey(dateKey, -((dow + 6) % 7));
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

/** What the writer chose to count. Process first; words allowed. */
export type ProcessGoalKind = "sessions" | "minutes" | "scenes" | "bars" | "words";
export const PROCESS_GOAL_KINDS: readonly ProcessGoalKind[] = [
  "sessions",
  "minutes",
  "scenes",
  "bars",
  "words",
];

export type ProcessGoalCadence = "per-session" | "per-week" | "overall";
export type ProcessGoalState = "active" | "paused" | "retired";

export interface ProcessGoal {
  id: string;
  /** Null = a global goal across documents. */
  documentId: string | null;
  kind: ProcessGoalKind;
  /** Positive integer in the goal's unit. */
  target: number;
  cadence: ProcessGoalCadence;
  /** Optional writer-chosen date (local calendar day). Overall only
   *  for pace; stored for any cadence so editing never loses it. */
  deadlineDateKey: string | null;
  /** Optional 1–7: the writer's own rhythm, for honest pace math. */
  writingDaysPerWeek: number | null;
  /** Implementation intention, writer-authored. Never generated. */
  intention: string | null;
  state: ProcessGoalState;
  createdAt: number;
  updatedAt: number;
}

export interface WritingSessionRecord {
  id: string;
  documentId: string | null;
  /** Local calendar day the session STARTED. Fixed forever: travel
   *  or a session running past midnight never moves the day. */
  dateKey: string;
  startedAt: number;
  /** Null while the session is in progress. */
  endedAt: number | null;
  /** Recorded minutes (derived from start/end unless the writer
   *  supplied their own figure at end). */
  minutes: number;
  scenes: number;
  bars: number;
  /** Net words; negative after net deletions, shown honestly. */
  words: number;
  /** One writer-chosen line for this session, or null. */
  intention: string | null;
  /** "Park this" next-move note captured at session end, or null. */
  parkNote: string | null;
  /** True when the document is private: storage must be encrypted
   *  and counts exclude it unless the writer opted in. */
  isPrivate: boolean;
}

export interface GoalsState {
  version: typeof GOALS_STATE_VERSION;
  goals: ProcessGoal[];
  sessions: WritingSessionRecord[];
  /** Distinct non-private writing days, sorted. Append-only: this
   *  is the cumulative count's source of truth, independent of how
   *  many session records are retained. */
  cumulativeDayKeys: string[];
  /** Distinct days with a private session, sorted. Kept separate so
   *  private activity is excluded by default and can be dropped
   *  wholesale for plaintext persistence. */
  privateDayKeys: string[];
  /** Set once when the writer dismisses the goal invitation.
   *  Permanent: nothing in this module clears it. */
  invitationDismissedAt: number | null;
  /** Opt-in: show the session intention at session start. */
  showIntentionAtSessionStart: boolean;
  /** Opt-in: private-document sessions count toward goals/days. */
  countPrivateDocuments: boolean;
  updatedAt: number;
}

export function createGoalsState(now: number = Date.now()): GoalsState {
  return {
    version: GOALS_STATE_VERSION,
    goals: [],
    sessions: [],
    cumulativeDayKeys: [],
    privateDayKeys: [],
    invitationDismissedAt: null,
    showIntentionAtSessionStart: false,
    countPrivateDocuments: false,
    updatedAt: now,
  };
}

/* ------------------------------------------------------------------ */
/* Defensive normalization                                             */
/* ------------------------------------------------------------------ */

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

function cleanCount(value: unknown, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.trunc(value)));
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return trimmed.slice(0, maxLength);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeProcessGoal(input: unknown): ProcessGoal | null {
  if (!isRecord(input)) return null;
  const id = cleanId(input.id);
  if (id === null) return null;
  const kind = PROCESS_GOAL_KINDS.includes(input.kind as ProcessGoalKind)
    ? (input.kind as ProcessGoalKind)
    : null;
  if (kind === null) return null;
  const target =
    typeof input.target === "number" && Number.isFinite(input.target)
      ? Math.trunc(input.target)
      : 0;
  if (target <= 0) return null;
  const cadence: ProcessGoalCadence =
    input.cadence === "per-session" || input.cadence === "per-week"
      ? input.cadence
      : "overall";
  const state: ProcessGoalState =
    input.state === "paused" || input.state === "retired" ? input.state : "active";
  const daysPerWeek =
    typeof input.writingDaysPerWeek === "number" &&
    Number.isFinite(input.writingDaysPerWeek)
      ? Math.min(7, Math.max(1, Math.trunc(input.writingDaysPerWeek)))
      : null;
  const createdAt = cleanTimestamp(input.createdAt) ?? 0;
  return {
    id,
    documentId: cleanId(input.documentId),
    kind,
    target: Math.min(MAX_TARGET, target),
    cadence,
    deadlineDateKey: isGoalDateKey(input.deadlineDateKey)
      ? input.deadlineDateKey
      : null,
    writingDaysPerWeek: daysPerWeek,
    intention: cleanText(input.intention, MAX_INTENTION_LENGTH),
    state,
    createdAt,
    updatedAt: cleanTimestamp(input.updatedAt) ?? createdAt,
  };
}

export function normalizeWritingSession(input: unknown): WritingSessionRecord | null {
  if (!isRecord(input)) return null;
  const id = cleanId(input.id);
  if (id === null || !isGoalDateKey(input.dateKey)) return null;
  const startedAt = cleanTimestamp(input.startedAt) ?? 0;
  const endedAt = cleanTimestamp(input.endedAt);
  const words =
    typeof input.words === "number" && Number.isFinite(input.words)
      ? Math.max(-MAX_TARGET, Math.min(MAX_TARGET, Math.trunc(input.words)))
      : 0;
  return {
    id,
    documentId: cleanId(input.documentId),
    dateKey: input.dateKey,
    startedAt,
    // An end before the start is corrupt, not a negative session:
    // keep the record, drop the impossible end (still in progress).
    endedAt: endedAt !== null && endedAt >= startedAt ? endedAt : null,
    minutes: cleanCount(input.minutes, MAX_SESSION_MINUTES),
    scenes: cleanCount(input.scenes, MAX_TARGET),
    bars: cleanCount(input.bars, MAX_TARGET),
    words,
    intention: cleanText(input.intention, MAX_INTENTION_LENGTH),
    parkNote: cleanText(input.parkNote, MAX_GOAL_PARK_NOTE_LENGTH),
    isPrivate: input.isPrivate === true,
  };
}

function cleanDayKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const keys = new Set<string>();
  for (const entry of value) {
    if (isGoalDateKey(entry)) keys.add(entry);
  }
  return [...keys].sort();
}

/**
 * Normalize unknown input into a valid GoalsState. Never throws and
 * never returns null: unusable input is an empty, opted-out state
 * (no goals invented, invitation state only as recorded). Duplicate
 * goal/session ids keep the first record. Cumulative day keys are
 * unioned with the days implied by retained sessions, so a state
 * written before day keys existed — or with them damaged — still
 * counts every day its sessions prove; the union can only grow.
 */
export function normalizeGoalsState(input: unknown): GoalsState {
  const state = createGoalsState(0);
  if (!isRecord(input)) return state;

  const goalIds = new Set<string>();
  if (Array.isArray(input.goals)) {
    for (const raw of input.goals) {
      const goal = normalizeProcessGoal(raw);
      if (goal === null || goalIds.has(goal.id)) continue;
      goalIds.add(goal.id);
      state.goals.push(goal);
      if (state.goals.length >= MAX_PROCESS_GOALS) break;
    }
  }

  const sessionIds = new Set<string>();
  if (Array.isArray(input.sessions)) {
    for (const raw of input.sessions) {
      const session = normalizeWritingSession(raw);
      if (session === null || sessionIds.has(session.id)) continue;
      sessionIds.add(session.id);
      state.sessions.push(session);
    }
    state.sessions.sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
    if (state.sessions.length > MAX_SESSION_RECORDS) {
      state.sessions = state.sessions.slice(-MAX_SESSION_RECORDS);
    }
  }

  const publicDays = new Set(cleanDayKeys(input.cumulativeDayKeys));
  const privateDays = new Set(cleanDayKeys(input.privateDayKeys));
  for (const session of state.sessions) {
    (session.isPrivate ? privateDays : publicDays).add(session.dateKey);
  }
  state.cumulativeDayKeys = [...publicDays].sort();
  state.privateDayKeys = [...privateDays].sort();
  state.invitationDismissedAt = cleanTimestamp(input.invitationDismissedAt);
  state.showIntentionAtSessionStart = input.showIntentionAtSessionStart === true;
  state.countPrivateDocuments = input.countPrivateDocuments === true;
  state.updatedAt = cleanTimestamp(input.updatedAt) ?? 0;
  return state;
}

/* ------------------------------------------------------------------ */
/* Goal creation + lifecycle (writer-chosen, validated, no defaults)  */
/* ------------------------------------------------------------------ */

export interface ProcessGoalInput {
  id: string;
  documentId?: string | null;
  kind: ProcessGoalKind;
  target: number;
  cadence?: ProcessGoalCadence;
  deadlineDateKey?: string | null;
  writingDaysPerWeek?: number | null;
  intention?: string | null;
}

export type CreateProcessGoalResult =
  | { ok: true; goal: ProcessGoal }
  | { ok: false; errors: string[] };

/**
 * Validate writer input into a goal. Errors are plain, specific,
 * and judgment-free; nothing is silently corrected into a goal the
 * writer did not choose (an invalid target is an error, not a
 * substituted default).
 */
export function createProcessGoal(
  input: ProcessGoalInput,
  now: number = Date.now(),
): CreateProcessGoalResult {
  const errors: string[] = [];
  if (cleanId(input.id) === null) errors.push("A goal needs an id.");
  if (!PROCESS_GOAL_KINDS.includes(input.kind)) {
    errors.push("Choose what to count: sessions, minutes, scenes, bars, or words.");
  }
  if (
    typeof input.target !== "number" ||
    !Number.isFinite(input.target) ||
    Math.trunc(input.target) <= 0
  ) {
    errors.push("Choose a target of at least 1.");
  } else if (input.target > MAX_TARGET) {
    errors.push(`Targets go up to ${MAX_TARGET.toLocaleString("en-US")}.`);
  }
  if (
    input.deadlineDateKey !== undefined &&
    input.deadlineDateKey !== null &&
    !isGoalDateKey(input.deadlineDateKey)
  ) {
    errors.push("The deadline needs to be a real calendar date.");
  }
  if (
    input.writingDaysPerWeek !== undefined &&
    input.writingDaysPerWeek !== null &&
    (!Number.isFinite(input.writingDaysPerWeek) ||
      Math.trunc(input.writingDaysPerWeek) < 1 ||
      Math.trunc(input.writingDaysPerWeek) > 7)
  ) {
    errors.push("Writing days per week can be 1 to 7, or left unset.");
  }
  if (errors.length > 0) return { ok: false, errors };
  const goal = normalizeProcessGoal({
    ...input,
    state: "active",
    createdAt: now,
    updatedAt: now,
  });
  // Validation above guarantees normalization succeeds; stay total.
  if (goal === null) return { ok: false, errors: ["That goal could not be read."] };
  return { ok: true, goal };
}

function touch(state: GoalsState, now: number): GoalsState {
  return { ...state, updatedAt: Math.max(state.updatedAt, now) };
}

/** Add a goal. A duplicate id or a full list returns state unchanged
 *  (the caller surfaces that; nothing is silently replaced). */
export function addProcessGoal(
  state: GoalsState,
  goal: ProcessGoal,
  now: number = Date.now(),
): GoalsState {
  if (
    state.goals.length >= MAX_PROCESS_GOALS ||
    state.goals.some((existing) => existing.id === goal.id)
  ) {
    return state;
  }
  return touch({ ...state, goals: [...state.goals, goal] }, now);
}

export type ProcessGoalPatch = Partial<
  Pick<
    ProcessGoal,
    "target" | "cadence" | "deadlineDateKey" | "writingDaysPerWeek" | "intention"
  >
>;

/** Edit a goal's writer-chosen terms. Invalid patched values degrade
 *  through normalization (e.g. a cleared deadline stays cleared);
 *  a patch that would make the goal unusable leaves it unchanged. */
export function updateProcessGoal(
  state: GoalsState,
  goalId: string,
  patch: ProcessGoalPatch,
  now: number = Date.now(),
): GoalsState {
  const existing = state.goals.find((goal) => goal.id === goalId);
  if (!existing) return state;
  const next = normalizeProcessGoal({ ...existing, ...patch, updatedAt: now });
  if (next === null) return state;
  return touch(
    {
      ...state,
      goals: state.goals.map((goal) => (goal.id === goalId ? next : goal)),
    },
    now,
  );
}

function setGoalState(
  state: GoalsState,
  goalId: string,
  next: ProcessGoalState,
  allowedFrom: readonly ProcessGoalState[],
  now: number,
): GoalsState {
  const existing = state.goals.find((goal) => goal.id === goalId);
  if (!existing || !allowedFrom.includes(existing.state)) return state;
  return touch(
    {
      ...state,
      goals: state.goals.map((goal) =>
        goal.id === goalId ? { ...goal, state: next, updatedAt: now } : goal,
      ),
    },
    now,
  );
}

/** Pause: fallow is part of the work. Progress stays counted. */
export function pauseProcessGoal(
  state: GoalsState,
  goalId: string,
  now: number = Date.now(),
): GoalsState {
  return setGoalState(state, goalId, "paused", ["active"], now);
}

export function resumeProcessGoal(
  state: GoalsState,
  goalId: string,
  now: number = Date.now(),
): GoalsState {
  return setGoalState(state, goalId, "active", ["paused"], now);
}

/** Retire: the writer is done with this goal, met or not. Terminal
 *  for this goal record; its history stays in the cumulative days. */
export function retireProcessGoal(
  state: GoalsState,
  goalId: string,
  now: number = Date.now(),
): GoalsState {
  return setGoalState(state, goalId, "retired", ["active", "paused"], now);
}

/* ------------------------------------------------------------------ */
/* Invitation + opt-in preferences                                     */
/* ------------------------------------------------------------------ */

export const GOAL_INVITATION_COPY = {
  title: "A goal, in your own terms",
  body:
    "If you like, choose something to count — sessions, minutes, " +
    "scenes, bars explored — at a pace you pick. Days written add " +
    "up and stay counted. Rest counts as part of the work.",
  acceptLabel: "Choose a goal",
  dismissLabel: "No thanks",
} as const;

/** Show the invitation only while the writer has no goal and has
 *  not dismissed it. Dismissal is forever; having a goal also
 *  silences it (the writer already chose). */
export function shouldShowGoalInvitation(state: GoalsState): boolean {
  return state.invitationDismissedAt === null && state.goals.length === 0;
}

export function dismissGoalInvitation(
  state: GoalsState,
  now: number = Date.now(),
): GoalsState {
  if (state.invitationDismissedAt !== null) return state;
  return touch({ ...state, invitationDismissedAt: now }, now);
}

export function setGoalPreferences(
  state: GoalsState,
  patch: Partial<
    Pick<GoalsState, "showIntentionAtSessionStart" | "countPrivateDocuments">
  >,
  now: number = Date.now(),
): GoalsState {
  return touch(
    {
      ...state,
      showIntentionAtSessionStart:
        patch.showIntentionAtSessionStart ?? state.showIntentionAtSessionStart,
      countPrivateDocuments:
        patch.countPrivateDocuments ?? state.countPrivateDocuments,
    },
    now,
  );
}

/* ------------------------------------------------------------------ */
/* Sessions: intention at the start, park note at the end             */
/* ------------------------------------------------------------------ */

export interface StartSessionInput {
  id: string;
  documentId?: string | null;
  /** One writer-chosen line for this session. Optional, always. */
  intention?: string | null;
  isPrivate?: boolean;
  timeZone?: string;
}

export interface StartSessionResult {
  state: GoalsState;
  session: WritingSessionRecord;
  /** False when an in-progress session for the same document (or
   *  the same id) already existed and was returned as-is, so a
   *  double-tap or a reopen can never double-count a session. */
  started: boolean;
}

function withDayKey(state: GoalsState, session: WritingSessionRecord): GoalsState {
  const list = session.isPrivate ? state.privateDayKeys : state.cumulativeDayKeys;
  if (list.includes(session.dateKey)) return state;
  const next = [...list, session.dateKey].sort();
  return session.isPrivate
    ? { ...state, privateDayKeys: next }
    : { ...state, cumulativeDayKeys: next };
}

function replaceSession(
  state: GoalsState,
  session: WritingSessionRecord,
  now: number,
): GoalsState {
  const sessions = state.sessions.map((existing) =>
    existing.id === session.id ? session : existing,
  );
  return touch(withDayKey({ ...state, sessions }, session), now);
}

export function activeSessionFor(
  state: GoalsState,
  documentId: string | null,
): WritingSessionRecord | null {
  return (
    state.sessions.find(
      (session) => session.endedAt === null && session.documentId === documentId,
    ) ?? null
  );
}

export function startWritingSession(
  state: GoalsState,
  input: StartSessionInput,
  now: number = Date.now(),
): StartSessionResult {
  const documentId = cleanId(input.documentId);
  const existing =
    state.sessions.find((session) => session.id === input.id) ??
    activeSessionFor(state, documentId);
  if (existing) return { state, session: existing, started: false };

  const session: WritingSessionRecord = {
    id: cleanId(input.id) ?? `session-${now}`,
    documentId,
    dateKey: goalDateKey(now, input.timeZone),
    startedAt: now,
    endedAt: null,
    minutes: 0,
    scenes: 0,
    bars: 0,
    words: 0,
    intention: cleanText(input.intention, MAX_INTENTION_LENGTH),
    parkNote: null,
    isPrivate: input.isPrivate === true,
  };
  const sessions = [...state.sessions, session].slice(-MAX_SESSION_RECORDS);
  return {
    state: touch(withDayKey({ ...state, sessions }, session), now),
    session,
    started: true,
  };
}

export interface SessionCountsPatch {
  minutes?: number;
  scenes?: number;
  bars?: number;
  /** Net words so far; may be negative. */
  words?: number;
  intention?: string | null;
}

/** Update live counts on an in-progress session (idle-time wiring,
 *  not per keystroke). Ended sessions are history: unchanged. */
export function updateActiveSession(
  state: GoalsState,
  sessionId: string,
  patch: SessionCountsPatch,
  now: number = Date.now(),
): GoalsState {
  const existing = state.sessions.find((session) => session.id === sessionId);
  if (!existing || existing.endedAt !== null) return state;
  const next = normalizeWritingSession({
    ...existing,
    ...(patch.minutes !== undefined ? { minutes: patch.minutes } : {}),
    ...(patch.scenes !== undefined ? { scenes: patch.scenes } : {}),
    ...(patch.bars !== undefined ? { bars: patch.bars } : {}),
    ...(patch.words !== undefined ? { words: patch.words } : {}),
    ...(patch.intention !== undefined ? { intention: patch.intention } : {}),
  });
  if (next === null) return state;
  return replaceSession(state, next, now);
}

export interface EndSessionInput extends SessionCountsPatch {
  /** "Park this" next-move note. Optional; empty clears. */
  parkNote?: string | null;
}

export interface EndSessionResult {
  state: GoalsState;
  session: WritingSessionRecord | null;
  /** Retrospective one-line summary, or null when no such session.
   *  Quiet by design; shown at a natural pause, never mid-typing. */
  summary: string | null;
}

/**
 * End a session. Minutes derive from elapsed time unless the writer
 * supplied their own figure; elapsed is capped at a week so a
 * session left open over a holiday records presence, not fiction.
 * Ending an already-ended session is a no-op returning its summary.
 */
export function endWritingSession(
  state: GoalsState,
  sessionId: string,
  input: EndSessionInput = {},
  now: number = Date.now(),
): EndSessionResult {
  const existing = state.sessions.find((session) => session.id === sessionId);
  if (!existing) return { state, session: null, summary: null };
  if (existing.endedAt !== null) {
    return { state, session: existing, summary: sessionSummaryLabel(existing) };
  }
  const elapsedMinutes = Math.min(
    MAX_SESSION_MINUTES,
    Math.max(0, Math.round((now - existing.startedAt) / 60_000)),
  );
  const next = normalizeWritingSession({
    ...existing,
    endedAt: Math.max(now, existing.startedAt),
    minutes: input.minutes ?? Math.max(existing.minutes, elapsedMinutes),
    ...(input.scenes !== undefined ? { scenes: input.scenes } : {}),
    ...(input.bars !== undefined ? { bars: input.bars } : {}),
    ...(input.words !== undefined ? { words: input.words } : {}),
    ...(input.intention !== undefined ? { intention: input.intention } : {}),
    parkNote: input.parkNote ?? existing.parkNote,
  });
  if (next === null) return { state, session: existing, summary: null };
  return {
    state: replaceSession(state, next, now),
    session: next,
    summary: sessionSummaryLabel(next),
  };
}

/** Record a completed session directly (import / backfill). The
 *  cumulative day is added; a duplicate id returns state unchanged. */
export function recordWritingSession(
  state: GoalsState,
  input: unknown,
  now: number = Date.now(),
): GoalsState {
  const session = normalizeWritingSession(input);
  if (session === null || state.sessions.some((s) => s.id === session.id)) {
    return state;
  }
  const sessions = [...state.sessions, session]
    .sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id))
    .slice(-MAX_SESSION_RECORDS);
  return touch(withDayKey({ ...state, sessions }, session), now);
}

/** The intention to show at session start, or null. Shown only when
 *  the writer opted in, the session is live, and they wrote one. */
export function sessionIntentionToShow(
  state: GoalsState,
  session: WritingSessionRecord | null,
): string | null {
  if (!state.showIntentionAtSessionStart || session === null) return null;
  if (session.endedAt !== null) return null;
  return session.intention;
}

export interface ParkNoteHandoff {
  note: string;
  sessionId: string;
  /** When the session that parked it ended (or started, if unknown). */
  at: number;
}

/** Most recent park note for a document (null documentId = global
 *  sessions only), for the coordinator to feed into resumption.
 *  Private sessions are included: the caller already holds this
 *  state under the document's privacy, and the note is the writer's
 *  own cue back to themselves. */
export function latestParkNote(
  state: GoalsState,
  documentId: string | null,
): ParkNoteHandoff | null {
  let best: ParkNoteHandoff | null = null;
  for (const session of state.sessions) {
    if (session.documentId !== documentId || session.parkNote === null) continue;
    const at = session.endedAt ?? session.startedAt;
    if (best === null || at > best.at) {
      best = { note: session.parkNote, sessionId: session.id, at };
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Copy: neutral, retrospective, audited                               */
/* ------------------------------------------------------------------ */

const UNIT_LABELS: Record<ProcessGoalKind, { one: string; many: string }> = {
  sessions: { one: "session", many: "sessions" },
  minutes: { one: "minute", many: "minutes" },
  scenes: { one: "scene", many: "scenes" },
  bars: { one: "bar explored", many: "bars explored" },
  words: { one: "word", many: "words" },
};

export function processUnitLabel(kind: ProcessGoalKind, amount: number): string {
  const unit = UNIT_LABELS[kind];
  return `${amount.toLocaleString("en-US")} ${amount === 1 ? unit.one : unit.many}`;
}

/** "25 minutes · 12 bars explored · intention: finish this hook".
 *  Zero counts are omitted rather than displayed as zeroes; a
 *  session with nothing counted still happened and says so. */
export function sessionSummaryLabel(session: WritingSessionRecord): string {
  const parts: string[] = [];
  if (session.minutes > 0) parts.push(processUnitLabel("minutes", session.minutes));
  if (session.bars > 0) parts.push(processUnitLabel("bars", session.bars));
  if (session.scenes > 0) parts.push(processUnitLabel("scenes", session.scenes));
  if (session.words !== 0) {
    parts.push(
      session.words > 0
        ? processUnitLabel("words", session.words)
        : `${processUnitLabel("words", Math.abs(session.words))} trimmed`,
    );
  }
  if (parts.length === 0) parts.push("A session, counted");
  if (session.intention !== null) parts.push(`intention: ${session.intention}`);
  return parts.join(" · ");
}

/* ------------------------------------------------------------------ */
/* Cumulative writing days: only ever grows                            */
/* ------------------------------------------------------------------ */

/** Cumulative day milestones. Reaching one is permanent. */
export const CUMULATIVE_DAY_MILESTONES: readonly number[] = [
  1, 3, 7, 14, 30, 50, 75, 100, 150, 200, 300, 365, 500, 750, 1000,
];

export interface CumulativeDaysSummary {
  /** Distinct writing days up to today. Gaps subtract nothing. */
  totalDays: number;
  daysThisWeek: number;
  daysThisMonth: number;
  daysThisYear: number;
  totalSessions: number;
  totalMinutes: number;
  firstDayKey: string | null;
  lastDayKey: string | null;
  milestoneReached: number | null;
  nextMilestone: number | null;
  /** Sessions dated after today (clock travel / backfill): held
   *  out of the counts until their day arrives, never dropped. */
  futureSessions: number;
  /** Whether private sessions were included in these figures. */
  includesPrivate: boolean;
  message: string;
}

export interface CumulativeDaysOptions {
  todayKey?: string;
  timeZone?: string;
  now?: number;
  /** Defaults to the writer's countPrivateDocuments preference. */
  includePrivate?: boolean;
}

export function cumulativeDaysSummary(
  state: GoalsState,
  options: CumulativeDaysOptions = {},
): CumulativeDaysSummary {
  const todayKey =
    options.todayKey ?? goalDateKey(options.now ?? Date.now(), options.timeZone);
  const includesPrivate = options.includePrivate ?? state.countPrivateDocuments;

  const dayKeys = new Set(state.cumulativeDayKeys);
  if (includesPrivate) {
    for (const key of state.privateDayKeys) dayKeys.add(key);
  }
  const pastDays = [...dayKeys].filter((key) => key <= todayKey).sort();
  const weekStart = weekStartGoalDateKey(todayKey);

  let totalSessions = 0;
  let totalMinutes = 0;
  let futureSessions = 0;
  for (const session of state.sessions) {
    if (session.isPrivate && !includesPrivate) continue;
    if (session.dateKey > todayKey) {
      futureSessions++;
      continue;
    }
    totalSessions++;
    totalMinutes += session.minutes;
  }

  const totalDays = pastDays.length;
  let milestoneReached: number | null = null;
  let nextMilestone: number | null = null;
  for (const milestone of CUMULATIVE_DAY_MILESTONES) {
    if (totalDays >= milestone) milestoneReached = milestone;
    else {
      nextMilestone = milestone;
      break;
    }
  }

  const message =
    totalDays === 0
      ? "No writing days yet. The first session starts the count, whenever it comes."
      : `${totalDays.toLocaleString("en-US")} writing day${totalDays === 1 ? "" : "s"} so far. Every day written stays counted.`;

  return {
    totalDays,
    daysThisWeek: pastDays.filter((key) => key >= weekStart).length,
    daysThisMonth: pastDays.filter((key) => key.slice(0, 7) === todayKey.slice(0, 7))
      .length,
    daysThisYear: pastDays.filter((key) => key.slice(0, 4) === todayKey.slice(0, 4))
      .length,
    totalSessions,
    totalMinutes,
    firstDayKey: pastDays[0] ?? null,
    lastDayKey: pastDays[pastDays.length - 1] ?? null,
    milestoneReached,
    nextMilestone,
    futureSessions,
    includesPrivate,
    message,
  };
}

/* ------------------------------------------------------------------ */
/* Goal progress + honest pace                                         */
/* ------------------------------------------------------------------ */

export interface ProcessGoalPace {
  /** Calendar days from today to the deadline (0 = today/past). */
  calendarDaysLeft: number;
  /** Estimated writing days in that span at the writer's chosen
   *  days-per-week (all calendar days when unset). An estimate,
   *  labeled as one: which weekdays are writing days is the
   *  writer's business, not the app's. */
  writingDaysLeft: number;
  /** Ceil of remaining / writing days left; 0 when met. */
  perWritingDay: number;
  deadlinePassed: boolean;
  label: string;
}

export interface ProcessGoalProgress {
  goal: ProcessGoal;
  /** Amount counted in the goal's window, floored at 0 for display. */
  amount: number;
  /** Raw sum before flooring (words can net negative). */
  rawAmount: number;
  target: number;
  remaining: number;
  /** 0..1 uncapped; percent is capped for bars. */
  ratio: number;
  percent: number;
  met: boolean;
  /** Sessions that contributed to the window. */
  sessionsCounted: number;
  /** Window description: "this week", "this session", "so far". */
  windowLabel: string;
  pace: ProcessGoalPace | null;
  label: string;
}

export interface ProcessGoalProgressOptions {
  todayKey?: string;
  timeZone?: string;
  now?: number;
  includePrivate?: boolean;
}

function sessionAmount(
  session: WritingSessionRecord,
  kind: ProcessGoalKind,
  now: number,
): number {
  switch (kind) {
    case "sessions":
      return 1;
    case "minutes":
      // A live session counts its elapsed minutes so far.
      return session.endedAt === null
        ? Math.max(
            session.minutes,
            Math.min(
              MAX_SESSION_MINUTES,
              Math.max(0, Math.round((now - session.startedAt) / 60_000)),
            ),
          )
        : session.minutes;
    case "scenes":
      return session.scenes;
    case "bars":
      return session.bars;
    case "words":
      return session.words;
  }
}

/**
 * Progress vs what the writer chose. Windows:
 *  - overall: sessions from the goal's creation onward (work done
 *    before choosing the goal is not retroactively claimed by it);
 *  - per-week: the current Mon–Sun week;
 *  - per-session: the latest session (live or most recent) in scope.
 * Scope: a document goal counts that document's sessions; a global
 * goal counts all. Private sessions count only on writer opt-in.
 * Future-dated sessions are held out until their day arrives.
 */
export function processGoalProgress(
  state: GoalsState,
  goal: ProcessGoal,
  options: ProcessGoalProgressOptions = {},
): ProcessGoalProgress {
  const now = options.now ?? Date.now();
  const todayKey = options.todayKey ?? goalDateKey(now, options.timeZone);
  const includePrivate = options.includePrivate ?? state.countPrivateDocuments;

  const inScope = state.sessions.filter(
    (session) =>
      (goal.documentId === null || session.documentId === goal.documentId) &&
      (includePrivate || !session.isPrivate) &&
      session.dateKey <= todayKey,
  );

  let windowSessions: WritingSessionRecord[];
  let windowLabel: string;
  if (goal.cadence === "per-week") {
    const weekStart = weekStartGoalDateKey(todayKey);
    const weekEnd = addDaysToGoalDateKey(weekStart, 6);
    windowSessions = inScope.filter(
      (session) => session.dateKey >= weekStart && session.dateKey <= weekEnd,
    );
    windowLabel = "this week";
  } else if (goal.cadence === "per-session") {
    const latest = [...inScope].sort(
      (a, b) => b.startedAt - a.startedAt || b.id.localeCompare(a.id),
    )[0];
    windowSessions = latest ? [latest] : [];
    windowLabel = latest?.endedAt === null ? "this session" : "latest session";
  } else {
    windowSessions = inScope.filter((session) => session.startedAt >= goal.createdAt);
    windowLabel = "so far";
  }

  const rawAmount = windowSessions.reduce(
    (sum, session) => sum + sessionAmount(session, goal.kind, now),
    0,
  );
  const amount = Math.max(0, rawAmount);
  const remaining = Math.max(0, goal.target - amount);
  const ratio = amount / goal.target;
  const percent = Math.min(100, Math.round(ratio * 1000) / 10);
  const met = amount >= goal.target;

  const pace =
    goal.cadence === "overall" && goal.deadlineDateKey !== null
      ? goalPace(goal, remaining, met, todayKey)
      : null;

  const amountLabel = processUnitLabel(goal.kind, amount);
  const targetLabel = processUnitLabel(goal.kind, goal.target);
  let label: string;
  if (goal.state === "paused") {
    label = `Paused at ${amountLabel} of ${targetLabel} ${windowLabel}. What you have done stays counted; resume whenever it suits.`;
  } else if (goal.state === "retired") {
    label = `Retired at ${amountLabel} of ${targetLabel} ${windowLabel}. The days that went into it stay in your cumulative count.`;
  } else if (met) {
    label = `Goal met: ${amountLabel} ${windowLabel}, against your ${targetLabel}. Nicely done.`;
  } else if (windowSessions.length === 0 && goal.cadence !== "overall") {
    label = `Your goal: ${targetLabel} ${windowLabel}. Nothing counted yet — the next session starts it.`;
  } else {
    label = `${amountLabel} of ${targetLabel} ${windowLabel} · ${processUnitLabel(goal.kind, remaining)} to go, at your pace.`;
  }

  return {
    goal,
    amount,
    rawAmount,
    target: goal.target,
    remaining,
    ratio,
    percent,
    met,
    sessionsCounted: windowSessions.length,
    windowLabel,
    pace,
    label,
  };
}

function goalPace(
  goal: ProcessGoal,
  remaining: number,
  met: boolean,
  todayKey: string,
): ProcessGoalPace {
  const deadline = goal.deadlineDateKey!;
  const calendarDaysLeft = Math.max(0, diffGoalDateKeys(todayKey, deadline));
  const deadlinePassed = diffGoalDateKeys(todayKey, deadline) < 0;
  // Inclusive span (today and the deadline day both count) scaled by
  // the writer's rhythm; at least one writing day while time remains.
  const spanDays = calendarDaysLeft + 1;
  const writingDaysLeft = deadlinePassed
    ? 0
    : goal.writingDaysPerWeek === null
      ? spanDays
      : Math.max(1, Math.round((spanDays * goal.writingDaysPerWeek) / 7));
  const perWritingDay =
    met || remaining === 0
      ? 0
      : Math.ceil(remaining / Math.max(1, writingDaysLeft));

  let label: string;
  if (met) {
    label = "Met, with the date you picked still ahead or just reached.";
  } else if (deadlinePassed) {
    label =
      `The date you picked has passed, with ${processUnitLabel(goal.kind, remaining)} ` +
      "still to go. Keep the goal, choose a new date, or retire it — as you like.";
  } else if (calendarDaysLeft === 0) {
    label = `Today is the date you picked: ${processUnitLabel(goal.kind, remaining)} to go, if today is a writing day.`;
  } else {
    const rhythm =
      goal.writingDaysPerWeek === null
        ? `over the next ${calendarDaysLeft} day${calendarDaysLeft === 1 ? "" : "s"}`
        : `on about ${writingDaysLeft} writing day${writingDaysLeft === 1 ? "" : "s"} at your ${goal.writingDaysPerWeek}-day-a-week rhythm`;
    label = `About ${processUnitLabel(goal.kind, perWritingDay)} per writing day ${rhythm} reaches your goal by the date you picked.`;
  }
  return { calendarDaysLeft, writingDaysLeft, perWritingDay, deadlinePassed, label };
}

/** Progress for every goal, in the writer's list order. Retired
 *  goals are included (their record is history, not clutter to hide
 *  from the model); the UI decides what to render. */
export function allGoalProgress(
  state: GoalsState,
  options: ProcessGoalProgressOptions = {},
): ProcessGoalProgress[] {
  return state.goals.map((goal) => processGoalProgress(state, goal, options));
}

/* ------------------------------------------------------------------ */
/* Serialization + store, with the private-plaintext guard             */
/* ------------------------------------------------------------------ */

export type GoalsStorageKind = "plaintext" | "private-envelope";

export class GoalsPrivacyError extends Error {
  constructor() {
    super(
      "Refusing to store goals/sessions state in plaintext: it contains " +
        "private-document sessions (writer words in intentions/park notes, " +
        "plus document-linked activity). Route it through the private " +
        "envelope, or persist withoutPrivateSessions() instead.",
    );
    this.name = "GoalsPrivacyError";
  }
}

export function hasPrivateSessions(state: GoalsState): boolean {
  return state.sessions.some((session) => session.isPrivate);
}

/**
 * The plaintext-safe projection: private sessions and private day
 * keys removed. Non-private goals, sessions, cumulative days, and
 * preferences survive untouched. Private cumulative days do not
 * survive in this projection — privacy wins over the count, and
 * the envelope path preserves both.
 */
export function withoutPrivateSessions(state: GoalsState): GoalsState {
  if (!hasPrivateSessions(state) && state.privateDayKeys.length === 0) return state;
  return {
    ...state,
    sessions: state.sessions.filter((session) => !session.isPrivate),
    privateDayKeys: [],
  };
}

/**
 * Serialize for storage. Throws GoalsPrivacyError when private
 * sessions are present and the destination is plaintext.
 * `preservedUnknown` carries fields a newer build wrote, verbatim.
 */
export function serializeGoalsState(
  state: GoalsState,
  storage: GoalsStorageKind,
  preservedUnknown: Record<string, unknown> = {},
): string {
  if (storage === "plaintext" && hasPrivateSessions(state)) {
    throw new GoalsPrivacyError();
  }
  return JSON.stringify({ ...preservedUnknown, ...state });
}

export interface ParsedGoalsState {
  state: GoalsState;
  /** Unknown top-level fields, to preserve verbatim on re-save. */
  preservedUnknown: Record<string, unknown>;
}

const KNOWN_KEYS: ReadonlySet<string> = new Set([
  "version",
  "goals",
  "sessions",
  "cumulativeDayKeys",
  "privateDayKeys",
  "invitationDismissedAt",
  "showIntentionAtSessionStart",
  "countPrivateDocuments",
  "updatedAt",
]);

export function parseGoalsState(raw: string | null): ParsedGoalsState {
  if (raw === null || raw === "") {
    return { state: createGoalsState(0), preservedUnknown: {} };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { state: createGoalsState(0), preservedUnknown: {} };
  }
  if (!isRecord(parsed)) {
    return { state: createGoalsState(0), preservedUnknown: {} };
  }
  const preservedUnknown: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!KNOWN_KEYS.has(key)) preservedUnknown[key] = value;
  }
  return { state: normalizeGoalsState(parsed), preservedUnknown };
}

/**
 * Goals/sessions store over the foundation KV seam. `storage`
 * declares what the backing store is: pass "private-envelope" only
 * when it encrypts at rest with the documents' privacy. The default
 * plaintext store refuses private state on save and (defense in
 * depth) strips private sessions from anything it somehow contains
 * on load, rather than handing them back as plaintext-derived data.
 */
export class GoalsStateStore {
  readonly #store: FoundationStore;
  readonly #storage: GoalsStorageKind;

  constructor(store: FoundationStore, storage: GoalsStorageKind = "plaintext") {
    this.#store = store;
    this.#storage = storage;
  }

  load(): GoalsState {
    const { state } = parseGoalsState(this.#store.getItem(GOALS_STORE_KEY));
    return this.#storage === "plaintext" ? withoutPrivateSessions(state) : state;
  }

  save(state: GoalsState): void {
    const { preservedUnknown } = parseGoalsState(
      this.#store.getItem(GOALS_STORE_KEY),
    );
    this.#store.setItem(
      GOALS_STORE_KEY,
      serializeGoalsState(state, this.#storage, preservedUnknown),
    );
  }

  clear(): void {
    this.#store.removeItem(GOALS_STORE_KEY);
  }
}
