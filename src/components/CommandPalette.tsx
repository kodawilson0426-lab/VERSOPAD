// Command palette (S6 / M7): fuzzy-searchable command list with full
// keyboard navigation. Commands are passed as props — the coordinator
// owns what commands exist and what running one does. Styling is
// self-contained (design tokens via CSS variables with fallbacks) so
// this component needs no shared stylesheet edits.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { rankCommands, type CommandLike } from "../creative/fuzzy";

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
  padding: "10vh 16px 16px",
  boxSizing: "border-box",
};

const panelStyle: CSSProperties = {
  width: "min(560px, 100%)",
  maxHeight: "70vh",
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
    alignItems: "baseline",
    gap: "10px",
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

  const results = useMemo(
    () => rankCommands(commands, query, maxResults),
    [commands, query, maxResults],
  );

  // Fresh query + focus every time the palette opens.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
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
      case "Escape":
        event.preventDefault();
        onClose();
        break;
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
      <div style={panelStyle} role="dialog" aria-modal="true" aria-label="Command palette">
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
          style={{ overflowY: "auto", padding: "6px 0" }}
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
                  <span style={{ flex: 1, fontSize: "var(--vp-text-base, 1rem)" }}>
                    <HighlightedTitle title={command.title} indices={result.titleIndices} />
                  </span>
                  {command.category ? (
                    <span
                      style={{
                        fontSize: "var(--vp-text-xs, 0.75rem)",
                        color: "var(--vp-color-faint, #6d7284)",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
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
            color: "var(--vp-color-faint, #6d7284)",
            display: "flex",
            gap: "14px",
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
