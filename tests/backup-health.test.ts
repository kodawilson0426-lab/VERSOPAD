/*
 * Backup freshness (wave 13, lane 7): descriptive layer over backup
 * metadata — age bands, coverage of the current library, history
 * across places, and restore-test state. The properties under test
 * are the ones a panel would rely on:
 *
 *   - Freshness and coverage are separate axes: an old backup of an
 *     unchanged library is "all-covered", never a problem; a fresh
 *     backup missing today's edits says exactly what changed.
 *   - Private documents count toward coverage but their titles are
 *     never listed.
 *   - Corrupt records/documents degrade field-by-field, are counted
 *     as unreadable/unknown, and never throw.
 *   - Copy is descriptive: ages and counts, no score, no
 *     overdue/failed/at-risk framing.
 */
import { describe, expect, it } from "vitest";
import {
  BACKUP_CLOCK_SKEW_TOLERANCE_MS,
  backupFreshnessBand,
  backupFreshnessBandLabel,
  backupSourceLabel,
  describeBackupFreshness,
  describeBackupHealth,
  formatBackupAge,
  formatBackupAgeShort,
  formatBackupDuration,
  formatBackupSize,
  normalizeBackupRecord,
  normalizeBackupSource,
  parseBackupTime,
  resolveBackupThresholds,
  summarizeBackupHistory,
  type BackupLibraryDocumentInput,
} from "../src/foundation/backupHealth";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function doc(
  overrides: Partial<BackupLibraryDocumentInput> = {},
): BackupLibraryDocumentInput {
  return {
    id: "doc-1",
    title: "First Song",
    createdAt: NOW - 90 * DAY,
    updatedAt: NOW - 40 * DAY,
    wordCount: 400,
    ...overrides,
  };
}

describe("parseBackupTime", () => {
  it("reads epoch ms, ISO strings, HTTP dates, and Dates", () => {
    expect(parseBackupTime(NOW)).toBe(NOW);
    expect(parseBackupTime(new Date(NOW).toISOString())).toBe(NOW);
    expect(parseBackupTime("2026-12-29")).toBe(Date.UTC(2026, 11, 29));
    expect(parseBackupTime(new Date(NOW).toUTCString())).toBe(NOW);
    expect(parseBackupTime(new Date(NOW))).toBe(NOW);
  });

  it("rejects unset sentinels and non-dates instead of guessing", () => {
    expect(parseBackupTime(0)).toBeNull();
    expect(parseBackupTime(-5)).toBeNull();
    expect(parseBackupTime(Number.NaN)).toBeNull();
    expect(parseBackupTime("")).toBeNull();
    expect(parseBackupTime("1234567890")).toBeNull();
    expect(parseBackupTime("versopad-backup-2026-12-29-1200.versopad-backup")).toBeNull();
    expect(parseBackupTime(null)).toBeNull();
    expect(parseBackupTime(undefined)).toBeNull();
    expect(parseBackupTime(new Date(Number.NaN))).toBeNull();
  });
});

