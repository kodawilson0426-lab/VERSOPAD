/*
 * VersoPad S3 BoardView (M4 universal board).
 *
 * Cards for every document type: kind spine + label, first lines,
 * word / bar(line) counts. Reorder three ways, all reporting the same
 * full id permutation: HTML5 drag (desktop/mouse), touch long-press
 * drag on the grip handle (phase 2; the handle has touch-action:none so
 * the board still scrolls from everywhere else on the card), and
 * always-visible move buttons (keyboard / precise touch). Controlled:
 * it never mutates sections.
 *
 * Props:
 *   sections    SectionInfo[] (or any BoardSectionInput[]) in doc order.
 *   bodyText    Plain text the section startLine/lineCount index into.
 *   cards?      Prebuilt BoardCard[]; overrides sections+bodyText.
 *   docType?    Specialist labels (bars vs lines, empty text, goal presets).
 *   onReorder   (orderedSectionIds: string[]) => void — full permutation;
 *               coordinator applies it to the editor (applyReorder guard
 *               available in src/board). Omit / readOnly to disable moving.
 *   onSelect?   (sectionId) => void — card tap (e.g. scroll editor there).
 *   selectedId? Highlighted card.
 *   goalWords?  Document word goal; shows a progress bar when > 0.
 *   onGoalChange? (goalWords|null) => void — renders GoalEditor (presets
 *               per doc type + custom + clear) instead of the static bar.
 *   goalDeadlineMs?/nowMs? Pace line in GoalEditor.
 *   writingDays?/dailyGoalWords?/sessionGoalWords?/sessionStartWords?
 *               Daily + session progress and streak lines (only when
 *               history is supplied; see src/board/goals).
 *   readOnly?   No drag, no move buttons, no goal editing.
 *   entityBadges? Map<sectionId, string[]> of entity names to chip on cards
 *               (build via entitiesByCard in src/board/entities).
 *
 * Identity (lane 5): index cards on a ruled board — spine band mirrors
 * the library shelf (kind in vertical instrument type, thread ticks),
 * status as a mono stamp (kind / Empty / Selected; the board data has
 * no draft/final status, so none is invented), serif title + italic
 * first lines, counts as margin tallies. Classes live in
 * src/screens/library.css, imported here so they travel with the chunk.
 *
 * Readability (wave 12 re-audit, src/design/readability.ts): body text
 * on --vp-text-sm/base (>= 14px), secondary on --vp-text-xs (>= 12px),
 * line-height >= 1.45, every target >= 48dp with >= 8dp separation,
 * and no icon-only controls — drag/move/open carry visible words,
 * selection is named in text (not outline color alone), and the goal
 * bar is a real progressbar. Card tap still selects; the labelled
 * Open button is the keyboard/AT path to the same action.
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, DragEvent, PointerEvent } from "react";
import type { DocumentType } from "../contract";
import {
  buildBoardCards, docTypeDefaults, moveId, totalWords,
} from "../board/board";
import type { BoardCard, BoardSectionInput } from "../board/board";
import {
  dailyGoalProgress, goalPace, goalPresetsFor, goalProgress,
  localDateKey, sessionGoalProgress, writingStreak,
} from "../board/goals";
import type { WritingDay } from "../board/goals";
import {
  DROP_CLICK_SUPPRESS_MS, LONG_PRESS_MS, dragAutoScrollDelta, dropTargetId,
  isDropClickSuppressed, parseGoalInput, pressMovedTooFar, resolveDragDrop,
} from "../board/panels";
import type { CardRect } from "../board/panels";
import { useDialogFocusTrap } from "../creative/panelUi";
import "../screens/library.css";

export interface BoardViewProps {
  sections: readonly BoardSectionInput[];
  bodyText: string;
  cards?: readonly BoardCard[];
  docType?: DocumentType | string;
  onReorder?: (orderedSectionIds: string[]) => void;
  onSelect?: (sectionId: string) => void;
  selectedId?: string | null;
  goalWords?: number | null;
  onGoalChange?: (goalWords: number | null) => void;
  goalDeadlineMs?: number | null;
  nowMs?: number;
  /** Daily/session depth (additive): history + goals render only when
   *  supplied — no invented streaks or progress. */
  writingDays?: readonly WritingDay[];
  dailyGoalWords?: number | null;
  sessionGoalWords?: number | null;
  /** Word count when the session started (for sessionGoalWords). */
  sessionStartWords?: number;
  readOnly?: boolean;
  entityBadges?: ReadonlyMap<string, readonly string[]>;
  /** Sheet-host contract (J2): supply only when hosted in a modal
   *  sheet; enables the focus trap + Escape-to-close. Omit inline. */
  onRequestClose?: () => void;
}

