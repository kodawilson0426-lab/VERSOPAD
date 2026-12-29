import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./library.css";
import type { CSSProperties } from "react";
import type { DocumentType, VersoDocument } from "../contract";
import {
  createDocument,
  deleteDocument,
  listDocuments,
  loadDocument,
  saveDocument,
  shareFile,
  type DocumentSummaryV3,
} from "../native/bridge";
import { DocumentCard } from "../components/DocumentCard";
const BinderPanel = lazy(() => import("../components/BinderPanel").then((m) => ({ default: m.BinderPanel })));
const JournalHome = lazy(() => import("../components/JournalHome").then((m) => ({ default: m.JournalHome })));
const CommandPalette = lazy(() =>
  import("../components/CommandPalette").then((m) => ({ default: m.CommandPalette })),
);
// Global search (wave 8): panel + index stay out of the entry chunk
// until "Search all pieces" is tapped.
const GlobalSearchPanel = lazy(() =>
  import("../components/GlobalSearchPanel").then((m) => ({
    default: m.GlobalSearchPanel,
  })),
);
const SettingsPanel = lazy(() =>
  import("../components/SettingsPanel").then((m) => ({ default: m.SettingsPanel })),
);
const HelpPanel = lazy(() =>
  import("../components/HelpPanel").then((m) => ({ default: m.HelpPanel })),
);
const InboxPanel = lazy(() => import("../components/InboxPanel").then((m) => ({ default: m.InboxPanel })));
const SyncPanel = lazy(() =>
  import("../components/SyncPanel").then((m) => ({ default: m.SyncPanel })),
);
// Reader code (and reader.css) stays out of the entry chunk until a
// document is actually read (lane G9 wiring suggestion).
const ReaderMode = lazy(() =>
  import("../components/ReaderMode").then((m) => ({ default: m.ReaderMode })),
);
import type { PaletteCommand } from "../components/CommandPalette";
import { getSharedSettingsStore, useVersoSettings } from "../settings";
import { useViewport } from "../responsive";
import type { ReaderDocumentInput } from "../reader/model";
import { errorMessage, isNotFound, pluralize } from "../components/format";
import { pickTextFileM1 } from "../components/m1Bridge";
import { AlertIcon, ArrowDownIcon, ArrowUpIcon, CloseIcon, ImportIcon, LogoMark, PlusIcon, PresentIcon, RefreshIcon, SearchIcon, ToolsIcon } from "../icons";
import { useDialogFocusTrap } from "../creative/panelUi";
// Type-only: the compile generators load via dynamic import when the
// sheet opens, never in the library initial graph (K4).
import type {
  CompileFormat,
  CompileSurface,
} from "../components/importExport";
import { createImportedDocuments, parseImport, serializeJsonBackup } from "../export";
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
  LIBRARY_SORT_OPTIONS,
  LIBRARY_VIEW_PREFS_STORAGE_KEY,
  bulkExportEntries,
  bulkTagSavePayload,
  bytesToBase64,
  compileDocumentsFromLoaded,
  compileSkipNotice,
  defaultCompileTitle,
  planCompileSelection,
  parseLibraryViewPrefs,
  planBulkDelete,
  planBulkTag,
  planDuplicate,
  prunePinned,
  pruneSelection,
  selectAllVisible,
  serializeLibraryViewPrefs,
  sortLibraryDocuments,
  textToBase64,
  togglePinned,
  toggleSelection,
  type LibrarySort,
  LIBRARY_INBOX_PRIVATE_WARNING,
  binderDocumentsFromSummaries,
  buildLibrarySearchIndex,
  bodyJsonFromSeedSections,
  buildLibraryCommands,
  defaultMetadataFor,
  defaultSectionsFor,
  defaultTitleFor,
  detectLibraryImportKind,
  helpModeOnMount,
  isPrivateSummary,
  journalEntriesFromDocuments,
  journalTitleForDateKey,
  libraryBackAction,
  libraryCardStyle,
  metadataEditSavePayload,
  parseJsonBackupImport,
  planBinderEdits,
  readerInputForLibraryDocument,
  searchLibrary,
  seedBodyFor,
  shouldPersistOnboardingDismissal,
  validatePrivateCreate,
  type BackupImportEntry,
  type CompileSelectionPlan,
  type BinderIntent,
  type LibraryHelpMode,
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
 *
 * Shell wiring (lane IA): Settings + Help live in the header action
 * slot, first-run Help shows once until dismissed (dismissal persists
 * in the settings store; the sheet never blocks writing), each card
 * carries a Read action opening the lazy ReaderMode (private
 * documents open its locked state — unlocked plaintext is not
 * available in library context and ciphertext is never read), and
 * Android back closes reader/settings/help/palette before App exits.
 */

interface LibraryScreenProps {
  onOpen: (documentId: string) => void;
  privateSession: PrivateDocumentSession;
  /**
   * App registers the library's hardware-back handler here. The
   * handler returns true when it closed an overlay and consumed the
   * press; false lets App exit. Optional for additive compatibility.
   */
  registerBackHandler?: (handler: (() => boolean) | null) => void;
}

/*
 * Readability pass (W3): visible plain-language names and one-line
 * explanations come from the label registry in src/design/readability
 * so the library, dock, settings, and help never invent different
 * wording for the same surface. Fallbacks keep the screen honest if
 * a registry entry is ever removed (tests/readability.test.ts also
 * fails in that case).
 */
// Wave 13: the eight labels this screen shows are inlined (exact
// registry wording) so the full label registry stays out of the
// entry chunk; tests/readability.test.ts pins these strings against
// src/design/readability so the two cannot drift.
const LIBRARY_LABELS: Record<string, { name: string; explanation: string }> = {
  help: { name: "Help", explanation: "Short guides for real tasks, searchable offline." },
  settings: { name: "Settings", explanation: "Theme, text size, motion, and how tools behave." },
  commands: { name: "All commands", explanation: "Search every action in the app by name and run it." },
  library: { name: "Library", explanation: "All your pieces in one place; tap one to keep writing." },
  journal: { name: "Journal", explanation: "Write a dated entry with a prompt if you want one." },
  inbox: { name: "Ideas", explanation: "Catch stray lines and ideas fast, then sort them into pieces later." },
  sync: { name: "Backup and sync", explanation: "Keep an encrypted backup, on this phone or your own cloud." },
  import: { name: "Import", explanation: "Bring in a file from another app and turn it into a piece." },
};
function registryName(id: string, fallback: string): string {
  return LIBRARY_LABELS[id]?.name ?? fallback;
}
function registryExplanation(id: string, fallback: string): string {
  return LIBRARY_LABELS[id]?.explanation ?? fallback;
}

/** Help glyph in the hand-drawn icon system (24px grid, 1.8 stroke). */
function HelpGlyph() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={true}
      focusable={false}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.7" />
      <path d="M12 17h.01" strokeWidth="2.6" />
    </svg>
  );
}

type LoadState = "loading" | "ready" | "error";

interface PendingPrivateImport {
  entry: BackupImportEntry;
}

/** Open compile sheet (I5): planned selection + loaded plain docs. */
interface CompileSheetState {
  plan: CompileSelectionPlan;
  docs: VersoDocument[];
  surface: CompileSurface;
  /** Eligible rows dropped at load because they had become private. */
  droppedPrivateCount: number;
  loadFailures: number;
}

type CompileApi = typeof import("../components/importExport");

/**
 * Move one document in compile order (L3). Pure: returns a new array
 * for a real move, the original array for a no-op (already at the
 * edge, or a stale index), and never mutates the input. The sheet's
 * preview and build both read compileSheet.docs, so this order is
 * exactly what compiles.
 */
export function moveCompileDocument<T>(
  docs: readonly T[],
  index: number,
  direction: -1 | 1,
): T[] {
  const target = index + direction;
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= docs.length ||
    target < 0 ||
    target >= docs.length
  ) {
    return docs as T[];
  }
  const next = docs.slice();
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** Screen-reader + visible confirmation after a compile-order move. */
export function compileOrderAnnouncement(
  title: string,
  index: number,
  total: number,
): string {
  return `“${title.trim() || "Untitled"}” is now ${index + 1} of ${total} in compile order.`;
}

