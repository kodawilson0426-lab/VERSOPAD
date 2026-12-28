/*
 * VersoPad encrypted backup bundles (stream S9, cloud sync phase 1).
 *
 * Optional, local-first backup/sync payload: the whole library (all
 * documents incl. docType/metadata, plus saved words and pronunciation
 * overrides when the caller supplies them) encrypted under a user
 * passphrase with platform WebCrypto only — no hand-rolled crypto, no
 * dependencies. The scheme reuses the S5 journal primitives/parameters
 * (src/journal/crypto.ts): PBKDF2-SHA256, 210,000 iterations, fresh
 * 16-byte salt, AES-GCM-256, fresh 12-byte IV, non-extractable key.
 *
 * Serialized form is one JSON text document (share-sheet / file /
 * Syncthing / WebDAV friendly; see backupFilename()):
 *
 *   { magic: "VERSOPAD-BACKUP", formatVersion: 1,
 *     kdf:    { name: "PBKDF2", hash: "SHA-256", iterations, salt },
 *     cipher: { name: "AES-GCM", keyLength: 256, iv },
 *     createdAt: "<ISO 8601>",
 *     ciphertext: "<base64, includes the 16-byte GCM tag>" }
 *
 * The entire header (magic, version, KDF + cipher parameters, salt, IV,
 * createdAt) is bound as AES-GCM additional data, so editing any header
 * field fails authentication exactly like editing the ciphertext.
 * createdAt is the only plaintext metadata; document titles, counts,
 * docTypes and timestamps are all inside the ciphertext.
 *
 * Private documents: pass them exactly as stored (title "Private
 * entry", bodyText "", ciphertext bodyJson, metadata.private/crypto).
 * They stay ciphertext-inside-ciphertext and keep their id AAD binding.
 * A document flagged private but carrying plaintext-shaped fields is
 * REFUSED — this module never bundles unlocked private plaintext, even
 * though the bundle itself is encrypted; removing privacy is the
 * explicit S5 prepareRemovePrivacy() path, not a backup side effect.
 *
 * Failure model: wrong passphrase, tampered ciphertext/header, and
 * parameter downgrade (iterations below the floor, wrong salt/IV size,
 * weaker algorithm names) all surface as ONE clean error,
 * SyncBundleError code "DECRYPT_FAILED" — GCM cannot distinguish them
 * and the API does not pretend to. There is never partial plaintext.
 * Structurally-not-a-bundle input (not JSON, wrong magic, a future
 * formatVersion) is "INVALID_BUNDLE" / "UNSUPPORTED_VERSION" so the UI
 * can say "that is not a VersoPad backup" / "update VersoPad" instead
 * of asking for the passphrase again.
 *
 * Import never overwrites: decryptBundle() only returns the library;
 * planImport() classifies each incoming document against the local
 * library (new / changed / conflict / unchanged by id + updatedAt +
 * SHA-256 content hash) and the coordinator/user decides. Nothing in
 * this module touches storage, the bridge, or the network.
 */

import type { DocumentMetadata, DocumentType, PronunciationOverrides, VersoDocument } from "../contract";
import { PBKDF2_ITERATIONS, bytesToBase64 } from "../journal/crypto";

export const BUNDLE_MAGIC = "VERSOPAD-BACKUP";
export const BUNDLE_FORMAT_VERSION = 1;
export const BUNDLE_EXTENSION = ".versopad-backup";
export const BUNDLE_MIME_TYPE = "application/vnd.versopad.backup+json";

/** KDF floor enforced on decrypt (downgrade guard) and used on encrypt. */
export const BUNDLE_PBKDF2_ITERATIONS = PBKDF2_ITERATIONS; // 210,000
const MAX_ITERATIONS = 2_000_000; // decrypt-side DoS guard, mirrors S5
const SALT_BYTES = 16;
const IV_BYTES = 12;

