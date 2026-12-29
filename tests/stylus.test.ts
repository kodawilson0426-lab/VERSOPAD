import { describe, expect, it } from "vitest";
import type { SectionInfo } from "../src/contract";
import {
  addInkStroke,
  appendDraftPoint,
  beginStrokeDraft,
  canRedoInk,
  canUndoInk,
  classifyPointerKind,
  clearInkForSection,
  commitInkHistory,
  createInkHistory,
  distanceToStroke,
  emptyInkLayer,
  eraseInkAt,
  finishStrokeDraft,
  hoverPreviewVisible,
  initialHoverState,
  initialPalmState,
  inkBounds,
  inkWidthAtPoint,
  INK_RECOGNITION_DEFAULT,
  isPalmContact,
  makeInkAnchor,
  MAX_INK_STROKES,
  MAX_POINTS_PER_STROKE,
  normalizeAnchorText,
  parseInkLayer,
  reanchorInkLayer,
  redoInkHistory,
  reduceHover,
  reducePointer,
  removeInkStroke,
  resolveInkAnchor,
  sanitizeInkStroke,
  serializeInkLayer,
  simplifyInkPoints,
  strokesForLine,
  strokesForSection,
  undoInkHistory,
} from "../src/editor/stylus";
import type {
  HoverState,
  HoverTarget,
  InkLayer,
  InkStroke,
  PalmRejectionState,
  PointerSample,
} from "../src/editor/stylus";

/* ------------------------------ fixtures ------------------------------ */

const SECTIONS: SectionInfo[] = [
  { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 4 },
  { id: "s2", kind: "hook", label: "Hook 1", startLine: 5, lineCount: 2 },
];
const BODY = [
  "line one",
  "line two",
  "line three",
  "line four",
  "",
  "hook a",
  "hook b",
].join("\n");
const S1_LINES = ["line one", "line two", "line three", "line four"];

function stroke(overrides: Partial<InkStroke> = {}): InkStroke {
  return {
    id: "ink-1",
    anchor: makeInkAnchor("s1", 1, S1_LINES) as InkStroke["anchor"],
    tool: "pen",
    color: "amber",
    baseWidth: 0.09,
    points: [
      { x: -0.08, y: 0, pressure: 0.5, t: 0 },
      { x: -0.08, y: 1, pressure: 0.6, t: 120 },
    ],
    createdAt: 1000,
    ...overrides,
  };
}

function layerWith(...strokes: InkStroke[]): InkLayer {
  return strokes.reduce(addInkStroke, emptyInkLayer("doc-1"));
}

/* ------------------------------- anchors ------------------------------- */

