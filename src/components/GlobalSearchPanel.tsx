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
// the margin-note grammar in panels.css, mirroring CommandPalette:
// ruled rows, match inked amber, mono tallies. Focus trap:
// useDialogFocusTrap below, unchanged.
//
// Readability: plain labels everywhere ("Search everything",
// "Pieces", "Sections"), a visible label on the search box, rows at
// least 48dp tall, body text >= 14px at line-height >= 1.45, and no
// truncated text — titles, context, and snippets wrap.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import "./panels.css";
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

/** Snippet text with the matched words marked, ranges from the index. */
function HighlightedSnippet({ snippet }: { snippet: GlobalSearchSnippet }) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  snippet.highlights.forEach((range, index) => {
    if (range.start > cursor) parts.push(snippet.text.slice(cursor, range.start));
    parts.push(
      <mark key={index} className="vp-pad-dialog__mark">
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
      className="vp-pad-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="vp-pad-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search everything"
      >
        <div className="vp-pad-dialog__header">
          <div className="vp-pad__header-text">
            <div className="vp-pad-dialog__title">Search everything</div>
            <div className="vp-pad-dialog__subtitle">
              Find a line, title, or tag across all your pieces, then tap a
              result to open it.
            </div>
          </div>
          <button type="button" className="vp-pad__btn" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="vp-pad-dialog__search">
          <label htmlFor="vp-global-search-input" className="vp-pad__label">
            Words to find
          </label>
          <div className="vp-pad-dialog__search-row">
            <input
              id="vp-global-search-input"
              ref={inputRef}
              className="vp-pad-dialog__input"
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
              <button type="button" className="vp-pad__btn" onClick={clearSearch}>
                Clear
              </button>
            ) : null}
          </div>
          <div className="vp-pad-dialog__explain">
            Every word must match. Put words in “quotes” to find that exact
            phrase.
          </div>
        </div>

        <div
          className="vp-pad-dialog__filters"
          role="group"
          aria-label="Show results from"
        >
          {KIND_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className="vp-pad__chip"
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
            className="vp-pad-dialog__filters vp-pad-dialog__filters--tight"
            role="group"
            aria-label="Only search these kinds of pieces"
          >
            <button
              type="button"
              className="vp-pad__chip"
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
                className="vp-pad__chip"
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
          className="vp-pad-dialog__status"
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
          className="vp-pad-dialog__list"
        >
          {!hasQuery ? (
            <div className="vp-pad-dialog__empty">
              Start typing above. Titles, tags, section names, and the words
              inside each piece are all searched.
            </div>
          ) : results.length === 0 ? (
            <div className="vp-pad-dialog__empty">
              <div>
                Nothing matches “{query.trim()}”
                {filtersActive ? " with these filters on" : ""}. Try fewer
                words, or check the spelling.
              </div>
              {filtersActive ? (
                <button
                  type="button"
                  className="vp-pad__btn vp-pad-dialog__empty-action"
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
                  className={`vp-pad-dialog__row${active ? " vp-pad-dialog__row--active" : ""}`}
                  onMouseEnter={() => setActiveIndex(resultIndex)}
                  onClick={() => openResult(result)}
                >
                  <span className="vp-pad-dialog__row-main">
                    <span className="vp-pad-dialog__row-name vp-pad-dialog__row-name--strong">
                      {result.title}
                    </span>
                    <span className="vp-pad__stamp vp-pad__stamp--accent">{kindLabel}</span>
                    {result.isPrivate ? (
                      <span className="vp-pad__stamp vp-pad__stamp--accent">Private, unlocked</span>
                    ) : null}
                  </span>
                  <span className="vp-pad-dialog__explain">{result.contextLabel}</span>
                  {result.snippet ? (
                    <span className="vp-pad-dialog__snippet">
                      <HighlightedSnippet snippet={result.snippet} />
                    </span>
                  ) : null}
                  {metaLine ? <span className="vp-pad-dialog__hint">{metaLine}</span> : null}
                </button>
              );
            })
          )}
        </div>

        <div className="vp-pad-dialog__footer">
          <span>Arrow keys: move</span>
          <span>Enter: open</span>
          <span>Esc: close</span>
        </div>
      </div>
    </div>
  );
}
