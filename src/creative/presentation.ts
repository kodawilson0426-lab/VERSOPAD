// Presentation mode model (M7): clean, section-at-a-time reading /
// performance view data, universal across document types. Pure logic
// only — PresentationView.tsx renders it.
//
// Slides come from sections when the coordinator has them (contract
// SectionInfo + bodyText), or from blank-line-separated blocks of raw
// bodyText otherwise. Long sections split into multiple slides at a
// line budget so a chapter never becomes one unreadable wall.

import type { SectionInfo } from "../contract";
import { countWords, splitLines } from "./core";

export interface PresentationSlide {
  id: string;
  label: string;
  kind?: string;
  lines: string[];
  /** 1-based part number when a section split across slides. */
  part: number;
  partCount: number;
}

export interface Presentation {
  title: string;
  slides: PresentationSlide[];
  totalLines: number;
  totalWords: number;
}

export interface PresentationOptions {
  /** Max lines per slide before a section splits. Default 14. */
  maxLinesPerSlide?: number;
}

const DEFAULT_MAX_LINES = 14;

function chunkLines(lines: string[], maxLines: number): string[][] {
  if (lines.length === 0) return [[]];
  const chunks: string[][] = [];
  for (let i = 0; i < lines.length; i += maxLines) {
    chunks.push(lines.slice(i, i + maxLines));
  }
  return chunks;
}

function buildSlides(
  groups: { id: string; label: string; kind?: string; lines: string[] }[],
  maxLines: number,
): PresentationSlide[] {
  const slides: PresentationSlide[] = [];
  for (const group of groups) {
    // Trim leading/trailing blank lines inside a slide group; interior
    // blanks (stanza breaks) are kept.
    const lines = [...group.lines];
    while (lines.length > 0 && lines[0].trim() === "") lines.shift();
    while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
    const chunks = chunkLines(lines, maxLines);
    chunks.forEach((chunk, index) => {
      const slide: PresentationSlide = {
        id: chunks.length > 1 ? `${group.id}#${index + 1}` : group.id,
        label: group.label,
        lines: chunk,
        part: index + 1,
        partCount: chunks.length,
      };
      if (group.kind !== undefined) slide.kind = group.kind;
      slides.push(slide);
    });
  }
  return slides;
}

function finish(title: string, slides: PresentationSlide[]): Presentation {
  const allLines = slides.flatMap((s) => s.lines);
  return {
    title,
    slides,
    totalLines: allLines.length,
    totalWords: countWords(allLines.join("\n")),
  };
}

/**
 * Slides from contract sections: each SectionInfo addresses bodyText
 * lines via startLine/lineCount (bodyText separates sections with one
 * blank line, which falls outside every section's range).
 */
export function presentationFromSections(
  title: string,
  bodyText: string,
  sections: readonly SectionInfo[],
  options: PresentationOptions = {},
): Presentation {
  const maxLines = Math.max(1, Math.floor(options.maxLinesPerSlide ?? DEFAULT_MAX_LINES));
  const allLines = splitLines(bodyText);
  const groups = sections.map((section) => ({
    id: section.id,
    label: section.label,
    kind: section.kind as string,
    lines: allLines.slice(section.startLine, section.startLine + section.lineCount),
  }));
  if (groups.length === 0) return presentationFromText(title, bodyText, options);
  return finish(title, buildSlides(groups, maxLines));
}

/** Slides from raw text: blank-line-separated blocks become slides. */
export function presentationFromText(
  title: string,
  bodyText: string,
  options: PresentationOptions = {},
): Presentation {
  const maxLines = Math.max(1, Math.floor(options.maxLinesPerSlide ?? DEFAULT_MAX_LINES));
  const blocks = bodyText
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);
  const groups = (blocks.length > 0 ? blocks : [""]).map((block, index) => ({
    id: `block-${index + 1}`,
    label: blocks.length > 1 ? `Part ${index + 1}` : title,
    lines: splitLines(block),
  }));
  return finish(title, buildSlides(groups, maxLines));
}

// --- Navigation (pure reducer; the view holds the state) ---

export interface PresentationState {
  index: number;
  autoScroll: boolean;
}

export type PresentationAction =
  | { type: "next" }
  | { type: "prev" }
  | { type: "first" }
  | { type: "last" }
  | { type: "goTo"; index: number }
  | { type: "toggleAutoScroll" }
  | { type: "setAutoScroll"; enabled: boolean };

export function initialPresentationState(index = 0): PresentationState {
  return { index: Math.max(0, Math.floor(index)), autoScroll: false };
}

export function presentationReducer(
  state: PresentationState,
  action: PresentationAction,
  slideCount: number,
): PresentationState {
  const last = Math.max(0, slideCount - 1);
  const clamp = (i: number) => Math.min(last, Math.max(0, Math.floor(i)));
  switch (action.type) {
    case "next":
      return { ...state, index: clamp(state.index + 1) };
    case "prev":
      return { ...state, index: clamp(state.index - 1) };
    case "first":
      return { ...state, index: 0 };
    case "last":
      return { ...state, index: last };
    case "goTo":
      return { ...state, index: clamp(action.index) };
    case "toggleAutoScroll":
      return { ...state, autoScroll: !state.autoScroll };
    case "setAutoScroll":
      return { ...state, autoScroll: action.enabled };
  }
}

/** 0..1 progress through the deck (a single slide reads as complete). */
export function presentationProgress(index: number, slideCount: number): number {
  if (slideCount <= 1) return 1;
  return Math.min(1, Math.max(0, index / (slideCount - 1)));
}

// --- Auto-scroll pacing (pure; the view applies it via rAF) ---

/**
 * Suggested milliseconds to dwell on a slide when auto-advancing:
 * reading pace in words per minute (default 130, a performance pace),
 * clamped so short bars still breathe and long pages don't stall.
 */
export function slideDwellMs(slide: PresentationSlide, wordsPerMinute = 130): number {
  const words = countWords(slide.lines.join("\n"));
  const wpm = Math.min(400, Math.max(40, wordsPerMinute));
  const ms = (words / wpm) * 60_000;
  return Math.round(Math.min(60_000, Math.max(2_500, ms)));
}

/**
 * Scroll offset (px) for smooth auto-scroll within a slide: linear
 * from 0 to maxOffset over durationMs, clamped at both ends.
 */
export function autoScrollOffset(
  elapsedMs: number,
  durationMs: number,
  maxOffset: number,
): number {
  if (maxOffset <= 0 || durationMs <= 0) return 0;
  const t = Math.min(1, Math.max(0, elapsedMs / durationMs));
  return Math.round(maxOffset * t);
}
