/*
 * Writing canvas (M0/M1 core + integration lane I2).
 *
 * M1 behavior is preserved for song documents: autosave debounce,
 * analysis debounce, auto-hiding chrome, structure rail, Word Lab,
 * search/replace, focus mode. I2 wires the stream modules in around it:
 * docType-aware sections/stats, a tools drawer (flow, performance,
 * board+goal, entities, history, clipboard, screenplay, details),
 * full export menu, presentation mode, command palette, metadata
 * editing, and private-document unlock + session-guarded open/save/
 * export (docs/WIRING.md §1–§6).
 *
 * Private rules enforced here: plaintext reaches analysis only after an
 * explicit opt-in; snapshot/clip-capture/entity write callbacks are
 * omitted for private docs (their stores are plaintext localStorage);
 * export of plaintext requires unlock + explicit confirmation, JSON
 * ciphertext backup exports the stored envelope; locking (manual, auto,
 * or app background via App) drops every plaintext reference on screen.
 *
 * Encrypted private takes (lane I2, H1 contract): PerformanceStrip
 * gets a live privateTakes adapter (passphrase pulled from the
 * session per operation, never snapshotted) so private recording
 * saves ciphertext and refuses while locked. Make-private encrypts
 * legacy takes after the document save lands; change-passphrase
 * re-encrypts takes while both passphrases are known and rolls the
 * whole change back if any take cannot move; remove-privacy
 * decrypts takes to plaintext first and aborts if any cannot, so no
 * take is ever silently stranded under a forgotten passphrase.
 * Migration logic/messages live in canvasWiring; the take store is
 * dynamically imported so the audio chunk stays lazy.
 */

import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  DocumentMetadata,
  DocumentType,
  PronunciationOverrides,
  SectionInfo,
  SectionKind,
  TextAnalysis,
} from "../contract";
import {
  loadDocument,
  micPermissionState,
  openAppSettings,
  saveDocument,
  shareFile,
  shareText,
} from "../native/bridge";
import type {
  DocumentMetadataV3,
  MicPermissionResult,
  VersoDocumentV3,
} from "../native/bridge";
import { VersoEditor, getSections } from "../editor";
import type { VersoEditorHandle } from "../editor";
import { countTextStats, docJsonToText } from "../editor/text";
import type { TextStats } from "../editor/text";
import { SaveStatus } from "../components/SaveStatus";
import type { SaveState } from "../components/SaveStatus";
import { StatsBar } from "../components/StatsBar";
import { StructureRail } from "../components/StructureRail";
import { WordLab } from "../components/WordLab";
import { SearchReplaceBar } from "../components/SearchReplaceBar";
import { FlowView } from "../components/FlowView";
import { ClipboardPanel } from "../components/ClipboardPanel";
import { CommandPalette } from "../components/CommandPalette";
import type { PaletteCommand } from "../components/CommandPalette";
import { sectionsFromBodyJson } from "../components/sections";
import { analyzeTextM1, listOverridesM1 } from "../components/m1Bridge";
import {
  buildCompiledExport,
  compileSurfaceForDocType,
  importFromFile,
  planCompiledExport,
} from "../components/importExport";
import type {
  CompileFormat,
  CompileSurface,
} from "../components/importExport";
import { useDialogFocusTrap } from "../creative/panelUi";
import { errorMessage, isNotFound, pluralize } from "../components/format";
import {
  isPrivateDocument,
  prepareChangePassphrase,
  prepareExport,
  prepareMakePrivate,
  prepareOpen,
  prepareSave,
} from "../journal/session";
import { assessPassphrase } from "../journal/crypto";
import type { PrivateDocumentSession } from "../journal/session";
import { useVersoSettings } from "../settings";
import {
  createClipboardStore,
  createInboxStore,
  createSnapshotStore,
  insertTextFor,
  presentationFromSections,
} from "../creative";
import type { Clip, Idea, InboxStore, SnapshotSummary } from "../creative";
import { PresentationView } from "../creative/PresentationView";
import {
  buildBoardCards,
  createEntity,
  createEntityStore,
  entitiesByCard,
  goalProgress,
  updateEntity,
} from "../board";
import type { BoardEntity } from "../board";
import {
  BeatBoard,
  CharacterList,
  SceneList,
  buildBeatCards,
  extractCharacters,
  extractScenes,
  fromVersoPadDocument,
} from "../screenplay";
import {
  DOC_TYPE_LABELS,
  EMPTY_WRITING_GOALS,
  SECTION_KINDS_BY_DOC_TYPE,
  analysisDebounceMs,
  appendIdeaSectionToBodyJson,
  convertIdeaToSectionWithReopen,
  defaultIdeaSectionKind,
  ideaSectionKindOptions,
  analysisOverrides,
  audioVariantForDocType,
  buildReaderInput,
  clearWritingGoals,
  loadWritingGoals,
  parseWritingGoalInput,
  privateTakeAccessFor,
  recordDisabledReasonFor,
  runBeatEncryption,
  runLegacyTakeEncryption,
  runPassphraseChangeBeatMigration,
  runPassphraseChangeTakeMigration,
  runRemovePrivacyBeatDecryption,
  runRemovePrivacyTakeDecryption,
  recordWritingGoalsDelta,
  saveWritingGoals,
  beatsPerBarFromMetadata,
  cancelDeferredLock,
  blobToBase64,
  buildCanvasCommands,
  buildExport,
  bytesToBase64,
  canvasCompileLabel,
  canvasCompilePrivateNotice,
  canvasCompileRefusal,
  cleanMetadata,
  compileDocumentFromCanvasPayload,
  describeCleanupCounts,
  editorPlaceholder,
  exportFormatsFor,
  isRetryableSaveError,
  lastWordOfText,
  lineUnitLabel,
  mergeMetadata,
  parseTagsInput,
  planPlaintextCleanup,
  planRemovePrivacy,
  pureFocusHud,
  privateGates,
  removePrivacyConfirmData,
  reorderBodyJsonSections,
  rhymeGroupsEqual,
  saveRetryDelayMs,
  scheduleDeferredLock,
  sectionsEqual,
  sceneReorderSectionIds,
  sectionAtLine,
  sectionKindLabel,
  shouldAutoHideChrome,
  typewriterFraction,
  validatePassphrasePair,
} from "./canvasWiring";
import type {
  CanvasExportFormat,
  RemovePrivacyBeatState,
  TakeMigrationProgressLike,
  WritingGoals,
  WritingGoalsStorage,
} from "./canvasWiring";
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BoardIcon,
  CheckIcon,
  ClipIcon,
  CloseIcon,
  EntityIcon,
  FlowIcon,
  FocusIcon,
  HistoryIcon,
  ImportIcon,
  LinesIcon,
  LockIcon,
  PerformIcon,
  PlusIcon,
  PresentIcon,
  RedoIcon,
  RefreshIcon,
  ScreenplayIcon,
  SearchIcon,
  ShareIcon,
  TagIcon,
  ToolsIcon,
  VoiceNotesIcon,
  IdeasIcon,
  CommandsIcon,
  MoreIcon,
  UndoIcon,
  WordLabIcon,
} from "../icons";
import { pdfPreflight } from "../export/pdf";
import { PdfPreflightNote } from "../components/PdfPreflightNote";

/*
 * Heavy tool panels are code-split (E1): they load on first open of
 * their tab instead of parsing with the entry chunk at startup.
 * BoardView/GoalEditor share one chunk. ScreenplayView is lazy too,
 * but vite.config manualChunks groups all of src/screenplay into
 * feature-screenplay, which the entry already imports for fountain
 * helpers — so that one resolves from the loaded chunk until the
 * grouping changes (coordinator-owned config). SyncPanel is not on
 * this screen; it is statically imported by LibraryScreen while its
 * provider adapters are already behind a dynamic import.
 */
const PerformanceStrip = lazy(() =>
  import("../components/PerformanceStrip").then((m) => ({
    default: m.PerformanceStrip,
  })),
);
const BoardView = lazy(() =>
  import("../components/BoardView").then((m) => ({ default: m.BoardView })),
);
const GoalEditor = lazy(() =>
  import("../components/BoardView").then((m) => ({
    default: m.GoalEditor,
  })),
);
const EntityPanel = lazy(() =>
  import("../components/EntityPanel").then((m) => ({
    default: m.EntityPanel,
  })),
);
const HistoryPanel = lazy(() =>
  import("../components/HistoryPanel").then((m) => ({
    default: m.HistoryPanel,
  })),
);
const InboxPanel = lazy(() =>
  import("../components/InboxPanel").then((m) => ({
    default: m.InboxPanel,
  })),
);
/* ToolsHub preload (identity lane 3, BUILD-PAPER §8.2): one shared
 * loader so intent (pointer-down/focus on the Tools act) and idle
 * time warm the exact chunk React.lazy will mount. The promise is
 * cached; a failed preload clears the cache so the real open can
 * retry honestly instead of reusing a rejected promise forever. */
let toolsHubChunk: Promise<{ default: typeof import("../components/ToolsHub").ToolsHub }> | null =
  null;
function loadToolsHub() {
  if (!toolsHubChunk) {
    toolsHubChunk = import("../components/ToolsHub")
      .then((m) => ({ default: m.ToolsHub }))
      .catch((error: unknown) => {
        toolsHubChunk = null;
        throw error;
      });
  }
  return toolsHubChunk;
}
function preloadToolsHub() {
  // Fire-and-forget warm-up: failures surface on the real open.
  void loadToolsHub().catch(() => undefined);
}
const ToolsHub = lazy(loadToolsHub);
const ScreenplayView = lazy(() =>
  import("../screenplay/ScreenplayView").then((m) => ({
    default: m.ScreenplayView,
  })),
);
// Reader Mode (G9) is lazy: its extraction/typography code stays out
// of the entry chunk until Jane actually opens the reader.
const ReaderMode = lazy(() =>
  import("../components/ReaderMode").then((m) => ({
    default: m.ReaderMode,
  })),
);

/**
 * Instant sheet skeleton (identity lane 3, BUILD-PAPER §8.2/§8.3):
 * binder chrome + ruled skeleton rows paint in the same frame as
 * the tap that opened a lazy sheet — never a blank/null fallback.
 * The visible label stays for honesty; the rows are aria-hidden
 * decoration shaped like the content that replaces them, so there
 * is no layout jump when the chunk lands.
 */
function SheetSkeleton({ label }: { label: string }) {
  return (
    <div className="vp-sheet-skeleton" role="status" aria-label={`Loading ${label}`}>
      <span className="vp-sheet-skeleton__label">Loading {label}…</span>
      <span className="vp-sheet-skeleton__tabs" aria-hidden={true}>
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
      <span className="vp-sheet-skeleton__rows" aria-hidden={true}>
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
    </div>
  );
}

function PanelLoading({ label }: { label: string }) {
  return <SheetSkeleton label={label} />;
}

const AUTOSAVE_DEBOUNCE_MS = 800;
// Analysis debounce scales with document size (canvasWiring).
const CHROME_HIDE_DELAY_MS = 2500;
const STRICTNESS_STORAGE_KEY = "versopad.rhymeStrictness";

interface CanvasScreenProps {
  documentId: string;
  onBack: () => void;
  /**
   * App registers the Android hardware back button centrally; the canvas
   * hands it a flush-then-leave handler while mounted.
   */
  registerBackHandler: (handler: (() => Promise<void>) | null) => void;
  /** App-owned private-document session (WIRING §1). */
  privateSession: PrivateDocumentSession;
}

type LoadState = "loading" | "ready" | "error";
type ToolTab =
  | "flow"
  | "perform"
  | "voice"
  | "board"
  | "entities"
  | "history"
  | "inbox"
  | "clips"
  | "screenplay"
  | "details";

const TOOL_TABS: { id: ToolTab; label: string; Icon: typeof FlowIcon }[] = [
  { id: "flow", label: "Flow", Icon: FlowIcon },
  { id: "perform", label: "Perform", Icon: PerformIcon },
  { id: "voice", label: "Voice notes", Icon: VoiceNotesIcon },
  { id: "board", label: "Board", Icon: BoardIcon },
  { id: "entities", label: "People & places", Icon: EntityIcon },
  { id: "history", label: "History", Icon: HistoryIcon },
  { id: "inbox", label: "Ideas", Icon: IdeasIcon },
  { id: "clips", label: "Clipboard", Icon: ClipIcon },
  { id: "screenplay", label: "Screenplay", Icon: ScreenplayIcon },
  { id: "details", label: "Details", Icon: TagIcon },
];

/** localStorage for writing goals; access itself can throw (privacy
 *  mode / disabled storage), so every caller goes through here. */
function writingGoalsStorage(): WritingGoalsStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function initialStrictness(): number {
  try {
    const stored = Number(window.localStorage.getItem(STRICTNESS_STORAGE_KEY));
    if (Number.isFinite(stored) && stored >= 0 && stored <= 1) return stored;
  } catch {
    // Storage unavailable; default below.
  }
  return 0.7;
}

/** Sections from the editor when available, else the defensive reader. */
function readSections(bodyJson: string): SectionInfo[] {
  try {
    if (typeof getSections === "function") return getSections(bodyJson);
  } catch {
    // Fall through to the local reader; the rail must never crash.
  }
  return sectionsFromBodyJson(bodyJson);
}

