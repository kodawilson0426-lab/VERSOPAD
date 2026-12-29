// Command palette (S6 / M7): fuzzy-searchable command list with full
// keyboard navigation. Commands are passed as props — the coordinator
// owns what commands exist and what running one does. Styling is
// self-contained (design tokens via CSS variables with fallbacks) so
// this component needs no shared stylesheet edits.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { rankCommands, type CommandLike } from "../creative/fuzzy";
import { useDialogFocusTrap } from "../creative/panelUi";

export interface PaletteCommand extends CommandLike {
  /** Right-aligned hint, e.g. a shortcut or current value. */
  hint?: string;
}

export interface CommandPaletteProps {
  open: boolean;
  commands: readonly PaletteCommand[];
  onClose: () => void;
  onRun: (command: PaletteCommand) => void;
  placeholder?: string;
  /** Cap on rendered results. Default 50. */
  maxResults?: number;
}

const overlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 60,
  background: "rgba(0, 0, 0, 0.55)",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  // G11: keyboard-aware (--app-height from visualViewport) + safe areas;
  // small top inset so landscape/keyboard heights keep results visible.
  padding:
    "max(env(safe-area-inset-top, 0px), min(10dvh, 56px)) max(16px, env(safe-area-inset-right, 0px)) max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px))",
  boxSizing: "border-box",
};

const panelStyle: CSSProperties = {
  width: "min(560px, 100%)",
  marginInline: "auto",
  maxHeight: "min(calc(var(--app-height, 100dvh) - 32px), 70dvh)",
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  background: "var(--vp-color-surface-raised, #1f2129)",
  color: "var(--vp-color-text, #eceef4)",
  border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
  borderRadius: "var(--vp-radius-lg, 16px)",
  boxShadow: "0 18px 50px var(--vp-color-shadow, rgba(0,0,0,0.45))",
  overflow: "hidden",
  fontFamily: "var(--vp-font-ui, system-ui, sans-serif)",
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "14px 16px",
  minHeight: 52,
  flexShrink: 0,
  fontSize: "var(--vp-text-base, 1rem)",
  background: "transparent",
  color: "inherit",
  border: "none",
  borderBottom: "1px solid var(--vp-color-border, #2b2e38)",
  outline: "none",
};

function rowStyle(active: boolean, disabled: boolean): CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    minHeight: 44,
    boxSizing: "border-box",
    gap: "4px 10px",
    padding: "10px 16px",
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.45 : 1,
    background: active ? "var(--vp-color-accent-soft, rgba(232,179,75,0.14))" : "transparent",
    borderLeft: active
      ? "3px solid var(--vp-color-accent, #e8b34b)"
      : "3px solid transparent",
  };
}

function HighlightedTitle({ title, indices }: { title: string; indices: number[] }) {
  if (indices.length === 0) return <>{title}</>;
  const marked = new Set(indices);
  return (
    <>
      {[...title].map((char, i) =>
        marked.has(i) ? (
          <strong
            key={i}
            style={{ color: "var(--vp-color-accent-strong, #f2c66d)", fontWeight: 700 }}
          >
            {char}
          </strong>
        ) : (
          <span key={i}>{char}</span>
        ),
      )}
    </>
  );
}

