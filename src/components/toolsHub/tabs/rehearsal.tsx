/* ToolsHub binder tab: rehearsal (family: sound). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { chunkForRehearsal, createRehearsalSession, currentPrompt, estimateSessionMinutes, nextHidingLevel, rehearsalProgress, rehearsalReducer } from "../../../creative/rehearsal";
import type { CueStyle, HidingLevel, RecallOutcome, RehearsalChunk, RehearsalMode } from "../../../creative/rehearsal";
import { useMemo, useReducer, useState } from "react";
import type { JSX } from "react";
import { SectionHeading } from "../shared";
import { workspaceFor } from "../docType";

/* ------------------------------------------------------------------ */
/* Rehearsal (cue -> recall -> reveal)                                 */
/* ------------------------------------------------------------------ */

/**
 * Rehearsal (src/creative/rehearsal.ts) over this document's own
 * lines: the text is split into recall-sized parts, each part runs
 * cue -> recall -> reveal in that order, and the writer marks how
 * recall went in plain words. There is no score and nothing is
 * saved; marking a part only adjusts how much help the next part
 * shows (recalled hides a little more, not yet shows more).
 */

const REHEARSAL_MODES: readonly { id: RehearsalMode; name: string; explanation: string }[] = [
  {
    id: "lyrics",
    name: "Lines — songs and poems",
    explanation: "Parts are groups of lines. Bracket headers like [Chorus] become labels, not lines to memorize.",
  },
  {
    id: "monologue",
    name: "Spoken piece — sentences",
    explanation: "Parts are groups of sentences, for speeches, scenes, and prose read aloud.",
  },
];

const CUE_STYLES: readonly { id: CueStyle; name: string; explanation: string }[] = [
  {
    id: "previous-line",
    name: "End of the part before",
    explanation: "The cue is the last words of the previous part, the way one line hands off to the next.",
  },
  {
    id: "first-words",
    name: "First words of this part",
    explanation: "The cue is the opening words of the part you are recalling.",
  },
  {
    id: "label",
    name: "Section label",
    explanation: "The cue is the section or speaker label, like Verse 1. Parts without a label use their first words.",
  },
  {
    id: "none",
    name: "No cue",
    explanation: "Nothing prompts you. The hardest setting, closest to performing cold.",
  },
];

const HIDING_LEVELS: readonly { id: HidingLevel; name: string; explanation: string }[] = [
  { id: "full", name: "Show all the words", explanation: "Read the part while you recall. Best for a first pass." },
  { id: "first-words", name: "First word of each line", explanation: "Only the opening word of each line stays visible." },
  { id: "first-letters", name: "First letters only", explanation: "Each word shows its first letter and hides the rest." },
  { id: "cue-only", name: "Hide all the words", explanation: "Only the cue prompts you; the part itself is fully hidden." },
];

const RECALL_OUTCOMES: readonly { id: RecallOutcome; name: string; explanation: string }[] = [
  { id: "recalled", name: "I recalled it", explanation: "The next part hides a little more." },
  { id: "partial", name: "Partly there", explanation: "The help level stays where it is." },
  { id: "not-yet", name: "Not yet", explanation: "The next part shows more help. No penalty, just more scaffold." },
];

const REHEARSAL_PART_CAP = 100;

