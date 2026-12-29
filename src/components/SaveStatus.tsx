import { formatClockTime } from "./format";

export type SaveState = "saved" | "unsaved" | "saving" | "error";

interface SaveStatusProps {
  state: SaveState;
  lastSavedAt: number | null;
  onRetry: () => void;
}

export function SaveStatus({ state, lastSavedAt, onRetry }: SaveStatusProps) {
  const label =
    state === "saving"
      ? "Saving…"
      : state === "unsaved"
        ? "Unsaved changes"
        : state === "error"
          ? "Save failed"
          : "Saved";
  return (
    <span
      className={`vp-save-status vp-save-status--stamp vp-save-status--${state}`}
      role="status"
      aria-live="polite"
      aria-label={
        state === "saved" && lastSavedAt
          ? `${label} at ${formatClockTime(lastSavedAt)}`
          : label
      }
      style={{ minWidth: 0, maxWidth: "min(52vw, 320px)" }}
    >
      <span className="vp-save-status__dot" aria-hidden={true} />
      <span
        className="vp-save-status__text"
        style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}
      >
        {label}
        {state === "saved" && lastSavedAt ? (
          <span className="vp-save-status__text--saved-time">
            {" "}
            {formatClockTime(lastSavedAt)}
          </span>
        ) : null}
      </span>
      {state === "error" && (
        <button
          type="button"
          className="vp-save-status__retry"
          onClick={onRetry}
          style={{ minHeight: 48, minWidth: 48, flexShrink: 0 }}
        >
          Retry
        </button>
      )}
    </span>
  );
}