describe("freshness bands and thresholds", () => {
  it("bands by age with inclusive boundaries", () => {
    expect(backupFreshnessBand(null)).toBe("none");
    expect(backupFreshnessBand(0)).toBe("fresh");
    expect(backupFreshnessBand(DAY)).toBe("fresh");
    expect(backupFreshnessBand(DAY + 1)).toBe("recent");
    expect(backupFreshnessBand(7 * DAY)).toBe("recent");
    expect(backupFreshnessBand(7 * DAY + 1)).toBe("aging");
    expect(backupFreshnessBand(30 * DAY)).toBe("aging");
    expect(backupFreshnessBand(30 * DAY + 1)).toBe("stale");
  });

  it("tolerates small clock skew, flags real future stamps", () => {
    expect(backupFreshnessBand(-BACKUP_CLOCK_SKEW_TOLERANCE_MS)).toBe("fresh");
    expect(backupFreshnessBand(-BACKUP_CLOCK_SKEW_TOLERANCE_MS - 1)).toBe("future");
    expect(backupFreshnessBand(-2 * DAY)).toBe("future");
  });

  it("resolves thresholds defensively and keeps them monotonic", () => {
    expect(resolveBackupThresholds()).toEqual({
      freshWithinMs: DAY,
      recentWithinMs: 7 * DAY,
      agingWithinMs: 30 * DAY,
    });
    // Invalid values fall back; widening fresh cannot empty recent.
    expect(
      resolveBackupThresholds({ freshWithinMs: 10 * DAY, recentWithinMs: -1 }),
    ).toEqual({
      freshWithinMs: 10 * DAY,
      recentWithinMs: 10 * DAY,
      agingWithinMs: 30 * DAY,
    });
    expect(resolveBackupThresholds({ agingWithinMs: Number.NaN }).agingWithinMs).toBe(
      30 * DAY,
    );
  });

  it("honours custom thresholds end to end", () => {
    const strict = describeBackupFreshness(
      { createdAt: NOW - 2 * HOUR },
      { now: NOW, freshWithinMs: HOUR },
    );
    expect(strict.band).toBe("recent");
    expect(strict.freshUntil).toBe(NOW - HOUR);
    expect(backupFreshnessBandLabel("stale")).toContain("month");
  });
});

describe("age and size formatting", () => {
  it("formats ages writer-facing, including future and unknown", () => {
    expect(formatBackupAge(null)).toBe("never");
    expect(formatBackupAge(30_000)).toBe("just now");
    expect(formatBackupAge(MIN)).toBe("1 minute ago");
    expect(formatBackupAge(5 * MIN)).toBe("5 minutes ago");
    expect(formatBackupAge(HOUR)).toBe("1 hour ago");
    expect(formatBackupAge(3 * DAY)).toBe("3 days ago");
    expect(formatBackupAge(21 * DAY)).toBe("3 weeks ago");
    expect(formatBackupAge(90 * DAY)).toBe("3 months ago");
    expect(formatBackupAge(400 * DAY)).toBe("1.1 years ago");
    expect(formatBackupAge(-2 * HOUR)).toBe("in 2 hours");
    expect(formatBackupDuration(0)).toBe("under a minute");
    expect(formatBackupDuration(2 * DAY)).toBe("2 days");
  });

  it("formats compact ages for chips", () => {
    expect(formatBackupAgeShort(null)).toBe("never");
    expect(formatBackupAgeShort(10_000)).toBe("just now");
    expect(formatBackupAgeShort(5 * MIN)).toBe("5m ago");
    expect(formatBackupAgeShort(3 * HOUR)).toBe("3h ago");
    expect(formatBackupAgeShort(2 * DAY)).toBe("2d ago");
    expect(formatBackupAgeShort(21 * DAY)).toBe("3w ago");
    expect(formatBackupAgeShort(90 * DAY)).toBe("3mo ago");
    expect(formatBackupAgeShort(400 * DAY)).toBe("1y ago");
    expect(formatBackupAgeShort(-2 * HOUR)).toBe("in 2h");
  });

  it("formats sizes and admits unknown", () => {
    expect(formatBackupSize(812)).toBe("812 B");
    expect(formatBackupSize(48 * 1024)).toBe("48 KB");
    expect(formatBackupSize(1.2 * 1024 * 1024)).toBe("1.2 MB");
    expect(formatBackupSize(null)).toBe("unknown size");
    expect(formatBackupSize(-1)).toBe("unknown size");
  });
});

