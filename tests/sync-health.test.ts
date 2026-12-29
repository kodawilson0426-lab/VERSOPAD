/*
 * Sync health (wave 24, lane 8): descriptive layer over per-target
 * sync state — setup/sign-in, last-sync freshness, remote-token
 * agreement, pending local changes, conflicts, and attempt
 * history. The properties under test are the ones a panel would
 * rely on:
 *
 *   - The remote axis and the local axis are separate: a moved
 *     remote outranks local pending (download first), and an
 *     unchecked remote is never reported as "in step".
 *   - Tokens, device ids, URLs, setup text, and raw error
 *     messages are compared or counted, never echoed back.
 *   - Private documents count toward pending changes but their
 *     titles are never listed.
 *   - Corrupt records degrade field-by-field, are counted as
 *     unreadable/unknown, and never throw.
 *   - Copy is descriptive: ages and counts, no score, no
 *     overdue/failed/at-risk framing.
 */
import { describe, expect, it } from "vitest";
import {
  SYNC_CLOCK_SKEW_TOLERANCE_MS,
  classifySyncError,
  describeSyncHealth,
  describeSyncTarget,
  formatSyncAge,
  formatSyncAgeShort,
  formatSyncDuration,
  formatSyncSize,
  normalizeSyncAttemptOutcome,
  normalizeSyncDirection,
  normalizeSyncTarget,
  normalizeSyncTargetId,
  parseSyncTime,
  resolveSyncThresholds,
  summarizeSyncAttempts,
  syncErrorKindGuidance,
  syncErrorKindLabel,
  syncFreshnessBand,
  syncFreshnessBandLabel,
  syncRemoteAgreementLabel,
  syncTargetLabel,
  type SyncLibraryDocumentInput,
  type SyncTargetInput,
} from "../src/foundation/syncHealth";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function doc(
  overrides: Partial<SyncLibraryDocumentInput> = {},
): SyncLibraryDocumentInput {
  return {
    id: "doc-1",
    title: "First Song",
    createdAt: NOW - 90 * DAY,
    updatedAt: NOW - 40 * DAY,
    wordCount: 400,
    ...overrides,
  };
}

/** A healthy WebDAV target, synced 3 hours ago, probe in step. */
function webdav(overrides: SyncTargetInput = {}): SyncTargetInput {
  return {
    target: "webdav",
    configured: true,
    connected: true,
    state: {
      deviceId: "device-secret-id",
      lastSyncAt: NOW - 3 * HOUR,
      remoteEtag: '"etag-abc"',
      remoteLastModified: new Date(NOW - 3 * HOUR).toUTCString(),
    },
    remote: {
      exists: true,
      etag: '"etag-abc"',
      lastModified: new Date(NOW - 3 * HOUR).toUTCString(),
      size: 48_000,
      probedAt: NOW - MIN,
    },
    ...overrides,
  };
}

/** A healthy Drive target in ProviderSyncState/ProviderRemoteInfo shape. */
function drive(overrides: SyncTargetInput = {}): SyncTargetInput {
  return {
    providerId: "google-drive",
    configured: true,
    connected: true,
    state: {
      providerId: "google-drive",
      deviceId: "device-secret-id",
      lastSyncAt: NOW - 2 * DAY,
      remoteVersionToken: "version:md5-123",
      remoteFileId: "drive-file-id",
    },
    remote: {
      exists: true,
      versionToken: "version:md5-123",
      fileId: "drive-file-id",
      modifiedAt: new Date(NOW - 2 * DAY).toISOString(),
      size: 51_000,
    },
    ...overrides,
  };
}

describe("parseSyncTime / formatting", () => {
  it("reads epoch ms, ISO strings, HTTP dates, and Dates", () => {
    expect(parseSyncTime(NOW)).toBe(NOW);
    expect(parseSyncTime(new Date(NOW).toISOString())).toBe(NOW);
    expect(parseSyncTime(new Date(NOW).toUTCString())).toBe(NOW);
    expect(parseSyncTime(new Date(NOW))).toBe(NOW);
  });

  it("rejects unset sentinels and non-dates instead of guessing", () => {
    expect(parseSyncTime(0)).toBeNull();
    expect(parseSyncTime(-5)).toBeNull();
    expect(parseSyncTime("12345")).toBeNull();
    expect(parseSyncTime("versopad-library.versopad-backup")).toBeNull();
    expect(parseSyncTime(null)).toBeNull();
    expect(parseSyncTime(undefined)).toBeNull();
    expect(parseSyncTime(Number.NaN)).toBeNull();
  });

  it("formats ages, durations, and sizes in writer terms", () => {
    expect(formatSyncAge(null)).toBe("never");
    expect(formatSyncAge(30_000)).toBe("just now");
    expect(formatSyncAge(3 * HOUR)).toBe("3 hours ago");
    expect(formatSyncAge(-2 * HOUR)).toBe("in 2 hours");
    expect(formatSyncAgeShort(5 * MIN)).toBe("5m ago");
    expect(formatSyncAgeShort(null)).toBe("never");
    expect(formatSyncDuration(90 * MIN)).toBe("2 hours");
    expect(formatSyncSize(812)).toBe("812 B");
    expect(formatSyncSize(48_000)).toContain("KB");
    expect(formatSyncSize(null)).toBe("unknown size");
  });
});

