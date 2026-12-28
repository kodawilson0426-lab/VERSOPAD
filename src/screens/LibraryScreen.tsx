import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { DocumentType } from "../contract";
import {
  createDocument,
  deleteDocument,
  listDocuments,
  loadDocument,
  saveDocument,
  type DocumentSummaryV3,
} from "../native/bridge";
import { DocumentCard } from "../components/DocumentCard";
import { BinderPanel } from "../components/BinderPanel";
import { JournalHome } from "../components/JournalHome";
import { InboxPanel } from "../components/InboxPanel";
const SyncPanel = lazy(() =>
  import("../components/SyncPanel").then((m) => ({ default: m.SyncPanel })),
);
import { CommandPalette, type PaletteCommand } from "../components/CommandPalette";
import { errorMessage, isNotFound, pluralize } from "../components/format";
import { pickTextFileM1 } from "../components/m1Bridge";
import { AlertIcon, ImportIcon, LogoMark, PlusIcon, RefreshIcon, SearchIcon } from "../icons";
import { parseImport } from "../export";
import { createInboxStore, type Idea, type InboxStore } from "../creative";
import {
  PRIVATE_TITLE,
  assessPassphrase,
  importPrivate,
  prepareMakePrivate,
  type PrivateDocumentSession,
} from "../journal";
import {
  DOC_TYPE_OPTIONS,
  binderDocumentsFromSummaries,
  bodyJsonFromSeedSections,
  buildLibraryCommands,
  defaultMetadataFor,
  defaultSectionsFor,
  defaultTitleFor,
  detectLibraryImportKind,
  fountainImportDocument,
  isPrivateSummary,
  journalEntriesFromDocuments,
  journalTitleForDateKey,
  metadataEditSavePayload,
  parseJsonBackupImport,
  planBinderEdits,
  seedBodyFor,
  validatePrivateCreate,
  type BackupImportEntry,
  type BinderIntent,
  type LibraryView,
  type WiringMetadata,
} from "./libraryWiring";

/*
 * Library screen (M1; integration lane I1 wiring). Views: library
 * (document cards + BinderPanel organization), journal (JournalHome),
 * inbox (InboxPanel). Creation is docType-aware with specialist
 * defaults and an optional private (encrypted) flow; import handles
 * TXT/Markdown (existing parser), Fountain screenplays, and JSON
 * backups including private entries re-encrypted under new ids.
 * The shared PrivateDocumentSession comes from App; private plaintext
 * is never shown in cards/binder/palette — only JournalHome shows it
 * after an explicit unlock there.
 */

interface LibraryScreenProps {
  onOpen: (documentId: string) => void;
  privateSession: PrivateDocumentSession;
}

type LoadState = "loading" | "ready" | "error";

interface PendingPrivateImport {
  entry: BackupImportEntry;
}

