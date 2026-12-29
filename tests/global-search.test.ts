// Wave4 lane2 global search tests: documents/sections/entities/
// clips/inbox in one ranked result list, private excluded unless
// unlocked, readable snippets, docType/genre filters.

import { describe, expect, it } from "vitest";
import {
  buildGlobalSearchIndex,
  foldGlobalSearchText,
  globalSearch,
  normalizeGenre,
  parseGlobalSearchQuery,
  searchGlobal,
  type GlobalSearchCorpus,
} from "../src/foundation/globalSearch";

const CORPUS: GlobalSearchCorpus = {
  documents: [
    {
      id: "doc-harbor",
      title: "Harbor Lights",
      docType: "song",
      genre: "Hip-Hop",
      metadata: { tags: ["night-drive"], folder: "Album" },
      bodyText:
        "verse one about the harbor\nthe lighthouse keeper counts the tide\n\nwe run the harbor lights till morning",
      sections: [
        { id: "sec-v1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 2 },
        { id: "sec-hook", kind: "hook", label: "Hook", startLine: 3, lineCount: 1 },
      ],
      updatedAt: 3000,
    },
    {
      id: "doc-novel",
      title: "The Tide Archive",
      docType: "novel",
      metadata: { genre: "mystery", tags: ["harbor"] },
      bodyText: "Chapter one. The harbor master hid the ledger under the pier.",
      sections: [
        {
          id: "sec-ch1",
          kind: "chapter",
          label: "Chapter 1",
          text: "Chapter one. The harbor master hid the ledger under the pier.",
        },
      ],
      updatedAt: 2000,
    },
    {
      id: "doc-poem",
      title: "Café at Dawn",
      docType: "poem",
      bodyText: "don’t wake the harbor gulls\nthe café opens at dawn",
      updatedAt: 1000,
    },
  ],
  entities: [
    {
      id: "ent-mara",
      docId: "doc-novel",
      kind: "character",
      name: "Mara Venn",
      aliases: ["the keeper"],
      notes: "Keeps the tide ledger; fears the harbor bell.",
      tags: ["lead"],
      linkedSectionIds: ["sec-ch1"],
      createdAt: 10,
      updatedAt: 4000,
    },
    {
      id: "ent-pier",
      docId: "doc-harbor",
      kind: "location",
      name: "North Pier",
      aliases: [],
      notes: "Where the hook was written.",
      tags: [],
      linkedSectionIds: [],
      createdAt: 10,
      updatedAt: 500,
    },
  ],
  clips: [
    {
      id: "clip-1",
      text: "harbor lights on a borrowed car",
      kind: "bar",
      tags: ["hook-idea"],
      sourceDocumentId: "doc-harbor",
      sourceTitle: "Harbor Lights",
      createdAt: 100,
      useCount: 2,
      lastUsedAt: 5000,
    },
    {
      id: "clip-2",
      text: "a lighthouse for every liar",
      kind: "phrase",
      tags: [],
      createdAt: 200,
      useCount: 0,
    },
  ],
  inbox: [
    {
      id: "idea-1",
      text: "song about a harbor that only appears at dawn",
      tags: ["concept"],
      status: "inbox",
      createdAt: 6000,
    },
    {
      id: "idea-2",
      text: "harbor idea already converted",
      tags: [],
      status: "converted",
      createdAt: 7000,
      convertedDocumentId: "doc-harbor",
    },
    {
      id: "idea-3",
      text: "harbor idea archived away",
      tags: [],
      status: "archived",
      createdAt: 8000,
    },
  ],
};

const index = buildGlobalSearchIndex(CORPUS);
const kindsAndIds = (query: string, options?: Parameters<typeof searchGlobal>[2]) =>
  searchGlobal(index, query, options).map((r) => `${r.kind}:${r.id}`);

describe("global search across kinds", () => {
  it("finds documents, sections, entities, clips, and inbox in one list", () => {
    const results = searchGlobal(index, "harbor");
    const kinds = new Set(results.map((r) => r.kind));
    expect(kinds).toEqual(
      new Set(["document", "section", "entity", "clip", "inbox"]),
    );
    // Title match ranks first.
    expect(results[0]).toMatchObject({ kind: "document", id: "doc-harbor" });
    // Every result is render-ready.
    for (const result of results) {
      expect(result.title.length).toBeGreaterThan(0);
      expect(result.contextLabel.length).toBeGreaterThan(0);
      expect(result.key).toBe(
        result.kind === "section"
          ? `section:${result.documentId}:${result.id}`
          : `${result.kind}:${result.id}`,
      );
      expect(result.matchedFields.length).toBeGreaterThan(0);
    }
  });

  it("indexes only inbox-status ideas by default", () => {
    expect(kindsAndIds("harbor", { kinds: ["inbox"] })).toEqual(["inbox:idea-1"]);
    const withAll = buildGlobalSearchIndex(CORPUS, {
      inboxStatuses: ["inbox", "converted", "archived"],
    });
    expect(
      searchGlobal(withAll, "harbor", { kinds: ["inbox"] }).map((r) => r.id).sort(),
    ).toEqual(["idea-1", "idea-2", "idea-3"]);
  });

  it("derives section text from bodyText lines (SectionInfo shape)", () => {
    const results = searchGlobal(index, "lighthouse keeper", {
      kinds: ["section"],
    });
    expect(results.map((r) => r.id)).toEqual(["sec-v1"]);
    expect(results[0].contextLabel).toBe("Harbor Lights · Verse 1");
    expect(results[0].snippet?.text).toContain("lighthouse keeper");
  });

  it("suppresses a body-only document hit when its section hits", () => {
    // "ledger" is body-only in the novel; the chapter section is the
    // specific landing place, so the document itself is not repeated.
    const results = searchGlobal(index, "ledger");
    expect(results.map((r) => `${r.kind}:${r.id}`)).toContain("section:sec-ch1");
    expect(results.map((r) => r.id)).not.toContain("doc-novel");
    // But with sections filtered out, the document hit returns.
    expect(kindsAndIds("ledger", { kinds: ["document"] })).toContain(
      "document:doc-novel",
    );
  });

  it("matches entity aliases, notes, clip tags, and inbox tags", () => {
    expect(kindsAndIds("keeper", { kinds: ["entity"] })).toEqual(["entity:ent-mara"]);
    const mara = searchGlobal(index, "keeper", { kinds: ["entity"] })[0];
    expect(mara.matchedFields).toContain("aliases");
    expect(mara.contextLabel).toBe("Character in The Tide Archive");

    const clip = searchGlobal(index, "hook-idea", { kinds: ["clip"] });
    expect(clip.map((r) => r.id)).toEqual(["clip-1"]);
    expect(clip[0].matchedFields).toContain("tags");

    expect(kindsAndIds("concept", { kinds: ["inbox"] })).toEqual(["inbox:idea-1"]);
  });

  it("reports index stats", () => {
    expect(index.stats).toEqual({
      documents: 3,
      sections: 3,
      entities: 2,
      clips: 2,
      inbox: 1,
      excludedPrivate: 0,
      skipped: 0,
    });
  });
});

describe("matching and ranking", () => {
  it("is case/diacritic/apostrophe insensitive", () => {
    expect(kindsAndIds("cafe", { kinds: ["document"] })).toContain("document:doc-poem");
    expect(kindsAndIds("CAFÉ", { kinds: ["document"] })).toContain("document:doc-poem");
    expect(kindsAndIds("don't", { kinds: ["document"] })).toContain("document:doc-poem");
    expect(foldGlobalSearchText("Café — “Don’t”")).toBe('cafe - "don\'t"');
  });

  it("requires every term (AND), across fields", () => {
    // "mara" is the entity name, "ledger" only in its notes.
    expect(kindsAndIds("mara ledger")).toEqual(["entity:ent-mara"]);
    expect(searchGlobal(index, "mara lighthouse")).toEqual([]);
    expect(searchGlobal(index, "")).toEqual([]);
    expect(searchGlobal(index, "?!…")).toEqual([]);
  });

  it("quoted phrase must appear verbatim; unquoted terms need not", () => {
    const phrase = searchGlobal(index, '"harbor lights"');
    expect(phrase.map((r) => r.id)).toContain("doc-harbor");
    expect(phrase.map((r) => r.id)).toContain("clip-1");
    // Words exist in the poem but never adjacent as this phrase.
    expect(phrase.map((r) => r.id)).not.toContain("doc-poem");
    expect(parseGlobalSearchQuery('  "harbor lights" dawn ')).toEqual({
      terms: ["dawn", "harbor", "lights"],
      phrase: "harbor lights",
    });
    expect(parseGlobalSearchQuery('"unterminated phrase')).toEqual({
      terms: ["unterminated", "phrase"],
      phrase: "unterminated phrase",
    });
  });

  it("ranks title > section label > body, deterministically", () => {
    const corpus: GlobalSearchCorpus = {
      documents: [
        { id: "b-body", title: "Other", docType: "song", bodyText: "ember ember ember", updatedAt: 9000 },
        { id: "a-title", title: "Ember", docType: "song", bodyText: "nothing", updatedAt: 1000 },
        {
          id: "c-label",
          title: "Third",
          docType: "song",
          bodyText: "nothing",
          sections: [{ id: "s1", kind: "verse", label: "Ember Verse", text: "nothing" }],
          updatedAt: 5000,
        },
      ],
    };
    const results = globalSearch(corpus, "ember");
    expect(results.map((r) => r.id)).toEqual(["a-title", "s1", "b-body"]);
    // Same input, same order, every time.
    expect(globalSearch(corpus, "ember")).toEqual(results);
  });

  it("breaks score ties by recency, then id", () => {
    const corpus: GlobalSearchCorpus = {
      clips: [
        { id: "clip-b", text: "ember line", kind: "phrase", tags: [], createdAt: 100, useCount: 0 },
        { id: "clip-a", text: "ember line", kind: "phrase", tags: [], createdAt: 100, useCount: 0 },
        { id: "clip-c", text: "ember line", kind: "phrase", tags: [], createdAt: 300, useCount: 0 },
      ],
    };
    expect(globalSearch(corpus, "ember").map((r) => r.id)).toEqual([
      "clip-c",
      "clip-a",
      "clip-b",
    ]);
  });

  it("honors and clamps limit", () => {
    expect(searchGlobal(index, "harbor", { limit: 2 })).toHaveLength(2);
    expect(searchGlobal(index, "harbor", { limit: 0 })).toEqual([]);
    expect(searchGlobal(index, "harbor", { limit: 10_000 }).length).toBeLessThanOrEqual(200);
  });
});

describe("snippets", () => {
  it("windows around the match with honest highlight ranges", () => {
    const filler = "word ".repeat(60);
    const corpus: GlobalSearchCorpus = {
      documents: [
        {
          id: "long",
          title: "Long",
          docType: "general",
          bodyText: `${filler}the café keeper waits${filler}`,
          updatedAt: 1,
        },
      ],
    };
    const [result] = globalSearch(corpus, "cafe keeper");
    expect(result.snippet).not.toBeNull();
    const snippet = result.snippet!;
    expect(snippet.text.length).toBeLessThanOrEqual(182);
    expect(snippet.text.startsWith("…")).toBe(true);
    expect(snippet.text.endsWith("…")).toBe(true);
    expect(snippet.text).not.toContain("\n");
    const highlighted = snippet.highlights.map((h) =>
      snippet.text.slice(h.start, h.end),
    );
    // Highlights cover the original accented text, not the folded query.
    expect(highlighted).toEqual(["café", "keeper"]);
  });

  it("title-only hits get opening context with no highlights", () => {
    const [result] = searchGlobal(index, "archive", { kinds: ["document"] });
    expect(result.id).toBe("doc-novel");
    expect(result.snippet?.text).toContain("Chapter one");
    expect(result.snippet?.highlights).toEqual([]);
  });

  it("documents without a loaded body still match title/meta, snippet null", () => {
    const corpus: GlobalSearchCorpus = {
      documents: [
        { id: "summary", title: "Unloaded Harbor", docType: "song", metadata: { tags: ["x"] } },
      ],
    };
    const [result] = globalSearch(corpus, "harbor");
    expect(result.snippet).toBeNull();
    expect(result.matchedFields).toContain("title");
  });
});

describe("docType and genre filters", () => {
  it("filters documents and sections by docType", () => {
    const songs = searchGlobal(index, "harbor", { docTypes: ["song"] });
    expect(songs.map((r) => r.id)).toContain("doc-harbor");
    expect(songs.map((r) => r.id)).not.toContain("doc-novel");
    expect(songs.every((r) => r.docType === "song")).toBe(true);
    // Entity/clip inherit their owning document's docType.
    expect(kindsAndIds("pier", { docTypes: ["song"] })).toContain("entity:ent-pier");
    expect(kindsAndIds("borrowed", { docTypes: ["song"] })).toEqual(["clip:clip-1"]);
  });

  it("strict filter: unknown docType/genre does not pass", () => {
    // clip-2 has no source document, idea-1 no document: both are
    // excluded by a docType filter even though their text matches.
    expect(kindsAndIds("lighthouse", { docTypes: ["song"] })).not.toContain("clip:clip-2");
    expect(kindsAndIds("harbor", { docTypes: ["song", "novel", "poem"] })).not.toContain(
      "inbox:idea-1",
    );
    // Without the filter they are found.
    expect(kindsAndIds("lighthouse")).toContain("clip:clip-2");
  });

  it("filters by genre from explicit field and metadata, folded", () => {
    expect(normalizeGenre("Hip-Hop")).toBe(normalizeGenre("hip hop"));
    const hipHop = searchGlobal(index, "harbor", { genres: ["hip hop"] });
    expect(hipHop.map((r) => r.id)).toContain("doc-harbor");
    expect(hipHop.map((r) => r.id)).toContain("clip-1"); // inherited
    expect(hipHop.map((r) => r.id)).not.toContain("doc-novel");
    expect(hipHop.every((r) => r.genres.length > 0)).toBe(true);

    const mystery = searchGlobal(index, "harbor", { genres: ["MYSTERY"] });
    expect(mystery.map((r) => r.id)).toContain("doc-novel");
    expect(mystery.map((r) => r.id)).toContain("ent-mara"); // inherited
  });

  it("tags are searchable but are not genre", () => {
    // doc-novel is tagged "harbor"; that must not make it pass a
    // genre filter for "harbor".
    expect(searchGlobal(index, "ledger", { genres: ["harbor"] })).toEqual([]);
    const corpus: GlobalSearchCorpus = {
      documents: [
        {
          id: "tagged",
          title: "Tagged",
          docType: "song",
          metadata: { tags: ["blues"], genrePackIds: ["blues", "soul"] },
          bodyText: "ember",
        },
      ],
    };
    expect(globalSearch(corpus, "ember", { genres: ["soul"] })).toHaveLength(1);
    expect(globalSearch(corpus, "ember", { genres: ["blues"] })[0].genres).toEqual([
      "blues",
      "soul",
    ]);
  });

  it("kinds filter scopes the search", () => {
    expect(kindsAndIds("harbor", { kinds: ["clip", "inbox"] }).sort()).toEqual([
      "clip:clip-1",
      "inbox:idea-1",
    ]);
  });
});

describe("private handling", () => {
  const SECRET = "violetconfession";
  const privateCorpus = (unlocked: boolean): GlobalSearchCorpus => ({
    documents: [
      {
        id: "doc-private",
        title: `Secret ${SECRET}`,
        docType: "journal",
        metadata: { private: true, tags: [SECRET] },
        bodyText: `dear diary ${SECRET} forever`,
        sections: [
          { id: "sec-priv", kind: "notes", label: SECRET, text: SECRET },
        ],
        updatedAt: 9999,
        unlocked,
      },
      {
        id: "doc-open",
        title: "Open Song",
        docType: "song",
        bodyText: "an ordinary harbor line",
        updatedAt: 1,
      },
    ],
    entities: [
      {
        id: "ent-priv",
        docId: "doc-private",
        kind: "character",
        name: SECRET,
        aliases: [],
        notes: SECRET,
        tags: [],
        linkedSectionIds: [],
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    clips: [
      {
        id: "clip-priv",
        text: SECRET,
        kind: "phrase",
        tags: [],
        sourceDocumentId: "doc-private",
        createdAt: 1,
        useCount: 0,
      },
    ],
    inbox: [
      {
        id: "idea-priv",
        text: SECRET,
        tags: [],
        status: "converted",
        createdAt: 1,
        convertedDocumentId: "doc-private",
      },
    ],
  });

  it("locked private content is excluded entirely and never indexed", () => {
    const locked = buildGlobalSearchIndex(privateCorpus(false), {
      inboxStatuses: ["inbox", "converted"],
    });
    expect(searchGlobal(locked, SECRET)).toEqual([]);
    expect(searchGlobal(locked, "secret")).toEqual([]);
    expect(searchGlobal(locked, "diary")).toEqual([]);
    // The index object itself holds no private text to leak.
    expect(JSON.stringify(locked)).not.toContain(SECRET);
    expect(locked.stats.excludedPrivate).toBe(4); // doc + entity + clip + idea
    expect(locked.stats.documents).toBe(1);
    // Non-private content still searches normally.
    expect(searchGlobal(locked, "harbor").map((r) => r.id)).toEqual(["doc-open"]);
  });

  it("unlocked flag includes private content, badged isPrivate", () => {
    const unlocked = buildGlobalSearchIndex(privateCorpus(true), {
      inboxStatuses: ["inbox", "converted"],
    });
    const results = searchGlobal(unlocked, SECRET);
    expect(results.length).toBeGreaterThan(0);
    expect(results.map((r) => r.kind)).toContain("document");
    expect(results.every((r) => r.isPrivate)).toBe(true);
    expect(unlocked.stats.excludedPrivate).toBe(0);
  });

  it("unlockedDocumentIds unlocks by id; other private docs stay out", () => {
    const base = privateCorpus(false);
    const corpus: GlobalSearchCorpus = {
      ...base,
      documents: [
        ...(base.documents ?? []),
        {
          id: "doc-private-2",
          title: SECRET,
          docType: "journal",
          metadata: { private: true },
          bodyText: SECRET,
        },
      ],
    };
    const idx = buildGlobalSearchIndex(corpus, {
      unlockedDocumentIds: ["doc-private"],
    });
    const ids = searchGlobal(idx, SECRET).map((r) => r.id);
    expect(ids).toContain("doc-private");
    expect(ids).not.toContain("doc-private-2");
  });

  it("explicit isPrivate on a clip excludes it without an owner doc", () => {
    const corpus: GlobalSearchCorpus = {
      clips: [
        {
          id: "clip-x",
          text: SECRET,
          kind: "phrase",
          tags: [],
          createdAt: 1,
          useCount: 0,
          isPrivate: true,
        },
      ],
    };
    expect(globalSearch(corpus, SECRET)).toEqual([]);
    corpus.clips![0].unlocked = true;
    const [result] = globalSearch(corpus, SECRET);
    expect(result.isPrivate).toBe(true);
  });
});

describe("robustness", () => {
  it("skips malformed and duplicate items, keeps the first", () => {
    const corpus = {
      documents: [
        { id: "", title: "No id", bodyText: "ember" },
        { id: "dup", title: "First Ember", bodyText: "ember" },
        { id: "dup", title: "Second Ember", bodyText: "ember" },
      ],
      clips: [{ id: "empty", text: "   ", kind: "phrase", tags: [], createdAt: 1, useCount: 0 }],
    } as unknown as GlobalSearchCorpus;
    const idx = buildGlobalSearchIndex(corpus);
    expect(idx.stats.documents).toBe(1);
    expect(idx.stats.skipped).toBe(3);
    expect(searchGlobal(idx, "ember").map((r) => r.title)).toEqual(["First Ember"]);
  });

  it("empty corpus and missing collections search cleanly", () => {
    expect(globalSearch({}, "ember")).toEqual([]);
    expect(buildGlobalSearchIndex({}).stats.documents).toBe(0);
  });

  it("caps indexed body text", () => {
    const corpus: GlobalSearchCorpus = {
      documents: [
        {
          id: "huge",
          title: "Huge",
          bodyText: `${"x ".repeat(150_000)}needle`,
        },
      ],
    };
    // "needle" sits past the 200k cap, so it is not indexed.
    expect(globalSearch(corpus, "needle")).toEqual([]);
    expect(globalSearch(corpus, "huge")).toHaveLength(1);
  });
});