describe("ink anchors", () => {
  it("normalizes fingerprints and captures neighbours", () => {
    expect(normalizeAnchorText("  line   two \n")).toBe("line two");
    const anchor = makeInkAnchor("s1", 1, S1_LINES);
    expect(anchor).toEqual({
      sectionId: "s1",
      lineOffset: 1,
      lineText: "line two",
      prevLineText: "line one",
      nextLineText: "line three",
    });
    expect(makeInkAnchor("s1", 0, S1_LINES)?.prevLineText).toBeUndefined();
    expect(makeInkAnchor("s1", 3, S1_LINES)?.nextLineText).toBeUndefined();
  });

  it("rejects unusable anchor inputs", () => {
    expect(makeInkAnchor("", 0, S1_LINES)).toBeNull();
    expect(makeInkAnchor("s1", -1, S1_LINES)).toBeNull();
    expect(makeInkAnchor("s1", 1.5, S1_LINES)).toBeNull();
    expect(makeInkAnchor("s1", 4, S1_LINES)).toBeNull();
  });

  it("resolves anchored when the line is unchanged", () => {
    const anchor = makeInkAnchor("s1", 1, S1_LINES) as InkStroke["anchor"];
    const resolved = resolveInkAnchor(anchor, SECTIONS, BODY);
    expect(resolved.status).toBe("anchored");
    expect(resolved.globalLine).toBe(1);
    expect(resolved.anchor).toBe(anchor);
  });

  it("follows its line when a line is inserted above it", () => {
    const anchor = makeInkAnchor("s1", 1, S1_LINES) as InkStroke["anchor"];
    const sections: SectionInfo[] = [
      { ...SECTIONS[0] as SectionInfo, lineCount: 5 },
      { ...SECTIONS[1] as SectionInfo, startLine: 6 },
    ];
    const body = ["new intro line", ...S1_LINES, "", "hook a", "hook b"].join("\n");
    const resolved = resolveInkAnchor(anchor, sections, body);
    expect(resolved.status).toBe("moved");
    expect(resolved.lineOffset).toBe(2);
    expect(resolved.globalLine).toBe(2);
    expect(resolved.anchor.prevLineText).toBe("line one");
  });

  it("stays on the line when it is edited in place", () => {
    const anchor = makeInkAnchor("s1", 1, S1_LINES) as InkStroke["anchor"];
    const body = BODY.replace("line two", "line two, rewritten harder");
    const resolved = resolveInkAnchor(anchor, SECTIONS, body);
    expect(resolved.status).toBe("edited");
    expect(resolved.lineOffset).toBe(1);
    expect(resolved.anchor.lineText).toBe("line two, rewritten harder");
  });

  it("uses neighbour context to pick among duplicate lines", () => {
    const lines = ["yeah", "alpha", "yeah", "beta"];
    const anchor = makeInkAnchor("s1", 2, lines) as InkStroke["anchor"];
    const sections: SectionInfo[] = [
      { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 5 },
    ];
    const resolved = resolveInkAnchor(
      anchor,
      sections,
      ["intro", ...lines].join("\n"),
    );
    expect(resolved.status).toBe("moved");
    expect(resolved.lineOffset).toBe(3);
  });

  it("does not guess among ambiguous duplicates — stays edited", () => {
    const anchor = { sectionId: "s1", lineOffset: 1, lineText: "yeah" };
    const sections: SectionInfo[] = [
      { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 3 },
    ];
    const resolved = resolveInkAnchor(anchor, sections, "yeah\nedited\nyeah");
    expect(resolved.status).toBe("edited");
    expect(resolved.lineOffset).toBe(1);
  });

  it("keeps ink orphaned (never deleted) when its line is gone", () => {
    const anchor = makeInkAnchor("s1", 3, S1_LINES) as InkStroke["anchor"];
    const sections: SectionInfo[] = [
      { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 2 },
    ];
    const resolved = resolveInkAnchor(anchor, sections, "line one\nline two");
    expect(resolved.status).toBe("orphaned");
    expect(resolved.lineOffset).toBe(1); // clamped to last surviving line
    expect(resolved.anchor).toBe(anchor); // original kept for restore
  });

  it("reports a missing section without losing the anchor", () => {
    const anchor = makeInkAnchor("gone", 0, ["x"]) as InkStroke["anchor"];
    const resolved = resolveInkAnchor(anchor, SECTIONS, BODY);
    expect(resolved.status).toBe("section-missing");
    expect(resolved.globalLine).toBeNull();
    expect(resolved.anchor).toBe(anchor);
  });

  it("blank-line anchors resolve by position only", () => {
    const anchor = { sectionId: "s1", lineOffset: 1, lineText: "" };
    const sections: SectionInfo[] = [
      { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 3 },
    ];
    expect(resolveInkAnchor(anchor, sections, "a\n\nb").status).toBe("anchored");
    expect(resolveInkAnchor(anchor, sections, "a\nx\nb").status).toBe("edited");
  });
});

/* --------------------------- layer operations --------------------------- */