// Bounds mirrored from the bridge caps (src/native/bridge.ts) so a
// bundle can never carry a document the store itself would refuse.
const MAX_DOCUMENTS = 10_000;
const MAX_ID_LENGTH = 256;
const MAX_TITLE_LENGTH = 500;
const MAX_BODY_JSON_LENGTH = 16_000_000;
const MAX_BODY_TEXT_LENGTH = 2_000_000;
const MAX_METADATA_JSON_LENGTH = 16_384;
const MAX_SAVED_WORDS = 10_000;
const MAX_OVERRIDES = 10_000;
const MAX_WORD_LENGTH = 256;
/** Serialized bundle cap: generous for a text library, stops absurd files. */
export const MAX_BUNDLE_TEXT_LENGTH = 128 * 1024 * 1024;

const DOCUMENT_TYPES: readonly DocumentType[] = [
  "song", "novel", "poem", "screenplay", "journal", "general",
];

export type SyncBundleErrorCode =
  | "DECRYPT_FAILED"
  | "INVALID_BUNDLE"
  | "UNSUPPORTED_VERSION"
  | "INVALID_INPUT"
  | "CRYPTO_UNAVAILABLE";

const DECRYPT_FAILED_MESSAGE =
  "Wrong passphrase, or this backup has been altered. Nothing was imported.";

export class SyncBundleError extends Error {
  readonly code: SyncBundleErrorCode;
  /** Document ids involved, when relevant (e.g. refused private docs). */
  readonly documentIds: string[];
  constructor(code: SyncBundleErrorCode, message: string, documentIds: string[] = []) {
    super(message);
    this.name = "SyncBundleError";
    this.code = code;
    this.documentIds = documentIds;
  }
}

/**
 * A document as stored. VersoDocumentV3 from the bridge fits; metadata
 * may carry the bridge's bounded extension keys, preserved as-is.
 */
export interface BundleDocument extends Omit<VersoDocument, "metadata"> {
  metadata: DocumentMetadata & Record<string, unknown>;
}

/** The full-library payload that goes inside the ciphertext. */
export interface LibraryBundle {
  documents: BundleDocument[];
  savedWords?: string[];
  overrides?: PronunciationOverrides;
}

/** Decrypted bundle: the library plus authenticated bundle metadata. */
export interface DecryptedBundle extends LibraryBundle {
  formatVersion: number;
  /** ISO 8601 creation time from the (AAD-authenticated) header. */
  createdAt: string;
  /** Device label the exporter chose to include, if any. */
  deviceId?: string;
}

export interface EncryptBundleOptions {
  /** Stable per-device id/label recorded inside the ciphertext. */
  deviceId?: string;
  /** Creation time override (tests); defaults to now. */
  createdAt?: Date;
}

/** Unauthenticated header view for UI ("backup from …"); see inspectBundle. */
export interface BundleHeaderInfo {
  formatVersion: number;
  createdAt: string;
  iterations: number;
}

// ---------------------------------------------------------------------------
// WebCrypto plumbing (platform only)
// ---------------------------------------------------------------------------

function subtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== "function") {
    throw new SyncBundleError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto is not available in this environment, so encrypted backups cannot be made or opened here.",
    );
  }
  return c.subtle;
}

function requirePassphrase(passphrase: string): void {
  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new SyncBundleError("INVALID_INPUT", "Enter a passphrase.");
  }
}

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
    false, // non-extractable
    ["encrypt", "decrypt"],
  );
}

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/** Strict canonical base64 decode; null instead of throwing (caller maps). */
function decodeBase64Strict(value: unknown): Uint8Array | null {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length % 4 !== 0 ||
    !BASE64_RE.test(value)
  ) {
    return null;
  }
  let binary: string;
  try {
    binary = atob(value);
  } catch {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytesToBase64(bytes) !== value) return null; // non-canonical padding bits
  return bytes;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// Library validation (shared by encrypt input and decrypted payload)
// ---------------------------------------------------------------------------

function invalidInput(message: string, documentIds: string[] = []): SyncBundleError {
  return new SyncBundleError("INVALID_INPUT", message, documentIds);
}

