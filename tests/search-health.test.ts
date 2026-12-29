/*
 * Search health (wave 17, lane 8): descriptive layer over the
 * global-search index and search attempts. The properties under
 * test are the ones a panel would rely on:
 *
 *   - Presence/currency and depth are separate axes: a stale index
 *     entry, a missing document, and a title-only document are
 *     three different facts and are never presented as each other.
 *   - Locked private documents are excluded by design, never a
 *     gap; an entry that survives a lock is the one real alarm.
 *   - No inventory (or no timestamps) means unknown, never assumed
 *     current and never called missing; stats alone imply only an
 *     aggregate shortfall.
 *   - Zero-result rates exclude empty queries, filtered zeros are
 *     called out, counts at the limit are floors, and terms past
 *     the search cap are flagged as ignored.
 *   - Private titles and query text never appear in any result.
 *   - Corrupt records degrade field-by-field and never throw.
 *   - Copy is descriptive: ages and counts, no score, no
 *     overdue/at-risk framing, no suggestion to unlock.
 */
import { describe, expect, it } from "vitest";
import {
  SEARCH_CLOCK_SKEW_TOLERANCE_MS,
  describeDocumentSearchability,
  describeSearchHealth,
  formatSearchAge,
  formatSearchAgeShort,
  formatSearchDuration,
  normalizeSearchIndex,
  normalizeSearchKind,
  normalizeSearchOutcome,
  normalizeSearchRecord,
  parseSearchTime,
  resolveSearchBodyCharCap,
  resolveSlowSearchMs,
  searchKindLabel,
  summarizeSearchHistory,
  summarizeSearchIndex,
  type SearchIndexSnapshotInput,
  type SearchLibraryDocumentInput,
  type SearchRecordInput,
} from "../src/foundation/searchHealth";
import { buildGlobalSearchIndex } from "../src/foundation/globalSearch";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function doc(
  overrides: Partial<SearchLibraryDocumentInput> = {},
): SearchLibraryDocumentInput {
  return {
    id: "doc-1",
    title: "First Song",
    docType: "song",
    createdAt: NOW - 90 * DAY,
    updatedAt: NOW - 40 * DAY,
    wordCount: 400,
    bodyLoaded: true,
    bodyCharCount: 2_400,
    ...overrides,
  };
}

function index(
  overrides: Partial<SearchIndexSnapshotInput> = {},
): SearchIndexSnapshotInput {
  return {
    builtAt: NOW - 39 * DAY,
    entries: [
      {
        kind: "document",
        id: "doc-1",
        updatedAt: NOW - 40 * DAY,
        bodyCharCount: 2_400,
      },
    ],
    ...overrides,
  };
}

function search(
  overrides: Partial<SearchRecordInput> = {},
): SearchRecordInput {
  return {
    query: "ember harbor",
    searchedAt: NOW - HOUR,
    resultCount: 3,
    ...overrides,
  };
}

describe("parseSearchTime and formatting", () => {
  it("reads epoch ms, ISO strings, HTTP dates, and Dates", () => {
    expect(parseSearchTime(NOW)).toBe(NOW);
    expect(parseSearchTime(new Date(NOW).toISOString())).toBe(NOW);
    expect(parseSearchTime(new Date(NOW).toUTCString())).toBe(NOW);
    expect(parseSearchTime(new Date(NOW))).toBe(NOW);
  });

  it("rejects unset sentinels and non-dates instead of guessing", () => {
    expect(parseSearchTime(0)).toBeNull();
    expect(parseSearchTime(-5)).toBeNull();
    expect(parseSearchTime(Number.NaN)).toBeNull();
    expect(parseSearchTime("")).toBeNull();
    expect(parseSearchTime("1234567890")).toBeNull();
    expect(parseSearchTime("ember harbor")).toBeNull();
    expect(parseSearchTime(null)).toBeNull();
    expect(parseSearchTime(undefined)).toBeNull();
  });

  it("formats ages and durations in writer-facing terms", () => {
    expect(formatSearchAge(null)).toBe("never");
    expect(formatSearchAge(30_000)).toBe("just now");
    expect(formatSearchAge(3 * HOUR)).toBe("3 hours ago");
    expect(formatSearchAge(-2 * HOUR)).toBe("in 2 hours");
    expect(formatSearchAgeShort(3 * HOUR)).toBe("3h ago");
    expect(formatSearchAgeShort(null)).toBe("never");
    expect(formatSearchDuration(0.4)).toBe("under 1 ms");
    expect(formatSearchDuration(42)).toBe("42 ms");
    expect(formatSearchDuration(1_200)).toBe("1.2 seconds");
    expect(formatSearchDuration(1_000)).toBe("1 second");
    expect(formatSearchDuration(null)).toBe("unknown duration");
    expect(formatSearchDuration(-1)).toBe("unknown duration");
  });

  it("resolves options defensively", () => {
    expect(resolveSlowSearchMs()).toBe(100);
    expect(resolveSlowSearchMs({ slowSearchMs: 250 })).toBe(250);
    expect(resolveSlowSearchMs({ slowSearchMs: -1 })).toBe(100);
    expect(resolveSlowSearchMs({ slowSearchMs: Number.NaN })).toBe(100);
    expect(resolveSearchBodyCharCap()).toBe(200_000);
    expect(resolveSearchBodyCharCap({ bodyCharCap: 1_000 })).toBe(1_000);
    expect(resolveSearchBodyCharCap({ bodyCharCap: 0 })).toBe(200_000);
  });
});