describe("record normalization", () => {
  it("folds source synonyms onto the four kinds", () => {
    expect(normalizeBackupSource("webdav")).toBe("server");
    expect(normalizeBackupSource("Google Drive")).toBe("provider");
    expect(normalizeBackupSource("dropbox")).toBe("provider");
    expect(normalizeBackupSource("export")).toBe("file");
    expect(normalizeBackupSource("carrier pigeon")).toBe("unknown");
    expect(normalizeBackupSource(undefined)).toBe("unknown");
    expect(backupSourceLabel("server")).toBe("your server");
  });

  it("reads the first readable time alias and cleans fields", () => {
    const record = normalizeBackupRecord({
      createdAt: "not a date",
      exportedAt: new Date(NOW - DAY).toISOString(),
      source: "webdav",
      label: "  nas copy  ",
      documentIds: ["a", "a", "", "b"],
      sizeBytes: 1234.6,
    });
    expect(record.at).toBe(NOW - DAY);
    expect(record.source).toBe("server");
    expect(record.label).toBe("nas copy");
    expect(record.documentIds).toEqual(["a", "b"]);
    expect(record.documentCount).toBe(2);
    expect(record.sizeBytes).toBe(1235);
    expect(record.verifiedAt).toBeUndefined();
  });

  it("distinguishes known-never verified from untracked", () => {
    expect(normalizeBackupRecord({ createdAt: NOW, verifiedAt: null }).verifiedAt).toBeNull();
    expect(
      normalizeBackupRecord({ createdAt: NOW, restoreTestedAt: NOW - DAY }).verifiedAt,
    ).toBe(NOW - DAY);
    expect(normalizeBackupRecord(null).at).toBeNull();
  });
});

describe("describeBackupFreshness", () => {
  it("describes one copy and the no-copy case", () => {
    const fresh = describeBackupFreshness(
      { createdAt: NOW - 3 * HOUR, source: "file" },
      { now: NOW },
    );
    expect(fresh.band).toBe("fresh");
    expect(fresh.headline).toBe("Backed up 3 hours ago");
    expect(fresh.shortLabel).toBe("Backup · 3h ago");
    expect(fresh.freshUntil).toBe(NOW - 3 * HOUR + DAY);
    expect(fresh.isFutureDated).toBe(false);

    const none = describeBackupFreshness(null, { now: NOW });
    expect(none.band).toBe("none");
    expect(none.headline).toBe("No backup yet");
    expect(none.shortLabel).toBe("No backup");
    expect(none.ageLabel).toBe("never");
    expect(none.freshUntil).toBeNull();
  });

  it("flags a future-dated copy without calling it fresh", () => {
    const future = describeBackupFreshness({ createdAt: NOW + 2 * DAY }, { now: NOW });
    expect(future.band).toBe("future");
    expect(future.isFutureDated).toBe(true);
    expect(future.headline).toContain("future");
    expect(future.ageMs).toBe(-2 * DAY);
  });
});

describe("summarizeBackupHistory", () => {
  it("summarizes count, places, span, and cadence", () => {
    const history = summarizeBackupHistory(
      [
        { createdAt: NOW - 21 * DAY, source: "file" },
        { createdAt: NOW - 14 * DAY, source: "webdav" },
        { createdAt: NOW - 7 * DAY, source: "file" },
        { createdAt: NOW - 3 * HOUR, source: "file" },
        { createdAt: "garbage", source: "file" },
      ],
      { now: NOW },
    );
    expect(history.recordCount).toBe(5);
    expect(history.datedCount).toBe(4);
    expect(history.unreadableCount).toBe(1);
    expect(history.latestAt).toBe(NOW - 3 * HOUR);
    expect(history.oldestAt).toBe(NOW - 21 * DAY);
    expect(history.spanMs).toBe(21 * DAY - 3 * HOUR);
    expect(history.medianGapMs).toBe(7 * DAY);
    expect(history.longestGapMs).toBe(7 * DAY);
    expect(history.cadenceLabel).toBe("about every 7 days");
    expect(history.placeCount).toBe(2);
    expect(history.placesWithFreshCopy).toBe(1);
    // Freshest place first, with its own count and band.
    expect(history.copiesBySource[0]).toMatchObject({
      source: "file",
      count: 3,
      band: "fresh",
    });
    expect(history.copiesBySource[1]).toMatchObject({
      source: "server",
      count: 1,
      band: "aging",
    });
    expect(history.label).toContain("4 known backups in 2 places");
  });

  it("handles empty and single-copy histories", () => {
    const empty = summarizeBackupHistory([], { now: NOW });
    expect(empty.label).toBe("No known backups");
    expect(empty.cadenceLabel).toBeNull();
    expect(empty.spanMs).toBeNull();

    const single = summarizeBackupHistory({ createdAt: NOW - DAY }, { now: NOW });
    expect(single.datedCount).toBe(1);
    expect(single.gapsMs).toEqual([]);
    expect(single.medianGapMs).toBeNull();
    expect(single.placeCount).toBe(1);
  });
});

