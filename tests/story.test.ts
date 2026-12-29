// M12 story engine (lane 5/8) — binder tree, outline grid, codex +
// continuity, structure lenses, pagination extensions. Pure models only.
import { describe, expect, it } from "vitest";
import {
  MAX_TREE_DEPTH, compileOrder, draftOrder, flattenTree, fromFlatSections,
  indentNode, insertNode, moveNode, moveSibling, outdentNode, removeNode,
  rollupWords, sanitizeStoryNodes, updateNode, validateTree, visibleRows,
  type StoryNode,
} from "../src/story/tree";
import {
  assignPlotline, buildOutlineGrid, outlineRows, plotlineScenes,
  pruneMemberships, sortByStoryTime, storyOrderReport, togglePlotline,
  type Plotline,
} from "../src/story/grid";
import {
  checkStoryThreads, continuityChecks, entityAppearances, fromBoardEntity,
  indexMentions, mentionKey, sanitizeCodexEntity, toBoardEntity,
  type CodexEntity,
} from "../src/story/codex";
import {
  STRUCTURE_LENSES, compareLenses, lensById, lensFitReport, lensOverlay,
  tagLensBeat, untagLensBeat, type LensTag,
} from "../src/story/lenses";
import {
  comparePageSetups, customPageSetup, eighthLabel, estimateWithSetup,
  linesForPageGeometry, pageBreakWarnings, pageSetupById, runtimeEstimates,
  scenePageSpans,
} from "../src/story/pagination";
import {
  paginateScreenplay, parseFountain, type ScreenplayPagination,
} from "../src/screenplay/fountain";
import type { BoardSectionInput } from "../src/board/board";

const section = (id: string, kind: string, label = id): BoardSectionInput =>
  ({ id, kind, label, startLine: 0, lineCount: 1 });

const novelSections = [
  section("p1", "part", "Part One"),
  section("c1", "chapter", "Chapter 1"),
  section("s1", "scene", "Opening"),
  section("s2", "scene", "Turn"),
  section("c2", "chapter", "Chapter 2"),
  section("s3", "scene", "Aftermath"),
  section("n1", "notes", "Research"),
];

describe("binder tree migration (M12-01)", () => {
  it("nests scene under chapter under part, preserving order and ids", () => {
    const nodes = fromFlatSections(novelSections);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    expect(byId.get("c1")?.parentId).toBe("p1");
    expect(byId.get("s1")?.parentId).toBe("c1");
    expect(byId.get("s2")?.parentId).toBe("c1");
    expect(byId.get("c2")?.parentId).toBe("p1");
    expect(byId.get("s3")?.parentId).toBe("c2");
    expect(byId.get("n1")?.parentId).toBe("c2");
    expect(draftOrder(nodes).map((n) => n.id)).toEqual(
      novelSections.map((s) => s.id));
    expect(byId.get("s1")?.bodyRef).toBe("s1");
    expect(byId.get("s1")?.title).toBe("Opening");
  });

  it("keeps ambiguous sequences as siblings instead of guessing", () => {
    const nodes = fromFlatSections([
      section("s0", "scene"), section("v1", "verse"), section("h1", "hook"),
      section("c1", "chapter"), section("s1", "scene"),
    ]);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    expect(byId.get("s0")?.parentId).toBeNull();
    expect(byId.get("v1")?.parentId).toBeNull();
    expect(byId.get("h1")?.parentId).toBeNull();
    expect(byId.get("s1")?.parentId).toBe("c1");
  });

  it("is a fixed point: preorder sections migrate to the same tree", () => {
    const once = fromFlatSections(novelSections);
    const preorder = draftOrder(once).map((n) => section(n.id, n.kind, n.title));
    const twice = fromFlatSections(preorder);
    expect(twice.map((n) => [n.id, n.parentId])).toEqual(
      once.map((n) => [n.id, n.parentId]));
  });

  it("handles empty and single-section documents", () => {
    expect(fromFlatSections([])).toEqual([]);
    expect(fromFlatSections([section("a", "chapter")])[0].parentId).toBeNull();
  });
});

