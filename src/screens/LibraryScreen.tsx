import { useCallback, useEffect, useRef, useState } from "react";
import type { DocumentSummary } from "../contract";
import { createDocument, deleteDocument, listDocuments } from "../native/bridge";
import { DocumentCard } from "../components/DocumentCard";
import { errorMessage, isNotFound, pluralize } from "../components/format";
import { AlertIcon, ImportIcon, LogoMark, PlusIcon, RefreshIcon } from "../icons";
import { importFromFile } from "../components/importExport";

interface LibraryScreenProps {
  onOpen: (documentId: string) => void;
}

type LoadState = "loading" | "ready" | "error";

export function LibraryScreen({ onOpen }: LibraryScreenProps) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);
    try {
      const docs = await listDocuments();
      setDocuments([...docs].sort((a, b) => b.updatedAt - a.updatedAt));
      setLoadState("ready");
    } catch (error) {
      setLoadError(errorMessage(error));
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (createFormOpen) titleInputRef.current?.focus();
  }, [createFormOpen]);

  const submitCreate = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    setActionError(null);
    try {
      const doc = await createDocument(newTitle.trim() || "Untitled");
      setCreateFormOpen(false);
      setNewTitle("");
      onOpen(doc.id);
    } catch (error) {
      setActionError(`Couldn’t create the document: ${errorMessage(error)}`);
    } finally {
      setCreating(false);
    }
  }, [creating, newTitle, onOpen]);

  const handleImport = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    setActionError(null);
    setImportNotice(null);
    try {
      const outcome = await importFromFile();
      if (!outcome.cancelled) {
        setImportNotice(
          outcome.importedTitles.length === 1
            ? `Imported “${outcome.importedTitles[0]}” as a new document.`
            : `Imported ${outcome.importedTitles.length} documents as new copies.`,
        );
        await load();
      }
    } catch (error) {
      setActionError(`Import failed: ${errorMessage(error)}`);
    } finally {
      setImporting(false);
    }
  }, [importing, load]);

  const confirmDelete = useCallback(async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      const deleted = await deleteDocument(id);
      if (!deleted) {
        setActionError("That document couldn’t be deleted. It may already be gone.");
        return;
      }
      setDocuments((docs) => docs.filter((doc) => doc.id !== id));
      setConfirmDeleteId(null);
    } catch (error) {
      if (isNotFound(error)) {
        // Already gone on the native side — drop it from the list too.
        setDocuments((docs) => docs.filter((doc) => doc.id !== id));
        setConfirmDeleteId(null);
      } else {
        setActionError(`Couldn’t delete the document: ${errorMessage(error)}`);
      }
    } finally {
      setDeletingId(null);
    }
  }, []);

  return (
    <main className="vp-screen" aria-label="Document library">
      <div className="vp-library__scroll">
        <div className="vp-library__inner">
          <header className="vp-library__header">
            <span className="vp-logo">
              <LogoMark size={40} />
            </span>
            <div>
              <h1 className="vp-library__wordmark">VersoPad</h1>
              <p className="vp-library__tagline">Your verses, on this device.</p>
            </div>
            {loadState === "ready" && documents.length > 0 && (
              <span className="vp-library__count">
                {documents.length} {pluralize(documents.length, "document")}
              </span>
            )}
          </header>

          {actionError && (
            <div className="vp-banner" role="alert">
              <span className="vp-banner__icon">
                <AlertIcon />
              </span>
              <span className="vp-banner__text">{actionError}</span>
              <button
                type="button"
                className="vp-btn vp-btn--ghost"
                onClick={() => setActionError(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {importNotice && (
            <div className="vp-banner vp-banner--info" role="status">
              <span className="vp-banner__text">{importNotice}</span>
              <button
                type="button"
                className="vp-btn vp-btn--ghost"
                onClick={() => setImportNotice(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {createFormOpen ? (
            <form
              className="vp-create-form"
              onSubmit={(event) => {
                event.preventDefault();
                void submitCreate();
              }}
            >
              <label className="vp-create-form__label" htmlFor="vp-new-title">
                New document
              </label>
              <input
                id="vp-new-title"
                ref={titleInputRef}
                className="vp-input"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setCreateFormOpen(false);
                    setNewTitle("");
                  }
                }}
                placeholder="Title — or leave blank for “Untitled”"
                maxLength={500}
                autoComplete="off"
                enterKeyHint="done"
              />
              <p className="vp-create-form__hint">
                You can rename it any time while writing. Everything autosaves
                on this device.
              </p>
              <div className="vp-create-form__actions">
                <button
                  type="button"
                  className="vp-btn"
                  onClick={() => {
                    setCreateFormOpen(false);
                    setNewTitle("");
                  }}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vp-btn vp-btn--primary"
                  disabled={creating}
                >
                  {creating ? "Creating…" : "Create & write"}
                </button>
              </div>
            </form>
          ) : (
            <div className="vp-library__actions">
              <button
                type="button"
                className="vp-btn vp-btn--primary vp-create-btn"
                onClick={() => setCreateFormOpen(true)}
              >
                <PlusIcon />
                New document
              </button>
              <button
                type="button"
                className="vp-btn vp-import-btn"
                onClick={() => void handleImport()}
                disabled={importing}
              >
                <ImportIcon size={19} />
                {importing ? "Importing…" : "Import"}
              </button>
            </div>
          )}

          {loadState === "loading" && (
            <div className="vp-state" aria-busy="true">
              <span className="vp-spinner" aria-hidden={true} />
              <p className="vp-state__body">Loading your documents…</p>
            </div>
          )}

          {loadState === "error" && (
            <div className="vp-state" role="alert">
              <span className="vp-banner__icon">
                <AlertIcon size={28} />
              </span>
              <h2 className="vp-state__title">Couldn’t load your library</h2>
              <p className="vp-state__body">{loadError}</p>
              <button
                type="button"
                className="vp-btn vp-btn--primary"
                onClick={() => void load()}
              >
                <RefreshIcon />
                Try again
              </button>
            </div>
          )}

          {loadState === "ready" && documents.length === 0 && (
            <section className="vp-empty" aria-label="No documents yet">
              <span className="vp-empty__mark">
                <LogoMark size={52} />
              </span>
              <h2 className="vp-empty__title">No verses yet</h2>
              <p className="vp-empty__body">
                Tap “New document” to start your first piece. VersoPad saves
                automatically as you write and counts estimated syllables for
                every line, so you can feel the flow while you draft.
              </p>
              {!createFormOpen && (
                <button
                  type="button"
                  className="vp-btn vp-btn--primary"
                  onClick={() => setCreateFormOpen(true)}
                >
                  <PlusIcon />
                  Write your first piece
                </button>
              )}
            </section>
          )}

          {loadState === "ready" && documents.length > 0 && (
            <ul className="vp-doc-list" aria-label="Documents">
              {documents.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  confirmingDelete={confirmDeleteId === doc.id}
                  deleteBusy={deletingId === doc.id}
                  onOpen={onOpen}
                  onRequestDelete={setConfirmDeleteId}
                  onCancelDelete={() => setConfirmDeleteId(null)}
                  onConfirmDelete={(id) => void confirmDelete(id)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
