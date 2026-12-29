/* ToolsHub binder tab: genre (family: cards). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { defaultRegistry } from "../../../engine";
import { GENRE_PACK_FAMILIES, NEUTRAL_GENRE_PACK_ID, defaultGenrePackRegistry, mixGenrePacks } from "../../../engine/genrePacks";
import type { GenrePack, GenrePackFamily } from "../../../engine/genrePacks";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { SectionHeading, copyText } from "../shared";
import { plainDocType, workspaceFor } from "../docType";

/* ------------------------------------------------------------------ */
/* Genre packs                                                         */
/* ------------------------------------------------------------------ */

/**
 * Genre packs (src/engine/genrePacks.ts) as a readable, selectable
 * surface: search and filter the packs, select one or mix several,
 * read each pack's conventions and section shapes in plain words,
 * and copy the gathered conventions out. Selecting here is for
 * reading and copying inside this sheet — it does not change the
 * document, preselect anything behind the writer's back, or lock
 * any tool, and the sheet says so.
 */

const GENRE_FAMILY_LABELS: Record<GenrePackFamily, { name: string; explanation: string }> = {
  music: { name: "Music", explanation: "Song traditions, from rap to choral writing." },
  screen: { name: "Screen and stage", explanation: "Film, TV, and stage-play traditions." },
  poetry: { name: "Poetry", explanation: "Poem traditions and their shapes." },
  novel: { name: "Novel and prose", explanation: "Long-form story traditions." },
  journal: { name: "Journal", explanation: "Ways of keeping a journal or diary." },
  general: { name: "General writing", explanation: "Essays, letters, notes, and no-genre writing." },
};

const GENRE_PAGE_SIZE = 24;