describe("binder tree edits", () => {
  const base = () => fromFlatSections(novelSections);

  it("moves a subtree and every view order follows", () => {
    const moved = moveNode(base(), "c1", null, 0);
    expect(moved.ok).toBe(true);
    expect(draftOrder(moved.nodes).map((n) => n.id)).toEqual(
      ["c1", "s1", "s2", "p1", "c2", "s3", "n1"]);
  });

  it("rejects drops into the node's own subtree", () => {
    const result = moveNode(base(), "c1", "s1");
    expect(result).toMatchObject({ ok: false, reason: "own-subtree" });
    expect(draftOrder(result.nodes)).toHaveLength(7);
  });

  it("rejects moves past the depth cap", () => {
    let nodes: StoryNode[] = [];
    let parent: string | null = null;
    for (let i = 0; i < MAX_TREE_DEPTH; i++) {
      const inserted = insertNode(nodes, { id: `d${i}`, parentId: parent, kind: "part" });
      expect(inserted.ok).toBe(true);
      nodes = inserted.nodes;
      parent = `d${i}`;
    }
    const tooDeep = insertNode(nodes, { id: "leaf", parentId: parent });
    expect(tooDeep).toMatchObject({ ok: false, reason: "too-deep" });
    const withSibling = insertNode(nodes, { id: "other", parentId: null });
    const moved = moveNode(withSibling.nodes, "other", parent);
    expect(moved).toMatchObject({ ok: false, reason: "too-deep" });
  });

  it("indent/outdent/moveSibling are drag's button twins", () => {
    let nodes = fromFlatSections([
      section("a", "chapter"), section("b", "chapter"), section("c", "chapter"),
    ]);
    nodes = indentNode(nodes, "b").nodes;
    expect(nodes.find((n) => n.id === "b")?.parentId).toBe("a");
    nodes = outdentNode(nodes, "b").nodes;
    expect(nodes.find((n) => n.id === "b")?.parentId).toBeNull();
    expect(draftOrder(nodes).map((n) => n.id)).toEqual(["a", "b", "c"]);
    nodes = moveSibling(nodes, "c", -1).nodes;
    expect(draftOrder(nodes).map((n) => n.id)).toEqual(["a", "c", "b"]);
    // Edge moves are harmless no-ops.
    nodes = moveSibling(nodes, "a", -1).nodes;
    expect(draftOrder(nodes).map((n) => n.id)).toEqual(["a", "c", "b"]);
  });

  it("remove promotes children into the node's place by default", () => {
    const { nodes, removedIds } = removeNode(base(), "c1");
    expect(removedIds).toEqual(["c1"]);
    expect(draftOrder(nodes).map((n) => n.id)).toEqual(
      ["p1", "s1", "s2", "c2", "s3", "n1"]);
    expect(nodes.find((n) => n.id === "s1")?.parentId).toBe("p1");
    const subtree = removeNode(base(), "c1", "subtree");
    expect(subtree.removedIds.sort()).toEqual(["c1", "s1", "s2"]);
  });

  it("fractional ranks survive many inserts between the same neighbours", () => {
    let nodes = fromFlatSections([section("a", "chapter"), section("z", "chapter")]);
    for (let i = 0; i < 40; i++) {
      const inserted = insertNode(nodes, { id: `m${i}`, kind: "chapter" }, 1);
      expect(inserted.ok).toBe(true);
      nodes = inserted.nodes;
    }
    const order = draftOrder(nodes).map((n) => n.id);
    expect(order[0]).toBe("a");
    expect(order[order.length - 1]).toBe("z");
    expect(order[1]).toBe("m39"); // each insert lands right after "a"
    expect(validateTree(nodes).filter((i) => i.code === "rank-collision")).toEqual([]);
  });

  it("random move sequences never lose nodes or create cycles", () => {
    let nodes = base();
    let seed = 42;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let step = 0; step < 300; step++) {
      const ids = nodes.map((n) => n.id);
      const id = ids[Math.floor(rand() * ids.length)];
      const parent = rand() < 0.3 ? null : ids[Math.floor(rand() * ids.length)];
      const index = Math.floor(rand() * 4);
      nodes = moveNode(nodes, id, parent, index).nodes;
      expect(nodes).toHaveLength(7);
    }
    const issues = validateTree(nodes);
    expect(issues.filter((i) => i.code === "cycle" || i.code === "too-deep")).toEqual([]);
    expect(flattenTree(nodes)).toHaveLength(7);
  });

  it("updateNode patches metadata but cannot move structure", () => {
    const nodes = updateNode(base(), "s1", {
      title: "New title", status: "revised", povEntityId: "e1",
      // @ts-expect-error structure fields are excluded from the patch type
      parentId: "c2",
    });
    const s1 = nodes.find((n) => n.id === "s1") as StoryNode;
    expect(s1.title).toBe("New title");
    expect(s1.status).toBe("revised");
    expect(s1.parentId).toBe("c1");
  });

  it("visibleRows hides collapsed subtrees; rollup and compile agree", () => {
    const nodes = base();
    expect(visibleRows(nodes, ["c1"]).map((r) => r.node.id)).toEqual(
      ["p1", "c1", "c2", "s3", "n1"]);
    const totals = rollupWords(nodes, { s1: 100, s2: 50, s3: 25, n1: 999 });
    expect(totals.get("c1")).toBe(150);
    expect(totals.get("p1")).toBe(100 + 50 + 25 + 999);
    // Research kinds are excluded from compile by construction.
    expect(compileOrder(nodes).map((n) => n.id)).not.toContain("n1");
    expect(compileOrder(nodes, { includeResearch: true }).map((n) => n.id)).toContain("n1");
    const excluded = updateNode(nodes, "s2", { includeInCompile: false });
    expect(compileOrder(excluded).map((n) => n.id)).not.toContain("s2");
  });

  it("flattens a 5,000-node tree completely", () => {
    const sections = Array.from({ length: 5000 }, (_, i) =>
      section(`c${i}`, "chapter"));
    const nodes = fromFlatSections(sections);
    expect(flattenTree(nodes)).toHaveLength(5000);
  });
});

