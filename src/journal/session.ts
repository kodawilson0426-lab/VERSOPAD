/*
 * VersoPad private-document session (stream S5 phase 2, M6).
 *
 * In-memory unlock sessions on top of ./crypto. The coordinator's
 * contract with this module:
 *
 * - Plaintext and passphrases live ONLY in this object's private Map,
 *   in memory, for as long as a document stays unlocked. Nothing here
 *   touches storage, the bridge, localStorage, or the network, and
 *   JSON.stringify(session) is redacted (see toJSON).
 * - A passphrase is retained per unlocked document so prepareSave()
 *   can re-encrypt on every save without re-prompting. That is the
 *   deliberate trade: while unlocked, passphrase + plaintext are in
 *   memory; locking (manual, lockAll, or auto-lock) drops both.
 *   JS strings cannot be reliably wiped — locking drops references
 *   for GC, it does not scrub RAM. See docs/lanes/S5-journal.md.
 * - Every helper that produces fields for storage returns ciphertext
 *   for a private document, or refuses. There is no code path here
 *   that hands private plaintext to a save/export caller silently:
 *   plaintext leaves only via get()/prepareOpen() (the editor, while
 *   unlocked), prepareExport() with unlocked + explicit opt-in, and
 *   prepareRemovePrivacy() with explicit confirmation.
 *
 * Auto-lock: per-manager timeout (default 5 minutes, null disables),
 * reset by activity (unlock, update, touch, save, passphrase change),
 * NOT by passive reads (get) unless {touch:true} is passed — a render
 * loop reading the plaintext must not keep a document unlocked
 * forever. Timers are the platform setTimeout, so the coordinator can
 * also just call lockAll() on app background; both compose.
 *
 * Expiry is also enforced lazily on every access (lane G3): WebView
 * timers are throttled or suspended while the app is backgrounded, so
 * a deadline can pass without the timer firing. An entry past its
 * deadline is locked on next touch of the session API — get(),
 * isUnlocked(), prepareSave()'s passphrase lookup, even touch()
 * itself (activity after the deadline must not revive an entry that
 * should already have locked) — instead of handing out plaintext
 * until the timer eventually runs.
 */

import type { DocumentMetadata, DocumentType } from "../contract";
import {
  assessPassphrase,
  decryptDocument,
  encryptDocument,
  JournalCryptoError,
  type PassphraseAssessment,
  type PrivatePlaintext,
  type PrivateStoredFields,
} from "./crypto";

export const DEFAULT_AUTO_LOCK_MS = 5 * 60_000;

export type PrivateSessionErrorCode =
  | "LOCKED"
  | "PRIVATE_LOCKED_SAVE"
  | "EXPORT_REFUSED"
  | "PASSPHRASE_MISMATCH"
  | "UNLOCK_CANCELLED"
  | "STALE_SESSION"
  | "INVALID_INPUT";

export class PrivateSessionError extends Error {
  readonly code: PrivateSessionErrorCode;
  /** Document ids involved, when relevant (e.g. refused exports). */
  readonly documentIds: string[];
  constructor(
    code: PrivateSessionErrorCode,
    message: string,
    documentIds: string[] = [],
  ) {
    super(message);
    this.name = "PrivateSessionError";
    this.code = code;
    this.documentIds = documentIds;
  }
}

/** Structural document fields this module reads (VersoDocumentV3 fits). */
export interface DocumentFields {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  metadata?: DocumentMetadata;
}

/** Fields ready to hand to saveDocument (metadata always present). */
export interface SavePayload {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType;
  metadata: DocumentMetadata;
}

export type LockReason = "manual" | "all" | "auto" | "replaced" | "disposed";

export interface LockEvent {
  id: string;
  reason: LockReason;
  at: number;
}

export interface PrivateSessionOptions {
  /**
   * Milliseconds of inactivity before an unlocked document locks
   * itself. Default DEFAULT_AUTO_LOCK_MS (5 min). null or 0 disables
   * auto-lock (manual lock / lockAll on background still apply).
   */
  autoLockMs?: number | null;
  /** Called on every lock (manual, all, auto, replaced, disposed). */
  onLock?: (event: LockEvent) => void;
}

interface SessionEntry {
  plaintext: PrivatePlaintext;
  passphrase: string;
  unlockedAt: number;
  lastActivityAt: number;
  /** Epoch ms deadline, or null when auto-lock is disabled. */
  deadline: number | null;
  timer: ReturnType<typeof setTimeout> | null;
}