describe("kind and outcome normalization", () => {
  it("reads index kinds and the panel's plain words", () => {
    expect(normalizeSearchKind("document")).toBe("document");
    expect(normalizeSearchKind("Pieces")).toBe("document");
    expect(normalizeSearchKind("sections")).toBe("section");
    expect(normalizeSearchKind("board entries")).toBe("entity");
    expect(normalizeSearchKind("clip")).toBe("clip");
    expect(normalizeSearchKind("inbox ideas")).toBe("inbox");
    expect(normalizeSearchKind("banana")).toBe("unknown");
    expect(normalizeSearchKind(null)).toBe("unknown");
    expect(searchKindLabel("document")).toBe("pieces");
    expect(searchKindLabel("inbox")).toBe("inbox ideas");
  });

  it("reads outcome synonyms", () => {
    expect(normalizeSearchOutcome("success")).toBe("succeeded");
    expect(normalizeSearchOutcome("completed")).toBe("succeeded");
    expect(normalizeSearchOutcome("error")).toBe("failed");
    expect(normalizeSearchOutcome("index not ready")).toBe("unknown");
    expect(normalizeSearchOutcome(undefined)).toBe("unknown");
  });
});

describe("normalizeSearchIndex", () => {
  it("accepts the object buildGlobalSearchIndex returns, as-is", () => {
    const built = buildGlobalSearchIndex({
      documents: [
        {
          id: "doc-1",
          title: "First Song",
          bodyText: "ember harbor light",
          updatedAt: NOW - DAY,
          sections: [{ id: "s1", label: "Verse 1", text: "ember" }],
        },
        {
          id: "secret",
          title: "Secret Song",
          bodyText: "hidden words",
          metadata: { private: true },
        },
      ],
    });
    const normalized = normalizeSearchIndex({ ...built, builtAt: NOW });
    expect(normalized.basis).toBe("entries");
    expect(normalized.indexedDocumentIds).toEqual(["doc-1"]);
    expect(normalized.stats?.excludedPrivate).toBe(1);
    const entry = normalized.entries.find((e) => e.kind === "document");
    expect(entry?.bodyCharCount).toBe("ember harbor light".length);
    expect(entry?.versionUpdatedAt).toBe(NOW - DAY);
    // Body text is measured, never retained.
    expect(JSON.stringify(normalized)).not.toContain("ember harbor light");
    expect(JSON.stringify(normalized)).not.toContain("hidden words");
  });

  it("classifies the basis by what the snapshot carries", () => {
    expect(normalizeSearchIndex(null).basis).toBe("none");
    expect(normalizeSearchIndex({}).basis).toBe("none");
    expect(normalizeSearchIndex({ builtAt: NOW }).basis).toBe("stats");
    expect(normalizeSearchIndex({ stats: { documents: 3 } }).basis).toBe("stats");
    expect(normalizeSearchIndex({ documentIds: ["a"] }).basis).toBe("ids");
    expect(normalizeSearchIndex({ entries: [] }).basis).toBe("entries");
    expect(normalizeSearchIndex({ entries: [] }).indexedDocumentIds).toEqual([]);
  });

  it("drops duplicate and malformed entries, counting them", () => {
    const normalized = normalizeSearchIndex({
      entries: [
        { kind: "document", id: "a" },
        { kind: "document", id: "a" },
        { kind: "section", id: "s1", documentId: "a" },
        // Same section id in another document is not a duplicate.
        { kind: "section", id: "s1", documentId: "b" },
        { kind: "document", id: "  " },
        null as unknown as { kind: string; id: string },
      ],
    });
    expect(normalized.entries).toHaveLength(3);
    expect(normalized.duplicateEntryCount).toBe(1);
    expect(normalized.malformedEntryCount).toBe(2);
    expect(normalized.indexedDocumentIds).toEqual(["a"]);
  });

  it("degrades corrupt snapshots instead of throwing", () => {
    const normalized = normalizeSearchIndex({
      builtAt: "garbage",
      stats: { documents: Number.NaN, skipped: -2 },
      entries: "nope" as unknown as [],
    });
    expect(normalized.builtAt).toBeNull();
    expect(normalized.stats).toBeNull();
    expect(normalized.basis).toBe("none");
  });
});

