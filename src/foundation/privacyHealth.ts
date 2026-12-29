// VersoPad wave22 lane8 — privacy health (foundation).
//
// Descriptive audit layer only. It answers, in writer-facing terms
// and with no UI, storage, timers, network, bridge, or crypto calls:
//
//   - "Are my private entries actually stored the private way?"
//     describePrivacyDocument / describePrivacyHealth check the
//     stored shape journal/crypto.ts promises: a private document
//     carries usable crypto parameters (salt / IV / iteration count
//     in the accepted range), the redacted "Private entry" title, an
//     empty searchable body, no word count, and no metadata (tags,
//     folder, tempo, …) sitting outside the encrypted envelope.
//     Anything readable where ciphertext should be is flagged —
//     without ever returning the readable thing itself.
//   - "What is unlocked right now, and for how long?"
//     Unlock records are read against their auto-lock deadline: an
//     entry still listed unlocked after its deadline, or unlocked
//     with auto-lock switched off, is exposure a panel can state
//     plainly. This module never locks anything itself.
//   - "Do the pieces around the documents match?"
//     Attachments (voice takes / beats) on a private document must
//     be encrypted; sync destinations must carry the encrypted
//     bundle over HTTPS (localhost excepted) with sign-in details in
//     keystore-backed storage, not plain text; and declared app
//     posture (analytics / ads / tracking / Android Auto Backup /
//     microphone) is reported as declared, never assumed.
//
// This complements, and does not repeat, its neighbours:
// journal/crypto.ts and journal/session.ts own encryption and the
// unlock lifecycle, audio/takeCrypto.ts owns encrypted takes,
// sync/* owns bundle transport, searchHealth.ts owns whether locked
// private entries leak into the search index, exportHealth.ts owns
// what has left the app, and backupHealth.ts owns backup freshness
// and coverage. None of them audits the stored privacy shape of the
// library as a whole; that is the gap this module fills.
//
// Inputs are structural metadata a coordinator already has:
// VersoDocument / DocumentSummary shapes fit as-is, plus unlock
// records a session can report (id + stamps, never plaintext), take
// records reduced to their encryption flag, sync destination
// descriptors, and passphrase-strength scores. A passphrase itself
// is never an input: if one is handed in by mistake it is dropped
// unread, exactly like titles, bodies, take names, and sync URLs.
//
// Privacy rules, applied throughout:
//   - Private document ids and titles are never returned, listed,
//     or embedded in detail text. Private documents contribute to
//     aggregate counts — including their issue counts, so a damaged
//     private record is not invisible — but are never listed.
//   - Body text, ciphertext, salt/IV values, metadata values, take
//     names, sync URLs/hosts, and credentials are never retained or
//     returned. Only shapes are judged: present/absent, readable
//     base64 or not, byte lengths, key names of known schema fields.
//   - Duplicate salt/IV detection compares values internally only;
//     nothing derived from them is echoed back.
//
// Honesty rules:
//   - Unknown is not safe, and absent is not checked. A summary
//     record with no body fields cannot prove its searchable body
//     is empty, so that check is counted as not-run rather than
//     passed. Likewise an omitted unlock/attachment/destination
//     list means exposure is unknown, while an empty list means
//     known-none — the two are never conflated.
//   - A shape check is not a decryption. "Stored as ciphertext"
//     here means the record has the shape encryption produces; only
//     unlocking proves the passphrase opens it, and this module
//     does not try.
//   - Plain (non-private) documents are a legitimate choice, not a
//     finding. They are counted, never flagged for being plain, and
//     no suggestion ever pushes the writer to make work private.
//   - Declared posture is reported as declared. Analytics switched
//     on is stated as a fact against VersoPad's local-first promise,
//     not as an accusation about the writer.
//
// Descriptive means descriptive: no score, no grade, no
// "at risk / failed" framing. The one suggestion line is factual
// ("locking the 2 entries past their auto-lock time would end that
// exposure") and is null when there is nothing useful to suggest.
//
// All normalization is defensive and total: corrupt records degrade
// field-by-field and never throw. The caller owns the clock — pass
// `now` in options for deterministic results; it only falls back to
// the real clock when omitted or invalid.

import {
  BACKUP_CLOCK_SKEW_TOLERANCE_MS,
  formatBackupAge,
  formatBackupAgeShort,
  formatBackupDuration,
  parseBackupTime,
  type BackupTimeInput,
} from "./backupHealth";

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

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function share(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 1000;
}

const MINUTE_MS = 60_000;

/** Clock-skew allowance, shared with backupHealth: a stamp slightly
 *  ahead of `now` (another device's clock) still reads as current;
 *  beyond this it is flagged as future-dated. */
export const PRIVACY_CLOCK_SKEW_TOLERANCE_MS = BACKUP_CLOCK_SKEW_TOLERANCE_MS;

export const PRIVACY_HEALTH_DISCLAIMER =
  "This view checks the stored shape of private entries and what " +
  "is unlocked, as recorded. It does not decrypt anything, and a " +
  "record in the right shape still needs its passphrase to open. " +
  "Plain documents are counted, not judged.";

/* ------------------------------------------------------------------ */
/* The stored private shape (mirrors journal/crypto.ts)                */
/* ------------------------------------------------------------------ */

/** Redacted title every stored private document carries. */
export const PRIVACY_PRIVATE_TITLE = "Private entry";
/** PBKDF2 iteration floor the decrypt path accepts (downgrade guard). */
export const PRIVACY_MIN_PBKDF2_ITERATIONS = 210_000;
/** PBKDF2 iteration ceiling the decrypt path accepts (DoS guard). */
export const PRIVACY_MAX_PBKDF2_ITERATIONS = 2_000_000;
export const PRIVACY_SALT_BYTES = 16;
export const PRIVACY_IV_BYTES = 12;
/** AES-GCM authentication tag length: ciphertext shorter than this
 *  cannot be an encrypted envelope at all. */
export const PRIVACY_GCM_TAG_BYTES = 16;

/* ------------------------------------------------------------------ */
/* Time / age formatting                                               */
/* ------------------------------------------------------------------ */

/** A time as the app already stores it: epoch ms, an ISO 8601
 *  string, an HTTP date string, or a Date. */
export type PrivacyTimeInput = BackupTimeInput;

/** Parse a privacy-record time to epoch ms, or null when it cannot
 *  be read honestly (epoch 0, bare numeric strings, and non-dates
 *  are rejected rather than guessed). */
export function parsePrivacyTime(value: PrivacyTimeInput): number | null {
  return parseBackupTime(value);
}

function resolveNow(now: PrivacyTimeInput): number {
  return parsePrivacyTime(now) ?? Date.now();
}

/** Writer-facing age: "just now", "3 hours ago", "in 2 hours" for a
 *  future stamp, "never" when unknown. */
export function formatPrivacyAge(ageMs: number | null | undefined): string {
  return formatBackupAge(ageMs);
}

/** Compact age for chips: "just now", "3h ago", "2d ago", "never". */
export function formatPrivacyAgeShort(ageMs: number | null | undefined): string {
  return formatBackupAgeShort(ageMs);
}

/** Plain duration: "5 minutes", "3 hours", "2 weeks". Invalid or
 *  negative is "unknown duration" rather than a guessed figure. */