describe("tree sanitize + repair", () => {
  it("repairs missing parents, cycles, duplicates, and excess depth with a report", () => {
    const deep = Array.from({ length: MAX_TREE_DEPTH + 3 }, (_, i) => ({
      id: `d${i}`, parentId: i === 0 ? null : `d${i - 1}`, rank: i,
    }));
    const { nodes, repairs } = sanitizeStoryNodes([
      { id: "a", parentId: "ghost", rank: 1 },
      { id: "a", parentId: null, rank: 2 },
      { id: "x", parentId: "y", rank: 1 },
      { id: "y", parentId: "x", rank: 1 },
      { parentId: null },
      ...deep,
    ]);
    const codes = repairs.map((r) => r.code);
    expect(codes).toContain("missing-parent");
    expect(codes).toContain("duplicate-id");
    expect(codes).toContain("cycle-broken");
    expect(codes).toContain("invalid-node");
    expect(codes).toContain("depth-flattened");
    expect(validateTree(nodes).filter(
      (i) => i.code === "cycle" || i.code === "too-deep" || i.code === "missing-parent",
    )).toEqual([]);
    expect(nodes.find((n) => n.id === "a")?.parentId).toBeNull();
  });
});

describe("outline grid + timeline (M12-02/03)", () => {
  const nodes = fromFlatSections(novelSections);
  const plotlines: Plotline[] = [
    { id: "main", name: "Main", colorToken: "amber", rank: 1 },
    { id: "clue", name: "Clue thread", colorToken: "teal", rank: 2 },
  ];

  it("grid columns are scenes in draft order; multi-plotline scene is one node", () => {
    const memberships = [
      { nodeId: "s1", plotlineId: "main" },
      { nodeId: "s2", plotlineId: "main" },
      { nodeId: "s2", plotlineId: "clue" },
      { nodeId: "ghost", plotlineId: "main" },
    ];
    const grid = buildOutlineGrid(nodes, plotlines, memberships);
    expect(grid.columns).toEqual(["s1", "s2", "s3"]);
    expect(plotlineScenes(grid, "main")).toEqual(["s1", "s2"]);
    expect(plotlineScenes(grid, "clue")).toEqual(["s2"]);
    expect(plotlineScenes(grid, null)).toEqual(["s3"]); // unassigned row
    expect(grid.rows[grid.rows.length - 1].name).toBe("Unassigned");
    expect(grid.ignoredMemberships).toBe(1);
  });

  it("membership edits are pure and pruning reports its count", () => {
    let memberships = assignPlotline([], "s1", "main");
    memberships = assignPlotline(memberships, "s1", "main");
    expect(memberships).toHaveLength(1);
    memberships = togglePlotline(memberships, "s1", "main");
    expect(memberships).toEqual([]);
    const pruned = pruneMemberships(
      [{ nodeId: "s1", plotlineId: "main" }, { nodeId: "gone", plotlineId: "main" }],
      nodes.map((n) => n.id), ["main"]);
    expect(pruned).toMatchObject({ pruned: 1 });
    expect(pruned.memberships).toHaveLength(1);
  });

  it("outline rows carry metadata and filters keep ancestors", () => {
    const withPov = updateNode(nodes, "s3", { povEntityId: "e9", status: "final" });
    const rows = outlineRows(withPov, { wordsByNode: { s3: 400 } });
    const s3 = rows.find((r) => r.nodeId === "s3");
    expect(s3).toMatchObject({ depth: 3, status: "final", words: 400, povEntityId: "e9" });
    const filtered = outlineRows(withPov, { filter: { status: "final" } });
    expect(filtered.map((r) => r.nodeId)).toEqual(["p1", "c2", "s3"]);
    const bare = outlineRows(withPov, {
      filter: { status: "final", keepAncestors: false },
    });
    expect(bare.map((r) => r.nodeId)).toEqual(["s3"]);
  });

  it("story-time sorts stably, unset last, and describes inversions", () => {
    let timed = fromFlatSections([
      section("s1", "scene"), section("s2", "scene"),
      section("s3", "scene"), section("s4", "scene"),
    ]);
    timed = updateNode(timed, "s1", { storyTime: { kind: "relative", day: 3, partOfDay: "evening" } });
    timed = updateNode(timed, "s2", { storyTime: { kind: "relative", day: 1 } });
    timed = updateNode(timed, "s3", { storyTime: { kind: "relative", day: 3, partOfDay: "morning" } });
    // s4 stays unset.
    expect(sortByStoryTime(timed).map((n) => n.id)).toEqual(["s2", "s3", "s1", "s4"]);
    const report = storyOrderReport(timed);
    expect(report.unsetCount).toBe(1);
    expect(report.inversionCount).toBe(2); // s1 before s2 and s3 in draft, later in story
    expect(report.inversions[0]).toEqual({ earlierNodeId: "s1", laterNodeId: "s2" });
  });
});

