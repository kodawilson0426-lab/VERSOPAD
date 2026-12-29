import type { CSSProperties, ReactNode } from "react";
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
import { ChevronDownIcon, ChevronRightIcon, TrashIcon } from "../icons";
import { formatUpdatedAt, pluralize } from "./format";

/*
 * DocumentCard as a pad spine on the library shelf (identity lane 5,
 * docs/BUILD-PAPER-IDENTITY.md §7.1). The kind is read off the spine
 * band in vertical instrument type; thread ticks stitch the band edge,
 * one tick per length band (the summary carries no rhyme data, so the
 * ticks tally length — they never pretend to be rhyme families).
 * Tap opens. Secondary acts (read / duplicate / make file / pin /
 * delete) live behind one labelled Acts toggle instead of a permanent
 * action row under every card; pinned/private state stays visible as
 * stamps on the spine whether acts are open or not.
 */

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
  /** Pinned to the top of the shelf: shown as a stamp on the spine. */
  pinned?: boolean;
  /** Secondary acts, rendered in the ruled acts row when open. */
  acts?: ReactNode;
  actsOpen?: boolean;
  onToggleActs?: () => void;
}

/** Spine word: the kind read off the band; kept short so the band
 *  never forces a tall card (density, §4.4). */
const SPINE_WORD: Record<string, string> = {
  song: "Song", novel: "Novel", poem: "Poem",
  screenplay: "Script", journal: "Journal", general: "General",
};

/** Length tally: 1 tick per started 250 words, capped at 8. */
function threadTicks(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return 1;
  return Math.min(8, Math.ceil(wordCount / 250));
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
  pinned = false,
  acts,
  actsOpen = false,
  onToggleActs,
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
  const ticks = threadTicks(isPrivate ? 0 : doc.wordCount);
  const cardStyle = {
    "--vp-spine": DOC_TYPE_SPINE[doc.docType],
    "--vp-g6-spine": DOC_TYPE_SPINE[doc.docType],
    animationDelay: `${cardEntranceDelayMs(index)}ms`,
  } as CSSProperties;
  return (
    <li className="vp-doc-card vp-g6-card" style={cardStyle}>
      <div className="vp-doc-card__row">
        <span className="vp-l5-spine-band" aria-hidden={true}>
          <span className="vp-g6-type-mark">{SPINE_WORD[doc.docType] ?? typeLabel}</span>
          <span className="vp-g6-spine">
            {Array.from({ length: ticks }, (_, i) => (
              <i key={i} />
            ))}
          </span>
        </span>
        <button
          type="button"
          className="vp-doc-card__main"
          onClick={() => onOpen(doc.id)}
          aria-label={`Open ${displayTitle}, ${typeLabel}`}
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
            {isPrivate && <span className="vp-l5-stamp">Private</span>}
            {pinned && (
              <span className="vp-l5-stamp vp-l5-stamp--ink">Pinned</span>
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
        {onToggleActs ? (
          <button
            type="button"
            className="vp-l5-acts-toggle"
            aria-expanded={actsOpen}
            aria-label={`${actsOpen ? "Hide" : "Show"} actions for ${displayTitle}`}
            onClick={onToggleActs}
          >
            Acts{" "}
            {actsOpen ? (
              <ChevronDownIcon size={14} />
            ) : (
              <ChevronRightIcon size={14} />
            )}
          </button>
        ) : (
          <button
            type="button"
            className="vp-icon-btn vp-doc-card__delete"
            onClick={() => onRequestDelete(doc.id)}
            disabled={confirmingDelete || deleteBusy}
            aria-label={`Delete ${displayTitle}`}
          >
            <TrashIcon />
          </button>
        )}
      </div>
      {actsOpen && onToggleActs && (
        <div
          className="vp-j4-card-actions"
          role="group"
          aria-label={`Actions for ${displayTitle}`}
        >
          {acts}
          <button
            type="button"
            className="vp-j4-icon-btn vp-j4-icon-btn--danger"
            onClick={() => onRequestDelete(doc.id)}
            disabled={confirmingDelete || deleteBusy}
            aria-label={`Delete ${displayTitle}`}
          >
            <TrashIcon size={16} />
            Delete
          </button>
        </div>
      )}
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