export function formatPrivacyDuration(
  durationMs: number | null | undefined,
): string {
  if (
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {
    return "unknown duration";
  }
  return formatBackupDuration(durationMs);
}

/* ------------------------------------------------------------------ */
/* Base64 shape (lengths only; values never leave this module)         */
/* ------------------------------------------------------------------ */

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Decoded byte length of a canonical base64 string, or null when it
 * is not canonical base64 (wrong alphabet, bad padding, non-zero
 * trailing bits). The value itself is never returned or retained
 * beyond the caller's own record.
 */
export function privacyBase64ByteLength(value: unknown): number | null {
  if (typeof value !== "string" || value.length === 0) return null;
  if (value.length % 4 !== 0 || !BASE64_RE.test(value)) return null;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  if (padding > 0) {
    // Canonical encodings zero the unused trailing bits of the last
    // data character; anything else was not produced by an encoder.
    const lastData = value[value.length - padding - 1] as string;
    const bits = BASE64_ALPHABET.indexOf(lastData);
    const unusedMask = padding === 2 ? 0b1111 : 0b11;
    if (bits < 0 || (bits & unusedMask) !== 0) return null;
  }
  return (value.length / 4) * 3 - padding;
}

/* ------------------------------------------------------------------ */
/* Thresholds                                                          */
/* ------------------------------------------------------------------ */

export interface PrivacyHealthOptions {
  /** Caller-owned clock (epoch ms / ISO / Date). Defaults to now. */
  now?: PrivacyTimeInput;
  /** An entry unlocked continuously longer than this is noted
   *  (default 30 minutes). Descriptive only: a long working stretch
   *  with activity can be entirely legitimate. */
  longUnlockedMs?: number;
  /** An unlocked entry with no recorded activity for longer than
   *  this is noted as idle-unlocked (default 15 minutes; the
   *  session auto-lock default is 5, so past this the deadline
   *  should normally already have locked it). */
  idleUnlockedMs?: number;
  /** Cap on individually listed issues (default 8, 0–50). Counts
   *  are always complete; only the list is capped, and private
   *  documents are never listed at any cap. */
  maxListedIssues?: number;
}

export interface PrivacyHealthThresholds {
  longUnlockedMs: number;
  idleUnlockedMs: number;
}

export const DEFAULT_PRIVACY_LONG_UNLOCKED_MS = 30 * MINUTE_MS;
export const DEFAULT_PRIVACY_IDLE_UNLOCKED_MS = 15 * MINUTE_MS;

/**
 * Resolve thresholds defensively: an invalid value (non-finite,
 * <= 0) falls back to its default.
 */
export function resolvePrivacyHealthThresholds(
  options: PrivacyHealthOptions = {},
): PrivacyHealthThresholds {
  const pick = (value: number | undefined, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.round(value)
      : fallback;
  return {
    longUnlockedMs: pick(
      options.longUnlockedMs,
      DEFAULT_PRIVACY_LONG_UNLOCKED_MS,
    ),
    idleUnlockedMs: pick(
      options.idleUnlockedMs,
      DEFAULT_PRIVACY_IDLE_UNLOCKED_MS,
    ),
  };
}

function resolveMaxListed(options: PrivacyHealthOptions): number {
  const value = options.maxListedIssues;
  if (typeof value !== "number" || !Number.isFinite(value)) return 8;
  return Math.round(clamp(value, 0, 50));
}

/* ------------------------------------------------------------------ */
/* Issues                                                              */
/* ------------------------------------------------------------------ */

/** How much a finding matters. "attention" means readable content
 *  or credentials sit where the private design says they should
 *  not, a private record cannot be opened as stored, or exposure
 *  outlived its deadline; "note" means the records disagree in a
 *  way that can be legitimate, or a fact worth knowing. Both
 *  describe records and settings, never the writer. */
export type PrivacyIssueSeverity = "attention" | "note";

export type PrivacyIssueCode =
  | "unreadable-record"
  | "missing-id"
  | "duplicate-id"
  | "private-crypto-missing"
  | "private-crypto-malformed"
  | "private-iterations-out-of-range"
  | "private-title-not-redacted"
  | "private-plaintext-body"
  | "private-word-count-visible"
  | "private-metadata-outside-envelope"
  | "private-ciphertext-missing"
  | "private-ciphertext-malformed"
  | "crypto-metadata-on-plain-document"
  | "reused-salt"
  | "reused-salt-and-iv"
  | "unlocked-past-deadline"
  | "unlocked-without-auto-lock"
  | "unlocked-idle"
  | "unlocked-long"
  | "unlock-for-plain-document"
  | "unlock-for-unknown-document"
  | "duplicate-unlock"
  | "future-unlock-stamp"
  | "plain-attachment-on-private-document"
  | "encrypted-attachment-on-plain-document"
  | "attachment-encryption-unknown"
  | "attachment-for-unknown-document"
  | "sync-plaintext-bundle"
  | "sync-encryption-unknown"
  | "sync-insecure-transport"
  | "sync-embedded-credentials"
  | "sync-credentials-plaintext"
  | "sync-credentials-memory-only"
  | "sync-credentials-unknown"
  | "sync-enabled-not-configured"
  | "weak-passphrase-assessment"
  | "analytics-declared"
  | "ads-declared"
  | "tracking-declared"
  | "android-auto-backup-declared"
  | "microphone-always-granted";

export const PRIVACY_ISSUE_CODES: readonly PrivacyIssueCode[] = [
  "unreadable-record",
  "missing-id",
  "duplicate-id",
  "private-crypto-missing",
  "private-crypto-malformed",
  "private-iterations-out-of-range",
  "private-title-not-redacted",
  "private-plaintext-body",
  "private-word-count-visible",
  "private-metadata-outside-envelope",
  "private-ciphertext-missing",
  "private-ciphertext-malformed",
  "crypto-metadata-on-plain-document",
  "reused-salt",
  "reused-salt-and-iv",
  "unlocked-past-deadline",
  "unlocked-without-auto-lock",
  "unlocked-idle",
  "unlocked-long",
  "unlock-for-plain-document",
  "unlock-for-unknown-document",
  "duplicate-unlock",
  "future-unlock-stamp",
  "plain-attachment-on-private-document",
  "encrypted-attachment-on-plain-document",
  "attachment-encryption-unknown",
  "attachment-for-unknown-document",
  "sync-plaintext-bundle",
  "sync-encryption-unknown",
  "sync-insecure-transport",
  "sync-embedded-credentials",
  "sync-credentials-plaintext",
  "sync-credentials-memory-only",
  "sync-credentials-unknown",
  "sync-enabled-not-configured",
  "weak-passphrase-assessment",
  "analytics-declared",
  "ads-declared",
  "tracking-declared",
  "android-auto-backup-declared",
  "microphone-always-granted",
];

const ISSUE_LABEL: Record<PrivacyIssueCode, string> = {
  "unreadable-record": "Record cannot be read",
  "missing-id": "No document id",
  "duplicate-id": "Duplicate copy of another document",
  "private-crypto-missing": "Private entry with no encryption parameters",
  "private-crypto-malformed": "Encryption parameters cannot be read",
  "private-iterations-out-of-range": "Key-derivation strength out of range",
  "private-title-not-redacted": "Private title stored readable",
  "private-plaintext-body": "Private body stored readable",
  "private-word-count-visible": "Private word count visible",
  "private-metadata-outside-envelope": "Private details outside the envelope",
  "private-ciphertext-missing": "Private entry with no stored ciphertext",
  "private-ciphertext-malformed": "Stored ciphertext cannot be read as such",
  "crypto-metadata-on-plain-document": "Encryption parameters on a plain document",
  "reused-salt": "Encryption salt shared with another entry",
  "reused-salt-and-iv": "Encryption salt and IV shared with another entry",
  "unlocked-past-deadline": "Unlocked past its auto-lock time",
  "unlocked-without-auto-lock": "Unlocked with auto-lock off",
  "unlocked-idle": "Unlocked and idle",
  "unlocked-long": "Unlocked for a long stretch",
  "unlock-for-plain-document": "Unlock recorded for a plain document",
  "unlock-for-unknown-document": "Unlock recorded for an unknown document",
  "duplicate-unlock": "Duplicate unlock record",
  "future-unlock-stamp": "Unlock stamped in the future",
  "plain-attachment-on-private-document":
    "Readable attachment on a private entry",
  "encrypted-attachment-on-plain-document":
    "Encrypted attachment on a plain document",
  "attachment-encryption-unknown": "Attachment encryption not recorded",
  "attachment-for-unknown-document": "Attachment for an unknown document",
  "sync-plaintext-bundle": "Sync would send readable data",
  "sync-encryption-unknown": "Sync encryption not recorded",
  "sync-insecure-transport": "Sync over an unencrypted connection",
  "sync-embedded-credentials": "Sign-in details inside the sync address",
  "sync-credentials-plaintext": "Sync sign-in stored readable",
  "sync-credentials-memory-only": "Sync sign-in kept in memory only",
  "sync-credentials-unknown": "Sync sign-in storage not recorded",
  "sync-enabled-not-configured": "Sync on but not set up",
  "weak-passphrase-assessment": "Passphrase assessed as weak",
  "analytics-declared": "Analytics declared on",
  "ads-declared": "Ads declared on",
  "tracking-declared": "Tracking declared on",
  "android-auto-backup-declared": "Android Auto Backup declared on",
  "microphone-always-granted": "Microphone always granted",
};

export function privacyIssueLabel(code: PrivacyIssueCode): string {
  return ISSUE_LABEL[code] ?? "Privacy note";
}

export interface PrivacyIssue {
  code: PrivacyIssueCode;
  severity: PrivacyIssueSeverity;
  label: string;
  /** Plain detail with the figures involved. Never contains ids of
   *  private documents, titles, body text, ciphertext, salt/IV
   *  values, metadata values, take names, URLs, or credentials. */
  detail: string;
}

function issue(
  code: PrivacyIssueCode,
  severity: PrivacyIssueSeverity,
  detail: string,
): PrivacyIssue {
  return { code, severity, label: privacyIssueLabel(code), detail };
}

/* ------------------------------------------------------------------ */
/* Document input + normalization                                      */
/* ------------------------------------------------------------------ */

/**
 * A stored document as the app already holds it. VersoDocument and
 * DocumentSummary (contract.ts) fit as-is; every field is optional
 * because corrupt records degrade field-by-field, and a summary
 * record legitimately lacks the body fields — checks that need a
 * field the record does not carry are counted as not-run, never
 * passed by default. Title/body values are judged for shape only
 * and never retained or returned.
 */
export interface PrivacyDocumentInput {
  id?: string;
  /** Judged only against the redacted placeholder; never returned. */
  title?: string;
  /** Ciphertext for a private document; shape-checked, never returned. */
  bodyJson?: string;
  /** Searchable body; must be "" for a private document. Never returned. */
  bodyText?: string;
  wordCount?: number;
  docType?: string;
  createdAt?: PrivacyTimeInput;
  updatedAt?: PrivacyTimeInput;
  isPrivate?: boolean;
  metadata?: {
    private?: boolean;
    crypto?: { salt?: string; iv?: string; iterations?: number } | null;
    [key: string]: unknown;
  } | null;
}

export type PrivacyDocumentStanding =
  | "plain"
  | "plain-notes"
  | "private-sound"
  | "private-notes"
  | "private-needs-review"
  | "unknown";

/** Which stored-shape checks could actually run on this record. */
export interface PrivacyDocumentChecks {
  titleChecked: boolean;
  bodyTextChecked: boolean;
  ciphertextChecked: boolean;
  wordCountChecked: boolean;
  metadataChecked: boolean;
}

export interface NormalizedPrivacyDocument {
  /** Document id, or null when missing — and always null for a
   *  private document, whose id is never listed. `hasId` says
   *  whether one exists. */
  id: string | null;
  hasId: boolean;
  isPrivate: boolean;
  /** Document kind as stored ("song", "journal", …); the kind stays
   *  readable by design, even for private entries. Null when absent
   *  or not a readable word. */
  docType: string | null;
  /** Crypto parameters present and in the accepted shape. Null for
   *  a plain document (nothing to check), false when a private
   *  document's parameters are missing or malformed. */
  cryptoShapeSound: boolean | null;
  /** PBKDF2 iterations as stored, when readable. A strength figure,
   *  not a secret. */
  iterations: number | null;
  /** Decoded ciphertext length in bytes, when the body field was
   *  supplied and read as base64. Length only; never the value. */
  ciphertextBytes: number | null;
  /** Known schema fields (tags, folder, …) found outside the
   *  encrypted envelope. Names only, never values; unknown custom
   *  keys are counted in `outsideEnvelopeFieldCount` but not named,
   *  since a custom key name is itself writer-chosen text. */
  outsideEnvelopeFields: string[];
  outsideEnvelopeFieldCount: number;
  checks: PrivacyDocumentChecks;
  updatedAt: number | null;
  issues: PrivacyIssue[];
  standing: PrivacyDocumentStanding;
}

interface InternalDocument {
  record: NormalizedPrivacyDocument;
  /** Raw id for duplicate/unlock/attachment matching, private
   *  included. Internal only; never copied into a result. */
  rawId: string | null;
  /** Raw salt/IV for reuse detection. Internal only. */
  salt: string | null;
  iv: string | null;
  readable: boolean;
}

/** Metadata fields the contract knows; for a private document every
 *  one of these belongs inside the encrypted envelope. */
const KNOWN_METADATA_FIELDS: readonly string[] = [
  "bpm",
  "key",
  "timeSignature",
  "goalWords",
  "tags",
  "folder",
];

function cleanDocType(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  return /^[a-z][a-z-]{0,31}$/.test(text) ? text : null;
}

function normalizeDocumentInternal(
  input: PrivacyDocumentInput | null | undefined,
): InternalDocument {
  if (!isRecordObject(input)) {
    const record: NormalizedPrivacyDocument = {
      id: null,
      hasId: false,
      isPrivate: false,
      docType: null,
      cryptoShapeSound: null,
      iterations: null,
      ciphertextBytes: null,
      outsideEnvelopeFields: [],
      outsideEnvelopeFieldCount: 0,
      checks: {
        titleChecked: false,
        bodyTextChecked: false,
        ciphertextChecked: false,
        wordCountChecked: false,
        metadataChecked: false,
      },
      updatedAt: null,
      issues: [
        issue(
          "unreadable-record",
          "attention",
          "This entry is not a document record that can be read.",
        ),
      ],
      standing: "unknown",
    };
    return { record, rawId: null, salt: null, iv: null, readable: false };
  }

  const source = input as Record<string, unknown>;
  const issues: PrivacyIssue[] = [];
  const metadata = isRecordObject(source.metadata) ? source.metadata : null;
  // The flag alone decides privacy, exactly as journal/session.ts
  // guards it: a private document with damaged crypto metadata is
  // still private and must never be read as plain.
  const isPrivate =
    source.isPrivate === true || (metadata !== null && metadata.private === true);
  const rawId = cleanId(source.id);
  if (rawId === null) {
    issues.push(
      issue(
        "missing-id",
        "note",
        "Without an id this document cannot be told apart from a duplicate copy.",
      ),
    );
  }
  const docType = cleanDocType(source.docType);
  const updatedAt = parsePrivacyTime(source.updatedAt as PrivacyTimeInput);

  const crypto =
    metadata !== null && isRecordObject(metadata.crypto)
      ? metadata.crypto
      : null;
  const salt =
    crypto !== null && typeof crypto.salt === "string" && crypto.salt !== ""
      ? crypto.salt
      : null;
  const iv =
    crypto !== null && typeof crypto.iv === "string" && crypto.iv !== ""
      ? crypto.iv
      : null;
  const iterations =
    crypto !== null &&
    typeof crypto.iterations === "number" &&
    Number.isFinite(crypto.iterations)
      ? crypto.iterations
      : null;

  const checks: PrivacyDocumentChecks = {
    titleChecked: typeof source.title === "string",
    bodyTextChecked: typeof source.bodyText === "string",
    ciphertextChecked: typeof source.bodyJson === "string",
    wordCountChecked:
      typeof source.wordCount === "number" && Number.isFinite(source.wordCount),
    metadataChecked: metadata !== null,
  };

  let cryptoShapeSound: boolean | null = null;
  let ciphertextBytes: number | null = null;
  const outsideEnvelopeFields: string[] = [];
  let outsideEnvelopeFieldCount = 0;

  if (!isPrivate) {
    // Plain is a legitimate choice and is never itself a finding.
    // The one inconsistency worth a note: encryption parameters
    // left on a document that is not marked private — the body is
    // readable as stored, whatever those parameters once protected.
    if (crypto !== null || (metadata !== null && metadata.crypto != null)) {
      issues.push(
        issue(
          "crypto-metadata-on-plain-document",
          "note",
          "This document is not marked private but still carries encryption parameters. As stored, its body is readable; the parameters protect nothing here.",
        ),
      );
    }
  } else {
    // Crypto parameters: present, canonical base64 of the right
    // size, iterations inside the range the decrypt path accepts.
    if (crypto === null) {
      cryptoShapeSound = false;
      issues.push(
        issue(
          "private-crypto-missing",
          "attention",
          "This entry is marked private but has no encryption parameters stored, so there is no recorded way to open it.",
        ),
      );
    } else {
      const saltBytes = privacyBase64ByteLength(salt);
      const ivBytes = privacyBase64ByteLength(iv);
      const malformed: string[] = [];
      if (saltBytes !== PRIVACY_SALT_BYTES) malformed.push("salt");
      if (ivBytes !== PRIVACY_IV_BYTES) malformed.push("IV");
      if (iterations === null || !Number.isInteger(iterations)) {
        malformed.push("iteration count");
      }
      if (malformed.length > 0) {
        cryptoShapeSound = false;
        issues.push(
          issue(
            "private-crypto-malformed",
            "attention",
            `The stored encryption parameters cannot be read as written (${malformed.join(", ")}). The entry may be damaged.`,
          ),
        );
      } else if (
        (iterations as number) < PRIVACY_MIN_PBKDF2_ITERATIONS ||
        (iterations as number) > PRIVACY_MAX_PBKDF2_ITERATIONS
      ) {
        cryptoShapeSound = false;
        issues.push(
          issue(
            "private-iterations-out-of-range",
            "attention",
            `The stored key-derivation strength is ${formatCount(iterations as number)} iterations, outside the accepted ${formatCount(PRIVACY_MIN_PBKDF2_ITERATIONS)}–${formatCount(PRIVACY_MAX_PBKDF2_ITERATIONS)} range. The entry cannot be opened as stored.`,
          ),
        );
      } else {
        cryptoShapeSound = true;
      }
    }

    // Redacted title: anything else is the real title, readable.
    if (checks.titleChecked && source.title !== PRIVACY_PRIVATE_TITLE) {
      issues.push(
        issue(
          "private-title-not-redacted",
          "attention",
          `A private entry's stored title should read "${PRIVACY_PRIVATE_TITLE}"; this one stores something else, readable without the passphrase.`,
        ),
      );
    }

    // Searchable body must be empty; a non-empty one is plaintext
    // (or a fragment of it) sitting outside the envelope. Only its
    // length is ever stated.
    if (checks.bodyTextChecked && (source.bodyText as string).length > 0) {
      issues.push(
        issue(
          "private-plaintext-body",
          "attention",
          `This private entry stores ${plural((source.bodyText as string).length, "readable character", "readable characters")} outside the encrypted envelope, where search and statistics can reach them.`,
        ),
      );
    }

    if (checks.wordCountChecked && (source.wordCount as number) > 0) {
      issues.push(
        issue(
          "private-word-count-visible",
          "note",
          `A word count of ${formatCount(source.wordCount as number)} is visible for this private entry. The words stay encrypted; their number does not.`,
        ),
      );
    }

    // Metadata outside the envelope: everything except the private
    // flag and crypto parameters belongs inside the ciphertext.
    if (metadata !== null) {
      for (const key of Object.keys(metadata)) {
        if (key === "private" || key === "crypto") continue;
        if (metadata[key] === undefined) continue;
        outsideEnvelopeFieldCount += 1;
        if (KNOWN_METADATA_FIELDS.includes(key)) {
          outsideEnvelopeFields.push(key);
        }
      }
      if (outsideEnvelopeFieldCount > 0) {
        const named =
          outsideEnvelopeFields.length > 0
            ? ` (${outsideEnvelopeFields.join(", ")}${outsideEnvelopeFieldCount > outsideEnvelopeFields.length ? ", and other fields" : ""})`
            : "";
        issues.push(
          issue(
            "private-metadata-outside-envelope",
            "attention",
            `${plural(outsideEnvelopeFieldCount, "detail field sits", "detail fields sit")} outside this entry's encrypted envelope${named}, readable without the passphrase.`,
          ),
        );
      }
    }

    // Ciphertext shape: present, canonical base64, at least a GCM
    // tag long. This proves shape, not that a passphrase opens it.
    if (checks.ciphertextChecked) {
      const body = source.bodyJson as string;
      if (body === "") {
        issues.push(
          issue(
            "private-ciphertext-missing",
            "attention",
            "This private entry stores no ciphertext. Whatever it held is not in this record.",
          ),
        );
      } else {
        ciphertextBytes = privacyBase64ByteLength(body);
        if (ciphertextBytes === null || ciphertextBytes < PRIVACY_GCM_TAG_BYTES) {
          ciphertextBytes = null;
          issues.push(
            issue(
              "private-ciphertext-malformed",
              "attention",
              "The stored body does not read as encrypted data in the expected form. The entry may be damaged, or readable text may be sitting where ciphertext belongs.",
            ),
          );
        }
      }
    }
  }

  const standing: PrivacyDocumentStanding = !isPrivate
    ? issues.length > 0
      ? "plain-notes"
      : "plain"
    : issues.some((entry) => entry.severity === "attention")
      ? "private-needs-review"
      : issues.length > 0
        ? "private-notes"
        : "private-sound";

  const record: NormalizedPrivacyDocument = {
    id: isPrivate ? null : rawId,
    hasId: rawId !== null,
    isPrivate,
    docType,
    cryptoShapeSound,
    iterations: isPrivate ? iterations : null,
    ciphertextBytes,
    outsideEnvelopeFields,
    outsideEnvelopeFieldCount,
    checks,
    updatedAt,
    issues,
    standing,
  };
  return { record, rawId, salt, iv, readable: true };
}

/**
 * Normalize one stored document defensively: shape checks only,
 * titles/bodies/ciphertext/salt/IV dropped, every inconsistency
 * listed in `issues`. Never throws.
 */
export function normalizePrivacyDocument(
  input: PrivacyDocumentInput | null | undefined,
): NormalizedPrivacyDocument {
  return normalizeDocumentInternal(input).record;
}

export interface PrivacyDocumentDescription extends NormalizedPrivacyDocument {
  headline: string;
  detail: string;
  /** Factual next step, or null when there is nothing to suggest.
   *  Never suggests making a plain document private. */
  suggestion: string | null;
}

/**
 * Describe one stored document's privacy shape: plain by choice,
 * private and sound, or private with findings — with the checks
 * that could not run stated as such.
 */
export function describePrivacyDocument(
  input: PrivacyDocumentInput | null | undefined,
): PrivacyDocumentDescription {
  const record = normalizePrivacyDocument(input);
  const issueText =
    record.issues.length === 0
      ? record.isPrivate
        ? "Nothing readable sits outside the encrypted envelope in the fields supplied."
        : "Nothing about this record looks inconsistent."
      : record.issues.map((entry) => entry.detail).join(" ");

  const notRun: string[] = [];
  if (record.isPrivate) {
    if (!record.checks.titleChecked) notRun.push("title");
    if (!record.checks.bodyTextChecked) notRun.push("searchable body");
    if (!record.checks.ciphertextChecked) notRun.push("ciphertext");
    if (!record.checks.metadataChecked) notRun.push("metadata");
  }
  const notRunText =
    notRun.length > 0
      ? ` Not checked, because the record supplied does not carry them: ${notRun.join(", ")}.`
      : "";

  let headline: string;
  let suggestion: string | null = null;
  if (record.standing === "unknown") {
    headline = "This document record cannot be read";
    suggestion =
      "Keeping the unreadable entry aside would stop it from distorting the library picture.";
  } else if (!record.isPrivate) {
    headline =
      record.issues.length > 0
        ? "Plain document, with a note"
        : "Plain document";
  } else if (record.standing === "private-needs-review") {
    headline = "Private entry that needs a look";
    suggestion =
      "Re-saving this entry from an unlocked copy, or restoring it from an encrypted backup, would put its stored shape right.";
  } else if (record.standing === "private-notes") {
    headline = "Private entry, with a note";
  } else {
    headline = "Private entry, stored as ciphertext";
  }

  return {
    ...record,
    headline,
    detail: `${issueText}${notRunText}`,
    suggestion,
  };
}

/* ------------------------------------------------------------------ */
/* Unlock exposure                                                     */
/* ------------------------------------------------------------------ */

/**
 * One currently-unlocked private entry, as a session can report it:
 * which document, since when, last activity, and the auto-lock
 * deadline. Plaintext and passphrases are never inputs; if a caller
 * hands them in by mistake they are dropped unread.
 */
export interface PrivacyUnlockInput {
  documentId?: string;
  id?: string;
  unlockedAt?: PrivacyTimeInput;
  lastActivityAt?: PrivacyTimeInput;
  /** Auto-lock deadline. Explicit null = auto-lock off for this
   *  entry; absent = not recorded, so exposure length is unknown
   *  rather than assumed bounded. */
  deadlineAt?: PrivacyTimeInput;
  autoLockDeadlineAt?: PrivacyTimeInput;
  autoLockMs?: number | null;
}

export type PrivacyUnlockState =
  | "within-deadline"
  | "past-deadline"
  | "no-auto-lock"
  | "deadline-unknown"
  | "unknown";

export interface NormalizedPrivacyUnlock {
  /** Always null: an unlock record names a private document, whose
   *  id is never listed. `hasDocumentId` says whether one exists. */
  documentId: null;
  hasDocumentId: boolean;
  unlockedAt: number | null;
  lastActivityAt: number | null;
  deadlineAt: number | null;
  /** True only when the record explicitly says auto-lock is off
   *  (null deadline / null-or-zero autoLockMs). Absent is unknown. */
  autoLockOff: boolean;
  state: PrivacyUnlockState;
  unlockedForMs: number | null;
  idleForMs: number | null;
  /** Time until the deadline; negative once past it. */
  remainingMs: number | null;
  issues: PrivacyIssue[];
}

interface InternalUnlock {
  record: NormalizedPrivacyUnlock;
  rawDocumentId: string | null;
  readable: boolean;
}

function normalizeUnlockInternal(
  input: PrivacyUnlockInput | null | undefined,
  now: number,
  thresholds: PrivacyHealthThresholds,
): InternalUnlock {
  if (!isRecordObject(input)) {
    return {
      record: {
        documentId: null,
        hasDocumentId: false,
        unlockedAt: null,
        lastActivityAt: null,
        deadlineAt: null,
        autoLockOff: false,
        state: "unknown",
        unlockedForMs: null,
        idleForMs: null,
        remainingMs: null,
        issues: [
          issue(
            "unreadable-record",
            "attention",
            "This entry is not an unlock record that can be read.",
          ),
        ],
      },
      rawDocumentId: null,
      readable: false,
    };
  }
  const source = input as Record<string, unknown>;
  const issues: PrivacyIssue[] = [];
  const rawDocumentId = cleanId(source.documentId ?? source.id);
  if (rawDocumentId === null) {
    issues.push(
      issue(
        "missing-id",
        "note",
        "An unlock record with no document id cannot be matched to its entry.",
      ),
    );
  }
  const unlockedAt = parsePrivacyTime(source.unlockedAt as PrivacyTimeInput);
  const lastActivityAt = parsePrivacyTime(
    source.lastActivityAt as PrivacyTimeInput,
  );
  const deadlineAt = parsePrivacyTime(
    (source.deadlineAt ?? source.autoLockDeadlineAt) as PrivacyTimeInput,
  );
  const autoLockOff =
    source.deadlineAt === null ||
    source.autoLockDeadlineAt === null ||
    source.autoLockMs === null ||
    source.autoLockMs === 0;

  for (const [stamp, what] of [
    [unlockedAt, "unlock time"],
    [lastActivityAt, "last activity"],
  ] as const) {
    if (stamp !== null && stamp - now > PRIVACY_CLOCK_SKEW_TOLERANCE_MS) {
      issues.push(
        issue(
          "future-unlock-stamp",
          "note",
          `The recorded ${what} is ${formatPrivacyDuration(stamp - now)} ahead of the clock.`,
        ),
      );
      break;
    }
  }

  const unlockedForMs =
    unlockedAt !== null && now >= unlockedAt ? now - unlockedAt : null;
  const idleForMs =
    lastActivityAt !== null && now >= lastActivityAt
      ? now - lastActivityAt
      : null;
  const remainingMs = deadlineAt === null ? null : deadlineAt - now;

  let state: PrivacyUnlockState;
  if (deadlineAt !== null) {
    state = remainingMs !== null && remainingMs <= 0
      ? "past-deadline"
      : "within-deadline";
  } else if (autoLockOff) {
    state = "no-auto-lock";
  } else {
    state = "deadline-unknown";
  }

  if (state === "past-deadline") {
    issues.push(
      issue(
        "unlocked-past-deadline",
        "attention",
        `This entry is still listed unlocked ${formatPrivacyDuration(-(remainingMs as number))} past its auto-lock time. Background timers can be suspended; the entry should have locked.`,
      ),
    );
  } else if (state === "no-auto-lock") {
    issues.push(
      issue(
        "unlocked-without-auto-lock",
        "note",
        "This entry is unlocked with auto-lock off, so it stays readable until it is locked by hand or the app closes.",
      ),
    );
  }
  // Idle/long are notes, and only the stronger exposure facts above
  // (past deadline) suppress the idle note — past-deadline already
  // says everything idle would.
  if (
    state !== "past-deadline" &&
    idleForMs !== null &&
    idleForMs > thresholds.idleUnlockedMs
  ) {
    issues.push(
      issue(
        "unlocked-idle",
        "note",
        `This entry has been unlocked with no recorded activity for ${formatPrivacyDuration(idleForMs)}.`,
      ),
    );
  }
  if (unlockedForMs !== null && unlockedForMs > thresholds.longUnlockedMs) {
    issues.push(
      issue(
        "unlocked-long",
        "note",
        `This entry has been unlocked continuously for ${formatPrivacyDuration(unlockedForMs)}. A long working stretch can be legitimate; it is noted so the exposure is visible.`,
      ),
    );
  }

  return {
    record: {
      documentId: null,
      hasDocumentId: rawDocumentId !== null,
      unlockedAt,
      lastActivityAt,
      deadlineAt,
      autoLockOff,
      state,
      unlockedForMs,
      idleForMs,
      remainingMs,
      issues,
    },
    rawDocumentId,
    readable: true,
  };
}

/** Normalize one unlock record defensively. Never throws, and never
 *  returns the document id it names. */
export function normalizePrivacyUnlock(
  input: PrivacyUnlockInput | null | undefined,
  options: PrivacyHealthOptions = {},
): NormalizedPrivacyUnlock {
  return normalizeUnlockInternal(
    input,
    resolveNow(options.now),
    resolvePrivacyHealthThresholds(options),
  ).record;
}

/* ------------------------------------------------------------------ */
/* Attachments (voice takes / beats)                                   */
/* ------------------------------------------------------------------ */

export type PrivacyAttachmentKind = "take" | "beat" | "attachment" | "unknown";

export const PRIVACY_ATTACHMENT_KINDS: readonly PrivacyAttachmentKind[] = [
  "take",
  "beat",
  "attachment",
  "unknown",
];

const ATTACHMENT_LABEL: Record<PrivacyAttachmentKind, string> = {
  take: "voice takes",
  beat: "beats",
  attachment: "attachments",
  unknown: "other attachments",
};

export function privacyAttachmentKindLabel(
  kind: PrivacyAttachmentKind,
): string {
  return ATTACHMENT_LABEL[kind] ?? ATTACHMENT_LABEL.unknown;
}

/** Normalize a free-form attachment kind; anything unrecognized is
 *  honestly "unknown" rather than guessed. */
export function normalizePrivacyAttachmentKind(
  value: unknown,
): PrivacyAttachmentKind {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (text === "take" || text === "voice-take" || text === "recording") {
    return "take";
  }
  if (text === "beat" || text === "instrumental") return "beat";
  if (text === "attachment" || text === "file") return "attachment";
  return "unknown";
}

/**
 * One attachment reduced to what privacy needs: which document it
 * belongs to and whether it is stored encrypted. The take name —
 * often a private section label — is never an input here; if handed
 * in by mistake it is dropped unread.
 */
export interface PrivacyAttachmentInput {
  id?: string;
  documentId?: string;
  kind?: string;
  /** True/false when recorded; absent = not recorded, which is
   *  unknown, never read as either encrypted or plain. An
   *  `encryption` parameters object also counts as encrypted,
   *  mirroring takeCrypto.ts: a record carrying one is never
   *  interpreted as plaintext. */
  encrypted?: boolean;
  encryption?: unknown;
  createdAt?: PrivacyTimeInput;
}

export interface NormalizedPrivacyAttachment {
  /** Attachment id, or null when missing — and always null when the
   *  attachment belongs to a private document (decided by the
   *  library summary, which knows the document; standalone
   *  normalization cannot know, so it withholds the id whenever
   *  `documentIsPrivate` is not explicitly false). */
  id: string | null;
  hasId: boolean;
  hasDocumentId: boolean;
  kind: PrivacyAttachmentKind;
  kindLabel: string;
  /** True/false when recorded; null when not recorded. */
  encrypted: boolean | null;
  createdAt: number | null;
  issues: PrivacyIssue[];
}

interface InternalAttachment {
  record: NormalizedPrivacyAttachment;
  rawId: string | null;
  rawDocumentId: string | null;
  readable: boolean;
}

function normalizeAttachmentInternal(
  input: PrivacyAttachmentInput | null | undefined,
): InternalAttachment {
  if (!isRecordObject(input)) {
    return {
      record: {
        id: null,
        hasId: false,
        hasDocumentId: false,
        kind: "unknown",
        kindLabel: privacyAttachmentKindLabel("unknown"),
        encrypted: null,
        createdAt: null,
        issues: [
          issue(
            "unreadable-record",
            "attention",
            "This entry is not an attachment record that can be read.",
          ),
        ],
      },
      rawId: null,
      rawDocumentId: null,
      readable: false,
    };
  }
  const source = input as Record<string, unknown>;
  const rawId = cleanId(source.id);
  const rawDocumentId = cleanId(source.documentId);
  const kind = normalizePrivacyAttachmentKind(source.kind);
  const encrypted =
    source.encrypted === true ||
    (source.encryption !== undefined && source.encryption !== null)
      ? true
      : source.encrypted === false
        ? false
        : null;
  return {
    record: {
      // Withheld until a library summary proves the document plain.
      id: null,
      hasId: rawId !== null,
      hasDocumentId: rawDocumentId !== null,
      kind,
      kindLabel: privacyAttachmentKindLabel(kind),
      encrypted,
      createdAt: parsePrivacyTime(source.createdAt as PrivacyTimeInput),
      issues: [],
    },
    rawId,
    rawDocumentId,
    readable: true,
  };
}

/** Normalize one attachment record defensively. Whether it matches
 *  its document's privacy is judged by describePrivacyHealth, which
 *  is the layer that knows the document. Never throws. */
export function normalizePrivacyAttachment(
  input: PrivacyAttachmentInput | null | undefined,
): NormalizedPrivacyAttachment {
  return normalizeAttachmentInternal(input).record;
}

/* ------------------------------------------------------------------ */
/* Sync destinations                                                   */
/* ------------------------------------------------------------------ */

export type PrivacySyncKind =
  | "webdav"
  | "pocketbase"
  | "drive"
  | "dropbox"
  | "firebase"
  | "file"
  | "unknown";

export const PRIVACY_SYNC_KINDS: readonly PrivacySyncKind[] = [
  "webdav",
  "pocketbase",
  "drive",
  "dropbox",
  "firebase",
  "file",
  "unknown",
];

const SYNC_LABEL: Record<PrivacySyncKind, string> = {
  webdav: "your WebDAV server",
  pocketbase: "your PocketBase server",
  drive: "Google Drive",
  dropbox: "Dropbox",
  firebase: "Firebase",
  file: "a backup file",
  unknown: "a sync destination",
};

export function privacySyncKindLabel(kind: PrivacySyncKind): string {
  return SYNC_LABEL[kind] ?? SYNC_LABEL.unknown;
}

/** Normalize a free-form destination kind/provider string. */
export function normalizePrivacySyncKind(value: unknown): PrivacySyncKind {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if (/webdav|nextcloud|owncloud/.test(text)) return "webdav";
  if (/pocketbase/.test(text)) return "pocketbase";
  if (/drive|google/.test(text)) return "drive";
  if (/dropbox/.test(text)) return "dropbox";
  if (/firebase|firestore/.test(text)) return "firebase";
  if (/file|export|share|download|local/.test(text)) return "file";
  return "unknown";
}

export type PrivacyCredentialStorage =
  | "keystore"
  | "memory"
  | "plaintext"
  | "unknown";

export function normalizePrivacyCredentialStorage(
  value: unknown,
): PrivacyCredentialStorage {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (
    text === "keystore" ||
    text === "secure-store" ||
    text === "securestore" ||
    text === "encrypted" ||
    text === "keychain"
  ) {
    return "keystore";
  }
  if (text === "memory" || text === "in-memory" || text === "session") {
    return "memory";
  }
  if (
    text === "plaintext" ||
    text === "plain" ||
    text === "localstorage" ||
    text === "local-storage" ||
    text === "settings" ||
    text === "preferences"
  ) {
    return "plaintext";
  }
  return "unknown";
}

export type PrivacyTransport = "https" | "http-localhost" | "http" | "unknown";

/**
 * Classify a sync address's transport without retaining it: the URL
 * is parsed for scheme, localhost-ness, and embedded credentials,
 * then dropped. The host is never returned — it names the writer's
 * own server.
 */
export function classifyPrivacyTransport(value: unknown): {
  transport: PrivacyTransport;
  hasEmbeddedCredentials: boolean;
} {
  if (typeof value !== "string" || value.trim() === "") {
    return { transport: "unknown", hasEmbeddedCredentials: false };
  }
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return { transport: "unknown", hasEmbeddedCredentials: false };
  }
  const hasEmbeddedCredentials = url.username !== "" || url.password !== "";
  if (url.protocol === "https:") {
    return { transport: "https", hasEmbeddedCredentials };
  }
  if (url.protocol === "http:") {
    const host = url.hostname.toLowerCase();
    const local =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".localhost");
    return {
      transport: local ? "http-localhost" : "http",
      hasEmbeddedCredentials,
    };
  }
  return { transport: "unknown", hasEmbeddedCredentials };
}

