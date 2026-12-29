// Presentation mode view (S6 / M7): clean full-screen, one section
// at a time, for reading or performing any document type. Data comes
// from presentation.ts; this component owns only display state
// (current slide, auto-scroll). Keyboard: ←/→/Space/PageUp/PageDown,
// Home/End, A toggles auto-scroll, Esc closes. Tap zones on the left/
// right edges page too. Styling is self-contained via design-token
// CSS variables with fallbacks.

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  type CSSProperties,
} from "react";
import {
  autoScrollOffset,
  initialPresentationState,
  presentationProgress,
  presentationReducer,
  slideDwellMs,
  type Presentation,
  type PresentationAction,
} from "./presentation";

export interface PresentationViewProps {
  presentation: Presentation;
  onClose: () => void;
  initialIndex?: number;
  /** Start with auto-scroll on. Default false. */
  autoScroll?: boolean;
  /** Reading pace for auto-scroll/auto-advance. Default 130 wpm. */
  wordsPerMinute?: number;
  /** Called whenever the visible slide changes (analytics/bookmark). */
  onSlideChange?: (index: number) => void;
}

const rootStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 55,
  background: "var(--vp-color-bg, #101114)",
  color: "var(--vp-color-text, #eceef4)",
  display: "flex",
  flexDirection: "column",
  fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
  boxSizing: "border-box",
  height: "var(--app-height, 100dvh)",
  paddingTop: "env(safe-area-inset-top, 0px)",
  paddingBottom: "env(safe-area-inset-bottom, 0px)",
  paddingLeft: "env(safe-area-inset-left, 0px)",
  paddingRight: "env(safe-area-inset-right, 0px)",
  overflow: "hidden",
};

// Control labels are primary reading matter in performance mode:
// full-strength text colour (not muted), base size, semibold —
// legible at arm's length / on a stand, not just up close.
const chromeButtonStyle: CSSProperties = {
  background: "var(--vp-color-surface-raised, #1f2129)",
  color: "var(--vp-color-text, #eceef4)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  borderRadius: "var(--vp-radius-full, 999px)",
  minHeight: 48,
  minWidth: 48,
  padding: "8px 16px",
  flex: "0 0 auto",
  transition:
    "background var(--vp-motion-fast, 140ms ease), color var(--vp-motion-fast, 140ms ease)",
  fontSize: "var(--vp-text-base, 1rem)",
  fontWeight: 600,
  lineHeight: 1.25,
  cursor: "pointer",
};

// Exit is the one control that must never be hunted for: accent
// outline, bold label, never shrinks or wraps away (header/footer
// sit outside the scrolling slide, so it stays on screen).
const exitButtonStyle: CSSProperties = {
  ...chromeButtonStyle,
  border: "2px solid var(--vp-color-accent, #e8b34b)",
  fontWeight: 700,
};

// Bound header text so a long title/section label cannot grow the
// header and push the exit control off a short landscape screen.
const headerClampStyle: CSSProperties = {
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 2,
  overflow: "hidden",
  overflowWrap: "anywhere",
};