const codex = (partial: Partial<CodexEntity> & { id: string; name: string }): CodexEntity =>
  sanitizeCodexEntity({ docId: "doc1", ...partial }) as CodexEntity;

describe("codex entities + mentions (M12-04)", () => {
  it("sanitizes board-shaped entities and converts back", () => {
    const entity = sanitizeCodexEntity({
      id: "e1", docId: "doc1", kind: "faction", name: "The Cartographers",
      aliases: ["Cartographers", "the cartographers"], linkedSectionIds: ["s1"],
      fields: { motto: "Every coast twice", bad: 7 },
      relationships: [{ toId: "e2", kind: "Rival" }, { toId: "e2", kind: "rival" }],
    }) as CodexEntity;
    expect(entity.aliases).toEqual(["Cartographers"]);
    expect(entity.linkedNodeIds).toEqual(["s1"]);
    expect(entity.fields).toEqual({ motto: "Every coast twice" });
    expect(entity.relationships).toEqual([{ toId: "e2", kind: "rival" }]);
    const board = toBoardEntity(entity);
    expect(board.kind).toBe("world"); // faction has no board kind; record untouched
    expect(board.linkedSectionIds).toEqual(["s1"]);
    expect(fromBoardEntity(board).name).toBe("The Cartographers");
    expect(sanitizeCodexEntity({ id: "x" })).toBeNull();
  });

  it("matches whole words and possessives, never substrings", () => {
    const mary = codex({ id: "mary", name: "Mary" });
    const index = indexMentions([mary], [
      { nodeId: "s1", text: "Maryland is far.\nMary's coat hung by Mary." },
    ]);
    expect(index.mentions).toHaveLength(2);
    expect(index.mentions[0]).toMatchObject({ nodeId: "s1", line: 1, form: "Mary" });
  });

  it("longest form wins overlaps; exact-span rivals are ambiguous", () => {
    const mary = codex({ id: "mary", name: "Mary" });
    const maryJane = codex({ id: "mj", name: "Mary Jane" });
    const index = indexMentions([mary, maryJane], [
      { nodeId: "s1", text: "Mary Jane left. Mary stayed." },
    ]);
    expect(index.mentions.map((m) => m.entityId)).toEqual(["mj", "mary"]);
    expect(index.ambiguous).toEqual([]);

    const ashford = codex({ id: "ashford", name: "Ashford", aliases: ["Ash"] });
    const ashley = codex({ id: "ashley", name: "Ashley", aliases: ["Ash"] });
    const ambiguous = indexMentions([ashford, ashley], [
      { nodeId: "s1", text: "Ash left early. Ashford stayed." },
    ]);
    expect(ambiguous.ambiguous).toHaveLength(1);
    expect(ambiguous.ambiguous[0].entityIds).toEqual(["ashford", "ashley"]);
    expect(ambiguous.mentions.map((m) => m.entityId)).toEqual(["ashford"]);
  });

  it("case-sensitive entities do not match common-word uses", () => {
    const will = codex({ id: "will", name: "Will", caseSensitive: true });
    const index = indexMentions([will], [
      { nodeId: "s1", text: "Will said he will go." },
    ]);
    expect(index.mentions).toHaveLength(1);
    expect(index.mentions[0].start).toBe(0);
  });

  it("per-occurrence dismissal removes exactly that mention", () => {
    const mary = codex({ id: "mary", name: "Mary" });
    const texts = [{ nodeId: "s1", text: "Mary met Mary." }];
    const first = indexMentions([mary], texts);
    expect(first.mentions).toHaveLength(2);
    const dismissed = indexMentions([mary], texts, {
      dismissed: [mentionKey(first.mentions[0])],
    });
    expect(dismissed.mentions).toHaveLength(1);
    expect(dismissed.mentions[0].start).toBe(first.mentions[1].start);
  });

  it("appearances report first/last in draft order", () => {
    const mary = codex({ id: "mary", name: "Mary", linkedNodeIds: ["s2"] });
    const index = indexMentions([mary], [
      { nodeId: "s1", text: "Mary arrives." },
      { nodeId: "s2", text: "No one here." },
      { nodeId: "s3", text: "Mary returns. Mary smiles." },
    ]);
    const [appearance] = entityAppearances([mary], index);
    expect(appearance).toMatchObject({
      mentionCount: 3, firstNodeId: "s1", lastNodeId: "s3",
      mentionedNodeIds: ["s1", "s3"],
    });
  });
});