/**
 * One sync/backup destination as a coordinator can describe it.
 * The URL is judged for transport only and never retained or
 * returned; credentials themselves are never an input.
 */
export interface PrivacySyncDestinationInput {
  kind?: string;
  provider?: string;
  /** Judged for scheme/localhost/embedded credentials, then dropped. */
  url?: string;
  configured?: boolean;
  enabled?: boolean;
  /** Whether what leaves is the encrypted bundle. Absent = not
   *  recorded, which is unknown, never assumed encrypted. */
  encryptedBundle?: boolean;
  /** Where sign-in details live: "keystore" | "memory" |
   *  "plaintext" (synonyms accepted). Absent = not recorded. */
  credentialStorage?: string;
  lastSyncAt?: PrivacyTimeInput;
}

export interface NormalizedPrivacySyncDestination {
  kind: PrivacySyncKind;
  kindLabel: string;
  configured: boolean | null;
  enabled: boolean | null;
  encryptedBundle: boolean | null;
  credentialStorage: PrivacyCredentialStorage;
  transport: PrivacyTransport;
  hasEmbeddedCredentials: boolean;
  lastSyncAt: number | null;
  issues: PrivacyIssue[];
}

function normalizeSyncDestinationInternal(
  input: PrivacySyncDestinationInput | null | undefined,
): { record: NormalizedPrivacySyncDestination; readable: boolean } {
  if (!isRecordObject(input)) {
    return {
      record: {
        kind: "unknown",
        kindLabel: privacySyncKindLabel("unknown"),
        configured: null,
        enabled: null,
        encryptedBundle: null,
        credentialStorage: "unknown",
        transport: "unknown",
        hasEmbeddedCredentials: false,
        lastSyncAt: null,
        issues: [
          issue(
            "unreadable-record",
            "attention",
            "This entry is not a sync destination record that can be read.",
          ),
        ],
      },
      readable: false,
    };
  }
  const source = input as Record<string, unknown>;
  const issues: PrivacyIssue[] = [];
  const kind = normalizePrivacySyncKind(source.kind ?? source.provider);
  const label = privacySyncKindLabel(kind);
  const configured =
    source.configured === true ? true : source.configured === false ? false : null;
  const enabled =
    source.enabled === true ? true : source.enabled === false ? false : null;
  const encryptedBundle =
    source.encryptedBundle === true
      ? true
      : source.encryptedBundle === false
        ? false
        : null;
  const credentialStorage = normalizePrivacyCredentialStorage(
    source.credentialStorage,
  );
  const { transport, hasEmbeddedCredentials } = classifyPrivacyTransport(
    source.url,
  );
  const active = enabled !== false && configured !== false;

  if (enabled === true && configured === false) {
    issues.push(
      issue(
        "sync-enabled-not-configured",
        "note",
        `Sync to ${label} is switched on but not set up, so nothing is being copied there.`,
      ),
    );
  }
  if (active && encryptedBundle === false) {
    issues.push(
      issue(
        "sync-plaintext-bundle",
        "attention",
        `Sync to ${label} is recorded as sending readable data rather than the encrypted bundle. The destination could read the writing.`,
      ),
    );
  } else if (active && encryptedBundle === null && kind !== "file") {
    issues.push(
      issue(
        "sync-encryption-unknown",
        "note",
        `Whether sync to ${label} sends the encrypted bundle is not recorded here, so it cannot be confirmed from these records.`,
      ),
    );
  }
  if (transport === "http") {
    issues.push(
      issue(
        "sync-insecure-transport",
        "attention",
        `The address for ${label} uses plain HTTP. The bundle itself is encrypted, but sign-in details and connection metadata would cross the network readable.`,
      ),
    );
  }
  if (hasEmbeddedCredentials) {
    issues.push(
      issue(
        "sync-embedded-credentials",
        "attention",
        `The address for ${label} carries sign-in details inside it, where they can leak into logs and history. They belong in keystore-backed storage instead.`,
      ),
    );
  }
  if (credentialStorage === "plaintext") {
    issues.push(
      issue(
        "sync-credentials-plaintext",
        "attention",
        `Sign-in details for ${label} are recorded as stored readable on the device, rather than in keystore-backed storage.`,
      ),
    );
  } else if (credentialStorage === "memory") {
    issues.push(
      issue(
        "sync-credentials-memory-only",
        "note",
        `Sign-in details for ${label} are kept in memory only, so they will need re-entering after the app closes. Nothing readable is stored.`,
      ),
    );
  } else if (
    credentialStorage === "unknown" &&
    active &&
    kind !== "file" &&
    (configured === true || enabled === true)
  ) {
    issues.push(
      issue(
        "sync-credentials-unknown",
        "note",
        `Where sign-in details for ${label} are stored is not recorded here, so it cannot be confirmed from these records.`,
      ),
    );
  }

  return {
    record: {
      kind,
      kindLabel: label,
      configured,
      enabled,
      encryptedBundle,
      credentialStorage,
      transport,
      hasEmbeddedCredentials,
      lastSyncAt: parsePrivacyTime(source.lastSyncAt as PrivacyTimeInput),
      issues,
    },
    readable: true,
  };
}

