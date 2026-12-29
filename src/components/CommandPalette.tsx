// Command palette (S6 / M7): fuzzy-searchable command list with full
// keyboard navigation. Commands are passed as props — the coordinator
// owns what commands exist and what running one does. Styling is
// self-contained (design tokens via CSS variables with fallbacks) so
// this component needs no shared stylesheet edits.
//
// Readability pass (wave 4): plain command names with a one-line
// explanation under each, plain-language category headings, rows at
// least 48dp tall, body text >= 14px at line-height >= 1.45, and no
// truncated text. Display wording only — search still matches the
// original titles/keywords, ranking and keyboard order are unchanged,
// and running a command does exactly what it did before. Callers may
// supply `description` to override the built-in explanation.

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { fuzzyMatch, rankCommands, type CommandLike } from "../creative/fuzzy";
import { useDialogFocusTrap } from "../creative/panelUi";
import { toolLabel } from "../design/readability";

export interface PaletteCommand extends CommandLike {
  /** Right-aligned hint, e.g. a shortcut or current value. */
  hint?: string;
  /**
   * One plain-language line saying what running this command does.
   * Shown under the name; overrides the built-in explanation.
   */
  description?: string;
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

/* ------------------------------------------------------------------ */
/* Plain-language names and explanations                               */
/* ------------------------------------------------------------------ */

interface PlainCommandText {
  /** Display name when the shipped title is jargon or over-long. */
  name?: string;
  /** One line: what running the command does. */
  explanation: string;
}

/**
 * Built-in wording for the shipped canvas/library command ids.
 * Tool tabs reuse the readability registry (src/design/readability.ts)
 * so the palette, dock, and help never invent different names; the
 * entries here only override a name or explanation where the command
 * does something more specific than opening the tool.
 */
const PLAIN_COMMAND_TEXT: Readonly<Record<string, PlainCommandText>> = {
  // Canvas: tools and view
  "word-lab": {
    explanation: "Find rhymes, near-rhymes, and other words for the line you are on.",
  },
  search: {
    explanation: "Find a word everywhere in this piece and swap it if you want.",
  },
  "pure-focus": {
    explanation: "Hide every control so only your words stay on screen.",
  },
  present: {
    explanation: "Show the piece section by section, like slides.",
  },
  reader: {
    explanation: "Read the finished piece cleanly, without editing controls.",
  },
  "tool:flow": {
    name: "Flow and rhyme",
    explanation: "See rhyme families, syllable counts, and stress for each line.",
  },
  "tool:board": {
    explanation: "Arrange section cards to plan the shape of the piece, and set a word goal.",
  },
  "tool:entities": {
    explanation: "Keep notes on characters, places, and things so details stay straight.",
  },
  "tool:history": {
    explanation: "Look back at earlier saved versions and restore one if you need it.",
  },
  "tool:clips": {
    name: "Clipboard",
    explanation: "Keep lines you cut so you can paste them back somewhere else.",
  },
  "tool:details": {
    explanation: "Set the title, kind, genre, and privacy for this piece.",
  },
  "tool:perform": {
    name: "Perform",
    explanation: "Read your piece big and steady, with a metronome, beat, and takes.",
  },
  "tool:voice": {
    name: "Voice notes",
    explanation: "Record takes and voice notes and pin them to sections.",
  },
  "tool:screenplay": {
    name: "Screenplay tools",
    explanation: "Format scenes, dialogue, and action the screenplay way.",
  },
  // Canvas: versions, clipboard, privacy
  "snapshot-now": {
    name: "Save a version now",
    explanation: "Saves a copy of the piece as it is now, so you can come back to it later.",
  },
  "capture-clip": {
    explanation: "Keeps the selected lines in your clipboard to paste back later.",
  },
  "change-passphrase": {
    explanation: "Sets a new passphrase for unlocking this private entry.",
  },
  "lock-now": {
    explanation: "Locks this entry now; you will need your passphrase to open it again.",
  },
  "analyze-private": {
    name: "Analyze this entry",
    explanation:
      "Checks rhyme and flow on this phone, using the entry's text while it is unlocked.",
  },
  "make-private": {
    name: "Make this piece private",
    explanation:
      "Locks this piece with a passphrase; that passphrase is needed to open it again.",
  },
  "remove-privacy": {
    name: "Remove privacy from this entry",
    explanation:
      "Stores this entry as plain, readable text again. You will be asked to confirm first.",
  },
  "cleanup-plaintext": {
    name: "Delete saved copies and notes",
    explanation:
      "Permanently deletes this piece's earlier versions, saved lines, and people-and-places notes.",
  },
  compile: {
    explanation: "Puts the whole piece together into one finished copy, ready to save or share.",
  },
  back: {
    explanation: "Leaves this piece and returns to your library.",
  },
  // Library
  "new-private": {
    explanation:
      "Starts a new entry locked with a passphrase, needed to open it again.",
  },
  "view:library": {
    explanation: "See all your pieces in one place.",
  },
  "view:journal": {
    explanation: "Write a dated entry, with a prompt if you want one.",
  },
  "view:inbox": {
    explanation: "Catch stray lines and ideas fast, then sort them into pieces later.",
  },
  "view:sync": {
    explanation: "Keep an encrypted backup, on this phone or your own cloud.",
  },
  import: {
    explanation: "Bring in a file from another app and turn it into a piece.",
  },
  settings: {
    explanation: "Theme, text size, motion, and how tools behave.",
  },
  help: {
    explanation: "Short guides for real tasks, searchable offline.",
  },
  "lock-all": {
    explanation: "Locks every private entry that is open right now.",
  },
};

/** Plain headings for the shipped categories; unknown ones pass through. */
const PLAIN_CATEGORY_HEADINGS: Readonly<Record<string, string>> = {
  Tools: "Writing tools",
  View: "Reading and focus",
  History: "Earlier versions",
  Clipboard: "Saved lines",
  Private: "Private entries",
  Structure: "Sections",
  Export: "Save a copy",
  Navigate: "Go to",
  Create: "Start something new",
  "Go to": "Go to",
  Library: "Library",
  Open: "Open a piece",
  Duplicate: "Make a copy",
  Read: "Read a piece",
};

function categoryHeading(category: string | undefined): string {
  if (!category) return "Commands";
  return PLAIN_CATEGORY_HEADINGS[category] ?? category;
}

/**
 * The name and explanation to show for one command. Falls back to the
 * shipped title with no explanation rather than inventing wording for
 * a command this component does not know.
 */
function plainCommandText(command: PaletteCommand): {
  name: string;
  explanation?: string;
} {
  if (command.description) {
    return { name: command.title, explanation: command.description };
  }
  const exact = PLAIN_COMMAND_TEXT[command.id];
  if (exact) {
    // "Compile manuscript/songbook/screenplay" is jargon; keep the
    // kind of finished copy, drop the compile word.
    const name =
      command.id === "compile"
        ? command.title.replace(/^Compile\s+/i, "Build the finished ")
        : (exact.name ?? command.title);
    return { name, explanation: exact.explanation };
  }
  if (command.id === "focus") {
    return {
      name: command.title,
      explanation: command.title.startsWith("Leave")
        ? "Brings the side tools back."
        : "Hides the side tools so the writing gets the whole screen.",
    };
  }
  if (command.id.startsWith("tool:")) {
    // Future tool tabs: the readability registry is the one source
    // for their plain name and explanation.
    const label = toolLabel(command.id.slice("tool:".length));
    if (label) return { name: label.name, explanation: label.explanation };
  }
  if (command.id.startsWith("export:")) {
    return {
      name: command.title,
      explanation: "Saves a copy of this piece as a file you can share or keep.",
    };
  }
  if (command.id.startsWith("add-section:")) {
    const section = command.title.replace(/^Add\s+/i, "");
    return {
      name: command.title,
      explanation: `Adds a new empty ${section} to this piece.`,
    };
  }
  if (command.id.startsWith("jump:")) {
    return {
      name: command.title,
      explanation: "Moves you straight to this section in the editor.",
    };
  }
  if (command.id.startsWith("new:")) {
    const kind = command.title.replace(/^New\s+/i, "");
    return {
      name: command.title,
      explanation: `Starts a new ${kind} and opens it for writing.`,
    };
  }
  if (command.id.startsWith("open:")) {
    return {
      name: command.title,
      explanation: "Opens this piece so you can keep writing.",
    };
  }
  if (command.id.startsWith("duplicate:")) {
    return {
      name: command.title,
      explanation: "Makes a separate copy of this piece in your library.",
    };
  }
  if (command.id.startsWith("read:")) {
    return {
      name: command.title,
      explanation: "Opens this piece for clean reading, without editing controls.",
    };
  }
  return { name: command.title };
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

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

const headerStyle: CSSProperties = {
  padding: "14px 16px 2px",
  flexShrink: 0,
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "14px 16px",
  minHeight: 52,
  flexShrink: 0,
  fontSize: "var(--vp-text-base, 1rem)",
  lineHeight: 1.45,
  background: "transparent",
  color: "inherit",
  border: "none",
  borderBottom: "1px solid var(--vp-color-border, #2b2e38)",
  outline: "none",
};

const headingStyle: CSSProperties = {
  // Sticky so the group a row belongs to stays visible while scrolling.
  position: "sticky",
  top: 0,
  zIndex: 1,
  padding: "14px 16px 4px",
  background: "var(--vp-color-surface-raised, #1f2129)",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
  fontWeight: 650,
  letterSpacing: "0.02em",
  // Faint is audited >= 4.5:1 on the raised surface (readability.ts).
  color: "var(--vp-color-faint, #868da3)",
  overflowWrap: "anywhere",
};

function rowStyle(active: boolean, disabled: boolean): CSSProperties {
  return {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    // Readability standard: touch targets at least 48dp tall.
    minHeight: 48,
    boxSizing: "border-box",
    gap: 2,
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
  placeholder = "Search commands…",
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
  // Looked up by id, not child index: category headings sit between
  // rows, so child positions no longer match result positions.
  useEffect(() => {
    const active = results[activeIndex];
    if (!active) return;
    document
      .getElementById(`vp-palette-option-${active.command.id}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results]);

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
        <div style={headerStyle}>
          <div
            style={{
              fontSize: "var(--vp-text-lg, 1.1875rem)",
              lineHeight: 1.3,
              fontWeight: 650,
            }}
          >
            All commands
          </div>
          <div
            style={{
              fontSize: "var(--vp-text-sm, 0.875rem)",
              lineHeight: 1.45,
              color: "var(--vp-color-muted, #9ba1b1)",
            }}
          >
            Search every action by name, then tap one to run it.
          </div>
        </div>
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
            padding: "2px 0 8px",
          }}
        >
          {results.length === 0 ? (
            <div
              style={{
                padding: "16px",
                color: "var(--vp-color-muted, #9ba1b1)",
                fontSize: "var(--vp-text-base, 1rem)",
                lineHeight: 1.45,
              }}
            >
              No commands match “{query}”. Try a shorter word, like “export” or “rhyme”.
            </div>
          ) : (
            results.map((result, index) => {
              const { command } = result;
              const active = index === activeIndex;
              const { name, explanation } = plainCommandText(command);
              // Highlight indices point into the shipped title; when
              // the plain name differs, re-match the query against
              // the name actually shown.
              const titleIndices =
                name === command.title
                  ? result.titleIndices
                  : (fuzzyMatch(query, name)?.indices ?? []);
              // A heading whenever the category changes. Results are
              // never reordered, so keyboard order matches the list
              // on screen exactly.
              const showHeading =
                index === 0 || results[index - 1].command.category !== command.category;
              const heading = categoryHeading(command.category);
              return (
                <Fragment key={command.id}>
                  {showHeading ? (
                    <div style={headingStyle} role="presentation" aria-hidden="true">
                      {heading}
                    </div>
                  ) : null}
                  <div
                    id={`vp-palette-option-${command.id}`}
                    role="option"
                    aria-selected={active}
                    aria-disabled={command.disabled || undefined}
                    aria-label={[heading, name, explanation, command.hint]
                      .filter(Boolean)
                      .join(". ")}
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
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        flexWrap: "wrap",
                        gap: "2px 12px",
                      }}
                    >
                      <span
                        style={{
                          flex: "1 1 160px",
                          minWidth: 0,
                          overflowWrap: "anywhere",
                          fontSize: "var(--vp-text-base, 1rem)",
                          lineHeight: 1.45,
                          fontWeight: 550,
                        }}
                      >
                        <HighlightedTitle title={name} indices={titleIndices} />
                      </span>
                      {command.hint ? (
                        <span
                          style={{
                            fontSize: "var(--vp-text-sm, 0.875rem)",
                            lineHeight: 1.45,
                            color: "var(--vp-color-muted, #9ba1b1)",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {command.hint}
                        </span>
                      ) : null}
                    </div>
                    {explanation ? (
                      <div
                        style={{
                          fontSize: "var(--vp-text-sm, 0.875rem)",
                          lineHeight: 1.45,
                          color: "var(--vp-color-muted, #9ba1b1)",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {explanation}
                      </div>
                    ) : null}
                  </div>
                </Fragment>
              );
            })
          )}
        </div>
        <div
          style={{
            padding: "8px 16px",
            borderTop: "1px solid var(--vp-color-border, #2b2e38)",
            fontSize: "var(--vp-text-sm, 0.875rem)",
            lineHeight: 1.45,
            color: "var(--vp-color-muted, #9ba1b1)",
            display: "flex",
            flexWrap: "wrap",
            flexShrink: 0,
            gap: "4px 14px",
          }}
        >
          <span>Arrow keys: move</span>
          <span>Enter: run</span>
          <span>Esc: close</span>
        </div>
      </div>
    </div>
  );
}