/* ---------------- GoalEditor (small, universal) ---------------- */

export interface GoalEditorProps {
  currentWords: number;
  goalWords?: number | null;
  docType?: DocumentType | string;
  onGoalChange: (goalWords: number | null) => void;
  deadlineMs?: number | null;
  nowMs?: number;
  readOnly?: boolean;
  writingDays?: readonly WritingDay[];
  dailyGoalWords?: number | null;
  sessionGoalWords?: number | null;
  sessionStartWords?: number;
}

/** Word-goal editor: per-doc-type preset chips (tap active chip to
 *  clear), custom amount, progress + optional pace. Controlled. */
export function GoalEditor(props: GoalEditorProps) {
  const { currentWords, goalWords, docType, onGoalChange, readOnly } = props;
  const customInputId = useId();
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const progress = goalProgress(currentWords, goalWords);
  const pace = props.deadlineMs
    ? goalPace(currentWords, goalWords, props.deadlineMs, props.nowMs ?? Date.now())
    : null;
  const presets = goalPresetsFor(docType);
  const todayKey = localDateKey(props.nowMs ?? Date.now());
  const daily = props.writingDays
    ? dailyGoalProgress(props.writingDays, todayKey, props.dailyGoalWords)
    : null;
  const streak = props.writingDays && !daily
    ? writingStreak(props.writingDays, todayKey)
    : null;
  const session = props.sessionGoalWords != null &&
      props.sessionStartWords !== undefined
    ? sessionGoalProgress(props.sessionStartWords, currentWords, props.sessionGoalWords)
    : null;

  const applyCustom = () => {
    if (custom.trim() === "") {
      setError("Enter a word count, or use Clear goal.");
      return;
    }
    const result = parseGoalInput(custom);
    if (!result.ok) { setError(result.error); return; }
    setError(null); setCustom("");
    onGoalChange(result.goal);
  };

  return (
    <div className="vp-l5-goal">
      <div className="vp-l5-goal__heading">Word goal</div>
      {progress ? (
        <>
          <div className="vp-l5-goal-track" role="progressbar"
            aria-label="Word goal progress" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={progress.percent} aria-valuetext={progress.label}>
            <div className="vp-goal-fill vp-l5-goal-fill" style={{ transform: `scaleX(${progress.percent / 100})` }} />
          </div>
          <div className="vp-l5-goal__label">
            {progress.label}
            {progress.reached
              ? progress.overBy > 0
                ? ` · ${progress.overBy.toLocaleString("en-US")} over goal`
                : " · goal reached"
              : ` · ${progress.remaining.toLocaleString("en-US")} to go`}
            {pace ? ` · ${pace.label}` : ""}
          </div>
        </>
      ) : (
        <div className="vp-l5-goal__label">
          No word goal set · {currentWords.toLocaleString("en-US")} words so far
        </div>
      )}
      {(daily || streak || session) && (
        <div className="vp-l5-goal__label">
          {daily && <div>{`${daily.label} · ${daily.streak.label}`}</div>}
          {streak && streak.activeDays > 0 && (
            <div>{`${streak.label} · ${streak.wordsLast7Days.toLocaleString("en-US")} words in the last 7 days`}</div>
          )}
          {session && <div>{session.label}</div>}
        </div>
      )}
      {!readOnly && (
        <>
          <div className="vp-l5-field-label">Word goal presets (words)</div>
          <div className="vp-l5-chip-row" role="group" aria-label="Word goal presets">
            {presets.map((preset) => (
              <button key={preset} type="button" className="vp-pressable vp-l5-chip" aria-pressed={goalWords === preset}
                aria-label={`${preset.toLocaleString("en-US")} words${goalWords === preset ? ", selected — tap to clear" : ""}`}
                onClick={() => onGoalChange(goalWords === preset ? null : preset)}>
                {preset.toLocaleString("en-US")}
              </button>
            ))}
            {goalWords != null && (
              <button type="button" className="vp-pressable vp-l5-chip"
                onClick={() => onGoalChange(null)}>Clear goal</button>
            )}
          </div>
          <label className="vp-l5-field-label" htmlFor={customInputId}>
            Custom word goal (words)
          </label>
          <div className="vp-l5-chip-row">
            <input id={customInputId} className="vp-l5-input vp-l5-goal-input" inputMode="numeric" value={custom}
              placeholder="e.g. 5,000"
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") applyCustom(); }} />
            <button type="button" className="vp-pressable vp-l5-chip" onClick={applyCustom}>
              Set goal
            </button>
            {error && <span className="vp-l5-error" role="alert">{error}</span>}
          </div>
        </>
      )}
    </div>
  );
}