describe("continuity checks", () => {
  it("reports dangling links, collisions, orphans, and unknown POV", () => {
    const nodes = updateNode(fromFlatSections(novelSections), "s1",
      { povEntityId: "missing-pov" });
    const entities = [
      codex({ id: "e1", name: "Ashford", aliases: ["Ash"], linkedNodeIds: ["s1", "gone"] }),
      codex({ id: "e2", name: "Ashley", aliases: ["Ash"] }),
      codex({ id: "e3", name: "Unused Symbol", kind: "symbol" }),
    ];
    const index = indexMentions(entities, [
      { nodeId: "s2", text: "Ashford waved at Ash." },
    ]);
    const issues = continuityChecks(entities, nodes, index);
    const codes = issues.map((i) => i.code);
    expect(codes).toContain("dangling-link");
    expect(codes).toContain("name-collision");
    expect(codes).toContain("orphan-entity");
    expect(codes).toContain("unknown-pov-entity");
    expect(codes).toContain("ambiguous-mention");
    expect(codes).toContain("mentioned-not-linked");
    // Linked-but-unmentioned is info, never a warning.
    const linked = issues.find((i) => i.code === "linked-not-mentioned");
    expect(linked?.severity).toBe("info");
  });

  it("clue threads: unpaid clue is info, unpaid red herring is silent", () => {
    const order = ["s1", "s2", "s3"];
    const [clue, herring, reversed, paid] = checkStoryThreads([
      { id: "t1", label: "Brass key", kind: "clue", plantNodeId: "s1", payoffNodeId: null },
      { id: "t2", label: "Red scarf", kind: "red-herring", plantNodeId: "s1", payoffNodeId: null },
      { id: "t3", label: "Letter", kind: "setup", plantNodeId: "s3", payoffNodeId: "s1" },
      { id: "t4", label: "Map", kind: "setup", plantNodeId: "s1", payoffNodeId: "s3" },
    ], order);
    expect(clue.state).toBe("planted-unpaid");
    expect(clue.issues[0]).toMatchObject({ code: "unpaid-thread", severity: "info" });
    expect(herring.issues).toEqual([]);
    expect(reversed.issues[0].code).toBe("payoff-before-plant");
    expect(paid).toMatchObject({ state: "planted-and-paid", spanNodes: 2, issues: [] });
  });
});

