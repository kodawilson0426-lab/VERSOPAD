// VersoPad audio — persisted imported beat (S2, phase 2; lane J3
// closes the H1 residual: private documents' beats encrypt too).
//
// One beat per document, stored as a blob in IndexedDB next to the
// takes, so reopening a song restores its beat (waveform, loop, play)
// without re-importing. Importing again replaces it; remove() deletes
// it. Same seam pattern as takes: a BeatStore interface, an IndexedDB
// implementation, and an in-memory fallback with identical semantics
// when IndexedDB is unavailable (`persistent: false`, honest). Both
// run through BaseBeatStore over a raw-record backend, so memory and
// IndexedDB cannot drift apart.
//
// Private documents (J3): when the caller passes the same
// PrivateTakeAccess the takes use, the beat is encrypted at rest with
// the take scheme (takeCrypto.ts: PBKDF2-SHA256 210,000 -> AES-GCM-256,
// fresh meta/audio IVs, name+mime inside the encrypted envelope, AAD
// bound to documentId + the fixed beat record id) in the SAME beats
// store with additive fields — DB version stays 2 and every plaintext
// record written by earlier versions reads back unchanged. The beat
// carries its own per-document salt (reused across re-saves of that
// document's beat), so unlocking derives one extra key beyond the
// takes' — the price of not reaching into the takes store; both keys
// live in the shared TakeKeyVault and drop on lock. Locked save
// persists nothing and never clobbers the stored beat; locked load
// returns a "Private beat" placeholder with an empty blob (never
// ciphertext dressed as audio); remove() works while locked, damaged
// records included. A plaintext save over an encrypted record is
// refused — replacing a private beat with readable audio must go
// through remove() or decryptBeatToPlaintext() explicitly, never a
// silent downgrade. Non-private beats stay plaintext, like their
// document and their takes (H1 decision, same reasoning).

import { BEATS_STORE, audioObjectStore, idbRequest, idbWrite, indexedDbAvailable } from "./db";
import {
  TakeCryptoError,
  TakeKeyVault,
  decryptTakeAudio,
  decryptTakeMeta,
  encryptTakeRecord,
  isEncryptedTakeRecord,
  isValidTakeEncryption,
  newTakeSalt,
  takeKeyVault,
  validateTakeEncryption,
  type PrivateTakeAccess,
  type StoredEncryptedTake,
} from "./takeCrypto";

export interface StoredBeat {
  documentId: string;
  name: string;
  mimeType: string;
  /** Plaintext blob size in bytes (0 for a locked placeholder). */
  size: number;
  /** Known duration when the importer decoded it; 0 = unknown. */
  durationMs: number;
  updatedAt: number;
  /**
   * "private" when the beat is encrypted at rest under the document's
   * passphrase (J3). Absent = plaintext audio on device (legacy beat
   * or non-private document) — label it honestly in a private context
   * via beatStorageLabel().
   */
  encryption?: "private";
  /**
   * Load-time state for encrypted beats: true when the beat was not
   * decrypted (document locked, wrong passphrase, or damaged record),
   * so `name` is a placeholder, mime is absent and the blob is empty.
   * False/absent when decrypted or plaintext.
   */
  locked?: boolean;
  /** Why a locked placeholder could not be decrypted, when known. */
  lockReason?: "locked" | "damaged" | "wrong-passphrase-or-tampered";
}

export interface SaveBeatInput {
  name?: string;
  durationMs?: number;
}

/** Result of a beat migration (make-private / passphrase change / remove-privacy). */
export interface BeatMigrationOutcome {
  status: "absent" | "converted" | "reencrypted" | "decrypted" | "already-current";
  /** The beat after the operation (null when absent). */
  beat: StoredBeat | null;
}