export function PresentationView({
  presentation,
  onClose,
  initialIndex = 0,
  autoScroll = false,
  wordsPerMinute = 130,
  onSlideChange,
}: PresentationViewProps) {
  const slideCount = presentation.slides.length;
  const [state, dispatchRaw] = useReducer(
    (s: ReturnType<typeof initialPresentationState>, action: PresentationAction) =>
      presentationReducer(s, action, slideCount),
    undefined,
    () => ({ ...initialPresentationState(initialIndex), autoScroll }),
  );
  const dispatch = useCallback((action: PresentationAction) => dispatchRaw(action), []);
  const scrollRef = useRef<HTMLDivElement>(null);

  const slide = presentation.slides[Math.min(state.index, Math.max(0, slideCount - 1))];

  useEffect(() => {
    onSlideChange?.(state.index);
  }, [state.index, onSlideChange]);

  // New slide starts at the top.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [state.index]);

  // Auto-scroll: glide through the slide's overflow over its dwell
  // time, then advance. Pauses implicitly when toggled off or when
  // the user pages manually (effect restarts for the new slide).
  useEffect(() => {
    if (!state.autoScroll || !slide) return;
    const el = scrollRef.current;
    if (!el) return;
    const dwell = slideDwellMs(slide, wordsPerMinute);
    const maxOffset = Math.max(0, el.scrollHeight - el.clientHeight);
    const startedAt = performance.now();
    let frame = 0;
    let advanceTimer = 0;
    const tick = (nowMs: number) => {
      const elapsed = nowMs - startedAt;
      el.scrollTop = autoScrollOffset(elapsed, dwell, maxOffset);
      if (elapsed < dwell) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    advanceTimer = window.setTimeout(() => {
      if (state.index < slideCount - 1) dispatch({ type: "next" });
      else dispatch({ type: "setAutoScroll", enabled: false });
    }, dwell + 600);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(advanceTimer);
    };
  }, [state.autoScroll, state.index, slide, slideCount, wordsPerMinute, dispatch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      switch (event.key) {
        case "ArrowRight":
        case "PageDown":
        case " ":
          event.preventDefault();
          dispatch({ type: "next" });
          break;
        case "ArrowLeft":
        case "PageUp":
          event.preventDefault();
          dispatch({ type: "prev" });
          break;
        case "Home":
          event.preventDefault();
          dispatch({ type: "first" });
          break;
        case "End":
          event.preventDefault();
          dispatch({ type: "last" });
          break;
        case "a":
        case "A":
          dispatch({ type: "toggleAutoScroll" });
          break;
        case "Escape":
          event.preventDefault();
          onClose();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, onClose]);

  if (!slide) {
    return (
      <div style={rootStyle} role="dialog" aria-modal="true" aria-label="Presentation">
        <style>{`.vp-presentation-control:focus-visible{outline:3px solid var(--vp-color-accent,#e8b34b);outline-offset:2px}`}</style>
        <div style={{ margin: "auto", textAlign: "center", padding: "24px" }}>
          <p
            style={{
              color: "var(--vp-color-text, #eceef4)",
              fontSize: "var(--vp-text-lg, 1.1875rem)",
              lineHeight: 1.5,
            }}
          >
            Nothing to present yet.
          </p>
          <button
            type="button"
            className="vp-presentation-control"
            style={exitButtonStyle}
            onClick={onClose}
            aria-label="Exit presentation"
          >
            ✕ Exit presentation
          </button>
        </div>
      </div>
    );
  }

  const progress = presentationProgress(state.index, slideCount);

  return (
    <div style={rootStyle} role="dialog" aria-modal="true" aria-label={`Presenting ${presentation.title}`}>
      <style>{`@keyframes vp-g11-slide-in{from{transform:translateY(8px);opacity:0}}@media (prefers-reduced-motion: reduce){.vp-g11-slide{animation:none!important}}html[data-vp-motion="reduced"] .vp-g11-slide{animation:none!important}.vp-presentation-control:focus-visible{outline:3px solid var(--vp-color-accent,#e8b34b);outline-offset:2px}.vp-presentation-control:disabled{opacity:.55;cursor:not-allowed}.vp-presentation-edge:focus-visible{outline:3px solid var(--vp-color-accent,#e8b34b);outline-offset:-3px}@media (max-width:560px){.vp-presentation-counter{order:3;flex:1 1 100%!important}}`}</style>
      {/* Progress */}
      <div
        style={{
          height: "3px",
          background: "var(--vp-color-border, #2b2e38)",
          flex: "none",
        }}
        role="progressbar"
        aria-label="Presentation progress"
        aria-valuemin={1}
        aria-valuemax={slideCount}
        aria-valuenow={state.index + 1}
        aria-valuetext={`Section ${state.index + 1} of ${slideCount}`}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.round(progress * 100)}%`,
            background: "var(--vp-color-accent, #e8b34b)",
            transition: "width var(--vp-motion-med, 220ms ease)",
          }}
        />
      </div>

      {/* Header chrome */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px 12px",
          padding: "8px 16px",
          flex: "none",
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: "1 1 160px", minWidth: 0 }}>
          <div
            style={{
              ...headerClampStyle,
              fontSize: "var(--vp-text-sm, 0.875rem)",
              fontWeight: 600,
              lineHeight: 1.35,
              color: "var(--vp-color-muted, #9ba1b1)",
            }}
          >
            {presentation.title}
          </div>
          <div
            style={{
              ...headerClampStyle,
              fontSize: "var(--vp-text-lg, 1.1875rem)",
              fontWeight: 600,
              lineHeight: 1.35,
            }}
          >
            {slide.label}
            {slide.partCount > 1 ? (
              <span
                style={{
                  color: "var(--vp-color-muted, #9ba1b1)",
                  fontSize: "var(--vp-text-base, 1rem)",
                  fontWeight: 400,
                }}
              >
                {" "}
                · part {slide.part} of {slide.partCount}
              </span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          className="vp-presentation-control"
          style={{
            ...chromeButtonStyle,
            ...(state.autoScroll
              ? {
                  color: "var(--vp-color-on-accent, #211806)",
                  background: "var(--vp-color-accent, #e8b34b)",
                  borderColor: "var(--vp-color-accent, #e8b34b)",
                }
              : {}),
          }}
          aria-pressed={state.autoScroll}
          onClick={() => dispatch({ type: "toggleAutoScroll" })}
        >
          Auto-scroll: {state.autoScroll ? "On" : "Off"}
        </button>
        <button
          type="button"
          className="vp-presentation-control"
          style={exitButtonStyle}
          onClick={onClose}
          aria-label="Exit presentation"
        >
          ✕ Exit
        </button>
      </header>

      {/* Slide body with edge tap zones */}
      <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
        <div
          ref={scrollRef}
          style={{
            position: "absolute",
            inset: 0,
            overflowY: "auto",
            overscrollBehavior: "contain",
            WebkitOverflowScrolling: "touch",
            padding: "clamp(12px, 4dvh, 24px) clamp(16px, 5vw, 20px) 48px",
            boxSizing: "border-box",
          }}
        >
          <div
            key={state.index}
            className="vp-g11-slide"
            style={{
              animation: "vp-g11-slide-in var(--vp-motion-med, 220ms ease)",
              maxWidth: "var(--vp-editor-max-width, 42rem)",
              margin: "0 auto",
              fontFamily: "var(--vp-font-body, Georgia, serif)",
              // vmin keeps landscape (wide, short) from ballooning text.
              fontSize: "clamp(1.25rem, 4.5vmin, 1.75rem)",
              lineHeight: 1.7,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {slide.lines.length > 0 ? slide.lines.join("\n") : " "}
          </div>
        </div>
        <button
          type="button"
          className="vp-presentation-edge"
          aria-label="Previous section"
          title="Previous section"
          disabled={state.index === 0}
          onClick={() => dispatch({ type: "prev" })}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: "max(12%, 44px)",
            background: "transparent",
            border: "none",
            cursor: state.index === 0 ? "default" : "pointer",
          }}
        />
        <button
          type="button"
          className="vp-presentation-edge"
          aria-label="Next section"
          title="Next section"
          disabled={state.index >= slideCount - 1}
          onClick={() => dispatch({ type: "next" })}
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 0,
            width: "max(12%, 44px)",
            background: "transparent",
            border: "none",
            cursor: state.index >= slideCount - 1 ? "default" : "pointer",
          }}
        />
      </div>

      {/* Footer chrome */}
      <footer
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px 12px",
          padding: "8px 16px calc(8px + env(safe-area-inset-bottom, 0px))",
          flex: "none",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <button
          type="button"
          className="vp-presentation-control"
          style={chromeButtonStyle}
          aria-label="Previous section"
          disabled={state.index === 0}
          onClick={() => dispatch({ type: "prev" })}
        >
          ← Previous
        </button>
        <div
          className="vp-presentation-counter"
          style={{
            flex: "1 1 140px",
            minWidth: 0,
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: "var(--vp-text-base, 1rem)",
              fontWeight: 600,
              lineHeight: 1.35,
              fontVariantNumeric: "tabular-nums",
            }}
            aria-live="polite"
          >
            Section {state.index + 1} of {slideCount}
          </div>
          {/* Names the otherwise-invisible edge tap zones. */}
          <div
            style={{
              fontSize: "var(--vp-text-sm, 0.875rem)",
              lineHeight: 1.35,
              color: "var(--vp-color-muted, #9ba1b1)",
            }}
          >
            Tap screen edges or press ← → to move
          </div>
        </div>
        <button
          type="button"
          className="vp-presentation-control"
          style={chromeButtonStyle}
          aria-label="Next section"
          disabled={state.index >= slideCount - 1}
          onClick={() => dispatch({ type: "next" })}
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
