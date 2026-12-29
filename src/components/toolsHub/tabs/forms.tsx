/* ToolsHub binder tab: forms (family: story). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { analyzePoemForm, listPoemForms } from "../../../journal/poemForms";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { SectionHeading } from "../shared";

/* ------------------------------------------------------------------ */
/* Poem forms                                                          */
/* ------------------------------------------------------------------ */

const FORM_LINE_CAP = 60;

function PoemForms(props: { documentText: string }): JSX.Element {
  const forms = useMemo(listPoemForms, []);
  const [formId, setFormId] = useState(forms[0]?.id ?? "");
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());

  const analysis = useMemo(
    () => (formId ? analyzePoemForm(props.documentText, formId, { dismissedIds: dismissed }) : null),
    [props.documentText, formId, dismissed],
  );

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Pick a form to compare against"
        explanation="A form is a traditional shape. Comparing describes the difference; it never says your poem is wrong."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-form-select">Poem form</label>
        <select
          id="vp-tools-form-select"
          className="vp-tools-input"
          value={formId}
          onChange={(event) => { setFormId(event.target.value); setDismissed(new Set()); }}
        >
          {forms.map((form) => (
            <option key={form.id} value={form.id}>{form.name}</option>
          ))}
        </select>
      </div>

      {analysis === null ? (
        <p className="vp-tools-note">That form is not available in this build.</p>
      ) : (
        <>
          <div className="vp-tools-card">
            <h4 className="vp-tools-card__title">{analysis.form.name}</h4>
            <p className="vp-tools-card__text">{analysis.form.summary}</p>
            <p className="vp-tools-card__text">
              From: {analysis.form.tradition} ({analysis.form.era}).
            </p>
            <p className="vp-tools-card__text">
              What this guide looks at: {analysis.form.checks.join("; ")}.
            </p>
          </div>

          <SectionHeading
            title="How your lines sit next to it"
            explanation={analysis.summary}
          />
          {analysis.lines.length === 0 ? (
            <p className="vp-tools-note">
              Your piece has no lines yet, so there is nothing to compare.
              The guide above still shows the shape to write toward.
            </p>
          ) : (
            <>
              {analysis.observations.length === 0 ? (
                <p className="vp-tools-note">
                  Nothing to note: your lines sit inside this guide as far as
                  it checks. Syllable counts are estimates from spelling.
                </p>
              ) : (
                <ul className="vp-tools-list">
                  {analysis.observations.map((note) => (
                    <li key={note.id} className="vp-tools-row">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">{note.message}</span>
                        <span className="vp-tools-row__text">
                          Guide: {note.expected} · Yours: {note.actual}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="vp-tools-button"
                        aria-label={`Hide this note: ${note.message}`}
                        onClick={() => setDismissed((prev) => new Set(prev).add(note.id))}
                      >
                        Hide note
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {dismissed.size > 0 && (
                <button
                  type="button"
                  className="vp-tools-button vp-tools-button--wide"
                  onClick={() => setDismissed(new Set())}
                >
                  Show hidden notes again ({dismissed.size} hidden)
                </button>
              )}

              <SectionHeading
                title="Your lines, counted"
                explanation="Syllables are estimated from spelling. Letters show your rhyme families; the guide letter is what the form usually does."
              />
              <ol className="vp-tools-list">
                {analysis.lines.slice(0, FORM_LINE_CAP).map((line) => (
                  <li key={line.index} className="vp-tools-row">
                    <span className="vp-tools-letter" aria-hidden={true}>{line.schemeLetter}</span>
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name vp-tools-line-text">{line.text}</span>
                      <span className="vp-tools-row__text">
                        Line {line.index + 1} · about {line.syllables}{" "}
                        {line.syllables === 1 ? "syllable" : "syllables"}
                        {line.expectedSyllables !== null
                          ? ` · guide expects ${typeof line.expectedSyllables === "number" ? line.expectedSyllables : `${line.expectedSyllables.min}–${line.expectedSyllables.max}`}`
                          : ""}
                        {line.expectedSchemeLetter
                          ? ` · guide rhyme letter ${line.expectedSchemeLetter}, yours ${line.schemeLetter}`
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
              {analysis.lines.length > FORM_LINE_CAP && (
                <p className="vp-tools-note">
                  Showing the first {FORM_LINE_CAP} of {analysis.lines.length} lines.
                </p>
              )}
            </>
          )}

          <SectionHeading
            title="Why this guide says that"
            explanation="Where the form comes from, what it assumes, and where it may not fit your writing."
          />
          <div className="vp-tools-card">
            <p className="vp-tools-card__text"><strong>Tradition:</strong> {analysis.form.why.tradition}</p>
            <p className="vp-tools-card__text"><strong>It assumes:</strong> {analysis.form.why.assumptions}</p>
            <p className="vp-tools-card__text"><strong>Where it may not apply:</strong> {analysis.form.why.whereItMayNotApply}</p>
            {analysis.form.variations.length > 0 && (
              <p className="vp-tools-card__text">
                <strong>Common variations:</strong> {analysis.form.variations.join(" ")}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Binder panel: the forms tab, mounted only when visited. */
const FormsPanel = memo(function FormsPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <PoemForms documentText={props.documentText} />
    </div>
  );
});
export default FormsPanel;
