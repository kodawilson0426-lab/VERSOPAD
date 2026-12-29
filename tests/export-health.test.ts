/*
 * Export health (wave 16, lane 8): descriptive layer over export
 * metadata — per-document currency against the last edit, format
 * fidelity, and export history. The properties under test are the
 * ones a panel would rely on:
 *
 *   - Currency is judged against edits, not the calendar: an old
 *     export of an unchanged document is current; a recent export
 *     edited since is behind.
 *   - A current reading copy (PDF/DOCX) is never presented as an
 *     exact/recoverable copy.
 *   - Failed, cancelled, zero-byte, and unknown-outcome attempts
 *     never count as exports; an undated success makes currency
 *     unknown, never assumed.
 *   - Private documents count but their titles are never listed.
 *   - Corrupt records/documents degrade field-by-field, are counted
 *     as unreadable/unknown, and never throw.
 *   - Copy is descriptive: ages and counts, no score, no
 *     overdue/at-risk framing.
 */
import { describe, expect, it } from "vitest";
import {
  EXPORT_CLOCK_SKEW_TOLERANCE_MS,
  describeDocumentExport,
  describeExportHealth,
  exportDestinationLabel,
  exportFormatInfo,
  exportFormatLabel,
  exportFormatsForDocumentType,
  formatExportAge,
  formatExportAgeShort,
  formatExportSize,
  isExactExportFormat,
  normalizeExportDestination,
  normalizeExportDocumentType,
  normalizeExportFormat,
  normalizeExportOutcome,
  normalizeExportRecord,
  parseExportTime,
  resolveExportFormatFilter,
  summarizeExportHistory,
  type ExportLibraryDocumentInput,
  type ExportRecordInput,
} from "../src/foundation/exportHealth";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function doc(
  overrides: Partial<ExportLibraryDocumentInput> = {},
): ExportLibraryDocumentInput {
  return {
    id: "doc-1",
    title: "First Song",
    docType: "song",
    createdAt: NOW - 90 * DAY,
    updatedAt: NOW - 40 * DAY,
    wordCount: 400,
    ...overrides,
  };
}

function record(
  overrides: Partial<ExportRecordInput> = {},
): ExportRecordInput {
  return {
    documentId: "doc-1",
    format: "pdf",
    exportedAt: NOW - 39 * DAY,
    sizeBytes: 48_000,
    ...overrides,
  };
}

describe("parseExportTime and formatting", () => {
  it("reads epoch ms, ISO strings, HTTP dates, and Dates", () => {
    expect(parseExportTime(NOW)).toBe(NOW);
    expect(parseExportTime(new Date(NOW).toISOString())).toBe(NOW);
    expect(parseExportTime(new Date(NOW).toUTCString())).toBe(NOW);
    expect(parseExportTime(new Date(NOW))).toBe(NOW);
  });

  it("rejects unset sentinels and non-dates instead of guessing", () => {
    expect(parseExportTime(0)).toBeNull();
    expect(parseExportTime(-5)).toBeNull();
    expect(parseExportTime(Number.NaN)).toBeNull();
    expect(parseExportTime("")).toBeNull();
    expect(parseExportTime("1234567890")).toBeNull();
    expect(parseExportTime("first-song.pdf")).toBeNull();
    expect(parseExportTime(null)).toBeNull();
    expect(parseExportTime(undefined)).toBeNull();
  });

  it("formats ages and sizes in writer-facing terms", () => {
    expect(formatExportAge(null)).toBe("never");
    expect(formatExportAge(30_000)).toBe("just now");
    expect(formatExportAge(3 * HOUR)).toBe("3 hours ago");
    expect(formatExportAge(-2 * HOUR)).toBe("in 2 hours");
    expect(formatExportAgeShort(3 * HOUR)).toBe("3h ago");
    expect(formatExportAgeShort(null)).toBe("never");
    expect(formatExportSize(812)).toBe("812 B");
    expect(formatExportSize(48 * 1024)).toBe("48 KB");
    expect(formatExportSize(null)).toBe("unknown size");
    expect(formatExportSize(-1)).toBe("unknown size");
  });
});