export function CommandPalette({
  open,
  commands,
  onClose,
  onRun,
  placeholder = "Type a command…",
  maxResults = 50,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // J2: modal dialog — Tab cycles inside, Escape closes exactly this
  // layer (capture-consumed by the hook), focus restores to the
  // invoker on close. Initial focus stays the search input, as before.
  useDialogFocusTrap({
    active: open,
    containerRef: panelRef,
    onEscape: onClose,
    initialFocusRef: inputRef,
  });

  const results = useMemo(
    () => rankCommands(commands, query, maxResults),
    [commands, query, maxResults],
  );

  // Fresh query every time the palette opens (focus: trap hook above).
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open ]);

  // Keep the active row valid as results shrink, skipping disabled rows
  // when the current one becomes unusable.
  useEffect(() => {
    setActiveIndex((current) => {
      if (results.length === 0) return 0;
      const clamped = Math.min(current, results.length - 1);
      if (!results[clamped].command.disabled) return clamped;
      const nextEnabled = results.findIndex((r) => !r.command.disabled);
      return nextEnabled === -1 ? clamped : nextEnabled;
    });
  }, [results]);

  // Scroll the active row into view during keyboard navigation.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.children[activeIndex] as HTMLElement | undefined;
    row?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  const move = (delta: number) => {
    if (results.length === 0) return;
    let next = activeIndex;
    for (let step = 0; step < results.length; step += 1) {
      next = (next + delta + results.length) % results.length;
      if (!results[next].command.disabled) break;
    }
    setActiveIndex(next);
  };

  const runActive = () => {
    const result = results[activeIndex];
    if (!result || result.command.disabled) return;
    onRun(result.command);
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "PageDown":
        event.preventDefault();
        setActiveIndex(Math.min(results.length - 1, activeIndex + 8));
        break;
      case "PageUp":
        event.preventDefault();
        setActiveIndex(Math.max(0, activeIndex - 8));
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(Math.max(0, results.length - 1));
        break;
      case "Enter":
        event.preventDefault();
        runActive();
        break;
      // Escape is owned by useDialogFocusTrap (one layer per press).
    }
  };

  const activeId =
    results.length > 0 ? `vp-palette-option-${results[activeIndex]?.command.id}` : undefined;

  return (
    <div
      style={overlayStyle}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`@keyframes vp-g11-palette-in{from{transform:translateY(10px);opacity:0}}@media (prefers-reduced-motion: reduce){.vp-g11-palette{animation:none!important}}html[data-vp-motion="reduced"] .vp-g11-palette{animation:none!important}`}</style>
      <div
        ref={panelRef}
        className="vp-g11-palette"
        style={{ ...panelStyle, animation: "vp-g11-palette-in var(--vp-motion-med, 220ms ease)" }}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <input
          ref={inputRef}
          style={inputStyle}
          value={query}
          placeholder={placeholder}
          aria-label="Search commands"
          role="combobox"
          aria-expanded={true}
          aria-controls="vp-palette-list"
          aria-activedescendant={activeId}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
        />
        <div
          ref={listRef}
          id="vp-palette-list"
          role="listbox"
          aria-label="Commands"
          style={{
            overflowY: "auto",
            overscrollBehavior: "contain",
            WebkitOverflowScrolling: "touch",
            minHeight: 0,
            padding: "6px 0",
          }}
        >
          {results.length === 0 ? (
            <div
              style={{
                padding: "16px",
                color: "var(--vp-color-muted, #9ba1b1)",
                fontSize: "var(--vp-text-sm, 0.875rem)",
              }}
            >
              No commands match “{query}”.
            </div>
          ) : (
            results.map((result, index) => {
              const { command } = result;
              const active = index === activeIndex;
              return (
                <div
                  key={command.id}
                  id={`vp-palette-option-${command.id}`}
                  role="option"
                  aria-selected={active}
                  aria-disabled={command.disabled || undefined}
                  style={rowStyle(active, Boolean(command.disabled))}
                  onMouseEnter={() => {
                    if (!command.disabled) setActiveIndex(index);
                  }}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    if (command.disabled) return;
                    onRun(command);
                    onClose();
                  }}
                >
                  <span
                    style={{
                      flex: "1 1 160px",
                      minWidth: 0,
                      overflowWrap: "anywhere",
                      fontSize: "var(--vp-text-base, 1rem)",
                    }}
                  >
                    <HighlightedTitle title={command.title} indices={result.titleIndices} />
                  </span>
                  {command.category ? (
                    <span
                      style={{
                        fontSize: "var(--vp-text-xs, 0.75rem)",
                        color: "var(--vp-color-faint, #868da3)",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {command.category}
                    </span>
                  ) : null}
                  {command.hint ? (
                    <span
                      style={{
                        fontSize: "var(--vp-text-sm, 0.875rem)",
                        color: "var(--vp-color-muted, #9ba1b1)",
                      }}
                    >
                      {command.hint}
                    </span>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
        <div
          style={{
            padding: "8px 16px",
            borderTop: "1px solid var(--vp-color-border, #2b2e38)",
            fontSize: "var(--vp-text-xs, 0.75rem)",
            color: "var(--vp-color-faint, #868da3)",
            display: "flex",
            flexWrap: "wrap",
            flexShrink: 0,
            gap: "4px 14px",
          }}
        >
          <span>↑↓ navigate</span>
          <span>Enter run</span>
          <span>Esc close</span>
        </div>
      </div>
    </div>
  );
}