describe("describeDocumentSearchability", () => {
  it("an old index of an unchanged document is current", () => {
    const result = describeDocumentSearchability(doc(), index(), { now: NOW });
    expect(result.state).toBe("current");
    expect(result.depth).toBe("full-body");
    expect(result.isIndexed).toBe(true);
    expect(result.currencyBasis).toBe("version-stamp");
    expect(result.shortLabel).toBe("Searchable · current");
    expect(result.suggestion).toBeNull();
    expect(result.indexAgeLabel).toBe("6 weeks ago");
  });

  it("judges currency on the build moment when no version stamp exists", () => {
    const result = describeDocumentSearchability(
      doc({ updatedAt: NOW - HOUR }),
      index({
        builtAt: NOW - DAY,
        entries: [{ kind: "document", id: "doc-1" }],
      }),
      { now: NOW },
    );
    expect(result.state).toBe("stale");
    expect(result.currencyBasis).toBe("index-built");
    expect(result.editLagMs).toBe(DAY - HOUR);
    expect(result.headline).toContain("edits search cannot find yet");
    expect(result.suggestion).toContain("Rebuilding");
  });

  it("an edit at the exact indexed moment is current", () => {
    const result = describeDocumentSearchability(
      doc({ updatedAt: NOW - DAY }),
      index({
        entries: [{ kind: "document", id: "doc-1", updatedAt: NOW - DAY }],
      }),
      { now: NOW },
    );
    expect(result.state).toBe("current");
  });

  it("a document absent from a known inventory is not-indexed", () => {
    const result = describeDocumentSearchability(
      doc(),
      index({ entries: [] }),
      { now: NOW },
    );
    expect(result.state).toBe("not-indexed");
    expect(result.depth).toBe("none");
    expect(result.isIndexed).toBe(false);
    expect(result.suggestion).toContain("Rebuilding");
  });

  it("no inventory means unknown, never missing or current", () => {
    const statsOnly = describeDocumentSearchability(
      doc(),
      { builtAt: NOW - HOUR, stats: { documents: 12 } },
      { now: NOW },
    );
    expect(statsOnly.state).toBe("unknown");
    expect(statsOnly.isIndexed).toBeNull();
    expect(statsOnly.suggestion).toBeNull();

    const nothing = describeDocumentSearchability(doc(), null, { now: NOW });
    expect(nothing.state).toBe("unknown");
    expect(nothing.detail).toContain("No search index snapshot");
  });

  it("indexed but undated on either side is unknown currency", () => {
    const noEditTime = describeDocumentSearchability(
      doc({ updatedAt: undefined }),
      index(),
      { now: NOW },
    );
    expect(noEditTime.state).toBe("unknown");
    expect(noEditTime.isIndexed).toBe(true);

    const noStamps = describeDocumentSearchability(
      doc(),
      { entries: [{ kind: "document", id: "doc-1" }] },
      { now: NOW },
    );
    expect(noStamps.state).toBe("unknown");
    expect(noStamps.currencyBasis).toBe("none");
  });

  it("title-only is current but depth-limited, stated separately", () => {
    const result = describeDocumentSearchability(
      doc({ bodyLoaded: false, bodyCharCount: undefined }),
      index({
        entries: [{ kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY, bodyCharCount: 0 }],
      }),
      { now: NOW },
    );
    expect(result.state).toBe("current");
    expect(result.depth).toBe("title-only");
    expect(result.shortLabel).toBe("Searchable · title only");
    expect(result.detail).toContain("words inside were not loaded");
    expect(result.suggestion).toContain("body loaded");
  });

  it("an empty document with no indexed body is full depth, not title-only", () => {
    const result = describeDocumentSearchability(
      doc({ wordCount: 0, bodyCharCount: 0 }),
      index({
        entries: [{ kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY, bodyCharCount: 0 }],
      }),
      { now: NOW },
    );
    expect(result.depth).toBe("full-body");
    expect(result.isEmpty).toBe(true);
  });

  it("truncation is claimed only when the body is known to exceed the cap", () => {
    const truncated = describeDocumentSearchability(
      doc({ bodyCharCount: 5_000 }),
      index({
        entries: [{ kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY, bodyCharCount: 1_000 }],
      }),
      { now: NOW, bodyCharCap: 1_000 },
    );
    expect(truncated.depth).toBe("truncated");

    // Exactly at the cap with no larger body on record: may or may
    // not have been cut — reported as at-cap, not truncated.
    const atCap = describeDocumentSearchability(
      doc({ bodyCharCount: 1_000 }),
      index({
        entries: [{ kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY, bodyCharCount: 1_000 }],
      }),
      { now: NOW, bodyCharCap: 1_000 },
    );
    expect(atCap.depth).toBe("at-cap");
    expect(atCap.suggestion).toBeNull();
  });

  it("locked private is excluded by design, with no unlock suggestion", () => {
    const result = describeDocumentSearchability(
      doc({ title: "Secret Song", metadata: { private: true } }),
      index({ entries: [] }),
      { now: NOW },
    );
    expect(result.state).toBe("locked-private");
    expect(result.depth).toBe("none");
    expect(result.suggestion).toBeNull();
    expect(result.title).toBeNull();
    expect(JSON.stringify(result)).not.toContain("Secret Song");
  });

  it("a locked private document still in the index is flagged", () => {
    const result = describeDocumentSearchability(
      doc({ title: "Secret Song", isPrivate: true }),
      index(),
      { now: NOW },
    );
    expect(result.state).toBe("locked-but-indexed");
    expect(result.shortLabel).toBe("Private · still indexed");
    expect(result.suggestion).toContain("Rebuilding");
    expect(JSON.stringify(result)).not.toContain("Secret Song");
  });

  it("an unlocked private document can be current; title still unlisted", () => {
    const result = describeDocumentSearchability(
      doc({ title: "Secret Song", isPrivate: true, unlocked: true }),
      index(),
      { now: NOW },
    );
    expect(result.state).toBe("current");
    expect(result.isUnlockedPrivate).toBe(true);
    expect(JSON.stringify(result)).not.toContain("Secret Song");
  });

  it("counts sections the index is missing", () => {
    const result = describeDocumentSearchability(
      doc({ sectionCount: 4 }),
      index({
        entries: [
          { kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY },
          { kind: "section", id: "s1", documentId: "doc-1" },
          { kind: "section", id: "s2", documentId: "doc-1" },
        ],
      }),
      { now: NOW },
    );
    expect(result.indexedSectionCount).toBe(2);
    expect(result.missingSectionCount).toBe(2);
  });
});

