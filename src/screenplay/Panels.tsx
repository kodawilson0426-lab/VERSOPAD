// Screenplay panels (M5 / S4 phase 2) — props-driven SceneList,
// CharacterList, BeatBoard, and RevisionLegend. Original components;
// styling in panels.css over the shared --vp-* design tokens.
//
// All four are controlled: they render what they are given and report
// taps/reorders through callbacks; they never mutate the script. The
// coordinator wires onSelectScene to scroll the editor, onReorder to
// reorderScenes()/section reorder, and RevisionLegend to the revision
// filter/highlight layer (revisions.ts).
//
// Touch-first: every row/card is a real <button> (48px targets via CSS),
// and BeatBoard reorder uses always-visible move buttons — HTML5 drag
// does not fire reliably on Android touch (same call as BoardView).

import "./panels.css";
import { extractCharacters, extractScenes, paginateScript } from "./fountain";
import type {
  CharacterInfo,
  SceneInfo,
  ScreenplayScript,
} from "./fountain";
import { formatPageLength, moveBeatCard } from "./beatboard";
import type { BeatCard } from "./beatboard";
import { revisionColorInfo } from "./revisions";
import type { RevisionColor, RevisionSummary } from "./revisions";

// Plain-language display helpers: industry abbreviations stay in the
// data (and in tests), but the reader sees whole words.
const PLACE_LABELS: Record<string, string> = {
  INT: "Inside (INT.)",
  EXT: "Outside (EXT.)",
  "INT/EXT": "Inside and outside (INT./EXT.)",
  EST: "Establishing shot (EST.)",
};

/** "1 3/8 pp." -> "1 3/8 pages"; "1/8 p." -> "1/8 page". */
function plainPageLength(pages: number): string {
  return formatPageLength(pages)
    .replace(/ pp\.$/, " pages")
    .replace(/ p\.$/, " page");
}

// ---------------------------------------------------------------------------
// SceneList
// ---------------------------------------------------------------------------

export interface SceneListProps {
  /** Scenes in script order (extractScenes). Wins over `script`. */
  scenes?: readonly SceneInfo[];
  /** Convenience: derive scenes from a parsed script. */
  script?: ScreenplayScript;
  /** 1-based index of the scene the editor is currently in. */
  selectedIndex?: number | null;
  /** Tap a scene (jump the editor to scene.elementIndex). */
  onSelectScene?: (scene: SceneInfo) => void;
  emptyText?: string;
  className?: string;
}

