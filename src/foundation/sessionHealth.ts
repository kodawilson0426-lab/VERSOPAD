// VersoPad wave19 lane8 — session health (foundation).
//
// Descriptive layer only. It answers, in writer-facing terms and
// with no UI, storage, timers, network, or bridge calls:
//
//   - "Is a session still open, and can it be closed honestly?"
//     describeSessionRecord / describeSessionHealth look at the
//     open session's age and its last recorded activity (a
//     heartbeat the recorder may stamp). An open session with
//     recent activity is simply in progress. One that has been
//     quiet for a long time may have been left open by a killed
//     app — and then the honest end time, if there is one, is the
//     last recorded activity, never a guessed "now". This module
//     suggests that end; it never closes anything itself.
//   - "Can I trust my session records?" summarizeSessionHistory
//     checks the records themselves, not the writing: times that
//     cannot be read as written (end before start, future stamps,
//     a session marked complete with no end), recorded lengths
//     that disagree with their start/end, active/paused time that
//     exceeds the wall time it sits inside, word counts that do
//     not add up, duplicate copies of one session, and sessions
//     that overlap in wall-clock time (reported, not merged —
//     parallel sessions on two pieces can be real).
//
// This complements, and does not repeat, its neighbours:
// readingStats.describeSessionStats and focusDepth.describeFocusDepth
// summarize what sessions looked like (totals, pace, shapes),
// goals.ts owns writer-chosen process goals and the session record
// lifecycle, autosaveTrust.ts answers "can I close this document
// and lose nothing", and journal/session.ts owns private-document
// unlock sessions. None of them audits whether the session records
// on file are internally consistent or whether an open session was
// abandoned mid-flight; that is the gap this module fills.
//
// Inputs are structural metadata a coordinator already has:
// WritingSessionRecord (goals.ts) and FocusSessionInput
// (focusDepth.ts) shapes fit as-is, plus an optional activity
// stamp (`lastActivityAt` / `heartbeatAt` / `updatedAt`) a recorder
// can maintain while a session is open.
//
// Privacy rules, applied throughout:
//   - Intention and park-note text is never retained or returned;
//     only whether one is present. Document titles likewise.
//   - Document ids are never returned. Session ids are returned
//     only for non-private sessions, so a panel can point at the
//     record that needs a look; private sessions contribute to
//     aggregate counts (including their issue counts, so a corrupt
//     private record is not invisible) but are never listed.
//   - Duplicate/overlap detection uses ids internally; nothing
//     private is echoed back through those paths either.
//
// Honesty rules:
//   - Unknown is not zero, and absent is not open. A record with
//     no end field and no in-progress flag has an unknown end, not
//     an invented one; a session with no activity stamp has
//     unknown liveness, however long it has been open — duration
//     alone never proves abandonment.
//   - A recorded length that differs from start/end is a note,
//     not an error: goals.ts lets the writer supply their own
//     minutes, and their figure may be the true one.
//   - A dateKey is only judged against the start time when the
//     caller supplies a timeZone; without one, the local day the
//     session started in cannot be reconstructed honestly.
//   - Overlap and duplicate copies are excluded from duration
//     totals on a stated basis (first copy wins), so double-
//     recorded time is never silently counted twice.
//
// Descriptive means descriptive: no score, no streak, no framing
// of the writer — every issue describes a record. The one
// suggestion line is factual ("closing the open session at its
// last recorded activity would record an end time without
// guessing") and is null when there is nothing useful to suggest.
//
// All normalization is defensive and total: corrupt records degrade
// field-by-field and never throw. The caller owns the clock — pass
// `now` in options for deterministic results; it only falls back to
// the real clock when omitted or invalid.

import {
  BACKUP_CLOCK_SKEW_TOLERANCE_MS,
  formatBackupAge,
  formatBackupAgeShort,
  parseBackupTime,
  type BackupTimeInput,
} from "./backupHealth";
import { goalDateKey, isGoalDateKey } from "./goals";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function plural(amount: number, one: string, many: string): string {
  return `${formatCount(amount)} ${amount === 1 ? one : many}`;
}

