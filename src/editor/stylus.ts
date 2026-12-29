/*
 * VersoPad S Pen / stylus model (wave 8, lane 5) — pure, DOM-free.
 *
 * Margin ink: handwritten annotation anchored to a line inside a
 * section, stored as strokes in a layer that lives BESIDE the
 * document. Ink never alters text: nothing here reads or writes
 * bodyJson, and resolving an anchor only decides where ink is drawn.
 * Anchors carry a fingerprint of the anchored line (plus its
 * neighbours) so ink follows its line when lines are inserted above
 * it, stays put when the line is edited in place, and is kept —
 * flagged orphaned, never silently deleted — when its line or
 * section disappears.
 *
 * Coordinates are layout-independent so ink survives font-size,
 * zoom, rotation, and reflow:
 *   x: fraction of page width (0 = left edge of the text column;
 *      negative values are the left margin, >1 the right margin)
 *   y: line-heights below the anchor line's top (0 = anchor line
 *      top, 1 = next line top; strokes may span several lines)
 * Rendering converts with the live page width / line height. Where a
 * distance mixes both axes (eraser hit-test, simplification) callers
 * pass `aspect` = pageWidthPx / lineHeightPx so x can be scaled into
 * line-height units; the default matches a phone lyric sheet.
 *
 * Palm rejection is a pure reducer over pointer samples: pen and
 * eraser always win, a resting palm never creates a stroke, and a
 * rejected contact stays rejected for its whole lifetime. Touch may
 * still scroll/select when no pen is near, but it inks only when the
 * caller explicitly enables finger ink (default off, like
 * handwriting recognition — ink is stored as strokes so recognition
 * can happen later or never).
 *
 * Hover preview is a pure state machine: an S Pen hovering (no
 * contact) over a word dwells, then previews rhyme / Word Lab for
 * that word. Pen-down, pen-leave, touch, and scroll all dismiss it.
 *
 * Everything is defensive: stored ink is untrusted (backup/restore),
 * so parsing never throws, caps sizes, clamps numbers, and preserves
 * every stroke it can place. All operations are immutable — inputs
 * are never mutated, unchanged results return the same reference.
 */

import type { SectionInfo } from "../contract";

/* ------------------------------ constants ------------------------------ */

export const INK_LAYER_VERSION = 1 as const;
export const MAX_INK_STROKES = 2000;
export const MAX_POINTS_PER_STROKE = 2048;
export const MAX_ANCHOR_TEXT_LENGTH = 160;
export const MAX_INK_HISTORY = 50;

/** Default pageWidthPx / lineHeightPx for mixed-axis distances. */
export const DEFAULT_INK_ASPECT = 12;

/**
 * Handwriting recognition is opt-in only (plan M14): strokes are the
 * stored truth, recognition may be layered on later or never.
 */
export const INK_RECOGNITION_DEFAULT = "off" as const;
export type InkRecognitionMode = "off" | "opt-in";

/** Named ink colours — tokens, not raw hex, so themes own the palette. */
export const INK_COLOR_TOKENS = [
  "amber",
  "ink",
  "red",
  "blue",
  "green",
  "violet",
] as const;
export type InkColorToken = (typeof INK_COLOR_TOKENS)[number];

/** Tools that leave stored ink. The eraser is an action, not ink. */
export type InkTool = "pen" | "highlighter";

/* -------------------------------- anchors ------------------------------ */

export interface InkAnchor {
  sectionId: string;
  /** 0-based line offset within the section (bodyText lines). */
  lineOffset: number;
  /** Normalized fingerprint of the anchored line ("" for a blank line). */
  lineText: string;
  /** Fingerprints of neighbouring lines, for duplicate-line disambiguation. */
  prevLineText?: string;
  nextLineText?: string;
}

/** Trim, collapse whitespace, cap length — the fingerprint normal form. */
export function normalizeAnchorText(text: string): string {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim().slice(0, MAX_ANCHOR_TEXT_LENGTH);
}

/**
 * Build an anchor for `lineOffset` within a section, fingerprinting
 * the line and its neighbours from `sectionLines` (the section's
 * bodyText lines). Returns null for an unusable section/offset.
 */
export function makeInkAnchor(
  sectionId: string,
  lineOffset: number,
  sectionLines: readonly string[],
): InkAnchor | null {
  if (typeof sectionId !== "string" || sectionId.trim().length === 0) {
    return null;
  }
  if (!Number.isInteger(lineOffset) || lineOffset < 0) return null;
  if (lineOffset >= sectionLines.length) return null;
  const anchor: InkAnchor = {
    sectionId,
    lineOffset,
    lineText: normalizeAnchorText(sectionLines[lineOffset] ?? ""),
  };
  if (lineOffset > 0) {
    anchor.prevLineText = normalizeAnchorText(
      sectionLines[lineOffset - 1] ?? "",
    );
  }
  if (lineOffset + 1 < sectionLines.length) {
    anchor.nextLineText = normalizeAnchorText(
      sectionLines[lineOffset + 1] ?? "",
    );
  }
  return anchor;
}

export type AnchorStatus =
  | "anchored" // fingerprint still at the stored offset
  | "moved" // line found at a new offset (insert/delete above)
  | "edited" // line changed in place; ink stays on that line
  | "orphaned" // line gone; ink kept at the nearest surviving line
  | "section-missing"; // section gone; ink kept, nowhere to draw yet

export interface ResolvedAnchor {
  status: AnchorStatus;
  sectionId: string;
  /** Resolved offset within the section (stored offset if missing). */
  lineOffset: number;
  /** bodyText line index to draw beside, or null if section missing. */
  globalLine: number | null;
  /**
   * Anchor to persist: refreshed fingerprints for moved/edited, the
   * original for orphaned/section-missing (so restoring the text
   * re-anchors the ink instead of baking in the fallback position).
   */
  anchor: InkAnchor;
}

