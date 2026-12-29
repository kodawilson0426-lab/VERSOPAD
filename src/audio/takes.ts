// VersoPad audio — voice takes storage (S2, M3).
//
// Takes are pinned to (documentId, sectionId) and stored in IndexedDB
// with their metadata, so a take recorded against Verse 1 stays attached
// to that section across sessions. Native file storage is a later
// milestone; the TakeStore interface is the seam for it — UI code only
// talks to the interface. When IndexedDB is unavailable (Node tests,
// locked-down WebView) an in-memory store with identical semantics is
// used and `persistent` reports false honestly.
//
// Encrypted takes (lane H1, takeCrypto.ts): takes recorded into a
// private document are stored as AES-GCM ciphertext (audio + name/
// mime/musical-context envelope) under a key derived from the private
// session passphrase, in the SAME object store with additive fields —
// no schema bump, and every plaintext record written by earlier
// versions (legacy takes, and takes of non-private documents, which
// stay plaintext like their document) reads back unchanged and is
// labeled as not encrypted in a private context. Encrypted operations
// pull the passphrase live from PrivateTakeAccess and refuse while
// locked; private plaintext is never persisted. See
// docs/lanes/H1-encrypted-takes.md.

import { TAKES_STORE, audioObjectStore, idbRequest, idbWrite, indexedDbAvailable } from "./db";
import {
  TakeCryptoError,
  TakeKeyVault,
  decryptTakeAudio,
  decryptTakeMeta,
  encryptTakeRecord,
  isEncryptedTakeRecord,
  isValidTakeEncryption,
  lockedTakeView,
  newTakeSalt,
  reencryptTakeMeta,
  requireUnlockedPassphrase,
  takeKeyVault,
  unlockedTakeView,
  validateTakeEncryption,
  type PrivateTakeAccess,
  type StoredEncryptedTake,
  type TakeMetaEnvelope,
} from "./takeCrypto";


export interface VoiceTake {
  id: string;
  documentId: string;
  /** Section the take was recorded against; null = whole document. */
  sectionId: string | null;
  name: string;
  mimeType: string;
  /** Blob size in bytes. */
  size: number;
  durationMs: number;
  createdAt: number;
  /** Musical context snapshot at record time (optional). */
  bpm?: number;
  key?: string;
  timeSignature?: string;
  /**
   * "private" when the take is encrypted at rest under the document's
   * passphrase (H1). Absent = plaintext audio on device (legacy take
   * or non-private document) — label it honestly in a private context
   * via takeStorageLabel().
   */
  encryption?: "private";
  /**
   * Listing-time state for encrypted takes: true when the metadata
   * envelope was not decrypted (document locked, wrong passphrase, or
   * damaged record), so `name` is a placeholder and mime/musical
   * context are absent. False/absent when decrypted or plaintext.
   */
  locked?: boolean;
}

export interface SaveTakeInput {
  documentId: string;
  sectionId?: string | null;
  name?: string;
  durationMs?: number;
  bpm?: number;
  key?: string;
  timeSignature?: string;
}

export interface TakeFilter {
  documentId?: string;
  sectionId?: string | null;
}

/** Result of a batch encrypt/re-encrypt/decrypt migration over one document. */
export interface TakeMigrationResult {
  /** Plaintext takes converted to encrypted. */
  converted: number;
  /** Encrypted takes re-encrypted under the new passphrase. */
  reencrypted: number;
  /** Encrypted takes decrypted back to plaintext (remove-privacy). */
  decrypted: number;
  /** Takes already in the target state (idempotent re-runs). */
  alreadyCurrent: number;
  /** Take ids that could not be converted (corrupt/wrong passphrase). */
  failed: string[];
}

/** Progress of a batch take migration, reported after each take. */
export interface TakeMigrationProgress {
  /** Takes processed so far (converted, already current, or failed). */
  done: number;
  /** Takes belonging to the document when the migration started. */
  total: number;
  /** Failures so far; a non-empty final failed[] is never "done". */
  failed: number;
}

export interface TakeMigrationOptions {
  /**
   * Called after each take with honest counts, so the UI can show
   * progress instead of a frozen spinner. Throwing from the callback
   * aborts the migration mid-run (already-processed takes keep their
   * new state; every migration here is idempotent and resumable).
   */
  onProgress?: (progress: TakeMigrationProgress) => void;
}

