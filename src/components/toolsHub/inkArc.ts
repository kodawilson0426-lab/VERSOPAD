/* Tension & Motif Ink Arc — pure geometry (plan §2.1).
 *
 * Lays out the ruled strip at the head of the tension section: one
 * slot per part in document order, a hand-inked polyline through the
 * writer-tagged parts only. An untagged part breaks the line — the
 * gap is the honest picture, never interpolated over — and a motif
 * return lands as a stamp under the axis in its motif's row.
 *
 * No DOM, no colours, no grading: the component in
 * tabs/tension.tsx paints these coordinates (paper-white ink, amber
 * reserved for the selected point) and the text rows below the strip
 * remain the TalkBack twin of everything drawn here. */

/** Draw-in budget for the ink line; reduced motion renders instantly. */
export const INK_ARC_DRAW_MS = 200;

export const INK_ARC_MIN_WIDTH = 320;
/** One part's horizontal slot once the strip outgrows the sheet. */
export const INK_ARC_SLOT = 22;
export const INK_ARC_PAD_LEFT = 30; // room for the 10 / 5 / 0 labels
export const INK_ARC_PAD_RIGHT = 12;
const PAD_LEFT = INK_ARC_PAD_LEFT;
const PAD_RIGHT = INK_ARC_PAD_RIGHT;
const PAD_TOP = 10;
const PLOT_HEIGHT = 84;
const LABEL_BAND = 18; // part numbers under the axis
const STAMP_ROW = 20;
const PAD_BOTTOM = 6;
/** Stamp rows drawn before further motifs share the last row. */
export const INK_ARC_MAX_STAMP_ROWS = 4;

export interface InkArcPart {
  id: string;
  /** Short mono label under the tick (part number). */
  label: string;
  /** Writer tag 0–10, or null when untagged. Out-of-range clamps;
   *  non-finite reads as untagged rather than inventing a value. */
  tension: number | null;
}

export interface InkArcStampInput {
  /** Index of the part the motif returns in (document order). */
  partIndex: number;
  motifName: string;
  /** Whole parts the motif was away before this return. */
  absentParts: number;
}

export interface InkArcPoint {
  id: string;
  label: string;
  index: number;
  x: number;
  /** Null when untagged: a tick on the axis, no ink point. */
  y: number | null;
  /** Clamped tag actually drawn, or null when untagged. */
  tension: number | null;
}

export interface InkArcSegment {
  points: InkArcPoint[];
  /** SVG polyline `points` attribute value. */
  polyline: string;
  /** Path length, for the draw-in dash animation. */
  length: number;
}

export interface InkArcStamp {
  partIndex: number;
  motifName: string;
  absentParts: number;
  /** Row under the axis, one per motif (first-seen order). */
  row: number;
  x: number;
  y: number;
}

export interface InkArcLayout {
  width: number;
  height: number;
  plotTop: number;
  plotBottom: number;
  /** The axis line (tension 0) y. */
  axisY: number;
  slotWidth: number;
  points: InkArcPoint[];
  /** One segment per run of neighbouring tagged parts. */
  segments: InkArcSegment[];
  stamps: InkArcStamp[];
  /** Returns past the last shown part: counted, not drawn. */
  omittedStampCount: number;
  stampRows: number;
  taggedCount: number;
  /** Ruled lines across the plot, top (10) to axis (0). */
  rules: { tension: number; y: number }[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

const clampTension = (raw: number | null): number | null =>
  raw === null || !Number.isFinite(raw)
    ? null
    : Math.min(10, Math.max(0, raw));

export function layoutInkArc(
  parts: readonly InkArcPart[],
  stamps: readonly InkArcStampInput[] = [],
): InkArcLayout {
  const count = parts.length;
  const plotTop = PAD_TOP;
  const plotBottom = PAD_TOP + PLOT_HEIGHT;
  const slotWidth = count === 0
    ? INK_ARC_SLOT
    : Math.max(
      INK_ARC_SLOT,
      (INK_ARC_MIN_WIDTH - PAD_LEFT - PAD_RIGHT) / count,
    );
  const width = Math.max(
    INK_ARC_MIN_WIDTH,
    PAD_LEFT + PAD_RIGHT + slotWidth * count,
  );
  const xFor = (index: number): number =>
    round2(PAD_LEFT + slotWidth * (index + 0.5));
  const yFor = (tension: number): number =>
    round2(plotBottom - (tension / 10) * PLOT_HEIGHT);

  const points: InkArcPoint[] = parts.map((part, index) => {
    const tension = clampTension(part.tension);
    return {
      id: part.id,
      label: part.label,
      index,
      x: xFor(index),
      y: tension === null ? null : yFor(tension),
      tension,
    };
  });

  // Runs of neighbouring tagged parts; an untagged part ends the run
  // so no segment ever spans a gap.
  const segments: InkArcSegment[] = [];
  let run: InkArcPoint[] = [];
  const flush = () => {
    if (run.length === 0) return;
    let length = 0;
    for (let i = 1; i < run.length; i++) {
      length += Math.hypot(run[i].x - run[i - 1].x, (run[i].y ?? 0) - (run[i - 1].y ?? 0));
    }
    segments.push({
      points: run,
      polyline: run.map((p) => `${p.x},${p.y}`).join(" "),
      length: round2(length),
    });
    run = [];
  };
  for (const point of points) {
    if (point.y === null) flush();
    else run.push(point);
  }
  flush();

  // One stamp row per motif, in first-return order; returns beyond
  // the shown parts are counted for the caption, never squeezed in.
  const rowByMotif = new Map<string, number>();
  const placed: InkArcStamp[] = [];
  let omittedStampCount = 0;
  for (const stamp of stamps) {
    if (
      !Number.isInteger(stamp.partIndex)
      || stamp.partIndex < 0
      || stamp.partIndex >= count
    ) {
      omittedStampCount += 1;
      continue;
    }
    let row = rowByMotif.get(stamp.motifName);
    if (row === undefined) {
      row = Math.min(rowByMotif.size, INK_ARC_MAX_STAMP_ROWS - 1);
      rowByMotif.set(stamp.motifName, row);
    }
    placed.push({
      partIndex: stamp.partIndex,
      motifName: stamp.motifName,
      absentParts: stamp.absentParts,
      row,
      x: xFor(stamp.partIndex),
      y: round2(plotBottom + LABEL_BAND + STAMP_ROW * (row + 0.5)),
    });
  }
  const stampRows = placed.length === 0
    ? 0
    : Math.max(...placed.map((stamp) => stamp.row)) + 1;
  const height = plotBottom + LABEL_BAND + STAMP_ROW * stampRows + PAD_BOTTOM;

  return {
    width: round2(width),
    height,
    plotTop,
    plotBottom,
    axisY: plotBottom,
    slotWidth: round2(slotWidth),
    points,
    segments,
    stamps: placed,
    omittedStampCount,
    stampRows,
    taggedCount: points.filter((point) => point.tension !== null).length,
    rules: [10, 8, 6, 4, 2, 0].map((tension) => ({
      tension,
      y: yFor(tension),
    })),
  };
}
