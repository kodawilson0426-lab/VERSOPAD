// Shared chrome for the S6 creative panels (History / Clipboard /
// Inbox): self-contained inline styles over the --vp-* design tokens
// (with fallbacks, same pattern as CommandPalette/PresentationView),
// so coordinators can drop a panel into any sheet or screen without
// shared stylesheet edits. Original code, no external assets.

import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
  faint: "var(--vp-color-faint, #6d7284)",
  accent: "var(--vp-color-accent, #e8b34b)",
  accentStrong: "var(--vp-color-accent-strong, #f2c66d)",
  onAccent: "var(--vp-color-on-accent, #211806)",
  accentSoft: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
  danger: "var(--vp-color-danger, #f0716b)",
  dangerSoft: "var(--vp-color-danger-soft, rgba(240,113,107,0.13))",
  success: "var(--vp-color-success, #7bc47f)",
};

const c = panelColors;

export const panelStyles = {
  root: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    color: c.text,
    fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
    boxSizing: "border-box",
    minWidth: 0,
  } satisfies CSSProperties,
  header: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
  } satisfies CSSProperties,
  title: {
    margin: 0,
    fontSize: "var(--vp-text-lg, 1.25rem)",
    fontWeight: 650,
    lineHeight: 1.25,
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
  } satisfies CSSProperties,
  select: {
    minHeight: 44,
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
    minHeight: 40,
    padding: "8px 14px",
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
    minHeight: 36,
    padding: "6px 12px",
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
        whiteSpace: "nowrap",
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