/**
 * Validate + deep-copy a library. `source` phrases errors for the
 * caller ("backup" payload problems after a successful decrypt mean
 * the file was crafted, so they still map to DECRYPT_FAILED there —
 * see decryptBundle; this helper throws INVALID_INPUT and the decrypt
 * path translates).
 */
function validateLibrary(library: LibraryBundle): LibraryBundle {
  if (!isRecord(library) || !Array.isArray(library.documents)) {
    throw invalidInput("A backup needs a documents list.");
  }
  if (library.documents.length > MAX_DOCUMENTS) {
    throw invalidInput(`A backup can contain at most ${MAX_DOCUMENTS} documents.`);
  }
  const seen = new Set<string>();
  const plaintextPrivate: string[] = [];
  const documents = library.documents.map((doc, index) => {
    const where = `Document ${index + 1}`;
    if (!isRecord(doc)) throw invalidInput(`${where} is malformed (not an object).`);
    const { id, title, bodyJson, bodyText, createdAt, updatedAt } = doc;
    if (typeof id !== "string" || id.length === 0 || id.length > MAX_ID_LENGTH) {
      throw invalidInput(`${where} is malformed (bad id).`);
    }
    if (seen.has(id)) throw invalidInput(`Duplicate document id "${id}" in backup.`, [id]);
    seen.add(id);
    if (typeof title !== "string" || title.length > MAX_TITLE_LENGTH) {
      throw invalidInput(`${where} ("${id}") is malformed (bad title).`, [id]);
    }
    if (typeof bodyJson !== "string" || bodyJson.length > MAX_BODY_JSON_LENGTH) {
      throw invalidInput(`${where} ("${id}") is malformed (bad body).`, [id]);
    }
    if (typeof bodyText !== "string" || bodyText.length > MAX_BODY_TEXT_LENGTH) {
      throw invalidInput(`${where} ("${id}") is malformed (bad bodyText).`, [id]);
    }
    for (const [field, value] of [["createdAt", createdAt], ["updatedAt", updatedAt]] as const) {
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        throw invalidInput(`${where} ("${id}") is malformed (bad ${field}).`, [id]);
      }
    }
    const docType = doc.docType === undefined ? "song" : doc.docType;
    if (typeof docType !== "string" || !(DOCUMENT_TYPES as readonly string[]).includes(docType)) {
      throw invalidInput(`${where} ("${id}") has an unknown docType.`, [id]);
    }
    const metadata = doc.metadata === undefined ? {} : doc.metadata;
    if (!isRecord(metadata)) {
      throw invalidInput(`${where} ("${id}") is malformed (bad metadata).`, [id]);
    }
    let metadataJson: string;
    try {
      metadataJson = JSON.stringify(metadata);
    } catch {
      throw invalidInput(`${where} ("${id}") has unserializable metadata.`, [id]);
    }
    if (metadataJson.length > MAX_METADATA_JSON_LENGTH) {
      throw invalidInput(`${where} ("${id}") metadata is too large.`, [id]);
    }
    // Private docs travel only as stored ciphertext. A private flag
    // with a real title or readable bodyText means unlocked plaintext
    // was handed to us — refuse rather than bundle it.
    if (metadata.private === true && (title !== "Private entry" || bodyText !== "")) {
      plaintextPrivate.push(id);
    }
    return {
      schemaVersion: 1 as const,
      id,
      title,
      bodyJson,
      bodyText,
      createdAt: createdAt as number,
      updatedAt: updatedAt as number,
      docType: docType as DocumentType,
      metadata: JSON.parse(metadataJson) as BundleDocument["metadata"],
    };
  });
  if (plaintextPrivate.length > 0) {
    throw invalidInput(
      "Private entries can only be backed up as stored ciphertext, never as unlocked plaintext. Lock them (or explicitly remove privacy) and try again. Nothing was exported.",
      plaintextPrivate,
    );
  }

  const out: LibraryBundle = { documents };
  if (library.savedWords !== undefined) {
    if (
      !Array.isArray(library.savedWords) ||
      library.savedWords.length > MAX_SAVED_WORDS ||
      library.savedWords.some(
        (w) => typeof w !== "string" || w.length === 0 || w.length > MAX_WORD_LENGTH,
      )
    ) {
      throw invalidInput("savedWords must be a list of short word strings.");
    }
    out.savedWords = [...new Set(library.savedWords)];
  }
  if (library.overrides !== undefined) {
    if (!isRecord(library.overrides)) {
      throw invalidInput("overrides must be an object of word to phonemes.");
    }
    const entries = Object.entries(library.overrides);
    if (
      entries.length > MAX_OVERRIDES ||
      entries.some(
        ([word, phonemes]) =>
          word.length === 0 ||
          word.length > MAX_WORD_LENGTH ||
          typeof phonemes !== "string" ||
          phonemes.length === 0 ||
          phonemes.length > 512,
      )
    ) {
      throw invalidInput("overrides must map short words to phoneme strings.");
    }
    out.overrides = Object.fromEntries(entries) as PronunciationOverrides;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

interface BundleEnvelope {
  magic: typeof BUNDLE_MAGIC;
  formatVersion: number;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; keyLength: 256; iv: string };
  createdAt: string;
  ciphertext: string;
}

