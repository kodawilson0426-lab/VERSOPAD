// VersoPad audio — encrypted voice-take storage (lane H1).
//
// Private documents' takes are encrypted at rest with the document's
// private-session passphrase, using exactly the journal scheme family
// (src/journal/crypto.ts): PBKDF2-SHA256, 210,000 iterations, 16-byte
// salt, AES-GCM-256, 12-byte random IVs, non-extractable keys,
// platform WebCrypto only — no hand-rolled cryptography. The journal's
// deriveKey is not exported and journal files are outside this lane,
// so the derivation is repeated here with identical parameters;
// constants and base64 helpers ARE imported from the journal module so
// the two schemes cannot silently drift apart.
//
// Scheme per private document:
//   salt       = 16 random bytes, generated with the document's first
//                encrypted take and stored (base64) in every encrypted
//                take record for that document, so no schema bump or
//                side table is needed and each record is
//                self-describing (passphrase-change re-encryption can
//                be resumed record by record).
//   key        = PBKDF2-SHA256(passphrase, salt, 210,000) -> AES-GCM
//                256-bit, non-extractable, cached in TakeKeyVault
//                memory only while the document is unlocked.
//   meta       = AES-GCM(key, fresh IV, JSON {v,name,mimeType,bpm?,
//                key?,timeSignature?}, AAD "versopad-take-v1:meta:
//                <documentId>:<takeId>") — the take name (often a
//                private section label) never sits in plaintext.
//   audio      = AES-GCM(key, fresh IV, audio bytes,
//                AAD "versopad-take-v1:audio:<documentId>:<takeId>")
//                stored as the record's blob (ciphertext, type
//                application/octet-stream; the real mime type is
//                inside the encrypted meta envelope).
// Fresh IVs on every encrypt (save, rename, re-encrypt); a key is
// reused across a document's takes, which is safe with random 96-bit
// IVs at take-count scale (collision probability negligible) and is
// what makes listing metadata cheap after one derivation per unlock.
//
// Plaintext record fields for an encrypted take: id, documentId,
// sectionId (opaque pin id), createdAt, durationMs, plaintext size.
// That leaks existence/timing/length/pin — the same metadata class
// the journal scheme already leaks (timestamps, docType, ciphertext
// length) — but never name, mime, musical context, or audio.
//
// Failure model mirrors the journal: AES-GCM cannot distinguish a
// wrong passphrase from tampering; both are
// WRONG_PASSPHRASE_OR_TAMPERED, never a plaintext fallback, never
// partial plaintext. A record carrying an `encryption` field is
// NEVER interpreted as plaintext audio, even if the field is
// malformed — it surfaces as a locked/corrupt private take that can
// still be deleted.
//
// Lock semantics: the passphrase is pulled live from the coordinator's
// PrivateTakeAccess on every operation (never stored by this module).
// When it is absent (locked/expired) the operation refuses with
// LOCKED and evicts any cached key. The vault also validates a
// memory-only SHA-256 fingerprint of the passphrase before reusing a
// cached key, so a missed lock event or a passphrase change can never
// serve a stale key. Lock events (subscribeLock) and strip unmount
// evict eagerly; the fingerprint/provider checks are the backstop.
//
// Honest limits: security rests on passphrase strength (PBKDF2 slows
// offline guessing; a weak passphrase can still be brute-forced from
// a copied database). While unlocked, key + decrypted audio exist in
// memory; locking drops references for GC, it does not scrub RAM.
// No recovery: forgotten passphrase = private takes gone, exactly
// like the document itself. Non-private takes stay plaintext (same
// as their document) — see docs/lanes/H1-encrypted-takes.md for why
// a device-local key was rejected as obfuscation-grade.

import {
  IV_BYTES,
  PBKDF2_ITERATIONS,
  SALT_BYTES,
  base64ToBytes,
  bytesToBase64,
} from "../journal/crypto";
import type { VoiceTake } from "./takes";

/** Same accepted range as the journal decrypt path (DoS/downgrade guard). */
const MIN_ITERATIONS = PBKDF2_ITERATIONS;
const MAX_ITERATIONS = 2_000_000;

const AAD_PREFIX = "versopad-take-v1";
export const TAKE_ENCRYPTION_SCHEME = "pbkdf2-sha256+aes-gcm-256";
/** Name shown for an encrypted take whose metadata is not decrypted. */
export const PRIVATE_TAKE_PLACEHOLDER_NAME = "Private take";

export type TakeCryptoErrorCode =
  | "LOCKED"
  | "WRONG_PASSPHRASE_OR_TAMPERED"
  | "INVALID_METADATA"
  | "INVALID_INPUT"
  | "CRYPTO_UNAVAILABLE";

