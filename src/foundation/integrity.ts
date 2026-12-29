// VersoPad M10 foundation — document integrity checksums (lane 1/8).
//
// Purpose (docs/detailed/A-m10-m11.md A1/A2, D-architecture §3.2):
// migration and backup are only trustworthy if "the copy verifies"
// is a checkable fact, not a hope. This module provides:
//   - a domain-separated SHA-256 checksum over a document's stored
//     fields (works identically for plaintext and private/ciphertext
//     documents, because it hashes exactly what is stored);
//   - a collection manifest (per-document digests + a root digest)
//     so a migration/backup can prove nothing was lost, added, or
//     altered between two points in time;
//   - a structural inspection that REPORTS problems and never
//     repairs them (D §3.2 rule 6: no silent repair, migration
//     never deletes user content to make itself succeed).
//
// This is deliberately not a second copy of src/sync/bundle.ts
// hashDocument: that hash answers "are these two bundle documents
// interchangeable?" for import conflict classification. This one
// answers "is the stored record bit-for-bit what we checksummed?"
// and therefore includes timestamps and is versioned/domain-
// separated so a future field addition cannot collide with v1.
//
// Pure + async only where WebCrypto forces it. No storage access:
// callers own persistence of checksum records/manifests.

import { docJsonToText } from "../editor/text";
import type { DocumentMetadata, DocumentType } from "../contract";

export const CHECKSUM_ALGORITHM = "sha-256" as const;
export const CHECKSUM_VERSION = 1 as const;
export const MANIFEST_VERSION = 1 as const;

/** Title bound from the v3 contract (bridge MAX_TITLE_LENGTH). */
const MAX_TITLE_LENGTH = 500;
const DOCUMENT_TYPES: readonly string[] = [
  "song",
  "novel",
  "poem",
  "screenplay",
  "journal",
  "general",
];

/**
 * Deterministic JSON: object keys sorted, `undefined` object values
 * dropped (JSON semantics), array order preserved. Throws TypeError
 * on values JSON cannot represent unambiguously (bigint, function,
 * symbol, non-finite number, circular reference) instead of silently
 * hashing a lossy encoding — a checksum over an ambiguous encoding
 * would verify things it should not.
 */
export function canonicalJson(value: unknown): string {
  const seen = new Set<object>();
  const encode = (v: unknown): string => {
    if (v === null) return "null";
    switch (typeof v) {
      case "string":
      case "boolean":
        return JSON.stringify(v);
      case "number":
        if (!Number.isFinite(v)) {
          throw new TypeError(`canonicalJson: non-finite number ${v}`);
        }
        return JSON.stringify(v);
      case "object": {
        if (seen.has(v)) throw new TypeError("canonicalJson: circular value");
        seen.add(v);
        try {
          if (Array.isArray(v)) {
            return `[${v.map((item) => (item === undefined ? "null" : encode(item))).join(",")}]`;
          }
          const entries = Object.entries(v as Record<string, unknown>)
            .filter(([, val]) => val !== undefined)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
          return `{${entries
            .map(([k, val]) => `${JSON.stringify(k)}:${encode(val)}`)
            .join(",")}}`;
        } finally {
          seen.delete(v);
        }
      }
      default:
        throw new TypeError(`canonicalJson: unsupported type ${typeof v}`);
    }
  };
  return encode(value);
}

/** SHA-256 hex digest of a string (UTF-8) or raw bytes. */
export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      "sha256Hex: WebCrypto subtle is unavailable in this environment; " +
        "refusing to fall back to a weaker checksum",
    );
  }
  const bytes =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** The stored fields a document checksum covers. */
export interface DocumentChecksumInput {
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
  docType?: DocumentType | string;
  metadata?: DocumentMetadata | Record<string, unknown>;
  createdAt?: number;
  updatedAt?: number;
}

