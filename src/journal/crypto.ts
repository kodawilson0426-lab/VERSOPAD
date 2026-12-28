/*
 * VersoPad private-document encryption (stream S5, M6).
 *
 * Platform WebCrypto only — no hand-rolled cryptography, no external
 * dependencies. Scheme (docs/CONTRACT.md tonight addendum):
 *
 *   key        = PBKDF2-SHA256(passphrase, 16-byte random salt,
 *                210,000 iterations) -> AES-GCM 256-bit key
 *   ciphertext = AES-GCM(key, 12-byte random IV, plaintext,
 *                additionalData = "versopad-private-v1" [+ ":" + id])
 *   stored     = base64(ciphertext incl. 16-byte GCM tag) in bodyJson,
 *                bodyText = "", title = "Private entry",
 *                metadata = { private: true,
 *                             crypto: { salt, iv, iterations } } (base64)
 *
 * The encrypted payload is one JSON envelope {v, title, bodyJson,
 * bodyText, metadata} so the real title and tags/folder/etc. are inside
 * the ciphertext too — stored metadata carries nothing but the crypto
 * parameters. A fresh salt AND IV are generated on every encrypt, so
 * re-saving never reuses an IV under the same key (it never even reuses
 * the key).
 *
 * Universal: works for any DocumentType (song, novel, journal, ...).
 * The docType column itself stays plaintext (it only reveals the kind
 * of document, never content); everything else is in the envelope.
 *
 * Failure model: AES-GCM authentication failure cannot distinguish a
 * wrong passphrase from tampered ciphertext/salt/IV/iterations/AAD —
 * all surface as one clean JournalCryptoError with code
 * "WRONG_PASSPHRASE_OR_TAMPERED". There is never a plaintext fallback
 * and never partial plaintext: decrypt either returns the whole
 * envelope or throws.
 *
 * Honest limits (also in docs/lanes/S5-journal.md):
 * - Security rests entirely on passphrase strength. PBKDF2-SHA256 at
 *   210k iterations slows offline guessing but a short/common
 *   passphrase can still be brute-forced from a copied database.
 *   assessPassphrase() exists so the UI can warn; it does not block.
 * - The passphrase and plaintext exist as JS strings in memory while
 *   unlocked; JS strings cannot be reliably wiped. Locking = dropping
 *   references (coordinator's job) and letting GC collect them.
 * - No recovery: a forgotten passphrase means the entry is gone.
 * - Metadata (timestamps, docType, wordCount=0, existence/length of
 *   ciphertext) is not hidden.
 */

import type { DocumentMetadata, DocumentType } from "../contract";

export const PBKDF2_ITERATIONS = 210_000;
export const SALT_BYTES = 16;
export const IV_BYTES = 12; // 96-bit IV, the GCM standard size
export const PRIVATE_TITLE = "Private entry";

/** Accepted stored iteration range on decrypt (DoS + downgrade guard). */
const MIN_ITERATIONS = PBKDF2_ITERATIONS;
const MAX_ITERATIONS = 2_000_000;

const AAD_PREFIX = "versopad-private-v1";

export type JournalCryptoErrorCode =
  | "WRONG_PASSPHRASE_OR_TAMPERED"
  | "INVALID_METADATA"
  | "INVALID_INPUT"
  | "CRYPTO_UNAVAILABLE";

export class JournalCryptoError extends Error {
  readonly code: JournalCryptoErrorCode;
  constructor(code: JournalCryptoErrorCode, message: string) {
    super(message);
    this.name = "JournalCryptoError";
    this.code = code;
  }
}

export interface CryptoMetadata {
  salt: string; // base64, 16 bytes
  iv: string; // base64, 12 bytes
  iterations: number;
}

/** Plaintext document fields that go inside the envelope. */
export interface PrivatePlaintext {
  title: string;
  bodyJson: string;
  bodyText: string;
  /** Original metadata minus private/crypto (tags, folder, bpm, ...). */
  metadata: DocumentMetadata;
}

/** Fields to persist for a private document (any docType). */
export interface PrivateStoredFields {
  title: typeof PRIVATE_TITLE;
  /** base64 AES-GCM ciphertext of the JSON envelope. */
  bodyJson: string;
  /** Always "" — nothing searchable or countable leaks. */
  bodyText: "";
  metadata: { private: true; crypto: CryptoMetadata };
}

export interface EncryptOptions {
  /**
   * Bind the ciphertext to this document id via GCM additional data,
   * so a ciphertext transplanted into another document will not
   * decrypt. If supplied at encrypt time, the same id MUST be supplied
   * at decrypt time (e.g. after an import that assigns a new id,
   * decrypt first, then re-encrypt under the new id).
   */
  documentId?: string;
}