function validateAutoLockMs(value: number | null | undefined): number | null {
  if (value === undefined) return DEFAULT_AUTO_LOCK_MS;
  if (value === null || value === 0) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      "autoLockMs must be a positive number of milliseconds, or null/0 to disable auto-lock.",
    );
  }
  return value;
}

function requireId(id: string, field = "document id"): void {
  if (typeof id !== "string" || id.length === 0) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      `A non-empty ${field} is required.`,
    );
  }
}

function copyPlaintext(p: PrivatePlaintext): PrivatePlaintext {
  return {
    title: p.title,
    bodyJson: p.bodyJson,
    bodyText: p.bodyText,
    metadata: { ...(p.metadata ?? {}) },
  };
}

/**
 * True when a document is marked private. Deliberately checks only
 * the flag, not crypto validity: a private document with damaged
 * crypto metadata must still be treated as private by every guard
 * (never saved/exported as if it were plain). Use isPrivateMetadata()
 * from ./crypto when you need "private AND decryptable-shaped".
 */
export function isPrivateDocument(
  doc: { metadata?: DocumentMetadata | null } | null | undefined,
): boolean {
  return doc?.metadata?.private === true;
}

export class PrivateDocumentSession {
  #entries = new Map<string, SessionEntry>();
  /** In-flight unlocks, so lock()/lockAll() can cancel their landing. */
  #pendingUnlocks = new Map<string, Set<{ cancelled: boolean }>>();
  #listeners = new Set<(event: LockEvent) => void>();
  #autoLockMs: number | null;

  constructor(options: PrivateSessionOptions = {}) {
    this.#autoLockMs = validateAutoLockMs(options.autoLockMs);
    if (options.onLock) this.#listeners.add(options.onLock);
  }

  // -- introspection (never exposes plaintext/passphrase) ----------------

  get autoLockMs(): number | null {
    return this.#autoLockMs;
  }

  get size(): number {
    this.#expireAllDue();
    return this.#entries.size;
  }

  isUnlocked(id: string): boolean {
    this.#expireIfDue(id);
    return this.#entries.has(id);
  }