describe("normalizeSyncTargetId", () => {
  it("folds the app's ids and names onto the six kinds", () => {
    expect(normalizeSyncTargetId("webdav")).toBe("webdav");
    expect(normalizeSyncTargetId("Nextcloud")).toBe("webdav");
    expect(normalizeSyncTargetId("google-drive")).toBe("google-drive");
    expect(normalizeSyncTargetId("Google Drive")).toBe("google-drive");
    expect(normalizeSyncTargetId("dropbox")).toBe("dropbox");
    expect(normalizeSyncTargetId("firebase")).toBe("firebase");
    expect(normalizeSyncTargetId("pocketbase")).toBe("pocketbase");
  });

  it("is honestly unknown for anything else", () => {
    expect(normalizeSyncTargetId("icloud")).toBe("unknown");
    expect(normalizeSyncTargetId("")).toBe("unknown");
    expect(normalizeSyncTargetId(42)).toBe("unknown");
    expect(normalizeSyncTargetId(null)).toBe("unknown");
    expect(syncTargetLabel("webdav")).toBe("your server");
    expect(syncTargetLabel("unknown")).toBe("sync place");
  });
});

describe("sync freshness bands", () => {
  it("bands ages with inclusive boundaries", () => {
    expect(syncFreshnessBand(null)).toBe("never");
    expect(syncFreshnessBand(0)).toBe("current");
    expect(syncFreshnessBand(DAY)).toBe("current");
    expect(syncFreshnessBand(DAY + 1)).toBe("recent");
    expect(syncFreshnessBand(7 * DAY)).toBe("recent");
    expect(syncFreshnessBand(30 * DAY)).toBe("aging");
    expect(syncFreshnessBand(31 * DAY)).toBe("stale");
  });

  it("tolerates small clock skew, flags real future stamps", () => {
    expect(syncFreshnessBand(-SYNC_CLOCK_SKEW_TOLERANCE_MS)).toBe("current");
    expect(syncFreshnessBand(-SYNC_CLOCK_SKEW_TOLERANCE_MS - 1)).toBe("future");
    expect(syncFreshnessBandLabel("never")).toBe("Never synced");
  });

  it("resolves thresholds defensively and monotonically", () => {
    const resolved = resolveSyncThresholds({
      currentWithinMs: 10 * DAY,
      recentWithinMs: Number.NaN,
      agingWithinMs: -1,
    });
    expect(resolved.currentWithinMs).toBe(10 * DAY);
    expect(resolved.recentWithinMs).toBe(10 * DAY);
    expect(resolved.agingWithinMs).toBe(30 * DAY);
    expect(syncFreshnessBand(5 * DAY, resolved)).toBe("current");
  });
});

