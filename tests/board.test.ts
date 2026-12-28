// S3 board/binder (M4 universal) — pure logic + BoardView SSR smoke.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  applyReorder, buildBoardCards, countWords, docTypeDefaults, isPermutation,
  moveId, reorderIds, sectionKindMeta, totalBars, totalWords,
} from "../src/board/board";
import {
  collectFolders, collectTags, filterDocuments, groupDocuments, moveToFolder,
  normalizeBinderDocs, normalizeFolder, normalizeTag, renameFolder, renameTag,
  setDocumentTags, sortDocuments,
} from "../src/board/binder";
import { defaultGoalFor, goalPace, goalPresetsFor, goalProgress, summarizeGoals } from "../src/board/goals";
import {
  continuityReport, createEntity, createEntityStore, deserializeEntities,
  entitiesByCard, entitiesForSection, findMentions, groupEntitiesByKind,
  linkSection, pruneDanglingLinks, sanitizeEntity, searchEntities,
  serializeEntities, unlinkSection, updateEntity,
} from "../src/board/entities";
import type { KeyValueStorage } from "../src/board/entities";
import { BoardView, GoalEditor } from "../src/components/BoardView";
import {
  buildFolderTree, continuityWarnings, danglingLinkWarnings,
  deriveBinderView, draftFromEntity, dropTargetId, emptyEntityDraft,
  flattenFolderTree, folderPaths, formatUpdatedAt, isEntityDraftDirty,
  orderedEntityKinds, parseGoalInput, parseListInput, parseTagInput,
  pressMovedTooFar, toggleTagSelection, validateEntityDraft,
} from "../src/board/panels";
import { BinderPanel } from "../src/components/BinderPanel";
import { EntityPanel } from "../src/components/EntityPanel";

// bodyText: sections separated by one blank line (contract).
const BODY = "first bar here\nsecond bar\n\nMary Jane runs\nshe runs fast\n\n";
const SECTIONS = [
  { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 2 },
  { id: "s2", kind: "hook", label: "Hook", startLine: 3, lineCount: 2 },
  { id: "s3", kind: "chapter", label: "Chapter 3", startLine: 6, lineCount: 1 },
];

describe("board cards", () => {
  it("derives preview, word/bar counts, spine meta per section", () => {
    const cards = buildBoardCards(SECTIONS, BODY);
    expect(cards[0]).toMatchObject({ label: "Verse 1", kindLabel: "Verse", iconText: "V",
      wordCount: 5, barCount: 2, isEmpty: false, firstLines: ["first bar here", "second bar"] });
    expect(cards[1].wordCount).toBe(6);
    expect(cards[2]).toMatchObject({ kindLabel: "Chapter", isEmpty: true, wordCount: 0 });
    expect(totalWords(cards)).toBe(11);
    expect(totalBars(cards)).toBe(4);
  });
  it("contract word definition; unknown kinds still render", () => {
    expect(countWords("don't stop '' believin' 123")).toBe(3);
    expect(sectionKindMeta("weird-kind").label).toBe("Weird-kind");
    expect(buildBoardCards([{ id: "x", kind: "stanza", label: "  ", startLine: 99, lineCount: 5 }], BODY)[0])
      .toMatchObject({ label: "Stanza", isEmpty: true });
  });
  it("preview truncates and skips blank lines", () => {
    const cards = buildBoardCards(
      [{ id: "a", kind: "part", label: "P", startLine: 0, lineCount: 3 }],
      "\n" + "word ".repeat(60) + "\nlast", { previewLines: 2, previewMaxChars: 40 });
    expect(cards[0].firstLines).toHaveLength(2);
    expect(cards[0].preview.length).toBeLessThanOrEqual(40);
    expect(cards[0].preview.endsWith("…")).toBe(true);
  });
});