/** Normalize one sync destination defensively. The URL is judged
 *  for transport and dropped; it is never returned. Never throws. */
export function normalizePrivacySyncDestination(
  input: PrivacySyncDestinationInput | null | undefined,
): NormalizedPrivacySyncDestination {
  return normalizeSyncDestinationInternal(input).record;
}

/* ------------------------------------------------------------------ */
/* Declared app posture + passphrase assessments                       */
/* ------------------------------------------------------------------ */

/**
 * App-level posture as declared by the build/coordinator. Every
 * field is tri-state: true/false when declared, absent when not
 * recorded — absent is unknown, never read as "off".
 */
export interface PrivacyPostureInput {
  analyticsEnabled?: boolean;
  adsEnabled?: boolean;
  trackingEnabled?: boolean;
  androidAutoBackupEnabled?: boolean;
  /** "on-request" (asked when recording starts) | "always" |
   *  "never". Absent = not recorded. */
  microphonePermission?: string;
}

export interface NormalizedPrivacyPosture {
  analyticsEnabled: boolean | null;
  adsEnabled: boolean | null;
  trackingEnabled: boolean | null;
  androidAutoBackupEnabled: boolean | null;
  microphonePermission: "on-request" | "always" | "never" | "unknown";
  /** Posture fields actually declared, of the five tracked. */
  declaredFields: number;
  issues: PrivacyIssue[];
}

