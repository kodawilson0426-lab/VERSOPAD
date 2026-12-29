// Global search panel (wave 7 lane 1): one readable search across
// every piece the caller hands in — titles, tags, and the words
// inside — using src/foundation/globalSearch.ts for ranking,
// snippets, and the privacy rule (locked private pieces are excluded
// from the index entirely, so their text can never match or show).
//
// Props are the whole contract: the coordinator owns which documents
// are searchable (pass decrypted plaintext + unlocked:true for a
// private piece that is open right now, and rebuild by passing a new
// array when that changes) and what opening one does. Styling is
// self-contained inline (design tokens via CSS variables with
// fallbacks), mirroring CommandPalette, so no shared stylesheet
// edits are needed.
//
// Readability: plain labels everywhere ("Search everything",
// "Pieces", "Sections"), a visible label on the search box, rows at
// least 48dp tall, body text >= 14px at line-height >= 1.45, and no
// truncated text — titles, context, and snippets wrap.

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { DocumentMetadata, DocumentType } from "../contract";
import { useDialogFocusTrap } from "../creative/panelUi";
import {
  buildGlobalSearchIndex,
  searchGlobal,
  type GlobalSearchDocumentInput,
  type GlobalSearchKind,
  type GlobalSearchMatchedField,
  type GlobalSearchResult,
  type GlobalSearchSectionInput,
  type GlobalSearchSnippet,
} from "../foundation/globalSearch";

/**
 * One searchable piece. VersoDocument and DocumentSummary both fit
 * as-is (a summary simply has no bodyText, so only its title, tags,
 * and details are searched); callers with sections, genres, or an
 * unlocked private piece can pass those through too.
 */
export interface GlobalSearchPanelDocument {
  id: string;
  title: string;
  /** Plain body text; omit when not loaded (title/details only). */
  bodyText?: string | null;
  docType?: DocumentType | string;
  metadata?: DocumentMetadata | null;
  sections?: readonly GlobalSearchSectionInput[];
  updatedAt?: number;
  genre?: string;
  genres?: readonly string[];
  /** Overrides metadata.private when set. */
  isPrivate?: boolean;
  /**
   * True only while this private piece is unlocked AND title/bodyText
   * hold decrypted plaintext. Locked private pieces are never searched.
   */
  unlocked?: boolean;
}

export interface GlobalSearchPanelProps {
  open: boolean;
  onClose: () => void;
  documents: readonly GlobalSearchPanelDocument[];
  /**
   * Open the piece a result belongs to. The full result rides along
   * so the caller can land on the exact section when kind is
   * "section" (result.id is then the section id).
   */
  onOpenDocument: (documentId: string, result: GlobalSearchResult) => void;
}

/* ------------------------------------------------------------------ */
/* Plain-language labels                                               */
/* ------------------------------------------------------------------ */

const KIND_FILTERS: ReadonlyArray<{
  value: "all" | GlobalSearchKind;
  label: string;
}> = [
  { value: "all", label: "Everything" },
  { value: "document", label: "Pieces" },
  { value: "section", label: "Sections" },
];

const DOC_TYPE_LABELS: Readonly<Record<string, string>> = {
  song: "Songs",
  novel: "Novels",
  poem: "Poems",
  screenplay: "Screenplays",
  journal: "Journal entries",
  general: "Other pieces",
};

function docTypeFilterLabel(docType: string): string {
  return (
    DOC_TYPE_LABELS[docType] ??
    docType.charAt(0).toUpperCase() + docType.slice(1)
  );
}

const MATCHED_FIELD_LABELS: Readonly<Record<GlobalSearchMatchedField, string>> =
  {
    title: "title",
    label: "section name",
    name: "name",
    aliases: "other names",
    tags: "tags",
    metadata: "details",
    body: "the words inside",
    text: "the words inside",
    notes: "notes",
  };