function genrePackCopyText(packIds: readonly string[]): string {
  const mix = mixGenrePacks(packIds);
  const lines: string[] = [
    `Genre packs: ${mix.packs.map((pack) => pack.label).join(" + ")}`,
    "",
  ];
  for (const pack of mix.packs) {
    lines.push(pack.label, pack.description, "", "Conventions many writers in this tradition use:");
    for (const convention of pack.conventions) {
      lines.push(`- ${convention.label}: ${convention.description}`);
    }
    for (const structure of pack.structures) {
      lines.push("", `Section shape — ${structure.label}: ${structure.description}`);
      structure.sections.forEach((section, i) => {
        lines.push(
          `${i + 1}. ${section.label} — ${section.purpose}` +
          (section.repeatable ? " (often repeated)" : ""),
        );
      });
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

function GenrePackDetail(props: {
  pack: GenrePack;
  lensNames: ReadonlyMap<string, string>;
}): JSX.Element {
  const { pack, lensNames } = props;
  return (
    <div className="vp-tools-pack-detail">
      <p className="vp-tools-card__text">{pack.description}</p>
      <p className="vp-tools-card__text">
        <strong>Working unit:</strong> writers here often count in{" "}
        {pack.vocabulary.unit}s. <strong>Offered for:</strong>{" "}
        {pack.workspaces.map((workspace) => plainDocType(workspace)).join(", ")}.
      </p>

      <h5 className="vp-tools-pack-detail__title">
        Conventions — what many writers in this tradition do
      </h5>
      <p className="vp-tools-note">
        Starting points to keep, adapt, or set aside. None of them is a
        requirement for writing in this genre.
      </p>
      <ul className="vp-tools-list">
        {pack.conventions.map((convention) => (
          <li key={convention.id} className="vp-tools-row vp-tools-row--stack">
            <span className="vp-tools-row__name">{convention.label}</span>
            <span className="vp-tools-row__text">{convention.description}</span>
          </li>
        ))}
      </ul>

      <h5 className="vp-tools-pack-detail__title">
        Section shapes — optional starting outlines
      </h5>
      {pack.structures.map((structure) => (
        <div key={structure.id} className="vp-tools-why">
          <p className="vp-tools-card__text">
            <strong>{structure.label}.</strong> {structure.description}
          </p>
          <ol className="vp-tools-steps">
            {structure.sections.map((section) => (
              <li key={section.label}>
                <strong>{section.label}</strong> — {section.purpose}
                {section.repeatable ? " Writers often add more of these." : ""}
              </li>
            ))}
          </ol>
        </div>
      ))}

      <p className="vp-tools-card__text">
        <strong>Knowledge lenses this pack suggests:</strong>{" "}
        {pack.lensIds.length === 0
          ? "none — analysis starts only when you pick a lens yourself."
          : `${pack.lensIds.map((id) => lensNames.get(id) ?? id).join(", ")}. ` +
            "Find them under Knowledge lenses; any lens can be swapped in or out."}
      </p>
    </div>
  );
}

function GenrePacks(props: { docType: string }): JSX.Element {
  const workspace = workspaceFor(props.docType);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [readingId, setReadingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<GenrePackFamily | "all">("all");
  const [onlyMine, setOnlyMine] = useState(workspace !== null);
  const [visibleCount, setVisibleCount] = useState(GENRE_PAGE_SIZE);
  const [status, setStatus] = useState("");

  const allPacks = useMemo(() => defaultGenrePackRegistry.list(), []);
  const lensNames = useMemo(
    () => new Map(defaultRegistry.list().map((lens) => [lens.id, lens.name])),
    [],
  );

  const matching = useMemo(() => {
    return defaultGenrePackRegistry.search(query).filter((pack) => {
      if (family !== "all" && pack.family !== family) return false;
      if (onlyMine && workspace && !pack.workspaces.includes(workspace)) return false;
      return true;
    });
  }, [query, family, onlyMine, workspace]);
  const shown = matching.slice(0, visibleCount);

  const mix = useMemo(
    () => (selectedIds.length > 0 ? mixGenrePacks(selectedIds) : null),
    [selectedIds],
  );

  const togglePack = (pack: GenrePack) => {
    setStatus("");
    setSelectedIds((prev) => {
      if (prev.includes(pack.id)) return prev.filter((id) => id !== pack.id);
      // The neutral pack means "no genre", so it replaces any mix,
      // and picking a real genre replaces neutral.
      if (pack.id === NEUTRAL_GENRE_PACK_ID) return [pack.id];
      return [...prev.filter((id) => id !== NEUTRAL_GENRE_PACK_ID), pack.id];
    });
  };

  const resetList = () => setVisibleCount(GENRE_PAGE_SIZE);

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Pick a genre, or mix a few"
        explanation={
          `${allPacks.length} genre packs. A pack gathers the conventions ` +
          "and section shapes many writers in a tradition use. Select packs " +
          "to gather their conventions here and copy them out. Selecting " +
          "changes nothing in your document and locks no tool."
        }
      />

      {mix && (
        <div className="vp-tools-card vp-tools-selected">
          <h4 className="vp-tools-card__title">
            Selected: {mix.packs.map((pack) => pack.label).join(" + ")}
          </h4>
          <p className="vp-tools-card__text">
            {mix.conventions.length}{" "}
            {mix.conventions.length === 1 ? "convention" : "conventions"} and{" "}
            {mix.structures.length} section{" "}
            {mix.structures.length === 1 ? "shape" : "shapes"} gathered
            {mix.lensIds.length > 0
              ? `, suggesting the ${mix.lensIds.map((id) => lensNames.get(id) ?? id).join(", ")} ` +
                `${mix.lensIds.length === 1 ? "lens" : "lenses"} under Knowledge lenses`
              : ", suggesting no lenses"}
            .
          </p>
          <ul className="vp-tools-list">
            {mix.conventions.map((convention) => (
              <li
                key={`${convention.packId}:${convention.id}`}
                className="vp-tools-row vp-tools-row--stack"
              >
                <span className="vp-tools-row__name">
                  {convention.label}
                  {mix.packs.length > 1
                    ? ` — from ${mix.packs.find((pack) => pack.id === convention.packId)?.label ?? convention.packId}`
                    : ""}
                </span>
                <span className="vp-tools-row__text">{convention.description}</span>
              </li>
            ))}
          </ul>
          <div className="vp-tools-actions">
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => {
                void copyText(genrePackCopyText(selectedIds)).then((ok) =>
                  setStatus(ok
                    ? "Copied the selected conventions and section shapes. Paste them into your notes or piece."
                    : "Copy did not work on this device. The conventions are listed above to read or type from."));
              }}
            >
              Copy conventions and shapes
            </button>
            <button
              type="button"
              className="vp-tools-button"
              onClick={() => { setSelectedIds([]); setStatus(""); }}
            >
              Clear selection
            </button>
          </div>
        </div>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-genre-query">
          Search genre packs
        </label>
        <input
          id="vp-tools-genre-query"
          className="vp-tools-input"
          type="search"
          value={query}
          placeholder="Try “rap”, “horror”, “sonnet”, or “diary”"
          autoComplete="off"
          onChange={(event) => { setQuery(event.target.value); resetList(); }}
        />
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-genre-family-label">Kind of writing</span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-genre-family-label">
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={family === "all"}
            onClick={() => { setFamily("all"); resetList(); }}
          >
            <span className="vp-tools-choice__name">All kinds</span>
            <span className="vp-tools-choice__text">Every pack, whatever it was made for. Packs mix across kinds.</span>
          </button>
          {GENRE_PACK_FAMILIES.map((value) => (
            <button
              key={value}
              type="button"
              className="vp-tools-choice"
              aria-pressed={family === value}
              onClick={() => { setFamily(value); resetList(); }}
            >
              <span className="vp-tools-choice__name">{GENRE_FAMILY_LABELS[value].name}</span>
              <span className="vp-tools-choice__text">{GENRE_FAMILY_LABELS[value].explanation}</span>
            </button>
          ))}
        </div>
      </div>

      {workspace && (
        <button
          type="button"
          className="vp-tools-choice"
          aria-pressed={onlyMine}
          onClick={() => { setOnlyMine((value) => !value); resetList(); }}
        >
          <span className="vp-tools-choice__name">
            Only packs for a {plainDocType(props.docType)}: {onlyMine ? "on" : "off"}
          </span>
          <span className="vp-tools-choice__text">
            Any pack can be mixed into any piece — country plus rap,
            horror plus comedy. This only shortens the list.
          </span>
        </button>
      )}

      <SectionHeading
        title="Genre packs"
        explanation={
          matching.length === 0
            ? "No packs match. Try a shorter search, show all kinds, or turn off the “only packs for this piece” filter above."
            : `Showing ${shown.length} of ${matching.length} matching packs. ` +
              "Select gathers a pack's conventions above; Read conventions opens them in place."
        }
      />
      {matching.length === 0 && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => {
            setQuery(""); setFamily("all"); setOnlyMine(false); resetList();
          }}
        >
          Show every genre pack
        </button>
      )}
      <ul className="vp-tools-list">
        {shown.map((pack) => {
          const selected = selectedIds.includes(pack.id);
          const reading = readingId === pack.id;
          return (
            <li key={pack.id} className="vp-tools-card">
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">{pack.label}</span>
                  <span className="vp-tools-row__text">
                    {GENRE_FAMILY_LABELS[pack.family].name} · for{" "}
                    {pack.workspaces.map((item) => plainDocType(item)).join(", ")} ·{" "}
                    {pack.conventions.length} conventions ·{" "}
                    {pack.structures.length}{" "}
                    {pack.structures.length === 1 ? "section shape" : "section shapes"}
                    {selected ? " · selected" : ""}
                  </span>
                </div>
              </div>
              <p className="vp-tools-card__text">{pack.description}</p>
              <div className="vp-tools-actions">
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-pressed={selected}
                  aria-label={selected
                    ? `Remove ${pack.label} from the selected genre packs`
                    : `Select the ${pack.label} genre pack`}
                  onClick={() => togglePack(pack)}
                >
                  {selected ? "Selected — tap to remove" : "Select this pack"}
                </button>
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-expanded={reading}
                  aria-label={reading
                    ? `Hide the ${pack.label} conventions`
                    : `Read the ${pack.label} conventions`}
                  onClick={() => setReadingId(reading ? null : pack.id)}
                >
                  {reading ? "Hide conventions" : "Read conventions"}
                </button>
              </div>
              {reading && <GenrePackDetail pack={pack} lensNames={lensNames} />}
            </li>
          );
        })}
      </ul>
      {matching.length > shown.length && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => setVisibleCount((count) => count + GENRE_PAGE_SIZE)}
        >
          Show more genre packs ({matching.length - shown.length} more)
        </button>
      )}
    </div>
  );
}

/** Binder panel: the genre tab, mounted only when visited. */
const GenrePanel = memo(function GenrePanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--cards">
      <GenrePacks docType={props.docType} />
    </div>
  );
});
export default GenrePanel;
