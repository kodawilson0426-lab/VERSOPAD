import { Component, useEffect, useRef, type ReactNode } from "react";

/*
 * VersoPad error boundary (lane L1, wave 5; follow-up from
 * docs/lanes/K4-perf.md: no boundary existed anywhere, so a lazy
 * chunk failure or a render throw blanked the surface).
 *
 * Contract:
 * - Catches render throws and React.lazy chunk-load rejections from
 *   everything below it. It does NOT catch event-handler, async, or
 *   effect errors — those still need their own handling.
 * - Never touches document data: no storage reads/writes, no
 *   autosave calls, no session changes. Recovery is remount only.
 * - Retry clears the boundary and calls onRetry. For a lazy child
 *   the parent MUST recreate the lazy() component in onRetry
 *   (React.lazy caches a rejected loader promise, so remounting the
 *   same lazy component rethrows the same failure forever). App.tsx
 *   does this for the canvas via an attempt counter.
 * - Back (when onBack is given) must navigate away so this boundary
 *   unmounts; the error state is deliberately not cleared first, or
 *   the crashing child would remount and throw again.
 * - Changing resetKey clears a caught error (e.g. a different
 *   document opened under the same boundary).
 * - The collapsed technical detail is sanitized: quoted text, URLs,
 *   file paths, and long tokens are stripped so document content
 *   that ended up inside an error message is not shown.
 */

export type ErrorKind = "chunk-load" | "render";
export type ErrorContext = "library" | "canvas" | "panel";

const CHUNK_MESSAGE =
  /loading chunk|chunkloaderror|failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|dynamically imported module/i;

/** Classify a caught value: lazy-chunk load failure vs render throw. */
export function classifyError(error: unknown): ErrorKind {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === "string"
        ? error
        : "";
  return CHUNK_MESSAGE.test(message) ? "chunk-load" : "render";
}

/**
 * One-line, display-safe detail for the collapsed disclosure.
 * Strips anything that could carry private writing: quoted strings,
 * URLs, file paths, e-mail-like tokens, and long opaque tokens.
 * Only the first line of the message is ever used.
 */
export function sanitizeErrorDetail(error: unknown): string {
  if (!(error instanceof Error)) return "Unknown error";
  const name = /^[A-Za-z][A-Za-z0-9]*$/.test(error.name)
    ? error.name
    : "Error";
  const firstLine = (error.message ?? "").split(/\r?\n/, 1)[0] ?? "";
  const cleaned = firstLine
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/(?:[A-Za-z]:)?(?:\/[\w.@-]+)+\/?/g, "[path]")
    .replace(/"[^"]*"|'[^']*'|`[^`]*`/g, "…")
    .replace(/\S+@\S+/g, "[address]")
    .replace(/[A-Za-z0-9+/=_-]{25,}/g, "[token]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240)
    .trim();
  return cleaned ? `${name}: ${cleaned}` : name;
}

export interface ErrorCopy {
  title: string;
  body: string;
}

/**
 * Honest copy per surface and failure kind. It never promises that
 * unsaved keystrokes survived — only that VersoPad deleted or
 * overwrote nothing and autosaved work is still saved.
 */
export function errorCopy(kind: ErrorKind, context: ErrorContext): ErrorCopy {
  const saved =
    "VersoPad didn't delete or overwrite anything. Work that was already autosaved is still saved; anything typed in the last moment before this happened may not be.";
  if (context === "library") {
    return kind === "chunk-load"
      ? {
          title: "Your library couldn't load",
          body: `A part of VersoPad failed to load, so the library can't be shown right now. ${saved}`,
        }
      : {
          title: "Your library hit a problem",
          body: `Something went wrong while showing your library. ${saved}`,
        };
  }
  if (context === "canvas") {
    return kind === "chunk-load"
      ? {
          title: "This document couldn't open",
          body: `A part of VersoPad failed to load. ${saved} Try again, or go back to your library.`,
        }
      : {
          title: "This document hit a problem",
          body: `Something went wrong while showing this document. ${saved} Try again, or go back to your library.`,
        };
  }
  return kind === "chunk-load"
    ? {
        title: "This part of VersoPad couldn't load",
        body: `A part of VersoPad failed to load. ${saved}`,
      }
    : {
        title: "This part of VersoPad hit a problem",
        body: `Something went wrong here. ${saved}`,
      };
}

export interface ErrorFallbackProps {
  error: unknown;
  context?: ErrorContext;
  onRetry?: () => void;
  onBack?: () => void;
  backLabel?: string;
}

/**
 * The fallback surface itself (exported for SSR tests and reuse).
 * Graphite/amber via the shared design tokens and vp-state/vp-btn
 * classes; no animation of its own, so reduced-motion needs no
 * special case beyond the global transition gate. Buttons wrap so
 * the actions stay reachable at phone width.
 */
export function ErrorFallback({
  error,
  context = "panel",
  onRetry,
  onBack,
  backLabel = "Back to library",
}: ErrorFallbackProps) {
  const copy = errorCopy(classifyError(error), context);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  // Move focus to the heading so keyboard/switch users land on the
  // explanation instead of a vanished control.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="vp-screen" aria-label="Something went wrong">
      <div className="vp-state" role="alert">
        <h1
          className="vp-state__title"
          tabIndex={-1}
          ref={headingRef}
          style={{ outline: "none" }}
        >
          {copy.title}
        </h1>
        <p className="vp-state__body">{copy.body}</p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--vp-space-3)",
            justifyContent: "center",
            maxWidth: "100%",
          }}
        >
          {onRetry ? (
            <button
              type="button"
              className="vp-btn vp-btn--primary"
              onClick={onRetry}
            >
              Try again
            </button>
          ) : null}
          {onBack ? (
            <button type="button" className="vp-btn" onClick={onBack}>
              {backLabel}
            </button>
          ) : null}
        </div>
        <details
          style={{
            maxWidth: "min(26rem, 100%)",
            fontSize: "var(--vp-text-xs)",
            color: "var(--vp-color-faint)",
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              minHeight: "var(--vp-touch-target)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            Technical detail
          </summary>
          <p style={{ margin: 0, overflowWrap: "anywhere" }}>
            {sanitizeErrorDetail(error)}
          </p>
        </details>
      </div>
    </main>
  );
}

export interface ErrorBoundaryProps {
  children: ReactNode;
  context?: ErrorContext;
  /** Called after the boundary clears, to remount/recreate children. */
  onRetry?: () => void;
  /** Must navigate away (unmount this boundary); see contract above. */
  onBack?: () => void;
  backLabel?: string;
  /** Changing this value clears a caught error. */
  resetKey?: string | number;
  /** Notified with the classified kind when an error is caught. */
  onError?: (kind: ErrorKind) => void;
}

interface ErrorBoundaryState {
  error: unknown;
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null, hasError: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error, hasError: true };
  }

  componentDidCatch(error: unknown): void {
    // Deliberately no console logging of the raw error: React has
    // already reported it, and the message may contain writing.
    this.props.onError?.(classifyError(error));
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ error: null, hasError: false });
    }
  }

  private handleRetry = (): void => {
    this.setState({ error: null, hasError: false });
    this.props.onRetry?.();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <ErrorFallback
        error={this.state.error}
        context={this.props.context}
        onRetry={this.handleRetry}
        onBack={this.props.onBack}
        backLabel={this.props.backLabel}
      />
    );
  }
}
