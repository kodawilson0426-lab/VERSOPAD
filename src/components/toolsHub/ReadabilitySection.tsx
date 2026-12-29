/*
 * Readability, descriptively (plan §3.5) — a self-contained
 * ToolsHub section the coordinator mounts in a tab. It reads the
 * document text it is handed and writes nothing.
 *
 * Order is the argument: the sentence-length distribution as ink
 * bars first, plain tallies and the dialogue/narration split next,
 * and the two Flesch formulas last, smallest, in mono, with their
 * inputs and a one-line note on what they cannot say. No length is
 * presented as one to aim at and nothing is coloured by value —
 * bars are page ink (text/muted tokens) only, never amber (amber
 * marks the selected thing) and never a good/bad colour. The one
 * length mark is the writer's own, typed here and kept for this
 * visit only; nothing is saved.
 *
 * Line mode (poem/lyric) measures lines instead of sentences and
 * says plainly that the sentence formulas are not applied.
 */

import { memo, useEffect, useMemo, useState } from "react";
import type { CSSProperties, JSX } from "react";
import {
  DEFAULT_LONG_UNIT_WORDS,
  analyzeReadability,
  type ReadabilityMode,
} from "../../engine/readability";
import { SectionHeading } from "./shared";

export interface ReadabilitySectionProps {
  /** The document text to describe. Read only. */
  text: string;
  /**
   * Starting measure: "prose" counts sentences, "lines" counts
   * poem/lyric lines. The writer can switch in the section; a
   * changed prop re-seeds the switch.
   */
  mode?: ReadabilityMode;
  /** Starting value for the writer's own length mark, in words. */
  initialLongUnitWords?: number;
}

const inkBar = (shareOfWidest: number, muted = false): CSSProperties => ({
  display: "block",
  height: "10px",
  minWidth: shareOfWidest > 0 ? "2px" : "0",
  width: `${Math.round(shareOfWidest * 1000) / 10}%`,
  background: muted ? "var(--vp-color-muted)" : "var(--vp-color-text)",
});

const monoSmall: CSSProperties = {
  fontFamily: "var(--vp-font-mono, ui-monospace, monospace)",
  fontSize: "var(--vp-text-xs)",
  lineHeight: 1.6,
  color: "var(--vp-color-muted)",
  fontVariantNumeric: "tabular-nums",
  margin: 0,
};