  unlockedIds(): string[] {
    this.#expireAllDue();
    return [...this.#entries.keys()];
  }

  /** Ms until auto-lock for `id`; null if locked or auto-lock off. */
  remainingMs(id: string): number | null {
    this.#expireIfDue(id);
    const entry = this.#entries.get(id);
    if (!entry || entry.deadline === null) return null;
    return Math.max(0, entry.deadline - Date.now());
  }

  /** Redacted: stringifying a session must never leak secrets. */
  toJSON(): { unlockedIds: string[]; autoLockMs: number | null } {
    return { unlockedIds: this.unlockedIds(), autoLockMs: this.#autoLockMs };
  }

  [Symbol.for("nodejs.util.inspect.custom")](): string {
    return `PrivateDocumentSession { unlocked: [${this.unlockedIds().join(", ")}], autoLockMs: ${this.#autoLockMs} }`;
  }

  /** Subscribe to lock events; returns an unsubscribe function. */
  subscribe(listener: (event: LockEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Sanctioned live passphrase access for encrypted-take operations
   * (lane I2, per the H1 contract): returns the passphrase held for
   * `id` only while that document is unlocked and inside its
   * auto-lock window, otherwise undefined. Lazy expiry is enforced
   * here exactly as on every other access — an entry past its
   * deadline is locked (listeners fire) and undefined is returned,
   * so callers fail closed even when a backgrounded WebView never
   * ran the auto-lock timer.
   *
   * This is a passive read: it does not count as activity and never
   * extends the deadline (call touch() for genuine user activity).
   * The caller must pull the passphrase live on every operation and
   * must never store, log, render, or persist the returned value —
   * it exists only so the audio layer can derive a key in memory
   * while the document is unlocked. Locking drops the session's
   * reference; copies a caller wrongly retained are outside this
   * module's control, which is why retaining one is forbidden.
   */
  passphraseFor(id: string): string | undefined {
    this.#expireIfDue(id);
    return this.#entries.get(id)?.passphrase;
  }

  // -- unlock / adopt / read / update ------------------------------------

  /**
   * Decrypt a stored private document (AAD-bound to stored.id) and
   * hold the plaintext + passphrase in memory. Wrong passphrase or
   * tampering throws JournalCryptoError and leaves any existing
   * unlocked entry for this id untouched. If lock(id)/lockAll() runs
   * while decryption is in flight, the unlock is cancelled
   * (UNLOCK_CANCELLED) instead of landing after the lock.
   */
  async unlock(
    stored: DocumentFields,
    passphrase: string,
  ): Promise<PrivatePlaintext> {
    requireId(stored?.id);
    this.#expireIfDue(stored.id);
    if (!isPrivateDocument(stored)) {
      throw new JournalCryptoError(
        "INVALID_METADATA",
        "This document is not marked private, so there is nothing to unlock.",
      );
    }
    const token = { cancelled: false };
    let pending = this.#pendingUnlocks.get(stored.id);
    if (!pending) {
      pending = new Set();
      this.#pendingUnlocks.set(stored.id, pending);
    }
    pending.add(token);
    try {
      const plaintext = await decryptDocument(
        { bodyJson: stored.bodyJson, metadata: stored.metadata ?? {} },
        passphrase,
        { documentId: stored.id },
      );
      if (token.cancelled) {
        throw new PrivateSessionError(
          "UNLOCK_CANCELLED",
          "Unlock was cancelled by a lock before it finished. Nothing was unlocked.",
          [stored.id],
        );
      }
      this.#store(stored.id, plaintext, passphrase);
      return copyPlaintext(plaintext);
    } finally {
      pending.delete(token);
      if (pending.size === 0) this.#pendingUnlocks.delete(stored.id);
    }
  }

  /**
   * Hold already-known plaintext under a passphrase without decrypting
   * (e.g. the moment a plain document is made private, or an import
   * the user just authenticated). Replaces any existing entry.
   */
  adopt(id: string, plaintext: PrivatePlaintext, passphrase: string): void {
    requireId(id);
    this.#expireIfDue(id);
    if (typeof passphrase !== "string" || passphrase.length === 0) {
      throw new JournalCryptoError("INVALID_INPUT", "Enter a passphrase.");
    }
    this.#store(id, copyPlaintext(plaintext), passphrase);
  }

  /**
   * Copy of the unlocked plaintext, or undefined when locked. Passive
   * reads do not reset the auto-lock timer unless {touch:true}.
   */
  get(
    id: string,
    options: { touch?: boolean } = {},
  ): PrivatePlaintext | undefined {
    this.#expireIfDue(id);
    const entry = this.#entries.get(id);
    if (!entry) return undefined;
    if (options.touch) this.touch(id);
    return copyPlaintext(entry.plaintext);
  }

  /**
   * Merge editor changes into the held plaintext and count it as
   * activity. Throws LOCKED when the document is not unlocked — the
   * editor must never silently edit a locked private document.
   */
  update(id: string, patch: Partial<PrivatePlaintext>): PrivatePlaintext {
    this.#expireIfDue(id);
    const entry = this.#entries.get(id);
    if (!entry) {
      throw new PrivateSessionError(
        "LOCKED",
        "This private entry is locked. Unlock it before editing.",
        [id],
      );
    }
    entry.plaintext = copyPlaintext({ ...entry.plaintext, ...patch });
    this.touch(id);
    return copyPlaintext(entry.plaintext);
  }

  /** Count activity on `id`, resetting its auto-lock deadline. */
  touch(id: string): boolean {
    // Activity after the deadline does not revive the entry.
    this.#expireIfDue(id);
    const entry = this.#entries.get(id);
    if (!entry) return false;
    entry.lastActivityAt = Date.now();
    this.#armTimer(id, entry);
    return true;
  }

  // -- lock ----------------------------------------------------------------

  /** Lock one document (also cancels an in-flight unlock of it). */
  lock(id: string): boolean {
    this.#cancelPending(id);
    return this.#lockEntry(id, "manual");
  }

  /** Lock everything; returns how many documents were unlocked. */
  lockAll(): number {
    for (const id of [...this.#pendingUnlocks.keys()]) {
      this.#cancelPending(id);
    }
    let count = 0;
    for (const id of [...this.#entries.keys()]) {
      if (this.#lockEntry(id, "all")) count++;
    }
    return count;
  }

  /**
   * Change the auto-lock timeout; re-arms every unlocked document
   * from its last activity (not from now), so shortening the timeout
   * can lock an idle entry immediately instead of granting it a
   * fresh full window.
   */
  setAutoLockMs(autoLockMs: number | null): void {
    const wasDisabled = this.#autoLockMs === null;
    this.#autoLockMs = validateAutoLockMs(autoLockMs);
    for (const [id, entry] of this.#entries) {
      // Enabling auto-lock starts the idle clock now (the entry was
      // legitimately unlocked with no deadline); changing an active
      // timeout re-anchors at last activity, so shortening it can
      // lock an already-idle entry immediately.
      if (wasDisabled && this.#autoLockMs !== null) {
        entry.lastActivityAt = Date.now();
      }
      this.#armTimer(id, entry);
    }
    this.#expireAllDue();
  }

  /** Lock everything and drop listeners. The session stays usable. */
  dispose(): void {
    for (const id of [...this.#pendingUnlocks.keys()]) {
      this.#cancelPending(id);
    }
    for (const id of [...this.#entries.keys()]) {
      this.#lockEntry(id, "disposed");
    }
    this.#listeners.clear();
  }

  // -- internals used by the coordinator helpers below ---------------------
  // (Underscore = module-internal contract, not coordinator API.)

  /** @internal Module-internal alias of passphraseFor(). */
  _passphraseFor(id: string): string | undefined {
    return this.passphraseFor(id);
  }

  /** @internal Swap the held passphrase after a successful change. */
  _replacePassphrase(id: string, passphrase: string): void {
    this.#expireIfDue(id);
    const entry = this.#entries.get(id);
    if (!entry) return;
    entry.passphrase = passphrase;
    this.touch(id);
  }

  #store(id: string, plaintext: PrivatePlaintext, passphrase: string): void {
    const existing = this.#entries.get(id);
    if (existing) this.#lockEntry(id, "replaced");
    const now = Date.now();
    const entry: SessionEntry = {
      plaintext: copyPlaintext(plaintext),
      passphrase,
      unlockedAt: now,
      lastActivityAt: now,
      deadline: null,
      timer: null,
    };
    this.#entries.set(id, entry);
    this.#armTimer(id, entry);
  }

  /**
   * Lock `id` if its auto-lock deadline has passed, whatever the
   * timer did. Returns true when an entry was expired. Lock listeners
   * fire synchronously, exactly as for a timer-driven auto-lock.
   */
  #expireIfDue(id: string): boolean {
    const entry = this.#entries.get(id);
    if (!entry || entry.deadline === null) return false;
    if (Date.now() < entry.deadline) return false;
    return this.#lockEntry(id, "auto");
  }

  #expireAllDue(): void {
    for (const id of [...this.#entries.keys()]) this.#expireIfDue(id);
  }

  #armTimer(id: string, entry: SessionEntry): void {
    if (entry.timer !== null) clearTimeout(entry.timer);
    entry.timer = null;
    if (this.#autoLockMs === null) {
      entry.deadline = null;
      return;
    }
    // Deadline is anchored at last activity; touch()/unlock update
    // lastActivityAt first, so this is now+timeout for fresh activity
    // and the honest remaining window after setAutoLockMs.
    entry.deadline = entry.lastActivityAt + this.#autoLockMs;
    entry.timer = setTimeout(() => {
      // Identity check: a stale timer must never lock a newer entry.
      if (this.#entries.get(id) === entry) this.#lockEntry(id, "auto");
    }, Math.max(0, entry.deadline - Date.now()));
    // Node: an idle auto-lock timer must not keep a process alive.
    (entry.timer as { unref?: () => void }).unref?.();
  }

  #cancelPending(id: string): void {
    const pending = this.#pendingUnlocks.get(id);
    if (pending) for (const token of pending) token.cancelled = true;
  }

  #lockEntry(id: string, reason: LockReason): boolean {
    const entry = this.#entries.get(id);
    if (!entry) return false;
    if (entry.timer !== null) clearTimeout(entry.timer);
    this.#entries.delete(id);
    // Drop references explicitly; JS strings themselves cannot be wiped.
    entry.passphrase = "";
    entry.plaintext = { title: "", bodyJson: "", bodyText: "", metadata: {} };
    const event: LockEvent = { id, reason, at: Date.now() };
    for (const listener of [...this.#listeners]) {
      try {
        listener(event);
      } catch {
        // A broken listener must never prevent locking.
      }
    }
    return true;
  }
}

// ---------------------------------------------------------------------------
// Coordinator helpers: open / save
// ---------------------------------------------------------------------------

export type PrepareOpenResult =
  | {
      status: "open";
      private: boolean;
      /** Plaintext fields for the editor. */
      document: SavePayload;
    }
  | {
      status: "locked";
      private: true;
      /** Redacted stored fields (title "Private entry", no body). */
      document: SavePayload;
    };

function plainPayload(doc: DocumentFields): SavePayload {
  const { private: _p, crypto: _c, ...metadata } = doc.metadata ?? {};
  return {
    id: doc.id,
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    ...(doc.docType ? { docType: doc.docType } : {}),
    metadata,
  };
}

function storedPayload(
  doc: DocumentFields,
  fields: PrivateStoredFields,
): SavePayload {
  return {
    id: doc.id,
    title: fields.title,
    bodyJson: fields.bodyJson,
    bodyText: fields.bodyText,
    ...(doc.docType ? { docType: doc.docType } : {}),
    metadata: fields.metadata,
  };
}

/**
 * Open a stored document for the editor.
 * - Not private: plaintext as stored.
 * - Private + already unlocked in `session`: the session copy wins
 *   (it may hold unsaved edits; do not call this to refresh from disk
 *   while dirty — lock first, then open).
 * - Private + passphrase: decrypts (clean JournalCryptoError on wrong
 *   passphrase/tampering) and adopts into `session` when given.
 * - Private + no passphrase: {status:"locked"} with redacted fields,
 *   so the UI can prompt instead of catching.
 */
export async function prepareOpen(
  stored: DocumentFields,
  options: { passphrase?: string; session?: PrivateDocumentSession } = {},
): Promise<PrepareOpenResult> {
  requireId(stored?.id);
  if (!isPrivateDocument(stored)) {
    return { status: "open", private: false, document: plainPayload(stored) };
  }
  const held = options.session?.get(stored.id);
  if (held) {
    return {
      status: "open",
      private: true,
      document: {
        id: stored.id,
        ...held,
        ...(stored.docType ? { docType: stored.docType } : {}),
      },
    };
  }
  if (!options.passphrase) {
    return {
      status: "locked",
      private: true,
      document: {
        id: stored.id,
        title: stored.title,
        bodyJson: stored.bodyJson,
        bodyText: "",
        ...(stored.docType ? { docType: stored.docType } : {}),
        metadata: stored.metadata ?? {},
      },
    };
  }
  if (options.session) {
    const plaintext = await options.session.unlock(stored, options.passphrase);
    return {
      status: "open",
      private: true,
      document: {
        id: stored.id,
        ...plaintext,
        ...(stored.docType ? { docType: stored.docType } : {}),
      },
    };
  }
  const plaintext = await decryptDocument(
    { bodyJson: stored.bodyJson, metadata: stored.metadata ?? {} },
    options.passphrase,
    { documentId: stored.id },
  );
  return {
    status: "open",
    private: true,
    document: {
      id: stored.id,
      ...plaintext,
      ...(stored.docType ? { docType: stored.docType } : {}),
    },
  };
}

/**
 * Prepare editor fields for saveDocument.
 * - Unlocked in `session`: encrypts the given (latest) fields under
 *   the session passphrase, fresh salt/IV, AAD-bound to the id; the
 *   session plaintext is updated and its auto-lock timer reset.
 * - Marked private but NOT unlocked: throws PRIVATE_LOCKED_SAVE.
 *   Saving would either overwrite ciphertext with plaintext or
 *   destroy the entry — both refused, always.
 * - Not private: plaintext payload (stale private/crypto keys stripped).
 *
 * If auto-lock fires mid-encrypt, the returned ciphertext is still
 * valid and safe to save. If the passphrase changed mid-encrypt,
 * throws STALE_SESSION so the coordinator retries rather than
 * reverting the change.
 */
export async function prepareSave(
  doc: DocumentFields,
  session?: PrivateDocumentSession,
): Promise<SavePayload> {
  requireId(doc?.id);
  const passphrase = session?._passphraseFor(doc.id);
  if (passphrase === undefined) {
    if (isPrivateDocument(doc)) {
      throw new PrivateSessionError(
        "PRIVATE_LOCKED_SAVE",
        "This private entry is locked, so it cannot be saved. Unlock it first — nothing was written.",
        [doc.id],
      );
    }
    return plainPayload(doc);
  }
  const plaintext: PrivatePlaintext = {
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata ?? {},
  };
  const fields = await encryptDocument(plaintext, passphrase, {
    documentId: doc.id,
  });
  const current = session?._passphraseFor(doc.id);
  if (current !== undefined && current !== passphrase) {
    throw new PrivateSessionError(
      "STALE_SESSION",
      "The passphrase changed while saving. Save again — nothing was written.",
      [doc.id],
    );
  }
  if (current !== undefined && session) {
    session.update(doc.id, plaintext); // also counts as activity
  }
  return storedPayload(doc, fields);
}

/**
 * Make a plain document private: encrypt under `passphrase` and, when
 * a session is given, adopt the plaintext so editing can continue
 * unlocked. Returns the payload to persist. Advisory strength is
 * returned for the UI; weak passphrases are warned about, not blocked
 * (Jane's document, Jane's call — but the UI must show the warning).
 */
export async function prepareMakePrivate(
  doc: DocumentFields,
  passphrase: string,
  session?: PrivateDocumentSession,
): Promise<{ payload: SavePayload; assessment: PassphraseAssessment }> {
  requireId(doc?.id);
  if (isPrivateDocument(doc)) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      "This document is already private. Use prepareChangePassphrase to change its passphrase.",
      [doc.id],
    );
  }
  const plaintext: PrivatePlaintext = {
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata ?? {},
  };
  const fields = await encryptDocument(plaintext, passphrase, {
    documentId: doc.id,
  });
  session?.adopt(doc.id, plaintext, passphrase);
  return {
    payload: storedPayload(doc, fields),
    assessment: assessPassphrase(passphrase),
  };
}

/**
 * Remove privacy: returns a PLAINTEXT payload to persist and locks
 * the session entry. Requires the document unlocked and an explicit
 * confirmation flag — this is the one deliberate plaintext-storage
 * path, so it cannot happen by accident or by omission.
 */
export function prepareRemovePrivacy(
  doc: DocumentFields,
  session: PrivateDocumentSession,
  options: { confirmPlaintextStorage: boolean },
): SavePayload {
  requireId(doc?.id);
  if (options?.confirmPlaintextStorage !== true) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      "Removing privacy stores this entry as readable plaintext. Confirm explicitly to continue.",
      [doc.id],
    );
  }
  const held = session.get(doc.id);
  if (!held) {
    throw new PrivateSessionError(
      "LOCKED",
      "Unlock this private entry before removing its privacy.",
      [doc.id],
    );
  }
  const payload: SavePayload = {
    id: doc.id,
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    ...(doc.docType ? { docType: doc.docType } : {}),
    metadata: (() => {
      const { private: _p, crypto: _c, ...rest } = doc.metadata ?? held.metadata;
      return rest;
    })(),
  };
  session.lock(doc.id);
  return payload;
}

// ---------------------------------------------------------------------------
// Export guard
// ---------------------------------------------------------------------------

export type ExportMode = "plaintext" | "ciphertext";

export interface ExportGuardOptions {
  /**
   * What the caller intends to produce. Default "plaintext" (txt/md/
   * docx/...): private documents are refused unless unlocked AND
   * explicitPlaintextExport is true. "ciphertext" (JSON backup):
   * private documents export as stored ciphertext, passphrase still
   * required to ever read them, AAD-bound to their id.
   */
  mode?: ExportMode;
  /** The user explicitly confirmed exporting readable plaintext. */
  explicitPlaintextExport?: boolean;
}

export interface ExportDecision {
  allowed: boolean;
  /** What may leave the device when allowed; null when refused. */
  mode: ExportMode | null;
  private: boolean;
  unlocked: boolean;
  reason: string;
}

/** Decide whether/how a document may be exported. Never throws. */
export function exportGuard(
  doc: DocumentFields,
  session?: PrivateDocumentSession,
  options: ExportGuardOptions = {},
): ExportDecision {
  const mode = options.mode ?? "plaintext";
  if (!isPrivateDocument(doc)) {
    return {
      allowed: true,
      mode: "plaintext",
      private: false,
      unlocked: false,
      reason: "Not a private document.",
    };
  }
  const unlocked = session?.isUnlocked(doc.id) ?? false;
  if (mode === "ciphertext") {
    return {
      allowed: true,
      mode: "ciphertext",
      private: true,
      unlocked,
      reason:
        "Exports as ciphertext; the passphrase is still required to read it, and re-import must go through importPrivate (ciphertext is bound to this document id).",
    };
  }
  if (!unlocked) {
    return {
      allowed: false,
      mode: null,
      private: true,
      unlocked,
      reason:
        "Private entry is locked. Unlock it and confirm plaintext export, or export a ciphertext backup instead.",
    };
  }
  if (options.explicitPlaintextExport !== true) {
    return {
      allowed: false,
      mode: null,
      private: true,
      unlocked,
      reason:
        "Private entry is unlocked, but plaintext export needs explicit confirmation — the exported file will be readable by anyone.",
    };
  }
  return {
    allowed: true,
    mode: "plaintext",
    private: true,
    unlocked,
    reason: "Unlocked and plaintext export explicitly confirmed.",
  };
}

/**
 * Fields safe to hand to a serializer/share sheet, or throws
 * EXPORT_REFUSED. For an allowed plaintext export of a private
 * document the fields come from the session (real title/body), never
 * from the stored ciphertext fields.
 */
export function prepareExport(
  doc: DocumentFields,
  session?: PrivateDocumentSession,
  options: ExportGuardOptions = {},
): SavePayload & { exportMode: ExportMode } {
  requireId(doc?.id);
  const decision = exportGuard(doc, session, options);
  if (!decision.allowed || decision.mode === null) {
    throw new PrivateSessionError("EXPORT_REFUSED", decision.reason, [doc.id]);
  }
  if (decision.mode === "ciphertext") {
    return {
      id: doc.id,
      title: doc.title,
      bodyJson: doc.bodyJson,
      bodyText: "",
      ...(doc.docType ? { docType: doc.docType } : {}),
      metadata: doc.metadata ?? {},
      exportMode: "ciphertext",
    };
  }
  if (decision.private) {
    const held = session?.get(doc.id);
    if (!held) {
      // Guard said allowed, so this is unreachable in practice; refuse
      // rather than fall back to stored (ciphertext) fields.
      throw new PrivateSessionError(
        "EXPORT_REFUSED",
        "Private entry is no longer unlocked. Nothing was exported.",
        [doc.id],
      );
    }
    return {
      id: doc.id,
      ...held,
      ...(doc.docType ? { docType: doc.docType } : {}),
      exportMode: "plaintext",
    };
  }
  return { ...plainPayload(doc), exportMode: "plaintext" };
}

/**
 * Batch export (e.g. JSON backup of the library). All-or-nothing: if
 * any document is refused, throws EXPORT_REFUSED naming every refused
 * id and exports nothing — a backup must never silently drop or
 * silently decrypt private entries.
 */
export function prepareExportMany(
  docs: DocumentFields[],
  session?: PrivateDocumentSession,
  options: ExportGuardOptions = {},
): (SavePayload & { exportMode: ExportMode })[] {
  const refused: string[] = [];
  const payloads: (SavePayload & { exportMode: ExportMode })[] = [];
  for (const doc of docs) {
    try {
      payloads.push(prepareExport(doc, session, options));
    } catch (err) {
      if (err instanceof PrivateSessionError && err.code === "EXPORT_REFUSED") {
        refused.push(doc.id);
      } else {
        throw err;
      }
    }
  }
  if (refused.length > 0) {
    throw new PrivateSessionError(
      "EXPORT_REFUSED",
      `${refused.length} private ${refused.length === 1 ? "entry is" : "entries are"} locked or unconfirmed for plaintext export. Unlock and confirm, or export a ciphertext backup. Nothing was exported.`,
      refused,
    );
  }
  return payloads;
}

// ---------------------------------------------------------------------------
// Import + passphrase change
// ---------------------------------------------------------------------------

export interface ImportPrivateOptions {
  /**
   * Id the ciphertext was bound to at encrypt time. Defaults to the
   * imported document's own id; pass null only for a document known
   * to have been encrypted without an id binding.
   */
  sourceDocumentId?: string | null;
  /** Re-encrypt under a different passphrase than the source. */
  newPassphrase?: string;
  /** Also hold the imported document unlocked in this session. */
  session?: PrivateDocumentSession;
}

/**
 * Import a private document under a NEW id. Ciphertext is AAD-bound
 * to its original id, so a naive copy would never decrypt; this
 * decrypts with the source id and re-encrypts (fresh salt/IV) under
 * `newId`. The plaintext exists only in memory during the call
 * (plus the session, only when explicitly passed).
 */
export async function importPrivate(
  imported: DocumentFields,
  passphrase: string,
  newId: string,
  options: ImportPrivateOptions = {},
): Promise<SavePayload> {
  requireId(newId, "new document id");
  if (!isPrivateDocument(imported)) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      "This document is not private; import it through the normal path.",
      imported?.id ? [imported.id] : [],
    );
  }
  const sourceId =
    options.sourceDocumentId === undefined
      ? imported.id
      : options.sourceDocumentId;
  if (sourceId !== null && !sourceId) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      "The imported private entry has no source id, so its ciphertext binding is unknown. Pass sourceDocumentId (or null if it was encrypted without one).",
    );
  }
  const plaintext = await decryptDocument(
    { bodyJson: imported.bodyJson, metadata: imported.metadata ?? {} },
    passphrase,
    sourceId ? { documentId: sourceId } : {},
  );
  const effectivePassphrase = options.newPassphrase ?? passphrase;
  const fields = await encryptDocument(plaintext, effectivePassphrase, {
    documentId: newId,
  });
  options.session?.adopt(newId, plaintext, effectivePassphrase);
  return storedPayload({ ...imported, id: newId }, fields);
}