describe("ink layer", () => {
  it("adds strokes idempotently by id", () => {
    const layer = layerWith(stroke());
    expect(layer.strokes).toHaveLength(1);
    expect(addInkStroke(layer, stroke())).toBe(layer);
    expect(addInkStroke(layer, stroke({ id: "ink-2" })).strokes).toHaveLength(2);
  });

  it("removes and clears by section, no-op keeps the reference", () => {
    const other = stroke({
      id: "ink-2",
      anchor: makeInkAnchor("s2", 0, ["hook a", "hook b"]) as InkStroke["anchor"],
    });
    const layer = layerWith(stroke(), other);
    expect(strokesForSection(layer, "s1").map((s) => s.id)).toEqual(["ink-1"]);
    expect(strokesForLine(layer, "s1", 1)).toHaveLength(1);
    expect(strokesForLine(layer, "s1", 2)).toHaveLength(0);
    expect(removeInkStroke(layer, "missing")).toBe(layer);
    expect(removeInkStroke(layer, "ink-1").strokes.map((s) => s.id)).toEqual([
      "ink-2",
    ]);
    expect(clearInkForSection(layer, "s1").strokes.map((s) => s.id)).toEqual([
      "ink-2",
    ]);
    expect(clearInkForSection(layer, "nope")).toBe(layer);
  });

  it("computes bounds in anchor-frame coordinates", () => {
    expect(inkBounds(stroke())).toEqual({
      minX: -0.08,
      minY: 0,
      maxX: -0.08,
      maxY: 1,
    });
    expect(inkBounds(stroke({ points: [] }))).toBeNull();
  });

  it("reanchors a whole layer and counts moved/orphaned", () => {
    const moved = stroke();
    const orphan = stroke({
      id: "ink-2",
      anchor: { sectionId: "gone", lineOffset: 0, lineText: "x" },
    });
    const layer = layerWith(moved, orphan);
    const sections: SectionInfo[] = [
      { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 5 },
    ];
    const result = reanchorInkLayer(
      layer,
      sections,
      ["intro", ...S1_LINES].join("\n"),
    );
    expect(result.moved).toBe(1);
    expect(result.orphaned).toBe(1);
    expect(result.layer.strokes[0]?.anchor.lineOffset).toBe(2);
    expect(result.layer.strokes).toHaveLength(2); // orphan kept
    // Nothing to move: same reference back.
    const settled = reanchorInkLayer(layerWith(stroke()), SECTIONS, BODY);
    expect(settled.moved).toBe(0);
  });
});

/* ------------------------ serialization / restore ------------------------ */

describe("ink serialization (backup/restore)", () => {
  it("round-trips a layer exactly", () => {
    const layer = layerWith(stroke(), stroke({ id: "ink-2", tool: "highlighter" }));
    const restored = parseInkLayer(serializeInkLayer(layer));
    expect(restored).toEqual(layer);
  });

  it("never throws on garbage; empty layer instead", () => {
    for (const garbage of [null, undefined, 42, "not json", "", "{}", []]) {
      expect(parseInkLayer(garbage).strokes).toEqual([]);
    }
  });

  it("drops unplaceable strokes, preserves the rest, dedupes ids", () => {
    const restored = parseInkLayer({
      version: 1,
      documentId: "doc-1",
      strokes: [
        stroke(),
        stroke(), // duplicate id
        { id: "no-anchor", points: [{ x: 0, y: 0 }] },
        { id: "no-points", anchor: stroke().anchor, points: [] },
        "junk",
        stroke({ id: "ink-3" }),
      ],
    });
    expect(restored.documentId).toBe("doc-1");
    expect(restored.strokes.map((s) => s.id)).toEqual(["ink-1", "ink-3"]);
  });

  it("clamps numbers, falls back on colour/tool, fixes point times", () => {
    const clean = sanitizeInkStroke({
      id: "x",
      anchor: { sectionId: "s1", lineOffset: 2.9, lineText: "  hi  there " },
      tool: "laser",
      color: "chartreuse",
      baseWidth: 99,
      points: [
        { x: 5, y: -99, pressure: 7, t: 50 },
        { x: 0, y: 0, pressure: -1, t: 10 },
        { x: "bad", y: 0 },
      ],
      createdAt: -5,
    });
    expect(clean?.tool).toBe("pen");
    expect(clean?.color).toBe("amber");
    expect(clean?.baseWidth).toBe(0.6);
    expect(clean?.anchor.lineOffset).toBe(2);
    expect(clean?.anchor.lineText).toBe("hi there");
    expect(clean?.points).toHaveLength(2);
    expect(clean?.points[0]).toMatchObject({ x: 1.5, y: -8, pressure: 1, t: 50 });
    expect(clean?.points[1]).toMatchObject({ pressure: 0, t: 50 });
    expect(clean?.createdAt).toBe(0);
  });

  it("enforces stroke and point caps on parse", () => {
    const many = Array.from({ length: MAX_INK_STROKES + 5 }, (_, i) =>
      stroke({ id: `ink-${i}` }),
    );
    expect(parseInkLayer({ strokes: many }).strokes).toHaveLength(MAX_INK_STROKES);
    const fat = stroke({
      points: Array.from({ length: MAX_POINTS_PER_STROKE + 10 }, (_, i) => ({
        x: 0,
        y: i / 1000,
        pressure: 0.5,
        t: i,
      })),
    });
    expect(sanitizeInkStroke(fat)?.points).toHaveLength(MAX_POINTS_PER_STROKE);
  });

  it("recognition is off by default", () => {
    expect(INK_RECOGNITION_DEFAULT).toBe("off");
  });
});

