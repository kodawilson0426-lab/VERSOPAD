import type { CSSProperties } from "react";
import { docTypeDefaults } from "../board";
import type { LibraryDocumentSummary } from "../screens/libraryWiring";
import { isPrivateSummary } from "../screens/libraryWiring";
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
}

export function DocumentCard({
  document: doc,
  confirmingDelete,
  deleteBusy,
  onOpen,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: DocumentCardProps) {
  const title = doc.title.trim();
  const displayTitle = title || "Untitled";
  const typeLabel = docTypeDefaults(doc.docType).label;
  const isPrivate = isPrivateSummary(doc);
  // Folder/tags only ever come from stored metadata; a private
  // document's real folder/tags are inside its ciphertext and are
  // never shown here.
  const folder = isPrivate ? undefined : doc.metadata.folder;
  const tags = isPrivate ? [] : (doc.metadata.tags ?? []);
  return (
    <li className="vp-doc-card">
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