describe("summarizeSearchIndex", () => {
  it("summarizes age, kinds, exclusions, and skips", () => {
    const summary = summarizeSearchIndex(
      {
        builtAt: NOW - 3 * HOUR,
        stats: { documents: 2, sections: 5, excludedPrivate: 1, skipped: 2 },
        entries: [
          { kind: "document", id: "a" },
          { kind: "document", id: "b" },
          { kind: "section", id: "s1", documentId: "a" },
        ],
      },
      { now: NOW },
    );
    expect(summary.ageLabel).toBe("3 hours ago");
    expect(summary.entryCount).toBe(3);
    expect(summary.indexedDocumentCount).toBe(2);
    expect(summary.excludedPrivateCount).toBe(1);
    expect(summary.skippedCount).toBe(2);
    expect(summary.label).toContain("Index built 3 hours ago");
    expect(summary.label).toContain("2 pieces");
    // Stats claim 5 sections, inventory holds 1: disagreement noted.
    expect(summary.statsMismatchKinds).toEqual(["section"]);
  });

  it("falls back to stats counts and labels an undated index honestly", () => {
    const summary = summarizeSearchIndex(
      { stats: { documents: 42, sections: 118 } },
      { now: NOW },
    );
    expect(summary.entryCount).toBeNull();
    expect(summary.indexedDocumentCount).toBe(42);
    expect(summary.label).toContain("build time not recorded");
    expect(summary.label).toContain("42 pieces");
    expect(summary.label).toContain("118 sections");
  });

  it("tolerates small clock skew before calling a stamp future", () => {
    const within = summarizeSearchIndex(
      { builtAt: NOW + SEARCH_CLOCK_SKEW_TOLERANCE_MS },
      { now: NOW },
    );
    expect(within.isFutureDated).toBe(false);
    const beyond = summarizeSearchIndex(
      { builtAt: NOW + SEARCH_CLOCK_SKEW_TOLERANCE_MS + 1 },
      { now: NOW },
    );
    expect(beyond.isFutureDated).toBe(true);
  });

  it("handles no index", () => {
    const summary = summarizeSearchIndex(null, { now: NOW });
    expect(summary.basis).toBe("none");
    expect(summary.label).toBe("No search index on record");
    expect(summary.ageLabel).toBe("never");
  });
});

describe("normalizeSearchRecord", () => {
  it("reduces a query to its shape and never retains the text", () => {
    const normalized = normalizeSearchRecord(
      search({ query: '"Ember Harbor" light' }),
    );
    expect(normalized.termCount).toBe(3);
    expect(normalized.hasPhrase).toBe(true);
    expect(normalized.isEmptyQuery).toBe(false);
    expect(JSON.stringify(normalized)).not.toContain("Ember");
    expect(JSON.stringify(normalized)).not.toContain("Harbor");
  });

  it("flags empty and punctuation-only queries", () => {
    expect(normalizeSearchRecord(search({ query: "" })).isEmptyQuery).toBe(true);
    expect(normalizeSearchRecord(search({ query: "?!…" })).isEmptyQuery).toBe(true);
    expect(normalizeSearchRecord(search({ query: undefined })).isEmptyQuery).toBeNull();
    expect(
      normalizeSearchRecord({ termCount: 0, resultCount: 0 }).isEmptyQuery,
    ).toBe(true);
  });

  it("counts terms past the search cap as ignored", () => {
    const normalized = normalizeSearchRecord(
      search({ query: "one two three four five six seven eight nine ten" }),
    );
    expect(normalized.termCount).toBe(8);
    expect(normalized.ignoredTermCount).toBe(2);
    // Repeats of the same term are not extra terms.
    expect(
      normalizeSearchRecord(search({ query: "ember ember ember" }))
        .ignoredTermCount,
    ).toBe(0);
  });

  it("assumes success only when no outcome was recorded", () => {
    const assumed = normalizeSearchRecord(search());
    expect(assumed.outcome).toBe("succeeded");
    expect(assumed.outcomeExplicit).toBe(false);
    const explicit = normalizeSearchRecord(search({ outcome: "unknown" }));
    expect(explicit.outcome).toBe("unknown");
    expect(explicit.outcomeExplicit).toBe(true);
    expect(normalizeSearchRecord(search({ succeeded: false })).outcome).toBe(
      "failed",
    );
  });

  it("marks counts at the recorded limit, and only then", () => {
    expect(normalizeSearchRecord(search({ resultCount: 50, limit: 50 })).atLimit).toBe(true);
    expect(normalizeSearchRecord(search({ resultCount: 49, limit: 50 })).atLimit).toBe(false);
    // No recorded limit: no cap is assumed, however round the count.
    expect(normalizeSearchRecord(search({ resultCount: 50 })).atLimit).toBe(false);
    // Limits clamp to globalSearch's maximum.
    expect(normalizeSearchRecord(search({ limit: 9_999 })).limit).toBe(200);
  });

  it("reads filters, openings, and duration aliases", () => {
    const normalized = normalizeSearchRecord(
      search({
        kinds: ["pieces", "sections"],
        docTypes: ["song"],
        genres: ["hip-hop"],
        openedKind: "section",
        latencyMs: 37,
      }),
    );
    expect(normalized.filterKinds).toEqual(["document", "section"]);
    expect(normalized.filtersActive).toBe(true);
    expect(normalized.opened).toBe(true);
    expect(normalized.openedKind).toBe("section");
    expect(normalized.durationMs).toBe(37);
    expect(normalizeSearchRecord(search()).filtersActive).toBe(false);
    expect(normalizeSearchRecord(search()).opened).toBeNull();
  });

  it("degrades corrupt records instead of throwing", () => {
    const normalized = normalizeSearchRecord({
      query: 7 as unknown as string,
      searchedAt: "not a date",
      resultCount: Number.NaN,
      durationMs: -5,
    });
    expect(normalized.at).toBeNull();
    expect(normalized.resultCount).toBeNull();
    expect(normalized.durationMs).toBeNull();
    expect(normalizeSearchRecord(null).outcome).toBe("succeeded");
  });
});