function emptyMigrationResult(): TakeMigrationResult {
  return {
    converted: 0,
    reencrypted: 0,
    decrypted: 0,
    alreadyCurrent: 0,
    failed: [],
  };
}

export interface TakeStore {
  /** True when takes survive an app restart. */
  readonly persistent: boolean;
  /** Save a plaintext take (non-private documents; legacy behavior). */
  save(blob: Blob, input: SaveTakeInput): Promise<VoiceTake>;
  /**
   * Save a take encrypted under the private session passphrase (H1).
   * Throws TakeCryptoError(LOCKED) — persisting nothing — when the
   * document is not unlocked via `access`.
   */
  saveEncrypted(
    blob: Blob,
    input: SaveTakeInput,
    access: PrivateTakeAccess,
  ): Promise<VoiceTake>;
  /**
   * Newest first. Encrypted takes list with decrypted names only when
   * `access` supplies the live passphrase; otherwise they list as
   * locked placeholders. Plaintext takes always list normally.
   */
  list(filter?: TakeFilter, access?: PrivateTakeAccess): Promise<VoiceTake[]>;
  /**
   * Plaintext take: as before. Encrypted take: decrypts in memory
   * only while unlocked via `access`; throws TakeCryptoError(LOCKED /
   * WRONG_PASSPHRASE_OR_TAMPERED / INVALID_METADATA) instead of ever
   * returning ciphertext or a plaintext fallback. Null = absent (or
   * corrupt plaintext record, as before).
   */
  get(
    id: string,
    access?: PrivateTakeAccess,
  ): Promise<{ take: VoiceTake; blob: Blob } | null>;
  /** Works while locked, including for corrupt records. */
  delete(id: string): Promise<boolean>;
  /**
   * Rename a take (blob/pin untouched). Encrypted takes require
   * unlocked `access` and re-encrypt the name envelope. Null if absent.
   */
  rename(
    id: string,
    name: string,
    access?: PrivateTakeAccess,
  ): Promise<VoiceTake | null>;
  /**
   * Encrypt one plaintext take in place (same id/pin/timestamp), e.g.
   * a take recorded before its document went private. Already
   * encrypted takes report converted:false. Null if absent.
   */
  encryptTake(
    id: string,
    access: PrivateTakeAccess,
  ): Promise<{ take: VoiceTake; converted: boolean } | null>;
  /**
   * Encrypt every plaintext take of a document (migration when a
   * document goes private). Idempotent; per-record failures are
   * reported, never silently skipped or half-hidden.
   */
  encryptLegacyTakes(
    documentId: string,
    access: PrivateTakeAccess,
    options?: TakeMigrationOptions,
  ): Promise<TakeMigrationResult>;
  /**
   * Passphrase-change migration: re-encrypt a document's encrypted
   * takes from the old passphrase to the new one (and encrypt any
   * legacy plaintext takes under the new one). Idempotent and
   * resumable — each record is self-describing, so a partial run
   * leaves a readable mix and a re-run finishes it. The coordinator
   * must run this while BOTH passphrases are known, before discarding
   * the old one; takes that fail stay under the old passphrase.
   */
  reencryptTakes(
    documentId: string,
    oldPassphrase: string,
    newPassphrase: string,
    options?: TakeMigrationOptions,
  ): Promise<TakeMigrationResult>;
  /**
   * Remove-privacy migration (lane I2): decrypt every encrypted take
   * of a document back to a plaintext record (same id/pin/timestamp/
   * name/musical context), so removing the document's privacy never
   * strands takes encrypted under a passphrase the plain document no
   * longer asks for. Explicit user action only, while unlocked via
   * `access`; refuses up front while locked and re-checks the live
   * passphrase before each take. Idempotent; per-record failures are
   * reported in `failed[]` and those records stay encrypted and
   * untouched, so the caller can abort the privacy removal instead
   * of stranding them. Cached keys are dropped at the end.
   */
  decryptTakesToPlaintext(
    documentId: string,
    access: PrivateTakeAccess,
    options?: TakeMigrationOptions,
  ): Promise<TakeMigrationResult>;
}

/**
 * Honest storage badge for a take row: "Encrypted" for private takes,
 * "Not encrypted" for plaintext takes shown in a private context
 * (legacy takes must never look protected), null in a non-private
 * context where plaintext matches the document itself.
 */
