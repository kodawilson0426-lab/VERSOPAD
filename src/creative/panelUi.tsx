// Shared chrome for the S6 creative panels (History / Clipboard /
// Inbox): self-contained inline styles over the --vp-* design tokens
// (with fallbacks, same pattern as CommandPalette/PresentationView),
// so coordinators can drop a panel into any sheet or screen without
// shared stylesheet edits. Original code, no external assets.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { panelErrorMessage, type PanelActionResult } from "./panelLogic";
import { AlertIcon, CloseIcon } from "../icons";

export const panelColors = {
  bg: "var(--vp-color-bg, #101114)",
  surface: "var(--vp-color-surface, #17181d)",
  raised: "var(--vp-color-surface-raised, #1f2129)",
  overlay: "var(--vp-color-surface-overlay, #262933)",
  border: "var(--vp-color-border, #2b2e38)",
  borderStrong: "var(--vp-color-border-strong, #3a3e4c)",
  text: "var(--vp-color-text, #eceef4)",
  muted: "var(--vp-color-muted, #9ba1b1)",
  faint: "var(--vp-color-faint, #868da3)",
  accent: "var(--vp-color-accent, #e8b34b)",
  accentStrong: "var(--vp-color-accent-strong, #f2c66d)",
  onAccent: "var(--vp-color-on-accent, #211806)",
  accentSoft: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
  danger: "var(--vp-color-danger, #f0716b)",
  dangerSoft: "var(--vp-color-danger-soft, rgba(240,113,107,0.13))",
  success: "var(--vp-color-success, #7bc47f)",
};

const c = panelColors;

/* ---- G11 phone-fit pure helpers (tested in tests/phone-fit.test.ts) ----
 * CSS px, density-independent: Android WebView reports CSS px already
 * divided by density, so these hold across densities. Font scale is
 * handled by rem-based text + wrapping, never fixed-height text boxes. */
export const TOUCH_TARGET_PX = 44;
/** Panels cap + center on tablet/foldable instead of stretching. */
export const PANEL_MAX_WIDTH_PX = 760;
export const VIEWPORT_CLASSES = [
  { name: "small-phone", width: 320, height: 568 },
  { name: "phone", width: 360, height: 640 },
  { name: "large-phone", width: 412, height: 915 },
  { name: "foldable/small-tablet", width: 600, height: 960 },
  { name: "tablet", width: 800, height: 1280 },
  { name: "landscape-phone", width: 915, height: 412 },
  { name: "landscape-small", width: 640, height: 360 },
] as const;

export function meetsTouchTarget(widthPx: number, heightPx: number): boolean {
  return widthPx >= TOUCH_TARGET_PX && heightPx >= TOUCH_TARGET_PX;
}
/** Content width for a panel given viewport + horizontal padding. */
export function panelContentWidthPx(viewportWidthPx: number, paddingPx = 32): number {
  if (!Number.isFinite(viewportWidthPx) || viewportWidthPx <= 0) return 0;
  return Math.max(0, Math.min(viewportWidthPx, PANEL_MAX_WIDTH_PX) - paddingPx);
}
/**
 * Max sheet/palette height: fraction of the *visible* height (keyboard
 * already subtracted by caller / --app-height), never taller than the
 * visible area minus safe margins, never negative. Landscape/keyboard
 * heights (~200-412px) still leave a usable, scrollable panel.
 */
export function clampPanelHeightPx(
  visibleHeightPx: number,
  fraction = 0.88,
  marginPx = 24,
): number {
  if (!Number.isFinite(visibleHeightPx) || visibleHeightPx <= 0) return 0;
  const f = Math.min(1, Math.max(0.1, fraction));
  return Math.max(0, Math.min(visibleHeightPx * f, visibleHeightPx - marginPx));
}
export function isLandscape(widthPx: number, heightPx: number): boolean {
  return widthPx > heightPx;
}
/** Journal calendar cell width: 7 columns, gaps, card+page padding. */
export function calendarCellWidthPx(viewportWidthPx: number): number {
  const inner = panelContentWidthPx(viewportWidthPx, 32) - 32; // card padding
  return Math.max(0, (inner - 6 * 4) / 7);
}
/** Presentation body font: clamp() mirror, readable 320px -> tablet. */
export function presentationFontPx(viewportWidthPx: number): number {
  if (!Number.isFinite(viewportWidthPx) || viewportWidthPx <= 0) return 20;
  return Math.min(28, Math.max(20, viewportWidthPx * 0.045));
}