export interface DocumentChecksum {
  version: typeof CHECKSUM_VERSION;
  algorithm: typeof CHECKSUM_ALGORITHM;
  documentId: string;
  digest: string;
  /** UTF-8 byte length of the canonical payload that was hashed. */
  payloadBytes: number;
}

/**
 * Canonical payload for a document checksum. Fields are length-
 * prefixed (`name:byteLength:value`) so no field-boundary shift can
 * produce the same payload from different documents, and the whole
 * payload is domain-separated by a versioned header. Missing
 * docType/metadata normalize to the v3 defaults ("song"/{}) so a
 * pre-v3 record and its migrated form checksum identically — that
 * is what lets a migration prove it changed nothing but defaults.
 * Missing timestamps normalize to 0 and therefore DO differ from a
 * timestamped record; callers checksumming for migration comparison
 * should pass the same timestamp presence on both sides.
 */
export function documentChecksumPayload(doc: DocumentChecksumInput): string {
  const fields: Array<[string, string]> = [
    ["id", doc.id],
    ["title", doc.title],
    ["bodyJson", doc.bodyJson],
    ["bodyText", doc.bodyText],
    ["docType", doc.docType ?? "song"],
    ["metadata", canonicalJson(doc.metadata ?? {})],
    ["createdAt", String(doc.createdAt ?? 0)],
    ["updatedAt", String(doc.updatedAt ?? 0)],
  ];
  const encoder = new TextEncoder();
  const body = fields
    .map(([name, value]) => `${name}:${encoder.encode(value).length}:${value}`)
    .join("\n");
  return `versopad/document-checksum/v${CHECKSUM_VERSION}\n${body}`;
}

export async function computeDocumentChecksum(
  doc: DocumentChecksumInput,
): Promise<DocumentChecksum> {
  const payload = documentChecksumPayload(doc);
  return {
    version: CHECKSUM_VERSION,
    algorithm: CHECKSUM_ALGORITHM,
    documentId: doc.id,
    digest: await sha256Hex(payload),
    payloadBytes: new TextEncoder().encode(payload).length,
  };
}

export interface ChecksumVerification {
  ok: boolean;
  documentId: string;
  expectedDigest: string;
  actualDigest: string;
  /** Present when ok is false: which check failed, in plain terms. */
  reason?: "digest-mismatch" | "document-id-mismatch" | "unsupported-version";
}

export async function verifyDocumentChecksum(
  doc: DocumentChecksumInput,
  checksum: DocumentChecksum,
): Promise<ChecksumVerification> {
  const actual = await computeDocumentChecksum(doc);
  if (checksum.version !== CHECKSUM_VERSION || checksum.algorithm !== CHECKSUM_ALGORITHM) {
    return {
      ok: false,
      documentId: doc.id,
      expectedDigest: checksum.digest,
      actualDigest: actual.digest,
      reason: "unsupported-version",
    };
  }
  if (checksum.documentId !== doc.id) {
    return {
      ok: false,
      documentId: doc.id,
      expectedDigest: checksum.digest,
      actualDigest: actual.digest,
      reason: "document-id-mismatch",
    };
  }
  const ok = actual.digest === checksum.digest;
  return {
    ok,
    documentId: doc.id,
    expectedDigest: checksum.digest,
    actualDigest: actual.digest,
    ...(ok ? {} : { reason: "digest-mismatch" as const }),
  };
}

/* ------------------------------------------------------------------ */
/* Collection manifest: prove a whole library survived a move intact.  */
/* ------------------------------------------------------------------ */

export interface IntegrityManifestEntry {
  documentId: string;
  digest: string;
  payloadBytes: number;
}

export interface IntegrityManifest {
  version: typeof MANIFEST_VERSION;
  algorithm: typeof CHECKSUM_ALGORITHM;
  generatedAt: number;
  /** Sorted by documentId; duplicate ids are rejected at build time. */
  entries: IntegrityManifestEntry[];
  /** Digest over the sorted `id:digest` lines; changes if any entry does. */
  rootDigest: string;
}