function triState(value: unknown): boolean | null {
  return value === true ? true : value === false ? false : null;
}

export function normalizePrivacyPosture(
  input: PrivacyPostureInput | null | undefined,
): NormalizedPrivacyPosture {
  const source = isRecordObject(input)
    ? (input as Record<string, unknown>)
    : {};
  const issues: PrivacyIssue[] = [];
  const analyticsEnabled = triState(source.analyticsEnabled);
  const adsEnabled = triState(source.adsEnabled);
  const trackingEnabled = triState(source.trackingEnabled);
  const androidAutoBackupEnabled = triState(source.androidAutoBackupEnabled);
  const micRaw =
    typeof source.microphonePermission === "string"
      ? source.microphonePermission.trim().toLowerCase().replace(/[\s_]+/g, "-")
      : "";
  const microphonePermission =
    micRaw === "on-request" || micRaw === "when-recording"
      ? "on-request"
      : micRaw === "always" || micRaw === "granted"
        ? "always"
        : micRaw === "never" || micRaw === "denied"
          ? "never"
          : "unknown";

  if (analyticsEnabled === true) {
    issues.push(
      issue(
        "analytics-declared",
        "attention",
        "Analytics is declared on. VersoPad's local-first design has no analytics; usage data would leave the device.",
      ),
    );
  }
  if (adsEnabled === true) {
    issues.push(
      issue(
        "ads-declared",
        "attention",
        "Ads are declared on. VersoPad's local-first design has no ads or ad identifiers.",
      ),
    );
  }
  if (trackingEnabled === true) {
    issues.push(
      issue(
        "tracking-declared",
        "attention",
        "Tracking is declared on. VersoPad's local-first design has no tracking software.",
      ),
    );
  }
  if (androidAutoBackupEnabled === true) {
    issues.push(
      issue(
        "android-auto-backup-declared",
        "attention",
        "Android Auto Backup is declared on, so plain documents could travel to a new phone or cloud backup without the writer choosing it. Private entries would travel only as ciphertext.",
      ),
    );
  }
  if (microphonePermission === "always") {
    issues.push(
      issue(
        "microphone-always-granted",
        "note",
        "Microphone permission is recorded as always granted, rather than asked for when a voice take starts.",
      ),
    );
  }

  const declaredFields = [
    analyticsEnabled,
    adsEnabled,
    trackingEnabled,
    androidAutoBackupEnabled,
  ].filter((value) => value !== null).length +
    (microphonePermission !== "unknown" ? 1 : 0);

  return {
    analyticsEnabled,
    adsEnabled,
    trackingEnabled,
    androidAutoBackupEnabled,
    microphonePermission,
    declaredFields,
    issues,
  };
}

/**
 * A passphrase-strength assessment as journal/crypto.ts produces it
 * (score 0–4). The passphrase itself is never an input; a score is
 * all this layer needs, and a stray passphrase field is dropped.
 */
export interface PrivacyPassphraseAssessmentInput {
  score?: number;
  label?: string;
  documentId?: string;
}

export interface PrivacyPassphraseSummary {
  /** Assessments supplied with a readable 0–4 score. */
  assessed: number;
  /** Supplied but unreadable (no usable score). */
  unreadable: number;
  /** Scores 0–1: the first guesses an offline attacker would try. */
  weak: number;
  /** Score 2. */
  fair: number;
  /** Scores 3–4. */
  strong: number;
  weakestScore: number | null;
  issues: PrivacyIssue[];
}