describe("format normalization and fidelity", () => {
  it("reads ids, aliases, MIME types, extensions, and filenames", () => {
    expect(normalizeExportFormat("markdown")).toBe("markdown");
    expect(normalizeExportFormat("md")).toBe("markdown");
    expect(normalizeExportFormat(".docx")).toBe("docx");
    expect(normalizeExportFormat("word")).toBe("docx");
    expect(normalizeExportFormat("application/pdf")).toBe("pdf");
    expect(normalizeExportFormat("text/markdown")).toBe("markdown");
    expect(normalizeExportFormat("text/plain")).toBe("txt");
    expect(normalizeExportFormat("application/epub+zip")).toBe("epub");
    expect(normalizeExportFormat("Final Draft")).toBe("fdx");
    expect(normalizeExportFormat("my-song.PDF")).toBe("pdf");
    // The extension wins over words in the name.
    expect(normalizeExportFormat("pdf-notes.txt")).toBe("txt");
    expect(normalizeExportFormat("script.spmd")).toBe("fountain");
  });

  it("keeps unrecognized formats honestly unknown", () => {
    expect(normalizeExportFormat("doc")).toBe("unknown");
    expect(normalizeExportFormat("song.doc")).toBe("unknown");
    expect(normalizeExportFormat("rtf")).toBe("unknown");
    expect(normalizeExportFormat("")).toBe("unknown");
    expect(normalizeExportFormat(null)).toBe("unknown");
    expect(normalizeExportFormat(42)).toBe("unknown");
  });

  it("classifies fidelity and round-tripping per format", () => {
    expect(exportFormatInfo("json")).toMatchObject({
      fidelity: "exact",
      roundTrips: true,
      binary: false,
      extension: "json",
    });
    expect(exportFormatInfo("markdown").fidelity).toBe("round-trip");
    expect(exportFormatInfo("txt")).toMatchObject({
      fidelity: "plain",
      roundTrips: true,
    });
    expect(exportFormatInfo("pdf")).toMatchObject({
      fidelity: "print",
      roundTrips: false,
      binary: true,
    });
    expect(exportFormatInfo("docx").fidelity).toBe("document");
    expect(exportFormatInfo("fdx").binary).toBe(true);
    expect(exportFormatLabel("epub")).toBe("EPUB ebook");
    expect(exportFormatLabel("unknown")).toBe("Unknown format");
  });

  it("offers Fountain/FDX only to screenplays", () => {
    expect(exportFormatsForDocumentType("song")).toEqual([
      "txt",
      "markdown",
      "docx",
      "pdf",
      "epub",
      "json",
    ]);
    expect(exportFormatsForDocumentType("screenplay")).toContain("fountain");
    expect(exportFormatsForDocumentType("screenplay")).toContain("fdx");
    expect(exportFormatsForDocumentType("banana")).not.toContain("fountain");
    expect(normalizeExportDocumentType("novel")).toBe("novel");
    expect(normalizeExportDocumentType("banana")).toBeNull();
  });

  it("counts Fountain as exact only for a screenplay", () => {
    expect(isExactExportFormat("json", "song")).toBe(true);
    expect(isExactExportFormat("fountain", "screenplay")).toBe(true);
    expect(isExactExportFormat("fountain", "song")).toBe(false);
    expect(isExactExportFormat("pdf", "screenplay")).toBe(false);
  });
});

describe("outcome and destination normalization", () => {
  it("reads outcome synonyms", () => {
    expect(normalizeExportOutcome("success")).toBe("succeeded");
    expect(normalizeExportOutcome("completed")).toBe("succeeded");
    expect(normalizeExportOutcome("shared")).toBe("succeeded");
    expect(normalizeExportOutcome("error")).toBe("failed");
    expect(normalizeExportOutcome("cancelled by user")).toBe("cancelled");
    expect(normalizeExportOutcome("pending")).toBe("unknown");
    expect(normalizeExportOutcome(undefined)).toBe("unknown");
  });

  it("reads destination synonyms", () => {
    expect(normalizeExportDestination("download")).toBe("file");
    expect(normalizeExportDestination("share sheet")).toBe("share");
    expect(normalizeExportDestination("email")).toBe("share");
    expect(normalizeExportDestination("clipboard")).toBe("clipboard");
    expect(normalizeExportDestination("printer")).toBe("print");
    expect(normalizeExportDestination("carrier pigeon")).toBe("unknown");
    expect(exportDestinationLabel("share")).toBe("share sheet");
  });
});