async function manifestRootDigest(
  entries: readonly IntegrityManifestEntry[],
): Promise<string> {
  const lines = entries.map((e) => `${e.documentId}:${e.digest}`).join("\n");
  return sha256Hex(`versopad/integrity-manifest/v${MANIFEST_VERSION}\n${lines}`);
}

export async function buildIntegrityManifest(
  docs: readonly DocumentChecksumInput[],
  generatedAt: number = Date.now(),
): Promise<IntegrityManifest> {
  const seen = new Set<string>();
  for (const doc of docs) {
    if (seen.has(doc.id)) {
      throw new Error(`buildIntegrityManifest: duplicate document id "${doc.id}"`);
    }
    seen.add(doc.id);
  }
  const checksums = await Promise.all(docs.map(computeDocumentChecksum));
  const entries = checksums
    .map((c) => ({
      documentId: c.documentId,
      digest: c.digest,
      payloadBytes: c.payloadBytes,
    }))
    .sort((a, b) => (a.documentId < b.documentId ? -1 : a.documentId > b.documentId ? 1 : 0));
  return {
    version: MANIFEST_VERSION,
    algorithm: CHECKSUM_ALGORITHM,
    generatedAt,
    entries,
    rootDigest: await manifestRootDigest(entries),
  };
}

export interface IntegrityManifestReport {
  ok: boolean;
  matched: string[];
  mismatched: Array<{ documentId: string; expectedDigest: string; actualDigest: string }>;
  /** In the manifest, absent from the documents checked. */
  missing: string[];
  /** Present in the documents checked, absent from the manifest. */
  unexpected: string[];
  /** The manifest's own root digest matches its entries. */
  rootOk: boolean;
}

/**
 * Verify a set of documents against a manifest. `ok` requires every
 * manifest entry present and matching, no unexpected documents, and
 * an internally consistent root digest. Nothing is repaired or
 * dropped; the report names exactly what differs so the caller can
 * keep originals and surface it (D §3.2 rules 4 and 6).
 */
export async function verifyIntegrityManifest(
  docs: readonly DocumentChecksumInput[],
  manifest: IntegrityManifest,
): Promise<IntegrityManifestReport> {
  const expected = new Map(manifest.entries.map((e) => [e.documentId, e.digest]));
  const matched: string[] = [];
  const mismatched: IntegrityManifestReport["mismatched"] = [];
  const unexpected: string[] = [];
  const present = new Set<string>();

  for (const doc of docs) {
    present.add(doc.id);
    const expectedDigest = expected.get(doc.id);
    if (expectedDigest === undefined) {
      unexpected.push(doc.id);
      continue;
    }
    const actual = await computeDocumentChecksum(doc);
    if (actual.digest === expectedDigest) matched.push(doc.id);
    else mismatched.push({ documentId: doc.id, expectedDigest, actualDigest: actual.digest });
  }
  const missing = manifest.entries
    .map((e) => e.documentId)
    .filter((id) => !present.has(id));
  const rootOk =
    manifest.version === MANIFEST_VERSION &&
    (await manifestRootDigest(manifest.entries)) === manifest.rootDigest;

  matched.sort();
  missing.sort();
  unexpected.sort();
  mismatched.sort((a, b) => (a.documentId < b.documentId ? -1 : 1));
  return {
    ok: rootOk && mismatched.length === 0 && missing.length === 0 && unexpected.length === 0,
    matched,
    mismatched,
    missing,
    unexpected,
    rootOk,
  };
}

/* ------------------------------------------------------------------ */
/* Structural inspection: report, never repair.                        */
/* ------------------------------------------------------------------ */

export type IntegrityIssueCode =
  | "missing-id"
  | "title-too-long"
  | "unknown-doc-type"
  | "metadata-not-object"
  | "body-json-unparseable"
  | "body-text-mismatch"
  | "invalid-timestamps";