/* ------------------------------ eraser ------------------------------ */

describe("eraser-end erase", () => {
  it("erases a stroke the eraser crosses, keeps misses", () => {
    const layer = layerWith(stroke());
    const hit = eraseInkAt(layer, "s1", 1, { x: -0.08, y: 0.5 }, 0.1);
    expect(hit.erasedIds).toEqual(["ink-1"]);
    expect(hit.layer.strokes).toHaveLength(0);
    const miss = eraseInkAt(layer, "s1", 1, { x: 0.5, y: 0.5 }, 0.1);
    expect(miss.erasedIds).toEqual([]);
    expect(miss.layer).toBe(layer);
  });

  it("erases a line-spanning stroke from a neighbouring line frame", () => {
    const layer = layerWith(stroke()); // anchored line 1, spans y 0..1
    const hit = eraseInkAt(layer, "s1", 2, { x: -0.08, y: -0.5 }, 0.1);
    expect(hit.erasedIds).toEqual(["ink-1"]);
  });

  it("never touches other sections; invalid input is a no-op", () => {
    const layer = layerWith(stroke());
    expect(eraseInkAt(layer, "s2", 1, { x: -0.08, y: 0.5 }, 5).erasedIds).toEqual(
      [],
    );
    expect(eraseInkAt(layer, "s1", 1, { x: NaN, y: 0 }, 1).layer).toBe(layer);
    expect(eraseInkAt(layer, "s1", 1, { x: 0, y: 0 }, -1).layer).toBe(layer);
  });

  it("distance to a dot stroke is point distance in line-heights", () => {
    const dot = stroke({ points: [{ x: 0, y: 0, pressure: 0.5, t: 0 }] });
    expect(distanceToStroke(dot, { x: 0, y: 0.3 })).toBeCloseTo(0.3);
    // x is scaled by aspect: 0.1 page-widths ≈ 1.2 line-heights.
    expect(distanceToStroke(dot, { x: 0.1, y: 0 })).toBeCloseTo(1.2);
    expect(distanceToStroke(stroke({ points: [] }), { x: 0, y: 0 })).toBe(Infinity);
  });
});

/* ------------------------- drafting / geometry ------------------------- */

