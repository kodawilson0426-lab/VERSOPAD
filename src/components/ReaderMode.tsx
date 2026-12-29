/*
 * VersoPad Reader Mode (lane G9) — clean read-only presentation for any
 * docType. Original component; styling in src/reader/reader.css, all
 * behavior math in src/reader/model.ts (unit-tested).
 *
 * Coordinator contract (full detail in docs/lanes/G9-reader.md):
 *   <ReaderMode document={doc} settings={settings} onExit={close} />
 * - `document` is a ReaderDocumentInput. For a private document the
 *   coordinator must pass already-unlocked plaintext via
 *   `unlockedContent`; without it the reader shows a locked state and
 *   never touches the stored ciphertext fields.
 * - `settings` (lane G8 store value) supplies typography/theme/motion
 *   defaults; reader overrides are local to this mount and reported
 *   through onTypographyChange if the coordinator wants to persist.
 * - The reader is a full-screen overlay (z 45, below sheets). It owns
 *   its scroll container; the coordinator owns mounting/unmounting and
 *   the entry point. Shared focus trap (panelUi): Tab cycles inside,
 *   Escape closes an open panel first and exits on the next press,
 *   focus restores to the invoker on exit.
 *
 * Phone/tablet/foldable fit: layout keys off classifyViewport()
 * (compact <600, medium 600-839, expanded >=840; short-landscape
 * height rules; font-scale-aware effective width). Controls live in a
 * bottom bar — full width on phones, centered and capped on larger
 * screens so they stay one-thumb reachable and never stranded.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  LinesIcon,
  LockIcon,
} from "../icons";
import {
  AUTO_SCROLL_DEFAULT_SPEED,
  AUTO_SCROLL_SPEED_RANGE,
  CHROME_AUTO_HIDE_MS,
  READER_FONT_SIZE_RANGE,
  READER_LINE_HEIGHT_RANGE,
  adjacentSectionIndex,
  advanceAutoScroll,
  buildReaderDocument,
  clampAutoScrollSpeed,
  clampTypography,
  classifyViewport,
  currentSectionIndex,
  isTapGesture,
  mayAutoHideChrome,
  readerDefaultsFor,
  scrollProgress,
  sectionScrollTarget,
  shouldAutoStartAutoScroll,
  stepFontSize,
  stepLineHeight,
  typographyFromSettings,
} from "../reader/model";
import type {
  ReaderBlock,
  ReaderDocumentInput,
  ReaderSection,
  ReaderTheme,
  ReaderTypography,
  ReaderViewport,
} from "../reader/model";
import {
  DEFAULT_SETTINGS,
  effectiveReducedMotion,
  readEnvironment,
} from "../settings";
import type { VersoSettings } from "../settings";
import { focusableElementsIn, useDialogFocusTrap } from "../creative/panelUi";
import { THEME_TOKENS } from "../design/readability";
import "../reader/reader.css";

export interface ReaderModeProps {
  document: ReaderDocumentInput;
  /** Shared settings (defaults for theme/type/motion). */
  settings?: VersoSettings;
  onExit: () => void;
  /** Section to open at (default 0). */
  initialSectionIndex?: number;
  /**
   * Ask the teleprompter to start on open. Reduced motion, locked and
   * empty documents always veto this (see shouldAutoStartAutoScroll).
   */
  autoScrollOnOpen?: boolean;
  /** Local typography overrides, if the coordinator wants to persist. */
  onTypographyChange?: (typography: ReaderTypography) => void;
  className?: string;
}

type ReaderPanel = "none" | "sections" | "type";

const THEME_OPTIONS: ReadonlyArray<{ value: ReaderTheme; label: string }> = [
  { value: "graphite", label: "Graphite" },
  { value: "paper", label: "Paper" },
  { value: "contrast", label: "Contrast" },
];

const DOC_TYPE_LABEL: Record<ReaderDocumentInput["docType"], string> = {
  song: "Song",
  novel: "Novel",
  poem: "Poem",
  screenplay: "Screenplay",
  journal: "Journal",
  general: "Document",
};

function PlayIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5v14l11-7z" fill="currentColor" />
    </svg>
  );
}
function PauseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}
/* Verse-line motif: two lines with the amber V cut (app identity). */
function VerseMotif() {
  return (
    <svg
      className="vp-reader__motif"
      viewBox="0 0 44 14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M2 3h16l4 8 4-8h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 11h12M30 11h12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.45"
      />
    </svg>
  );
}

function useViewport(): ReaderViewport {
  const read = useCallback((): ReaderViewport => {
    if (typeof window === "undefined") return classifyViewport(412, 915);
    // The WebView rem carries the system font scale; recover it so
    // layout decisions use effective (text) width, not raw dp.
    let fontScale = 1;
    try {
      const rootPx = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      if (Number.isFinite(rootPx) && rootPx > 0) fontScale = rootPx / 16;
    } catch {
      fontScale = 1;
    }
    return classifyViewport(window.innerWidth, window.innerHeight, fontScale);
  }, []);
  const [viewport, setViewport] = useState<ReaderViewport>(read);
  useEffect(() => {
    const onResize = () => setViewport(read());
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [read]);
  return viewport;
}

function renderSegments(block: ReaderBlock) {
  return block.lines.map((line, lineIndex) => (
    <span key={lineIndex}>
      {lineIndex > 0 && <br />}
      {line.segments.length === 0
        ? "\u00a0"
        : line.segments.map((segment, segmentIndex) => {
            let node: React.ReactNode = segment.text;
            if (segment.em) node = <em>{node}</em>;
            if (segment.strong) node = <strong>{node}</strong>;
            return <span key={segmentIndex}>{node}</span>;
          })}
    </span>
  ));
}

export function ReaderMode({
  document: input,
  settings = DEFAULT_SETTINGS,
  onExit,
  initialSectionIndex = 0,
  autoScrollOnOpen = false,
  onTypographyChange,
  className,
}: ReaderModeProps) {
  const doc = useMemo(() => buildReaderDocument(input), [input]);
  const defaults = useMemo(() => readerDefaultsFor(doc.docType), [doc.docType]);
  const viewport = useViewport();

  const env = useMemo(() => readEnvironment(), []);
  const reducedMotion = effectiveReducedMotion(settings, env.osReducedMotion);

  const [typography, setTypographyState] = useState<ReaderTypography>(() =>
    typographyFromSettings(settings, env.osDark),
  );
  const typographyOverridden = useRef(false);
  // Follow shared settings until the reader makes a local override.
  useEffect(() => {
    if (!typographyOverridden.current) {
      setTypographyState(typographyFromSettings(settings, env.osDark));
    }
  }, [settings, env.osDark]);

  const setTypography = useCallback(
    (next: ReaderTypography) => {
      typographyOverridden.current = true;
      const clamped = clampTypography(next, typography);
      setTypographyState(clamped);
      onTypographyChange?.(clamped);
    },
    [onTypographyChange, typography],
  );

  const [chromeVisible, setChromeVisible] = useState(true);
  const [panel, setPanel] = useState<ReaderPanel>("none");
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(AUTO_SCROLL_DEFAULT_SPEED);
  const [showBarNumbers, setShowBarNumbers] = useState(defaults.showBarNumbers);
  const [currentSection, setCurrentSection] = useState(
    Math.min(Math.max(0, initialSectionIndex), Math.max(0, doc.sections.length - 1)),
  );
  const [progress, setProgress] = useState(() =>
    scrollProgress(0, 0, 1),
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const sectionsToggleRef = useRef<HTMLButtonElement | null>(null);
  const typeToggleRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);
  const focusWithinChrome = useRef(false);
  const hideTimer = useRef<number | null>(null);
  const pointerStart = useRef<{ x: number; y: number; t: number } | null>(null);
  const playingRef = useRef(false);
  playingRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  /* ------------------------- chrome auto-hide ------------------------ */
  const scheduleAutoHide = useCallback(() => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (
        mayAutoHideChrome({
          panelOpen: panel !== "none",
          focusWithinChrome: focusWithinChrome.current,
          locked: doc.locked,
        })
      ) {
        setChromeVisible(false);
      }
    }, CHROME_AUTO_HIDE_MS);
  }, [panel, doc.locked]);

  const revealChrome = useCallback(() => {
    setChromeVisible(true);
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  useEffect(() => {
    if (chromeVisible) scheduleAutoHide();
    return () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    };
  }, [chromeVisible, scheduleAutoHide]);

  /* --------------------------- scroll state -------------------------- */
  const syncScrollState = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    setProgress(
      scrollProgress(scroller.scrollTop, scroller.scrollHeight, scroller.clientHeight),
    );
    const offsets = sectionRefs.current.map((el) => el?.offsetTop ?? 0);
    const index = currentSectionIndex(offsets, scroller.scrollTop, scroller.clientHeight);
    if (index >= 0) setCurrentSection(index);
  }, []);

  const scrollRaf = useRef<number | null>(null);
  const onScroll = useCallback(() => {
    if (scrollRaf.current !== null) return;
    scrollRaf.current = requestAnimationFrame(() => {
      scrollRaf.current = null;
      syncScrollState();
    });
  }, [syncScrollState]);

  const jumpToSection = useCallback(
    (index: number) => {
      const scroller = scrollRef.current;
      const target = sectionRefs.current[index];
      if (!scroller || !target) return;
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const top = sectionScrollTarget(target.offsetTop, 16, maxScroll);
      scroller.scrollTo({
        top,
        behavior: reducedMotion ? "auto" : "smooth",
      });
      setCurrentSection(index);
    },
    [reducedMotion],
  );

  // Open at the requested section once layout exists.
  const openedAtSection = useRef(false);
  useEffect(() => {
    if (openedAtSection.current) return;
    openedAtSection.current = true;
    if (initialSectionIndex > 0) jumpToSection(initialSectionIndex);
    else syncScrollState();
    if (
      shouldAutoStartAutoScroll({
        requestedOnOpen: autoScrollOnOpen,
        reducedMotion,
        locked: doc.locked,
        isEmpty: doc.isEmpty,
      })
    ) {
      setPlaying(true);
    }
    // Mount-only: initial section / auto-start are open-time decisions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------- teleprompter -------------------------- */
  useEffect(() => {
    if (!playing) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = now - last;
      last = now;
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const next = advanceAutoScroll(
        scroller.scrollTop,
        maxScroll,
        elapsed,
        speedRef.current,
      );
      scroller.scrollTop = next.scrollTop;
      if (next.atEnd) {
        setPlaying(false);
        revealChrome();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, revealChrome]);

  const togglePlay = useCallback(() => {
    const scroller = scrollRef.current;
    if (!playing && scroller) {
      // Play at the very end restarts from the top — the teleprompter
      // equivalent of rewinding, never a dead button.
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      if (maxScroll > 0 && scroller.scrollTop >= maxScroll - 1) {
        scroller.scrollTop = 0;
      }
    }
    setPlaying((value) => !value);
    revealChrome();
  }, [playing, revealChrome]);

  /* ------------------------- tap / touch rules ----------------------- */
  const onPointerDown = (event: ReactPointerEvent) => {
    pointerStart.current = { x: event.clientX, y: event.clientY, t: performance.now() };
    // Any touch on the reading surface pauses the teleprompter; it
    // never resumes on its own.
    if (playingRef.current) setPlaying(false);
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start) return;
    const tap = isTapGesture({
      dxPx: event.clientX - start.x,
      dyPx: event.clientY - start.y,
      durationMs: performance.now() - start.t,
    });
    if (!tap) return;
    if (panel !== "none") {
      setPanel("none");
      revealChrome();
    } else if (chromeVisible) {
      setChromeVisible(false);
    } else {
      revealChrome();
    }
  };

  /* ------------------------------ keyboard --------------------------- */
  // One Escape press closes exactly one layer: an open panel first,
  // the reader itself on the next press. The trap consumes the event
  // in capture phase, so a surface under the reader never also closes.
  useDialogFocusTrap({
    active: true,
    containerRef: rootRef,
    initialFocusRef: scrollRef,
    onEscape: () => {
      if (panel !== "none") setPanel("none");
      else onExit();
    },
  });

  // Keyboard users must be able to reach the controls after chrome
  // auto-hides (inert controls are unfocusable): Tab reveals chrome,
  // and the trap's next Tab cycle includes the controls again.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") revealChrome();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [revealChrome]);

  // Panel focus: opening moves focus into the panel; closing (Escape,
  // tap, toggle, jump) returns it to the toggle that opened it, so
  // keyboard/TalkBack users are never dropped on <body> mid-reader.
  const prevPanel = useRef<ReaderPanel>("none");
  useEffect(() => {
    const prev = prevPanel.current;
    prevPanel.current = panel;
    if (panel !== "none" && panelRef.current) {
      focusableElementsIn(panelRef.current)[0]?.focus();
    } else if (panel === "none" && prev !== "none") {
      const toggle =
        prev === "sections" ? sectionsToggleRef.current : typeToggleRef.current;
      // Only reclaim focus that is lost or still inside the (now
      // unmounted) panel; a jump-row click already landed sensibly.
      const active = document.activeElement;
      if (!active || active === document.body || !rootRef.current?.contains(active)) {
        toggle?.focus();
      } else if (active instanceof HTMLElement && active.closest(".vp-reader__panel")) {
        toggle?.focus();
      }
    }
  }, [panel]);

  /* ------------------------------- render ---------------------------- */
  // Local theme, un-forked: the reader's palette is the shared token
  // set for the chosen theme, scoped to this subtree as --vp-* vars.
  // THEME_TOKENS is the snapshot tests pin against tokens.css, so the
  // reader can never drift from the app palette (identity lane 6).
  const paletteVars = Object.fromEntries(
    Object.entries(THEME_TOKENS[typography.theme]).filter(
      ([name]) =>
        name.startsWith("--vp-color-") ||
        name.startsWith("--vp-section-") ||
        name.startsWith("--vp-rhyme-"),
    ),
  );
  const style = {
    ...paletteVars,
    "--reader-gutter": `${viewport.gutterPx}px`,
    "--reader-column-max":
      viewport.columnMaxWidthRem === null
        ? "none"
        : `${viewport.columnMaxWidthRem}rem`,
    "--reader-control-max":
      viewport.controlMaxWidthPx === null
        ? "100%"
        : `${viewport.controlMaxWidthPx}px`,
    "--reader-font-size": `${typography.fontSizeRem * viewport.typographyScale}rem`,
    "--reader-line-height": String(typography.lineHeight),
  } as CSSProperties;

  const metaLine = doc.locked
    ? DOC_TYPE_LABEL[doc.docType]
    : [
        DOC_TYPE_LABEL[doc.docType],
        doc.wordCount > 0 ? `${doc.wordCount.toLocaleString()} words` : null,
        doc.estimatedMinutes > 0 ? `about ${doc.estimatedMinutes} min` : null,
      ]
        .filter(Boolean)
        .join(" · ");

  const renderBlock = (block: ReaderBlock) => {
    if (block.role === "screenplay") {
      if (block.screenplayType === "page_break") {
        return <hr key={block.id} className="vp-reader__sp vp-reader__sp--page-break" />;
      }
      const typeClass = `vp-reader__sp vp-reader__sp--${(block.screenplayType ?? "action").replace("_", "-")}`;
      return (
        <p key={block.id} className={typeClass}>
          {renderSegments(block)}
        </p>
      );
    }
    if (block.role === "heading") {
      const Heading = (`h${(block.headingLevel ?? 1) + 1}`) as "h2" | "h3" | "h4";
      return (
        <Heading
          key={block.id}
          className="vp-reader__block vp-reader__block--heading"
          data-level={block.headingLevel ?? 1}
        >
          {renderSegments(block)}
        </Heading>
      );
    }
    const blank = block.text.trim().length === 0;
    const content = (
      <p
        className={`vp-reader__block vp-reader__block--${block.role}${blank ? " vp-reader__block--blank" : ""}`}
      >
        {blank ? "\u00a0" : renderSegments(block)}
      </p>
    );
    if (showBarNumbers && doc.docType === "song") {
      return (
        <div key={block.id} className="vp-reader__bar-row">
          <span className="vp-reader__bar-number" aria-hidden="true">
            {block.barNumber ?? ""}
          </span>
          <div className="vp-reader__bar-text">{content}</div>
        </div>
      );
    }
    return <div key={block.id}>{content}</div>;
  };

  const renderSection = (section: ReaderSection, index: number) => (
    <section
      key={section.id}
      ref={(el) => {
        sectionRefs.current[index] = el;
      }}
      className={`vp-reader__section${index === currentSection ? " vp-reader__section--current" : ""}`}
      data-kind={section.kind}
      aria-label={section.labelVisible ? section.label : undefined}
    >
      {section.labelVisible && (
        <h2 className="vp-reader__section-label">
          <span>{section.label}</span>
        </h2>
      )}
      {section.blocks.map(renderBlock)}
    </section>
  );

  const chromeProps = {
    inert: !chromeVisible,
    "aria-hidden": !chromeVisible || undefined,
    onFocus: () => {
      focusWithinChrome.current = true;
    },
    onBlur: () => {
      focusWithinChrome.current = false;
      scheduleAutoHide();
    },
  } as const;

  return (
    <div
      ref={rootRef}
      className={className ? `vp-reader ${className}` : "vp-reader"}
      data-reader-theme={typography.theme}
      data-reader-motion={reducedMotion ? "reduced" : "full"}
      data-chrome={chromeVisible ? "visible" : "hidden"}
      data-cue={playing ? "on" : "off"}
      data-doc-type={doc.docType}
      data-spines={defaults.showSpines ? "on" : "off"}
      data-width-class={viewport.widthClass}
      data-height-class={viewport.heightClass}
      data-orientation={viewport.orientation}
      style={style}
      role="dialog"
      aria-modal="true"
      aria-label={`Reader: ${doc.title}`}
    >
      <div
        className="vp-reader__progress"
        role="progressbar"
        aria-label="Reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
      >
        <div
          className="vp-reader__progress-fill"
          style={{ transform: `scaleX(${progress.fraction})` }}
        />
      </div>

      <div
        className="vp-reader__scroll"
        ref={scrollRef}
        tabIndex={0}
        aria-label={`Document text: ${doc.title}`}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onWheel={() => {
          if (playingRef.current) setPlaying(false);
        }}
      >
        <article className="vp-reader__column">
          <header className="vp-reader__title-block">
            <VerseMotif />
            <h1 className="vp-reader__title">{doc.title}</h1>
            <p className="vp-reader__meta">{metaLine}</p>
          </header>

          {doc.locked ? (
            <div className="vp-reader__notice">
              <div className="vp-reader__notice-icon">
                <LockIcon size={36} />
              </div>
              <h2>This document is locked</h2>
              <p>
                To read this privately, open it from your writing canvas
                while it is unlocked, then open Reader Mode there.
                Reader Mode never unlocks a private document on its own,
                and opening it from the library always shows this locked
                screen.
              </p>
            </div>
          ) : doc.isEmpty ? (
            <div className="vp-reader__notice">
              <h2>Nothing to read yet</h2>
              <p>This document is empty. Write something, then come back to read it clean.</p>
            </div>
          ) : (
            doc.sections.map(renderSection)
          )}
        </article>
      </div>

      <div className="vp-reader__topbar" {...chromeProps}>
        <span className="vp-reader__topbar-title" aria-hidden="true">
          {doc.title}
        </span>
        <span className="vp-reader__topbar-meta" aria-live="off">
          {doc.locked || doc.isEmpty
            ? ""
            : `${progress.percent}%${
                doc.sections.length > 1
                  ? ` · ${currentSection + 1}/${doc.sections.length}`
                  : ""
              }`}
        </span>
      </div>

      {panel === "sections" && !doc.locked && (
        <div
          ref={panelRef}
          id="vp-reader-sections-panel"
          className="vp-reader__panel"
          role="dialog"
          aria-label="Sections"
          {...chromeProps}
        >
          <h2 className="vp-reader__panel-title">Sections</h2>
          {doc.sections.map((section, index) => (
            <button
              key={section.id}
              type="button"
              className="vp-reader__jump-row"
              data-kind={section.kind}
              aria-current={index === currentSection || undefined}
              title={section.label}
              aria-label={`${section.label}, ${
                doc.docType === "song"
                  ? `${section.lineCount} bars`
                  : `${section.wordCount.toLocaleString()} words`
              }`}
              onClick={() => {
                setPlaying(false);
                jumpToSection(index);
                setPanel("none");
                revealChrome();
              }}
            >
              <span
                className="vp-reader__jump-spine"
                data-kind={section.kind}
                aria-hidden="true"
              />
              <span className="vp-reader__jump-label">{section.label}</span>
              <span className="vp-reader__jump-meta">
                {doc.docType === "song"
                  ? `${section.lineCount} bars`
                  : `${section.wordCount.toLocaleString()} words`}
              </span>
            </button>
          ))}
        </div>
      )}

      {panel === "type" && (
        <div
          ref={panelRef}
          id="vp-reader-type-panel"
          className="vp-reader__panel"
          role="dialog"
          aria-label="Reading settings"
          {...chromeProps}
        >
          <h2 className="vp-reader__panel-title">Reading</h2>

          <div className="vp-reader__setting-row">
            <span className="vp-reader__setting-label" id="vp-reader-theme-label">
              Theme
            </span>
          </div>
          <div
            className="vp-reader__segmented"
            role="radiogroup"
            aria-labelledby="vp-reader-theme-label"
          >
            {THEME_OPTIONS.map((option) => {
              const tokens = THEME_TOKENS[option.value];
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={typography.theme === option.value}
                  className="vp-reader__segment"
                  onClick={() =>
                    setTypography({ ...typography, theme: option.value })
                  }
                >
                  {/* Shown, not described: a mini page in this theme. */}
                  <span
                    className="vp-reader__segment-page"
                    aria-hidden="true"
                    style={
                      {
                        "--seg-bg": tokens["--vp-color-bg"],
                        "--seg-text": tokens["--vp-color-text"],
                        "--seg-spine": tokens["--vp-section-verse"],
                        "--seg-rhyme": tokens["--vp-rhyme-0"],
                      } as CSSProperties
                    }
                  >
                    <span className="vp-reader__segment-page-title">
                      Night drive
                    </span>
                    <span>
                      The hook lands in the{" "}
                      <span className="vp-reader__segment-page-rhyme">
                        light
                      </span>
                    </span>
                  </span>
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          <div className="vp-reader__setting-row">
            <span className="vp-reader__setting-label">Text size</span>
            <span className="vp-reader__stepper">
              <button
                type="button"
                className="vp-reader__step-btn"
                aria-label="Smaller text"
                disabled={typography.fontSizeRem <= READER_FONT_SIZE_RANGE.min}
                onClick={() => setTypography(stepFontSize(typography, -1))}
              >
                −
              </button>
              <span className="vp-reader__step-value" aria-live="polite">
                {Math.round(typography.fontSizeRem * 16)}pt
              </span>
              <button
                type="button"
                className="vp-reader__step-btn"
                aria-label="Larger text"
                disabled={typography.fontSizeRem >= READER_FONT_SIZE_RANGE.max}
                onClick={() => setTypography(stepFontSize(typography, 1))}
              >
                +
              </button>
            </span>
          </div>

          <div className="vp-reader__setting-row">
            <span className="vp-reader__setting-label">Line spacing</span>
            <span className="vp-reader__stepper">
              <button
                type="button"
                className="vp-reader__step-btn"
                aria-label="Tighter line spacing"
                disabled={typography.lineHeight <= READER_LINE_HEIGHT_RANGE.min}
                onClick={() => setTypography(stepLineHeight(typography, -1))}
              >
                −
              </button>
              <span className="vp-reader__step-value" aria-live="polite">
                {typography.lineHeight.toFixed(2)}
              </span>
              <button
                type="button"
                className="vp-reader__step-btn"
                aria-label="Looser line spacing"
                disabled={typography.lineHeight >= READER_LINE_HEIGHT_RANGE.max}
                onClick={() => setTypography(stepLineHeight(typography, 1))}
              >
                +
              </button>
            </span>
          </div>

          {doc.docType === "song" && (
            <div className="vp-reader__setting-row">
              <span className="vp-reader__setting-label">
                Bar numbers
                <span className="vp-reader__setting-hint">Counted per section</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showBarNumbers}
                aria-label="Bar numbers"
                className="vp-reader__switch"
                onClick={() => setShowBarNumbers((value) => !value)}
              >
                <span className="vp-reader__switch-track">
                  <span className="vp-reader__switch-thumb" />
                </span>
              </button>
            </div>
          )}

          <div className="vp-reader__setting-row">
            <span className="vp-reader__setting-label">
              Auto-scroll speed
              <span className="vp-reader__setting-hint">
                Teleprompter pace; touch pauses it
              </span>
            </span>
            <span className="vp-reader__step-value" aria-live="polite">
              {speed} px/s
            </span>
          </div>
          <input
            type="range"
            className="vp-reader__slider"
            aria-label="Auto-scroll speed"
            min={AUTO_SCROLL_SPEED_RANGE.min}
            max={AUTO_SCROLL_SPEED_RANGE.max}
            step={AUTO_SCROLL_SPEED_RANGE.step}
            value={speed}
            onChange={(event) =>
              setSpeed(clampAutoScrollSpeed(Number(event.target.value)))
            }
          />
          <div className="vp-reader__slider-ends" aria-hidden="true">
            <span>Slow</span>
            <span>Fast</span>
          </div>

          <button
            type="button"
            className="vp-reader__reset"
            onClick={() => {
              typographyOverridden.current = false;
              setTypographyState(typographyFromSettings(settings, env.osDark));
              setSpeed(AUTO_SCROLL_DEFAULT_SPEED);
              setShowBarNumbers(defaults.showBarNumbers);
            }}
          >
            Reset to app settings
          </button>
        </div>
      )}

      <nav className="vp-reader__controls" aria-label="Reader controls" {...chromeProps}>
        <button type="button" className="vp-reader__btn" onClick={onExit}>
          <ArrowLeftIcon size={20} />
          Exit
        </button>
        <button
          type="button"
          ref={sectionsToggleRef}
          className={`vp-reader__btn${panel === "sections" ? " vp-reader__btn--active" : ""}`}
          aria-expanded={panel === "sections"}
          aria-controls="vp-reader-sections-panel"
          disabled={doc.locked || doc.sections.length === 0}
          onClick={() => {
            setPanel(panel === "sections" ? "none" : "sections");
            revealChrome();
          }}
        >
          <LinesIcon size={20} />
          Sections
        </button>
        <button
          type="button"
          className="vp-reader__btn"
          aria-label="Previous section"
          disabled={doc.locked || currentSection <= 0}
          onClick={() => {
            setPlaying(false);
            jumpToSection(
              adjacentSectionIndex(currentSection, -1, doc.sections.length),
            );
            revealChrome();
          }}
        >
          <ChevronUpIcon size={20} />
          Prev
        </button>
        <button
          type="button"
          className="vp-reader__btn vp-reader__btn--play"
          aria-label={playing ? "Pause auto-scroll" : "Play auto-scroll"}
          aria-pressed={playing}
          disabled={doc.locked || doc.isEmpty}
          onClick={togglePlay}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
          {playing ? "Pause" : "Scroll"}
        </button>
        <button
          type="button"
          className="vp-reader__btn"
          aria-label="Next section"
          disabled={doc.locked || currentSection >= doc.sections.length - 1}
          onClick={() => {
            setPlaying(false);
            jumpToSection(
              adjacentSectionIndex(currentSection, 1, doc.sections.length),
            );
            revealChrome();
          }}
        >
          <ChevronDownIcon size={20} />
          Next
        </button>
        <button
          type="button"
          ref={typeToggleRef}
          className={`vp-reader__btn${panel === "type" ? " vp-reader__btn--active" : ""}`}
          aria-expanded={panel === "type"}
          aria-controls="vp-reader-type-panel"
          onClick={() => {
            setPanel(panel === "type" ? "none" : "type");
            revealChrome();
          }}
        >
          <span className="vp-reader__btn-glyph" aria-hidden="true">
            Aa
          </span>
          Reading
        </button>
      </nav>
    </div>
  );
}

export default ReaderMode;