describe("structure lenses (M12-14, unbiased)", () => {
  it("ships the P0 lenses plus more, each with tradition and limits", () => {
    const ids = STRUCTURE_LENSES.map((l) => l.id);
    for (const id of ["three-act", "kishotenketsu", "freytag", "story-circle"]) {
      expect(ids).toContain(id);
    }
    for (const lens of STRUCTURE_LENSES) {
      expect(lens.tradition.length).toBeGreaterThan(0);
      expect(lens.explainsWell.length).toBeGreaterThan(0);
      expect(lens.explainsPoorly.length).toBeGreaterThan(0);
      expect(lens.notFor.length).toBeGreaterThan(0);
      for (const b of lens.beats) {
        expect(b.positionRange[0]).toBeGreaterThanOrEqual(0);
        expect(b.positionRange[1]).toBeLessThanOrEqual(1);
        expect(b.positionRange[0]).toBeLessThanOrEqual(b.positionRange[1]);
        expect(b.description.length).toBeGreaterThan(20);
      }
    }
    // No graded language in the shipped lens data.
    const data = JSON.stringify(STRUCTURE_LENSES).toLowerCase();
    for (const banned of ["score", "grade", "correct structure", "must have"]) {
      expect(data).not.toContain(banned);
    }
  });

  it("tags are per-lens: switching lenses keeps other tags", () => {
    let tags: LensTag[] = [];
    tags = tagLensBeat(tags, "s1", "three-act", "setup").tags;
    tags = tagLensBeat(tags, "s1", "kishotenketsu", "ki").tags;
    tags = tagLensBeat(tags, "s1", "three-act", "first-turn").tags; // replaces
    expect(tags).toHaveLength(2);
    expect(tags.find((t) => t.lensId === "three-act")?.beatId).toBe("first-turn");
    expect(tagLensBeat(tags, "s1", "three-act", "nope").ok).toBe(false);
    expect(tagLensBeat(tags, "s1", "nope", "setup").ok).toBe(false);
    tags = untagLensBeat(tags, "s1", "three-act");
    expect(tags).toEqual([{ unitId: "s1", lensId: "kishotenketsu", beatId: "ki" }]);
  });

  it("fit reports describe counterparts without scoring either lens", () => {
    const units = Array.from({ length: 10 }, (_, i) => `s${i + 1}`);
    let tags: LensTag[] = [];
    tags = tagLensBeat(tags, "s1", "three-act", "setup").tags;
    tags = tagLensBeat(tags, "s10", "three-act", "resolution").tags;
    tags = tagLensBeat(tags, "s1", "kishotenketsu", "ki").tags;
    tags = tagLensBeat(tags, "s7", "kishotenketsu", "ten").tags;
    const [threeAct, kisho] = compareLenses(
      ["three-act", "kishotenketsu", "unknown"], tags, units);
    expect(threeAct.untaggedBeatNames).toContain("Confrontation");
    expect(kisho.untaggedBeatNames).toEqual(["Shō — development", "Ketsu — conclusion"]);
    expect(threeAct.summary).toContain("not a requirement");
    expect(threeAct).not.toHaveProperty("score");
    const setup = threeAct.beats.find((b) => b.beatId === "setup");
    expect(setup).toMatchObject({ taggedUnitIds: ["s1"], anyTagInUsualRange: true });
    // A tag outside the usual range is reported as position, not error.
    const late = lensFitReport(
      lensById("three-act") as NonNullable<ReturnType<typeof lensById>>,
      tagLensBeat([], "s10", "three-act", "setup").tags, units);
    expect(late.beats[0].anyTagInUsualRange).toBe(false);
    expect(late.beats[0].taggedPositions).toEqual([1]);
  });

  it("overlay markers map ranges to unit indexes", () => {
    const lens = lensById("kishotenketsu") as NonNullable<ReturnType<typeof lensById>>;
    const markers = lensOverlay(lens, 9);
    expect(markers.map((m) => m.beatId)).toEqual(["ki", "sho", "ten", "ketsu"]);
    expect(markers[0]).toMatchObject({ startUnit: 0, endUnit: 2 });
    expect(markers[3].endUnit).toBe(8);
    expect(lensOverlay(lens, 0)).toEqual([]);
  });
});