describe("classifySyncError", () => {
  it("folds all three app error vocabularies onto writer kinds", () => {
    const cases: Array<[string, string]> = [
      ["SETUP_NEEDED", "setup-needed"],
      ["NOT_CONNECTED", "not-connected"],
      ["NO_CREDENTIALS", "not-connected"],
      ["AUTH_FAILED", "auth"],
      ["INSECURE_URL", "insecure-url"],
      ["NOT_FOUND", "not-found"],
      ["CONFLICT", "conflict"],
      ["DECRYPT_FAILED", "passphrase"],
      ["UNSUPPORTED_VERSION", "unsupported-version"],
      ["INVALID_INPUT", "invalid-input"],
      ["INVALID_BUNDLE", "invalid-input"],
      ["NETWORK_ERROR", "network"],
      ["HTTP_ERROR", "http"],
      ["CRYPTO_UNAVAILABLE", "unavailable"],
    ];
    for (const [code, kind] of cases) {
      expect(classifySyncError(code, { now: NOW })?.kind).toBe(kind);
    }
  });

  it("marks retryable vs writer-action kinds", () => {
    expect(classifySyncError("NETWORK_ERROR")?.retryable).toBe(true);
    expect(classifySyncError("NETWORK_ERROR")?.needsWriterAction).toBe(false);
    expect(classifySyncError("AUTH_FAILED")?.retryable).toBe(false);
    expect(classifySyncError("AUTH_FAILED")?.needsWriterAction).toBe(true);
    expect(classifySyncError("CONFLICT")?.needsWriterAction).toBe(true);
    expect(classifySyncError("NOT_FOUND")?.needsWriterAction).toBe(false);
  });

  it("lets a known code win over the HTTP status, status fills gaps", () => {
    expect(classifySyncError({ code: "CONFLICT", status: 500 })?.kind).toBe("conflict");
    expect(classifySyncError({ status: 401 })?.kind).toBe("auth");
    expect(classifySyncError({ status: 404 })?.kind).toBe("not-found");
    expect(classifySyncError({ status: 412 })?.kind).toBe("conflict");
    expect(classifySyncError({ status: 503 })?.kind).toBe("http");
    expect(classifySyncError({ code: "something-else", status: 403 })?.kind).toBe("auth");
    expect(classifySyncError({ code: "something-else" })?.kind).toBe("unknown");
  });

  it("normalizes code spelling and reports age", () => {
    const error = classifySyncError(
      { code: "auth failed", at: NOW - 2 * HOUR },
      { now: NOW },
    );
    expect(error?.code).toBe("AUTH_FAILED");
    expect(error?.kind).toBe("auth");
    expect(error?.ageLabel).toBe("2 hours ago");
    expect(error?.label).toBe(syncErrorKindLabel("auth"));
    expect(error?.guidance).toBe(syncErrorKindGuidance("auth"));
  });

  it("returns null for nothing recorded, never reads a message", () => {
    expect(classifySyncError(null)).toBeNull();
    expect(classifySyncError(undefined)).toBeNull();
    expect(classifySyncError({})).toBeNull();
    expect(classifySyncError({ status: 99 })).toBeNull();
    const withMessage = classifySyncError(
      { code: "NETWORK_ERROR", message: "GET https://secret.example.com failed" } as never,
      { now: NOW },
    );
    expect(JSON.stringify(withMessage)).not.toContain("secret.example.com");
  });
});

describe("normalizeSyncTarget", () => {
  it("reads WebDAV and provider state shapes", () => {
    const dav = normalizeSyncTarget(webdav(), { now: NOW });
    expect(dav.target).toBe("webdav");
    expect(dav.label).toBe("your server");
    expect(dav.lastSyncAt).toBe(NOW - 3 * HOUR);
    expect(dav.hasRecordedToken).toBe(true);
    expect(dav.probe?.exists).toBe(true);
    expect(dav.probe?.sizeBytes).toBe(48_000);

    const gdrive = normalizeSyncTarget(drive(), { now: NOW });
    expect(gdrive.target).toBe("google-drive");
    expect(gdrive.label).toBe("Google Drive");
    expect(gdrive.hasRecordedToken).toBe(true);
  });

  it("never echoes tokens, device ids, file ids, or setup text", () => {
    const normalized = normalizeSyncTarget(
      webdav({ setupNeeded: "Register an app at https://console.example.com" }),
      { now: NOW },
    );
    const text = JSON.stringify(normalized);
    expect(text).not.toContain("etag-abc");
    expect(text).not.toContain("device-secret-id");
    expect(text).not.toContain("console.example.com");
    expect(normalized.setupNeeded).toBe(true);
    expect(normalized.configured).toBe(true); // explicit flag wins over inference

    const driveText = JSON.stringify(normalizeSyncTarget(drive(), { now: NOW }));
    expect(driveText).not.toContain("md5-123");
    expect(driveText).not.toContain("drive-file-id");
  });

  it("infers unconfigured from setup text only when configured is absent", () => {
    const target = normalizeSyncTarget(
      { providerId: "dropbox", setupNeeded: "Create a Dropbox app first." },
      { now: NOW },
    );
    expect(target.configured).toBe(false);
    expect(target.connected).toBeNull();
    expect(target.lastSyncAt).toBeNull();
  });

  it("accepts flat aliases and conflict flags", () => {
    const target = normalizeSyncTarget(
      {
        target: "pocketbase",
        lastSyncAt: NOW - HOUR,
        remoteVersionToken: "rev-1",
        hasPendingConflict: true,
        lastErrorCode: "NETWORK_ERROR",
        lastErrorAt: NOW - 30 * MIN,
        lastDirection: "push",
      },
      { now: NOW },
    );
    expect(target.lastSyncAt).toBe(NOW - HOUR);
    expect(target.hasRecordedToken).toBe(true);
    expect(target.pendingConflictCount).toBe(1);
    expect(target.lastError?.kind).toBe("network");
    expect(target.lastDirection).toBe("upload");
  });

  it("degrades corrupt input field-by-field without throwing", () => {
    const target = normalizeSyncTarget(
      {
        target: 42,
        configured: "yes",
        state: { lastSyncAt: "not a date", remoteEtag: 7 },
        remote: { exists: "maybe", size: -3 },
        pendingConflictCount: Number.NaN,
      } as never,
      { now: NOW },
    );
    expect(target.target).toBe("unknown");
    expect(target.configured).toBeNull();
    expect(target.lastSyncAt).toBeNull();
    expect(target.hasRecordedToken).toBe(false);
    expect(target.probe?.exists).toBeNull();
    expect(target.probe?.sizeBytes).toBeNull();
    expect(target.pendingConflictCount).toBeNull();
    expect(normalizeSyncTarget(null).target).toBe("unknown");
    expect(normalizeSyncTarget(undefined).label).toBe("sync place");
  });
});

