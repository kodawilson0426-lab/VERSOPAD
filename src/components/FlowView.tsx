/*
 * FlowView (stream S1, M2; identity lane 4): rhythm/rhyme
 * visualization of a document's TextAnalysis — verse blocks on graph
 * paper, rhyme families as ink brackets in the margin, scheme
 * letters as margin tallies, stress dots under each line. This was
 * already alive in 4.5.0 ("ink on the page"); the identity pass
 * refines it into the pad's margin grammar without changing what it
 * measures (docs/BUILD-PAPER-IDENTITY.md §7.8–7.9). Universal across
 * doc types (song/poem bars; prose/screenplay/journal rhythm). Pure
 * presentation: data comes from buildFlowModel (src/wordlab/flow.ts)
 * and findInternalRhymes (src/wordlab/internal.ts); the parent owns
 * fetching analysis from the bridge. Original component + CSS.
 *
 * Performance: model + internal-rhyme analysis are cached module-wide
 * keyed by a content hash, so closing and reopening Flow (or
 * switching tools tabs) does not re-analyse an unchanged document;
 * long documents render a capped number of lines behind "Show more"
 * and off-screen verse blocks skip layout via content-visibility.
 */

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { PronunciationOverrides, TextAnalysis } from "../contract";
import {
  buildFlowModel,
  stressPatternLabel,
  type FlowLine,
  type FlowModel,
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

/* ------------------------------------------------------------------ */
/* Analysis cache: content-keyed, small LRU, shared across mounts.     */
/* The key hashes every field the model/internal analysis reads, so   */
/* a hit is the same document state, not merely the same text. Two    */
/* independent 32-bit hashes + length make accidental collision       */
/* negligible; the cache only ever skips recomputation, it never      */
/* invents data.                                                       */
/* ------------------------------------------------------------------ */

function hashParts(parts: readonly string[]): string {
  let fnv = 0x811c9dc5;
  let djb = 5381;
  let length = 0;
  for (const part of parts) {
    length += part.length + 1;
    for (let i = 0; i < part.length; i += 1) {
      const code = part.charCodeAt(i);
      fnv = Math.imul(fnv ^ code, 0x01000193);
      djb = (Math.imul(djb, 33) ^ code) | 0;
    }
    fnv = Math.imul(fnv ^ 0x1f, 0x01000193);
    djb = (Math.imul(djb, 33) ^ 0x1f) | 0;
  }
  return `${(fnv >>> 0).toString(36)}.${(djb >>> 0).toString(36)}.${length}`;
}

const CACHE_LIMIT = 6;

function cacheGet<T>(cache: Map<string, T>, key: string): T | undefined {
  const hit = cache.get(key);
  if (hit !== undefined) {
    // Refresh recency.
    cache.delete(key);
    cache.set(key, hit);
  }
  return hit;
}

function cacheSet<T>(cache: Map<string, T>, key: string, value: T): T {
  cache.set(key, value);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  return value;
}

const modelCache = new Map<string, FlowModel>();
const internalCache = new Map<string, InternalRhymeResult>();
const dictionaryIds = new WeakMap<object, number>();
let nextDictionaryId = 1;

function cachedModel(
  analysis: TextAnalysis,
  beatsPerBar?: number,
  syllablesPerBeat?: number,
): FlowModel {
  const key = hashParts([
    `b${beatsPerBar ?? 4}s${syllablesPerBeat ?? 2}`,
    `d${analysis.dictionaryLoaded ? 1 : 0}t${analysis.totalSyllables}g${analysis.rhymeGroupCount}`,
    ...analysis.lines.map(
      (line) =>
        `${line.text}\u0001${line.syllables}\u0001${line.stress}\u0001${line.rhymeGroup}\u0001${line.rhymeKind}\u0001${line.estimated ? 1 : 0}\u0001${line.endWord}`,
    ),
  ]);
  return (
    cacheGet(modelCache, key) ??
    cacheSet(
      modelCache,
      key,
      buildFlowModel(analysis, { beatsPerBar, syllablesPerBeat }),
    )
  );
}

function cachedInternal(
  model: FlowModel,
  dictionary: DictionaryPronunciations | null,
  pronunciations: PronunciationOverrides,
  strictness?: number,
): InternalRhymeResult {
  let dictionaryId = 0;
  if (dictionary) {
    dictionaryId = dictionaryIds.get(dictionary) ?? 0;
    if (dictionaryId === 0) {
      dictionaryId = nextDictionaryId;
      nextDictionaryId += 1;
      dictionaryIds.set(dictionary, dictionaryId);
    }
  }
  const key = hashParts([
    `dict${dictionaryId}strict${strictness ?? 0.7}`,
    ...Object.entries(pronunciations)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([word, phonemes]) => `${word}=${phonemes}`),
    ...model.lines.map((line) => line.text),
  ]);
  return (
    cacheGet(internalCache, key) ??
    cacheSet(
      internalCache,
      key,
      findInternalRhymes(
        model.lines.map((line) => line.text),
        dictionaryPronunciationProvider(dictionary, pronunciations),
        { strictness },
      ),
    )
  );
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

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
      style={{ color: rhymeColor(line) }}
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
        title={`Rhymes inside the line: ${family.members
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

interface FlowRowProps {
  line: FlowLine;
  position: number;
  isBarStart: boolean;
  /** Margin bracket caps: contiguous same-family lines join up. */
  bracketStart: boolean;
  bracketEnd: boolean;
  dimmed: boolean;
  isolated: boolean;
  onLineTap?: (lineIndex: number) => void;
  onIsolate: (rhymeGroup: number) => void;
  internalTokens?: InternalRhymeToken[];
  internal?: InternalRhymeResult | null;
}

const FlowRow = memo(function FlowRow({
  line,
  position,
  isBarStart,
  bracketStart,
  bracketEnd,
  dimmed,
  isolated,
  onLineTap,
  onIsolate,
  internalTokens,
  internal,
}: FlowRowProps) {
  const color = rhymeColor(line);
  const className = [
    "vp-flow__line",
    isBarStart ? "vp-flow__line--bar-start" : "",
    dimmed ? "vp-flow__line--dimmed" : "",
    // Entrance stagger only for the first screenful; long documents
    // must not churn transforms for lines far below the fold.
    position < 16 ? "vp-anim-rise-in" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const margin = (
    <span className="vp-flow__margin">
      {color && (
        <span
          className={
            "vp-flow__bracket" +
            (bracketStart ? " vp-flow__bracket--start" : "") +
            (bracketEnd ? " vp-flow__bracket--end" : "")
          }
          style={{ borderColor: color }}
          aria-hidden="true"
        />
      )}
      {line.rhymeGroup >= 0 ? (
        <button
          type="button"
          className={
            "vp-flow__letter" + (isolated ? " vp-flow__letter--isolated" : "")
          }
          style={color ? { color } : undefined}
          aria-pressed={isolated}
          aria-label={
            isolated
              ? `Show all lines (family ${line.schemeLetter} isolated)`
              : `Isolate rhyme family ${line.schemeLetter}`
          }
          title={
            isolated
              ? "Tap to show every line again"
              : `Rhyme family ${line.schemeLetter} — tap to isolate its lines`
          }
          onClick={() => onIsolate(line.rhymeGroup)}
        >
          {line.schemeLetter}
        </button>
      ) : (
        <span
          className="vp-flow__letter vp-flow__letter--none"
          title="This line doesn’t rhyme with another"
          aria-hidden="true"
        >
          ·
        </span>
      )}
    </span>
  );

  const body = (
    <>
      <span className="vp-flow__text">
        {highlightedText(line, internalTokens, internal ?? null)}
      </span>
      <StressStrip line={line} />
    </>
  );

  const meta = (
    <span className="vp-flow__meta">
      {isBarStart && <>bar {line.startBar + 1} · </>}
      {line.endWord && (
        <>
          ends{" "}
          <span
            className="vp-flow__endword vp-rhyme-in"
            style={
              { ...(color ? { color } : {}), "--vp-i": position } as CSSProperties
            }
          >
            “{line.endWord}”
          </span>{" "}
          ·{" "}
        </>
      )}
      {line.syllables} {line.syllables === 1 ? "syllable" : "syllables"}
      {line.estimated ? " (estimated)" : ""}
      {line.stressPattern && line.stressPattern !== "estimated" ? (
        <span className="vp-flow__pattern">
          {" "}
          · stress {line.stressPattern}
        </span>
      ) : null}
      {line.barsSpanned > 2 ? ` · runs over ${line.barsSpanned} bars` : ""}
      {line.overflowSyllables > 0
        ? ` · ${line.overflowSyllables} ${
            line.overflowSyllables === 1 ? "syllable" : "syllables"
          } past the bar`
        : ""}
    </span>
  );

  return (
    <div
      className={className}
      style={{ "--vp-i": position } as CSSProperties}
    >
      {margin}
      {onLineTap ? (
        <button
          type="button"
          className="vp-flow__body vp-flow__body--tap"
          onClick={() => onLineTap(line.index)}
          aria-label={`Line ${line.index + 1}, bar ${line.startBar + 1}: ${line.text}`}
        >
          {body}
        </button>
      ) : (
        <span className="vp-flow__body">{body}</span>
      )}
      {meta}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Verse blocks: blank lines separate blocks of graph paper.           */
/* ------------------------------------------------------------------ */

interface VerseBlock {
  /** Position of the first line within model.lines. */
  startPosition: number;
  lines: FlowLine[];
}

function verseBlocks(model: FlowModel): VerseBlock[] {
  const blocks: VerseBlock[] = [];
  let current: VerseBlock | null = null;
  model.lines.forEach((line, position) => {
    if (line.isBlank) {
      current = null;
      return;
    }
    if (!current) {
      current = { startPosition: position, lines: [] };
      blocks.push(current);
    }
    current.lines.push(line);
  });
  return blocks;
}

/** Lines mounted at once; the rest wait behind "Show more lines". */
const LINE_PAGE = 160;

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
      analysis ? cachedModel(analysis, beatsPerBar, syllablesPerBeat) : null,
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
        ? cachedInternal(model, dictionary, pronunciations ?? {}, strictness)
        : null,
    [model, dictionary, pronunciations, strictness],
  );

  const [isolatedGroup, setIsolatedGroup] = useState<number | null>(null);
  const [visibleLines, setVisibleLines] = useState(LINE_PAGE);
  // A new document state starts un-isolated and re-capped.
  useEffect(() => {
    setIsolatedGroup(null);
    setVisibleLines(LINE_PAGE);
  }, [model]);

  const onIsolate = useCallback((rhymeGroup: number) => {
    setIsolatedGroup((current) =>
      current === rhymeGroup ? null : rhymeGroup,
    );
  }, []);

  // Stable tap callback so memoised rows survive parent re-renders.
  const lineTapRef = useRef(onLineTap);
  lineTapRef.current = onLineTap;
  const handleLineTap = useCallback((lineIndex: number) => {
    lineTapRef.current?.(lineIndex);
  }, []);
  const rowLineTap = onLineTap ? handleLineTap : undefined;

  if (!model || model.summary.nonBlankLines === 0) {
    return (
      <section className="vp-flow vp-anim-panel-in" aria-label={title}>
        <h3 className="vp-flow__title">{title}</h3>
        <p className="vp-flow__empty">
          {analysis
            ? "Write a few lines and this will show their bars, syllable counts, stress, and which lines rhyme."
            : "Checking your lines…"}
        </p>
      </section>
    );
  }

  const { summary } = model;
  const blocks = verseBlocks(model);
  const isolatedLetter =
    isolatedGroup === null
      ? null
      : (model.lines.find((line) => line.rhymeGroup === isolatedGroup)
          ?.schemeLetter ?? null);

  // Bar starts + bracket joins are properties of the whole sequence,
  // computed once here so rows stay pure.
  const barStarts = new Set<number>();
  {
    let lastBar = -1;
    model.lines.forEach((line, position) => {
      if (!line.isBlank && line.startBar !== lastBar) {
        barStarts.add(position);
        lastBar = line.startBar;
      }
    });
  }

  let rendered = 0;
  const renderedBlocks: { block: VerseBlock; lines: FlowLine[] }[] = [];
  for (const block of blocks) {
    if (rendered >= visibleLines) break;
    const lines = block.lines.slice(0, visibleLines - rendered);
    rendered += lines.length;
    renderedBlocks.push({ block, lines });
  }
  const hiddenLines = summary.nonBlankLines - rendered;

  return (
    <section className="vp-flow vp-anim-panel-in" aria-label={title}>
      {!hideSummary && (
        <div className="vp-flow__header">
          <h3 className="vp-flow__title">{title}</h3>
          {summary.rhymeScheme && (
            <span
              className="vp-flow__scheme"
              title="Rhyme pattern: lines with the same letter rhyme; – means no rhyme"
            >
              Rhyme pattern:{" "}
              <span className="vp-flow__scheme-letters">
                {model.lines
                  .filter((line) => !line.isBlank)
                  .map((line) => (
                    <span
                      key={line.index}
                      style={{ color: rhymeColor(line) }}
                    >
                      {line.schemeLetter || "-"}
                    </span>
                  ))}
              </span>
            </span>
          )}
          <span className="vp-flow__summary">
            {summary.totalBars} bar{summary.totalBars === 1 ? "" : "s"} ·
            about {summary.avgSyllablesPerLine} syllables a line ·{" "}
            {Math.round(summary.rhymedLineRatio * 100)}% of lines rhyme
          </span>
          <span className="vp-flow__note">
            Lines with the same letter and color rhyme with each other —
            tap a letter in the margin to isolate its family. The dots
            under a line show its stressed syllables — a bigger dot is a
            stronger stress.
          </span>
          {(!summary.dictionaryLoaded || summary.estimatedLines > 0) && (
            <span className="vp-flow__note">
              {!summary.dictionaryLoaded
                ? "The pronunciation dictionary isn’t loaded, so syllable counts are estimates and stress isn’t shown."
                : `${summary.estimatedLines} line${summary.estimatedLines === 1 ? "" : "s"} estimated, because some words aren’t in the dictionary.`}
            </span>
          )}
          {internal && internal.totalTokenCount > 0 && (
            <span className="vp-flow__note">
              {internal.families.length > 0
                ? `${internal.families.length} ${internal.families.length === 1 ? "group" : "groups"} of rhyming words inside lines ${internal.families.length === 1 ? "is" : "are"} underlined. `
                : "No rhymes inside lines found. "}
              Checked {internal.knownTokenCount} of {internal.totalTokenCount}{" "}
              words — the ones with a known pronunciation (
              {dictionaryState === "loaded"
                ? "dictionary, built-in slang, and words you taught"
                : dictionaryState === "loading"
                  ? "built-in slang and words you taught so far; the dictionary is still loading"
                  : "built-in slang and words you taught; the dictionary isn’t available in this build"}
              ). The rest are never guessed.
              {internal.truncated
                ? " This is a long document, so only part of it was checked."
                : ""}
            </span>
          )}
          {isolatedLetter && (
            <button
              type="button"
              className="vp-flow__isolate-clear"
              onClick={() => setIsolatedGroup(null)}
            >
              Showing family {isolatedLetter} — show all lines
            </button>
          )}
        </div>
      )}
      {hideSummary && isolatedLetter && (
        <button
          type="button"
          className="vp-flow__isolate-clear"
          onClick={() => setIsolatedGroup(null)}
        >
          Showing family {isolatedLetter} — show all lines
        </button>
      )}
      <div className="vp-flow__blocks">
        {renderedBlocks.map(({ block, lines }) => {
          const first = block.lines[0];
          const last = block.lines[block.lines.length - 1];
          return (
            <section
              key={block.startPosition}
              className="vp-flow__block"
              aria-label={
                blocks.length > 1
                  ? `Verse block, lines ${first.index + 1} to ${last.index + 1}`
                  : undefined
              }
            >
              {blocks.length > 1 && (
                <p className="vp-flow__block-tally" aria-hidden="true">
                  LINES {first.index + 1}–{last.index + 1} · BARS{" "}
                  {first.startBar + 1}–{last.startBar + last.barsSpanned} ·{" "}
                  {block.lines
                    .map((line) => line.schemeLetter || "-")
                    .join("")}
                </p>
              )}
              <div className="vp-flow__lines">
                {lines.map((line, offset) => {
                  const position = block.startPosition + offset;
                  const prev = model.lines[position - 1];
                  const next = model.lines[position + 1];
                  return (
                    <FlowRow
                      key={line.index}
                      line={line}
                      position={position}
                      isBarStart={barStarts.has(position)}
                      bracketStart={
                        !prev ||
                        prev.isBlank ||
                        prev.rhymeGroup !== line.rhymeGroup
                      }
                      bracketEnd={
                        !next ||
                        next.isBlank ||
                        next.rhymeGroup !== line.rhymeGroup
                      }
                      dimmed={
                        isolatedGroup !== null &&
                        line.rhymeGroup !== isolatedGroup
                      }
                      isolated={
                        isolatedGroup !== null &&
                        line.rhymeGroup === isolatedGroup
                      }
                      onLineTap={rowLineTap}
                      onIsolate={onIsolate}
                      internalTokens={internal?.tokensByLine[position]}
                      internal={internal}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      {hiddenLines > 0 && (
        <button
          type="button"
          className="vp-flow__more"
          onClick={() => setVisibleLines((count) => count + LINE_PAGE)}
        >
          Show more lines ({hiddenLines} more)
        </button>
      )}
    </section>
  );
}
