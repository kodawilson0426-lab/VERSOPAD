/* ToolsHub binder tab: knowledge (family: knowledge). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { analyzeWithLenses, defaultRegistry, resolveBundle, toggleLens } from "../../../engine";
import type { Lens, LensSelection } from "../../../engine";
import { explainWhy } from "../../../engine/why";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { SectionHeading } from "../shared";
import { plainDocType, workspaceFor } from "../docType";

/* ------------------------------------------------------------------ */
/* Knowledge lenses                                                    */
/* ------------------------------------------------------------------ */

const CATEGORY_LABELS: Record<Lens["category"], { title: string; explanation: string }> = {
  theory: { title: "Music and language theory", explanation: "Ways of hearing harmony, rhythm, and language as systems." },
  form: { title: "Forms and shapes", explanation: "Traditional shapes for songs and poems, and what they notice." },
  genre: { title: "Genre traditions", explanation: "How particular genres build songs, hooks, and grooves." },
  era: { title: "Eras and schools", explanation: "Older schools of writing and what they valued." },
};

const LENS_FLAG_CAP = 30;

function KnowledgeLenses(props: { documentText: string; docType: string }): JSX.Element {
  const [selection, setSelection] = useState<LensSelection>([]);
  const [filter, setFilter] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [openWhy, setOpenWhy] = useState<ReadonlySet<string>>(new Set());
  const workspace = workspaceFor(props.docType);

  const allLenses = useMemo(() => defaultRegistry.list(), []);
  const bundles = useMemo(() => defaultRegistry.bundles(), []);

  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return allLenses.filter((lens) => {
      if (onlyMine && workspace && !lens.workspaces.includes(workspace)) return false;
      if (!needle) return true;
      return [lens.name, lens.tradition, lens.description, ...lens.genreTags]
        .join(" ").toLowerCase().includes(needle);
    });
  }, [allLenses, filter, onlyMine, workspace]);

  const descriptions = useMemo(() => {
    if (selection.length === 0) return [];
    const lines = props.documentText
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 200);
    return analyzeWithLenses({ lines }, selection);
  }, [props.documentText, selection]);

  const toggleWhy = (id: string) =>
    setOpenWhy((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Choose what to look through"
        explanation="A lens is one tradition's way of noticing. Nothing is on until you turn it on, and turning it off removes its notes."
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-lens-filter">Search lenses</label>
        <input
          id="vp-tools-lens-filter"
          className="vp-tools-input"
          type="search"
          value={filter}
          placeholder="Try “rap”, “harmony”, or “ballad”"
          autoComplete="off"
          onChange={(event) => setFilter(event.target.value)}
        />
      </div>
      {workspace && (
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={onlyMine}
          onClick={() => setOnlyMine((value) => !value)}
        >
          <span className="vp-tools-choice__name">
            Only lenses for a {plainDocType(props.docType)}: {onlyMine ? "on" : "off"}
          </span>
          <span className="vp-tools-choice__text">
            Any lens can be used on any piece. This only shortens the list.
          </span>
        </button>
      )}

      <SectionHeading
        title="Start from a genre"
        explanation="A genre set turns on a few lenses at once. You can change any of them afterward."
      />
      <div className="vp-tools-choices" role="group" aria-label="Genre lens sets">
        {bundles.map((bundle) => (
          <button
            key={bundle.id}
            type="button"
            className="vp-tools-choice"
            onClick={() => setSelection(resolveBundle(bundle.id))}
          >
            <span className="vp-tools-choice__name">{bundle.label}</span>
            <span className="vp-tools-choice__text">{bundle.description}</span>
          </button>
        ))}
      </div>
      {selection.length > 0 && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => setSelection([])}
        >
          Turn all lenses off ({selection.length} on now)
        </button>
      )}

      {(Object.keys(CATEGORY_LABELS) as Lens["category"][]).map((category) => {
        const lenses = visible.filter((lens) => lens.category === category);
        if (lenses.length === 0) return null;
        return (
          <div key={category} className="vp-tools-stack">
            <SectionHeading
              title={CATEGORY_LABELS[category].title}
              explanation={CATEGORY_LABELS[category].explanation}
            />
            <ul className="vp-tools-list">
              {lenses.map((lens) => {
                const on = selection.includes(lens.id);
                const whyOpen = openWhy.has(`lens:${lens.id}`);
                return (
                  <li key={lens.id} className="vp-tools-card">
                    <div className="vp-tools-card__head">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">{lens.name}</span>
                        <span className="vp-tools-row__text">
                          {lens.tradition} · {lens.era}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="vp-tools-button"
                        aria-pressed={on}
                        aria-label={`${on ? "Turn off" : "Turn on"} the ${lens.name} lens`}
                        onClick={() => setSelection((prev) => toggleLens(prev, lens.id))}
                      >
                        {on ? "On" : "Off"}
                      </button>
                    </div>
                    <p className="vp-tools-card__text">{lens.description}</p>
                    <button
                      type="button"
                      className="vp-tools-button"
                      aria-expanded={whyOpen}
                      onClick={() => toggleWhy(`lens:${lens.id}`)}
                    >
                      {whyOpen ? "Hide why" : "Why this lens?"}
                    </button>
                    {whyOpen && (
                      <div className="vp-tools-why">
                        <p className="vp-tools-card__text">
                          <strong>What it looks at:</strong>{" "}
                          {lens.rules.map((rule) => `${rule.label} — ${rule.note}`).join(" ")}
                        </p>
                        <p className="vp-tools-card__text">
                          <strong>It assumes:</strong> {lens.assumptions.join("; ")}.
                        </p>
                        <p className="vp-tools-card__text">
                          <strong>Where it does not apply:</strong> {lens.limits.join("; ")}.
                        </p>
                        <p className="vp-tools-card__text">
                          <strong>Source:</strong> {lens.provenance.source} [
                          {lens.provenance.licenseLane}, {lens.provenance.version}].
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {visible.length === 0 && (
        <p className="vp-tools-note">
          No lenses match that search. Clear the search to see them all again.
        </p>
      )}

      <SectionHeading
        title="What your lenses notice"
        explanation={
          selection.length === 0
            ? "Turn a lens on above and its notes about your lines will appear here."
            : "Notes describe what each tradition notices. They are not grades, and your text is never changed."
        }
      />
      {descriptions.map((description) => (
        <div key={description.lensId} className="vp-tools-card">
          <h4 className="vp-tools-card__title">{description.lensName}</h4>
          <p className="vp-tools-card__text">{description.summary}</p>
          {description.status === "unavailable" && description.unavailableReason && (
            <p className="vp-tools-card__text">{description.unavailableReason}</p>
          )}
          <ul className="vp-tools-list">
            {description.flags.slice(0, LENS_FLAG_CAP).map((flag) => {
              const whyOpen = openWhy.has(`flag:${flag.id}`);
              return (
                <li key={flag.id} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">{flag.message}</span>
                  {flag.subject && (
                    <span className="vp-tools-row__text">About: {flag.subject}</span>
                  )}
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-expanded={whyOpen}
                    onClick={() => toggleWhy(`flag:${flag.id}`)}
                  >
                    {whyOpen ? "Hide why" : "Why this note?"}
                  </button>
                  {whyOpen && (
                    <div className="vp-tools-why">
                      {explainWhy(flag.why).map((line) => (
                        <p key={line} className="vp-tools-card__text">{line}</p>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {description.flags.length > LENS_FLAG_CAP && (
            <p className="vp-tools-note">
              Showing the first {LENS_FLAG_CAP} of {description.flags.length} notes.
            </p>
          )}
          {description.notes.map((note) => (
            <p key={note} className="vp-tools-card__text">{note}</p>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Binder panel: the knowledge tab, mounted only when visited. */
const KnowledgePanel = memo(function KnowledgePanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--knowledge">
      <KnowledgeLenses documentText={props.documentText} docType={props.docType} />
    </div>
  );
});
export default KnowledgePanel;
