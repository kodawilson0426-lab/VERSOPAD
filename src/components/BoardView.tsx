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
 * Styling: inline styles over design tokens (var(--vp-*) with fallbacks)
 * so the component works before/without a board stylesheet. No assets.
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

const c = {
  surface: "var(--vp-color-surface, #17181d)",
  raised: "var(--vp-color-surface-raised, #1f2129)",
  border: "var(--vp-color-border, #2b2e38)",
  text: "var(--vp-color-text, #eceef4)",
  muted: "var(--vp-color-muted, #9ba1b1)",
  accent: "var(--vp-color-accent, #e8b34b)",
  accentSoft: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
  danger: "var(--vp-color-danger, #f0716b)",
};

const styles: Record<string, CSSProperties> = {
  root: {
    display: "flex", flexDirection: "column", gap: 12, color: c.text,
    fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.5,
  },
  grid: {
    display: "grid", gap: 10, minWidth: 0,
    // G10: never wider than the container (320px phones, split-screen,
    // foldable cover); column floor grows via token on larger screens.
    gridTemplateColumns:
      "repeat(auto-fill, minmax(min(100%, var(--vp-card-min-width, 10rem)), 1fr))",
  },
  card: {
    position: "relative", background: c.surface, border: `1px solid ${c.border}`,
    borderRadius: "var(--vp-radius-md, 12px)", padding: "10px 12px 10px 16px",
    cursor: "pointer", minHeight: 108, display: "flex", flexDirection: "column", gap: 6,
  },
  spine: {
    position: "absolute", left: 0, top: 0, bottom: 0, width: 5,
    borderRadius: "12px 0 0 12px",
  },
  head: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  icon: {
    fontSize: "var(--vp-text-xs, 0.75rem)", lineHeight: 1.45, fontWeight: 700,
    letterSpacing: "0.04em",
    background: c.raised, border: `1px solid ${c.border}`,
    borderRadius: 6, padding: "2px 6px", color: c.muted, flexShrink: 0,
  },
  label: {
    fontWeight: 600, fontSize: "var(--vp-text-base, 1rem)", lineHeight: 1.45,
    overflowWrap: "anywhere",
  },
  selectedTag: {
    fontSize: "var(--vp-text-xs, 0.75rem)", lineHeight: 1.45, fontWeight: 700,
    background: c.accentSoft, color: c.accent, border: `1px solid ${c.accent}`,
    borderRadius: 999, padding: "2px 8px",
  },
  kind: {
    fontSize: "var(--vp-text-xs, 0.75rem)", lineHeight: 1.45, color: c.muted,
    textTransform: "uppercase", letterSpacing: "0.06em",
  },
  preview: {
    fontSize: "var(--vp-text-sm, 0.875rem)", color: c.muted, lineHeight: 1.5, flex: 1,
    display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden",
  },
  counts: {
    fontSize: "var(--vp-text-xs, 0.75rem)", lineHeight: 1.45, color: c.muted,
    display: "flex", gap: 8, flexWrap: "wrap",
  },
  badges: { display: "flex", gap: 6, flexWrap: "wrap" },
  badge: {
    fontSize: "var(--vp-text-xs, 0.75rem)", lineHeight: 1.45,
    background: c.accentSoft, color: c.accent,
    borderRadius: 999, padding: "2px 8px",
  },
  moveRow: { display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" },
  moveBtn: {
    minWidth: 48, minHeight: 48, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, cursor: "pointer",
    fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.45, fontWeight: 600,
    padding: "8px 12px", display: "inline-flex", alignItems: "center",
    justifyContent: "center", gap: 6,
  },
  goalTrack: { height: 8, borderRadius: 999, background: c.raised, overflow: "hidden" },
  goalFill: { height: "100%", width: "100%", background: c.accent, borderRadius: 999 },
  goalLabel: {
    fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.5, color: c.muted,
  },
  goalHeading: {
    fontSize: "var(--vp-text-base, 1rem)", lineHeight: 1.45, fontWeight: 700,
    color: c.text,
  },
  fieldLabel: {
    fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.45, fontWeight: 600,
    color: c.text,
  },
  empty: {
    color: c.muted, fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.5,
    padding: "16px 4px",
  },
  grip: {
    minWidth: 48, minHeight: 48, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, cursor: "grab",
    fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.45, fontWeight: 600,
    padding: "8px 12px", display: "inline-flex", alignItems: "center",
    justifyContent: "center", gap: 6,
    // Only the grip blocks scrolling; the rest of the card scrolls the board.
    touchAction: "none", userSelect: "none", WebkitUserSelect: "none",
  },
  chipRow: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" },
  chip: {
    minWidth: 48, minHeight: 48, borderRadius: 999, border: `1px solid ${c.border}`,
    background: c.raised, color: c.text, padding: "8px 14px",
    fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.45, cursor: "pointer",
  },
  chipActive: { background: c.accentSoft, borderColor: c.accent, color: c.accent },
  goalInput: {
    width: "min(160px, 100%)", minHeight: 48, borderRadius: 8, border: `1px solid ${c.border}`,
    background: c.surface, color: c.text, padding: "6px 10px", fontSize: "1rem", lineHeight: 1.45, minWidth: 0,
  },
  error: {
    color: c.danger, fontSize: "var(--vp-text-sm, 0.875rem)", lineHeight: 1.5,
  },
};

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
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={styles.goalHeading}>Word goal</div>
      {progress ? (
        <>
          <div style={styles.goalTrack} role="progressbar"
            aria-label="Word goal progress" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={progress.percent} aria-valuetext={progress.label}>
            <div className="vp-goal-fill" style={{ ...styles.goalFill, transform: `scaleX(${progress.percent / 100})` }} />
          </div>
          <div style={styles.goalLabel}>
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
        <div style={styles.goalLabel}>
          No word goal set · {currentWords.toLocaleString("en-US")} words so far
        </div>
      )}
      {(daily || streak || session) && (
        <div style={styles.goalLabel}>
          {daily && <div>{`${daily.label} · ${daily.streak.label}`}</div>}
          {streak && streak.activeDays > 0 && (
            <div>{`${streak.label} · ${streak.wordsLast7Days.toLocaleString("en-US")} words in the last 7 days`}</div>
          )}
          {session && <div>{session.label}</div>}
        </div>
      )}
      {!readOnly && (
        <>
          <div style={styles.fieldLabel}>Word goal presets (words)</div>
          <div style={styles.chipRow} role="group" aria-label="Word goal presets">
            {presets.map((preset) => (
              <button key={preset} type="button" className="vp-pressable" aria-pressed={goalWords === preset}
                aria-label={`${preset.toLocaleString("en-US")} words${goalWords === preset ? ", selected — tap to clear" : ""}`}
                style={{ ...styles.chip, ...(goalWords === preset ? styles.chipActive : {}) }}
                onClick={() => onGoalChange(goalWords === preset ? null : preset)}>
                {preset.toLocaleString("en-US")}
              </button>
            ))}
            {goalWords != null && (
              <button type="button" className="vp-pressable" style={styles.chip}
                onClick={() => onGoalChange(null)}>Clear goal</button>
            )}
          </div>
          <label style={styles.fieldLabel} htmlFor={customInputId}>
            Custom word goal (words)
          </label>
          <div style={styles.chipRow}>
            <input id={customInputId} style={styles.goalInput} inputMode="numeric" value={custom}
              placeholder="e.g. 5,000"
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") applyCustom(); }} />
            <button type="button" className="vp-pressable" style={styles.chip} onClick={applyCustom}>
              Set goal
            </button>
            {error && <span style={styles.error} role="alert">{error}</span>}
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
    return <div ref={trapRootRef} className="vp-anim-panel-in" style={styles.empty}>No sections yet — add a {defaults.defaultKind} to start the board.</div>;
  }

  return (
    <div ref={trapRootRef} className="vp-panel-shell vp-anim-panel-in" style={styles.root}>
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
        <div>
          <div style={styles.goalTrack} role="progressbar"
            aria-label="Word goal progress" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={progress.percent} aria-valuetext={progress.label}>
            <div className="vp-goal-fill" style={{ ...styles.goalFill, transform: `scaleX(${progress.percent / 100})` }} />
          </div>
          <div style={styles.goalLabel}>
            {progress.label}{progress.reached ? " · goal reached" : ` · ${progress.remaining.toLocaleString("en-US")} to go`}
          </div>
        </div>
      )}
      {activeDragId && (
        <div style={styles.goalLabel} aria-live="polite">
          {`Moving ${cards.find((card) => card.id === activeDragId)?.label ?? "section"} — drag to reorder, release to drop.`}
        </div>
      )}
      <div style={styles.grid} role="list" aria-label={`${defaults.label} board`}>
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
                "vp-board-card vp-anim-card-in",
                touchDragId === card.id ? "vp-board-card--dragging" : "",
                overId === card.id && activeDragId !== card.id
                  ? "vp-board-card--drop-target" : "",
              ].filter(Boolean).join(" ")}
              onClick={() => {
                if (isDropClickSuppressed(suppressClickUntilRef.current, Date.now())) return;
                onSelect?.(card.id);
              }}
              style={{
                ...styles.card,
                cursor: onSelect || canMove ? "pointer" : "default",
                opacity: dragId === card.id ? 0.45 : 1,
                transform: touchDragId === card.id ? "scale(1.03)" : undefined,
                boxShadow: touchDragId === card.id
                  ? "0 8px 24px var(--vp-color-shadow, rgba(0,0,0,0.45))" : undefined,
                zIndex: touchDragId === card.id ? 2 : undefined,
                outline: overId === card.id && activeDragId !== card.id
                  ? `2px solid ${c.accent}`
                  : selectedId === card.id ? `2px solid ${c.accent}` : "none",
                outlineOffset: -2,
                "--vp-i": i,
              } as CSSProperties}
            >
              <div className={selectedId === card.id ? "vp-spine-glow" : undefined} style={{ ...styles.spine, background: card.spineColor }} aria-hidden />
              <div style={styles.head}>
                <span style={styles.icon} aria-hidden>{card.iconText}</span>
                <span style={styles.label}>{card.label}</span>
                {selectedId === card.id && (
                  <span style={styles.selectedTag}>Selected</span>
                )}
              </div>
              <div style={styles.kind}>{card.kindLabel}</div>
              <div style={styles.preview}>
                {card.isEmpty ? defaults.emptyCardText : card.firstLines.join("\n")}
              </div>
              {badges.length > 0 && (
                <div style={styles.badges} role="group" aria-label={`People and places in ${card.label}: ${badges.join(", ")}`}>
                  {badges.map((name) => <span key={name} style={styles.badge} aria-hidden>{name}</span>)}
                </div>
              )}
              <div style={styles.counts}>
                <span>{`${i + 1} of ${cards.length}`}</span>
                <span>{`${card.wordCount.toLocaleString("en-US")} words`}</span>
                <span>{`${card.barCount} ${unit}`}</span>
              </div>
              {(canMove || onSelect) && (
                <div style={styles.moveRow}>
                  {canMove && (
                    <>
                      <button
                        type="button" className="vp-pressable" style={styles.grip}
                        aria-label={`Press and hold, then drag to reorder ${card.label}`}
                        onPointerDown={(e) => onGripPointerDown(e, card.id)}
                        onPointerMove={onGripPointerMove}
                        onPointerUp={onGripPointerEnd}
                        onPointerCancel={onGripPointerCancel}
                        onContextMenu={(e) => e.preventDefault()}
                        onClick={(e) => e.stopPropagation()}
                      ><span aria-hidden>⠿</span> Drag</button>
                      <button
                        type="button" className="vp-pressable" style={styles.moveBtn} disabled={i === 0}
                        aria-label={i === 0 ? `${card.label} is already first` : `Move ${card.label} earlier`}
                        onClick={(e) => { e.stopPropagation(); emit(moveId(ids, card.id, -1)); }}
                      ><span aria-hidden>←</span> Earlier</button>
                      <button
                        type="button" className="vp-pressable" style={styles.moveBtn} disabled={i === cards.length - 1}
                        aria-label={i === cards.length - 1 ? `${card.label} is already last` : `Move ${card.label} later`}
                        onClick={(e) => { e.stopPropagation(); emit(moveId(ids, card.id, 1)); }}
                      >Later <span aria-hidden>→</span></button>
                    </>
                  )}
                  {onSelect && (
                    <button
                      type="button" className="vp-pressable" style={styles.moveBtn}
                      aria-label={`Open ${card.label}`}
                      onClick={(e) => { e.stopPropagation(); onSelect(card.id); }}
                    >Open</button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default BoardView;