describe("reorder", () => {
  it("moveId steps, stops at edges, ignores unknown, never mutates", () => {
    const ids = ["a", "b", "c"];
    expect(moveId(ids, "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveId(ids, "c", 1)).toEqual(["a", "b", "c"]);
    expect(moveId(ids, "zz", 1)).toEqual(ids);
    expect(ids).toEqual(["a", "b", "c"]);
  });
  it("reorderIds drag semantics both directions", () => {
    expect(reorderIds(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(reorderIds(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(reorderIds(["a", "b"], "a", "a")).toEqual(["a", "b"]);
  });
  it("applyReorder refuses non-permutations (stale drag cannot drop sections)", () => {
    const items = [{ id: "a" }, { id: "b" }];
    expect(applyReorder(items, ["b", "a"])).toEqual([{ id: "b" }, { id: "a" }]);
    expect(applyReorder(items, ["b"])).toEqual(items);
    expect(applyReorder(items, ["b", "b"])).toEqual(items);
    expect(isPermutation(["a", "b"], ["b", "a"])).toBe(true);
  });
});

describe("specialist defaults", () => {
  it("every doc type has kinds, units, goals; unknown falls back to general", () => {
    for (const t of ["song", "novel", "poem", "screenplay", "journal", "general"] as const) {
      const d = docTypeDefaults(t);
      expect(d.primaryKinds).toContain(d.defaultKind);
      expect(d.goalPresets.length).toBeGreaterThan(0);
    }
    expect(docTypeDefaults("song").lineUnitLabel).toBe("bars");
    expect(docTypeDefaults("novel").defaultKind).toBe("chapter");
    expect(docTypeDefaults("journal").defaultKind).toBe("notes");
    expect(docTypeDefaults("bogus").docType).toBe("general");
    expect(docTypeDefaults(undefined).docType).toBe("general");
  });
});

const DOCS = normalizeBinderDocs([
  { id: "1", title: "Dark Song", updatedAt: 300, wordCount: 400, docType: "song",
    metadata: { folder: "Albums/2026", tags: ["#Dark", "trap", "dark"], goalWords: 500 } },
  { id: "2", title: "Chapter One", updatedAt: 200, wordCount: 9000, docType: "novel",
    metadata: { folder: "Novels", tags: ["draft"], goalWords: 50000 } },
  { id: "3", title: "Loose Note", updatedAt: 100, wordCount: 10 },
  { id: "4", title: "Private", updatedAt: 400, wordCount: 50, docType: "journal",
    metadata: { private: true, tags: ["dark"] } },
]);

describe("binder", () => {
  it("normalizes tags/folders/docType defaults (pre-v3 = song)", () => {
    expect(normalizeTag(" #Dark  Trap ")).toBe("dark trap");
    expect(normalizeTag("   ")).toBeNull();
    expect(normalizeFolder(" Albums // 2026 ")).toBe("Albums/2026");
    expect(normalizeFolder("/")).toBeNull();
    expect(DOCS[0].tags).toEqual(["dark", "trap"]);
    expect(DOCS[2]).toMatchObject({ docType: "song", folder: null, tags: [], goalWords: null });
    expect(DOCS[3].isPrivate).toBe(true);
  });
  it("collects folders incl. parents, and tags with counts", () => {
    expect(collectFolders(DOCS)).toContainEqual({ name: "Albums", count: 1 });
    expect(collectTags(DOCS)[0]).toEqual({ name: "dark", count: 2 });
  });
  it("filters by folder subtree, tags AND, type, query, unfiled/untagged", () => {
    expect(filterDocuments(DOCS, { folder: "Albums" }).map((d) => d.id)).toEqual(["1"]);
    expect(filterDocuments(DOCS, { folder: null }).map((d) => d.id)).toEqual(["3", "4"]);
    expect(filterDocuments(DOCS, { tags: ["dark", "trap"] }).map((d) => d.id)).toEqual(["1"]);
    expect(filterDocuments(DOCS, { docType: "novel" }).map((d) => d.id)).toEqual(["2"]);
    expect(filterDocuments(DOCS, { query: "chapter" }).map((d) => d.id)).toEqual(["2"]);
    expect(filterDocuments(DOCS, { untaggedOnly: true }).map((d) => d.id)).toEqual(["3"]);
  });
  it("groups by folder/tag/type with catch-alls last; tag groups repeat docs", () => {
    const byFolder = groupDocuments(DOCS, "folder");
    expect(byFolder.at(-1)).toMatchObject({ key: "__unfiled__" });
    const byTag = groupDocuments(DOCS, "tag");
    expect(byTag.find((g) => g.key === "dark")?.documents.map((d) => d.id)).toEqual(["4", "1"]);
    expect(byTag.at(-1)?.key).toBe("__untagged__");
    expect(groupDocuments(DOCS, "docType").map((g) => g.label)).toContain("Novel");
    expect(groupDocuments([], "folder")).toEqual([]);
    expect(sortDocuments(DOCS, "wordsDesc")[0].id).toBe("2");
    expect(sortDocuments(DOCS, "titleAsc")[0].title).toBe("Chapter One");
  });
  it("pure metadata edits: rename folder/tag, move, set tags", () => {
    const raw = [
      { id: "1", title: "A", updatedAt: 1, metadata: { folder: "Albums/2026", tags: ["dark"] } },
      { id: "2", title: "B", updatedAt: 1, metadata: { folder: "Albums", tags: ["dark", "trap"] } },
      { id: "3", title: "C", updatedAt: 1, metadata: {} },
    ];
    expect(renameFolder(raw, "Albums", "Records").map((e) => e.metadata.folder))
      .toEqual(["Records/2026", "Records"]);
    expect(renameTag(raw, "dark", "Trap")).toHaveLength(2); // dedupes on doc 2
    expect(moveToFolder(raw, ["3"], "Inbox")[0].metadata.folder).toBe("Inbox");
    expect(moveToFolder(raw, ["1"], null)[0].metadata.folder).toBeUndefined();
    expect(setDocumentTags(raw, "3", ["#New", "new"])[0].metadata.tags).toEqual(["new"]);
    expect(renameFolder(raw, "Albums", "Albums")).toEqual([]);
  });
});

describe("goals", () => {
  it("progress math, caps, over-goal, no-goal honesty", () => {
    expect(goalProgress(1250, 5000)).toMatchObject({ percent: 25, remaining: 3750, reached: false });
    expect(goalProgress(6000, 5000)).toMatchObject({ percent: 100, overBy: 1000, reached: true });
    expect(goalProgress(10, 0)).toBeNull();
    expect(goalProgress(10, undefined)).toBeNull();
    expect(goalProgress(-5, 100)?.current).toBe(0);
  });
  it("pace to deadline, overdue, reached", () => {
    const day = 86_400_000;
    expect(goalPace(1000, 5000, 10 * day, 0)).toMatchObject({ daysLeft: 10, wordsPerDay: 400 });
    expect(goalPace(1000, 5000, 0, day)?.overdue).toBe(true);
    expect(goalPace(5000, 5000, 0, day)?.wordsPerDay).toBe(0);
    expect(goalPace(0, null, day, 0)).toBeNull();
  });
  it("binder summary + presets", () => {
    const s = summarizeGoals(DOCS);
    expect(s).toMatchObject({ documentsWithGoals: 2, goalsReached: 0, totalGoal: 50500 });
    expect(goalPresetsFor("novel")).toContain(50000);
    expect(defaultGoalFor("song")).toBeNull();
  });
});

const mary = createEntity(
  { docId: "doc1", kind: "character", name: "Mary Jane", aliases: ["MJ", "Mary"],
    notes: "Runs.", tags: ["#Lead"], linkedSectionIds: ["s1", "gone"] }, "e1", 1000)!;
const ghost = createEntity(
  { docId: "doc1", kind: "location", name: "Nowhere Town" }, "e2", 1000)!;

describe("entities + continuity", () => {
  it("create/sanitize/update/link; invalid rejected, never throws", () => {
    expect(mary).toMatchObject({ name: "Mary Jane", tags: ["lead"] });
    expect(createEntity({ docId: "d", kind: "character", name: "  " }, "x", 0)).toBeNull();
    expect(sanitizeEntity("junk")).toBeNull();
    expect(sanitizeEntity({ id: "a", docId: "d", name: "N", kind: "bogus" })?.kind).toBe("character");
    const linked = linkSection(ghost, "s2", 2000);
    expect(entitiesForSection([linked], "s2")).toHaveLength(1);
    expect(unlinkSection(linked, "s2", 3000).linkedSectionIds).toEqual([]);
    expect(updateEntity(mary, { id: "hacked" } as never, 5).id).toBe("e1");
    expect(searchEntities([mary, ghost], "runs")).toEqual([mary]);
    expect(groupEntitiesByKind([mary, ghost]).map((g) => g.kind)).toEqual(["character", "location"]);
  });
  it("mentions: whole-word, alias, longest-name wins, no substring hits", () => {
    const mentions = findMentions(mary, SECTIONS, BODY);
    expect(mentions).toEqual([{ sectionId: "s2", count: 1, lines: [3] }]);
    expect(findMentions({ name: "Mary", aliases: [] }, SECTIONS, "Maryland is nice\nMary!"))
      .toEqual([{ sectionId: "s1", count: 1, lines: [1] }]);
  });
  it("continuity report flags linked-not-mentioned, mentioned-not-linked, dangling, orphan", () => {
    const [m, g] = continuityReport([mary, ghost], SECTIONS, BODY);
    expect(m).toMatchObject({ totalMentions: 1, linkedNotMentioned: ["s1"],
      mentionedNotLinked: ["s2"], danglingLinks: ["gone"], orphan: false });
    expect(g.orphan).toBe(true);
    const pruned = pruneDanglingLinks([mary], ["s1", "s2"]);
    expect(pruned.pruned).toBe(1);
    expect(pruned.entities[0].linkedSectionIds).toEqual(["s1"]);
  });
  it("entitiesByCard splits linked vs mentioned", () => {
    const cards = buildBoardCards(SECTIONS, BODY);
    const byCard = entitiesByCard([mary], cards, SECTIONS, BODY);
    expect(byCard.get("s1")?.linked).toEqual([mary]);
    expect(byCard.get("s2")?.mentioned).toEqual([mary]);
  });
});

describe("entity persistence", () => {
  const fake = (): KeyValueStorage & { map: Map<string, string> } => {
    const map = new Map<string, string>();
    return { map, getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => { map.set(k, v); }, removeItem: (k) => { map.delete(k); } };
  };
  it("round-trips, scopes per document, preserves other docs", () => {
    const store = createEntityStore(fake());
    const other = createEntity({ docId: "doc2", kind: "world", name: "Elsewhere" }, "e9", 1)!;
    expect(store.saveAll([mary, other])).toBe(true);
    expect(store.loadForDocument("doc1")).toEqual([mary]);
    expect(store.saveForDocument("doc1", [ghost])).toBe(true);
    expect(store.loadAll().map((e) => e.id).sort()).toEqual(["e2", "e9"]);
    expect(store.removeForDocument("doc2")).toBe(true);
    expect(store.loadAll()).toEqual([ghost]);
  });
  it("corrupt data -> [], unavailable/full storage -> false, no throw", () => {
    expect(deserializeEntities("{broken")).toEqual([]);
    expect(deserializeEntities(serializeEntities([mary]))).toEqual([mary]);
    expect(createEntityStore(null).saveAll([mary])).toBe(false);
    expect(createEntityStore(null).loadAll()).toEqual([]);
    const full: KeyValueStorage = { getItem: () => null,
      setItem: () => { throw new Error("quota"); }, removeItem: () => {} };
    expect(createEntityStore(full).saveAll([mary])).toBe(false);
  });
});

describe("BoardView (SSR smoke)", () => {
  it("renders cards with spine labels, counts, move buttons, goal bar", () => {
    const html = renderToString(createElement(BoardView, {
      sections: SECTIONS, bodyText: BODY, docType: "song",
      onReorder: () => {}, goalWords: 22,
      entityBadges: new Map([["s2", ["Mary Jane"]]]),
    }));
    expect(html).toContain("Verse 1");
    expect(html).toContain("5 words");
    expect(html).toContain("2 bars");
    expect(html).toContain("Move Verse 1 later");
    expect(html).toContain("Mary Jane");
    expect(html).toContain("50%"); // 11/22 words
    expect(html).toContain("No bars yet"); // empty chapter card, song wording
  });
  it("readOnly hides move buttons; empty board explains itself", () => {
    const html = renderToString(createElement(BoardView, {
      sections: SECTIONS, bodyText: BODY, readOnly: true }));
    expect(html).not.toContain("Move Verse 1");
    expect(renderToString(createElement(BoardView, { sections: [], bodyText: "" })))
      .toContain("No sections yet");
  });
});

/* ---------------- Phase 2: binder/entity UI logic ---------------- */

const RAW_DOCS = [
  { id: "1", title: "Dark Song", updatedAt: 300, wordCount: 400, docType: "song",
    metadata: { folder: "Albums/2026", tags: ["dark", "trap"], goalWords: 500 } },
  { id: "2", title: "Chapter One", updatedAt: 200, wordCount: 9000, docType: "novel",
    metadata: { folder: "Novels", tags: ["draft"], goalWords: 50000 } },
  { id: "3", title: "Loose Note", updatedAt: 100, wordCount: 10 },
  { id: "4", title: "Secret Entry", updatedAt: 400, wordCount: 50, docType: "journal",
    metadata: { private: true, tags: ["dark"] } },
];

describe("panels logic: folder tree + binder view", () => {
  it("builds nested tree with direct/subtree counts incl. implicit parents", () => {
    const tree = buildFolderTree(DOCS);
    const albums = tree.find((n) => n.path === "Albums")!;
    expect(albums).toMatchObject({ directCount: 0, subtreeCount: 1, depth: 0 });
    expect(albums.children[0]).toMatchObject(
      { path: "Albums/2026", name: "2026", directCount: 1, depth: 1 });
    expect(folderPaths(DOCS)).toEqual(["Albums", "Albums/2026", "Novels"]);
    expect(flattenFolderTree(tree).map((n) => n.path))
      .toEqual(["Albums", "Albums/2026", "Novels"]);
    expect(flattenFolderTree(tree, new Set(["Albums"])).map((n) => n.path))
      .toEqual(["Albums", "Novels"]);
  });
  it("deriveBinderView: filter, groups, counts, goal summary, type chips", () => {
    const view = deriveBinderView(RAW_DOCS, { tags: ["dark"], groupBy: "docType" });
    expect(view).toMatchObject({ totalCount: 4, filteredCount: 2, unfiledCount: 2,
      untaggedCount: 1, filterActive: true });
    expect(view.filtered.map((d) => d.id)).toEqual(["1", "4"]);
    expect(view.docTypes.map((t) => t.docType)).toEqual(["song", "novel", "journal"]);
    expect(view.goalSummary.documentsWithGoals).toBe(2);
    expect(deriveBinderView(RAW_DOCS).filterActive).toBe(false);
    expect(deriveBinderView(RAW_DOCS, { folder: null }).filtered.map((d) => d.id))
      .toEqual(["3", "4"]);
  });
  it("toggleTagSelection + formatUpdatedAt are deterministic", () => {
    expect(toggleTagSelection(["dark"], "#Trap")).toEqual(["dark", "trap"]);
    expect(toggleTagSelection(["dark", "trap"], "dark")).toEqual(["trap"]);
    expect(toggleTagSelection([], "  ")).toEqual([]);
    const now = 1_000_000_000_000;
    expect(formatUpdatedAt(now - 30_000, now)).toBe("just now");
    expect(formatUpdatedAt(now + 60_000, now)).toBe("just now"); // clock skew
    expect(formatUpdatedAt(now - 5 * 60_000, now)).toBe("5m ago");
    expect(formatUpdatedAt(now - 3 * 3_600_000, now)).toBe("3h ago");
    expect(formatUpdatedAt(now - 2 * 86_400_000, now)).toBe("2d ago");
    expect(formatUpdatedAt(0, now)).toBe("—");
  });
});

describe("panels logic: entity draft + warnings + goal input", () => {
  it("list/tag input parsing dedupes and normalizes", () => {
    expect(parseListInput(" MJ, Mary\nmj , ")).toEqual(["MJ", "Mary"]);
    expect(parseTagInput("#Dark, trap, dark")).toEqual(["dark", "trap"]);
  });
  it("draft validation: name required, alias=name dropped, dirty check", () => {
    expect(validateEntityDraft(emptyEntityDraft()).ok).toBe(false);
    const ok = validateEntityDraft({
      kind: "character", name: " Mary Jane ", aliasesText: "MJ, Mary Jane",
      notes: "Runs.", tagsText: "#Lead, lead",
    });
    expect(ok).toEqual({ ok: true, value: {
      kind: "character", name: "Mary Jane", aliases: ["MJ"],
      notes: "Runs.", tags: ["lead"] } });
    const draft = draftFromEntity(mary);
    expect(isEntityDraftDirty(draft, mary)).toBe(false);
    expect(isEntityDraftDirty({ ...draft, notes: "Changed." }, mary)).toBe(true);
    expect(orderedEntityKinds("screenplay")[0]).toBe("character");
    expect(orderedEntityKinds("novel")).toContain("item");
    expect(orderedEntityKinds(undefined)).toHaveLength(4);
  });
  it("continuity warnings are human-readable with section labels", () => {
    const report = continuityReport([mary, ghost], SECTIONS, BODY);
    const label = (id: string) => SECTIONS.find((s) => s.id === id)?.label ?? id;
    const warnings = continuityWarnings(report, label);
    expect(warnings.map((w) => w.code)).toEqual([
      "mentioned-not-linked", "linked-not-mentioned", "dangling-link", "orphan",
    ]);
    expect(warnings[0].message).toContain("mentioned in Hook");
    expect(warnings[0].severity).toBe("warn");
    expect(danglingLinkWarnings([mary], ["s1", "s2"])).toHaveLength(1);
    expect(danglingLinkWarnings([mary], ["s1", "gone"])).toEqual([]);
  });
  it("parseGoalInput: commas, clear, junk, bounds", () => {
    expect(parseGoalInput("50,000")).toEqual({ ok: true, goal: 50000 });
    expect(parseGoalInput("  ")).toEqual({ ok: true, goal: null });
    expect(parseGoalInput("lots").ok).toBe(false);
    expect(parseGoalInput("0").ok).toBe(false);
    expect(parseGoalInput("-5").ok).toBe(false);
    expect(parseGoalInput("99999999").ok).toBe(false);
  });
});

describe("panels logic: touch long-press drag geometry", () => {
  const rects = [
    { id: "a", left: 0, top: 0, right: 100, bottom: 100 },
    { id: "b", left: 110, top: 0, right: 210, bottom: 100 },
    { id: "c", left: 0, top: 110, right: 100, bottom: 210 },
  ];
  it("press movement tolerance separates scroll from long-press", () => {
    expect(pressMovedTooFar({ x: 0, y: 0 }, { x: 5, y: 5 })).toBe(false);
    expect(pressMovedTooFar({ x: 0, y: 0 }, { x: 30, y: 0 })).toBe(true);
  });
  it("drop target: containing card, nearest centre in gaps, never self", () => {
    expect(dropTargetId(rects, { x: 160, y: 50 }, "a")).toBe("b");
    expect(dropTargetId(rects, { x: 105, y: 50 }, "a")).toBe("b"); // gap
    expect(dropTargetId(rects, { x: 50, y: 50 }, "a")).toBe("a"); // over self -> no-op
    expect(dropTargetId([rects[0]], { x: 50, y: 50 }, "a")).toBe("a");
    expect(dropTargetId([rects[0]], { x: 500, y: 500 }, "a")).toBeNull();
  });
});

describe("BinderPanel (SSR smoke)", () => {
  const now = 400 + 3 * 3_600_000;
  it("renders tree, tag/type chips, grouped docs, private + goal", () => {
    const html = renderToString(createElement(BinderPanel, {
      documents: RAW_DOCS, now, selectedId: "1",
      onOpen: () => {}, onMoveToFolder: () => {}, onRenameFolder: () => {},
      onRenameTag: () => {}, onSetTags: () => {},
    }));
    expect(html).toContain("Binder");
    expect(html).toContain("Albums");
    expect(html).toContain("2026");
    expect(html).toContain("Unfiled");
    expect(html).toContain("#dark");
    expect(html).toContain("Novel");
    expect(html).toContain("Dark Song");
    expect(html).toContain("Private");
    expect(html).toContain("400 / 500 words");
    expect(html).toContain("Move…");
    expect(html).toContain("Rename folder Albums/2026");
    expect(html).toContain("Search title, folder, tag, type");
  });
  it("initial filter narrows; readOnly hides editing; empty states", () => {
    const filtered = renderToString(createElement(BinderPanel, {
      documents: RAW_DOCS, now, initialFilter: { query: "chapter" },
    }));
    expect(filtered).toContain("Chapter One");
    expect(filtered).not.toContain("Dark Song");
    expect(filtered).toContain("1 of 4 documents");
    const readOnly = renderToString(createElement(BinderPanel, {
      documents: RAW_DOCS, now, readOnly: true,
      onMoveToFolder: () => {}, onRenameTag: () => {},
    }));
    expect(readOnly).not.toContain("Move…");
    expect(readOnly).not.toContain("Rename tag");
    expect(renderToString(createElement(BinderPanel, { documents: [] })))
      .toContain("No documents yet");
    expect(renderToString(createElement(BinderPanel, {
      documents: RAW_DOCS, now, initialFilter: { query: "zzzz" } })))
      .toContain("No documents match");
  });
});

describe("EntityPanel (SSR smoke)", () => {
  it("renders grouped list, warnings, editor, section links", () => {
    const html = renderToString(createElement(EntityPanel, {
      entities: [mary, ghost], sections: SECTIONS, bodyText: BODY,
      docType: "novel", selectedId: "e1",
      onCreate: () => {}, onUpdate: () => {}, onDelete: () => {},
      onSelectSection: () => {},
    }));
    expect(html).toContain("Characters · 1");
    expect(html).toContain("Locations · 1");
    expect(html).toContain("Mary Jane");
    expect(html).toContain("aka MJ, Mary");
    expect(html).toContain("continuity warnings");
    expect(html).toContain("mentioned in Hook but not linked");
    expect(html).toContain("Link it");
    expect(html).toContain("Remove 1 dangling link");
    expect(html).toContain("Linked sections");
    expect(html).toContain("Link Mary Jane to Verse 1");
    expect(html).toContain("Aliases (comma-separated");
    expect(html).toContain("New character name");
  });
  it("private banner, empty state, readOnly hides create/save/delete", () => {
    const priv = renderToString(createElement(EntityPanel, {
      entities: [], docType: "journal", isPrivateDocument: true,
      onCreate: () => {},
    }));
    expect(priv).toContain("private document");
    expect(priv).toContain("plaintext");
    expect(priv).toContain("No entities yet");
    const readOnly = renderToString(createElement(EntityPanel, {
      entities: [mary], sections: SECTIONS, bodyText: BODY,
      selectedId: "e1", readOnly: true,
      onCreate: () => {}, onUpdate: () => {}, onDelete: () => {},
    }));
    expect(readOnly).not.toContain("New character name");
    expect(readOnly).not.toContain("Delete Mary Jane");
    expect(readOnly).not.toContain("Link it");
    expect(readOnly).toContain("Mary Jane"); // still readable
  });
  it("without bodyText, no false mention warnings (dangling only)", () => {
    const html = renderToString(createElement(EntityPanel, {
      entities: [mary], sections: SECTIONS, selectedId: "e1",
      onUpdate: () => {},
    }));
    expect(html).not.toContain("mentioned in Hook");
    expect(html).toContain("Remove 1 dangling link");
  });
});

describe("GoalEditor + BoardView phase 2 (SSR smoke)", () => {
  it("presets per doc type, progress, pace, clear", () => {
    const html = renderToString(createElement(GoalEditor, {
      currentWords: 12500, goalWords: 50000, docType: "novel",
      onGoalChange: () => {},
      deadlineMs: 10 * 86_400_000, nowMs: 0,
    }));
    expect(html).toContain("50,000");
    expect(html).toContain("25%");
    expect(html).toContain("3,750 words/day");
    expect(html).toContain("Clear goal");
    const noGoal = renderToString(createElement(GoalEditor, {
      currentWords: 120, goalWords: null, docType: "song",
      onGoalChange: () => {},
    }));
    expect(noGoal).toContain("No word goal set");
    expect(noGoal).toContain("250"); // song preset
    expect(noGoal).not.toContain("Clear goal");
  });
  it("BoardView: grip handle + goal editor when wired; readOnly hides both", () => {
    const html = renderToString(createElement(BoardView, {
      sections: SECTIONS, bodyText: BODY, docType: "song",
      onReorder: () => {}, goalWords: 500, onGoalChange: () => {},
    }));
    expect(html).toContain("Press and hold, then drag to reorder Verse 1");
    expect(html).toContain("Move Verse 1 later"); // buttons kept
    expect(html).toContain("Word goal presets");
    const readOnly = renderToString(createElement(BoardView, {
      sections: SECTIONS, bodyText: BODY, readOnly: true,
      goalWords: 500, onGoalChange: () => {},
    }));
    expect(readOnly).not.toContain("Press and hold");
    expect(readOnly).not.toContain("Word goal presets");
    expect(readOnly).toContain("11 / 500 words"); // static bar still shows
  });
});