function RehearsalRun(props: { chunks: readonly RehearsalChunk[] }): JSX.Element {
  const { chunks } = props;
  const [state, dispatch] = useReducer(
    rehearsalReducer,
    undefined,
    () => createRehearsalSession(chunks),
  );
  const [adjusted, setAdjusted] = useState<ReadonlySet<string>>(new Set());

  const prompt = currentPrompt(state, chunks);
  const progress = rehearsalProgress(state);
  const complete = state.phase === "complete";
  const marked = prompt ? state.outcomes[prompt.chunk.id] : undefined;
  const outcomeCounts = {
    recalled: Object.values(state.outcomes).filter((value) => value === "recalled").length,
    partial: Object.values(state.outcomes).filter((value) => value === "partial").length,
    notYet: Object.values(state.outcomes).filter((value) => value === "not-yet").length,
  };
  const unmarked = chunks.length - Object.keys(state.outcomes).length;

  const mark = (outcome: RecallOutcome) => {
    if (!prompt) return;
    const firstMark = !adjusted.has(prompt.chunk.id);
    dispatch({ type: "mark", outcome });
    if (firstMark) {
      // Adjust help for the next part once, from the level in use
      // when this part was recalled. Changing the mark afterward
      // updates the record without compounding the adjustment.
      dispatch({
        type: "setHidingLevel",
        level: nextHidingLevel(state.hidingLevel, outcome),
      });
      setAdjusted((prev) => new Set(prev).add(prompt.chunk.id));
    }
  };

  const phaseInstruction = complete
    ? "Run complete. Nothing was scored or saved."
    : state.phase === "cue"
      ? "Step 1 of 3, cue: read the cue and picture what comes next."
      : state.phase === "recall"
        ? "Step 2 of 3, recall: say or sing the part out loud from memory."
        : "Step 3 of 3, reveal: compare with your original lines, then mark how it went.";

  return (
    <div className="vp-tools-stack">
      {!complete && (
        <div className="vp-tools-field">
          <span className="vp-tools-label" id="vp-tools-hiding-label">
            How much help to show while recalling
          </span>
          <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-hiding-label">
            {HIDING_LEVELS.map((option) => (
              <button
                key={option.id}
                type="button"
                className="vp-tools-choice"
                aria-pressed={state.hidingLevel === option.id}
                onClick={() => dispatch({ type: "setHidingLevel", level: option.id })}
              >
                <span className="vp-tools-choice__name">{option.name}</span>
                <span className="vp-tools-choice__text">{option.explanation}</span>
              </button>
            ))}
          </div>
          <p className="vp-tools-note">
            Marking a part adjusts this for the next part: recalled hides
            a little more, not yet shows more help. You can change it
            here at any time.
          </p>
        </div>
      )}

      <div className="vp-tools-card vp-tools-rehearsal">
        <div className="vp-tools-card__head">
          <div className="vp-tools-row__main">
            <span className="vp-tools-row__name">
              {complete
                ? `Finished all ${progress.total} ${progress.total === 1 ? "part" : "parts"}`
                : `Part ${progress.position} of ${progress.total}`}
            </span>
            <span className="vp-tools-row__text" role="status">{phaseInstruction}</span>
          </div>
        </div>
        <div
          className="vp-tools-progress"
          role="progressbar"
          aria-label="Rehearsal progress"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={complete ? progress.total : progress.position}
          aria-valuetext={complete
            ? `Finished all ${progress.total} parts`
            : `Part ${progress.position} of ${progress.total}`}
        >
          <div
            className="vp-tools-progress__fill"
            style={{
              width: `${progress.total === 0
                ? 0
                : ((complete ? progress.total : progress.position) / progress.total) * 100}%`,
            }}
          />
        </div>

        <ol className="vp-tools-phase-steps" aria-label="Rehearsal steps">
          {([
            ["cue", "1. Cue"],
            ["recall", "2. Recall"],
            ["revealed", "3. Reveal"],
          ] as const).map(([phase, label]) => (
            <li
              key={phase}
              className="vp-tools-phase-step"
              aria-current={state.phase === phase ? "step" : undefined}
              data-current={state.phase === phase ? "true" : undefined}
            >
              {label}{state.phase === phase ? " — you are here" : ""}
            </li>
          ))}
        </ol>

        {complete || !prompt ? (
          <>
            <p className="vp-tools-card__text">
              This run: {outcomeCounts.recalled} recalled,{" "}
              {outcomeCounts.partial} partly there, {outcomeCounts.notYet}{" "}
              not yet
              {unmarked > 0 ? `, ${unmarked} not marked` : ""}. That is a
              record of this run only — there is no score, and nothing
              is saved when you close the sheet.
            </p>
            <div className="vp-tools-actions">
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => { dispatch({ type: "restart" }); setAdjusted(new Set()); }}
              >
                Run it again from part 1
              </button>
            </div>
          </>
        ) : (
          <>
            {(prompt.chunk.label || prompt.chunk.context) && (
              <p className="vp-tools-card__text">
                {prompt.chunk.label ? `Section: ${prompt.chunk.label}. ` : ""}
                {prompt.chunk.context ? `Context (not memorized): ${prompt.chunk.context}` : ""}
              </p>
            )}

            <div className="vp-tools-cue">
              <span className="vp-tools-label">Your cue</span>
              <p className="vp-tools-cue__text">
                {prompt.cue.trim() !== ""
                  ? prompt.cue
                  : "No cue for this part — start from memory."}
              </p>
            </div>

            {state.phase === "cue" && (
              <>
                <p className="vp-tools-card__text">
                  The part itself is hidden. When the next lines are in
                  your head, start recalling.
                </p>
                <div className="vp-tools-actions">
                  <button
                    type="button"
                    className="vp-tools-button vp-tools-button--primary"
                    onClick={() => dispatch({ type: "beginRecall" })}
                  >
                    Start recalling this part
                  </button>
                </div>
              </>
            )}

            {state.phase === "recall" && (
              <>
                <div className="vp-tools-rehearsal-lines" aria-label="Part to recall, with help shown">
                  {prompt.displayText.split("\n").map((line, i) => (
                    <p key={i} className="vp-tools-rehearsal-line">{line || " "}</p>
                  ))}
                </div>
                <p className="vp-tools-card__text">
                  Say or sing the whole part out loud. Reveal only after
                  you have tried — trying first is what makes it stick.
                </p>
                <div className="vp-tools-actions">
                  <button
                    type="button"
                    className="vp-tools-button vp-tools-button--primary"
                    onClick={() => dispatch({ type: "reveal" })}
                  >
                    Reveal the original lines
                  </button>
                </div>
              </>
            )}

            {state.phase === "revealed" && (
              <>
                <div className="vp-tools-rehearsal-lines" aria-label="Your original lines">
                  {(prompt.revealedText ?? prompt.displayText).split("\n").map((line, i) => (
                    <p key={i} className="vp-tools-rehearsal-line">{line || " "}</p>
                  ))}
                </div>
                <div className="vp-tools-field">
                  <span className="vp-tools-label" id="vp-tools-outcome-label">
                    How did recall go? (No score — this only sets the help level.)
                  </span>
                  <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-outcome-label">
                    {RECALL_OUTCOMES.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        className="vp-tools-choice"
                        aria-pressed={marked === option.id}
                        onClick={() => mark(option.id)}
                      >
                        <span className="vp-tools-choice__name">
                          {option.name}{marked === option.id ? " — marked" : ""}
                        </span>
                        <span className="vp-tools-choice__text">{option.explanation}</span>
                      </button>
                    ))}
                  </div>
                  {marked && (
                    <p className="vp-tools-note" role="status">
                      Marked. Changing the mark updates this run's record;
                      the help level for the next part was set by your
                      first mark and can be changed above.
                    </p>
                  )}
                </div>
                <div className="vp-tools-actions">
                  <button
                    type="button"
                    className="vp-tools-button vp-tools-button--primary"
                    onClick={() => dispatch({ type: "next" })}
                  >
                    {progress.position >= progress.total
                      ? "Finish this run"
                      : `Next part (${progress.position + 1} of ${progress.total})`}
                  </button>
                </div>
              </>
            )}

            <div className="vp-tools-actions">
              <button
                type="button"
                className="vp-tools-button"
                disabled={state.index === 0}
                onClick={() => dispatch({ type: "previous" })}
              >
                Previous part
              </button>
              <button
                type="button"
                className="vp-tools-button"
                onClick={() => { dispatch({ type: "restart" }); setAdjusted(new Set()); }}
              >
                Restart from part 1
              </button>
            </div>
            {state.index === 0 && (
              <p className="vp-tools-note">
                Previous part is unavailable on part 1 — there is no
                earlier part to go back to.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Rehearsal(props: { documentText: string; docType: string }): JSX.Element {
  const workspace = workspaceFor(props.docType);
  const [mode, setMode] = useState<RehearsalMode>(
    workspace === "song" || workspace === "poem" ? "lyrics" : "monologue",
  );
  const [cueStyle, setCueStyle] = useState<CueStyle>("previous-line");
  const [linesPerPart, setLinesPerPart] = useState(4);

  const chunks = useMemo(
    () => chunkForRehearsal(props.documentText, {
      mode,
      cueStyle,
      maxLinesPerChunk: linesPerPart,
    }),
    [props.documentText, mode, cueStyle, linesPerPart],
  );
  const practiced = chunks.slice(0, REHEARSAL_PART_CAP);
  // A new setup or edited text is a new run: remount the session so
  // position and marks never point at parts that no longer exist.
  const runKey = `${mode}|${cueStyle}|${linesPerPart}|${practiced.map((chunk) => chunk.id).join(",")}`;

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Memorize this piece, part by part"
        explanation={
          "Your lines are split into small parts. For each part you " +
          "read a cue, recall the part from memory, then reveal the " +
          "original to check. Nothing is scored and nothing is saved."
        }
      />

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-rehearsal-mode-label">
          What kind of piece is this?
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-rehearsal-mode-label">
          {REHEARSAL_MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={mode === option.id}
              onClick={() => setMode(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-cue-style-label">Cue for each part</span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-cue-style-label">
          {CUE_STYLES.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={cueStyle === option.id}
              onClick={() => setCueStyle(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-part-size-label">
          Size of each part
        </span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-part-size-label">
          {([
            [2, "Small — up to 2", "Easier to hold in memory; more parts to get through."],
            [4, "Medium — up to 4", "A verse-sized bite for most songs and speeches."],
            [6, "Large — up to 6", "Closer to performing; harder to recall in one go."],
          ] as const).map(([value, name, explanation]) => (
            <button
              key={value}
              type="button"
              className="vp-tools-choice"
              aria-pressed={linesPerPart === value}
              onClick={() => setLinesPerPart(value)}
            >
              <span className="vp-tools-choice__name">{name}{" "}
                {mode === "lyrics" ? "lines" : "sentences"}</span>
              <span className="vp-tools-choice__text">{explanation}</span>
            </button>
          ))}
        </div>
        <p className="vp-tools-note">
          Changing the setup above starts the run over from part 1,
          because the parts themselves change.
        </p>
      </div>

      {chunks.length === 0 ? (
        <div className="vp-tools-card">
          <h4 className="vp-tools-card__title">No lines to rehearse yet</h4>
          <p className="vp-tools-card__text">
            Write a few {mode === "lyrics" ? "lines" : "sentences"} in
            this piece first, then come back. Section headers on their
            own do not count — rehearsal needs words to recall.
          </p>
        </div>
      ) : (
        <>
          <p className="vp-tools-note" role="status">
            This piece splits into {chunks.length}{" "}
            {chunks.length === 1 ? "part" : "parts"}
            {chunks.length > practiced.length
              ? `; this run practices the first ${practiced.length}`
              : ""}
            . At a speaking pace, one run takes about{" "}
            {estimateSessionMinutes(practiced)}{" "}
            {estimateSessionMinutes(practiced) === 1 ? "minute" : "minutes"}.
          </p>
          <RehearsalRun key={runKey} chunks={practiced} />
        </>
      )}
    </div>
  );
}

/** Binder panel: the rehearsal tab, mounted only when visited. */
const RehearsalPanel = memo(function RehearsalPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--sound">
      <Rehearsal documentText={props.documentText} docType={props.docType} />
    </div>
  );
});
export default RehearsalPanel;