describe("stroke drafting", () => {
  const anchor = makeInkAnchor("s1", 1, S1_LINES) as InkStroke["anchor"];

  it("builds a stroke, dropping jitter, keeping relative times", () => {
    let draft = beginStrokeDraft({
      id: "d1",
      anchor,
      point: { x: -0.08, y: 0, pressure: 0.4 },
      nowMs: 5000,
    });
    expect(draft).not.toBeNull();
    draft = appendDraftPoint(draft as NonNullable<typeof draft>, { x: -0.079, y: 0.001 }, 5016);
    expect(draft.points).toHaveLength(1); // jitter dropped
    draft = appendDraftPoint(draft, { x: -0.05, y: 0.4, pressure: 0.7 }, 5100);
    draft = appendDraftPoint(draft, { x: -0.08, y: 1, pressure: 0.5 }, 5200);
    const finished = finishStrokeDraft(draft, 5200);
    expect(finished?.id).toBe("d1");
    expect(finished?.points[0]?.t).toBe(0);
    expect(finished?.points.at(-1)?.t).toBe(200);
    expect(finished?.createdAt).toBe(5200);
  });

  it("a tap is a dot stroke, kept", () => {
    const draft = beginStrokeDraft({
      id: "dot",
      anchor,
      point: { x: -0.05, y: 0.5, pressure: 0.8 },
      nowMs: 100,
    });
    const finished = finishStrokeDraft(draft as NonNullable<typeof draft>, 160);
    expect(finished?.points).toHaveLength(1);
  });

  it("rejects unusable drafts and samples", () => {
    expect(
      beginStrokeDraft({ id: "", anchor, point: { x: 0, y: 0 }, nowMs: 0 }),
    ).toBeNull();
    expect(
      beginStrokeDraft({ id: "x", anchor, point: { x: NaN, y: 0 }, nowMs: 0 }),
    ).toBeNull();
    const draft = beginStrokeDraft({
      id: "x",
      anchor,
      point: { x: 0, y: 0 },
      nowMs: 0,
    }) as NonNullable<ReturnType<typeof beginStrokeDraft>>;
    expect(appendDraftPoint(draft, { x: Infinity, y: 0 }, 10)).toBe(draft);
  });

  it("simplifies collinear points, keeps spikes and endpoints", () => {
    const line = [0, 0.5, 1].map((y, i) => ({ x: 0, y, pressure: 0.5, t: i }));
    expect(simplifyInkPoints(line)).toHaveLength(2);
    const spike = [
      { x: 0, y: 0, pressure: 0.5, t: 0 },
      { x: 0.1, y: 0.5, pressure: 0.5, t: 1 },
      { x: 0, y: 1, pressure: 0.5, t: 2 },
    ];
    expect(simplifyInkPoints(spike)).toHaveLength(3);
    expect(simplifyInkPoints(spike.slice(0, 1))).toHaveLength(1);
  });

  it("width follows pressure, tilt widens, highlighter stays flat", () => {
    const pen = stroke({ baseWidth: 0.1 });
    const light = inkWidthAtPoint(pen, { x: 0, y: 0, pressure: 0, t: 0 });
    const mid = inkWidthAtPoint(pen, { x: 0, y: 0, pressure: 0.5, t: 0 });
    const hard = inkWidthAtPoint(pen, { x: 0, y: 0, pressure: 1, t: 0 });
    expect(light).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(light);
    expect(hard).toBeGreaterThan(mid);
    const tilted = inkWidthAtPoint(pen, {
      x: 0, y: 0, pressure: 0.5, tiltX: 60, t: 0,
    });
    expect(tilted).toBeGreaterThan(mid);
    const marker = stroke({ baseWidth: 0.3, tool: "highlighter" });
    const flat = inkWidthAtPoint(marker, { x: 0, y: 0, pressure: 0, t: 0 });
    const pressed = inkWidthAtPoint(marker, { x: 0, y: 0, pressure: 1, t: 0 });
    expect(pressed / flat).toBeLessThan(1.3);
  });
});

/* -------------------------------- history -------------------------------- */

describe("ink history", () => {
  it("undo/redo walk the layer stack; new commits clear redo", () => {
    const a = emptyInkLayer("doc-1");
    const b = addInkStroke(a, stroke());
    const c = addInkStroke(b, stroke({ id: "ink-2" }));
    let history = createInkHistory(a);
    expect(canUndoInk(history)).toBe(false);
    history = commitInkHistory(history, b);
    history = commitInkHistory(history, c);
    expect(commitInkHistory(history, c)).toBe(history); // same ref no-op
    history = undoInkHistory(history);
    expect(history.present).toBe(b);
    expect(canRedoInk(history)).toBe(true);
    history = redoInkHistory(history);
    expect(history.present).toBe(c);
    history = undoInkHistory(history);
    history = commitInkHistory(history, a);
    expect(canRedoInk(history)).toBe(false);
    expect(undoInkHistory(createInkHistory(a)).present).toBe(a);
  });

  it("caps retained history", () => {
    let history = createInkHistory(emptyInkLayer());
    for (let i = 0; i < 80; i++) {
      history = commitInkHistory(history, emptyInkLayer(`doc-${i}`));
    }
    expect(history.past.length).toBeLessThanOrEqual(50);
  });
});

/* ----------------------------- palm rejection ----------------------------- */

function sample(overrides: Partial<PointerSample>): PointerSample {
  return {
    pointerId: 1,
    kind: "touch",
    phase: "down",
    x: 100,
    y: 100,
    timeMs: 0,
    ...overrides,
  };
}