export function summarizePrivacyPassphrases(
  input:
    | PrivacyPassphraseAssessmentInput
    | readonly PrivacyPassphraseAssessmentInput[]
    | null
    | undefined,
): PrivacyPassphraseSummary {
  const list =
    input === null || input === undefined
      ? []
      : Array.isArray(input)
        ? input
        : [input];
  let assessed = 0;
  let unreadable = 0;
  let weak = 0;
  let fair = 0;
  let strong = 0;
  let weakestScore: number | null = null;
  for (const entry of list) {
    const score = isRecordObject(entry) ? entry.score : undefined;
    if (
      typeof score !== "number" ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 4
    ) {
      unreadable += 1;
      continue;
    }
    const rounded = Math.round(score);
    assessed += 1;
    weakestScore =
      weakestScore === null ? rounded : Math.min(weakestScore, rounded);
    if (rounded <= 1) weak += 1;
    else if (rounded === 2) fair += 1;
    else strong += 1;
  }
  const issues: PrivacyIssue[] =
    weak > 0
      ? [
          issue(
            "weak-passphrase-assessment",
            "note",
            `${plural(weak, "passphrase was", "passphrases were")} assessed as weak. Encryption slows offline guessing, but a short or common passphrase can still be guessed from a copied database. There is no recovery if one is forgotten.`,
          ),
        ]
      : [];
  return { assessed, unreadable, weak, fair, strong, weakestScore, issues };
}

/* ------------------------------------------------------------------ */
/* Whole-picture description                                           */
/* ------------------------------------------------------------------ */

export interface PrivacyHealthInput {
  /** Stored documents (VersoDocument / DocumentSummary shapes).
   *  Omit when the library was not supplied: document findings are
   *  then unknown, not zero. */
  documents?: readonly PrivacyDocumentInput[] | null;
  /** Currently-unlocked entries. Omit = exposure unknown; an empty
   *  list = known to have nothing unlocked. */
  unlocks?: readonly PrivacyUnlockInput[] | null;
  /** Attachments reduced to document + encryption flag. Omit =
   *  attachment posture unknown. */
  attachments?: readonly PrivacyAttachmentInput[] | null;
  /** Sync/backup destinations. Omit = destination posture unknown;
   *  an empty list = no destination configured, which is the
   *  local-only default and not a finding. */
  syncDestinations?: readonly PrivacySyncDestinationInput[] | null;
  /** Declared app posture; absent fields are unknown, not off. */
  posture?: PrivacyPostureInput | null;
  /** Passphrase-strength scores only — never passphrases. */
  passphraseAssessments?:
    | PrivacyPassphraseAssessmentInput
    | readonly PrivacyPassphraseAssessmentInput[]
    | null;
  /** Session-wide auto-lock setting, when known: milliseconds, or
   *  null/0 for off. Applies to unlock records that carry no
   *  deadline of their own. Absent = not recorded. */
  autoLockMs?: number | null;
}

export interface PrivacyIssueCount {
  code: PrivacyIssueCode;
  severity: PrivacyIssueSeverity;
  label: string;
  /** Findings with this code, private documents included. */
  findings: number;
}

export type PrivacyIssueSubject =
  | "document"
  | "unlock"
  | "attachment"
  | "sync"
  | "posture"
  | "passphrase";

export interface PrivacyListedIssue {
  subject: PrivacyIssueSubject;
  /** Id a panel can point at, or null. Always null for anything
   *  naming a private document; private findings are counted in
   *  `issueCounts` but never listed. */
  subjectId: string | null;
  code: PrivacyIssueCode;
  severity: PrivacyIssueSeverity;
  label: string;
  detail: string;
}

export interface PrivacyDocTypeSummary {
  docType: string;
  documents: number;
  privateDocuments: number;
}

export interface PrivacyLibrarySummary {
  /** Whether a document list was supplied at all. */
  supplied: boolean;
  totalRecords: number;
  readableRecords: number;
  unreadableRecords: number;
  /** Readable first copies: the basis for every count below.
   *  Duplicate copies are counted separately, never double-counted. */
  countedDocuments: number;
  duplicateCopies: number;
  privateDocuments: number;
  plainDocuments: number;
  privateShare: number | null;
  /** Private documents with no findings in the fields supplied. */
  privateSound: number;
  privateWithNotes: number;
  privateNeedingReview: number;
  plainWithNotes: number;
  /** Private documents whose crypto parameters are in shape / not. */
  cryptoSound: number;
  cryptoUnsound: number;
  /** Weakest stored iteration count among private documents. */
  weakestIterations: number | null;
  /** Private documents reusing a salt (and salt+IV) of another. */
  reusedSaltDocuments: number;
  reusedSaltAndIvDocuments: number;
  byDocType: PrivacyDocTypeSummary[];
  /** Of private documents, how many each stored-shape check ran on.
   *  A check that did not run proves nothing either way. */
  checksRun: {
    title: number;
    bodyText: number;
    ciphertext: number;
    wordCount: number;
    metadata: number;
  };
}

export interface PrivacyExposureSummary {
  supplied: boolean;
  /** Counted unlock records (duplicate copies excluded). */
  unlocked: number;
  duplicateUnlocks: number;
  unreadableRecords: number;
  withinDeadline: number;
  pastDeadline: number;
  noAutoLock: number;
  deadlineUnknown: number;
  idleUnlocked: number;
  longUnlocked: number;
  /** Unlock records naming a plain / unknown document. Unknown is
   *  only judged when a document list was supplied. */
  forPlainDocument: number;
  forUnknownDocument: number;
  oldestUnlockedAt: number | null;
  longestUnlockedMs: number | null;
  soonestDeadlineAt: number | null;
  /** Session-wide auto-lock as supplied: ms, null = off, undefined
   *  in the input becomes "unknown" here. */
  autoLock: number | "off" | "unknown";
}

export interface PrivacyAttachmentSummary {
  supplied: boolean;
  total: number;
  unreadableRecords: number;
  encrypted: number;
  plain: number;
  encryptionUnknown: number;
  onPrivateDocument: number;
  onPlainDocument: number;
  plainOnPrivateDocument: number;
  encryptedOnPlainDocument: number;
  unknownEncryptionOnPrivateDocument: number;
  forUnknownDocument: number;
  byKind: { kind: PrivacyAttachmentKind; label: string; attachments: number }[];
}

export interface PrivacySyncSummary {
  supplied: boolean;
  total: number;
  unreadableRecords: number;
  configured: number;
  enabled: number;
  https: number;
  httpLocalhost: number;
  http: number;
  transportUnknown: number;
  encryptedBundle: number;
  plaintextBundle: number;
  encryptionUnknown: number;
  credentialsKeystore: number;
  credentialsMemory: number;
  credentialsPlaintext: number;
  credentialsUnknown: number;
  embeddedCredentials: number;
  destinations: NormalizedPrivacySyncDestination[];
}

export type PrivacyStanding =
  | "nothing-to-check"
  | "sound"
  | "notes"
  | "needs-review";

export interface PrivacyHealthDescription {
  standing: PrivacyStanding;
  headline: string;
  detail: string;
  suggestion: string | null;
  shortLabel: string;
  library: PrivacyLibrarySummary;
  exposure: PrivacyExposureSummary;
  attachments: PrivacyAttachmentSummary;
  sync: PrivacySyncSummary;
  posture: NormalizedPrivacyPosture;
  passphrases: PrivacyPassphraseSummary;
  issueCounts: PrivacyIssueCount[];
  listedIssues: PrivacyListedIssue[];
  /** Findings on private documents, in aggregate only. */
  privateFindings: number;
  totalFindings: number;
  attentionFindings: number;
  noteFindings: number;
  /** Caveats: what was not supplied, so what cannot be confirmed. */
  notes: readonly string[];
  thresholds: PrivacyHealthThresholds;
  disclaimer: string;
  now: number;
}

interface CollectedIssue {
  subject: PrivacyIssueSubject;
  subjectId: string | null;
  /** True when the finding names a private document: counted, never listed. */
  privateSubject: boolean;
  entry: PrivacyIssue;
}

/**
 * The whole picture: stored private shape, unlock exposure,
 * attachments, sync destinations, declared posture, and passphrase
 * strength, combined into a standing + headline/detail/suggestion a
 * panel can render verbatim. Pure and total — corrupt input
 * degrades, never throws, and nothing readable ever comes back.
 */