export function takeStorageLabel(
  take: VoiceTake,
  privateContext: boolean,
): string | null {
  if (take.encryption === "private") return "Encrypted";
  return privateContext ? "Not encrypted" : null;
}

/**
 * Exporting an encrypted take produces a readable audio file, so it
 * needs an explicit confirm step beyond the first Export tap (and
 * the document unlocked — get() enforces that).
 */
export function exportNeedsDecryptConfirm(take: VoiceTake): boolean {
  return take.encryption === "private";
}

let idCounter = 0;

/**
 * Take ids are lexicographically sortable by creation order:
 * `take-<createdAt base36, zero-padded>-<session counter, zero-padded>-<random>`.
 *
 * This is load-bearing for listing order. Takes saved within the same
 * millisecond share `createdAt`, so `filterTakes` breaks the tie on id —
 * with a bare random UUID that tiebreak scrambled insertion order and
 * made "newest first" (and its test) flaky whenever two saves landed in
 * the same millisecond. The timestamp+counter prefix makes the id
 * tiebreak mean "saved later", deterministically, in both stores.
 * The random suffix only guards against id collisions across sessions
 * that share a timestamp and counter value; it never affects ordering
 * within a session.
 */
export function newTakeId(now = Date.now()): string {
  idCounter += 1;
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : Math.floor(Math.random() * 0xffffffff).toString(36);
  const stamp = Math.max(0, Math.floor(now)).toString(36).padStart(9, "0");
  const sequence = idCounter.toString(36).padStart(6, "0");
  return `take-${stamp}-${sequence}-${random}`;
}

function buildTake(blob: Blob, input: SaveTakeInput, now: number): VoiceTake {
  if (!input.documentId) throw new Error("A take must belong to a document.");
  if (!blob || blob.size === 0) throw new Error("That take is empty.");
  const take: VoiceTake = {
    id: newTakeId(now),
    documentId: input.documentId,
    sectionId: input.sectionId ?? null,
    name: sanitizeTakeName(input.name) || `Take ${new Date(now).toLocaleTimeString()}`,
    mimeType: blob.type || "audio/webm",
    size: blob.size,
    durationMs:
      typeof input.durationMs === "number" && Number.isFinite(input.durationMs)
        ? Math.max(0, Math.round(input.durationMs))
        : 0,
    createdAt: now,
  };
  if (typeof input.bpm === "number" && Number.isFinite(input.bpm)) {
    take.bpm = input.bpm;
  }
  if (input.key) take.key = input.key;
  if (input.timeSignature) take.timeSignature = input.timeSignature;
  return take;
}

export const MAX_TAKE_NAME_LENGTH = 80;

/** Trim/collapse/cap a user take name; "" when nothing usable remains. */
export function sanitizeTakeName(name: string | null | undefined): string {
  if (typeof name !== "string") return "";
  const cleaned = name.replace(/\s+/g, " ").trim();
  // Cap by code points so a surrogate pair is never split.
  return [...cleaned].slice(0, MAX_TAKE_NAME_LENGTH).join("").trimEnd();
}

/**
 * Next auto name for a section: "Verse 1 3". Uses the highest existing
 * numeric suffix + 1, not the count — after deleting take 2 of 3, a
 * count-based name would collide with the surviving "Verse 1 3".
 */
export function nextTakeName(
  existingNames: readonly string[],
  label: string | null | undefined,
): string {
  const base = sanitizeTakeName(label) || "Take";
  const prefix = `${base} `;
  let highest = 0;
  for (const name of existingNames) {
    if (typeof name !== "string" || !name.startsWith(prefix)) continue;
    const suffix = name.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      highest = Math.max(highest, Number.parseInt(suffix, 10));
    }
  }
  return `${base} ${highest + 1}`;
}

/**
 * Validate/normalize a record read back from storage. Additive
 * compatibility: every record written by any shipped version passes
 * through unchanged; a corrupt record (partial write, hand-edited DB,
 * future schema) returns null instead of crashing list/sort/play.
 * The blob itself is checked by callers that need it.
 */
