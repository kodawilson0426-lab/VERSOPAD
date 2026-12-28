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

import type { Node as ProseMirrorNode } from "prosemirror-model";
import { Plugin, PluginKey } from "prosemirror-state";
import type { EditorState } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";

import { sectionRanges } from "./operations";
import { versoSchema } from "./schema";

export interface DecorationConfig {
  /** Per bodyText line; null (or negative) = no rhyme group. */
  rhymeGroups: readonly (number | null)[] | undefined;
  focusMode: boolean;
}

export const RHYME_PALETTE_SIZE = 8;

const END_WORD = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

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
      let segmentText = "";
      let segmentFrom = contentStart;
      let cursor = contentStart;
      const flush = () => {
        segments.push({ line, text: segmentText, from: segmentFrom });
        line += 1;
        segmentText = "";
      };
      block.forEach((child) => {
        if (child.isText && child.text) {
          if (segmentText.length === 0) segmentFrom = cursor;
          segmentText += child.text;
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

function buildDecorations(
  state: EditorState,
  config: DecorationConfig,
): DecorationSet {
  const decorations: Decoration[] = [];
  const ranges = sectionRanges(state.doc);

  // Bar numbers (per section, non-empty paragraphs).
  for (const section of ranges) {
    let bar = 0;
    section.node.forEach((block, blockOffset) => {
      if (
        block.type === versoSchema.nodes.paragraph &&
        block.textContent.trim().length > 0
      ) {
        bar += 1;
        const pos = section.pos + 1 + blockOffset;
        decorations.push(
          Decoration.node(pos, pos + block.nodeSize, {
            class: "vp-bar-line",
            "data-bar": String(bar),
          }),
        );
      }
    });
  }

  // Rhyme end-word highlights.
  if (config.rhymeGroups && config.rhymeGroups.length > 0) {
    for (const segment of lineSegments(state.doc)) {
      const group = config.rhymeGroups[segment.line];
      if (group === null || group === undefined || group < 0) continue;
      let last: RegExpExecArray | null = null;
      END_WORD.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = END_WORD.exec(segment.text)) !== null) last = match;
      if (!last) continue;
      const from = segment.from + last.index;
      const paletteIndex =
        ((Math.trunc(group) % RHYME_PALETTE_SIZE) + RHYME_PALETTE_SIZE) %
        RHYME_PALETTE_SIZE;
      decorations.push(
        Decoration.inline(from, from + last[0].length, {
          class: `vp-rhyme vp-rhyme--${paletteIndex}`,
          "data-rhyme-group": String(group),
        }),
      );
    }
  }

  // Focus mode: dim every section except the cursor's.
  if (config.focusMode && ranges.length > 1) {
    const { $anchor } = state.selection;
    const current = $anchor.depth >= 1 ? $anchor.index(0) : 0;
    for (const section of ranges) {
      if (section.index !== current) {
        decorations.push(
          Decoration.node(section.pos, section.end, {
            class: "vp-section--dimmed",
          }),
        );
      }
    }
  }

  return DecorationSet.create(state.doc, decorations);
}

interface DecorationPluginState {
  config: DecorationConfig;
  decorations: DecorationSet;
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
      }),
      apply: (tr, value, _oldState, newState) => {
        const meta = tr.getMeta(decorationPluginKey) as
          | DecorationMeta
          | undefined;
        const config = meta?.config ?? value.config;
        const selectionMoved =
          config.focusMode &&
          (tr.selectionSet || tr.docChanged);
        if (meta || tr.docChanged || selectionMoved) {
          return { config, decorations: buildDecorations(newState, config) };
        }
        return {
          config,
          decorations: value.decorations.map(tr.mapping, tr.doc),
        };
      },
    },
    props: {
      decorations: (state) =>
        decorationPluginKey.getState(state)?.decorations ?? null,
    },
  });
}