describe("summarizeSearchHistory", () => {
  it("counts zero results over judged searches only", () => {
    const history = summarizeSearchHistory(
      [
        search({ searchedAt: NOW - 3 * DAY, resultCount: 5 }),
        search({ query: "nothing matches this", searchedAt: NOW - 2 * DAY, resultCount: 0 }),
        // Empty query: matches nothing by design, not a zero result.
        search({ query: "", searchedAt: NOW - DAY, resultCount: 0 }),
        // No recorded count: cannot be judged.
        search({ query: "ember", searchedAt: NOW - 12 * HOUR, resultCount: undefined }),
        // Failed attempt: not a completed search at all.
        search({ query: "ember", searchedAt: NOW - HOUR, resultCount: 0, outcome: "failed" }),
      ],
      { now: NOW },
    );
    expect(history.recordCount).toBe(5);
    expect(history.completedCount).toBe(4);
    expect(history.failedCount).toBe(1);
    expect(history.judgedCount).toBe(2);
    expect(history.zeroResultCount).toBe(1);
    expect(history.zeroResultRate).toBeCloseTo(0.5);
    expect(history.emptyQueryCount).toBe(1);
    expect(history.unknownResultCount).toBe(1);
    expect(history.label).toContain("4 searches, 1 with no results");
  });

  it("calls out filtered zero results and counts at the limit", () => {
    const history = summarizeSearchHistory(
      [
        search({ resultCount: 0, docTypes: ["screenplay"] }),
        search({ query: "light", resultCount: 0 }),
        search({ query: "the", resultCount: 50, limit: 50 }),
      ],
      { now: NOW },
    );
    expect(history.zeroResultCount).toBe(2);
    expect(history.filteredZeroResultCount).toBe(1);
    expect(history.filteredCount).toBe(1);
    expect(history.atLimitCount).toBe(1);
    expect(history.maxResultCount).toBe(50);
    expect(history.medianResultCount).toBe(0);
  });

  it("computes rates only over explicit outcomes and openings", () => {
    const assumed = summarizeSearchHistory([search(), search()], { now: NOW });
    expect(assumed.explicitSuccessRate).toBeNull();
    expect(assumed.openedRate).toBeNull();

    const explicit = summarizeSearchHistory(
      [
        search({ outcome: "succeeded", opened: true, openedKind: "document" }),
        search({ query: "light", outcome: "succeeded", opened: false }),
        search({ query: "dark", outcome: "failed" }),
        // Opened but no results: not in the opened denominator.
        search({ query: "void", resultCount: 0, opened: false }),
      ],
      { now: NOW },
    );
    expect(explicit.explicitOutcomeCount).toBe(3);
    expect(explicit.explicitSuccessRate).toBeCloseTo(2 / 3);
    expect(explicit.openedJudgedCount).toBe(2);
    expect(explicit.openedRate).toBeCloseTo(0.5);
    expect(explicit.openedByKind).toEqual([
      { kind: "document", label: "pieces", count: 1 },
    ]);
  });

  it("counts repeats without ever reporting query text", () => {
    const history = summarizeSearchHistory(
      [
        search({ query: "Ember Harbor" }),
        search({ query: "ember  harbor" }),
        search({ query: "different words" }),
        search({ query: undefined, queryKey: "k1" }),
        search({ query: undefined, queryKey: "k1" }),
        search({ query: undefined }),
      ],
      { now: NOW },
    );
    expect(history.distinctQueryCount).toBe(3);
    expect(history.repeatedSearchCount).toBe(2);
    expect(history.mostRepeatedQueryCount).toBe(2);
    expect(JSON.stringify(history)).not.toContain("ember");
    expect(JSON.stringify(history)).not.toContain("k1");
  });

  it("summarizes timing with median, p95, and slow count", () => {
    const durations = [10, 20, 30, 40, 500];
    const history = summarizeSearchHistory(
      durations.map((durationMs, i) =>
        search({ query: `q${i}`, durationMs, searchedAt: NOW - i * HOUR }),
      ),
      { now: NOW },
    );
    expect(history.timedCount).toBe(5);
    expect(history.medianDurationMs).toBe(30);
    expect(history.p95DurationMs).toBe(500);
    expect(history.maxDurationMs).toBe(500);
    expect(history.slowCount).toBe(1);
    expect(history.slowSearchMs).toBe(100);

    const custom = summarizeSearchHistory(
      durations.map((durationMs, i) => search({ query: `q${i}`, durationMs })),
      { now: NOW, slowSearchMs: 25 },
    );
    expect(custom.slowCount).toBe(3);
  });

  it("summarizes cadence, span, phrase use, and ignored terms", () => {
    const history = summarizeSearchHistory(
      [
        search({ searchedAt: NOW - 6 * DAY }),
        search({ query: '"ember harbor"', searchedAt: NOW - 3 * DAY }),
        search({
          query: "one two three four five six seven eight nine",
          searchedAt: NOW,
        }),
      ],
      { now: NOW },
    );
    expect(history.spanMs).toBe(6 * DAY);
    expect(history.medianGapMs).toBe(3 * DAY);
    expect(history.cadenceLabel).toBe("about every 3 days");
    expect(history.phraseCount).toBe(1);
    expect(history.ignoredTermsSearchCount).toBe(1);
    expect(history.latestSearchAt).toBe(NOW);
  });

  it("counts undated and future-dated records", () => {
    const history = summarizeSearchHistory(
      [
        search({ searchedAt: undefined }),
        search({ query: "light", searchedAt: NOW + 2 * DAY }),
        search({
          query: "dark",
          searchedAt: NOW + SEARCH_CLOCK_SKEW_TOLERANCE_MS,
        }),
      ],
      { now: NOW },
    );
    expect(history.unreadableCount).toBe(1);
    expect(history.futureDatedCount).toBe(1);
  });

  it("handles no records and a single record", () => {
    const none = summarizeSearchHistory(null, { now: NOW });
    expect(none.recordCount).toBe(0);
    expect(none.label).toBe("No searches on record");
    expect(none.zeroResultRate).toBeNull();
    expect(none.cadenceLabel).toBeNull();

    const single = summarizeSearchHistory(search(), { now: NOW });
    expect(single.completedCount).toBe(1);
    expect(single.spanMs).toBeNull();
    expect(single.gapsMs).toEqual([]);
  });
});

