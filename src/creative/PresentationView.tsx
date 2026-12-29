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

const chromeButtonStyle: CSSProperties = {
  background: "transparent",
  color: "var(--vp-color-muted, #9ba1b1)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  borderRadius: "var(--vp-radius-full, 999px)",
  minHeight: 44,
  minWidth: 44,
  padding: "6px 14px",
  transition:
    "background var(--vp-motion-fast, 140ms ease), color var(--vp-motion-fast, 140ms ease)",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  cursor: "pointer",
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
        <div style={{ margin: "auto", textAlign: "center", padding: "24px" }}>
          <p style={{ color: "var(--vp-color-muted, #9ba1b1)" }}>Nothing to present yet.</p>
          <button type="button" style={chromeButtonStyle} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    );
  }

  const progress = presentationProgress(state.index, slideCount);

  return (
    <div style={rootStyle} role="dialog" aria-modal="true" aria-label={`Presenting ${presentation.title}`}>
      <style>{`@keyframes vp-g11-slide-in{from{transform:translateY(8px);opacity:0}}@media (prefers-reduced-motion: reduce){.vp-g11-slide{animation:none!important}}html[data-vp-motion="reduced"] .vp-g11-slide{animation:none!important}`}</style>
      {/* Progress */}
      <div
        style={{
          height: "3px",
          background: "var(--vp-color-border, #2b2e38)",
          flex: "none",
        }}
        aria-hidden={true}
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
              fontSize: "var(--vp-text-sm, 0.875rem)",
              color: "var(--vp-color-muted, #9ba1b1)",
              overflowWrap: "anywhere",
            }}
          >
            {presentation.title}
          </div>
          <div
            style={{
              fontSize: "var(--vp-text-base, 1rem)",
              fontWeight: 600,
              overflowWrap: "anywhere",
            }}
          >
            {slide.label}
            {slide.partCount > 1 ? (
              <span style={{ color: "var(--vp-color-faint, #6d7284)", fontWeight: 400 }}>
                {" "}
                · {slide.part}/{slide.partCount}
              </span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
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
          Auto-scroll
        </button>
        <button type="button" style={chromeButtonStyle} onClick={onClose} aria-label="Close presentation">
          Done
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
          aria-label="Previous section"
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
          aria-label="Next section"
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
        }}
      >
        <button
          type="button"
          style={chromeButtonStyle}
          disabled={state.index === 0}
          onClick={() => dispatch({ type: "prev" })}
        >
          ← Prev
        </button>
        <div
          style={{
            flex: 1,
            textAlign: "center",
            fontSize: "var(--vp-text-sm, 0.875rem)",
            color: "var(--vp-color-muted, #9ba1b1)",
          }}
          aria-live="polite"
        >
          {state.index + 1} of {slideCount}
        </div>
        <button
          type="button"
          style={chromeButtonStyle}
          disabled={state.index >= slideCount - 1}
          onClick={() => dispatch({ type: "next" })}
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