export function SceneList({
  scenes,
  script,
  selectedIndex,
  onSelectScene,
  emptyText = "No scenes yet. Start a scene heading with INT. (inside) or EXT. (outside).",
  className,
}: SceneListProps) {
  const resolved = scenes ?? (script ? extractScenes(script) : []);
  if (resolved.length === 0) {
    return (
      <p className={`vp-sp-panel__empty${className ? ` ${className}` : ""}`}>
        {emptyText}
      </p>
    );
  }
  // Whole-script estimate: label notes the unnumbered title page.
  const estimate = script ? paginateScript(script) : null;
  return (
    <ol
      className={`vp-sp-panel vp-sp-scenes${className ? ` ${className}` : ""}`}
      aria-label="Screenplay scenes"
    >
      {estimate && estimate.pageCount > 0 && (
        <li className="vp-sp-scenes__estimate" aria-label={estimate.label}>
          {estimate.label}
        </li>
      )}
      {resolved.map((scene) => {
        const selected = scene.index === selectedIndex;
        return (
          <li key={scene.index}>
            <button
              type="button"
              className={`vp-sp-scene${selected ? " vp-sp-scene--selected" : ""}`}
              aria-current={selected ? "true" : undefined}
              onClick={onSelectScene ? () => onSelectScene(scene) : undefined}
            >
              <span className="vp-sp-scene__number">{scene.number}</span>
              <span className="vp-sp-scene__main">
                <span className="vp-sp-scene__heading">{scene.heading}</span>
                <span className="vp-sp-scene__meta">
                  Starts on page{" "}
                  {formatPageLength(scene.pageEstimate).replace(
                    / pp?\.$/,
                    "",
                  )}
                  {" · "}
                  {plainPageLength(scene.lengthPages)} long
                </span>
                {scene.characters.length > 0 && (
                  <span className="vp-sp-scene__meta">
                    Characters: {scene.characters.join(", ")}
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// CharacterList
// ---------------------------------------------------------------------------

export interface CharacterListProps {
  /** Characters (extractCharacters, already sorted by dialogue words). */
  characters?: readonly CharacterInfo[];
  /** Convenience: derive characters from a parsed script. */
  script?: ScreenplayScript;
  selectedName?: string | null;
  onSelectCharacter?: (character: CharacterInfo) => void;
  emptyText?: string;
  className?: string;
}

export function CharacterList({
  characters,
  script,
  selectedName,
  onSelectCharacter,
  emptyText = "No speaking characters yet. Characters appear here once they have dialogue.",
  className,
}: CharacterListProps) {
  const resolved = characters ?? (script ? extractCharacters(script) : []);
  if (resolved.length === 0) {
    return (
      <p className={`vp-sp-panel__empty${className ? ` ${className}` : ""}`}>
        {emptyText}
      </p>
    );
  }
  const maxWords = Math.max(1, ...resolved.map((c) => c.dialogueWords));
  return (
    <ol
      className={`vp-sp-panel vp-sp-characters${className ? ` ${className}` : ""}`}
      aria-label="Speaking characters"
    >
      {resolved.map((character) => {
        const selected = character.name === selectedName;
        return (
          <li key={character.name}>
            <button
              type="button"
              className={`vp-sp-character${selected ? " vp-sp-character--selected" : ""}`}
              aria-current={selected ? "true" : undefined}
              onClick={
                onSelectCharacter
                  ? () => onSelectCharacter(character)
                  : undefined
              }
            >
              <span className="vp-sp-character__main">
                <span className="vp-sp-character__name">{character.name}</span>
                <span className="vp-sp-character__meta">
                  {character.cues}{" "}
                  {character.cues === 1
                    ? "speaking turn (cue)"
                    : "speaking turns (cues)"}
                  {" · "}
                  {character.dialogueWords} dialogue words
                  {character.scenes.length > 0 &&
                    ` · in ${character.scenes.length} ${character.scenes.length === 1 ? "scene" : "scenes"}`}
                  {character.extensions.length > 0 &&
                    ` · also marked ${character.extensions.join(" ")}`}
                </span>
                <span
                  className="vp-sp-character__bar"
                  aria-hidden="true"
                  style={{
                    width: `${Math.round((character.dialogueWords / maxWords) * 100)}%`,
                  }}
                />
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// BeatBoard
// ---------------------------------------------------------------------------

export interface BeatBoardProps {
  /** Cards in display order (buildBeatCards). */
  cards: readonly BeatCard[];
  /**
   * Move earlier/later was tapped. Receives the full new scene-index
   * order plus the reordered cards; apply with reorderScenes(script,
   * orderedSceneIndexes) or your section reorder. Omit (or readOnly)
   * to hide the move buttons.
   */
  onReorder?: (
    orderedSceneIndexes: number[],
    cards: BeatCard[],
  ) => void;
  onSelectScene?: (card: BeatCard) => void;
  selectedSceneIndex?: number | null;
  readOnly?: boolean;
  emptyText?: string;
  className?: string;
}

export function BeatBoard({
  cards,
  onReorder,
  onSelectScene,
  selectedSceneIndex,
  readOnly = false,
  emptyText = "No scene cards yet. Scene cards appear here as you add scenes.",
  className,
}: BeatBoardProps) {
  if (cards.length === 0) {
    return (
      <p className={`vp-sp-panel__empty${className ? ` ${className}` : ""}`}>
        {emptyText}
      </p>
    );
  }
  const canMove = !readOnly && onReorder !== undefined;
  const move = (from: number, to: number) => {
    if (!onReorder) return;
    const next = moveBeatCard(cards, from, to);
    onReorder(
      next.map((card) => card.sceneIndex),
      next,
    );
  };
  return (
    <ol
      className={`vp-sp-panel vp-sp-beats${className ? ` ${className}` : ""}`}
      aria-label="Beat board: scene cards in order"
    >
      {cards.map((card, position) => {
        const selected = card.sceneIndex === selectedSceneIndex;
        return (
          <li
            key={card.id}
            className={`vp-sp-beat${selected ? " vp-sp-beat--selected" : ""}`}
          >
            <button
              type="button"
              className="vp-sp-beat__main"
              aria-current={selected ? "true" : undefined}
              onClick={onSelectScene ? () => onSelectScene(card) : undefined}
            >
              <span className="vp-sp-beat__head">
                <span className="vp-sp-beat__number">{card.number}</span>
                <span className="vp-sp-beat__heading">{card.heading}</span>
              </span>
              <span className="vp-sp-beat__chips">
                {card.actLabel && (
                  <span className="vp-sp-chip vp-sp-chip--act">{card.actLabel}</span>
                )}
                {card.interiorExterior && (
                  <span className="vp-sp-chip">
                    {PLACE_LABELS[card.interiorExterior] ??
                      card.interiorExterior}
                  </span>
                )}
                {card.timeOfDay && (
                  <span className="vp-sp-chip">{card.timeOfDay}</span>
                )}
                <span className="vp-sp-chip">{plainPageLength(card.lengthPages)} long</span>
              </span>
              {card.description && (
                <span className="vp-sp-beat__description">{card.description}</span>
              )}
              {card.characters.length > 0 && (
                <span className="vp-sp-beat__characters">
                  Characters: {card.characters.join(", ")}
                </span>
              )}
            </button>
            {canMove && (
              <span className="vp-sp-beat__moves">
                <button
                  type="button"
                  className="vp-sp-beat__move"
                  aria-label={`Move scene ${card.number} earlier`}
                  disabled={position === 0}
                  onClick={() => move(position, position - 1)}
                >
                  <span aria-hidden="true">↑</span>
                  <span className="vp-sp-beat__move-label">Earlier</span>
                </button>
                <button
                  type="button"
                  className="vp-sp-beat__move"
                  aria-label={`Move scene ${card.number} later`}
                  disabled={position === cards.length - 1}
                  onClick={() => move(position, position + 1)}
                >
                  <span aria-hidden="true">↓</span>
                  <span className="vp-sp-beat__move-label">Later</span>
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// RevisionLegend (filter/highlight chips over revisions.ts summary)
// ---------------------------------------------------------------------------

export interface RevisionLegendProps {
  summary: RevisionSummary;
  /** Active highlight/filter color; null = show everything. */
  activeColor?: RevisionColor | null;
  /** Tap a color chip (tap again / "All" reports null). */
  onSelectColor?: (color: RevisionColor | null) => void;
  className?: string;
}

export function RevisionLegend({
  summary,
  activeColor = null,
  onSelectColor,
  className,
}: RevisionLegendProps) {
  return (
    <div
      className={`vp-sp-panel vp-sp-revisions${className ? ` ${className}` : ""}`}
      role="group"
      aria-label="Filter by revision color"
    >
      <button
        type="button"
        className={`vp-sp-revision-chip${activeColor === null ? " vp-sp-revision-chip--active" : ""}`}
        aria-pressed={activeColor === null}
        onClick={onSelectColor ? () => onSelectColor(null) : undefined}
      >
        {`All revisions · ${summary.total}`}
      </button>
      {summary.byColor.map((entry) => {
        const active = entry.color === activeColor;
        return (
          <button
            key={entry.color}
            type="button"
            className={`vp-sp-revision-chip${active ? " vp-sp-revision-chip--active" : ""}`}
            aria-pressed={active}
            onClick={
              onSelectColor
                ? () => onSelectColor(active ? null : entry.color)
                : undefined
            }
          >
            <span
              className="vp-sp-revision-chip__swatch"
              aria-hidden="true"
              style={{ background: revisionColorInfo(entry.color).swatch }}
            />
            {`${entry.label} · ${entry.count}`}
          </button>
        );
      })}
      {summary.untagged > 0 && summary.byColor.length > 0 && (
        <span className="vp-sp-revisions__untagged">
          {`${summary.untagged} untagged (no revision color)`}
        </span>
      )}
    </div>
  );
}