describe("normalizeExportRecord", () => {
  it("accepts aliases for document, time, format, and size", () => {
    const normalized = normalizeExportRecord({
      docId: " doc-9 ",
      documentIds: ["doc-9", "doc-2", ""],
      mimeType: "application/pdf",
      completedAt: new Date(NOW).toISOString(),
      bytes: 1234.9,
    });
    expect(normalized.documentIds).toEqual(["doc-9", "doc-2"]);
    expect(normalized.format).toBe("pdf");
    expect(normalized.at).toBe(NOW);
    expect(normalized.sizeBytes).toBe(1234);
  });

  it("assumes success only when no outcome was recorded", () => {
    const assumed = normalizeExportRecord(record());
    expect(assumed.outcome).toBe("succeeded");
    expect(assumed.outcomeExplicit).toBe(false);

    const explicit = normalizeExportRecord(record({ outcome: "unknown" }));
    expect(explicit.outcome).toBe("unknown");
    expect(explicit.outcomeExplicit).toBe(true);

    expect(normalizeExportRecord(record({ succeeded: false })).outcome).toBe(
      "failed",
    );
    expect(normalizeExportRecord(record({ shared: false })).outcome).toBe(
      "cancelled",
    );
    expect(normalizeExportRecord(record({ shared: true })).outcome).toBe(
      "succeeded",
    );
  });

  it("turns a zero-byte success into an empty file that does not count", () => {
    const normalized = normalizeExportRecord(record({ sizeBytes: 0 }));
    expect(normalized.outcome).toBe("succeeded");
    expect(normalized.effectiveOutcome).toBe("empty-file");
  });

  it("flags filename/format mismatches", () => {
    expect(
      normalizeExportRecord(record({ filename: "first-song.docx" }))
        .filenameFormatMismatch,
    ).toBe(true);
    expect(
      normalizeExportRecord(record({ filename: "first-song.pdf" }))
        .filenameFormatMismatch,
    ).toBe(false);
    expect(normalizeExportRecord(record()).filenameFormatMismatch).toBe(false);
  });

  it("degrades corrupt records instead of throwing", () => {
    const normalized = normalizeExportRecord({
      documentId: 7 as unknown as string,
      format: {} as unknown as string,
      exportedAt: "not a date",
      sizeBytes: Number.NaN,
    });
    expect(normalized.documentIds).toEqual([]);
    expect(normalized.format).toBe("unknown");
    expect(normalized.at).toBeNull();
    expect(normalized.sizeBytes).toBeNull();
    expect(normalizeExportRecord(null).at).toBeNull();
    expect(normalizeExportRecord(undefined).format).toBe("unknown");
  });
});

