/* Echo & crutch-word finder section (plan §3.2) — presentational.
 *
 * Shows words and short phrases that return nearby, with counts,
 * closest return, and section attribution when sections are given.
 * A return is described, never judged: the copy says "returns
 * nearby" and the writer decides what it is. Stamping a row
 * INTENTIONAL clears it from the list (local state here; the
 * coordinator persists via onIntentional / onIntentionalChange and
 * can seed already-stamped keys back in through intentionalKeys).
 * The personal watchlist counts exactly what the writer names —
 * function words included — and reports zero rather than hiding it.
 *
 * Wiring: pass `text` OR `sections` (sections win, matching
 * analyzeEcho). Everything else is optional. This component writes
 * nothing to the document and stores nothing itself.
 */
import { memo, useEffect, useMemo, useState } from "react";
import type { JSX } from "react";
import {
  analyzeEcho,
  DEFAULT_ECHO_WINDOW_WORDS,
  type EchoRow,
  type EchoSectionInput,
} from "../../engine/echo";
import { SectionHeading } from "./shared";

export interface EchoSectionProps {
  /** Whole-piece text. Ignored when `sections` is non-empty. */
  text?: string;
  /** Headed parts in reading order, for section attribution. */
  sections?: readonly EchoSectionInput[];
  /** Starting near-repetition window in words. Default 150. */
  windowWords?: number;
  /** Rows shown before the "and N more" line. Default 30. */
  maxRowsShown?: number;
  /** Keys already stamped INTENTIONAL (e.g. persisted by the caller). */
  intentionalKeys?: readonly string[];
  /** Called when a row is stamped INTENTIONAL. */
  onIntentional?: (key: string, row: EchoRow) => void;
  /** Called with the full stamped-key list after any stamp or undo. */
  onIntentionalChange?: (keys: string[]) => void;
  /** Starting personal watchlist entries. */
  watchlist?: readonly string[];
  /** Called with the full watchlist after any add or remove. */
  onWatchlistChange?: (entries: string[]) => void;
}

const WINDOW_CHOICES = [50, 100, DEFAULT_ECHO_WINDOW_WORDS, 300] as const;

function gapText(row: EchoRow): string {
  return row.closestGapWords === 1
    ? "closest return: the very next word"
    : `closest return: ${row.closestGapWords} words later`;
}

function sectionsText(row: EchoRow): string | null {
  if (row.sections.length === 0) return null;
  return row.sections
    .map((section) => `${section.sectionLabel} ×${section.count}`)
    .join(" · ");
}

