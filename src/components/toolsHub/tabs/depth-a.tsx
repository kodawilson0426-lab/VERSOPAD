/* ToolsHub depth tab, section group a: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { PROSODY_DEPTH_FEATURES, analyzeProsodyDepth } from "../../../engine/prosodyDepth";
import type { ProsodyCaesuraKind, ProsodyLineEndingKind } from "../../../engine/prosodyDepth";
import { analyzeRapDepth } from "../../../engine/rapDepth";
import type { RapLineInput } from "../../../engine/rapDepth";
import { SENSES, SENSE_DESCRIPTIONS, analyzePoemDepth } from "../../../journal/poemDepth";
import type { LineEndingKind } from "../../../journal/poemDepth";
import { estimateNarrativeSignals } from "../../../story/continuity";
import { dictionaryPronunciationProvider, loadDictionaryPronunciations, seedPronunciationProvider } from "../../../wordlab/internal";
import type { DictionaryPronunciations } from "../../../wordlab/internal";
import { PERSON_LABELS, PercentBar, SectionHeading, StatCard, TENSE_LABELS, copyText, countWordsIn, documentParts, formatNumber, headerLabel, percentText, snippetOf } from "../shared";
import { useMemo, useState } from "react";
import type { JSX } from "react";

/* ---------------- Rap depth: chains / internal / hook ---------------- */

const RAP_LINE_CAP = 400;

const RAP_CHAIN_ROW_CAP = 12;

const RAP_INTERNAL_ROW_CAP = 12;

const RAP_HOOK_ROW_CAP = 10;

