/*
 * FlowView (stream S1, M2): rhythm/rhyme visualization of a document's
 * TextAnalysis — bar numbers + boundaries, per-syllable stress marks,
 * rhyme-family colors and scheme letters. Universal across doc types
 * (song/poem bars; prose/screenplay/journal rhythm). Pure presentation:
 * all data comes from buildFlowModel (src/wordlab/flow.ts); the parent
 * owns fetching analysis from the bridge. Original component + CSS.
 */

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { PronunciationOverrides, TextAnalysis } from "../contract";
import {
  buildFlowModel,
  stressPatternLabel,
  type FlowLine,
} from "../wordlab/flow";
import {
  dictionaryPronunciationProvider,
  findInternalRhymes,
  loadDictionaryPronunciations,
  type DictionaryPronunciations,
  type InternalRhymeResult,
  type InternalRhymeToken,
} from "../wordlab/internal";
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
  /**
   * Writer's taught pronunciations for internal-rhyme detection:
   * taught words win over the built-in slang seed, which wins over
   * the CMUdict dictionary this view loads lazily (lane J3). Words
   * with no known pronunciation are never guessed, and the header
   * states exactly which sources were loaded.
   */
  pronunciations?: PronunciationOverrides;
  /** Rhyme strictness dial for internal families. Default 0.7. */
  strictness?: number;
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

/**
 * Line text with internal-rhyme members highlighted in their family
 * color. Non-member text is reproduced exactly from the original
 * line via token offsets; nothing is re-typed or normalized.
 */
function highlightedText(
  line: FlowLine,
  tokens: InternalRhymeToken[] | undefined,
  internal: InternalRhymeResult | null,
): ReactNode {
  const members = (tokens ?? []).filter((token) => token.familyId >= 0);
  if (!internal || members.length === 0) return line.text;
  const parts: ReactNode[] = [];
  let cursor = 0;
  members.forEach((token, memberIndex) => {
    if (token.start > cursor) parts.push(line.text.slice(cursor, token.start));
    const family = internal.families[token.familyId];
    parts.push(
      <span
        key={`${token.start}-${token.end}`}
        className="vp-flow__internal vp-rhyme-in"
        style={{
          color: `var(--vp-rhyme-${family.colorIndex})`,
          "--vp-i": memberIndex,
        } as CSSProperties}
        title={`internal rhyme (${family.kind}): ${family.members
          .map((member) => member.word)
          .join(" · ")}`}
      >
        {line.text.slice(token.start, token.end)}
      </span>,
    );
    cursor = token.end;
  });
  if (cursor < line.text.length) parts.push(line.text.slice(cursor));
  return parts;
}

function FlowRow({
  line,
  position,
  isBarStart,
  onLineTap,
  internalTokens,
  internal,
}: {
  line: FlowLine;
  position: number;
  isBarStart: boolean;
  onLineTap?: (lineIndex: number) => void;
  internalTokens?: InternalRhymeToken[];
  internal?: InternalRhymeResult | null;
}) {
  const color = rhymeColor(line);
  const className = [
    "vp-flow__line",
    isBarStart ? "vp-flow__line--bar-start" : "",
    line.isBlank ? "vp-flow__line--blank" : "",
    // Entrance stagger only for the first screenful; long documents
    // must not churn transforms for lines far below the fold.
    position < 16 ? "vp-anim-rise-in" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const style = {
    ...(color ? { borderLeftColor: color } : {}),
    "--vp-i": position,
  } as CSSProperties;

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
        <span className="vp-flow__text">
          {highlightedText(line, internalTokens, internal ?? null)}
        </span>
        <StressStrip line={line} />
      </span>
      <span className="vp-flow__meta">
        {line.endWord && (
          <span
            className="vp-flow__endword vp-rhyme-in"
            style={{ ...(color ? { color } : {}), "--vp-i": position } as CSSProperties}
          >
            {line.endWord}{" "}
          </span>
        )}
        {line.syllables} syl{line.estimated ? " (est.)" : ""}
        {line.stressPattern && line.stressPattern !== "estimated" ? (
          <span className="vp-flow__pattern"> · {line.stressPattern}</span>
        ) : null}
        {line.barsSpanned > 2 ? ` · spans ${line.barsSpanned} bars` : ""}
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
  pronunciations,
  strictness,
}: FlowViewProps) {
  const model = useMemo(
    () =>
      analysis
        ? buildFlowModel(analysis, { beatsPerBar, syllablesPerBeat })
        : null,
    [analysis, beatsPerBar, syllablesPerBeat],
  );
  // Dictionary pronunciations (J3): loaded lazily once, shared across
  // mounts by the module cache. Until it lands — or if the asset is
  // unavailable in this build — coverage is slang seed + taught
  // words, and the header says exactly that; when it lands, the
  // families and checked count recompute dictionary-wide.
  const [dictionary, setDictionary] =
    useState<DictionaryPronunciations | null>(null);
  const [dictionaryState, setDictionaryState] = useState<
    "loading" | "loaded" | "unavailable"
  >("loading");
  useEffect(() => {
    let cancelled = false;
    void loadDictionaryPronunciations().then((result) => {
      if (cancelled) return;
      setDictionary(result.dictionary);
      setDictionaryState(result.loaded ? "loaded" : "unavailable");
    });
    return () => {
      cancelled = true;
    };
  }, []);
  // Internal (mid-line) rhyme families over the same lines. Coverage
  // is exactly the pronunciations we actually know — dictionary (once
  // loaded) under the slang seed under taught overrides.
  const internal = useMemo(
    () =>
      model
        ? findInternalRhymes(
            model.lines.map((line) => line.text),
            dictionaryPronunciationProvider(dictionary, pronunciations ?? {}),
            { strictness },
          )
        : null,
    [model, dictionary, pronunciations, strictness],
  );

  if (!model || model.summary.nonBlankLines === 0) {
    return (
      <section className="vp-flow vp-anim-panel-in" aria-label={title}>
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
    <section className="vp-flow vp-anim-panel-in" aria-label={title}>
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
          {internal && internal.totalTokenCount > 0 && (
            <span className="vp-flow__note">
              {internal.families.length > 0
                ? `${internal.families.length} internal rhyme ${internal.families.length === 1 ? "family" : "families"} underlined. `
                : "No internal rhymes found. "}
              Checked {internal.knownTokenCount} of {internal.totalTokenCount}{" "}
              words with a known pronunciation (
              {dictionaryState === "loaded"
                ? "dictionary + slang seed + taught words"
                : dictionaryState === "loading"
                  ? "slang seed + taught words so far; dictionary still loading"
                  : "slang seed + taught words; dictionary not available in this build"}
              ); the rest are never guessed.
              {internal.truncated ? " Long document: scan was capped." : ""}
            </span>
          )}
        </div>
      )}
      <div className="vp-flow__lines">
        {model.lines.map((line, position) => {
          const isBarStart = !line.isBlank && line.startBar !== lastBar;
          if (!line.isBlank) lastBar = line.startBar;
          return (
            <FlowRow
              key={line.index}
              line={line}
              position={position}
              isBarStart={isBarStart}
              onLineTap={onLineTap}
              internalTokens={internal?.tokensByLine[position]}
              internal={internal}
            />
          );
        })}
      </div>
    </section>
  );
}
