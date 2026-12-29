// VersoPad M10 foundation — autosave trust state (lane 1/8).
//
// The existing save indicator (saved/unsaved/saving/error) answers
// "what is happening right now?" Trust answers the writer's real
// question: "can I close this and lose nothing?" Those differ in
// exactly the cases that lose writing:
//   - an edit lands while a save is in flight; the save succeeds,
//     but it saved the OLD revision — the newest words are not safe;
//   - saves keep failing transiently and retry; "error" alone does
//     not say whether a retry is coming or the writer must act;
//   - the process dies mid-save; on reopen, "saved" from before the
//     kill must not be trusted until the stored bytes verify
//     against the checksum of what was supposed to be saved;
//   - a private document locks with unsaved changes; retrying is
//     pointless and the state must say so, not spin.
//
// This module is a pure reducer + derivation over revision counters
// and the integrity checksum (src/foundation/integrity.ts). The
// canvas keeps owning timers/bridge calls; it dispatches events
// here and renders deriveAutosaveTrust(). mapToSaveState() keeps
// the current SaveStatus component fed without changing it.
//
// Revision discipline: every edit increments `revision`. A save
// captures the revision it is writing. Success/failure only count
// for the revision they name; stale completions can never mark
// newer edits saved or clobber a newer success with an old error.

export type AutosaveStatus =
  | "clean" // opened, no edits yet this session
  | "dirty" // edits not yet saved (debounce pending or retry waiting)
  | "saving" // a save is in flight
  | "saved" // savedRevision === revision
  | "error" // last save failed; edits still unsaved
  | "blocked-locked"; // private document locked with unsaved edits

export type IntegrityTrust = "unverified" | "verified" | "mismatch";

export interface AutosaveErrorInfo {
  code: string;
  message: string;
  at: number;
  retryable: boolean;
}

export interface AutosaveTrustState {
  version: 1;
  documentId: string;
  status: AutosaveStatus;
  /** Edit counter; increments on every edit event. */
  revision: number;
  /** Newest revision known persisted. -1 = nothing saved yet. */
  savedRevision: number;
  /** Revision of the in-flight save, or null. */
  inFlightRevision: number | null;
  /** When the oldest unsaved edit landed (drives at-risk aging). */
  dirtySince: number | null;
  lastSavedAt: number | null;
  lastAttemptAt: number | null;
  consecutiveFailures: number;
  lastError: AutosaveErrorInfo | null;
  /** Checksum digest of the content at savedRevision, when known. */
  savedChecksum: string | null;
  integrity: IntegrityTrust;
}

export function createAutosaveTrustState(
  documentId: string,
  options: { savedChecksum?: string | null; lastSavedAt?: number | null } = {},
): AutosaveTrustState {
  return {
    version: 1,
    documentId,
    status: "clean",
    revision: 0,
    savedRevision: 0,
    inFlightRevision: null,
    dirtySince: null,
    lastSavedAt: options.lastSavedAt ?? null,
    lastAttemptAt: null,
    consecutiveFailures: 0,
    lastError: null,
    savedChecksum: options.savedChecksum ?? null,
    integrity: "unverified",
  };
}

export type AutosaveEvent =
  | { type: "edit"; at: number }
  | { type: "save-started"; revision: number; at: number }
  | { type: "save-succeeded"; revision: number; at: number; checksum?: string }
  | {
      type: "save-failed";
      revision: number;
      at: number;
      code: string;
      message: string;
      retryable: boolean;
    }
  | { type: "locked"; at: number }
  | { type: "unlocked"; at: number }
  | { type: "checksum-verified"; at: number }
  | { type: "checksum-mismatch"; at: number; actualChecksum: string }
  | { type: "reset"; documentId: string };

function hasUnsavedEdits(state: AutosaveTrustState): boolean {
  return state.revision > state.savedRevision;
}

