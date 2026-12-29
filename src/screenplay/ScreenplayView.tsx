// ScreenplayView (M5 / S4) — read/preview surface for a parsed script.
// Original component; styling in screenplay.css (class names exported
// from format.ts). Editing stays on the shared section editor; this view
// renders the formatted page (monospace, centered dialogue column).
//
// Readability (wave 12 re-audit, src/design/readability.ts): read-only
// surface, so no touch targets of its own; type stays on
// --vp-text-base/sm (>= 14px, line-height >= 1.45) in screenplay.css.
// What the page shows by position/color/style alone is also named in
// text for assistive tech: title-page entry keys ("Written by:"),
// scene numbers, page breaks, and note / cut-text / synopsis / lyrics
// elements. An empty or notes-only script says so instead of
// rendering a blank page.

import "./screenplay.css";
import { parseFountain } from "./fountain";
import type { ScreenplayElement, ScreenplayScript } from "./fountain";
import { SCREENPLAY_CLASS_NAMES, SCREENPLAY_ELEMENT_CLASS } from "./format";

export interface ScreenplayViewProps {
  /** Parsed script. Takes precedence over fountainText. */
  script?: ScreenplayScript;
  /** Raw Fountain source, parsed on render. */
  fountainText?: string;
  /** Show [[notes]] and boneyard (default true; hide for a clean page). */
  showNotes?: boolean;
  /** Show scene numbers at the right edge (default true when present). */
  showSceneNumbers?: boolean;
  className?: string;
}

/** Kinds the formatted page distinguishes only by color/style/indent;
 *  named in text (visually hidden) so they are not style-alone. */
const ELEMENT_KIND_LABEL: Partial<Record<ScreenplayElement["type"], string>> = {
  note: "Note: ",
  boneyard: "Cut text: ",
  synopsis: "Synopsis: ",
  lyrics: "Lyrics: ",
};

function elementText(element: ScreenplayElement): string {
  if (element.type === "character") {
    return element.text + (element.extension ? ` ${element.extension}` : "");
  }
  return element.text;
}

export function ScreenplayView({
  script,
  fountainText,
  showNotes = true,
  showSceneNumbers = true,
  className,
}: ScreenplayViewProps) {
  const resolved = script ?? parseFountain(fountainText ?? "");
  const titleEntry = resolved.titlePage.find(
    (entry) => entry.key.toLowerCase() === "title",
  );
  const otherEntries = resolved.titlePage.filter((entry) => entry !== titleEntry);
  const visible = resolved.elements.filter(
    (element) =>
      showNotes || (element.type !== "note" && element.type !== "boneyard"),
  );

  return (
    <article
      className={
        className
          ? `${SCREENPLAY_CLASS_NAMES.root} ${className}`
          : SCREENPLAY_CLASS_NAMES.root
      }
      aria-label={titleEntry ? `Screenplay: ${titleEntry.value}` : "Screenplay"}
    >
      {resolved.titlePage.length > 0 && (
        <header className={SCREENPLAY_CLASS_NAMES.titlePage}>
          {titleEntry && (
            <h1 className={SCREENPLAY_CLASS_NAMES.title}>{titleEntry.value}</h1>
          )}
          {otherEntries.map((entry, index) => (
            <p key={`${entry.key}-${index}`} className={SCREENPLAY_CLASS_NAMES.titleEntry}>
              <span className="vp-screenplay__sr-only">{`${entry.key}: `}</span>
              {entry.value}
            </p>
          ))}
        </header>
      )}
      {visible.length === 0 && (
        <p className="vp-screenplay__empty">
          {resolved.elements.length > 0
            ? "Nothing to show on the formatted page — this script has only notes or cut text, and they are hidden."
            : "No screenplay text yet. Write a scene heading or an action line and the formatted page will appear here."}
        </p>
      )}
      {visible.map((element, index) => {
        const classes = SCREENPLAY_ELEMENT_CLASS[element.type];
        if (element.type === "page_break") {
          return (
            <hr key={index} className={classes} data-element-type={element.type}
              aria-label="Page break" />
          );
        }
        if (element.type === "scene_heading") {
          return (
            <h2 key={index} className={classes} data-element-type={element.type}>
              {element.text}
              {showSceneNumbers && element.sceneNumber && (
                <span className={SCREENPLAY_CLASS_NAMES.sceneNumber}>
                  <span className="vp-screenplay__sr-only">Scene number </span>
                  {element.sceneNumber}
                </span>
              )}
            </h2>
          );
        }
        if (element.type === "section") {
          const Heading = element.depth && element.depth > 1 ? "h4" : "h3";
          return (
            <Heading key={index} className={classes} data-element-type={element.type}>
              {element.text}
            </Heading>
          );
        }
        const kindLabel = ELEMENT_KIND_LABEL[element.type];
        return (
          <p key={index} className={classes} data-element-type={element.type}>
            {kindLabel && (
              <span className="vp-screenplay__sr-only">{kindLabel}</span>
            )}
            {elementText(element)}
          </p>
        );
      })}
    </article>
  );
}

export default ScreenplayView;
