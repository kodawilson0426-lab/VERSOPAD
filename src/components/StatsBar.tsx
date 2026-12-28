import { useState } from "react";
import type { TextAnalysis } from "../contract";
import { ChevronUpIcon, LinesIcon } from "../icons";
import { pluralize } from "./format";

interface StatsBarProps {
  analysis: TextAnalysis | null;
  analysisError: string | null;
  onRetryAnalysis: () => void;
}

/**
 * Bottom stats bar: words / lines / syllables / rhyme groups, with an
 * expandable per-line readout (syllables, stress, rhyme family color).
 * Syllables are labeled "estimated" whenever the dictionary did not
 * cover the text (contract honesty rule).
 */
export function StatsBar({ analysis, analysisError, onRetryAnalysis }: StatsBarProps) {
  const [linesOpen, setLinesOpen] = useState(false);
  const anyEstimated =
    analysis !== null &&
    (!analysis.dictionaryLoaded || analysis.lines.some((l) => l.estimated));

  return (
    <div className="vp-stats">
      {linesOpen && analysis && (
        <div className="vp-lines" id="vp-lines-panel">
          <p className="vp-lines__heading">
              {anyEstimated ? "Estimated syllables" : "Syllables"} per line
              {analysis.rhymeGroupCount > 0 &&
                ` · ${analysis.rhymeGroupCount} rhyme ${pluralize(analysis.rhymeGroupCount, "family", "families")}`}
            </p>
          {analysis.lines.length === 0 ? (
            <p className="vp-lines__empty">
              No lines yet — start writing and each line’s syllable estimate
              will show up here.
            </p>
          ) : (
            <ol className="vp-lines__list">
              {analysis.lines.map((line) => (
                <li key={line.index} className="vp-lines__row">
                  <span className="vp-lines__index">{line.index + 1}</span>
                  {line.rhymeGroup >= 0 ? (
                    <span
                      className="vp-lines__rhyme-dot"
                      style={{ background: `var(--vp-rhyme-${line.rhymeGroup % 8})` }}
                      title={`Rhyme family ${line.rhymeGroup + 1} (${line.rhymeKind})`}
                      aria-label={`Rhyme family ${line.rhymeGroup + 1}, ${line.rhymeKind}`}
                      role="img"
                    />
                  ) : (
                    <span className="vp-lines__rhyme-dot vp-lines__rhyme-dot--none" aria-hidden={true} />
                  )}
                  {line.text.trim() ? (
                    <span className="vp-lines__text">{line.text}</span>
                  ) : (
                    <span className="vp-lines__text vp-lines__text--empty">
                      empty line
                    </span>
                  )}
                  {line.stress && (
                    <span
                      className="vp-lines__stress"
                      aria-label={`Stress pattern ${line.stress.split("").join(" ")}`}
                    >
                      {line.stress}
                    </span>
                  )}
                  <span className="vp-lines__meta">
                    {line.wordCount} {pluralize(line.wordCount, "word")}
                  </span>
                  <span
                    className="vp-lines__syllables"
                    aria-label={`${line.syllables} ${line.estimated ? "estimated " : ""}${pluralize(line.syllables, "syllable")}`}
                  >
                    {line.syllables} syl{line.estimated ? " ~" : ""}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <div className="vp-stats__bar">
        {analysisError ? (
          <span className="vp-stats__error" role="alert">
            Line analysis unavailable
            <button
              type="button"
              className="vp-stats__retry"
              onClick={onRetryAnalysis}
            >
              Retry
            </button>
          </span>
        ) : analysis ? (
          <>
            <span className="vp-stats__item">
              <span className="vp-stats__value">
                {analysis.wordCount.toLocaleString()}
              </span>
              {pluralize(analysis.wordCount, "word")}
            </span>
            <span className="vp-stats__item">
              <span className="vp-stats__value">
                {analysis.lineCount.toLocaleString()}
              </span>
              {pluralize(analysis.lineCount, "line")}
            </span>
            <span className="vp-stats__item">
              <span className="vp-stats__value">
                {analysis.totalSyllables.toLocaleString()}
              </span>
              {anyEstimated ? "est. " : ""}
              {pluralize(analysis.totalSyllables, "syllable")}
            </span>
            {analysis.rhymeGroupCount > 0 && (
              <span className="vp-stats__item">
                <span className="vp-stats__value">{analysis.rhymeGroupCount}</span>
                rhyme {pluralize(analysis.rhymeGroupCount, "family", "families")}
              </span>
            )}
          </>
        ) : (
          <span className="vp-stats__item">Counting…</span>
        )}
        <button
          type="button"
          className="vp-stats__toggle"
          onClick={() => setLinesOpen((open) => !open)}
          aria-expanded={linesOpen}
          aria-controls="vp-lines-panel"
          disabled={!analysis}
        >
          <LinesIcon />
          Lines
          <span
            className={
              linesOpen
                ? "vp-stats__chevron vp-stats__chevron--open"
                : "vp-stats__chevron"
            }
          >
            <ChevronUpIcon size={16} />
          </span>
        </button>
      </div>
    </div>
  );
}