function num(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

function pct(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export const ReadabilitySection = memo(function ReadabilitySection(
  props: ReadabilitySectionProps,
): JSX.Element {
  const [mode, setMode] = useState<ReadabilityMode>(props.mode ?? "prose");
  const [longWords, setLongWords] = useState<number>(
    props.initialLongUnitWords ?? DEFAULT_LONG_UNIT_WORDS,
  );

  useEffect(() => {
    if (props.mode) setMode(props.mode);
  }, [props.mode]);

  const report = useMemo(
    () => analyzeReadability(props.text, { mode, longUnitWords: longWords }),
    [props.text, mode, longWords],
  );

  const unitWord = report.unit === "sentence" ? "sentences" : "lines";
  const widest = Math.max(1, ...report.distribution.buckets.map((b) => b.count));
  const dist = report.distribution;

  return (
    <section aria-label="Readability, descriptively">
      <SectionHeading
        title="Readability — the shape of it"
        explanation="How long sentences run and where dialogue sits. Counts only, described, never judged."
      />

      <div
        className="vp-tools-choices"
        role="group"
        aria-label="Measure sentences or lines"
        style={{ marginBottom: "var(--vp-space-3)" }}
      >
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={mode === "prose"}
          onClick={() => setMode("prose")}
        >
          <span className="vp-tools-choice__name">Sentences</span>
          <span className="vp-tools-choice__text">Prose measure, with dialogue split.</span>
        </button>
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={mode === "lines"}
          onClick={() => setMode("lines")}
        >
          <span className="vp-tools-choice__name">Lines</span>
          <span className="vp-tools-choice__text">Poem and lyric measure, line by line.</span>
        </button>
      </div>

      {report.unitCount === 0 ? (
        <p className="vp-tools-note">
          Nothing to measure yet — write a few {unitWord} and their shape
          will show here.
        </p>
      ) : (
        <>
          {/* Distribution first: ink bars with their counts in words
              beside them, so the bar is never the only signal. */}
          <div data-readability="distribution">
            <p className="vp-tools-tally">
              Words per {report.unit} · {report.unitCount} {unitWord} ·{" "}
              {report.wordCount} words
            </p>
            <ul className="vp-tools-list">
              {dist.buckets.map((bucket) => (
                <li
                  key={bucket.label}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "3.5rem 1fr auto",
                    alignItems: "center",
                    gap: "var(--vp-space-2)",
                    minHeight: "24px",
                  }}
                >
                  <span style={monoSmall}>{bucket.label}</span>
                  <span
                    aria-hidden="true"
                    style={{
                      display: "block",
                      borderBottom: "1px solid var(--vp-color-border)",
                      paddingBottom: "2px",
                    }}
                  >
                    <span style={inkBar(bucket.count / widest)} />
                  </span>
                  <span style={monoSmall}>
                    {bucket.count} · {pct(bucket.share)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tallies: the middle and the spread, in plain words. */}
          <ul className="vp-tools-list" style={{ marginTop: "var(--vp-space-3)" }}>
            <li className="vp-tools-row">
              <span className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  Middle {report.unit}: {num(dist.median)} words
                </span>
                <span className="vp-tools-row__text">
                  The middle half of {unitWord} run {num(dist.p25)}–
                  {num(dist.p75)} words; shortest {num(dist.min)}, longest{" "}
                  {num(dist.max)}, average {num(dist.mean)}.
                </span>
              </span>
            </li>
            <li className="vp-tools-row">
              <span className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  {num(report.syllablesPerWord, 2)} syllables per word
                  {report.estimatedSyllables ? " (spelling estimate)" : ""}
                </span>
                <span className="vp-tools-row__text">
                  {report.syllableCount} syllables across {report.wordCount}{" "}
                  words.
                </span>
              </span>
            </li>
            <li className="vp-tools-row vp-tools-row--stack">
              <span className="vp-tools-row__name">
                {report.longUnits.count} of {report.unitCount} {unitWord} (
                {pct(report.longUnits.share)}) run longer than{" "}
                {report.longUnits.thresholdWords} words
              </span>
              <label
                className="vp-tools-row__text"
                htmlFor="vp-readability-long-words"
              >
                Your mark, in words — kept for this visit only.{" "}
                <input
                  id="vp-readability-long-words"
                  className="vp-tools-input"
                  type="number"
                  min={1}
                  max={500}
                  value={longWords}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isFinite(value) && value >= 1) {
                      setLongWords(Math.min(500, Math.round(value)));
                    }
                  }}
                  style={{ minHeight: "48px", width: "6rem" }}
                />
              </label>
            </li>
          </ul>

          {/* Dialogue against narration, same ink family: speech in
              full ink, narration in muted ink, counts in words. */}
          {report.dialogue && (
            <div style={{ marginTop: "var(--vp-space-3)" }}>
              <p className="vp-tools-tally">Dialogue and narration</p>
              <ul className="vp-tools-list">
                <li
                  style={{
                    display: "grid",
                    gridTemplateColumns: "6.5rem 1fr auto",
                    alignItems: "center",
                    gap: "var(--vp-space-2)",
                    minHeight: "24px",
                  }}
                >
                  <span className="vp-tools-row__text">Dialogue</span>
                  <span aria-hidden="true" style={{ display: "block" }}>
                    <span style={inkBar(report.dialogue.dialogueShare)} />
                  </span>
                  <span style={monoSmall}>
                    {report.dialogue.dialogueWords} words ·{" "}
                    {pct(report.dialogue.dialogueShare)}
                  </span>
                </li>
                <li
                  style={{
                    display: "grid",
                    gridTemplateColumns: "6.5rem 1fr auto",
                    alignItems: "center",
                    gap: "var(--vp-space-2)",
                    minHeight: "24px",
                  }}
                >
                  <span className="vp-tools-row__text">Narration</span>
                  <span aria-hidden="true" style={{ display: "block" }}>
                    <span style={inkBar(report.dialogue.narrationShare, true)} />
                  </span>
                  <span style={monoSmall}>
                    {report.dialogue.narrationWords} words ·{" "}
                    {pct(report.dialogue.narrationShare)}
                  </span>
                </li>
              </ul>
              <p className="vp-tools-note">
                {report.dialogue.dialogueSentences} {unitWord} all speech,{" "}
                {report.dialogue.mixedSentences} speech with narration around
                it, {report.dialogue.narrationSentences} narration only, in{" "}
                {report.dialogue.quotedSpans} quoted span
                {report.dialogue.quotedSpans === 1 ? "" : "s"}.
              </p>
            </div>
          )}

          {report.notes.map((note) => (
            <p key={note} className="vp-tools-note" style={{ marginTop: "var(--vp-space-2)" }}>
              {note}
            </p>
          ))}

          {/* Formulas last and smallest, mono, inputs beside them. */}
          <div
            data-readability="formula"
            style={{
              marginTop: "var(--vp-space-4)",
              borderTop: "1px solid var(--vp-color-border)",
              paddingTop: "var(--vp-space-2)",
            }}
          >
            {report.formula.applicable ? (
              <p style={monoSmall}>
                Flesch Reading Ease {num(report.formula.fleschReadingEase)} ·
                Flesch–Kincaid {num(report.formula.fleschKincaid)} — from{" "}
                {report.formula.inputs.words} words /{" "}
                {report.formula.inputs.sentences} sentences /{" "}
                {report.formula.inputs.syllables}{" "}
                {report.estimatedSyllables ? "estimated " : ""}syllables (
                {num(report.formula.inputs.wordsPerSentence)} words per
                sentence, {num(report.formula.inputs.syllablesPerWord, 2)}{" "}
                syllables per word). {report.formula.note}
              </p>
            ) : (
              <p style={monoSmall}>
                Flesch formulas: not applicable here. {report.formula.note}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
});