// ---------------------------------------------------------------------------
// base64 (strict, chunked so large bodies don't blow the call stack)
// ---------------------------------------------------------------------------

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string, field: string): Uint8Array {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length % 4 !== 0 ||
    !BASE64_RE.test(value)
  ) {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      `Stored ${field} is not valid base64; this private entry's data is damaged.`,
    );
  }
  let binary: string;
  try {
    binary = atob(value);
  } catch {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      `Stored ${field} is not valid base64; this private entry's data is damaged.`,
    );
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  // Reject non-canonical encodings (e.g. missing/extra padding bits).
  if (bytesToBase64(bytes) !== value) {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      `Stored ${field} is not canonical base64; this private entry's data is damaged.`,
    );
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// validation
// ---------------------------------------------------------------------------

function subtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== "function") {
    throw new JournalCryptoError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto is not available in this environment, so private entries cannot be locked or unlocked here.",
    );
  }
  return c.subtle;
}

function requirePassphrase(passphrase: string): void {
  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new JournalCryptoError(
      "INVALID_INPUT",
      "Enter a passphrase.",
    );
  }
}

/** Validate stored crypto metadata; throws INVALID_METADATA if malformed. */
export function validateCryptoMetadata(
  crypto: unknown,
): { salt: Uint8Array; iv: Uint8Array; iterations: number } {
  if (!crypto || typeof crypto !== "object") {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      "This private entry is missing its encryption metadata.",
    );
  }
  const { salt, iv, iterations } = crypto as Partial<CryptoMetadata>;
  if (
    typeof iterations !== "number" ||
    !Number.isInteger(iterations) ||
    iterations < MIN_ITERATIONS ||
    iterations > MAX_ITERATIONS
  ) {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      "This private entry's encryption parameters are out of range; its data may be damaged.",
    );
  }
  const saltBytes = base64ToBytes(salt as string, "salt");
  const ivBytes = base64ToBytes(iv as string, "iv");
  if (saltBytes.length !== SALT_BYTES || ivBytes.length !== IV_BYTES) {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      "This private entry's encryption parameters have the wrong size; its data may be damaged.",
    );
  }
  return { salt: saltBytes, iv: ivBytes, iterations };
}