export const panelStyles = {
  root: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    color: c.text,
    fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
    boxSizing: "border-box",
    minWidth: 0,
    width: "100%",
    maxWidth: "var(--vp-content-max-width, 760px)",
    marginInline: "auto",
    overflowWrap: "anywhere",
    paddingBottom: "env(safe-area-inset-bottom, 0px)",
  } satisfies CSSProperties,
  header: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    flexWrap: "wrap",
    minWidth: 0,
  } satisfies CSSProperties,
  title: {
    margin: 0,
    fontSize: "var(--vp-text-lg, 1.25rem)",
    fontWeight: 650,
    lineHeight: 1.25,
    overflowWrap: "anywhere",
  } satisfies CSSProperties,
  subtitle: {
    margin: "2px 0 0",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    color: c.muted,
    lineHeight: 1.45,
  } satisfies CSSProperties,
  card: {
    background: c.surface,
    border: `1px solid ${c.border}`,
    borderRadius: "var(--vp-radius-md, 12px)",
    padding: "12px 14px",
    display: "flex",
    flexDirection: "column",
    gap: 8,
    minWidth: 0,
  } satisfies CSSProperties,
  input: {
    width: "100%",
    boxSizing: "border-box",
    minHeight: 44,
    padding: "10px 12px",
    fontSize: "var(--vp-text-base, 1rem)",
    fontFamily: "inherit",
    color: c.text,
    background: c.raised,
    border: `1px solid ${c.border}`,
    borderRadius: "var(--vp-radius-sm, 8px)",
    outline: "none",
  } satisfies CSSProperties,
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    fontSize: "var(--vp-text-base, 1rem)",
    fontFamily: "inherit",
    lineHeight: 1.5,
    color: c.text,
    background: c.raised,
    border: `1px solid ${c.border}`,
    borderRadius: "var(--vp-radius-sm, 8px)",
    outline: "none",
    resize: "vertical",
    minHeight: 44,
    maxHeight: "40dvh",
  } satisfies CSSProperties,
  select: {
    minHeight: 44,
    maxWidth: "100%",
    minWidth: 0,
    flex: "1 1 140px",
    padding: "8px 10px",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    fontFamily: "inherit",
    color: c.text,
    background: c.raised,
    border: `1px solid ${c.border}`,
    borderRadius: "var(--vp-radius-sm, 8px)",
  } satisfies CSSProperties,
  label: {
    display: "block",
    fontSize: "var(--vp-text-xs, 0.75rem)",
    fontWeight: 600,
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    color: c.faint,
    marginBottom: 6,
  } satisfies CSSProperties,
  meta: {
    fontSize: "var(--vp-text-xs, 0.75rem)",
    color: c.muted,
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    alignItems: "center",
  } satisfies CSSProperties,
  bodyText: {
    margin: 0,
    fontSize: "var(--vp-text-base, 1rem)",
    lineHeight: 1.55,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  } satisfies CSSProperties,
  row: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    alignItems: "center",
  } satisfies CSSProperties,
  empty: {
    color: c.muted,
    fontSize: "var(--vp-text-sm, 0.875rem)",
    lineHeight: 1.55,
    padding: "18px 14px",
    border: `1px dashed ${c.borderStrong}`,
    borderRadius: "var(--vp-radius-md, 12px)",
    textAlign: "center",
  } satisfies CSSProperties,
  confirmBox: {
    background: c.accentSoft,
    border: `1px solid ${c.accent}`,
    borderRadius: "var(--vp-radius-md, 12px)",
    padding: "12px 14px",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  } satisfies CSSProperties,
  error: {
    margin: 0,
    fontSize: "var(--vp-text-sm, 0.875rem)",
    lineHeight: 1.5,
    color: c.danger,
    background: c.dangerSoft,
    border: `1px solid ${c.danger}`,
    borderRadius: "var(--vp-radius-sm, 8px)",
    padding: "10px 12px",
  } satisfies CSSProperties,
  feedback: {
    margin: 0,
    fontSize: "var(--vp-text-sm, 0.875rem)",
    color: c.success,
  } satisfies CSSProperties,
};

