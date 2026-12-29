/* ToolsHub binder tab: rhyme (family: sound). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { assignFamilies, buildLegend, detectScheme, paletteSlots } from "../../../editor/rhymeColor";
import type { RhymePaletteId, RhymeSpanInput, RhymeTheme } from "../../../editor/rhymeColor";
import { buildRhymeSchemeOverlayForLines, rhymeSchemeChip } from "../../../editor/rhymeScheme";
import type { SchemeResetMode } from "../../../editor/rhymeScheme";
import { analyzeSoundDepth, consonantClassOfSound, getConsonantClass, getSoundVowel } from "../../../engine/soundDepth";
import type { SoundPatternResult } from "../../../engine/soundDepth";
import { estimateSyllables, wordsOf } from "../../../engine/prosody";
import { estimateRhymeKey, parsePoem } from "../../../journal/poemForms";
import { dictionaryPronunciationProvider, loadDictionaryPronunciations, seedPronunciationProvider } from "../../../wordlab/internal";
import type { DictionaryPronunciations } from "../../../wordlab/internal";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { cachedAnalysis } from "../analysisCache";
import { buildHeatCells, heatStepLabel, isolateOpacity } from "../rhymeHeat";
import type { HeatCell } from "../rhymeHeat";
import { PercentBar, SectionHeading, StatCard, WAVE15_ROW_CAP, copyText, percentText, wave15Copy } from "../shared";

/* ------------------------------------------------------------------ */
/* Rhyme scheme                                                        */
/* ------------------------------------------------------------------ */

const PALETTES: readonly { id: RhymePaletteId; name: string; explanation: string }[] = [
  { id: "okabe-ito", name: "Clear colors", explanation: "Colors chosen to stay apart for most kinds of color vision." },
  { id: "tol-muted", name: "Soft colors", explanation: "Quieter colors, still kept apart from each other." },
  { id: "mono-amber", name: "One color", explanation: "Every family is amber; the letter and line pattern tell them apart." },
];

const PATTERN_LABELS: Record<string, string> = {
  solid: "solid line", dashed: "dashed line", dotted: "dotted line",
  double: "double line", wavy: "wavy line", "dash-dot": "dash-dot line",
  "solid-tick": "ticked line",
};

const PATTERN_CSS: Record<string, string> = {
  solid: "solid", dashed: "dashed", dotted: "dotted", double: "double",
  wavy: "wavy", "dash-dot": "dashed", "solid-tick": "solid",
};

