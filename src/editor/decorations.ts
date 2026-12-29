// VersoPad editor decorations — bar numbers, rhyme end-word highlights,
// and focus-mode dimming, as one ProseMirror plugin (Tier B primitives).
//
// Line mapping (must match bodyText / getSections exactly): each block
// contributes one line per hard_break-separated segment; sections are
// separated by one blank line, which consumes a line index. rhymeGroups
// is indexed by that bodyText line; null/negative = no group.
//
// Bar numbers: per section, counting non-empty paragraphs only (a
// paragraph with hard_breaks is one bar — its number sits on the first
// visual line). Headings and blank paragraphs are unnumbered. Rendered
// via a node decoration's data-bar attribute + CSS ::before, so numbers
// are never part of the document or bodyText.
//
// Performance (lane G3): a full rebuild creates two decorations per
// line (bar + rhyme), so on a 100k-word / 10k-line document it cost
// ~95ms on the dev VM — per keystroke, since the old plugin rebuilt on
// every doc change and every selection move in focus mode. Now:
// - doc changes map existing decorations through the transaction and
//   rebuild only the section(s) the change touched (bar numbers are
//   per-section; rhyme highlights in untouched sections stay on the
//   same words, which is also more correct than re-indexing them
//   against stale analysis groups — fresh groups arrive via meta
//   after the analysis debounce and trigger one full rebuild).
// - focus-mode dimming is swapped only when the cursor's section
//   actually changes, not on every selection move.
// - a change touching most sections (select-all replace, big paste)
//   falls back to the full rebuild, which is then the honest cost.

import type { Node as ProseMirrorNode } from "prosemirror-model";
import { Plugin, PluginKey } from "prosemirror-state";
import type { EditorState } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";

import { currentSectionIndex, sectionRanges } from "./operations";
import type { SectionRange } from "./operations";
import { versoSchema } from "./schema";

export interface DecorationConfig {
  /** Per bodyText line; null (or negative) = no rhyme group. */
  rhymeGroups: readonly (number | null)[] | undefined;
  focusMode: boolean;
  /**
   * Stage-light granularity when focusMode is on: "section" dims
   * non-current sections (default); "paragraph" (Pure Focus) also
   * dims every paragraph except the cursor's within the current
   * section, so the current line/paragraph is the lit stage.
   */
  focusGranularity?: "section" | "paragraph";
}

/** Document position of the block containing the selection anchor. */
function cursorBlockPos(state: EditorState): number | null {
  const { $anchor } = state.selection;
  return $anchor.depth >= 2 ? $anchor.before(2) : null;
}

export const RHYME_PALETTE_SIZE = 8;

interface LineSegment {
  /** bodyText line index. */
  line: number;
  text: string;
  /** Document position of the segment's first character. */
  from: number;
}

/** All bodyText lines with their document positions, in order. */
export function lineSegments(doc: ProseMirrorNode): LineSegment[] {
  const segments: LineSegment[] = [];
  let line = 0;
  sectionRanges(doc).forEach((section, sectionIndex) => {
    if (sectionIndex > 0) line += 1; // blank separator line
    section.node.forEach((block, blockOffset) => {
      const contentStart = section.pos + 1 + blockOffset + 1;
      let chunks: string[] = [];
      let segmentFrom = contentStart;
      let cursor = contentStart;
      const flush = () => {
        segments.push({
          line,
          text: chunks.length === 1 ? chunks[0] : chunks.join(""),
          from: segmentFrom,
        });
        line += 1;
        chunks = [];
      };
      block.forEach((child) => {
        if (child.isText && child.text) {
          if (chunks.length === 0) segmentFrom = cursor;
          chunks.push(child.text);
          cursor += child.nodeSize;
        } else if (child.type === versoSchema.nodes.hard_break) {
          flush();
          cursor += child.nodeSize;
          segmentFrom = cursor;
        } else {
          cursor += child.nodeSize;
        }
      });
      flush();
    });
  });
  return segments;
}