/**
 * Canonical AAD over every header field. Any header edit — including
 * swapping in a weaker KDF description — fails GCM authentication.
 */
function headerAad(env: Omit<BundleEnvelope, "ciphertext">): Uint8Array {
  return new TextEncoder().encode(
    [
      "versopad-backup-v1",
      `magic=${env.magic}`,
      `formatVersion=${env.formatVersion}`,
      `kdf=${env.kdf.name}-${env.kdf.hash}`,
      `iterations=${env.kdf.iterations}`,
      `salt=${env.kdf.salt}`,
      `cipher=${env.cipher.name}-${env.cipher.keyLength}`,
      `iv=${env.cipher.iv}`,
      `createdAt=${env.createdAt}`,
    ].join("\n"),
  );
}

interface BundlePlaintext {
  app: "VersoPad";
  kind: "encrypted-backup";
  bundleVersion: 1;
  exportedAt: string;
  deviceId?: string;
  documents: BundleDocument[];
  savedWords?: string[];
  overrides?: PronunciationOverrides;
}

/**
 * Encrypt a full library into serialized bundle text. Fresh salt and
 * IV on every call (re-encrypting the same library never repeats a
 * ciphertext). Hand the text to shareText/shareFile, a synced folder,
 * or the WebDAV adapter — it contains no readable titles or content.
 */
export async function encryptBundle(
  library: LibraryBundle,
  passphrase: string,
  options: EncryptBundleOptions = {},
): Promise<string> {
  requirePassphrase(passphrase);
  const valid = validateLibrary(library);
  if (
    options.deviceId !== undefined &&
    (typeof options.deviceId !== "string" || options.deviceId.length > 128)
  ) {
    throw invalidInput("deviceId must be a short string.");
  }
  const createdAt = (options.createdAt ?? new Date()).toISOString();
  const plaintext: BundlePlaintext = {
    app: "VersoPad",
    kind: "encrypted-backup",
    bundleVersion: 1,
    exportedAt: createdAt,
    ...(options.deviceId ? { deviceId: options.deviceId } : {}),
    documents: valid.documents,
    ...(valid.savedWords ? { savedWords: valid.savedWords } : {}),
    ...(valid.overrides ? { overrides: valid.overrides } : {}),
  };
  const api = subtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const header: Omit<BundleEnvelope, "ciphertext"> = {
    magic: BUNDLE_MAGIC,
    formatVersion: BUNDLE_FORMAT_VERSION,
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: BUNDLE_PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
    },
    cipher: { name: "AES-GCM", keyLength: 256, iv: bytesToBase64(iv) },
    createdAt,
  };
  const key = await deriveKey(passphrase, salt, BUNDLE_PBKDF2_ITERATIONS);
  const ciphertext = await api.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource, additionalData: headerAad(header) as BufferSource },
    key,
    new TextEncoder().encode(JSON.stringify(plaintext)),
  );
  const envelope: BundleEnvelope = {
    ...header,
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  };
  return JSON.stringify(envelope, null, 2) + "\n";
}