function currentRhymeTheme(): RhymeTheme {
  if (typeof document !== "undefined") {
    const theme = document.documentElement.dataset.vpTheme;
    if (theme === "paper") return "light";
    if (theme === "graphite" || theme === "contrast") return "dark";
  }
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

const RHYME_LINE_CAP = 200;

/**
 * Scheme letters by stanza (src/editor/rhymeScheme.ts): every line
 * ending gets a letter from the same spelling estimate the families
 * above use, so the pattern's shape stays visible — a repeated
 * letter rhymes, a letter used once has no partner yet, and a dash
 * means no ending word could be read. Letters restart at A in each
 * stanza by default (traditional notation); continuous keeps one
 * letter per family across the whole piece. No slant prime is
 * claimed here: spelling alone cannot tell a slant rhyme from a
 * near one, so that mark waits for the editor's phonetic analyzer.
 */
function SchemeLetters(props: { documentText: string }): JSX.Element {
  const [reset, setReset] = useState<SchemeResetMode>("stanza");
  const [status, setStatus] = useState("");

  const view = useMemo(() => {
    const rawLines = props.documentText.split(/\r\n|\r|\n/);
    while (rawLines.length > 0 && rawLines[rawLines.length - 1].trim() === "") {
      rawLines.pop();
    }
    const lines = rawLines.slice(0, RHYME_LINE_CAP);
    const spans: RhymeSpanInput[] = [];
    lines.forEach((text, index) => {
      const words = text.toLowerCase().match(/[a-z][a-z']*/g);
      const endWord = words?.[words.length - 1]?.replace(/'+$/, "") ?? "";
      const key = endWord ? estimateRhymeKey(endWord) : "";
      if (!key) return;
      const start = text.toLowerCase().lastIndexOf(endWord);
      spans.push({
        line: index,
        startChar: Math.max(0, start),
        endChar: Math.max(0, start) + endWord.length,
        wordStart: Math.max(0, start),
        wordEnd: Math.max(0, start) + endWord.length,
        familyId: key,
        kind: "near",
        position: "end",
        estimated: true,
        word: endWord,
      });
    });
    const overlay = buildRhymeSchemeOverlayForLines(lines, spans, { reset });
    return { overlay, totalRawLines: rawLines.length, shownRawLines: lines.length };
  }, [props.documentText, reset]);

  const { overlay } = view;
  const stanzas = overlay.stanzas.filter((stanza) => stanza.lineCount > 0);
  const singletonLines = overlay.lines.filter(
    (line) => line.status === "singleton",
  ).length;

  const copyScheme = () => {
    const text = stanzas
      .map((stanza, index) =>
        stanzas.length > 1
          ? `Stanza ${index + 1}: ${stanza.displayScheme}`
          : stanza.displayScheme)
      .join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Scheme letters copied. Paste them wherever you keep form notes."
        : `Copy did not work on this device. The letters are: ${overlay.displayScheme || "–"}`));
  };

  return (
    <div className="vp-tools-stack vp-tools-wave10-section">
      <SectionHeading
        title="Scheme letters by stanza"
        explanation={
          "One letter per line ending, in order. A repeated letter " +
          "rhymes; a letter used once has no rhyming partner yet; a " +
          "dash means no ending word could be read. Blank lines start " +
          "a new stanza. Spelling estimate — check it with your ear."
        }
      />
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-scheme-reset-label">
          How letters carry across stanzas
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-scheme-reset-label"
        >
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={reset === "stanza"}
            onClick={() => setReset("stanza")}
          >
            <span className="vp-tools-choice__name">Restart each stanza</span>
            <span className="vp-tools-choice__text">
              Traditional notation: letters start again at A after every
              blank line, so each stanza reads on its own.
            </span>
          </button>
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={reset === "continuous"}
            onClick={() => setReset("continuous")}
          >
            <span className="vp-tools-choice__name">Keep letters throughout</span>
            <span className="vp-tools-choice__text">
              One letter sequence for the whole piece: a family keeps its
              letter wherever it returns, as in a sonnet.
            </span>
          </button>
        </div>
      </div>

      <p
        className="vp-tools-big vp-tools-scheme-letters"
        aria-label={`Scheme letters: ${overlay.displayScheme || "none"}`}
      >
        {overlay.displayScheme || "–"}
      </p>
      <p className="vp-tools-note">
        {rhymeSchemeChip(overlay)}. {overlay.rhymedLines}{" "}
        {overlay.rhymedLines === 1 ? "line rhymes" : "lines rhyme"} with
        another line; {singletonLines}{" "}
        {singletonLines === 1 ? "ending stands" : "endings stand"} alone
        so far
        {overlay.unmatchedLines > 0
          ? `; ${overlay.unmatchedLines} ${overlay.unmatchedLines === 1 ? "line has" : "lines have"} no readable ending word`
          : ""}
        .
        {view.totalRawLines > view.shownRawLines
          ? ` Showing the first ${view.shownRawLines} of ${view.totalRawLines} lines, blank lines included.`
          : ""}
      </p>

      <ol className="vp-tools-list">
        {stanzas.map((stanza, index) => (
          <li key={stanza.index} className="vp-tools-row">
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">
                {stanzas.length > 1 ? `Stanza ${index + 1}: ` : "Scheme: "}
                <span className="vp-tools-scheme-letters">
                  {stanza.displayScheme || "–"}
                </span>
              </span>
              <span className="vp-tools-row__text">
                {stanza.lineCount}{" "}
                {stanza.lineCount === 1 ? "line" : "lines"} ·{" "}
                {stanza.familyCount}{" "}
                {stanza.familyCount === 1 ? "family" : "families"} ·{" "}
                {stanza.rhymedLines} rhymed
                {stanza.unmatchedLines > 0
                  ? ` · ${stanza.unmatchedLines} with no readable ending`
                  : ""}
                {stanza.form ? ` · often called ${stanza.form}` : ""}
              </span>
            </div>
          </li>
        ))}
      </ol>

      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={copyScheme}
      >
        Copy scheme letters
      </button>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </div>
  );
}

/**
 * Margin gutter cell for one preview line (plan §2.3): ink-density
 * step 0–4 in the line's dominant family colour, scheme letter
 * beside the cell. Colour is never the sole cue — the letter, the
 * family pattern on the cell border, the filled tick count, and
 * the ink block's size all carry the same reading in grayscale.
 * Inline styles only: this lane owns no stylesheet.
 */
function HeatGutter(props: { cell: HeatCell }): JSX.Element {
  const { cell } = props;
  const ink = cell.color ?? "var(--vp-color-text)";
  return (
    <span
      style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}
      aria-label={
        cell.letter === "–"
          ? `No rhyme family, ${heatStepLabel(cell.step)}`
          : `Rhyme family ${cell.letter}, ${heatStepLabel(cell.step)}`
      }
      role="img"
    >
      <span
        aria-hidden={true}
        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}
      >
        <span
          style={{
            width: 24,
            height: 24,
            boxSizing: "border-box",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 4,
            borderWidth: cell.pattern === "double" ? 3 : 2,
            borderStyle: (PATTERN_CSS[cell.pattern ?? "solid"] ?? "solid") as React.CSSProperties["borderStyle"],
            borderColor: cell.step === 0 ? "var(--vp-color-border-strong)" : ink,
          }}
        >
          {cell.step > 0 && (
            <span
              style={{
                width: `${Math.round(cell.cellScale * 100)}%`,
                height: `${Math.round(cell.cellScale * 100)}%`,
                borderRadius: 2,
                background: ink,
                opacity: cell.inkAlpha,
              }}
            />
          )}
        </span>
        <span style={{ display: "flex", gap: 2 }}>
          {[0, 1, 2, 3].map((tick) => (
            <span
              key={tick}
              style={{
                width: 4,
                height: 4,
                borderRadius: 1,
                boxSizing: "border-box",
                border: "1px solid var(--vp-color-border-strong)",
                background: tick < cell.ticks ? "var(--vp-color-text)" : "transparent",
              }}
            />
          ))}
        </span>
      </span>
      <span
        aria-hidden={true}
        style={{
          minWidth: 18,
          textAlign: "center",
          fontFamily: "var(--vp-font-mono, monospace)",
          fontSize: "var(--vp-text-base)",
          fontWeight: 800,
          color: cell.step === 0 ? "var(--vp-color-muted)" : ink,
        }}
      >
        {cell.letter}
      </span>
    </span>
  );
}