export function reduceAutosaveTrust(
  state: AutosaveTrustState,
  event: AutosaveEvent,
): AutosaveTrustState {
  switch (event.type) {
    case "reset":
      return createAutosaveTrustState(event.documentId);

    case "edit": {
      const revision = state.revision + 1;
      return {
        ...state,
        revision,
        // An in-flight save keeps the status "saving"; the success
        // handler will land on "dirty" because revision moved past
        // the revision it saved. Locked stays locked.
        status:
          state.status === "saving" || state.status === "blocked-locked"
            ? state.status
            : "dirty",
        dirtySince: state.dirtySince ?? event.at,
        // New content is by definition not the verified content.
        integrity: state.integrity === "mismatch" ? "mismatch" : "unverified",
      };
    }

    case "save-started": {
      if (state.status === "blocked-locked") return state;
      // A start for a revision we do not have, or older than what is
      // already saved, is a wiring bug; ignore rather than regress.
      if (event.revision > state.revision || event.revision <= state.savedRevision) {
        return state;
      }
      return {
        ...state,
        status: "saving",
        inFlightRevision: event.revision,
        lastAttemptAt: event.at,
      };
    }

    case "save-succeeded": {
      // Stale/duplicate completion: never regress savedRevision,
      // never clear a newer in-flight save.
      if (event.revision <= state.savedRevision) {
        return state.inFlightRevision === event.revision
          ? { ...state, inFlightRevision: null }
          : state;
      }
      const savedRevision = Math.min(event.revision, state.revision);
      const stillDirty = state.revision > savedRevision;
      const newerInFlight =
        state.inFlightRevision !== null && state.inFlightRevision > event.revision;
      return {
        ...state,
        savedRevision,
        inFlightRevision: newerInFlight ? state.inFlightRevision : null,
        status: newerInFlight ? "saving" : stillDirty ? "dirty" : "saved",
        dirtySince: stillDirty ? state.dirtySince : null,
        lastSavedAt: event.at,
        consecutiveFailures: 0,
        lastError: null,
        savedChecksum: event.checksum ?? state.savedChecksum,
        // A fresh save is unverified until read-back/checksum proof;
        // a prior mismatch is not erased by saving over it silently —
        // it clears only via checksum-verified against the new save.
        integrity: state.integrity === "mismatch" ? "mismatch" : "unverified",
      };
    }

    case "save-failed": {
      // Failure of a revision already superseded by a success must
      // not resurrect an error over saved work.
      if (event.revision <= state.savedRevision) {
        return state.inFlightRevision === event.revision
          ? { ...state, inFlightRevision: null }
          : state;
      }
      const newerInFlight =
        state.inFlightRevision !== null && state.inFlightRevision > event.revision;
      return {
        ...state,
        inFlightRevision: newerInFlight ? state.inFlightRevision : null,
        status: newerInFlight ? "saving" : "error",
        lastAttemptAt: event.at,
        consecutiveFailures: state.consecutiveFailures + 1,
        lastError: {
          code: event.code,
          message: event.message,
          at: event.at,
          retryable: event.retryable,
        },
      };
    }

    case "locked":
      // Locking with everything saved is clean; locking dirty is a
      // distinct blocked state (no retry will fix it; unlock will).
      return hasUnsavedEdits(state)
        ? { ...state, status: "blocked-locked", inFlightRevision: null }
        : { ...state, inFlightRevision: null };

    case "unlocked":
      return state.status === "blocked-locked"
        ? { ...state, status: hasUnsavedEdits(state) ? "dirty" : "saved" }
        : state;

    case "checksum-verified":
      return { ...state, integrity: "verified" };

    case "checksum-mismatch":
      return {
        ...state,
        integrity: "mismatch",
        status: state.status === "saving" ? state.status : "error",
        lastError: {
          code: "CHECKSUM_MISMATCH",
          message:
            "Stored document does not match the checksum of the last save. " +
            "Keep the current text open; do not overwrite until this is resolved.",
          at: event.at,
          retryable: false,
        },
      };
  }
}

/* ------------------------------------------------------------------ */
/* Derivation: what the writer can trust, in plain language.           */
/* ------------------------------------------------------------------ */

export type TrustLevel = "trusted" | "pending" | "at-risk" | "unknown";

/**
 * Automatic-retry backoff, matching the canvas's existing schedule
 * (canvasWiring saveRetryDelayMs): bounded, then manual retry owns
 * it. Kept here so trust derivation and the scheduler agree.
 */