export interface IntegrityIssue {
  code: IntegrityIssueCode;
  severity: "error" | "warning";
  detail: string;
}

export interface DocumentIntegrityInspection {
  documentId: string;
  /** No error-severity issues. Warnings do not block opening. */
  ok: boolean;
  issues: IntegrityIssue[];
  /**
   * Checks that could not run (e.g. body checks on a private
   * document, whose stored body is ciphertext). Named explicitly so
   * "ok" is never mistaken for "fully checked".
   */
  skipped: string[];
}

/**
 * Inspect one stored document for structural problems. Read-only:
 * the input is never mutated and no field is "fixed". Private
 * documents (metadata.private === true, or `isPrivate` passed by a
 * caller that knows) skip body parse/text-derivation checks because
 * their stored bodyJson/bodyText are ciphertext, not ProseMirror
 * JSON — flagging them would be a false corruption alarm. Their
 * checksum (above) still covers the ciphertext exactly.
 */
export function inspectDocumentIntegrity(
  doc: DocumentChecksumInput & { isPrivate?: boolean },
): DocumentIntegrityInspection {
  const issues: IntegrityIssue[] = [];
  const skipped: string[] = [];
  const metadata = doc.metadata as Record<string, unknown> | undefined;
  const isPrivate = doc.isPrivate ?? metadata?.private === true;

  if (!doc.id || typeof doc.id !== "string") {
    issues.push({ code: "missing-id", severity: "error", detail: "Document has no id." });
  }
  if (typeof doc.title === "string" && doc.title.length > MAX_TITLE_LENGTH) {
    issues.push({
      code: "title-too-long",
      severity: "warning",
      detail: `Title is ${doc.title.length} characters (contract bound ${MAX_TITLE_LENGTH}).`,
    });
  }
  if (doc.docType !== undefined && !DOCUMENT_TYPES.includes(doc.docType)) {
    issues.push({
      code: "unknown-doc-type",
      severity: "warning",
      detail: `Unknown docType "${doc.docType}"; a newer version may have written it. Preserve it verbatim.`,
    });
  }
  if (
    doc.metadata !== undefined &&
    (typeof doc.metadata !== "object" || doc.metadata === null || Array.isArray(doc.metadata))
  ) {
    issues.push({
      code: "metadata-not-object",
      severity: "error",
      detail: "Metadata is present but is not an object.",
    });
  }
  const created = doc.createdAt;
  const updated = doc.updatedAt;
  if (
    (created !== undefined && (!Number.isFinite(created) || created < 0)) ||
    (updated !== undefined && (!Number.isFinite(updated) || updated < 0)) ||
    (created !== undefined && updated !== undefined && updated < created)
  ) {
    issues.push({
      code: "invalid-timestamps",
      severity: "warning",
      detail: `Timestamps look wrong (createdAt=${created}, updatedAt=${updated}).`,
    });
  }

  if (isPrivate) {
    skipped.push("body-json-parse", "body-text-derivation");
  } else {
    let parsed: unknown = null;
    let parseOk = true;
    try {
      parsed = JSON.parse(doc.bodyJson) as unknown;
    } catch {
      parseOk = false;
    }
    if (!parseOk || typeof parsed !== "object" || parsed === null) {
      issues.push({
        code: "body-json-unparseable",
        severity: "error",
        detail: "bodyJson is not a JSON document object. Keep the record untouched for recovery; do not overwrite it.",
      });
    } else {
      const derived = docJsonToText(doc.bodyJson);
      if (derived !== doc.bodyText) {
        issues.push({
          code: "body-text-mismatch",
          severity: "warning",
          detail:
            "Stored bodyText does not match the text derived from bodyJson. " +
            "bodyJson is authoritative; bodyText can be re-derived on next save.",
        });
      }
    }
  }

  return {
    documentId: doc.id,
    ok: !issues.some((i) => i.severity === "error"),
    issues,
    skipped,
  };
}