export function CanvasScreen({
  documentId,
  onBack,
  registerBackHandler,
  privateSession,
}: CanvasScreenProps) {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadNonce, setLoadNonce] = useState(0);
  const [lockedPrivate, setLockedPrivate] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState<DocumentType>("song");
  const [metadata, setMetadata] = useState<DocumentMetadataV3>({});
  const [isPrivate, setIsPrivate] = useState(false);
  const [analysisOptedIn, setAnalysisOptedIn] = useState(false);
  const [initialBodyJson, setInitialBodyJson] = useState<string | null>(null);
  const [editorNonce, setEditorNonce] = useState(0);
  const [bodyText, setBodyText] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [showLeavePrompt, setShowLeavePrompt] = useState(false);

  const [analysis, setAnalysis] = useState<TextAnalysis | null>(null);
  // Word/line counts from the editor extraction (or one scan on adopt),
  // so render never splits/matches the whole bodyText per keystroke.
  const [textStats, setTextStats] = useState<TextStats>({
    wordCount: 0,
    nonEmptyLineCount: 0,
  });
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [sections, setSections] = useState<SectionInfo[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  /* Tool state */
  const [strictness, setStrictness] = useState<number>(initialStrictness);
  const [overrides, setOverrides] = useState<PronunciationOverrides>({});
  const [focusMode, setFocusMode] = useState(false);
  // Pure Focus: chrome-free writing + paragraph stage-light +
  // typewriter scrolling + session HUD. Universal across docTypes.
  const [pureFocus, setPureFocus] = useState(false);
  const [pureElapsedMs, setPureElapsedMs] = useState(0);
  const settings = useVersoSettings();
  const [chromeHidden, setChromeHidden] = useState(false);
  const [wordLabOpen, setWordLabOpen] = useState(false);
  const [wordLabSeed, setWordLabSeed] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [pendingExport, setPendingExport] = useState<{
    format: CanvasExportFormat;
    label: string;
  } | null>(null);
  /* Canvas compile sheet (L3): the open document only, incl. a
   * private entry while unlocked. The sheet holds the cleared
   * plaintext document in memory for preview; closing or locking
   * drops it, and nothing is shared until the Compile tap. */
  const [compileSheet, setCompileSheet] = useState<{
    doc: ReturnType<typeof compileDocumentFromCanvasPayload>;
    surface: CompileSurface;
    isPrivate: boolean;
  } | null>(null);
  const [compileOpening, setCompileOpening] = useState(false);
  const [compileBusy, setCompileBusy] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [compileTitle, setCompileTitle] = useState("");
  const [compileAuthor, setCompileAuthor] = useState("");
  const [compileSubtitle, setCompileSubtitle] = useState("");
  const [compileFormat, setCompileFormat] = useState<CompileFormat>("docx");
  const compileSheetRef = useRef<HTMLElement>(null);
  const compileCloseRef = useRef<HTMLButtonElement>(null);
  const [toolTab, setToolTab] = useState<ToolTab | null>(null);
  // Tools hub (wiring lane W2): separate from the tools drawer above.
  // Opening it never touches focusMode/pureFocus (1.2.1 fix).
  const [toolsHubOpen, setToolsHubOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);
  const [micState, setMicState] = useState<MicPermissionResult | null>(null);
  /* Overflow ("More") sheet: every act that is not a primary
   * toolbar act lives here, labelled, instead of clipping off a
   * scrolling toolbar (identity lane 3, BUILD-PAPER §5.3/§7.3). */
  const [moreOpen, setMoreOpen] = useState(false);
  /* Tool sheet detent: peek (~28%) / dock (~55%, default) / full
   * (~92%, explicit only). The pad stays visible above peek/dock. */
  const [sheetDetent, setSheetDetent] = useState<"peek" | "dock" | "full">(
    "dock",
  );
  /* Daily/session goals (G-D3): device-local per document, never in
   * metadata, never persisted for private documents (canvasWiring). */
  const [writingGoals, setWritingGoals] =
    useState<WritingGoals>(EMPTY_WRITING_GOALS);
  const [sessionStartWords, setSessionStartWords] = useState<number | null>(
    null,
  );
  const [dailyGoalInput, setDailyGoalInput] = useState("");
  const [sessionGoalInput, setSessionGoalInput] = useState("");
  const [railSelectedId, setRailSelectedId] = useState<string | null>(null);
  const [railMenu, setRailMenu] = useState<"add" | "kind" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  /* Drawer data (refreshed on open / after writes) */
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [entities, setEntities] = useState<BoardEntity[]>([]);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  /* Privacy completion (C3): make-private / change / cleanup, in Details */
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [newPassphrase, setNewPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [cleanupConfirm, setCleanupConfirm] = useState(false);
  /* Remove privacy (F1): armed inline confirm, unlocked private only.
   * The confirm tap is the only path to a plaintext payload. */
  const [removePrivacyConfirm, setRemovePrivacyConfirm] = useState(false);
  /* Encrypted-take migrations (I2): live progress + a persistent
   * honest notice (a 3.6s toast is too short for "takes still
   * unencrypted"), and the exact encrypted-take count the armed
   * remove-privacy confirm names (null = not checked yet). */
  const [takeMigrationProgress, setTakeMigrationProgress] =
    useState<string | null>(null);
  const [takePrivacyNotice, setTakePrivacyNotice] = useState<string | null>(
    null,
  );
  const [removePrivacyTakeCount, setRemovePrivacyTakeCount] = useState<
    number | null
  >(null);
  /* Imported-beat state the armed remove-privacy confirm names (I4);
   * null = not checked yet, confirm stays disabled like the count. */
  const [removePrivacyBeatState, setRemovePrivacyBeatState] =
    useState<RemovePrivacyBeatState | null>(null);
  const [cleanupCounts, setCleanupCounts] = useState<{
    snapshots: number;
    clips: number;
    entities: number;
  } | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [folderInput, setFolderInput] = useState("");
  const [bpmInput, setBpmInput] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [timeSigInput, setTimeSigInput] = useState("");

  const snapshotStoreRef = useRef(createSnapshotStore());
  const clipboardStoreRef = useRef(createClipboardStore());
  // Inbox store creation can throw when local storage is unavailable;
  // the Ideas tab then shows that honestly instead of crashing canvas.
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
  const entityStoreRef = useRef(createEntityStore());

  // Refs mirror the latest editable content so timers, visibility flushes
  // and the hardware back button always save what is actually on screen.
  const titleRef = useRef("");
  const bodyJsonRef = useRef("");
  const bodyTextRef = useRef("");
  const createdAtRef = useRef(0);
  const docTypeRef = useRef<DocumentType>("song");
  const metadataRef = useRef<DocumentMetadataV3>({});
  const isPrivateRef = useRef(false);
  const analysisOptedInRef = useRef(false);
  const storedRef = useRef<VersoDocumentV3 | null>(null);
  const dirtyRef = useRef(false);
  const saveStateRef = useRef<SaveState>("saved");
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const saveRetryTimerRef = useRef<number | null>(null);
  const saveFailuresRef = useRef(0);
  // Bumped when the private entry locks: an in-flight save completing
  // after the lock must not resurrect dirty/save UI over the locked
  // screen (its stored ciphertext update still lands in storedRef).
  const saveEpochRef = useRef(0);
  const leavingRef = useRef(false);
  const lockedPrivateRef = useRef(false);
  const flushSaveRef = useRef<(() => Promise<boolean>) | null>(null);
  const pureFocusRef = useRef(false);
  const focusModeRef = useRef(false);
  const pureStartRef = useRef(0);
  const pureWordsAtStartRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const analysisTimerRef = useRef<number | null>(null);
  const analysisSeqRef = useRef(0);
  const chromeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const editorRef = useRef<VersoEditorHandle | null>(null);
  const editorWrapRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const strictnessRef = useRef(strictness);
  const overridesRef = useRef(overrides);
  const toolsOpenRef = useRef(false);
  const readerOpenRef = useRef(false);
  const readerReturnFocusRef = useRef<HTMLElement | null>(null);
  const writingGoalsRef = useRef<WritingGoals>(EMPTY_WRITING_GOALS);
  const writingGoalsLoadedRef = useRef(false);
  const goalPersistTimerRef = useRef<number | null>(null);
  // Word-count baseline for daily-goal deltas; null until the first
  // adopt, reset (without recording) on adopt/restore/import.
  const lastCountedWordsRef = useRef<number | null>(null);
  const sessionStartWordsRef = useRef<number | null>(null);

  const gates = privateGates(isPrivate, analysisOptedIn);

  /* Encrypted private takes (I2): memoized live adapter for the
   * strip. The passphrase is pulled from the session on every take
   * operation (lazy auto-lock expiry fails closed) and is never
   * snapshotted into state/props; lock events reach the strip so it
   * drops cached keys and stops decrypted playback. Undefined for
   * non-private documents (plaintext takes, like the document). */
  const privateTakes = useMemo(
    () => privateTakeAccessFor(privateSession, documentId, isPrivate),
    [documentId, isPrivate, privateSession],
  );

  /** Take store, dynamically imported so the audio chunk stays lazy. */
  const loadTakeStore = useCallback(async () => {
    const { getTakeStore } = await import("../audio/takes");
    return getTakeStore();
  }, []);

  /** Beat store (I4), same lazy route as the take store. */
  const loadBeatStore = useCallback(async () => {
    const { getBeatStore } = await import("../audio/beatStore");
    return getBeatStore();
  }, []);

  /**
   * Progress reporter for a take migration: honest counts on screen,
   * and each processed take counts as activity so a long migration
   * the user just started is not auto-locked out from under itself.
   */
  const takeMigrationProgressFor = useCallback(
    (label: string) =>
      (progress: TakeMigrationProgressLike): void => {
        privateSession.touch(documentId);
        if (mountedRef.current) {
          setTakeMigrationProgress(
            `${label} ${progress.done} of ${progress.total}…`,
          );
        }
      },
    [documentId, privateSession],
  );

  useEffect(() => {
    strictnessRef.current = strictness;
  }, [strictness]);
  useEffect(() => {
    overridesRef.current = overrides;
  }, [overrides]);
  useEffect(() => {
    analysisOptedInRef.current = analysisOptedIn;
  }, [analysisOptedIn]);
  useEffect(() => {
    reducedMotionRef.current =
      settings.reducedMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, [settings.reducedMotion]);
  useEffect(() => {
    toolsOpenRef.current =
      wordLabOpen ||
      searchOpen ||
      exportMenuOpen ||
      compileSheet !== null ||
      toolTab !== null ||
      toolsHubOpen ||
      paletteOpen ||
      presenting ||
      moreOpen ||
      readerOpen;
    if (toolsOpenRef.current) setChromeHidden(false);
  }, [compileSheet, exportMenuOpen, moreOpen, paletteOpen, presenting, readerOpen, searchOpen, toolTab, toolsHubOpen, wordLabOpen]);

  /* ToolsHub idle preload (BUILD-PAPER §8.2): after the pad is
   * open and the main thread is idle, warm the ToolsHub chunk so
   * the first Tools tap rarely waits on fetch/parse. Skipped on
   * Save-Data connections; intent preload on the Tools act itself
   * covers the tap-first path. Chunk carries no document data. */
  useEffect(() => {
    if (loadState !== "ready" || lockedPrivate) return;
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;
    let idleId: number | null = null;
    let timerId: number | null = null;
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(() => preloadToolsHub(), {
        timeout: 4000,
      });
    } else {
      timerId = window.setTimeout(preloadToolsHub, 2500);
    }
    return () => {
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [loadState, lockedPrivate]);

  /* Sheet caret rule (BUILD-PAPER §3.4): a sheet may not cover the
   * caret line. When a dock/peek sheet opens, glide the caret line
   * into the visible band above the sheet (top ~30% of the editor
   * pane) before the sheet settles. Pure Focus never opens sheets,
   * and closing a sheet never scrolls. */
  const sheetOpenForCaret =
    toolTab !== null || moreOpen || wordLabOpen || toolsHubOpen;
  const sheetWasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = sheetWasOpenRef.current;
    sheetWasOpenRef.current = sheetOpenForCaret;
    if (!sheetOpenForCaret || wasOpen || pureFocusRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      editorRef.current?.scrollCursorToFraction(
        0.3,
        reducedMotionRef.current ? "auto" : "smooth",
      );
    });
    return () => window.cancelAnimationFrame(raf);
  }, [sheetOpenForCaret]);

  useEffect(() => {
    mountedRef.current = true;
    // Reopening the same document cancels its pending leave-lock.
    cancelDeferredLock(privateSession, documentId);
    return () => {
      mountedRef.current = false;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (saveRetryTimerRef.current !== null) {
        window.clearTimeout(saveRetryTimerRef.current);
      }
      if (analysisTimerRef.current !== null) {
        window.clearTimeout(analysisTimerRef.current);
      }
      if (chromeTimerRef.current !== null) {
        window.clearTimeout(chromeTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (goalPersistTimerRef.current !== null) {
        window.clearTimeout(goalPersistTimerRef.current);
        goalPersistTimerRef.current = null;
      }
      // Flush any debounced writing-goal history before leaving;
      // private documents never persist it (plaintext store).
      if (!isPrivateRef.current && writingGoalsLoadedRef.current) {
        saveWritingGoals(
          writingGoalsStorage(),
          documentId,
          writingGoalsRef.current,
        );
      }
      // Leaving the canvas (back, rapid doc switch — keyed by
      // documentId) flushes any pending autosave instead of dropping
      // the debounce timer with unsaved text, and locks a private
      // document instead of leaving it unlocked in the app session
      // until the idle timeout. prepareSave captures the passphrase
      // synchronously inside flushSave, so the deferred lock cannot
      // strand the in-flight encrypted save.
      void flushSaveRef.current?.();
      if (isPrivateRef.current) {
        scheduleDeferredLock(privateSession, documentId, () =>
          privateSession.lock(documentId),
        );
      }
    };
    // Mount-once: documentId is fixed for this instance (keyed by App)
    // and privateSession is app-stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSaveStateBoth = useCallback((state: SaveState) => {
    saveStateRef.current = state;
    if (mountedRef.current) setSaveState(state);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  /* ---------- Writing goals (daily/session, device-local) ---------- */

  const applyWritingGoals = useCallback(
    (next: WritingGoals, persist: "now" | "debounced" | "never") => {
      writingGoalsRef.current = next;
      if (mountedRef.current) setWritingGoals(next);
      // Plaintext store: never write history for a private document.
      if (persist === "never" || isPrivateRef.current) return;
      if (persist === "now") {
        if (goalPersistTimerRef.current !== null) {
          window.clearTimeout(goalPersistTimerRef.current);
          goalPersistTimerRef.current = null;
        }
        saveWritingGoals(writingGoalsStorage(), documentId, next);
        return;
      }
      if (goalPersistTimerRef.current !== null) {
        window.clearTimeout(goalPersistTimerRef.current);
      }
      goalPersistTimerRef.current = window.setTimeout(() => {
        goalPersistTimerRef.current = null;
        if (!isPrivateRef.current) {
          saveWritingGoals(
            writingGoalsStorage(),
            documentId,
            writingGoalsRef.current,
          );
        }
      }, 800);
    },
    [documentId],
  );

  /* ---------- Analysis (debounced, race-guarded, private-gated) ---------- */

  const canAnalyzeNow = useCallback(
    () => privateGates(isPrivateRef.current, analysisOptedInRef.current).canAnalyze,
    [],
  );

  const runAnalysis = useCallback(
    async (text: string) => {
      if (!canAnalyzeNow()) return;
      const seq = ++analysisSeqRef.current;
      try {
        const result = await analyzeTextM1(text, {
          strictness: strictnessRef.current,
          // Slang seed under taught overrides (G-D2): seed words are
          // known to analysis instead of reading "estimated".
          overrides: analysisOverrides(overridesRef.current),
        });
        if (seq === analysisSeqRef.current && mountedRef.current) {
          setAnalysis(result);
          setAnalysisError(null);
        }
      } catch (error) {
        if (seq === analysisSeqRef.current && mountedRef.current) {
          setAnalysisError(errorMessage(error));
        }
      }
    },
    [canAnalyzeNow],
  );

  const scheduleAnalysis = useCallback(() => {
    if (!canAnalyzeNow()) return;
    if (analysisTimerRef.current !== null) {
      window.clearTimeout(analysisTimerRef.current);
    }
    analysisTimerRef.current = window.setTimeout(() => {
      analysisTimerRef.current = null;
      void runAnalysis(bodyTextRef.current);
    }, analysisDebounceMs(bodyTextRef.current.length));
  }, [canAnalyzeNow, runAnalysis]);

  // Strictness / override changes re-analyze so rhyme families update.
  const analysisInputsReadyRef = useRef(false);
  useEffect(() => {
    if (!analysisInputsReadyRef.current) {
      analysisInputsReadyRef.current = true;
      return;
    }
    scheduleAnalysis();
  }, [overrides, scheduleAnalysis, strictness]);

  const handleStrictnessChange = useCallback((value: number) => {
    setStrictness(value);
    try {
      window.localStorage.setItem(STRICTNESS_STORAGE_KEY, String(value));
    } catch {
      // Non-fatal: strictness just won't persist.
    }
  }, []);

  /* ---------- Autosave (session-guarded, full metadata) ---------- */

  const currentFields = useCallback(
    () => ({
      id: documentId,
      title: titleRef.current,
      bodyJson: bodyJsonRef.current,
      bodyText: bodyTextRef.current,
      docType: docTypeRef.current,
      metadata: isPrivateRef.current
        ? { ...metadataRef.current, private: true }
        : metadataRef.current,
    }),
    [documentId],
  );

  /**
   * Saves until the on-screen content matches what is stored. Private
   * documents go through prepareSave (re-encrypt; locked = refusal,
   * nothing written). Metadata is always the full current object.
   * Returns false only when a save attempt failed (content stays dirty).
   */
  const flushSave = useCallback(async (): Promise<boolean> => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (saveRetryTimerRef.current !== null) {
      window.clearTimeout(saveRetryTimerRef.current);
      saveRetryTimerRef.current = null;
    }
    if (inFlightSaveRef.current) {
      const ok = await inFlightSaveRef.current;
      if (!ok) return false;
      return dirtyRef.current ? flushSave() : true;
    }
    if (!dirtyRef.current) return saveStateRef.current !== "error";

    const snapshot = {
      ...currentFields(),
      metadataJson: JSON.stringify(metadataRef.current),
    };
    const epoch = saveEpochRef.current;
    setSaveStateBoth("saving");

    const promise = (async (): Promise<boolean> => {
      try {
        const payload = await prepareSave(snapshot, privateSession);
        const saved = await saveDocument(payload);
        storedRef.current = saved;
        saveFailuresRef.current = 0;
        if (epoch !== saveEpochRef.current) {
          // Locked while this save was in flight. The ciphertext is
          // stored; do not touch dirty/save UI over the locked screen
          // (or over a fresh unlock's edits).
          if (mountedRef.current && lockedPrivateRef.current) {
            setLockNotice("Locked. Your last changes were saved.");
          }
          return true;
        }
        if (mountedRef.current) {
          setLastSavedAt(saved.updatedAt);
          setSaveError(null);
        }
        const stillCurrent =
          titleRef.current === snapshot.title &&
          bodyJsonRef.current === snapshot.bodyJson &&
          bodyTextRef.current === snapshot.bodyText &&
          JSON.stringify(metadataRef.current) === snapshot.metadataJson;
        if (stillCurrent) {
          dirtyRef.current = false;
          setSaveStateBoth("saved");
        } else {
          setSaveStateBoth("unsaved");
        }
        return true;
      } catch (error) {
        if (epoch !== saveEpochRef.current) {
          // Locked mid-save and the save failed: plaintext is already
          // dropped, so there is nothing safe to retry from here.
          if (mountedRef.current && lockedPrivateRef.current) {
            setLockNotice(
              "Locked. Changes since the last save could not be saved — the stored entry is unchanged.",
            );
          }
          return false;
        }
        if (mountedRef.current) setSaveError(errorMessage(error));
        setSaveStateBoth("error");
        // Bounded automatic retry (canvasWiring.saveRetryDelayMs):
        // transient store/bridge failures heal without Jane tapping
        // retry; a locked-private refusal is never retried.
        const delay = isRetryableSaveError(error)
          ? saveRetryDelayMs(saveFailuresRef.current)
          : null;
        if (delay !== null && dirtyRef.current && mountedRef.current) {
          saveFailuresRef.current += 1;
          saveRetryTimerRef.current = window.setTimeout(() => {
            saveRetryTimerRef.current = null;
            void flushSaveRef.current?.();
          }, delay);
        }
        return false;
      }
    })();

    inFlightSaveRef.current = promise;
    const ok = await promise;
    if (inFlightSaveRef.current === promise) inFlightSaveRef.current = null;
    if (ok && dirtyRef.current) return flushSave();
    return ok;
  }, [currentFields, privateSession, setSaveStateBoth]);

  useEffect(() => {
    flushSaveRef.current = flushSave;
  }, [flushSave]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    // A fresh edit restarts the retry backoff; the debounce below
    // supersedes any pending retry timer.
    saveFailuresRef.current = 0;
    if (saveRetryTimerRef.current !== null) {
      window.clearTimeout(saveRetryTimerRef.current);
      saveRetryTimerRef.current = null;
    }
    if (saveStateRef.current !== "saving") setSaveStateBoth("unsaved");
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [flushSave, setSaveStateBoth]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void flushSave();
    };
    const onPageHide = () => {
      void flushSave();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [flushSave]);

  /** Metadata edit: full object, persisted promptly (WIRING §4). */
  const updateMetadata = useCallback(
    (next: DocumentMetadataV3, immediate = false) => {
      if (isPrivateRef.current) privateSession.touch(documentId);
      metadataRef.current = next;
      setMetadata(next);
      if (immediate) {
        dirtyRef.current = true;
        void flushSave();
      } else {
        scheduleSave();
      }
    },
    [documentId, flushSave, privateSession, scheduleSave],
  );

  /* ---------- Load / unlock / lock ---------- */

  const adoptDocument = useCallback(
    (fields: {
      title: string;
      bodyJson: string;
      bodyText: string;
      metadata: DocumentMetadataV3 | DocumentMetadata;
    }) => {
      let text = fields.bodyText;
      if (!text && fields.bodyJson) {
        try {
          text = docJsonToText(fields.bodyJson);
        } catch {
          text = "";
        }
      }
      titleRef.current = fields.title;
      bodyJsonRef.current = fields.bodyJson;
      bodyTextRef.current = text;
      metadataRef.current = cleanMetadata(fields.metadata);
      dirtyRef.current = false;
      setTitle(fields.title);
      setMetadata(metadataRef.current);
      setBodyText(text);
      setInitialBodyJson(fields.bodyJson);
      setEditorNonce((nonce) => nonce + 1);
      const nextSections = readSections(fields.bodyJson);
      setSections(nextSections);
      setActiveSectionId(nextSections[0]?.id ?? null);
      const stats = countTextStats(text);
      setTextStats(stats);
      // Daily-goal baseline resets on adopt (load/unlock/restore):
      // adopting existing text is not writing it today. The session
      // baseline is set once per canvas visit.
      lastCountedWordsRef.current = stats.wordCount;
      if (sessionStartWordsRef.current === null) {
        sessionStartWordsRef.current = stats.wordCount;
        setSessionStartWords(stats.wordCount);
      }
      setSaveError(null);
      setSaveStateBoth("saved");
      lockedPrivateRef.current = false;
      setLockedPrivate(false);
      setLoadState("ready");
      void runAnalysis(text);
    },
    [runAnalysis, setSaveStateBoth],
  );

  useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    setLoadError(null);
    loadDocument(documentId)
      .then(async (doc) => {
        if (cancelled) return;
        storedRef.current = doc;
        createdAtRef.current = doc.createdAt;
        docTypeRef.current = doc.docType;
        setDocType(doc.docType);
        const priv = isPrivateDocument(doc);
        isPrivateRef.current = priv;
        setIsPrivate(priv);
        if (!writingGoalsLoadedRef.current) {
          writingGoalsLoadedRef.current = true;
          if (priv) {
            // Plaintext activity history must not sit beside an
            // encrypted document (e.g. made private elsewhere).
            clearWritingGoals(writingGoalsStorage(), documentId);
            writingGoalsRef.current = EMPTY_WRITING_GOALS;
            setWritingGoals(EMPTY_WRITING_GOALS);
          } else {
            const loaded = loadWritingGoals(
              writingGoalsStorage(),
              documentId,
            );
            writingGoalsRef.current = loaded;
            setWritingGoals(loaded);
          }
        }
        setLastSavedAt(doc.updatedAt);
        const opened = await prepareOpen(doc, { session: privateSession });
        if (cancelled) return;
        if (opened.status === "locked") {
          lockedPrivateRef.current = true;
          setLockedPrivate(true);
          setLoadState("ready");
          return;
        }
        adoptDocument({
          title: opened.document.title,
          bodyJson: opened.document.bodyJson,
          bodyText: opened.document.bodyText,
          metadata: opened.document.metadata,
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          isNotFound(error)
            ? "This document no longer exists. It may have been deleted."
            : errorMessage(error),
        );
        setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [adoptDocument, documentId, loadNonce, privateSession]);

  const handleUnlock = useCallback(async () => {
    const stored = storedRef.current;
    if (!stored || unlockBusy) return;
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      const opened = await prepareOpen(stored, {
        passphrase,
        session: privateSession,
      });
      setPassphrase("");
      if (opened.status === "locked") {
        setUnlockError("Enter your passphrase to unlock this entry.");
        return;
      }
      setLockNotice(null);
      adoptDocument({
        title: opened.document.title,
        bodyJson: opened.document.bodyJson,
        bodyText: opened.document.bodyText,
        metadata: opened.document.metadata,
      });
    } catch (error) {
      setPassphrase("");
      setUnlockError(errorMessage(error));
    } finally {
      setUnlockBusy(false);
    }
  }, [adoptDocument, passphrase, privateSession, unlockBusy]);

  /* Compile sheet modal contract (L3): shared focus trap + restore,
   * Escape closes exactly this sheet. Closing mid-build is refused so
   * a share never lands after dismissal; closing drops the in-memory
   * plaintext document and the title/author/subtitle inputs. */
  const closeCompile = useCallback(() => {
    if (compileBusy) return;
    setCompileSheet(null);
    setCompileError(null);
    setCompileTitle("");
    setCompileAuthor("");
    setCompileSubtitle("");
  }, [compileBusy]);
  useDialogFocusTrap({
    active: compileSheet !== null,
    containerRef: compileSheetRef,
    onEscape: closeCompile,
    initialFocusRef: compileCloseRef,
  });

  // Locking (manual / auto / App background lockAll / leave) drops
  // every plaintext reference on screen — body, title, metadata,
  // analysis, drawer data (snapshots/clips/entities), Word Lab seed,
  // details inputs, saved DOM selection, toast — not just the editor
  // body (lane G3 audit: several of these survived a lock before).
  useEffect(() => {
    const unsubscribe = privateSession.subscribe((event) => {
      if (event.id !== documentId || !isPrivateRef.current) return;
      const hadUnsaved = dirtyRef.current;
      const saveInFlight = inFlightSaveRef.current !== null;
      saveEpochRef.current += 1;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (saveRetryTimerRef.current !== null) {
        window.clearTimeout(saveRetryTimerRef.current);
        saveRetryTimerRef.current = null;
      }
      if (analysisTimerRef.current !== null) {
        window.clearTimeout(analysisTimerRef.current);
        analysisTimerRef.current = null;
      }
      titleRef.current = "";
      bodyJsonRef.current = "";
      bodyTextRef.current = "";
      metadataRef.current = {};
      dirtyRef.current = false;
      analysisSeqRef.current += 1;
      savedRangeRef.current = null;
      setTitle("");
      setMetadata({});
      setBodyText("");
      setTextStats({ wordCount: 0, nonEmptyLineCount: 0 });
      setInitialBodyJson(null);
      setAnalysis(null);
      setAnalysisError(null);
      setSections([]);
      setActiveSectionId(null);
      setRailSelectedId(null);
      setRailMenu(null);
      setSnapshots([]);
      setClips([]);
      setEntities([]);
      setToolTab(null);
      // Tools hub holds documentText: close it so no plaintext
      // surface survives the lock.
      setToolsHubOpen(false);
      setMoreOpen(false);
      pureFocusRef.current = false;
      setPureFocus(false);
      setWordLabOpen(false);
      setWordLabSeed("");
      setSearchOpen(false);
      setPaletteOpen(false);
      setPresenting(false);
      // Reader Mode deliberately stays open: with lockedPrivate set
      // and plaintext refs dropped, buildReaderInput hands it the
      // locked input (no title/body), so it shows its locked state
      // instead of vanishing or keeping readable text on screen.
      setExportMenuOpen(false);
      setPendingExport(null);
      // Compile sheet holds cleared plaintext in memory: drop it and
      // its inputs on lock, like every other plaintext reference.
      setCompileSheet(null);
      setCompileError(null);
      setCompileTitle("");
      setCompileAuthor("");
      setCompileSubtitle("");
      setCompileOpening(false);
      setMicState(null);
      setToast(null);
      setTagsInput("");
      setFolderInput("");
      setBpmInput("");
      setKeyInput("");
      setTimeSigInput("");
      setDetailsError(null);
      analysisOptedInRef.current = false;
      setAnalysisOptedIn(false);
      setPassphrase("");
      setNewPassphrase("");
      setConfirmPassphrase("");
      setPrivacyError(null);
      setCleanupConfirm(false);
      setRemovePrivacyConfirm(false);
      setTakeMigrationProgress(null);
      setTakePrivacyNotice(null);
      setRemovePrivacyTakeCount(null);
      setRemovePrivacyBeatState(null);
      setCleanupCounts(null);
      setLockNotice(
        saveInFlight
          ? "Locked. Saving your last changes…"
          : hadUnsaved
            ? "Locked. Changes since the last save were not kept — the stored entry is unchanged."
            : "Locked. Enter your passphrase to keep writing.",
      );
      lockedPrivateRef.current = true;
      setLockedPrivate(true);
      setSaveStateBoth("saved");
      setSaveError(null);
    });
    return unsubscribe;
  }, [documentId, privateSession, setSaveStateBoth]);

  const lockNow = useCallback(async () => {
    const ok = await flushSave();
    if (!ok) {
      // Locking now would drop the unsaved plaintext. Stay unlocked
      // with the save error visible; autosave keeps retrying.
      showToast(
        "Couldn’t save, so this entry was not locked. Your text is still here — locking will work once saving does.",
      );
      return;
    }
    privateSession.lock(documentId);
  }, [documentId, flushSave, privateSession, showToast]);

  // Pronunciation overrides feed analysis; a failure here only means
  // analysis runs without them (Word Lab surfaces its own errors).
  useEffect(() => {
    let cancelled = false;
    listOverridesM1()
      .then((loaded) => {
        if (!cancelled) setOverrides(loaded);
      })
      .catch(() => {
        // Bridge without overrides yet; analysis stays honest-estimated.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- Navigation ---------- */

  const openReader = useCallback(() => {
    readerReturnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setExportMenuOpen(false);
    setPaletteOpen(false);
    readerOpenRef.current = true;
    setReaderOpen(true);
  }, []);

  const closeReader = useCallback(() => {
    readerOpenRef.current = false;
    setReaderOpen(false);
    const target = readerReturnFocusRef.current;
    readerReturnFocusRef.current = null;
    if (target && target.isConnected) {
      window.requestAnimationFrame(() => target.focus());
    }
  }, []);

  const handleBack = useCallback(async () => {
    // Back exits Reader Mode first, then Pure Focus — neither may
    // trap the user, and leaving the document is a later press.
    if (readerOpenRef.current) {
      closeReader();
      return;
    }
    if (pureFocusRef.current) {
      pureFocusRef.current = false;
      setPureFocus(false);
      return;
    }
    // Back closes the compile sheet before leaving the document;
    // mid-build it is consumed without closing (share in flight).
    if (compileSheet !== null) {
      closeCompile();
      return;
    }
    // Double back-press / back during an in-flight flush must not
    // navigate twice; the first press owns the flush-then-leave.
    if (leavingRef.current) return;
    leavingRef.current = true;
    const ok = await flushSave();
    if (ok) {
      onBack();
    } else {
      leavingRef.current = false;
      if (mountedRef.current) setShowLeavePrompt(true);
    }
  }, [closeCompile, closeReader, compileSheet, flushSave, onBack]);

  useEffect(() => {
    registerBackHandler(handleBack);
    return () => registerBackHandler(null);
  }, [handleBack, registerBackHandler]);

  const retrySaveAndLeave = useCallback(async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setShowLeavePrompt(false);
    const ok = await flushSave();
    if (ok) {
      onBack();
    } else {
      leavingRef.current = false;
      if (mountedRef.current) setShowLeavePrompt(true);
    }
  }, [flushSave, onBack]);

  /* ---------- Auto-hiding chrome ----------
   * Opacity only (layout never shifts under the cursor), fades after
   * a typing pause, returns on tap or scroll. Reduced-motion users
   * keep their chrome: no auto-hide at all. */

  const showChrome = useCallback(() => {
    if (chromeTimerRef.current !== null) {
      window.clearTimeout(chromeTimerRef.current);
      chromeTimerRef.current = null;
    }
    setChromeHidden(false);
  }, []);

  const scheduleChromeHide = useCallback(() => {
    // 1.2.1 (Jane device bug): chrome auto-hide in the NORMAL canvas
    // looked exactly like Pure Focus forcing itself open — 1.2s
    // after typing every control vanished, and after exiting Pure
    // Focus the next keystroke hid them again, so exit never stuck.
    // Auto-hide now belongs to stage-light Focus Mode only, where
    // the writer explicitly asked for a quieter page. Normal canvas
    // chrome stays put; Pure Focus hides chrome via its own class.
    if (
      !shouldAutoHideChrome({
        focusMode: focusModeRef.current,
        pureFocus: pureFocusRef.current,
        toolsOpen: toolsOpenRef.current,
        reducedMotion: reducedMotionRef.current,
      })
    ) {
      return;
    }
    if (chromeTimerRef.current !== null) {
      window.clearTimeout(chromeTimerRef.current);
    }
    chromeTimerRef.current = window.setTimeout(() => {
      chromeTimerRef.current = null;
      if (!toolsOpenRef.current && mountedRef.current) {
        setChromeHidden(true);
      }
    }, CHROME_HIDE_DELAY_MS);
  }, []);

  useEffect(() => {
    focusModeRef.current = focusMode;
    if (!focusMode) showChrome();
  }, [focusMode, showChrome]);

  /* ---------- Editing ---------- */

  const touchPrivate = useCallback(() => {
    if (isPrivateRef.current) privateSession.touch(documentId);
  }, [documentId, privateSession]);

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value);
      titleRef.current = value;
      touchPrivate();
      scheduleSave();
    },
    [scheduleSave, touchPrivate],
  );

  const handleEditorChange = useCallback(
    (
      bodyJson: string,
      text: string,
      nextSections?: SectionInfo[],
      stats?: TextStats,
    ) => {
      if (bodyJson === bodyJsonRef.current && text === bodyTextRef.current) {
        return;
      }
      bodyJsonRef.current = bodyJson;
      bodyTextRef.current = text;
      setBodyText(text);
      if (stats) {
        setTextStats(stats);
        // Daily-goal history: net word delta from editing only
        // (typing/paste/insert/undo), never for private documents
        // (plaintext store) and never on adopt/restore/import,
        // which reset the baseline instead of recording.
        const baseline = lastCountedWordsRef.current;
        lastCountedWordsRef.current = stats.wordCount;
        if (baseline !== null && !isPrivateRef.current) {
          const next = recordWritingGoalsDelta(
            writingGoalsRef.current,
            stats.wordCount - baseline,
            Date.now(),
          );
          if (next !== writingGoalsRef.current) {
            applyWritingGoals(next, "debounced");
          }
        }
      }
      const sections = nextSections ?? readSections(bodyJson);
      // Typing inside a section yields identical section info; keep
      // the previous array so the rail does not re-render per key.
      setSections((prev) => (sectionsEqual(prev, sections) ? prev : sections));
      touchPrivate();
      scheduleSave();
      scheduleAnalysis();
      scheduleChromeHide();
      // Cursor camera tracking lives in the editor (band in normal
      // canvas, typewriter in Pure Focus) so typing, selection
      // moves, and keyboard resizes all keep the spot in frame.
    },
    [
      applyWritingGoals,
      scheduleAnalysis,
      scheduleChromeHide,
      scheduleSave,
      touchPrivate,
    ],
  );

  /** Replace the whole body (restore / reorder) via editor remount. */
  const applyBody = useCallback(
    (nextTitle: string, bodyJson: string, text: string) => {
      titleRef.current = nextTitle;
      bodyJsonRef.current = bodyJson;
      bodyTextRef.current = text;
      setTitle(nextTitle);
      setBodyText(text);
      const stats = countTextStats(text);
      setTextStats(stats);
      // Restore/import/reorder is not today's writing: reset the
      // daily-goal baseline without recording a delta.
      lastCountedWordsRef.current = stats.wordCount;
      setInitialBodyJson(bodyJson);
      setEditorNonce((nonce) => nonce + 1);
      setSections(readSections(bodyJson));
      touchPrivate();
      scheduleSave();
      scheduleAnalysis();
    },
    [scheduleAnalysis, scheduleSave, touchPrivate],
  );

  // Reuse the previous array when groups are unchanged so the editor
  // does not re-decorate the whole document after every analysis.
  const rhymeGroupsRef = useRef<(number | null)[]>([]);
  const rhymeGroups = useMemo<(number | null)[]>(() => {
    const next =
      analysis && gates.canAnalyze && settings.rhymeHighlights
        ? analysis.lines.map((line) =>
            line.rhymeGroup >= 0 ? line.rhymeGroup : null,
          )
        : [];
    if (rhymeGroupsEqual(rhymeGroupsRef.current, next)) {
      return rhymeGroupsRef.current;
    }
    rhymeGroupsRef.current = next;
    return next;
  }, [analysis, gates.canAnalyze, settings.rhymeHighlights]);

  const jumpToSection = useCallback((id: string) => {
    setActiveSectionId(id);
    editorRef.current?.scrollToSection(id);
  }, []);

  /**
   * Remember the editor selection before a sheet/palette takes focus.
   * Only clip capture still needs the DOM range (it reads the selected
   * text); insert-at-cursor goes through the editor handle, whose
   * ProseMirror-state selection survives focus moving to a sheet.
   */
  const captureEditorSelection = useCallback(() => {
    const selection = window.getSelection();
    if (
      selection &&
      selection.rangeCount > 0 &&
      editorWrapRef.current?.contains(selection.anchorNode)
    ) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    }
  }, []);

  /**
   * Insert text at the editor cursor via the editor handle (C3;
   * replaces the execCommand hack). Returns false when the editor is
   * unmounted or the text is empty, so callers keep the honest copy
   * fallback. A successful insert fires onChange, so autosave and
   * analysis follow exactly as for typed text.
   */
  const insertTextAtCursor = useCallback((text: string): boolean => {
    try {
      return editorRef.current?.insertTextAtCursor(text) ?? false;
    } catch {
      return false;
    }
  }, []);

  /**
   * Cursor-tracked active section (C3): the editor reports the section
   * containing the selection anchor on mount and on every change, so
   * the PerformanceStrip take pin follows the cursor instead of the
   * last jump. A null report (sectionless doc) keeps the old pin.
   */
  const handleCursorSectionChange = useCallback(
    (sectionId: string | null) => {
      if (!sectionId) return;
      setActiveSectionId((prev) => (prev === sectionId ? prev : sectionId));
    },
    [],
  );

  /* ---------- Pure Focus Mode ---------- */

  const exitPureFocus = useCallback(() => {
    pureFocusRef.current = false;
    setPureFocus(false);
    // Exit sticks: cancel any pending chrome-hide and show chrome.
    showChrome();
  }, [showChrome]);

  const enterPureFocus = useCallback(() => {
    // Close every sheet/menu first: Pure Focus is only the page.
    setToolTab(null);
    setToolsHubOpen(false);
    setMoreOpen(false);
    setPaletteOpen(false);
    setSearchOpen(false);
    setExportMenuOpen(false);
    setWordLabOpen(false);
    setPresenting(false);
    pureStartRef.current = Date.now();
    pureWordsAtStartRef.current = countTextStats(
      bodyTextRef.current,
    ).wordCount;
    setPureElapsedMs(0);
    pureFocusRef.current = true;
    setPureFocus(true);
    // Clean slate: no stale chrome-hide timer or hidden state may
    // leak into (or out of) Pure Focus.
    showChrome();
    window.requestAnimationFrame(() => {
      const height = editorWrapRef.current?.clientHeight ?? 0;
      editorRef.current?.scrollCursorToFraction(
        typewriterFraction(height),
        reducedMotionRef.current ? "auto" : "smooth",
      );
    });
  }, [showChrome]);

  // Session timer: 1s tick only while Pure Focus is on.
  useEffect(() => {
    if (!pureFocus) return;
    const timer = window.setInterval(() => {
      setPureElapsedMs(Date.now() - pureStartRef.current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pureFocus]);

  // Escape always exits Pure Focus (hardware back does too, above).
  useEffect(() => {
    if (!pureFocus) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") exitPureFocus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [exitPureFocus, pureFocus]);

  /* ---------- Tools drawer data ---------- */

  const refreshSnapshots = useCallback(() => {
    setSnapshots(
      privateGates(isPrivateRef.current, false).canSnapshot
        ? snapshotStoreRef.current.list(documentId)
        : [],
    );
  }, [documentId]);

  const refreshClips = useCallback(() => {
    setClips(clipboardStoreRef.current.list());
  }, []);

  const refreshIdeas = useCallback(() => {
    if (inboxStoreRef.current) {
      setIdeas(inboxStoreRef.current.list("all"));
    }
  }, []);

  const refreshEntities = useCallback(() => {
    setEntities(
      isPrivateRef.current
        ? []
        : entityStoreRef.current.loadForDocument(documentId),
    );
  }, [documentId]);

  /**
   * Counts of this document's pre-privatization plaintext (snapshots /
   * clips captured from it / people & places), read directly from the
   * stores even for private docs — the gated refreshers above hide
   * those lists, but the cleanup action must know what exists. Counts
   * only; no plaintext is rendered from this.
   */
  const refreshCleanupCounts = useCallback(() => {
    let counts = { snapshots: 0, clips: 0, entities: 0 };
    try {
      const plan = planPlaintextCleanup(
        documentId,
        snapshotStoreRef.current.list(documentId),
        clipboardStoreRef.current.list(),
        entityStoreRef.current.loadForDocument(documentId),
      );
      counts = {
        snapshots: plan.snapshotIds.length,
        clips: plan.clipIds.length,
        entities: plan.entityIds.length,
      };
    } catch {
      // Store unavailable: counts stay zero and the delete action
      // re-plans from live lists before touching anything.
    }
    setCleanupCounts(counts);
    return counts;
  }, [documentId]);

  const openTool = useCallback(
    (tab: ToolTab) => {
      captureEditorSelection();
      setExportMenuOpen(false);
      // Every open starts docked; full is an explicit resize only.
      setSheetDetent("dock");
      setToolTab(tab);
      if (tab === "history") refreshSnapshots();
      if (tab === "inbox") refreshIdeas();
      if (tab === "clips") refreshClips();
      if (tab === "entities" || tab === "board") refreshEntities();
      if (tab === "details") {
        const meta = metadataRef.current;
        setTagsInput((meta.tags ?? []).join(", "));
        setFolderInput(meta.folder ?? "");
        setBpmInput(meta.bpm !== undefined ? String(meta.bpm) : "");
        setKeyInput(meta.key ?? "");
        setTimeSigInput(meta.timeSignature ?? "");
        setDailyGoalInput(
          writingGoalsRef.current.dailyGoalWords !== null
            ? String(writingGoalsRef.current.dailyGoalWords)
            : "",
        );
        setSessionGoalInput(
          writingGoalsRef.current.sessionGoalWords !== null
            ? String(writingGoalsRef.current.sessionGoalWords)
            : "",
        );
        setDetailsError(null);
        setPrivacyError(null);
        setCleanupConfirm(false);
        // A stale armed confirm must not survive reopening Details;
        // the palette handler re-arms after opening, deliberately.
        setRemovePrivacyConfirm(false);
        refreshCleanupCounts();
      }
    },
    [
      captureEditorSelection,
      refreshCleanupCounts,
      refreshClips,
      refreshEntities,
      refreshIdeas,
      refreshSnapshots,
    ],
  );

  const openTools = useCallback(() => {
    openTool(
      toolTab ??
        (docTypeRef.current === "screenplay"
          ? "screenplay"
          : docTypeRef.current === "song"
            ? "flow"
            : "board"),
    );
  }, [openTool, toolTab]);

  const availableTabs = TOOL_TABS.filter((tab) => {
    // Perform stays song/poem; the prose types get Voice notes.
    if (tab.id === "perform") return docType === "song" || docType === "poem";
    if (tab.id === "voice") return docType !== "song" && docType !== "poem";
    if (tab.id === "screenplay") return docType === "screenplay";
    return true;
  });

  /* Mic permission state (G1): read (never prompt) when an audio tab
   * opens and when the app regains focus — e.g. returning from the
   * system Settings page the permanently-denied banner sends Jane
   * to. A failed read leaves micState null: no banner, and the
   * recorder's own error copy stays the honest surface. */
  const audioTabOpen = toolTab === "perform" || toolTab === "voice";
  useEffect(() => {
    if (!audioTabOpen) return;
    let cancelled = false;
    const refresh = () => {
      micPermissionState()
        .then((result) => {
          if (!cancelled && mountedRef.current) setMicState(result);
        })
        .catch(() => {
          if (!cancelled && mountedRef.current) setMicState(null);
        });
    };
    refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [audioTabOpen]);

  const handleOpenAppSettings = useCallback(async () => {
    try {
      const { opened } = await openAppSettings();
      if (!opened) {
        showToast(
          "Couldn't open system settings from here — open Android Settings, then Apps, VersoPad, Permissions, and turn on Microphone.",
        );
      }
    } catch {
      showToast(
        "Couldn't open system settings from here — open Android Settings, then Apps, VersoPad, Permissions, and turn on Microphone.",
      );
    }
  }, [showToast]);

  /* ---------- Word Lab / search ---------- */

  const openWordLab = useCallback(() => {
    captureEditorSelection();
    // Lazy seed chain (lane G3): previously every branch ran, copying
    // and regex-matching the whole bodyText even with a selection.
    const selected = window.getSelection()?.toString().trim() ?? "";
    let seed = selected.match(/[A-Za-z]+(?:'[A-Za-z]+)*/)?.[0] ?? "";
    if (!seed && analysis) {
      for (let i = analysis.lines.length - 1; i >= 0; i--) {
        if (analysis.lines[i].endWord) {
          seed = analysis.lines[i].endWord;
          break;
        }
      }
    }
    if (!seed) seed = lastWordOfText(bodyTextRef.current);
    setWordLabSeed(seed);
    setExportMenuOpen(false);
    setWordLabOpen(true);
  }, [analysis, captureEditorSelection]);

  const handleInsertWord = useCallback(
    (word: string) => {
      // Sheet closes itself; insert on the next frame so focus lands in
      // the editor, not the unmounting sheet.
      window.requestAnimationFrame(() => {
        if (!insertTextAtCursor(word)) {
          void navigator.clipboard
            ?.writeText(word)
            .then(() => showToast(`Copied “${word}” — paste it where you want it.`))
            .catch(() => showToast(`Couldn’t insert “${word}” automatically.`));
        }
      });
    },
    [insertTextAtCursor, showToast],
  );

  const handleFindReplace = useCallback(
    (query: string, replacement: string, all: boolean): number => {
      try {
        return editorRef.current?.findReplace(query, replacement, all) ?? 0;
      } catch {
        return 0;
      }
    },
    [],
  );

  /* ---------- Export / import (session-guarded) ---------- */

  const runExport = useCallback(
    async (format: CanvasExportFormat, mode: "plaintext" | "ciphertext") => {
      if (exportBusy) return;
      setExportBusy(true);
      try {
        const flushed = await flushSave();
        if (!flushed) {
          showToast("Export stopped: the document couldn’t be saved first.");
          return;
        }
        let fields;
        if (isPrivateRef.current && mode === "ciphertext") {
          const stored = storedRef.current;
          if (!stored) throw new Error("Stored entry unavailable.");
          const payload = prepareExport(stored, privateSession, {
            mode: "ciphertext",
          });
          fields = {
            id: payload.id,
            title: payload.title,
            bodyJson: payload.bodyJson,
            bodyText: payload.bodyText,
            docType: docTypeRef.current,
            metadata: payload.metadata,
            createdAt: createdAtRef.current,
            updatedAt: lastSavedAt ?? createdAtRef.current,
          };
        } else if (isPrivateRef.current) {
          const payload = prepareExport(currentFields(), privateSession, {
            mode: "plaintext",
            explicitPlaintextExport: true,
          });
          fields = {
            id: payload.id,
            title: payload.title,
            bodyJson: payload.bodyJson,
            bodyText: payload.bodyText,
            docType: docTypeRef.current,
            metadata: cleanMetadata(payload.metadata),
            createdAt: createdAtRef.current,
            updatedAt: lastSavedAt ?? createdAtRef.current,
          };
        } else {
          fields = {
            ...currentFields(),
            metadata: metadataRef.current,
            createdAt: createdAtRef.current,
            updatedAt: lastSavedAt ?? createdAtRef.current,
          };
        }
        const built = buildExport(format, fields);
        const shared =
          built.kind === "text"
            ? await shareText({
                filename: built.filename,
                mimeType: built.mimeType,
                text: built.text,
              })
            : (
                await shareFile({
                  filename: built.filename,
                  mimeType: built.mimeType,
                  base64: bytesToBase64(built.bytes),
                })
              ).shared;
        showToast(
          shared
            ? mode === "ciphertext"
              ? "Shared ciphertext backup — passphrase still required to read it."
              : `Shared ${built.filename}.`
            : "Sharing was cancelled.",
        );
      } catch (error) {
        showToast(`Export failed: ${errorMessage(error)}`);
      } finally {
        setExportBusy(false);
      }
    },
    [currentFields, exportBusy, flushSave, lastSavedAt, privateSession, showToast],
  );

  /** Menu/palette entry: private plaintext needs explicit confirmation. */
  const requestExport = useCallback(
    (format: CanvasExportFormat) => {
      setExportMenuOpen(false);
      if (isPrivateRef.current) {
        const info = exportFormatsFor(docTypeRef.current).find(
          (entry) => entry.format === format,
        );
        setPendingExport({ format, label: info?.label ?? format });
        return;
      }
      void runExport(format, "plaintext");
    },
    [runExport],
  );

  /* ---------- Compile the open document (L3) ---------- */

  /**
   * Open the compile sheet for the open document, incl. a private
   * entry while unlocked. Gate first (locked refuses honestly), flush
   * so the session plaintext is current, gate again, then
   * prepareExport materializes the cleared plaintext in memory only
   * for preview — the sheet is the explicit-confirmation surface and
   * nothing leaves the device until the Compile tap in buildCompile.
   * The compiler's private refusal is not bypassed: the document it
   * sees is built from the prepareExport payload with private/crypto
   * stripped, never from stored fields.
   */
  const openCompile = useCallback(async () => {
    if (compileOpening || compileBusy || exportBusy) return;
    setExportMenuOpen(false);
    const gate = () =>
      canvasCompileRefusal({
        isPrivate: isPrivateRef.current,
        locked: lockedPrivateRef.current,
        unlocked: privateSession.isUnlocked(documentId),
      });
    const refusal = gate();
    if (refusal) {
      showToast(refusal);
      return;
    }
    setCompileOpening(true);
    try {
      const flushed = await flushSave();
      if (!flushed) {
        showToast("Compile stopped: the document couldn't be saved first.");
        return;
      }
      const refusalAfterFlush = gate();
      if (refusalAfterFlush) {
        showToast(refusalAfterFlush);
        return;
      }
      const payload = prepareExport(currentFields(), privateSession, {
        mode: "plaintext",
        explicitPlaintextExport: true,
      });
      const surface = compileSurfaceForDocType(docTypeRef.current);
      const doc = compileDocumentFromCanvasPayload(
        payload,
        docTypeRef.current,
        createdAtRef.current,
        lastSavedAt ?? createdAtRef.current,
      );
      setCompileTitle(doc.title.trim() || "Untitled");
      setCompileAuthor("");
      setCompileSubtitle("");
      setCompileFormat(surface.formats[0]);
      setCompileError(null);
      setCompileSheet({ doc, surface, isPrivate: isPrivateRef.current });
    } catch (error) {
      showToast(`Couldn't open compile: ${errorMessage(error)}`);
    } finally {
      setCompileOpening(false);
    }
  }, [
    compileBusy,
    compileOpening,
    currentFields,
    documentId,
    exportBusy,
    flushSave,
    lastSavedAt,
    privateSession,
    showToast,
  ]);

  /** Compile preview (contents/breaks); re-parses only on sheet open. */
  const compilePreview = useMemo(() => {
    if (!compileSheet) return null;
    try {
      return {
        plan: planCompiledExport([compileSheet.doc], {
          mode: compileSheet.surface.mode,
        }),
        error: null,
      };
    } catch (error) {
      return { plan: null, error: errorMessage(error) };
    }
  }, [compileSheet]);

  /**
   * The explicit export action. Re-gates and re-runs prepareExport at
   * build time so a lock (or session expiry) since the sheet opened
   * refuses instead of compiling stale plaintext; the fresh payload,
   * not the preview snapshot, is what gets built and shared.
   */
  const buildCompile = useCallback(async () => {
    if (!compileSheet || compileBusy) return;
    const gate = () =>
      canvasCompileRefusal({
        isPrivate: isPrivateRef.current,
        locked: lockedPrivateRef.current,
        unlocked: privateSession.isUnlocked(documentId),
      });
    const refusal = gate();
    if (refusal) {
      setCompileError(refusal);
      return;
    }
    setCompileBusy(true);
    setCompileError(null);
    try {
      const flushed = await flushSave();
      if (!flushed) {
        setCompileError(
          "Compile stopped: the document couldn't be saved first. Nothing was compiled.",
        );
        return;
      }
      const refusalAfterFlush = gate();
      if (refusalAfterFlush) {
        setCompileError(refusalAfterFlush);
        return;
      }
      const payload = prepareExport(currentFields(), privateSession, {
        mode: "plaintext",
        explicitPlaintextExport: true,
      });
      const freshDoc = compileDocumentFromCanvasPayload(
        payload,
        docTypeRef.current,
        createdAtRef.current,
        lastSavedAt ?? createdAtRef.current,
      );
      const file = buildCompiledExport([freshDoc], compileFormat, {
        mode: compileSheet.surface.mode,
        title: compileTitle.trim() || undefined,
        author: compileAuthor.trim() || undefined,
        subtitle: compileSubtitle.trim() || undefined,
      });
      // Last gate before anything leaves the device.
      const refusalBeforeShare = gate();
      if (refusalBeforeShare) {
        setCompileError(refusalBeforeShare);
        return;
      }
      const { shared } = await shareFile({
        filename: file.filename,
        mimeType: file.mimeType,
        base64: bytesToBase64(file.bytes),
      });
      // Locked while the share sheet was up: the lock handler already
      // cleared the sheet — no filename toast over the locked screen.
      if (lockedPrivateRef.current) return;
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
      const wasPrivate = compileSheet.isPrivate;
      setCompileSheet(null);
      setCompileTitle("");
      setCompileAuthor("");
      setCompileSubtitle("");
      showToast(
        `Compiled ${modeLabel} (${compileFormat.toUpperCase()}) — shared ${file.filename}.` +
          (wasPrivate ? " The file is not encrypted." : ""),
      );
    } catch (error) {
      if (!lockedPrivateRef.current) {
        setCompileError(`Compile failed: ${errorMessage(error)}`);
      }
    } finally {
      setCompileBusy(false);
    }
  }, [
    compileAuthor,
    compileBusy,
    compileFormat,
    compileSheet,
    compileSubtitle,
    compileTitle,
    currentFields,
    documentId,
    flushSave,
    lastSavedAt,
    privateSession,
    showToast,
  ]);

  const handleImport = useCallback(async () => {
    setExportMenuOpen(false);
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const outcome = await importFromFile();
      if (!outcome.cancelled) {
        showToast(
          outcome.importedTitles.length === 1
            ? `Imported “${outcome.importedTitles[0]}” — find it in your library.`
            : `Imported ${outcome.importedTitles.length} documents — find them in your library.`,
        );
      }
    } catch (error) {
      showToast(`Import failed: ${errorMessage(error)}`);
    } finally {
      setExportBusy(false);
    }
  }, [exportBusy, showToast]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!exportMenuRef.current?.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [exportMenuOpen]);

  /* ---------- Board / history / clips / entities actions ---------- */

  const handleBoardReorder = useCallback(
    (orderedIds: string[]) => {
      const nextJson = reorderBodyJsonSections(bodyJsonRef.current, orderedIds);
      if (!nextJson) {
        showToast("Couldn’t reorder — the board was out of date. Reopen it and try again.");
        return;
      }
      applyBody(titleRef.current, nextJson, docJsonToText(nextJson));
    },
    [applyBody, showToast],
  );

  const takeSnapshot = useCallback(
    (label?: string, branchName = "main") => {
      snapshotStoreRef.current.create({
        documentId,
        title: titleRef.current,
        bodyJson: bodyJsonRef.current,
        bodyText: bodyTextRef.current,
        docType: docTypeRef.current,
        label,
        branchName,
      });
      refreshSnapshots();
    },
    [documentId, refreshSnapshots],
  );

  const handleRestoreSnapshot = useCallback(
    (summary: SnapshotSummary) => {
      // Safety net first: snapshot the current version on the same
      // branch, then apply the restore payload through autosave.
      takeSnapshot(`Before restore: ${summary.label}`, summary.branchName);
      const payload = snapshotStoreRef.current.restore(documentId, summary.id);
      applyBody(payload.title, payload.bodyJson, payload.bodyText);
      refreshSnapshots();
      showToast(`Restored “${summary.label}”. Your previous version was snapshotted first.`);
    },
    [applyBody, documentId, refreshSnapshots, showToast, takeSnapshot],
  );

  const captureSelectionToClipboard = useCallback(() => {
    if (!privateGates(isPrivateRef.current, false).canCaptureClip) {
      showToast("Clips are stored as plain text, so selection capture is off for private entries.");
      return;
    }
    const selected =
      window.getSelection()?.toString() ||
      savedRangeRef.current?.toString() ||
      "";
    if (!selected.trim()) {
      showToast("Select some text first, then save it to the clipboard.");
      return;
    }
    try {
      clipboardStoreRef.current.add({
        text: selected,
        sourceDocumentId: documentId,
        sourceTitle: titleRef.current || "Untitled",
      });
      refreshClips();
      showToast("Saved to the creative clipboard.");
    } catch (error) {
      showToast(`Couldn’t save clip: ${errorMessage(error)}`);
    }
  }, [documentId, refreshClips, showToast]);

  /**
   * K3: add an inbox idea as a new final section of this document.
   * Private targets are gated off (the panel omits the action and
   * convertIdeaToSectionWithReopen refuses before marking the idea);
   * any insert failure reopens the idea. The section lands through
   * applyBody, so autosave/analysis follow the restore/reorder path.
   */
  const convertIdeaToSection = useCallback(
    (idea: Idea, kind: SectionKind) => {
      const store = inboxStoreRef.current;
      if (!store) throw new Error("The idea inbox isn't available.");
      const payload = convertIdeaToSectionWithReopen(
        store,
        idea.id,
        kind,
        { isPrivate: isPrivateRef.current },
        (section) => {
          const nextJson = appendIdeaSectionToBodyJson(
            bodyJsonRef.current,
            section,
            () =>
              typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : `section-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          );
          if (!nextJson) return false;
          applyBody(titleRef.current, nextJson, docJsonToText(nextJson));
          return true;
        },
      );
      refreshIdeas();
      showToast(
        `Added “${payload.label}” as a ${sectionKindLabel(payload.kind).toLowerCase()} section.`,
      );
    },
    [applyBody, refreshIdeas, showToast],
  );

  const persistEntities = useCallback(
    (next: BoardEntity[]) => {
      setEntities(next);
      if (!entityStoreRef.current.saveForDocument(documentId, next)) {
        showToast("People & places couldn’t be saved — device storage is unavailable or full.");
      }
    },
    [documentId, showToast],
  );

  const entityBadges = useMemo(() => {
    if (!gates.canShowEntityBadges || entities.length === 0) return undefined;
    const cards = buildBoardCards(sections, bodyText);
    const byCard = entitiesByCard(entities, cards, sections, bodyText);
    const badges = new Map<string, string[]>();
    for (const [sectionId, entry] of byCard) {
      const names = [
        ...entry.linked.map((entity) => entity.name),
        ...entry.mentioned
          .filter((entity) => !entry.linked.includes(entity))
          .map((entity) => entity.name),
      ];
      if (names.length > 0) badges.set(sectionId, names);
    }
    return badges;
  }, [bodyText, entities, gates.canShowEntityBadges, sections]);

  const snapshotBranches = useMemo(
    () =>
      gates.canSnapshot
        ? snapshotStoreRef.current.listBranches(documentId)
        : [],
    // Recompute when the snapshot list changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [documentId, gates.canSnapshot, snapshots],
  );

  const snapshotDiffs = useMemo(() => {
    if (!gates.canSnapshot || toolTab !== "history") return undefined;
    const diffs = new Map();
    for (const summary of snapshots) {
      try {
        diffs.set(
          summary.id,
          snapshotStoreRef.current.diffAgainst(documentId, summary.id, bodyText),
        );
      } catch {
        // A vanished snapshot simply shows no diff chip.
      }
    }
    return diffs;
  }, [bodyText, documentId, gates.canSnapshot, snapshots, toolTab]);

  // K3 word-level diffs, gated exactly like diffSummaries: private
  // documents never pass bodyText to the plaintext snapshot store.
  const snapshotWordDiffs = useMemo(() => {
    if (!gates.canSnapshot || toolTab !== "history") return undefined;
    const diffs = new Map();
    for (const summary of snapshots) {
      try {
        diffs.set(
          summary.id,
          snapshotStoreRef.current.wordDiffAgainst(
            documentId,
            summary.id,
            bodyText,
          ),
        );
      } catch {
        // A vanished snapshot simply shows no word diff.
      }
    }
    return diffs;
  }, [bodyText, documentId, gates.canSnapshot, snapshots, toolTab]);

  /* ---------- Screenplay ---------- */

  const screenplayScript = useMemo(() => {
    if (docType !== "screenplay" || toolTab !== "screenplay") return null;
    return fromVersoPadDocument({
      title,
      bodyJson: bodyJsonRef.current,
      bodyText,
      metadata,
    });
    // bodyJsonRef is read when the tab opens / text changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bodyText, docType, metadata, title, toolTab]);

  const jumpToSceneIndex = useCallback(
    (sceneIndex1Based: number) => {
      const sceneSections = sections.filter((s) => s.kind === "scene");
      const target = sceneSections[sceneIndex1Based - 1];
      if (target) {
        setToolTab(null);
        jumpToSection(target.id);
      } else {
        showToast("That scene has no section in the editor yet.");
      }
    },
    [jumpToSection, sections, showToast],
  );

  /* ---------- Command palette ---------- */

  const commands = useMemo<PaletteCommand[]>(() => {
    const base = buildCanvasCommands({
      docType,
      isPrivate,
      gates,
      focusMode,
      sections,
    });
    // Remove privacy is appended here, not in buildCanvasCommands:
    // that context has no unlocked fact, and this command must only
    // be offered for a private entry that is currently unlocked.
    // Running it only opens Details with the confirm armed — the
    // plaintext save still needs the explicit confirm tap there.
    if (
      isPrivate &&
      !lockedPrivate &&
      privateSession.isUnlocked(documentId)
    ) {
      const command = {
        id: "remove-privacy",
        title: "Remove this entry's privacy (store as plain text)",
        category: "Private",
        keywords: ["decrypt unencrypt plain text remove privacy"],
      };
      const lockIndex = base.findIndex((entry) => entry.id === "lock-now");
      if (lockIndex >= 0) base.splice(lockIndex + 1, 0, command);
      else base.push(command);
    }
    return base;
  }, [
    docType,
    documentId,
    focusMode,
    gates,
    isPrivate,
    lockedPrivate,
    privateSession,
    sections,
  ]);

  const runCommand = useCallback(
    (command: PaletteCommand) => {
      const id = command.id;
      if (id.startsWith("tool:")) {
        openTool(id.slice("tool:".length) as ToolTab);
      } else if (id === "compile") {
        void openCompile();
      } else if (id.startsWith("export:")) {
        requestExport(id.slice("export:".length) as CanvasExportFormat);
      } else if (id.startsWith("add-section:")) {
        editorRef.current?.addSection(id.slice("add-section:".length) as SectionKind);
      } else if (id.startsWith("jump:")) {
        jumpToSection(id.slice("jump:".length));
      } else if (id === "word-lab") {
        openWordLab();
      } else if (id === "search") {
        setSearchOpen(true);
      } else if (id === "focus") {
        setFocusMode((on) => !on);
      } else if (id === "pure-focus") {
        enterPureFocus();
      } else if (id === "present") {
        setPresenting(true);
      } else if (id === "reader") {
        openReader();
      } else if (id === "snapshot-now") {
        try {
          takeSnapshot();
          showToast("Snapshot taken.");
        } catch (error) {
          showToast(`Snapshot failed: ${errorMessage(error)}`);
        }
      } else if (id === "capture-clip") {
        captureSelectionToClipboard();
      } else if (
        id === "make-private" ||
        id === "change-passphrase" ||
        id === "cleanup-plaintext" ||
        id === "remove-privacy"
      ) {
        if (
          id === "remove-privacy" &&
          !(isPrivateRef.current && privateSession.isUnlocked(documentId))
        ) {
          // Stale palette entry (locked since it was built): never
          // arm the confirm for a locked or non-private entry.
          showToast(
            "Unlock this private entry before removing its privacy.",
          );
          return;
        }
        openTool("details");
        if (id === "cleanup-plaintext") {
          const counts = refreshCleanupCounts();
          if (counts.snapshots + counts.clips + counts.entities > 0) {
            setCleanupConfirm(true);
          }
        }
        if (id === "remove-privacy") {
          // Arm the inline confirm; the warnings and the explicit
          // confirm tap in Details are still required.
          setRemovePrivacyConfirm(true);
        }
      } else if (id === "lock-now") {
        void lockNow();
      } else if (id === "analyze-private") {
        setAnalysisOptedIn(true);
        analysisOptedInRef.current = true;
        void runAnalysis(bodyTextRef.current);
        showToast("Analysis on for this entry until it locks.");
      } else if (id === "back") {
        void handleBack();
      }
    },
    [
      captureSelectionToClipboard,
      documentId,
      enterPureFocus,
      handleBack,
      jumpToSection,
      lockNow,
      openReader,
      openTool,
      openWordLab,
      privateSession,
      openCompile,
      refreshCleanupCounts,
      requestExport,
      runAnalysis,
      showToast,
      takeSnapshot,
    ],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !readerOpenRef.current) {
        // Sheets that own Escape (palette/Word Lab/search/reader)
        // handle it themselves; the tool sheet and export menu
        // close here.
        setToolTab(null);
        setMoreOpen(false);
        setExportMenuOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        captureEditorSelection();
        setPaletteOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [captureEditorSelection]);

  /* ---------- Details / metadata editor ---------- */

  const applyDetails = useCallback(() => {
    const patch: Record<string, unknown> = {
      tags: parseTagsInput(tagsInput),
      folder: folderInput.trim() ? folderInput.trim() : undefined,
    };
    if (docTypeRef.current === "song" || docTypeRef.current === "poem") {
      if (bpmInput.trim()) {
        const bpm = Number(bpmInput);
        if (!Number.isFinite(bpm) || bpm < 20 || bpm > 400) {
          setDetailsError("BPM must be between 20 and 400.");
          return;
        }
        patch.bpm = Math.round(bpm);
      } else {
        patch.bpm = undefined;
      }
      patch.key = keyInput.trim() ? keyInput.trim() : undefined;
      if (timeSigInput.trim()) {
        if (!/^\d{1,2}\/(1|2|4|8|16|32)$/.test(timeSigInput.trim())) {
          setDetailsError("Time signature must look like 4/4 or 6/8.");
          return;
        }
        patch.timeSignature = timeSigInput.trim();
      } else {
        patch.timeSignature = undefined;
      }
    }
    if (!isPrivateRef.current) {
      const daily = parseWritingGoalInput(dailyGoalInput);
      if (!daily.ok) {
        setDetailsError(`Daily goal: ${daily.error}`);
        return;
      }
      const session = parseWritingGoalInput(sessionGoalInput);
      if (!session.ok) {
        setDetailsError(`Session goal: ${session.error}`);
        return;
      }
      applyWritingGoals(
        {
          ...writingGoalsRef.current,
          dailyGoalWords: daily.goal,
          sessionGoalWords: session.goal,
        },
        "now",
      );
    }
    setDetailsError(null);
    updateMetadata(mergeMetadata(metadataRef.current, patch), true);
    showToast("Details saved.");
  }, [
    applyWritingGoals,
    bpmInput,
    dailyGoalInput,
    folderInput,
    keyInput,
    sessionGoalInput,
    showToast,
    tagsInput,
    timeSigInput,
    updateMetadata,
  ]);

  const handleGoalChange = useCallback(
    (goalWords: number | null) => {
      updateMetadata(
        mergeMetadata(metadataRef.current, {
          goalWords: goalWords ?? undefined,
        }),
        true,
      );
    },
    [updateMetadata],
  );

  /* ---------- Privacy completion (C3) ----------
   * Make-private and change-passphrase go through the session helpers;
   * the payload they return is ciphertext with stored title
   * "Private entry" and is saved immediately. Passphrase fields are
   * cleared after every attempt, like unlock. Weak passphrases warn
   * (assessPassphrase) but do not block. */

  const makePrivate = useCallback(async () => {
    if (privacyBusy || isPrivateRef.current) return;
    const invalid = validatePassphrasePair(newPassphrase, confirmPassphrase);
    if (invalid) {
      setPrivacyError(invalid);
      return;
    }
    setPrivacyBusy(true);
    setPrivacyError(null);
    setTakePrivacyNotice(null);
    try {
      // Load the take store before anything changes: if it cannot
      // load, abort now rather than privatize the document and then
      // discover its existing takes cannot be encrypted.
      const takeStore = await loadTakeStore().catch(() => {
        throw new Error(
          "The voice-take store couldn't be loaded, so this document was not made private. Try again.",
        );
      });
      const beatStore = await loadBeatStore().catch(() => {
        throw new Error(
          "The imported-beat store couldn't be loaded, so this document was not made private. Try again.",
        );
      });
      const flushed = await flushSave();
      if (!flushed) {
        throw new Error(
          "This document couldn't be saved first, so it was not encrypted. Fix the save error and try again.",
        );
      }
      const snapshot = {
        title: titleRef.current,
        bodyJson: bodyJsonRef.current,
        bodyText: bodyTextRef.current,
        metadataJson: JSON.stringify(metadataRef.current),
      };
      const { payload, assessment } = await prepareMakePrivate(
        { ...currentFields(), metadata: metadataRef.current },
        newPassphrase,
        privateSession,
      );
      let saved: VersoDocumentV3;
      try {
        saved = await saveDocument(payload);
      } catch (error) {
        // prepareMakePrivate adopted the plaintext into the session;
        // drop that adoption so a later autosave cannot silently
        // encrypt under a passphrase the user thinks failed. The lock
        // listener ignores this: isPrivateRef is still false, so the
        // on-screen document is untouched.
        privateSession.lock(documentId);
        throw new Error(
          `Encryption worked but saving failed (${errorMessage(error)}). The document is still stored as plain text — try again.`,
        );
      }
      storedRef.current = saved;
      isPrivateRef.current = true;
      setIsPrivate(true);
      // Device-local goal history is plaintext activity data; it
      // does not survive the document going private.
      clearWritingGoals(writingGoalsStorage(), documentId);
      writingGoalsRef.current = EMPTY_WRITING_GOALS;
      setWritingGoals(EMPTY_WRITING_GOALS);
      setDailyGoalInput("");
      setSessionGoalInput("");
      // Analysis plaintext and plaintext-store lists leave the screen;
      // analysis needs a fresh explicit opt-in now.
      analysisOptedInRef.current = false;
      setAnalysisOptedIn(false);
      setAnalysis(null);
      setSnapshots([]);
      setEntities([]);
      setLastSavedAt(saved.updatedAt);
      // Edits typed while encrypting/saving are not in the payload;
      // keep them dirty and let autosave re-encrypt the latest text
      // instead of marking them saved.
      const diverged =
        titleRef.current !== snapshot.title ||
        bodyJsonRef.current !== snapshot.bodyJson ||
        bodyTextRef.current !== snapshot.bodyText ||
        JSON.stringify(metadataRef.current) !== snapshot.metadataJson;
      if (diverged) {
        scheduleSave();
      } else {
        dirtyRef.current = false;
        setSaveStateBoth("saved");
      }
      refreshCleanupCounts();
      // Encrypt takes recorded before privatization (I2). Only now,
      // after the private document save has landed: encrypting them
      // before would strand ciphertext under a passphrase whose
      // document save then failed. A partial/failed migration never
      // claims protection it did not achieve — the notice persists
      // in Details and the strip badges the rest “Not encrypted”.
      const access = privateTakeAccessFor(privateSession, documentId, true);
      const takeOutcome = access
        ? await runLegacyTakeEncryption({
            store: takeStore,
            documentId,
            access,
            context: "make-private",
            onProgress: takeMigrationProgressFor("Encrypting voice takes"),
          })
        : null;
      // The imported beat encrypts beside the takes (I4), under the
      // same ordering and honesty rules.
      const beatOutcome = access
        ? await runBeatEncryption({
            store: beatStore,
            documentId,
            access,
            context: "make-private",
          })
        : null;
      const migrationFailures = [takeOutcome, beatOutcome]
        .filter(
          (outcome) => outcome !== null && outcome.status !== "complete",
        )
        .map((outcome) => outcome?.message)
        .filter((message): message is string => Boolean(message));
      if (migrationFailures.length > 0) {
        const notice = migrationFailures.join(" ");
        setTakePrivacyNotice(notice);
        showToast(notice);
      } else {
        const migrationMessages = [takeOutcome?.message, beatOutcome?.message]
          .filter((message): message is string => Boolean(message))
          .join(" ");
        showToast(
          (assessment.score <= 1
            ? `Private now — but that passphrase is ${assessment.label.toLowerCase()}. ${assessment.hint} The library shows it as “Private entry”.`
            : "Private now. The library shows it as “Private entry”; there is no passphrase recovery.") +
            (migrationMessages ? ` ${migrationMessages}` : ""),
        );
      }
    } catch (error) {
      setPrivacyError(errorMessage(error));
    } finally {
      setTakeMigrationProgress(null);
      setNewPassphrase("");
      setConfirmPassphrase("");
      setPrivacyBusy(false);
    }
  }, [
    confirmPassphrase,
    currentFields,
    documentId,
    flushSave,
    loadBeatStore,
    loadTakeStore,
    newPassphrase,
    privacyBusy,
    privateSession,
    refreshCleanupCounts,
    scheduleSave,
    setSaveStateBoth,
    showToast,
    takeMigrationProgressFor,
  ]);

  const changePassphrase = useCallback(async () => {
    if (privacyBusy || !isPrivateRef.current) return;
    const invalid = validatePassphrasePair(newPassphrase, confirmPassphrase);
    if (invalid) {
      setPrivacyError(invalid);
      return;
    }
    setPrivacyBusy(true);
    setPrivacyError(null);
    setTakePrivacyNotice(null);
    try {
      // Load the take store before anything changes, for the same
      // reason as make-private: never move the document to a new
      // passphrase and then discover its takes cannot follow.
      const takeStore = await loadTakeStore().catch(() => {
        throw new Error(
          "The voice-take store couldn't be loaded, so the passphrase was not changed. Try again.",
        );
      });
      const beatStore = await loadBeatStore().catch(() => {
        throw new Error(
          "The imported-beat store couldn't be loaded, so the passphrase was not changed. Try again.",
        );
      });
      // Flush first so the session plaintext prepareChangePassphrase
      // re-encrypts includes every on-screen edit.
      const flushed = await flushSave();
      if (!flushed) {
        throw new Error(
          "This entry couldn't be saved first, so its passphrase was not changed.",
        );
      }
      const stored = storedRef.current;
      if (!stored || !isPrivateDocument(stored)) {
        throw new Error("Stored entry unavailable. Reopen the document and try again.");
      }
      // Capture the old passphrase while it is still the session's —
      // take re-encryption (and any rollback) needs both passphrases,
      // and after prepareChangePassphrase the session holds only the
      // new one. It lives in this local for the operation only: never
      // state, storage, or logs. passphraseFor enforces lazy expiry,
      // so an entry that should have auto-locked fails closed here.
      const oldPassphrase = privateSession.passphraseFor(documentId);
      if (oldPassphrase === undefined) {
        throw new Error("This entry locked before the change. Unlock it and try again.");
      }

      /**
       * Return document + session to the old passphrase. "rolled-back"
       * only when the stored document saved under it; "save-pending"
       * when the session is back on it but the save still has to land
       * (dirty + autosave finishes it, encrypting under the old
       * passphrase); "failed" when even preparing the rollback threw
       * and the session still holds the new passphrase.
       */
      const rollbackDocumentToOld = async (): Promise<
        "rolled-back" | "save-pending" | "failed"
      > => {
        // Quiesce autosave first: a pending/in-flight save captured
        // under the new passphrase must not land after the rollback
        // save and silently un-roll-back the stored document. The
        // scheduleSave below re-arms it under the old passphrase.
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        if (saveRetryTimerRef.current !== null) {
          window.clearTimeout(saveRetryTimerRef.current);
          saveRetryTimerRef.current = null;
        }
        if (inFlightSaveRef.current) {
          await inFlightSaveRef.current.catch(() => false);
        }
        const currentStored = storedRef.current;
        if (!currentStored || !privateSession.isUnlocked(documentId)) {
          return "failed";
        }
        let rollbackPayload: Awaited<
          ReturnType<typeof prepareChangePassphrase>
        >["payload"];
        try {
          // Swaps the session passphrase back to the old one.
          rollbackPayload = (
            await prepareChangePassphrase({
              stored: currentStored,
              newPassphrase: oldPassphrase,
              confirmPassphrase: oldPassphrase,
              session: privateSession,
            })
          ).payload;
        } catch {
          return "failed";
        }
        // Edits typed during the change/migration ride the autosave
        // under the old passphrase either way.
        dirtyRef.current = true;
        try {
          const saved = await saveDocument(rollbackPayload);
          storedRef.current = saved;
          setLastSavedAt(saved.updatedAt);
          scheduleSave();
          return "rolled-back";
        } catch {
          setSaveStateBoth("unsaved");
          scheduleSave();
          return "save-pending";
        }
      };

      const snapshot = {
        title: titleRef.current,
        bodyJson: bodyJsonRef.current,
        bodyText: bodyTextRef.current,
        metadataJson: JSON.stringify(metadataRef.current),
      };
      const { payload, assessment } = await prepareChangePassphrase({
        stored,
        newPassphrase,
        confirmPassphrase,
        session: privateSession,
      });
      let saved: VersoDocumentV3;
      try {
        saved = await saveDocument(payload);
      } catch (error) {
        // The session already holds the new passphrase but the stored
        // entry still opens with the old one, and the takes still use
        // the old one. Leaving it there would strand the takes the
        // moment an autosave landed the document under the new
        // passphrase with nothing left to move them. Roll the session
        // (and, if it saves, the stored entry) back to the old
        // passphrase instead, so everything stays consistent and the
        // change can simply be retried.
        const rollback = await rollbackDocumentToOld();
        throw new Error(
          rollback === "failed"
            ? `Saving the passphrase change failed (${errorMessage(error)}), and rolling back failed too. The stored entry and its voice takes still open with the old passphrase — lock it, unlock with the old passphrase, and try again.`
            : `Saving the passphrase change failed (${errorMessage(error)}), so it was rolled back: the old passphrase still opens this entry and its voice takes. Fix the save error and try again.`,
        );
      }
      storedRef.current = saved;
      setLastSavedAt(saved.updatedAt);
      // As in makePrivate: edits during the re-encrypt are not in the
      // payload; autosave them under the new passphrase.
      const diverged =
        titleRef.current !== snapshot.title ||
        bodyJsonRef.current !== snapshot.bodyJson ||
        bodyTextRef.current !== snapshot.bodyText ||
        JSON.stringify(metadataRef.current) !== snapshot.metadataJson;
      if (diverged) {
        scheduleSave();
      } else {
        dirtyRef.current = false;
        setSaveStateBoth("saved");
      }

      // Move the takes while both passphrases are known (I2). A
      // same-passphrase "change" sweeps legacy plaintext takes under
      // the live passphrase instead of pointlessly re-encrypting.
      let takeMessage: string | null = null;
      if (newPassphrase === oldPassphrase) {
        const access = privateTakeAccessFor(privateSession, documentId, true);
        const outcome = access
          ? await runLegacyTakeEncryption({
              store: takeStore,
              documentId,
              access,
              context: "passphrase-change",
              onProgress: takeMigrationProgressFor("Encrypting voice takes"),
            })
          : null;
        // A legacy plaintext beat sweeps under the live passphrase
        // beside the takes (I4).
        const beatOutcome = access
          ? await runBeatEncryption({
              store: beatStore,
              documentId,
              access,
              context: "passphrase-change",
            })
          : null;
        const sweepFailures = [outcome, beatOutcome]
          .filter(
            (entry) => entry !== null && entry.status !== "complete",
          )
          .map((entry) => entry?.message)
          .filter((message): message is string => Boolean(message));
        if (sweepFailures.length > 0) {
          const notice = sweepFailures.join(" ");
          setTakePrivacyNotice(notice);
          showToast(notice);
          return;
        }
        takeMessage =
          [outcome?.message, beatOutcome?.message]
            .filter((message): message is string => Boolean(message))
            .join(" ") || null;
      } else {
        const outcome = await runPassphraseChangeTakeMigration({
          store: takeStore,
          documentId,
          oldPassphrase,
          newPassphrase,
          rollbackDocument: rollbackDocumentToOld,
          onProgress: takeMigrationProgressFor("Re-encrypting voice takes"),
        });
        if (outcome.status !== "complete") {
          // Rolled back (old passphrase works) or honest partial —
          // either way the change did not cleanly stick, so say so
          // as an error and keep the notice in Details. The beat
          // never moved: it is still under the old passphrase,
          // consistent with the rolled-back document and takes.
          setTakePrivacyNotice(outcome.message);
          throw new Error(outcome.message);
        }
        // The beat follows the takes while both passphrases are
        // known (I4); if it cannot move, the whole change rolls
        // back inside the helper.
        const beatOutcome = await runPassphraseChangeBeatMigration({
          beatStore,
          takeStore,
          documentId,
          oldPassphrase,
          newPassphrase,
          rollbackDocument: rollbackDocumentToOld,
          onProgress: takeMigrationProgressFor("Re-encrypting voice takes"),
        });
        if (beatOutcome.status !== "complete") {
          setTakePrivacyNotice(beatOutcome.message);
          throw new Error(beatOutcome.message);
        }
        takeMessage =
          [outcome.message, beatOutcome.message]
            .filter((message): message is string => Boolean(message))
            .join(" ") || null;
      }
      showToast(
        (assessment.score <= 1
          ? `Passphrase changed — but the new one is ${assessment.label.toLowerCase()}. ${assessment.hint} Old backups still need the old passphrase.`
          : "Passphrase changed. Old backups still need the old passphrase.") +
          (takeMessage ? ` ${takeMessage}` : ""),
      );
    } catch (error) {
      setPrivacyError(errorMessage(error));
    } finally {
      setTakeMigrationProgress(null);
      setNewPassphrase("");
      setConfirmPassphrase("");
      setPrivacyBusy(false);
    }
  }, [
    confirmPassphrase,
    documentId,
    flushSave,
    loadBeatStore,
    loadTakeStore,
    newPassphrase,
    privacyBusy,
    privateSession,
    scheduleSave,
    setSaveStateBoth,
    showToast,
    takeMigrationProgressFor,
  ]);

  /**
   * Remove privacy (F1, per docs/lanes/E2-hardening.md §2): the one
   * deliberate decrypt-to-disk path. Reachable only from the armed
   * inline confirm in Details (unlocked private entries only), and
   * this confirm tap is the only place explicitUserAction: true may
   * appear. Encrypted takes are decrypted to plaintext FIRST, while
   * still private + unlocked (I2): if any take cannot decrypt, the
   * removal aborts and the document stays private — removing
   * privacy over a still-encrypted take would strand it under a
   * passphrase the plain document never asks for again. Then the
   * document ordering is save-first while still private + unlocked:
   * the planner is pure and the session is untouched until the
   * plaintext payload is stored, so a document save failure leaves
   * it private and unlocked (takes already decrypted are badged
   * “Not encrypted” and re-encryptable) and retry is trivial. Only
   * after the save succeeds does the
   * screen flip to non-private and lock the session entry (the lock
   * listener ignores that lock: isPrivateRef is already false, the
   * same pattern as make-private's rollback).
   */
  const removePrivacy = useCallback(async () => {
    if (privacyBusy || !removePrivacyConfirm || !isPrivateRef.current) {
      return;
    }
    setPrivacyBusy(true);
    setPrivacyError(null);
    setTakePrivacyNotice(null);
    try {
      // Flush first so the session plaintext and the stored
      // ciphertext both include every on-screen edit.
      const flushed = await flushSave();
      if (!flushed) {
        throw new Error(
          "This entry couldn't be saved first, so its privacy was not removed. Fix the save error and try again.",
        );
      }
      if (!isPrivateRef.current || !privateSession.isUnlocked(documentId)) {
        throw new Error(
          "This entry locked before privacy could be removed. Unlock it and try again — nothing was changed.",
        );
      }
      // Decrypt encrypted takes to plaintext before the document
      // goes plain (I2), under the armed confirm the user just
      // tapped, which named the exact encrypted-take count. Any
      // failure aborts here with the document still private.
      const takeStore = await loadTakeStore().catch(() => {
        throw new Error(
          "Privacy was not removed: the voice-take store couldn't be loaded, so encrypted takes could not be decrypted first. The document stays private — try again.",
        );
      });
      const beatStore = await loadBeatStore().catch(() => {
        throw new Error(
          "Privacy was not removed: the imported-beat store couldn't be loaded, so an encrypted beat could not be decrypted first. The document stays private — try again.",
        );
      });
      const access = privateTakeAccessFor(privateSession, documentId, true);
      if (!access) {
        throw new Error(
          "Privacy was not removed: encrypted-take access is unavailable. The document stays private — try again.",
        );
      }
      const takeOutcome = await runRemovePrivacyTakeDecryption({
        store: takeStore,
        documentId,
        access,
        onProgress: takeMigrationProgressFor("Decrypting voice takes"),
      });
      if (takeOutcome.status !== "complete") {
        setTakePrivacyNotice(takeOutcome.message);
        throw new Error(takeOutcome.message);
      }
      // The encrypted beat decrypts beside the takes (I4), still
      // private + unlocked; any failure aborts the removal here —
      // a plain document over a still-encrypted beat would strand
      // it under a passphrase nothing asks for again.
      const beatOutcome = await runRemovePrivacyBeatDecryption({
        store: beatStore,
        documentId,
        access,
        takesDecrypted: Boolean(takeOutcome.message),
      });
      if (beatOutcome.status !== "complete") {
        setTakePrivacyNotice(beatOutcome.message);
        throw new Error(beatOutcome.message);
      }
      const takeMessage =
        [takeOutcome.message, beatOutcome.message]
          .filter((message): message is string => Boolean(message))
          .join(" ") || null;
      if (!isPrivateRef.current || !privateSession.isUnlocked(documentId)) {
        throw new Error(
          "This entry locked while its voice takes and beat were being decrypted, so its privacy was not removed. Any takes or beat already decrypted are stored unencrypted and badged “Not encrypted” — unlock and try again, or re-encrypt them from Performance.",
        );
      }
      const snapshot = {
        title: titleRef.current,
        bodyJson: bodyJsonRef.current,
        bodyText: bodyTextRef.current,
        metadataJson: JSON.stringify(metadataRef.current),
      };
      const plan = planRemovePrivacy(
        currentFields(),
        { isPrivate: true, isUnlocked: true },
        { explicitUserAction: true },
      );
      if (plan.status !== "ready") {
        throw new Error(plan.message);
      }
      let saved: VersoDocumentV3;
      try {
        saved = await saveDocument(plan.payload);
      } catch {
        // The session is untouched and the stored entry is still
        // encrypted and unlocked; takes decrypted above are plain
        // text inside it now (badged “Not encrypted”). The confirm
        // stays armed so retry is one tap, and the decrypt step is
        // idempotent on retry.
        throw new Error(
          takeMessage
            ? `Privacy was not removed — the entry is still encrypted and unlocked, but its voice takes and/or beat were already decrypted to plain text. Try again to finish, or re-encrypt them from Performance.`
            : "Privacy was not removed — the entry is still encrypted and unlocked. Try again.",
        );
      }
      // A lock (manual/auto/background) during the save cleared the
      // on-screen refs via the lock listener, but the stored entry
      // is plain text now; remember that before our own lock below
      // makes isUnlocked false either way.
      const lockedDuringSave = !privateSession.isUnlocked(documentId);
      storedRef.current = saved;
      isPrivateRef.current = false;
      setIsPrivate(false);
      privateSession.lock(documentId);
      // An autosave flush that started before the flip may still
      // land an encrypted write (or refuse as locked). Wait for it
      // so the checks below see the final stored state; the plain
      // re-save scheduled there overwrites any encrypted landing.
      if (inFlightSaveRef.current) {
        await inFlightSaveRef.current;
      }
      setPassphrase("");
      setNewPassphrase("");
      setConfirmPassphrase("");
      setRemovePrivacyConfirm(false);
      setRemovePrivacyTakeCount(null);
      setRemovePrivacyBeatState(null);
      setPrivacyError(null);
      setLastSavedAt(saved.updatedAt);
      if (lockedDuringSave) {
        // Restore the just-saved plain document instead of leaving
        // an unlock screen for a document that is no longer
        // private — and never autosave the lock-cleared refs.
        adoptDocument({
          title: saved.title,
          bodyJson: saved.bodyJson,
          bodyText: saved.bodyText,
          metadata: saved.metadata,
        });
        setLockNotice(null);
      } else {
        // Edits typed while saving are not in the payload; keep
        // them dirty and let plain autosave store them. The same
        // re-save covers a pre-flip encrypted autosave landing
        // after the plaintext write.
        const diverged =
          titleRef.current !== snapshot.title ||
          bodyJsonRef.current !== snapshot.bodyJson ||
          bodyTextRef.current !== snapshot.bodyText ||
          JSON.stringify(metadataRef.current) !== snapshot.metadataJson;
        const storedAgainPrivate =
          storedRef.current !== null &&
          isPrivateDocument(storedRef.current);
        if (diverged || storedAgainPrivate) {
          scheduleSave();
        } else {
          dirtyRef.current = false;
          setSaveError(null);
          setSaveStateBoth("saved");
        }
        // Analysis is allowed again without an opt-in; refresh it
        // so the stats bar is not empty until the next keystroke.
        void runAnalysis(bodyTextRef.current);
      }
      // The private gates have lifted; refresh what they hid.
      refreshCleanupCounts();
      refreshSnapshots();
      refreshEntities();
      showToast(
        "Privacy removed — this entry is now stored as plain text. Old encrypted backups still need the old passphrase." +
          (takeMessage ? ` ${takeMessage}` : ""),
      );
    } catch (error) {
      setPrivacyError(errorMessage(error));
    } finally {
      setTakeMigrationProgress(null);
      setPrivacyBusy(false);
    }
  }, [
    adoptDocument,
    currentFields,
    documentId,
    flushSave,
    loadBeatStore,
    loadTakeStore,
    privacyBusy,
    privateSession,
    refreshCleanupCounts,
    refreshEntities,
    refreshSnapshots,
    removePrivacyConfirm,
    runAnalysis,
    scheduleSave,
    setSaveStateBoth,
    showToast,
    takeMigrationProgressFor,
  ]);

  /* Exact encrypted-take count + imported-beat state for the armed
   * remove-privacy confirm (I2/I4): the confirm must name what will
   * be decrypted to plain text before the user taps it. Listing /
   * loading without access is enough — encrypted takes and beats
   * report encryption:"private" as locked placeholders, no
   * passphrase needed. A failed check keeps the fact unknown and
   * the confirm disabled: never arm a decrypt-to-plaintext the
   * screen could not account for. */
  useEffect(() => {
    if (!removePrivacyConfirm || !isPrivate || lockedPrivate) return;
    let cancelled = false;
    setRemovePrivacyTakeCount(null);
    setRemovePrivacyBeatState(null);
    loadTakeStore()
      .then((store) => store.list({ documentId }))
      .then((takes) => {
        if (cancelled) return;
        setRemovePrivacyTakeCount(
          takes.filter((take) => take.encryption === "private").length,
        );
      })
      .catch(() => {
        if (cancelled) return;
        setPrivacyError(
          "Couldn't check this document's encrypted voice takes, so privacy removal is paused. Cancel below, then tap Remove privacy again to retry the check.",
        );
      });
    loadBeatStore()
      .then((store) => store.load(documentId))
      .then((found) => {
        if (cancelled) return;
        setRemovePrivacyBeatState(
          found === null
            ? "absent"
            : found.beat.encryption === "private"
              ? "encrypted"
              : "plaintext",
        );
      })
      .catch(() => {
        if (cancelled) return;
        setPrivacyError(
          "Couldn't check this document's imported beat, so privacy removal is paused. Cancel below, then tap Remove privacy again to retry the check.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [
    documentId,
    isPrivate,
    loadBeatStore,
    loadTakeStore,
    lockedPrivate,
    removePrivacyConfirm,
  ]);

  /**
   * Explicit, confirmed deletion of this document's pre-privatization
   * plaintext: its snapshots, clips captured from it, and its people &
   * places — planned from live store lists, only this document's
   * items, executed one by one with an honest result count.
   */
  const executeCleanup = useCallback(() => {
    let plan;
    try {
      plan = planPlaintextCleanup(
        documentId,
        snapshotStoreRef.current.list(documentId),
        clipboardStoreRef.current.list(),
        entityStoreRef.current.loadForDocument(documentId),
      );
    } catch (error) {
      setPrivacyError(`Cleanup couldn't read the stores: ${errorMessage(error)}`);
      setCleanupConfirm(false);
      return;
    }
    if (plan.total === 0) {
      setCleanupConfirm(false);
      refreshCleanupCounts();
      showToast("Nothing to delete for this document.");
      return;
    }
    let snapshotsDeleted = 0;
    for (const id of plan.snapshotIds) {
      try {
        if (snapshotStoreRef.current.remove(documentId, id)) {
          snapshotsDeleted += 1;
        }
      } catch {
        // Counted as not deleted below; the toast stays honest.
      }
    }
    let clipsDeleted = 0;
    for (const id of plan.clipIds) {
      try {
        if (clipboardStoreRef.current.remove(id)) clipsDeleted += 1;
      } catch {
        // As above.
      }
    }
    let entitiesDeleted = 0;
    if (plan.entityIds.length > 0) {
      // removeForDocument deletes exactly this document's entities.
      if (entityStoreRef.current.removeForDocument(documentId)) {
        entitiesDeleted = plan.entityIds.length;
      }
    }
    const deleted = snapshotsDeleted + clipsDeleted + entitiesDeleted;
    setCleanupConfirm(false);
    refreshSnapshots();
    refreshClips();
    refreshEntities();
    refreshCleanupCounts();
    if (deleted === plan.total) {
      showToast(
        `Deleted ${describeCleanupCounts({
          snapshots: snapshotsDeleted,
          clips: clipsDeleted,
          entities: entitiesDeleted,
        })} for this document.`,
      );
    } else {
      setPrivacyError(
        `Deleted ${deleted} of ${plan.total} items; the rest could not be removed (storage unavailable or full). Nothing from other documents was touched.`,
      );
    }
  }, [
    documentId,
    refreshCleanupCounts,
    refreshClips,
    refreshEntities,
    refreshSnapshots,
    showToast,
  ]);

  /* ---------- Render ---------- */

  /* Reader Mode overlay (G9): mounted from both the locked screen
   * (locked input — no title/body/metadata beyond private:true) and
   * the canvas (unlocked plaintext only while the session is live).
   * If the entry locks while reading, this re-renders with the
   * locked input; plaintext never stays on screen. */
  const readerSectionIndex = Math.max(
    0,
    sections.findIndex((section) => section.id === activeSectionId),
  );
  const readerOverlay = readerOpen ? (
    <Suspense
      fallback={
        <div className="vp-reader-skeleton">
          <SheetSkeleton label="reader" />
        </div>
      }
    >
      <ReaderMode
        key={documentId}
        document={buildReaderInput({
          id: documentId,
          title,
          docType,
          metadata,
          isPrivate,
          unlocked:
            isPrivate &&
            !lockedPrivate &&
            privateSession.isUnlocked(documentId),
          bodyJson: bodyJsonRef.current,
          bodyText,
        })}
        settings={settings}
        onExit={closeReader}
        initialSectionIndex={readerSectionIndex}
      />
    </Suspense>
  ) : null;

  if (loadState === "loading") {
    return (
      <main className="vp-screen" aria-label="Writing canvas">
        <div className="vp-state" aria-busy="true">
          <span className="vp-spinner" aria-hidden={true} />
          <p className="vp-state__body">Opening your document…</p>
        </div>
      </main>
    );
  }

  if (loadState === "error") {
    return (
      <main className="vp-screen" aria-label="Writing canvas">
        <div className="vp-state" role="alert">
          <span className="vp-banner__icon">
            <AlertIcon size={28} />
          </span>
          <h2 className="vp-state__title">Couldn’t open this document</h2>
          <p className="vp-state__body">{loadError}</p>
          <button
            type="button"
            className="vp-btn vp-btn--primary"
            onClick={() => setLoadNonce((nonce) => nonce + 1)}
          >
            <RefreshIcon />
            Try again
          </button>
          <button type="button" className="vp-btn vp-btn--ghost" onClick={onBack}>
            Back to library
          </button>
        </div>
      </main>
    );
  }

  if (lockedPrivate) {
    return (
      <main className="vp-screen" aria-label="Private entry locked">
        <div className="vp-state">
          <span className="vp-banner__icon">
            <LockIcon size={30} />
          </span>
          <h2 className="vp-state__title">Private entry</h2>
          <p className="vp-state__body">
            This {DOC_TYPE_LABELS[docType].toLowerCase()} is encrypted on this
            device. Enter its passphrase to unlock it here — unlocking is
            in-memory only and it locks again when the app backgrounds.
            There is no passphrase recovery.
          </p>
          {lockNotice && <p className="vp-state__body">{lockNotice}</p>}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleUnlock();
            }}
            style={{ display: "flex", flexDirection: "column", gap: 10, width: "min(360px, 100%)" }}
          >
            <label className="vp-field">
              <span className="vp-field__label">Passphrase</span>
              <input
                className="vp-input"
                type="password"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                autoComplete="current-password"
                enterKeyHint="go"
                autoFocus
              />
            </label>
            {unlockError && (
              <p role="alert" style={{ color: "var(--vp-color-danger, #f0716b)", margin: 0 }}>
                {unlockError}
              </p>
            )}
            <button
              type="submit"
              className="vp-btn vp-btn--primary"
              disabled={unlockBusy || passphrase.length === 0}
            >
              {unlockBusy ? "Unlocking…" : "Unlock"}
            </button>
            <button type="button" className="vp-btn vp-btn--ghost" onClick={onBack}>
              Back to library
            </button>
          </form>
          <button type="button" className="vp-btn vp-btn--ghost" onClick={openReader}>
            <LinesIcon size={18} />
            Open reader (locked)
          </button>
        </div>
        {readerOverlay}
        {toast && (
          <div className="vp-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}
      </main>
    );
  }

  if (initialBodyJson === null) {
    return (
      <main className="vp-screen" aria-label="Writing canvas">
        <div className="vp-state" aria-busy="true">
          <span className="vp-spinner" aria-hidden={true} />
          <p className="vp-state__body">Opening your document…</p>
        </div>
      </main>
    );
  }

  const chromeClass = chromeHidden ? " vp-chrome--hidden" : "";
  // Exact warnings for the armed remove-privacy confirm (F1).
  const removePrivacyData = removePrivacyConfirmData(
    title,
    removePrivacyTakeCount,
    removePrivacyBeatState,
  );
  const wordCount = analysis?.wordCount ?? textStats.wordCount;
  const lineCount = analysis?.lineCount ?? textStats.nonEmptyLineCount;
  const goal = goalProgress(wordCount, metadata.goalWords);
  const showStatsBar =
    gates.canAnalyze && (docType === "song" || docType === "poem");
  const activeSection =
    sections.find((section) => section.id === activeSectionId) ?? sections[0];
  const railSelected =
    sections.find((section) => section.id === railSelectedId) ?? null;
  const railSelectedIndex = railSelected
    ? sections.findIndex((section) => section.id === railSelected.id)
    : -1;

  /* Page-tools binder tabs (plan §1.1, BUILD-PAPER §3.1): the last
   * pill wall, retired. Rectangular tabs with a 6px top radius
   * sitting on the strip's hairline seam, mono-caps labels, amber
   * ink line on the active tab — same language as the ToolsHub
   * spine tabs. The strip wraps (never scrolls sideways): flex-basis
   * 84px + min-width 48 + wrapping labels mean every tab stays
   * visible and unclipped at 320/360/412px, even at 1.3x font. */
  const binderTabStyle = (active: boolean): React.CSSProperties => ({
    display: "inline-flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flex: "1 1 84px",
    minHeight: 48,
    minWidth: 48,
    maxWidth: "100%",
    boxSizing: "border-box",
    padding: "8px 10px",
    marginBottom: -1,
    borderRadius:
      "var(--vp-pad-radius-tab, 6px) var(--vp-pad-radius-tab, 6px) 0 0",
    border: "1px solid var(--vp-pad-seam, var(--vp-color-border, #2b2e38))",
    borderBottom: "none",
    background: active
      ? "var(--vp-pad-surface-raised, var(--vp-color-surface-raised, #1f2129))"
      : "var(--vp-pad-surface-page, var(--vp-color-surface, #17181d))",
    color: active
      ? "var(--vp-color-text, #eceef4)"
      : "var(--vp-color-muted, #9ba1b1)",
    boxShadow: active
      ? "inset 0 -3px 0 var(--vp-pad-ink-active, var(--vp-color-accent, #e8b34b))"
      : "none",
    fontFamily: "var(--vp-font-mono, ui-monospace, monospace)",
    fontSize: "var(--vp-pad-text-instrument, 0.75rem)",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    lineHeight: 1.3,
    textAlign: "center",
    overflowWrap: "anywhere",
    cursor: "pointer",
  });

  /* Compile sheet (L3) phone-fit styles, mirroring the library
   * compile sheet: single column, min-width 0 everywhere, >=48px
   * inputs/formats/actions, wrapping format + action rows. */
  const compileBodyStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minWidth: 0,
  };
  const compileNoteStyle: React.CSSProperties = {
    margin: 0,
    fontSize: "0.88rem",
    color: "var(--vp-color-muted, #9ba1b1)",
    overflowWrap: "anywhere",
  };
  const compilePrivateNoteStyle: React.CSSProperties = {
    ...compileNoteStyle,
    color: "var(--vp-color-accent, #e8b34b)",
  };
  const compileFieldStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    minWidth: 0,
    fontSize: "0.85rem",
    fontWeight: 600,
    color: "var(--vp-color-muted, #9ba1b1)",
  };
  const compileInputStyle: React.CSSProperties = {
    width: "100%",
    minWidth: 0,
    minHeight: 48,
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid var(--vp-color-border, #2b2e38)",
    background: "var(--vp-color-surface, #17181d)",
    color: "var(--vp-color-text, #eceef4)",
    font: "inherit",
    fontSize: "1rem",
    fontWeight: 400,
    boxSizing: "border-box",
  };
  const compileFormatStyle = (active: boolean): React.CSSProperties => ({
    flex: "1 1 88px",
    minWidth: 0,
    minHeight: 48,
    padding: "8px 10px",
    borderRadius: 12,
    border: `1px solid ${active ? "var(--vp-color-accent, #e8b34b)" : "var(--vp-color-border, #2b2e38)"}`,
    background: active
      ? "var(--vp-color-accent-soft, rgba(232,179,75,.14))"
      : "var(--vp-color-surface, #17181d)",
    color: active
      ? "var(--vp-color-accent, #e8b34b)"
      : "var(--vp-color-muted, #9ba1b1)",
    font: "inherit",
    fontSize: "0.92rem",
    fontWeight: 600,
    cursor: "pointer",
  });

  return (
    <main
      className={
        "vp-screen" +
        (focusMode ? " vp-canvas--focus" : "") +
        (pureFocus ? " vp-canvas--pure" : "")
      }
      aria-label="Writing canvas"
      onPointerDown={chromeHidden ? showChrome : undefined}
    >
      <div
        className={"vp-chrome" + chromeClass}
        onPointerDown={chromeHidden ? showChrome : undefined}
        inert={chromeHidden}
      >
        <header className="vp-canvas__header">
          <button
            type="button"
            className="vp-icon-btn"
            onClick={() => void handleBack()}
            aria-label="Back to library"
          >
            <ArrowLeftIcon />
          </button>
          <input
            className="vp-canvas__title"
            value={title}
            onChange={(event) => handleTitleChange(event.target.value)}
            placeholder="Untitled"
            aria-label="Document title"
            maxLength={500}
            autoComplete="off"
            enterKeyHint="done"
          />
          {isPrivate && (
            <span
              title="Private entry — encrypted at rest"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                color: "var(--vp-color-accent, #e8b34b)",
                fontSize: "0.78rem",
                fontWeight: 700,
              }}
            >
              <LockIcon size={16} /> Private
            </span>
          )}
          <SaveStatus
            state={saveState}
            lastSavedAt={lastSavedAt}
            onRetry={() => void flushSave()}
          />
        </header>

        {/* Two-zone toolbar (identity lane 3, BUILD-PAPER §5.3/§7.3):
            Zone 1 = the four primary acts, always labelled and always
            fully visible (flex-basis 0 + wrapping mono labels — the
            >700px-in-412px clipping failure is impossible by
            construction at 320-430px and 1.3x font scale). Zone 2 =
            one labelled "More" act opening the overflow sheet with
            every remaining act (undo/redo/search/focus/palette/
            page tools/export). No horizontal scrolling. */}
        <div
          className="vp-toolbar vp-toolbar--two-zone"
          role="toolbar"
          aria-label="Writing tools"
        >
          <button
            type="button"
            className="vp-toolbar__act"
            onClick={enterPureFocus}
            aria-label="Pure focus mode"
          >
            <FocusIcon size={19} />
            <span className="vp-toolbar__act-label">Pure Focus</span>
          </button>
          <button
            type="button"
            className="vp-toolbar__act"
            onClick={openWordLab}
            aria-label="Word Lab"
          >
            <WordLabIcon size={19} />
            <span className="vp-toolbar__act-label">Word Lab</span>
          </button>
          <button
            type="button"
            className="vp-toolbar__act"
            onClick={openReader}
            aria-label="Reader mode"
          >
            <LinesIcon size={19} />
            <span className="vp-toolbar__act-label">Read</span>
          </button>
          {/* Binder (tools hub) entry: labelled primary act, named
              Binder so it cannot be confused with Page tools below.
              Hidden in Pure
              Focus (chrome is display:none there too); opening it
              must not force focus/pure-focus mode (1.2.1). Intent
              preload warms the chunk on pointer-down/focus. */}
          {!pureFocus && (
            <button
              type="button"
              className="vp-toolbar__act"
              onPointerDown={preloadToolsHub}
              onFocus={preloadToolsHub}
              onClick={() => {
                setExportMenuOpen(false);
                setMoreOpen(false);
                setToolsHubOpen(true);
              }}
              aria-label="Open binder"
              aria-expanded={toolsHubOpen}
            >
              <ToolsIcon size={19} />
              <span className="vp-toolbar__act-label">Binder</span>
            </button>
          )}
          <button
            type="button"
            className={
              "vp-toolbar__act vp-toolbar__act--more" +
              (moreOpen ? " vp-toolbar__act--active" : "")
            }
            onClick={() => setMoreOpen((open) => !open)}
            aria-label="More writing acts"
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
          >
            <MoreIcon size={19} />
            <span className="vp-toolbar__act-label">More</span>
          </button>
        </div>

        {docType === "song" ? (
          <StructureRail
            sections={sections}
            currentId={activeSectionId}
            onJump={jumpToSection}
            onAdd={(kind: SectionKind) => editorRef.current?.addSection(kind)}
            onMove={(id, direction) => editorRef.current?.moveSection(id, direction)}
            onSetKind={(id, kind) => editorRef.current?.setSectionKind(id, kind)}
          />
        ) : (
          <div className="vp-rail" aria-label={`${DOC_TYPE_LABELS[docType]} structure`}>
            <div className="vp-rail__scroll" role="list">
              {sections.length === 0 && (
                <span className="vp-rail__empty">
                  No sections yet — add one to structure your piece.
                </span>
              )}
              {sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  role="listitem"
                  className={
                    "vp-chip" +
                    (section.id === railSelectedId ? " vp-chip--selected" : "") +
                    (section.id === activeSectionId ? " vp-chip--current" : "")
                  }
                  aria-current={
                    section.id === activeSectionId ? "true" : undefined
                  }
                  onClick={() => {
                    setRailMenu(null);
                    if (railSelectedId === section.id) {
                      setRailSelectedId(null);
                    } else {
                      setRailSelectedId(section.id);
                      jumpToSection(section.id);
                    }
                  }}
                  aria-pressed={section.id === railSelectedId}
                  aria-label={`${section.label}, ${sectionKindLabel(section.kind)}. Tap to jump.`}
                >
                  <span className="vp-chip__label">{section.label}</span>
                  <span className="vp-chip__kind">
                    {sectionKindLabel(section.kind)}
                  </span>
                  <span className="vp-chip__tally" aria-hidden={true}>
                    {section.lineCount}
                  </span>
                </button>
              ))}
              <button
                type="button"
                className="vp-chip vp-chip--add"
                onClick={() =>
                  setRailMenu((menu) => (menu === "add" ? null : "add"))
                }
                aria-expanded={railMenu === "add"}
                aria-haspopup="menu"
              >
                <PlusIcon size={18} />
                Section
              </button>
            </div>
            {railMenu === "add" && (
              <div className="vp-rail__menu" role="menu" aria-label="Add section">
                {SECTION_KINDS_BY_DOC_TYPE[docType].map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="menuitem"
                    className="vp-rail__menu-item"
                    onClick={() => {
                      setRailMenu(null);
                      editorRef.current?.addSection(kind);
                    }}
                  >
                    {sectionKindLabel(kind)}
                  </button>
                ))}
              </div>
            )}
            {railSelected && (
              <div
                className="vp-rail__actions"
                role="group"
                aria-label={`Section actions for ${railSelected.label}`}
              >
                <span className="vp-rail__actions-label">{railSelected.label}</span>
                <button
                  type="button"
                  className="vp-rail__action"
                  onClick={() => editorRef.current?.moveSection(railSelected.id, -1)}
                  disabled={railSelectedIndex === 0}
                  aria-label={`Move ${railSelected.label} up`}
                >
                  <ArrowUpIcon size={16} /> Up
                </button>
                <button
                  type="button"
                  className="vp-rail__action"
                  onClick={() => editorRef.current?.moveSection(railSelected.id, 1)}
                  disabled={railSelectedIndex === sections.length - 1}
                  aria-label={`Move ${railSelected.label} down`}
                >
                  <ArrowDownIcon size={16} /> Down
                </button>
                <button
                  type="button"
                  className="vp-rail__action"
                  onClick={() =>
                    setRailMenu((menu) => (menu === "kind" ? null : "kind"))
                  }
                  aria-expanded={railMenu === "kind"}
                  aria-haspopup="menu"
                >
                  Kind: {sectionKindLabel(railSelected.kind)}
                </button>
              </div>
            )}
            {railSelected && railMenu === "kind" && (
              <div className="vp-rail__menu" role="menu" aria-label="Change section kind">
                {SECTION_KINDS_BY_DOC_TYPE[docType].map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="menuitemradio"
                    aria-checked={railSelected.kind === kind}
                    className="vp-rail__menu-item"
                    onClick={() => {
                      setRailMenu(null);
                      if (kind !== railSelected.kind) {
                        editorRef.current?.setSectionKind(railSelected.id, kind);
                      }
                    }}
                  >
                    {sectionKindLabel(kind)}
                    {railSelected.kind === kind && (
                      <span className="vp-rail__menu-check">
                        <CheckIcon size={16} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <SearchReplaceBar
          open={searchOpen}
          onFindReplace={handleFindReplace}
          onClose={() => setSearchOpen(false)}
        />
      </div>

      {showLeavePrompt && (
        <div className="vp-banner vp-canvas__banner" role="alert">
          <span className="vp-banner__icon">
            <AlertIcon />
          </span>
          <span className="vp-banner__text">
            Your latest changes couldn’t be saved
            {saveError ? `: ${saveError}` : "."}
          </span>
          <button
            type="button"
            className="vp-btn"
            onClick={() => void retrySaveAndLeave()}
          >
            Retry save
          </button>
          <button type="button" className="vp-btn vp-btn--ghost" onClick={onBack}>
            Leave anyway
          </button>
        </div>
      )}

      {pendingExport && (
        <div className="vp-banner vp-canvas__banner" role="alert">
          <span className="vp-banner__icon">
            <LockIcon />
          </span>
          <span className="vp-banner__text">
            Export this private entry as readable {pendingExport.label}? The
            exported file will not be encrypted — anyone with the file can
            read it.
          </span>
          <button
            type="button"
            className="vp-btn vp-btn--primary"
            onClick={() => {
              const format = pendingExport.format;
              setPendingExport(null);
              void runExport(format, "plaintext");
            }}
          >
            Export plaintext
          </button>
          <button
            type="button"
            className="vp-btn vp-btn--ghost"
            onClick={() => setPendingExport(null)}
          >
            Cancel
          </button>
        </div>
      )}

      <div className="vp-canvas-editor-wrap">
      <div
        className="vp-canvas-editor"
        ref={editorWrapRef}
        onPointerDown={showChrome}
        onWheel={showChrome}
        onTouchMove={showChrome}
      >
        <VersoEditor
          key={`${documentId}-${editorNonce}`}
          ref={editorRef}
          initialBodyJson={initialBodyJson}
          onChange={handleEditorChange}
          rhymeGroups={rhymeGroups}
          focusMode={(focusMode || pureFocus) && settings.focusDimming}
          focusGranularity={pureFocus ? "paragraph" : "section"}
          cameraTracking={pureFocus ? "typewriter" : "band"}
          onCursorSectionChange={handleCursorSectionChange}
          ariaLabel="Document body"
          placeholder={editorPlaceholder(docType)}
        />
      </div>
      {/* Living margin rail (BUILD-PAPER §3.3): instruments that
          serve the writing, docked in the page margin — find, focus
          dimming, command palette, page tools. Labelled, 48px
          targets, hairline margin rule; the editor column reserves
          its width so it never covers a line ending. Hidden with
          chrome and in Pure Focus (page only there). */}
      <nav
        className={
          "vp-margin-rail" + (chromeHidden ? " vp-margin-rail--hidden" : "")
        }
        aria-label="Margin tools"
        inert={chromeHidden || pureFocus}
      >
        <button
          type="button"
          className={
            "vp-margin-rail__act" +
            (searchOpen ? " vp-margin-rail__act--active" : "")
          }
          onClick={() => setSearchOpen((open) => !open)}
          aria-label="Search and replace"
          aria-expanded={searchOpen}
        >
          <SearchIcon size={18} />
          <span>Find</span>
        </button>
        <button
          type="button"
          className={
            "vp-margin-rail__act" +
            (focusMode ? " vp-margin-rail__act--active" : "")
          }
          onClick={() => setFocusMode((on) => !on)}
          aria-label="Focus dimming"
          aria-pressed={focusMode}
        >
          <FocusIcon size={18} />
          <span>Dim</span>
        </button>
        <button
          type="button"
          className="vp-margin-rail__act"
          onClick={() => {
            captureEditorSelection();
            setPaletteOpen(true);
          }}
          aria-label="Command palette"
        >
          <CommandsIcon size={18} />
          <span>Acts</span>
        </button>
        <button
          type="button"
          className={
            "vp-margin-rail__act" +
            (toolTab ? " vp-margin-rail__act--active" : "")
          }
          onClick={openTools}
          aria-label="Open page tools"
          aria-expanded={toolTab !== null}
        >
          <ToolsIcon size={18} />
          <span>Page</span>
        </button>
      </nav>
      </div>

      {pureFocus &&
        (() => {
          const hud = pureFocusHud({
            elapsedMs: pureElapsedMs,
            wordsAtStart: pureWordsAtStartRef.current,
            wordCount,
            goalWords: metadata.goalWords ?? null,
          });
          return (
            <>
              <div className="vp-pure-hud" aria-hidden={true}>
                <span className="vp-pure-hud__timer">{hud.timerLabel}</span>
                <span>{hud.sessionWordsLabel}</span>
                {hud.goalLabel && <span>{hud.goalLabel}</span>}
                <span
                  className={
                    "vp-pure-hud__save" +
                    (saveState === "error" ? " vp-pure-hud__save--error" : "")
                  }
                >
                  {saveState === "saved"
                    ? "Saved"
                    : saveState === "saving"
                      ? "Saving…"
                      : saveState === "error"
                        ? "Save failed — retrying"
                        : "Unsaved"}
                </span>
              </div>
              <button
                type="button"
                className="vp-pure-exit"
                onClick={exitPureFocus}
                aria-label="Exit pure focus mode"
              >
                Exit focus
              </button>
            </>
          );
        })()}

      <div
        className={"vp-chrome" + chromeClass}
        onPointerDown={chromeHidden ? showChrome : undefined}
        inert={chromeHidden}
      >
        {showStatsBar ? (
          <StatsBar
            analysis={analysis}
            analysisError={analysisError}
            onRetryAnalysis={() => void runAnalysis(bodyTextRef.current)}
          />
        ) : (
          <div className="vp-stats">
            <div className="vp-stats__bar">
              <span className="vp-stats__item">
                <span className="vp-stats__tally-label">Words</span>
                <span className="vp-stats__value">
                  {wordCount.toLocaleString()}
                </span>
              </span>
              <span className="vp-stats__item">
                <span className="vp-stats__tally-label">
                  {lineCount === 1
                    ? lineUnitLabel(docType).replace(/s$/, "")
                    : lineUnitLabel(docType)}
                </span>
                <span className="vp-stats__value">
                  {lineCount.toLocaleString()}
                </span>
              </span>
              <span className="vp-stats__item">
                <span className="vp-stats__tally-label">Sections</span>
                <span className="vp-stats__value">{sections.length}</span>
              </span>
              {goal && (
                <span className="vp-stats__item">{goal.label}</span>
              )}
              {isPrivate && !gates.canAnalyze && (
                <span className="vp-stats__item">
                  Analysis off for private entries
                </span>
              )}
              <button
                type="button"
                className="vp-stats__toggle"
                onClick={() => setPresenting(true)}
              >
                <PresentIcon size={16} /> Present
              </button>
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div className="vp-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Overflow sheet (Zone 2): every non-primary act, labelled,
          in a dock sheet that leaves the pad visible above it.
          Export/import expands inline here instead of a clipped
          toolbar dropdown. */}
      {moreOpen && (
        <div
          className="vp-sheet-backdrop vp-sheet-backdrop--dock"
          onClick={() => setMoreOpen(false)}
        >
          <section
            className="vp-sheet vp-sheet--dock vp-more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="More writing acts"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="vp-sheet__grab" aria-hidden={true} />
            <header className="vp-sheet__header">
              <h2 className="vp-sheet__title">More</h2>
              <span className="vp-sheet__subtitle">
                {DOC_TYPE_LABELS[docType]}
                {isPrivate ? " · private" : ""}
              </span>
              <button
                type="button"
                className="vp-icon-btn"
                onClick={() => setMoreOpen(false)}
                aria-label="Close more acts"
              >
                <CloseIcon />
              </button>
            </header>
            <div className="vp-sheet__scroll vp-more-sheet__rows">
              <button
                type="button"
                className="vp-more-row"
                onClick={() => editorRef.current?.undo()}
              >
                <UndoIcon size={19} />
                <span className="vp-more-row__label">Undo</span>
                <span className="vp-more-row__hint">WRITE</span>
              </button>
              <button
                type="button"
                className="vp-more-row"
                onClick={() => editorRef.current?.redo()}
              >
                <RedoIcon size={19} />
                <span className="vp-more-row__label">Redo</span>
                <span className="vp-more-row__hint">WRITE</span>
              </button>
              <button
                type="button"
                className="vp-more-row"
                aria-expanded={searchOpen}
                onClick={() => {
                  setMoreOpen(false);
                  setSearchOpen((open) => !open);
                }}
              >
                <SearchIcon size={19} />
                <span className="vp-more-row__label">Search &amp; replace</span>
                <span className="vp-more-row__hint">WRITE</span>
              </button>
              <button
                type="button"
                className="vp-more-row"
                aria-pressed={focusMode}
                onClick={() => setFocusMode((on) => !on)}
              >
                <FocusIcon size={19} />
                <span className="vp-more-row__label">
                  Focus dimming{focusMode ? " · on" : ""}
                </span>
                <span className="vp-more-row__hint">PAGE</span>
              </button>
              <button
                type="button"
                className="vp-more-row"
                onClick={() => {
                  captureEditorSelection();
                  setMoreOpen(false);
                  setPaletteOpen(true);
                }}
              >
                <CommandsIcon size={19} />
                <span className="vp-more-row__label">Command palette</span>
                <span className="vp-more-row__hint">ACTS</span>
              </button>
              <button
                type="button"
                className="vp-more-row"
                aria-expanded={toolTab !== null}
                onClick={() => {
                  setMoreOpen(false);
                  openTools();
                }}
              >
                <ToolsIcon size={19} />
                <span className="vp-more-row__label">Page tools</span>
                <span className="vp-more-row__hint">SHAPE</span>
              </button>
              <div ref={exportMenuRef}>
                <button
                  type="button"
                  className="vp-more-row"
                  aria-expanded={exportMenuOpen}
                  aria-haspopup="menu"
                  disabled={exportBusy || compileOpening || compileBusy}
                  onClick={() => setExportMenuOpen((open) => !open)}
                >
                  <ShareIcon size={19} />
                  <span className="vp-more-row__label">Export or import</span>
                  <span className="vp-more-row__hint">KEEP</span>
                </button>
                {exportMenuOpen && (
                  <div
                    className="vp-more-sheet__export"
                    role="menu"
                    aria-label="Export or import"
                  >
                    <PdfPreflightNote
                      result={pdfPreflight(title + "\n" + bodyText)}
                      onExportAnyway={() => { setMoreOpen(false); requestExport("pdf"); }}
                      onUseDocx={() => { setMoreOpen(false); requestExport("docx"); }}
                      onUseEpub={() => { setMoreOpen(false); requestExport("epub"); }}
                    />
                    {exportFormatsFor(docType).map((info) =>
                      isPrivate && info.format === "json" ? (
                        <span key={info.format} style={{ display: "contents" }}>
                          <button
                            type="button"
                            role="menuitem"
                            className="vp-menu__item"
                            onClick={() => {
                              setExportMenuOpen(false);
                              setMoreOpen(false);
                              void runExport("json", "ciphertext");
                            }}
                          >
                            Export JSON ciphertext backup (passphrase required)
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="vp-menu__item"
                            onClick={() => {
                              setMoreOpen(false);
                              requestExport("json");
                            }}
                          >
                            Export JSON plaintext (readable by anyone)…
                          </button>
                        </span>
                      ) : (
                        <button
                          key={info.format}
                          type="button"
                          role="menuitem"
                          className="vp-menu__item"
                          onClick={() => {
                            setMoreOpen(false);
                            requestExport(info.format);
                          }}
                        >
                          Export {info.label} (.{info.extension})
                          {isPrivate ? " — plaintext…" : ""}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      className="vp-menu__item"
                      disabled={compileOpening}
                      aria-busy={compileOpening}
                      onClick={() => {
                        setMoreOpen(false);
                        void openCompile();
                      }}
                    >
                      {compileOpening
                        ? "Opening compile…"
                        : `${canvasCompileLabel(docType)}${isPrivate ? " — plaintext file" : ""}…`}
                    </button>
                    <div className="vp-menu__divider" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="vp-menu__item"
                      onClick={() => {
                        setMoreOpen(false);
                        void handleImport();
                      }}
                    >
                      <ImportIcon size={17} />
                      Import a file…
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {toolTab && (
        <div
          className={
            "vp-sheet-backdrop" +
            (sheetDetent === "full" ? "" : " vp-sheet-backdrop--dock")
          }
          onClick={() => setToolTab(null)}
        >
          <section
            className={`vp-sheet vp-sheet--${sheetDetent}`}
            role="dialog"
            aria-modal="true"
            aria-label="Page tools"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Detent handle: tap cycles peek -> dock -> full -> peek.
                Dock is the default; full only on explicit tap, so the
                pad is never fully covered by default (BUILD-PAPER §3.4). */}
            <button
              type="button"
              className="vp-sheet__detent"
              aria-label={`Sheet size: ${sheetDetent}. Tap to resize.`}
              onClick={() =>
                setSheetDetent((detent) =>
                  detent === "peek"
                    ? "dock"
                    : detent === "dock"
                      ? "full"
                      : "peek",
                )
              }
            >
              <span className="vp-sheet__grab" aria-hidden={true} />
              <span className="vp-sheet__detent-label" aria-hidden={true}>
                {sheetDetent}
              </span>
            </button>
            <header className="vp-sheet__header">
              <h2 className="vp-sheet__title">Page tools</h2>
              <span className="vp-sheet__subtitle">
                {DOC_TYPE_LABELS[docType]}
                {isPrivate ? " · private" : ""}
              </span>
              <button
                type="button"
                className="vp-icon-btn"
                onClick={() => setToolTab(null)}
                aria-label="Close page tools"
              >
                <CloseIcon />
              </button>
            </header>
            <div
              role="tablist"
              aria-label="Page tool"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "stretch",
                gap: 4,
                padding: "0 16px",
                borderBottom:
                  "1px solid var(--vp-pad-seam-strong, var(--vp-color-border-strong, #3a3e4c))",
              }}
            >
              {availableTabs.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={toolTab === id}
                  style={binderTabStyle(toolTab === id)}
                  onClick={() => openTool(id)}
                >
                  <Icon size={17} /> {label}
                </button>
              ))}
            </div>
            <div className="vp-sheet__scroll">
              {toolTab === "flow" &&
                (gates.canAnalyze ? (
                  <FlowView
                    analysis={analysis}
                    beatsPerBar={beatsPerBarFromMetadata(metadata)}
                    pronunciations={overrides}
                    strictness={strictness}
                    title="Flow"
                    onLineTap={(lineIndex) => {
                      const section = sectionAtLine(sections, lineIndex);
                      if (section) {
                        setToolTab(null);
                        jumpToSection(section.id);
                      }
                    }}
                  />
                ) : (
                  <div className="vp-banner vp-banner--info" role="status">
                    <span className="vp-banner__icon">
                      <LockIcon />
                    </span>
                    <span className="vp-banner__text">
                      Flow analysis sends this entry’s text to the analyzer,
                      so it stays off for private entries until you turn it
                      on. It turns off again when the entry locks.
                    </span>
                    <button
                      type="button"
                      className="vp-btn"
                      onClick={() => {
                        setAnalysisOptedIn(true);
                        analysisOptedInRef.current = true;
                        void runAnalysis(bodyTextRef.current);
                      }}
                    >
                      Analyze this entry
                    </button>
                  </div>
                ))}

              {(toolTab === "perform" || toolTab === "voice") && (
                <>
                  {micState?.state === "permanently_denied" &&
                    (!isPrivate || !lockedPrivate) && (
                    <div
                      className="vp-banner vp-banner--info"
                      role="status"
                      style={{ marginBottom: 12 }}
                    >
                      <span className="vp-banner__text">
                        The microphone is turned off for VersoPad in
                        system settings, so recording can't start. Turn
                        it on in Settings, then come back — this notice
                        clears itself.
                      </span>
                      <button
                        type="button"
                        className="vp-btn"
                        style={{ minHeight: 48 }}
                        onClick={() => void handleOpenAppSettings()}
                      >
                        Open app settings
                      </button>
                    </div>
                  )}
                  <Suspense
                    fallback={
                      <PanelLoading
                        label={
                          toolTab === "voice"
                            ? "voice notes"
                            : "performance tools"
                        }
                      />
                    }
                  >
                    <PerformanceStrip
                      variant={audioVariantForDocType(docType)}
                      // Private + wired: no blanket reason — the strip
                      // derives the locked-state reason itself and
                      // records encrypted while unlocked (I2/H1).
                      recordDisabledReason={recordDisabledReasonFor(
                        isPrivate,
                        docType,
                        Boolean(privateTakes),
                      )}
                      privateTakes={privateTakes}
                      metadata={metadata}
                      onMetadataChange={(next) =>
                        updateMetadata(cleanMetadata(next))
                      }
                      documentId={documentId}
                      activeSectionId={activeSection?.id ?? null}
                      activeSectionLabel={activeSection?.label}
                      onExportTake={async (audio) => {
                        const { shared } = await shareFile({
                          filename: audio.fileName,
                          mimeType: audio.mimeType,
                          base64: await blobToBase64(audio.blob),
                        });
                        showToast(
                          shared
                            ? `Shared take ${audio.fileName}.`
                            : "Take sharing was cancelled.",
                        );
                      }}
                    />
                  </Suspense>
                </>
              )}

              {toolTab === "board" && (
                <>
                  {isPrivate && (
                    <p
                      style={{
                        marginTop: 0,
                        color: "var(--vp-color-muted, #9ba1b1)",
                      }}
                    >
                      Daily and session goals are off for private
                      documents: their history would be stored outside
                      the encryption. The total word goal below lives
                      inside it.
                    </p>
                  )}
                  <Suspense fallback={<PanelLoading label="board" />}>
                    <BoardView
                      onRequestClose={() => setToolTab(null)}
                      sections={sections}
                      bodyText={bodyText}
                      docType={docType}
                      onReorder={handleBoardReorder}
                      onSelect={(id) => {
                        setToolTab(null);
                        jumpToSection(id);
                      }}
                      selectedId={activeSection?.id ?? null}
                      goalWords={metadata.goalWords ?? null}
                      onGoalChange={handleGoalChange}
                      entityBadges={entityBadges}
                      {...(isPrivate
                        ? {}
                        : {
                            writingDays: writingGoals.writingDays,
                            dailyGoalWords: writingGoals.dailyGoalWords,
                            sessionGoalWords: writingGoals.sessionGoalWords,
                            sessionStartWords:
                              sessionStartWords ?? undefined,
                          })}
                    />
                  </Suspense>
                </>
              )}

              {toolTab === "entities" && (
                <Suspense fallback={<PanelLoading label="people & places" />}>
                <EntityPanel
                  onRequestClose={() => setToolTab(null)}
                  entities={entities}
                  sections={sections}
                  bodyText={isPrivate ? undefined : bodyText}
                  docType={docType}
                  isPrivateDocument={isPrivate}
                  readOnly={isPrivate}
                  onSelectSection={(id) => {
                    setToolTab(null);
                    jumpToSection(id);
                  }}
                  {...(gates.canEditEntities
                    ? {
                        onCreate: (input) => {
                          const entity = createEntity(
                            { ...input, docId: documentId },
                            typeof crypto.randomUUID === "function"
                              ? crypto.randomUUID()
                              : `entity-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                            Date.now(),
                          );
                          if (entity) persistEntities([...entities, entity]);
                          else showToast("Give it a name first.");
                        },
                        onUpdate: (id, patch) =>
                          persistEntities(
                            entities.map((entity) =>
                              entity.id === id
                                ? updateEntity(entity, patch, Date.now())
                                : entity,
                            ),
                          ),
                        onDelete: (id) =>
                          persistEntities(
                            entities.filter((entity) => entity.id !== id),
                          ),
                      }
                    : {})}
                />
                </Suspense>
              )}

              {toolTab === "history" && (
                <Suspense fallback={<PanelLoading label="history" />}>
                <HistoryPanel
                  snapshots={snapshots}
                  branches={snapshotBranches}
                  diffSummaries={snapshotDiffs}
                  wordDiffs={snapshotWordDiffs}
                  documentTitle={title}
                  preRestoreSnapshot={gates.canSnapshot}
                  privateDocumentWarning={isPrivate ? true : undefined}
                  {...(gates.canSnapshot
                    ? {
                        onCreateSnapshot: ({ label, branchName }) => {
                          takeSnapshot(label, branchName);
                          showToast("Snapshot taken.");
                        },
                        onRestoreSnapshot: handleRestoreSnapshot,
                        onBranchFromSnapshot: (summary, branchName) => {
                          snapshotStoreRef.current.branchFrom(
                            documentId,
                            summary.id,
                            branchName,
                          );
                          refreshSnapshots();
                          showToast(`Branched “${branchName}” from “${summary.label}”.`);
                        },
                        onDeleteSnapshot: (summary) => {
                          snapshotStoreRef.current.remove(documentId, summary.id);
                          refreshSnapshots();
                        },
                      }
                    : {})}
                />
                </Suspense>
              )}

              {toolTab === "inbox" && (
                inboxInit.error || !inboxStoreRef.current ? (
                  <div className="vp-state" role="alert">
                    <h2 className="vp-state__title">Idea inbox unavailable</h2>
                    <p className="vp-state__body">
                      {inboxInit.error ??
                        "Local storage for ideas couldn't be opened."}
                    </p>
                  </div>
                ) : (
                  <Suspense fallback={<PanelLoading label="ideas" />}>
                    <InboxPanel
                      ideas={ideas}
                      privateDocumentWarning={isPrivate ? true : undefined}
                      sectionKindOptions={ideaSectionKindOptions(docType)}
                      defaultSectionKind={defaultIdeaSectionKind(docType)}
                      onCaptureIdea={({ text, tags }) => {
                        inboxStoreRef.current?.capture(text, tags);
                        refreshIdeas();
                      }}
                      {...(isPrivate
                        ? {}
                        : { onConvertIdeaToSection: convertIdeaToSection })}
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
                    {isPrivate && (
                      <p
                        style={{
                          color: "var(--vp-color-muted, #9ba1b1)",
                          fontSize: "0.88rem",
                        }}
                      >
                        Ideas can't be added as sections of a private
                        entry — ideas are stored as plain text, outside
                        its encryption. Convert an idea from a plain
                        document, or from the library inbox.
                      </p>
                    )}
                  </Suspense>
                )
              )}

              {toolTab === "clips" && (
                <>
                  {gates.canCaptureClip && (
                    <p style={{ marginTop: 0 }}>
                      <button
                        type="button"
                        className="vp-btn"
                        onClick={captureSelectionToClipboard}
                      >
                        Save current selection as a clip
                      </button>
                    </p>
                  )}
                  <ClipboardPanel
                    clips={clips}
                    privateDocumentWarning={isPrivate ? true : undefined}
                    onUseClip={(clip) => {
                      const text = clipboardStoreRef.current.use(clip.id);
                      refreshClips();
                      setToolTab(null);
                      window.requestAnimationFrame(() => {
                        if (!insertTextAtCursor(text)) {
                          void navigator.clipboard
                            ?.writeText(text)
                            .then(() =>
                              showToast("Copied the clip — paste it where you want it."),
                            )
                            .catch(() =>
                              showToast("Couldn’t insert the clip automatically."),
                            );
                        }
                      });
                    }}
                    onCopyClip={async (clip) => {
                      await navigator.clipboard.writeText(insertTextFor(clip));
                      showToast("Clip copied.");
                    }}
                    onDeleteClip={(clip) => {
                      clipboardStoreRef.current.remove(clip.id);
                      refreshClips();
                    }}
                    onUpdateClipTags={(clip, tags) => {
                      clipboardStoreRef.current.updateTags(clip.id, tags);
                      refreshClips();
                    }}
                  />
                </>
              )}

              {toolTab === "screenplay" && screenplayScript && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <section aria-label="Scenes">
                    <h3 className="vp-wordlab__heading">Scenes</h3>
                    <SceneList
                      scenes={extractScenes(screenplayScript)}
                      selectedIndex={(() => {
                        const sceneSections = sections.filter(
                          (s) => s.kind === "scene",
                        );
                        const idx = sceneSections.findIndex(
                          (s) => s.id === activeSection?.id,
                        );
                        return idx >= 0 ? idx + 1 : null;
                      })()}
                      onSelectScene={(scene) => jumpToSceneIndex(scene.index)}
                    />
                  </section>
                  <section aria-label="Characters">
                    <h3 className="vp-wordlab__heading">Characters</h3>
                    <CharacterList
                      characters={extractCharacters(screenplayScript)}
                      onSelectCharacter={(character) => {
                        if (character.firstScene !== null) {
                          jumpToSceneIndex(character.firstScene);
                        }
                      }}
                    />
                  </section>
                  <section aria-label="Beat board">
                    <h3 className="vp-wordlab__heading">Beat board</h3>
                    <BeatBoard
                      cards={buildBeatCards(screenplayScript)}
                      onSelectScene={(card) => jumpToSceneIndex(card.sceneIndex)}
                      onReorder={(orderedSceneIndexes) => {
                        const orderedIds = sceneReorderSectionIds(
                          sections,
                          orderedSceneIndexes,
                        );
                        if (!orderedIds) {
                          showToast(
                            "Couldn’t reorder scenes — the beat board was out of date.",
                          );
                          return;
                        }
                        handleBoardReorder(orderedIds);
                      }}
                    />
                  </section>
                  <section aria-label="Formatted page">
                    <h3 className="vp-wordlab__heading">Formatted page</h3>
                    <Suspense
                      fallback={<PanelLoading label="formatted page" />}
                    >
                      <ScreenplayView script={screenplayScript} />
                    </Suspense>
                  </section>
                  <p>
                    <button
                      type="button"
                      className="vp-btn"
                      onClick={() => {
                        setToolTab(null);
                        requestExport("fountain");
                      }}
                    >
                      Export Fountain (.fountain)
                    </button>
                  </p>
                </div>
              )}

              {toolTab === "details" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                    {DOC_TYPE_LABELS[docType]}
                    {isPrivate
                      ? " · private entry (encrypted at rest; details below live inside the encryption)"
                      : ""}
                    {" · "}
                    {wordCount.toLocaleString()} {pluralize(wordCount, "word")}
                  </p>
                  <Suspense fallback={<PanelLoading label="goal" />}>
                    <GoalEditor
                      currentWords={wordCount}
                      goalWords={metadata.goalWords ?? null}
                      docType={docType}
                      onGoalChange={handleGoalChange}
                      {...(isPrivate
                        ? {}
                        : {
                            writingDays: writingGoals.writingDays,
                            dailyGoalWords: writingGoals.dailyGoalWords,
                            sessionGoalWords: writingGoals.sessionGoalWords,
                            sessionStartWords:
                              sessionStartWords ?? undefined,
                          })}
                    />
                  </Suspense>
                  {isPrivate ? (
                    <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                      Daily and session goals are off for private
                      documents: their history would be stored outside
                      the encryption. The total word goal above lives
                      inside it.
                    </p>
                  ) : (
                    <>
                      <label className="vp-field">
                        <span className="vp-field__label">
                          Daily goal (words, blank = none)
                        </span>
                        <input
                          className="vp-input"
                          value={dailyGoalInput}
                          onChange={(event) =>
                            setDailyGoalInput(event.target.value)
                          }
                          inputMode="numeric"
                          placeholder="e.g. 500"
                          autoComplete="off"
                        />
                      </label>
                      <label className="vp-field">
                        <span className="vp-field__label">
                          Session goal (words, blank = none)
                        </span>
                        <input
                          className="vp-input"
                          value={sessionGoalInput}
                          onChange={(event) =>
                            setSessionGoalInput(event.target.value)
                          }
                          inputMode="numeric"
                          placeholder="e.g. 250"
                          autoComplete="off"
                        />
                      </label>
                      <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                        Daily/session goals and their word-count history
                        are stored on this device for this document only
                        — not in the document, its backups, or sync. Set
                        them with Save details below; the Board tab shows
                        progress and streaks.
                      </p>
                    </>
                  )}
                  <label className="vp-field">
                    <span className="vp-field__label">Tags (comma-separated)</span>
                    <input
                      className="vp-input"
                      value={tagsInput}
                      onChange={(event) => setTagsInput(event.target.value)}
                      placeholder="e.g. album, draft"
                      autoComplete="off"
                    />
                  </label>
                  <label className="vp-field">
                    <span className="vp-field__label">Folder</span>
                    <input
                      className="vp-input"
                      value={folderInput}
                      onChange={(event) => setFolderInput(event.target.value)}
                      placeholder="e.g. Albums/2026"
                      autoComplete="off"
                    />
                  </label>
                  {(docType === "song" || docType === "poem") && (
                    <>
                      <label className="vp-field">
                        <span className="vp-field__label">BPM</span>
                        <input
                          className="vp-input"
                          value={bpmInput}
                          onChange={(event) => setBpmInput(event.target.value)}
                          inputMode="numeric"
                          placeholder="e.g. 92"
                        />
                      </label>
                      <label className="vp-field">
                        <span className="vp-field__label">Key</span>
                        <input
                          className="vp-input"
                          value={keyInput}
                          onChange={(event) => setKeyInput(event.target.value)}
                          placeholder="e.g. C# minor"
                          autoComplete="off"
                        />
                      </label>
                      <label className="vp-field">
                        <span className="vp-field__label">Time signature</span>
                        <input
                          className="vp-input"
                          value={timeSigInput}
                          onChange={(event) => setTimeSigInput(event.target.value)}
                          placeholder="4/4"
                          autoComplete="off"
                        />
                      </label>
                    </>
                  )}
                  {detailsError && (
                    <p role="alert" style={{ color: "var(--vp-color-danger, #f0716b)", margin: 0 }}>
                      {detailsError}
                    </p>
                  )}
                  <p style={{ margin: 0 }}>
                    <button
                      type="button"
                      className="vp-btn vp-btn--primary"
                      onClick={applyDetails}
                    >
                      Save details
                    </button>
                  </p>
                  <div
                    style={{
                      borderTop: "1px solid var(--vp-color-border, #2b2e38)",
                      paddingTop: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <h3 className="vp-wordlab__heading" style={{ margin: 0 }}>
                      Privacy
                    </h3>
                    {isPrivate ? (
                      <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                        This entry is encrypted on this device and shown in
                        the library as “Private entry”. Voice takes recorded
                        while it is unlocked are encrypted with it; any take
                        badged “Not encrypted” in the takes list predates
                        privatizing and can be encrypted there. Snapshots,
                        clip capture, and people &amp; places are off for
                        private entries — those stores are plain text on
                        this device.
                      </p>
                    ) : (
                      <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                        Make this document private to encrypt it on this
                        device under a passphrase. The library will show it
                        as “Private entry”. There is no passphrase recovery —
                        forget it and the document is gone. Existing voice
                        takes are encrypted right after the document, and
                        any that cannot be are reported here. Snapshots,
                        clips and people/places made before privatizing stay
                        plain text until you delete them below.
                      </p>
                    )}
                    <label className="vp-field">
                      <span className="vp-field__label">
                        {isPrivate ? "New passphrase" : "Passphrase"}
                      </span>
                      <input
                        className="vp-input"
                        type="password"
                        value={newPassphrase}
                        onChange={(event) => setNewPassphrase(event.target.value)}
                        autoComplete="new-password"
                      />
                    </label>
                    <label className="vp-field">
                      <span className="vp-field__label">Confirm passphrase</span>
                      <input
                        className="vp-input"
                        type="password"
                        value={confirmPassphrase}
                        onChange={(event) =>
                          setConfirmPassphrase(event.target.value)
                        }
                        autoComplete="new-password"
                      />
                    </label>
                    {newPassphrase.length > 0 && (
                      <p style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                        Strength: {assessPassphrase(newPassphrase).label}.{" "}
                        {assessPassphrase(newPassphrase).hint}
                      </p>
                    )}
                    {privacyError && (
                      <p role="alert" style={{ color: "var(--vp-color-danger, #f0716b)", margin: 0 }}>
                        {privacyError}
                      </p>
                    )}
                    {takeMigrationProgress && (
                      <p role="status" style={{ margin: 0, color: "var(--vp-color-muted, #9ba1b1)" }}>
                        {takeMigrationProgress}
                      </p>
                    )}
                    {takePrivacyNotice && (
                      <p role="alert" style={{ color: "var(--vp-color-danger, #f0716b)", margin: 0 }}>
                        {takePrivacyNotice}
                      </p>
                    )}
                    <p style={{ margin: 0, display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {isPrivate ? (
                        <>
                          <button
                            type="button"
                            className="vp-btn vp-btn--primary"
                            disabled={privacyBusy}
                            onClick={() => void changePassphrase()}
                          >
                            <LockIcon size={16} />{" "}
                            {privacyBusy ? "Changing…" : "Change passphrase"}
                          </button>
                          <button
                            type="button"
                            className="vp-btn"
                            disabled={privacyBusy}
                            onClick={() => void lockNow()}
                          >
                            <LockIcon size={16} /> Lock now
                          </button>
                          {!lockedPrivate && !removePrivacyConfirm && (
                            <button
                              type="button"
                              className="vp-btn"
                              disabled={privacyBusy}
                              onClick={() => {
                                setPrivacyError(null);
                                setRemovePrivacyConfirm(true);
                              }}
                            >
                              Remove privacy…
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          className="vp-btn vp-btn--primary"
                          disabled={privacyBusy}
                          onClick={() => void makePrivate()}
                        >
                          <LockIcon size={16} />{" "}
                          {privacyBusy ? "Encrypting…" : "Make private"}
                        </button>
                      )}
                    </p>
                    {isPrivate && !lockedPrivate && removePrivacyConfirm && (
                      <div
                        role="alert"
                        style={{
                          border: "1px solid var(--vp-color-danger, #f0716b)",
                          borderRadius: 10,
                          padding: 10,
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <p style={{ margin: 0, fontWeight: 700 }}>
                          {removePrivacyData.heading}
                        </p>
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: 18,
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                          }}
                        >
                          {removePrivacyData.warnings.map((warning) => (
                            <li key={warning}>{warning}</li>
                          ))}
                        </ul>
                        <p
                          style={{
                            margin: 0,
                            display: "flex",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            className="vp-btn vp-btn--primary"
                            disabled={
                              privacyBusy ||
                              removePrivacyTakeCount === null ||
                              removePrivacyBeatState === null
                            }
                            onClick={() => void removePrivacy()}
                          >
                            {removePrivacyTakeCount === null ||
                            removePrivacyBeatState === null
                              ? "Checking voice takes and beat…"
                              : removePrivacyData.confirmLabel}
                          </button>
                          <button
                            type="button"
                            className="vp-btn"
                            disabled={privacyBusy}
                            onClick={() => {
                              setRemovePrivacyConfirm(false);
                              setRemovePrivacyTakeCount(null);
                              setRemovePrivacyBeatState(null);
                            }}
                          >
                            {removePrivacyData.cancelLabel}
                          </button>
                        </p>
                      </div>
                    )}
                    {cleanupCounts !== null &&
                      cleanupCounts.snapshots +
                        cleanupCounts.clips +
                        cleanupCounts.entities >
                        0 &&
                      (cleanupConfirm ? (
                        <div
                          role="alert"
                          style={{
                            border: "1px solid var(--vp-color-danger, #f0716b)",
                            borderRadius: 10,
                            padding: 10,
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          <p style={{ margin: 0 }}>
                            Permanently delete{" "}
                            {describeCleanupCounts(cleanupCounts)} for this
                            document only? They are plain text on this
                            device. This cannot be undone, and nothing from
                            other documents is touched. Clips with no
                            recorded source document are kept.
                          </p>
                          <p style={{ margin: 0, display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="vp-btn vp-btn--primary"
                              onClick={executeCleanup}
                            >
                              Delete them permanently
                            </button>
                            <button
                              type="button"
                              className="vp-btn"
                              onClick={() => setCleanupConfirm(false)}
                            >
                              Keep them
                            </button>
                          </p>
                        </div>
                      ) : (
                        <p style={{ margin: 0 }}>
                          <button
                            type="button"
                            className="vp-btn"
                            onClick={() => {
                              refreshCleanupCounts();
                              setCleanupConfirm(true);
                            }}
                          >
                            Delete this document’s plain-text snapshots,
                            clips &amp; people/places (
                            {describeCleanupCounts(cleanupCounts)})
                          </button>
                        </p>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {compileSheet && (
        <div className="vp-sheet-backdrop" onClick={closeCompile}>
          <section
            ref={compileSheetRef}
            className="vp-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vp-canvas-compile-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="vp-sheet__grab" aria-hidden={true} />
            <header className="vp-sheet__header">
              <h2 className="vp-sheet__title" id="vp-canvas-compile-title">
                {canvasCompileLabel(docType)}
              </h2>
              <span className="vp-sheet__subtitle">
                {DOC_TYPE_LABELS[docType]}
                {compileSheet.isPrivate ? " · private, unlocked" : ""}
              </span>
              <button
                type="button"
                ref={compileCloseRef}
                className="vp-icon-btn"
                onClick={closeCompile}
                disabled={compileBusy}
                aria-label="Close compile"
              >
                <CloseIcon />
              </button>
            </header>
            <div className="vp-sheet__scroll">
              <div style={compileBodyStyle}>
                <p style={compileNoteStyle}>{compileSheet.surface.blurb}</p>
                {canvasCompilePrivateNotice(compileSheet.isPrivate) && (
                  <p style={compilePrivateNoteStyle} role="note">
                    {canvasCompilePrivateNotice(compileSheet.isPrivate)}
                  </p>
                )}
                <label style={compileFieldStyle}>
                  Title
                  <input
                    style={compileInputStyle}
                    value={compileTitle}
                    onChange={(event) => setCompileTitle(event.target.value)}
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Title page title"
                  />
                </label>
                <label style={compileFieldStyle}>
                  Author (optional)
                  <input
                    style={compileInputStyle}
                    value={compileAuthor}
                    onChange={(event) => setCompileAuthor(event.target.value)}
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Shown on the title page"
                  />
                </label>
                <label style={compileFieldStyle}>
                  Subtitle (optional)
                  <input
                    style={compileInputStyle}
                    value={compileSubtitle}
                    onChange={(event) =>
                      setCompileSubtitle(event.target.value)
                    }
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Under the title"
                  />
                </label>
                <div
                  style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
                  role="group"
                  aria-label="Compiled file format"
                >
                  {compileSheet.surface.formats.map((format) => (
                    <button
                      key={format}
                      type="button"
                      style={compileFormatStyle(compileFormat === format)}
                      aria-pressed={compileFormat === format}
                      onClick={() => setCompileFormat(format)}
                    >
                      {format.toUpperCase()}
                    </button>
                  ))}
                </div>
                {compilePreview?.error ? (
                  <p style={compilePrivateNoteStyle} role="alert">
                    {compilePreview.error}
                  </p>
                ) : compilePreview?.plan ? (
                  <section
                    style={{
                      border:
                        "1px solid var(--vp-color-border, #2b2e38)",
                      borderRadius: 14,
                      padding: "10px 12px",
                      minWidth: 0,
                    }}
                    aria-label="Compile preview"
                  >
                    <h3
                      style={{
                        margin: "0 0 6px",
                        fontSize: "0.92rem",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {compileTitle.trim() || compilePreview.plan.title}
                      {compileAuthor.trim()
                        ? ` — ${compileAuthor.trim()}`
                        : ""}
                    </h3>
                    <ol
                      style={{
                        margin: 0,
                        paddingLeft: 22,
                        display: "flex",
                        flexDirection: "column",
                        gap: 3,
                        fontSize: "0.88rem",
                        color: "var(--vp-color-muted, #9ba1b1)",
                      }}
                    >
                      {compilePreview.plan.entries
                        .slice(0, 50)
                        .map((entry, index) => (
                          <li
                            key={`${entry.sourceTitle}-${index}`}
                            style={{ overflowWrap: "anywhere" }}
                          >
                            {entry.label}
                            {entry.inContents ? " · in contents" : ""}
                            {entry.pageBreakBefore
                              ? " · starts on a fresh page"
                              : ""}
                          </li>
                        ))}
                    </ol>
                    {compilePreview.plan.entries.length > 50 && (
                      <p style={compileNoteStyle}>
                        …and {compilePreview.plan.entries.length - 50} more
                        sections, in document order.
                      </p>
                    )}
                  </section>
                ) : null}
                {compileError && (
                  <p style={compilePrivateNoteStyle} role="alert">
                    {compileError}
                  </p>
                )}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="vp-btn"
                    style={{ flex: "1 1 140px", minHeight: 48 }}
                    disabled={compileBusy || !compilePreview?.plan}
                    aria-busy={compileBusy}
                    onClick={() => void buildCompile()}
                  >
                    {compileBusy
                      ? "Compiling…"
                      : `Compile ${compileFormat.toUpperCase()}`}
                  </button>
                  <button
                    type="button"
                    className="vp-btn"
                    style={{ flex: "1 1 140px", minHeight: 48 }}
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

      <CommandPalette
        open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
        onRun={runCommand}
        placeholder="Type a canvas action…"
      />

      {presenting && (
        <PresentationView
          presentation={presentationFromSections(title, bodyText, sections)}
          onClose={() => setPresenting(false)}
        />
      )}

      <WordLab
        open={wordLabOpen}
        suggestedWord={wordLabSeed}
        strictness={strictness}
        onStrictnessChange={handleStrictnessChange}
        overrides={overrides}
        onOverridesChange={setOverrides}
        onClose={() => setWordLabOpen(false)}
        onInsertWord={handleInsertWord}
        documentText={isPrivate ? undefined : bodyText}
      />

      {toolsHubOpen ? (
        <Suspense fallback={<div className="vp-sheet-skeleton-dock"><SheetSkeleton label="tools" /></div>}>
          <ToolsHub
            open={toolsHubOpen}
            onClose={() => setToolsHubOpen(false)}
            documentText={bodyText}
            docType={docType}
          />
        </Suspense>
      ) : null}

      {readerOverlay}
    </main>
  );
}
