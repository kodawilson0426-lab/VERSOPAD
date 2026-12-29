/* ToolsHub binder tab: flow (family: sound). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { CADENCE_DEPTH_FEATURES, analyzeCadenceDepth } from "../../../engine/cadenceDepth";
import type { CadenceDepthLineInput, CadencePauseKind } from "../../../engine/cadenceDepth";
import { FLOW_ERA_PROFILES, analyzeFlow, compareToEraProfiles, getSubdivisionGrid } from "../../../engine/flow";
import type { SubdivisionId } from "../../../engine/flow";
import { analyzeRefrainDepth } from "../../../engine/refrainDepth";
import { alignSyllablesToBeatGrid } from "../../../music/beatGrid";
import type { BeatGridLayout, Subdivision } from "../../../music/beatGrid";
import { describeBreakdown, parseBreakdownDocument } from "../../../music/breakdownDepth";
import { describeBridge, parseBridgeDocument } from "../../../music/bridgeDepth";
import { describeBuild, parseBuildDocument } from "../../../music/buildDepth";
import { describeChorus, parseChorusDocument } from "../../../music/chorusDepth";
import { DELIVERY_FACETS, describeDelivery, parseDeliveryDocument } from "../../../music/deliveryDepth";
import type { DeliveryFacet } from "../../../music/deliveryDepth";
import { describeDrop, parseDropDocument } from "../../../music/dropDepth";
import { ENERGY_CHANNELS, describeEnergy, parseEnergyDocument } from "../../../music/energyDepth";
import type { EnergyChannel } from "../../../music/energyDepth";
import { describeFlow, parseFlowDocument } from "../../../music/flowDepth";
import type { DensityBand } from "../../../music/flowDepth";
import { describeGroove, parseGrooveDocument } from "../../../music/grooveDepth";
import { describeHook, parseHookDocument, parseHookText } from "../../../music/hookDepth";
import type { HookOccurrenceObject } from "../../../music/hookDepth";
import { describeIntro, parseIntroDocument } from "../../../music/introDepth";
import { describeOutro, parseOutroDocument } from "../../../music/outroDepth";
import { describePostChorus, parsePostChorusDocument } from "../../../music/postchorusDepth";
import { describePreChorus, parsePreChorusDocument } from "../../../music/prechorusDepth";
import { compareRhythms, describeRhythmPattern, retrogradeRhythm, rotateRhythm, scaleRhythm, swapHitsAndRests } from "../../../music/rhythmDepth";
import type { RhythmEventObject, RhythmOptions } from "../../../music/rhythmDepth";
import { describeStructure, parseDocumentSections } from "../../../music/structureDepth";
import { describeTempo, parseTempoDocument } from "../../../music/tempoDepth";
import { describeVerse, parseVerseDocument } from "../../../music/verseDepth";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { PercentBar, SectionHeading, StatCard, WAVE16_ROW_CAP, WAVE17_ROW_CAP, WAVE18_LINE_CAP, WAVE18_ROW_CAP, Wave17Chips, Wave17Choices, Wave17Select, Wave17TextField, Wave19Rows, Wave19TextArea, Wave32Rows, copyText, formatNumber, headerLabel, percentText, snippetOf, wave15Copy, wave16Copy, wave17Share, wave17Words, wave18Num, wave18Toggle, wave19NumText } from "../shared";

/* ------------------------------------------------------------------ */
/* Flow & cadence                                                      */
/* ------------------------------------------------------------------ */

/**
 * Flow & cadence (src/engine/flow.ts): each line read as a bar (or
 * two), syllables counted from spelling and labeled estimated, and —
 * once the writer supplies a BPM — the rate a listener hears.
 * Pocket placement is a performance timing, so text alone leaves it
 * undescribed; the analyzer's own notes say so. Era profiles are
 * descriptive comparisons of equal standing, never a ranking.
 */

const FLOW_LINE_CAP = 120;

const FLOW_ROW_CAP = 60;

const FLOW_RHYME_CAP = 30;

const BPM_PICKS: readonly { bpm: number; name: string; explanation: string }[] = [
  { bpm: 70, name: "70 BPM", explanation: "A slow starting tempo. Change it to your beat's real tempo." },
  { bpm: 90, name: "90 BPM", explanation: "A mid starting tempo. Change it to your beat's real tempo." },
  { bpm: 120, name: "120 BPM", explanation: "A fast starting tempo. Change it to your beat's real tempo." },
];

const METER_CHOICES: readonly { id: string; name: string; explanation: string }[] = [
  { id: "4/4", name: "4/4 — four beats", explanation: "The common bar in most rap and song practices." },
  { id: "3/4", name: "3/4 — three beats", explanation: "Waltz-time bars; each line gets three beats." },
  { id: "6/8", name: "6/8 — two groups of three", explanation: "A lilting bar of six eighth notes." },
  { id: "12/8", name: "12/8 — four groups of three", explanation: "A long triplet-feel bar." },
];

function gridLabel(gridId: SubdivisionId): string {
  return getSubdivisionGrid(gridId)?.label ?? gridId;
}

/**
 * Beat grid summary (src/music/beatGrid.ts): the same lines, BPM,
 * meter, and bars-per-line as the flow reading above, placed one
 * spelling-estimated syllable per subdivision slot. It describes
 * where syllables sit — open slots, lines carrying past the barline,
 * rest bars, downbeat landings — and never grades placement. Stress
 * is not invented from spelling, so stress shares stay unmeasured
 * here; swing moves offbeat slots only, never a beat or barline.
 */

const SUBDIVISION_CHOICES: readonly {
  id: Subdivision;
  name: string;
  explanation: string;
}[] = [
  { id: "eighths", name: "Eighth notes — 2 slots per beat", explanation: "The common rap and poetry grid: on the beat and halfway between." },
  { id: "sixteenths", name: "Sixteenth notes — 4 slots per beat", explanation: "A finer grid for dense, fast lines." },
  { id: "triplets", name: "Triplets — 3 slots per beat", explanation: "Each beat divided in three, the triplet-flow grid." },
  { id: "off", name: "Beats only — 1 slot per beat", explanation: "No offbeat slots; one syllable lands per beat." },
];

const SWING_CHOICES: readonly {
  value: number;
  name: string;
  explanation: string;
}[] = [
  { value: 0, name: "Straight — no swing", explanation: "Offbeat slots sit exactly halfway between beats." },
  { value: 0.5, name: "Half swing", explanation: "Offbeat slots lean later, halfway toward triplet timing." },
  { value: 1, name: "Full swing", explanation: "Offbeat slots sit at the triplet position; beats never move." },
];

const BEAT_GRID_BAR_CAP = 60;

function BeatGridSummary(props: {
  lines: readonly string[];
  bpm: number | null;
  meter: string;
  barsPerLine: number;
}): JSX.Element {
  const [subdivision, setSubdivision] = useState<Subdivision>("eighths");
  const [layout, setLayout] = useState<BeatGridLayout>("line-per-bar");
  const [swing, setSwing] = useState(0);
  const [status, setStatus] = useState("");

  const alignment = useMemo(
    () => alignSyllablesToBeatGrid(props.lines, {
      bpm: props.bpm,
      timeSignature: props.meter,
      barsPerLine: props.barsPerLine,
      subdivision,
      layout,
      swing,
    }),
    [props.lines, props.bpm, props.meter, props.barsPerLine, subdivision, layout, swing],
  );
  const { grid, summary } = alignment;
  const subdivisionName =
    SUBDIVISION_CHOICES.find((choice) => choice.id === subdivision)?.name
    ?? subdivision;

  const copyGridSummary = () => {
    const text = [
      `Beat grid summary: ${summary.label}`,
      `${summary.totalSyllables} syllables (spelling estimate) across ${summary.barCount} bars in ${grid.timeSignatureText}, ${subdivisionName.toLowerCase()}, ${layout === "line-per-bar" ? `${props.barsPerLine} ${props.barsPerLine === 1 ? "bar" : "bars"} per line` : "lines flowing continuously"}.`,
      grid.bpm !== null
        ? `At ${grid.bpm} BPM each bar lasts about ${formatNumber(grid.secondsPerBar, 2)} seconds.`
        : "No BPM supplied, so placement is in beats and bars only.",
      `${summary.linesCarryingOver} lines carry past their bar span; ${summary.linesEndingOnBarline} end on a barline; ${summary.restBarCount} rest bars.`,
    ].join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Beat grid summary copied. Paste it wherever you keep beat notes."
        : "Copy did not work on this device. The summary above is still readable here."));
  };

  return (
    <div className="vp-tools-stack vp-tools-wave10-section">
      <SectionHeading
        title="Beat grid summary"
        explanation={
          "Your syllables placed one per slot on the beat grid, using " +
          "the tempo, meter, and line length set above. Open slots and " +
          "lines carrying past the barline are placement choices, " +
          "described here — never graded. Syllables are estimated " +
          "from spelling."
        }
      />

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-subdivision-select">
          Grid slots inside each beat
        </label>
        <select
          id="vp-tools-subdivision-select"
          className="vp-tools-input"
          value={subdivision}
          onChange={(event) => setSubdivision(event.target.value as Subdivision)}
        >
          {SUBDIVISION_CHOICES.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.name} — {choice.explanation}
            </option>
          ))}
        </select>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-grid-layout-label">
          How lines meet the barlines
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-grid-layout-label"
        >
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={layout === "line-per-bar"}
            onClick={() => setLayout("line-per-bar")}
          >
            <span className="vp-tools-choice__name">Each line starts a bar</span>
            <span className="vp-tools-choice__text">
              Every line begins on a fresh barline; a blank line is a
              rest bar of space.
            </span>
          </button>
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={layout === "continuous"}
            onClick={() => setLayout("continuous")}
          >
            <span className="vp-tools-choice__name">Lines flow on</span>
            <span className="vp-tools-choice__text">
              Syllables keep filling slots across line breaks; a blank
              line is only a separator.
            </span>
          </button>
        </div>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-swing-label">
          Swing — how late the offbeats lean
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-swing-label"
        >
          {SWING_CHOICES.map((choice) => (
            <button
              key={choice.value}
              type="button"
              className="vp-tools-choice"
              aria-pressed={swing === choice.value}
              onClick={() => setSwing(choice.value)}
            >
              <span className="vp-tools-choice__name">{choice.name}</span>
              <span className="vp-tools-choice__text">{choice.explanation}</span>
            </button>
          ))}
        </div>
        <p className="vp-tools-note">
          Feel: {alignment.swing.label}. {alignment.swing.note}
        </p>
      </div>

      <p className="vp-tools-prompt">{summary.label}</p>
      <div className="vp-tools-stats">
        <StatCard
          name="Bars in this reading"
          value={String(summary.barCount)}
          explanation={
            `${summary.restBarCount} rest ${summary.restBarCount === 1 ? "bar" : "bars"} ` +
            `of space, ${grid.slotsPerBar} slots in each ${grid.timeSignatureText} bar.`
          }
        />
        <StatCard
          name="Syllables placed"
          value={String(summary.totalSyllables)}
          explanation={
            summary.truncated
              ? `Estimated from spelling; placement stopped at the safety cap, so ${summary.requestedSyllables} requested syllables are not all shown.`
              : "Estimated from spelling, one syllable per grid slot in reading order."
          }
        />
        <StatCard
          name="Average syllables per bar"
          value={summary.meanSyllablesPerBar === null
            ? "No bars yet"
            : formatNumber(summary.meanSyllablesPerBar)}
          explanation={
            summary.overallOccupancy === null
              ? "Write a line and the grid fills in."
              : `About ${Math.round(summary.overallOccupancy * 100)}% of all grid slots carry a syllable; the rest is open space.`
          }
        />
        <StatCard
          name="Lines carrying over"
          value={String(summary.linesCarryingOver)}
          explanation="Lines whose syllables run past their bar span into the next bar. A choice, not an error."
        />
        <StatCard
          name="Lines ending on a barline"
          value={String(summary.linesEndingOnBarline)}
          explanation="Lines that finish exactly where the next bar begins."
        />
        <StatCard
          name="Syllables on a downbeat"
          value={summary.downbeatShare === null
            ? "None yet"
            : `${Math.round(summary.downbeatShare * 100)}%`}
          explanation={
            grid.bpm === null
              ? "Share of syllables landing on the first beat of a bar. Add a BPM above for bar timings."
              : `Share landing on a bar's first beat. At ${grid.bpm} BPM a bar lasts about ${formatNumber(grid.secondsPerBar, 2)} seconds.`
          }
        />
      </div>

      <SectionHeading
        title="Bar by bar on the grid"
        explanation="How full each bar sits, and how much open space it leaves. The bar beside each row shows the same fullness in a picture."
      />
      <ol className="vp-tools-list">
        {alignment.bars.slice(0, BEAT_GRID_BAR_CAP).map((bar) => (
          <li key={bar.bar} className="vp-tools-row vp-tools-row--stack">
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">
                Bar {bar.bar + 1}
                {bar.isPickup ? " (pickup)" : ""}
                {bar.isRest ? " — rest bar" : ""}
              </span>
              <span className="vp-tools-row__text">
                {bar.label} {bar.openSlots} open{" "}
                {bar.openSlots === 1 ? "slot" : "slots"}
                {bar.downbeatSyllable
                  ? "; a syllable lands on the downbeat."
                  : "; the downbeat is open."}
              </span>
            </div>
            <PercentBar
              percent={bar.occupancy * 100}
              label={`Bar ${bar.bar + 1} is ${Math.round(bar.occupancy * 100)} percent full`}
            />
          </li>
        ))}
      </ol>
      {alignment.bars.length > BEAT_GRID_BAR_CAP && (
        <p className="vp-tools-note">
          Showing the first {BEAT_GRID_BAR_CAP} of {alignment.bars.length} bars.
        </p>
      )}

      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={copyGridSummary}
      >
        Copy beat grid summary
      </button>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">What this grid assumes</h4>
        {alignment.assumptions.map((assumption) => (
          <p key={assumption} className="vp-tools-card__text">{assumption}</p>
        ))}
        {alignment.notes.map((note) => (
          <p key={note} className="vp-tools-card__text">
            <strong>Not measured:</strong> {note}
          </p>
        ))}
        <p className="vp-tools-card__text">
          Stress is not read from spelling, so which syllables are
          stressed — and whether they land on beats — is left
          unmeasured rather than guessed.
        </p>
      </div>
    </div>
  );
}