export const EchoSection = memo(function EchoSection(
  props: EchoSectionProps,
): JSX.Element {
  const [windowWords, setWindowWords] = useState(
    props.windowWords ?? DEFAULT_ECHO_WINDOW_WORDS,
  );
  const [stamped, setStamped] = useState<ReadonlySet<string>>(
    () => new Set(props.intentionalKeys ?? []),
  );
  const [watchlist, setWatchlist] = useState<string[]>(() => [
    ...(props.watchlist ?? []),
  ]);
  const [watchDraft, setWatchDraft] = useState("");

  // Re-seed stamps when the caller hands over a different persisted
  // set (e.g. after loading writer's marks); local stamps made in
  // between are reported through the callbacks, not kept silently.
  const intentionalSeed = (props.intentionalKeys ?? []).join("\n");
  useEffect(() => {
    setStamped(new Set(intentionalSeed === "" ? [] : intentionalSeed.split("\n")));
  }, [intentionalSeed]);

  const result = useMemo(
    () =>
      analyzeEcho(
        { text: props.text, sections: props.sections },
        { windowWords, watchlist, intentionalKeys: [...stamped] },
      ),
    [props.text, props.sections, windowWords, watchlist, stamped],
  );

  const maxRowsShown = props.maxRowsShown ?? 30;
  const openRows = result.rows.filter((row) => !stamped.has(row.key));
  const stampedRows = result.rows.filter((row) => stamped.has(row.key));
  const shownRows = openRows.slice(0, maxRowsShown);
  const hiddenCount = openRows.length - shownRows.length;

  const applyStamped = (next: Set<string>): void => {
    setStamped(next);
    props.onIntentionalChange?.([...next]);
  };
  const stamp = (row: EchoRow): void => {
    const next = new Set(stamped);
    next.add(row.key);
    applyStamped(next);
    props.onIntentional?.(row.key, row);
  };
  const unstamp = (row: EchoRow): void => {
    const next = new Set(stamped);
    next.delete(row.key);
    applyStamped(next);
  };

  const addWatch = (): void => {
    const entry = watchDraft.trim();
    if (entry === "") return;
    if (!watchlist.some((item) => item.toLowerCase() === entry.toLowerCase())) {
      const next = [...watchlist, entry];
      setWatchlist(next);
      props.onWatchlistChange?.(next);
    }
    setWatchDraft("");
  };
  const removeWatch = (entry: string): void => {
    const next = watchlist.filter((item) => item !== entry);
    setWatchlist(next);
    props.onWatchlistChange?.(next);
  };

  return (
    <section aria-label="Echoes and crutch words">
      <SectionHeading
        title="Echoes & crutch words"
        explanation={
          `Words and short phrases that return nearby — within ${windowWords} words. ` +
          "A return can be a refrain, a motif, or a habit you had not noticed; " +
          "this reading only shows where it comes back. Stamp INTENTIONAL and it clears."
        }
      />

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-echo-window-label">
          How near counts as nearby?
        </span>
        <div
          className="vp-tools-actions"
          role="group"
          aria-labelledby="vp-echo-window-label"
        >
          {WINDOW_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              className="vp-tools-button"
              aria-pressed={windowWords === choice}
              onClick={() => setWindowWords(choice)}
            >
              {choice} words
            </button>
          ))}
        </div>
      </div>

      {result.totalWords === 0 ? (
        <p className="vp-tools-note">
          Nothing to read yet — write a little and returns will show here.
        </p>
      ) : openRows.length === 0 ? (
        <p className="vp-tools-note">
          {stampedRows.length > 0
            ? "Every return within reach is stamped INTENTIONAL. Nothing else returns nearby."
            : `No word or short phrase returns within ${windowWords} words.`}
        </p>
      ) : (
        <ul className="vp-tools-list">
          {shownRows.map((row) => {
            const where = sectionsText(row);
            return (
              <li key={row.key} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {row.kind === "phrase" ? `“${row.display}”` : row.display}
                  </span>
                  <span className="vp-tools-row__text">
                    {row.kind === "phrase" ? "Phrase" : "Word"} · returns
                    nearby · {row.count} times · {gapText(row)}
                    {where ? ` · ${where}` : ""}
                  </span>
                </div>
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-label={`Stamp ${row.display} as intentional`}
                  onClick={() => stamp(row)}
                >
                  INTENTIONAL
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hiddenCount > 0 && (
        <p className="vp-tools-note">
          And {hiddenCount} more {hiddenCount === 1 ? "return" : "returns"}{" "}
          nearby, closest first — narrow the window to see the nearest ones
          alone.
        </p>
      )}

      {stampedRows.length > 0 && (
        <>
          <p className="vp-tools-tally">
            Stamped intentional · {stampedRows.length}
          </p>
          <ul className="vp-tools-list">
            {stampedRows.map((row) => (
              <li key={row.key} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {row.kind === "phrase" ? `“${row.display}”` : row.display}
                  </span>
                  <span className="vp-tools-row__text">
                    {row.count} times · {gapText(row)}
                  </span>
                </div>
                <span className="vp-tools-stamp" aria-hidden={true}>
                  Intentional
                </span>
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-label={`Undo intentional stamp on ${row.display}`}
                  onClick={() => unstamp(row)}
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-echo-watchlist-input">
          Your watchlist
        </label>
        <p className="vp-tools-note">
          Words or short phrases you want counted wherever they land —
          including small words like “just” or “really” that the reading
          above sets aside.
        </p>
        <div className="vp-tools-actions">
          <input
            id="vp-echo-watchlist-input"
            className="vp-tools-input"
            type="text"
            value={watchDraft}
            placeholder="e.g. just, really, in the dark"
            onChange={(event) => setWatchDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addWatch();
              }
            }}
          />
          <button type="button" className="vp-tools-button" onClick={addWatch}>
            Add to watchlist
          </button>
        </div>
      </div>

      {result.watchlist.length > 0 && (
        <ul className="vp-tools-list">
          {result.watchlist.map((row) => (
            <li key={row.normalized} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{row.entry}</span>
                <span className="vp-tools-row__text">
                  {row.count === 0
                    ? "Not in this piece yet"
                    : `${row.count} ${row.count === 1 ? "time" : "times"}` +
                      (row.closestGapWords !== null
                        ? ` · closest return: ${row.closestGapWords} words later`
                        : "") +
                      (row.sections.length > 0
                        ? ` · ${row.sections
                            .map((s) => `${s.sectionLabel} ×${s.count}`)
                            .join(" · ")}`
                        : "")}
                </span>
              </div>
              <button
                type="button"
                className="vp-tools-button"
                aria-label={`Remove ${row.entry} from watchlist`}
                onClick={() => removeWatch(row.entry)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {result.notes.map((note) => (
        <p key={note} className="vp-tools-note">
          {note}
        </p>
      ))}
    </section>
  );
});

export default EchoSection;