describe("palm rejection", () => {
  it("classifies the eraser end from the button bit", () => {
    expect(classifyPointerKind({ pointerType: "pen", buttons: 1 })).toBe("pen");
    expect(classifyPointerKind({ pointerType: "pen", buttons: 32 })).toBe("eraser");
    expect(classifyPointerKind({ pointerType: "pen", button: 5 })).toBe("eraser");
    expect(classifyPointerKind({ pointerType: "touch" })).toBe("touch");
    expect(classifyPointerKind({ pointerType: "mouse" })).toBe("mouse");
    expect(classifyPointerKind({})).toBe("unknown");
  });

  it("pen and eraser always ink; hover never inks", () => {
    let state = initialPalmState();
    let result = reducePointer(state, sample({ kind: "pen", phase: "hover" }));
    expect(result.decision).toMatchObject({ action: "accept", mayInk: false });
    state = result.state;
    result = reducePointer(state, sample({ kind: "pen", phase: "down", timeMs: 10 }));
    expect(result.decision).toMatchObject({
      action: "accept", mayInk: true, tool: "pen",
    });
    state = result.state;
    result = reducePointer(state, sample({ kind: "pen", phase: "move", timeMs: 20 }));
    expect(result.decision.mayInk).toBe(true);
    state = reducePointer(result.state, sample({ kind: "pen", phase: "up", timeMs: 30 })).state;
    result = reducePointer(
      state,
      sample({ pointerId: 2, kind: "eraser", phase: "down", timeMs: 40 }),
    );
    expect(result.decision).toMatchObject({ mayInk: true, tool: "eraser" });
  });

  it("touch scrolls but never inks by default; finger ink is opt-in", () => {
    const down = reducePointer(initialPalmState(), sample({ width: 36, height: 36 }));
    expect(down.decision).toMatchObject({
      action: "accept", mayInk: false, reason: "touch-scroll",
    });
    const finger = reducePointer(
      initialPalmState(),
      sample({ width: 36, height: 36 }),
      { fingerInk: true },
    );
    expect(finger.decision).toMatchObject({ mayInk: true, reason: "finger-ink" });
    // A second finger turns it into a gesture, not ink.
    const second = reducePointer(
      finger.state,
      sample({ pointerId: 2, x: 200, timeMs: 50, width: 36, height: 36 }),
      { fingerInk: true },
    );
    expect(second.decision.mayInk).toBe(false);
    const move = reducePointer(
      second.state,
      sample({ phase: "move", x: 110, timeMs: 60, width: 36, height: 36 }),
      { fingerInk: true },
    );
    expect(move.decision.mayInk).toBe(false);
  });

  it("palm-sized contacts are rejected and stay rejected (sticky)", () => {
    expect(isPalmContact({ width: 90, height: 70 })).toBe(true);
    expect(isPalmContact({ width: 36, height: 36 })).toBe(false);
    let result = reducePointer(
      initialPalmState(),
      sample({ width: 110, height: 80 }),
      { fingerInk: true },
    );
    expect(result.decision).toMatchObject({
      action: "reject", mayInk: false, reason: "palm-contact-size",
    });
    result = reducePointer(
      result.state,
      sample({ phase: "move", x: 140, timeMs: 50, width: 36, height: 36 }),
      { fingerInk: true },
    );
    expect(result.decision).toMatchObject({
      action: "reject", reason: "sticky-rejected",
    });
    result = reducePointer(result.state, sample({ phase: "up", timeMs: 80 }));
    expect(result.decision.action).toBe("reject");
    // After release the same id can start clean.
    result = reducePointer(
      result.state,
      sample({ phase: "down", timeMs: 5000, width: 36, height: 36 }),
    );
    expect(result.decision.action).toBe("accept");
  });

  it("touch is rejected while the pen is down and just after hover", () => {
    let state = reducePointer(
      initialPalmState(),
      sample({ kind: "pen", phase: "hover", timeMs: 1000 }),
    ).state;
    let result = reducePointer(state, sample({ pointerId: 2, timeMs: 1100 }));
    expect(result.decision).toMatchObject({
      action: "reject", reason: "pen-hover-proximity",
    });
    // Long after the pen left, touch is welcome again.
    result = reducePointer(result.state, sample({ pointerId: 3, timeMs: 3000 }));
    expect(result.decision.action).toBe("accept");
    state = reducePointer(
      initialPalmState(),
      sample({ kind: "pen", phase: "down", timeMs: 0 }),
    ).state;
    result = reducePointer(state, sample({ pointerId: 2, timeMs: 10 }));
    expect(result.decision).toMatchObject({
      action: "reject", reason: "pen-active",
    });
  });

  it("pen-down retroactively cancels a resting palm, spares a real scroll", () => {
    // Palm settled 100ms before the pen, barely moved.
    let state = reducePointer(
      initialPalmState(),
      sample({ pointerId: 2, timeMs: 0, width: 40, height: 40 }),
    ).state;
    let result = reducePointer(
      state,
      sample({ pointerId: 1, kind: "pen", phase: "down", timeMs: 100 }),
    );
    expect(result.decision.cancelPointerIds).toEqual([2]);
    const palmMove = reducePointer(
      result.state,
      sample({ pointerId: 2, phase: "move", x: 105, timeMs: 150 }),
    );
    expect(palmMove.decision.action).toBe("reject");

    // A touch scrolling for a second and travelling far is intentional.
    state = reducePointer(initialPalmState(), sample({ pointerId: 2, timeMs: 0 })).state;
    state = reducePointer(
      state,
      sample({ pointerId: 2, phase: "move", y: 260, timeMs: 500 }),
    ).state;
    result = reducePointer(
      state,
      sample({ pointerId: 1, kind: "pen", phase: "down", timeMs: 1000 }),
    );
    expect(result.decision.cancelPointerIds).toEqual([]);
  });

  it("a finger flattening into a palm mid-contact is cancelled", () => {
    let state = reducePointer(
      initialPalmState(),
      sample({ width: 36, height: 36 }),
    ).state;
    const result = reducePointer(
      state,
      sample({ phase: "move", x: 102, timeMs: 60, width: 120, height: 90 }),
    );
    expect(result.decision).toMatchObject({
      action: "cancel", reason: "palm-contact-size",
    });
    expect(result.decision.cancelPointerIds).toEqual([1]);
    state = result.state;
    expect(
      reducePointer(state, sample({ phase: "move", timeMs: 90 })).decision.action,
    ).toBe("reject");
  });

  it("mouse accepts without inking by default; unknown rejects", () => {
    const mouse = reducePointer(initialPalmState(), sample({ kind: "mouse" }));
    expect(mouse.decision).toMatchObject({ action: "accept", mayInk: false });
    const mouseInk = reducePointer(initialPalmState(), sample({ kind: "mouse" }), {
      mouseInk: true,
    });
    expect(mouseInk.decision.mayInk).toBe(true);
    const unknown = reducePointer(initialPalmState(), sample({ kind: "unknown" }));
    expect(unknown.decision).toMatchObject({
      action: "reject", reason: "unknown-pointer",
    });
  });

  it("guards duplicate downs, stray moves, and invalid samples", () => {
    const state = reducePointer(initialPalmState(), sample({})).state;
    expect(reducePointer(state, sample({ timeMs: 10 })).decision.reason).toBe(
      "duplicate-down",
    );
    expect(
      reducePointer(initialPalmState(), sample({ phase: "move" })).decision.reason,
    ).toBe("not-active");
    const invalid = reducePointer(initialPalmState(), sample({ x: NaN }));
    expect(invalid.decision.reason).toBe("invalid-sample");
    expect(invalid.state.active).toEqual({});
  });

  it("fixture: a palm resting through a whole pen stroke never inks", () => {
    // Plan acceptance: palm touches never create strokes.
    const script: PointerSample[] = [
      sample({ pointerId: 9, kind: "pen", phase: "hover", x: 60, y: 200, timeMs: 0 }),
      // Palm lands while the pen hovers.
      sample({ pointerId: 2, x: 300, y: 500, width: 120, height: 90, timeMs: 50 }),
      sample({ pointerId: 9, kind: "pen", phase: "down", x: 60, y: 200, timeMs: 100 }),
      sample({ pointerId: 2, phase: "move", x: 305, y: 505, width: 120, height: 90, timeMs: 150 }),
      // Second palm-ish contact mid-stroke.
      sample({ pointerId: 3, x: 320, y: 520, width: 40, height: 40, timeMs: 180 }),
      sample({ pointerId: 9, kind: "pen", phase: "move", x: 62, y: 240, timeMs: 200 }),
      sample({ pointerId: 9, kind: "pen", phase: "up", x: 62, y: 240, timeMs: 300 }),
      sample({ pointerId: 2, phase: "up", x: 305, y: 505, timeMs: 400 }),
      sample({ pointerId: 3, phase: "up", x: 320, y: 520, timeMs: 420 }),
    ];
    let state: PalmRejectionState = initialPalmState();
    for (const event of script) {
      const result = reducePointer(state, event, { fingerInk: true });
      state = result.state;
      if (event.kind === "touch") {
        expect(result.decision.mayInk).toBe(false);
        expect(result.decision.action).toBe("reject");
      }
    }
  });

  it("does not mutate the input state", () => {
    const before = initialPalmState();
    const result = reducePointer(before, sample({ kind: "pen" }));
    expect(before.active).toEqual({});
    expect(result.state).not.toBe(before);
  });
});