export type PanelButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export function panelButtonStyle(
  variant: PanelButtonVariant,
  disabled: boolean,
): CSSProperties {
  const base: CSSProperties = {
    minHeight: TOUCH_TARGET_PX,
    minWidth: TOUCH_TARGET_PX,
    padding: "8px 14px",
    overflowWrap: "anywhere",
    transition:
      "background var(--vp-motion-fast, 140ms ease), opacity var(--vp-motion-fast, 140ms ease), transform var(--vp-motion-fast, 140ms ease)",
    borderRadius: "var(--vp-radius-full, 999px)",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    fontFamily: "inherit",
    fontWeight: 600,
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.5 : 1,
  };
  switch (variant) {
    case "primary":
      return { ...base, background: c.accent, color: c.onAccent, border: `1px solid ${c.accent}` };
    case "danger":
      return { ...base, background: "transparent", color: c.danger, border: `1px solid ${c.danger}` };
    case "ghost":
      return { ...base, background: "transparent", color: c.muted, border: "1px solid transparent" };
    default:
      return { ...base, background: c.raised, color: c.text, border: `1px solid ${c.borderStrong}` };
  }
}

export function PanelButton({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
  ariaLabel,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: PanelButtonVariant;
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      style={panelButtonStyle(variant, disabled)}
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function chipStyle(active: boolean): CSSProperties {
  return {
    minHeight: TOUCH_TARGET_PX,
    minWidth: TOUCH_TARGET_PX,
    padding: "6px 12px",
    overflowWrap: "anywhere",
    transition:
      "background var(--vp-motion-fast, 140ms ease), color var(--vp-motion-fast, 140ms ease)",
    borderRadius: "var(--vp-radius-full, 999px)",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    fontFamily: "inherit",
    fontWeight: active ? 650 : 500,
    cursor: "pointer",
    color: active ? c.accentStrong : c.muted,
    background: active ? c.accentSoft : "transparent",
    border: `1px solid ${active ? c.accent : c.border}`,
  };
}

export function FilterChip({
  label,
  active,
  onClick,
  ariaLabel,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      style={chipStyle(active)}
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "accent" | "danger" }) {
  const color = tone === "accent" ? c.accentStrong : tone === "danger" ? c.danger : c.muted;
  return (
    <span
      style={{
        fontSize: "var(--vp-text-xs, 0.75rem)",
        fontWeight: 600,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color,
        background: tone === "accent" ? c.accentSoft : c.raised,
        border: `1px solid ${tone === "accent" ? c.accent : c.border}`,
        borderRadius: "var(--vp-radius-full, 999px)",
        padding: "2px 8px",
        maxWidth: "100%",
        overflowWrap: "anywhere",
      }}
    >
      {children}
    </span>
  );
}

/** Panel heading + optional close button. Panels are embeddable sections, not modals. */
export function PanelHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose?: () => void;
}) {
  return (
    <div style={panelStyles.header}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 style={panelStyles.title}>{title}</h2>
        {subtitle ? <p style={panelStyles.subtitle}>{subtitle}</p> : null}
      </div>
      {onClose ? (
        <button
          type="button"
          aria-label={`Close ${title}`}
          onClick={onClose}
          style={{
            ...panelButtonStyle("ghost", false),
            minWidth: 44,
            minHeight: 44,
            padding: 8,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CloseIcon size={20} />
        </button>
      ) : null}
    </div>
  );
}

/** Plaintext-storage warning for private/journal documents (see panelLogic). */
export function PrivateDocumentWarningBanner({ text }: { text: string }) {
  return (
    <div
      role="note"
      style={{
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
        background: c.dangerSoft,
        border: `1px solid ${c.danger}`,
        borderRadius: "var(--vp-radius-md, 12px)",
        padding: "12px 14px",
        fontSize: "var(--vp-text-sm, 0.875rem)",
        lineHeight: 1.55,
      }}
    >
      <span style={{ color: c.danger, flexShrink: 0, display: "inline-flex", marginTop: 1 }}>
        <AlertIcon size={18} />
      </span>
      <span>{text}</span>
    </div>
  );
}

export function PanelError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" style={panelStyles.error}>
      {message}
    </p>
  );
}

export function PanelFeedback({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="status" aria-live="polite" style={panelStyles.feedback}>
      {message}
    </p>
  );
}

/**
 * Shared async-action state for the panels: one action in flight at a
 * time (ref-guarded against double-taps before re-render), errors
 * surfaced via PanelError with the real message, success feedback via
 * PanelFeedback. Drafts/confirms stay open on failure because the
 * caller's onSuccess (which clears them) only runs after the callback
 * resolves. Callbacks may be sync store writes or async bridge saves.
 */