describe("describeSyncTarget — remote axis", () => {
  it("reports in-step only when tokens were actually compared", () => {
    const described = describeSyncTarget(webdav(), [doc()], { now: NOW });
    expect(described.remote.agreement).toBe("in-step");
    expect(described.standing).toBe("in-step");
    expect(described.headline).toContain("in step");
    expect(described.shortLabel).toBe("your server · in step");
    expect(described.band).toBe("current");
  });

  it("an unchecked remote is synced-unchecked, never in-step", () => {
    const described = describeSyncTarget(webdav({ remote: null }), [doc()], {
      now: NOW,
    });
    expect(described.remote.agreement).toBe("unknown");
    expect(described.standing).toBe("synced-unchecked");
    expect(described.headline).toBe("your server: synced 3 hours ago");
  });

  it("a probe without a token cannot prove agreement", () => {
    const described = describeSyncTarget(
      webdav({ remote: { exists: true, etag: null } }),
      [doc()],
      { now: NOW },
    );
    expect(described.remote.agreement).toBe("unknown");
    expect(described.standing).toBe("synced-unchecked");
  });

  it("a differing token is remote-changed, whatever the timestamps say", () => {
    const described = describeSyncTarget(
      webdav({
        remote: {
          exists: true,
          etag: '"etag-other-device"',
          lastModified: new Date(NOW - 10 * DAY).toUTCString(),
        },
      }),
      [doc()],
      { now: NOW },
    );
    expect(described.remote.agreement).toBe("remote-changed");
    expect(described.standing).toBe("remote-changed");
    expect(described.remote.label).toBe(syncRemoteAgreementLabel("remote-changed"));
    expect(JSON.stringify(described)).not.toContain("etag-other-device");
  });

  it("a missing remote after a sync is remote-missing; before any sync it is just never-synced", () => {
    const missing = describeSyncTarget(
      webdav({ remote: { exists: false } }),
      [doc()],
      { now: NOW },
    );
    expect(missing.remote.agreement).toBe("remote-missing");
    expect(missing.standing).toBe("remote-missing");

    const fresh = describeSyncTarget(
      { target: "dropbox", configured: true, connected: true, remote: { exists: false } },
      [doc()],
      { now: NOW },
    );
    expect(fresh.standing).toBe("never-synced");
  });

  it("a remote copy with no recorded agreement is untracked", () => {
    const described = describeSyncTarget(
      {
        target: "firebase",
        configured: true,
        connected: true,
        remote: { exists: true, versionToken: "gen-9" },
      },
      [doc()],
      { now: NOW },
    );
    expect(described.remote.agreement).toBe("remote-present-untracked");
    expect(described.standing).toBe("remote-untracked");
  });

  it("flags a probe that predates the last sync", () => {
    const described = describeSyncTarget(
      webdav({
        remote: { exists: true, etag: '"etag-abc"', probedAt: NOW - 5 * HOUR },
      }),
      [doc()],
      { now: NOW },
    );
    expect(described.remote.probePredatesLastSync).toBe(true);
  });
});