export interface ChangePassphraseFlowOptions {
  stored: DocumentFields;
  newPassphrase: string;
  /** When provided, must match newPassphrase (checked before crypto). */
  confirmPassphrase?: string;
  /**
   * Session holding the document unlocked: its plaintext (including
   * unsaved edits) is re-encrypted and the session passphrase swapped,
   * no old-passphrase re-entry. When locked/absent, oldPassphrase is
   * required and verified by decrypting the stored document.
   */
  session?: PrivateDocumentSession;
  oldPassphrase?: string;
  /** After a locked change, also unlock into `session`. Default false. */
  unlockAfterChange?: boolean;
}

/**
 * Change a private document's passphrase; returns the payload to
 * persist plus advisory strength of the new passphrase. The old
 * ciphertext remains decryptable with the old passphrase until the
 * coordinator actually saves the returned payload — save it promptly,
 * and note old backups keep the old passphrase forever.
 */
export async function prepareChangePassphrase(
  options: ChangePassphraseFlowOptions,
): Promise<{ payload: SavePayload; assessment: PassphraseAssessment }> {
  const { stored, session } = options;
  requireId(stored?.id);
  if (!isPrivateDocument(stored)) {
    throw new PrivateSessionError(
      "INVALID_INPUT",
      "This document is not private, so it has no passphrase to change.",
      [stored.id],
    );
  }
  if (
    options.confirmPassphrase !== undefined &&
    options.confirmPassphrase !== options.newPassphrase
  ) {
    throw new PrivateSessionError(
      "PASSPHRASE_MISMATCH",
      "The new passphrases do not match. Nothing was changed.",
      [stored.id],
    );
  }
  if (!options.newPassphrase) {
    throw new JournalCryptoError("INVALID_INPUT", "Enter a passphrase.");
  }
  const held = session?.get(stored.id);
  let plaintext: PrivatePlaintext;
  if (held) {
    plaintext = held;
  } else {
    if (!options.oldPassphrase) {
      throw new PrivateSessionError(
        "LOCKED",
        "Enter the current passphrase to change it, or unlock the entry first.",
        [stored.id],
      );
    }
    plaintext = await decryptDocument(
      { bodyJson: stored.bodyJson, metadata: stored.metadata ?? {} },
      options.oldPassphrase,
      { documentId: stored.id },
    );
  }
  const fields = await encryptDocument(plaintext, options.newPassphrase, {
    documentId: stored.id,
  });
  if (held && session) {
    session._replacePassphrase(stored.id, options.newPassphrase);
  } else if (options.unlockAfterChange && session) {
    session.adopt(stored.id, plaintext, options.newPassphrase);
  }
  return {
    payload: storedPayload(stored, fields),
    assessment: assessPassphrase(options.newPassphrase),
  };
}