function newSectionId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `section-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function LibraryScreen({
  onOpen,
  privateSession,
  registerBackHandler,
}: LibraryScreenProps) {
  const settingsStore = getSharedSettingsStore();
  const settings = useVersoSettings(settingsStore);
  // H4: first real consumer of the responsive contract. Grid columns,
  // library measure, and the sheet width cap come from
  // src/responsive.ts (inline styles below override the scoped
  // LIBRARY_RESPONSIVE_CSS grid/measure with the same reconciled
  // numbers: 1/2/3 columns, 860/1120 measure). Sheet presentation
  // itself is rendered by global.css media queries mirroring the
  // contract; the data attributes expose the decision for tests.
  const viewport = useViewport();
  const libraryLayout = viewport.layout.surfaces.library;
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

  const [searchQuery, setSearchQuery] = useState("");
  // Plain-document bodies loaded on demand for full-text search,
  // keyed by id and validated against updatedAt. Private documents
  // are never loaded into this cache (see the search effect below).
  const [searchBodies, setSearchBodies] = useState<
    Map<string, { updatedAt: number; bodyText: string }>
  >(() => new Map());
  const [searchBodiesLoading, setSearchBodiesLoading] = useState(false);
  const [searchBodyFailures, setSearchBodyFailures] = useState(0);
  const createFormRef = useRef<HTMLFormElement>(null);
  // Search body-load bookkeeping: one load in flight at a time, and
  // a document that failed to load is not retried until it changes
  // (otherwise the effect would loop on the failure forever).
  const searchLoadInFlightRef = useRef(false);
  const searchAttemptedRef = useRef<Set<string>>(new Set());

  // J4: persisted sort + pinned ids (ids only, never titles/content).
  const [viewPrefs, setViewPrefs] = useState(() => {
    try {
      return parseLibraryViewPrefs(
        window.localStorage.getItem(LIBRARY_VIEW_PREFS_STORAGE_KEY),
      );
    } catch {
      return parseLibraryViewPrefs(null);
    }
  });
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [bulkTag, setBulkTag] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  // I5 compile sheet: null closed; inputs reset on every open.
  const [compileSheet, setCompileSheet] = useState<CompileSheetState | null>(
    null,
  );
  const [compileOpening, setCompileOpening] = useState(false);
  const [compileBusy, setCompileBusy] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [compileTitle, setCompileTitle] = useState("");
  const [compileAuthor, setCompileAuthor] = useState("");
  const [compileSubtitle, setCompileSubtitle] = useState("");
  const [compileFormat, setCompileFormat] = useState<CompileFormat>("docx");
  const compileApiRef = useRef<CompileApi | null>(null);
  const compileSheetRef = useRef<HTMLElement>(null);
  const compileCloseRef = useRef<HTMLButtonElement>(null);
  // L3 compile-order reorder: last-move announcement (aria-live) and
  // move-button refs so keyboard focus follows the moved document.
  const [compileOrderNotice, setCompileOrderNotice] = useState<string | null>(
    null,
  );
  const compileMoveButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  // Shell overlays (lane IA). First-run help is decided once at mount
  // from the persisted dismissal; reopening Help later is "help" mode
  // and resets nothing.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpMode, setHelpMode] = useState<LibraryHelpMode | null>(() =>
    helpModeOnMount(settings.onboardingDismissed),
  );
  const [reader, setReader] = useState<{
    id: string;
    input: ReaderDocumentInput;
  } | null>(null);
  const [readerLoadingId, setReaderLoadingId] = useState<string | null>(null);
  // Element that invoked the current overlay, for focus restore.
  const overlayInvokerRef = useRef<HTMLElement | null>(null);
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const paletteButtonRef = useRef<HTMLButtonElement>(null);
  const newDocumentButtonRef = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LIBRARY_VIEW_PREFS_STORAGE_KEY,
        serializeLibraryViewPrefs(viewPrefs),
      );
    } catch {
      // Storage unavailable: sort/pins simply won't persist.
    }
  }, [viewPrefs]);

  // Pins/selection only hold ids that still exist (after a real load,
  // so the initial empty list never wipes persisted pins).
  useEffect(() => {
    if (loadState !== "ready") return;
    setViewPrefs((prev) => {
      const pinnedIds = prunePinned(prev.pinnedIds, documents);
      return pinnedIds.length === prev.pinnedIds.length
        ? prev
        : { ...prev, pinnedIds };
    });
    setSelectedIds((prev) => {
      const next = pruneSelection(prev, documents);
      return next.size === prev.size ? prev : next;
    });
  }, [loadState, documents]);

  useEffect(
    () => privateSession.subscribe(() => setSessionTick((tick) => tick + 1)),
    [privateSession],
  );

  useEffect(() => {
    if (createFormOpen) titleInputRef.current?.focus();
  }, [createFormOpen]);

  // Ctrl/Cmd-K opens the command palette where a keyboard exists.
  // Not over the reader or a sheet: those own the surface (and Escape).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        if (
          reader !== null ||
          settingsOpen ||
          helpMode !== null ||
          globalSearchOpen
        )
          return;
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reader, settingsOpen, helpMode, globalSearchOpen]);

  /* ---------------- Shell overlays: settings / help / reader ------- */

  const restoreOverlayFocus = useCallback(() => {
    const invoker = overlayInvokerRef.current;
    overlayInvokerRef.current = null;
    // After the overlay unmounts; fall back to New document (writing
    // is the point of dismissing first-run help), then Help.
    requestAnimationFrame(() => {
      if (invoker && document.contains(invoker)) {
        invoker.focus();
      } else if (newDocumentButtonRef.current) {
        newDocumentButtonRef.current.focus();
      } else {
        helpButtonRef.current?.focus();
      }
    });
  }, []);

  const openSettings = useCallback((invoker?: HTMLElement | null) => {
    if (invoker) overlayInvokerRef.current = invoker;
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    restoreOverlayFocus();
  }, [restoreOverlayFocus]);

  const openHelp = useCallback((invoker?: HTMLElement | null) => {
    if (invoker) overlayInvokerRef.current = invoker;
    setHelpMode("help");
  }, []);

  const dismissOnboardingIfNeeded = useCallback(() => {
    if (shouldPersistOnboardingDismissal(helpMode)) {
      settingsStore.update({ onboardingDismissed: true });
    }
  }, [helpMode, settingsStore]);

  const closeHelp = useCallback(() => {
    dismissOnboardingIfNeeded();
    setHelpMode(null);
    restoreOverlayFocus();
  }, [dismissOnboardingIfNeeded, restoreOverlayFocus]);

  const closeReader = useCallback(() => {
    setReader(null);
    restoreOverlayFocus();
  }, [restoreOverlayFocus]);

  // I5 compile sheet: same modal contract as Settings/Help — shared
  // focus trap + restore, Escape closes exactly this sheet. Closing
  // mid-build is refused so a share never lands after dismissal.
  const closeCompile = useCallback(() => {
    if (compileBusy) return;
    setCompileSheet(null);
    setCompileError(null);
    setCompileOrderNotice(null);
  }, [compileBusy]);
  useDialogFocusTrap({
    active: compileSheet !== null,
    containerRef: compileSheetRef,
    onEscape: closeCompile,
    initialFocusRef: compileCloseRef,
  });

  /**
   * Open Reader Mode for one document. Private documents open the
   * locked reader immediately — the stored ciphertext is not even
   * loaded, and no unlocked plaintext is available in library
   * context. Plain documents load fresh, then open; a document that
   * became private since listing still opens locked.
   */
  const openReader = useCallback(
    async (doc: DocumentSummaryV3, invoker?: HTMLElement | null) => {
      if (readerLoadingId !== null) return;
      if (invoker) overlayInvokerRef.current = invoker;
      if (isPrivateSummary(doc)) {
        const input = readerInputForLibraryDocument(doc, null);
        if (input) setReader({ id: doc.id, input });
        return;
      }
      setReaderLoadingId(doc.id);
      setActionError(null);
      try {
        const loaded = await loadDocument(doc.id);
        const input = readerInputForLibraryDocument(doc, loaded);
        if (!input) {
          setActionError(
            "That document couldn't be opened in the reader. It may have changed — try again.",
          );
          restoreOverlayFocus();
          return;
        }
        setReader({ id: doc.id, input });
      } catch (error) {
        setActionError(
          `Couldn't open the reader: ${errorMessage(error)}`,
        );
        restoreOverlayFocus();
      } finally {
        setReaderLoadingId(null);
      }
    },
    [readerLoadingId, restoreOverlayFocus],
  );

  // Android hardware back: close the topmost library overlay before
  // App exits. The latest decision lives in a ref so registration is
  // stable across renders.
  const libraryBackRef = useRef<() => boolean>(() => false);
  libraryBackRef.current = () => {
    // Global search renders above the other library overlays, so it
    // is the topmost layer for hardware back too.
    if (globalSearchOpen) {
      setGlobalSearchOpen(false);
      return true;
    }
    const action = libraryBackAction({
      readerOpen: reader !== null,
      settingsOpen,
      helpOpen: helpMode !== null,
      paletteOpen,
      selectModeOpen: selectMode,
      compileOpen: compileSheet !== null,
    });
    switch (action) {
      case "close-reader":
        closeReader();
        return true;
      case "close-settings":
        closeSettings();
        return true;
      case "close-help":
        closeHelp();
        return true;
      case "close-palette":
        setPaletteOpen(false);
        return true;
      case "close-compile":
        if (!compileBusy) setCompileSheet(null);
        return true;
      case "close-select":
        setSelectMode(false);
        setSelectedIds(new Set());
        setConfirmBulkDelete(false);
        return true;
      default:
        return false;
    }
  };
  useEffect(() => {
    if (!registerBackHandler) return;
    registerBackHandler(() => libraryBackRef.current());
    return () => registerBackHandler(null);
  }, [registerBackHandler]);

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
        setSearchBodies((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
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

  /* ---------------- Full-text search ---------------- */

  const searching = searchQuery.trim() !== "";

  // Bodies load lazily on first search — inline or global (summaries
  // carry no bodyText) — in small parallel batches. Private
  // documents are excluded here AND in both search indexes: their
  // bodies are never read for search, locked or unlocked.
  useEffect(() => {
    if (
      (!searching && !globalSearchOpen) ||
      loadState !== "ready" ||
      searchLoadInFlightRef.current
    ) {
      return;
    }
    const missing = documents.filter(
      (doc) =>
        !isPrivateSummary(doc) &&
        searchBodies.get(doc.id)?.updatedAt !== doc.updatedAt &&
        !searchAttemptedRef.current.has(`${doc.id}@${doc.updatedAt}`),
    );
    if (missing.length === 0) return;
    searchLoadInFlightRef.current = true;
    setSearchBodiesLoading(true);
    void (async () => {
      const loaded = new Map<string, { updatedAt: number; bodyText: string }>();
      let failures = 0;
      const BATCH = 8;
      for (let i = 0; i < missing.length; i += BATCH) {
        const batch = missing.slice(i, i + BATCH);
        for (const doc of batch) {
          searchAttemptedRef.current.add(`${doc.id}@${doc.updatedAt}`);
        }
        const settled = await Promise.allSettled(
          batch.map(async (doc) => {
            const full = await loadDocument(doc.id);
            return { doc, bodyText: full.bodyText };
          }),
        );
        for (const outcome of settled) {
          if (outcome.status === "fulfilled") {
            loaded.set(outcome.value.doc.id, {
              updatedAt: outcome.value.doc.updatedAt,
              bodyText: outcome.value.bodyText,
            });
          } else {
            failures += 1;
          }
        }
        if (loaded.size > 0) {
          const snapshot = new Map(loaded);
          setSearchBodies((prev) => new Map([...prev, ...snapshot]));
        }
      }
      setSearchBodyFailures(failures);
    })().finally(() => {
      searchLoadInFlightRef.current = false;
      setSearchBodiesLoading(false);
    });
  }, [searching, globalSearchOpen, loadState, documents, searchBodies]);

  const searchIndex = useMemo(
    () =>
      buildLibrarySearchIndex(
        documents.map((doc) => ({
          id: doc.id,
          title: doc.title,
          docType: doc.docType,
          updatedAt: doc.updatedAt,
          metadata: doc.metadata,
          bodyText: isPrivateSummary(doc)
            ? null
            : searchBodies.get(doc.id)?.updatedAt === doc.updatedAt
              ? searchBodies.get(doc.id)!.bodyText
              : null,
        })),
      ),
    [documents, searchBodies],
  );

  // Global search corpus, from existing state only: the loaded
  // summaries plus the plain bodies already cached for inline
  // search (the effect above fills the cache while the panel is
  // open, and the panel rebuilds its index as this array changes).
  // Private pieces carry no body and stay locked, so the panel's
  // index excludes them entirely — no title, tag, or text match.
  const globalSearchDocuments = useMemo(
    () =>
      documents.map((doc) => ({
        id: doc.id,
        title: doc.title,
        docType: doc.docType,
        updatedAt: doc.updatedAt,
        metadata: doc.metadata,
        isPrivate: isPrivateSummary(doc),
        bodyText: isPrivateSummary(doc)
          ? null
          : searchBodies.get(doc.id)?.updatedAt === doc.updatedAt
            ? searchBodies.get(doc.id)!.bodyText
            : null,
      })),
    [documents, searchBodies],
  );

  // One extra result detects "more than the display limit".
  const searchResults = useMemo(
    () => (searching ? searchLibrary(searchIndex, searchQuery, 51) : []),
    [searching, searchIndex, searchQuery],
  );
  const searchResultDocs = useMemo(() => {
    const byId = new Map(documents.map((doc) => [doc.id, doc]));
    return searchResults.slice(0, 50).flatMap((result) => {
      const doc = byId.get(result.id);
      return doc ? [{ doc, result }] : [];
    });
  }, [documents, searchResults]);
  const hasPrivateDocuments = documents.some((doc) => isPrivateSummary(doc));

  // The create form replaces the floating action bar in-flow; when it
  // opens from the bar (possibly far down the list) bring it into view.
  useEffect(() => {
    if (createFormOpen) {
      createFormRef.current?.scrollIntoView({ block: "start" });
    }
  }, [createFormOpen]);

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

  // All-or-nothing creation for imported plain entries: a storage
  // failure mid-batch rolls back every row this import created, so
  // imports never partially land and never overwrite existing work.
  const importPlainEntries = useCallback(
    async (
      entries: {
        title: string;
        bodyJson: string;
        bodyText: string;
        docType: DocumentType;
        metadata: WiringMetadata;
      }[],
    ) => {
      await createImportedDocuments(entries, {
        create: async (entry) =>
          (
            await createDocument({
              title: entry.title,
              docType: entry.docType,
              metadata: entry.metadata,
            })
          ).id,
        save: async (id, entry) => {
          await saveDocument({
            id,
            title: entry.title,
            bodyJson: entry.bodyJson,
            bodyText: entry.bodyText,
          });
        },
        remove: (id) => deleteDocument(id),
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
        const { fountainImportDocument } = await import("./fountainImport");
        const doc = fountainImportDocument(picked.name, picked.text, newSectionId);
        await importPlainEntries([{ ...doc, docType: "screenplay" }]);
        setNotice(`Imported “${doc.title}” as a new screenplay.`);
        await load();
        return;
      }
      if (kind === "json") {
        const entries = parseJsonBackupImport(picked.text);
        const plain = entries.filter((entry) => !entry.isPrivate);
        const priv = entries.filter((entry) => entry.isPrivate);
        await importPlainEntries(plain);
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
      await importPlainEntries(
        parsed.documents.map((incoming) => ({
          title: incoming.title.trim() || "Untitled import",
          bodyJson: incoming.bodyJson,
          bodyText: incoming.bodyText,
          docType: "song" as DocumentType,
          metadata: {},
        })),
      );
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
  }, [importing, importPlainEntries, load]);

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

  /* ---------------- J4: sort/pin, bulk select, duplicate ---------- */

  const sortedDocuments = useMemo(
    () => sortLibraryDocuments(documents, viewPrefs.sort, viewPrefs.pinnedIds),
    [documents, viewPrefs],
  );
  const pinnedSet = useMemo(
    () => new Set(viewPrefs.pinnedIds),
    [viewPrefs.pinnedIds],
  );
  const visibleIds = searching
    ? searchResultDocs.map(({ doc }) => doc.id)
    : sortedDocuments.map((doc) => doc.id);
  const bulkDeletePlan = useMemo(
    () => planBulkDelete(documents, selectedIds),
    [documents, selectedIds],
  );

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
    setConfirmBulkDelete(false);
    setBulkTag("");
  }, []);

  const duplicateDocument = useCallback(
    async (doc: DocumentSummaryV3) => {
      if (duplicatingId !== null) return;
      if (isPrivateSummary(doc)) {
        setNotice(
          "Private entries can't be duplicated — their encryption is bound to the entry itself, so a copy couldn't be opened. Export a backup from Backup & Sync to keep another copy.",
        );
        return;
      }
      setDuplicatingId(doc.id);
      setActionError(null);
      let createdId: string | null = null;
      try {
        const loaded = await loadDocument(doc.id);
        const plan = planDuplicate(
          loaded,
          documents.map((entry) => entry.title),
        );
        if (!plan) {
          setNotice(
            "That entry is private, so it can't be duplicated — its encryption is bound to the entry itself.",
          );
          return;
        }
        const created = await createDocument({
          title: plan.title,
          docType: plan.docType,
          metadata: plan.metadata,
        });
        createdId = created.id;
        await saveDocument({
          id: created.id,
          title: plan.title,
          bodyJson: plan.bodyJson,
          bodyText: plan.bodyText,
        });
        setNotice(`Duplicated as “${plan.title}”.`);
        await load();
      } catch (error) {
        // Never leave an empty placeholder copy behind.
        if (createdId) await deleteDocument(createdId).catch(() => false);
        setActionError(`Couldn't duplicate: ${errorMessage(error)}`);
      } finally {
        setDuplicatingId(null);
      }
    },
    [duplicatingId, documents, load],
  );

  const bulkAddTag = useCallback(async () => {
    if (bulkBusy || selectedIds.size === 0) return;
    const plan = planBulkTag(documents, selectedIds, bulkTag);
    if (!plan.tag) {
      setActionError("Type a tag first, then tap Add tag.");
      return;
    }
    setBulkBusy(true);
    setActionError(null);
    let tagged = 0;
    let failures = 0;
    for (const id of plan.tagIds) {
      try {
        const loaded = await loadDocument(id);
        const payload = bulkTagSavePayload(loaded, plan.tag);
        if (payload) {
          await saveDocument(payload);
          tagged += 1;
        }
      } catch {
        failures += 1;
      }
    }
    setBulkBusy(false);
    const parts = [`Tagged ${tagged} ${pluralize(tagged, "document")} #${plan.tag}.`];
    if (plan.alreadyTaggedIds.length > 0) {
      parts.push(`${plan.alreadyTaggedIds.length} already had it.`);
    }
    if (plan.skippedPrivateIds.length > 0) {
      parts.push(
        `${plan.skippedPrivateIds.length} private ${pluralize(plan.skippedPrivateIds.length, "entry", "entries")} skipped — private tags stay inside the encryption.`,
      );
    }
    if (plan.fullIds.length > 0) {
      parts.push(`${plan.fullIds.length} at the tag limit, left unchanged.`);
    }
    if (failures > 0) parts.push(`${failures} couldn't be saved.`);
    setNotice(parts.join(" "));
    if (tagged > 0) setBulkTag("");
    await load();
  }, [bulkBusy, selectedIds, documents, bulkTag, load]);

  const bulkExport = useCallback(async () => {
    if (bulkBusy || selectedIds.size === 0) return;
    setBulkBusy(true);
    setActionError(null);
    try {
      const loaded = [];
      let failures = 0;
      for (const doc of documents) {
        if (!selectedIds.has(doc.id)) continue;
        try {
          loaded.push(await loadDocument(doc.id));
        } catch {
          failures += 1;
        }
      }
      if (loaded.length === 0) {
        setActionError("None of the selected documents could be read for export.");
        return;
      }
      const entries = bulkExportEntries(loaded);
      const privateCount = entries.filter(
        (entry) => entry.metadata.private === true,
      ).length;
      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const { shared } = await shareFile({
        filename: `versopad-export-${stamp}.json`,
        mimeType: "application/json",
        base64: textToBase64(serializeJsonBackup(entries)),
      });
      if (!shared) {
        setActionError("The export file couldn't be shared on this device.");
        return;
      }
      const parts = [
        `Exported ${entries.length} ${pluralize(entries.length, "document")} as a VersoPad backup file.`,
      ];
      if (privateCount > 0) {
        parts.push(
          `${privateCount} private ${pluralize(privateCount, "entry", "entries")} included encrypted — importing ${privateCount === 1 ? "it" : "them"} will ask for the passphrase.`,
        );
      }
      if (failures > 0) parts.push(`${failures} couldn't be read and were left out.`);
      setNotice(parts.join(" "));
    } catch (error) {
      setActionError(`Export failed: ${errorMessage(error)}`);
    } finally {
      setBulkBusy(false);
    }
  }, [bulkBusy, selectedIds, documents]);

  /* ---------------- I5: compile export sheet (K2) ---------------- */

  /**
   * Open the compile sheet for a selection (bulk) or one document.
   * Private/screenplay skips are planned in libraryWiring; only
   * eligible bodies are loaded, loaded rows are re-checked for
   * privacy, and the compile generators arrive via dynamic import so
   * they stay out of the library's initial graph.
   */
  const openCompile = useCallback(
    async (ids: ReadonlySet<string>) => {
      if (compileOpening || compileBusy) return;
      const plan = planCompileSelection(sortedDocuments, ids);
      if (plan.refusal) {
        setActionError(plan.refusal);
        return;
      }
      setCompileOpening(true);
      setActionError(null);
      try {
        const loaded = [];
        let loadFailures = 0;
        for (const doc of plan.eligible) {
          try {
            loaded.push(await loadDocument(doc.id));
          } catch {
            loadFailures += 1;
          }
        }
        const { documents: compileDocs, droppedPrivateCount } =
          compileDocumentsFromLoaded(loaded);
        if (compileDocs.length === 0) {
          setActionError(
            droppedPrivateCount > 0
              ? "Those entries are private now, so nothing was compiled. Open an entry and export from the document screen after unlocking."
              : "None of the selected documents could be read for compiling.",
          );
          return;
        }
        const api =
          compileApiRef.current ??
          (await import("../components/importExport"));
        compileApiRef.current = api;
        const surface = api.compileSurfaceForDocType(plan.surfaceDocType);
        setCompileTitle(
          plan.single
            ? compileDocs[0].title.trim() || "Untitled"
            : defaultCompileTitle(plan),
        );
        setCompileAuthor("");
        setCompileSubtitle("");
        setCompileFormat(surface.formats[0]);
        setCompileError(null);
        setCompileOrderNotice(null);
        setCompileSheet({
          plan,
          docs: compileDocs,
          surface,
          droppedPrivateCount,
          loadFailures,
        });
      } catch (error) {
        setActionError(`Couldn't open compile: ${errorMessage(error)}`);
      } finally {
        setCompileOpening(false);
      }
    },
    [compileBusy, compileOpening, sortedDocuments],
  );

  /**
   * Reorder compile order from the sheet (L3). Preview and build read
   * compileSheet.docs, so the new order is what compiles. Focus
   * follows the moved document's button (the opposite direction when
   * the pressed one disables at the edge) so keyboard users never
   * lose their place to <body> inside the focus trap.
   */
  const moveCompileDoc = useCallback(
    (index: number, direction: -1 | 1) => {
      if (!compileSheet || compileBusy) return;
      const docs = moveCompileDocument(compileSheet.docs, index, direction);
      if (docs === compileSheet.docs) return;
      const moved = docs[index + direction];
      setCompileSheet({ ...compileSheet, docs });
      setCompileOrderNotice(
        compileOrderAnnouncement(
          moved.title,
          index + direction,
          docs.length,
        ),
      );
      const nextIndex = index + direction;
      const focusDirection =
        (direction === -1 && nextIndex === 0) ||
        (direction === 1 && nextIndex === docs.length - 1)
          ? (-direction as -1 | 1)
          : direction;
      window.requestAnimationFrame(() => {
        compileMoveButtonRefs.current
          .get(`${moved.id}:${focusDirection}`)
          ?.focus();
      });
    },
    [compileBusy, compileSheet],
  );

  const compileOptions = useMemo(
    () =>
      compileSheet
        ? {
            mode: compileSheet.surface.mode,
            title: compileTitle.trim() || undefined,
            author: compileAuthor.trim() || undefined,
            subtitle: compileSubtitle.trim() || undefined,
          }
        : null,
    [compileAuthor, compileSheet, compileSubtitle, compileTitle],
  );

  /**
   * Plan preview (order/contents/breaks). Entries depend only on the
   * documents + mode, so title/author/subtitle keystrokes never
   * re-parse every body; the heading below overlays the live inputs.
   */
  const compilePreview = useMemo(() => {
    const api = compileApiRef.current;
    if (!compileSheet || !api) return null;
    try {
      return {
        plan: api.planCompiledExport(compileSheet.docs, {
          mode: compileSheet.surface.mode,
        }),
        error: null,
      };
    } catch (error) {
      return { plan: null, error: errorMessage(error) };
    }
  }, [compileSheet]);

  const buildCompile = useCallback(async () => {
    const api = compileApiRef.current;
    if (!compileSheet || !compileOptions || !api || compileBusy) return;
    setCompileBusy(true);
    setCompileError(null);
    try {
      const file = api.buildCompiledExport(
        compileSheet.docs,
        compileFormat,
        compileOptions,
      );
      const { shared } = await shareFile({
        filename: file.filename,
        mimeType: file.mimeType,
        base64: bytesToBase64(file.bytes),
      });
      if (!shared) {
        setCompileError("The compiled file couldn't be shared on this device.");
        return;
      }
      const modeLabel =
        compileSheet.surface.mode === "songbook"
          ? "songbook"
          : compileSheet.surface.mode === "screenplay"
            ? "screenplay PDF"
            : "manuscript";
      const parts = [
        `Compiled ${compileSheet.docs.length} ${pluralize(compileSheet.docs.length, "document")} into a ${modeLabel} (${compileFormat.toUpperCase()}).`,
      ];
      const skip = compileSkipNotice({
        skippedPrivateIds: [
          ...compileSheet.plan.skippedPrivateIds,
          ...Array.from(
            { length: compileSheet.droppedPrivateCount },
            (_, i) => `dropped-${i}`,
          ),
        ],
        skippedScreenplayIds: compileSheet.plan.skippedScreenplayIds,
      });
      if (skip) parts.push(skip);
      if (compileSheet.loadFailures > 0) {
        parts.push(
          `${compileSheet.loadFailures} couldn't be read and were left out.`,
        );
      }
      setCompileSheet(null);
      setCompileOrderNotice(null);
      setNotice(parts.join(" "));
    } catch (error) {
      setCompileError(`Compile failed: ${errorMessage(error)}`);
    } finally {
      setCompileBusy(false);
    }
  }, [compileBusy, compileFormat, compileOptions, compileSheet]);

  const bulkDelete = useCallback(async () => {
    if (bulkBusy || bulkDeletePlan.ids.length === 0) return;
    setBulkBusy(true);
    setActionError(null);
    const failedIds: string[] = [];
    let deleted = 0;
    for (const id of bulkDeletePlan.ids) {
      try {
        const gone = await deleteDocument(id);
        if (gone) {
          deleted += 1;
          privateSession.lock(id);
        } else {
          failedIds.push(id);
        }
      } catch (error) {
        if (isNotFound(error)) {
          deleted += 1;
          privateSession.lock(id);
        } else {
          failedIds.push(id);
        }
      }
    }
    setBulkBusy(false);
    setConfirmBulkDelete(false);
    // Keep failures selected so they can be retried; clear the rest.
    setSelectedIds(new Set(failedIds));
    if (failedIds.length === 0) setSelectMode(false);
    setNotice(
      failedIds.length === 0
        ? `Deleted ${deleted} ${pluralize(deleted, "document")}.`
        : `Deleted ${deleted} ${pluralize(deleted, "document")}; ${failedIds.length} couldn't be deleted and ${failedIds.length === 1 ? "is" : "are"} still selected.`,
    );
    await load();
  }, [bulkBusy, bulkDeletePlan, privateSession, load]);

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
      } else if (id === "settings") {
        openSettings(paletteButtonRef.current);
      } else if (id === "help") {
        openHelp(paletteButtonRef.current);
      } else if (id.startsWith("duplicate:")) {
        const doc = documents.find(
          (entry) => entry.id === id.slice("duplicate:".length),
        );
        if (doc) void duplicateDocument(doc);
      } else if (id.startsWith("read:")) {
        const doc = documents.find(
          (entry) => entry.id === id.slice("read:".length),
        );
        if (doc) void openReader(doc, paletteButtonRef.current);
      } else if (id === "lock-all") {
        privateSession.lockAll();
        setSessionTick((tick) => tick + 1);
        setNotice("All private entries are locked.");
      }
    },
    [
      onOpen,
      openCreateForm,
      handleImport,
      privateSession,
      openSettings,
      openHelp,
      openReader,
      documents,
      duplicateDocument,
    ],
  );

  const journalCount = documents.filter((doc) => doc.docType === "journal").length;
  const inboxCount = ideas.filter((idea) => idea.status === "inbox").length;
  const passphraseAssessment =
    makePrivate && passphrase.length > 0 ? assessPassphrase(passphrase) : null;

  return (
    <main
      className="vp-screen"
      aria-label="Document library"
      data-vp-breakpoint={viewport.breakpoint}
      data-vp-sheet-presentation={viewport.layout.sheetPresentation}
      style={
        {
          "--vp-sheet-max-width": `${viewport.layout.sheetMaxWidthPx}px`,
        } as CSSProperties
      }
    >
      {/* Scoped responsive CSS: see LIBRARY_RESPONSIVE_CSS in
          libraryWiring (header/tabs/search/action bar, card identity,
          reduced motion). Grid columns + measure are contract-driven
          inline (H4); the scoped grid rules remain as the pre-JS /
          fallback geometry with identical numbers. */}
      <div className="vp-library__scroll">
        <div
          className="vp-library__inner vp-g6-inner"
          style={{
            maxWidth: libraryLayout.maxContentWidthPx ?? undefined,
          }}
        >
          <header className="vp-library__header vp-g6-header">
            <span className="vp-logo">
              <LogoMark size={40} />
            </span>
            <div className="vp-g6-header__titles">
              <h1 className="vp-library__wordmark">VersoPad</h1>
              <p className="vp-library__tagline">Your verses, on this device.</p>
            </div>
            {/* Header actions (lane IA): Help + Settings beside All
                commands. Readability pass: every action carries a
                visible text label next to its icon (no mystery
                icons alone) and a 48dp target; the row wraps under
                the wordmark on narrow phones instead of squeezing. */}
            <div className="vp-g6-header__actions">
              {loadState === "ready" && documents.length > 0 && (
                <span className="vp-g6-count">
                  {documents.length} {pluralize(documents.length, "document")}
                </span>
              )}
              <button
                type="button"
                ref={helpButtonRef}
                className="vp-g6-icon-action"
                onClick={(event) => openHelp(event.currentTarget)}
                aria-label={`Open ${registryName("help", "Help").toLowerCase()}`}
                title={registryExplanation("help", "Short guides for real tasks.")}
              >
                <HelpGlyph />
                <span>{registryName("help", "Help")}</span>
              </button>
              <button
                type="button"
                ref={settingsButtonRef}
                className="vp-g6-icon-action"
                onClick={(event) => openSettings(event.currentTarget)}
                aria-label={`Open ${registryName("settings", "Settings").toLowerCase()}`}
                title={registryExplanation(
                  "settings",
                  "Theme, text size, motion, and how tools behave.",
                )}
              >
                <ToolsIcon size={19} />
                <span>{registryName("settings", "Settings")}</span>
              </button>
              {/* Global search entry (wave 8): visible words, not an
                  icon alone; vp-g6-icon-action is a 48dp target with
                  readable text. In the header so it is reachable
                  from every library view. */}
              <button
                type="button"
                className="vp-g6-icon-action"
                onClick={() => setGlobalSearchOpen(true)}
                aria-label="Search all pieces"
                aria-haspopup="dialog"
                title="Find a line, title, or tag across every piece."
              >
                <SearchIcon size={19} />
                <span>Search all pieces</span>
              </button>
              <button
                type="button"
                ref={paletteButtonRef}
                className="vp-g6-icon-action"
                onClick={() => setPaletteOpen(true)}
                aria-label={`Open ${registryName("commands", "All commands").toLowerCase()}`}
                title={registryExplanation(
                  "commands",
                  "Search every action in the app by name and run it.",
                )}
              >
                <SearchIcon size={19} />
                <span>{registryName("commands", "All commands")}</span>
              </button>
            </div>
          </header>

          <nav className="vp-g6-tabs" aria-label="Library views">
            {(
              [
                { view: "library", label: registryName("library", "Library") },
                {
                  view: "journal",
                  label:
                    journalCount > 0
                      ? `${registryName("journal", "Journal")} (${journalCount})`
                      : registryName("journal", "Journal"),
                },
                {
                  view: "inbox",
                  label:
                    inboxCount > 0
                      ? `${registryName("inbox", "Ideas")} (${inboxCount})`
                      : registryName("inbox", "Ideas"),
                },
                { view: "sync", label: registryName("sync", "Backup and sync") },
              ] as { view: LibraryView; label: string }[]
            ).map((tab) => (
              <button
                key={tab.view}
                type="button"
                className="vp-g6-tab"
                aria-pressed={view === tab.view}
                title={registryExplanation(tab.view, tab.label)}
                onClick={() => setView(tab.view)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          {/* One plain line saying what the open view is for, from the
              same registry as the tab names. */}
          <p className="vp-g6-view-explanation">
            {registryExplanation(view, "")}
          </p>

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
              <h2 className="vp-g6-section-heading">
                Private entry import
                {pendingPrivateImports.length > 1
                  ? ` (1 of ${pendingPrivateImports.length})`
                  : ""}
              </h2>
              <p className="vp-create-form__hint">
                This backup contains an encrypted entry. Enter the passphrase
                it was encrypted with; it will be re-encrypted as a new
                document and stay locked. Nothing is imported without the
                passphrase.
              </p>
              <label
                className="vp-create-form__label"
                htmlFor="vp-private-import-passphrase"
              >
                Passphrase for this entry
              </label>
              <input
                id="vp-private-import-passphrase"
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
              <Suspense fallback={null}>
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
              </Suspense>
            </>
          )}

          {loadState === "ready" && view === "inbox" && (
            inboxError || !inboxStoreRef.current ? (
              <div className="vp-state" role="alert">
                <h2 className="vp-state__title">Ideas unavailable</h2>
                <p className="vp-state__body">
                  {inboxError ?? "Local storage for ideas couldn't be opened."}
                </p>
              </div>
            ) : (
              <Suspense fallback={null}>
              <InboxPanel
                ideas={ideas}
                privateDocumentWarning={LIBRARY_INBOX_PRIVATE_WARNING}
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
              </Suspense>
            )
          )}

          {loadState === "ready" && view === "sync" && (
            <Suspense
              fallback={
                <p className="vp-g6-view-explanation">
                  Loading {registryName("sync", "Backup and sync")}…
                </p>
              }
            >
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
              {documents.length > 0 && (
                <div className="vp-g6-search-group">
                  <label
                    className="vp-g6-field-label"
                    htmlFor="vp-library-search"
                  >
                    Search your pieces
                  </label>
                  <div className="vp-g6-search">
                  <span className="vp-g6-search__icon" aria-hidden={true}>
                    <SearchIcon size={18} />
                  </span>
                  <input
                    id="vp-library-search"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setSearchQuery("");
                    }}
                    placeholder="Type a title, or words from a piece…"
                    aria-label="Search documents by title and text"
                    autoComplete="off"
                    enterKeyHint="search"
                  />
                  {searchQuery !== "" && (
                    <button
                      type="button"
                      className="vp-g6-search__clear"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                    >
                      <span aria-hidden={true}>×</span> Clear
                    </button>
                  )}
                  </div>
                </div>
              )}
              {searching && (
                <p className="vp-g6-search-status" role="status">
                  {searchBodiesLoading
                    ? "Searching titles and text…"
                    : `${searchResults.length > 50 ? "50+" : searchResultDocs.length} ${pluralize(searchResultDocs.length, "result")} for “${searchQuery.trim()}”`}
                  {hasPrivateDocuments
                    ? " Private entries are searched by title only — their text is never read for search."
                    : ""}
                  {searchBodyFailures > 0
                    ? ` ${searchBodyFailures} ${pluralize(searchBodyFailures, "document")} couldn't be read in full and ${searchBodyFailures === 1 ? "was" : "were"} searched by title only.`
                    : ""}
                </p>
              )}
              {documents.length > 0 && (
                <div className="vp-j4-toolbar">
                  <label className="vp-j4-toolbar__label" htmlFor="vp-j4-sort">
                    Sort pieces by
                  </label>
                  <select
                    id="vp-j4-sort"
                    className="vp-j4-sort"
                    value={viewPrefs.sort}
                    disabled={searching}
                    title={
                      searching
                        ? "Search results are ordered by relevance"
                        : undefined
                    }
                    onChange={(event) =>
                      setViewPrefs((prev) => ({
                        ...prev,
                        sort: event.target.value as LibrarySort,
                      }))
                    }
                  >
                    {LIBRARY_SORT_OPTIONS.map((option) => (
                      <option key={option.sort} value={option.sort}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {searching && (
                    <span className="vp-j4-toolbar__label">
                      Search results are ordered by best match first.
                    </span>
                  )}
                  <span className="vp-j4-toolbar__spacer" />
                  <button
                    type="button"
                    className="vp-j4-btn"
                    aria-pressed={selectMode}
                    onClick={() =>
                      selectMode ? exitSelectMode() : setSelectMode(true)
                    }
                  >
                    {selectMode ? "Done selecting" : "Select pieces"}
                  </button>
                </div>
              )}
              {selectMode && documents.length > 0 && (
                <section className="vp-j4-bulkbar" aria-label="Bulk actions">
                  <h2 className="vp-j4-bulkbar__heading">
                    Actions for the pieces you picked
                  </h2>
                  <div className="vp-j4-bulkbar__row">
                    <span className="vp-j4-bulkbar__count" role="status">
                      {selectedIds.size} selected
                    </span>
                    <button
                      type="button"
                      className="vp-j4-btn"
                      disabled={bulkBusy}
                      onClick={() =>
                        setSelectedIds((prev) =>
                          selectAllVisible(prev, visibleIds),
                        )
                      }
                    >
                      Select all shown
                    </button>
                    <button
                      type="button"
                      className="vp-j4-btn"
                      disabled={bulkBusy || selectedIds.size === 0}
                      onClick={() => {
                        setSelectedIds(new Set());
                        setConfirmBulkDelete(false);
                      }}
                    >
                      Clear picks
                    </button>
                  </div>
                  <div className="vp-j4-bulkbar__row">
                    <label
                      className="vp-j4-toolbar__label"
                      htmlFor="vp-j4-bulk-tag"
                    >
                      Tag
                    </label>
                    <input
                      id="vp-j4-bulk-tag"
                      className="vp-j4-tag-input"
                      value={bulkTag}
                      onChange={(event) => setBulkTag(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void bulkAddTag();
                        }
                      }}
                      placeholder="Tag name to add…"
                      maxLength={64}
                      autoComplete="off"
                      aria-label="Tag to add to selected documents"
                    />
                    <button
                      type="button"
                      className="vp-j4-btn"
                      disabled={bulkBusy || selectedIds.size === 0}
                      onClick={() => void bulkAddTag()}
                    >
                      Add tag
                    </button>
                    <button
                      type="button"
                      className="vp-j4-btn"
                      disabled={bulkBusy || selectedIds.size === 0}
                      onClick={() => void bulkExport()}
                    >
                      {bulkBusy ? "Working…" : "Export backup"}
                    </button>
                    <button
                      type="button"
                      className="vp-j4-btn"
                      disabled={bulkBusy || compileOpening || selectedIds.size === 0}
                      aria-busy={compileOpening}
                      onClick={() => void openCompile(selectedIds)}
                    >
                      {compileOpening ? "Opening…" : "Make one file"}
                    </button>
                    {!confirmBulkDelete ? (
                      <button
                        type="button"
                        className="vp-j4-btn vp-j4-btn--danger"
                        disabled={bulkBusy || selectedIds.size === 0}
                        onClick={() => setConfirmBulkDelete(true)}
                      >
                        Delete selected
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="vp-j4-btn vp-j4-btn--danger"
                          disabled={bulkBusy}
                          onClick={() => void bulkDelete()}
                        >
                          Delete {bulkDeletePlan.ids.length} for good
                          {bulkDeletePlan.privateCount > 0
                            ? ` (incl. ${bulkDeletePlan.privateCount} private)`
                            : ""}
                          ?
                        </button>
                        <button
                          type="button"
                          className="vp-j4-btn"
                          disabled={bulkBusy}
                          onClick={() => setConfirmBulkDelete(false)}
                        >
                          Keep them
                        </button>
                      </>
                    )}
                  </div>
                  <p className="vp-j4-bulkbar__hint">
                    Export backup makes one VersoPad backup file you can
                    import again. Make one file (compile) joins the picked
                    pieces into one manuscript or songbook file.
                    Private entries export encrypted, are skipped by
                    tagging and compiling, and never leave the unlock
                    check as plain text.
                  </p>
                </section>
              )}
              {createFormOpen ? (
                <form
                  ref={createFormRef}
                  className="vp-create-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitCreate();
                  }}
                >
                  <h2 className="vp-g6-section-heading">New document</h2>
                  <p className="vp-g6-field-label">1 · Pick the kind of piece</p>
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
                    2 · Give it a title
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
                  <p className="vp-g6-field-label">3 · Privacy</p>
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
                      <label
                        className="vp-create-form__label"
                        htmlFor="vp-new-passphrase"
                      >
                        Passphrase
                      </label>
                      <input
                        id="vp-new-passphrase"
                        className="vp-input"
                        type="password"
                        value={passphrase}
                        onChange={(event) => setPassphrase(event.target.value)}
                        placeholder="Passphrase"
                        autoComplete="new-password"
                        aria-label="Passphrase for the new private entry"
                      />
                      <label
                        className="vp-create-form__label"
                        htmlFor="vp-new-passphrase-confirm"
                      >
                        Repeat the passphrase
                      </label>
                      <input
                        id="vp-new-passphrase-confirm"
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
                <div className="vp-g6-actionbar">
                  <button
                    type="button"
                    ref={newDocumentButtonRef}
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
                    {importing ? "Importing…" : registryName("import", "Import")}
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
                    Ideas you aren't ready to place can wait under Ideas.
                  </p>
                </section>
              ) : searching && searchResultDocs.length === 0 &&
                !searchBodiesLoading ? (
                <section className="vp-empty" aria-label="No search results">
                  <h2 className="vp-empty__title">Nothing matches</h2>
                  <p className="vp-empty__body">
                    No title or text matches “{searchQuery.trim()}”.
                    {hasPrivateDocuments
                      ? " Private entries are searched by title only."
                      : ""}
                  </p>
                  <button
                    type="button"
                    className="vp-btn"
                    onClick={() => setSearchQuery("")}
                  >
                    Clear search
                  </button>
                </section>
              ) : (
                <>
                  <div className="vp-g6-section-head">
                    <h2 className="vp-g6-section-heading">
                      {searching ? "Search results" : "Your pieces"}
                    </h2>
                    <p className="vp-g6-section-note">
                      {searching
                        ? "Best matches first. Tap a piece to open it."
                        : registryExplanation(
                            "library",
                            "All your pieces in one place; tap one to keep writing.",
                          )}
                    </p>
                  </div>
                  <div
                    className="vp-g6-doc-grid"
                    role="list"
                    data-vp-columns={libraryLayout.columns}
                    style={{
                      gridTemplateColumns: `repeat(${libraryLayout.columns}, minmax(0, 1fr))`,
                    }}
                    aria-label={searching ? "Search results" : "Documents"}
                  >
                    {(searching
                      ? searchResultDocs
                      : sortedDocuments.map((doc) => ({ doc, result: null }))
                    ).map(({ doc, result }, index) => {
                      const displayTitle = doc.title.trim() || "Untitled";
                      const priv = isPrivateSummary(doc);
                      const reading = readerLoadingId === doc.id;
                      return (
                        <div
                          key={doc.id}
                          role="listitem"
                          className={
                            selectedIds.has(doc.id)
                              ? "vp-ia-card-wrap vp-anim-card-in vp-j4-selected"
                              : "vp-ia-card-wrap vp-anim-card-in"
                          }
                          style={
                            libraryCardStyle(doc.docType, index) as CSSProperties
                          }
                        >
                          <DocumentCard
                            document={doc}
                            index={index}
                            snippet={result?.snippet ?? null}
                            confirmingDelete={confirmDeleteId === doc.id}
                            deleteBusy={deletingId === doc.id}
                            onOpen={onOpen}
                            onRequestDelete={setConfirmDeleteId}
                            onCancelDelete={() => setConfirmDeleteId(null)}
                            onConfirmDelete={(id) => void confirmDelete(id)}
                          />
                          {selectMode ? (
                            <button
                              type="button"
                              className="vp-j4-select-btn"
                              aria-pressed={selectedIds.has(doc.id)}
                              aria-label={`${selectedIds.has(doc.id) ? "Deselect" : "Select"} ${displayTitle}`}
                              onClick={() => {
                                setConfirmBulkDelete(false);
                                setSelectedIds((prev) =>
                                  toggleSelection(prev, doc.id),
                                );
                              }}
                            >
                              <span className="vp-j4-check" aria-hidden={true}>
                                {selectedIds.has(doc.id) ? "✓" : ""}
                              </span>
                              {selectedIds.has(doc.id) ? "Selected" : "Select"}
                              {pinnedSet.has(doc.id) ? " · Pinned" : ""}
                            </button>
                          ) : (
                            <div className="vp-j4-card-actions">
                              <button
                                type="button"
                                className="vp-ia-read-btn"
                                disabled={readerLoadingId !== null}
                                aria-busy={reading}
                                aria-label={
                                  priv
                                    ? `Read ${displayTitle} (locked)`
                                    : `Read ${displayTitle}`
                                }
                                onClick={(event) =>
                                  void openReader(doc, event.currentTarget)
                                }
                              >
                                <PresentIcon size={18} />
                                {reading
                                  ? "Opening reader…"
                                  : priv
                                    ? "Read · locked"
                                    : "Read"}
                              </button>
                              {!priv && (
                                <button
                                  type="button"
                                  className="vp-j4-icon-btn"
                                  disabled={duplicatingId !== null}
                                  aria-busy={duplicatingId === doc.id}
                                  aria-label={`Duplicate ${displayTitle}`}
                                  title="Duplicate"
                                  onClick={() => void duplicateDocument(doc)}
                                >
                                  {duplicatingId === doc.id ? "Copying…" : "Duplicate"}
                                </button>
                              )}
                              <button
                                type="button"
                                className="vp-j4-icon-btn"
                                disabled={compileOpening}
                                aria-label={`Make one file from ${displayTitle}`}
                                title={
                                  priv
                                    ? "Private entries make files from the document screen, after unlocking"
                                    : "Make one manuscript, songbook, or screenplay file from this piece"
                                }
                                onClick={() =>
                                  void openCompile(new Set([doc.id]))
                                }
                              >
                                Make file
                              </button>
                              <button
                                type="button"
                                className="vp-j4-icon-btn"
                                aria-pressed={pinnedSet.has(doc.id)}
                                aria-label={`${pinnedSet.has(doc.id) ? "Unpin" : "Pin"} ${displayTitle}`}
                                title={pinnedSet.has(doc.id) ? "Unpin" : "Pin to top"}
                                onClick={() =>
                                  setViewPrefs((prev) => ({
                                    ...prev,
                                    pinnedIds: togglePinned(prev.pinnedIds, doc.id),
                                  }))
                                }
                              >
                                {pinnedSet.has(doc.id) ? "Pinned to top" : "Pin to top"}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {!searching && (
                    <section aria-label="Organize documents" style={binderSectionStyle}>
                      <h2 style={binderHeadingStyle}>Organize your pieces</h2>
                      <p style={binderHintStyle}>
                        Folders, tags, grouping and sorting. Private
                        entries appear as “{PRIVATE_TITLE}” — their folder and
                        tags stay inside the encryption.
                        {binderBusy ? " Saving…" : ""}
                      </p>
                      <Suspense fallback={null}>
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
                      </Suspense>
                    </section>
                  )}
                </>
              )}
              {/* Keeps the last card clear of the floating action bar. */}
              {!createFormOpen && <div className="vp-g6-actionbar-spacer" aria-hidden={true} />}
            </>
          )}
        </div>
      </div>
      {compileSheet && (
        <div className="vp-sheet-backdrop" onClick={closeCompile}>
          <section
            ref={compileSheetRef}
            className="vp-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vp-compile-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="vp-sheet__grab" aria-hidden={true} />
            <header className="vp-sheet__header">
              <h2 className="vp-sheet__title" id="vp-compile-title">
                {compileSheet.surface.mode === "songbook"
                  ? "Make a songbook file"
                  : compileSheet.surface.mode === "screenplay"
                    ? "Make a screenplay file"
                    : "Make a manuscript file"}
              </h2>
              <span className="vp-sheet__subtitle">
                Compile {compileSheet.docs.length}{" "}
                {pluralize(compileSheet.docs.length, "document")} into one
                file, in the order shown below
              </span>
              <button
                type="button"
                ref={compileCloseRef}
                className="vp-icon-btn"
                onClick={closeCompile}
                disabled={compileBusy}
                aria-label="Close"
              >
                <CloseIcon />
                <span>Close</span>
              </button>
            </header>
            <div className="vp-sheet__scroll">
              <div className="vp-i5-compile">
                <p className="vp-i5-compile__blurb">
                  {compileSheet.surface.blurb}
                </p>
                {(() => {
                  const skip = compileSkipNotice({
                    skippedPrivateIds: [
                      ...compileSheet.plan.skippedPrivateIds,
                      ...Array.from(
                        { length: compileSheet.droppedPrivateCount },
                        (_, i) => `dropped-${i}`,
                      ),
                    ],
                    skippedScreenplayIds:
                      compileSheet.plan.skippedScreenplayIds,
                  });
                  return skip ? (
                    <p className="vp-i5-compile__skip" role="status">
                      {skip}
                    </p>
                  ) : null;
                })()}
                {compileSheet.loadFailures > 0 && (
                  <p className="vp-i5-compile__skip" role="status">
                    {compileSheet.loadFailures} selected{" "}
                    {pluralize(compileSheet.loadFailures, "document")}{" "}
                    couldn't be read and{" "}
                    {compileSheet.loadFailures === 1 ? "is" : "are"} left
                    out.
                  </p>
                )}
                <h3 className="vp-i5-compile__group-heading">Title page</h3>
                <label className="vp-i5-compile__field">
                  Title
                  <input
                    value={compileTitle}
                    onChange={(event) => setCompileTitle(event.target.value)}
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Title page title"
                  />
                </label>
                <label className="vp-i5-compile__field">
                  Author (optional)
                  <input
                    value={compileAuthor}
                    onChange={(event) => setCompileAuthor(event.target.value)}
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Shown on the title page"
                  />
                </label>
                <label className="vp-i5-compile__field">
                  Subtitle (optional)
                  <input
                    value={compileSubtitle}
                    onChange={(event) =>
                      setCompileSubtitle(event.target.value)
                    }
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Under the title"
                  />
                </label>
                <h3 className="vp-i5-compile__group-heading">File format</h3>
                <div
                  className="vp-i5-compile__formats"
                  role="group"
                  aria-label="Compiled file format"
                >
                  {compileSheet.surface.formats.map((format) => (
                    <button
                      key={format}
                      type="button"
                      className="vp-i5-compile__format"
                      aria-pressed={compileFormat === format}
                      onClick={() => setCompileFormat(format)}
                    >
                      {format.toUpperCase()} file
                    </button>
                  ))}
                </div>
                {compileSheet.docs.length > 1 && (
                  <section
                    style={compileOrderStyle}
                    aria-label="Compile order"
                  >
                    <h3 style={compileOrderHeadingStyle}>Order in the file</h3>
                    <p className="vp-i5-compile__hint">
                      Use the up and down buttons to change the order.
                      The preview below and the compiled file follow this
                      order.
                    </p>
                    <ol style={compileOrderListStyle}>
                      {compileSheet.docs.map((doc, index) => (
                        <li key={doc.id} style={compileOrderRowStyle}>
                          <span style={compileOrderPositionStyle}>
                            {index + 1}.
                          </span>
                          <span style={compileOrderTitleStyle}>
                            {doc.title.trim() || "Untitled"}
                          </span>
                          <button
                            type="button"
                            ref={(element) => {
                              if (element) {
                                compileMoveButtonRefs.current.set(
                                  `${doc.id}:-1`,
                                  element,
                                );
                              } else {
                                compileMoveButtonRefs.current.delete(
                                  `${doc.id}:-1`,
                                );
                              }
                            }}
                            style={compileOrderButtonStyle}
                            disabled={compileBusy || index === 0}
                            aria-label={`Move “${doc.title.trim() || "Untitled"}” up in compile order`}
                            onClick={() => moveCompileDoc(index, -1)}
                          >
                            <ArrowUpIcon size={18} />
                            <span>Up</span>
                          </button>
                          <button
                            type="button"
                            ref={(element) => {
                              if (element) {
                                compileMoveButtonRefs.current.set(
                                  `${doc.id}:1`,
                                  element,
                                );
                              } else {
                                compileMoveButtonRefs.current.delete(
                                  `${doc.id}:1`,
                                );
                              }
                            }}
                            style={compileOrderButtonStyle}
                            disabled={
                              compileBusy ||
                              index === compileSheet.docs.length - 1
                            }
                            aria-label={`Move “${doc.title.trim() || "Untitled"}” down in compile order`}
                            onClick={() => moveCompileDoc(index, 1)}
                          >
                            <ArrowDownIcon size={18} />
                            <span>Down</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    {compileOrderNotice && (
                      <p
                        className="vp-i5-compile__hint"
                        role="status"
                        aria-live="polite"
                      >
                        {compileOrderNotice}
                      </p>
                    )}
                  </section>
                )}
                {compilePreview?.error ? (
                  <p className="vp-i5-compile__skip" role="alert">
                    {compilePreview.error}
                  </p>
                ) : compilePreview?.plan ? (
                  <section
                    className="vp-i5-compile__preview"
                    aria-label="Compile preview"
                  >
                    <h3>Preview — what will be in the file</h3>
                    <p style={previewTitleStyle}>
                      {compileTitle.trim() || compilePreview.plan.title}
                      {compileAuthor.trim()
                        ? ` — ${compileAuthor.trim()}`
                        : ""}
                    </p>
                    <ol>
                      {compilePreview.plan.entries
                        .slice(0, 50)
                        .map((entry, index) => (
                          <li key={`${entry.sourceTitle}-${index}`}>
                            {entry.label}
                            {entry.inContents ? " · in contents" : ""}
                            {entry.pageBreakBefore
                              ? " · starts on a fresh page"
                              : ""}
                            {compileSheet.docs.length > 1
                              ? ` · from “${entry.sourceTitle}”`
                              : ""}
                          </li>
                        ))}
                    </ol>
                    {compilePreview.plan.entries.length > 50 && (
                      <p className="vp-i5-compile__hint">
                        …and {compilePreview.plan.entries.length - 50} more
                        sections, in document order.
                      </p>
                    )}
                  </section>
                ) : null}
                {compileError && (
                  <p className="vp-i5-compile__skip" role="alert">
                    {compileError}
                  </p>
                )}
                <div className="vp-i5-compile__actions">
                  <button
                    type="button"
                    className="vp-btn"
                    disabled={compileBusy || !compilePreview?.plan}
                    aria-busy={compileBusy}
                    onClick={() => void buildCompile()}
                  >
                    {compileBusy
                      ? "Making file…"
                      : `Make ${compileFormat.toUpperCase()} file`}
                  </button>
                  <button
                    type="button"
                    className="vp-btn"
                    disabled={compileBusy}
                    onClick={closeCompile}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
      {globalSearchOpen ? (
        <Suspense fallback={null}>
          <GlobalSearchPanel
            open={globalSearchOpen}
            onClose={() => setGlobalSearchOpen(false)}
            documents={globalSearchDocuments}
            onOpenDocument={(documentId) => onOpen(documentId)}
          />
        </Suspense>
      ) : null}
      {paletteOpen ? (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
        onRun={runCommand}
            placeholder="Open a document, create, or jump…"
          />
        </Suspense>
      ) : null}
      {settingsOpen ? (
        <Suspense fallback={null}>
          <SettingsPanel
            open={settingsOpen}
        settings={settings}
        onChange={(patch) => settingsStore.update(patch)}
        onClose={closeSettings}
        onOpenHelp={() => {
          // Swap sheets; the original invoker keeps focus-restore.
          setSettingsOpen(false);
              setHelpMode("help");
            }}
          />
        </Suspense>
      ) : null}
      {helpMode !== null ? (
        <Suspense fallback={null}>
          <HelpPanel
            open={helpMode !== null}
        firstRun={helpMode === "first-run"}
        onClose={closeHelp}
        onOpenSettings={() => {
          dismissOnboardingIfNeeded();
          setHelpMode(null);
              setSettingsOpen(true);
            }}
          />
        </Suspense>
      ) : null}
      {reader && (
        <Suspense
          fallback={
            <div className="vp-ia-reader-loading" role="status">
              <span className="vp-spinner" aria-hidden={true} />
              <p>Opening reader…</p>
              <button type="button" className="vp-btn" onClick={closeReader}>
                Cancel
              </button>
            </div>
          }
        >
          <ReaderMode
            key={reader.id}
            document={reader.input}
            settings={settings}
            onExit={closeReader}
          />
        </Suspense>
      )}
    </main>
  );
}

/* Inline styles over the graphite/amber design tokens (panels use the
 * same approach; no shared stylesheet edits in this lane). */

const typePickerStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))",
  gap: 6,
};

const typeOptionStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minHeight: 48,
  padding: "10px 12px",
  borderRadius: "var(--vp-radius-md, 10px)",
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface-raised, #1f2129)",
  color: "var(--vp-color-text, #eceef4)",
  font: "inherit",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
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
  alignItems: "center",
  gap: 10,
  minHeight: 48,
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.5,
  color: "var(--vp-color-text, #eceef4)",
  cursor: "pointer",
};

const errorTextStyle: CSSProperties = {
  color: "var(--vp-color-danger, #f0716b)",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.5,
  margin: 0,
};

const binderSectionStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
};

const binderHeadingStyle: CSSProperties = {
  margin: 0,
  fontSize: "var(--vp-text-lg, 1.1875rem)",
  lineHeight: 1.3,
  color: "var(--vp-color-text, #eceef4)",
};

const binderHintStyle: CSSProperties = {
  margin: 0,
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.5,
  color: "var(--vp-color-muted, #9ba1b1)",
};

/* L3 compile-order reorder. Phone-fit rows: title shrinks and
 * wraps; move buttons are labelled (arrow + Up/Down) 48dp targets. */
const compileOrderStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
  minWidth: 0,
  border: "1px solid var(--vp-color-border, #2b2e38)",
  borderRadius: 14,
  padding: "10px 12px",
};

const compileOrderHeadingStyle: CSSProperties = {
  margin: 0,
  fontSize: "var(--vp-text-base, 1rem)",
  lineHeight: 1.45,
  color: "var(--vp-color-text, #eceef4)",
};

const compileOrderListStyle: CSSProperties = {
  margin: 0,
  padding: 0,
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: 6,
  minWidth: 0,
};

const compileOrderRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minWidth: 0,
};

const compileOrderPositionStyle: CSSProperties = {
  flex: "0 0 auto",
  minWidth: 24,
  textAlign: "right",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.5,
  color: "var(--vp-color-muted, #9ba1b1)",
};

const compileOrderTitleStyle: CSSProperties = {
  flex: "1 1 auto",
  minWidth: 0,
  overflowWrap: "anywhere",
  fontSize: "var(--vp-text-base, 1rem)",
  lineHeight: 1.5,
  color: "var(--vp-color-text, #eceef4)",
};

const compileOrderButtonStyle: CSSProperties = {
  flex: "0 0 auto",
  minWidth: 48,
  minHeight: 48,
  padding: "8px 12px",
  gap: 4,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "var(--vp-text-sm, 0.875rem)",
  lineHeight: 1.45,
  fontWeight: 600,
  borderRadius: 12,
  border: "1px solid var(--vp-color-border, #2b2e38)",
  background: "var(--vp-color-surface, #17181d)",
  color: "var(--vp-color-text, #eceef4)",
  font: "inherit",
  cursor: "pointer",
};

const previewTitleStyle: CSSProperties = {
  margin: "0 0 6px",
  fontSize: "var(--vp-text-base, 1rem)",
  lineHeight: 1.45,
  fontWeight: 700,
  color: "var(--vp-color-text, #eceef4)",
  overflowWrap: "anywhere",
};