export class TakeCryptoError extends Error {
  readonly code: TakeCryptoErrorCode;
  constructor(code: TakeCryptoErrorCode, message: string) {
    super(message);
    this.name = "TakeCryptoError";
    this.code = code;
  }
}

/**
 * Coordinator-supplied live access to a private document's session
 * passphrase. `passphraseFor` is called on every operation and must
 * return the passphrase only while the document is unlocked in the
 * private session (undefined when locked or auto-lock expired) — the
 * audio layer never stores it. `subscribeLock` should fire on every
 * session lock so cached keys and decrypted playback drop promptly.
 * `touch` (optional) counts recording activity against auto-lock.
 */
export interface PrivateTakeAccess {
  documentId: string;
  passphraseFor: (documentId: string) => string | undefined;
  subscribeLock?: (listener: (documentId: string) => void) => () => void;
  touch?: (documentId: string) => void;
}

/** Stored encryption parameters on an encrypted take record. */
export interface TakeEncryptionParams {
  v: 1;
  scheme: typeof TAKE_ENCRYPTION_SCHEME;
  /** base64, 16 bytes; shared by a document's encrypted takes. */
  salt: string;
  iterations: number;
  /** base64, 12 bytes; fresh on every meta encrypt. */
  metaIv: string;
  /** base64, 12 bytes; fresh on every audio encrypt. */
  audioIv: string;
}

/** Encrypted take record as persisted (IndexedDB / memory store). */
export interface StoredEncryptedTake {
  id: string;
  documentId: string;
  sectionId: string | null;
  createdAt: number;
  durationMs: number;
  /** Plaintext audio size in bytes (ciphertext blob is 16 bytes more). */
  size: number;
  encryption: TakeEncryptionParams;
  /** AES-GCM ciphertext of the meta envelope JSON. */
  metaCiphertext: Uint8Array;
  /** AES-GCM ciphertext of the audio bytes. */
  blob: Blob;
}

/** Plaintext take metadata inside the encrypted envelope. */
export interface TakeMetaEnvelope {
  v: 1;
  name: string;
  mimeType: string;
  bpm?: number;
  key?: string;
  timeSignature?: string;
}

function subtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== "function") {
    throw new TakeCryptoError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto is not available in this environment, so private takes cannot be encrypted or unlocked here.",
    );
  }
  return c.subtle;
}

function randomBytes(length: number): Uint8Array {
  subtle();
  return globalThis.crypto.getRandomValues(new Uint8Array(length));
}

/** Fresh per-document salt (base64) for a first encrypted take. */
export function newTakeSalt(): string {
  return bytesToBase64(randomBytes(SALT_BYTES));
}

function decodeField(value: unknown, field: string, bytes: number): Uint8Array {
  let decoded: Uint8Array;
  try {
    decoded = base64ToBytes(value as string, field);
  } catch {
    throw new TakeCryptoError(
      "INVALID_METADATA",
      `This private take's ${field} is damaged, so it cannot be unlocked. It can still be deleted.`,
    );
  }
  if (decoded.length !== bytes) {
    throw new TakeCryptoError(
      "INVALID_METADATA",
      `This private take's ${field} has the wrong size, so it cannot be unlocked. It can still be deleted.`,
    );
  }
  return decoded;
}

/**
 * Validate stored encryption params; throws INVALID_METADATA when
 * malformed. Returns decoded salt/IVs alongside the params.
 */
export function validateTakeEncryption(raw: unknown): {
  params: TakeEncryptionParams;
  salt: Uint8Array;
  metaIv: Uint8Array;
  audioIv: Uint8Array;
} {
  if (!raw || typeof raw !== "object") {
    throw new TakeCryptoError(
      "INVALID_METADATA",
      "This private take is missing its encryption metadata, so it cannot be unlocked. It can still be deleted.",
    );
  }
  const record = raw as Partial<TakeEncryptionParams>;
  if (
    record.v !== 1 ||
    record.scheme !== TAKE_ENCRYPTION_SCHEME ||
    typeof record.iterations !== "number" ||
    !Number.isInteger(record.iterations) ||
    record.iterations < MIN_ITERATIONS ||
    record.iterations > MAX_ITERATIONS
  ) {
    throw new TakeCryptoError(
      "INVALID_METADATA",
      "This private take's encryption parameters are out of range; its data may be damaged. It can still be deleted.",
    );
  }
  const salt = decodeField(record.salt, "salt", SALT_BYTES);
  const metaIv = decodeField(record.metaIv, "metadata IV", IV_BYTES);
  const audioIv = decodeField(record.audioIv, "audio IV", IV_BYTES);
  return {
    params: {
      v: 1,
      scheme: TAKE_ENCRYPTION_SCHEME,
      salt: record.salt as string,
      iterations: record.iterations,
      metaIv: record.metaIv as string,
      audioIv: record.audioIv as string,
    },
    salt,
    metaIv,
    audioIv,
  };
}