/** True when metadata marks a document private with usable crypto params. */
export function isPrivateMetadata(
  metadata: DocumentMetadata | null | undefined,
): metadata is DocumentMetadata & { private: true; crypto: CryptoMetadata } {
  if (!metadata || metadata.private !== true || !metadata.crypto) return false;
  try {
    validateCryptoMetadata(metadata.crypto);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// key derivation + envelope
// ---------------------------------------------------------------------------

async function deriveKey(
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

function additionalData(documentId?: string): Uint8Array {
  return new TextEncoder().encode(
    documentId ? `${AAD_PREFIX}:${documentId}` : AAD_PREFIX,
  );
}

interface Envelope {
  v: 1;
  title: string;
  bodyJson: string;
  bodyText: string;
  metadata: DocumentMetadata;
}

/**
 * Encrypt a document's title/body/metadata into storable private fields.
 * Universal across docTypes. Fresh salt + IV on every call.
 */
export async function encryptDocument(
  plaintext: PrivatePlaintext,
  passphrase: string,
  options: EncryptOptions = {},
): Promise<PrivateStoredFields> {
  requirePassphrase(passphrase);
  if (
    typeof plaintext?.title !== "string" ||
    typeof plaintext?.bodyJson !== "string" ||
    typeof plaintext?.bodyText !== "string"
  ) {
    throw new JournalCryptoError(
      "INVALID_INPUT",
      "title, bodyJson and bodyText must be strings to lock a document.",
    );
  }
  const api = subtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);

  // Strip any pre-existing private/crypto from the inner metadata so a
  // re-lock never nests stale parameters inside the envelope.
  const { private: _p, crypto: _c, ...innerMetadata } =
    plaintext.metadata ?? {};
  const envelope: Envelope = {
    v: 1,
    title: plaintext.title,
    bodyJson: plaintext.bodyJson,
    bodyText: plaintext.bodyText,
    metadata: innerMetadata,
  };
  const ciphertext = await api.encrypt(
    {
      name: "AES-GCM",
      iv: iv as BufferSource,
      additionalData: additionalData(options.documentId) as BufferSource,
    },
    key,
    new TextEncoder().encode(JSON.stringify(envelope)),
  );
  return {
    title: PRIVATE_TITLE,
    bodyJson: bytesToBase64(new Uint8Array(ciphertext)),
    bodyText: "",
    metadata: {
      private: true,
      crypto: {
        salt: bytesToBase64(salt),
        iv: bytesToBase64(iv),
        iterations: PBKDF2_ITERATIONS,
      },
    },
  };
}

/**
 * Decrypt stored private fields back to the plaintext envelope.
 * Throws JournalCryptoError(WRONG_PASSPHRASE_OR_TAMPERED) on a wrong
 * passphrase or any tampering; INVALID_METADATA on malformed stored
 * parameters. Never returns partial or fallback plaintext.
 */
export async function decryptDocument(
  stored: { bodyJson: string; metadata: DocumentMetadata },
  passphrase: string,
  options: EncryptOptions = {},
): Promise<PrivatePlaintext> {
  requirePassphrase(passphrase);
  if (!stored?.metadata || stored.metadata.private !== true) {
    throw new JournalCryptoError(
      "INVALID_METADATA",
      "This document is not marked private, so there is nothing to unlock.",
    );
  }
  const { salt, iv, iterations } = validateCryptoMetadata(
    stored.metadata.crypto,
  );
  const ciphertext = base64ToBytes(stored.bodyJson, "ciphertext");
  if (ciphertext.length <= 16) {
    // GCM tag alone is 16 bytes; a real envelope is always larger.
    throw new JournalCryptoError(
      "INVALID_METADATA",
      "This private entry's ciphertext is too short; its data is damaged.",
    );
  }
  const api = subtle();
  const key = await deriveKey(passphrase, salt, iterations);
  let plaintextBytes: ArrayBuffer;
  try {
    plaintextBytes = await api.decrypt(
      {
        name: "AES-GCM",
        iv: iv as BufferSource,
        additionalData: additionalData(options.documentId) as BufferSource,
      },
      key,
      ciphertext as BufferSource,
    );
  } catch {
    throw new JournalCryptoError(
      "WRONG_PASSPHRASE_OR_TAMPERED",
      "Wrong passphrase, or this entry has been altered. Nothing was unlocked.",
    );
  }
  let envelope: Envelope;
  try {
    envelope = JSON.parse(new TextDecoder().decode(plaintextBytes)) as Envelope;
  } catch {
    throw new JournalCryptoError(
      "WRONG_PASSPHRASE_OR_TAMPERED",
      "Wrong passphrase, or this entry has been altered. Nothing was unlocked.",
    );
  }
  if (
    envelope?.v !== 1 ||
    typeof envelope.title !== "string" ||
    typeof envelope.bodyJson !== "string" ||
    typeof envelope.bodyText !== "string"
  ) {
    throw new JournalCryptoError(
      "WRONG_PASSPHRASE_OR_TAMPERED",
      "Wrong passphrase, or this entry has been altered. Nothing was unlocked.",
    );
  }
  return {
    title: envelope.title,
    bodyJson: envelope.bodyJson,
    bodyText: envelope.bodyText,
    metadata:
      envelope.metadata && typeof envelope.metadata === "object"
        ? envelope.metadata
        : {},
  };
}

/**
 * Re-lock an already-private document under a new passphrase
 * (decrypt with the old one, encrypt fresh with the new one).
 */
export async function changePassphrase(
  stored: { bodyJson: string; metadata: DocumentMetadata },
  oldPassphrase: string,
  newPassphrase: string,
  options: EncryptOptions = {},
): Promise<PrivateStoredFields> {
  const plaintext = await decryptDocument(stored, oldPassphrase, options);
  return encryptDocument(plaintext, newPassphrase, options);
}

// ---------------------------------------------------------------------------
// passphrase guidance (advisory only — never blocks locking)
// ---------------------------------------------------------------------------

export interface PassphraseAssessment {
  /** 0 (very weak) .. 4 (strong). Rough heuristic, not a guarantee. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  hint: string;
}

const COMMON_WEAK = new Set([
  "password", "123456", "12345678", "123456789", "qwerty", "letmein",
  "admin", "iloveyou", "monkey", "dragon", "football", "sunshine",
  "master", "shadow", "superman", "trustno1", "versopad", "journal",
]);

export function assessPassphrase(passphrase: string): PassphraseAssessment {
  const p = passphrase ?? "";
  if (p.length === 0) {
    return { score: 0, label: "Empty", hint: "Enter a passphrase." };
  }
  if (COMMON_WEAK.has(p.toLowerCase()) || /^(.)\1+$/.test(p)) {
    return {
      score: 0,
      label: "Very weak",
      hint: "This is one of the first passphrases a guesser would try.",
    };
  }
  let variety = 0;
  if (/[a-z]/.test(p)) variety++;
  if (/[A-Z]/.test(p)) variety++;
  if (/[0-9]/.test(p)) variety++;
  if (/[^A-Za-z0-9]/.test(p)) variety++;
  // Length dominates: a long phrase of plain words beats a short
  // symbol salad, and is easier to remember.
  let score: PassphraseAssessment["score"];
  if (p.length >= 20 || (p.length >= 14 && variety >= 3)) score = 4;
  else if (p.length >= 14 || (p.length >= 10 && variety >= 3)) score = 3;
  else if (p.length >= 10 || (p.length >= 8 && variety >= 3)) score = 2;
  else if (p.length >= 6) score = 1;
  else score = 0;
  const labels = ["Very weak", "Weak", "Okay", "Strong", "Strong"];
  const hints = [
    "Too short — a copied database could be guessed open.",
    "Short passphrases can be guessed offline. A longer phrase is safer.",
    "Workable. A few more words would make it much harder to guess.",
    "Good length. Keep it somewhere only you can reach — there is no recovery.",
    "Good length. Keep it somewhere only you can reach — there is no recovery.",
  ];
  return { score, label: labels[score], hint: hints[score] };
}

/** Convenience: docType is accepted for call-site clarity; scheme is identical. */
export type { DocumentType };