describe("describeBackupHealth standings", () => {
  it("empty library with no backup is nothing-to-back-up, not a warning", () => {
    const health = describeBackupHealth({ backups: [], documents: [] }, { now: NOW });
    expect(health.standing).toBe("nothing-to-back-up");
    expect(health.headline).toBe("Nothing to back up yet");
    expect(health.suggestion).toBeNull();
    expect(health.coverage.libraryDocumentCount).toBe(0);
  });

  it("work with no backup is no-backup-yet with everything unbacked", () => {
    const health = describeBackupHealth(
      { documents: [doc(), doc({ id: "doc-2", title: "Second" })] },
      { now: NOW },
    );
    expect(health.standing).toBe("no-backup-yet");
    expect(health.coverage.changedSinceCount).toBe(2);
    expect(health.coverage.newSinceCount).toBe(2);
    expect(health.coverage.fullyCovered).toBe(false);
    expect(health.suggestion).toContain("first encrypted backup");
    expect(health.suggestion).toContain("2 documents");
  });

  it("an old backup of an unchanged library is all-covered", () => {
    const health = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - 45 * DAY, source: "file" }],
        documents: [doc({ updatedAt: NOW - 60 * DAY })],
      },
      { now: NOW },
    );
    expect(health.freshness.band).toBe("stale");
    expect(health.standing).toBe("all-covered");
    expect(health.coverage.fullyCovered).toBe(true);
    expect(health.headline).toContain("everything current is covered");
    expect(health.detail).toContain("still holds the whole current library");
    expect(health.shortLabel).toBe("Backed up · covered");
    // The only suggestion is a second place, stated factually.
    expect(health.suggestion).toContain("second copy in another place");
  });

  it("a fresh backup missing today's edits names the changes", () => {
    const health = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - 3 * HOUR, source: "file" }],
        documents: [
          doc({ updatedAt: NOW - HOUR, wordCount: 500 }),
          doc({
            id: "doc-2",
            title: "Brand New",
            createdAt: NOW - 2 * HOUR,
            updatedAt: NOW - 2 * HOUR,
            wordCount: 120,
          }),
          doc({ id: "doc-3", title: "Old", updatedAt: NOW - 10 * DAY }),
        ],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("recent-backup-with-changes");
    expect(health.headline).toBe("Backed up 3 hours ago — 2 documents changed since");
    expect(health.coverage).toMatchObject({
      basis: "timestamps",
      coveredCount: 1,
      changedSinceCount: 2,
      newSinceCount: 1,
      editedSinceCount: 1,
      changedWordCount: 620,
      changedWordCountPartial: false,
      newestChangeAt: NOW - HOUR,
      oldestChangeAt: NOW - 2 * HOUR,
    });
    // Newest change listed first.
    expect(health.coverage.changedDocuments.map((d) => d.id)).toEqual(["doc-1", "doc-2"]);
    expect(health.coverage.changedDocuments[1]?.change).toBe("new");
    expect(health.suggestion).toContain("2 documents changed since");
  });

  it("an older backup with changes is its own standing", () => {
    const health = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - 45 * DAY }],
        documents: [doc({ updatedAt: NOW - DAY })],
      },
      { now: NOW },
    );
    expect(health.standing).toBe("older-backup-with-changes");
    expect(health.headline).toContain("1 document changed since");
  });

  it("without documents it is freshness-only and claims no coverage", () => {
    const health = describeBackupHealth(
      { backups: [{ createdAt: NOW - 2 * DAY, source: "server" }] },
      { now: NOW },
    );
    expect(health.standing).toBe("freshness-only");
    expect(health.headline).toBe("Backed up 2 days ago");
    expect(health.coverage.libraryDocumentCount).toBeNull();
    expect(health.coverage.fullyCovered).toBe(false);
    expect(health.detail).toContain("your server");
  });

  it("synthesizes a copy from lastBackupAt / lastSyncAt only when needed", () => {
    const fromSync = describeBackupHealth(
      { lastSyncAt: NOW - 5 * HOUR, documents: [doc({ updatedAt: NOW - DAY })] },
      { now: NOW },
    );
    expect(fromSync.freshness.band).toBe("fresh");
    expect(fromSync.freshness.source).toBe("server");
    expect(fromSync.standing).toBe("all-covered");

    // A dated record wins over the convenience fields.
    const fromRecord = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - 10 * DAY, source: "file" }],
        lastSyncAt: NOW - HOUR,
        documents: [],
      },
      { now: NOW },
    );
    expect(fromRecord.freshness.backupAt).toBe(NOW - 10 * DAY);
    expect(fromRecord.history.datedCount).toBe(1);
  });
});