function fingerprintAt(lines: readonly string[], offset: number): string {
  return offset >= 0 && offset < lines.length
    ? normalizeAnchorText(lines[offset] ?? "")
    : "";
}

function refreshedAnchor(
  anchor: InkAnchor,
  lines: readonly string[],
  lineOffset: number,
): InkAnchor {
  return makeInkAnchor(anchor.sectionId, lineOffset, lines) ?? anchor;
}

/**
 * Resolve where an anchor draws against the current document.
 * `sections`/`bodyText` are the editor's own indexing (getSections +
 * bodyText), so resolved lines agree with the rendered sheet.
 *
 * Rules, in order:
 * 1. Fingerprint matches at the stored offset -> anchored.
 * 2. The fingerprinted line is findable elsewhere in the section ->
 *    moved. A unique match moves unconditionally; among duplicates
 *    (repeated hook lines) neighbour context must pick a clear
 *    winner, otherwise the ink does not guess.
 * 3. Stored offset still exists -> edited (the writer rewrote the
 *    line; the margin note is still about that line).
 * 4. Otherwise orphaned at the section's last line — kept, flagged.
 * A blank-line anchor has no fingerprint to follow, so only rules
 * 1/3/4 apply (position only).
 */
export function resolveInkAnchor(
  anchor: InkAnchor,
  sections: readonly SectionInfo[],
  bodyText: string | readonly string[],
): ResolvedAnchor {
  const section = sections.find((s) => s.id === anchor.sectionId);
  if (!section) {
    return {
      status: "section-missing",
      sectionId: anchor.sectionId,
      lineOffset: anchor.lineOffset,
      globalLine: null,
      anchor,
    };
  }
  const allLines =
    typeof bodyText === "string" ? bodyText.split("\n") : bodyText;
  const lines = allLines.slice(
    section.startLine,
    section.startLine + section.lineCount,
  );
  const offset = anchor.lineOffset;
  const inRange = offset >= 0 && offset < lines.length;
  const done = (
    status: AnchorStatus,
    lineOffset: number,
    persist: InkAnchor,
  ): ResolvedAnchor => ({
    status,
    sectionId: anchor.sectionId,
    lineOffset,
    globalLine: section.startLine + lineOffset,
    anchor: persist,
  });

  if (inRange && fingerprintAt(lines, offset) === anchor.lineText) {
    return done("anchored", offset, anchor);
  }

  if (anchor.lineText.length > 0) {
    const candidates: { offset: number; score: number }[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (i === offset) continue;
      if (fingerprintAt(lines, i) !== anchor.lineText) continue;
      let score = 0;
      if (
        anchor.prevLineText !== undefined &&
        fingerprintAt(lines, i - 1) === anchor.prevLineText
      ) {
        score += 2;
      }
      if (
        anchor.nextLineText !== undefined &&
        fingerprintAt(lines, i + 1) === anchor.nextLineText
      ) {
        score += 2;
      }
      candidates.push({ offset: i, score });
    }
    if (candidates.length > 0) {
      candidates.sort(
        (a, b) =>
          b.score - a.score ||
          Math.abs(a.offset - offset) - Math.abs(b.offset - offset) ||
          a.offset - b.offset,
      );
      const best = candidates[0] as { offset: number; score: number };
      const runnerUp = candidates[1];
      const clearWinner =
        candidates.length === 1 ||
        best.score > (runnerUp?.score ?? 0) ||
        !inRange;
      if (clearWinner) {
        return done(
          "moved",
          best.offset,
          refreshedAnchor(anchor, lines, best.offset),
        );
      }
      // Ambiguous duplicates and the stored line still exists: the
      // line was most likely edited in place — fall through to edited.
    }
  }

  if (inRange) {
    return done("edited", offset, refreshedAnchor(anchor, lines, offset));
  }
  const clamped = Math.max(0, lines.length - 1);
  return done("orphaned", clamped, anchor);
}

/* ------------------------------- strokes ------------------------------- */

export interface InkPoint {
  /** Fraction of page width; negative = left margin, >1 = right. */
  x: number;
  /** Line-heights below the anchor line's top. */
  y: number;
  /** 0..1; 0.5 when the device reports none. */
  pressure: number;
  /** Degrees from perpendicular, when reported. */
  tiltX?: number;
  tiltY?: number;
  /** Milliseconds since stroke start, non-decreasing within a stroke. */
  t: number;
}

export interface InkStroke {
  id: string;
  anchor: InkAnchor;
  tool: InkTool;
  color: InkColorToken;
  /** Base width as a fraction of line height (before pressure). */
  baseWidth: number;
  points: InkPoint[];
  createdAt: number;
}

export interface InkLayer {
  version: typeof INK_LAYER_VERSION;
  documentId: string | null;
  strokes: InkStroke[];
}

export function emptyInkLayer(documentId?: string | null): InkLayer {
  return {
    version: INK_LAYER_VERSION,
    documentId:
      typeof documentId === "string" && documentId.length > 0
        ? documentId
        : null,
    strokes: [],
  };
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

/** Sanitize one point; null when it has no usable position. */
export function sanitizeInkPoint(value: unknown): InkPoint | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.x !== "number" ||
    !Number.isFinite(raw.x) ||
    typeof raw.y !== "number" ||
    !Number.isFinite(raw.y)
  ) {
    return null;
  }
  const point: InkPoint = {
    x: clamp(raw.x, -0.5, 1.5),
    y: clamp(raw.y, -8, 128),
    pressure: clamp(finiteOr(raw.pressure, 0.5), 0, 1),
    t: Math.max(0, finiteOr(raw.t, 0)),
  };
  if (typeof raw.tiltX === "number" && Number.isFinite(raw.tiltX)) {
    point.tiltX = clamp(raw.tiltX, -90, 90);
  }
  if (typeof raw.tiltY === "number" && Number.isFinite(raw.tiltY)) {
    point.tiltY = clamp(raw.tiltY, -90, 90);
  }
  return point;
}