export function RapDepthSection(props: { documentText: string }): JSX.Element {
  const view = useMemo(() => {
    const lines: RapLineInput[] = [];
    const documentLineNumbers: number[] = [];
    let section: string | undefined;
    let totalLines = 0;
    props.documentText.split(/\r\n|\r|\n/).forEach((raw, index) => {
      const label = headerLabel(raw);
      if (label !== null) {
        section = label;
        return;
      }
      const text = raw.trim();
      if (text === "") return;
      totalLines += 1;
      if (lines.length < RAP_LINE_CAP) {
        lines.push({ text, section });
        documentLineNumbers.push(index + 1);
      }
    });
    const analysis = analyzeRapDepth({
      lines,
      defaultVoice: "All lines",
      maxChains: 60,
    });
    return { analysis, documentLineNumbers, totalLines, readLines: lines.length };
  }, [props.documentText]);

  const { analysis } = view;
  const lineNo = (lineIndex: number): number =>
    view.documentLineNumbers[lineIndex] ?? lineIndex + 1;
  const internalLines = analysis.internal.lines.filter(
    (line) => line.internalTokenCount > 0,
  );

  return (
    <section className="vp-tools-stack vp-tools-depth-section" aria-label="Rap depth">
      <SectionHeading
        title="Rap depth"
        explanation={
          "Rhyme chains that span syllables, rhymes hiding inside lines, " +
          "and how the hook comes back. Rhyme tails here are read from " +
          "spelling, not sound, so check every match with your ear." +
          (view.totalLines > view.readLines
            ? ` Reading the first ${view.readLines} of ${view.totalLines} written lines.`
            : "")
        }
      />
      {view.readLines === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Write some bars, label sections like
          [Verse] and [Hook], and the chains, internal rhymes, and hook
          returns will be read here.
        </p>
      ) : (
        <>
          <SectionHeading
            title="Multisyllabic rhyme chains"
            explanation="Wordings that share a rhyming tail two or more syllables long — “better days” answering “letter phrase”. Repeated identical wording alone does not make a chain."
          />
          {analysis.chains.chainCount === 0 ? (
            <p className="vp-tools-note">
              No multisyllabic chains found by spelling in these lines.
              That is a shape, not a fault — plenty of verses rhyme on
              single syllables or lean on rhythm instead.
            </p>
          ) : (
            <>
              <div className="vp-tools-stats">
                <StatCard
                  name="Chains found"
                  value={String(analysis.chains.chainCount)}
                  explanation="Groups of wordings sharing a multi-syllable rhyme tail, by spelling."
                />
                <StatCard
                  name="Longest rhyme tail"
                  value={`${analysis.chains.longestSpanSyllables ?? 0} syllables`}
                  explanation="The widest tail any chain shares across its wordings."
                />
                <StatCard
                  name="Chain landings"
                  value={String(analysis.chains.occurrenceCount)}
                  explanation="Total places a chain wording lands across the lines read."
                />
              </div>
              <ul className="vp-tools-list">
                {analysis.chains.chains.slice(0, RAP_CHAIN_ROW_CAP).map((chain) => {
                  const wordings = [...new Set(chain.occurrences.map((o) => o.text))];
                  const atLines = [...new Set(chain.occurrences.map((o) => lineNo(o.lineIndex)))];
                  return (
                    <li key={chain.id} className="vp-tools-row vp-tools-row--stack">
                      <span className="vp-tools-row__name">{wordings.join("  ·  ")}</span>
                      <span className="vp-tools-row__text">
                        {chain.spanSyllables}-syllable rhyme tail · lands{" "}
                        {chain.occurrenceCount}{" "}
                        {chain.occurrenceCount === 1 ? "time" : "times"} · lines{" "}
                        {atLines.join(", ")}
                        {chain.estimated ? " · spelling estimate" : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {analysis.chains.chainCount > RAP_CHAIN_ROW_CAP && (
                <p className="vp-tools-note">
                  Showing {RAP_CHAIN_ROW_CAP} of {analysis.chains.chainCount} chains,
                  in the order they first land.
                </p>
              )}
            </>
          )}

          <SectionHeading
            title="Internal rhyme density"
            explanation="How much rhyming happens inside the line, before the end word. Voices are not guessed here, so this is all lines together."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Lines with an internal rhyme"
              value={`${analysis.internal.overall.linesWithInternalRhyme} of ${analysis.internal.overall.lineCount}`}
              explanation={`${percentText(analysis.internal.overall.shareOfLinesWithInternalRhyme)} of the lines read rhyme somewhere inside the line.`}
            />
            <StatCard
              name="Internal rhymes per 100 words"
              value={formatNumber(analysis.internal.overall.internalPer100Words)}
              explanation="Words inside lines that rhyme with another word in the same line, scaled to 100 words."
            />
            <StatCard
              name="Internal rhymes per 100 syllables"
              value={formatNumber(analysis.internal.overall.internalPer100Syllables)}
              explanation="The same count against estimated syllables, so longer words do not skew it."
            />
          </div>
          {internalLines.length === 0 ? (
            <p className="vp-tools-note">
              No internal rhymes found by spelling. The rhyming weight
              sits at the line endings — a plainer, punchier shape.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {internalLines.slice(0, RAP_INTERNAL_ROW_CAP).map((line) => (
                <li key={line.lineIndex} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    Line {lineNo(line.lineIndex)}
                    {line.section ? ` · ${line.section}` : ""}
                  </span>
                  <span className="vp-tools-row__text">
                    Internal rhyme words: {line.internalWords.join(", ")} ·{" "}
                    {formatNumber(line.internalPer100Words)} per 100 words in this line
                    {line.endWordRhymesInternally
                      ? " · the end word also rhymes back into the line"
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {internalLines.length > RAP_INTERNAL_ROW_CAP && (
            <p className="vp-tools-note">
              Showing the first {RAP_INTERNAL_ROW_CAP} of {internalLines.length}{" "}
              lines with an internal rhyme.
            </p>
          )}

          <SectionHeading
            title="Hook repetition"
            explanation="Only sections you labeled Hook, Chorus, or Refrain count as the hook. This reads where it returns and whether it repeats or varies."
          />
          {analysis.hook.hookBlocks.length === 0 ? (
            <p className="vp-tools-note">
              No section is labeled Hook, Chorus, or Refrain yet, so there
              is no hook to track. Add a header like [Hook] above the hook
              lines and this reading will follow its returns.
            </p>
          ) : (
            <>
              <div className="vp-tools-stats">
                <StatCard
                  name="Hook returns"
                  value={String(analysis.hook.hookBlocks.length)}
                  explanation={
                    analysis.hook.meanGapBetweenReturns === null
                      ? "The hook appears once so far; nothing to compare a return against."
                      : `On average ${formatNumber(analysis.hook.meanGapBetweenReturns)} written lines sit between one hook block and the next.`
                  }
                />
                <StatCard
                  name="Hook share of lines"
                  value={percentText(analysis.hook.hookShareOfLines)}
                  explanation={`${analysis.hook.hookLineCount} of ${analysis.hook.totalLineCount} written lines are inside a labeled hook.`}
                />
                <StatCard
                  name="Hook share of words"
                  value={percentText(analysis.hook.hookShareOfWords)}
                  explanation={`${analysis.hook.hookWordCount} of ${analysis.hook.totalWordCount} words are inside a labeled hook.`}
                />
              </div>
              <ul className="vp-tools-list">
                {analysis.hook.hookBlocks.slice(0, RAP_HOOK_ROW_CAP).map((block) => {
                  const back = analysis.hook.returns.find(
                    (entry) => entry.blockIndex === block.index,
                  );
                  return (
                    <li key={block.index} className="vp-tools-row vp-tools-row--stack">
                      <span className="vp-tools-row__name">
                        {block.label} · lines {lineNo(block.startLineIndex)}–
                        {lineNo(block.endLineIndex)}
                      </span>
                      <span className="vp-tools-row__text">
                        {block.lineCount} {block.lineCount === 1 ? "line" : "lines"} ·{" "}
                        line pattern {block.pattern || "—"} (same letter, same wording)
                        {back
                          ? back.exactRepeat
                            ? " · repeats the first hook exactly"
                            : ` · varies from the first hook: ${percentText(back.sharedLineShare)} of its lines are shared with it`
                          : " · the first hook, the one returns are compared with"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {analysis.hook.repeatedLines.length > 0 && (
                <>
                  <SectionHeading
                    title="Lines the hook repeats"
                    explanation="Exact wordings that come back inside the hook, with how often."
                  />
                  <ul className="vp-tools-list">
                    {analysis.hook.repeatedLines.slice(0, RAP_HOOK_ROW_CAP).map((line) => (
                      <li key={line.normalizedText} className="vp-tools-row vp-tools-row--stack">
                        <span className="vp-tools-row__name vp-tools-line-text">{line.text}</span>
                        <span className="vp-tools-row__text">
                          Said {line.count} times in the hook ·{" "}
                          {percentText(line.shareOfHookLines)} of hook lines
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {analysis.hook.repeatedPhrases.length > 0 && (
                <p className="vp-tools-note">
                  Phrases the hook leans on:{" "}
                  {analysis.hook.repeatedPhrases
                    .slice(0, RAP_HOOK_ROW_CAP)
                    .map((phrase) => `“${phrase.phrase}” ×${phrase.count}`)
                    .join(", ")}
                  .
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

/* ---------------- Poem depth: meter / enjambment / imagery ---------------- */

const POEM_LINE_CAP = 240;

const POEM_ROW_CAP = 40;

const ENDING_LABELS: Record<LineEndingKind, { name: string; explanation: string }> = {
  "end-stopped": { name: "End-stopped", explanation: "the line closes with the sentence" },
  paused: { name: "Paused", explanation: "a semicolon or colon holds the line while the sentence continues" },
  enjambed: { name: "Enjambed (runs on)", explanation: "the sentence flows past the line break" },
  "strongly-enjambed": { name: "Strongly enjambed", explanation: "the line ends mid-phrase and pulls hard into the next" },
  "stanza-break": { name: "Stanza break", explanation: "the stanza ends without closing the sentence" },
  "poem-close": { name: "Poem close", explanation: "the last line of the draft" },
};

export function PoemDepthSection(props: { documentText: string }): JSX.Element {
  const view = useMemo(() => {
    const rawLines = props.documentText.split(/\r\n|\r|\n/);
    const capped = rawLines.length > POEM_LINE_CAP;
    const text = capped ? rawLines.slice(0, POEM_LINE_CAP).join("\n") : props.documentText;
    return { analysis: analyzePoemDepth(text), capped };
  }, [props.documentText]);

  const { analysis } = view;
  const { summary } = analysis;

  return (
    <section className="vp-tools-stack vp-tools-depth-section" aria-label="Poem depth">
      <SectionHeading
        title="Poem depth"
        explanation={
          "Meter, line endings, internal pauses, and imagery senses. " +
          "Stress is estimated from spelling and common-word patterns, " +
          "and performance can shift it — read it as a sketch, not a verdict." +
          (view.capped ? ` Reading the first ${POEM_LINE_CAP} lines.` : "")
        }
      />
      {summary.lineCount === 0 ? (
        <p className="vp-tools-note">
          No lines yet. Write a few lines and their meter, endings, and
          imagery will be read here.
        </p>
      ) : (
        <>
          <p className="vp-tools-card__text">{summary.description}</p>

          <SectionHeading
            title="Meter"
            explanation="The stress shape most lines lean toward. A line that fits no classic shape is described by its beats instead of forced into a name."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Dominant meter"
              value={summary.dominantMeter ?? "Varies line to line"}
              explanation={
                summary.dominantMeter
                  ? `${summary.dominantMeterLines} of ${summary.lineCount} lines read this way, by estimated stress.`
                  : "No single meter carries most lines; the variation is itself the shape."
              }
            />
            <StatCard
              name="Average line length"
              value={`${formatNumber(summary.averageSyllables)} syllables`}
              explanation={`About ${formatNumber(summary.averageBeats)} stressed beats a line, estimated from spelling.`}
            />
            <StatCard
              name="Stanzas"
              value={String(summary.stanzaCount)}
              explanation={
                analysis.stanzaSizes.length > 0
                  ? `Lines per stanza: ${analysis.stanzaSizes.join(", ")}.`
                  : "No stanza breaks found."
              }
            />
          </div>

          <SectionHeading
            title="Enjambment and pauses"
            explanation="How lines end — stopped, paused, or running on into the next — and where punctuation pauses inside a line (a caesura)."
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Lines that run on"
              value={percentText(summary.enjambmentShare)}
              explanation="Share of line endings that enjamb: the sentence flows past the break instead of resting."
            />
            <StatCard
              name="Internal pauses"
              value={String(summary.caesuraCount)}
              explanation={`Caesurae across ${summary.linesWithCaesura} of ${summary.lineCount} lines — commas, dashes, and the like, mid-line.`}
            />
          </div>
          <ul className="vp-tools-list">
            {(Object.keys(ENDING_LABELS) as LineEndingKind[])
              .filter((kind) => summary.endingCounts[kind] > 0)
              .map((kind) => (
                <li key={kind} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{ENDING_LABELS[kind].name}</span>
                    <span className="vp-tools-row__text">{ENDING_LABELS[kind].explanation}</span>
                  </div>
                  <span className="vp-tools-tag">
                    {summary.endingCounts[kind]}{" "}
                    {summary.endingCounts[kind] === 1 ? "line" : "lines"}
                  </span>
                </li>
              ))}
          </ul>

          <SectionHeading
            title="Imagery senses"
            explanation="Words from a small starter lexicon, sorted by the sense they appeal to. A sense with none found means the lexicon missed it, not that the poem lacks it."
          />
          <ul className="vp-tools-list">
            {SENSES.map((sense) => {
              const words = [
                ...new Set(
                  analysis.lines.flatMap((line) =>
                    line.imagery.filter((tag) => tag.sense === sense).map((tag) => tag.word),
                  ),
                ),
              ];
              return (
                <li key={sense} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    {sense[0].toUpperCase() + sense.slice(1)} ·{" "}
                    {summary.senseCounts[sense]}{" "}
                    {summary.senseCounts[sense] === 1 ? "tagged word" : "tagged words"}
                  </span>
                  <span className="vp-tools-row__text">
                    {SENSE_DESCRIPTIONS[sense]}
                    {words.length > 0
                      ? ` · found: ${words.slice(0, 12).join(", ")}${words.length > 12 ? ", …" : ""}`
                      : " · none of the starter lexicon's words for this sense appear"}
                  </span>
                </li>
              );
            })}
          </ul>

          <SectionHeading
            title="Line by line"
            explanation="Stress marks: ´ is a stressed syllable, ˘ is unstressed, ` is a lighter secondary stress. Estimated, so trust your ear over the marks."
          />
          <ol className="vp-tools-list">
            {analysis.lines.slice(0, POEM_ROW_CAP).map((line) => (
              <li key={line.index} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name vp-tools-line-text">{line.text}</span>
                <span className="vp-tools-marks" aria-label={`Stress pattern ${line.scansion.pattern}`}>
                  {line.scansion.marks}
                </span>
                <span className="vp-tools-row__text">
                  Line {line.index + 1} · {line.scansion.meter.name} ·{" "}
                  {line.scansion.meter.syllables} syllables, {line.scansion.meter.beats}{" "}
                  {line.scansion.meter.beats === 1 ? "beat" : "beats"} ·{" "}
                  {ENDING_LABELS[line.ending.kind].name.toLowerCase()}
                  {line.ending.reasons.length > 0 ? ` (${line.ending.reasons.join("; ")})` : ""}
                  {line.caesurae.length > 0
                    ? ` · ${line.caesurae.length} internal ${line.caesurae.length === 1 ? "pause" : "pauses"}`
                    : ""}
                  {line.imagery.length > 0
                    ? ` · imagery: ${line.imagery.map((tag) => `${tag.word} (${tag.sense})`).join(", ")}`
                    : ""}
                </span>
              </li>
            ))}
          </ol>
          {analysis.lines.length > POEM_ROW_CAP && (
            <p className="vp-tools-note">
              Showing the first {POEM_ROW_CAP} of {analysis.lines.length} lines.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/* ---------------- Novel depth summary (text only) ---------------- */

const NOVEL_PART_ROW_CAP = 20;

export function NovelDepthSection(props: { documentText: string }): JSX.Element {
  const view = useMemo(() => {
    const parts = documentParts(props.documentText).map((part) => ({
      ...part,
      words: countWordsIn(part.text),
      paragraphs: part.text.split(/\n\s*\n/).filter((chunk) => chunk.trim() !== "").length,
    }));
    const totalWords = parts.reduce((sum, part) => sum + part.words, 0);
    const signals = estimateNarrativeSignals(props.documentText);
    const sentences = props.documentText
      .split(/[.!?…]+/)
      .map((chunk) => chunk.trim())
      .filter((chunk) => countWordsIn(chunk) > 0);
    const sentenceWords = sentences.reduce((sum, chunk) => sum + countWordsIn(chunk), 0);
    const sortedByWords = [...parts].sort((a, b) => b.words - a.words);
    return {
      parts,
      totalWords,
      signals,
      sentenceCount: sentences.length,
      averageSentenceWords: sentences.length === 0 ? null : sentenceWords / sentences.length,
      longest: sortedByWords[0] ?? null,
      shortest: sortedByWords[sortedByWords.length - 1] ?? null,
    };
  }, [props.documentText]);

  const dialogueWords = view.signals.dialogueWordCount;
  const narrationWords = view.signals.narrationWordCount;
  const quotedShare = dialogueWords + narrationWords === 0
    ? 0
    : dialogueWords / (dialogueWords + narrationWords);

  return (
    <section className="vp-tools-stack vp-tools-depth-section" aria-label="Novel depth summary">
      <SectionHeading
        title="Novel depth summary"
        explanation="The long-form shape read from the text alone: parts, words, dialogue, and voice. Word goals, POV plans, subplot threads, and timelines live in planning records this sheet does not receive, so they are not guessed here."
      />
      {view.totalWords === 0 ? (
        <p className="vp-tools-note">
          No prose yet. Write, and mark chapters or scenes with headers
          like [Chapter 1] or “Chapter 1”, and the summary will follow the
          shape of the draft.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Total words"
              value={String(view.totalWords)}
              explanation={`Across ${view.parts.length} ${view.parts.length === 1 ? "part" : "parts"}; roughly ${Math.max(1, Math.round(view.totalWords / 250))}–${Math.max(1, Math.round(view.totalWords / 200))} minutes to read aloud-paced silently, at 200–250 words a minute.`}
            />
            <StatCard
              name="Average part length"
              value={`${Math.round(view.totalWords / Math.max(1, view.parts.length))} words`}
              explanation={
                view.longest && view.shortest && view.parts.length > 1
                  ? `Longest: ${view.longest.label} (${view.longest.words} words). Shortest: ${view.shortest.label} (${view.shortest.words} words).`
                  : "One part so far; headers will split this into chapters or scenes."
              }
            />
            <StatCard
              name="Dialogue share"
              value={percentText(quotedShare)}
              explanation={`${dialogueWords} words inside quotes against ${narrationWords} words of narration, by quote marks.`}
            />
            <StatCard
              name="Average sentence"
              value={
                view.averageSentenceWords === null
                  ? "Not measured"
                  : `${formatNumber(view.averageSentenceWords)} words`
              }
              explanation={`${view.sentenceCount} sentences read by terminal punctuation; abbreviations can split a sentence early.`}
            />
            <StatCard
              name="Point of view (estimate)"
              value={PERSON_LABELS[view.signals.person] ?? view.signals.person}
              explanation={`Read from ${view.signals.personSignalCount} pronoun signals outside dialogue. An estimate — the Continuity checks tab shows the working.`}
            />
            <StatCard
              name="Tense (estimate)"
              value={TENSE_LABELS[view.signals.tense] ?? view.signals.tense}
              explanation={`Read from ${view.signals.tenseSignalCount} verb signals outside dialogue. An estimate, never a correction.`}
            />
          </div>

          <SectionHeading
            title="Parts in order"
            explanation="Each part's share of the whole draft. The bar and the percentage say the same thing."
          />
          <ol className="vp-tools-list">
            {view.parts.slice(0, NOVEL_PART_ROW_CAP).map((part) => (
              <li key={part.id} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">{part.label}</span>
                <span className="vp-tools-row__text">
                  {part.words} words · {percentText(view.totalWords === 0 ? 0 : part.words / view.totalWords)}{" "}
                  of the draft · {part.paragraphs}{" "}
                  {part.paragraphs === 1 ? "paragraph" : "paragraphs"} · starts at line{" "}
                  {part.startLine + 1}
                </span>
                <PercentBar
                  percent={view.totalWords === 0 ? 0 : (part.words / view.totalWords) * 100}
                  label={`${part.label} is ${percentText(view.totalWords === 0 ? 0 : part.words / view.totalWords)} of the draft by words`}
                />
              </li>
            ))}
          </ol>
          {view.parts.length > NOVEL_PART_ROW_CAP && (
            <p className="vp-tools-note">
              Showing the first {NOVEL_PART_ROW_CAP} of {view.parts.length} parts.
              The totals above still cover the whole draft.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/* ---------------- Prosody depth (Depth tab) ------------------------ */

/**
 * Prosody depth (src/engine/prosodyDepth.ts): stress patterns,
 * caesurae (punctuated internal pauses), and enjambment (how line
 * endings meet the next line), described and never graded. Stress
 * is read only from supplied pronunciations: the slang seed at
 * first, and the bundled pronunciation dictionary only after the
 * writer taps to load it — this sheet renders every tab, so it
 * never fetches on open. Coverage is stated in syllables, unknown
 * syllables stay marked "?", and a line with any unknown gets no
 * meter name. Caesurae see punctuation only; endings name the
 * signals behind each reading so the writer can overrule them.
 */

const PROSODY_LINE_CAP = 200;

const PROSODY_ROW_PAGE = 40;

const CAESURA_KIND_LABELS: Record<ProsodyCaesuraKind, string> = {
  comma: "comma pause",
  semicolon: "semicolon pause",
  colon: "colon pause",
  dash: "dash pause",
  ellipsis: "ellipsis pause",
  "sentence-break": "sentence break inside the line",
  "parenthetical-open": "opening parenthesis",
  "parenthetical-close": "closing parenthesis",
  slash: "slash pause",
};

const ENDING_KIND_LABELS: Record<ProsodyLineEndingKind, {
  name: string; explanation: string;
}> = {
  "end-stopped": {
    name: "End-stopped",
    explanation: "The sentence rests at the line's end.",
  },
  paused: {
    name: "Paused, sentence continues",
    explanation: "Pause punctuation, but the sentence runs into the next line.",
  },
  enjambed: {
    name: "Enjambed (runs on)",
    explanation: "No closing punctuation; the sentence carries past the break.",
  },
  "strongly-enjambed": {
    name: "Strongly enjambed",
    explanation: "The line ends where a sentence cannot rest, or a word is split.",
  },
  "stanza-break": {
    name: "Carries across a stanza break",
    explanation: "The sentence has not closed when the stanza ends.",
  },
  "poem-close": {
    name: "Final line",
    explanation: "The piece closes here; there is no next line.",
  },
  blank: {
    name: "Blank line",
    explanation: "A stanza space, not a line ending.",
  },
};

type ProsodyView = "all" | "stress" | "caesura" | "endings";

const PROSODY_VIEWS: readonly {
  id: ProsodyView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All three readings", explanation: "Stress patterns, internal pauses, and line endings, one after the other." },
  { id: "stress", name: "Stress patterns", explanation: "Strong and unstressed syllables per line, from real pronunciations only." },
  { id: "caesura", name: "Internal pauses", explanation: "Punctuated pauses inside lines, and where they fall." },
  { id: "endings", name: "Line endings", explanation: "End-stopped, paused, or running on into the next line." },
];

export function ProsodyDepthSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ProsodyView>("all");
  const [rowCap, setRowCap] = useState(PROSODY_ROW_PAGE);
  const [dictionary, setDictionary] =
    useState<DictionaryPronunciations | null>(null);
  const [dictionaryState, setDictionaryState] = useState<
    "idle" | "loading" | "loaded" | "unavailable"
  >("idle");
  const [dictionaryWords, setDictionaryWords] = useState(0);
  const [status, setStatus] = useState("");

  const lines = useMemo(() => {
    const raw = props.documentText.split(/\r\n|\r|\n/);
    while (raw.length > 0 && raw[raw.length - 1].trim() === "") raw.pop();
    return {
      read: raw.slice(0, PROSODY_LINE_CAP),
      total: raw.length,
      capped: raw.length > PROSODY_LINE_CAP,
    };
  }, [props.documentText]);

  const analysis = useMemo(
    () => analyzeProsodyDepth({
      lines: lines.read,
      pronunciationProvider: dictionary !== null
        ? dictionaryPronunciationProvider(dictionary)
        : seedPronunciationProvider(),
    }),
    [lines.read, dictionary],
  );

  const loadDictionary = () => {
    setDictionaryState("loading");
    setStatus("Loading the pronunciation dictionary…");
    void loadDictionaryPronunciations().then((result) => {
      if (result.loaded && result.dictionary !== null) {
        setDictionary(result.dictionary);
        setDictionaryWords(result.wordCount);
        setDictionaryState("loaded");
        setStatus(
          `Pronunciation dictionary loaded (${result.wordCount} words). ` +
          "Stress patterns now read dictionary pronunciations under the slang seed.",
        );
      } else {
        setDictionaryState("unavailable");
        setStatus(
          "The pronunciation dictionary is not available in this build, " +
          "so stress keeps reading the slang seed only. Unknown syllables " +
          "stay marked unknown rather than guessed from spelling.",
        );
      }
    });
  };

  const { stress, caesura, enjambment } = analysis;
  const showStress = view === "all" || view === "stress";
  const showCaesura = view === "all" || view === "caesura";
  const showEndings = view === "all" || view === "endings";
  const writtenStressLines = stress.lines.filter((line) => !line.blank);
  const shownStressLines = writtenStressLines.slice(0, rowCap);
  const shownCaesurae = caesura.caesurae.slice(0, rowCap);
  const writtenEndings = enjambment.endings.filter(
    (ending) => ending.kind !== "blank",
  );
  const shownEndings = writtenEndings.slice(0, rowCap);
  const moreRows =
    writtenStressLines.length > shownStressLines.length
    || caesura.caesurae.length > shownCaesurae.length
    || writtenEndings.length > shownEndings.length;

  const copySummary = () => {
    const text = [
      "Prosody — stress, internal pauses, line endings (descriptive, not a grade)",
      ...analysis.summary,
      `Stress source: ${dictionary !== null
        ? `pronunciation dictionary (${dictionaryWords} words) under the slang seed`
        : "slang seed only; dictionary not loaded"}. Stress known for ${stress.knownSyllables} of ${stress.totalSyllables} syllables.`,
    ].join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Prosody summary copied."
        : "Copy did not work on this device. The reading is on this card to read."));
  };

  return (
    <div className="vp-tools-stack vp-tools-depth-section">
      <SectionHeading
        title="Prosody: stress, pauses, line endings"
        explanation={
          "How the lines carry stress, where they pause inside, and " +
          "whether endings rest or run on. Stress comes only from " +
          "real pronunciations, never guessed from spelling; every " +
          "reading describes, none grades."
        }
      />
      {stress.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Stress patterns, internal pauses, and
          line endings will appear as lines arrive.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">
            Read {lines.read.length} lines
            {lines.capped
              ? ` — the first ${PROSODY_LINE_CAP} of ${lines.total}, so later lines are not counted`
              : ""}
            . Stress source:{" "}
            {dictionaryState === "loaded"
              ? `pronunciation dictionary (${dictionaryWords} words) under the slang seed`
              : "slang seed only, until you load the dictionary below"}
            . Stress is known for {stress.knownSyllables} of{" "}
            {stress.totalSyllables} syllables (
            {percentText(stress.coverage)}); unknown syllables stay
            marked “?” and their lines get no meter name.
          </p>
          {dictionaryState !== "loaded" && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              disabled={dictionaryState === "loading"}
              onClick={loadDictionary}
            >
              {dictionaryState === "loading"
                ? "Loading pronunciation dictionary…"
                : dictionaryState === "unavailable"
                  ? "Try loading the pronunciation dictionary again"
                  : "Load pronunciation dictionary for stress patterns"}
            </button>
          )}
          <div className="vp-tools-field">
            <span className="vp-tools-label" id="vp-tools-prosody-view-label">
              Which prosody reading to show
            </span>
            <div
              className="vp-tools-choices"
              role="group"
              aria-labelledby="vp-tools-prosody-view-label"
            >
              {PROSODY_VIEWS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="vp-tools-choice"
                  aria-pressed={view === option.id}
                  onClick={() => setView(option.id)}
                >
                  <span className="vp-tools-choice__name">{option.name}</span>
                  <span className="vp-tools-choice__text">
                    {option.explanation}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <ul className="vp-tools-list">
            {analysis.summary.map((line, index) => (
              <li key={index} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__text">{line}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="vp-tools-stats">
            <StatCard
              name="Fully known stress patterns"
              value={`${stress.completeLineCount} of ${stress.writtenLineCount} lines`}
              explanation="Lines where every syllable's stress came from a pronunciation. Only these can be compared with named meters."
            />
            <StatCard
              name="Stress clashes and stretches"
              value={`${stress.clashCount} clashes · ${stress.lapseCount} stretches`}
              explanation="Clashes are strong syllables side by side; stretches are 3+ unstressed syllables between beats. Chant and sprung rhythm are built on both."
            />
            <StatCard
              name="Internal pauses"
              value={String(caesura.totalCount)}
              explanation={`Punctuated pauses inside ${caesura.linesWithCaesura} lines: ${caesura.countsByPlacement.early} early, ${caesura.countsByPlacement.medial} near the middle, ${caesura.countsByPlacement.late} late. Breath pauses without punctuation are invisible here.`}
            />
            <StatCard
              name="Endings that run on"
              value={percentText(enjambment.enjambmentShare)}
              explanation={`${enjambment.enjambedCount + enjambment.stronglyEnjambedCount} of ${enjambment.linesWithNextWrittenLine} endings with a next line run on; ${enjambment.endStoppedCount} come to a full stop. Longest run-on stretch: ${enjambment.longestRun} endings.`}
            />
          </div>

          {showStress && (
            <>
              <SectionHeading
                title="Stress patterns, line by line"
                explanation="˘ unstressed, ´ primary stress, ` secondary stress, ? unknown — the same pattern in digits beside it (0, 1, 2, ?). Dictionary stress is citation stress; a performer can lean elsewhere."
              />
              {stress.recurringPatterns.length > 0 && (
                <ul className="vp-tools-list">
                  {stress.recurringPatterns.map((group) => (
                    <li key={group.pattern} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          Pattern {group.pattern} returns on {group.count}{" "}
                          lines
                        </span>
                        <span className="vp-tools-row__text">
                          {group.label} Lines{" "}
                          {group.lineIndexes
                            .map((index) => index + 1)
                            .join(", ")}
                          .
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <ul className="vp-tools-list">
                {shownStressLines.map((line) => (
                  <li key={line.lineIndex} className="vp-tools-card">
                    <p className="vp-tools-evidence">
                      Line {line.lineIndex + 1}: {snippetOf(line.text, 120)}
                    </p>
                    <p className="vp-tools-marks">
                      {line.marks} ({line.pattern})
                    </p>
                    <p className="vp-tools-card__text">
                      {line.label} {line.syllableCount} syllables,{" "}
                      {line.knownSyllables} with known stress
                      {line.estimated
                        ? "; some syllable counts are spelling estimates"
                        : ""}
                      .
                      {line.clashes.length > 0
                        ? ` ${line.clashes.length} stress clash${line.clashes.length === 1 ? "" : "es"}.`
                        : ""}
                      {line.lapses.length > 0
                        ? ` ${line.lapses.length} unstressed stretch${line.lapses.length === 1 ? "" : "es"} of 3+.`
                        : ""}
                    </p>
                    {line.meterCandidates.length > 0 && (
                      <p className="vp-tools-card__text">
                        Closest named meters (descriptive fit, not a
                        grade):{" "}
                        {line.meterCandidates
                          .map((candidate) => candidate.label)
                          .join("; ")}
                        .
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {stress.unknownWords.length > 0 && (
                <p className="vp-tools-note">
                  Words with no pronunciation from the current source (
                  {stress.unknownWords.length}):{" "}
                  {stress.unknownWords.slice(0, 24).join(", ")}
                  {stress.unknownWords.length > 24
                    ? `, and ${stress.unknownWords.length - 24} more`
                    : ""}
                  . Their syllables stay unknown rather than guessed.
                </p>
              )}
            </>
          )}

          {showCaesura && (
            <>
              <SectionHeading
                title="Internal pauses (caesurae)"
                explanation="Punctuated pauses inside a line, placed early, near the middle, or late by syllables. A pause carried by breath alone leaves no mark here."
              />
              {caesura.totalCount === 0 ? (
                <p className="vp-tools-note">
                  No punctuated internal pauses. Each line's breath
                  marks, if any, sit at its ending — that is a shape,
                  not a lack.
                </p>
              ) : (
                <ul className="vp-tools-list">
                  {shownCaesurae.map((pause, index) => (
                    <li
                      key={`${pause.lineIndex}-${pause.offset}-${index}`}
                      className="vp-tools-card"
                    >
                      <p className="vp-tools-evidence">
                        Line {pause.lineIndex + 1}:{" "}
                        {snippetOf(pause.beforeText, 60)}{" "}
                        {pause.punctuation}{" "}
                        {snippetOf(pause.afterText, 60)}
                      </p>
                      <p className="vp-tools-card__text">
                        {CAESURA_KIND_LABELS[pause.kind]},{" "}
                        {pause.strength} pause, {pause.placement} in the
                        line — {pause.wordsBefore} words (
                        {pause.syllablesBefore} syllables) before,{" "}
                        {pause.wordsAfter} words ({pause.syllablesAfter}{" "}
                        syllables) after
                        {pause.estimated
                          ? "; syllable placement rests on estimated counts"
                          : ""}
                        . {pause.label}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {showEndings && (
            <>
              <SectionHeading
                title="Line endings"
                explanation="How each ending meets the next line, read from punctuation and word shape — not a syntax parse. The reasons name the signals, and your reading of the sentence overrules them."
              />
              <ul className="vp-tools-list">
                {shownEndings.map((ending) => (
                  <li key={ending.lineIndex} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Line {ending.lineIndex + 1} —{" "}
                        {ENDING_KIND_LABELS[ending.kind].name}
                        {ending.endWord
                          ? `: ends on “${ending.endWord}”`
                          : ""}
                        {ending.nextStartWord
                          ? `, next line starts “${ending.nextStartWord}”`
                          : ""}
                      </span>
                      <span className="vp-tools-row__text">
                        {ENDING_KIND_LABELS[ending.kind].explanation}{" "}
                        {ending.reasons.join(" ")}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              {enjambment.runs.length > 0 && (
                <p className="vp-tools-note">
                  Run-on stretches:{" "}
                  {enjambment.runs
                    .map((run) =>
                      `lines ${run.startLineIndex + 1}–${run.endLineIndex + 1} (${run.length} endings)`)
                    .join("; ")}
                  .
                </p>
              )}
            </>
          )}

          {moreRows && (
            <button
              type="button"
              className="vp-tools-button vp-tools-button--wide"
              onClick={() => setRowCap((cap) => cap + PROSODY_ROW_PAGE)}
            >
              Show more prosody rows
            </button>
          )}

          <SectionHeading
            title="What these readings are"
            explanation="The tradition each reading comes from, how it is seen on the page, and where that sight runs out."
          />
          <ul className="vp-tools-list">
            {PROSODY_DEPTH_FEATURES.map((feature) => (
              <li key={feature.id} className="vp-tools-card">
                <div className="vp-tools-card__head">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-card__title">{feature.name}</span>
                    <span className="vp-tools-row__text">
                      From: {feature.tradition}
                    </span>
                  </div>
                </div>
                <p className="vp-tools-card__text">{feature.definition}</p>
                <p className="vp-tools-card__text">
                  <strong>How it is read here:</strong> {feature.detection}
                </p>
                <p className="vp-tools-card__text">
                  <strong>Where it runs out:</strong> {feature.limits}
                </p>
                <p className="vp-tools-evidence">Example: {feature.example}</p>
              </li>
            ))}
          </ul>
          {analysis.notes.length > 0 && (
            <ul className="vp-tools-list">
              {[...new Set(analysis.notes)].map((note, index) => (
                <li key={index} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">How this was read</span>
                    <span className="vp-tools-row__text">{note}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={copySummary}
          >
            Copy prosody summary
          </button>
          {status !== "" && (
            <p className="vp-tools-status" role="status">{status}</p>
          )}
        </>
      )}
    </div>
  );
}