/** True when params are well-formed (no throw). */
export function isValidTakeEncryption(raw: unknown): raw is TakeEncryptionParams {
  try {
    validateTakeEncryption(raw);
    return true;
  } catch {
    return false;
  }
}

/**
 * True when a raw stored record claims to be encrypted. Deliberately
 * checks only presence of the field, not validity: a private take
 * with damaged params must still be treated as encrypted by every
 * guard, never read back as plaintext audio.
 */
export function isEncryptedTakeRecord(
  raw: unknown,
): raw is StoredEncryptedTake {
  return (
    typeof raw === "object" &&
    raw !== null &&
    "encryption" in raw &&
    (raw as { encryption?: unknown }).encryption !== undefined &&
    (raw as { encryption?: unknown }).encryption !== null
  );
}

async function deriveTakeKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const api = subtle();
  const baseKey = await api.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return api.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false, // non-extractable: key material never leaves WebCrypto
    ["encrypt", "decrypt"],
  );
}

function additionalData(
  purpose: "meta" | "audio",
  documentId: string,
  takeId: string,
): Uint8Array {
  return new TextEncoder().encode(
    `${AAD_PREFIX}:${purpose}:${documentId}:${takeId}`,
  );
}

// ---------------------------------------------------------------------------
// Key vault: derived keys in memory only, while unlocked
// ---------------------------------------------------------------------------

interface VaultEntry {
  key: CryptoKey;
  /** base64 SHA-256(passphrase); memory-only, never persisted. */
  fingerprint: string;
  iterations: number;
}

async function passphraseFingerprint(passphrase: string): Promise<string> {
  const digest = await subtle().digest(
    "SHA-256",
    new TextEncoder().encode(passphrase),
  );
  return bytesToBase64(new Uint8Array(digest));
}

/**
 * Cache of derived take keys, keyed by document + salt. A cached key
 * is served only when the live passphrase fingerprint still matches
 * the one it was derived from; lock()/lockAll() drop entries eagerly.
 * The passphrase itself is never stored — only its SHA-256
 * fingerprint, in memory, which is strictly less sensitive than the
 * passphrase the private session already holds while unlocked.
 */
export class TakeKeyVault {
  #entries = new Map<string, Map<string, VaultEntry>>();

  async keyFor(
    documentId: string,
    passphrase: string,
    saltBase64: string,
    iterations: number,
  ): Promise<CryptoKey> {
    if (!passphrase) {
      this.lock(documentId);
      throw new TakeCryptoError(
        "LOCKED",
        "This private document is locked. Unlock it to use its takes.",
      );
    }
    const fingerprint = await passphraseFingerprint(passphrase);
    const existing = this.#entries.get(documentId)?.get(saltBase64);
    if (
      existing &&
      existing.fingerprint === fingerprint &&
      existing.iterations === iterations
    ) {
      return existing.key;
    }
    const salt = decodeField(saltBase64, "salt", SALT_BYTES);
    const key = await deriveTakeKey(passphrase, salt, iterations);
    let bySalt = this.#entries.get(documentId);
    if (!bySalt) {
      bySalt = new Map();
      this.#entries.set(documentId, bySalt);
    }
    // Replacing drops any stale key for this salt (passphrase change).
    bySalt.set(saltBase64, { key, fingerprint, iterations });
    return key;
  }

  /** Drop every cached key for a document (lock). Returns count. */
  lock(documentId: string): number {
    const bySalt = this.#entries.get(documentId);
    if (!bySalt) return 0;
    this.#entries.delete(documentId);
    return bySalt.size;
  }