describe("describeDocumentExport currency", () => {
  it("an old export of an unchanged document is current", () => {
    const result = describeDocumentExport(doc(), [record()], { now: NOW });
    expect(result.state).toBe("current");
    expect(result.currentFormats).toEqual(["pdf"]);
    expect(result.behindFormats).toEqual([]);
    expect(result.neverFormats).toContain("json");
    expect(result.shortLabel).toBe("Exported · current");
    expect(result.headline).toContain("exported and current");
  });

  it("an export at the exact edit moment is current", () => {
    const result = describeDocumentExport(
      doc({ updatedAt: NOW - DAY }),
      [record({ exportedAt: NOW - DAY })],
      { now: NOW },
    );
    expect(result.state).toBe("current");
  });

  it("edits after the export make it behind, with the lag", () => {
    const result = describeDocumentExport(
      doc({ updatedAt: NOW - HOUR }),
      [record({ exportedAt: NOW - 2 * DAY })],
      { now: NOW },
    );
    expect(result.state).toBe("behind-edits");
    expect(result.behindFormats).toEqual(["pdf"]);
    expect(result.editLagMs).toBe(2 * DAY - HOUR);
    expect(result.suggestion).toContain("Re-exporting");
  });

  it("judges currency on the exported version stamp when recorded", () => {
    // Exported today, but of a snapshot from before the last edit.
    const stale = describeDocumentExport(
      doc({ updatedAt: NOW - DAY }),
      [
        record({
          exportedAt: NOW - HOUR,
          sourceUpdatedAt: NOW - 3 * DAY,
        }),
      ],
      { now: NOW },
    );
    expect(stale.state).toBe("behind-edits");
    expect(stale.exportedVersionAt).toBe(NOW - 3 * DAY);

    const fresh = describeDocumentExport(
      doc({ updatedAt: NOW - DAY }),
      [
        record({
          exportedAt: NOW - HOUR,
          sourceUpdatedAt: NOW - DAY,
        }),
      ],
      { now: NOW },
    );
    expect(fresh.state).toBe("current");
  });

  it("never-exported, and failed attempts do not change that", () => {
    const none = describeDocumentExport(doc(), [], { now: NOW });
    expect(none.state).toBe("never-exported");
    expect(none.latestExportAt).toBeNull();
    expect(none.latestExportAgeLabel).toBe("never");

    const failedOnly = describeDocumentExport(
      doc(),
      [record({ outcome: "failed" }), record({ shared: false })],
      { now: NOW },
    );
    expect(failedOnly.state).toBe("never-exported");
    expect(failedOnly.exportCount).toBe(0);
    expect(failedOnly.failedAttemptCount).toBe(1);
    expect(failedOnly.cancelledAttemptCount).toBe(1);
    expect(failedOnly.detail).toContain("none completed");
  });

  it("a zero-byte success does not make a document current", () => {
    const result = describeDocumentExport(
      doc(),
      [record({ sizeBytes: 0 })],
      { now: NOW },
    );
    expect(result.state).toBe("never-exported");
    expect(result.failedAttemptCount).toBe(1);
  });

  it("an undated success makes currency unknown, not current or never", () => {
    const result = describeDocumentExport(
      doc(),
      [record({ exportedAt: undefined })],
      { now: NOW },
    );
    expect(result.state).toBe("unknown");
    expect(result.exportCount).toBe(1);
    expect(result.undatedFormats).toEqual(["pdf"]);
    expect(result.currentFormats).toEqual([]);
    expect(result.suggestion).toBeNull();
  });

  it("a document with no readable edit time is unknown, not current", () => {
    const result = describeDocumentExport(
      doc({ updatedAt: undefined }),
      [record()],
      { now: NOW },
    );
    expect(result.state).toBe("unknown");
    expect(result.currentFormats).toEqual([]);
    expect(result.behindFormats).toEqual([]);
  });

  it("empty documents are not a gap; emptied-after-export is behind", () => {
    const empty = describeDocumentExport(doc({ wordCount: 0 }), [], {
      now: NOW,
    });
    expect(empty.state).toBe("empty");
    expect(empty.suggestion).toBeNull();

    const emptied = describeDocumentExport(
      doc({ wordCount: 0, updatedAt: NOW - HOUR }),
      [record({ exportedAt: NOW - DAY })],
      { now: NOW },
    );
    expect(emptied.state).toBe("behind-edits");
  });

  it("tracks exact and round-trip currency separately from any-format", () => {
    const pdfOnly = describeDocumentExport(doc(), [record()], { now: NOW });
    expect(pdfOnly.hasCurrentExactExport).toBe(false);
    expect(pdfOnly.hasCurrentRoundTripExport).toBe(false);
    expect(pdfOnly.suggestion).toContain("JSON backup");

    const markdown = describeDocumentExport(
      doc(),
      [record({ format: "markdown" })],
      { now: NOW },
    );
    expect(markdown.hasCurrentRoundTripExport).toBe(true);
    expect(markdown.hasCurrentExactExport).toBe(false);

    const json = describeDocumentExport(
      doc(),
      [record({ format: "json" })],
      { now: NOW },
    );
    expect(json.hasCurrentExactExport).toBe(true);
    expect(json.suggestion).toBeNull();
  });

  it("a screenplay's current Fountain export is exact", () => {
    const result = describeDocumentExport(
      doc({ docType: "screenplay" }),
      [record({ format: "fountain" })],
      { now: NOW },
    );
    expect(result.state).toBe("current");
    expect(result.hasCurrentExactExport).toBe(true);
    expect(result.applicableFormats).toContain("fdx");
  });

  it("multi-document exports count for every named document", () => {
    const result = describeDocumentExport(
      doc({ id: "doc-2" }),
      [record({ documentId: undefined, documentIds: ["doc-1", "doc-2"] })],
      { now: NOW },
    );
    expect(result.state).toBe("current");
  });

  it("exports naming other documents do not count", () => {
    const result = describeDocumentExport(
      doc(),
      [record({ documentId: "someone-else" })],
      { now: NOW },
    );
    expect(result.state).toBe("never-exported");
    expect(result.attemptCount).toBe(0);
  });

  it("a format filter judges currency only in those formats", () => {
    const filtered = describeDocumentExport(doc(), [record()], {
      now: NOW,
      formats: ["json"],
    });
    expect(filtered.state).toBe("never-exported");
    expect(filtered.formatFilter).toEqual(["json"]);
    expect(filtered.neverFormats).toEqual(["json"]);

    // Unreadable filter entries are dropped; none readable = no filter.
    expect(resolveExportFormatFilter({ formats: ["banana"] })).toBeNull();
    expect(resolveExportFormatFilter({ formats: ["md", "md", "pdf"] })).toEqual([
      "markdown",
      "pdf",
    ]);
    expect(resolveExportFormatFilter()).toBeNull();
  });

  it("an unknown-format export can be current, and is named as such", () => {
    const result = describeDocumentExport(
      doc(),
      [record({ format: "rtf" })],
      { now: NOW },
    );
    expect(result.state).toBe("current");
    expect(result.currentFormats).toEqual([]);
    expect(result.exportedFormats).toEqual(["unknown"]);
    expect(result.hasCurrentExactExport).toBe(false);
    expect(result.detail).toContain("unknown-format export");
    expect(result.detail).not.toContain("in a  export");
  });

  it("never lists a private document's title", () => {
    const result = describeDocumentExport(
      doc({ title: "Secret Song", metadata: { private: true } }),
      [],
      { now: NOW },
    );
    expect(result.title).toBeNull();
    expect(result.isPrivate).toBe(true);
    expect(result.headline).not.toContain("Secret Song");
    expect(JSON.stringify(result)).not.toContain("Secret Song");
  });
});