export const AUTOSAVE_RETRY_DELAYS_MS: readonly number[] = [
  1_000, 2_000, 5_000, 10_000, 30_000,
];

/** Unsaved edits older than this are at-risk even without an error. */
export const AUTOSAVE_AT_RISK_AGE_MS = 60_000;

export function autosaveRetryDelayMs(consecutiveFailures: number): number | null {
  if (!Number.isInteger(consecutiveFailures) || consecutiveFailures < 1) return null;
  return AUTOSAVE_RETRY_DELAYS_MS[consecutiveFailures - 1] ?? null;
}

export interface AutosaveTrust {
  level: TrustLevel;
  /** Short label for the save indicator. */
  label: string;
  /** One plain sentence: what is safe, what is not, what happens next. */
  detail: string;
  /** Closing/leaving now loses nothing. */
  canLeaveSafely: boolean;
  /** A manual retry should be offered. */
  needsRetry: boolean;
  /** Automatic retry delay when one is scheduled, else null. */
  retryDelayMs: number | null;
  unsavedRevisions: number;
}

export function deriveAutosaveTrust(
  state: AutosaveTrustState,
  now: number = Date.now(),
): AutosaveTrust {
  const unsavedRevisions = Math.max(0, state.revision - state.savedRevision);
  const base = { unsavedRevisions };

  if (state.integrity === "mismatch") {
    return {
      ...base,
      level: "at-risk",
      label: "Save check failed",
      detail:
        "What is stored does not match the last save's checksum. " +
        "Keep this document open and export a copy before closing.",
      canLeaveSafely: false,
      needsRetry: false,
      retryDelayMs: null,
    };
  }

  switch (state.status) {
    case "blocked-locked":
      return {
        ...base,
        level: "at-risk",
        label: "Locked with unsaved changes",
        detail:
          "This private document locked before the latest changes saved. " +
          "Unlock it to finish saving; retrying while locked cannot work.",
        canLeaveSafely: false,
        needsRetry: false,
        retryDelayMs: null,
      };
    case "error": {
      const retryable = state.lastError?.retryable ?? false;
      const retryDelayMs = retryable
        ? autosaveRetryDelayMs(state.consecutiveFailures)
        : null;
      return {
        ...base,
        level: "at-risk",
        label: "Save failed",
        detail: retryDelayMs !== null
          ? `The last save failed (${state.lastError?.message ?? "unknown error"}). ` +
            `Retrying automatically in ${Math.round(retryDelayMs / 1000)}s; ` +
            "keep the document open until it saves."
          : `The last save failed (${state.lastError?.message ?? "unknown error"}). ` +
            "Automatic retries are exhausted or cannot help; use Retry or export a copy.",
        canLeaveSafely: false,
        needsRetry: retryDelayMs === null,
        retryDelayMs,
      };
    }
    case "saving":
      return {
        ...base,
        level: "pending",
        label: "Saving…",
        detail:
          unsavedRevisions > 1
            ? "Saving, with newer changes queued behind this save."
            : "Saving the latest changes.",
        canLeaveSafely: false,
        needsRetry: false,
        retryDelayMs: null,
      };
    case "dirty": {
      const ageMs = state.dirtySince === null ? 0 : now - state.dirtySince;
      const aged = ageMs >= AUTOSAVE_AT_RISK_AGE_MS;
      return {
        ...base,
        level: aged ? "at-risk" : "pending",
        label: aged ? "Unsaved for a while" : "Unsaved changes",
        detail: aged
          ? "Changes have been unsaved for over a minute. Save now or export a copy."
          : "Changes are waiting for the next autosave.",
        canLeaveSafely: false,
        needsRetry: aged,
        retryDelayMs: null,
      };
    }
    case "saved":
      return {
        ...base,
        level: state.integrity === "verified" ? "trusted" : "pending",
        label: "Saved",
        detail:
          state.integrity === "verified"
            ? "Saved and verified against its checksum."
            : "Saved. The stored copy has not been checksum-verified yet.",
        canLeaveSafely: true,
        needsRetry: false,
        retryDelayMs: null,
      };
    case "clean":
      return {
        ...base,
        level: state.savedChecksum === null ? "unknown" : "pending",
        label: "Saved",
        detail:
          state.savedChecksum === null
            ? "No changes this session; no checksum on record for the stored copy."
            : "No changes this session.",
        canLeaveSafely: true,
        needsRetry: false,
        retryDelayMs: null,
      };
  }
}