describe("pagination extensions (M12-11)", () => {
  const script = parseFountain([
    "INT. KITCHEN - DAY", "",
    "Mara stares at the letter on the table.", "",
    "MARA", "We leave at dawn, whatever the road looks like.", "",
    "EXT. ROAD - DAWN", "",
    "A cart waits. Mara climbs up and does not look back.", "",
    "MARA", "Go.", "",
  ].join("\n"));

  it("page setups: Letter/A4 geometry and comparison", () => {
    expect(linesForPageGeometry(11)).toBe(54);
    expect(linesForPageGeometry(11.69)).toBe(58);
    expect(pageSetupById("letter")?.linesPerPage).toBe(55);
    expect(pageSetupById("a4")?.linesPerPage).toBe(58);
    expect(customPageSetup("Legal", 8.5, 14).linesPerPage).toBe(72);
    const [letter, a4] = comparePageSetups(script.elements);
    expect(letter.setup.id).toBe("letter");
    expect(a4.pagination.linesPerPage).toBe(58);
    expect(letter.label).toContain("US Letter");
    const estimate = estimateWithSetup(script.elements,
      pageSetupById("letter") as NonNullable<ReturnType<typeof pageSetupById>>);
    expect(estimate.pagination.estimatedPages).toBeGreaterThan(0);
  });

  it("eighth labels format industry fractions", () => {
    expect(eighthLabel(12.375)).toBe("12 3/8");
    expect(eighthLabel(0.5)).toBe("1/2");
    expect(eighthLabel(4)).toBe("4");
    expect(eighthLabel(0)).toBe("0");
    expect(eighthLabel(1.25)).toBe("1 1/4");
  });

  it("scene spans agree with placements and start at page 1", () => {
    const pagination = paginateScreenplay(script.elements);
    const spans = scenePageSpans(script.elements, pagination);
    expect(spans).toHaveLength(2);
    expect(spans[0].heading).toContain("KITCHEN");
    expect(spans[0].startPage).toBe(1);
    expect(spans[0].pages).toBeGreaterThan(0);
    expect(spans[1].startPage).toBeGreaterThanOrEqual(spans[0].startPage);
    expect(spans[0].label).toContain("pp.");
  });

  it("break warnings name stranded headings, separated cues, sparse pages", () => {
    const elements = [
      { type: "scene_heading" as const, text: "INT. HALL - NIGHT" },
      { type: "action" as const, text: "Dust." },
      { type: "character" as const, text: "MARA" },
      { type: "dialogue" as const, text: "Hello?" },
      { type: "transition" as const, text: "CUT TO:" },
    ];
    const pagination = {
      linesPerPage: 55,
      placements: [
        { elementIndex: 0, type: "scene_heading", page: 3, lineOffset: 54, formattedLines: 1, splitAcrossPages: false },
        { elementIndex: 1, type: "action", page: 4, lineOffset: 0, formattedLines: 1, splitAcrossPages: false },
        { elementIndex: 2, type: "character", page: 4, lineOffset: 54, formattedLines: 1, splitAcrossPages: false },
        { elementIndex: 3, type: "dialogue", page: 5, lineOffset: 0, formattedLines: 1, splitAcrossPages: false },
        { elementIndex: 4, type: "transition", page: 6, lineOffset: 0, formattedLines: 1, splitAcrossPages: false },
      ],
      pages: [
        { pageNumber: 4, elementIndexes: [1, 2], formattedLines: 5, remainingLines: 50, continuationLines: 0, continuationMarkers: [] },
        { pageNumber: 5, elementIndexes: [3], formattedLines: 55, remainingLines: 0, continuationLines: 0, continuationMarkers: [] },
        { pageNumber: 6, elementIndexes: [4], formattedLines: 1, remainingLines: 54, continuationLines: 0, continuationMarkers: [] },
      ],
    } as unknown as ScreenplayPagination;
    const warnings = pageBreakWarnings(elements, pagination);
    expect(warnings.map((w) => w.code)).toEqual([
      "heading-near-page-end", "cue-separated-from-dialogue",
      "sparse-page", "transition-at-page-top",
    ]);
    expect(warnings[0].page).toBe(3);
  });

  it("runtime estimates state their assumptions", () => {
    const pagination = paginateScreenplay(script.elements);
    const runtime = runtimeEstimates(script.elements, pagination);
    expect(runtime.dialogueWords).toBe(10); // 9 + "Go"
    expect(runtime.pageConventionMinutes).toBe(pagination.estimatedPages);
    expect(runtime.dialogueSpeakingMinutes.low)
      .toBeLessThanOrEqual(runtime.dialogueSpeakingMinutes.high);
    expect(runtime.note).toContain("convention");
  });
});