export interface BeatStore {
  /** True when the beat survives an app restart. */
  readonly persistent: boolean;
  /**
   * Store (or replace) the document's beat. With `access` (private
   * document) the beat encrypts under the live session passphrase;
   * locked access throws TakeCryptoError(LOCKED) and persists
   * nothing. Without access the beat is plaintext — refused when it
   * would silently replace an encrypted record.
   */
  save(
    documentId: string,
    blob: Blob,
    input?: SaveBeatInput,
    access?: PrivateTakeAccess,
  ): Promise<StoredBeat>;
  /**
   * The document's beat + blob, or null when none was imported.
   * Encrypted beats decrypt in memory only while unlocked via
   * `access`; locked/wrong-passphrase/damaged returns a placeholder
   * beat (`locked: true`, empty blob) instead of ciphertext or a
   * plaintext fallback. Plaintext (legacy) beats load as before.
   */
  load(
    documentId: string,
    access?: PrivateTakeAccess,
  ): Promise<{ beat: StoredBeat; blob: Blob } | null>;
  /** Delete the document's beat; false when there was none. Works locked. */
  remove(documentId: string): Promise<boolean>;
  /**
   * Encrypt a legacy plaintext beat in place (make-private migration,
   * or the strip's Encrypt action). Refuses up front while locked;
   * an already-encrypted beat is "already-current" only when it
   * actually decrypts under this passphrase. Throws on failure so a
   * coordinator flow never mistakes a stranded beat for a protected
   * one.
   */
  encryptBeat(
    documentId: string,
    access: PrivateTakeAccess,
  ): Promise<BeatMigrationOutcome>;
  /**
   * Passphrase-change migration: re-encrypt the beat from the old
   * passphrase to the new one (legacy plaintext encrypts under the
   * new one). Idempotent — a beat already readable under the new
   * passphrase reports "already-current". Run while BOTH passphrases
   * are known; throws when neither unlocks it, leaving it untouched.
   */
  reencryptBeat(
    documentId: string,
    oldPassphrase: string,
    newPassphrase: string,
  ): Promise<BeatMigrationOutcome>;
  /**
   * Remove-privacy migration: decrypt the beat back to a plaintext
   * record (same name/mime/duration/timestamp) while unlocked via
   * `access`, so removing privacy never strands it under a passphrase
   * the plain document no longer asks for. Refuses while locked;
   * throws on failure with the record untouched, so the caller can
   * abort the privacy removal instead of stranding the beat.
   */
  decryptBeatToPlaintext(
    documentId: string,
    access: PrivateTakeAccess,
  ): Promise<BeatMigrationOutcome>;
}

/** Name shown for an encrypted beat whose metadata is not decrypted. */
export const PRIVATE_BEAT_PLACEHOLDER_NAME = "Private beat";

/**
 * Fixed take-crypto record id for the one beat per document; part of
 * the AAD, so a beat ciphertext cannot be transplanted to another
 * document (or passed off as a take — take ids are `take-…`).
 */
const BEAT_RECORD_ID = "beat";

interface StoredBeatRecord extends StoredBeat {
  blob: Blob;
}

/** Encrypted beat record as persisted (take-crypto record + updatedAt). */
export interface StoredEncryptedBeat extends StoredEncryptedTake {
  updatedAt: number;
}

/**
 * Honest storage badge for the beat row: "Encrypted" for private
 * beats, "Not encrypted" for plaintext beats shown in a private
 * context (legacy beats must never look protected), null in a
 * non-private context where plaintext matches the document itself.
 */
export function beatStorageLabel(
  beat: StoredBeat,
  privateContext: boolean,
): string | null {
  if (beat.encryption === "private") return "Encrypted";
  return privateContext ? "Not encrypted" : null;
}

function buildBeat(
  documentId: string,
  blob: Blob,
  input: SaveBeatInput,
  now: number,
): StoredBeat {
  if (!documentId) throw new Error("A beat must belong to a document.");
  if (!blob || blob.size === 0) throw new Error("That beat file is empty.");
  return {
    documentId,
    name: input.name?.trim() || "Imported beat",
    mimeType: blob.type || "audio/mpeg",
    size: blob.size,
    durationMs:
      typeof input.durationMs === "number" && Number.isFinite(input.durationMs)
        ? Math.max(0, Math.round(input.durationMs))
        : 0,
    updatedAt: now,
  };
}

const finiteOr = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/**
 * Validate/normalize a persisted PLAINTEXT beat record. Records
 * written by any shipped version pass through unchanged; a corrupt
 * record (missing blob, NaN fields, wrong types) returns null so
 * restore behaves as "no beat saved" instead of crashing the strip.
 * The blob's real size wins over the stored size field. A record
 * carrying an `encryption` field is NEVER read as plaintext (J3) —
 * it returns null here and is handled by the encrypted load path.
 */