function newSectionId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `section-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function LibraryScreen({ onOpen, privateSession }: LibraryScreenProps) {
  const [documents, setDocuments] = useState<DocumentSummaryV3[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<LibraryView>("library");

  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [createDocType, setCreateDocType] = useState<DocumentType>("song");
  const [newTitle, setNewTitle] = useState("");
  const [makePrivate, setMakePrivate] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [passphraseConfirm, setPassphraseConfirm] = useState("");
  const [creating, setCreating] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [binderBusy, setBinderBusy] = useState(false);
  // Bumped on session lock events so locked/unlocked UI re-renders.
  const [sessionTick, setSessionTick] = useState(0);

  const [journalDetails, setJournalDetails] = useState<
    Map<string, { createdAt: number; bodyText: string }>
  >(() => new Map());
  const [journalBodyError, setJournalBodyError] = useState<string | null>(null);

  const [inboxInit] = useState<{ store: InboxStore | null; error: string | null }>(
    () => {
      try {
        return { store: createInboxStore(), error: null };
      } catch (error) {
        return { store: null, error: errorMessage(error) };
      }
    },
  );
  const inboxStoreRef = useRef<InboxStore | null>(inboxInit.store);
  const inboxError = inboxInit.error;
  const [ideas, setIdeas] = useState<Idea[]>(() => {
    try {
      return inboxStoreRef.current?.list("all") ?? [];
    } catch {
      return [];
    }
  });

  const [pendingPrivateImports, setPendingPrivateImports] = useState<
    PendingPrivateImport[]
  >([]);
  const [privateImportPassphrase, setPrivateImportPassphrase] = useState("");
  const [privateImportError, setPrivateImportError] = useState<string | null>(null);
  const [privateImportBusy, setPrivateImportBusy] = useState(false);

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

  useEffect(
    () => privateSession.subscribe(() => setSessionTick((tick) => tick + 1)),
    [privateSession],
  );

  useEffect(() => {
    if (createFormOpen) titleInputRef.current?.focus();
  }, [createFormOpen]);

  // Ctrl/Cmd-K opens the command palette where a keyboard exists.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const refreshIdeas = useCallback(() => {
    if (inboxStoreRef.current) {
      setIdeas(inboxStoreRef.current.list("all"));
    }
  }, []);

  // Journal details load on demand: summaries have no createdAt (the
  // journal day), and plain entries need bodyText for search. Private
  // documents contribute only their stored createdAt; their stored
  // bodyText is "" and is never used.
  useEffect(() => {
    if (view !== "journal" || loadState !== "ready") return;
    const missing = documents.filter(
      (doc) => doc.docType === "journal" && !journalDetails.has(doc.id),
    );
    if (missing.length === 0) return;
    let cancelled = false;
    void (async () => {
      const loaded = new Map<string, { createdAt: number; bodyText: string }>();
      let failed = 0;
      for (const doc of missing) {
        try {
          const full = await loadDocument(doc.id);
          loaded.set(doc.id, {
            createdAt: full.createdAt,
            bodyText: isPrivateSummary(doc) ? "" : full.bodyText,
          });
        } catch {
          failed += 1;
        }
      }
      if (cancelled) return;
      if (loaded.size > 0) {
        setJournalDetails((prev) => new Map([...prev, ...loaded]));
      }
      setJournalBodyError(
        failed > 0
          ? `${failed} journal ${pluralize(failed, "entry", "entries")} couldn't be loaded in full; they show by last-edited date.`
          : null,
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [view, loadState, documents, journalDetails]);

  /**
   * Create a document with specialist defaults; returns its id.
   * Private: placeholder row first (for the id the ciphertext binds
   * to), then encrypt + save; any failure deletes the placeholder so
   * no empty "Private entry" is left behind.
   */
  const createWithDefaults = useCallback(
    async (input: {
      docType: DocumentType;
      title: string;
      seedText?: string;
      extraMetadata?: WiringMetadata;
      privatePassphrase?: string;
    }): Promise<string> => {
      const metadata: WiringMetadata = {
        ...defaultMetadataFor(input.docType),
        ...(input.extraMetadata ?? {}),
      };
      if (input.privatePassphrase !== undefined) {
        const created = await createDocument({
          title: PRIVATE_TITLE,
          docType: input.docType,
        });
        try {
          const seed = seedBodyFor(input.docType, input.seedText, newSectionId) ?? {
            bodyJson: bodyJsonFromSeedSections(
              defaultSectionsFor(input.docType, newSectionId),
            ),
            bodyText: "",
          };
          const { payload } = await prepareMakePrivate(
            {
              id: created.id,
              title: input.title,
              bodyJson: seed.bodyJson,
              bodyText: seed.bodyText,
              docType: input.docType,
              metadata,
            },
            input.privatePassphrase,
            privateSession,
          );
          await saveDocument(payload);
          return created.id;
        } catch (error) {
          privateSession.lock(created.id);
          await deleteDocument(created.id).catch(() => false);
          throw error;
        }
      }
      const created = await createDocument({
        title: input.title,
        docType: input.docType,
        metadata,
      });
      const seed = seedBodyFor(input.docType, input.seedText, newSectionId);
      if (seed) {
        try {
          // Metadata omitted: bridge preserves the create-time object.
          await saveDocument({ id: created.id, title: input.title, ...seed });
        } catch {
          setNotice(
            `“${input.title}” was created, but its starter section couldn't be saved. It will open with a default section instead.`,
          );
        }
      }
      return created.id;
    },
    [privateSession],
  );

  const openCreateForm = useCallback(
    (docType: DocumentType, priv: boolean) => {
      setCreateDocType(docType);
      setMakePrivate(priv);
      setCreateFormOpen(true);
      setView("library");
    },
    [],
  );

  const closeCreateForm = useCallback(() => {
    setCreateFormOpen(false);
    setNewTitle("");
    setMakePrivate(false);
    setPassphrase("");
    setPassphraseConfirm("");
  }, []);

  const submitCreate = useCallback(async () => {
    if (creating) return;
    if (makePrivate) {
      const problem = validatePrivateCreate(passphrase, passphraseConfirm);
      if (problem) {
        setActionError(problem);
        return;
      }
    }
    setCreating(true);
    setActionError(null);
    try {
      const title =
        newTitle.trim() || defaultTitleFor(createDocType, new Date());
      const id = await createWithDefaults({
        docType: createDocType,
        title,
        ...(makePrivate ? { privatePassphrase: passphrase } : {}),
      });
      closeCreateForm();
      onOpen(id);
    } catch (error) {
      setActionError(`Couldn't create the document: ${errorMessage(error)}`);
    } finally {
      setCreating(false);
    }
  }, [
    creating,
    makePrivate,
    passphrase,
    passphraseConfirm,
    newTitle,
    createDocType,
    createWithDefaults,
    closeCreateForm,
    onOpen,
  ]);

  const confirmDelete = useCallback(
    async (id: string) => {
      setDeletingId(id);
      setActionError(null);
      try {
        const deleted = await deleteDocument(id);
        if (!deleted) {
          setActionError("That document couldn't be deleted. It may already be gone.");
          return;
        }
        privateSession.lock(id);
        setDocuments((docs) => docs.filter((doc) => doc.id !== id));
        setConfirmDeleteId(null);
      } catch (error) {
        if (isNotFound(error)) {
          privateSession.lock(id);
          setDocuments((docs) => docs.filter((doc) => doc.id !== id));
          setConfirmDeleteId(null);
        } else {
          setActionError(`Couldn't delete the document: ${errorMessage(error)}`);
        }
      } finally {
        setDeletingId(null);
      }
    },
    [privateSession],
  );

  /* ---------------- Binder persistence ---------------- */

  const applyBinderIntent = useCallback(
    async (intent: BinderIntent) => {
      const plan = planBinderEdits(documents, intent);
      if (plan.edits.length === 0) {
        if (plan.skippedPrivateIds.length > 0) {
          setNotice(
            "Private entries keep their folder and tags inside the encryption, so they can't be organized from the binder. Open and unlock the entry to change them.",
          );
        }
        return;
      }
      setBinderBusy(true);
      setActionError(null);
      let failures = 0;
      for (const edit of plan.edits) {
        try {
          // Load the full document fresh: body/title pass through
          // untouched and only folder/tags change in the metadata.
          const loaded = await loadDocument(edit.id);
          const payload = metadataEditSavePayload(loaded, edit);
          if (payload) await saveDocument(payload);
        } catch {
          failures += 1;
        }
      }
      setBinderBusy(false);
      if (failures > 0) {
        setActionError(
          `${failures} of ${plan.edits.length} organization ${pluralize(plan.edits.length, "change")} couldn't be saved. Your writing is untouched.`,
        );
      } else if (
        plan.skippedPrivateIds.length > 0 &&
        (intent.kind === "renameFolder" || intent.kind === "renameTag")
      ) {
        setNotice(
          "Renamed for plain documents. Private entries keep their folder and tags inside the encryption and were not changed.",
        );
      }
      await load();
    },
    [documents, load],
  );

  /* ---------------- Import ---------------- */

  const importPlainEntry = useCallback(
    async (input: {
      title: string;
      bodyJson: string;
      bodyText: string;
      docType: DocumentType;
      metadata: WiringMetadata;
    }) => {
      const created = await createDocument({
        title: input.title,
        docType: input.docType,
        metadata: input.metadata,
      });
      await saveDocument({
        id: created.id,
        title: input.title,
        bodyJson: input.bodyJson,
        bodyText: input.bodyText,
      });
    },
    [],
  );

  const handleImport = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    setActionError(null);
    setNotice(null);
    try {
      const picked = await pickTextFileM1();
      if (picked.cancelled) return;
      const kind = detectLibraryImportKind(picked.name, picked.text);
      if (kind === "fountain") {
        const doc = fountainImportDocument(picked.name, picked.text, newSectionId);
        await importPlainEntry({ ...doc, docType: "screenplay" });
        setNotice(`Imported “${doc.title}” as a new screenplay.`);
        await load();
        return;
      }
      if (kind === "json") {
        const entries = parseJsonBackupImport(picked.text);
        const plain = entries.filter((entry) => !entry.isPrivate);
        const priv = entries.filter((entry) => entry.isPrivate);
        for (const entry of plain) {
          await importPlainEntry(entry);
        }
        if (priv.length > 0) {
          setPendingPrivateImports((prev) => [
            ...prev,
            ...priv.map((entry) => ({ entry })),
          ]);
        }
        const parts: string[] = [];
        if (plain.length > 0) {
          parts.push(
            plain.length === 1
              ? `Imported “${plain[0].title}” as a new document.`
              : `Imported ${plain.length} documents as new copies.`,
          );
        }
        if (priv.length > 0) {
          parts.push(
            `${priv.length} private ${pluralize(priv.length, "entry", "entries")} need${priv.length === 1 ? "s" : ""} a passphrase below to finish importing.`,
          );
        }
        setNotice(parts.join(" "));
        await load();
        return;
      }
      const parsed = parseImport(picked.name, picked.text);
      if (!parsed.documents.length) {
        throw new Error(
          `“${picked.name}” didn't contain any documents VersoPad could import.`,
        );
      }
      for (const incoming of parsed.documents) {
        await importPlainEntry({
          title: incoming.title.trim() || "Untitled import",
          bodyJson: incoming.bodyJson,
          bodyText: incoming.bodyText,
          docType: "song",
          metadata: {},
        });
      }
      setNotice(
        parsed.documents.length === 1
          ? `Imported “${parsed.documents[0].title.trim() || "Untitled import"}” as a new document.`
          : `Imported ${parsed.documents.length} documents as new copies.`,
      );
      await load();
    } catch (error) {
      setActionError(`Import failed: ${errorMessage(error)}`);
    } finally {
      setImporting(false);
    }
  }, [importing, importPlainEntry, load]);

  const submitPrivateImport = useCallback(async () => {
    const pending = pendingPrivateImports[0];
    if (!pending || privateImportBusy) return;
    if (privateImportPassphrase.length === 0) {
      setPrivateImportError("Enter the passphrase this entry was encrypted with.");
      return;
    }
    setPrivateImportBusy(true);
    setPrivateImportError(null);
    let placeholderId: string | null = null;
    try {
      const created = await createDocument({
        title: PRIVATE_TITLE,
        docType: pending.entry.docType,
      });
      placeholderId = created.id;
      // Decrypt under the backup's id, re-encrypt under the new id.
      // Not adopted into the session: the import stays locked.
      const payload = await importPrivate(
        {
          id: pending.entry.sourceId,
          title: pending.entry.title,
          bodyJson: pending.entry.bodyJson,
          bodyText: pending.entry.bodyText,
          docType: pending.entry.docType,
          metadata: pending.entry.metadata,
        },
        privateImportPassphrase,
        created.id,
      );
      await saveDocument(payload);
      setPendingPrivateImports((prev) => prev.slice(1));
      setPrivateImportPassphrase("");
      setNotice("Private entry imported and locked under its passphrase.");
      await load();
    } catch (error) {
      if (placeholderId) {
        await deleteDocument(placeholderId).catch(() => false);
      }
      setPrivateImportError(errorMessage(error));
    } finally {
      setPrivateImportBusy(false);
    }
  }, [pendingPrivateImports, privateImportBusy, privateImportPassphrase, load]);

  /* ---------------- Journal / inbox actions ---------------- */

  const journalEntries = useMemo(
    () => journalEntriesFromDocuments(documents, journalDetails, privateSession),
    // sessionTick: lock/unlock events must re-derive locked state.
    [documents, journalDetails, privateSession, sessionTick],
  );

  const createJournalEntry = useCallback(
    async (dateKey: string, seedText?: string) => {
      setActionError(null);
      try {
        const id = await createWithDefaults({
          docType: "journal",
          title: journalTitleForDateKey(dateKey),
          ...(seedText ? { seedText } : {}),
        });
        onOpen(id);
      } catch (error) {
        setActionError(`Couldn't create the journal entry: ${errorMessage(error)}`);
      }
    },
    [createWithDefaults, onOpen],
  );

  const unlockJournalEntry = useCallback(
    async (id: string, entryPassphrase: string) => {
      const stored = await loadDocument(id);
      await privateSession.unlock(stored, entryPassphrase);
      setSessionTick((tick) => tick + 1);
    },
    [privateSession],
  );

  const convertIdea = useCallback(
    async (idea: Idea, docType: DocumentType) => {
      const store = inboxStoreRef.current;
      if (!store) throw new Error("The idea inbox isn't available.");
      const payload = store.convertToDocument(idea.id, { docType });
      refreshIdeas();
      let id: string;
      try {
        id = await createWithDefaults({
          docType,
          title: payload.title,
          seedText: payload.bodyText,
          extraMetadata:
            payload.tags.length > 0 ? { tags: payload.tags } : {},
        });
      } catch (error) {
        // Conversion marked the idea before creation; put it back.
        try {
          store.reopen(idea.id);
        } catch {
          // Surface the original creation error either way.
        }
        refreshIdeas();
        throw error;
      }
      store.markConverted(idea.id, id);
      refreshIdeas();
      onOpen(id);
    },
    [createWithDefaults, onOpen, refreshIdeas],
  );

  /* ---------------- Command palette ---------------- */

  const commands = useMemo(
    () =>
      buildLibraryCommands({
        documents,
        view,
        unlockedCount: privateSession.unlockedIds().length,
      }),
    [documents, view, privateSession, paletteOpen, sessionTick],
  );

  const runCommand = useCallback(
    (command: PaletteCommand) => {
      const { id } = command;
      if (id.startsWith("open:")) {
        onOpen(id.slice("open:".length));
      } else if (id.startsWith("new:")) {
        const docType = id.slice("new:".length) as DocumentType;
        openCreateForm(docType, false);
      } else if (id === "new-private") {
        openCreateForm("journal", true);
      } else if (id.startsWith("view:")) {
        setView(id.slice("view:".length) as LibraryView);
      } else if (id === "import") {
        void handleImport();
      } else if (id === "lock-all") {
        privateSession.lockAll();
        setSessionTick((tick) => tick + 1);
        setNotice("All private entries are locked.");
      }
    },
    [onOpen, openCreateForm, handleImport, privateSession],
  );

  const journalCount = documents.filter((doc) => doc.docType === "journal").length;
  const inboxCount = ideas.filter((idea) => idea.status === "inbox").length;
  const passphraseAssessment =
    makePrivate && passphrase.length > 0 ? assessPassphrase(passphrase) : null;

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

          <nav style={viewTabsStyle} aria-label="Library views">
            {(
              [
                { view: "library", label: "Library" },
                {
                  view: "journal",
                  label: journalCount > 0 ? `Journal (${journalCount})` : "Journal",
                },
                {
                  view: "inbox",
                  label: inboxCount > 0 ? `Inbox (${inboxCount})` : "Inbox",
                },
                { view: "sync", label: "Backup & Sync" },
              ] as { view: LibraryView; label: string }[]
            ).map((tab) => (
              <button
                key={tab.view}
                type="button"
                style={view === tab.view ? viewTabActiveStyle : viewTabStyle}
                aria-pressed={view === tab.view}
                onClick={() => setView(tab.view)}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              style={viewTabStyle}
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
            >
              <SearchIcon size={16} /> Commands
            </button>
          </nav>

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

          {notice && (
            <div className="vp-banner vp-banner--info" role="status">
              <span className="vp-banner__text">{notice}</span>
              <button
                type="button"
                className="vp-btn vp-btn--ghost"
                onClick={() => setNotice(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {pendingPrivateImports.length > 0 && (
            <form
              className="vp-create-form"
              aria-label="Finish importing a private entry"
              onSubmit={(event) => {
                event.preventDefault();
                void submitPrivateImport();
              }}
            >
              <span className="vp-create-form__label">
                Private entry import
                {pendingPrivateImports.length > 1
                  ? ` (1 of ${pendingPrivateImports.length})`
                  : ""}
              </span>
              <p className="vp-create-form__hint">
                This backup contains an encrypted entry. Enter the passphrase
                it was encrypted with; it will be re-encrypted as a new
                document and stay locked. Nothing is imported without the
                passphrase.
              </p>
              <input
                className="vp-input"
                type="password"
                value={privateImportPassphrase}
                onChange={(event) => setPrivateImportPassphrase(event.target.value)}
                placeholder="Passphrase for this entry"
                autoComplete="current-password"
                aria-label="Passphrase for the imported private entry"
              />
              {privateImportError && (
                <p style={errorTextStyle} role="alert">
                  {privateImportError}
                </p>
              )}
              <div className="vp-create-form__actions">
                <button
                  type="button"
                  className="vp-btn"
                  disabled={privateImportBusy}
                  onClick={() => {
                    setPendingPrivateImports((prev) => prev.slice(1));
                    setPrivateImportPassphrase("");
                    setPrivateImportError(null);
                  }}
                >
                  Skip this entry
                </button>
                <button
                  type="submit"
                  className="vp-btn vp-btn--primary"
                  disabled={privateImportBusy}
                >
                  {privateImportBusy ? "Decrypting…" : "Import private entry"}
                </button>
              </div>
            </form>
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
              <h2 className="vp-state__title">Couldn't load your library</h2>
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

          {loadState === "ready" && view === "journal" && (
            <>
              {journalBodyError && (
                <div className="vp-banner vp-banner--info" role="status">
                  <span className="vp-banner__text">{journalBodyError}</span>
                </div>
              )}
              <JournalHome
                entries={journalEntries}
                onSelectEntry={onOpen}
                onNewEntry={(dateKey) => void createJournalEntry(dateKey)}
                onUsePrompt={(promptText, dateKey) =>
                  void createJournalEntry(dateKey, promptText)
                }
                onUnlockEntry={unlockJournalEntry}
                onLockEntry={(id) => {
                  privateSession.lock(id);
                  setSessionTick((tick) => tick + 1);
                }}
                onLockAll={() => {
                  privateSession.lockAll();
                  setSessionTick((tick) => tick + 1);
                }}
                autoLockMinutes={
                  privateSession.autoLockMs === null
                    ? null
                    : Math.round(privateSession.autoLockMs / 60_000)
                }
              />
            </>
          )}

          {loadState === "ready" && view === "inbox" && (
            inboxError || !inboxStoreRef.current ? (
              <div className="vp-state" role="alert">
                <h2 className="vp-state__title">Idea inbox unavailable</h2>
                <p className="vp-state__body">
                  {inboxError ?? "Local storage for ideas couldn't be opened."}
                </p>
              </div>
            ) : (
              <InboxPanel
                ideas={ideas}
                onCaptureIdea={({ text, tags }) => {
                  inboxStoreRef.current?.capture(text, tags);
                  refreshIdeas();
                }}
                onConvertIdea={convertIdea}
                onArchiveIdea={(idea) => {
                  inboxStoreRef.current?.archive(idea.id);
                  refreshIdeas();
                }}
                onReopenIdea={(idea) => {
                  inboxStoreRef.current?.reopen(idea.id);
                  refreshIdeas();
                }}
                onDeleteIdea={(idea) => {
                  inboxStoreRef.current?.remove(idea.id);
                  refreshIdeas();
                }}
              />
            )
          )}

          {loadState === "ready" && view === "sync" && (
            <Suspense fallback={<p>Loading backup &amp; sync…</p>}>
            <SyncPanel
              onLibraryChanged={async (replacedIds) => {
                // A replaced document may have been unlocked in the
                // session; its held plaintext is now stale — lock it.
                for (const id of replacedIds ?? []) privateSession.lock(id);
                setJournalDetails(new Map());
                await load();
              }}
            />
            </Suspense>
          )}

          {loadState === "ready" && view === "library" && (
            <>
              {createFormOpen ? (
                <form
                  className="vp-create-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitCreate();
                  }}
                >
                  <span className="vp-create-form__label">New document</span>
                  <div style={typePickerStyle} role="group" aria-label="Document type">
                    {DOC_TYPE_OPTIONS.map((option) => (
                      <button
                        key={option.docType}
                        type="button"
                        style={
                          createDocType === option.docType
                            ? typeOptionActiveStyle
                            : typeOptionStyle
                        }
                        aria-pressed={createDocType === option.docType}
                        onClick={() => setCreateDocType(option.docType)}
                      >
                        <span style={typeIconStyle} aria-hidden={true}>
                          {option.iconText}
                        </span>
                        <span>{option.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="vp-create-form__hint">
                    {DOC_TYPE_OPTIONS.find((o) => o.docType === createDocType)?.blurb}
                  </p>
                  <label className="vp-create-form__label" htmlFor="vp-new-title">
                    Title
                  </label>
                  <input
                    id="vp-new-title"
                    ref={titleInputRef}
                    className="vp-input"
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") closeCreateForm();
                    }}
                    placeholder={`Leave blank for “${defaultTitleFor(createDocType, new Date())}”`}
                    maxLength={500}
                    autoComplete="off"
                    enterKeyHint="done"
                  />
                  <label style={privateToggleStyle}>
                    <input
                      type="checkbox"
                      checked={makePrivate}
                      onChange={(event) => setMakePrivate(event.target.checked)}
                    />
                    <span>
                      Make private — encrypted with a passphrase, stored as
                      “{PRIVATE_TITLE}”
                    </span>
                  </label>
                  {makePrivate && (
                    <>
                      <input
                        className="vp-input"
                        type="password"
                        value={passphrase}
                        onChange={(event) => setPassphrase(event.target.value)}
                        placeholder="Passphrase"
                        autoComplete="new-password"
                        aria-label="Passphrase for the new private entry"
                      />
                      <input
                        className="vp-input"
                        type="password"
                        value={passphraseConfirm}
                        onChange={(event) =>
                          setPassphraseConfirm(event.target.value)
                        }
                        placeholder="Repeat passphrase"
                        autoComplete="new-password"
                        aria-label="Repeat the passphrase"
                      />
                      <p className="vp-create-form__hint">
                        {passphraseAssessment
                          ? `${passphraseAssessment.label}. ${passphraseAssessment.hint} `
                          : ""}
                        There is no recovery: if you forget this passphrase,
                        the entry can't be opened again. It locks when the
                        app is backgrounded.
                      </p>
                    </>
                  )}
                  {!makePrivate && (
                    <p className="vp-create-form__hint">
                      You can rename it any time while writing. Everything
                      autosaves on this device.
                    </p>
                  )}
                  <div className="vp-create-form__actions">
                    <button
                      type="button"
                      className="vp-btn"
                      onClick={closeCreateForm}
                      disabled={creating}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="vp-btn vp-btn--primary"
                      disabled={creating}
                    >
                      {creating
                        ? makePrivate
                          ? "Encrypting…"
                          : "Creating…"
                        : makePrivate
                          ? "Create private & write"
                          : "Create & write"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="vp-library__actions">
                  <button
                    type="button"
                    className="vp-btn vp-btn--primary vp-create-btn"
                    onClick={() => openCreateForm("song", false)}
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

              {documents.length === 0 ? (
                <section className="vp-empty" aria-label="No documents yet">
                  <span className="vp-empty__mark">
                    <LogoMark size={52} />
                  </span>
                  <h2 className="vp-empty__title">No verses yet</h2>
                  <p className="vp-empty__body">
                    Tap “New document” to start a song, novel, poem,
                    screenplay, journal entry, or general piece. VersoPad
                    saves automatically as you write, on this device only.
                    Ideas you aren't ready to place can wait in the Inbox.
                  </p>
                  {!createFormOpen && (
                    <button
                      type="button"
                      className="vp-btn vp-btn--primary"
                      onClick={() => openCreateForm("song", false)}
                    >
                      <PlusIcon />
                      Write your first piece
                    </button>
                  )}
                </section>
              ) : (
                <>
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
                  <section aria-label="Organize documents" style={binderSectionStyle}>
                    <h2 style={binderHeadingStyle}>Organize</h2>
                    <p style={binderHintStyle}>
                      Folders, tags, search, grouping and sorting. Private
                      entries appear as “{PRIVATE_TITLE}” — their folder and
                      tags stay inside the encryption.
                      {binderBusy ? " Saving…" : ""}
                    </p>
                    <BinderPanel
                      documents={binderDocumentsFromSummaries(documents)}
                      onOpen={onOpen}
                      onMoveToFolder={(id, folder) =>
                        void applyBinderIntent({ kind: "move", id, folder })
                      }
                      onRenameFolder={(from, to) =>
                        void applyBinderIntent({ kind: "renameFolder", from, to })
                      }
                      onRenameTag={(from, to) =>
                        void applyBinderIntent({ kind: "renameTag", from, to })
                      }
                      onSetTags={(id, tags) =>
                        void applyBinderIntent({ kind: "setTags", id, tags })
                      }
                    />
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </div>
      <CommandPalette
        open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
        onRun={runCommand}
        placeholder="Open a document, create, or jump…"
      />
    </main>
  );
}

/* Inline styles over the graphite/amber design tokens (panels use the
 * same approach; no shared stylesheet edits in this lane). */

const viewTabsStyle: CSSProperties = {
  display: "flex",
  gap: 6,
  flexWrap: "wrap",
};

const viewTabStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  minHeight: 40,
  padding: "8px 14px",
  borderRadius: "var(--vp-radius-full, 999px)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface, #17181d)",
  color: "var(--vp-color-muted, #9ba1b1)",
  font: "inherit",
  fontSize: "0.9rem",
  cursor: "pointer",
};

const viewTabActiveStyle: CSSProperties = {
  ...viewTabStyle,
  background: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
  borderColor: "var(--vp-color-accent, #e8b34b)",
  color: "var(--vp-color-accent, #e8b34b)",
  fontWeight: 600,
};

const typePickerStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))",
  gap: 6,
};

const typeOptionStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minHeight: 44,
  padding: "8px 10px",
  borderRadius: "var(--vp-radius-md, 10px)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface-raised, #1f2129)",
  color: "var(--vp-color-text, #eceef4)",
  font: "inherit",
  fontSize: "0.9rem",
  cursor: "pointer",
  textAlign: "left",
};

const typeOptionActiveStyle: CSSProperties = {
  ...typeOptionStyle,
  background: "var(--vp-color-accent-soft, rgba(232,179,75,0.14))",
  borderColor: "var(--vp-color-accent, #e8b34b)",
  fontWeight: 600,
};

const typeIconStyle: CSSProperties = {
  color: "var(--vp-color-accent, #e8b34b)",
  fontWeight: 700,
  minWidth: 22,
  textAlign: "center",
};

const privateToggleStyle: CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  gap: 8,
  fontSize: "0.9rem",
  color: "var(--vp-color-text, #eceef4)",
  cursor: "pointer",
};

const errorTextStyle: CSSProperties = {
  color: "var(--vp-color-danger, #f0716b)",
  fontSize: "0.9rem",
  margin: 0,
};

const binderSectionStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
};

const binderHeadingStyle: CSSProperties = {
  margin: 0,
  fontSize: "1.05rem",
  color: "var(--vp-color-text, #eceef4)",
};

const binderHintStyle: CSSProperties = {
  margin: 0,
  fontSize: "0.85rem",
  color: "var(--vp-color-muted, #9ba1b1)",
};
