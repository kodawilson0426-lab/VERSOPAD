/*
 * FlowView (stream S1, M2): rhythm/rhyme visualization of a document's
 * TextAnalysis — bar numbers + boundaries, per-syllable stress marks,
 * rhyme-family colors and scheme letters. Universal across doc types
 * (song/poem bars; prose/screenplay/journal rhythm). Pure presentation:
 * all data comes from buildFlowModel (src/wordlab/flow.ts); the parent
 * owns fetching analysis from the bridge. Original component + CSS.
 */

import { useMemo } from "react";
import type { TextAnalysis } from "../contract";
import {
  buildFlowModel,
  stressPatternLabel,
  type FlowLine,
} from "../wordlab/flow";
import "../wordlab/flow.css";

export interface FlowViewProps {
  /** Contract analysis for the current document, or null while loading. */
  analysis: TextAnalysis | null;
  /** Beats per bar (metadata.timeSignature numerator). Default 4. */
  beatsPerBar?: number;
  /** Syllables per beat grid. Default 2 (eighth notes). */
  syllablesPerBeat?: number;
  title?: string;
  /** Tap a line (e.g. scroll editor to it). Omit for read-only. */
  onLineTap?: (lineIndex: number) => void;
  /** Hide the summary header (embedded/compact use). */
  hideSummary?: boolean;
}

function rhymeColor(line: FlowLine): string | undefined {
  return line.rhymeColorIndex >= 0
    ? `var(--vp-rhyme-${line.rhymeColorIndex})`
    : undefined;
}

function StressStrip({ line }: { line: FlowLine }) {
  if (line.stressCells.length === 0) return null;
  return (
    <span
      className="vp-flow__stress"
      role="img"
      aria-label={`stress pattern ${stressPatternLabel(line) || "none"}`}
    >
      {line.stressCells.map((cell) => (
        <span key={cell.syllableIndex} style={{ display: "contents" }}>
          {cell.syllableIndex > 0 && cell.onBeat && (
            <span className="vp-flow__beat-gap" aria-hidden="true" />
          )}
          <span
            className={`vp-flow__cell vp-flow__cell--${cell.level}`}
            title={`syllable ${cell.syllableIndex + 1}: ${cell.level}, beat ${cell.beatInBar + 1}`}
          />
        </span>
      ))}
    </span>
  );
}

function FlowRow({
  line,
  isBarStart,
  onLineTap,
}: {
  line: FlowLine;
  isBarStart: boolean;
  onLineTap?: (lineIndex: number) => void;
}) {
  const color = rhymeColor(line);
  const className = [
    "vp-flow__line",
    isBarStart ? "vp-flow__line--bar-start" : "",
    line.isBlank ? "vp-flow__line--blank" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const style = color ? { borderLeftColor: color } : undefined;

  const content = line.isBlank ? (
    <>
      <span className="vp-flow__bar" />
      <span className="vp-flow__letter" />
      <span className="vp-flow__body" />
      <span className="vp-flow__meta" />
    </>
  ) : (
    <>
      <span className="vp-flow__bar">
        {isBarStart ? `bar ${line.startBar + 1}` : ""}
      </span>
      <span
        className="vp-flow__letter"
        style={color ? { color } : undefined}
        title={
          line.rhymeGroup >= 0
            ? `rhyme ${line.schemeLetter} (${line.rhymeKind})`
            : "no rhyme group"
        }
      >
        {line.schemeLetter || "·"}
      </span>
      <span className="vp-flow__body">
        <span className="vp-flow__text">{line.text}</span>
        <StressStrip line={line} />
      </span>
      <span className="vp-flow__meta">
        {line.endWord && (
          <span
            className="vp-flow__endword"
            style={color ? { color } : undefined}
          >
            {line.endWord}{" "}
          </span>
        )}
        {line.syllables} syl{line.estimated ? " (est.)" : ""}
        {line.overflowSyllables > 0
          ? ` · +${line.overflowSyllables} past bar`
          : ""}
      </span>
    </>
  );

  if (onLineTap && !line.isBlank) {
    return (
      <button
        type="button"
        className={className}
        style={style}
        onClick={() => onLineTap(line.index)}
        aria-label={`Line ${line.index + 1}, bar ${line.startBar + 1}: ${line.text}`}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={className} style={style}>
      {content}
    </div>
  );
}

export function FlowView({
  analysis,
  beatsPerBar,
  syllablesPerBeat,
  title = "Flow",
  onLineTap,
  hideSummary = false,
}: FlowViewProps) {
  const model = useMemo(
    () =>
      analysis
        ? buildFlowModel(analysis, { beatsPerBar, syllablesPerBeat })
        : null,
    [analysis, beatsPerBar, syllablesPerBeat],
  );

  if (!model || model.summary.nonBlankLines === 0) {
    return (
      <section className="vp-flow" aria-label={title}>
        <h3 className="vp-flow__title">{title}</h3>
        <p className="vp-flow__empty">
          {analysis
            ? "Write a few lines and their rhythm, bars, and rhyme scheme will show here."
            : "Analyzing…"}
        </p>
      </section>
    );
  }

  const { summary } = model;
  let lastBar = -1;

  return (
    <section className="vp-flow" aria-label={title}>
      {!hideSummary && (
        <div className="vp-flow__header">
          <h3 className="vp-flow__title">{title}</h3>
          {summary.rhymeScheme && (
            <span
              className="vp-flow__scheme"
              title="Rhyme scheme (- = unrhymed line)"
            >
              {summary.rhymeScheme}
            </span>
          )}
          <span className="vp-flow__summary">
            {summary.totalBars} bar{summary.totalBars === 1 ? "" : "s"} ·{" "}
            {summary.avgSyllablesPerLine} syl/line ·{" "}
            {Math.round(summary.rhymedLineRatio * 100)}% rhymed
          </span>
          {(!summary.dictionaryLoaded || summary.estimatedLines > 0) && (
            <span className="vp-flow__note">
              {!summary.dictionaryLoaded
                ? "Dictionary not loaded — syllables estimated, stress unknown."
                : `${summary.estimatedLines} line${summary.estimatedLines === 1 ? "" : "s"} estimated (words not in dictionary).`}
            </span>
          )}
        </div>
      )}
      <div className="vp-flow__lines">
        {model.lines.map((line) => {
          const isBarStart = !line.isBlank && line.startBar !== lastBar;
          if (!line.isBlank) lastBar = line.startBar;
          return (
            <FlowRow
              key={line.index}
              line={line}
              isBarStart={isBarStart}
              onLineTap={onLineTap}
            />
          );
        })}
      </div>
    </section>
  );
}