describe("summarizeExportHistory", () => {
  it("counts outcomes, formats, destinations, and sizes", () => {
    const history = summarizeExportHistory(
      [
        record({ exportedAt: NOW - 3 * DAY, destination: "file" }),
        record({
          format: "markdown",
          exportedAt: NOW - DAY,
          destination: "share",
          sizeBytes: 2_000,
          outcome: "succeeded",
        }),
        record({ exportedAt: NOW - 2 * DAY, outcome: "failed" }),
        record({ exportedAt: NOW - HOUR, shared: false }),
        record({ exportedAt: NOW - 12 * HOUR, sizeBytes: 0 }),
        record({ exportedAt: NOW - 6 * HOUR, outcome: "pending" }),
      ],
      { now: NOW },
    );
    expect(history.recordCount).toBe(6);
    expect(history.successfulCount).toBe(2);
    expect(history.failedCount).toBe(1);
    expect(history.cancelledCount).toBe(1);
    expect(history.emptyFileCount).toBe(1);
    expect(history.unknownOutcomeCount).toBe(1);
    expect(history.successfulFormatCount).toBe(2);
    expect(history.latestSuccessfulAt).toBe(NOW - DAY);
    expect(history.oldestSuccessfulAt).toBe(NOW - 3 * DAY);
    expect(history.spanMs).toBe(2 * DAY);
    expect(history.medianGapMs).toBe(2 * DAY);
    expect(history.cadenceLabel).toBe("about every 2 days");
    expect(history.totalSuccessfulBytes).toBe(50_000);
    expect(history.averageSuccessfulBytes).toBe(25_000);
    expect(history.successfulBytesPartial).toBe(false);
    expect(history.label).toContain("2 exports in 2 formats");
    const pdf = history.byFormat.find((entry) => entry.format === "pdf");
    expect(pdf?.attemptCount).toBe(5);
    expect(pdf?.successfulCount).toBe(1);
    expect(pdf?.documentCount).toBe(1);
    const share = history.byDestination.find(
      (entry) => entry.destination === "share",
    );
    expect(share?.successfulCount).toBe(1);
  });

  it("computes the success rate only over explicit outcomes", () => {
    const assumed = summarizeExportHistory([record(), record()], {
      now: NOW,
    });
    expect(assumed.explicitOutcomeCount).toBe(0);
    expect(assumed.explicitSuccessRate).toBeNull();

    const explicit = summarizeExportHistory(
      [
        record({ outcome: "succeeded" }),
        record({ outcome: "failed" }),
        record({ outcome: "succeeded", sizeBytes: 0 }),
        record(),
      ],
      { now: NOW },
    );
    expect(explicit.explicitOutcomeCount).toBe(3);
    // The zero-byte "success" is not a success in the rate either.
    expect(explicit.explicitSuccessRate).toBeCloseTo(1 / 3);
  });

  it("counts undated, future-dated, unattributed, and duplicate records", () => {
    const history = summarizeExportHistory(
      [
        record({ exportedAt: undefined }),
        record({ exportedAt: NOW + 2 * DAY }),
        record({ documentId: undefined, exportedAt: NOW - DAY }),
        record({
          documentId: undefined,
          documentIds: ["a", "b"],
          format: "json",
          exportedAt: NOW - DAY,
        }),
        record({ exportedAt: NOW - DAY }),
        record({ exportedAt: NOW - DAY }),
      ],
      { now: NOW },
    );
    expect(history.undatedSuccessfulCount).toBe(1);
    expect(history.unreadableCount).toBe(1);
    expect(history.futureDatedCount).toBe(1);
    expect(history.unattributedSuccessfulCount).toBe(1);
    expect(history.multiDocumentSuccessfulCount).toBe(1);
    expect(history.distinctDocumentCount).toBe(3);
    expect(history.duplicateCount).toBe(1);
  });

  it("tolerates small clock skew before calling a stamp future", () => {
    const within = summarizeExportHistory(
      [record({ exportedAt: NOW + EXPORT_CLOCK_SKEW_TOLERANCE_MS })],
      { now: NOW },
    );
    expect(within.futureDatedCount).toBe(0);
    const beyond = summarizeExportHistory(
      [record({ exportedAt: NOW + EXPORT_CLOCK_SKEW_TOLERANCE_MS + 1 })],
      { now: NOW },
    );
    expect(beyond.futureDatedCount).toBe(1);
  });

  it("handles no records and a single record", () => {
    const none = summarizeExportHistory(null, { now: NOW });
    expect(none.recordCount).toBe(0);
    expect(none.label).toBe("No exports on record");
    expect(none.cadenceLabel).toBeNull();
    expect(none.totalSuccessfulBytes).toBeNull();

    const single = summarizeExportHistory(record(), { now: NOW });
    expect(single.successfulCount).toBe(1);
    expect(single.spanMs).toBeNull();
    expect(single.gapsMs).toEqual([]);
  });

  it("unknown-format successes are labelled, not counted as 0 formats", () => {
    const history = summarizeExportHistory([record({ format: "rtf" })], {
      now: NOW,
    });
    expect(history.successfulFormatCount).toBe(0);
    expect(history.label).toContain("1 export in an unknown format");
  });

  it("partial sizes are flagged, not silently totalled", () => {
    const history = summarizeExportHistory(
      [record(), record({ format: "txt", sizeBytes: undefined })],
      { now: NOW },
    );
    expect(history.totalSuccessfulBytes).toBe(48_000);
    expect(history.sizedSuccessfulCount).toBe(1);
    expect(history.successfulBytesPartial).toBe(true);
  });
});

