// ScreenplayView (M5 / S4) — read/preview surface for a parsed script.
// Original component; styling in screenplay.css (class names exported
// from format.ts). Editing stays on the shared section editor; this view
// renders the formatted page (monospace, centered dialogue column).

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
              {entry.value}
            </p>
          ))}
        </header>
      )}
      {visible.map((element, index) => {
        const classes = SCREENPLAY_ELEMENT_CLASS[element.type];
        if (element.type === "page_break") {
          return <hr key={index} className={classes} data-element-type={element.type} />;
        }
        if (element.type === "scene_heading") {
          return (
            <h2 key={index} className={classes} data-element-type={element.type}>
              {element.text}
              {showSceneNumbers && element.sceneNumber && (
                <span className={SCREENPLAY_CLASS_NAMES.sceneNumber}>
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
        return (
          <p key={index} className={classes} data-element-type={element.type}>
            {elementText(element)}
          </p>
        );
      })}
    </article>
  );
}

export default ScreenplayView;