function FlowCadence(props: { documentText: string }): JSX.Element {
  const [bpmText, setBpmText] = useState("");
  const [meter, setMeter] = useState("4/4");
  const [barsPerLine, setBarsPerLine] = useState(1);
  const [eraId, setEraId] = useState(FLOW_ERA_PROFILES[0]?.id ?? "");
  const [status, setStatus] = useState("");

  const allLines = useMemo(() => {
    const withoutHeaders = props.documentText
      .split(/\r\n|\r|\n/)
      .filter((line) => headerLabel(line) === null);
    let start = 0;
    let end = withoutHeaders.length;
    while (start < end && withoutHeaders[start].trim() === "") start += 1;
    while (end > start && withoutHeaders[end - 1].trim() === "") end -= 1;
    return withoutHeaders.slice(start, end);
  }, [props.documentText]);
  const lines = allLines.slice(0, FLOW_LINE_CAP);

  const bpmValue = Number(bpmText);
  const bpmUsable = bpmText.trim() !== "" && Number.isFinite(bpmValue)
    && bpmValue >= 20 && bpmValue <= 400;
  const bpmInvalid = bpmText.trim() !== "" && !bpmUsable;

  const analysis = useMemo(
    () => analyzeFlow({
      lines,
      bpm: bpmUsable ? bpmValue : undefined,
      meter,
      barsPerLine,
    }),
    // lines is a fresh slice each render; its content key is the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.documentText, bpmUsable, bpmValue, meter, barsPerLine],
  );
  const comparisons = useMemo(
    () => compareToEraProfiles(analysis),
    [analysis],
  );
  const era = FLOW_ERA_PROFILES.find((profile) => profile.id === eraId) ?? null;
  const eraComparison = comparisons.find((item) => item.profileId === eraId) ?? null;
  const summary = analysis.summary;
  const nonRestBars = analysis.bars.filter((bar) => !bar.isRest);

  const copySummary = () => {
    const text = [
      `Flow reading: ${summary.lineCount} lines (${summary.restLineCount} rest), ${summary.totalSyllables} syllables (spelling estimate).`,
      `Median ${formatNumber(summary.medianSyllablesPerBar)} syllables per bar, range ${formatNumber(summary.minSyllablesPerBar)}–${formatNumber(summary.maxSyllablesPerBar)}, meter ${meter}, ${barsPerLine} ${barsPerLine === 1 ? "bar" : "bars"} per line.`,
      analysis.bpm !== null
        ? `At ${analysis.bpm} BPM: about ${formatNumber(summary.meanSyllablesPerSecond, 2)} syllables per second on average.`
        : "No BPM supplied, so no per-second rate.",
      `End-rhyme scheme (spelling estimate): ${analysis.rhyme.scheme || "none yet"}.`,
    ].join("\n");
    void copyText(text).then((ok) =>
      setStatus(ok
        ? "Flow summary copied. Paste it wherever you keep beat notes."
        : "Copy did not work on this device. The summary above is still readable here."));
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Your cadence, line by line"
        explanation="Each line is read as a bar. Syllables are estimated from spelling, so check counts against how you actually perform the line."
      />

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-bpm">
          Beat tempo in BPM (beats per minute)
        </label>
        <input
          id="vp-tools-bpm"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          min={20}
          max={400}
          step={1}
          value={bpmText}
          placeholder="For example 90 — leave empty for counts only"
          aria-describedby="vp-tools-bpm-note"
          onChange={(event) => setBpmText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-bpm-note">
          {bpmInvalid
            ? "That tempo is outside 20–400 BPM, so time-based rates are left out rather than guessed. Counts per bar still stand."
            : bpmUsable
              ? `Reading rates at ${bpmValue} BPM. If your beat is counted half-time, enter the counted tempo you perform against.`
              : "Without a tempo you still get syllables per bar and density. Add your beat's BPM for syllables per second and milliseconds per syllable."}
        </p>
      </div>
      <div className="vp-tools-choices" role="group" aria-label="Starting tempos">
        {BPM_PICKS.map((pick) => (
          <button
            key={pick.bpm}
            type="button"
            className="vp-tools-choice"
            aria-pressed={bpmUsable && bpmValue === pick.bpm}
            onClick={() => setBpmText(String(pick.bpm))}
          >
            <span className="vp-tools-choice__name">Use {pick.name}</span>
            <span className="vp-tools-choice__text">{pick.explanation}</span>
          </button>
        ))}
        {bpmText !== "" && (
          <button
            type="button"
            className="vp-tools-choice"
            onClick={() => setBpmText("")}
          >
            <span className="vp-tools-choice__name">Clear tempo</span>
            <span className="vp-tools-choice__text">
              Back to counts per bar only, with no time-based rates.
            </span>
          </button>
        )}
      </div>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-meter">
          Meter — beats in each bar
        </label>
        <select
          id="vp-tools-meter"
          className="vp-tools-input"
          value={meter}
          onChange={(event) => setMeter(event.target.value)}
        >
          {METER_CHOICES.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.name} — {choice.explanation}
            </option>
          ))}
        </select>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-bars-label">
          How long is each line?
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-bars-label">
          {([
            [1, "One bar per line", "The usual rap and song mapping: one line, one bar."],
            [2, "Two bars per line", "For long lines performed across two bars."],
          ] as const).map(([value, name, explanation]) => (
            <button
              key={value}
              type="button"
              className="vp-tools-choice"
              aria-pressed={barsPerLine === value}
              onClick={() => setBarsPerLine(value)}
            >
              <span className="vp-tools-choice__name">{name}</span>
              <span className="vp-tools-choice__text">{explanation}</span>
            </button>
          ))}
        </div>
      </div>

      {nonRestBars.length === 0 ? (
        <div className="vp-tools-card">
          <h4 className="vp-tools-card__title">No lines to measure yet</h4>
          <p className="vp-tools-card__text">
            Write a few lines first — section headers like [Verse] do not
            count as bars. Then this section counts syllables per bar and,
            with a BPM, the rate a listener hears.
          </p>
        </div>
      ) : (
        <>
          <SectionHeading
            title="The whole section"
            explanation={
              `Reading ${summary.lineCount} lines` +
              (allLines.length > lines.length
                ? ` (the first ${lines.length} of ${allLines.length})`
                : "") +
              `. Blank lines count as rest bars — space in the flow, kept out of the medians.`
            }
          />
          <div className="vp-tools-stats">
            <StatCard
              name="Median syllables per bar"
              value={formatNumber(summary.medianSyllablesPerBar)}
              explanation={`Average ${formatNumber(summary.meanSyllablesPerBar)}, range ${formatNumber(summary.minSyllablesPerBar)}–${formatNumber(summary.maxSyllablesPerBar)} across ${nonRestBars.length} sounding lines.`}
            />
            <StatCard
              name="Total syllables"
              value={String(summary.totalSyllables)}
              explanation="Estimated from spelling; performed elisions can lower the real count."
            />
            <StatCard
              name="Rest lines"
              value={String(summary.restLineCount)}
              explanation="Blank lines read as bars of space — rests and held moments."
            />
            <StatCard
              name="Syllables per second"
              value={summary.meanSyllablesPerSecond === null
                ? "Add a BPM"
                : formatNumber(summary.meanSyllablesPerSecond, 2)}
              explanation={analysis.bpm === null
                ? "A tempo turns counts per bar into the rate a listener hears."
                : `Average rate at ${analysis.bpm} BPM in ${meter}.`}
            />
            <StatCard
              name="End-rhyme scheme"
              value={analysis.rhyme.scheme || "–"}
              explanation="Spelling estimate. The Rhyme scheme tab shows the families."
            />
            <StatCard
              name="Rhyme hits"
              value={String(analysis.rhyme.positions.length)}
              explanation={`${analysis.rhyme.internalCount} inside lines, ${analysis.rhyme.lineFinalCount} at line ends${analysis.rhyme.medianGapSyllables === null ? "" : `; typical gap ${formatNumber(analysis.rhyme.medianGapSyllables)} syllables between hits`}.`}
            />
          </div>
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={copySummary}
          >
            Copy flow summary
          </button>
          {status !== "" && (
            <p className="vp-tools-status" role="status">{status}</p>
          )}

          <SectionHeading
            title="Bar by bar"
            explanation="Density names the subdivision grid nearest each line's syllable rate. It describes placement; rests and held syllables are part of it."
          />
          <ol className="vp-tools-list">
            {analysis.bars.slice(0, FLOW_ROW_CAP).map((bar) => (
              <li key={bar.lineIndex} className="vp-tools-row">
                <span
                  className="vp-tools-letter"
                  aria-label={bar.isRest
                    ? "Rest bar"
                    : `End-rhyme family ${bar.schemeLetter}`}
                >
                  {bar.isRest ? "–" : bar.schemeLetter}
                </span>
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name vp-tools-line-text">
                    {bar.isRest ? "(rest — blank line)" : bar.line.trim()}
                  </span>
                  <span className="vp-tools-row__text">
                    Line {bar.lineIndex + 1}
                    {bar.isRest
                      ? " · a bar of space"
                      : ` · about ${bar.syllables} syllables (${formatNumber(bar.syllablesPerBar)} per bar, ${formatNumber(bar.syllablesPerBeat, 2)} per beat)`}
                    {!bar.isRest && bar.driftFromMedian !== null
                      ? ` · ${bar.driftFromMedian > 0 ? "+" : ""}${formatNumber(bar.driftFromMedian)} from the median bar`
                      : ""}
                    {!bar.isRest && bar.syllablesPerSecond !== null
                      ? ` · ${formatNumber(bar.syllablesPerSecond, 2)} syllables/sec, about ${formatNumber(bar.msPerSyllable, 0)} ms each`
                      : ""}
                  </span>
                  {!bar.isRest && bar.subdivision && (
                    <span className="vp-tools-row__text">
                      Nearest density: {gridLabel(bar.subdivision.nearestGridId)} —{" "}
                      {bar.subdivision.label}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {analysis.bars.length > FLOW_ROW_CAP && (
            <p className="vp-tools-note">
              Showing the first {FLOW_ROW_CAP} of {analysis.bars.length} bars.
            </p>
          )}

          <BeatGridSummary
            lines={lines}
            bpm={bpmUsable ? bpmValue : null}
            meter={meter}
            barsPerLine={barsPerLine}
          />

          {summary.subdivisionShifts.length > 0 && (
            <>
              <SectionHeading
                title="Where the density shifts"
                explanation="The nearest subdivision grid changes between these neighboring lines — a gear change in the cadence, described, not judged."
              />
              <ul className="vp-tools-list">
                {summary.subdivisionShifts.slice(0, FLOW_RHYME_CAP).map((shift) => (
                  <li
                    key={`${shift.fromLine}-${shift.toLine}`}
                    className="vp-tools-row"
                  >
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        Line {shift.fromLine + 1} → line {shift.toLine + 1}
                      </span>
                      <span className="vp-tools-row__text">
                        {gridLabel(shift.fromGridId)} density gives way to{" "}
                        {gridLabel(shift.toGridId)} density.
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {analysis.rhyme.positions.length > 0 && (
            <>
              <SectionHeading
                title="Where rhymes land"
                explanation="Rhyming words as rhythm: inside the line or at its end, with an estimated beat assuming syllables spread evenly. Performed placement can sit anywhere around it."
              />
              <ul className="vp-tools-list">
                {analysis.rhyme.positions.slice(0, FLOW_RHYME_CAP).map((position) => (
                  <li
                    key={`${position.lineIndex}-${position.wordIndex}-${position.word}`}
                    className="vp-tools-row"
                  >
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        “{position.word}” — line {position.lineIndex + 1},{" "}
                        {position.lineFinal ? "line end" : "inside the line"}
                      </span>
                      <span className="vp-tools-row__text">
                        About {position.syllableOffset} syllables in, near beat{" "}
                        {formatNumber(position.beatEstimate, 2)} of the line's span ·
                        rhymes with {position.familySize - 1} other{" "}
                        {position.familySize - 1 === 1 ? "word" : "words"} here
                        (spelling estimate).
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              {analysis.rhyme.positions.length > FLOW_RHYME_CAP && (
                <p className="vp-tools-note">
                  Showing the first {FLOW_RHYME_CAP} of{" "}
                  {analysis.rhyme.positions.length} rhyme hits.
                </p>
              )}
            </>
          )}

          <SectionHeading
            title="Compare with a flow tradition"
            explanation="Each tradition describes ranges commonly heard in it. Sitting outside one range and inside another is a placement, not a verdict — no profile ranks above another."
          />
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-era-select">
              Flow tradition to compare against
            </label>
            <select
              id="vp-tools-era-select"
              className="vp-tools-input"
              value={eraId}
              onChange={(event) => setEraId(event.target.value)}
            >
              {FLOW_ERA_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name} — {profile.era}
                </option>
              ))}
            </select>
          </div>
          {era && eraComparison && (
            <div className="vp-tools-card">
              <h4 className="vp-tools-card__title">{era.name}</h4>
              <p className="vp-tools-card__text">
                {era.tradition} · {era.era}
              </p>
              <p className="vp-tools-card__text">{era.description}</p>
              <p className="vp-tools-card__text">
                <strong>Your density:</strong> {eraComparison.syllablesPerBarNote}
              </p>
              <p className="vp-tools-card__text">
                <strong>Your tempo:</strong> {eraComparison.bpmNote}
              </p>
              <p className="vp-tools-card__text">
                <strong>Subdivisions:</strong> {eraComparison.subdivisionNote}
              </p>
              <p className="vp-tools-card__text">
                <strong>Pocket in this practice:</strong> {era.pocketDescription}
              </p>
              <p className="vp-tools-card__text">
                <strong>Rhyme in this practice:</strong> {era.rhymeDescription}
              </p>
              <p className="vp-tools-card__text">
                <strong>It assumes:</strong> {era.assumptions.join("; ")}.
              </p>
              <p className="vp-tools-card__text">
                <strong>Where it may not apply:</strong> {era.limits.join("; ")}.
              </p>
            </div>
          )}

          <SectionHeading
            title="What this reading assumes"
            explanation="Named plainly, so you can tell which numbers move when your performance differs."
          />
          <div className="vp-tools-card">
            {analysis.assumptions.map((assumption) => (
              <p key={assumption} className="vp-tools-card__text">{assumption}</p>
            ))}
            {analysis.notes.map((note) => (
              <p key={note} className="vp-tools-card__text">
                <strong>Not measured:</strong> {note}
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Rhythm pattern (rhythmDepth) ---------------- */

const RHYTHM_EXAMPLES: readonly { pattern: string; explanation: string }[] = [
  { pattern: "X..x ..x. x...", explanation: "Step string: X accented hit, x hit, . rest, each step half a beat unless you change it below." },
  { pattern: "1 1/2 1/2 r1 1", explanation: "Durations in beats; r1 is a one-beat rest. Fractions and decimals both read." },
  { pattern: "q e e rq q", explanation: "Note values against the beat: q quarter, e eighth, rq quarter rest; dots and 3 for triplets read too." },
  { pattern: "1.5 1.5 1 | 1.5 1.5 1", explanation: "Tresillo spacing with a written barline; named onset patterns are checked exactly." },
];

function rhythmEventsText(events: readonly RhythmEventObject[]): string {
  return events
    .map((event) => {
      const beats = event.durationBeats ?? 1;
      const base = event.rest ? `r${beats}` : `${beats}${event.accent ? ">" : ""}`;
      const labelled = event.label ? `${base}:${event.label}` : base;
      return event.barlineAfter ? `${labelled} |` : labelled;
    })
    .join(" ");
}

function RhythmSection(): JSX.Element {
  const [pattern, setPattern] = useState("");
  const [comparePattern, setComparePattern] = useState("");
  const [meterText, setMeterText] = useState("4/4");
  const [bpmText, setBpmText] = useState("");
  const [pickupText, setPickupText] = useState("");
  const [stepBeats, setStepBeats] = useState(0.5);
  const [transformed, setTransformed] = useState("");
  const [status, setStatus] = useState("");

  const bpmValue = Number(bpmText);
  const bpmUsable = bpmText.trim() !== "" && Number.isFinite(bpmValue)
    && bpmValue >= 20 && bpmValue <= 400;
  const pickupValue = Number(pickupText);
  const pickupUsable = pickupText.trim() !== "" && Number.isFinite(pickupValue)
    && pickupValue >= 0;

  const options: RhythmOptions = {
    ...(meterText.trim() !== "" ? { timeSignature: meterText.trim() } : {}),
    ...(bpmUsable ? { bpm: bpmValue } : {}),
    ...(pickupUsable ? { pickupBeats: pickupValue } : {}),
    stepBeats,
  };
  const reading = useMemo(
    () => (pattern.trim() === "" ? null : describeRhythmPattern(pattern, options)),
    // options is rebuilt each render; its fields are the real inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pattern, meterText, bpmUsable, bpmValue, pickupUsable, pickupValue, stepBeats],
  );
  const comparison = useMemo(
    () => (pattern.trim() !== "" && comparePattern.trim() !== ""
      ? compareRhythms(pattern, comparePattern, options)
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pattern, comparePattern, meterText, bpmUsable, bpmValue, pickupUsable, pickupValue, stepBeats],
  );

  const applyTransform = (kind: "double" | "half" | "retrograde" | "rotate" | "swap") => {
    const result = kind === "double"
      ? scaleRhythm(pattern, 2, options)
      : kind === "half"
        ? scaleRhythm(pattern, 0.5, options)
        : kind === "retrograde"
          ? retrogradeRhythm(pattern, options)
          : kind === "rotate"
            ? rotateRhythm(pattern, 1, options)
            : swapHitsAndRests(pattern, options);
    setTransformed(rhythmEventsText(result.events));
    setStatus(
      result.description
      + (result.unread.length > 0
        ? ` ${result.unread.length} ${result.unread.length === 1 ? "token" : "tokens"} could not be carried over: ${result.unread.map((item) => item.given).join(", ")}.`
        : ""),
    );
  };

  const placementRows = reading === null ? [] : [
    { name: "Downbeat hits", count: reading.hitPlacement.downbeat, share: reading.hitPlacement.shares.downbeat, explanation: "Hits starting on beat one of a bar." },
    { name: "On-beat hits", count: reading.hitPlacement.onBeat, share: reading.hitPlacement.shares.onBeat, explanation: "Hits starting on another whole beat." },
    { name: "Half-beat hits", count: reading.hitPlacement.halfBeat, share: reading.hitPlacement.shares.halfBeat, explanation: "Hits starting halfway between beats." },
    { name: "Other-fraction hits", count: reading.hitPlacement.otherFraction, share: reading.hitPlacement.shares.otherFraction, explanation: "Hits starting at another fraction of the beat — thirds, quarters, and the rest." },
  ];

  return (
    <section
      className="vp-tools-stack vp-tools-wave16-section"
      aria-label="Rhythm pattern"
    >
      <SectionHeading
        title="Rhythm pattern: hits and rests as written"
        explanation="Type a rhythm and read where its hits land against the beat and the bar, how even the spacing is, which patterns repeat, and which named onset patterns it matches exactly — all of them. Offbeat hits, hits sustained across a beat, uneven spacing, and an empty bar are ordinary choices; nothing here ranks a rhythm. The pattern lives in this visit only."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-rhythm-pattern">
          Rhythm pattern
        </label>
        <textarea
          id="vp-tools-rhythm-pattern"
          className="vp-tools-input vp-tools-textarea"
          value={pattern}
          placeholder="For example “X..x ..x. x...” or “1 1/2 1/2 r1 1”"
          aria-describedby="vp-tools-rhythm-pattern-note"
          onChange={(event) => setPattern(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-rhythm-pattern-note">
          Step strings (X accented, x hit, . rest, - sustain), durations in
          beats (1, 1/2, r1 for a rest, 1&gt; for an accent, 1:kick for a
          label), and note values (q, e., rq, e3 for a triplet) all read;
          “|” is a written barline. Accent is read only where you state
          it — position in the bar is never turned into an invented
          accent. Anything unreadable is listed, never dropped quietly.
        </p>
      </div>
      {pattern.trim() === "" && (
        <div className="vp-tools-field">
          <span className="vp-tools-label" id="vp-tools-rhythm-examples-label">
            Try a pattern
          </span>
          <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-rhythm-examples-label">
            {RHYTHM_EXAMPLES.map((example) => (
              <button
                key={example.pattern}
                type="button"
                className="vp-tools-choice"
                onClick={() => setPattern(example.pattern)}
              >
                <span className="vp-tools-choice__name">{example.pattern}</span>
                <span className="vp-tools-choice__text">{example.explanation}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-rhythm-meter">
          Time signature (your statement; clear it for the labeled four-beat default)
        </label>
        <input
          id="vp-tools-rhythm-meter"
          className="vp-tools-input"
          type="text"
          value={meterText}
          placeholder="For example “4/4”, “6/8”, “7/8”"
          autoComplete="off"
          aria-describedby="vp-tools-rhythm-meter-note"
          onChange={(event) => setMeterText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-rhythm-meter-note">
          Note values are read against the beat's note value, so in 6/8 an
          eighth token is one beat and a quarter token is two. A meter
          that does not read is named in the assumptions, not guessed.
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-rhythm-bpm">
          Tempo in BPM (optional; without it, no times are stated)
        </label>
        <input
          id="vp-tools-rhythm-bpm"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          min={20}
          max={400}
          value={bpmText}
          placeholder="For example 92"
          aria-describedby="vp-tools-rhythm-bpm-note"
          onChange={(event) => setBpmText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-rhythm-bpm-note">
          {bpmText.trim() !== "" && !bpmUsable
            ? "That BPM is outside 20–400, so no times are stated until it reads as a tempo."
            : "BPM counts denominator beats, the metronome's convention."}
        </p>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-rhythm-pickup">
          Pickup beats before the first downbeat (optional)
        </label>
        <input
          id="vp-tools-rhythm-pickup"
          className="vp-tools-input"
          type="number"
          inputMode="decimal"
          min={0}
          value={pickupText}
          placeholder="Empty means the pattern starts on a downbeat"
          aria-describedby="vp-tools-rhythm-pickup-note"
          onChange={(event) => setPickupText(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-rhythm-pickup-note">
          {pickupText.trim() !== "" && !pickupUsable
            ? "Pickup beats must be zero or more; until then the pattern reads from a downbeat."
            : "An anacrusis shorter than one bar; bar numbering starts after it."}
        </p>
      </div>
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-rhythm-step-label">
          Length of one step in a step string
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-rhythm-step-label">
          {[
            { beats: 1, name: "One beat", explanation: "Each x or . lasts a whole beat." },
            { beats: 0.5, name: "Half a beat", explanation: "Eighth-note steps in 4/4; the usual step grid." },
            { beats: 0.25, name: "Quarter of a beat", explanation: "Sixteenth-note steps in 4/4, for finer grids." },
          ].map((option) => (
            <button
              key={option.beats}
              type="button"
              className="vp-tools-choice"
              aria-pressed={stepBeats === option.beats}
              onClick={() => setStepBeats(option.beats)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}

      {reading === null ? (
        <p className="vp-tools-note">
          No pattern yet. Type one, or tap an example, and its placements,
          bars, and repeats will be described here.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{reading.label}</p>
          <div className="vp-tools-stats">
            <StatCard
              name="Hits and rests"
              value={`${reading.hitCount} / ${reading.restCount}`}
              explanation={`${formatNumber(reading.totals.totalBeats, 2)} beats in total: ${formatNumber(reading.totals.hitBeats, 2)} sounding, ${formatNumber(reading.totals.restBeats, 2)} resting.`}
            />
            <StatCard
              name="Meter"
              value={reading.meter.timeSignatureText ?? `${reading.meter.beatsPerBar} beats a bar`}
              explanation={`${reading.bars.barCount} ${reading.bars.barCount === 1 ? "bar" : "bars"} read (${reading.totals.fullBars} full, ${formatNumber(reading.totals.remainderBeats, 2)} beats left over)${reading.meter.pickupBeats > 0 ? ` after a ${formatNumber(reading.meter.pickupBeats, 2)}-beat pickup` : ""}.`}
            />
            <StatCard
              name="Hit density"
              value={reading.totals.hitsPerBar === null ? "Not measured" : `${formatNumber(reading.totals.hitsPerBar, 2)} a bar`}
              explanation={reading.totals.hitsPerBeat === null
                ? "No beats to measure against yet."
                : `${formatNumber(reading.totals.hitsPerBeat, 2)} hits per beat across the whole span, rests included.`}
            />
            <StatCard
              name="Spacing between hits"
              value={reading.interOnset.even === null
                ? "Too few hits to compare"
                : reading.interOnset.even
                  ? "Even"
                  : "Varied"}
              explanation={reading.interOnset.count === 0
                ? "Fewer than two hits, so there is no interval to read."
                : `${reading.interOnset.count} intervals, mean ${formatNumber(reading.interOnset.meanBeats, 2)} beats, shortest ${formatNumber(reading.interOnset.shortestBeats, 2)}, longest ${formatNumber(reading.interOnset.longestBeats, 2)}.`}
            />
          </div>

          <SectionHeading
            title="Where hits land"
            explanation="Hit onsets against the bar. Rests land too: their placements are counted in the note below, and a rest on the downbeat is named."
          />
          <ul className="vp-tools-list">
            {placementRows.map((row) => (
              <li key={row.name} className="vp-tools-row vp-tools-row--stack">
                <span className="vp-tools-row__name">
                  {row.name} — {row.count}
                  {row.share !== null ? ` (${percentText(row.share)} of hits)` : ""}
                </span>
                <span className="vp-tools-row__text">{row.explanation}</span>
                <PercentBar
                  percent={(row.share ?? 0) * 100}
                  label={`${row.name} are ${row.share === null ? "unmeasured" : percentText(row.share)} of hits`}
                />
              </li>
            ))}
          </ul>
          <p className="vp-tools-note">
            {reading.offbeat.offbeatHits} hits start off the beat;{" "}
            {reading.offbeat.offbeatSustainedAcrossBeat.length} of those are
            still sounding when the next beat arrives;{" "}
            {reading.offbeat.hitsCrossingBarline.length} hits cross a
            barline. Rests: {reading.restPlacement.downbeat} on a downbeat,{" "}
            {reading.restPlacement.onBeat} on another beat,{" "}
            {reading.restPlacement.halfBeat + reading.restPlacement.otherFraction}{" "}
            off the beat
            {reading.offbeat.longestRest
              ? `; longest rest ${formatNumber(reading.offbeat.longestRest.beats, 2)} beats starting at beat ${formatNumber(reading.offbeat.longestRest.onsetBeat, 2)}`
              : ""}
            . Accents: {reading.accents.statedAccents} stated,{" "}
            {reading.accents.statedPlain} stated plain, {reading.accents.unknown}{" "}
            unstated — unstated is unknown, never read as plain.
          </p>

          <SectionHeading
            title="Durations"
            explanation="Hit and rest lengths as written, and the fraction families they fall in. Triplet-family lengths are thirds of a beat; other fractions are named as they are."
          />
          <div className="vp-tools-chiprow">
            {reading.hitDurations.use.slice(0, WAVE16_ROW_CAP).map((item) => (
              <span key={`hit-${item.beats}`} className="vp-tools-tag">
                Hit {formatNumber(item.beats, 2)} beats: {item.count}
              </span>
            ))}
            {reading.restDurations.use.slice(0, WAVE16_ROW_CAP).map((item) => (
              <span key={`rest-${item.beats}`} className="vp-tools-tag">
                Rest {formatNumber(item.beats, 2)} beats: {item.count}
              </span>
            ))}
          </div>
          <p className="vp-tools-note">
            Hit lengths: {reading.fractions.hitFamilies.binary} binary,{" "}
            {reading.fractions.hitFamilies["triplet-family"]} triplet-family,{" "}
            {reading.fractions.hitFamilies["other-fraction"]} other fractions
            {reading.fractions.hitFractions.length > 0
              ? ` (${reading.fractions.hitFractions.slice(0, 8).map((item) => item.fraction ? `${item.fraction} of a beat × ${item.count}` : `${formatNumber(item.beats, 2)} beats × ${item.count}`).join(", ")})`
              : ""}
            . Written long-short pairs spanning one beat:{" "}
            {reading.interOnset.longShortPairs.pairs}
            {reading.interOnset.longShortPairs.pairs > 0
              ? ` (${reading.interOnset.longShortPairs.longFirst} long-first, ${reading.interOnset.longShortPairs.shortFirst} short-first, ${reading.interOnset.longShortPairs.evenPairs} even) — written intervals only, not performed swing`
              : ""}
            .
          </p>

          {reading.grid.occupancy !== null ? (
            <>
              <SectionHeading
                title="Grid"
                explanation={`One cell per ${formatNumber(reading.grid.gridBeats, 2)} beats: X accented onset, x hit onset, - hit sustained, . rest. The same placements are counted in words above.`}
              />
              <p className="vp-tools-rhythm-grid" aria-hidden={true}>{reading.grid.occupancy}</p>
              <p className="vp-tools-note">
                {reading.grid.hitsOnGrid} hits start on the grid,{" "}
                {reading.grid.hitsOffGrid} off it. Off-grid hits keep their
                written placement; the grid never moves them.
              </p>
            </>
          ) : reading.grid.occupancyNote !== null ? (
            <p className="vp-tools-note">{reading.grid.occupancyNote}</p>
          ) : null}

          <SectionHeading
            title="Bars"
            explanation="Each bar's hits, rests, and onset positions inside it. A partial final bar is the pattern ending where it ends, not an error."
          />
          <ul className="vp-tools-list">
            {reading.bars.bars.slice(0, WAVE16_ROW_CAP).map((bar) => (
              <li key={bar.bar} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {bar.kind === "pickup" ? "Pickup" : `Bar ${bar.bar}`}
                    {bar.kind === "partial-final" ? " (partial, final)" : ""} —{" "}
                    {bar.hitCount} {bar.hitCount === 1 ? "hit" : "hits"},{" "}
                    {bar.restCount} {bar.restCount === 1 ? "rest" : "rests"}
                  </span>
                  <span className="vp-tools-row__text">
                    {formatNumber(bar.hitBeats, 2)} sounding beats,{" "}
                    {formatNumber(bar.restBeats, 2)} resting
                    {bar.onsetPositionsInBar.length > 0
                      ? ` · hits start at ${bar.onsetPositionsInBar.map((position) => formatNumber(position, 2)).join(", ")} beats into the bar`
                      : " · no hit starts in this bar"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {reading.bars.barCount > WAVE16_ROW_CAP && (
            <p className="vp-tools-note">
              {reading.bars.barCount - WAVE16_ROW_CAP} more bars are not listed;
              the counts above cover all of them.
            </p>
          )}
          {reading.bars.repeatedPatterns.length > 0 && (
            <p className="vp-tools-note">
              Bar patterns heard more than once:{" "}
              {reading.bars.repeatedPatterns
                .slice(0, 8)
                .map((item) => `bars ${item.bars.join(", ")} (${item.count} times)`)
                .join("; ")}
              .
            </p>
          )}
          {reading.writtenBarlines.count > 0 && (
            <p className="vp-tools-note">
              Written barlines: {reading.writtenBarlines.count} —{" "}
              {reading.writtenBarlines.coincidingWithMeter} land on a meter
              boundary, {reading.writtenBarlines.elsewhere} elsewhere. Both
              are read as written; neither is corrected.
            </p>
          )}

          <SectionHeading
            title="Repeats and groupings"
            explanation="Repeated event patterns at the lengths searched, additive two-and-three groupings of the bar, and named onset patterns matched exactly."
          />
          {reading.patterns.patternCount === 0 ? (
            <p className="vp-tools-note">
              No event pattern of {reading.patterns.searchedEventLengths.join(", ")}{" "}
              events repeats. A pattern with no repeats is a shape, not a
              shortcoming.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {reading.patterns.patterns.slice(0, 8).map((item) => (
                <li key={`${item.eventLength}-${item.signature}`} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {item.eventLength}-event pattern — {item.occurrences.length}{" "}
                      {item.occurrences.length === 1 ? "time" : "times"}
                      {item.containedInLonger ? " (inside a longer repeat)" : ""}
                    </span>
                    <span className="vp-tools-row__text">
                      {item.signature} · starts at beats{" "}
                      {item.occurrences.map((occurrence) => formatNumber(occurrence.onsetBeat, 2)).join(", ")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {reading.groupings.length > 0 && (
            <div className="vp-tools-chiprow">
              {reading.groupings.map((grouping) => (
                <span key={grouping.groups.join("+")} className="vp-tools-tag">
                  Grouping {grouping.groups.join(" + ")}: hits on{" "}
                  {grouping.boundariesWithHitOnset} of {grouping.boundariesTotal}{" "}
                  group starts
                </span>
              ))}
            </div>
          )}
          {reading.namedMatches.length > 0 ? (
            <ul className="vp-tools-list">
              {reading.namedMatches.map((match) => (
                <li key={match.id} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      Onsets match {match.name} — {match.cycles}{" "}
                      {match.cycles === 1 ? "cycle" : "cycles"} of{" "}
                      {formatNumber(match.cycleBeats, 2)} beats
                    </span>
                    <span className="vp-tools-row__text">
                      {match.note} An onset-set match only; it claims nothing
                      about origin, intent, durations, or the arrangement.
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vp-tools-note">
              No named onset pattern matches exactly over whole cycles.
              Most rhythms match none; the placements above are the reading.
            </p>
          )}
          <p className="vp-tools-note">
            Halves: {reading.halves.firstHalfHits} hits start in the first
            half, {reading.halves.secondHalfHits} in the second
            {reading.tempo.bpm !== null
              ? `; at ${reading.tempo.bpm} BPM a beat lasts ${formatNumber(reading.tempo.secondsPerBeat, 2)} seconds, a bar ${formatNumber(reading.tempo.secondsPerBar, 2)}, the whole pattern ${formatNumber(reading.tempo.totalSeconds, 2)} seconds (${formatNumber(reading.tempo.hitsPerMinute, 1)} hits a minute)`
              : "; no BPM stated, so no times are claimed"}
            .
          </p>

          <SectionHeading
            title="Transform this pattern"
            explanation="The same events reshaped, written back as a pattern you can read, copy, or use in place of the original. Bar placement is read afresh from the transformed durations."
          />
          <div className="vp-tools-actions">
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("double")}>
              Double every duration
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("half")}>
              Halve every duration
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("retrograde")}>
              Reverse the order
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("rotate")}>
              Rotate by one event
            </button>
            <button type="button" className="vp-tools-button" onClick={() => applyTransform("swap")}>
              Swap hits and rests
            </button>
          </div>
          {transformed !== "" && (
            <>
              <p className="vp-tools-evidence">{transformed}</p>
              <div className="vp-tools-actions">
                <button
                  type="button"
                  className="vp-tools-button"
                  onClick={() => {
                    setPattern(transformed);
                    setTransformed("");
                    setStatus("Transformed pattern is now the pattern above; its reading is refreshed.");
                  }}
                >
                  Use transformed as the pattern
                </button>
                <button
                  type="button"
                  className="vp-tools-button"
                  onClick={() => wave16Copy(transformed, "Transformed pattern copied.", setStatus)}
                >
                  Copy transformed pattern
                </button>
              </div>
            </>
          )}

          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-rhythm-compare">
              Second pattern to compare (optional, same notation)
            </label>
            <textarea
              id="vp-tools-rhythm-compare"
              className="vp-tools-input vp-tools-textarea"
              value={comparePattern}
              placeholder="Type another pattern to set beside the first"
              onChange={(event) => setComparePattern(event.target.value)}
            />
          </div>
          {comparison !== null && (
            <p className="vp-tools-note">
              {comparison.label} Events {comparison.eventCounts[0]} against{" "}
              {comparison.eventCounts[1]}; hits {comparison.hitCounts[0]}{" "}
              against {comparison.hitCounts[1]}; total beats{" "}
              {formatNumber(comparison.totalBeats[0], 2)} against{" "}
              {formatNumber(comparison.totalBeats[1], 2)}
              {comparison.totalRatio !== null
                ? ` (second is ${formatNumber(comparison.totalRatio, 2)} times the first)`
                : ""}
              {comparison.durationDifferences !== null
                && comparison.durationDifferences.some((difference) => difference !== 0)
                ? `; per-position duration differences: ${comparison.durationDifferences.map((difference) => formatNumber(difference, 2)).join(", ")}`
                : ""}
              .
            </p>
          )}

          {reading.unread.length > 0 && (
            <>
              <SectionHeading
                title="Unread input"
                explanation="Tokens that could not be read as rhythm, counted and named with reasons. The reading above covers everything else exactly as written."
              />
              <ul className="vp-tools-list">
                {reading.unread.slice(0, WAVE16_ROW_CAP).map((item, index) => (
                  <li key={`${item.index}-${index}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">“{item.given}”</span>
                      <span className="vp-tools-row__text">{item.reason}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {reading.assumptions.map((assumption) => (
            <p key={assumption} className="vp-tools-note">{assumption}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave16Copy(reading.label, "Rhythm reading copied as plain text.", setStatus)}
          >
            Copy rhythm reading
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- Song structure (structureDepth) ---------------- */

type StructureMode = "document" | "typed";

const STRUCTURE_MODES: readonly { id: StructureMode; name: string; explanation: string }[] = [
  { id: "document", name: "This piece's headers", explanation: "Read [Verse 1], [Chorus], and kin as the sections." },
  { id: "typed", name: "Type a sequence", explanation: "For example “Intro, Verse:16, Chorus x2, Bridge 8 bars”." },
];

function structureMeasureText(
  label: string,
  measure: { known: number; total: number | null; sectionsStating: number; sectionsMissing: number },
): string {
  if (measure.sectionsStating === 0) return `${label}: not stated.`;
  return measure.total !== null
    ? `${label}: ${formatNumber(measure.total)} in all.`
    : `${label}: ${formatNumber(measure.known)} known from ` +
      `${measure.sectionsStating} sections; ${measure.sectionsMissing} state none, ` +
      "so no total is claimed.";
}

function StructureSection(props: { documentText: string }): JSX.Element {
  const [mode, setMode] = useState<StructureMode>("document");
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [status, setStatus] = useState("");

  const reading = useMemo(
    () => describeStructure(
      mode === "document" ? parseDocumentSections(props.documentText) : typed,
      {
        bpm: Number(bpm) || undefined,
        beatsPerBar: Number(beatsPerBar) || undefined,
      },
    ),
    [mode, props.documentText, typed, bpm, beatsPerBar],
  );
  const { sequence, landmarks, symmetry, intensity, tempo } = reading;
  const landmarkText = (index: number | null): string =>
    index === null ? "not present" : `section ${index + 1}`;

  return (
    <section className="vp-tools-stack vp-tools-wave17-section" aria-label="Song structure">
      <SectionHeading
        title="Song structure: the shape of sections"
        explanation="Section sequence, letter form, returns, and named shapes it matches."
      />
      <p className="vp-tools-note">
        Labels are read as written; a label outside the known kinds
        stays custom rather than guessed. Lengths and intensity count
        only where stated, named-form matches are exact sequence
        matches with every match listed, and no shape ranks above
        another — a song with no chorus is an ordinary shape.
      </p>
      <Wave17Choices
        label="Where the sections come from"
        options={STRUCTURE_MODES}
        value={mode}
        onPick={setMode}
      />
      {mode === "typed" && (
        <div className="vp-tools-field">
          <label className="vp-tools-label" htmlFor="vp-tools-structure-typed">
            Section sequence
          </label>
          <textarea
            id="vp-tools-structure-typed"
            className="vp-tools-input vp-tools-textarea"
            value={typed}
            placeholder="Intro, Verse:16, Pre-Chorus, Chorus x2, Verse 2:16, Bridge 8 bars, Final Chorus"
            onChange={(event) => setTyped(event.target.value)}
          />
          <p className="vp-tools-note">
            Bars ride as “Verse:16” or “Bridge 8 bars”; repeats as
            “Chorus x2”. Bracketed labels work too.
          </p>
        </div>
      )}
      <Wave17TextField
        id="vp-tools-structure-bpm"
        label="Tempo in BPM (optional, for deriving seconds)"
        value={bpm}
        placeholder="For example 92"
        type="number"
        onChange={setBpm}
      />
      <Wave17TextField
        id="vp-tools-structure-beats"
        label="Beats in a bar (optional)"
        value={beatsPerBar}
        placeholder="4 for most songs"
        type="number"
        onChange={setBeatsPerBar}
      />
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <p className="vp-tools-note">{reading.label}</p>
      {reading.truncated && (
        <p className="vp-tools-note">
          More sections were given than this reading holds; the count
          above says how many were read.
        </p>
      )}
      <div className="vp-tools-stats">
        <StatCard name="Sections" value={String(reading.sectionCount)} explanation={`${reading.expandedSectionCount} plays counting repeats.`} />
        <StatCard name="Kinds and labels" value={`${reading.distinctKinds} · ${reading.distinctLabels}`} explanation="Numbered verses share a kind, differ as labels." />
        <StatCard name="Opens and closes" value={`${sequence.openingLabel ?? "—"} → ${sequence.closingLabel ?? "—"}`} explanation={sequence.framedBySameKind ? "Framed by the same kind." : "Opening and closing kinds differ."} />
        <StatCard name="Named shapes matched" value={String(reading.namedForms.length)} explanation="Exact matches only; none is declared the form." />
      </div>
      <div className="vp-tools-card">
        <h4 className="vp-tools-card__title">Letter form</h4>
        <p className="vp-tools-big">{sequence.kindForm || "—"}</p>
        <p className="vp-tools-card__text">
          By kind, so Verse 1 and Verse 2 match. By label as written:{" "}
          {sequence.labelForm || "—"}.
        </p>
        <div className="vp-tools-actions">
          <button
            type="button"
            className="vp-tools-button"
            onClick={() => wave16Copy(
              `${reading.label}\nKind form: ${sequence.kindForm}\n` +
              `Label form: ${sequence.labelForm}\n` +
              `Sections: ${sequence.labels.join(", ")}`,
              "Structure summary copied as plain text.",
              setStatus,
            )}
          >
            Copy structure summary
          </button>
        </div>
      </div>
      <ul className="vp-tools-list">
        {reading.sections.slice(0, 40).map((section) => (
          <li key={section.index} className="vp-tools-row">
            <span className="vp-tools-letter" aria-hidden={true}>
              {sequence.kindForm[section.index] ?? "·"}
            </span>
            <div className="vp-tools-row__main">
              <span className="vp-tools-row__name">
                {section.index + 1}. {section.label}
              </span>
              <span className="vp-tools-row__text">
                Kind: {section.kind}
                {section.repeatCount > 1 ? ` · played ×${section.repeatCount}` : ""}
                {section.bars !== null ? ` · ${section.bars} bars` : ""}
                {section.lines !== null ? ` · ${section.lines} lines` : ""}
                {section.words !== null ? ` · ${section.words} words` : ""}
                {section.intensity !== null ? ` · intensity ${section.intensity}` : ""}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {reading.sections.length > 40 && (
        <p className="vp-tools-note">
          {reading.sections.length - 40} more sections not listed here.
        </p>
      )}
      {reading.unread.length > 0 && (
        <p className="vp-tools-note">
          Not read as sections:{" "}
          {reading.unread.slice(0, 6)
            .map((item) => `“${item.given}” (${item.reason})`).join("; ")}.
        </p>
      )}
      <SectionHeading
        title="Kinds, returns, and transitions"
        explanation="How often each kind arrives, returns, and hands over."
      />
      <ul className="vp-tools-list">
        {reading.kindUses.slice(0, WAVE17_ROW_CAP).map((use) => (
          <li key={use.kind} className="vp-tools-row vp-tools-row--stack">
            <span className="vp-tools-row__name">{use.kind} — {use.count}</span>
            <span className="vp-tools-row__text">
              First at section {use.firstIndex + 1}
              {use.returns.length > 0
                ? `; returns ${use.returns.length} times after other sections` : ""}
              {use.shareOfKnownBars !== null
                ? `; ${wave17Share(use.shareOfKnownBars)} of known bars` : ""}.
            </span>
            <PercentBar percent={use.share * 100} label={`${use.kind} share of sections: ${wave17Share(use.share)}`} />
          </li>
        ))}
      </ul>
      <Wave17Chips
        label="Transitions"
        items={reading.transitions.listed.slice(0, 12)
          .map((item) => `${item.from} → ${item.to} ×${item.count}`)}
        emptyText="one section, so no handovers yet."
      />
      <Wave17Chips
        label="Repeated section patterns"
        items={reading.patterns.listed.slice(0, 12)
          .map((pattern) => `${pattern.sequence.join(" ")} ×${pattern.count}`)}
        emptyText="no repeated run of sections found."
      />
      {reading.namedForms.map((form) => (
        <div key={form.id} className="vp-tools-card">
          <h4 className="vp-tools-card__title">{form.name}</h4>
          <p className="vp-tools-card__text">{form.description}</p>
          <p className="vp-tools-card__text">
            Matched by {form.basis} sequence. A match says the
            sequence has that shape, not that the song belongs to a genre.
          </p>
        </div>
      ))}
      <SectionHeading
        title="Landmarks, lengths, and balance"
        explanation="First arrivals, stated lengths, symmetry, and intensity."
      />
      <div className="vp-tools-stats">
        <StatCard name="First verse" value={landmarkText(landmarks.firstVerse)} explanation={`First pre-chorus: ${landmarkText(landmarks.firstPreChorus)}.`} />
        <StatCard name="First chorus or hook" value={landmarkText(landmarks.firstChorus ?? landmarks.firstHook)} explanation={reading.placement.barsBeforeFirstChorusOrHook !== null ? `${reading.placement.barsBeforeFirstChorusOrHook} stated bars before it.` : "Bars before it are not fully stated."} />
        <StatCard name="Bridge" value={landmarkText(landmarks.firstBridge)} explanation={`${landmarks.bridgeIndices.length} bridge sections in all.`} />
        <StatCard name="Middle section" value={reading.placement.midpointBySections ? reading.placement.midpointBySections.label : "—"} explanation="The section at the sequence midpoint." />
      </div>
      <p className="vp-tools-note">
        {structureMeasureText("Bars", reading.totals.bars)}{" "}
        {structureMeasureText("Lines", reading.totals.lines)}{" "}
        {structureMeasureText("Words", reading.totals.words)}
      </p>
      {reading.barLengths.count > 0 && (
        <p className="vp-tools-note">
          Stated bar lengths average {formatNumber(reading.barLengths.mean)},
          median {formatNumber(reading.barLengths.median)}, from{" "}
          {formatNumber(reading.barLengths.min)} to{" "}
          {formatNumber(reading.barLengths.max)}.
        </p>
      )}
      <p className="vp-tools-note">
        Symmetry: {symmetry.kindPalindrome
          ? "the kind sequence reads the same backward."
          : `mirror positions agree ${symmetry.mirrorAgreement.agreed} of ` +
            `${symmetry.mirrorAgreement.compared} compared.`}{" "}
        Halves {symmetry.halves.identicalKinds ? "match" : "differ"} by kind.
      </p>
      {intensity.stated > 0 ? (
        <p className="vp-tools-note">
          Stated intensity runs {intensity.values
            .map((value) => value === null ? "·" : String(value)).join(" → ")}:
          shape {intensity.shape}, peak at section{" "}
          {intensity.peakIndex === null ? "—" : intensity.peakIndex + 1}.
          Unstated sections stay blank, never filled in.
        </p>
      ) : (
        <p className="vp-tools-note">
          No intensity stated, so no intensity arc is drawn.
        </p>
      )}
      {tempo.derivedTotalSeconds !== null && (
        <p className="vp-tools-note">
          At {tempo.bpm} BPM and {tempo.beatsPerBar} beats a bar, the
          stated bars run about {formatNumber(tempo.derivedTotalSeconds, 0)}{" "}
          seconds.
        </p>
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        aria-pressed={showAssumptions}
        onClick={() => setShowAssumptions((value) => !value)}
      >
        {showAssumptions ? "Hide reading assumptions" : "Show reading assumptions"}
      </button>
      {showAssumptions && reading.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Hook reading (hookDepth) ---------------- */

type HookSource = "document" | "pasted";

type HookView = "all" | "wording" | "returns" | "notes" | "placement" | "shapes";

const HOOK_SOURCES: readonly { id: HookSource; name: string; explanation: string }[] = [
  { id: "document", name: "From this piece", explanation: "Sections you labelled hook, chorus, or refrain, labels kept." },
  { id: "pasted", name: "Blocks I paste", explanation: "Blank-line-separated blocks, one occurrence each." },
];

const HOOK_VIEWS: readonly { id: HookView; name: string; explanation: string }[] = [
  { id: "all", name: "All readings", explanation: "Wording, returns, notes, rhythm, placement, and shapes together." },
  { id: "wording", name: "Wording & title", explanation: "Words, repeated phrases, and where the title phrase lands." },
  { id: "returns", name: "Returns", explanation: "Each occurrence against the first stated one, channel by channel." },
  { id: "notes", name: "Notes & rhythm", explanation: "Stated notes and onsets; unstated channels stay unstated." },
  { id: "placement", name: "Placement & roles", explanation: "Stated bars, lengths, labels, roles, voices, and intensity." },
  { id: "shapes", name: "Named shapes", explanation: "Exact return shapes matched, all of them, none declared the form." },
];

const HOOK_RELATION_LABELS: Record<string, string> = {
  reference: "the first stated occurrence",
  unstated: "not stated",
  exact: "exact wording",
  "normalized-exact": "same words, case or punctuation aside",
  variant: "a variant wording",
  "different-wording": "different wording",
  "same-pitches": "same pitches, spelling aside",
  transposed: "transposed",
  "contour-same": "same contour, different intervals",
  different: "different",
  shifted: "same onsets, shifted",
};

function HookSection(props: { documentText: string }): JSX.Element {
  const [source, setSource] = useState<HookSource>("document");
  const [view, setView] = useState<HookView>("all");
  const [pasted, setPasted] = useState("");
  const [stated, setStated] = useState<HookOccurrenceObject[]>([]);
  const [title, setTitle] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [songBars, setSongBars] = useState("");
  const [songSeconds, setSongSeconds] = useState("");
  const [occText, setOccText] = useState("");
  const [occLabel, setOccLabel] = useState("");
  const [occRole, setOccRole] = useState("");
  const [occVoice, setOccVoice] = useState("");
  const [occNotes, setOccNotes] = useState("");
  const [occOnsets, setOccOnsets] = useState("");
  const [occStartBar, setOccStartBar] = useState("");
  const [occBars, setOccBars] = useState("");
  const [occRepeat, setOccRepeat] = useState("");
  const [occIntensity, setOccIntensity] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<HookView, "all">): boolean =>
    view === "all" || view === id;

  const occurrences = useMemo<HookOccurrenceObject[]>(
    () => [
      ...(source === "document"
        ? parseHookDocument(props.documentText)
        : parseHookText(pasted)),
      ...stated,
    ],
    [source, props.documentText, pasted, stated],
  );
  const reading = useMemo(
    () => describeHook(occurrences, {
      title: title.trim() || undefined,
      bpm: wave18Num(bpm),
      beatsPerBar: wave18Num(beatsPerBar),
      songBars: wave18Num(songBars),
      songDurationSeconds: wave18Num(songSeconds),
    }),
    [occurrences, title, bpm, beatsPerBar, songBars, songSeconds],
  );
  const { wording, title: titleReading, placement, intensity } = reading;

  const addStated = () => {
    if (
      occText.trim() === "" && occNotes.trim() === "" &&
      occOnsets.trim() === ""
    ) {
      setStatus("State wording, notes, or onsets first — an occurrence with no channel counts as nothing.");
      return;
    }
    const occurrence: HookOccurrenceObject = {
      text: occText.trim() || undefined,
      label: occLabel.trim() || undefined,
      role: occRole.trim() || undefined,
      voice: occVoice.trim() || undefined,
      notes: occNotes.split(/[\s,]+/).map((note) => note.trim()).filter(Boolean),
      onsetsBeats: occOnsets.split(/[\s,]+/)
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value)),
      startBar: wave18Num(occStartBar),
      bars: wave18Num(occBars),
      repeatCount: wave18Num(occRepeat),
      intensity: wave18Num(occIntensity),
    };
    if (occurrence.notes?.length === 0) delete occurrence.notes;
    if (occurrence.onsetsBeats?.length === 0) delete occurrence.onsetsBeats;
    setStated((current) => [...current, occurrence]);
    setOccText("");
    setStatus("Stated occurrence added for this visit. Returns below now compare against the first.");
  };

  return (
    <section className="vp-tools-stack vp-tools-wave18-section" aria-label="Hook reading">
      <SectionHeading
        title="Hook reading: how the hook returns"
        explanation="Wording, title, notes, rhythm, placement, and return shapes."
      />
      <p className="vp-tools-note">
        Only stated occurrences are read as hook: sections you
        labelled hook, chorus, or refrain, blocks you paste, or
        occurrences you state below. Nothing is promoted to a hook
        by repetition alone, and the first stated occurrence is the
        comparison reference — an ordering fact, not the canonical
        form. Repetition is described; memorability is not
        measured.
      </p>
      <p className="vp-tools-note">{reading.label}</p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Where occurrences come from"
        options={HOOK_SOURCES}
        value={source}
        onPick={setSource}
      />
      {source === "pasted" && (
        <div className="vp-tools-field">
          <label className="vp-tools-label" htmlFor="vp-tools-hook-pasted">
            Hook occurrences, one block each
          </label>
          <textarea
            id="vp-tools-hook-pasted"
            className="vp-tools-input vp-tools-textarea"
            value={pasted}
            placeholder={"First hook wording\n\nSecond hook wording"}
            onChange={(event) => setPasted(event.target.value)}
          />
          <p className="vp-tools-note">
            Separate occurrences with a blank line. One block is one
            occurrence, however many lines it carries.
          </p>
        </div>
      )}

      <SectionHeading
        title="State an occurrence with more channels"
        explanation="Notes, onsets, placement, and intensity, only where stated."
      />
      <Wave17TextField id="vp-tools-hook-occ-text" label="Wording (optional)" value={occText} placeholder="The hook words as written" onChange={setOccText} />
      <Wave17TextField id="vp-tools-hook-occ-label" label="Label as written (optional)" value={occLabel} placeholder="For example “Final Chorus”" onChange={setOccLabel} />
      <Wave17TextField id="vp-tools-hook-occ-role" label="Role (optional)" value={occRole} placeholder="For example “call” or “response”" onChange={setOccRole} />
      <Wave17TextField id="vp-tools-hook-occ-voice" label="Voice (optional)" value={occVoice} placeholder="Singer label as you assign it" onChange={setOccVoice} />
      <Wave17TextField id="vp-tools-hook-occ-notes" label="Notes with octaves (optional)" value={occNotes} placeholder="For example “Eb4 G4 Bb4:2 R” — colon is beats held" onChange={setOccNotes} />
      <Wave17TextField id="vp-tools-hook-occ-onsets" label="Onsets in beats from its start (optional)" value={occOnsets} placeholder="For example “0 1 2.5 3”" onChange={setOccOnsets} />
      <Wave17TextField id="vp-tools-hook-occ-start-bar" label="Start bar, counting from 1 (optional)" value={occStartBar} placeholder="Bar 1 opens the song" type="number" onChange={setOccStartBar} />
      <Wave17TextField id="vp-tools-hook-occ-bars" label="Length in bars (optional)" value={occBars} placeholder="Blank stays unstated, never assumed" type="number" onChange={setOccBars} />
      <Wave17TextField id="vp-tools-hook-occ-repeat" label="Total plays as written (optional)" value={occRepeat} placeholder="“x2” is 2" type="number" onChange={setOccRepeat} />
      <Wave17TextField id="vp-tools-hook-occ-intensity" label="Intensity on your own scale (optional)" value={occIntensity} placeholder="Compared only with your other marks" type="number" onChange={setOccIntensity} />
      <button type="button" className="vp-tools-button vp-tools-button--wide" onClick={addStated}>
        Add this stated occurrence
      </button>
      {stated.length > 0 && (
        <ul className="vp-tools-list">
          {stated.map((occurrence, index) => (
            <li key={index} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">
                  Stated occurrence {index + 1}
                  {occurrence.label ? ` — ${occurrence.label}` : ""}
                </span>
                <span className="vp-tools-row__text">
                  {occurrence.text ? `“${snippetOf(occurrence.text)}”` : "No wording stated"}
                  {occurrence.notes?.length ? ` · notes ${occurrence.notes.join(" ")}` : ""}
                  {occurrence.startBar !== undefined ? ` · bar ${occurrence.startBar}` : ""}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove stated occurrence ${index + 1}`}
                onClick={() => setStated((current) =>
                  current.filter((_, itemIndex) => itemIndex !== index))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionHeading
        title="Song facts you state"
        explanation="Title, tempo, and song length; blank stays unstated."
      />
      <Wave17TextField id="vp-tools-hook-title" label="Title phrase inside the hook (optional)" value={title} placeholder="Counted inside the wording as written" onChange={setTitle} />
      <Wave17TextField id="vp-tools-hook-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for deriving seconds" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-hook-beats-per-bar" label="Beats per bar (optional)" value={beatsPerBar} placeholder="For example 4" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-hook-song-bars" label="Song length in bars (optional)" value={songBars} placeholder="For placement shares only" type="number" onChange={setSongBars} />
      <Wave17TextField id="vp-tools-hook-song-seconds" label="Song length in seconds (optional)" value={songSeconds} placeholder="For placement shares only" type="number" onChange={setSongSeconds} />

      <Wave17Choices
        label="Which hook reading to show"
        options={HOOK_VIEWS}
        value={view}
        onPick={setView}
      />
      <div className="vp-tools-stats">
        <StatCard name="Occurrences stated" value={String(reading.occurrenceCount)} explanation={`${reading.expandedOccurrenceCount} counting stated repeats as played.`} />
        <StatCard name="Wording stated" value={String(reading.channelCounts.wording)} explanation={`${reading.channelCounts.notes} state notes, ${reading.channelCounts.rhythm} rhythm.`} />
        <StatCard name="Written words" value={String(wording.totalWords)} explanation={`${wording.distinctWordings} distinct wordings.`} />
        <StatCard name="Title hits" value={titleReading.stated ? String(titleReading.hitCount) : "not stated"} explanation={titleReading.stated ? `In ${titleReading.occurrencesWithTitle.length} occurrences.` : "State a title phrase above to count it."} />
      </div>
      {reading.occurrenceCount === 0 && (
        <p className="vp-tools-note">
          No hook occurrences read yet. Label a section [Hook],
          [Chorus], or [Refrain], paste blocks, or state an
          occurrence above.
        </p>
      )}
      {reading.unread.length > 0 && (
        <p className="vp-tools-note">
          Unread input, counted as given:{" "}
          {reading.unread.map((item) => `${item.given} (${item.reason})`).join("; ")}.
        </p>
      )}

      {show("wording") && reading.occurrenceCount > 0 && (
        <>
          <SectionHeading
            title="Wording and title"
            explanation="Words, lines, repeated phrases, and title placement."
          />
          <div className="vp-tools-stats">
            <StatCard name="Distinct words" value={String(wording.distinctWords)} explanation={`${wording.singleUseWords} stated exactly once.`} />
            <StatCard name="Words per occurrence" value={formatNumber(wording.wordsPerOccurrence.mean)} explanation={`Median ${formatNumber(wording.wordsPerOccurrence.median)}.`} />
            <StatCard name="Lines" value={String(wording.totalLines)} explanation={`${formatNumber(wording.linesPerOccurrence.mean)} per occurrence.`} />
            <StatCard name="Repeated phrases" value={String(wording.repeatedPhraseCount)} explanation={`Phrase lengths searched: ${wording.searchedPhraseLengths.join(", ")} words.`} />
          </div>
          {wording.openingLine && (
            <p className="vp-tools-note">
              Opening line “{snippetOf(wording.openingLine.text)}”
              {wording.openingLine.sameAcrossOccurrences
                ? " opens every occurrence."
                : " does not open every occurrence."}
            </p>
          )}
          {wording.closingLine && (
            <p className="vp-tools-note">
              Closing line “{snippetOf(wording.closingLine.text)}”
              {wording.closingLine.sameAcrossOccurrences
                ? " closes every occurrence."
                : " does not close every occurrence."}
            </p>
          )}
          <Wave17Chips
            label="Repeated words"
            items={wording.repeatedWords.slice(0, 24).map((word) => `${word.word} ×${word.count}`)}
            emptyText="no word repeats across the stated wording."
          />
          <Wave17Chips
            label="Repeated phrases"
            items={wording.repeatedPhrases.slice(0, 24).map((phrase) => `${phrase.phrase} ×${phrase.count}`)}
            emptyText="no phrase repeats at the searched lengths."
          />
          {titleReading.stated && (
            <p className="vp-tools-note">
              Title “{titleReading.stated}” lands {titleReading.hitCount}{" "}
              times ({titleReading.expandedHitCount} counting repeats)
              {titleReading.shareOfOccurrences !== null
                ? `, in ${wave17Share(titleReading.shareOfOccurrences)} of occurrences`
                : ""}
              {titleReading.firstHit
                ? `; first in occurrence ${titleReading.firstHit.occurrenceIndex + 1}`
                : ""}.
            </p>
          )}
        </>
      )}

      {show("returns") && reading.occurrenceCount > 0 && (
        <>
          <SectionHeading
            title="Returns against the first stated occurrence"
            explanation="Wording, melody, and rhythm compared channel by channel."
          />
          <ul className="vp-tools-list">
            {reading.returns.slice(0, WAVE18_ROW_CAP).map((ret) => {
              const occurrence = reading.occurrences[ret.occurrenceIndex];
              return (
                <li key={ret.occurrenceIndex} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    Occurrence {ret.occurrenceIndex + 1}
                    {occurrence?.label ? ` — ${occurrence.label}` : ""}
                    {occurrence?.role ? ` · ${occurrence.role}` : ""}
                    {occurrence?.voice ? ` · ${occurrence.voice}` : ""}
                  </span>
                  <span className="vp-tools-row__text">
                    {occurrence?.text
                      ? `“${snippetOf(occurrence.text)}” `
                      : "No wording stated. "}
                    Wording: {HOOK_RELATION_LABELS[ret.wording.relation] ?? ret.wording.relation}
                    {ret.wording.sharedWordShare !== null
                      ? ` (${wave17Share(ret.wording.sharedWordShare)} words shared)`
                      : ""}
                    {ret.wording.addedWords.length > 0
                      ? `; adds ${ret.wording.addedWords.slice(0, 8).join(", ")}`
                      : ""}
                    {ret.wording.setAsideWords.length > 0
                      ? `; sets aside ${ret.wording.setAsideWords.slice(0, 8).join(", ")}`
                      : ""}.
                  </span>
                  <span className="vp-tools-row__text">
                    Melody: {HOOK_RELATION_LABELS[ret.melody.relation] ?? ret.melody.relation}
                    {ret.melody.transpositionSemitones !== null
                      ? ` by ${ret.melody.transpositionSemitones} semitones`
                      : ""}
                    {`; rhythm: ${HOOK_RELATION_LABELS[ret.rhythm.relation] ?? ret.rhythm.relation}`}.
                  </span>
                  {occurrence && occurrence.unreadNotes.length > 0 && (
                    <span className="vp-tools-row__text">
                      Unread notes:{" "}
                      {occurrence.unreadNotes.map((note) =>
                        `${note.given} (${note.reason})`).join("; ")}.
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {reading.returns.length > WAVE18_ROW_CAP && (
            <p className="vp-tools-note">
              Showing {WAVE18_ROW_CAP} of {reading.returns.length} occurrences.
            </p>
          )}
        </>
      )}

      {show("notes") && reading.occurrenceCount > 0 && (
        <>
          <SectionHeading
            title="Notes and rhythm"
            explanation="Stated notes and onsets; spelling read as written."
          />
          <div className="vp-tools-stats">
            <StatCard name="Pitched notes" value={String(reading.notes.totalPitchedNotes)} explanation={`${reading.notes.totalRests} rests, ${reading.notes.unreadNoteCount} unread.`} />
            <StatCard name="Distinct pitch sequences" value={String(reading.notes.distinctPitchSequences)} explanation={`${reading.notes.distinctIntervalSequences} interval sequences.`} />
            <StatCard name="Onset patterns" value={String(reading.rhythm.distinctOnsetPatterns)} explanation={`${reading.rhythm.occurrencesStatingOnsets} occurrences state onsets.`} />
            <StatCard name="Mean onset gap" value={reading.rhythm.onsetGapsBeats.mean === null ? "not stated" : `${formatNumber(reading.rhythm.onsetGapsBeats.mean)} beats`} explanation="Gaps between successive stated onsets." />
          </div>
          <p className="vp-tools-note">
            A note name without an octave states a pitch class, not
            a pitch, and is listed unread rather than placed in a
            guessed octave. Eb4 and D#4 are the same pitch with
            different spellings, named that way.
          </p>
        </>
      )}

      {show("placement") && reading.occurrenceCount > 0 && (
        <>
          <SectionHeading
            title="Placement, roles, and intensity"
            explanation="Only where stated; shares name what they are shares of."
          />
          <div className="vp-tools-stats">
            <StatCard name="First stated start" value={placement.byBar.firstStart === null ? "not stated" : `bar ${placement.byBar.firstStart}`} explanation={placement.byBar.firstStartShareOfSong === null ? "State song bars for a share." : `${wave17Share(placement.byBar.firstStartShareOfSong)} through the stated song.`} />
            <StatCard name="Hook bars known" value={formatNumber(placement.totals.bars.known)} explanation={placement.totals.bars.complete ? "Every occurrence states its bars." : `${placement.totals.bars.occurrencesMissing} occurrences state no bars.`} />
            <StatCard name="Intensity shape" value={intensity.shape} explanation={`${intensity.stated} occurrences state intensity.`} />
            <StatCard name="Label changes" value={String(reading.labels.changes)} explanation={`${reading.roles.changes} role changes, ${reading.voices.changes} voice changes.`} />
          </div>
          <Wave17Chips
            label="Labels as written"
            items={reading.labels.uses.map((use) => `${use.label} ×${use.count}`)}
            emptyText="no labels stated."
          />
          <Wave17Chips
            label="Roles as written"
            items={reading.roles.uses.map((use) => `${use.label} ×${use.count}`)}
            emptyText="no roles stated."
          />
          <Wave17Chips
            label="Voices as written"
            items={reading.voices.uses.map((use) => `${use.label} ×${use.count}`)}
            emptyText="no voices stated."
          />
          {intensity.values.some((value) => value !== null) && (
            <p className="vp-tools-note">
              Intensity as stated:{" "}
              {intensity.values.map((value) =>
                value === null ? "unstated" : String(value)).join(" → ")}
              {intensity.peakIndex !== null
                ? `; highest at occurrence ${intensity.peakIndex + 1}`
                : ""}.
            </p>
          )}
          {placement.tempo.derivedFirstStartSeconds && (
            <p className="vp-tools-note">
              First stated start derives to{" "}
              {formatNumber(placement.tempo.derivedFirstStartSeconds.value)}{" "}
              seconds ({placement.tempo.derivedFirstStartSeconds.basis}).
            </p>
          )}
        </>
      )}

      {show("shapes") && reading.occurrenceCount > 0 && (
        <>
          <SectionHeading
            title="Named return shapes"
            explanation="Exact matches only, all listed, none declared the identity."
          />
          {reading.shapes.length === 0 ? (
            <p className="vp-tools-note">
              No named shape matches exactly. That is a shape of its
              own, not a missing one.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {reading.shapes.map((shape) => (
                <li key={shape.id} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">{shape.name}</span>
                    <span className="vp-tools-row__text">{shape.description}.</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {reading.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
    </section>
  );
}

/* ---------------- Energy arc (energyDepth) ---------------- */

const ENERGY_CHANNEL_LABELS: Record<EnergyChannel, string> = {
  energy: "Energy value",
  dynamics: "Dynamics marking",
  tempo: "Tempo",
  layers: "Active layers",
  density: "Onset density",
  register: "Register",
};

function EnergySection(props: { documentText: string }): JSX.Element {
  const [fromDocument, setFromDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [scaleMin, setScaleMin] = useState("");
  const [scaleMax, setScaleMax] = useState("");
  const [status, setStatus] = useState("");

  const reading = useMemo(
    () => describeEnergy(
      fromDocument ? parseEnergyDocument(props.documentText) : typed,
      { scaleMin: wave18Num(scaleMin), scaleMax: wave18Num(scaleMax) },
    ),
    [fromDocument, props.documentText, typed, scaleMin, scaleMax],
  );
  const subject = reading.subjectChannel
    ? reading.channels[reading.subjectChannel]
    : null;

  return (
    <section className="vp-tools-stack vp-tools-wave19-section" aria-label="Energy arc">
      <SectionHeading
        title="Energy arc: stated energy, point by point"
        explanation="Values, markings, tempo, and layers as you stated them, never guessed."
      />
      <p className="vp-tools-note">
        Energy is read only where stated: a section label states no
        energy, and lyric wording is never turned into a value.
        Dynamics keep their written order as marking steps, apart
        from the numeric channel, and each channel is read on its own.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Read stated marks from this piece",
        text: "Off reads the points you type below instead.",
        pressed: fromDocument,
        onToggle: () => setFromDocument((value) => !value),
      })}
      {!fromDocument && (
        <Wave19TextArea
          id="vp-tools-energy-typed"
          label="Energy points, one per line or separated by semicolons"
          value={typed}
          placeholder="Intro energy=2 dyn=p bars=4; Chorus energy=8 dyn=ff bars=8"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-energy-scale-min" label="Your scale: low end (optional)" value={scaleMin} placeholder="Needs the high end too" type="number" onChange={setScaleMin} />
      <Wave17TextField id="vp-tools-energy-scale-max" label="Your scale: high end (optional)" value={scaleMax} placeholder="Values outside are counted, not clipped" type="number" onChange={setScaleMax} />

      {reading.pointCount === 0 ? (
        <p className="vp-tools-note">
          {fromDocument
            ? "No stated marks read in this piece yet. A line like “energy=6 dyn=mf” under a section header states one."
            : "No points typed yet. One point per line, like “Verse energy=4 dyn=mp bars=8”."}
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{reading.label}</p>
          <div className="vp-tools-stats">
            <StatCard name="Points read" value={String(reading.pointCount)} explanation={`${reading.expandedPointCount} plays counting stated repeats.`} />
            <StatCard name="Subject channel" value={reading.subjectChannel ? ENERGY_CHANNEL_LABELS[reading.subjectChannel] : "none stated"} explanation="Numeric energy where stated, otherwise dynamics." />
            <StatCard name="Arc shape" value={subject ? subject.shape.replace(/-/g, " ") : "not stated"} explanation="The stated values' shape; no shape is required." />
            <StatCard name="Peak position" value={subject ? subject.peakZone.replace(/-/g, " ") : "not stated"} explanation="Where the highest stated value falls." />
          </div>

          <Wave19Rows
            title="Points as stated"
            explanation="Each point with the channels stated on it, in order."
            emptyText="No points stated yet."
            rows={reading.points.map((point, index) => ({
              name: point.label || `Point ${index + 1}`,
              text: [
                point.energy !== null ? `energy ${point.energy}` : null,
                point.dynamics ? `dynamics ${point.dynamics}` : null,
                point.bpm !== null ? `${point.bpm} BPM` : null,
                point.layers !== null ? `${point.layers} layers` : null,
                point.density !== null ? `density ${point.density}` : null,
                point.delivery ? `delivery “${point.delivery}”` : null,
                point.bars !== null ? `${point.bars} bars` : null,
              ].filter(Boolean).join(" · ") || "label only; nothing stated.",
            }))}
          />
          <Wave19Rows
            title="Channels"
            explanation="Each stated channel as its own arc: range, shape, and steps."
            emptyText="No channel is stated yet."
            rows={ENERGY_CHANNELS
              .map((channel) => reading.channels[channel])
              .filter((arc) => arc.stated > 0)
              .map((arc) => ({
                name: ENERGY_CHANNEL_LABELS[arc.channel],
                text: `Stated at ${arc.stated} points (${arc.unit}), ` +
                  `${wave19NumText(arc.min)} to ${wave19NumText(arc.max)}, ` +
                  `shape ${arc.shape.replace(/-/g, " ")}, ` +
                  `${arc.directions.rising} rises, ${arc.directions.falling} falls, ` +
                  `${arc.directions.same} level steps.`,
              }))}
          />
          {subject && subject.steps.length > 0 && (
            <Wave19Rows
              title="Steps in the subject channel"
              explanation="Point-to-point changes in the channel the shape was read from."
              emptyText="One stated point, so no steps yet."
              rows={subject.steps.map((step) => ({
                name: `${step.fromLabel} to ${step.toLabel}`,
                text: `${step.direction}, change ${formatNumber(step.delta, 2)}` +
                  (step.unstatedBetween > 0
                    ? `, across ${step.unstatedBetween} unstated points`
                    : "") + ".",
              }))}
            />
          )}
          <Wave19Rows
            title="Named shapes matched"
            explanation="Every exact shape match, with none declared the song's identity."
            emptyText="No named shape matches the stated values exactly."
            rows={reading.namedShapes.map((shape) => ({
              name: shape.name,
              text: shape.description,
            }))}
          />
          <Wave19Rows
            title="Channels moving together"
            explanation="Steps where two stated channels move the same or opposite way."
            emptyText="No two channels are stated at enough shared points yet."
            rows={reading.pairs
              .filter((pair) => pair.pairedSteps > 0)
              .map((pair) => ({
                name: `${ENERGY_CHANNEL_LABELS[pair.a]} + ${ENERGY_CHANNEL_LABELS[pair.b]}`,
                text: `${pair.sameDirection} steps the same way, ` +
                  `${pair.oppositeDirection} opposite, ${pair.oneFlat + pair.bothFlat} with a level side.`,
              }))}
          />
          <Wave17Chips
            label="Delivery words as written"
            items={reading.deliveryUses.uses.map((use) => `${use.word} ×${use.count}`)}
            emptyText="none stated."
          />
          <Wave17Chips
            label="Instruments as written"
            items={reading.instrumentUses.uses.map((use) => `${use.word} ×${use.count}`)}
            emptyText="none stated."
          />
          {reading.unread.length > 0 && (
            <Wave19Rows
              title="Input not read"
              explanation="Chunks the parser could not read, listed with the reason."
              emptyText="Everything typed was read."
              rows={reading.unread.map((item) => ({
                name: snippetOf(item.given, 60),
                text: item.reason,
              }))}
            />
          )}
          {reading.assumptions.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(reading.label, "Copied the energy reading.", setStatus)}
          >
            Copy energy reading
          </button>
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 20: cadence / setting / goal / beat / flow / antonym           */
/* ------------------------------------------------------------------ */

/* ---------------- Cadence depth (cadenceDepth) ---------------- */

type CadenceView =
  | "all" | "groups" | "contour" | "pauses" | "closes" | "cycles" | "tempo";

const CADENCE_VIEWS: readonly { id: CadenceView; name: string; explanation: string }[] = [
  { id: "all", name: "All cadence readings", explanation: "Breath groups, contour, pauses, closes, cycles, and tempo together." },
  { id: "groups", name: "Breath groups", explanation: "Phrase units between marked pauses, banded by word length." },
  { id: "contour", name: "Length contour", explanation: "How group lengths step, run, peak, and divide into thirds." },
  { id: "pauses", name: "Pause architecture", explanation: "Every marked pause by kind, weight, density, and longest stretch." },
  { id: "closes", name: "Openings & closes", explanation: "How the piece, stanzas, sections, and voices open and land." },
  { id: "cycles", name: "Length cycles", explanation: "Exact repeating lengths, recurring patterns, and equal members." },
  { id: "tempo", name: "Delivery tempo", explanation: "How long a steady reading runs at a rate you supply." },
];

const CADENCE_PAUSE_LABELS: Record<CadencePauseKind, string> = {
  comma: "Comma",
  semicolon: "Semicolon",
  colon: "Colon",
  period: "Period",
  question: "Question mark",
  exclamation: "Exclamation mark",
  ellipsis: "Ellipsis",
  dash: "Dash",
  slash: "Slash",
  "line-break": "Line break",
  "stanza-break": "Stanza break",
  "piece-end": "Unmarked piece end",
};

function cadenceScopeName(
  scopeKind: string,
  label: string | number | null,
): string {
  if (scopeKind === "piece") return "The whole piece";
  if (scopeKind === "stanza") return `Stanza ${Number(label) + 1}`;
  if (label === null) return scopeKind === "voice" ? "Unlabelled voice" : "Unheaded part";
  return String(label);
}

function CadenceSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<CadenceView>("all");
  const [useLabels, setUseLabels] = useState(true);
  const [rateKind, setRateKind] = useState<"syllables" | "words">("syllables");
  const [rate, setRate] = useState("");
  const [pauseSeconds, setPauseSeconds] = useState("");
  const [targetSeconds, setTargetSeconds] = useState("");
  const [featureId, setFeatureId] = useState<string>(CADENCE_DEPTH_FEATURES[0].id);
  const [status, setStatus] = useState("");
  const show = (id: Exclude<CadenceView, "all">): boolean => view === "all" || view === id;

  const parsed = useMemo(() => {
    const lines: CadenceDepthLineInput[] = [];
    const docLineNumbers: number[] = [];
    let section: string | undefined;
    let stanza = 0;
    let total = 0;
    props.documentText.split(/\r\n|\r|\n/).forEach((raw, index) => {
      const header = headerLabel(raw);
      if (header !== null) { section = header; stanza += 1; return; }
      const text = raw.trim();
      if (text === "") { stanza += 1; return; }
      total += 1;
      if (lines.length >= WAVE18_LINE_CAP) return;
      const labelled = useLabels
        ? /^([A-Za-z][A-Za-z0-9' -]{0,29}):\s+(\S.*)$/.exec(text)
        : null;
      lines.push({
        text: labelled ? labelled[2] : text,
        voice: labelled ? labelled[1].trim() : undefined,
        section,
        stanzaIndex: stanza,
      });
      docLineNumbers.push(index + 1);
    });
    return { lines, docLineNumbers, total };
  }, [props.documentText, useLabels]);

  const analysis = useMemo(
    () => analyzeCadenceDepth({
      lines: parsed.lines,
      syllablesPerMinute: rateKind === "syllables" ? wave18Num(rate) : undefined,
      wordsPerMinute: rateKind === "words" ? wave18Num(rate) : undefined,
      pauseSecondsPerWeight: wave18Num(pauseSeconds),
      targetSeconds: wave18Num(targetSeconds),
    }),
    [parsed, rateKind, rate, pauseSeconds, targetSeconds],
  );
  const { breathGroups, contour, pauses, openingsAndCloses, periodicity, groups, tempo } =
    analysis;
  const lineNo = (groupIndex: number): number => {
    const group = breathGroups.groups[groupIndex];
    return group ? (parsed.docLineNumbers[group.lineIndex] ?? group.lineIndex + 1) : groupIndex + 1;
  };
  const feature = CADENCE_DEPTH_FEATURES.find((item) => item.id === featureId);
  const piece = openingsAndCloses.piece;

  return (
    <section className="vp-tools-stack vp-tools-wave20-section" aria-label="Cadence depth">
      <SectionHeading
        title="Cadence depth: how phrases rise and land"
        explanation="Breath groups, length shape, marked pauses, closes, and cycles."
      />
      <p className="vp-tools-note">
        A breath group is a punctuation-and-line-break unit, not a
        measured breath: a performer may breathe inside a long group
        or carry across a comma. Syllable lengths are spelling
        estimates, pause weights compare marks with each other, and
        length words describe unit lengths only — never loudness,
        speed, or feeling.
        {parsed.total > parsed.lines.length
          ? ` Reading the first ${parsed.lines.length} of ${parsed.total} written lines.`
          : ""}
      </p>
      {analysis.summary.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which cadence reading to show"
        options={CADENCE_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Use “Name:” line starts as voice labels",
        text: "Off reads every line as one unlabelled voice.",
        pressed: useLabels,
        onToggle: () => setUseLabels((value) => !value),
      })}
      <Wave17Select
        id="vp-tools-cadence-rate-kind"
        label="Delivery rate counts"
        value={rateKind}
        options={[
          { value: "syllables", label: "Estimated syllables per minute" },
          { value: "words", label: "Words per minute" },
        ]}
        onChange={setRateKind}
      />
      <Wave17TextField id="vp-tools-cadence-rate" label="Your delivery rate per minute (optional)" value={rate} placeholder="Blank means no tempo is guessed" type="number" onChange={setRate} />
      <Wave17TextField id="vp-tools-cadence-pause-seconds" label="Seconds per pause-weight unit (optional)" value={pauseSeconds} placeholder="Blank leaves pauses untimed" type="number" onChange={setPauseSeconds} />
      <Wave17TextField id="vp-tools-cadence-target" label="Target duration in seconds (optional)" value={targetSeconds} placeholder="Read back as the rate it implies" type="number" onChange={setTargetSeconds} />

      {breathGroups.groupCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Write some lines and the cadence
          readings will appear here.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard name="Breath groups" value={String(breathGroups.groupCount)} explanation={`Across ${breathGroups.writtenLineCount} lines and ${breathGroups.stanzaCount} stanzas.`} />
            <StatCard name="Mean group length" value={`${wave19NumText(breathGroups.wordLengthStats.mean)} words`} explanation={`Median ${wave19NumText(breathGroups.wordLengthStats.median)} words; syllables estimated.`} />
            <StatCard name="Marked pauses" value={wave19NumText(pauses.pausesPer100Words)} explanation="Marked pauses per 100 words, by the marks on the page." />
            <StatCard name="How it lands" value={piece.closeShape.replace(/-/g, " ")} explanation={piece.closingWord ? `Final group ends on “${piece.closingWord}”.` : "No closing word read yet."} />
          </div>

          {show("groups") && (
            <Wave19Rows
              title="Group length bands"
              explanation="How many breath groups fall in each stated word-length band."
              emptyText="No breath groups read yet."
              rows={breathGroups.bands
                .filter((band) => band.groupCount > 0)
                .map((band) => ({
                  name: band.band[0].toUpperCase() + band.band.slice(1),
                  text: `${band.groupCount} groups (${wave17Share(band.share)}), ` +
                    `${band.wordCount} words in this band.`,
                }))}
            />
          )}
          {show("groups") && (
            <Wave19Rows
              title="Breath groups in order"
              explanation="Each phrase unit with its length, band, and closing mark."
              emptyText="No breath groups read yet."
              rows={breathGroups.groups.map((group) => ({
                name: `Group ${group.index + 1} · line ${lineNo(group.index)}`,
                text: `“${snippetOf(group.text, 90)}” — ${group.wordCount} words, ` +
                  `about ${group.syllableEstimate} syllables, ${group.lengthBand}, ` +
                  `ends ${CADENCE_PAUSE_LABELS[group.boundaryKind].toLowerCase()}.`,
              }))}
            />
          )}

          {show("contour") && (
            <Wave19Rows
              title="Length contour"
              explanation="Steps between neighbouring group lengths, and the thirds shape."
              emptyText="Fewer than two groups, so no contour yet."
              rows={[
                {
                  name: "Group lengths",
                  text: `${contour.groups.lengths.join(", ")} words. ` +
                    `${contour.groups.risingStepCount} rising, ` +
                    `${contour.groups.fallingStepCount} falling, ` +
                    `${contour.groups.levelStepCount} level steps` +
                    (contour.groups.signature ? ` (${contour.groups.signature})` : "") + ".",
                },
                {
                  name: "Beginning, middle, and end",
                  text: `Mean group length by thirds: ` +
                    `${contour.groups.thirds.means.map((mean) => wave19NumText(mean)).join(", ")} ` +
                    `words; shape ${contour.groups.thirds.shape.replace(/-/g, " ")}.`,
                },
                ...contour.groups.runs.map((run) => ({
                  name: `${run.kind[0].toUpperCase() + run.kind.slice(1)} run`,
                  text: `Groups ${run.startIndex + 1}–${run.endIndex + 1}: ` +
                    `${run.lengths.join(", ")} words.`,
                })),
                ...(contour.groups.peakIndexes.length > 0
                  ? [{
                      name: "Peaks and valleys",
                      text: `Longer than both neighbours: groups ` +
                        `${contour.groups.peakIndexes.map((i) => i + 1).join(", ")}. ` +
                        (contour.groups.valleyIndexes.length > 0
                          ? `Shorter than both: groups ${contour.groups.valleyIndexes.map((i) => i + 1).join(", ")}.`
                          : "No strict valleys."),
                    }]
                  : []),
              ]}
            />
          )}

          {show("pauses") && (
            <Wave19Rows
              title="Marked pauses by kind"
              explanation="Group endings by mark, with the stated relative weight."
              emptyText="No marked pauses read yet."
              rows={pauses.counts
                .filter((count) => count.count > 0)
                .map((count) => ({
                  name: CADENCE_PAUSE_LABELS[count.kind],
                  text: `${count.count} endings (${wave17Share(count.share)}), ` +
                    `relative weight ${count.weight} each.`,
                }))}
            />
          )}
          {show("pauses") && (
            <Wave19Rows
              title="Longest stretches"
              explanation="The longest runs without a strong or any punctuated pause."
              emptyText="No groups yet, so no stretches to read."
              rows={[
                ...(pauses.longestStretchWithoutStrongPause
                  ? [{
                      name: "Without a strong pause",
                      text: `Groups ${pauses.longestStretchWithoutStrongPause.startGroupIndex + 1}–` +
                        `${pauses.longestStretchWithoutStrongPause.endGroupIndex + 1}: ` +
                        `${pauses.longestStretchWithoutStrongPause.wordCount} words, ` +
                        `about ${pauses.longestStretchWithoutStrongPause.syllableEstimate} syllables.`,
                    }]
                  : []),
                ...(pauses.longestStretchWithoutPunctuatedPause
                  ? [{
                      name: "Without a punctuated pause",
                      text: `Groups ${pauses.longestStretchWithoutPunctuatedPause.startGroupIndex + 1}–` +
                        `${pauses.longestStretchWithoutPunctuatedPause.endGroupIndex + 1}: ` +
                        `${pauses.longestStretchWithoutPunctuatedPause.wordCount} words. ` +
                        "Line breaks alone do not break this stretch.",
                    }]
                  : []),
                {
                  name: "Pause weight",
                  text: `${pauses.lightPauseCount} light, ${pauses.mediumPauseCount} medium, ` +
                    `${pauses.strongPauseCount} strong; total relative weight ` +
                    `${pauses.totalPauseWeight}, ${wave19NumText(pauses.pauseWeightPer100Words)} per 100 words.`,
                },
              ]}
            />
          )}

          {show("closes") && (
            <Wave19Rows
              title="Openings and closes"
              explanation="First and final groups against the groups around them."
              emptyText="No groups yet, so nothing opens or lands."
              rows={[
                piece,
                ...openingsAndCloses.stanzas,
                ...openingsAndCloses.sections,
                ...openingsAndCloses.voices,
              ].map((scope) => ({
                name: cadenceScopeName(scope.scopeKind, scope.label),
                text: `${scope.groupCount} groups. Opens on “${scope.openingWord ?? "—"}” ` +
                  `(${scope.openingShape.replace(/-/g, " ")}), lands on ` +
                  `“${scope.closingWord ?? "—"}” (${scope.closeShape.replace(/-/g, " ")}` +
                  (scope.terminalKind
                    ? `, ${CADENCE_PAUSE_LABELS[scope.terminalKind].toLowerCase()}`
                    : "") + ").",
              }))}
            />
          )}
          {show("closes") && openingsAndCloses.closingWordReturns.length > 0 && (
            <Wave19Rows
              title="Closing words that return"
              explanation="Words more than one stanza, section, or voice lands on."
              emptyText="No closing word returns across scopes."
              rows={openingsAndCloses.closingWordReturns.map((item) => ({
                name: item.word,
                text: `Lands ${item.count} closes: ${item.scopes.join(", ")}.`,
              }))}
            />
          )}
          {show("closes") && (groups.sections.length > 1 || groups.voices.length > 1) && (
            <Wave19Rows
              title="Sections and voices side by side"
              explanation="Mean group length and strong-pause share, first appearance first."
              emptyText="One section and voice only, so nothing to set side by side."
              rows={[...groups.sections, ...groups.voices].map((profile) => ({
                name: cadenceScopeName(profile.scopeKind, profile.label),
                text: `${profile.groupCount} groups, mean ${wave19NumText(profile.meanGroupWords)} words, ` +
                  `strong pauses ${profile.strongPauseShare === null ? "not stated" : wave17Share(profile.strongPauseShare)}, ` +
                  `closes ${profile.closeShape.replace(/-/g, " ")}.`,
              }))}
            />
          )}

          {show("cycles") && (
            <Wave19Rows
              title="Length cycles and patterns"
              explanation="Exact cycles first, then recurring short length patterns."
              emptyText="No recurring length pattern read yet."
              rows={[
                {
                  name: periodicity.wordPeriod.period !== null
                    ? `Exact ${periodicity.wordPeriod.period}-group cycle`
                    : "No exact cycle",
                  text: periodicity.wordPeriod.period !== null
                    ? `${periodicity.wordPeriod.cycle.join("-")} words, ` +
                      `${wave19NumText(periodicity.wordPeriod.cyclesRun)} cycles run.`
                    : `Most common length ${periodicity.modalLength ?? "—"} words ` +
                      `(${periodicity.modalLengthCount} of ${periodicity.groupCount} groups). ` +
                      "A near-cycle shows in the patterns below.",
                },
                ...periodicity.recurringPatterns.map((pattern) => ({
                  name: pattern.lengths.join("-"),
                  text: `${pattern.occurrenceCount} non-overlapping occurrences, ` +
                    `starting at groups ${pattern.startIndexes.map((i) => i + 1).join(", ")}.`,
                })),
                ...periodicity.equalMemberRuns.map((run) => ({
                  name: "Equal members",
                  text: `Groups ${run.startIndex + 1}–${run.endIndex + 1} each run ` +
                    `${run.lengths[0]} words.`,
                })),
              ]}
            />
          )}

          {show("tempo") && (
            <Wave19Rows
              title="Delivery tempo"
              explanation="Steady-reading time at your rate; nothing is assumed."
              emptyText="Supply a delivery rate above to time a steady reading."
              rows={tempo.totalSeconds === null && tempo.impliedRatePerMinute === null
                ? []
                : [
                    ...(tempo.totalSeconds !== null
                      ? [{
                          name: "Steady reading",
                          text: `${wave19NumText(tempo.totalSeconds)} seconds at ` +
                            `${tempo.ratePerMinute} ${tempo.rateKind === "words-per-minute" ? "words" : "estimated syllables"} ` +
                            `a minute${tempo.totalIncludesPauses ? ", timed pauses inside it" : " of speaking time, pauses untimed"}.`,
                        }]
                      : []),
                    ...(tempo.pauseSeconds !== null
                      ? [{
                          name: "Timed pauses",
                          text: `${wave19NumText(tempo.pauseSeconds)} seconds of marked pause ` +
                            `at your seconds-per-weight figure.`,
                        }]
                      : []),
                    ...(tempo.impliedRatePerMinute !== null
                      ? [{
                          name: "Rate your target implies",
                          text: `${wave19NumText(tempo.impliedRatePerMinute)} ` +
                            `${tempo.impliedRateKind === "words-per-minute" ? "words" : "estimated syllables"} ` +
                            `a minute for ${tempo.targetSeconds} seconds.`,
                        }]
                      : []),
                  ]}
            />
          )}
          {analysis.notes.map((line, index) => (
            <p key={`note-${index}`} className="vp-tools-note">{line}</p>
          ))}
        </>
      )}

      <Wave17Select
        id="vp-tools-cadence-feature"
        label="What each cadence reading means"
        value={featureId}
        options={CADENCE_DEPTH_FEATURES.map((item) => ({ value: item.id, label: item.name }))}
        onChange={setFeatureId}
      />
      {feature && (
        <div className="vp-tools-card">
          <p className="vp-tools-card__text">{feature.definition}</p>
          <p className="vp-tools-card__text"><strong>Tradition:</strong> {feature.tradition}</p>
          <p className="vp-tools-card__text"><strong>How it is read:</strong> {feature.detection}</p>
          <p className="vp-tools-card__text"><strong>Where sight runs out:</strong> {feature.limits}</p>
          <p className="vp-tools-card__text"><strong>Example:</strong> {feature.example}</p>
        </div>
      )}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          analysis.summary.join("\n"),
          "Copied the cadence summary.",
          setStatus,
        )}
      >
        Copy cadence summary
      </button>
    </section>
  );
}

/* ---------------- Flow phrasing (flowDepth) ---------------- */

type FlowPhrasingView =
  | "all" | "bars" | "density" | "phrases" | "breath" | "patterns" | "groups";

const FLOW_PHRASING_VIEWS: readonly { id: FlowPhrasingView; name: string; explanation: string }[] = [
  { id: "all", name: "All phrasing readings", explanation: "Bars, density, phrases, breath, patterns, and groups together." },
  { id: "bars", name: "Bars as read", explanation: "Each bar's syllables, density, breaths, and stated marks." },
  { id: "density", name: "Density & switches", explanation: "Syllables per bar and beat, shape, steps, and switch points." },
  { id: "phrases", name: "Phrases & placement", explanation: "Phrase lengths, boundaries, crossings, and stated entries." },
  { id: "breath", name: "Breath & runs", explanation: "Written breath marks, pauses, and runs between them." },
  { id: "patterns", name: "Patterns & shapes", explanation: "Repeated counts and every exact named-shape match." },
  { id: "groups", name: "Sections & voices", explanation: "How sections, kinds, and voices carry the phrasing." },
];

const FLOW_BAND_LABELS: Record<DensityBand, string> = {
  "no-syllables": "no syllables",
  "under-one-per-beat": "under one per beat",
  "one-to-under-two-per-beat": "one to under two per beat",
  "two-to-under-three-per-beat": "two to under three per beat",
  "three-or-more-per-beat": "three or more per beat",
};

function FlowPhrasingSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<FlowPhrasingView>("all");
  const [fromDocument, setFromDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [bpm, setBpm] = useState("");
  const [switchPercent, setSwitchPercent] = useState("");
  const [patternLengths, setPatternLengths] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<FlowPhrasingView, "all">): boolean =>
    view === "all" || view === id;

  const reading = useMemo(
    () => describeFlow(
      fromDocument ? parseFlowDocument(props.documentText) : typed,
      {
        beatsPerBar: wave18Num(beatsPerBar),
        bpm: wave18Num(bpm) ?? null,
        switchShare: wave18Num(switchPercent) === undefined
          ? undefined
          : (wave18Num(switchPercent) as number) / 100,
        patternLengths: patternLengths.trim() === ""
          ? undefined
          : wave17Words(patternLengths).map(Number),
      },
    ),
    [fromDocument, props.documentText, typed, beatsPerBar, bpm,
      switchPercent, patternLengths],
  );
  const { density, phrases, breath, placement, tempo, patterns, marks } = reading;

  return (
    <section className="vp-tools-stack vp-tools-wave20-section" aria-label="Flow phrasing">
      <SectionHeading
        title="Flow phrasing: breath, density, and switches"
        explanation="Written phrases between breath marks, bar by bar."
      />
      <p className="vp-tools-note">
        Breath and pause are read only where written: “/” is a
        breath mark, “//” a breath with a pause, “...” a written
        pause, “|” a barline, “(…)” an aside, “*word*” emphasis,
        and “word~” a held word. Syllables without a stated count
        are spelling estimates and say so. Phrase placement
        assumes syllables spread evenly across the bar; performed
        timing and pocket are not modelled here.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which phrasing reading to show"
        options={FLOW_PHRASING_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Read bars from this piece",
        text: "Off reads the bars or counts you type below instead.",
        pressed: fromDocument,
        onToggle: () => setFromDocument((value) => !value),
      })}
      {!fromDocument && (
        <Wave19TextArea
          id="vp-tools-flow-typed"
          label="Bars: counts, field chunks, or lyric lines"
          value={typed}
          placeholder={"8 8 12 8 — or one lyric line per bar, with / breath marks"}
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-flow-beats-per-bar" label="Beats per bar, 1–16 (optional)" value={beatsPerBar} placeholder="Blank reads bars four beats long, and says so" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-flow-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Blank leaves every time field unstated" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-flow-switch" label="Density switch: relative change in percent (optional)" value={switchPercent} placeholder="Default 25 percent" type="number" onChange={setSwitchPercent} />
      <Wave17TextField id="vp-tools-flow-patterns" label="Pattern lengths to look for (comma-separated, optional)" value={patternLengths} placeholder="Default 2, 3, 4 bars" onChange={setPatternLengths} />

      {reading.barCount === 0 ? (
        <p className="vp-tools-note">
          {fromDocument
            ? "No bars read in this piece yet. One lyric line is one bar; [Section] headers carry forward."
            : "No bars typed yet. Try counts like “8 8 12 8” or lyric lines with / breath marks."}
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{reading.label}</p>
          <div className="vp-tools-stats">
            <StatCard name="Bars read" value={String(reading.barCount)} explanation={`${reading.expandedBarCount} plays counting stated repeats.`} />
            <StatCard name="Syllables" value={String(reading.totalSyllables)} explanation={`${reading.estimatedBars} bars estimated from spelling.`} />
            <StatCard name="Density shape" value={density.shape.replace(/-/g, " ")} explanation={`${density.switchCount} switches at the stated share.`} />
            <StatCard name="Phrases" value={String(phrases.phraseCount)} explanation={phrases.phrasesPerBar === null ? "Per-bar phrase count not stated." : `${formatNumber(phrases.phrasesPerBar)} phrases per bar.`} />
          </div>

          {show("bars") && (
            <Wave19Rows
              title="Bars as read"
              explanation="Syllables, density band, breaths, and marks per bar."
              emptyText="No bars read yet."
              rows={reading.bars.map((bar) => ({
                name: bar.label || `Bar ${bar.index + 1}`,
                text: [
                  bar.section ? bar.section : null,
                  bar.voice ? `voice ${bar.voice}` : null,
                  bar.syllables === null
                    ? "syllables not stated"
                    : `${bar.syllables} syllables${bar.syllablesEstimated ? " (estimated)" : ""}`,
                  bar.band ? FLOW_BAND_LABELS[bar.band] : null,
                  bar.breaths === null ? null : `${bar.breaths} breath marks`,
                  bar.pauses ? `${bar.pauses} written pauses` : null,
                  bar.pickup ? "pickup entry stated" : null,
                  bar.text ? `“${snippetOf(bar.text, 70)}”` : null,
                ].filter(Boolean).join(" · ") + ".",
              }))}
            />
          )}

          {show("density") && (
            <Wave19Rows
              title="Density and switches"
              explanation="Syllables per bar in order, with steps that switch."
              emptyText="No bar states syllables yet, so density is unstated."
              rows={[
                ...(density.valuesPerBar.length > 0
                  ? [{
                      name: "Syllables per bar",
                      text: `${density.valuesPerBar.join(", ")}. Shape ` +
                        `${density.shape.replace(/-/g, " ")}; mean ` +
                        `${wave19NumText(density.stats.mean)}, median ` +
                        `${wave19NumText(density.stats.median)} per bar.`,
                    }]
                  : []),
                ...density.bandUse
                  .filter((band) => band.bars > 0)
                  .map((band) => ({
                    name: FLOW_BAND_LABELS[band.band],
                    text: `${band.bars} bars` +
                      (band.share === null ? "." : ` (${wave17Share(band.share)}).`),
                  })),
                ...density.switches.map((step) => ({
                  name: `Switch at bar ${step.toBar + 1}`,
                  text: `${formatNumber(step.fromDensity)} to ${formatNumber(step.toDensity)} ` +
                    `syllables per bar (${step.direction}` +
                    (step.ratio === null ? ", out of a rest bar" : `, ×${formatNumber(step.ratio, 2)}`) +
                    "). A count, not a verdict on the switch.",
                })),
              ]}
            />
          )}

          {show("phrases") && (
            <Wave19Rows
              title="Phrases and placement"
              explanation="Phrase lengths, boundaries, and barline crossings."
              emptyText="No phrases read yet. Breath marks split phrases."
              rows={[
                ...(phrases.phraseCount > 0
                  ? [{
                      name: "Phrase lengths",
                      text: `${phrases.phraseCount} phrases; mean ` +
                        `${wave19NumText(phrases.lengthStats.mean)} syllables, longest ` +
                        `${phrases.longestPhrase ? phrases.longestPhrase.syllables : "—"}, ` +
                        `shortest ${phrases.shortestPhrase ? phrases.shortestPhrase.syllables : "—"}.`,
                    }]
                  : []),
                ...phrases.boundaryUse
                  .filter((boundary) => boundary.count > 0)
                  .map((boundary) => ({
                    name: `Ends at ${boundary.boundary.replace(/-/g, " ")}`,
                    text: `${boundary.count} phrases end this way.`,
                  })),
                {
                  name: "Barline crossings",
                  text: `${phrases.crossingPhrases} phrases still sounding at a barline ` +
                    "under the even-spread reading" +
                    (phrases.crossingShare === null
                      ? "."
                      : ` (${wave17Share(phrases.crossingShare)}).`),
                },
                {
                  name: "Stated entries",
                  text: placement.barsStatingStart === 0
                    ? "No bar states its start beat, so entry placement is unstated."
                    : `${placement.downbeatEntries} downbeat, ${placement.pickupEntries} pickup, ` +
                      `${placement.lateEntries} late, ${placement.offbeatEntries} offbeat entries stated.`,
                },
                ...(tempo.durationSeconds !== null
                  ? [{
                      name: "At your tempo",
                      text: `${formatNumber(tempo.durationSeconds)} seconds across ` +
                        `${tempo.totalBeats} beats at ${tempo.bpm} BPM.`,
                    }]
                  : []),
              ]}
            />
          )}

          {show("breath") && (
            <Wave19Rows
              title="Breath, pauses, and runs"
              explanation="Written marks only; silence is a fact about the writing."
              emptyText="No breath or pause marks stated yet."
              rows={[
                {
                  name: "Breath marks",
                  text: breath.barsStatingBreaths === 0
                    ? "No bar states breath marks, so breath counts are unstated."
                    : `${breath.breaths} marks across ${breath.barsWithBreaths} bars` +
                      (breath.breathsPerHundredSyllables === null
                        ? "."
                        : `, ${formatNumber(breath.breathsPerHundredSyllables)} per 100 syllables.`),
                },
                {
                  name: "Written pauses",
                  text: breath.barsStatingPauses === 0
                    ? "No bar states written pauses."
                    : `${breath.pauses} pauses across ${breath.barsWithPauses} bars` +
                      (breath.pauseShareOfBeats === null
                        ? "; pause length not stated everywhere."
                        : `, ${wave17Share(breath.pauseShareOfBeats)} of written beats.`),
                },
                {
                  name: "Runs between breath marks",
                  text: breath.runsBetweenBreaths.complete
                    ? `${breath.runsBetweenBreaths.runCount} runs; longest ` +
                      `${breath.runsBetweenBreaths.longestRun ?? "—"} syllables, ` +
                      `${breath.runsBetweenBreaths.longRuns} runs of 24 or more.`
                    : "Incomplete: some bars state no breath positions, so runs " +
                      "are not treated as one long run.",
                },
                {
                  name: "Held, emphasis, asides",
                  text: marks.barsStatingMarks === 0
                    ? "No bar states held words, emphasis, or asides."
                    : `${marks.held} held, ${marks.emphasis} emphasis, ` +
                      `${marks.asides} asides (${marks.asideSyllables} aside syllables apart).`,
                },
              ]}
            />
          )}
          {show("breath") && (marks.emphasisWordUse.length > 0 || marks.heldWordUse.length > 0) && (
            <>
              <Wave17Chips
                label="Emphasis words as written"
                items={marks.emphasisWordUse.map((use) => `${use.word} ×${use.count}`)}
                emptyText="none stated."
              />
              <Wave17Chips
                label="Held words as written"
                items={marks.heldWordUse.map((use) => `${use.word} ×${use.count}`)}
                emptyText="none stated."
              />
            </>
          )}

          {show("patterns") && (
            <Wave19Rows
              title="Repeated patterns"
              explanation="Syllable and phrase sequences that occur more than once."
              emptyText="No repeated pattern at the lengths read."
              rows={[
                ...patterns.syllablePatterns.map((pattern) => ({
                  name: pattern.values.join("-"),
                  text: `${pattern.occurrences} occurrences across ${pattern.coveredBars} bars, ` +
                    `first at bar ${pattern.firstBar + 1}.`,
                })),
                ...patterns.phrasePatterns.map((pattern) => ({
                  name: `Phrases ${pattern.values.join("-")}`,
                  text: `${pattern.occurrences} occurrences of this phrase-length sequence.`,
                })),
                ...patterns.repeatedSyllableValues.map((value) => ({
                  name: `${value.syllables} syllables`,
                  text: `${value.bars} bars at this count` +
                    (value.share === null ? "." : ` (${wave17Share(value.share)}).`),
                })),
              ]}
            />
          )}
          {show("patterns") && (
            <Wave19Rows
              title="Named shapes matched"
              explanation="Every exact match, with none declared the flow's identity."
              emptyText="No named shape matches the written flow exactly."
              rows={reading.namedShapes.map((shape) => ({
                name: shape.name,
                text: shape.definition,
              }))}
            />
          )}

          {show("groups") && (
            <Wave19Rows
              title="Sections"
              explanation="Bars, syllables, and mean density per section label."
              emptyText="No section labels read yet. [Section] headers name them."
              rows={reading.bySection.groups.map((group) => ({
                name: group.label ?? group.key,
                text: `${group.bars} bars in ${group.runs} runs, ${group.syllables} syllables, ` +
                  `mean density ${wave19NumText(group.meanDensityPerBar)} per bar, ` +
                  `${group.phrases} phrases.`,
              }))}
            />
          )}
          {show("groups") && reading.byVoice.groups.length > 0 && (
            <Wave19Rows
              title="Voices"
              explanation="Bars per stated voice, with alternations between them."
              emptyText="No voice stated on any bar yet."
              rows={[
                ...reading.byVoice.groups.map((group) => ({
                  name: group.label ?? group.key,
                  text: `${group.bars} bars, ${group.syllables} syllables, ` +
                    `${group.breaths} breath marks.`,
                })),
                {
                  name: "Voice movement",
                  text: `${reading.byVoice.alternations} alternations, longest run ` +
                    `${reading.byVoice.longestVoiceRun ?? "—"} bars, ` +
                    `${reading.byVoice.unattributedBars} bars with no voice stated.`,
                },
              ]}
            />
          )}

          {reading.unread.length > 0 && (
            <Wave19Rows
              title="Input not read"
              explanation="Chunks the parser could not read, listed with the reason."
              emptyText="Everything typed was read."
              rows={reading.unread.map((item) => ({
                name: snippetOf(item.given, 60),
                text: item.reason,
              }))}
            />
          )}
          {reading.assumptions.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              [reading.label, ...reading.assumptions].join("\n"),
              "Copied the flow phrasing reading.",
              setStatus,
            )}
          >
            Copy phrasing reading
          </button>
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 21: refrain / foreshadow / timeline / ensemble / delivery /    */
/* homophone. Each section describes and never grades, labels what it  */
/* estimated, and keeps writer-entered material in this visit only.    */
/* ------------------------------------------------------------------ */

/* ---------------- Refrain depth (refrainDepth) ---------------- */

type RefrainView = "all" | "lines" | "blocks" | "variation" | "placement" | "frame" | "shapes";

const REFRAIN_VIEWS: readonly { id: RefrainView; name: string; explanation: string }[] = [
  { id: "all", name: "All refrain readings", explanation: "Returning lines, blocks, variation, placement, burden, and shapes." },
  { id: "lines", name: "Returning lines", explanation: "Which lines come back, how often, and in which written variants." },
  { id: "blocks", name: "Returning blocks", explanation: "Multi-line units that return together, as written." },
  { id: "variation", name: "Changing returns", explanation: "Wordings that return changed around a shared opening or close." },
  { id: "placement", name: "Placement and spacing", explanation: "Gaps between returns, stanza coverage, thirds, and exact cycles." },
  { id: "frame", name: "Burden, frame, carriers", explanation: "Stanza openings and closings, first-and-last lines, voices, sections." },
  { id: "shapes", name: "Named return shapes", explanation: "Every exact shape match, with none declared the piece's form." },
];

function RefrainSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<RefrainView>("all");
  const [fromDocument, setFromDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [minRepeats, setMinRepeats] = useState("");
  const [minWords, setMinWords] = useState("");
  const [anchorWords, setAnchorWords] = useState("");
  const [similarity, setSimilarity] = useState("");
  const [maxBlock, setMaxBlock] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<RefrainView, "all">): boolean =>
    view === "all" || view === id;

  const reading = useMemo(
    () => analyzeRefrainDepth({
      lines: (fromDocument ? props.documentText : typed).split(/\r?\n/),
      minRepeatCount: wave18Num(minRepeats),
      minLineWords: wave18Num(minWords),
      variantAnchorWords: wave18Num(anchorWords),
      variantMinSimilarity: wave18Num(similarity) === undefined
        ? undefined
        : (wave18Num(similarity) as number) / 100,
      maxBlockLines: wave18Num(maxBlock),
    }),
    [fromDocument, props.documentText, typed, minRepeats, minWords,
      anchorWords, similarity, maxBlock],
  );
  const { repeatedLines, blocks, variation, placement, burdenFrame, shapes } = reading;
  const lineList = (indexes: readonly number[]): string =>
    indexes.map((index) => index + 1).join(", ");

  return (
    <section className="vp-tools-stack vp-tools-wave21-section" aria-label="Refrain depth">
      <SectionHeading
        title="Refrain: lines that keep coming back"
        explanation="Returns, blocks, changing wordings, spacing, burden, and frame."
      />
      <p className="vp-tools-note">
        A returning line is a textual return: case, punctuation,
        and spacing are set aside to gather the family, and the
        exact written variants stay listed beside it. A section
        label alone makes nothing a refrain here — a labelled
        chorus written once is counted as labelled, while an
        unlabelled line that keeps returning is read in full.
        Gaps count written lines, not time or bars, and return
        counts say nothing about whether a line is memorable.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which refrain reading to show"
        options={REFRAIN_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Read lines from this piece",
        text: "Off reads the lines you type below instead, blank lines and all.",
        pressed: fromDocument,
        onToggle: () => setFromDocument((value) => !value),
      })}
      {!fromDocument && (
        <Wave19TextArea
          id="vp-tools-refrain-typed"
          label="Lines to read, one per line"
          value={typed}
          placeholder={"Blank lines split stanzas.\ncarry the light home"}
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-refrain-min-repeats" label="Returns a line needs (optional)" value={minRepeats} placeholder="Default 2 writings of the line" type="number" onChange={setMinRepeats} />
      <Wave17TextField id="vp-tools-refrain-min-words" label="Shortest returning line, in words (optional)" value={minWords} placeholder="Default 1, so a one-word chant counts" type="number" onChange={setMinWords} />
      <Wave17TextField id="vp-tools-refrain-anchor" label="Shared anchor words for variants (optional)" value={anchorWords} placeholder="Default 2 opening or closing words" type="number" onChange={setAnchorWords} />
      <Wave17TextField id="vp-tools-refrain-similarity" label="Variant likeness needed, percent (optional)" value={similarity} placeholder="Default 50 percent shared words" type="number" onChange={setSimilarity} />
      <Wave17TextField id="vp-tools-refrain-max-block" label="Longest returning block, in lines (optional)" value={maxBlock} placeholder="Default 12 lines" type="number" onChange={setMaxBlock} />

      {repeatedLines.writtenLineCount === 0 ? (
        <p className="vp-tools-note">
          No written lines yet. Lines that return will be gathered
          here as the piece grows.
        </p>
      ) : (
        <>
          {reading.summary.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <div className="vp-tools-stats">
            <StatCard name="Written lines" value={String(repeatedLines.writtenLineCount)} explanation={`${repeatedLines.stanzaCount} stanzas, ${repeatedLines.wordCount} words.`} />
            <StatCard name="Returning lines" value={String(repeatedLines.familyCount)} explanation={`${repeatedLines.refrainLineCount} writings, ${wave17Share(repeatedLines.refrainLineShare)} of lines.`} />
            <StatCard name="Words in returns" value={wave17Share(repeatedLines.refrainWordShare)} explanation={`${repeatedLines.refrainWordCount} of ${repeatedLines.wordCount} words return.`} />
            <StatCard name="Most returns" value={String(repeatedLines.mostReturns)} explanation={repeatedLines.mostReturnedTexts.length > 0 ? `“${snippetOf(repeatedLines.mostReturnedTexts[0], 60)}”` : "No line returns yet."} />
          </div>

          {show("lines") && (
            <Wave19Rows
              title="Returning lines"
              explanation="Each family with its writings, variants, and stanza reach."
              emptyText="No line returns at the stated minimum yet."
              rows={repeatedLines.families.map((family) => ({
                name: `“${snippetOf(family.displayText, 80)}” ×${family.count}`,
                text: `Written lines ${lineList(family.writtenIndexes)}; ` +
                  `${family.stanzaCount} stanzas; gaps ${family.gaps.join(", ") || "none"}` +
                  (family.adjacentRepeatCount > 0
                    ? `; ${family.adjacentRepeatCount} back-to-back`
                    : "") +
                  (family.exactTextUniform
                    ? "; identical each time."
                    : `; ${family.exactVariantCount} exact variants: ` +
                      family.exactVariants
                        .map((variant) => `“${snippetOf(variant.text, 50)}” ×${variant.count}`)
                        .join(", ") + "."),
              }))}
            />
          )}
          {show("blocks") && (
            <Wave19Rows
              title="Returning blocks"
              explanation="Longest returning sequences first; fragments stay inside them."
              emptyText="No multi-line block returns as a sequence yet."
              rows={blocks.blocks.map((block) => ({
                name: block.displayLines.map((line) => snippetOf(line, 40)).join(" / "),
                text: `${block.lineLength} lines returning ${block.count} times, ` +
                  `starting at written lines ${lineList(block.startWrittenIndexes)}; ` +
                  `covers ${block.coveredLineCount} written lines.`,
              }))}
            />
          )}
          {show("variation") && (
            <Wave19Rows
              title="Changing returns"
              explanation="Wordings chained by shared words; weakest link stated."
              emptyText="No wording returns changed at the stated anchor and likeness."
              rows={variation.families.map((family) => ({
                name: family.wordings
                  .map((wording) => `“${snippetOf(wording.displayText, 50)}”`)
                  .join(" → "),
                text: `${family.distinctWordingCount} wordings, ` +
                  `${family.totalOccurrences} writings; anchors: ` +
                  `${family.anchors.join(", ")}; weakest link ` +
                  `${wave17Share(family.weakestLinkSimilarity)} alike` +
                  (family.sharedOpeningWords.length > 0
                    ? `; shared opening “${family.sharedOpeningWords.join(" ")}”`
                    : "") +
                  (family.sharedClosingWords.length > 0
                    ? `; shared close “${family.sharedClosingWords.join(" ")}”`
                    : "") + ".",
              }))}
            />
          )}
          {show("placement") && (
            <Wave19Rows
              title="Placement and spacing"
              explanation="Spacing per family, thirds, and any exact return cycle."
              emptyText="No returning line to place yet."
              rows={[
                ...placement.families.map((family) => ({
                  name: `“${snippetOf(family.normalizedText, 70)}”`,
                  text: `${family.count} writings, ${family.spacing.replace(/-/g, " ")} spacing; ` +
                    `reaches ${family.stanzasReached} of ${family.stanzaCount} stanzas` +
                    (family.coversEveryStanza ? " (every stanza)" : "") +
                    `; opens ${family.stanzaOpeningCount}, middles ` +
                    `${family.stanzaMiddleCount}, closes ${family.stanzaClosingCount}.`,
                })),
                ...placement.thirds.map((third) => ({
                  name: `${third.third} third`,
                  text: `${third.refrainLineCount} of ${third.lineCount} lines return ` +
                    `(${wave17Share(third.shareOfThird)} of the third).`,
                })),
                {
                  name: "Exact cycle",
                  text: placement.exactCycleLines === null
                    ? "Returns do not settle into an exact repeating cycle."
                    : `${placement.exactCycleLines}-line cycle (${placement.exactCyclePattern}), ` +
                      "R for a returning line.",
                },
                {
                  name: "Longest stretch without a return",
                  text: `${placement.longestStretchWithoutRefrain.lineCount} written lines; ` +
                    `${placement.linesBeforeFirstRefrain} lines before the first return, ` +
                    `${placement.linesAfterLastRefrain} after the last.`,
                },
              ]}
            />
          )}
          {show("frame") && (
            <Wave19Rows
              title="Burden, frame, and carriers"
              explanation="Stanza-edge returns and who or what carries them."
              emptyText="No burden, frame, or carrier reading yet."
              rows={[
                ...burdenFrame.burdenFamilies.map((family) => ({
                  name: `Burden: “${snippetOf(family.normalizedText, 60)}”`,
                  text: `Closes ${family.stanzasReached} of ${family.stanzaCount} stanzas` +
                    (family.coversEveryStanza ? " — every stanza." : "."),
                })),
                ...burdenFrame.openingFamilies.map((family) => ({
                  name: `Opening return: “${snippetOf(family.normalizedText, 60)}”`,
                  text: `Opens ${family.stanzasReached} of ${family.stanzaCount} stanzas` +
                    (family.coversEveryStanza ? " — every stanza." : "."),
                })),
                {
                  name: "Frame",
                  text: burdenFrame.frame.isFrame
                    ? `First and last lines match (“${snippetOf(burdenFrame.frame.firstText ?? "", 60)}”), ` +
                      `written ${burdenFrame.frame.frameLineCount ?? 0} times.`
                    : "First and last written lines differ.",
                },
                {
                  name: "Labelled refrain lines",
                  text: `${burdenFrame.labeledRefrainLineCount} lines sit under a refrain, ` +
                    `chorus, hook, or burden label; ` +
                    `${burdenFrame.labeledAndReturningLineCount} of them also return.`,
                },
                ...burdenFrame.sections
                  .filter((row) => row.label !== null)
                  .map((row) => ({
                    name: `Section: ${row.label}`,
                    text: `${row.refrainLineCount} of ${row.lineCount} lines return ` +
                      `(${wave17Share(row.refrainShare)}), ${row.familyCount} families.`,
                  })),
              ]}
            />
          )}
          {show("shapes") && (
            <Wave19Rows
              title="Named return shapes matched"
              explanation="Every exact match, with none declared the piece's form."
              emptyText="No named return shape matches exactly."
              rows={shapes.matches.map((match) => ({
                name: match.name,
                text: match.evidence,
              }))}
            />
          )}
          {reading.notes.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          {reading.assumptions.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              [...reading.summary, ...reading.assumptions].join("\n"),
              "Copied the refrain reading.",
              setStatus,
            )}
          >
            Copy refrain reading
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- Delivery depth (deliveryDepth) ---------------- */

type DeliveryView = "all" | "cues" | "facets" | "contrast" | "groups" | "words" | "shapes";

const DELIVERY_VIEWS: readonly { id: DeliveryView; name: string; explanation: string }[] = [
  { id: "all", name: "All delivery readings", explanation: "Cues, facets, contrast, groups, stated words, and shapes." },
  { id: "cues", name: "Cues as read", explanation: "Each cue with only the delivery direction actually stated." },
  { id: "facets", name: "Facet by facet", explanation: "Mode, volume, pace, register, articulation, and layering runs." },
  { id: "contrast", name: "Contrast steps", explanation: "How many facets change from one cue to the next." },
  { id: "groups", name: "Sections and voices", explanation: "Stated delivery grouped by section, voice, and persona." },
  { id: "words", name: "Tones, effects, marks", explanation: "Tone and effect words, emphasis, ad-libs, and breath cues." },
  { id: "shapes", name: "Named delivery shapes", explanation: "Every exact shape match, with none declared the song's identity." },
];

const DELIVERY_FACET_LABELS: Record<DeliveryFacet, string> = {
  mode: "Mode",
  volume: "Volume",
  pace: "Pace",
  register: "Register",
  articulation: "Articulation",
  layering: "Layering",
};

function DeliverySection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<DeliveryView>("all");
  const [fromDocument, setFromDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [contrastAtLeast, setContrastAtLeast] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<DeliveryView, "all">): boolean =>
    view === "all" || view === id;

  const reading = useMemo(
    () => describeDelivery(
      fromDocument ? parseDeliveryDocument(props.documentText) : typed,
      { multiFacetChangeAtLeast: wave18Num(contrastAtLeast) },
    ),
    [fromDocument, props.documentText, typed, contrastAtLeast],
  );
  const { facets, contrast, signatures, marks } = reading;

  return (
    <section className="vp-tools-stack vp-tools-wave21-section" aria-label="Delivery depth">
      <SectionHeading
        title="Delivery: how the voice is asked to carry it"
        explanation="Stated mode, volume, pace, register, articulation, layering."
      />
      <p className="vp-tools-note">
        Delivery is read only where stated: a chorus header states
        no delivery, and lyric wording is never turned into a
        mode. Known words read through stated tables; a word
        outside them stays verbatim as your own. Volume and pace
        steps are word-to-word steps on those tables, not
        loudness or tempo. In this piece, bracketed direction
        like [whispered, soft] counts; typed cues can also use
        fields like mode=rapped, volume=loud.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which delivery reading to show"
        options={DELIVERY_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Read direction from this piece",
        text: "Off reads the cues you type below instead, one per line.",
        pressed: fromDocument,
        onToggle: () => setFromDocument((value) => !value),
      })}
      {!fromDocument && (
        <Wave19TextArea
          id="vp-tools-delivery-typed"
          label="Cues: direction words or fields, one per line"
          value={typed}
          placeholder={"whispered, soft\nmode=rapped, volume=loud, doubled"}
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-delivery-contrast" label="Facets changing for a big contrast step, 2–6 (optional)" value={contrastAtLeast} placeholder="Default 3 facets at one step" type="number" onChange={setContrastAtLeast} />

      {reading.cueCount === 0 ? (
        <p className="vp-tools-note">
          No cues read yet. State direction in brackets in the
          piece, or type cues above.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{reading.label}</p>
          <div className="vp-tools-stats">
            <StatCard name="Cues read" value={String(reading.cueCount)} explanation={`${reading.expandedCueCount} plays counting stated repeats.`} />
            <StatCard name="Stated delivery" value={`${reading.statedCueCount} of ${reading.cueCount}`} explanation={`${wave17Share(reading.coverage)} of cues state a direction.`} />
            <StatCard name="Unstated cues" value={String(reading.unstatedCueCount)} explanation="Counted plainly, never filled in from the section kind." />
            <StatCard name="Signatures" value={String(signatures.distinct)} explanation={`${signatures.repeated} stated signatures return.`} />
          </div>

          {show("cues") && (
            <Wave19Rows
              title="Cues as read"
              explanation="Only stated direction; unstated facets stay unstated."
              emptyText="No cues read yet."
              rows={reading.cues.map((cue) => ({
                name: cue.label || `Cue ${cue.index + 1}`,
                text: [
                  cue.section ? `section ${cue.section}` : null,
                  cue.voice ? `voice ${cue.voice}` : null,
                  cue.persona ? `persona ${cue.persona}` : null,
                  cue.mode ? `mode ${cue.mode}` : null,
                  cue.alsoModes.length > 0
                    ? `also ${cue.alsoModes.join(", ")}` : null,
                  cue.volume ? `volume ${cue.volume}` : null,
                  cue.pace ? `pace ${cue.pace}` : null,
                  cue.register ? `register ${cue.register}` : null,
                  cue.articulation ? `articulation ${cue.articulation}` : null,
                  cue.layering ? `layering ${cue.layering}` : null,
                  cue.tones.length > 0 ? `tones ${cue.tones.join(", ")}` : null,
                  cue.effects.length > 0
                    ? `effects ${cue.effects.join(", ")}` : null,
                  cue.direction ? `“${snippetOf(cue.direction, 60)}”` : null,
                  cue.repeatCount > 1 ? `×${cue.repeatCount} plays` : null,
                  cue.deliveryStated ? null : "no delivery stated",
                ].filter(Boolean).join(" · ") + ".",
              }))}
            />
          )}
          {show("facets") && (
            <Wave19Rows
              title="Facet by facet"
              explanation="Uses, coverage, stays, and switches per stated facet."
              emptyText="No facet stated yet."
              rows={DELIVERY_FACETS.map((facet) => {
                const facetReading = facets[facet];
                return {
                  name: DELIVERY_FACET_LABELS[facet],
                  text: facetReading.stated === 0
                    ? "Not stated on any cue."
                    : `${facetReading.stated} cues state it ` +
                      `(${wave17Share(facetReading.coverage)}); ` +
                      facetReading.uses
                        .map((use) => `${use.value} ×${use.count}`)
                        .join(", ") +
                      `; ${facetReading.stays} stays, ${facetReading.switches} switches` +
                      (facetReading.openingClosingSame
                        ? "; opens and closes the same." : "."),
                };
              })}
            />
          )}
          {show("facets") && (reading.volume.stated > 0 || reading.pace.stated > 0) && (
            <Wave19Rows
              title="Volume and pace movement"
              explanation="Table steps between stated words, not loudness or tempo."
              emptyText="Neither volume nor pace stated yet."
              rows={[
                ...(reading.volume.stated > 0 ? [{
                  name: "Volume shape",
                  text: `${reading.volume.shape.replace(/-/g, " ")} across ` +
                    `${reading.volume.stated} stated cues; range ` +
                    `${reading.volume.range ?? 0} steps, travel ${reading.volume.travel}.`,
                }] : []),
                ...(reading.pace.stated > 0 ? [{
                  name: "Pace shape",
                  text: `${reading.pace.shape.replace(/-/g, " ")} across ` +
                    `${reading.pace.stated} stated cues; range ` +
                    `${reading.pace.range ?? 0} steps, travel ${reading.pace.travel}.`,
                }] : []),
                ...signatures.uses.map((use) => ({
                  name: use.signature,
                  text: `${use.count} cues carry this exact signature ` +
                    `(${wave17Share(use.share)} of stated cues).`,
                })),
              ]}
            />
          )}
          {show("contrast") && (
            <Wave19Rows
              title="Contrast steps"
              explanation="Adjacent cues compared facet by facet, where both state."
              emptyText="No adjacent pair states a shared facet yet."
              rows={[
                {
                  name: "Steps compared",
                  text: `${contrast.comparableSteps} comparable steps: ` +
                    `${contrast.unchangedSteps} unchanged, ` +
                    `${contrast.singleFacetSteps} single-facet, ` +
                    `${contrast.multiFacetSteps} multi-facet; mean ` +
                    `${wave19NumText(contrast.meanChangedFacets)} facets changed.`,
                },
                ...contrast.largestChangeSteps.map((step) => ({
                  name: `Cue ${step.fromCue + 1} → ${step.toCue + 1}`,
                  text: `${step.changedFacets.length} facets change: ` +
                    step.changedFacets
                      .map((facet) => DELIVERY_FACET_LABELS[facet].toLowerCase())
                      .join(", ") +
                    (step.volumeDelta === null
                      ? "" : `; volume ${step.volumeDelta > 0 ? "+" : ""}${step.volumeDelta} steps`) +
                    (step.paceDelta === null
                      ? "" : `; pace ${step.paceDelta > 0 ? "+" : ""}${step.paceDelta} steps`) +
                    ".",
                })),
                ...reading.pairs
                  .filter((pair) => pair.coStated > 0)
                  .map((pair) => ({
                    name: `${DELIVERY_FACET_LABELS[pair.a]} + ${DELIVERY_FACET_LABELS[pair.b]}`,
                    text: `Stated together on ${pair.coStated} cues; ` +
                      `${pair.distinctPairs} distinct pairings.`,
                  })),
              ]}
            />
          )}
          {show("groups") && (
            <Wave19Rows
              title="Sections, voices, and personas"
              explanation="Cues and dominant stated modes per group, as written."
              emptyText="No section, voice, or persona stated yet."
              rows={[
                ...reading.bySection.groups.map((group) => ({
                  name: `Section: ${group.name}`,
                  text: `${group.cueCount} cues, ${group.statedCues} stated` +
                    (group.dominantModes.length > 0
                      ? `; dominant mode ${group.dominantModes.join(", ")}` : "") +
                    `; ${group.modeSwitchesWithin} mode switches inside.`,
                })),
                ...reading.byVoice.groups.map((group) => ({
                  name: `Voice: ${group.name}`,
                  text: `${group.cueCount} cues, ${group.statedCues} stated` +
                    (group.dominantModes.length > 0
                      ? `; dominant mode ${group.dominantModes.join(", ")}` : "") + ".",
                })),
                ...reading.byPersona.groups.map((group) => ({
                  name: `Persona: ${group.name}`,
                  text: `${group.cueCount} cues, ${group.statedCues} stated` +
                    (group.dominantModes.length > 0
                      ? `; dominant mode ${group.dominantModes.join(", ")}` : "") + ".",
                })),
              ]}
            />
          )}
          {show("words") && (
            <>
              <Wave17Chips
                label="Tone words as written"
                items={reading.toneUses.uses.map((use) => `${use.word} ×${use.count}`)}
                emptyText="none stated."
              />
              <Wave17Chips
                label="Effect names as written"
                items={reading.effectUses.uses.map((use) => `${use.word} ×${use.count}`)}
                emptyText="none stated."
              />
              <Wave19Rows
                title="Emphasis, ad-libs, and breath cues"
                explanation="Written marks only; a stated effect claims no mix sound."
                emptyText="No written marks stated yet."
                rows={[
                  {
                    name: "Emphasis marks",
                    text: `${marks.emphasisTotal} marks across ${marks.cuesWithEmphasis} cues` +
                      (marks.emphasizedWordUses.uses.length > 0
                        ? `: ${marks.emphasizedWordUses.uses.map((use) => use.word).join(", ")}.`
                        : "."),
                  },
                  {
                    name: "Ad-libs",
                    text: `${marks.adlibTotal} across ${marks.cuesWithAdlibs} cues` +
                      (marks.adlibUses.uses.length > 0
                        ? `: ${marks.adlibUses.uses.map((use) => `(${use.word})`).join(", ")}.`
                        : "."),
                  },
                  {
                    name: "Breath cues",
                    text: `${marks.breathCueTotal} across ${marks.cuesWithBreathCues} cues` +
                      (marks.breathCueUses.uses.length > 0
                        ? `: ${marks.breathCueUses.uses.map((use) => use.word).join(", ")}.`
                        : "."),
                  },
                  ...reading.lengths
                    .filter((length) => length.cuesStating > 0)
                    .map((length) => ({
                      name: `Stated length in ${length.unit}`,
                      text: `${length.totalLength === null ? "Length not totalled" : `${formatNumber(length.totalLength)} ${length.unit}`} across ` +
                        `${length.cuesStating} cues; unstated cues stay unstated.`,
                    })),
                ]}
              />
            </>
          )}
          {show("shapes") && (
            <Wave19Rows
              title="Named delivery shapes matched"
              explanation="Every exact match, with none declared the song's identity."
              emptyText="No named delivery shape matches exactly."
              rows={reading.namedShapes.map((shape) => ({
                name: shape.name,
                text: shape.evidence,
              }))}
            />
          )}
          {reading.unread.length > 0 && (
            <Wave19Rows
              title="Input not read"
              explanation="Cues the parser could not read, listed with the reason."
              emptyText="Everything typed was read."
              rows={reading.unread.map((item) => ({
                name: snippetOf(item.given, 60),
                text: item.reason,
              }))}
            />
          )}
          {reading.assumptions.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              [reading.label, ...reading.assumptions].join("\n"),
              "Copied the delivery reading.",
              setStatus,
            )}
          >
            Copy delivery reading
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- Groove layers (grooveDepth) ---------------- */

type GrooveView = "all" | "layers" | "composite" | "pairs" | "pocket" | "groups" | "shapes";

const GROOVE_VIEWS: readonly { id: GrooveView; name: string; explanation: string }[] = [
  { id: "all", name: "All groove readings", explanation: "Layers, composite, pairs, pocket, groups, and named shapes." },
  { id: "layers", name: "Layer by layer", explanation: "Density, placement, gaps, accents, swing, and cycle phase." },
  { id: "composite", name: "All layers together", explanation: "Shared onsets, stacks, downbeat and backbeat, open cells." },
  { id: "pairs", name: "Layer pairs", explanation: "Shared and separate onsets, interlock, and nearest distance." },
  { id: "pocket", name: "Pocket and velocity", explanation: "Stated offsets and velocities only, ahead, on, or behind." },
  { id: "groups", name: "Sections and roles", explanation: "Layers grouped by stated name, section, and role." },
  { id: "shapes", name: "Named groove shapes", explanation: "Every exact shape match, with none declared the groove's identity." },
];

function GrooveSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<GrooveView>("all");
  const [fromDocument, setFromDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [bpm, setBpm] = useState("");
  const [barsPerCycle, setBarsPerCycle] = useState("");
  const [stepsPerBeat, setStepsPerBeat] = useState("");
  const [swingPercent, setSwingPercent] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<GrooveView, "all">): boolean =>
    view === "all" || view === id;

  const reading = useMemo(
    () => describeGroove(
      fromDocument ? parseGrooveDocument(props.documentText) : typed,
      {
        beatsPerBar: wave18Num(beatsPerBar),
        bpm: wave18Num(bpm) ?? null,
        barsPerCycle: wave18Num(barsPerCycle),
        stepsPerBeat: wave18Num(stepsPerBeat),
        swing: wave18Num(swingPercent) === undefined
          ? undefined
          : (wave18Num(swingPercent) as number) / 100,
      },
    ),
    [fromDocument, props.documentText, typed, beatsPerBar, bpm,
      barsPerCycle, stepsPerBeat, swingPercent],
  );
  const { composite, pocket, velocity } = reading;

  return (
    <section className="vp-tools-stack vp-tools-wave22-section" aria-label="Groove layers">
      <SectionHeading
        title="Groove: layers stated together"
        explanation="Named layers in one cycle, and how their hits sit together."
      />
      <p className="vp-tools-note">
        Hits are read only where stated: a layer named snare
        with no pattern is an empty layer here, never filled
        from habit, and no role is guessed from a name. In a
        pattern, x is a hit, X a stated accent, g a stated
        ghost hit, and a dot or dash an open step. Offsets,
        velocities, and swing count only where you state them,
        and position in the bar is never turned into an accent.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices
        label="Which groove reading to show"
        options={GROOVE_VIEWS}
        value={view}
        onPick={setView}
      />
      {wave18Toggle({
        label: "Read layers from this piece",
        text: "Off reads typed layers below. In the piece, lines like kick: x...x... count.",
        pressed: fromDocument,
        onToggle: () => setFromDocument((value) => !value),
      })}
      {!fromDocument && (
        <Wave19TextArea
          id="vp-tools-groove-typed"
          label="Layers, one per line"
          value={typed}
          placeholder={"kick: x.....x.......\nsnare: ....X.......X... swing=0.4"}
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-groove-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Default 4 beats, stated in the reading" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-groove-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for converting stated offsets and cycle time" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-groove-bars" label="Bars in one cycle (optional)" value={barsPerCycle} placeholder="Default 1 bar per cycle" type="number" onChange={setBarsPerCycle} />
      <Wave17TextField id="vp-tools-groove-steps" label="Steps per beat (optional)" value={stepsPerBeat} placeholder="Default 4 steps per beat" type="number" onChange={setStepsPerBeat} />
      <Wave17TextField id="vp-tools-groove-swing" label="Groove-wide swing, percent (optional)" value={swingPercent} placeholder="0 straight to 100 full triplet; a layer's own wins" type="number" onChange={setSwingPercent} />

      {reading.layerCount === 0 ? (
        <p className="vp-tools-note">
          No stated layers yet. A line like kick: x...x...
          states one; typed layers work the same way.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">{reading.label}</p>
          <div className="vp-tools-stats">
            <StatCard name="Layers" value={String(reading.layerCount)} explanation={`${reading.distinctNames} distinct names, ${reading.hitCount} written hits.`} />
            <StatCard name="Cycle" value={`${formatNumber(reading.cycleBeats, 2)} beats`} explanation={`${reading.beatsPerBar} beats per bar${reading.cycleSeconds === null ? "" : `, ${formatNumber(reading.cycleSeconds, 2)} seconds at the stated tempo`}.`} />
            <StatCard name="Shared onsets" value={String(composite.sharedPositions)} explanation={`${composite.soloPositions} solo positions, deepest stack ${composite.deepestStack} layers.`} />
            <StatCard name="Downbeat hits" value={String(composite.downbeatHitCount)} explanation={composite.downbeatLayers.length > 0 ? composite.downbeatLayers.join(", ") : "No layer states a downbeat hit."} />
          </div>

          {show("layers") && (
            <Wave19Rows
              title="Layer by layer"
              explanation="Each stated layer in its own span and cycle."
              emptyText="No stated layers yet."
              rows={reading.layerReadings.map((layer) => ({
                name: layer.name + (layer.section ? ` · ${layer.section}` : ""),
                text: `${layer.hitCount} hits (${layer.distinctOnsets} onsets) ` +
                  `at beats ${layer.onsets.map((beat) => formatNumber(beat, 2)).join(", ") || "none"}; ` +
                  `${layer.downbeatHits} on the downbeat` +
                  (layer.backbeatHits === null ? "" : `, ${layer.backbeatHits} at backbeat spots`) +
                  `; accents ${layer.accents.statedAccents}, ghost ${layer.accents.ghostHits}` +
                  (layer.swing === null
                    ? ""
                    : `; swing ${wave17Share(layer.swing)} (${layer.swingSource ?? "stated"}), ` +
                      `${layer.swingDelayedHits} hits delayed`) +
                  (layer.phase.sameLength
                    ? ""
                    : `; own cycle ${formatNumber(layer.layerCycleBeats, 2)} beats, ` +
                      `realigns after ${formatNumber(layer.phase.realignBeats, 2)} beats`) +
                  (layer.beyondCycleHits > 0
                    ? `; ${layer.beyondCycleHits} hits past the cycle`
                    : "") +
                  (layer.occupancy ? `; grid ${layer.occupancy}` : "") + ".",
              }))}
            />
          )}
          {show("composite") && (
            <Wave19Rows
              title="All layers together"
              explanation="One cycle with every layer repeated into it."
              emptyText="No hits placed in the cycle yet."
              rows={[
                {
                  name: "Composite",
                  text: `${composite.expandedHitCount} placed hits at ` +
                    `${composite.distinctOnsets} onsets; ` +
                    `${composite.placements.downbeat} downbeat, ` +
                    `${composite.placements.onBeat} on-beat, ` +
                    `${composite.placements.halfBeat} half-beat, ` +
                    `${composite.placements.otherFraction} other placements` +
                    (composite.occupancy
                      ? `; grid ${composite.occupancy} (${composite.occupiedCells} of ${composite.gridCells} cells filled)`
                      : "") + ".",
                },
                ...composite.positions
                  .filter((position) => position.layerNames.length > 1)
                  .map((position) => ({
                    name: `Beat ${formatNumber(position.beat, 2)} together`,
                    text: `${position.layerNames.join(", ")} — ${position.hitCount} hits ` +
                      `(${position.placement.replace(/-/g, " ")}).`,
                  })),
                {
                  name: "Backbeat spots",
                  text: `${composite.backbeatHitCount} hits one and three beats into a four-beat bar` +
                    (composite.backbeatLayers.length > 0
                      ? `: ${composite.backbeatLayers.join(", ")}.`
                      : "."),
                },
              ]}
            />
          )}
          {show("pairs") && (
            <Wave19Rows
              title="Layer pairs"
              explanation="Shared onsets beside separate ones, pair by pair."
              emptyText="Two stated layers make the first pair here."
              rows={reading.pairs.map((pair) => ({
                name: `${pair.aName} + ${pair.bName}`,
                text: `${pair.sharedOnsets} shared onsets, ${pair.onlyA} only in ${pair.aName}, ` +
                  `${pair.onlyB} only in ${pair.bName}` +
                  (pair.identicalOnsets ? "; identical onset sets" : "") +
                  (pair.fullyInterleaved ? "; fully interleaved" : "") +
                  (pair.aInsideB ? `; ${pair.aName} sits inside ${pair.bName}` : "") +
                  (pair.bInsideA ? `; ${pair.bName} sits inside ${pair.aName}` : "") +
                  (pair.meanNearestBeats.aToB === null && pair.meanNearestBeats.bToA === null
                    ? ""
                    : `; mean nearest distance ${formatNumber(pair.meanNearestBeats.aToB, 2)} / ` +
                      `${formatNumber(pair.meanNearestBeats.bToA, 2)} beats`) + ".",
              }))}
            />
          )}
          {show("pocket") && (
            <Wave19Rows
              title="Pocket and velocity, as stated"
              explanation="Offsets and velocities only where written down."
              emptyText="No stated offsets or velocities yet."
              rows={[
                {
                  name: "Pocket across hits",
                  text: pocket.stated === 0
                    ? "No offset stated on any hit, so placement ahead, on, or behind stays unknown."
                    : `${pocket.ahead} ahead, ${pocket.on} on, ${pocket.behind} behind, ` +
                      `${pocket.unknown} unknown of ${pocket.stated} stated` +
                      (pocket.meanEffectiveOffsetMs === null
                        ? "."
                        : `; mean stated offset ${formatNumber(pocket.meanEffectiveOffsetMs, 1)} ms.`),
                },
                {
                  name: "Velocity across hits",
                  text: velocity.all.stated === 0
                    ? "No velocity stated; accents and ghosts stay their own marks."
                    : `${velocity.all.stated} stated, ${velocity.all.min} to ${velocity.all.max}, ` +
                      `mean ${formatNumber(velocity.all.mean, 1)} on the stated 0 to 127 scale.`,
                },
                ...reading.layerReadings
                  .filter((layer) => layer.pocket.stated > 0 || layer.velocity.all.stated > 0)
                  .map((layer) => ({
                    name: layer.name,
                    text: `${layer.pocket.ahead} ahead, ${layer.pocket.on} on, ` +
                      `${layer.pocket.behind} behind; ${layer.velocity.all.stated} velocities stated.`,
                  })),
              ]}
            />
          )}
          {show("groups") && (
            <Wave19Rows
              title="Sections, roles, and names"
              explanation="Grouped only by what the writing states."
              emptyText="No stated sections or roles yet."
              rows={[
                ...reading.bySection.groups.map((group) => ({
                  name: `Section: ${group.label}`,
                  text: `${group.count} layers, ${group.hitCount} written hits.`,
                })),
                ...reading.byRole.groups.map((group) => ({
                  name: `Role: ${group.label}`,
                  text: `${group.count} layers, ${group.hitCount} written hits.`,
                })),
                ...reading.byName.groups
                  .filter((group) => group.count > 1)
                  .map((group) => ({
                    name: `Name repeated: ${group.label}`,
                    text: `${group.count} layers share this name, ${group.hitCount} written hits.`,
                  })),
              ]}
            />
          )}
          {show("shapes") && (
            <Wave19Rows
              title="Named groove shapes matched"
              explanation="Every exact match, with none declared the groove's identity."
              emptyText="No named groove shape matches exactly."
              rows={reading.namedShapes.map((shape) => ({
                name: shape.name,
                text: shape.description,
              }))}
            />
          )}
          {reading.unread.length > 0 && (
            <Wave19Rows
              title="Unread input, named"
              explanation="Counted here rather than dropped quietly."
              emptyText="Everything stated was read."
              rows={reading.unread.map((item) => ({
                name: snippetOf(item.given, 80),
                text: item.reason,
              }))}
            />
          )}
          {reading.assumptions.map((line, index) => (
            <p key={index} className="vp-tools-note">{line}</p>
          ))}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              [reading.label, ...reading.assumptions].join("\n"),
              "Copied the groove reading.",
              setStatus,
            )}
          >
            Copy groove reading
          </button>
        </>
      )}
    </section>
  );
}

/* ---------------- Tempo depth (tempoDepth) ---------------- */

type TempoView = "all" | "arc" | "points" | "markings" | "changes" | "duration";

const TEMPO_VIEWS: readonly { id: TempoView; name: string; explanation: string }[] = [
  { id: "all", name: "All tempo readings", explanation: "Arc, points, markings, change words, and durations." },
  { id: "arc", name: "Tempo arc", explanation: "Shape, steps, turning points, plateaus, and halves." },
  { id: "points", name: "Points in order", explanation: "Each stated tempo with its label, marking, and length." },
  { id: "markings", name: "Markings", explanation: "Tempo words beside the numbers they were written with." },
  { id: "changes", name: "Change words", explanation: "Speeding and slowing words read against the next number." },
  { id: "duration", name: "Durations and groups", explanation: "Stated lengths, computed lengths, and label groups." },
];

function TempoSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<TempoView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [referenceBpm, setReferenceBpm] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<TempoView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describeTempo(
      useDocument ? parseTempoDocument(props.documentText) : typed,
      { referenceBpm: wave18Num(referenceBpm) },
    ),
    [useDocument, props.documentText, typed, referenceBpm],
  );
  const arc = report.arcs.quarterNoteBpm;

  return (
    <section className="vp-tools-stack vp-tools-wave23-section" aria-label="Tempo depth">
      <SectionHeading
        title="Tempo: stated speeds and how they move"
        explanation="Numbers, markings, change words, lengths, and shape."
      />
      <p className="vp-tools-note">
        Only tempos stated in words or numbers are read; no
        speed is inferred from line length or feel. A stated
        range stays a range, and unread input is listed with
        its reason instead of being quietly dropped.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which tempo reading to show" options={TEMPO_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read tempos from this piece",
        text: "Off reads the tempo points you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-tempo-typed"
          label="Tempo points, separated by semicolons"
          value={typed}
          placeholder="Intro 90 bpm andante 4/4 bars=4; Chorus 120 bpm allegro bars=8"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-tempo-reference" label="Reference tempo in BPM (optional)" value={referenceBpm} placeholder="Read beside the stated tempos" type="number" onChange={setReferenceBpm} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Tempo points" value={String(report.pointCount)} explanation={`${report.distinctLabels} labels, ${report.unread.length} unread.`} />
        <StatCard name="Shape" value={arc.shape.replace(/-/g, " ")} explanation={`${arc.directions.rising} rising, ${arc.directions.falling} falling steps.`} />
        <StatCard name="Range" value={arc.min === null ? "not stated" : `${arc.min}–${arc.max} BPM`} explanation={arc.mean === null ? "No quarter-note tempo stated yet." : `Mean ${formatNumber(arc.mean)} BPM in quarter notes.`} />
        <StatCard name="Known length" value={`${formatNumber(report.duration.knownWrittenSeconds)}s`} explanation={`${report.duration.knownPoints} points carry a length.`} />
      </div>

      {show("arc") && (
        <Wave19Rows
          title="Arc and steps"
          explanation="Step sizes, turning points, and the two halves."
          emptyText="State two tempos to read the arc between them."
          rows={[
            ...arc.steps.map((step, index) => ({
              name: `Step ${index + 1}: ${step.delta > 0 ? "+" : ""}${formatNumber(step.delta)} BPM`,
              text: `From ${formatNumber(step.from)} to ${formatNumber(step.to)} BPM` +
                (step.ratio?.simple ? `, a ${step.ratio.simple.numerator}:${step.ratio.simple.denominator} relation` : "") + ".",
            })),
            ...report.namedShapes.map((shape) => ({
              name: `Named shape: ${shape.name}`,
              text: shape.description,
            })),
            {
              name: "Halves",
              text: `First half mean ${wave19NumText(arc.halves.firstMean)} BPM; ` +
                `second half mean ${wave19NumText(arc.halves.secondMean)} BPM; ` +
                `longest plateau ${arc.longestPlateau} points.`,
            },
          ]}
        />
      )}
      {show("points") && (
        <Wave19Rows
          title="Points in order"
          explanation="Each point as stated, with marking and length."
          emptyText="No tempo points read yet. State one in the piece or type points above."
          rows={[
            ...report.points.map((point) => ({
              name: point.label,
              text: (point.quarterNoteBpm === null
                ? "No quarter-note tempo stated"
                : `${formatNumber(point.quarterNoteBpm)} BPM in quarter notes`) +
                (point.marking ? `; marking ${point.marking}` : "") +
                (point.change ? `; change word ${point.change}` : "") +
                (point.bars === null ? "" : `; ${point.bars} bars`) +
                (point.durationSeconds === null
                  ? "."
                  : `; ${formatNumber(point.durationSeconds)} seconds (${point.durationSource}).`),
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {show("markings") && (
        <Wave19Rows
          title="Markings beside numbers"
          explanation="Each tempo word with the speeds written beside it."
          emptyText="No tempo markings stated yet."
          rows={report.markings.markingUse.map((row) => ({
            name: row.marking,
            text: `${row.count} points (${wave17Share(row.share)})` +
              (row.bpmMin === null
                ? "; no number stated beside it."
                : `; stated ${row.bpmMin}–${row.bpmMax} BPM, ` +
                  `${row.belowRange} below, ${row.insideRange} inside, ${row.aboveRange} above its usual range.`),
          }))}
        />
      )}
      {show("changes") && (
        <Wave19Rows
          title="Change words against the next number"
          explanation="Speeding, slowing, and returning words as written."
          emptyText="No tempo change words stated yet."
          rows={[
            ...report.changes.uses.map((row) => ({
              name: row.id.replace(/-/g, " "),
              text: `${row.count} writings (${wave17Share(row.share)}), ${row.category.replace(/-/g, " ")}.`,
            })),
            {
              name: "After speeding and slowing words",
              text: `Speeding words read ${report.changes.afterSpeeding.read} times; ` +
                `slowing words read ${report.changes.afterSlowing.read} times; ` +
                `returns matching the opening: ${report.changes.returns.matchesOpening}.`,
            },
          ]}
        />
      )}
      {show("duration") && (
        <Wave19Rows
          title="Durations and label groups"
          explanation="Computed beside stated lengths, and labels added up."
          emptyText="State bars or lengths to read durations here."
          rows={[
            {
              name: "Durations overall",
              text: `${report.duration.computedPoints} computed, ${report.duration.statedPoints} stated; ` +
                `known bars ${report.duration.knownBars}; effective tempo ` +
                `${wave19NumText(report.duration.effectiveBpm)} BPM.`,
            },
            ...report.byLabel.groups.map((group) => ({
              name: group.label,
              text: `${group.count} points` +
                (group.meanQuarterNoteBpm === null
                  ? "; no quarter-note tempo stated."
                  : `; mean ${formatNumber(group.meanQuarterNoteBpm)} BPM, ` +
                    `${group.minQuarterNoteBpm}–${group.maxQuarterNoteBpm} BPM.`),
            })),
            ...(report.reference === null ? [] : [{
              name: "Reference tempo",
              text: `${formatNumber(report.reference.referenceQuarterNoteBpm)} BPM; ` +
                `${report.reference.sameCount} the same, ${report.reference.doubleCount} double, ` +
                `${report.reference.halfCount} half.`,
            }]),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the tempo reading.",
          setStatus,
        )}
      >
        Copy tempo reading
      </button>
    </section>
  );
}

/* ---------------- Bridge depth (bridgeDepth) ---------------- */

type BridgeView = "all" | "placement" | "length" | "wording" | "harmony" | "follow";

const BRIDGE_VIEWS: readonly { id: BridgeView; name: string; explanation: string }[] = [
  { id: "all", name: "All bridge readings", explanation: "Placement, length, wording, harmony, and what follows." },
  { id: "placement", name: "Placement", explanation: "Where each bridge falls and what stands either side." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words new to the bridge and words shared with the rest." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, tempo, voice, and role." },
  { id: "follow", name: "What follows", explanation: "The next section, returns, second bridges, and shapes." },
];

function BridgeSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<BridgeView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<BridgeView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describeBridge(
      useDocument ? parseBridgeDocument(props.documentText) : typed,
      { bpm: wave18Num(bpm), beatsPerBar: wave18Num(beatsPerBar) },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar],
  );
  const bars = report.length.measures.bars;

  return (
    <section className="vp-tools-stack vp-tools-wave24-section" aria-label="Bridge depth">
      <SectionHeading
        title="Bridge: the labeled section in context"
        explanation="Placement, length, wording, harmony, and what follows it."
      />
      <p className="vp-tools-note">
        Only a section you labeled bridge or middle eight is
        read as a bridge; nothing is promoted by position or
        length, and breakdowns and interludes stay their own
        kinds. Lengths, key, tempo, and intensity count only
        where stated, and a total that needs an unstated
        length stays unstated beside its known part.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which bridge reading to show" options={BRIDGE_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-bridge-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Chorus (8 bars); Bridge (8 bars); Chorus (8 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-bridge-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-bridge-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Bridges" value={String(report.bridgeCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedBridgeCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Bridge bars" value={bars.knownBridgeTotal === 0 ? "not stated" : formatNumber(bars.knownBridgeTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedBridges} bridges state bars.`} />
        <StatCard name="New words" value={report.wording.novelWordShare === null ? "not stated" : wave17Share(report.wording.novelWordShare)} explanation={`${report.wording.bridgeOnlyWordCount} distinct words only in bridges.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each bridge falls"
          explanation="Sections either side, zone, and nearest chorus or verse."
          emptyText="Label a section bridge or middle eight to read its placement."
          rows={[
            ...report.placement.bridges.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Gaps between bridges",
              text: report.placement.gaps.length === 0
                ? "One bridge, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between bridges ${gap.fromBridgeOrdinal + 1} and ${gap.toBridgeOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read bridge length here."
          rows={[
            ...(Object.values(report.length.measures)).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, bridges ${formatNumber(measure.knownBridgeTotal, 2)}` +
                  (measure.bridgeShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.bridgeShareOfKnown)} of the known part)`) +
                  (measure.meanBridge === null
                    ? ""
                    : `; mean bridge ${formatNumber(measure.meanBridge, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Eight-bar bridges",
              text: report.length.middleEight.bridgesStatingBars === 0
                ? "No bridge states its bars yet."
                : `${report.length.middleEight.eightBarCount} of ${report.length.middleEight.bridgesStatingBars} bridges stating bars run eight.`,
            },
            ...report.length.bridgeSeconds.map((row) => ({
              name: `Bridge ${row.bridgeOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, new and shared"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read bridge words here."
          rows={[
            ...report.wording.perBridge.map((row) => ({
              name: `Bridge ${row.bridgeOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.novelDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.novelDistinctWords} distinct words new here`) + ".",
            })),
            {
              name: "Words only in bridges",
              text: report.wording.bridgeOnlyWords.length === 0
                ? "None read yet."
                : report.wording.bridgeOnlyWords.slice(0, 24).map((row) => row.word).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated bridge phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perBridgeKey.map((row) => ({
              name: `Bridge ${row.bridgeOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this bridge."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the next: ${row.relationToNext.replace(/-/g, " ")}.`,
            })),
            ...report.harmony.perBridgeChords.map((row) => ({
              name: `Bridge ${row.bridgeOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this bridge."
                : `${row.chords.join(" ")}; ${row.newSymbols.length} new symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.bridgeMean === null
                ? "No bridge states intensity yet."
                : `Bridge mean ${formatNumber(report.contrast.intensity.bridgeMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonBridgeMean)} elsewhere.`,
            },
            {
              name: "Tempo contrast",
              text: report.contrast.bpm.bridgeMean === null
                ? "No bridge states tempo yet."
                : `Bridge mean ${formatNumber(report.contrast.bpm.bridgeMean)} BPM beside ` +
                  `${wave19NumText(report.contrast.bpm.nonBridgeMean)} BPM elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Bridge voices: ${report.contrast.voice.bridgeValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.bridgeValues.join(", ") || "none stated"}.`,
            },
          ]}
        />
      )}
      {show("follow") && (
        <Wave19Rows
          title="What follows, returns, and shapes"
          explanation="Next sections, later bridges, and exact shape matches."
          emptyText="Label a bridge to read what follows it here."
          rows={[
            ...report.follow.perBridge.map((row) => ({
              name: `After bridge ${row.bridgeOrdinal + 1}`,
              text: row.next === null
                ? "The bridge closes the sequence."
                : `${row.next.label} (${row.next.kind})` +
                  (row.nextIsReturn ? ", a return" : "") +
                  (row.nextIsFirstAppearance ? ", arriving for the first time" : "") +
                  (row.nextIsFinalChorusLike ? ", the final chorus-like section" : "") + ".",
            })),
            ...report.returns.map((row) => ({
              name: `Bridge ${row.bridgeOrdinal + 1} beside the first`,
              text: `Wording ${row.wordingRelation.replace(/-/g, " ")}` +
                (row.sharedDistinctWords === null
                  ? ""
                  : `; ${row.sharedDistinctWords} distinct words shared`) +
                (row.barsDelta === null ? "" : `; bars ${row.barsDelta > 0 ? "+" : ""}${row.barsDelta}`) + ".",
            })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.description,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the bridge reading.",
          setStatus,
        )}
      >
        Copy bridge reading
      </button>
    </section>
  );
}

/* ---------------- Intro depth (introDepth) ---------------- */

type IntroView = "all" | "placement" | "entry" | "length" | "wording" | "harmony" | "follow";

const INTRO_VIEWS: readonly { id: IntroView; name: string; explanation: string }[] = [
  { id: "all", name: "All intro readings", explanation: "Placement, entry, length, wording, harmony, and follow." },
  { id: "placement", name: "Placement", explanation: "Where each intro falls and what stands either side." },
  { id: "entry", name: "Entry landmarks", explanation: "First verse, chorus, wording, and bridge after intros." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words that return later and words only in intros." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, tempo, voice, and role." },
  { id: "follow", name: "What follows", explanation: "The next section, returns, later intros, and shapes." },
];

function IntroSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<IntroView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<IntroView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describeIntro(
      useDocument ? parseIntroDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;
  const landmarkRow = (
    name: string,
    landmark: typeof report.entry.firstVerse,
  ) => ({
    name,
    text: landmark.section === null
      ? "No such section stands in this sequence."
      : `${landmark.section.label} (section ${landmark.section.sectionIndex + 1}); ` +
        `${landmark.sectionsBefore ?? 0} sections before it, ` +
        `${landmark.introsBefore ?? 0} of them intros.`,
  });

  return (
    <section className="vp-tools-stack vp-tools-wave25-section" aria-label="Intro depth">
      <SectionHeading
        title="Intro: the labeled opening in context"
        explanation="Placement, entry, length, wording, harmony, follow."
      />
      <p className="vp-tools-note">
        Only a section you labeled intro, opening, or
        introduction is read as an intro; nothing is promoted
        by position or length. Lengths, key, tempo, and
        intensity count only where stated, and a total that
        needs an unstated length stays unstated beside its
        known part.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which intro reading to show" options={INTRO_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-intro-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Intro (4 bars); Verse 1 (8 bars); Chorus (8 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-intro-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-intro-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-intro-title" label="Song title (optional)" value={title} placeholder="Read against intro wording only" onChange={setTitle} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Intros" value={String(report.introCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedIntroCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Intro bars" value={bars.knownIntroTotal === 0 ? "not stated" : formatNumber(bars.knownIntroTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedIntros} intros state bars.`} />
        <StatCard name="Returning words" value={report.wording.returningWordShare === null ? "not stated" : wave17Share(report.wording.returningWordShare)} explanation={`${report.wording.introOnlyWordCount ?? 0} distinct words only in intros.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each intro falls"
          explanation="Sections either side, zone, and nearest verse or chorus."
          emptyText="Label a section intro to read its placement here."
          rows={[
            ...report.placement.intros.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Gaps between intros",
              text: report.placement.gaps.length === 0
                ? "One intro, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between intros ${gap.fromIntroOrdinal + 1} and ${gap.toIntroOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("entry") && (
        <Wave19Rows
          title="Entry landmarks"
          explanation="Where the song proper first stands, in sections."
          emptyText="Give the sequence sections to place landmarks here."
          rows={[
            landmarkRow("First non-intro section", report.entry.firstNonIntro),
            landmarkRow("First verse", report.entry.firstVerse),
            landmarkRow("First chorus-like section", report.entry.firstChorusLike),
            landmarkRow("First wording anywhere", report.entry.firstWording),
            landmarkRow("First wording outside intros", report.entry.firstNonIntroWording),
            landmarkRow("First bridge", report.entry.firstBridge),
            {
              name: "Opening run",
              text: report.placement.openingRunLength === 0
                ? "The sequence does not open with an intro."
                : `${report.placement.openingRunLength} intros open the sequence; ` +
                  `${report.placement.laterIntroCount} intros stand later.`,
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read intro length here."
          rows={[
            ...Object.values(report.length.measures).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, intros ${formatNumber(measure.knownIntroTotal, 2)}` +
                  (measure.introShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.introShareOfKnown)} of the known part)`) +
                  (measure.meanIntro === null
                    ? ""
                    : `; mean intro ${formatNumber(measure.meanIntro, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Intro bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No intro states its bars yet."
                : report.length.barLengthUses
                    .map((row) => `${row.bars} bars ×${row.count}`).join(", ") + ".",
            },
            ...report.length.introSeconds.map((row) => ({
              name: `Intro ${row.introOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, returning and intro-only"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read intro words here."
          rows={[
            ...report.wording.perIntro.map((row) => ({
              name: `Intro ${row.introOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.returningDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.returningDistinctWords} distinct words return later`) + ".",
            })),
            {
              name: "Words only in intros",
              text: report.wording.introOnlyWords.length === 0
                ? "None read yet."
                : report.wording.introOnlyWords.slice(0, 24).map((row) => row.word).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated intro phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
            ...(report.wording.title.title === null ? [] : [{
              name: `Title: ${report.wording.title.title}`,
              text: report.wording.title.titleWordsInIntros === null
                ? "Intro wording is not stated, so title words stay unread there."
                : `${report.wording.title.titleWordsInIntros} of ` +
                  `${report.wording.title.distinctTitleWords} distinct title words ` +
                  `stand in intro wording.`,
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perIntroKey.map((row) => ({
              name: `Intro ${row.introOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this intro."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the next: ${row.relationToNext.replace(/-/g, " ")}.`,
            })),
            ...report.harmony.perIntroChords.map((row) => ({
              name: `Intro ${row.introOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this intro."
                : `${row.chords.join(" ")}; ${row.introOnlySymbols.length} intro-only symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.introMean === null
                ? "No intro states intensity yet."
                : `Intro mean ${formatNumber(report.contrast.intensity.introMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonIntroMean)} elsewhere.`,
            },
            {
              name: "Tempo contrast",
              text: report.contrast.bpm.introMean === null
                ? "No intro states tempo yet."
                : `Intro mean ${formatNumber(report.contrast.bpm.introMean)} BPM beside ` +
                  `${wave19NumText(report.contrast.bpm.nonIntroMean)} BPM elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Intro voices: ${report.contrast.voice.distinctIntroValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.distinctIntroValues.join(", ") || "none stated"}.`,
            },
            {
              name: "Instruments and cues",
              text: `${report.contrast.instruments.distinctIntroNames} distinct intro instruments ` +
                `(${report.contrast.instruments.introOnlyNameCount} intro-only); ` +
                `${report.contrast.cues.distinctIntroNames} distinct intro cues.`,
            },
          ]}
        />
      )}
      {show("follow") && (
        <Wave19Rows
          title="What follows, returns, and shapes"
          explanation="Next sections, later intros, and exact shape matches."
          emptyText="Label an intro to read what follows it here."
          rows={[
            ...report.follow.perIntro.map((row) => ({
              name: `After intro ${row.introOrdinal + 1}`,
              text: row.closesSong
                ? "The intro closes the sequence."
                : `Next is section ${(row.next?.sectionIndex ?? 0) + 1}` +
                  (row.next ? `, ${row.next.label} (${row.next.kind})` : "") +
                  (row.nextIsReturn ? ", a return" : "") +
                  (row.nextIsFirstAppearance ? ", arriving for the first time" : "") + ".",
            })),
            ...report.returns.map((row) => ({
              name: `Intro ${row.introOrdinal + 1} beside the first`,
              text: `Wording ${row.wordingRelation.replace(/-/g, " ")}` +
                (row.sharedDistinctWords === null
                  ? ""
                  : `; ${row.sharedDistinctWords} distinct words shared`) +
                (row.barsDifference === null
                  ? "" : `; bars ${row.barsDifference > 0 ? "+" : ""}${row.barsDifference}`) + ".",
            })),
            ...report.materialReturns
              .filter((row) => row.exactWordingReturnCount > 0 || row.chordSequenceReturnCount > 0)
              .map((row) => ({
                name: `Intro material returning (intro ${row.introOrdinal + 1})`,
                text: `${row.exactWordingReturnCount} exact wording returns, ` +
                  `${row.chordSequenceReturnCount} chord-sequence returns.`,
              })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.definition,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the intro reading.",
          setStatus,
        )}
      >
        Copy intro reading
      </button>
    </section>
  );
}

/* ---------------- Outro depth (outroDepth) ---------------- */

type OutroView = "all" | "placement" | "exit" | "length" | "wording" | "harmony" | "follow";

const OUTRO_VIEWS: readonly { id: OutroView; name: string; explanation: string }[] = [
  { id: "all", name: "All outro readings", explanation: "Placement, exit, length, wording, harmony, and follow." },
  { id: "placement", name: "Placement", explanation: "Where each outro falls and what stands either side." },
  { id: "exit", name: "Exit landmarks", explanation: "What stands after the last verse, chorus, and wording." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words that echo earlier material and words only in outros." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, tempo, voice, and role." },
  { id: "follow", name: "What precedes, echoes, shapes", explanation: "The section before, later outros, and exact shapes." },
];

function OutroSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<OutroView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<OutroView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describeOutro(
      useDocument ? parseOutroDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;
  const landmarkRow = (
    name: string,
    landmark: typeof report.exit.lastVerse,
  ) => ({
    name,
    text: landmark.section === null
      ? "No such section stands in this sequence."
      : `${landmark.section.label} (section ${landmark.section.sectionIndex + 1}); ` +
        `${landmark.sectionsAfter ?? 0} sections after it, ` +
        `${landmark.outrosAfter ?? 0} of them outros` +
        (landmark.tail === null
          ? "."
          : `; tail bars ${landmark.tail.bars.value === null
              ? `known part ${formatNumber(landmark.tail.bars.knownValue, 2)}, some unstated`
              : formatNumber(landmark.tail.bars.value, 2)}.`),
  });

  return (
    <section className="vp-tools-stack vp-tools-wave26-section" aria-label="Outro depth">
      <SectionHeading
        title="Outro: the labeled ending in context"
        explanation="Placement, exit, length, wording, harmony, follow."
      />
      <p className="vp-tools-note">
        Only a section you labeled outro, ending, or finale is
        read as an outro; nothing is promoted by standing last
        or carrying a fade cue. Lengths, key, tempo, and
        intensity count only where stated, and an outro with
        no stated wording is never called instrumental.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which outro reading to show" options={OUTRO_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-outro-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Chorus (8 bars); Outro (4 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-outro-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-outro-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-outro-title" label="Song title (optional)" value={title} placeholder="Read against outro wording only" onChange={setTitle} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Outros" value={String(report.outroCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedOutroCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Outro bars" value={bars.knownOutroTotal === 0 ? "not stated" : formatNumber(bars.knownOutroTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedOutros} outros state bars.`} />
        <StatCard name="Echoing words" value={report.wording.echoedWordShare === null ? "not stated" : wave17Share(report.wording.echoedWordShare)} explanation={`${report.wording.outroOnlyWordCount ?? 0} distinct words only in outros.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each outro falls"
          explanation="Sections either side, zone, and nearest verse or chorus."
          emptyText="Label a section outro to read its placement here."
          rows={[
            ...report.placement.outros.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Gaps between outros",
              text: report.placement.gaps.length === 0
                ? "One outro, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between outros ${gap.fromOutroOrdinal + 1} and ${gap.toOutroOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("exit") && (
        <Wave19Rows
          title="Exit landmarks"
          explanation="How much stated music stands after each landmark."
          emptyText="Give the sequence sections to place landmarks here."
          rows={[
            landmarkRow("Last non-outro section", report.exit.lastNonOutro),
            landmarkRow("Last verse", report.exit.lastVerse),
            landmarkRow("Last chorus-like section", report.exit.lastChorusLike),
            landmarkRow("Last wording anywhere", report.exit.lastWording),
            landmarkRow("Last wording outside outros", report.exit.lastNonOutroWording),
            landmarkRow("Last bridge", report.exit.lastBridge),
            {
              name: "Closing run",
              text: report.placement.closingRunLength === 0
                ? "The sequence does not close with an outro."
                : `${report.placement.closingRunLength} outros close the sequence; ` +
                  `${report.placement.earlierOutroCount} outros stand earlier.`,
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read outro length here."
          rows={[
            ...Object.values(report.length.measures).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, outros ${formatNumber(measure.knownOutroTotal, 2)}` +
                  (measure.outroShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.outroShareOfKnown)} of the known part)`) +
                  (measure.meanOutro === null
                    ? ""
                    : `; mean outro ${formatNumber(measure.meanOutro, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Outro bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No outro states its bars yet."
                : report.length.barLengthUses
                    .map((row) => `${row.bars} bars ×${row.count}`).join(", ") + ".",
            },
            ...report.length.outroSeconds.map((row) => ({
              name: `Outro ${row.outroOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, echoing and outro-only"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read outro words here."
          rows={[
            ...report.wording.perOutro.map((row) => ({
              name: `Outro ${row.outroOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.echoedDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.echoedDistinctWords} distinct words echo earlier wording`) + ".",
            })),
            {
              name: "Words only in outros",
              text: report.wording.outroOnlyWords.length === 0
                ? "None read yet."
                : report.wording.outroOnlyWords.slice(0, 24).map((row) => row.word).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated outro phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
            ...(report.wording.title.title === null ? [] : [{
              name: `Title: ${report.wording.title.title}`,
              text: report.wording.title.titleWordsInOutros === null
                ? "Outro wording is not stated, so title words stay unread there."
                : `${report.wording.title.titleWordsInOutros} of ` +
                  `${report.wording.title.distinctTitleWords} distinct title words ` +
                  `stand in outro wording.`,
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perOutroKey.map((row) => ({
              name: `Outro ${row.outroOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this outro."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the next: ${row.relationToNext.replace(/-/g, " ")}.`,
            })),
            ...report.harmony.perOutroChords.map((row) => ({
              name: `Outro ${row.outroOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this outro."
                : `${row.chords.join(" ")}; ${row.outroOnlySymbols.length} outro-only symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.outroMean === null
                ? "No outro states intensity yet."
                : `Outro mean ${formatNumber(report.contrast.intensity.outroMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonOutroMean)} elsewhere.`,
            },
            {
              name: "Tempo contrast",
              text: report.contrast.bpm.outroMean === null
                ? "No outro states tempo yet."
                : `Outro mean ${formatNumber(report.contrast.bpm.outroMean)} BPM beside ` +
                  `${wave19NumText(report.contrast.bpm.nonOutroMean)} BPM elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Outro voices: ${report.contrast.voice.distinctOutroValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.distinctOutroValues.join(", ") || "none stated"}.`,
            },
            {
              name: "Instruments and cues",
              text: `${report.contrast.instruments.distinctOutroNames} distinct outro instruments ` +
                `(${report.contrast.instruments.outroOnlyNameCount} outro-only); ` +
                `${report.contrast.cues.distinctOutroNames} distinct outro cues.`,
            },
          ]}
        />
      )}
      {show("follow") && (
        <Wave19Rows
          title="What precedes, echoes, and shapes"
          explanation="Previous sections, later outros, exact shape matches."
          emptyText="Label an outro to read what precedes it here."
          rows={[
            ...report.precede.perOutro.map((row) => ({
              name: `Before outro ${row.outroOrdinal + 1}`,
              text: row.opensSong
                ? "The outro opens the sequence."
                : `Previous is section ${(row.previous?.sectionIndex ?? 0) + 1}` +
                  (row.previous ? `, ${row.previous.label} (${row.previous.kind})` : "") +
                  (row.previousIsLastAppearance ? ", its last appearance" : "") + ".",
            })),
            ...report.echoes.map((row) => ({
              name: `Outro ${row.outroOrdinal + 1} beside the last`,
              text: `Wording ${row.wordingRelation.replace(/-/g, " ")}` +
                (row.sharedDistinctWords === null
                  ? ""
                  : `; ${row.sharedDistinctWords} distinct words shared`) +
                (row.barsDifference === null
                  ? "" : `; bars ${row.barsDifference > 0 ? "+" : ""}${row.barsDifference}`) + ".",
            })),
            ...report.materialEchoes
              .filter((row) => row.exactWordingEchoCount > 0 || row.chordSequenceEchoCount > 0)
              .map((row) => ({
                name: `Outro material echoing earlier (outro ${row.outroOrdinal + 1})`,
                text: `${row.exactWordingEchoCount} exact wording echoes, ` +
                  `${row.chordSequenceEchoCount} chord-sequence echoes.`,
              })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.definition,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the outro reading.",
          setStatus,
        )}
      >
        Copy outro reading
      </button>
    </section>
  );
}

/* ---------------- Chorus depth (chorusDepth) ---------------- */

type ChorusView = "all" | "placement" | "length" | "wording" | "harmony" | "returns" | "neighbors";

const CHORUS_VIEWS: readonly { id: ChorusView; name: string; explanation: string }[] = [
  { id: "all", name: "All chorus readings", explanation: "Placement, length, wording, harmony, returns, neighbours." },
  { id: "placement", name: "Placement", explanation: "Where each chorus falls and how returns are spaced." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words that echo elsewhere and words only in choruses." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, tempo, voice, and role." },
  { id: "returns", name: "Returns", explanation: "Each chorus against the first and the one before it." },
  { id: "neighbors", name: "Neighbours, echoes, shapes", explanation: "What stands either side, material echoes, exact shapes." },
];

function ChorusSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<ChorusView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<ChorusView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describeChorus(
      useDocument ? parseChorusDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;

  return (
    <section className="vp-tools-stack vp-tools-wave27-section" aria-label="Chorus depth">
      <SectionHeading
        title="Chorus: the labeled chorus and its returns"
        explanation="Placement, spacing, wording, harmony, and each return."
      />
      <p className="vp-tools-note">
        Only a section you labeled chorus is read as a chorus;
        a hook, refrain, or repeated verse keeps its own kind
        and is counted beside it, never folded in. Lengths,
        key, tempo, and intensity count only where stated, and
        a chorus with no stated wording is never called
        instrumental.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which chorus reading to show" options={CHORUS_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-chorus-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Chorus (8 bars); Verse 2 (8 bars); Chorus (8 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-chorus-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-chorus-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-chorus-title" label="Song title (optional)" value={title} placeholder="Read against chorus wording only" onChange={setTitle} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Choruses" value={String(report.chorusCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedChorusCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Chorus bars" value={bars.knownChorusTotal === 0 ? "not stated" : formatNumber(bars.knownChorusTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedChoruses} choruses state bars.`} />
        <StatCard name="Echoing words" value={report.wording.echoedWordShare === null ? "not stated" : wave17Share(report.wording.echoedWordShare)} explanation={`${report.wording.chorusOnlyWordCount ?? 0} distinct words only in choruses.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each chorus falls"
          explanation="Sections either side, zone, and nearest verse or bridge."
          emptyText="Label a section chorus to read its placement here."
          rows={[
            ...report.placement.choruses.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Chorus-like beside the chorus",
              text: `${report.context.hookCount} hooks, ${report.context.refrainCount} refrains, ` +
                `${report.context.preChorusCount} pre-choruses, ` +
                `${report.context.postChorusCount} post-choruses, counted apart.`,
            },
            {
              name: "Gaps between choruses",
              text: report.placement.gaps.length === 0
                ? "One chorus, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between choruses ${gap.fromChorusOrdinal + 1} and ${gap.toChorusOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read chorus length here."
          rows={[
            ...Object.values(report.length.measures).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, choruses ${formatNumber(measure.knownChorusTotal, 2)}` +
                  (measure.chorusShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.chorusShareOfKnown)} of the known part)`) +
                  (measure.meanChorus === null
                    ? ""
                    : `; mean chorus ${formatNumber(measure.meanChorus, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Chorus bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No chorus states its bars yet."
                : report.length.barLengthUses
                    .map((row) => `${row.bars} bars ×${row.count}`).join(", ") + ".",
            },
            ...report.length.chorusSeconds.map((row) => ({
              name: `Chorus ${row.chorusOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, echoing and chorus-only"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read chorus words here."
          rows={[
            ...report.wording.perChorus.map((row) => ({
              name: `Chorus ${row.chorusOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.echoedDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.echoedDistinctWords} distinct words echo wording elsewhere`) + ".",
            })),
            {
              name: "Words only in choruses",
              text: report.wording.chorusOnlyWords.length === 0
                ? "None read yet."
                : report.wording.chorusOnlyWords.slice(0, 24).map((row) => row.word).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated chorus phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
            ...(report.wording.title.title === null ? [] : [{
              name: `Title: ${report.wording.title.title}`,
              text: report.wording.title.titleWordsInChoruses === null
                ? "Chorus wording is not stated, so title words stay unread there."
                : `${report.wording.title.titleWordsInChoruses} of ` +
                  `${report.wording.title.distinctTitleWords} distinct title words ` +
                  "stand in chorus wording.",
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perChorusKey.map((row) => ({
              name: `Chorus ${row.chorusOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this chorus."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the first chorus: ${row.relationToFirstChorus.replace(/-/g, " ")}.`,
            })),
            ...report.harmony.perChorusChords.map((row) => ({
              name: `Chorus ${row.chorusOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this chorus."
                : `${row.chords.join(" ")}; ${row.chorusOnlySymbols.length} chorus-only symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.chorusMean === null
                ? "No chorus states intensity yet."
                : `Chorus mean ${formatNumber(report.contrast.intensity.chorusMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonChorusMean)} elsewhere.`,
            },
            {
              name: "Tempo contrast",
              text: report.contrast.bpm.chorusMean === null
                ? "No chorus states tempo yet."
                : `Chorus mean ${formatNumber(report.contrast.bpm.chorusMean)} BPM beside ` +
                  `${wave19NumText(report.contrast.bpm.nonChorusMean)} BPM elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Chorus voices: ${report.contrast.voice.distinctChorusValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.distinctChorusValues.join(", ") || "none stated"}.`,
            },
            {
              name: "Instruments and cues",
              text: `${report.contrast.instruments.distinctChorusNames} distinct chorus instruments; ` +
                `${report.contrast.cues.distinctChorusNames} distinct chorus cues.`,
            },
          ]}
        />
      )}
      {show("returns") && (
        <Wave19Rows
          title="Each return against the first"
          explanation="Wording, length, key, and chords, only where stated."
          emptyText="Label two choruses to read a return here."
          rows={[
            {
              name: "Returns counted",
              text: `${report.returns.exactReturns} exact, ` +
                `${report.returns.variedReturns} varied, ` +
                `${report.returns.unstatedWordingReturns} with wording unstated; ` +
                `${report.returns.distinctExactTexts} distinct exact texts.`,
            },
            ...report.returns.returns
              .filter((row) => row.vsFirst !== null)
              .map((row) => ({
                name: `Chorus ${row.chorusOrdinal + 1} beside the first`,
                text: `Wording ${row.vsFirst?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsFirst?.sharedDistinctWords === null ||
                   row.vsFirst?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsFirst.sharedDistinctWords} distinct words shared`) +
                  (row.vsFirst?.barsDifference === null ||
                   row.vsFirst?.barsDifference === undefined
                    ? "" : `; bars ${row.vsFirst.barsDifference > 0 ? "+" : ""}${row.vsFirst.barsDifference}`) +
                  `; key ${row.vsFirst?.keyRelation.replace(/-/g, " ")}.`,
              })),
          ]}
        />
      )}
      {show("neighbors") && (
        <Wave19Rows
          title="Neighbours, echoes, and shapes"
          explanation="Sections either side, earlier echoes, exact shapes."
          emptyText="Label a chorus to read its neighbours here."
          rows={[
            ...report.neighbors.perChorus.map((row) => ({
              name: `Around chorus ${row.chorusOrdinal + 1}`,
              text: `${row.previous ? `After ${row.previous.label}` : "Opens the sequence"}` +
                `${row.next ? `, before ${row.next.label}` : ", closes the sequence"}.`,
            })),
            {
              name: "Arrivals and departures",
              text: `${report.neighbors.verseToChorusArrivals} verse-to-chorus arrivals, ` +
                `${report.neighbors.versePreChorusToChorusArrivals} through a pre-chorus, ` +
                `${report.neighbors.chorusToVerseDepartures} chorus-to-verse departures.`,
            },
            ...report.materialEchoes
              .filter((row) => row.exactWordingEchoCount > 0 || row.chordSequenceEchoCount > 0)
              .map((row) => ({
                name: `Chorus material echoing earlier (chorus ${row.chorusOrdinal + 1})`,
                text: `${row.exactWordingEchoCount} exact wording echoes, ` +
                  `${row.chordSequenceEchoCount} chord-sequence echoes.`,
              })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.definition,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the chorus reading.",
          setStatus,
        )}
      >
        Copy chorus reading
      </button>
    </section>
  );
}

/* ---------------- Verse depth (verseDepth) ---------------- */

type VerseView = "all" | "placement" | "length" | "wording" | "harmony" | "variation" | "neighbors";

const VERSE_VIEWS: readonly { id: VerseView; name: string; explanation: string }[] = [
  { id: "all", name: "All verse readings", explanation: "Placement, length, wording, harmony, variation, neighbours." },
  { id: "placement", name: "Placement", explanation: "Where each verse stands and how verses are spaced." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words that echo elsewhere and words only in verses." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, tempo, voice, and role." },
  { id: "variation", name: "Variation", explanation: "Each later verse against the first and the one before it." },
  { id: "neighbors", name: "Neighbours, echoes, shapes", explanation: "What stands either side, material echoes, exact shapes." },
];

function VerseSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<VerseView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<VerseView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describeVerse(
      useDocument ? parseVerseDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;

  return (
    <section className="vp-tools-stack vp-tools-wave28-section" aria-label="Verse depth">
      <SectionHeading
        title="Verses: the labeled verses and how they vary"
        explanation="Placement, spacing, wording, harmony, and each later verse."
      />
      <p className="vp-tools-note">
        Only a section you labeled verse is read as a verse; a
        chorus, pre-chorus, bridge, or hook keeps its own kind
        and is counted beside it, never folded in. Lengths,
        key, tempo, and intensity count only where stated, and
        a verse with no stated wording is never called
        instrumental.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which verse reading to show" options={VERSE_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-verse-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Chorus (8 bars); Verse 2 (8 bars); Chorus (8 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-verse-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-verse-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-verse-title" label="Song title (optional)" value={title} placeholder="Read against verse wording only" onChange={setTitle} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Verses" value={String(report.verseCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedVerseCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Verse bars" value={bars.knownVerseTotal === 0 ? "not stated" : formatNumber(bars.knownVerseTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedVerses} verses state bars.`} />
        <StatCard name="Echoing words" value={report.wording.echoedWordShare === null ? "not stated" : wave17Share(report.wording.echoedWordShare)} explanation={`${report.wording.verseOnlyWordCount ?? 0} distinct words only in verses.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each verse stands"
          explanation="Sections either side, zone, and nearest chorus or bridge."
          emptyText="Label a section verse to read its placement here."
          rows={[
            ...report.placement.verses.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") +
                (row.nearestChorusAfter
                  ? `; next chorus ${row.nearestChorusAfter.sectionsBetween} sections on`
                  : "") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Chorus-like beside the verse",
              text: `${report.context.chorusCount} choruses, ${report.context.hookCount} hooks, ` +
                `${report.context.refrainCount} refrains, ` +
                `${report.context.preChorusCount} pre-choruses, ` +
                `${report.context.bridgeCount} bridges, counted apart.`,
            },
            {
              name: "Gaps between verses",
              text: report.placement.gaps.length === 0
                ? "One verse, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between verses ${gap.fromVerseOrdinal + 1} and ${gap.toVerseOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read verse length here."
          rows={[
            ...Object.values(report.length.measures).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, verses ${formatNumber(measure.knownVerseTotal, 2)}` +
                  (measure.verseShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.verseShareOfKnown)} of the known part)`) +
                  (measure.meanVerse === null
                    ? ""
                    : `; mean verse ${formatNumber(measure.meanVerse, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Verse bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No verse states its bars yet."
                : report.length.barLengthUses
                    .map((row) => `${row.bars} bars ×${row.count}`).join(", ") + ".",
            },
            ...report.length.verseSeconds.map((row) => ({
              name: `Verse ${row.verseOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, echoing and verse-only"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read verse words here."
          rows={[
            ...report.wording.perVerse.map((row) => ({
              name: `Verse ${row.verseOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.echoedDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.echoedDistinctWords} distinct words echo wording elsewhere`) + ".",
            })),
            {
              name: "Words only in verses",
              text: report.wording.verseOnlyWords.length === 0
                ? "None read yet."
                : report.wording.verseOnlyWords.slice(0, 24).map((row) => row.word).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated verse phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
            ...(report.wording.title.title === null ? [] : [{
              name: `Title: ${report.wording.title.title}`,
              text: report.wording.title.titleWordsInVerses === null
                ? "Verse wording is not stated, so title words stay unread there."
                : `${report.wording.title.titleWordsInVerses} of ` +
                  `${report.wording.title.distinctTitleWords} distinct title words ` +
                  "stand in verse wording.",
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perVerseKey.map((row) => ({
              name: `Verse ${row.verseOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this verse."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the first verse: ${row.relationToFirstVerse.replace(/-/g, " ")}.`,
            })),
            ...report.harmony.perVerseChords.map((row) => ({
              name: `Verse ${row.verseOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this verse."
                : `${row.chords.join(" ")}; ${row.verseOnlySymbols.length} verse-only symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.verseMean === null
                ? "No verse states intensity yet."
                : `Verse mean ${formatNumber(report.contrast.intensity.verseMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonVerseMean)} elsewhere.`,
            },
            {
              name: "Tempo contrast",
              text: report.contrast.bpm.verseMean === null
                ? "No verse states tempo yet."
                : `Verse mean ${formatNumber(report.contrast.bpm.verseMean)} BPM beside ` +
                  `${wave19NumText(report.contrast.bpm.nonVerseMean)} BPM elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Verse voices: ${report.contrast.voice.distinctVerseValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.distinctVerseValues.join(", ") || "none stated"}.`,
            },
            {
              name: "Instruments and cues",
              text: `${report.contrast.instruments.distinctVerseNames} distinct verse instruments; ` +
                `${report.contrast.cues.distinctVerseNames} distinct verse cues.`,
            },
          ]}
        />
      )}
      {show("variation") && (
        <Wave19Rows
          title="Each later verse against the first"
          explanation="Wording, length, key, and chords, only where stated."
          emptyText="Label two verses to read variation here."
          rows={[
            {
              name: "Later verses counted",
              text: `${report.variation.exactLaterVerses} exact, ` +
                `${report.variation.variedLaterVerses} varied, ` +
                `${report.variation.unstatedWordingLaterVerses} with wording unstated; ` +
                `${report.variation.distinctExactTexts} distinct exact texts.`,
            },
            ...report.variation.verses
              .filter((row) => row.vsFirst !== null)
              .map((row) => ({
                name: `Verse ${row.verseOrdinal + 1} beside the first`,
                text: `Wording ${row.vsFirst?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsFirst?.sharedDistinctWords === null ||
                   row.vsFirst?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsFirst.sharedDistinctWords} distinct words shared`) +
                  (row.vsFirst?.barsDifference === null ||
                   row.vsFirst?.barsDifference === undefined
                    ? "" : `; bars ${row.vsFirst.barsDifference > 0 ? "+" : ""}${row.vsFirst.barsDifference}`) +
                  `; key ${row.vsFirst?.keyRelation.replace(/-/g, " ")}.`,
              })),
            ...report.variation.verses
              .filter((row) => row.vsPrevious !== null)
              .map((row) => ({
                name: `Verse ${row.verseOrdinal + 1} beside the one before`,
                text: `Wording ${row.vsPrevious?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsPrevious?.sharedDistinctWords === null ||
                   row.vsPrevious?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsPrevious.sharedDistinctWords} distinct words shared`) + ".",
              })),
          ]}
        />
      )}
      {show("neighbors") && (
        <Wave19Rows
          title="Neighbours, echoes, and shapes"
          explanation="Sections either side, earlier echoes, exact shapes."
          emptyText="Label a verse to read its neighbours here."
          rows={[
            ...report.neighbors.perVerse.map((row) => ({
              name: `Around verse ${row.verseOrdinal + 1}`,
              text: `${row.previous ? `After ${row.previous.label}` : "Opens the sequence"}` +
                `${row.next ? `, before ${row.next.label}` : ", closes the sequence"}.`,
            })),
            {
              name: "Arrivals and departures",
              text: `${report.neighbors.chorusToVerseArrivals} chorus-to-verse arrivals, ` +
                `${report.neighbors.versePreChorusChorusSequences} verse–pre-chorus–chorus runs, ` +
                `${report.neighbors.verseToChorusDepartures} verse-to-chorus departures.`,
            },
            ...report.materialEchoes
              .filter((row) => row.exactWordingEchoCount > 0 || row.chordSequenceEchoCount > 0)
              .map((row) => ({
                name: `Verse material echoing earlier (verse ${row.verseOrdinal + 1})`,
                text: `${row.exactWordingEchoCount} exact wording echoes, ` +
                  `${row.chordSequenceEchoCount} chord-sequence echoes.`,
              })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.definition,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the verse reading.",
          setStatus,
        )}
      >
        Copy verse reading
      </button>
    </section>
  );
}

/* ---------------- Pre-chorus depth (prechorusDepth) ---------------- */

type PreChorusView = "all" | "placement" | "length" | "wording" | "harmony" | "variation" | "neighbors";

const PRECHORUS_VIEWS: readonly { id: PreChorusView; name: string; explanation: string }[] = [
  { id: "all", name: "All pre-chorus readings", explanation: "Placement, length, wording, harmony, variation, neighbours." },
  { id: "placement", name: "Placement", explanation: "Where each pre-chorus stands and how returns are spaced." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words that echo elsewhere and words only in pre-choruses." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, tempo, voice, and role." },
  { id: "variation", name: "Variation", explanation: "Each return against the first and the one before it." },
  { id: "neighbors", name: "Neighbours, echoes, shapes", explanation: "What stands either side, material echoes, exact shapes." },
];

function PreChorusSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<PreChorusView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<PreChorusView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describePreChorus(
      useDocument ? parsePreChorusDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;

  return (
    <section className="vp-tools-stack vp-tools-wave29-section" aria-label="Pre-chorus depth">
      <SectionHeading
        title="Pre-choruses: the labeled lifts and how they return"
        explanation="Placement, spacing, wording, harmony, and each return."
      />
      <p className="vp-tools-note">
        Only a section you labeled pre-chorus, or build-up to
        chorus, is read as one; a verse before a chorus, a
        generic build, a hook, or a post-chorus keeps its own
        kind and is counted beside it, never folded in.
        Lengths, key, tempo, and intensity count only where
        stated, and a pre-chorus with no stated wording is
        never called instrumental.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which pre-chorus reading to show" options={PRECHORUS_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-prechorus-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Pre-Chorus (4 bars); Chorus (8 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-prechorus-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-prechorus-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-prechorus-title" label="Song title (optional)" value={title} placeholder="Read against pre-chorus wording only" onChange={setTitle} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Pre-choruses" value={String(report.preChorusCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedPreChorusCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Pre-chorus bars" value={bars.knownPreChorusTotal === 0 ? "not stated" : formatNumber(bars.knownPreChorusTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedPreChoruses} pre-choruses state bars.`} />
        <StatCard name="Echoing words" value={report.wording.echoedWordShare === null ? "not stated" : wave17Share(report.wording.echoedWordShare)} explanation={`${report.wording.preChorusOnlyWordCount ?? 0} distinct words only here.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each pre-chorus stands"
          explanation="Sections either side, zone, and nearest verse or chorus."
          emptyText="Label a section pre-chorus to read its placement here."
          rows={[
            ...report.placement.preChoruses.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") +
                (row.versePreChorusChorus
                  ? "; verse before and chorus after, as written" : "") +
                (row.nearestChorusAfter
                  ? `; next chorus ${row.nearestChorusAfter.sectionsBetween} sections on`
                  : "") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Other kinds beside the pre-chorus",
              text: `${report.context.verseCount} verses, ${report.context.chorusCount} choruses, ` +
                `${report.context.buildCount} builds, ${report.context.hookCount} hooks, ` +
                `${report.context.refrainCount} refrains, ` +
                `${report.context.postChorusCount} post-choruses, ` +
                `${report.context.bridgeCount} bridges, counted apart.`,
            },
            {
              name: "Gaps between pre-choruses",
              text: report.placement.gaps.length === 0
                ? "One pre-chorus, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between pre-choruses ${gap.fromPreChorusOrdinal + 1} and ${gap.toPreChorusOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read pre-chorus length here."
          rows={[
            ...Object.values(report.length.measures).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, pre-choruses ${formatNumber(measure.knownPreChorusTotal, 2)}` +
                  (measure.preChorusShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.preChorusShareOfKnown)} of the known part)`) +
                  (measure.meanPreChorus === null
                    ? ""
                    : `; mean pre-chorus ${formatNumber(measure.meanPreChorus, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Pre-chorus bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No pre-chorus states its bars yet."
                : report.length.barLengthUses
                    .map((row) => `${row.bars} bars ×${row.count}`).join(", ") + ".",
            },
            ...report.length.preChorusSeconds.map((row) => ({
              name: `Pre-chorus ${row.preChorusOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, echoing and pre-chorus-only"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read pre-chorus words here."
          rows={[
            ...report.wording.perPreChorus.map((row) => ({
              name: `Pre-chorus ${row.preChorusOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.echoedDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.echoedDistinctWords} distinct words echo wording elsewhere`) +
                (row.sharedDistinctWithNextChorus === null
                  ? ""
                  : `; ${row.sharedDistinctWithNextChorus} distinct words shared with the next chorus`) + ".",
            })),
            {
              name: "Words only in pre-choruses",
              text: report.wording.preChorusOnlyWords.length === 0
                ? "None read yet."
                : report.wording.preChorusOnlyWords.slice(0, 24).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated pre-chorus phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
            ...(report.wording.title.title === null ? [] : [{
              name: `Title: ${report.wording.title.title}`,
              text: report.wording.title.titleWordsInPreChoruses === null
                ? "Pre-chorus wording is not stated, so title words stay unread there."
                : `${report.wording.title.titleWordsInPreChoruses} of ` +
                  `${report.wording.title.titleWords.length} distinct title words ` +
                  "stand in pre-chorus wording.",
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perPreChorusKey.map((row) => ({
              name: `Pre-chorus ${row.preChorusOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this pre-chorus."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the first pre-chorus: ${row.relationToFirstPreChorus.replace(/-/g, " ")}` +
                  (row.relationToFollowingChorus === null
                    ? "."
                    : `; beside the following chorus: ${row.relationToFollowingChorus.replace(/-/g, " ")}.`),
            })),
            ...report.harmony.perPreChorusChords.map((row) => ({
              name: `Pre-chorus ${row.preChorusOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this pre-chorus."
                : `${row.chords.join(" ")}; ${row.preChorusOnlySymbols.length} pre-chorus-only symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.preChorusMean === null
                ? "No pre-chorus states intensity yet."
                : `Pre-chorus mean ${formatNumber(report.contrast.intensity.preChorusMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonPreChorusMean)} elsewhere; ` +
                  `${report.contrast.intensity.intoChorusRising} rise into the chorus, ` +
                  `${report.contrast.intensity.intoChorusFalling} fall, ` +
                  `${report.contrast.intensity.intoChorusUnstated} unstated.`,
            },
            {
              name: "Tempo contrast",
              text: report.contrast.bpm.preChorusMean === null
                ? "No pre-chorus states tempo yet."
                : `Pre-chorus mean ${formatNumber(report.contrast.bpm.preChorusMean)} BPM beside ` +
                  `${wave19NumText(report.contrast.bpm.nonPreChorusMean)} BPM elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Pre-chorus voices: ${report.contrast.voice.distinctPreChorusValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.distinctPreChorusValues.join(", ") || "none stated"}.`,
            },
            {
              name: "Instruments and cues",
              text: `${report.contrast.instruments.distinctPreChorusNames} distinct pre-chorus instruments; ` +
                `${report.contrast.cues.distinctPreChorusNames} distinct pre-chorus cues. ` +
                "An unstated list says nothing about what plays.",
            },
          ]}
        />
      )}
      {show("variation") && (
        <Wave19Rows
          title="Each return against the first"
          explanation="Wording, length, key, and chords, only where stated."
          emptyText="Label two pre-choruses to read variation here."
          rows={[
            {
              name: "Returns counted",
              text: `${report.returns.exactReturns} exact, ` +
                `${report.returns.normalizedEqualReturns} equal with case set aside, ` +
                `${report.returns.variedReturns} varied, ` +
                `${report.returns.unstatedWordingReturns} with wording unstated; ` +
                `${report.returns.distinctExactTexts} distinct exact texts.`,
            },
            ...report.returns.returns
              .filter((row) => row.vsFirst !== null)
              .map((row) => ({
                name: `Pre-chorus ${row.preChorusOrdinal + 1} beside the first`,
                text: `Wording ${row.vsFirst?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsFirst?.sharedDistinctWords === null ||
                   row.vsFirst?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsFirst.sharedDistinctWords} distinct words shared`) +
                  (row.vsFirst?.barsDifference === null ||
                   row.vsFirst?.barsDifference === undefined
                    ? "" : `; bars ${row.vsFirst.barsDifference > 0 ? "+" : ""}${row.vsFirst.barsDifference}`) +
                  `; key ${row.vsFirst?.keyRelation.replace(/-/g, " ")}; ` +
                  `voice ${row.vsFirst?.voiceRelation}.`,
              })),
            ...report.returns.returns
              .filter((row) => row.vsPrevious !== null)
              .map((row) => ({
                name: `Pre-chorus ${row.preChorusOrdinal + 1} beside the one before`,
                text: `Wording ${row.vsPrevious?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsPrevious?.sharedDistinctWords === null ||
                   row.vsPrevious?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsPrevious.sharedDistinctWords} distinct words shared`) + ".",
              })),
          ]}
        />
      )}
      {show("neighbors") && (
        <Wave19Rows
          title="Neighbours, echoes, and shapes"
          explanation="Sections either side, earlier echoes, exact shapes."
          emptyText="Label a pre-chorus to read its neighbours here."
          rows={[
            ...report.neighbors.details.map((row) => ({
              name: `Around pre-chorus ${row.preChorusOrdinal + 1}`,
              text: `${row.previousLabel ? `After ${row.previousLabel}` : "Opens the sequence"}` +
                `${row.nextLabel ? `, before ${row.nextLabel}` : ", closes the sequence"}` +
                `${row.versePreChorusChorus ? "; verse–pre-chorus–chorus as written" : ""}.`,
            })),
            {
              name: "Arrivals and departures",
              text: `${report.neighbors.versePreChorusChorusArrivals} verse–pre-chorus–chorus arrivals; ` +
                `${report.neighbors.chorusesPrecededByPreChorus} of ${report.neighbors.chorusCount} choruses ` +
                `preceded by a pre-chorus; ${report.neighbors.versesFollowedByPreChorus} of ` +
                `${report.neighbors.verseCount} verses followed by one.`,
            },
            ...report.materialEchoes
              .filter((row) => row.exactWordingEchoCount > 0 || row.chordSequenceEchoCount > 0)
              .map((row) => ({
                name: `Pre-chorus material echoing earlier (${row.preChorusOrdinal + 1})`,
                text: `${row.exactWordingEchoCount} exact wording echoes, ` +
                  `${row.chordSequenceEchoCount} chord-sequence echoes.`,
              })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.definition,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the pre-chorus reading.",
          setStatus,
        )}
      >
        Copy pre-chorus reading
      </button>
    </section>
  );
}

/* ---------------- Post-chorus depth (postchorusDepth) ---------------- */

type PostChorusView = "all" | "placement" | "length" | "wording" | "harmony" | "variation" | "neighbors";

const POSTCHORUS_VIEWS: readonly { id: PostChorusView; name: string; explanation: string }[] = [
  { id: "all", name: "All post-chorus readings", explanation: "Placement, length, wording, harmony, variation, neighbours." },
  { id: "placement", name: "Placement", explanation: "Where each post-chorus stands and how returns are spaced." },
  { id: "length", name: "Length", explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording", explanation: "Words that echo elsewhere and words only in post-choruses." },
  { id: "harmony", name: "Key, chords, contrast", explanation: "Stated key and chords, intensity, layers, voice, and role." },
  { id: "variation", name: "Variation", explanation: "Each return against the first and the one before it." },
  { id: "neighbors", name: "Neighbours, echoes, shapes", explanation: "What stands either side, material echoes, exact shapes." },
];

function PostChorusSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<PostChorusView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<PostChorusView, "all">): boolean => view === "all" || view === id;

  const report = useMemo(
    () => describePostChorus(
      useDocument ? parsePostChorusDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;

  return (
    <section className="vp-tools-stack vp-tools-wave30-section" aria-label="Post-chorus depth">
      <SectionHeading
        title="Post-choruses: the labeled exits and how they return"
        explanation="Placement, spacing, wording, harmony, and each return."
      />
      <p className="vp-tools-note">
        Only a section you labeled post-chorus is read as
        one; a chorus, hook, refrain, drop, tag, or coda
        standing after a chorus keeps its own kind and is
        counted beside it, never folded in. Lengths, key,
        tempo, and intensity count only where stated, and a
        post-chorus with no stated wording is never called
        instrumental.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      <Wave17Choices label="Which post-chorus reading to show" options={POSTCHORUS_VIEWS} value={view} onPick={setView} />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-postchorus-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Chorus (8 bars); Post-Chorus (4 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField id="vp-tools-postchorus-bpm" label="Tempo in BPM (optional)" value={bpm} placeholder="Only for seconds from stated bars or beats" type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-postchorus-beats" label="Beats per bar (optional)" value={beatsPerBar} placeholder="Stated in the reading when used" type="number" onChange={setBeatsPerBar} />
      <Wave17TextField id="vp-tools-postchorus-title" label="Song title (optional)" value={title} placeholder="Read against post-chorus wording only" onChange={setTitle} />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Post-choruses" value={String(report.postChorusCount)} explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedPostChorusCount)} explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Post-chorus bars" value={bars.knownPostChorusTotal === 0 ? "not stated" : formatNumber(bars.knownPostChorusTotal)} explanation={bars.complete ? "Every section states its bars." : `${bars.statedPostChoruses} post-choruses state bars.`} />
        <StatCard name="Echoing words" value={report.wording.echoedWordShare === null ? "not stated" : wave17Share(report.wording.echoedWordShare)} explanation={`${report.wording.postChorusOnlyWordCount ?? 0} distinct words only here.`} />
      </div>

      {show("placement") && (
        <Wave19Rows
          title="Where each post-chorus stands"
          explanation="Sections either side, zone, and nearest chorus or verse."
          emptyText="Label a section post-chorus to read its placement here."
          rows={[
            ...report.placement.postChoruses.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ${row.sectionsAfter} after` +
                (row.zone ? `; ${row.zone.replace(/-/g, " ")} of the sequence` : "") +
                (row.previous ? `; after ${row.previous.label}` : "; opens the sequence") +
                (row.next ? `, before ${row.next.label}` : ", closes the sequence") +
                (row.chorusPostChorusVerse
                  ? "; chorus before and verse after, as written" : "") +
                (row.chorusPostChorusOutro
                  ? "; chorus before and outro after, as written" : "") +
                (row.nearestChorusBefore
                  ? `; previous chorus ${row.nearestChorusBefore.sectionsBetween} sections back`
                  : "") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Other kinds beside the post-chorus",
              text: `${report.context.verseCount} verses, ${report.context.chorusCount} choruses, ` +
                `${report.context.preChorusCount} pre-choruses, ${report.context.hookCount} hooks, ` +
                `${report.context.refrainCount} refrains, ` +
                `${report.context.bridgeCount} bridges, ${report.context.dropCount} drops, ` +
                `${report.context.tagCount} tags, ${report.context.codaCount} codas, counted apart.`,
            },
            {
              name: "Gaps between post-choruses",
              text: report.placement.gaps.length === 0
                ? "One post-chorus, or none, so no gap stands between two."
                : report.placement.gaps
                    .map((gap) => `${gap.sectionsBetween} sections between post-choruses ${gap.fromPostChorusOrdinal + 1} and ${gap.toPostChorusOrdinal + 1}`)
                    .join("; ") + ".",
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read post-chorus length here."
          rows={[
            ...Object.values(report.length.measures).map((measure) => ({
              name: `Unit: ${measure.unit}`,
              text: measure.statedSections === 0
                ? "Nothing stated in this unit."
                : `Known total ${formatNumber(measure.knownTotal, 2)}, post-choruses ${formatNumber(measure.knownPostChorusTotal, 2)}` +
                  (measure.postChorusShareOfKnown === null
                    ? ""
                    : ` (${wave17Share(measure.postChorusShareOfKnown)} of the known part)`) +
                  (measure.meanPostChorus === null
                    ? ""
                    : `; mean post-chorus ${formatNumber(measure.meanPostChorus, 2)}`) +
                  (measure.complete ? "; complete." : "; some lengths unstated."),
            })),
            {
              name: "Post-chorus bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No post-chorus states its bars yet."
                : report.length.barLengthUses
                    .map((row) => `${row.bars} bars ×${row.count}`).join(", ") + ".",
            },
            ...report.length.postChorusSeconds.map((row) => ({
              name: `Post-chorus ${row.postChorusOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds (${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Wording, echoing and post-chorus-only"
          explanation="Distinct words and phrases against the rest."
          emptyText="Give sections wording to read post-chorus words here."
          rows={[
            ...report.wording.perPostChorus.map((row) => ({
              name: `Post-chorus ${row.postChorusOrdinal + 1} wording`,
              text: `${row.words} words, ${row.distinctWords} distinct, ${row.lines} lines` +
                (row.echoedDistinctWords === null
                  ? "; the rest states no wording to compare."
                  : `; ${row.echoedDistinctWords} distinct words echo wording elsewhere`) +
                (row.chorusSharedDistinctWords === null
                  ? ""
                  : `; ${row.chorusSharedDistinctWords} distinct words shared with choruses`) + ".",
            })),
            {
              name: "Words only in post-choruses",
              text: report.wording.postChorusOnlyWords.length === 0
                ? "None read yet."
                : report.wording.postChorusOnlyWords.slice(0, 24).join(", ") + ".",
            },
            {
              name: "Repeated phrases",
              text: report.wording.repeatedPhrases.length === 0
                ? "No repeated post-chorus phrase read yet."
                : report.wording.repeatedPhrases
                    .slice(0, 12)
                    .map((row) => `“${row.phrase}” ×${row.count}`)
                    .join("; ") + ".",
            },
            ...(report.wording.title.title === null ? [] : [{
              name: `Title: ${report.wording.title.title}`,
              text: report.wording.title.titleWordsInPostChoruses === null
                ? "Post-chorus wording is not stated, so title words stay unread there."
                : `${report.wording.title.titleWordsInPostChoruses} of ` +
                  `${report.wording.title.titleWords.length} distinct title words ` +
                  "stand in post-chorus wording.",
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key, chords, and contrast"
          explanation="Stated harmony and delivery beside the neighbours."
          emptyText="State a key or chords to read harmony here."
          rows={[
            ...report.harmony.perPostChorusKey.map((row) => ({
              name: `Post-chorus ${row.postChorusOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this post-chorus."
                : `${row.stated}; beside the previous section: ${row.relationToPrevious.replace(/-/g, " ")}; ` +
                  `beside the previous chorus: ${row.relationToPreviousChorus.replace(/-/g, " ")}; ` +
                  `beside the first post-chorus: ${row.relationToFirstPostChorus.replace(/-/g, " ")}.`,
            })),
            ...report.harmony.perPostChorusChords.map((row) => ({
              name: `Post-chorus ${row.postChorusOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this post-chorus."
                : `${row.chords.join(" ")}; ${row.postChorusOnlySymbols.length} post-chorus-only symbols, ` +
                  `${row.sharedSymbols.length} shared with the rest.`,
            })),
            {
              name: "Intensity contrast",
              text: report.contrast.intensity.postChorusMean === null
                ? "No post-chorus states intensity yet."
                : `Post-chorus mean ${formatNumber(report.contrast.intensity.postChorusMean, 2)} beside ` +
                  `${wave19NumText(report.contrast.intensity.nonPostChorusMean)} elsewhere; ` +
                  `stated range ${wave19NumText(report.contrast.intensity.postChorusMin)} to ` +
                  `${wave19NumText(report.contrast.intensity.postChorusMax)}.`,
            },
            {
              name: "Layer contrast",
              text: report.contrast.layers.postChorusMean === null
                ? "No post-chorus states its layers yet."
                : `Post-chorus mean ${formatNumber(report.contrast.layers.postChorusMean, 2)} layers beside ` +
                  `${wave19NumText(report.contrast.layers.nonPostChorusMean)} elsewhere.`,
            },
            {
              name: "Voice and role",
              text: `Post-chorus voices: ${report.contrast.voice.distinctPostChorusValues.join(", ") || "none stated"}; ` +
                `roles: ${report.contrast.role.distinctPostChorusValues.join(", ") || "none stated"}.`,
            },
            {
              name: "Instruments and cues",
              text: `${report.contrast.instruments.distinctPostChorusNames} distinct post-chorus instruments; ` +
                `${report.contrast.cues.distinctPostChorusNames} distinct post-chorus cues. ` +
                "An unstated list says nothing about what plays.",
            },
          ]}
        />
      )}
      {show("variation") && (
        <Wave19Rows
          title="Each return against the first"
          explanation="Wording, length, key, and chords, only where stated."
          emptyText="Label two post-choruses to read variation here."
          rows={[
            {
              name: "Returns counted",
              text: `${report.returns.exactReturns} exact, ` +
                `${report.returns.normalizedEqualReturns} equal with case set aside, ` +
                `${report.returns.variedReturns} varied, ` +
                `${report.returns.unstatedWordingReturns} with wording unstated; ` +
                `${report.returns.distinctExactTexts} distinct exact texts.`,
            },
            ...report.returns.returns
              .filter((row) => row.vsFirst !== null)
              .map((row) => ({
                name: `Post-chorus ${row.postChorusOrdinal + 1} beside the first`,
                text: `Wording ${row.vsFirst?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsFirst?.sharedDistinctWords === null ||
                   row.vsFirst?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsFirst.sharedDistinctWords} distinct words shared`) +
                  (row.vsFirst?.barsDifference === null ||
                   row.vsFirst?.barsDifference === undefined
                    ? "" : `; bars ${row.vsFirst.barsDifference > 0 ? "+" : ""}${row.vsFirst.barsDifference}`) +
                  `; key ${row.vsFirst?.keyRelation.replace(/-/g, " ")}; ` +
                  `voice ${row.vsFirst?.voiceRelation}.`,
              })),
            ...report.returns.returns
              .filter((row) => row.vsPreviousPostChorus !== null)
              .map((row) => ({
                name: `Post-chorus ${row.postChorusOrdinal + 1} beside the one before`,
                text: `Wording ${row.vsPreviousPostChorus?.wordingRelation.replace(/-/g, " ")}` +
                  (row.vsPreviousPostChorus?.sharedDistinctWords === null ||
                   row.vsPreviousPostChorus?.sharedDistinctWords === undefined
                    ? ""
                    : `; ${row.vsPreviousPostChorus.sharedDistinctWords} distinct words shared`) + ".",
              })),
          ]}
        />
      )}
      {show("neighbors") && (
        <Wave19Rows
          title="Neighbours, echoes, and shapes"
          explanation="Sections either side, earlier echoes, exact shapes."
          emptyText="Label a post-chorus to read its neighbours here."
          rows={[
            ...report.neighbors.perPostChorus.map((row) => ({
              name: `Around post-chorus ${row.postChorusOrdinal + 1}`,
              text: `${row.previous ? `After ${row.previous.label}` : "Opens the sequence"}` +
                `${row.next ? `, before ${row.next.label}` : ", closes the sequence"}.`,
            })),
            {
              name: "Arrivals and departures",
              text: `${report.neighbors.chorusPostChorusVerseArrivals} chorus–post-chorus–verse arrivals; ` +
                `${report.neighbors.chorusPostChorusOutroArrivals} chorus–post-chorus–outro arrivals; ` +
                `${report.neighbors.postChorusesAfterChorus} post-choruses after a chorus; ` +
                `${report.neighbors.postChorusesBeforeVerse} before a verse.`,
            },
            ...report.materialEchoes
              .filter((row) => row.exactWordingEchoCount > 0 || row.chordSequenceEchoCount > 0)
              .map((row) => ({
                name: `Post-chorus material echoing earlier (${row.postChorusOrdinal + 1})`,
                text: `${row.exactWordingEchoCount} exact wording echoes, ` +
                  `${row.chordSequenceEchoCount} chord-sequence echoes.`,
              })),
            ...report.shapes.map((shape) => ({
              name: `Shape: ${shape.name}`,
              text: shape.definition,
            })),
            ...report.unread.map((row) => ({
              name: `Unread: ${snippetOf(row.given, 60)}`,
              text: row.reason,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.assumptions].join("\n"),
          "Copied the post-chorus reading.",
          setStatus,
        )}
      >
        Copy post-chorus reading
      </button>
    </section>
  );
}

/* ---------------- Drop depth (dropDepth) ---------------- */

type DropView = "all" | "placement" | "length" | "wording"
  | "harmony" | "contrast" | "returns" | "neighbors";

const DROP_VIEWS: readonly {
  id: DropView; name: string; explanation: string;
}[] = [
  { id: "all", name: "All drop readings",
    explanation: "Placement, length, wording, harmony, contrast, returns." },
  { id: "placement", name: "Placement",
    explanation: "Where each drop stands and how returns are spaced." },
  { id: "length", name: "Length",
    explanation: "Stated bars, beats, seconds, lines, and words beside the rest." },
  { id: "wording", name: "Wording",
    explanation: "Words that echo elsewhere and words only in drops." },
  { id: "harmony", name: "Key and chords",
    explanation: "Stated key and chords, each return beside the first." },
  { id: "contrast", name: "Contrast",
    explanation: "Intensity, layers, voice, role, instruments, cues as stated." },
  { id: "returns", name: "Returns",
    explanation: "Each return against the first and the one before it." },
  { id: "neighbors", name: "Neighbours, echoes, shapes",
    explanation: "What stands either side, material echoes, exact shapes." },
];

function DropSection(props: { documentText: string }): JSX.Element {
  const [view, setView] = useState<DropView>("all");
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const show = (id: Exclude<DropView, "all">): boolean =>
    view === "all" || view === id;

  const report = useMemo(
    () => describeDrop(
      useDocument ? parseDropDocument(props.documentText) : typed,
      {
        bpm: wave18Num(bpm),
        beatsPerBar: wave18Num(beatsPerBar),
        title: title.trim() || undefined,
      },
    ),
    [useDocument, props.documentText, typed, bpm, beatsPerBar, title],
  );
  const bars = report.length.measures.bars;
  const numericRow = (
    label: string,
    channel: typeof report.contrast.intensity,
  ) => ({
    name: label,
    text: channel.statedDrops === 0
      ? "No drop states it yet."
      : `${channel.statedDrops} drops state it; mean ` +
        `${wave19NumText(channel.dropMean)}, median ` +
        `${wave19NumText(channel.dropMedian)}` +
        (channel.buildMean === null
          ? ""
          : `; build mean ${wave19NumText(channel.buildMean)}`) +
        (channel.chorusMean === null
          ? ""
          : `; chorus mean ${wave19NumText(channel.chorusMean)}`) +
        (channel.nonDropMean === null
          ? ""
          : `; other sections mean ` +
            `${wave19NumText(channel.nonDropMean)}`) + ".",
  });

  return (
    <section
      className="vp-tools-stack vp-tools-wave31-section"
      aria-label="Drop depth"
    >
      <SectionHeading
        title="Drops: the labeled arrivals and how they return"
        explanation="Placement, spacing, wording, harmony, and each return."
      />
      <p className="vp-tools-note">
        Only a section you labeled drop is read as one; a
        build, breakdown, chorus, or post-chorus standing
        where a drop might sit keeps its own kind and is
        counted beside it, never folded in. Lengths, key,
        tempo, and intensity count only where stated, and a
        drop with no stated wording is never called
        instrumental.
      </p>
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <Wave17Choices
        label="Which drop reading to show"
        options={DROP_VIEWS} value={view} onPick={setView}
      />
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument,
        onToggle: () => setUseDocument((value) => !value),
      })}
      {!useDocument && (
        <Wave19TextArea
          id="vp-tools-drop-typed"
          label="Section sequence, separated by semicolons"
          value={typed}
          placeholder="Verse 1 (8 bars); Build (4 bars); Drop (8 bars)"
          onChange={setTyped}
        />
      )}
      <Wave17TextField
        id="vp-tools-drop-bpm" label="Tempo in BPM (optional)"
        value={bpm}
        placeholder="Only for seconds from stated bars or beats"
        type="number" onChange={setBpm}
      />
      <Wave17TextField
        id="vp-tools-drop-beats" label="Beats per bar (optional)"
        value={beatsPerBar} placeholder="Stated in the reading when used"
        type="number" onChange={setBeatsPerBar}
      />
      <Wave17TextField
        id="vp-tools-drop-title" label="Song title (optional)"
        value={title} placeholder="Read against drop wording only"
        onChange={setTitle}
      />

      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard
          name="Drops" value={String(report.dropCount)}
          explanation={`${report.sectionCount} sections in the sequence.`}
        />
        <StatCard
          name="As played" value={String(report.expandedDropCount)}
          explanation={
            `${report.expandedSectionCount} sections ` +
            "with repeats expanded."}
        />
        <StatCard
          name="Drop bars"
          value={bars.knownDropTotal === 0
            ? "not stated" : formatNumber(bars.knownDropTotal)}
          explanation={bars.complete
            ? "Every section states its bars."
            : `${bars.statedDrops} drops state bars.`}
        />
        <StatCard
          name="Echoing words"
          value={report.wording.echoedWordShare === null
            ? "not stated"
            : wave17Share(report.wording.echoedWordShare)}
          explanation={
            `${report.wording.dropOnlyWordCount ?? 0} ` +
            "distinct words only here."}
        />
      </div>
      {report.unread.length > 0 && (
        <p className="vp-tools-note">
          {report.unread.length} typed pieces could not be read
          as sections and were set aside, named in the copy.
        </p>
      )}

      {show("placement") && (
        <Wave19Rows
          title="Where each drop stands"
          explanation="Sections either side, zone, and nearest build."
          emptyText="Label a section drop to read its placement here."
          rows={[
            ...report.placement.drops.map((row) => ({
              name: `${row.label} (section ${row.sectionIndex + 1})`,
              text: `${row.sectionsBefore} sections before, ` +
                `${row.sectionsAfter} after` +
                (row.zone
                  ? `; ${row.zone.replace(/-/g, " ")} of the sequence`
                  : "") +
                (row.previous
                  ? `; after ${row.previous.label}`
                  : "; opens the sequence") +
                (row.next
                  ? `, before ${row.next.label}`
                  : ", closes the sequence") +
                (row.buildDropVerse
                  ? "; build before and verse after, as written" : "") +
                (row.buildDropBreakdown
                  ? "; build before and breakdown after, as written"
                  : "") +
                (row.nearestBuildBefore
                  ? `; previous build ` +
                    `${row.nearestBuildBefore.sectionsBetween} ` +
                    "sections back" : "") + ".",
            })),
            {
              name: "Sequence kinds",
              text: report.context.kindSequence.length === 0
                ? "No sections read yet."
                : report.context.kindSequence.join(", ") + ".",
            },
            {
              name: "Other kinds beside the drop",
              text: `${report.context.buildCount} builds, ` +
                `${report.context.breakdownCount} breakdowns, ` +
                `${report.context.chorusCount} choruses, ` +
                `${report.context.verseCount} verses, ` +
                `${report.context.hookCount} hooks, ` +
                `${report.context.refrainCount} refrains, ` +
                `${report.context.bridgeCount} bridges, ` +
                `${report.context.postChorusCount} post-choruses, ` +
                "counted apart.",
            },
            {
              name: "Gaps between drops",
              text: report.placement.gaps.length === 0
                ? "One drop, or none, so no gap stands between two."
                : report.placement.gaps.map((gap) =>
                    `${gap.sectionsBetween} sections between ` +
                    `drops ${gap.fromDropOrdinal + 1} and ` +
                    `${gap.toDropOrdinal + 1}`).join("; ") + ".",
            },
            {
              name: "Drops after a build",
              text: `${report.placement.afterBuildCount} drops ` +
                `stand after a build; ` +
                `${report.placement.withoutEarlierBuildCount} ` +
                "have no earlier build. Both are ordinary shapes.",
            },
          ]}
        />
      )}
      {show("length") && (
        <Wave19Rows
          title="Length beside the rest"
          explanation="Known totals and means, unit by unit as stated."
          emptyText="State bars or lengths to read drop length here."
          rows={[
            ...Object.values(report.length.measures)
              .map((measure) => ({
                name: `Unit: ${measure.unit}`,
                text: measure.statedSections === 0
                  ? "Nothing stated in this unit."
                  : `Known total ${formatNumber(
                      measure.knownTotal, 2)}, drops ` +
                    `${formatNumber(measure.knownDropTotal, 2)}` +
                    (measure.dropShareOfKnown === null
                      ? ""
                      : ` (${wave17Share(measure.dropShareOfKnown)} ` +
                        "of the known part)") +
                    (measure.meanDrop === null
                      ? ""
                      : `; mean drop ${formatNumber(
                          measure.meanDrop, 2)}`) +
                    (measure.complete
                      ? "; complete."
                      : "; some lengths unstated."),
              })),
            {
              name: "Drop bar lengths",
              text: report.length.barLengthUses.length === 0
                ? "No drop states its bars yet."
                : report.length.barLengthUses.map((row) =>
                    `${row.bars} bars ×${row.count}`).join(", ") +
                  `; ${report.length.fourBarCount} at four bars, ` +
                  `${report.length.eightBarCount} at eight, ` +
                  `${report.length.sixteenBarCount} at sixteen.`,
            },
            ...report.length.dropSeconds.map((row) => ({
              name: `Drop ${row.dropOrdinal + 1} seconds`,
              text: `${formatNumber(row.seconds, 2)} seconds ` +
                `(${row.source.replace(/-/g, " ")}).`,
            })),
          ]}
        />
      )}
      {show("wording") && (
        <Wave19Rows
          title="Drop wording and its echoes"
          explanation="Echoing words, drop-only words, repeated phrases."
          emptyText="State drop wording to read its echoes here."
          rows={[
            {
              name: "Wording stated",
              text: `${report.wording.dropsWithWording} drops ` +
                `state wording, ` +
                `${report.wording.dropsWithoutStatedWording} do ` +
                `not; ${report.wording.totalDropWords} words, ` +
                `${report.wording.distinctDropWords} distinct. ` +
                "No stated wording is never read as instrumental.",
            },
            {
              name: "Echoes elsewhere",
              text: report.wording.echoedWordCount === null
                ? "The rest of the song states no wording, so " +
                  "echoes are unstated here."
                : `${report.wording.echoedWordCount} distinct ` +
                  `words echo elsewhere, ` +
                  `${report.wording.dropOnlyWordCount ?? 0} stand ` +
                  "only in drops.",
            },
            ...(report.wording.echoedWords.length > 0 ? [{
              name: "Echoing words",
              text: report.wording.echoedWords.join(", ") + ".",
            }] : []),
            ...(report.wording.dropOnlyWords.length > 0 ? [{
              name: "Words only in drops",
              text: report.wording.dropOnlyWords.join(", ") + ".",
            }] : []),
            ...report.wording.perDrop.map((row) => ({
              name: `${row.label} wording`,
              text: `${row.words} words on ${row.lines} lines, ` +
                `${row.distinctWords} distinct` +
                (row.openingLine
                  ? `; opens “${snippetOf(row.openingLine, 60)}”`
                  : "") +
                (row.closingLine
                  ? `; closes “${snippetOf(row.closingLine, 60)}”`
                  : "") + ".",
            })),
            ...report.wording.repeatedPhrases.map((row) => ({
              name: `Repeated phrase: “${row.phrase}”`,
              text: `${row.count} standings of ${row.words} words.`,
            })),
            ...(report.wording.title.title === null ? [] : [{
              name: "Title beside drop wording",
              text: report.wording.title.titlePhraseInDrop === null
                ? "No drop wording stated to read the title against."
                : report.wording.title.titlePhraseInDrop
                  ? `The title phrase stands in ` +
                    `${report.wording.title.dropsWithTitlePhrase} drops.`
                  : "The title phrase does not stand in a drop.",
            }]),
          ]}
        />
      )}
      {show("harmony") && (
        <Wave19Rows
          title="Key and chords, as stated"
          explanation="Spellings kept as written; relations named plainly."
          emptyText="State a key or chords to read harmony here."
          rows={[
            {
              name: "Harmony stated",
              text: `${report.harmony.dropsStatingKey} drops state ` +
                `a key, ${report.harmony.dropsStatingChords} state ` +
                `chords; distinct drop keys: ` +
                `${report.harmony.distinctDropKeys.join(", ")
                  || "none stated"}; ` +
                `${report.harmony.distinctDropChords} distinct ` +
                "drop chords.",
            },
            ...report.harmony.perDropKey.map((row) => ({
              name: `Drop ${row.dropOrdinal + 1} key`,
              text: row.stated === null
                ? "No key stated for this drop."
                : `stated ${row.stated}; beside the first drop: ` +
                  `${row.relationToFirstDrop.replace(/-/g, " ")}; ` +
                  `beside the previous build: ` +
                  `${row.relationToPreviousBuild
                    .replace(/-/g, " ")}.`,
            })),
            ...report.harmony.chordUses.map((row) => ({
              name: `Chord: ${row.symbol}`,
              text: `in ${row.dropCount} drops, ` +
                `${row.statements} statements.`,
            })),
            ...report.harmony.perDropChords.map((row) => ({
              name: `Drop ${row.dropOrdinal + 1} chords`,
              text: row.chords.length === 0
                ? "No chords stated for this drop."
                : `${row.chords.join(" ")}; sequence beside the ` +
                  `first drop: ${row.sequenceRelationToFirstDrop
                    .replace(/-/g, " ")}` +
                  (row.sharedChordCount === null
                    ? ""
                    : `; ${row.sharedChordCount} shared, ` +
                      `${row.dropOnlyChordCount ?? 0} drop-only`) +
                  ".",
            })),
          ]}
        />
      )}
      {show("contrast") && (
        <Wave19Rows
          title="Contrast, channel by channel"
          explanation="Stated values beside builds, choruses, and the rest."
          emptyText="State intensity, layers, or names to read contrast."
          rows={[
            numericRow("Intensity", report.contrast.intensity),
            numericRow("Tempo", report.contrast.bpm),
            numericRow("Layers", report.contrast.layers),
            {
              name: "Voice",
              text: report.contrast.voice.statedDrops === 0
                ? "No drop states a voice yet."
                : `${report.contrast.voice.statedDrops} drops ` +
                  `state one: ${report.contrast.voice
                    .distinctDropValues.join(", ")}; ` +
                  `${report.contrast.voice.dropsWithDropOnlyValue} ` +
                  "carry a voice only drops carry.",
            },
            {
              name: "Role",
              text: report.contrast.role.statedDrops === 0
                ? "No drop states a role yet."
                : `${report.contrast.role.statedDrops} drops ` +
                  `state one: ${report.contrast.role
                    .distinctDropValues.join(", ")}.`,
            },
            {
              name: "Instruments",
              text: report.contrast.instruments.statedDrops === 0
                ? "No drop states instruments yet; that says " +
                  "nothing about what plays."
                : `${report.contrast.instruments.statedDrops} drops ` +
                  `state them, ` +
                  `${report.contrast.instruments.distinctDropNames} ` +
                  `distinct names: ${report.contrast.instruments
                    .nameUses.map((row) =>
                      `${row.name} ×${row.count}`).join(", ")}.`,
            },
            {
              name: "Cues",
              text: report.contrast.cues.statedDrops === 0
                ? "No drop states cues yet."
                : `${report.contrast.cues.statedDrops} drops ` +
                  `state them: ${report.contrast.cues.nameUses
                    .map((row) => `${row.name} ×${row.count}`)
                    .join(", ")}. A cue name never makes a ` +
                  "section a drop.",
            },
          ]}
        />
      )}
      {show("returns") && (
        <Wave19Rows
          title="Each return beside the first and the previous"
          explanation="Wording, length, key, voice, and names compared."
          emptyText="Two labeled drops make a return to read here."
          rows={[
            {
              name: "Returns counted",
              text: `${report.returns.exactReturns} exact, ` +
                `${report.returns.variedReturns} varied, ` +
                `${report.returns.unstatedWordingReturns} with ` +
                `wording unstated on a side; ` +
                `${report.returns.sameBarsAsFirstCount} keep the ` +
                `first drop's bars, ` +
                `${report.returns.longerThanFirstCount} longer, ` +
                `${report.returns.shorterThanFirstCount} shorter; ` +
                `${report.returns.keyChangeReturns} change key, ` +
                `${report.returns.voiceChangeReturns} change voice.`,
            },
            ...report.returns.returns.map((row) => ({
              name: `${row.label} as a return`,
              text: row.vsFirst === null
                ? "The first drop; later returns read beside it."
                : `wording ${row.vsFirst.wordingRelation
                    .replace(/-/g, " ")} beside the first` +
                  (row.vsFirst.sharedDistinctWords === null
                    ? ""
                    : `; ${row.vsFirst.sharedDistinctWords} ` +
                      "distinct words shared") +
                  (row.vsFirst.addedDistinctWords.length > 0
                    ? `; new words: ${row.vsFirst
                        .addedDistinctWords.join(", ")}` : "") +
                  (row.vsFirst.droppedDistinctWords.length > 0
                    ? `; words no longer present: ${row.vsFirst
                        .droppedDistinctWords.join(", ")}` : "") +
                  (row.vsPrevious === null
                    ? ""
                    : `; beside the previous drop, wording ` +
                      `${row.vsPrevious.wordingRelation
                        .replace(/-/g, " ")}`) + ".",
            })),
          ]}
        />
      )}
      {show("neighbors") && (
        <Wave19Rows
          title="Neighbours, echoes, and shapes"
          explanation="What stands either side; every exact shape listed."
          emptyText="Label a drop to read its neighbours here."
          rows={[
            {
              name: "Arrivals and exits",
              text: `${report.neighbors.dropsAfterBuild} drops ` +
                `after a build, ` +
                `${report.neighbors.dropsAfterBreakdown} after a ` +
                `breakdown, ${report.neighbors.dropsAfterChorus} ` +
                `after a chorus; ` +
                `${report.neighbors.dropsBeforeVerse} before a ` +
                `verse, ${report.neighbors.dropsBeforeBreakdown} ` +
                `before a breakdown, ` +
                `${report.neighbors.dropsBeforeOutro} before an ` +
                `outro; ${report.neighbors.buildsFollowedByDrop} ` +
                "builds are followed by a drop.",
            },
            ...report.neighbors.previousKindUses.map((row) => ({
              name: `Before a drop: ${row.kind}`,
              text: `${row.count} counted.`,
            })),
            ...report.neighbors.nextKindUses.map((row) => ({
              name: `After a drop: ${row.kind}`,
              text: `${row.count} counted.`,
            })),
            ...report.materialEchoes.map((row) => ({
              name: `Drop ${row.dropOrdinal + 1} material echoes`,
              text: `${row.exactWordingEchoCount} exact wording ` +
                `echoes, ${row.chordSequenceEchoCount} chord ` +
                "sequence echoes elsewhere in the sequence.",
            })),
            ...report.shapes.map((row) => ({
              name: `Shape: ${row.name}`,
              text: row.definition,
            })),
          ]}
        />
      )}
      {report.assumptions.map((line, index) => (
        <p key={index} className="vp-tools-note">{line}</p>
      ))}
      <button
        type="button"
        className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [
            report.label,
            ...report.placement.drops.map((row) =>
              `${row.label} at section ${row.sectionIndex + 1}` +
              (row.previous
                ? ` after ${row.previous.label}` : "") +
              (row.next ? `, before ${row.next.label}` : "") + "."),
            ...report.unread.map((row) =>
              `Unread piece ${row.index + 1}: ${row.given} ` +
              `(${row.reason}).`),
            ...report.assumptions,
          ].join("\n"),
          "Copied the drop reading.",
          setStatus,
        )}
      >
        Copy drop reading
      </button>
    </section>
  );
}

function BuildSection(props: { documentText: string }): JSX.Element {
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [status, setStatus] = useState("");
  const report = useMemo(
    () => describeBuild(
      useDocument ? parseBuildDocument(props.documentText) : typed,
      { bpm: wave18Num(bpm), beatsPerBar: wave18Num(beatsPerBar) }),
    [useDocument, props.documentText, typed, bpm, beatsPerBar]);
  const bars = report.length.measures.bars;
  return (
    <section className="vp-tools-stack vp-tools-wave32-section" aria-label="Build depth">
      <SectionHeading title="Builds: the labeled rises and what they stand before"
        explanation="Placement, spacing, wording, harmony, and each return." />
      <p className="vp-tools-note">
        Only a section you labeled build (build, build-up, buildup, or
        riser) is read as one; a pre-chorus, lift, drop, or chorus standing
        where a build might sit keeps its own kind and is counted beside
        it, never folded in. Lengths, key, tempo, and intensity count only
        where stated, and a build with no stated wording is never called
        instrumental.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument, onToggle: () => setUseDocument((v) => !v),
      })}
      {!useDocument && (
        <Wave19TextArea id="vp-tools-build-typed"
          label="Section sequence, separated by semicolons" value={typed}
          placeholder="Verse 1 (8 bars); Build (4 bars); Drop (8 bars)"
          onChange={setTyped} />
      )}
      <Wave17TextField id="vp-tools-build-bpm" label="Tempo in BPM (optional)"
        value={bpm} placeholder="Only for seconds from stated bars or beats"
        type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-build-beats" label="Beats per bar (optional)"
        value={beatsPerBar} placeholder="Stated in the reading when used"
        type="number" onChange={setBeatsPerBar} />
      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Builds" value={String(report.buildCount)}
          explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedBuildCount)}
          explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Build bars"
          value={bars.knownBuildTotal === 0 ? "not stated" : formatNumber(bars.knownBuildTotal)}
          explanation={bars.complete ? "Every section states its bars."
            : `${bars.statedBuilds} builds state bars; the rest stay unstated.`} />
      </div>
      <Wave32Rows label="Build sections" empty="No section labeled build yet."
        rows={report.builds.map((item) => ({
          name: item.label,
          text: `Section ${item.index + 1}` +
            (item.bars === null ? "; bars not stated" : `; ${item.bars} stated bars`) +
            (item.key ? `; key as written ${item.key}` : "; key not stated") +
            (item.text.trim() === "" ? "; no wording stated." : "; wording stated."),
        }))} />
      <Wave32Rows label="Named shapes matched exactly" empty="No named shape matched."
        rows={report.shapes.map((shape) => ({ name: shape.name, text: shape.definition }))} />
      <Wave32Rows label="Assumptions" empty="None stated."
        rows={report.assumptions.map((text) => ({ name: "Assumption", text }))} />
      {report.unread.length > 0 && (
        <p className="vp-tools-note">
          {report.unread.length} typed item(s) could not be read and were
          set aside, not guessed at.
        </p>
      )}
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.builds.map((b) => `${b.label}: section ${b.index + 1}`),
            ...report.assumptions].join("\n"),
          "Copied the build reading.", setStatus)}>
        Copy build reading
      </button>
    </section>
  );
}

function BreakdownSection(props: { documentText: string }): JSX.Element {
  const [useDocument, setUseDocument] = useState(true);
  const [typed, setTyped] = useState("");
  const [bpm, setBpm] = useState("");
  const [beatsPerBar, setBeatsPerBar] = useState("");
  const [status, setStatus] = useState("");
  const report = useMemo(
    () => describeBreakdown(
      useDocument ? parseBreakdownDocument(props.documentText) : typed,
      { bpm: wave18Num(bpm), beatsPerBar: wave18Num(beatsPerBar) }),
    [useDocument, props.documentText, typed, bpm, beatsPerBar]);
  const bars = report.length.measures.bars;
  return (
    <section className="vp-tools-stack vp-tools-wave33-section" aria-label="Breakdown depth">
      <SectionHeading title="Breakdowns: the labeled falls and what they stand between"
        explanation="Placement, spacing, wording, harmony, and each return." />
      <p className="vp-tools-note">
        Only a section you labeled breakdown is read as one; a drop,
        build, chorus, or unlabeled passage standing where a breakdown
        might sit keeps its own kind and is counted beside it, never
        folded in. Lengths, key, tempo, and intensity count only where
        stated, and what is unstated stays unstated.
      </p>
      {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
      {wave18Toggle({
        label: "Read sections from this piece",
        text: "Off reads the section sequence you type below instead.",
        pressed: useDocument, onToggle: () => setUseDocument((v) => !v),
      })}
      {!useDocument && (
        <Wave19TextArea id="vp-tools-breakdown-typed"
          label="Section sequence, separated by semicolons" value={typed}
          placeholder="Verse 1 (8 bars); Breakdown (4 bars); Chorus (8 bars)"
          onChange={setTyped} />
      )}
      <Wave17TextField id="vp-tools-breakdown-bpm" label="Tempo in BPM (optional)"
        value={bpm} placeholder="Only for seconds from stated bars or beats"
        type="number" onChange={setBpm} />
      <Wave17TextField id="vp-tools-breakdown-beats" label="Beats per bar (optional)"
        value={beatsPerBar} placeholder="Stated in the reading when used"
        type="number" onChange={setBeatsPerBar} />
      <p className="vp-tools-note">{report.label}</p>
      <div className="vp-tools-stats">
        <StatCard name="Breakdowns" value={String(report.breakdownCount)}
          explanation={`${report.sectionCount} sections in the sequence.`} />
        <StatCard name="As played" value={String(report.expandedBreakdownCount)}
          explanation={`${report.expandedSectionCount} sections with repeats expanded.`} />
        <StatCard name="Breakdown bars"
          value={bars.knownBreakdownTotal === 0 ? "not stated" : formatNumber(bars.knownBreakdownTotal)}
          explanation={bars.complete ? "Every section states its bars."
            : `${bars.statedBreakdowns} breakdowns state bars; the rest stay unstated.`} />
      </div>
      <Wave32Rows label="Breakdown sections" empty="No section labeled breakdown yet."
        rows={report.breakdowns.map((item) => ({
          name: item.label,
          text: `Section ${item.index + 1}` +
            (item.bars === null ? "; bars not stated" : `; ${item.bars} stated bars`) +
            (item.key ? `; key as written ${item.key}` : "; key not stated") +
            (item.text.trim() === "" ? "; no wording stated." : "; wording stated."),
        }))} />
      <Wave32Rows label="Named shapes matched exactly" empty="No named shape matched."
        rows={report.shapes.map((shape) => ({ name: shape.name, text: shape.definition }))} />
      <Wave32Rows label="Assumptions" empty="None stated."
        rows={report.assumptions.map((text) => ({ name: "Assumption", text }))} />
      {report.unread.length > 0 && (
        <p className="vp-tools-note">
          {report.unread.length} typed item(s) could not be read and were
          set aside, not guessed at.
        </p>
      )}
      <button type="button" className="vp-tools-button vp-tools-button--wide"
        onClick={() => wave15Copy(
          [report.label, ...report.breakdowns.map((b) => `${b.label}: section ${b.index + 1}`),
            ...report.assumptions].join("\n"),
          "Copied the breakdown reading.", setStatus)}>
        Copy breakdown reading
      </button>
    </section>
  );
}

/** Binder panel: the flow tab, mounted only when visited. */
const FlowPanel = memo(function FlowPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--sound">
      <FlowCadence documentText={props.documentText} />
      <RhythmSection />
      <StructureSection documentText={props.documentText} />
      <HookSection documentText={props.documentText} />
      <EnergySection documentText={props.documentText} />
      <CadenceSection documentText={props.documentText} />
      <FlowPhrasingSection documentText={props.documentText} />
      <RefrainSection documentText={props.documentText} />
      <DeliverySection documentText={props.documentText} />
      <GrooveSection documentText={props.documentText} />
      <TempoSection documentText={props.documentText} />
      <BridgeSection documentText={props.documentText} />
      <IntroSection documentText={props.documentText} />
      <OutroSection documentText={props.documentText} />
      <ChorusSection documentText={props.documentText} />
      <VerseSection documentText={props.documentText} />
      <PreChorusSection documentText={props.documentText} />
      <PostChorusSection documentText={props.documentText} />
      <DropSection documentText={props.documentText} />
      <BuildSection documentText={props.documentText} />
      <BreakdownSection documentText={props.documentText} />
    </div>
  );
});
export default FlowPanel;