describe("describeSyncTarget — local axis and standing priority", () => {
  it("counts documents changed since the last sync, new vs edited", () => {
    const described = describeSyncTarget(
      webdav(),
      [
        doc(),
        doc({ id: "doc-2", title: "Edited", updatedAt: NOW - HOUR }),
        doc({
          id: "doc-3",
          title: "Brand New",
          createdAt: NOW - 30 * MIN,
          updatedAt: NOW - 30 * MIN,
          wordCount: 120,
        }),
      ],
      { now: NOW },
    );
    expect(described.standing).toBe("changes-waiting");
    expect(described.pending.pendingCount).toBe(2);
    expect(described.pending.newCount).toBe(1);
    expect(described.pending.editedCount).toBe(1);
    expect(described.pending.pendingWordCount).toBe(520);
    expect(described.pending.nothingPending).toBe(false);
    expect(described.shortLabel).toBe("your server · 2 waiting");
  });

  it("a moved remote outranks local pending, and says both", () => {
    const described = describeSyncTarget(
      webdav({ remote: { exists: true, etag: '"etag-moved"' } }),
      [doc({ updatedAt: NOW - HOUR })],
      { now: NOW },
    );
    expect(described.standing).toBe("remote-changed");
    expect(described.headline).toContain("remote copy changed");
    expect(described.headline).toContain("1 local document has");
  });

  it("setup and sign-in gate everything else", () => {
    const setup = describeSyncTarget(
      drive({ configured: false, connected: false, setupNeeded: "steps" }),
      [doc({ updatedAt: NOW - HOUR })],
      { now: NOW },
    );
    expect(setup.standing).toBe("setup-needed");
    const signedOut = describeSyncTarget(drive({ connected: false }), [doc()], {
      now: NOW,
    });
    expect(signedOut.standing).toBe("not-connected");
    expect(signedOut.shortLabel).toBe("Google Drive · not signed in");
  });

  it("a waiting conflict outranks direction questions", () => {
    const described = describeSyncTarget(
      webdav({
        pendingConflictCount: 2,
        remote: { exists: true, etag: '"etag-moved"' },
      }),
      [doc({ updatedAt: NOW - HOUR })],
      { now: NOW },
    );
    expect(described.standing).toBe("conflict-waiting");
    expect(described.headline).toContain("2 conflicts waiting");
  });

  it("never-synced counts the whole library as would-go-up", () => {
    const described = describeSyncTarget(
      { target: "pocketbase", configured: true, connected: true },
      [doc(), doc({ id: "doc-2" })],
      { now: NOW },
    );
    expect(described.standing).toBe("never-synced");
    expect(described.pending.pendingCount).toBe(2);
    expect(described.pending.newCount).toBe(2);
    expect(described.headline).toContain("never synced from this device");
    expect(described.ageLabel).toBe("never");
  });

  it("private pending documents count but are never titled", () => {
    const described = describeSyncTarget(
      webdav(),
      [
        doc({
          id: "doc-private",
          title: "Secret Draft",
          updatedAt: NOW - HOUR,
          metadata: { private: true },
        }),
      ],
      { now: NOW },
    );
    expect(described.pending.pendingCount).toBe(1);
    expect(described.pending.pendingPrivateCount).toBe(1);
    expect(described.pending.pendingDocuments[0]?.title).toBeNull();
    expect(JSON.stringify(described)).not.toContain("Secret Draft");
  });

  it("unreadable edit times are unknown, not pending and not synced", () => {
    const described = describeSyncTarget(
      webdav(),
      [doc(), doc({ id: "doc-x", updatedAt: "garbage" as never })],
      { now: NOW },
    );
    expect(described.pending.unknownCount).toBe(1);
    expect(described.pending.pendingCount).toBe(0);
    expect(described.pending.nothingPending).toBe(false);
    expect(described.standing).toBe("partly-unknown");
  });

  it("without documents the local axis is unjudged", () => {
    const described = describeSyncTarget(webdav(), undefined, { now: NOW });
    expect(described.pending.basis).toBe("none");
    expect(described.pending.libraryDocumentCount).toBeNull();
    expect(described.standing).toBe("in-step");
  });

  it("caps the listed pending documents but keeps counts complete", () => {
    const docs = Array.from({ length: 8 }, (_, i) =>
      doc({ id: `doc-${i}`, updatedAt: NOW - (i + 1) * MIN }),
    );
    const described = describeSyncTarget(webdav(), docs, {
      now: NOW,
      maxListedDocuments: 3,
    });
    expect(described.pending.pendingCount).toBe(8);
    expect(described.pending.pendingDocuments).toHaveLength(3);
    expect(described.pending.omittedPendingCount).toBe(5);
    // Newest first.
    expect(described.pending.pendingDocuments[0]?.id).toBe("doc-0");
  });

  it("places the last error against the last sync", () => {
    const since = describeSyncTarget(
      webdav({ lastError: { code: "NETWORK_ERROR", at: NOW - HOUR } }),
      [doc()],
      { now: NOW },
    );
    expect(since.lastErrorSinceLastSync).toBe(true);
    const before = describeSyncTarget(
      webdav({ lastError: { code: "NETWORK_ERROR", at: NOW - 5 * HOUR } }),
      [doc()],
      { now: NOW },
    );
    expect(before.lastErrorSinceLastSync).toBe(false);
    const none = describeSyncTarget(webdav(), [doc()], { now: NOW });
    expect(none.lastErrorSinceLastSync).toBeNull();
  });
});