function sanitizeAnchor(value: unknown): InkAnchor | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.sectionId !== "string" || raw.sectionId.trim().length === 0) {
    return null;
  }
  if (
    typeof raw.lineOffset !== "number" ||
    !Number.isFinite(raw.lineOffset) ||
    raw.lineOffset < 0
  ) {
    return null;
  }
  const anchor: InkAnchor = {
    sectionId: raw.sectionId,
    lineOffset: Math.trunc(raw.lineOffset),
    lineText: normalizeAnchorText(
      typeof raw.lineText === "string" ? raw.lineText : "",
    ),
  };
  if (typeof raw.prevLineText === "string") {
    anchor.prevLineText = normalizeAnchorText(raw.prevLineText);
  }
  if (typeof raw.nextLineText === "string") {
    anchor.nextLineText = normalizeAnchorText(raw.nextLineText);
  }
  return anchor;
}

/**
 * Sanitize one stroke from untrusted storage. Ink is preserved
 * wherever it can be placed: unknown colour/tool fall back instead
 * of dropping the stroke; only a stroke with no id, no anchor, or no
 * usable points is dropped. Point times are made non-decreasing.
 */
export function sanitizeInkStroke(value: unknown): InkStroke | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== "string" || raw.id.trim().length === 0) return null;
  const anchor = sanitizeAnchor(raw.anchor);
  if (!anchor) return null;
  if (!Array.isArray(raw.points)) return null;
  const points: InkPoint[] = [];
  let lastT = 0;
  for (const candidate of raw.points) {
    if (points.length >= MAX_POINTS_PER_STROKE) break;
    const point = sanitizeInkPoint(candidate);
    if (!point) continue;
    point.t = Math.max(point.t, lastT);
    lastT = point.t;
    points.push(point);
  }
  if (points.length === 0) return null;
  return {
    id: raw.id,
    anchor,
    tool: raw.tool === "highlighter" ? "highlighter" : "pen",
    color: (INK_COLOR_TOKENS as readonly string[]).includes(
      raw.color as string,
    )
      ? (raw.color as InkColorToken)
      : "amber",
    baseWidth: clamp(finiteOr(raw.baseWidth, 0.09), 0.02, 0.6),
    points,
    createdAt: Math.max(0, finiteOr(raw.createdAt, 0)),
  };
}

/* ---------------------------- layer operations ---------------------------- */

/**
 * Append a stroke (sanitized first). Idempotent by id — re-adding an
 * existing id, an unusable stroke, or adding past the cap returns
 * the layer unchanged (same reference) rather than dropping old ink.
 */
export function addInkStroke(layer: InkLayer, stroke: InkStroke): InkLayer {
  const clean = sanitizeInkStroke(stroke);
  if (!clean) return layer;
  if (layer.strokes.length >= MAX_INK_STROKES) return layer;
  if (layer.strokes.some((s) => s.id === clean.id)) return layer;
  return { ...layer, strokes: [...layer.strokes, clean] };
}

export function removeInkStroke(layer: InkLayer, strokeId: string): InkLayer {
  if (!layer.strokes.some((s) => s.id === strokeId)) return layer;
  return {
    ...layer,
    strokes: layer.strokes.filter((s) => s.id !== strokeId),
  };
}

export function clearInkForSection(
  layer: InkLayer,
  sectionId: string,
): InkLayer {
  if (!layer.strokes.some((s) => s.anchor.sectionId === sectionId)) {
    return layer;
  }
  return {
    ...layer,
    strokes: layer.strokes.filter((s) => s.anchor.sectionId !== sectionId),
  };
}

export function strokesForSection(
  layer: InkLayer,
  sectionId: string,
): InkStroke[] {
  return layer.strokes.filter((s) => s.anchor.sectionId === sectionId);
}

/** Strokes anchored to one stored line offset (pre-resolution). */
export function strokesForLine(
  layer: InkLayer,
  sectionId: string,
  lineOffset: number,
): InkStroke[] {
  return layer.strokes.filter(
    (s) => s.anchor.sectionId === sectionId && s.anchor.lineOffset === lineOffset,
  );
}

export interface InkBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function inkBounds(stroke: InkStroke): InkBounds | null {
  if (stroke.points.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of stroke.points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Re-resolve every anchor against the current document, persisting
 * moved/edited anchors. Orphaned ink is kept untouched. Returns the
 * original layer reference when nothing moved.
 */
export function reanchorInkLayer(
  layer: InkLayer,
  sections: readonly SectionInfo[],
  bodyText: string | readonly string[],
): { layer: InkLayer; moved: number; orphaned: number } {
  const lines = typeof bodyText === "string" ? bodyText.split("\n") : bodyText;
  let moved = 0;
  let orphaned = 0;
  let changed = false;
  const strokes = layer.strokes.map((stroke) => {
    const resolved = resolveInkAnchor(stroke.anchor, sections, lines);
    if (resolved.status === "moved") moved++;
    if (
      resolved.status === "orphaned" ||
      resolved.status === "section-missing"
    ) {
      orphaned++;
    }
    if (resolved.anchor === stroke.anchor) return stroke;
    changed = true;
    return { ...stroke, anchor: resolved.anchor };
  });
  return { layer: changed ? { ...layer, strokes } : layer, moved, orphaned };
}

/* ------------------------- geometry / eraser ------------------------- */

function scaledDistance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  aspect: number,
): number {
  const dx = (ax - bx) * aspect;
  const dy = ay - by;
  return Math.hypot(dx, dy);
}

function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  aspect: number,
): number {
  // Work in line-height units: x scaled by aspect, y as-is.
  const sx = px * aspect;
  const x1 = ax * aspect;
  const x2 = bx * aspect;
  const dx = x2 - x1;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0
      ? 0
      : clamp(((sx - x1) * dx + (py - ay) * dy) / lengthSq, 0, 1);
  return Math.hypot(sx - (x1 + t * dx), py - (ay + t * dy));
}