export function usePanelAction(disabled = false) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const busyRef = useRef(false);

  const run = useCallback(
    async (
      key: string,
      action: () => PanelActionResult,
      onSuccess: () => void,
      failureFallback: string,
    ): Promise<void> => {
      if (disabled || busyRef.current) return;
      busyRef.current = true;
      setBusy(key);
      setError(null);
      setFeedback(null);
      try {
        await action();
        onSuccess();
      } catch (err) {
        setError(panelErrorMessage(err, failureFallback));
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    },
    [disabled],
  );

  return {
    busy,
    error,
    feedback,
    setError,
    setFeedback,
    run,
    anyBusy: disabled || busy !== null,
  };
}

/* ---- H2 dialog focus trap + restore (shared sheet/dialog pattern) ----
 * G13 residual: "Focus trap + focus restore for sheets still missing
 * everywhere." One hook for every modal surface: while active, Tab /
 * Shift+Tab cycle inside the container (focus that somehow escaped is
 * pulled back to the first/last control), Escape is consumed in the
 * capture phase so exactly one layer closes per press (the caller's
 * onEscape decides panel-before-exit ordering), initial focus lands
 * where the caller says, and on close focus returns to whatever was
 * focused before opening — but only when focus would otherwise be
 * lost (still inside the closing container, or on <body>). That guard
 * is what makes sheet-to-sheet swaps safe: if the incoming sheet has
 * already taken focus, the outgoing sheet's cleanup must not steal it
 * back to the invoker behind the modal. Hosts that also restore focus
 * themselves (library/canvas invoker refs, via rAF) stay compatible:
 * they run later and land on the same invoker or their fallback.
 *
 * TalkBack note: this governs keyboard/switch focus order. Touch
 * exploration is bounded by aria-modal on the dialog element itself,
 * which callers keep. */

export const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), ' +
  'select:not([disabled]), textarea:not([disabled]), ' +
  '[tabindex]:not([tabindex="-1"])';

/**
 * Pure trap math: index Tab should move to. `currentIndex` is the
 * focused element's index in the focusable list, or -1 when focus is
 * outside the container (escaped / never entered). Returns -1 when
 * there is nothing to focus. Interior moves return the neighbour;
 * callers may let the browser handle those natively, but routing
 * every Tab through here keeps order deterministic even when the DOM
 * contains positive-tabindex or inert stragglers.
 */
export function nextTrapIndex(
  count: number,
  currentIndex: number,
  shiftKey: boolean,
): number {
  if (!Number.isFinite(count) || count <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= count) {
    return shiftKey ? count - 1 : 0;
  }
  return (currentIndex + (shiftKey ? -1 : 1) + count) % count;
}

/** Focusable descendants, excluding hidden / inert / aria-hidden subtrees. */
export function focusableElementsIn(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.closest('[inert], [aria-hidden="true"]') &&
      el.getClientRects().length > 0,
  );
}

export interface DialogFocusTrapOptions {
  /** Trap only while the dialog is open/mounted as modal. */
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  /**
   * Escape handler, called once per press with the event already
   * consumed (capture + stopPropagation + preventDefault), so no
   * surface underneath also closes. Decide layering here (e.g. close
   * an inner panel first, exit on the next press).
   */
  onEscape: () => void;
  /** Focused on open; defaults to the first focusable in the container. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Return focus to the pre-open element on close. Default true. */
  restoreFocus?: boolean;
}

export function useDialogFocusTrap({
  active,
  containerRef,
  onEscape,
  initialFocusRef,
  restoreFocus = true,
}: DialogFocusTrapOptions): void {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  const initialFocusRefRef = useRef(initialFocusRef);
  initialFocusRefRef.current = initialFocusRef;

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body &&
      !container.contains(document.activeElement)
        ? document.activeElement
        : null;

    const initial =
      initialFocusRefRef.current?.current ?? focusableElementsIn(container)[0];
    initial?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onEscapeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = focusableElementsIn(container);
      if (focusables.length === 0) {
        // Nothing to cycle to: keep focus from escaping to the page
        // behind the modal.
        event.preventDefault();
        return;
      }
      const current = focusables.indexOf(
        document.activeElement as HTMLElement,
      );
      const next = nextTrapIndex(focusables.length, current, event.shiftKey);
      event.preventDefault();
      focusables[next]?.focus();
    };
    // Capture: the modal sees Escape/Tab before any surface beneath it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (!restoreFocus || !previouslyFocused) return;
      const activeElement = document.activeElement;
      const focusWouldBeLost =
        activeElement === null ||
        activeElement === document.body ||
        container.contains(activeElement);
      if (focusWouldBeLost && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
    // containerRef/restoreFocus are stable per surface; re-running on
    // callback identity would re-capture previouslyFocused mid-open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