export function sanitizeBeatRecord(
  raw: unknown,
  expectedDocumentId?: string,
): { beat: StoredBeat; blob: Blob } | null {
  if (typeof raw !== "object" || raw === null) return null;
  if (isEncryptedTakeRecord(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.documentId !== "string" || !record.documentId) return null;
  if (expectedDocumentId !== undefined && record.documentId !== expectedDocumentId) {
    return null;
  }
  const blob = record.blob;
  if (typeof Blob === "undefined" || !(blob instanceof Blob) || blob.size === 0) {
    return null;
  }
  return {
    beat: {
      documentId: record.documentId,
      name:
        typeof record.name === "string" && record.name.trim()
          ? record.name.trim()
          : "Imported beat",
      mimeType:
        typeof record.mimeType === "string" && record.mimeType
          ? record.mimeType
          : blob.type || "audio/mpeg",
      size: blob.size,
      durationMs: Math.max(0, finiteOr(record.durationMs, 0)),
      updatedAt: finiteOr(record.updatedAt, 0),
    },
    blob,
  };
}

/** True when a raw stored record claims to be an encrypted beat. */
export function isEncryptedBeatRecord(
  raw: unknown,
): raw is StoredEncryptedBeat {
  return isEncryptedTakeRecord(raw);
}

/** Locked placeholder view: carries nothing private, blob stays empty. */
function lockedBeatView(
  documentId: string,
  raw: Record<string, unknown>,
  lockReason: NonNullable<StoredBeat["lockReason"]>,
): StoredBeat {
  return {
    documentId,
    name: PRIVATE_BEAT_PLACEHOLDER_NAME,
    mimeType: "",
    size: Math.max(0, finiteOr(raw.size, 0)),
    durationMs: Math.max(0, finiteOr(raw.durationMs, 0)),
    updatedAt: finiteOr(raw.updatedAt ?? raw.createdAt, 0),
    encryption: "private",
    locked: true,
    lockReason,
  };
}

interface BeatRecordBackend {
  get(documentId: string): Promise<unknown>;
  put(record: StoredBeatRecord | StoredEncryptedBeat): Promise<void>;
  delete(documentId: string): Promise<boolean>;
}

class BaseBeatStore implements BeatStore {
  constructor(
    private backend: BeatRecordBackend,
    readonly persistent: boolean,
    private vault: TakeKeyVault,
  ) {}

  /** Live passphrase or refuse (beat wording; drops cached keys). */
  private requirePassphrase(
    access: PrivateTakeAccess | undefined,
    documentId: string,
  ): string {
    const passphrase = access?.passphraseFor(documentId);
    if (!passphrase) {
      this.vault.lock(documentId);
      throw new TakeCryptoError(
        "LOCKED",
        "This private document is locked. Unlock it to save or use its beat — nothing was saved or shared.",
      );
    }
    return passphrase;
  }

  private async encryptAndStore(
    beat: StoredBeat,
    blob: Blob,
    passphrase: string,
    salt: string,
  ): Promise<StoredBeat> {
    const record = await encryptTakeRecord(
      {
        id: BEAT_RECORD_ID,
        documentId: beat.documentId,
        sectionId: null,
        createdAt: beat.updatedAt,
        durationMs: beat.durationMs,
        meta: { v: 1, name: beat.name, mimeType: beat.mimeType },
        audio: blob,
      },
      passphrase,
      salt,
      this.vault,
    );
    await this.backend.put({ ...record, updatedAt: beat.updatedAt });
    return { ...beat, encryption: "private", locked: false };
  }

  async save(
    documentId: string,
    blob: Blob,
    input: SaveBeatInput = {},
    access?: PrivateTakeAccess,
  ): Promise<StoredBeat> {
    const beat = buildBeat(documentId, blob, input, Date.now());
    if (!access) {
      const existing = await this.backend.get(documentId);
      if (isEncryptedBeatRecord(existing)) {
        throw new TakeCryptoError(
          "LOCKED",
          "This document's saved beat is encrypted. Unlock the document to replace it, or remove the saved beat first — it was not overwritten with an unencrypted copy.",
        );
      }
      await this.backend.put({ ...beat, blob });
      return { ...beat };
    }
    // Fail closed before touching storage: locked = nothing persisted,
    // the stored beat (if any) untouched, plaintext never written.
    const passphrase = this.requirePassphrase(access, documentId);
    const existing = await this.backend.get(documentId);
    const salt =
      isEncryptedBeatRecord(existing) && isValidTakeEncryption(existing.encryption)
        ? existing.encryption.salt
        : newTakeSalt();
    return this.encryptAndStore(beat, blob, passphrase, salt);
  }

  async load(
    documentId: string,
    access?: PrivateTakeAccess,
  ): Promise<{ beat: StoredBeat; blob: Blob } | null> {
    const raw = await this.backend.get(documentId);
    if (raw === undefined || raw === null) return null;
    if (!isEncryptedBeatRecord(raw)) {
      return sanitizeBeatRecord(raw, documentId);
    }
    const record = raw as unknown as Record<string, unknown>;
    if (record.documentId !== documentId) return null;
    const placeholder = (
      lockReason: NonNullable<StoredBeat["lockReason"]>,
    ): { beat: StoredBeat; blob: Blob } => ({
      beat: lockedBeatView(documentId, record, lockReason),
      blob: new Blob([]),
    });
    if (
      !isValidTakeEncryption(raw.encryption) ||
      typeof Blob === "undefined" ||
      !(raw.blob instanceof Blob) ||
      raw.blob.size === 0 ||
      !(raw.metaCiphertext instanceof Uint8Array)
    ) {
      return placeholder("damaged");
    }
    const passphrase = access?.passphraseFor(documentId);
    if (!passphrase) {
      // Locked (or no access supplied): placeholder only, and drop
      // any cached key when an access source says we are locked.
      if (access) this.vault.lock(documentId);
      return placeholder("locked");
    }
    try {
      const meta = await decryptTakeMeta(raw, passphrase, this.vault);
      const blob = await decryptTakeAudio(raw, passphrase, meta.mimeType, this.vault);
      return {
        beat: {
          documentId,
          name: meta.name,
          mimeType: meta.mimeType,
          size: blob.size,
          durationMs: Math.max(0, finiteOr(raw.durationMs, 0)),
          updatedAt: finiteOr(raw.updatedAt ?? raw.createdAt, 0),
          encryption: "private",
          locked: false,
        },
        blob,
      };
    } catch (error) {
      if (
        error instanceof TakeCryptoError &&
        error.code === "WRONG_PASSPHRASE_OR_TAMPERED"
      ) {
        return placeholder("wrong-passphrase-or-tampered");
      }
      if (error instanceof TakeCryptoError && error.code === "INVALID_METADATA") {
        return placeholder("damaged");
      }
      throw error;
    }
  }

  async remove(documentId: string): Promise<boolean> {
    return this.backend.delete(documentId);
  }

  async encryptBeat(
    documentId: string,
    access: PrivateTakeAccess,
  ): Promise<BeatMigrationOutcome> {
    const passphrase = this.requirePassphrase(access, documentId);
    const raw = await this.backend.get(documentId);
    if (raw === undefined || raw === null) return { status: "absent", beat: null };
    if (isEncryptedBeatRecord(raw)) {
      // Already encrypted counts only when it decrypts under THIS
      // passphrase; a beat stranded under a previous one throws here
      // instead of passing as protected.
      const found = await this.load(documentId, access);
      if (!found || found.beat.locked) {
        throw new TakeCryptoError(
          found?.beat.lockReason === "damaged"
            ? "INVALID_METADATA"
            : "WRONG_PASSPHRASE_OR_TAMPERED",
          "This document's saved beat could not be unlocked with the current passphrase, so it was left as-is. It can still be removed.",
        );
      }
      return { status: "already-current", beat: found.beat };
    }
    const plain = sanitizeBeatRecord(raw, documentId);
    if (!plain) {
      throw new Error(
        "That beat's stored audio is damaged, so it cannot be encrypted. It can still be removed.",
      );
    }
    const beat = await this.encryptAndStore(
      plain.beat,
      plain.blob,
      passphrase,
      newTakeSalt(),
    );
    return { status: "converted", beat };
  }

  async reencryptBeat(
    documentId: string,
    oldPassphrase: string,
    newPassphrase: string,
  ): Promise<BeatMigrationOutcome> {
    if (!oldPassphrase || !newPassphrase) {
      throw new TakeCryptoError("INVALID_INPUT", "Enter a passphrase.");
    }
    const raw = await this.backend.get(documentId);
    if (raw === undefined || raw === null) return { status: "absent", beat: null };
    try {
      if (!isEncryptedBeatRecord(raw)) {
        const plain = sanitizeBeatRecord(raw, documentId);
        if (!plain) {
          throw new Error(
            "That beat's stored audio is damaged, so it cannot be encrypted. It can still be removed.",
          );
        }
        const beat = await this.encryptAndStore(
          plain.beat,
          plain.blob,
          newPassphrase,
          newTakeSalt(),
        );
        return { status: "converted", beat };
      }
      validateTakeEncryption(raw.encryption);
      // Idempotent re-run: already readable under the new passphrase.
      try {
        const meta = await decryptTakeMeta(raw, newPassphrase, this.vault);
        return {
          status: "already-current",
          beat: {
            documentId,
            name: meta.name,
            mimeType: meta.mimeType,
            size: Math.max(0, finiteOr(raw.size, 0)),
            durationMs: Math.max(0, finiteOr(raw.durationMs, 0)),
            updatedAt: finiteOr(raw.updatedAt ?? raw.createdAt, 0),
            encryption: "private",
            locked: false,
          },
        };
      } catch (error) {
        if (
          !(error instanceof TakeCryptoError) ||
          error.code !== "WRONG_PASSPHRASE_OR_TAMPERED"
        ) {
          throw error;
        }
      }
      const meta = await decryptTakeMeta(raw, oldPassphrase, this.vault);
      const blob = await decryptTakeAudio(raw, oldPassphrase, meta.mimeType, this.vault);
      const beat = await this.encryptAndStore(
        {
          documentId,
          name: meta.name,
          mimeType: meta.mimeType,
          size: blob.size,
          durationMs: Math.max(0, finiteOr(raw.durationMs, 0)),
          updatedAt: finiteOr(raw.updatedAt ?? raw.createdAt, 0),
        },
        blob,
        newPassphrase,
        newTakeSalt(),
      );
      return { status: "reencrypted", beat };
    } finally {
      // Mirror reencryptTakes: no cached key outlives a passphrase
      // change (the next unlocked operation re-derives).
      this.vault.lock(documentId);
    }
  }

  async decryptBeatToPlaintext(
    documentId: string,
    access: PrivateTakeAccess,
  ): Promise<BeatMigrationOutcome> {
    const passphrase = this.requirePassphrase(access, documentId);
    const raw = await this.backend.get(documentId);
    if (raw === undefined || raw === null) return { status: "absent", beat: null };
    if (!isEncryptedBeatRecord(raw)) {
      const plain = sanitizeBeatRecord(raw, documentId);
      if (!plain) {
        throw new Error(
          "That beat's stored audio is damaged. It can still be removed.",
        );
      }
      return { status: "already-current", beat: plain.beat };
    }
    validateTakeEncryption(raw.encryption);
    const meta = await decryptTakeMeta(raw, passphrase, this.vault);
    const blob = await decryptTakeAudio(raw, passphrase, meta.mimeType, this.vault);
    const beat: StoredBeat = {
      documentId,
      name: meta.name,
      mimeType: meta.mimeType,
      size: blob.size,
      durationMs: Math.max(0, finiteOr(raw.durationMs, 0)),
      updatedAt: finiteOr(raw.updatedAt ?? raw.createdAt, 0),
    };
    await this.backend.put({ ...beat, blob });
    // The document is going plain; no derived key should outlive it.
    this.vault.lock(documentId);
    return { status: "decrypted", beat };
  }
}

export class MemoryBeatStore extends BaseBeatStore {
  private records = new Map<string, unknown>();

  constructor(vault: TakeKeyVault = takeKeyVault) {
    super(
      {
        get: async (documentId) => this.records.get(documentId),
        put: async (record) => {
          this.records.set(record.documentId, record);
        },
        delete: async (documentId) => this.records.delete(documentId),
      },
      false,
      vault,
    );
  }
}

export class IndexedDbBeatStore extends BaseBeatStore {
  constructor(vault: TakeKeyVault = takeKeyVault) {
    super(
      {
        get: async (documentId) => {
          const store = await audioObjectStore(BEATS_STORE, "readonly");
          return idbRequest(store.get(documentId) as IDBRequest<unknown>);
        },
        put: async (record) => {
          const store = await audioObjectStore(BEATS_STORE, "readwrite");
          try {
            await idbWrite(store, store.put(record));
          } catch (error) {
            // Quota is the realistic failure for multi-MB beat files;
            // say so plainly instead of surfacing a raw DOMException.
            if (
              typeof DOMException !== "undefined" &&
              error instanceof DOMException &&
              error.name === "QuotaExceededError"
            ) {
              throw new Error(
                "Not enough device storage to save this beat for next time. It will still play now.",
              );
            }
            throw error;
          }
        },
        delete: async (documentId) => {
          const store = await audioObjectStore(BEATS_STORE, "readwrite");
          const existing = await idbRequest(
            store.get(documentId) as IDBRequest<unknown>,
          );
          if (existing === undefined) return false;
          // Deletes corrupt rows too, so a bad record can be cleaned up.
          await idbWrite(store, store.delete(documentId));
          return true;
        },
      },
      true,
      vault,
    );
  }
}

let defaultStore: BeatStore | null = null;

/**
 * Shared store: IndexedDB when available, in-memory otherwise.
 * Creating it touches no browser API until first use.
 */
export function getBeatStore(): BeatStore {
  if (!defaultStore) {
    defaultStore = indexedDbAvailable()
      ? new IndexedDbBeatStore()
      : new MemoryBeatStore();
  }
  return defaultStore;
}