describe("describeSearchHealth standings", () => {
  it("history-only when no library is supplied", () => {
    const result = describeSearchHealth(
      { searches: [search({ searchedAt: NOW - 3 * HOUR })] },
      { now: NOW },
    );
    expect(result.standing).toBe("history-only");
    expect(result.headline).toBe("Last search 3 hours ago");
    expect(result.coverage.libraryDocumentCount).toBeNull();
    expect(result.suggestion).toBeNull();
  });

  it("index summary headlines a history-only description with an index", () => {
    const result = describeSearchHealth({ index: index() }, { now: NOW });
    expect(result.standing).toBe("history-only");
    expect(result.headline).toContain("Index built 6 weeks ago");
    expect(result.headline).toContain("1 piece");
  });

  it("nothing-to-search for an empty library", () => {
    const result = describeSearchHealth({ documents: [] }, { now: NOW });
    expect(result.standing).toBe("nothing-to-search");
    expect(result.suggestion).toBeNull();
  });

  it("all-locked-private is a design state, not a gap", () => {
    const result = describeSearchHealth(
      {
        documents: [
          doc({ id: "a", title: "Secret A", isPrivate: true }),
          doc({ id: "b", title: "Secret B", metadata: { private: true } }),
        ],
        index: index({ entries: [] }),
      },
      { now: NOW },
    );
    expect(result.standing).toBe("all-locked-private");
    expect(result.coverage.expectedCount).toBe(0);
    expect(result.coverage.lockedPrivateCount).toBe(2);
    expect(result.suggestion).toBeNull();
    expect(JSON.stringify(result)).not.toContain("Secret");
  });

  it("locked-but-indexed outranks every other standing", () => {
    const result = describeSearchHealth(
      {
        documents: [
          doc({ id: "secret", title: "Secret Song", isPrivate: true }),
          doc({ id: "stale", title: "Stale", updatedAt: NOW - HOUR }),
        ],
        index: index({
          entries: [
            { kind: "document", id: "secret", updatedAt: NOW - 40 * DAY },
            { kind: "document", id: "stale", updatedAt: NOW - 40 * DAY },
          ],
        }),
      },
      { now: NOW },
    );
    expect(result.standing).toBe("locked-private-indexed");
    expect(result.coverage.lockedButIndexedCount).toBe(1);
    expect(result.coverage.staleCount).toBe(1);
    expect(result.suggestion).toContain("Rebuilding");
    expect(result.notes.join(" ")).toContain("still in the index");
    expect(JSON.stringify(result)).not.toContain("Secret Song");
    // Attention list puts the locked entry first, title withheld.
    expect(result.coverage.attentionDocuments[0]?.id).toBe("secret");
    expect(result.coverage.attentionDocuments[0]?.title).toBeNull();
  });

  it("no-index-yet when documents exist but no index does", () => {
    const result = describeSearchHealth(
      { documents: [doc(), doc({ id: "doc-2", title: "Second" })] },
      { now: NOW },
    );
    expect(result.standing).toBe("no-index-yet");
    expect(result.coverage.unknownCount).toBe(2);
    expect(result.shortLabel).toBe("No search index");
    expect(result.suggestion).toContain("2 documents");
  });

  it("all-searchable, with locked private excluded from the count", () => {
    const result = describeSearchHealth(
      {
        documents: [
          doc(),
          doc({ id: "secret", title: "Secret Song", isPrivate: true }),
        ],
        index: index(),
      },
      { now: NOW },
    );
    expect(result.standing).toBe("all-searchable");
    expect(result.coverage.expectedCount).toBe(1);
    expect(result.coverage.fullyCurrent).toBe(true);
    expect(result.detail).toContain("1 of 1 document");
    expect(result.detail).toContain("excluded on purpose");
    expect(result.suggestion).toBeNull();
    expect(JSON.stringify(result)).not.toContain("Secret Song");
  });

  it("searchable-with-limits when only depth is limited", () => {
    const result = describeSearchHealth(
      {
        documents: [doc({ bodyLoaded: false, bodyCharCount: undefined })],
        index: index({
          entries: [
            { kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY, bodyCharCount: 0 },
          ],
        }),
      },
      { now: NOW },
    );
    expect(result.standing).toBe("searchable-with-limits");
    expect(result.coverage.titleOnlyCount).toBe(1);
    expect(result.coverage.fullyCurrent).toBe(true);
    expect(result.suggestion).toContain("bodies loaded");
  });

  it("stale, missing, and mixed standings", () => {
    const documents = [
      doc({ id: "a", title: "A", updatedAt: NOW - HOUR }),
      doc({ id: "b", title: "B", updatedAt: NOW - HOUR }),
      doc({ id: "c", title: "C" }),
    ];
    const idx = index({
      entries: [
        { kind: "document", id: "a", updatedAt: NOW - DAY, bodyCharCount: 100 },
        { kind: "document", id: "c", updatedAt: NOW - 40 * DAY, bodyCharCount: 100 },
      ],
    });
    const mixed = describeSearchHealth({ documents, index: idx }, { now: NOW });
    expect(mixed.standing).toBe("stale-and-missing");
    expect(mixed.coverage.staleCount).toBe(1);
    expect(mixed.coverage.notIndexedCount).toBe(1);
    expect(mixed.coverage.currentCount).toBe(1);
    expect(mixed.coverage.gapWordCount).toBe(800);
    expect(mixed.coverage.newestGapEditAt).toBe(NOW - HOUR);
    expect(mixed.suggestion).toContain("Rebuilding");

    const staleOnly = describeSearchHealth(
      { documents: [documents[0] as SearchLibraryDocumentInput], index: idx },
      { now: NOW },
    );
    expect(staleOnly.standing).toBe("index-behind-edits");

    const missingOnly = describeSearchHealth(
      {
        documents: [
          documents[1] as SearchLibraryDocumentInput,
          documents[2] as SearchLibraryDocumentInput,
        ],
        index: idx,
      },
      { now: NOW },
    );
    expect(missingOnly.standing).toBe("some-not-indexed");
  });

  it("stats alone imply an aggregate shortfall, not per-document gaps", () => {
    const result = describeSearchHealth(
      {
        documents: [doc(), doc({ id: "doc-2", title: "Second" }), doc({ id: "doc-3", title: "Third" })],
        index: { builtAt: NOW - HOUR, stats: { documents: 1 } },
      },
      { now: NOW },
    );
    expect(result.coverage.notIndexedCount).toBe(0);
    expect(result.coverage.unknownCount).toBe(3);
    expect(result.coverage.statsImpliedMissingCount).toBe(2);
    expect(result.standing).toBe("some-not-indexed");
    expect(result.headline).toContain("2 documents are not in the search index");
  });

  it("coverage-partly-unknown when the snapshot cannot judge", () => {
    const result = describeSearchHealth(
      { documents: [doc()], index: { builtAt: NOW - HOUR, stats: { documents: 1 } } },
      { now: NOW },
    );
    expect(result.standing).toBe("coverage-partly-unknown");
    expect(result.coverage.fullyCurrent).toBe(false);
    expect(result.suggestion).toBeNull();
  });

  it("uses conveniences only when the real input is absent", () => {
    const fromConvenience = describeSearchHealth(
      {
        documents: [doc()],
        indexBuiltAt: NOW - HOUR,
        indexStats: { documents: 1 },
        lastSearch: search(),
      },
      { now: NOW },
    );
    expect(fromConvenience.index.basis).toBe("stats");
    expect(fromConvenience.history.completedCount).toBe(1);

    const realWins = describeSearchHealth(
      {
        documents: [doc()],
        index: index(),
        indexBuiltAt: NOW,
        searches: [search({ outcome: "failed" })],
        lastSearch: search(),
      },
      { now: NOW },
    );
    expect(realWins.index.basis).toBe("entries");
    expect(realWins.history.recordCount).toBe(1);
    expect(realWins.history.failedCount).toBe(1);
  });

  it("caps listed documents while counts stay complete", () => {
    const documents = Array.from({ length: 8 }, (_, i) =>
      doc({ id: `doc-${i}`, title: `Song ${i}` }),
    );
    const result = describeSearchHealth(
      { documents, index: index({ entries: [] }) },
      { now: NOW, maxListedDocuments: 3 },
    );
    expect(result.coverage.notIndexedCount).toBe(8);
    expect(result.coverage.documents).toHaveLength(3);
    expect(result.coverage.omittedDocumentCount).toBe(5);
    expect(result.coverage.attentionDocuments).toHaveLength(3);
    expect(result.coverage.omittedAttentionCount).toBe(5);
  });

  it("folds duplicate library ids onto the newest edit", () => {
    const result = describeSearchHealth(
      {
        documents: [doc(), doc({ updatedAt: NOW - HOUR })],
        index: index(),
      },
      { now: NOW },
    );
    expect(result.coverage.libraryDocumentCount).toBe(1);
    expect(result.coverage.duplicateDocumentCount).toBe(1);
    // Judged against the newer edit, so the entry is stale.
    expect(result.standing).toBe("index-behind-edits");
    expect(result.notes.join(" ")).toContain("duplicate");
  });

  it("notes orphans, missing sections, and unlocked private entries", () => {
    const result = describeSearchHealth(
      {
        documents: [
          doc({ sectionCount: 3 }),
          doc({ id: "open-secret", title: "Open Secret", isPrivate: true, unlocked: true }),
        ],
        index: index({
          entries: [
            { kind: "document", id: "doc-1", updatedAt: NOW - 40 * DAY, bodyCharCount: 10 },
            { kind: "section", id: "s1", documentId: "doc-1" },
            { kind: "document", id: "open-secret", updatedAt: NOW - 40 * DAY },
            { kind: "document", id: "deleted-doc", updatedAt: NOW - DAY },
            { kind: "entity", id: "e1", documentId: "deleted-doc" },
          ],
        }),
      },
      { now: NOW },
    );
    expect(result.coverage.orphanEntryCount).toBe(2);
    expect(result.coverage.missingSectionCount).toBe(2);
    expect(result.notes.join(" ")).toContain("no longer in the library");
    expect(result.notes.join(" ")).toContain("section-level results");
    expect(result.notes.join(" ")).toContain("rebuilt when it locks");
    expect(JSON.stringify(result)).not.toContain("Open Secret");
  });

  it("a filtered zero result earns the one factual suggestion", () => {
    const result = describeSearchHealth(
      {
        documents: [doc()],
        index: index(),
        searches: [search({ resultCount: 0, kinds: ["section"] })],
      },
      { now: NOW },
    );
    expect(result.standing).toBe("all-searchable");
    expect(result.suggestion).toContain("filters cleared");
    expect(result.notes.join(" ")).toContain("filters on");
  });

  it("corrupt input degrades and never throws", () => {
    const result = describeSearchHealth(
      {
        documents: [
          null as unknown as SearchLibraryDocumentInput,
          doc({ updatedAt: "garbage" as unknown as number }),
        ],
        index: { entries: [null as unknown as { kind: string; id: string }] },
        searches: [null as unknown as SearchRecordInput, search({ searchedAt: "garbage" })],
      },
      { now: "garbage" as unknown as number },
    );
    expect(result.coverage.libraryDocumentCount).toBe(2);
    expect(result.history.recordCount).toBe(2);
    expect(typeof result.headline).toBe("string");
    expect(describeSearchHealth().standing).toBe("history-only");
    expect(describeSearchHealth(null as unknown as object).headline).toBe(
      "No searches on record",
    );
  });

  it("copy stays descriptive — no score, at-risk, or unlock framing", () => {
    const scenarios = [
      describeSearchHealth({ documents: [doc()] }, { now: NOW }),
      describeSearchHealth(
        {
          documents: [doc({ updatedAt: NOW - HOUR })],
          index: index({ builtAt: NOW - 90 * DAY }),
        },
        { now: NOW },
      ),
      describeSearchHealth(
        {
          documents: [doc({ isPrivate: true })],
          index: index({ entries: [] }),
        },
        { now: NOW },
      ),
      describeSearchHealth(
        { documents: [doc()], index: index(), searches: [search({ resultCount: 0 })] },
        { now: NOW },
      ),
    ];
    for (const result of scenarios) {
      const copy = `${result.headline} ${result.detail} ${result.suggestion ?? ""}`;
      expect(copy).not.toMatch(/overdue|at risk|score|streak|failed to|unlock/i);
    }
  });
});