export function sanitizeTakeRecord(raw: unknown): VoiceTake | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id) return null;
  if (typeof record.documentId !== "string" || !record.documentId) return null;
  // Encrypted record (H1): listing view is the locked placeholder.
  // Presence of the encryption field decides, not its validity — a
  // damaged private take must never be read back as plaintext audio,
  // and it stays listed so it can be deleted.
  if (isEncryptedTakeRecord(record)) {
    return lockedTakeView({
      id: record.id,
      documentId: record.documentId,
      sectionId: record.sectionId,
      createdAt: record.createdAt,
      durationMs: record.durationMs,
      size: record.size,
    });
  }
  const finiteOr = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const take: VoiceTake = {
    id: record.id,
    documentId: record.documentId,
    sectionId: typeof record.sectionId === "string" ? record.sectionId : null,
    name: sanitizeTakeName(
      typeof record.name === "string" ? record.name : "",
    ) || "Take",
    mimeType:
      typeof record.mimeType === "string" && record.mimeType
        ? record.mimeType
        : "audio/webm",
    size: Math.max(0, finiteOr(record.size, 0)),
    durationMs: Math.max(0, finiteOr(record.durationMs, 0)),
    createdAt: finiteOr(record.createdAt, 0),
  };
  if (typeof record.bpm === "number" && Number.isFinite(record.bpm)) {
    take.bpm = record.bpm;
  }
  if (typeof record.key === "string" && record.key) take.key = record.key;
  if (typeof record.timeSignature === "string" && record.timeSignature) {
    take.timeSignature = record.timeSignature;
  }
  return take;
}

function isUsableBlob(value: unknown): value is Blob {
  return (
    typeof Blob !== "undefined" &&
    value instanceof Blob &&
    value.size > 0
  );
}

/**
 * Pure filter+sort used by both stores (newest first).
 * Total order: createdAt descending, then id descending. Ids from
 * `newTakeId` sort by creation order, so equal-timestamp takes list in
 * reverse save order; the result never depends on input order or on
 * sort stability. (Pre-fix ids were bare UUIDs: equal-timestamp legacy
 * takes order deterministically by id, just not by save order.)
 */