/**
 * Distance from a point (in the stroke's own anchor frame) to the
 * stroke polyline, in line-height units. Infinity for empty strokes.
 */
export function distanceToStroke(
  stroke: InkStroke,
  point: { x: number; y: number },
  aspect: number = DEFAULT_INK_ASPECT,
): number {
  const safeAspect =
    Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_INK_ASPECT;
  if (stroke.points.length === 0) return Infinity;
  if (stroke.points.length === 1) {
    const only = stroke.points[0] as InkPoint;
    return scaledDistance(point.x, point.y, only.x, only.y, safeAspect);
  }
  let best = Infinity;
  for (let i = 1; i < stroke.points.length; i++) {
    const a = stroke.points[i - 1] as InkPoint;
    const b = stroke.points[i] as InkPoint;
    best = Math.min(
      best,
      distanceToSegment(point.x, point.y, a.x, a.y, b.x, b.y, safeAspect),
    );
  }
  return best;
}

export interface EraseResult {
  layer: InkLayer;
  erasedIds: string[];
}

/**
 * Eraser-end erase: remove whole strokes (never partial — a margin
 * note is one gesture) whose polyline comes within `radius`
 * line-heights of the eraser point. The point is given in the frame
 * of (`sectionId`, `lineOffset`); strokes anchored to nearby lines of
 * the same section are converted into their own frames, so a stroke
 * spanning lines erases from any line it crosses. Other sections are
 * never touched.
 */
export function eraseInkAt(
  layer: InkLayer,
  sectionId: string,
  lineOffset: number,
  point: { x: number; y: number },
  radius: number,
  aspect: number = DEFAULT_INK_ASPECT,
): EraseResult {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y) ||
    !Number.isFinite(radius) ||
    radius < 0
  ) {
    return { layer, erasedIds: [] };
  }
  const erasedIds: string[] = [];
  const kept: InkStroke[] = [];
  for (const stroke of layer.strokes) {
    if (stroke.anchor.sectionId !== sectionId) {
      kept.push(stroke);
      continue;
    }
    const inStrokeFrame = {
      x: point.x,
      y: point.y + (lineOffset - stroke.anchor.lineOffset),
    };
    if (distanceToStroke(stroke, inStrokeFrame, aspect) <= radius) {
      erasedIds.push(stroke.id);
    } else {
      kept.push(stroke);
    }
  }
  if (erasedIds.length === 0) return { layer, erasedIds };
  return { layer: { ...layer, strokes: kept }, erasedIds };
}

/**
 * Ramer–Douglas–Peucker simplification in line-height units.
 * Endpoints always survive; a dot (1 point) and a line (2) pass
 * through. Keeps stored strokes small without visible shape loss.
 */