describe("summarizeSyncAttempts", () => {
  const attempts = [
    { at: NOW - 6 * DAY, target: "webdav", outcome: "uploaded", documentCount: 10, durationMs: 4_000 },
    { at: NOW - 4 * DAY, target: "webdav", outcome: "downloaded", documentCount: 10, durationMs: 6_000 },
    { at: NOW - 3 * DAY, target: "google-drive", outcome: "conflict" },
    { at: NOW - 2 * DAY, target: "webdav", outcome: "uploaded", documentCount: 11, durationMs: 5_000 },
    { at: NOW - DAY, target: "webdav", errorCode: "NETWORK_ERROR" },
    { at: NOW - 2 * HOUR, target: "webdav", errorCode: "NETWORK_ERROR" },
    { at: "garbage" as never, target: "webdav", outcome: "uploaded" },
  ];

  it("counts outcomes, share, cadence, and error kinds", () => {
    const summary = summarizeSyncAttempts(attempts, { now: NOW });
    expect(summary.recordCount).toBe(7);
    expect(summary.datedCount).toBe(6);
    expect(summary.unreadableCount).toBe(1);
    expect(summary.successCount).toBe(3);
    expect(summary.conflictCount).toBe(1);
    expect(summary.errorCount).toBe(2);
    expect(summary.successShare).toBe(0.5);
    expect(summary.uploadCount).toBe(2);
    expect(summary.downloadCount).toBe(1);
    expect(summary.documentsMoved).toBe(31);
    expect(summary.medianSuccessGapMs).toBe(2 * DAY);
    expect(summary.cadenceLabel).toBe("about every 2 days");
    expect(summary.medianDurationMs).toBe(5_000);
    expect(summary.medianDurationLabel).toBe("5 seconds");
    expect(summary.errorKinds).toEqual([
      { kind: "network", label: "Could not reach the sync place", count: 2 },
    ]);
    expect(summary.label).toContain("6 sync attempts on record");
  });

  it("counts consecutive errors ending at the newest attempt", () => {
    const summary = summarizeSyncAttempts(attempts, { now: NOW });
    expect(summary.consecutiveErrors).toBe(2);
    expect(summary.lastError?.kind).toBe("network");
    expect(summary.lastSuccessAt).toBe(NOW - 2 * DAY);
    expect(summary.lastSuccessAgeLabel).toBe("2 days ago");

    const recovered = summarizeSyncAttempts(
      [...attempts.slice(0, 6), { at: NOW - HOUR, target: "webdav", outcome: "uploaded" }],
      { now: NOW },
    );
    expect(recovered.consecutiveErrors).toBe(0);
  });

  it("tallies per target, most attempts first", () => {
    const summary = summarizeSyncAttempts(attempts, { now: NOW });
    expect(summary.byTarget[0]?.target).toBe("webdav");
    expect(summary.byTarget[0]?.attemptCount).toBe(5);
    expect(summary.byTarget[0]?.successCount).toBe(3);
    expect(summary.byTarget[0]?.errorCount).toBe(2);
    expect(summary.byTarget[1]?.target).toBe("google-drive");
    expect(summary.byTarget[1]?.conflictCount).toBe(1);
  });

  it("an error code makes an error attempt whatever the outcome says", () => {
    const summary = summarizeSyncAttempts(
      [{ at: NOW - HOUR, target: "dropbox", outcome: "uploaded", errorCode: "AUTH_FAILED" }],
      { now: NOW },
    );
    expect(summary.successCount).toBe(0);
    expect(summary.errorCount).toBe(1);
    expect(summary.lastError?.kind).toBe("auth");
  });

  it("handles empty and corrupt histories without throwing", () => {
    const empty = summarizeSyncAttempts([], { now: NOW });
    expect(empty.label).toBe("No sync attempts on record");
    expect(empty.successShare).toBeNull();
    expect(empty.cadenceLabel).toBeNull();
    expect(summarizeSyncAttempts(null, { now: NOW }).recordCount).toBe(0);
    const corrupt = summarizeSyncAttempts([null, 42, {}] as never, { now: NOW });
    expect(corrupt.recordCount).toBe(3);
    expect(corrupt.datedCount).toBe(0);
  });

  it("normalizes outcome and direction spellings", () => {
    expect(normalizeSyncAttemptOutcome("uploaded")).toBe("uploaded");
    expect(normalizeSyncAttemptOutcome("success")).toBe("synced");
    expect(normalizeSyncAttemptOutcome("failed")).toBe("error");
    expect(normalizeSyncAttemptOutcome("???")).toBe("unknown");
    expect(normalizeSyncDirection("push")).toBe("upload");
    expect(normalizeSyncDirection("pull")).toBe("download");
    expect(normalizeSyncDirection("two-way")).toBe("both");
    expect(normalizeSyncDirection(null)).toBe("unknown");
  });
});