describe("describeExportHealth standings", () => {
  it("history-only when no library is supplied", () => {
    const result = describeExportHealth(
      { exports: [record({ exportedAt: NOW - 3 * HOUR })] },
      { now: NOW },
    );
    expect(result.standing).toBe("history-only");
    expect(result.headline).toBe("Last export 3 hours ago");
    expect(result.coverage.libraryDocumentCount).toBeNull();
    expect(result.suggestion).toBeNull();
  });

  it("nothing-to-export for an empty or all-empty library", () => {
    expect(describeExportHealth({ documents: [] }, { now: NOW }).standing).toBe(
      "nothing-to-export",
    );
    const allEmpty = describeExportHealth(
      { documents: [doc({ wordCount: 0 })] },
      { now: NOW },
    );
    expect(allEmpty.standing).toBe("nothing-to-export");
    expect(allEmpty.coverage.emptyCount).toBe(1);
    expect(allEmpty.suggestion).toBeNull();
  });

  it("no-exports-yet when nothing has ever left the app", () => {
    const result = describeExportHealth(
      { documents: [doc(), doc({ id: "doc-2", title: "Second" })] },
      { now: NOW },
    );
    expect(result.standing).toBe("no-exports-yet");
    expect(result.coverage.neverCount).toBe(2);
    expect(result.shortLabel).toBe("No exports");
    expect(result.suggestion).toContain("2 documents");
  });

  it("all-current, with the exact-copy split stated honestly", () => {
    const readingOnly = describeExportHealth(
      { documents: [doc()], exports: [record()] },
      { now: NOW },
    );
    expect(readingOnly.standing).toBe("all-current");
    expect(readingOnly.headline).toContain("in some format");
    expect(readingOnly.coverage.currentWithoutExactCount).toBe(1);
    expect(readingOnly.coverage.fullyCurrent).toBe(true);
    expect(readingOnly.suggestion).toContain("JSON backup");

    const exact = describeExportHealth(
      { documents: [doc()], exports: [record({ format: "json" })] },
      { now: NOW },
    );
    expect(exact.headline).toBe("Every document is exported and current");
    expect(exact.coverage.currentExactCount).toBe(1);
    expect(exact.suggestion).toBeNull();
  });

  it("behind, never, and mixed standings", () => {
    const documents = [
      doc({ id: "a", title: "A", updatedAt: NOW - HOUR }),
      doc({ id: "b", title: "B", updatedAt: NOW - HOUR }),
      doc({ id: "c", title: "C", updatedAt: NOW - 40 * DAY }),
    ];
    const exports = [
      record({ documentId: "a", exportedAt: NOW - DAY }),
      record({ documentId: "c", exportedAt: NOW - 39 * DAY }),
    ];
    const mixed = describeExportHealth({ documents, exports }, { now: NOW });
    expect(mixed.standing).toBe("never-and-behind");
    expect(mixed.coverage.behindCount).toBe(1);
    expect(mixed.coverage.neverCount).toBe(1);
    expect(mixed.coverage.currentCount).toBe(1);
    expect(mixed.coverage.gapWordCount).toBe(800);
    expect(mixed.coverage.newestGapEditAt).toBe(NOW - HOUR);
    expect(mixed.coverage.attentionDocuments.map((d) => d.id).sort()).toEqual([
      "a",
      "b",
    ]);

    const behindOnly = describeExportHealth(
      { documents: [documents[0] as ExportLibraryDocumentInput], exports },
      { now: NOW },
    );
    expect(behindOnly.standing).toBe("exports-behind-edits");

    const neverOnly = describeExportHealth(
      {
        documents: [
          documents[1] as ExportLibraryDocumentInput,
          documents[2] as ExportLibraryDocumentInput,
        ],
        exports,
      },
      { now: NOW },
    );
    expect(neverOnly.standing).toBe("some-never-exported");
  });

  it("currency-partly-unknown when only undated exports exist", () => {
    const result = describeExportHealth(
      {
        documents: [doc()],
        exports: [record({ exportedAt: undefined })],
      },
      { now: NOW },
    );
    expect(result.standing).toBe("currency-partly-unknown");
    expect(result.coverage.unknownCount).toBe(1);
    expect(result.coverage.fullyCurrent).toBe(false);
    expect(result.notes.join(" ")).toContain("no readable date");
  });

  it("uses the lastExport convenience only when no log exists", () => {
    const fromConvenience = describeExportHealth(
      { documents: [doc()], lastExport: record() },
      { now: NOW },
    );
    expect(fromConvenience.standing).toBe("all-current");

    const logWins = describeExportHealth(
      {
        documents: [doc()],
        exports: [record({ outcome: "failed" })],
        lastExport: record(),
      },
      { now: NOW },
    );
    expect(logWins.standing).toBe("no-exports-yet");
    expect(logWins.history.recordCount).toBe(1);
  });

  it("caps listed documents while counts stay complete", () => {
    const documents = Array.from({ length: 8 }, (_, i) =>
      doc({ id: `doc-${i}`, title: `Song ${i}` }),
    );
    const result = describeExportHealth(
      { documents },
      { now: NOW, maxListedDocuments: 3 },
    );
    expect(result.coverage.neverCount).toBe(8);
    expect(result.coverage.documents).toHaveLength(3);
    expect(result.coverage.omittedDocumentCount).toBe(5);
    expect(result.coverage.attentionDocuments).toHaveLength(3);
    expect(result.coverage.omittedAttentionCount).toBe(5);
  });

  it("folds duplicate library ids onto the newest edit", () => {
    const result = describeExportHealth(
      {
        documents: [
          doc({ updatedAt: NOW - 40 * DAY }),
          doc({ updatedAt: NOW - HOUR }),
        ],
        exports: [record({ exportedAt: NOW - DAY })],
      },
      { now: NOW },
    );
    expect(result.coverage.libraryDocumentCount).toBe(1);
    expect(result.coverage.duplicateDocumentCount).toBe(1);
    // Judged against the newer edit, so the export is behind.
    expect(result.standing).toBe("exports-behind-edits");
    expect(result.notes.join(" ")).toContain("duplicate");
  });

  it("notes orphan and unattributed exports without counting them", () => {
    const result = describeExportHealth(
      {
        documents: [doc()],
        exports: [
          record({ documentId: "deleted-doc" }),
          record({ documentId: undefined, format: "json" }),
        ],
      },
      { now: NOW },
    );
    expect(result.standing).toBe("no-exports-yet");
    expect(result.coverage.orphanSuccessfulCount).toBe(1);
    expect(result.notes.join(" ")).toContain("no longer in the library");
    expect(result.notes.join(" ")).toContain("names no document");
  });

  it("private documents count toward gaps but are never titled", () => {
    const result = describeExportHealth(
      {
        documents: [
          doc({
            id: "secret",
            title: "Secret Song",
            metadata: { private: true },
          }),
          doc({ id: "open", title: "Open Song" }),
        ],
      },
      { now: NOW },
    );
    expect(result.coverage.neverCount).toBe(2);
    expect(result.coverage.privateCount).toBe(1);
    expect(JSON.stringify(result)).not.toContain("Secret Song");
    expect(result.notes.join(" ")).toContain("titles are not listed");
  });

  it("a format filter changes the standing and is noted", () => {
    const result = describeExportHealth(
      { documents: [doc()], exports: [record()] },
      { now: NOW, formats: ["json"] },
    );
    expect(result.standing).toBe("no-exports-yet");
    expect(result.history.successfulCount).toBe(1);
    expect(result.notes.join(" ")).toContain("judged only in JSON backup");
  });

  it("corrupt input degrades and never throws", () => {
    const result = describeExportHealth(
      {
        documents: [
          null as unknown as ExportLibraryDocumentInput,
          doc({ updatedAt: "garbage" as unknown as number }),
        ],
        exports: [
          null as unknown as ExportRecordInput,
          record({ exportedAt: "garbage" }),
        ],
      },
      { now: "garbage" as unknown as number },
    );
    expect(result.coverage.libraryDocumentCount).toBe(2);
    expect(result.history.recordCount).toBe(2);
    expect(typeof result.headline).toBe("string");
    expect(describeExportHealth().standing).toBe("history-only");
    expect(describeExportHealth(null as unknown as object).headline).toBe(
      "No exports on record",
    );
  });

  it("copy stays descriptive — no score or at-risk framing", () => {
    const scenarios = [
      describeExportHealth({ documents: [doc()] }, { now: NOW }),
      describeExportHealth(
        {
          documents: [doc({ updatedAt: NOW - HOUR })],
          exports: [record({ exportedAt: NOW - 90 * DAY })],
        },
        { now: NOW },
      ),
      describeExportHealth({ documents: [doc()], exports: [record()] }, { now: NOW }),
    ];
    for (const result of scenarios) {
      const copy = `${result.headline} ${result.detail} ${result.suggestion ?? ""}`;
      expect(copy).not.toMatch(/overdue|at risk|score|streak|failed to/i);
    }
  });
});