export function simplifyInkPoints(
  points: readonly InkPoint[],
  epsilon: number = 0.01,
  aspect: number = DEFAULT_INK_ASPECT,
): InkPoint[] {
  if (points.length <= 2) return [...points];
  const safeAspect =
    Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_INK_ASPECT;
  const safeEpsilon =
    Number.isFinite(epsilon) && epsilon > 0 ? epsilon : 0.01;
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop() as [number, number];
    const a = points[start] as InkPoint;
    const b = points[end] as InkPoint;
    let farthest = -1;
    let farthestDistance = safeEpsilon;
    for (let i = start + 1; i < end; i++) {
      const p = points[i] as InkPoint;
      const d = distanceToSegment(p.x, p.y, a.x, a.y, b.x, b.y, safeAspect);
      if (d > farthestDistance) {
        farthestDistance = d;
        farthest = i;
      }
    }
    if (farthest >= 0) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/**
 * Rendered width (fraction of line height) at a point. Pen width
 * follows a square-root pressure curve so light touches still mark;
 * tilt widens slightly (shading edge); highlighter stays near-fixed.
 */
export function inkWidthAtPoint(stroke: InkStroke, point: InkPoint): number {
  const base = clamp(finiteOr(stroke.baseWidth, 0.09), 0.02, 0.6);
  const pressure = clamp(finiteOr(point.pressure, 0.5), 0, 1);
  if (stroke.tool === "highlighter") {
    return base * (0.9 + 0.2 * pressure);
  }
  const tilt = Math.max(
    Math.abs(finiteOr(point.tiltX, 0)),
    Math.abs(finiteOr(point.tiltY, 0)),
  );
  const tiltFactor = 1 + clamp(tilt, 0, 60) / 60 / 2;
  return base * (0.35 + 0.9 * Math.sqrt(pressure)) * tiltFactor;
}

/* --------------------------- stroke drafting --------------------------- */

export interface StrokeDraft {
  id: string;
  anchor: InkAnchor;
  tool: InkTool;
  color: InkColorToken;
  baseWidth: number;
  startedAtMs: number;
  points: InkPoint[];
}

export interface BeginStrokeInput {
  id: string;
  anchor: InkAnchor;
  tool?: InkTool;
  color?: InkColorToken;
  baseWidth?: number;
  point: { x: number; y: number; pressure?: number; tiltX?: number; tiltY?: number };
  nowMs: number;
}

export function beginStrokeDraft(input: BeginStrokeInput): StrokeDraft | null {
  if (typeof input.id !== "string" || input.id.trim().length === 0) {
    return null;
  }
  const anchor = sanitizeAnchor(input.anchor);
  if (!anchor) return null;
  const first = sanitizeInkPoint({ ...input.point, t: 0 });
  if (!first) return null;
  return {
    id: input.id,
    anchor,
    tool: input.tool === "highlighter" ? "highlighter" : "pen",
    color: (INK_COLOR_TOKENS as readonly string[]).includes(
      input.color as string,
    )
      ? (input.color as InkColorToken)
      : "amber",
    baseWidth: clamp(finiteOr(input.baseWidth, 0.09), 0.02, 0.6),
    startedAtMs: finiteOr(input.nowMs, 0),
    points: [first],
  };
}

/**
 * Append a sampled point. Jitter below `minDistance` line-heights
 * from the last kept point is dropped (the final point is forced in
 * by finishStrokeDraft), non-finite samples are ignored, and the
 * per-stroke cap is honoured. Returns the same draft when nothing
 * was added.
 */
export function appendDraftPoint(
  draft: StrokeDraft,
  point: { x: number; y: number; pressure?: number; tiltX?: number; tiltY?: number },
  nowMs: number,
  minDistance: number = 0.02,
  aspect: number = DEFAULT_INK_ASPECT,
): StrokeDraft {
  if (draft.points.length >= MAX_POINTS_PER_STROKE) return draft;
  const t = Math.max(0, finiteOr(nowMs, draft.startedAtMs) - draft.startedAtMs);
  const candidate = sanitizeInkPoint({ ...point, t });
  if (!candidate) return draft;
  const last = draft.points[draft.points.length - 1] as InkPoint;
  candidate.t = Math.max(candidate.t, last.t);
  const safeAspect =
    Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_INK_ASPECT;
  const threshold =
    Number.isFinite(minDistance) && minDistance >= 0 ? minDistance : 0.02;
  if (
    scaledDistance(candidate.x, candidate.y, last.x, last.y, safeAspect) <
    threshold
  ) {
    return draft;
  }
  return { ...draft, points: [...draft.points, candidate] };
}

/**
 * Finish a draft into a stored stroke. A single-point draft is a dot
 * and is kept (a margin dot is a mark); longer strokes are
 * simplified for storage.
 */
export function finishStrokeDraft(
  draft: StrokeDraft,
  nowMs: number,
): InkStroke | null {
  if (draft.points.length === 0) return null;
  const points = simplifyInkPoints(draft.points);
  return sanitizeInkStroke({
    id: draft.id,
    anchor: draft.anchor,
    tool: draft.tool,
    color: draft.color,
    baseWidth: draft.baseWidth,
    points,
    createdAt: Math.max(0, finiteOr(nowMs, draft.startedAtMs)),
  });
}

/* ------------------------- serialization / history ------------------------- */

export function serializeInkLayer(layer: InkLayer): string {
  return JSON.stringify({
    version: INK_LAYER_VERSION,
    documentId: layer.documentId,
    strokes: layer.strokes,
  });
}

/**
 * Parse a stored/backup layer (JSON string or already-parsed value).
 * Never throws: garbage yields an empty layer, individually broken
 * strokes are dropped, duplicate ids keep the first, caps apply.
 * Ink therefore survives backup/restore exactly as far as it was
 * valid when written.
 */
export function parseInkLayer(input: unknown): InkLayer {
  let value: unknown = input;
  if (typeof input === "string") {
    if (input.trim().length === 0) return emptyInkLayer();
    try {
      value = JSON.parse(input) as unknown;
    } catch {
      return emptyInkLayer();
    }
  }
  if (typeof value !== "object" || value === null) return emptyInkLayer();
  const raw = value as Record<string, unknown>;
  const layer = emptyInkLayer(
    typeof raw.documentId === "string" ? raw.documentId : null,
  );
  if (!Array.isArray(raw.strokes)) return layer;
  const seen = new Set<string>();
  for (const candidate of raw.strokes) {
    if (layer.strokes.length >= MAX_INK_STROKES) break;
    const stroke = sanitizeInkStroke(candidate);
    if (!stroke || seen.has(stroke.id)) continue;
    seen.add(stroke.id);
    layer.strokes.push(stroke);
  }
  return layer;
}

export interface InkHistory {
  past: InkLayer[];
  present: InkLayer;
  future: InkLayer[];
}

export function createInkHistory(layer: InkLayer): InkHistory {
  return { past: [], present: layer, future: [] };
}

/** Commit a new present; committing the same reference is a no-op. */
export function commitInkHistory(
  history: InkHistory,
  next: InkLayer,
): InkHistory {
  if (next === history.present) return history;
  const past = [...history.past, history.present].slice(-MAX_INK_HISTORY);
  return { past, present: next, future: [] };
}

export function undoInkHistory(history: InkHistory): InkHistory {
  const previous = history.past[history.past.length - 1];
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoInkHistory(history: InkHistory): InkHistory {
  const next = history.future[0];
  if (!next) return history;
  return {
    past: [...history.past, history.present].slice(-MAX_INK_HISTORY),
    present: next,
    future: history.future.slice(1),
  };
}

export const canUndoInk = (history: InkHistory): boolean =>
  history.past.length > 0;
export const canRedoInk = (history: InkHistory): boolean =>
  history.future.length > 0;

/* ----------------------------- palm rejection ----------------------------- */

export type PointerKind = "pen" | "eraser" | "touch" | "mouse" | "unknown";
export type PointerPhase =
  | "down"
  | "move"
  | "up"
  | "cancel"
  | "hover"
  | "hover-leave";

export interface PointerSample {
  pointerId: number;
  kind: PointerKind;
  phase: PointerPhase;
  /** CSS pixels in the editor surface. */
  x: number;
  y: number;
  /** Contact size in CSS pixels (PointerEvent width/height). */
  width?: number;
  height?: number;
  pressure?: number;
  buttons?: number;
  timeMs: number;
}

/**
 * Classify a raw PointerEvent-like shape. The eraser end reports as
 * pointerType "pen" with the eraser button bit (buttons & 32, or
 * button === 5 on the down event).
 */
export function classifyPointerKind(raw: {
  pointerType?: string;
  buttons?: number;
  button?: number;
}): PointerKind {
  switch (raw.pointerType) {
    case "pen":
      return (raw.buttons !== undefined && (raw.buttons & 32) !== 0) ||
        raw.button === 5
        ? "eraser"
        : "pen";
    case "touch":
      return "touch";
    case "mouse":
      return "mouse";
    default:
      return "unknown";
  }
}

export interface PalmRejectionOptions {
  /** Let a lone small finger contact ink. Default false. */
  fingerInk?: boolean;
  /** Let the mouse ink (desktop testing). Default false. */
  mouseInk?: boolean;
  /**
   * Contact size (CSS px, larger axis) at/above which a touch is a
   * palm, not a finger. Fingers report ~35-50px, a resting palm far
   * more; 64 keeps real fingers while catching palms. Tunable per
   * device once hardware reports are in.
   */
  palmContactPx?: number;
  /**
   * How long after the pen was last seen (hovering or down) a new
   * touch is assumed to be the writing hand settling, not intent.
   */
  penProximityWindowMs?: number;
  /**
   * A touch that began this recently before pen-down (and has barely
   * moved) is retroactively cancelled as palm; an older touch that
   * has travelled is an intentional scroll/gesture and survives.
   */
  retroactiveCancelWindowMs?: number;
  /** Travel (px) that marks a touch as intentional, not resting. */
  intentionalTravelPx?: number;
}

export const PALM_DEFAULTS = Object.freeze({
  fingerInk: false,
  mouseInk: false,
  palmContactPx: 64,
  penProximityWindowMs: 400,
  retroactiveCancelWindowMs: 350,
  intentionalTravelPx: 24,
});

type ResolvedPalmOptions = Required<PalmRejectionOptions>;

function resolvePalmOptions(
  options?: PalmRejectionOptions,
): ResolvedPalmOptions {
  const positive = (value: number | undefined, fallback: number): number =>
    value !== undefined && Number.isFinite(value) && value >= 0
      ? value
      : fallback;
  return {
    fingerInk: options?.fingerInk ?? PALM_DEFAULTS.fingerInk,
    mouseInk: options?.mouseInk ?? PALM_DEFAULTS.mouseInk,
    palmContactPx: positive(options?.palmContactPx, PALM_DEFAULTS.palmContactPx),
    penProximityWindowMs: positive(
      options?.penProximityWindowMs,
      PALM_DEFAULTS.penProximityWindowMs,
    ),
    retroactiveCancelWindowMs: positive(
      options?.retroactiveCancelWindowMs,
      PALM_DEFAULTS.retroactiveCancelWindowMs,
    ),
    intentionalTravelPx: positive(
      options?.intentionalTravelPx,
      PALM_DEFAULTS.intentionalTravelPx,
    ),
  };
}

/** True when a touch contact is palm-sized (either axis, or area). */
export function isPalmContact(
  sample: Pick<PointerSample, "width" | "height">,
  options?: PalmRejectionOptions,
): boolean {
  const threshold = resolvePalmOptions(options).palmContactPx;
  const width = finiteOr(sample.width, 0);
  const height = finiteOr(sample.height, 0);
  return (
    Math.max(width, height) >= threshold || width * height >= threshold * threshold
  );
}

export interface ActivePointer {
  kind: PointerKind;
  startedMs: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Farthest travel from the down point, px. */
  maxTravelPx: number;
  /** Sticky: once rejected, rejected until up/cancel. */
  rejected: boolean;
}

export interface PalmRejectionState {
  active: Readonly<Record<number, ActivePointer>>;
  penDownId: number | null;
  eraserDownId: number | null;
  /** Last time a pen/eraser hovered or touched; null if never. */
  lastPenSeenMs: number | null;
}

export function initialPalmState(): PalmRejectionState {
  return { active: {}, penDownId: null, eraserDownId: null, lastPenSeenMs: null };
}

export type PalmReason =
  | "pen"
  | "eraser"
  | "pen-hover"
  | "mouse"
  | "finger-ink"
  | "touch-scroll"
  | "palm-contact-size"
  | "pen-active"
  | "pen-hover-proximity"
  | "sticky-rejected"
  | "duplicate-down"
  | "not-active"
  | "unknown-pointer"
  | "invalid-sample"
  | "released";

export interface PointerDecision {
  action: "accept" | "reject" | "cancel";
  reason: PalmReason;
  /** This contact may create/erase ink right now. */
  mayInk: boolean;
  /** Ink tool when mayInk, "eraser" for the eraser end, else null. */
  tool: InkTool | "eraser" | null;
  /**
   * Previously-accepted pointerIds the caller must cancel now
   * (palm contacts unmasked by pen-down). They stay sticky-rejected
   * in state until their up/cancel arrives.
   */
  cancelPointerIds: number[];
}

export interface PointerReduction {
  state: PalmRejectionState;
  decision: PointerDecision;
}

const decide = (
  action: PointerDecision["action"],
  reason: PalmReason,
  mayInk = false,
  tool: PointerDecision["tool"] = null,
  cancelPointerIds: number[] = [],
): PointerDecision => ({ action, reason, mayInk, tool, cancelPointerIds });

function isValidSample(sample: PointerSample): boolean {
  return (
    Number.isFinite(sample.pointerId) &&
    Number.isFinite(sample.x) &&
    Number.isFinite(sample.y) &&
    Number.isFinite(sample.timeMs)
  );
}

/**
 * The palm-rejection reducer. Feed every pointer sample in order;
 * honour the decision (accept = handle it, reject = ignore it,
 * cancel = abort the gesture/stroke for cancelPointerIds).
 *
 * Rules:
 * - Pen/eraser down/move/hover always accept and may ink (hover may
 *   not — no contact, no ink). Pen-down retroactively cancels palm
 *   touches (recent, barely-moved, or palm-sized) but spares an
 *   older, travelled touch that is clearly scrolling on purpose.
 * - Touch down is rejected while pen/eraser is down, within the
 *   proximity window after the pen was last seen hovering/down
 *   (the writing hand settling), or when palm-sized. Otherwise it
 *   accepts for scroll/select and inks only as a lone finger with
 *   fingerInk enabled.
 * - A touch that flattens into a palm mid-contact is cancelled and
 *   sticky-rejected. Rejection is always sticky until up/cancel, so
 *   a palm lifting slowly never starts scrolling or inking halfway.
 * - Mouse accepts (inks only with mouseInk); unknown kinds reject.
 */
export function reducePointer(
  state: PalmRejectionState,
  sample: PointerSample,
  options?: PalmRejectionOptions,
): PointerReduction {
  const opts = resolvePalmOptions(options);
  if (!isValidSample(sample)) {
    return { state, decision: decide("reject", "invalid-sample") };
  }
  const { pointerId, kind, phase, timeMs } = sample;
  const active = { ...state.active };
  const existing = active[pointerId];
  const penish = kind === "pen" || kind === "eraser";

  if (phase === "hover" || phase === "hover-leave") {
    if (!penish && kind !== "mouse") {
      return { state, decision: decide("reject", "unknown-pointer") };
    }
    return {
      state: penish ? { ...state, lastPenSeenMs: timeMs } : state,
      decision: decide("accept", penish ? "pen-hover" : "mouse"),
    };
  }

  if (phase === "up" || phase === "cancel") {
    if (!existing) {
      return { state, decision: decide("reject", "not-active") };
    }
    delete active[pointerId];
    return {
      state: {
        active,
        penDownId: state.penDownId === pointerId ? null : state.penDownId,
        eraserDownId:
          state.eraserDownId === pointerId ? null : state.eraserDownId,
        lastPenSeenMs: penish ? timeMs : state.lastPenSeenMs,
      },
      decision: existing.rejected
        ? decide("reject", "sticky-rejected")
        : decide("accept", "released"),
    };
  }

  if (phase === "move") {
    if (!existing) {
      return { state, decision: decide("reject", "not-active") };
    }
    const travel = Math.hypot(sample.x - existing.startX, sample.y - existing.startY);
    const updated: ActivePointer = {
      ...existing,
      x: sample.x,
      y: sample.y,
      maxTravelPx: Math.max(existing.maxTravelPx, travel),
    };
    if (existing.rejected) {
      active[pointerId] = updated;
      return {
        state: { ...state, active },
        decision: decide("reject", "sticky-rejected"),
      };
    }
    if (kind === "touch" && isPalmContact(sample, opts)) {
      // Finger flattened into a palm mid-contact: cancel + stick.
      active[pointerId] = { ...updated, rejected: true };
      return {
        state: { ...state, active },
        decision: decide("cancel", "palm-contact-size", false, null, [
          pointerId,
        ]),
      };
    }
    active[pointerId] = updated;
    const mayInk =
      kind === "pen" ||
      kind === "eraser" ||
      (kind === "touch" && opts.fingerInk && !thisTouchIsGesture(active, pointerId)) ||
      (kind === "mouse" && opts.mouseInk);
    return {
      state: {
        ...state,
        active,
        lastPenSeenMs: penish ? timeMs : state.lastPenSeenMs,
      },
      decision: decide(
        "accept",
        kind === "pen"
          ? "pen"
          : kind === "eraser"
            ? "eraser"
            : kind === "mouse"
              ? "mouse"
              : mayInk
                ? "finger-ink"
                : "touch-scroll",
        mayInk,
        kind === "eraser" ? "eraser" : mayInk ? "pen" : null,
      ),
    };
  }

  // phase === "down"
  if (existing) {
    return { state, decision: decide("reject", "duplicate-down") };
  }
  const entry = (rejected: boolean): ActivePointer => ({
    kind,
    startedMs: timeMs,
    startX: sample.x,
    startY: sample.y,
    x: sample.x,
    y: sample.y,
    maxTravelPx: 0,
    rejected,
  });

  if (penish) {
    const cancelPointerIds: number[] = [];
    for (const [idKey, pointer] of Object.entries(active)) {
      if (pointer.kind !== "touch" || pointer.rejected) continue;
      const ageMs = timeMs - pointer.startedMs;
      // Palm-sized contacts never got accepted in the first place;
      // what remains is recency + stillness as the palm signature.
      const palmLike =
        ageMs <= opts.retroactiveCancelWindowMs ||
        pointer.maxTravelPx < opts.intentionalTravelPx;
      if (palmLike) {
        const id = Number(idKey);
        active[id] = { ...pointer, rejected: true };
        cancelPointerIds.push(id);
      }
    }
    active[pointerId] = entry(false);
    return {
      state: {
        active,
        penDownId: kind === "pen" ? pointerId : state.penDownId,
        eraserDownId: kind === "eraser" ? pointerId : state.eraserDownId,
        lastPenSeenMs: timeMs,
      },
      decision: decide(
        "accept",
        kind === "pen" ? "pen" : "eraser",
        true,
        kind === "eraser" ? "eraser" : "pen",
        cancelPointerIds,
      ),
    };
  }

  if (kind === "mouse") {
    active[pointerId] = entry(false);
    return {
      state: { ...state, active },
      decision: decide("accept", "mouse", opts.mouseInk, opts.mouseInk ? "pen" : null),
    };
  }

  if (kind !== "touch") {
    active[pointerId] = entry(true);
    return {
      state: { ...state, active },
      decision: decide("reject", "unknown-pointer"),
    };
  }

  // Touch down: the palm gauntlet.
  const rejectTouch = (reason: PalmReason): PointerReduction => {
    active[pointerId] = entry(true);
    return { state: { ...state, active }, decision: decide("reject", reason) };
  };
  if (isPalmContact(sample, opts)) return rejectTouch("palm-contact-size");
  if (state.penDownId !== null || state.eraserDownId !== null) {
    return rejectTouch("pen-active");
  }
  if (
    state.lastPenSeenMs !== null &&
    timeMs - state.lastPenSeenMs <= opts.penProximityWindowMs
  ) {
    return rejectTouch("pen-hover-proximity");
  }
  active[pointerId] = entry(false);
  const loneTouch = !Object.entries(active).some(
    ([idKey, pointer]) =>
      Number(idKey) !== pointerId &&
      pointer.kind === "touch" &&
      !pointer.rejected,
  );
  const mayInk = opts.fingerInk && loneTouch;
  return {
    state: { ...state, active },
    decision: decide(
      "accept",
      mayInk ? "finger-ink" : "touch-scroll",
      mayInk,
      mayInk ? "pen" : null,
    ),
  };
}

/** A second simultaneous touch makes it a gesture, not finger ink. */
function thisTouchIsGesture(
  active: Record<number, ActivePointer>,
  pointerId: number,
): boolean {
  return Object.entries(active).some(
    ([idKey, pointer]) =>
      Number(idKey) !== pointerId &&
      pointer.kind === "touch" &&
      !pointer.rejected,
  );
}

/* ----------------------------- hover preview ----------------------------- */

export type HoverPreviewKind = "rhyme" | "wordlab";

export interface HoverTarget {
  sectionId: string;
  lineOffset: number;
  /** Word within the line, when the hover resolved to one. */
  wordIndex?: number | null;
  word?: string | null;
  kind: HoverPreviewKind;
}

export type HoverStatus = "idle" | "dwelling" | "showing";

export interface HoverState {
  status: HoverStatus;
  target: HoverTarget | null;
  /** Dwell origin (px) — stability is measured from here. */
  originX: number;
  originY: number;
  x: number;
  y: number;
  sinceMs: number;
  lastSeenMs: number;
}

export function initialHoverState(): HoverState {
  return {
    status: "idle",
    target: null,
    originX: 0,
    originY: 0,
    x: 0,
    y: 0,
    sinceMs: 0,
    lastSeenMs: 0,
  };
}

export type HoverEvent =
  | {
      type: "hover";
      kind: PointerKind;
      x: number;
      y: number;
      timeMs: number;
      target: HoverTarget | null;
    }
  | { type: "tick"; timeMs: number }
  | {
      type: "leave" | "pen-down" | "touch-down" | "scroll" | "target-gone";
      timeMs: number;
    };

export interface HoverOptions {
  /** Stable hover time before the preview appears. */
  dwellMs?: number;
  /** Movement (px) from the dwell origin that restarts the dwell. */
  stableRadiusPx?: number;
  /** Silence after which a showing preview expires on tick. */
  expireMs?: number;
  /** Also preview for mouse hover (desktop). Default false. */
  allowMouseHover?: boolean;
}

export const HOVER_DEFAULTS = Object.freeze({
  dwellMs: 350,
  stableRadiusPx: 14,
  expireMs: 1200,
  allowMouseHover: false,
});

function sameHoverTarget(a: HoverTarget | null, b: HoverTarget | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    a.sectionId === b.sectionId &&
    a.lineOffset === b.lineOffset &&
    (a.wordIndex ?? null) === (b.wordIndex ?? null) &&
    (a.word ?? null) === (b.word ?? null) &&
    a.kind === b.kind
  );
}

/**
 * Hover-preview reducer. Only pen hover dwells (eraser hover is for
 * erasing, touch has no hover); the preview shows after `dwellMs`
 * within `stableRadiusPx` of the dwell origin on one target, stays
 * while hovering that target (movement re-anchors the origin rather
 * than flickering), and dismisses immediately on leave / pen-down /
 * touch-down / scroll / target-gone, or on tick after `expireMs` of
 * silence (pen vanished without a leave event).
 */
export function reduceHover(
  state: HoverState,
  event: HoverEvent,
  options?: HoverOptions,
): HoverState {
  const positive = (value: number | undefined, fallback: number): number =>
    value !== undefined && Number.isFinite(value) && value >= 0
      ? value
      : fallback;
  const dwellMs = positive(options?.dwellMs, HOVER_DEFAULTS.dwellMs);
  const stableRadiusPx = positive(
    options?.stableRadiusPx,
    HOVER_DEFAULTS.stableRadiusPx,
  );
  const expireMs = positive(options?.expireMs, HOVER_DEFAULTS.expireMs);
  const allowMouseHover = options?.allowMouseHover ?? HOVER_DEFAULTS.allowMouseHover;

  if (event.type !== "hover" && event.type !== "tick") {
    return state.status === "idle" ? state : initialHoverState();
  }
  if (!Number.isFinite(event.timeMs)) return state;

  if (event.type === "tick") {
    if (state.status === "idle") return state;
    if (event.timeMs - state.lastSeenMs > expireMs) {
      return initialHoverState();
    }
    if (
      state.status === "dwelling" &&
      event.timeMs - state.sinceMs >= dwellMs
    ) {
      return { ...state, status: "showing" };
    }
    return state;
  }

  // hover
  if (!Number.isFinite(event.x) || !Number.isFinite(event.y)) return state;
  const eligible =
    event.kind === "pen" || (allowMouseHover && event.kind === "mouse");
  if (!eligible || event.target === null) {
    return state.status === "idle" ? state : initialHoverState();
  }
  const target = event.target;
  if (state.status === "idle" || !sameHoverTarget(state.target, target)) {
    return {
      status: "dwelling",
      target,
      originX: event.x,
      originY: event.y,
      x: event.x,
      y: event.y,
      sinceMs: event.timeMs,
      lastSeenMs: event.timeMs,
    };
  }
  const drift = Math.hypot(event.x - state.originX, event.y - state.originY);
  if (drift > stableRadiusPx) {
    // Moved within the same target: re-anchor. A showing preview
    // stays up (no flicker); a dwelling one restarts its dwell.
    return {
      ...state,
      originX: event.x,
      originY: event.y,
      x: event.x,
      y: event.y,
      sinceMs: state.status === "showing" ? state.sinceMs : event.timeMs,
      lastSeenMs: event.timeMs,
    };
  }
  const showing =
    state.status === "showing" || event.timeMs - state.sinceMs >= dwellMs;
  return {
    ...state,
    status: showing ? "showing" : "dwelling",
    x: event.x,
    y: event.y,
    lastSeenMs: event.timeMs,
  };
}

export function hoverPreviewVisible(state: HoverState): boolean {
  return state.status === "showing" && state.target !== null;
}