export function BoardView(props: BoardViewProps) {
  const {
    sections, bodyText, docType, onReorder, onSelect,
    selectedId, goalWords, onGoalChange, readOnly, entityBadges,
    onRequestClose,
  } = props;
  // J2 sheet-host focus trap: this panel is not itself a modal (it
  // renders inside a host sheet or inline in a page), so the trap is
  // opt-in via onRequestClose. When the host supplies it, Tab cycles
  // inside the enclosing aria-modal sheet (header/tabs included) or
  // this root, Escape requests close of exactly that layer, and focus
  // restores to the invoker. Without it: no trap, no behavior change
  // (trapping an inline panel would strand keyboard users).
  const sheetTrapRef = useRef<HTMLElement | null>(null);
  useDialogFocusTrap({
    active: onRequestClose !== undefined,
    containerRef: sheetTrapRef,
    onEscape: () => onRequestClose?.(),
  });
  const trapRootRef = (el: HTMLElement | null) => {
    sheetTrapRef.current =
      el?.closest<HTMLElement>('[aria-modal="true"]') ?? el;
  };

  const defaults = docTypeDefaults(docType);
  const cards = useMemo(
    () => props.cards ?? buildBoardCards(sections, bodyText),
    [props.cards, sections, bodyText],
  );
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [touchDragId, setTouchDragId] = useState<string | null>(null);
  const canMove = !readOnly && typeof onReorder === "function" && cards.length > 1;
  const ids = cards.map((card) => card.id);
  const words = totalWords(cards);
  const progress = goalProgress(words, goalWords);
  const activeDragId = dragId ?? touchDragId;

  const emit = (next: string[]) => {
    if (next.some((id, i) => id !== ids[i])) onReorder?.(next);
  };

  const onDrop = (event: DragEvent, targetId: string) => {
    event.preventDefault();
    const dragged = dragId ?? event.dataTransfer.getData("text/plain");
    setDragId(null); setOverId(null);
    const next = resolveDragDrop(ids, dragged, targetId);
    if (next) onReorder?.(next);
  };

  /* Touch long-press drag (grip handle only). Press-and-hold arms the
   * drag; moving before it arms cancels (that was a scroll attempt);
   * after arming, the drop target follows the finger over card rects.
   * Release emits the same permutation as mouse drag (resolveDragDrop). */
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const pressRef = useRef<{
    id: string; pointerId: number; startX: number; startY: number;
    timer: ReturnType<typeof setTimeout> | null; active: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);

  const cancelPress = () => {
    if (pressRef.current?.timer) clearTimeout(pressRef.current.timer);
    pressRef.current = null;
    setTouchDragId(null);
    setOverId(null);
  };
  useEffect(() => () => {
    if (pressRef.current?.timer) clearTimeout(pressRef.current.timer);
  }, []);
  useEffect(() => {
    // Read-only / single-card / handler removed mid-drag: abandon the
    // press instead of emitting against a board that changed under it.
    if (!canMove && pressRef.current) cancelPress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canMove]);

  const cardRects = (): CardRect[] => {
    const rects: CardRect[] = [];
    for (const [id, element] of cardRefs.current) {
      const rect = element.getBoundingClientRect();
      rects.push({ id, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
    }
    return rects;
  };

  const onGripPointerDown = (event: PointerEvent, cardId: string) => {
    if (!canMove || event.pointerType === "mouse") return; // mouse: HTML5 drag
    // One press at a time: a second finger must not steal or leak the
    // first press's timer/state.
    if (pressRef.current || !event.isPrimary) return;
    event.preventDefault();
    event.stopPropagation();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* older WebView */ }
    const press = {
      id: cardId, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      timer: null as ReturnType<typeof setTimeout> | null, active: false,
    };
    press.timer = setTimeout(() => {
      if (pressRef.current !== press) return;
      press.active = true;
      setTouchDragId(cardId);
      try { navigator.vibrate?.(12); } catch { /* no haptics */ }
    }, LONG_PRESS_MS);
    pressRef.current = press;
  };

  const onGripPointerMove = (event: PointerEvent) => {
    const press = pressRef.current;
    if (!press || event.pointerId !== press.pointerId) return;
    if (!press.active) {
      if (pressMovedTooFar(
        { x: press.startX, y: press.startY },
        { x: event.clientX, y: event.clientY },
      )) cancelPress();
      return;
    }
    event.preventDefault();
    const scrollDelta = dragAutoScrollDelta(
      event.clientY, window.innerHeight);
    if (scrollDelta !== 0) window.scrollBy(0, scrollDelta);
    setOverId(dropTargetId(
      cardRects(), { x: event.clientX, y: event.clientY }, press.id));
  };

  const onGripPointerEnd = (event: PointerEvent) => {
    const press = pressRef.current;
    if (!press || event.pointerId !== press.pointerId) return;
    const wasActive = press.active;
    // Recompute the target at the RELEASE point: the last move's
    // overId can be stale (or absent if the finger never moved after
    // arming), and releasing outside the board must cancel.
    const target = wasActive
      ? dropTargetId(cardRects(), { x: event.clientX, y: event.clientY }, press.id)
      : null;
    cancelPress();
    if (wasActive) {
      suppressClickUntilRef.current = Date.now() + DROP_CLICK_SUPPRESS_MS;
      const next = resolveDragDrop(ids, press.id, target);
      if (next) onReorder?.(next);
    }
  };

  /** pointercancel (scroll takeover, OS gesture, call): abandon the
   *  drag. It must NEVER emit a reorder. */
  const onGripPointerCancel = (event: PointerEvent) => {
    const press = pressRef.current;
    if (!press || event.pointerId !== press.pointerId) return;
    const wasActive = press.active;
    cancelPress();
    if (wasActive) {
      suppressClickUntilRef.current = Date.now() + DROP_CLICK_SUPPRESS_MS;
    }
  };

  if (cards.length === 0) {
    return <div ref={trapRootRef} className="vp-anim-panel-in vp-l5-empty">No sections yet — add a {defaults.defaultKind} to start the board.</div>;
  }

  return (
    <div ref={trapRootRef} className="vp-panel-shell vp-anim-panel-in vp-l5-board">
      {onGoalChange && !readOnly ? (
        <GoalEditor
          currentWords={words} goalWords={goalWords} docType={docType}
          onGoalChange={onGoalChange}
          deadlineMs={props.goalDeadlineMs} nowMs={props.nowMs}
          writingDays={props.writingDays}
          dailyGoalWords={props.dailyGoalWords}
          sessionGoalWords={props.sessionGoalWords}
          sessionStartWords={props.sessionStartWords}
        />
      ) : progress && (
        <div className="vp-l5-goal">
          <div className="vp-l5-goal-track" role="progressbar"
            aria-label="Word goal progress" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={progress.percent} aria-valuetext={progress.label}>
            <div className="vp-goal-fill vp-l5-goal-fill" style={{ transform: `scaleX(${progress.percent / 100})` }} />
          </div>
          <div className="vp-l5-goal__label">
            {progress.label}{progress.reached ? " · goal reached" : ` · ${progress.remaining.toLocaleString("en-US")} to go`}
          </div>
        </div>
      )}
      {activeDragId && (
        <div className="vp-l5-goal__label" aria-live="polite">
          {`Moving ${cards.find((card) => card.id === activeDragId)?.label ?? "section"} — drag to reorder, release to drop.`}
        </div>
      )}
      <div className="vp-l5-board__grid" role="list" aria-label={`${defaults.label} board`}>
        {cards.map((card, i) => {
          const badges = entityBadges?.get(card.id) ?? [];
          const unit = card.barCount === 1 ? defaults.lineUnitSingular : defaults.lineUnitLabel;
          return (
            <article
              key={card.id}
              ref={(element) => {
                if (element) cardRefs.current.set(card.id, element);
                else cardRefs.current.delete(card.id);
              }}
              role="listitem"
              aria-current={selectedId === card.id ? true : undefined}
              aria-label={`${card.label}, ${card.kindLabel}, ${i + 1} of ${cards.length}, ${card.wordCount} words${selectedId === card.id ? ", selected" : ""}`}
              draggable={canMove}
              onDragStart={(e) => {
                setDragId(card.id);
                e.dataTransfer.setData("text/plain", card.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => { if (canMove) { e.preventDefault(); setOverId(card.id); } }}
              onDragLeave={() => setOverId((o) => (o === card.id ? null : o))}
              onDrop={(e) => onDrop(e, card.id)}
              onDragEnd={() => { setDragId(null); setOverId(null); }}
              className={[
                "vp-board-card vp-anim-card-in vp-l5-index-card",
                touchDragId === card.id ? "vp-board-card--dragging" : "",
                overId === card.id && activeDragId !== card.id
                  ? "vp-board-card--drop-target" : "",
              ].filter(Boolean).join(" ")}
              onClick={() => {
                if (isDropClickSuppressed(suppressClickUntilRef.current, Date.now())) return;
                onSelect?.(card.id);
              }}
              style={{
                cursor: onSelect || canMove ? "pointer" : "default",
                opacity: dragId === card.id ? 0.45 : 1,
                transform: touchDragId === card.id ? "scale(1.03)" : undefined,
                boxShadow: touchDragId === card.id
                  ? "0 8px 24px var(--vp-color-shadow, rgba(0,0,0,0.45))" : undefined,
                zIndex: touchDragId === card.id ? 2 : undefined,
                outline: overId === card.id && activeDragId !== card.id
                  ? "2px solid var(--vp-color-accent, #e8b34b)"
                  : selectedId === card.id ? "2px solid var(--vp-color-accent, #e8b34b)" : "none",
                outlineOffset: -2,
                "--vp-i": i,
                "--vp-spine": card.spineColor,
              } as CSSProperties}
            >
              <span className="vp-l5-spine-band" aria-hidden>
                <span className="vp-g6-type-mark">{card.iconText}</span>
                <span className="vp-g6-spine">
                  {Array.from(
                    { length: Math.min(8, Math.max(1, Math.ceil(card.barCount / 4))) },
                    (_, t) => <i key={t} />,
                  )}
                </span>
              </span>
              <div className="vp-l5-index-card__body">
              <div className="vp-l5-index-card__head">
                <span className="vp-l5-index-card__title">{card.label}</span>
                <span className="vp-l5-stamp">
                  {card.isEmpty ? "Empty" : card.kindLabel}
                </span>
                {selectedId === card.id && (
                  <span className="vp-l5-stamp vp-l5-stamp--ink">Selected</span>
                )}
              </div>
              <div className="vp-l5-index-card__preview">
                {card.isEmpty ? defaults.emptyCardText : card.firstLines.join("\n")}
              </div>
              {badges.length > 0 && (
                <div className="vp-l5-badges" role="group" aria-label={`People and places in ${card.label}: ${badges.join(", ")}`}>
                  {badges.map((name) => <span key={name} className="vp-l5-badge" aria-hidden>{name}</span>)}
                </div>
              )}
              <div className="vp-l5-tally">
                <span>{`${i + 1} of ${cards.length}`}</span>
                <span>{`${card.wordCount.toLocaleString("en-US")} words`}</span>
                <span>{`${card.barCount} ${unit}`}</span>
              </div>
              {(canMove || onSelect) && (
                <div className="vp-l5-move-row">
                  {canMove && (
                    <>
                      <button
                        type="button" className="vp-pressable vp-l5-move-btn vp-l5-grip"
                        aria-label={`Press and hold, then drag to reorder ${card.label}`}
                        onPointerDown={(e) => onGripPointerDown(e, card.id)}
                        onPointerMove={onGripPointerMove}
                        onPointerUp={onGripPointerEnd}
                        onPointerCancel={onGripPointerCancel}
                        onContextMenu={(e) => e.preventDefault()}
                        onClick={(e) => e.stopPropagation()}
                      ><span aria-hidden>⠿</span> Drag</button>
                      <button
                        type="button" className="vp-pressable vp-l5-move-btn" disabled={i === 0}
                        aria-label={i === 0 ? `${card.label} is already first` : `Move ${card.label} earlier`}
                        onClick={(e) => { e.stopPropagation(); emit(moveId(ids, card.id, -1)); }}
                      ><span aria-hidden>←</span> Earlier</button>
                      <button
                        type="button" className="vp-pressable vp-l5-move-btn" disabled={i === cards.length - 1}
                        aria-label={i === cards.length - 1 ? `${card.label} is already last` : `Move ${card.label} later`}
                        onClick={(e) => { e.stopPropagation(); emit(moveId(ids, card.id, 1)); }}
                      >Later <span aria-hidden>→</span></button>
                    </>
                  )}
                  {onSelect && (
                    <button
                      type="button" className="vp-pressable vp-l5-move-btn"
                      aria-label={`Open ${card.label}`}
                      onClick={(e) => { e.stopPropagation(); onSelect(card.id); }}
                    >Open</button>
                  )}
                </div>
              )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default BoardView;