function cleanId(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** A count that may legitimately be negative (net words). */
function cleanSignedCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(value)
    : null;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

function share(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 1000;
}

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Clock-skew allowance, shared with backupHealth: a session
 *  stamped slightly ahead of `now` (another device's clock) still
 *  reads as current; beyond this it is flagged as future-dated. */
export const SESSION_CLOCK_SKEW_TOLERANCE_MS = BACKUP_CLOCK_SKEW_TOLERANCE_MS;

export const SESSION_HEALTH_DISCLAIMER =
  "This view describes session records as recorded. A long pause, " +
  "a short session, and a quiet week are all part of the work; " +
  "nothing here grades the writing or the writer.";

/* ------------------------------------------------------------------ */
/* Time / age / duration formatting                                    */
/* ------------------------------------------------------------------ */

/** A time as the app already stores it: epoch ms, an ISO 8601
 *  string, an HTTP date string, or a Date. */
export type SessionTimeInput = BackupTimeInput;

/** Parse a session time to epoch ms, or null when it cannot be
 *  read honestly (epoch 0, bare numeric strings, and non-dates are
 *  rejected rather than guessed). */
export function parseSessionTime(value: SessionTimeInput): number | null {
  return parseBackupTime(value);
}

function resolveNow(now: SessionTimeInput): number {
  return parseSessionTime(now) ?? Date.now();
}

/** Writer-facing age: "just now", "3 hours ago", "in 2 hours" for a
 *  future stamp, "never" when unknown. */
export function formatSessionAge(ageMs: number | null | undefined): string {
  return formatBackupAge(ageMs);
}

/** Compact age for chips: "just now", "3h ago", "2d ago", "never". */
export function formatSessionAgeShort(ageMs: number | null | undefined): string {
  return formatBackupAgeShort(ageMs);
}

/**
 * How long a session ran: "under a second", "45 seconds",
 * "25 minutes", "1 hour 20 minutes", "2 days 3 hours". Unlike the
 * backup duration formatter this keeps seconds, because a session
 * can honestly be forty seconds long. Invalid is
 * "unknown duration".
 */
export function formatSessionDuration(
  durationMs: number | null | undefined,
): string {
  if (
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {
    return "unknown duration";
  }
  if (durationMs < SECOND_MS) return "under a second";
  const totalSeconds = Math.round(durationMs / SECOND_MS);
  if (totalSeconds < 60) {
    return `${totalSeconds} ${totalSeconds === 1 ? "second" : "seconds"}`;
  }
  const totalMinutes = Math.round(durationMs / MINUTE_MS);
  if (totalMinutes < 60) {
    return `${totalMinutes} ${totalMinutes === 1 ? "minute" : "minutes"}`;
  }
  if (durationMs < DAY_MS) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const hourPart = `${hours} ${hours === 1 ? "hour" : "hours"}`;
    return minutes === 0
      ? hourPart
      : `${hourPart} ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  }
  const totalHours = Math.round(durationMs / HOUR_MS);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const dayPart = `${days} ${days === 1 ? "day" : "days"}`;
  return hours === 0
    ? dayPart
    : `${dayPart} ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

/* ------------------------------------------------------------------ */
/* Kinds                                                               */
/* ------------------------------------------------------------------ */

/** What kind of session a record describes. "writing" is the
 *  general WritingSessionRecord; focus sessions carry a mode in
 *  focusDepth.ts and fold onto "focus" here. */
export type SessionHealthKind =
  | "writing"
  | "focus"
  | "journal"
  | "rehearsal"
  | "unknown";

export const SESSION_HEALTH_KINDS: readonly SessionHealthKind[] = [
  "writing",
  "focus",
  "journal",
  "rehearsal",
  "unknown",
];

const KIND_LABEL: Record<SessionHealthKind, string> = {
  writing: "writing sessions",
  focus: "focus sessions",
  journal: "journal sessions",
  rehearsal: "rehearsal sessions",
  unknown: "other sessions",
};

export function sessionKindLabel(kind: SessionHealthKind): string {
  return KIND_LABEL[kind] ?? KIND_LABEL.unknown;
}

/** Normalize a free-form kind/source/mode string; the surfaces'
 *  own words ("pure-focus", "stage-light", "diary", "performance")
 *  fold onto the kinds, anything unrecognized is honestly
 *  "unknown" rather than guessed as writing. */
export function normalizeSessionKind(value: unknown): SessionHealthKind {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (text === "") return "unknown";
  if (
    text === "writing" ||
    text === "write" ||
    text === "general" ||
    text === "session"
  ) {
    return "writing";
  }
  if (
    text === "focus" ||
    text === "pure" ||
    text === "pure-focus" ||
    text === "stage-light" ||
    text === "stage" ||
    text === "focus-mode"
  ) {
    return "focus";
  }
  if (text === "journal" || text === "diary" || text === "journaling") {
    return "journal";
  }
  if (
    text === "rehearsal" ||
    text === "rehearse" ||
    text === "performance" ||
    text === "practice"
  ) {
    return "rehearsal";
  }
  return "unknown";
}

/* ------------------------------------------------------------------ */
/* Thresholds                                                          */
/* ------------------------------------------------------------------ */

export interface SessionHealthOptions {
  /** Caller-owned clock (epoch ms / ISO / Date). Defaults to now. */
  now?: SessionTimeInput;
  /** IANA zone the sessions' dateKeys were taken in. Only with a
   *  zone is a dateKey judged against its start time. */
  timeZone?: string;
  /** Open session with no recorded activity for longer than this
   *  reads as quiet (default 30 minutes). */
  quietAfterMs?: number;
  /** Open session quiet longer than this reads as long-quiet —
   *  possibly left open (default 4 hours; never below quietAfter). */
  staleOpenAfterMs?: number;
  /** A session longer than this is unusually long (default
   *  24 hours). Descriptive only: a long session can be real. */
  longSessionMs?: number;
  /** Recorded length may differ from start/end by this much
   *  before it is noted (default 90 seconds, covering minute
   *  rounding; a 2%-of-wall allowance applies on top). */
  durationToleranceMs?: number;
  /** Cap on individually listed issues (default 8, 0–50). Counts
   *  are always complete; only the list is capped, and private
   *  sessions are never listed at any cap. */
  maxListedIssues?: number;
}

export interface SessionHealthThresholds {
  quietAfterMs: number;
  staleOpenAfterMs: number;
  longSessionMs: number;
  durationToleranceMs: number;
}

export const DEFAULT_SESSION_QUIET_AFTER_MS = 30 * MINUTE_MS;
export const DEFAULT_SESSION_STALE_OPEN_AFTER_MS = 4 * HOUR_MS;
export const DEFAULT_SESSION_LONG_MS = DAY_MS;
export const DEFAULT_SESSION_DURATION_TOLERANCE_MS = 90 * SECOND_MS;

/**
 * Resolve thresholds defensively: an invalid value (non-finite,
 * <= 0) falls back to its default, and long-quiet never starts
 * before quiet, so widening one cannot invert the bands.
 */
export function resolveSessionHealthThresholds(
  options: SessionHealthOptions = {},
): SessionHealthThresholds {
  const pick = (value: number | undefined, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.round(value)
      : fallback;
  const quietAfterMs = pick(options.quietAfterMs, DEFAULT_SESSION_QUIET_AFTER_MS);
  const staleOpenAfterMs = Math.max(
    quietAfterMs,
    pick(options.staleOpenAfterMs, DEFAULT_SESSION_STALE_OPEN_AFTER_MS),
  );
  return {
    quietAfterMs,
    staleOpenAfterMs,
    longSessionMs: pick(options.longSessionMs, DEFAULT_SESSION_LONG_MS),
    durationToleranceMs: pick(
      options.durationToleranceMs,
      DEFAULT_SESSION_DURATION_TOLERANCE_MS,
    ),
  };
}

function resolveMaxListed(options: SessionHealthOptions): number {
  const value = options.maxListedIssues;
  if (typeof value !== "number" || !Number.isFinite(value)) return 8;
  return Math.round(clamp(value, 0, 50));
}

/* ------------------------------------------------------------------ */
/* Issues                                                              */
/* ------------------------------------------------------------------ */

/** How much a record issue matters. "attention" means the record
 *  cannot be read as written or an open session may have been
 *  left behind; "note" means the figures disagree in a way that
 *  can be legitimate. Both describe the record, never the writer. */
export type SessionIssueSeverity = "attention" | "note";

export type SessionIssueCode =
  | "unreadable-record"
  | "missing-id"
  | "missing-start"
  | "future-start"
  | "future-end"
  | "end-before-start"
  | "completed-without-end"
  | "marked-open-but-ended"
  | "open-without-activity"
  | "open-quiet"
  | "open-stale"
  | "open-overlong"
  | "closed-very-long"
  | "activity-before-start"
  | "activity-after-end"
  | "future-activity"
  | "duration-mismatch"
  | "active-exceeds-wall"
  | "paused-exceeds-wall"
  | "active-plus-paused-exceeds-wall"
  | "stretch-exceeds-active"
  | "negative-count"
  | "words-mismatch"
  | "invalid-date-key"
  | "date-key-mismatch"
  | "duplicate-id"
  | "overlapping-session";

export const SESSION_ISSUE_CODES: readonly SessionIssueCode[] = [
  "unreadable-record",
  "missing-id",
  "missing-start",
  "future-start",
  "future-end",
  "end-before-start",
  "completed-without-end",
  "marked-open-but-ended",
  "open-without-activity",
  "open-quiet",
  "open-stale",
  "open-overlong",
  "closed-very-long",
  "activity-before-start",
  "activity-after-end",
  "future-activity",
  "duration-mismatch",
  "active-exceeds-wall",
  "paused-exceeds-wall",
  "active-plus-paused-exceeds-wall",
  "stretch-exceeds-active",
  "negative-count",
  "words-mismatch",
  "invalid-date-key",
  "date-key-mismatch",
  "duplicate-id",
  "overlapping-session",
];

const ISSUE_LABEL: Record<SessionIssueCode, string> = {
  "unreadable-record": "Record cannot be read",
  "missing-id": "No session id",
  "missing-start": "No readable start time",
  "future-start": "Starts in the future",
  "future-end": "Ends in the future",
  "end-before-start": "Ends before it starts",
  "completed-without-end": "Marked complete with no end time",
  "marked-open-but-ended": "Marked open but has an end time",
  "open-without-activity": "Open, with no activity recorded",
  "open-quiet": "Open and quiet",
  "open-stale": "Open and quiet for a long time",
  "open-overlong": "Open for an unusually long time",
  "closed-very-long": "Unusually long session",
  "activity-before-start": "Activity before the session started",
  "activity-after-end": "Activity after the session ended",
  "future-activity": "Activity stamped in the future",
  "duration-mismatch": "Recorded length differs from start and end",
  "active-exceeds-wall": "Active time longer than the session",
  "paused-exceeds-wall": "Paused time longer than the session",
  "active-plus-paused-exceeds-wall":
    "Active and paused time together longer than the session",
  "stretch-exceeds-active": "Longest stretch longer than the time around it",
  "negative-count": "A count below zero",
  "words-mismatch": "Word change does not match start and end counts",
  "invalid-date-key": "Day key cannot be read",
  "date-key-mismatch": "Day key differs from the start day",
  "duplicate-id": "Duplicate copy of another session",
  "overlapping-session": "Overlaps another session",
};

export function sessionIssueLabel(code: SessionIssueCode): string {
  return ISSUE_LABEL[code] ?? "Session record note";
}

export interface SessionIssue {
  code: SessionIssueCode;
  severity: SessionIssueSeverity;
  label: string;
  /** Plain detail with the figures involved. Never contains
   *  document ids/titles or writer text. */
  detail: string;
}

function issue(
  code: SessionIssueCode,
  severity: SessionIssueSeverity,
  detail: string,
): SessionIssue {
  return { code, severity, label: sessionIssueLabel(code), detail };
}

/* ------------------------------------------------------------------ */
/* Record input + normalization                                        */
/* ------------------------------------------------------------------ */

/**
 * A session record as the app already stores it. WritingSessionRecord
 * (goals.ts) and FocusSessionInput (focusDepth.ts) fit as-is; every
 * field is optional because corrupt records degrade field-by-field.
 * Aliases are accepted, first readable spelling wins.
 */
export interface SessionRecordInput {
  id?: string;
  /** Never returned; only whether the session is linked. */
  documentId?: string | null;
  /** Never retained or returned. */
  documentTitle?: string;
  kind?: string;
  source?: string;
  /** Focus mode spelling ("pure" / "stage-light" / …). */
  mode?: string;
  /** Local calendar day the session started (YYYY-MM-DD). */
  dateKey?: string;
  startedAt?: SessionTimeInput;
  startAt?: SessionTimeInput;
  /** Null while in progress (WritingSessionRecord spelling). */
  endedAt?: SessionTimeInput;
  endAt?: SessionTimeInput;
  completedAt?: SessionTimeInput;
  completed?: boolean;
  inProgress?: boolean;
  /** Last sign of life while open: a heartbeat/activity stamp the
   *  recorder maintains. Aliases: heartbeatAt, lastActiveAt,
   *  updatedAt. */
  lastActivityAt?: SessionTimeInput;
  heartbeatAt?: SessionTimeInput;
  lastActiveAt?: SessionTimeInput;
  updatedAt?: SessionTimeInput;
  durationMs?: number;
  durationSeconds?: number;
  durationMinutes?: number;
  /** WritingSessionRecord spelling of durationMinutes. */
  minutes?: number;
  activeMs?: number;
  activeSeconds?: number;
  activeMinutes?: number;
  pausedMs?: number;
  pausedSeconds?: number;
  pausedMinutes?: number;
  pauseCount?: number;
  interruptions?: number;
  longestStretchMs?: number;
  longestStretchSeconds?: number;
  longestStretchMinutes?: number;
  /** Net words; negative after net deletions, kept honest. */
  wordsDelta?: number;
  /** WritingSessionRecord spelling of wordsDelta. */
  words?: number;
  wordsAtStart?: number;
  wordsAtEnd?: number;
  scenes?: number;
  bars?: number;
  /** Writer's own words: presence only, never retained/returned. */
  intention?: string | null;
  parkNote?: string | null;
  isPrivate?: boolean;
  private?: boolean;
}

export type SessionState = "open" | "closed" | "unknown";

export type SessionLiveness =
  | "closed"
  | "recent-activity"
  | "quiet"
  | "long-quiet"
  | "open-unknown-activity"
  | "unknown";

export type SessionStanding = "sound" | "notes" | "needs-review" | "unknown";

export interface NormalizedSessionRecord {
  /** Session id, or null when missing — and always null for a
   *  private session, whose id is never listed. `hasId` says
   *  whether one exists. */
  id: string | null;
  hasId: boolean;
  kind: SessionHealthKind;
  kindLabel: string;
  isPrivate: boolean;
  hasDocument: boolean;
  hasIntention: boolean;
  hasParkNote: boolean;
  /** Valid YYYY-MM-DD day key, or null. */
  dateKey: string | null;
  startedAt: number | null;
  endedAt: number | null;
  lastActivityAt: number | null;
  state: SessionState;
  liveness: SessionLiveness;
  /** Wall time: end − start when closed; now − start while open;
   *  null when it cannot be known (no start, unknown end, or an
   *  interval that cannot be read as written). */
  wallDurationMs: number | null;
  /** Length as recorded on the record itself, when present. */
  recordedDurationMs: number | null;
  activeMs: number | null;
  pausedMs: number | null;
  longestStretchMs: number | null;
  pauseCount: number | null;
  wordsDelta: number | null;
  wordsAtStart: number | null;
  wordsAtEnd: number | null;
  scenes: number | null;
  bars: number | null;
  /** Age of the start stamp at `now`; negative when future. */
  startedAgeMs: number | null;
  /** How long since the last recorded activity; null when none. */
  activityAgeMs: number | null;
  /**
   * An end time that could be recorded without guessing — the
   * last recorded activity — when the session is open and
   * long-quiet/overlong, or marked complete with no end. Null
   * otherwise, including when no activity was ever recorded:
   * this module never invents an end.
   */
  suggestedEndAt: number | null;
  issues: SessionIssue[];
  standing: SessionStanding;
}

interface InternalRecord {
  record: NormalizedSessionRecord;
  /** Raw id for duplicate detection, private included. Internal
   *  only; never copied into a returned structure. */
  rawId: string | null;
  readable: boolean;
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstTime(
  source: Record<string, unknown>,
  keys: readonly string[],
): number | null {
  for (const key of keys) {
    const parsed = parseSessionTime(source[key] as SessionTimeInput);
    if (parsed !== null) return parsed;
  }
  return null;
}

function hasAnyKey(
  source: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return keys.some((key) => key in source && source[key] !== undefined);
}

/** First readable duration spelling, in ms. A negative or
 *  non-finite spelling is unreadable, not zero. */
function firstDurationMs(
  source: Record<string, unknown>,
  spellings: readonly (readonly [string, number])[],
): number | null {
  for (const [key, factor] of spellings) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      return Math.round(value * factor);
    }
  }
  return null;
}

function normalizeInternal(
  input: SessionRecordInput | null | undefined,
  options: SessionHealthOptions,
  now: number,
  thresholds: SessionHealthThresholds,
): InternalRecord {
  if (!isRecordObject(input)) {
    const record: NormalizedSessionRecord = {
      id: null,
      hasId: false,
      kind: "unknown",
      kindLabel: sessionKindLabel("unknown"),
      isPrivate: false,
      hasDocument: false,
      hasIntention: false,
      hasParkNote: false,
      dateKey: null,
      startedAt: null,
      endedAt: null,
      lastActivityAt: null,
      state: "unknown",
      liveness: "unknown",
      wallDurationMs: null,
      recordedDurationMs: null,
      activeMs: null,
      pausedMs: null,
      longestStretchMs: null,
      pauseCount: null,
      wordsDelta: null,
      wordsAtStart: null,
      wordsAtEnd: null,
      scenes: null,
      bars: null,
      startedAgeMs: null,
      activityAgeMs: null,
      suggestedEndAt: null,
      issues: [
        issue(
          "unreadable-record",
          "attention",
          "This entry is not a session record that can be read.",
        ),
      ],
      standing: "unknown",
    };
    return { record, rawId: null, readable: false };
  }

  const source = input as Record<string, unknown>;
  const issues: SessionIssue[] = [];

  const isPrivate = source.isPrivate === true || source.private === true;
  const rawId = cleanId(source.id);
  if (rawId === null) {
    issues.push(
      issue(
        "missing-id",
        "note",
        "Without an id this session cannot be told apart from a duplicate copy.",
      ),
    );
  }
  const kind = normalizeSessionKind(source.kind ?? source.source ?? source.mode);
  const hasDocument = cleanId(source.documentId) !== null;
  const hasIntention =
    typeof source.intention === "string" && source.intention.trim() !== "";
  const hasParkNote =
    typeof source.parkNote === "string" && source.parkNote.trim() !== "";

  const startedAt = firstTime(source, ["startedAt", "startAt"]);
  const endedAt = firstTime(source, ["endedAt", "endAt", "completedAt"]);
  const lastActivityAt = firstTime(source, [
    "lastActivityAt",
    "heartbeatAt",
    "lastActiveAt",
    "updatedAt",
  ]);
  const endFieldPresent = hasAnyKey(source, ["endedAt", "endAt", "completedAt"]);
  const markedComplete = source.completed === true;
  const markedOpen =
    source.inProgress === true || source.completed === false;

  let state: SessionState;
  if (endedAt !== null) state = "closed";
  else if (markedComplete) state = "unknown";
  else if (
    markedOpen ||
    (endFieldPresent &&
      (source.endedAt === null ||
        source.endAt === null ||
        source.completedAt === null))
  ) {
    state = "open";
  } else {
    // No end and nothing saying it is open: the end is unknown.
    // Absent is not open, and no end is invented for it.
    state = "unknown";
  }

  if (startedAt === null) {
    issues.push(
      issue(
        "missing-start",
        "attention",
        "Without a readable start time this session cannot be placed or measured.",
      ),
    );
  } else if (startedAt - now > SESSION_CLOCK_SKEW_TOLERANCE_MS) {
    issues.push(
      issue(
        "future-start",
        "attention",
        `The start time is ${formatSessionDuration(startedAt - now)} ahead of the clock.`,
      ),
    );
  }
  if (endedAt !== null && endedAt - now > SESSION_CLOCK_SKEW_TOLERANCE_MS) {
    issues.push(
      issue(
        "future-end",
        "attention",
        `The end time is ${formatSessionDuration(endedAt - now)} ahead of the clock.`,
      ),
    );
  }
  const intervalReadable =
    startedAt !== null && endedAt !== null && endedAt >= startedAt;
  if (startedAt !== null && endedAt !== null && endedAt < startedAt) {
    issues.push(
      issue(
        "end-before-start",
        "attention",
        `The end time is ${formatSessionDuration(startedAt - endedAt)} before the start time.`,
      ),
    );
  }
  if (markedComplete && endedAt === null) {
    issues.push(
      issue(
        "completed-without-end",
        "attention",
        "The session is marked complete, but no end time was recorded.",
      ),
    );
  }
  if (markedOpen && endedAt !== null) {
    issues.push(
      issue(
        "marked-open-but-ended",
        "note",
        "The session is marked as in progress, but it also has an end time; the end time is used here.",
      ),
    );
  }

  // Day key: shape always; agreement with the start day only when
  // the caller names the zone the key was taken in.
  let dateKey: string | null = null;
  if (source.dateKey !== undefined && source.dateKey !== null) {
    if (isGoalDateKey(source.dateKey)) {
      dateKey = source.dateKey;
      if (
        startedAt !== null &&
        typeof options.timeZone === "string" &&
        options.timeZone !== ""
      ) {
        const startDay = goalDateKey(startedAt, options.timeZone);
        if (startDay !== "" && startDay !== dateKey) {
          issues.push(
            issue(
              "date-key-mismatch",
              "note",
              `The day key is ${dateKey}, but the session started on ${startDay} in the given time zone.`,
            ),
          );
        }
      }
    } else {
      issues.push(
        issue(
          "invalid-date-key",
          "note",
          "The day key is not a readable calendar day, so this session cannot be counted toward a day.",
        ),
      );
    }
  }

  const recordedDurationMs = firstDurationMs(source, [
    ["durationMs", 1],
    ["durationSeconds", SECOND_MS],
    ["durationMinutes", MINUTE_MS],
    ["minutes", MINUTE_MS],
  ]);
  const activeMs = firstDurationMs(source, [
    ["activeMs", 1],
    ["activeSeconds", SECOND_MS],
    ["activeMinutes", MINUTE_MS],
  ]);
  const pausedMs = firstDurationMs(source, [
    ["pausedMs", 1],
    ["pausedSeconds", SECOND_MS],
    ["pausedMinutes", MINUTE_MS],
  ]);
  const longestStretchMs = firstDurationMs(source, [
    ["longestStretchMs", 1],
    ["longestStretchSeconds", SECOND_MS],
    ["longestStretchMinutes", MINUTE_MS],
  ]);

  let wallDurationMs: number | null = null;
  if (state === "closed" && intervalReadable && startedAt !== null && endedAt !== null) {
    wallDurationMs = endedAt - startedAt;
  } else if (state === "open" && startedAt !== null && now >= startedAt) {
    wallDurationMs = now - startedAt;
  }

  // Recorded length vs wall length (closed sessions only; while
  // open the wall is still growing). A difference is a note: the
  // writer may have supplied their own minutes.
  if (
    state === "closed" &&
    wallDurationMs !== null &&
    recordedDurationMs !== null
  ) {
    const tolerance = Math.max(
      thresholds.durationToleranceMs,
      Math.round(wallDurationMs * 0.02),
    );
    if (Math.abs(recordedDurationMs - wallDurationMs) > tolerance) {
      issues.push(
        issue(
          "duration-mismatch",
          "note",
          `The recorded length is ${formatSessionDuration(recordedDurationMs)}, but start to end is ${formatSessionDuration(wallDurationMs)}. Either figure could be the writer's own.`,
        ),
      );
    }
  }

  // Active / paused / stretch must fit inside the wall they sit in.
  // Judged only against a readable closed wall, or an open wall
  // that has had time to contain them.
  if (wallDurationMs !== null) {
    const slack = thresholds.durationToleranceMs;
    const activeExceeds = activeMs !== null && activeMs > wallDurationMs + slack;
    const pausedExceeds = pausedMs !== null && pausedMs > wallDurationMs + slack;
    if (activeExceeds) {
      issues.push(
        issue(
          "active-exceeds-wall",
          "note",
          `Active time (${formatSessionDuration(activeMs)}) is longer than the session itself (${formatSessionDuration(wallDurationMs)}).`,
        ),
      );
    }
    if (pausedExceeds) {
      issues.push(
        issue(
          "paused-exceeds-wall",
          "note",
          `Paused time (${formatSessionDuration(pausedMs)}) is longer than the session itself (${formatSessionDuration(wallDurationMs)}).`,
        ),
      );
    }
    if (
      !activeExceeds &&
      !pausedExceeds &&
      activeMs !== null &&
      pausedMs !== null &&
      activeMs + pausedMs > wallDurationMs + slack
    ) {
      issues.push(
        issue(
          "active-plus-paused-exceeds-wall",
          "note",
          `Active plus paused time (${formatSessionDuration(activeMs + pausedMs)}) is longer than the session itself (${formatSessionDuration(wallDurationMs)}).`,
        ),
      );
    }
    const stretchCeiling = activeMs ?? wallDurationMs;
    if (
      longestStretchMs !== null &&
      longestStretchMs > stretchCeiling + slack
    ) {
      issues.push(
        issue(
          "stretch-exceeds-active",
          "note",
          `The longest uninterrupted stretch (${formatSessionDuration(longestStretchMs)}) is longer than the ${activeMs !== null ? "active time" : "session"} around it (${formatSessionDuration(stretchCeiling)}).`,
        ),
      );
    }
  }

  // Counts. Net words may be negative; the rest may not.
  const pauseCount = cleanSignedCount(source.pauseCount ?? source.interruptions);
  const wordsDelta = cleanSignedCount(source.wordsDelta ?? source.words);
  const wordsAtStart = cleanSignedCount(source.wordsAtStart);
  const wordsAtEnd = cleanSignedCount(source.wordsAtEnd);
  const scenes = cleanSignedCount(source.scenes);
  const bars = cleanSignedCount(source.bars);
  const negativeNames: string[] = [];
  if (pauseCount !== null && pauseCount < 0) negativeNames.push("pauses");
  if (wordsAtStart !== null && wordsAtStart < 0) negativeNames.push("starting words");
  if (wordsAtEnd !== null && wordsAtEnd < 0) negativeNames.push("ending words");
  if (scenes !== null && scenes < 0) negativeNames.push("scenes");
  if (bars !== null && bars < 0) negativeNames.push("bars");
  if (negativeNames.length > 0) {
    issues.push(
      issue(
        "negative-count",
        "note",
        `Recorded below zero: ${negativeNames.join(", ")}. Net words can go below zero after deletions; these counts cannot.`,
      ),
    );
  }
  if (
    wordsDelta !== null &&
    wordsAtStart !== null &&
    wordsAtEnd !== null &&
    wordsAtEnd - wordsAtStart !== wordsDelta
  ) {
    issues.push(
      issue(
        "words-mismatch",
        "note",
        `Start and end counts imply a change of ${formatCount(wordsAtEnd - wordsAtStart)} words, but the recorded change is ${formatCount(wordsDelta)}.`,
      ),
    );
  }

  // Activity stamp sanity.
  if (lastActivityAt !== null) {
    if (lastActivityAt - now > SESSION_CLOCK_SKEW_TOLERANCE_MS) {
      issues.push(
        issue(
          "future-activity",
          "attention",
          `The last recorded activity is ${formatSessionDuration(lastActivityAt - now)} ahead of the clock.`,
        ),
      );
    }
    if (startedAt !== null && lastActivityAt < startedAt) {
      issues.push(
        issue(
          "activity-before-start",
          "note",
          "The last recorded activity is before the session started.",
        ),
      );
    }
    if (endedAt !== null && lastActivityAt > endedAt) {
      issues.push(
        issue(
          "activity-after-end",
          "note",
          "The last recorded activity is after the session ended.",
        ),
      );
    }
  }

  // Open-session liveness. Duration alone never proves a session
  // was left behind; only a quiet activity stamp does.
  const activityAgeMs = lastActivityAt === null ? null : now - lastActivityAt;
  let liveness: SessionLiveness;
  if (state === "closed") {
    liveness = "closed";
  } else if (state === "unknown") {
    liveness = "unknown";
  } else if (activityAgeMs === null) {
    liveness = "open-unknown-activity";
    issues.push(
      issue(
        "open-without-activity",
        "note",
        "This session is open, but no activity was recorded for it, so how long it has been quiet cannot be known.",
      ),
    );
  } else if (activityAgeMs > thresholds.staleOpenAfterMs) {
    liveness = "long-quiet";
    issues.push(
      issue(
        "open-stale",
        "attention",
        `This session is still open, with no recorded activity for ${formatSessionDuration(activityAgeMs)}. It may have been left open.`,
      ),
    );
  } else if (activityAgeMs > thresholds.quietAfterMs) {
    liveness = "quiet";
    issues.push(
      issue(
        "open-quiet",
        "note",
        `This session is open and has been quiet for ${formatSessionDuration(activityAgeMs)}.`,
      ),
    );
    // A quiet note and a long-quiet flag are the same axis; only
    // the stronger one is ever reported (the branches above).
  } else {
    liveness = "recent-activity";
  }

  const overlong =
    wallDurationMs !== null && wallDurationMs > thresholds.longSessionMs;
  if (overlong && state === "open") {
    issues.push(
      issue(
        "open-overlong",
        "attention",
        `This session has been open for ${formatSessionDuration(wallDurationMs)}, longer than the usual ${formatSessionDuration(thresholds.longSessionMs)} mark.`,
      ),
    );
  } else if (overlong && state === "closed") {
    issues.push(
      issue(
        "closed-very-long",
        "note",
        `This session ran ${formatSessionDuration(wallDurationMs)}, longer than the usual ${formatSessionDuration(thresholds.longSessionMs)} mark. A long session can be real; it is noted so totals can be read with it in mind.`,
      ),
    );
  }

  // An honest end, when one exists: last recorded activity, for a
  // session that is open and long-quiet/overlong or marked
  // complete without an end. Never invented from the clock.
  let suggestedEndAt: number | null = null;
  if (
    lastActivityAt !== null &&
    startedAt !== null &&
    lastActivityAt >= startedAt &&
    lastActivityAt - now <= SESSION_CLOCK_SKEW_TOLERANCE_MS &&
    ((state === "open" && (liveness === "long-quiet" || overlong)) ||
      (state === "unknown" && markedComplete))
  ) {
    suggestedEndAt = Math.min(lastActivityAt, now);
  }

  const standing: SessionStanding = issues.some(
    (entry) => entry.severity === "attention",
  )
    ? "needs-review"
    : issues.length > 0
      ? "notes"
      : "sound";

  const record: NormalizedSessionRecord = {
    id: isPrivate ? null : rawId,
    hasId: rawId !== null,
    kind,
    kindLabel: sessionKindLabel(kind),
    isPrivate,
    hasDocument,
    hasIntention,
    hasParkNote,
    dateKey,
    startedAt,
    endedAt,
    lastActivityAt,
    state,
    liveness,
    wallDurationMs,
    recordedDurationMs,
    activeMs,
    pausedMs,
    longestStretchMs,
    pauseCount,
    wordsDelta,
    wordsAtStart,
    wordsAtEnd,
    scenes,
    bars,
    startedAgeMs: startedAt === null ? null : now - startedAt,
    activityAgeMs,
    suggestedEndAt,
    issues,
    standing,
  };
  return { record, rawId, readable: true };
}

/**
 * Normalize one session record defensively: corrupt fields degrade
 * to null, writer text and document ids are dropped, and every
 * inconsistency found is listed in `issues`. Never throws.
 */
export function normalizeSessionRecord(
  input: SessionRecordInput | null | undefined,
  options: SessionHealthOptions = {},
): NormalizedSessionRecord {
  return normalizeInternal(
    input,
    options,
    resolveNow(options.now),
    resolveSessionHealthThresholds(options),
  ).record;
}

/* ------------------------------------------------------------------ */
/* One session, described                                              */
/* ------------------------------------------------------------------ */

export interface SessionRecordDescription extends NormalizedSessionRecord {
  headline: string;
  detail: string;
  /** Factual next step, or null when there is nothing to suggest. */
  suggestion: string | null;
  /** True when `suggestedEndAt` offers an end without guessing. */
  canRecoverEnd: boolean;
  startedAgeLabel: string;
  activityAgeLabel: string;
  wallDurationLabel: string;
}

function describeNormalized(
  record: NormalizedSessionRecord,
): SessionRecordDescription {
  const issueText =
    record.issues.length === 0
      ? "Nothing about this record looks inconsistent."
      : record.issues.map((entry) => entry.detail).join(" ");

  let headline: string;
  let suggestion: string | null = null;
  if (record.standing === "unknown") {
    headline = "This session record cannot be read";
    suggestion =
      "Keeping the unreadable entry aside would stop it from distorting session totals.";
  } else if (record.state === "open" && record.liveness === "long-quiet") {
    headline = `Open session, quiet for ${formatSessionDuration(record.activityAgeMs)}`;
    suggestion =
      record.suggestedEndAt !== null
        ? "Closing it at its last recorded activity would record an end time without guessing."
        : "Closing it at a time the writer chooses would record an end; no activity stamp exists to close it at.";
  } else if (record.state === "open" && record.liveness === "quiet") {
    headline = `Open session, quiet for ${formatSessionDuration(record.activityAgeMs)}`;
  } else if (record.state === "open") {
    headline =
      record.wallDurationMs !== null
        ? `Session in progress for ${formatSessionDuration(record.wallDurationMs)}`
        : "Session in progress";
    if (record.suggestedEndAt !== null) {
      suggestion =
        "Closing it at its last recorded activity would record an end time without guessing.";
    } else if (
      record.issues.some((entry) => entry.code === "open-overlong")
    ) {
      suggestion =
        "Closing it at a time the writer chooses would record an end; no activity stamp exists to close it at.";
    }
  } else if (record.state === "closed") {
    headline =
      record.wallDurationMs !== null
        ? `Session of ${formatSessionDuration(record.wallDurationMs)}`
        : "Session with a recorded end";
  } else {
    headline = "Session with no recorded end";
    if (record.suggestedEndAt !== null) {
      suggestion =
        "Recording its last activity as the end would complete this session without guessing.";
    }
  }

  const facts: string[] = [];
  if (record.startedAt !== null) {
    facts.push(`Started ${formatSessionAge(record.startedAgeMs)}.`);
  }
  if (record.state === "closed" && record.wallDurationMs !== null) {
    facts.push(`Ran ${formatSessionDuration(record.wallDurationMs)} start to end.`);
  }
  if (record.recordedDurationMs !== null) {
    facts.push(
      `Recorded length ${formatSessionDuration(record.recordedDurationMs)}.`,
    );
  }
  if (record.lastActivityAt !== null && record.state === "open") {
    facts.push(
      `Last recorded activity ${formatSessionAge(record.activityAgeMs)}.`,
    );
  }
  if (record.wordsDelta !== null) {
    facts.push(
      record.wordsDelta >= 0
        ? `Net change ${plural(record.wordsDelta, "word", "words")}.`
        : `Net change −${plural(-record.wordsDelta, "word", "words")} after deletions.`,
    );
  }

  return {
    ...record,
    headline,
    detail: [...facts, issueText].join(" "),
    suggestion,
    canRecoverEnd: record.suggestedEndAt !== null,
    startedAgeLabel: formatSessionAge(record.startedAgeMs),
    activityAgeLabel: formatSessionAge(record.activityAgeMs),
    wallDurationLabel: formatSessionDuration(record.wallDurationMs),
  };
}

/**
 * Describe one session record: its state, liveness, figures, every
 * inconsistency found, and — for an open session that has gone
 * long-quiet — the honest end time on offer, if one exists.
 */
export function describeSessionRecord(
  input: SessionRecordInput | null | undefined,
  options: SessionHealthOptions = {},
): SessionRecordDescription {
  return describeNormalized(normalizeSessionRecord(input, options));
}

/* ------------------------------------------------------------------ */
/* History summary                                                     */
/* ------------------------------------------------------------------ */

export interface SessionIssueCount {
  code: SessionIssueCode;
  severity: SessionIssueSeverity;
  label: string;
  /** Sessions carrying this issue (a session counts once per code). */
  sessions: number;
}

export interface SessionListedIssue {
  /** Non-private session id, so a panel can point at the record. */
  sessionId: string | null;
  code: SessionIssueCode;
  severity: SessionIssueSeverity;
  label: string;
  detail: string;
}

export interface SessionKindSummary {
  kind: SessionHealthKind;
  label: string;
  sessions: number;
  open: number;
  closed: number;
  unknownEnd: number;
  sessionsWithIssues: number;
}

export interface SessionCompleteness {
  /** Denominator for every share: counted (readable, first-copy)
   *  sessions. */
  basisSessions: number;
  withId: number;
  withStart: number;
  withEnd: number;
  withRecordedDuration: number;
  withWords: number;
  withDocument: number;
  withDateKey: number;
  /** Open sessions carrying an activity stamp, of open sessions. */
  openWithActivity: number;
  openSessions: number;
  withStartShare: number | null;
  withEndShare: number | null;
  withWordsShare: number | null;
}

export interface SessionDurationSummary {
  /** Closed, first-copy sessions with a readable interval: the
   *  basis for total/median/longest. Duplicate copies and
   *  unreadable intervals never enter these figures. */
  basisSessions: number;
  totalMs: number;
  medianMs: number | null;
  longestMs: number | null;
  /** Recorded lengths as written, over counted sessions that
   *  carry one (open sessions included; their figure is whatever
   *  the recorder last wrote). */
  recordedSessions: number;
  recordedTotalMs: number;
  /** Sessions whose recorded length differs from start/end. */
  mismatchSessions: number;
}

export interface SessionOverlapSummary {
  /** Counted sessions with a readable interval (open sessions run
   *  to `now`). */
  basisSessions: number;
  overlappingSessions: number;
  /** Pairs of sessions that share wall-clock time. */
  overlapPairs: number;
  maxConcurrent: number;
  /** Recorded interval time, overlaps counted per session. */
  summedMs: number;
  /** Wall-clock time covered by at least one session. */
  unionMs: number;
  /** summed − union: time covered by more than one session. */
  doubleCoveredMs: number;
}

export interface SessionOpenSummary {
  openSessions: number;
  recentActivity: number;
  quiet: number;
  longQuiet: number;
  unknownActivity: number;
  overlong: number;
  /** Open sessions with an honest end on offer. */
  recoverable: number;
  oldestStartedAt: number | null;
  longestOpenMs: number | null;
}

export type SessionHistoryStanding =
  | "no-records"
  | "sound"
  | "notes"
  | "needs-review";

export interface SessionHistorySummary {
  standing: SessionHistoryStanding;
  headline: string;
  detail: string;
  suggestion: string | null;
  /** Entries handed in, readable or not. */
  totalRecords: number;
  readableRecords: number;
  unreadableRecords: number;
  /** Readable first copies: the basis for breakdowns and totals.
   *  Duplicate copies are counted separately, never double-counted. */
  countedSessions: number;
  privateSessions: number;
  /** Issues found on private sessions, in aggregate only. */
  privateIssueSessions: number;
  openSessions: number;
  closedSessions: number;
  unknownEndSessions: number;
  sessionsWithIssues: number;
  sessionsNeedingReview: number;
  cleanSessions: number;
  cleanShare: number | null;
  duplicateIds: number;
  duplicateCopies: number;
  issueCounts: SessionIssueCount[];
  listedIssues: SessionListedIssue[];
  kinds: SessionKindSummary[];
  completeness: SessionCompleteness;
  duration: SessionDurationSummary;
  overlap: SessionOverlapSummary;
  open: SessionOpenSummary;
  earliestStartedAt: number | null;
  latestStartedAt: number | null;
  distinctDateKeys: number;
  disclaimer: string;
}

function toRecordList(
  input:
    | SessionRecordInput
    | readonly SessionRecordInput[]
    | null
    | undefined,
): SessionRecordInput[] {
  if (input === null || input === undefined) return [];
  return Array.isArray(input) ? [...input] : [input as SessionRecordInput];
}

interface CountedEntry {
  internal: InternalRecord;
  duplicateCopy: boolean;
  extraIssues: SessionIssue[];
}

function summarizeInternal(
  entries: readonly InternalRecord[],
  options: SessionHealthOptions,
  now: number,
): SessionHistorySummary {
  const totalRecords = entries.length;
  const readable = entries.filter((entry) => entry.readable);
  const unreadableRecords = totalRecords - readable.length;

  // Duplicate copies: same raw id seen again. First copy wins for
  // every total; later copies carry the duplicate issue.
  const seenIds = new Map<string, number>();
  const counted: CountedEntry[] = [];
  let duplicateCopies = 0;
  const duplicatedIdSet = new Set<string>();
  for (const entry of readable) {
    const extraIssues: SessionIssue[] = [];
    let duplicateCopy = false;
    if (entry.rawId !== null) {
      const seen = seenIds.get(entry.rawId) ?? 0;
      seenIds.set(entry.rawId, seen + 1);
      if (seen > 0) {
        duplicateCopy = true;
        duplicateCopies += 1;
        duplicatedIdSet.add(entry.rawId);
        extraIssues.push(
          issue(
            "duplicate-id",
            "attention",
            "Another session record carries the same id; this copy is left out of totals so its time is not counted twice.",
          ),
        );
      }
    }
    counted.push({ internal: entry, duplicateCopy, extraIssues });
  }
  const basis = counted.filter((entry) => !entry.duplicateCopy);
  const basisRecords = basis.map((entry) => entry.internal.record);

  // Overlap sweep over counted sessions with a readable interval.
  // Ends process before starts at the same instant, so sessions
  // that merely touch do not overlap.
  interface Interval {
    start: number;
    end: number;
    index: number;
  }
  const intervals: Interval[] = [];
  basisRecords.forEach((record, index) => {
    if (record.startedAt === null) return;
    const end =
      record.state === "closed"
        ? record.endedAt
        : record.state === "open"
          ? now
          : null;
    if (end === null || end <= record.startedAt) return;
    if (record.startedAt - now > SESSION_CLOCK_SKEW_TOLERANCE_MS) return;
    intervals.push({ start: record.startedAt, end, index });
  });
  const events: { at: number; delta: number; index: number }[] = [];
  for (const interval of intervals) {
    events.push({ at: interval.start, delta: 1, index: interval.index });
    events.push({ at: interval.end, delta: -1, index: interval.index });
  }
  events.sort((a, b) => a.at - b.at || a.delta - b.delta);
  let active = 0;
  let maxConcurrent = 0;
  let overlapPairs = 0;
  let unionMs = 0;
  let lastAt: number | null = null;
  const overlappingIndexes = new Set<number>();
  const activeIndexes = new Set<number>();
  for (const event of events) {
    if (lastAt !== null && active > 0 && event.at > lastAt) {
      unionMs += event.at - lastAt;
    }
    if (event.delta === 1) {
      if (active > 0) {
        overlapPairs += active;
        overlappingIndexes.add(event.index);
        for (const other of activeIndexes) overlappingIndexes.add(other);
      }
      active += 1;
      activeIndexes.add(event.index);
      maxConcurrent = Math.max(maxConcurrent, active);
    } else {
      active -= 1;
      activeIndexes.delete(event.index);
    }
    lastAt = event.at;
  }
  const summedMs = intervals.reduce(
    (sum, interval) => sum + (interval.end - interval.start),
    0,
  );
  const overlap: SessionOverlapSummary = {
    basisSessions: intervals.length,
    overlappingSessions: overlappingIndexes.size,
    overlapPairs,
    maxConcurrent,
    summedMs,
    unionMs,
    doubleCoveredMs: Math.max(0, summedMs - unionMs),
  };
  // Overlapping counted sessions carry the note (parallel sessions
  // can be real, so it is never an attention issue by itself).
  for (const index of overlappingIndexes) {
    const entry = basis[index];
    if (entry) {
      entry.extraIssues.push(
        issue(
          "overlapping-session",
          "note",
          "This session shares wall-clock time with another session. Parallel sessions can be real; the overlap is noted so recorded time is not read as wall-clock time.",
        ),
      );
    }
  }

  // Issue accounting. Counted sessions contribute their own issues
  // plus overlap notes; duplicate copies contribute only their
  // duplicate issue, so one corrupt record copied twice is not
  // double-reported. Unreadable entries count once each.
  const issueSessions = new Map<
    SessionIssueCode,
    { severity: SessionIssueSeverity; sessions: number }
  >();
  const addIssueCount = (entry: SessionIssue) => {
    const existing = issueSessions.get(entry.code);
    if (existing) {
      existing.sessions += 1;
      if (entry.severity === "attention") existing.severity = "attention";
    } else {
      issueSessions.set(entry.code, { severity: entry.severity, sessions: 1 });
    }
  };
  let sessionsWithIssues = 0;
  let sessionsNeedingReview = 0;
  let privateIssueSessions = 0;
  const listedCandidates: SessionListedIssue[] = [];
  const collect = (
    record: NormalizedSessionRecord,
    allIssues: readonly SessionIssue[],
    countedForStanding: boolean,
  ) => {
    const byCode = new Map<SessionIssueCode, SessionIssue>();
    for (const entry of allIssues) {
      if (!byCode.has(entry.code)) byCode.set(entry.code, entry);
    }
    for (const entry of byCode.values()) addIssueCount(entry);
    if (countedForStanding && byCode.size > 0) {
      sessionsWithIssues += 1;
      if ([...byCode.values()].some((entry) => entry.severity === "attention")) {
        sessionsNeedingReview += 1;
      }
      if (record.isPrivate) privateIssueSessions += 1;
    }
    if (!record.isPrivate) {
      for (const entry of byCode.values()) {
        listedCandidates.push({
          sessionId: record.id,
          code: entry.code,
          severity: entry.severity,
          label: entry.label,
          detail: entry.detail,
        });
      }
    }
  };
  for (const entry of basis) {
    collect(entry.internal.record, [
      ...entry.internal.record.issues,
      ...entry.extraIssues,
    ], true);
  }
  for (const entry of counted) {
    if (entry.duplicateCopy) {
      collect(entry.internal.record, entry.extraIssues, false);
    }
  }
  for (const entry of entries) {
    if (!entry.readable) {
      for (const found of entry.record.issues) addIssueCount(found);
    }
  }
  const issueCounts: SessionIssueCount[] = [...issueSessions.entries()]
    .map(([code, value]) => ({
      code,
      severity: value.severity,
      label: sessionIssueLabel(code),
      sessions: value.sessions,
    }))
    .sort(
      (a, b) =>
        (a.severity === b.severity ? 0 : a.severity === "attention" ? -1 : 1) ||
        b.sessions - a.sessions ||
        a.code.localeCompare(b.code),
    );
  const severityRank = (value: SessionIssueSeverity) =>
    value === "attention" ? 0 : 1;
  const listedIssues = listedCandidates
    .sort(
      (a, b) =>
        severityRank(a.severity) - severityRank(b.severity) ||
        a.code.localeCompare(b.code) ||
        (a.sessionId ?? "").localeCompare(b.sessionId ?? ""),
    )
    .slice(0, resolveMaxListed(options));

  const openRecords = basisRecords.filter((record) => record.state === "open");
  const closedRecords = basisRecords.filter(
    (record) => record.state === "closed",
  );
  const unknownEndSessions = basisRecords.length - openRecords.length - closedRecords.length;

  const kinds: SessionKindSummary[] = SESSION_HEALTH_KINDS.map((kind) => {
    const ofKind = basis.filter(
      (entry) => entry.internal.record.kind === kind,
    );
    return {
      kind,
      label: sessionKindLabel(kind),
      sessions: ofKind.length,
      open: ofKind.filter((entry) => entry.internal.record.state === "open")
        .length,
      closed: ofKind.filter(
        (entry) => entry.internal.record.state === "closed",
      ).length,
      unknownEnd: ofKind.filter(
        (entry) => entry.internal.record.state === "unknown",
      ).length,
      sessionsWithIssues: ofKind.filter(
        (entry) =>
          entry.internal.record.issues.length + entry.extraIssues.length > 0,
      ).length,
    };
  }).filter((entry) => entry.sessions > 0);

  const completeness: SessionCompleteness = {
    basisSessions: basisRecords.length,
    withId: basisRecords.filter((record) => record.hasId).length,
    withStart: basisRecords.filter((record) => record.startedAt !== null)
      .length,
    withEnd: closedRecords.length,
    withRecordedDuration: basisRecords.filter(
      (record) => record.recordedDurationMs !== null,
    ).length,
    withWords: basisRecords.filter((record) => record.wordsDelta !== null)
      .length,
    withDocument: basisRecords.filter((record) => record.hasDocument).length,
    withDateKey: basisRecords.filter((record) => record.dateKey !== null)
      .length,
    openWithActivity: openRecords.filter(
      (record) => record.lastActivityAt !== null,
    ).length,
    openSessions: openRecords.length,
    withStartShare: share(
      basisRecords.filter((record) => record.startedAt !== null).length,
      basisRecords.length,
    ),
    withEndShare: share(closedRecords.length, basisRecords.length),
    withWordsShare: share(
      basisRecords.filter((record) => record.wordsDelta !== null).length,
      basisRecords.length,
    ),
  };

  const trustworthyWalls = closedRecords
    .map((record) => record.wallDurationMs)
    .filter((value): value is number => value !== null);
  const recordedDurations = basisRecords
    .map((record) => record.recordedDurationMs)
    .filter((value): value is number => value !== null);
  const duration: SessionDurationSummary = {
    basisSessions: trustworthyWalls.length,
    totalMs: trustworthyWalls.reduce((sum, value) => sum + value, 0),
    medianMs: median(trustworthyWalls),
    longestMs:
      trustworthyWalls.length === 0 ? null : Math.max(...trustworthyWalls),
    recordedSessions: recordedDurations.length,
    recordedTotalMs: recordedDurations.reduce((sum, value) => sum + value, 0),
    mismatchSessions:
      issueSessions.get("duration-mismatch")?.sessions ?? 0,
  };

  const openSummary: SessionOpenSummary = {
    openSessions: openRecords.length,
    recentActivity: openRecords.filter(
      (record) => record.liveness === "recent-activity",
    ).length,
    quiet: openRecords.filter((record) => record.liveness === "quiet").length,
    longQuiet: openRecords.filter(
      (record) => record.liveness === "long-quiet",
    ).length,
    unknownActivity: openRecords.filter(
      (record) => record.liveness === "open-unknown-activity",
    ).length,
    overlong: openRecords.filter((record) =>
      record.issues.some((entry) => entry.code === "open-overlong"),
    ).length,
    recoverable: basisRecords.filter(
      (record) => record.suggestedEndAt !== null,
    ).length,
    oldestStartedAt: (() => {
      const openStarts = openRecords
        .map((record) => record.startedAt)
        .filter((value): value is number => value !== null);
      return openStarts.length === 0 ? null : Math.min(...openStarts);
    })(),
    longestOpenMs:
      openRecords.length === 0
        ? null
        : (() => {
            const walls = openRecords
              .map((record) => record.wallDurationMs)
              .filter((value): value is number => value !== null);
            return walls.length === 0 ? null : Math.max(...walls);
          })(),
  };

  const starts = basisRecords
    .map((record) => record.startedAt)
    .filter((value): value is number => value !== null);
  const cleanSessions = basisRecords.length - sessionsWithIssues;

  const standing: SessionHistoryStanding =
    totalRecords === 0
      ? "no-records"
      : sessionsNeedingReview > 0 || unreadableRecords > 0 || duplicateCopies > 0
        ? "needs-review"
        : sessionsWithIssues > 0
          ? "notes"
          : "sound";

  // Headline / detail / suggestion, in priority order: a session
  // left open, then records that cannot be read as written, then
  // duplicates, then overlap, then plain counts.
  const unreadableIntervalSessions =
    (issueSessions.get("end-before-start")?.sessions ?? 0) +
    (issueSessions.get("future-start")?.sessions ?? 0) +
    (issueSessions.get("future-end")?.sessions ?? 0) +
    (issueSessions.get("missing-start")?.sessions ?? 0) +
    (issueSessions.get("completed-without-end")?.sessions ?? 0);

  let headline: string;
  if (totalRecords === 0) {
    headline = "No session records yet";
  } else if (basisRecords.length === 0) {
    headline = "No readable session records";
  } else if (openSummary.longQuiet > 0) {
    headline =
      openSummary.longQuiet === 1
        ? "One open session has been quiet for a long time"
        : `${plural(openSummary.longQuiet, "open session has", "open sessions have")} been quiet for a long time`;
  } else if (sessionsNeedingReview > 0 || unreadableRecords > 0) {
    const needing = sessionsNeedingReview + unreadableRecords;
    headline = `${plural(needing, "session record", "session records")} of ${formatCount(totalRecords)} ${needing === 1 ? "needs" : "need"} a look`;
  } else if (openRecords.length > 0) {
    headline = `${plural(basisRecords.length, "session", "sessions")} on record, ${formatCount(openRecords.length)} still open`;
  } else if (sessionsWithIssues > 0) {
    headline = `${plural(basisRecords.length, "session", "sessions")} on record, with notes on ${formatCount(sessionsWithIssues)}`;
  } else {
    headline = `${plural(basisRecords.length, "session", "sessions")} on record, all reading cleanly`;
  }

  const detailParts: string[] = [];
  if (totalRecords > 0) {
    detailParts.push(
      `${plural(basisRecords.length, "counted session", "counted sessions")}: ${formatCount(closedRecords.length)} closed, ${formatCount(openRecords.length)} open, ${formatCount(unknownEndSessions)} with no recorded end.`,
    );
  }
  if (duplicateCopies > 0) {
    detailParts.push(
      `${plural(duplicateCopies, "duplicate copy is", "duplicate copies are")} left out of totals.`,
    );
  }
  if (unreadableRecords > 0) {
    detailParts.push(
      `${plural(unreadableRecords, "entry", "entries")} could not be read as a session record.`,
    );
  }
  if (overlap.doubleCoveredMs > 0) {
    detailParts.push(
      `${plural(overlap.overlappingSessions, "session shares", "sessions share")} wall-clock time with another, ${formatSessionDuration(overlap.doubleCoveredMs)} covered more than once.`,
    );
  }
  if (duration.basisSessions > 0) {
    detailParts.push(
      `Closed sessions total ${formatSessionDuration(duration.totalMs)} start to end across ${plural(duration.basisSessions, "session", "sessions")}.`,
    );
  }
  const privateSessions = basisRecords.filter(
    (record) => record.isPrivate,
  ).length;
  if (privateSessions > 0) {
    detailParts.push(
      `${plural(privateSessions, "private session is", "private sessions are")} counted in aggregate only and never listed.`,
    );
  }
  if (totalRecords === 0) {
    detailParts.push(
      "When sessions are recorded, their consistency and any session left open will be described here.",
    );
  }

  let suggestion: string | null = null;
  if (openSummary.recoverable > 0) {
    suggestion =
      openSummary.recoverable === 1
        ? "Closing the quiet open session at its last recorded activity would record an end time without guessing."
        : `Closing the ${formatCount(openSummary.recoverable)} quiet sessions at their last recorded activity would record end times without guessing.`;
  } else if (openSummary.longQuiet > 0) {
    suggestion =
      "Closing the long-quiet open session at a time the writer chooses would record an end; no activity stamp exists to close it at.";
  } else if (unreadableIntervalSessions > 0) {
    suggestion = `Reviewing the ${plural(unreadableIntervalSessions, "record", "records")} whose times cannot be read as written would make session totals trustworthy.`;
  } else if (duplicateCopies > 0) {
    suggestion = `Removing the ${plural(duplicateCopies, "duplicate copy", "duplicate copies")} would leave one record per session.`;
  } else if (overlap.doubleCoveredMs > 0) {
    suggestion =
      "If the overlapping sessions were not parallel work on different pieces, checking them for double recording would align recorded time with wall-clock time.";
  }

  return {
    standing,
    headline,
    detail: detailParts.join(" "),
    suggestion,
    totalRecords,
    readableRecords: readable.length,
    unreadableRecords,
    countedSessions: basisRecords.length,
    privateSessions,
    privateIssueSessions,
    openSessions: openRecords.length,
    closedSessions: closedRecords.length,
    unknownEndSessions,
    sessionsWithIssues,
    sessionsNeedingReview,
    cleanSessions,
    cleanShare: share(cleanSessions, basisRecords.length),
    duplicateIds: duplicatedIdSet.size,
    duplicateCopies,
    issueCounts,
    listedIssues,
    kinds,
    completeness,
    duration,
    overlap,
    open: openSummary,
    earliestStartedAt: starts.length === 0 ? null : Math.min(...starts),
    latestStartedAt: starts.length === 0 ? null : Math.max(...starts),
    distinctDateKeys: new Set(
      basisRecords
        .map((record) => record.dateKey)
        .filter((value): value is string => value !== null),
    ).size,
    disclaimer: SESSION_HEALTH_DISCLAIMER,
  };
}

/**
 * Summarize the health of a set of session records: how many are
 * open/closed/unknown-end, which records cannot be read as
 * written, duplicate copies, wall-clock overlap, completeness,
 * and trustworthy closed-session duration totals on a stated
 * basis. Private sessions count in aggregate and are never listed.
 */
export function summarizeSessionHistory(
  input:
    | SessionRecordInput
    | readonly SessionRecordInput[]
    | null
    | undefined,
  options: SessionHealthOptions = {},
): SessionHistorySummary {
  const now = resolveNow(options.now);
  const thresholds = resolveSessionHealthThresholds(options);
  const entries = toRecordList(input).map((record) =>
    normalizeInternal(record, options, now, thresholds),
  );
  return summarizeInternal(entries, options, now);
}

/* ------------------------------------------------------------------ */
/* Whole picture                                                       */
/* ------------------------------------------------------------------ */

export interface SessionHealthInput {
  /** Session records on file (WritingSessionRecord / focus shapes). */
  records?: readonly SessionRecordInput[] | null;
  /** GoalsState spelling of `records`. */
  sessions?: readonly SessionRecordInput[] | null;
  /** The session currently open, when the caller tracks it
   *  separately. Described on its own; if it is also among the
   *  records (same id) it is not double-counted in the history. */
  currentSession?: SessionRecordInput | null;
  /** Alias for currentSession. */
  openSession?: SessionRecordInput | null;
}

export interface SessionHealthDescription {
  standing: SessionHistoryStanding;
  headline: string;
  detail: string;
  suggestion: string | null;
  history: SessionHistorySummary;
  /** The current/open session, described; null when none supplied. */
  current: SessionRecordDescription | null;
  thresholds: SessionHealthThresholds;
  disclaimer: string;
}

/**
 * The whole picture: history health plus the currently open
 * session, with one standing/headline/suggestion. A long-quiet
 * open session outranks record notes, because it is the one thing
 * still accruing time.
 */
export function describeSessionHealth(
  input: SessionHealthInput | readonly SessionRecordInput[] | null | undefined,
  options: SessionHealthOptions = {},
): SessionHealthDescription {
  const now = resolveNow(options.now);
  const thresholds = resolveSessionHealthThresholds(options);
  const container: SessionHealthInput = Array.isArray(input)
    ? { records: input as readonly SessionRecordInput[] }
    : ((input ?? {}) as SessionHealthInput);
  const records = container.records ?? container.sessions ?? [];
  const currentInput = container.currentSession ?? container.openSession ?? null;

  const entries = toRecordList(records).map((record) =>
    normalizeInternal(record, options, now, thresholds),
  );
  const history = summarizeInternal(entries, options, now);

  let current: SessionRecordDescription | null = null;
  let currentInHistory = false;
  if (currentInput !== null && currentInput !== undefined) {
    const internal = normalizeInternal(currentInput, options, now, thresholds);
    current = describeNormalized(internal.record);
    currentInHistory =
      internal.rawId !== null &&
      entries.some((entry) => entry.rawId === internal.rawId);
  }

  const currentNeedsReview =
    current !== null &&
    !currentInHistory &&
    current.standing === "needs-review";
  const currentNotes =
    current !== null && !currentInHistory && current.standing === "notes";

  let standing: SessionHistoryStanding = history.standing;
  if (standing === "no-records" && current !== null) {
    standing = currentNeedsReview
      ? "needs-review"
      : currentNotes
        ? "notes"
        : "sound";
  } else if (currentNeedsReview) {
    standing = "needs-review";
  } else if (currentNotes && standing === "sound") {
    standing = "notes";
  }

  const currentLongQuiet =
    current !== null &&
    current.state === "open" &&
    current.liveness === "long-quiet";
  let headline = history.headline;
  let suggestion = history.suggestion;
  if (currentLongQuiet && current !== null) {
    headline = current.headline;
    suggestion = current.suggestion ?? suggestion;
  } else if (history.standing === "no-records" && current !== null) {
    headline = current.headline;
    suggestion = current.suggestion;
  } else if (suggestion === null && current !== null && !currentInHistory) {
    suggestion = current.suggestion;
  }

  const detailParts = [history.detail];
  if (current !== null && !currentInHistory) {
    detailParts.push(`Current session: ${current.detail}`);
  }

  return {
    standing,
    headline,
    detail: detailParts.filter((part) => part !== "").join(" "),
    suggestion,
    history,
    current,
    thresholds,
    disclaimer: SESSION_HEALTH_DISCLAIMER,
  };
}