/* ----------------------------- hover preview ----------------------------- */

const TARGET: HoverTarget = {
  sectionId: "s1",
  lineOffset: 1,
  wordIndex: 2,
  word: "harder",
  kind: "rhyme",
};

function hover(
  state: HoverState,
  timeMs: number,
  overrides: Partial<Extract<Parameters<typeof reduceHover>[1], { type: "hover" }>> = {},
): HoverState {
  return reduceHover(state, {
    type: "hover",
    kind: "pen",
    x: 100,
    y: 100,
    timeMs,
    target: TARGET,
    ...overrides,
  });
}

describe("hover preview", () => {
  it("shows only after a stable dwell", () => {
    let state = hover(initialHoverState(), 0);
    expect(state.status).toBe("dwelling");
    expect(hoverPreviewVisible(state)).toBe(false);
    state = hover(state, 200, { x: 104, y: 102 });
    state = reduceHover(state, { type: "tick", timeMs: 349 });
    expect(hoverPreviewVisible(state)).toBe(false);
    state = reduceHover(state, { type: "tick", timeMs: 350 });
    expect(state.status).toBe("showing");
    expect(hoverPreviewVisible(state)).toBe(true);
    expect(state.target).toEqual(TARGET);
  });

  it("drift restarts the dwell; a new target hides the old preview", () => {
    let state = hover(initialHoverState(), 0);
    state = hover(state, 300, { x: 140 }); // drifted 40px
    expect(state.status).toBe("dwelling");
    state = reduceHover(state, { type: "tick", timeMs: 600 });
    expect(hoverPreviewVisible(state)).toBe(false);
    state = reduceHover(state, { type: "tick", timeMs: 650 });
    expect(hoverPreviewVisible(state)).toBe(true);
    // Moving within the same target keeps it up (no flicker).
    state = hover(state, 700, { x: 200 });
    expect(hoverPreviewVisible(state)).toBe(true);
    // A different word starts over.
    state = hover(state, 750, {
      x: 220,
      target: { ...TARGET, wordIndex: 3, word: "martyr" },
    });
    expect(state.status).toBe("dwelling");
    expect(hoverPreviewVisible(state)).toBe(false);
  });

  it("dismisses on leave, pen-down, touch, and scroll", () => {
    const showing = reduceHover(hover(initialHoverState(), 0), {
      type: "tick",
      timeMs: 400,
    });
    expect(hoverPreviewVisible(showing)).toBe(true);
    for (const type of ["leave", "pen-down", "touch-down", "scroll", "target-gone"] as const) {
      const dismissed = reduceHover(showing, { type, timeMs: 450 });
      expect(dismissed.status).toBe("idle");
      expect(hoverPreviewVisible(dismissed)).toBe(false);
    }
  });

  it("only pen hover previews; eraser/touch/null target stay idle", () => {
    expect(hover(initialHoverState(), 0, { kind: "eraser" }).status).toBe("idle");
    expect(hover(initialHoverState(), 0, { kind: "touch" }).status).toBe("idle");
    expect(hover(initialHoverState(), 0, { target: null }).status).toBe("idle");
    expect(hover(initialHoverState(), 0, { kind: "mouse" }).status).toBe("idle");
    const mouse = reduceHover(
      initialHoverState(),
      { type: "hover", kind: "mouse", x: 1, y: 1, timeMs: 0, target: TARGET },
      { allowMouseHover: true },
    );
    expect(mouse.status).toBe("dwelling");
  });

  it("expires on tick after silence (pen vanished without leave)", () => {
    const showing = reduceHover(hover(initialHoverState(), 0), {
      type: "tick",
      timeMs: 400,
    });
    const expired = reduceHover(showing, { type: "tick", timeMs: 5000 });
    expect(expired.status).toBe("idle");
  });

  it("wordlab previews share the same machine", () => {
    let state = hover(initialHoverState(), 0, {
      target: { ...TARGET, kind: "wordlab" },
    });
    state = reduceHover(state, { type: "tick", timeMs: 400 });
    expect(state.target?.kind).toBe("wordlab");
    expect(hoverPreviewVisible(state)).toBe(true);
  });
});