export function filterTakes<T extends VoiceTake>(
  takes: readonly T[],
  filter: TakeFilter = {},
): T[] {
  return takes
    .filter((take) => {
      if (filter.documentId !== undefined && take.documentId !== filter.documentId) {
        return false;
      }
      if (filter.sectionId !== undefined && take.sectionId !== filter.sectionId) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
}

interface StoredTake extends VoiceTake {
  blob: Blob;
}

type RawTakeRecord = StoredTake | StoredEncryptedTake;

/**
 * Raw record persistence seam. All take semantics (plaintext +
 * encrypted, H1) live in BaseTakeStore over this seam, so the memory
 * store and the IndexedDB store cannot drift apart.
 */
interface TakeRecordBackend {
  all(): Promise<unknown[]>;
  get(id: string): Promise<unknown>;
  put(record: RawTakeRecord): Promise<void>;
  /** Delete by key; true when a row existed (corrupt rows included). */
  delete(id: string): Promise<boolean>;
}

function metaFromTake(take: VoiceTake): TakeMetaEnvelope {
  const meta: TakeMetaEnvelope = {
    v: 1,
    name: take.name,
    mimeType: take.mimeType,
  };
  if (take.bpm !== undefined) meta.bpm = take.bpm;
  if (take.key) meta.key = take.key;
  if (take.timeSignature) meta.timeSignature = take.timeSignature;
  return meta;
}

class BaseTakeStore implements TakeStore {
  constructor(
    private backend: TakeRecordBackend,
    readonly persistent: boolean,
    private vault: TakeKeyVault,
  ) {}

  async save(blob: Blob, input: SaveTakeInput): Promise<VoiceTake> {
    const take = buildTake(blob, input, Date.now());
    await this.backend.put({ ...take, blob } satisfies StoredTake);
    return { ...take };
  }

  async saveEncrypted(
    blob: Blob,
    input: SaveTakeInput,
    access: PrivateTakeAccess,
  ): Promise<VoiceTake> {
    // Fail closed before touching storage: locked = nothing persisted,
    // and the plaintext blob never reaches the backend.
    const passphrase = requireUnlockedPassphrase(access, input.documentId, this.vault);
    const take = buildTake(blob, input, Date.now());
    const salt = await this.documentSalt(input.documentId);
    const record = await encryptTakeRecord(
      {
        id: take.id,
        documentId: take.documentId,
        sectionId: take.sectionId,
        createdAt: take.createdAt,
        durationMs: take.durationMs,
        meta: metaFromTake(take),
        audio: blob,
      },
      passphrase,
      salt,
      this.vault,
    );
    await this.backend.put(record);
    return unlockedTakeView(record, metaFromTake(take));
  }

  /**
   * The document's existing take salt, so one derivation per unlock
   * serves every take; a fresh salt for its first encrypted take.
   * Concurrent first saves may mint different salts — each record is
   * self-describing, so both stay decryptable.
   */
  private async documentSalt(documentId: string): Promise<string> {
    const records = await this.backend.all();
    for (const raw of records) {
      if (
        isEncryptedTakeRecord(raw) &&
        raw.documentId === documentId &&
        isValidTakeEncryption(raw.encryption)
      ) {
        return raw.encryption.salt;
      }
    }
    return newTakeSalt();
  }

  async list(
    filter: TakeFilter = {},
    access?: PrivateTakeAccess,
  ): Promise<VoiceTake[]> {
    const records = await this.backend.all();
    // Drop corrupt plaintext records instead of crashing the whole
    // list; encrypted records list as locked placeholders until their
    // meta envelope decrypts below.
    const views: { view: VoiceTake; raw: unknown }[] = [];
    for (const raw of records) {
      const view = sanitizeTakeRecord(raw);
      if (view) views.push({ view, raw });
    }
    const filtered = filterTakes(
      views.map((entry) => entry.view),
      filter,
    );
    const rawById = new Map(views.map((entry) => [entry.view.id, entry.raw]));
    const result: VoiceTake[] = [];
    for (const view of filtered) {
      if (view.encryption !== "private") {
        result.push(view);
        continue;
      }
      const passphrase = access?.passphraseFor(view.documentId);
      if (!passphrase) {
        // Locked (or no access supplied): placeholder only, and drop
        // any cached key when an access source says we are locked.
        if (access) this.vault.lock(view.documentId);
        result.push(view);
        continue;
      }
      try {
        const raw = rawById.get(view.id) as StoredEncryptedTake;
        const meta = await decryptTakeMeta(raw, passphrase, this.vault);
        result.push(unlockedTakeView(raw, meta));
      } catch {
        // Wrong passphrase / tampered / damaged: one bad take must not
        // hide the rest of the list. It stays a locked placeholder;
        // get() surfaces the specific error on an explicit tap.
        result.push(view);
      }
    }
    return result;
  }

  async get(
    id: string,
    access?: PrivateTakeAccess,
  ): Promise<{ take: VoiceTake; blob: Blob } | null> {
    const raw = await this.backend.get(id);
    if (raw === undefined || raw === null) return null;
    if (isEncryptedTakeRecord(raw)) {
      const passphrase = requireUnlockedPassphrase(access, raw.documentId, this.vault);
      // Validate shape before decrypting so a damaged record reports
      // INVALID_METADATA, not a misleading wrong-passphrase error.
      validateTakeEncryption(raw.encryption);
      if (!isUsableBlob(raw.blob) || !(raw.metaCiphertext instanceof Uint8Array)) {
        throw new TakeCryptoError(
          "INVALID_METADATA",
          "This private take's encrypted data is damaged, so it cannot be unlocked. It can still be deleted.",
        );
      }
      const meta = await decryptTakeMeta(raw, passphrase, this.vault);
      const blob = await decryptTakeAudio(raw, passphrase, meta.mimeType, this.vault);
      return { take: unlockedTakeView(raw, meta), blob };
    }
    const take = sanitizeTakeRecord(raw);
    const blob = (raw as Partial<StoredTake>).blob;
    if (!take || !isUsableBlob(blob)) return null;
    return { take, blob };
  }

  async delete(id: string): Promise<boolean> {
    return this.backend.delete(id);
  }

  async rename(
    id: string,
    name: string,
    access?: PrivateTakeAccess,
  ): Promise<VoiceTake | null> {
    const cleaned = sanitizeTakeName(name);
    if (!cleaned) throw new Error("A take name cannot be empty.");
    const raw = await this.backend.get(id);
    if (raw === undefined || raw === null) return null;
    if (isEncryptedTakeRecord(raw)) {
      const passphrase = requireUnlockedPassphrase(access, raw.documentId, this.vault);
      const meta = await decryptTakeMeta(raw, passphrase, this.vault);
      const renamedMeta = { ...meta, name: cleaned };
      const record = await reencryptTakeMeta(raw, renamedMeta, passphrase, this.vault);
      await this.backend.put(record);
      return unlockedTakeView(record, renamedMeta);
    }
    const take = sanitizeTakeRecord(raw);
    const blob = (raw as Partial<StoredTake>).blob;
    if (!take || !isUsableBlob(blob)) return null;
    const renamed: VoiceTake = { ...take, name: cleaned };
    await this.backend.put({ ...renamed, blob } satisfies StoredTake);
    return { ...renamed };
  }

  async encryptTake(
    id: string,
    access: PrivateTakeAccess,
  ): Promise<{ take: VoiceTake; converted: boolean } | null> {
    const raw = await this.backend.get(id);
    if (raw === undefined || raw === null) return null;
    if (isEncryptedTakeRecord(raw)) {
      const passphrase = access.passphraseFor(raw.documentId);
      if (!passphrase) return { take: lockedTakeView(raw), converted: false };
      const meta = await decryptTakeMeta(raw, passphrase, this.vault);
      return { take: unlockedTakeView(raw, meta), converted: false };
    }
    const take = sanitizeTakeRecord(raw);
    const blob = (raw as Partial<StoredTake>).blob;
    if (!take || !isUsableBlob(blob)) {
      throw new Error("That take's stored audio is damaged, so it cannot be encrypted. It can still be deleted.");
    }
    const passphrase = requireUnlockedPassphrase(access, take.documentId, this.vault);
    const salt = await this.documentSalt(take.documentId);
    const record = await encryptTakeRecord(
      {
        id: take.id,
        documentId: take.documentId,
        sectionId: take.sectionId,
        createdAt: take.createdAt,
        durationMs: take.durationMs,
        meta: metaFromTake(take),
        audio: blob,
      },
      passphrase,
      salt,
      this.vault,
    );
    await this.backend.put(record);
    return { take: unlockedTakeView(record, metaFromTake(take)), converted: true };
  }

  async encryptLegacyTakes(
    documentId: string,
    access: PrivateTakeAccess,
    options: TakeMigrationOptions = {},
  ): Promise<TakeMigrationResult> {
    // Refuse up front while locked: a migration must not start (and
    // must never fall back to leaving plaintext looking handled).
    requireUnlockedPassphrase(access, documentId, this.vault);
    const result = emptyMigrationResult();
    const records = await this.backend.all();
    const mine = records
      .map((raw) => ({ raw, view: sanitizeTakeRecord(raw) }))
      .filter(
        (entry): entry is { raw: unknown; view: VoiceTake } =>
          entry.view !== null && entry.view.documentId === documentId,
      );
    let done = 0;
    for (const { raw, view } of mine) {
      // Re-check the live passphrase before each take: a lock (manual,
      // auto, background) mid-migration stops the run fail-closed and
      // every unprocessed take is reported failed, never silently
      // left plaintext looking handled.
      const passphrase = access.passphraseFor(documentId);
      if (!passphrase) {
        this.vault.lock(documentId);
        for (const rest of mine.slice(done)) result.failed.push(rest.view.id);
        options.onProgress?.({
          done: mine.length,
          total: mine.length,
          failed: result.failed.length,
        });
        return result;
      }
      try {
        if (view.encryption === "private") {
          // Already encrypted is only "current" when it actually
          // decrypts under THIS passphrase. A take encrypted under a
          // previous passphrase (e.g. stranded by an older
          // remove-privacy) must report failed, not pass as protected
          // by the new one.
          await decryptTakeMeta(
            raw as StoredEncryptedTake,
            passphrase,
            this.vault,
          );
          result.alreadyCurrent += 1;
        } else {
          const outcome = await this.encryptTake(view.id, access);
          if (outcome?.converted) result.converted += 1;
          else result.failed.push(view.id);
        }
      } catch {
        result.failed.push(view.id);
      }
      done += 1;
      options.onProgress?.({
        done,
        total: mine.length,
        failed: result.failed.length,
      });
    }
    return result;
  }

  async reencryptTakes(
    documentId: string,
    oldPassphrase: string,
    newPassphrase: string,
    options: TakeMigrationOptions = {},
  ): Promise<TakeMigrationResult> {
    if (!oldPassphrase || !newPassphrase) {
      throw new TakeCryptoError(
        "INVALID_INPUT",
        "Both the current and new passphrases are needed to re-encrypt takes.",
      );
    }
    const result = emptyMigrationResult();
    const newSalt = newTakeSalt();
    const records = await this.backend.all();
    const mine = records
      .map((raw) => ({ raw, view: sanitizeTakeRecord(raw) }))
      .filter(
        (entry): entry is { raw: unknown; view: VoiceTake } =>
          entry.view !== null && entry.view.documentId === documentId,
      );
    let done = 0;
    try {
      for (const { raw, view } of mine) {
        try {
          if (!isEncryptedTakeRecord(raw)) {
            // Legacy plaintext in a private document: encrypt it
            // under the new passphrase as part of the same migration.
            const blob = (raw as Partial<StoredTake>).blob;
            if (!isUsableBlob(blob)) throw new Error("damaged");
            const record = await encryptTakeRecord(
              {
                id: view.id,
                documentId,
                sectionId: view.sectionId,
                createdAt: view.createdAt,
                durationMs: view.durationMs,
                meta: metaFromTake(view),
                audio: blob,
              },
              newPassphrase,
              newSalt,
              this.vault,
            );
            await this.backend.put(record);
            result.converted += 1;
          } else {
            // Already readable under the new passphrase (partial
            // earlier run, or a rollback where this take never
            // moved): leave it exactly as it is.
            let alreadyCurrent = false;
            try {
              await decryptTakeMeta(raw, newPassphrase, this.vault);
              alreadyCurrent = true;
            } catch {
              // Fall through to the old passphrase.
            }
            if (alreadyCurrent) {
              result.alreadyCurrent += 1;
            } else {
              const meta = await decryptTakeMeta(
                raw,
                oldPassphrase,
                this.vault,
              );
              const audio = await decryptTakeAudio(
                raw,
                oldPassphrase,
                meta.mimeType,
                this.vault,
              );
              const record = await encryptTakeRecord(
                {
                  id: raw.id,
                  documentId,
                  sectionId: raw.sectionId,
                  createdAt: raw.createdAt,
                  durationMs: raw.durationMs,
                  meta,
                  audio,
                },
                newPassphrase,
                newSalt,
                this.vault,
              );
              await this.backend.put(record);
              result.reencrypted += 1;
            }
          }
        } catch {
          result.failed.push(view.id);
        }
        done += 1;
        options.onProgress?.({
          done,
          total: mine.length,
          failed: result.failed.length,
        });
      }
    } finally {
      // Keys derived from the old passphrase must not linger past the
      // migration; the next unlocked operation re-derives cleanly.
      this.vault.lock(documentId);
    }
    return result;
  }

  async decryptTakesToPlaintext(
    documentId: string,
    access: PrivateTakeAccess,
    options: TakeMigrationOptions = {},
  ): Promise<TakeMigrationResult> {
    // Explicit remove-privacy action only, while unlocked: refuse up
    // front while locked so no take is touched.
    requireUnlockedPassphrase(access, documentId, this.vault);
    const result = emptyMigrationResult();
    const records = await this.backend.all();
    const mine = records
      .map((raw) => ({ raw, view: sanitizeTakeRecord(raw) }))
      .filter(
        (entry): entry is { raw: unknown; view: VoiceTake } =>
          entry.view !== null && entry.view.documentId === documentId,
      );
    let done = 0;
    try {
      for (const { raw, view } of mine) {
        // Live re-check per take, as in encryptLegacyTakes: a lock
        // mid-run stops fail-closed; unprocessed encrypted takes
        // stay encrypted and are reported failed so the caller
        // aborts the privacy removal instead of stranding them.
        const passphrase = access.passphraseFor(documentId);
        if (!passphrase) {
          for (const rest of mine.slice(done)) {
            if (rest.view.encryption === "private") {
              result.failed.push(rest.view.id);
            } else {
              result.alreadyCurrent += 1;
            }
          }
          options.onProgress?.({
            done: mine.length,
            total: mine.length,
            failed: result.failed.length,
          });
          return result;
        }
        try {
          if (!isEncryptedTakeRecord(raw)) {
            result.alreadyCurrent += 1;
          } else {
            validateTakeEncryption(raw.encryption);
            if (
              !isUsableBlob(raw.blob) ||
              !(raw.metaCiphertext instanceof Uint8Array)
            ) {
              throw new TakeCryptoError(
                "INVALID_METADATA",
                "This private take's encrypted data is damaged, so it cannot be decrypted. It can still be deleted.",
              );
            }
            const meta = await decryptTakeMeta(raw, passphrase, this.vault);
            const blob = await decryptTakeAudio(
              raw,
              passphrase,
              meta.mimeType,
              this.vault,
            );
            const plain: VoiceTake = {
              id: raw.id,
              documentId,
              sectionId: raw.sectionId,
              name: sanitizeTakeName(meta.name) || "Take",
              mimeType: meta.mimeType || "audio/webm",
              size: blob.size,
              durationMs: view.durationMs,
              createdAt: view.createdAt,
            };
            if (meta.bpm !== undefined) plain.bpm = meta.bpm;
            if (meta.key) plain.key = meta.key;
            if (meta.timeSignature) plain.timeSignature = meta.timeSignature;
            await this.backend.put({ ...plain, blob } satisfies StoredTake);
            result.decrypted += 1;
          }
        } catch {
          // Wrong passphrase / damaged / storage failure: the record
          // stays encrypted and untouched (put is the last step).
          result.failed.push(view.id);
        }
        done += 1;
        options.onProgress?.({
          done,
          total: mine.length,
          failed: result.failed.length,
        });
      }
      return result;
    } finally {
      // The document is leaving privacy (or the attempt aborted):
      // derived keys must not linger either way.
      this.vault.lock(documentId);
    }
  }

}

export class MemoryTakeStore extends BaseTakeStore {
  private records = new Map<string, RawTakeRecord>();

  constructor(vault: TakeKeyVault = takeKeyVault) {
    super(
      {
        all: async () => [...this.records.values()],
        get: async (id) => this.records.get(id),
        put: async (record) => {
          this.records.set(record.id, record);
        },
        delete: async (id) => this.records.delete(id),
      },
      false,
      vault,
    );
  }
}

// ------------------------------------------------------------- IndexedDB
// Schema/version live in db.ts, shared with the beat store (v2 added
// the "beats" object store; existing v1 takes migrate untouched).
// Encrypted takes (H1) are additive fields in the same "takes" store,
// so the DB version stays 2. Downgrade note: a pre-H1 app version
// reading an encrypted record would misread it as a plaintext take
// named "Take" whose blob is ciphertext (unplayable garbage, never
// decrypted audio) — ciphertext is never turned into plaintext.

export class IndexedDbTakeStore extends BaseTakeStore {
  constructor(vault: TakeKeyVault = takeKeyVault) {
    const store = (mode: IDBTransactionMode) => audioObjectStore(TAKES_STORE, mode);
    super(
      {
        all: async () => {
          const objectStore = await store("readonly");
          return idbRequest(objectStore.getAll() as IDBRequest<unknown[]>);
        },
        get: async (id) => {
          const objectStore = await store("readonly");
          return idbRequest(objectStore.get(id) as IDBRequest<unknown>);
        },
        put: async (record) => {
          const objectStore = await store("readwrite");
          try {
            await idbWrite(objectStore, objectStore.put(record));
          } catch (error) {
            if (
              typeof DOMException !== "undefined" &&
              error instanceof DOMException &&
              error.name === "QuotaExceededError"
            ) {
              throw new Error(
                "Not enough device storage to save this take. Delete some takes or beats, then record again.",
              );
            }
            throw error;
          }
        },
        delete: async (id) => {
          // A corrupt record still occupies storage; delete by key and
          // report whether a row existed.
          const objectStore = await store("readwrite");
          const raw = await idbRequest(objectStore.get(id) as IDBRequest<unknown>);
          if (raw === undefined) return false;
          await idbWrite(objectStore, objectStore.delete(id));
          return true;
        },
      },
      true,
      vault,
    );
  }
}

let defaultStore: TakeStore | null = null;

/**
 * Shared store: IndexedDB when available, in-memory otherwise.
 * Creating it touches no browser API until first use.
 */
export function getTakeStore(): TakeStore {
  if (!defaultStore) {
    defaultStore =
      indexedDbAvailable()
        ? new IndexedDbTakeStore()
        : new MemoryTakeStore();
  }
  return defaultStore;
}
