import type { CSSProperties } from "react";
import { docTypeDefaults } from "../board";
import type {
  LibraryDocumentSummary,
  LibrarySearchSnippet,
} from "../screens/libraryWiring";
import {
  DOC_TYPE_SPINE,
  cardEntranceDelayMs,
  isPrivateSummary,
} from "../screens/libraryWiring";
import { TrashIcon } from "../icons";
import { formatUpdatedAt, pluralize } from "./format";

interface DocumentCardProps {
  document: LibraryDocumentSummary;
  confirmingDelete: boolean;
  deleteBusy: boolean;
  onOpen: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => void;
  /** Position in the list, for the capped entrance stagger. */
  index?: number;
  /**
   * Search body context (plain documents only — the search index
   * never produces one for a private entry).
   */
  snippet?: LibrarySearchSnippet | null;
}

export function DocumentCard({
  document: doc,
  confirmingDelete,
  deleteBusy,
  onOpen,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  index = 0,
  snippet = null,
}: DocumentCardProps) {
  const title = doc.title.trim();
  const displayTitle = title || "Untitled";
  const defaults = docTypeDefaults(doc.docType);
  const typeLabel = defaults.label;
  const isPrivate = isPrivateSummary(doc);
  // Folder/tags only ever come from stored metadata; a private
  // document's real folder/tags are inside its ciphertext and are
  // never shown here.
  const folder = isPrivate ? undefined : doc.metadata.folder;
  const tags = isPrivate ? [] : (doc.metadata.tags ?? []);
  const cardStyle = {
    "--vp-g6-spine": DOC_TYPE_SPINE[doc.docType],
    animationDelay: `${cardEntranceDelayMs(index)}ms`,
  } as CSSProperties;
  return (
    <li className="vp-doc-card vp-g6-card" style={cardStyle}>
      <span className="vp-g6-spine" aria-hidden={true} />
      <div className="vp-doc-card__row">
        <button
          type="button"
          className="vp-doc-card__main"
          onClick={() => onOpen(doc.id)}
          aria-label={`Open ${displayTitle}`}
        >
          <span
            className={
              title
                ? "vp-doc-card__title"
                : "vp-doc-card__title vp-doc-card__title--untitled"
            }
          >
            {displayTitle}
          </span>
          <span className="vp-doc-card__meta">
            <span className="vp-g6-type-mark" aria-hidden={true}>
              {defaults.iconText}
            </span>
            <span>{typeLabel}</span>
            {isPrivate && (
              <>
                <span aria-hidden={true}>·</span>
                <span style={privateBadgeStyle}>Private</span>
              </>
            )}
            <span aria-hidden={true}>·</span>
            <span>{formatUpdatedAt(doc.updatedAt)}</span>
            {!isPrivate && (
              <>
                <span aria-hidden={true}>·</span>
                <span>
                  {doc.wordCount.toLocaleString()}{" "}
                  {pluralize(doc.wordCount, "word")}
                </span>
              </>
            )}
            {folder && (
              <>
                <span aria-hidden={true}>·</span>
                <span>{folder}</span>
              </>
            )}
            {tags.length > 0 && (
              <>
                <span aria-hidden={true}>·</span>
                <span>{tags.map((tag) => `#${tag}`).join(" ")}</span>
              </>
            )}
          </span>
          {snippet && !isPrivate && (
            <span className="vp-g6-snippet">
              {snippet.text.slice(0, snippet.highlightStart)}
              <mark>
                {snippet.text.slice(
                  snippet.highlightStart,
                  snippet.highlightEnd,
                )}
              </mark>
              {snippet.text.slice(snippet.highlightEnd)}
            </span>
          )}
        </button>
        <button
          type="button"
          className="vp-icon-btn vp-doc-card__delete"
          onClick={() => onRequestDelete(doc.id)}
          disabled={confirmingDelete || deleteBusy}
          aria-label={`Delete ${displayTitle}`}
        >
          <TrashIcon />
        </button>
      </div>
      {confirmingDelete && (
        <div className="vp-confirm" role="group" aria-label={`Confirm deleting ${displayTitle}`}>
          <p className="vp-confirm__text">
            Delete “{displayTitle}”? This can’t be undone.
          </p>
          <div className="vp-confirm__actions">
            <button
              type="button"
              className="vp-btn"
              onClick={onCancelDelete}
              disabled={deleteBusy}
            >
              Keep it
            </button>
            <button
              type="button"
              className="vp-btn vp-btn--danger"
              onClick={() => onConfirmDelete(doc.id)}
              disabled={deleteBusy}
            >
              {deleteBusy ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

const privateBadgeStyle: CSSProperties = {
  color: "var(--vp-color-accent, #e8b34b)",
  fontWeight: 600,
};