/**
 * Last word of a line segment, matching the end-word pattern
 * semantics, found by scanning backwards from the end instead of
 * regex-matching every word in the line. Returns [start, end) indexes
 * into `text`, or null when the segment has no word.
 */
function lastWordRange(text: string): [number, number] | null {
  const isLetter = (code: number) =>
    (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  let end = text.length;
  while (end > 0 && !isLetter(text.charCodeAt(end - 1))) end--;
  if (end === 0) return null;
  let start = end;
  for (;;) {
    while (start > 0 && isLetter(text.charCodeAt(start - 1))) start--;
    // Include "don't"-style apostrophe joins: ' between letter runs.
    const apostrophe = text[start - 1];
    if (
      start >= 2 &&
      (apostrophe === "'" || apostrophe === "’") &&
      isLetter(text.charCodeAt(start - 2))
    ) {
      start -= 1; // step over the apostrophe; loop eats the prior run
      continue;
    }
    break;
  }
  return [start, end];
}

function blockHasVisibleText(block: ProseMirrorNode): boolean {
  let visible = false;
  block.forEach((child) => {
    if (!visible && child.isText && child.text && /\S/.test(child.text)) {
      visible = true;
    }
  });
  return visible;
}

/** Lines a section contributes to bodyText (blocks + hard_breaks). */
function sectionLineCount(section: ProseMirrorNode): number {
  let lines = 0;
  section.forEach((block) => {
    lines += 1;
    block.forEach((child) => {
      if (child.type === versoSchema.nodes.hard_break) lines += 1;
    });
  });
  return lines;
}

/** bodyText start line of every section, in order. */
function sectionStartLines(ranges: SectionRange[]): number[] {
  const starts: number[] = [];
  let line = 0;
  ranges.forEach((section, index) => {
    if (index > 0) line += 1; // blank separator line
    starts.push(line);
    line += sectionLineCount(section.node);
  });
  return starts;
}

function buildSectionDecorations(
  section: SectionRange,
  startLine: number,
  config: DecorationConfig,
  dimmed: boolean,
  out: Decoration[],
  cursorBlock: number | null = null,
): void {
  if (dimmed) {
    out.push(
      Decoration.node(
        section.pos,
        section.end,
        { class: "vp-section--dimmed" },
        { vpKind: "dimmed" },
      ),
    );
  }
  let bar = 0;
  let line = startLine;
  section.node.forEach((block, blockOffset) => {
    const blockPos = section.pos + 1 + blockOffset;
    if (
      !dimmed &&
      config.focusMode &&
      config.focusGranularity === "paragraph" &&
      cursorBlock !== null &&
      blockPos !== cursorBlock
    ) {
      out.push(
        Decoration.node(
          blockPos,
          blockPos + block.nodeSize,
          { class: "vp-paragraph--dimmed" },
          { vpKind: "paragraph-dimmed" },
        ),
      );
    }
    if (
      block.type === versoSchema.nodes.paragraph &&
      blockHasVisibleText(block)
    ) {
      bar += 1;
      out.push(
        Decoration.node(blockPos, blockPos + block.nodeSize, {
          class: "vp-bar-line",
          "data-bar": String(bar),
        }),
      );
    }
    // Rhyme end-word highlights, one per hard_break segment. Segment
    // text is only materialized for lines that have a rhyme group.
    const contentStart = blockPos + 1;
    let chunks: { text: string; from: number }[] = [];
    let cursor = contentStart;
    const flushSegment = () => {
      const group = config.rhymeGroups?.[line];
      if (group !== null && group !== undefined && group >= 0 && chunks.length > 0) {
        const text =
          chunks.length === 1
            ? chunks[0].text
            : chunks.map((chunk) => chunk.text).join("");
        const range = lastWordRange(text);
        if (range) {
          // Map the word's offset in the joined segment text back to a
          // document position (chunks may be separated by mark nodes,
          // but text nodes are contiguous in the document, so the
          // first chunk's start + offset is exact).
          const from = chunks[0].from + range[0];
          const paletteIndex =
            ((Math.trunc(group) % RHYME_PALETTE_SIZE) + RHYME_PALETTE_SIZE) %
            RHYME_PALETTE_SIZE;
          out.push(
            Decoration.inline(from, from + (range[1] - range[0]), {
              class: `vp-rhyme vp-rhyme--${paletteIndex}`,
              "data-rhyme-group": String(group),
            }),
          );
        }
      }
      line += 1;
      chunks = [];
    };
    block.forEach((child) => {
      if (child.isText && child.text) {
        chunks.push({ text: child.text, from: cursor });
        cursor += child.nodeSize;
      } else if (child.type === versoSchema.nodes.hard_break) {
        flushSegment();
        cursor += child.nodeSize;
      } else {
        cursor += child.nodeSize;
      }
    });
    flushSegment();
  });
}

function buildDecorations(
  state: EditorState,
  config: DecorationConfig,
): DecorationSet {
  const ranges = sectionRanges(state.doc);
  const starts = sectionStartLines(ranges);
  const focusIndex = config.focusMode ? currentSectionIndex(state) : -1;
  const cursorBlock = cursorBlockPos(state);
  const decorations: Decoration[] = [];
  for (const section of ranges) {
    buildSectionDecorations(
      section,
      starts[section.index],
      config,
      config.focusMode && ranges.length > 1 && section.index !== focusIndex,
      decorations,
      section.index === focusIndex ? cursorBlock : null,
    );
  }
  return DecorationSet.create(state.doc, decorations);
}

/** Swap focus dimming to the cursor section/paragraph only. */
function applyFocusDimming(
  decorations: DecorationSet,
  state: EditorState,
  ranges: SectionRange[],
  focusIndex: number,
  config: DecorationConfig,
): DecorationSet {
  const stale = decorations.find(
    undefined,
    undefined,
    (spec) => spec?.vpKind === "dimmed" || spec?.vpKind === "paragraph-dimmed",
  );
  let next = stale.length > 0 ? decorations.remove(stale) : decorations;
  const additions: Decoration[] = [];
  const cursorBlock = cursorBlockPos(state);
  for (const section of ranges) {
    if (ranges.length > 1 && section.index !== focusIndex) {
      additions.push(
        Decoration.node(
          section.pos,
          section.end,
          { class: "vp-section--dimmed" },
          { vpKind: "dimmed" },
        ),
      );
    } else if (
      section.index === focusIndex &&
      config.focusGranularity === "paragraph" &&
      cursorBlock !== null
    ) {
      section.node.forEach((block, blockOffset) => {
        const blockPos = section.pos + 1 + blockOffset;
        if (blockPos !== cursorBlock) {
          additions.push(
            Decoration.node(
              blockPos,
              blockPos + block.nodeSize,
              { class: "vp-paragraph--dimmed" },
              { vpKind: "paragraph-dimmed" },
            ),
          );
        }
      });
    }
  }
  if (additions.length > 0) next = next.add(state.doc, additions);
  return next;
}

interface DecorationPluginState {
  config: DecorationConfig;
  decorations: DecorationSet;
  /** Cursor section index the dimming currently reflects (-1: no focus). */
  focusIndex: number;
  /** Cursor block position paragraph dimming reflects (null: none). */
  focusBlockPos: number | null;
}

export const decorationPluginKey = new PluginKey<DecorationPluginState>(
  "versopad-decorations",
);

/** Meta payload to push new rhymeGroups/focusMode props into the plugin. */
export interface DecorationMeta {
  config: DecorationConfig;
}

export function decorationPlugin(initial: DecorationConfig): Plugin {
  return new Plugin<DecorationPluginState>({
    key: decorationPluginKey,
    state: {
      init: (_config, state) => ({
        config: initial,
        decorations: buildDecorations(state, initial),
        focusIndex: initial.focusMode ? currentSectionIndex(state) : -1,
        focusBlockPos: initial.focusMode ? cursorBlockPos(state) : null,
      }),
      apply: (tr, value, _oldState, newState) => {
        const meta = tr.getMeta(decorationPluginKey) as
          | DecorationMeta
          | undefined;
        if (meta) {
          const config = meta.config;
          if (
            config.rhymeGroups === value.config.rhymeGroups &&
            config.focusMode === value.config.focusMode &&
            config.focusGranularity === value.config.focusGranularity &&
            !tr.docChanged
          ) {
            return value;
          }
          return {
            config,
            decorations: buildDecorations(newState, config),
            focusIndex: config.focusMode
              ? currentSectionIndex(newState)
              : -1,
            focusBlockPos: config.focusMode
              ? cursorBlockPos(newState)
              : null,
          };
        }

        const config = value.config;
        const focusIndex = config.focusMode
          ? currentSectionIndex(newState)
          : -1;
        const focusBlockPos = config.focusMode
          ? cursorBlockPos(newState)
          : null;
        const focusMoved =
          focusIndex !== value.focusIndex ||
          (config.focusGranularity === "paragraph" &&
            focusBlockPos !== value.focusBlockPos);

        if (!tr.docChanged) {
          if (config.focusMode && focusMoved) {
            return {
              config,
              decorations: applyFocusDimming(
                value.decorations,
                newState,
                sectionRanges(newState.doc),
                focusIndex,
                config,
              ),
              focusIndex,
              focusBlockPos,
            };
          }
          return value;
        }

        // Document changed: map what exists, rebuild touched sections.
        const ranges = sectionRanges(newState.doc);
        const changed: [number, number][] = [];
        for (const stepMap of tr.mapping.maps) {
          stepMap.forEach((_oldStart, _oldEnd, newStart, newEnd) => {
            changed.push([newStart, newEnd]);
          });
        }
        const touched = ranges.filter((section) =>
          changed.some(
            ([from, to]) =>
              section.pos <= to + 1 && section.end >= from - 1,
          ),
        );
        if (
          touched.length === 0 ||
          touched.length > Math.max(4, ranges.length / 2)
        ) {
          // Attr-only change (nothing to rebuild) or a change spanning
          // most of the document (full rebuild is the honest cost).
          return {
            config,
            decorations:
              touched.length === 0
                ? value.decorations.map(tr.mapping, tr.doc)
                : buildDecorations(newState, config),
            focusIndex,
            focusBlockPos,
          };
        }

        let decorations = value.decorations.map(tr.mapping, tr.doc);
        const stale: Decoration[] = [];
        for (const section of touched) {
          for (const decoration of decorations.find(section.pos, section.end)) {
            if (decoration.from >= section.pos && decoration.to <= section.end) {
              stale.push(decoration);
            }
          }
        }
        if (stale.length > 0) decorations = decorations.remove(stale);
        const starts = sectionStartLines(ranges);
        const additions: Decoration[] = [];
        for (const section of touched) {
          buildSectionDecorations(
            section,
            starts[section.index],
            config,
            config.focusMode &&
              ranges.length > 1 &&
              section.index !== focusIndex,
            additions,
            section.index === focusIndex ? focusBlockPos : null,
          );
        }
        if (additions.length > 0) {
          decorations = decorations.add(newState.doc, additions);
        }
        if (config.focusMode && focusMoved) {
          decorations = applyFocusDimming(
            decorations,
            newState,
            ranges,
            focusIndex,
            config,
          );
        }
        return { config, decorations, focusIndex, focusBlockPos };
      },
    },
    props: {
      decorations: (state) =>
        decorationPluginKey.getState(state)?.decorations ?? null,
    },
  });
}