/**
 * Parse + structurally validate an envelope. Wrong magic / not JSON /
 * future version get their own codes; anything that could be tampering
 * or a parameter downgrade collapses into DECRYPT_FAILED.
 */
function parseEnvelope(text: string): {
  envelope: BundleEnvelope;
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertext: Uint8Array;
} {
  if (typeof text !== "string" || text.trim() === "") {
    throw new SyncBundleError("INVALID_BUNDLE", "That file is empty, so it is not a VersoPad backup.");
  }
  if (text.length > MAX_BUNDLE_TEXT_LENGTH) {
    throw new SyncBundleError("INVALID_BUNDLE", "That file is too large to be a VersoPad backup.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new SyncBundleError(
      "INVALID_BUNDLE",
      "That file is not a VersoPad encrypted backup (it is not bundle JSON).",
    );
  }
  if (!isRecord(parsed) || parsed.magic !== BUNDLE_MAGIC) {
    throw new SyncBundleError(
      "INVALID_BUNDLE",
      "That file is not a VersoPad encrypted backup.",
    );
  }
  if (typeof parsed.formatVersion !== "number" || !Number.isInteger(parsed.formatVersion)) {
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  if (parsed.formatVersion > BUNDLE_FORMAT_VERSION) {
    throw new SyncBundleError(
      "UNSUPPORTED_VERSION",
      `This backup uses format version ${parsed.formatVersion}, which this version of VersoPad cannot read. Update VersoPad and try again. Nothing was imported.`,
    );
  }
  if (parsed.formatVersion < 1) {
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  const kdf = isRecord(parsed.kdf) ? parsed.kdf : {};
  const cipher = isRecord(parsed.cipher) ? parsed.cipher : {};
  const iterations = kdf.iterations;
  const salt = decodeBase64Strict(kdf.salt);
  const iv = decodeBase64Strict(cipher.iv);
  const ciphertext = decodeBase64Strict(parsed.ciphertext);
  // Downgrade / tamper guard: exact algorithm names, iteration floor
  // (and DoS ceiling), exact salt/IV sizes. All failures are the same
  // clean error as a wrong passphrase.
  if (
    kdf.name !== "PBKDF2" ||
    kdf.hash !== "SHA-256" ||
    cipher.name !== "AES-GCM" ||
    cipher.keyLength !== 256 ||
    typeof iterations !== "number" ||
    !Number.isInteger(iterations) ||
    iterations < BUNDLE_PBKDF2_ITERATIONS ||
    iterations > MAX_ITERATIONS ||
    salt === null || salt.length !== SALT_BYTES ||
    iv === null || iv.length !== IV_BYTES ||
    ciphertext === null || ciphertext.length <= 16 ||
    typeof parsed.createdAt !== "string" ||
    Number.isNaN(Date.parse(parsed.createdAt))
  ) {
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  const envelope: BundleEnvelope = {
    magic: BUNDLE_MAGIC,
    formatVersion: parsed.formatVersion,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt: kdf.salt as string },
    cipher: { name: "AES-GCM", keyLength: 256, iv: cipher.iv as string },
    createdAt: parsed.createdAt,
    ciphertext: parsed.ciphertext as string,
  };
  return { envelope, salt, iv, ciphertext };
}

/**
 * Read the (unauthenticated) header for UI display before asking for a
 * passphrase. createdAt/iterations here are claims, not proof — they
 * become trustworthy only after decryptBundle() succeeds (AAD).
 */
export function inspectBundle(text: string): BundleHeaderInfo {
  const { envelope } = parseEnvelope(text);
  return {
    formatVersion: envelope.formatVersion,
    createdAt: envelope.createdAt,
    iterations: envelope.kdf.iterations,
  };
}

/** True when text parses as a VersoPad bundle envelope (no decrypt). */
export function isBundleText(text: string): boolean {
  try {
    parseEnvelope(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Decrypt bundle text back to the library. Throws the single
 * DECRYPT_FAILED error for a wrong passphrase or any tampering /
 * downgrade; never returns partial plaintext. The returned documents
 * keep their original ids — run planImport() against the local
 * library and let the user/coordinator merge; never blindly save all.
 */
export async function decryptBundle(
  text: string,
  passphrase: string,
): Promise<DecryptedBundle> {
  requirePassphrase(passphrase);
  const { envelope, salt, iv, ciphertext } = parseEnvelope(text);
  const api = subtle();
  const key = await deriveKey(passphrase, salt, envelope.kdf.iterations);
  let plaintextBytes: ArrayBuffer;
  try {
    plaintextBytes = await api.decrypt(
      {
        name: "AES-GCM",
        iv: iv as BufferSource,
        additionalData: headerAad(envelope) as BufferSource,
      },
      key,
      ciphertext as BufferSource,
    );
  } catch {
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(plaintextBytes));
  } catch {
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  if (
    !isRecord(payload) ||
    payload.app !== "VersoPad" ||
    payload.kind !== "encrypted-backup" ||
    payload.bundleVersion !== 1
  ) {
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  let library: LibraryBundle;
  try {
    library = validateLibrary(payload as unknown as LibraryBundle);
  } catch {
    // Authenticated bytes with an invalid library shape = crafted file.
    throw new SyncBundleError("DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE);
  }
  return {
    ...library,
    formatVersion: envelope.formatVersion,
    createdAt: envelope.createdAt,
    ...(typeof payload.deviceId === "string" ? { deviceId: payload.deviceId } : {}),
  };
}

// ---------------------------------------------------------------------------
// Filename helper
// ---------------------------------------------------------------------------

/**
 * Versioned, sortable backup filename, e.g.
 * "versopad-backup-2026-12-28-1535.versopad-backup" (local time).
 * Versioned names matter with Syncthing/folder sync: deletes and
 * overwrites propagate, so keep several dated bundles, not one file.
 * An optional device label is sanitized into the name.
 */
export function backupFilename(date: Date = new Date(), deviceLabel?: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}`;
  const label = (deviceLabel ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return `versopad-backup-${stamp}${label ? `-${label}` : ""}${BUNDLE_EXTENSION}`;
}

// ---------------------------------------------------------------------------
// Import planning (never silently overwrite)
// ---------------------------------------------------------------------------

/** Canonical JSON (sorted keys) so hashing ignores key order. */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

/**
 * SHA-256 content hash of a document's identity-bearing fields
 * (everything except schemaVersion). Two documents with the same hash
 * are interchangeable; any title/body/metadata/timestamp difference
 * changes it.
 */
export async function hashDocument(doc: BundleDocument): Promise<string> {
  const canonical = canonicalJson({
    id: doc.id,
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    docType: doc.docType ?? "song",
    metadata: doc.metadata ?? {},
  });
  const digest = await subtle().digest("SHA-256", new TextEncoder().encode(canonical));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type ImportClassification = "new" | "changed" | "conflict" | "unchanged";

export interface ImportPlanEntry {
  id: string;
  classification: ImportClassification;
  /** The incoming document (for new/changed/conflict application). */
  incoming: BundleDocument;
  incomingHash: string;
  /** Present when the id already exists locally. */
  localUpdatedAt?: number;
  localHash?: string;
  /**
   * Safe default for the coordinator: create new docs, replace only
   * strictly-newer incoming docs, keep local on conflict/unchanged.
   * "replace" still deserves a user-visible summary before applying.
   */
  recommendedAction: "create" | "replace" | "keep-local" | "none";
  /** True for conflicts: a human must pick a side (or keep both). */
  requiresUserChoice: boolean;
  reason: string;
}

export interface ImportPlan {
  entries: ImportPlanEntry[];
  counts: Record<ImportClassification, number>;
  /** Local ids absent from the bundle. Never auto-delete these. */
  localOnlyIds: string[];
  /** Saved words in the bundle that are not saved locally. */
  newSavedWords: string[];
  /** Override words only in the bundle (safe to add). */
  newOverrides: PronunciationOverrides;
  /** Words whose local and bundle pronunciations differ (user picks). */
  overrideConflicts: { word: string; local: string; incoming: string }[];
}

/**
 * Classify a decrypted bundle against the local library.
 *
 * - new:       id unknown locally → create.
 * - unchanged: same content hash → nothing to do.
 * - changed:   different content, incoming updatedAt strictly newer →
 *              replace candidate (still show the user a summary).
 * - conflict:  different content but incoming is older than, or the
 *              same age as, local → keep local by default; a human
 *              chooses. Equal timestamps with different content means
 *              both sides edited (or clocks disagree) — never guess.
 *
 * Without a common ancestor this cannot prove "only one side changed";
 * the updatedAt rule is the conservative approximation and conflicts
 * are exactly the cases it cannot settle.
 */
export async function planImport(
  incoming: LibraryBundle,
  local: LibraryBundle,
): Promise<ImportPlan> {
  const validIncoming = validateLibrary(incoming);
  const validLocal = validateLibrary(local);
  const localById = new Map(validLocal.documents.map((d) => [d.id, d]));
  const entries: ImportPlanEntry[] = [];
  const counts: Record<ImportClassification, number> = {
    new: 0, changed: 0, conflict: 0, unchanged: 0,
  };
  for (const doc of validIncoming.documents) {
    const incomingHash = await hashDocument(doc);
    const localDoc = localById.get(doc.id);
    let entry: ImportPlanEntry;
    if (!localDoc) {
      entry = {
        id: doc.id, classification: "new", incoming: doc, incomingHash,
        recommendedAction: "create", requiresUserChoice: false,
        reason: "Not in the local library yet.",
      };
    } else {
      const localHash = await hashDocument(localDoc);
      const base = {
        id: doc.id, incoming: doc, incomingHash,
        localUpdatedAt: localDoc.updatedAt, localHash,
      };
      if (localHash === incomingHash) {
        entry = {
          ...base, classification: "unchanged",
          recommendedAction: "none", requiresUserChoice: false,
          reason: "Identical content already on this device.",
        };
      } else if (doc.updatedAt > localDoc.updatedAt) {
        entry = {
          ...base, classification: "changed",
          recommendedAction: "replace", requiresUserChoice: false,
          reason: "Backup copy is newer than the local copy.",
        };
      } else {
        entry = {
          ...base, classification: "conflict",
          recommendedAction: "keep-local", requiresUserChoice: true,
          reason:
            doc.updatedAt === localDoc.updatedAt
              ? "Same edit time but different content — both sides may have changed."
              : "Local copy is newer but content differs — importing would lose local edits.",
        };
      }
    }
    counts[entry.classification]++;
    entries.push(entry);
  }
  const incomingIds = new Set(validIncoming.documents.map((d) => d.id));
  const localSaved = new Set(validLocal.savedWords ?? []);
  const newSavedWords = (validIncoming.savedWords ?? []).filter((w) => !localSaved.has(w));
  const newOverrides: PronunciationOverrides = {};
  const overrideConflicts: ImportPlan["overrideConflicts"] = [];
  for (const [word, phonemes] of Object.entries(validIncoming.overrides ?? {})) {
    const localPhonemes = validLocal.overrides?.[word];
    if (localPhonemes === undefined) newOverrides[word] = phonemes;
    else if (localPhonemes !== phonemes) {
      overrideConflicts.push({ word, local: localPhonemes, incoming: phonemes });
    }
  }
  return {
    entries,
    counts,
    localOnlyIds: validLocal.documents.filter((d) => !incomingIds.has(d.id)).map((d) => d.id),
    newSavedWords,
    newOverrides,
    overrideConflicts,
  };
}