export function describePrivacyHealth(
  input: PrivacyHealthInput = {},
  options: PrivacyHealthOptions = {},
): PrivacyHealthDescription {
  const now = resolveNow(options.now);
  const thresholds = resolvePrivacyHealthThresholds(options);
  const maxListed = resolveMaxListed(options);
  const safeInput = isRecordObject(input)
    ? (input as PrivacyHealthInput)
    : ({} as PrivacyHealthInput);
  const collected: CollectedIssue[] = [];
  const collect = (
    subject: PrivacyIssueSubject,
    subjectId: string | null,
    privateSubject: boolean,
    issues: readonly PrivacyIssue[],
  ): void => {
    for (const entry of issues) {
      collected.push({ subject, subjectId, privateSubject, entry });
    }
  };

  /* ---- documents ---- */
  const documentsSupplied = Array.isArray(safeInput.documents);
  const internalDocs = documentsSupplied
    ? (safeInput.documents as readonly PrivacyDocumentInput[]).map((doc) =>
        normalizeDocumentInternal(doc),
      )
    : [];
  const readableDocs = internalDocs.filter((doc) => doc.readable);
  const seenDocIds = new Map<string, number>();
  const basisDocs: InternalDocument[] = [];
  let duplicateCopies = 0;
  for (const doc of internalDocs) {
    if (!doc.readable) {
      collect("document", null, false, doc.record.issues);
      continue;
    }
    let duplicate = false;
    if (doc.rawId !== null) {
      const seen = seenDocIds.get(doc.rawId) ?? 0;
      seenDocIds.set(doc.rawId, seen + 1);
      duplicate = seen > 0;
    }
    if (duplicate) {
      duplicateCopies += 1;
      collect("document", doc.record.id, doc.record.isPrivate, [
        issue(
          "duplicate-id",
          "attention",
          "Another document record carries the same id; this copy is left out of totals so it is not counted twice.",
        ),
      ]);
      continue;
    }
    basisDocs.push(doc);
    collect("document", doc.record.id, doc.record.isPrivate, doc.record.issues);
  }

  // Salt / IV reuse across basis private documents. Every encrypt
  // mints a fresh salt and IV, so reuse means a copied or
  // transplanted record. Values are compared internally only.
  let reusedSaltDocuments = 0;
  let reusedSaltAndIvDocuments = 0;
  const seenSalts = new Map<string, string | null>();
  for (const doc of basisDocs) {
    if (!doc.record.isPrivate || doc.salt === null) continue;
    if (!seenSalts.has(doc.salt)) {
      seenSalts.set(doc.salt, doc.iv);
      continue;
    }
    const firstIv = seenSalts.get(doc.salt) ?? null;
    if (doc.iv !== null && firstIv === doc.iv) {
      reusedSaltAndIvDocuments += 1;
      collect("document", null, true, [
        issue(
          "reused-salt-and-iv",
          "attention",
          "This private entry shares its encryption salt and IV with another entry. Each save should mint fresh ones; a shared pair usually means a copied record, and it weakens both entries.",
        ),
      ]);
    } else {
      reusedSaltDocuments += 1;
      collect("document", null, true, [
        issue(
          "reused-salt",
          "note",
          "This private entry shares its encryption salt with another entry. Each save should mint a fresh one; a shared salt usually means a copied record.",
        ),
      ]);
    }
  }

  const privateDocs = basisDocs.filter((doc) => doc.record.isPrivate);
  const plainDocs = basisDocs.filter((doc) => !doc.record.isPrivate);
  const docById = new Map<string, InternalDocument>();
  for (const doc of basisDocs) {
    if (doc.rawId !== null) docById.set(doc.rawId, doc);
  }
  const byDocTypeMap = new Map<string, PrivacyDocTypeSummary>();
  for (const doc of basisDocs) {
    const key = doc.record.docType ?? "unknown";
    const entry = byDocTypeMap.get(key) ?? {
      docType: key,
      documents: 0,
      privateDocuments: 0,
    };
    entry.documents += 1;
    if (doc.record.isPrivate) entry.privateDocuments += 1;
    byDocTypeMap.set(key, entry);
  }
  const iterationsList = privateDocs
    .map((doc) => doc.record.iterations)
    .filter((value): value is number => value !== null);

  const library: PrivacyLibrarySummary = {
    supplied: documentsSupplied,
    totalRecords: internalDocs.length,
    readableRecords: readableDocs.length,
    unreadableRecords: internalDocs.length - readableDocs.length,
    countedDocuments: basisDocs.length,
    duplicateCopies,
    privateDocuments: privateDocs.length,
    plainDocuments: plainDocs.length,
    privateShare: share(privateDocs.length, basisDocs.length),
    privateSound: privateDocs.filter(
      (doc) => doc.record.standing === "private-sound",
    ).length,
    privateWithNotes: privateDocs.filter(
      (doc) => doc.record.standing === "private-notes",
    ).length,
    privateNeedingReview: privateDocs.filter(
      (doc) => doc.record.standing === "private-needs-review",
    ).length,
    plainWithNotes: plainDocs.filter((doc) => doc.record.issues.length > 0)
      .length,
    cryptoSound: privateDocs.filter(
      (doc) => doc.record.cryptoShapeSound === true,
    ).length,
    cryptoUnsound: privateDocs.filter(
      (doc) => doc.record.cryptoShapeSound === false,
    ).length,
    weakestIterations:
      iterationsList.length > 0 ? Math.min(...iterationsList) : null,
    reusedSaltDocuments,
    reusedSaltAndIvDocuments,
    byDocType: [...byDocTypeMap.values()].sort(
      (a, b) => b.documents - a.documents || a.docType.localeCompare(b.docType),
    ),
    checksRun: {
      title: privateDocs.filter((doc) => doc.record.checks.titleChecked)
        .length,
      bodyText: privateDocs.filter((doc) => doc.record.checks.bodyTextChecked)
        .length,
      ciphertext: privateDocs.filter(
        (doc) => doc.record.checks.ciphertextChecked,
      ).length,
      wordCount: privateDocs.filter(
        (doc) => doc.record.checks.wordCountChecked,
      ).length,
      metadata: privateDocs.filter((doc) => doc.record.checks.metadataChecked)
        .length,
    },
  };

  /* ---- unlock exposure ---- */
  const unlocksSupplied = Array.isArray(safeInput.unlocks);
  const autoLockSetting: PrivacyExposureSummary["autoLock"] =
    safeInput.autoLockMs === null || safeInput.autoLockMs === 0
      ? "off"
      : typeof safeInput.autoLockMs === "number" &&
          Number.isFinite(safeInput.autoLockMs) &&
          safeInput.autoLockMs > 0
        ? Math.round(safeInput.autoLockMs)
        : "unknown";
  const internalUnlocks = unlocksSupplied
    ? (safeInput.unlocks as readonly PrivacyUnlockInput[]).map((entry) =>
        normalizeUnlockInternal(entry, now, thresholds),
      )
    : [];
  const seenUnlockIds = new Set<string>();
  const basisUnlocks: InternalUnlock[] = [];
  let duplicateUnlocks = 0;
  let unlocksForPlain = 0;
  let unlocksForUnknown = 0;
  for (const unlock of internalUnlocks) {
    if (!unlock.readable) {
      collect("unlock", null, false, unlock.record.issues);
      continue;
    }
    if (
      unlock.rawDocumentId !== null &&
      seenUnlockIds.has(unlock.rawDocumentId)
    ) {
      duplicateUnlocks += 1;
      collect("unlock", null, true, [
        issue(
          "duplicate-unlock",
          "note",
          "Two unlock records name the same entry; this copy is left out of the exposure count.",
        ),
      ]);
      continue;
    }
    if (unlock.rawDocumentId !== null) seenUnlockIds.add(unlock.rawDocumentId);
    basisUnlocks.push(unlock);
    // A session-wide auto-lock-off setting settles records that
    // carry no deadline of their own.
    const extra: PrivacyIssue[] = [];
    if (unlock.record.state === "deadline-unknown" && autoLockSetting === "off") {
      unlock.record.state = "no-auto-lock";
      unlock.record.autoLockOff = true;
      extra.push(
        issue(
          "unlocked-without-auto-lock",
          "note",
          "This entry is unlocked and auto-lock is switched off, so it stays readable until it is locked by hand or the app closes.",
        ),
      );
    }
    collect("unlock", null, true, [...unlock.record.issues, ...extra]);
    if (documentsSupplied && unlock.rawDocumentId !== null) {
      const doc = docById.get(unlock.rawDocumentId);
      if (doc === undefined) {
        unlocksForUnknown += 1;
        collect("unlock", null, true, [
          issue(
            "unlock-for-unknown-document",
            "note",
            "An unlock record names a document that is not in the library supplied, so its exposure cannot be matched to an entry.",
          ),
        ]);
      } else if (!doc.record.isPrivate) {
        unlocksForPlain += 1;
        collect("unlock", null, false, [
          issue(
            "unlock-for-plain-document",
            "note",
            "An unlock record names a document that is not marked private. Plain documents need no unlocking; the records disagree.",
          ),
        ]);
      }
    }
  }
  const unlockStates = basisUnlocks.map((unlock) => unlock.record);
  const exposure: PrivacyExposureSummary = {
    supplied: unlocksSupplied,
    unlocked: basisUnlocks.length,
    duplicateUnlocks,
    unreadableRecords: internalUnlocks.filter((u) => !u.readable).length,
    withinDeadline: unlockStates.filter((u) => u.state === "within-deadline")
      .length,
    pastDeadline: unlockStates.filter((u) => u.state === "past-deadline")
      .length,
    noAutoLock: unlockStates.filter((u) => u.state === "no-auto-lock").length,
    deadlineUnknown: unlockStates.filter(
      (u) => u.state === "deadline-unknown",
    ).length,
    idleUnlocked: unlockStates.filter(
      (u) =>
        u.idleForMs !== null && u.idleForMs > thresholds.idleUnlockedMs,
    ).length,
    longUnlocked: unlockStates.filter(
      (u) =>
        u.unlockedForMs !== null &&
        u.unlockedForMs > thresholds.longUnlockedMs,
    ).length,
    forPlainDocument: unlocksForPlain,
    forUnknownDocument: unlocksForUnknown,
    oldestUnlockedAt: (() => {
      const stamps = unlockStates
        .map((u) => u.unlockedAt)
        .filter((v): v is number => v !== null);
      return stamps.length > 0 ? Math.min(...stamps) : null;
    })(),
    longestUnlockedMs: (() => {
      const spans = unlockStates
        .map((u) => u.unlockedForMs)
        .filter((v): v is number => v !== null);
      return spans.length > 0 ? Math.max(...spans) : null;
    })(),
    soonestDeadlineAt: (() => {
      const stamps = unlockStates
        .map((u) => u.deadlineAt)
        .filter((v): v is number => v !== null && v > now);
      return stamps.length > 0 ? Math.min(...stamps) : null;
    })(),
    autoLock: autoLockSetting,
  };

  /* ---- attachments ---- */
  const attachmentsSupplied = Array.isArray(safeInput.attachments);
  const internalAttachments = attachmentsSupplied
    ? (safeInput.attachments as readonly PrivacyAttachmentInput[]).map(
        (entry) => normalizeAttachmentInternal(entry),
      )
    : [];
  let attachmentsOnPrivate = 0;
  let attachmentsOnPlain = 0;
  let plainOnPrivate = 0;
  let encryptedOnPlain = 0;
  let unknownEncryptionOnPrivate = 0;
  let attachmentsForUnknown = 0;
  const byKindMap = new Map<PrivacyAttachmentKind, number>();
  for (const attachment of internalAttachments) {
    if (!attachment.readable) {
      collect("attachment", null, false, attachment.record.issues);
      continue;
    }
    byKindMap.set(
      attachment.record.kind,
      (byKindMap.get(attachment.record.kind) ?? 0) + 1,
    );
    if (!documentsSupplied || attachment.rawDocumentId === null) continue;
    const doc = docById.get(attachment.rawDocumentId);
    if (doc === undefined) {
      attachmentsForUnknown += 1;
      collect("attachment", null, false, [
        issue(
          "attachment-for-unknown-document",
          "note",
          "An attachment names a document that is not in the library supplied, so whether it matches that document's privacy cannot be checked.",
        ),
      ]);
      continue;
    }
    if (doc.record.isPrivate) {
      attachmentsOnPrivate += 1;
      if (attachment.record.encrypted === false) {
        plainOnPrivate += 1;
        collect("attachment", null, true, [
          issue(
            "plain-attachment-on-private-document",
            "attention",
            `A readable ${attachment.record.kind === "take" ? "voice take" : "attachment"} sits on a private entry. The entry is encrypted; this attachment is not, so it can be played or read without the passphrase.`,
          ),
        ]);
      } else if (attachment.record.encrypted === null) {
        unknownEncryptionOnPrivate += 1;
        collect("attachment", null, true, [
          issue(
            "attachment-encryption-unknown",
            "note",
            "Whether an attachment on a private entry is stored encrypted is not recorded here, so it cannot be confirmed from these records.",
          ),
        ]);
      }
    } else {
      attachmentsOnPlain += 1;
      // The document is plain, so the attachment id may be listed.
      attachment.record.id = attachment.rawId;
      if (attachment.record.encrypted === true) {
        encryptedOnPlain += 1;
        collect("attachment", attachment.rawId, false, [
          issue(
            "encrypted-attachment-on-plain-document",
            "note",
            "An encrypted attachment sits on a plain document. It may be left over from when the document was private; opening it would need that passphrase.",
          ),
        ]);
      }
    }
  }
  const readableAttachments = internalAttachments.filter((a) => a.readable);
  const attachments: PrivacyAttachmentSummary = {
    supplied: attachmentsSupplied,
    total: readableAttachments.length,
    unreadableRecords: internalAttachments.length - readableAttachments.length,
    encrypted: readableAttachments.filter((a) => a.record.encrypted === true)
      .length,
    plain: readableAttachments.filter((a) => a.record.encrypted === false)
      .length,
    encryptionUnknown: readableAttachments.filter(
      (a) => a.record.encrypted === null,
    ).length,
    onPrivateDocument: attachmentsOnPrivate,
    onPlainDocument: attachmentsOnPlain,
    plainOnPrivateDocument: plainOnPrivate,
    encryptedOnPlainDocument: encryptedOnPlain,
    unknownEncryptionOnPrivateDocument: unknownEncryptionOnPrivate,
    forUnknownDocument: attachmentsForUnknown,
    byKind: PRIVACY_ATTACHMENT_KINDS.filter((kind) => byKindMap.has(kind)).map(
      (kind) => ({
        kind,
        label: privacyAttachmentKindLabel(kind),
        attachments: byKindMap.get(kind) as number,
      }),
    ),
  };

  /* ---- sync destinations ---- */
  const syncSupplied = Array.isArray(safeInput.syncDestinations);
  const internalSync = syncSupplied
    ? (safeInput.syncDestinations as readonly PrivacySyncDestinationInput[]).map(
        (entry) => normalizeSyncDestinationInternal(entry),
      )
    : [];
  for (const destination of internalSync) {
    collect("sync", null, false, destination.record.issues);
  }
  const readableSync = internalSync.filter((d) => d.readable);
  const sync: PrivacySyncSummary = {
    supplied: syncSupplied,
    total: readableSync.length,
    unreadableRecords: internalSync.length - readableSync.length,
    configured: readableSync.filter((d) => d.record.configured === true)
      .length,
    enabled: readableSync.filter((d) => d.record.enabled === true).length,
    https: readableSync.filter((d) => d.record.transport === "https").length,
    httpLocalhost: readableSync.filter(
      (d) => d.record.transport === "http-localhost",
    ).length,
    http: readableSync.filter((d) => d.record.transport === "http").length,
    transportUnknown: readableSync.filter(
      (d) => d.record.transport === "unknown",
    ).length,
    encryptedBundle: readableSync.filter(
      (d) => d.record.encryptedBundle === true,
    ).length,
    plaintextBundle: readableSync.filter(
      (d) => d.record.encryptedBundle === false,
    ).length,
    encryptionUnknown: readableSync.filter(
      (d) => d.record.encryptedBundle === null,
    ).length,
    credentialsKeystore: readableSync.filter(
      (d) => d.record.credentialStorage === "keystore",
    ).length,
    credentialsMemory: readableSync.filter(
      (d) => d.record.credentialStorage === "memory",
    ).length,
    credentialsPlaintext: readableSync.filter(
      (d) => d.record.credentialStorage === "plaintext",
    ).length,
    credentialsUnknown: readableSync.filter(
      (d) => d.record.credentialStorage === "unknown",
    ).length,
    embeddedCredentials: readableSync.filter(
      (d) => d.record.hasEmbeddedCredentials,
    ).length,
    destinations: readableSync.map((d) => d.record),
  };

  /* ---- posture + passphrases ---- */
  const posture = normalizePrivacyPosture(safeInput.posture);
  collect("posture", null, false, posture.issues);
  const passphrases = summarizePrivacyPassphrases(
    safeInput.passphraseAssessments,
  );
  collect("passphrase", null, false, passphrases.issues);

  /* ---- roll-up ---- */
  const attentionFindings = collected.filter(
    (c) => c.entry.severity === "attention",
  ).length;
  const noteFindings = collected.length - attentionFindings;
  const privateFindings = collected.filter((c) => c.privateSubject).length;

  const countMap = new Map<PrivacyIssueCode, PrivacyIssueCount>();
  for (const c of collected) {
    const existing = countMap.get(c.entry.code);
    if (existing) existing.findings += 1;
    else {
      countMap.set(c.entry.code, {
        code: c.entry.code,
        severity: c.entry.severity,
        label: c.entry.label,
        findings: 1,
      });
    }
  }
  const issueCounts = [...countMap.values()].sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "attention" ? -1 : 1) ||
      b.findings - a.findings ||
      a.code.localeCompare(b.code),
  );
  const listedIssues: PrivacyListedIssue[] = collected
    .filter((c) => !c.privateSubject)
    .slice(0, maxListed)
    .map((c) => ({
      subject: c.subject,
      subjectId: c.subjectId,
      code: c.entry.code,
      severity: c.entry.severity,
      label: c.entry.label,
      detail: c.entry.detail,
    }));

  const notes: string[] = [];
  if (!documentsSupplied) {
    notes.push(
      "No document list was supplied, so the stored shape of private entries cannot be confirmed here.",
    );
  } else if (library.privateDocuments > 0) {
    const unchecked: string[] = [];
    if (library.checksRun.title < library.privateDocuments) {
      unchecked.push("titles");
    }
    if (library.checksRun.bodyText < library.privateDocuments) {
      unchecked.push("searchable bodies");
    }
    if (library.checksRun.ciphertext < library.privateDocuments) {
      unchecked.push("ciphertext");
    }
    if (unchecked.length > 0) {
      notes.push(
        `Some private records were summaries without ${unchecked.join(", ")}, so those checks did not run on them.`,
      );
    }
  }
  if (!unlocksSupplied && library.privateDocuments > 0) {
    notes.push(
      "What is unlocked right now was not supplied, so current exposure is unknown rather than none.",
    );
  }
  if (!attachmentsSupplied && library.privateDocuments > 0) {
    notes.push(
      "Attachments were not supplied, so whether takes on private entries are encrypted cannot be confirmed here.",
    );
  }
  if (!syncSupplied) {
    notes.push(
      "Sync destinations were not supplied, so where copies go cannot be confirmed here.",
    );
  }
  if (posture.declaredFields < 5) {
    notes.push(
      `App posture is only partly declared (${posture.declaredFields} of 5 fields), so the rest is unknown rather than off.`,
    );
  }

  const anythingChecked =
    documentsSupplied ||
    unlocksSupplied ||
    attachmentsSupplied ||
    syncSupplied ||
    posture.declaredFields > 0 ||
    passphrases.assessed + passphrases.unreadable > 0;
  const standing: PrivacyStanding = !anythingChecked
    ? "nothing-to-check"
    : attentionFindings > 0
      ? "needs-review"
      : noteFindings > 0
        ? "notes"
        : "sound";

  let headline: string;
  if (standing === "nothing-to-check") {
    headline = "Nothing supplied to check";
  } else if (standing === "needs-review") {
    headline = `Privacy needs a look — ${plural(attentionFindings, "finding", "findings")}`;
  } else if (standing === "notes") {
    headline = `Private shape holds, with ${plural(noteFindings, "note", "notes")}`;
  } else if (library.privateDocuments > 0) {
    headline = "Private entries stored as ciphertext";
  } else if (documentsSupplied) {
    headline = "No private entries in this library";
  } else {
    headline = "Nothing readable where it should not be";
  }

  const detailParts: string[] = [];
  if (documentsSupplied) {
    detailParts.push(
      library.countedDocuments === 0
        ? "The library supplied is empty."
        : `${plural(library.countedDocuments, "document", "documents")}: ${plural(library.privateDocuments, "private entry", "private entries")} and ${plural(library.plainDocuments, "plain document", "plain documents")}.`,
    );
    if (library.privateDocuments > 0 && library.cryptoUnsound === 0) {
      detailParts.push(
        "Every private entry carries encryption parameters in the accepted shape.",
      );
    }
  }
  if (unlocksSupplied) {
    detailParts.push(
      exposure.unlocked === 0
        ? "Nothing is unlocked."
        : `${plural(exposure.unlocked, "entry is", "entries are")} unlocked${exposure.pastDeadline > 0 ? `, ${exposure.pastDeadline} past the auto-lock time` : exposure.soonestDeadlineAt !== null ? `, next auto-lock in ${formatPrivacyDuration(exposure.soonestDeadlineAt - now)}` : ""}.`,
    );
  }
  if (attachmentsSupplied && attachments.total > 0) {
    detailParts.push(
      `${plural(attachments.total, "attachment", "attachments")}: ${attachments.encrypted} encrypted, ${attachments.plain} readable${attachments.encryptionUnknown > 0 ? `, ${attachments.encryptionUnknown} not recorded` : ""}.`,
    );
  }
  if (syncSupplied) {
    detailParts.push(
      sync.total === 0
        ? "No sync destination is configured; writing stays on this device."
        : `${plural(sync.total, "sync destination", "sync destinations")} on record.`,
    );
  }
  if (privateFindings > 0) {
    detailParts.push(
      `${plural(privateFindings, "finding concerns", "findings concern")} private entries and ${privateFindings === 1 ? "is" : "are"} counted without naming them.`,
    );
  }

  const hasCode = (code: PrivacyIssueCode): boolean =>
    collected.some((c) => c.entry.code === code);
  let suggestion: string | null = null;
  if (exposure.pastDeadline > 0) {
    suggestion = `Locking the ${plural(exposure.pastDeadline, "entry", "entries")} past the auto-lock time would end that exposure now.`;
  } else if (
    hasCode("private-plaintext-body") ||
    hasCode("private-title-not-redacted") ||
    hasCode("private-metadata-outside-envelope")
  ) {
    suggestion =
      "Re-saving the affected private entries from an unlocked copy would move the readable details back inside the encrypted envelope.";
  } else if (plainOnPrivate > 0) {
    suggestion = `Encrypting or removing the ${plural(plainOnPrivate, "readable attachment", "readable attachments")} on private entries would bring them under the same passphrase.`;
  } else if (
    hasCode("sync-plaintext-bundle") ||
    hasCode("sync-insecure-transport") ||
    hasCode("sync-credentials-plaintext") ||
    hasCode("sync-embedded-credentials")
  ) {
    suggestion =
      "Pointing sync at the encrypted bundle over HTTPS, with sign-in details in keystore-backed storage, would keep both writing and credentials unreadable in transit and at rest.";
  } else if (
    hasCode("private-crypto-missing") ||
    hasCode("private-crypto-malformed") ||
    hasCode("private-ciphertext-missing") ||
    hasCode("private-ciphertext-malformed")
  ) {
    suggestion =
      "Restoring the affected entries from an encrypted backup would replace records that cannot be opened as stored.";
  } else if (passphrases.weak > 0) {
    suggestion =
      "Changing a weak passphrase for a longer phrase would make offline guessing far slower; old backups keep the old passphrase.";
  } else if (exposure.noAutoLock > 0) {
    suggestion =
      "Turning auto-lock on would bound how long an unlocked entry stays readable.";
  }

  return {
    standing,
    headline,
    detail: detailParts.join(" "),
    suggestion,
    shortLabel:
      standing === "nothing-to-check"
        ? "Privacy · not checked"
        : standing === "needs-review"
          ? `Privacy · ${plural(attentionFindings, "finding", "findings")}`
          : standing === "notes"
            ? "Privacy · notes"
            : library.privateDocuments > 0
              ? `Private · ${plural(library.privateDocuments, "entry", "entries")}`
              : "Privacy · sound",
    library,
    exposure,
    attachments,
    sync,
    posture,
    passphrases,
    issueCounts,
    listedIssues,
    privateFindings,
    totalFindings: collected.length,
    attentionFindings,
    noteFindings,
    notes,
    thresholds,
    disclaimer: PRIVACY_HEALTH_DISCLAIMER,
    now,
  };
}

/** Alias in the summarize* style of the neighbouring health modules. */
export function summarizePrivacyHealth(
  input: PrivacyHealthInput = {},
  options: PrivacyHealthOptions = {},
): PrivacyHealthDescription {
  return describePrivacyHealth(input, options);
}