/** Compatibility with the existing SaveStatus component states. */
export function mapToSaveState(
  state: AutosaveTrustState,
): "saved" | "unsaved" | "saving" | "error" {
  switch (state.status) {
    case "saving":
      return "saving";
    case "error":
    case "blocked-locked":
      return "error";
    case "dirty":
      return "unsaved";
    case "clean":
    case "saved":
      return state.integrity === "mismatch" ? "error" : "saved";
  }
}

/* ------------------------------------------------------------------ */
/* Persistence across process death.                                   */
/* ------------------------------------------------------------------ */

/**
 * Serialize for the foundation autosave-trust home. Only the facts
 * needed to re-derive trust after a restart are kept; the error
 * message is included (it is app-generated, never document text).
 */
export function serializeAutosaveTrust(state: AutosaveTrustState): string {
  return JSON.stringify(state);
}

/**
 * Restore after restart. The critical rule: a state persisted as
 * "saving" means the process died (or was killed) mid-save, so the
 * save's outcome is UNKNOWN — it restores as dirty/error-pending
 * with integrity unverified, never as saved. Likewise a restored
 * "saved" is unverified until the stored document's checksum is
 * checked (checksum-verified event). Corrupt input returns null.
 */
export function parseAutosaveTrust(
  raw: string | null,
  documentId: string,
): AutosaveTrustState | null {
  if (raw === null || raw === "") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const rawState = parsed as Partial<AutosaveTrustState>;
  if (rawState.documentId !== documentId || rawState.version !== 1) return null;

  const int = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0
      ? Math.floor(value)
      : fallback;
  const revision = int(rawState.revision, 0);
  const savedRevision = Math.min(int(rawState.savedRevision, 0), revision);
  const wasSaving = rawState.status === "saving";
  const unsaved = revision > savedRevision;

  const status: AutosaveStatus = wasSaving
    ? unsaved
      ? "error"
      : "saved"
    : rawState.status === "dirty" ||
        rawState.status === "error" ||
        rawState.status === "blocked-locked" ||
        rawState.status === "saved" ||
        rawState.status === "clean"
      ? rawState.status
      : unsaved
        ? "dirty"
        : "clean";

  return {
    version: 1,
    documentId,
    status,
    revision,
    savedRevision,
    inFlightRevision: null,
    dirtySince:
      typeof rawState.dirtySince === "number" ? rawState.dirtySince : null,
    lastSavedAt:
      typeof rawState.lastSavedAt === "number" ? rawState.lastSavedAt : null,
    lastAttemptAt:
      typeof rawState.lastAttemptAt === "number" ? rawState.lastAttemptAt : null,
    consecutiveFailures: int(rawState.consecutiveFailures, 0),
    lastError: wasSaving
      ? {
          code: "SAVE_INTERRUPTED",
          message:
            "The app closed while a save was in flight, so whether it " +
            "landed is unknown. The document will re-save on open.",
          at: typeof rawState.lastAttemptAt === "number" ? rawState.lastAttemptAt : 0,
          retryable: true,
        }
      : rawState.lastError &&
          typeof rawState.lastError === "object" &&
          typeof rawState.lastError.code === "string" &&
          typeof rawState.lastError.message === "string"
        ? {
            code: rawState.lastError.code,
            message: rawState.lastError.message,
            at: typeof rawState.lastError.at === "number" ? rawState.lastError.at : 0,
            retryable: rawState.lastError.retryable === true,
          }
        : null,
    savedChecksum:
      typeof rawState.savedChecksum === "string" ? rawState.savedChecksum : null,
    // After a restart nothing is verified until re-checked; a prior
    // mismatch, however, must survive the restart.
    integrity: rawState.integrity === "mismatch" ? "mismatch" : "unverified",
  };
}