describe("coverage details", () => {
  it("uses recorded ids for exact coverage, including deletions", () => {
    const health = describeBackupHealth(
      {
        backups: [
          {
            createdAt: NOW - DAY,
            documentIds: ["doc-1", "doc-gone"],
          },
        ],
        documents: [
          doc({ updatedAt: NOW - 2 * DAY }),
          // Absent from the backup by id: new since, even though its
          // timestamps predate the copy (restored from elsewhere).
          doc({ id: "doc-2", title: "From Elsewhere", updatedAt: NOW - 5 * DAY }),
        ],
      },
      { now: NOW },
    );
    expect(health.coverage.basis).toBe("ids");
    expect(health.coverage.backupDocumentCount).toBe(2);
    expect(health.coverage.coveredCount).toBe(1);
    expect(health.coverage.changedSinceCount).toBe(1);
    expect(health.coverage.newSinceCount).toBe(1);
    expect(health.coverage.inBackupNotInLibraryCount).toBe(1);
    expect(health.notes.join(" ")).toContain("not in the current library");
  });

  it("counts private changes without ever listing their titles", () => {
    const health = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - DAY }],
        documents: [
          doc({
            id: "doc-private",
            title: "Secret Journal Title",
            updatedAt: NOW - HOUR,
            metadata: { private: true },
          }),
          doc({ id: "doc-2", title: "Public Draft", updatedAt: NOW - HOUR }),
        ],
      },
      { now: NOW },
    );
    expect(health.coverage.changedSinceCount).toBe(2);
    expect(health.coverage.changedPrivateCount).toBe(1);
    const listed = health.coverage.changedDocuments;
    expect(listed.find((d) => d.id === "doc-private")?.title).toBeNull();
    expect(listed.find((d) => d.id === "doc-2")?.title).toBe("Public Draft");
    expect(JSON.stringify(health)).not.toContain("Secret Journal Title");
  });

  it("caps the listed changes and reports the omitted count", () => {
    const documents = Array.from({ length: 8 }, (_, i) =>
      doc({ id: `doc-${i}`, updatedAt: NOW - i * HOUR }),
    );
    const health = describeBackupHealth(
      { backups: [{ createdAt: NOW - DAY }], documents },
      { now: NOW, maxListedDocuments: 3 },
    );
    expect(health.coverage.changedSinceCount).toBe(8);
    expect(health.coverage.changedDocuments).toHaveLength(3);
    expect(health.coverage.omittedChangedCount).toBe(5);
  });

  it("marks unreadable edit times unknown instead of assuming coverage", () => {
    const health = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - DAY }],
        documents: [
          doc({ updatedAt: NOW - 2 * DAY }),
          doc({ id: "doc-2", updatedAt: "whenever" }),
        ],
      },
      { now: NOW },
    );
    expect(health.coverage.unknownCount).toBe(1);
    expect(health.coverage.fullyCovered).toBe(false);
    expect(health.standing).toBe("coverage-partly-unknown");
    expect(health.notes.join(" ")).toContain("no readable edit time");
  });

  it("reports partial word counts honestly", () => {
    const health = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - DAY }],
        documents: [
          doc({ updatedAt: NOW - HOUR, wordCount: 300 }),
          doc({ id: "doc-2", updatedAt: NOW - HOUR, wordCount: undefined }),
        ],
      },
      { now: NOW },
    );
    expect(health.coverage.changedWordCount).toBe(300);
    expect(health.coverage.changedWordCountPartial).toBe(true);
    expect(health.detail).toContain("at least 300 words");
  });
});