  lockAll(): number {
    let count = 0;
    for (const bySalt of this.#entries.values()) count += bySalt.size;
    this.#entries.clear();
    return count;
  }

  hasKeys(documentId: string): boolean {
    return (this.#entries.get(documentId)?.size ?? 0) > 0;
  }

  /** Redacted: stringifying the vault must never leak key material. */
  toJSON(): { documents: string[] } {
    return { documents: [...this.#entries.keys()] };
  }
}

/** Shared vault used by the take stores unless one is injected. */
export const takeKeyVault = new TakeKeyVault();

/**
 * Resolve the live passphrase for an operation, or refuse. Absence
 * means locked/expired: evict cached keys and throw LOCKED. This is
 * the fail-closed gate every encrypted-take operation goes through,
 * so private plaintext is never persisted or handed out while locked.
 */
export function requireUnlockedPassphrase(
  access: PrivateTakeAccess | undefined,
  documentId: string,
  vault: TakeKeyVault = takeKeyVault,
): string {
  const passphrase = access?.passphraseFor(documentId);
  if (!passphrase) {
    vault.lock(documentId);
    throw new TakeCryptoError(
      "LOCKED",
      "This private document is locked. Unlock it to record, play, or export its takes — nothing was saved or shared.",
    );
  }
  return passphrase;
}

// ---------------------------------------------------------------------------
// Encrypt / decrypt one take
// ---------------------------------------------------------------------------

export interface EncryptTakeInput {
  id: string;
  documentId: string;
  sectionId: string | null;
  createdAt: number;
  durationMs: number;
  meta: TakeMetaEnvelope;
  audio: Blob;
}

/**
 * Encrypt a take under `passphrase` + `saltBase64` (the document's
 * salt; generate with newTakeSalt() for its first encrypted take).
 * Fresh meta/audio IVs on every call. Returns the record to persist —
 * it contains no plaintext name, mime, musical context, or audio.
 */
export async function encryptTakeRecord(
  input: EncryptTakeInput,
  passphrase: string,
  saltBase64: string,
  vault: TakeKeyVault = takeKeyVault,
): Promise<StoredEncryptedTake> {
  if (!passphrase) {
    throw new TakeCryptoError("INVALID_INPUT", "Enter a passphrase.");
  }
  if (!input.audio || input.audio.size === 0) {
    throw new TakeCryptoError("INVALID_INPUT", "That take is empty.");
  }
  const api = subtle();
  const key = await vault.keyFor(
    input.documentId,
    passphrase,
    saltBase64,
    PBKDF2_ITERATIONS,
  );
  const metaIv = randomBytes(IV_BYTES);
  const audioIv = randomBytes(IV_BYTES);
  const metaCiphertext = new Uint8Array(
    await api.encrypt(
      {
        name: "AES-GCM",
        iv: metaIv as BufferSource,
        additionalData: additionalData("meta", input.documentId, input.id) as BufferSource,
      },
      key,
      new TextEncoder().encode(JSON.stringify(input.meta)),
    ),
  );
  const audioBytes = new Uint8Array(await input.audio.arrayBuffer());
  const audioCiphertext = await api.encrypt(
    {
      name: "AES-GCM",
      iv: audioIv as BufferSource,
      additionalData: additionalData("audio", input.documentId, input.id) as BufferSource,
    },
    key,
    audioBytes as BufferSource,
  );
  return {
    id: input.id,
    documentId: input.documentId,
    sectionId: input.sectionId,
    createdAt: input.createdAt,
    durationMs: input.durationMs,
    size: input.audio.size,
    encryption: {
      v: 1,
      scheme: TAKE_ENCRYPTION_SCHEME,
      salt: saltBase64,
      iterations: PBKDF2_ITERATIONS,
      metaIv: bytesToBase64(metaIv),
      audioIv: bytesToBase64(audioIv),
    },
    metaCiphertext,
    blob: new Blob([audioCiphertext], { type: "application/octet-stream" }),
  };
}

async function decryptBytes(
  record: StoredEncryptedTake,
  passphrase: string,
  purpose: "meta" | "audio",
  vault: TakeKeyVault,
): Promise<Uint8Array> {
  const { params, metaIv, audioIv } = validateTakeEncryption(record.encryption);
  const ciphertext =
    purpose === "meta"
      ? record.metaCiphertext
      : new Uint8Array(await record.blob.arrayBuffer());
  if (!(ciphertext instanceof Uint8Array) || ciphertext.length <= 16) {
    throw new TakeCryptoError(
      "INVALID_METADATA",
      "This private take's encrypted data is damaged, so it cannot be unlocked. It can still be deleted.",
    );
  }
  const key = await vault.keyFor(
    record.documentId,
    passphrase,
    params.salt,
    params.iterations,
  );
  try {
    const plaintext = await subtle().decrypt(
      {
        name: "AES-GCM",
        iv: (purpose === "meta" ? metaIv : audioIv) as BufferSource,
        additionalData: additionalData(purpose, record.documentId, record.id) as BufferSource,
      },
      key,
      ciphertext as BufferSource,
    );
    return new Uint8Array(plaintext);
  } catch {
    throw new TakeCryptoError(
      "WRONG_PASSPHRASE_OR_TAMPERED",
      "Wrong passphrase, or this take has been altered. Nothing was unlocked.",
    );
  }
}

/** Decrypt a take's metadata envelope. Throws TakeCryptoError, never partial. */
export async function decryptTakeMeta(
  record: StoredEncryptedTake,
  passphrase: string,
  vault: TakeKeyVault = takeKeyVault,
): Promise<TakeMetaEnvelope> {
  const bytes = await decryptBytes(record, passphrase, "meta", vault);
  let meta: TakeMetaEnvelope;
  try {
    meta = JSON.parse(new TextDecoder().decode(bytes)) as TakeMetaEnvelope;
  } catch {
    throw new TakeCryptoError(
      "WRONG_PASSPHRASE_OR_TAMPERED",
      "Wrong passphrase, or this take has been altered. Nothing was unlocked.",
    );
  }
  if (
    meta?.v !== 1 ||
    typeof meta.name !== "string" ||
    typeof meta.mimeType !== "string"
  ) {
    throw new TakeCryptoError(
      "WRONG_PASSPHRASE_OR_TAMPERED",
      "Wrong passphrase, or this take has been altered. Nothing was unlocked.",
    );
  }
  const clean: TakeMetaEnvelope = { v: 1, name: meta.name, mimeType: meta.mimeType };
  if (typeof meta.bpm === "number" && Number.isFinite(meta.bpm)) clean.bpm = meta.bpm;
  if (typeof meta.key === "string" && meta.key) clean.key = meta.key;
  if (typeof meta.timeSignature === "string" && meta.timeSignature) {
    clean.timeSignature = meta.timeSignature;
  }
  return clean;
}

/** Decrypt a take's audio into an in-memory Blob (never persisted). */
export async function decryptTakeAudio(
  record: StoredEncryptedTake,
  passphrase: string,
  mimeType: string,
  vault: TakeKeyVault = takeKeyVault,
): Promise<Blob> {
  const bytes = await decryptBytes(record, passphrase, "audio", vault);
  return new Blob([bytes as BufferSource], { type: mimeType || "audio/webm" });
}

/**
 * Re-encrypt only the meta envelope (rename) under the same key with
 * a fresh IV; audio ciphertext is untouched.
 */
export async function reencryptTakeMeta(
  record: StoredEncryptedTake,
  meta: TakeMetaEnvelope,
  passphrase: string,
  vault: TakeKeyVault = takeKeyVault,
): Promise<StoredEncryptedTake> {
  const { params } = validateTakeEncryption(record.encryption);
  const key = await vault.keyFor(
    record.documentId,
    passphrase,
    params.salt,
    params.iterations,
  );
  const metaIv = randomBytes(IV_BYTES);
  const metaCiphertext = new Uint8Array(
    await subtle().encrypt(
      {
        name: "AES-GCM",
        iv: metaIv as BufferSource,
        additionalData: additionalData("meta", record.documentId, record.id) as BufferSource,
      },
      key,
      new TextEncoder().encode(JSON.stringify(meta)),
    ),
  );
  return {
    ...record,
    encryption: { ...params, metaIv: bytesToBase64(metaIv) },
    metaCiphertext,
  };
}

/**
 * Listing view of an encrypted record without decryption: placeholder
 * name, no mime/musical context, `locked: true`. Safe to show while
 * the document is locked; carries nothing private.
 */
export function lockedTakeView(record: {
  id: string;
  documentId: string;
  sectionId?: unknown;
  createdAt?: unknown;
  durationMs?: unknown;
  size?: unknown;
}): VoiceTake {
  const finiteOr = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return {
    id: record.id,
    documentId: record.documentId,
    sectionId: typeof record.sectionId === "string" ? record.sectionId : null,
    name: PRIVATE_TAKE_PLACEHOLDER_NAME,
    mimeType: "",
    size: Math.max(0, finiteOr(record.size, 0)),
    durationMs: Math.max(0, finiteOr(record.durationMs, 0)),
    createdAt: finiteOr(record.createdAt, 0),
    encryption: "private",
    locked: true,
  };
}

/** Listing view once the meta envelope is decrypted (unlocked only). */
export function unlockedTakeView(
  record: StoredEncryptedTake,
  meta: TakeMetaEnvelope,
): VoiceTake {
  const view = lockedTakeView(record);
  view.name = meta.name;
  view.mimeType = meta.mimeType;
  view.locked = false;
  if (meta.bpm !== undefined) view.bpm = meta.bpm;
  if (meta.key) view.key = meta.key;
  if (meta.timeSignature) view.timeSignature = meta.timeSignature;
  return view;
}