function matchedInLabel(result: GlobalSearchResult): string {
  const labels = [
    ...new Set(result.matchedFields.map((field) => MATCHED_FIELD_LABELS[field])),
  ];
  return labels.length > 0 ? `Found in: ${labels.join(", ")}` : "";
}

function updatedLabel(updatedAt: number): string {
  if (!updatedAt) return "";
  return `Edited ${new Date(updatedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })}`;
}

/* ------------------------------------------------------------------ */
/* Styles (inline pattern, mirroring CommandPalette)                   */
/* ------------------------------------------------------------------ */

const overlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 60,
  background: "var(--vp-color-scrim, rgba(0,0,0,0.55))",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  padding:
    "max(env(safe-area-inset-top, 0px), min(8dvh, 48px)) max(16px, env(safe-area-inset-right, 0px)) max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px))",
  boxSizing: "border-box",
};

const panelStyle: CSSProperties = {
  width: "min(600px, 100%)",
  marginInline: "auto",
  maxHeight: "min(calc(var(--app-height, 100dvh) - 32px), 82dvh)",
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

const mutedText: CSSProperties = {
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
  color: "var(--vp-color-muted, #9ba1b1)",
  overflowWrap: "anywhere",
};

function chipStyle(selected: boolean): CSSProperties {
  return {
    minHeight: 48,
    padding: "8px 16px",
    borderRadius: 999,
    border: selected
      ? "1px solid var(--vp-color-accent, #e8b34b)"
      : "1px solid var(--vp-color-border-strong, #3a3e4c)",
    background: selected
      ? "var(--vp-color-accent-soft, rgba(232,179,75,0.14))"
      : "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "var(--vp-text-sm, 0.875rem)",
    lineHeight: 1.45,
    fontWeight: selected ? 650 : 500,
    cursor: "pointer",
  };
}

const smallButtonStyle: CSSProperties = {
  minHeight: 48,
  padding: "8px 14px",
  borderRadius: "var(--vp-radius-md, 10px)",
  border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
  background: "transparent",
  color: "inherit",
  fontFamily: "inherit",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
  fontWeight: 550,
  cursor: "pointer",
  flexShrink: 0,
};

function rowStyle(active: boolean): CSSProperties {
  return {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    minHeight: 48,
    boxSizing: "border-box",
    gap: 2,
    width: "100%",
    textAlign: "left",
    padding: "10px 16px",
    border: "none",
    borderLeft: active
      ? "3px solid var(--vp-color-accent, #e8b34b)"
      : "3px solid transparent",
    background: active
      ? "var(--vp-color-accent-soft, rgba(232,179,75,0.14))"
      : "transparent",
    color: "inherit",
    fontFamily: "inherit",
    cursor: "pointer",
  };
}

const badgeStyle: CSSProperties = {
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
  fontWeight: 600,
  color: "var(--vp-color-accent-strong, #f2c66d)",
  overflowWrap: "anywhere",
};

/** Snippet text with the matched words marked, ranges from the index. */
function HighlightedSnippet({ snippet }: { snippet: GlobalSearchSnippet }) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  snippet.highlights.forEach((range, index) => {
    if (range.start > cursor) parts.push(snippet.text.slice(cursor, range.start));
    parts.push(
      <mark
        key={index}
        style={{
          background: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
          color: "inherit",
          fontWeight: 700,
          borderRadius: 3,
          padding: "0 1px",
        }}
      >
        {snippet.text.slice(range.start, range.end)}
      </mark>,
    );
    cursor = range.end;
  });
  if (cursor < snippet.text.length) parts.push(snippet.text.slice(cursor));
  return <>{parts}</>;
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

export function GlobalSearchPanel({
  open,
  onClose,
  documents,
  onOpenDocument,
}: GlobalSearchPanelProps) {
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | GlobalSearchKind>("all");
  const [docTypeFilter, setDocTypeFilter] = useState<string>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Modal dialog: Tab cycles inside, Escape closes exactly this
  // layer, focus restores to the invoker on close.
  useDialogFocusTrap({
    active: open,
    containerRef: panelRef,
    onEscape: onClose,
    initialFocusRef: inputRef,
  });

  // The index is rebuilt whenever the panel opens or the caller hands
  // in a new corpus, so a piece that just locked drops out at once.
  const index = useMemo(() => {
    if (!open) return null;
    const corpus: GlobalSearchDocumentInput[] = documents.map((doc) => ({
      ...doc,
      metadata: doc.metadata
        ? (doc.metadata as GlobalSearchDocumentInput["metadata"])
        : null,
    }));
    return buildGlobalSearchIndex({ documents: corpus });
  }, [open, documents]);

  // Kind-of-piece choices actually present, in a stable reading order.
  const docTypesPresent = useMemo(() => {
    const present = new Set<string>();
    for (const doc of documents) {
      if (typeof doc.docType === "string" && doc.docType.trim()) {
        present.add(doc.docType.trim().toLowerCase());
      }
    }
    const knownOrder = Object.keys(DOC_TYPE_LABELS);
    return [...present].sort(
      (a, b) =>
        (knownOrder.indexOf(a) === -1 ? knownOrder.length : knownOrder.indexOf(a)) -
          (knownOrder.indexOf(b) === -1
            ? knownOrder.length
            : knownOrder.indexOf(b)) || a.localeCompare(b),
    );
  }, [documents]);

  const results = useMemo(() => {
    if (!index || query.trim() === "") return [];
    return searchGlobal(index, query, {
      kinds: kindFilter === "all" ? undefined : [kindFilter],
      docTypes: docTypeFilter === "all" ? undefined : [docTypeFilter],
    });
  }, [index, query, kindFilter, docTypeFilter]);

  // Fresh search every time the panel opens (focus: trap hook above).
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setKindFilter("all");
    setDocTypeFilter("all");
    setActiveIndex(0);
  }, [open]);

  // Keep the active row valid as results shrink.
  useEffect(() => {
    setActiveIndex((current) =>
      results.length === 0 ? 0 : Math.min(current, results.length - 1),
    );
  }, [results]);

  // Scroll the active row into view during keyboard navigation.
  useEffect(() => {
    const active = results[activeIndex];
    if (!active) return;
    document
      .getElementById(`vp-global-search-option-${active.key}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results]);

  if (!open) return null;

  const hasQuery = query.trim() !== "";
  const filtersActive = kindFilter !== "all" || docTypeFilter !== "all";
  const excludedPrivate = index?.stats.excludedPrivate ?? 0;
  const searchableCount = index?.stats.documents ?? 0;

  const openResult = (result: GlobalSearchResult) => {
    if (!result.documentId) return;
    onOpenDocument(result.documentId, result);
    onClose();
  };

  const move = (delta: number) => {
    if (results.length === 0) return;
    setActiveIndex(
      (activeIndex + delta + results.length) % results.length,
    );
  };

  const onInputKeyDown = (event: React.KeyboardEvent) => {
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
      case "Enter": {
        event.preventDefault();
        const result = results[activeIndex];
        if (result) openResult(result);
        break;
      }
      // Escape is owned by useDialogFocusTrap (one layer per press).
    }
  };

  const clearSearch = () => {
    setQuery("");
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const resetFilters = () => {
    setKindFilter("all");
    setDocTypeFilter("all");
    setActiveIndex(0);
  };

  const activeId =
    results.length > 0
      ? `vp-global-search-option-${results[activeIndex]?.key}`
      : undefined;

  const statusText = !hasQuery
    ? searchableCount === 1
      ? "1 piece ready to search."
      : `${searchableCount} pieces ready to search.`
    : results.length === 0
      ? `No matches for “${query.trim()}”.`
      : results.length === 1
        ? "1 match found."
        : `${results.length} matches found.`;

  return (
    <div
      style={overlayStyle}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`@keyframes vp-global-search-in{from{transform:translateY(10px);opacity:0}}@media (prefers-reduced-motion: reduce){.vp-global-search{animation:none!important}}html[data-vp-motion="reduced"] .vp-global-search{animation:none!important}`}</style>
      <div
        ref={panelRef}
        className="vp-global-search"
        style={{
          ...panelStyle,
          animation: "vp-global-search-in var(--vp-motion-med, 220ms ease)",
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Search everything"
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            padding: "14px 16px 2px",
            flexShrink: 0,
          }}
        >
          <div style={{ flex: "1 1 auto", minWidth: 0 }}>
            <div
              style={{
                fontSize: "var(--vp-text-lg, 1.1875rem)",
                lineHeight: 1.3,
                fontWeight: 650,
                overflowWrap: "anywhere",
              }}
            >
              Search everything
            </div>
            <div style={mutedText}>
              Find a line, title, or tag across all your pieces, then tap a
              result to open it.
            </div>
          </div>
          <button type="button" style={smallButtonStyle} onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ padding: "10px 16px 0", flexShrink: 0 }}>
          <label
            htmlFor="vp-global-search-input"
            style={{
              display: "block",
              fontSize: "var(--vp-text-sm, 0.875rem)",
              lineHeight: 1.45,
              fontWeight: 600,
              marginBottom: 6,
            }}
          >
            Words to find
          </label>
          <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
            <input
              id="vp-global-search-input"
              ref={inputRef}
              style={{
                flex: "1 1 auto",
                minWidth: 0,
                boxSizing: "border-box",
                padding: "12px 14px",
                minHeight: 52,
                fontSize: "var(--vp-text-base, 1rem)",
                lineHeight: 1.45,
                fontFamily: "inherit",
                background: "var(--vp-color-surface, #17181d)",
                color: "inherit",
                border: "1px solid var(--vp-color-border-strong, #3a3e4c)",
                borderRadius: "var(--vp-radius-md, 10px)",
                outline: "none",
              }}
              value={query}
              placeholder="Type words from the piece…"
              role="combobox"
              aria-expanded={hasQuery}
              aria-controls="vp-global-search-list"
              aria-activedescendant={activeId}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onInputKeyDown}
            />
            {hasQuery ? (
              <button type="button" style={smallButtonStyle} onClick={clearSearch}>
                Clear
              </button>
            ) : null}
          </div>
          <div style={{ ...mutedText, marginTop: 6 }}>
            Every word must match. Put words in “quotes” to find that exact
            phrase.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            padding: "12px 16px 0",
            flexShrink: 0,
          }}
          role="group"
          aria-label="Show results from"
        >
          {KIND_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              style={chipStyle(kindFilter === filter.value)}
              aria-pressed={kindFilter === filter.value}
              onClick={() => {
                setKindFilter(filter.value);
                setActiveIndex(0);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {docTypesPresent.length > 1 ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              padding: "8px 16px 0",
              flexShrink: 0,
            }}
            role="group"
            aria-label="Only search these kinds of pieces"
          >
            <button
              type="button"
              style={chipStyle(docTypeFilter === "all")}
              aria-pressed={docTypeFilter === "all"}
              onClick={() => {
                setDocTypeFilter("all");
                setActiveIndex(0);
              }}
            >
              All kinds
            </button>
            {docTypesPresent.map((docType) => (
              <button
                key={docType}
                type="button"
                style={chipStyle(docTypeFilter === docType)}
                aria-pressed={docTypeFilter === docType}
                onClick={() => {
                  setDocTypeFilter(docType);
                  setActiveIndex(0);
                }}
              >
                {docTypeFilterLabel(docType)}
              </button>
            ))}
          </div>
        ) : null}

        <div
          style={{ ...mutedText, padding: "12px 16px 0", flexShrink: 0 }}
          role="status"
          aria-live="polite"
        >
          {statusText}
          {excludedPrivate > 0
            ? ` ${excludedPrivate} locked private ${
                excludedPrivate === 1 ? "piece is" : "pieces are"
              } not searched.`
            : ""}
        </div>

        <div
          id="vp-global-search-list"
          role="listbox"
          aria-label="Search results"
          style={{
            overflowY: "auto",
            overscrollBehavior: "contain",
            WebkitOverflowScrolling: "touch",
            minHeight: 0,
            padding: "6px 0 8px",
          }}
        >
          {!hasQuery ? (
            <div
              style={{
                padding: "16px",
                fontSize: "var(--vp-text-base, 1rem)",
                lineHeight: 1.5,
                color: "var(--vp-color-muted, #9ba1b1)",
                overflowWrap: "anywhere",
              }}
            >
              Start typing above. Titles, tags, section names, and the words
              inside each piece are all searched.
            </div>
          ) : results.length === 0 ? (
            <div style={{ padding: "16px" }}>
              <div
                style={{
                  fontSize: "var(--vp-text-base, 1rem)",
                  lineHeight: 1.5,
                  color: "var(--vp-color-muted, #9ba1b1)",
                  overflowWrap: "anywhere",
                }}
              >
                Nothing matches “{query.trim()}”
                {filtersActive ? " with these filters on" : ""}. Try fewer
                words, or check the spelling.
              </div>
              {filtersActive ? (
                <button
                  type="button"
                  style={{ ...smallButtonStyle, marginTop: 12 }}
                  onClick={resetFilters}
                >
                  Show everything again
                </button>
              ) : null}
            </div>
          ) : (
            results.map((result, resultIndex) => {
              const active = resultIndex === activeIndex;
              const kindLabel = result.kind === "section" ? "Section" : "Piece";
              const metaLine = [
                matchedInLabel(result),
                updatedLabel(result.updatedAt),
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <button
                  key={result.key}
                  id={`vp-global-search-option-${result.key}`}
                  type="button"
                  role="option"
                  aria-selected={active}
                  aria-label={[
                    kindLabel,
                    result.title,
                    result.contextLabel,
                    result.isPrivate ? "Private piece, currently unlocked" : "",
                    metaLine,
                  ]
                    .filter(Boolean)
                    .join(". ")}
                  style={rowStyle(active)}
                  onMouseEnter={() => setActiveIndex(resultIndex)}
                  onClick={() => openResult(result)}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      flexWrap: "wrap",
                      gap: "2px 12px",
                    }}
                  >
                    <span
                      style={{
                        flex: "1 1 180px",
                        minWidth: 0,
                        overflowWrap: "anywhere",
                        fontSize: "var(--vp-text-base, 1rem)",
                        lineHeight: 1.45,
                        fontWeight: 600,
                      }}
                    >
                      {result.title}
                    </span>
                    <span style={badgeStyle}>{kindLabel}</span>
                    {result.isPrivate ? (
                      <span style={badgeStyle}>Private, unlocked</span>
                    ) : null}
                  </span>
                  <span style={mutedText}>{result.contextLabel}</span>
                  {result.snippet ? (
                    <span
                      style={{
                        fontSize: "var(--vp-text-sm, 0.875rem)",
                        lineHeight: 1.5,
                        overflowWrap: "anywhere",
                      }}
                    >
                      <HighlightedSnippet snippet={result.snippet} />
                    </span>
                  ) : null}
                  {metaLine ? <span style={mutedText}>{metaLine}</span> : null}
                </button>
              );
            })
          )}
        </div>

        <div
          style={{
            padding: "8px 16px",
            borderTop: "1px solid var(--vp-color-border, #2b2e38)",
            ...mutedText,
            display: "flex",
            flexWrap: "wrap",
            flexShrink: 0,
            gap: "4px 14px",
          }}
        >
          <span>Arrow keys: move</span>
          <span>Enter: open</span>
          <span>Esc: close</span>
        </div>
      </div>
    </div>
  );
}