function RhymeScheme(props: { documentText: string }): JSX.Element {
  const [palette, setPalette] = useState<RhymePaletteId>("okabe-ito");
  const [isolatedFamilyId, setIsolatedFamilyId] = useState<string | null>(null);
  const theme = useMemo(currentRhymeTheme, []);

  const view = useMemo(() => {
    const parsed = parsePoem(props.documentText);
    const lines = parsed.lines.slice(0, RHYME_LINE_CAP);
    const keyCounts = new Map<string, number>();
    for (const line of lines) {
      const key = estimateRhymeKey(line.endWord);
      if (key) keyCounts.set(key, (keyCounts.get(key) ?? 0) + 1);
    }
    const spans: RhymeSpanInput[] = [];
    for (const line of lines) {
      const key = estimateRhymeKey(line.endWord);
      if (!key || (keyCounts.get(key) ?? 0) < 2) continue;
      const start = line.text.toLowerCase().lastIndexOf(line.endWord);
      spans.push({
        line: line.index,
        startChar: Math.max(0, start),
        endChar: Math.max(0, start) + line.endWord.length,
        wordStart: Math.max(0, start),
        wordEnd: Math.max(0, start) + line.endWord.length,
        familyId: key,
        kind: "near",
        position: "end",
        estimated: true,
        word: line.endWord,
      });
    }
    const assignments = assignFamilies(spans);
    const scheme = detectScheme(spans, { assignments, lineCount: lines.length });
    const legend = buildLegend(spans, assignments, { palette, theme });
    const slots = paletteSlots(palette, theme);
    const assignmentByFamily = new Map(assignments.map((a) => [a.familyId, a]));
    const spanByLine = new Map(spans.map((span) => [span.line, span]));
    // Density gutter cells (plan §2.3), capped with the preview at
    // RHYME_LINE_CAP lines and cached by text+palette+theme, so
    // reopening the tab or toggling isolate never recomputes them.
    // Density counts the rhyming ending's estimated syllables
    // against the line's estimated syllables — end rhyme only,
    // because that is what this tab's spans read.
    const heatCells = cachedAnalysis(
      `rhyme-heat:${palette}:${theme}`,
      props.documentText,
      () => {
        const familyStyle = new Map(
          legend.map((entry) => [
            entry.familyId,
            { color: entry.color, pattern: entry.pattern },
          ]),
        );
        return buildHeatCells(
          lines.map((line) => {
            const span = spanByLine.get(line.index);
            return {
              line: line.index,
              totalSyllables: wordsOf(line.text).reduce(
                (sum, word) => sum + estimateSyllables(word),
                0,
              ),
              spans: span
                ? [{ ...span, syllables: Math.max(1, estimateSyllables(line.endWord)) }]
                : [],
              letter: scheme.letters[line.index] ?? "–",
              familyStyle,
            };
          }),
        );
      },
    );
    const heatByLine = new Map(heatCells.map((cell) => [cell.line, cell]));
    return { lines, totalLines: parsed.lines.length, spans, spanByLine, scheme, legend, slots, assignmentByFamily, heatByLine };
  }, [props.documentText, palette, theme]);

  if (view.totalLines === 0) {
    return (
      <div className="vp-tools-stack">
        <SectionHeading
          title="No lines yet"
          explanation="Write a few lines first. Each line ending that rhymes with another gets the same letter and color here."
        />
      </div>
    );
  }

  // An isolate whose family an edit removed simply stops applying.
  const isolated = isolatedFamilyId !== null &&
      view.legend.some((entry) => entry.familyId === isolatedFamilyId)
    ? isolatedFamilyId
    : null;
  const isolatedEntry = isolated === null
    ? null
    : view.legend.find((entry) => entry.familyId === isolated) ?? null;

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Your rhyme scheme"
        explanation="Lines that share a letter end in a rhyming sound. This is a spelling estimate, so check it with your ear."
      />
      <p className="vp-tools-big" aria-label={`Scheme letters: ${view.scheme.grouped || "none"}`}>
        {view.scheme.grouped || "–"}
      </p>
      <p className="vp-tools-note">
        {view.scheme.form
          ? `This pattern is often called ${view.scheme.form}. `
          : "No standard pattern name fits this yet. "}
        {view.scheme.rhymedLines} of {view.lines.length} lines rhyme with
        another line, in {view.scheme.familyCount}{" "}
        {view.scheme.familyCount === 1 ? "family" : "families"}.
        {view.totalLines > view.lines.length
          ? ` Showing the first ${view.lines.length} of ${view.totalLines} lines.`
          : ""}
      </p>

      <SchemeLetters documentText={props.documentText} />

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-palette-label">Family colors</span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-palette-label">
          {PALETTES.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={palette === option.id}
              onClick={() => setPalette(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <SectionHeading
        title="Rhyme families"
        explanation="Each family is named by letter, color, and line pattern, so color is never the only clue. Tap a family to isolate it in the line preview below — its lines stay at full ink and the rest dim. Tap it again to show every line."
      />
      {isolatedEntry !== null && (
        <>
          <p className="vp-tools-status" role="status">
            Family {isolatedEntry.letter} isolated in the line preview;
            other lines are dimmed, not removed.
          </p>
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => setIsolatedFamilyId(null)}
          >
            Show all families
          </button>
        </>
      )}
      {view.legend.length === 0 ? (
        <p className="vp-tools-note">
          No two line endings rhyme yet. When they do, each family will be
          listed here with its words.
        </p>
      ) : (
        <ul className="vp-tools-list">
          {view.legend.map((entry) => {
            const slot = entry.slot === null ? null : view.slots[entry.slot];
            const isIsolated = isolated === entry.familyId;
            return (
              <li key={entry.familyId}>
              <button
                type="button"
                className="vp-tools-row"
                aria-pressed={isIsolated}
                aria-label={
                  isIsolated
                    ? `Family ${entry.letter} isolated. Tap to show all families.`
                    : `Isolate family ${entry.letter} in the line preview`
                }
                onClick={() =>
                  setIsolatedFamilyId(isIsolated ? null : entry.familyId)}
                style={{
                  width: "100%",
                  font: "inherit",
                  textAlign: "left",
                  cursor: "pointer",
                  minHeight: 48,
                  ...(isIsolated
                    ? { boxShadow: `inset 0 0 0 2px ${entry.color ?? "var(--vp-color-text)"}` }
                    : {}),
                }}
              >
                <span
                  className="vp-tools-letter"
                  style={entry.color ? { borderColor: entry.color } : undefined}
                  aria-hidden={true}
                >
                  {entry.letter}
                </span>
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    Family {entry.letter}
                    {slot ? ` — ${slot.name}, ${PATTERN_LABELS[entry.pattern] ?? entry.pattern}` : " — no color left, letter only"}
                  </span>
                  <span className="vp-tools-row__text">
                    {entry.examples.join(", ")} · {entry.totalCount}{" "}
                    {entry.totalCount === 1 ? "line" : "lines"}
                    {isIsolated ? " · isolated — tap to show all" : " · tap to isolate"}
                  </span>
                </div>
              </button>
              </li>
            );
          })}
        </ul>
      )}

      <SectionHeading
        title="Line by line"
        explanation="The margin cell shows how much of each line rhymes: ink density from step 0 (hollow, no rhyming ending counted) to step 4, in the line's family color, with the scheme letter beside it and one filled tick per step — so the strip still reads without color. Density counts the rhyming ending's estimated syllables against the line's estimated syllables; internal rhymes are not counted here. A dash means that ending does not rhyme with any other line yet."
      />
      <ol className="vp-tools-list">
        {view.lines.map((line) => {
          const letter = view.scheme.letters[line.index] ?? "–";
          const span = view.spanByLine.get(line.index);
          const cell = view.heatByLine.get(line.index);
          const assignment = span?.familyId != null
            ? view.assignmentByFamily.get(String(span.familyId))
            : undefined;
          const slot = assignment && assignment.slot !== null
            ? view.slots[assignment.slot]
            : null;
          const endStart = line.endWord
            ? line.text.toLowerCase().lastIndexOf(line.endWord)
            : -1;
          return (
            <li
              key={line.index}
              className="vp-tools-row"
              style={{ opacity: isolateOpacity(isolated, cell?.familyId ?? null) }}
            >
              {cell ? (
                <HeatGutter cell={cell} />
              ) : (
                <span className="vp-tools-letter" aria-hidden={true}>{letter}</span>
              )}
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name vp-tools-line-text">
                  {endStart > 0 ? line.text.slice(0, endStart) : ""}
                  {endStart >= 0 ? (
                    <span
                      className="vp-tools-end-word"
                      style={slot ? {
                        color: slot.hex,
                        textDecorationStyle: (PATTERN_CSS[assignment?.pattern ?? "solid"] ?? "solid") as React.CSSProperties["textDecorationStyle"],
                      } : undefined}
                    >
                      {line.text.slice(endStart)}
                    </span>
                  ) : line.text}
                </span>
                <span className="vp-tools-row__text">
                  Line {line.index + 1}
                  {letter !== "–" && slot
                    ? ` · family ${letter}, ${slot.name}, ${PATTERN_LABELS[assignment?.pattern ?? "solid"] ?? assignment?.pattern}`
                    : " · no rhyming partner yet"}
                  {cell ? ` · ${heatStepLabel(cell.step)}` : ""}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------------- Sound patterns (soundDepth) ---------------- */

type SoundView = "all" | "alliteration" | "assonance" | "consonance" | "texture";

const SOUND_VIEWS: readonly { id: SoundView; name: string; explanation: string }[] = [
  { id: "all", name: "All sound readings", explanation: "Alliteration, assonance, consonance, and texture one after another." },
  { id: "alliteration", name: "Alliteration", explanation: "Repeated opening sounds: clusters inside a line and chains across nearby words." },
  { id: "assonance", name: "Assonance", explanation: "Repeated vowel sounds: each word's main vowel, and every vowel in every syllable." },
  { id: "consonance", name: "Consonance", explanation: "Repeated consonants anywhere in a word, shared final consonants, and hiss-and-hush sounds." },
  { id: "texture", name: "Sound texture", explanation: "What the passage is built from: consonant classes, voicing, and vowel placement." },
];

const SOUND_LINE_CAP = 400;

function soundLabel(sound: string): string {
  const vowel = getSoundVowel(sound);
  if (vowel) return `${sound} (as in “${vowel.exampleWord}”)`;
  const classId = consonantClassOfSound(sound);
  const className = classId ? getConsonantClass(classId)?.name : null;
  return className ? `${sound} (${className.toLowerCase()})` : sound;
}

function SoundPatternRows(props: {
  title: string;
  explanation: string;
  result: SoundPatternResult;
}): JSX.Element {
  const { result } = props;
  return (
    <>
      <SectionHeading title={props.title} explanation={props.explanation} />
      {result.countedWordCount === 0 ? (
        <p className="vp-tools-note">No counted words yet, so no sounds are described here.</p>
      ) : (
        <>
          <p className="vp-tools-note">
            {result.countedWordCount} counted words across {result.writtenLineCount}{" "}
            written lines; {result.distinctSoundCount} different sounds. Clusters
            appear in {result.linesWithClusterCount} of {result.writtenLineCount}{" "}
            lines ({percentText(result.linesWithClusterShare)}); {result.chainCount}{" "}
            chains in total.
          </p>
          <ul className="vp-tools-list">
            {result.distribution.slice(0, WAVE15_ROW_CAP).map((entry) => (
              <li key={entry.sound} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {soundLabel(entry.sound)} — in {entry.wordCount} counted{" "}
                  {entry.wordCount === 1 ? "word" : "words"} ({percentText(entry.wordShare)})
                </span>
                <span className="vp-tools-row__text">
                  {entry.occurrences} {entry.occurrences === 1 ? "occurrence" : "occurrences"} ·{" "}
                  {entry.distinctWordCount} different words · {entry.lineCount}{" "}
                  {entry.lineCount === 1 ? "line" : "lines"}
                  {entry.returnCount > 0
                    ? ` · returns ${entry.returnCount} ${entry.returnCount === 1 ? "time" : "times"} after a line without it`
                    : ""}
                </span>
                <PercentBar
                  percent={entry.wordShare * 100}
                  label={`${entry.sound} appears in ${percentText(entry.wordShare)} of counted words`}
                />
              </li>
            ))}
          </ul>
          {result.distribution.length > WAVE15_ROW_CAP && (
            <p className="vp-tools-note">
              {result.distribution.length - WAVE15_ROW_CAP} more sounds with smaller counts are not listed.
            </p>
          )}
          {result.longestChains.length > 0 && (
            <>
              <SectionHeading
                title="Longest chains"
                explanation="Runs of nearby counted words sharing the sound, longest first. A chain is a fact about distribution, not a target."
              />
              <ul className="vp-tools-list">
                {result.longestChains.slice(0, 8).map((chain, index) => (
                  <li key={`${chain.lineIndex}-${chain.sound}-${index}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Line {chain.lineIndex + 1} · {soundLabel(chain.sound)} · {chain.length} words
                      </span>
                      <span className="vp-tools-row__text">{chain.words.join(", ")}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.clusters.length > 0 && (
            <>
              <SectionHeading
                title="Line clusters"
                explanation="Lines where the sound gathers in several counted words at once."
              />
              <ul className="vp-tools-list">
                {[...result.clusters]
                  .sort((a, b) => b.count - a.count || a.lineIndex - b.lineIndex)
                  .slice(0, 8)
                  .map((cluster, index) => (
                    <li key={`${cluster.lineIndex}-${cluster.sound}-${index}`} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          Line {cluster.lineIndex + 1} · {soundLabel(cluster.sound)} ·{" "}
                          {cluster.count} words ({percentText(cluster.shareOfLine)} of the line)
                        </span>
                        <span className="vp-tools-row__text">{cluster.words.join(", ")}</span>
                      </div>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}

function SoundSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<SoundView>("all");
  const [includeFunctionWords, setIncludeFunctionWords] = useState(false);
  const [dictionary, setDictionary] =
    useState<DictionaryPronunciations | null>(null);
  const [dictionaryState, setDictionaryState] = useState<
    "idle" | "loading" | "loaded" | "unavailable"
  >("idle");
  const [status, setStatus] = useState("");

  const lines = useMemo(() => {
    const raw = props.documentText.split(/\r\n|\r|\n/);
    while (raw.length > 0 && raw[raw.length - 1].trim() === "") raw.pop();
    return {
      read: raw.slice(0, SOUND_LINE_CAP),
      total: raw.length,
      capped: raw.length > SOUND_LINE_CAP,
    };
  }, [props.documentText]);

  const analysis = useMemo(
    () => analyzeSoundDepth({
      lines: lines.read,
      includeFunctionWords,
      pronunciationProvider: dictionary !== null
        ? dictionaryPronunciationProvider(dictionary)
        : seedPronunciationProvider(),
    }),
    [lines.read, includeFunctionWords, dictionary],
  );

  const loadDictionary = () => {
    setDictionaryState("loading");
    setStatus("Loading the pronunciation dictionary…");
    void loadDictionaryPronunciations().then((result) => {
      if (result.loaded && result.dictionary !== null) {
        setDictionary(result.dictionary);
        setDictionaryState("loaded");
        setStatus(
          `Pronunciation dictionary loaded (${result.wordCount} words). ` +
          "Sounds now read dictionary pronunciations under the slang seed; " +
          "words in neither are still estimated from spelling and labeled so.",
        );
      } else {
        setDictionaryState("unavailable");
        setStatus(
          "The pronunciation dictionary is not available in this build, " +
          "so sounds keep reading the slang seed, with the rest estimated from spelling.",
        );
      }
    });
  };

  const show = (id: Exclude<SoundView, "all">): boolean =>
    view === "all" || view === id;
  const { alliteration, assonance, consonance, texture } = analysis;

  return (
    <section
      className="vp-tools-stack vp-tools-wave15-section"
      aria-label="Sound patterns"
    >
      <SectionHeading
        title="Sound patterns: alliteration, assonance, consonance"
        explanation="How the sounds repeat and gather in your lines. Sound lives in a performance, not in spelling: words with a known pronunciation are read from it, and the rest are estimated from spelling — the summary says how much rests on each. Dense patterning and plain speech-like writing are both described as what they are."
      />
      {lines.capped && (
        <p className="vp-tools-note">
          Reading the first {SOUND_LINE_CAP} of {lines.total} lines so the sheet stays fast.
        </p>
      )}
      {analysis.summary.map((line) => (
        <p key={line} className="vp-tools-note">{line}</p>
      ))}

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-sound-view-label">
          Which sound reading to show
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-sound-view-label">
          {SOUND_VIEWS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={view === option.id}
              onClick={() => setView(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="vp-tools-choice"
        aria-pressed={includeFunctionWords}
        onClick={() => setIncludeFunctionWords((value) => !value)}
      >
        <span className="vp-tools-choice__name">
          Count small connecting words: {includeFunctionWords ? "on" : "off"}
        </span>
        <span className="vp-tools-choice__text">
          Words like “the”, “and”, and “of”. Off, the readings follow the
          content words a voice leans on; on, every word counts.
        </span>
      </button>

      {dictionaryState !== "loaded" && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          disabled={dictionaryState === "loading"}
          onClick={loadDictionary}
        >
          {dictionaryState === "loading"
            ? "Loading pronunciation dictionary…"
            : "Load pronunciation dictionary for truer sounds"}
        </button>
      )}
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {show("alliteration") && (
        <>
          <SoundPatternRows
            title="Alliteration — opening sounds"
            explanation={`Which sounds your counted words open on. ${alliteration.vowelOpeningWordCount} counted words open on a vowel (${percentText(alliteration.vowelOpeningShare)}).`}
            result={alliteration}
          />
          {alliteration.repeatedOnsets.length > 0 && (
            <>
              <SectionHeading
                title="Repeated opening clusters"
                explanation="Full opening clusters — like “str-” or “bl-” — repeated inside one line."
              />
              <ul className="vp-tools-list">
                {alliteration.repeatedOnsets.slice(0, 8).map((onset, index) => (
                  <li key={`${onset.lineIndex}-${onset.onset}-${index}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Line {onset.lineIndex + 1} · {onset.onset} · {onset.count} words
                      </span>
                      <span className="vp-tools-row__text">{onset.words.join(", ")}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {show("assonance") && (
        <>
          <SoundPatternRows
            title="Assonance — main vowels"
            explanation="Each counted word's main vowel: the stressed vowel where a pronunciation is known, the first vowel sound where spelling is read."
            result={assonance}
          />
          {assonance.allVowelDistribution.length > 0 && (
            <>
              <SectionHeading
                title="Every vowel, every syllable"
                explanation={`${assonance.vowelOccurrenceCount} vowel sounds in total across counted words.`}
              />
              <div className="vp-tools-chiprow">
                {assonance.allVowelDistribution.slice(0, WAVE15_ROW_CAP).map((entry) => (
                  <span key={entry.sound} className="vp-tools-tag">
                    {soundLabel(entry.sound)}: {entry.occurrences} sounds, in {entry.wordCount} words
                  </span>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {show("consonance") && (
        <>
          <SoundPatternRows
            title="Consonance — consonants anywhere"
            explanation="Repeated consonant sounds inside words, not only at the opening."
            result={consonance}
          />
          <SectionHeading
            title="Shared final consonants"
            explanation="How counted words close: the same final consonant gathering across a line."
          />
          {consonance.finalConsonant.distribution.length === 0 ? (
            <p className="vp-tools-note">No counted word closes on a consonant yet.</p>
          ) : (
            <div className="vp-tools-chiprow">
              {consonance.finalConsonant.distribution.slice(0, WAVE15_ROW_CAP).map((entry) => (
                <span key={entry.sound} className="vp-tools-tag">
                  ends on {soundLabel(entry.sound)}: {entry.wordCount} words ({percentText(entry.wordShare)})
                </span>
              ))}
            </div>
          )}
          <SectionHeading
            title="Sibilance — hiss and hush"
            explanation="The S, Z, SH, ZH, CH, and JH family, counted line by line."
          />
          <p className="vp-tools-note">
            {consonance.sibilance.sibilantCount} sibilant sounds of{" "}
            {consonance.sibilance.consonantCount} consonant sounds (
            {percentText(consonance.sibilance.share)}).
            {consonance.sibilance.mostSibilantLineIndexes.length > 0
              ? ` Densest in line${consonance.sibilance.mostSibilantLineIndexes.length === 1 ? "" : "s"} ${consonance.sibilance.mostSibilantLineIndexes.map((index) => index + 1).join(", ")}.`
              : ""}
          </p>
          {consonance.sibilance.linesByShare.length > 0 && (
            <ul className="vp-tools-list">
              {consonance.sibilance.linesByShare.slice(0, 6).map((line) => (
                <li key={line.lineIndex} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    Line {line.lineIndex + 1} — {line.sibilantCount} sibilants of{" "}
                    {line.consonantCount} consonants ({percentText(line.share)})
                  </span>
                  <span className="vp-tools-row__text">{line.words.join(", ")}</span>
                  <PercentBar
                    percent={line.share * 100}
                    label={`Line ${line.lineIndex + 1} sibilants are ${percentText(line.share)} of its consonants`}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {show("texture") && (
        <>
          <SectionHeading
            title="Sound texture"
            explanation="The consonant classes, voicing balance, and vowel placement the passage is built from."
          />
          {texture.consonantCount === 0 && texture.vowelCount === 0 ? (
            <p className="vp-tools-note">No counted sounds yet.</p>
          ) : (
            <>
              <div className="vp-tools-stats">
                <StatCard
                  name="Consonant sounds"
                  value={String(texture.consonantCount)}
                  explanation={`${texture.voicedCount} voiced, ${texture.voicelessCount} voiceless; voiced share ${percentText(texture.voicedShare)}.`}
                />
                <StatCard
                  name="Vowel sounds"
                  value={String(texture.vowelCount)}
                  explanation={`${texture.diphthongCount} gliding vowels (diphthongs), ${percentText(texture.diphthongShare)} of vowel sounds.`}
                />
              </div>
              <ul className="vp-tools-list">
                {texture.classes.map((entry) => (
                  <li key={entry.classId} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">
                      {entry.name} — {entry.count} sounds ({percentText(entry.share)})
                    </span>
                    <span className="vp-tools-row__text">
                      {getConsonantClass(entry.classId)?.description ?? ""}
                    </span>
                    <PercentBar
                      percent={entry.share * 100}
                      label={`${entry.name} sounds are ${percentText(entry.share)} of consonant sounds`}
                    />
                  </li>
                ))}
              </ul>
              <div className="vp-tools-chiprow">
                {texture.vowelHeights.map((entry) => (
                  <span key={`height-${entry.placement}`} className="vp-tools-tag">
                    {entry.placement} vowels: {entry.count} ({percentText(entry.share)})
                  </span>
                ))}
                {texture.vowelBackness.map((entry) => (
                  <span key={`back-${entry.placement}`} className="vp-tools-tag">
                    {entry.placement} vowels: {entry.count} ({percentText(entry.share)})
                  </span>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          analysis.summary.join("\n"),
          "Sound summary copied as plain text.",
          setStatus,
        )}
      >
        Copy sound summary
      </button>
      {analysis.notes.map((note) => (
        <p key={note} className="vp-tools-note">{note}</p>
      ))}
      <p className="vp-tools-note">
        Varieties of English realize these sounds differently — rhotic and
        non-rhotic R, merged vowels, released or unreleased final stops. A
        spelling estimate is one authored approximation, never a norm held
        over the text.
      </p>
    </section>
  );
}

/** Binder panel: the rhyme tab, mounted only when visited. */
const RhymePanel = memo(function RhymePanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--sound">
      <RhymeScheme documentText={props.documentText} />
      <SoundSection documentText={props.documentText} />
    </div>
  );
});
export default RhymePanel;