describe("describeSyncHealth", () => {
  it("no targets is its own standing, with a factual detail", () => {
    const health = describeSyncHealth({}, { now: NOW });
    expect(health.standing).toBe("no-sync-places");
    expect(health.headline).toBe("No sync places set up");
    expect(health.shortLabel).toBe("Sync · none set up");
    expect(health.suggestion).toBeNull();
    expect(health.latestSyncAt).toBeNull();
    expect(health.disclaimer).toContain("normal way to work");
  });

  it("all targets in step reads in-step with no suggestion", () => {
    const health = describeSyncHealth(
      { targets: [webdav(), drive()], documents: [doc()] },
      { now: NOW },
    );
    expect(health.standing).toBe("in-step");
    expect(health.headline).toBe("In step — last synced 3 hours ago");
    expect(health.suggestion).toBeNull();
    expect(health.latestSyncTargetLabel).toBe("your server");
    expect(health.readyTargetCount).toBe(2);
    expect(health.detail).toContain("Nothing has changed since that sync.");
  });

  it("a conflict anywhere outranks a healthy target", () => {
    const health = describeSyncHealth(
      {
        targets: [webdav(), drive({ pendingConflictCount: 1 })],
        documents: [doc()],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("conflict-waiting");
    expect(health.totalPendingConflicts).toBe(1);
    expect(health.headline).toContain("1 sync conflict waiting");
    expect(health.suggestion).toContain("keeping both");
    expect(health.targets[0]?.target).toBe("google-drive");
  });

  it("remote-changed suggests downloading first when local changes also wait", () => {
    const health = describeSyncHealth(
      {
        targets: [webdav({ remote: { exists: true, etag: '"etag-moved"' } })],
        documents: [doc({ updatedAt: NOW - HOUR })],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("remote-changed");
    expect(health.suggestion).toContain("Downloading from your server before uploading");
  });

  it("changes waiting is judged per target, not just against the newest sync", () => {
    // Edited 1 day ago: after Drive's sync (2 days ago) but before
    // the server's (3 hours ago) — pending for Drive only.
    const health = describeSyncHealth(
      { targets: [webdav(), drive()], documents: [doc({ updatedAt: NOW - DAY })] },
      { now: NOW },
    );
    expect(health.pendingSinceLatestSync.pendingCount).toBe(0);
    const driveTarget = health.targets.find((t) => t.target === "google-drive");
    expect(driveTarget?.pending.pendingCount).toBe(1);
    expect(driveTarget?.standing).toBe("changes-waiting");
    expect(health.standing).toBe("changes-waiting");
    expect(health.suggestion).toContain("Syncing to Google Drive");
  });

  it("a never-set-up target does not drag down a healthy one", () => {
    const health = describeSyncHealth(
      {
        targets: [
          webdav(),
          { providerId: "dropbox", configured: false, setupNeeded: "steps" },
        ],
        documents: [doc()],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("in-step");
    expect(health.readyTargetCount).toBe(1);
    expect(health.detail).toContain("2 sync places on record, 1 ready");
  });

  it("when nothing is ready, setup/sign-in is the standing and suggestion", () => {
    const setup = describeSyncHealth(
      { targets: [{ providerId: "dropbox", configured: false, setupNeeded: "steps" }] },
      { now: NOW },
    );
    expect(setup.standing).toBe("setup-needed");
    expect(setup.suggestion).toContain("Finishing the setup steps for Dropbox");

    const signedOut = describeSyncHealth(
      { targets: [drive({ connected: false })] },
      { now: NOW },
    );
    expect(signedOut.standing).toBe("not-connected");
    expect(signedOut.suggestion).toContain("Signing in to Google Drive");
  });

  it("never-synced ready targets suggest a first sync with counts", () => {
    const health = describeSyncHealth(
      {
        targets: [{ target: "pocketbase", configured: true, connected: true }],
        documents: [doc(), doc({ id: "doc-2" })],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("never-synced");
    expect(health.suggestion).toContain("A first sync to PocketBase would copy 2 documents");
  });

  it("folds duplicate target records to the newest sync and notes it", () => {
    const health = describeSyncHealth(
      {
        targets: [
          webdav({
            state: { lastSyncAt: NOW - 5 * DAY, remoteEtag: '"old"' },
            remote: null,
          }),
          webdav(),
          { target: "mystery-a" },
          { target: "mystery-b" },
        ],
        documents: [doc()],
      },
      { now: NOW },
    );
    expect(health.duplicateTargetCount).toBe(1);
    expect(health.targetCount).toBe(3); // webdav + two unknowns kept apart
    const dav = health.targets.find((t) => t.target === "webdav");
    expect(dav?.lastSyncAt).toBe(NOW - 3 * HOUR);
    expect(health.notes.join(" ")).toContain("duplicate sync-place record");
  });

  it("surfaces caveats as notes: future stamps, stale probes, unknown edits", () => {
    const health = describeSyncHealth(
      {
        targets: [
          webdav({
            state: { lastSyncAt: NOW + 2 * HOUR, remoteEtag: '"etag-abc"' },
            remote: { exists: true, etag: '"etag-abc"', probedAt: NOW - DAY },
          }),
        ],
        documents: [doc({ updatedAt: "garbage" as never })],
        attempts: [{ at: NOW + DAY, outcome: "uploaded" }, { at: "junk" as never }],
      },
      { now: NOW },
    );
    const notes = health.notes.join(" ");
    expect(notes).toContain("dated in the future");
    expect(notes).toContain("ran before the last sync");
    expect(notes).toContain("no readable edit time");
    expect(notes).toContain("no readable date");
  });

  it("attempt history feeds cadence and recent-error detail", () => {
    const health = describeSyncHealth(
      {
        targets: [webdav()],
        documents: [doc()],
        attempts: [
          { at: NOW - 4 * DAY, target: "webdav", outcome: "uploaded" },
          { at: NOW - 2 * DAY, target: "webdav", outcome: "uploaded" },
          { at: NOW - HOUR, target: "webdav", errorCode: "NETWORK_ERROR" },
          { at: NOW - 30 * MIN, target: "webdav", errorCode: "NETWORK_ERROR" },
        ],
      },
      { now: NOW },
    );
    expect(health.detail).toContain("about every 2 days");
    expect(health.detail).toContain("last 2 attempts did not finish");
    // In step on the axes, but the newest fact is a retryable error
    // since the last sync, so the suggestion is its guidance.
    expect(health.suggestion).toContain("Trying again when the connection is back");
  });

  it("accepts a single target object and corrupt input without throwing", () => {
    const single = describeSyncHealth({ targets: webdav(), documents: [doc()] }, { now: NOW });
    expect(single.targetCount).toBe(1);
    expect(single.standing).toBe("in-step");

    const corrupt = describeSyncHealth(
      { targets: [null, 42, { state: "junk" }], documents: [null], attempts: [null] } as never,
      { now: NOW },
    );
    expect(corrupt.targetCount).toBe(3);
    expect(corrupt.standing).toBe("never-synced");
    expect(describeSyncHealth(null as never, { now: NOW }).standing).toBe("no-sync-places");
  });

  it("copy stays descriptive — no score or alarm framing", () => {
    const health = describeSyncHealth(
      {
        targets: [webdav({ remote: { exists: true, etag: '"moved"' } }), drive({ connected: false })],
        documents: [doc({ updatedAt: NOW - HOUR })],
        attempts: [{ at: NOW - HOUR, errorCode: "AUTH_FAILED" }],
      },
      { now: NOW },
    );
    const copy = [
      health.headline,
      health.detail,
      health.suggestion ?? "",
      ...health.targets.map((t) => t.headline),
      ...health.notes,
    ].join(" ");
    expect(copy).not.toMatch(/overdue|at risk|score|streak|failed/i);
  });
});
