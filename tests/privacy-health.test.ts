/*
 * Privacy health (wave 22, lane 8): descriptive audit over the
 * stored private shape, unlock exposure, attachments, sync
 * destinations, declared posture, and passphrase strength. The
 * properties under test are the ones a panel would rely on:
 *
 *   - A private entry is sound only when its stored shape matches
 *     what encryption produces: usable crypto parameters, redacted
 *     title, empty searchable body, nothing outside the envelope.
 *   - Nothing readable ever comes back: private ids/titles, body
 *     text, ciphertext, salt/IV, metadata values, take names, sync
 *     URLs, and stray passphrases are dropped, not echoed.
 *   - Unknown is not safe: a summary record without body fields
 *     leaves those checks not-run, and an omitted unlock list means
 *     exposure unknown, while an empty list means known-none.
 *   - Plain documents are a legitimate choice: counted, never
 *     flagged for being plain, never suggested into privacy.
 *   - Copy describes records and settings, never the writer: no
 *     score, grade, or at-risk/failed framing.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRIVACY_IDLE_UNLOCKED_MS,
  DEFAULT_PRIVACY_LONG_UNLOCKED_MS,
  PRIVACY_ISSUE_CODES,
  PRIVACY_PRIVATE_TITLE,
  classifyPrivacyTransport,
  describePrivacyDocument,
  describePrivacyHealth,
  formatPrivacyAge,
  formatPrivacyDuration,
  normalizePrivacyAttachment,
  normalizePrivacyAttachmentKind,
  normalizePrivacyCredentialStorage,
  normalizePrivacyDocument,
  normalizePrivacyPosture,
  normalizePrivacySyncDestination,
  normalizePrivacySyncKind,
  normalizePrivacyUnlock,
  parsePrivacyTime,
  privacyBase64ByteLength,
  privacyIssueLabel,
  resolvePrivacyHealthThresholds,
  summarizePrivacyHealth,
  summarizePrivacyPassphrases,
  type PrivacyDocumentInput,
} from "../src/foundation/privacyHealth";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;

function b64(bytes: number, seed = 7): string {
  let binary = "";
  for (let i = 0; i < bytes; i += 1) {
    binary += String.fromCharCode((seed + i * 31) % 256);
  }
  return btoa(binary);
}

function privateDoc(
  overrides: Partial<PrivacyDocumentInput> = {},
  seed = 7,
): PrivacyDocumentInput {
  return {
    id: `priv-${seed}`,
    title: PRIVACY_PRIVATE_TITLE,
    bodyJson: b64(96, seed),
    bodyText: "",
    wordCount: 0,
    docType: "journal",
    createdAt: NOW - 7 * 24 * HOUR,
    updatedAt: NOW - HOUR,
    metadata: {
      private: true,
      crypto: { salt: b64(16, seed), iv: b64(12, seed + 1), iterations: 210_000 },
    },
    ...overrides,
  };
}

function plainDoc(
  overrides: Partial<PrivacyDocumentInput> = {},
): PrivacyDocumentInput {
  return {
    id: "plain-1",
    title: "Bridge ideas",
    bodyJson: '{"type":"doc"}',
    bodyText: "words on the page",
    wordCount: 4,
    docType: "song",
    updatedAt: NOW - HOUR,
    metadata: { tags: ["draft"] },
    ...overrides,
  };
}

function codes(record: { issues: { code: string }[] }): string[] {
  return record.issues.map((entry) => entry.code);
}

describe("time, duration, and base64 shape", () => {
  it("parses the app's time spellings and rejects non-dates", () => {
    expect(parsePrivacyTime(NOW)).toBe(NOW);
    expect(parsePrivacyTime(new Date(NOW).toISOString())).toBe(NOW);
    expect(parsePrivacyTime(0)).toBeNull();
    expect(parsePrivacyTime("1234567890")).toBeNull();
    expect(parsePrivacyTime(null)).toBeNull();
  });

  it("formats ages and durations, unknown stays unknown", () => {
    expect(formatPrivacyAge(2 * HOUR)).toBe("2 hours ago");
    expect(formatPrivacyAge(null)).toBe("never");
    expect(formatPrivacyDuration(25 * MIN)).toBe("25 minutes");
    expect(formatPrivacyDuration(null)).toBe("unknown duration");
    expect(formatPrivacyDuration(-5)).toBe("unknown duration");
  });

  it("measures canonical base64 and rejects the rest", () => {
    expect(privacyBase64ByteLength(b64(16))).toBe(16);
    expect(privacyBase64ByteLength(b64(12))).toBe(12);
    expect(privacyBase64ByteLength(b64(1))).toBe(1);
    expect(privacyBase64ByteLength("")).toBeNull();
    expect(privacyBase64ByteLength("not base64!")).toBeNull();
    expect(privacyBase64ByteLength("abc")).toBeNull(); // length % 4
    expect(privacyBase64ByteLength("AB==")).toBeNull(); // non-canonical bits
    expect(privacyBase64ByteLength(42)).toBeNull();
    expect(privacyBase64ByteLength(null)).toBeNull();
  });
});

describe("thresholds and labels", () => {
  it("falls back defensively", () => {
    expect(resolvePrivacyHealthThresholds()).toEqual({
      longUnlockedMs: DEFAULT_PRIVACY_LONG_UNLOCKED_MS,
      idleUnlockedMs: DEFAULT_PRIVACY_IDLE_UNLOCKED_MS,
    });
    expect(
      resolvePrivacyHealthThresholds({ longUnlockedMs: -1, idleUnlockedMs: Number.NaN }),
    ).toEqual({
      longUnlockedMs: DEFAULT_PRIVACY_LONG_UNLOCKED_MS,
      idleUnlockedMs: DEFAULT_PRIVACY_IDLE_UNLOCKED_MS,
    });
    expect(resolvePrivacyHealthThresholds({ idleUnlockedMs: 5 * MIN }).idleUnlockedMs).toBe(5 * MIN);
  });

  it("labels every issue code exactly once", () => {
    expect(new Set(PRIVACY_ISSUE_CODES).size).toBe(PRIVACY_ISSUE_CODES.length);
    for (const code of PRIVACY_ISSUE_CODES) {
      expect(privacyIssueLabel(code)).not.toBe("Privacy note");
    }
  });
});

describe("document shape", () => {
  it("a well-formed private entry is sound and never listed by id", () => {
    const record = normalizePrivacyDocument(privateDoc());
    expect(record.isPrivate).toBe(true);
    expect(record.standing).toBe("private-sound");
    expect(record.cryptoShapeSound).toBe(true);
    expect(record.iterations).toBe(210_000);
    expect(record.ciphertextBytes).toBe(96);
    expect(record.id).toBeNull();
    expect(record.hasId).toBe(true);
    expect(record.issues).toEqual([]);
  });

  it("a plain document is counted, not judged", () => {
    const record = normalizePrivacyDocument(plainDoc());
    expect(record.standing).toBe("plain");
    expect(record.id).toBe("plain-1");
    expect(record.cryptoShapeSound).toBeNull();
    expect(record.issues).toEqual([]);
    const described = describePrivacyDocument(plainDoc());
    expect(described.headline).toBe("Plain document");
    expect(described.suggestion).toBeNull();
  });

  it("flags readable title, body, word count, and outside metadata", () => {
    const record = normalizePrivacyDocument(
      privateDoc({
        title: "My secret title",
        bodyText: "readable words here",
        wordCount: 3,
        metadata: {
          private: true,
          crypto: { salt: b64(16), iv: b64(12), iterations: 210_000 },
          tags: ["diary"],
          folder: "Personal",
          customNote: "x",
        },
      }),
    );
    expect(codes(record)).toEqual(
      expect.arrayContaining([
        "private-title-not-redacted",
        "private-plaintext-body",
        "private-word-count-visible",
        "private-metadata-outside-envelope",
      ]),
    );
    expect(record.standing).toBe("private-needs-review");
    expect(record.outsideEnvelopeFields).toEqual(["tags", "folder"]);
    expect(record.outsideEnvelopeFieldCount).toBe(3);
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("My secret title");
    expect(serialized).not.toContain("readable words");
    expect(serialized).not.toContain("diary");
    expect(serialized).not.toContain("Personal");
    expect(serialized).not.toContain("customNote");
  });

  it("flags missing and malformed crypto parameters", () => {
    expect(codes(normalizePrivacyDocument(privateDoc({ metadata: { private: true } })))).toContain(
      "private-crypto-missing",
    );
    const malformed = normalizePrivacyDocument(
      privateDoc({
        metadata: {
          private: true,
          crypto: { salt: b64(8), iv: "nope", iterations: 210_000 },
        },
      }),
    );
    expect(codes(malformed)).toContain("private-crypto-malformed");
    expect(malformed.cryptoShapeSound).toBe(false);
    expect(malformed.issues[0]?.detail).toContain("salt");
  });

  it("flags iteration counts the decrypt path would refuse", () => {
    for (const iterations of [1_000, 209_999, 2_000_001]) {
      const record = normalizePrivacyDocument(
        privateDoc({
          metadata: {
            private: true,
            crypto: { salt: b64(16), iv: b64(12), iterations },
          },
        }),
      );
      expect(codes(record)).toContain("private-iterations-out-of-range");
    }
    const atCeiling = normalizePrivacyDocument(
      privateDoc({
        metadata: {
          private: true,
          crypto: { salt: b64(16), iv: b64(12), iterations: 2_000_000 },
        },
      }),
    );
    expect(atCeiling.cryptoShapeSound).toBe(true);
  });

  it("flags missing and malformed ciphertext", () => {
    expect(codes(normalizePrivacyDocument(privateDoc({ bodyJson: "" })))).toContain(
      "private-ciphertext-missing",
    );
    expect(
      codes(normalizePrivacyDocument(privateDoc({ bodyJson: '{"type":"doc"}' }))),
    ).toContain("private-ciphertext-malformed");
    // Valid base64 but shorter than a GCM tag cannot be an envelope.
    expect(codes(normalizePrivacyDocument(privateDoc({ bodyJson: b64(8) })))).toContain(
      "private-ciphertext-malformed",
    );
  });

  it("notes crypto parameters left on a plain document", () => {
    const record = normalizePrivacyDocument(
      plainDoc({
        metadata: {
          crypto: { salt: b64(16), iv: b64(12), iterations: 210_000 },
        },
      }),
    );
    expect(record.isPrivate).toBe(false);
    expect(record.standing).toBe("plain-notes");
    expect(codes(record)).toContain("crypto-metadata-on-plain-document");
    expect(record.iterations).toBeNull();
  });

  it("a summary record leaves body checks not-run, never passed", () => {
    const summary: PrivacyDocumentInput = {
      id: "priv-summary",
      title: PRIVACY_PRIVATE_TITLE,
      wordCount: 0,
      docType: "journal",
      metadata: {
        private: true,
        crypto: { salt: b64(16), iv: b64(12), iterations: 210_000 },
      },
    };
    const described = describePrivacyDocument(summary);
    expect(described.checks.bodyTextChecked).toBe(false);
    expect(described.checks.ciphertextChecked).toBe(false);
    expect(described.detail).toContain("Not checked");
    expect(described.detail).toContain("searchable body");
  });

  it("the private flag alone decides, even with damaged metadata", () => {
    const record = normalizePrivacyDocument({
      id: "x",
      metadata: { private: true, crypto: null },
    });
    expect(record.isPrivate).toBe(true);
    expect(record.id).toBeNull();
    expect(codes(record)).toContain("private-crypto-missing");
  });

  it("corrupt records degrade and never throw", () => {
    for (const bad of [null, undefined, 42, "doc", []] as unknown[]) {
      const record = normalizePrivacyDocument(bad as PrivacyDocumentInput);
      expect(record.standing).toBe("unknown");
      expect(codes(record)).toContain("unreadable-record");
    }
    expect(codes(normalizePrivacyDocument({}))).toContain("missing-id");
  });
});

describe("unlock exposure", () => {
  it("within deadline is quiet; past deadline is attention", () => {
    const within = normalizePrivacyUnlock(
      {
        documentId: "priv-7",
        unlockedAt: NOW - 2 * MIN,
        lastActivityAt: NOW - MIN,
        deadlineAt: NOW + 3 * MIN,
      },
      { now: NOW },
    );
    expect(within.state).toBe("within-deadline");
    expect(within.remainingMs).toBe(3 * MIN);
    expect(within.issues).toEqual([]);
    expect(within.documentId).toBeNull();

    const past = normalizePrivacyUnlock(
      {
        documentId: "priv-7",
        unlockedAt: NOW - HOUR,
        lastActivityAt: NOW - 55 * MIN,
        deadlineAt: NOW - 50 * MIN,
      },
      { now: NOW },
    );
    expect(past.state).toBe("past-deadline");
    expect(codes(past)).toContain("unlocked-past-deadline");
    // Past-deadline already says it; no redundant idle note.
    expect(codes(past)).not.toContain("unlocked-idle");
    expect(past.issues[0]?.severity).toBe("attention");
  });

  it("explicit null deadline is auto-lock off; absent is unknown", () => {
    const off = normalizePrivacyUnlock(
      { documentId: "p", unlockedAt: NOW - MIN, deadlineAt: null },
      { now: NOW },
    );
    expect(off.state).toBe("no-auto-lock");
    expect(codes(off)).toContain("unlocked-without-auto-lock");

    const unknown = normalizePrivacyUnlock(
      { documentId: "p", unlockedAt: NOW - MIN },
      { now: NOW },
    );
    expect(unknown.state).toBe("deadline-unknown");
    expect(unknown.autoLockOff).toBe(false);
    expect(unknown.issues).toEqual([]);
  });

  it("notes idle and long unlocks descriptively", () => {
    const record = normalizePrivacyUnlock(
      {
        documentId: "p",
        unlockedAt: NOW - 2 * HOUR,
        lastActivityAt: NOW - 40 * MIN,
        deadlineAt: NOW + HOUR,
      },
      { now: NOW },
    );
    expect(codes(record)).toEqual(
      expect.arrayContaining(["unlocked-idle", "unlocked-long"]),
    );
    expect(record.issues.every((i) => i.severity === "note")).toBe(true);
  });

  it("drops stray plaintext and passphrases unread", () => {
    const record = normalizePrivacyUnlock(
      {
        documentId: "p",
        unlockedAt: NOW - MIN,
        deadlineAt: NOW + MIN,
        // @ts-expect-error deliberate stray secret
        passphrase: "hunter2-secret",
        plaintext: "dear diary",
      },
      { now: NOW },
    );
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("hunter2");
    expect(serialized).not.toContain("dear diary");
  });
});

describe("attachments", () => {
  it("normalizes kinds and the encryption flag tri-state", () => {
    expect(normalizePrivacyAttachmentKind("voice-take")).toBe("take");
    expect(normalizePrivacyAttachmentKind("Beat")).toBe("beat");
    expect(normalizePrivacyAttachmentKind("photo")).toBe("unknown");
    expect(normalizePrivacyAttachment({ encrypted: true }).encrypted).toBe(true);
    expect(normalizePrivacyAttachment({ encryption: { salt: "x" } }).encrypted).toBe(true);
    expect(normalizePrivacyAttachment({ encrypted: false }).encrypted).toBe(false);
    expect(normalizePrivacyAttachment({}).encrypted).toBeNull();
    // Id withheld until a library proves the document plain.
    expect(normalizePrivacyAttachment({ id: "t-1" }).id).toBeNull();
    expect(normalizePrivacyAttachment({ id: "t-1" }).hasId).toBe(true);
  });
});

describe("sync destinations", () => {
  it("classifies transport without retaining the address", () => {
    expect(classifyPrivacyTransport("https://cloud.example.com/dav/").transport).toBe("https");
    expect(classifyPrivacyTransport("http://localhost:8090/").transport).toBe("http-localhost");
    expect(classifyPrivacyTransport("http://127.0.0.1:8090/").transport).toBe("http-localhost");
    expect(classifyPrivacyTransport("http://cloud.example.com/dav/").transport).toBe("http");
    expect(classifyPrivacyTransport("not a url").transport).toBe("unknown");
    expect(
      classifyPrivacyTransport("https://user:secret@cloud.example.com/").hasEmbeddedCredentials,
    ).toBe(true);
  });

  it("normalizes kinds and credential storage synonyms", () => {
    expect(normalizePrivacySyncKind("Nextcloud WebDAV")).toBe("webdav");
    expect(normalizePrivacySyncKind("google-drive")).toBe("drive");
    expect(normalizePrivacySyncKind("carrier-pigeon")).toBe("unknown");
    expect(normalizePrivacyCredentialStorage("secure-store")).toBe("keystore");
    expect(normalizePrivacyCredentialStorage("localStorage")).toBe("plaintext");
    expect(normalizePrivacyCredentialStorage(undefined)).toBe("unknown");
  });

  it("a sound destination is quiet and its URL never comes back", () => {
    const record = normalizePrivacySyncDestination({
      kind: "webdav",
      url: "https://cloud.example.com/remote.php/dav/files/jane/",
      configured: true,
      enabled: true,
      encryptedBundle: true,
      credentialStorage: "keystore",
    });
    expect(record.issues).toEqual([]);
    expect(JSON.stringify(record)).not.toContain("example.com");
    expect(JSON.stringify(record)).not.toContain("jane");
  });

  it("flags plaintext bundle, plain HTTP, embedded and readable credentials", () => {
    const record = normalizePrivacySyncDestination({
      kind: "webdav",
      url: "http://user:secret@cloud.example.com/dav/",
      configured: true,
      enabled: true,
      encryptedBundle: false,
      credentialStorage: "plaintext",
    });
    expect(codes(record)).toEqual(
      expect.arrayContaining([
        "sync-plaintext-bundle",
        "sync-insecure-transport",
        "sync-embedded-credentials",
        "sync-credentials-plaintext",
      ]),
    );
    expect(JSON.stringify(record)).not.toContain("secret");
    expect(JSON.stringify(record)).not.toContain("example.com");
  });

  it("unknown encryption and credential storage are notes, not assumed safe", () => {
    const record = normalizePrivacySyncDestination({
      kind: "dropbox",
      configured: true,
      enabled: true,
    });
    expect(codes(record)).toEqual(
      expect.arrayContaining(["sync-encryption-unknown", "sync-credentials-unknown"]),
    );
  });

  it("localhost HTTP and memory-only credentials are not attention", () => {
    const record = normalizePrivacySyncDestination({
      kind: "pocketbase",
      url: "http://localhost:8090/",
      configured: true,
      enabled: true,
      encryptedBundle: true,
      credentialStorage: "memory",
    });
    expect(codes(record)).toEqual(["sync-credentials-memory-only"]);
    expect(record.issues[0]?.severity).toBe("note");
  });
});

describe("posture and passphrase assessments", () => {
  it("declared-on posture is stated; absent stays unknown", () => {
    const posture = normalizePrivacyPosture({
      analyticsEnabled: false,
      adsEnabled: false,
      trackingEnabled: false,
      androidAutoBackupEnabled: false,
      microphonePermission: "on-request",
    });
    expect(posture.declaredFields).toBe(5);
    expect(posture.issues).toEqual([]);

    const partial = normalizePrivacyPosture({ analyticsEnabled: true });
    expect(partial.declaredFields).toBe(1);
    expect(partial.adsEnabled).toBeNull();
    expect(codes(partial)).toContain("analytics-declared");
  });

  it("summarizes scores only, weak is a note", () => {
    const summary = summarizePrivacyPassphrases([
      { score: 0 },
      { score: 1 },
      { score: 2 },
      { score: 4 },
      { score: 9 },
      {},
    ]);
    expect(summary.assessed).toBe(4);
    expect(summary.unreadable).toBe(2);
    expect(summary.weak).toBe(2);
    expect(summary.fair).toBe(1);
    expect(summary.strong).toBe(1);
    expect(summary.weakestScore).toBe(0);
    expect(codes(summary)).toContain("weak-passphrase-assessment");
    expect(summarizePrivacyPassphrases(null).assessed).toBe(0);
  });
});

describe("whole picture", () => {
  const soundInput = () => ({
    documents: [privateDoc({}, 7), privateDoc({}, 101), plainDoc()],
    unlocks: [],
    attachments: [
      { id: "take-1", documentId: "priv-7", kind: "take", encrypted: true },
      { id: "take-2", documentId: "plain-1", kind: "take", encrypted: false },
    ],
    syncDestinations: [
      {
        kind: "webdav",
        url: "https://cloud.example.com/dav/",
        configured: true,
        enabled: true,
        encryptedBundle: true,
        credentialStorage: "keystore",
      },
    ],
    posture: {
      analyticsEnabled: false,
      adsEnabled: false,
      trackingEnabled: false,
      androidAutoBackupEnabled: false,
      microphonePermission: "on-request",
    },
    passphraseAssessments: [{ score: 3 }],
  });

  it("a sound library reads sound, with counts a panel can render", () => {
    const health = describePrivacyHealth(soundInput(), { now: NOW });
    expect(health.standing).toBe("sound");
    expect(health.headline).toBe("Private entries stored as ciphertext");
    expect(health.suggestion).toBeNull();
    expect(health.library.privateDocuments).toBe(2);
    expect(health.library.plainDocuments).toBe(1);
    expect(health.library.privateSound).toBe(2);
    expect(health.library.cryptoSound).toBe(2);
    expect(health.library.weakestIterations).toBe(210_000);
    expect(health.exposure.unlocked).toBe(0);
    expect(health.attachments.onPrivateDocument).toBe(1);
    expect(health.sync.https).toBe(1);
    expect(health.totalFindings).toBe(0);
    expect(health.notes).toEqual([]);
    expect(health.detail).toContain("Nothing is unlocked");
  });

  it("nothing supplied is nothing-to-check, not sound", () => {
    const health = describePrivacyHealth({}, { now: NOW });
    expect(health.standing).toBe("nothing-to-check");
    expect(health.library.supplied).toBe(false);
    expect(health.exposure.supplied).toBe(false);
    expect(health.notes.length).toBeGreaterThan(0);
  });

  it("omitted unlocks mean exposure unknown; empty means none", () => {
    const omitted = describePrivacyHealth(
      { documents: [privateDoc()] },
      { now: NOW },
    );
    expect(omitted.exposure.supplied).toBe(false);
    expect(omitted.notes.join(" ")).toContain("exposure is unknown");

    const empty = describePrivacyHealth(
      { documents: [privateDoc()], unlocks: [] },
      { now: NOW },
    );
    expect(empty.exposure.supplied).toBe(true);
    expect(empty.notes.join(" ")).not.toContain("exposure is unknown");
  });

  it("private findings are counted but never listed", () => {
    const health = describePrivacyHealth(
      {
        documents: [
          privateDoc({ title: "Readable secret", bodyText: "plain words" }),
          plainDoc({
            metadata: {
              crypto: { salt: b64(16), iv: b64(12), iterations: 210_000 },
            },
          }),
        ],
        unlocks: [],
        syncDestinations: [],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("needs-review");
    expect(health.privateFindings).toBe(2);
    expect(health.listedIssues.map((i) => i.code)).toEqual([
      "crypto-metadata-on-plain-document",
    ]);
    expect(health.listedIssues[0]?.subjectId).toBe("plain-1");
    const serialized = JSON.stringify(health);
    expect(serialized).not.toContain("Readable secret");
    expect(serialized).not.toContain("plain words");
    expect(serialized).not.toContain("priv-7");
    expect(health.suggestion).toContain("inside the encrypted envelope");
  });

  it("duplicate copies are excluded from totals, first copy wins", () => {
    const health = describePrivacyHealth(
      {
        documents: [privateDoc({}, 7), privateDoc({}, 7), plainDoc(), plainDoc()],
        unlocks: [],
        syncDestinations: [],
      },
      { now: NOW },
    );
    expect(health.library.countedDocuments).toBe(2);
    expect(health.library.duplicateCopies).toBe(2);
    expect(health.library.privateDocuments).toBe(1);
    expect(
      health.issueCounts.find((c) => c.code === "duplicate-id")?.findings,
    ).toBe(2);
  });

  it("detects reused salt, and reused salt+IV more strongly", () => {
    const sameSalt = describePrivacyHealth(
      {
        documents: [
          privateDoc({}, 7),
          privateDoc(
            {
              metadata: {
                private: true,
                crypto: { salt: b64(16, 7), iv: b64(12, 55), iterations: 210_000 },
              },
            },
            101,
          ),
        ],
      },
      { now: NOW },
    );
    expect(sameSalt.library.reusedSaltDocuments).toBe(1);
    expect(sameSalt.library.reusedSaltAndIvDocuments).toBe(0);
    expect(
      sameSalt.issueCounts.find((c) => c.code === "reused-salt")?.severity,
    ).toBe("note");

    const samePair = describePrivacyHealth(
      {
        documents: [
          privateDoc({}, 7),
          privateDoc(
            {
              metadata: {
                private: true,
                crypto: { salt: b64(16, 7), iv: b64(12, 8), iterations: 210_000 },
              },
            },
            101,
          ),
        ],
      },
      { now: NOW },
    );
    expect(samePair.library.reusedSaltAndIvDocuments).toBe(1);
    expect(samePair.standing).toBe("needs-review");
    // Salt/IV values themselves never come back.
    expect(JSON.stringify(samePair)).not.toContain(b64(16, 7));
  });

  it("past-deadline unlocks drive the suggestion; duplicates excluded", () => {
    const health = describePrivacyHealth(
      {
        documents: [privateDoc({}, 7)],
        unlocks: [
          {
            documentId: "priv-7",
            unlockedAt: NOW - HOUR,
            lastActivityAt: NOW - 55 * MIN,
            deadlineAt: NOW - 50 * MIN,
          },
          {
            documentId: "priv-7",
            unlockedAt: NOW - HOUR,
            deadlineAt: NOW - 50 * MIN,
          },
        ],
        syncDestinations: [],
      },
      { now: NOW },
    );
    expect(health.exposure.unlocked).toBe(1);
    expect(health.exposure.duplicateUnlocks).toBe(1);
    expect(health.exposure.pastDeadline).toBe(1);
    expect(health.suggestion).toContain("Locking the 1 entry");
    expect(JSON.stringify(health)).not.toContain("priv-7");
  });

  it("session-wide auto-lock off settles deadline-less unlocks", () => {
    const health = describePrivacyHealth(
      {
        documents: [privateDoc()],
        unlocks: [{ documentId: "priv-7", unlockedAt: NOW - MIN }],
        autoLockMs: null,
        syncDestinations: [],
      },
      { now: NOW },
    );
    expect(health.exposure.autoLock).toBe("off");
    expect(health.exposure.noAutoLock).toBe(1);
    expect(health.exposure.deadlineUnknown).toBe(0);
    expect(health.suggestion).toContain("auto-lock on");
  });

  it("unlocks for plain and unknown documents are noted", () => {
    const health = describePrivacyHealth(
      {
        documents: [plainDoc()],
        unlocks: [
          { documentId: "plain-1", unlockedAt: NOW - MIN, deadlineAt: NOW + MIN },
          { documentId: "ghost", unlockedAt: NOW - MIN, deadlineAt: NOW + MIN },
        ],
        syncDestinations: [],
      },
      { now: NOW },
    );
    expect(health.exposure.forPlainDocument).toBe(1);
    expect(health.exposure.forUnknownDocument).toBe(1);
    expect(JSON.stringify(health)).not.toContain("ghost");
  });

  it("attachment mismatches: readable on private is attention", () => {
    const health = describePrivacyHealth(
      {
        documents: [privateDoc({}, 7), plainDoc()],
        unlocks: [],
        attachments: [
          { id: "t-plain", documentId: "priv-7", kind: "take", encrypted: false },
          { id: "t-unknown", documentId: "priv-7", kind: "take" },
          { id: "t-enc", documentId: "plain-1", kind: "beat", encrypted: true },
          { id: "t-ghost", documentId: "ghost", kind: "take", encrypted: true },
        ],
        syncDestinations: [],
      },
      { now: NOW },
    );
    expect(health.attachments.plainOnPrivateDocument).toBe(1);
    expect(health.attachments.unknownEncryptionOnPrivateDocument).toBe(1);
    expect(health.attachments.encryptedOnPlainDocument).toBe(1);
    expect(health.attachments.forUnknownDocument).toBe(1);
    expect(health.standing).toBe("needs-review");
    expect(health.suggestion).toContain("readable attachment");
    // Private-side attachment ids are never listed; plain-side may be.
    const listedIds = health.listedIssues.map((i) => i.subjectId);
    expect(listedIds).not.toContain("t-plain");
    expect(listedIds).toContain("t-enc");
  });

  it("no sync destination is the local-only default, not a finding", () => {
    const health = describePrivacyHealth(
      { documents: [plainDoc()], unlocks: [], syncDestinations: [] },
      { now: NOW },
    );
    expect(health.sync.total).toBe(0);
    expect(health.detail).toContain("stays on this device");
    expect(health.issueCounts).toEqual([]);
  });

  it("listed issues are capped; counts stay complete", () => {
    const destinations = Array.from({ length: 12 }, () => ({
      kind: "webdav",
      url: "http://cloud.example.com/dav/",
      configured: true,
      enabled: true,
      encryptedBundle: true,
      credentialStorage: "keystore",
    }));
    const health = describePrivacyHealth(
      { syncDestinations: destinations },
      { now: NOW, maxListedIssues: 3 },
    );
    expect(health.listedIssues).toHaveLength(3);
    expect(
      health.issueCounts.find((c) => c.code === "sync-insecure-transport")
        ?.findings,
    ).toBe(12);
    expect(health.attentionFindings).toBe(12);
  });

  it("copy never grades the writer or pushes plain work private", () => {
    const health = describePrivacyHealth(soundInput(), { now: NOW });
    const copy = `${health.headline} ${health.detail} ${health.suggestion ?? ""} ${health.disclaimer}`;
    expect(copy).not.toMatch(/at risk|failed|overdue|score|grade/i);
    expect(copy).not.toMatch(/make .* private/i);
  });

  it("summarize alias matches describe, corrupt input never throws", () => {
    const viaAlias = summarizePrivacyHealth(soundInput(), { now: NOW });
    expect(viaAlias.standing).toBe("sound");
    for (const bad of [null, 42, "x", []] as unknown[]) {
      const health = describePrivacyHealth(
        bad as Parameters<typeof describePrivacyHealth>[0],
        { now: NOW },
      );
      expect(health.standing).toBe("nothing-to-check");
    }
    const corrupt = describePrivacyHealth(
      {
        documents: [null, 42] as unknown as PrivacyDocumentInput[],
        unlocks: [null] as never[],
        attachments: ["x"] as never[],
        syncDestinations: [null] as never[],
      },
      { now: NOW },
    );
    expect(corrupt.library.unreadableRecords).toBe(2);
    expect(corrupt.exposure.unreadableRecords).toBe(1);
    expect(corrupt.attachments.unreadableRecords).toBe(1);
    expect(corrupt.sync.unreadableRecords).toBe(1);
    expect(corrupt.standing).toBe("needs-review");
  });
});
