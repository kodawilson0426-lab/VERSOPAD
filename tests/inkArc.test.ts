// Tension & Motif Ink Arc geometry (plan §2.1): the ruled strip
// draws the writer's tags only — gaps break the line, values clamp
// to the 0–10 scale, motif returns stamp under the axis.
import { describe, expect, it } from "vitest";
import {
  INK_ARC_MAX_STAMP_ROWS,
  INK_ARC_MIN_WIDTH,
  layoutInkArc,
} from "../src/components/toolsHub/inkArc";
import type { InkArcPart } from "../src/components/toolsHub/inkArc";

const parts = (tensions: readonly (number | null)[]): InkArcPart[] =>
  tensions.map((tension, index) => ({
    id: `Part ${index + 1}`,
    label: String(index + 1),
    tension,
  }));

describe("layoutInkArc segments", () => {
  it("breaks the line at untagged parts, never interpolating", () => {
    const layout = layoutInkArc(parts([2, 6, null, 9, null, null, 4]));
    expect(layout.segments.map((s) => s.points.map((p) => p.index)))
      .toEqual([[0, 1], [3], [6]]);
    // No segment spans a gap: neighbours in a run are adjacent parts.
    for (const segment of layout.segments) {
      for (let i = 1; i < segment.points.length; i++) {
        expect(segment.points[i].index - segment.points[i - 1].index).toBe(1);
      }
    }
    expect(layout.taggedCount).toBe(4);
    expect(layout.points[2].y).toBeNull();
    expect(layout.points[2].tension).toBeNull();
  });

  it("keeps one unbroken run when every part is tagged", () => {
    const layout = layoutInkArc(parts([0, 5, 10]));
    expect(layout.segments).toHaveLength(1);
    expect(layout.segments[0].points).toHaveLength(3);
    expect(layout.segments[0].length).toBeGreaterThan(0);
    expect(layout.segments[0].polyline.split(" ")).toHaveLength(3);
  });

  it("clamps tags onto the 0–10 scale", () => {
    const layout = layoutInkArc(parts([-3, 14, 5]));
    expect(layout.points.map((p) => p.tension)).toEqual([0, 10, 5]);
    expect(layout.points[0].y).toBe(layout.plotBottom);
    expect(layout.points[1].y).toBe(layout.plotTop);
    expect(layout.points[2].y)
      .toBe((layout.plotTop + layout.plotBottom) / 2);
  });

  it("reads non-finite tags as untagged gaps", () => {
    const layout = layoutInkArc(parts([3, Number.NaN, Number.POSITIVE_INFINITY, 7]));
    expect(layout.segments.map((s) => s.points.map((p) => p.index)))
      .toEqual([[0], [3]]);
    expect(layout.taggedCount).toBe(2);
  });
});

describe("layoutInkArc part counts", () => {
  it("handles zero parts: ruled strip, no ink", () => {
    const layout = layoutInkArc([]);
    expect(layout.points).toEqual([]);
    expect(layout.segments).toEqual([]);
    expect(layout.stamps).toEqual([]);
    expect(layout.width).toBe(INK_ARC_MIN_WIDTH);
    expect(layout.taggedCount).toBe(0);
    expect(layout.rules.map((r) => r.tension)).toEqual([10, 8, 6, 4, 2, 0]);
  });

  it("centres a single part as a lone point, no line", () => {
    const layout = layoutInkArc(parts([8]));
    expect(layout.points).toHaveLength(1);
    expect(layout.segments).toHaveLength(1);
    expect(layout.segments[0].points).toHaveLength(1);
    expect(layout.segments[0].length).toBe(0);
    const [point] = layout.points;
    expect(point.x).toBeGreaterThan(0);
    expect(point.x).toBeLessThan(layout.width);
    expect(point.y).toBeLessThan(layout.plotBottom);
  });

  it("lays out many parts in order inside the strip", () => {
    const layout = layoutInkArc(
      parts(Array.from({ length: 40 }, (_, i) => i % 11)),
    );
    expect(layout.points).toHaveLength(40);
    expect(layout.width).toBeGreaterThan(INK_ARC_MIN_WIDTH);
    for (let i = 1; i < layout.points.length; i++) {
      expect(layout.points[i].x).toBeGreaterThan(layout.points[i - 1].x);
    }
    expect(layout.points[39].x).toBeLessThan(layout.width);
    expect(layout.points.map((p) => p.label)[39]).toBe("40");
  });
});

describe("layoutInkArc motif stamps", () => {
  it("stamps returns under the axis, one row per motif", () => {
    const layout = layoutInkArc(parts([1, null, 3, null, 5]), [
      { partIndex: 2, motifName: "brass key", absentParts: 2 },
      { partIndex: 4, motifName: "river", absentParts: 3 },
      { partIndex: 4, motifName: "brass key", absentParts: 2 },
    ]);
    expect(layout.stamps).toHaveLength(3);
    expect(layout.stampRows).toBe(2);
    // Same motif, same row; different motif, its own row.
    expect(layout.stamps[0].row).toBe(layout.stamps[2].row);
    expect(layout.stamps[1].row).not.toBe(layout.stamps[0].row);
    // Stamps sit under the axis, aligned with their part's slot.
    for (const stamp of layout.stamps) {
      expect(stamp.y).toBeGreaterThan(layout.axisY);
      expect(stamp.x).toBe(layout.points[stamp.partIndex].x);
    }
    expect(layout.height).toBeGreaterThan(layout.stamps[1].y);
  });

  it("counts returns past the shown parts instead of drawing them", () => {
    const layout = layoutInkArc(parts([1, 2]), [
      { partIndex: 5, motifName: "brass key", absentParts: 2 },
      { partIndex: -1, motifName: "river", absentParts: 2 },
      { partIndex: 1, motifName: "river", absentParts: 2 },
    ]);
    expect(layout.stamps).toHaveLength(1);
    expect(layout.omittedStampCount).toBe(2);
  });

  it("caps stamp rows, extra motifs sharing the last row", () => {
    const stamps = Array.from({ length: 7 }, (_, i) => ({
      partIndex: i,
      motifName: `motif ${i}`,
      absentParts: 2,
    }));
    const layout = layoutInkArc(parts([1, 1, 1, 1, 1, 1, 1]), stamps);
    expect(layout.stampRows).toBe(INK_ARC_MAX_STAMP_ROWS);
    expect(Math.max(...layout.stamps.map((s) => s.row)))
      .toBe(INK_ARC_MAX_STAMP_ROWS - 1);
  });

  it("adds no stamp band when no motif returns", () => {
    const withStamps = layoutInkArc(parts([1, 2]), [
      { partIndex: 1, motifName: "river", absentParts: 2 },
    ]);
    const without = layoutInkArc(parts([1, 2]));
    expect(without.stampRows).toBe(0);
    expect(withStamps.height).toBeGreaterThan(without.height);
  });
});
