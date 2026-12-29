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
 * (counts are deliberately not aria-live: they change per keystroke
 * and would spam TalkBack; they read as plain text on demand, while
 * the analysis error is role="alert")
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
    <div className="vp-stats" role="region" aria-label="Writing statistics">
      {linesOpen && analysis && (
        <div
          className="vp-lines"
          id="vp-lines-panel"
          role="region"
          aria-label="Per-line syllables"
        >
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
                    <span className="vp-lines__text" title={line.text}>
                      {line.text}
                    </span>
                  ) : (
                    <span className="vp-lines__text vp-lines__text--empty">
                      empty line
                    </span>
                  )}
                  {line.stress && (
                    <span
                      className="vp-lines__stress"
                      role="img"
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
                    role="img"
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
      {/* Wrap/cap/centering live in global.css .vp-stats__bar (IC);
          no inline copy — phone-fit tripwire pins the global rules. */}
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
            {/* Margin tallies (BUILD-PAPER §7.5): mono instrument
                labels, quiet numbers — the writing is loud, counts
                are margin marks. */}
            <span className="vp-stats__item">
              <span className="vp-stats__tally-label">Words</span>
              <span
                key={analysis.wordCount}
                className="vp-stats__value vp-stats-tick"
              >
                {analysis.wordCount.toLocaleString()}
              </span>
            </span>
            <span className="vp-stats__item">
              <span className="vp-stats__tally-label">Lines</span>
              <span
                key={analysis.lineCount}
                className="vp-stats__value vp-stats-tick"
              >
                {analysis.lineCount.toLocaleString()}
              </span>
            </span>
            <span className="vp-stats__item">
              <span className="vp-stats__tally-label">
                {anyEstimated ? "Syl ~" : "Syl"}
              </span>
              <span
                key={analysis.totalSyllables}
                className="vp-stats__value vp-stats-tick"
              >
                {analysis.totalSyllables.toLocaleString()}
              </span>
            </span>
            {analysis.rhymeGroupCount > 0 && (
              <span className="vp-stats__item">
                <span className="vp-stats__tally-label">Rhyme</span>
                <span
                  key={analysis.rhymeGroupCount}
                  className="vp-stats__value vp-stats-tick"
                >
                  {analysis.rhymeGroupCount}
                </span>
                <span className="vp-stats__tally-label">
                  {pluralize(analysis.rhymeGroupCount, "family", "families")}
                </span>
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
            aria-hidden={true}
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