describe("restore-test verification", () => {
  it("is unknown when untracked, never when tracked as not done", () => {
    const untracked = describeBackupHealth(
      { backups: [{ createdAt: NOW - DAY }], documents: [doc()] },
      { now: NOW },
    );
    expect(untracked.verification.state).toBe("unknown");
    expect(untracked.detail).not.toContain("restore test");

    const never = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - DAY, verifiedAt: null }],
        documents: [doc({ updatedAt: NOW - 2 * DAY })],
      },
      { now: NOW },
    );
    expect(never.verification.state).toBe("never");
    expect(never.detail).toContain("No restore test is on record");
  });

  it("reports a tested restore and flags one predating the newest copy", () => {
    const tested = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - 2 * DAY, verifiedAt: NOW - DAY }],
        documents: [doc({ updatedAt: NOW - 3 * DAY })],
      },
      { now: NOW },
    );
    expect(tested.verification).toMatchObject({
      state: "tested",
      lastTestedAt: NOW - DAY,
      predatesLatestBackup: false,
    });
    expect(tested.detail).toContain("Restore last tested 1 day ago");

    const staleTest = describeBackupHealth(
      {
        backups: [{ createdAt: NOW - DAY }],
        lastRestoreTestAt: NOW - 20 * DAY,
        documents: [doc({ updatedAt: NOW - 2 * DAY })],
      },
      { now: NOW },
    );
    expect(staleTest.verification.predatesLatestBackup).toBe(true);
    expect(staleTest.notes.join(" ")).toContain("before the newest backup");
  });
});

describe("defensive behaviour and copy", () => {
  it("never throws on corrupt input and counts what it cannot read", () => {
    const health = describeBackupHealth(
      {
        // Deliberately malformed shapes a coordinator might persist.
        backups: [
          { createdAt: "junk" },
          null as never,
          { createdAt: NOW + 3 * DAY, source: "file" },
        ],
        documents: [
          null as never,
          doc({ updatedAt: Number.NaN }),
          doc({ id: "doc-3", updatedAt: NOW - HOUR }),
        ],
      },
      { now: NOW },
    );
    expect(health.history.unreadableCount).toBe(2);
    expect(health.history.futureDatedCount).toBe(1);
    expect(health.freshness.band).toBe("future");
    expect(health.notes.join(" ")).toContain("dated in the future");
    expect(health.notes.join(" ")).toContain("no readable date");
    expect(() =>
      describeBackupHealth(null as never, { now: "junk" as never }),
    ).not.toThrow();
  });

  it("keeps copy descriptive across standings", () => {
    const scenarios = [
      describeBackupHealth({ documents: [doc()] }, { now: NOW }),
      describeBackupHealth(
        { backups: [{ createdAt: NOW - 90 * DAY }], documents: [doc({ updatedAt: NOW })] },
        { now: NOW },
      ),
      describeBackupHealth(
        { backups: [{ createdAt: NOW - 90 * DAY }], documents: [doc()] },
        { now: NOW },
      ),
    ];
    for (const health of scenarios) {
      const copy = `${health.headline} ${health.detail} ${health.suggestion ?? ""}`;
      expect(copy).not.toMatch(/overdue|failed|at risk|danger|warning|score/i);
    }
  });

  it("is deterministic for a fixed clock", () => {
    const input = {
      backups: [{ createdAt: NOW - 2 * DAY, source: "file" }],
      documents: [doc({ updatedAt: NOW - HOUR })],
    };
    expect(describeBackupHealth(input, { now: NOW })).toEqual(
      describeBackupHealth(input, { now: NOW }),
    );
    expect(describeBackupHealth(input, { now: NOW }).now).toBe(NOW);
  });
});
